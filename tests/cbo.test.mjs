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
  analyzeInventory, analyzeRelationGraph, OBJECT_TYPES, RELATION_KINDS, EDGE_GROUPS, KIND_GROUP,
  TOP_HUBS_LIMIT, TOP_TYPING_HUBS_LIMIT, TOP_REUSABLE_LIMIT, REUSE_TABLE_LIMIT,
  GRAPH_VISIBLE_NODES, GRAPH_MAX_NODES, GRAPH_MAX_EDGES
} from '../.agents/sap/toolkit/lib/cbo-model.mjs';
import { TYPE_COLORS, GROUP_COLORS } from '../.agents/sap/toolkit/lib/cbo-render.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SETUP = path.join(ROOT, '.agents/skills/sap-setup/scripts/sap-setup.mjs');
const INV = path.join(ROOT, '.agents/skills/cbo-inventory/scripts/cbo-inventory.mjs');
const REL = path.join(ROOT, '.agents/skills/cbo-relation-map/scripts/cbo-relation-map.mjs');
const LANG_FILE = path.join(ROOT, '.agents/sap/authoring/lang/zh-CN/cbo.json');

function tempDir(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sap-agent-pack-cbo-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}
function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value, null, 2));
  return file;
}
function run(script, args, cwd) { return spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' }); }
function failOf(res) { return JSON.parse(res.stderr); }
function hashFile(file) { return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'); }
function listRuns(dir) {
  const runs = path.join(dir, '.sap-workbench', 'runs');
  return fs.existsSync(runs) ? fs.readdirSync(runs).sort() : [];
}
function initProject(t) {
  const dir = tempDir(t);
  const answers = writeJson(path.join(dir, 'setup.json'), { projectCode: 'CBO-01', projectName: 'CBO 客户业务对象示例项目', modules: ['MM', 'FI'] });
  const res = run(SETUP, ['init', '--answers', answers], dir);
  assert.equal(res.status, 0, res.stderr);
  return dir;
}

const XSS_INV = '采购订单抬头 <script>alert("inv-xss")</script>';
function inventoryBase() {
  return {
    schemaVersion: 1,
    meta: { id: 'INV-01', synthetic: true, capturedAt: '2026-12-20T10:00:00+08:00', source: '合成样例：客户对象包盘点导出', system: { sid: 'DEV', client: '100' } },
    objects: [
      { name: 'ZMMT_PO_HDR', type: 'table', package: 'ZMM', description: XSS_INV, module: 'MM' },
      { name: 'ZMMT_PO_ITEM', type: 'table', package: 'ZMM', description: XSS_INV, module: 'MM' },
      { name: 'ZMMS_PO_DATA', type: 'structure', package: 'ZMM', description: '采购订单数据结构' },
      { name: 'ZMMV_PO_OPEN', type: 'view', package: 'ZMM', description: '未清采购订单视图' },
      { name: 'ZMM_DE_PO_TYPE', type: 'data-element', package: 'ZMM', description: '采购订单类型元素' },
      { name: 'ZMM_DOM_PO_TYPE', type: 'domain', package: 'ZMM', description: '采购订单类型域' },
      { name: 'ZMMR_PO_TRACK', type: 'program', package: 'ZMM', description: '采购订单跟踪报表', module: 'MM' },
      { name: 'ZMMR_PO_TRACK_NEW', type: 'program', package: 'ZMM', description: '新版采购订单跟踪报表', module: 'MM' },
      { name: 'ZMM_CL_PO_HELPER', type: 'class', package: 'ZMM', description: '采购订单辅助类' },
      { name: 'ZMM_FM_PO_CHECK', type: 'function-module', package: 'ZMM', description: '采购订单检查函数' },
      { name: 'ZMMT_PO_ORPHAN', type: 'table', package: '$TMP', description: '孤岛采购订单表' },
      { name: 'ZMMTV_PO_TYPE', type: 'table-type', package: 'ZMM', description: '采购订单类型表类型' },
      { name: 'ZMM_MSG_PO', type: 'message-class', package: 'ZMM', description: '采购订单消息类' }
    ],
    references: [
      { from: 'ZMMR_PO_TRACK', to: 'ZMMT_PO_HDR', kind: 'program-read' },
      { from: 'ZMMR_PO_TRACK', to: 'ZMMT_PO_ITEM', kind: 'program-read' },
      { from: 'ZMMR_PO_TRACK', to: 'ZMM_FM_PO_CHECK', kind: 'function-call' },
      { from: 'ZMMR_PO_TRACK', to: 'ZMMS_PO_DATA', kind: 'uses' },
      { from: 'ZMMR_PO_TRACK', to: 'ZMM_CL_PO_HELPER', kind: 'class-use' },
      { from: 'ZMMV_PO_OPEN', to: 'ZMMT_PO_HDR', kind: 'view-base' },
      { from: 'ZMMV_PO_OPEN', to: 'ZMMT_PO_ITEM', kind: 'view-base' },
      { from: 'ZMM_FM_PO_CHECK', to: 'ZMMT_PO_HDR', kind: 'program-read' },
      { from: 'ZMMR_PO_TRACK_NEW', to: 'ZMMT_PO_HDR', kind: 'program-read' },
      { from: 'ZMMR_PO_TRACK_NEW', to: 'ZMM_FM_PO_CHECK', kind: 'uses' },
      { from: 'ZMM_CL_PO_HELPER', to: 'ZMMS_PO_DATA', kind: 'class-use' },
      { from: 'ZMMT_PO_HDR', to: 'ZMM_DE_PO_TYPE', kind: 'typing' },
      { from: 'ZMMS_PO_DATA', to: 'ZMM_DE_PO_TYPE', kind: 'typing' },
      { from: 'ZMMT_PO_ITEM', to: 'ZMM_DE_PO_TYPE', kind: 'typing' },
      { from: 'ZMM_DE_PO_TYPE', to: 'ZMM_DOM_PO_TYPE', kind: 'typing' },
      { from: 'ZMMT_PO_ITEM', to: 'ZMMTV_PO_TYPE', kind: 'typing' }
    ]
  };
}
const INV_COUNTS = { objects: 13, references: 16, types: 10, packages: 2, reusableObjects: 11, reusedReusable: 8, unusedCandidates: 3, isolatedCandidates: 2, duplicateDescriptionGroups: 1, nearNamePairs: 2, nearNamePairsTotal: 2 };

function graphBase() {
  return {
    schemaVersion: 1,
    meta: { id: 'GRAPH-01', synthetic: true, capturedAt: '2026-12-20T10:00:00+08:00', source: '合成样例：客户对象关系导出', system: { sid: 'DEV', client: '100' } },
    nodes: [
      { name: 'ZMMR_PO_TRACK', type: 'program', package: 'ZMM', description: '采购订单跟踪报表' },
      { name: 'ZMMR_PO_PRINT', type: 'program', package: 'ZMM', description: '采购订单打印报表' },
      { name: 'ZMMV_PO_OPEN', type: 'view', package: 'ZMM', description: '未清采购订单视图' },
      { name: 'ZMMT_PO_HDR', type: 'table', package: 'ZMM', description: '采购订单抬头 <script>alert("graph-xss")</script>' },
      { name: 'ZMMT_PO_ITEM', type: 'table', package: 'ZMM', description: '采购订单行项目' },
      { name: 'ZMM_FM_PO_CHECK', type: 'function-module', package: 'ZMM', description: '采购订单检查函数' },
      { name: 'ZMM_CL_PO_HELPER', type: 'class', package: 'ZMM', description: '采购订单辅助类' },
      { name: 'ZMMS_PO_DATA', type: 'structure', package: 'ZMM', description: '采购订单数据结构' },
      { name: 'ZMM_DE_PO_TYPE', type: 'data-element', package: 'ZMM', description: '采购订单类型元素' },
      { name: 'ZMM_DOM_PO_TYPE', type: 'domain', package: 'ZMM', description: '采购订单类型域' },
      { name: 'ZMMT_VENDOR', type: 'table', package: 'ZMM', description: '供应商主数据缓存' },
      { name: 'ZMMR_PO_BATCH', type: 'program', package: 'ZMM', description: '采购订单批量报表' },
      { name: 'ZMMT_PO_LOG', type: 'table', package: '$TMP', description: '采购订单日志表' },
      { name: 'ZMMT_PO_ORPHAN', type: 'table', package: '$TMP', description: '孤岛采购订单表' }
    ],
    edges: [
      { from: 'ZMMR_PO_TRACK', to: 'ZMMT_PO_HDR', kind: 'program-read', provenance: 'stated' },
      { from: 'ZMMR_PO_TRACK', to: 'ZMMT_PO_ITEM', kind: 'program-read', provenance: 'stated' },
      { from: 'ZMMR_PO_TRACK', to: 'ZMM_FM_PO_CHECK', kind: 'function-call', provenance: 'stated' },
      { from: 'ZMMR_PO_TRACK', to: 'ZMM_CL_PO_HELPER', kind: 'class-use', provenance: 'inferred' },
      { from: 'ZMMR_PO_PRINT', to: 'ZMMT_PO_HDR', kind: 'program-read', provenance: 'stated' },
      { from: 'ZMMR_PO_PRINT', to: 'ZMM_FM_PO_CHECK', kind: 'function-call', provenance: 'stated' },
      { from: 'ZMMV_PO_OPEN', to: 'ZMMT_PO_HDR', kind: 'view-base', provenance: 'stated' },
      { from: 'ZMMV_PO_OPEN', to: 'ZMMT_PO_ITEM', kind: 'view-base', provenance: 'stated' },
      { from: 'ZMMT_PO_HDR', to: 'ZMM_DE_PO_TYPE', kind: 'typing', provenance: 'stated' },
      { from: 'ZMMT_PO_ITEM', to: 'ZMM_DE_PO_TYPE', kind: 'typing', provenance: 'stated' },
      { from: 'ZMMS_PO_DATA', to: 'ZMM_DE_PO_TYPE', kind: 'typing', provenance: 'inferred' },
      { from: 'ZMM_DE_PO_TYPE', to: 'ZMM_DOM_PO_TYPE', kind: 'typing', provenance: 'stated' },
      { from: 'ZMM_CL_PO_HELPER', to: 'ZMMS_PO_DATA', kind: 'uses', provenance: 'stated' },
      { from: 'ZMM_FM_PO_CHECK', to: 'ZMMT_PO_HDR', kind: 'program-read', provenance: 'stated' },
      { from: 'ZMMR_PO_BATCH', to: 'ZMMT_VENDOR', kind: 'program-read', provenance: 'stated' },
      { from: 'ZMMR_PO_BATCH', to: 'ZMMT_PO_LOG', kind: 'program-write', provenance: 'stated' }
    ]
  };
}
const GRAPH_COUNTS = { nodes: 14, edges: 16, stated: 14, inferred: 2, kinds: 7, nodeTypes: 8, components: 3, connectedGroups: 2, isolatedNodes: 1, businessEdges: 12, typingEdges: 4, topHubs: 10, typingHubs: 5, displayedNodes: 14, displayedEdges: 16 };

test('CBO：语言包、技能契约、常量与分析确定性', () => {
  const t = createTranslator('zh-CN');
  const rawLang = JSON.parse(fs.readFileSync(LANG_FILE, 'utf8'));
  assert.deepEqual(Object.keys(rawLang), ['cbo']);
  assert.ok(Object.keys(rawLang.cbo.types).length >= OBJECT_TYPES.length);

  const libFiles = ['cbo-model.mjs', 'cbo-render.mjs', 'cbo-cli.mjs', 'cbo-inventory-cli.mjs', 'cbo-relation-map-cli.mjs'];
  const keys = new Set();
  for (const file of libFiles) {
    const src = fs.readFileSync(path.join(ROOT, '.agents/sap/toolkit/lib', file), 'utf8');
    for (const m of src.matchAll(/\bt\('([^']+)'/g)) keys.add(m[1]);
  }
  assert.ok(keys.size > 40, '应有足够的字面量语言键: ' + keys.size);
  for (const key of keys) assert.equal(t.has(key), true, '缺少语言键: ' + key);
  for (const type of OBJECT_TYPES) assert.equal(t.has('cbo.types.' + type), true, '缺少类型标签: ' + type);
  for (const kind of RELATION_KINDS) assert.equal(t.has('cbo.relation.kinds.' + kind), true, '缺少 kind 标签: ' + kind);
  for (const group of EDGE_GROUPS) assert.equal(t.has('cbo.edgeGroups.' + group), true, '缺少分组标签: ' + group);
  for (const prov of ['stated', 'inferred']) assert.equal(t.has('cbo.provenance.' + prov), true, prov);
  for (const level of ['high', 'medium', 'low']) assert.equal(t.has('cbo.relation.impactLevels.' + level), true, level);
  for (const mode of ['full', 'top-hubs']) assert.equal(t.has('cbo.graphModes.' + mode), true, mode);
  for (const reason of ['edit-distance', 'name-contains']) assert.equal(t.has('cbo.inventory.clueReasons.' + reason), true, reason);
  assert.deepEqual(Object.keys(TYPE_COLORS).sort(), OBJECT_TYPES.slice().sort());
  assert.deepEqual(Object.keys(GROUP_COLORS).sort(), EDGE_GROUPS.slice().sort());
  for (const kind of RELATION_KINDS) assert.ok(EDGE_GROUPS.includes(KIND_GROUP[kind]), kind);
  assert.equal(TOP_HUBS_LIMIT, 10); assert.equal(TOP_TYPING_HUBS_LIMIT, 5);
  assert.equal(TOP_REUSABLE_LIMIT, 10); assert.equal(REUSE_TABLE_LIMIT, 10); assert.equal(GRAPH_VISIBLE_NODES, 30);
  assert.equal(GRAPH_MAX_NODES, 60); assert.equal(GRAPH_MAX_EDGES, 120);

  for (const name of ['cbo-inventory', 'cbo-relation-map']) {
    const md = fs.readFileSync(path.join(ROOT, '.agents/skills', name, 'SKILL.md'), 'utf8');
    const m = md.match(/^---\n([\s\S]*?)\n---\n/);
    assert.ok(m, name + ' 缺少 frontmatter');
    const fm = parseYaml(m[1]);
    assert.deepEqual(Object.keys(fm).sort(), ['description', 'name']);
    assert.equal(fm.name, name);
    assert.ok(fm.description.length > 20 && fm.description.length <= 1024, name + ' description 长度');
    assert.ok(md.split('\n').length <= 500, name + ' SKILL.md 不应超过 500 行');
    assert.match(md, /AGENT\.md/);
    const manifest = parseYaml(fs.readFileSync(path.join(ROOT, '.agents/skills', name, 'skill.yaml'), 'utf8'));
    assert.equal(manifest.name, name);
    assert.equal(manifest.version, '0.6.0');
    assert.deepEqual(manifest.capabilities, { required: [], optional: [] });
    assert.ok(manifest.dependsOn.includes('sap-setup'));
    assert.equal(manifest.produces.length, 3);
    assert.equal(manifest.artifacts.length, 1);
    assert.equal(manifest.commands.length, 1);
    assert.ok(manifest.snapshotSchema.length > 0);
    assert.ok(manifest.notIncluded.length >= 3);
    assert.ok(manifest.references.length >= 3);
  }

  const inv = inventoryBase();
  const invA = analyzeInventory(inv);
  assert.deepEqual(invA.counts, INV_COUNTS);
  assert.deepEqual(invA.byPackage, [{ package: 'ZMM', count: 12 }, { package: '$TMP', count: 1 }]);
  assert.deepEqual(invA.byType.map((x) => x.type + ':' + x.count), ['table:3', 'program:2', 'class:1', 'data-element:1', 'domain:1', 'function-module:1', 'message-class:1', 'structure:1', 'table-type:1', 'view:1']);
  assert.deepEqual(invA.reuseRanking.slice(0, 5).map((x) => [x.name, x.inDegree, x.outDegree]), [['ZMMT_PO_HDR', 4, 1], ['ZMM_DE_PO_TYPE', 3, 1], ['ZMMS_PO_DATA', 2, 1], ['ZMMT_PO_ITEM', 2, 2], ['ZMM_FM_PO_CHECK', 2, 1]]);
  assert.deepEqual(invA.topReusable.map((x) => [x.name, x.inDegree]), [['ZMMT_PO_HDR', 4], ['ZMM_DE_PO_TYPE', 3], ['ZMMS_PO_DATA', 2], ['ZMMT_PO_ITEM', 2], ['ZMM_FM_PO_CHECK', 2], ['ZMMTV_PO_TYPE', 1], ['ZMM_CL_PO_HELPER', 1], ['ZMM_DOM_PO_TYPE', 1]]);
  assert.deepEqual(invA.unusedCandidates.map((x) => x.name), ['ZMMT_PO_ORPHAN', 'ZMMV_PO_OPEN', 'ZMM_MSG_PO']);
  assert.deepEqual(invA.isolatedCandidates.map((x) => x.name), ['ZMMT_PO_ORPHAN', 'ZMM_MSG_PO']);
  assert.equal(invA.duplicateDescriptions.length, 1);
  assert.deepEqual(invA.duplicateDescriptions[0].objects, ['ZMMT_PO_HDR', 'ZMMT_PO_ITEM']);
  assert.deepEqual(invA.nearNamePairs.map((p) => [p.a, p.b, p.relation]), [['ZMM_DE_PO_TYPE', 'ZMM_DOM_PO_TYPE', 'edit-distance'], ['ZMMR_PO_TRACK', 'ZMMR_PO_TRACK_NEW', 'name-contains']]);
  const invReversed = inventoryBase();
  invReversed.objects.reverse(); invReversed.references.reverse();
  assert.deepEqual(analyzeInventory(invReversed), invA);

  const defaultKind = analyzeInventory({ objects: [
    { name: 'ZA', type: 'table', package: 'Z', description: '对象 A' },
    { name: 'ZB', type: 'table', package: 'Z', description: '对象 B' }
  ], references: [{ from: 'za', to: 'zb' }] });
  assert.deepEqual(defaultKind.references, [{ from: 'ZA', to: 'ZB', kind: 'uses' }]);
  assert.equal(defaultKind.objects[0].reusable, true);
  assert.throws(() => analyzeInventory({ objects: [] }), (e) => e.code === 'NO_OBJECTS');
  assert.throws(() => analyzeInventory({ objects: [{ name: 'ZA', type: 'table', package: 'Z', description: 'a' }, { name: 'za', type: 'table', package: 'Z', description: 'b' }] }), (e) => e.code === 'DUPLICATE_OBJECT');
  assert.throws(() => analyzeInventory({ objects: [{ name: 'ZA', type: 'banana', package: 'Z', description: 'a' }] }), (e) => e.code === 'INVALID_OBJECT_TYPE');

  const graph = graphBase();
  const gA = analyzeRelationGraph(graph);
  assert.deepEqual(gA.counts, GRAPH_COUNTS);
  assert.deepEqual(gA.byProvenance, { stated: 14, inferred: 2 });
  assert.deepEqual(gA.byKind.map((x) => x.kind + ':' + x.count), ['program-read:5', 'typing:4', 'function-call:2', 'view-base:2', 'class-use:1', 'program-write:1', 'uses:1']);
  assert.deepEqual(gA.topHubs.map((h) => h.name), ['ZMMT_PO_HDR', 'ZMMR_PO_TRACK', 'ZMM_FM_PO_CHECK', 'ZMMT_PO_ITEM', 'ZMMR_PO_BATCH', 'ZMMR_PO_PRINT', 'ZMMV_PO_OPEN', 'ZMM_CL_PO_HELPER', 'ZMMS_PO_DATA', 'ZMMT_PO_LOG']);
  assert.equal(gA.topHubs.some((h) => h.name === 'ZMM_DE_PO_TYPE' || h.name === 'ZMM_DOM_PO_TYPE'), false, '业务 hub 必须排除纯 typing 节点');
  assert.deepEqual(gA.topHubs[0], { ...gA.topHubs[0], name: 'ZMMT_PO_HDR', businessDegree: 4, totalDegree: 5, typingDegree: 1, directDependents: 4, transitiveDependents: 4, directDependencies: 0, transitiveDependencies: 0, level: 'high' });
  assert.equal(gA.topHubs[2].name, 'ZMM_FM_PO_CHECK');
  assert.equal(gA.topHubs[2].transitiveDependents, 2);
  assert.equal(gA.typingHubs[0].name, 'ZMM_DE_PO_TYPE');
  assert.equal(gA.typingHubs[0].typingDegree, 4);
  assert.equal(gA.typingHubs[0].businessDegree, 0);
  assert.deepEqual(gA.components.map((c) => [c.id, c.size, c.edgeCount]), [['C-01', 10, 14], ['C-02', 3, 2], ['C-03', 1, 0]]);
  assert.deepEqual(gA.isolatedNodes.map((x) => x.name), ['ZMMT_PO_ORPHAN']);
  assert.deepEqual(gA.display, { mode: 'full', nodeNames: ['ZMMT_PO_HDR', 'ZMMR_PO_TRACK', 'ZMM_FM_PO_CHECK', 'ZMMT_PO_ITEM', 'ZMMR_PO_BATCH', 'ZMMR_PO_PRINT', 'ZMMV_PO_OPEN', 'ZMM_CL_PO_HELPER', 'ZMMS_PO_DATA', 'ZMMT_PO_LOG', 'ZMMT_VENDOR', 'ZMM_DE_PO_TYPE', 'ZMM_DOM_PO_TYPE', 'ZMMT_PO_ORPHAN'], nodeCount: 14, totalNodes: 14, edgeCount: 16, totalEdges: 16, truncated: false, limit: 30 });
  assert.equal(gA.adjacency.length, 14);
  assert.equal(gA.adjacency.find((a) => a.name === 'ZMMT_PO_HDR').incoming.length, 4);
  assert.equal(gA.adjacency.find((a) => a.name === 'ZMMT_PO_HDR').outgoing.length, 1);
  const gReversed = graphBase();
  gReversed.nodes.reverse(); gReversed.edges.reverse();
  assert.deepEqual(analyzeRelationGraph(gReversed), gA);
  const allKinds = analyzeRelationGraph({
    nodes: [{ name: 'ZA', type: 'program', package: 'Z', description: 'a' }, { name: 'ZB', type: 'table', package: 'Z', description: 'b' }],
    edges: RELATION_KINDS.map((kind) => ({ from: 'ZA', to: 'ZB', kind, provenance: 'stated' }))
  });
  assert.equal(allKinds.counts.edges, RELATION_KINDS.length);
  assert.equal(allKinds.byKind.length, RELATION_KINDS.length);
  const noEdges = analyzeRelationGraph({ nodes: [{ name: 'ZA', type: 'program', package: 'Z', description: 'a' }] });
  assert.equal(noEdges.counts.edges, 0); assert.equal(noEdges.counts.isolatedNodes, 1); assert.equal(noEdges.display.mode, 'full');
  assert.throws(() => analyzeRelationGraph({ nodes: [] }), (e) => e.code === 'NO_NODES');
  assert.throws(() => analyzeRelationGraph({ nodes: [{ name: 'ZA', type: 'program', package: 'Z', description: 'a' }], edges: [{ from: 'ZA', to: 'NOPE', kind: 'uses', provenance: 'stated' }] }), (e) => e.code === 'DANGLING_EDGE');
  assert.throws(() => analyzeRelationGraph({ nodes: [{ name: 'ZA', type: 'program', package: 'Z', description: 'a' }], edges: [{ from: 'ZA', to: 'ZA', kind: 'uses', provenance: 'stated' }] }), (e) => e.code === 'SELF_LOOP');
});

test('cbo-inventory CLI：报告三格式、证据、合成声明、输入不变与 XSS 转义', (t) => {
  const dir = initProject(t);
  const inv = inventoryBase();
  const file = writeJson(path.join(dir, 'inputs/inventory.json'), inv);
  const before = hashFile(file);
  const sha = before;
  const res = run(INV, ['--snapshot', 'inputs/inventory.json'], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.ok, true);
  assert.equal(out.skill, 'cbo-inventory');
  assert.equal(out.reportId, 'INV-01');
  assert.equal(out.title, 'CBO 客户业务对象盘点报告');
  assert.equal(out.tone, 'neutral');
  assert.equal(out.snapshotSynthetic, true);
  assert.deepEqual(out.counts, INV_COUNTS);
  assert.deepEqual(out.resultSummary.counts, INV_COUNTS);
  assert.equal(out.resultSummary.byType.table, 3);
  assert.equal(out.resultSummary.byPackage.ZMM, 12);
  assert.equal(out.resultSummary.topReusable[0].name, 'ZMMT_PO_HDR');
  assert.deepEqual(out.resultSummary.unusedCandidates, ['ZMMT_PO_ORPHAN', 'ZMMV_PO_OPEN', 'ZMM_MSG_PO']);
  assert.deepEqual(out.topReusable.map((x) => x.name), ['ZMMT_PO_HDR', 'ZMM_DE_PO_TYPE', 'ZMMS_PO_DATA', 'ZMMT_PO_ITEM', 'ZMM_FM_PO_CHECK', 'ZMMTV_PO_TYPE', 'ZMM_CL_PO_HELPER', 'ZMM_DOM_PO_TYPE']);
  assert.deepEqual(out.warnings, []);
  assert.equal(out.htmlPath, 'sap-artifacts/cbo/INV-01/INV-01-cbo-inventory-zh-CN.html');
  assert.equal(out.markdownPath, 'sap-artifacts/cbo/INV-01/INV-01-cbo-inventory-zh-CN.md');
  assert.equal(out.jsonPath, 'sap-artifacts/cbo/INV-01/INV-01-cbo-inventory-zh-CN.json');
  for (const p of [out.htmlPath, out.markdownPath, out.jsonPath]) assert.ok(fs.existsSync(path.join(dir, p)), p);

  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  const md = fs.readFileSync(path.join(dir, out.markdownPath), 'utf8');
  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.match(html, /<html lang="zh-CN">/);
  assert.match(html, /合成样例数据，仅用于功能验证/);
  assert.ok(html.includes('CBO 客户业务对象盘点报告'));
  assert.ok(html.includes('sap-agent-pack v0.6.0'));
  assert.ok(html.includes(sha.slice(0, 16)), 'HTML 应包含快照 SHA-256 指纹前 16 位');
  assert.ok(html.includes('未引用候选')); assert.ok(html.includes('孤岛候选')); assert.ok(html.includes('Top 可复用对象'));
  assert.doesNotMatch(html, /<script/i);
  assert.ok(!html.includes('<svg'), '盘点报告不包含关系图 SVG');
  assert.ok(html.includes('&lt;script&gt;alert(&quot;inv-xss&quot;)&lt;/script&gt;'));
  assert.ok(!html.includes('<script>alert("inv-xss")</script>'));
  assert.doesNotMatch(html, /MISSING_I18N|undefined|\{[a-zA-Z]+\}/);
  assert.match(md, /^# CBO 客户业务对象盘点报告/);
  assert.ok(md.includes('- 报告 ID: INV-01'));
  assert.ok(md.includes('合成样例数据，仅用于功能验证'));
  assert.ok(md.includes('ZMMT_PO_HDR'));
  assert.doesNotMatch(md, /MISSING_I18N|undefined|\{[a-zA-Z]+\}/);

  assert.equal(report.kind, 'cbo-inventory');
  assert.equal(report.id, 'INV-01');
  assert.equal(report.language, 'zh-CN');
  assert.equal(report.snapshot.id, 'INV-01');
  assert.equal(report.snapshot.synthetic, true);
  assert.equal(report.snapshot.sha256, sha);
  assert.deepEqual(report.inventory.counts, INV_COUNTS);
  assert.equal(report.inventory.objects.length, 13);
  assert.equal(report.inventory.references.length, 16);
  assert.equal(report.inventory.reuseRanking.length, 13);
  assert.equal(report.inventory.topReusable.length, 8);
  assert.equal(report.inventory.nearNamePairs.length, 2);
  assert.equal(report.resultSummary.nearNamePairs.length, 2);
  assert.equal(report.sections.find((s) => s.id === 'unusedCandidates').rows.length, 3);
  assert.equal(report.sections.find((s) => s.id === 'isolatedCandidates').rows.length, 2);
  assert.equal(report.sections.find((s) => s.id === 'clues').items.length, 3);
  assert.equal(report.sections.find((s) => s.id === 'topReusable').items.length, 8);
  assert.deepEqual(report.warnings, []);
  assert.equal(hashFile(file), before, '输入快照不得被修改');

  const runJson = JSON.parse(fs.readFileSync(path.join(dir, '.sap-workbench/runs', out.runId, 'run.json'), 'utf8'));
  assert.equal(runJson.skill, 'cbo-inventory');
  assert.equal(runJson.status, 'completed');
  assert.equal(runJson.inputs.snapshotId, 'INV-01');
  assert.equal(runJson.inputs.snapshotSha256, sha);
  assert.equal(runJson.inputs.snapshotSynthetic, true);
  assert.equal(runJson.inputs.reportId, 'INV-01');
  assert.equal(runJson.outputs.length, 3);
  assert.deepEqual(runJson.outputs.map((o) => o.type).sort(), ['cbo-inventory-report-html', 'cbo-inventory-report-json', 'cbo-inventory-report-markdown']);
  assert.deepEqual(runJson.warnings, []);
  const evidenceText = fs.readFileSync(path.join(dir, '.sap-workbench/runs', out.runId, 'evidence.jsonl'), 'utf8');
  const events = evidenceText.trim().split('\n').map((line) => JSON.parse(line));
  for (const type of ['snapshot-read', 'inventory-analyzed', 'cbo-report-rendered']) assert.ok(events.some((e) => e.type === type), '缺少证据事件 ' + type);
  assert.equal(events.find((e) => e.type === 'snapshot-read').detail.sha256, sha);
  assert.equal(events.find((e) => e.type === 'cbo-report-rendered').detail.reportId, 'INV-01');
});

test('cbo-inventory：非合成快照无合成声明，--id 与 --root 解析', (t) => {
  const dir = initProject(t);
  const inv = inventoryBase();
  inv.meta.id = 'INV-PLAIN'; inv.meta.synthetic = false; inv.meta.source = '用户手工整理的非合成导出';
  const file = writeJson(path.join(dir, 'inputs/plain.json'), inv);
  const before = hashFile(file);
  const res = run(INV, ['--root', dir, '--snapshot', 'inputs/plain.json', '--id', 'CUSTOM-INV-1'], os.tmpdir());
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.ok, true);
  assert.equal(out.reportId, 'CUSTOM-INV-1');
  assert.equal(out.snapshotSynthetic, false);
  assert.equal(out.htmlPath, 'sap-artifacts/cbo/CUSTOM-INV-1/CUSTOM-INV-1-cbo-inventory-zh-CN.html');
  assert.equal(out.markdownPath, 'sap-artifacts/cbo/CUSTOM-INV-1/CUSTOM-INV-1-cbo-inventory-zh-CN.md');
  assert.equal(out.jsonPath, 'sap-artifacts/cbo/CUSTOM-INV-1/CUSTOM-INV-1-cbo-inventory-zh-CN.json');
  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  assert.ok(!html.includes('合成样例数据，仅用于功能验证'), '非合成快照不应显示合成样例声明');
  assert.ok(!html.includes('<script'));
  assert.doesNotMatch(html, /MISSING_I18N|undefined|\{[a-zA-Z]+\}/);
  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.id, 'CUSTOM-INV-1');
  assert.equal(report.snapshot.id, 'INV-PLAIN');
  assert.equal(report.snapshot.synthetic, false);
  assert.equal(hashFile(file), before);
  const runJson = JSON.parse(fs.readFileSync(path.join(dir, '.sap-workbench/runs', out.runId, 'run.json'), 'utf8'));
  assert.equal(runJson.inputs.reportId, 'CUSTOM-INV-1');
  assert.equal(runJson.inputs.snapshotId, 'INV-PLAIN');
  assert.equal(runJson.inputs.snapshotSynthetic, false);
});

test('cbo-inventory：非法输入错误码且不写产物', (t) => {
  const empty = tempDir(t);
  let res = run(INV, ['--snapshot', 'x.json'], empty);
  assert.equal(res.status, 1);
  assert.equal(failOf(res).error.code, 'NOT_INITIALIZED');
  assert.equal(fs.existsSync(path.join(empty, 'sap-artifacts')), false);

  const dir = initProject(t);
  const runsBefore = listRuns(dir);
  const base = inventoryBase();
  const badFile = writeJson(path.join(dir, 'inputs/base.json'), base);
  const baseHash = hashFile(badFile);

  const cases = [
    ['noObjects', (s) => { s.objects = []; }, 'NO_OBJECTS'],
    ['duplicateObject', (s) => { s.objects[1].name = 'zmmt_po_hdr'; }, 'DUPLICATE_OBJECT'],
    ['badType', (s) => { s.objects[0].type = 'banana'; }, 'INVALID_OBJECT_TYPE'],
    ['badPackage', (s) => { s.objects[0].package = ''; }, 'INVALID_OBJECT'],
    ['noDescription', (s) => { delete s.objects[0].description; }, 'INVALID_OBJECT'],
    ['badModule', (s) => { s.objects[0].module = '<x>'; }, 'INVALID_OBJECT'],
    ['unknownRefFrom', (s) => { s.references[0].from = 'NOPE'; }, 'UNKNOWN_REFERENCE'],
    ['unknownRefTo', (s) => { s.references[0].to = 'NOPE'; }, 'UNKNOWN_REFERENCE'],
    ['badRefKind', (s) => { s.references[0].kind = 'magic'; }, 'INVALID_EDGE_KIND'],
    ['duplicateRef', (s) => { s.references.push({ ...s.references[0] }); }, 'DUPLICATE_REFERENCE'],
    ['selfRef', (s) => { s.references.push({ from: s.objects[0].name, to: s.objects[0].name }); }, 'SELF_LOOP'],
    ['badRefShape', (s) => { s.references.push({ from: 'ZMMT_PO_HDR' }); }, 'INVALID_REFERENCE']
  ];
  for (const [name, mutate, expected] of cases) {
    const s = structuredClone(base); s.meta.id = 'BAD-' + name; mutate(s);
    const file = writeJson(path.join(dir, 'inputs/bad-' + name + '.json'), s);
    res = run(INV, ['--snapshot', file], dir);
    assert.equal(res.status, 1, name + ' 应失败: ' + res.stdout);
    assert.equal(failOf(res).error.code, expected, name + ': ' + res.stderr);
    assert.equal(fs.existsSync(path.join(dir, 'sap-artifacts/cbo/BAD-' + name)), false, name + ' 不应写产物');
  }
  const tooMany = { schemaVersion: 1, meta: { id: 'BAD-TOO-MANY', synthetic: true }, objects: Array.from({ length: 2001 }, (_, i) => ({ name: 'ZOBJ_' + i, type: 'table', package: 'ZMM', description: '合成对象' })) };
  res = run(INV, ['--snapshot', writeJson(path.join(dir, 'inputs/too-many.json'), tooMany)], dir);
  assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'INVENTORY_TOO_LARGE');
  assert.equal(fs.existsSync(path.join(dir, 'sap-artifacts/cbo/BAD-TOO-MANY')), false);

  res = run(INV, [], dir); assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'SNAPSHOT_REQUIRED');
  res = run(INV, ['--snapshot', 'inputs/nope.json'], dir); assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'SNAPSHOT_NOT_FOUND');
  res = run(INV, ['--snapshot', badFile, '--bogus', 'x'], dir); assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'INVALID_ARGUMENTS');
  res = run(INV, ['--snapshot', badFile, '--id', '../escape'], dir); assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'INVALID_ID');
  const broken = path.join(dir, 'inputs/broken.json'); fs.writeFileSync(broken, '{ broken');
  res = run(INV, ['--snapshot', broken], dir); assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'INVALID_SNAPSHOT_JSON');
  res = run(INV, ['--snapshot', writeJson(path.join(dir, 'inputs/array.json'), [1, 2])], dir); assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'INVALID_SNAPSHOT');
  res = run(INV, ['--snapshot', writeJson(path.join(dir, 'inputs/v2.json'), { schemaVersion: 2, meta: { id: 'V2-01', synthetic: true }, objects: [] })], dir); assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'UNSUPPORTED_SNAPSHOT_VERSION');
  const noSynthetic = structuredClone(base); noSynthetic.meta.id = 'BAD-NO-SYNTH'; delete noSynthetic.meta.synthetic;
  res = run(INV, ['--snapshot', writeJson(path.join(dir, 'inputs/no-synth.json'), noSynthetic)], dir); assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'INVALID_SNAPSHOT_META');
  const badMeta = structuredClone(base); badMeta.meta.id = '../escape';
  res = run(INV, ['--snapshot', writeJson(path.join(dir, 'inputs/bad-meta.json'), badMeta)], dir); assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'INVALID_SNAPSHOT_META');

  assert.equal(fs.existsSync(path.join(dir, 'sap-artifacts/cbo')), false, '全部非法输入均不应写出产物');
  assert.deepEqual(listRuns(dir), runsBefore, '非法输入不应创建 run 目录');
  assert.equal(hashFile(badFile), baseHash, '原始快照文件不应被修改');
});

