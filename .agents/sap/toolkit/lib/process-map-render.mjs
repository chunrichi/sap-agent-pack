import { REPORT_VERSION, escapeReportHtml } from './report-render.mjs';
import { FITS, FIT_LABEL_KEYS, FIT_CHART_KEYS, LEVEL_LABEL_KEYS } from './process-map.mjs';

// process-map-render v0.6.0：自包含中文只读 HTML（含内联 SVG 层级图与流程顺序图）与 Markdown 渲染。
// 不引用任何外部资源或脚本；所有动态文本经 escapeReportHtml 转义。
const esc = escapeReportHtml;

export const FIT_COLORS = Object.freeze({ fit: '#0e8a5f', partial: '#b25e00', gap: '#c53030', notAssessed: '#64748b' });
const FIT_SOFT = Object.freeze({ fit: '#e6f6ef', partial: '#fff1dc', gap: '#fde9e7', notAssessed: '#eef1f6' });

const CSS = [
  ':root{--ink:#13233f;--muted:#63718a;--line:#dfe5ef;--bg:#f2f5fa;--card:#fff;--brand:#155eef;--brand-soft:#eaf1ff;--navy:#0c1f3d;--green:#0e8a5f;--amber:#b25e00;--red:#c53030;--radius:16px;--shadow:0 10px 30px rgba(15,36,72,.06)}',
  '*{box-sizing:border-box}html{scroll-behavior:smooth}',
  'body{margin:0;background:var(--bg);color:var(--ink);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC",sans-serif;font-size:14px;line-height:1.65;-webkit-font-smoothing:antialiased}',
  'a{color:var(--brand);text-decoration:none}a:hover{text-decoration:underline}',
  'h1,h2,h3{margin:0;line-height:1.3;font-weight:700}h2{font-size:21px}h3{font-size:16px}p{margin:0}',
  '.shell{max-width:1180px;margin:0 auto;padding:0 24px 56px}',
  '.topbar{background:var(--navy);color:#c8d8f2;font-size:12px;letter-spacing:.02em}',
  '.topbar .inner{max-width:1180px;margin:0 auto;padding:9px 24px;display:flex;justify-content:space-between;gap:14px;flex-wrap:wrap}',
  '.hero{margin-top:22px;border-radius:22px;padding:30px 32px 26px;color:#fff;background:radial-gradient(circle at 92% 10%,rgba(100,170,255,.42),transparent 35%),linear-gradient(135deg,#0b1e3b 0%,#123663 58%,#165699 100%);box-shadow:0 18px 44px rgba(11,31,62,.22);position:relative;overflow:hidden}',
  '.hero.hero-red{background:radial-gradient(circle at 92% 10%,rgba(255,130,120,.32),transparent 35%),linear-gradient(135deg,#2a1418 0%,#4b2028 58%,#74303c 100%)}',
  '.hero.hero-amber{background:radial-gradient(circle at 92% 10%,rgba(255,196,90,.32),transparent 35%),linear-gradient(135deg,#211a0c 0%,#493616 58%,#75561f 100%)}',
  '.hero.hero-green{background:radial-gradient(circle at 92% 10%,rgba(80,230,190,.28),transparent 35%),linear-gradient(135deg,#09211f 0%,#123c37 58%,#1a6053 100%)}',
  '.hero-top{display:flex;justify-content:space-between;gap:24px;align-items:flex-start;flex-wrap:wrap}',
  '.eyebrow{font-size:12px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#9dc4ff;margin-bottom:8px}',
  '.hero h1{font-size:30px;letter-spacing:-.01em;max-width:830px}',
  '.hero-sub{margin-top:8px;color:#c9dcf9;font-size:14px}',
  '.hero-side{display:flex;flex-direction:column;align-items:flex-end;gap:10px}',
  '.health-pill{display:inline-flex;align-items:center;gap:8px;padding:8px 14px;border-radius:999px;font-weight:700;font-size:13px;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.1);color:#fff}',
  '.health-pill .dot{width:9px;height:9px;border-radius:50%;display:inline-block;background:#8ec5ff}.hero-red .dot{background:#ff9c94}.hero-amber .dot{background:#ffd177}.hero-green .dot{background:#62e5ba}',
  '.meta-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;margin-top:24px}',
  '.meta-item{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.12);border-radius:12px;padding:10px 12px;min-height:58px}',
  '.meta-label{font-size:11px;color:#a9c7ee;letter-spacing:.04em;margin-bottom:2px}.meta-value{font-size:13px;font-weight:600;color:#fff;word-break:break-word}',
  '.banner{margin-top:16px;border-radius:12px;padding:11px 14px;font-size:13px;display:flex;gap:9px;align-items:flex-start}',
  '.banner.synthetic{background:#fff6df;border:1px solid #f0d28f;color:#784b00}.banner.info{background:#edf4ff;border:1px solid #cfe0fd;color:#264c82}',
  '.section{margin-top:24px}.panel{background:var(--card);border:1px solid var(--line);border-radius:var(--radius);box-shadow:var(--shadow);padding:22px 24px}',
  '.section-head{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;margin-bottom:14px;flex-wrap:wrap}.section-head p{color:var(--muted);font-size:13px;margin-top:4px}',
  '.section-kicker{font-size:11px;font-weight:700;letter-spacing:.12em;color:var(--brand);text-transform:uppercase;margin-bottom:4px}',
  '.kpi-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px}'
  + '.kpi{min-width:0}',
  '.kpi{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:15px 16px;box-shadow:var(--shadow);min-height:100px;display:flex;flex-direction:column;justify-content:space-between}',
  '.kpi-label{font-size:12px;color:var(--muted);font-weight:600}.kpi-value{font-size:24px;font-weight:750;letter-spacing:-.02em;color:var(--ink);margin-top:6px;word-break:break-word}.kpi-note{font-size:11px;color:var(--muted)}',
  '.summary-text{font-size:14px;color:#2b3a55;background:#f8faff;border:1px solid #e3ecfa;border-radius:12px;padding:13px 15px;margin-top:14px}',
  '.table-wrap{overflow-x:auto;border:1px solid var(--line);border-radius:12px}table{width:100%;border-collapse:collapse;font-size:13px}th{background:#f6f8fc;color:#50617b;text-align:left;font-size:11px;font-weight:700;letter-spacing:.05em;padding:10px 12px;border-bottom:1px solid var(--line);white-space:nowrap}td{padding:10px 12px;border-bottom:1px solid #edf1f7;vertical-align:top}tr:last-child td{border-bottom:0}',
  '.badge{display:inline-flex;align-items:center;gap:4px;font-size:11px;font-weight:650;padding:2px 8px;border-radius:999px;background:#eef3fb;color:#39527a;white-space:nowrap}.badge.red{background:#fde9e7;color:#a0241e}.badge.amber{background:#fff1dc;color:#8e4c00}.badge.green{background:#e6f6ef;color:#0b6e4c}.badge.blue{background:var(--brand-soft);color:#1248b5}.badge.gray{background:#eef1f6;color:#53627b}.badge.purple{background:#f0ebff;color:#5b3dc4}',
  '.sub{display:block;font-size:11px;color:var(--muted);margin-top:3px}',
  'code.inline{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;background:#f1f5fb;border:1px solid #e3ebf5;border-radius:5px;padding:1px 5px;word-break:break-word}',
  'pre.code{margin:8px 0 0;padding:10px 12px;background:#0f1e36;color:#dce9ff;border-radius:10px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;line-height:1.55;overflow-x:auto;white-space:pre}',
  '.item{border:1px solid var(--line);border-radius:12px;padding:13px 15px;margin-top:10px;background:#fff}.item:first-child{margin-top:0}.item-head{display:flex;justify-content:space-between;gap:10px;align-items:flex-start;flex-wrap:wrap}.item-title{font-weight:700;font-size:14px}.item-body{margin-top:5px;color:#34445f;font-size:13px}.item-bullets{margin:7px 0 0;padding-left:20px;color:#34445f;font-size:13px;display:flex;flex-direction:column;gap:4px}.item-bullets li::marker{color:var(--brand)}.item-meta{display:flex;gap:12px;flex-wrap:wrap;color:var(--muted);font-size:12px;margin-top:7px}.item-meta b{color:var(--ink);font-weight:600}',
  '.paragraphs{display:flex;flex-direction:column;gap:8px;color:#2b3a55}.paragraphs p{background:#f8faff;border:1px solid #e6eefb;border-radius:9px;padding:9px 12px}',
  '.empty{border:1px dashed #cbd8eb;border-radius:12px;padding:18px;text-align:center;color:var(--muted);background:#fbfdff}',
  '.notice-list{margin:0;padding-left:18px;color:#3d4c66;font-size:13px;display:flex;flex-direction:column;gap:6px}.notice-list li::marker{color:var(--amber)}',
  '.footer{margin-top:26px;padding:16px 2px 0;color:var(--muted);font-size:12px;display:flex;justify-content:space-between;gap:14px;flex-wrap:wrap}',
  '.diagram-wrap{overflow-x:auto;border:1px solid var(--line);border-radius:14px;background:linear-gradient(180deg,#fbfdff,#f2f7ff);padding:8px}',
  '.diagram-wrap svg{display:block;height:auto}',
  '.diagram-wrap .pm-hierarchy{width:100%;min-width:860px;max-width:none}',
  '.diagram-wrap .pm-flow{width:auto;max-width:none}',
  '.pm-svg text{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;user-select:none}',
  '.graph-legend{display:flex;flex-direction:column;gap:9px;margin-top:12px;font-size:12px;color:#3d4c66}',
  '.legend-group{display:flex;align-items:center;gap:6px 10px;flex-wrap:wrap}.legend-title{font-weight:700;color:var(--ink)}',
  '.legend-item{display:inline-flex;align-items:center;gap:5px}.swatch{display:inline-block;width:11px;height:11px;border-radius:3px;border:1px solid rgba(0,0,0,.08)}',
  '.graph-caption{margin-top:10px;color:var(--muted);font-size:12px}',
  '@media(max-width:620px){.shell{padding:0 14px 40px}.topbar .inner{padding:8px 14px}.hero{padding:22px 18px;border-radius:16px}.hero h1{font-size:25px}.panel{padding:16px}.meta-grid{grid-template-columns:1fr 1fr}.kpi-grid{grid-template-columns:1fr 1fr}.diagram-wrap .pm-hierarchy{min-width:820px}}',
  '@media print{.topbar{display:none}body{background:#fff;font-size:11px}.shell{max-width:100%;padding:0}.hero{border-radius:0;box-shadow:none}.panel,.kpi{box-shadow:none}.item,.kpi{break-inside:avoid}a{color:inherit}}',
].join('\n');

