import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createRun } from './evidence.mjs';
import { ensureDir, relativePosix, writeJsonAtomic, writeTextAtomic } from './fsutil.mjs';
import { createTranslator } from './i18n.mjs';
import { REPORT_VERSION, renderReportHtml, renderReportMarkdown } from './report-render.mjs';
import { loadBindingsIfExists, loadProjectConfig, resolveArtifactsDir, resolveRoot } from './workspace.mjs';

export class CliError extends Error {
  constructor(code, message) { super(message); this.code = code; this.name = 'CliError'; }
}

function errorInfo(error) {
  if (error instanceof CliError) return { code: error.code, message: error.message };
  const message = error instanceof Error ? error.message : String(error);
  const m = /^([A-Z][A-Z0-9_]+):\s*(.+)$/s.exec(message);
  if (m) return { code: m[1], message: m[2] };
  return { code: 'INTERNAL_ERROR', message };
}

export function parseReportArgs(argv) {
  let values;
  try {
    ({ values } = parseArgs({ args: argv, options: { snapshot: { type: 'string' }, root: { type: 'string' } }, allowPositionals: false }));
  } catch (error) { throw new CliError('INVALID_ARGUMENTS', error.message); }
  return values;
}

export function loadReportContext(argv, primaryCapability) {
  const args = parseReportArgs(argv);
  const root = resolveRoot(args.root);
  const config = loadProjectConfig(root);
  if (!config) throw new CliError('NOT_INITIALIZED', '尚未初始化项目配置，请先运行 sap-setup init');
  const language = config.language || 'zh-CN';
  let t;
  try { t = createTranslator(language); } catch (error) { throw new CliError('UNSUPPORTED_LANGUAGE', error.message); }
  let snapshotPath = null;
  if (args.snapshot) snapshotPath = path.resolve(root, args.snapshot);
  else {
    const bindings = loadBindingsIfExists(root);
    const binding = bindings && bindings.bindings && bindings.bindings[primaryCapability];
    if (!binding || binding.kind !== 'file-snapshot' || !binding.path) {
      throw new CliError('NO_SNAPSHOT_SOURCE', `能力 ${primaryCapability} 没有可读取的 file-snapshot 绑定；请先用 sap-setup record 绑定导出快照，或显式传入 --snapshot <file>`);
    }
    snapshotPath = path.resolve(root, binding.path);
  }
  if (!fs.existsSync(snapshotPath) || !fs.statSync(snapshotPath).isFile()) throw new CliError('SNAPSHOT_NOT_FOUND', `未找到快照文件: ${snapshotPath}`);
  return { args, root, config, language, t, snapshotPath };
}

export function loadSnapshotJson(snapshotPath) {
  const raw = fs.readFileSync(snapshotPath);
  let snapshot;
  try { snapshot = JSON.parse(raw.toString('utf8')); } catch (error) { throw new CliError('INVALID_SNAPSHOT_JSON', `快照不是有效 JSON: ${error.message}`); }
  if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) throw new CliError('INVALID_SNAPSHOT', '快照顶层必须是 JSON 对象');
  if (snapshot.schemaVersion !== 1) throw new CliError('UNSUPPORTED_SNAPSHOT_VERSION', '仅支持 schemaVersion: 1 的快照');
  if (!snapshot.meta || typeof snapshot.meta !== 'object' || Array.isArray(snapshot.meta)) throw new CliError('INVALID_SNAPSHOT_META', '快照缺少 meta 对象');
  const synthetic = snapshot.meta.synthetic === true;
  return { snapshot, sha256: crypto.createHash('sha256').update(raw).digest('hex'), rawBytes: raw.length, synthetic };
}

export function normalizeSnapshotMeta(meta, sha256) {
  if (meta.synthetic !== true && meta.synthetic !== false) throw new CliError('INVALID_SNAPSHOT_META', 'meta.synthetic 必须显式填写 true 或 false');
  const id = String(meta.id || '').trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$/.test(id)) throw new CliError('INVALID_SNAPSHOT_META', 'meta.id 需为 2-64 位字母、数字、点、下划线或连字符，并用作产物目录/文件名');
  const capturedAt = meta.capturedAt ? String(meta.capturedAt) : null;
  const source = meta.source ? String(meta.source) : null;
  return { id, synthetic: meta.synthetic, capturedAt, source, system: meta.system || null, sha256 };
}

