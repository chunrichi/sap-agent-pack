import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SETUP = path.join(ROOT, '.agents/skills/sap-setup/scripts/sap-setup.mjs');
const PROJECT = path.join(ROOT, '.agents/skills/project-dashboard/scripts/project.mjs');
const WEEKLY = path.join(ROOT, '.agents/skills/weekly-status/scripts/weekly-status.mjs');

function tempDir(t) { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sap-agent-pack-wk-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); return dir; }
function writeJson(file, value) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(value, null, 2)); return file; }
function run(script, args, cwd) { return spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' }); }
function failOf(res) { return JSON.parse(res.stderr); }
function addDays(dateStr, n) { const d = new Date(`${dateStr}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function hash(file) { return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'); }

function makeProject(t) {
  const dir = tempDir(t);
  const setup = writeJson(path.join(dir, 'inputs/setup.json'), { projectCode: 'WK-01', projectName: '周报测试项目', modules: ['MM', 'FI'], businessCountries: ['CN'] });
  assert.equal(run(SETUP, ['init', '--answers', setup], dir).status, 0);
  const probe = writeJson(path.join(dir, 'inputs/probe.json'), { host: 'test-host', toolsInspected: true, summary: '无实时 SAP', capabilities: {} });
  assert.equal(run(SETUP, ['record', '--input', probe], dir).status, 0);
  const answers = writeJson(path.join(dir, 'inputs/project.json'), {
    code: 'WK-01', name: '周报测试项目（示例）', type: 'implementation', system: 'SAP S/4HANA 2023（合成）', startDate: '2026-09-01', goLiveDate: '2027-03-31',
    team: [ { name: '王敏', role: 'pm' }, { name: '李倩', role: 'pmo' }, { name: '张伟', role: 'lead' }, { name: '陈晨', role: 'module', module: 'MM' }, { name: '孙悦', role: 'module', module: 'FI' }, { name: '吴涛', role: 'dev' }, { name: '郑凯', role: 'basis' }, { name: '何静', role: 'security' }, { name: '马莉', role: 'data' }, { name: '林可', role: 'test' }, { name: '徐芳', role: 'ocm' } ],
    wricef: [{ kind: 'R', title: '采购跟踪报表', module: 'MM', owner: '吴涛' }],
    risks: [ { text: '接口排期未确认', impact: 'H', owner: '张伟', due: '2027-01-10' }, { text: '历史数据质量', impact: 'M', owner: '马莉', due: '2027-02-20' } ],
    decisions: [ { text: '是否启用 EWM', owner: '王敏', due: '2027-01-10' }, { text: '权限模板选择', owner: '何静', due: '2027-02-20' } ],
    kpis: [ { label: 'Fit-Gap 关闭率', target: '100%', current: '0%' }, { label: '关键用户参与率', target: '100%', current: '0%' } ]
  });
  const init = run(PROJECT, ['init', '--answers', answers, '--as-of', '2026-09-01'], dir);
  assert.equal(init.status, 0, init.stderr);
  const modelPath = path.join(dir, JSON.parse(init.stdout).modelPath);
  return { dir, model: JSON.parse(fs.readFileSync(modelPath, 'utf8')), modelPath };
}

function baseSnapshot(model) {
  const asOf = '2027-01-18'; const period = { from: '2027-01-12', to: '2027-01-18' };
  const leaves = model.wbs.filter((w) => w.parent !== null);
  const past = leaves.filter((w) => w.end < asOf); const future = leaves.filter((w) => w.end >= asOf);
  assert.ok(past.length >= 4 && future.length >= 3, '夹具模型需要足够的过去和未来任务');
  const [a, b] = past; const [c, d, e] = future;
  const m1 = model.milestones.find((m) => m.id === 'M-01'); const m2 = model.milestones.find((m) => m.id === 'M-02'); const m3 = model.milestones.find((m) => m.id === 'M-03');
  const snap = {
    schemaVersion: 1, projectCode: model.code,
    meta: { id: 'W51-2027', synthetic: true, capturedAt: '2027-01-18T09:00:00+08:00', source: '合成样例：项目周会人工上报', system: { sid: 'QAS', client: '100' }, asOf, period },
    tasks: [
      { id: a.id, status: 'done', note: '合成样例：按期完成' },
      { id: b.id, status: 'in_progress', progress: 45, note: '合成样例：尚未完成且计划已到期' },
      { id: c.id, status: 'blocked', progress: 20, forecastEnd: addDays(c.end, 5), note: '等待接口联调环境' },
      { id: d.id, status: 'at_risk', progress: 30, forecastEnd: addDays(d.end, 7), note: '关键用户时间未确认' },
      { id: e.id, status: 'in_progress', progress: 60 }
    ],
    milestones: [
      { id: m1.id, status: 'passed', actualDate: addDays(m1.baseDate, 2), note: '合成样例：延期 2 天通过' },
      { id: m2.id, status: 'conditional', forecastDate: addDays(m2.baseDate, 6), note: '合成样例：蓝图评审待补签' },
      { id: m3.id, status: 'failed', note: '合成样例：开发退出评审未通过' }
    ],
    risks: [ { id: 'R-001', status: 'open', note: '接口方仍在排期' }, { id: 'R-002', status: 'closed', note: '数据质量评估已完成' } ],
    decisions: [ { id: 'DC-001', status: 'decided', decidedDate: '2027-01-12', note: '决定不启用 EWM' }, { id: 'DC-002', status: 'open' } ],
    kpis: [ { id: 'KPI-001', current: '35%', note: '周会人工填报' } ],
    gates: [
      { milestoneId: m1.id, checks: m1.criteria.map((c) => ({ criterion: c, status: 'passed', evidence: '合成样例：启动会纪要 2026-09-17' })) },
      { milestoneId: m2.id, checks: [ { criterion: m2.criteria[0], status: 'passed', evidence: '合成样例：蓝图评审记录' }, { criterion: m2.criteria[1], status: 'failed', note: '合成样例：关键签核缺失' }, { criterion: m2.criteria[2], status: 'notVerified' } ] },
      { milestoneId: m3.id, checks: [ { criterion: m3.criteria[0], status: 'notApplicable', note: '合成样例：阶段裁剪不适用' } ] }
    ]
  };
  return { snap, a, b, c, d, e, past };
}

test('weekly-status：周报聚合、Q-gate 红/关注原因、未上报语义与基线不变', (t) => {
  const { dir, model, modelPath } = makeProject(t);
  const before = hash(modelPath);
  const { snap, a, b, c, d, e, past } = baseSnapshot(model);
  const sf = writeJson(path.join(dir, 'inputs/weekly.json'), snap);
  const res = run(WEEKLY, ['--snapshot', sf], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.ok, true); assert.equal(out.reportId, 'WS-W51-2027'); assert.equal(out.projectCode, 'WK-01'); assert.equal(out.tone, 'red'); assert.equal(out.snapshotSynthetic, true);
  const rs = out.resultSummary; const leafCount = model.wbs.filter((w) => w.parent !== null).length;
  assert.equal(rs.counts.leafTasks, leafCount); assert.equal(rs.counts.reportedTasks, 5); assert.equal(rs.counts.unreportedTasks, leafCount - 5);
  assert.deepEqual(rs.counts.statusCounts, { planned: 0, in_progress: 2, done: 1, blocked: 1, at_risk: 1, notReported: leafCount - 5 });
  assert.equal(rs.counts.reportedAvgProgress, 51); assert.equal(rs.counts.overdueTasks, 1); assert.equal(rs.counts.unreportedPastDue, past.length - 2);
  assert.equal(rs.counts.delayedForecastTasks, 2); assert.equal(rs.counts.blockedTasks, 1); assert.equal(rs.counts.atRiskTasks, 1);
  assert.equal(rs.gates.total, model.milestones.filter((m) => (m.criteria || []).length).length); assert.equal(rs.gates.passed, 1); assert.equal(rs.gates.failed, 1); assert.equal(rs.gates.incomplete, rs.gates.total - 2); assert.ok(rs.gates.overdue >= 2);
  assert.equal(rs.milestones.failed, 1); assert.ok(rs.milestones.delayed >= 2);
  assert.deepEqual(rs.risks, { open: 1, highOpen: 1, overdueOpen: 1 }); assert.deepEqual(rs.decisions, { open: 1, overdueOpen: 0 }); assert.deepEqual(rs.kpis, { total: 2, reported: 1 });
  for (const code of ['GATE_FAILED','GATE_OVERDUE','MILESTONE_FAILED','MILESTONE_DELAYED','TASK_BLOCKED','TASK_AT_RISK','TASK_OVERDUE','TASK_FORECAST_DELAYED','HIGH_RISK_OPEN','OVERDUE_RISK_OR_DECISION']) assert.ok(rs.reasonCodes.includes(code), `应包含原因 ${code}`);
  assert.equal(rs.reasonCodes.includes('NO_TASK_UPDATES'), false); assert.equal(rs.reasonCodes.includes('PASSED_WITHOUT_GATE'), false);
  assert.doesNotMatch(out.verdict, /\{[a-z]+\}/i);

  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.kind, 'weekly-status'); assert.equal(report.snapshot.sha256, crypto.createHash('sha256').update(fs.readFileSync(sf)).digest('hex'));
  const reasons = report.sections.find((s) => s.id === 'reasons').items; assert.equal(reasons.length, rs.redReasons + rs.amberReasons);
  const attention = report.sections.find((s) => s.id === 'tasks'); assert.equal(attention.rows.length, rs.counts.attentionTasks);
  assert.ok(attention.rows.some((r) => r[0].text.startsWith(b.id) && /逾期 \d+ 天/.test(r[6]))); assert.ok(attention.rows.some((r) => r[0].text.startsWith(c.id) && r[6].includes('等待接口联调环境')));
  const distribution = report.sections.find((s) => s.id === 'distribution'); assert.equal(distribution.rows.find((r) => r[0].text === '未上报')[1], String(leafCount - 5));
  const milestoneRows = report.sections.find((s) => s.id === 'milestones').rows;
  assert.equal(milestoneRows.find((r) => r[0].text.startsWith('M-01'))[4].badge, '已通过'); assert.equal(milestoneRows.find((r) => r[0].text.startsWith('M-01'))[5].badge, '已通过');
  assert.equal(milestoneRows.find((r) => r[0].text.startsWith('M-02'))[5].badge, '未通过'); assert.equal(milestoneRows.find((r) => r[0].text.startsWith('M-03'))[4].badge, '未通过');
  const checkRows = report.sections.find((s) => s.id === 'gateChecks').rows; assert.equal(checkRows.length, model.milestones.reduce((n, m) => n + (m.criteria || []).length, 0));
  assert.ok(checkRows.some((r) => r[2].badge === '未核实')); assert.ok(checkRows.some((r) => r[2].badge === '不适用')); assert.ok(checkRows.some((r) => r[2].badge === '未通过')); assert.ok(checkRows.some((r) => r[2].badge === '通过'));
  const riskRows = report.sections.find((s) => s.id === 'risks').rows; assert.equal(riskRows.length, 1); assert.equal(riskRows[0][0].text, 'R-001'); assert.match(riskRows[0][5].badge, /逾期/);
  const decisionRows = report.sections.find((s) => s.id === 'decisions').rows; assert.equal(decisionRows.length, 1); assert.equal(decisionRows[0][0].text, 'DC-002');
  const kpiRows = report.sections.find((s) => s.id === 'kpis').rows; assert.equal(kpiRows[0][2], '35%'); assert.equal(kpiRows[0][3].badge, '本期已更新'); assert.equal(kpiRows[1][2], '0%'); assert.equal(kpiRows[1][3].badge, '沿用基线值（本期未更新）');

  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  assert.match(html, /<html lang="zh-CN">/); assert.match(html, /合成样例数据，仅用于功能验证/); assert.match(html, /项目执行周报与 Q-gate 检查/); assert.match(html, /周报测试项目（示例）/);
  assert.doesNotMatch(html, /MISSING_I18N|undefined|\{(?:red|amber|items|count|days|asOf)\}/);
  assert.match(out.htmlPath, /^sap-artifacts\/projects\/WK-01\/weekly\/W51-2027\/WK-01-weekly-W51-2027-zh-CN\.html$/);
  assert.ok(fs.existsSync(path.join(dir, out.markdownPath)));
  assert.equal(hash(modelPath), before, '基线模型不得被周报改写');
  const runJson = JSON.parse(fs.readFileSync(path.join(dir, '.sap-workbench/runs', out.runId, 'run.json'), 'utf8'));
  assert.equal(runJson.status, 'completed'); assert.equal(runJson.outputs.length, 3); assert.equal(runJson.inputs.snapshotSynthetic, true); assert.equal(runJson.inputs.snapshotSha256, report.snapshot.sha256);
  assert.match(fs.readFileSync(path.join(dir, '.sap-workbench/runs', out.runId, 'evidence.jsonl'), 'utf8'), /weekly-report-rendered/);
});

test('weekly-status：无任务上报不判健康；已通过里程碑无证据则红色', (t) => {
  const { dir, model } = makeProject(t);
  const baseMeta = { synthetic: true, source: '合成样例', asOf: '2026-09-05', period: { from: '2026-09-01', to: '2026-09-05' } };
  const empty = { schemaVersion: 1, projectCode: model.code, meta: { ...baseMeta, id: 'W-NO-UPDATES' } };
  let res = run(WEEKLY, ['--project', model.code, '--snapshot', writeJson(path.join(dir, 'inputs/empty.json'), empty)], dir);
  assert.equal(res.status, 0, res.stderr); let out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'amber'); assert.deepEqual(out.resultSummary.reasonCodes, ['HIGH_RISK_OPEN', 'NO_TASK_UPDATES']);
  assert.equal(out.resultSummary.counts.reportedTasks, 0); assert.equal(out.resultSummary.counts.reportedAvgProgress, null); assert.equal(out.resultSummary.gates.passed, 0);
  const emptyHtml = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8'); assert.match(emptyHtml, /未上报/); assert.doesNotMatch(emptyHtml, /MISSING_I18N|undefined/);

  const m1 = model.milestones.find((m) => m.id === 'M-01');
  const conflict = { schemaVersion: 1, projectCode: model.code, meta: { id: 'W-PASSED-NO-EVIDENCE', synthetic: true, source: '合成样例', asOf: '2026-10-01', period: { from: '2026-09-28', to: '2026-10-01' } }, milestones: [{ id: m1.id, status: 'passed', actualDate: addDays(m1.baseDate, 1) }] };
  res = run(WEEKLY, ['--snapshot', writeJson(path.join(dir, 'inputs/conflict.json'), conflict)], dir);
  assert.equal(res.status, 0, res.stderr); out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'red'); assert.ok(out.resultSummary.reasonCodes.includes('PASSED_WITHOUT_GATE')); assert.equal(out.resultSummary.gates.passed, 0);
  assert.match(out.verdict, /红色/);
});

test('weekly-status：输入快照校验与错误码', (t) => {
  const { dir, model } = makeProject(t);
  const { snap } = baseSnapshot(model);
  let res = run(WEEKLY, [], dir); assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'SNAPSHOT_REQUIRED');
  res = run(WEEKLY, ['--snapshot', path.join(dir, 'missing.json')], dir); assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'SNAPSHOT_NOT_FOUND');
  res = run(WEEKLY, ['--project', 'NOPE', '--snapshot', writeJson(path.join(dir, 'inputs/empty.json'), { schemaVersion: 1, meta: { id: 'X-01', synthetic: true, asOf: '2026-09-05', period: { from: '2026-09-01', to: '2026-09-05' } } })], dir);
  assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'MODEL_NOT_FOUND');
  res = run(WEEKLY, ['--project', '../bad', '--snapshot', path.join(dir, 'x.json')], dir); assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'INVALID_PROJECT_CODE');
  const badJson = path.join(dir, 'inputs/bad.json'); fs.writeFileSync(badJson, '{ bad'); res = run(WEEKLY, ['--snapshot', badJson], dir); assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'INVALID_SNAPSHOT_JSON');
  res = run(WEEKLY, ['--snapshot', writeJson(path.join(dir, 'inputs/v2.json'), { schemaVersion: 2 })], dir); assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'UNSUPPORTED_SNAPSHOT_VERSION');

  const mism = structuredClone(snap); mism.meta.id = 'BAD-MISMATCH'; mism.projectCode = 'OTHER-99';
  res = run(WEEKLY, ['--snapshot', writeJson(path.join(dir, 'inputs/mismatch.json'), mism)], dir); assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'PROJECT_MISMATCH');

  const leaf = model.wbs.find((w) => w.parent !== null); const phase = model.wbs.find((w) => w.parent === null); const m1 = model.milestones.find((m) => m.id === 'M-01');
  const cases = [
    ['unknown-task', (s) => { s.tasks.push({ id: 'NO-SUCH-TASK', status: 'done' }); }],
    ['phase-task', (s) => { s.tasks.push({ id: phase.id, status: 'done' }); }],
    ['done-progress', (s) => { s.tasks.push({ id: leaf.id, status: 'done', progress: 50 }); }],
    ['blocked-no-note', (s) => { s.tasks.push({ id: leaf.id, status: 'blocked', progress: 10 }); }],
    ['inprogress-no-progress', (s) => { s.tasks.push({ id: leaf.id, status: 'in_progress' }); }],
    ['unknown-ms', (s) => { s.milestones.push({ id: 'M-99', status: 'passed', actualDate: '2027-01-10' }); }],
    ['passed-no-date', (s) => { s.milestones.push({ id: m1.id, status: 'passed' }); }],
    ['conditional-no-note', (s) => { s.milestones.push({ id: m1.id, status: 'conditional' }); }],
    ['unknown-gate', (s) => { s.gates.push({ milestoneId: 'M-99', checks: [] }); }],
    ['unknown-criterion', (s) => { s.gates.push({ milestoneId: m1.id, checks: [{ criterion: '不存在的标准', status: 'notVerified' }] }); }],
    ['passed-no-evidence', (s) => { s.gates.push({ milestoneId: m1.id, checks: [{ criterion: m1.criteria[0], status: 'passed' }] }); }],
    ['dup-criterion', (s) => { s.gates.push({ milestoneId: m1.id, checks: [{ criterion: m1.criteria[0], status: 'notVerified' }, { criterion: m1.criteria[0], status: 'notVerified' }] }); }],
    ['closed-risk-no-note', (s) => { s.risks.push({ id: 'R-002', status: 'closed' }); }],
    ['decided-no-note', (s) => { s.decisions.push({ id: 'DC-002', status: 'decided', decidedDate: '2027-01-12' }); }],
    ['unknown-kpi', (s) => { s.kpis.push({ id: 'KPI-99', current: '1%' }); }],
    ['asof-before-period', (s) => { s.meta.asOf = '2027-01-10'; }]
  ];
  for (const [name, mutate] of cases) {
    const s = structuredClone(snap); s.meta.id = `BAD-${name}`; const expected = `sap-artifacts/projects/WK-01/weekly/BAD-${name}`;
    if (Array.isArray(s.tasks)) s.tasks = []; if (Array.isArray(s.milestones)) s.milestones = []; if (Array.isArray(s.risks)) s.risks = []; if (Array.isArray(s.decisions)) s.decisions = []; if (Array.isArray(s.kpis)) s.kpis = []; if (Array.isArray(s.gates)) s.gates = [];
    mutate(s);
    const r = run(WEEKLY, ['--snapshot', writeJson(path.join(dir, `inputs/bad-${name}.json`), s)], dir);
    assert.equal(r.status, 1, `${name} 应失败: ${r.stdout}`); assert.equal(failOf(r).error.code, 'INVALID_SNAPSHOT', `${name}: ${r.stderr}`);
    assert.equal(fs.existsSync(path.join(dir, expected)), false, `${name} 不应写出产物`);
  }
});