export function fitLabel(t, fit) { return t(FIT_LABEL_KEYS[fit] || FIT_LABEL_KEYS.notAssessed); }
export function fitChartLabel(t, fit) { return t(FIT_CHART_KEYS[fit] || FIT_CHART_KEYS.notAssessed); }
function levelLabelText(t, level) { return t(LEVEL_LABEL_KEYS[level]); }

function formatSystem(system) {
  if (!system) return null;
  if (typeof system === 'string') return system;
  if (typeof system !== 'object' || Array.isArray(system)) return null;
  const parts = [];
  if (system.sid) parts.push(String(system.sid));
  if (system.client) parts.push('客户端 ' + String(system.client));
  if (system.sapVersion) parts.push(String(system.sapVersion));
  if (system.abapRelease) parts.push('ABAP ' + String(system.abapRelease));
  return parts.join(' · ') || null;
}

function unitsOf(ch) { return ch.codePointAt(0) > 0x2e7f ? 1 : 0.56; }
function clipText(text, maxUnits) {
  const value = String(text ?? '');
  let units = 0; let out = '';
  for (const ch of value) {
    units += unitsOf(ch);
    if (units > maxUnits) return out ? out + '…' : '…';
    out += ch;
  }
  return out;
}

// 纯内联 SVG：确定性层级树布局（先序遍历，逐行缩进 + 折线连接父子），无随机、无脚本。
export function renderHierarchySvg(report, t) {
  const nodes = Array.isArray(report.nodes) ? report.nodes : [];
  const nodeMap = new Map(nodes.map((node) => [node.id, node]));
  const diagram = report.diagram || {};
  const shownIds = Array.isArray(diagram.shownNodeIds) ? diagram.shownNodeIds : nodes.slice().sort((a, b) => a.order - b.order).map((node) => node.id);
  const shown = shownIds.map((id) => nodeMap.get(id)).filter(Boolean);
  if (!shown.length) return '';
  const shownSet = new Set(shown.map((node) => node.id));
  const W = 1080; const LEFT = 20; const RIGHT = 20; const INDENT = 30; const TOP = 18; const CARD_H = 46; const ROW_GAP = 12; const BOTTOM = 16;
  const rowH = CARD_H + ROW_GAP; const H = TOP + shown.length * rowH + BOTTOM;
  const pos = new Map();
  shown.forEach((node, index) => pos.set(node.id, { x: LEFT + node.depth * INDENT, y: TOP + index * rowH }));
  const parts = [];
  for (const node of shown) {
    if (!node.parent || !shownSet.has(node.parent)) continue;
    const p = pos.get(node.parent); const c = pos.get(node.id);
    const endY = c.y + CARD_H / 2;
    parts.push('<path class="hier-edge" data-from="' + esc(node.parent) + '" data-to="' + esc(node.id) + '" d="M ' + (p.x + 12) + ' ' + (p.y + CARD_H) + ' V ' + endY + ' H ' + c.x + '" fill="none" stroke="#a9b8cf" stroke-width="1.6"/>');
  }
  for (const node of shown) {
    const p = pos.get(node.id); const cardW = W - p.x - RIGHT; const color = FIT_COLORS[node.fit] || '#64748b';
    const isRoot = node.level === 'L1';
    const fill = isRoot ? '#0c1f3d' : '#ffffff';
    const stroke = isRoot ? '#0c1f3d' : '#cbd8eb';
    const title = [node.id, node.name, levelLabelText(t, node.level), fitLabel(t, node.fit), t('processMap.columns.owner') + ': ' + (node.owner || t('processMap.notProvided')), t('processMap.columns.systems') + ': ' + (node.systems.join('、') || t('processMap.notProvided'))].join(' · ');
    const badgeW = 86; const badgeX = p.x + cardW - badgeW - 8;
    const nameMaxUnits = Math.max(6, (cardW - 40 - 112) / 13);
    const nameText = clipText(node.name, nameMaxUnits);
    const metaUnits = Math.max(8, (cardW - 26) / 10.5);
    const metaText = clipText(t('processMap.diagram.nodeMeta', { id: node.id, owner: node.owner || t('processMap.notProvided'), systems: node.systems.join('、') || t('processMap.notProvided') }), metaUnits);
    parts.push('<g class="pm-node" data-id="' + esc(node.id) + '" data-level="' + esc(node.level) + '" data-fit="' + esc(node.fit) + '" data-parent="' + esc(node.parent || '') + '"><title>' + esc(title) + '</title>'
      + '<rect x="' + p.x + '" y="' + p.y + '" width="' + cardW + '" height="' + CARD_H + '" rx="9" fill="' + fill + '" stroke="' + stroke + '" stroke-width="1"/>'
      + '<rect x="' + p.x + '" y="' + p.y + '" width="5" height="' + CARD_H + '" rx="2.5" fill="' + color + '"/>'
      + '<text x="' + (p.x + 13) + '" y="' + (p.y + 18) + '" font-size="11" font-weight="700" fill="' + (isRoot ? '#9dc4ff' : color) + '">' + esc(node.level) + '</text>'
      + '<text x="' + (p.x + 40) + '" y="' + (p.y + 18) + '" font-size="13" font-weight="650" fill="' + (isRoot ? '#ffffff' : '#13233f') + '">' + esc(nameText) + '</text>'
      + '<text x="' + (p.x + 13) + '" y="' + (p.y + 36) + '" font-size="10.5" fill="' + (isRoot ? '#c8d8f2' : '#63718a') + '">' + esc(metaText) + '</text>'
      + '<rect x="' + badgeX + '" y="' + (p.y + 12) + '" width="' + badgeW + '" height="22" rx="11" fill="' + (FIT_SOFT[node.fit] || '#eef1f6') + '"/>'
      + '<text x="' + (badgeX + badgeW / 2) + '" y="' + (p.y + 27) + '" text-anchor="middle" font-size="10.5" font-weight="700" fill="' + color + '">' + esc(fitChartLabel(t, node.fit)) + '</text>'
      + '</g>');
  }
  const aria = t('processMap.diagram.hierarchyAria', { shown: shown.length, total: diagram.totalNodes || nodes.length });
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" class="pm-svg pm-hierarchy" role="img" aria-label="' + esc(aria) + '"><title>' + esc(t('processMap.diagram.hierarchyTitle')) + '</title><desc>' + esc(t('processMap.diagram.hierarchyDesc')) + '</desc>' + parts.join('') + '</svg>';
}

