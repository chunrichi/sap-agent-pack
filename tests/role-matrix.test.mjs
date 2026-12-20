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
import { LEVELS, ROLE_TYPES, SEVERITIES, WARNING_CODES } from '../.agents/sap/toolkit/lib/role-matrix.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SETUP = path.join(ROOT, '.agents/skills/sap-setup/scripts/sap-setup.mjs');
const CLI = path.join(ROOT, '.agents/skills/role-matrix/scripts/role-matrix.mjs');
const LIB = path.join(ROOT, '.agents/sap/toolkit/lib');
const LANG = path.join(ROOT, '.agents/sap/authoring/lang/zh-CN/roleMatrix.json');

function tempDir(t) { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sap-agent-pack-role-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); return dir; }
function writeJson(file, value) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(value, null, 2)); return file; }
function run(script, args, cwd) { return spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' }); }
function hash(file) { return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'); }
function initProject(t) {
  const dir = tempDir(t);
  const answers = writeJson(path.join(dir, 'inputs/setup.json'), { projectCode: 'RM-TEST', projectName: '角色权限设计评审项目（示例）', language: 'zh-CN', modules: ['MM', 'FI'], businessCountries: ['CN'] });
  const res = run(SETUP, ['init', '--answers', answers], dir);
  assert.equal(res.status, 0, res.stderr);
  return dir;
}
function assertClean(text) { assert.doesNotMatch(text, /MISSING_I18N|undefined|\{[a-zA-Z][A-Za-z0-9_]*\}/); }

function baseSnapshot() {
  return {
    schemaVersion: 1,
    meta: { id: 'RM-2027-01', synthetic: true, capturedAt: '2027-01-10T09:00:00+08:00', source: '合成样例：角色设计评审工作底稿', system: { sid: 'QAS', client: '100' }, asOf: '2027-01-10' },
    roles: [
      { id: 'Z_MM_BUYER', name: '采购执行', type: 'business', owner: '采购流程组', description: '负责采购订单创建与收货', tcodes: [
        { code: 'ME21N', level: 'C', note: '创建采购订单' }, { code: 'MIGO', level: 'C', note: '收货' }, { code: 'ME23N', level: 'D', note: '显示采购订单' }
      ] },
      { id: 'Z_MM_AP_CLERK', name: '发票校验', type: 'business', owner: '财务共享组', tcodes: [
        { code: 'MIRO', level: 'C', note: '发票校验' }, { code: 'ME23N', level: 'D' }
      ] },
      { id: 'Z_BASIS_MONITOR', name: '技术监控', type: 'technical', owner: 'BASIS 组', tcodes: [
        { code: 'SM37', level: 'D', note: '显示作业' }, { code: 'ST22', level: 'D', note: '显示转储' }
      ] }
    ],
    users: [
      { userId: 'DEV_USER_A', roleIds: ['Z_MM_BUYER', 'Z_MM_AP_CLERK'] },
      { userId: 'DEV_USER_B', roleIds: ['Z_BASIS_MONITOR'] }
    ],
    authorizationObjects: [
      { id: 'AO-001', roleId: 'Z_MM_BUYER', object: 'S_TCODE', field: 'TCD', value: 'ME21N' },
      { id: 'AO-002', roleId: 'Z_MM_AP_CLERK', object: 'S_TCODE', field: 'TCD', value: 'MIRO' }
    ],
    sodRules: [
      { id: 'SOD-PO-GR', title: '采购下单与收货职责分离', description: '同一主体不应同时创建采购订单与执行收货', severity: 'high', sideA: ['ME21N'], sideB: ['MIGO'] },
      { id: 'SOD-PO-INV', title: '采购收货与发票校验职责分离', severity: 'medium', sideA: ['MIGO'], sideB: ['MIRO'] }
    ]
  };
}

test('role-matrix：矩阵、角色内与跨角色 SoD、high→red、合成标记与证据', (t) => {
  const dir = initProject(t);
  const snapshotFile = writeJson(path.join(dir, 'inputs/roles.json'), baseSnapshot());
  const before = hash(snapshotFile);
  const res = run(CLI, ['--snapshot', 'inputs/roles.json'], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.ok, true); assert.equal(out.skill, 'role-matrix'); assert.equal(out.reportId, 'RM-2027-01'); assert.equal(out.snapshotId, 'RM-2027-01');
  assert.equal(out.tone, 'red'); assert.equal(out.snapshotSynthetic, true);
  assert.equal(out.htmlPath, 'sap-artifacts/roles/RM-2027-01/RM-2027-01-role-matrix-zh-CN.html');
  assert.equal(out.markdownPath, 'sap-artifacts/roles/RM-2027-01/RM-2027-01-role-matrix-zh-CN.md');
  assert.equal(out.jsonPath, 'sap-artifacts/roles/RM-2027-01/RM-2027-01-role-matrix-zh-CN.json');

  const rs = out.resultSummary;
  assert.deepEqual(rs.roles, { total: 3, business: 2, technical: 1, assigned: 3, unassigned: 0, empty: 0 });
  assert.deepEqual(rs.users, { total: 2, assigned: 2, withoutRoles: 0, withUserConflicts: 1 });
  assert.deepEqual(rs.tcodes, { entries: 7, distinct: 6, byLevel: { F: 0, C: 3, D: 4 } });
  assert.deepEqual(rs.authorizationObjects, { total: 2, rolesWithObjects: 2 });
  assert.deepEqual(rs.sod, { rules: 2, conflicts: 3, high: 2, medium: 1, low: 0, roleLevel: 1, userLevel: 2, rulesWithConflicts: 2 });
  assert.deepEqual(rs.warnings, { total: 0, codes: [] });
  assert.deepEqual(rs.reasonCodes, ['HIGH_SOD_CONFLICT', 'MEDIUM_SOD_CONFLICT']);
  assert.equal(out.sodFindings.length, 3);
  assert.deepEqual(out.warnings, []);

  const f0 = out.sodFindings[0];
  assert.equal(f0.id, 'SOD-001'); assert.equal(f0.ruleId, 'SOD-PO-GR'); assert.equal(f0.severity, 'high'); assert.equal(f0.scope, 'role');
  assert.equal(f0.subjectId, 'Z_MM_BUYER'); assert.deepEqual(f0.matchedA, ['ME21N']); assert.deepEqual(f0.matchedB, ['MIGO']); assert.deepEqual(f0.viaRoles, ['Z_MM_BUYER']);
  assert.match(f0.detail, /角色自身同时包含 A 侧与 B 侧 T-code/);
  const f1 = out.sodFindings[1];
  assert.equal(f1.id, 'SOD-002'); assert.equal(f1.severity, 'high'); assert.equal(f1.scope, 'user'); assert.equal(f1.subjectId, 'DEV_USER_A'); assert.equal(f1.ruleId, 'SOD-PO-GR');
  const f2 = out.sodFindings[2];
  assert.equal(f2.id, 'SOD-003'); assert.equal(f2.severity, 'medium'); assert.equal(f2.scope, 'user'); assert.equal(f2.subjectId, 'DEV_USER_A'); assert.equal(f2.ruleId, 'SOD-PO-INV');
  assert.deepEqual(f2.matchedA, ['MIGO']); assert.deepEqual(f2.matchedB, ['MIRO']); assert.deepEqual(f2.viaRoles, ['Z_MM_BUYER', 'Z_MM_AP_CLERK']);
  assert.equal(out.sodFindings.filter((f) => f.scope === 'user' && f.ruleId === 'SOD-PO-INV').length, 1, '用户级冲突须按用户+规则去重');
  for (const ext of ['html', 'md', 'json']) assert.ok(fs.existsSync(path.join(dir, 'sap-artifacts/roles/RM-2027-01', 'RM-2027-01-role-matrix-zh-CN.' + ext)));

  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.kind, 'role-matrix'); assert.equal(report.id, 'RM-2027-01'); assert.equal(report.language, 'zh-CN');
  assert.equal(report.snapshot.id, 'RM-2027-01'); assert.equal(report.snapshot.synthetic, true); assert.equal(report.snapshot.sha256, hash(snapshotFile)); assert.equal(report.snapshot.asOf, '2027-01-10');
  assert.deepEqual(report.resultSummary, out.resultSummary);
  assert.equal(report.sodFindings.length, 3); assert.equal(report.roles.length, 3); assert.equal(report.users.length, 2); assert.equal(report.rules.length, 2); assert.equal(report.matrix.length, 7);
  assert.equal(report.warnings.length, 0); assert.equal(report.authorizationObjects.length, 2);

  const buyer = report.roles.find((r) => r.id === 'Z_MM_BUYER');
  assert.deepEqual(buyer.assignedUserIds, ['DEV_USER_A']); assert.equal(buyer.tcodeCount, 3); assert.equal(buyer.assignedUserCount, 1); assert.equal(buyer.unassigned, false); assert.equal(buyer.empty, false); assert.equal(buyer.conflictCount, 1);
  const userA = report.users.find((u) => u.userId === 'DEV_USER_A');
  assert.deepEqual(userA.roleIds, ['Z_MM_BUYER', 'Z_MM_AP_CLERK']); assert.equal(userA.tcodeCount, 4); assert.equal(userA.conflictCount, 2);
  assert.ok(userA.tcodes.some((tc) => tc.code === 'MIGO' && tc.level === 'C' && tc.roles.includes('Z_MM_BUYER')));
  const ruleGR = report.rules.find((r) => r.id === 'SOD-PO-GR');
  assert.deepEqual({ role: ruleGR.roleConflictCount, user: ruleGR.userConflictCount, total: ruleGR.conflictCount }, { role: 1, user: 1, total: 2 });
  const ruleINV = report.rules.find((r) => r.id === 'SOD-PO-INV');
  assert.equal(ruleINV.roleConflictCount, 0); assert.equal(ruleINV.userConflictCount, 1); assert.equal(ruleINV.conflictCount, 1);
  assert.deepEqual(report.sections.map((s) => s.id), ['sodFindings', 'matrix', 'userAssignments', 'authorizationObjects', 'rules', 'roles', 'warnings']);

  const matrix = report.sections.find((s) => s.id === 'matrix');
  assert.deepEqual(matrix.columns.map((c) => c.label), ['角色', '类型', 'T-code', '级别', '说明']);
  assert.equal(matrix.rows.length, 7);
  const firstRow = matrix.rows[0];
  assert.equal(firstRow[0].text, 'Z_MM_BUYER'); assert.equal(firstRow[0].mono, true); assert.equal(firstRow[0].sub, '采购执行');
  assert.equal(firstRow[1].badge, '业务角色'); assert.equal(firstRow[1].tone, 'blue');
  assert.equal(firstRow[2].text, 'ME21N'); assert.equal(firstRow[3].badge, 'C 更改'); assert.equal(firstRow[3].tone, 'amber'); assert.equal(firstRow[4], '创建采购订单');
  const findings = report.sections.find((s) => s.id === 'sodFindings');
  assert.equal(findings.rows.length, 3);
  assert.equal(findings.rows[0][0].badge, '高'); assert.equal(findings.rows[0][0].tone, 'red'); assert.equal(findings.rows[0][1].badge, '角色内'); assert.equal(findings.rows[0][1].tone, 'purple');
  assert.equal(findings.rows[0][2].text, 'Z_MM_BUYER'); assert.ok(findings.rows[0][3].includes('SOD-PO-GR')); assert.equal(findings.rows[0][4].text, 'ME21N'); assert.equal(findings.rows[0][5].text, 'MIGO');
  const userTable = report.sections.find((s) => s.id === 'userAssignments');
  assert.equal(userTable.rows.length, 2);
  const userRow = userTable.rows.find((r) => r[0].text === 'DEV_USER_A');
  assert.equal(userRow[1].text, 'Z_MM_BUYER, Z_MM_AP_CLERK'); assert.equal(userRow[2], '2'); assert.equal(userRow[3], '4'); assert.equal(userRow[4], '2');
  const auth = report.sections.find((s) => s.id === 'authorizationObjects');
  assert.equal(auth.rows.length, 2); assert.deepEqual(auth.columns.map((c) => c.label), ['记录 ID', '角色', '对象', '字段', '值']);
  assert.equal(auth.rows[0][0].text, 'AO-001'); assert.equal(auth.rows[0][4], 'ME21N');
  const ruleSection = report.sections.find((s) => s.id === 'rules');
  assert.equal(ruleSection.rows.length, 2); assert.ok(ruleSection.rows[0][0].includes('SOD-PO-GR')); assert.equal(ruleSection.rows[0][1].badge, '高');
  const roleSection = report.sections.find((s) => s.id === 'roles');
  assert.equal(roleSection.rows.length, 3); assert.equal(roleSection.rows[0][0].text, 'Z_MM_BUYER'); assert.equal(roleSection.rows[0][6], '—');
  const warnSection = report.sections.find((s) => s.id === 'warnings');
  assert.equal(warnSection.kind, 'list'); assert.equal(warnSection.items.length, 0);
  const kpi = Object.fromEntries(report.kpis.map((k) => [k.label, k.value]));
  assert.equal(kpi['角色总数'], '3'); assert.equal(kpi['用户总数'], '2'); assert.equal(kpi['不同 T-code'], '6'); assert.equal(kpi['SoD 冲突'], '3'); assert.equal(kpi['授权对象线索'], '2'); assert.equal(kpi['数据警告'], '0');
  assert.match(report.summary, /共评审 3 个角色、2 个用户/);
  assert.ok(report.notices.some((n) => n.includes('不连接 SAP')));
  assert.ok(report.notices.some((n) => n.includes('未实现')));

  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  const md = fs.readFileSync(path.join(dir, out.markdownPath), 'utf8');
  assert.match(html, /<html lang="zh-CN">/);
  assert.match(html, /角色与授权矩阵只读设计评审/);
  assert.match(html, /合成样例数据，仅用于功能验证/);
  assert.match(html, /sap-agent-pack v0\.7\.0/);
  assert.match(html, /Z_MM_BUYER/); assert.match(html, /ME21N/); assert.match(html, /SOD-PO-GR/);
  assert.match(html, /<header class="hero hero-red">/);
  assert.doesNotMatch(html, /<script[^>]*src=|<link[^>]*rel="stylesheet"|<script>/i);
  assertClean(html);
  assert.match(md, /^# 角色与授权矩阵只读设计评审/);
  assert.match(md, /合成样例数据，仅用于功能验证/);
  assert.match(md, /\| 角色 \| 类型 \| T-code \| 级别 \| 说明 \|/);
  assert.match(md, /ME21N/); assert.match(md, /C 更改/);
  assertClean(md);

  const runDir = path.join(dir, '.sap-workbench/runs', out.runId);
  const runJson = JSON.parse(fs.readFileSync(path.join(runDir, 'run.json'), 'utf8'));
  assert.equal(runJson.skill, 'role-matrix'); assert.equal(runJson.status, 'completed'); assert.equal(runJson.stage, 'realize'); assert.equal(runJson.outputs.length, 3);
  assert.equal(runJson.inputs.snapshotId, 'RM-2027-01'); assert.equal(runJson.inputs.snapshotSha256, report.snapshot.sha256); assert.equal(runJson.inputs.snapshotSynthetic, true);
  assert.equal(runJson.summary.reportId, 'RM-2027-01'); assert.equal(runJson.summary.tone, 'red'); assert.deepEqual(runJson.warnings, []);
  const ev = fs.readFileSync(path.join(runDir, 'evidence.jsonl'), 'utf8');
  assert.match(ev, /"type":"snapshot-read"/); assert.match(ev, /"type":"sod-checked"/); assert.match(ev, /"type":"role-matrix-rendered"/);
  assert.match(ev, /"status":"inferred"/); assert.match(ev, /"status":"observed"/);
  const outputPaths = new Set(runJson.outputs.map((o) => o.path));
  assert.ok(outputPaths.has(out.htmlPath) && outputPaths.has(out.markdownPath) && outputPaths.has(out.jsonPath));
  assert.equal(hash(snapshotFile), before, '输入快照不得被改写');
  assert.deepEqual(fs.readdirSync(path.join(dir, 'sap-artifacts/roles')), ['RM-2027-01']);
});

test('role-matrix：medium/low→amber、完整无冲突→green、--id/--root 与非合成报告', (t) => {
  const dir = initProject(t);
  const shared = () => ({
    schemaVersion: 1,
    meta: { id: 'RM-SHARED', synthetic: false, capturedAt: '2027-01-11T09:00:00+08:00', source: '团队角色设计评审快照' },
    roles: [
      { id: 'Z_PURCHASE', name: '采购下单', type: 'business', tcodes: [{ code: 'ME21N', level: 'C', note: '创建采购订单' }] },
      { id: 'Z_AP', name: '发票过账', type: 'business', tcodes: [{ code: 'MIRO', level: 'C', note: '发票过账' }] }
    ],
    users: [{ userId: 'U_SHARED', roleIds: ['Z_PURCHASE', 'Z_AP'] }]
  });
  const medium = shared();
  medium.meta = { ...medium.meta, id: 'RM-MEDIUM' };
  medium.sodRules = [{ id: 'R-PO-AP', title: '下单与发票校验分离', severity: 'medium', sideA: ['ME21N'], sideB: ['MIRO'] }];
  let res = run(CLI, ['--snapshot', writeJson(path.join(dir, 'inputs/medium.json'), medium)], dir);
  assert.equal(res.status, 0, res.stderr);
  let out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'amber'); assert.equal(out.snapshotSynthetic, false);
  assert.equal(out.resultSummary.sod.medium, 1); assert.equal(out.resultSummary.sod.high, 0); assert.equal(out.resultSummary.sod.roleLevel, 0); assert.equal(out.resultSummary.sod.userLevel, 1);
  assert.deepEqual(out.warnings, []); assert.deepEqual(out.resultSummary.reasonCodes, ['MEDIUM_SOD_CONFLICT']);
  assert.equal(out.sodFindings.length, 1);
  assert.equal(out.sodFindings[0].scope, 'user'); assert.equal(out.sodFindings[0].subjectId, 'U_SHARED'); assert.deepEqual(out.sodFindings[0].viaRoles, ['Z_PURCHASE', 'Z_AP']);
  assert.match(out.verdict, /存在 1 项中\/低严重度 SoD 冲突/); assert.doesNotMatch(out.verdict, /\{[a-zA-Z]+\}/);
  let html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  assert.match(html, /<header class="hero hero-amber">/); assert.doesNotMatch(html, /合成样例数据，仅用于功能验证/); assertClean(html);
  let report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.snapshot.synthetic, false);
  assertClean(fs.readFileSync(path.join(dir, out.markdownPath), 'utf8'));

  const low = shared();
  low.meta = { ...low.meta, id: 'RM-LOW' };
  low.sodRules = [{ id: 'R-PO-AP', title: '下单与发票校验分离', severity: 'low', sideA: ['ME21N'], sideB: ['MIRO'] }];
  res = run(CLI, ['--snapshot', writeJson(path.join(dir, 'inputs/low.json'), low)], dir);
  assert.equal(res.status, 0, res.stderr);
  out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'amber'); assert.equal(out.resultSummary.sod.low, 1); assert.deepEqual(out.resultSummary.reasonCodes, ['LOW_SOD_CONFLICT']);
  assert.equal(out.sodFindings[0].severity, 'low'); assert.equal(out.resultSummary.sod.high, 0);

  const green = {
    schemaVersion: 1,
    meta: { id: 'RM-GREEN', synthetic: false, capturedAt: '2027-01-12T09:00:00+08:00', source: '团队角色设计评审快照' },
    roles: [
      { id: 'Z_PURCHASE', name: '采购下单', type: 'business', tcodes: [{ code: 'ME21N', level: 'C' }] },
      { id: 'Z_BASIS', name: '技术监控', type: 'technical', tcodes: [{ code: 'SM37', level: 'D' }] }
    ],
    users: [{ userId: 'U_PURCHASE', roleIds: ['Z_PURCHASE'] }, { userId: 'U_BASIS', roleIds: ['Z_BASIS'] }],
    sodRules: [{ id: 'R-PO-BASIS', title: '采购下单与作业监控分离', severity: 'high', sideA: ['ME21N'], sideB: ['SM37'] }]
  };
  const greenFile = writeJson(path.join(dir, 'inputs/green.json'), green);
  res = run(CLI, ['--snapshot', greenFile, '--id', 'CUSTOM-RM-01', '--root', dir], ROOT);
  assert.equal(res.status, 0, res.stderr);
  out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'green'); assert.equal(out.reportId, 'CUSTOM-RM-01'); assert.equal(out.snapshotId, 'RM-GREEN');
  assert.equal(out.htmlPath, 'sap-artifacts/roles/CUSTOM-RM-01/CUSTOM-RM-01-role-matrix-zh-CN.html');
  assert.ok(fs.existsSync(path.join(dir, out.htmlPath)));
  assert.equal(out.resultSummary.sod.conflicts, 0); assert.deepEqual(out.resultSummary.reasonCodes, []); assert.equal(out.resultSummary.warnings.total, 0);
  assert.match(out.verdict, /未命中当前 SoD 规则且无数据警告/); assert.doesNotMatch(out.verdict, /\{/);
  report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.id, 'CUSTOM-RM-01'); assert.equal(report.snapshot.id, 'RM-GREEN');
  html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  assert.match(html, /<header class="hero hero-green">/); assert.doesNotMatch(html, /合成样例数据，仅用于功能验证/); assertClean(html);
  assert.match(html, /未命中当前 SoD 规则/);
  const runJson = JSON.parse(fs.readFileSync(path.join(dir, '.sap-workbench/runs', out.runId, 'run.json'), 'utf8'));
  assert.equal(runJson.summary.reportId, 'CUSTOM-RM-01'); assert.equal(runJson.inputs.snapshotId, 'RM-GREEN');
  assert.ok(runJson.outputs.some((o) => o.path === out.htmlPath));
});

