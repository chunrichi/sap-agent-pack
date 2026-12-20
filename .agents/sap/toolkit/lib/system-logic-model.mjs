// system-logic-model.mjs — v0.8.0 全系统证据图校验、规范化与确定性逻辑反演。
// 证据优先：只处理显式快照中的节点/关系/入口；缺失或推断都在覆盖指标与 gap 中披露，不自动连接 SAP。
import { CliError } from './report-cli.mjs';

export const SYSTEM_LOGIC_VERSION = '0.8.0';
export const SKILL_NAME = 'system-logic';
export const SYSTEM_LOGIC_SCHEMA_VERSION = 1;
export const SYSTEM_LOGIC_SNAPSHOT_MAX_BYTES = 64 * 1024 * 1024;
export const SYSTEM_LOGIC_LIMITS = Object.freeze({
  nodes: 20000, edges: 120000, entries: 3000, sources: 1000, inputGaps: 500,
  matrixPackages: 12, topPackages: 12, topPairs: 20, topHubs: 12, topDataStores: 15,
  topShared: 15, topCycles: 30, cycleMembersShown: 12, entryChainNodes: 12, entryDataSinks: 12,
  topSources: 12, unreachableSample: 10, isolatedSample: 12, layersShown: 30,
});
export const SAFE_REPORT_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$/;
export const NODE_TYPES = Object.freeze(['PROG','CLAS','INTF','FUGR','FUNC','TABL','STRU','VIEW','DDLS','SRVB','SRVD','BDEF','ENHO','TRAN','MSAG','TTYP','DTEL','DOMA','SXCI','DEVC','OTHER']);
export const NODE_TYPE_LABELS = Object.freeze({
  PROG:'程序', CLAS:'类', INTF:'接口', FUGR:'函数组', FUNC:'函数模块', TABL:'数据库表', STRU:'结构', VIEW:'视图', DDLS:'CDS 视图',
  SRVB:'服务绑定', SRVD:'服务定义', BDEF:'行为定义', ENHO:'增强实现', TRAN:'事务码对象', MSAG:'消息类', TTYP:'表类型', DTEL:'数据元素',
  DOMA:'域', SXCI:'增强/代理对象', DEVC:'开发包对象', OTHER:'其他对象',
});
export const NODE_ORIGINS = Object.freeze(['custom','standard','external','unknown']);
export const ORIGIN_LABELS = Object.freeze({ custom:'自定义范围', standard:'标准/外部系统对象', external:'外部/占位', unknown:'来源未知' });
export const EDGE_KINDS = Object.freeze(['calls','uses','reads','writes','accesses','implements','inherits','service-binding','exposes','other']);
export const EDGE_KIND_LABELS = Object.freeze({
  calls:'调用', uses:'静态引用/使用', reads:'读取', writes:'写入', accesses:'访问（读写未分）', implements:'实现接口', inherits:'继承', 'service-binding':'服务绑定/定义', exposes:'暴露服务', other:'其他关系',
});
export const DATA_EDGE_KINDS = Object.freeze(['reads','writes','accesses']);
export const DEPENDENCY_EDGE_KINDS = Object.freeze(['calls','uses','implements','inherits','service-binding','exposes']);
export const GRAPH_EDGE_KINDS = Object.freeze(['calls','uses','reads','writes','accesses','implements','inherits','service-binding','exposes']);
export const DATA_STORE_TYPES = Object.freeze(['TABL','VIEW','DDLS']);
export const ENTRY_KINDS = Object.freeze(['transaction','report','program','service','job','interface','other']);
export const ENTRY_KIND_LABELS = Object.freeze({ transaction:'事务码', report:'报表', program:'程序/作业程序', service:'服务', job:'后台作业', interface:'接口', other:'其他入口' });
export const CONFIDENCE_LEVELS = Object.freeze(['direct','indirect','derived']);
export const CONFIDENCE_LABELS = Object.freeze({ direct:'直接证据', indirect:'间接/推导证据', derived:'派生证据' });
export const GAP_SEVERITIES = Object.freeze(['info','warning','blocker']);
export const UNASSIGNED_PACKAGE = '（未归属包）';

const NODE_ID_RE = /^[A-Za-z0-9_$./:@-]{1,180}$/;
const PACKAGE_RE = /^[A-Za-z0-9_$./-]{1,80}$/;
const SOURCE_ID_RE = /^[A-Za-z0-9_.:-]{1,80}$/;
const ENTRY_ID_RE = /^[A-Za-z0-9_.:-]{1,100}$/;
const GAP_CODE_RE = /^[A-Z][A-Z0-9_]{1,63}$/;
const TADIR_TYPE_RE = /^[A-Z0-9]{1,12}$/;

function fail(code, message) { throw new CliError(code, message); }
function isObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
function optString(obj, key, max, label) {
  if (obj[key] === undefined || obj[key] === null) return undefined;
  if (typeof obj[key] !== 'string') fail('INVALID_' + label, key + ' 必须是字符串');
  const s = obj[key].trim();
  if (!s) return undefined;
  if (s.length > max) fail('INVALID_' + label, key + ' 超过上限 ' + max + ' 字符');
  return s;
}
function reqString(obj, key, max, label) {
  const s = optString(obj, key, max, label);
  if (!s) fail('MISSING_' + label, '缺少必填字段 ' + key);
  return s;
}
function cmpStr(a, b) { a = String(a); b = String(b); return a < b ? -1 : a > b ? 1 : 0; }
function ratioOf(n, d) { return d > 0 ? Math.round((n / d) * 10000) / 10000 : null; }
function uniqSorted(values) { return [...new Set(values)].sort(cmpStr); }

