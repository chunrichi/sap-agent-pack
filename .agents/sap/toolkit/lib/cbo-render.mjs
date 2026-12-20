import { REPORT_VERSION, escapeReportHtml, renderReportMarkdown } from './report-render.mjs';
import { OBJECT_TYPES, EDGE_GROUPS, KIND_GROUP } from './cbo-model.mjs';

// cbo-render v0.6.0：自包含中文离线 HTML（关系图技能含内联 SVG）、Markdown 壳与通用分段渲染。
// 不引用任何外部资源或脚本；所有动态文本经 escapeReportHtml 转义。

export const TYPE_COLORS = {
  table: '#155eef',
  structure: '#2f80ed',
  view: '#0e8a8a',
  'data-element': '#7a5af8',
  domain: '#9b51e0',
  'table-type': '#6366f1',
  'search-help': '#8b5cf6',
  program: '#b25e00',
  class: '#c2410c',
  interface: '#d97706',
  'function-module': '#a16207',
  'cds-view': '#0b8f6a',
  'behavior-definition': '#be185d',
  'service-definition': '#db2777',
  'message-class': '#64748b'
};

export const GROUP_COLORS = {
  typing: '#a855f7',
  ddic: '#6366f1',
  view: '#0e8a8a',
  'data-access': '#b25e00',
  call: '#155eef',
  other: '#64748b'
};

const esc = escapeReportHtml;

function labelBy(t, prefix, value) { return t(prefix + value); }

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
  '.kpi-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px}',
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
  '.graph-wrap{overflow-x:auto;border:1px solid var(--line);border-radius:14px;background:linear-gradient(180deg,#fbfdff,#f2f7ff);padding:8px}',
  '.graph-wrap svg{display:block;width:100%;min-width:720px;height:auto}',
  '.cbo-svg text{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;user-select:none}',
  '.graph-legend{display:flex;flex-direction:column;gap:9px;margin-top:12px;font-size:12px;color:#3d4c66}',
  '.legend-group{display:flex;align-items:center;gap:6px 10px;flex-wrap:wrap}.legend-title{font-weight:700;color:var(--ink)}',
  '.legend-item{display:inline-flex;align-items:center;gap:5px}.legend-chip{display:inline-flex;align-items:center;gap:4px;background:#f1f5fb;border:1px solid #e3ebf5;border-radius:999px;padding:1px 8px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px;word-break:break-word}',
  '.swatch{display:inline-block;width:11px;height:11px;border-radius:50%;border:1px solid rgba(0,0,0,.08)}',
  '.swatch-line{display:inline-block;width:24px;height:0;border-top:2px solid #64748b;vertical-align:middle}',
  '.swatch-line.dashed{border-top-style:dashed}',
  '.graph-caption{margin-top:10px;color:var(--muted);font-size:12px}',
  '@media(max-width:620px){.shell{padding:0 14px 40px}.topbar .inner{padding:8px 14px}.hero{padding:22px 18px;border-radius:16px}.hero h1{font-size:25px}.panel{padding:16px}.meta-grid{grid-template-columns:1fr 1fr}.kpi-grid{grid-template-columns:1fr 1fr}.graph-wrap svg{min-width:680px}}',
  '@media print{.topbar{display:none}body{background:#fff;font-size:11px}.shell{max-width:100%;padding:0}.hero{border-radius:0;box-shadow:none}.panel,.kpi{box-shadow:none}.item,.kpi{break-inside:avoid}a{color:inherit}}'
].join('\n');

function formatSystem(system) {
  if (!system) return null;
  if (typeof system === 'string') return system;
  if (typeof system !== 'object' || Array.isArray(system)) return null;
  const parts = [];
  if (system.sid) parts.push(String(system.sid));
  if (system.client) parts.push(String(system.client));
  if (system.sapVersion) parts.push(String(system.sapVersion));
  if (system.abapRelease) parts.push('ABAP ' + String(system.abapRelease));
  return parts.join(' · ') || null;
}