test('role-matrix：数据警告→amber、重复归并、assignments 别名与缺失规则/用户', (t) => {
  const dir = initProject(t);
  const warnSnap = {
    schemaVersion: 1,
    meta: { id: 'RM-WARN', synthetic: true, source: '合成样例：数据质量场景' },
    roles: [
      { id: 'Z_EMPTY', name: '空角色', type: 'technical', tcodes: [] },
      { id: 'Z_DUP', name: '重复项', type: 'business', tcodes: [{ code: 'me21n', level: 'D' }, { code: 'ME21N', level: 'F', note: '最高' }, { code: 'SE16', level: 'D' }] },
      { id: 'Z_IDLE', name: '闲置', type: 'business', tcodes: [{ code: 'SU01', level: 'C' }] }
    ],
    users: [{ userId: 'U1', roleIds: ['Z_DUP', 'Z_DUP'] }, { userId: 'U2', roleIds: [] }],
    sodRules: [{ id: 'R1', title: '无冲突规则', severity: 'low', sideA: ['ME21N'], sideB: ['MIRO'] }]
  };
  let res = run(CLI, ['--snapshot', writeJson(path.join(dir, 'inputs/warn.json'), warnSnap)], dir);
  assert.equal(res.status, 0, res.stderr);
  let out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'amber'); assert.equal(out.resultSummary.sod.conflicts, 0);
  assert.equal(out.resultSummary.warnings.total, 6);
  assert.deepEqual(out.resultSummary.warnings.codes, ['EMPTY_ROLE', 'DUPLICATE_TCODE', 'DUPLICATE_USER_ROLE', 'USER_WITHOUT_ROLES', 'UNASSIGNED_ROLE']);
  assert.deepEqual(out.warnings, ['EMPTY_ROLE', 'DUPLICATE_TCODE', 'DUPLICATE_USER_ROLE', 'USER_WITHOUT_ROLES', 'UNASSIGNED_ROLE']);
  assert.deepEqual(out.resultSummary.reasonCodes, ['DATA_WARNINGS']);
  assert.match(out.verdict, /未命中当前 SoD 规则，但存在 6 项数据警告/); assert.doesNotMatch(out.verdict, /\{/);
  assert.deepEqual(out.resultSummary.roles, { total: 3, business: 2, technical: 1, assigned: 1, unassigned: 2, empty: 1 });
  assert.deepEqual(out.resultSummary.users, { total: 2, assigned: 1, withoutRoles: 1, withUserConflicts: 0 });
  let report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.warnings.length, 6);
  const dupWarn = report.warnings.find((w) => w.code === 'DUPLICATE_TCODE');
  assert.equal(dupWarn.roleId, 'Z_DUP'); assert.equal(dupWarn.tcode, 'ME21N'); assert.equal(dupWarn.count, 2); assert.equal(dupWarn.level, 'F');
  assert.match(dupWarn.message, /ME21N/);
  const dupRole = report.roles.find((r) => r.id === 'Z_DUP');
  assert.deepEqual(dupRole.tcodes, [{ code: 'ME21N', level: 'F', note: '最高' }, { code: 'SE16', level: 'D', note: null }]);
  const u1 = report.users.find((u) => u.userId === 'U1'); assert.deepEqual(u1.roleIds, ['Z_DUP']); assert.equal(u1.tcodeCount, 2);
  assert.deepEqual(report.rules, [{ id: 'R1', title: '无冲突规则', description: null, severity: 'low', sideA: ['ME21N'], sideB: ['MIRO'], roleConflictCount: 0, userConflictCount: 0, conflictCount: 0 }]);
  const matrix = report.sections.find((s) => s.id === 'matrix');
  assert.equal(matrix.rows.filter((r) => r[2].text === 'ME21N').length, 1);
  assert.equal(matrix.rows.find((r) => r[2].text === 'ME21N')[3].badge, 'F 完全');
  const roleTable = report.sections.find((s) => s.id === 'roles');
  const emptyRow = roleTable.rows.find((r) => r[0].text === 'Z_EMPTY'); assert.equal(emptyRow[6], '空角色 / 未分配');
  const warnSection = report.sections.find((s) => s.id === 'warnings');
  assert.equal(warnSection.items.length, 6); assert.equal(warnSection.items[0].title, 'EMPTY_ROLE'); assert.equal(warnSection.items[0].badge, '警告'); assert.equal(warnSection.items[0].tone, 'amber');
  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  assert.match(html, /<header class="hero hero-amber">/); assert.match(html, /空角色/); assert.match(html, /未分配/); assertClean(html);
  assertClean(fs.readFileSync(path.join(dir, out.markdownPath), 'utf8'));

  const alias = {
    schemaVersion: 1,
    meta: { id: 'RM-ALIAS', synthetic: true },
    roles: [{ id: 'Z_A', name: '采购下单', type: 'business', tcodes: [{ code: 'ME21N', level: 'C' }] }],
    assignments: [{ userId: 'U_A', roleIds: ['Z_A'] }]
  };
  res = run(CLI, ['--snapshot', writeJson(path.join(dir, 'inputs/alias.json'), alias)], dir);
  assert.equal(res.status, 0, res.stderr);
  out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'amber'); assert.deepEqual(out.resultSummary.warnings.codes, ['NO_SOD_RULES']); assert.equal(out.resultSummary.warnings.total, 1);
  assert.equal(out.resultSummary.users.total, 1); assert.equal(out.resultSummary.sod.rules, 0);
  assert.match(out.verdict, /存在 1 项数据警告/);
  report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.warnings[0].code, 'NO_SOD_RULES'); assert.equal(report.users[0].userId, 'U_A');
  const aliasHtml = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8'); assert.match(aliasHtml, /NO_SOD_RULES/); assertClean(aliasHtml);

  const noUsers = {
    schemaVersion: 1,
    meta: { id: 'RM-NOUSER', synthetic: true },
    roles: [{ id: 'Z_A', name: '采购下单', type: 'business', tcodes: [{ code: 'ME21N', level: 'C' }] }],
    users: [],
    sodRules: [{ id: 'R', title: '规则', severity: 'low', sideA: ['ME21N'], sideB: ['SM37'] }]
  };
  res = run(CLI, ['--snapshot', writeJson(path.join(dir, 'inputs/no-user.json'), noUsers)], dir);
  assert.equal(res.status, 0, res.stderr);
  out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'amber'); assert.deepEqual(out.resultSummary.warnings.codes, ['UNASSIGNED_ROLE', 'NO_USERS']); assert.equal(out.resultSummary.users.total, 0);
  assert.match(out.verdict, /存在 2 项数据警告/);
});

