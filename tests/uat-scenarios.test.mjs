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
  STEP_RESULTS, SCENARIO_RESULTS, DEFECT_SEVERITIES, DEFECT_STATUSES, PRIORITIES, SCOPE_KINDS,
  WARNING_CODES, TONE_REASON_CODES, UAT_LIMITS, UAT_LABEL_KEYS, UAT_COLUMN_KEYS, UAT_SCENARIOS_VERSION
} from '../.agents/sap/toolkit/lib/uat-scenarios.mjs';
import { csvEscape } from '../.agents/sap/toolkit/lib/uat-scenarios-render.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SETUP = path.join(ROOT, '.agents/skills/sap-setup/scripts/sap-setup.mjs');
const CLI = path.join(ROOT, '.agents/skills/uat-scenarios/scripts/uat-scenarios.mjs');
const LANG = JSON.parse(fs.readFileSync(path.join(ROOT, '.agents/sap/authoring/lang/zh-CN/uatScenarios.json'), 'utf8'));

function tempDir(t) { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sap-agent-pack-uat-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); return dir; }
function writeJson(file, value) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(value, null, 2)); return file; }
function run(script, args, cwd) { return spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' }); }
function hash(file) { return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'); }
function runDirs(dir) { const base = path.join(dir, '.sap-workbench/runs'); return fs.existsSync(base) ? fs.readdirSync(base).sort() : []; }

function initProject(t) {
  const dir = tempDir(t);
  const answers = writeJson(path.join(dir, 'inputs/setup.json'), { projectCode: 'UAT-01', projectName: 'UAT 场景执行测试项目', modules: ['MM', 'FI'], businessCountries: ['CN'] });
  const res = run(SETUP, ['init', '--answers', answers], dir);
  assert.equal(res.status, 0, res.stderr);
  return dir;
}

function collectPlaceholders(node, set) {
  if (typeof node === 'string') { for (const match of node.matchAll(/\{(\w+)\}/g)) set.add(match[1]); }
  else if (node && typeof node === 'object') for (const value of Object.values(node)) collectPlaceholders(value, set);
}
const PLACEHOLDERS = new Set();
collectPlaceholders(LANG.uatScenarios, PLACEHOLDERS);
const PLACEHOLDER_RE = new RegExp('\\{(?:' + [...PLACEHOLDERS].join('|') + ')\\}');

function parseCsv(text) {
  assert.ok(text.endsWith('\r\n'), 'CSV 应以 CRLF 结尾');
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field); field = '';
    } else if (ch === '\r' && text[i + 1] === '\n') {
      row.push(field); rows.push(row); row = []; field = ''; i++;
    } else field += ch;
  }
  assert.equal(inQuotes, false, 'CSV 引号未闭合');
  assert.equal(row.length, 0, 'CSV 末尾不应有未结束的行');
  assert.equal(field, '', 'CSV 末尾不应有未结束的字段');
  return rows;
}

function assertPaths(out, id) {
  assert.equal(out.htmlPath, 'sap-artifacts/uat/' + id + '/' + id + '-uat-scenarios-zh-CN.html');
  assert.equal(out.markdownPath, 'sap-artifacts/uat/' + id + '/' + id + '-uat-scenarios-zh-CN.md');
  assert.equal(out.jsonPath, 'sap-artifacts/uat/' + id + '/' + id + '-uat-scenarios-zh-CN.json');
  assert.equal(out.stepsCsvPath, 'sap-artifacts/uat/' + id + '/' + id + '-uat-scenarios-zh-CN.csv');
  assert.equal(out.defectsCsvPath, 'sap-artifacts/uat/' + id + '/' + id + '-uat-defects-zh-CN.csv');
}

function readOutputs(dir, out) {
  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  const md = fs.readFileSync(path.join(dir, out.markdownPath), 'utf8');
  const jsonText = fs.readFileSync(path.join(dir, out.jsonPath), 'utf8');
  const stepsCsv = fs.readFileSync(path.join(dir, out.stepsCsvPath), 'utf8');
  const defectsCsv = fs.readFileSync(path.join(dir, out.defectsCsvPath), 'utf8');
  return { html, md, jsonText, stepsCsv, defectsCsv, report: JSON.parse(jsonText) };
}

function assertCleanOutputs(dir, out, label) {
  const o = readOutputs(dir, out);
  for (const [name, text] of [['html', o.html], ['md', o.md], ['json', o.jsonText], ['stepsCsv', o.stepsCsv], ['defectsCsv', o.defectsCsv]]) {
    assert.doesNotMatch(text, /MISSING_I18N/, label + ' ' + name + ' 不应包含 MISSING_I18N');
    assert.ok(!text.includes('undefined'), label + ' ' + name + ' 不应包含 undefined');
    assert.doesNotMatch(text, PLACEHOLDER_RE, label + ' ' + name + ' 不应残留未替换占位符');
  }
  return o;
}

function baseGreen(id) {
  return {
    schemaVersion: 1,
    meta: { id: id || 'UAT-2027-01', synthetic: true, capturedAt: '2027-03-01T18:00:00+08:00', source: '合成样例：UAT 执行记录', system: { sid: 'QAS', client: '100' }, asOf: '2027-03-01', round: 'UAT-2' },
    scope: { kind: 'UAT', module: 'MM', process: '采购到付款', tester: '采购关键用户组' },
    environment: 'QAS 100（合成样例）',
    entryCriteria: ['合成样例：关键配置已传输'],
    exitCriteria: ['合成样例：无未关闭严重/高缺陷'],
    scenarios: [
      { id: 'SC-PO-001', title: '创建采购订单', description: '合成样例：标准采购订单创建', priority: 'high', owner: '采购关键用户', steps: [
        { id: 'ST-PO-001', action: '使用参考采购申请创建采购订单', expected: '采购订单保存成功且金额与申请一致', result: 'passed', actual: '已保存，金额一致', evidence: '合成样例：执行记录一' },
        { id: 'ST-PO-002', action: '检查审批策略触发', expected: '按金额触发审批', result: 'passed', actual: '已触发审批', evidence: '合成样例：执行记录二' }
      ] },
      { id: 'SC-PO-002', title: '收货与发票校验', priority: 'critical', owner: '财务关键用户', steps: [
        { id: 'ST-PO-003', action: '参照采购订单收货', expected: '物料凭证生成', result: 'passed', actual: '物料凭证已生成', evidence: '合成样例：执行记录三' }
      ] }
    ],
    defects: []
  };
}

function mixedSnapshot() {
  const snap = baseGreen('UAT-2027-MIX');
  snap.scenarios = [
    { id: 'SC-MIX-A', title: '场景A, 含逗号 与 "引号"\n第二行', description: '混合结果', priority: 'high', owner: '组A', steps: [
      { id: 'ST-A1', action: '动作 A1', expected: '预期 A1', result: 'passed', actual: '实际 A1', evidence: '证据 A1' },
      { id: 'ST-A2', action: '动作 A2', expected: '预期 A2', result: 'notRun' }
    ] },
    { id: 'SC-MIX-B', title: '场景B', priority: 'critical', owner: '组B', steps: [
      { id: 'ST-B1', action: '动作 B1', expected: '预期 B1', result: 'passed', actual: '实际 B1' },
      { id: 'ST-B2', action: '动作 B2', expected: '预期 B2', result: 'blocked', actual: '等待前置' }
    ] },
    { id: 'SC-MIX-C', title: '场景C', owner: '组C', steps: [
      { id: 'ST-C1', action: '动作 C1', expected: '预期 C1', result: 'notRun' },
      { id: 'ST-C2', action: '动作 C2', expected: '预期 C2', result: 'notRun' }
    ] },
    { id: 'SC-MIX-D', title: '场景D', priority: 'medium', owner: '组D', steps: [
      { id: 'ST-D1', action: '动作 D1', expected: '预期 D1', result: 'passed', actual: '=1+1 公式样文本' },
      { id: 'ST-D2', action: '动作 D2', expected: '预期 D2', result: 'passed', evidence: '@SUM(A1:A2)' }
    ] },
    { id: 'SC-MIX-E', title: '场景E', owner: '组E', steps: [
      { id: 'ST-E1', action: '动作 E1', expected: '预期 E1', result: 'blocked', actual: '阻塞' },
      { id: 'ST-E2', action: '动作 E2', expected: '预期 E2', result: 'notRun' }
    ] },
    { id: 'SC-MIX-F', title: '场景F', owner: '组F', steps: [
      { id: 'ST-F1', action: '=HYPERLINK("http://example.invalid","x")', expected: '预期 F1', result: 'passed', actual: '实际 F1' },
      { id: 'ST-F2', action: '动作 F2', expected: '+2+3', result: 'notRun' },
      { id: 'ST-F3', action: '动作 F3', expected: '预期 F3', result: 'passed', actual: '实际 F3', evidence: '-证据起始' }
    ] }
  ];
  snap.defects = [
    { id: 'DEF-MED', title: '中缺陷：观察项', severity: 'medium', status: 'open', scenarioId: 'SC-MIX-A', stepId: 'ST-A1', note: '合成样例' },
    { id: 'DEF-LOW', title: '低缺陷：待验证', severity: 'low', status: 'fixed', scenarioId: 'SC-MIX-B', stepId: 'ST-B2' },
    { id: 'DEF-HIGH-CLOSED', title: '高缺陷：已关闭', severity: 'high', status: 'closed', scenarioId: 'SC-MIX-D', stepId: 'ST-D1' }
  ];
  return snap;
}

