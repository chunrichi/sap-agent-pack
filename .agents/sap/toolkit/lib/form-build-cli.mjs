// form-build-cli.mjs — smartform-build / smartform-to-adobe / adobe-build 共用 CLI：
// 先拒绝写入意图 → 校验参数与布局快照 → 生成离线构建/转换计划 → 写 HTML/Markdown/JSON 与运行证据；不连接 SAP/ADS。
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createRun } from './evidence.mjs';
import { assertWithin, ensureDir, relativePosix, writeJsonAtomic, writeTextAtomic } from './fsutil.mjs';
import { createTranslator, SAP_ROOT } from './i18n.mjs';
import { CliError } from './report-cli.mjs';
import { renderReportHtml, renderReportMarkdown } from './report-render.mjs';
import { parseYaml } from './yaml.mjs';
import { FORM_BUILD_VERSION, SAFE_ID, SKILLS, analyzeFormBuild, buildFormBuildReport, detectWriteIntent } from './form-build.mjs';
import { loadProjectConfig, resolveArtifactsDir, resolveRoot } from './workspace.mjs';

const SUBDIRS = Object.freeze({ 'smartform-build': ['forms', 'build'], 'smartform-to-adobe': ['forms', 'convert'], 'adobe-build': ['forms', 'build'] });
const WRITE_GATE_MESSAGE = '当前没有 SAP 表单写入/激活连接器，也没有 ADS / Adobe 表单写入能力；本环境未授权且不支持创建/激活/转换/打印表单或生成可部署表单/PDF。已拒绝写入意图，未写出任何产物、未创建运行记录。请仅使用离线规格/映射/可行性报告；写入需未来真实连接器与用户逐次明确确认。';

function errorInfo(error) {
  if (error instanceof CliError) return { code: error.code, message: error.message };
  const message = error instanceof Error ? error.message : String(error);
  const matched = /^([A-Z][A-Z0-9_]+):\s*(.+)$/s.exec(message);
  return matched ? { code: matched[1], message: matched[2] } : { code: 'INTERNAL_ERROR', message };
}

// 只读能力注册表，仅用于可行性报告说明当前已注册能力；不读取绑定、不伪造能力。
export function readCapabilityRegistry() {
  try {
    const file = path.join(SAP_ROOT, 'capabilities', 'registry.yaml');
    if (!fs.existsSync(file)) return { checked: false, capabilityCount: 0, formRelatedIds: [] };
    const parsed = parseYaml(fs.readFileSync(file, 'utf8'));
    const capabilities = parsed && parsed.capabilities && typeof parsed.capabilities === 'object' ? parsed.capabilities : {};
    const ids = Object.keys(capabilities);
    const formRelatedIds = ids.filter((id) => /(form|adobe|smart|pdf|print|ads|render|document)/i.test(id));
    return { checked: true, capabilityCount: ids.length, formRelatedIds };
  } catch (error) {
    void error;
    return { checked: false, capabilityCount: 0, formRelatedIds: [] };
  }
}