test('cbo-relation-map CLI：三格式报告、内联 SVG、证据、合成声明、输入不变与 XSS 转义', (t) => {
  const dir = initProject(t);
  const graph = graphBase();
  const file = writeJson(path.join(dir, 'inputs/graph.json'), graph);
  const before = hashFile(file);
  const sha = before;
  const res = run(REL, ['--snapshot', 'inputs/graph.json'], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.ok, true);
  assert.equal(out.skill, 'cbo-relation-map');
  assert.equal(out.reportId, 'GRAPH-01');
  assert.equal(out.title, 'CBO 客户业务对象关系图报告');
  assert.equal(out.tone, 'neutral');
  assert.equal(out.snapshotSynthetic, true);
  assert.deepEqual(out.counts, GRAPH_COUNTS);
  assert.deepEqual(out.resultSummary.counts, GRAPH_COUNTS);
  assert.equal(out.topHubs.length, 10);
  assert.equal(out.topHubs[0].name, 'ZMMT_PO_HDR');
  assert.equal(out.topHubs[0].businessDegree, 4);
  assert.equal(out.topHubs[0].totalDegree, 5);
  assert.equal(out.topHubs[0].directDependents, 4);
  assert.equal(out.topHubs[0].transitiveDependents, 4);
  assert.equal(out.topHubs[0].level, 'high');
  assert.equal(out.topHubs[1].name, 'ZMMR_PO_TRACK');
  assert.equal(out.topHubs.some((h) => h.name === 'ZMM_DE_PO_TYPE' || h.name === 'ZMM_DOM_PO_TYPE'), false);
  assert.equal(out.graphPath, out.htmlPath);
  assert.equal(out.htmlPath, 'sap-artifacts/cbo/GRAPH-01/GRAPH-01-cbo-relation-map-zh-CN.html');
  assert.equal(out.markdownPath, 'sap-artifacts/cbo/GRAPH-01/GRAPH-01-cbo-relation-map-zh-CN.md');
  assert.equal(out.jsonPath, 'sap-artifacts/cbo/GRAPH-01/GRAPH-01-cbo-relation-map-zh-CN.json');
  assert.deepEqual(out.warnings, []);
  for (const p of [out.htmlPath, out.markdownPath, out.jsonPath]) assert.ok(fs.existsSync(path.join(dir, p)), p);

  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  const md = fs.readFileSync(path.join(dir, out.markdownPath), 'utf8');
  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.match(html, /<html lang="zh-CN">/);
  assert.match(html, /合成样例数据，仅用于功能验证/);
  assert.ok(html.includes('CBO 客户业务对象关系图报告'));
  assert.ok(html.includes('sap-agent-pack v0.6.0'));
  assert.ok(html.includes(sha.slice(0, 16)));
  assert.ok(html.includes('<svg') && html.includes('</svg>'));
  assert.ok(html.includes('viewBox="0 0 1280 860"'));
  assert.ok(html.includes('class="cbo-svg"'));
  const svg = (html.match(/<svg[\s\S]*?<\/svg>/) || [''])[0];
  assert.ok(svg.length > 1000, '内联 SVG 应包含实际图形内容');
  assert.equal((html.match(/class="node"/g) || []).length, 14, '应绘制 14 个节点');
  assert.equal((html.match(/class="edge stated"/g) || []).length, 14, '应绘制 14 条 stated 边');
  assert.equal((html.match(/class="edge inferred"/g) || []).length, 2, '应绘制 2 条 inferred 边');
  assert.equal((svg.match(/stroke-dasharray="7 5"/g) || []).length, 2, '推断边应为虚线');
  assert.ok(svg.includes('<marker id="cbo-arrow-'));
  assert.ok(svg.includes('marker-end="url(#cbo-arrow-'));
  for (const type of ['table', 'program', 'view', 'function-module', 'class', 'structure', 'data-element', 'domain']) {
    assert.ok(svg.includes('fill="' + TYPE_COLORS[type] + '"'), '节点应按类型着色: ' + type);
  }
  assert.ok(html.includes('业务关系 hub（排除 typing）'));
  assert.ok(html.includes('DDIC typing hub（单列）'));
  assert.ok(html.includes('全部关系边'));
  assert.ok(html.includes('可读邻接列表'));
  assert.ok(html.includes('ZMMR_PO_BATCH'));
  assert.ok(html.includes('program-write'));
  assert.ok(html.includes('&lt;script&gt;alert(&quot;graph-xss&quot;)&lt;/script&gt;'));
  assert.ok(!html.includes('<script>alert("graph-xss")</script>'));
  assert.doesNotMatch(html, /<script/i);
  assert.doesNotMatch(html, /MISSING_I18N|undefined|\{[a-zA-Z]+\}/);
  assert.match(md, /^# CBO 客户业务对象关系图报告/);
  assert.ok(md.includes('- 报告 ID: GRAPH-01'));
  assert.ok(md.includes('合成样例数据，仅用于功能验证'));
  assert.ok(md.includes('## 关系图说明'));
  assert.ok(md.includes('## 全部关系边'));
  assert.ok(md.includes('## 可读邻接列表'));
  assert.ok(md.includes('ZMMT_PO_HDR'));
  assert.ok(!md.includes('<svg'));
  assert.doesNotMatch(md, /MISSING_I18N|undefined|\{[a-zA-Z]+\}/);

  assert.equal(report.kind, 'cbo-relation-map');
  assert.equal(report.id, 'GRAPH-01');
  assert.equal(report.snapshot.id, 'GRAPH-01');
  assert.equal(report.snapshot.sha256, sha);
  assert.equal(report.snapshot.synthetic, true);
  assert.deepEqual(report.graph.counts, GRAPH_COUNTS);
  assert.equal(report.graph.nodes.length, 14);
  assert.equal(report.graph.edges.length, 16);
  assert.equal(report.graph.components.length, 3);
  assert.deepEqual(report.graph.isolatedNodes.map((x) => x.name), ['ZMMT_PO_ORPHAN']);
  assert.equal(report.graph.topHubs.some((h) => h.name === 'ZMM_DE_PO_TYPE'), false);
  assert.equal(report.graph.typingHubs[0].name, 'ZMM_DE_PO_TYPE');
  assert.equal(report.graph.typingHubs[0].typingDegree, 4);
  assert.equal(report.graph.typingHubs[0].businessDegree, 0);
  assert.deepEqual(report.graph.display.mode, 'full');
  assert.equal(report.graph.display.truncated, false);
  assert.equal(report.graph.nodes.find((n) => n.name === 'ZMMT_PO_HDR').impact.transitiveDependents, 4);
  assert.equal(report.graph.adjacency.length, 14);
  assert.deepEqual(report.resultSummary.byProvenance, { stated: 14, inferred: 2 });
  assert.equal(report.sections.find((s) => s.id === 'edges').rows.length, 16);
  assert.equal(report.sections.find((s) => s.id === 'adjacency').items.length, 13);
  assert.equal(report.sections.find((s) => s.id === 'hubs').rows.length, 10);
  assert.equal(report.sections.find((s) => s.id === 'typingHubs').rows.length, 5);
  assert.equal(report.sections.find((s) => s.id === 'components').rows.length, 3);
  assert.equal(report.sections.find((s) => s.id === 'isolated').rows.length, 1);
  assert.equal(report.sections.find((s) => s.id === 'mdGraphNote').mdOnly, true);
  assert.deepEqual(report.warnings, []);
  assert.equal(hashFile(file), before, '输入快照不得被修改');

  const runJson = JSON.parse(fs.readFileSync(path.join(dir, '.sap-workbench/runs', out.runId, 'run.json'), 'utf8'));
  assert.equal(runJson.skill, 'cbo-relation-map');
  assert.equal(runJson.status, 'completed');
  assert.equal(runJson.inputs.snapshotId, 'GRAPH-01');
  assert.equal(runJson.inputs.snapshotSha256, sha);
  assert.equal(runJson.inputs.snapshotSynthetic, true);
  assert.equal(runJson.inputs.reportId, 'GRAPH-01');
  assert.equal(runJson.outputs.length, 3);
  assert.deepEqual(runJson.outputs.map((o) => o.type).sort(), ['cbo-relation-map-report-html', 'cbo-relation-map-report-json', 'cbo-relation-map-report-markdown']);
  assert.deepEqual(runJson.warnings, []);
  const evidenceText = fs.readFileSync(path.join(dir, '.sap-workbench/runs', out.runId, 'evidence.jsonl'), 'utf8');
  const events = evidenceText.trim().split('\n').map((line) => JSON.parse(line));
  for (const type of ['snapshot-read', 'relation-graph-analyzed', 'relation-graph-svg-rendered', 'cbo-report-rendered']) assert.ok(events.some((e) => e.type === type), '缺少证据事件 ' + type);
  assert.equal(events.find((e) => e.type === 'snapshot-read').detail.sha256, sha);
  const svgEvent = events.find((e) => e.type === 'relation-graph-svg-rendered').detail;
  assert.equal(svgEvent.mode, 'full'); assert.equal(svgEvent.nodeCount, 14); assert.equal(svgEvent.edgeCount, 16);
});

test('cbo-relation-map：非合成快照无合成声明，--id 与 --root 解析', (t) => {
  const dir = initProject(t);
  const graph = graphBase();
  graph.meta.id = 'GRAPH-PLAIN'; graph.meta.synthetic = false; graph.meta.source = '用户手工整理的非合成关系导出';
  const file = writeJson(path.join(dir, 'inputs/plain.json'), graph);
  const before = hashFile(file);
  const res = run(REL, ['--root', dir, '--snapshot', 'inputs/plain.json', '--id', 'CUSTOM-GRAPH-1'], os.tmpdir());
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.ok, true);
  assert.equal(out.reportId, 'CUSTOM-GRAPH-1');
  assert.equal(out.snapshotSynthetic, false);
  assert.equal(out.graphPath, 'sap-artifacts/cbo/CUSTOM-GRAPH-1/CUSTOM-GRAPH-1-cbo-relation-map-zh-CN.html');
  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  assert.ok(!html.includes('合成样例数据，仅用于功能验证'), '非合成快照不应显示合成样例声明');
  assert.ok(html.includes('<svg'));
  assert.doesNotMatch(html, /MISSING_I18N|undefined|\{[a-zA-Z]+\}/);
  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.id, 'CUSTOM-GRAPH-1');
  assert.equal(report.snapshot.id, 'GRAPH-PLAIN');
  assert.equal(report.snapshot.synthetic, false);
  assert.equal(hashFile(file), before);
  const runJson = JSON.parse(fs.readFileSync(path.join(dir, '.sap-workbench/runs', out.runId, 'run.json'), 'utf8'));
  assert.equal(runJson.inputs.reportId, 'CUSTOM-GRAPH-1');
  assert.equal(runJson.inputs.snapshotId, 'GRAPH-PLAIN');
  assert.equal(runJson.inputs.snapshotSynthetic, false);
});