// 纯内联 SVG：按拓扑层级从左到右的流程顺序连接图（仅 edges 涉及的节点），无随机、无脚本。
export function renderFlowSvg(report, t) {
  const nodes = Array.isArray(report.nodes) ? report.nodes : [];
  const nodeMap = new Map(nodes.map((node) => [node.id, node]));
  const diagram = report.diagram || {};
  const shownIds = Array.isArray(diagram.flowShownNodeIds) ? diagram.flowShownNodeIds : [];
  const shown = shownIds.map((id) => nodeMap.get(id)).filter(Boolean);
  if (!shown.length) return '';
  const shownSet = new Set(shown.map((node) => node.id));
  const edges = (report.edges || []).filter((edge) => shownSet.has(edge.from) && shownSet.has(edge.to));
  if (!edges.length) return '';
  const rank = new Map(shown.map((node) => [node.id, 0]));
  for (const id of report.flowOrder || []) {
    if (!shownSet.has(id)) continue;
    const current = rank.get(id) || 0;
    for (const edge of edges) if (edge.from === id) rank.set(edge.to, Math.max(rank.get(edge.to) || 0, current + 1));
  }
  const columns = new Map();
  for (const id of report.flowOrder || []) {
    if (!shownSet.has(id)) continue;
    const key = rank.get(id) || 0;
    if (!columns.has(key)) columns.set(key, []);
    columns.get(key).push(id);
  }
  const columnKeys = [...columns.keys()].sort((a, b) => a - b);
  const columnCount = columnKeys.length ? columnKeys[columnKeys.length - 1] + 1 : 1;
  const maxRows = Math.max(...[...columns.values()].map((ids) => ids.length), 1);
  const LEFT = 20; const RIGHT = 20; const TOP = 22; const BOTTOM = 18; const BOX_W = 178; const BOX_H = 50; const COL_GAP = 52; const ROW_GAP = 14;
  const W = Math.max(640, LEFT + columnCount * BOX_W + (columnCount - 1) * COL_GAP + RIGHT);
  const H = TOP + maxRows * BOX_H + (maxRows - 1) * ROW_GAP + BOTTOM;
  const pos = new Map();
  for (const key of columnKeys) {
    const ids = columns.get(key);
    const offset = ((maxRows - ids.length) * (BOX_H + ROW_GAP)) / 2;
    ids.forEach((id, row) => pos.set(id, { x: LEFT + key * (BOX_W + COL_GAP), y: TOP + offset + row * (BOX_H + ROW_GAP) }));
  }
  const parts = [];
  parts.push('<defs><marker id="pm-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#7a8fb0"/></marker></defs>');
  for (const edge of edges) {
    const p1 = pos.get(edge.from); const p2 = pos.get(edge.to);
    if (!p1 || !p2) continue;
    const x1 = p1.x + BOX_W; const y1 = p1.y + BOX_H / 2; const x2 = p2.x; const y2 = p2.y + BOX_H / 2;
    const curve = Math.max(24, Math.abs(x2 - x1) * 0.42);
    const d = 'M ' + x1 + ' ' + y1 + ' C ' + (x1 + curve) + ' ' + y1 + ', ' + (x2 - curve) + ' ' + y2 + ', ' + x2 + ' ' + y2;
    const title = edge.from + ' → ' + edge.to + (edge.label ? ' · ' + edge.label : '');
    let label = '';
    if (edge.label) {
      const lx = (x1 + x2) / 2; const ly = (y1 + y2) / 2 - 6;
      label = '<text x="' + lx + '" y="' + ly + '" text-anchor="middle" font-size="10" fill="#44597d" stroke="#f4f8ff" stroke-width="3" paint-order="stroke" stroke-linejoin="round">' + esc(clipText(edge.label, 18)) + '</text>';
    }
    parts.push('<g class="flow-edge" data-from="' + esc(edge.from) + '" data-to="' + esc(edge.to) + '"><title>' + esc(title) + '</title><path d="' + d + '" fill="none" stroke="#7a8fb0" stroke-width="1.6" opacity="0.9" marker-end="url(#pm-arrow)"/>' + label + '</g>');
  }
  for (const node of shown) {
    const p = pos.get(node.id); const color = FIT_COLORS[node.fit] || '#64748b';
    const title = [node.id, node.name, levelLabelText(t, node.level), fitLabel(t, node.fit), t('processMap.columns.owner') + ': ' + (node.owner || t('processMap.notProvided')), t('processMap.columns.systems') + ': ' + (node.systems.join('、') || t('processMap.notProvided'))].join(' · ');
    parts.push('<g class="pm-node" data-id="' + esc(node.id) + '" data-level="' + esc(node.level) + '" data-fit="' + esc(node.fit) + '"><title>' + esc(title) + '</title>'
      + '<rect x="' + p.x + '" y="' + p.y + '" width="' + BOX_W + '" height="' + BOX_H + '" rx="9" fill="#ffffff" stroke="' + color + '" stroke-width="1.3"/>'
      + '<rect x="' + p.x + '" y="' + p.y + '" width="4.5" height="' + BOX_H + '" rx="2.25" fill="' + color + '"/>'
      + '<text x="' + (p.x + 12) + '" y="' + (p.y + 15) + '" font-size="9.5" font-weight="700" fill="' + color + '">' + esc(node.level + ' · ' + fitChartLabel(t, node.fit)) + '</text>'
      + '<text x="' + (p.x + 12) + '" y="' + (p.y + 31) + '" font-size="12" font-weight="650" fill="#13233f">' + esc(clipText(node.name, (BOX_W - 20) / 12)) + '</text>'
      + '<text x="' + (p.x + 12) + '" y="' + (p.y + 44) + '" font-size="9" fill="#63718a">' + esc(clipText(node.id, (BOX_W - 20) / 9)) + '</text>'
      + '</g>');
  }
  const aria = t('processMap.diagram.flowAria', { shown: shown.length, edges: edges.length });
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" class="pm-svg pm-flow" role="img" aria-label="' + esc(aria) + '"><title>' + esc(t('processMap.diagram.flowTitle')) + '</title><desc>' + esc(t('processMap.diagram.flowDesc')) + '</desc>' + parts.join('') + '</svg>';
}

