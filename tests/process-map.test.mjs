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
  FITS, LEVELS, WARNING_CODES, FIT_LABEL_KEYS, FIT_CHART_KEYS, LEVEL_LABEL_KEYS, SUGGESTION_KEYS,
  WARNING_KEYS, SYNTHETIC_VALUE_KEYS, OVERVIEW_COLUMN_KEYS, DETAIL_COLUMN_KEYS, CBO_COLUMN_KEYS, SYSTEM_COLUMN_KEYS,
  REASON_CODES, DIAGRAM_NODE_LIMIT, FLOW_NODE_LIMIT,
} from '../.agents/sap/toolkit/lib/process-map.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SETUP = path.join(ROOT, '.agents/skills/sap-setup/scripts/sap-setup.mjs');
const CLI = path.join(ROOT, '.agents/skills/process-map/scripts/process-map.mjs');
const LANG_PATH = path.join(ROOT, '.agents/sap/authoring/lang/zh-CN/processMap.json');
const LANG = JSON.parse(fs.readFileSync(LANG_PATH, 'utf8'));

function tempDir(t) { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sap-agent-pack-process-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); return dir; }
function writeJson(file, value) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(value, null, 2)); return file; }
function run(script, args, cwd) { return spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' }); }
function failOf(res) { return JSON.parse(res.stderr); }
function hash(file) { return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'); }
function runDirs(dir) { const base = path.join(dir, '.sap-workbench/runs'); return fs.existsSync(base) ? fs.readdirSync(base).sort() : []; }

function initProject(t, code = 'PM-TEST') {
  const dir = tempDir(t);
  const answers = writeJson(path.join(dir, 'inputs/setup.json'), { projectCode: code, projectName: '流程地图测试项目', language: 'zh-CN', modules: ['MM'], businessCountries: ['CN'] });
  const res = run(SETUP, ['init', '--answers', answers], dir);
  assert.equal(res.status, 0, res.stderr);
  return dir;
}

function meta(id, synthetic = true) {
  return { id, synthetic, capturedAt: '2027-01-20T09:00:00+08:00', source: '合成样例：采购流程工作坊整理', system: { sid: 'QAS', client: '100' }, asOf: '2027-01-20' };
}
function n(id, name, level, parent, fit, extra = {}) {
  const node = { id, name, level, fit };
  if (parent) node.parent = parent;
  return { ...node, ...extra };
}

function richSnapshot() {
  return {
    schemaVersion: 1,
    meta: meta('PM-MM-2027'),
    scope: { module: 'MM', processName: '采购到付款' },
    nodes: [
      n('DOM-P2P', '采购到付款', 'L1', null, 'partial', { owner: '采购流程组', system: 'S/4HANA', description: '端到端采购主流程域', note: '域级流程部分满足：合成样例' }),
      n('DOM-VENDOR', '供应商管理', 'L1', null, 'fit', { owner: '采购部', system: 'S/4HANA' }),
      n('PR', '采购申请', 'L2', 'DOM-P2P', 'fit', { owner: '采购部', system: 'S/4HANA', cboObjects: ['ZMMT_PR_HDR', 'ZMMT_PR_ITEM'] }),
      n('PO', '采购订单', 'L2', 'DOM-P2P', 'partial', { owner: '采购部', systems: ['S/4HANA', 'ZMM_APPROVAL'], cboObjects: ['ZMMT_PO_HDR', 'ZMMT_PO_ITEM'], note: '审批流尚未覆盖委外订单' }),
      n('GR', '收货与发票校验', 'L2', 'DOM-P2P', 'gap', { owner: '仓储部', system: 'S/4HANA', cboObjects: ['ZMMT_GR_DOC'], note: '发票校验未纳入当前流程' }),
      n('AN', '供应商评估', 'L2', 'DOM-P2P', 'notAssessed', { owner: '采购部', system: 'S/4HANA' }),
      n('VENDOR-ONBOARD', '供应商准入', 'L2', 'DOM-VENDOR', 'fit', { owner: '采购部', system: 'S/4HANA', cboObjects: ['ZMMT_VENDOR'] }),
      n('PR-CREATE', '创建采购申请', 'L3', 'PR', 'fit', { owner: '采购员', system: 'S/4HANA', cboObjects: ['ZMMT_PR_HDR'], inputs: ['需求清单'], outputs: ['采购申请'], controls: ['预算检查'] }),
      n('PR-APPROVE', '审批采购申请', 'L3', 'PR', 'fit', { owner: '审批人', system: 'ZMM_APPROVAL', cboObjects: ['ZMMT_PR_ITEM'] }),
      n('PO-CREATE', '创建采购订单', 'L3', 'PO', 'fit', { owner: '采购员', system: 'S/4HANA', cboObjects: ['ZMMT_PO_HDR'] }),
      n('PO-APPROVE', '审批采购订单', 'L3', 'PO', 'partial', { owner: '审批人', system: 'ZMM_APPROVAL', note: '委外订单审批待补' }),
      n('PO-APPROVE-1', '金额分档校验', 'L4', 'PO-APPROVE', 'fit', { owner: '审批人', system: 'ZMM_APPROVAL', controls: ['金额阈值'] }),
      n('GR-POST', '收货过账', 'L3', 'GR', 'fit', { owner: '仓管员', system: 'S/4HANA', cboObjects: ['ZMMT_GR_DOC'] }),
      n('IV-VERIFY', '发票校验', 'L3', 'GR', 'gap', { owner: '财务共享', system: 'S/4HANA', cboObjects: ['ZMMT_IV_DOC'], note: '发票校验未与收货集成' }),
    ],
    edges: [
      { from: 'VENDOR-ONBOARD', to: 'PR-CREATE', label: '准入完成后可申请' },
      { from: 'PR-CREATE', to: 'PR-APPROVE', label: '提交审批' },
      { from: 'PR-APPROVE', to: 'PO-CREATE', label: '转采购订单' },
      { from: 'PO-CREATE', to: 'PO-APPROVE', label: '提交审批' },
      { from: 'PO-APPROVE', to: 'PO-APPROVE-1', label: '金额分档' },
      { from: 'PO-APPROVE', to: 'GR-POST', label: '审批通过后收货' },
      { from: 'GR-POST', to: 'IV-VERIFY', label: '收货后校验发票' },
    ],
  };
}

function collectPlaceholders(node, set) {
  if (typeof node === 'string') { for (const m of node.matchAll(/\{(\w+)\}/g)) set.add(m[1]); }
  else if (node && typeof node === 'object') for (const value of Object.values(node)) collectPlaceholders(value, set);
}
const PLACEHOLDERS = new Set();
collectPlaceholders(LANG.processMap, PLACEHOLDERS);
const PLACEHOLDER_RE = new RegExp('\\{(?:' + [...PLACEHOLDERS].join('|') + ')\\}');

function assertPaths(out, id) {
  assert.equal(out.htmlPath, 'sap-artifacts/process/' + id + '/' + id + '-process-map-zh-CN.html');
  assert.equal(out.markdownPath, 'sap-artifacts/process/' + id + '/' + id + '-process-map-zh-CN.md');
  assert.equal(out.jsonPath, 'sap-artifacts/process/' + id + '/' + id + '-process-map-zh-CN.json');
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
    assert.ok(!text.includes('MISSING_I18N'), label + ' ' + name + ' 不应包含 MISSING_I18N');
    assert.ok(!text.includes('undefined'), label + ' ' + name + ' 不应包含 undefined');
    assert.ok(!PLACEHOLDER_RE.test(text), label + ' ' + name + ' 不应残留未替换占位符');
  }
  return o;
}

test('process-map：合成快照成功路径 → red、SVG 层级/流程图、KPI、三格式产物与证据', (t) => {
  const dir = initProject(t);
  const snap = richSnapshot();
  const sf = writeJson(path.join(dir, 'inputs/process.json'), snap);
  const beforeSnap = hash(sf);
  const configFile = path.join(dir, '.sap-workbench/project.yaml');
  const beforeConfig = hash(configFile);
  const res = run(CLI, ['--snapshot', 'inputs/process.json'], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.ok, true); assert.equal(out.skill, 'process-map');
  assert.equal(out.reportId, 'PM-MM-2027'); assert.equal(out.snapshotId, 'PM-MM-2027');
  assert.equal(out.tone, 'red'); assert.equal(out.snapshotSynthetic, true); assert.deepEqual(out.warnings, []);
  assert.match(out.verdict, /Gap/); assert.match(out.verdict, /未评估不计为 fit/);
  assertPaths(out, 'PM-MM-2027');
  const rs = out.resultSummary;
  assert.deepEqual(rs.counts.nodes, { total: 14, byLevel: { L1: 2, L2: 5, L3: 6, L4: 1 }, byFit: { fit: 8, partial: 3, gap: 2, notAssessed: 1 }, assessed: 13, fit: 8, partial: 3, gaps: 2, notAssessed: 1 });
  assert.deepEqual(rs.counts.cbo, { distinct: 7, assignments: 11, nodesWithCbo: 9 });
  assert.deepEqual(rs.counts.systems, { distinct: 2, nodesWithSystem: 14 });
  assert.deepEqual(rs.counts.owners, { distinct: 7, nodesWithOwner: 14 });
  assert.deepEqual(rs.counts.edges, { total: 7, flowNodes: 8 });
  assert.deepEqual(rs.counts.warnings, { total: 0, codes: [] });
  assert.deepEqual(rs.ratios, { fitOfTotal: 0.5714, fitOfAssessed: 0.6154, assessedOfTotal: 0.9286, partialOfTotal: 0.2143, gapOfTotal: 0.1429, notAssessedOfTotal: 0.0714 });
  assert.deepEqual(rs.reasonCodes, ['GAP_PRESENT', 'PARTIAL_PRESENT', 'NOT_ASSESSED_PRESENT']);
  assert.deepEqual(rs.gapNodeIds, ['GR', 'IV-VERIFY']);
  assert.deepEqual(rs.partialNodeIds, ['DOM-P2P', 'PO', 'PO-APPROVE']);
  assert.deepEqual(rs.notAssessedNodeIds, ['AN']);
  assert.equal(rs.snapshotSynthetic, true); assert.equal(rs.snapshotSha256, beforeSnap);

  const { html, md, report, jsonText } = assertCleanOutputs(dir, out, 'rich');
  assert.equal(report.kind, 'process-map'); assert.equal(report.id, 'PM-MM-2027'); assert.equal(report.language, 'zh-CN');
  assert.equal(report.snapshot.id, 'PM-MM-2027'); assert.equal(report.snapshot.synthetic, true); assert.equal(report.snapshot.sha256, beforeSnap);
  assert.equal(report.snapshot.asOf, '2027-01-20'); assert.equal(report.snapshot.source, '合成样例：采购流程工作坊整理');
  assert.deepEqual(report.scope, { module: 'MM', processName: '采购到付款' });
  assert.equal(report.nodes.length, 14); assert.equal(report.edges.length, 7);
  assert.deepEqual(report.roots, ['DOM-P2P', 'DOM-VENDOR']);
  assert.deepEqual(report.flowOrder, ['VENDOR-ONBOARD', 'PR-CREATE', 'PR-APPROVE', 'PO-CREATE', 'PO-APPROVE', 'PO-APPROVE-1', 'GR-POST', 'IV-VERIFY']);
  assert.deepEqual(report.sections.map((s) => s.id), ['hierarchy', 'flowChain', 'overview', 'details', 'disposition', 'cboMapping', 'systemMapping', 'warnings', 'unconfirmed']);
  assert.equal(report.diagram.truncated, false); assert.equal(report.diagram.nodeLimit, DIAGRAM_NODE_LIMIT); assert.equal(report.diagram.shownNodeIds.length, 14);
  assert.equal(report.diagram.flowTruncated, false); assert.equal(report.diagram.flowNodeLimit, FLOW_NODE_LIMIT); assert.equal(report.diagram.flowEdgesShown, 7);
  assert.equal(report.overview.length, 5); assert.equal(report.cboMapping.length, 7); assert.equal(report.systemMapping.length, 2);
  assert.equal(report.disposition.length, 14);
  assert.equal(report.resultSummary.snapshotSha256, beforeSnap); assert.deepEqual(report.resultSummary, rs);

  // CBO / 系统聚合
  assert.equal(report.cboMapping[0].name, 'ZMMT_GR_DOC'); assert.deepEqual(report.cboMapping[0].nodeIds, ['GR', 'GR-POST']);
  assert.equal(report.cboMapping[0].worstFit, 'gap'); assert.deepEqual(report.cboMapping[0].levels, ['L2', 'L3']);
  const poCbo = report.cboMapping.find((c) => c.name === 'ZMMT_PO_HDR');
  assert.deepEqual(poCbo.nodeIds, ['PO', 'PO-CREATE']); assert.deepEqual(poCbo.byFit, { fit: 1, partial: 1, gap: 0, notAssessed: 0 }); assert.equal(poCbo.worstFit, 'partial');
  const s4 = report.systemMapping.find((s) => s.name === 'S/4HANA');
  assert.equal(s4.nodeCount, 11); assert.equal(s4.worstFit, 'gap'); assert.ok(s4.owners.includes('采购流程组'));
  const approval = report.systemMapping.find((s) => s.name === 'ZMM_APPROVAL');
  assert.deepEqual(approval.nodeIds, ['PR-APPROVE', 'PO', 'PO-APPROVE', 'PO-APPROVE-1']);

  // 章节结构
  const overview = report.sections.find((s) => s.id === 'overview');
  assert.deepEqual(overview.columns.map((c) => c.label), ['流程域', '流程（L2）', '节点数', 'L3 / L4', 'fit', 'partial', 'gap', '未评估', 'CBO 对象数', '负责人', '系统']);
  assert.equal(overview.rows.length, 5);
  assert.equal(overview.rows[0][0].text, '采购到付款'); assert.equal(overview.rows[0][0].sub, 'DOM-P2P');
  assert.equal(overview.rows[0][1].text, '采购申请'); assert.equal(overview.rows[0][2], '3'); assert.equal(overview.rows[0][3], '2 / 0');
  const details = report.sections.find((s) => s.id === 'details');
  assert.deepEqual(details.columns.map((c) => c.label), ['层级', '节点 ID', '名称', '上级', '负责人', '系统', '评估', 'CBO 对象', '说明', '备注']);
  assert.equal(details.rows.length, 12);
  const grRow = details.rows.find((r) => r[1].text === 'GR');
  assert.equal(grRow[0], 'L2 流程'); assert.equal(grRow[2], '收货与发票校验'); assert.equal(grRow[3].text, '采购到付款'); assert.equal(grRow[3].sub, 'DOM-P2P');
  assert.equal(grRow[4], '仓储部'); assert.equal(grRow[5], 'S/4HANA'); assert.equal(grRow[6].badge, '缺口 (gap)'); assert.equal(grRow[6].tone, 'red');
  assert.equal(grRow[7].text, 'ZMMT_GR_DOC'); assert.equal(grRow[9], '发票校验未纳入当前流程');
  assert.equal(details.rows.find((r) => r[1].text === 'AN')[6].badge, '未评估 (notAssessed)');
  assert.equal(details.rows.find((r) => r[1].text === 'AN')[6].tone, 'gray');
  const hierarchySection = report.sections.find((s) => s.id === 'hierarchy');
  assert.equal(hierarchySection.kind, 'diagram'); assert.equal(hierarchySection.diagramType, 'hierarchy');
  assert.equal(report.sections.find((s) => s.id === 'flowChain').diagramType, 'flow');
  const cboRows = report.sections.find((s) => s.id === 'cboMapping').rows; assert.equal(cboRows.length, 7); assert.equal(cboRows[0][0].text, 'ZMMT_GR_DOC');
  const systemRows = report.sections.find((s) => s.id === 'systemMapping').rows; assert.equal(systemRows.length, 2); assert.equal(systemRows[0][0].text, 'S/4HANA');
  assert.equal(report.sections.find((s) => s.id === 'warnings').items.length, 0);

  // 处置清单排序与未评估语义
  const disposition = report.sections.find((s) => s.id === 'disposition');
  assert.equal(disposition.kind, 'list'); assert.equal(disposition.items.length, 14);
  assert.deepEqual(disposition.items.slice(0, 6).map((it) => it.badge), ['缺口 (gap)', '缺口 (gap)', '部分满足 (partial)', '部分满足 (partial)', '部分满足 (partial)', '未评估 (notAssessed)']);
  assert.deepEqual(disposition.items.slice(0, 6).map((it) => it.tone), ['red', 'red', 'amber', 'amber', 'amber', 'gray']);
  assert.ok(disposition.items[0].title.includes('收货与发票校验')); assert.equal(disposition.items[0].meta[0].value, 'GR');
  const anItem = disposition.items.find((it) => it.title.includes('供应商评估'));
  assert.equal(anItem.badge, '未评估 (notAssessed)'); assert.ok(anItem.body.length > 0);
  assert.ok(anItem.bullets.some((b) => b.includes('不得按 fit 处理')));
  assert.deepEqual(report.disposition[5].nodeId, 'AN'); assert.match(report.disposition[5].suggestion, /不得按 fit 处理/);

  // KPI 与未确认项
  const kpi = Object.fromEntries(report.kpis.map((k) => [k.label, k]));
  assert.equal(report.kpis.length, 8);
  assert.equal(kpi['节点总数'].value, '14'); assert.ok(kpi['节点总数'].note.includes('L1 2 · L2 5 · L3 6 · L4 1'));
  assert.equal(kpi['评估为 fit'].value, '8'); assert.ok(kpi['评估为 fit'].note.includes('57.1%')); assert.ok(kpi['评估为 fit'].note.includes('61.5%')); assert.ok(kpi['评估为 fit'].note.includes('分母=fit+partial+gap=13'));
  assert.equal(kpi['部分满足 (partial)'].value, '3'); assert.equal(kpi['Gap 数'].value, '2'); assert.equal(kpi['未评估数'].value, '1');
  assert.ok(kpi['未评估数'].note.includes('不计为 fit'));
  assert.equal(kpi['CBO 覆盖对象数'].value, '7'); assert.ok(kpi['CBO 覆盖对象数'].note.includes('11'));
  assert.equal(kpi['流程顺序连接'].value, '7'); assert.equal(kpi['数据警告'].value, '0');
  const unconfirmed = report.sections.find((s) => s.id === 'unconfirmed');
  assert.equal(unconfirmed.kind, 'paragraph');
  assert.ok(unconfirmed.paragraphs.some((p) => p.includes('快照范围：PM-MM-2027')));
  assert.ok(unconfirmed.paragraphs.some((p) => p.includes('评估覆盖：节点总数 14') && p.includes('57.1%') && p.includes('61.5%')));
  assert.ok(unconfirmed.paragraphs.some((p) => p.includes('未评估节点（1 个）：AN')));
  assert.ok(unconfirmed.paragraphs.some((p) => p.includes('数据警告：0 项')));
  assert.ok(unconfirmed.paragraphs.some((p) => p.includes('未实现：')));
  assert.equal(report.notices.length, 4); assert.ok(report.notices.some((x) => x.includes('不连接 SAP')));
  assert.match(report.summary, /共 14 个流程层级节点/);

  // HTML：自包含、合成声明、hero 色、内联 SVG 层级图与流程图
  assert.match(html, /<html lang="zh-CN">/); assert.match(html, /<meta name="viewport"/);
  assert.match(html, /流程地图与适配性只读报告/); assert.match(html, /合成样例数据，仅用于功能验证/);
  assert.match(html, /sap-agent-pack v0\.7\.0/); assert.match(html, /<header class="hero hero-red">/);
  assert.doesNotMatch(html, /<script/i); assert.doesNotMatch(html, /<link[^>]*rel="stylesheet"|<script[^>]*src=|<img\s/i);
  assert.equal((html.match(/<svg /g) || []).length, 2);
  assert.match(html, /class="pm-svg pm-hierarchy"/); assert.match(html, /class="pm-svg pm-flow"/);
  assert.ok((html.match(/<g class="pm-node"/g) || []).length === 22, '层级图 14 节点 + 流程图 8 节点');
  assert.ok((html.match(/class="hier-edge"/g) || []).length === 12, '层级图应有 12 条父子连线（14 节点 - 2 根）');
  assert.ok((html.match(/class="flow-edge"/g) || []).length === 7);
  assert.match(html, /data-id="GR" data-level="L2" data-fit="gap" data-parent="DOM-P2P"/);
  assert.match(html, /data-from="PR-CREATE" data-to="PR-APPROVE"/);
  assert.match(html, /data-from="DOM-P2P" data-to="PR"/);
  assert.match(html, /层级树与流程地图/); assert.match(html, /流程顺序连接图/); assert.match(html, /Gap 与处置清单/);
  assert.match(html, /未评估 \(notAssessed\)/); assert.match(html, /CBO 对象对应表/); assert.match(html, /数据校验与警告/);
  assert.match(html, /snapshot-map|层级图展示全部 14 个节点/);

  // Markdown：嵌套层级、流程链与表格
  assert.match(md, /^# 流程地图与适配性只读报告/); assert.match(md, /- 结论: /);
  assert.match(md, /合成样例数据，仅用于功能验证/); assert.match(md, /## 层级树与流程地图/);
  assert.match(md, /- \[L1\] 采购到付款 \(`DOM-P2P`\) · 部分满足 \(partial\)/);
  assert.match(md, /  - \[L2\] 采购申请 \(`PR`\)/); assert.match(md, /      - \[L4\] 金额分档校验 \(`PO-APPROVE-1`\)/);
  assert.match(md, /`PR-CREATE` → `PR-APPROVE`/); assert.match(md, /- `PR-CREATE` → `PR-APPROVE` · 提交审批/);
  assert.match(md, /四个|\| 层级 \| 节点 ID \| 名称 \| 上级 \| 负责人 \| 系统 \| 评估 \| CBO 对象 \| 说明 \| 备注 \|/);
  assert.match(md, /未评估 \(notAssessed\)/);

  // 证据与输入不变
  assert.equal(hash(sf), beforeSnap, '输入快照不得被改写'); assert.equal(hash(configFile), beforeConfig, '项目配置不得被改写');
  const runDir = path.join(dir, '.sap-workbench/runs', out.runId);
  const runJson = JSON.parse(fs.readFileSync(path.join(runDir, 'run.json'), 'utf8'));
  assert.equal(runJson.skill, 'process-map'); assert.equal(runJson.status, 'completed'); assert.equal(runJson.stage, 'realize');
  assert.equal(runJson.outputs.length, 3); assert.equal(runJson.warnings.length, 0);
  assert.equal(runJson.inputs.snapshotId, 'PM-MM-2027'); assert.equal(runJson.inputs.reportId, 'PM-MM-2027');
  assert.equal(runJson.inputs.snapshotSha256, beforeSnap); assert.equal(runJson.inputs.snapshotSynthetic, true);
  const outPaths = new Set(runJson.outputs.map((o) => o.path));
  assert.ok(outPaths.has(out.htmlPath) && outPaths.has(out.markdownPath) && outPaths.has(out.jsonPath));
  assert.equal(runJson.summary.tone, 'red'); assert.equal(runJson.summary.reportId, 'PM-MM-2027');
  const ev = fs.readFileSync(path.join(runDir, 'evidence.jsonl'), 'utf8');
  for (const type of ['snapshot-read', 'process-map-analyzed', 'process-map-rendered', 'run-finished']) assert.ok(ev.includes('"type":"' + type + '"'), type);
  assert.match(ev, /"status":"inferred"/); assert.match(ev, /"status":"observed"/); assert.ok(ev.includes(beforeSnap));
  assert.deepEqual(fs.readdirSync(path.join(dir, 'sap-artifacts/process')), ['PM-MM-2027']);
});

test('process-map：amber/green 边界、notAssessed 不计为 fit、KPI 分母与警告单独触发', (t) => {
  const dir = initProject(t);
  // A：无 gap，但有 partial 与 notAssessed → amber；未评估不计入 fit/已评估分母
  const amberSnap = {
    schemaVersion: 1, meta: meta('PM-AMBER-01'), scope: { module: 'SD', processName: '销售订单处理' },
    nodes: [
      n('R', '销售流程域', 'L1', null, 'fit', { owner: '销售部', system: 'S/4HANA' }),
      n('A', '订单创建', 'L2', 'R', 'partial', { owner: '销售部', system: 'S/4HANA', note: '客户特殊字段待补' }),
      n('B', '信用检查', 'L2', 'R', 'notAssessed', { owner: '财务部', system: 'S/4HANA' }),
      n('A1', '录入订单', 'L3', 'A', 'fit', { owner: '销售员', system: 'S/4HANA' }),
    ],
  };
  let res = run(CLI, ['--snapshot', writeJson(path.join(dir, 'inputs/amber.json'), amberSnap)], dir);
  assert.equal(res.status, 0, res.stderr);
  let out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'amber'); assert.equal(out.snapshotSynthetic, true);
  assert.ok(out.verdict.includes('未发现 Gap')); assert.ok(out.verdict.includes('未评估不计为 fit'));
  assert.deepEqual(out.resultSummary.reasonCodes, ['PARTIAL_PRESENT', 'NOT_ASSESSED_PRESENT']);
  assert.deepEqual(out.resultSummary.counts.nodes.byFit, { fit: 2, partial: 1, gap: 0, notAssessed: 1 });
  assert.equal(out.resultSummary.counts.nodes.assessed, 3);
  assert.equal(out.resultSummary.ratios.fitOfTotal, 0.5); assert.equal(out.resultSummary.ratios.fitOfAssessed, 0.6667);
  assert.equal(out.resultSummary.ratios.gapOfTotal, 0); assert.equal(out.resultSummary.ratios.notAssessedOfTotal, 0.25);
  let o = assertCleanOutputs(dir, out, 'amber');
  let report = o.report;
  assert.deepEqual(report.sections.map((s) => s.id), ['hierarchy', 'overview', 'details', 'disposition', 'cboMapping', 'systemMapping', 'warnings', 'unconfirmed']);
  assert.equal(report.edges.length, 0); assert.equal(report.diagram.flowTotalNodes, 0);
  assert.equal(report.overview.length, 2);
  assert.equal(report.overview[0].processId, 'A'); assert.equal(report.overview[0].nodeCount, 2);
  assert.equal(report.overview[1].processId, 'B'); assert.deepEqual(report.overview[1].byFit, { fit: 0, partial: 0, gap: 0, notAssessed: 1 });
  assert.equal(report.sections.find((s) => s.id === 'cboMapping').rows.length, 0);
  assert.ok(report.sections.find((s) => s.id === 'cboMapping').emptyText.includes('CBO'));
  assert.equal(report.sections.find((s) => s.id === 'systemMapping').rows.length, 1);
  const disp = report.sections.find((s) => s.id === 'disposition').items;
  assert.deepEqual(disp.map((it) => it.badge), ['部分满足 (partial)', '未评估 (notAssessed)', '满足 (fit)', '满足 (fit)']);
  assert.ok(disp[0].bullets.join(' ').includes('补齐方案')); assert.ok(disp[1].bullets.join(' ').includes('不得按 fit 处理'));
  assert.deepEqual(report.notAssessedNodeIds, ['B']); assert.equal(report.nodes.find((node) => node.id === 'B').fit, 'notAssessed');
  const kpi = Object.fromEntries(report.kpis.map((k) => [k.label, k]));
  assert.ok(kpi['评估为 fit'].note.includes('50%')); assert.ok(kpi['评估为 fit'].note.includes('66.7%'));
  assert.ok(kpi['未评估数'].note.includes('不计为 fit')); assert.equal(kpi['Gap 数'].value, '0');
  assert.match(o.html, /<header class="hero hero-amber">/); assert.match(o.md, /未评估 \(notAssessed\)/);
  assert.equal(report.sections.find((s) => s.id === 'warnings').items.length, 0);

  // B：全部 fit 但有数据警告 → amber
  const warnSnap = {
    schemaVersion: 1, meta: meta('PM-WARN-ONLY'), scope: { module: 'MM' },
    nodes: [
      n('R', '根域', 'L1', null, 'fit', { owner: 'O', system: 'S' }),
      n('C1', '缺负责人步骤', 'L2', 'R', 'fit', { system: 'S' }),
      n('C2', '缺系统步骤', 'L2', 'R', 'fit', { owner: 'O2' }),
    ],
  };
  res = run(CLI, ['--snapshot', writeJson(path.join(dir, 'inputs/warn-only.json'), warnSnap)], dir);
  assert.equal(res.status, 0, res.stderr);
  out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'amber'); assert.deepEqual(out.resultSummary.reasonCodes, ['DATA_WARNINGS']);
  assert.deepEqual(out.warnings, ['MISSING_OWNER', 'MISSING_SYSTEM']); assert.equal(out.resultSummary.counts.warnings.total, 2);
  assert.equal(out.resultSummary.ratios.fitOfAssessed, 1); assert.equal(out.resultSummary.ratios.fitOfTotal, 1);
  assert.ok(out.verdict.includes('未发现 Gap') && out.verdict.includes('数据警告'));
  o = assertCleanOutputs(dir, out, 'warn-only'); report = o.report;
  assert.deepEqual(report.warnings.map((w) => w.code), ['MISSING_OWNER', 'MISSING_SYSTEM']);
  assert.equal(report.warnings[0].nodeId, 'C1'); assert.equal(report.warnings[1].nodeId, 'C2');
  const unconf = report.sections.find((s) => s.id === 'unconfirmed').paragraphs;
  assert.ok(unconf.some((p) => p.includes('缺失负责人（owner）的节点（1 个）：C1')));
  assert.ok(unconf.some((p) => p.includes('未声明系统（system/systems）的节点（1 个）：C2')));
  assert.ok(unconf.some((p) => p.includes('数据警告 2 项')));
  assert.match(o.html, /<header class="hero hero-amber">/);

  // C：全部 fit 且无警告 → green（非合成）
  const greenSnap = {
    schemaVersion: 1, meta: { ...meta('PM-GREEN-01', false), source: '团队流程梳理快照' }, scope: { module: 'MM' },
    nodes: [
      n('R', '主数据流程域', 'L1', null, 'fit', { owner: '主数据组', system: 'S/4HANA' }),
      n('C', '物料主数据维护', 'L2', 'R', 'fit', { owner: '主数据组', systems: ['S/4HANA'] }),
    ],
  };
  res = run(CLI, ['--snapshot', writeJson(path.join(dir, 'inputs/green.json'), greenSnap)], dir);
  assert.equal(res.status, 0, res.stderr);
  out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'green'); assert.equal(out.snapshotSynthetic, false); assert.deepEqual(out.warnings, []);
  assert.deepEqual(out.resultSummary.reasonCodes, []);
  assert.equal(out.resultSummary.ratios.fitOfTotal, 1); assert.equal(out.resultSummary.ratios.fitOfAssessed, 1);
  assert.ok(out.verdict.includes('全部节点评估为 fit 且无数据警告'));
  assert.ok(out.verdict.includes('不代表真实系统已验证'));
  o = assertCleanOutputs(dir, out, 'green'); report = o.report;
  assert.match(o.html, /<header class="hero hero-green">/);
  assert.doesNotMatch(o.html, /合成样例数据，仅用于功能验证/); assert.doesNotMatch(o.md, /合成样例数据，仅用于功能验证/);
  assert.equal(report.snapshot.synthetic, false); assert.equal(report.resultSummary.snapshotSynthetic, false);
  assert.deepEqual(report.nodes.find((node) => node.id === 'C').systems, ['S/4HANA']);

  // D：全部 notAssessed → amber，已评估为 0，fitOfAssessed 为 null 而非 0/1
  const naSnap = {
    schemaVersion: 1, meta: meta('PM-NA-01'), scope: { module: 'MM' },
    nodes: [
      n('R', '未评估域', 'L1', null, 'notAssessed', { owner: 'O', system: 'S' }),
      n('R1', '未评估流程', 'L2', 'R', 'notAssessed', { owner: 'O', system: 'S' }),
    ],
  };
  res = run(CLI, ['--snapshot', writeJson(path.join(dir, 'inputs/not-assessed.json'), naSnap)], dir);
  assert.equal(res.status, 0, res.stderr);
  out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'amber'); assert.deepEqual(out.resultSummary.reasonCodes, ['NOT_ASSESSED_PRESENT']);
  assert.equal(out.resultSummary.counts.nodes.fit, 0); assert.equal(out.resultSummary.counts.nodes.gaps, 0); assert.equal(out.resultSummary.counts.nodes.byFit.gap, 0);
  assert.equal(out.resultSummary.counts.nodes.assessed, 0);
  assert.equal(out.resultSummary.ratios.fitOfTotal, 0); assert.equal(out.resultSummary.ratios.fitOfAssessed, null);
  assert.equal(out.resultSummary.ratios.assessedOfTotal, 0);
  o = assertCleanOutputs(dir, out, 'not-assessed'); report = o.report;
  const kpiNA = Object.fromEntries(report.kpis.map((k) => [k.label, k]));
  assert.ok(kpiNA['评估为 fit'].note.includes('fit 占节点总数 0%'));
  assert.ok(kpiNA['评估为 fit'].note.includes('fit 占已评估节点 —'));
  assert.ok(!kpiNA['评估为 fit'].note.includes('100%'));
  assert.ok(report.disposition.every((d) => d.fit === 'notAssessed'));
  assert.ok(report.sections.find((s) => s.id === 'disposition').items.every((it) => it.tone === 'gray'));
  assert.ok(o.html.includes('未评估 (notAssessed)')); assert.match(o.html, /<header class="hero hero-amber">/);
});

