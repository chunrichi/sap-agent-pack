import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createRun } from './evidence.mjs';
import { ensureDir, relativePosix, writeJsonAtomic, writeTextAtomic } from './fsutil.mjs';
import { createTranslator } from './i18n.mjs';
import { CliError, loadSnapshotJson } from './report-cli.mjs';
import { REPORT_VERSION, renderReportHtml, renderReportMarkdown } from './report-render.mjs';
import { loadProjectConfig, resolveArtifactsDir, resolveRoot } from './workspace.mjs';
import { buildAbapCompareReport } from './abap-compare.mjs';

function errorInfo(error) {
  if (error instanceof CliError) return { code: error.code, message: error.message };
  const message = error instanceof Error ? error.message : String(error);
  const matched = /^([A-Z][A-Z0-9_]+):\s*(.+)$/s.exec(message);
  return matched ? { code: matched[1], message: matched[2] } : { code: 'INTERNAL_ERROR', message };
}
const REPORT_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$/;

export function runAbapCompareCli(argv) {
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
    if (!values.snapshot) throw new CliError('SNAPSHOT_REQUIRED', '必须使用 --snapshot <compare.json> 提供多版本源码快照');
    const snapshotPath = path.resolve(root, values.snapshot);
    if (!fs.existsSync(snapshotPath) || !fs.statSync(snapshotPath).isFile()) throw new CliError('SNAPSHOT_NOT_FOUND', '未找到快照文件: ' + snapshotPath);
    const loaded = loadSnapshotJson(snapshotPath);
    let reportId = null;
    if (values.id !== undefined) {
      reportId = String(values.id).trim();
      if (!REPORT_ID_RE.test(reportId)) throw new CliError('INVALID_ID', '--id 需为 2–64 位字母、数字、点、下划线或连字符');
    }
    const generatedAt = new Date().toISOString();
    const report = buildAbapCompareReport(loaded.snapshot, { t, language, generatedAt, sha256: loaded.sha256, id: reportId });
    if (!REPORT_ID_RE.test(report.id || '')) throw new CliError('INVALID_REPORT_ID', '报告 id 需为仅含字母、数字、点、下划线或连字符的安全文件名');
    report.schemaVersion = 1; report.language = language; report.generatedAt = generatedAt;
    const artifactsDir = resolveArtifactsDir(root, config);
    const outDir = path.join(artifactsDir, 'abap', 'compare', report.id);
    const baseName = report.id + '-abap-compare-' + language;
    const htmlPath = path.join(outDir, baseName + '.html');
    const markdownPath = path.join(outDir, baseName + '.md');
    const jsonPath = path.join(outDir, baseName + '.json');
    const summary = report.resultSummary;
    run = createRun(root, 'abap-compare', { stage: 'realize', trigger: 'skill', inputs: { snapshotId: report.snapshot.id, reportId: report.id, snapshotSha256: loaded.sha256, snapshotSynthetic: report.snapshot.synthetic, variantCount: report.variants.length, baselineId: report.baselineId } });
    ensureDir(outDir);
    const html = renderReportHtml(report, t, { generatedAt, version: REPORT_VERSION });
    const markdown = renderReportMarkdown(report, t, { generatedAt, version: REPORT_VERSION });
    writeTextAtomic(htmlPath, html);
    writeTextAtomic(markdownPath, markdown);
    writeJsonAtomic(jsonPath, report);
    const outputs = [
      { type: 'abap-compare-report-html', path: relativePosix(root, htmlPath) },
      { type: 'abap-compare-report-json', path: relativePosix(root, jsonPath) },
      { type: 'abap-compare-report-markdown', path: relativePosix(root, markdownPath) },
    ];
    run.record('snapshot-read', { status: 'observed', detail: { snapshotId: report.snapshot.id, sha256: loaded.sha256, synthetic: report.snapshot.synthetic, bytes: loaded.rawBytes, variants: report.variants.length } });
    run.record('compare-analyzed', { status: 'inferred', detail: { baselineId: report.baselineId, tone: report.tone, counts: summary.counts, objects: summary.objects, changedLines: summary.changedLines, hunks: summary.hunks, signals: summary.signals, authorityCheckRemoved: summary.authorityCheckRemoved } });
    run.record('compare-report-rendered', { status: 'observed', detail: { reportId: report.id, verdict: report.verdict, tone: report.tone, outputs } });
    const finalRun = run.finish({ status: 'completed', summary: { reportId: report.id, snapshotId: report.snapshot.id, baselineId: report.baselineId, variantCount: report.variants.length, tone: report.tone, verdictKey: summary.verdictKey, counts: summary.counts, allIdentical: summary.allIdentical, synthetic: report.snapshot.synthetic }, outputs, warnings: [] });
    const payload = {
      ok: true, skill: 'abap-compare', reportId: report.id, snapshotId: report.snapshot.id, snapshotSynthetic: report.snapshot.synthetic,
      title: report.title, verdict: report.verdict, tone: report.tone, resultSummary: summary,
      htmlPath: relativePosix(root, htmlPath), markdownPath: relativePosix(root, markdownPath), jsonPath: relativePosix(root, jsonPath), runId: finalRun.id,
    };
    process.stdout.write(JSON.stringify(payload, null, 2) + '\n');
  } catch (error) {
    if (run) { try { run.fail(error); } catch { /* 保留原始错误 */ } }
    const info = errorInfo(error);
    process.stderr.write(JSON.stringify({ ok: false, error: info }) + '\n');
    process.exitCode = error instanceof CliError || info.code !== 'INTERNAL_ERROR' ? 1 : 2;
  }
}