function renderFitLegend(t) {
  const items = FITS.map((fit) => '<span class="legend-item"><i class="swatch" style="background:' + FIT_COLORS[fit] + '"></i>' + esc(fitLabel(t, fit)) + '</span>').join('');
  return '<div class="graph-legend"><div class="legend-group"><span class="legend-title">' + esc(t('processMap.diagram.legend')) + '</span>' + items + '</div></div>';
}

function badgeHtml(cell) {
  if (!cell.badge && !cell.tone) return '';
  return '<span class="badge ' + esc(cell.tone || '') + '">' + esc(cell.badge !== undefined ? cell.badge : (cell.text !== undefined ? cell.text : '')) + '</span>';
}
function cellHtml(cell) {
  if (cell === null || cell === undefined) return '';
  if (cell && typeof cell === 'object') {
    const badge = badgeHtml(cell);
    const text = badge ? '' : (cell.mono ? '<code class="inline' + (cell.nowrap ? ' nowrap' : '') + '">' + esc(cell.text !== undefined ? cell.text : '') + '</code>' : esc(cell.text !== undefined ? cell.text : ''));
    return badge + text + (cell.sub ? '<span class="sub">' + esc(cell.sub) + '</span>' : '');
  }
  return esc(cell);
}

function renderDiagramContent(s, report, t) {
  if (s.diagramType === 'hierarchy') {
    const svg = renderHierarchySvg(report, t);
    if (!svg) return '<div class="empty">' + esc(s.emptyText || t('reports.shell.empty')) + '</div>';
    const d = report.diagram || {};
    const caption = d.truncated
      ? t('processMap.sections.hierarchy.caption', { shown: d.shownNodeIds.length, total: d.totalNodes })
      : t('processMap.sections.hierarchy.captionAll', { total: d.totalNodes });
    return '<div class="diagram-wrap">' + svg + '</div>' + renderFitLegend(t) + '<p class="graph-caption">' + esc(caption) + '</p>';
  }
  if (s.diagramType === 'flow') {
    const svg = renderFlowSvg(report, t);
    if (!svg) return '<div class="empty">' + esc(s.emptyText || t('reports.shell.empty')) + '</div>';
    const d = report.diagram || {};
    const caption = d.flowTruncated
      ? t('processMap.sections.flowChain.captionTruncated', { shown: d.flowShownNodeIds.length, total: d.flowTotalNodes, edges: d.flowEdgesShown, limit: d.flowNodeLimit })
      : t('processMap.sections.flowChain.caption', { shown: d.flowShownNodeIds.length, edges: d.flowEdgesShown });
    return '<div class="diagram-wrap">' + svg + '</div><p class="graph-caption">' + esc(t('processMap.sections.flowChain.arrowLegend')) + '</p><p class="graph-caption">' + esc(caption) + '</p>';
  }
  return '<div class="empty">' + esc(s.emptyText || t('reports.shell.empty')) + '</div>';
}

