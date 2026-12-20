import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createTranslator } from '../.agents/sap/toolkit/lib/i18n.mjs';
import { parseYaml } from '../.agents/sap/toolkit/lib/yaml.mjs';
import {
  ABAP_TEST_VERSION, CASE_STATUSES, TEST_TYPES, PRIORITIES, SEVERITIES, DEFECT_STATUSES,
  TYPE_BUCKETS, PRIORITY_BUCKETS, WARNING_CODES,
} from '../.agents/sap/toolkit/lib/abap-test.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SETUP = path.join(ROOT, '.agents/skills/sap-setup/scripts/sap-setup.mjs');
const CLI = path.join(ROOT, '.agents/skills/abap-test/scripts/abap-test.mjs');
const LIB = path.join(ROOT, '.agents/sap/toolkit/lib');
const LANG = path.join(ROOT, '.agents/sap/authoring/lang/zh-CN/abapTest.json');

function tempDir(t) { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sap-agent-pack-abap-test-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); return dir; }
function writeJson(file, value) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(value, null, 2)); return file; }
function run(script, args, cwd) { return spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' }); }
function hash(file) { return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'); }
function runDirs(dir) { const base = path.join(dir, '.sap-workbench', 'runs'); return fs.existsSync(base) ? fs.readdirSync(base).sort() : []; }
function initProject(t) {
  const dir = tempDir(t);
  const answers = writeJson(path.join(dir, 'inputs/setup.json'), { projectCode: 'TST-TEST', projectName: 'ABAP 测试报告项目（示例）', language: 'zh-CN', businessCountries: ['CN'], modules: ['MM'] });
  const res = run(SETUP, ['init', '--answers', answers], dir);
  assert.equal(res.status, 0, res.stderr);
  return dir;
}
function assertClean(text) { assert.doesNotMatch(text, /MISSING_I18N|undefined|\{[a-zA-Z][A-Za-z0-9_]*\}/); }

function baseTestSnapshot() {
  return {
    schemaVersion: 1,
    meta: { id: 'TST-2027-01', synthetic: true, capturedAt: '2027-01-18T18:00:00+08:00', source: '合成样例：测试执行导出整理', system: { sid: 'QAS', client: '100' }, asOf: '2027-01-18' },
    target: { object: 'ZMMR_PO_LIST', package: '$TMP', specRef: 'BLD-2027-01' },
    environment: { system: 'QAS', client: '100', note: '合成样例环境（未连接）' },
    cases: [
      { id: 'TC-001', title: '按采购订单号查询返回行项目', type: 'integration', priority: 'high', given: '测试数据已准备', inputs: { P_EBELN: '4500000001' }, when: '执行查询', then: ['返回对应采购订单行项目', '不出现其他订单数据'], status: 'passed', actual: '返回 3 行，与预期一致', evidence: '合成样例：执行记录 TC-001' },
      { id: 'TC-002', title: '空输入提示错误', type: 'negative', priority: 'medium', when: '输入为空并执行', expected: '提示未找到采购订单行', status: 'passed', actual: '提示未找到采购订单行', evidence: '合成样例：执行记录 TC-002' },
      { id: 'TC-003', title: '无权限用户被拒绝', type: 'unit', priority: 'low', trigger: '以无 M_BEST_ORDER 权限用户执行', then: '返回权限错误', status: 'passed', actual: '返回权限错误', evidence: '合成样例：执行记录 TC-003' },
    ],
    defects: [],
  };
}

test('abap-test 常量：状态/类型/优先级/严重度/缺陷状态与警告码', () => {
  assert.equal(ABAP_TEST_VERSION, '0.7.0');
  assert.deepEqual(CASE_STATUSES, ['passed', 'failed', 'blocked', 'notRun']);
  assert.deepEqual(TEST_TYPES, ['unit', 'integration', 'regression', 'negative']);
  assert.deepEqual(PRIORITIES, ['high', 'medium', 'low']);
  assert.deepEqual(SEVERITIES, ['critical', 'high', 'medium', 'low']);
  assert.deepEqual(DEFECT_STATUSES, ['open', 'inProgress', 'closed']);
  assert.deepEqual(TYPE_BUCKETS, ['unit', 'integration', 'regression', 'negative', 'unspecified']);
  assert.deepEqual(PRIORITY_BUCKETS, ['high', 'medium', 'low', 'unspecified']);
  assert.deepEqual(WARNING_CODES, ['PASSED_WITHOUT_EVIDENCE', 'FAILED_WITHOUT_DEFECT', 'DEFECT_WITHOUT_CASE']);
});

test('abap-test：全部通过且有证据 → green，KPI/矩阵/用例明细/证据/合成声明', (t) => {
  const dir = initProject(t);
  const sf = writeJson(path.join(dir, 'inputs/test.json'), baseTestSnapshot());
  const before = hash(sf);
  const res = run(CLI, ['--snapshot', 'inputs/test.json'], dir);
  assert.equal(res.status, 0, res.stderr);
  assert.equal(res.stderr, '');
  const out = JSON.parse(res.stdout);
  const id = 'TST-2027-01';
  assert.equal(out.ok, true); assert.equal(out.skill, 'abap-test'); assert.equal(out.reportId, id); assert.equal(out.snapshotId, id);
  assert.equal(out.snapshotSynthetic, true); assert.equal(out.tone, 'green');
  assert.match(out.verdict, /全部 3 个用例均为 passed/); assert.doesNotMatch(out.verdict, /\{[a-zA-Z]+\}/);
  assert.deepEqual(out.warnings, []); assert.deepEqual(out.blockerIds, []); assert.deepEqual(out.notRunIds, []);
  assert.equal(out.htmlPath, 'sap-artifacts/test/abap/' + id + '/' + id + '-abap-test-zh-CN.html');
  assert.equal(out.markdownPath, 'sap-artifacts/test/abap/' + id + '/' + id + '-abap-test-zh-CN.md');
  assert.equal(out.jsonPath, 'sap-artifacts/test/abap/' + id + '/' + id + '-abap-test-zh-CN.json');
  for (const key of ['htmlPath', 'markdownPath', 'jsonPath']) assert.ok(fs.existsSync(path.join(dir, out[key])), key);

  const rs = out.resultSummary;
  assert.deepEqual(rs.counts, { total: 3, passed: 3, failed: 0, blocked: 0, notRun: 0, executed: 3, unexecuted: 0 });
  assert.deepEqual(rs.passRate, { executedBasis: { passed: 3, executed: 3, percent: 100 }, totalBasis: { passed: 3, total: 3, percent: 100 } });
  assert.deepEqual(rs.typeCoverage.unit, { total: 1, passed: 1, failed: 0, blocked: 0, notRun: 0 });
  assert.deepEqual(rs.typeCoverage.integration, { total: 1, passed: 1, failed: 0, blocked: 0, notRun: 0 });
  assert.deepEqual(rs.typeCoverage.regression, { total: 0, passed: 0, failed: 0, blocked: 0, notRun: 0 });
  assert.deepEqual(rs.typeCoverage.negative, { total: 1, passed: 1, failed: 0, blocked: 0, notRun: 0 });
  assert.deepEqual(rs.typeCoverage.unspecified, { total: 0, passed: 0, failed: 0, blocked: 0, notRun: 0 });
  assert.deepEqual(rs.priorityCoverage.high, { total: 1, passed: 1, failed: 0, blocked: 0, notRun: 0 });
  assert.deepEqual(rs.priorityCoverage.medium, { total: 1, passed: 1, failed: 0, blocked: 0, notRun: 0 });
  assert.deepEqual(rs.priorityCoverage.low, { total: 1, passed: 1, failed: 0, blocked: 0, notRun: 0 });
  assert.deepEqual(rs.priorityCoverage.unspecified, { total: 0, passed: 0, failed: 0, blocked: 0, notRun: 0 });
  assert.deepEqual(rs.defects, { total: 0, open: 0, closed: 0, unclosedHighCritical: 0, unclosedHigh: 0, unclosedCritical: 0, bySeverity: { critical: 0, high: 0, medium: 0, low: 0 }, byStatus: { open: 0, inProgress: 0, closed: 0 } });
  assert.deepEqual(rs.warnings, { total: 0, codes: [] });
  assert.deepEqual(rs.reasonCodes, []);

  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.kind, 'abap-test'); assert.equal(report.id, id); assert.equal(report.language, 'zh-CN');
  assert.equal(report.snapshot.id, id); assert.equal(report.snapshot.synthetic, true); assert.equal(report.snapshot.sha256, before);
  assert.equal(report.snapshot.asOf, '2027-01-18'); assert.equal(report.snapshot.source, '合成样例：测试执行导出整理');
  assert.deepEqual(report.target, { object: 'ZMMR_PO_LIST', package: '$TMP', transport: null, specRef: 'BLD-2027-01' });
  assert.deepEqual(report.environment, { system: 'QAS', client: '100', note: '合成样例环境（未连接）' });
  assert.equal(report.cases.length, 3); assert.equal(report.defects.length, 0); assert.equal(report.blockers.length, 0); assert.equal(report.notRunCases.length, 0); assert.equal(report.warnings.length, 0);
  assert.equal(report.cases[0].type, 'integration'); assert.deepEqual(report.cases[0].expected, ['返回对应采购订单行项目', '不出现其他订单数据']);
  assert.equal(report.cases[0].trigger, '执行查询'); assert.equal(report.cases[0].status, 'passed');
  assert.deepEqual(report.cases[0].inputs, { P_EBELN: '4500000001' });
  assert.deepEqual(report.cases[1].expected, ['提示未找到采购订单行']); assert.equal(report.cases[1].trigger, '输入为空并执行');
  assert.equal(report.cases[2].trigger, '以无 M_BEST_ORDER 权限用户执行'); assert.equal(report.cases[2].given, null); assert.equal(report.cases[2].inputs, null);
  assert.deepEqual(report.sections.map((s) => s.id), ['scope', 'typeCoverage', 'priorityCoverage', 'cases', 'blockers', 'notRun', 'defects', 'gaps', 'evidencePolicy']);
  const scopeRows = report.sections.find((s) => s.id === 'scope').rows;
  const scopeMap = Object.fromEntries(scopeRows.map((r) => [r[0], r[1]]));
  assert.equal(scopeMap['测试对象'].text, 'ZMMR_PO_LIST'); assert.equal(scopeMap['包'].text, '$TMP'); assert.equal(scopeMap['规格/构建引用'], 'BLD-2027-01');
  assert.equal(scopeMap['测试环境系统'], 'QAS'); assert.equal(scopeMap['客户端'].text, '100'); assert.equal(scopeMap['环境说明'], '合成样例环境（未连接）');
  assert.equal(scopeMap['状态截至日期（asOf）'], '2027-01-18'); assert.equal(scopeMap['数据来源'], '合成样例：测试执行导出整理');
  const typeRows = report.sections.find((s) => s.id === 'typeCoverage').rows;
  assert.equal(typeRows.length, 5); assert.deepEqual(typeRows[0], ['单元测试（unit）', '1', '0', '0', '0', '1']);
  assert.deepEqual(typeRows[1], ['集成测试（integration）', '1', '0', '0', '0', '1']); assert.deepEqual(typeRows[2], ['回归测试（regression）', '0', '0', '0', '0', '0']);
  assert.deepEqual(typeRows[4], ['未标注类型', '0', '0', '0', '0', '0']);
  const priorityRows = report.sections.find((s) => s.id === 'priorityCoverage').rows;
  assert.equal(priorityRows.length, 4); assert.deepEqual(priorityRows[0], ['高（high）', '1', '0', '0', '0', '1']); assert.deepEqual(priorityRows[3], ['未标注优先级', '0', '0', '0', '0', '0']);
  const items = report.sections.find((s) => s.id === 'cases').items;
  assert.equal(items.length, 3);
  assert.equal(items[0].title, 'TC-001 · 按采购订单号查询返回行项目'); assert.equal(items[0].badge, '通过'); assert.equal(items[0].tone, 'green');
  assert.equal(items[0].body, '触发/步骤：执行查询');
  assert.ok(items[0].bullets.includes('前置条件：测试数据已准备'));
  assert.ok(items[0].bullets.includes('输入：P_EBELN = 4500000001'));
  assert.ok(items[0].bullets.includes('预期结果：返回对应采购订单行项目；不出现其他订单数据'));
  assert.ok(items[0].bullets.includes('实际结果：返回 3 行，与预期一致'));
  assert.ok(items[0].bullets.includes('证据：合成样例：执行记录 TC-001'));
  assert.deepEqual(items[0].meta, [{ label: '类型', value: '集成测试（integration）' }, { label: '优先级', value: '高（high）' }, { label: '状态', value: '通过' }, { label: '关联缺陷', value: '无' }]);
  assert.equal(report.sections.find((s) => s.id === 'blockers').rows.length, 0);
  assert.ok(report.sections.find((s) => s.id === 'blockers').emptyText.includes('没有失败或阻塞用例'));
  assert.equal(report.sections.find((s) => s.id === 'notRun').rows.length, 0);
  assert.equal(report.sections.find((s) => s.id === 'defects').rows.length, 0);
  assert.ok(report.sections.find((s) => s.id === 'defects').emptyText.includes('未提供缺陷记录'));
  assert.equal(report.sections.find((s) => s.id === 'gaps').items.length, 0);
  assert.equal(report.sections.find((s) => s.id === 'evidencePolicy').paragraphs.length, 4);
  const kpi = Object.fromEntries(report.kpis.map((k) => [k.label, k.value]));
  assert.equal(kpi['用例总数'], '3'); assert.equal(kpi['通过'], '3'); assert.equal(kpi['失败'], '0'); assert.equal(kpi['阻塞'], '0'); assert.equal(kpi['未执行'], '0');
  assert.equal(kpi['通过率（已执行口径）'], '100%'); assert.equal(kpi['未关闭缺陷'], '0');
  assert.ok(report.kpis[1].note.includes('actual 或 evidence'));
  assert.ok(report.kpis[0].note.includes('unit 1'));
  assert.ok(report.kpis[5].note.includes('3 / 3')); assert.ok(report.kpis[5].note.includes('100%'));
  assert.match(report.summary, /共 3 个用例/); assert.match(report.summary, /已执行口径通过率 100%/); assert.match(report.summary, /总用例口径通过率 100%/);
  assert.ok(report.notices.some((n) => n.includes('不连接 SAP')));
  assert.ok(report.notices.some((n) => n.includes('不替代 ATC/SLIN')));
  assert.ok(report.notices.some((n) => n.includes('notRun 绝不计为通过')));

  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  const md = fs.readFileSync(path.join(dir, out.markdownPath), 'utf8');
  assert.match(html, /<html lang="zh-CN">/); assert.match(html, /<meta name="viewport"/);
  assert.match(html, /<header class="hero hero-green">/);
  assert.match(html, /ABAP 测试设计\/执行快照只读汇总报告/);
  assert.match(html, /合成样例数据，仅用于功能验证/);
  assert.match(html, /sap-agent-pack v0\.7\.0/);
  for (const text of ['类型覆盖矩阵', '优先级覆盖矩阵', '用例明细', '失败 / 阻塞阻断清单', '未执行清单', '缺陷关联', '证据与缺口警告', '证据政策与统计口径', 'TC-001', '返回对应采购订单行项目', '证据：合成样例：执行记录 TC-001']) assert.ok(html.includes(text), 'HTML 应包含 ' + text);
  assert.doesNotMatch(html, /<script[^>]*src=|<link[^>]*rel="stylesheet"|<script>/i);
  assertClean(html);
  assert.match(md, /^# ABAP 测试设计\/执行快照只读汇总报告/m);
  assert.match(md, /合成样例数据，仅用于功能验证/);
  assert.ok(md.includes('| 类型 | 通过 | 失败 | 阻塞 | 未执行 | 合计 |'));
  assert.ok(md.includes('| 单元测试（unit） | 1 | 0 | 0 | 0 | 1 |'));
  assert.ok(md.includes('TC-001 · 按采购订单号查询返回行项目'));
  assertClean(md);

  const runDir = path.join(dir, '.sap-workbench/runs', out.runId);
  const runJson = JSON.parse(fs.readFileSync(path.join(runDir, 'run.json'), 'utf8'));
  assert.equal(runJson.skill, 'abap-test'); assert.equal(runJson.status, 'completed'); assert.equal(runJson.stage, 'realize');
  assert.equal(runJson.inputs.snapshotId, id); assert.equal(runJson.inputs.reportId, id); assert.equal(runJson.inputs.snapshotSha256, before);
  assert.equal(runJson.inputs.snapshotSynthetic, true); assert.equal(runJson.inputs.asOf, '2027-01-18'); assert.equal(runJson.inputs.targetObject, 'ZMMR_PO_LIST');
  assert.equal(runJson.outputs.length, 3);
  const outputPaths = new Set(runJson.outputs.map((o) => o.path));
  for (const p of [out.htmlPath, out.jsonPath, out.markdownPath]) assert.ok(outputPaths.has(p), 'outputs 缺少 ' + p);
  assert.deepEqual(runJson.warnings, []); assert.equal(runJson.summary.tone, 'green'); assert.deepEqual(runJson.summary.reasonCodes, []);
  const ev = fs.readFileSync(path.join(runDir, 'evidence.jsonl'), 'utf8');
  for (const type of ['snapshot-read', 'tests-aggregated', 'abap-test-rendered', 'run-finished']) assert.ok(ev.includes('"type":"' + type + '"'), '证据缺少 ' + type);
  assert.ok(ev.includes('"status":"inferred"')); assert.ok(ev.includes('"status":"observed"')); assert.ok(ev.includes(before));
  assert.equal(hash(sf), before, '输入快照不得被改写');
  assert.deepEqual(fs.readdirSync(path.join(dir, 'sap-artifacts/test/abap')), [id]);
});

test('abap-test：混合状态 → red，失败/阻塞/notRun 计数、通过率分母、notRun 绝不计通过', (t) => {
  const dir = initProject(t);
  const snapshot = {
    schemaVersion: 1,
    meta: { id: 'TST-MIX-01', synthetic: true, capturedAt: '2027-01-19T09:00:00+08:00', source: '合成样例：混合状态', asOf: '2027-01-19' },
    target: { object: 'ZMMR_PO_LIST', package: 'ZMM_DEV', transport: 'DEVK900123' },
    cases: [
      { id: 'TC-A', title: '正常查询', type: 'integration', priority: 'high', when: '执行查询', then: '返回行项目', status: 'passed', actual: '返回 3 行', evidence: '执行记录 A' },
      { id: 'TC-B', title: '只有实际结果没有证据', type: 'unit', priority: 'low', when: '执行单元测试', then: '断言通过', status: 'passed', actual: '断言通过' },
      { id: 'TC-C', title: '空输入失败', type: 'integration', priority: 'high', when: '输入为空并执行', then: '提示错误', status: 'failed', actual: '列表为空且无提示', evidence: '执行记录 C', defectId: 'DEF-001' },
      { id: 'TC-D', title: '回归被阻塞', type: 'regression', priority: 'medium', when: '执行回归', then: '结果一致', status: 'blocked', note: '测试数据未就绪' },
      { id: 'TC-E', title: '负向用例尚未执行', type: 'negative', priority: 'low', when: '验证非法输入', then: '拒绝输入', status: 'notRun', note: '时间不足' },
      { id: 'TC-F', title: '单元边界尚未执行', type: 'unit', priority: 'high', when: '执行边界单元测试', then: '边界通过', status: 'notRun' },
    ],
    defects: [{ id: 'DEF-001', title: '空输入未提示错误消息', severity: 'medium', status: 'open', note: '待修复' }],
  };
  const sf = writeJson(path.join(dir, 'inputs/mix.json'), snapshot);
  const before = hash(sf);
  const res = run(CLI, ['--snapshot', 'inputs/mix.json'], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  const rs = out.resultSummary;
  assert.equal(out.tone, 'red');
  assert.match(out.verdict, /存在 1 个失败用例/); assert.match(out.verdict, /未关闭的高\/严重缺陷/); assert.doesNotMatch(out.verdict, /\{[a-zA-Z]+\}/);
  assert.deepEqual(rs.counts, { total: 6, passed: 2, failed: 1, blocked: 1, notRun: 2, executed: 3, unexecuted: 3 });
  assert.deepEqual(rs.passRate, { executedBasis: { passed: 2, executed: 3, percent: 66.7 }, totalBasis: { passed: 2, total: 6, percent: 33.3 } });
  assert.deepEqual(rs.typeCoverage.unit, { total: 2, passed: 1, failed: 0, blocked: 0, notRun: 1 });
  assert.deepEqual(rs.typeCoverage.integration, { total: 2, passed: 1, failed: 1, blocked: 0, notRun: 0 });
  assert.deepEqual(rs.typeCoverage.regression, { total: 1, passed: 0, failed: 0, blocked: 1, notRun: 0 });
  assert.deepEqual(rs.typeCoverage.negative, { total: 1, passed: 0, failed: 0, blocked: 0, notRun: 1 });
  assert.deepEqual(rs.priorityCoverage.high, { total: 3, passed: 1, failed: 1, blocked: 0, notRun: 1 });
  assert.deepEqual(rs.priorityCoverage.medium, { total: 1, passed: 0, failed: 0, blocked: 1, notRun: 0 });
  assert.deepEqual(rs.priorityCoverage.low, { total: 2, passed: 1, failed: 0, blocked: 0, notRun: 1 });
  assert.equal(rs.defects.total, 1); assert.equal(rs.defects.open, 1); assert.equal(rs.defects.closed, 0); assert.equal(rs.defects.unclosedHighCritical, 0);
  assert.deepEqual(rs.defects.bySeverity, { critical: 0, high: 0, medium: 1, low: 0 });
  assert.deepEqual(rs.defects.byStatus, { open: 1, inProgress: 0, closed: 0 });
  assert.deepEqual(rs.warnings, { total: 1, codes: ['PASSED_WITHOUT_EVIDENCE'] });
  assert.deepEqual(rs.reasonCodes, ['TEST_FAILED', 'BLOCKED_CASES', 'NOT_RUN_CASES', 'EVIDENCE_WARNINGS', 'OPEN_DEFECTS']);
  assert.deepEqual(out.warnings, ['PASSED_WITHOUT_EVIDENCE']);
  assert.deepEqual(out.blockerIds, ['TC-C', 'TC-D']); assert.deepEqual(out.notRunIds, ['TC-E', 'TC-F']);

  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.tone, 'red');
  assert.deepEqual(report.blockers.map((c) => c.id), ['TC-C', 'TC-D']);
  assert.deepEqual(report.notRunCases.map((c) => c.id), ['TC-E', 'TC-F']);
  assert.ok(!report.cases.some((c) => c.status === 'notRun' && c.warnings.length > 0));
  const tcB = report.cases.find((c) => c.id === 'TC-B');
  assert.deepEqual(tcB.warnings, ['PASSED_WITHOUT_EVIDENCE']);
  assert.equal(tcB.evidence, null); assert.equal(tcB.actual, '断言通过');
  assert.equal(report.warnings.length, 1); assert.equal(report.warnings[0].code, 'PASSED_WITHOUT_EVIDENCE'); assert.equal(report.warnings[0].caseId, 'TC-B');
  const def = report.defects[0];
  assert.equal(def.id, 'DEF-001'); assert.equal(def.severity, 'medium'); assert.equal(def.status, 'open'); assert.deepEqual(def.caseIds, ['TC-C']);
  const blockerRows = report.sections.find((s) => s.id === 'blockers').rows;
  assert.equal(blockerRows.length, 2);
  assert.equal(blockerRows[0][0].text, 'TC-C'); assert.equal(blockerRows[0][2].badge, '失败'); assert.equal(blockerRows[0][2].tone, 'red'); assert.equal(blockerRows[0][4].text, 'DEF-001'); assert.equal(blockerRows[0][5], '列表为空且无提示');
  assert.equal(blockerRows[1][0].text, 'TC-D'); assert.equal(blockerRows[1][2].badge, '阻塞'); assert.equal(blockerRows[1][2].tone, 'amber'); assert.equal(blockerRows[1][4], '无'); assert.equal(blockerRows[1][5], '测试数据未就绪');
  const notRunRows = report.sections.find((s) => s.id === 'notRun').rows;
  assert.equal(notRunRows.length, 2); assert.equal(notRunRows[0][0].text, 'TC-E'); assert.equal(notRunRows[0][2], '负向测试（negative）'); assert.equal(notRunRows[0][4], '时间不足'); assert.equal(notRunRows[1][4], '未提供');
  const defectRows = report.sections.find((s) => s.id === 'defects').rows;
  assert.equal(defectRows.length, 1); assert.equal(defectRows[0][0].text, 'DEF-001'); assert.equal(defectRows[0][2].badge, '中（medium）'); assert.equal(defectRows[0][2].tone, 'amber');
  assert.equal(defectRows[0][3].badge, '未关闭（open）'); assert.equal(defectRows[0][3].tone, 'red'); assert.equal(defectRows[0][4].text, 'TC-C');
  const gaps = report.sections.find((s) => s.id === 'gaps');
  assert.equal(gaps.items.length, 1); assert.equal(gaps.items[0].title, 'PASSED_WITHOUT_EVIDENCE'); assert.ok(gaps.items[0].body.includes('TC-B'));
  const caseItems = report.sections.find((s) => s.id === 'cases').items;
  assert.equal(caseItems.length, 6);
  assert.equal(caseItems[1].tone, 'green'); assert.ok(caseItems[1].bullets.some((b) => b.startsWith('证据/缺口警告：PASSED_WITHOUT_EVIDENCE')));
  assert.equal(caseItems[2].tone, 'red'); assert.ok(caseItems[2].bullets.includes('关联缺陷') === false); assert.equal(caseItems[2].meta[3].value, 'DEF-001');
  assert.equal(caseItems[3].tone, 'amber'); assert.ok(caseItems[3].bullets.includes('备注：测试数据未就绪'));
  assert.equal(caseItems[4].tone, 'gray');
  const kpi = Object.fromEntries(report.kpis.map((k) => [k.label, k.value]));
  assert.equal(kpi['通过'], '2'); assert.equal(kpi['失败'], '1'); assert.equal(kpi['阻塞'], '1'); assert.equal(kpi['未执行'], '2'); assert.equal(kpi['通过率（已执行口径）'], '66.7%'); assert.equal(kpi['未关闭缺陷'], '1');
  assert.ok(report.kpis.find((k) => k.label === '通过率（已执行口径）').note.includes('2 / 3'));
  assert.ok(report.kpis.find((k) => k.label === '通过率（已执行口径）').note.includes('33.3%'));
  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  assert.match(html, /<header class="hero hero-red">/); assert.match(html, /66\.7%/); assert.match(html, /TC-C/); assert.match(html, /DEF-001/); assertClean(html);
  assertClean(fs.readFileSync(path.join(dir, out.markdownPath), 'utf8'));
  assert.equal(report.sections.find((s) => s.id === 'cases').items[3].badge, '阻塞');
  assert.equal(report.sections.find((s) => s.id === 'cases').items[4].badge, '未执行');
  assert.equal(hash(sf), before, '输入快照不得被改写');
});

test('abap-test：amber 边界（blocked/notRun/证据警告/未关闭非高严重度缺陷）与 notRun 不计通过', (t) => {
  const dir = initProject(t);
  // 1) passed + notRun：已执行口径 100%，总用例口径 50%，tone 仍为 amber，notRun 不算通过
  const notRunSnap = baseTestSnapshot();
  notRunSnap.meta.id = 'TST-AMBER-NR';
  notRunSnap.cases = [
    { id: 'TC-1', title: '已执行通过', when: '执行', then: '通过', status: 'passed', actual: '通过', evidence: '记录 1' },
    { id: 'TC-2', title: '未执行', when: '执行', then: '通过', status: 'notRun' },
  ];
  delete notRunSnap.defects;
  let res = run(CLI, ['--snapshot', writeJson(path.join(dir, 'inputs/nr.json'), notRunSnap)], dir);
  assert.equal(res.status, 0, res.stderr);
  let out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'amber'); assert.deepEqual(out.warnings, []); assert.match(out.verdict, /未执行 1 个/);
  assert.deepEqual(out.resultSummary.counts, { total: 2, passed: 1, failed: 0, blocked: 0, notRun: 1, executed: 1, unexecuted: 1 });
  assert.deepEqual(out.resultSummary.passRate, { executedBasis: { passed: 1, executed: 1, percent: 100 }, totalBasis: { passed: 1, total: 2, percent: 50 } });
  assert.deepEqual(out.resultSummary.reasonCodes, ['NOT_RUN_CASES']);
  assert.deepEqual(out.notRunIds, ['TC-2']);
  assert.ok(out.resultSummary.typeCoverage.unspecified.total === 2, '未提供 type/priority 时归入 unspecified 桶');
  assert.equal(out.resultSummary.priorityCoverage.unspecified.total, 2);
  let report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.match(report.sections.find((s) => s.id === 'notRun').emptyText, /没有未执行/);
  let kpi = Object.fromEntries(report.kpis.map((k) => [k.label, k.value]));
  assert.equal(kpi['通过率（已执行口径）'], '100%');
  assert.ok(report.kpis.find((k) => k.label === '通过率（已执行口径）').note.includes('50%'));
  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  assert.match(html, /<header class="hero hero-amber">/); assertClean(html);
  assert.ok(html.includes('NOT_RUN_CASES'));

  // 2) blocked only → amber
  const blockedSnap = baseTestSnapshot();
  blockedSnap.meta.id = 'TST-AMBER-BLK';
  blockedSnap.cases = [
    { id: 'TC-1', title: '通过', when: '执行', then: '通过', status: 'passed', actual: '通过', evidence: '记录 1' },
    { id: 'TC-2', title: '阻塞', when: '执行', then: '通过', status: 'blocked', note: '环境不可用' },
  ];
  res = run(CLI, ['--snapshot', writeJson(path.join(dir, 'inputs/blk.json'), blockedSnap)], dir);
  assert.equal(res.status, 0, res.stderr);
  out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'amber'); assert.deepEqual(out.resultSummary.reasonCodes, ['BLOCKED_CASES']); assert.deepEqual(out.blockerIds, ['TC-2']);
  assert.equal(out.resultSummary.passRate.executedBasis.percent, 100);
  assert.match(out.verdict, /阻塞 1 个/);

  // 3) passed with actual only → 警告证据不足 → amber
  const evidenceSnap = baseTestSnapshot();
  evidenceSnap.meta.id = 'TST-AMBER-EV';
  evidenceSnap.cases = [{ id: 'TC-1', title: '仅实际结果', when: '执行', then: '通过', status: 'passed', actual: '通过' }];
  res = run(CLI, ['--snapshot', writeJson(path.join(dir, 'inputs/ev.json'), evidenceSnap)], dir);
  assert.equal(res.status, 0, res.stderr);
  out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'amber'); assert.deepEqual(out.warnings, ['PASSED_WITHOUT_EVIDENCE']); assert.deepEqual(out.resultSummary.reasonCodes, ['EVIDENCE_WARNINGS']);
  assert.equal(out.resultSummary.counts.passed, 1);
  assert.match(out.verdict, /证据\/缺口警告 1 项/);
  report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.ok(report.sections.find((s) => s.id === 'cases').items[0].bullets.some((b) => b.includes('PASSED_WITHOUT_EVIDENCE')));

  // 4) 全部 passed 且带证据，但存在未关闭 medium 缺陷（关联到通过用例）→ amber，无警告
  const openMedium = baseTestSnapshot();
  openMedium.meta.id = 'TST-AMBER-DEF';
  openMedium.cases = [{ id: 'TC-1', title: '通过', when: '执行', then: '通过', status: 'passed', actual: '通过', evidence: '记录 1', defectId: 'DEF-1' }];
  openMedium.defects = [{ id: 'DEF-1', title: '轻微显示问题', severity: 'medium', status: 'inProgress' }];
  res = run(CLI, ['--snapshot', writeJson(path.join(dir, 'inputs/def.json'), openMedium)], dir);
  assert.equal(res.status, 0, res.stderr);
  out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'amber'); assert.deepEqual(out.warnings, []); assert.deepEqual(out.resultSummary.reasonCodes, ['OPEN_DEFECTS']);
  assert.equal(out.resultSummary.defects.open, 1); assert.equal(out.resultSummary.defects.unclosedHighCritical, 0);
  assert.equal(out.resultSummary.defects.byStatus.inProgress, 1);
  assert.deepEqual(out.resultSummary.defects.bySeverity, { critical: 0, high: 0, medium: 1, low: 0 });
  assert.match(out.verdict, /未关闭的其他缺陷 1 个/);
});