test('process-map：警告与重复去重（CBO/节点名/缺失项）及 CBO/系统聚合排序', (t) => {
  const dir = initProject(t);
  const snap = {
    schemaVersion: 1, meta: meta('PM-WARN-01'), scope: { module: 'MM', processName: '重复与缺失场景' },
    nodes: [
      n('R', '根域', 'L1', null, 'partial', { owner: 'O', system: 'S' }),
      n('C1', '重复名称', 'L2', 'R', 'gap', { system: 'S', cboObjects: ['ZMMT_DUP', 'zmmt_dup', 'ZMMT_OTHER'] }),
      n('C2', '重复名称', 'L2', 'R', 'fit', { owner: 'O2', systems: ['s'], cboObjects: ['ZMMT_OTHER', 'ZMMT_X'] }),
      n('C3', '无系统节点', 'L2', 'R', 'fit', { owner: 'O3' }),
    ],
  };
  const res = run(CLI, ['--snapshot', writeJson(path.join(dir, 'inputs/warn.json'), snap)], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'red');
  assert.deepEqual(out.warnings, ['MISSING_OWNER', 'MISSING_SYSTEM', 'DUPLICATE_CBO', 'DUPLICATE_NODE_NAME', 'GAP_WITHOUT_NOTE', 'PARTIAL_WITHOUT_NOTE']);
  assert.deepEqual(out.warnings, WARNING_CODES);
  assert.deepEqual(out.resultSummary.reasonCodes, ['GAP_PRESENT', 'PARTIAL_PRESENT', 'DATA_WARNINGS']);
  assert.equal(out.resultSummary.counts.warnings.total, 6);
  assert.equal(out.resultSummary.counts.nodes.total, 4); assert.equal(out.resultSummary.counts.nodes.byFit.fit, 2);
  const o = assertCleanOutputs(dir, out, 'warn');
  const report = o.report;
  assert.equal(report.warnings.length, 6);
  assert.deepEqual(report.warnings.map((w) => w.code), WARNING_CODES);
  const w = (code) => report.warnings.find((item) => item.code === code);
  assert.equal(w('MISSING_OWNER').nodeId, 'C1'); assert.equal(w('MISSING_SYSTEM').nodeId, 'C3');
  assert.equal(w('DUPLICATE_CBO').nodeId, 'C1'); assert.equal(w('DUPLICATE_CBO').cbo, 'ZMMT_DUP'); assert.equal(w('DUPLICATE_CBO').count, 2);
  assert.ok(w('DUPLICATE_CBO').message.includes('ZMMT_DUP')); assert.ok(w('DUPLICATE_CBO').message.includes('2 次'));
  assert.deepEqual(w('DUPLICATE_NODE_NAME').nodeIds, ['C1', 'C2']); assert.equal(w('DUPLICATE_NODE_NAME').name, '重复名称');
  assert.equal(w('GAP_WITHOUT_NOTE').nodeId, 'C1'); assert.equal(w('PARTIAL_WITHOUT_NOTE').nodeId, 'R');
  // 节点内 CBO 不区分大小写去重，保留首次写法
  assert.deepEqual(report.nodes.find((node) => node.id === 'C1').cboObjects, ['ZMMT_DUP', 'ZMMT_OTHER']);
  // CBO 映射：最高关注优先，再按关联节点数降序、名称升序
  assert.deepEqual(report.cboMapping.map((entry) => entry.name), ['ZMMT_OTHER', 'ZMMT_DUP', 'ZMMT_X']);
  const other = report.cboMapping[0];
  assert.deepEqual(other.nodeIds, ['C1', 'C2']); assert.deepEqual(other.byFit, { fit: 1, partial: 0, gap: 1, notAssessed: 0 });
  assert.equal(other.worstFit, 'gap'); assert.equal(other.nodeCount, 2);
  assert.equal(report.cboMapping[2].worstFit, 'fit');
  // 系统合并去重：C2 的 's' 归并到首次出现的 'S'
  assert.equal(report.systemMapping.length, 1);
  assert.equal(report.systemMapping[0].name, 'S'); assert.deepEqual(report.systemMapping[0].nodeIds, ['R', 'C1', 'C2']);
  assert.equal(report.systemMapping[0].nodeCount, 3); assert.equal(report.systemMapping[0].worstFit, 'gap');
  assert.deepEqual(report.systemMapping[0].owners, ['O', 'O2']);
  const items = report.sections.find((s) => s.id === 'warnings').items;
  assert.equal(items.length, 6);
  assert.deepEqual(items.map((it) => it.title), WARNING_CODES);
  assert.ok(items.every((it) => it.badge === '警告' && it.tone === 'amber' && it.body.length > 0));
  assert.ok(o.html.includes('DUPLICATE_CBO')); assert.ok(o.html.includes('PARTIAL_WITHOUT_NOTE'));
  assert.match(o.md, /DUPLICATE_NODE_NAME/);
});

