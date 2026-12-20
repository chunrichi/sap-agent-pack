import { CliError } from './report-cli.mjs';

// cbo-model v0.7.0：CBO（客户业务对象）盘点与关系图的共享常量、校验、确定性分析与报告模型。
// 只消费调用方传入的 JSON 快照；不连接 SAP，不做任何写操作。

export const CBO_VERSION = '0.7.0';

export const OBJECT_TYPES = [
  'table', 'structure', 'view', 'data-element', 'domain', 'table-type', 'search-help',
  'program', 'class', 'interface', 'function-module', 'cds-view', 'behavior-definition',
  'service-definition', 'message-class'
];

export const REUSABLE_TYPES = [
  'table', 'structure', 'view', 'data-element', 'domain', 'table-type', 'search-help',
  'function-module', 'class', 'interface', 'cds-view', 'message-class'
];

// 关系方向约定：from 为使用/依赖方，to 为被使用/被依赖方。
export const RELATION_KINDS = [
  'typing', 'check-table', 'value-table', 'search-help', 'view-base',
  'program-read', 'program-write', 'program-call', 'function-call', 'class-use',
  'interface-impl', 'uses', 'includes', 'enhancement', 'message', 'table-foreign-key'
];

export const KIND_GROUP = {
  typing: 'typing',
  'check-table': 'ddic',
  'value-table': 'ddic',
  'search-help': 'ddic',
  'table-foreign-key': 'ddic',
  'view-base': 'view',
  'program-read': 'data-access',
  'program-write': 'data-access',
  'program-call': 'call',
  'function-call': 'call',
  'class-use': 'call',
  'interface-impl': 'call',
  uses: 'other',
  includes: 'other',
  enhancement: 'other',
  message: 'other'
};

export const EDGE_GROUPS = ['typing', 'ddic', 'view', 'data-access', 'call', 'other'];

export const INVENTORY_MAX_OBJECTS = 2000;
export const INVENTORY_MAX_REFERENCES = 10000;
export const GRAPH_MAX_NODES = 60;
export const GRAPH_MAX_EDGES = 120;
export const GRAPH_VISIBLE_NODES = 30;
export const TOP_REUSABLE_LIMIT = 10;
export const REUSE_TABLE_LIMIT = 10;
export const TOP_HUBS_LIMIT = 10;
export const TOP_TYPING_HUBS_LIMIT = 5;
export const NEAR_NAME_LIMIT = 50;
export const MAX_DESCRIPTION_LENGTH = 500;

const NAME_RE = /^[A-Za-z0-9_/][A-Za-z0-9_/]{0,79}$/;
const PACKAGE_RE = /^[A-Za-z0-9_$/][A-Za-z0-9_$/]{0,59}$/;
const MODULE_RE = /^[A-Za-z0-9_-]{1,16}$/;

function fail(code, message) { throw new CliError(code, message); }
function isPlainObject(value) { return value !== null && typeof value === 'object' && !Array.isArray(value); }
function trimmed(value) { return typeof value === 'string' ? value.trim() : ''; }
function cmp(a, b) { return a < b ? -1 : a > b ? 1 : 0; }
function cmpName(a, b) { return cmp(String(a).toUpperCase(), String(b).toUpperCase()) || cmp(String(a), String(b)); }
// 动态语言键通过变量查表，避免把前缀误当成完整键。
function labelBy(t, prefix, value) { return t(prefix + value); }

// 受限编辑距离：超过 max 时返回 max+1，用于近似名称线索；不用于任何自动合并决策。
function boundedLevenshtein(a, b, max) {
  if (a === b) return 0;
  const m = a.length; const n = b.length;
  if (Math.abs(m - n) > max) return max + 1;
  let prev = new Array(n + 1).fill(max + 1);
  const init = Math.min(n, max);
  for (let j = 0; j <= init; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    const cur = new Array(n + 1).fill(max + 1);
    if (i <= max) cur[0] = i;
    const lo = Math.max(1, i - max); const hi = Math.min(n, i + max);
    const ca = a.charCodeAt(i - 1);
    for (let j = lo; j <= hi; j++) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (v > max) v = max + 1;
      cur[j] = v;
    }
    prev = cur;
  }
  return prev[n];
}

function countBy(items, key) {
  const map = new Map();
  for (const item of items) { const k = item[key]; map.set(k, (map.get(k) || 0) + 1); }
  return map;
}

