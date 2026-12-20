import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createRun } from './evidence.mjs';
import { assertWithin, ensureDir, relativePosix, writeJsonAtomic, writeTextAtomic } from './fsutil.mjs';
import { createTranslator } from './i18n.mjs';
import { CliError } from './report-cli.mjs';
import { ABAP_BUILD_VERSION, SAFE_ID, analyzeAbapBuild, buildAbapBuildReport, detectWriteIntent } from './abap-build.mjs';
import { renderAbapMarkdown, renderReportHtml } from './abap-report-render.mjs';
import { loadProjectConfig, resolveArtifactsDir, resolveRoot } from './workspace.mjs';

const WRITE_GATE_MESSAGE = '当前没有 SAP 写入连接器/绑定，本环境未授权且不支持 SAP 写入（创建/修改/激活/读回）。abap-build 仅支持离线生成构建工件与写入门禁；已拒绝写入意图，未写出任何产物、未创建运行记录。';

function errorInfo(error) {
  if (error instanceof CliError) return { code: error.code, message: error.message };
  const message = error instanceof Error ? error.message : String(error);
  const matched = /^([A-Z][A-Z0-9_]+):\s*(.+)$/s.exec(message);
  return matched ? { code: matched[1], message: matched[2] } : { code: 'INTERNAL_ERROR', message };
}