test('process-map：参数与快照校验错误码，失败不写产物、不新增运行证据', (t) => {
  const empty = tempDir(t);
  writeJson(path.join(empty, 'process.json'), richSnapshot());
  let res = run(CLI, ['--snapshot', 'process.json'], empty);
  assert.equal(res.status, 1); assert.equal(JSON.parse(res.stderr).error.code, 'NOT_INITIALIZED');
  assert.equal(fs.existsSync(path.join(empty, 'sap-artifacts')), false); assert.equal(fs.existsSync(path.join(empty, '.sap-workbench')), false);

  const dir = initProject(t);
  const validFile = writeJson(path.join(dir, 'inputs/valid.json'), richSnapshot());
  const runsBefore = runDirs(dir);
  const processDir = path.join(dir, 'sap-artifacts/process');
  const expectFail = (args, code, label) => {
    const r = run(CLI, args, dir);
    assert.equal(r.status, 1, label + ' args=' + args.join(' ') + ' stderr=' + r.stderr);
    assert.equal(r.stdout, '', label + ' 失败时 stdout 应为空');
    const err = JSON.parse(r.stderr);
    assert.equal(err.ok, false, label); assert.equal(err.error.code, code, label + ': ' + r.stderr);
    assert.ok(typeof err.error.message === 'string' && err.error.message.length > 0, label);
    assert.equal(fs.existsSync(processDir), false, label + ' 不得写产物');
    assert.deepEqual(runDirs(dir), runsBefore, label + ' 不得新增运行证据');
  };
  expectFail([], 'SNAPSHOT_REQUIRED', 'no snapshot');
  expectFail(['--unknown', 'x'], 'INVALID_ARGUMENTS', 'unknown arg');
  expectFail([validFile], 'INVALID_ARGUMENTS', 'positional');
  expectFail(['--snapshot'], 'INVALID_ARGUMENTS', 'missing value');
  expectFail(['--snapshot', 'inputs/valid.json', '--id', '../escape'], 'INVALID_ID', 'id traversal');
  expectFail(['--snapshot', 'inputs/valid.json', '--id', 'a/b'], 'INVALID_ID', 'id slash');
  expectFail(['--snapshot', 'inputs/valid.json', '--id', ''], 'INVALID_ID', 'id empty');
  expectFail(['--snapshot', 'inputs/missing.json'], 'SNAPSHOT_NOT_FOUND', 'missing file');
  fs.writeFileSync(path.join(dir, 'inputs/broken.json'), '{ broken');
  expectFail(['--snapshot', 'inputs/broken.json'], 'INVALID_SNAPSHOT_JSON', 'bad json');
  fs.writeFileSync(path.join(dir, 'inputs/array.json'), '[]');
  expectFail(['--snapshot', 'inputs/array.json'], 'INVALID_SNAPSHOT', 'top array');
  writeJson(path.join(dir, 'inputs/v2.json'), { schemaVersion: 2 });
  expectFail(['--snapshot', 'inputs/v2.json'], 'UNSUPPORTED_SNAPSHOT_VERSION', 'v2');

  const bigNodes = Array.from({ length: 501 }, (_, i) => n('B-' + String(i + 1).padStart(3, '0'), '域 ' + i, 'L1', null, 'fit', { owner: 'O', system: 'S' }));
  const mutations = [
    ['meta-missing', 'INVALID_SNAPSHOT_META', (s) => { delete s.meta; }],
    ['synthetic-missing', 'INVALID_SNAPSHOT_META', (s) => { delete s.meta.synthetic; }],
    ['synthetic-string', 'INVALID_SNAPSHOT_META', (s) => { s.meta.synthetic = 'true'; }],
    ['id-traversal', 'INVALID_SNAPSHOT_META', (s) => { s.meta.id = '../escape'; }],
    ['id-number', 'INVALID_SNAPSHOT_META', (s) => { s.meta.id = 123; }],
    ['captured-number', 'INVALID_SNAPSHOT_META', (s) => { s.meta.capturedAt = 123; }],
    ['source-blank', 'INVALID_SNAPSHOT_META', (s) => { s.meta.source = '   '; }],
    ['asof-invalid', 'INVALID_SNAPSHOT_META', (s) => { s.meta.asOf = '2027-02-30'; }],
    ['system-array', 'INVALID_SNAPSHOT_META', (s) => { s.meta.system = ['QAS']; }],
    ['system-number', 'INVALID_SNAPSHOT_META', (s) => { s.meta.system = 42; }],
    ['scope-missing', 'INVALID_SCOPE', (s) => { delete s.scope; }],
    ['scope-module-missing', 'INVALID_SCOPE', (s) => { delete s.scope.module; }],
    ['scope-module-blank', 'INVALID_SCOPE', (s) => { s.scope.module = '   '; }],
    ['scope-module-number', 'INVALID_SCOPE', (s) => { s.scope.module = 42; }],
    ['scope-process-number', 'INVALID_SCOPE', (s) => { s.scope.processName = 42; }],
    ['nodes-missing', 'NO_NODES', (s) => { delete s.nodes; }],
    ['nodes-empty', 'NO_NODES', (s) => { s.nodes = []; }],
    ['nodes-not-array', 'NO_NODES', (s) => { s.nodes = {}; }],
    ['nodes-too-many', 'SNAPSHOT_TOO_LARGE', (s) => { s.nodes = bigNodes; }],
    ['edges-not-array', 'INVALID_EDGE', (s) => { s.edges = {}; }],
    ['edges-too-many', 'SNAPSHOT_TOO_LARGE', (s) => { s.edges = Array.from({ length: 1001 }, () => ({ from: 'PR-CREATE', to: 'PR-APPROVE' })); }],
    ['node-id-traversal', 'INVALID_NODE', (s) => { s.nodes[0].id = '../x'; }],
    ['node-id-hyphen', 'INVALID_NODE', (s) => { s.nodes[0].id = '-bad'; }],
    ['node-name-missing', 'INVALID_NODE', (s) => { delete s.nodes[0].name; }],
    ['node-name-blank', 'INVALID_NODE', (s) => { s.nodes[0].name = '  '; }],
    ['node-level-invalid', 'INVALID_NODE', (s) => { s.nodes[0].level = 'L5'; }],
    ['node-fit-invalid', 'INVALID_NODE', (s) => { s.nodes[0].fit = 'assessed'; }],
    ['node-owner-number', 'INVALID_NODE', (s) => { s.nodes[0].owner = 123; }],
    ['node-system-number', 'INVALID_NODE', (s) => { s.nodes[0].system = 123; }],
    ['node-systems-not-array', 'INVALID_NODE', (s) => { s.nodes[3].systems = 'S/4HANA'; }],
    ['node-cbo-not-array', 'INVALID_NODE', (s) => { s.nodes[3].cboObjects = 'ZMMT_PO_HDR'; }],
    ['node-cbo-invalid-name', 'INVALID_NODE', (s) => { s.nodes[3].cboObjects = ['BAD NAME']; }],
    ['node-inputs-not-array', 'INVALID_NODE', (s) => { s.nodes[7].inputs = '需求清单'; }],
    ['node-parent-number', 'INVALID_NODE', (s) => { s.nodes[3].parent = 123; }],
    ['duplicate-node', 'DUPLICATE_NODE', (s) => { s.nodes.push(structuredClone(s.nodes[0])); }],
    ['l1-with-parent', 'INVALID_HIERARCHY', (s) => { s.nodes[0].parent = 'PR'; }],
    ['l2-missing-parent', 'INVALID_HIERARCHY', (s) => { delete s.nodes[3].parent; }],
    ['l2-unknown-parent', 'INVALID_HIERARCHY', (s) => { s.nodes[3].parent = 'GHOST'; }],
    ['l2-parent-l2', 'INVALID_HIERARCHY', (s) => { s.nodes[3].parent = 'PR'; }],
    ['l3-parent-l1', 'INVALID_HIERARCHY', (s) => { s.nodes[7].parent = 'DOM-P2P'; }],
    ['self-parent', 'INVALID_HIERARCHY', (s) => { s.nodes[3].parent = 'PO'; }],
    ['edge-missing-to', 'INVALID_EDGE', (s) => { s.edges.push({ from: 'PR-CREATE' }); }],
    ['edge-self', 'INVALID_EDGE', (s) => { s.edges.push({ from: 'PR-CREATE', to: 'PR-CREATE' }); }],
    ['edge-unknown-to', 'UNKNOWN_EDGE_NODE', (s) => { s.edges.push({ from: 'PR-CREATE', to: 'GHOST' }); }],
    ['edge-unknown-from', 'UNKNOWN_EDGE_NODE', (s) => { s.edges.push({ from: 'GHOST', to: 'PR-CREATE' }); }],
    ['edge-duplicate', 'DUPLICATE_EDGE', (s) => { s.edges.push({ from: 'PR-CREATE', to: 'PR-APPROVE' }); }],
    ['edge-cycle', 'EDGE_CYCLE', (s) => { s.edges.push({ from: 'IV-VERIFY', to: 'PR-CREATE' }); }],
  ];
  let caseNo = 0;
  for (const [label, code, mutate] of mutations) {
    const snap = richSnapshot(); mutate(snap);
    const file = writeJson(path.join(dir, 'inputs/invalid-' + (++caseNo) + '.json'), snap);
    expectFail(['--snapshot', path.relative(dir, file)], code, label);
  }
  assert.equal(fs.existsSync(processDir), false);
});

