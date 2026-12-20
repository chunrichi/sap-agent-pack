import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createRun } from './evidence.mjs';
import { assertWithin, ensureDir, relativePosix, writeJsonAtomic, writeTextAtomic } from './fsutil.mjs';
import { createTranslator } from './i18n.mjs';
import { REPORT_VERSION, renderReportHtml, renderReportMarkdown } from './report-render.mjs';
import { CliError } from './report-cli.mjs';
import { analyzeUatScenarios, buildUatScenariosReport, SAFE_REPORT_ID } from './uat-scenarios.mjs';
import { renderUatDefectsCsv, renderUatStepsCsv } from './uat-scenarios-render.mjs';
import { loadProjectConfig, resolveArtifactsDir, resolveRoot } from './workspace.mjs';

function errorInfo(error) {
  if (error instanceof CliError) return { code: error.code, message: error.message };
  const message = error instanceof Error ? error.message : String(error);
  const match = /^([A-Z][A-Z0-9_]+):\s*(.+)$/s.exec(message);
  return match ? { code: match[1], message: match[2] } : { code: 'INTERNAL_ERROR', message };
}

export function runUatScenariosCli(argv = process.argv.slice(2), { stdout = process.stdout, stderr = process.stderr } = {}) {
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
    if (values.snapshot === undefined || !String(values.snapshot).trim()) throw new CliError('SNAPSHOT_REQUIRED', 'uat-scenarios 必须提供 --snapshot <UAT/SIT 场景与执行快照 JSON>；只读消费团队整理的场景与执行快照');
    const snapshotPath = path.resolve(root, values.snapshot);
    if (!fs.existsSync(snapshotPath) || !fs.statSync(snapshotPath).isFile()) throw new CliError('SNAPSHOT_NOT_FOUND', '未找到快照文件: ' + snapshotPath);
    const raw = fs.readFileSync(snapshotPath);
    let snapshot;
    try { snapshot = JSON.parse(raw.toString('utf8')); } catch (error) { throw new CliError('INVALID_SNAPSHOT_JSON', '快照不是有效 JSON: ' + error.message); }
    if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) throw new CliError('INVALID_SNAPSHOT', '快照顶层必须是 JSON 对象');
    if (snapshot.schemaVersion !== 1) throw new CliError('UNSUPPORTED_SNAPSHOT_VERSION', '仅支持 schemaVersion: 1 的 UAT/SIT 场景快照');
    const sha256 = crypto.createHash('sha256').update(raw).digest('hex');
    const generatedAt = new Date().toISOString();
    const analysis = analyzeUatScenarios(snapshot, { t, sha256 });
    const report = buildUatScenariosReport(analysis, { t, generatedAt, language, reportId: idOverride || undefined });
    const html = renderReportHtml(report, t, { generatedAt, version: REPORT_VERSION });
    const markdown = renderReportMarkdown(report, t, { generatedAt, version: REPORT_VERSION });
    const stepsCsv = renderUatStepsCsv(report, t);
    const defectsCsv = renderUatDefectsCsv(report, t);
    const outDir = assertWithin(artifactsDir, path.join(artifactsDir, 'uat', report.id));
    const base = report.id + '-uat-scenarios-' + language;
    const csvBase = report.id + '-uat-';
    const htmlPath = path.join(outDir, base + '.html');
    const markdownPath = path.join(outDir, base + '.md');
    const jsonPath = path.join(outDir, base + '.json');
    const stepsCsvPath = path.join(outDir, csvBase + 'scenarios-' + language + '.csv');
    const defectsCsvPath = path.join(outDir, csvBase + 'defects-' + language + '.csv');
    run = createRun(root, 'uat-scenarios', { stage: 'run', trigger: 'skill', inputs: { snapshotId: report.snapshot.id, reportId: report.id, snapshotSha256: sha256, snapshotSynthetic: report.snapshot.synthetic } });
    ensureDir(outDir);
    writeTextAtomic(htmlPath, html);
    writeTextAtomic(markdownPath, markdown);
    writeJsonAtomic(jsonPath, report);
    writeTextAtomic(stepsCsvPath, stepsCsv);
    writeTextAtomic(defectsCsvPath, defectsCsv);
    const outputs = [
      { type: 'uat-scenarios-report-html', path: relativePosix(root, htmlPath) },
      { type: 'uat-scenarios-report-json', path: relativePosix(root, jsonPath) },
      { type: 'uat-scenarios-report-markdown', path: relativePosix(root, markdownPath) },
      { type: 'uat-scenarios-steps-csv', path: relativePosix(root, stepsCsvPath) },
      { type: 'uat-scenarios-defects-csv', path: relativePosix(root, defectsCsvPath) }
    ];
    run.record('snapshot-read', { status: 'observed', detail: { snapshotId: report.snapshot.id, sha256, synthetic: report.snapshot.synthetic, bytes: raw.length } });
    run.record('uat-scenarios-analyzed', { status: 'inferred', detail: { scenarios: report.resultSummary.counts.scenarios, steps: report.resultSummary.counts.steps, defects: report.resultSummary.counts.defects, tone: report.tone, reasonCodes: report.resultSummary.reasonCodes, warnings: report.resultSummary.counts.warnings } });
    run.record('uat-scenarios-rendered', { status: 'observed', detail: { reportId: report.id, verdict: report.verdict, tone: report.tone, files: outputs.length, outputs } });
    const warningCodes = report.resultSummary.counts.warnings.codes;
    const finalRun = run.finish({ status: 'completed', summary: { reportId: report.id, snapshotId: report.snapshot.id, verdict: report.verdict, tone: report.tone, resultSummary: report.resultSummary, synthetic: report.snapshot.synthetic }, outputs, warnings: warningCodes });
    const payload = {
      ok: true, skill: 'uat-scenarios', reportId: report.id, snapshotId: report.snapshot.id, title: report.title,
      verdict: report.verdict, tone: report.tone, snapshotSynthetic: report.snapshot.synthetic,
      resultSummary: report.resultSummary, warnings: warningCodes,
      htmlPath: relativePosix(root, htmlPath), markdownPath: relativePosix(root, markdownPath), jsonPath: relativePosix(root, jsonPath),
      stepsCsvPath: relativePosix(root, stepsCsvPath), defectsCsvPath: relativePosix(root, defectsCsvPath),
      outputCount: outputs.length, runId: finalRun.id
    };
    stdout.write(JSON.stringify(payload, null, 2) + '\n');
  } catch (error) {
    if (run) { try { run.fail(error); } catch { /* 保留原始错误 */ } }
    const info = errorInfo(error);
    stderr.write(JSON.stringify({ ok: false, error: info }) + '\n');
    process.exitCode = error instanceof CliError || info.code !== 'INTERNAL_ERROR' ? 1 : 2;
  }
}
