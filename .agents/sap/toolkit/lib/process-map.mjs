import { CliError, normalizeSnapshotMeta } from './report-cli.mjs';
import { isIsoDate } from './fsutil.mjs';

// process-map v0.8.0：只读流程地图快照校验、适配性聚合与报告模型；不连接 SAP、不写 SAP。
export const PROCESS_MAP_VERSION = '0.8.0';
export const PROCESS_MAP_SNAPSHOT_VERSION = 1;
export const SAFE_REPORT_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$/;
export const NODE_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
export const CBO_NAME_PATTERN = /^[A-Za-z0-9_/$][A-Za-z0-9_/$.-]{0,79}$/;
export const LEVELS = Object.freeze(['L1', 'L2', 'L3', 'L4']);
export const LEVEL_DEPTH = Object.freeze({ L1: 1, L2: 2, L3: 3, L4: 4 });
export const FITS = Object.freeze(['fit', 'partial', 'gap', 'notAssessed']);
export const WARNING_CODES = Object.freeze([
  'MISSING_OWNER',
  'MISSING_SYSTEM',
  'DUPLICATE_CBO',
  'DUPLICATE_NODE_NAME',
  'GAP_WITHOUT_NOTE',
  'PARTIAL_WITHOUT_NOTE',
]);
export const REASON_CODES = Object.freeze(['GAP_PRESENT', 'PARTIAL_PRESENT', 'NOT_ASSESSED_PRESENT', 'DATA_WARNINGS']);
export const FIT_TONE = Object.freeze({ fit: 'green', partial: 'amber', gap: 'red', notAssessed: 'gray' });
export const FIT_RANK = Object.freeze({ gap: 0, partial: 1, notAssessed: 2, fit: 3 });
export const FIT_TO_PERCENT = Object.freeze({ fit: 'fitOfTotal', partial: 'partialOfTotal', gap: 'gapOfTotal', notAssessed: 'notAssessedOfTotal' });
export const MAX_NODES = 500;
export const MAX_EDGES = 1000;
export const MAX_CBO_PER_NODE = 100;
export const MAX_SYSTEMS_PER_NODE = 20;
export const MAX_LIST_ITEMS = 50;
export const DIAGRAM_NODE_LIMIT = 80;
export const FLOW_NODE_LIMIT = 60;

// 语言键映射：全部为完整常量键，避免动态拼接导致契约检查误判缺键。
export const FIT_LABEL_KEYS = Object.freeze({
  fit: 'processMap.fitLabels.fit',
  partial: 'processMap.fitLabels.partial',
  gap: 'processMap.fitLabels.gap',
  notAssessed: 'processMap.fitLabels.notAssessed',
});
export const FIT_CHART_KEYS = Object.freeze({
  fit: 'processMap.fitChart.fit',
  partial: 'processMap.fitChart.partial',
  gap: 'processMap.fitChart.gap',
  notAssessed: 'processMap.fitChart.notAssessed',
});
export const LEVEL_LABEL_KEYS = Object.freeze({
  L1: 'processMap.levels.L1',
  L2: 'processMap.levels.L2',
  L3: 'processMap.levels.L3',
  L4: 'processMap.levels.L4',
});
export const SUGGESTION_KEYS = Object.freeze({
  fit: 'processMap.disposition.suggestion.fit',
  partial: 'processMap.disposition.suggestion.partial',
  gap: 'processMap.disposition.suggestion.gap',
  notAssessed: 'processMap.disposition.suggestion.notAssessed',
});
export const WARNING_KEYS = Object.freeze({
  MISSING_OWNER: 'processMap.warnings.MISSING_OWNER',
  MISSING_SYSTEM: 'processMap.warnings.MISSING_SYSTEM',
  DUPLICATE_CBO: 'processMap.warnings.DUPLICATE_CBO',
  DUPLICATE_NODE_NAME: 'processMap.warnings.DUPLICATE_NODE_NAME',
  GAP_WITHOUT_NOTE: 'processMap.warnings.GAP_WITHOUT_NOTE',
  PARTIAL_WITHOUT_NOTE: 'processMap.warnings.PARTIAL_WITHOUT_NOTE',
});
export const SYNTHETIC_VALUE_KEYS = Object.freeze({ true: 'processMap.unconfirmed.syntheticValue.true', false: 'processMap.unconfirmed.syntheticValue.false' });
export const OVERVIEW_COLUMN_KEYS = Object.freeze(['processMap.columns.domain', 'processMap.columns.process', 'processMap.columns.nodeCount', 'processMap.columns.subLevels', 'processMap.columns.fitCount', 'processMap.columns.partialCount', 'processMap.columns.gapCount', 'processMap.columns.notAssessedCount', 'processMap.columns.cboCount', 'processMap.columns.owner', 'processMap.columns.systems']);
export const DETAIL_COLUMN_KEYS = Object.freeze(['processMap.columns.level', 'processMap.columns.nodeId', 'processMap.columns.name', 'processMap.columns.parent', 'processMap.columns.owner', 'processMap.columns.systems', 'processMap.columns.fit', 'processMap.columns.cboObjects', 'processMap.columns.description', 'processMap.columns.note']);
export const CBO_COLUMN_KEYS = Object.freeze(['processMap.columns.cboName', 'processMap.columns.cboNodeCount', 'processMap.columns.cboNodes', 'processMap.columns.cboLevels', 'processMap.columns.cboSystems', 'processMap.columns.worstFit']);
export const SYSTEM_COLUMN_KEYS = Object.freeze(['processMap.columns.systemName', 'processMap.columns.systemNodeCount', 'processMap.columns.systemNodes', 'processMap.columns.systemOwners', 'processMap.columns.systemFit', 'processMap.columns.worstFit']);

