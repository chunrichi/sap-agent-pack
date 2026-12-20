import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createTranslator } from '../.agents/sap/toolkit/lib/i18n.mjs';
import { evaluateProjectActuals, leafTimeProgress, plannedFractionAt, progressTone } from '../.agents/sap/toolkit/lib/project-actuals.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SETUP = path.join(ROOT, '.agents/skills/sap-setup/scripts/sap-setup.mjs');
const PROJECT = path.join(ROOT, '.agents/skills/project-dashboard/scripts/project.mjs');
const ACTUALS = path.join(ROOT, '.agents/skills/project-actuals/scripts/project-actuals.mjs');
const AS_OF = '2027-01-18';

function tempDir(t) { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sap-agent-pack-pa-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); return dir; }
function writeJson(file, value) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(value, null, 2)); return file; }
function run(script, args, cwd) { return spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' }); }
function failOf(res) { return JSON.parse(res.stderr); }
function addDays(dateStr, n) { const d = new Date(`${dateStr}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function diffDays(from, to) { return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000); }
function hash(file) { return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'); }
function listRuns(dir) { const base = path.join(dir, '.sap-workbench/runs'); return fs.existsSync(base) ? fs.readdirSync(base).sort() : []; }
function isLeaf(w) { return w.parent !== null && w.parent !== undefined; }

// 与 SKILL.md 相同的文档化公式，用于独立验证报告数字（不复用 lib 实现）。
function planPct(leaf, asOf) {
  const s = Date.parse(`${leaf.start}T00:00:00Z`); const e = Date.parse(`${leaf.end}T00:00:00Z`); const d = Date.parse(`${asOf}T00:00:00Z`);
  if (d <= s) return 0; if (d >= e) return 100; return Math.round(((d - s) / (e - s)) * 100);
}
function expectedMetrics(leaves, asOf) {
  const planned = Math.round(leaves.reduce((n, l) => n + planPct(l, asOf), 0) / leaves.length);
  const reported = leaves.filter((l) => l.reported);
  const actual = reported.length ? Math.round(reported.reduce((n, l) => n + l.progress, 0) / reported.length) : null;
  const gapPp = actual === null ? null : actual - planned;
  const tone = actual === null ? 'gray' : gapPp >= -5 ? 'green' : gapPp >= -15 ? 'amber' : 'red';
  return { planned, actual, gapPp, tone, reported: reported.length, total: leaves.length };
}

function makeProject(t) {
  const dir = tempDir(t);
  const setup = writeJson(path.join(dir, 'inputs/setup.json'), { projectCode: 'PA-01', projectName: '实际进度测试项目', modules: ['MM', 'FI'], businessCountries: ['CN'] });
  assert.equal(run(SETUP, ['init', '--answers', setup], dir).status, 0);
  const probe = writeJson(path.join(dir, 'inputs/probe.json'), { host: 'test-host', toolsInspected: true, summary: '无实时 SAP', capabilities: {} });
  assert.equal(run(SETUP, ['record', '--input', probe], dir).status, 0);
  const answers = writeJson(path.join(dir, 'inputs/project.json'), {
    code: 'PA-01', name: '实际进度测试项目（示例）', type: 'implementation', system: 'SAP S/4HANA 2023（合成）', startDate: '2026-09-01', goLiveDate: '2027-03-31',
    team: [ { name: '王敏', role: 'pm' }, { name: '李倩', role: 'pmo' }, { name: '张伟', role: 'lead' }, { name: '陈晨', role: 'module', module: 'MM' }, { name: '孙悦', role: 'module', module: 'FI' }, { name: '吴涛', role: 'dev' }, { name: '郑凯', role: 'basis' }, { name: '何静', role: 'security' }, { name: '马莉', role: 'data' }, { name: '林可', role: 'test' }, { name: '徐芳', role: 'ocm' } ],
    wricef: [{ kind: 'R', title: '采购跟踪报表', module: 'MM', owner: '吴涛' }],
    risks: [ { text: '接口排期未确认', impact: 'H', owner: '张伟', due: '2027-01-10' } ],
    decisions: [ { text: '是否启用 EWM', owner: '王敏', due: '2027-01-10' } ],
    kpis: [ { label: 'Fit-Gap 关闭率', target: '100%', current: '0%' }, { label: '关键用户参与率', target: '100%', current: '0%' } ]
  });
  const init = run(PROJECT, ['init', '--answers', answers, '--as-of', '2026-09-01'], dir);
  assert.equal(init.status, 0, init.stderr);
  const modelPath = path.join(dir, JSON.parse(init.stdout).modelPath);
  const dashboardPath = path.join(dir, JSON.parse(init.stdout).dashboardPath);
  return { dir, model: JSON.parse(fs.readFileSync(modelPath, 'utf8')), modelPath, dashboardPath };
}

function baseSnapshot(model) {
  const leaves = model.wbs.filter(isLeaf);
  const byId = new Map(leaves.map((l) => [l.id, l]));
  const p1 = byId.get('P-01-01'); const p2 = byId.get('P-02-01');
  const p3 = byId.get('P-04-01'); const p4 = byId.get('P-04-02'); const p5 = byId.get('P-05-01'); const p6 = byId.get('P-05-02');
  assert.ok(p1 && p2 && p3 && p4 && p5 && p6, '夹具模型需包含预期的叶子任务');
  assert.ok(p1.end < AS_OF && p2.end < AS_OF, 'P-01-01 / P-02-01 计划应已到期');
  assert.ok(p3.end >= AS_OF && p4.end >= AS_OF && p5.end >= AS_OF && p6.end >= AS_OF, 'P-04/05 任务计划应在评估日之后');
  const m1 = model.milestones.find((m) => m.id === 'M-01'); const m2 = model.milestones.find((m) => m.id === 'M-02'); const m3 = model.milestones.find((m) => m.id === 'M-03');
  assert.ok(m1 && m2 && m3 && m1.baseDate < AS_OF && m2.baseDate < AS_OF && m3.baseDate < AS_OF, '夹具里程碑 M-01..M-03 应在评估日前');
  const snap = {
    schemaVersion: 1, projectCode: model.code,
    meta: { id: 'A-2027-01', synthetic: true, capturedAt: '2027-01-18T09:00:00+08:00', source: '合成样例：项目周会人工上报', system: { sid: 'QAS', client: '100' }, asOf: AS_OF, period: { from: '2027-01-12', to: '2027-01-18' } },
    tasks: [
      { id: p1.id, status: 'done', note: '合成样例：按期完成' },
      { id: p2.id, status: 'in_progress', progress: 45, note: '尚未完成且计划已到期' },
      { id: p3.id, status: 'blocked', progress: 20, forecastEnd: addDays(p3.end, 5), note: '等待接口联调环境' },
      { id: p4.id, status: 'at_risk', progress: 30, forecastEnd: addDays(p4.end, 7), note: '关键用户时间未确认' },
      { id: p5.id, status: 'in_progress', progress: 60 },
      { id: p6.id, status: 'planned' }
    ],
    milestones: [
      { id: m1.id, status: 'passed', actualDate: addDays(m1.baseDate, 2), note: '合成样例：延期 2 天通过' },
      { id: m2.id, status: 'conditional', forecastDate: addDays(m2.baseDate, 6), note: '合成样例：蓝图评审待补签' },
      { id: m3.id, status: 'failed', note: '合成样例：开发退出评审未通过' }
    ],
    kpis: [ { id: 'KPI-001', current: '35%', note: '周会人工填报' } ]
  };
  return { snap, leaves, byId, p1, p2, p3, p4, p5, p6, m1, m2, m3 };
}

function assertCleanHtml(html) {
  assert.doesNotMatch(html, /MISSING_I18N|undefined/);
  assert.doesNotMatch(html, /\{(?:red|amber|count|days|asOf|reported|total|planned|actual|gap|schedule|project|code|snapshot|period|source|capturedAt|items|kpiReported|kpiTotal|from|to|id|label)\}/);
  assert.doesNotMatch(html, /<(?:script|link|iframe)[^>]+(?:src|href)=/i);
  assert.ok(!/https?:\/\//.test(html));
  assert.match(html, /<html lang="zh-CN">/);
  assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1">/);
  assert.match(html, /@media\(max-width:620px\)/);
  assert.match(html, /<style>/);
}

test('project-actuals：基线/实际融合看板、未上报语义、延迟颜色与摘要、哈希不变与证据', (t) => {
  const { dir, model, modelPath, dashboardPath } = makeProject(t);
  const { snap, leaves, p2, p3 } = baseSnapshot(model);
  const snapPath = writeJson(path.join(dir, 'inputs/actuals.json'), snap);
  const before = { model: hash(modelPath), dashboard: hash(dashboardPath), snapshot: hash(snapPath) };
  const res = run(ACTUALS, ['--project', 'PA-01', '--snapshot', snapPath], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.ok, true); assert.equal(out.skill, 'project-actuals'); assert.equal(out.reportId, 'A-2027-01'); assert.equal(out.projectCode, 'PA-01');
  assert.equal(out.snapshotSynthetic, true); assert.equal(out.tone, 'red'); assert.match(out.verdict, /红色关注/); assert.doesNotMatch(out.verdict, /\{[a-z]+\}/i);
  assert.equal(out.htmlPath, 'sap-artifacts/projects/PA-01/actuals/A-2027-01/PA-01-actuals-A-2027-01-zh-CN.html');
  assert.ok(fs.existsSync(path.join(dir, out.markdownPath))); assert.ok(fs.existsSync(path.join(dir, out.jsonPath)));

  const rs = out.resultSummary;
  const expectedPlanned = Math.round(leaves.reduce((n, l) => n + planPct(l, AS_OF), 0) / leaves.length);
  const expectedActual = Math.round((100 + 45 + 20 + 30 + 60 + 0) / 6);
  assert.equal(leaves.length, 29);
  assert.equal(rs.leafTasks, 29); assert.equal(rs.reportedTasks, 6); assert.equal(rs.unreportedTasks, 23);
  assert.equal(expectedPlanned, 63); assert.equal(expectedActual, 43);
  assert.equal(rs.plannedProgress, 63); assert.equal(rs.actualProgress, 43); assert.equal(rs.gapPp, -20);
  assert.equal(rs.scheduleStatus, 'behind'); assert.equal(rs.delayDays, 52); assert.equal(rs.aheadDays, 0); assert.equal(rs.equivalentPlanDate, '2026-11-27');
  assert.equal(rs.overallTone, 'red');
  assert.deepEqual(rs.statusCounts, { planned: 1, in_progress: 2, done: 1, blocked: 1, at_risk: 1, notReported: 23 });
  assert.equal(rs.attentionTasks, 19); assert.equal(rs.overdueTasks, 1); assert.equal(rs.unreportedPastDue, 16);
  assert.equal(rs.delayedForecastTasks, 2); assert.equal(rs.blockedTasks, 1); assert.equal(rs.atRiskTasks, 1); assert.equal(rs.behindPlanTasks, 2);
  assert.equal(rs.milestones.total, 7); assert.equal(rs.milestones.reported, 3); assert.equal(rs.milestones.passed, 1); assert.equal(rs.milestones.conditional, 1); assert.equal(rs.milestones.failed, 1); assert.equal(rs.milestones.planned, 4); assert.equal(rs.milestones.overdue, 2); assert.equal(rs.milestones.delayed, 2); assert.equal(rs.milestones.unreported, 4);
  assert.deepEqual(rs.kpis, { total: 2, reported: 1, baselineOnly: 1 });
  assert.deepEqual(rs.reasonCodes, ['MILESTONE_FAILED', 'MILESTONE_DELAYED', 'MILESTONE_OVERDUE', 'TASK_BLOCKED', 'TASK_AT_RISK', 'TASK_OVERDUE', 'TASK_UNREPORTED_PAST_DUE', 'TASK_FORECAST_DELAYED', 'TASK_PROGRESS_BEHIND', 'SCHEDULE_BEHIND']);
  assert.equal(rs.redReasons, 1); assert.equal(rs.amberReasons, 9);
  assert.equal(rs.snapshotSha256, hash(snapPath)); assert.equal(rs.baselineSha256, hash(modelPath));

  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.kind, 'project-actuals'); assert.equal(report.id, 'A-2027-01'); assert.equal(report.language, 'zh-CN');
  assert.equal(report.snapshot.sha256, hash(snapPath)); assert.equal(report.snapshot.id, 'A-2027-01'); assert.equal(report.baseline.sha256, hash(modelPath));
  assert.equal(report.schemaVersion, 1); assert.ok(report.generatedAt);
  assert.equal(report.resultSummary.tone, 'red');

  const section = (id) => report.sections.find((s) => s.id === id);
  const overall = section('overall'); assert.equal(overall.kind, 'bars');
  assert.equal(overall.rows.length, 1);
  assert.equal(overall.rows[0].planned, expectedPlanned); assert.equal(overall.rows[0].actual, expectedActual);
  assert.equal(overall.rows[0].gapPp, -20); assert.equal(overall.rows[0].tone, 'red'); assert.equal(overall.rows[0].badge, '明显落后');
  assert.equal(overall.rows[0].gapLabel, '落后基线 20 个百分点');
  assert.equal(overall.notes.length, 4);
  const workstreams = section('workstreams'); assert.equal(workstreams.kind, 'bars'); assert.ok(workstreams.rows.length > 0);
  for (const ws of model.workstreams) {
    const scoped = leaves.filter((l) => l.workstream === ws.code).map((l) => { const u = snap.tasks.find((x) => x.id === l.id); return u ? { ...l, reported: true, progress: u.status === 'done' ? 100 : u.status === 'planned' ? 0 : u.progress } : { ...l, reported: false }; });
    const row = workstreams.rows.find((r) => r.id === ws.code);
    if (!scoped.length) { assert.equal(row, undefined); continue; }
    const exp = expectedMetrics(scoped, AS_OF);
    assert.ok(row, `缺少工作流 ${ws.code}`);
    assert.equal(row.planned, exp.planned, `${ws.code} planned`); assert.equal(row.actual, exp.actual, `${ws.code} actual`);
    assert.equal(row.gapPp, exp.gapPp, `${ws.code} gap`); assert.equal(row.tone, exp.tone, `${ws.code} tone`);
    assert.equal(row.reported, exp.reported); assert.equal(row.total, exp.total);
  }
  const phases = section('phases'); assert.equal(phases.kind, 'bars'); assert.equal(phases.rows.length, model.wbs.filter((w) => !isLeaf(w)).length);
  for (const phase of model.wbs.filter((w) => !isLeaf(w))) {
    const scoped = leaves.filter((l) => l.parent === phase.id).map((l) => { const u = snap.tasks.find((x) => x.id === l.id); return u ? { ...l, reported: true, progress: u.status === 'done' ? 100 : u.status === 'planned' ? 0 : u.progress } : { ...l, reported: false }; });
    const row = phases.rows.find((r) => r.id === phase.id); const exp = expectedMetrics(scoped, AS_OF);
    assert.ok(row, `缺少阶段 ${phase.id}`); assert.equal(row.planned, exp.planned); assert.equal(row.actual, exp.actual); assert.equal(row.tone, exp.tone);
  }

  const distribution = section('distribution').rows;
  assert.deepEqual(distribution.map((r) => r[0].badge), ['已完成', '进行中', '受阻', '有风险', '未开始', '未上报']);
  assert.deepEqual(distribution.map((r) => r[1]), ['1', '2', '1', '1', '1', '23']);
  assert.equal(distribution[5][2], '79%'); assert.match(distribution[5][3], /不计入平均完成度/);

  const milestones = section('milestones').rows; assert.equal(milestones.length, 7);
  const m1row = milestones.find((r) => r[0].text.startsWith('M-01'));
  assert.equal(m1row[2], '2026-09-17'); assert.equal(m1row[3], '实际 2026-09-19'); assert.equal(m1row[4].badge, '已通过'); assert.equal(m1row[4].tone, 'green'); assert.equal(m1row[4].sub, '本期已上报');
  assert.equal(m1row[5].badge, '实际延后 2 天'); assert.equal(m1row[5].tone, 'amber');
  const m2row = milestones.find((r) => r[0].text.startsWith('M-02'));
  assert.equal(m2row[3], '预测 2026-11-05'); assert.equal(m2row[4].badge, '有条件通过'); assert.equal(m2row[5].badge, '预测延后 6 天'); assert.match(m2row[6], /已逾期 74 天/);
  const m3row = milestones.find((r) => r[0].text.startsWith('M-03'));
  assert.equal(m3row[4].badge, '未通过'); assert.equal(m3row[4].tone, 'red'); assert.equal(m3row[5], '—'); assert.match(m3row[6], /已逾期 9 天/); assert.match(m3row[6], /开发退出评审未通过/);
  const m4row = milestones.find((r) => r[0].text.startsWith('M-04'));
  assert.equal(m4row[4].badge, '计划中'); assert.equal(m4row[4].sub, '本期未更新，沿用基线');

  const attention = section('attention').rows; assert.equal(attention.length, 19);
  const p2row = attention.find((r) => r[0].text.startsWith('P-02-01'));
  assert.ok(p2row, '应列出已上报逾期任务 P-02-01');
  assert.equal(p2row[4].badge, '进行中'); assert.equal(p2row[5], '45%'); assert.match(p2row[7], /逾期 89 天/); assert.match(p2row[7], /低于时间进度 55 个百分点/);
  const p3row = attention.find((r) => r[0].text.startsWith('P-04-01'));
  assert.ok(p3row); assert.equal(p3row[4].badge, '受阻'); assert.match(p3row[7], /预测延期 5 天/); assert.match(p3row[7], /等待接口联调环境/);
  const unreportedAtt = attention.filter((r) => String(r[0].text).startsWith('P-01-02') || String(r[0].text).startsWith('P-02-02')); assert.equal(unreportedAtt.length, 2);
  assert.equal(unreportedAtt[0][4].badge, '未上报'); assert.equal(unreportedAtt[0][5], '—'); assert.match(unreportedAtt[0][7], /计划已到期但本期未上报/);

  const kpiRows = section('kpis').rows; assert.equal(kpiRows.length, 2);
  assert.equal(kpiRows[0][0], 'Fit-Gap 关闭率'); assert.equal(kpiRows[0][1], '100%'); assert.equal(kpiRows[0][2], '0%'); assert.equal(kpiRows[0][3], '35%');
  assert.equal(kpiRows[0][4].badge, '本期已更新'); assert.equal(kpiRows[0][4].tone, 'blue'); assert.equal(kpiRows[0][5], '周会人工填报');
  assert.equal(kpiRows[1][0], '关键用户参与率'); assert.equal(kpiRows[1][3], '0%');
  assert.equal(kpiRows[1][4].badge, '沿用基线值（本期未更新）'); assert.equal(kpiRows[1][4].tone, 'gray'); assert.equal(kpiRows[1][5], '本期未上报更新，显示模型基线值');
  assert.equal(section('methodology').kind, 'paragraph'); assert.equal(section('methodology').paragraphs.length, 4);
  const reasonItems = section('reasons').items; assert.equal(reasonItems.length, 10); assert.equal(reasonItems[0].tone, 'red');

  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  assertCleanHtml(html);
  assert.match(html, /合成样例数据，仅用于功能验证/);
  assert.match(html, /项目基线 \/ 实际进度融合看板/); assert.match(html, /实际进度测试项目（示例）/);
  assert.match(html, /bar-track/); assert.match(html, /bar-fill actual tone-red" style="width:43%"/);
  assert.match(html, /bar-fill plan" style="width:63%"/);
  assert.match(html, /未上报/); assert.match(html, /sap-artifacts|sap-agent-pack v0\.8\.0/);
  const md = fs.readFileSync(path.join(dir, out.markdownPath), 'utf8');
  assert.match(md, /^# 项目基线 \/ 实际进度融合看板/m); assert.match(md, /## 按工作流：基线计划 vs 实际上报/);
  assert.match(md, /基线模型 SHA-256/); assert.match(md, /未上报/); assert.doesNotMatch(md, /MISSING_I18N|undefined/);

  assert.equal(hash(modelPath), before.model, '基线模型不得被改写');
  assert.equal(hash(dashboardPath), before.dashboard, '基线看板不得被改写');
  assert.equal(hash(snapPath), before.snapshot, '输入快照不得被改写');

  const runJson = JSON.parse(fs.readFileSync(path.join(dir, '.sap-workbench/runs', out.runId, 'run.json'), 'utf8'));
  assert.equal(runJson.skill, 'project-actuals'); assert.equal(runJson.status, 'completed'); assert.equal(runJson.outputs.length, 3);
  assert.deepEqual(runJson.outputs.map((o) => o.type), ['project-actuals-html', 'project-actuals-json', 'project-actuals-markdown']);
  assert.equal(runJson.inputs.snapshotSynthetic, true); assert.equal(runJson.inputs.snapshotSha256, hash(snapPath));
  assert.equal(runJson.inputs.modelSha256, hash(modelPath)); assert.equal(runJson.inputs.modelPath, 'sap-artifacts/projects/PA-01/PA-01-project.json');
  assert.equal(runJson.summary.tone, 'red'); assert.equal(runJson.summary.resultSummary.actualProgress, 43);
  const evText = fs.readFileSync(path.join(dir, '.sap-workbench/runs', out.runId, 'evidence.jsonl'), 'utf8');
  assert.match(evText, /"type":"snapshot-read"/); assert.match(evText, /"type":"baseline-read"/); assert.match(evText, /"type":"actuals-board-rendered"/); assert.match(evText, /"synthetic":true/);
  for (const line of evText.trim().split('\n')) assert.doesNotThrow(() => JSON.parse(line));
});

test('project-actuals：无上报不显 0% 为实际完成；全部完成且领先为绿色，且非合成不显示合成 banner', (t) => {
  const { dir, model, modelPath } = makeProject(t);
  const leaves = model.wbs.filter(isLeaf);
  const before = hash(modelPath);

  const noReports = writeJson(path.join(dir, 'inputs/no-reports.json'), { schemaVersion: 1, projectCode: model.code, meta: { id: 'A-NO-REPORTS', synthetic: true, source: '合成样例：未上报', asOf: AS_OF } });
  let res = run(ACTUALS, ['--snapshot', noReports], dir); // 省略 --project，取项目配置 projectCode
  assert.equal(res.status, 0, res.stderr);
  let out = JSON.parse(res.stdout); let rs = out.resultSummary;
  assert.equal(out.snapshotSynthetic, true); assert.equal(out.tone, 'amber'); assert.match(out.verdict, /无法评估实际进度/);
  assert.equal(rs.reportedTasks, 0); assert.equal(rs.unreportedTasks, 29); assert.equal(rs.actualProgress, null); assert.equal(rs.gapPp, null);
  assert.equal(rs.plannedProgress, 63); assert.equal(rs.scheduleStatus, 'notReported'); assert.equal(rs.delayDays, null); assert.equal(rs.aheadDays, null);
  assert.equal(rs.statusCounts.notReported, 29); assert.deepEqual(rs.reasonCodes, ['MILESTONE_OVERDUE', 'TASK_UNREPORTED_PAST_DUE', 'NO_TASK_UPDATES']); assert.equal(rs.redReasons, 0); assert.equal(rs.amberReasons, 3);
  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.kpis.find((k) => k.label === '实际上报平均完成度').value, '未上报');
  assert.equal(report.kpis.find((k) => k.label === '进度偏差').value, '—');
  const overall = report.sections.find((s) => s.id === 'overall').rows[0];
  assert.equal(overall.planned, 63); assert.equal(overall.actual, null); assert.equal(overall.gapPp, null); assert.equal(overall.tone, 'gray');
  assert.equal(overall.gapLabel, '本期未上报，无法比较');
  assert.equal(report.sections.find((s) => s.id === 'workstreams').rows.every((r) => r.actual === null && r.tone === 'gray'), true);
  assert.equal(report.sections.find((s) => s.id === 'distribution').rows[5][1], '29');
  const emptyHtml = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  assertCleanHtml(emptyHtml);
  assert.match(emptyHtml, /合成样例数据，仅用于功能验证/);
  assert.match(emptyHtml, /kpi-value">未上报</);
  assert.ok(!emptyHtml.includes('bar-fill actual'), '无上报时不应渲染实际完成度填充条（不得以 0% 顶替）');
  assert.doesNotMatch(emptyHtml, /实际上报平均完成度[\s\S]{0,240}?kpi-value">0%/);
  assert.match(emptyHtml, /本期未上报，无法比较/);
  assert.match(emptyHtml, /计划已到期但本期未上报/);

  const allDone = writeJson(path.join(dir, 'inputs/all-done.json'), { schemaVersion: 1, projectCode: model.code, meta: { id: 'A-AHEAD', synthetic: false, source: '测试：全部完成', asOf: AS_OF }, tasks: leaves.map((l) => ({ id: l.id, status: 'done' })), milestones: model.milestones.map((m) => ({ id: m.id, status: 'passed', actualDate: m.baseDate })) });
  res = run(ACTUALS, ['--project', 'PA-01', '--snapshot', allDone], dir);
  assert.equal(res.status, 0, res.stderr);
  out = JSON.parse(res.stdout); rs = out.resultSummary;
  assert.equal(out.snapshotSynthetic, false); assert.equal(out.tone, 'green'); assert.equal(out.verdict, '已上报进度与基线基本一致，未触发关注规则');
  assert.equal(rs.reportedTasks, 29); assert.equal(rs.actualProgress, 100); assert.equal(rs.plannedProgress, 63); assert.equal(rs.gapPp, 37);
  assert.equal(rs.scheduleStatus, 'ahead'); assert.equal(rs.aheadDays, 102); assert.equal(rs.delayDays, 0); assert.equal(rs.equivalentPlanDate, '2027-04-30');
  assert.equal(rs.overallTone, 'green'); assert.deepEqual(rs.reasonCodes, []); assert.equal(rs.statusCounts.done, 29);
  assert.equal(rs.attentionTasks, 0); assert.equal(rs.milestones.overdue, 0);
  const aheadHtml = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  assertCleanHtml(aheadHtml);
  assert.ok(!aheadHtml.includes('合成样例数据，仅用于功能验证'), 'synthetic=false 不应显示合成样例 banner');
  assert.match(aheadHtml, /bar-fill actual tone-green" style="width:100%"/);
  assert.match(aheadHtml, /领先基线 37 个百分点/); assert.match(aheadHtml, /领先 102 天/);
  const aheadMd = fs.readFileSync(path.join(dir, out.markdownPath), 'utf8');
  assert.ok(!aheadMd.includes('合成样例数据，仅用于功能验证'));
  assert.equal(hash(modelPath), before, '多次运行后基线模型仍不得被改写');
});

test('project-actuals：输入校验、错误码，且非法输入不写产物/不新增运行记录', (t) => {
  const { dir, model, modelPath } = makeProject(t);
  const { snap, leaves } = baseSnapshot(model);
  const validSnapPath = writeJson(path.join(dir, 'inputs/valid.json'), snap);
  const actualsDir = path.join(dir, 'sap-artifacts/projects/PA-01/actuals');
  const runsBefore = listRuns(dir); const modelBefore = hash(modelPath);

  const uninit = tempDir(t);
  let res = run(ACTUALS, ['--project', 'PA-01', '--snapshot', validSnapPath], uninit);
  assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'NOT_INITIALIZED'); assert.equal(fs.existsSync(path.join(uninit, 'sap-artifacts')), false);
  res = run(ACTUALS, ['--project', 'PA-01'], dir); assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'SNAPSHOT_REQUIRED');
  res = run(ACTUALS, ['--project', 'NOPE', '--snapshot', validSnapPath], dir); assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'MODEL_NOT_FOUND');
  res = run(ACTUALS, ['--project', '../bad', '--snapshot', validSnapPath], dir); assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'INVALID_PROJECT_CODE');
  res = run(ACTUALS, ['--project', 'PA-01', '--snapshot', path.join(dir, 'inputs/missing.json')], dir); assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'SNAPSHOT_NOT_FOUND');
  res = run(ACTUALS, ['--project', 'PA-01', '--snapshot', validSnapPath, '--id', '../escape'], dir); assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'INVALID_ID');
  res = run(ACTUALS, ['--project', 'PA-01', '--snapshot', validSnapPath, '--unknown', 'x'], dir); assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'INVALID_ARGUMENTS');
  const badJson = path.join(dir, 'inputs/bad.json'); fs.writeFileSync(badJson, '{ bad');
  res = run(ACTUALS, ['--project', 'PA-01', '--snapshot', badJson], dir); assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'INVALID_SNAPSHOT_JSON');
  res = run(ACTUALS, ['--project', 'PA-01', '--snapshot', writeJson(path.join(dir, 'inputs/v2.json'), { schemaVersion: 2, meta: { id: 'A-V2', synthetic: true, asOf: AS_OF } })], dir);
  assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'UNSUPPORTED_SNAPSHOT_VERSION');
  res = run(ACTUALS, ['--project', 'PA-01', '--snapshot', writeJson(path.join(dir, 'inputs/top-array.json'), [])], dir);
  assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'INVALID_SNAPSHOT');
  res = run(ACTUALS, ['--project', 'PA-01', '--snapshot', writeJson(path.join(dir, 'inputs/empty.json'), { schemaVersion: 1, projectCode: model.code })], dir);
  assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'INVALID_SNAPSHOT_META');

  // 直接覆盖 meta / projectCode 的错误码（不经过结构化克隆的通用 case）
  const metaCases = [
    ['no-synthetic', (s) => { delete s.meta.synthetic; }, 'INVALID_SNAPSHOT_META'],
    ['bad-meta-id', (s) => { s.meta.id = '../escape'; }, 'INVALID_SNAPSHOT_META'],
    ['no-asof', (s) => { delete s.meta.asOf; }, 'INVALID_SNAPSHOT'],
    ['bad-asof', (s) => { s.meta.asOf = '2027-02-30'; }, 'INVALID_SNAPSHOT'],
    ['mismatch', (s) => { s.projectCode = 'OTHER-99'; }, 'PROJECT_MISMATCH']
  ];
  for (const [name, mutate, code] of metaCases) {
    const s = structuredClone(snap); s.meta.id = `META-${name}`; mutate(s);
    const r = run(ACTUALS, ['--project', 'PA-01', '--snapshot', writeJson(path.join(dir, `inputs/meta-${name}.json`), s)], dir);
    assert.equal(r.status, 1, `${name} 应失败: ${r.stdout}`); assert.equal(failOf(r).error.code, code, `${name}: ${r.stderr}`);
    assert.equal(fs.existsSync(path.join(actualsDir, `META-${name}`)), false, `${name} 不应写出产物`);
  }

  const phase = model.wbs.find((w) => w.parent === null); const leaf = leaves[0]; const m1 = model.milestones.find((m) => m.id === 'M-01');
  const cases = [
    ['unknown-task', (s) => { s.tasks.push({ id: 'NO-SUCH-TASK', status: 'done' }); }],
    ['phase-task', (s) => { s.tasks.push({ id: phase.id, status: 'done' }); }],
    ['done-progress', (s) => { s.tasks.push({ id: leaf.id, status: 'done', progress: 50 }); }],
    ['planned-progress', (s) => { s.tasks.push({ id: leaf.id, status: 'planned', progress: 10 }); }],
    ['blocked-no-note', (s) => { s.tasks.push({ id: leaf.id, status: 'blocked', progress: 10 }); }],
    ['at-risk-no-note', (s) => { s.tasks.push({ id: leaf.id, status: 'at_risk', progress: 10 }); }],
    ['inprogress-no-progress', (s) => { s.tasks.push({ id: leaf.id, status: 'in_progress' }); }],
    ['inprogress-100', (s) => { s.tasks.push({ id: leaf.id, status: 'in_progress', progress: 100 }); }],
    ['progress-101', (s) => { s.tasks.push({ id: leaf.id, status: 'in_progress', progress: 101 }); }],
    ['progress-float', (s) => { s.tasks.push({ id: leaf.id, status: 'in_progress', progress: 12.5 }); }],
    ['unknown-status', (s) => { s.tasks.push({ id: leaf.id, status: 'finished', progress: 10 }); }],
    ['duplicate-task', (s) => { s.tasks.push({ id: leaf.id, status: 'done' }, { id: leaf.id, status: 'done' }); }],
    ['forecast-bad-date', (s) => { s.tasks.push({ id: leaf.id, status: 'in_progress', progress: 10, forecastEnd: '2027-02-30' }); }],
    ['unknown-milestone', (s) => { s.milestones.push({ id: 'M-99', status: 'passed', actualDate: '2027-01-10' }); }],
    ['passed-no-date', (s) => { s.milestones.push({ id: m1.id, status: 'passed' }); }],
    ['planned-with-actual', (s) => { s.milestones.push({ id: m1.id, status: 'planned', actualDate: '2027-01-10' }); }],
    ['conditional-no-note', (s) => { s.milestones.push({ id: m1.id, status: 'conditional' }); }],
    ['failed-no-note', (s) => { s.milestones.push({ id: m1.id, status: 'failed' }); }],
    ['unknown-milestone-status', (s) => { s.milestones.push({ id: m1.id, status: 'done' }); }],
    ['duplicate-milestone', (s) => { s.milestones.push({ id: m1.id, status: 'passed', actualDate: '2027-01-10' }, { id: m1.id, status: 'passed', actualDate: '2027-01-10' }); }],
    ['unknown-kpi', (s) => { s.kpis.push({ id: 'KPI-99', current: '1%' }); }],
    ['kpi-empty-current', (s) => { s.kpis.push({ id: 'KPI-001', current: '  ' }); }],
    ['duplicate-kpi', (s) => { s.kpis.push({ id: 'KPI-001', current: '10%' }, { id: 'KPI-001', current: '20%' }); }],
    ['tasks-not-array', (s) => { s.tasks = {}; }],
    ['milestones-not-array', (s) => { s.milestones = 'x'; }],
    ['kpis-not-array', (s) => { s.kpis = 1; }],
    ['period-from-after-to', (s) => { s.meta.period = { from: '2027-01-18', to: '2027-01-12' }; }],
    ['period-too-long', (s) => { s.meta.period = { from: '2026-12-01', to: '2027-01-18' }; }],
    ['asof-before-period', (s) => { s.meta.asOf = '2027-01-10'; }]
  ];
  for (const [name, mutate] of cases) {
    const s = structuredClone(snap); s.meta.id = `BAD-${name}`;
    s.tasks = []; s.milestones = []; s.kpis = [];
    mutate(s);
    const expectedDir = path.join(actualsDir, `BAD-${name}`);
    const r = run(ACTUALS, ['--project', 'PA-01', '--snapshot', writeJson(path.join(dir, `inputs/bad-${name}.json`), s)], dir);
    assert.equal(r.status, 1, `${name} 应失败: ${r.stdout}`);
    assert.equal(failOf(r).error.code, 'INVALID_SNAPSHOT', `${name}: ${r.stderr}`);
    assert.equal(fs.existsSync(expectedDir), false, `${name} 不应写出产物`);
  }
  assert.equal(fs.existsSync(actualsDir), false, '全部非法输入后 actuals 产物目录不应存在');
  assert.deepEqual(listRuns(dir), runsBefore, '非法输入不应新增运行记录');
  assert.equal(hash(modelPath), modelBefore);
});

test('project-actuals：XSS 转义、自包含与移动端声明、--id 与 --root 覆盖', (t) => {
  const { dir, model } = makeProject(t);
  const { snap, m1 } = baseSnapshot(model);
  const kpiId = 'KPI-001';
  snap.meta.id = 'A-XSS-01';
  snap.meta.source = '<img src=x onerror=alert("src")> 合成来源';
  snap.meta.system = { sid: '<b>QAS</b>', client: '100' };
  snap.tasks = [
    { id: 'P-01-01', status: 'done' },
    { id: 'P-02-01', status: 'in_progress', progress: 45, note: '<script>alert("task")</script> 完成<环境>' },
    { id: 'P-04-01', status: 'blocked', progress: 20, forecastEnd: '2027-02-17', note: '<img src=x onerror=alert("note")>' }
  ];
  snap.milestones = [{ id: m1.id, status: 'conditional', forecastDate: '2027-01-20', note: '<iframe src="javascript:alert(1)"></iframe> 待确认' }];
  snap.kpis = [{ id: kpiId, current: '<script>alert("kpi")</script>', note: '<svg onload=alert(1)> 人工' }];
  const sf = writeJson(path.join(dir, 'inputs/xss.json'), snap);
  const res = run(ACTUALS, ['--project', 'PA-01', '--snapshot', sf, '--id', 'Q-2027-XSS', '--root', dir], ROOT);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.reportId, 'Q-2027-XSS');
  assert.equal(out.htmlPath, 'sap-artifacts/projects/PA-01/actuals/Q-2027-XSS/PA-01-actuals-Q-2027-XSS-zh-CN.html');
  assert.match(out.markdownPath, /PA-01-actuals-Q-2027-XSS-zh-CN\.md$/); assert.match(out.jsonPath, /PA-01-actuals-Q-2027-XSS-zh-CN\.json$/);
  for (const p of [out.htmlPath, out.markdownPath, out.jsonPath]) assert.ok(fs.existsSync(path.join(dir, p)), p);
  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.id, 'Q-2027-XSS'); assert.equal(report.snapshot.id, 'A-XSS-01');
  const md = fs.readFileSync(path.join(dir, out.markdownPath), 'utf8'); assert.match(md, /- 报告 ID: Q-2027-XSS/);
  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  assertCleanHtml(html);
  assert.ok(!/<script/i.test(html), 'HTML 不应包含 script 标签');
  assert.ok(!html.includes('<script>alert("task")</script>')); assert.ok(!html.includes('<script>alert("kpi")</script>'));
  assert.ok(!html.includes('<img src=x')); assert.ok(!html.includes('<svg onload')); assert.ok(!html.includes('<iframe'));
  assert.ok(!html.includes('javascript:alert(1)"></iframe>'));
  assert.match(html, /&lt;script&gt;alert\(&quot;task&quot;\)&lt;\/script&gt; 完成&lt;环境&gt;/);
  assert.match(html, /&lt;script&gt;alert\(&quot;kpi&quot;\)&lt;\/script&gt;/);
  assert.match(html, /&lt;img src=x onerror=alert\(&quot;src&quot;\)&gt; 合成来源/);
  assert.match(html, /&lt;img src=x onerror=alert\(&quot;note&quot;\)&gt;/);
  assert.match(html, /&lt;b&gt;QAS&lt;\/b&gt;/);
  assert.match(html, /&lt;iframe src=&quot;javascript:alert\(1\)&quot;&gt;&lt;\/iframe&gt; 待确认/);
  assert.match(html, /&lt;svg onload=alert\(1\)&gt; 人工/);
  assert.match(html, /合成样例数据，仅用于功能验证/);
  assert.match(html, /<div class="meta-value">&lt;b&gt;QAS&lt;\/b&gt; · 客户端 100<\/div>/);
  assert.ok(report.sections.find((s) => s.id === 'kpis').rows[0][3] === '<script>alert("kpi")</script>', 'JSON 保留原始数据，转义发生在渲染层');
});

test('project-actuals：计算口径与颜色/天数边界（迷你模型直调）', () => {
  const t = createTranslator('zh-CN');
  const model = {
    schemaVersion: 1, kind: 'sap-project', code: 'MINI-01', name: '边界测试项目', type: 'task', language: 'zh-CN',
    system: '', industry: '', businessCountries: [], modules: ['MM'],
    startDate: '2027-01-01', goLiveDate: '2027-01-11', endDate: '2027-01-11',
    team: [{ id: 'T-001', name: '测试', role: 'pm', from: '2027-01-01' }],
    workstreams: [{ code: 'MM', label: '物料管理', kind: 'module' }],
    wbs: [
      { id: 'P-01', parent: null, label: '阶段', workstream: 'MM', owner: '测试', start: '2027-01-01', end: '2027-01-11', progress: 0, status: 'planned' },
      { id: 'P-01-01', parent: 'P-01', label: '任务 A', workstream: 'MM', owner: '测试', start: '2027-01-01', end: '2027-01-11', progress: 0, status: 'planned' }
    ],
    milestones: [{ id: 'M-01', label: '里程碑', kind: 'other', phase: 'P-01', baseDate: '2027-01-11', forecastDate: null, actualDate: null, status: 'planned', criteria: [] }],
    kpis: [{ id: 'KPI-001', label: '测试指标', target: '100%', current: '0%', unit: null }],
    wricef: [], risks: [], decisions: []
  };
  const sha = 'a'.repeat(64); const msha = 'b'.repeat(64);
  const evaluate = (snap) => evaluateProjectActuals(model, snap, { t, sha256: sha, modelSha256: msha });
  const snapshot = (progress, extra = {}) => ({
    schemaVersion: 1, projectCode: 'MINI-01',
    meta: { id: 'A-MINI', synthetic: true, source: '合成样例', asOf: '2027-01-06' },
    ...(progress === null ? { tasks: [] } : { tasks: [{ id: 'P-01-01', status: 'in_progress', progress }] }),
    ...extra
  });
  // 独立验证时间进度公式：1 月 1 日到 1 月 11 日共 10 天，1 月 6 日已过 5 天 → 50%。
  assert.equal(leafTimeProgress(model.wbs[1], '2027-01-06'), 50);
  assert.equal(leafTimeProgress(model.wbs[1], '2026-12-31'), 0);
  assert.equal(leafTimeProgress(model.wbs[1], '2027-01-11'), 100);
  assert.equal(plannedFractionAt([model.wbs[1]], Date.parse('2027-01-06T00:00:00Z')), 0.5);
  assert.equal(progressTone(-5, 45), 'green'); assert.equal(progressTone(-15, 35), 'amber'); assert.equal(progressTone(-16, 34), 'red'); assert.equal(progressTone(null, null), 'gray');

  let r = evaluate(snapshot(45));
  assert.equal(r.resultSummary.plannedProgress, 50); assert.equal(r.resultSummary.actualProgress, 45); assert.equal(r.resultSummary.gapPp, -5);
  assert.equal(r.sections.find((s) => s.id === 'workstreams').rows[0].tone, 'green'); // 边界：-5 仍为 green
  assert.equal(r.sections.find((s) => s.id === 'overall').rows[0].tone, 'green');
  assert.equal(r.resultSummary.scheduleStatus, 'behind'); assert.equal(r.resultSummary.delayDays, 1); assert.equal(r.resultSummary.aheadDays, 0);
  assert.equal(r.resultSummary.equivalentPlanDate, '2027-01-05');
  assert.deepEqual(r.resultSummary.reasonCodes, ['SCHEDULE_BEHIND']); assert.equal(r.tone, 'amber'); // 落后触发关注，但颜色阈值仍为 green

  r = evaluate(snapshot(44));
  assert.equal(r.resultSummary.gapPp, -6); assert.equal(r.sections.find((s) => s.id === 'workstreams').rows[0].tone, 'amber');
  assert.equal(r.resultSummary.delayDays, 1);

  r = evaluate(snapshot(35));
  assert.equal(r.resultSummary.gapPp, -15); assert.equal(r.sections.find((s) => s.id === 'workstreams').rows[0].tone, 'amber'); // 边界：-15 仍为 amber
  assert.equal(r.resultSummary.behindPlanTasks, 1); assert.ok(r.resultSummary.reasonCodes.includes('TASK_PROGRESS_BEHIND'));
  assert.equal(r.resultSummary.delayDays, 2);

  r = evaluate(snapshot(34));
  assert.equal(r.resultSummary.gapPp, -16); assert.equal(r.sections.find((s) => s.id === 'workstreams').rows[0].tone, 'red'); // 低于 -15 → red
  assert.equal(r.resultSummary.delayDays, 2);

  r = evaluate(snapshot(50));
  assert.equal(r.resultSummary.gapPp, 0); assert.equal(r.resultSummary.scheduleStatus, 'onTrack');
  assert.equal(r.resultSummary.delayDays, 0); assert.equal(r.resultSummary.aheadDays, 0); assert.equal(r.resultSummary.equivalentPlanDate, '2027-01-06');
  assert.deepEqual(r.resultSummary.reasonCodes, []); assert.equal(r.tone, 'green'); assert.equal(r.verdict, '已上报进度与基线基本一致，未触发关注规则');

  r = evaluate(snapshot(55));
  assert.equal(r.resultSummary.gapPp, 5); assert.equal(r.resultSummary.scheduleStatus, 'ahead');
  assert.equal(r.resultSummary.aheadDays, 1); assert.equal(r.resultSummary.delayDays, 0); assert.equal(r.resultSummary.equivalentPlanDate, '2027-01-07');
  assert.equal(r.resultSummary.overallTone, 'green'); assert.deepEqual(r.resultSummary.reasonCodes, []); assert.equal(r.tone, 'green');

  // 无上报：actualProgress=null，不显示 0%，KPI 显示未上报，tone=amber。
  r = evaluate(snapshot(null));
  assert.equal(r.resultSummary.reportedTasks, 0); assert.equal(r.resultSummary.actualProgress, null); assert.equal(r.resultSummary.gapPp, null);
  assert.equal(r.resultSummary.plannedProgress, 50); assert.equal(r.resultSummary.scheduleStatus, 'notReported');
  assert.equal(r.resultSummary.delayDays, null); assert.equal(r.resultSummary.aheadDays, null);
  assert.equal(r.kpis.find((k) => k.label === '实际上报平均完成度').value, '未上报');
  assert.deepEqual(r.resultSummary.reasonCodes, ['NO_TASK_UPDATES']); assert.equal(r.tone, 'amber');
  assert.equal(r.sections.find((s) => s.id === 'overall').rows[0].actual, null);
  assert.equal(r.sections.find((s) => s.id === 'workstreams').rows[0].tone, 'gray');

  // 里程碑日期偏差边界：实际延后 2 天 → 关注；提前 2 天 → 绿色；failed → 红色。
  r = evaluate(snapshot(50, { milestones: [{ id: 'M-01', status: 'passed', actualDate: '2027-01-13' }] }));
  let mrow = r.sections.find((s) => s.id === 'milestones').rows[0];
  assert.equal(mrow[3], '实际 2027-01-13'); assert.equal(mrow[4].badge, '已通过'); assert.equal(mrow[5].badge, '实际延后 2 天'); assert.equal(mrow[5].tone, 'amber');
  assert.deepEqual(r.resultSummary.reasonCodes, ['MILESTONE_DELAYED']); assert.equal(r.tone, 'amber'); assert.equal(r.resultSummary.milestones.delayed, 1);

  r = evaluate(snapshot(50, { milestones: [{ id: 'M-01', status: 'passed', actualDate: '2027-01-09' }] }));
  mrow = r.sections.find((s) => s.id === 'milestones').rows[0];
  assert.equal(mrow[5].badge, '实际提前 2 天'); assert.equal(mrow[5].tone, 'green'); assert.deepEqual(r.resultSummary.reasonCodes, []); assert.equal(r.tone, 'green');
  assert.equal(r.resultSummary.milestones.ahead, 1);

  r = evaluate(snapshot(50, { milestones: [{ id: 'M-01', status: 'failed', note: '未通过' }] }));
  mrow = r.sections.find((s) => s.id === 'milestones').rows[0];
  assert.equal(mrow[4].badge, '未通过'); assert.equal(mrow[4].tone, 'red'); assert.deepEqual(r.resultSummary.reasonCodes, ['MILESTONE_FAILED']); assert.equal(r.tone, 'red');
  assert.equal(r.resultSummary.redReasons, 1);

  // 未更新的里程碑沿用基线；基准日已过 → 逾期关注。
  r = evaluate({ schemaVersion: 1, projectCode: 'MINI-01', meta: { id: 'A-MINI', synthetic: false, source: '测试', asOf: '2027-01-12' }, tasks: [] });
  mrow = r.sections.find((s) => s.id === 'milestones').rows[0];
  assert.equal(mrow[4].badge, '计划中'); assert.equal(mrow[4].sub, '本期未更新，沿用基线'); assert.match(mrow[6], /已逾期 1 天/);
  assert.ok(r.resultSummary.reasonCodes.includes('MILESTONE_OVERDUE')); assert.ok(r.resultSummary.reasonCodes.includes('NO_TASK_UPDATES'));
  assert.equal(r.resultSummary.snapshotSynthetic, false); assert.equal(r.resultSummary.baselineSha256, msha); assert.equal(r.resultSummary.snapshotSha256, sha);
});
