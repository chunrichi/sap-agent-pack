// system-logic-render.mjs — v0.8.0 全系统逻辑报告：离线自包含 HTML 与 Markdown 渲染。
// 所有快照文本统一转义；不加载脚本/外链/字体；SVG 由 system-logic-svg.mjs 确定性生成并内联。
import { DOC_CSS } from './doc-css.mjs';
import { escapeHtml as e } from './doc-kit.mjs';
import { NODE_TYPE_LABELS, ORIGIN_LABELS, ENTRY_KIND_LABELS, DATA_STORE_TYPES, pct } from './system-logic-model.mjs';
import { LOGIC_CSS } from './system-logic-css.mjs';

export const LOGIC_HTML_TITLE_SUFFIX = ' · 全系统逻辑反演';

function badge(text, tone = 'gray') { return '<span class="lg-badge lg-badge--' + e(tone) + '">' + e(text) + '</span>'; }
function sectionHead(num, title, sub) { return '<div class="lg-sec-head"><span class="lg-sec-num">' + e(num) + '</span><div><h2>' + e(title) + '</h2>' + (sub ? '<p>' + e(sub) + '</p>' : '') + '</div></div>'; }
function mono(s) { return '<span class="lg-mono">' + e(s) + '</span>'; }
function table(headers, rows) {
  const h = headers.map((c) => '<th' + (c.cls ? ' class="' + e(c.cls) + '"' : '') + '>' + e(c.label) + '</th>').join('');
  const body = rows.length ? rows.map((r) => '<tr>' + r.map((cell, i) => '<td' + (headers[i]?.cls ? ' class="' + e(headers[i].cls) + '"' : '') + '>' + cell + '</td>').join('') + '</tr>').join('') : '';
  const hint = headers.length >= 5 ? '<div class="lg-scroll-hint" aria-hidden="true">左右滑动查看完整表格 →</div>' : '';
  return '<div class="lg-table-wrap">' + hint + '<table class="lg-table"><thead><tr>' + h + '</tr></thead><tbody>' + (body || '<tr><td colspan="' + headers.length + '" class="lg-muted">无数据</td></tr>') + '</tbody></table></div>';
}
function empty(text) { return '<div class="lg-empty">' + e(text) + '</div>'; }
function covRow(label, sub, ratio, covered, total, tone = '') {
  const w = ratio === null || ratio === undefined ? 0 : Math.max(0, Math.min(100, Math.round(ratio * 100)));
  return '<div class="lg-cov-row"><div class="name">' + e(label) + '<small>' + e(sub) + '</small></div><div class="lg-track"><div class="lg-fill ' + e(tone) + '" style="width:' + w + '%"></div></div><div class="lg-cov-num">' + e(pct(ratio)) + ' <span class="lg-muted">（' + e(covered) + ' / ' + e(total) + '）</span></div></div>';
}
function gapTone(sev) { return sev === 'blocker' ? 'red' : sev === 'warning' ? 'amber' : 'gray'; }
function gapsHtml(gaps, limit = null) {
  if (!gaps.length) return '<div class="lg-callout lg-callout--green">快照未提供缺口条目；仍须结合覆盖指标与证据边界解读。</div>';
  const list = limit ? gaps.slice(0, limit) : gaps; let html = '<div class="lg-gap-list">';
  for (const g of list) html += '<div class="lg-gap">' + badge(g.severity, gapTone(g.severity)) + '<code>' + e(g.code) + '</code><span>' + e(g.message) + ' <span class="lg-muted">（' + e(g.origin === 'engine' ? '规则推导' : '快照输入') + '）</span></span></div>';
  html += '</div>'; if (limit && gaps.length > limit) html += '<p class="lg-muted" style="margin-top:8px">仅显示前 ' + limit + ' 项；完整缺口见第 07 节与 JSON。</p>'; return html;
}
function chainHtml(chain) {
  if (!chain || !chain.length) return '<span class="lg-muted">—</span>';
  let html = '<div class="lg-chain">';
  chain.forEach((s, i) => {
    if (i > 0) html += '<span class="lg-arrow">→ ' + e(s.via?.label || '关系') + '</span>';
    const cls = i === 0 ? 'lg-step--entry' : DATA_STORE_TYPES.includes(s.type) ? 'lg-step--data' : '';
    html += '<span class="lg-step ' + cls + '" title="' + e(s.id) + '"><b>' + e(s.name) + '</b><small>' + e((NODE_TYPE_LABELS[s.type] || s.type) + (s.package ? ' · ' + s.package : '')) + (s.cycle ? ' · 循环/同层' : '') + '</small></span>';
  });
  html += '</div>'; return html;
}
function packageMatrixHtml(matrix) {
  if (!matrix.packages.length) return empty('暂无自定义包依赖可计算（可能没有自定义节点）。');
  let max = 1; for (const row of matrix.cells) for (const v of row) if (v > max) max = v;
  let html = '<div class="lg-table-wrap"><div class="lg-scroll-hint" aria-hidden="true">左右滑动查看完整矩阵 →</div><table class="lg-matrix"><thead><tr><th class="rowh">从包 → / 到包 ↓</th>' + matrix.packages.map((p) => '<th title="' + e(p) + '">' + e(p.length > 16 ? p.slice(0, 15) + '…' : p) + '</th>').join('') + '</tr></thead><tbody>';
  matrix.packages.forEach((r, ri) => {
    html += '<tr><th class="rowh" title="' + e(r) + '">' + e(r) + '</th>';
    matrix.cells[ri].forEach((v, ci) => {
      if (ri === ci) html += '<td class="diag">·</td>';
      else if (!v) html += '<td>0</td>';
      else { const lvl = v / max > 0.55 ? 'hot4' : v / max > 0.3 ? 'hot3' : v / max > 0.12 ? 'hot2' : 'hot1'; html += '<td class="' + lvl + '" title="' + e(r + ' → ' + matrix.packages[ci] + '：' + v) + '">' + e(v) + '</td>'; }
    });
    html += '</tr>';
  });
  html += '</tbody></table></div>';
  html += '<p class="lg-muted" style="margin-top:7px">矩阵为跨包关系边计数（非 other、非自环；含逻辑与数据关系）。行=关系源包，列=目标包。按跨包度与对象数选取前 ' + matrix.packages.length + ' 个包' + (matrix.truncatedPackages ? '，其余 ' + (matrix.totalPackages - matrix.packages.length) + ' 个包未展开' : '') + '；完整包清单与跨包对见 JSON。</p>';
  return html;
}
function uniqSorted(values) { return [...new Set(values)].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)); }