test('process-map：XSS 转义、--id 覆盖、--root 与非合成无 banner、输入不变', (t) => {
  const dir = initProject(t);
  const rawSource = '<script>alert("src")</script>';
  const rawScope = '<script>alert("scope")</script>';
  const rawName = '采购<script>alert("n")</script>';
  const rawOwner = 'O<b>owner</b>';
  const rawSystem = '<svg onload=alert(1)>';
  const rawDesc = '<img src=x onerror=alert(2)>';
  const rawChildName = '<img src=x onerror=alert(3)>';
  const rawChildOwner = 'Basis <i>x</i>';
  const rawChildSystem = 'S/4<script>alert(4)</script>';
  const rawEdgeLabel = '<b>edge</b>';
  const snap = {
    schemaVersion: 1,
    meta: { id: 'PM-XSS-01', synthetic: false, capturedAt: '2027-01-21T09:00:00+08:00', source: rawSource, asOf: '2027-01-21' },
    scope: { module: 'MM', processName: rawScope },
    nodes: [
      n('R', rawName, 'L1', null, 'fit', { owner: rawOwner, system: rawSystem, description: rawDesc }),
      n('C', rawChildName, 'L2', 'R', 'fit', { owner: rawChildOwner, systems: [rawChildSystem], cboObjects: ['ZMMT_X'], note: 'note & "quoted"' }),
      n('D', '安全步骤', 'L2', 'R', 'fit', { owner: 'O', system: 'S' }),
    ],
    edges: [{ from: 'C', to: 'D', label: rawEdgeLabel }],
  };
  const sf = writeJson(path.join(dir, 'inputs/xss.json'), snap);
  const before = hash(sf);
  const configFile = path.join(dir, '.sap-workbench/project.yaml');
  const beforeConfig = hash(configFile);
  const res = run(CLI, ['--snapshot', sf, '--id', 'Report-XSS-01', '--root', dir], ROOT);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.ok, true); assert.equal(out.reportId, 'Report-XSS-01'); assert.equal(out.snapshotId, 'PM-XSS-01');
  assert.equal(out.tone, 'green'); assert.equal(out.snapshotSynthetic, false);
  assertPaths(out, 'Report-XSS-01');
  const o = assertCleanOutputs(dir, out, 'xss');
  const { html, md, report } = o;
  const raws = [rawSource, rawScope, rawName, rawOwner, rawSystem, rawDesc, rawChildName, rawChildOwner, rawChildSystem, rawEdgeLabel];
  for (const raw of raws) assert.ok(!html.includes(raw), 'HTML 不应含未转义片段: ' + raw);
  assert.doesNotMatch(html, /<script/i); assert.doesNotMatch(html, /<img\s+src=x/i); assert.doesNotMatch(html, /<svg\s+onload/i);
  assert.doesNotMatch(html, /<b>owner<\/b>/); assert.doesNotMatch(html, /<i>x<\/i>/);
  assert.ok(html.includes('&lt;script&gt;alert(&quot;src&quot;)&lt;/script&gt;'));
  assert.ok(html.includes('&lt;script&gt;alert(&quot;scope&quot;)&lt;/script&gt;'));
  assert.ok(html.includes('&lt;script&gt;alert(&quot;n&quot;)&lt;/script&gt;'));
  assert.ok(html.includes('O&lt;b&gt;owner&lt;/b&gt;'));
  assert.ok(html.includes('&lt;svg onload=alert(1)&gt;'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(2)&gt;'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(3)&gt;'));
  assert.ok(html.includes('Basis &lt;i&gt;x&lt;/i&gt;'));
  assert.ok(html.includes('S/4&lt;script&gt;alert(4)&lt;/script&gt;'));
  assert.ok(html.includes('&lt;b&gt;edge&lt;/b&gt;'));
  assert.doesNotMatch(html, /合成样例数据，仅用于功能验证/); assert.doesNotMatch(md, /合成样例数据，仅用于功能验证/);
  assert.equal(report.id, 'Report-XSS-01'); assert.equal(report.snapshot.id, 'PM-XSS-01');
  assert.equal(report.snapshot.synthetic, false); assert.equal(report.snapshot.sha256, before);
  // 原始快照文本保留在 JSON 中，不被 HTML 转义污染
  assert.equal(report.nodes[0].name, rawName); assert.equal(report.nodes[0].owner, rawOwner);
  assert.equal(report.nodes[0].system, rawSystem); assert.equal(report.nodes[0].description, rawDesc);
  assert.equal(report.nodes[1].name, rawChildName); assert.equal(report.nodes[1].owner, rawChildOwner);
  assert.deepEqual(report.nodes[1].systems, [rawChildSystem]); assert.equal(report.edges[0].label, rawEdgeLabel);
  assert.equal(report.snapshot.source, rawSource); assert.equal(report.scope.processName, rawScope);
  assert.equal(report.resultSummary.snapshotSynthetic, false);
  assert.equal(hash(sf), before, '输入快照不得被改写'); assert.equal(hash(configFile), beforeConfig, '项目配置不得被改写');
  const runJson = JSON.parse(fs.readFileSync(path.join(dir, '.sap-workbench/runs', out.runId, 'run.json'), 'utf8'));
  assert.equal(runJson.inputs.reportId, 'Report-XSS-01'); assert.equal(runJson.inputs.snapshotId, 'PM-XSS-01');
  assert.equal(runJson.inputs.snapshotSynthetic, false); assert.equal(runJson.inputs.snapshotSha256, before);
  assert.ok(fs.existsSync(path.join(dir, out.htmlPath)));
});

