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
import { CUTOVER_RULES, TASK_STATUSES, CRITICALITIES, REHEARSAL_STATUSES, APPROVAL_STATUSES } from '../.agents/sap/toolkit/lib/cutover-readiness.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SETUP = path.join(ROOT, '.agents/skills/sap-setup/scripts/sap-setup.mjs');
const CUTOVER = path.join(ROOT, '.agents/skills/cutover-readiness/scripts/cutover-readiness.mjs');
const LANG = JSON.parse(fs.readFileSync(path.join(ROOT, '.agents/sap/authoring/lang/zh-CN/cutoverReadiness.json'), 'utf8'));

function tempDir(t) { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sap-agent-pack-cutover-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); return dir; }
function writeJson(file, value) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(value, null, 2)); return file; }
function run(script, args, cwd) { return spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' }); }
function failOf(res) { return JSON.parse(res.stderr); }
function hash(file) { return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'); }
function runDirs(dir) { const base = path.join(dir, '.sap-workbench/runs'); return fs.existsSync(base) ? fs.readdirSync(base) : []; }

function initProject(t) {
  const dir = tempDir(t);
  const answers = writeJson(path.join(dir, 'inputs/setup.json'), { projectCode: 'CUT-01', projectName: '切换就绪测试项目', modules: ['MM', 'FI'], businessCountries: ['CN'] });
  const res = run(SETUP, ['init', '--answers', answers], dir);
  assert.equal(res.status, 0, res.stderr);
  return dir;
}

function greenSnapshot() {
  return {
    schemaVersion: 1,
    meta: {
      id: 'CUT-2027-01', synthetic: true, capturedAt: '2027-01-18T09:00:00+08:00', source: '合成样例：切换演练周会人工整理',
      system: { sid: 'QAS', client: '100' }, asOf: '2027-01-18', plannedCutoverStart: '2027-02-06', plannedGoLive: '2027-02-08'
    },
    tasks: [
      { id: 'T-01', title: '冻结并备份生产配置', owner: 'Basis', start: '2027-01-20', end: '2027-02-05', status: 'done', criticality: 'critical', dependsOn: [], evidence: '合成样例：备份校验记录 2027-01-15' },
      { id: 'T-02', title: '切换后冒烟验证', owner: '业务负责人', start: '2027-02-08', end: '2027-02-08', status: 'done', criticality: 'high', dependsOn: ['T-01'], evidence: '合成样例：演练验证记录' },
      { id: 'T-03', title: '更新操作手册', owner: 'PMO', status: 'done', criticality: 'low', dependsOn: [], evidence: '合成样例：手册版本 1.0' }
    ],
    rehearsals: [
      { id: 'R-01', name: '端到端切换演练', date: '2027-01-16', status: 'passed', criticality: 'critical' },
      { id: 'R-02', name: '回滚演练', date: '2027-01-16', status: 'passed', criticality: 'high' }
    ],
    rollback: { planReady: true, tested: true, owner: 'Basis', lastTestedAt: '2027-01-16', note: '合成样例：回滚演练通过' },
    goNoGo: { approvals: [
      { role: '业务负责人', name: '示例审批人', status: 'approved', criticality: 'critical' },
      { role: 'IT 负责人', name: '示例审批人', status: 'approved', criticality: 'high' }
    ] }
  };
}

function collectPlaceholders(node, set) {
  if (typeof node === 'string') { for (const m of node.matchAll(/\{(\w+)\}/g)) set.add(m[1]); }
  else if (node && typeof node === 'object') for (const value of Object.values(node)) collectPlaceholders(value, set);
}
const PLACEHOLDERS = new Set();
collectPlaceholders(LANG.cutoverReadiness, PLACEHOLDERS);
const PLACEHOLDER_RE = new RegExp('\\{(?:' + [...PLACEHOLDERS].join('|') + ')\\}');

function assertPaths(out, id) {
  assert.equal(out.htmlPath, 'sap-artifacts/cutover/' + id + '/' + id + '-cutover-readiness-zh-CN.html');
  assert.equal(out.markdownPath, 'sap-artifacts/cutover/' + id + '/' + id + '-cutover-readiness-zh-CN.md');
  assert.equal(out.jsonPath, 'sap-artifacts/cutover/' + id + '/' + id + '-cutover-readiness-zh-CN.json');
}

function readOutputs(dir, out) {
  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  const md = fs.readFileSync(path.join(dir, out.markdownPath), 'utf8');
  const jsonText = fs.readFileSync(path.join(dir, out.jsonPath), 'utf8');
  return { html, md, jsonText, report: JSON.parse(jsonText) };
}

function assertCleanOutputs(dir, out, label) {
  const o = readOutputs(dir, out);
  for (const [name, text] of [['html', o.html], ['md', o.md], ['json', o.jsonText]]) {
    assert.doesNotMatch(text, /MISSING_I18N/, label + ' ' + name + ' 不应包含 MISSING_I18N');
    assert.ok(!text.includes('undefined'), label + ' ' + name + ' 不应包含 undefined');
    assert.doesNotMatch(text, PLACEHOLDER_RE, label + ' ' + name + ' 不应残留未替换占位符');
  }
  return o;
}

test('cutover-readiness：全部通过 → green/ready=true，三格式产物、证据、合成 banner 与 --root', (t) => {
  const dir = initProject(t);
  const sf = writeJson(path.join(dir, 'inputs/cutover.json'), greenSnapshot());
  const beforeSnap = hash(sf);
  const configFile = path.join(dir, '.sap-workbench/project.yaml');
  const beforeConfig = hash(configFile);
  const res = run(CUTOVER, ['--snapshot', 'inputs/cutover.json'], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.ok, true); assert.equal(out.skill, 'cutover-readiness');
  assert.equal(out.reportId, 'CUT-2027-01'); assert.equal(out.snapshotId, 'CUT-2027-01');
  assert.equal(out.ready, true); assert.equal(out.tone, 'green'); assert.equal(out.snapshotSynthetic, true);
  assert.match(out.verdict, /就绪检查通过/); assert.match(out.verdict, /不构成 Go\/No-Go 批准/);
  assertPaths(out, 'CUT-2027-01');
  const rs = out.resultSummary;
  assert.equal(rs.ready, true); assert.equal(rs.tone, 'green');
  assert.deepEqual(rs.reasonCodes, []);
  assert.equal(rs.findings.total, 0); assert.equal(rs.findings.red, 0); assert.equal(rs.findings.amber, 0);
  assert.deepEqual(rs.findings.codes, []); assert.deepEqual(rs.findings.redCodes, []); assert.deepEqual(rs.findings.amberCodes, []);
  assert.equal(rs.counts.tasks.total, 3); assert.equal(rs.counts.tasks.done, 3); assert.equal(rs.counts.tasks.provided, true);
  assert.deepEqual(rs.counts.tasks.byStatus, { done: 3, in_progress: 0, planned: 0, blocked: 0 });
  assert.equal(rs.counts.dependencies.edges, 1); assert.equal(rs.counts.dependencies.unmet, 0);
  assert.equal(rs.counts.rehearsals.total, 2); assert.equal(rs.counts.rehearsals.passed, 2);
  assert.deepEqual(rs.counts.rollback, { provided: true, planReady: true, tested: true, lastTestedAt: '2027-01-16' });
  assert.equal(rs.counts.approvals.total, 2); assert.equal(rs.counts.approvals.approved, 2); assert.equal(rs.counts.approvals.criticalPending, 0);
  assert.deepEqual(rs.dataGaps, { tasks: false, rehearsals: false, rollback: false, approvals: false, nonDoneTasksWithoutEnd: 0, doneTasksWithoutEvidence: 0, rehearsalsWithoutDate: 0, rollbackTestedWithoutDate: false });
  assert.equal(rs.snapshotSynthetic, true); assert.equal(rs.snapshotSha256, beforeSnap);

  const { html, md, report } = assertCleanOutputs(dir, out, 'green');
  assert.equal(report.kind, 'cutover-readiness'); assert.equal(report.id, 'CUT-2027-01'); assert.equal(report.ready, true); assert.equal(report.tone, 'green');
  assert.equal(report.snapshot.sha256, beforeSnap); assert.equal(report.snapshot.synthetic, true); assert.equal(report.snapshot.id, 'CUT-2027-01');
  assert.equal(report.snapshot.asOf, '2027-01-18'); assert.equal(report.snapshot.plannedCutoverStart, '2027-02-06'); assert.equal(report.snapshot.plannedGoLive, '2027-02-08');
  assert.equal(report.sections.map((s) => s.id).join(','), 'findings,tasks,rehearsals,approvals,rollback,dataGaps');
  assert.equal(report.kpis.length, 6); assert.equal(report.kpis[0].value, 'ready=true · 就绪');
  assert.equal(report.sections.find((s) => s.id === 'findings').items.length, 0);
  const taskRows = report.sections.find((s) => s.id === 'tasks').rows;
  assert.equal(taskRows.length, 3); assert.equal(taskRows[0][0].text, 'T-01'); assert.equal(taskRows[0][0].sub, '冻结并备份生产配置');
  assert.equal(taskRows[0][2].badge, '关键'); assert.equal(taskRows[0][3].badge, '已完成'); assert.equal(taskRows[0][6], '合成样例：备份校验记录 2027-01-15');
  assert.equal(taskRows[0][7], '—'); assert.equal(taskRows[2][2].badge, '低');
  const rehearsalRows = report.sections.find((s) => s.id === 'rehearsals').rows; assert.equal(rehearsalRows.length, 2); assert.equal(rehearsalRows[0][0].text, 'R-01'); assert.equal(rehearsalRows[0][3].badge, '通过');
  const approvalRows = report.sections.find((s) => s.id === 'approvals').rows; assert.equal(approvalRows.length, 2); assert.equal(approvalRows[0][0], '业务负责人'); assert.equal(approvalRows[0][3].badge, '已批准');
  const rollbackRows = report.sections.find((s) => s.id === 'rollback').rows; assert.equal(rollbackRows.length, 1); assert.equal(rollbackRows[0][0].badge, '是'); assert.equal(rollbackRows[0][1].badge, '是');
  const gaps = report.sections.find((s) => s.id === 'dataGaps').paragraphs; assert.ok(gaps.some((p) => p.includes('快照 CUT-2027-01'))); assert.ok(gaps.some((p) => p.includes('以上缺口仅表示输入快照未提供或未验证')));
  assert.match(html, /<html lang="zh-CN">/); assert.match(html, /<meta name="viewport"/); assert.match(html, /切换就绪与演练只读检查/);
  assert.match(html, /ready=true/); assert.match(html, /合成样例数据，仅用于功能验证/); assert.match(html, /任务检查表/); assert.match(html, /数据缺口声明/); assert.match(html, /不构成 Go\/No-Go 批准/);
  assert.match(md, /# 切换就绪与演练只读检查/); assert.match(md, /- 结论: 就绪检查通过/); assert.match(md, /ready=true/);
  assert.equal(hash(sf), beforeSnap, '输入快照不得被改写'); assert.equal(hash(configFile), beforeConfig, '项目配置不得被改写');
  const runJson = JSON.parse(fs.readFileSync(path.join(dir, '.sap-workbench/runs', out.runId, 'run.json'), 'utf8'));
  assert.equal(runJson.skill, 'cutover-readiness'); assert.equal(runJson.status, 'completed'); assert.equal(runJson.outputs.length, 3);
  assert.equal(runJson.inputs.snapshotSha256, report.snapshot.sha256); assert.equal(runJson.inputs.snapshotSynthetic, true); assert.equal(runJson.inputs.reportId, 'CUT-2027-01'); assert.equal(runJson.inputs.snapshotId, 'CUT-2027-01');
  assert.ok(runJson.outputs.some((o) => o.path === out.htmlPath)); assert.ok(runJson.outputs.some((o) => o.path === out.jsonPath)); assert.ok(runJson.outputs.some((o) => o.path === out.markdownPath));
  const ev = fs.readFileSync(path.join(dir, '.sap-workbench/runs', out.runId, 'evidence.jsonl'), 'utf8');
  assert.match(ev, /snapshot-read/); assert.match(ev, /cutover-readiness-rendered/); assert.match(ev, /run-finished/); assert.ok(ev.includes(report.snapshot.sha256));

  const res2 = run(CUTOVER, ['--root', dir, '--snapshot', 'inputs/cutover.json'], ROOT);
  assert.equal(res2.status, 0, res2.stderr);
  const out2 = JSON.parse(res2.stdout); assert.equal(out2.ready, true); assert.ok(fs.existsSync(path.join(dir, out2.htmlPath)));
});

test('cutover-readiness：红色阻断矩阵（任务/依赖/演练/回滚/审批/缺证据/缺失数据）', (t) => {
  const dir = initProject(t);
  const cases = [
    ['blocked-critical', ['TASK_BLOCKED', 'DEPENDENCY_INCOMPLETE'], (s) => { s.tasks[0].status = 'blocked'; s.tasks[0].note = '等待变更窗口'; }],
    ['overdue-critical', ['TASK_OVERDUE', 'TASK_NOT_DONE'], (s) => { s.tasks[1].status = 'in_progress'; s.tasks[1].start = '2027-01-01'; s.tasks[1].end = '2027-01-17'; }],
    ['dependency-critical', ['TASK_NOT_DONE', 'DEPENDENCY_INCOMPLETE'], (s) => { s.tasks.push({ id: 'T-04', title: '低重要未完成步骤', owner: '团队', start: '2027-01-18', end: '2027-02-12', status: 'in_progress', criticality: 'low', dependsOn: [] }); s.tasks[0].dependsOn = ['T-04']; }],
    ['rehearsal-failed-high', ['REHEARSAL_FAILED'], (s) => { s.rehearsals[1].status = 'failed'; s.rehearsals[1].issues = '回滚脚本失败'; }],
    ['rollback-not-tested', ['ROLLBACK_NOT_TESTED'], (s) => { s.rollback.tested = false; delete s.rollback.lastTestedAt; }],
    ['approval-pending-critical', ['APPROVAL_PENDING_CRITICAL'], (s) => { s.goNoGo.approvals[0].status = 'pending'; }],
    ['approval-rejected', ['APPROVAL_REJECTED'], (s) => { s.goNoGo.approvals[1].status = 'rejected'; }],
    ['rollback-plan-not-ready', ['ROLLBACK_PLAN_NOT_READY'], (s) => { s.rollback.planReady = false; }],
    ['done-critical-no-evidence', ['TASK_DONE_NO_EVIDENCE'], (s) => { delete s.tasks[0].evidence; }],
    ['approval-pending-default', ['APPROVAL_PENDING_CRITICAL'], (s) => { delete s.goNoGo.approvals[0].criticality; s.goNoGo.approvals[0].status = 'pending'; }],
    ['empty-rehearsals', ['REHEARSALS_NOT_PROVIDED'], (s) => { s.rehearsals = []; }],
    ['missing-all-data', ['TASKS_NOT_PROVIDED', 'REHEARSALS_NOT_PROVIDED', 'ROLLBACK_NOT_PROVIDED', 'APPROVALS_NOT_PROVIDED'], (s) => { delete s.tasks; delete s.rehearsals; delete s.rollback; delete s.goNoGo; }]
  ];
  for (const [name, expectedCodes, mutate] of cases) {
    const snap = greenSnapshot(); snap.meta.id = 'CUT-' + name; mutate(snap);
    const sf = writeJson(path.join(dir, 'inputs/red-' + name + '.json'), snap);
    const before = hash(sf);
    const res = run(CUTOVER, ['--snapshot', sf], dir);
    assert.equal(res.status, 0, name + ': ' + res.stderr);
    const out = JSON.parse(res.stdout);
    assert.equal(out.ready, false, name); assert.equal(out.tone, 'red', name); assert.equal(out.snapshotSynthetic, true, name);
    const f = out.resultSummary.findings;
    assert.deepEqual(f.codes, expectedCodes, name + ' 规则码');
    assert.deepEqual(out.resultSummary.reasonCodes, expectedCodes, name + ' reasonCodes');
    assert.ok(f.red >= 1, name + ' 应有红色发现'); assert.ok(out.verdict.includes('未就绪'), name); assert.ok(out.verdict.includes('阻断'), name);
    assertPaths(out, 'CUT-' + name);
    const o = assertCleanOutputs(dir, out, name);
    assert.equal(o.report.ready, false); assert.equal(o.report.resultSummary.findings.red, f.red); assert.equal(hash(sf), before, name + ' 快照不得被改写');
    if (name === 'missing-all-data') {
      const rs = out.resultSummary;
      assert.deepEqual(rs.dataGaps, { tasks: true, rehearsals: true, rollback: true, approvals: true, nonDoneTasksWithoutEnd: 0, doneTasksWithoutEvidence: 0, rehearsalsWithoutDate: 0, rollbackTestedWithoutDate: false });
      assert.equal(rs.counts.tasks.provided, false); assert.equal(rs.counts.rehearsals.provided, false); assert.equal(rs.counts.rollback.provided, false); assert.equal(rs.counts.approvals.provided, false);
      assert.equal(o.report.kpis[0].value, 'ready=false · 未就绪'); assert.equal(o.report.kpis[1].value, '未提供'); assert.equal(o.report.kpis[2].value, '4');
      assert.equal(o.report.kpis[3].value, '未提供'); assert.equal(o.report.kpis[4].value, '未提供'); assert.equal(o.report.kpis[5].value, '未提供');
      assert.equal(o.report.sections.find((s) => s.id === 'findings').items.length, 4);
      assert.ok(o.report.sections.find((s) => s.id === 'tasks').emptyText.includes('未提供'));
      assert.match(o.html, /未就绪：4 项阻断/);
    }
  }
});

test('cutover-readiness：仅关注项 → amber/ready=false，关键与非关键边界', (t) => {
  const dir = initProject(t);
  const cases = [
    ['low-not-done', ['TASK_NOT_DONE'], (s) => { s.tasks[2].status = 'planned'; s.tasks[2].start = '2027-01-18'; s.tasks[2].end = '2027-02-12'; }],
    ['medium-overdue', ['TASK_OVERDUE', 'TASK_NOT_DONE'], (s) => { s.tasks[2].criticality = 'medium'; s.tasks[2].status = 'in_progress'; s.tasks[2].start = '2027-01-01'; s.tasks[2].end = '2027-01-10'; }],
    ['low-blocked', ['TASK_BLOCKED'], (s) => { s.tasks[2].status = 'blocked'; s.tasks[2].note = '等待外部确认'; }],
    ['low-rehearsal-failed', ['REHEARSAL_FAILED'], (s) => { s.rehearsals[1].criticality = 'low'; s.rehearsals[1].status = 'failed'; s.rehearsals[1].issues = '演练超时'; }],
    ['rehearsals-planned-notrun', ['REHEARSAL_PLANNED', 'REHEARSAL_NOT_RUN'], (s) => { s.rehearsals[0].status = 'planned'; s.rehearsals[1].status = 'notRun'; }],
    ['approval-pending-noncritical', ['APPROVAL_PENDING_NONCRITICAL'], (s) => { s.goNoGo.approvals[1].criticality = 'low'; s.goNoGo.approvals[1].status = 'pending'; }],
    ['dependency-low', ['TASK_NOT_DONE', 'DEPENDENCY_INCOMPLETE'], (s) => { s.tasks.push({ id: 'T-04', title: '低重要前置任务', owner: '团队', start: '2027-01-18', end: '2027-02-12', status: 'planned', criticality: 'low', dependsOn: [] }); s.tasks[2].dependsOn = ['T-04']; }],
    ['done-medium-no-evidence', ['TASK_DONE_NO_EVIDENCE'], (s) => { s.tasks[2].criticality = 'medium'; delete s.tasks[2].evidence; }],
    ['open-issues', ['GONOGO_OPEN_ISSUES'], (s) => { s.goNoGo.openIssues = '合成样例：接口签字尚未完成'; }]
  ];
  let lowNotDone = null;
  for (const [name, expectedCodes, mutate] of cases) {
    const snap = greenSnapshot(); snap.meta.id = 'CUT-' + name; mutate(snap);
    const res = run(CUTOVER, ['--snapshot', writeJson(path.join(dir, 'inputs/amber-' + name + '.json'), snap)], dir);
    assert.equal(res.status, 0, name + ': ' + res.stderr);
    const out = JSON.parse(res.stdout);
    assert.equal(out.ready, false, name); assert.equal(out.tone, 'amber', name); assert.equal(out.snapshotSynthetic, true, name);
    const f = out.resultSummary.findings;
    assert.deepEqual(f.codes, expectedCodes, name + ' 规则码'); assert.deepEqual(out.resultSummary.reasonCodes, expectedCodes, name + ' reasonCodes');
    assert.equal(f.red, 0, name + ' 不应有红色发现'); assert.deepEqual(f.redCodes, [], name); assert.ok(f.amber > 0, name);
    assert.ok(out.verdict.includes('未就绪'), name); assert.ok(out.verdict.includes('关注'), name);
    assertPaths(out, 'CUT-' + name);
    const o = assertCleanOutputs(dir, out, name);
    assert.equal(o.report.ready, false, name);
    if (name === 'low-not-done') lowNotDone = o;
    if (name === 'approval-pending-noncritical') { assert.equal(out.resultSummary.counts.approvals.pending, 1); assert.equal(out.resultSummary.counts.approvals.criticalPending, 0); }
  }
  assert.ok(lowNotDone, '应捕获 low-not-done 输出');
  const report = lowNotDone.report;
  const findings = report.sections.find((s) => s.id === 'findings'); assert.equal(findings.items.length, 1);
  const item = findings.items[0];
  assert.equal(item.ruleCode, 'TASK_NOT_DONE'); assert.equal(item.tone, 'amber'); assert.equal(item.badge, '关注'); assert.ok(item.title.includes('TASK_NOT_DONE'));
  assert.ok(item.body.includes('planned')); assert.ok(item.bullets[0].includes('T-03')); assert.ok(item.bullets[0].includes('计划中')); assert.ok(item.bullets[0].includes('低'));
  assert.equal(item.meta[0].value, 'TASK_NOT_DONE'); assert.equal(item.meta[1].value, '关注'); assert.equal(item.meta[2].value, '1');
  const row = report.sections.find((s) => s.id === 'tasks').rows.find((r) => r[0].text === 'T-03');
  assert.ok(row); assert.equal(row[3].badge, '计划中'); assert.equal(row[7], 'TASK_NOT_DONE');
  assert.equal(report.kpis[0].value, 'ready=false · 未就绪'); assert.equal(report.kpis[2].value, '0');
  assert.equal(report.resultSummary.findings.byCode.TASK_NOT_DONE.level, 'amber');
  assert.match(lowNotDone.html, /未就绪：无阻断，1 项关注/);
});

test('cutover-readiness：参数、初始化与快照校验错误码，失败不写产物/证据', (t) => {
  const empty = tempDir(t);
  let res = run(CUTOVER, ['--snapshot', 'inputs/cutover.json'], empty);
  assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'NOT_INITIALIZED');
  assert.equal(fs.existsSync(path.join(empty, 'sap-artifacts/cutover')), false);
  const dir = initProject(t);
  const baselineRuns = runDirs(dir).length;
  const cutoverDir = path.join(dir, 'sap-artifacts/cutover');
  const validSnap = greenSnapshot(); validSnap.meta.id = 'VALID-BASE';
  const validFile = writeJson(path.join(dir, 'inputs/valid-base.json'), validSnap);
  const argCases = [
    [[], 'SNAPSHOT_REQUIRED'],
    [['--snapshot'], 'INVALID_ARGUMENTS'],
    [['--snapshot', 'inputs/nope.json'], 'SNAPSHOT_NOT_FOUND'],
    [['--snapshot', validFile, '--unknown', 'x'], 'INVALID_ARGUMENTS'],
    [['--snapshot', validFile, 'extra'], 'INVALID_ARGUMENTS'],
    [['--snapshot', validFile, '--id', '../escape'], 'INVALID_ID'],
    [['--snapshot', validFile, '--id', 'a/b'], 'INVALID_ID'],
    [['--snapshot', validFile, '--id', ''], 'INVALID_ID']
  ];
  for (const [args, expected] of argCases) {
    res = run(CUTOVER, args, dir);
    assert.equal(res.status, 1, args.join(' ') + ': ' + res.stdout);
    const err = failOf(res); assert.equal(err.ok, false); assert.equal(err.error.code, expected, args.join(' ') + ': ' + res.stderr); assert.ok(err.error.message.length > 0);
    assert.equal(fs.existsSync(cutoverDir), false, '失败不应写产物: ' + args.join(' '));
    assert.equal(runDirs(dir).length, baselineRuns, '失败不应创建运行目录: ' + args.join(' '));
  }
  const badJson = path.join(dir, 'inputs/bad-json.json'); fs.writeFileSync(badJson, '{ bad');
  res = run(CUTOVER, ['--snapshot', badJson], dir); assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'INVALID_SNAPSHOT_JSON');
  const writeBad = (name, value) => writeJson(path.join(dir, 'inputs/bad-' + name + '.json'), value);
  res = run(CUTOVER, ['--snapshot', writeBad('top-array', [])], dir); assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'INVALID_SNAPSHOT');
  res = run(CUTOVER, ['--snapshot', writeBad('v2', { schemaVersion: 2 })], dir); assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'UNSUPPORTED_SNAPSHOT_VERSION');
  const cases = [
    ['missing-meta', 'INVALID_SNAPSHOT_META', (s) => { delete s.meta; }],
    ['synthetic-string', 'INVALID_SNAPSHOT_META', (s) => { s.meta.synthetic = 'true'; }],
    ['synthetic-missing', 'INVALID_SNAPSHOT_META', (s) => { delete s.meta.synthetic; }],
    ['id-traversal', 'INVALID_SNAPSHOT_META', (s) => { s.meta.id = '../escape'; }],
    ['id-number', 'INVALID_SNAPSHOT_META', (s) => { s.meta.id = 123; }],
    ['captured-missing', 'INVALID_SNAPSHOT_META', (s) => { delete s.meta.capturedAt; }],
    ['source-empty', 'INVALID_SNAPSHOT_META', (s) => { s.meta.source = '   '; }],
    ['asof-invalid', 'INVALID_SNAPSHOT_META', (s) => { s.meta.asOf = '2027-02-30'; }],
    ['plan-order', 'INVALID_SNAPSHOT_META', (s) => { s.meta.plannedCutoverStart = '2027-02-09'; }],
    ['plan-date-invalid', 'INVALID_SNAPSHOT_META', (s) => { s.meta.plannedGoLive = '2027-13-01'; }],
    ['system-array', 'INVALID_SNAPSHOT_META', (s) => { s.meta.system = ['QAS']; }],
    ['unknown-dep', 'INVALID_SNAPSHOT', (s) => { s.tasks[2].dependsOn = ['T-404']; }],
    ['self-dep', 'INVALID_SNAPSHOT', (s) => { s.tasks[2].dependsOn = ['T-03']; }],
    ['cycle-dep', 'INVALID_SNAPSHOT', (s) => { s.tasks[0].dependsOn = ['T-02']; }],
    ['duplicate-dep', 'INVALID_SNAPSHOT', (s) => { s.tasks[2].dependsOn = ['T-01', 'T-01']; }],
    ['duplicate-task-id', 'INVALID_SNAPSHOT', (s) => { s.tasks.push(structuredClone(s.tasks[2])); }],
    ['duplicate-rehearsal-id', 'INVALID_SNAPSHOT', (s) => { s.rehearsals.push(structuredClone(s.rehearsals[0])); }],
    ['task-status', 'INVALID_SNAPSHOT', (s) => { s.tasks[0].status = 'cancelled'; }],
    ['task-criticality', 'INVALID_SNAPSHOT', (s) => { s.tasks[0].criticality = 'urgent'; }],
    ['rehearsal-status', 'INVALID_SNAPSHOT', (s) => { s.rehearsals[0].status = 'skipped'; }],
    ['approval-status', 'INVALID_SNAPSHOT', (s) => { s.goNoGo.approvals[0].status = 'maybe'; }],
    ['task-bad-date', 'INVALID_SNAPSHOT', (s) => { s.tasks[0].end = '2027-02-30'; }],
    ['task-date-order', 'INVALID_SNAPSHOT', (s) => { s.tasks[0].start = '2027-02-06'; }],
    ['blocked-no-note', 'INVALID_SNAPSHOT', (s) => { s.tasks[0].status = 'blocked'; delete s.tasks[0].note; }],
    ['passed-rehearsal-future', 'INVALID_SNAPSHOT', (s) => { s.rehearsals[0].date = '2027-01-19'; }],
    ['rollback-untested-with-date', 'INVALID_SNAPSHOT', (s) => { s.rollback.tested = false; }],
    ['rollback-last-test-future', 'INVALID_SNAPSHOT', (s) => { s.rollback.lastTestedAt = '2027-01-19'; }],
    ['rollback-missing-planready', 'INVALID_SNAPSHOT', (s) => { delete s.rollback.planReady; }],
    ['rollback-planready-string', 'INVALID_SNAPSHOT', (s) => { s.rollback.planReady = 'yes'; }],
    ['approvals-not-array', 'INVALID_SNAPSHOT', (s) => { s.goNoGo.approvals = {}; }],
    ['approval-missing-role', 'INVALID_SNAPSHOT', (s) => { delete s.goNoGo.approvals[0].role; }],
    ['open-issues-empty', 'INVALID_SNAPSHOT', (s) => { s.goNoGo.openIssues = '   '; }],
    ['tasks-not-array', 'INVALID_SNAPSHOT', (s) => { s.tasks = {}; }],
    ['depends-on-not-array', 'INVALID_SNAPSHOT', (s) => { s.tasks[2].dependsOn = 'T-01'; }],
    ['task-id-traversal', 'INVALID_SNAPSHOT', (s) => { s.tasks[2].id = '../x'; }],
    ['rehearsal-criticality', 'INVALID_SNAPSHOT', (s) => { s.rehearsals[0].criticality = 'urgent'; }],
    ['approval-criticality', 'INVALID_SNAPSHOT', (s) => { s.goNoGo.approvals[0].criticality = 'urgent'; }],
    ['rehearsal-name-missing', 'INVALID_SNAPSHOT', (s) => { delete s.rehearsals[0].name; }]
  ];
  for (const [name, expected, mutate] of cases) {
    const snap = greenSnapshot(); snap.meta.id = 'BAD-' + name; mutate(snap);
    res = run(CUTOVER, ['--snapshot', writeBad(name, snap)], dir);
    assert.equal(res.status, 1, name + ': ' + res.stdout + res.stderr);
    const err = failOf(res); assert.equal(err.ok, false, name); assert.equal(err.error.code, expected, name + ': ' + res.stderr); assert.ok(err.error.message.length > 0, name);
    assert.equal(fs.existsSync(cutoverDir), false, name + ' 不应写产物');
    assert.equal(runDirs(dir).length, baselineRuns, name + ' 不应创建运行目录');
  }
});