export function renderSystemLogicHtml(analysis, { reportId, generatedAt, title, diagrams, snapshotHash }) {
  const a = analysis; const c = a.counts; const cov = a.coverage; const m = a.snapshot;
  const nav = [['01', '证据覆盖与结论', 's-overview'], ['02', '全系统对象与包', 's-assets'], ['03', '跨包依赖与架构分层', 's-packages'], ['04', '入口到数据的全链路', 's-entries'], ['05', '数据重力与共享核心', 's-data'], ['06', '循环与架构信号', 's-cycles'], ['07', '来源、限制与缺口', 's-evidence'], ['08', '复跑与证据边界', 's-repro']];
  const kpi = (k, v, s) => '<div class="lg-kpi"><div class="k">' + e(k) + '</div><div class="v">' + e(v) + '</div><div class="s">' + e(s) + '</div></div>';
  const P = [];
  P.push('<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + e(title + LOGIC_HTML_TITLE_SUFFIX) + '</title><style>' + DOC_CSS + '\n' + LOGIC_CSS + '</style></head><body>');
  P.push('<a class="skip-link" href="#main">跳到正文</a><header class="lg-top"><div class="lg-top-in"><a class="lg-brand" href="#main"><span class="lg-mark">SL</span><span><b>全系统逻辑反演</b><small>system-logic v0.8.0 · 离线只读报告</small></span></a><div class="lg-pills"><span class="lg-pill">快照 ' + e(m.id) + '</span><span class="lg-pill">' + e(c.nodesTotal) + ' 节点 / ' + e(c.edgesTotal) + ' 关系</span><span class="lg-pill lg-pill--' + e(a.verdict.tone) + '">' + e(a.verdict.label) + '</span></div></div></header>');
  P.push('<div class="lg-shell"><aside class="lg-toc"><div class="lg-toc-kicker">报告目录</div><div class="lg-toc-title">' + e(m.title) + '</div>' + nav.map(([n, label, id]) => '<a href="#' + e(id) + '"><b>' + e(n) + '</b>' + e(label) + '</a>').join('') + '<div class="lg-toc-meta"><div>报告 ID：' + e(reportId) + '</div><div>快照：' + e(m.id) + '</div><div>指纹：' + e((snapshotHash || m.sha256 || '未提供').slice(0, 20)) + '…</div><div style="margin-top:7px"><a href="system-logic.json">结构化 JSON</a> · <a href="index.md">Markdown</a></div></div></aside>');
  P.push('<main class="lg-main" id="main">');
  P.push('<section class="lg-hero"><div class="lg-eyebrow">全系统分析报告 · 证据图反演</div><h1>' + e(m.title) + '</h1><p class="lg-sub">' + e(m.caption || '从显式全系统证据图反演：入口 → 跨对象依赖 → 数据/服务/共享核心，输出可追溯的全链路、跨包矩阵、计算分层、循环与覆盖缺口。不是单模块/单功能报告，也不是生产验收结论。') + '</p><div class="lg-chips"><span class="lg-chip">快照 <b>' + e(m.id) + '</b></span>' + (m.system ? '<span class="lg-chip">系统 <b>' + e(m.system) + '</b></span>' : '') + (m.capturedAt ? '<span class="lg-chip">采集 <b>' + e(m.capturedAt) + '</b></span>' : '') + '<span class="lg-chip">生成 <b>' + e(generatedAt) + '</b></span>' + (m.version ? '<span class="lg-chip">快照版本 <b>' + e(m.version) + '</b></span>' : '') + '</div>' + (m.synthetic ? '<div class="lg-synth">合成样例：本报告由合成快照生成，不代表真实系统；覆盖/缺口口径仍按显式输入计算。</div>' : '') + '</section>');
  P.push('<section class="lg-card lg-verdict lg-verdict--' + e(a.verdict.tone) + '"><div class="lg-verdict-head">' + badge('证据覆盖结论', a.verdict.tone === 'green' ? 'green' : a.verdict.tone === 'amber' ? 'amber' : 'red') + '<h2>' + e(a.verdict.label) + '</h2></div><p>' + e(a.verdict.text) + '</p></section>');
  P.push('<div class="lg-kpis">' + kpi('节点', String(c.nodesTotal), '自定义 ' + c.customNodes + ' · 标准/外部 ' + (c.nodesTotal - c.customNodes)) + kpi('关系', String(c.edgesTotal), '逻辑依赖 ' + c.dependencyEdges + ' · 数据 ' + c.dataEdges) + kpi('入口', String(c.entriesTotal), '已解析 ' + c.resolvedEntries + ' · 有出边 ' + c.tracedEntries + ' · 未解析 ' + c.unresolvedEntries) + kpi('入口可达自定义', pct(cov.entryReachCustom.ratio), cov.entryReachCustom.covered + ' / ' + cov.entryReachCustom.total + ' 个自定义对象') + kpi('对象循环 / 包循环', c.objectCycles + ' / ' + c.packageCycles, '循环 SCC 总数；非“缺陷”结论，需人工核实') + kpi('数据缺口', String(c.gapsTotal), 'warning ' + c.warningGaps + ' · blocker ' + c.blockerGaps + ' · input ' + c.inputGaps + ' · engine ' + c.engineGaps) + '</div>');
  // 01
  let s1 = '<section class="lg-card lg-section" id="s-overview">' + sectionHead('01', '证据覆盖与结论', '覆盖度量只表示快照证据范围与可追溯性，不是系统质量/业务正确性/上线准确率分数。');
  if (m.description) s1 += '<p class="lg-p">' + e(m.description) + '</p>';
  s1 += '<div class="lg-callout lg-callout--blue">' + e(m.source) + '</div>' + (a.scope.description ? '<div class="lg-callout">口径：' + e(a.scope.description) + '</div>' : '');
  s1 += '<h3 class="lg-h3">覆盖指标（分子/分母均来自显式快照）</h3>' + covRow('全节点有边覆盖', '至少有一条非 other 关系（含自环）的节点 / 全部节点', cov.nodeIncident.ratio, cov.nodeIncident.covered, cov.nodeIncident.total) + covRow('自定义节点有边覆盖', '至少有一条关系的自定义对象 / 自定义对象总数', cov.customNodeIncident.ratio, cov.customNodeIncident.covered, cov.customNodeIncident.total, 'amber') + covRow('直接证据边占比', 'confidence=direct / 全部关系边；间接/派生单独保留', cov.edgeDirect.ratio, cov.edgeDirect.covered, cov.edgeDirect.total, 'green') + covRow('入口解析率', 'entries[].node 存在并解析到节点 / 入口总数', cov.entryResolution.ratio, cov.entryResolution.covered, cov.entryResolution.total) + covRow('入口有出边率', '入口节点至少有一条非 other 出边 / 入口总数', cov.entryChain.ratio, cov.entryChain.covered, cov.entryChain.total, 'amber') + covRow('入口可达自定义对象', '任一已解析入口可达闭包中的自定义对象 / 自定义对象总数', cov.entryReachCustom.ratio, cov.entryReachCustom.covered, cov.entryReachCustom.total) + covRow('数据操作语义已知率', 'reads+writes / 全部数据边；accesses 表示读写未分', cov.dataModeKnown.ratio, cov.dataModeKnown.covered, cov.dataModeKnown.total, 'amber');
  s1 += '<p class="lg-muted" style="margin-top:9px">' + e(cov.note) + '</p><h3 class="lg-h3">规则推导的关键缺口（warning / blocker）</h3>' + gapsHtml(a.gaps.filter((g) => g.severity !== 'info'), 8) + '</section>';
  P.push(s1);
  // 02
  let s2 = '<section class="lg-card lg-section" id="s-assets">' + sectionHead('02', '全系统对象与包', '全部节点按类型、来源与包统计；这些是盘点事实，不等同于业务重要性或质量排名。');
  const typeMap = new Map(); for (const n of a.graph.nodes) typeMap.set(n.type, (typeMap.get(n.type) || 0) + 1);
  const typeSorted = [...typeMap.entries()].sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1));
  s2 += '<h3 class="lg-h3">节点类型分布（原始对象类型保留于 JSON 的 tadirType）</h3>' + table([{ label: '类型' }, { label: '含义' }, { label: '节点数', cls: 'num' }], typeSorted.map(([k, v]) => [mono(k), e(NODE_TYPE_LABELS[k] || k), e(v)]));
  const originMap = new Map(); for (const n of a.graph.nodes) originMap.set(n.origin, (originMap.get(n.origin) || 0) + 1);
  s2 += '<div class="lg-grid2" style="margin-top:14px"><div><h3 class="lg-h3">来源口径</h3>' + table([{ label: 'origin' }, { label: '含义' }, { label: '节点数', cls: 'num' }], [...originMap.entries()].sort((x, y) => y[1] - x[1]).map(([k, v]) => [mono(k), e(ORIGIN_LABELS[k] || k), e(v)])) + '</div><div><h3 class="lg-h3">范围与包数</h3><div class="lg-mini"><h4>' + e(c.packagesTotal) + ' 个自定义包 · ' + e(c.customNodes) + ' 个自定义对象</h4><p>' + e(a.scope.description || '快照未提供 scope.description；请以节点 origin/package 与来源说明判断范围。') + '</p></div>' + (a.scope.includedTypes.length ? '<p class="lg-muted" style="margin-top:8px">包含类型：' + e(a.scope.includedTypes.join('、')) + '</p>' : '') + (a.scope.excluded.length ? '<p class="lg-muted">明确排除：' + e(a.scope.excluded.join('；')) + '</p>' : '') + '</div></div>';
  const topPkgs = a.packages.topByObjects.slice(0, 12);
  s2 += '<h3 class="lg-h3">按自定义对象数排序的包（前 ' + topPkgs.length + ' / 共 ' + c.packagesTotal + '）</h3>';
  if (topPkgs.length) {
    s2 += '<div class="lg-pkgs">' + topPkgs.map((p) => '<div class="lg-pkg"><div class="p">' + e(p.package) + '</div><div class="n">' + e(p.nodes) + '</div><div class="m">跨包出 ' + e(p.crossEdgeCount) + ' · 入 ' + e(p.incomingCrossEdges) + ' · 外部出 ' + e(p.externalOut) + ' · 内聚 ' + e(pct(p.cohesion)) + '</div></div>').join('') + '</div>';
    s2 += table([{ label: '包' }, { label: '对象数', cls: 'num' }, { label: '内部关系', cls: 'num' }, { label: '跨包出', cls: 'num' }, { label: '跨包入', cls: 'num' }, { label: '外部出', cls: 'num' }, { label: '内聚度', cls: 'num' }], topPkgs.map((p) => [mono(p.package), e(p.nodes), e(p.internalEdges), e(p.crossEdgeCount), e(p.incomingCrossEdges), e(p.externalOut), e(pct(p.cohesion))]));
  } else s2 += empty('没有 origin=custom 的包节点。');
  P.push(s2 + '</section>');
  // 03
  let s3 = '<section class="lg-card lg-section" id="s-packages">' + sectionHead('03', '跨包依赖与架构分层', '由快照边确定性聚合：跨包依赖矩阵、强耦合/循环信号、最长依赖层与枢纽；不把名称或目录结构冒充真实调用关系。');
  s3 += '<h3 class="lg-h3">包级逻辑拓扑</h3><figure class="lg-figure">' + diagrams.topology.svg + '</figure><figcaption class="lg-figcap">图 1：跨包聚合拓扑（箭头从关系源包到目标包；按跨包度取前 8）。' + (diagrams.topology.meta.truncated ? ' 已截断显示，详见矩阵与 JSON。' : '') + '</figcaption>';
  s3 += '<h3 class="lg-h3">最强的跨包依赖对（前 ' + a.packages.topPairs.length + ' / 共 ' + a.packages.pairsTotal + ' 对）</h3>';
  s3 += a.packages.topPairs.length ? table([{ label: '从包（依赖方/访问方）' }, { label: '到包（被依赖/数据）' }, { label: '关系数', cls: 'num' }, { label: '关系类型' }], a.packages.topPairs.map((p) => [mono(p.from), mono(p.to), e(p.count), p.kinds.map((k) => badge(k.label + ' ' + k.count, 'blue')).join(' ')])) : empty('暂无跨包关系。');
  s3 += '<h3 class="lg-h3">包依赖矩阵（行=关系源包，列=目标包）</h3>' + packageMatrixHtml(a.packages.matrix);
  s3 += '<div class="lg-grid2" style="margin-top:14px"><div><h3 class="lg-h3">包循环（SCC 大小 &gt; 1）</h3>' + (a.packages.cycles.length ? '<div class="lg-gap-list">' + a.packages.cycles.map((cy) => '<div class="lg-gap">' + badge('包循环 ' + cy.size, 'amber') + '<span>' + cy.packages.map((p) => mono(p)).join(' → ') + '</span></div>').join('') + '</div>' + (a.packages.cycleCount > a.packages.cycles.length ? '<p class="lg-muted">共 ' + a.packages.cycleCount + ' 个包循环，仅显示前 ' + a.packages.cycles.length + ' 个；完整见 JSON。</p>' : '') : empty('未发现跨包循环；包内对象循环仍见第 06 节。')) + '</div><div><h3 class="lg-h3">包级枢纽（跨包度前 10）</h3>' + (a.packages.hubs.length ? table([{ label: '包' }, { label: '对象', cls: 'num' }, { label: '跨包出', cls: 'num' }, { label: '跨包入', cls: 'num' }, { label: '跨包度', cls: 'num' }], a.packages.hubs.map((p) => [mono(p.package), e(p.nodes), e(p.crossEdgeCount), e(p.incomingCrossEdges), e(p.crossDegree)])) : empty('无包枢纽可计算。')) + '</div></div>';
  s3 += '<h3 class="lg-h3">计算分层（关系图确定性推导）</h3><figure class="lg-figure">' + diagrams.layers.svg + '</figure><figcaption class="lg-figcap">图 2：自定义对象按依赖层分布。' + e(a.layers.note) + '</figcaption>';
  s3 += (a.layers.levels.length ? table([{ label: '层级', cls: 'num' }, { label: '自定义对象数', cls: 'num' }, { label: '代表对象（按度数）' }], a.layers.levels.map((l) => ['L' + l.level, e(l.count), l.examples.map((x) => badge(x.name + ' · ' + (NODE_TYPE_LABELS[x.type] || x.type) + ' · ' + x.package, 'gray')).join(' ')])) : empty('暂无可计算层级（无非 other 关系）。')) + (a.layers.truncated ? '<p class="lg-muted">层数过多，仅展示前 ' + a.layers.levels.length + ' 层；最高层 ' + a.layers.maxLevel + '。</p>' : '') + '<p class="lg-muted" style="margin-top:8px">已分配自定义对象 ' + e(a.layers.assignedCustom) + ' 个；未分配（没有任何非 other 关系）' + e(a.layers.unassigned) + ' 个节点。层级不是 SAP 官方架构分层，也不代表运行时深度。</p>';
  s3 += '<h3 class="lg-h3">对象枢纽（自定义对象按总度数前 ' + a.hubs.customByDegree.length + '）</h3>';
  if (a.hubs.customByDegree.length) { const mm = new Map(a.nodeMetrics.map((x) => [x.id, x])); s3 += table([{ label: '对象' }, { label: '类型' }, { label: '包' }, { label: '入度', cls: 'num' }, { label: '出度', cls: 'num' }, { label: '总度数', cls: 'num' }, { label: '入口可达', cls: 'num' }], a.hubs.customByDegree.map((h) => [mono(h.name), e(h.typeLabel), mono(h.package), e(h.inDegree), e(h.outDegree), e(h.totalDegree), e((mm.get(h.id)?.reachableFromEntries || []).length)])); } else s3 += empty('没有观测到带关系的自定义对象枢纽。');
  P.push(s3 + '</section>');
  // 04
  let s4 = '<section class="lg-card lg-section" id="s-entries">' + sectionHead('04', '入口到数据的全链路', '从入口节点出发按关系边有向遍历；代表链是凝聚图上的最长路径（优先以数据存储收尾，循环合并），不是运行时跟踪。');
  s4 += '<figure class="lg-figure">' + diagrams.entry.svg + '</figure><figcaption class="lg-figcap">图 3：代表性入口链（最多 5 个有出边入口；链长超过显示上限时标注剩余步数）。</figcaption>';
  const entryLimit = 120; const shownEntries = a.entryResults.slice(0, entryLimit);
  s4 += '<h3 class="lg-h3">入口清单（显示 ' + shownEntries.length + ' / ' + a.entryResults.length + '；完整 JSON）</h3>';
  if (shownEntries.length) {
    const st = (v) => v === 'traced' ? badge('可追踪', 'green') : v === 'no-outgoing' ? badge('无出边 / 链缺口', 'amber') : badge('未解析', 'red');
    s4 += table([{ label: '入口' }, { label: '类型' }, { label: '状态' }, { label: '目标节点' }, { label: '可达自定义', cls: 'num' }, { label: '数据存储', cls: 'num' }, { label: '链长', cls: 'num' }, { label: '说明' }], shownEntries.map((en) => [mono(en.name), e(ENTRY_KIND_LABELS[en.kind] || en.kind), st(en.status), en.node ? mono(en.node.name) + ' ' + badge(NODE_TYPE_LABELS[en.node.type] || en.node.type, 'gray') : '<span class="lg-muted">' + e(en.unresolvedReason || '未解析') + '</span>', e(en.reachableCustom), e(en.dataSinkCount), e(en.chainLength), e(en.description || en.unresolvedReason || (en.status === 'no-outgoing' ? '已解析到占位/对象，但未观测到任何出边（可能不在扫描范围或关系未采集）' : ''))]));
    if (a.entryResults.length > entryLimit) s4 += '<p class="lg-muted" style="margin-top:6px">入口清单超过 ' + entryLimit + ' 行，页面仅显示按 entry id 排序的前 ' + entryLimit + ' 行；完整入口与链在 JSON。</p>';
  } else s4 += empty('快照未提供入口；无法从入口反演可达闭包与代表链。');
  const traced = a.entryResults.filter((en) => en.status === 'traced').sort((x, y) => y.chainLength - x.chainLength || y.dataSinkCount - x.dataSinkCount || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0)).slice(0, 8);
  s4 += '<h3 class="lg-h3">代表链明细（按链长/数据存储排序前 ' + traced.length + '）</h3>';
  if (traced.length) s4 += traced.map((en) => '<div class="lg-entry-card"><h4>' + e(en.name) + ' <span class="lg-muted">· ' + e(ENTRY_KIND_LABELS[en.kind] || en.kind) + ' · 入口 ' + e(en.id) + ' · 可达 ' + e(en.reachableTotal) + ' 节点 / ' + e(en.dataSinkCount) + ' 数据存储</span></h4>' + chainHtml(en.chain) + '<div class="lg-entry-meta">链长 ' + e(en.chainLength) + (en.chainTruncated ? '（展示截断）' : '') + '；代表链与端点数据存储见下表。</div>' + (en.dataSinks.length ? '<div class="lg-entry-meta">最近数据存储：' + en.dataSinks.slice(0, 6).map((d) => mono(d.name) + ' ' + badge((d.accessKinds || []).join('/') || '访问关系未分类', 'teal')).join(' ') + '</div>' : '') + '</div>').join('');
  else s4 += empty('没有已解析且有出边的入口，无法生成代表链。');
  const noOut = a.entryResults.filter((en) => en.status !== 'traced');
  if (noOut.length) s4 += '<h3 class="lg-h3">未解析 / 无出边入口（' + noOut.length + ' 个，不视作空实现）</h3>' + table([{ label: '入口' }, { label: '状态' }, { label: '说明' }], noOut.slice(0, 60).map((en) => [mono(en.name), badge(en.status === 'unresolved' ? '未解析' : '无出边', en.status === 'unresolved' ? 'red' : 'amber'), e(en.unresolvedReason || (en.node ? '已解析到节点 ' + en.node.name + '；未观测到任何非 other 出边' : '未解析'))])) + (noOut.length > 60 ? '<p class="lg-muted">仅显示前 60 个；完整见 JSON。</p>' : '');
  P.push(s4 + '</section>');
  // 05
  let s5 = '<section class="lg-card lg-section" id="s-data">' + sectionHead('05', '数据重力与共享核心', '数据存储按入边操作计数；共享核心按可达入口数排序。未观测到数据边时给出缺口，不推断无数据依赖。');
  s5 += '<figure class="lg-figure">' + diagrams.data.svg + '</figure><figcaption class="lg-figcap">图 4：入边数据操作 Top 数据存储（reads/writes/accesses 堆叠）；非性能或数据量排位。</figcaption>';
  s5 += '<h3 class="lg-h3">数据存储被访问排行（Top ' + a.data.stores.length + '）</h3>';
  s5 += a.data.stores.length ? table([{ label: '数据存储' }, { label: '类型' }, { label: '包' }, { label: '写', cls: 'num' }, { label: '读', cls: 'num' }, { label: '访问未分', cls: 'num' }, { label: '操作合计', cls: 'num' }, { label: '调用方', cls: 'num' }, { label: '入口覆盖', cls: 'num' }], a.data.stores.map((s) => [mono(s.name), e(s.typeLabel), mono(s.package), e(s.writes), e(s.reads), e(s.accesses), e(s.operations), e(s.callers), e(s.entryCoverage)])) : empty('暂无数据访问边；不能按无数据/无依赖处理，请查看缺口与来源。');
  s5 += '<p class="lg-muted" style="margin-top:6px">操作合计 = 写 + 读 + 访问未分（边数）；accesses 仅表示 where-used/证据未区分读写，不等同于读或写。</p>';
  s5 += '<div class="lg-grid2" style="margin-top:14px"><div><h3 class="lg-h3">写入目标（Top ' + a.data.writeTargets.length + '）</h3>' + (a.data.writeTargets.length ? table([{ label: '表/视图' }, { label: '包' }, { label: '写入', cls: 'num' }, { label: '读取', cls: 'num' }, { label: '入口覆盖', cls: 'num' }], a.data.writeTargets.map((s) => [mono(s.name), mono(s.package), e(s.writes), e(s.reads), e(s.entryCoverage)])) : empty('没有 writes 边；可能是只采集到 accesses（读写未分），不能说明没有写操作。')) + '</div><div><h3 class="lg-h3">共享核心（被多个入口可达）</h3>' + (a.shared.top.length ? table([{ label: '共享节点' }, { label: '类型' }, { label: '包' }, { label: '可达入口数', cls: 'num' }, { label: '入口示例' }], a.shared.top.map((s) => [mono(s.name), e(s.typeLabel), mono(s.package), e(s.entryCount), s.entries.slice(0, 4).map((id) => badge(id.replace(/^TCODE:/, ''), 'gray')).join(' ')])) : empty('没有节点被两个及以上已解析入口可达；可能是入口链稀疏或覆盖不足。')) + '</div></div>';
  s5 += '<h3 class="lg-h3">入口未覆盖的自定义对象（快照可达口径）</h3><div class="lg-callout">共 ' + e(a.hubs.unreachable.total) + ' / ' + e(c.customNodes) + ' 个自定义对象未出现在任何已解析入口的可达闭包中。' + e(a.hubs.unreachable.note) + '</div>';
  if (a.hubs.unreachable.sample.length) s5 += table([{ label: '对象' }, { label: '类型' }, { label: '包' }], a.hubs.unreachable.sample.map((x) => [mono(x.name), e(x.typeLabel), mono(x.package)]));
  P.push(s5 + '</section>');
  // 06
  let s6 = '<section class="lg-card lg-section" id="s-cycles">' + sectionHead('06', '循环与架构信号', '强连通分量、孤立节点和枢纽提示用于人工架构核实；循环/高耦合并不自动等于缺陷。');
  const cy = a.objectCycles;
  s6 += '<h3 class="lg-h3">对象依赖循环（' + cy.total + ' 个 SCC；显示前 ' + cy.cycles.length + ' 个' + (cy.truncated ? '，清单截断' : '') + '）</h3>';
  s6 += cy.cycles.length ? '<div class="lg-gap-list">' + cy.cycles.map((x) => '<div class="lg-gap">' + badge((x.selfLoop ? '自引用循环' : '对象循环 ' + x.size), 'amber') + '<span>' + e(x.names.join('、')) + (x.membersTruncated ? ' …（成员截断）' : '') + '<br><span class="lg-muted">包：' + e(x.packages.join('、')) + (x.crossPackage ? ' · 跨包' : ' · 包内') + '</span></span></div>').join('') + '</div>' : empty('未发现对象依赖循环（calls/uses/implements/inherits/service-binding/exposes，含依赖类自环）。');
  s6 += '<div class="lg-grid2" style="margin-top:14px"><div><h3 class="lg-h3">孤立对象（无任何关系边）</h3><p class="lg-muted">共 ' + e(a.hubs.isolated.total) + ' 个节点，其中自定义对象 ' + e(a.hubs.isolated.customTotal) + ' 个。孤立只表示快照无关系，不等于未使用；常见于 DDIC 类型、包对象或尚未扫描的类型。</p>' + (a.hubs.isolated.sample.length ? table([{ label: '对象' }, { label: '类型' }, { label: '包' }], a.hubs.isolated.sample.map((x) => [mono(x.name), e(x.typeLabel), mono(x.package)])) : '') + '</div><div><h3 class="lg-h3">架构信号摘要（按规则从图计算）</h3><div class="lg-callout"><b>循环：</b>' + e(cy.total) + ' 个对象循环、' + e(a.packages.cycleCount) + ' 个包循环；跨包循环需要核实依赖方向与边界。<br><b>耦合：</b>' + e(a.packages.pairsTotal) + ' 对跨包依赖，最强 ' + e(a.packages.topPairs[0] ? a.packages.topPairs[0].from + ' → ' + a.packages.topPairs[0].to + '（' + a.packages.topPairs[0].count + ' 条）' : '暂无') + '。<br><b>枢纽：</b>' + e(a.hubs.customByDegree[0] ? a.hubs.customByDegree[0].name + '（度数 ' + a.hubs.customByDegree[0].totalDegree + '）' : '暂无') + '；入口可达自定义 ' + e(pct(cov.entryReachCustom.ratio)) + '。<br><b>数据：</b>' + e(c.dataStoresWithEdges) + ' 个数据存储被访问；操作语义已知率 ' + e(pct(cov.dataModeKnown.ratio)) + '。</div></div></div>';
  P.push(s6 + '</section>');
  // 07
  let s7 = '<section class="lg-card lg-section" id="s-evidence">' + sectionHead('07', '来源、限制与缺口', '每条来源、边类型、置信度与缺口都保留；未读取或未提供按缺口处理，不按 0、无、通过或已确认解释。');
  s7 += '<h3 class="lg-h3">证据来源（' + a.sources.length + '）</h3>' + (a.sources.length ? table([{ label: 'ID' }, { label: '标题' }, { label: '类型' }, { label: '状态' }, { label: '路径' }, { label: '摘要' }], a.sources.map((s) => [mono(s.id), e(s.title), e(s.kind), badge(s.status, s.status === 'provided' ? 'green' : s.status === 'unverified' ? 'amber' : 'red'), mono(s.path || '—'), e(s.summary || '—')])) : empty('快照未提供 sources 证据清单。'));
  s7 += '<div class="lg-grid2" style="margin-top:14px"><div><h3 class="lg-h3">关系类型分布</h3>' + table([{ label: 'kind' }, { label: '含义' }, { label: '边数', cls: 'num' }], a.provenance.edgeByKind.map((k) => [mono(k.key), e(k.label), e(k.count)])) + '</div><div><h3 class="lg-h3">置信度与来源引用</h3>' + table([{ label: '置信度' }, { label: '含义' }, { label: '边数', cls: 'num' }], a.provenance.edgeByConfidence.map((k) => [mono(k.key), e(k.label), e(k.count)])) + '<div style="margin-top:8px">' + table([{ label: 'evidenceRef' }, { label: '边数', cls: 'num' }], a.provenance.sourceUsage.slice(0, 12).map((u) => [mono(u.key), e(u.count)])) + '</div></div></div>';
  s7 += '<h3 class="lg-h3">全部缺口与数据警告（' + a.gaps.length + ' 项：warning ' + c.warningGaps + ' / blocker ' + c.blockerGaps + ' / info ' + (a.gaps.length - c.warningGaps - c.blockerGaps) + '）</h3>' + gapsHtml(a.gaps);
  if (a.scope.includedTypes.length || a.scope.excluded.length) s7 += '<div class="lg-callout" style="margin-top:12px"><b>范围补充：</b>' + (a.scope.includedTypes.length ? '包含类型 ' + e(a.scope.includedTypes.join('、')) + '。' : '') + (a.scope.excluded.length ? '明确排除：' + e(a.scope.excluded.join('；')) + '。' : '') + '</div>';
  P.push(s7 + '</section>');
  // 08
  let s8 = '<section class="lg-card lg-section" id="s-repro">' + sectionHead('08', '复跑、消费与证据边界', '把全系统证据固化为可重复输入；报告只做确定性的图分析，不修改任何 SAP 对象、快照或源系统。');
  s8 += '<h3 class="lg-h3">复跑命令（离线，只读）</h3><div class="lg-code">node .agents/skills/system-logic/scripts/system-logic.mjs --snapshot &lt;system-scan.json&gt;\n# 可选：--id &lt;报告ID&gt; --root &lt;项目根&gt;</div>';
  s8 += '<h3 class="lg-h3">如何解读这些结论</h3><div class="lg-grid3"><div class="lg-mini"><h4>事实（Observed）</h4><p>节点、边、入口及 sources 来自显式快照；每条边保留 kind、confidence、evidence、可追溯文件/查询。报告不会因为名称猜测而添加边。</p></div><div class="lg-mini"><h4>推导（Derived）</h4><p>跨包计数、SCC 循环、分层、入口可达闭包、共享核心、数据重力与代表链均由这些边确定性计算；循环/枢纽是核实线索，不是缺陷判定。</p></div><div class="lg-mini"><h4>缺口（Gaps）</h4><p>未解析入口、无出边、没有依赖/数据边、关系被截断、只有 accesses 而读写未分、未扫描类型、静态关系非运行时等全部显式列出。</p></div></div>';
  s8 += '<div class="lg-callout lg-callout--amber" style="margin-top:12px"><b>边界：</b>本报告不等于 SAP 运行时调用跟踪、业务逻辑/需求正确性、性能/安全/合规或上线评审；静态引用可能漏掉动态调用、接口多态、配置驱动、服务/作业/后台/定时/消息入口；标准对象与未扫描包的业务关系需继续补证。覆盖结论只反映当前证据覆盖。</div>';
  s8 += '<p class="lg-footer">报告生成：' + e(generatedAt) + ' · system-logic v0.8.0 · 快照 SHA-256 ' + e(snapshotHash || m.sha256 || '未提供') + ' · 产物目录 sap-artifacts/logic/' + e(reportId) + '/（路径以项目根为准，运行证据在 .sap-workbench/runs/）。</p>';
  P.push(s8 + '</section>');
  P.push('</main></div></body></html>');
  return P.join('\n');
}

