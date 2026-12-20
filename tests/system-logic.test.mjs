import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { normalizeSystemScan, analyzeSystem, NODE_TYPES, EDGE_KINDS, ENTRY_KINDS, SYSTEM_LOGIC_VERSION, SYSTEM_LOGIC_LIMITS } from '../.agents/sap/toolkit/lib/system-logic-model.mjs';
import { buildSystemLogic, SYSTEM_LOGIC_OUTPUTS } from '../.agents/sap/toolkit/lib/system-logic.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(ROOT, '.agents/skills/system-logic/scripts/system-logic.mjs');
const SETUP = path.join(ROOT, '.agents/skills/sap-setup/scripts/sap-setup.mjs');

function richSnapshot() {
  return {
    schemaVersion: 1,
    meta: { id: 'SL-RICH-01', synthetic: true, source: 'unit-test: full system evidence graph', title: '全系统逻辑单测', system: 'S4H TEST', version: 'test-1', description: '测试用全系统证据图' },
    scope: { description: '单位测试范围', includedTypes: ['CLAS', 'PROG', 'TABL'], excluded: ['runtime'] },
    sources: [{ id: 'src1', title: '单元证据导出', kind: 'unit', path: 'unit/export.json', summary: '测试来源', status: 'provided' }],
    nodes: [
      { id: 'P', name: 'ZP', type: 'PROG', package: 'ZA', description: '入口程序' },
      { id: 'C', name: 'ZCL_A', type: 'CLAS', package: 'ZB' },
      { id: 'S', name: 'ZCL_S', type: 'CLAS', package: 'ZA' },
      { id: 'I', name: 'ZI', type: 'INTF', package: 'ZB' },
      { id: 'T', name: 'ZTT', type: 'TABL', package: 'ZC' },
      { id: 'T2', name: 'ZT2', type: 'TABL', package: 'ZC' },
      { id: 'D', name: 'ZSTD_D', type: 'CLAS', package: 'SAPSTD', origin: 'standard' },
      { id: 'X', name: 'ZOLD', type: 'OTHER', package: 'ZD', tadirType: 'SUSH' },
    ],
    edges: [
      { from: 'P', to: 'C', kind: 'calls', evidence: 'unit e1' },
      { from: 'C', to: 'S', kind: 'calls', evidence: 'unit e2' },
      { from: 'S', to: 'C', kind: 'calls', evidence: 'unit e3' },
      { from: 'C', to: 'I', kind: 'implements', evidence: 'unit e4' },
      { from: 'P', to: 'T', kind: 'writes', evidence: 'unit e5' },
      { from: 'C', to: 'T2', kind: 'reads', evidence: 'unit e6', occurrences: 2 },
      { from: 'S', to: 'T2', kind: 'accesses', evidence: 'unit e7' },
      { from: 'D', to: 'S', kind: 'uses', evidence: 'unit e8', confidence: 'indirect' },
      { from: 'D', to: 'T2', kind: 'writes', evidence: 'unit e9' },
    ],
    entries: [
      { id: 'ENTRY:P', name: 'TCODE:ZP', kind: 'transaction', node: 'P', description: '入口程序 P' },
      { id: 'ENTRY:S', name: 'TCODE:ZS', kind: 'transaction', node: 'S' },
    ],
  };
}

function minimalSnapshot() {
  return { schemaVersion: 1, meta: { id: 'SL-MIN-01', synthetic: false, source: 'unit minimal' }, nodes: [{ id: 'P', name: 'ZP', type: 'PROG', package: 'ZA' }], entries: [{ id: 'E1', name: 'TCODE:ZP', kind: 'transaction', node: 'P' }] };
}

