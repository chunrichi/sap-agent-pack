import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseYaml } from '../.agents/sap/toolkit/lib/yaml.mjs';
import { createTranslator } from '../.agents/sap/toolkit/lib/i18n.mjs';
import { createProjectModel, validateProjectModel, summarizeProject, PROJECT_TYPES, TEAM_ROLES } from '../.agents/sap/toolkit/lib/project-model.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const templates = parseYaml(fs.readFileSync(path.join(ROOT, '.agents/skills/project-dashboard/assets/templates/zh-CN.yaml'), 'utf8'));
const t = createTranslator('zh-CN');
const config = { project: { code: 'DEMO-01', name: '演示项目' }, language: 'zh-CN', modules: ['MM', 'FI', 'SD'], businessCountries: ['CN'], industry: 'retail' };
const allRolesTeam = [
  { name: '项目经理', role: 'pm' }, { name: 'PMO', role: 'pmo' }, { name: '方案负责人', role: 'lead' },
  { name: 'MM 顾问', role: 'module', module: 'MM' }, { name: 'FI 顾问', role: 'module', module: 'FI' }, { name: 'SD 顾问', role: 'module', module: 'SD' },
  { name: '开发顾问', role: 'dev', module: 'MM' }, { name: 'Basis', role: 'basis' }, { name: '安全顾问', role: 'security' },
  { name: '数据顾问', role: 'data' }, { name: '测试顾问', role: 'test' }, { name: 'OCM 顾问', role: 'ocm' }
];

function make(type, extra = {}) {
  return createProjectModel({
    answers: { code: 'DEMO-01', name: '演示项目', type, startDate: '2027-01-05', goLiveDate: '2027-07-05', team: allRolesTeam, ...extra },
    config, templates, t, now: new Date('2026-12-19T00:00:00.000Z')
  });
}

test('五种项目类型均可生成且通过模型校验，所有模板任务能匹配到负责人', () => {
  for (const type of PROJECT_TYPES) {
    const model = make(type);
    const v = validateProjectModel(model);
    assert.equal(v.valid, true, `${type}: ${JSON.stringify(v.errors)}`);
    assert.equal(v.warnings.some((w) => w.code === 'UNASSIGNED_WBS_OWNER'), false, `${type} 应有全覆盖负责人`);
    assert.ok(model.wbs.length > 0 && model.milestones.length >= 2);
    assert.ok(model.modules.every((m) => model.workstreams.some((w) => w.code === m && w.kind === 'module')));
    const goLive = model.milestones.find((m) => m.kind === 'golive');
    if (type !== 'task') assert.equal(goLive.baseDate, model.goLiveDate);
  }
});

test('模板日期：实施类默认含 30 天 Hypercare，小型任务与上线日同日结束', () => {
  const impl = make('implementation');
  assert.equal(impl.endDate, '2027-08-04');
  assert.ok(impl.wbs.some((w) => w.start >= impl.goLiveDate && w.end <= impl.endDate));
  const task = make('task');
  assert.equal(task.endDate, task.goLiveDate);
  assert.equal(task.wbs.every((w) => w.end <= task.goLiveDate), true);
  const ams = make('ams');
  assert.equal(ams.endDate, '2027-07-19');
});

test('输入日期与类型校验', () => {
  assert.throws(() => make('unknown'), /未知项目类型/);
  assert.throws(() => make('implementation', { startDate: '2027-03-01', goLiveDate: '2027-02-01' }), /不能晚于/);
  assert.throws(() => make('implementation', { endDate: '2027-06-01' }), /不能早于/);
  assert.throws(() => make('task', { endDate: '2027-08-01' }), /无上线后阶段/);
  assert.throws(() => make('implementation', { goLiveDate: '2027-02-30' }), /goLiveDate/);
  assert.throws(() => make('implementation', { modules: [] }), /至少需要一个项目模块/);
});

