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
import { DIRECTIONS, FINDING_CODES, FINDING_LEVELS, TYPE_FAMILIES, LIMITS as INTERFACE_LIMITS } from '../.agents/sap/toolkit/lib/interface-spec.mjs';
import { ACTIVITY_STATUSES, BASELINE_STATUSES, GAP_CODES, LIMITS as CONFIG_LIMITS } from '../.agents/sap/toolkit/lib/config-doc.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SETUP = path.join(ROOT, '.agents/skills/sap-setup/scripts/sap-setup.mjs');
const IFACE = path.join(ROOT, '.agents/skills/interface-spec/scripts/interface-spec.mjs');
const CONFIG = path.join(ROOT, '.agents/skills/config-doc/scripts/config-doc.mjs');
const LIB = path.join(ROOT, '.agents/sap/toolkit/lib');
const LANG_DIR = path.join(ROOT, '.agents/sap/authoring/lang/zh-CN');

function tempDir(t) { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sap-agent-pack-ic-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); return dir; }
function writeJson(file, value) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(value, null, 2)); return file; }
function run(script, args, cwd) { return spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' }); }
function hash(file) { return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'); }
function runDirs(dir) { const base = path.join(dir, '.sap-workbench/runs'); return fs.existsSync(base) ? fs.readdirSync(base).sort() : []; }
function assertClean(text) { assert.doesNotMatch(text, /MISSING_I18N|undefined|\{[a-zA-Z][A-Za-z0-9_]*\}/); }
function initProject(t) {
  const dir = tempDir(t);
  const answers = writeJson(path.join(dir, 'inputs/setup.json'), { projectCode: 'IC-TEST', projectName: '接口与配置文档测试项目（示例）', language: 'zh-CN', modules: ['MM', 'SD'], businessCountries: ['CN'] });
  const res = run(SETUP, ['init', '--answers', answers], dir);
  assert.equal(res.status, 0, res.stderr);
  return dir;
}

function baseInterface() {
  return {
    schemaVersion: 1,
    meta: { id: 'IF-MM-PO-01', synthetic: true, capturedAt: '2027-02-01T10:00:00+08:00', source: '合成样例：采购订单接口定义工作底稿', system: { sid: 'DEV', client: '100' }, asOf: '2027-02-01' },
    interface: { name: '采购订单同步接口', direction: 'outbound', description: '将采购订单抬头与行项目同步至外部采购平台', sourceSystem: 'S/4HANA 采购', targetSystem: '外部采购平台', trigger: '采购订单审批通过后触发' },
    sourceFields: [
      { name: 'EBELN', type: 'CHAR', length: 10, required: true, label: '采购订单号' },
      { name: 'BUKRS', type: 'CHAR', length: 4, required: true, label: '公司代码' },
      { name: 'WAERS', type: 'CUKY', length: 5, required: false, label: '币种' },
      { name: 'AEDAT', type: 'DATS', required: false, label: '创建日期' }
    ],
    targetFields: [
      { name: 'PoNumber', type: 'CHAR', length: 10, required: true, label: '采购订单号' },
      { name: 'CompanyCode', type: 'CHAR', length: 4, required: true, label: '公司代码' },
      { name: 'SourceSystem', type: 'CHAR', length: 10, required: true, label: '来源系统' },
      { name: 'Currency', type: 'CHAR', length: 3, required: false, label: '币种' },
      { name: 'PoAmount', type: 'DEC', length: 13, required: false, label: '金额' }
    ],
    mappings: [
      { sourceField: 'EBELN', targetField: 'PoNumber', transform: '去除首尾空白并补前导零至 10 位', required: true, note: '示例转换说明' },
      { sourceField: 'BUKRS', targetField: 'CompanyCode' },
      { targetField: 'SourceSystem', fixedValue: 'S4-PROD' },
      { sourceField: 'WAERS', targetField: 'Currency' }
    ],
    assumptions: ['外部系统只接受 ISO 币种代码，转换由接口中间件负责'],
    openIssues: ['合成样例：错误消息回传格式待确认']
  };
}

function redInterface() {
  return {
    schemaVersion: 1,
    meta: { id: 'IF-RISK-01', synthetic: true, capturedAt: '2027-02-01T10:00:00+08:00', source: '合成样例：类型风险场景' },
    interface: { name: '风险样例接口', direction: 'inbound', description: '用于验证必填缺口与类型/长度启发式规则', sourceSystem: '旧系统', targetSystem: 'SAP' },
    sourceFields: [
      { name: 'ORDER_NO', type: 'CHAR', length: 20, required: true },
      { name: 'AMOUNT', type: 'CHAR', length: 12, required: false },
      { name: 'MYSTERY', type: 'FOO', required: false },
      { name: 'UNUSED_REQ', type: 'CHAR', length: 3, required: true }
    ],
    targetFields: [
      { name: 'OrderNumber', type: 'INT4', required: true },
      { name: 'Amount', type: 'DEC', length: 8, required: false },
      { name: 'Mystery', type: 'BAR', required: false },
      { name: 'MissingReq', type: 'CHAR', length: 10, required: true }
    ],
    mappings: [
      { sourceField: 'ORDER_NO', targetField: 'OrderNumber' },
      { sourceField: 'AMOUNT', targetField: 'Amount' },
      { sourceField: 'MYSTERY', targetField: 'Mystery' }
    ]
  };
}

function greenInterface() {
  return {
    schemaVersion: 1,
    meta: { id: 'IF-GREEN-01', synthetic: false, source: '团队接口定义评审快照' },
    interface: { name: '公司代码同步接口', direction: 'bidirectional', description: '同步公司代码到外部系统并回写状态', sourceSystem: 'SAP', targetSystem: '外部系统' },
    sourceFields: [
      { name: 'BUKRS', type: 'CHAR', length: 4, required: true },
      { name: 'BUTXT', type: 'CHAR', length: 25, required: true },
      { name: 'ORT01', type: 'CHAR', length: 25, required: false }
    ],
    targetFields: [
      { name: 'CompanyCode', type: 'CHAR', length: 4, required: true },
      { name: 'CompanyName', type: 'CHAR', length: 25, required: true },
      { name: 'Origin', type: 'CHAR', length: 10, required: true }
    ],
    mappings: [
      { sourceField: 'BUKRS', targetField: 'CompanyCode' },
      { sourceField: 'BUTXT', targetField: 'CompanyName' },
      { targetField: 'Origin', fixedValue: 100 }
    ]
  };
}

function baseConfig() {
  return {
    schemaVersion: 1,
    meta: { id: 'CFG-MM-01', synthetic: true, capturedAt: '2027-02-02T10:00:00+08:00', source: '合成样例：采购配置工作底稿', system: { sid: 'DEV', client: '100' }, asOf: '2027-02-02' },
    project: '示例采购实施项目',
    module: 'MM',
    scope: '采购组织、工厂与采购订单类型的客户配置',
    activities: [
      {
        id: 'A-01', name: '采购组织配置', path: 'SPRO > 企业结构 > 定义 > 采购', imgActivity: 'OX08', status: 'read', description: '采购组织与采购组', note: '合成样例',
        items: [
          { name: '采购组织 1000 的采购组', value: '001', description: '合成样例值' },
          { name: '价格确定方案', value: false, note: '布尔值示例' }
        ],
        tables: [
          { table: 'T024E', view: 'V_024E', description: '采购组织', rows: [
            { key: '1000', fields: { EKORG: '1000', EKOTX: '总部采购组织' } },
            { key: 2000, values: { EKORG: '2000', EKOTX: '工厂采购组织', SPRAS: 'ZH' } }
          ] },
          { table: 'T001W', rows: [] }
        ]
      },
      { id: 'A-02', name: '库存地点配置', path: 'SPRO > 物料管理 > 库存管理', status: 'unavailable', note: '合成样例：目标系统未读取' },
      { id: 'A-03', name: '采购订单类型配置', imgActivity: 'OMET', status: 'notProvided', note: '合成样例：未提供' }
    ],
    changes: [
      { transport: 'DEVK900001', owner: '配置组', date: '2027-01-28', object: 'T024E 1000', oldValue: '', newValue: '总部采购组织', note: '合成样例变更' },
      { object: 'T001W', oldValue: '未配置', newValue: 0, note: '无传输请求的变更记录示例' }
    ],
    baseline: { status: 'provided', source: '合成样例基线', rows: [
      { object: '采购组织 1000 的采购组', standardValue: '000', customerValue: '001', note: '差异待业务确认' },
      { object: '价格确定方案', standardValue: false, customerValue: false }
    ] },
    verificationSteps: ['合成样例补充步骤：由业务负责人复核采购组 001 的使用范围。']
  };
}

function greenConfig() {
  return {
    schemaVersion: 1,
    meta: { id: 'CFG-GREEN-01', synthetic: false, source: '团队配置工作底稿' },
    project: '公司代码配置整理', module: 'FI', scope: '公司代码与全局参数',
    areas: [
      { id: 'FI-01', name: '公司代码全局参数', imgActivity: 'OBY6', status: 'read', items: [{ name: '公司代码 1000 货币', value: 'CNY', description: '人民币' }] },
      { id: 'FI-02', name: '公司代码清单', status: 'read', tables: [
        { table: 'T880', view: 'V_T880', rows: [{ key: '1000', values: { BUKRS: '1000', BUTXT: '示例公司' } }] }
      ] }
    ],
    customizing: [],
    baseline: { status: 'provided', rows: [{ object: '公司代码 1000 货币', standardValue: 'CNY', customerValue: 'CNY' }] }
  };
}

test('interface-spec：合成快照生成规格三格式、覆盖率/风险计数、未解决项与证据', (t) => {
  const dir = initProject(t);
  const snapshotFile = writeJson(path.join(dir, 'inputs/interface.json'), baseInterface());
  const before = hash(snapshotFile);
  const res = run(IFACE, ['--snapshot', 'inputs/interface.json'], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.ok, true); assert.equal(out.skill, 'interface-spec');
  assert.equal(out.reportId, 'IF-MM-PO-01'); assert.equal(out.snapshotId, 'IF-MM-PO-01');
  assert.equal(out.snapshotSynthetic, true); assert.equal(out.tone, 'amber');
  assert.equal(out.htmlPath, 'sap-artifacts/interfaces/IF-MM-PO-01/IF-MM-PO-01-interface-spec-zh-CN.html');
  assert.equal(out.markdownPath, 'sap-artifacts/interfaces/IF-MM-PO-01/IF-MM-PO-01-interface-spec-zh-CN.md');
  assert.equal(out.jsonPath, 'sap-artifacts/interfaces/IF-MM-PO-01/IF-MM-PO-01-interface-spec-zh-CN.json');

  const rs = out.resultSummary;
  assert.deepEqual(rs.counts, {
    sourceFields: 4, targetFields: 5, mappings: 4, sourceMappings: 3, fixedMappings: 1, transformedMappings: 1,
    mappedTargets: 4, unmappedTargets: 1, requiredTargets: 3, requiredTargetsMapped: 3, requiredTargetUnmapped: 0,
    optionalTargets: 2, optionalTargetUnmapped: 1, mappedSources: 3, unmappedSources: 1,
    requiredSources: 2, requiredSourcesUnmapped: 0, optionalSourcesUnmapped: 1
  });
  assert.deepEqual(rs.coverage.target, { total: 5, mapped: 4, ratePct: 80 });
  assert.deepEqual(rs.coverage.requiredTarget, { total: 3, mapped: 3, ratePct: 100 });
  assert.deepEqual(rs.coverage.source, { total: 4, mapped: 3, ratePct: 75 });
  assert.deepEqual(rs.risks, { familyMismatch: 0, lengthInsufficient: 1, unknownType: 0, mappingsWithRisk: 1, total: 1 });
  assert.equal(rs.findings.total, 4); assert.equal(rs.findings.blocking, 0); assert.equal(rs.findings.attention, 3); assert.equal(rs.findings.info, 1);
  assert.deepEqual(rs.findings.byCode, { REQUIRED_TARGET_UNMAPPED: 0, OPTIONAL_TARGET_UNMAPPED: 1, REQUIRED_SOURCE_UNMAPPED: 0, OPTIONAL_SOURCE_UNMAPPED: 1, TYPE_FAMILY_MISMATCH: 0, TYPE_UNKNOWN: 0, LENGTH_RISK: 1, MANUAL_OPEN_ISSUE: 1 });
  assert.deepEqual(rs.reasonCodes, ['OPTIONAL_TARGET_UNMAPPED', 'LENGTH_RISK', 'MANUAL_OPEN_ISSUE']);
  assert.equal(rs.unresolvedCount, 3); assert.equal(rs.assumptions, 5); assert.equal(rs.inputAssumptions, 1);

  assert.deepEqual(out.findings.map((f) => f.code), ['OPTIONAL_TARGET_UNMAPPED', 'OPTIONAL_SOURCE_UNMAPPED', 'LENGTH_RISK', 'MANUAL_OPEN_ISSUE']);
  assert.deepEqual(out.findings.map((f) => f.id), ['FND-001', 'FND-002', 'FND-003', 'FND-004']);
  assert.deepEqual(out.findings.map((f) => f.level), ['attention', 'info', 'attention', 'attention']);
  assert.equal(out.findings[0].targetField, 'PoAmount');
  assert.equal(out.findings[1].sourceField, 'AEDAT');
  assert.equal(out.findings[2].mappingIndex, 4); assert.equal(out.findings[2].sourceField, 'WAERS'); assert.equal(out.findings[2].targetField, 'Currency');
  assert.equal(out.unresolvedItems.length, 3);
  assert.ok(out.findings[2].message.includes('WAERS')); assert.ok(out.findings[2].message.includes('5'));

  for (const ext of ['html', 'md', 'json']) assert.ok(fs.existsSync(path.join(dir, 'sap-artifacts/interfaces/IF-MM-PO-01', 'IF-MM-PO-01-interface-spec-zh-CN.' + ext)));
  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.kind, 'interface-spec'); assert.equal(report.language, 'zh-CN');
  assert.equal(report.snapshot.id, 'IF-MM-PO-01'); assert.equal(report.snapshot.synthetic, true); assert.equal(report.snapshot.sha256, hash(snapshotFile));
  assert.deepEqual(report.interface, baseInterface().interface);
  assert.equal(report.sourceFields[0].type, 'CHAR'); assert.equal(report.sourceFields[3].length, null); assert.equal(report.sourceFields[3].required, false);
  assert.equal(report.targetFields[0].required, true); assert.equal(report.mappings[2].kind, 'fixed'); assert.equal(report.mappings[2].fixedValue, 'S4-PROD'); assert.equal(report.mappings[2].sourceField, null);
  assert.equal(report.mappings[0].transform, '去除首尾空白并补前导零至 10 位'); assert.equal(report.mappings[3].transform, null);
  assert.equal(report.assumptions.length, 5); assert.equal(report.assumptions[4], '外部系统只接受 ISO 币种代码，转换由接口中间件负责');
  assert.deepEqual(report.findings, out.findings); assert.equal(report.unresolvedItems.length, 3);
  assert.deepEqual(report.sections.map((s) => s.id), ['overview', 'mappingTable', 'sourceUsage', 'validationFindings', 'unresolved', 'assumptions']);

  const mappingSection = report.sections.find((s) => s.id === 'mappingTable');
  assert.deepEqual(mappingSection.columns.map((c) => c.label), ['源字段', '目标字段', '转换规则', '必填', '状态/备注']);
  assert.equal(mappingSection.rows.length, 5);
  assert.equal(mappingSection.rows[0][0].text, 'EBELN'); assert.equal(mappingSection.rows[0][1].text, 'PoNumber');
  assert.equal(mappingSection.rows[0][2], '去除首尾空白并补前导零至 10 位');
  assert.equal(mappingSection.rows[0][3].badge, '必填'); assert.equal(mappingSection.rows[0][4].badge, '已映射'); assert.equal(mappingSection.rows[0][4].tone, 'green');
  assert.ok(mappingSection.rows[0][4].sub.includes('示例转换说明'));
  assert.equal(mappingSection.rows[2][0], '（固定值）'); assert.equal(mappingSection.rows[2][2], '固定值 "S4-PROD"');
  assert.equal(mappingSection.rows[2][4].badge, '固定值'); assert.equal(mappingSection.rows[2][4].tone, 'purple');
  assert.equal(mappingSection.rows[3][2], '—'); assert.equal(mappingSection.rows[3][3].badge, '可选'); assert.equal(mappingSection.rows[3][4].badge, '已映射');
  assert.ok(mappingSection.rows[3][4].sub.includes('LENGTH_RISK'));
  assert.equal(mappingSection.rows[4][0], '—'); assert.equal(mappingSection.rows[4][2], '—'); assert.equal(mappingSection.rows[4][4].badge, '缺失（可选）'); assert.equal(mappingSection.rows[4][4].tone, 'amber');
  assert.ok(mappingSection.rows[4][4].sub.includes('OPTIONAL_TARGET_UNMAPPED'));

  const usageSection = report.sections.find((s) => s.id === 'sourceUsage');
  assert.deepEqual(usageSection.columns.map((c) => c.label), ['源字段', '类型', '长度', '必填', '使用情况', '被引用目标字段', '说明/备注']);
  assert.equal(usageSection.rows.length, 4);
  assert.equal(usageSection.rows[0][0].text, 'EBELN'); assert.equal(usageSection.rows[0][1].text, 'CHAR'); assert.equal(usageSection.rows[0][2], '10');
  assert.equal(usageSection.rows[0][4].badge, '已使用'); assert.equal(usageSection.rows[0][5].text, 'PoNumber');
  assert.equal(usageSection.rows[2][4].badge, '已使用'); assert.ok(usageSection.rows[2][6].includes('LENGTH_RISK'));
  assert.equal(usageSection.rows[3][2], '—'); assert.equal(usageSection.rows[3][4].badge, '未使用（可选）'); assert.equal(usageSection.rows[3][5], '—');

  const findingsSection = report.sections.find((s) => s.id === 'validationFindings');
  assert.equal(findingsSection.kind, 'list'); assert.equal(findingsSection.items.length, 4);
  assert.ok(findingsSection.items[0].title.includes('OPTIONAL_TARGET_UNMAPPED')); assert.equal(findingsSection.items[0].badge, '待确认'); assert.equal(findingsSection.items[0].tone, 'amber');
  assert.equal(findingsSection.items[1].badge, '提示'); assert.equal(findingsSection.items[1].tone, 'blue');
  assert.equal(report.sections.find((s) => s.id === 'unresolved').items.length, 3);
  assert.equal(report.sections.find((s) => s.id === 'assumptions').paragraphs.length, 5);

  const kpi = Object.fromEntries(report.kpis.map((k) => [k.label, k.value]));
  assert.equal(kpi['目标字段覆盖率'], '80.0%'); assert.equal(kpi['必填目标缺口'], '0'); assert.equal(kpi['未使用源字段'], '1');
  assert.equal(kpi['类型/长度风险'], '1'); assert.equal(kpi['固定值映射'], '1'); assert.equal(kpi['未解决项'], '3');
  assert.match(report.summary, /共声明 4 个源字段、5 个目标字段与 4 条映射/);
  assert.ok(report.notices.some((n) => n.includes('不连接 SAP')));
  assert.ok(report.notices.some((n) => n.includes('未实现')));

  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  const md = fs.readFileSync(path.join(dir, out.markdownPath), 'utf8');
  assert.match(html, /<html lang="zh-CN">/); assert.match(html, /接口映射规格说明书/); assert.match(html, /合成样例数据，仅用于功能验证/);
  assert.match(html, /<header class="hero hero-amber">/); assert.match(html, /sap-agent-pack v0\.7\.0/); assert.match(html, /IF-MM-PO-01/);
  assert.match(html, /固定值 &quot;S4-PROD&quot;/); assert.match(html, /LENGTH_RISK/); assert.match(html, /OPTIONAL_TARGET_UNMAPPED/);
  assert.doesNotMatch(html, /<script[^>]*src=|<link[^>]*rel="stylesheet"|<script>/i);
  assertClean(html);
  assert.match(md, /^# 接口映射规格说明书/); assert.match(md, /合成样例数据，仅用于功能验证/);
  assert.match(md, /\| 源字段 \| 目标字段 \| 转换规则 \| 必填 \| 状态\/备注 \|/); assert.match(md, /LENGTH_RISK/); assertClean(md);

  const runJson = JSON.parse(fs.readFileSync(path.join(dir, '.sap-workbench/runs', out.runId, 'run.json'), 'utf8'));
  assert.equal(runJson.skill, 'interface-spec'); assert.equal(runJson.stage, 'explore'); assert.equal(runJson.status, 'completed');
  assert.equal(runJson.inputs.snapshotId, 'IF-MM-PO-01'); assert.equal(runJson.inputs.snapshotSha256, report.snapshot.sha256); assert.equal(runJson.inputs.snapshotSynthetic, true);
  assert.equal(runJson.outputs.length, 3); assert.deepEqual(runJson.warnings, rs.reasonCodes);
  const ev = fs.readFileSync(path.join(dir, '.sap-workbench/runs', out.runId, 'evidence.jsonl'), 'utf8');
  assert.match(ev, /"type":"snapshot-read"/); assert.match(ev, /"type":"interface-spec-validated"/); assert.match(ev, /"type":"interface-spec-rendered"/);
  assert.match(ev, /"status":"inferred"/); assert.match(ev, /"status":"observed"/);
  const paths = new Set(runJson.outputs.map((o) => o.path));
  assert.ok(paths.has(out.htmlPath) && paths.has(out.markdownPath) && paths.has(out.jsonPath));
  assert.equal(hash(snapshotFile), before, '输入快照不得被改写');
  assert.deepEqual(fs.readdirSync(path.join(dir, 'sap-artifacts/interfaces')), ['IF-MM-PO-01']);
});

test('interface-spec：必填目标缺口→red、类型/长度启发式、findings 顺序与 KPI', (t) => {
  const dir = initProject(t);
  const snap = redInterface();
  snap.openIssues = ['确认目标系统是否接受 INT4 订单号'];
  const res = run(IFACE, ['--snapshot', writeJson(path.join(dir, 'inputs/red.json'), snap)], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'red'); assert.equal(out.snapshotSynthetic, true);
  const rs = out.resultSummary;
  assert.equal(rs.counts.mappedTargets, 3); assert.equal(rs.counts.unmappedTargets, 1);
  assert.equal(rs.counts.requiredTargets, 2); assert.equal(rs.counts.requiredTargetsMapped, 1); assert.equal(rs.counts.requiredTargetUnmapped, 1);
  assert.equal(rs.counts.optionalTargetUnmapped, 0);
  assert.equal(rs.counts.requiredSources, 2); assert.equal(rs.counts.requiredSourcesUnmapped, 1); assert.equal(rs.counts.optionalSourcesUnmapped, 0);
  assert.deepEqual(rs.coverage.target, { total: 4, mapped: 3, ratePct: 75 });
  assert.deepEqual(rs.coverage.requiredTarget, { total: 2, mapped: 1, ratePct: 50 });
  assert.deepEqual(rs.risks, { familyMismatch: 2, lengthInsufficient: 1, unknownType: 1, mappingsWithRisk: 3, total: 4 });
  assert.equal(rs.findings.blocking, 1); assert.equal(rs.findings.attention, 6); assert.equal(rs.findings.info, 0); assert.equal(rs.findings.total, 7);
  assert.equal(rs.findings.byCode.REQUIRED_TARGET_UNMAPPED, 1); assert.equal(rs.findings.byCode.REQUIRED_SOURCE_UNMAPPED, 1);
  assert.equal(rs.findings.byCode.TYPE_FAMILY_MISMATCH, 2); assert.equal(rs.findings.byCode.LENGTH_RISK, 1); assert.equal(rs.findings.byCode.TYPE_UNKNOWN, 1); assert.equal(rs.findings.byCode.MANUAL_OPEN_ISSUE, 1);
  assert.deepEqual(rs.reasonCodes, ['REQUIRED_TARGET_UNMAPPED', 'REQUIRED_SOURCE_UNMAPPED', 'TYPE_FAMILY_MISMATCH', 'TYPE_UNKNOWN', 'LENGTH_RISK', 'MANUAL_OPEN_ISSUE']);
  assert.deepEqual(out.findings.map((f) => f.code), ['REQUIRED_TARGET_UNMAPPED', 'REQUIRED_SOURCE_UNMAPPED', 'TYPE_FAMILY_MISMATCH', 'TYPE_FAMILY_MISMATCH', 'LENGTH_RISK', 'TYPE_UNKNOWN', 'MANUAL_OPEN_ISSUE']);
  assert.deepEqual(out.findings.map((f) => f.level), ['blocking', 'attention', 'attention', 'attention', 'attention', 'attention', 'attention']);
  assert.equal(out.findings[0].targetField, 'MissingReq');
  assert.equal(out.findings[1].sourceField, 'UNUSED_REQ');
  assert.equal(out.findings[2].mappingIndex, 1); assert.equal(out.findings[2].targetField, 'OrderNumber');
  assert.equal(out.findings[3].mappingIndex, 2); assert.equal(out.findings[3].targetField, 'Amount');
  assert.equal(out.findings[4].mappingIndex, 2); assert.equal(out.findings[4].code, 'LENGTH_RISK'); assert.ok(out.findings[4].message.includes('12')); assert.ok(out.findings[4].message.includes('8'));
  assert.equal(out.findings[5].mappingIndex, 3); assert.equal(out.findings[5].code, 'TYPE_UNKNOWN'); assert.ok(out.findings[5].message.includes('FOO')); assert.ok(out.findings[5].message.includes('BAR'));
  assert.ok(out.findings[2].message.includes('字符')); assert.ok(out.findings[2].message.includes('数值'));
  assert.equal(out.unresolvedItems.length, 7);
  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.tone, 'red'); assert.equal(report.sections.find((s) => s.id === 'unresolved').items.length, 7);
  const mapping = report.sections.find((s) => s.id === 'mappingTable');
  const missingRow = mapping.rows.find((r) => r[1].text === 'MissingReq');
  assert.equal(missingRow[3].badge, '必填'); assert.equal(missingRow[4].badge, '缺失（必填）'); assert.equal(missingRow[4].tone, 'red');
  const amountRow = mapping.rows.find((r) => r[1].text === 'Amount');
  assert.ok(amountRow[4].sub.includes('TYPE_FAMILY_MISMATCH')); assert.ok(amountRow[4].sub.includes('LENGTH_RISK'));
  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  assert.match(html, /<header class="hero hero-red">/); assert.match(html, /TYPE_FAMILY_MISMATCH/); assert.match(html, /TYPE_UNKNOWN/); assertClean(html);
  assertClean(fs.readFileSync(path.join(dir, out.markdownPath), 'utf8'));
});

test('interface-spec：仅提示级发现→green、--id/--root 与显式非合成', (t) => {
  const dir = initProject(t);
  const snap = greenInterface();
  delete snap.openIssues;
  const file = writeJson(path.join(dir, 'inputs/green.json'), snap);
  const res = run(IFACE, ['--snapshot', file, '--id', 'CUSTOM-IF-01', '--root', dir], ROOT);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'green'); assert.equal(out.snapshotSynthetic, false);
  assert.equal(out.reportId, 'CUSTOM-IF-01'); assert.equal(out.snapshotId, 'IF-GREEN-01');
  assert.equal(out.htmlPath, 'sap-artifacts/interfaces/CUSTOM-IF-01/CUSTOM-IF-01-interface-spec-zh-CN.html');
  assert.ok(fs.existsSync(path.join(dir, out.htmlPath)));
  assert.equal(out.resultSummary.counts.mappedTargets, 3); assert.equal(out.resultSummary.counts.unmappedTargets, 0);
  assert.equal(out.resultSummary.counts.requiredTargetUnmapped, 0); assert.equal(out.resultSummary.counts.unmappedSources, 1);
  assert.equal(out.resultSummary.counts.optionalSourcesUnmapped, 1); assert.equal(out.resultSummary.counts.requiredSourcesUnmapped, 0);
  assert.deepEqual(out.resultSummary.coverage.target, { total: 3, mapped: 3, ratePct: 100 });
  assert.deepEqual(out.resultSummary.coverage.requiredTarget, { total: 3, mapped: 3, ratePct: 100 });
  assert.equal(out.resultSummary.findings.total, 1); assert.equal(out.resultSummary.findings.info, 1);
  assert.deepEqual(out.resultSummary.reasonCodes, []); assert.equal(out.resultSummary.unresolvedCount, 0);
  assert.deepEqual(out.findings.map((f) => f.code), ['OPTIONAL_SOURCE_UNMAPPED']); assert.equal(out.findings[0].sourceField, 'ORT01'); assert.equal(out.findings[0].level, 'info');
  assert.equal(out.unresolvedItems.length, 0);
  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.id, 'CUSTOM-IF-01'); assert.equal(report.snapshot.id, 'IF-GREEN-01'); assert.equal(report.snapshot.synthetic, false);
  assert.equal(report.mappings[2].fixedValue, 100); assert.equal(report.sections.find((s) => s.id === 'unresolved').items.length, 0);
  assert.equal(report.sections.find((s) => s.id === 'assumptions').paragraphs.length, 4);
  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  assert.match(html, /<header class="hero hero-green">/); assert.doesNotMatch(html, /合成样例数据，仅用于功能验证/); assert.match(html, /未命中当前校验规则|提示级/); assertClean(html);
  assertClean(fs.readFileSync(path.join(dir, out.markdownPath), 'utf8'));
  const runJson = JSON.parse(fs.readFileSync(path.join(dir, '.sap-workbench/runs', out.runId, 'run.json'), 'utf8'));
  assert.equal(runJson.summary.reportId, 'CUSTOM-IF-01'); assert.equal(runJson.inputs.snapshotId, 'IF-GREEN-01'); assert.deepEqual(runJson.warnings, []);
});