test('role-matrix：非法参数与非法快照错误码、且不写产物/不新增运行证据', (t) => {
  const empty = tempDir(t);
  writeJson(path.join(empty, 'roles.json'), baseSnapshot());
  let res = run(CLI, ['--snapshot', 'roles.json'], empty);
  assert.equal(res.status, 1); assert.equal(JSON.parse(res.stderr).error.code, 'NOT_INITIALIZED');
  assert.equal(fs.existsSync(path.join(empty, 'sap-artifacts')), false); assert.equal(fs.existsSync(path.join(empty, '.sap-workbench')), false);

  const dir = initProject(t);
  const validFile = writeJson(path.join(dir, 'inputs/valid.json'), baseSnapshot());
  const runsDir = path.join(dir, '.sap-workbench/runs');
  const runsBefore = fs.existsSync(runsDir) ? fs.readdirSync(runsDir).sort() : [];
  const rolesDir = path.join(dir, 'sap-artifacts/roles');
  const expectFail = (args, code, cwd = dir) => {
    const r = run(CLI, args, cwd);
    assert.equal(r.status, 1, 'args=' + args.join(' ') + ' stderr=' + r.stderr);
    const err = JSON.parse(r.stderr);
    assert.equal(err.ok, false);
    assert.equal(err.error.code, code, 'args=' + args.join(' ') + ' got=' + r.stderr);
    assert.ok(err.error.message && err.error.message.length > 0);
    assert.equal(fs.existsSync(rolesDir), false, '失败调用不得写报告产物');
  };
  expectFail([], 'SNAPSHOT_REQUIRED');
  expectFail(['--unknown', 'x'], 'INVALID_ARGUMENTS');
  expectFail([validFile], 'INVALID_ARGUMENTS');
  expectFail(['--snapshot'], 'INVALID_ARGUMENTS');
  expectFail(['--snapshot', 'inputs/valid.json', '--id', '../escape'], 'INVALID_ID');
  expectFail(['--snapshot', 'inputs/valid.json', '--id', 'a/b'], 'INVALID_ID');
  expectFail(['--snapshot', 'inputs/missing.json'], 'SNAPSHOT_NOT_FOUND');
  fs.writeFileSync(path.join(dir, 'inputs/broken.json'), '{ broken');
  expectFail(['--snapshot', 'inputs/broken.json'], 'INVALID_SNAPSHOT_JSON');
  fs.writeFileSync(path.join(dir, 'inputs/array.json'), '[]');
  expectFail(['--snapshot', 'inputs/array.json'], 'INVALID_SNAPSHOT');

  const mutations = [
    ['meta deleted', (s) => { delete s.meta; }, 'INVALID_SNAPSHOT_META'],
    ['synthetic missing', (s) => { delete s.meta.synthetic; }, 'INVALID_SNAPSHOT_META'],
    ['synthetic not boolean', (s) => { s.meta.synthetic = 'true'; }, 'INVALID_SNAPSHOT_META'],
    ['meta id traversal', (s) => { s.meta.id = '../escape'; }, 'INVALID_SNAPSHOT_META'],
    ['asOf invalid', (s) => { s.meta.asOf = '2027-02-30'; }, 'INVALID_SNAPSHOT_META'],
    ['system invalid', (s) => { s.meta.system = 42; }, 'INVALID_SNAPSHOT_META'],
    ['capturedAt invalid', (s) => { s.meta.capturedAt = 123; }, 'INVALID_SNAPSHOT_META'],
    ['roles empty', (s) => { s.roles = []; }, 'INVALID_SNAPSHOT'],
    ['role type invalid', (s) => { s.roles[0].type = 'mixed'; }, 'INVALID_SNAPSHOT'],
    ['level invalid', (s) => { s.roles[0].tcodes[0].level = 'X'; }, 'INVALID_SNAPSHOT'],
    ['tcodes not array', (s) => { s.roles[0].tcodes = {}; }, 'INVALID_SNAPSHOT'],
    ['duplicate role id', (s) => { s.roles.push(structuredClone(s.roles[0])); }, 'INVALID_SNAPSHOT'],
    ['unknown role reference', (s) => { s.users[1].roleIds.push('Z_GHOST'); }, 'INVALID_SNAPSHOT'],
    ['duplicate userId', (s) => { s.users.push({ userId: 'DEV_USER_B', roleIds: [] }); }, 'INVALID_SNAPSHOT'],
    ['roleIds not array', (s) => { s.users[0].roleIds = 'Z_MM_BUYER'; }, 'INVALID_SNAPSHOT'],
    ['missing users', (s) => { delete s.users; }, 'INVALID_SNAPSHOT'],
    ['both users and assignments', (s) => { s.assignments = []; }, 'INVALID_SNAPSHOT'],
    ['auth object unknown role', (s) => { s.authorizationObjects[0].roleId = 'Z_GHOST'; }, 'INVALID_SNAPSHOT'],
    ['duplicate auth id', (s) => { s.authorizationObjects.push(structuredClone(s.authorizationObjects[0])); }, 'INVALID_SNAPSHOT'],
    ['duplicate rule id', (s) => { s.sodRules.push(structuredClone(s.sodRules[0])); }, 'INVALID_SNAPSHOT'],
    ['rule severity invalid', (s) => { s.sodRules[0].severity = 'critical'; }, 'INVALID_SNAPSHOT'],
    ['empty sideA', (s) => { s.sodRules[0].sideA = []; }, 'INVALID_SNAPSHOT'],
    ['empty sideB', (s) => { s.sodRules[0].sideB = []; }, 'INVALID_SNAPSHOT'],
    ['sideA not array', (s) => { s.sodRules[0].sideA = 'ME21N'; }, 'INVALID_SNAPSHOT'],
    ['overlapping sides', (s) => { s.sodRules[0].sideB = ['ME21N']; }, 'INVALID_SNAPSHOT'],
    ['overlapping sides after case fold', (s) => { s.sodRules[0].sideA = ['me21n']; s.sodRules[0].sideB = ['ME21N', 'MIGO']; }, 'INVALID_SNAPSHOT'],
    ['rule without text', (s) => { delete s.sodRules[0].title; delete s.sodRules[0].description; }, 'INVALID_SNAPSHOT'],
    ['rules not array', (s) => { s.sodRules = {}; }, 'INVALID_SNAPSHOT']
  ];
  let caseNo = 0;
  for (const [label, mutate, code] of mutations) {
    const snap = baseSnapshot(); mutate(snap);
    const file = writeJson(path.join(dir, 'inputs/invalid-' + (++caseNo) + '.json'), snap);
    const r = run(CLI, ['--snapshot', path.relative(dir, file)], dir);
    assert.equal(r.status, 1, label + ': ' + r.stderr);
    const err = JSON.parse(r.stderr);
    assert.equal(err.error.code, code, label + ': ' + r.stderr);
    assert.equal(fs.existsSync(rolesDir), false, label + ' 不得写产物');
  }
  const runsAfter = fs.existsSync(runsDir) ? fs.readdirSync(runsDir).sort() : [];
  assert.deepEqual(runsAfter, runsBefore, '失败的参数/快照校验不得新增运行证据');
  assert.equal(fs.existsSync(rolesDir), false);
});

