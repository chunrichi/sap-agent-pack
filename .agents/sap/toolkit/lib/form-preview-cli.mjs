// form-preview-cli.mjs — smartform-preview / adobe-preview 共用 CLI：
// 校验参数与快照 → 离线布局分析 → 渲染 HTML/Markdown/JSON → 写运行证据；不连接 SAP、不产出 PDF。
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createRun } from './evidence.mjs';
import { assertWithin, ensureDir, relativePosix, writeJsonAtomic, writeTextAtomic } from './fsutil.mjs';
import { createTranslator } from './i18n.mjs';
import { CliError } from './report-cli.mjs';
import { REPORT_VERSION } from './report-render.mjs';
import { analyzeFormPreview, buildFormPreviewReport, SAFE_ID, SKILLS } from './form-preview.mjs';
import { renderFormPreviewHtml, renderFormPreviewMarkdown } from './form-preview-render.mjs';
import { loadProjectConfig, resolveArtifactsDir, resolveRoot } from './workspace.mjs';

function errorInfo(error) {
  if (error instanceof CliError) return { code: error.code, message: error.message };
  const message = error instanceof Error ? error.message : String(error);
  const match = /^([A-Z][A-Z0-9_]+):\s*(.+)$/s.exec(message);
  return match ? { code: match[1], message: match[2] } : { code: 'INTERNAL_ERROR', message };
}

export function runFormPreviewCli(argv = process.argv.slice(2), skill, { stdout = process.stdout, stderr = process.stderr } = {}) {
  let run = null;
  try {
    if (!SKILLS.includes(skill)) throw new Error('未知的预览技能: ' + skill);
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
      if (!SAFE_ID.test(candidate)) throw new CliError('INVALID_ID', '--id 需为 2–64 位字母、数字、点、下划线或连字符，并以字母或数字开头');
      idOverride = candidate;
    }
    if (values.snapshot === undefined || !String(values.snapshot).trim()) {
      throw new CliError('SNAPSHOT_REQUIRED', skill + ' 必须提供 --snapshot <布局快照 JSON>（离线布局快照，不连接 SAP）');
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
    const analysis = analyzeFormPreview(snapshot, { t, skill });
    const report = buildFormPreviewReport(analysis, { t, skill, generatedAt, language, reportId: idOverride || analysis.meta.id, sha256 });
    const html = renderFormPreviewHtml(report, t, { generatedAt, version: REPORT_VERSION });
    const markdown = renderFormPreviewMarkdown(report, t, { generatedAt, version: REPORT_VERSION });

    const outDir = assertWithin(artifactsDir, path.join(artifactsDir, 'forms', 'preview', report.id));
    const baseName = report.id + '-' + skill + '-' + language;
    const htmlPath = path.join(outDir, baseName + '.html');
    const markdownPath = path.join(outDir, baseName + '.md');
    const jsonPath = path.join(outDir, baseName + '.json');

    run = createRun(root, skill, {
      stage: 'realize', trigger: 'skill',
      inputs: { snapshotId: analysis.meta.id, reportId: report.id, snapshotSha256: sha256, snapshotSynthetic: analysis.meta.synthetic }
    });
    ensureDir(outDir);
    writeTextAtomic(htmlPath, html);
    writeTextAtomic(markdownPath, markdown);
    writeJsonAtomic(jsonPath, report);
    const outputs = [
      { type: skill + '-report-html', path: relativePosix(root, htmlPath) },
      { type: skill + '-report-json', path: relativePosix(root, jsonPath) },
      { type: skill + '-report-markdown', path: relativePosix(root, markdownPath) }
    ];
    run.record('snapshot-read', { status: 'observed', detail: { snapshotId: analysis.meta.id, sha256, synthetic: analysis.meta.synthetic, bytes: raw.length } });
    run.record('form-layout-validated', { status: 'inferred', detail: { reportId: report.id, pages: report.resultSummary.pages.total, items: report.resultSummary.items.total, byKind: report.resultSummary.items.byKind, warnings: report.resultSummary.warnings.total, missingFields: report.resultSummary.missingFields.occurrences } });
    run.record('form-preview-rendered', { status: 'observed', detail: { reportId: report.id, skill, tone: report.tone, verdict: report.verdict, pages: report.resultSummary.pages.total, items: report.resultSummary.items.total, warnings: report.resultSummary.warnings.total } });
    const warningCodes = report.resultSummary.warnings.codes;
    const finalRun = run.finish({
      status: 'completed',
      summary: { reportId: report.id, snapshotId: analysis.meta.id, skill, tone: report.tone, verdict: report.verdict, resultSummary: report.resultSummary, synthetic: analysis.meta.synthetic },
      outputs, warnings: warningCodes
    });
    const payload = {
      ok: true, skill, reportId: report.id, snapshotId: analysis.meta.id, title: report.title,
      verdict: report.verdict, tone: report.tone, snapshotSynthetic: analysis.meta.synthetic,
      resultSummary: report.resultSummary, warnings: warningCodes,
      htmlPath: relativePosix(root, htmlPath), markdownPath: relativePosix(root, markdownPath), jsonPath: relativePosix(root, jsonPath),
      runId: finalRun.id
    };
    stdout.write(JSON.stringify(payload, null, 2) + '\n');
  } catch (error) {
    if (run) { try { run.fail(error); } catch (error2) { void error2; } }
    const info = errorInfo(error);
    stderr.write(JSON.stringify({ ok: false, error: info }) + '\n');
    process.exitCode = error instanceof CliError || info.code !== 'INTERNAL_ERROR' ? 1 : 2;
  }
}