test('interface-spec：非法参数与非法快照错误码，且不写产物/不建 run', (t) => {
  const empty = tempDir(t);
  writeJson(path.join(empty, 'interface.json'), baseInterface());
  let res = run(IFACE, ['--snapshot', 'interface.json'], empty);
  assert.equal(res.status, 1); assert.equal(JSON.parse(res.stderr).error.code, 'NOT_INITIALIZED');
  assert.equal(fs.existsSync(path.join(empty, 'sap-artifacts')), false); assert.equal(fs.existsSync(path.join(empty, '.sap-workbench')), false);

  const dir = initProject(t);
  const validFile = writeJson(path.join(dir, 'inputs/valid.json'), baseInterface());
  const runsBefore = runDirs(dir);
  const outDir = path.join(dir, 'sap-artifacts/interfaces');
  const expectFail = (args, code, label) => {
    const r = run(IFACE, args, dir);
    assert.equal(r.status, 1, label + ' args=' + args.join(' ') + ' stderr=' + r.stderr);
    const err = JSON.parse(r.stderr);
    assert.equal(err.ok, false); assert.equal(err.error.code, code, label + ': ' + r.stderr);
    assert.ok(err.error.message && err.error.message.length > 0);
    assert.equal(fs.existsSync(outDir), false, label + ' 不得写产物');
  };
  expectFail([], 'SNAPSHOT_REQUIRED', 'missing snapshot');
  expectFail(['--unknown', 'x'], 'INVALID_ARGUMENTS', 'unknown arg');
  expectFail([validFile], 'INVALID_ARGUMENTS', 'positional');
  expectFail(['--snapshot'], 'INVALID_ARGUMENTS', 'missing value');
  expectFail(['--snapshot', 'inputs/valid.json', '--id', '../escape'], 'INVALID_ID', 'id traversal');
  expectFail(['--snapshot', 'inputs/valid.json', '--id', 'a/b'], 'INVALID_ID', 'id slash');
  expectFail(['--snapshot', 'inputs/missing.json'], 'SNAPSHOT_NOT_FOUND', 'not found');
  fs.writeFileSync(path.join(dir, 'inputs/broken.json'), '{ broken');
  expectFail(['--snapshot', 'inputs/broken.json'], 'INVALID_SNAPSHOT_JSON', 'broken json');
  fs.writeFileSync(path.join(dir, 'inputs/array.json'), '[]');
  expectFail(['--snapshot', 'inputs/array.json'], 'INVALID_SNAPSHOT', 'top array');

  const mutations = [
    ['meta deleted', (s) => { delete s.meta; }, 'INVALID_SNAPSHOT_META'],
    ['synthetic missing', (s) => { delete s.meta.synthetic; }, 'INVALID_SNAPSHOT_META'],
    ['synthetic string', (s) => { s.meta.synthetic = 'true'; }, 'INVALID_SNAPSHOT_META'],
    ['meta id traversal', (s) => { s.meta.id = '../escape'; }, 'INVALID_SNAPSHOT_META'],
    ['meta id too short', (s) => { s.meta.id = 'a'; }, 'INVALID_SNAPSHOT_META'],
    ['asOf invalid', (s) => { s.meta.asOf = '2027-02-30'; }, 'INVALID_SNAPSHOT_META'],
    ['meta source number', (s) => { s.meta.source = 42; }, 'INVALID_SNAPSHOT_META'],
    ['meta system array', (s) => { s.meta.system = []; }, 'INVALID_SNAPSHOT_META'],
    ['schemaVersion missing', (s) => { delete s.schemaVersion; }, 'UNSUPPORTED_SNAPSHOT_VERSION'],
    ['schemaVersion 2', (s) => { s.schemaVersion = 2; }, 'UNSUPPORTED_SNAPSHOT_VERSION'],
    ['interface missing', (s) => { delete s.interface; }, 'INVALID_SNAPSHOT'],
    ['interface name empty', (s) => { s.interface.name = '  '; }, 'INVALID_SNAPSHOT'],
    ['description missing', (s) => { delete s.interface.description; }, 'INVALID_SNAPSHOT'],
    ['source system missing', (s) => { delete s.interface.sourceSystem; }, 'INVALID_SNAPSHOT'],
    ['direction invalid', (s) => { s.interface.direction = 'incoming'; }, 'INVALID_SNAPSHOT'],
    ['direction uppercase', (s) => { s.interface.direction = 'OUTBOUND'; }, 'INVALID_SNAPSHOT'],
    ['trigger empty', (s) => { s.interface.trigger = ''; }, 'INVALID_SNAPSHOT'],
    ['sourceFields empty', (s) => { s.sourceFields = []; }, 'INVALID_SNAPSHOT'],
    ['targetFields not array', (s) => { s.targetFields = {}; }, 'INVALID_SNAPSHOT'],
    ['duplicate source field ci', (s) => { s.sourceFields.push({ name: 'ebeln', type: 'CHAR' }); }, 'INVALID_SNAPSHOT'],
    ['duplicate target field', (s) => { s.targetFields.push({ name: 'PoNumber', type: 'CHAR' }); }, 'INVALID_SNAPSHOT'],
    ['empty field name', (s) => { s.sourceFields[0].name = ' '; }, 'INVALID_SNAPSHOT'],
    ['field name newline', (s) => { s.sourceFields[0].name = 'EB\nELN'; }, 'INVALID_SNAPSHOT'],
    ['bad type pattern', (s) => { s.sourceFields[0].type = 'CHAR(10)'; }, 'INVALID_SNAPSHOT'],
    ['length zero', (s) => { s.sourceFields[0].length = 0; }, 'INVALID_SNAPSHOT'],
    ['length float', (s) => { s.sourceFields[0].length = 1.5; }, 'INVALID_SNAPSHOT'],
    ['required not bool', (s) => { s.sourceFields[0].required = 'yes'; }, 'INVALID_SNAPSHOT'],
    ['label empty', (s) => { s.sourceFields[0].label = ''; }, 'INVALID_SNAPSHOT'],
    ['mappings missing', (s) => { delete s.mappings; }, 'INVALID_SNAPSHOT'],
    ['mappings empty', (s) => { s.mappings = []; }, 'INVALID_SNAPSHOT'],
    ['mapping not object', (s) => { s.mappings.push('x'); }, 'INVALID_SNAPSHOT'],
    ['unknown source ref', (s) => { s.mappings[0].sourceField = 'GHOST'; }, 'INVALID_SNAPSHOT'],
    ['unknown target ref', (s) => { s.mappings[0].targetField = 'GhostTarget'; }, 'INVALID_SNAPSHOT'],
    ['duplicate target mapping', (s) => { s.mappings.push({ sourceField: 'EBELN', targetField: 'PoNumber' }); }, 'INVALID_SNAPSHOT'],
    ['duplicate target mapping ci', (s) => { s.mappings.push({ sourceField: 'WAERS', targetField: 'currency' }); }, 'INVALID_SNAPSHOT'],
    ['mapping neither', (s) => { s.mappings.push({ targetField: 'PoAmount' }); }, 'INVALID_SNAPSHOT'],
    ['mapping both', (s) => { s.mappings.push({ sourceField: 'AEDAT', targetField: 'PoAmount', fixedValue: '2027-01-01' }); }, 'INVALID_SNAPSHOT'],
    ['transform empty', (s) => { s.mappings[0].transform = '   '; }, 'INVALID_SNAPSHOT'],
    ['mapping required not bool', (s) => { s.mappings[0].required = 1; }, 'INVALID_SNAPSHOT'],
    ['mapping note empty', (s) => { s.mappings[0].note = ''; }, 'INVALID_SNAPSHOT'],
    ['fixedValue empty string', (s) => { s.mappings[2].fixedValue = '   '; }, 'INVALID_SNAPSHOT'],
    ['fixedValue object', (s) => { s.mappings[2].fixedValue = { a: 1 }; }, 'INVALID_SNAPSHOT'],
    ['assumptions not array', (s) => { s.assumptions = 'x'; }, 'INVALID_SNAPSHOT'],
    ['assumptions empty item', (s) => { s.assumptions = ['']; }, 'INVALID_SNAPSHOT'],
    ['openIssues not array', (s) => { s.openIssues = {}; }, 'INVALID_SNAPSHOT'],
    ['fields too many', (s) => { s.sourceFields = Array.from({ length: INTERFACE_LIMITS.fields + 1 }, (_, i) => ({ name: 'F' + i, type: 'CHAR' })); }, 'SNAPSHOT_TOO_LARGE'],
    ['mappings too many', (s) => { s.mappings = Array.from({ length: INTERFACE_LIMITS.mappings + 1 }, (_, i) => ({ targetField: 'PoNumber' })); }, 'SNAPSHOT_TOO_LARGE']
  ];
  let caseNo = 0;
  for (const [label, mutate, code] of mutations) {
    const snap = baseInterface(); mutate(snap);
    const file = writeJson(path.join(dir, 'inputs/invalid-' + (++caseNo) + '.json'), snap);
    expectFail(['--snapshot', path.relative(dir, file)], code, label);
  }
  assert.deepEqual(runDirs(dir), runsBefore, '失败的参数/快照校验不得新增运行证据');
  assert.equal(fs.existsSync(outDir), false);
});

