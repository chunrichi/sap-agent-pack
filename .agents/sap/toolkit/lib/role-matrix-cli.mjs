import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createRun } from './evidence.mjs';
import { ensureDir, relativePosix, writeJsonAtomic, writeTextAtomic } from './fsutil.mjs';
import { createTranslator } from './i18n.mjs';
import { CliError } from './report-cli.mjs';
import { REPORT_VERSION, renderReportHtml, renderReportMarkdown } from './report-render.mjs';
import { analyzeRoleMatrix, buildRoleMatrixReport, SAFE_REPORT_ID } from './role-matrix.mjs';
import { loadProjectConfig, resolveArtifactsDir, resolveRoot } from './workspace.mjs';

function errorInfo(error) {
  if (error instanceof CliError) return { code: error.code, message: error.message };
  const message = error instanceof Error ? error.message : String(error);
  const match = /^([A-Z][A-Z0-9_]+):\s*(.+)$/s.exec(message);
  return match ? { code: match[1], message: match[2] } : { code: 'INTERNAL_ERROR', message };
}

export function runRoleMatrixCli(argv = process.argv.slice(2), { stdout = process.stdout, stderr = process.stderr } = {}) {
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
    if (values.snapshot === undefined || !String(values.snapshot).trim()) throw new CliError('SNAPSHOT_REQUIRED', 'role-matrix 必须提供 --snapshot <角色与授权快照 JSON>（团队设计或导出的只读快照）');
    const snapshotPath = path.resolve(root, values.snapshot);
    if (!fs.existsSync(snapshotPath) || !fs.statSync(snapshotPath).isFile()) throw new CliError('SNAPSHOT_NOT_FOUND', '未找到快照文件: ' + snapshotPath);
    const raw = fs.readFileSync(snapshotPath);
    let snapshot;
    try { snapshot = JSON.parse(raw.toString('utf8')); } catch (error) { throw new CliError('INVALID_SNAPSHOT_JSON', '快照不是有效 JSON: ' + error.message); }
    if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) throw new CliError('INVALID_SNAPSHOT', '快照顶层必须是 JSON 对象');
    const sha256 = crypto.createHash('sha256').update(raw).digest('hex');
    const generatedAt = new Date().toISOString();
    const analysis = analyzeRoleMatrix(snapshot, { t, sha256 });
    const report = buildRoleMatrixReport(analysis, { t, generatedAt, language, reportId: idOverride || analysis.meta.id });
    const html = renderReportHtml(report, t, { generatedAt, version: REPORT_VERSION });
    const markdown = renderReportMarkdown(report, t, { generatedAt, version: REPORT_VERSION });
    const artifactsDir = resolveArtifactsDir(root, config);
    const outDir = path.join(artifactsDir, 'roles', report.id);
    const baseName = report.id + '-role-matrix-' + language;
    const htmlPath = path.join(outDir, baseName + '.html');
    const markdownPath = path.join(outDir, baseName + '.md');
    const jsonPath = path.join(outDir, baseName + '.json');
    run = createRun(root, 'role-matrix', { stage: 'realize', trigger: 'skill', inputs: { snapshotId: analysis.meta.id, snapshotSha256: sha256, snapshotSynthetic: analysis.meta.synthetic } });
    ensureDir(outDir);
    writeTextAtomic(htmlPath, html);
    writeTextAtomic(markdownPath, markdown);
    writeJsonAtomic(jsonPath, report);
    const outputs = [
      { type: 'role-matrix-html', path: relativePosix(root, htmlPath) },
      { type: 'role-matrix-json', path: relativePosix(root, jsonPath) },
      { type: 'role-matrix-markdown', path: relativePosix(root, markdownPath) },
    ];
    run.record('snapshot-read', { status: 'observed', detail: { snapshotId: analysis.meta.id, sha256, synthetic: analysis.meta.synthetic, bytes: raw.length } });
    run.record('sod-checked', { status: 'inferred', detail: { rules: report.resultSummary.sod.rules, conflicts: report.resultSummary.sod.conflicts, high: report.resultSummary.sod.high, medium: report.resultSummary.sod.medium, low: report.resultSummary.sod.low, roleLevel: report.resultSummary.sod.roleLevel, userLevel: report.resultSummary.sod.userLevel, warnings: report.resultSummary.warnings.total } });
    run.record('role-matrix-rendered', { status: 'observed', detail: { reportId: report.id, verdict: report.verdict, tone: report.tone, resultSummary: report.resultSummary } });
    const warningCodes = report.resultSummary.warnings.codes;
    const finalRun = run.finish({ status: 'completed', summary: { reportId: report.id, snapshotId: analysis.meta.id, verdict: report.verdict, tone: report.tone, resultSummary: report.resultSummary, synthetic: analysis.meta.synthetic }, outputs, warnings: warningCodes });
    const payload = { ok: true, skill: 'role-matrix', reportId: report.id, snapshotId: analysis.meta.id, title: report.title, verdict: report.verdict, tone: report.tone, snapshotSynthetic: analysis.meta.synthetic, resultSummary: report.resultSummary, sodFindings: report.sodFindings, warnings: warningCodes, htmlPath: relativePosix(root, htmlPath), markdownPath: relativePosix(root, markdownPath), jsonPath: relativePosix(root, jsonPath), runId: finalRun.id };
    stdout.write(JSON.stringify(payload, null, 2) + '\n');
  } catch (error) {
    if (run) { try { run.fail(error); } catch { /* 保留原始错误 */ } }
    const info = errorInfo(error);
    stderr.write(JSON.stringify({ ok: false, error: info }) + '\n');
    process.exitCode = error instanceof CliError || info.code !== 'INTERNAL_ERROR' ? 1 : 2;
  }
}