test('cutover-readiness：XSS 转义、--id 覆盖、非合成无 banner、输入不变', (t) => {
  const dir = initProject(t);
  const snap = greenSnapshot();
  snap.meta.id = 'CUT-XSS-01'; snap.meta.synthetic = false;
  snap.meta.source = '人工整理 <script>alert("src")</script>';
  const payload = '<script>alert("x")</script><img src=x onerror=alert(1)>';
  snap.tasks[0].title = payload + ' 备份'; snap.tasks[0].owner = 'Basis <b>owner</b>'; snap.tasks[0].evidence = payload + ' 校验记录'; snap.tasks[0].note = 'note & "quoted"';
  snap.tasks[1].title = '冒烟 <svg onload=alert(2)>';
  snap.rehearsals[0].name = payload; snap.rehearsals[1].issues = '无 <script>alert("r")</script>';
  snap.rollback.note = payload; snap.rollback.owner = 'Basis <i>owner</i>';
  snap.goNoGo.approvals[0].role = '业务<负责人>'; snap.goNoGo.approvals[0].name = '<script>alert("name")</script>'; snap.goNoGo.approvals[1].note = '审批 <img src=x onerror=alert(3)>';
  const sf = writeJson(path.join(dir, 'inputs/xss.json'), snap);
  const before = hash(sf);
  const res = run(CUTOVER, ['--snapshot', 'inputs/xss.json', '--id', 'Report-XSS-01'], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.ok, true); assert.equal(out.reportId, 'Report-XSS-01'); assert.equal(out.snapshotId, 'CUT-XSS-01'); assert.equal(out.ready, true); assert.equal(out.tone, 'green'); assert.equal(out.snapshotSynthetic, false);
  assertPaths(out, 'Report-XSS-01');
  const { html, md, report } = assertCleanOutputs(dir, out, 'xss');
  assert.equal(report.id, 'Report-XSS-01'); assert.equal(report.snapshot.id, 'CUT-XSS-01'); assert.equal(report.snapshot.synthetic, false); assert.equal(report.snapshot.sha256, before);
  for (const raw of ['<script>alert("x")</script>', '<img src=x onerror=alert(1)>', '<svg onload=alert(2)>', '<script>alert("name")</script>', '<script>alert("src")</script>', '<b>owner</b>', '<i>owner</i>']) assert.ok(!html.includes(raw), 'HTML 不应含未转义片段: ' + raw);
  assert.ok(html.includes('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;')); assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(html.includes('&lt;svg onload=alert(2)&gt;')); assert.ok(html.includes('&lt;script&gt;alert(&quot;name&quot;)&lt;/script&gt;'));
  assert.ok(html.includes('&lt;script&gt;alert(&quot;src&quot;)&lt;/script&gt;')); assert.ok(html.includes('Basis &lt;b&gt;owner&lt;/b&gt;')); assert.ok(html.includes('业务&lt;负责人&gt;'));
  assert.doesNotMatch(html, /合成样例数据，仅用于功能验证/); assert.doesNotMatch(md, /合成样例数据，仅用于功能验证/);
  assert.equal(report.resultSummary.snapshotSynthetic, false);
  assert.equal(hash(sf), before, '输入快照不得被改写');
  const runJson = JSON.parse(fs.readFileSync(path.join(dir, '.sap-workbench/runs', out.runId, 'run.json'), 'utf8'));
  assert.equal(runJson.inputs.reportId, 'Report-XSS-01'); assert.equal(runJson.inputs.snapshotId, 'CUT-XSS-01'); assert.equal(runJson.inputs.snapshotSynthetic, false);
  assert.equal(runJson.inputs.snapshotSha256, before);
});