function isObj(value) { return Boolean(value) && typeof value === 'object' && !Array.isArray(value); }
function snapFail(message) { throw new CliError('INVALID_SNAPSHOT', message); }
function metaFail(message) { throw new CliError('INVALID_SNAPSHOT_META', message); }
function nodeFail(message) { throw new CliError('INVALID_NODE', message); }
function scopeFail(message) { throw new CliError('INVALID_SCOPE', message); }
function hierarchyFail(message) { throw new CliError('INVALID_HIERARCHY', message); }
function edgeFail(code, message) { throw new CliError(code, message); }

function requireRecord(value, where, fail) { if (!isObj(value)) fail(where + ' 必须是对象'); return value; }
function textField(value, where, max, fail, { optional = false } = {}) {
  if (value === undefined || value === null) {
    if (optional) return null;
    fail(where + ' 必须是非空字符串');
  }
  if (typeof value !== 'string') fail(where + ' 必须是字符串');
  const text = value.trim();
  if (!text) { if (optional) return null; fail(where + ' 必须是非空字符串'); }
  if (text.length > max) fail(where + ' 过长（最多 ' + max + ' 字符）');
  if (/[\u0000-\u001f\u007f]/.test(text)) fail(where + ' 不能包含控制字符');
  return text;
}

function normalizeMeta(rawMeta, sha256) {
  if (!isObj(rawMeta)) metaFail('快照缺少 meta 对象');
  if (typeof rawMeta.id !== 'string') metaFail('meta.id 必须是字符串（2–64 位安全字符）');
  if (rawMeta.synthetic !== true && rawMeta.synthetic !== false) metaFail('meta.synthetic 必须显式填写 true 或 false');
  const base = normalizeSnapshotMeta(rawMeta, sha256);
  for (const key of ['capturedAt', 'source']) {
    if (rawMeta[key] !== undefined && rawMeta[key] !== null && (typeof rawMeta[key] !== 'string' || !rawMeta[key].trim())) metaFail('meta.' + key + ' 必须是非空字符串或省略');
  }
  let asOf = null;
  if (rawMeta.asOf !== undefined && rawMeta.asOf !== null) {
    if (!isIsoDate(rawMeta.asOf)) metaFail('meta.asOf 必须是有效 YYYY-MM-DD 日期');
    asOf = rawMeta.asOf;
  }
  let system = null;
  if (rawMeta.system !== undefined && rawMeta.system !== null) {
    if (typeof rawMeta.system === 'string') system = rawMeta.system;
    else if (isObj(rawMeta.system)) system = rawMeta.system;
    else metaFail('meta.system 必须是字符串或对象');
  }
  return { ...base, capturedAt: rawMeta.capturedAt ? rawMeta.capturedAt.trim() : null, source: rawMeta.source ? rawMeta.source.trim() : null, system, asOf };
}

function compareName(a, b) {
  const x = String(a).toLowerCase(); const y = String(b).toLowerCase();
  return x < y ? -1 : x > y ? 1 : 0;
}

function stringList(value, where, { maxItems, maxLen, fail, pattern, patternMessage }) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) fail(where + ' 必须是字符串数组');
  if (value.length > maxItems) fail(where + ' 最多 ' + maxItems + ' 项');
  const out = []; const seen = new Set();
  for (const [index, raw] of value.entries()) {
    const text = textField(raw, where + '[' + index + ']', maxLen, fail);
    if (pattern && !pattern.test(text)) fail(where + '[' + index + '] ' + patternMessage);
    if (!seen.has(text)) { seen.add(text); out.push(text); }
  }
  return out;
}

// 汇总某个节点的子树统计（含自身），用于流程总览与汇总行。
function aggregateSubtrees(nodes, treeOrder) {
  const agg = new Map();
  for (const node of nodes) {
    const byLevel = { L1: 0, L2: 0, L3: 0, L4: 0 };
    const byFit = { fit: 0, partial: 0, gap: 0, notAssessed: 0 };
    byLevel[node.level] = 1; byFit[node.fit] = 1;
    agg.set(node.id, {
      nodeCount: 1, byLevel, byFit,
      cbo: new Map(node.cboObjects.map((name) => [name.toLowerCase(), name])),
      systems: new Map(node.systems.map((name) => [name.toLowerCase(), name])),
    });
  }
  for (let index = treeOrder.length - 1; index >= 0; index -= 1) {
    const node = treeOrder[index];
    if (!node.parent) continue;
    const child = agg.get(node.id); const parent = agg.get(node.parent);
    parent.nodeCount += child.nodeCount;
    for (const level of LEVELS) parent.byLevel[level] += child.byLevel[level];
    for (const fit of FITS) parent.byFit[fit] += child.byFit[fit];
    for (const [key, name] of child.cbo) if (!parent.cbo.has(key)) parent.cbo.set(key, name);
    for (const [key, name] of child.systems) if (!parent.systems.has(key)) parent.systems.set(key, name);
  }
  return agg;
}

function statsFromAgg(agg, node, domain) {
  return {
    domainId: domain.id, domainName: domain.name,
    processId: node ? node.id : null, processName: node ? node.name : null,
    fit: (node || domain).fit, owner: (node || domain).owner,
    nodeCount: agg.nodeCount, byLevel: agg.byLevel, byFit: agg.byFit,
    cboCount: agg.cbo.size, systems: [...agg.systems.values()],
  };
}

