// solution-docs-cli.mjs — solution-docs v0.7.0 CLI：校验参数/快照 → 构建文档 → 写 27 个产物与运行证据。
// 任何校验失败（参数/路径/结构/枚举/重复 ID/超限/无内容）都在写产物与建 run 之前返回；输入快照只读不改写。
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createRun } from './evidence.mjs';
import { assertWithin, ensureDir, relativePosix, writeTextAtomic } from './fsutil.mjs';
import { createTranslator } from './i18n.mjs';
import { CliError } from './report-cli.mjs';
import { loadProjectConfig, resolveArtifactsDir, resolveRoot } from './workspace.mjs';
import { SAFE_ID_RE, SNAPSHOT_MAX_BYTES, DOC_VERSION } from './doc-model.mjs';
import { buildSolutionDocs, SKILL_NAME, VOLUME_FILE_KEYS, DOC_TITLE_KEYS } from './solution-docs.mjs';

function errorInfo(error) {
  if (error instanceof CliError) return { code: error.code, message: error.message };
  const message = error instanceof Error ? error.message : String(error);
  const m = /^([A-Z][A-Z0-9_]+):\s*([\s\S]+)$/.exec(message);
  if (m) return { code: m[1], message: m[2] };
  return { code: 'INTERNAL_ERROR', message };
}

const OUTPUT_TYPE_BY_EXT = Object.freeze({ html: 'html', md: 'markdown', json: 'json', svg: 'svg' });

