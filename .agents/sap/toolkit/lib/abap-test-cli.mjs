import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createRun } from './evidence.mjs';
import { assertWithin, ensureDir, relativePosix, writeJsonAtomic, writeTextAtomic } from './fsutil.mjs';
import { createTranslator } from './i18n.mjs';
import { CliError } from './report-cli.mjs';
import { ABAP_TEST_VERSION, SAFE_ID, analyzeAbapTest, buildAbapTestReport } from './abap-test.mjs';
import { renderAbapMarkdown, renderReportHtml } from './abap-report-render.mjs';
import { loadProjectConfig, resolveArtifactsDir, resolveRoot } from './workspace.mjs';

function errorInfo(error) {
  if (error instanceof CliError) return { code: error.code, message: error.message };
  const message = error instanceof Error ? error.message : String(error);
  const matched = /^([A-Z][A-Z0-9_]+):\s*(.+)$/s.exec(message);
  return matched ? { code: matched[1], message: matched[2] } : { code: 'INTERNAL_ERROR', message };
}

export function runAbapTestCli(argv = process.argv.slice(2), { stdout = process.stdout, stderr = process.stderr } = {}) {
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
    if (values.snapshot === undefined || !String(values.snapshot).trim()) throw new CliError('SNAPSHOT_REQUIRED', 'abap-test 必须提供 --snapshot <abap-test.json>；只读消费显式本地测试设计/执行快照');
    let idOverride = null;
    if (values.id !== undefined) {
      const candidate = String(values.id).trim();
      if (!SAFE_ID.test(candidate)) throw new CliError('INVALID_ID', '--id 需为 2–64 位字母、数字、点、下划线或连字符，并以字母或数字开头');
      idOverride = candidate;
    }
    const snapshotPath = path.resolve(root, values.snapshot);
    if (!fs.existsSync(snapshotPath) || !fs.statSync(snapshotPath).isFile()) throw new CliError('SNAPSHOT_NOT_FOUND', '未找到快照文件: ' + snapshotPath);
    const raw = fs.readFileSync(snapshotPath);
    let snapshot;
    try { snapshot = JSON.parse(raw.toString('utf8')); } catch (error) { throw new CliError('INVALID_SNAPSHOT_JSON', '快照不是有效 JSON: ' + error.message); }
    if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) throw new CliError('INVALID_SNAPSHOT', '快照顶层必须是 JSON 对象');
    if (snapshot.schemaVersion !== 1) throw new CliError('UNSUPPORTED_SNAPSHOT_VERSION', '仅支持 schemaVersion: 1 的 ABAP 测试快照');
    const sha256 = crypto.createHash('sha256').update(raw).digest('hex');
    const generatedAt = new Date().toISOString();
    const analysis = analyzeAbapTest(snapshot, { t, sha256 });
    const report = buildAbapTestReport(analysis, { t, generatedAt, language, reportId: idOverride || analysis.meta.id });
    const html = renderReportHtml(report, t, { generatedAt, version: ABAP_TEST_VERSION });
    const markdown = renderAbapMarkdown(report, t, { generatedAt, version: ABAP_TEST_VERSION });

    const artifactsDir = resolveArtifactsDir(root, config);
    const outDir = assertWithin(artifactsDir, path.join(artifactsDir, 'test', 'abap', report.id));
    const baseName = report.id + '-abap-test-' + language;
    const htmlPath = path.join(outDir, baseName + '.html');
    const markdownPath = path.join(outDir, baseName + '.md');
    const jsonPath = path.join(outDir, baseName + '.json');

    run = createRun(root, 'abap-test', {
      stage: 'realize', trigger: 'skill',
      inputs: { snapshotId: report.snapshot.id, reportId: report.id, snapshotSha256: sha256, snapshotSynthetic: report.snapshot.synthetic, asOf: report.snapshot.asOf, targetObject: report.target.object },
    });
    ensureDir(outDir);
    writeTextAtomic(htmlPath, html);
    writeTextAtomic(markdownPath, markdown);
    writeJsonAtomic(jsonPath, report);
    const outputs = [
      { type: 'abap-test-report-html', path: relativePosix(root, htmlPath) },
      { type: 'abap-test-report-json', path: relativePosix(root, jsonPath) },
      { type: 'abap-test-report-markdown', path: relativePosix(root, markdownPath) },
    ];
    const rs = report.resultSummary;
    const warningCodes = rs.warnings.codes;
    run.record('snapshot-read', { status: 'observed', detail: { snapshotId: report.snapshot.id, sha256, synthetic: report.snapshot.synthetic, bytes: raw.length, asOf: report.snapshot.asOf } });
    run.record('tests-aggregated', { status: 'inferred', detail: { tone: report.tone, counts: rs.counts, passRate: rs.passRate, defects: { total: rs.defects.total, open: rs.defects.open, unclosedHighCritical: rs.defects.unclosedHighCritical }, warnings: rs.warnings } });
    run.record('abap-test-rendered', { status: 'observed', detail: { reportId: report.id, tone: report.tone, verdict: report.verdict, reasonCodes: rs.reasonCodes, outputs: outputs.length } });
    const finalRun = run.finish({
      status: 'completed',
      summary: {
        reportId: report.id, snapshotId: report.snapshot.id, targetObject: report.target.object, tone: report.tone, verdict: report.verdict,
        counts: rs.counts, passRate: rs.passRate, defects: { total: rs.defects.total, open: rs.defects.open, unclosedHighCritical: rs.defects.unclosedHighCritical },
        warnings: warningCodes, reasonCodes: rs.reasonCodes, synthetic: report.snapshot.synthetic,
      },
      outputs,
      warnings: warningCodes,
    });
    const payload = {
      ok: true, skill: 'abap-test', reportId: report.id, snapshotId: report.snapshot.id, title: report.title,
      snapshotSynthetic: report.snapshot.synthetic, verdict: report.verdict, tone: report.tone, resultSummary: rs, warnings: warningCodes,
      blockerIds: report.blockers.map((item) => item.id), notRunIds: report.notRunCases.map((item) => item.id),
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