function renderSection(s, idx, report, t) {
  const n = String(idx).padStart(2, '0');
  const id = esc(s.id || ('section-' + idx));
  const desc = s.description ? '<p>' + esc(s.description) + '</p>' : '';
  let content = '';
  if (s.kind === 'diagram') {
    content = renderDiagramContent(s, report, t);
  } else if (s.kind === 'table') {
    const columns = Array.isArray(s.columns) ? s.columns : [];
    const rows = Array.isArray(s.rows) ? s.rows : [];
    if (!rows.length) content = '<div class="empty">' + esc(s.emptyText || t('reports.shell.empty')) + '</div>';
    else {
      const head = columns.map((c) => '<th>' + esc(c.label) + '</th>').join('');
      const body = rows.map((row) => '<tr>' + columns.map((c, ci) => '<td>' + cellHtml(row[ci]) + '</td>').join('') + '</tr>').join('');
      content = '<div class="table-wrap"><table><thead><tr>' + head + '</tr></thead><tbody>' + body + '</tbody></table></div>';
    }
  } else if (s.kind === 'list') {
    const items = Array.isArray(s.items) ? s.items : [];
    if (!items.length) content = '<div class="empty">' + esc(s.emptyText || t('reports.shell.empty')) + '</div>';
    else content = items.map((it) => {
      const badge = it.badge || it.tone ? '<span class="badge ' + esc(it.tone || '') + '">' + esc(it.badge !== undefined ? it.badge : '') + '</span>' : '';
      const meta = Array.isArray(it.meta) && it.meta.length ? '<div class="item-meta">' + it.meta.map((m) => '<span>' + esc(m.label) + ': <b>' + esc(m.value) + '</b></span>').join('') + '</div>' : '';
      const bullets = Array.isArray(it.bullets) && it.bullets.length ? '<ul class="item-bullets">' + it.bullets.map((b) => '<li>' + esc(b) + '</li>').join('') + '</ul>' : '';
      return '<div class="item"><div class="item-head"><div class="item-title">' + esc(it.title) + '</div>' + badge + '</div>' + (it.body ? '<div class="item-body">' + esc(it.body) + '</div>' : '') + bullets + (it.code ? '<pre class="code">' + esc(it.code) + '</pre>' : '') + meta + '</div>';
    }).join('');
  } else if (s.kind === 'paragraph') {
    const paragraphs = Array.isArray(s.paragraphs) ? s.paragraphs : [];
    content = paragraphs.length ? '<div class="paragraphs">' + paragraphs.map((p) => '<p>' + esc(p) + '</p>').join('') + '</div>' : '<div class="empty">' + esc(s.emptyText || t('reports.shell.empty')) + '</div>';
  } else {
    content = '<div class="empty">' + esc(s.emptyText || t('reports.shell.empty')) + '</div>';
  }
  return '<section class="section panel" id="' + id + '"><div class="section-head"><div><div class="section-kicker">' + n + '</div><h2>' + esc(s.title) + '</h2>' + desc + '</div></div>' + content + '</section>';
}