test('process-map：无 edges 时无流程图、层级图/流程链超过上限截断且 Markdown/JSON 保留全部节点', (t) => {
  const dir = initProject(t);
  // 90 个 L1 节点：层级图展示前 80 个，Markdown 与 JSON 保留全部 90 个
  const big = {
    schemaVersion: 1, meta: meta('PM-BIG-01'), scope: { module: 'MM', processName: '大图截断场景' },
    nodes: Array.from({ length: 90 }, (_, i) => n('D-' + String(i + 1).padStart(3, '0'), '流程域 ' + String(i + 1).padStart(2, '0'), 'L1', null, 'fit', { owner: 'O', system: 'S' })),
  };
  let res = run(CLI, ['--snapshot', writeJson(path.join(dir, 'inputs/big.json'), big)], dir);
  assert.equal(res.status, 0, res.stderr);
  let out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'green'); assertPaths(out, 'PM-BIG-01');
  let o = assertCleanOutputs(dir, out, 'big');
  let report = o.report;
  assert.equal(report.diagram.truncated, true); assert.equal(report.diagram.shownNodeIds.length, DIAGRAM_NODE_LIMIT);
  assert.equal(report.diagram.totalNodes, 90); assert.equal(report.diagram.flowTotalNodes, 0);
  assert.deepEqual(report.sections.map((s) => s.id), ['hierarchy', 'overview', 'details', 'disposition', 'cboMapping', 'systemMapping', 'warnings', 'unconfirmed']);
  assert.equal((o.html.match(/<svg /g) || []).length, 1);
  assert.doesNotMatch(o.html, /id="flowChain"/);
  assert.equal((o.html.match(/<g class="pm-node"/g) || []).length, DIAGRAM_NODE_LIMIT);
  assert.match(o.html, /层级图展示 80 \/ 90 个节点/); assert.ok(!o.html.includes('data-id="D-090"'));
  assert.equal(report.nodes.length, 90); assert.equal(report.sections.find((s) => s.id === 'details').rows.length, 0);
  assert.equal(report.sections.find((s) => s.id === 'overview').rows.length, 90);
  assert.ok(report.sections.find((s) => s.id === 'overview').rows[0][1].text === '—');
  assert.equal((o.md.match(/^- \[L1\] /gm) || []).length, 90);
  assert.ok(o.md.includes('`D-090`')); assert.ok(o.md.includes('HTML 层级图最多展示 80 个节点'));
  assert.equal(report.sections.find((s) => s.id === 'cboMapping').rows.length, 0);
  assert.equal(report.sections.find((s) => s.id === 'systemMapping').rows[0][1], '90');
  assert.equal(hash(path.join(dir, 'inputs/big.json')).length, 64);

  // 62 个节点 + 61 条链式边：流程图展示前 60 个节点与 59 条边
  const flow = {
    schemaVersion: 1, meta: meta('PM-FLOW-01'), scope: { module: 'MM', processName: '长流程链场景' },
    nodes: Array.from({ length: 62 }, (_, i) => n('S-' + String(i + 1).padStart(2, '0'), '顺序步骤 ' + String(i + 1), 'L1', null, 'fit', { owner: 'O', system: 'S' })),
    edges: Array.from({ length: 61 }, (_, i) => ({ from: 'S-' + String(i + 1).padStart(2, '0'), to: 'S-' + String(i + 2).padStart(2, '0'), label: '顺序 ' + (i + 1) })),
  };
  res = run(CLI, ['--snapshot', writeJson(path.join(dir, 'inputs/flow.json'), flow)], dir);
  assert.equal(res.status, 0, res.stderr);
  out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'green'); assertPaths(out, 'PM-FLOW-01');
  o = assertCleanOutputs(dir, out, 'flow'); report = o.report;
  assert.equal(report.diagram.truncated, false); assert.equal(report.diagram.flowTruncated, true);
  assert.equal(report.diagram.flowTotalNodes, 62); assert.equal(report.diagram.flowShownNodeIds.length, FLOW_NODE_LIMIT);
  assert.equal(report.diagram.flowEdgesShown, 59);
  assert.equal(report.flowOrder.length, 62); assert.equal(report.flowOrder[0], 'S-01'); assert.equal(report.flowOrder[61], 'S-62');
  assert.equal((o.html.match(/<svg /g) || []).length, 2);
  assert.equal((o.html.match(/class="flow-edge"/g) || []).length, 59);
  assert.equal((o.html.match(/<g class="pm-node"/g) || []).length, 62 + 60);
  assert.ok(o.html.includes('流程链仅展示 60 / 62 个涉及节点与 59 条顺序边'));
  assert.ok(o.md.includes('流程链仅展示 60 / 62 个涉及节点与 59 条顺序边'));
  assert.equal(report.edges.length, 61);
});

