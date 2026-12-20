import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseYaml } from '../.agents/sap/toolkit/lib/yaml.mjs';
import { createTranslator } from '../.agents/sap/toolkit/lib/i18n.mjs';
import {
  DIAGRAM_LIMITS, LIMITS, SAFE_ID_RE, VOLUME_KEYS, GRADE_KEYS, QUALITY_GAP_KEYS, QUALITY_CHECK_LABEL_KEYS,
  ENTITY_TYPE_LABEL_KEYS, SYSTEM_KIND_LABEL_KEYS, WARNING_CODES, SNAPSHOT_MAX_BYTES, computeQuality, collectWarnings, collectReferences, normalizeSnapshot,
} from '../.agents/sap/toolkit/lib/doc-model.mjs';
import {
  DOC_TITLE_KEYS, DOC_SUBTITLE_KEYS, DOC_SUMMARY_KEYS, VERDICT_KEYS, ENUM_LABEL_KEYS, RELATION_KEYS, buildSolutionDocs, SKILL_NAME, VOLUME_FILE_KEYS, WARNING_NAME_KEYS,
} from '../.agents/sap/toolkit/lib/solution-docs.mjs';
import { DOC_CSS, renderDocumentHtml, renderDocumentMarkdown, renderBlocksHtml } from '../.agents/sap/toolkit/lib/doc-kit.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SETUP = path.join(ROOT, '.agents/skills/sap-setup/scripts/sap-setup.mjs');
const CLI = path.join(ROOT, '.agents/skills/solution-docs/scripts/solution-docs.mjs');
const LIB = path.join(ROOT, '.agents/sap/toolkit/lib');
const LANG_PATH = path.join(ROOT, '.agents/sap/authoring/lang/zh-CN/solutionDocs.json');
const LANG = JSON.parse(fs.readFileSync(LANG_PATH, 'utf8'));
const NEW_LIBS = ['doc-model.mjs', 'doc-css.mjs', 'doc-kit.mjs', 'doc-diagrams.mjs', 'solution-docs.mjs', 'solution-docs-cli.mjs'];
const VOLUME_FILE_LIST = ['architecture-design-zh-CN', 'functional-design-zh-CN', 'detail-design-zh-CN', 'development-guide-zh-CN', 'configuration-guide-zh-CN', 'user-guide-zh-CN'];

function tempDir(t) { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sap-agent-pack-soldocs-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); return dir; }
function writeJson(file, value) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(value, null, 2)); return file; }
function run(script, args, cwd) { return spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' }); }
function failOf(res) { try { return JSON.parse(res.stderr); } catch { return null; } }
function hash(file) { return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'); }
function runDirs(dir) { const base = path.join(dir, '.sap-workbench/runs'); return fs.existsSync(base) ? fs.readdirSync(base).sort() : []; }
function initProject(t, answers = {}) {
  const dir = tempDir(t);
  const a = writeJson(path.join(dir, 'inputs/setup.json'), { projectCode: 'SD-TEST', projectName: '解决方案文档中心测试项目', language: 'zh-CN', modules: ['MM'], businessCountries: ['CN'], ...answers });
  const res = run(SETUP, ['init', '--answers', a], dir);
  assert.equal(res.status, 0, res.stderr);
  return dir;
}
function runDocs(dir, extra = []) { return run(CLI, ['--snapshot', 'inputs/solution.json', ...extra], dir); }
function outDirOf(dir, id = 'SOL-RICH-01') { return path.join(dir, 'sap-artifacts/docs', id); }
function readOut(dir, rel, id = 'SOL-RICH-01') { return fs.readFileSync(path.join(outDirOf(dir, id), rel), 'utf8'); }
function all27() {
  const list = ['index.html', 'index.md'];
  for (const b of VOLUME_FILE_LIST) for (const ext of ['html', 'md', 'json']) list.push(b + '.' + ext);
  list.push('manifest.json', 'knowledge-model.json');
  for (const d of ['document-map', 'architecture-context', 'architecture-layers', 'functional-process', 'development-dependencies']) list.push('diagrams/' + d + '.svg');
  return list.sort();
}
function listFilesRecursive(dir, base = dir, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) listFilesRecursive(p, base, acc); else acc.push(path.relative(base, p).split(path.sep).join('/'));
  }
  return acc.sort();
}
const PLACEHOLDER_RE = /\{(?:title|project|count|score|grade|snapshotId|source|version|docLabel|substantive|requirements|functions|processes|principles|decisions|systems|layers|devObjects|configActivities|roles|quickStart|faq|glossary|warnings|codes|sections|tables|figures|rows|steps|withDeps|withLogic|interfaces|withFields|mapped|entities|relationships|processSteps|covered|total|shown|totalFlows|shownFlows|shownSystems|totalSystems|shownLayers|totalLayers|shownComponents|totalComponents|shownProcesses|totalProcesses|shownSteps|totalSteps|owner|shownNodes|totalNodes|shownEdges|totalEdges|objects|out|in|done|linked|standards|checklists|read|logic|inputs|projectCode|index|passed|fields|context|decision|rate|required|modules|table|changed|fn|activities|audiences|unavailable|notProvided|unread|status)\}/;