function errCode(fn) { try { fn(); assert.fail('expected throw'); } catch (e) { return e.code || e.message; } }
function tempProject(t) { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'system-logic-test-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); fs.mkdirSync(path.join(dir, 'inputs'), { recursive: true }); fs.writeFileSync(path.join(dir, 'inputs/setup.json'), JSON.stringify({ projectCode: 'SL-TEST', projectName: '系统逻辑测试', modules: ['MM', 'FI'], businessCountries: ['CN'] })); const r = spawnSync(process.execPath, [SETUP, 'init', '--answers', 'inputs/setup.json'], { cwd: dir, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return dir; }
function runCli(dir, args) { return spawnSync(process.execPath, [CLI, ...args], { cwd: dir, encoding: 'utf8' }); }
function writeScan(dir, snapshot, name = 'system-scan.json') { const p = path.join(dir, 'inputs', name); fs.writeFileSync(p, JSON.stringify(snapshot, null, 2) + '\n'); return p; }
function sha256(buf) { return crypto.createHash('sha256').update(buf).digest('hex'); }

test('系统逻辑契约：版本、枚举、SKILL 与 skill.yaml 0.8.0、脚本包装', () => {
  assert.equal(SYSTEM_LOGIC_VERSION, '0.8.0');
  const skill = fs.readFileSync(path.join(ROOT, '.agents/skills/system-logic/SKILL.md'), 'utf8');
  const m = skill.match(/^---\n([\s\S]*?)\n---\n/); assert.ok(m);
  const fmLines = m[1].split('\n');
  assert.ok(fmLines.some((l) => l.startsWith('name: system-logic')));
  assert.ok(fmLines.some((l) => l.startsWith('description: ')));
  assert.ok(skill.includes('AGENT.md'));
  assert.ok(skill.split('\n').length <= 500);
  assert.ok(skill.includes('schemaVersion 1') && skill.includes('不连接 SAP') && skill.includes('静态引用'));
  assert.doesNotMatch(skill, /mcp__[a-z]/i);
  const yaml = fs.readFileSync(path.join(ROOT, '.agents/skills/system-logic/skill.yaml'), 'utf8');
  assert.match(yaml, /^name: system-logic$/m); assert.match(yaml, /^version: 0\.8\.0$/m);
  assert.match(yaml, /system-topology\.svg/); assert.match(yaml, /数据重力|entry-flow/);
  const wrapper = fs.readFileSync(CLI, 'utf8');
  assert.ok(wrapper.includes('runSystemLogicCli'));
  assert.ok(SYSTEM_LOGIC_OUTPUTS.length === 8);
  for (const t of ['PROG','CLAS','INTF','TABL','DDLS','SRVB','OTHER']) assert.ok(NODE_TYPES.includes(t));
  assert.ok(EDGE_KINDS.includes('accesses') && EDGE_KINDS.includes('calls'));
  assert.ok(ENTRY_KINDS.includes('transaction'));
  const check = spawnSync(process.execPath, ['--check', CLI], { encoding: 'utf8' }); assert.equal(check.status, 0, check.stderr);
});

test('系统逻辑算法：入口全链、共享核心、数据重力、包矩阵/循环、对象循环、分层与数据操作', () => {
  const m = normalizeSystemScan(richSnapshot(), { sha256: 'abc', rawBytes: 1 }); const a = analyzeSystem(m);
  assert.equal(a.counts.nodesTotal, 8); assert.equal(a.counts.customNodes, 7); assert.equal(a.counts.edgesTotal, 9);
  assert.equal(a.counts.dependencyEdges, 5); assert.equal(a.counts.dataEdges, 4); assert.equal(a.counts.crossPackageEdges, 6);
  assert.equal(a.counts.entriesTotal, 2); assert.equal(a.counts.resolvedEntries, 2); assert.equal(a.counts.tracedEntries, 2);
  assert.equal(a.counts.objectCycles, 1); assert.equal(a.counts.packageCycles, 1); assert.equal(a.counts.gapsTotal, 2); // 两条 info：孤立 + 可达不完整
  assert.equal(a.counts.warningGaps, 0); assert.equal(a.verdict.tone, 'green'); assert.equal(a.verdict.code, 'green');
  assert.ok(a.objectCycles.cycles[0].size === 2); assert.deepEqual(a.objectCycles.cycles[0].names, ['ZCL_A', 'ZCL_S']);
  assert.equal(a.packages.cycles.length, 1); assert.deepEqual(a.packages.cycles[0].packages, ['ZA', 'ZB']);
  assert.ok(a.packages.topPairs.some((p) => p.from === 'ZA' && p.to === 'ZB' && p.count === 2));
  // 分层：I/T/T2 汇为 L0；C/S 同一 SCC 为 L1；P 为 L2
  const lv = Object.fromEntries(a.layers.levels.map((l) => [l.level, l.count])); assert.deepEqual(lv, { 0: 3, 1: 2, 2: 1 });
  assert.equal(a.layers.assignedCustom, 6); assert.equal(a.layers.unassigned, 1);
  assert.equal(a.hubs.customByDegree[0].name, 'ZCL_A'); // 度数：C 5 / S 4 / P 3
  // 入口 P 的代表链（最长 3，强连通合并，优先数据收尾）：ZP → ZCL_A → ZT2
  const e1 = a.entryResults.find((e) => e.id === 'ENTRY:P');
  assert.equal(e1.status, 'traced'); assert.equal(e1.chainLength, 3); assert.deepEqual(e1.chain.map((s) => s.name), ['ZP', 'ZCL_A', 'ZT2']);
  assert.equal(e1.chain[1].cycle, true); assert.equal(e1.chain[2].via.kind, 'reads');
  assert.ok(e1.dataSinkCount === 2); assert.deepEqual(e1.dataSinks.map((d) => d.name), ['ZTT', 'ZT2']);
  assert.ok(e1.dataSinks.find((d) => d.name === 'ZT2').accessKinds.length === 2);
  // 共享核心：E1/E2 共同可达 C、S、I、T2（4 个）
  assert.equal(a.shared.totalNodes, 4); assert.deepEqual(a.shared.top.map((x) => x.name), ['ZCL_A', 'ZCL_S', 'ZT2', 'ZI']);
  assert.equal(a.shared.dataStores[0].name, 'ZT2');
  // 数据重力：ZT2 被 C/S/D 访问 3；ZTT 被 P 写 1
  assert.equal(a.data.stores[0].name, 'ZT2'); assert.equal(a.data.stores[0].operations, 3); assert.equal(a.data.stores[0].reads, 1); assert.equal(a.data.stores[0].accesses, 1);
  assert.equal(a.data.operations.reads, 1); assert.equal(a.data.operations.writes, 2); assert.equal(a.data.operations.accesses, 1);
  assert.deepEqual(a.data.writeTargets.map((x) => x.name), ['ZT2', 'ZTT']);
  assert.ok(a.hubs.unreachable.total === 1); // ZOLD 未被入口可达
  assert.ok(a.coverage.nodeIncident.covered === 7); // X 未覆盖
  assert.equal(a.coverage.entryReachCustom.covered, 6);
  assert.equal(a.coverage.dataModeKnown.covered, 3);
  assert.equal(a.coverage.dataModeKnown.total, 4);
  assert.equal(a.sources[0].id, 'src1');
});

test('系统逻辑规则缺口：无关系/无数据/未解析/无出边/其他与自环/纯 accesses', () => {
  const a = analyzeSystem(normalizeSystemScan(minimalSnapshot()));
  assert.equal(a.verdict.tone, 'red');
  const codes = new Set(a.gaps.map((g) => g.code));
  for (const c of ['NO_DEPENDENCY_EDGES', 'NO_DATA_EDGES', 'ENTRY_NO_OUTGOING']) assert.ok(codes.has(c), c);
  assert.ok(a.gaps.some((g) => g.code === 'NO_DEPENDENCY_EDGES' && g.origin === 'engine'));
  // 未解析、无出边、其他边、自环、accesses-only、孤立、输入 blocker
  const s = {
    schemaVersion: 1, meta: { id: 'SL-GAPS-01', synthetic: false, source: 'gaps' },
    nodes: [{ id: 'A', name: 'ZA', type: 'CLAS', package: 'ZA' }, { id: 'B', name: 'ZB', type: 'TABL', package: 'ZB' }, { id: 'C', name: 'ZC', type: 'CLAS', package: 'ZA', origin: 'external' }, { id: 'D', name: 'ZD', type: 'PROG', package: 'ZA' }],
    edges: [
      { from: 'A', to: 'A', kind: 'calls', evidence: 'self' },
      { from: 'A', to: 'B', kind: 'accesses', evidence: 'unknown rw' },
      { from: 'A', to: 'C', kind: 'other', evidence: 'not topology' },
    ],
    entries: [{ id: 'E1', name: 'E1', kind: 'job', node: 'A' }, { id: 'E2', name: 'E2', kind: 'service', unresolvedReason: 'no target' }, { id: 'E3', name: 'E3', kind: 'report', node: 'D' }],
    gaps: [{ code: 'INPUT_BLOCKER', message: 'input blocker from collector', severity: 'blocker' }],
  };
  const b = analyzeSystem(normalizeSystemScan(s));
  const bc = new Set(b.gaps.map((g) => g.code));
  for (const c of ['NO_DEPENDENCY_EDGES', 'UNRESOLVED_ENTRIES', 'SELF_REFERENCES', 'OTHER_RELATIONS_IGNORED', 'DATA_OPERATION_UNKNOWN', 'ISOLATED_OBJECTS', 'INPUT_BLOCKER']) assert.ok(bc.has(c), c);
  assert.equal(b.verdict.tone, 'red');
  assert.equal(b.entryResults.find((e) => e.id === 'E2').status, 'unresolved');
  assert.equal(b.entryResults.find((e) => e.id === 'E2').unresolvedReason, 'no target');
  assert.equal(b.entryResults.find((e) => e.id === 'E3').status, 'no-outgoing');
  assert.equal(b.entryResults.find((e) => e.id === 'E1').status, 'traced'); // 仅自环/other 之外还有 A→B accesses 有效边
  assert.equal(b.data.stores.length, 1); assert.equal(b.data.stores[0].name, 'ZB'); assert.equal(b.data.operations.accesses, 1); assert.equal(b.data.operations.reads + b.data.operations.writes, 0);
});

test('系统逻辑快照校验：必填/meta/枚举/重复/未知引用/入口/上限错误码', () => {
  const base = richSnapshot();
  const mutate = (fn) => { const s = structuredClone(base); fn(s); return s; };
  assert.equal(errCode(() => normalizeSystemScan(mutate((s) => { s.schemaVersion = 2; }))), 'UNSUPPORTED_SCHEMA_VERSION');
  assert.equal(errCode(() => normalizeSystemScan(mutate((s) => { delete s.meta.synthetic; }))), 'INVALID_SYNTHETIC');
  assert.equal(errCode(() => normalizeSystemScan(mutate((s) => { delete s.meta.source; }))), 'MISSING_META_SOURCE');
  assert.equal(errCode(() => normalizeSystemScan(mutate((s) => { s.meta.id = 'bad id'; }))), 'INVALID_META_ID');
  assert.equal(errCode(() => normalizeSystemScan(mutate((s) => { s.nodes = []; }))), 'MISSING_NODES');
  assert.equal(errCode(() => normalizeSystemScan(mutate((s) => { s.nodes[1].id = 'P'; }))), 'DUPLICATE_NODE');
  assert.equal(errCode(() => normalizeSystemScan(mutate((s) => { s.nodes[0].type = 'BOGUS'; }))), 'INVALID_NODE_TYPE');
  assert.equal(errCode(() => normalizeSystemScan(mutate((s) => { s.nodes[0].origin = 'bogus'; }))), 'INVALID_NODE_ORIGIN');
  assert.equal(errCode(() => normalizeSystemScan(mutate((s) => { s.nodes[0].name = 'Z\nP'; }))), 'INVALID_NODE_NAME');
  assert.equal(errCode(() => normalizeSystemScan(mutate((s) => { s.edges[0].to = 'NOPE'; }))), 'UNKNOWN_EDGE_NODE');
  assert.equal(errCode(() => normalizeSystemScan(mutate((s) => { s.edges[1].from = 'P'; s.edges[1].to = 'C'; s.edges[1].kind = 'calls'; }))), 'DUPLICATE_EDGE');
  assert.equal(errCode(() => normalizeSystemScan(mutate((s) => { s.edges[0].kind = 'depends'; }))), 'INVALID_EDGE_KIND');
  assert.equal(errCode(() => normalizeSystemScan(mutate((s) => { s.edges[0].evidence = ''; }))), 'MISSING_EDGE_EVIDENCE');
  assert.equal(errCode(() => normalizeSystemScan(mutate((s) => { s.edges[0].evidenceRef = 'missing'; }))), 'UNKNOWN_SOURCE_REF');
  assert.equal(errCode(() => normalizeSystemScan(mutate((s) => { s.edges[0].confidence = 'maybe'; }))), 'INVALID_CONFIDENCE');
  assert.equal(errCode(() => normalizeSystemScan(mutate((s) => { s.edges[0].occurrences = 0; }))), 'INVALID_OCCURRENCES');
  assert.equal(errCode(() => normalizeSystemScan(mutate((s) => { s.entries[0].node = 'NOPE'; }))), 'UNKNOWN_ENTRY_NODE');
  assert.equal(errCode(() => normalizeSystemScan(mutate((s) => { s.entries[0].unresolvedReason = 'both'; }))), 'INVALID_ENTRY');
  assert.equal(errCode(() => normalizeSystemScan(mutate((s) => { s.entries[0].kind = 'batch'; }))), 'INVALID_ENTRY_KIND');
  assert.equal(errCode(() => normalizeSystemScan(mutate((s) => { s.gaps = [{ code: 'bad code', message: 'x' }]; }))), 'INVALID_GAP_CODE');
  assert.equal(errCode(() => normalizeSystemScan(mutate((s) => { s.gaps = [{ code: 'XX', message: 'x', severity: 'fatal' }]; }))), 'INVALID_GAP_SEVERITY');
  assert.equal(errCode(() => normalizeSystemScan(mutate((s) => { s.sources[0].status = 'maybe'; }))), 'INVALID_SOURCE');
  const noNodeEntry = mutate((s) => { delete s.entries[0].node; s.entries[0].description = 'x'; });
  const m = normalizeSystemScan(noNodeEntry); assert.ok(m.entries[0].unresolvedReason.includes('未关联入口对象'));
  assert.ok(SYSTEM_LOGIC_LIMITS.nodes === 20000);
});

test('系统逻辑确定性：节点/边/入口/来源/缺口输入顺序不影响分析与产物', () => {
  const s1 = richSnapshot(); const s2 = structuredClone(s1); s2.nodes.reverse(); s2.edges.reverse(); s2.entries.reverse(); s2.sources.reverse(); s2.gaps = [{ code: 'Z_GAP', message: 'b' }, { code: 'A_GAP', message: 'a' }]; s1.gaps = [{ code: 'A_GAP', message: 'a' }, { code: 'Z_GAP', message: 'b' }];
  const a1 = analyzeSystem(normalizeSystemScan(s1, { sha256: 'h', rawBytes: 1 }));
  const a2 = analyzeSystem(normalizeSystemScan(s2, { sha256: 'h', rawBytes: 1 }));
  assert.deepEqual(a1, a2);
  const r1 = buildSystemLogic(s1, { sha256: 'h', rawBytes: 1, generatedAt: '2026-01-01T00:00:00.000Z' });
  const r2 = buildSystemLogic(s2, { sha256: 'h', rawBytes: 1, generatedAt: '2026-01-01T00:00:00.000Z' });
  assert.deepEqual(r1.files, r2.files);
  for (const f of r1.files) { const ext = f.path.split('.').pop(); if (ext === 'json') JSON.parse(f.content); if (ext === 'svg') { assert.ok(f.content.startsWith('<?xml') === false); assert.ok(f.content.startsWith('<svg')); assert.ok(f.content.includes('xmlns="http://www.w3.org/2000/svg"')); assert.ok(f.content.includes('viewBox=')); } }
  assert.equal(r1.files.length, 8);
});

test('系统逻辑长链/矩阵截断与图上限：代表链最多 12 步、矩阵标 truncatedPackages、层数截断标记', () => {
  const nodes = []; const edges = [];
  for (let i = 0; i < 15; i++) nodes.push({ id: 'P' + i, name: 'ZP' + String(i).padStart(2, '0'), type: 'PROG', package: i === 0 ? 'ZPKG00' : 'ZPKG' + String(i).padStart(2, '0') });
  for (let i = 0; i < 14; i++) edges.push({ from: 'P' + i, to: 'P' + (i + 1), kind: 'calls', evidence: 'chain e' });
  nodes.push({ id: 'T', name: 'ZT', type: 'TABL', package: 'ZPKG14' }); edges.push({ from: 'P14', to: 'T', kind: 'writes', evidence: 'data e' });
  const s = { schemaVersion: 1, meta: { id: 'SL-LONG-01', synthetic: true, source: 'long chain' }, nodes, edges, entries: [{ id: 'E0', name: 'TCODE:E0', kind: 'transaction', node: 'P0' }] };
  const r = buildSystemLogic(s, { generatedAt: '2026-01-01T00:00:00.000Z' }); const e = r.analysis.entryResults[0]; const j = JSON.parse(r.files.find((f) => f.path === 'system-logic.json').content);
  assert.equal(e.status, 'traced'); assert.equal(e.chain.length, SYSTEM_LOGIC_LIMITS.entryChainNodes); assert.equal(e.chainLength, 16); assert.equal(e.chainTruncated, true);
  assert.ok(r.analysis.gaps.some((g) => g.code === 'ENTRY_CHAIN_TRUNCATED'));
  assert.equal(j.packages.matrix.truncatedPackages, true); assert.ok(j.packages.matrix.packages.length <= SYSTEM_LOGIC_LIMITS.matrixPackages);
  assert.ok(r.files.find((f) => f.path === 'index.html').content.includes('展示截断'));
});

test('系统逻辑 XSS/注入转义：HTML/SVG/Markdown 不输出原始脚本/属性，顶层文本转义', () => {
  const s = richSnapshot();
  s.meta.title = '<script>alert("title")</script>';
  s.meta.source = '<img src=x onerror="alert(1)">';
  s.meta.description = '<b onmouseover="x">desc</b>';
  s.scope.description = '<svg onload=alert(2)>';
  s.nodes.push({ id: 'XSS', name: '<script>alert("node")</script>', type: 'PROG', package: 'ZA', description: '<img src=x>' });
  s.edges.push({ from: 'XSS', to: 'T', kind: 'uses', evidence: '<script>evidence()</script>' });
  s.entries.push({ id: 'ENTRY:XSS', name: '<img src=x onerror=1>', kind: 'program', node: 'XSS', description: '<script>entryDesc()</script>' });
  s.sources.push({ id: 'srcx', title: '<script>source()</script>', summary: '<img src=x onerror=2>', status: 'provided' });
  s.gaps = [{ code: 'XSS_GAP', message: '<script>gap()</script>', severity: 'warning' }];
  const r = buildSystemLogic(s, { generatedAt: '2026-01-01T00:00:00.000Z' });
  for (const f of r.files) {
    if (f.path.endsWith('.json')) continue; // JSON 保留原始字符串数据，不作为可执行渲染产物
    const c = f.content;
    assert.ok(!c.includes('<script>alert("title")</script>'), f.path);
    assert.ok(!c.includes('<script>alert("node")</script>'), f.path);
    assert.ok(!c.includes('<script>entryDesc()</script>'), f.path);
    assert.ok(!c.includes('<script>gap()</script>'), f.path);
    assert.ok(!c.includes('<img src=x onerror'), f.path);
    assert.ok(!c.includes('<svg onload=alert(2)>'));
  }
  const parsedJson = JSON.parse(r.files.find((f) => f.path === 'system-logic.json').content); assert.equal(parsedJson.snapshot.source, '<img src=x onerror="alert(1)">'); assert.equal(parsedJson.gaps.find((g) => g.code === 'XSS_GAP').message, '<script>gap()</script>');
  const html = r.files.find((f) => f.path === 'index.html').content; const md = r.files.find((f) => f.path === 'index.md').content; const svg = r.files.find((f) => f.path === 'diagrams/entry-flow.svg').content;
  assert.ok(html.includes('&lt;script&gt;alert(&quot;title&quot;)&lt;/script&gt;')); assert.ok(html.includes('&lt;img src=x onerror=&quot;alert(1)&quot;&gt;'));
  assert.ok(!/<script\b/i.test(html)); assert.ok(!/<[a-z][^>]*\son(?:error|load|mouseover)=/i.test(html)); assert.ok(!/\shref="https?:| src="https?:/i.test(html));
  assert.ok(md.includes('&lt;script&gt;alert("title")&lt;/script&gt;')); assert.ok(md.includes('&lt;img src=x onerror="alert(1)"&gt;')); assert.ok(!/<script>alert\(/i.test(md));
  assert.ok(svg.includes('&lt;script&gt;') || svg.includes('entry-flow'));
  assert.ok(!/<script\b/i.test(r.files.filter((f) => f.path.endsWith('.svg')).map((f) => f.content).join('\n')));
});

test('system-logic CLI：8 文件、运行证据、输入只读/哈希、失败不写入', (t) => {
  const dir = tempProject(t); const snap = writeScan(dir, richSnapshot()); const before = fs.readFileSync(snap);
  const r = runCli(dir, ['--snapshot', 'inputs/system-scan.json']);
  assert.equal(r.status, 0, r.stderr); const out = JSON.parse(r.stdout);
  assert.equal(out.ok, true); assert.equal(out.skill, 'system-logic'); assert.equal(out.version, '0.8.0'); assert.equal(out.reportId, 'SL-RICH-01'); assert.equal(out.snapshotSynthetic, true); assert.equal(out.outputCount, 8); assert.equal(out.outputs.length, 8);
  assert.equal(out.verdict.code, 'green'); assert.equal(out.tone, 'green'); assert.equal(out.snapshotHash, sha256(before)); assert.ok(out.runId.endsWith('-system-logic'));
  const outDir = path.join(dir, 'sap-artifacts/logic/SL-RICH-01');
  for (const f of SYSTEM_LOGIC_OUTPUTS) assert.ok(fs.existsSync(path.join(outDir, f)), f);
  assert.deepEqual(fs.readFileSync(snap), before);
  const manifest = JSON.parse(fs.readFileSync(path.join(outDir, 'manifest.json'), 'utf8'));
  assert.equal(manifest.kind, 'system-logic-manifest'); assert.equal(manifest.version, '0.8.0'); assert.equal(manifest.reportId, 'SL-RICH-01'); assert.equal(manifest.files.length, 7); assert.ok(manifest.files.some((f) => f.path === 'index.html' && f.sha256 === sha256(fs.readFileSync(path.join(outDir, 'index.html')))));
  assert.deepEqual(manifest.diagrams.map((d) => d.key).sort(), ['data', 'entry', 'layers', 'topology']);
  const j = JSON.parse(fs.readFileSync(path.join(outDir, 'system-logic.json'), 'utf8')); assert.equal(j.reportId, 'SL-RICH-01'); assert.equal(j.graph.nodes.length, 8); assert.equal(j.entryResults.length, 2); assert.equal(j.packages.cycles.length, 1);
  const html = fs.readFileSync(path.join(outDir, 'index.html'), 'utf8');
  assert.ok(html.startsWith('<!DOCTYPE html>')); assert.ok(!/<script\b/i.test(html)); assert.ok(!/https?:\/\/(?!www\.w3\.org\/2000\/svg)/.test(html)); assert.ok(html.includes('合成样例'));
  assert.ok(html.includes('覆盖指标') && html.includes('跨包依赖') && html.includes('数据重力') && html.includes('代表链'));
  const md = fs.readFileSync(path.join(outDir, 'index.md'), 'utf8'); assert.ok(md.startsWith('# ')); assert.ok(md.includes('合成样例')); assert.ok(md.includes('diagrams/system-topology.svg'));
  // run 证据
  const runs = fs.readdirSync(path.join(dir, '.sap-workbench/runs')); const logicRuns = runs.filter((x) => x.endsWith('-system-logic')); assert.equal(logicRuns.length, 1);
  const run = JSON.parse(fs.readFileSync(path.join(dir, '.sap-workbench/runs', logicRuns[0], 'run.json'), 'utf8')); assert.equal(run.status, 'completed'); assert.equal(run.skill, 'system-logic'); assert.equal(run.outputs.length, 8);
  const ev = fs.readFileSync(path.join(dir, '.sap-workbench/runs', logicRuns[0], 'evidence.jsonl'), 'utf8').trim().split('\n').map((x) => JSON.parse(x));
  assert.ok(ev.some((e) => e.type === 'snapshot-read' && e.status === 'observed')); assert.ok(ev.some((e) => e.type === 'system-logic-analyzed' && e.status === 'inferred')); assert.ok(ev.some((e) => e.type === 'system-logic-rendered')); assert.ok(ev.some((e) => e.type === 'run-finished'));
  // --id + 根目录参数
  const r2 = runCli(dir, ['--snapshot', 'inputs/system-scan.json', '--id', 'SL-CUSTOM-02']); assert.equal(r2.status, 0, r2.stderr); assert.equal(JSON.parse(r2.stdout).reportId, 'SL-CUSTOM-02'); assert.ok(fs.existsSync(path.join(dir, 'sap-artifacts/logic/SL-CUSTOM-02/index.html')));
  // 非法快照：不写产物、不建 run
  const badSnap = writeScan(dir, { ...richSnapshot(), nodes: [] }, 'bad.json'); const runsBefore = fs.readdirSync(path.join(dir, '.sap-workbench/runs')).length;
  const bad = runCli(dir, ['--snapshot', 'inputs/bad.json']); assert.equal(bad.status, 1); const be = JSON.parse(bad.stderr); assert.equal(be.ok, false); assert.equal(be.error.code, 'MISSING_NODES'); assert.equal(fs.readdirSync(path.join(dir, '.sap-workbench/runs')).length, runsBefore);
  const bad2 = runCli(dir, ['--snapshot', 'inputs/does-not-exist.json']); assert.equal(bad2.status, 1); assert.equal(JSON.parse(bad2.stderr).error.code, 'SNAPSHOT_NOT_FOUND');
  const bad3 = runCli(dir, []); assert.equal(bad3.status, 1); assert.equal(JSON.parse(bad3.stderr).error.code, 'SNAPSHOT_REQUIRED');
  assert.ok(!fs.existsSync(path.join(dir, 'sap-artifacts/logic/SL-BAD')));
});

test('system-logic 不可变：输入快照对象在分析与渲染后不被修改', () => {
  const s = richSnapshot(); const before = JSON.stringify(s);
  buildSystemLogic(s, { generatedAt: '2026-01-01T00:00:00.000Z' });
  assert.equal(JSON.stringify(s), before);
});