export function resolveReportRun({ skill, argv, primaryCapability, subdir, stemSuffix, stage = 'run', buildReport }) {
  let run = null;
  try {
    const ctx = loadReportContext(argv, primaryCapability);
    const { snapshot, sha256 } = loadSnapshotJson(ctx.snapshotPath);
    const generatedAt = new Date().toISOString();
    const report = buildReport(snapshot, { t: ctx.t, config: ctx.config, sha256, generatedAt, language: ctx.language });
    if (!report || typeof report !== 'object') throw new CliError('INVALID_REPORT', '分析未生成报告');
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$/.test(report.id || '')) throw new CliError('INVALID_REPORT_ID', '报告 id 需为仅含字母、数字、点、下划线或连字符的安全文件名');
    report.schemaVersion = 1;
    report.language = ctx.language;
    report.generatedAt = generatedAt;
    const meta = normalizeSnapshotMeta(snapshot.meta, sha256);
    report.snapshot = meta;
    const artifactsDir = resolveArtifactsDir(ctx.root, ctx.config);
    const outDir = path.join(artifactsDir, subdir, report.id);
    const baseName = `${report.id}-${stemSuffix}-${ctx.language}`;
    const htmlPath = path.join(outDir, `${baseName}.html`);
    const markdownPath = path.join(outDir, `${baseName}.md`);
    const jsonPath = path.join(outDir, `${baseName}.json`);
    run = createRun(ctx.root, skill, { stage, trigger: 'skill', inputs: { snapshotId: meta.id, snapshotSha256: sha256, snapshotSynthetic: meta.synthetic } });
    ensureDir(outDir);
    const html = renderReportHtml(report, ctx.t, { generatedAt, version: REPORT_VERSION });
    const markdown = renderReportMarkdown(report, ctx.t, { generatedAt, version: REPORT_VERSION });
    writeTextAtomic(htmlPath, html);
    writeTextAtomic(markdownPath, markdown);
    writeJsonAtomic(jsonPath, report);
    const outputs = [
      { type: 'report-html', path: relativePosix(ctx.root, htmlPath) },
      { type: 'report-json', path: relativePosix(ctx.root, jsonPath) },
      { type: 'report-markdown', path: relativePosix(ctx.root, markdownPath) }
    ];
    run.record('snapshot-read', { status: 'observed', detail: { snapshotId: meta.id, sha256, synthetic: meta.synthetic, bytes: fs.statSync(ctx.snapshotPath).size } });
    run.record('report-rendered', { status: 'observed', detail: { reportId: report.id, verdict: report.verdict, tone: report.tone, findings: report.resultSummary || null } });
    const finalRun = run.finish({ status: 'completed', summary: { reportId: report.id, verdict: report.verdict, tone: report.tone, resultSummary: report.resultSummary || null, synthetic: meta.synthetic }, outputs, warnings: report.warnings || [] });
    const payload = {
      ok: true, skill, reportId: report.id, title: report.title, verdict: report.verdict, tone: report.tone,
      snapshotSynthetic: meta.synthetic, resultSummary: report.resultSummary || null,
      htmlPath: relativePosix(ctx.root, htmlPath), markdownPath: relativePosix(ctx.root, markdownPath), jsonPath: relativePosix(ctx.root, jsonPath), runId: finalRun.id
    };
    process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
  } catch (error) {
    if (run) { try { run.fail(error); } catch { /* 保留原始错误 */ } }
    const info = errorInfo(error);
    process.stderr.write(`${JSON.stringify({ ok: false, error: info })}\n`);
    process.exitCode = error instanceof CliError || info.code !== 'INTERNAL_ERROR' ? 1 : 2;
  }
}