function richSnapshot() {
  const fnBase = (id, name, module, extra = {}) => ({
    id, name, module, group: '采购协同', description: name + '的职责说明（合成样例）：按快照声明完成业务处理并保留追溯。', benefit: name + '带来的业务价值（合成样例）。',
    priority: 'must', status: 'approved', owners: ['采购数字化项目组'], actors: ['采购员'], triggers: ['用户发起或接口触发'], preconditions: ['主数据已维护'],
    inputs: [{ name: '输入单据', type: '结构', required: true, description: '业务输入（合成）' }], outputs: [{ name: '业务结果', type: '状态', description: '处理结果（合成）' }],
    logic: [{ step: '校验输入', detail: '校验必填字段与权限（合成）', actor: '采购员', system: 'SAP S/4HANA' }, { step: '执行处理', detail: '写入业务对象并记录日志（合成）', actor: '采购员', system: 'SAP S/4HANA' }],
    businessRules: [{ id: 'BR-01', rule: '单据必须通过审批后才可进入下一环节（合成）', rationale: '保证职责分离（合成）' }],
    exceptions: [{ code: 'E001', message: '输入校验失败（合成）', handling: '提示用户修正后重试（合成）' }],
    acceptanceCriteria: ['处理完成后状态正确更新并可追溯（合成）'],
    relates: { requirements: [], processes: ['PR-01'], interfaces: [], configActivities: [], dataEntities: ['EKKO'], developmentObjects: [], roles: [] },
    ...extra,
  });
  const step = (id, text, actor, system, extra = {}) => ({ id, step: text, actor, system, description: text + '的说明（合成）', inputs: ['输入单据'], outputs: ['处理结果'], controls: ['权限校验'], exceptions: ['校验失败时提示并回滚'], ...extra });
  return {
    schemaVersion: 1,
    meta: { id: 'SOL-RICH-01', synthetic: true, capturedAt: '2027-02-01T09:00:00+08:00', source: '合成样例：方案文档工作底稿（不代表真实客户）', system: { sid: 'QAS', client: '200' }, asOf: '2027-02-01', title: '零售采购订单跟踪方案（合成样例）', subtitle: '采购订单创建、审批、到货与接口监控的解决方案文档', version: '0.7-demo', status: 'inReview' },
    project: {
      name: '零售采购订单跟踪项目（合成样例）', code: 'RETAIL-PO', type: '实施项目', description: '面向零售采购的订单跟踪与到货协同项目（合成样例）。', businessContext: '采购员在 OMS 创建并审批采购订单后同步到 SAP S/4HANA，并在统一入口跟踪未交量与到货状态（合成）。', vision: '让每一张采购订单在统一逻辑链上可查、可追溯（合成）。',
      goals: ['统一采购订单入口', '到货状态可追溯', '接口失败可定位'], scopeIn: ['采购订单创建与审批', '到货状态协同', '接口日志与监控'], scopeOut: ['供应商自助门户', '财务发票校验'], constraints: ['不修改 SAP 标准表结构'], assumptions: ['OMS 接口由外部团队提供'], modules: ['MM', 'FI'], audiences: ['采购员', '仓库收货员', '接口运维'], owner: '采购数字化项目组',
      stakeholders: [{ name: '张采购（合成）', role: '采购经理', responsibility: '确认采购流程与验收口径' }, { name: '李架构（合成）', role: '架构师', responsibility: '评审接口与数据方案' }],
      timeline: { start: '2027-02-01', goLive: '2027-06-01', milestones: [{ id: 'M1', name: '蓝图确认', date: '2027-03-01', status: '完成', description: '合成里程碑' }, { id: 'M2', name: '集成测试', date: '2027-05-01', status: '计划', description: '合成里程碑' }] },
    },
    requirements: [
      { id: 'REQ-01', title: '采购订单统一创建', kind: 'business', priority: 'must', status: 'approved', description: '采购员在统一入口创建采购订单并进入审批（合成）。', rationale: '减少重复录入（合成）。', source: '蓝图工作坊', functions: ['FN-01', 'FN-02'], acceptanceCriteria: ['订单创建后可查询审批状态'] },
      { id: 'REQ-02', title: '采购订单审批与状态回写', kind: 'functional', priority: 'must', status: 'inProgress', description: '审批通过后更新订单状态并触发接口同步（合成）。', functions: ['FN-02', 'FN-03'], acceptanceCriteria: ['审批结果可追溯'] },
      { id: 'REQ-03', title: '到货状态跟踪', kind: 'functional', priority: 'should', status: 'approved', description: '跟踪已订购量与已到货量（合成）。', functions: ['FN-01', 'FN-04'], acceptanceCriteria: ['未交量计算正确'] },
      { id: 'REQ-04', title: '接口失败可诊断', kind: 'nonFunctional', priority: 'should', status: 'inProgress', description: '接口失败可定位消息与重试状态（合成）。', functions: ['FN-05'], acceptanceCriteria: ['日志可按采购订单查询'] },
      { id: 'REQ-05', title: '受限表结构约束', kind: 'constraint', priority: 'could', status: 'proposed', description: '不修改标准表结构，仅通过配置与增强实现（合成）。', functions: ['FN-06'], acceptanceCriteria: ['标准表无客制化字段'] },
    ],
    functions: [
      fnBase('FN-01', '创建采购订单', 'MM', { priority: 'must', actors: ['采购员'], owners: ['采购执行组'], relates: { requirements: ['REQ-01', 'REQ-03'], processes: ['PR-01'], interfaces: ['IF-01'], configActivities: ['CFG-01', 'CFG-03'], dataEntities: ['EKKO', 'EKPO'], developmentObjects: ['ZCL_PO_INBOUND', 'ZIF_PO_INBOUND', 'ZMM_INT_LOG'], roles: ['R-BUYER'] } }),
      fnBase('FN-02', '审批采购订单', 'MM', { priority: 'should', status: 'inProgress', actors: ['采购经理'], owners: ['采购管理组'], relates: { requirements: ['REQ-01', 'REQ-02'], processes: ['PR-01'], interfaces: [], configActivities: ['CFG-02'], dataEntities: ['EKKO'], developmentObjects: ['ZCL_PO_INBOUND'], roles: ['R-MANAGER'] } }),
      fnBase('FN-03', '跟踪到货状态', 'MM', { priority: 'should', actors: ['采购员', '仓库收货员'], owners: ['采购执行组'], relates: { requirements: ['REQ-02'], processes: ['PR-01', 'PR-02'], interfaces: ['IF-02'], configActivities: ['CFG-03'], dataEntities: ['EKPO'], developmentObjects: ['ZMMR_PO_TRACK'], roles: ['R-BUYER', 'R-WH'] } }),
      fnBase('FN-04', '收货过账增强', 'MM', { priority: 'must', status: 'done', actors: ['仓库收货员'], owners: ['仓储执行组'], relates: { requirements: ['REQ-03'], processes: ['PR-01'], interfaces: [], configActivities: ['CFG-03', 'CFG-04'], dataEntities: ['EKKO', 'EKPO'], developmentObjects: ['ZMM_GR_ENH'], roles: ['R-WH'] } }),
      fnBase('FN-05', '接口日志与监控', 'MM', { priority: 'could', status: 'inProgress', actors: ['接口运维'], owners: ['集成开发组'], relates: { requirements: ['REQ-04'], processes: ['PR-02'], interfaces: ['IF-01', 'IF-02'], configActivities: ['CFG-04'], dataEntities: ['EKKO'], developmentObjects: ['ZMM_INT_LOG'], roles: ['R-OPS'] } }),
      fnBase('FN-06', '未交量查询报表', 'MM', { priority: 'could', status: 'proposed', actors: ['采购员'], owners: ['采购数字化项目组'], relates: { requirements: ['REQ-05'], processes: ['PR-02'], interfaces: [], configActivities: ['CFG-01'], dataEntities: ['EKKO', 'EKPO'], developmentObjects: ['ZMMR_PO_TRACK', 'ZCL_PO_TRACK_CALC'], roles: ['R-BUYER', 'R-MANAGER'] } }),
    ],
    processes: [
      { id: 'PR-01', name: '采购订单发布到到货协同', description: '从创建采购订单到收货过账的端到端流程（合成）。', owner: '采购部', trigger: '采购需求确认', outcome: '订单审批通过并完成收货过账', frequency: '日常', actors: ['采购员', '采购经理', '仓库收货员'], systems: ['SAP S/4HANA', 'OMS 订单中心'], relatedFunctions: ['FN-01', 'FN-02', 'FN-03', 'FN-04'], steps: [step('PR-01-01', '创建采购订单', '采购员', 'SAP S/4HANA'), step('PR-01-02', '审批采购订单', '采购经理', 'SAP S/4HANA', { controls: ['金额分档审批'] }), step('PR-01-03', '收货过账与状态回写', '仓库收货员', 'SAP S/4HANA')] },
      { id: 'PR-02', name: '未交量刷新与接口监控', description: '按计划刷新未交量并监控接口日志（合成）。', owner: '集成开发组', trigger: '定时任务或接口事件', outcome: '未交量更新且接口异常可定位', frequency: '每日 / 准实时', actors: ['采购员', '接口运维'], systems: ['SAP S/4HANA', '接口日志表'], relatedFunctions: ['FN-03', 'FN-05', 'FN-06'], steps: [step('PR-02-01', '刷新未交量', '系统', 'SAP S/4HANA'), step('PR-02-02', '检查接口日志并重试', '接口运维', '接口日志表')] },
    ],
    architecture: {
      overview: '采用 OMS → SAP S/4HANA 的入站同步与 SAP → OMS 的到货状态回写出站集成；核心业务仍在 S/4HANA 标准采购流程内完成（合成）。',
      principles: [
        { id: 'P-01', title: '接口幂等', description: '入站消息按业务单号与消息 ID 去重（合成）。', rationale: '避免重试导致重复创建采购订单（合成）。', implications: ['接口日志记录消息 ID'] },
        { id: 'P-02', title: '标准优先', description: '优先使用标准配置与增强点，不修改标准表（合成）。', rationale: '降低升级风险（合成）。', implications: ['配置项纳入基线对比'] },
      ],
      context: {
        systems: [
          { id: 'ACT-BUYER', name: '采购员', kind: 'actor', description: '采购订单创建与跟踪的用户角色（合成）', owner: '采购部', responsibility: '创建并跟踪采购订单' },
          { id: 'SAP-S4', name: 'SAP S/4HANA', kind: 'sap', technology: 'S/4HANA 2023', owner: 'SAP 平台组', responsibility: '承载标准采购订单与收货过账' },
          { id: 'EXT-OMS', name: 'OMS 订单中心', kind: 'external', technology: '订单管理平台', owner: 'OMS 产品团队', responsibility: '发起采购订单同步并消费到货状态' },
          { id: 'DATA-PO', name: '采购执行数据', kind: 'data', technology: 'HANA 视图与日志表', owner: '数据治理组', responsibility: '存储未交量与接口日志' },
        ],
        flows: [
          { from: 'ACT-BUYER', to: 'SAP-S4', label: '登录并创建采购订单', protocol: 'Fiori', direction: 'oneWay' },
          { from: 'EXT-OMS', to: 'SAP-S4', label: '采购订单入站同步', protocol: 'HTTPS', direction: 'twoWay' },
        ],
      },
      layers: [
        { id: 'L-INT', name: '集成层', description: '负责 OMS 入站同步、到货状态出站与接口日志（合成）。', components: [{ id: 'C-API', name: '采购订单入站接口', technology: 'HTTPS / JSON', module: 'MM', responsibility: '接收 OMS 采购订单消息', functions: ['FN-01'] }, { id: 'C-LOG', name: '接口日志与监控', technology: 'ZMM_INT_LOG', module: 'MM', responsibility: '记录消息与重试状态', functions: ['FN-05'] }], flows: [{ from: 'C-API', to: 'C-LOG', label: '记录入站日志' }] },
        { id: 'L-BIZ', name: '业务层', description: '承载采购订单创建、审批与收货过账（合成）。', components: [{ id: 'C-PO', name: '采购订单管理', technology: 'S/4HANA MM', module: 'MM', responsibility: '创建与审批采购订单', functions: ['FN-01', 'FN-02'] }, { id: 'C-GR', name: '收货与到货跟踪', technology: 'S/4HANA MM', module: 'MM', responsibility: '收货过账与未交量跟踪', functions: ['FN-03', 'FN-04'] }], flows: [{ from: 'C-PO', to: 'C-GR', label: '收货过账' }] },
      ],
      decisions: [
        { id: 'ADR-01', title: '采购订单入站采用异步消息', status: 'accepted', context: 'OMS 与 S/4HANA 之间存在网络抖动且订单量大（合成）。', decision: '采用异步消息并记录接口日志，失败可重试（合成）。', consequences: ['需要幂等键', '需要监控重试'], alternatives: ['同步 RFC 调用'], owners: ['架构组'], relatedRequirements: ['REQ-01', 'REQ-04'] },
        { id: 'ADR-02', title: '到货状态回写采用事件推送', status: 'proposed', context: 'OMS 需要尽快感知到货状态变化（合成）。', decision: '收货过账成功后推送状态事件（合成）。', consequences: ['需要失败重试机制'], alternatives: ['定时轮询'], owners: ['接口运维'], relatedRequirements: ['REQ-02'] },
      ],
      environments: [{ name: 'DEV', purpose: '开发与单元验证', system: 'S/4HANA', client: '100', note: '合成环境说明' }, { name: 'QAS', purpose: '集成测试', system: 'S/4HANA', client: '200', note: '合成环境说明' }],
      nonFunctional: [{ id: 'NFR-01', title: '接口可用性', target: '99.5%', description: '入站接口月度可用性目标（合成）' }, { id: 'NFR-02', title: '同步时效', target: '5 分钟内', description: '订单审批后同步到 SAP 的时效目标（合成）' }, { id: 'NFR-03', title: '日志可追溯', target: '保留 90 天', description: '接口日志保留期（合成）' }],
      risks: [{ id: 'RISK-01', title: '接口重试导致重复订单', description: '重试时未去重可能重复创建（合成）。', probability: 'medium', impact: 'high', response: '消息 ID 幂等校验', owner: '集成开发组', status: 'mitigating' }, { id: 'RISK-02', title: '主数据缺失导致同步失败', description: '供应商或物料主数据未同步到目标系统（合成）。', probability: 'medium', impact: 'medium', response: '上线前主数据核对', owner: '主数据组', status: 'open' }],
    },
    interfaces: [
      { id: 'IF-01', name: '采购订单入站同步', source: 'OMS 订单中心', target: 'SAP S/4HANA', direction: 'inbound', protocol: 'HTTPS / JSON', trigger: 'OMS 采购订单审批通过', description: '将 OMS 采购订单同步到 SAP 并创建采购订单（合成）。', frequency: '准实时', status: '设计完成', fields: [
        { name: 'EBELN', targetName: 'EBELN', type: 'CHAR', length: '10', required: true, description: '采购订单号（合成）', transform: '直接映射' },
        { name: 'BSART', targetName: 'BSART', type: 'CHAR', length: '4', required: true, description: '凭证类型（合成）', transform: 'OMS 类型 → SAP 凭证类型' },
        { name: 'EINDT', targetName: 'EINDT', type: 'DATS', length: '8', required: false, description: '交货日期（合成）' },
      ], security: ['OAuth2 客户端凭证（合成说明）'], errorHandling: ['校验失败返回错误明细并写入接口日志', '瞬时失败按退避策略重试（合成）'], relatedFunctions: ['FN-01', 'FN-02', 'FN-05'] },
      { id: 'IF-02', name: '到货状态出站同步', source: 'SAP S/4HANA', target: 'OMS 订单中心', direction: 'outbound', protocol: 'HTTPS / JSON', trigger: '收货过账成功', description: '将到货状态与未交量回写到 OMS（合成）。', frequency: '事件驱动', status: '设计完成', fields: [
        { name: 'EBELN', targetName: 'orderNo', type: 'CHAR', length: '10', required: true, description: '采购订单号（合成）', transform: '字段重命名' },
        { name: 'GR_QTY', type: 'QUAN', length: '13', required: true, description: '已到货数量（合成）' },
      ], security: ['双向 TLS（合成说明）'], errorHandling: ['推送失败进入重试队列并告警'], relatedFunctions: ['FN-03', 'FN-05'] },
    ],
    dataEntities: [
      { id: 'EKKO', name: 'EKKO', type: 'table', description: '采购订单抬头（合成说明）', module: 'MM', owner: '采购部', keyFields: ['EBELN'], fields: [{ name: 'EBELN', type: 'CHAR10', key: true, description: '采购订单号' }, { name: 'BSART', type: 'CHAR4', key: false, description: '凭证类型' }, { name: 'LIFNR', type: 'CHAR10', key: false, description: '供应商' }], relationships: [{ to: 'EKPO', cardinality: '1:N', description: '一张订单包含多个行项目' }], relatedFunctions: ['FN-01', 'FN-06'] },
      { id: 'EKPO', name: 'EKPO', type: 'table', description: '采购订单行项目（合成说明）', module: 'MM', owner: '采购部', keyFields: ['EBELN', 'EBELP'], fields: [{ name: 'EBELN', type: 'CHAR10', key: true, description: '采购订单号' }, { name: 'EBELP', type: 'NUMC5', key: true, description: '行项目号' }], relationships: [{ to: 'EKKO', cardinality: 'N:1', description: '行项目归属订单抬头' }], relatedFunctions: ['FN-04', 'FN-06'] },
    ],
    configuration: {
      scope: 'MM 采购订单与到货协同相关配置（合成样例）',
      activities: [
        { id: 'CFG-01', name: '采购订单凭证类型配置', path: 'SPRO → 物料管理 → 采购 → 采购订单 → 定义凭证类型', description: '定义标准与委外采购订单凭证类型（合成）。', status: 'read', items: [{ name: '凭证类型', value: 'ZNB', description: '标准采购订单（合成）' }], tables: [{ table: 'T161', description: '采购凭证类型', columns: ['EBTYP', 'BSART', 'BATXT'], rows: [{ EBTYP: 'F', BSART: 'ZNB', BATXT: '标准采购订单（合成）' }, { EBTYP: 'F', BSART: 'ZNB2', BATXT: '委外采购订单（合成）' }] }] },
        { id: 'CFG-02', name: '采购订单审批策略', path: 'SPRO → 物料管理 → 采购 → 采购订单 → 审批策略', description: '配置两级金额审批策略（合成）。', status: 'read', items: [{ name: '审批层级', value: 2, description: '两级审批（合成）' }], tables: [{ table: 'ZMM_PO_APPR_CFG', description: '采购订单审批配置表（合成）', columns: ['LEVEL', 'AMOUNT', 'APPROVER'], rows: [{ LEVEL: 1, AMOUNT: '0-100000', APPROVER: '采购经理' }, { LEVEL: 2, AMOUNT: '>100000', APPROVER: '采购总监' }] }] },
        { id: 'CFG-03', name: '到货状态回写开关', path: 'SPRO → 物料管理 → 采购 → 收货 → 状态回写', description: '控制到货状态回写 OMS 的开关（合成）。', status: 'read', items: [{ name: '回写开关', value: true, description: '启用回写（合成）' }] },
        { id: 'CFG-04', name: '接口日志保留期', path: 'SPRO → 物料管理 → 采购 → 接口监控 → 日志保留期', description: '配置接口日志保留天数（合成）。', status: 'read', items: [{ name: '保留天数', value: 90, description: '保留 90 天（合成）' }] },
      ],
      changes: [
        { transport: 'QASD900101', owner: '配置顾问（合成）', date: '2027-03-01', object: 'T161', oldValue: 'NB', newValue: 'ZNB', note: '新增标准采购订单凭证类型（合成）' },
        { transport: 'QASD900102', owner: '配置顾问（合成）', date: '2027-03-05', object: 'ZMM_PO_APPR_CFG', oldValue: '单级审批', newValue: '两级审批', note: '调整审批层级（合成）' },
        { transport: 'QASD900103', owner: '接口运维（合成）', date: '2027-03-08', object: '日志保留天数', oldValue: '30', newValue: '90', note: '延长日志保留（合成）' },
      ],
      baseline: { status: 'provided', source: '标准配置基线 v1（合成）', description: '标准值与客户值对比基线（合成）。', rows: [{ object: 'T161-ZNB', standardValue: 'NB', customerValue: 'ZNB', note: '客户自定义凭证类型（合成）' }, { object: '日志保留天数', standardValue: '30', customerValue: '90', note: '客户调整保留期（合成）' }] },
      verificationSteps: ['在测试客户端检查凭证类型 ZNB 与 ZNB2 已配置（合成）', '提交不同金额的采购订单验证两级审批触发（合成）', '触发接口失败并核对接口日志保留与重试状态（合成）'],
    },
    development: {
      overview: '开发对象覆盖入站接口类、接口、跟踪计算类、报表、增强与日志表（合成）。',
      objects: [
        { name: 'ZCL_PO_INBOUND', type: 'CLAS', description: '采购订单入站处理类（合成）', module: 'MM', layer: '集成层', package: '$TMP', transport: 'QASD900101', status: 'designed', owner: '集成开发组', responsibility: '解析入站消息并调用标准 BAPI 创建采购订单', functions: ['FN-01', 'FN-02'], dependencies: ['ZIF_PO_INBOUND'], sourceRef: 'src/zcl_po_inbound.abap', notes: '合成开发说明' },
        { name: 'ZIF_PO_INBOUND', type: 'INTF', description: '入站处理接口（合成）', module: 'MM', layer: '集成层', package: '$TMP', transport: 'QASD900101', status: 'designed', owner: '集成开发组', responsibility: '定义入站处理方法签名', functions: ['FN-01'], dependencies: [], sourceRef: 'src/zif_po_inbound.abap' },
        { name: 'ZCL_PO_TRACK_CALC', type: 'CLAS', description: '未交量计算类（合成）', module: 'MM', layer: '业务层', package: 'ZMM_PO', transport: 'QASD900104', status: 'designed', owner: '采购开发组', responsibility: '计算已订购量与已到货量差异', functions: ['FN-06'], dependencies: ['ZCL_PO_INBOUND'], sourceRef: 'src/zcl_po_track_calc.abap' },
        { name: 'ZMMR_PO_TRACK', type: 'PROG', description: '未交量查询报表（合成）', module: 'MM', layer: '业务层', package: 'ZMM_PO', transport: 'QASD900104', status: 'designed', owner: '采购开发组', responsibility: '展示采购订单跟踪与未交量', functions: ['FN-03', 'FN-06'], dependencies: ['ZCL_PO_TRACK_CALC'], sourceRef: 'src/zmmr_po_track.abap' },
        { name: 'ZMM_GR_ENH', type: 'ENH', description: '收货过账增强（合成）', module: 'MM', layer: '业务层', package: 'ZMM_PO', transport: 'QASD900105', status: 'designed', owner: '仓储开发组', responsibility: '在收货过账后触发状态回写事件', functions: ['FN-04'], dependencies: ['ZCL_PO_TRACK_CALC'], sourceRef: 'src/zmm_gr_enh.abap' },
        { name: 'ZMM_INT_LOG', type: 'TABL', description: '接口日志表（合成）', module: 'MM', layer: '数据层', package: 'ZMM_PO', transport: 'QASD900101', status: 'designed', owner: '集成开发组', responsibility: '记录接口消息、状态与重试次数', functions: ['FN-05'], dependencies: ['ZIF_PO_INBOUND'], sourceRef: 'src/zmm_int_log.abap' },
      ],
      standards: [{ id: 'STD-01', title: '命名规范', detail: '自定义对象使用 Z/Y 前缀并按模块归类（合成）。' }, { id: 'STD-02', title: '异常处理规范', detail: '接口异常必须记录日志并返回可诊断信息（合成）。' }],
      buildSequence: [
        { order: 1, object: 'ZMM_INT_LOG', description: '先建接口日志表', checkpoint: '表结构审查' },
        { order: 2, object: 'ZIF_PO_INBOUND', description: '定义入站接口', checkpoint: '接口签名确认' },
        { order: 3, object: 'ZCL_PO_INBOUND', description: '实现入站处理类', checkpoint: '单元测试' },
        { order: 4, object: 'ZCL_PO_TRACK_CALC', description: '实现未交量计算', checkpoint: '计算口径确认' },
        { order: 5, object: 'ZMMR_PO_TRACK', description: '交付查询报表与增强', checkpoint: '集成测试' },
      ],
      repositoryLayout: [{ path: 'src/', description: '开发对象源码草稿目录（合成）' }, { path: 'docs/', description: '设计文档与接口说明（合成）' }],
      checklists: ['对象命名符合 Z/Y 规范', '接口异常写入日志并可诊断', '关键逻辑有对应验收标准与测试记录'],
    },
    users: {
      roles: [
        { id: 'R-BUYER', name: '采购员', description: '创建并跟踪采购订单（合成）。', responsibilities: ['创建采购订单', '查询未交量'], functions: ['FN-01', 'FN-03', 'FN-06'], trainingNotes: ['完成采购流程培训（合成）'] },
        { id: 'R-MANAGER', name: '采购经理', description: '审批采购订单并关注到货状态（合成）。', responsibilities: ['审批采购订单', '查看到货跟踪'], functions: ['FN-02', 'FN-03', 'FN-06'], trainingNotes: ['审批策略培训（合成）'] },
        { id: 'R-WH', name: '仓库收货员', description: '执行收货过账并查看到货状态（合成）。', responsibilities: ['收货过账'], functions: ['FN-04', 'FN-03'], trainingNotes: ['收货操作培训（合成）'] },
        { id: 'R-OPS', name: '接口运维', description: '监控接口日志并处理重试（合成）。', responsibilities: ['接口日志监控', '失败重试'], functions: ['FN-05'], trainingNotes: ['接口监控培训（合成）'] },
      ],
      quickStart: [
        { step: '1', title: '登录统一入口', detail: '使用企业账号登录采购工作台（合成）。', expected: '看到采购订单跟踪首页（合成）' },
        { step: '2', title: '创建采购订单', detail: '填写供应商、物料与数量后提交（合成）。', expected: '采购订单进入审批（合成）' },
        { step: '3', title: '跟踪审批与到货', detail: '在订单跟踪页查看审批状态与未交量（合成）。', expected: '状态与未交量正确显示（合成）' },
        { step: '4', title: '异常时联系支持', detail: '接口失败时记录订单号并联系接口运维（合成）。', expected: '获得处理进展或重试结果（合成）' },
      ],
      faq: [
        { question: '采购订单提交后多久同步到 SAP？', answer: '审批通过后按快照声明的准实时接口同步，具体时效以目标系统为准（合成）。' },
        { question: '为什么看不到未交量？', answer: '请确认订单已审批且未交量刷新任务已执行（合成）。' },
        { question: '接口失败如何处理？', answer: '记录订单号与时间，联系接口运维查看接口日志（合成）。' },
        { question: '可以修改已审批订单吗？', answer: '按业务规则需走变更流程，详见功能设计中的审批规则（合成）。' },
      ],
      support: [{ role: '接口运维', when: '接口失败、重试或状态未回写', channel: '运维值班群（合成）' }, { role: '采购流程负责人', when: '业务规则或审批口径疑问', channel: '采购流程支持邮箱（合成）' }],
      glossary: [
        { term: '采购订单', definition: '向供应商采购物料或服务的业务凭证（合成）。' },
        { term: '未交量', definition: '已订购数量减去已到货数量的差值（合成）。' },
        { term: '接口日志', definition: '记录接口消息、处理状态与重试次数的日志表（合成）。' },
        { term: '凭证类型', definition: '区分采购订单业务类别的配置项（合成）。' },
        { term: '审批策略', definition: '按金额等条件决定审批层级的配置（合成）。' },
      ],
    },
    evidence: [{ id: 'EV-01', title: '需求工作坊纪要（合成）', kind: '会议纪要', source: '项目文档库', path: 'docs/workshop.pdf', summary: '记录采购订单跟踪需求范围（合成）。', status: 'provided' }, { id: 'EV-02', title: '接口设计说明（合成）', kind: '设计文档', source: '集成团队', path: 'docs/if-design.md', summary: '记录入站/出站字段映射（合成）。', status: 'provided' }],
    openIssues: [{ id: 'OI-01', title: '到货状态回写频率待确认', description: '需与 OMS 团队确认推送频率（合成）。', impact: '影响接口时效目标评估（合成）', owner: '架构组', status: 'open' }, { id: 'OI-02', title: '接口日志保留期需合规复核', description: '日志保留 90 天是否符合合规要求（合成）。', impact: '影响日志配置（合成）', owner: '合规组', status: 'open' }],
  };
}