/* ------------------------------ Markdown ------------------------------ */
function mdCell(v) { return String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>'); }
function mdTable(headers, rows) { return '| ' + headers.map(mdCell).join(' | ') + ' |\n| ' + headers.map(() => '---').join(' | ') + ' |\n' + (rows.length ? rows.map((r) => '| ' + r.map(mdCell).join(' | ') + ' |').join('\n') : '| ' + headers.map(() => '—').join(' | ') + ' |'); }
function mdChain(chain) { return chain.map((s, i) => (i ? ' → ' : '') + mdCell(s.name) + (s.via ? '（' + mdCell(s.via.label || '关系') + '）' : '')).join(''); }

export function renderSystemLogicMarkdown(analysis, { reportId, generatedAt, title }) {
  const a = analysis; const c = a.counts; const cov = a.coverage; const m = a.snapshot; const L = [];
  L.push('# ' + mdCell(title), '', '- 报告 ID：' + mdCell(reportId), '- 快照：' + mdCell(m.id) + '（schemaVersion 1，synthetic=' + m.synthetic + '）', '- 生成：' + mdCell(generatedAt) + ' · system-logic v0.8.0', '- 系统：' + mdCell(m.system || '未提供') + ' · 采集：' + mdCell(m.capturedAt || '未提供'), '- 来源：' + mdCell(m.source), '', m.synthetic ? '> **合成样例**：本报告由合成快照生成，不代表真实系统。' : '', '', '## 结论：' + mdCell(a.verdict.label), '', mdCell(a.verdict.text), '', '## 01 证据覆盖与结论', '', '| 指标 | 覆盖 | 分子/分母 |', '| --- | --- | --- |', '| 全节点有边覆盖 | ' + pct(cov.nodeIncident.ratio) + ' | ' + cov.nodeIncident.covered + ' / ' + cov.nodeIncident.total + ' |', '| 自定义节点有边覆盖 | ' + pct(cov.customNodeIncident.ratio) + ' | ' + cov.customNodeIncident.covered + ' / ' + cov.customNodeIncident.total + ' |', '| 直接证据边占比 | ' + pct(cov.edgeDirect.ratio) + ' | ' + cov.edgeDirect.covered + ' / ' + cov.edgeDirect.total + ' |', '| 入口解析率 | ' + pct(cov.entryResolution.ratio) + ' | ' + cov.entryResolution.covered + ' / ' + cov.entryResolution.total + ' |', '| 入口有出边率 | ' + pct(cov.entryChain.ratio) + ' | ' + cov.entryChain.covered + ' / ' + cov.entryChain.total + ' |', '| 入口可达自定义对象 | ' + pct(cov.entryReachCustom.ratio) + ' | ' + cov.entryReachCustom.covered + ' / ' + cov.entryReachCustom.total + ' |', '| 数据操作语义已知率 | ' + pct(cov.dataModeKnown.ratio) + ' | ' + cov.dataModeKnown.covered + ' / ' + cov.dataModeKnown.total + ' |', '', cov.note, '');
  if (m.description) L.push(mdCell(m.description), '');
  if (a.scope.description) L.push('**范围口径：** ' + mdCell(a.scope.description), '');
  const tm = new Map(); for (const n of a.graph.nodes) tm.set(n.type, (tm.get(n.type) || 0) + 1);
  L.push('## 02 全系统对象与包', '', '节点 ' + c.nodesTotal + '（自定义 ' + c.customNodes + '；标准/外部 ' + (c.nodesTotal - c.customNodes) + '）；关系 ' + c.edgesTotal + '（逻辑依赖 ' + c.dependencyEdges + ' / 数据 ' + c.dataEdges + '）；入口 ' + c.entriesTotal + '（已解析 ' + c.resolvedEntries + '，有出边 ' + c.tracedEntries + '）；自定义包 ' + c.packagesTotal + '。', '', '### 节点类型', '', mdTable(['类型', '含义', '节点数'], [...tm.entries()].sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1)).map(([k, v]) => [k, NODE_TYPE_LABELS[k] || k, v])), '', '### 主要自定义包（按对象数前 12）', '', mdTable(['包', '对象数', '内部关系', '跨包出', '跨包入', '外部出', '内聚度'], a.packages.topByObjects.slice(0, 12).map((p) => [p.package, p.nodes, p.internalEdges, p.crossEdgeCount, p.incomingCrossEdges, p.externalOut, pct(p.cohesion)])), '');
  L.push('## 03 跨包依赖与架构分层', '', '图：[包级逻辑拓扑](diagrams/system-topology.svg)', '', '### 最强跨包依赖对', '', mdTable(['从包', '到包', '关系数', '类型'], a.packages.topPairs.map((p) => [p.from, p.to, p.count, p.kinds.map((k) => k.label + ' ' + k.count).join('、')])), '', '### 包依赖矩阵（行=源包，列=目标包）', '', mdTable(['从包 \\ 到包', ...a.packages.matrix.packages], a.packages.matrix.packages.map((r, i) => [r, ...a.packages.matrix.cells[i]])), '', (a.packages.matrix.truncatedPackages ? '矩阵仅展示前 ' + a.packages.matrix.packages.length + ' / ' + a.packages.total + ' 个包；完整见 JSON。' : '矩阵覆盖全部 ' + a.packages.total + ' 个包。'), '', '### 包循环', '', a.packages.cycles.length ? a.packages.cycles.map((x) => '- ' + x.packages.join(' → ')).join('\n') : '未发现跨包循环。', '', '### 计算分层', '', '图：[计算层级分布](diagrams/logic-layers.svg)', '', a.layers.levels.map((l) => '- L' + l.level + '：' + l.count + ' 个自定义对象；示例：' + l.examples.map((x) => mdCell(x.name) + '（' + mdCell(x.typeLabel) + '）').join('、')).join('\n') || '暂无可计算层级。', '', a.layers.note, '', '### 对象枢纽（按总度数前 12）', '', mdTable(['对象', '类型', '包', '入度', '出度', '总度数', '入口可达'], a.hubs.customByDegree.map((h) => [h.name, h.typeLabel, h.package, h.inDegree, h.outDegree, h.totalDegree, (a.nodeMetrics.find((x) => x.id === h.id)?.reachableFromEntries || []).length])), '');
  L.push('## 04 入口到数据的全链路', '', '图：[代表性入口链](diagrams/entry-flow.svg)', '', '### 入口清单（显示 ' + Math.min(120, a.entryResults.length) + ' / ' + a.entryResults.length + '；完整见 JSON）', '', mdTable(['入口', '类型', '状态', '目标', '可达自定义', '数据存储', '链长', '说明'], a.entryResults.slice(0, 120).map((en) => [en.name, ENTRY_KIND_LABELS[en.kind] || en.kind, en.status === 'traced' ? '可追踪' : en.status === 'no-outgoing' ? '无出边/链缺口' : '未解析', en.node ? en.node.name : '—', en.reachableCustom, en.dataSinkCount, en.chainLength, en.description || en.unresolvedReason || ''])), '', '### 代表链（前 8）', '', a.entryResults.filter((x) => x.status === 'traced').sort((x, y) => y.chainLength - x.chainLength || y.dataSinkCount - x.dataSinkCount || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0)).slice(0, 8).map((en) => '- **' + mdCell(en.name) + '**（链长 ' + en.chainLength + (en.chainTruncated ? '，展示截断' : '') + '）：' + mdChain(en.chain) + (en.dataSinks.length ? '；最近数据存储：' + en.dataSinks.slice(0, 4).map((d) => mdCell(d.name) + '（' + mdCell(d.accessKinds.join('/') || '访问') + '）').join('、') : '')).join('\n') || '没有已解析且有出边的入口，无法生成代表链。', '', '未解析/无出边入口见 JSON 与 HTML 第 04 节；不视为空实现。', '');
  L.push('## 05 数据重力与共享核心', '', '图：[数据重力](diagrams/data-gravity.svg)', '', '### 数据存储（Top ' + a.data.stores.length + '）', '', mdTable(['数据存储', '类型', '包', '写', '读', '访问未分', '合计', '调用方', '入口覆盖'], a.data.stores.map((s) => [s.name, s.typeLabel, s.package, s.writes, s.reads, s.accesses, s.operations, s.callers, s.entryCoverage])), '', '操作合计 = 写 + 读 + 访问未分（边数）；accesses 仅表示读写未分。', '', '### 写入目标', '', a.data.writeTargets.length ? mdTable(['表/视图', '包', '写入', '读取', '入口覆盖'], a.data.writeTargets.map((s) => [s.name, s.package, s.writes, s.reads, s.entryCoverage])) : '没有 writes 边；不说明没有写操作（可能仅有 accesses）。', '', '### 共享核心（被多个入口可达）', '', a.shared.top.length ? mdTable(['节点', '类型', '包', '可达入口数', '入口示例'], a.shared.top.map((s) => [s.name, s.typeLabel, s.package, s.entryCount, s.entries.slice(0, 4).join('、')])) : '没有节点被两个及以上已解析入口可达。', '', '入口未覆盖的自定义对象：' + a.hubs.unreachable.total + ' / ' + c.customNodes + '。' + a.hubs.unreachable.note, '');
  L.push('## 06 循环与架构信号', '', '### 对象依赖循环（' + a.objectCycles.total + ' 个；显示前 ' + a.objectCycles.cycles.length + '）', '', a.objectCycles.cycles.length ? a.objectCycles.cycles.map((x) => '- ' + (x.selfLoop ? '自引用' : '循环 ' + x.size) + '：' + mdCell(x.names.join('、')) + '；包：' + mdCell(x.packages.join('、')) + (x.crossPackage ? '；跨包' : '')).join('\n') : '未发现对象依赖循环（依赖类边，含依赖类自环）。', '', '孤立对象：' + a.hubs.isolated.total + '（自定义 ' + a.hubs.isolated.customTotal + '）；仅表示快照无关系，不等于未使用。', '');
  L.push('## 07 来源、限制与缺口', '', '### 来源', '', a.sources.length ? mdTable(['ID', '标题', '类型', '状态', '路径', '摘要'], a.sources.map((s) => [s.id, s.title, s.kind, s.status, s.path || '—', s.summary || '—'])) : '快照未提供 sources。', '', '### 关系类型 / 置信度', '', mdTable(['kind', '含义', '边数'], a.provenance.edgeByKind.map((k) => [k.key, k.label, k.count])), '', mdTable(['confidence', '含义', '边数'], a.provenance.edgeByConfidence.map((k) => [k.key, k.label, k.count])), '', '### 全部缺口（' + a.gaps.length + '）', '', a.gaps.map((g) => '- **' + g.severity + '** \`' + g.code + '\`（' + (g.origin === 'engine' ? '规则推导' : '快照输入') + '）：' + mdCell(g.message)).join('\n') || '无缺口条目。', '');
  L.push('## 08 复跑与边界', '', '~~~bash', 'node .agents/skills/system-logic/scripts/system-logic.mjs --snapshot <system-scan.json>', '~~~', '', '- 报告只读消费显式快照；不连接 SAP、不写 SAP、不修改快照。', '- 事实=快照节点/边/入口/sources；推导=跨包聚合/SCC/分层/可达闭包/共享核心/代表链；缺口=所有未解析/无出边/截断/未分读写/未扫描。', '- 静态关系不等同运行时调用跟踪，可能漏掉动态调用、接口多态、配置驱动、后台/服务/作业/消息入口与标准对象关系；覆盖结论仅反映当前证据范围，不代表系统质量、业务正确性或上线资格。', '', '---', '报告生成：' + mdCell(generatedAt) + ' · system-logic v0.8.0 · 快照指纹：' + mdCell(m.sha256 || '未提供'), '');
  return L.join('\n').replace(/\n{3,}/g, '\n\n') + '\n';
}
