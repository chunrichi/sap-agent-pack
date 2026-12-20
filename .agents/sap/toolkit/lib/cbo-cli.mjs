import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { CliError, loadSnapshotJson, normalizeSnapshotMeta } from './report-cli.mjs';
import { createTranslator } from './i18n.mjs';
import { createRun } from './evidence.mjs';
import { ensureDir, relativePosix, writeJsonAtomic, writeTextAtomic } from './fsutil.mjs';
import { loadProjectConfig, resolveRoot, resolveArtifactsDir } from './workspace.mjs';
import { REPORT_VERSION } from './report-render.mjs';
import { renderCboHtml, renderCboMarkdown } from './cbo-render.mjs';

// cbo-cli v0.6.0：CBO 盘点/关系图共享的显式 --snapshot 参数、项目上下文、证据与输出流程。
// 所有校验在写产物和创建 run 之前完成；失败输入不会产生 sap-artifacts 产物或 run 目录。

const REPORT_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$/;

export function validateCboReportId(id) { return typeof id === 'string' && REPORT_ID_RE.test(id); }

export function cboErrorInfo(error) {
  if (error instanceof CliError) return { code: error.code, message: error.message };
  const message = error instanceof Error ? error.message : String(error);
  const m = /^([A-Z][A-Z0-9_]+):\s*(.+)$/s.exec(message);
  return m ? { code: m[1], message: m[2] } : { code: 'INTERNAL_ERROR', message };
}

export function loadCboContext(argv, skill) {
  let values;
  try {
    ({ values } = parseArgs({
      args: argv,
      options: { snapshot: { type: 'string' }, id: { type: 'string' }, root: { type: 'string' } },
      allowPositionals: false
    }));
  } catch (error) { throw new CliError('INVALID_ARGUMENTS', error.message); }
  if (values.id !== undefined) {
    const id = String(values.id).trim();
    if (!REPORT_ID_RE.test(id)) throw new CliError('INVALID_ID', '--id 需为 2–64 位字母、数字、点、下划线或连字符，且以字母或数字开头');
    values.id = id;
  }
  const root = resolveRoot(values.root);
  const config = loadProjectConfig(root);
  if (!config) throw new CliError('NOT_INITIALIZED', '尚未初始化项目配置，请先运行 sap-setup init');
  const language = config.language || 'zh-CN';
  let t;
  try { t = createTranslator(language); } catch (error) { throw new CliError('UNSUPPORTED_LANGUAGE', error.message); }
  if (!values.snapshot) throw new CliError('SNAPSHOT_REQUIRED', skill + ' 必须显式提供 --snapshot <CBO 快照 JSON>；本技能不连接 SAP，也不自动读取绑定');
  const artifactsDir = resolveArtifactsDir(root, config);
  const snapshotPath = path.resolve(root, values.snapshot);
  if (!fs.existsSync(snapshotPath) || !fs.statSync(snapshotPath).isFile()) throw new CliError('SNAPSHOT_NOT_FOUND', '未找到快照文件: ' + snapshotPath);
  const loaded = loadSnapshotJson(snapshotPath);
  const meta = normalizeSnapshotMeta(loaded.snapshot.meta, loaded.sha256);
  return {
    values, root, config, language, t, artifactsDir, snapshotPath,
    snapshot: loaded.snapshot, sha256: loaded.sha256, rawBytes: loaded.rawBytes, meta,
    generatedAt: new Date().toISOString()
  };
}