// 校验并分析客户业务对象盘点快照；不读取 meta（meta 由 CLI 层通过 report-cli 校验）。
export function analyzeInventory(snapshot) {
  if (!isPlainObject(snapshot)) fail('INVALID_SNAPSHOT', '快照顶层必须是 JSON 对象');
  const rawObjects = snapshot.objects;
  if (!Array.isArray(rawObjects) || rawObjects.length === 0) fail('NO_OBJECTS', 'objects 必须是非空数组；无法盘点空快照');
  if (rawObjects.length > INVENTORY_MAX_OBJECTS) fail('INVENTORY_TOO_LARGE', '对象数 ' + rawObjects.length + ' 超过上限 ' + INVENTORY_MAX_OBJECTS + '；请拆分快照后重试');
  const objectsByKey = new Map();
  for (const [idx, raw] of rawObjects.entries()) {
    const where = 'objects[' + idx + ']';
    if (!isPlainObject(raw)) fail('INVALID_OBJECT', where + ' 必须是对象');
    const name = trimmed(raw.name);
    if (!name || !NAME_RE.test(name)) fail('INVALID_OBJECT', where + '.name 缺失或含非法字符（需为 1–80 位字母、数字、下划线或斜杠，且不含空白）');
    const key = name.toUpperCase();
    if (objectsByKey.has(key)) fail('DUPLICATE_OBJECT', '对象名称重复: ' + objectsByKey.get(key).name + ' / ' + name + '（对象名不区分大小写）');
    const type = trimmed(raw.type).toLowerCase();
    if (!OBJECT_TYPES.includes(type)) fail('INVALID_OBJECT_TYPE', where + '(' + name + ').type 不受支持: ' + (raw.type === undefined ? '缺失' : String(raw.type)) + '；可用类型: ' + OBJECT_TYPES.join(', '));
    const pkg = trimmed(raw.package);
    if (!pkg || !PACKAGE_RE.test(pkg)) fail('INVALID_OBJECT', where + '(' + name + ').package 缺失或含非法字符（需为 1–60 位字母、数字、$、下划线或斜杠）');
    const description = trimmed(raw.description);
    if (!description) fail('INVALID_OBJECT', where + '(' + name + ').description 必须是非空字符串');
    if (description.length > MAX_DESCRIPTION_LENGTH) fail('INVALID_OBJECT', where + '(' + name + ').description 超过 ' + MAX_DESCRIPTION_LENGTH + ' 字符上限');
    let module = null;
    if (raw.module !== undefined && raw.module !== null && raw.module !== '') {
      module = trimmed(raw.module);
      if (!MODULE_RE.test(module)) fail('INVALID_OBJECT', where + '(' + name + ').module 需为 1–16 位字母、数字、下划线或连字符');
    }
    objectsByKey.set(key, { name, type, package: pkg, description, module });
  }

  const rawRefs = snapshot.references === undefined ? [] : snapshot.references;
  if (!Array.isArray(rawRefs)) fail('INVALID_SNAPSHOT', 'references 必须是数组');
  if (rawRefs.length > INVENTORY_MAX_REFERENCES) fail('INVENTORY_TOO_LARGE', '引用数 ' + rawRefs.length + ' 超过上限 ' + INVENTORY_MAX_REFERENCES + '；请拆分快照后重试');
  const refs = []; const seenRefs = new Set();
  for (const [idx, raw] of rawRefs.entries()) {
    const where = 'references[' + idx + ']';
    if (!isPlainObject(raw)) fail('INVALID_REFERENCE', where + ' 必须是对象');
    const fromRaw = trimmed(raw.from); const toRaw = trimmed(raw.to);
    if (!fromRaw || !toRaw) fail('INVALID_REFERENCE', where + ' 必须包含非空的 from 与 to 对象名');
    const fromKey = fromRaw.toUpperCase(); const toKey = toRaw.toUpperCase();
    if (!objectsByKey.has(fromKey)) fail('UNKNOWN_REFERENCE', where + '.from 引用了未知对象: ' + fromRaw);
    if (!objectsByKey.has(toKey)) fail('UNKNOWN_REFERENCE', where + '.to 引用了未知对象: ' + toRaw);
    if (fromKey === toKey) fail('SELF_LOOP', where + ' 的引用指向自身: ' + objectsByKey.get(fromKey).name);
    const kind = raw.kind === undefined || raw.kind === null || raw.kind === '' ? 'uses' : trimmed(raw.kind).toLowerCase();
    if (!RELATION_KINDS.includes(kind)) fail('INVALID_EDGE_KIND', where + '.kind 不受支持: ' + (raw.kind === undefined ? '缺失' : String(raw.kind)) + '；可用 kind: ' + RELATION_KINDS.join(', '));
    const dupKey = fromKey + '|' + toKey + '|' + kind;
    if (seenRefs.has(dupKey)) fail('DUPLICATE_REFERENCE', where + ' 重复引用: ' + objectsByKey.get(fromKey).name + ' → ' + objectsByKey.get(toKey).name + ' (' + kind + ')');
    seenRefs.add(dupKey);
    refs.push({ from: objectsByKey.get(fromKey).name, to: objectsByKey.get(toKey).name, kind });
  }
  refs.sort((a, b) => cmpName(a.from, b.from) || cmpName(a.to, b.to) || cmp(a.kind, b.kind));

  const metrics = new Map();
  for (const o of objectsByKey.values()) metrics.set(o.name, { ...o, inDegree: 0, outDegree: 0, reusable: REUSABLE_TYPES.includes(o.type) });
  for (const r of refs) { metrics.get(r.from).outDegree += 1; metrics.get(r.to).inDegree += 1; }
  const objects = [...metrics.values()].sort((a, b) => cmpName(a.name, b.name));

  const byType = [...countBy(objects, 'type').entries()].map(([type, count]) => ({ type, count })).sort((a, b) => b.count - a.count || cmp(a.type, b.type));
  const byPackage = [...countBy(objects, 'package').entries()].map(([pkg, count]) => ({ package: pkg, count })).sort((a, b) => b.count - a.count || cmpName(a.package, b.package));
  const reuseRanking = [...objects].sort((a, b) => b.inDegree - a.inDegree || cmpName(a.name, b.name));
  const topReusable = reuseRanking.filter((o) => o.reusable && o.inDegree > 0).slice(0, TOP_REUSABLE_LIMIT);
  const unusedCandidates = objects.filter((o) => o.reusable && o.inDegree === 0);
  const isolatedCandidates = objects.filter((o) => o.inDegree === 0 && o.outDegree === 0);

  const descGroups = new Map();
  for (const o of objects) {
    const norm = o.description.replace(/\s+/g, ' ').trim().toLowerCase();
    if (!descGroups.has(norm)) descGroups.set(norm, []);
    descGroups.get(norm).push(o.name);
  }
  const duplicateDescriptions = [...descGroups.entries()].filter(([, names]) => names.length > 1)
    .map(([normalized, names]) => ({ normalized, description: objects.find((o) => o.name === names[0]).description, objects: names.slice().sort(cmpName), count: names.length }))
    .sort((a, b) => b.count - a.count || cmp(a.normalized, b.normalized));

  const nearAll = [];
  for (let i = 0; i < objects.length; i++) {
    for (let j = i + 1; j < objects.length; j++) {
      const a = objects[i]; const b = objects[j];
      const A = a.name.toUpperCase(); const B = b.name.toUpperCase();
      const maxLen = Math.max(A.length, B.length); const minLen = Math.min(A.length, B.length); const lenDiff = Math.abs(A.length - B.length);
      if (minLen < 6 || lenDiff > 8) continue;
      const contains = minLen >= 8 && (A.startsWith(B) || B.startsWith(A));
      const maybeEdit = lenDiff <= 2;
      if (!contains && !maybeEdit) continue;
      const dist = boundedLevenshtein(A, B, 8);
      const editNear = maybeEdit && dist <= 2 && (maxLen - dist) / maxLen >= 0.8;
      if (!editNear && !contains) continue;
      nearAll.push({ a: a.name, b: b.name, distance: dist, similarity: Math.round(((maxLen - dist) / maxLen) * 100) / 100, relation: contains ? 'name-contains' : 'edit-distance' });
    }
  }
  nearAll.sort((x, y) => y.similarity - x.similarity || x.distance - y.distance || cmpName(x.a, y.a) || cmpName(x.b, y.b));
  const nearNamePairs = nearAll.slice(0, NEAR_NAME_LIMIT);

  const reusableObjects = objects.filter((o) => o.reusable).length;
  const reusedReusable = objects.filter((o) => o.reusable && o.inDegree > 0).length;
  const counts = {
    objects: objects.length,
    references: refs.length,
    types: byType.length,
    packages: byPackage.length,
    reusableObjects,
    reusedReusable,
    unusedCandidates: unusedCandidates.length,
    isolatedCandidates: isolatedCandidates.length,
    duplicateDescriptionGroups: duplicateDescriptions.length,
    nearNamePairs: nearNamePairs.length,
    nearNamePairsTotal: nearAll.length
  };
  return { counts, byType, byPackage, objects, references: refs, reuseRanking, topReusable, unusedCandidates, isolatedCandidates, duplicateDescriptions, nearNamePairs };
}