export function analyzeProcessMap(snapshot, { t, sha256 = '' } = {}) {
  if (typeof t !== 'function') throw new Error('process-map 需要注入语言翻译函数 t');
  if (!isObj(snapshot)) snapFail('快照顶层必须是 JSON 对象');
  if (snapshot.schemaVersion !== PROCESS_MAP_SNAPSHOT_VERSION) throw new CliError('UNSUPPORTED_SNAPSHOT_VERSION', '仅支持 schemaVersion: 1 的流程地图快照');
  if (!isObj(snapshot.meta)) metaFail('快照缺少 meta 对象');
  const meta = normalizeMeta(snapshot.meta, sha256);

  // scope
  if (!isObj(snapshot.scope)) scopeFail('快照缺少 scope 对象（至少包含 module）');
  const module = textField(snapshot.scope.module, 'scope.module', 32, scopeFail);
  const processName = textField(snapshot.scope.processName, 'scope.processName', 120, scopeFail, { optional: true });
  const scope = { module, processName };

  // nodes
  if (!Array.isArray(snapshot.nodes) || snapshot.nodes.length === 0) throw new CliError('NO_NODES', 'nodes 必须是非空数组（至少包含 L1 流程域节点）');
  if (snapshot.nodes.length > MAX_NODES) throw new CliError('SNAPSHOT_TOO_LARGE', '节点数超过上限 ' + MAX_NODES + '（当前 ' + snapshot.nodes.length + '）');
  const warningBuckets = Object.fromEntries(WARNING_CODES.map((code) => [code, []]));
  const addWarning = (code, context) => { warningBuckets[code].push({ code, ...context, message: t(WARNING_KEYS[code], context) }); };
  const nodeMap = new Map();
  const nodes = [];
  for (const [index, raw] of snapshot.nodes.entries()) {
    const where = 'nodes[' + index + ']';
    requireRecord(raw, where, nodeFail);
    const id = textField(raw.id, where + '.id', 64, nodeFail);
    if (!NODE_ID_PATTERN.test(id)) nodeFail(where + '.id 需为 1–64 位字母、数字、点、下划线或连字符，并以字母或数字开头');
    if (nodeMap.has(id)) throw new CliError('DUPLICATE_NODE', where + '.id 重复: ' + id);
    const name = textField(raw.name, where + '.name', 200, nodeFail);
    if (!LEVELS.includes(raw.level)) nodeFail(where + '.level 必须是 L1、L2、L3 或 L4');
    if (!FITS.includes(raw.fit)) nodeFail(where + '.fit 必须是 fit、partial、gap 或 notAssessed');
    let parent = null;
    if (raw.parent !== undefined && raw.parent !== null) {
      parent = textField(raw.parent, where + '.parent', 64, nodeFail);
      if (!NODE_ID_PATTERN.test(parent)) nodeFail(where + '.parent 需为合法的节点 ID（1–64 位安全字符）');
    }
    const owner = textField(raw.owner, where + '.owner', 100, nodeFail, { optional: true });
    const system = textField(raw.system, where + '.system', 100, nodeFail, { optional: true });
    const rawSystems = stringList(raw.systems, where + '.systems', { maxItems: MAX_SYSTEMS_PER_NODE, maxLen: 100, fail: nodeFail });
    const systems = []; const systemSeen = new Set();
    for (const item of [system, ...rawSystems]) {
      if (!item) continue;
      const key = item.toLowerCase();
      if (!systemSeen.has(key)) { systemSeen.add(key); systems.push(item); }
    }
    const description = textField(raw.description, where + '.description', 500, nodeFail, { optional: true });
    const note = textField(raw.note, where + '.note', 500, nodeFail, { optional: true });
    let cboObjects = [];
    if (raw.cboObjects !== undefined && raw.cboObjects !== null) {
      if (!Array.isArray(raw.cboObjects)) nodeFail(where + '.cboObjects 必须是字符串数组');
      if (raw.cboObjects.length > MAX_CBO_PER_NODE) nodeFail(where + '.cboObjects 最多 ' + MAX_CBO_PER_NODE + ' 项');
      const seen = new Map();
      for (const [cIndex, rawCbo] of raw.cboObjects.entries()) {
        const cbo = textField(rawCbo, where + '.cboObjects[' + cIndex + ']', 80, nodeFail);
        if (!CBO_NAME_PATTERN.test(cbo)) nodeFail(where + '.cboObjects[' + cIndex + '] 需为 1–80 位字母、数字、下划线、斜杠、美元符号、点或连字符，且以字母、数字、下划线、斜杠或美元符号开头');
        const key = cbo.toLowerCase();
        const existing = seen.get(key);
        if (existing) existing.count += 1; else seen.set(key, { name: cbo, count: 1 });
      }
      cboObjects = [...seen.values()].map((item) => item.name);
      for (const item of seen.values()) if (item.count > 1) addWarning('DUPLICATE_CBO', { nodeId: id, cbo: item.name, count: item.count });
    }
    const inputs = stringList(raw.inputs, where + '.inputs', { maxItems: MAX_LIST_ITEMS, maxLen: 200, fail: nodeFail });
    const outputs = stringList(raw.outputs, where + '.outputs', { maxItems: MAX_LIST_ITEMS, maxLen: 200, fail: nodeFail });
    const controls = stringList(raw.controls, where + '.controls', { maxItems: MAX_LIST_ITEMS, maxLen: 200, fail: nodeFail });
    const node = {
      id, name, level: raw.level, parent, owner, system, systems, description, fit: raw.fit,
      cboObjects, inputs, outputs, controls, note, children: [], order: -1, depth: LEVEL_DEPTH[raw.level] - 1,
    };
    nodes.push(node); nodeMap.set(id, node);
  }

  // 层级校验：根必须为 L1；L2–L4 的 parent 必须存在且层级恰为上一级；禁止自引用与循环。
  for (const node of nodes) {
    if (node.level === 'L1') {
      if (node.parent !== null) hierarchyFail('L1 流程域节点不能提供 parent: ' + node.id);
      continue;
    }
    if (node.parent === null) hierarchyFail(node.level + ' 节点必须提供 parent: ' + node.id);
    if (node.parent === node.id) hierarchyFail('节点不能将自身作为 parent: ' + node.id);
    const parent = nodeMap.get(node.parent);
    if (!parent) hierarchyFail('节点 ' + node.id + ' 的 parent 不存在: ' + node.parent);
    const expectedParentLevel = LEVELS[LEVEL_DEPTH[node.level] - 2];
    if (parent.level !== expectedParentLevel) hierarchyFail('节点 ' + node.id + ' 为 ' + node.level + '，其 parent 必须为 ' + expectedParentLevel + '，实际为 ' + parent.level + ': ' + node.parent);
  }
  for (const node of nodes) {
    const seen = new Set(); let cursor = node;
    while (cursor.parent !== null) {
      if (seen.has(cursor.id)) hierarchyFail('parent 引用形成循环: ' + node.id);
      seen.add(cursor.id);
      const next = nodeMap.get(cursor.parent);
      if (!next) break;
      cursor = next;
    }
  }

  for (const node of nodes) {
    if (node.parent !== null) {
      const parent = nodeMap.get(node.parent);
      if (parent) parent.children.push(node.id);
    }
  }
  const roots = nodes.filter((node) => node.parent === null);
  const treeOrder = [];
  const visit = (id) => {
    const node = nodeMap.get(id);
    node.order = treeOrder.length;
    treeOrder.push(node);
    for (const childId of node.children) visit(childId);
  };
  for (const root of roots) visit(root.id);
  if (treeOrder.length !== nodes.length) hierarchyFail('存在未挂接到 L1 流程域的节点，层级结构不完整');

  // 数据质量警告（按固定规则码顺序汇总）。
  for (const node of treeOrder) if (!node.owner) addWarning('MISSING_OWNER', { nodeId: node.id, name: node.name });
  for (const node of treeOrder) if (node.systems.length === 0) addWarning('MISSING_SYSTEM', { nodeId: node.id, name: node.name });
  const siblingGroups = new Map();
  for (const node of treeOrder) {
    const key = (node.parent || '') + '|' + node.name.toLowerCase();
    if (!siblingGroups.has(key)) siblingGroups.set(key, []);
    siblingGroups.get(key).push(node.id);
  }
  for (const ids of siblingGroups.values()) {
    if (ids.length > 1) {
      const first = nodeMap.get(ids[0]);
      addWarning('DUPLICATE_NODE_NAME', { name: first.name, nodeIds: ids });
    }
  }
  for (const node of treeOrder) if (node.fit === 'gap' && !node.note) addWarning('GAP_WITHOUT_NOTE', { nodeId: node.id, name: node.name });
  for (const node of treeOrder) if (node.fit === 'partial' && !node.note) addWarning('PARTIAL_WITHOUT_NOTE', { nodeId: node.id, name: node.name });
  const warnings = WARNING_CODES.flatMap((code) => warningBuckets[code]);
  const warningCodes = WARNING_CODES.filter((code) => warningBuckets[code].length > 0);

  // edges：流程顺序连接（from 先于 to），校验端点、重复、自环与有向循环。
  const edges = [];
  if (snapshot.edges !== undefined && snapshot.edges !== null) {
    if (!Array.isArray(snapshot.edges)) edgeFail('INVALID_EDGE', 'edges 必须是数组');
    if (snapshot.edges.length > MAX_EDGES) throw new CliError('SNAPSHOT_TOO_LARGE', 'edges 超过上限 ' + MAX_EDGES + '（当前 ' + snapshot.edges.length + '）');
    const pairSeen = new Set();
    for (const [index, raw] of snapshot.edges.entries()) {
      const where = 'edges[' + index + ']';
      requireRecord(raw, where, (message) => edgeFail('INVALID_EDGE', message));
      const from = textField(raw.from, where + '.from', 64, (message) => edgeFail('INVALID_EDGE', message));
      const to = textField(raw.to, where + '.to', 64, (message) => edgeFail('INVALID_EDGE', message));
      if (from === to) edgeFail('INVALID_EDGE', where + ' 不能连接节点自身: ' + from);
      const pairKey = from + '\u0000' + to;
      if (pairSeen.has(pairKey)) edgeFail('DUPLICATE_EDGE', where + ' 重复的 from→to 边: ' + from + ' → ' + to);
      pairSeen.add(pairKey);
      if (!nodeMap.has(from)) edgeFail('UNKNOWN_EDGE_NODE', where + '.from 引用未知节点: ' + from);
      if (!nodeMap.has(to)) edgeFail('UNKNOWN_EDGE_NODE', where + '.to 引用未知节点: ' + to);
      const label = textField(raw.label, where + '.label', 80, (message) => edgeFail('INVALID_EDGE', message), { optional: true });
      edges.push({ from, to, label });
    }
    const indegree = new Map(nodes.map((node) => [node.id, 0]));
    const adjacency = new Map(nodes.map((node) => [node.id, []]));
    for (const edge of edges) { adjacency.get(edge.from).push(edge.to); indegree.set(edge.to, indegree.get(edge.to) + 1); }
    const queue = nodes.filter((node) => indegree.get(node.id) === 0).map((node) => node.id);
    let head = 0; let visited = 0;
    while (head < queue.length) {
      const id = queue[head]; head += 1; visited += 1;
      for (const next of adjacency.get(id)) {
        const remaining = indegree.get(next) - 1; indegree.set(next, remaining);
        if (remaining === 0) queue.push(next);
      }
    }
    if (visited !== nodes.length) edgeFail('EDGE_CYCLE', 'edges 形成有向循环，无法确定流程顺序；请移除循环边后重试');
  }
  // 流程链顺序：仅取边涉及的节点，按节点声明顺序（层级树先序）作为同层平局决胜，做稳定拓扑排序。
  const participants = new Set();
  for (const edge of edges) { participants.add(edge.from); participants.add(edge.to); }
  const pIndegree = new Map([...participants].map((id) => [id, 0]));
  const pAdjacency = new Map([...participants].map((id) => [id, []]));
  for (const edge of edges) { pAdjacency.get(edge.from).push(edge.to); pIndegree.set(edge.to, pIndegree.get(edge.to) + 1); }
  const byOrder = (a, b) => nodeMap.get(a).order - nodeMap.get(b).order;
  const available = [...participants].filter((id) => pIndegree.get(id) === 0).sort(byOrder);
  const flowOrder = [];
  while (available.length) {
    const id = available.shift();
    flowOrder.push(id);
    for (const next of pAdjacency.get(id)) {
      const remaining = pIndegree.get(next) - 1; pIndegree.set(next, remaining);
      if (remaining === 0) { available.push(next); available.sort(byOrder); }
    }
  }

  // KPI 与计数
  const byLevel = { L1: 0, L2: 0, L3: 0, L4: 0 };
  const byFit = { fit: 0, partial: 0, gap: 0, notAssessed: 0 };
  for (const node of nodes) { byLevel[node.level] += 1; byFit[node.fit] += 1; }
  const total = nodes.length;
  const assessed = byFit.fit + byFit.partial + byFit.gap;
  const ratio = (numerator, denominator) => (denominator > 0 ? Math.round((numerator / denominator) * 10000) / 10000 : null);

  // CBO 对象映射（不区分大小写归并，显示首次出现写法）
  const cboMap = new Map();
  for (const node of treeOrder) {
    for (const name of node.cboObjects) {
      const key = name.toLowerCase();
      let entry = cboMap.get(key);
      if (!entry) { entry = { name, nodeIds: [], levels: [], systems: [], byFit: { fit: 0, partial: 0, gap: 0, notAssessed: 0 } }; cboMap.set(key, entry); }
      if (!entry.nodeIds.includes(node.id)) {
        entry.nodeIds.push(node.id); entry.byFit[node.fit] += 1;
        if (!entry.levels.includes(node.level)) { entry.levels.push(node.level); entry.levels.sort((a, b) => LEVELS.indexOf(a) - LEVELS.indexOf(b)); }
        for (const item of node.systems) if (!entry.systems.includes(item)) entry.systems.push(item);
      }
    }
  }
  const worstFitOf = (counts) => FITS.slice().sort((a, b) => FIT_RANK[a] - FIT_RANK[b]).find((fit) => counts[fit] > 0) || null;
  const cboMapping = [...cboMap.values()].map((entry) => ({ ...entry, nodeCount: entry.nodeIds.length, worstFit: worstFitOf(entry.byFit) }));
  cboMapping.sort((a, b) => (FIT_RANK[a.worstFit] - FIT_RANK[b.worstFit]) || (b.nodeCount - a.nodeCount) || compareName(a.name, b.name));
  let cboAssignments = 0; let nodesWithCbo = 0;
  for (const node of nodes) { cboAssignments += node.cboObjects.length; if (node.cboObjects.length > 0) nodesWithCbo += 1; }

  // 系统映射
  const systemMap = new Map();
  for (const node of treeOrder) {
    for (const name of node.systems) {
      const key = name.toLowerCase();
      let entry = systemMap.get(key);
      if (!entry) { entry = { name, nodeIds: [], owners: [], levels: [], byFit: { fit: 0, partial: 0, gap: 0, notAssessed: 0 } }; systemMap.set(key, entry); }
      if (!entry.nodeIds.includes(node.id)) {
        entry.nodeIds.push(node.id); entry.byFit[node.fit] += 1;
        if (!entry.levels.includes(node.level)) { entry.levels.push(node.level); entry.levels.sort((a, b) => LEVELS.indexOf(a) - LEVELS.indexOf(b)); }
        if (node.owner && !entry.owners.includes(node.owner)) entry.owners.push(node.owner);
      }
    }
  }
  const systemMapping = [...systemMap.values()].map((entry) => ({ ...entry, nodeCount: entry.nodeIds.length, worstFit: worstFitOf(entry.byFit) }));
  systemMapping.sort((a, b) => (FIT_RANK[a.worstFit] - FIT_RANK[b.worstFit]) || (b.nodeCount - a.nodeCount) || compareName(a.name, b.name));
  const nodesWithSystem = nodes.filter((node) => node.systems.length > 0).length;
  const ownerSet = new Set(); let nodesWithOwner = 0;
  for (const node of nodes) if (node.owner) { ownerSet.add(node.owner); nodesWithOwner += 1; }

  // 流程总览：每个 L2 一行（统计其子树）；若某 L1 没有 L2 子节点，则回退为该 L1 一行。
  const agg = aggregateSubtrees(nodes, treeOrder);
  const overview = [];
  for (const root of roots) {
    const l2Children = root.children.map((id) => nodeMap.get(id)).filter((node) => node.level === 'L2');
    if (l2Children.length === 0) overview.push(statsFromAgg(agg.get(root.id), null, root));
    else for (const process of l2Children) overview.push(statsFromAgg(agg.get(process.id), process, root));
  }

  // 结论与稳定排序的处置节点
  const gapNodeIds = treeOrder.filter((node) => node.fit === 'gap').map((node) => node.id);
  const partialNodeIds = treeOrder.filter((node) => node.fit === 'partial').map((node) => node.id);
  const notAssessedNodeIds = treeOrder.filter((node) => node.fit === 'notAssessed').map((node) => node.id);
  const reasonCodes = [];
  if (gapNodeIds.length > 0) reasonCodes.push('GAP_PRESENT');
  if (partialNodeIds.length > 0) reasonCodes.push('PARTIAL_PRESENT');
  if (notAssessedNodeIds.length > 0) reasonCodes.push('NOT_ASSESSED_PRESENT');
  if (warnings.length > 0) reasonCodes.push('DATA_WARNINGS');
  const tone = gapNodeIds.length > 0 ? 'red' : (partialNodeIds.length > 0 || notAssessedNodeIds.length > 0 || warnings.length > 0) ? 'amber' : 'green';
  const verdictContext = { gap: byFit.gap, partial: byFit.partial, notAssessed: byFit.notAssessed, warnings: warnings.length, fit: byFit.fit, total };
  const verdict = tone === 'red' ? t('processMap.verdict.red', verdictContext) : tone === 'amber' ? t('processMap.verdict.amber', verdictContext) : t('processMap.verdict.green', verdictContext);

  const resultSummary = {
    counts: {
      nodes: { total, byLevel, byFit, assessed, fit: byFit.fit, partial: byFit.partial, gaps: byFit.gap, notAssessed: byFit.notAssessed },
      cbo: { distinct: cboMapping.length, assignments: cboAssignments, nodesWithCbo },
      systems: { distinct: systemMapping.length, nodesWithSystem },
      owners: { distinct: ownerSet.size, nodesWithOwner },
      edges: { total: edges.length, flowNodes: flowOrder.length },
      warnings: { total: warnings.length, codes: warningCodes },
    },
    ratios: {
      fitOfTotal: ratio(byFit.fit, total),
      fitOfAssessed: ratio(byFit.fit, assessed),
      assessedOfTotal: ratio(assessed, total),
      partialOfTotal: ratio(byFit.partial, total),
      gapOfTotal: ratio(byFit.gap, total),
      notAssessedOfTotal: ratio(byFit.notAssessed, total),
    },
    reasonCodes,
    gapNodeIds, partialNodeIds, notAssessedNodeIds,
    snapshotSynthetic: meta.synthetic,
    snapshotSha256: sha256,
  };

  // HTML 图示范围（截断只影响 SVG 图示；Markdown/JSON 保留全部节点）
  const shownNodeIds = treeOrder.slice(0, DIAGRAM_NODE_LIMIT).map((node) => node.id);
  const flowShownNodeIds = flowOrder.slice(0, FLOW_NODE_LIMIT);
  const flowShownSet = new Set(flowShownNodeIds);
  const diagram = {
    nodeLimit: DIAGRAM_NODE_LIMIT, shownNodeIds, totalNodes: total, truncated: total > DIAGRAM_NODE_LIMIT,
    flowNodeLimit: FLOW_NODE_LIMIT, flowShownNodeIds, flowTotalNodes: flowOrder.length, flowTruncated: flowOrder.length > FLOW_NODE_LIMIT,
    flowEdgesShown: edges.filter((edge) => flowShownSet.has(edge.from) && flowShownSet.has(edge.to)).length,
  };

  return { meta, scope, nodes, edges, roots: roots.map((node) => node.id), treeOrder: treeOrder.map((node) => node.id), flowOrder, overview, cboMapping, systemMapping, warnings, warningCodes, resultSummary, tone, verdict, diagram };
}

