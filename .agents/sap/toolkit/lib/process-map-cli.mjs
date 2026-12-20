import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createRun } from './evidence.mjs';
import { ensureDir, relativePosix, writeJsonAtomic, writeTextAtomic } from './fsutil.mjs';
import { createTranslator } from './i18n.mjs';
import { CliError } from './report-cli.mjs';
import { analyzeProcessMap, buildProcessMapReport, PROCESS_MAP_VERSION, SAFE_REPORT_ID } from './process-map.mjs';
import { renderProcessMapHtml, renderProcessMapMarkdown } from './process-map-render.mjs';
import { loadProjectConfig, resolveArtifactsDir, resolveRoot } from './workspace.mjs';

// process-map-cli v0.6.0：校验参数与快照全部通过后才创建 run 并写产物；失败不留下产物/证据。
function errorInfo(error) {
  if (error instanceof CliError) return { code: error.code, message: error.message };
  const message = error instanceof Error ? error.message : String(error);
  const match = /^([A-Z][A-Z0-9_]+):\s*(.+)$/s.exec(message);
  return match ? { code: match[1], message: match[2] } : { code: 'INTERNAL_ERROR', message };
}

export function runProcessMapCli(argv = process.argv.slice(2), { stdout = process.stdout, stderr = process.stderr } = {}) {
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
    if (values.snapshot === undefined || !String(values.snapshot).trim()) throw new CliError('SNAPSHOT_REQUIRED', 'process-map 必须提供 --snapshot <流程地图快照 JSON>（本地只读快照，不连接 SAP）');
    const snapshotPath = path.resolve(root, values.snapshot);
    if (!fs.existsSync(snapshotPath) || !fs.statSync(snapshotPath).isFile()) throw new CliError('SNAPSHOT_NOT_FOUND', '未找到快照文件: ' + snapshotPath);
    const raw = fs.readFileSync(snapshotPath);
    let snapshot;
    try { snapshot = JSON.parse(raw.toString('utf8')); } catch (error) { throw new CliError('INVALID_SNAPSHOT_JSON', '快照不是有效 JSON: ' + error.message); }
    if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) throw new CliError('INVALID_SNAPSHOT', '快照顶层必须是 JSON 对象');
    if (snapshot.schemaVersion !== 1) throw new CliError('UNSUPPORTED_SNAPSHOT_VERSION', '仅支持 schemaVersion: 1 的流程地图快照');
    const sha256 = crypto.createHash('sha256').update(raw).digest('hex');
    const generatedAt = new Date().toISOString();
    const analysis = analyzeProcessMap(snapshot, { t, sha256 });
    const report = buildProcessMapReport(analysis, { t, generatedAt, language, reportId: idOverride || analysis.meta.id });
    const html = renderProcessMapHtml(report, t, { generatedAt, version: PROCESS_MAP_VERSION });
    const markdown = renderProcessMapMarkdown(report, t, { generatedAt, version: PROCESS_MAP_VERSION });
    const artifactsDir = resolveArtifactsDir(root, config);
    const outDir = path.join(artifactsDir, 'process', report.id);
    const baseName = report.id + '-process-map-' + language;
    const htmlPath = path.join(outDir, baseName + '.html');
    const markdownPath = path.join(outDir, baseName + '.md');
    const jsonPath = path.join(outDir, baseName + '.json');
    run = createRun(root, 'process-map', { stage: 'realize', trigger: 'skill', inputs: { snapshotId: analysis.meta.id, reportId: report.id, snapshotSha256: sha256, snapshotSynthetic: analysis.meta.synthetic } });
    ensureDir(outDir);
    writeTextAtomic(htmlPath, html);
    writeTextAtomic(markdownPath, markdown);
    writeJsonAtomic(jsonPath, report);
    const outputs = [
      { type: 'process-map-report-html', path: relativePosix(root, htmlPath) },
      { type: 'process-map-report-json', path: relativePosix(root, jsonPath) },
      { type: 'process-map-report-markdown', path: relativePosix(root, markdownPath) },
    ];
    run.record('snapshot-read', { status: 'observed', detail: { snapshotId: analysis.meta.id, sha256, synthetic: analysis.meta.synthetic, bytes: raw.length } });
    run.record('process-map-analyzed', { status: 'inferred', detail: { nodes: report.resultSummary.counts.nodes.total, byLevel: report.resultSummary.counts.nodes.byLevel, byFit: report.resultSummary.counts.nodes.byFit, gaps: report.resultSummary.counts.nodes.gaps, partial: report.resultSummary.counts.nodes.partial, notAssessed: report.resultSummary.counts.nodes.notAssessed, cboObjects: report.resultSummary.counts.cbo.distinct, warnings: report.resultSummary.counts.warnings.total, reasonCodes: report.resultSummary.reasonCodes } });
    run.record('process-map-rendered', { status: 'observed', detail: { reportId: report.id, verdict: report.verdict, tone: report.tone, counts: report.resultSummary.counts } });
    const warningCodes = report.resultSummary.counts.warnings.codes;
    const finalRun = run.finish({ status: 'completed', summary: { reportId: report.id, snapshotId: analysis.meta.id, verdict: report.verdict, tone: report.tone, resultSummary: report.resultSummary, synthetic: analysis.meta.synthetic }, outputs, warnings: warningCodes });
    const payload = { ok: true, skill: 'process-map', reportId: report.id, snapshotId: analysis.meta.id, title: report.title, verdict: report.verdict, tone: report.tone, snapshotSynthetic: analysis.meta.synthetic, resultSummary: report.resultSummary, warnings: warningCodes, htmlPath: relativePosix(root, htmlPath), markdownPath: relativePosix(root, markdownPath), jsonPath: relativePosix(root, jsonPath), runId: finalRun.id };
    stdout.write(JSON.stringify(payload, null, 2) + '\n');
  } catch (error) {
    if (run) { try { run.fail(error); } catch { /* 保留原始错误 */ } }
    const info = errorInfo(error);
    stderr.write(JSON.stringify({ ok: false, error: info }) + '\n');
    process.exitCode = error instanceof CliError || info.code !== 'INTERNAL_ERROR' ? 1 : 2;
  }
}