// 校验并分析客户业务对象关系快照；不读取 meta（meta 由 CLI 层通过 report-cli 校验）。
export function analyzeRelationGraph(snapshot) {
  if (!isPlainObject(snapshot)) fail('INVALID_SNAPSHOT', '快照顶层必须是 JSON 对象');
  const rawNodes = snapshot.nodes;
  if (!Array.isArray(rawNodes) || rawNodes.length === 0) fail('NO_NODES', 'nodes 必须是非空数组；无法生成关系图');
  if (rawNodes.length > GRAPH_MAX_NODES) fail('GRAPH_TOO_LARGE', '节点数 ' + rawNodes.length + ' 超过上限 ' + GRAPH_MAX_NODES + '；请裁剪快照后重试');
  const rawEdges = snapshot.edges === undefined ? [] : snapshot.edges;
  if (!Array.isArray(rawEdges)) fail('INVALID_SNAPSHOT', 'edges 必须是数组');
  if (rawEdges.length > GRAPH_MAX_EDGES) fail('GRAPH_TOO_LARGE', '边数 ' + rawEdges.length + ' 超过上限 ' + GRAPH_MAX_EDGES + '；请裁剪快照后重试');

  const nodeMap = new Map();
  for (const [idx, raw] of rawNodes.entries()) {
    const where = 'nodes[' + idx + ']';
    if (!isPlainObject(raw)) fail('INVALID_NODE', where + ' 必须是对象');
    const name = trimmed(raw.name);
    if (!name || !NAME_RE.test(name)) fail('INVALID_NODE', where + '.name 缺失或含非法字符（需为 1–80 位字母、数字、下划线或斜杠，且不含空白）');
    const key = name.toUpperCase();
    if (nodeMap.has(key)) fail('DUPLICATE_NODE', '节点名称重复: ' + nodeMap.get(key).name + ' / ' + name + '（节点名不区分大小写）');
    const type = trimmed(raw.type).toLowerCase();
    if (!OBJECT_TYPES.includes(type)) fail('INVALID_OBJECT_TYPE', where + '(' + name + ').type 不受支持: ' + (raw.type === undefined ? '缺失' : String(raw.type)) + '；可用类型: ' + OBJECT_TYPES.join(', '));
    const pkg = trimmed(raw.package);
    if (!pkg || !PACKAGE_RE.test(pkg)) fail('INVALID_NODE', where + '(' + name + ').package 缺失或含非法字符（需为 1–60 位字母、数字、$、下划线或斜杠）');
    const description = trimmed(raw.description);
    if (!description) fail('INVALID_NODE', where + '(' + name + ').description 必须是非空字符串');
    if (description.length > MAX_DESCRIPTION_LENGTH) fail('INVALID_NODE', where + '(' + name + ').description 超过 ' + MAX_DESCRIPTION_LENGTH + ' 字符上限');
    let module = null;
    if (raw.module !== undefined && raw.module !== null && raw.module !== '') {
      module = trimmed(raw.module);
      if (!MODULE_RE.test(module)) fail('INVALID_NODE', where + '(' + name + ').module 需为 1–16 位字母、数字、下划线或连字符');
    }
    nodeMap.set(key, { name, type, package: pkg, description, module });
  }

  const edges = []; const seenEdges = new Set();
  for (const [idx, raw] of rawEdges.entries()) {
    const where = 'edges[' + idx + ']';
    if (!isPlainObject(raw)) fail('INVALID_EDGE', where + ' 必须是对象');
    const fromRaw = trimmed(raw.from); const toRaw = trimmed(raw.to);
    if (!fromRaw || !toRaw) fail('INVALID_EDGE', where + ' 必须包含非空的 from 与 to 节点名');
    const fromNode = nodeMap.get(fromRaw.toUpperCase());
    const toNode = nodeMap.get(toRaw.toUpperCase());
    if (!fromNode) fail('DANGLING_EDGE', where + '.from 指向未知节点: ' + fromRaw);
    if (!toNode) fail('DANGLING_EDGE', where + '.to 指向未知节点: ' + toRaw);
    if (fromNode.name === toNode.name) fail('SELF_LOOP', where + ' 是自环: ' + fromNode.name + ' → ' + toNode.name);
    const kind = trimmed(raw.kind).toLowerCase();
    if (!RELATION_KINDS.includes(kind)) fail('INVALID_EDGE_KIND', where + '.kind 不受支持: ' + (raw.kind === undefined ? '缺失' : String(raw.kind)) + '；可用 kind: ' + RELATION_KINDS.join(', '));
    const provenance = raw.provenance;
    if (provenance !== 'stated' && provenance !== 'inferred') fail('INVALID_PROVENANCE', where + '.provenance 必须显式填写 stated 或 inferred（当前: ' + (provenance === undefined ? '缺失' : String(provenance)) + '）');
    const dupKey = fromNode.name.toUpperCase() + '|' + toNode.name.toUpperCase() + '|' + kind;
    if (seenEdges.has(dupKey)) fail('DUPLICATE_EDGE', where + ' 重复边: ' + fromNode.name + ' → ' + toNode.name + ' (' + kind + ')；同一 from/to/kind 只允许一条');
    seenEdges.add(dupKey);
    edges.push({ from: fromNode.name, to: toNode.name, kind, provenance, group: KIND_GROUP[kind] });
  }
  edges.sort((a, b) => cmpName(a.from, b.from) || cmpName(a.to, b.to) || cmp(a.kind, b.kind));

  const nodes = [...nodeMap.values()].sort((a, b) => cmpName(a.name, b.name)).map((n) => ({
    ...n, totalIn: 0, totalOut: 0, businessIn: 0, businessOut: 0, typingIn: 0, typingOut: 0,
    totalDegree: 0, businessDegree: 0, typingDegree: 0, isolated: true
  }));
  const nodeByName = new Map(nodes.map((n) => [n.name, n]));
  for (const e of edges) {
    const a = nodeByName.get(e.from); const b = nodeByName.get(e.to);
    a.totalOut += 1; b.totalIn += 1;
    if (e.kind === 'typing') { a.typingOut += 1; b.typingIn += 1; } else { a.businessOut += 1; b.businessIn += 1; }
  }
  for (const n of nodes) {
    n.totalDegree = n.totalIn + n.totalOut;
    n.businessDegree = n.businessIn + n.businessOut;
    n.typingDegree = n.typingIn + n.typingOut;
    n.isolated = n.totalDegree === 0;
  }

  const outNeighbors = new Map(nodes.map((n) => [n.name, new Set()]));
  const inNeighbors = new Map(nodes.map((n) => [n.name, new Set()]));
  for (const e of edges) {
    if (e.kind === 'typing') continue;
    outNeighbors.get(e.from).add(e.to);
    inNeighbors.get(e.to).add(e.from);
  }
  const reachableCount = (start, adjacency) => {
    const seen = new Set();
    const stack = [];
    for (const next of adjacency.get(start)) if (next !== start) stack.push(next);
    while (stack.length) {
      const cur = stack.pop();
      if (seen.has(cur)) continue;
      seen.add(cur);
      for (const next of adjacency.get(cur)) if (next !== start && !seen.has(next)) stack.push(next);
    }
    return seen.size;
  };
  for (const n of nodes) {
    const impact = {
      directDependents: inNeighbors.get(n.name).size,
      transitiveDependents: reachableCount(n.name, inNeighbors),
      directDependencies: outNeighbors.get(n.name).size,
      transitiveDependencies: reachableCount(n.name, outNeighbors)
    };
    impact.level = impact.transitiveDependents >= 3 ? 'high' : (impact.transitiveDependents >= 1 || impact.directDependencies >= 2) ? 'medium' : 'low';
    n.impact = impact;
  }

  const byType = [...countBy(nodes, 'type').entries()].map(([type, count]) => ({ type, count })).sort((a, b) => b.count - a.count || cmp(a.type, b.type));
  const byKind = [...countBy(edges, 'kind').entries()].map(([kind, count]) => ({ kind, count })).sort((a, b) => b.count - a.count || cmp(a.kind, b.kind));
  const byProvenance = { stated: edges.filter((e) => e.provenance === 'stated').length, inferred: edges.filter((e) => e.provenance === 'inferred').length };

  const hubView = (n) => ({
    name: n.name, type: n.type, package: n.package, description: n.description, module: n.module,
    totalDegree: n.totalDegree, businessDegree: n.businessDegree, typingDegree: n.typingDegree,
    businessIn: n.businessIn, businessOut: n.businessOut,
    ...n.impact
  });
  const topHubs = [...nodes].filter((n) => n.businessDegree > 0)
    .sort((a, b) => b.businessDegree - a.businessDegree || b.totalDegree - a.totalDegree || cmpName(a.name, b.name))
    .slice(0, TOP_HUBS_LIMIT).map(hubView);
  const typingHubs = [...nodes].filter((n) => n.typingDegree > 0)
    .sort((a, b) => b.typingDegree - a.typingDegree || b.totalDegree - a.totalDegree || cmpName(a.name, b.name))
    .slice(0, TOP_TYPING_HUBS_LIMIT).map(hubView);
  const impactHints = topHubs.map((h) => ({ ...h }));

  const undirected = new Map(nodes.map((n) => [n.name, new Set()]));
  for (const e of edges) { undirected.get(e.from).add(e.to); undirected.get(e.to).add(e.from); }
  const visited = new Set(); const rawComponents = [];
  for (const n of nodes) {
    if (visited.has(n.name)) continue;
    const component = []; const stack = [n.name]; visited.add(n.name);
    while (stack.length) {
      const cur = stack.pop(); component.push(cur);
      for (const nb of undirected.get(cur)) if (!visited.has(nb)) { visited.add(nb); stack.push(nb); }
    }
    component.sort(cmpName);
    const set = new Set(component);
    const compEdges = edges.filter((e) => set.has(e.from) && set.has(e.to));
    rawComponents.push({ nodes: component, size: component.length, edgeCount: compEdges.length, businessEdgeCount: compEdges.filter((e) => e.kind !== 'typing').length });
  }
  rawComponents.sort((a, b) => b.size - a.size || cmpName(a.nodes[0], b.nodes[0]));
  const components = rawComponents.map((c, i) => ({ id: 'C-' + String(i + 1).padStart(2, '0'), ...c }));
  const connectedGroups = components.filter((c) => c.size > 1).length;

  const adjacency = nodes.map((n) => ({
    name: n.name, type: n.type, package: n.package,
    outgoing: edges.filter((e) => e.from === n.name).map((e) => ({ to: e.to, kind: e.kind, provenance: e.provenance, group: e.group })),
    incoming: edges.filter((e) => e.to === n.name).map((e) => ({ from: e.from, kind: e.kind, provenance: e.provenance, group: e.group }))
  }));
  const isolatedNodes = nodes.filter((n) => n.isolated);

  const hubOrder = [...nodes].sort((a, b) => b.businessDegree - a.businessDegree || b.totalDegree - a.totalDegree || cmpName(a.name, b.name));
  const visibleNames = nodes.length <= GRAPH_VISIBLE_NODES ? hubOrder.map((n) => n.name) : hubOrder.slice(0, GRAPH_VISIBLE_NODES).map((n) => n.name);
  const visibleSet = new Set(visibleNames);
  const visibleEdges = edges.filter((e) => visibleSet.has(e.from) && visibleSet.has(e.to));
  const display = {
    mode: nodes.length <= GRAPH_VISIBLE_NODES ? 'full' : 'top-hubs',
    nodeNames: visibleNames,
    nodeCount: visibleNames.length,
    totalNodes: nodes.length,
    edgeCount: visibleEdges.length,
    totalEdges: edges.length,
    truncated: nodes.length > GRAPH_VISIBLE_NODES,
    limit: GRAPH_VISIBLE_NODES
  };

  const counts = {
    nodes: nodes.length,
    edges: edges.length,
    stated: byProvenance.stated,
    inferred: byProvenance.inferred,
    kinds: byKind.length,
    nodeTypes: byType.length,
    components: components.length,
    connectedGroups,
    isolatedNodes: isolatedNodes.length,
    businessEdges: edges.filter((e) => e.kind !== 'typing').length,
    typingEdges: edges.filter((e) => e.kind === 'typing').length,
    topHubs: topHubs.length,
    typingHubs: typingHubs.length,
    displayedNodes: display.nodeCount,
    displayedEdges: display.edgeCount
  };
  return { counts, byType, byKind, byProvenance, nodes, edges, topHubs, typingHubs, impactHints, components, isolatedNodes, adjacency, display };
}