function badgeHtml(cell) {
  if (!cell.badge && !cell.tone) return '';
  return '<span class="badge ' + esc(cell.tone || '') + '">' + esc(cell.badge !== undefined ? cell.badge : (cell.text !== undefined ? cell.text : '')) + '</span>';
}

function cellHtml(cell) {
  if (cell === null || cell === undefined) return '';
  if (cell && typeof cell === 'object') {
    const badge = badgeHtml(cell);
    const text = badge ? '' : (cell.mono ? '<code class="inline">' + esc(cell.text !== undefined ? cell.text : '') + '</code>' : esc(cell.text !== undefined ? cell.text : ''));
    return badge + text + (cell.sub ? '<span class="sub">' + esc(cell.sub) + '</span>' : '');
  }
  return esc(cell);
}

function renderSection(s, idx, t) {
  const n = String(idx).padStart(2, '0');
  const id = esc(s.id || ('section-' + idx));
  const desc = s.description ? '<p>' + esc(s.description) + '</p>' : '';
  let content = '';
  if (s.kind === 'table') {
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

function shortName(name) {
  const text = String(name);
  return text.length > 20 ? text.slice(0, 18) + '…' : text;
}

function r1(value) { return Math.round(value * 10) / 10; }

function placeRing(list, rx, ry, cx, cy, start, positions) {
  const n = list.length;
  for (let i = 0; i < n; i++) {
    const angle = start + (2 * Math.PI * i) / n;
    positions.set(list[i].name, { x: Math.round(cx + rx * Math.cos(angle)), y: Math.round(cy + ry * Math.sin(angle)) });
  }
}

// 纯内联 SVG：确定性环形布局（>10 个可见节点时使用双环），无随机、无外部资源、无脚本。
export function renderRelationSvg(graph, t) {
  const allNodes = Array.isArray(graph.nodes) ? graph.nodes : [];
  const allEdges = Array.isArray(graph.edges) ? graph.edges : [];
  const nodeByName = new Map(allNodes.map((n) => [n.name, n]));
  const display = graph.display || { nodeNames: allNodes.map((n) => n.name), nodeCount: allNodes.length, totalNodes: allNodes.length, edgeCount: allEdges.length, totalEdges: allEdges.length, mode: 'full', limit: 30 };
  const visibleNodes = (display.nodeNames || []).map((name) => nodeByName.get(name)).filter(Boolean);
  const visibleSet = new Set(visibleNodes.map((n) => n.name));
  const visibleEdges = allEdges.filter((e) => visibleSet.has(e.from) && visibleSet.has(e.to));
  const W = 1280; const H = 860; const CX = 640; const CY = 400; const R = 22;
  const positions = new Map();
  if (visibleNodes.length === 1) positions.set(visibleNodes[0].name, { x: CX, y: CY });
  else if (visibleNodes.length > 1 && visibleNodes.length <= 10) placeRing(visibleNodes, 400, 300, CX, CY, -Math.PI / 2, positions);
  else if (visibleNodes.length > 10) {
    placeRing(visibleNodes.slice(0, 8), 250, 170, CX, CY, -Math.PI / 2, positions);
    const outer = visibleNodes.slice(8);
    placeRing(outer, 540, 330, CX, CY, -Math.PI / 2 + Math.PI / outer.length, positions);
  }
  const pairCounts = new Map();
  for (const e of visibleEdges) {
    const key = [e.from, e.to].slice().sort().join('|');
    pairCounts.set(key, (pairCounts.get(key) || 0) + 1);
  }
  const pairSeen = new Map();
  const groups = [];
  for (const e of visibleEdges) {
    const g = e.group || KIND_GROUP[e.kind] || 'other';
    if (!groups.includes(g)) groups.push(g);
  }
  const markers = groups.map((g) => '<marker id="cbo-arrow-' + g + '" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="' + (GROUP_COLORS[g] || '#64748b') + '"/></marker>').join('');
  const edgeParts = [];
  for (const e of visibleEdges) {
    const p1 = positions.get(e.from); const p2 = positions.get(e.to);
    if (!p1 || !p2) continue;
    const key = [e.from, e.to].slice().sort().join('|');
    const idx = pairSeen.get(key) || 0; pairSeen.set(key, idx + 1);
    const total = pairCounts.get(key) || 1;
    const offset = (idx - (total - 1) / 2) * 28;
    const mx = (p1.x + p2.x) / 2; const my = (p1.y + p2.y) / 2;
    const dx = p2.x - p1.x; const dy = p2.y - p1.y; const len = Math.hypot(dx, dy) || 1;
    const qx = mx + (-dy / len) * offset; const qy = my + (dx / len) * offset;
    const d1x = qx - p1.x; const d1y = qy - p1.y; const l1 = Math.hypot(d1x, d1y) || 1;
    const sx = p1.x + (d1x / l1) * (R + 5); const sy = p1.y + (d1y / l1) * (R + 5);
    const d2x = qx - p2.x; const d2y = qy - p2.y; const l2 = Math.hypot(d2x, d2y) || 1;
    const ex = p2.x + (d2x / l2) * (R + 7); const ey = p2.y + (d2y / l2) * (R + 7);
    const group = e.group || KIND_GROUP[e.kind] || 'other';
    const color = GROUP_COLORS[group] || '#64748b';
    const title = e.from + ' → ' + e.to + ' · ' + e.kind + '（' + labelBy(t, 'cbo.relation.kinds.', e.kind) + '）· ' + labelBy(t, 'cbo.provenance.', e.provenance);
    const dash = e.provenance === 'inferred' ? ' stroke-dasharray="7 5"' : '';
    edgeParts.push('<g class="edge ' + esc(e.provenance) + '" data-from="' + esc(e.from) + '" data-to="' + esc(e.to) + '" data-kind="' + esc(e.kind) + '" data-provenance="' + esc(e.provenance) + '"><title>' + esc(title) + '</title><path d="M ' + r1(sx) + ' ' + r1(sy) + ' Q ' + r1(qx) + ' ' + r1(qy) + ' ' + r1(ex) + ' ' + r1(ey) + '" fill="none" stroke="' + color + '" stroke-width="1.8" opacity="0.82" marker-end="url(#cbo-arrow-' + group + ')"' + dash + '/></g>');
  }
  const nodeParts = visibleNodes.map((n, i) => {
    const p = positions.get(n.name);
    const color = TYPE_COLORS[n.type] || '#64748b';
    const typeLabel = labelBy(t, 'cbo.types.', n.type);
    const title = n.name + ' · ' + typeLabel + ' · ' + n.package + (n.description ? '\n' + n.description : '');
    return '<g class="node" data-name="' + esc(n.name) + '" data-type="' + esc(n.type) + '"><title>' + esc(title) + '</title><circle cx="' + p.x + '" cy="' + p.y + '" r="' + R + '" fill="' + color + '" stroke="#ffffff" stroke-width="2.5"/><text x="' + p.x + '" y="' + (p.y + 4.5) + '" text-anchor="middle" font-size="13" font-weight="700" fill="#ffffff">' + (i + 1) + '</text><text x="' + p.x + '" y="' + (p.y + 37) + '" text-anchor="middle" font-size="11" font-weight="600" fill="#1f2d45">' + esc(shortName(n.name)) + '</text></g>';
  }).join('');
  const aria = t('cbo.graph.ariaLabel', { nodes: visibleNodes.length, edges: visibleEdges.length });
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" class="cbo-svg" role="img" aria-label="' + esc(aria) + '"><title>' + esc(t('cbo.graph.svgTitle')) + '</title><desc>' + esc(t('cbo.graph.svgDesc')) + '</desc><defs>' + markers + '</defs>' + edgeParts.join('') + nodeParts + '</svg>';
}

function renderGraphSection(graph, idx, t) {
  const n = String(idx).padStart(2, '0');
  const display = graph.display || {};
  const nodeByName = new Map((graph.nodes || []).map((x) => [x.name, x]));
  const visibleNodes = (display.nodeNames || []).map((name) => nodeByName.get(name)).filter(Boolean);
  const visibleSet = new Set(visibleNodes.map((x) => x.name));
  const visibleEdges = (graph.edges || []).filter((e) => visibleSet.has(e.from) && visibleSet.has(e.to));
  const types = [...new Set(visibleNodes.map((x) => x.type))].sort((a, b) => OBJECT_TYPES.indexOf(a) - OBJECT_TYPES.indexOf(b));
  const groups = EDGE_GROUPS.filter((g) => visibleEdges.some((e) => (e.group || KIND_GROUP[e.kind]) === g));
  const typeLegend = types.map((type) => '<span class="legend-item"><i class="swatch" style="background:' + esc(TYPE_COLORS[type] || '#64748b') + '"></i>' + esc(labelBy(t, 'cbo.types.', type)) + '</span>').join('');
  const groupLegend = groups.map((g) => '<span class="legend-item"><i class="swatch-line" style="border-top-color:' + (GROUP_COLORS[g] || '#64748b') + '"></i>' + esc(labelBy(t, 'cbo.edgeGroups.', g)) + '</span>').join('');
  const nodeLegend = visibleNodes.map((x, i) => '<span class="legend-chip">#' + (i + 1) + ' ' + esc(x.name) + '</span>').join('');
  const legend = '<div class="graph-legend"><div class="legend-group"><span class="legend-title">' + esc(t('cbo.graph.typeLegend')) + '</span>' + typeLegend + '</div>'
    + '<div class="legend-group"><span class="legend-title">' + esc(t('cbo.graph.edgeLegend')) + '</span>' + groupLegend
    + '<span class="legend-item"><i class="swatch-line"></i>' + esc(t('cbo.graph.statedLine')) + '</span>'
    + '<span class="legend-item"><i class="swatch-line dashed"></i>' + esc(t('cbo.graph.inferredLine')) + '</span></div>'
    + '<div class="legend-group"><span class="legend-title">' + esc(t('cbo.graph.nodeLegend')) + '</span>' + nodeLegend + '</div></div>';
  const caption = display.truncated
    ? t('cbo.graph.captionTruncated', { limit: display.limit, shownNodes: display.nodeCount, totalNodes: display.totalNodes, shownEdges: display.edgeCount, totalEdges: display.totalEdges })
    : t('cbo.graph.caption', { nodes: display.totalNodes, edges: display.totalEdges });
  return '<section class="section panel" id="relation-graph"><div class="section-head"><div><div class="section-kicker">' + n + '</div><h2>' + esc(t('cbo.graph.title')) + '</h2><p>' + esc(t('cbo.graph.description')) + '</p></div></div>'
    + '<div class="graph-wrap">' + renderRelationSvg(graph, t) + '</div>' + legend + '<p class="graph-caption">' + esc(caption) + '</p></section>';
}

export function renderCboHtml(report, t, { generatedAt = report.generatedAt, version = REPORT_VERSION } = {}) {
  const snap = report.snapshot || {};
  const tone = ['red', 'amber', 'green'].includes(report.tone) ? report.tone : '';
  const snapshotText = snap.id || t('reports.shell.notAvailable');
  const sourceText = snap.source || t('reports.shell.notAvailable');
  const systemText = formatSystem(snap.system) || t('reports.shell.notAvailable');
  const capturedText = snap.capturedAt || t('reports.shell.notAvailable');
  const metaPairs = [
    [t('reports.shell.snapshotId'), snapshotText], [t('reports.shell.source'), sourceText],
    [t('reports.shell.capturedAt'), capturedText], [t('reports.shell.system'), systemText],
    [t('reports.shell.generatedAt'), generatedAt]
  ];
  const metaHtml = metaPairs.map(([k, v]) => '<div class="meta-item"><div class="meta-label">' + esc(k) + '</div><div class="meta-value">' + esc(v) + '</div></div>').join('');
  const bannerSynthetic = snap.synthetic ? '<div class="banner synthetic"><span>!</span><span>' + esc(t('reports.shell.synthetic')) + '</span></div>' : '';
  const bannerReadOnly = '<div class="banner info"><span>i</span><span>' + esc(t('reports.shell.readOnly')) + '</span></div>';
  const kpis = Array.isArray(report.kpis) && report.kpis.length ? '<div class="kpi-grid">' + report.kpis.map((k) => '<div class="kpi"><div class="kpi-label">' + esc(k.label) + '</div><div class="kpi-value">' + esc(k.value) + '</div>' + (k.note ? '<div class="kpi-note">' + esc(k.note) + '</div>' : '') + '</div>').join('') + '</div>' : '';
  const blocks = [];
  let seq = 0;
  if (report.graph) { seq += 1; blocks.push(renderGraphSection(report.graph, seq, t)); }
  for (const s of (report.sections || [])) {
    if (s.mdOnly) continue;
    seq += 1;
    blocks.push(renderSection(s, seq, t));
  }
  const notices = Array.isArray(report.notices) && report.notices.length
    ? '<ul class="notice-list">' + report.notices.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>'
    : '<p class="muted">' + esc(t('reports.shell.noNotices')) + '</p>';
  const subtitle = report.subtitle ? '<p class="hero-sub">' + esc(report.subtitle) + '</p>' : '';
  const summaryHtml = report.summary ? '<div class="summary-text">' + esc(report.summary) + '</div>' : '';
  const fingerprint = snap.sha256 ? snap.sha256.slice(0, 16) : '—';
  return '<!doctype html>\n<html lang="' + esc(report.language || 'zh-CN') + '">\n<head>\n<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">\n<title>' + esc(report.title) + ' · ' + esc(report.id) + '</title>\n<meta name="generator" content="sap-agent-pack ' + esc(version) + '">\n<style>' + CSS + '</style>\n</head>\n<body>\n'
    + '<div class="topbar"><div class="inner"><span>' + esc(report.id) + ' · ' + esc(t('reports.shell.kicker')) + ' · ' + esc(t('reports.shell.languageName')) + '</span><span>' + esc(t('reports.shell.generatedAt')) + ': ' + esc(generatedAt) + '</span></div></div>\n'
    + '<main class="shell">\n<header class="hero ' + (tone ? 'hero-' + tone : '') + '"><div class="hero-top"><div><div class="eyebrow">' + esc(t('reports.shell.kicker')) + '</div><h1>' + esc(report.title) + '</h1>' + subtitle + '</div><div class="hero-side"><div class="health-pill"><span class="dot"></span>' + esc(report.verdict || t('reports.shell.verdict')) + '</div></div></div><div class="meta-grid">' + metaHtml + '</div></header>\n'
    + bannerSynthetic + bannerReadOnly + '\n'
    + '<section class="section panel" id="summary"><div class="section-head"><div><div class="section-kicker">00</div><h2>' + esc(t('reports.shell.summary')) + '</h2></div></div>' + kpis + summaryHtml + '</section>\n'
    + blocks.join('\n') + '\n'
    + '<section class="section panel" id="notices"><div class="section-head"><div><div class="section-kicker">' + String(seq + 1).padStart(2, '0') + '</div><h2>' + esc(t('reports.shell.notices')) + '</h2></div></div>' + notices + '</section>\n'
    + '<footer class="footer"><span>' + esc(t('reports.shell.footer', { version })) + '</span><span>' + esc(t('reports.shell.fingerprint')) + ': ' + esc(fingerprint) + '</span></footer>\n</main>\n</body>\n</html>\n';
}

export function renderCboMarkdown(report, t, { generatedAt = report.generatedAt, version = REPORT_VERSION } = {}) {
  return renderReportMarkdown(report, t, { generatedAt, version });
}