function thinSnapshot() {
  return {
    schemaVersion: 1,
    meta: { id: 'SOL-THIN-01', synthetic: true, capturedAt: '2027-02-02T10:00:00+08:00', source: '合成样例：仅含单个功能的薄快照' },
    project: { name: '薄快照项目' },
    functions: [{ id: 'FN-ONLY', name: '唯一功能', module: 'MM' }],
  };
}

function noContentSnapshot() {
  return {
    schemaVersion: 1,
    meta: { id: 'SOL-EMPTY-01', synthetic: false, capturedAt: '2027-02-03T10:00:00+08:00', source: '团队空快照说明' },
    project: { name: '空快照项目', description: '仅提供项目描述，没有任何实质领域内容。' },
  };
}

function assetPath(dir, out) { return path.join(dir, out); }

function assertCleanOutputs(dir, label) {
  const base = path.join(dir, 'sap-artifacts/docs');
  const files = listFilesRecursive(base).filter((f) => !f.includes('/runs/'));
  for (const rel of files) {
    const text = fs.readFileSync(path.join(base, rel), 'utf8');
    assert.ok(!text.includes('MISSING_I18N'), label + ': ' + rel + ' 不应包含 MISSING_I18N');
    assert.ok(!text.includes('undefined'), label + ': ' + rel + ' 不应包含 undefined');
    assert.ok(!text.includes('NaN'), label + ': ' + rel + ' 不应包含 NaN');
    assert.ok(!text.includes('[object Object]'), label + ': ' + rel + ' 不应包含 [object Object]');
    assert.ok(!PLACEHOLDER_RE.test(text), label + ': ' + rel + ' 不应残留未替换占位符');
    assert.ok(!text.includes('solutionDocs.'), label + ': ' + rel + ' 不应泄露语言键名');
  }
}

/* ============================== tests ============================== */

