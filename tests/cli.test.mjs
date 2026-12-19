import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseYaml } from '../.agents/sap/toolkit/lib/yaml.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SETUP = path.join(ROOT, '.agents/skills/sap-setup/scripts/sap-setup.mjs');
const PROJECT = path.join(ROOT, '.agents/skills/project-dashboard/scripts/project.mjs');

function tempDir(t) { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sap-agent-pack-test-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); return dir; }
function run(script, args, cwd) { return spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8', env: { ...process.env, TZ: 'Asia/Shanghai' } }); }
function writeJson(file, value) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(value, null, 2)); return file; }
function failPayload(res) { return JSON.parse(res.stderr); }

const setupAnswers = { projectCode: 'RETAIL-S4', projectName: '零售企业 S/4HANA 实施项目（示例）', modules: ['MM', 'SD', 'FI', 'CO', 'WM'], businessCountries: ['CN'], industry: 'retail' };
const projectAnswers = {
  code: 'RETAIL-S4', name: '零售企业 S/4HANA 实施项目（示例）', type: 'implementation', system: 'SAP S/4HANA 2023（本地部署，示例）',
  startDate: '2027-01-05', goLiveDate: '2027-07-05',
  team: [
    { name: '王敏', role: 'pm' }, { name: '李倩', role: 'pmo' }, { name: '张伟', role: 'lead' },
    { name: '陈晨', role: 'module', module: 'MM' }, { name: '赵磊', role: 'module', module: 'SD' }, { name: '孙悦', role: 'module', module: 'FI' },
    { name: '周舟', role: 'module', module: 'CO' }, { name: '钱宁', role: 'module', module: 'WM' },
    { name: '吴涛', role: 'dev' }, { name: '郑凯', role: 'basis' }, { name: '何静', role: 'security' }, { name: '马莉', role: 'data' },
    { name: '林可', role: 'test' }, { name: '徐芳', role: 'ocm' }
  ],
  wricef: [{ kind: 'R', title: '采购订单跟踪报表', module: 'MM', owner: '吴涛', stage: '方案设计' }, { kind: 'I', title: '电商订单接口', module: 'SD', stage: '待启动' }],
  risks: [{ text: '接口方排期尚未确认', impact: 'H', owner: '张伟', due: '2027-02-15' }, { text: '历史数据质量待评估', impact: 'M', owner: '马莉', due: '2027-03-01' }],
  decisions: [{ text: '是否启用扩展仓库管理', owner: '王敏', due: '2027-01-30' }],
  kpis: [{ label: 'Fit-Gap 关闭率', target: '100%', current: '0%' }]
};
function probeUnavailable() { return { host: 'test-host 1.0', toolsInspected: true, summary: '当前会话未发现 SAP 工具。', capabilities: { 'sap.session.describe': { status: 'unavailable', reason: '未发现可用的 SAP 工具或连接器' } } }; }