export function renderProcessMapHtml(report, t, { generatedAt = report.generatedAt, version = REPORT_VERSION } = {}) {
  const snap = report.snapshot || {};
  const tone = ['red', 'amber', 'green'].includes(report.tone) ? report.tone : '';
  const snapshotText = snap.id || t('reports.shell.notAvailable');
  const sourceText = snap.source || t('reports.shell.notAvailable');
  const systemText = formatSystem(snap.system) || t('reports.shell.notAvailable');
  const capturedText = snap.capturedAt || t('reports.shell.notAvailable');
  const metaPairs = [
    [t('reports.shell.snapshotId'), snapshotText], [t('reports.shell.source'), sourceText],
    [t('reports.shell.capturedAt'), capturedText], [t('reports.shell.system'), systemText],
    [t('reports.shell.generatedAt'), generatedAt],
  ];
  const metaHtml = metaPairs.map(([k, v]) => '<div class="meta-item"><div class="meta-label">' + esc(k) + '</div><div class="meta-value">' + esc(v) + '</div></div>').join('');
  const bannerSynthetic = snap.synthetic ? '<div class="banner synthetic"><span>!</span><span>' + esc(t('reports.shell.synthetic')) + '</span></div>' : '';
  const bannerReadOnly = '<div class="banner info"><span>i</span><span>' + esc(t('reports.shell.readOnly')) + '</span></div>';
  const kpis = Array.isArray(report.kpis) && report.kpis.length ? '<div class="kpi-grid">' + report.kpis.map((k) => '<div class="kpi"><div class="kpi-label">' + esc(k.label) + '</div><div class="kpi-value">' + esc(k.value) + '</div>' + (k.note ? '<div class="kpi-note">' + esc(k.note) + '</div>' : '') + '</div>').join('') + '</div>' : '';
  const blocks = (report.sections || []).map((s, index) => renderSection(s, index + 1, report, t));
  const notices = Array.isArray(report.notices) && report.notices.length
    ? '<ul class="notice-list">' + report.notices.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>'
    : '<p>' + esc(t('reports.shell.noNotices')) + '</p>';
  const subtitle = report.subtitle ? '<p class="hero-sub">' + esc(report.subtitle) + '</p>' : '';
  const summaryHtml = report.summary ? '<div class="summary-text">' + esc(report.summary) + '</div>' : '';
  const fingerprint = snap.sha256 ? snap.sha256.slice(0, 16) : '—';
  return '<!doctype html>\n<html lang="' + esc(report.language || 'zh-CN') + '">\n<head>\n<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">\n<title>' + esc(report.title) + ' · ' + esc(report.id) + '</title>\n<meta name="generator" content="sap-agent-pack ' + esc(version) + '">\n<style>' + CSS + '</style>\n</head>\n<body>\n'
    + '<div class="topbar"><div class="inner"><span>' + esc(report.id) + ' · ' + esc(t('reports.shell.kicker')) + ' · ' + esc(t('reports.shell.languageName')) + '</span><span>' + esc(t('reports.shell.generatedAt')) + ': ' + esc(generatedAt) + '</span></div></div>\n'
    + '<main class="shell">\n<header class="hero ' + (tone ? 'hero-' + tone : '') + '"><div class="hero-top"><div><div class="eyebrow">' + esc(t('reports.shell.kicker')) + '</div><h1>' + esc(report.title) + '</h1>' + subtitle + '</div><div class="hero-side"><div class="health-pill"><span class="dot"></span>' + esc(report.verdict || t('reports.shell.verdict')) + '</div></div></div><div class="meta-grid">' + metaHtml + '</div></header>\n'
    + bannerSynthetic + bannerReadOnly + '\n'
    + '<section class="section panel" id="summary"><div class="section-head"><div><div class="section-kicker">00</div><h2>' + esc(t('reports.shell.summary')) + '</h2></div></div>' + kpis + summaryHtml + '</section>\n'
    + blocks.join('\n') + '\n'
    + '<section class="section panel" id="notices"><div class="section-head"><div><div class="section-kicker">' + String((report.sections || []).length + 1).padStart(2, '0') + '</div><h2>' + esc(t('reports.shell.notices')) + '</h2></div></div>' + notices + '</section>\n'
    + '<footer class="footer"><span>' + esc(t('reports.shell.footer', { version })) + '</span><span>' + esc(t('reports.shell.fingerprint')) + ': ' + esc(fingerprint) + '</span></footer>\n</main>\n</body>\n</html>\n';
}