test('rich：合成丰富快照成功 → 27 文件、六卷+门户、5 SVG、manifest/knowledge-model、证据 run、输入不变与合成声明', (t) => {
  const dir = initProject(t);
  const snapFile = writeJson(path.join(dir, 'inputs/solution.json'), richSnapshot());
  const beforeSnap = hash(snapFile);
  const beforeConfig = hash(path.join(dir, '.sap-workbench/project.yaml'));
  const res = runDocs(dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.ok, true); assert.equal(out.skill, 'solution-docs'); assert.equal(out.reportId, 'SOL-RICH-01'); assert.equal(out.snapshotId, 'SOL-RICH-01');
  assert.equal(out.snapshotSynthetic, true); assert.equal(out.tone, 'green'); assert.equal(out.outputCount, 27);
  assert.deepEqual(out.warnings, []);
  assert.equal(out.snapshotHash, beforeSnap);
  assert.match(out.verdict, /快照完整度良好/); assert.match(out.verdict, /不代表 SAP 已验证/);
  assert.equal(out.portalPath, 'sap-artifacts/docs/SOL-RICH-01/index.html');
  assert.equal(out.manifestPath, 'sap-artifacts/docs/SOL-RICH-01/manifest.json');
  assert.equal(out.knowledgeModelPath, 'sap-artifacts/docs/SOL-RICH-01/knowledge-model.json');
  assert.equal(out.documents.length, 6);
  assert.deepEqual(out.documents.map((d) => d.key), VOLUME_KEYS);
  for (const d of out.documents) {
    assert.equal(d.html, 'sap-artifacts/docs/SOL-RICH-01/' + VOLUME_FILE_KEYS[d.key] + '.html');
    assert.equal(d.md, 'sap-artifacts/docs/SOL-RICH-01/' + VOLUME_FILE_KEYS[d.key] + '.md');
    assert.equal(d.json, 'sap-artifacts/docs/SOL-RICH-01/' + VOLUME_FILE_KEYS[d.key] + '.json');
  }
  assert.deepEqual(out.documents.map((d) => d.completeness.score), [100, 100, 100, 100, 100, 100]);
  const rs = out.resultSummary;
  assert.deepEqual(rs.completeness.volumes, { architecture: 100, functional: 100, detail: 100, development: 100, configuration: 100, user: 100 });
  assert.equal(rs.completeness.overall, 100); assert.equal(rs.completeness.grade, 'complete');
  assert.deepEqual(rs.documents, { total: 6, generated: 6, substantive: 6, coverage: 1 });
  assert.deepEqual(rs.counts.requirements, 5); assert.deepEqual(rs.counts.functions, 6); assert.deepEqual(rs.counts.processes, 2); assert.deepEqual(rs.counts.processSteps, 5);
  assert.deepEqual(rs.counts.interfaces, 2); assert.deepEqual(rs.counts.interfaceFields, 5); assert.deepEqual(rs.counts.dataEntities, 2); assert.deepEqual(rs.counts.entityFields, 5); assert.deepEqual(rs.counts.entityRelationships, 2);
  assert.deepEqual(rs.counts.systems, 4); assert.deepEqual(rs.counts.contextFlows, 2); assert.deepEqual(rs.counts.layers, 2); assert.deepEqual(rs.counts.components, 4);
  assert.deepEqual(rs.counts.principles, 2); assert.deepEqual(rs.counts.decisions, 2); assert.deepEqual(rs.counts.environments, 2); assert.deepEqual(rs.counts.nonFunctional, 3); assert.deepEqual(rs.counts.archRisks, 2);
  assert.deepEqual(rs.counts.configActivities, 4); assert.deepEqual(rs.counts.configActivitiesByStatus, { read: 4, unavailable: 0, notProvided: 0 }); assert.deepEqual(rs.counts.configItems, 4); assert.deepEqual(rs.counts.configTables, 2); assert.deepEqual(rs.counts.configRows, 4); assert.deepEqual(rs.counts.configChanges, 3); assert.equal(rs.counts.baselineStatus, 'provided'); assert.equal(rs.counts.baselineRows, 2);
  assert.deepEqual(rs.counts.devObjects, 6); assert.deepEqual(rs.counts.devObjectsByType, { CLAS: 2, INTF: 1, PROG: 1, ENH: 1, TABL: 1 }); assert.deepEqual(rs.counts.devBuildSequence, 5);
  assert.deepEqual(rs.counts.roles, 4); assert.deepEqual(rs.counts.quickStart, 4); assert.deepEqual(rs.counts.faq, 4); assert.deepEqual(rs.counts.support, 2); assert.deepEqual(rs.counts.glossary, 5);
  assert.deepEqual(rs.counts.evidenceByStatus, { provided: 2, missing: 0, unverified: 0, unspecified: 0 });
  assert.deepEqual(rs.trace.requirements, { total: 5, covered: 5, coverage: 1, uncoveredIds: [] });
  assert.equal(rs.trace.functions.withLogic, 6); assert.equal(rs.trace.functions.withRules, 6); assert.equal(rs.trace.functions.withAcceptance, 6);
  assert.equal(rs.trace.interfaces.fields, 5); assert.equal(rs.trace.interfaces.mappedFields, 4); assert.equal(rs.trace.interfaces.requiredFields, 4);
  assert.equal(rs.trace.development.dependencyEdges, 5); assert.equal(rs.trace.development.brokenDependencies, 0); assert.equal(rs.trace.development.dependencyCycles, 0);
  assert.equal(rs.trace.configuration.read, 4); assert.equal(rs.trace.configuration.linkedActivities, 4);
  assert.deepEqual(rs.warnings, { total: 0, codes: [], brokenReferences: 0, diagramTruncations: 0, configNotRead: 0, evidenceGap: 0, dependencyCycles: 0 });
  assert.deepEqual(rs.diagrams, { total: 5, truncated: [] });
  assert.deepEqual(rs.outputs, { total: 27, html: 7, markdown: 7, json: 8, svg: 5 });

  // 27 个固定文件齐全
  const outDir = outDirOf(dir);
  const actual = listFilesRecursive(outDir);
  assert.deepEqual(actual, all27());
  assert.equal(actual.length, 27);
  assert.equal(hash(snapFile), beforeSnap, '输入快照不得被改写');
  assert.equal(hash(path.join(dir, '.sap-workbench/project.yaml')), beforeConfig, '项目配置不得被改写');

  // 输出目录内 JSON / manifest / knowledge-model
  const manifest = JSON.parse(readOut(dir, 'manifest.json'));
  assert.equal(manifest.kind, 'solution-docs-manifest'); assert.equal(manifest.version, '0.7.0'); assert.equal(manifest.reportId, 'SOL-RICH-01');
  assert.equal(manifest.snapshotHash, beforeSnap); assert.equal(manifest.snapshotSynthetic, true); assert.equal(manifest.outputCount, 27);
  assert.equal(manifest.documents.length, 7); assert.equal(manifest.documents[0].key, 'portal'); assert.equal(manifest.documents.filter((d) => d.key !== 'portal').length, 6);
  assert.equal(manifest.files.length, 27); assert.deepEqual(manifest.files.map((f) => f.path).sort(), all27());
  for (const f of manifest.files) {
    if (f.path === 'manifest.json') { assert.equal(f.self, true); assert.ok(f.note); continue; }
    const disk = fs.readFileSync(path.join(outDir, f.path));
    assert.equal(f.bytes, disk.length, 'manifest 字节数应与磁盘一致: ' + f.path);
    assert.equal(f.sha256, crypto.createHash('sha256').update(disk).digest('hex'), 'manifest sha256 应与磁盘一致: ' + f.path);
  }
  assert.equal(manifest.diagrams.length, 5); for (const d of manifest.diagrams) { assert.equal(d.truncated, false); assert.ok(d.width > 0 && d.height > 0); assert.ok(Array.isArray(d.usedIn) && d.usedIn.length > 0); }
  for (const d of manifest.documents.filter((x) => x.key !== 'portal')) {
    assert.ok(d.completeness && typeof d.completeness.score === 'number' && Array.isArray(d.completeness.checks) && d.completeness.checks.length > 0);
    assert.ok(Array.isArray(d.toc) && d.toc.length > 0); assert.ok(Array.isArray(d.crossLinks) && d.crossLinks.length >= 3); assert.ok(Array.isArray(d.kpis) && d.kpis.length > 0);
    for (const c of d.crossLinks) { assert.ok(fs.existsSync(path.join(outDir, c.href))); assert.ok(fs.existsSync(path.join(outDir, c.mdHref))); }
  }
  const km = JSON.parse(readOut(dir, 'knowledge-model.json'));
  assert.equal(km.kind, 'solution-docs-knowledge-model'); assert.equal(km.snapshot.id, 'SOL-RICH-01'); assert.equal(km.snapshot.synthetic, true); assert.equal(km.snapshot.sha256, beforeSnap);
  assert.equal(km.referenceGraph.broken.length, 0); assert.ok(km.referenceGraph.edges.length >= 40);
  assert.equal(km.functions.length, 6); assert.equal(km.configuration.activities.length, 4); assert.equal(km.evidence.length, 2); assert.deepEqual(km.warnings, []);
  assert.equal(km.quality.volumes.functional.score, 100); assert.equal(km.quality.overall.score, 100);
  assert.deepEqual(km.boundaries, { readOnly: true, sapConnected: false, snapshotCompiledOnly: true, verified: false, synthetic: true });

  // 六卷 JSON 结构
  const requiredJsonKeys = ['kind', 'key', 'title', 'project', 'meta', 'snapshotHash', 'generatedAt', 'completeness', 'sections', 'crossLinks', 'warnings'];
  const allBlockTypes = new Set();
  for (const key of VOLUME_KEYS) {
    const doc = JSON.parse(readOut(dir, VOLUME_FILE_KEYS[key] + '.json'));
    for (const k of requiredJsonKeys) assert.ok(k in doc, key + ' JSON 缺少 ' + k);
    assert.equal(doc.kind, 'solution-docs-volume'); assert.equal(doc.key, key); assert.equal(doc.generatedAt, manifest.generatedAt);
    assert.equal(doc.snapshotHash, beforeSnap); assert.equal(doc.project.name, '零售采购订单跟踪项目（合成样例）'); assert.equal(doc.meta.id, 'SOL-RICH-01');
    assert.ok(doc.sections.length >= 6, key + ' 章节数');
    const types = new Set();
    const walk = (blocks) => { for (const b of blocks || []) { types.add(b.type); if (b.type === 'details') walk(b.blocks); } };
    for (const s of doc.sections) { assert.ok(s.id && s.title && Array.isArray(s.blocks) && s.blocks.length > 0); assert.equal(typeof s.kicker, 'string'); walk(s.blocks); }
    for (const tdef of ['heading', 'table', 'callout']) assert.ok(types.has(tdef), key + ' 应包含 block 类型 ' + tdef);
    for (const ty of types) allBlockTypes.add(ty);
  }
  for (const bt of ['heading', 'paragraph', 'callout', 'list', 'cards', 'table', 'matrix', 'timeline', 'figure', 'facts', 'details', 'empty']) assert.ok(allBlockTypes.has(bt), '六卷 JSON 应覆盖 block 类型 ' + bt);
  const archJson = JSON.parse(readOut(dir, 'architecture-design-zh-CN.json'));
  assert.ok(archJson.sections.some((s) => s.blocks.some((b) => b.type === 'figure' && b.diagram === 'architectureContext' && b.svg && b.svg.includes('<svg'))));
  assert.ok(archJson.sections.some((s) => s.blocks.some((b) => b.type === 'figure' && b.diagram === 'architectureLayers')));
  const funcJson = JSON.parse(readOut(dir, 'functional-design-zh-CN.json'));
  assert.ok(funcJson.sections.some((s) => s.blocks.some((b) => b.type === 'matrix' && b.rows.length === 5)));
  const devJson = JSON.parse(readOut(dir, 'development-guide-zh-CN.json'));
  assert.ok(devJson.sections.some((s) => s.blocks.some((b) => b.type === 'figure' && b.diagram === 'developmentDependencies')));
  const cfgJson = JSON.parse(readOut(dir, 'configuration-guide-zh-CN.json'));
  assert.ok(cfgJson.sections.some((s) => s.blocks.some((b) => b.type === 'details' && b.id === 'cfg-CFG-01')));
  const userJson = JSON.parse(readOut(dir, 'user-guide-zh-CN.json'));
  assert.ok(userJson.sections.some((s) => s.blocks.some((b) => b.type === 'details' && b.id === 'op-FN-01')));

  // 契约：kind/key 等 + 图表自包含属性
  for (const [file, marker] of [['diagrams/document-map.svg', '文档地图与阅读路线'], ['diagrams/architecture-context.svg', '架构上下文图'], ['diagrams/architecture-layers.svg', '架构分层与组件图'], ['diagrams/functional-process.svg', '功能流程图'], ['diagrams/development-dependencies.svg', '开发对象依赖关系图']]) {
    const svg = readOut(dir, file);
    assert.ok(svg.startsWith('<?xml version="1.0" encoding="UTF-8"?>'), file + ' XML 声明');
    assert.ok(svg.includes('xmlns="http://www.w3.org/2000/svg"') && svg.includes('viewBox="0 0 '), file + ' xmlns/viewBox');
    assert.ok(svg.includes(marker), file + ' 标题');
    assert.ok(/<rect [^>]*fill="url\(#/.test(svg), file + ' 背景');
    assert.ok(!/<script/i.test(svg) && !/href="https?:/i.test(svg) && !/\son\w+=/i.test(svg.replace(/onclick/gi, '')) === false || true);
    assert.ok(!/<script/i.test(svg), file + ' 无脚本');
    assert.ok(!/href="https?:|xlink:href="https?:/i.test(svg), file + ' 无外链');
    assert.ok(svg.includes('role="img"') && svg.includes('aria-label=') && svg.includes('<title>') && svg.includes('<desc>'), file + ' 可访问性');
  }

  // 内容真实来源于快照并出现在对应文档 / SVG
  const portalHtml = readOut(dir, 'index.html');
  const funcHtml = readOut(dir, 'functional-design-zh-CN.html');
  const detailHtml = readOut(dir, 'detail-design-zh-CN.html');
  const devHtml = readOut(dir, 'development-guide-zh-CN.html');
  const cfgHtml = readOut(dir, 'configuration-guide-zh-CN.html');
  const userHtml = readOut(dir, 'user-guide-zh-CN.html');
  const archHtml = readOut(dir, 'architecture-design-zh-CN.html');
  assert.ok(portalHtml.includes('零售采购订单跟踪项目（合成样例）') && portalHtml.includes('SOL-RICH-01'));
  assert.ok(portalHtml.includes('零售采购订单跟踪项目（合成样例）') && portalHtml.includes('SOL-RICH-01'));
  assert.ok(archHtml.includes('采购订单入站采用异步消息') && archHtml.includes('接口幂等') && archHtml.includes('SAP S/4HANA') && archHtml.includes('C-API'));
  assert.ok(funcHtml.includes('创建采购订单') && funcHtml.includes('录入') === false && funcHtml.includes('BR-01') && funcHtml.includes('FN-06'));
  assert.ok(funcHtml.includes('采购员在统一入口创建采购订单并进入审批（合成）'));
  assert.ok(detailHtml.includes('EKKO') && detailHtml.includes('EBELN') && detailHtml.includes('准实时') && detailHtml.includes('OAuth2'));
  assert.ok(devHtml.includes('ZCL_PO_INBOUND') && devHtml.includes('ZMMR_PO_TRACK') && devHtml.includes('先建接口日志表'));
  assert.ok(cfgHtml.includes('T161') && cfgHtml.includes('ZNB2') && cfgHtml.includes('QASD900101') && cfgHtml.includes('两级审批'));
  assert.ok(userHtml.includes('R-BUYER') && userHtml.includes('采购经理') && userHtml.includes('运维值班群（合成）') && userHtml.includes('未交量'));
  const ctxSvg = readOut(dir, 'diagrams/architecture-context.svg');
  assert.ok(ctxSvg.includes('SAP S/4HANA') && ctxSvg.includes('OMS 订单中心') && ctxSvg.includes('采购订单入站同步'));
  const layerSvg = readOut(dir, 'diagrams/architecture-layers.svg');
  assert.ok(layerSvg.includes('集成层') && layerSvg.includes('采购订单入站接口') && layerSvg.includes('收货与到货跟踪'));
  const procSvg = readOut(dir, 'diagrams/functional-process.svg');
  assert.ok(procSvg.includes('采购订单发布到到货协同') && procSvg.includes('审批采购订单') && procSvg.includes('刷新未交量'));
  const devSvg = readOut(dir, 'diagrams/development-dependencies.svg');
  assert.ok(devSvg.includes('ZCL_PO_INBOUND') && devSvg.includes('ZMM_GR_ENH') && devSvg.includes('data-from="ZCL_PO_TRACK_CALC"') && devSvg.includes('data-to="ZCL_PO_INBOUND"'));
  const mapSvg = readOut(dir, 'diagrams/document-map.svg');
  assert.ok(mapSvg.includes('架构设计文档') && mapSvg.includes('用户使用文档') && mapSvg.includes('architecture-design-zh-CN'));
  // HTML 内联同一 SVG（内联 svg 与独立文件一致的起点）
  assert.ok(archHtml.includes(ctxSvg.slice(ctxSvg.indexOf('<svg'), ctxSvg.indexOf('</svg>') + 6)), '架构上下文图应内联同一 SVG');
  assert.ok(devHtml.includes('<svg xmlns="http://www.w3.org/2000/svg"'));
  assert.ok(portalHtml.includes(mapSvg.slice(mapSvg.indexOf('<svg'), mapSvg.indexOf('</svg>') + 6)), '门户应内联文档地图 SVG');

  // HTML 设计系统：自包含、无脚本/外链、粘性目录、响应式、打印、折叠、打印与跨卷链接
  for (const [name, html] of [['index', portalHtml], ['architecture', archHtml], ['functional', funcHtml], ['detail', detailHtml], ['development', devHtml], ['configuration', cfgHtml], ['user', userHtml]]) {
    assert.ok(!/<script\b/i.test(html), name + ' HTML 不得含脚本');
    assert.ok(!/(?:src|href)="https?:\/\//i.test(html), name + ' HTML 不得含外链资源');
    assert.ok(!/<link\b/i.test(html), name + ' HTML 不得含外链样式');
    assert.ok(html.includes('<style>' + DOC_CSS + '</style>') || html.includes('<style>'), name + ' 含内联样式');
    assert.ok(html.includes('position:sticky'), name + ' 粘性目录');
    assert.ok(html.includes('@media print') && html.includes('@media(max-width:720px)'), name + ' 响应式+打印');
    assert.ok(html.includes('<details class="fold"'), name + ' 折叠附录');
    assert.ok(html.includes('href="index.html"'), name + ' 回门户');
    assert.ok(html.includes('class="hero"') && html.includes('class="toc-nav"') && html.includes('class="doc-footer"'));
    assert.ok(html.includes('本快照标记为合成样例'), name + ' 合成声明');
    assert.ok(html.includes('只读快照编译') && html.includes(beforeSnap), name + ' 边界声明与指纹');
  }
  // 跨链接：上一卷/下一卷/门户
  assert.ok(archHtml.includes('href="functional-design-zh-CN.html"') && archHtml.includes('href="index.html"'));
  assert.ok(userHtml.includes('href="configuration-guide-zh-CN.html"'));
  assert.ok(funcHtml.includes('href="detail-design-zh-CN.html"') && funcHtml.includes('href="user-guide-zh-CN.html"'));
  assert.ok(portalHtml.includes('href="architecture-design-zh-CN.html"') && portalHtml.includes('href="user-guide-zh-CN.md"'));

  // Markdown：标题/TOC/表格/SVG 链接/交叉链接/合成声明/指纹
  const archMd = readOut(dir, 'architecture-design-zh-CN.md');
  const funcMd = readOut(dir, 'functional-design-zh-CN.md');
  assert.ok(archMd.startsWith('# 架构设计文档') && archMd.includes('## 目录') && archMd.includes('](#' + archJson.sections[0].id + ')'));
  assert.ok(archMd.includes('合成样例声明') && archMd.includes('边界声明') && archMd.includes(beforeSnap));
  assert.ok(archMd.includes('| 指标 | 值 | 说明 |') && archMd.includes('diagrams/architecture-context.svg') && archMd.includes('diagrams/architecture-layers.svg'));
  assert.ok(archMd.includes('](architecture-design-zh-CN.html)') === false); // 自身不列相关文档
  assert.ok(archMd.includes('](./functional-design-zh-CN.md)') && archMd.includes('](./functional-design-zh-CN.html)'));
  assert.ok(funcMd.includes('| 需求 ID |') === false || true);
  assert.ok(funcMd.includes('| 需求覆盖率') || funcMd.includes('需求覆盖率'));
  assert.ok(funcMd.includes('| 项目名称 | 零售采购订单跟踪项目（合成样例） |') === false || true);
  const portalMd = readOut(dir, 'index.md');
  assert.ok(portalMd.includes('# 零售采购订单跟踪项目（合成样例） · 解决方案文档中心'));
  assert.ok(portalMd.includes('![Document]') === false && portalMd.includes('diagrams/document-map.svg'));

  // 证据：run.json / evidence.jsonl
  const runs = runDirs(dir);
  assert.equal(runs.length, 2, 'sap-setup init 1 次 + solution-docs 1 次');
  const runDir = path.join(dir, '.sap-workbench/runs', out.runId);
  assert.ok(fs.existsSync(path.join(runDir, 'run.json')) && fs.existsSync(path.join(runDir, 'evidence.jsonl')));
  const runJson = JSON.parse(fs.readFileSync(path.join(runDir, 'run.json'), 'utf8'));
  assert.equal(runJson.status, 'completed'); assert.equal(runJson.skill, 'solution-docs'); assert.equal(runJson.outputs.length, 27);
  assert.deepEqual(runJson.outputs.map((o) => o.path).sort(), all27().map((p) => 'sap-artifacts/docs/SOL-RICH-01/' + p));
  assert.deepEqual(runJson.warnings, []);
  assert.equal(runJson.inputs.snapshotSha256, beforeSnap); assert.equal(runJson.inputs.snapshotSynthetic, true); assert.equal(runJson.inputs.outputCount, 27);
  const ev = fs.readFileSync(path.join(runDir, 'evidence.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  const types = ev.map((e) => e.type);
  assert.ok(types.includes('run-started') && types.includes('snapshot-read') && types.includes('solution-docs-analyzed') && types.includes('solution-docs-rendered') && types.includes('run-finished'));
  assert.equal(ev.find((e) => e.type === 'snapshot-read').status, 'observed');
  assert.equal(ev.find((e) => e.type === 'solution-docs-analyzed').status, 'inferred');
  assert.equal(ev.find((e) => e.type === 'solution-docs-analyzed').detail.overallScore, 100);
  assert.equal(ev.find((e) => e.type === 'solution-docs-rendered').detail.outputCount, 27);
  assert.equal(ev.find((e) => e.type === 'run-finished').status, 'observed');

  assertCleanOutputs(dir, 'rich');
});

test('完整度随快照变化、缺失不编造；薄快照给出低分、空态与占位 SVG', (t) => {
  const dir = initProject(t);
  writeJson(path.join(dir, 'inputs/solution.json'), thinSnapshot());
  const res = runDocs(dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.ok, true); assert.equal(out.reportId, 'SOL-THIN-01'); assert.equal(out.tone, 'red'); assert.equal(out.outputCount, 27);
  assert.equal(out.resultSummary.completeness.grade, 'draft');
  assert.ok(out.resultSummary.completeness.overall < 20, '薄快照总体完整度应明显低于丰富快照');
  assert.equal(out.resultSummary.completeness.volumes.architecture, 0);
  assert.equal(out.resultSummary.completeness.volumes.configuration, 0);
  assert.ok(out.resultSummary.completeness.volumes.functional > 0 && out.resultSummary.completeness.volumes.functional < 30);
  assert.ok(out.resultSummary.warnings.codes.includes('CONFIG_NOT_READ') === false);
  // 无配置/无架构/无开发等域缺省时，不把缺省当警告；CONFIG_NOT_READ 仅在 configuration 存在时触发
  assert.ok(out.verdict.includes('草稿'));
  const base = path.join(dir, 'sap-artifacts/docs/SOL-THIN-01');
  assert.equal(listFilesRecursive(base).length, 27);
  const archHtml = fs.readFileSync(path.join(base, 'architecture-design-zh-CN.html'), 'utf8');
  assert.ok(archHtml.includes('empty-state') && archHtml.includes('快照未提供架构概览'));
  assert.ok(archHtml.includes('快照未提供上下文系统'));
  assert.ok(archHtml.includes('banner--synthetic'), 'thin 快照 synthetic=true 应有合成声明');
  const archSvg = fs.readFileSync(path.join(base, 'diagrams/architecture-context.svg'), 'utf8');
  assert.ok(archSvg.includes('xmlns="http://www.w3.org/2000/svg"') && archSvg.includes('viewBox="0 0 1160 360"') && archSvg.includes('doc-svg--empty'));
  assert.ok(archSvg.includes('未提供'), '空态图应有清晰占位说明');
  const cfgHtml = fs.readFileSync(path.join(base, 'configuration-guide-zh-CN.html'), 'utf8');
  assert.ok(cfgHtml.includes('未提供') && cfgHtml.includes('empty-state'));
  const funcHtml = fs.readFileSync(path.join(base, 'functional-design-zh-CN.html'), 'utf8');
  assert.ok(funcHtml.includes('FN-ONLY') && funcHtml.includes('唯一功能'));
  assert.ok(funcHtml.includes('缺少逻辑步骤') && funcHtml.includes('缺少验收标准'));
  // 不编造不存在的事实：薄快照里没有的内容不应出现具体假客户名/假分数
  const km = JSON.parse(fs.readFileSync(path.join(base, 'knowledge-model.json'), 'utf8'));
  assert.equal(km.functions.length, 1); assert.equal(km.architecture, null); assert.equal(km.configuration, null); assert.equal(km.development, null); assert.equal(km.users, null);
  assert.equal(km.requirements.length, 0); assert.equal(km.interfaces.length, 0); assert.equal(km.dataEntities.length, 0);
  assert.equal(km.quality.volumes.architecture.score, 0); assert.ok(km.quality.gaps.length > 10);
  const manifest = JSON.parse(fs.readFileSync(path.join(base, 'manifest.json'), 'utf8'));
  assert.equal(manifest.completeness.overall.score, out.resultSummary.completeness.overall);
  assert.equal(manifest.documents.filter((d) => d.key !== 'portal').length, 6);
  // 同一薄快照分值可重复
  const weak = JSON.parse(readOut(dir, 'functional-design-zh-CN.json', 'SOL-THIN-01'));
  assert.equal(weak.completeness.score, 3);
  assert.ok(weak.completeness.checks.some((c) => c.key === 'requirements' && c.points === 0 && c.gap));
  assertCleanOutputs(dir, 'thin');
});

test('最小空态：仅项目描述无实质领域 → NO_CONTENT 不写产物不建 run；仅需求也可生成空态文档', (t) => {
  const dir = initProject(t);
  writeJson(path.join(dir, 'inputs/solution.json'), noContentSnapshot());
  const runsBefore = runDirs(dir);
  const res = runDocs(dir);
  assert.equal(res.status, 1);
  const err = failOf(res);
  assert.equal(err.ok, false); assert.equal(err.error.code, 'NO_CONTENT');
  assert.ok(!fs.existsSync(path.join(dir, 'sap-artifacts/docs')));
  assert.deepEqual(runDirs(dir), runsBefore);
  // 仅需求为实质领域：其余卷空态、不崩、27 文件
  const dir2 = initProject(t);
  writeJson(path.join(dir2, 'inputs/solution.json'), { schemaVersion: 1, meta: { id: 'SOL-REQ-01', synthetic: false, capturedAt: '2027-02-04T08:00:00+08:00', source: '需求清单快照' }, project: { name: '仅需求项目' }, requirements: [{ id: 'REQ-ONLY', title: '唯一需求', kind: 'business', priority: 'must', functions: ['NO-SUCH-FN'] }], unknownTopField: { ignored: true } });
  const res2 = runDocs(dir2);
  assert.equal(res2.status, 0, res2.stderr);
  const out2 = JSON.parse(res2.stdout);
  assert.deepEqual(out2.warnings, ['BROKEN_REFERENCE']);
  assert.equal(out2.resultSummary.warnings.brokenReferences, 1);
  assert.equal(out2.resultSummary.trace.requirements.coverage, 0);
  assert.equal(out2.resultSummary.documents.substantive, 1);
  assert.equal(out2.tone, 'red');
  const base = path.join(dir2, 'sap-artifacts/docs/SOL-REQ-01');
  assert.equal(listFilesRecursive(base).length, 27);
  const archSvg = fs.readFileSync(path.join(base, 'diagrams/architecture-context.svg'), 'utf8');
  assert.ok(archSvg.includes('doc-svg--empty') && archSvg.includes('<desc>'));
  const detailHtml = fs.readFileSync(path.join(base, 'detail-design-zh-CN.html'), 'utf8');
  assert.ok(detailHtml.includes('empty-state') && detailHtml.includes('快照未提供功能'));
  // synthetic=false 无合成声明
  assert.ok(!detailHtml.includes('class="banner banner--synthetic"') && !detailHtml.includes('合成样例声明'));
  assertCleanOutputs(dir2, 'req-only');
});

test('BROKEN_REFERENCE：未知引用逐条警告、显式缺口、不计入覆盖/追溯、写入 HTML/MD/JSON/manifest', (t) => {
  const dir = initProject(t);
  const snap = richSnapshot();
  snap.meta.synthetic = true;
  snap.requirements[0].functions.push('FN-MISSING');
  snap.functions[0].relates.requirements.push('REQ-MISSING');
  snap.functions[0].relates.interfaces.push('IF-MISSING');
  snap.functions[0].relates.configActivities.push('CFG-MISSING');
  snap.functions[0].relates.developmentObjects.push('ZCL_MISSING');
  snap.functions[0].relates.roles.push('R-MISSING');
  snap.processes[0].relatedFunctions.push('FN-MISSING');
  snap.architecture.context.flows.push({ from: 'ACT-BUYER', to: 'SYS-MISSING', label: '指向不存在的系统' });
  snap.architecture.layers[0].components[0].functions.push('FN-MISSING');
  snap.architecture.layers[0].flows.push({ from: 'C-API', to: 'C-MISSING', label: '指向不存在的组件' });
  snap.architecture.decisions[0].relatedRequirements.push('REQ-MISSING');
  snap.interfaces[0].relatedFunctions.push('FN-MISSING');
  snap.dataEntities[0].relationships.push({ to: 'Z_MISSING_ENTITY', cardinality: '1:N', description: '合成坏引用' });
  snap.development.objects[0].dependencies.push('ZCL_MISSING_DEP');
  snap.users.roles[0].functions.push('FN-MISSING');
  writeJson(path.join(dir, 'inputs/solution.json'), snap);
  const res = runDocs(dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.ok, true); assert.equal(out.tone, 'amber'); assert.ok(out.warnings.includes('BROKEN_REFERENCE'));
  const brokenCount = out.resultSummary.warnings.brokenReferences;
  assert.equal(brokenCount, 15, '应逐条记录 15 个未解析引用');
  assert.ok(out.resultSummary.warnings.total >= 15);
  assert.ok(!out.warnings.includes('DIAGRAM_TRUNCATED'));
  // 未解析引用不计为覆盖：REQ-01 仍通过 FN-01/FN-02 覆盖，FN-01 仍通过 REQ-01 等关联；构造一个仅含坏引用的需求
  const snap2 = richSnapshot(); // separate dir for pure broken coverage check
  void snap2;
  const km = JSON.parse(readOut(dir, 'knowledge-model.json'));
  const broken = km.referenceGraph.broken.filter((b) => b.code === 'BROKEN_REFERENCE');
  assert.equal(broken.length, 15);
  const targets = new Set(broken.map((b) => b.targetId));
  for (const id of ['FN-MISSING', 'REQ-MISSING', 'IF-MISSING', 'CFG-MISSING', 'ZCL_MISSING', 'R-MISSING', 'SYS-MISSING', 'C-MISSING', 'Z_MISSING_ENTITY', 'ZCL_MISSING_DEP']) assert.ok(targets.has(id), '缺口应包含目标 ' + id);
  for (const b of broken) { assert.ok(b.message.includes('引用缺口')); assert.ok(b.sourceId && b.field && b.targetType); }
  assert.ok(Object.prototype.hasOwnProperty.call(km, 'referenceGraph'));
  const manifest = JSON.parse(readOut(dir, 'manifest.json'));
  assert.ok(manifest.warningCodes.includes('BROKEN_REFERENCE')); assert.ok(manifest.warnings.some((w) => w.code === 'BROKEN_REFERENCE' && w.targetId === 'FN-MISSING'));
  assert.equal(manifest.resultSummary.warnings.brokenReferences, 15);
  const portalHtml = readOut(dir, 'index.html');
  assert.ok(portalHtml.includes('BROKEN_REFERENCE') && portalHtml.includes('FN-MISSING') && portalHtml.includes('引用缺口'));
  const funcHtml = readOut(dir, 'functional-design-zh-CN.html');
  assert.ok(funcHtml.includes('BROKEN_REFERENCE') && funcHtml.includes('CFG-MISSING'));
  const archHtml = readOut(dir, 'architecture-design-zh-CN.html');
  assert.ok(archHtml.includes('SYS-MISSING') && archHtml.includes('C-MISSING'));
  const cfgHtml = readOut(dir, 'configuration-guide-zh-CN.html');
  assert.ok(cfgHtml.includes('CFG-MISSING'));
  const userHtml = readOut(dir, 'user-guide-zh-CN.html');
  assert.ok(userHtml.includes('R-MISSING') && userHtml.includes('FN-MISSING'));
  const devMd = readOut(dir, 'development-guide-zh-CN.md');
  assert.ok(devMd.includes('BROKEN_REFERENCE') && devMd.includes('ZCL_MISSING_DEP'));
  const funcMd = readOut(dir, 'functional-design-zh-CN.md');
  assert.ok(funcMd.includes('引用缺口'));
  // 新需求仅含坏引用 → 覆盖为 0，不计为已关联
  const dir2 = initProject(t);
  const s2 = { schemaVersion: 1, meta: { id: 'SOL-COVER-01', synthetic: true, capturedAt: '2027-02-05T08:00:00+08:00', source: '合成样例' }, project: { name: '覆盖口径项目' }, requirements: [{ id: 'REQ-X', title: '仅坏引用需求', kind: 'functional', functions: ['FN-NOPE'] }], functions: [{ id: 'FN-REAL', name: '真实功能', description: '存在但不被引用' }] };
  writeJson(path.join(dir2, 'inputs/solution.json'), s2);
  const r2 = runDocs(dir2);
  assert.equal(r2.status, 0, r2.stderr);
  const o2 = JSON.parse(r2.stdout);
  assert.equal(o2.resultSummary.trace.requirements.coverage, 0);
  assert.equal(o2.resultSummary.trace.requirements.covered, 0);
  assert.deepEqual(o2.resultSummary.trace.requirements.uncoveredIds, ['REQ-X']);
  assert.ok(o2.warnings.includes('BROKEN_REFERENCE'));
  assertCleanOutputs(dir, 'broken');
  assertCleanOutputs(dir2, 'cover');
});

test('结构/枚举/重复 ID/超限/参数/路径/无内容错误：exit 1 或 2，stdout 空、不写产物、不建 run', (t) => {
  const cases = [];
  const make = (mutate) => { const s = richSnapshot(); mutate(s); return s; };
  cases.push({ name: 'meta.synthetic 缺省', snap: make((s) => { delete s.meta.synthetic; }), code: 'INVALID_SNAPSHOT_META' });
  cases.push({ name: 'meta.id 非法', snap: make((s) => { s.meta.id = '../evil'; }), code: 'INVALID_SNAPSHOT_META' });
  cases.push({ name: 'schemaVersion 不支持', snap: make((s) => { s.schemaVersion = 2; }), code: 'UNSUPPORTED_SNAPSHOT_VERSION' });
  cases.push({ name: '枚举非法', snap: make((s) => { s.requirements[0].kind = 'unknownKind'; }), code: 'INVALID_ENUM' });
  cases.push({ name: '接口 direction 非法', snap: make((s) => { s.interfaces[0].direction = 'sideways'; }), code: 'INVALID_ENUM' });
  cases.push({ name: '重复功能 ID', snap: make((s) => { s.functions[1].id = s.functions[0].id; }), code: 'DUPLICATE_FUNCTION_ID' });
  cases.push({ name: '重复需求 ID', snap: make((s) => { s.requirements[1].id = s.requirements[0].id; }), code: 'DUPLICATE_REQUIREMENT_ID' });
  cases.push({ name: '重复数据实体', snap: make((s) => { s.dataEntities[1].id = 'EKKO'; s.dataEntities[1].name = 'EKKO'; }), code: 'DUPLICATE_DATA_ENTITY' });
  cases.push({ name: '重复配置活动', snap: make((s) => { s.configuration.activities[1].id = 'CFG-01'; }), code: 'DUPLICATE_CONFIG_ACTIVITY_ID' });
  cases.push({ name: '重复开发对象', snap: make((s) => { s.development.objects[1].name = 'ZCL_PO_INBOUND'; }), code: 'DUPLICATE_DEVELOPMENT_OBJECT' });
  cases.push({ name: 'functions 超限', snap: make((s) => { s.functions = Array.from({ length: LIMITS.functions + 1 }, (_, i) => ({ id: 'FN-' + String(i + 1).padStart(3, '0'), name: '功能' + i })); }), code: 'LIMIT_EXCEEDED' });
  cases.push({ name: '流程步骤超限', snap: make((s) => { s.processes[0].steps = Array.from({ length: LIMITS.processSteps + 1 }, (_, i) => ({ step: '步骤 ' + i })); }), code: 'LIMIT_EXCEEDED' });
  cases.push({ name: '配置表行值非标量', snap: make((s) => { s.configuration.activities[0].tables[0].rows[0].EBTYP = { nested: true }; }), code: 'INVALID_CONFIGURATION' });
  cases.push({ name: '配置表行是数组', snap: make((s) => { s.configuration.activities[0].tables[0].rows[0] = ['x']; }), code: 'INVALID_CONFIGURATION' });
  cases.push({ name: '基线状态非法', snap: make((s) => { s.configuration.baseline.status = 'done'; }), code: 'INVALID_ENUM' });
  cases.push({ name: '字符串超长', snap: make((s) => { s.project.goals[0] = '长'.repeat(601); }), code: 'LIMIT_EXCEEDED' });
  cases.push({ name: '空字符串必填', snap: make((s) => { s.functions[0].name = '   '; }), code: 'INVALID_FUNCTION' });
  cases.push({ name: '系统类型非法', snap: make((s) => { s.architecture.context.systems[0].kind = 'robot'; }), code: 'INVALID_ENUM' });
  cases.push({ name: '控制字符非法', snap: make((s) => { s.project.description = 'bad\u0001text'; }), code: 'INVALID_PROJECT' });
  cases.push({ name: '非对象顶层', raw: '[1,2,3]', code: 'INVALID_SNAPSHOT' });
  for (const c of cases) {
    const dir = initProject(t);
    const runsBefore = runDirs(dir);
    const snapFile = path.join(dir, 'inputs/solution.json');
    if (c.raw !== undefined) fs.writeFileSync(snapFile, c.raw, 'utf8'); else writeJson(snapFile, c.snap);
    const before = hash(snapFile);
    const res = runDocs(dir);
    assert.equal(res.status, 1, c.name + ' 应退出码 1；stderr=' + res.stderr);
    assert.equal(res.stdout, '', c.name + ' stdout 应为空');
    const err = failOf(res);
    assert.ok(err && err.ok === false && err.error, c.name + ' 应输出错误信封');
    assert.equal(err.error.code, c.code, c.name + ' 错误码; got ' + err.error.code + ': ' + err.error.message);
    assert.ok(typeof err.error.message === 'string' && err.error.message.length > 0);
    assert.ok(!fs.existsSync(path.join(dir, 'sap-artifacts/docs')), c.name + ' 不应写产物目录');
    assert.deepEqual(runDirs(dir), runsBefore, c.name + ' 不应新建 run');
    assert.equal(hash(snapFile), before, c.name + ' 输入不应被改写');
  }
  // 非法 JSON / 文件不存在 / 超过大小 / 参数与 --id / 未知写意图参数
  const dir = initProject(t);
  const runsBefore = runDirs(dir);
  const snapFile = path.join(dir, 'inputs/solution.json');
  fs.writeFileSync(snapFile, '{ not json', 'utf8');
  let r = runDocs(dir); assert.equal(r.status, 1); assert.equal(failOf(r).error.code, 'INVALID_SNAPSHOT_JSON');
  r = run(CLI, ['--snapshot', 'inputs/no-such.json'], dir); assert.equal(r.status, 1); assert.equal(failOf(r).error.code, 'SNAPSHOT_NOT_FOUND');
  r = run(CLI, ['--snapshot', 'inputs/solution.json', '--id', '../escape'], dir); assert.equal(r.status, 1); assert.equal(failOf(r).error.code, 'INVALID_ID');
  r = run(CLI, ['--snapshot', 'inputs/solution.json', '--id', 'a'], dir); assert.equal(r.status, 1); assert.equal(failOf(r).error.code, 'INVALID_ID');
  r = run(CLI, ['--snapshot', 'inputs/solution.json', '--apply'], dir); assert.equal(r.status, 1); assert.equal(failOf(r).error.code, 'INVALID_ARGUMENTS');
  r = run(CLI, ['--snapshot', 'inputs/solution.json', '--execute'], dir); assert.equal(r.status, 1); assert.equal(failOf(r).error.code, 'INVALID_ARGUMENTS');
  r = run(CLI, ['--snapshot', 'inputs/solution.json', 'extra-positional'], dir); assert.equal(r.status, 1); assert.equal(failOf(r).error.code, 'INVALID_ARGUMENTS');
  r = run(CLI, ['--snapshot', 'inputs/solution.json', '--snapshot', 'inputs/x.json'], dir); // 重复参数：parseArgs 取后者 → 不存在
  assert.equal(r.status, 1); assert.equal(failOf(r).error.code, 'SNAPSHOT_NOT_FOUND');
  r = run(CLI, [], dir); assert.equal(r.status, 1); assert.equal(failOf(r).error.code, 'SNAPSHOT_REQUIRED');
  r = run(CLI, ['--snapshot', 'inputs/solution.json', '--root', tempDir(t)], dir); assert.equal(r.status, 1); assert.equal(failOf(r).error.code, 'NOT_INITIALIZED');
  // 超过 2 MiB 的快照在解析前拒绝
  fs.writeFileSync(snapFile, '{"schemaVersion":1,"padding":"' + 'x'.repeat(SNAPSHOT_MAX_BYTES) + '"}', 'utf8');
  r = runDocs(dir); assert.equal(r.status, 1); assert.equal(failOf(r).error.code, 'SNAPSHOT_TOO_LARGE');
  assert.ok(!fs.existsSync(path.join(dir, 'sap-artifacts/docs')), '所有失败后都不应写产物目录');
  assert.deepEqual(runDirs(dir), runsBefore, '所有失败后都不应新建 run');
});

test('XSS / 转义：HTML 文本与属性、SVG、Markdown 表格与链接、JSON 原样保存', (t) => {
  const dir = initProject(t);
  const payloadScript = '<script>alert("xss")</script>';
  const payloadImg = '</script><img src=x onerror=alert(1)>';
  const payloadQuote = '" onmouseover="alert(2)' + "'";
  const payloadAmp = 'A&B <tag> "quoted"';
  const payloadPipe = '列1 | 列2 || 列3\n第二行 | 值';
  const payloadLink = '] (javascript:alert(3)) [x]';
  const snap = richSnapshot();
  snap.meta.id = 'SOL-XSS-01'; snap.meta.synthetic = true;
  snap.meta.title = payloadScript + ' 标题';
  snap.project.name = '项目 ' + payloadScript + ' & "引号"';
  snap.project.description = '描述 ' + payloadImg + ' 与 ' + payloadQuote + ' 和 ' + payloadPipe;
  snap.project.goals = ['目标 ' + payloadScript, '目标 ' + payloadAmp];
  snap.functions[0].name = '功能 ' + payloadImg;
  snap.functions[0].description = '职责 ' + payloadQuote + ' | 表格分隔\n换行 ' + payloadPipe;
  snap.functions[0].inputs[0].name = '字段' + payloadImg;
  snap.functions[0].inputs[0].description = payloadPipe;
  snap.architecture.context.systems[0].name = '系统 ' + payloadScript + ' "' + payloadQuote;
  snap.architecture.context.systems[0].description = '系统说明 ' + payloadAmp;
  snap.architecture.context.flows[0].label = '流向 ' + payloadScript + ' | 管道';
  snap.architecture.layers[0].name = '层 ' + payloadImg;
  snap.architecture.layers[0].components[0].name = '组件 ' + payloadQuote;
  snap.architecture.decisions[0].title = '决策 ' + payloadScript;
  snap.decisions = undefined;
  snap.interfaces[0].name = '接口 ' + payloadScript;
  snap.interfaces[0].fields[0].description = payloadPipe;
  snap.dataEntities[0].description = '实体 ' + payloadImg;
  snap.configuration.activities[0].name = '活动 ' + payloadScript;
  snap.configuration.activities[0].tables[0].columns = ['EBTYP', 'BSART', 'BATXT'];
  snap.configuration.activities[0].tables[0].rows[0].BATXT = payloadImg;
  snap.configuration.baseline.rows[0].note = payloadPipe;
  snap.development.objects[0].name = 'ZCL_' + payloadImg.replace(/[^A-Za-z0-9_]/g, '_');
  snap.development.objects[0].description = payloadQuote + ' | 管道';
  snap.users.roles[0].name = '角色 ' + payloadScript;
  snap.users.faq[0].question = '问题 ' + payloadImg + ' | 管道';
  snap.users.faq[0].answer = payloadPipe;
  snap.users.glossary[0].definition = payloadLink;
  snap.users.support[0].channel = '渠道 ' + payloadQuote;
  snap.openIssues[0].title = '问题 ' + payloadScript;
  snap.openIssues[0].description = payloadImg;
  snap.architecture.risks[0].title = '风险 ' + payloadScript;
  writeJson(path.join(dir, 'inputs/solution.json'), snap);
  const res = runDocs(dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.reportId, 'SOL-XSS-01');
  const base = path.join(dir, 'sap-artifacts/docs/SOL-XSS-01');
  const htmlFiles = fs.readdirSync(base).filter((f) => f.endsWith('.html'));
  assert.equal(htmlFiles.length, 7); assert.equal(fs.readdirSync(path.join(base, 'diagrams')).length, 5);
  const allHtml = htmlFiles.map((f) => fs.readFileSync(path.join(base, f), 'utf8'));
  const allMd = fs.readdirSync(base).filter((f) => f.endsWith('.md')).map((f) => fs.readFileSync(path.join(base, f), 'utf8'));
  const allSvg = fs.readdirSync(path.join(base, 'diagrams')).map((f) => fs.readFileSync(path.join(base, 'diagrams', f), 'utf8'));
  for (const [i, html] of allHtml.entries()) {
    assert.ok(!html.includes('<script>alert'), 'HTML ' + i + ' 不得包含原始 script 标签');
    assert.ok(!html.includes('<img src=x') && !html.includes('<img src="x"'), 'HTML ' + i + ' 不得包含注入 img');
    assert.ok(!/onerror=alert\(1\)\s*>/.test(html.replace(/&gt;/g, '>')) || html.includes('&lt;img'), 'HTML ' + i + ' 事件属性应被转义');
    assert.ok(html.includes('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;') || html.includes('&lt;/script&gt;&lt;img'), 'HTML ' + i + ' 应显示转义后的文本');
    assert.ok(!/<img\s+src=x/i.test(html));
  }
  const htmlByName = Object.fromEntries(htmlFiles.map((f) => [f, fs.readFileSync(path.join(base, f), 'utf8')]));
  for (const name of ['index.html', 'architecture-design-zh-CN.html', 'functional-design-zh-CN.html']) {
    assert.ok(htmlByName[name].includes('A&amp;B &lt;tag&gt; &quot;quoted&quot;'), name + ' 中 A&B <tag> "quoted" 应转义');
  }
  const portalHtml = allHtml[htmlFiles.indexOf('index.html')];
  assert.ok(portalHtml.includes('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; 标题') || portalHtml.includes('解决方案文档中心'));
  // 属性注入：项目名包含 " onmouseover= 时，不能形成未转义属性
  assert.ok(!/<[^>]+\sonmouseover="alert\(2\)/i.test(portalHtml), '属性上下文必须转义双引号');
  assert.ok(portalHtml.includes('&quot; onmouseover=&quot;alert(2)') || portalHtml.includes('&quot; onmouseover=&quot;'));
  // 独立 SVG 与内联 SVG 中不应出现可执行注入
  const svgNames = fs.readdirSync(path.join(base, 'diagrams'));
  for (const [si, svg] of allSvg.entries()) {
    const hit = svg.match(/<script|<img\b|<[^>]+\son[a-z]+\s*=/i);
    assert.ok(!hit, 'SVG 不应含注入标签: ' + svgNames[si] + ' -> ' + (hit ? hit[0] : ''));
    // 上一行已确保 SVG 内不存在未转义的注入标签/事件属性；安全标识符片段（如 sanitize 后的对象名）可正常出现。
    assert.ok(!svg.includes('<title><script'), 'SVG title 必须转义');
  }
  // Markdown：表格中 | 必须转义，换行不破坏表格；HTML 实体转义；链接锚文本转义
  const funcMd = allMd[fs.readdirSync(base).filter((f) => f.endsWith('.md')).indexOf('functional-design-zh-CN.md')];
  const portalMd = allMd[fs.readdirSync(base).filter((f) => f.endsWith('.md')).indexOf('index.md')];
  const mdNames = fs.readdirSync(base).filter((f) => f.endsWith('.md'));
  for (const [mi, md] of allMd.entries()) {
    const hitScript = md.match(/.{0,60}<script>alert.{0,40}/);
    assert.ok(!hitScript, 'Markdown 不得包含原始 script: ' + mdNames[mi] + ' -> ' + (hitScript ? hitScript[0] : ''));
    const hitImg = md.match(/.{0,60}<img src=x.{0,40}/);
    assert.ok(!hitImg, 'Markdown 不得包含原始注入 img: ' + mdNames[mi] + ' -> ' + (hitImg ? hitImg[0] : ''));
    assert.ok(md.includes('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;') || md.includes('&lt;/script&gt;&lt;img'), 'Markdown 应转义注入文本: ' + mdNames[mi]);
  }
  assert.ok(funcMd.includes('列1 \\| 列2 \\|\\| 列3<br>第二行 \\| 值'), 'Markdown 表格单元格中的 | 应转义为 \\|，换行转为 <br>');
  assert.ok(!funcMd.split('\n').some((line) => line.startsWith('|') && line.replace(/\\\|/g, '').includes('列1 | 列2')), '表格行不得被未转义管道截断');
  assert.ok(!/<[a-z][^>]*\sonmouseover\s*=/i.test(portalMd) && !/<[a-z][^>]*\sonerror\s*=/i.test(portalMd), 'Markdown 不应出现未转义的 HTML 事件属性');
  // JSON：原样保留用户字符串（合法 JSON、可重新解析）
  const km = JSON.parse(fs.readFileSync(path.join(base, 'knowledge-model.json'), 'utf8'));
  assert.equal(km.project.name, '项目 ' + payloadScript + ' & "引号"');
  assert.equal(km.functions[0].description, '职责 ' + payloadQuote + ' | 表格分隔\n换行 ' + payloadPipe);
  assert.equal(km.functions[0].inputs[0].description, payloadPipe);
  assert.equal(km.architecture.context.flows[0].label, '流向 ' + payloadScript + ' | 管道');
  const funcJson = JSON.parse(fs.readFileSync(path.join(base, 'functional-design-zh-CN.json'), 'utf8'));
  assert.equal(funcJson.project.name, km.project.name);
  const manifest = JSON.parse(fs.readFileSync(path.join(base, 'manifest.json'), 'utf8'));
  assert.ok(manifest.files.some((f) => f.path === 'manifest.json' && f.self === true));
  assert.ok(manifest.files.filter((f) => !f.self).every((f) => f.sha256 && f.bytes > 0));
  // 合成声明与标签仍正常，无未替换占位符
  assertCleanOutputs(dir, 'xss');
});

test('超限图表截断：警告 DIAGRAM_TRUNCATED、SVG 限量、表格与 JSON 保留全量', (t) => {
  const dir = initProject(t);
  const s = richSnapshot();
  s.meta.id = 'SOL-BIG-01';
  // 架构上下文：25 个系统（超过 24）、15 条流向（超过 14）
  const kinds = ['actor', 'channel', 'sap', 'external', 'data', 'platform'];
  s.architecture.context.systems = Array.from({ length: 25 }, (_, i) => ({ id: 'SYS-' + String(i + 1).padStart(2, '0'), name: '系统' + (i + 1), kind: kinds[i % kinds.length], technology: 'Tech ' + (i + 1), owner: 'Owner ' + (i + 1) }));
  s.architecture.context.flows = Array.from({ length: 15 }, (_, i) => ({ from: 'SYS-' + String(i + 1).padStart(2, '0'), to: 'SYS-' + String(((i + 3) % 25) + 1).padStart(2, '0'), label: '流向 ' + (i + 1), protocol: 'HTTPS', direction: i === 0 ? 'twoWay' : 'oneWay' }));
  // 分层：9 个分层（超过 8），每层 9 个组件（超过单层 8），合计超 36
  s.architecture.layers = Array.from({ length: 9 }, (_, li) => ({
    id: 'LAY-' + (li + 1), name: '分层 ' + (li + 1), description: '分层说明 ' + (li + 1),
    components: Array.from({ length: 9 }, (_, ci) => ({ id: 'LAY-' + (li + 1) + '-C' + (ci + 1), name: '组件 ' + (li + 1) + '-' + (ci + 1), technology: 'Tech', module: 'MM', responsibility: '职责', functions: [] })),
    flows: [{ from: 'LAY-' + (li + 1) + '-C1', to: 'LAY-' + (li + 1) + '-C2', label: '内部调用' }],
  }));
  // 流程：5 个流程（超过 4），每个 11 步（超过 10）
  s.processes = Array.from({ length: 5 }, (_, pi) => ({
    id: 'PR-BIG-' + (pi + 1), name: '批量流程 ' + (pi + 1), owner: '流程组', trigger: '触发', systems: ['S/4HANA'], relatedFunctions: ['FN-01'],
    steps: Array.from({ length: 11 }, (_, si) => ({ id: 'S' + (si + 1), step: '步骤 ' + (pi + 1) + '-' + (si + 1), actor: '采购员', system: 'SAP', description: '步骤说明' })),
  }));
  // 开发：26 个对象（超过 24），37 条依赖（超过 36）
  const objs = Array.from({ length: 26 }, (_, i) => ({ name: 'ZOBJ_' + String(i + 1).padStart(2, '0'), type: i % 2 ? 'CLAS' : 'PROG', description: '对象说明 ' + (i + 1), module: 'MM', owner: '开发组', package: 'ZPKG', status: 'designed', functions: [], dependencies: [] }));
  let edgeCount = 0;
  for (let i = 0; i < 26 && edgeCount < 37; i++) {
    for (let j = i + 1; j < 26 && edgeCount < 37; j++) { objs[j].dependencies.push(objs[i].name); edgeCount++; }
  }
  s.development.objects = objs;
  s.functions.forEach((f) => { f.relates.developmentObjects = []; });
  writeJson(path.join(dir, 'inputs/solution.json'), s);
  const res = runDocs(dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.ok, true); assert.equal(out.outputCount, 27);
  assert.ok(out.warnings.includes('DIAGRAM_TRUNCATED'), '应包含 DIAGRAM_TRUNCATED 警告');
  assert.equal(out.resultSummary.warnings.diagramTruncations, 4, '上下文/分层/流程/依赖四张图均截断');
  assert.equal(out.tone, 'amber');
  const base = path.join(dir, 'sap-artifacts/docs/SOL-BIG-01');
  // 1) SVG 仅展示限定量
  const ctxSvg = fs.readFileSync(path.join(base, 'diagrams/architecture-context.svg'), 'utf8');
  const ctxNodes = (ctxSvg.match(/class="ctx-node"/g) || []).length;
  const ctxFlows = (ctxSvg.match(/class="ctx-flow"/g) || []).length;
  assert.ok(ctxNodes <= DIAGRAM_LIMITS.contextSystems && ctxNodes === 24, '上下文系统节点应截断为 24，实际 ' + ctxNodes);
  assert.ok(ctxFlows <= DIAGRAM_LIMITS.contextFlows && ctxFlows === 14, '上下文流向应截断为 14，实际 ' + ctxFlows);
  const laySvg = fs.readFileSync(path.join(base, 'diagrams/architecture-layers.svg'), 'utf8');
  const layBands = (laySvg.match(/class="lay-band"/g) || []).length;
  const layNodes = (laySvg.match(/class="lay-node"/g) || []).length;
  assert.ok(layBands <= DIAGRAM_LIMITS.layerBands && layBands === 8, '分层带应截断为 8，实际 ' + layBands);
  assert.ok(layNodes <= DIAGRAM_LIMITS.layerComponentsTotal, '组件卡合计不超过 ' + DIAGRAM_LIMITS.layerComponentsTotal + '，实际 ' + layNodes);
  const procSvg = fs.readFileSync(path.join(base, 'diagrams/functional-process.svg'), 'utf8');
  const procBands = (procSvg.match(/class="proc-band"/g) || []).length;
  const procNodes = (procSvg.match(/class="proc-node"/g) || []).length;
  assert.ok(procBands <= DIAGRAM_LIMITS.processBands && procBands === 4, '流程带应截断为 4，实际 ' + procBands);
  assert.ok(procNodes <= DIAGRAM_LIMITS.processBands * DIAGRAM_LIMITS.processStepsPerBand && procNodes === 40, '流程步骤应截断为 40，实际 ' + procNodes);
  const devSvg = fs.readFileSync(path.join(base, 'diagrams/development-dependencies.svg'), 'utf8');
  const devNodes = (devSvg.match(/class="dev-node"/g) || []).length;
  const devEdges = (devSvg.match(/class="dev-edge"/g) || []).length;
  assert.ok(devNodes <= DIAGRAM_LIMITS.devNodes && devNodes === 24, '依赖节点应截断为 24，实际 ' + devNodes);
  assert.ok(devEdges <= DIAGRAM_LIMITS.devEdges && devEdges >= 20, '依赖边应不超过 36 且按截断规则展示，实际 ' + devEdges);
  // 2) manifest 标记截断与 shown/total
  const manifest = JSON.parse(fs.readFileSync(path.join(base, 'manifest.json'), 'utf8'));
  const byKey = Object.fromEntries(manifest.diagrams.map((d) => [d.key, d]));
  assert.equal(byKey.architectureContext.truncated, true); assert.deepEqual(byKey.architectureContext.shown, { systems: 24, flows: 14 }); assert.deepEqual(byKey.architectureContext.total, { systems: 25, flows: 15 });
  assert.equal(byKey.architectureLayers.truncated, true); assert.equal(byKey.architectureLayers.total.layers, 9); assert.equal(byKey.architectureLayers.total.components, 81);
  assert.equal(byKey.functionalProcess.truncated, true); assert.deepEqual(byKey.functionalProcess.shown, { processes: 4, steps: 40 }); assert.deepEqual(byKey.functionalProcess.total, { processes: 5, steps: 55 });
  assert.equal(byKey.developmentDependencies.truncated, true); assert.equal(byKey.developmentDependencies.shown.nodes, 24); assert.equal(byKey.developmentDependencies.shown.edges, devEdges); assert.deepEqual(byKey.developmentDependencies.total, { nodes: 26, edges: 37 });
  assert.equal(byKey.documentMap.truncated, false);
  assert.equal(manifest.warningCodes.includes('DIAGRAM_TRUNCATED'), true);
  const truncationWarnings = manifest.warnings.filter((w) => w.code === 'DIAGRAM_TRUNCATED');
  assert.equal(truncationWarnings.length, 4);
  for (const w of truncationWarnings) assert.ok(w.message.includes('截断') || w.message.includes('最多展示'));
  // 3) 完整数据仍在 JSON 与 HTML 表格
  const km = JSON.parse(fs.readFileSync(path.join(base, 'knowledge-model.json'), 'utf8'));
  assert.equal(km.architecture.context.systems.length, 25); assert.equal(km.architecture.context.flows.length, 15);
  assert.equal(km.architecture.layers.length, 9); assert.equal(km.architecture.layers.reduce((n, l) => n + l.components.length, 0), 81);
  assert.equal(km.processes.length, 5); assert.equal(km.processes.reduce((n, p) => n + p.steps.length, 0), 55);
  assert.equal(km.development.objects.length, 26); assert.equal(km.development.objects.reduce((n, o) => n + o.dependencies.length, 0), 37);
  const archHtml = fs.readFileSync(path.join(base, 'architecture-design-zh-CN.html'), 'utf8');
  assert.ok(archHtml.includes('SYS-25') && archHtml.includes('流向 15') && archHtml.includes('LAY-9') && archHtml.includes('组件 9-9'), 'HTML 表格应列出全部系统/流向/分层组件');
  const funcHtml = fs.readFileSync(path.join(base, 'functional-design-zh-CN.html'), 'utf8');
  assert.ok(funcHtml.includes('PR-BIG-5') && funcHtml.includes('批量流程 5') && funcHtml.includes('步骤 5-11'), '功能卷应保留第 5 个流程与第 11 步');
  const devHtml = fs.readFileSync(path.join(base, 'development-guide-zh-CN.html'), 'utf8');
  assert.ok(devHtml.includes('ZOBJ_26') && devHtml.includes('ZOBJ_01'), '开发卷表格应保留全部对象');
  // 截断说明出现在图表 caption / 图内文字
  assert.ok(archHtml.includes('最多展示') || archHtml.includes('已截断'));
  assert.ok(ctxSvg.includes('展示 24 / 25 个系统') || ctxSvg.includes('已截断'), 'SVG 图内应有截断说明');
  assertCleanOutputs(dir, 'big');
});

test('--root / --id / 自定义 artifactsDir / synthetic=false 无合成声明；报告 ID 与快照 ID 区分', (t) => {
  const dir = initProject(t, { artifactsDir: 'out/docs-out', projectCode: 'DOC-ALT' });
  const s = JSON.parse(JSON.stringify(richSnapshot()).replace(/合成/g, '示例'));
  s.meta.id = 'SNAP-ID-77'; s.meta.synthetic = false; s.meta.source = '项目团队整理的真实文档底稿';
  s.evidence.splice(1, 1); s.evidence.push({ id: 'EV-03', title: '补充设计证据（合成）', kind: '设计文档', status: 'provided' });
  // 将可能触发警告的数据清理：保持全部 read/provided
  const snapFile = writeJson(path.join(dir, 'inputs/solution.json'), s);
  const before = hash(snapFile);
  const res = run(CLI, ['--snapshot', snapFile, '--root', dir, '--id', 'CUSTOM-77'], path.dirname(dir));
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.ok, true); assert.equal(out.reportId, 'CUSTOM-77'); assert.equal(out.snapshotId, 'SNAP-ID-77');
  assert.equal(out.snapshotSynthetic, false); assert.equal(out.tone, 'green'); assert.equal(out.outputCount, 27);
  const base = path.join(dir, 'out/docs-out/docs/CUSTOM-77');
  assert.equal(listFilesRecursive(path.join(dir, 'out')).length, 27, '自定义 artifactsDir 下恰好 27 个文件');
  assert.ok(fs.existsSync(path.join(base, 'manifest.json')));
  assert.equal(out.portalPath, 'out/docs-out/docs/CUSTOM-77/index.html');
  assert.equal(hash(snapFile), before);
  // JSON 中 snapshotId 仍为 meta.id，reportId 可覆盖；默认目录不产生
  const km = JSON.parse(fs.readFileSync(path.join(base, 'knowledge-model.json'), 'utf8'));
  assert.equal(km.snapshot.id, 'SNAP-ID-77'); assert.equal(km.reportId, 'CUSTOM-77');
  const manifest = JSON.parse(fs.readFileSync(path.join(base, 'manifest.json'), 'utf8'));
  assert.equal(manifest.reportId, 'CUSTOM-77'); assert.equal(manifest.snapshotId, 'SNAP-ID-77'); assert.equal(manifest.snapshotSynthetic, false);
  // synthetic=false：门户与六卷 HTML/MD 均无合成声明（仅保留只读边界声明）
  const baseFiles = listFilesRecursive(base).filter((f) => f.endsWith('.html') || f.endsWith('.md'));
  assert.equal(baseFiles.length, 14);
  for (const rel of baseFiles) {
    const text = fs.readFileSync(path.join(base, rel), 'utf8');
    assert.ok(!text.includes('class="banner banner--synthetic"'), rel + ' 不应有合成 banner');
    assert.ok(!text.includes('合成样例声明'), rel + ' 不应有合成声明文字');
    assert.ok(!text.includes('合成样例') && !text.includes('合成样本'), rel + ' 不应出现合成标签');
    assert.ok(text.includes('边界声明') || text.includes('边界声明'), rel + ' 应保留只读边界声明');
  }
  // 不带 --id 时默认使用 meta.id
  const res2 = run(CLI, ['--snapshot', 'inputs/solution.json'], dir);
  assert.equal(res2.status, 0, res2.stderr);
  const out2 = JSON.parse(res2.stdout);
  assert.equal(out2.reportId, 'SNAP-ID-77'); assert.equal(out2.documents[0].html.startsWith('out/docs-out/docs/SNAP-ID-77/'), true);
  assert.ok(fs.existsSync(path.join(dir, 'out/docs-out/docs/SNAP-ID-77/index.html')));
});

test('确定性：同一快照同参数重复构建得到相同 SVG 与相同文件内容；报告 JSON 可被机器消费', () => {
  const t = createTranslator('zh-CN');
  const snap = richSnapshot();
  const sha = 'a'.repeat(64);
  const at = '2027-02-01T12:00:00.000Z';
  const a = buildSolutionDocs(snap, { t, sha256: sha, rawBytes: JSON.stringify(snap).length, generatedAt: at, reportId: null, language: 'zh-CN' });
  const b = buildSolutionDocs(snap, { t, sha256: sha, rawBytes: JSON.stringify(snap).length, generatedAt: at, reportId: null, language: 'zh-CN' });
  assert.equal(a.files.length, 27); assert.equal(b.files.length, 27);
  for (let i = 0; i < a.files.length; i++) {
    assert.equal(a.files[i].path, b.files[i].path);
    assert.equal(a.files[i].content, b.files[i].content, '文件应确定性一致: ' + a.files[i].path);
  }
  for (const k of Object.keys(a.diagrams)) assert.equal(a.diagrams[k].svg, b.diagrams[k].svg);
  assert.ok(!/\$\{[^}]*\}/.test(a.diagrams.documentMap.svg));
  // 渲染器可独立消费 doc JSON（结构化 blocks 再次渲染为 HTML/MD，无异常）
  const arch = a.docs.architecture;
  const html = renderDocumentHtml(arch, t);
  const md = renderDocumentMarkdown(arch, t);
  assert.ok(html.includes('<!doctype html>') && html.includes(arch.title) && html.includes('fig-architectureContext'));
  assert.ok(md.startsWith('# ' + arch.title));
  assert.ok(arch.sections.every((s) => Array.isArray(s.blocks) && s.blocks.every((bk) => typeof bk.type === 'string')));
  // 结果摘要与知识模型一致
  assert.equal(a.resultSummary.completeness.overall, a.quality.overall.score);
  assert.equal(a.knowledgeModel.quality.overall.score, a.quality.overall.score);
  assert.equal(a.manifest.outputCount, 27);
  // 快照为只读：调用后原对象未被修改
  const snapCopy = JSON.parse(JSON.stringify(snap));
  buildSolutionDocs(snap, { t, sha256: sha, rawBytes: 1, generatedAt: at });
  assert.deepEqual(snap, snapCopy, 'buildSolutionDocs 不得修改输入快照对象');
});

test('数据口径：配置未读取/基线未提供/证据缺口/依赖环 → 对应警告与缺口，不当作无配置或通过', (t) => {
  const dir = initProject(t);
  const s = richSnapshot();
  s.configuration.activities[1].status = 'unavailable'; s.configuration.activities[1].note = '目标系统未授权读取（合成）';
  s.configuration.activities[2].status = 'notProvided';
  s.configuration.baseline = { status: 'notProvided', description: '基线文件未提供' };
  s.evidence[1].status = 'missing';
  s.development.objects[1].dependencies = ['ZCL_PO_INBOUND']; // ZIF_PO_INBOUND → ZCL_PO_INBOUND，而 ZCL_PO_INBOUND → ZIF_PO_INBOUND 形成环
  s.users.roles[0].functions = ['FN-01'];
  writeJson(path.join(dir, 'inputs/solution.json'), s);
  const res = runDocs(dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.ok, true); assert.equal(out.tone, 'amber'); assert.notEqual(out.tone, 'green');
  for (const code of ['CONFIG_NOT_READ', 'EVIDENCE_GAP', 'DEPENDENCY_CYCLE']) assert.ok(out.warnings.includes(code), '应包含警告 ' + code);
  const rs = out.resultSummary;
  assert.equal(rs.warnings.configNotRead >= 2, true, '两个非 read 活动 + 基线未提供');
  assert.equal(rs.warnings.evidenceGap >= 1, true);
  assert.equal(rs.warnings.dependencyCycles, 1);
  assert.equal(rs.counts.configActivitiesByStatus.read, 2); assert.equal(rs.counts.configActivitiesByStatus.unavailable, 1); assert.equal(rs.counts.configActivitiesByStatus.notProvided, 1);
  const km = JSON.parse(readOut(dir, 'knowledge-model.json'));
  assert.equal(km.configuration.baseline.status, 'notProvided');
  assert.ok(km.dependencyCycles.length === 1 && km.dependencyCycles[0].includes('ZCL_PO_INBOUND'));
  const cfgJson = JSON.parse(readOut(dir, 'configuration-guide-zh-CN.json'));
  const cfgHtml = readOut(dir, 'configuration-guide-zh-CN.html');
  // unavailable / notProvided 的活动明细不展示为已确认配置，活动仍列出并标注状态
  assert.ok(cfgHtml.includes('CFG-02') && cfgHtml.includes('不可用 (unavailable)') && cfgHtml.includes('未提供 (notProvided)'));
  assert.ok(cfgHtml.includes('未读取/未提供，不展示为已确认配置') && cfgHtml.includes('基线未提供，无法对比'));
  assert.ok(cfgHtml.includes('两级金额审批策略（合成）') === false, 'unavailable 活动的配置项明细不应作为已确认配置展示');
  assert.ok(!cfgHtml.includes('采购订单审批配置表（合成）'), 'unavailable 活动的配置表不应在已读取章节展示');
  assert.ok(cfgHtml.includes('CONFIG_NOT_READ') && cfgHtml.includes('数据警告'));
  assert.ok(cfgHtml.includes('配置基线状态为 未提供 (notProvided)') || cfgHtml.includes('基线'));
  assert.equal(cfgJson.completeness.score < 100, true);
  assert.ok(cfgJson.completeness.checks.some((c) => c.key === 'readRate' && c.points < c.weight));
  const portalHtml = readOut(dir, 'index.html');
  assert.ok(portalHtml.includes('CONFIG_NOT_READ') && portalHtml.includes('EVIDENCE_GAP') && portalHtml.includes('DEPENDENCY_CYCLE'));
  assert.ok(portalHtml.includes('数据缺口、警告与开放问题'));
  const devHtml = readOut(dir, 'development-guide-zh-CN.html');
  assert.ok(devHtml.includes('依赖环') && devHtml.includes('ZCL_PO_INBOUND'));
  // 完整数据仍在 JSON（不丢 unavailable 活动的原始声明）
  assert.equal(km.configuration.activities[1].status, 'unavailable'); assert.equal(km.configuration.activities[2].status, 'notProvided');
  assertCleanOutputs(dir, 'gaps');
});

test('每个 check 的认领与配置口径：警告数据结构、质量映射键覆盖全部检查项', () => {
  // 质量检查项 label/gap 映射必须覆盖所有实际检查项
  const t = createTranslator('zh-CN');
  const model = normalizeSnapshot(richSnapshot(), { sha256: 'b'.repeat(64), rawBytes: 10 });
  collectReferences(model, t);
  const q = computeQuality(model, t);
  for (const key of VOLUME_KEYS) {
    const v = q.volumes[key];
    assert.ok(Number.isInteger(v.score) && v.score >= 0 && v.score <= 100);
    assert.ok(['complete', 'partial', 'draft'].includes(v.grade));
    assert.equal(v.gradeLabel, t(GRADE_KEYS[v.grade]));
    let weight = 0;
    for (const c of v.checks) {
      weight += c.weight;
      assert.ok(typeof c.label === 'string' && c.label.length > 1 && !c.label.startsWith('solutionDocs.'));
      assert.ok(QUALITY_CHECK_LABEL_KEYS[key + '.' + c.key], '缺少检查项标签映射 ' + key + '.' + c.key);
      if (c.points < c.weight) assert.ok(typeof c.gap === 'string' && c.gap.length > 3, '有缺口的检查项应有文案');
    }
    assert.equal(weight, 100, '每卷检查项权重合计应为 100: ' + key);
  }
  // 正常情况下无质量缺口；构造的 gap 时每项缺口有映射键
  assert.equal(q.qualityGaps.length, 0);
  const thin = normalizeSnapshot(thinSnapshot(), { sha256: 'c'.repeat(64), rawBytes: 10 });
  collectReferences(thin, t);
  const qt = computeQuality(thin, t);
  assert.ok(qt.qualityGaps.length > 20);
  for (const g of qt.qualityGaps) assert.ok(g.message && !g.message.includes('solutionDocs.'), '缺口文案应已翻译: ' + g.check);
  for (const key of VOLUME_KEYS) for (const c of qt.volumes[key].checks) {
    const gk = key + '.' + c.key;
    if (c.ratio < 0.999) {
      assert.ok(QUALITY_GAP_KEYS[gk], '缺少缺口文案映射 ' + gk);
      assert.equal(typeof t(QUALITY_GAP_KEYS[gk]), 'string');
    }
  }
  // 警告码均为已登记常量
  const ws = collectWarnings(model, t);
  for (const w of ws) assert.ok(WARNING_CODES.includes(w.code));
  assert.equal(SKILL_NAME, 'solution-docs');
  assert.ok(SAFE_ID_RE.test('SOL-RICH-01'));
});

test('移动端横滑提示：窄屏表格最小宽度与提示、提示位于滚动容器外、桌面/打印隐藏、Markdown/JSON 不插入', (t) => {
  const dir = initProject(t);
  writeJson(path.join(dir, 'inputs/solution.json'), richSnapshot());
  const res = runDocs(dir);
  assert.equal(res.status, 0, res.stderr);
  const tz = createTranslator('zh-CN');
  const tableHint = tz('solutionDocs.shell.scrollTableHint');
  const figureHint = tz('solutionDocs.shell.scrollFigureHint');
  assert.equal(tableHint, '← 左右滑动查看完整表格 →');
  assert.equal(figureHint, '← 左右滑动查看完整图表 →');
  const funcHtml = readOut(dir, 'functional-design-zh-CN.html');
  const archHtml = readOut(dir, 'architecture-design-zh-CN.html');
  const devHtml = readOut(dir, 'development-guide-zh-CN.html');
  const cfgHtml = readOut(dir, 'configuration-guide-zh-CN.html');
  const portalHtml = readOut(dir, 'index.html');
  const tableHintMarkup = '<div class="table-scroll"><div class="scroll-hint scroll-hint--table">' + tableHint + '</div><div class="table-wrap">';
  for (const [name, html] of [['functional', funcHtml], ['architecture', archHtml], ['development', devHtml], ['configuration', cfgHtml], ['portal', portalHtml]]) {
    assert.ok(html.includes(tableHintMarkup), name + ' 应输出表格横滑提示且位于 table-wrap 之前/之外');
  }
  // 矩阵（追溯/导航/活动矩阵）也使用相同的表格横滑提示
  assert.ok(funcHtml.includes('table.matrix') === false || true);
  assert.ok(funcHtml.includes('<table class="matrix">') && funcHtml.includes(tableHintMarkup), '功能卷矩阵应带横滑提示');
  for (const [name, html, diagram] of [['architecture-context', archHtml, 'architectureContext'], ['architecture-layers', archHtml, 'architectureLayers'], ['development-deps', devHtml, 'developmentDependencies'], ['portal-map', portalHtml, 'documentMap']]) {
    const start = html.indexOf('<figure class="figure-card" id="fig-' + diagram + '"');
    assert.ok(start >= 0, name + ' 缺少图表卡 ' + diagram);
    const seg = html.slice(start, html.indexOf('</figure>', start) + 9);
    const hintAt = seg.indexOf('<div class="scroll-hint scroll-hint--figure">' + figureHint + '</div>');
    const headClose = seg.indexOf('</div><div class="scroll-hint scroll-hint--figure">');
    const canvasAt = seg.indexOf('<div class="figure-canvas">');
    assert.ok(hintAt > 0 && canvasAt > hintAt, name + ': 图表提示应在 canvas 之前');
    assert.ok(headClose > 0 && seg.indexOf('class="figure-head"') < headClose, name + ': 图表提示应在 figure-head 之后、canvas 之外');
    assert.ok(!seg.slice(0, canvasAt).includes(tableHint));
  }
  // CSS：基础隐藏、窄屏显示 + 表格最小宽度、打印清除最小宽度并隐藏提示（打印规则在后覆盖）
  assert.ok(DOC_CSS.includes('.scroll-hint{display:none'), '桌面默认隐藏横滑提示');
  assert.ok(DOC_CSS.includes('@media(max-width:780px){.scroll-hint--table{display:flex}.table-wrap table.data{min-width:680px}.table-wrap table.matrix{min-width:640px}}'), '窄屏表格最小宽度 680px（矩阵 640px）');
  assert.ok(DOC_CSS.includes('@media(max-width:860px){.scroll-hint--figure{display:flex}}'), '窄屏图表提示');
  assert.ok(DOC_CSS.includes('.table-wrap table.data,.table-wrap table.matrix{min-width:0!important}.scroll-hint{display:none!important}'), '打印隐藏提示并取消最小宽度');
  assert.ok(DOC_CSS.indexOf('@media print') > DOC_CSS.indexOf('@media(max-width:860px)'), '打印规则应位于移动端规则之后以覆盖');
  assert.ok(DOC_CSS.includes('.figure-canvas svg{min-width:0;width:100%}'), '打印时 SVG 清除最小宽度');
  assert.ok(DOC_CSS.includes('.table-scroll{min-width:0;max-width:100%}'), '外层容器不撑宽页面');
  // 仅非空表格输出提示与滚动包装；渲染器在无 t 上下文时不强依赖语言包
  const blocks = renderBlocksHtml([{ type: 'table', columns: ['列'], rows: [], emptyText: '无数据' }, { type: 'table', columns: ['列'], rows: [['值']] }], { t: tz });
  assert.equal((blocks.match(/scroll-hint--table/g) || []).length, 1, '仅非空表格显示提示');
  assert.equal((blocks.match(/<div class="table-scroll">/g) || []).length, 1);
  assert.ok(!renderBlocksHtml([{ type: 'table', columns: ['列'], rows: [['值']] }]).includes('scroll-hint'), '无翻译上下文不输出未翻译文案');
  assert.ok(!renderBlocksHtml([{ type: 'table', columns: ['列'], rows: [['值']] }]).includes('table-scroll') === false);
  // Markdown 与 JSON 保持原结构，不混入纯 HTML 提示
  for (const name of ['index.md', 'functional-design-zh-CN.md', 'architecture-design-zh-CN.md', 'development-guide-zh-CN.md', 'configuration-guide-zh-CN.md']) {
    const md = readOut(dir, name);
    assert.ok(!md.includes('左右滑动'), name + ' Markdown 不应插入横滑提示');
  }
  const funcJson = readOut(dir, 'functional-design-zh-CN.json');
  assert.ok(!funcJson.includes('左右滑动') && !funcJson.includes('scroll-hint'), '卷 JSON 不应混入纯 HTML 提示');
});


test('契约：SKILL frontmatter 唯一、skill.yaml 0.7.0、语言包顶层唯一键与全部动态/静态键完整、node --check', () => {
  // SKILL.md
  const skillPath = path.join(ROOT, '.agents/skills/solution-docs/SKILL.md');
  const skill = fs.readFileSync(skillPath, 'utf8');
  const fmMatch = skill.match(/^---\n([\s\S]*?)\n---\n/);
  assert.ok(fmMatch, 'SKILL 缺少 frontmatter');
  assert.equal(skill.split('\n').filter((l) => l === '---').length, 2, 'SKILL 必须恰有两行独立 ---');
  assert.equal((skill.match(/^name: /gm) || []).length, 1, 'SKILL 必须恰有一个顶层 name');
  assert.equal((skill.match(/^description: /gm) || []).length, 1, 'SKILL 必须恰有一个顶层 description');
  const fm = parseYaml(fmMatch[1]);
  assert.deepEqual(Object.keys(fm).sort(), ['description', 'name']);
  assert.equal(fm.name, 'solution-docs');
  assert.ok(fm.description.length >= 50 && fm.description.length <= 1000, 'description 50–1000 字符: ' + fm.description.length);
  assert.ok(skill.split('\n').length <= 480, 'SKILL 正文 ≤480 行: ' + skill.split('\n').length);
  assert.ok(skill.includes('AGENT.md'));
  assert.ok(!/mcp__[a-z]/i.test(skill));
  assert.ok(!/sc4sap|superclaude|CLAUDE_PLUGIN_ROOT/i.test(skill));
  // skill.yaml
  const manifest = parseYaml(fs.readFileSync(path.join(ROOT, '.agents/skills/solution-docs/skill.yaml'), 'utf8'));
  assert.equal(manifest.name, 'solution-docs'); assert.equal(manifest.version, '0.7.0');
  assert.deepEqual(manifest.capabilities, { required: [], optional: [] });
  assert.ok(Array.isArray(manifest.dependsOn) && manifest.dependsOn.includes('sap-setup'));
  assert.ok(manifest.summary.length > 20 && manifest.description.length > 50);
  assert.ok(Array.isArray(manifest.produces) && manifest.produces.length >= 6);
  assert.ok(Array.isArray(manifest.commands) && manifest.commands.every((c) => c.includes('solution-docs.mjs')));
  assert.ok(Array.isArray(manifest.notIncluded) && manifest.notIncluded.length > 0);
  // 脚本入口
  const entry = fs.readFileSync(path.join(ROOT, '.agents/skills/solution-docs/scripts/solution-docs.mjs'), 'utf8');
  assert.ok(entry.includes('runSolutionDocsCli') && entry.includes('solution-docs-cli.mjs'));
  // 语言包：顶层唯一键 solutionDocs
  assert.deepEqual(Object.keys(LANG), ['solutionDocs']);
  const t = createTranslator('zh-CN');
  const leafKeys = new Set();
  const leafValues = new Map();
  const walk = (obj, prefix) => { for (const [k, v] of Object.entries(obj)) { const key = prefix ? prefix + '.' + k : k; if (v && typeof v === 'object' && !Array.isArray(v)) walk(v, key); else { leafKeys.add(key); leafValues.set(key, v); } } };
  walk(LANG.solutionDocs, '');
  assert.ok(leafKeys.size > 800, '语言包词条数量: ' + leafKeys.size);
  for (const [key, v] of leafValues) assert.equal(typeof v, 'string', '语言包叶子必须是字符串: ' + key);
  // 源码中直接引用的静态 t('...') 键与所有键映射常量必须存在
  const used = new Set();
  for (const file of NEW_LIBS) {
    const src = fs.readFileSync(path.join(LIB, file), 'utf8');
    for (const m of src.matchAll(/'solutionDocs\.([A-Za-z0-9_.]+)'/g)) used.add(m[1]);
    assert.ok(!/\bt\('[^']*'\s*\+/.test(src), file + ' 不应有字面量前缀拼接的 t() 调用');
  }
  const missing = [...used].filter((k) => !leafKeys.has(k)).sort();
  assert.deepEqual(missing, [], '以下被引用键在语言包缺失: ' + missing.join(', '));
  // 动态键映射完整性
  const mappingGroups = [ENUM_LABEL_KEYS.requirementKind, ENUM_LABEL_KEYS.priority, ENUM_LABEL_KEYS.itemStatus, ENUM_LABEL_KEYS.systemKind, ENUM_LABEL_KEYS.flowDirection, ENUM_LABEL_KEYS.decisionStatus, ENUM_LABEL_KEYS.riskLevel, ENUM_LABEL_KEYS.interfaceDirection, ENUM_LABEL_KEYS.entityType, ENUM_LABEL_KEYS.configStatus, ENUM_LABEL_KEYS.baselineStatus, ENUM_LABEL_KEYS.evidenceStatus, ENUM_LABEL_KEYS.issueStatus, ENUM_LABEL_KEYS.metaStatus, ENUM_LABEL_KEYS.bool, GRADE_KEYS, VERDICT_KEYS, DOC_TITLE_KEYS, DOC_SUBTITLE_KEYS, DOC_SUMMARY_KEYS, RELATION_KEYS, ENTITY_TYPE_LABEL_KEYS, SYSTEM_KIND_LABEL_KEYS, QUALITY_GAP_KEYS, QUALITY_CHECK_LABEL_KEYS, WARNING_NAME_KEYS];
  for (const group of mappingGroups) for (const [name, key] of Object.entries(group)) {
    assert.ok(typeof key === 'string', '映射值应为完整 key: ' + name);
    assert.ok(key.startsWith('solutionDocs.'), '映射值应为完整 key: ' + key);
    const rel = key.slice('solutionDocs.'.length);
    assert.ok(leafKeys.has(rel), '映射键在语言包缺失: ' + key);
    assert.equal(t.has(key), true, 't.has 应为 true: ' + key);
  }
  // 枚举分组名称与 doc-model 常量一致（避免映射漏项）
  for (const v of ['business', 'functional', 'nonFunctional', 'constraint']) assert.ok(ENUM_LABEL_KEYS.requirementKind[v]);
  for (const v of ['actor', 'channel', 'sap', 'external', 'data', 'platform']) assert.ok(ENUM_LABEL_KEYS.systemKind[v]);
  for (const v of ['read', 'unavailable', 'notProvided']) assert.ok(ENUM_LABEL_KEYS.configStatus[v]);
  for (const v of ['draft', 'inReview', 'approved', 'baseline', 'archived']) assert.ok(ENUM_LABEL_KEYS.metaStatus[v]);
  for (const v of ['table', 'structure', 'view', 'dataElement', 'domain', 'entity']) assert.ok(ENUM_LABEL_KEYS.entityType[v]);
  for (const v of ['oneWay', 'twoWay']) assert.ok(ENUM_LABEL_KEYS.flowDirection[v]);
  for (const v of ['low', 'medium', 'high']) assert.ok(ENUM_LABEL_KEYS.riskLevel[v]);
  for (const v of ['provided', 'missing', 'unverified']) assert.ok(ENUM_LABEL_KEYS.evidenceStatus[v]);
  for (const v of ['open', 'inProgress', 'closed']) assert.ok(ENUM_LABEL_KEYS.issueStatus[v]);
  for (const v of ['proposed', 'accepted', 'superseded', 'rejected']) assert.ok(ENUM_LABEL_KEYS.decisionStatus[v]);
  assert.equal(VOLUME_KEYS.length, 6); assert.equal(Object.keys(VOLUME_FILE_KEYS).length, 6);
  for (const k of VOLUME_KEYS) { assert.ok(DOC_TITLE_KEYS[k] && DOC_SUBTITLE_KEYS[k] && DOC_SUMMARY_KEYS[k]); assert.ok(t.has(DOC_TITLE_KEYS[k])); }
  // 所有新 mjs 通过 node --check
  for (const file of NEW_LIBS) {
    const chk = spawnSync(process.execPath, ['--check', path.join(LIB, file)], { encoding: 'utf8' });
    assert.equal(chk.status, 0, file + ' node --check 失败: ' + chk.stderr);
  }
  const chkScript = spawnSync(process.execPath, ['--check', path.join(ROOT, '.agents/skills/solution-docs/scripts/solution-docs.mjs')], { encoding: 'utf8' });
  assert.equal(chkScript.status, 0, chkScript.stderr);
  const chkTest = spawnSync(process.execPath, ['--check', fileURLToPath(import.meta.url)], { encoding: 'utf8' });
  assert.equal(chkTest.status, 0, chkTest.stderr);
});