function snapshotInfoOf(meta, reportId, sha256) {
  const m = isPlainObject(meta) ? meta : {};
  return {
    id: m.id === undefined ? reportId : m.id,
    synthetic: m.synthetic === true,
    capturedAt: m.capturedAt === undefined ? null : m.capturedAt,
    source: m.source === undefined ? null : m.source,
    system: m.system === undefined ? null : m.system,
    sha256: sha256 === undefined ? (m.sha256 === undefined ? null : m.sha256) : sha256
  };
}

export function buildInventoryReport(snapshot, { t, meta, reportId, generatedAt, language, sha256 } = {}) {
  const inventory = analyzeInventory(snapshot);
  const c = inventory.counts;
  const typeLabel = (type) => labelBy(t, 'cbo.types.', type);
  const top = inventory.topReusable[0] || null;
  const clueCount = c.duplicateDescriptionGroups + c.nearNamePairs;
  const objectByName = new Map(inventory.objects.map((o) => [o.name, o]));
  const objectBullet = (name) => {
    const o = objectByName.get(name);
    return t('cbo.inventory.clues.objectBullet', { name, type: typeLabel(o.type), package: o.package });
  };
  const clueItems = [];
  for (const group of inventory.duplicateDescriptions) {
    clueItems.push({
      title: t('cbo.inventory.clues.duplicateTitle', { count: group.count }),
      badge: t('cbo.inventory.clues.duplicateBadge'), tone: 'purple',
      body: group.description,
      bullets: group.objects.map(objectBullet)
    });
  }
  for (const pair of inventory.nearNamePairs) {
    clueItems.push({
      title: t('cbo.inventory.clues.nearTitle', { a: pair.a, b: pair.b }),
      badge: t('cbo.inventory.clues.nearBadge'), tone: 'amber',
      body: t('cbo.inventory.clues.nearBody', {
        relation: labelBy(t, 'cbo.inventory.clueReasons.', pair.relation),
        distance: pair.distance,
        similarity: Math.round(pair.similarity * 100)
      }),
      bullets: [objectBullet(pair.a), objectBullet(pair.b)]
    });
  }
  const topReusableSummary = inventory.topReusable.map((o) => ({ name: o.name, type: o.type, package: o.package, inDegree: o.inDegree, outDegree: o.outDegree }));
  const rankingSummary = inventory.reuseRanking.slice(0, REUSE_TABLE_LIMIT).map((o) => ({ name: o.name, type: o.type, package: o.package, inDegree: o.inDegree, outDegree: o.outDegree }));
  const resultSummary = {
    counts: c,
    byType: Object.fromEntries(inventory.byType.map((r) => [r.type, r.count])),
    byPackage: Object.fromEntries(inventory.byPackage.map((r) => [r.package, r.count])),
    topReusable: topReusableSummary,
    reuseRanking: rankingSummary,
    unusedCandidates: inventory.unusedCandidates.map((o) => o.name),
    isolatedCandidates: inventory.isolatedCandidates.map((o) => o.name),
    duplicateDescriptions: inventory.duplicateDescriptions.map((g) => ({ description: g.description, objects: g.objects })),
    nearNamePairs: inventory.nearNamePairs.map((p) => ({ a: p.a, b: p.b, distance: p.distance, similarity: p.similarity, relation: p.relation }))
  };
  const report = {
    schemaVersion: 1,
    kind: 'cbo-inventory',
    id: reportId,
    language: language || 'zh-CN',
    generatedAt: generatedAt || null,
    title: t('cbo.inventory.title'),
    subtitle: t('cbo.inventory.subtitle'),
    verdict: t('cbo.inventory.verdict', { objects: c.objects, references: c.references, types: c.types }),
    tone: 'neutral',
    summary: t('cbo.inventory.summary', {
      objects: c.objects, references: c.references, types: c.types, packages: c.packages,
      top: top ? top.name : '—', topInDegree: top ? top.inDegree : 0,
      unused: c.unusedCandidates, isolated: c.isolatedCandidates, clues: clueCount
    }),
    kpis: [
      { label: t('cbo.inventory.kpis.objects'), value: String(c.objects), note: t('cbo.inventory.kpis.objectsNote', { types: c.types, packages: c.packages }) },
      { label: t('cbo.inventory.kpis.references'), value: String(c.references), note: t('cbo.inventory.kpis.referencesNote') },
      { label: t('cbo.inventory.kpis.reusable'), value: String(c.reusableObjects), note: t('cbo.inventory.kpis.reusableNote', { reused: c.reusedReusable }) },
      { label: t('cbo.inventory.kpis.unused'), value: String(c.unusedCandidates), note: t('cbo.inventory.kpis.unusedNote') },
      { label: t('cbo.inventory.kpis.isolated'), value: String(c.isolatedCandidates), note: t('cbo.inventory.kpis.isolatedNote') },
      { label: t('cbo.inventory.kpis.clues'), value: String(clueCount), note: t('cbo.inventory.kpis.cluesNote', { duplicateGroups: c.duplicateDescriptionGroups, nearPairs: c.nearNamePairs }) }
    ],
    sections: [
      {
        id: 'types', kind: 'table',
        title: t('cbo.inventory.sections.types.title'), description: t('cbo.inventory.sections.types.description'), emptyText: t('cbo.inventory.sections.types.empty'),
        columns: [{ label: t('cbo.inventory.columns.type') }, { label: t('cbo.inventory.columns.objects') }],
        rows: inventory.byType.map((r) => [typeLabel(r.type), String(r.count)])
      },
      {
        id: 'packages', kind: 'table',
        title: t('cbo.inventory.sections.packages.title'), description: t('cbo.inventory.sections.packages.description'), emptyText: t('cbo.inventory.sections.packages.empty'),
        columns: [{ label: t('cbo.inventory.columns.package') }, { label: t('cbo.inventory.columns.objects') }],
        rows: inventory.byPackage.map((r) => [{ text: r.package, mono: true }, String(r.count)])
      },
      {
        id: 'reuseRanking', kind: 'table',
        title: t('cbo.inventory.sections.reuse.title'), description: t('cbo.inventory.sections.reuse.description', { limit: REUSE_TABLE_LIMIT }), emptyText: t('cbo.inventory.sections.reuse.empty'),
        columns: [
          { label: t('cbo.inventory.columns.rank') }, { label: t('cbo.inventory.columns.object') }, { label: t('cbo.inventory.columns.type') },
          { label: t('cbo.inventory.columns.package') }, { label: t('cbo.inventory.columns.inDegree') }, { label: t('cbo.inventory.columns.outDegree') },
          { label: t('cbo.inventory.columns.description') }
        ],
        rows: rankingSummary.map((o, i) => [String(i + 1), { text: o.name, mono: true }, typeLabel(o.type), o.package, String(o.inDegree), String(o.outDegree), objectByName.get(o.name).description])
      },
      {
        id: 'topReusable', kind: 'list',
        title: t('cbo.inventory.sections.topReusable.title'), description: t('cbo.inventory.sections.topReusable.description', { limit: TOP_REUSABLE_LIMIT }), emptyText: t('cbo.inventory.sections.topReusable.empty'),
        items: inventory.topReusable.map((o) => ({
          title: o.name,
          badge: t('cbo.inventory.badges.inDegree', { count: o.inDegree }), tone: 'blue',
          body: o.description,
          meta: [
            { label: t('cbo.inventory.columns.type'), value: typeLabel(o.type) },
            { label: t('cbo.inventory.columns.package'), value: o.package },
            { label: t('cbo.inventory.columns.outDegree'), value: String(o.outDegree) }
          ]
        }))
      },
      {
        id: 'unusedCandidates', kind: 'table',
        title: t('cbo.inventory.sections.unused.title'), description: t('cbo.inventory.sections.unused.description'), emptyText: t('cbo.inventory.sections.unused.empty'),
        columns: [{ label: t('cbo.inventory.columns.object') }, { label: t('cbo.inventory.columns.type') }, { label: t('cbo.inventory.columns.package') }, { label: t('cbo.inventory.columns.description') }],
        rows: inventory.unusedCandidates.map((o) => [{ text: o.name, mono: true }, typeLabel(o.type), o.package, o.description])
      },
      {
        id: 'isolatedCandidates', kind: 'table',
        title: t('cbo.inventory.sections.isolated.title'), description: t('cbo.inventory.sections.isolated.description'), emptyText: t('cbo.inventory.sections.isolated.empty'),
        columns: [{ label: t('cbo.inventory.columns.object') }, { label: t('cbo.inventory.columns.type') }, { label: t('cbo.inventory.columns.package') }, { label: t('cbo.inventory.columns.description') }],
        rows: inventory.isolatedCandidates.map((o) => [{ text: o.name, mono: true }, typeLabel(o.type), o.package, o.description])
      },
      {
        id: 'clues', kind: 'list',
        title: t('cbo.inventory.sections.clues.title'), description: t('cbo.inventory.sections.clues.description'), emptyText: t('cbo.inventory.sections.clues.empty'),
        items: clueItems
      },
      {
        id: 'boundary', kind: 'paragraph',
        title: t('cbo.inventory.sections.boundary.title'), description: t('cbo.inventory.sections.boundary.description'),
        paragraphs: [t('cbo.inventory.boundary.observed'), t('cbo.inventory.boundary.inferred'), t('cbo.inventory.boundary.limits')]
      }
    ],
    notices: [t('cbo.inventory.notices.snapshotOnly'), t('cbo.inventory.notices.candidatesInferred'), t('cbo.inventory.notices.limits')],
    snapshot: snapshotInfoOf(meta, reportId, sha256),
    inventory,
    resultSummary,
    warnings: []
  };
  return report;
}