test('role-matrix：HTML 转义动态内容且原始快照文本保留在 JSON', (t) => {
  const dir = initProject(t);
  const xss = {
    schemaVersion: 1,
    meta: { id: 'RM-XSS-01', synthetic: true, capturedAt: '2027-01-13T09:00:00+08:00', source: '合成样例：<b>source</b>' },
    roles: [
      { id: 'Z_XSS', name: '<img src=x onerror=alert(1)> & "引号"', type: 'business', owner: '<b>owner</b>', description: '<script>alert("desc")</script>', tcodes: [
        { code: 'SE38', level: 'C', note: '<script>alert("note")</script>' }, { code: 'ME21N', level: 'D', note: '<img src=x onerror=alert(4)>' }
      ] },
      { id: 'Z_SAFE', name: '安全角色', type: 'technical', tcodes: [{ code: 'SM37', level: 'D', note: '显示作业' }] }
    ],
    users: [{ userId: 'U<svg/onload=alert(1)>', roleIds: ['Z_XSS'] }, { userId: 'U_SAFE', roleIds: ['Z_SAFE'] }],
    authorizationObjects: [{ id: 'AO-XSS', roleId: 'Z_XSS', object: '<script>alert("obj")</script>', field: '<b>FIELD</b>', value: '<img src=x onerror=alert(3)>' }],
    sodRules: [{ id: 'R-XSS', title: '<script>alert("rule")</script> 规则', description: '<img src=x onerror=alert(2)>', severity: 'high', sideA: ['SE38'], sideB: ['ME21N'] }]
  };
  const res = run(CLI, ['--snapshot', writeJson(path.join(dir, 'inputs/xss.json'), xss)], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'red');
  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  assert.ok(!html.includes('<script>alert'), '不得输出原始 script 标签');
  assert.ok(!/<img\s+src=x/i.test(html), '不得输出原始 img 标签');
  assert.ok(!/<svg/i.test(html), '不得输出原始 svg 标签');
  assert.ok(!/<b>owner<\/b>/.test(html), '不得输出原始 b 标签');
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt; &amp; &quot;引号&quot;'));
  assert.ok(html.includes('&lt;script&gt;alert(&quot;desc&quot;)&lt;/script&gt;'));
  assert.ok(html.includes('&lt;b&gt;owner&lt;/b&gt;'));
  assert.ok(html.includes('&lt;script&gt;alert(&quot;note&quot;)&lt;/script&gt;'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(4)&gt;'));
  assert.ok(html.includes('U&lt;svg/onload=alert(1)&gt;'));
  assert.ok(html.includes('&lt;script&gt;alert(&quot;obj&quot;)&lt;/script&gt;'));
  assert.ok(html.includes('&lt;b&gt;FIELD&lt;/b&gt;'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(3)&gt;'));
  assert.ok(html.includes('&lt;script&gt;alert(&quot;rule&quot;)&lt;/script&gt; 规则'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(2)&gt;'));
  assert.ok(html.includes('&lt;b&gt;source&lt;/b&gt;'));
  assertClean(html);
  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.roles[0].name, '<img src=x onerror=alert(1)> & "引号"');
  assert.equal(report.roles[0].description, '<script>alert("desc")</script>');
  assert.equal(report.users[0].userId, 'U<svg/onload=alert(1)>');
  assert.equal(report.authorizationObjects[0].value, '<img src=x onerror=alert(3)>');
  assert.ok(report.sodFindings.every((f) => f.detail.includes('<img src=x onerror=alert(2)>')));
  assert.equal(report.resultSummary.warnings.total, 0);
});

test('role-matrix：中文语言包键完整、动态键齐全且布局与 manifest 符合 v0.7.0 契约', () => {
  const raw = JSON.parse(fs.readFileSync(LANG, 'utf8'));
  assert.deepEqual(Object.keys(raw), ['roleMatrix']);
  const t = createTranslator('zh-CN');
  const literalKeys = new Set();
  for (const file of ['role-matrix.mjs', 'role-matrix-cli.mjs']) {
    const src = fs.readFileSync(path.join(LIB, file), 'utf8');
    for (const match of src.matchAll(/\bt\('([^']+)'/g)) literalKeys.add(match[1]);
  }
  assert.ok(literalKeys.size >= 40, '应至少有 40 个直接引用的语言键');
  for (const key of literalKeys) assert.equal(t.has(key), true, '缺少语言键: ' + key);
  for (const level of LEVELS) assert.equal(t.has('roleMatrix.levels.' + level), true);
  for (const type of ROLE_TYPES) assert.equal(t.has('roleMatrix.roleTypes.' + type), true);
  for (const severity of SEVERITIES) assert.equal(t.has('roleMatrix.severity.' + severity), true);
  for (const scope of ['role', 'user']) assert.equal(t.has('roleMatrix.scope.' + scope), true);
  for (const code of WARNING_CODES) assert.equal(t.has('roleMatrix.warnings.' + code), true);
  for (const section of ['sodFindings', 'matrix', 'userAssignments', 'authorizationObjects', 'rules', 'roles', 'warnings']) {
    for (const field of ['title', 'description', 'empty']) assert.equal(t.has('roleMatrix.sections.' + section + '.' + field), true, section + '.' + field);
  }
  const columns = ['severity', 'scope', 'subject', 'rule', 'matchedA', 'matchedB', 'detail', 'role', 'roleType', 'tcode', 'level', 'note', 'userId', 'assignedRoles', 'roleCount', 'effectiveTcodeCount', 'userConflictCount', 'authId', 'authRole', 'object', 'field', 'value', 'ruleId', 'ruleSeverity', 'sideA', 'sideB', 'ruleRoleHits', 'ruleUserHits', 'ruleDescription', 'roleId', 'roleName', 'roleTcodeCount', 'roleUserCount', 'roleAuthCount', 'roleMarks', 'roleOwner', 'roleDesc'];
  for (const column of columns) assert.equal(t.has('roleMatrix.columns.' + column), true, '缺少列标签: ' + column);
  for (const kpi of ['roles', 'users', 'tcodes', 'sod', 'authObjects', 'warnings']) for (const field of ['label', 'note']) assert.equal(t.has('roleMatrix.kpis.' + kpi + '.' + field), true);
  for (const notice of ['readOnly', 'snapshotScope', 'heuristic', 'levels', 'authObjects', 'notImplemented']) assert.equal(t.has('roleMatrix.notices.' + notice), true);

  const skillText = fs.readFileSync(path.join(ROOT, '.agents/skills/role-matrix/SKILL.md'), 'utf8');
  const match = skillText.match(/^---\n([\s\S]*?)\n---\n/);
  assert.ok(match, 'SKILL.md 缺少 frontmatter');
  const fm = parseYaml(match[1]);
  assert.deepEqual(Object.keys(fm).sort(), ['description', 'name']);
  assert.equal(fm.name, 'role-matrix'); assert.ok(fm.description.length > 20 && fm.description.length <= 1024);
  assert.ok(skillText.split('\n').length <= 500); assert.match(skillText, /AGENT\.md/); assert.match(skillText, /routing\.md/);
  const manifest = parseYaml(fs.readFileSync(path.join(ROOT, '.agents/skills/role-matrix/skill.yaml'), 'utf8'));
  assert.equal(manifest.name, 'role-matrix'); assert.equal(manifest.version, '0.7.0');
  assert.deepEqual(manifest.capabilities.required, []); assert.deepEqual(manifest.capabilities.optional, []);
  assert.ok(manifest.dependsOn.includes('sap-setup')); assert.equal(manifest.produces.length, 3);
  for (const key of ['name', 'version', 'stage', 'summary', 'description', 'capabilities', 'hostRequirements', 'dependsOn', 'snapshotSchema', 'produces', 'artifacts', 'commands', 'notIncluded', 'references']) assert.ok(key in manifest, '缺少 manifest 字段 ' + key);
  assert.match(manifest.artifacts[0], /sap-artifacts\/roles\/<id>\//);
});
