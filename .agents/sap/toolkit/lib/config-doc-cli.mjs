// config-doc-cli.mjs — config-doc 技能的 CLI 入口：校验参数/快照，写配置文档与运行证据。
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createRun } from './evidence.mjs';
import { assertWithin, ensureDir, relativePosix, writeJsonAtomic, writeTextAtomic } from './fsutil.mjs';
import { createTranslator } from './i18n.mjs';
import { CliError } from './report-cli.mjs';
import { REPORT_VERSION, renderReportHtml, renderReportMarkdown } from './report-render.mjs';
import { analyzeConfigDoc, buildConfigDocReport, SAFE_REPORT_ID } from './config-doc.mjs';
import { loadProjectConfig, resolveArtifactsDir, resolveRoot } from './workspace.mjs';

function errorInfo(error) {
  if (error instanceof CliError) return { code: error.code, message: error.message };
  const message = error instanceof Error ? error.message : String(error);
  const match = /^([A-Z][A-Z0-9_]+):\s*(.+)$/s.exec(message);
  return match ? { code: match[1], message: match[2] } : { code: 'INTERNAL_ERROR', message };
}

export function runConfigDocCli(argv = process.argv.slice(2), { stdout = process.stdout, stderr = process.stderr } = {}) {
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
    let idOverride = null;
    if (values.id !== undefined) {
      const candidate = String(values.id).trim();
      if (!SAFE_REPORT_ID.test(candidate)) throw new CliError('INVALID_ID', '--id 需为 2–64 位字母、数字、点、下划线或连字符，并以字母或数字开头');
      idOverride = candidate;
    }
    if (values.snapshot === undefined || !String(values.snapshot).trim()) throw new CliError('SNAPSHOT_REQUIRED', 'config-doc 必须提供 --snapshot <配置文档快照 JSON>（范围、活动配置与基线记录，仅本地只读消费）');
    const snapshotPath = path.resolve(root, values.snapshot);
    if (!fs.existsSync(snapshotPath) || !fs.statSync(snapshotPath).isFile()) throw new CliError('SNAPSHOT_NOT_FOUND', '未找到快照文件: ' + snapshotPath);
    const raw = fs.readFileSync(snapshotPath);
    let snapshot;
    try { snapshot = JSON.parse(raw.toString('utf8')); } catch (error) { throw new CliError('INVALID_SNAPSHOT_JSON', '快照不是有效 JSON: ' + error.message); }
    if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) throw new CliError('INVALID_SNAPSHOT', '快照顶层必须是 JSON 对象');
    const sha256 = crypto.createHash('sha256').update(raw).digest('hex');
    const generatedAt = new Date().toISOString();
    const analysis = analyzeConfigDoc(snapshot, { t, sha256 });
    const report = buildConfigDocReport(analysis, { t, generatedAt, language, reportId: idOverride || analysis.meta.id });
    report.schemaVersion = 1;
    report.language = language;
    report.generatedAt = generatedAt;
    const artifactsDir = resolveArtifactsDir(root, config);
    const outDir = assertWithin(artifactsDir, path.join(artifactsDir, 'config', report.id));
    const baseName = report.id + '-config-doc-' + language;
    const htmlPath = path.join(outDir, baseName + '.html');
    const markdownPath = path.join(outDir, baseName + '.md');
    const jsonPath = path.join(outDir, baseName + '.json');
    run = createRun(root, 'config-doc', { stage: 'realize', trigger: 'skill', inputs: { snapshotId: analysis.meta.id, reportId: report.id, snapshotSha256: sha256, snapshotSynthetic: analysis.meta.synthetic } });
    ensureDir(outDir);
    writeTextAtomic(htmlPath, renderReportHtml(report, t, { generatedAt, version: REPORT_VERSION }));
    writeTextAtomic(markdownPath, renderReportMarkdown(report, t, { generatedAt, version: REPORT_VERSION }));
    writeJsonAtomic(jsonPath, report);
    const outputs = [
      { type: 'config-doc-report-html', path: relativePosix(root, htmlPath) },
      { type: 'config-doc-report-json', path: relativePosix(root, jsonPath) },
      { type: 'config-doc-report-markdown', path: relativePosix(root, markdownPath) },
    ];
    run.record('snapshot-read', { status: 'observed', detail: { snapshotId: analysis.meta.id, sha256, synthetic: analysis.meta.synthetic, bytes: raw.length } });
    run.record('config-doc-analyzed', { status: 'inferred', detail: { reportId: report.id, tone: report.tone, counts: report.resultSummary.counts, gapCodes: report.resultSummary.gapCodes } });
    run.record('config-doc-rendered', { status: 'observed', detail: { reportId: report.id, verdict: report.verdict, tone: report.tone, resultSummary: report.resultSummary } });
    const finalRun = run.finish({ status: 'completed', summary: { reportId: report.id, snapshotId: analysis.meta.id, verdict: report.verdict, tone: report.tone, resultSummary: report.resultSummary, synthetic: analysis.meta.synthetic }, outputs, warnings: report.resultSummary.gapCodes });
    const payload = {
      ok: true, skill: 'config-doc', reportId: report.id, snapshotId: analysis.meta.id, title: report.title,
      verdict: report.verdict, tone: report.tone, snapshotSynthetic: analysis.meta.synthetic,
      resultSummary: report.resultSummary, dataGaps: report.dataGaps,
      htmlPath: relativePosix(root, htmlPath), markdownPath: relativePosix(root, markdownPath), jsonPath: relativePosix(root, jsonPath), runId: finalRun.id,
    };
    stdout.write(JSON.stringify(payload, null, 2) + '\n');
  } catch (error) {
    if (run) { try { run.fail(error); } catch { /* 保留原始错误 */ } }
    const info = errorInfo(error);
    stderr.write(JSON.stringify({ ok: false, error: info }) + '\n');
    process.exitCode = error instanceof CliError || info.code !== 'INTERNAL_ERROR' ? 1 : 2;
  }
}