export function runSolutionDocsCli(argv = process.argv.slice(2), { stdout = process.stdout, stderr = process.stderr } = {}) {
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
      if (!SAFE_ID_RE.test(candidate)) throw new CliError('INVALID_ID', '--id 需为 2–64 位字母、数字、点、下划线或连字符，并以字母或数字开头');
      idOverride = candidate;
    }
    if (values.snapshot === undefined || !String(values.snapshot).trim()) throw new CliError('SNAPSHOT_REQUIRED', 'solution-docs 必须提供 --snapshot <solution.json>（本地只读快照，不连接 SAP）');
    const snapshotPath = path.resolve(root, values.snapshot);
    if (!fs.existsSync(snapshotPath) || !fs.statSync(snapshotPath).isFile()) throw new CliError('SNAPSHOT_NOT_FOUND', '未找到快照文件: ' + snapshotPath);
    const stat = fs.statSync(snapshotPath);
    if (stat.size > SNAPSHOT_MAX_BYTES) throw new CliError('SNAPSHOT_TOO_LARGE', '快照大小 ' + stat.size + ' 字节超过上限 ' + SNAPSHOT_MAX_BYTES + ' 字节');
    const raw = fs.readFileSync(snapshotPath);
    if (raw.length > SNAPSHOT_MAX_BYTES) throw new CliError('SNAPSHOT_TOO_LARGE', '快照大小 ' + raw.length + ' 字节超过上限 ' + SNAPSHOT_MAX_BYTES + ' 字节');
    let snapshot;
    try { snapshot = JSON.parse(raw.toString('utf8')); } catch (error) { throw new CliError('INVALID_SNAPSHOT_JSON', '快照不是有效 JSON: ' + error.message); }
    if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) throw new CliError('INVALID_SNAPSHOT', '快照顶层必须是 JSON 对象');
    const sha256 = crypto.createHash('sha256').update(raw).digest('hex');
    const generatedAt = new Date().toISOString();
    const artifactsDir = resolveArtifactsDir(root, config);

    // 完整校验 + 全部渲染在创建 run / 写入任何文件之前完成。
    const result = buildSolutionDocs(snapshot, { t, sha256, rawBytes: raw.length, generatedAt, reportId: idOverride, language });
    const reportId = result.reportId;
    if (!SAFE_ID_RE.test(reportId)) throw new CliError('INVALID_ID', '报告 ID 非法: ' + reportId);
    const outDir = assertWithin(artifactsDir, path.join(artifactsDir, 'docs', reportId));
    if (artifactsDir !== outDir && !outDir.startsWith(artifactsDir + path.sep)) throw new CliError('INVALID_ARTIFACTS_DIR', '产物目录超出 artifactsDir');

    run = createRun(root, SKILL_NAME, { stage: 'realize', trigger: 'skill', inputs: { snapshotId: result.snapshot.id, reportId, snapshotSha256: sha256, snapshotSynthetic: result.snapshot.synthetic, outputCount: result.files.length } });
    ensureDir(outDir);
    const outputs = [];
    for (const file of result.files) {
      const abs = assertWithin(outDir, path.join(outDir, file.path));
      writeTextAtomic(abs, file.content);
      outputs.push({ type: 'solution-docs-' + (OUTPUT_TYPE_BY_EXT[file.type] || 'file'), path: relativePosix(root, abs) });
    }
    const warnCodes = result.resultSummary.warnings.codes;
    run.record('snapshot-read', { status: 'observed', detail: { snapshotId: result.snapshot.id, sha256, synthetic: result.snapshot.synthetic, bytes: raw.length, source: result.snapshot.source, capturedAt: result.snapshot.capturedAt } });
    run.record('solution-docs-analyzed', { status: 'inferred', detail: { reportId, tone: result.tone, grade: result.quality.overall.grade, overallScore: result.quality.overall.score, counts: result.quality.counts, warnings: warnCodes, warningCount: result.model.warnings.length, brokenReferences: result.quality.trace.brokenReferences, documentCoverage: result.resultSummary.documents } });
    run.record('solution-docs-rendered', { status: 'observed', detail: { reportId, outputCount: result.files.length, documents: 6, portal: true, knowledgeModel: true, manifest: true, diagrams: 5, diagramTruncations: result.resultSummary.warnings.diagramTruncations, verdict: result.verdict } });
    const finalRun = run.finish({ status: 'completed', summary: { reportId, snapshotId: result.snapshot.id, tone: result.tone, verdict: result.verdict, grade: result.quality.overall.grade, score: result.quality.overall.score, resultSummary: result.resultSummary, synthetic: result.snapshot.synthetic }, outputs, warnings: warnCodes });
    const outBase = path.join(outDir);
    const documents = result.volumeOrder.map((key) => ({
      key, title: t(DOC_TITLE_KEYS[key]), fileKey: VOLUME_FILE_KEYS[key],
      html: relativePosix(root, path.join(outBase, VOLUME_FILE_KEYS[key] + '.html')),
      md: relativePosix(root, path.join(outBase, VOLUME_FILE_KEYS[key] + '.md')),
      json: relativePosix(root, path.join(outBase, VOLUME_FILE_KEYS[key] + '.json')),
      completeness: { score: result.docs[key].completeness.score, grade: result.docs[key].completeness.grade, gradeLabel: result.docs[key].completeness.gradeLabel },
    }));
    const diagrams = result.diagramMeta.map((dg) => ({ key: dg.key, title: dg.title, file: relativePosix(root, path.join(outBase, dg.file)), truncated: dg.truncated, width: dg.width, height: dg.height }));
    const payload = {
      ok: true, skill: SKILL_NAME, reportId, snapshotId: result.snapshot.id, title: result.title, tone: result.tone, verdict: result.verdict,
      snapshotSynthetic: result.snapshot.synthetic, snapshotHash: sha256, resultSummary: result.resultSummary, warnings: warnCodes,
      portalPath: relativePosix(root, path.join(outBase, 'index.html')), portalMarkdownPath: relativePosix(root, path.join(outBase, 'index.md')),
      manifestPath: relativePosix(root, path.join(outBase, 'manifest.json')), knowledgeModelPath: relativePosix(root, path.join(outBase, 'knowledge-model.json')),
      documents, diagrams, outputCount: result.files.length, runId: finalRun.id,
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

export const SOLUTION_DOCS_CLI_VERSION = DOC_VERSION;