test('cutover-readiness：中文语言键完整、规则码与枚举均有文案、技能清单契约', () => {
  const t = createTranslator('zh-CN');
  assert.equal(t.raw('cutoverReadiness.reportTitle'), '切换就绪与演练只读检查');
  const leaves = [];
  const walk = (node, prefix) => { for (const [key, value] of Object.entries(node)) { const full = prefix + '.' + key; if (typeof value === 'string') leaves.push(full); else if (value && typeof value === 'object') walk(value, full); } };
  walk(LANG.cutoverReadiness, 'cutoverReadiness');
  assert.ok(leaves.length > 140, '语言键数量应足够: ' + leaves.length);
  for (const key of leaves) assert.equal(t.has(key), true, '语言键未加载: ' + key);
  for (const rel of ['.agents/sap/toolkit/lib/cutover-readiness.mjs', '.agents/sap/toolkit/lib/cutover-readiness-cli.mjs']) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    for (const m of src.matchAll(/\bt\('([^']+)'/g)) assert.equal(t.has(m[1]), true, rel + ' 缺少语言键: ' + m[1]);
  }
  for (const code of CUTOVER_RULES) { assert.equal(t.has('cutoverReadiness.rules.' + code + '.title'), true, code); assert.equal(t.has('cutoverReadiness.rules.' + code + '.detail'), true, code); }
  for (const status of TASK_STATUSES) assert.equal(t.has('cutoverReadiness.taskStatus.' + status), true, status);
  for (const value of CRITICALITIES) assert.equal(t.has('cutoverReadiness.criticality.' + value), true, value);
  for (const status of REHEARSAL_STATUSES) assert.equal(t.has('cutoverReadiness.rehearsalStatus.' + status), true, status);
  for (const status of APPROVAL_STATUSES) assert.equal(t.has('cutoverReadiness.approvalStatus.' + status), true, status);
  for (const key of ['taskBlocked', 'taskOverdue', 'taskNotDone', 'taskDoneNoEvidence', 'dependencyIncomplete', 'tasksNotProvided', 'rehearsalFailed', 'rehearsalPlanned', 'rehearsalNotRun', 'rehearsalsNotProvided', 'rollbackNotProvided', 'rollbackPlanNotReady', 'rollbackNotTested', 'approvalsNotProvided', 'approvalRejected', 'approvalPendingCritical', 'approvalPendingNoncritical', 'openIssues']) assert.equal(t.has('cutoverReadiness.evidence.' + key), true, key);
  for (const key of ['notProvided', 'readyTested', 'planNotReady', 'notTested', 'planNotReadyNotTested']) assert.equal(t.has('cutoverReadiness.rollbackStates.' + key), true, key);
  for (const key of ['true', 'false']) { assert.equal(t.has('cutoverReadiness.readyValue.' + key), true); assert.equal(t.has('cutoverReadiness.boolean.' + key), true); }
  for (const key of ['red', 'amber', 'green']) assert.equal(t.has('cutoverReadiness.verdict.' + key), true);
  for (const key of ['red', 'amber']) assert.equal(t.has('cutoverReadiness.levels.' + key), true);

  const manifest = parseYaml(fs.readFileSync(path.join(ROOT, '.agents/skills/cutover-readiness/skill.yaml'), 'utf8'));
  assert.equal(manifest.name, 'cutover-readiness'); assert.equal(manifest.version, '0.5.0');
  assert.deepEqual(manifest.dependsOn, ['sap-setup']); assert.deepEqual(manifest.capabilities, { required: [], optional: [] });
  assert.ok(manifest.produces.includes('cutover-readiness-report-html')); assert.ok(manifest.produces.includes('cutover-readiness-report-json')); assert.ok(manifest.produces.includes('cutover-readiness-report-markdown'));
  assert.ok(manifest.artifacts[0].includes('sap-artifacts/cutover/<id>/<id>-cutover-readiness-zh-CN.html'));
  for (const field of ['name', 'version', 'stage', 'summary', 'description', 'capabilities', 'hostRequirements', 'dependsOn', 'snapshotSchema', 'produces', 'artifacts', 'commands', 'notIncluded', 'references']) assert.ok(field in manifest, 'skill.yaml 缺少字段: ' + field);
  const skillText = fs.readFileSync(path.join(ROOT, '.agents/skills/cutover-readiness/SKILL.md'), 'utf8');
  const m = skillText.match(/^---\n([\s\S]*?)\n---\n/); assert.ok(m, 'SKILL.md 缺少 frontmatter');
  const fm = parseYaml(m[1]); assert.deepEqual(Object.keys(fm).sort(), ['description', 'name']); assert.equal(fm.name, 'cutover-readiness');
  assert.ok(fm.description.length > 100 && fm.description.length <= 1024); assert.ok(skillText.split('\n').length <= 500);
  assert.match(skillText, /AGENT\.md/); assert.match(skillText, /schemaVersion/); assert.match(skillText, /TASKS_NOT_PROVIDED/); assert.match(skillText, /--snapshot/);
  assert.doesNotMatch(skillText, /mcp__[a-z]/i);
  for (const code of CUTOVER_RULES) assert.ok(skillText.includes(code), 'SKILL.md 应记录规则码: ' + code);
});