test('interface-spec：HTML 转义动态内容且原始文本保留在 JSON', (t) => {
  const dir = initProject(t);
  const xss = baseInterface();
  xss.meta.source = '合成样例：<b>source</b>';
  xss.interface.name = '<img src=x onerror=alert(1)> & "引号"';
  xss.interface.description = '<script>alert("desc")</script>';
  xss.interface.sourceSystem = '<svg/onload=alert(1)>';
  xss.interface.trigger = '<b>trigger</b>';
  xss.sourceFields[0].label = '<script>alert("label")</script>';
  xss.sourceFields[0].description = '<img src=x onerror=alert(2)>';
  xss.targetFields[0].label = '<b>target-label</b>';
  xss.mappings[0].transform = '<script>alert("transform")</script>';
  xss.mappings[0].note = '<img src=x onerror=alert(3)>';
  xss.mappings[2].fixedValue = '<script>alert("fixed")</script>';
  xss.assumptions = ['<script>alert("assumption")</script>'];
  xss.openIssues = ['<img src=x onerror=alert(4)>'];
  const res = run(IFACE, ['--snapshot', writeJson(path.join(dir, 'inputs/xss.json'), xss)], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  assert.ok(!html.includes('<script>alert'), '不得输出原始 script 标签');
  assert.ok(!/<img\s+src=x/i.test(html), '不得输出原始 img 标签');
  assert.ok(!/<svg/i.test(html), '不得输出原始 svg 标签');
  assert.ok(!html.includes('<b>source</b>')); assert.ok(!html.includes('<b>trigger</b>')); assert.ok(!html.includes('<b>target-label</b>'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt; &amp; &quot;引号&quot;'));
  assert.ok(html.includes('&lt;script&gt;alert(&quot;desc&quot;)&lt;/script&gt;'));
  assert.ok(html.includes('&lt;svg/onload=alert(1)&gt;'));
  assert.ok(html.includes('&lt;b&gt;trigger&lt;/b&gt;'));
  assert.ok(html.includes('&lt;script&gt;alert(&quot;label&quot;)&lt;/script&gt;'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(2)&gt;'));
  assert.ok(html.includes('&lt;b&gt;target-label&lt;/b&gt;'));
  assert.ok(html.includes('&lt;script&gt;alert(&quot;transform&quot;)&lt;/script&gt;'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(3)&gt;'));
  assert.ok(html.includes('&lt;script&gt;alert(\\&quot;fixed\\&quot;)&lt;/script&gt;'));
  assert.ok(html.includes('&lt;script&gt;alert(&quot;assumption&quot;)&lt;/script&gt;'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(4)&gt;'));
  assert.ok(html.includes('&lt;b&gt;source&lt;/b&gt;'));
  assertClean(html);
  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.interface.name, xss.interface.name);
  assert.equal(report.interface.description, xss.interface.description);
  assert.equal(report.sourceFields[0].label, xss.sourceFields[0].label);
  assert.equal(report.mappings[0].transform, xss.mappings[0].transform);
  assert.equal(report.mappings[2].fixedValue, xss.mappings[2].fixedValue);
  assert.ok(report.findings.some((f) => f.message.includes('<img src=x onerror=alert(4)>')));
  assert.equal(report.resultSummary.warnings, undefined);
  assertClean(fs.readFileSync(path.join(dir, out.markdownPath), 'utf8').replace(/<script>alert\("assumption"\)<\/script>/, ''));
});

test('config-doc：合成快照生成配置文档、表值、未读取单列、缺口与证据', (t) => {
  const dir = initProject(t);
  const snapshotFile = writeJson(path.join(dir, 'inputs/config.json'), baseConfig());
  const before = hash(snapshotFile);
  const res = run(CONFIG, ['--snapshot', 'inputs/config.json'], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.ok, true); assert.equal(out.skill, 'config-doc');
  assert.equal(out.reportId, 'CFG-MM-01'); assert.equal(out.snapshotId, 'CFG-MM-01');
  assert.equal(out.snapshotSynthetic, true); assert.equal(out.tone, 'amber');
  assert.equal(out.htmlPath, 'sap-artifacts/config/CFG-MM-01/CFG-MM-01-config-doc-zh-CN.html');
  assert.equal(out.markdownPath, 'sap-artifacts/config/CFG-MM-01/CFG-MM-01-config-doc-zh-CN.md');
  assert.equal(out.jsonPath, 'sap-artifacts/config/CFG-MM-01/CFG-MM-01-config-doc-zh-CN.json');

  const rs = out.resultSummary;
  assert.deepEqual(rs.counts.activities, { total: 3, read: 1, unavailable: 1, notProvided: 1 });
  assert.deepEqual(rs.counts.items, { total: 2 });
  assert.deepEqual(rs.counts.tables, { total: 2, withRows: 2, withoutRows: 0, zeroRows: 1 });
  assert.deepEqual(rs.counts.rows, { total: 2 });
  assert.deepEqual(rs.counts.changes, { provided: true, total: 2, withTransport: 1 });
  assert.deepEqual(rs.counts.baseline, { provided: true, status: 'provided', rows: 2 });
  assert.equal(rs.counts.gaps.total, 2);
  assert.deepEqual(rs.gapCodes, ['ACTIVITY_UNAVAILABLE', 'ACTIVITY_NOT_PROVIDED']);
  assert.deepEqual(rs.reasonCodes, ['ACTIVITY_UNAVAILABLE', 'ACTIVITY_NOT_PROVIDED']);
  assert.deepEqual(out.dataGaps.map((g) => g.code), ['ACTIVITY_UNAVAILABLE', 'ACTIVITY_NOT_PROVIDED']);
  assert.equal(out.dataGaps[0].activityId, 'A-02'); assert.equal(out.dataGaps[1].activityId, 'A-03');

  for (const ext of ['html', 'md', 'json']) assert.ok(fs.existsSync(path.join(dir, 'sap-artifacts/config/CFG-MM-01', 'CFG-MM-01-config-doc-zh-CN.' + ext)));
  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.kind, 'config-doc'); assert.equal(report.language, 'zh-CN');
  assert.equal(report.snapshot.id, 'CFG-MM-01'); assert.equal(report.snapshot.synthetic, true); assert.equal(report.snapshot.sha256, hash(snapshotFile));
  assert.equal(report.project, '示例采购实施项目'); assert.equal(report.module, 'MM'); assert.equal(report.scope, '采购组织、工厂与采购订单类型的客户配置');
  assert.equal(report.activities.length, 3);
  assert.equal(report.activities[0].tables[0].rows[1].key, '2000');
  assert.deepEqual(Object.keys(report.activities[0].tables[0].rows[1].fields), ['EKORG', 'EKOTX', 'SPRAS']);
  assert.equal(report.activities[0].tables[1].rowsProvided, true); assert.deepEqual(report.activities[0].tables[1].rows, []);
  assert.equal(report.changes.length, 2); assert.equal(report.changesProvided, true); assert.equal(report.changes[0].oldValue, ''); assert.equal(report.changes[1].newValue, 0);
  assert.equal(report.baseline.status, 'provided'); assert.equal(report.baseline.rows.length, 2);
  assert.equal(report.verificationSteps.length, 7); assert.equal(report.verificationSteps[6], '合成样例补充步骤：由业务负责人复核采购组 001 的使用范围。');
  assert.deepEqual(report.sections.map((s) => s.id), ['overview', 'activityIndex', 'items', 'table-1', 'table-2', 'unreadActivities', 'changes', 'baseline', 'dataGaps', 'verificationSteps']);

  const index = report.sections.find((s) => s.id === 'activityIndex');
  assert.equal(index.rows.length, 3);
  assert.equal(index.rows[0][0].text, 'A-01'); assert.equal(index.rows[0][2].badge, '已读取'); assert.equal(index.rows[0][2].tone, 'green');
  assert.equal(index.rows[0][5], '2'); assert.equal(index.rows[0][6], '2'); assert.equal(index.rows[0][7], '2');
  assert.equal(index.rows[1][2].badge, '不可用'); assert.equal(index.rows[1][2].tone, 'red');
  assert.equal(index.rows[1][5], '—'); assert.equal(index.rows[1][6], '—'); assert.equal(index.rows[1][7], '—');
  assert.equal(index.rows[2][2].badge, '未提供'); assert.equal(index.rows[2][2].tone, 'amber');
  assert.equal(index.rows[2][5], '—'); assert.equal(index.rows[2][7], '—');

  const items = report.sections.find((s) => s.id === 'items');
  assert.equal(items.rows.length, 2);
  assert.equal(items.rows[0][0].text, 'A-01'); assert.equal(items.rows[0][1], '采购组织 1000 的采购组'); assert.equal(items.rows[0][2], '001'); assert.equal(items.rows[0][3], '合成样例值');
  assert.equal(items.rows[1][2], 'false');

  const table1 = report.sections.find((s) => s.id === 'table-1');
  assert.match(table1.title, /T024E/); assert.equal(table1.rows.length, 2);
  assert.deepEqual(table1.columns.map((c) => c.label), ['键', 'EKORG', 'EKOTX', 'SPRAS']);
  assert.equal(table1.rows[0][0].text, '1000'); assert.equal(table1.rows[0][1].text, '1000'); assert.equal(table1.rows[0][3], '—');
  assert.equal(table1.rows[1][0].text, '2000'); assert.equal(table1.rows[1][2].text, '工厂采购组织'); assert.equal(table1.rows[1][3].text, 'ZH');
  const table2 = report.sections.find((s) => s.id === 'table-2');
  assert.match(table2.title, /T001W/); assert.equal(table2.rows.length, 0); assert.match(table2.emptyText, /显式提供 rows.*0 行/);

  const unread = report.sections.find((s) => s.id === 'unreadActivities');
  assert.equal(unread.rows.length, 2); assert.equal(unread.rows[0][0].text, 'A-02'); assert.equal(unread.rows[0][2].badge, '不可用'); assert.equal(unread.rows[1][0].text, 'A-03');
  assert.ok(!unread.rows.some((r) => r[0].text === 'A-01'), '已读取活动不得进入未读取单列');

  const changes = report.sections.find((s) => s.id === 'changes');
  assert.equal(changes.rows.length, 2); assert.equal(changes.rows[0][0].text, 'DEVK900001'); assert.equal(changes.rows[0][4], '（空字符串）'); assert.equal(changes.rows[0][5], '总部采购组织');
  assert.equal(changes.rows[1][0], '—'); assert.equal(changes.rows[1][4], '未配置'); assert.equal(changes.rows[1][5], '0');
  assert.equal(changes.emptyText, '快照显式提供空变更列表（记录为 0 条）；不能据此推断目标系统没有变更。');

  const baseline = report.sections.find((s) => s.id === 'baseline');
  assert.equal(baseline.rows.length, 2); assert.equal(baseline.rows[0][0], '采购组织 1000 的采购组'); assert.equal(baseline.rows[0][1], '000'); assert.equal(baseline.rows[0][2], '001');
  assert.equal(baseline.rows[1][1], 'false'); assert.equal(baseline.rows[1][2], 'false');

  const gaps = report.sections.find((s) => s.id === 'dataGaps');
  assert.equal(gaps.items.length, 2); assert.ok(gaps.items[0].title.includes('ACTIVITY_UNAVAILABLE')); assert.ok(gaps.items[0].body.includes('A-02')); assert.ok(gaps.items[0].body.includes('合成样例：目标系统未读取'));
  assert.ok(gaps.items[1].title.includes('ACTIVITY_NOT_PROVIDED'));
  const steps = report.sections.find((s) => s.id === 'verificationSteps');
  assert.equal(steps.items.length, 7); assert.equal(steps.items[0].title, '步骤 01'); assert.match(steps.items[6].body, /由业务负责人复核采购组 001/);

  const kpi = Object.fromEntries(report.kpis.map((k) => [k.label, k.value]));
  assert.equal(kpi['配置活动'], '3'); assert.equal(kpi['配置项'], '2'); assert.equal(kpi['配置表 / 表行'], '2');
  assert.equal(kpi['客户变更/传输记录'], '2'); assert.equal(kpi['基线对比'], '已提供'); assert.equal(kpi['数据缺口'], '2');
  assert.match(report.summary, /共覆盖 3 个活动/); assert.match(report.summary, /共识别 2 项数据缺口/);
  assert.ok(report.notices.some((n) => n.includes('不连接 SAP')));
  assert.ok(report.notices.some((n) => n.includes('不按“无配置”“默认值”')));

  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  const md = fs.readFileSync(path.join(dir, out.markdownPath), 'utf8');
  assert.match(html, /<html lang="zh-CN">/); assert.match(html, /SAP 配置文档/); assert.match(html, /合成样例数据，仅用于功能验证/);
  assert.match(html, /<header class="hero hero-amber">/); assert.match(html, /sap-agent-pack v0\.7\.0/);
  assert.match(html, /T024E/); assert.match(html, /总部采购组织/); assert.match(html, /ACTIVITY_UNAVAILABLE/); assert.match(html, /A-03/);
  assert.doesNotMatch(html, /<script[^>]*src=|<link[^>]*rel="stylesheet"|<script>/i);
  assertClean(html); assertClean(md);
  assert.match(md, /^# SAP 配置文档/); assert.match(md, /合成样例数据，仅用于功能验证/); assert.match(md, /\| 活动 ID \| 活动名称 \| 状态 \|/);

  const runJson = JSON.parse(fs.readFileSync(path.join(dir, '.sap-workbench/runs', out.runId, 'run.json'), 'utf8'));
  assert.equal(runJson.skill, 'config-doc'); assert.equal(runJson.stage, 'realize'); assert.equal(runJson.status, 'completed');
  assert.equal(runJson.inputs.snapshotId, 'CFG-MM-01'); assert.equal(runJson.inputs.snapshotSha256, report.snapshot.sha256); assert.equal(runJson.inputs.snapshotSynthetic, true);
  assert.equal(runJson.outputs.length, 3); assert.deepEqual(runJson.warnings, rs.gapCodes);
  const ev = fs.readFileSync(path.join(dir, '.sap-workbench/runs', out.runId, 'evidence.jsonl'), 'utf8');
  assert.match(ev, /"type":"snapshot-read"/); assert.match(ev, /"type":"config-doc-analyzed"/); assert.match(ev, /"type":"config-doc-rendered"/);
  assert.match(ev, /"status":"inferred"/); assert.match(ev, /"status":"observed"/);
  assert.equal(hash(snapshotFile), before, '输入快照不得被改写');
  assert.deepEqual(fs.readdirSync(path.join(dir, 'sap-artifacts/config')), ['CFG-MM-01']);
});

test('config-doc：缺口语义（读取无数据/表无行/未提供变更/基线未读取）与全部未读取→red', (t) => {
  const dir = initProject(t);
  const gapsSnap = {
    schemaVersion: 1,
    meta: { id: 'CFG-GAPS-01', synthetic: true, source: '合成样例：缺口场景' },
    project: '缺口场景项目', module: 'MM', scope: '验证数据缺口口径',
    activities: [
      { id: 'A-EMPTY', name: '已读取但无数据', status: 'read' },
      { id: 'A-TABLE', name: '已读取表未提供行', status: 'read', tables: [{ table: 'T001', description: '未提供表行的表' }] },
      { id: 'A-UNAVAIL', name: '不可用活动', status: 'unavailable', note: '目标系统不可读' },
      { id: 'A-NOTPROV', name: '未提供活动', status: 'notProvided', note: '尚未整理' }
    ],
    baseline: { status: 'unavailable', source: '基线导出失败', description: '基线未读取' }
  };
  let res = run(CONFIG, ['--snapshot', writeJson(path.join(dir, 'inputs/gaps.json'), gapsSnap)], dir);
  assert.equal(res.status, 0, res.stderr);
  let out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'amber');
  let rs = out.resultSummary;
  assert.deepEqual(rs.counts.activities, { total: 4, read: 2, unavailable: 1, notProvided: 1 });
  assert.deepEqual(rs.counts.items, { total: 0 });
  assert.deepEqual(rs.counts.tables, { total: 1, withRows: 0, withoutRows: 1, zeroRows: 0 });
  assert.deepEqual(rs.counts.rows, { total: 0 });
  assert.deepEqual(rs.counts.changes, { provided: false, total: 0, withTransport: 0 });
  assert.deepEqual(rs.counts.baseline, { provided: true, status: 'unavailable', rows: 0 });
  assert.deepEqual(out.dataGaps.map((g) => g.code), ['READ_ACTIVITY_WITHOUT_DATA', 'TABLE_WITHOUT_ROWS', 'ACTIVITY_UNAVAILABLE', 'ACTIVITY_NOT_PROVIDED', 'CHANGES_NOT_PROVIDED', 'BASELINE_NOT_READ']);
  assert.deepEqual(rs.gapCodes, ['ACTIVITY_UNAVAILABLE', 'ACTIVITY_NOT_PROVIDED', 'READ_ACTIVITY_WITHOUT_DATA', 'TABLE_WITHOUT_ROWS', 'CHANGES_NOT_PROVIDED', 'BASELINE_NOT_READ']);
  assert.equal(out.dataGaps[1].table, 'T001'); assert.equal(out.dataGaps[4].activityId, undefined); assert.equal(out.dataGaps[5].status, 'unavailable');
  assert.ok(out.dataGaps[5].message.includes('基线未读取'));
  let report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.ok(!report.sections.some((s) => String(s.id).startsWith('table-')), '未提供表行的表不得生成空表章节');
  const index = report.sections.find((s) => s.id === 'activityIndex');
  const tableRow = index.rows.find((r) => r[0].text === 'A-TABLE');
  assert.equal(tableRow[6], '1'); assert.equal(tableRow[7], '0');
  assert.equal(index.rows.find((r) => r[0].text === 'A-EMPTY')[5], '0');
  const unread = report.sections.find((s) => s.id === 'unreadActivities');
  assert.deepEqual(unread.rows.map((r) => r[0].text), ['A-UNAVAIL', 'A-NOTPROV']);
  assert.equal(unread.rows[0][2].badge, '不可用'); assert.equal(unread.rows[1][2].badge, '未提供');
  assert.equal(report.sections.find((s) => s.id === 'changes').emptyText, '快照未提供变更/传输记录（不代表没有变更）。');
  assert.equal(report.sections.find((s) => s.id === 'changes').rows.length, 0);
  assert.equal(report.sections.find((s) => s.id === 'baseline').emptyText, '没有可展示的基线对比行（未提供或未读取，不代表与标准一致）。');
  assert.equal(report.sections.find((s) => s.id === 'dataGaps').items.length, 6);
  assert.equal(report.verdict.includes('6 项数据缺口'), true);
  assert.equal(report.notices.length, 5);
  assertClean(fs.readFileSync(path.join(dir, out.htmlPath), 'utf8'));
  assertClean(fs.readFileSync(path.join(dir, out.markdownPath), 'utf8'));

  const noneSnap = {
    schemaVersion: 1,
    meta: { id: 'CFG-NONE-01', synthetic: true, source: '合成样例：无活动场景' },
    project: '无活动项目', module: 'SD', scope: '验证未提供活动与基线'
  };
  res = run(CONFIG, ['--snapshot', writeJson(path.join(dir, 'inputs/none.json'), noneSnap)], dir);
  assert.equal(res.status, 0, res.stderr);
  out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'red'); assert.equal(out.snapshotSynthetic, true);
  rs = out.resultSummary;
  assert.deepEqual(rs.counts.activities, { total: 0, read: 0, unavailable: 0, notProvided: 0 });
  assert.deepEqual(out.dataGaps.map((g) => g.code), ['ACTIVITIES_NOT_PROVIDED', 'CHANGES_NOT_PROVIDED', 'BASELINE_NOT_PROVIDED']);
  assert.deepEqual(rs.reasonCodes, ['NO_READABLE_CONFIG', 'ACTIVITIES_NOT_PROVIDED', 'CHANGES_NOT_PROVIDED', 'BASELINE_NOT_PROVIDED']);
  report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.verdict.includes('未取得可读配置内容'), true);
  assert.equal(report.sections.find((s) => s.id === 'activityIndex').rows.length, 0);
  assert.equal(report.sections.find((s) => s.id === 'unreadActivities').items, undefined);
  assert.equal(report.sections.find((s) => s.id === 'dataGaps').items.length, 3);
  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  assert.match(html, /<header class="hero hero-red">/); assert.match(html, /ACTIVITIES_NOT_PROVIDED/); assertClean(html);
  assertClean(fs.readFileSync(path.join(dir, out.markdownPath), 'utf8'));

  const allUnread = {
    schemaVersion: 1,
    meta: { id: 'CFG-UNREAD-01', synthetic: true, source: '合成样例：全部未读取' },
    project: '全部未读取项目', module: 'MM', scope: '验证全部不可用',
    activities: [{ id: 'U-01', name: '未读取活动', status: 'unavailable', note: '未绑定读取能力' }],
    changes: [], baseline: { status: 'notProvided' }
  };
  res = run(CONFIG, ['--snapshot', writeJson(path.join(dir, 'inputs/unread.json'), allUnread)], dir);
  assert.equal(res.status, 0, res.stderr);
  out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'red');
  assert.deepEqual(out.dataGaps.map((g) => g.code), ['ACTIVITY_UNAVAILABLE', 'BASELINE_NOT_READ']);
  assert.deepEqual(out.resultSummary.reasonCodes, ['NO_READABLE_CONFIG', 'ACTIVITY_UNAVAILABLE', 'BASELINE_NOT_READ']);
  assert.deepEqual(out.resultSummary.counts.changes, { provided: true, total: 0, withTransport: 0 });
  report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.activities[0].items.length, 0);
  assert.equal(report.sections.find((s) => s.id === 'activityIndex').rows[0][5], '—');
  assert.equal(report.sections.find((s) => s.id === 'activityIndex').rows[0][7], '—');
});

test('config-doc：完整快照→green、别名 areas/customizing、--id/--root 与显式非合成', (t) => {
  const dir = initProject(t);
  const snap = greenConfig();
  const file = writeJson(path.join(dir, 'inputs/green.json'), snap);
  const res = run(CONFIG, ['--snapshot', file, '--id', 'CUSTOM-CFG-01', '--root', dir], ROOT);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'green'); assert.equal(out.snapshotSynthetic, false);
  assert.equal(out.reportId, 'CUSTOM-CFG-01'); assert.equal(out.snapshotId, 'CFG-GREEN-01');
  assert.equal(out.htmlPath, 'sap-artifacts/config/CUSTOM-CFG-01/CUSTOM-CFG-01-config-doc-zh-CN.html');
  assert.ok(fs.existsSync(path.join(dir, out.htmlPath)));
  assert.equal(out.resultSummary.counts.gaps.total, 0); assert.deepEqual(out.resultSummary.gapCodes, []); assert.deepEqual(out.resultSummary.reasonCodes, []);
  assert.deepEqual(out.dataGaps, []);
  assert.deepEqual(out.resultSummary.counts.activities, { total: 2, read: 2, unavailable: 0, notProvided: 0 });
  assert.deepEqual(out.resultSummary.counts.changes, { provided: true, total: 0, withTransport: 0 });
  assert.deepEqual(out.resultSummary.counts.baseline, { provided: true, status: 'provided', rows: 1 });
  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.id, 'CUSTOM-CFG-01'); assert.equal(report.snapshot.id, 'CFG-GREEN-01'); assert.equal(report.snapshot.synthetic, false);
  assert.equal(report.changesProvided, true); assert.equal(report.changes.length, 0);
  assert.equal(report.sections.find((s) => s.id === 'changes').emptyText, '快照显式提供空变更列表（记录为 0 条）；不能据此推断目标系统没有变更。');
  assert.equal(report.sections.find((s) => s.id === 'verificationSteps').items.length, 6);
  assert.equal(report.sections.find((s) => s.id === 'dataGaps').items.length, 0);
  assert.equal(report.sections.find((s) => s.id === 'activityIndex').rows[1][7], '1');
  const tableSection = report.sections.find((s) => s.id === 'table-1');
  assert.deepEqual(tableSection.columns.map((c) => c.label), ['键', 'BUKRS', 'BUTXT']);
  assert.equal(tableSection.rows[0][1].text, '1000'); assert.equal(tableSection.rows[0][2].text, '示例公司');
  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  assert.match(html, /<header class="hero hero-green">/); assert.doesNotMatch(html, /合成样例数据，仅用于功能验证/); assertClean(html);
  assertClean(fs.readFileSync(path.join(dir, out.markdownPath), 'utf8'));
  const runJson = JSON.parse(fs.readFileSync(path.join(dir, '.sap-workbench/runs', out.runId, 'run.json'), 'utf8'));
  assert.equal(runJson.summary.reportId, 'CUSTOM-CFG-01'); assert.equal(runJson.inputs.snapshotId, 'CFG-GREEN-01'); assert.deepEqual(runJson.warnings, []);
});

test('config-doc：非法参数与非法快照错误码，且不写产物/不建 run', (t) => {
  const empty = tempDir(t);
  writeJson(path.join(empty, 'config.json'), baseConfig());
  let res = run(CONFIG, ['--snapshot', 'config.json'], empty);
  assert.equal(res.status, 1); assert.equal(JSON.parse(res.stderr).error.code, 'NOT_INITIALIZED');
  assert.equal(fs.existsSync(path.join(empty, 'sap-artifacts')), false); assert.equal(fs.existsSync(path.join(empty, '.sap-workbench')), false);

  const dir = initProject(t);
  const validFile = writeJson(path.join(dir, 'inputs/valid.json'), baseConfig());
  const runsBefore = runDirs(dir);
  const outDir = path.join(dir, 'sap-artifacts/config');
  const expectFail = (args, code, label) => {
    const r = run(CONFIG, args, dir);
    assert.equal(r.status, 1, label + ' args=' + args.join(' ') + ' stderr=' + r.stderr);
    const err = JSON.parse(r.stderr);
    assert.equal(err.ok, false); assert.equal(err.error.code, code, label + ': ' + r.stderr);
    assert.ok(err.error.message && err.error.message.length > 0);
    assert.equal(fs.existsSync(outDir), false, label + ' 不得写产物');
  };
  expectFail([], 'SNAPSHOT_REQUIRED', 'missing snapshot');
  expectFail(['--unknown', 'x'], 'INVALID_ARGUMENTS', 'unknown arg');
  expectFail([validFile], 'INVALID_ARGUMENTS', 'positional');
  expectFail(['--snapshot'], 'INVALID_ARGUMENTS', 'missing value');
  expectFail(['--snapshot', 'inputs/valid.json', '--id', '../escape'], 'INVALID_ID', 'id traversal');
  expectFail(['--snapshot', 'inputs/valid.json', '--id', 'a/b'], 'INVALID_ID', 'id slash');
  expectFail(['--snapshot', 'inputs/missing.json'], 'SNAPSHOT_NOT_FOUND', 'not found');
  fs.writeFileSync(path.join(dir, 'inputs/broken.json'), '{ broken');
  expectFail(['--snapshot', 'inputs/broken.json'], 'INVALID_SNAPSHOT_JSON', 'broken json');
  fs.writeFileSync(path.join(dir, 'inputs/array.json'), '[]');
  expectFail(['--snapshot', 'inputs/array.json'], 'INVALID_SNAPSHOT', 'top array');

  const mutations = [
    ['meta deleted', (s) => { delete s.meta; }, 'INVALID_SNAPSHOT_META'],
    ['synthetic missing', (s) => { delete s.meta.synthetic; }, 'INVALID_SNAPSHOT_META'],
    ['synthetic string', (s) => { s.meta.synthetic = 'false'; }, 'INVALID_SNAPSHOT_META'],
    ['meta id traversal', (s) => { s.meta.id = '../escape'; }, 'INVALID_SNAPSHOT_META'],
    ['asOf invalid', (s) => { s.meta.asOf = '2027-02-30'; }, 'INVALID_SNAPSHOT_META'],
    ['schemaVersion missing', (s) => { delete s.schemaVersion; }, 'UNSUPPORTED_SNAPSHOT_VERSION'],
    ['schemaVersion 2', (s) => { s.schemaVersion = 2; }, 'UNSUPPORTED_SNAPSHOT_VERSION'],
    ['project missing', (s) => { delete s.project; }, 'INVALID_SNAPSHOT'],
    ['project empty', (s) => { s.project = '  '; }, 'INVALID_SNAPSHOT'],
    ['module number', (s) => { s.module = 7; }, 'INVALID_SNAPSHOT'],
    ['scope empty', (s) => { s.scope = ''; }, 'INVALID_SNAPSHOT'],
    ['activities not array', (s) => { s.activities = {}; }, 'INVALID_SNAPSHOT'],
    ['activities and areas both', (s) => { s.areas = []; }, 'INVALID_SNAPSHOT'],
    ['activities null', (s) => { s.activities = null; }, 'INVALID_SNAPSHOT'],
    ['duplicate activity id', (s) => { s.activities[1].id = 'A-01'; }, 'INVALID_SNAPSHOT'],
    ['activity id traversal', (s) => { s.activities[0].id = '../escape'; }, 'INVALID_SNAPSHOT'],
    ['activity status invalid', (s) => { s.activities[0].status = 'partial'; }, 'INVALID_SNAPSHOT'],
    ['activity status missing', (s) => { delete s.activities[0].status; }, 'INVALID_SNAPSHOT'],
    ['activity name empty', (s) => { s.activities[0].name = ' '; }, 'INVALID_SNAPSHOT'],
    ['non-read with items', (s) => { s.activities[1].items = [{ name: '不应存在的配置项', value: 'x' }]; }, 'INVALID_SNAPSHOT'],
    ['non-read with tables', (s) => { s.activities[2].tables = [{ table: 'T001' }]; }, 'INVALID_SNAPSHOT'],
    ['items not array', (s) => { s.activities[0].items = {}; }, 'INVALID_SNAPSHOT'],
    ['item not object', (s) => { s.activities[0].items.push('x'); }, 'INVALID_SNAPSHOT'],
    ['item name missing', (s) => { delete s.activities[0].items[0].name; }, 'INVALID_SNAPSHOT'],
    ['item empty object', (s) => { s.activities[0].items.push({}); }, 'INVALID_SNAPSHOT'],
    ['item only name', (s) => { s.activities[0].items.push({ name: '只有名称' }); }, 'INVALID_SNAPSHOT'],
    ['item value empty string', (s) => { s.activities[0].items[0].value = ' '; }, 'INVALID_SNAPSHOT'],
    ['item value array', (s) => { s.activities[0].items[0].value = ['x']; }, 'INVALID_SNAPSHOT'],
    ['tables not array', (s) => { s.activities[0].tables = {}; }, 'INVALID_SNAPSHOT'],
    ['table name missing', (s) => { delete s.activities[0].tables[0].table; }, 'INVALID_SNAPSHOT'],
    ['duplicate table name', (s) => { s.activities[0].tables.push({ table: 't024e', rows: [] }); }, 'INVALID_SNAPSHOT'],
    ['rows not array', (s) => { s.activities[0].tables[0].rows = {}; }, 'INVALID_SNAPSHOT'],
    ['row empty object', (s) => { s.activities[0].tables[0].rows.push({}); }, 'INVALID_SNAPSHOT'],
    ['row fields and values both', (s) => { s.activities[0].tables[0].rows.push({ fields: { A: '1' }, values: { A: '2' } }); }, 'INVALID_SNAPSHOT'],
    ['row fields empty object', (s) => { s.activities[0].tables[0].rows.push({ fields: {} }); }, 'INVALID_SNAPSHOT'],
    ['row value null', (s) => { s.activities[0].tables[0].rows[0].fields.EKORG = null; }, 'INVALID_SNAPSHOT'],
    ['row value object', (s) => { s.activities[0].tables[0].rows[0].fields.EKORG = { x: 1 }; }, 'INVALID_SNAPSHOT'],
    ['row value array', (s) => { s.activities[0].tables[0].rows[0].fields.EKORG = []; }, 'INVALID_SNAPSHOT'],
    ['row empty field name', (s) => { s.activities[0].tables[0].rows[0].fields[''] = 'x'; }, 'INVALID_SNAPSHOT'],
    ['row key object', (s) => { s.activities[0].tables[0].rows[0].key = {}; }, 'INVALID_SNAPSHOT'],
    ['row key empty string', (s) => { s.activities[0].tables[0].rows[0].key = ' '; }, 'INVALID_SNAPSHOT'],
    ['baseline status invalid', (s) => { s.baseline.status = 'read'; }, 'INVALID_SNAPSHOT'],
    ['baseline provided without rows', (s) => { s.baseline.rows = []; }, 'INVALID_SNAPSHOT'],
    ['baseline notProvided with rows', (s) => { s.baseline.status = 'notProvided'; }, 'INVALID_SNAPSHOT'],
    ['baseline row object missing', (s) => { delete s.baseline.rows[0].object; }, 'INVALID_SNAPSHOT'],
    ['baseline row no values', (s) => { delete s.baseline.rows[0].standardValue; delete s.baseline.rows[0].customerValue; }, 'INVALID_SNAPSHOT'],
    ['baseline rows not array', (s) => { s.baseline.rows = {}; }, 'INVALID_SNAPSHOT'],
    ['changes and customizing both', (s) => { s.customizing = []; }, 'INVALID_SNAPSHOT'],
    ['changes not array', (s) => { s.changes = {}; }, 'INVALID_SNAPSHOT'],
    ['change empty object', (s) => { s.changes.push({}); }, 'INVALID_SNAPSHOT'],
    ['change date invalid', (s) => { s.changes[0].date = '2027-02-30'; }, 'INVALID_SNAPSHOT'],
    ['change date number', (s) => { s.changes[0].date = 20270128; }, 'INVALID_SNAPSHOT'],
    ['change oldValue object', (s) => { s.changes[0].oldValue = { x: 1 }; }, 'INVALID_SNAPSHOT'],
    ['change transport empty', (s) => { s.changes[0].transport = ' '; }, 'INVALID_SNAPSHOT'],
    ['verificationSteps not array', (s) => { s.verificationSteps = 'x'; }, 'INVALID_SNAPSHOT'],
    ['verificationSteps empty item', (s) => { s.verificationSteps = ['']; }, 'INVALID_SNAPSHOT'],
    ['too many activities', (s) => { s.activities = Array.from({ length: CONFIG_LIMITS.activities + 1 }, (_, i) => ({ id: 'A' + i, name: '活动', status: 'read' })); }, 'SNAPSHOT_TOO_LARGE'],
    ['too many changes', (s) => { s.changes = Array.from({ length: CONFIG_LIMITS.changes + 1 }, () => ({ note: 'x' })); }, 'SNAPSHOT_TOO_LARGE']
  ];
  let caseNo = 0;
  for (const [label, mutate, code] of mutations) {
    const snap = baseConfig(); mutate(snap);
    const file = writeJson(path.join(dir, 'inputs/invalid-' + (++caseNo) + '.json'), snap);
    expectFail(['--snapshot', path.relative(dir, file)], code, label);
  }
  assert.deepEqual(runDirs(dir), runsBefore, '失败的参数/快照校验不得新增运行证据');
  assert.equal(fs.existsSync(outDir), false);
});

test('config-doc：HTML 转义动态内容且原始文本保留在 JSON', (t) => {
  const dir = initProject(t);
  const xss = baseConfig();
  xss.meta.source = '合成样例：<b>source</b>';
  xss.project = '<script>alert("project")</script>';
  xss.module = '<b>MM</b>';
  xss.scope = '<img src=x onerror=alert(1)>';
  xss.activities[0].name = '<svg/onload=alert(1)>';
  xss.activities[0].path = '<script>alert("path")</script>';
  xss.activities[0].imgActivity = '<b>OX08</b>';
  xss.activities[0].description = '<iframe src="javascript:alert(1)"></iframe>';
  xss.activities[0].note = '<img src=x onerror=alert(2)>';
  xss.activities[0].items[0].name = '<script>alert("item-name")</script>';
  xss.activities[0].items[0].value = '<b>value</b>';
  xss.activities[0].items[0].description = '<img src=x onerror=alert(3)>';
  xss.activities[0].tables[0].table = 'T<script>alert("table")</script>';
  xss.activities[0].tables[0].view = '<b>V</b>';
  xss.activities[0].tables[0].description = '<script>alert("table-desc")</script>';
  xss.activities[0].tables[0].rows[0].key = '<b>key</b>';
  xss.activities[0].tables[0].rows[0].fields.EKORG = '<img src=x onerror=alert(4)>';
  xss.activities[0].tables[0].rows[0].fields['ZZ_<b>F</b>'] = '<script>alert("cell")</script>';
  xss.activities[1].note = '<script>alert("unread")</script>';
  xss.changes[0].object = '<img src=x onerror=alert(5)>';
  xss.changes[0].oldValue = '<script>alert("old")</script>';
  xss.changes[0].newValue = '<b>new</b>';
  xss.changes[0].note = '<img src=x onerror=alert(6)>';
  xss.baseline.rows[0].object = '<script>alert("baseline")</script>';
  xss.baseline.rows[0].customerValue = '<img src=x onerror=alert(7)>';
  xss.verificationSteps = ['<script>alert("step")</script>'];
  const res = run(CONFIG, ['--snapshot', writeJson(path.join(dir, 'inputs/xss.json'), xss)], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  assert.ok(!html.includes('<script>alert'), '不得输出原始 script 标签');
  assert.ok(!/<img\s+src=x/i.test(html), '不得输出原始 img 标签');
  assert.ok(!/<svg/i.test(html), '不得输出原始 svg 标签');
  assert.ok(!html.includes('<iframe'), '不得输出原始 iframe 标签');
  assert.ok(!html.includes('<b>MM</b>')); assert.ok(!html.includes('<b>OX08</b>')); assert.ok(!html.includes('<b>V</b>')); assert.ok(!html.includes('<b>key</b>'));
  assert.ok(html.includes('&lt;script&gt;alert(&quot;project&quot;)&lt;/script&gt;'));
  assert.ok(html.includes('&lt;b&gt;MM&lt;/b&gt;'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(html.includes('&lt;svg/onload=alert(1)&gt;'));
  assert.ok(html.includes('&lt;script&gt;alert(&quot;path&quot;)&lt;/script&gt;'));
  assert.ok(html.includes('&lt;b&gt;OX08&lt;/b&gt;'));
  assert.ok(html.includes('&lt;iframe src=&quot;javascript:alert(1)&quot;&gt;&lt;/iframe&gt;'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(2)&gt;'));
  assert.ok(html.includes('&lt;script&gt;alert(&quot;item-name&quot;)&lt;/script&gt;'));
  assert.ok(html.includes('&lt;b&gt;value&lt;/b&gt;'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(3)&gt;'));
  assert.ok(html.includes('T&lt;script&gt;alert(&quot;table&quot;)&lt;/script&gt;'));
  assert.ok(html.includes('&lt;b&gt;V&lt;/b&gt;'));
  assert.ok(html.includes('&lt;script&gt;alert(&quot;table-desc&quot;)&lt;/script&gt;'));
  assert.ok(html.includes('&lt;b&gt;key&lt;/b&gt;'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(4)&gt;'));
  assert.ok(html.includes('ZZ_&lt;b&gt;F&lt;/b&gt;'));
  assert.ok(html.includes('&lt;script&gt;alert(&quot;cell&quot;)&lt;/script&gt;'));
  assert.ok(html.includes('&lt;script&gt;alert(&quot;unread&quot;)&lt;/script&gt;'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(5)&gt;'));
  assert.ok(html.includes('&lt;script&gt;alert(&quot;old&quot;)&lt;/script&gt;'));
  assert.ok(html.includes('&lt;b&gt;new&lt;/b&gt;'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(6)&gt;'));
  assert.ok(html.includes('&lt;script&gt;alert(&quot;baseline&quot;)&lt;/script&gt;'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(7)&gt;'));
  assert.ok(html.includes('&lt;script&gt;alert(&quot;step&quot;)&lt;/script&gt;'));
  assert.ok(html.includes('&lt;b&gt;source&lt;/b&gt;'));
  assertClean(html);
  assertClean(fs.readFileSync(path.join(dir, out.markdownPath), 'utf8').replace(/<script>alert\("step"\)<\/script>/, ''));
  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.project, xss.project); assert.equal(report.module, xss.module); assert.equal(report.scope, xss.scope);
  assert.equal(report.activities[0].name, xss.activities[0].name);
  assert.equal(report.activities[0].tables[0].table, xss.activities[0].tables[0].table);
  assert.equal(report.activities[0].tables[0].rows[0].fields.EKORG, xss.activities[0].tables[0].rows[0].fields.EKORG);
  assert.equal(report.activities[0].tables[0].rows[0].fields['ZZ_<b>F</b>'], '<script>alert("cell")</script>');
  assert.equal(report.changes[0].oldValue, xss.changes[0].oldValue);
  assert.equal(report.baseline.rows[0].customerValue, xss.baseline.rows[0].customerValue);
  assert.ok(report.dataGaps.some((g) => g.message.includes('<script>alert("unread")</script>')));
  assert.equal(report.verificationSteps[6], '<script>alert("step")</script>');
});

test('语言包：顶层键唯一、直接引用键完整、动态枚举键齐全', () => {
  const langFiles = fs.readdirSync(LANG_DIR).filter((f) => f.endsWith('.json'));
  const seen = new Map();
  for (const file of langFiles) {
    const data = JSON.parse(fs.readFileSync(path.join(LANG_DIR, file), 'utf8'));
    for (const key of Object.keys(data)) {
      assert.equal([...Object.keys(data)].filter((k) => k === key).length, 1);
      assert.ok(!seen.has(key), '顶层语言键重复: ' + key + ' 同时出现在 ' + seen.get(key) + ' 与 ' + file);
      seen.set(key, file);
    }
  }
  assert.equal(seen.get('interfaceSpec'), 'interfaceSpec.json');
  assert.equal(seen.get('configDoc'), 'configDoc.json');
  assert.deepEqual(Object.keys(JSON.parse(fs.readFileSync(path.join(LANG_DIR, 'interfaceSpec.json'), 'utf8'))), ['interfaceSpec']);
  assert.deepEqual(Object.keys(JSON.parse(fs.readFileSync(path.join(LANG_DIR, 'configDoc.json'), 'utf8'))), ['configDoc']);

  const t = createTranslator('zh-CN');
  const files = ['interface-spec.mjs', 'interface-spec-cli.mjs', 'config-doc.mjs', 'config-doc-cli.mjs'];
  const literalKeys = new Set();
  for (const file of files) {
    const src = fs.readFileSync(path.join(LIB, file), 'utf8');
    for (const match of src.matchAll(/\b(?:t|tr)\('([^']+)'/g)) {
      if (match[1].endsWith('.')) continue;
      literalKeys.add(match[1]);
    }
    assert.doesNotMatch(src, /\bt\('[^']*'\s*\+/, file + ' 不得用 t(字面量+变量) 拼接动态键（契约测试会误判缺键）');
  }
  assert.ok(literalKeys.size >= 100, '两技能直接引用的语言键应足够多: ' + literalKeys.size);
  for (const key of literalKeys) assert.equal(t.has(key), true, '缺少语言键: ' + key);

  for (const dir of DIRECTIONS) assert.equal(t.has('interfaceSpec.directions.' + dir), true);
  for (const level of FINDING_LEVELS) assert.equal(t.has('interfaceSpec.levels.' + level), true);
  for (const family of TYPE_FAMILIES) assert.equal(t.has('interfaceSpec.typeFamilies.' + family), true);
  for (const code of FINDING_CODES) for (const field of ['title', 'message']) assert.equal(t.has('interfaceSpec.findings.' + code + '.' + field), true, code + '.' + field);
  for (const section of ['overview', 'mappingTable', 'sourceUsage', 'validationFindings', 'unresolved', 'assumptions']) for (const field of ['title', 'description', 'empty']) assert.equal(t.has('interfaceSpec.sections.' + section + '.' + field), true, section + '.' + field);
  for (const key of ['ruleCode', 'level', 'targetField', 'sourceField', 'mapping']) assert.equal(t.has('interfaceSpec.findingMeta.' + key), true);
  for (const kpi of ['targetCoverage', 'requiredGap', 'sourceUnmapped', 'typeRisk', 'fixed', 'unresolved']) for (const field of ['label', 'note']) assert.equal(t.has('interfaceSpec.kpis.' + kpi + '.' + field), true);
  for (const key of ['mapped', 'fixed', 'missingRequired', 'missingOptional']) assert.equal(t.has('interfaceSpec.statusLabels.' + key), true);
  for (const key of ['used', 'unusedRequired', 'unusedOptional']) assert.equal(t.has('interfaceSpec.usage.' + key), true);
  for (const key of ['readOnly', 'snapshotScope', 'heuristic', 'noTransform', 'notImplemented']) assert.equal(t.has('interfaceSpec.notices.' + key), true);

  for (const status of ACTIVITY_STATUSES) assert.equal(t.has('configDoc.status.' + status), true);
  for (const status of BASELINE_STATUSES) assert.equal(t.has('configDoc.baselineStatus.' + status), true);
  for (const code of GAP_CODES) for (const field of ['title', 'message']) assert.equal(t.has('configDoc.gaps.' + code + '.' + field), true, code + '.' + field);
  for (const section of ['overview', 'activityIndex', 'items', 'unreadActivities', 'baseline', 'dataGaps', 'verificationSteps']) for (const field of ['title', 'description', 'empty']) assert.equal(t.has('configDoc.sections.' + section + '.' + field), true, section + '.' + field);
  for (const field of ['title', 'description']) assert.equal(t.has('configDoc.sections.changes.' + field), true);
  for (const field of ['emptyNone', 'emptyNotProvided']) assert.equal(t.has('configDoc.sections.changes.' + field), true);
  for (const key of ['overviewItem', 'overviewValue', 'activityId', 'activityName', 'status', 'imgActivity', 'path', 'items', 'tables', 'rows', 'note', 'activity', 'name', 'value', 'description', 'key', 'transport', 'owner', 'date', 'object', 'oldValue', 'newValue', 'standardValue', 'customerValue']) assert.equal(t.has('configDoc.columns.' + key), true, key);
  for (const kpi of ['activities', 'items', 'tables', 'changes', 'baseline', 'gaps']) for (const field of ['label']) assert.equal(t.has('configDoc.kpis.' + kpi + '.' + field), true, kpi);
  for (const kpi of ['activities', 'items', 'tables', 'changes', 'gaps']) assert.equal(t.has('configDoc.kpis.' + kpi + '.note'), true, kpi);
  for (const field of ['note', 'noteMissing']) assert.equal(t.has('configDoc.kpis.changes.' + field), true);
  for (const field of ['noteProvided', 'noteMissing']) assert.equal(t.has('configDoc.kpis.baseline.' + field), true);
  for (const key of ['title', 'description', 'empty']) assert.equal(t.has('configDoc.tableSection.' + key), true);
  for (const key of ['step', 'one', 'two', 'three', 'four', 'five', 'six']) assert.equal(t.has('configDoc.steps.' + key), true);
  for (const key of ['readOnly', 'snapshotScope', 'missingNotDefault', 'noLive', 'notImplemented']) assert.equal(t.has('configDoc.notices.' + key), true);
  for (const key of ['activityId', 'table']) assert.equal(t.has('configDoc.findingMeta.' + key), true);
});

test('技能契约：interface-spec 与 config-doc 的 SKILL.md/skill.yaml 符合 v0.7.0 要求', () => {
  const expected = {
    'interface-spec': { stage: 'explore', stem: 'interfaces', report: 'interface-spec' },
    'config-doc': { stage: 'realize', stem: 'config', report: 'config-doc' }
  };
  for (const [name, meta] of Object.entries(expected)) {
    const skillText = fs.readFileSync(path.join(ROOT, '.agents/skills', name, 'SKILL.md'), 'utf8');
    const match = skillText.match(/^---\n([\s\S]*?)\n---\n/);
    assert.ok(match, name + ' 缺少 frontmatter');
    const fm = parseYaml(match[1]);
    assert.deepEqual(Object.keys(fm).sort(), ['description', 'name']);
    assert.equal(fm.name, name);
    assert.ok(fm.description.length >= 50 && fm.description.length <= 1000, name + ' description 长度=' + fm.description.length);
    assert.ok(skillText.split('\n').length <= 500, name + ' SKILL.md 行数');
    assert.match(skillText, /AGENT\.md/); assert.match(skillText, /routing\.md/);
    assert.match(skillText, /schemaVersion: 1/);
    assert.match(skillText, /错误码/); assert.match(skillText, /范围限制/); assert.match(skillText, /合成/);
    assert.match(skillText, /不连接 SAP/);
    assert.doesNotMatch(skillText, /mcp__[a-z]/i);
    const manifest = parseYaml(fs.readFileSync(path.join(ROOT, '.agents/skills', name, 'skill.yaml'), 'utf8'));
    assert.equal(manifest.name, name); assert.equal(manifest.version, '0.7.0'); assert.equal(manifest.stage, meta.stage);
    assert.ok(manifest.summary.length > 0 && manifest.description.length > 0);
    assert.deepEqual(manifest.capabilities, { required: [], optional: [] });
    assert.ok(Array.isArray(manifest.hostRequirements) && manifest.hostRequirements.includes('file-read') && manifest.hostRequirements.includes('file-write') && manifest.hostRequirements.includes('terminal'));
    assert.deepEqual(manifest.dependsOn, ['sap-setup']);
    assert.ok(manifest.snapshotSchema.length > 0);
    assert.equal(manifest.produces.length, 3);
    assert.ok(manifest.artifacts.some((a) => a.includes('sap-artifacts/' + meta.stem + '/<id>/<id>-' + meta.report + '-zh-CN.html')));
    assert.ok(manifest.artifacts.some((a) => a.endsWith('.md')) && manifest.artifacts.some((a) => a.endsWith('.json')));
    assert.ok(manifest.commands[0].includes('.agents/skills/' + name + '/scripts/' + name + '.mjs'));
    assert.ok(manifest.commands[0].includes('--snapshot'));
    assert.ok(Array.isArray(manifest.notIncluded) && manifest.notIncluded.length >= 3);
    for (const key of ['name', 'version', 'stage', 'summary', 'description', 'capabilities', 'hostRequirements', 'dependsOn', 'snapshotSchema', 'produces', 'artifacts', 'commands', 'notIncluded', 'references']) assert.ok(key in manifest, name + ' 缺少 manifest 字段 ' + key);
    for (const ref of manifest.references) assert.ok(fs.existsSync(path.resolve(path.join(ROOT, '.agents/skills', name), ref)), name + ' 引用不存在: ' + ref);
    const script = fs.readFileSync(path.join(ROOT, '.agents/skills', name, 'scripts', name + '.mjs'), 'utf8');
    assert.match(script, new RegExp('run' + (name === 'interface-spec' ? 'InterfaceSpecCli' : 'ConfigDocCli')));
    assert.doesNotMatch(skillText, /sc4sap|superclaude|CLAUDE_PLUGIN_ROOT/i);
  }
  for (const file of ['interface-spec.mjs', 'interface-spec-cli.mjs', 'config-doc.mjs', 'config-doc-cli.mjs']) {
    const src = fs.readFileSync(path.join(LIB, file), 'utf8');
    assert.doesNotMatch(src, /mcp__[a-z]/i, file); assert.doesNotMatch(src, /sc4sap|superclaude|CLAUDE_PLUGIN_ROOT/i, file);
    for (const match of src.matchAll(/from\s+'([^']+)'/g)) assert.ok(match[1].startsWith('./') || match[1].startsWith('node:'), file + ' 只允许 Node 内置与既有 lib 相对导入: ' + match[1]);
  }
});