export function normalizeSystemScan(snapshot, { sha256 = '', rawBytes = 0 } = {}) {
  if (!isObj(snapshot)) fail('INVALID_SNAPSHOT', '全系统逻辑快照顶层必须是 JSON 对象');
  if (snapshot.schemaVersion !== 1) fail('UNSUPPORTED_SCHEMA_VERSION', '仅支持 schemaVersion: 1（当前 ' + String(snapshot.schemaVersion) + '）');
  const m = snapshot.meta;
  if (!isObj(m)) fail('INVALID_META', '缺少 meta 对象');
  const id = reqString(m, 'id', 64, 'META_ID');
  if (!SAFE_REPORT_ID_RE.test(id)) fail('INVALID_META_ID', 'meta.id 需为 2–64 位字母、数字、点、下划线或连字符，并以字母或数字开头');
  if (typeof m.synthetic !== 'boolean') fail('INVALID_SYNTHETIC', 'meta.synthetic 必须显式提供 true/false 布尔值');
  const meta = {
    id, synthetic: m.synthetic, source: reqString(m, 'source', 1200, 'META_SOURCE'),
    title: optString(m, 'title', 160, 'META_TITLE') || '全系统逻辑反演报告',
    caption: optString(m, 'caption', 240, 'META_CAPTION'),
    capturedAt: optString(m, 'capturedAt', 64, 'META_CAPTURED_AT'), asOf: optString(m, 'asOf', 32, 'META_AS_OF'),
    system: optString(m, 'system', 240, 'META_SYSTEM'), version: optString(m, 'version', 80, 'META_VERSION'),
    description: optString(m, 'description', 2400, 'META_DESCRIPTION'), sha256: String(sha256 || ''), rawBytes: Number(rawBytes) || 0,
  };
  const scope = { description: '', includedTypes: [], excluded: [] };
  if (snapshot.scope !== undefined) {
    if (!isObj(snapshot.scope)) fail('INVALID_SCOPE', 'scope 必须是对象');
    scope.description = optString(snapshot.scope, 'description', 1200, 'SCOPE') || '';
    for (const key of ['includedTypes', 'excluded']) {
      if (snapshot.scope[key] !== undefined) {
        if (!Array.isArray(snapshot.scope[key]) || snapshot.scope[key].length > 40) fail('INVALID_SCOPE', 'scope.' + key + ' 必须是最多 40 项的字符串数组');
        scope[key] = snapshot.scope[key].map((v, i) => { if (typeof v !== 'string' || !v.trim() || v.length > 160) fail('INVALID_SCOPE', 'scope.' + key + '[' + i + '] 非法'); return v.trim(); });
      }
    }
  }
  // sources（证据出处）
  const sources = [];
  if (snapshot.sources !== undefined && !Array.isArray(snapshot.sources)) fail('INVALID_SOURCES', 'sources 必须是数组');
  for (const [i, s] of (snapshot.sources || []).entries()) {
    if (!isObj(s)) fail('INVALID_SOURCE', 'sources[' + i + '] 必须是对象');
    if (sources.length >= SYSTEM_LOGIC_LIMITS.sources) fail('TOO_MANY_SOURCES', 'sources 超过上限 ' + SYSTEM_LOGIC_LIMITS.sources);
    const sid = reqString(s, 'id', 80, 'SOURCE_ID');
    if (!SOURCE_ID_RE.test(sid)) fail('INVALID_SOURCE_ID', 'sources[' + i + '].id 非法');
    if (sources.some((x) => x.id === sid)) fail('DUPLICATE_SOURCE', '重复 source id: ' + sid);
    const status = s.status === undefined ? 'provided' : s.status;
    if (!['provided','missing','unverified'].includes(status)) fail('INVALID_SOURCE', 'sources[' + i + '].status 非法: ' + String(status));
    sources.push({ id: sid, title: reqString(s, 'title', 200, 'SOURCE_TITLE'), kind: optString(s, 'kind', 60, 'SOURCE_KIND') || 'evidence', path: optString(s, 'path', 400, 'SOURCE_PATH') || '', summary: optString(s, 'summary', 800, 'SOURCE_SUMMARY') || '', status });
  }
  const sourceIds = new Set(sources.map((s) => s.id));
  // nodes
  if (!Array.isArray(snapshot.nodes) || snapshot.nodes.length === 0) fail('MISSING_NODES', 'nodes 必须是非空数组');
  if (snapshot.nodes.length > SYSTEM_LOGIC_LIMITS.nodes) fail('TOO_MANY_NODES', 'nodes 超过上限 ' + SYSTEM_LOGIC_LIMITS.nodes);
  const nodes = []; const nodeIds = new Set();
  for (const [i, n] of snapshot.nodes.entries()) {
    if (!isObj(n)) fail('INVALID_NODE', 'nodes[' + i + '] 必须是对象');
    const name = reqString(n, 'name', 120, 'NODE_NAME');
    if (/[\u0000-\u001f\u007f]/.test(name)) fail('INVALID_NODE_NAME', 'nodes[' + i + '].name 不能包含控制字符');
    const nodeId = n.id === undefined ? name : reqString(n, 'id', 180, 'NODE_ID');
    if (!NODE_ID_RE.test(nodeId)) fail('INVALID_NODE_ID', 'nodes[' + i + '].id 非法');
    if (nodeIds.has(nodeId)) fail('DUPLICATE_NODE', '重复节点 id: ' + nodeId);
    const type = reqString(n, 'type', 8, 'NODE_TYPE');
    if (!NODE_TYPES.includes(type)) fail('INVALID_NODE_TYPE', 'nodes[' + i + '].type 非法: ' + type);
    const origin = n.origin === undefined ? 'custom' : n.origin;
    if (!NODE_ORIGINS.includes(origin)) fail('INVALID_NODE_ORIGIN', 'nodes[' + i + '].origin 非法: ' + String(origin));
    const pkg = n.package === undefined || n.package === null || n.package === '' ? undefined : String(n.package).trim();
    if (pkg !== undefined && !PACKAGE_RE.test(pkg)) fail('INVALID_PACKAGE', 'nodes[' + i + '].package 非法');
    let tadirType = optString(n, 'tadirType', 12, 'NODE_TADIR_TYPE');
    if (tadirType && !TADIR_TYPE_RE.test(tadirType)) fail('INVALID_NODE_TADIR_TYPE', 'nodes[' + i + '].tadirType 非法');
    let tags = [];
    if (n.tags !== undefined) {
      if (!Array.isArray(n.tags) || n.tags.length > 8) fail('INVALID_NODE_TAGS', 'nodes[' + i + '].tags 必须是最多 8 项数组');
      tags = n.tags.map((v) => { const s = typeof v === 'string' ? v.trim() : ''; if (!s || s.length > 32) fail('INVALID_NODE_TAGS', 'nodes[' + i + '].tags 项非法'); return s; });
    }
    nodeIds.add(nodeId);
    nodes.push({ id: nodeId, name, type, tadirType: tadirType || type, package: pkg, origin, module: optString(n, 'module', 24, 'NODE_MODULE'), layer: optString(n, 'layer', 80, 'NODE_LAYER'), description: optString(n, 'description', 600, 'NODE_DESCRIPTION') || '', sourceRef: optString(n, 'sourceRef', 300, 'NODE_SOURCE_REF') || '', tags });
  }
  // edges
  if (snapshot.edges !== undefined && !Array.isArray(snapshot.edges)) fail('INVALID_EDGES', 'edges 必须是数组');
  const edges = []; const edgeKeys = new Set();
  for (const [i, e] of (snapshot.edges || []).entries()) {
    if (!isObj(e)) fail('INVALID_EDGE', 'edges[' + i + '] 必须是对象');
    if (edges.length >= SYSTEM_LOGIC_LIMITS.edges) fail('TOO_MANY_EDGES', 'edges 超过上限 ' + SYSTEM_LOGIC_LIMITS.edges);
    const from = reqString(e, 'from', 180, 'EDGE_FROM'); const to = reqString(e, 'to', 180, 'EDGE_TO');
    if (!nodeIds.has(from)) fail('UNKNOWN_EDGE_NODE', 'edges[' + i + '].from 引用不存在节点: ' + from);
    if (!nodeIds.has(to)) fail('UNKNOWN_EDGE_NODE', 'edges[' + i + '].to 引用不存在节点: ' + to);
    const kind = reqString(e, 'kind', 24, 'EDGE_KIND');
    if (!EDGE_KINDS.includes(kind)) fail('INVALID_EDGE_KIND', 'edges[' + i + '].kind 非法: ' + kind);
    const key = from + '\u0000' + to + '\u0000' + kind;
    if (edgeKeys.has(key)) fail('DUPLICATE_EDGE', '重复关系（from/to/kind）: ' + from + ' → ' + to + ' [' + kind + ']');
    edgeKeys.add(key);
    const confidence = e.confidence === undefined ? 'direct' : e.confidence;
    if (!CONFIDENCE_LEVELS.includes(confidence)) fail('INVALID_CONFIDENCE', 'edges[' + i + '].confidence 非法: ' + String(confidence));
    const evidence = reqString(e, 'evidence', 500, 'EDGE_EVIDENCE');
    const evidenceRef = optString(e, 'evidenceRef', 80, 'EDGE_EVIDENCE_REF');
    if (evidenceRef && !sourceIds.has(evidenceRef)) fail('UNKNOWN_SOURCE_REF', 'edges[' + i + '].evidenceRef 不存在: ' + evidenceRef);
    const occ = e.occurrences === undefined ? 1 : e.occurrences;
    if (!Number.isInteger(occ) || occ < 1 || occ > 1000000) fail('INVALID_OCCURRENCES', 'edges[' + i + '].occurrences 必须是 1–1000000 整数');
    edges.push({ from, to, kind, confidence, evidence, evidenceRef, occurrences: occ, locator: optString(e, 'locator', 300, 'EDGE_LOCATOR') || '' });
  }
  // entries
  if (snapshot.entries !== undefined && !Array.isArray(snapshot.entries)) fail('INVALID_ENTRIES', 'entries 必须是数组');
  const entries = []; const entryIds = new Set();
  for (const [i, en] of (snapshot.entries || []).entries()) {
    if (!isObj(en)) fail('INVALID_ENTRY', 'entries[' + i + '] 必须是对象');
    if (entries.length >= SYSTEM_LOGIC_LIMITS.entries) fail('TOO_MANY_ENTRIES', 'entries 超过上限 ' + SYSTEM_LOGIC_LIMITS.entries);
    const eid = reqString(en, 'id', 100, 'ENTRY_ID'); if (!ENTRY_ID_RE.test(eid)) fail('INVALID_ENTRY_ID', 'entries[' + i + '].id 非法');
    if (entryIds.has(eid)) fail('DUPLICATE_ENTRY', '重复入口 id: ' + eid);
    entryIds.add(eid);
    const kind = reqString(en, 'kind', 16, 'ENTRY_KIND'); if (!ENTRY_KINDS.includes(kind)) fail('INVALID_ENTRY_KIND', 'entries[' + i + '].kind 非法: ' + kind);
    const name = reqString(en, 'name', 180, 'ENTRY_NAME');
    const node = en.node === undefined || en.node === null || en.node === '' ? undefined : String(en.node).trim();
    if (node !== undefined && !nodeIds.has(node)) fail('UNKNOWN_ENTRY_NODE', 'entries[' + i + '].node 不存在: ' + node);
    let reason = optString(en, 'unresolvedReason', 400, 'ENTRY_UNRESOLVED_REASON');
    if (node !== undefined && reason) fail('INVALID_ENTRY', 'entries[' + i + '] 不能同时提供 node 与 unresolvedReason');
    if (node === undefined && !reason) reason = '未关联入口对象（快照未解析该入口的程序/服务目标）';
    entries.push({ id: eid, name, kind, node, description: optString(en, 'description', 500, 'ENTRY_DESCRIPTION') || '', evidence: optString(en, 'evidence', 300, 'ENTRY_EVIDENCE') || '', unresolvedReason: node === undefined ? reason : '', route: optString(en, 'route', 200, 'ENTRY_ROUTE') || '' });
  }
  // input gaps
  const inputGaps = [];
  if (snapshot.gaps !== undefined && !Array.isArray(snapshot.gaps)) fail('INVALID_GAPS', 'gaps 必须是数组');
  for (const [i, g] of (snapshot.gaps || []).entries()) {
    if (!isObj(g)) fail('INVALID_GAP', 'gaps[' + i + '] 必须是对象');
    if (inputGaps.length >= SYSTEM_LOGIC_LIMITS.inputGaps) fail('TOO_MANY_GAPS', 'gaps 超过上限 ' + SYSTEM_LOGIC_LIMITS.inputGaps);
    const code = reqString(g, 'code', 64, 'GAP_CODE'); if (!GAP_CODE_RE.test(code)) fail('INVALID_GAP_CODE', 'gaps[' + i + '].code 非法: ' + code);
    const severity = g.severity === undefined ? 'warning' : g.severity; if (!GAP_SEVERITIES.includes(severity)) fail('INVALID_GAP_SEVERITY', 'gaps[' + i + '].severity 非法');
    inputGaps.push({ code, message: reqString(g, 'message', 600, 'GAP_MESSAGE'), severity, origin: 'input' });
  }
  nodes.sort((a, b) => cmpStr(a.id, b.id));
  edges.sort((a, b) => cmpStr(a.from, b.from) || cmpStr(a.to, b.to) || cmpStr(a.kind, b.kind));
  entries.sort((a, b) => cmpStr(a.id, b.id));
  sources.sort((a, b) => cmpStr(a.id, b.id));
  inputGaps.sort((a, b) => cmpStr(a.code, b.code) || cmpStr(a.message, b.message));
  return { schemaVersion: 1, snapshot: meta, scope, nodes, edges, entries, sources, inputGaps };
}