export function runFormBuildCli(argv = process.argv.slice(2), skill, { stdout = process.stdout, stderr = process.stderr } = {}) {
  let run = null;
  try {
    if (!SKILLS.includes(skill)) throw new CliError('INVALID_ARGUMENTS', '未知的表单构建技能: ' + skill);
    const writeIntent = detectWriteIntent(argv);
    if (writeIntent) throw new CliError('WRITE_CAPABILITY_UNAVAILABLE', WRITE_GATE_MESSAGE + '（命中参数: ' + writeIntent + '）');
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
      throw new CliError('SNAPSHOT_REQUIRED', skill + ' 必须提供 --snapshot <layout.json>（离线布局快照，不连接 SAP）');
    }
    const snapshotPath = path.resolve(root, values.snapshot);
    if (!fs.existsSync(snapshotPath) || !fs.statSync(snapshotPath).isFile()) throw new CliError('SNAPSHOT_NOT_FOUND', '未找到快照文件: ' + snapshotPath);
    const raw = fs.readFileSync(snapshotPath);
    let snapshot;
    try { snapshot = JSON.parse(raw.toString('utf8')); } catch (error) { throw new CliError('INVALID_SNAPSHOT_JSON', '快照不是有效 JSON: ' + error.message); }
    if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) throw new CliError('INVALID_SNAPSHOT', '快照顶层必须是 JSON 对象');
    if (snapshot.schemaVersion !== 1) throw new CliError('UNSUPPORTED_SNAPSHOT_VERSION', '仅支持 schemaVersion: 1 的布局快照');
    const sha256 = crypto.createHash('sha256').update(raw).digest('hex');
    const generatedAt = new Date().toISOString();
    const registryInfo = readCapabilityRegistry();
    const model = analyzeFormBuild(snapshot, { t, skill, sha256 });
    const reportId = idOverride || model.layout.meta.id;
    const outDir = assertWithin(artifactsDir, path.join(artifactsDir, ...SUBDIRS[skill], reportId));
    const baseName = reportId + '-' + skill + '-' + language;
    const htmlPath = path.join(outDir, baseName + '.html');
    const markdownPath = path.join(outDir, baseName + '.md');
    const jsonPath = path.join(outDir, baseName + '.json');
    const previewPath = path.join(artifactsDir, 'forms', 'preview', reportId, reportId + '-smartform-preview-' + language + '.html');
    const artifactPaths = {
      buildDir: relativePosix(root, outDir),
      htmlPath: relativePosix(root, htmlPath), markdownPath: relativePosix(root, markdownPath), jsonPath: relativePosix(root, jsonPath),
      previewPath: relativePosix(root, previewPath)
    };
    const report = buildFormBuildReport(model, { t, generatedAt, language, reportId, artifactPaths, registryInfo });
    const html = renderReportHtml(report, t, { generatedAt, version: FORM_BUILD_VERSION });
    const markdown = renderReportMarkdown(report, t, { generatedAt, version: FORM_BUILD_VERSION });

    run = createRun(root, skill, {
      stage: 'realize', trigger: 'skill',
      inputs: { snapshotId: model.layout.meta.id, reportId, snapshotSha256: sha256, snapshotSynthetic: model.layout.meta.synthetic }
    });
    ensureDir(outDir);
    writeTextAtomic(htmlPath, html);
    writeTextAtomic(markdownPath, markdown);
    writeJsonAtomic(jsonPath, report);
    const outputs = [
      { type: skill + '-report-html', path: artifactPaths.htmlPath },
      { type: skill + '-report-json', path: artifactPaths.jsonPath },
      { type: skill + '-report-markdown', path: artifactPaths.markdownPath }
    ];
    const baseDetail = { reportId, pages: report.resultSummary.pages.total, items: report.resultSummary.items.total, byKind: report.resultSummary.items.byKind, warnings: report.resultSummary.warnings.total, missingFields: report.resultSummary.missingFields.occurrences };
    run.record('snapshot-read', { status: 'observed', detail: { snapshotId: model.layout.meta.id, sha256, synthetic: model.layout.meta.synthetic, bytes: raw.length } });
    run.record('form-layout-validated', { status: 'inferred', detail: baseDetail });
    run.record('write-gate-checked', { status: 'observed', detail: { writeIntent: false, writeCapability: 'unavailable', applied: false, sapConnected: false, adsAvailable: false } });
    if (skill === 'smartform-build') {
      run.record('smartform-build-planned', { status: 'observed', detail: { reportId, tone: report.tone, verdict: report.verdict, mapping: report.resultSummary.mapping, fieldReferences: report.resultSummary.fieldReferences, target: report.plan.target, outputs: outputs.length } });
    } else if (skill === 'smartform-to-adobe') {
      run.record('smartform-to-adobe-mapped', { status: 'inferred', detail: { reportId, tone: report.tone, verdict: report.verdict, mappingTypes: report.resultSummary.mappingTypes, manual: report.resultSummary.manual, gaps: report.resultSummary.gaps.total, outputs: outputs.length } });
    } else {
      run.record('adobe-build-feasibility-drafted', { status: 'inferred', detail: { reportId, tone: report.tone, verdict: report.verdict, experimental: true, groups: report.resultSummary.groups.total, missingCapabilities: report.resultSummary.missingCapabilities.ids, outputs: outputs.length } });
    }
    run.record('form-build-rendered', { status: 'observed', detail: { reportId, skill, tone: report.tone, verdict: report.verdict, outputs: outputs.length } });
    const warningCodes = report.resultSummary.warnings.codes;
    const finalRun = run.finish({
      status: 'completed',
      summary: { reportId, snapshotId: model.layout.meta.id, skill, tone: report.tone, verdict: report.verdict, warnings: warningCodes, synthetic: model.layout.meta.synthetic, notExecuted: true, experimental: skill === 'adobe-build' },
      outputs, warnings: warningCodes
    });
    const payload = {
      ok: true, skill, reportId, snapshotId: model.layout.meta.id, title: report.title,
      verdict: report.verdict, tone: report.tone, snapshotSynthetic: model.layout.meta.synthetic,
      notExecuted: true, resultSummary: report.resultSummary, warnings: warningCodes,
      htmlPath: artifactPaths.htmlPath, markdownPath: artifactPaths.markdownPath, jsonPath: artifactPaths.jsonPath,
      runId: finalRun.id
    };
    if (skill === 'smartform-build') {
      payload.bundleKind = 'smartform-offline-build-spec';
      payload.target = report.plan.target;
    } else if (skill === 'smartform-to-adobe') {
      payload.converted = false;
      payload.adsCalled = false;
      payload.manualRequired = report.resultSummary.manual.total;
    } else {
      payload.experimental = true;
      payload.deployableFormGenerated = false;
      payload.missingCapabilities = report.resultSummary.missingCapabilities.ids;
    }
    stdout.write(JSON.stringify(payload, null, 2) + '\n');
  } catch (error) {
    if (run) { try { run.fail(error); } catch { /* 保留原始错误 */ } }
    const info = errorInfo(error);
    stderr.write(JSON.stringify({ ok: false, error: info }) + '\n');
    process.exitCode = error instanceof CliError || info.code !== 'INTERNAL_ERROR' ? 1 : 2;
  }
}