test('abap-test：red 可由未关闭 high/critical 缺陷单独触发；closed 缺陷不阻断 green', (t) => {
  const dir = initProject(t);
  const base = () => ({
    schemaVersion: 1,
    meta: { id: 'TST-DEF-01', synthetic: true, capturedAt: '2027-01-20T09:00:00+08:00', source: '合成样例：缺陷规则', asOf: '2027-01-20' },
    target: { object: 'ZMMR_PO_LIST' },
    cases: [{ id: 'TC-1', title: '通过', when: '执行', then: '通过', status: 'passed', actual: '通过', evidence: '记录 1' }],
    defects: [{ id: 'DEF-1', title: '高风险缺陷', severity: 'critical', status: 'open', caseIds: ['TC-1'] }],
  });
  let snap = base();
  const sf = writeJson(path.join(dir, 'inputs/critical.json'), snap);
  const before = hash(sf);
  let res = run(CLI, ['--snapshot', 'inputs/critical.json'], dir);
  assert.equal(res.status, 0, res.stderr);
  let out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'red'); assert.equal(out.resultSummary.counts.failed, 0);
  assert.equal(out.resultSummary.defects.unclosedHighCritical, 1); assert.equal(out.resultSummary.defects.unclosedCritical, 1); assert.equal(out.resultSummary.defects.unclosedHigh, 0);
  assert.deepEqual(out.resultSummary.reasonCodes, ['OPEN_HIGH_CRITICAL_DEFECT']);
  assert.match(out.verdict, /未关闭的高\/严重缺陷/); assert.match(out.verdict, /存在 0 个失败用例/);
  let report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.deepEqual(report.defects[0].caseIds, ['TC-1']);
  assert.match(fs.readFileSync(path.join(dir, out.htmlPath), 'utf8'), /<header class="hero hero-red">/);
  assert.equal(hash(sf), before);

  // inProgress high → 仍未关闭 → red；缺陷经 caseIds 关联
  snap = base(); snap.meta.id = 'TST-DEF-02'; snap.defects[0].severity = 'high'; snap.defects[0].status = 'inProgress';
  res = run(CLI, ['--snapshot', writeJson(path.join(dir, 'inputs/high-inprogress.json'), snap)], dir);
  assert.equal(res.status, 0, res.stderr);
  out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'red'); assert.equal(out.resultSummary.defects.unclosedHigh, 1); assert.deepEqual(out.resultSummary.reasonCodes, ['OPEN_HIGH_CRITICAL_DEFECT']);
  assert.equal(out.resultSummary.defects.byStatus.inProgress, 1);

  // closed critical → 不算未关闭 → green
  snap = base(); snap.meta.id = 'TST-DEF-03'; snap.defects[0].status = 'closed';
  res = run(CLI, ['--snapshot', writeJson(path.join(dir, 'inputs/closed.json'), snap)], dir);
  assert.equal(res.status, 0, res.stderr);
  out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'green'); assert.deepEqual(out.resultSummary.reasonCodes, []); assert.deepEqual(out.warnings, []);
  assert.equal(out.resultSummary.defects.closed, 1); assert.equal(out.resultSummary.defects.open, 0); assert.equal(out.resultSummary.defects.unclosedHighCritical, 0);
  assert.equal(out.resultSummary.defects.byStatus.closed, 1);
  assert.match(out.verdict, /全部 1 个用例均为 passed/);

  // 缺陷关联合并：defect.caseIds + case.defectId 去重，按用例顺序
  snap = base(); snap.meta.id = 'TST-DEF-04'; snap.defects[0].status = 'closed';
  snap.cases = [
    { id: 'TC-1', title: '一', when: '执行', then: '通过', status: 'passed', actual: '通过', evidence: '记录 1' },
    { id: 'TC-2', title: '二', when: '执行', then: '通过', status: 'passed', actual: '通过', evidence: '记录 2', defectId: 'DEF-1' },
  ];
  snap.defects[0].caseIds = ['TC-1', 'TC-2'];
  res = run(CLI, ['--snapshot', writeJson(path.join(dir, 'inputs/linked.json'), snap)], dir);
  assert.equal(res.status, 0, res.stderr);
  out = JSON.parse(res.stdout);
  report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.deepEqual(report.defects[0].caseIds, ['TC-1', 'TC-2']);
  assert.equal(out.tone, 'green');
});