test('process-map：中文语言键完整、动态键全覆盖、manifest 与 SKILL.md 契约', () => {
  const raw = JSON.parse(fs.readFileSync(LANG_PATH, 'utf8'));
  assert.deepEqual(Object.keys(raw), ['processMap']);
  const tr = createTranslator('zh-CN');
  const literalKeys = new Set();
  for (const file of ['process-map.mjs', 'process-map-cli.mjs', 'process-map-render.mjs']) {
    const src = fs.readFileSync(path.join(ROOT, '.agents/sap/toolkit/lib', file), 'utf8');
    assert.doesNotMatch(src, /\bt\('[^']*'\s*\+/, file + ' 不应使用 t(字面量前缀 + 变量) 拼接语言键');
    for (const match of src.matchAll(/\bt\('([^']+)'/g)) literalKeys.add(match[1]);
  }
  assert.ok(literalKeys.size >= 90, '直接引用的语言键应足够多: ' + literalKeys.size);
  for (const key of literalKeys) assert.equal(tr.has(key), true, '缺少语言键: ' + key);
  for (const fit of FITS) {
    assert.equal(tr.has(FIT_LABEL_KEYS[fit]), true, fit); assert.equal(tr.has(FIT_CHART_KEYS[fit]), true, fit);
    assert.equal(tr.has(SUGGESTION_KEYS[fit]), true, fit);
  }
  for (const level of LEVELS) assert.equal(tr.has(LEVEL_LABEL_KEYS[level]), true, level);
  for (const code of WARNING_CODES) { assert.equal(tr.has(WARNING_KEYS[code]), true, code); assert.equal(tr.has('processMap.warnings.' + code), true, code); }
  for (const value of ['true', 'false']) assert.equal(tr.has(SYNTHETIC_VALUE_KEYS[value]), true, value);
  for (const keys of [OVERVIEW_COLUMN_KEYS, DETAIL_COLUMN_KEYS, CBO_COLUMN_KEYS, SYSTEM_COLUMN_KEYS]) for (const key of keys) assert.equal(tr.has(key), true, key);
  for (const reason of REASON_CODES) assert.equal(tr.has('processMap.reasonCodes.' + reason), false);
  for (const section of ['hierarchy', 'flowChain', 'overview', 'details', 'disposition', 'cboMapping', 'systemMapping', 'warnings', 'unconfirmed']) {
    for (const field of ['title', 'description', 'empty']) assert.equal(tr.has('processMap.sections.' + section + '.' + field), true, section + '.' + field);
  }
  for (const extra of ['caption', 'captionAll', 'mdNoteTruncated']) assert.equal(tr.has('processMap.sections.hierarchy.' + extra), true, extra);
  for (const extra of ['caption', 'captionTruncated', 'arrowLegend']) assert.equal(tr.has('processMap.sections.flowChain.' + extra), true, extra);
  for (const kpi of ['nodes', 'fit', 'partial', 'gap', 'notAssessed', 'cbo', 'edges', 'warnings']) {
    for (const field of ['label', 'note']) assert.equal(tr.has('processMap.kpis.' + kpi + '.' + field), true, kpi + '.' + field);
  }
  for (const notice of ['readOnly', 'snapshotScope', 'fitSemantics', 'notImplemented']) assert.equal(tr.has('processMap.notices.' + notice), true, notice);
  for (const name of ['reportTitle', 'subtitle', 'summary', 'emptyValue', 'notProvided', 'warningBadge']) assert.equal(tr.has('processMap.' + name), true, name);
  for (const field of ['red', 'amber', 'green']) assert.equal(tr.has('processMap.verdict.' + field), true, field);
  const leaves = [];
  const walk = (node, prefix) => { for (const [key, value] of Object.entries(node)) { const full = prefix + '.' + key; if (typeof value === 'string') leaves.push(full); else if (value && typeof value === 'object') walk(value, full); } };
  walk(raw.processMap, 'processMap');
  assert.ok(leaves.length > 120, '语言键数量应足够: ' + leaves.length);
  for (const key of leaves) assert.equal(tr.has(key), true, '语言键未加载: ' + key);

  const manifest = parseYaml(fs.readFileSync(path.join(ROOT, '.agents/skills/process-map/skill.yaml'), 'utf8'));
  assert.equal(manifest.name, 'process-map'); assert.equal(manifest.version, '0.7.0'); assert.equal(manifest.stage, 'realize');
  assert.deepEqual(manifest.capabilities, { required: [], optional: [] });
  assert.deepEqual(manifest.dependsOn, ['sap-setup']);
  assert.ok(manifest.hostRequirements.includes('file-read') && manifest.hostRequirements.includes('file-write') && manifest.hostRequirements.includes('terminal'));
  for (const produce of ['process-map-report-html', 'process-map-report-json', 'process-map-report-markdown']) assert.ok(manifest.produces.includes(produce), produce);
  assert.equal(manifest.artifacts[0], 'sap-artifacts/process/<id>/<id>-process-map-zh-CN.html');
  assert.ok(manifest.commands.some((c) => c.includes('--snapshot')));
  for (const field of ['name', 'version', 'stage', 'summary', 'description', 'capabilities', 'hostRequirements', 'dependsOn', 'snapshotSchema', 'produces', 'artifacts', 'commands', 'notIncluded', 'references']) assert.ok(field in manifest, 'skill.yaml 缺少字段: ' + field);
  assert.ok(manifest.summary.length > 0 && manifest.description.length > 0);
  assert.ok(manifest.notIncluded.length > 0);
  assert.ok(manifest.references.some((r) => r.includes('AGENT.md')) && manifest.references.some((r) => r.includes('routing.md')));

  const skillText = fs.readFileSync(path.join(ROOT, '.agents/skills/process-map/SKILL.md'), 'utf8');
  const m = skillText.match(/^---\n([\s\S]*?)\n---\n/); assert.ok(m, 'SKILL.md 缺少 frontmatter');
  const fm = parseYaml(m[1]); assert.deepEqual(Object.keys(fm).sort(), ['description', 'name']);
  assert.equal(fm.name, 'process-map'); assert.ok(fm.description.length >= 50 && fm.description.length <= 1000, 'description 长度 ' + fm.description.length);
  assert.ok(skillText.split('\n').length <= 500);
  for (const needle of ['AGENT.md', 'routing.md', 'schemaVersion', '--snapshot', '--id', '--root', 'sap-artifacts/process/', 'notAssessed', '80', '60']) assert.ok(skillText.includes(needle), 'SKILL.md 应包含: ' + needle);
  for (const code of ['INVALID_ARGUMENTS', 'INVALID_ID', 'NOT_INITIALIZED', 'UNSUPPORTED_LANGUAGE', 'INVALID_ARTIFACTS_DIR', 'SNAPSHOT_REQUIRED', 'SNAPSHOT_NOT_FOUND', 'INVALID_SNAPSHOT_JSON', 'UNSUPPORTED_SNAPSHOT_VERSION', 'INVALID_SNAPSHOT_META', 'INVALID_SNAPSHOT', 'INVALID_SCOPE', 'NO_NODES', 'SNAPSHOT_TOO_LARGE', 'INVALID_NODE', 'DUPLICATE_NODE', 'INVALID_HIERARCHY', 'INVALID_EDGE', 'UNKNOWN_EDGE_NODE', 'DUPLICATE_EDGE', 'EDGE_CYCLE', 'MISSING_OWNER', 'MISSING_SYSTEM', 'DUPLICATE_CBO', 'DUPLICATE_NODE_NAME', 'GAP_WITHOUT_NOTE', 'PARTIAL_WITHOUT_NOTE']) assert.ok(skillText.includes(code), 'SKILL.md 应记录: ' + code);
  assert.doesNotMatch(skillText, /mcp__[a-z]/i);
  for (const text of [skillText, manifest.description, manifest.summary]) assert.doesNotMatch(text, /sc4sap|superclaude|CLAUDE_PLUGIN_ROOT/i);
  const script = fs.readFileSync(path.join(ROOT, '.agents/skills/process-map/scripts/process-map.mjs'), 'utf8');
  assert.match(script, /runProcessMapCli/); assert.doesNotMatch(script, /from ['"](?![./])/);
});
