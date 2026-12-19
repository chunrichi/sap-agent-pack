import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createRun } from './evidence.mjs';
import { assertWithin, ensureDir, relativePosix, writeJsonAtomic, writeTextAtomic } from './fsutil.mjs';
import { createTranslator } from './i18n.mjs';
import { REPORT_VERSION, renderReportHtml, renderReportMarkdown } from './report-render.mjs';
import { CliError } from './report-cli.mjs';
import { evaluateCutoverReadiness } from './cutover-readiness.mjs';
import { loadProjectConfig, resolveArtifactsDir, resolveRoot } from './workspace.mjs';

const REPORT_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$/;

function errorInfo(error) {
  if (error instanceof CliError) return { code: error.code, message: error.message };
  const message = error instanceof Error ? error.message : String(error);
  const m = /^([A-Z][A-Z0-9_]+):\s*(.+)$/s.exec(message);
  return m ? { code: m[1], message: m[2] } : { code: 'INTERNAL_ERROR', message };
}

export function runCutoverCli(argv) {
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
    if (!values.snapshot) throw new CliError('SNAPSHOT_REQUIRED', 'cutover-readiness 必须提供 --snapshot <切换计划与演练快照 JSON>；只读消费人工/项目团队整理的快照');
    let artifactId = null;
    if (values.id !== undefined) {
      artifactId = String(values.id).trim();
      if (!REPORT_ID_PATTERN.test(artifactId)) throw new CliError('INVALID_ID', '--id 需为 2–64 位字母、数字、点、下划线或连字符，且以字母或数字开头');
    }
    const snapshotPath = path.resolve(root, values.snapshot);
    if (!fs.existsSync(snapshotPath) || !fs.statSync(snapshotPath).isFile()) throw new CliError('SNAPSHOT_NOT_FOUND', '未找到快照文件: ' + snapshotPath);
    const raw = fs.readFileSync(snapshotPath);
    let snapshot;
    try { snapshot = JSON.parse(raw.toString('utf8')); } catch (error) { throw new CliError('INVALID_SNAPSHOT_JSON', '快照不是有效 JSON: ' + error.message); }
    if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) throw new CliError('INVALID_SNAPSHOT', '快照顶层必须是 JSON 对象');
    if (snapshot.schemaVersion !== 1) throw new CliError('UNSUPPORTED_SNAPSHOT_VERSION', '仅支持 schemaVersion: 1 的快照');
    const sha256 = crypto.createHash('sha256').update(raw).digest('hex');
    const generatedAt = new Date().toISOString();
    const report = evaluateCutoverReadiness(snapshot, { t, sha256, artifactId });
    report.schemaVersion = 1;
    report.language = language;
    report.generatedAt = generatedAt;
    const outDir = assertWithin(artifactsDir, path.join(artifactsDir, 'cutover', report.id));
    const baseName = report.id + '-cutover-readiness-' + language;
    const htmlPath = path.join(outDir, baseName + '.html');
    const markdownPath = path.join(outDir, baseName + '.md');
    const jsonPath = path.join(outDir, baseName + '.json');
    run = createRun(root, 'cutover-readiness', { stage: 'run', trigger: 'skill', inputs: { snapshotId: report.snapshot.id, reportId: report.id, snapshotSha256: sha256, snapshotSynthetic: report.snapshot.synthetic } });
    ensureDir(outDir);
    writeTextAtomic(htmlPath, renderReportHtml(report, t, { generatedAt, version: REPORT_VERSION }));
    writeTextAtomic(markdownPath, renderReportMarkdown(report, t, { generatedAt, version: REPORT_VERSION }));
    writeJsonAtomic(jsonPath, report);
    const outputs = [
      { type: 'cutover-readiness-report-html', path: relativePosix(root, htmlPath) },
      { type: 'cutover-readiness-report-json', path: relativePosix(root, jsonPath) },
      { type: 'cutover-readiness-report-markdown', path: relativePosix(root, markdownPath) }
    ];
    run.record('snapshot-read', { status: 'observed', detail: { snapshotId: report.snapshot.id, sha256, synthetic: report.snapshot.synthetic, bytes: raw.length } });
    run.record('cutover-readiness-rendered', { status: 'observed', detail: { reportId: report.id, ready: report.ready, verdict: report.verdict, tone: report.tone, findings: report.resultSummary.findings, counts: { tasks: report.resultSummary.counts.tasks, rehearsals: report.resultSummary.counts.rehearsals, rollback: report.resultSummary.counts.rollback, approvals: report.resultSummary.counts.approvals } } });
    const finalRun = run.finish({ status: 'completed', summary: { reportId: report.id, snapshotId: report.snapshot.id, ready: report.ready, verdict: report.verdict, tone: report.tone, resultSummary: report.resultSummary, synthetic: report.snapshot.synthetic }, outputs, warnings: [] });
    process.stdout.write(JSON.stringify({
      ok: true, skill: 'cutover-readiness', reportId: report.id, snapshotId: report.snapshot.id, title: report.title,
      ready: report.ready, verdict: report.verdict, tone: report.tone, snapshotSynthetic: report.snapshot.synthetic,
      resultSummary: report.resultSummary,
      htmlPath: relativePosix(root, htmlPath), markdownPath: relativePosix(root, markdownPath), jsonPath: relativePosix(root, jsonPath), runId: finalRun.id
    }, null, 2) + '\n');
  } catch (error) {
    if (run) { try { run.fail(error); } catch { /* 保留原始错误 */ } }
    const info = errorInfo(error);
    process.stderr.write(JSON.stringify({ ok: false, error: info }) + '\n');
    process.exitCode = error instanceof CliError || info.code !== 'INTERNAL_ERROR' ? 1 : 2;
  }
}