test('sap-setup：初始化、检查、记录不可用能力与再次绑定', (t) => {
  const dir = tempDir(t);
  const missing = run(SETUP, ['check'], dir);
  assert.equal(missing.status, 1);
  assert.equal(failPayload(missing).error.code, 'NOT_INITIALIZED');

  const answers = writeJson(path.join(dir, 'inputs/setup.json'), setupAnswers);
  const init = run(SETUP, ['init', '--answers', answers], dir);
  assert.equal(init.status, 0, init.stderr);
  const out = JSON.parse(init.stdout);
  assert.equal(out.ok, true);
  assert.equal(out.projectCode, 'RETAIL-S4');
  assert.ok(fs.existsSync(path.join(dir, '.sap-workbench/project.yaml')));
  assert.ok(fs.existsSync(path.join(dir, '.sap-workbench/.gitignore')));
  const cfg = parseYaml(fs.readFileSync(path.join(dir, '.sap-workbench/project.yaml'), 'utf8'));
  assert.equal(cfg.language, 'zh-CN');
  assert.deepEqual(cfg.modules, ['MM', 'SD', 'FI', 'CO', 'WM']);
  assert.deepEqual(cfg.companions, []);

  const again = run(SETUP, ['init', '--answers', answers], dir);
  assert.equal(again.status, 1);
  assert.equal(failPayload(again).error.code, 'ALREADY_INITIALIZED');

  const checkBefore = JSON.parse(run(SETUP, ['check'], dir).stdout);
  assert.equal(checkBefore.ok, true);
  assert.ok(checkBefore.warnings.length >= 1);

  const probe = writeJson(path.join(dir, 'inputs/probe.json'), probeUnavailable());
  const record = run(SETUP, ['record', '--input', probe], dir);
  assert.equal(record.status, 0, record.stderr);
  const rec = JSON.parse(record.stdout);
  const registryCount = Object.keys(parseYaml(fs.readFileSync(path.join(ROOT, '.agents/sap/capabilities/registry.yaml'), 'utf8')).capabilities).length;
  assert.deepEqual(rec.counts, { bound: 0, partial: 0, candidate: 0, unavailable: registryCount });
  const reportMd = fs.readFileSync(path.join(dir, 'sap-artifacts/setup/capability-report.md'), 'utf8');
  assert.match(reportMd, /SAP 环境能力检查报告/);
  assert.match(reportMd, /不可用/);
  assert.match(reportMd, /sap\.session\.describe/);
  const reportJson = JSON.parse(fs.readFileSync(path.join(dir, 'sap-artifacts/setup/capability-report.json'), 'utf8'));
  assert.equal(reportJson.capabilities[0].status, 'unavailable');
  assert.equal(reportJson.toolsInspected, true);
  const bindings = parseYaml(fs.readFileSync(path.join(dir, '.sap-workbench/local/bindings.yaml'), 'utf8'));
  assert.equal(bindings.status['sap.session.describe'].status, 'unavailable');
  assert.deepEqual(bindings.bindings, {});
  assert.ok(fs.existsSync(path.join(dir, '.sap-workbench/runs', rec.runId, 'run.json')));
  assert.ok(fs.existsSync(path.join(dir, '.sap-workbench/runs', rec.runId, 'evidence.jsonl')));

  const badProbe = writeJson(path.join(dir, 'inputs/bad-probe.json'), { host: 'x', toolsInspected: true, capabilities: { 'sap.session.describe': { status: 'bound' } } });
  const bad = run(SETUP, ['record', '--input', badProbe], dir);
  assert.equal(bad.status, 1);
  assert.equal(failPayload(bad).error.code, 'MISSING_BINDING');

  const boundProbe = writeJson(path.join(dir, 'inputs/bound-probe.json'), { host: 'x', toolsInspected: true, capabilities: { 'sap.session.describe': { status: 'bound', reason: '只读会话探测成功', binding: { kind: 'host-tool', tool: 'example.session_describe' } } } });
  const bound = run(SETUP, ['record', '--input', boundProbe], dir);
  assert.equal(bound.status, 0, bound.stderr);
  assert.equal(JSON.parse(bound.stdout).counts.bound, 1);
  const boundYaml = parseYaml(fs.readFileSync(path.join(dir, '.sap-workbench/local/bindings.yaml'), 'utf8'));
  assert.equal(boundYaml.status['sap.session.describe'].status, 'bound');
  assert.equal(boundYaml.bindings['sap.session.describe'].kind, 'host-tool');
  const checkAfter = JSON.parse(run(SETUP, ['check'], dir).stdout);
  assert.equal(checkAfter.capabilityStatus['sap.session.describe'], 'bound');
  assert.equal(checkAfter.warnings.length, 0);
});

test('sap-setup：拒绝不支持的输入并给出明确错误码', (t) => {
  const cases = [
    [{ projectCode: 'X', projectName: 'x', modules: ['MM'] }, 'INVALID_CODE'],
    [{ projectCode: 'OK-01', projectName: 'x', modules: [] }, 'INVALID_MODULES'],
    [{ projectCode: 'OK-01', projectName: 'x', modules: ['MM'], language: 'en' }, 'UNSUPPORTED_LANGUAGE'],
    [{ projectCode: 'OK-01', projectName: 'x', modules: ['MM'], companions: ['en'] }, 'UNSUPPORTED_COMPANIONS'],
    [{ projectCode: 'OK-01', projectName: 'x', modules: ['MM'], artifactsDir: '../outside' }, 'INVALID_ARTIFACTS_DIR'],
    [{ projectCode: 'OK-01', projectName: 'x', modules: ['MM'], businessCountries: ['cn-mainland'] }, 'INVALID_COUNTRY']
  ];
  for (const [answers, code] of cases) {
    const dir = tempDir(t);
    const f = writeJson(path.join(dir, 'answers.json'), answers);
    const res = run(SETUP, ['init', '--answers', f], dir);
    assert.equal(res.status, 1, `${code}: ${res.stderr}`);
    assert.equal(failPayload(res).error.code, code);
    assert.equal(fs.existsSync(path.join(dir, '.sap-workbench/project.yaml')), false);
  }
});

function setupReady(dir) {
  const a = writeJson(path.join(dir, 'inputs/setup.json'), setupAnswers);
  assert.equal(run(SETUP, ['init', '--answers', a], dir).status, 0);
  const p = writeJson(path.join(dir, 'inputs/probe.json'), probeUnavailable());
  assert.equal(run(SETUP, ['record', '--input', p], dir).status, 0);
}