export function buildRelationMapReport(snapshot, { t, meta, reportId, generatedAt, language, sha256 } = {}) {
  const graph = analyzeRelationGraph(snapshot);
  const c = graph.counts;
  const typeLabel = (type) => labelBy(t, 'cbo.types.', type);
  const kindLabel = (kind) => labelBy(t, 'cbo.relation.kinds.', kind);
  const groupLabel = (group) => labelBy(t, 'cbo.edgeGroups.', group);
  const provLabel = (prov) => labelBy(t, 'cbo.provenance.', prov);
  const provTone = (prov) => (prov === 'stated' ? 'blue' : 'amber');
  const impactLabel = (level) => labelBy(t, 'cbo.relation.impactLevels.', level);
  const impactTone = (level) => ({ high: 'amber', medium: 'blue', low: 'gray' }[level] || 'gray');
  const warnings = graph.display.truncated ? ['GRAPH_TRUNCATED'] : [];
  const topHubsSummary = graph.topHubs.map((h) => ({
    name: h.name, type: h.type, package: h.package, businessDegree: h.businessDegree, totalDegree: h.totalDegree,
    typingDegree: h.typingDegree, directDependents: h.directDependents, transitiveDependents: h.transitiveDependents,
    directDependencies: h.directDependencies, transitiveDependencies: h.transitiveDependencies, level: h.level
  }));
  const typingHubsSummary = graph.typingHubs.map((h) => ({ name: h.name, type: h.type, package: h.package, typingDegree: h.typingDegree, totalDegree: h.totalDegree }));
  const resultSummary = {
    counts: c,
    byType: Object.fromEntries(graph.byType.map((r) => [r.type, r.count])),
    byKind: Object.fromEntries(graph.byKind.map((r) => [r.kind, r.count])),
    byProvenance: graph.byProvenance,
    topHubs: topHubsSummary,
    typingHubs: typingHubsSummary,
    components: graph.components.map((cp) => ({ id: cp.id, size: cp.size, nodes: cp.nodes })),
    isolatedNodes: graph.isolatedNodes.map((n) => n.name),
    display: graph.display
  };
  const modes = { full: t('cbo.graphModes.full'), 'top-hubs': t('cbo.graphModes.top-hubs') };
  const sections = [
    {
      id: 'mdGraphNote', kind: 'paragraph', mdOnly: true,
      title: t('cbo.relation.mdGraph.title'),
      paragraphs: [t('cbo.relation.mdGraph.body', {
        shownNodes: graph.display.nodeCount, totalNodes: graph.display.totalNodes,
        shownEdges: graph.display.edgeCount, totalEdges: graph.display.totalEdges, mode: modes[graph.display.mode]
      })]
    },
    {
      id: 'nodeTypes', kind: 'table',
      title: t('cbo.relation.sections.nodeTypes.title'), description: t('cbo.relation.sections.nodeTypes.description'), emptyText: t('cbo.relation.sections.nodeTypes.empty'),
      columns: [{ label: t('cbo.relation.columns.type') }, { label: t('cbo.relation.columns.count') }],
      rows: graph.byType.map((r) => [typeLabel(r.type), String(r.count)])
    },
    {
      id: 'edgeKinds', kind: 'table',
      title: t('cbo.relation.sections.edgeKinds.title'), description: t('cbo.relation.sections.edgeKinds.description'), emptyText: t('cbo.relation.sections.edgeKinds.empty'),
      columns: [{ label: t('cbo.relation.columns.kind') }, { label: t('cbo.relation.columns.group') }, { label: t('cbo.relation.columns.count') }],
      rows: graph.byKind.map((r) => [{ text: r.kind + ' · ' + kindLabel(r.kind) }, groupLabel(KIND_GROUP[r.kind]), String(r.count)])
    },
    {
      id: 'provenance', kind: 'table',
      title: t('cbo.relation.sections.provenance.title'), description: t('cbo.relation.sections.provenance.description'), emptyText: t('cbo.relation.sections.provenance.empty'),
      columns: [{ label: t('cbo.relation.columns.provenance') }, { label: t('cbo.relation.columns.count') }],
      rows: ['stated', 'inferred'].map((p) => [{ badge: provLabel(p), tone: provTone(p) }, String(graph.byProvenance[p])])
    },
    {
      id: 'hubs', kind: 'table',
      title: t('cbo.relation.sections.hubs.title'), description: t('cbo.relation.sections.hubs.description', { limit: TOP_HUBS_LIMIT }), emptyText: t('cbo.relation.sections.hubs.empty'),
      columns: [
        { label: t('cbo.relation.columns.rank') }, { label: t('cbo.relation.columns.node') }, { label: t('cbo.relation.columns.type') },
        { label: t('cbo.relation.columns.package') }, { label: t('cbo.relation.columns.businessDegree') },
        { label: t('cbo.relation.columns.businessIn') }, { label: t('cbo.relation.columns.businessOut') }, { label: t('cbo.relation.columns.typingDegree') }
      ],
      rows: graph.topHubs.map((h, i) => [String(i + 1), { text: h.name, mono: true }, typeLabel(h.type), h.package, String(h.businessDegree), String(h.businessIn), String(h.businessOut), String(h.typingDegree)])
    },
    {
      id: 'typingHubs', kind: 'table',
      title: t('cbo.relation.sections.typingHubs.title'), description: t('cbo.relation.sections.typingHubs.description', { limit: TOP_TYPING_HUBS_LIMIT }), emptyText: t('cbo.relation.sections.typingHubs.empty'),
      columns: [
        { label: t('cbo.relation.columns.rank') }, { label: t('cbo.relation.columns.node') }, { label: t('cbo.relation.columns.type') },
        { label: t('cbo.relation.columns.package') }, { label: t('cbo.relation.columns.typingDegree') }, { label: t('cbo.relation.columns.totalDegree') }
      ],
      rows: graph.typingHubs.map((h, i) => [String(i + 1), { text: h.name, mono: true }, typeLabel(h.type), h.package, String(h.typingDegree), String(h.totalDegree)])
    },
    {
      id: 'impact', kind: 'list',
      title: t('cbo.relation.sections.impact.title'), description: t('cbo.relation.sections.impact.description'), emptyText: t('cbo.relation.sections.impact.empty'),
      items: graph.impactHints.map((h) => ({
        title: t('cbo.relation.impact.title', { name: h.name }),
        badge: impactLabel(h.level), tone: impactTone(h.level),
        body: t('cbo.relation.impact.body', {
          businessDegree: h.businessDegree, typingDegree: h.typingDegree,
          directDependents: h.directDependents, transitiveDependents: h.transitiveDependents,
          directDependencies: h.directDependencies, transitiveDependencies: h.transitiveDependencies
        }),
        meta: [
          { label: t('cbo.relation.columns.type'), value: typeLabel(h.type) },
          { label: t('cbo.relation.columns.package'), value: h.package }
        ]
      }))
    },
    {
      id: 'components', kind: 'table',
      title: t('cbo.relation.sections.components.title'), description: t('cbo.relation.sections.components.description'), emptyText: t('cbo.relation.sections.components.empty'),
      columns: [
        { label: t('cbo.relation.columns.component') }, { label: t('cbo.relation.columns.size') }, { label: t('cbo.relation.columns.nodes') },
        { label: t('cbo.relation.columns.edgeCount') }, { label: t('cbo.relation.columns.businessEdgeCount') }
      ],
      rows: graph.components.map((cp) => [{ text: cp.id, mono: true }, String(cp.size), cp.nodes.join('、'), String(cp.edgeCount), String(cp.businessEdgeCount)])
    },
    {
      id: 'isolated', kind: 'table',
      title: t('cbo.relation.sections.isolated.title'), description: t('cbo.relation.sections.isolated.description'), emptyText: t('cbo.relation.sections.isolated.empty'),
      columns: [{ label: t('cbo.relation.columns.node') }, { label: t('cbo.relation.columns.type') }, { label: t('cbo.relation.columns.package') }, { label: t('cbo.relation.columns.description') }],
      rows: graph.isolatedNodes.map((n) => [{ text: n.name, mono: true }, typeLabel(n.type), n.package, n.description])
    },
    {
      id: 'edges', kind: 'table',
      title: t('cbo.relation.sections.edges.title'), description: t('cbo.relation.sections.edges.description'), emptyText: t('cbo.relation.sections.edges.empty'),
      columns: [
        { label: t('cbo.relation.columns.from') }, { label: t('cbo.relation.columns.kind') }, { label: t('cbo.relation.columns.to') },
        { label: t('cbo.relation.columns.provenance') }, { label: t('cbo.relation.columns.group') }
      ],
      rows: graph.edges.map((e) => [
        { text: e.from, mono: true },
        { text: e.kind + ' · ' + kindLabel(e.kind) },
        { text: e.to, mono: true },
        { badge: provLabel(e.provenance), tone: provTone(e.provenance) },
        groupLabel(e.group)
      ])
    },
    {
      id: 'adjacency', kind: 'list',
      title: t('cbo.relation.sections.adjacency.title'), description: t('cbo.relation.sections.adjacency.description'), emptyText: t('cbo.relation.sections.adjacency.empty'),
      items: graph.adjacency.filter((a) => a.outgoing.length > 0 || a.incoming.length > 0).map((a) => ({
        title: a.name, badge: typeLabel(a.type), tone: 'gray',
        bullets: [
          ...a.outgoing.map((e) => t('cbo.relation.adjacency.outLine', { to: e.to, kind: e.kind, kindLabel: kindLabel(e.kind), provenance: provLabel(e.provenance) })),
          ...a.incoming.map((e) => t('cbo.relation.adjacency.inLine', { from: e.from, kind: e.kind, kindLabel: kindLabel(e.kind), provenance: provLabel(e.provenance) }))
        ],
        meta: [{ label: t('cbo.relation.columns.package'), value: a.package }]
      }))
    },
    {
      id: 'boundary', kind: 'paragraph',
      title: t('cbo.relation.sections.boundary.title'), description: t('cbo.relation.sections.boundary.description'),
      paragraphs: [
        t('cbo.relation.boundary.direction'), t('cbo.relation.boundary.hub'),
        t('cbo.relation.boundary.impact'), t('cbo.relation.boundary.display'), t('cbo.relation.boundary.limits')
      ]
    }
  ];
  const report = {
    schemaVersion: 1,
    kind: 'cbo-relation-map',
    id: reportId,
    language: language || 'zh-CN',
    generatedAt: generatedAt || null,
    title: t('cbo.relation.title'),
    subtitle: t('cbo.relation.subtitle'),
    verdict: t('cbo.relation.verdict', { nodes: c.nodes, edges: c.edges, hubs: c.topHubs }),
    tone: 'neutral',
    summary: t('cbo.relation.summary', {
      nodes: c.nodes, edges: c.edges, stated: c.stated, inferred: c.inferred, components: c.components,
      groups: c.connectedGroups, isolated: c.isolatedNodes, hubs: c.topHubs, typingHubs: c.typingHubs
    }),
    kpis: [
      { label: t('cbo.relation.kpis.nodes'), value: String(c.nodes), note: t('cbo.relation.kpis.nodesNote', { types: c.nodeTypes }) },
      { label: t('cbo.relation.kpis.edges'), value: String(c.edges), note: t('cbo.relation.kpis.edgesNote', { stated: c.stated, inferred: c.inferred }) },
      { label: t('cbo.relation.kpis.businessHubs'), value: String(c.topHubs), note: t('cbo.relation.kpis.businessHubsNote', { limit: TOP_HUBS_LIMIT }) },
      { label: t('cbo.relation.kpis.components'), value: String(c.components), note: t('cbo.relation.kpis.componentsNote', { groups: c.connectedGroups }) },
      { label: t('cbo.relation.kpis.isolated'), value: String(c.isolatedNodes), note: t('cbo.relation.kpis.isolatedNote') },
      { label: t('cbo.relation.kpis.inferred'), value: String(c.inferred), note: t('cbo.relation.kpis.inferredNote') }
    ],
    sections,
    notices: [t('cbo.relation.notices.snapshotOnly'), t('cbo.relation.notices.provenance'), t('cbo.relation.notices.impactInferred'), t('cbo.relation.notices.display')],
    snapshot: snapshotInfoOf(meta, reportId, sha256),
    graph,
    resultSummary,
    warnings
  };
  return report;
}