function cellToMarkdown(cell) {
  if (cell && typeof cell === 'object') {
    if (cell.badge || cell.tone) return String(cell.badge ?? cell.text ?? '').replace(/\|/g, '\\|');
    const text = cell.mono ? '`' + (cell.text ?? '') + '`' : String(cell.text ?? '');
    return (cell.sub ? text + '（' + cell.sub + '）' : text).replace(/\|/g, '\\|').replace(/\n/g, ' ');
  }
  return String(cell ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
}

function renderHierarchyMarkdown(report, t) {
  const nodes = Array.isArray(report.nodes) ? report.nodes : [];
  const nodeMap = new Map(nodes.map((node) => [node.id, node]));
  const lines = [];
  const walk = (id, depth) => {
    const node = nodeMap.get(id); if (!node) return;
    const parts = ['- [' + node.level + '] ' + node.name + ' (`' + node.id + '`) · ' + fitLabel(t, node.fit)];
    parts.push('· ' + t('processMap.columns.owner') + '：' + (node.owner || t('processMap.notProvided')));
    parts.push('· ' + t('processMap.columns.systems') + '：' + (node.systems.join('、') || t('processMap.notProvided')));
    if (node.cboObjects.length) parts.push('· CBO：' + node.cboObjects.join('、'));
    lines.push('  '.repeat(depth) + parts.join(' '));
    for (const childId of node.children) walk(childId, depth + 1);
  };
  for (const rootId of report.roots || []) walk(rootId, 0);
  const diagram = report.diagram || {};
  if (diagram.truncated) lines.push('', '> ' + t('processMap.sections.hierarchy.mdNoteTruncated', { limit: diagram.nodeLimit, shown: diagram.shownNodeIds.length, total: diagram.totalNodes }));
  return lines;
}

function renderFlowMarkdown(report, t) {
  const lines = [];
  lines.push('流程链（按声明边的拓扑顺序）：', '');
  lines.push((report.flowOrder || []).map((id) => '`' + id + '`').join(' → '), '');
  lines.push('声明顺序边：', '');
  for (const edge of report.edges || []) lines.push('- `' + edge.from + '` → `' + edge.to + '`' + (edge.label ? ' · ' + edge.label : ''));
  const diagram = report.diagram || {};
  if (diagram.flowTruncated) lines.push('', '> ' + t('processMap.sections.flowChain.captionTruncated', { shown: diagram.flowShownNodeIds.length, total: diagram.flowTotalNodes, edges: diagram.flowEdgesShown, limit: diagram.flowNodeLimit }));
  return lines;
}

export function renderProcessMapMarkdown(report, t, { generatedAt = report.generatedAt, version = REPORT_VERSION } = {}) {
  const out = [];
  const snap = report.snapshot || {};
  out.push('# ' + report.title, '');
  out.push('- 报告 ID: ' + report.id);
  out.push('- 结论: ' + (report.verdict || '—'));
  out.push('- 快照: ' + (snap.id || '—') + ' · 来源: ' + (snap.source || '—') + ' · 采集: ' + (snap.capturedAt || '—') + (snap.sha256 ? ' · SHA-256: ' + snap.sha256.slice(0, 16) + '…' : ''));
  if (report.scope) out.push('- 范围: 模块 ' + report.scope.module + ' · 流程 ' + (report.scope.processName || t('processMap.notProvided')));
  out.push('- 生成: ' + generatedAt + ' · sap-agent-pack v' + version, '');
  if (snap.synthetic) out.push('> ' + t('reports.shell.synthetic'), '');
  out.push('> ' + t('reports.shell.readOnly'), '');
  if (report.summary) out.push(report.summary, '');
  if (Array.isArray(report.kpis) && report.kpis.length) {
    out.push('| 指标 | 值 | 说明 |', '| --- | --- | --- |');
    for (const k of report.kpis) out.push('| ' + String(k.label).replace(/\|/g, '\\|') + ' | ' + String(k.value).replace(/\|/g, '\\|') + ' | ' + String(k.note ?? '').replace(/\|/g, '\\|') + ' |');
    out.push('');
  }
  for (const s of report.sections || []) {
    out.push('## ' + s.title, '');
    if (s.description) out.push(s.description, '');
    if (s.kind === 'diagram') {
      if (s.diagramType === 'hierarchy') out.push(...renderHierarchyMarkdown(report, t), '');
      else if (s.diagramType === 'flow') out.push(...renderFlowMarkdown(report, t), '');
      else out.push('_' + (s.emptyText || '暂无记录') + '_', '');
    } else if (s.kind === 'table') {
      const cols = s.columns || [];
      if (!(s.rows || []).length) out.push('_' + (s.emptyText || '暂无记录') + '_', '');
      else {
        out.push('| ' + cols.map((c) => c.label).join(' | ') + ' |', '| ' + cols.map(() => '---').join(' | ') + ' |');
        for (const row of s.rows) out.push('| ' + cols.map((_, i) => cellToMarkdown(row[i])).join(' | ') + ' |');
        out.push('');
      }
    } else if (s.kind === 'list') {
      if (!(s.items || []).length) out.push('_' + (s.emptyText || '暂无记录') + '_', '');
      else for (const it of s.items) {
        out.push('### ' + (it.badge ? '[' + it.badge + '] ' : '') + it.title, '');
        if (it.body) out.push(it.body, '');
        if (Array.isArray(it.bullets) && it.bullets.length) out.push(...it.bullets.map((b) => '- ' + b), '');
        if (it.meta && it.meta.length) out.push(it.meta.map((m) => '- ' + m.label + ': ' + m.value).join('\n'), '');
        if (it.code) out.push('```text', it.code, '```', '');
      }
    } else if (s.kind === 'paragraph') {
      if (!(s.paragraphs || []).length) out.push('_' + (s.emptyText || '暂无记录') + '_', '');
      else out.push(...(s.paragraphs || []).flatMap((p) => [p, '']));
    }
  }
  out.push('## ' + t('reports.shell.notices'), '');
  if ((report.notices || []).length) out.push(...report.notices.map((n) => '- ' + n), '');
  else out.push('- ' + t('reports.shell.noNotices'), '');
  return out.join('\n');
}