/* ------------------------------ graph helpers ------------------------------ */

function buildAdj(nodes, edges, includeKinds) {
  const out = new Map(nodes.map((n) => [n.id, []])); const inn = new Map(nodes.map((n) => [n.id, []]));
  for (const e of edges) { if (e.from === e.to) continue; if (!includeKinds.has(e.kind)) continue; out.get(e.from).push(e); inn.get(e.to).push(e); }
  for (const list of out.values()) list.sort((a, b) => cmpStr(a.to, b.to) || cmpStr(a.kind, b.kind));
  for (const list of inn.values()) list.sort((a, b) => cmpStr(a.from, b.from) || cmpStr(a.kind, b.kind));
  return { out, inn };
}
// Kosaraju SCC（迭代实现，适合数千节点）：返回 compOf、comps 按最小成员 id 排序、每个 comp 成员已排序。
function computeScc(ids, adj) {
  const visited = new Set(); const order = [];
  for (const start of ids) {
    if (visited.has(start)) continue;
    const stack = [[start, 0]]; visited.add(start);
    while (stack.length) {
      const top = stack[stack.length - 1]; const u = top[0]; const nb = adj.get(u) || [];
      if (top[1] < nb.length) { const v = nb[top[1]].to; top[1]++; if (!visited.has(v)) { visited.add(v); stack.push([v, 0]); } }
      else { order.push(u); stack.pop(); }
    }
  }
  const rev = new Map(ids.map((id) => [id, []]));
  for (const u of ids) for (const e of adj.get(u) || []) rev.get(e.to).push({ to: u, kind: e.kind });
  const compOf = new Map(); const comps = [];
  for (let i = order.length - 1; i >= 0; i--) {
    const start = order[i]; if (compOf.has(start)) continue;
    const members = []; const stack = [start]; compOf.set(start, comps.length);
    while (stack.length) { const u = stack.pop(); members.push(u); for (const e of rev.get(u) || []) if (!compOf.has(e.to)) { compOf.set(e.to, comps.length); stack.push(e.to); } }
    members.sort(cmpStr); comps.push(members);
  }
  // 按最小成员重新编号，保证与遍历顺序无关
  const ranked = comps.map((members, old) => ({ members, old })).sort((a, b) => cmpStr(a.members[0], b.members[0]));
  const remap = new Map(); ranked.forEach((c, idx) => remap.set(c.old, idx));
  const newCompOf = new Map(); ranked.forEach((c, idx) => { for (const id of c.members) newCompOf.set(id, idx); });
  return { compOf: newCompOf, comps: ranked.map((c) => c.members), remap };
}
function condense(ids, adj, compOf, comps) {
  const dagOut = Array.from({ length: comps.length }, () => new Map()); const dagIn = Array.from({ length: comps.length }, () => new Map());
  for (const u of ids) { const cu = compOf.get(u); for (const e of adj.get(u) || []) { const cv = compOf.get(e.to); if (cu === cv) continue; const prev = dagOut[cu].get(cv); if (!prev || cmpEdgePriority(e, prev) < 0) dagOut[cu].set(cv, e); } }
  for (let cu = 0; cu < comps.length; cu++) for (const [cv, e] of dagOut[cu]) { const prev = dagIn[cv].get(cu); if (!prev || cmpEdgePriority(e, prev) < 0) dagIn[cv].set(cu, e); }
  const outdeg = dagOut.map((m) => m.size); const levels = new Array(comps.length).fill(0);
  // 稳定拓扑：最小堆按 comp id 取最小可用 SCC，保证与遍历顺序无关且 O((V+E) log V)。
  const heap = []; const push = (x) => { heap.push(x); let i = heap.length - 1; while (i > 0) { const parent = (i - 1) >> 1; if (heap[parent] <= heap[i]) break; [heap[parent], heap[i]] = [heap[i], heap[parent]]; i = parent; } };
  const pop = () => { const root = heap[0]; const last = heap.pop(); if (heap.length > 0) { heap[0] = last; let i = 0; for (;;) { let l = i * 2 + 1; let r = l + 1; let m = i; if (l < heap.length && heap[l] < heap[m]) m = l; if (r < heap.length && heap[r] < heap[m]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return root; };
  for (let i = 0; i < comps.length; i++) if (outdeg[i] === 0) push(i);
  const topo = [];
  while (heap.length) {
    const c = pop(); topo.push(c);
    for (const u of dagIn[c].keys()) { outdeg[u]--; if (levels[c] + 1 > levels[u]) levels[u] = levels[c] + 1; if (outdeg[u] === 0) push(u); }
  }
  return { dagOut, dagIn, outdeg, topo, levels };
}
function confidenceRank(c) { return c === 'direct' ? 0 : c === 'indirect' ? 1 : 2; }
function cmpEdgePriority(a, b) { return confidenceRank(a.confidence) - confidenceRank(b.confidence) || (b.occurrences || 1) - (a.occurrences || 1) || cmpStr(a.from, b.from) || cmpStr(a.to, b.to); }
function nodeSummary(n) { return { id: n.id, name: n.name, type: n.type, typeLabel: NODE_TYPE_LABELS[n.type] || n.type, package: n.package || UNASSIGNED_PACKAGE, origin: n.origin, description: n.description || '' }; }

/* ------------------------------ analysis ------------------------------ */

export function analyzeSystem(model) {
  const { nodes, edges, entries, sources } = model;
  const meta = model.snapshot;
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const L = SYSTEM_LOGIC_LIMITS;
  const nonSelf = edges.filter((e) => e.from !== e.to);
  const selfEdges = edges.filter((e) => e.from === e.to);
  const otherEdges = nonSelf.filter((e) => e.kind === 'other');
  const graphEdges = nonSelf.filter((e) => e.kind !== 'other');
  const dataEdges = graphEdges.filter((e) => DATA_EDGE_KINDS.includes(e.kind));
  const depEdges = graphEdges.filter((e) => DEPENDENCY_EDGE_KINDS.includes(e.kind));

  const allAdj = buildAdj(nodes, edges, new Set(GRAPH_EDGE_KINDS)).out;
  const depAdj = buildAdj(nodes, edges, new Set(DEPENDENCY_EDGE_KINDS)).out;
  const ids = nodes.map((n) => n.id);
  // in/out degrees（非 other、非自环的普通边；用于枢纽/孤立/覆盖）
  const inDeg = new Map(ids.map((id) => [id, 0])); const outDeg = new Map(ids.map((id) => [id, 0]));
  for (const e of graphEdges) { outDeg.set(e.from, outDeg.get(e.from) + 1); inDeg.set(e.to, inDeg.get(e.to) + 1); }
  const selfRefCount = new Map(ids.map((id) => [id, 0])); for (const e of selfEdges) selfRefCount.set(e.from, selfRefCount.get(e.from) + 1);

  // counts
  const byTypeMap = new Map(); const byOriginMap = new Map(); const byPackageMap = new Map();
  for (const n of nodes) {
    byTypeMap.set(n.type, (byTypeMap.get(n.type) || 0) + 1);
    byOriginMap.set(n.origin, (byOriginMap.get(n.origin) || 0) + 1);
    if (n.origin === 'custom') { const p = n.package || UNASSIGNED_PACKAGE; byPackageMap.set(p, (byPackageMap.get(p) || 0) + 1); }
  }
  const byType = [...byTypeMap.entries()].map(([key, count]) => ({ key, label: NODE_TYPE_LABELS[key] || key, count })).sort((a, b) => b.count - a.count || cmpStr(a.key, b.key));
  const byOrigin = NODE_ORIGINS.filter((o) => byOriginMap.has(o)).map((key) => ({ key, label: ORIGIN_LABELS[key], count: byOriginMap.get(key) }));
  const customNodes = nodes.filter((n) => n.origin === 'custom'); const customCount = customNodes.length;
  const edgeKindCounts = new Map(); for (const e of edges) edgeKindCounts.set(e.kind, (edgeKindCounts.get(e.kind) || 0) + 1);
  const edgeKinds = [...edgeKindCounts.entries()].map(([key, count]) => ({ key, label: EDGE_KIND_LABELS[key] || key, count })).sort((a, b) => b.count - a.count || cmpStr(a.key, b.key));
  const confCounts = new Map(CONFIDENCE_LEVELS.map((c) => [c, 0])); for (const e of edges) confCounts.set(e.confidence, confCounts.get(e.confidence) + 1);
  const confidence = CONFIDENCE_LEVELS.map((key) => ({ key, label: CONFIDENCE_LABELS[key], count: confCounts.get(key) })).filter((x) => x.count > 0);

  // ---------- packages ----------
  const pkgStats = new Map();
  function pstat(p) { if (!pkgStats.has(p)) pkgStats.set(p, { package: p, nodes: 0, logicEdges: 0, dataEdges: 0, crossEdgeCount: 0, incomingCrossEdges: 0, internalEdges: 0, externalOut: 0 }); return pkgStats.get(p); }
  for (const p of byPackageMap.keys()) pstat(p).nodes = byPackageMap.get(p);
  const pairMap = new Map();
  for (const e of graphEdges) {
    const a = nodeMap.get(e.from); const b = nodeMap.get(e.to);
    const ac = a.origin === 'custom'; const bc = b.origin === 'custom';
    if (!ac) continue;
    const pa = a.package || UNASSIGNED_PACKAGE;
    if (!bc || !b.package) { pstat(pa).externalOut++; continue; }
    const pb = b.package;
    if (pa === pb) { pstat(pa).internalEdges++; if (DATA_EDGE_KINDS.includes(e.kind)) pstat(pa).dataEdges++; else pstat(pa).logicEdges++; continue; }
    pstat(pa).crossEdgeCount++; pstat(pb).incomingCrossEdges++;
    if (DATA_EDGE_KINDS.includes(e.kind)) pstat(pa).dataEdges++; else pstat(pa).logicEdges++;
    const key = pa + '\u0000' + pb; if (!pairMap.has(key)) pairMap.set(key, { from: pa, to: pb, count: 0, kinds: new Map() });
    const pair = pairMap.get(key); pair.count++; pair.kinds.set(e.kind, (pair.kinds.get(e.kind) || 0) + 1);
  }
  const packageList = [...pkgStats.values()].map((s) => ({ ...s, crossDegree: s.crossEdgeCount + s.incomingCrossEdges, cohesion: ratioOf(s.internalEdges, s.internalEdges + s.crossEdgeCount) })).sort((a, b) => b.crossDegree - a.crossDegree || b.nodes - a.nodes || cmpStr(a.package, b.package));
  const pairsAll = [...pairMap.values()].sort((a, b) => b.count - a.count || cmpStr(a.from, b.from) || cmpStr(a.to, b.to));
  const topPairs = pairsAll.slice(0, L.topPairs).map((p) => ({ from: p.from, to: p.to, count: p.count, kinds: [...p.kinds.entries()].map(([kind, count]) => ({ kind, label: EDGE_KIND_LABELS[kind], count })).sort((a, b) => b.count - a.count || cmpStr(a.kind, b.kind)) }));
  // package graph SCC (only cross-package edges; packages with edges)
  const pkgIds = [...pkgStats.keys()].sort(cmpStr);
  const pkgAdj = new Map(pkgIds.map((p) => [p, []]));
  for (const p of pairsAll) pkgAdj.get(p.from).push({ to: p.to, kind: 'package-dependency' });
  const pkgScc = computeScc(pkgIds, pkgAdj);
  const packageCyclesAll = pkgScc.comps.filter((c) => c.length > 1).map((members) => ({ packages: members, size: members.length }));
  packageCyclesAll.sort((a, b) => b.size - a.size || cmpStr(a.packages[0], b.packages[0]));
  const packageCycles = packageCyclesAll.slice(0, 12);
  // matrix top packages
  const byObjects = [...packageList].sort((a, b) => b.nodes - a.nodes || cmpStr(a.package, b.package)).slice(0, 8).map((p) => p.package);
  const byCross = packageList.slice(0, 8).map((p) => p.package);
  const matrixNames = uniqSorted([...byObjects, ...byCross]).slice(0, L.matrixPackages).sort((a, b) => {
    const sa = pkgStats.get(a); const sb = pkgStats.get(b); return sb.crossDegree - sa.crossDegree || sb.nodes - sa.nodes || cmpStr(a, b);
  });
  const cellMap = new Map();
  for (const p of pairsAll) if (matrixNames.includes(p.from) && matrixNames.includes(p.to)) cellMap.set(p.from + '\u0000' + p.to, p.count);
  const matrix = { packages: matrixNames, truncatedPackages: packageList.length > matrixNames.length, totalPackages: packageList.length, cells: matrixNames.map((r) => matrixNames.map((c) => r === c ? 0 : (cellMap.get(r + '\u0000' + c) || 0))) };
  const packageHubs = packageList.slice(0, 10);

  // ---------- object dependency cycles & layers ----------
  const depScc = computeScc(ids, depAdj);
  const objectCyclesAll = [];
  for (let ci = 0; ci < depScc.comps.length; ci++) {
    const members = depScc.comps[ci]; const selfMembers = members.filter((id) => selfEdges.some((e) => e.from === id && DEPENDENCY_EDGE_KINDS.includes(e.kind)));
    if (members.length > 1 || selfMembers.length > 0) {
      const pkgs = uniqSorted(members.map((id) => nodeMap.get(id).package || UNASSIGNED_PACKAGE));
      const shown = members.slice(0, L.cycleMembersShown).map((id) => nodeSummary(nodeMap.get(id)));
      const selfOnly = members.length === 1;
      objectCyclesAll.push({ size: members.length, members: shown, membersTruncated: members.length > shown.length, packages: pkgs, crossPackage: pkgs.length > 1, selfLoop: selfOnly, names: members.slice(0, 6).map((id) => nodeMap.get(id).name) });
    }
  }
  objectCyclesAll.sort((a, b) => b.size - a.size || cmpStr(a.members[0].name, b.members[0].name));
  const objectCycles = { total: objectCyclesAll.length, truncated: objectCyclesAll.length > L.topCycles, cycles: objectCyclesAll.slice(0, L.topCycles) };
  // layer graph = all non-other edges (dependency + data)
  const layerAdj = allAdj; const layerScc = computeScc(ids, layerAdj); const layerCond = condense(ids, layerAdj, layerScc.compOf, layerScc.comps);
  const layerOf = new Map(); for (const id of ids) layerOf.set(id, layerCond.levels[layerScc.compOf.get(id)]);
  const incidentIds = new Set(); for (const e of graphEdges) { incidentIds.add(e.from); incidentIds.add(e.to); }
  const layerCounts = new Map(); let unassigned = 0;
  for (const n of nodes) {
    if (!incidentIds.has(n.id)) { unassigned++; continue; }
    if (n.origin !== 'custom') continue;
    const lv = layerOf.get(n.id); layerCounts.set(lv, (layerCounts.get(lv) || 0) + 1);
  }
  const levelsAll = [...layerCounts.keys()].sort((a, b) => a - b);
  let maxLevel = levelsAll.length ? levelsAll[levelsAll.length - 1] : 0;
  const levels = levelsAll.slice(0, L.layersShown).map((level) => {
    const members = customNodes.filter((n) => incidentIds.has(n.id) && layerOf.get(n.id) === level).sort((a, b) => (outDeg.get(b.id) + inDeg.get(b.id)) - (outDeg.get(a.id) + inDeg.get(a.id)) || cmpStr(a.name, b.name));
    return { level, count: layerCounts.get(level), examples: members.slice(0, 3).map(nodeSummary) };
  });
  const levelsTruncated = levelsAll.length > levels.length;
  const layers = { assignedCustom: [...layerCounts.values()].reduce((a, b) => a + b, 0), unassigned, maxLevel, truncated: levelsTruncated, levels, note:'层级由快照关系图确定性推导（数据存储/纯被依赖对象在低层，引用方/入口侧在高层；强连通分量合并为同一层）；不等同于 SAP 官方分层或运行时调用深度。' };

  // ---------- hubs (object) ----------
  const customByDegree = customNodes.map((n) => ({ n, deg: outDeg.get(n.id) + inDeg.get(n.id) })).filter((x) => x.deg > 0)
    .sort((a, b) => b.deg - a.deg || cmpStr(a.n.name, b.n.name)).slice(0, L.topHubs)
    .map(({ n }) => ({ ...nodeSummary(n), inDegree: inDeg.get(n.id), outDegree: outDeg.get(n.id), totalDegree: inDeg.get(n.id) + outDeg.get(n.id) }));
  // ---------- isolated ----------
  const isolatedAll = nodes.filter((n) => inDeg.get(n.id) === 0 && outDeg.get(n.id) === 0 && selfRefCount.get(n.id) === 0);
  const isolatedCustomAll = isolatedAll.filter((n) => n.origin === 'custom');
  const isolated = { total: isolatedAll.length, customTotal: isolatedCustomAll.length, sample: isolatedCustomAll.slice().sort((a, b) => cmpStr(a.type, b.type) || cmpStr(a.name, b.name)).slice(0, L.isolatedSample).map(nodeSummary) };

  // ---------- entry analysis ----------
  const resolvedEntries = entries.filter((e) => e.node); const unresolvedEntries = entries.filter((e) => !e.node);
  const reachedByEntries = new Map(ids.map((id) => [id, new Set()]));
  const reachedCustomUnion = new Set();
  function bfsReachable(startId) {
    const dist = new Map([[startId, 0]]); const queue = [startId];
    for (let qi = 0; qi < queue.length; qi++) {
      const u = queue[qi]; const d = dist.get(u);
      for (const e of allAdj.get(u) || []) { if (!dist.has(e.to)) { dist.set(e.to, d + 1); queue.push(e.to); } }
    }
    return dist;
  }
  // global longest path on layer condensation DAG (computed once; deterministic tie-break prefers data endpoint)
  const compHasData = layerScc.comps.map((members) => members.some((id) => DATA_STORE_TYPES.includes(nodeMap.get(id).type)));
  const compBestLen = new Array(layerCond.topo.length).fill(1); const compBestData = new Array(layerCond.topo.length).fill(0); const compNext = new Array(layerCond.topo.length).fill(null);
  for (const c of layerCond.topo) { // topo is sinks-first (outdegree removed); successors appear earlier
    let bestLen = 1; let bestData = compHasData[c] ? 1 : 0; let next = null;
    const targets = [...layerCond.dagOut[c].keys()].sort((a, b) => a - b);
    for (const v of targets) {
      const candLen = 1 + compBestLen[v]; const candData = compBestData[v];
      const better = candLen > bestLen || (candLen === bestLen && (candData > bestData || (candData === bestData && (next === null || v < next))));
      if (better) { bestLen = candLen; bestData = candData; next = v; }
    }
    compBestLen[c] = bestLen; compBestData[c] = bestData; compNext[c] = next;
  }
  const entryResults = [];
  let entriesWithOutgoing = 0;
  for (const en of entries) {
    if (!en.node) { entryResults.push({ ...en, status:'unresolved', node:null, reachableTotal:0, reachableCustom:0, reachableStandard:0, dataSinkCount:0, dataSinks:[], chainLength:0, chainTruncated:false, chain:[] }); continue; }
    const startN = nodeMap.get(en.node); const dist = bfsReachable(en.node);
    for (const id of dist.keys()) { reachedByEntries.get(id).add(en.id); const nn = nodeMap.get(id); if (nn.origin === 'custom') reachedCustomUnion.add(id); }
    const outStart = allAdj.get(en.node) || []; const hasOut = outStart.length > 0; if (hasOut) entriesWithOutgoing++;
    let reachableCustom = 0; let reachableStandard = 0; const dataSinks = [];
    const accessKindsBySink = new Map();
    for (const e of dataEdges) if (dist.has(e.from) && dist.has(e.to) && DATA_STORE_TYPES.includes(nodeMap.get(e.to).type)) { if (!accessKindsBySink.has(e.to)) accessKindsBySink.set(e.to, new Set()); accessKindsBySink.get(e.to).add(e.kind); }
    for (const [id, d] of dist.entries()) {
      if (id === en.node) continue; const n = nodeMap.get(id); if (n.origin === 'custom') reachableCustom++; else reachableStandard++;
      if (DATA_STORE_TYPES.includes(n.type)) dataSinks.push({ ...nodeSummary(n), distance: d, accessKinds: [...(accessKindsBySink.get(id) || [])].sort(cmpStr).map((k) => EDGE_KIND_LABELS[k] || k) });
    }
    dataSinks.sort((a, b) => a.distance - b.distance || cmpStr(a.type, b.type) || cmpStr(a.name, b.name));
    // longest chain on condensation from start comp
    const chain = []; const startComp = layerScc.compOf.get(en.node); let chainLength = 1; { let cc = startComp; while (compNext[cc] !== null) { chainLength++; cc = compNext[cc]; } }
    const compSeq = [startComp]; { let cc = startComp; while (compNext[cc] !== null && compSeq.length < L.entryChainNodes) { cc = compNext[cc]; compSeq.push(cc); } }
    const truncated = chainLength > compSeq.length;
    for (let i = 0; i < compSeq.length; i++) {
      const c = compSeq[i]; let pick;
      if (i === 0) pick = en.node;
      else {
        const candidates = layerScc.comps[c].map((id) => nodeMap.get(id)).sort((a, b) => {
          const ad = DATA_STORE_TYPES.includes(a.type) ? 0 : 1; const bd = DATA_STORE_TYPES.includes(b.type) ? 0 : 1;
          return ad - bd || (outDeg.get(b.id) + inDeg.get(b.id)) - (outDeg.get(a.id) + inDeg.get(a.id)) || cmpStr(a.name, b.name);
        });
        pick = candidates[0].id;
      }
      const step = nodeSummary(nodeMap.get(pick));
      if (i > 0) {
        const prevEdge = layerCond.dagOut[compSeq[i - 1]].get(c);
        step.via = prevEdge ? { kind: prevEdge.kind, label: EDGE_KIND_LABELS[prevEdge.kind] || prevEdge.kind, confidence: prevEdge.confidence, evidence: prevEdge.evidence } : null;
      }
      step.cycle = layerScc.comps[c].length > 1 || selfEdges.some((e) => e.from === pick && e.kind !== 'other');
      chain.push(step);
    }
    entryResults.push({
      id: en.id, name: en.name, kind: en.kind, description: en.description, evidence: en.evidence, route: en.route, node: nodeSummary(startN),
      status: hasOut ? 'traced' : 'no-outgoing', unresolvedReason: '',
      reachableTotal: dist.size - 1, reachableCustom, reachableStandard, dataSinkCount: dataSinks.length,
      dataSinks: dataSinks.slice(0, L.entryDataSinks), maxDistance: [...dist.values()].reduce((m, d) => (d > m ? d : m), 0),
      chainLength, chainTruncated: truncated, chain,
    });
  }
  const entriesOut = entryResults;
  const tracedEntries = entriesOut.filter((e) => e.status === 'traced').length;
  const noOutgoingEntries = entriesOut.filter((e) => e.status === 'no-outgoing').length;
  // shared core
  const sharedRows = [];
  for (const [id, set] of reachedByEntries.entries()) { if (set.size >= 2) { const n = nodeMap.get(id); sharedRows.push({ ...nodeSummary(n), entryCount: set.size, entries: [...set].sort(cmpStr).slice(0, 6), inDegree: inDeg.get(id), outDegree: outDeg.get(id) }); } }
  const sharedAll = sharedRows.sort((a, b) => b.entryCount - a.entryCount || (b.inDegree + b.outDegree) - (a.inDegree + a.outDegree) || cmpStr(a.name, b.name));
  const shared = {
    totalNodes: sharedAll.length,
    top: sharedAll.slice(0, L.topShared),
    custom: sharedAll.filter((x) => x.origin === 'custom').slice(0, L.topShared),
    dataStores: sharedAll.filter((x) => DATA_STORE_TYPES.includes(x.type)).slice(0, L.topShared),
  };
  // reachable coverage
  const reachCustomCount = reachedCustomUnion.size;
  const unreachableCustomAll = customNodes.filter((n) => !reachedCustomUnion.has(n.id));
  const unreachable = { total: unreachableCustomAll.length, sample: unreachableCustomAll.slice().sort((a, b) => cmpStr(a.type, b.type) || cmpStr(a.name, b.name)).slice(0, L.unreachableSample).map(nodeSummary), note:'未出现在任何已解析入口可达闭包中的自定义对象；可能是库/后台被调/服务/未扫描关系，不能直接判定未使用。' };

  // ---------- data stores ----------
  const dataAgg = new Map();
  for (const e of dataEdges) {
    if (!DATA_STORE_TYPES.includes(nodeMap.get(e.to).type)) continue;
    if (!dataAgg.has(e.to)) dataAgg.set(e.to, { reads: 0, writes: 0, accesses: 0, callers: new Set() });
    const a = dataAgg.get(e.to); a[e.kind]++; a.callers.add(e.from);
  }
  const dataStores = [...dataAgg.entries()].map(([id, a]) => ({ ...nodeSummary(nodeMap.get(id)), reads: a.reads, writes: a.writes, accesses: a.accesses, operations: a.reads + a.writes + a.accesses, callers: a.callers.size, entryCoverage: reachedByEntries.get(id).size })).sort((a, b) => b.operations - a.operations || b.entryCoverage - a.entryCoverage || cmpStr(a.name, b.name)).slice(0, L.topDataStores);
  const writeTargets = [...dataAgg.entries()].filter(([, a]) => a.writes > 0).map(([id, a]) => ({ ...nodeSummary(nodeMap.get(id)), writes: a.writes, reads: a.reads, accesses: a.accesses, entryCoverage: reachedByEntries.get(id).size })).sort((a, b) => b.writes - a.writes || cmpStr(a.name, b.name)).slice(0, 10);
  let dataReads = 0, dataWrites = 0, dataAccesses = 0; for (const e of dataEdges) { if (e.kind === 'reads') dataReads++; else if (e.kind === 'writes') dataWrites++; else if (e.kind === 'accesses') dataAccesses++; }

  // ---------- coverage ----------
  const customIncident = customNodes.filter((n) => inDeg.get(n.id) + outDeg.get(n.id) + selfRefCount.get(n.id) > 0).length;
  const incidentAll = nodes.filter((n) => inDeg.get(n.id) + outDeg.get(n.id) + selfRefCount.get(n.id) > 0).length;
  const directEdges = edges.filter((e) => e.confidence === 'direct').length;
  const coverage = {
    note:'覆盖指标只描述快照证据范围与可追溯性，不是系统质量/业务正确性/上线准确率分数。',
    nodeIncident: { covered: incidentAll, total: nodes.length, ratio: ratioOf(incidentAll, nodes.length) },
    customNodeIncident: { covered: customIncident, total: customCount, ratio: ratioOf(customIncident, customCount) },
    edgeDirect: { covered: directEdges, total: edges.length, ratio: ratioOf(directEdges, edges.length) },
    entryResolution: { covered: resolvedEntries.length, total: entries.length, ratio: ratioOf(resolvedEntries.length, entries.length) },
    entryChain: { covered: tracedEntries, total: entries.length, ratio: ratioOf(tracedEntries, entries.length) },
    entryReachCustom: { covered: reachCustomCount, total: customCount, ratio: ratioOf(reachCustomCount, customCount) },
    dataModeKnown: { covered: dataReads + dataWrites, total: dataEdges.length, ratio: ratioOf(dataReads + dataWrites, dataEdges.length) },
  };

  // ---------- gaps & verdict ----------
  const engineGaps = [];
  const addGap = (code, severity, message) => engineGaps.push({ code, message, severity, origin:'engine' });
  if (entries.length === 0) addGap('NO_ENTRIES', 'warning', '快照未提供任何入口点；只能描述静态依赖关系，无法把关系归并成从入口到数据的全链路。');
  if (resolvedEntries.length < entries.length) addGap('UNRESOLVED_ENTRIES', 'warning', '有 ' + (entries.length - resolvedEntries.length) + ' / ' + entries.length + ' 个入口未解析到节点（入口程序为空或不在快照内）；这些入口未纳入链路。');
  if (noOutgoingEntries > 0) addGap('ENTRY_NO_OUTGOING', 'warning', '有 ' + noOutgoingEntries + ' 个已解析入口没有观测到任何非 other 出边；这些入口的后续逻辑链缺失，不能视为空实现。');
  if (depEdges.length === 0) addGap('NO_DEPENDENCY_EDGES', 'warning', '未观测到依赖/调用类关系（calls/uses/implements/inherits/service-binding/exposes）；对象分层与循环反演将缺少逻辑边。');
  if (dataEdges.length === 0) addGap('NO_DATA_EDGES', 'warning', '未观测到数据读写/访问关系（reads/writes/accesses）；无法反演入口到数据存储的链路。');
  if (dataEdges.length > 0 && dataReads + dataWrites === 0) addGap('DATA_OPERATION_UNKNOWN', 'info', '全部 ' + dataEdges.length + ' 条数据边都是 accesses（访问但未区分读/写）；数据重力只能按访问次数分析，不能给出读/写占比。');
  if (isolatedCustomAll.length > 0) addGap('ISOLATED_OBJECTS', 'info', '有 ' + isolatedCustomAll.length + ' 个自定义对象在快照中没有任何关系边（含自环）；可能是独立 DDIC 对象或尚未采集的关系，不等于未使用。');
  if (resolvedEntries.length > 0 && reachCustomCount < customCount) addGap('ENTRY_REACHABILITY_PARTIAL', 'info', '已解析入口可达 ' + reachCustomCount + ' / ' + customCount + ' 个自定义对象；其余对象未进入入口可达闭包（可能由动态调用、后台/服务或其他未扫描入口进入）。');
  if (otherEdges.length > 0) addGap('OTHER_RELATIONS_IGNORED', 'info', '有 ' + otherEdges.length + ' 条 other 关系未参与拓扑/可达/分层计算，仅计入原始关系数。');
  if (selfEdges.length > 0) addGap('SELF_REFERENCES', 'info', '有 ' + selfEdges.length + ' 条自引用关系；自引用不计入入度/出度与入口遍历，仅计入递归/循环提示。');
  if (entriesOut.some((e) => e.chainTruncated)) addGap('ENTRY_CHAIN_TRUNCATED', 'info', '部分入口代表链超过显示上限 ' + L.entryChainNodes + ' 个节点，展示截断但 chainLength 保留完整层数。');
  if (objectCycles.truncated) addGap('CYCLE_LIST_TRUNCATED', 'info', '对象循环总数 ' + objectCycles.total + ' 超过展示上限 ' + L.topCycles + '，清单截断。');
  if (Object.keys(pkgStats).length === 0 && customCount === 0) addGap('NO_CUSTOM_NODES', 'warning', '快照没有 origin=custom 的自定义节点；包级矩阵为空。');
  const gaps = [...model.inputGaps, ...engineGaps];
  const warningGaps = gaps.filter((g) => g.severity === 'warning').length;
  const blockerGaps = gaps.filter((g) => g.severity === 'blocker').length;
  const serious = new Set(['NO_ENTRIES','NO_DEPENDENCY_EDGES','NO_DATA_EDGES']);
  const critical = blockerGaps > 0 || edges.length === 0 || (entries.length > 0 && resolvedEntries.length === 0) || (entries.length === 0 && graphEdges.length === 0 && model.inputGaps.length === 0);
  let tone = 'green'; let label = '证据覆盖充分'; let code = 'green';
  if (critical) { tone = 'red'; label = '证据不足/暂不可反演'; code = 'red'; }
  else if (warningGaps > 0 || unresolvedEntries.length > 0 || noOutgoingEntries > 0 || reachableRatioLow(coverage) || (dataEdges.length > 0 && dataReads + dataWrites === 0)) { tone = 'amber'; label = '部分覆盖，需补证后复核'; code = 'amber'; }
  const verdictText = '快照' + (meta.synthetic ? '（合成样例）' : '') + '包含 ' + nodes.length + ' 个节点、' + edges.length + ' 条关系、' + entries.length + ' 个入口；已解析入口 ' + resolvedEntries.length + '/' + entries.length + '，其中有出边可追踪 ' + tracedEntries + ' 个；入口可达自定义对象 ' + reachCustomCount + '/' + customCount + '（' + pct(coverage.entryReachCustom.ratio) + '），直接证据边 ' + directEdges + '/' + edges.length + '（' + pct(coverage.edgeDirect.ratio) + '）。结论：' + label + '；存在 ' + warningGaps + ' 项 warning、' + blockerGaps + ' 项 blocker 数据缺口。覆盖指标仅代表证据范围，不代表系统质量、业务正确性或上线资格。';
  const verdict = { tone, code, label, text: verdictText };

  const summary = {
    nodesTotal: nodes.length, customNodes: customCount, standardOriginNodes: byOriginMap.get('standard') || 0, externalOriginNodes: (byOriginMap.get('external') || 0) + (byOriginMap.get('unknown') || 0),
    edgesTotal: edges.length, dependencyEdges: depEdges.length, dataEdges: dataEdges.length, crossPackageEdges: pairsAll.reduce((s, p) => s + p.count, 0), selfEdges: selfEdges.length, otherEdges: otherEdges.length,
    packagesTotal: byPackageMap.size, entriesTotal: entries.length, resolvedEntries: resolvedEntries.length, tracedEntries, noOutgoingEntries, unresolvedEntries: unresolvedEntries.length,
    dataStoresWithEdges: dataAgg.size, isolatedCustom: isolatedCustomAll.length, isolatedTotal: isolatedAll.length,
    objectCycles: objectCycles.total, packageCycles: packageCyclesAll.length, sharedCoreNodes: sharedAll.length,
    gapsTotal: gaps.length, warningGaps, blockerGaps, inputGaps: model.inputGaps.length, engineGaps: engineGaps.length,
    sourcesTotal: sources.length,
  };
  // always include metric flags for gaps analysis (unknown codes)
  // per-node metrics summary for downstream consumption (level, degrees, entry reaches)
  const nodeMetrics = nodes.map((n) => ({
    id: n.id, name: n.name, type: n.type, tadirType: n.tadirType, package: n.package || UNASSIGNED_PACKAGE, origin: n.origin,
    inDegree: inDeg.get(n.id), outDegree: outDeg.get(n.id), selfRefs: selfRefCount.get(n.id), layer: incidentIds.has(n.id) ? layerOf.get(n.id) : null,
    reachableFromEntries: [...reachedByEntries.get(n.id)].sort(cmpStr), isolated: inDeg.get(n.id) + outDeg.get(n.id) + selfRefCount.get(n.id) === 0,
  }));
  return {
    snapshot: meta, scope: model.scope, counts: summary, coverage, verdict, gaps, sources,
    graph: { nodes, edges, entries },
    packages: { total: byPackageMap.size, topByObjects: [...packageList].sort((a,b) => b.nodes - a.nodes || cmpStr(a.package,b.package)).slice(0, L.topPackages), topByCross: packageList.slice(0, L.topPackages), hubs: packageHubs, matrix, topPairs, pairsTotal: pairsAll.length, pairsTruncated: pairsAll.length > topPairs.length, cycles: packageCycles, cycleCount: packageCyclesAll.length },
    layers,
    objectCycles,
    hubs: { customByDegree, isolated, shared, unreachable },
    entryResults: entriesOut, shared, reachedCustomUnion: [...reachedCustomUnion].sort(cmpStr), nodeMetrics,
    data: { stores: dataStores, writeTargets, operations: { reads: dataReads, writes: dataWrites, accesses: dataAccesses, total: dataEdges.length }, storesTotal: dataAgg.size },
    provenance: { edgeByKind: edgeKinds, edgeByConfidence: confidence, sources, sourceUsage: (() => { const c = new Map(); for (const e of edges) { const k = e.evidenceRef || 'inline'; c.set(k, (c.get(k) || 0) + 1); } return [...c.entries()].map(([key, count]) => ({ key, count })).sort((a,b) => b.count - a.count || cmpStr(a.key,b.key)); })(), otherEdges: otherEdges.length, selfEdges: selfEdges.length },
    limits: { ...SYSTEM_LOGIC_LIMITS },
    engineGaps,
  };
}
function reachableRatioLow(cov) { return cov.entryReachCustom.total > 0 && cov.entryReachCustom.ratio !== null && cov.entryReachCustom.ratio < 0.5; }
export function pct(v) { return v === null || v === undefined ? '—' : (Math.round(v * 1000) / 10) + '%'; }