test('WRICEF、风险、待决事项、KPI 的 ID 与模块校验', () => {
  const model = make('implementation', {
    wricef: [{ kind: 'r', title: '采购报表', module: 'mm', owner: '开发顾问', due: '2027-04-01', objects: ['ZMMR01'] }],
    risks: [{ text: '接口排期未确认', impact: 'H', owner: '项目经理', due: '2027-02-01' }],
    decisions: [{ text: '是否启用 EWM', owner: '项目经理' }],
    kpis: [{ label: 'Fit-Gap 关闭率', target: '100%', current: '0%' }]
  });
  assert.equal(model.wricef[0].id, 'WRICEF-001');
  assert.equal(model.wricef[0].kind, 'R');
  assert.equal(model.wricef[0].module, 'MM');
  assert.equal(model.risks[0].id, 'R-001');
  assert.equal(model.decisions[0].id, 'DC-001');
  assert.equal(model.kpis[0].id, 'KPI-001');
  const bad = make('implementation', { wricef: [{ kind: 'X', title: '错误类型', module: 'MM' }] });
  const v = validateProjectModel(bad);
  assert.equal(v.valid, false);
  assert.ok(v.errors.some((e) => e.code === 'INVALID_WRICEF_KIND'));
});

test('模型校验捕获非法角色、重复 ID、父项缺失、循环与日期顺序', () => {
  const model = make('implementation');
  const bad = structuredClone(model);
  bad.team[0].role = 'unknown-role';
  bad.wbs.push({ ...bad.wbs[1], id: bad.wbs[1].id });
  bad.wbs.push({ ...bad.wbs[1], id: 'X-1', parent: 'NOT-THERE' });
  bad.wbs.push({ id: 'C-1', parent: 'C-2', label: 'c1', workstream: 'MM', owner: null, start: '2027-02-01', end: '2027-01-01', progress: 0, status: 'planned' });
  bad.wbs.push({ id: 'C-2', parent: 'C-1', label: 'c2', workstream: 'MM', owner: null, start: '2027-02-01', end: '2027-02-02', progress: 0, status: 'planned' });
  const v = validateProjectModel(bad);
  assert.equal(v.valid, false);
  for (const code of ['INVALID_MEMBER_ROLE', 'DUPLICATE_WBS_ID', 'MISSING_WBS_PARENT', 'WBS_CYCLE', 'INVALID_DATE_ORDER']) {
    assert.ok(v.errors.some((e) => e.code === code), `缺少错误码 ${code}`);
  }
});

test('摘要：进度按叶子任务平均，健康度按确定性规则变化', () => {
  const model = make('implementation', {
    wricef: [{ kind: 'R', title: '采购报表', module: 'MM' }],
    risks: [{ text: '低影响风险', impact: 'L', due: '2027-02-01' }]
  });
  const leaves = model.wbs.filter((w) => w.parent !== null);
  leaves[0].progress = 100;
  leaves[1].progress = 50;
  const s1 = summarizeProject(model, { asOf: '2026-12-19' });
  assert.equal(s1.health, 'green');
  assert.equal(s1.progress, Math.round((100 + 50) / leaves.length));
  assert.equal(s1.nextMilestone.id, 'M-01');
  assert.equal(s1.openRisks, 1);

  const high = structuredClone(model);
  high.risks.push({ id: 'R-002', text: '关键接口未确认', impact: 'H', owner: '项目经理', due: '2027-02-01', status: 'open' });
  const s2 = summarizeProject(high, { asOf: '2026-12-19' });
  assert.equal(s2.health, 'amber');
  assert.ok(s2.healthReasons.includes('high_risk_open'));

  const failed = structuredClone(model);
  Object.assign(failed.milestones[0], { status: 'failed', actualDate: '2027-01-20' });
  const s3 = summarizeProject(failed, { asOf: '2027-01-21' });
  assert.equal(s3.health, 'red');
  assert.ok(s3.healthReasons.includes('milestone_failed'));

  const overdue = summarizeProject(model, { asOf: '2027-02-01' });
  assert.ok(overdue.overdueMilestones.length >= 1);
  assert.equal(overdue.health, 'amber');
  assert.ok(overdue.healthReasons.includes('overdue_milestone'));
});

test('没有团队时产生明确警告而非编造负责人', () => {
  const model = make('implementation', { team: [] });
  const v = validateProjectModel(model);
  assert.equal(v.valid, true);
  assert.ok(v.warnings.some((w) => w.code === 'EMPTY_TEAM'));
  assert.ok(v.warnings.some((w) => w.code === 'NO_PM_OR_PMO'));
  assert.ok(v.warnings.some((w) => w.code === 'UNASSIGNED_WBS_OWNER'));
  assert.equal(model.wbs.every((w) => w.owner === null), true);
});

test('项目类型与团队角色枚举覆盖预期', () => {
  assert.deepEqual(PROJECT_TYPES, ['implementation', 'conversion', 'rollout', 'ams', 'task']);
  assert.equal(TEAM_ROLES.length, 12);
});