test('abap-test：证据/缺陷/别名规则与警告（PASSED_WITHOUT_EVIDENCE、FAILED_WITHOUT_DEFECT、DEFECT_WITHOUT_CASE）', (t) => {
  const dir = initProject(t);
  const noEvidence = baseTestSnapshot();
  noEvidence.meta.id = 'TST-RULE-01';
  noEvidence.cases = [
    { id: 'TC-1', title: '通过但仅有 actual', when: '执行', then: '通过', status: 'passed', actual: '通过' },
    { id: 'TC-2', title: '失败且无缺陷', when: '执行', then: '通过', status: 'failed', actual: '未通过' },
  ];
  noEvidence.defects = [{ id: 'DEF-1', title: '未关联用例的缺陷', severity: 'low', status: 'closed' }];
  let res = run(CLI, ['--snapshot', writeJson(path.join(dir, 'inputs/rules.json'), noEvidence)], dir);
  assert.equal(res.status, 0, res.stderr);
  let out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'red');
  assert.deepEqual(out.warnings, ['PASSED_WITHOUT_EVIDENCE', 'FAILED_WITHOUT_DEFECT', 'DEFECT_WITHOUT_CASE']);
  assert.equal(out.resultSummary.warnings.total, 3);
  assert.deepEqual(out.resultSummary.reasonCodes, ['TEST_FAILED', 'EVIDENCE_WARNINGS']);
  assert.equal(out.resultSummary.counts.passed, 1); assert.equal(out.resultSummary.counts.failed, 1); assert.equal(out.resultSummary.counts.executed, 2);
  assert.equal(out.resultSummary.passRate.executedBasis.percent, 50);
  let report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.deepEqual(report.warnings.map((w) => w.code), ['PASSED_WITHOUT_EVIDENCE', 'FAILED_WITHOUT_DEFECT', 'DEFECT_WITHOUT_CASE']);
  assert.equal(report.warnings[0].caseId, 'TC-1'); assert.equal(report.warnings[1].caseId, 'TC-2'); assert.equal(report.warnings[2].defectId, 'DEF-1');
  assert.deepEqual(report.cases[0].warnings, ['PASSED_WITHOUT_EVIDENCE']); assert.deepEqual(report.cases[1].warnings, ['FAILED_WITHOUT_DEFECT']);
  assert.deepEqual(report.defects[0].caseIds, []);
  const gaps = report.sections.find((s) => s.id === 'gaps').items;
  assert.equal(gaps.length, 3); assert.deepEqual(gaps.map((g) => g.title), ['PASSED_WITHOUT_EVIDENCE', 'FAILED_WITHOUT_DEFECT', 'DEFECT_WITHOUT_CASE']);
  assert.equal(report.blockers.length, 1); assert.equal(report.blockers[0].id, 'TC-2');
  assert.equal(report.blockers[0].defectId, null);
  assert.match(report.sections.find((s) => s.id === 'gaps').items[0].body, /TC-1/);
  let html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  assert.match(html, /PASSED_WITHOUT_EVIDENCE/); assert.match(html, /FAILED_WITHOUT_DEFECT/); assert.match(html, /DEFECT_WITHOUT_CASE/); assertClean(html);

  // failed 提供 actual+evidence 且关联缺陷 → 无 FAILED_WITHOUT_DEFECT；notRun 无需 actual/evidence/note；别名 trigger/expected 可用
  const aliases = baseTestSnapshot();
  aliases.meta.id = 'TST-ALIAS-01';
  aliases.cases = [
    { id: 'TC-1', title: '失败并关联缺陷', priority: 'high', trigger: '执行导入', expected: ['成功'], status: 'failed', actual: '导入失败', evidence: '执行日志', defectId: 'DEF-1' },
    { id: 'TC-2', title: '未执行别名用例', trigger: '执行导出', expected: ['导出成功'], status: 'notRun' },
  ];
  aliases.defects = [{ id: 'DEF-1', title: '导入失败', severity: 'high', status: 'open' }];
  res = run(CLI, ['--snapshot', writeJson(path.join(dir, 'inputs/alias.json'), aliases)], dir);
  assert.equal(res.status, 0, res.stderr);
  out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'red'); assert.deepEqual(out.warnings, []);
  assert.deepEqual(out.resultSummary.reasonCodes, ['TEST_FAILED', 'OPEN_HIGH_CRITICAL_DEFECT', 'NOT_RUN_CASES']);
  report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.cases[0].trigger, '执行导入'); assert.deepEqual(report.cases[0].expected, ['成功']); assert.equal(report.cases[0].priority, 'high'); assert.equal(report.cases[0].type, 'unspecified');
  assert.deepEqual(report.defects[0].caseIds, ['TC-1']);

  // blocked 仅需 note；不要求 actual/evidence
  const blocked = baseTestSnapshot(); blocked.meta.id = 'TST-BLOCK-01';
  blocked.cases = [{ id: 'TC-1', title: '阻塞但有说明', when: '执行', then: '通过', status: 'blocked', note: '等待环境' }];
  blocked.defects = [];
  res = run(CLI, ['--snapshot', writeJson(path.join(dir, 'inputs/blocked.json'), blocked)], dir);
  assert.equal(res.status, 0, res.stderr);
  out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'amber'); assert.deepEqual(out.warnings, []); assert.deepEqual(out.resultSummary.reasonCodes, ['BLOCKED_CASES']);
  assert.equal(out.resultSummary.counts.blocked, 1); assert.equal(out.resultSummary.counts.executed, 0); assert.equal(out.resultSummary.passRate.executedBasis.percent, null);
  assert.equal(out.resultSummary.passRate.totalBasis.percent, 0);
  report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.kpis.find((k) => k.label === '通过率（已执行口径）').value, '—');
  assert.equal(Object.fromEntries(report.kpis.map((k) => [k.label, k.value]))['通过率（已执行口径）'], '—');
  html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  assert.ok(html.includes('—')); assert.doesNotMatch(html, /NaN|Infinity/); assertClean(html);
});

