// business-assist-cli.mjs v0.8.0：business-assist 命令行入口；只读消费本地 --snapshot，不连接 SAP、不执行业务写入。
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createRun } from './evidence.mjs';
import { ensureDir, relativePosix, writeJsonAtomic, writeTextAtomic } from './fsutil.mjs';
import { createTranslator } from './i18n.mjs';
import { renderReportHtml, renderReportMarkdown } from './report-render.mjs';
import { CliError } from './report-cli.mjs';
import { BUSINESS_ASSIST_VERSION, INTENTS, SAFE_REPORT_ID, analyzeBusinessAssist, buildBusinessAssistReport } from './business-assist.mjs';
import { loadProjectConfig, resolveArtifactsDir, resolveRoot } from './workspace.mjs';

function errorInfo(error) {
  if (error instanceof CliError) return { code: error.code, message: error.message };
  const message = error instanceof Error ? error.message : String(error);
  const match = /^([A-Z][A-Z0-9_]+):\s*(.+)$/s.exec(message);
  return match ? { code: match[1], message: match[2] } : { code: 'INTERNAL_ERROR', message };
}

export function runBusinessAssistCli(argv = process.argv.slice(2), { stdout = process.stdout, stderr = process.stderr } = {}) {
  let run = null;
  try {
    if (argv.some((arg) => arg === '--execute' || arg.startsWith('--execute='))) {
      throw new CliError('WRITE_CAPABILITY_UNAVAILABLE', '本基线不提供业务写入能力：没有业务写入连接器、绑定与执行确认，--execute 被拒绝；仅可生成只读预检与动作计划预览。');
    }
    let values;
    try {
      ({ values } = parseArgs({
        args: argv,
        options: {
          snapshot: { type: 'string' }, intent: { type: 'string' }, doc: { type: 'string' }, id: { type: 'string' }, root: { type: 'string' },
        },
        allowPositionals: false,
      }));
    } catch (error) { throw new CliError('INVALID_ARGUMENTS', error.message); }
    const root = resolveRoot(values.root);
    const config = loadProjectConfig(root);
    if (!config) throw new CliError('NOT_INITIALIZED', '尚未初始化项目配置，请先运行 sap-setup init');
    const language = config.language || 'zh-CN';
    let t;
    try { t = createTranslator(language); } catch (error) { throw new CliError('UNSUPPORTED_LANGUAGE', error.message); }
    let artifactId = null;
    if (values.id !== undefined) {
      const candidate = String(values.id).trim();
      if (!SAFE_REPORT_ID.test(candidate)) throw new CliError('INVALID_ID', '--id 需为 2–64 位字母、数字、点、下划线或连字符，并以字母或数字开头');
      artifactId = candidate;
    }
    if (values.snapshot === undefined || !String(values.snapshot).trim()) {
      throw new CliError('SNAPSHOT_REQUIRED', 'business-assist 必须提供 --snapshot <业务快照 JSON>；只读消费显式本地快照');
    }
    if (values.intent === undefined || !String(values.intent).trim()) {
      throw new CliError('INTENT_REQUIRED', 'business-assist 必须提供 --intent <意图>；可选值：' + INTENTS.join('、'));
    }
    const intent = String(values.intent).trim().toLowerCase();
    if (!INTENTS.includes(intent)) throw new CliError('UNKNOWN_INTENT', '未识别的意图 "' + values.intent + '"；可选值：' + INTENTS.join('、'));
    let docId = null;
    if (values.doc !== undefined) { docId = String(values.doc).trim() || null; }
    if (intent === 'action-plan') {
      if (docId) throw new CliError('INVALID_ARGUMENTS', 'action-plan 不使用 --doc；请在 requestedActions[].docId 中引用单据');
    } else if (!docId) {
      if (intent === 'order-delivery') throw new CliError('DOC_REQUIRED', 'order-delivery 必须提供 --doc <销售订单 ID>');
      if (intent === 'purchase-fulfillment') throw new CliError('DOC_REQUIRED', 'purchase-fulfillment 必须提供 --doc <采购订单 ID>');
      throw new CliError('DOC_REQUIRED', 'document-impact 必须提供 --doc <单据 ID 或物料号>');
    }
    const snapshotPath = path.resolve(root, values.snapshot);
    if (!fs.existsSync(snapshotPath) || !fs.statSync(snapshotPath).isFile()) throw new CliError('SNAPSHOT_NOT_FOUND', '未找到快照文件: ' + snapshotPath);
    const raw = fs.readFileSync(snapshotPath);
    let snapshot;
    try { snapshot = JSON.parse(raw.toString('utf8')); } catch (error) { throw new CliError('INVALID_SNAPSHOT_JSON', '快照不是有效 JSON: ' + error.message); }
    if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) throw new CliError('INVALID_SNAPSHOT', '快照顶层必须是 JSON 对象');
    const sha256 = crypto.createHash('sha256').update(raw).digest('hex');
    const analysis = analyzeBusinessAssist(snapshot, { intent, docId, t, sha256 });
    const generatedAt = new Date().toISOString();
    const report = buildBusinessAssistReport(analysis, { t, generatedAt, language, reportId: artifactId || analysis.meta.id });
    report.schemaVersion = 1;
    report.language = language;
    report.generatedAt = generatedAt;
    const artifactsDir = resolveArtifactsDir(root, config);
    const outDir = path.join(artifactsDir, 'business', report.id);
    const baseName = report.id + '-business-assist-' + language;
    const htmlPath = path.join(outDir, baseName + '.html');
    const markdownPath = path.join(outDir, baseName + '.md');
    const jsonPath = path.join(outDir, baseName + '.json');
    const reportExists = fs.existsSync(htmlPath) || fs.existsSync(markdownPath) || fs.existsSync(jsonPath);
    if (reportExists) {
      let existing = null;
      if (fs.existsSync(jsonPath)) { try { existing = JSON.parse(fs.readFileSync(jsonPath, 'utf8')); } catch { existing = null; } }
      const existingIntent = existing && typeof existing.intent === 'string' ? existing.intent : null;
      const existingDocId = existing && typeof existing.docId === 'string' && existing.docId ? existing.docId : null;
      const sameTarget = existingIntent === intent;
      if (!sameTarget) {
        const prior = existingIntent ? existingIntent + (existingDocId ? ' / ' + existingDocId : '') : '其他报告或无法识别的既有文件';
        const suggest = (String(analysis.meta.id).slice(0, 32) + '-' + intent).slice(0, 64);
        throw new CliError('REPORT_ID_CONFLICT', '报告 ID "' + report.id + '" 已用于 ' + prior + '，不能静默覆盖为 ' + intent + (docId ? ' / ' + docId : '') + '；同一快照生成多个意图时请用 --id 指定不同报告 ID（例如 --id ' + suggest + '）。');
      }
    }
    const rs = report.resultSummary;
    run = createRun(root, 'business-assist', {
      stage: 'realize', trigger: 'skill',
      inputs: { snapshotId: analysis.meta.id, snapshotSha256: sha256, snapshotSynthetic: analysis.meta.synthetic, intent, docId: docId || null, reportId: report.id },
    });
    ensureDir(outDir);
    writeTextAtomic(htmlPath, renderReportHtml(report, t, { generatedAt, version: BUSINESS_ASSIST_VERSION }));
    writeTextAtomic(markdownPath, renderReportMarkdown(report, t, { generatedAt, version: BUSINESS_ASSIST_VERSION }));
    writeJsonAtomic(jsonPath, report);
    const outputs = [
      { type: 'business-assist-report-html', path: relativePosix(root, htmlPath) },
      { type: 'business-assist-report-json', path: relativePosix(root, jsonPath) },
      { type: 'business-assist-report-markdown', path: relativePosix(root, markdownPath) },
    ];
    run.record('snapshot-read', { status: 'observed', detail: { snapshotId: analysis.meta.id, sha256, synthetic: analysis.meta.synthetic, bytes: raw.length } });
    run.record('business-assist-analyzed', {
      status: 'inferred',
      detail: { intent, docId: docId || null, subjectType: analysis.subjectType, tone: analysis.tone, documentCount: rs.documentCount, openItemCount: rs.openItemCount, findingCount: rs.findingCount, riskCount: rs.riskCount, gapCount: rs.gapCount, highRiskCount: rs.highRiskCount, actions: rs.actions.total },
    });
    run.record('report-rendered', {
      status: 'observed',
      detail: { reportId: report.id, tone: report.tone, verdict: report.verdict, findingCount: rs.findingCount, riskCount: rs.riskCount, gapCount: rs.gapCount, openItemCount: rs.openItemCount, actions: rs.actions.total, executed: false },
    });
    const warnings = [...new Set(report.findings.filter((f) => f.category === 'gap').map((f) => f.code))];
    const finalRun = run.finish({
      status: 'completed',
      summary: { reportId: report.id, snapshotId: analysis.meta.id, intent, docId: docId || null, tone: report.tone, verdict: report.verdict, resultSummary: rs, synthetic: analysis.meta.synthetic },
      outputs, warnings,
    });
    const payload = {
      ok: true, skill: 'business-assist', reportId: report.id, snapshotId: analysis.meta.id, title: report.title,
      intent, intentLabel: analysis.intentLabel, docId: docId || null, subjectType: rs.subjectType,
      verdict: report.verdict, tone: report.tone, snapshotSynthetic: analysis.meta.synthetic, snapshotSha256: sha256,
      resultSummary: rs,
      findingCodes: report.findings.map((f) => f.code),
      actionPlan: { status: report.actionPlan.status, executed: report.actionPlan.executed, approvalRequired: report.actionPlan.approvalRequired, total: report.actionPlan.actions.length },
      nextSteps: report.nextSteps,
      htmlPath: relativePosix(root, htmlPath), markdownPath: relativePosix(root, markdownPath), jsonPath: relativePosix(root, jsonPath), runId: finalRun.id,
    };
    stdout.write(JSON.stringify(payload, null, 2) + '\n');
  } catch (error) {
    if (run) { try { run.fail(error); } catch { /* 保留原始错误 */ } }
    const info = errorInfo(error);
    stderr.write(JSON.stringify({ ok: false, error: info }) + '\n');
    process.exitCode = error instanceof CliError || info.code !== 'INTERNAL_ERROR' ? 1 : 2;
  }
}
