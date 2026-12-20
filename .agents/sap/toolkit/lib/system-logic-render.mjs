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

/* --------------------- layout primitives & story --------------------- */
const FENCE = String.fromCharCode(96).repeat(3);
function fmt(n) { return String(n ?? 0).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
function covTone(ratio) { return ratio === 0 ? 'red' : ratio < 0.5 ? 'amber' : 'brand'; }
function covRow2(label, sub, ratio, covered, total, tone = '') {
  const w = ratio === null || ratio === undefined ? 0 : Math.max(0, Math.min(100, Math.round(ratio * 100)));
  return '<div class="lg-cov-row"><div class="name">' + e(label) + '<small>' + e(sub) + '</small></div><div class="lg-track"><div class="lg-fill ' + (tone ? 'lg-fill--' + e(tone) : '') + '" style="width:' + w + '%"></div></div><div class="lg-cov-num">' + e(pct(ratio)) + ' <span class="lg-muted">（' + e(fmt(covered)) + ' / ' + e(fmt(total)) + '）</span></div></div>';
}
function fold(title, html, open = false) { return '<details class="lg-fold"' + (open ? ' open' : '') + '><summary>' + e(title) + '</summary><div class="lg-fold-body">' + html + '</div></details>'; }
function statLine(items) { return '<div class="lg-statline">' + items.map(([k, v]) => '<span><small>' + e(k) + '</small><b>' + e(v) + '</b></span>').join('') + '</div>'; }
function ringHtml(ratio, label, sub, delay) {
  const r = 30; const circ = 2 * Math.PI * r; const rr = ratio === null || ratio === undefined ? 0 : Math.max(0, Math.min(1, ratio)); const off = circ * (1 - rr);
  const tone = covTone(ratio); const text = ratio === null || ratio === undefined ? '—' : pct(ratio);
  return '<div class="lg-ring-card"><svg class="lg-ring" viewBox="0 0 76 76" role="img" aria-label="' + e(label + ' ' + text) + '"><circle class="lg-ring-track" cx="38" cy="38" r="' + r + '"/><circle class="lg-ring-val lg-ring-val--' + tone + '" cx="38" cy="38" r="' + r + '" stroke-dasharray="' + circ.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '" style="--circ:' + circ.toFixed(1) + ';--off:' + off.toFixed(1) + ';animation-delay:' + delay + 'ms"/><text x="38" y="42.5" text-anchor="middle" class="lg-ring-txt">' + e(text) + '</text></svg><div class="lg-ring-copy"><b>' + e(label) + '</b><small>' + e(sub) + '</small></div></div>';
}
function storyData(a) {
  const c = a.counts; const cov = a.coverage;
  const traced = a.entryResults.filter((en) => en.status === 'traced').sort((x, y) => y.chainLength - x.chainLength || y.dataSinkCount - x.dataSinkCount || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
  const longest = traced[0] || null; const pair = a.packages.topPairs[0] || null; const pkgCycle = a.packages.cycles[0] || null; const objCycle = a.objectCycles.cycles[0] || null; const hud = a.packages.hubs[0] || null;
  const store = a.data.stores[0] || null; const shared = a.shared.top[0] || null; const findings = [];
  if (pair) {
    const parts = []; if (objCycle) parts.push('最大对象 SCC ' + objCycle.size + ' 个对象'); if (pkgCycle) parts.push('最大包循环 ' + pkgCycle.size + ' 个包（' + pkgCycle.packages.slice(0, 3).join('、') + (pkgCycle.size > 3 ? '…' : '') + '）');
    findings.push({ kicker: '跨包耦合', stat: fmt(pair.count), unit: '条最强跨包关系', title: pair.from + ' → ' + pair.to, detail: '跨包依赖共 ' + fmt(a.packages.pairsTotal) + ' 对 / ' + fmt(c.crossPackageEdges) + ' 条边' + (parts.length ? '；' + parts.join('，') : '') + '。', href: '#s-packages', tone: 'brand' });
  } else findings.push({ kicker: '跨包耦合', stat: '0', unit: '对跨包关系', title: '未观测到跨包依赖', detail: '快照没有非 other 跨包关系；不表示系统没有依赖，请结合采集范围与缺口判断。', href: '#s-packages', tone: 'amber' });
  findings.push({ kicker: '入口链路', stat: c.resolvedEntries + '/' + c.entriesTotal, unit: '已解析入口', title: longest ? longest.name + ' · 链长 ' + longest.chainLength + ' 步' : '尚无有出边的入口链', detail: '可追踪入口 ' + c.tracedEntries + ' 个；入口可达自定义对象 ' + pct(cov.entryReachCustom.ratio) + '（' + fmt(cov.entryReachCustom.covered) + '/' + fmt(cov.entryReachCustom.total) + '）' + (c.unresolvedEntries ? '；' + c.unresolvedEntries + ' 个入口未解析，需补证' : '') + '。', href: '#s-entries', tone: 'brand' });
  if (store) findings.push({ kicker: '数据重力 & 共享核心', stat: fmt(store.operations), unit: 'Top 访问计数', title: store.name, detail: fmt(c.dataStoresWithEdges) + ' 个数据存储有访问边；共享核心 ' + c.sharedCoreNodes + ' 个' + (shared ? '，' + shared.name + ' 被 ' + shared.entryCount + ' 个入口可达' : '') + '；读写语义已知 ' + pct(cov.dataModeKnown.ratio) + '（' + cov.dataModeKnown.covered + '/' + cov.dataModeKnown.total + '），accesses 不当成读或写。', href: '#s-data', tone: 'amber' });
  else findings.push({ kicker: '数据重力 & 共享核心', stat: '0', unit: '条数据访问边', title: '未观测到数据访问关系', detail: '快照没有 reads/writes/accesses 数据边；不能推断系统无数据依赖。', href: '#s-data', tone: 'amber' });
  return { c, cov, traced, longest, pair, pkgCycle, objCycle, hub: a.hubs.customByDegree[0] || null, pkgHub: hud, store, shared, findings };
}
function readoutHtml(a, story) {
  const c = a.counts; const cov = a.coverage;
  const rings = [ringHtml(cov.customNodeIncident.ratio, '自定义节点有边覆盖', fmt(cov.customNodeIncident.covered) + ' / ' + fmt(cov.customNodeIncident.total), 80), ringHtml(cov.entryReachCustom.ratio, '入口可达自定义', fmt(cov.entryReachCustom.covered) + ' / ' + fmt(cov.entryReachCustom.total), 160), ringHtml(cov.edgeDirect.ratio, '直接证据边', fmt(cov.edgeDirect.covered) + ' / ' + fmt(cov.edgeDirect.total), 240), ringHtml(cov.dataModeKnown.ratio, '读写语义已知', cov.dataModeKnown.covered + ' / ' + cov.dataModeKnown.total, 320)].join('');
  return '<aside class="lg-readout" aria-label="证据覆盖速览"><div class="lg-readout-head"><span class="lg-readout-kicker">证据覆盖速览</span><span class="lg-muted">分子/分母来自显式快照</span></div><div class="lg-rings">' + rings + '</div><div class="lg-readout-foot"><span><b>' + c.warningGaps + '</b> warning</span><span><b>' + c.blockerGaps + '</b> blocker</span><span><b>' + c.unresolvedEntries + '</b> 未解析入口</span><a href="#s-evidence">缺口明细 →</a></div></aside>';
}
function findingsHtml(story) {
  return '<section class="lg-findings" aria-label="关键发现">' + story.findings.map((f, i) => '<article class="lg-finding lg-finding--' + f.tone + '" style="--delay:' + (120 + i * 70) + 'ms"><div class="lg-finding-kicker">' + e(f.kicker) + '</div><div class="lg-finding-stat"><b>' + e(f.stat) + '</b><span>' + e(f.unit) + '</span></div><h3>' + e(f.title) + '</h3><p>' + e(f.detail) + '</p><a class="lg-jump" href="' + e(f.href) + '">查看证据 →</a></article>').join('') + '</section>';
}
function funnelHtml(a, story) {
  const c = a.counts; const cov = a.coverage; const total = Math.max(1, c.entriesTotal);
  const row = (label, value, width, detail) => '<div class="lg-funnel-row"><span class="lg-funnel-label">' + e(label) + '</span><div class="lg-track"><div class="lg-fill" style="width:' + width + '%"></div></div><span class="lg-funnel-num"><b>' + e(fmt(value)) + '</b> ' + e(detail) + '</span></div>';
  const rows = row('全部入口', c.entriesTotal, 100, '100%') + row('已解析到节点', c.resolvedEntries, Math.round(c.resolvedEntries / total * 100), pct(c.entriesTotal ? c.resolvedEntries / c.entriesTotal : null)) + row('有出边链', c.tracedEntries, Math.round(c.tracedEntries / total * 100), pct(c.entriesTotal ? c.tracedEntries / c.entriesTotal : null));
  const reachW = cov.entryReachCustom.ratio === null || cov.entryReachCustom.ratio === undefined ? 0 : Math.round(cov.entryReachCustom.ratio * 100);
  return '<div class="lg-funnel"><div class="lg-funnel-left"><h3 class="lg-h3 lg-h3-tight">入口漏斗：从入口到可追踪链</h3>' + rows + '</div><div class="lg-funnel-reach"><span class="lg-funnel-label">入口可达自定义对象</span><div class="lg-reach-num"><b>' + e(fmt(cov.entryReachCustom.covered)) + '</b><span>/ ' + e(fmt(cov.entryReachCustom.total)) + '</span><strong>' + e(pct(cov.entryReachCustom.ratio)) + '</strong></div><div class="lg-track"><div class="lg-fill lg-fill--amber" style="width:' + reachW + '%"></div></div><p class="lg-muted">' + (story.longest ? '最长代表链 ' + e(story.longest.name) + ' · ' + e(story.longest.chainLength) + ' 步；' : '') + '仅从已解析入口计算可达闭包。</p></div></div>';
}
function statusBadge(status) { return status === 'traced' ? badge('可追踪', 'green') : status === 'no-outgoing' ? badge('无出边 / 链缺口', 'amber') : badge('未解析', 'red'); }
function entryTable(a, shown) {
  return table([{ label: '入口' }, { label: '类型' }, { label: '状态' }, { label: '目标节点' }, { label: '可达自定义', cls: 'num' }, { label: '数据存储', cls: 'num' }, { label: '链长', cls: 'num' }, { label: '说明' }], shown.map((en) => [mono(en.name), e(ENTRY_KIND_LABELS[en.kind] || en.kind), statusBadge(en.status), en.node ? mono(en.node.name) + ' ' + badge(NODE_TYPE_LABELS[en.node.type] || en.node.type, 'gray') : '<span class="lg-muted">' + e(en.unresolvedReason || '未解析') + '</span>', e(en.reachableCustom), e(en.dataSinkCount), e(en.chainLength), e(en.description || en.unresolvedReason || (en.status === 'no-outgoing' ? '已解析到对象，但未观测到任何出边（可能不在扫描范围或关系未采集）' : ''))]));
}

/* ------------------------------ HTML ------------------------------ */
export function renderSystemLogicHtml(analysis, { reportId, generatedAt, title, diagrams, snapshotHash }) {
  const a = analysis; const c = a.counts; const cov = a.coverage; const m = a.snapshot; const story = storyData(a);
  const nav = [['01', '证据覆盖与口径', 's-overview'], ['02', '对象、来源与包', 's-assets'], ['03', '跨包依赖与分层', 's-packages'], ['04', '入口链路与代表链', 's-entries'], ['05', '数据重力与共享核心', 's-data'], ['06', '循环与架构信号', 's-cycles'], ['07', '来源、限制与缺口', 's-evidence'], ['08', '复跑与证据边界', 's-repro']];
  const kpi = (k, v, s) => '<div class="lg-kpi"><div class="k">' + e(k) + '</div><div class="v">' + e(v) + '</div><div class="s">' + e(s) + '</div></div>';
  const P = [];
  P.push('<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + e(title + LOGIC_HTML_TITLE_SUFFIX) + '</title><style>' + DOC_CSS + '\n' + LOGIC_CSS + '</style></head><body>');
  P.push('<a class="skip-link" href="#main">跳到正文</a><header class="lg-top"><div class="lg-top-in"><a class="lg-brand" href="#main"><span class="lg-mark">SL</span><span><b>全系统逻辑反演</b><small>system-logic v0.8.0 · 离线只读报告</small></span></a><div class="lg-pills"><span class="lg-pill">快照 ' + e(m.id) + '</span><span class="lg-pill">' + e(fmt(c.nodesTotal)) + ' 节点 / ' + e(fmt(c.edgesTotal)) + ' 关系</span><span class="lg-pill lg-pill--' + e(a.verdict.tone) + '">' + e(a.verdict.label) + '</span></div></div></header>');
  P.push('<div class="lg-shell"><aside class="lg-toc"><div class="lg-toc-kicker">报告目录</div><div class="lg-toc-title">' + e(m.title) + '</div>' + nav.map(([n, label, id]) => '<a href="#' + e(id) + '"><b>' + e(n) + '</b>' + e(label) + '</a>').join('') + '<div class="lg-toc-meta"><div>报告 ID：' + e(reportId) + '</div><div>快照：' + e(m.id) + '</div><div>指纹：' + e((snapshotHash || m.sha256 || '未提供').slice(0, 20)) + '…</div><div class="lg-toc-links"><a href="#s-overview">先看结论与关键发现 ↓</a></div><div style="margin-top:7px"><a href="system-logic.json">结构化 JSON</a> · <a href="index.md">Markdown</a></div></div></aside>');
  P.push('<main class="lg-main" id="main">');
  P.push('<details class="lg-toc-m"><summary>报告目录与快照信息（8 节）</summary><nav class="lg-toc-m-nav">' + nav.map(([n, label, id]) => '<a href="#' + e(id) + '"><b>' + e(n) + '</b>' + e(label) + '</a>').join('') + '</nav><div class="lg-toc-m-meta">报告 ' + e(reportId) + ' · 快照 ' + e(m.id) + ' · 指纹 ' + e((snapshotHash || m.sha256 || '未提供').slice(0, 16)) + '…</div></details>');
  // Hero: compact split cover + animated coverage rings + collapsed meta
  const heroChips = '<span class="lg-chip">快照 <b>' + e(m.id) + '</b></span>' + (m.version ? '<span class="lg-chip">版本 <b>' + e(m.version) + '</b></span>' : '') + '<span class="lg-chip">生成 <b>' + e(generatedAt) + '</b></span>' + (m.system ? '<span class="lg-chip">系统 <b>' + e((m.system || '').split('·')[0].trim()) + '</b></span>' : '');
  const heroMeta = '<details class="lg-hero-meta"><summary>快照、来源与口径（' + e(m.id) + '）</summary><dl class="lg-meta-grid"><div><dt>快照 ID</dt><dd>' + e(m.id) + '</dd></div><div><dt>采集时间</dt><dd>' + e(m.capturedAt || '未提供') + '</dd></div><div><dt>生成时间</dt><dd>' + e(generatedAt) + '</dd></div><div><dt>版本 / 合成标记</dt><dd>' + e(m.version || '未提供') + ' · synthetic=' + e(String(m.synthetic)) + '</dd></div><div><dt>系统</dt><dd>' + e(m.system || '未提供') + '</dd></div><div><dt>快照指纹</dt><dd class="lg-mono">' + e(snapshotHash || m.sha256 || '未提供') + '</dd></div><div class="lg-meta-wide"><dt>来源</dt><dd>' + e(m.source) + '</dd></div></dl></details>';
  P.push('<section class="lg-hero"><div class="lg-cover-grid"><div class="lg-hero-copy"><div class="lg-eyebrow">全系统分析 · 结论先行</div><h1>' + e(m.title) + '</h1><p class="lg-sub">' + e(m.caption || '从显式全系统证据图反演入口、跨对象依赖、数据与共享核心；输出可追溯的链路、跨包矩阵、分层、循环与覆盖缺口。不是单模块报告，也不是生产验收结论。') + '</p><div class="lg-chips">' + heroChips + '</div></div>' + readoutHtml(a, story) + '</div>' + (m.synthetic ? '<div class="lg-synth">合成样例：节点、关系与入口来自合成快照，不代表真实系统。</div>' : '') + heroMeta + '</section>');
  P.push('<section class="lg-card lg-verdict lg-verdict--' + e(a.verdict.tone) + '"><div class="lg-verdict-head">' + badge('证据覆盖结论', a.verdict.tone === 'green' ? 'green' : a.verdict.tone === 'amber' ? 'amber' : 'red') + '<h2>' + e(a.verdict.label) + '</h2><span class="lg-verdict-gaps">' + badge('warning ' + c.warningGaps, c.warningGaps ? 'amber' : 'gray') + badge('blocker ' + c.blockerGaps, c.blockerGaps ? 'red' : 'gray') + '</span></div><p>' + e(a.verdict.text) + '</p></section>');
  P.push('<div class="lg-kpis">' + kpi('节点', fmt(c.nodesTotal), '自定义 ' + fmt(c.customNodes) + ' · 其他 ' + fmt(c.nodesTotal - c.customNodes)) + kpi('关系', fmt(c.edgesTotal), '逻辑依赖 ' + fmt(c.dependencyEdges) + ' · 数据 ' + fmt(c.dataEdges)) + kpi('入口', fmt(c.entriesTotal), '已解析 ' + c.resolvedEntries + ' · 可追踪 ' + c.tracedEntries + ' · 未解析 ' + c.unresolvedEntries) + kpi('入口可达自定义', pct(cov.entryReachCustom.ratio), fmt(cov.entryReachCustom.covered) + ' / ' + fmt(cov.entryReachCustom.total) + ' 个自定义对象') + kpi('对象循环 / 包循环', c.objectCycles + ' / ' + c.packageCycles, 'SCC 总数；是核实线索，不是缺陷判定') + kpi('数据缺口', String(c.gapsTotal), 'warning ' + c.warningGaps + ' · blocker ' + c.blockerGaps + ' · 输入 ' + c.inputGaps + ' · 规则 ' + c.engineGaps) + '</div>');
  P.push(findingsHtml(story));
  // 01 Overview & coverage
  let s1 = '<section class="lg-card lg-section" id="s-overview">' + sectionHead('01', '证据覆盖与口径', '覆盖度量只表示快照证据范围与可追溯性，不是系统质量、业务正确性或上线准确率分数。');
  s1 += '<h3 class="lg-h3">覆盖指标 <span class="lg-h3-note">分子 / 分母均来自显式快照</span></h3>' + covRow2('全节点有边覆盖', '至少有一条非 other 关系（含自环）的节点 / 全部节点', cov.nodeIncident.ratio, cov.nodeIncident.covered, cov.nodeIncident.total) + covRow2('自定义节点有边覆盖', '至少有一条关系的自定义对象 / 自定义对象总数', cov.customNodeIncident.ratio, cov.customNodeIncident.covered, cov.customNodeIncident.total, 'amber') + covRow2('直接证据边', 'confidence=direct / 全部关系边；间接证据单独保留', cov.edgeDirect.ratio, cov.edgeDirect.covered, cov.edgeDirect.total, 'green') + covRow2('入口解析率', 'entries[].node 存在并解析到节点 / 入口总数', cov.entryResolution.ratio, cov.entryResolution.covered, cov.entryResolution.total) + covRow2('入口有出边率', '入口节点至少有一条非 other 出边 / 入口总数', cov.entryChain.ratio, cov.entryChain.covered, cov.entryChain.total) + covRow2('入口可达自定义', '入口可达闭包包含的自定义对象 / 自定义对象总数', cov.entryReachCustom.ratio, cov.entryReachCustom.covered, cov.entryReachCustom.total, 'amber') + covRow2('数据操作语义已知', 'reads + writes / 全部数据边；accesses 表示未区分读写', cov.dataModeKnown.ratio, cov.dataModeKnown.covered, cov.dataModeKnown.total, 'amber');
  const priorityGaps = a.gaps.filter((g) => g.severity !== 'info'); const infoGapCount = a.gaps.length - priorityGaps.length;
  s1 += '<h3 class="lg-h3">优先补证：warning / blocker（' + priorityGaps.length + '）</h3>' + (priorityGaps.length ? gapsHtml(priorityGaps) : '<div class="lg-callout lg-callout--green">没有 warning / blocker 级规则缺口；仍需结合 info 级限制与覆盖指标阅读。</div>') + (infoGapCount ? '<p class="lg-muted lg-after">另有 ' + infoGapCount + ' 项 info 级口径限制（静态引用非运行时、读写未分、未扫描类型等），完整列表见第 07 节。</p>' : '');
  const scopeBits = []; if (m.description) scopeBits.push('<p class="lg-p">' + e(m.description) + '</p>'); scopeBits.push('<p class="lg-p"><b>来源：</b>' + e(m.source) + '</p>'); if (a.scope.description) scopeBits.push('<p class="lg-p"><b>范围：</b>' + e(a.scope.description) + '</p>'); scopeBits.push('<p class="lg-muted">' + e(cov.note) + '</p>');
  s1 += fold('统计口径、来源与快照说明', scopeBits.join(''));
  P.push(s1 + '</section>');
  // 02 Assets
  let s2 = '<section class="lg-card lg-section" id="s-assets">' + sectionHead('02', '全系统对象与包', '快照里的对象类型、来源与包分布；这是盘点事实，不等同于业务重要性或质量排名。');
  const typeMap = new Map(); for (const n of a.graph.nodes) typeMap.set(n.type, (typeMap.get(n.type) || 0) + 1);
  const typeRows = [...typeMap.entries()].sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1));
  const originMap = new Map(); for (const n of a.graph.nodes) originMap.set(n.origin, (originMap.get(n.origin) || 0) + 1);
  s2 += statLine([['自定义包', fmt(c.packagesTotal)], ['自定义对象', fmt(c.customNodes)], ['标准来源节点', fmt(c.standardOriginNodes)], ['外部入口占位', fmt(c.externalOriginNodes)]]);
  s2 += '<div class="lg-grid2"><div><h3 class="lg-h3">节点类型分布</h3>' + table([{ label: '类型' }, { label: '含义' }, { label: '节点数', cls: 'num' }], typeRows.map(([k, v]) => [mono(k), e(NODE_TYPE_LABELS[k] || k), e(fmt(v))])) + '</div><div><h3 class="lg-h3">来源口径</h3>' + table([{ label: 'origin' }, { label: '含义' }, { label: '节点数', cls: 'num' }], [...originMap.entries()].sort((x, y) => y[1] - x[1]).map(([k, v]) => [mono(k), e(ORIGIN_LABELS[k] || k), e(fmt(v))])) + (a.scope.includedTypes.length ? '<p class="lg-muted lg-after">包含类型：' + e(a.scope.includedTypes.join('、')) + '</p>' : '') + (a.scope.excluded.length ? '<p class="lg-muted">明确排除：' + e(a.scope.excluded.join('；')) + '</p>' : '') + '</div></div>';
  const topPkgs = a.packages.topByObjects.slice(0, 10);
  if (topPkgs.length) {
    const maxPkg = Math.max(1, ...topPkgs.map((p) => p.nodes));
    s2 += '<h3 class="lg-h3">自定义包规模（对象数 Top ' + topPkgs.length + ' / 共 ' + c.packagesTotal + '）</h3><div class="lg-ranklist">' + topPkgs.map((p) => '<div class="lg-rank-row"><div class="lg-rank-name">' + mono(p.package) + '<small>内部 ' + e(fmt(p.internalEdges)) + ' · 跨包出 ' + e(fmt(p.crossEdgeCount)) + ' · 入 ' + e(fmt(p.incomingCrossEdges)) + ' · 外部出 ' + e(fmt(p.externalOut)) + ' · 内聚 ' + e(pct(p.cohesion)) + '</small></div><div class="lg-track"><div class="lg-fill" style="width:' + Math.round(p.nodes / maxPkg * 100) + '%"></div></div><div class="lg-rank-val"><b>' + e(fmt(p.nodes)) + '</b> 对象</div></div>').join('') + '</div>';
    s2 += fold('完整包统计表（Top ' + a.packages.topByObjects.slice(0, 12).length + '，7 列）', table([{ label: '包' }, { label: '对象数', cls: 'num' }, { label: '内部关系', cls: 'num' }, { label: '跨包出', cls: 'num' }, { label: '跨包入', cls: 'num' }, { label: '外部出', cls: 'num' }, { label: '内聚度', cls: 'num' }], a.packages.topByObjects.slice(0, 12).map((p) => [mono(p.package), e(fmt(p.nodes)), e(fmt(p.internalEdges)), e(fmt(p.crossEdgeCount)), e(fmt(p.incomingCrossEdges)), e(fmt(p.externalOut)), e(pct(p.cohesion))])));
  } else s2 += empty('没有 origin=custom 的包节点。');
  P.push(s2 + '</section>');
  // 03 Packages & layers
  let s3 = '<section class="lg-card lg-section" id="s-packages">' + sectionHead('03', '跨包依赖与架构分层', '由快照边确定性聚合：跨包依赖对、最长依赖层、对象枢纽与包级拓扑；不把名称或目录结构冒充真实调用关系。');
  const levelRange = a.layers.levels.length ? 'L' + a.layers.levels[0].level + '–L' + a.layers.levels[a.layers.levels.length - 1].level : '—';
  s3 += statLine([['跨包关系对', fmt(a.packages.pairsTotal)], ['跨包边', fmt(c.crossPackageEdges)], ['计算层级', levelRange], ['自定义对象枢纽', story.hub ? story.hub.name : '—']]);
  s3 += '<h3 class="lg-h3">包级逻辑拓扑</h3><figure class="lg-figure">' + diagrams.topology.svg + '</figure><figcaption class="lg-figcap">图 1：跨包聚合拓扑（包为节点，箭头从关系源包指向目标包；按跨包度取前 8，最多 14 条边）。' + (diagrams.topology.meta.truncated ? ' 已截断显示，详见矩阵与 JSON。' : '') + '</figcaption>';
  const pairRows = a.packages.topPairs.map((p) => [mono(p.from), mono(p.to), e(fmt(p.count)), p.kinds.map((k) => badge(k.label + ' ' + k.count, 'blue')).join(' ')]);
  s3 += '<h3 class="lg-h3">最强跨包依赖对（Top ' + Math.min(8, pairRows.length) + ' / 共 ' + fmt(a.packages.pairsTotal) + ' 对）</h3>' + (pairRows.length ? table([{ label: '从包（依赖方/访问方）' }, { label: '到包（被依赖/数据）' }, { label: '关系数', cls: 'num' }, { label: '关系类型' }], pairRows.slice(0, 8)) + (pairRows.length > 8 ? fold('展开其余 ' + (pairRows.length - 8) + ' 对跨包依赖', table([{ label: '从包（依赖方/访问方）' }, { label: '到包（被依赖/数据）' }, { label: '关系数', cls: 'num' }, { label: '关系类型' }], pairRows.slice(8))) : '') : empty('暂无跨包关系。'));
  s3 += fold('包依赖矩阵（行=关系源包，列=目标包；' + a.packages.matrix.packages.length + ' × ' + a.packages.matrix.packages.length + '）', packageMatrixHtml(a.packages.matrix));
  s3 += '<h3 class="lg-h3">计算分层 <span class="lg-h3-note">从数据/被依赖端到调用方</span></h3><figure class="lg-figure">' + diagrams.layers.svg + '</figure><figcaption class="lg-figcap">图 2：自定义对象按依赖层分布；强连通循环合并到同一层。' + e(a.layers.note) + '</figcaption>';
  s3 += (a.layers.levels.length ? fold('各层代表对象与数量（' + a.layers.levels.length + ' 层）', table([{ label: '层级', cls: 'num' }, { label: '自定义对象数', cls: 'num' }, { label: '代表对象（按度数）' }], a.layers.levels.map((l) => ['L' + l.level, e(fmt(l.count)), l.examples.map((x) => badge(x.name + ' · ' + (NODE_TYPE_LABELS[x.type] || x.type) + ' · ' + x.package, 'gray')).join(' ')]))) : empty('暂无可计算层级（无非 other 关系）。')) + (a.layers.truncated ? '<p class="lg-muted lg-after">层数过多，仅展示前 ' + a.layers.levels.length + ' 层；最高层 ' + e(a.layers.maxLevel) + '。</p>' : '') + '<p class="lg-muted lg-after">已分配自定义对象 ' + e(fmt(a.layers.assignedCustom)) + ' 个；未分配（没有任何非 other 关系）' + e(fmt(a.layers.unassigned)) + ' 个节点。层级由快照关系图推导，不是 SAP 官方架构分层，也不代表运行时深度。</p>';
  if (a.hubs.customByDegree.length) { const mm = new Map(a.nodeMetrics.map((x) => [x.id, x])); s3 += fold('对象枢纽（自定义对象按总度数 Top ' + a.hubs.customByDegree.length + '）', table([{ label: '对象' }, { label: '类型' }, { label: '包' }, { label: '入度', cls: 'num' }, { label: '出度', cls: 'num' }, { label: '总度数', cls: 'num' }, { label: '入口可达', cls: 'num' }], a.hubs.customByDegree.map((h) => [mono(h.name), e(h.typeLabel), mono(h.package), e(fmt(h.inDegree)), e(fmt(h.outDegree)), e(fmt(h.totalDegree)), e((mm.get(h.id)?.reachableFromEntries || []).length)]))); }
  P.push(s3 + '</section>');
  // 04 Entries
  let s4 = '<section class="lg-card lg-section" id="s-entries">' + sectionHead('04', '入口链路与代表链', '从入口节点按关系边有向遍历；先看漏斗与最长代表链，再看全部入口。代表链是凝聚图上的最长路径（优先以数据存储收尾，循环合并），不是运行时跟踪。');
  s4 += funnelHtml(a, story);
  s4 += '<figure class="lg-figure">' + diagrams.entry.svg + '</figure><figcaption class="lg-figcap">图 3：代表性入口链（最多 5 个有出边入口；链长超过 6 步标注剩余步数）。代表链不是唯一执行路径。</figcaption>';
  const tracedTop = story.traced.slice(0, 6);
  s4 += '<h3 class="lg-h3">代表链明细（按链长 / 数据存储取前 ' + tracedTop.length + ' / 共 ' + story.traced.length + ' 个可追踪入口）</h3>';
  if (tracedTop.length) s4 += tracedTop.map((en) => '<div class="lg-entry-card"><h4>' + e(en.name) + ' <span class="lg-muted">· ' + e(ENTRY_KIND_LABELS[en.kind] || en.kind) + ' · 入口 ' + e(en.id) + ' · 可达 ' + e(fmt(en.reachableTotal)) + ' 节点 / ' + e(fmt(en.dataSinkCount)) + ' 数据存储</span></h4>' + chainHtml(en.chain) + '<div class="lg-entry-meta">链长 ' + e(en.chainLength) + (en.chainTruncated ? '（展示截断）' : '') + (en.dataSinks.length ? ' · 最近数据存储：' + en.dataSinks.slice(0, 5).map((d) => mono(d.name) + ' ' + badge((d.accessKinds || []).join('/') || '访问关系未分类', 'teal')).join(' ') : '') + '</div></div>').join('');
  else s4 += empty('没有已解析且有出边的入口，无法生成代表链。');
  const unresolvedList = a.entryResults.filter((en) => en.status === 'unresolved'); if (unresolvedList.length) s4 += '<p class="lg-muted lg-after">未解析入口（' + unresolvedList.length + '）：' + unresolvedList.slice(0, 8).map((en) => mono(en.name)).join(' ') + (unresolvedList.length > 8 ? ' …' : '') + '</p>';
  const shownEntries = a.entryResults.slice(0, 120);
  const entryFull = '<h4 class="lg-h5">入口清单（显示 ' + shownEntries.length + ' / ' + a.entryResults.length + '；完整 JSON）</h4>' + (shownEntries.length ? entryTable(a, shownEntries) : empty('快照未提供入口。'));
  const noOut = a.entryResults.filter((en) => en.status !== 'traced');
  const noOutHtml = noOut.length ? '<h4 class="lg-h5">未解析 / 无出边入口（' + noOut.length + ' 个，不视作空实现）</h4>' + table([{ label: '入口' }, { label: '状态' }, { label: '说明' }], noOut.slice(0, 120).map((en) => [mono(en.name), badge(en.status === 'unresolved' ? '未解析' : '无出边', en.status === 'unresolved' ? 'red' : 'amber'), e(en.unresolvedReason || (en.node ? '已解析到节点 ' + en.node.name + '；未观测到任何非 other 出边' : '未解析'))])) : '';
  s4 += fold('全部入口清单（' + a.entryResults.length + ' 项）与未解析 / 无出边说明（' + noOut.length + ' 项）', entryFull + noOutHtml);
  P.push(s4 + '</section>');
  // 05 Data
  let s5 = '<section class="lg-card lg-section" id="s-data">' + sectionHead('05', '数据重力与共享核心', '数据存储按入边访问计数；共享核心是被多个入口共同可达的节点。只有 accesses 时明确读写未分，不推断读或写。');
  s5 += statLine([['被访问数据存储', fmt(c.dataStoresWithEdges)], ['数据访问边', fmt(c.dataEdges)], ['共享核心节点', fmt(c.sharedCoreNodes)], ['读写语义已知', pct(cov.dataModeKnown.ratio)]]);
  s5 += '<figure class="lg-figure">' + diagrams.data.svg + '</figure><figcaption class="lg-figcap">图 4：入边数据操作 Top 数据存储（writes / reads / accesses 堆叠）；静态访问计数，非性能或数据量排位。</figcaption>';
  s5 += '<h3 class="lg-h3">数据存储被访问排行（Top ' + a.data.stores.length + '）</h3>';
  const storeRows = a.data.stores.map((s) => [mono(s.name), e(s.typeLabel), mono(s.package), e(s.writes), e(s.reads), e(s.accesses), e(s.operations), e(s.callers), e(s.entryCoverage)]);
  const storeHeads = [{ label: '数据存储' }, { label: '类型' }, { label: '包' }, { label: '写', cls: 'num' }, { label: '读', cls: 'num' }, { label: '访问未分', cls: 'num' }, { label: '合计', cls: 'num' }, { label: '调用方', cls: 'num' }, { label: '入口覆盖', cls: 'num' }];
  s5 += storeRows.length ? table(storeHeads, storeRows.slice(0, 8)) + (storeRows.length > 8 ? fold('展开其余 ' + (storeRows.length - 8) + ' 个数据存储', table(storeHeads, storeRows.slice(8))) : '') : empty('暂无数据访问边；不能按无数据/无依赖处理，请查看缺口与来源。');
  s5 += '<p class="lg-muted lg-after">操作合计 = 写 + 读 + 访问未分（边数）；accesses 仅表示 where-used 等证据未区分读写，不等同于读取或写入。</p>';
  const sharedRows = a.shared.top.map((s) => [mono(s.name), e(s.typeLabel), mono(s.package), e(s.entryCount), s.entries.slice(0, 4).map((x) => badge(String(x).replace(/^TCODE:/, ''), 'gray')).join(' ')]);
  const sharedTable = sharedRows.length ? table([{ label: '共享节点' }, { label: '类型' }, { label: '包' }, { label: '可达入口数', cls: 'num' }, { label: '入口示例' }], sharedRows.slice(0, 8)) + (sharedRows.length > 8 ? fold('展开其余 ' + (sharedRows.length - 8) + ' 个共享核心节点', table([{ label: '共享节点' }, { label: '类型' }, { label: '包' }, { label: '可达入口数', cls: 'num' }, { label: '入口示例' }], sharedRows.slice(8))) : '') : empty('没有入口可达数据时无法计算共享核心。');
  const writeTable = a.data.writeTargets.length ? table([{ label: '表/视图' }, { label: '包' }, { label: '写入', cls: 'num' }, { label: '读取', cls: 'num' }, { label: '入口覆盖', cls: 'num' }], a.data.writeTargets.map((s) => [mono(s.name), mono(s.package), e(s.writes), e(s.reads), e(s.entryCoverage)])) : empty('没有 writes 边；可能是只采集到 accesses（读写未分），不能说明没有写操作。');
  s5 += '<div class="lg-grid2"><div><h3 class="lg-h3">共享核心（≥2 入口可达）</h3>' + sharedTable + '</div><div><h3 class="lg-h3">写入目标（Top ' + a.data.writeTargets.length + '）</h3>' + writeTable + '</div></div>';
  s5 += '<h3 class="lg-h3">入口未覆盖的自定义对象（快照口径）</h3><div class="lg-callout">共 <b>' + e(fmt(a.hubs.unreachable.total)) + ' / ' + e(fmt(c.customNodes)) + '</b> 个自定义对象未出现在任何已解析入口的可达闭包中。' + e(a.hubs.unreachable.note) + '</div>';
  if (a.hubs.unreachable.sample.length) s5 += fold('入口未覆盖对象示例（' + a.hubs.unreachable.sample.length + ' 个）', table([{ label: '对象' }, { label: '类型' }, { label: '包' }], a.hubs.unreachable.sample.map((x) => [mono(x.name), e(x.typeLabel), mono(x.package)])));
  P.push(s5 + '</section>');
  // 06 Cycles
  let s6 = '<section class="lg-card lg-section" id="s-cycles">' + sectionHead('06', '循环与架构信号', '强连通分量、孤立对象与枢纽是结构信号，用于人工核实；循环或高耦合并不自动等于缺陷。');
  s6 += statLine([['对象循环 SCC', String(c.objectCycles)], ['包循环 SCC', String(c.packageCycles)], ['孤立节点', fmt(c.isolatedTotal)], ['自定义孤立', fmt(c.isolatedCustom)]]);
  s6 += '<div class="lg-grid2"><div><h3 class="lg-h3">对象依赖循环（' + a.objectCycles.total + ' 个 SCC' + (a.objectCycles.truncated ? '，清单截断' : '') + '）</h3>' + (a.objectCycles.cycles.length ? '<div class="lg-gap-list">' + a.objectCycles.cycles.map((x) => '<div class="lg-gap">' + badge(x.selfLoop ? '自引用循环' : '对象循环 ' + x.size, 'amber') + '<span>' + e(x.names.slice(0, 10).join('、')) + (x.names.length > 10 ? ' …' : '') + (x.membersTruncated ? '（成员截断）' : '') + '<br><span class="lg-muted">包：' + e(x.packages.slice(0, 8).join('、')) + (x.packages.length > 8 ? ' … 共 ' + x.packages.length + ' 包' : '') + (x.crossPackage ? ' · 跨包' : ' · 包内') + '</span></span></div>').join('') + '</div>' : empty('未发现对象依赖循环（calls/uses/implements/inherits/service-binding/exposes，含依赖类自环）。')) + '</div>';
  s6 += '<div><h3 class="lg-h3">包循环（SCC 大小 &gt; 1）</h3>' + (a.packages.cycles.length ? '<div class="lg-gap-list">' + a.packages.cycles.map((cy) => '<div class="lg-gap">' + badge('包循环 ' + cy.size, 'amber') + '<span>' + cy.packages.slice(0, 10).map((p) => mono(p)).join(' → ') + (cy.size > 10 ? ' … <span class="lg-muted">共 ' + cy.size + ' 包</span>' : '') + (cy.size > 10 ? fold('展开该循环全部 ' + cy.size + ' 个包', '<p class="lg-p">' + cy.packages.map((p) => mono(p)).join(' ') + '</p>') : '') + '</span></div>').join('') + '</div>' + (a.packages.cycleCount > a.packages.cycles.length ? '<p class="lg-muted lg-after">共 ' + a.packages.cycleCount + ' 个包循环，仅显示前 ' + a.packages.cycles.length + ' 个；完整见 JSON。</p>' : '') : empty('未发现跨包循环；包内对象循环见左侧。')) + '<div class="lg-callout lg-callout--amber"><b>架构信号摘要：</b>对象循环 ' + e(c.objectCycles) + ' 个、包循环 ' + e(c.packageCycles) + ' 个；跨包依赖 ' + e(fmt(a.packages.pairsTotal)) + ' 对，最强 ' + e(a.packages.topPairs[0] ? a.packages.topPairs[0].from + ' → ' + a.packages.topPairs[0].to + '（' + a.packages.topPairs[0].count + ' 条）' : '暂无') + '；对象枢纽 ' + e(story.hub ? story.hub.name + '（总度数 ' + story.hub.totalDegree + '）' : '暂无') + '；数据存储被访问 ' + e(fmt(c.dataStoresWithEdges)) + ' 个，操作语义已知率 ' + e(pct(cov.dataModeKnown.ratio)) + '。</div></div></div>';
  s6 += fold('孤立对象（' + fmt(a.hubs.isolated.total) + ' 个；自定义 ' + fmt(a.hubs.isolated.customTotal) + '，显示前 ' + a.hubs.isolated.sample.length + ' 个）', '<p class="lg-p">孤立只表示快照内没有任何关系边，不等于未使用；常见于 DDIC 类型、包对象或尚未扫描的关系类型。</p>' + (a.hubs.isolated.sample.length ? table([{ label: '对象' }, { label: '类型' }, { label: '包' }], a.hubs.isolated.sample.map((x) => [mono(x.name), e(x.typeLabel), mono(x.package)])) : empty('没有孤立对象。')));
  P.push(s6 + '</section>');
  // 07 Evidence & gaps
  let s7 = '<section class="lg-card lg-section" id="s-evidence">' + sectionHead('07', '来源、限制与缺口', '每条来源、边类型、置信度与缺口都保留；未读取或未提供按缺口处理，不按 0、无、通过或已确认解释。');
  const infoGaps = a.gaps.filter((g) => g.severity === 'info');
  s7 += statLine([['warning', String(c.warningGaps)], ['blocker', String(c.blockerGaps)], ['info', String(infoGaps.length)], ['证据来源', String(a.sources.length)]]);
  s7 += '<h3 class="lg-h3">需处理的 warning / blocker 缺口（' + priorityGaps.length + ' 项）</h3>' + (priorityGaps.length ? gapsHtml(priorityGaps) : '<div class="lg-callout lg-callout--green">没有 warning / blocker 级规则缺口。</div>');
  if (infoGaps.length) s7 += fold('info 级口径限制（' + infoGaps.length + ' 项；完整说明）', gapsHtml(infoGaps));
  s7 += fold('证据来源（' + a.sources.length + ' 项）', a.sources.length ? table([{ label: 'ID' }, { label: '标题' }, { label: '类型' }, { label: '状态' }, { label: '路径' }, { label: '摘要' }], a.sources.map((s) => [mono(s.id), e(s.title), e(s.kind), badge(s.status, s.status === 'provided' ? 'green' : s.status === 'unverified' ? 'amber' : 'red'), mono(s.path || '—'), e(s.summary || '—')])) : empty('快照未提供 sources 证据清单。'));
  s7 += fold('关系类型、置信度与 evidenceRef 分布', '<div class="lg-grid2"><div><h4 class="lg-h5">关系类型</h4>' + table([{ label: 'kind' }, { label: '含义' }, { label: '边数', cls: 'num' }], a.provenance.edgeByKind.map((k) => [mono(k.key), e(k.label), e(fmt(k.count))])) + '</div><div><h4 class="lg-h5">置信度</h4>' + table([{ label: 'confidence' }, { label: '含义' }, { label: '边数', cls: 'num' }], a.provenance.edgeByConfidence.map((k) => [mono(k.key), e(k.label), e(fmt(k.count))])) + '<h4 class="lg-h5">evidenceRef Top ' + Math.min(12, a.provenance.sourceUsage.length) + '</h4>' + table([{ label: 'evidenceRef' }, { label: '边数', cls: 'num' }], a.provenance.sourceUsage.slice(0, 12).map((u) => [mono(u.key), e(fmt(u.count))])) + '</div></div>');
  P.push(s7 + '</section>');
  // 08 Reproduce & boundary
  let s8 = '<section class="lg-card lg-section" id="s-repro">' + sectionHead('08', '复跑与证据边界', '把全系统证据固化为可重复输入；报告只做确定性图分析，不修改任何 SAP 对象、快照或源系统。');
  s8 += '<div class="lg-grid2"><div><h3 class="lg-h3">复跑命令（离线，只读）</h3><div class="lg-code">node .agents/skills/system-logic/scripts/system-logic.mjs --snapshot &lt;system-scan.json&gt;\n# 可选：--id &lt;报告ID&gt; --root &lt;项目根&gt;</div><p class="lg-muted lg-after">产物：<code>index.html</code> / <code>index.md</code> / <code>system-logic.json</code> / <code>manifest.json</code> + 4 张 SVG；运行证据在 <code>.sap-workbench/runs/</code>。</p></div><div><h3 class="lg-h3">如何解读</h3><div class="lg-minis"><div class="lg-mini"><h4>事实（Observed）</h4><p>节点、边、入口与 sources 来自显式快照；每条边保留 kind、confidence、evidence 与可追溯引用，不按名称猜测边。</p></div><div class="lg-mini"><h4>推导（Derived）</h4><p>跨包聚合、SCC 循环、分层、可达闭包、共享核心、数据重力与代表链由边确定性计算；信号是核实线索，不是缺陷判定。</p></div><div class="lg-mini"><h4>缺口（Gaps）</h4><p>未解析入口、无出边、关系/清单截断、读写未分、未扫描类型、静态引用非运行时等全部显式披露。</p></div></div></div></div>';
  s8 += '<div class="lg-callout lg-callout--amber"><b>边界：</b>本报告不是 SAP 运行时调用跟踪，也不判断业务逻辑/需求正确性、性能/安全/合规或上线资格；静态引用可能漏掉动态调用、接口多态、配置驱动及服务/作业/后台/定时/消息入口，标准对象与未扫描包需继续补证。覆盖结论只反映当前证据覆盖范围。</div>';
  s8 += '<p class="lg-footer">报告生成：' + e(generatedAt) + ' · system-logic v0.8.0 · 快照 SHA-256 ' + e(snapshotHash || m.sha256 || '未提供') + ' · 产物目录 sap-artifacts/logic/' + e(reportId) + '/（路径以项目根为准，运行证据在 .sap-workbench/runs/）。</p>';
  P.push(s8 + '</section>');
  P.push('</main></div></body></html>');
  return P.join('\n');
}

/* ------------------------------ Markdown ------------------------------ */
function mdCell(v) { return String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>'); }
function mdTable(headers, rows) { return '| ' + headers.map(mdCell).join(' | ') + ' |\n| ' + headers.map(() => '---').join(' | ') + ' |\n' + (rows.length ? rows.map((r) => '| ' + r.map(mdCell).join(' | ') + ' |').join('\n') : '| ' + headers.map(() => '—').join(' | ') + ' |'); }
function mmLabel(s) { return mdCell(String(s ?? '')).replace(/"/g, '&quot;').slice(0, 90); }
function barText(ratio, width = 10) { if (ratio === null || ratio === undefined) return '—'; const n = Math.round(Math.max(0, Math.min(1, ratio)) * width); return '█'.repeat(n) + '░'.repeat(Math.max(0, width - n)); }
function mdFold(summary, body) { return ['<details>', '<summary>' + mdCell(summary) + '</summary>', '', body, '', '</details>'].join('\n'); }
function mermaidTop(a, story) {
  const pairs = a.packages.topPairs.slice(0, 8); if (!pairs.length) return '';
  const ids = new Map(); const lines = ['flowchart LR']; const getName = (p) => { if (!ids.has(p)) { const id = 'P' + ids.size; ids.set(p, id); lines.push('  ' + id + '["' + mmLabel(p) + '"]'); } return ids.get(p); };
  for (const pair of pairs) lines.push('  ' + getName(pair.from) + ' -->|"' + mmLabel(pair.count + ' 条') + '"| ' + getName(pair.to));
  return FENCE + 'mermaid\n' + lines.join('\n') + '\n' + FENCE;
}
function mermaidChain(entry) {
  if (!entry || !entry.chain || entry.chain.length < 2) return '';
  const lines = ['flowchart LR'];
  entry.chain.forEach((s, i) => { const sub = (NODE_TYPE_LABELS[s.type] || s.type) + (s.package ? ' · ' + s.package : ''); lines.push('  N' + i + '["' + mmLabel(s.name + ' · ' + sub) + '"]'); if (i > 0) lines.push('  N' + (i - 1) + ' -->|"' + mmLabel(s.via?.label || '关系') + '"| N' + i); });
  return FENCE + 'mermaid\n' + lines.join('\n') + '\n' + FENCE;
}
function coverageMdTable(cov) {
  const rows = [['全节点有边覆盖', cov.nodeIncident], ['自定义节点有边覆盖', cov.customNodeIncident], ['直接证据边', cov.edgeDirect], ['入口解析率', cov.entryResolution], ['入口有出边率', cov.entryChain], ['入口可达自定义', cov.entryReachCustom], ['数据操作语义已知', cov.dataModeKnown]];
  return '| 覆盖指标 | 进度 | 数值 | 分子 / 分母 |\n| --- | --- | --- | --- |\n' + rows.map(([label, x]) => '| ' + mdCell(label) + ' | `' + barText(x.ratio) + '` ' + mdCell(pct(x.ratio)) + ' | ' + mdCell(pct(x.ratio)) + ' | ' + mdCell(fmt(x.covered) + ' / ' + fmt(x.total)) + ' |').join('\n');
}

export function renderSystemLogicMarkdown(analysis, { reportId, generatedAt, title }) {
  const a = analysis; const c = a.counts; const cov = a.coverage; const m = a.snapshot; const story = storyData(a); const L = [];
  L.push('# ' + mdCell(title), '');
  L.push('> **' + mdCell(a.verdict.label) + '** · 报告 ' + mdCodeSafe(reportId) + ' · 快照 ' + mdCodeSafe(m.id) + ' · 生成 ' + mdCell(generatedAt) + ' · system-logic v0.8.0');
  L.push('>', '> **来源：** ' + mdCell(m.source), '>', '> **系统：** ' + mdCell(m.system || '未提供') + ' · **采集：** ' + mdCell(m.capturedAt || '未提供') + ' · **版本：** ' + mdCell(m.version || '未提供') + ' · **synthetic=' + m.synthetic + '**');
  if (m.synthetic) L.push('', '> **合成样例**：本报告由合成快照生成，不代表真实系统。');
  L.push('', '**结论摘要：** ' + mdCell(a.verdict.text), '');
  L.push('## 30 秒看懂', '', '**关键数字**', '', mdTable(['维度', '数值', '说明'], [['节点', fmt(c.nodesTotal), '自定义 ' + fmt(c.customNodes) + ' / 其他 ' + fmt(c.nodesTotal - c.customNodes)], ['关系', fmt(c.edgesTotal), '逻辑依赖 ' + fmt(c.dependencyEdges) + ' / 数据 ' + fmt(c.dataEdges)], ['入口', fmt(c.entriesTotal), '已解析 ' + c.resolvedEntries + ' / 可追踪 ' + c.tracedEntries + ' / 未解析 ' + c.unresolvedEntries], ['循环', c.objectCycles + ' 对象 / ' + c.packageCycles + ' 包', '强连通分量 SCC，不是缺陷数'], ['数据缺口', String(c.gapsTotal), 'warning ' + c.warningGaps + ' / blocker ' + c.blockerGaps + ' / info ' + (a.gaps.length - c.warningGaps - c.blockerGaps)], ['共享核心', fmt(c.sharedCoreNodes), '被多个入口共同可达；读写语义已知 ' + pct(cov.dataModeKnown.ratio)]]), '');
  L.push('### 覆盖仪表', '', coverageMdTable(cov), '');
  L.push('## 关键发现', ''); story.findings.forEach((f, i) => L.push(String(i + 1) + '. **' + mdCell(f.kicker) + '：' + mdCell(f.title) + '** — ' + mdCell(f.detail)));
  L.push('', '## 阅读路线', '', '| 想先回答什么 | 看哪一节 | 重点产物 |', '| --- | --- | --- |', '| 系统由哪些对象与包构成 | 02 全系统对象与包 | 节点类型/来源表、包规模 |', '| 哪些包耦合/分层最显著 | 03 跨包依赖与架构分层 | 拓扑图、Mermaid、跨包对、分层图 |', '| 入口能追到哪些数据/共享核心 | 04 入口链路与代表链、05 数据重力与共享核心 | 漏斗、最长代表链、数据排行 |', '| 有哪些循环/枢纽需要核实 | 06 循环与架构信号 | 对象 SCC、包循环、孤立对象 |', '| 能信到什么程度、还缺什么 | 01 证据覆盖与口径、07 来源、限制与缺口 | 覆盖仪表、warning/info 缺口、来源 |', '| 如何复跑与消费 | 08 复跑与证据边界 | 命令、产物清单、边界 |', '');
  L.push('## 01 证据覆盖与口径', '', '覆盖指标只表示快照证据范围与可追溯性，不是系统质量、业务正确性或上线准确率分数。', '', '### 覆盖指标', '', coverageMdTable(cov), '');
  if (priorityGapsCount(a)) L.push('### 优先补证（warning / blocker）', '', mdGaps(a.gaps.filter((g) => g.severity !== 'info')), ''); else L.push('没有 warning / blocker 级规则缺口；仍需结合 info 级限制和覆盖指标阅读。', '');
  const infoN = a.gaps.filter((g) => g.severity === 'info').length; if (infoN) L.push('另有 ' + infoN + ' 项 info 级口径限制，见第 07 节。', '');
  const scopeMd = []; if (m.description) scopeMd.push(mdCell(m.description)); if (a.scope.description) scopeMd.push('**范围：** ' + mdCell(a.scope.description)); scopeMd.push('**来源：** ' + mdCell(m.source)); scopeMd.push(mdCell(cov.note)); L.push(mdFold('统计口径、来源与快照说明', scopeMd.join('\n\n')), '');
  // 02
  L.push('## 02 全系统对象与包', '', '节点 ' + fmt(c.nodesTotal) + '（自定义 ' + fmt(c.customNodes) + ' / 标准 ' + fmt(c.standardOriginNodes) + ' / 外部 ' + fmt(c.externalOriginNodes) + '）；关系 ' + fmt(c.edgesTotal) + '；自定义包 ' + fmt(c.packagesTotal) + ' 个。', '');
  const tm = new Map(); for (const n of a.graph.nodes) tm.set(n.type, (tm.get(n.type) || 0) + 1); L.push('### 节点类型与来源', '', mdTable(['类型', '含义', '节点数'], [...tm.entries()].sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1)).map(([k, v]) => [k, NODE_TYPE_LABELS[k] || k, fmt(v)])), '');
  L.push(mdFold('来源口径与范围排除项', mdTable(['origin', '含义', '节点数'], [...new Map([...a.graph.nodes].map((n) => [n.origin, n.origin])).keys()].map((o) => [o, ORIGIN_LABELS[o] || o, fmt(a.graph.nodes.filter((n) => n.origin === o).length)])) + '\n\n' + (a.scope.includedTypes.length ? '包含类型：' + mdCell(a.scope.includedTypes.join('、')) + '\n\n' : '') + (a.scope.excluded.length ? '明确排除：' + mdCell(a.scope.excluded.join('；')) : '')), '');
  const topPkgs = a.packages.topByObjects.slice(0, 10); if (topPkgs.length) { L.push('### 自定义包规模 Top ' + topPkgs.length, '', mdTable(['包', '对象', '内部关系', '跨包出', '跨包入', '外部出', '内聚度'], topPkgs.map((p) => [p.package, fmt(p.nodes), fmt(p.internalEdges), fmt(p.crossEdgeCount), fmt(p.incomingCrossEdges), fmt(p.externalOut), pct(p.cohesion)])), ''); L.push(mdFold('完整包统计表（Top 12）', mdTable(['包', '对象数', '内部关系', '跨包出', '跨包入', '外部出', '内聚度'], a.packages.topByObjects.slice(0, 12).map((p) => [p.package, fmt(p.nodes), fmt(p.internalEdges), fmt(p.crossEdgeCount), fmt(p.incomingCrossEdges), fmt(p.externalOut), pct(p.cohesion)]))), ''); }
  // 03
  L.push('## 03 跨包依赖与架构分层', '', '跨包依赖 ' + fmt(a.packages.pairsTotal) + ' 对 / ' + fmt(c.crossPackageEdges) + ' 条跨包边；计算层级 ' + a.layers.levels.length + ' 层（' + (a.layers.levels.length ? 'L' + a.layers.levels[0].level + '–L' + a.layers.levels[a.layers.levels.length - 1].level : '—') + '）。', '', '![包级逻辑拓扑](diagrams/system-topology.svg)', '', '### 跨包依赖流程（Top ' + Math.min(8, a.packages.topPairs.length) + ' 对）', '');
  const mTop = mermaidTop(a); if (mTop) L.push(mTop, '');
  L.push(mdTable(['从包（依赖方/访问方）', '到包（被依赖/数据）', '关系数', '关系类型'], a.packages.topPairs.slice(0, 8).map((p) => [p.from, p.to, fmt(p.count), p.kinds.map((k) => k.label + ' ' + k.count).join('、')])), '');
  if (a.packages.topPairs.length > 8) L.push(mdFold('展开其余 ' + (a.packages.topPairs.length - 8) + ' 对跨包依赖', mdTable(['从包', '到包', '关系数', '关系类型'], a.packages.topPairs.slice(8).map((p) => [p.from, p.to, fmt(p.count), p.kinds.map((k) => k.label + ' ' + k.count).join('、')]))), '');
  L.push(mdFold('包依赖矩阵（前 ' + a.packages.matrix.packages.length + ' 包；行=源包，列=目标包）', mdTable(['从包 \\ 到包', ...a.packages.matrix.packages], a.packages.matrix.packages.map((r, i) => [r, ...a.packages.matrix.cells[i]])) + (a.packages.matrix.truncatedPackages ? '\n\n矩阵仅展示前 ' + a.packages.matrix.packages.length + ' / ' + a.packages.matrix.totalPackages + ' 个包；其余见 JSON。' : '')), '');
  L.push('### 计算分层', '', '![对象计算分层](diagrams/logic-layers.svg)', '', mdTable(['层级', '自定义对象数', '代表对象（按度数）'], a.layers.levels.map((l) => ['L' + l.level, fmt(l.count), l.examples.map((x) => x.name + ' · ' + (NODE_TYPE_LABELS[x.type] || x.type) + ' · ' + x.package).join('；')])), '');
  L.push('已分配自定义对象 ' + fmt(a.layers.assignedCustom) + ' 个；未分配 ' + fmt(a.layers.unassigned) + ' 个节点。层级由快照关系图推导，不是 SAP 官方分层或运行时深度。' + (a.layers.truncated ? ' 展示截断：仅显示前 ' + a.layers.levels.length + ' 层，最高 ' + a.layers.maxLevel + ' 层。' : ''), '');
  if (a.hubs.customByDegree.length) L.push(mdFold('对象枢纽（总度数 Top ' + a.hubs.customByDegree.length + '）', mdTable(['对象', '类型', '包', '入度', '出度', '总度数', '入口可达'], a.hubs.customByDegree.map((h) => { const mm = new Map(a.nodeMetrics.map((x) => [x.id, x])); return [h.name, h.typeLabel, h.package, fmt(h.inDegree), fmt(h.outDegree), fmt(h.totalDegree), (mm.get(h.id)?.reachableFromEntries || []).length]; }))), '');
  // 04
  L.push('## 04 入口链路与代表链', '', '**入口漏斗**：全部 ' + c.entriesTotal + ' → 已解析 ' + c.resolvedEntries + '（' + pct(c.entriesTotal ? c.resolvedEntries / c.entriesTotal : null) + '）→ 有出边链 ' + c.tracedEntries + '（' + pct(c.entriesTotal ? c.tracedEntries / c.entriesTotal : null) + '）；入口可达自定义对象 ' + fmt(cov.entryReachCustom.covered) + ' / ' + fmt(cov.entryReachCustom.total) + '（' + pct(cov.entryReachCustom.ratio) + '）。', '', FENCE + 'text\n入口 ' + String(c.entriesTotal).padEnd(4) + ' ' + barText(1, 24) + ' 100%\n已解析 ' + String(c.resolvedEntries).padEnd(2) + ' ' + barText(c.entriesTotal ? c.resolvedEntries / c.entriesTotal : null, 24) + ' ' + pct(c.entriesTotal ? c.resolvedEntries / c.entriesTotal : null) + '\n有链 ' + String(c.tracedEntries).padEnd(4) + ' ' + barText(c.entriesTotal ? c.tracedEntries / c.entriesTotal : null, 24) + ' ' + pct(c.entriesTotal ? c.tracedEntries / c.entriesTotal : null) + '\n' + FENCE, '', '![入口代表链](diagrams/entry-flow.svg)', '', '### 最长代表链 · ' + mdCell(story.longest ? story.longest.name + '（' + story.longest.chainLength + ' 步' + (story.longest.chainTruncated ? '，展示截断' : '') + '）' : '暂无可追踪链'), '');
  const mChain = mermaidChain(story.longest); if (mChain) L.push(mChain, '', '链为快照关系的代表性最长路径，不代表唯一/完整执行路径或运行时调用实测。', '');
  L.push('### 可追踪入口（' + story.traced.length + ' 个）', '', story.traced.length ? mdTable(['入口', '链长', '数据存储', '可达节点', '代表端点'], story.traced.slice(0, 12).map((en) => [en.name, en.chainLength + (en.chainTruncated ? '（截断）' : ''), en.dataSinkCount, en.reachableTotal, en.chain.slice(0, 3).map((s) => s.name).join(' → ') + (en.chain.length > 3 ? ' → …' : '')])) : '没有可追踪入口。', '');
  if (story.traced.length > 12) L.push('仅列前 12 个可追踪入口；完整清单见下方折叠与 JSON。', '');
  const unresolved = a.entryResults.filter((en) => en.status === 'unresolved'); if (unresolved.length) L.push('**未解析入口（' + unresolved.length + '）：** ' + unresolved.map((en) => en.name + '（' + (en.unresolvedReason || '未提供原因') + '）').join('；'), '');
  const noOutMd = a.entryResults.filter((en) => en.status !== 'traced'); L.push(mdFold('全部入口清单（' + a.entryResults.length + ' 项）与未解析/无出边说明', mdTable(['入口', '类型', '状态', '目标节点', '可达自定义', '数据存储', '链长', '说明'], a.entryResults.slice(0, 120).map((en) => [en.name, ENTRY_KIND_LABELS[en.kind] || en.kind, en.status === 'traced' ? '可追踪' : en.status === 'no-outgoing' ? '无出边/链缺口' : '未解析', en.node ? en.node.name : '—', en.reachableCustom, en.dataSinkCount, en.chainLength, en.description || en.unresolvedReason || (en.status === 'no-outgoing' ? '已解析但未观测到非 other 出边' : '')])) + (noOutMd.length ? '\n\n**未解析 / 无出边（' + noOutMd.length + '）**：' + noOutMd.slice(0, 60).map((en) => en.name + '（' + (en.unresolvedReason || (en.node ? '已解析到 ' + en.node.name + '，无非 other 出边' : '未解析')) + '）').join('；') + (noOutMd.length > 60 ? ' …' : '') : '')), '');
  // 05
  L.push('## 05 数据重力与共享核心', '', '**数据存储被访问 ' + fmt(c.dataStoresWithEdges) + ' 个 · 数据边 ' + fmt(c.dataEdges) + ' · 共享核心 ' + fmt(c.sharedCoreNodes) + ' 个 · 读写语义已知 ' + pct(cov.dataModeKnown.ratio) + '**。只有 accesses 时不区分读/写，不能推断写操作或读占比。', '', '![数据重力](diagrams/data-gravity.svg)', '', '### 数据存储（Top ' + a.data.stores.length + '）', '');
  const storeMdHeads = ['数据存储', '类型', '包', '写', '读', '访问未分', '合计', '调用方', '入口覆盖']; const storeMdRows = a.data.stores.map((s) => [s.name, s.typeLabel, s.package, s.writes, s.reads, s.accesses, s.operations, s.callers, s.entryCoverage]); L.push(storeMdRows.length ? mdTable(storeMdHeads, storeMdRows.slice(0, 8)) + (storeMdRows.length > 8 ? '\n\n' + mdFold('展开其余 ' + (storeMdRows.length - 8) + ' 个数据存储', mdTable(storeMdHeads, storeMdRows.slice(8))) : '') : '暂无数据访问边。', '');
  L.push('### 共享核心（≥2 入口可达）', '', a.shared.top.length ? mdTable(['共享节点', '类型', '包', '可达入口数', '入口示例'], a.shared.top.slice(0, 10).map((s) => [s.name, s.typeLabel, s.package, s.entryCount, s.entries.slice(0, 4).map((x) => String(x).replace(/^TCODE:/, '')).join('、')])) + (a.shared.top.length > 10 ? '\n\n' + mdFold('展开其余共享核心节点', mdTable(['共享节点', '类型', '包', '入口数'], a.shared.top.slice(10).map((s) => [s.name, s.typeLabel, s.package, s.entryCount]))) : '') : '没有入口可达数据时无法计算共享核心。', '');
  L.push('### 写入目标与入口未覆盖对象', '', a.data.writeTargets.length ? mdTable(['表/视图', '包', '写入', '读取', '入口覆盖'], a.data.writeTargets.map((s) => [s.name, s.package, s.writes, s.reads, s.entryCoverage])) : '没有 writes 边；可能是只采集到 accesses（读写未分），不能说明没有写操作。', '', '共 **' + fmt(a.hubs.unreachable.total) + ' / ' + fmt(c.customNodes) + '** 个自定义对象未出现在任何已解析入口的可达闭包。' + mdCell(a.hubs.unreachable.note), '');
  if (a.hubs.unreachable.sample.length) L.push(mdFold('入口未覆盖对象示例（' + a.hubs.unreachable.sample.length + ' 个）', mdTable(['对象', '类型', '包'], a.hubs.unreachable.sample.map((x) => [x.name, x.typeLabel, x.package]))), '');
  // 06
  L.push('## 06 循环与架构信号', '', '对象循环 ' + c.objectCycles + ' 个 SCC、包循环 ' + c.packageCycles + ' 个；孤立节点 ' + fmt(c.isolatedTotal) + '（自定义 ' + fmt(c.isolatedCustom) + '）。循环/高耦合是核实线索，不等于缺陷。', '', '### 对象依赖循环', '', a.objectCycles.cycles.length ? mdTable(['类型', '大小', '对象（截断展示）', '包', '跨包'], a.objectCycles.cycles.map((x) => [x.selfLoop ? '自引用' : '对象 SCC', x.size, x.names.slice(0, 10).join('、') + (x.names.length > 10 ? ' …' : '') + (x.membersTruncated ? '（成员截断）' : ''), x.packages.slice(0, 8).join('、') + (x.packages.length > 8 ? ' … 共 ' + x.packages.length + ' 包' : ''), x.crossPackage ? '是' : '否'])) : '未发现对象依赖循环（依赖类边，含依赖类自环）。', '');
  L.push('### 包循环', '', a.packages.cycles.length ? a.packages.cycles.map((cy) => '- **包循环 ' + cy.size + ' 个包**：' + cy.packages.slice(0, 12).map(mdCell).join('、') + (cy.packages.length > 12 ? ' …（共 ' + cy.packages.length + ' 包，完整见 JSON）' : '')).join('\n') : '未发现跨包循环。', '');
  L.push('**架构信号：** 跨包依赖 ' + fmt(a.packages.pairsTotal) + ' 对，最强 ' + mdCell(a.packages.topPairs[0] ? a.packages.topPairs[0].from + ' → ' + a.packages.topPairs[0].to + '（' + a.packages.topPairs[0].count + ' 条）' : '暂无') + '；对象枢纽 ' + mdCell(story.hub ? story.hub.name + '（总度数 ' + story.hub.totalDegree + '）' : '暂无') + '；数据存储被访问 ' + fmt(c.dataStoresWithEdges) + ' 个，操作语义已知率 ' + pct(cov.dataModeKnown.ratio) + '。', '');
  if (a.hubs.isolated.sample.length) L.push(mdFold('孤立对象（' + fmt(a.hubs.isolated.total) + ' 个；自定义 ' + fmt(a.hubs.isolated.customTotal) + '）', '孤立只表示快照内没有关系边，不等于未使用。\n\n' + mdTable(['对象', '类型', '包'], a.hubs.isolated.sample.map((x) => [x.name, x.typeLabel, x.package]))), '');
  // 07
  L.push('## 07 来源、限制与缺口', '', 'warning ' + c.warningGaps + ' 项 · blocker ' + c.blockerGaps + ' 项 · info ' + a.gaps.filter((g) => g.severity === 'info').length + ' 项 · 证据来源 ' + a.sources.length + ' 项。', '', '### 需处理的 warning / blocker 缺口', '', a.gaps.some((g) => g.severity !== 'info') ? mdGaps(a.gaps.filter((g) => g.severity !== 'info')) : '没有 warning / blocker 级规则缺口。', '');
  if (infoN) L.push(mdFold('info 级口径限制（' + infoN + ' 项）', mdGaps(a.gaps.filter((g) => g.severity === 'info'))), '');
  L.push(mdFold('证据来源（' + a.sources.length + ' 项）', a.sources.length ? mdTable(['ID', '标题', '类型', '状态', '路径', '摘要'], a.sources.map((s) => [s.id, s.title, s.kind, s.status, s.path || '—', s.summary || '—'])) : '快照未提供 sources。'), '');
  L.push(mdFold('关系类型、置信度与 evidenceRef 分布', '**关系类型**\n\n' + mdTable(['kind', '含义', '边数'], a.provenance.edgeByKind.map((k) => [k.key, k.label, fmt(k.count)])) + '\n\n**置信度**\n\n' + mdTable(['confidence', '含义', '边数'], a.provenance.edgeByConfidence.map((k) => [k.key, k.label, fmt(k.count)])) + '\n\n**evidenceRef Top ' + Math.min(12, a.provenance.sourceUsage.length) + '**\n\n' + mdTable(['evidenceRef', '边数'], a.provenance.sourceUsage.slice(0, 12).map((u) => [u.key, fmt(u.count)]))), '');
  // 08
  L.push('## 08 复跑与证据边界', '', FENCE + 'bash\nnode .agents/skills/system-logic/scripts/system-logic.mjs --snapshot <system-scan.json>\n# 可选：--id <报告ID> --root <项目根>\n' + FENCE, '', '- **事实（Observed）**：节点、边、入口与 sources 来自显式快照；每条边保留 kind、confidence、evidence 与引用。', '- **推导（Derived）**：跨包聚合、SCC 循环、分层、可达闭包、共享核心、数据重力与代表链由边确定性计算；是核实线索，不是缺陷判定。', '- **缺口（Gaps）**：未解析入口、无出边、截断、读写未分、未扫描类型、静态引用非运行时等全部披露。', '', '**边界**：本报告不是 SAP 运行时调用跟踪，也不判断业务正确性、性能/安全/合规或上线资格；静态关系可能漏掉动态调用、接口多态、配置驱动与服务/作业/后台/消息入口，标准对象与未扫描包需继续补证。', '', '---', '报告生成：' + mdCell(generatedAt) + ' · system-logic v0.8.0 · 报告 ' + mdCodeSafe(reportId) + ' · 快照指纹：' + mdCodeSafe(m.sha256 || '未提供'), '');
  return L.join('\n').replace(/\n{3,}/g, '\n\n') + '\n';
}
function mdCodeSafe(v) { return '`' + mdCell(v) + '`'; }
function priorityGapsCount(a) { return a.gaps.filter((g) => g.severity !== 'info').length; }
function mdGaps(gaps) { return gaps.map((g) => '- **' + mdCell(g.severity) + ' · ' + mdCell(g.code) + '** — ' + mdCell(g.message) + '（' + (g.origin === 'engine' ? '规则推导' : '快照输入') + '）').join('\n'); }