test('project-dashboard：初始化、渲染、检查、重建与组合页', (t) => {
  const dir = tempDir(t);
  setupReady(dir);
  const answers = writeJson(path.join(dir, 'inputs/project-answers.json'), projectAnswers);
  const init = run(PROJECT, ['init', '--answers', answers, '--as-of', '2026-12-19'], dir);
  assert.equal(init.status, 0, init.stderr);
  const out = JSON.parse(init.stdout);
  assert.equal(out.ok, true);
  assert.equal(out.projectCode, 'RETAIL-S4');
  assert.equal(out.summary.health, 'amber');
  assert.deepEqual(out.summary.healthReasons, ['high_risk_open']);
  assert.equal(out.summary.totalMilestones, 7);
  assert.equal(out.summary.leafTaskCount, 38);
  assert.equal(out.warnings.some((w) => w.code === 'UNASSIGNED_WBS_OWNER'), false, JSON.stringify(out.warnings));
  assert.deepEqual(out.summary.wricefByKind, { R: 1, I: 1, C: 0, E: 0, F: 0, W: 0 });

  const modelPath = path.join(dir, out.modelPath);
  const dashPath = path.join(dir, out.dashboardPath);
  const portPath = path.join(dir, out.portfolioPath);
  assert.ok(fs.existsSync(modelPath)); assert.ok(fs.existsSync(dashPath)); assert.ok(fs.existsSync(portPath));
  const html = fs.readFileSync(dashPath, 'utf8');
  assert.match(html, /<html lang="zh-CN">/);
  assert.match(html, /零售企业 S\/4HANA 实施项目（示例）/);
  assert.match(html, /项目概览/); assert.match(html, /里程碑与质量门/); assert.match(html, /工作分解与进度/); assert.match(html, /WRICEF 清单/); assert.match(html, /项目团队/);
  assert.match(html, /Fit-Gap 与蓝图签核/); assert.match(html, /高影响|关注/);
  assert.doesNotMatch(html, /MISSING_I18N|undefined/);
  const portfolio = fs.readFileSync(portPath, 'utf8');
  assert.match(portfolio, /项目组合概览/);
  assert.match(portfolio, /RETAIL-S4-dashboard-zh-CN\.html/);
  const evidence = fs.readFileSync(path.join(dir, '.sap-workbench/runs', out.runId, 'run.json'), 'utf8');
  assert.match(evidence, /project-dashboard/);

  const check = run(PROJECT, ['check', '--project', 'RETAIL-S4', '--as-of', '2026-12-19'], dir);
  assert.equal(check.status, 0, check.stderr);
  assert.equal(JSON.parse(check.stdout).valid, true);
  const build = run(PROJECT, ['build', '--project', 'RETAIL-S4', '--as-of', '2026-12-19'], dir);
  assert.equal(build.status, 0, build.stderr);
  assert.equal(JSON.parse(build.stdout).action, 'build');
  const again = run(PROJECT, ['init', '--answers', answers], dir);
  assert.equal(again.status, 1);
  assert.equal(failPayload(again).error.code, 'PROJECT_EXISTS');

  const taskAnswers = writeJson(path.join(dir, 'inputs/task-answers.json'), { code: 'TASK-02', name: '接口小改造任务', type: 'task', startDate: '2027-03-01', goLiveDate: '2027-03-20', modules: ['MM'], team: [{ name: '吴涛', role: 'dev' }, { name: '张伟', role: 'lead' }, { name: '王敏', role: 'pm' }] });
  const taskInit = run(PROJECT, ['init', '--answers', taskAnswers, '--as-of', '2026-12-19'], dir);
  assert.equal(taskInit.status, 0, taskInit.stderr);
  const taskOut = JSON.parse(taskInit.stdout);
  assert.equal(taskOut.summary.totalMilestones, 2);
  assert.equal(taskOut.sequence.projects.length, 2);
  const portfolio2 = fs.readFileSync(path.join(dir, 'sap-artifacts/projects/portfolio-zh-CN.html'), 'utf8');
  assert.match(portfolio2, /接口小改造任务/);
  assert.match(portfolio2, /零售企业 S\/4HANA 实施项目（示例）/);
});

test('project-dashboard：非法输入拒绝且不写出模型；HTML 转义动态内容', (t) => {
  const dir = tempDir(t);
  setupReady(dir);
  const bad = writeJson(path.join(dir, 'inputs/bad.json'), { ...projectAnswers, startDate: '2027-08-01' });
  const badRes = run(PROJECT, ['init', '--answers', bad], dir);
  assert.equal(badRes.status, 1);
  assert.equal(failPayload(badRes).error.code, 'INVALID_PROJECT_INPUT');
  assert.equal(fs.existsSync(path.join(dir, 'sap-artifacts/projects/RETAIL-S4')), false);

  const xss = writeJson(path.join(dir, 'inputs/xss.json'), {
    ...projectAnswers, code: 'XSS-01', name: '项目 <img src=x onerror=alert(1)> & "引号"',
    risks: [{ text: '<script>alert(1)</script> 注入尝试', impact: 'L' }]
  });
  const ok = run(PROJECT, ['init', '--answers', xss, '--as-of', '2026-12-19'], dir);
  assert.equal(ok.status, 0, ok.stderr);
  const html = fs.readFileSync(path.join(dir, JSON.parse(ok.stdout).dashboardPath), 'utf8');
  assert.doesNotMatch(html, /<img src=x onerror=alert\(1\)>/);
  assert.doesNotMatch(html, /<script>alert\(1\)<\/script>/);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
});
