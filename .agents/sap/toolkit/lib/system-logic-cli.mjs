// system-logic-cli.mjs — v0.8.0 全系统逻辑反演 CLI：先校验/构建内存产物，再创建 run 与写 8 个文件；输入只读。
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createRun } from './evidence.mjs';
import { assertWithin, ensureDir, relativePosix, writeTextAtomic } from './fsutil.mjs';
import { CliError } from './report-cli.mjs';
import { loadProjectConfig, resolveArtifactsDir, resolveRoot } from './workspace.mjs';
import { SAFE_REPORT_ID_RE, SYSTEM_LOGIC_SNAPSHOT_MAX_BYTES, SYSTEM_LOGIC_VERSION } from './system-logic-model.mjs';
import { buildSystemLogic, SKILL_NAME, SYSTEM_LOGIC_OUTPUTS } from './system-logic.mjs';

function errorInfo(error) {
  if (error instanceof CliError) return { code: error.code, message: error.message };
  if (error && typeof error.code === 'string' && /^[A-Z][A-Z0-9_]+$/.test(error.code)) return { code: error.code, message: String(error.message || '') };
  const m = /^([A-Z][A-Z0-9_]+):\s*([\s\S]+)$/.exec(error instanceof Error ? error.message : String(error));
  if (m) return { code: m[1], message: m[2] };
  return { code: 'INTERNAL_ERROR', message: error instanceof Error ? error.message : String(error) };
}

