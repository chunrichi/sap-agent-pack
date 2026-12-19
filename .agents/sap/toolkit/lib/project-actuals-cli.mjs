import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createRun } from './evidence.mjs';
import { ensureDir, relativePosix, writeJsonAtomic, writeTextAtomic } from './fsutil.mjs';
import { createTranslator } from './i18n.mjs';
import { validateProjectModel } from './project-model.mjs';
import { REPORT_VERSION } from './report-render.mjs';
import { CliError } from './report-cli.mjs';
import { evaluateProjectActuals } from './project-actuals.mjs';
import { renderActualsHtml, renderActualsMarkdown } from './project-actuals-render.mjs';
import { loadProjectConfig, resolveArtifactsDir, resolveRoot } from './workspace.mjs';

function errorInfo(error) { if (error instanceof CliError) return { code: error.code, message: error.message }; const message = error instanceof Error ? error.message : String(error); const m = /^([A-Z][A-Z0-9_]+):\s*(.+)$/s.exec(message); return m ? { code: m[1], message: m[2] } : { code: 'INTERNAL_ERROR', message }; }

export function runProjectActualsCli(argv) {
  let run = null;
  try {
    let values;
    try { ({ values } = parseArgs({ args: argv, options: { project: { type: 'string' }, snapshot: { type: 'string' }, id: { type: 'string' }, root: { type: 'string' } }, allowPositionals: false })); }
    catch (error) { throw new CliError('INVALID_ARGUMENTS', error.message); }
    const root = resolveRoot(values.root);
    const config = loadProjectConfig(root);
    if (!config) throw new CliError('NOT_INITIALIZED', '尚未初始化项目配置，请先运行 sap-setup init');
    const language = config.language || 'zh-CN';
    let t; try { t = createTranslator(language); } catch (error) { throw new CliError('UNSUPPORTED_LANGUAGE', error.message); }
    const projectCode = String(values.project || config.project?.code || '').trim();
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]{1,31}$/.test(projectCode)) throw new CliError('INVALID_PROJECT_CODE', '项目代码只能包含 2–32 位字母、数字、点、下划线或连字符；请用 --project 指定已有项目');
    let requestedId = null;
    if (values.id !== undefined) {
      requestedId = String(values.id).trim();
      if (!/^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$/.test(requestedId)) throw new CliError('INVALID_ID', '--id 需为 2–64 位字母、数字、点、下划线或连字符');
    }
    if (!values.snapshot) throw new CliError('SNAPSHOT_REQUIRED', 'project-actuals 必须提供 --snapshot <实际快照 JSON>；快照需由用户/PMO 整理提供，不是 SAP 自动导出');
    const artifactsDir = resolveArtifactsDir(root, config);
    const modelPath = path.join(artifactsDir, 'projects', projectCode, `${projectCode}-project.json`);
    if (!fs.existsSync(modelPath) || !fs.statSync(modelPath).isFile()) throw new CliError('MODEL_NOT_FOUND', `未找到项目模型 ${relativePosix(root, modelPath)}；请先用 project-dashboard 创建该项目的基线计划`);
    let model; let modelRaw;
    try { modelRaw = fs.readFileSync(modelPath); model = JSON.parse(modelRaw.toString('utf8')); }
    catch (error) { throw new CliError('INVALID_PROJECT_MODEL', `无法解析项目模型: ${error.message}`); }
    if (!model || typeof model !== 'object' || Array.isArray(model) || model.code !== projectCode) throw new CliError('INVALID_PROJECT_MODEL', `项目模型代码与 ${projectCode} 不一致`);
    const valid = validateProjectModel(model);
    if (!valid.valid) throw new CliError('INVALID_PROJECT_MODEL', `项目模型校验失败: ${valid.errors.map((e) => e.code).join(', ')}`);
    const snapshotPath = path.resolve(root, values.snapshot);
    if (!fs.existsSync(snapshotPath) || !fs.statSync(snapshotPath).isFile()) throw new CliError('SNAPSHOT_NOT_FOUND', `未找到快照文件: ${snapshotPath}`);
    const raw = fs.readFileSync(snapshotPath);
    let snapshot; try { snapshot = JSON.parse(raw.toString('utf8')); } catch (error) { throw new CliError('INVALID_SNAPSHOT_JSON', `快照不是有效 JSON: ${error.message}`); }
    if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) throw new CliError('INVALID_SNAPSHOT', '快照顶层必须是 JSON 对象');
    if (snapshot.schemaVersion !== 1) throw new CliError('UNSUPPORTED_SNAPSHOT_VERSION', '仅支持 schemaVersion: 1 的快照');
    const sha256 = crypto.createHash('sha256').update(raw).digest('hex');
    const modelSha256 = crypto.createHash('sha256').update(modelRaw).digest('hex');
    const generatedAt = new Date().toISOString();
    const report = evaluateProjectActuals(model, snapshot, { t, sha256, modelSha256, id: requestedId });
    report.schemaVersion = 1; report.language = language; report.generatedAt = generatedAt;
    const actualsId = report.id;
    const outDir = path.join(artifactsDir, 'projects', projectCode, 'actuals', actualsId);
    const baseName = `${projectCode}-actuals-${actualsId}-${language}`;
    const htmlPath = path.join(outDir, `${baseName}.html`);
    const markdownPath = path.join(outDir, `${baseName}.md`);
    const jsonPath = path.join(outDir, `${baseName}.json`);
    run = createRun(root, 'project-actuals', { stage: 'run', trigger: 'skill', inputs: { projectCode, actualsId, modelPath: relativePosix(root, modelPath), modelSha256, snapshotId: report.snapshot.id, snapshotSha256: sha256, snapshotSynthetic: report.snapshot.synthetic } });
    ensureDir(outDir);
    writeTextAtomic(htmlPath, renderActualsHtml(report, t, { generatedAt, version: REPORT_VERSION }));
    writeTextAtomic(markdownPath, renderActualsMarkdown(report, t, { generatedAt, version: REPORT_VERSION }));
    writeJsonAtomic(jsonPath, report);
    const outputs = [
      { type: 'project-actuals-html', path: relativePosix(root, htmlPath) },
      { type: 'project-actuals-json', path: relativePosix(root, jsonPath) },
      { type: 'project-actuals-markdown', path: relativePosix(root, markdownPath) }
    ];
    run.record('snapshot-read', { status: 'observed', detail: { snapshotId: report.snapshot.id, sha256, synthetic: report.snapshot.synthetic, bytes: raw.length, asOf: report.resultSummary.asOf, reportedTasks: report.resultSummary.reportedTasks, leafTasks: report.resultSummary.leafTasks } });
    run.record('baseline-read', { status: 'observed', detail: { projectCode, modelPath: relativePosix(root, modelPath), sha256: modelSha256, leafTasks: report.resultSummary.leafTasks } });
    run.record('actuals-board-rendered', { status: 'observed', detail: { actualsId, tone: report.tone, verdict: report.verdict, resultSummary: report.resultSummary } });
    const finalRun = run.finish({ status: 'completed', summary: { actualsId, projectCode, tone: report.tone, verdict: report.verdict, snapshotSynthetic: report.snapshot.synthetic, resultSummary: report.resultSummary }, outputs, warnings: [] });
    process.stdout.write(`${JSON.stringify({ ok: true, skill: 'project-actuals', reportId: actualsId, projectCode, title: report.title, verdict: report.verdict, tone: report.tone, snapshotSynthetic: report.snapshot.synthetic, resultSummary: report.resultSummary, htmlPath: relativePosix(root, htmlPath), markdownPath: relativePosix(root, markdownPath), jsonPath: relativePosix(root, jsonPath), runId: finalRun.id }, null, 2)}\n`);
  } catch (error) {
    if (run) { try { run.fail(error); } catch { /* 保留原始错误 */ } }
    const info = errorInfo(error);
    process.stderr.write(`${JSON.stringify({ ok: false, error: info })}\n`);
    process.exitCode = error instanceof CliError || info.code !== 'INTERNAL_ERROR' ? 1 : 2;
  }
}