test('abap-test：XSS 转义、--id/--root、非合成报告与输入不变', (t) => {
  const dir = initProject(t);
  const payload = '<script>alert("x")</script><img src=x onerror=alert(1)>';
  const snap = baseTestSnapshot();
  snap.meta.id = 'TST-XSS-01'; snap.meta.synthetic = false;
  snap.meta.source = '人工整理 <b>source</b> <script>alert("src")</script>';
  snap.environment.note = '环境 <i>note</i>' + payload;
  snap.target.specRef = 'REF <svg onload=alert(2)>';
  snap.cases = [
    {
      id: 'TC-1', title: payload + ' 标题', type: 'unit', priority: 'high', given: '前置 <b>given</b>', inputs: { field: '<script>alert("input")</script>' },
      when: '<script>alert("when")</script>', then: ['预期 <img src=x onerror=alert(3)>', '第二条 <b>expected</b>'], status: 'passed',
      actual: '实际 <script>alert("actual")</script>', evidence: '证据 <svg onload=alert(4)>', note: '备注 <i>note</i>',
      defectId: 'DEF-1',
    },
  ];
  snap.defects = [{ id: 'DEF-1', title: '缺陷 <script>alert("defect")</script>', severity: 'low', status: 'closed', note: '缺陷备注 <b>dnote</b>' }];
  const sf = writeJson(path.join(dir, 'inputs/xss.json'), snap);
  const before = hash(sf);
  const res = run(CLI, ['--snapshot', 'inputs/xss.json', '--id', 'Custom-Test-01', '--root', dir], ROOT);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.ok, true); assert.equal(out.reportId, 'Custom-Test-01'); assert.equal(out.snapshotId, 'TST-XSS-01');
  assert.equal(out.snapshotSynthetic, false); assert.equal(out.tone, 'green');
  assert.equal(out.htmlPath, 'sap-artifacts/test/abap/Custom-Test-01/Custom-Test-01-abap-test-zh-CN.html');
  assert.equal(out.markdownPath, 'sap-artifacts/test/abap/Custom-Test-01/Custom-Test-01-abap-test-zh-CN.md');
  assert.equal(out.jsonPath, 'sap-artifacts/test/abap/Custom-Test-01/Custom-Test-01-abap-test-zh-CN.json');
  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  const md = fs.readFileSync(path.join(dir, out.markdownPath), 'utf8');
  for (const rawTag of ['<script>alert("x")</script>', '<img src=x onerror=alert(1)>', '<svg onload=alert(2)>', '<script>alert("src")</script>', '<script>alert("input")</script>', '<script>alert("when")</script>', '<img src=x onerror=alert(3)>', '<script>alert("actual")</script>', '<svg onload=alert(4)>', '<script>alert("defect")</script>', '<b>source</b>', '<b>given</b>', '<b>expected</b>', '<b>dnote</b>', '<i>note</i>']) {
    assert.ok(!html.includes(rawTag), 'HTML 不得含未转义片段: ' + rawTag);
  }
  assert.ok(html.includes('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(html.includes('&lt;b&gt;source&lt;/b&gt;')); assert.ok(html.includes('&lt;script&gt;alert(&quot;src&quot;)&lt;/script&gt;'));
  assert.ok(html.includes('&lt;svg onload=alert(2)&gt;')); assert.ok(html.includes('&lt;b&gt;given&lt;/b&gt;'));
  assert.ok(html.includes('&lt;script&gt;alert(&quot;input&quot;)&lt;/script&gt;')); assert.ok(html.includes('&lt;script&gt;alert(&quot;when&quot;)&lt;/script&gt;'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(3)&gt;')); assert.ok(html.includes('&lt;script&gt;alert(&quot;actual&quot;)&lt;/script&gt;'));
  assert.ok(html.includes('&lt;svg onload=alert(4)&gt;')); assert.ok(html.includes('&lt;script&gt;alert(&quot;defect&quot;)&lt;/script&gt;'));
  assert.ok(html.includes('环境 &lt;i&gt;note&lt;/i&gt;')); assert.ok(html.includes('缺陷备注 &lt;b&gt;dnote&lt;/b&gt;'));
  assert.doesNotMatch(html, /合成样例数据，仅用于功能验证/); assert.doesNotMatch(md, /合成样例数据，仅用于功能验证/);
  assert.match(html, /<header class="hero hero-green">/);
  assert.doesNotMatch(html, /<script[^>]*src=|<link[^>]*rel="stylesheet"|<script>/i);
  assertClean(html); assertClean(md);
  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.id, 'Custom-Test-01'); assert.equal(report.snapshot.id, 'TST-XSS-01'); assert.equal(report.snapshot.synthetic, false);
  assert.equal(report.snapshot.sha256, before);
  assert.equal(report.cases[0].title, payload + ' 标题'); assert.equal(report.cases[0].actual, '实际 <script>alert("actual")</script>');
  assert.equal(report.defects[0].title, '缺陷 <script>alert("defect")</script>'); assert.equal(report.environment.note, '环境 <i>note</i>' + payload);
  assert.equal(report.target.specRef, 'REF <svg onload=alert(2)>');
  assert.equal(report.warnings.length, 0);
  assert.equal(hash(sf), before, '输入快照不得被改写');
  const runJson = JSON.parse(fs.readFileSync(path.join(dir, '.sap-workbench/runs', out.runId, 'run.json'), 'utf8'));
  assert.equal(runJson.inputs.snapshotId, 'TST-XSS-01'); assert.equal(runJson.inputs.reportId, 'Custom-Test-01');
  assert.equal(runJson.inputs.snapshotSha256, before); assert.equal(runJson.inputs.snapshotSynthetic, false);
});

test('abap-test：非法参数与非法快照错误码，失败不写产物/不建 run', (t) => {
  const empty = tempDir(t);
  writeJson(path.join(empty, 'test.json'), baseTestSnapshot());
  let res = run(CLI, ['--snapshot', 'test.json'], empty);
  assert.equal(res.status, 1); assert.equal(JSON.parse(res.stderr).error.code, 'NOT_INITIALIZED');
  assert.equal(fs.existsSync(path.join(empty, 'sap-artifacts')), false); assert.equal(fs.existsSync(path.join(empty, '.sap-workbench')), false);

  const dir = initProject(t);
  const testDir = path.join(dir, 'sap-artifacts/test');
  const validFile = writeJson(path.join(dir, 'inputs/valid.json'), baseTestSnapshot());
  const baselineRuns = runDirs(dir);
  const expectFail = (args, code) => {
    const r = run(CLI, args, dir);
    assert.equal(r.status, 1, 'args=' + args.join(' ') + ' stderr=' + r.stderr + ' stdout=' + r.stdout);
    assert.equal(r.stdout, '');
    const err = JSON.parse(r.stderr);
    assert.equal(err.ok, false); assert.equal(err.error.code, code, 'args=' + args.join(' ') + ' got=' + r.stderr);
    assert.ok(err.error.message && err.error.message.length > 0);
    assert.equal(fs.existsSync(testDir), false, '失败调用不得写产物: ' + args.join(' '));
    assert.deepEqual(runDirs(dir), baselineRuns, '失败调用不得新建 run: ' + args.join(' '));
  };
  expectFail([], 'SNAPSHOT_REQUIRED');
  expectFail(['extra-positional'], 'INVALID_ARGUMENTS');
  expectFail(['--snapshot'], 'INVALID_ARGUMENTS');
  expectFail(['--unknown', 'x'], 'INVALID_ARGUMENTS');
  expectFail(['--snapshot', 'inputs/valid.json', '--apply'], 'INVALID_ARGUMENTS');
  expectFail(['--snapshot', 'inputs/valid.json', '--id', '../escape'], 'INVALID_ID');
  expectFail(['--snapshot', 'inputs/valid.json', '--id', 'a/b'], 'INVALID_ID');
  expectFail(['--snapshot', 'inputs/valid.json', '--id', ''], 'INVALID_ID');
  expectFail(['--snapshot', 'inputs/valid.json', '--id', 'X'], 'INVALID_ID');
  expectFail(['--snapshot', 'inputs/nope.json'], 'SNAPSHOT_NOT_FOUND');
  expectFail(['--snapshot', 'inputs'], 'SNAPSHOT_NOT_FOUND');
  const badJson = path.join(dir, 'inputs/bad.json'); fs.writeFileSync(badJson, '{ bad');
  expectFail(['--snapshot', 'inputs/bad.json'], 'INVALID_SNAPSHOT_JSON');
  expectFail(['--snapshot', writeJson(path.join(dir, 'inputs/array.json'), [])], 'INVALID_SNAPSHOT');
  expectFail(['--snapshot', writeJson(path.join(dir, 'inputs/v2.json'), { schemaVersion: 2 })], 'UNSUPPORTED_SNAPSHOT_VERSION');

  const metaCases = [
    ['missing-meta', (s) => { delete s.meta; }],
    ['synthetic-missing', (s) => { delete s.meta.synthetic; }],
    ['synthetic-string', (s) => { s.meta.synthetic = 'true'; }],
    ['synthetic-number', (s) => { s.meta.synthetic = 1; }],
    ['id-number', (s) => { s.meta.id = 12345; }],
    ['id-traversal', (s) => { s.meta.id = '../escape'; }],
    ['id-short', (s) => { s.meta.id = 'A'; }],
    ['captured-missing', (s) => { delete s.meta.capturedAt; }],
    ['captured-empty', (s) => { s.meta.capturedAt = '   '; }],
    ['source-missing', (s) => { delete s.meta.source; }],
    ['source-empty', (s) => { s.meta.source = ''; }],
    ['asof-missing', (s) => { delete s.meta.asOf; }],
    ['asof-invalid', (s) => { s.meta.asOf = '2027-02-30'; }],
    ['asof-format', (s) => { s.meta.asOf = '2027/01/18'; }],
    ['system-array', (s) => { s.meta.system = ['QAS']; }],
    ['system-empty', (s) => { s.meta.system = '   '; }],
  ];
  let n = 0;
  for (const [label, mutate] of metaCases) {
    const snap = baseTestSnapshot(); snap.meta.id = 'BAD-META-' + (++n); mutate(snap);
    res = run(CLI, ['--snapshot', writeJson(path.join(dir, 'inputs/bad-meta-' + n + '.json'), snap)], dir);
    assert.equal(res.status, 1, label + ': ' + res.stderr);
    assert.equal(JSON.parse(res.stderr).error.code, 'INVALID_SNAPSHOT_META', label + ': ' + res.stderr);
    assert.equal(fs.existsSync(testDir), false, label + ' 不得写产物');
    assert.deepEqual(runDirs(dir), baselineRuns, label + ' 不得建 run');
  }

  const mutationCases = [
    ['target-missing', (s) => { delete s.target; }],
    ['target-no-object', (s) => { s.target = { package: '$TMP' }; }],
    ['target-object-invalid', (s) => { s.target.object = 'ZMMR-PO'; }],
    ['target-object-too-long', (s) => { s.target.object = 'Z' + 'A'.repeat(45); }],
    ['target-object-program-mismatch', (s) => { s.target.program = 'ZOTHER_PROGRAM'; }],
    ['target-package-invalid', (s) => { s.target.package = 'DEV'; }],
    ['target-transport-invalid', (s) => { s.target.transport = 'DEV123'; }],
    ['target-specRef-nonstring', (s) => { s.target.specRef = 42; }],
    ['environment-nonobject', (s) => { s.environment = 'QAS'; }],
    ['environment-missing-system', (s) => { delete s.environment.system; }],
    ['environment-client-short', (s) => { s.environment.client = '10'; }],
    ['environment-client-text', (s) => { s.environment.client = 'abc'; }],
    ['environment-note-nonstring', (s) => { s.environment.note = 42; }],
    ['cases-missing', (s) => { delete s.cases; }],
    ['cases-not-array', (s) => { s.cases = {}; }],
    ['cases-empty', (s) => { s.cases = []; }],
    ['duplicate-case-id', (s) => { s.cases.push(structuredClone(s.cases[0])); }],
    ['case-id-invalid', (s) => { s.cases[0].id = 'TC 001'; }],
    ['case-id-missing', (s) => { delete s.cases[0].id; }],
    ['case-title-missing', (s) => { delete s.cases[0].title; }],
    ['case-type-invalid', (s) => { s.cases[0].type = 'smoke'; }],
    ['case-priority-invalid', (s) => { s.cases[0].priority = 'urgent'; }],
    ['case-status-invalid', (s) => { s.cases[0].status = 'skipped'; }],
    ['case-status-missing', (s) => { delete s.cases[0].status; }],
    ['case-when-and-trigger', (s) => { s.cases[0].trigger = '执行查询'; }],
    ['case-when-and-trigger-missing', (s) => { delete s.cases[0].when; }],
    ['case-when-empty', (s) => { s.cases[0].when = '  '; }],
    ['case-then-and-expected', (s) => { s.cases[0].expected = ['x']; }],
    ['case-then-and-expected-missing', (s) => { delete s.cases[0].then; }],
    ['case-then-empty-array', (s) => { s.cases[0].then = []; }],
    ['case-then-empty-item', (s) => { s.cases[0].then = ['ok', ' ']; }],
    ['case-then-number', (s) => { s.cases[0].then = 42; }],
    ['case-passed-no-actual-no-evidence', (s) => { delete s.cases[0].actual; delete s.cases[0].evidence; }],
    ['case-passed-blank-actual-no-evidence', (s) => { s.cases[0].actual = '   '; delete s.cases[0].evidence; }],
    ['case-failed-no-actual-no-evidence', (s) => { s.cases[0].status = 'failed'; delete s.cases[0].actual; delete s.cases[0].evidence; }],
    ['case-blocked-no-note', (s) => { s.cases[0].status = 'blocked'; }],
    ['case-blocked-blank-note', (s) => { s.cases[0].status = 'blocked'; s.cases[0].note = '   '; }],
    ['case-given-nonstring', (s) => { s.cases[0].given = 42; }],
    ['case-actual-nonstring', (s) => { s.cases[0].actual = 42; }],
    ['case-note-nonstring', (s) => { s.cases[0].note = 42; }],
    ['case-inputs-number', (s) => { s.cases[0].inputs = 42; }],
    ['case-inputs-array-object', (s) => { s.cases[0].inputs = [{ a: 1 }]; }],
    ['case-inputs-object-null', (s) => { s.cases[0].inputs = { a: null }; }],
    ['case-inputs-object-nested', (s) => { s.cases[0].inputs = { a: { b: 1 } }; }],
    ['case-defect-unknown', (s) => { s.cases[0].defectId = 'DEF-GHOST'; }],
    ['defects-not-array', (s) => { s.defects = {}; }],
    ['defect-duplicate-id', (s) => { s.defects = [{ id: 'DEF-1', title: 'a', severity: 'low', status: 'open' }, { id: 'DEF-1', title: 'b', severity: 'low', status: 'open' }]; }],
    ['defect-title-missing', (s) => { s.defects = [{ id: 'DEF-1', severity: 'low', status: 'open' }]; }],
    ['defect-severity-invalid', (s) => { s.defects = [{ id: 'DEF-1', title: 'a', severity: 'blocker', status: 'open' }]; }],
    ['defect-status-invalid', (s) => { s.defects = [{ id: 'DEF-1', title: 'a', severity: 'low', status: 'resolved' }]; }],
    ['defect-caseIds-not-array', (s) => { s.defects = [{ id: 'DEF-1', title: 'a', severity: 'low', status: 'open', caseIds: 'TC-001' }]; }],
    ['defect-caseIds-unknown', (s) => { s.defects = [{ id: 'DEF-1', title: 'a', severity: 'low', status: 'open', caseIds: ['TC-GHOST'] }]; }],
    ['defect-note-nonstring', (s) => { s.defects = [{ id: 'DEF-1', title: 'a', severity: 'low', status: 'open', note: 42 }]; }],
  ];
  let caseNo = 0;
  for (const [label, mutate] of mutationCases) {
    const snap = baseTestSnapshot(); snap.meta.id = 'BAD-' + String(++caseNo).padStart(3, '0'); mutate(snap);
    const file = writeJson(path.join(dir, 'inputs/bad-' + caseNo + '.json'), snap);
    res = run(CLI, ['--snapshot', path.relative(dir, file)], dir);
    assert.equal(res.status, 1, label + ': ' + res.stdout + ' ' + res.stderr);
    const err = JSON.parse(res.stderr);
    assert.equal(err.ok, false, label); assert.equal(err.error.code, 'INVALID_SNAPSHOT', label + ': ' + res.stderr);
    assert.ok(err.error.message.length > 0, label);
    assert.equal(fs.existsSync(testDir), false, label + ' 不得写产物');
    assert.deepEqual(runDirs(dir), baselineRuns, label + ' 不得建 run');
  }

  // 未知附加字段被忽略；合法但带警告的输入仍成功
  const extra = baseTestSnapshot(); extra.meta.id = 'TST-EXTRA-01'; extra.unusedTop = { anything: true }; extra.cases[0].extraField = 'ignored';
  res = run(CLI, ['--snapshot', writeJson(path.join(dir, 'inputs/extra.json'), extra)], dir);
  assert.equal(res.status, 0, res.stderr);
  assert.equal(JSON.parse(res.stdout).tone, 'green');
});

test('abap-test：中文语言键完整、动态键齐全，manifest 与 SKILL 契约符合 v0.7.0', () => {
  const raw = JSON.parse(fs.readFileSync(LANG, 'utf8'));
  assert.deepEqual(Object.keys(raw), ['abapTest']);
  const t = createTranslator('zh-CN');
  assert.equal(t.raw('abapTest.reportTitle'), 'ABAP 测试设计/执行快照只读汇总报告');
  const literalKeys = new Set();
  for (const file of ['abap-test.mjs', 'abap-test-cli.mjs']) {
    const src = fs.readFileSync(path.join(LIB, file), 'utf8');
    for (const match of src.matchAll(/\bt\('([^']+)'/g)) literalKeys.add(match[1]);
  }
  assert.ok(literalKeys.size >= 70, '应至少有 70 个直接引用的语言键: ' + literalKeys.size);
  for (const key of literalKeys) assert.equal(t.has(key), true, '缺少语言键或误捕获动态前缀: ' + key);
  assert.ok(![...literalKeys].some((k) => k.endsWith('.')), '不应误捕获动态前缀键');
  for (const key of ['red', 'amber', 'green']) assert.equal(t.has('abapTest.verdict.' + key), true, key);
  for (const code of WARNING_CODES) assert.equal(t.has('abapTest.warnings.' + code), true, code);
  for (const bucket of TYPE_BUCKETS) assert.equal(t.has('abapTest.types.' + bucket), true, bucket);
  for (const bucket of PRIORITY_BUCKETS) assert.equal(t.has('abapTest.priorities.' + bucket), true, bucket);
  for (const status of CASE_STATUSES) assert.equal(t.has('abapTest.statuses.' + status), true, status);
  for (const severity of SEVERITIES) assert.equal(t.has('abapTest.severities.' + severity), true, severity);
  for (const status of DEFECT_STATUSES) assert.equal(t.has('abapTest.defectStatuses.' + status), true, status);
  for (const key of ['notApplicable', 'none', 'notProvided', 'percent']) assert.equal(t.has('abapTest.values.' + key), true, key);
  for (const key of ['warning']) assert.equal(t.has('abapTest.badges.' + key), true, key);
  for (const section of ['scope', 'typeCoverage', 'priorityCoverage', 'cases', 'blockers', 'notRun', 'defects', 'gaps', 'evidencePolicy']) {
    for (const field of ['title', 'description', 'empty']) assert.equal(t.has('abapTest.sections.' + section + '.' + field), true, section + '.' + field);
  }
  for (const key of ['scopeItem', 'scopeValue', 'testType', 'priority', 'passed', 'failed', 'blocked', 'notRun', 'total', 'caseId', 'caseTitle', 'status', 'defect', 'detail', 'note', 'defectId', 'defectTitle', 'severity', 'defectStatus', 'linkedCases']) assert.equal(t.has('abapTest.columns.' + key), true, key);
  for (const kpi of ['total', 'passed', 'failed', 'blocked', 'notRun', 'passRate', 'defects']) for (const field of ['label', 'note']) assert.equal(t.has('abapTest.kpis.' + kpi + '.' + field), true, kpi + '.' + field);
  for (const key of ['object', 'package', 'transport', 'specRef', 'environmentSystem', 'environmentClient', 'environmentNote', 'asOf', 'capturedAt', 'source']) assert.equal(t.has('abapTest.scope.' + key), true, key);
  for (const key of ['itemTitle', 'trigger', 'given', 'inputs', 'expected', 'actual', 'evidence', 'note', 'warnings', 'warningLine', 'metaType', 'metaPriority', 'metaStatus', 'metaDefect']) assert.equal(t.has('abapTest.case.' + key), true, key);
  for (const key of ['readOnly', 'snapshotScope', 'passRate', 'notAtc', 'notSignoff', 'toneRule']) assert.equal(t.has('abapTest.notices.' + key), true, key);
  for (const key of ['paragraph1', 'paragraph2', 'paragraph3', 'paragraph4']) assert.equal(t.has('abapTest.evidencePolicy.' + key), true, key);

  const manifest = parseYaml(fs.readFileSync(path.join(ROOT, '.agents/skills/abap-test/skill.yaml'), 'utf8'));
  assert.equal(manifest.name, 'abap-test'); assert.equal(manifest.version, '0.7.0');
  assert.deepEqual(manifest.dependsOn, ['sap-setup']);
  assert.deepEqual(manifest.capabilities, { required: [], optional: [] });
  for (const item of ['abap-test-report-html', 'abap-test-report-json', 'abap-test-report-markdown']) assert.ok(manifest.produces.includes(item), item);
  for (const field of ['name', 'version', 'stage', 'summary', 'description', 'capabilities', 'hostRequirements', 'dependsOn', 'snapshotSchema', 'produces', 'artifacts', 'commands', 'notIncluded', 'references']) assert.ok(field in manifest, 'skill.yaml 缺少字段: ' + field);
  assert.ok(manifest.artifacts.some((a) => a.includes('sap-artifacts/test/abap/<id>/<id>-abap-test-zh-CN.html')));

  const skillText = fs.readFileSync(path.join(ROOT, '.agents/skills/abap-test/SKILL.md'), 'utf8');
  const m = skillText.match(/^---\n([\s\S]*?)\n---\n/); assert.ok(m, 'SKILL.md 缺少 frontmatter');
  const fm = parseYaml(m[1]); assert.deepEqual(Object.keys(fm).sort(), ['description', 'name']); assert.equal(fm.name, 'abap-test');
  assert.ok(fm.description.length > 50 && fm.description.length <= 1000, 'description 长度: ' + fm.description.length);
  assert.ok(skillText.split('\n').length <= 500);
  assert.match(skillText, /AGENT\.md/); assert.match(skillText, /routing\.md/); assert.match(skillText, /schemaVersion/);
  assert.match(skillText, /notRun/); assert.match(skillText, /blocked/); assert.match(skillText, /PASSED_WITHOUT_EVIDENCE/);
  assert.match(skillText, /DEFECT_WITHOUT_CASE/); assert.match(skillText, /FAILED_WITHOUT_DEFECT/); assert.match(skillText, /INVALID_SNAPSHOT/);
  assert.match(skillText, /通过率/); assert.match(skillText, /--snapshot/); assert.match(skillText, /ATC\/SLIN/);
  assert.doesNotMatch(skillText, /mcp__[a-z]/i);
  for (const code of WARNING_CODES) assert.ok(skillText.includes(code), 'SKILL.md 应记录警告码: ' + code);
});