test('cbo-relation-map：超过 30 节点仅绘制 top hub 子图，报告仍保留全部边', (t) => {
  const dir = initProject(t);
  const tables = Array.from({ length: 34 }, (_, i) => ({ name: 'Z_TAB_' + String(i + 1).padStart(2, '0'), type: 'table', package: 'ZTEST', description: '合成表 ' + (i + 1) }));
  const nodes = [{ name: 'Z_HUB_PROG', type: 'program', package: 'ZTEST', description: '合成 hub 程序' }, ...tables];
  const edges = tables.map((tb) => ({ from: 'Z_HUB_PROG', to: tb.name, kind: 'program-read', provenance: 'stated' }));
  const graph = { schemaVersion: 1, meta: { id: 'BIG-01', synthetic: true, capturedAt: '2026-12-20T10:00:00+08:00', source: '合成样例：35 节点关系图' }, nodes, edges };
  const file = writeJson(path.join(dir, 'inputs/big.json'), graph);
  const before = hashFile(file);
  const res = run(REL, ['--snapshot', 'inputs/big.json'], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.ok, true);
  assert.deepEqual(out.warnings, ['GRAPH_TRUNCATED']);
  assert.equal(out.counts.nodes, 35);
  assert.equal(out.counts.edges, 34);
  assert.equal(out.counts.displayedNodes, 30);
  assert.equal(out.counts.displayedEdges, 29);
  assert.equal(out.resultSummary.display.mode, 'top-hubs');
  assert.equal(out.resultSummary.display.truncated, true);
  assert.equal(out.resultSummary.display.limit, 30);
  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal((html.match(/class="node"/g) || []).length, 30, '截断图只绘制 30 个节点');
  assert.equal((html.match(/class="edge stated"/g) || []).length, 29, '截断图只绘制 29 条可见边');
  const svg = (html.match(/<svg[\s\S]*?<\/svg>/) || [''])[0];
  assert.ok(svg.includes('Z_TAB_29'));
  assert.ok(!svg.includes('Z_TAB_30'), '未进入 top-30 hub 子图的节点不应出现在 SVG 中');
  assert.ok(!svg.includes('Z_TAB_34'));
  assert.ok(html.includes('前 30 / 35 个 hub 子图'));
  assert.ok(html.includes('29 / 34 条边'));
  assert.ok(html.includes('Z_TAB_34'), '完整边表仍应列出未绘制节点的边');
  assert.equal(report.graph.nodes.length, 35);
  assert.equal(report.graph.edges.length, 34);
  assert.equal(report.graph.display.nodeNames.length, 30);
  assert.ok(report.graph.display.nodeNames.includes('Z_HUB_PROG'));
  assert.deepEqual(report.graph.isolatedNodes.map((x) => x.name), [], '全部节点都通过 hub 连通，没有孤立点');
  assert.equal(report.sections.find((s) => s.id === 'edges').rows.length, 34, '边表必须列出全部 34 条边');
  assert.equal(report.sections.find((s) => s.id === 'adjacency').items.length, 35, '邻接表应覆盖全部带边节点（hub + 34 表）');
  assert.equal(report.sections.find((s) => s.id === 'isolated').rows.length, 0);
  assert.doesNotMatch(html, /MISSING_I18N|undefined|\{[a-zA-Z]+\}/);
  const runJson = JSON.parse(fs.readFileSync(path.join(dir, '.sap-workbench/runs', out.runId, 'run.json'), 'utf8'));
  assert.deepEqual(runJson.warnings, ['GRAPH_TRUNCATED']);
  assert.equal(runJson.inputs.snapshotSha256, before);
  assert.equal(hashFile(file), before);
});