function percentText(t, value) { return value === null ? t('processMap.emptyValue') : (Math.round(value * 1000) / 10) + '%'; }

export function buildProcessMapReport(analysis, { t, generatedAt, language = 'zh-CN', reportId } = {}) {
  if (typeof t !== 'function') throw new Error('process-map 需要注入语言翻译函数 t');
  if (!analysis || typeof analysis !== 'object') throw new Error('process-map 需要分析结果');
  const a = analysis; const rs = a.resultSummary; const counts = rs.counts;
  const id = reportId || a.meta.id;
  if (!SAFE_REPORT_ID.test(id)) throw new CliError('INVALID_ID', '报告 id 需为 2–64 位字母、数字、点、下划线或连字符，并以字母或数字开头');
  const nodeMap = new Map(a.nodes.map((node) => [node.id, node]));
  const treeNodes = a.treeOrder.map((nodeId) => nodeMap.get(nodeId));
  const fitLabel = (fit) => t(FIT_LABEL_KEYS[fit] || FIT_LABEL_KEYS.notAssessed);
  const levelLabel = (level) => t(LEVEL_LABEL_KEYS[level]);
  const systemsText = (node) => node.systems.join('、') || t('processMap.emptyValue');
  const idsText = (ids) => (ids.length ? ids.join('、') : t('processMap.emptyValue'));
  const pct = (value) => percentText(t, value);

  const summary = t('processMap.summary', {
    snapshotId: a.meta.id, module: a.scope.module, total: counts.nodes.total,
    fit: counts.nodes.fit, partial: counts.nodes.partial, gap: counts.nodes.gaps, notAssessed: counts.nodes.notAssessed,
    cbo: counts.cbo.distinct, warnings: counts.warnings.total,
  });

  const kpis = [
    { label: t('processMap.kpis.nodes.label'), value: String(counts.nodes.total), note: t('processMap.kpis.nodes.note', { l1: counts.nodes.byLevel.L1, l2: counts.nodes.byLevel.L2, l3: counts.nodes.byLevel.L3, l4: counts.nodes.byLevel.L4, total: counts.nodes.total }) },
    { label: t('processMap.kpis.fit.label'), value: String(counts.nodes.fit), note: t('processMap.kpis.fit.note', { fitOfTotal: pct(rs.ratios.fitOfTotal), fitOfAssessed: pct(rs.ratios.fitOfAssessed), assessed: counts.nodes.assessed }) },
    { label: t('processMap.kpis.partial.label'), value: String(counts.nodes.partial), note: t('processMap.kpis.partial.note', { partialOfTotal: pct(rs.ratios.partialOfTotal) }) },
    { label: t('processMap.kpis.gap.label'), value: String(counts.nodes.gaps), note: t('processMap.kpis.gap.note', { gapOfTotal: pct(rs.ratios.gapOfTotal) }) },
    { label: t('processMap.kpis.notAssessed.label'), value: String(counts.nodes.notAssessed), note: t('processMap.kpis.notAssessed.note', { notAssessedOfTotal: pct(rs.ratios.notAssessedOfTotal) }) },
    { label: t('processMap.kpis.cbo.label'), value: String(counts.cbo.distinct), note: t('processMap.kpis.cbo.note', { distinct: counts.cbo.distinct, assignments: counts.cbo.assignments, nodesWithCbo: counts.cbo.nodesWithCbo }) },
    { label: t('processMap.kpis.edges.label'), value: String(counts.edges.total), note: t('processMap.kpis.edges.note', { total: counts.edges.total, flowNodes: counts.edges.flowNodes }) },
    { label: t('processMap.kpis.warnings.label'), value: String(counts.warnings.total), note: t('processMap.kpis.warnings.note') },
  ];

  // 流程总览表
  const overviewRows = a.overview.map((row) => [
    { text: row.domainName, sub: row.domainId },
    row.processName ? { text: row.processName, sub: row.processId } : { text: t('processMap.emptyValue') },
    String(row.nodeCount),
    row.byLevel.L3 + ' / ' + row.byLevel.L4,
    String(row.byFit.fit), String(row.byFit.partial), String(row.byFit.gap), String(row.byFit.notAssessed),
    String(row.cboCount),
    row.owner || t('processMap.notProvided'),
    row.systems.length ? row.systems.join('、') : t('processMap.emptyValue'),
  ]);

  // 流程明细表（L2 / L3 / L4）
  const detailRows = treeNodes.filter((node) => node.level !== 'L1').map((node) => {
    const parent = node.parent ? nodeMap.get(node.parent) : null;
    return [
      levelLabel(node.level),
      { text: node.id, mono: true, nowrap: true },
      node.name,
      parent ? { text: parent.name, sub: parent.id } : t('processMap.emptyValue'),
      node.owner || t('processMap.notProvided'),
      systemsText(node),
      { badge: fitLabel(node.fit), tone: FIT_TONE[node.fit] },
      { text: node.cboObjects.join('、') || t('processMap.emptyValue'), mono: node.cboObjects.length > 0 },
      node.description || t('processMap.emptyValue'),
      node.note || t('processMap.emptyValue'),
    ];
  });

  // Gap 与处置清单：gap → partial → notAssessed → fit，保持层级树先序为平局顺序。
  const dispositionNodes = treeNodes.slice().sort((left, right) => (FIT_RANK[left.fit] - FIT_RANK[right.fit]) || (left.order - right.order));
  const disposition = dispositionNodes.map((node) => ({
    nodeId: node.id, name: node.name, level: node.level, fit: node.fit, parentId: node.parent,
    owner: node.owner, systems: node.systems.slice(), cboObjects: node.cboObjects.slice(), note: node.note,
    suggestion: t(SUGGESTION_KEYS[node.fit]),
  }));
  const dispositionItems = dispositionNodes.map((node) => {
    const parent = node.parent ? nodeMap.get(node.parent) : null;
    const bullets = [];
    if (node.description && node.note) bullets.push(t('processMap.disposition.noteLabel') + '：' + node.note);
    bullets.push(t(SUGGESTION_KEYS[node.fit]));
    return {
      title: levelLabel(node.level) + ' · ' + node.name,
      badge: fitLabel(node.fit), tone: FIT_TONE[node.fit],
      body: node.description || node.note || t('processMap.disposition.noDetail'),
      bullets,
      meta: [
        { label: t('processMap.columns.nodeId'), value: node.id },
        { label: t('processMap.columns.parent'), value: parent ? parent.name + ' (' + parent.id + ')' : t('processMap.emptyValue') },
        { label: t('processMap.columns.owner'), value: node.owner || t('processMap.notProvided') },
        { label: t('processMap.columns.systems'), value: node.systems.join('、') || t('processMap.notProvided') },
        { label: t('processMap.columns.cboObjects'), value: node.cboObjects.join('、') || t('processMap.emptyValue') },
      ],
    };
  });

  // CBO / 系统对应表
  const cboRows = a.cboMapping.map((entry) => [
    { text: entry.name, mono: true, nowrap: true },
    String(entry.nodeCount),
    { text: entry.nodeIds.map((nodeId) => nodeId + ' · ' + nodeMap.get(nodeId).name).join('；') },
    entry.levels.map(levelLabel).join('、'),
    entry.systems.length ? entry.systems.join('、') : t('processMap.emptyValue'),
    { badge: fitLabel(entry.worstFit), tone: FIT_TONE[entry.worstFit] },
  ]);
  const systemRows = a.systemMapping.map((entry) => [
    { text: entry.name, mono: true },
    String(entry.nodeCount),
    { text: entry.nodeIds.map((nodeId) => nodeId + ' · ' + nodeMap.get(nodeId).name).join('；') },
    entry.owners.length ? entry.owners.join('、') : t('processMap.emptyValue'),
    t('processMap.fitChart.fit') + ' ' + entry.byFit.fit + ' · ' + t('processMap.fitChart.partial') + ' ' + entry.byFit.partial + ' · ' + t('processMap.fitChart.gap') + ' ' + entry.byFit.gap + ' · ' + t('processMap.fitChart.notAssessed') + ' ' + entry.byFit.notAssessed,
    { badge: fitLabel(entry.worstFit), tone: FIT_TONE[entry.worstFit] },
  ]);

  const warningItems = a.warnings.map((warning) => ({ title: warning.code, badge: t('processMap.warningBadge'), tone: 'amber', body: warning.message }));

  // 未确认项与边界
  const missingOwnerIds = treeNodes.filter((node) => !node.owner).map((node) => node.id);
  const missingSystemIds = treeNodes.filter((node) => node.systems.length === 0).map((node) => node.id);
  const unconfirmedParagraphs = [
    t('processMap.unconfirmed.scope', {
      id: a.meta.id, module: a.scope.module, processName: a.scope.processName || t('processMap.notProvided'),
      asOf: a.meta.asOf || t('processMap.notProvided'), source: a.meta.source || t('processMap.notProvided'),
      capturedAt: a.meta.capturedAt || t('processMap.notProvided'), synthetic: t(SYNTHETIC_VALUE_KEYS[String(a.meta.synthetic)]),
    }),
    t('processMap.unconfirmed.assessment', {
      total: counts.nodes.total, l1: counts.nodes.byLevel.L1, l2: counts.nodes.byLevel.L2, l3: counts.nodes.byLevel.L3, l4: counts.nodes.byLevel.L4,
      fit: counts.nodes.fit, partial: counts.nodes.partial, gap: counts.nodes.gaps, notAssessed: counts.nodes.notAssessed,
      fitOfTotal: pct(rs.ratios.fitOfTotal), fitOfAssessed: pct(rs.ratios.fitOfAssessed), assessed: counts.nodes.assessed,
    }),
  ];
  if (a.resultSummary.notAssessedNodeIds.length > 0) unconfirmedParagraphs.push(t('processMap.unconfirmed.notAssessed', { count: a.resultSummary.notAssessedNodeIds.length, ids: idsText(a.resultSummary.notAssessedNodeIds) }));
  else unconfirmedParagraphs.push(t('processMap.unconfirmed.notAssessedNone'));
  if (missingOwnerIds.length > 0) unconfirmedParagraphs.push(t('processMap.unconfirmed.missingOwner', { count: missingOwnerIds.length, ids: idsText(missingOwnerIds) }));
  if (missingSystemIds.length > 0) unconfirmedParagraphs.push(t('processMap.unconfirmed.missingSystem', { count: missingSystemIds.length, ids: idsText(missingSystemIds) }));
  if (a.warnings.length > 0) unconfirmedParagraphs.push(t('processMap.unconfirmed.warnings', { count: a.warnings.length }));
  else unconfirmedParagraphs.push(t('processMap.unconfirmed.warningsNone'));
  unconfirmedParagraphs.push(t('processMap.unconfirmed.boundary'), t('processMap.unconfirmed.notImplemented'));

  const sections = [
    { id: 'hierarchy', kind: 'diagram', diagramType: 'hierarchy', title: t('processMap.sections.hierarchy.title'), description: t('processMap.sections.hierarchy.description'), emptyText: t('processMap.sections.hierarchy.empty') },
  ];
  if (a.edges.length > 0) sections.push({ id: 'flowChain', kind: 'diagram', diagramType: 'flow', title: t('processMap.sections.flowChain.title'), description: t('processMap.sections.flowChain.description'), emptyText: t('processMap.sections.flowChain.empty') });
  sections.push(
    {
      id: 'overview', kind: 'table', title: t('processMap.sections.overview.title'), description: t('processMap.sections.overview.description'), emptyText: t('processMap.sections.overview.empty'),
      columns: OVERVIEW_COLUMN_KEYS.map((key) => ({ label: t(key) })),
      rows: overviewRows,
    },
    {
      id: 'details', kind: 'table', title: t('processMap.sections.details.title'), description: t('processMap.sections.details.description'), emptyText: t('processMap.sections.details.empty'),
      columns: DETAIL_COLUMN_KEYS.map((key) => ({ label: t(key) })),
      rows: detailRows,
    },
    {
      id: 'disposition', kind: 'list', title: t('processMap.sections.disposition.title'), description: t('processMap.sections.disposition.description'), emptyText: t('processMap.sections.disposition.empty'), items: dispositionItems,
    },
    {
      id: 'cboMapping', kind: 'table', title: t('processMap.sections.cboMapping.title'), description: t('processMap.sections.cboMapping.description'), emptyText: t('processMap.sections.cboMapping.empty'),
      columns: CBO_COLUMN_KEYS.map((key) => ({ label: t(key) })),
      rows: cboRows,
    },
    {
      id: 'systemMapping', kind: 'table', title: t('processMap.sections.systemMapping.title'), description: t('processMap.sections.systemMapping.description'), emptyText: t('processMap.sections.systemMapping.empty'),
      columns: SYSTEM_COLUMN_KEYS.map((key) => ({ label: t(key) })),
      rows: systemRows,
    },
    { id: 'warnings', kind: 'list', title: t('processMap.sections.warnings.title'), description: t('processMap.sections.warnings.description'), emptyText: t('processMap.sections.warnings.empty'), items: warningItems },
    { id: 'unconfirmed', kind: 'paragraph', title: t('processMap.sections.unconfirmed.title'), description: t('processMap.sections.unconfirmed.description'), emptyText: t('processMap.sections.unconfirmed.empty'), paragraphs: unconfirmedParagraphs },
  );

  const notices = [t('processMap.notices.readOnly'), t('processMap.notices.snapshotScope'), t('processMap.notices.fitSemantics'), t('processMap.notices.notImplemented')];

  return {
    schemaVersion: 1, kind: 'process-map', id, language, title: t('processMap.reportTitle'),
    subtitle: t('processMap.subtitle', { module: a.scope.module, processName: a.scope.processName || t('processMap.notProvided'), total: counts.nodes.total, l1: counts.nodes.byLevel.L1, l2: counts.nodes.byLevel.L2, l3: counts.nodes.byLevel.L3, l4: counts.nodes.byLevel.L4 }),
    verdict: a.verdict, tone: a.tone, generatedAt, summary, scope: a.scope, kpis, sections, notices,
    snapshot: a.meta, nodes: a.nodes, edges: a.edges, roots: a.roots, flowOrder: a.flowOrder,
    overview: a.overview, cboMapping: a.cboMapping, systemMapping: a.systemMapping, disposition, warnings: a.warnings,
    notAssessedNodeIds: rs.notAssessedNodeIds, gapNodeIds: rs.gapNodeIds, partialNodeIds: rs.partialNodeIds,
    diagram: a.diagram, resultSummary: rs,
  };
}
