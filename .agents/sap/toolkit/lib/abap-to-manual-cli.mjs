import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createRun } from './evidence.mjs';
import { assertWithin, ensureDir, relativePosix, writeJsonAtomic, writeTextAtomic } from './fsutil.mjs';
import { createTranslator } from './i18n.mjs';
import { REPORT_VERSION, renderReportHtml, renderReportMarkdown } from './report-render.mjs';
import { CliError } from './report-cli.mjs';
import { analyzeAbapManual, buildAbapManualReport, SAFE_REPORT_ID } from './abap-to-manual.mjs';
import { loadProjectConfig, resolveArtifactsDir, resolveRoot } from './workspace.mjs';

function errorInfo(error) {
  if (error instanceof CliError) return { code: error.code, message: error.message };
  const message = error instanceof Error ? error.message : String(error);
  const m = /^([A-Z][A-Z0-9_]+):\s*(.+)$/s.exec(message);
  return m ? { code: m[1], message: m[2] } : { code: 'INTERNAL_ERROR', message };
}

export function runAbapManualCli(argv = process.argv.slice(2), { stdout = process.stdout, stderr = process.stderr } = {}) {
  let run = null;
  try {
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
    const artifactsDir = resolveArtifactsDir(root, config);
    let idOverride = null;
    if (values.id !== undefined) {
      const candidate = String(values.id).trim();
      if (!SAFE_REPORT_ID.test(candidate)) throw new CliError('INVALID_ID', '--id 需为 2–64 位字母、数字、点、下划线或连字符，并以字母或数字开头');
      idOverride = candidate;
    }
    if (values.snapshot === undefined || !String(values.snapshot).trim()) throw new CliError('SNAPSHOT_REQUIRED', 'abap-to-manual 必须提供 --snapshot <用户手册事实快照 JSON>；只读消费显式人工事实快照');
    const snapshotPath = path.resolve(root, values.snapshot);
    if (!fs.existsSync(snapshotPath) || !fs.statSync(snapshotPath).isFile()) throw new CliError('SNAPSHOT_NOT_FOUND', '未找到快照文件: ' + snapshotPath);
    const raw = fs.readFileSync(snapshotPath);
    let snapshot;
    try { snapshot = JSON.parse(raw.toString('utf8')); } catch (error) { throw new CliError('INVALID_SNAPSHOT_JSON', '快照不是有效 JSON: ' + error.message); }
    if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) throw new CliError('INVALID_SNAPSHOT', '快照顶层必须是 JSON 对象');
    const sha256 = crypto.createHash('sha256').update(raw).digest('hex');
    const generatedAt = new Date().toISOString();
    const analysis = analyzeAbapManual(snapshot, { t, sha256 });
    const report = buildAbapManualReport(analysis, { t, sha256, generatedAt, language, reportId: idOverride || analysis.meta.id });
    report.schemaVersion = 1;
    const html = renderReportHtml(report, t, { generatedAt, version: REPORT_VERSION });
    const markdown = renderReportMarkdown(report, t, { generatedAt, version: REPORT_VERSION });
    const outDir = assertWithin(artifactsDir, path.join(artifactsDir, 'manual', report.id));
    const baseName = report.id + '-manual-' + language;
    const htmlPath = path.join(outDir, baseName + '.html');
    const markdownPath = path.join(outDir, baseName + '.md');
    const jsonPath = path.join(outDir, baseName + '.json');
    run = createRun(root, 'abap-to-manual', { stage: 'realize', trigger: 'skill', inputs: { snapshotId: report.snapshot.id, reportId: report.id, snapshotSha256: sha256, snapshotSynthetic: report.snapshot.synthetic } });
    ensureDir(outDir);
    writeTextAtomic(htmlPath, html);
    writeTextAtomic(markdownPath, markdown);
    writeJsonAtomic(jsonPath, report);
    const outputs = [
      { type: 'abap-manual-report-html', path: relativePosix(root, htmlPath) },
      { type: 'abap-manual-report-json', path: relativePosix(root, jsonPath) },
      { type: 'abap-manual-report-markdown', path: relativePosix(root, markdownPath) },
    ];
    run.record('snapshot-read', { status: 'observed', detail: { snapshotId: report.snapshot.id, sha256, synthetic: report.snapshot.synthetic, bytes: raw.length } });
    run.record('manual-validated', { status: 'inferred', detail: { program: report.program.name, steps: report.resultSummary.steps, fields: report.resultSummary.fields, messages: report.resultSummary.messages, warnings: report.resultSummary.warnings, completeness: report.resultSummary.completeness } });
    run.record('abap-manual-rendered', { status: 'observed', detail: { reportId: report.id, steps: report.steps.length, fields: report.fields.length, warnings: report.warnings.length } });
    const warningCodes = report.resultSummary.warnings.codes;
    const finalRun = run.finish({ status: 'completed', summary: { reportId: report.id, snapshotId: report.snapshot.id, program: report.program.name, verdict: report.verdict, tone: report.tone, completeness: report.resultSummary.completeness, synthetic: report.snapshot.synthetic }, outputs, warnings: warningCodes });
    const payload = {
      ok: true, skill: 'abap-to-manual', reportId: report.id, snapshotId: report.snapshot.id, program: report.program.name, title: report.title,
      verdict: report.verdict, tone: report.tone, snapshotSynthetic: report.snapshot.synthetic, resultSummary: report.resultSummary,
      warnings: warningCodes, htmlPath: relativePosix(root, htmlPath), markdownPath: relativePosix(root, markdownPath), jsonPath: relativePosix(root, jsonPath), runId: finalRun.id,
    };
    stdout.write(JSON.stringify(payload, null, 2) + '\n');
  } catch (error) {
    if (run) { try { run.fail(error); } catch { /* 保留原始错误 */ } }
    const info = errorInfo(error);
    stderr.write(JSON.stringify({ ok: false, error: info }) + '\n');
    process.exitCode = error instanceof CliError || info.code !== 'INTERNAL_ERROR' ? 1 : 2;
  }
}