test('cbo-relation-map：非法输入错误码与数量上限，且不写产物', (t) => {
  const empty = tempDir(t);
  let res = run(REL, ['--snapshot', 'x.json'], empty);
  assert.equal(res.status, 1);
  assert.equal(failOf(res).error.code, 'NOT_INITIALIZED');
  assert.equal(fs.existsSync(path.join(empty, 'sap-artifacts')), false);

  const dir = initProject(t);
  const runsBefore = listRuns(dir);
  const base = graphBase();
  const badFile = writeJson(path.join(dir, 'inputs/base.json'), base);
  const baseHash = hashFile(badFile);

  const cases = [
    ['noNodes', (s) => { s.nodes = []; }, 'NO_NODES'],
    ['duplicateNode', (s) => { s.nodes[1].name = 'zmmr_po_track'; }, 'DUPLICATE_NODE'],
    ['badNodeType', (s) => { s.nodes[0].type = 'banana'; }, 'INVALID_OBJECT_TYPE'],
    ['badNodePackage', (s) => { s.nodes[0].package = ''; }, 'INVALID_NODE'],
    ['noNodeDescription', (s) => { delete s.nodes[0].description; }, 'INVALID_NODE'],
    ['badNodeModule', (s) => { s.nodes[0].module = '<x>'; }, 'INVALID_NODE'],
    ['danglingFrom', (s) => { s.edges[0].from = 'NOPE'; }, 'DANGLING_EDGE'],
    ['danglingTo', (s) => { s.edges[0].to = 'NOPE'; }, 'DANGLING_EDGE'],
    ['selfLoop', (s) => { s.edges.push({ from: 'ZMMT_PO_HDR', to: 'ZMMT_PO_HDR', kind: 'uses', provenance: 'stated' }); }, 'SELF_LOOP'],
    ['duplicateEdge', (s) => { s.edges.push({ ...s.edges[0], provenance: 'inferred' }); }, 'DUPLICATE_EDGE'],
    ['badKind', (s) => { s.edges[0].kind = 'magic'; }, 'INVALID_EDGE_KIND'],
    ['missingProvenance', (s) => { delete s.edges[0].provenance; }, 'INVALID_PROVENANCE'],
    ['badProvenance', (s) => { s.edges[0].provenance = 'guessed'; }, 'INVALID_PROVENANCE'],
    ['badEdgeShape', (s) => { s.edges.push({ from: 'ZMMT_PO_HDR' }); }, 'INVALID_EDGE']
  ];
  for (const [name, mutate, expected] of cases) {
    const s = structuredClone(base); s.meta.id = 'BAD-' + name; mutate(s);
    const file = writeJson(path.join(dir, 'inputs/bad-' + name + '.json'), s);
    res = run(REL, ['--snapshot', file], dir);
    assert.equal(res.status, 1, name + ' 应失败: ' + res.stdout);
    assert.equal(failOf(res).error.code, expected, name + ': ' + res.stderr);
    assert.equal(fs.existsSync(path.join(dir, 'sap-artifacts/cbo/BAD-' + name)), false, name + ' 不应写产物');
  }

  const tooManyNodes = { schemaVersion: 1, meta: { id: 'BAD-TOO-MANY-NODES', synthetic: true }, nodes: Array.from({ length: 61 }, (_, i) => ({ name: 'Z_NODE_' + i, type: 'table', package: 'Z', description: '合成节点' })) };
  res = run(REL, ['--snapshot', writeJson(path.join(dir, 'inputs/too-many-nodes.json'), tooManyNodes)], dir);
  assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'GRAPH_TOO_LARGE');
  assert.equal(fs.existsSync(path.join(dir, 'sap-artifacts/cbo/BAD-TOO-MANY-NODES')), false);
  const edgeNodes = Array.from({ length: 20 }, (_, i) => ({ name: 'Z_E_' + i, type: 'table', package: 'Z', description: '合成节点' }));
  const edgeList = [];
  for (let ti = 1; ti < edgeNodes.length && edgeList.length < 121; ti++) {
    for (const kind of RELATION_KINDS) {
      if (edgeList.length >= 121) break;
      edgeList.push({ from: edgeNodes[0].name, to: edgeNodes[ti].name, kind, provenance: 'stated' });
    }
  }
  assert.equal(edgeList.length, 121);
  const tooManyEdges = { schemaVersion: 1, meta: { id: 'BAD-TOO-MANY-EDGES', synthetic: true }, nodes: edgeNodes, edges: edgeList };
  res = run(REL, ['--snapshot', writeJson(path.join(dir, 'inputs/too-many-edges.json'), tooManyEdges)], dir);
  assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'GRAPH_TOO_LARGE');
  assert.equal(fs.existsSync(path.join(dir, 'sap-artifacts/cbo/BAD-TOO-MANY-EDGES')), false);

  res = run(REL, [], dir); assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'SNAPSHOT_REQUIRED');
  res = run(REL, ['--snapshot', 'inputs/nope.json'], dir); assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'SNAPSHOT_NOT_FOUND');
  res = run(REL, ['--snapshot', badFile, '--bogus', 'x'], dir); assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'INVALID_ARGUMENTS');
  res = run(REL, ['--snapshot', badFile, '--id', '../escape'], dir); assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'INVALID_ID');
  const broken = path.join(dir, 'inputs/broken.json'); fs.writeFileSync(broken, '{ broken');
  res = run(REL, ['--snapshot', broken], dir); assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'INVALID_SNAPSHOT_JSON');
  res = run(REL, ['--snapshot', writeJson(path.join(dir, 'inputs/array.json'), [1, 2])], dir); assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'INVALID_SNAPSHOT');
  res = run(REL, ['--snapshot', writeJson(path.join(dir, 'inputs/v2.json'), { schemaVersion: 2, meta: { id: 'V2-01', synthetic: true }, nodes: [] })], dir); assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'UNSUPPORTED_SNAPSHOT_VERSION');
  const noSynthetic = structuredClone(base); noSynthetic.meta.id = 'BAD-NO-SYNTH'; delete noSynthetic.meta.synthetic;
  res = run(REL, ['--snapshot', writeJson(path.join(dir, 'inputs/no-synth.json'), noSynthetic)], dir); assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'INVALID_SNAPSHOT_META');
  const badMeta = structuredClone(base); badMeta.meta.id = '../escape';
  res = run(REL, ['--snapshot', writeJson(path.join(dir, 'inputs/bad-meta.json'), badMeta)], dir); assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'INVALID_SNAPSHOT_META');

  assert.equal(fs.existsSync(path.join(dir, 'sap-artifacts/cbo')), false, '全部非法输入均不应写出产物');
  assert.deepEqual(listRuns(dir), runsBefore, '非法输入不应创建 run 目录');
  assert.equal(hashFile(badFile), baseHash, '原始快照文件不应被修改');
});