export function runAbapBuildCli(argv = process.argv.slice(2), { stdout = process.stdout, stderr = process.stderr } = {}) {
  let run = null;
  try {
    const writeIntent = detectWriteIntent(argv);
    if (writeIntent) throw new CliError('WRITE_CAPABILITY_UNAVAILABLE', WRITE_GATE_MESSAGE + '（命中参数: ' + writeIntent + '）');
    let values;
    try {
      ({ values } = parseArgs({ args: argv, options: { snapshot: { type: 'string' }, id: { type: 'string' }, root: { type: 'string' } }, allowPositionals: false }));
    } catch (error) { throw new CliError('INVALID_ARGUMENTS', error.message); }
    const root = resolveRoot(values.root);
    const config = loadProjectConfig(root);
    if (!config) throw new CliError('NOT_INITIALIZED', '尚未初始化项目配置，请先运行 sap-setup init');
    const language = config.language || 'zh-CN';
    let t;
    try { t = createTranslator(language); } catch (error) { throw new CliError('UNSUPPORTED_LANGUAGE', error.message); }
    if (values.snapshot === undefined || !String(values.snapshot).trim()) throw new CliError('SNAPSHOT_REQUIRED', 'abap-build 必须提供 --snapshot <build-plan.json>；只离线消费显式本地 JSON 构建计划');
    let idOverride = null;
    if (values.id !== undefined) {
      const candidate = String(values.id).trim();
      if (!SAFE_ID.test(candidate)) throw new CliError('INVALID_ID', '--id 需为 2–64 位字母、数字、点、下划线或连字符，并以字母或数字开头');
      idOverride = candidate;
    }
    const snapshotPath = path.resolve(root, values.snapshot);
    if (!fs.existsSync(snapshotPath) || !fs.statSync(snapshotPath).isFile()) throw new CliError('SNAPSHOT_NOT_FOUND', '未找到快照文件: ' + snapshotPath);
    const raw = fs.readFileSync(snapshotPath);
    let snapshot;
    try { snapshot = JSON.parse(raw.toString('utf8')); } catch (error) { throw new CliError('INVALID_SNAPSHOT_JSON', '快照不是有效 JSON: ' + error.message); }
    if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) throw new CliError('INVALID_SNAPSHOT', '快照顶层必须是 JSON 对象');
    if (snapshot.schemaVersion !== 1) throw new CliError('UNSUPPORTED_SNAPSHOT_VERSION', '仅支持 schemaVersion: 1 的构建计划快照');
    const sha256 = crypto.createHash('sha256').update(raw).digest('hex');
    const generatedAt = new Date().toISOString();
    const analysis = analyzeAbapBuild(snapshot, { t, sha256 });
    const report = buildAbapBuildReport(analysis, { t, generatedAt, language, reportId: idOverride || analysis.meta.id });
    const html = renderReportHtml(report, t, { generatedAt, version: ABAP_BUILD_VERSION });
    const markdown = renderAbapMarkdown(report, t, { generatedAt, version: ABAP_BUILD_VERSION });

    const artifactsDir = resolveArtifactsDir(root, config);
    const outDir = assertWithin(artifactsDir, path.join(artifactsDir, 'builds', 'abap', report.id));
    const baseName = report.id + '-abap-build-' + language;
    const htmlPath = path.join(outDir, baseName + '.html');
    const markdownPath = path.join(outDir, baseName + '.md');
    const jsonPath = path.join(outDir, baseName + '.json');
    const sourcePath = path.join(outDir, report.build.sourceFileName);
    const patchPath = report.build.patchFileName ? path.join(outDir, report.build.patchFileName) : null;

    run = createRun(root, 'abap-build', {
      stage: 'realize', trigger: 'skill',
      inputs: { snapshotId: report.snapshot.id, reportId: report.id, snapshotSha256: sha256, snapshotSynthetic: report.snapshot.synthetic, mode: report.build.mode, template: report.build.template },
    });
    ensureDir(outDir);
    writeTextAtomic(htmlPath, html);
    writeTextAtomic(markdownPath, markdown);
    writeJsonAtomic(jsonPath, report);
    writeTextAtomic(sourcePath, analysis.generatedSource);
    if (patchPath) writeTextAtomic(patchPath, analysis.diff.unified);

    const outputs = [
      { type: 'abap-build-report-html', path: relativePosix(root, htmlPath) },
      { type: 'abap-build-report-json', path: relativePosix(root, jsonPath) },
      { type: 'abap-build-report-markdown', path: relativePosix(root, markdownPath) },
      { type: 'abap-source-draft', path: relativePosix(root, sourcePath) },
    ];
    if (patchPath) outputs.push({ type: 'abap-update-patch', path: relativePosix(root, patchPath) });
    const rs = report.resultSummary;
    const warningCodes = rs.warnings.codes;
    run.record('snapshot-read', { status: 'observed', detail: { snapshotId: report.snapshot.id, sha256, synthetic: report.snapshot.synthetic, bytes: raw.length } });
    run.record('write-gate-checked', { status: 'observed', detail: { writeIntent: false, writeCapability: 'unavailable', applied: false, sapConnected: false } });
    run.record('build-validated', { status: 'inferred', detail: { mode: rs.mode, template: rs.template, warnings: warningCodes, parameters: rs.parameters.total, selects: rs.selects, authorityChecks: rs.authorityChecks, steps: rs.steps.total } });
    run.record('source-draft-generated', { status: 'observed', detail: { object: rs.object.name, bytes: rs.source.bytes, lines: rs.source.lines, sha256: rs.source.sha256, diff: rs.diff } });
    run.record('abap-build-rendered', { status: 'observed', detail: { reportId: report.id, state: rs.state, tone: report.tone, verdict: report.verdict, outputs: outputs.length } });
    const finalRun = run.finish({
      status: 'completed',
      summary: {
        reportId: report.id, snapshotId: report.snapshot.id, mode: rs.mode, template: rs.template, object: rs.object.name, state: rs.state,
        tone: report.tone, verdict: report.verdict, warnings: warningCodes, sourceSha256: rs.source.sha256, diff: rs.diff, write: rs.write, synthetic: report.snapshot.synthetic,
      },
      outputs,
      warnings: warningCodes,
    });
    const payload = {
      ok: true, skill: 'abap-build', reportId: report.id, snapshotId: report.snapshot.id, title: report.title,
      mode: rs.mode, template: rs.template, state: rs.state, snapshotSynthetic: report.snapshot.synthetic,
      verdict: report.verdict, tone: report.tone, object: rs.object, warnings: warningCodes, resultSummary: rs,
      write: rs.write, htmlPath: relativePosix(root, htmlPath), markdownPath: relativePosix(root, markdownPath), jsonPath: relativePosix(root, jsonPath),
      sourcePath: relativePosix(root, sourcePath), patchPath: patchPath ? relativePosix(root, patchPath) : null, runId: finalRun.id,
    };
    stdout.write(JSON.stringify(payload, null, 2) + '\n');
  } catch (error) {
    if (run) { try { run.fail(error); } catch { /* 保留原始错误 */ } }
    const info = errorInfo(error);
    stderr.write(JSON.stringify({ ok: false, error: info }) + '\n');
    process.exitCode = error instanceof CliError || info.code !== 'INTERNAL_ERROR' ? 1 : 2;
  }
}