export function executeCboSkill({ skill, argv, stemSuffix, buildReport, extraPayload }) {
  let run = null;
  try {
    const ctx = loadCboContext(argv, skill);
    const id = ctx.values.id || ctx.meta.id;
    if (!REPORT_ID_RE.test(id)) throw new CliError('INVALID_ID', '报告 ID 需为 2–64 位字母、数字、点、下划线或连字符，且以字母或数字开头');
    const report = buildReport(ctx.snapshot, {
      t: ctx.t, meta: ctx.meta, reportId: id, generatedAt: ctx.generatedAt, language: ctx.language, sha256: ctx.sha256
    });
    if (!report || typeof report !== 'object') throw new CliError('INVALID_REPORT', '分析未生成报告');
    report.id = id;
    report.schemaVersion = 1;
    report.language = ctx.language;
    report.generatedAt = ctx.generatedAt;
    report.snapshot = { ...ctx.meta, sha256: ctx.sha256 };
    report.warnings = Array.isArray(report.warnings) ? report.warnings : [];
    const outDir = path.join(ctx.artifactsDir, 'cbo', id);
    const baseName = id + '-' + stemSuffix + '-' + ctx.language;
    const htmlPath = path.join(outDir, baseName + '.html');
    const markdownPath = path.join(outDir, baseName + '.md');
    const jsonPath = path.join(outDir, baseName + '.json');
    run = createRun(ctx.root, skill, {
      stage: 'explore', trigger: 'skill',
      inputs: { reportId: id, snapshotId: ctx.meta.id, snapshotSha256: ctx.sha256, snapshotSynthetic: ctx.meta.synthetic }
    });
    ensureDir(outDir);
    writeTextAtomic(htmlPath, renderCboHtml(report, ctx.t, { generatedAt: ctx.generatedAt, version: REPORT_VERSION }));
    writeTextAtomic(markdownPath, renderCboMarkdown(report, ctx.t, { generatedAt: ctx.generatedAt, version: REPORT_VERSION }));
    writeJsonAtomic(jsonPath, report);
    const outputs = [
      { type: skill + '-report-html', path: relativePosix(ctx.root, htmlPath) },
      { type: skill + '-report-json', path: relativePosix(ctx.root, jsonPath) },
      { type: skill + '-report-markdown', path: relativePosix(ctx.root, markdownPath) }
    ];
    run.record('snapshot-read', {
      status: 'observed',
      detail: { snapshotId: ctx.meta.id, sha256: ctx.sha256, synthetic: ctx.meta.synthetic, bytes: ctx.rawBytes }
    });
    if (report.kind === 'cbo-inventory') {
      run.record('inventory-analyzed', {
        status: 'observed',
        detail: { reportId: id, counts: report.resultSummary.counts, topReusable: report.resultSummary.topReusable.slice(0, 3).map((x) => x.name) }
      });
    } else {
      run.record('relation-graph-analyzed', {
        status: 'observed',
        detail: { reportId: id, counts: report.resultSummary.counts, topHubs: report.resultSummary.topHubs.slice(0, 3).map((x) => x.name) }
      });
      run.record('relation-graph-svg-rendered', {
        status: 'observed',
        detail: { mode: report.graph.display.mode, nodeCount: report.graph.display.nodeCount, edgeCount: report.graph.display.edgeCount }
      });
    }
    run.record('cbo-report-rendered', {
      status: 'observed',
      detail: { reportId: id, verdict: report.verdict, tone: report.tone, outputs: outputs.map((o) => o.path) }
    });
    const finalRun = run.finish({
      status: 'completed',
      summary: { reportId: id, verdict: report.verdict, tone: report.tone, synthetic: ctx.meta.synthetic, resultSummary: report.resultSummary },
      outputs, warnings: report.warnings
    });
    const relative = {
      htmlPath: relativePosix(ctx.root, htmlPath),
      markdownPath: relativePosix(ctx.root, markdownPath),
      jsonPath: relativePosix(ctx.root, jsonPath)
    };
    const extra = extraPayload ? extraPayload({ report, ...relative, root: ctx.root }) : {};
    const payload = {
      ok: true, skill, reportId: id, title: report.title, verdict: report.verdict, tone: report.tone,
      snapshotSynthetic: ctx.meta.synthetic, resultSummary: report.resultSummary, ...extra,
      htmlPath: relative.htmlPath, markdownPath: relative.markdownPath, jsonPath: relative.jsonPath,
      runId: finalRun.id, warnings: report.warnings
    };
    process.stdout.write(JSON.stringify(payload, null, 2) + '\n');
  } catch (error) {
    if (run) { try { run.fail(error); } catch { /* 保留原始错误 */ } }
    const info = cboErrorInfo(error);
    process.stderr.write(JSON.stringify({ ok: false, error: info }) + '\n');
    process.exitCode = error instanceof CliError || info.code !== 'INTERNAL_ERROR' ? 1 : 2;
  }
}