test('uat-scenarios：全部通过 → green；5 个产物、证据、合成声明、--root 与输入不变', (t) => {
  const dir = initProject(t);
  const sf = writeJson(path.join(dir, 'inputs/uat.json'), baseGreen());
  const beforeSnap = hash(sf);
  const configFile = path.join(dir, '.sap-workbench/project.yaml');
  const beforeConfig = hash(configFile);
  const res = run(CLI, ['--snapshot', 'inputs/uat.json'], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.ok, true); assert.equal(out.skill, 'uat-scenarios');
  assert.equal(out.reportId, 'UAT-2027-01'); assert.equal(out.snapshotId, 'UAT-2027-01');
  assert.equal(out.tone, 'green'); assert.equal(out.snapshotSynthetic, true); assert.equal(out.outputCount, 5);
  assert.match(out.verdict, /全部 3 个步骤通过且无未关闭缺陷/); assert.match(out.verdict, /不替代验收签核/);
  assertPaths(out, 'UAT-2027-01');
  assert.deepEqual(out.warnings, []);
  const rs = out.resultSummary;
  assert.deepEqual(rs.reasonCodes, []);
  assert.deepEqual(rs.counts.scenarios, { total: 2, passed: 2, failed: 0, blocked: 0, inProgress: 0, notRun: 0 });
  assert.deepEqual(rs.counts.steps, { total: 3, passed: 3, failed: 0, blocked: 0, notRun: 0, executed: 3, decided: 3 });
  assert.deepEqual(rs.counts.defects.bySeverity, { critical: 0, high: 0, medium: 0, low: 0 });
  assert.equal(rs.counts.defects.total, 0); assert.equal(rs.counts.defects.unclosed, 0); assert.equal(rs.counts.defects.orphan, 0);
  assert.deepEqual(rs.counts.blocking, { failedSteps: 0, blockedSteps: 0, unclosedHighDefects: 0, total: 0 });
  assert.deepEqual(rs.counts.attention, { notRunSteps: 0, unclosedMediumLowDefects: 0, total: 0 });
  assert.deepEqual(rs.counts.warnings, { total: 0, codes: [] });
  assert.deepEqual(rs.rates, {
    scenarioPass: { numerator: 2, denominator: 2, rate: 1 },
    stepPassExecuted: { numerator: 3, denominator: 3, rate: 1 },
    stepPassDecided: { numerator: 3, denominator: 3, rate: 1 },
    stepPassAll: { numerator: 3, denominator: 3, rate: 1 },
    execution: { numerator: 3, denominator: 3, rate: 1 }
  });
  assert.equal(rs.snapshotSynthetic, true); assert.equal(rs.snapshotSha256, beforeSnap);

  const { html, md, report, stepsCsv, defectsCsv } = assertCleanOutputs(dir, out, 'green');
  assert.equal(report.kind, 'uat-scenarios'); assert.equal(report.id, 'UAT-2027-01');
  assert.equal(report.snapshot.id, 'UAT-2027-01'); assert.equal(report.snapshot.sha256, beforeSnap);
  assert.equal(report.snapshot.synthetic, true); assert.equal(report.snapshot.asOf, '2027-03-01'); assert.equal(report.snapshot.round, 'UAT-2');
  assert.deepEqual(report.resultSummary, out.resultSummary);
  assert.deepEqual(report.sections.map((s) => s.id), ['blocking', 'attention', 'scenarioProgress', 'defectStats', 'stepDetails', 'defects', 'notRun', 'coverage', 'scopeInfo', 'warnings']);
  assert.equal(report.sections.length, 10); assert.equal(report.kpis.length, 8);
  const kpi = Object.fromEntries(report.kpis.map((k) => [k.label, k.value]));
  assert.equal(kpi['场景通过'], '2/2'); assert.equal(kpi['步骤通过率（已执行口径）'], '100.0%'); assert.equal(kpi['步骤通过率（全量口径）'], '100.0%');
  assert.equal(kpi['未执行步骤'], '0'); assert.equal(kpi['未关闭缺陷'], '0'); assert.equal(kpi['阻断项'], '0'); assert.equal(kpi['注意项'], '0'); assert.equal(kpi['数据警告'], '0');
  assert.equal(report.scenarios[0].result, 'passed'); assert.equal(report.scenarios[0].counts.passed, 2);
  assert.equal(report.steps.length, 3); assert.equal(report.defects.length, 0); assert.equal(report.warnings.length, 0);
  assert.deepEqual(report.sections.find((s) => s.id === 'blocking').items, []);
  assert.equal(report.sections.find((s) => s.id === 'defects').rows.length, 0);
  assert.ok(report.notices.some((n) => n.includes('不连接 SAP'))); assert.ok(report.notices.some((n) => n.includes('验收签核')));
  assert.match(html, /<html lang="zh-CN">/); assert.match(html, /<meta name="viewport"/); assert.match(html, /UAT\/SIT 测试场景与执行只读报告/);
  assert.match(html, /hero-green/); assert.match(html, /合成样例数据，仅用于功能验证/); assert.match(html, /步骤明细/); assert.match(html, /缺陷台账/); assert.match(html, /未执行清单/); assert.match(html, /覆盖与风险口径/);
  assert.doesNotMatch(html, /<script[^>]*src=|<link[^>]*rel="stylesheet"|<script>/i);
  assert.match(md, /^# UAT\/SIT 测试场景与执行只读报告/); assert.match(md, /合成样例数据，仅用于功能验证/); assert.match(md, /步骤明细/);
  const stepRows = parseCsv(stepsCsv);
  assert.deepEqual(stepRows[0], ['场景 ID', '场景', '步骤 ID', '操作步骤', '预期结果', '执行结果', '实际结果', '证据', '缺陷 ID']);
  assert.equal(stepRows.length, 4); assert.equal(stepRows[1][0], 'SC-PO-001'); assert.equal(stepRows[1][2], 'ST-PO-001'); assert.equal(stepRows[1][5], '通过'); assert.equal(stepRows[1][8], '');
  const defectRows = parseCsv(defectsCsv);
  assert.deepEqual(defectRows[0], ['缺陷 ID', '标题', '严重度', '状态', '场景 ID', '步骤 ID', '说明']); assert.equal(defectRows.length, 1);

  assert.equal(hash(sf), beforeSnap, '输入快照不得被改写'); assert.equal(hash(configFile), beforeConfig, '项目配置不得被改写');
  const runJson = JSON.parse(fs.readFileSync(path.join(dir, '.sap-workbench/runs', out.runId, 'run.json'), 'utf8'));
  assert.equal(runJson.skill, 'uat-scenarios'); assert.equal(runJson.status, 'completed'); assert.equal(runJson.stage, 'run');
  assert.equal(runJson.outputs.length, 5); assert.equal(runJson.inputs.snapshotSha256, beforeSnap); assert.equal(runJson.inputs.snapshotSynthetic, true);
  assert.equal(runJson.inputs.reportId, 'UAT-2027-01'); assert.equal(runJson.inputs.snapshotId, 'UAT-2027-01'); assert.deepEqual(runJson.warnings, []);
  assert.deepEqual(runJson.outputs.map((o) => o.type).sort(), ['uat-scenarios-defects-csv', 'uat-scenarios-report-html', 'uat-scenarios-report-json', 'uat-scenarios-report-markdown', 'uat-scenarios-steps-csv']);
  for (const p of [out.htmlPath, out.markdownPath, out.jsonPath, out.stepsCsvPath, out.defectsCsvPath]) assert.ok(runJson.outputs.some((o) => o.path === p), 'outputs 应包含 ' + p);
  const ev = fs.readFileSync(path.join(dir, '.sap-workbench/runs', out.runId, 'evidence.jsonl'), 'utf8');
  assert.match(ev, /"type":"snapshot-read"/); assert.match(ev, /"type":"uat-scenarios-analyzed"/); assert.match(ev, /"type":"uat-scenarios-rendered"/); assert.ok(ev.includes(beforeSnap));
  assert.match(ev, /"status":"inferred"/); assert.match(ev, /"status":"observed"/);

  const res2 = run(CLI, ['--root', dir, '--snapshot', 'inputs/uat.json'], ROOT);
  assert.equal(res2.status, 0, res2.stderr);
  const out2 = JSON.parse(res2.stdout);
  assert.equal(out2.tone, 'green'); assertPaths(out2, 'UAT-2027-01'); assert.ok(fs.existsSync(path.join(dir, out2.htmlPath)));
});

test('uat-scenarios：混合结果 → amber；场景归并优先级、notRun 不计通过、双口径通过率、CSV 引号换行与公式注入防护', (t) => {
  const dir = initProject(t);
  const snap = mixedSnapshot();
  const sf = writeJson(path.join(dir, 'inputs/mixed.json'), snap);
  const before = hash(sf);
  const res = run(CLI, ['--snapshot', 'inputs/mixed.json'], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.ok, true); assert.equal(out.tone, 'amber'); assert.equal(out.snapshotSynthetic, true);
  assertPaths(out, 'UAT-2027-MIX');
  assert.match(out.verdict, /不能视为验收通过/);
  assert.deepEqual(out.warnings, []);
  const rs = out.resultSummary;
  assert.deepEqual(rs.reasonCodes, ['BLOCKED_STEPS', 'NOT_RUN_STEPS', 'UNCLOSED_MEDIUM_LOW_DEFECTS']);
  assert.deepEqual(rs.counts.scenarios, { total: 6, passed: 1, failed: 0, blocked: 2, inProgress: 2, notRun: 1 });
  assert.deepEqual(rs.counts.steps, { total: 13, passed: 6, failed: 0, blocked: 2, notRun: 5, executed: 8, decided: 6 });
  assert.deepEqual(rs.counts.defects.bySeverity, { critical: 0, high: 1, medium: 1, low: 1 });
  assert.deepEqual(rs.counts.defects.byStatus, { open: 1, inProgress: 0, fixed: 1, closed: 1, rejected: 0 });
  assert.equal(rs.counts.defects.total, 3); assert.equal(rs.counts.defects.unclosed, 2); assert.equal(rs.counts.defects.unclosedHigh, 0); assert.equal(rs.counts.defects.unclosedMediumLow, 2);
  assert.equal(rs.counts.defects.linked, 3); assert.equal(rs.counts.defects.orphan, 0);
  assert.deepEqual(rs.counts.blocking, { failedSteps: 0, blockedSteps: 2, unclosedHighDefects: 0, total: 2 });
  assert.deepEqual(rs.counts.attention, { notRunSteps: 5, unclosedMediumLowDefects: 2, total: 7 });
  assert.deepEqual(rs.counts.warnings, { total: 0, codes: [] });
  assert.deepEqual(rs.rates, {
    scenarioPass: { numerator: 1, denominator: 6, rate: 0.1667 },
    stepPassExecuted: { numerator: 6, denominator: 8, rate: 0.75 },
    stepPassDecided: { numerator: 6, denominator: 6, rate: 1 },
    stepPassAll: { numerator: 6, denominator: 13, rate: 0.4615 },
    execution: { numerator: 8, denominator: 13, rate: 0.6154 }
  });
  assert.notEqual(rs.rates.stepPassExecuted.denominator, rs.rates.stepPassAll.denominator, '两种口径分母必须区分');
  assert.equal(rs.counts.steps.notRun, 5);

  const { html, md, report, stepsCsv, defectsCsv } = assertCleanOutputs(dir, out, 'mixed');
  assert.equal(report.tone, 'amber'); assert.match(html, /hero-amber/);
  const results = Object.fromEntries(report.scenarios.map((s) => [s.id, s.result]));
  assert.deepEqual(results, { 'SC-MIX-A': 'inProgress', 'SC-MIX-B': 'blocked', 'SC-MIX-C': 'notRun', 'SC-MIX-D': 'passed', 'SC-MIX-E': 'blocked', 'SC-MIX-F': 'inProgress' });
  const kpi = Object.fromEntries(report.kpis.map((k) => [k.label, k.value]));
  assert.equal(kpi['场景通过'], '1/6'); assert.equal(kpi['步骤通过率（已执行口径）'], '75.0%');
  assert.equal(kpi['步骤通过率（全量口径）'], (rs.rates.stepPassAll.rate * 100).toFixed(1) + '%');
  assert.equal(kpi['未执行步骤'], '5'); assert.equal(kpi['未关闭缺陷'], '2'); assert.equal(kpi['阻断项'], '2'); assert.equal(kpi['注意项'], '7'); assert.equal(kpi['数据警告'], '0');

  const blocking = report.sections.find((s) => s.id === 'blocking');
  const attention = report.sections.find((s) => s.id === 'attention');
  assert.equal(blocking.items.length, 2); assert.equal(attention.items.length, 7);
  assert.equal(blocking.items[0].title, '阻断步骤：SC-MIX-B / ST-B2'); assert.equal(blocking.items[0].badge, '阻断'); assert.equal(blocking.items[0].tone, 'amber');
  assert.ok(blocking.items[0].bullets.some((b) => b.includes('等待前置')));
  assert.equal(attention.items[0].title, '未执行步骤：SC-MIX-A / ST-A2'); assert.equal(attention.items[0].badge, '未执行'); assert.equal(attention.items[0].tone, 'gray');
  assert.ok(attention.items.some((item) => item.title === '未关闭缺陷：DEF-MED' && item.badge === '中' && item.tone === 'amber'));
  assert.ok(attention.items.some((item) => item.title === '未关闭缺陷：DEF-LOW' && item.badge === '低' && item.tone === 'amber'));

  const scenarioRows = report.sections.find((s) => s.id === 'scenarioProgress').rows;
  assert.equal(scenarioRows.length, 6);
  const rowB = scenarioRows.find((r) => r[0].text === 'SC-MIX-B');
  assert.equal(rowB[4], '2'); assert.equal(rowB[5], '1'); assert.equal(rowB[6], '0'); assert.equal(rowB[7], '1'); assert.equal(rowB[8], '0'); assert.equal(rowB[9].badge, '阻断');
  const rowA = scenarioRows.find((r) => r[0].text === 'SC-MIX-A');
  assert.equal(rowA[5], '1'); assert.equal(rowA[6], '0'); assert.equal(rowA[7], '0'); assert.equal(rowA[8], '1'); assert.equal(rowA[9].badge, '部分执行（进行中）');
  const defectStats = report.sections.find((s) => s.id === 'defectStats').rows;
  assert.equal(defectStats.length, 4);
  const highRow = defectStats.find((r) => r[0].badge === '高');
  assert.equal(highRow[4], '1'); assert.equal(highRow[6], '1'); assert.equal(highRow[7], '0');
  const mediumRow = defectStats.find((r) => r[0].badge === '中'); assert.equal(mediumRow[1], '1'); assert.equal(mediumRow[7], '1');
  const lowRow = defectStats.find((r) => r[0].badge === '低'); assert.equal(lowRow[3], '1'); assert.equal(lowRow[7], '1');
  assert.equal(report.sections.find((s) => s.id === 'notRun').rows.length, 5);
  assert.equal(report.sections.find((s) => s.id === 'defects').rows.length, 3);

  const stepRows = parseCsv(stepsCsv);
  assert.deepEqual(stepRows[0], ['场景 ID', '场景', '步骤 ID', '操作步骤', '预期结果', '执行结果', '实际结果', '证据', '缺陷 ID']);
  assert.equal(stepRows.length, 14, '表头 + 13 个步骤');
  assert.ok(stepsCsv.includes('"场景A, 含逗号 与 ""引号""\n第二行"'), '含逗号/引号/换行的场景名应按 RFC4180 引用');
  const byStep = Object.fromEntries(stepRows.slice(1).map((r) => [r[2], r]));
  assert.equal(byStep['ST-A1'][1], '场景A, 含逗号 与 "引号"\n第二行');
  assert.equal(byStep['ST-A2'][5], '未执行'); assert.equal(byStep['ST-A2'][6], ''); assert.equal(byStep['ST-A2'][7], ''); assert.equal(byStep['ST-A2'][8], '');
  assert.equal(byStep['ST-B2'][5], '阻断'); assert.equal(byStep['ST-B2'][8], 'DEF-LOW');
  assert.equal(byStep['ST-A1'][8], 'DEF-MED'); assert.equal(byStep['ST-D1'][8], 'DEF-HIGH-CLOSED');
  assert.equal(byStep['ST-D1'][6], "'=1+1 公式样文本");
  assert.equal(byStep['ST-D2'][7], "'@SUM(A1:A2)");
  assert.equal(byStep['ST-F1'][3], '\'=HYPERLINK("http://example.invalid","x")');
  assert.equal(byStep['ST-F2'][4], "'+2+3");
  assert.equal(byStep['ST-F3'][7], "'-证据起始");

  const defectRows = parseCsv(defectsCsv);
  assert.deepEqual(defectRows[0], ['缺陷 ID', '标题', '严重度', '状态', '场景 ID', '步骤 ID', '说明']);
  assert.equal(defectRows.length, 4);
  const defectById = Object.fromEntries(defectRows.slice(1).map((r) => [r[0], r]));
  assert.deepEqual(defectById['DEF-MED'].slice(2), ['中', '待处理', 'SC-MIX-A', 'ST-A1', '合成样例']);
  assert.deepEqual(defectById['DEF-LOW'].slice(2), ['低', '已修复待验证', 'SC-MIX-B', 'ST-B2', '']);
  assert.deepEqual(defectById['DEF-HIGH-CLOSED'].slice(2), ['高', '已关闭', 'SC-MIX-D', 'ST-D1', '']);

  assert.equal(csvEscape('a,b'), '"a,b"'); assert.equal(csvEscape('a"b'), '"a""b"'); assert.equal(csvEscape('a\nb'), '"a\nb"'); assert.equal(csvEscape('  '), '  ');
  assert.equal(csvEscape('=1+1'), "'=1+1"); assert.equal(csvEscape('+1'), "'+1"); assert.equal(csvEscape('-1'), "'-1"); assert.equal(csvEscape('@x'), "'@x"); assert.equal(csvEscape('正常文本'), '正常文本');
  assert.equal(hash(sf), before, '输入快照不得被改写');
});

test('uat-scenarios：tone 边界、fixed 仍计未关闭、全未执行/全未通过口径与场景结果优先级', (t) => {
  const dir = initProject(t);
  const cases = [
    { name: 'failed-step', tone: 'red', codes: ['FAILED_STEPS'], mutate: (s) => { s.scenarios[0].steps[0].result = 'failed'; s.scenarios[0].steps[0].actual = '报错'; }, check: (rs, report) => { assert.equal(rs.counts.blocking.failedSteps, 1); assert.equal(report.scenarios[0].result, 'failed'); assert.ok(rs.counts.warnings.codes.includes('FAILED_STEP_WITHOUT_DEFECT')); } },
    { name: 'open-critical', tone: 'red', codes: ['UNCLOSED_HIGH_DEFECTS'], mutate: (s) => { s.defects = [{ id: 'DEF-1', title: '严重缺陷', severity: 'critical', status: 'open', scenarioId: 'SC-PO-002' }]; }, check: (rs) => { assert.equal(rs.counts.blocking.unclosedHighDefects, 1); assert.equal(rs.counts.attention.unclosedMediumLowDefects, 0); } },
    { name: 'fixed-high', tone: 'red', codes: ['UNCLOSED_HIGH_DEFECTS'], mutate: (s) => { s.defects = [{ id: 'DEF-1', title: '高缺陷待验证', severity: 'high', status: 'fixed', scenarioId: 'SC-PO-001' }]; }, check: (rs) => { assert.equal(rs.counts.defects.fixed, 1); assert.equal(rs.counts.defects.unclosed, 1); } },
    { name: 'closed-rejected-high', tone: 'green', codes: [], mutate: (s) => { s.defects = [{ id: 'DEF-1', title: '关闭的高缺陷', severity: 'high', status: 'closed', scenarioId: 'SC-PO-001', stepId: 'ST-PO-001' }, { id: 'DEF-2', title: '拒绝的严重缺陷', severity: 'critical', status: 'rejected', scenarioId: 'SC-PO-002' }]; }, check: (rs) => { assert.equal(rs.counts.defects.unclosed, 0); assert.equal(rs.counts.defects.closed, 1); assert.equal(rs.counts.defects.rejected, 1); } },
    { name: 'fixed-medium', tone: 'amber', codes: ['UNCLOSED_MEDIUM_LOW_DEFECTS'], mutate: (s) => { s.defects = [{ id: 'DEF-1', title: '中缺陷待验证', severity: 'medium', status: 'fixed', scenarioId: 'SC-PO-002' }]; }, check: (rs) => { assert.equal(rs.counts.attention.unclosedMediumLowDefects, 1); assert.equal(rs.counts.blocking.total, 0); } },
    { name: 'rejected-medium', tone: 'green', codes: [], mutate: (s) => { s.defects = [{ id: 'DEF-1', title: '被拒绝的中缺陷', severity: 'medium', status: 'rejected', scenarioId: 'SC-PO-001' }]; }, check: (rs) => { assert.equal(rs.counts.defects.unclosed, 0); } },
    { name: 'blocked-step', tone: 'amber', codes: ['BLOCKED_STEPS'], mutate: (s) => { s.scenarios[0].steps[1].result = 'blocked'; s.scenarios[0].steps[1].actual = '等待外部系统'; }, check: (rs, report) => { assert.equal(report.scenarios[0].result, 'blocked'); assert.equal(rs.counts.blocking.total, 1); assert.equal(rs.counts.attention.total, 0); assert.deepEqual(rs.rates.stepPassExecuted, { numerator: 2, denominator: 3, rate: 0.6667 }); assert.deepEqual(rs.rates.stepPassAll, { numerator: 2, denominator: 3, rate: 0.6667 }); } },
    { name: 'notrun-step', tone: 'amber', codes: ['NOT_RUN_STEPS'], mutate: (s) => { s.scenarios[0].steps[1].result = 'notRun'; delete s.scenarios[0].steps[1].actual; delete s.scenarios[0].steps[1].evidence; }, check: (rs, report) => { assert.equal(report.scenarios[0].result, 'inProgress'); assert.equal(rs.counts.steps.executed, 2); assert.equal(rs.counts.steps.notRun, 1); assert.deepEqual(rs.rates.stepPassExecuted, { numerator: 2, denominator: 2, rate: 1 }); assert.deepEqual(rs.rates.stepPassAll, { numerator: 2, denominator: 3, rate: 0.6667 }); assert.deepEqual(rs.rates.execution, { numerator: 2, denominator: 3, rate: 0.6667 }); assert.equal(rs.counts.attention.total, 1); } },
    { name: 'all-notrun', tone: 'amber', codes: ['NOT_RUN_STEPS'], mutate: (s) => { for (const sc of s.scenarios) for (const st of sc.steps) { st.result = 'notRun'; delete st.actual; delete st.evidence; } }, check: (rs, report) => { assert.equal(rs.rates.stepPassExecuted.rate, null); assert.equal(rs.rates.stepPassDecided.rate, null); assert.equal(rs.rates.stepPassAll.rate, 0); assert.equal(rs.rates.execution.rate, 0); assert.equal(rs.counts.scenarios.notRun, 2); assert.equal(rs.counts.scenarios.passed, 0); assert.equal(rs.counts.attention.notRunSteps, 3); assert.equal(report.scenarios[0].result, 'notRun'); } },
    { name: 'failed-and-blocked', tone: 'red', codes: ['FAILED_STEPS', 'BLOCKED_STEPS'], mutate: (s) => { s.scenarios[0].steps[0].result = 'failed'; s.scenarios[0].steps[1].result = 'blocked'; s.scenarios[0].steps[1].actual = '等待'; }, check: (rs, report) => { assert.equal(report.scenarios[0].result, 'failed'); assert.equal(rs.counts.blocking.total, 2); } },
    { name: 'open-medium-and-notrun', tone: 'amber', codes: ['NOT_RUN_STEPS', 'UNCLOSED_MEDIUM_LOW_DEFECTS'], mutate: (s) => { s.scenarios[0].steps[1].result = 'notRun'; delete s.scenarios[0].steps[1].actual; delete s.scenarios[0].steps[1].evidence; s.defects = [{ id: 'DEF-1', title: '开放中缺陷', severity: 'medium', status: 'open', scenarioId: 'SC-PO-002' }]; }, check: (rs) => { assert.equal(rs.counts.attention.total, 2); assert.equal(rs.counts.blocking.total, 0); } }
  ];
  for (const item of cases) {
    const snap = baseGreen('UAT-' + item.name);
    item.mutate(snap);
    const sf = writeJson(path.join(dir, 'inputs/' + item.name + '.json'), snap);
    const before = hash(sf);
    const res = run(CLI, ['--snapshot', sf], dir);
    assert.equal(res.status, 0, item.name + ': ' + res.stderr);
    const out = JSON.parse(res.stdout);
    assert.equal(out.tone, item.tone, item.name + ' tone');
    assert.deepEqual(out.resultSummary.reasonCodes, item.codes, item.name + ' reasonCodes');
    const o = assertCleanOutputs(dir, out, item.name);
    assert.equal(o.report.tone, item.tone, item.name + ' report tone');
    assert.match(o.html, new RegExp('hero-' + item.tone));
    if (item.check) item.check(out.resultSummary, o.report);
    assert.equal(hash(sf), before, item.name + ' 输入不变');
    if (item.tone === 'green') assert.doesNotMatch(o.html, /验收通过/);
  }
});

test('uat-scenarios：缺陷关联、反向关联、重复/孤立/未知引用警告且不丢记录', (t) => {
  const dir = initProject(t);
  const snap = baseGreen('UAT-WARN-01');
  snap.scenarios = [
    { id: 'SC-A', title: '场景A', owner: '组A', steps: [
      { id: 'A1', action: '动作A1', expected: '预期A1', result: 'passed' },
      { id: 'A2', action: '动作A2', expected: '预期A2', result: 'failed', actual: '失败A2' }
    ] },
    { id: 'SC-B', title: '场景B', owner: '组B', steps: [
      { id: 'B1', action: '动作B1', expected: '预期B1', result: 'passed', defectId: 'D7' },
      { id: 'B2', action: '动作B2', expected: '预期B2', result: 'failed', actual: '失败B2', defectId: 'D-MISSING' }
    ] },
    { id: 'SC-C', title: '场景C', owner: '组C', steps: [
      { id: 'C1', action: '动作C1', expected: '预期C1', result: 'failed', actual: '失败C1' }
    ] }
  ];
  snap.defects = [
    { id: 'D1', title: '有效关联缺陷', severity: 'high', status: 'open', scenarioId: 'SC-A', stepId: 'A1' },
    { id: 'D2', title: '未知场景缺陷', severity: 'low', status: 'open', scenarioId: 'NOPE' },
    { id: 'D3', title: '未知步骤缺陷', severity: 'low', status: 'open', stepId: 'NOPE-STEP' },
    { id: 'D4', title: '场景步骤不匹配缺陷', severity: 'low', status: 'open', scenarioId: 'SC-B', stepId: 'A1' },
    { id: 'D5', title: '重复缺陷标题', severity: 'low', status: 'closed' },
    { id: 'D6', title: '重复缺陷标题', severity: 'low', status: 'closed' },
    { id: 'D7', title: '反向关联缺陷', severity: 'low', status: 'open' }
  ];
  const sf = writeJson(path.join(dir, 'inputs/warn.json'), snap);
  const before = hash(sf);
  const res = run(CLI, ['--snapshot', 'inputs/warn.json'], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'red'); assert.equal(out.snapshotSynthetic, true);
  assert.deepEqual(out.warnings, [...WARNING_CODES]);
  assert.equal(out.resultSummary.counts.warnings.total, 10);
  assert.deepEqual(out.resultSummary.counts.warnings.codes, [...WARNING_CODES]);
  assert.deepEqual(out.resultSummary.reasonCodes, ['FAILED_STEPS', 'UNCLOSED_HIGH_DEFECTS', 'UNCLOSED_MEDIUM_LOW_DEFECTS']);
  const rs = out.resultSummary;
  assert.equal(rs.counts.defects.total, 7); assert.equal(rs.counts.defects.linked, 3); assert.equal(rs.counts.defects.orphan, 4); assert.equal(rs.counts.defects.duplicateCandidates, 1);
  assert.equal(rs.counts.defects.unclosed, 5); assert.equal(rs.counts.defects.unclosedHigh, 1); assert.equal(rs.counts.defects.unclosedMediumLow, 4);
  assert.deepEqual(rs.counts.blocking, { failedSteps: 3, blockedSteps: 0, unclosedHighDefects: 1, total: 4 });
  assert.deepEqual(rs.counts.attention, { notRunSteps: 0, unclosedMediumLowDefects: 4, total: 4 });

  const { html, report, stepsCsv, defectsCsv } = assertCleanOutputs(dir, out, 'warn');
  assert.deepEqual(report.warnings.map((w) => w.code), ['DUPLICATE_DEFECT', 'ORPHAN_DEFECT', 'ORPHAN_DEFECT', 'ORPHAN_DEFECT', 'ORPHAN_DEFECT', 'DEFECT_UNKNOWN_SCENARIO', 'DEFECT_UNKNOWN_STEP', 'DEFECT_STEP_MISMATCH', 'UNKNOWN_DEFECT_ID', 'FAILED_STEP_WITHOUT_DEFECT']);
  const warnOf = (code) => report.warnings.filter((w) => w.code === code);
  assert.match(warnOf('DUPLICATE_DEFECT')[0].message, /D6/); assert.match(warnOf('DUPLICATE_DEFECT')[0].message, /D5/);
  assert.deepEqual(warnOf('ORPHAN_DEFECT').map((w) => w.defectId), ['D2', 'D3', 'D5', 'D6']);
  assert.match(warnOf('DEFECT_UNKNOWN_SCENARIO')[0].message, /NOPE/); assert.match(warnOf('DEFECT_UNKNOWN_STEP')[0].message, /NOPE-STEP/);
  assert.match(warnOf('DEFECT_STEP_MISMATCH')[0].message, /SC-B/); assert.match(warnOf('DEFECT_STEP_MISMATCH')[0].message, /SC-A/);
  assert.match(warnOf('UNKNOWN_DEFECT_ID')[0].message, /D-MISSING/); assert.match(warnOf('FAILED_STEP_WITHOUT_DEFECT')[0].message, /SC-C/);
  const byDefect = Object.fromEntries(report.defects.map((d) => [d.id, d]));
  assert.equal(byDefect.D1.linkState, 'linked'); assert.equal(byDefect.D2.linkState, 'orphan'); assert.equal(byDefect.D2.linked, false);
  assert.equal(byDefect.D3.linkState, 'orphan'); assert.equal(byDefect.D4.linkState, 'invalid');
  assert.equal(byDefect.D4.effectiveScenarioId, 'SC-B'); assert.equal(byDefect.D4.effectiveStepId, 'A1');
  assert.equal(byDefect.D7.linkState, 'linked'); assert.equal(byDefect.D7.effectiveScenarioId, 'SC-B'); assert.equal(byDefect.D7.effectiveStepId, 'B1');
  assert.equal(byDefect.D2.scenarioId, 'NOPE', '无效引用保留原始值');
  const byStep = Object.fromEntries(report.steps.map((s) => [s.id, s]));
  assert.deepEqual(byStep.A1.defectIds, ['D1', 'D4']); assert.deepEqual(byStep.B1.defectIds, ['D7']); assert.deepEqual(byStep.B2.defectIds, ['D-MISSING']); assert.deepEqual(byStep.C1.defectIds, []);
  assert.equal(report.sections.find((s) => s.id === 'warnings').items.length, 10);
  const stepRows = parseCsv(stepsCsv);
  const rowMap = Object.fromEntries(stepRows.slice(1).map((r) => [r[2], r]));
  assert.equal(rowMap['A1'][8], 'D1; D4'); assert.equal(rowMap['B2'][8], 'D-MISSING'); assert.equal(rowMap['C1'][8], '');
  const defectRows = parseCsv(defectsCsv);
  const dRows = Object.fromEntries(defectRows.slice(1).map((r) => [r[0], r]));
  assert.equal(dRows['D2'][4], ''); assert.equal(dRows['D2'][5], ''); assert.equal(dRows['D4'][4], 'SC-B'); assert.equal(dRows['D4'][5], 'A1'); assert.equal(dRows['D7'][4], 'SC-B'); assert.equal(dRows['D7'][5], 'B1');
  for (const code of WARNING_CODES) assert.ok(html.includes(code), 'HTML 应显示警告码 ' + code);
  assert.equal(hash(sf), before, '输入快照不得被改写');
});

test('uat-scenarios：非法参数/非法快照错误码，且不写产物、不新增 run；配置错误', (t) => {
  const empty = tempDir(t);
  writeJson(path.join(empty, 'uat.json'), baseGreen('EMPTY-01'));
  let res = run(CLI, ['--snapshot', 'uat.json'], empty);
  assert.equal(res.status, 1); assert.equal(JSON.parse(res.stderr).error.code, 'NOT_INITIALIZED');
  assert.equal(fs.existsSync(path.join(empty, 'sap-artifacts')), false); assert.equal(fs.existsSync(path.join(empty, '.sap-workbench')), false);

  const dir = initProject(t);
  const validFile = writeJson(path.join(dir, 'inputs/valid.json'), baseGreen('VALID-BASE'));
  const runsBefore = runDirs(dir);
  const uatDir = path.join(dir, 'sap-artifacts/uat');
  const expectFail = (args, code) => {
    const r = run(CLI, args, dir);
    assert.equal(r.status, 1, 'args=' + args.join(' ') + ' stderr=' + r.stderr);
    const err = JSON.parse(r.stderr);
    assert.equal(err.ok, false); assert.equal(err.error.code, code, 'args=' + args.join(' ') + ' got=' + r.stderr);
    assert.ok(err.error.message && err.error.message.length > 0);
    assert.equal(fs.existsSync(uatDir), false, '失败调用不得写产物');
    assert.deepEqual(runDirs(dir), runsBefore, '失败调用不得新增运行证据');
  };
  expectFail([], 'SNAPSHOT_REQUIRED');
  expectFail(['--unknown', 'x'], 'INVALID_ARGUMENTS');
  expectFail([validFile], 'INVALID_ARGUMENTS');
  expectFail(['--snapshot'], 'INVALID_ARGUMENTS');
  expectFail(['--snapshot', validFile, '--id', '../escape'], 'INVALID_ID');
  expectFail(['--snapshot', validFile, '--id', 'a/b'], 'INVALID_ID');
  expectFail(['--snapshot', validFile, '--id', ''], 'INVALID_ID');
  expectFail(['--snapshot', 'inputs/missing.json'], 'SNAPSHOT_NOT_FOUND');
  fs.writeFileSync(path.join(dir, 'inputs/broken.json'), '{ broken');
  expectFail(['--snapshot', 'inputs/broken.json'], 'INVALID_SNAPSHOT_JSON');
  fs.writeFileSync(path.join(dir, 'inputs/array.json'), '[]');
  expectFail(['--snapshot', 'inputs/array.json'], 'INVALID_SNAPSHOT');
  const v2 = writeJson(path.join(dir, 'inputs/v2.json'), { schemaVersion: 2 });
  expectFail(['--snapshot', v2], 'UNSUPPORTED_SNAPSHOT_VERSION');

  const mutations = [
    ['meta deleted', (s) => { delete s.meta; }, 'INVALID_SNAPSHOT_META'],
    ['synthetic missing', (s) => { delete s.meta.synthetic; }, 'INVALID_SNAPSHOT_META'],
    ['synthetic string', (s) => { s.meta.synthetic = 'true'; }, 'INVALID_SNAPSHOT_META'],
    ['meta id traversal', (s) => { s.meta.id = '../escape'; }, 'INVALID_SNAPSHOT_META'],
    ['meta id number', (s) => { s.meta.id = 123; }, 'INVALID_SNAPSHOT_META'],
    ['capturedAt missing', (s) => { delete s.meta.capturedAt; }, 'INVALID_SNAPSHOT_META'],
    ['source empty', (s) => { s.meta.source = '   '; }, 'INVALID_SNAPSHOT_META'],
    ['asOf invalid', (s) => { s.meta.asOf = '2027-02-30'; }, 'INVALID_SNAPSHOT_META'],
    ['system array', (s) => { s.meta.system = ['QAS']; }, 'INVALID_SNAPSHOT_META'],
    ['round object', (s) => { s.meta.round = {}; }, 'INVALID_SNAPSHOT_META'],
    ['round too long', (s) => { s.meta.round = 'x'.repeat(41); }, 'INVALID_SNAPSHOT_META'],
    ['scope deleted', (s) => { delete s.scope; }, 'INVALID_SCOPE'],
    ['scope kind lower', (s) => { s.scope.kind = 'uat'; }, 'INVALID_SCOPE'],
    ['scope module number', (s) => { s.scope.module = 123; }, 'INVALID_SCOPE'],
    ['scenarios deleted', (s) => { delete s.scenarios; }, 'NO_SCENARIOS'],
    ['scenarios empty', (s) => { s.scenarios = []; }, 'NO_SCENARIOS'],
    ['scenarios object', (s) => { s.scenarios = {}; }, 'NO_SCENARIOS'],
    ['steps deleted', (s) => { delete s.scenarios[0].steps; }, 'EMPTY_STEPS'],
    ['steps empty', (s) => { s.scenarios[0].steps = []; }, 'EMPTY_STEPS'],
    ['steps string', (s) => { s.scenarios[0].steps = 'x'; }, 'EMPTY_STEPS'],
    ['scenario id missing', (s) => { delete s.scenarios[0].id; }, 'INVALID_SCENARIO'],
    ['scenario id traversal', (s) => { s.scenarios[0].id = '../x'; }, 'INVALID_SCENARIO'],
    ['scenario title missing', (s) => { delete s.scenarios[0].title; }, 'INVALID_SCENARIO'],
    ['priority invalid', (s) => { s.scenarios[0].priority = 'urgent'; }, 'INVALID_SCENARIO'],
    ['duplicate scenario id', (s) => { s.scenarios[1].id = 'SC-PO-001'; }, 'DUPLICATE_SCENARIO_ID'],
    ['step action missing', (s) => { delete s.scenarios[0].steps[0].action; }, 'INVALID_STEP'],
    ['step expected missing', (s) => { delete s.scenarios[0].steps[0].expected; }, 'INVALID_STEP'],
    ['step id traversal', (s) => { s.scenarios[0].steps[0].id = '../x'; }, 'INVALID_STEP'],
    ['result invalid', (s) => { s.scenarios[0].steps[0].result = 'skipped'; }, 'INVALID_STEP_RESULT'],
    ['result missing', (s) => { delete s.scenarios[0].steps[0].result; }, 'INVALID_STEP_RESULT'],
    ['step actual number', (s) => { s.scenarios[0].steps[0].actual = 12; }, 'INVALID_STEP'],
    ['step evidence empty', (s) => { s.scenarios[0].steps[0].evidence = ''; }, 'INVALID_STEP'],
    ['duplicate step id', (s) => { s.scenarios[0].steps.push(structuredClone(s.scenarios[0].steps[0])); }, 'DUPLICATE_STEP_ID'],
    ['auto step id collision', (s) => { s.scenarios[0].steps[0].id = 'S02-T01'; s.scenarios[1].steps = [{ action: '动作', expected: '预期', result: 'passed' }]; }, 'DUPLICATE_STEP_ID'],
    ['defects object', (s) => { s.defects = {}; }, 'INVALID_SNAPSHOT'],
    ['defect id missing', (s) => { s.defects = [{ title: 't', severity: 'low', status: 'open' }]; }, 'INVALID_DEFECT'],
    ['defect title missing', (s) => { s.defects = [{ id: 'D1', severity: 'low', status: 'open' }]; }, 'INVALID_DEFECT'],
    ['defect severity invalid', (s) => { s.defects = [{ id: 'D1', title: 't', severity: 'urgent', status: 'open' }]; }, 'INVALID_DEFECT_SEVERITY'],
    ['defect status invalid', (s) => { s.defects = [{ id: 'D1', title: 't', severity: 'low', status: 'done' }]; }, 'INVALID_DEFECT_STATUS'],
    ['duplicate defect id', (s) => { s.defects = [{ id: 'D1', title: 't1', severity: 'low', status: 'closed' }, { id: 'D1', title: 't2', severity: 'low', status: 'closed' }]; }, 'DUPLICATE_DEFECT_ID'],
    ['environment array', (s) => { s.environment = []; }, 'INVALID_SNAPSHOT'],
    ['entryCriteria string', (s) => { s.entryCriteria = 'x'; }, 'INVALID_SNAPSHOT'],
    ['entryCriteria number item', (s) => { s.entryCriteria = [1]; }, 'INVALID_SNAPSHOT'],
    ['exitCriteria object', (s) => { s.exitCriteria = {}; }, 'INVALID_SNAPSHOT'],
    ['too many scenarios', (s) => { s.scenarios = Array.from({ length: 201 }, (_, i) => ({ id: 'SC-' + i, title: '场景' + i, steps: [{ action: '动作', expected: '预期', result: 'passed' }] })); }, 'UAT_TOO_LARGE'],
    ['too many steps per scenario', (s) => { s.scenarios[0].steps = Array.from({ length: 101 }, (_, i) => ({ action: '动作' + i, expected: '预期' + i, result: 'passed' })); }, 'UAT_TOO_LARGE'],
    ['too many total steps', (s) => { s.scenarios = Array.from({ length: 21 }, (_, i) => ({ id: 'SC-T' + i, title: '场景' + i, steps: Array.from({ length: 100 }, (_, j) => ({ action: '动作' + i + '-' + j, expected: '预期', result: 'passed' })) })); }, 'UAT_TOO_LARGE'],
    ['title too long', (s) => { s.scenarios[0].title = 'x'.repeat(201); }, 'UAT_TOO_LARGE'],
    ['action too long', (s) => { s.scenarios[0].steps[0].action = 'x'.repeat(501); }, 'UAT_TOO_LARGE'],
    ['criteria too many', (s) => { s.entryCriteria = Array.from({ length: 51 }, (_, i) => 'c' + i); }, 'UAT_TOO_LARGE'],
    ['defects too many', (s) => { s.defects = Array.from({ length: 1001 }, (_, i) => ({ id: 'D' + i, title: 't' + i, severity: 'low', status: 'closed' })); }, 'UAT_TOO_LARGE'],
    ['environment object too long', (s) => { s.environment = { blob: 'x'.repeat(2001) }; }, 'UAT_TOO_LARGE']
  ];
  let caseNo = 0;
  for (const [label, mutate, code] of mutations) {
    const snap = baseGreen('UAT-BAD-' + (++caseNo));
    mutate(snap);
    const file = writeJson(path.join(dir, 'inputs/invalid-' + caseNo + '.json'), snap);
    expectFail(['--snapshot', file], code);
    assert.equal(fs.existsSync(uatDir), false, label + ' 不得写产物');
  }

  // 配置错误（语言/产物目录）不新增 run 或产物
  const cfgDir = initProject(t);
  const cfgFile = path.join(cfgDir, '.sap-workbench/project.yaml');
  const original = fs.readFileSync(cfgFile, 'utf8');
  const cfgSnap = writeJson(path.join(cfgDir, 'inputs/uat.json'), baseGreen('CFG-LANG-01'));
  const cfgRuns = runDirs(cfgDir);
  fs.writeFileSync(cfgFile, original.replace('language: zh-CN', 'language: en'));
  let cfgRes = run(CLI, ['--snapshot', cfgSnap], cfgDir);
  assert.equal(cfgRes.status, 1); assert.equal(JSON.parse(cfgRes.stderr).error.code, 'UNSUPPORTED_LANGUAGE');
  assert.deepEqual(runDirs(cfgDir), cfgRuns); assert.equal(fs.existsSync(path.join(cfgDir, 'sap-artifacts/uat')), false);
  fs.writeFileSync(cfgFile, original.replace('artifactsDir: sap-artifacts', 'artifactsDir: "../outside-uat-test"'));
  cfgRes = run(CLI, ['--snapshot', cfgSnap], cfgDir);
  assert.equal(cfgRes.status, 1); assert.equal(JSON.parse(cfgRes.stderr).error.code, 'INVALID_ARTIFACTS_DIR');
  assert.deepEqual(runDirs(cfgDir), cfgRuns);
  assert.equal(fs.existsSync(path.resolve(cfgDir, '../outside-uat-test')), false);
});

test('uat-scenarios：XSS 转义、--id 覆盖与 --root、非合成无 banner、CSV 公式注入与输入不变', (t) => {
  const dir = initProject(t);
  const snap = baseGreen('UAT-XSS-01');
  snap.meta.synthetic = false;
  snap.meta.source = '人工整理 <script>alert("src")</script>';
  snap.scope.module = 'MM <img src=x onerror=alert(1)>';
  snap.scope.process = '流程 & "引号" <b>粗体</b>';
  snap.scope.tester = '<svg/onload=alert(2)>';
  snap.environment = 'QAS <script>alert("env")</script>';
  snap.entryCriteria = ['准入 <img src=x onerror=alert(3)>'];
  snap.exitCriteria = ['退出 <script>alert("exit")</script> & "quote"'];
  const payload = '<script>alert("x")</script><img src=x onerror=alert(1)>';
  snap.scenarios[0].title = payload + ' 创建采购订单';
  snap.scenarios[0].description = '说明 <svg onload=alert(4)> & "引号"';
  snap.scenarios[0].owner = '采购<负责人>';
  snap.scenarios[0].steps[0].action = '动作 <img src=x onerror=alert(5)>';
  snap.scenarios[0].steps[0].expected = '预期 <b>bold</b> & "quoted"';
  snap.scenarios[0].steps[0].actual = '=HYPERLINK("http://example.invalid","x")';
  snap.scenarios[0].steps[0].evidence = '+SUM(A1:A2) 与 "引号", 逗号\n第二行';
  snap.scenarios[1].title = '场景 <script>alert("t2")</script>';
  snap.scenarios[1].steps[0].action = '@SUM(A1:A2)';
  snap.defects = [
    { id: 'DEF-XSS-1', title: '<script>alert("def")</script> 缺陷', severity: 'low', status: 'closed', scenarioId: 'SC-PO-001', stepId: 'ST-PO-001', note: '备注 <img src=x onerror=alert(6)> & "quote"' },
    { id: 'DEF-XSS-2', title: '-2+3 公式文本', severity: 'high', status: 'rejected', scenarioId: 'SC-PO-002', stepId: 'ST-PO-003' }
  ];
  const sf = writeJson(path.join(dir, 'inputs/xss.json'), snap);
  const before = hash(sf);
  const res = run(CLI, ['--root', dir, '--snapshot', sf, '--id', 'XSS-REPORT-01'], ROOT);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.ok, true); assert.equal(out.reportId, 'XSS-REPORT-01'); assert.equal(out.snapshotId, 'UAT-XSS-01');
  assert.equal(out.tone, 'green'); assert.equal(out.snapshotSynthetic, false); assertPaths(out, 'XSS-REPORT-01');
  const { html, md, report, stepsCsv, defectsCsv } = assertCleanOutputs(dir, out, 'xss');
  assert.equal(report.id, 'XSS-REPORT-01'); assert.equal(report.snapshot.id, 'UAT-XSS-01'); assert.equal(report.snapshot.synthetic, false); assert.equal(report.snapshot.sha256, before);
  assert.equal(report.scenarios[0].title, snap.scenarios[0].title, 'JSON 保留原文');
  assert.equal(report.scenarios[0].steps[0].actual, snap.scenarios[0].steps[0].actual);
  assert.equal(report.defects[0].note, snap.defects[0].note);
  assert.equal(report.environment, snap.environment); assert.deepEqual(report.entryCriteria, snap.entryCriteria);
  const raws = [payload, '<script>alert("src")</script>', '<svg onload=alert(4)>', '<img src=x onerror=alert(5)>', '<b>bold</b>', '<script>alert("env")</script>', '<script>alert("exit")</script>', '<script>alert("def")</script>', '<img src=x onerror=alert(6)>', '<svg/onload=alert(2)>', '<img src=x onerror=alert(3)>', '采购<负责人>', '场景 <script>alert("t2")</script>'];
  for (const raw of raws) assert.ok(!html.includes(raw), 'HTML 不应含未转义片段: ' + raw);
  assert.ok(html.includes('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.equal(report.scenarios[0].description, '说明 <svg onload=alert(4)> & "引号"', '未在 HTML 展示的 description 仍保留在 JSON');
  assert.ok(html.includes('&lt;b&gt;bold&lt;/b&gt;'));
  assert.ok(html.includes('采购&lt;负责人&gt;'));
  assert.ok(html.includes('&lt;script&gt;alert(&quot;src&quot;)&lt;/script&gt;'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(6)&gt;'));
  assert.ok(html.includes('流程 &amp; &quot;引号&quot; &lt;b&gt;粗体&lt;/b&gt;'));
  assert.ok(html.includes('场景 &lt;script&gt;alert(&quot;t2&quot;)&lt;/script&gt;'));
  assert.doesNotMatch(html, /合成样例数据，仅用于功能验证/); assert.doesNotMatch(md, /合成样例数据，仅用于功能验证/);
  assert.doesNotMatch(html, /<script[^>]*src=|<link[^>]*rel="stylesheet"|<script>/i);
  assert.match(html, /hero-green/);
  const stepRows = parseCsv(stepsCsv);
  const byStep = Object.fromEntries(stepRows.slice(1).map((r) => [r[2], r]));
  assert.equal(byStep['ST-PO-001'][3], '动作 <img src=x onerror=alert(5)>');
  assert.equal(byStep['ST-PO-001'][6], '\'=HYPERLINK("http://example.invalid","x")');
  assert.equal(byStep['ST-PO-001'][7], '\'+SUM(A1:A2) 与 "引号", 逗号\n第二行');
  assert.equal(byStep['ST-PO-003'][3], "'@SUM(A1:A2)");
  const defectRows = parseCsv(defectsCsv);
  const rowById = Object.fromEntries(defectRows.slice(1).map((r) => [r[0], r]));
  assert.equal(rowById['DEF-XSS-1'][1], '<script>alert("def")</script> 缺陷');
  assert.equal(rowById['DEF-XSS-1'][6], '备注 <img src=x onerror=alert(6)> & "quote"');
  assert.equal(rowById['DEF-XSS-2'][1], "'-2+3 公式文本");
  assert.equal(hash(sf), before, '输入快照不得被改写');
  const runJson = JSON.parse(fs.readFileSync(path.join(dir, '.sap-workbench/runs', out.runId, 'run.json'), 'utf8'));
  assert.equal(runJson.inputs.reportId, 'XSS-REPORT-01'); assert.equal(runJson.inputs.snapshotId, 'UAT-XSS-01'); assert.equal(runJson.inputs.snapshotSynthetic, false); assert.equal(runJson.inputs.snapshotSha256, before);
  assert.equal(runJson.outputs.length, 5);
  assert.deepEqual(fs.readdirSync(path.join(dir, 'sap-artifacts/uat')), ['XSS-REPORT-01']);
});

test('uat-scenarios：最小必填快照、自动生成步骤 ID、可选字段缺省与生成 ID 的缺陷关联', (t) => {
  const dir = initProject(t);
  const snap = {
    schemaVersion: 1,
    meta: { id: 'UAT-MIN-01', synthetic: false, capturedAt: '2027-03-02T09:00:00+08:00', source: '最小必填字段快照', asOf: '2027-03-02' },
    scope: { kind: 'SIT' },
    scenarios: [
      { id: 'SC-1', title: '最小场景', steps: [
        { action: '动作一', expected: '预期一', result: 'passed' },
        { action: '动作二', expected: '预期二', result: 'passed' }
      ] }
    ],
    defects: [{ id: 'DEF-1', title: '生成步骤关联', severity: 'low', status: 'open', stepId: 'S01-T02' }]
  };
  const sf = writeJson(path.join(dir, 'inputs/min.json'), snap);
  const before = hash(sf);
  const res = run(CLI, ['--snapshot', 'inputs/min.json'], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'amber'); assert.equal(out.snapshotSynthetic, false);
  assert.deepEqual(out.resultSummary.reasonCodes, ['UNCLOSED_MEDIUM_LOW_DEFECTS']);
  assert.deepEqual(out.warnings, []);
  assertPaths(out, 'UAT-MIN-01');
  const { html, report, stepsCsv, defectsCsv } = assertCleanOutputs(dir, out, 'min');
  assert.equal(report.snapshot.round, null); assert.equal(report.snapshot.system, null);
  assert.deepEqual(report.scope, { kind: 'SIT', module: null, process: null, tester: null });
  assert.equal(report.environment, null); assert.deepEqual(report.entryCriteria, []); assert.deepEqual(report.exitCriteria, []);
  assert.deepEqual(report.scenarios[0].steps.map((s) => s.id), ['S01-T01', 'S01-T02']);
  assert.equal(report.scenarios[0].steps[0].idGenerated, true); assert.equal(report.steps[0].id, 'S01-T01'); assert.equal(report.steps[1].id, 'S01-T02');
  assert.equal(report.steps[1].scenarioId, 'SC-1');
  const defect = report.defects[0];
  assert.equal(defect.scenarioId, null); assert.equal(defect.stepId, 'S01-T02'); assert.equal(defect.effectiveScenarioId, 'SC-1'); assert.equal(defect.effectiveStepId, 'S01-T02');
  assert.equal(defect.linked, true); assert.equal(defect.linkState, 'linked');
  assert.deepEqual(out.resultSummary.counts.steps, { total: 2, passed: 2, failed: 0, blocked: 0, notRun: 0, executed: 2, decided: 2 });
  assert.deepEqual(out.resultSummary.rates.stepPassExecuted, { numerator: 2, denominator: 2, rate: 1 });
  assert.deepEqual(out.resultSummary.rates.stepPassAll, { numerator: 2, denominator: 2, rate: 1 });
  assert.equal(out.resultSummary.counts.attention.total, 1);
  assert.match(html, /SIT（系统集成测试）/); assert.match(html, /未提供/); assert.match(html, /hero-amber/);
  assert.doesNotMatch(html, /合成样例数据，仅用于功能验证/);
  assert.ok(html.includes('S01-T01')); assert.ok(html.includes('S01-T02'));
  const stepRows = parseCsv(stepsCsv);
  assert.deepEqual(stepRows.slice(1).map((r) => r[2]), ['S01-T01', 'S01-T02']);
  assert.equal(stepRows[2][8], 'DEF-1');
  const defectRows = parseCsv(defectsCsv);
  assert.deepEqual(defectRows[1].slice(0, 6), ['DEF-1', '生成步骤关联', '低', '待处理', 'SC-1', 'S01-T02']);
  assert.equal(hash(sf), before, '输入快照不得被改写');
});

test('uat-scenarios：中文语言包完整、动态键齐全，SKILL.md 与 skill.yaml 符合 v0.8.0 契约', () => {
  assert.deepEqual(Object.keys(LANG), ['uatScenarios']);
  const t = createTranslator('zh-CN');
  assert.equal(t.raw('uatScenarios.reportTitle'), 'UAT/SIT 测试场景与执行只读报告');
  assert.equal(UAT_SCENARIOS_VERSION, '0.8.0');
  const literalKeys = new Set();
  for (const file of ['uat-scenarios.mjs', 'uat-scenarios-cli.mjs', 'uat-scenarios-render.mjs']) {
    const src = fs.readFileSync(path.join(ROOT, '.agents/sap/toolkit/lib', file), 'utf8');
    for (const match of src.matchAll(/\bt\('([^']+)'/g)) literalKeys.add(match[1]);
  }
  assert.ok(literalKeys.size >= 100, '直接引用的语言键应足够: ' + literalKeys.size);
  for (const key of literalKeys) assert.equal(t.has(key), true, '缺少语言键: ' + key);
  for (const map of Object.values(UAT_LABEL_KEYS)) for (const key of Object.values(map)) assert.equal(t.has(key), true, '缺少枚举文案: ' + key);
  for (const key of Object.values(UAT_COLUMN_KEYS)) assert.equal(t.has(key), true, '缺少列标签: ' + key);
  for (const code of WARNING_CODES) assert.equal(t.has('uatScenarios.warnings.' + code), true, '缺少警告文案: ' + code);
  for (const code of TONE_REASON_CODES) assert.ok(typeof code === 'string' && code.length > 0);
  assert.deepEqual(STEP_RESULTS, ['passed', 'failed', 'blocked', 'notRun']);
  assert.deepEqual(SCENARIO_RESULTS, ['passed', 'failed', 'blocked', 'inProgress', 'notRun']);
  assert.deepEqual(DEFECT_SEVERITIES, ['critical', 'high', 'medium', 'low']);
  assert.deepEqual(DEFECT_STATUSES, ['open', 'inProgress', 'fixed', 'closed', 'rejected']);
  assert.deepEqual(PRIORITIES, ['critical', 'high', 'medium', 'low']);
  assert.deepEqual(SCOPE_KINDS, ['UAT', 'SIT']);
  for (const section of ['blocking', 'attention', 'scenarioProgress', 'defectStats', 'stepDetails', 'defects', 'notRun', 'coverage', 'scopeInfo', 'warnings']) {
    for (const field of ['title', 'description', 'empty']) assert.equal(t.has('uatScenarios.sections.' + section + '.' + field), true, section + '.' + field);
  }
  for (const kpi of ['scenarios', 'passRateExecuted', 'passRateAll', 'notRun', 'unclosedDefects', 'blocking', 'attention', 'warnings']) {
    for (const field of ['label', 'note']) assert.equal(t.has('uatScenarios.kpis.' + kpi + '.' + field), true, kpi + '.' + field);
  }
  for (const notice of ['readOnly', 'snapshotScope', 'toneRule', 'notRunAndRates', 'defectSemantics', 'notSignoff', 'notImplemented']) assert.equal(t.has('uatScenarios.notices.' + notice), true, notice);
  for (const item of ['stepTitle', 'expected', 'actual', 'actualMissing', 'blockedActual', 'blockedActualMissing', 'evidence', 'defects', 'defectTitle', 'defectStatus', 'defectLink', 'defectNote']) assert.equal(t.has('uatScenarios.items.' + item), true, item);
  for (const field of ['summary', 'environment', 'environmentMissing', 'entryCriteria', 'entryCriteriaMissing', 'exitCriteria', 'exitCriteriaMissing', 'displayOnly']) assert.equal(t.has('uatScenarios.scopeInfo.' + field), true, field);
  for (const field of ['scope', 'rates', 'risk']) assert.equal(t.has('uatScenarios.coverage.' + field), true, field);
  for (const field of ['scenarioId', 'scenario', 'stepId', 'action', 'expected', 'result', 'actual', 'evidence', 'defectId']) assert.equal(t.has('uatScenarios.csv.steps.' + field), true, 'csv.steps.' + field);
  for (const field of ['id', 'title', 'severity', 'status', 'scenarioId', 'stepId', 'note']) assert.equal(t.has('uatScenarios.csv.defects.' + field), true, 'csv.defects.' + field);
  for (const verdict of ['red', 'amber', 'green']) assert.equal(t.has('uatScenarios.verdict.' + verdict), true);
  for (const key of ['reportTitle', 'subtitle', 'summary', 'emptyValue', 'notProvided', 'notAvailable', 'warningBadge', 'meta.owner', 'meta.priority']) assert.equal(t.has('uatScenarios.' + key), true, key);

  const manifest = parseYaml(fs.readFileSync(path.join(ROOT, '.agents/skills/uat-scenarios/skill.yaml'), 'utf8'));
  assert.equal(manifest.name, 'uat-scenarios'); assert.equal(manifest.version, '0.8.0'); assert.ok(manifest.stage);
  assert.ok(manifest.summary.length > 0); assert.ok(manifest.description.length > 0); assert.ok(manifest.snapshotSchema.includes('schemaVersion 1'));
  assert.deepEqual(manifest.capabilities, { required: [], optional: [] }); assert.deepEqual(manifest.dependsOn, ['sap-setup']);
  for (const field of ['name', 'version', 'stage', 'summary', 'description', 'capabilities', 'hostRequirements', 'dependsOn', 'snapshotSchema', 'produces', 'artifacts', 'commands', 'notIncluded', 'references']) assert.ok(field in manifest, 'skill.yaml 缺少字段: ' + field);
  assert.equal(manifest.produces.length, 5); assert.equal(manifest.artifacts.length, 5);
  for (const produce of ['uat-scenarios-report-html', 'uat-scenarios-report-markdown', 'uat-scenarios-report-json', 'uat-scenarios-steps-csv', 'uat-scenarios-defects-csv']) assert.ok(manifest.produces.includes(produce), '缺少 produce: ' + produce);
  for (const artifact of ['sap-artifacts/uat/<id>/<id>-uat-scenarios-zh-CN.html', 'sap-artifacts/uat/<id>/<id>-uat-scenarios-zh-CN.md', 'sap-artifacts/uat/<id>/<id>-uat-scenarios-zh-CN.json', 'sap-artifacts/uat/<id>/<id>-uat-scenarios-zh-CN.csv', 'sap-artifacts/uat/<id>/<id>-uat-defects-zh-CN.csv']) assert.ok(manifest.artifacts.includes(artifact), '缺少 artifact: ' + artifact);
  assert.ok(manifest.commands.some((c) => c.includes('--snapshot') && c.includes('--id') && c.includes('--root')));
  assert.ok(manifest.notIncluded.some((x) => x.includes('不连接 SAP') || x.includes('连接 SAP') || x.includes('实时采集')));
  assert.ok(manifest.notIncluded.some((x) => x.includes('验收签核'))); assert.ok(manifest.notIncluded.some((x) => x.includes('非 zh-CN')));
  for (const ref of ['../../sap/agent/AGENT.md', '../../sap/protocol/routing.md', '../../sap/protocol/evidence.md']) assert.ok(manifest.references.includes(ref), '缺少引用: ' + ref);

  const skillText = fs.readFileSync(path.join(ROOT, '.agents/skills/uat-scenarios/SKILL.md'), 'utf8');
  const match = skillText.match(/^---\n([\s\S]*?)\n---\n/); assert.ok(match, 'SKILL.md 缺少 frontmatter');
  const fm = parseYaml(match[1]);
  assert.deepEqual(Object.keys(fm).sort(), ['description', 'name']); assert.equal(fm.name, 'uat-scenarios');
  assert.ok(fm.description.length >= 50 && fm.description.length <= 1000, 'description 长度需为 50–1000: ' + fm.description.length);
  assert.ok(skillText.split('\n').length <= 500, 'SKILL.md 不应超过 500 行'); assert.match(skillText, /AGENT\.md/); assert.match(skillText, /routing\.md/); assert.doesNotMatch(skillText, /mcp__[a-z]/i);
  for (const token of ['schemaVersion', '--snapshot', '--id', '--root', 'notRun', 'sap-artifacts/uat/<id>/<id>-uat-scenarios-zh-CN.html', 'sap-artifacts/uat/<id>/<id>-uat-scenarios-zh-CN.csv', 'sap-artifacts/uat/<id>/<id>-uat-defects-zh-CN.csv', '不连接 SAP', '不执行测试步骤', '不是验收签核', 'CSV 公式注入', 'entryCriteria', 'exitCriteria']) assert.ok(skillText.includes(token), 'SKILL.md 应说明: ' + token);
  for (const code of ['NOT_INITIALIZED', 'UNSUPPORTED_LANGUAGE', 'INVALID_ARGUMENTS', 'SNAPSHOT_REQUIRED', 'INVALID_ID', 'SNAPSHOT_NOT_FOUND', 'INVALID_ARTIFACTS_DIR', 'INVALID_SNAPSHOT_JSON', 'UNSUPPORTED_SNAPSHOT_VERSION', 'INVALID_SNAPSHOT_META', 'INVALID_SNAPSHOT', 'NO_SCENARIOS', 'EMPTY_STEPS', 'INVALID_SCOPE', 'INVALID_SCENARIO', 'DUPLICATE_SCENARIO_ID', 'INVALID_STEP', 'INVALID_STEP_RESULT', 'DUPLICATE_STEP_ID', 'INVALID_DEFECT', 'INVALID_DEFECT_SEVERITY', 'INVALID_DEFECT_STATUS', 'DUPLICATE_DEFECT_ID', 'UAT_TOO_LARGE']) assert.ok(skillText.includes(code), 'SKILL.md 应记录错误码: ' + code);
  for (const code of [...WARNING_CODES, ...TONE_REASON_CODES]) assert.ok(skillText.includes(code), 'SKILL.md 应记录规则码: ' + code);
  assert.ok(fs.existsSync(path.join(ROOT, '.agents/sap/toolkit/lib/uat-scenarios.mjs')));
  assert.ok(fs.existsSync(path.join(ROOT, '.agents/sap/toolkit/lib/uat-scenarios-cli.mjs')));
  assert.ok(fs.existsSync(path.join(ROOT, '.agents/sap/toolkit/lib/uat-scenarios-render.mjs')));
  const thin = fs.readFileSync(CLI, 'utf8');
  assert.match(thin, /runUatScenariosCli/); assert.ok(thin.split('\n').length <= 10);
  assert.ok(UAT_LIMITS.scenarios === 200 && UAT_LIMITS.defects === 1000);
});