export function runSystemLogicCli(argv = process.argv.slice(2), { stdout = process.stdout, stderr = process.stderr } = {}) {
  let run = null;
  try {
    let values;
    try { ({ values } = parseArgs({ args: argv, options: { snapshot: { type: 'string' }, id: { type: 'string' }, root: { type: 'string' } }, allowPositionals: false })); }
    catch (error) { throw new CliError('INVALID_ARGUMENTS', error.message); }
    const root = resolveRoot(values.root);
    const config = loadProjectConfig(root);
    if (!config) throw new CliError('NOT_INITIALIZED', '尚未初始化项目配置，请先运行 sap-setup init');
    const language = config.language || 'zh-CN';
    if (language !== 'zh-CN') throw new CliError('UNSUPPORTED_LANGUAGE', '当前仅交付 zh-CN，项目配置语言为 ' + language);
    let idOverride = null;
    if (values.id !== undefined) { const candidate = String(values.id).trim(); if (!SAFE_REPORT_ID_RE.test(candidate)) throw new CliError('INVALID_ID', '--id 需为 2–64 位字母、数字、点、下划线或连字符，并以字母或数字开头'); idOverride = candidate; }
    if (values.snapshot === undefined || !String(values.snapshot).trim()) throw new CliError('SNAPSHOT_REQUIRED', 'system-logic 必须提供 --snapshot <system-scan.json>（本地只读全系统证据快照，不连接 SAP）');
    const snapshotPath = path.resolve(root, values.snapshot);
    if (!fs.existsSync(snapshotPath) || !fs.statSync(snapshotPath).isFile()) throw new CliError('SNAPSHOT_NOT_FOUND', '未找到快照文件: ' + snapshotPath);
    const stat = fs.statSync(snapshotPath);
    if (stat.size > SYSTEM_LOGIC_SNAPSHOT_MAX_BYTES) throw new CliError('SNAPSHOT_TOO_LARGE', '快照大小 ' + stat.size + ' 字节超过上限 ' + SYSTEM_LOGIC_SNAPSHOT_MAX_BYTES + ' 字节');
    const raw = fs.readFileSync(snapshotPath);
    if (raw.length > SYSTEM_LOGIC_SNAPSHOT_MAX_BYTES) throw new CliError('SNAPSHOT_TOO_LARGE', '快照大小 ' + raw.length + ' 字节超过上限 ' + SYSTEM_LOGIC_SNAPSHOT_MAX_BYTES + ' 字节');
    let snapshot;
    try { snapshot = JSON.parse(raw.toString('utf8')); } catch (error) { throw new CliError('INVALID_SNAPSHOT_JSON', '快照不是有效 JSON: ' + error.message); }
    if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) throw new CliError('INVALID_SNAPSHOT', '快照顶层必须是 JSON 对象');
    const sha256 = crypto.createHash('sha256').update(raw).digest('hex');
    const generatedAt = new Date().toISOString();
    const artifactsDir = resolveArtifactsDir(root, config);
    // 完整校验 + 分析 + 全部渲染都在创建 run / 写任何产物之前完成。
    const result = buildSystemLogic(snapshot, { sha256, rawBytes: raw.length, generatedAt, reportId: idOverride });
    const reportId = result.reportId;
    if (!SAFE_REPORT_ID_RE.test(reportId)) throw new CliError('INVALID_ID', '报告 ID 非法: ' + reportId);
    const outDir = assertWithin(artifactsDir, path.join(artifactsDir, 'logic', reportId));
    if (artifactsDir !== outDir && !outDir.startsWith(artifactsDir + path.sep)) throw new CliError('INVALID_ARTIFACTS_DIR', '产物目录超出 artifactsDir');
    run = createRun(root, SKILL_NAME, { stage: 'realize', trigger: 'skill', inputs: { snapshotId: result.analysis.snapshot.id, reportId, snapshotSha256: sha256, snapshotSynthetic: result.analysis.snapshot.synthetic, outputCount: result.files.length } });
    ensureDir(outDir);
    const outputs = [];
    for (const file of result.files) {
      const abs = assertWithin(outDir, path.join(outDir, file.path));
      ensureDir(path.dirname(abs));
      writeTextAtomic(abs, file.content);
      outputs.push(relativePosix(root, abs));
    }
    run.record('snapshot-read', { status: 'observed', detail: { snapshotId: result.analysis.snapshot.id, sha256, rawBytes: raw.length, synthetic: result.analysis.snapshot.synthetic } });
    run.record('system-logic-analyzed', { status: 'inferred', detail: { counts: result.analysis.counts, verdict: result.analysis.verdict, engineGapCodes: result.analysis.engineGaps.map((g) => g.code) } });
    run.record('system-logic-rendered', { status: 'observed', detail: { outputCount: result.files.length, diagrams: result.diagrams.map((d) => d.file), htmlBytes: result.files[0].content.length } });
    const finalRun = run.finish({ status: 'completed', summary: { reportId, verdict: result.analysis.verdict, counts: result.analysis.counts, coverage: result.analysis.coverage, warnings: result.summary.warnings }, outputs, warnings: result.summary.warnings });
    const outBase = path.join(artifactsDir, 'logic', reportId);
    const payload = {
      ok: true, skill: SKILL_NAME, version: SYSTEM_LOGIC_VERSION, reportId, snapshotId: result.analysis.snapshot.id, title: result.title + ' · 全系统逻辑反演',
      tone: result.analysis.verdict.tone, verdict: result.analysis.verdict, snapshotSynthetic: result.analysis.snapshot.synthetic, snapshotHash: sha256,
      resultSummary: result.summary, warnings: result.summary.warnings,
      portalPath: relativePosix(root, path.join(outBase, 'index.html')), markdownPath: relativePosix(root, path.join(outBase, 'index.md')),
      jsonPath: relativePosix(root, path.join(outBase, 'system-logic.json')), manifestPath: relativePosix(root, path.join(outBase, 'manifest.json')),
      diagrams: result.diagrams.map((d) => ({ ...d, path: relativePosix(root, path.join(outBase, d.file)) })), outputCount: result.files.length, outputs, runId: finalRun.id,
    };
    stdout.write(JSON.stringify(payload, null, 2) + '\n');
  } catch (error) {
    if (run) { try { run.fail(error); } catch { /* 保留原始错误 */ } }
    const info = errorInfo(error);
    stderr.write(JSON.stringify({ ok: false, error: info }) + '\n');
    const known = error instanceof CliError || info.code !== 'INTERNAL_ERROR';
    process.exitCode = known ? 1 : 2;
  }
}

export const SYSTEM_LOGIC_CLI_VERSION = SYSTEM_LOGIC_VERSION;
