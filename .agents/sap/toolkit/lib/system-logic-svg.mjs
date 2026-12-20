// system-logic-svg.mjs — v0.8.0 全系统逻辑报告 SVG（Editorial Enterprise：纸面、发丝线、石油蓝绿与克制语义色；无渐变/脚本/外链）。
import { escapeHtml as esc } from './doc-kit.mjs';
import { NODE_TYPE_LABELS, EDGE_KIND_LABELS, DATA_STORE_TYPES, ENTRY_KIND_LABELS } from './system-logic-model.mjs';

const PALETTE = ['#0f5b5f', '#8f621b', '#4f6672', '#9a5b3c', '#6f764c', '#66516b', '#27684a', '#3d6372', '#a78a54'];
const KCOL = { writes: '#9a5b3c', reads: '#2f6a63', accesses: '#4f6672' };
const PAPER = '#fffefb'; const CANVAS = '#fbfaf6'; const INK = '#172126'; const INK2 = '#354540'; const MUTED = '#66736d'; const FAINT = '#8d9791'; const LINE = '#dcd8ce'; const LINE2 = '#ece8de';
const SVG_ANIM = '<style>@keyframes slBar{from{transform:scaleY(0)}to{transform:scaleY(1)}}@keyframes slBarX{from{transform:scaleX(0)}to{transform:scaleX(1)}}@keyframes slFade{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:none}}.sl-bar{transform-box:fill-box;transform-origin:center bottom;animation:slBar .7s cubic-bezier(.2,.7,.2,1) both}.sl-barx{transform-box:fill-box;transform-origin:left center;animation:slBarX .7s cubic-bezier(.2,.7,.2,1) both}.sl-fade{animation:slFade .5s ease-out both}@media (prefers-reduced-motion:reduce){.sl-bar,.sl-barx,.sl-fade{animation:none}}@media print{.sl-bar,.sl-barx,.sl-fade{animation:none}}</style>';
const SERIF = 'Iowan Old Style,Palatino Linotype,Book Antiqua,Songti SC,STSong,Georgia,serif';
function trunc(s, n) { s = String(s ?? ''); return s.length > n ? s.slice(0, Math.max(1, n - 1)) + '…' : s; }
function rect(x, y, w, h, rx, fill, stroke, sw) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + rx + '" fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + sw + '"/>'; }
function txt(x, y, s, size, fill, weight, anchor) { return '<text x="' + x + '" y="' + y + '" font-size="' + size + '" fill="' + fill + '"' + (weight ? ' font-weight="' + weight + '"' : '') + (anchor ? ' text-anchor="' + anchor + '"' : '') + '>' + esc(s) + '</text>'; }
function serif(x, y, s, size, fill) { return '<text x="' + x + '" y="' + y + '" font-family="' + SERIF + '" font-size="' + size + '" font-weight="600" fill="' + fill + '" letter-spacing="-.1">' + esc(s) + '</text>'; }
function svgOpen(w, h, title, desc) {
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" role="img" aria-labelledby="svg-title svg-desc" font-family="-apple-system,BlinkMacSystemFont,Segoe UI,PingFang SC,Microsoft YaHei,sans-serif">\n'
    + '<title id="svg-title">' + esc(title) + '</title>\n<desc id="svg-desc">' + esc(desc) + '</desc>\n'
    + '<defs><marker id="arr" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 1 L 9 5 L 0 9 z" fill="#596c68"/></marker></defs>\n'    + SVG_ANIM + '\n'
    + '<rect x="0.5" y="0.5" width="' + (w - 1) + '" height="' + (h - 1) + '" rx="5" fill="' + CANVAS + '" stroke="' + LINE + '"/>\n';
}
function svgClose() { return '</svg>\n'; }
function placeholder(w, h, title, message) {
  const parts = [svgOpen(w, h, title, message)];
  parts.push(rect(28, 84, w - 56, Math.min(180, h - 112), 4, PAPER, LINE, 1));
  parts.push(txt(w / 2, Math.min(166, h / 2 + 12), trunc(message, 68), 13, MUTED, '600', 'middle'));
  parts.push('</svg>\n'); return { svg: parts.join(''), width: w, height: h };
}

export function svgSystemTopology(analysis) {
  const title = '全系统跨包逻辑拓扑（包级聚合）';
  const W = 1120; const rows = [];
  const pkgs = analysis.packages ? analysis.packages.topByCross.filter((p) => p.crossDegree > 0).slice(0, 8) : [];
  if (pkgs.length < 2 || !analysis.packages.topPairs.length) return placeholder(W, 440, title, '暂无跨包关系：跨包拓扑为空（不表示系统无依赖，可能尚未采集包间关系）。');
  const names = pkgs.map((p) => p.package);
  const selectedPairs = analysis.packages.topPairs.filter((p) => names.includes(p.from) && names.includes(p.to)).slice(0, 14);
  const cols = 4; const bw = 246; const bh = 64; const gx = 22; const gy = 32; const x0 = 36; const y0 = 132;
  const pos = new Map(); names.forEach((p, i) => { const col = i % cols; const row = Math.floor(i / cols); pos.set(p, { x: x0 + col * (bw + gx), y: y0 + row * (bh + gy), color: PALETTE[i % PALETTE.length], stat: pkgs[i] }); });
  const H = Math.max(392, y0 + Math.ceil(names.length / cols) * (bh + gy) + 92);
  rows.push(svgOpen(W, H, title, '箭头从调用方/写入方所在包指向被依赖包；边粗细按关系数分级；仅显示跨包度最高的最多 8 个包和 14 条最强跨包边。'));
  rows.push('<line x1="28" y1="106" x2="' + (W - 28) + '" y2="106" stroke="' + LINE + '" stroke-width="1"/>');
  rows.push(serif(36, 58, title, 23, INK));
  rows.push(txt(36, 86, '节点 = 包（按跨包度选取前 ' + pkgs.length + '）；边标签 = 跨包关系数；箭头 = 依赖方向（关系源包 → 目标包）。', 12.2, MUTED));
  for (const p of selectedPairs) {
    const a = pos.get(p.from), b = pos.get(p.to); if (!a || !b) continue;
    const ax = a.x + bw / 2, ay = a.y + bh / 2, bx = b.x + bw / 2, by = b.y + bh / 2;
    const dx = bx - ax, dy = by - ay; const dist = Math.hypot(dx, dy) || 1;
    const x1 = ax + dx / dist * 116, y1 = ay + dy / dist * 44, x2 = bx - dx / dist * 132, y2 = by - dy / dist * 44;
    const sw = Math.min(3.6, 0.9 + Math.log2(p.count + 1) * 0.55);
    const curveX = (ax + bx) / 2 + (a.y === b.y ? 0 : 12), curveY = (ay + by) / 2 + (a.y === b.y ? 24 : 0);
    rows.push('<path d="M ' + x1.toFixed(1) + ' ' + y1.toFixed(1) + ' Q ' + curveX.toFixed(1) + ' ' + curveY.toFixed(1) + ' ' + x2.toFixed(1) + ' ' + y2.toFixed(1) + '" fill="none" stroke="#596c68" stroke-opacity="0.55" stroke-width="' + sw.toFixed(1) + '" marker-end="url(#arr)"/>');
    const labW = Math.max(24, String(p.count).length * 7 + 12);
    rows.push('<rect x="' + (curveX - labW / 2).toFixed(1) + '" y="' + (curveY - 9).toFixed(1) + '" width="' + labW + '" height="17" rx="2" fill="#fffefb" stroke="' + LINE + '"/>');
    rows.push('<text x="' + curveX.toFixed(1) + '" y="' + (curveY + 3).toFixed(1) + '" font-size="10" font-weight="650" fill="' + INK2 + '" text-anchor="middle">' + esc(String(p.count)) + '</text>');
  }
  for (const p of names) {
    const a = pos.get(p);
    rows.push(rect(a.x, a.y, bw, bh, 4, PAPER, LINE, 1).replace('<rect ', '<rect class="sl-fade" '));
    rows.push('<rect x="' + a.x + '" y="' + a.y + '" width="3" height="' + bh + '" rx="1" fill="' + a.color + '"/>');
    rows.push(txt(a.x + 15, a.y + 25, trunc(p, 27), 12.8, INK, '650'));
    rows.push(txt(a.x + 15, a.y + 45, a.stat.nodes + ' 对象 · 跨包入 ' + a.stat.incomingCrossEdges + ' / 出 ' + a.stat.crossEdgeCount + ' · 内聚 ' + (a.stat.cohesion === null ? '—' : Math.round(a.stat.cohesion * 1000) / 10 + '%'), 10.5, MUTED));
  }
  rows.push('<text x="' + (W - 34) + '" y="' + (H - 22) + '" font-size="10.5" fill="' + FAINT + '" text-anchor="end">' + esc('仅显示最多 8 个包 / 14 条边；完整矩阵与跨包对见 HTML 第 03 节与 JSON。') + '</text>');
  rows.push(svgClose()); return { svg: rows.join('\n'), width: W, height: H };
}

export function svgEntryFlow(analysis) {
  const title = '入口到数据的观测逻辑链（代表链）';
  const W = 1120; const traced = analysis.entryResults.filter((e) => e.status === 'traced' && e.chain.length > 1)
    .sort((a, b) => b.chainLength - a.chainLength || b.dataSinkCount - a.dataSinkCount || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)).slice(0, 5);
  if (!traced.length) return placeholder(W, 390, title, '暂无可展示的入口→后续逻辑链：入口未解析、无出边或尚未采集关系；不表示系统没有逻辑。');
  const H = 132 + traced.length * 108 + 44; const rows = [svgOpen(W, H, title, '最多展示 5 个入口的代表性最长观测链（压缩循环）；每行从左到右为入口节点到后续依赖/数据节点；实际可达数据存储另见报告表。')];
  rows.push('<line x1="28" y1="106" x2="' + (W - 28) + '" y2="106" stroke="' + LINE + '" stroke-width="1"/>');
  rows.push(serif(36, 58, title, 23, INK));
  rows.push(txt(36, 86, '选样：有出边入口按最长链、数据存储数排序取前 ' + traced.length + '；循环合并为一步，链长超过 6 步标注剩余步数。', 12.2, MUTED));
  traced.forEach((entry, ei) => {
    const y = 142 + ei * 108;
    rows.push(txt(34, y + 24, trunc(entry.name, 22), 13, INK, '650'));
    rows.push(txt(34, y + 42, (ENTRY_KIND_LABELS[entry.kind] || entry.kind) + ' · 链长 ' + entry.chainLength + ' · 数据存储 ' + entry.dataSinkCount, 10.5, MUTED));
    const nodes = entry.chain.slice(0, 6); const startX = 238; const boxW = 128; const gap = 18;
    nodes.forEach((n, ni) => {
      const x = startX + ni * (boxW + gap);
      if (ni > 0) {
        const mv = n.via ? EDGE_KIND_LABELS[n.via.kind] || n.via.kind : '关系';
        rows.push('<line x1="' + (x - gap + 1) + '" y1="' + (y + 20) + '" x2="' + (x - 4) + '" y2="' + (y + 20) + '" stroke="#596c68" stroke-width="1.3" marker-end="url(#arr)"/>');
        rows.push('<text x="' + (x - gap / 2) + '" y="' + (y + 10) + '" font-size="8.5" fill="' + MUTED + '" text-anchor="middle">' + esc(trunc(mv, 5)) + '</text>');
      }
      const isData = DATA_STORE_TYPES.includes(n.type);
      const fill = ni === 0 ? '#f2f6f5' : isData ? '#f0f5f1' : PAPER;
      const stroke = ni === 0 ? '#0f5b5f' : isData ? '#27684a' : LINE;
      rows.push(rect(x, y - 8, boxW, 56, 3, fill, stroke, 1).replace('<rect ', '<rect class="sl-fade" style="animation-delay:' + (ni * 35) + 'ms" '));
      rows.push('<rect x="' + x + '" y="' + (y - 8) + '" width="3" height="56" rx="1" fill="' + (ni === 0 ? '#0f5b5f' : isData ? '#27684a' : '#8d9791') + '"/>');
      rows.push(txt(x + 10, y + 12, trunc(n.name, 13), 10.5, INK, '650'));
      rows.push(txt(x + 10, y + 28, trunc((NODE_TYPE_LABELS[n.type] || n.type) + ' · ' + n.package, 16), 8.5, MUTED));
      rows.push(txt(x + 10, y + 41, n.cycle ? '循环/同层' : (n.via ? (n.via.confidence || 'direct') : '入口'), 8.5, n.cycle ? '#8f621b' : FAINT));
    });
    if (entry.chainLength > nodes.length) rows.push('<text x="' + (W - 34) + '" y="' + (y + 24) + '" font-size="10.5" fill="#8f621b" font-weight="650" text-anchor="end">+' + (entry.chainLength - nodes.length) + ' 步</text>');
    rows.push('<line x1="34" y1="' + (y + 70) + '" x2="' + (W - 34) + '" y2="' + (y + 70) + '" stroke="' + LINE2 + '" stroke-width="1"/>');
  });
  rows.push(txt(34, H - 20, '链为快照关系的代表性最长路径，不代表唯一/完整执行路径或运行时调用实测；数据访问方向与读写语义须结合边类型与来源。', 10.5, FAINT));
  rows.push(svgClose()); return { svg: rows.join('\n'), width: W, height: H };
}

export function svgLogicLayers(analysis) {
  const title = '计算层级分布（从数据/被依赖端到入口/调用方）';
  const W = 1120; const levels = analysis.layers ? analysis.layers.levels : [];
  if (!levels.length) return placeholder(W, 340, title, '暂无可计算层级：没有可用的非 other 关系边。');
  const H = 368; const rows = [svgOpen(W, H, title, '层级由快照关系图确定性推导：出边指向被依赖对象，数据存储/被依赖端为低层；SCC 强连通分量合并到同一层；柱高为自定义对象数。')];
  rows.push('<line x1="28" y1="86" x2="' + (W - 28) + '" y2="86" stroke="' + LINE + '" stroke-width="1"/>');
  rows.push(serif(36, 56, title, 22, INK));
  rows.push(txt(36, 114, '低层 = 数据存储/被依赖端；高层 = 调用/依赖方；强连通循环合并为同层；仅统计自定义对象。', 12, MUTED));
  const maxCount = Math.max(1, ...levels.map((l) => l.count)); const chartX = 68; const chartY = 138; const chartH = 158; const chartW = W - 132;
  const barW = Math.max(10, Math.min(42, (chartW - (levels.length - 1) * 8) / levels.length));
  rows.push('<line x1="' + chartX + '" y1="' + (chartY + chartH) + '" x2="' + (chartX + chartW) + '" y2="' + (chartY + chartH) + '" stroke="' + LINE + '" stroke-width="1"/>');
  levels.forEach((l, i) => {
    const h = Math.max(2, (l.count / maxCount) * chartH); const x = chartX + i * (barW + 8); const y = chartY + chartH - h;
    rows.push('<rect class="sl-bar" x="' + x + '" y="' + y + '" width="' + barW + '" height="' + h + '" rx="2" fill="' + PALETTE[i % PALETTE.length] + '" style="animation-delay:' + (i * 25) + 'ms"/>');
    rows.push(txt(x + barW / 2, y - 6, String(l.count), 10.5, INK2, '650', 'middle'));
    rows.push(txt(x + barW / 2, chartY + chartH + 20, 'L' + l.level, 10, MUTED, '500', 'middle'));
  });
  let note = '层级 ' + (levels[0]?.level ?? 0) + '–' + (levels[levels.length - 1]?.level ?? 0) + '；已分配 ' + analysis.layers.assignedCustom + ' 个自定义对象；无关系边未分配 ' + analysis.layers.unassigned + ' 个节点。';
  if (analysis.layers.truncated) note += ' 仅展示前 ' + levels.length + ' 层（最高 ' + analysis.layers.maxLevel + ' 层）。';
  rows.push('<text x="36" y="' + (H - 24) + '" font-size="10.5" fill="' + FAINT + '">' + esc(note) + '</text>');
  rows.push(svgClose()); return { svg: rows.join('\n'), width: W, height: H };
}

export function svgDataGravity(analysis) {
  const title = '数据重力：被依赖的数据存储（入边操作分布）';
  const W = 1120; const stores = analysis.data && analysis.data.stores ? analysis.data.stores.slice(0, 8) : [];
  if (!stores.length) return placeholder(W, 320, title, '暂无数据访问边（reads/writes/accesses）；无法计算数据重力，未读取不等于无数据依赖。');
  const H = 132 + stores.length * 42 + 44; const rows = [svgOpen(W, H, title, '按 incoming 数据操作计数排序；横向分段条显示 reads/writes/accesses；由于 where-used 可能不区分读写，按实际边类型展示。')];
  rows.push('<line x1="28" y1="104" x2="' + (W - 28) + '" y2="104" stroke="' + LINE + '" stroke-width="1"/>');
  rows.push(serif(36, 56, title, 22, INK));
  rows.push(txt(36, 84, '静态引用入边计数，非性能/数据量排位；分段颜色仅表示边类型。', 12, MUTED));
  const maxOps = Math.max(1, ...stores.map((s) => s.operations)); const lx = 276; const maxW = 520;
  stores.forEach((s, i) => {
    const y = 142 + i * 42; const totalW = Math.max(2, (s.operations / maxOps) * maxW);
    rows.push(txt(34, y + 13, trunc(s.name, 26), 12, INK, '650'));
    rows.push(txt(34, y + 28, trunc((NODE_TYPE_LABELS[s.type] || s.type) + ' · ' + s.package, 36), 9.5, MUTED));
    let x = lx;
    for (const k of ['writes', 'reads', 'accesses']) { const v = s[k]; if (!v) continue; const w = (v / s.operations) * totalW; rows.push('<rect class="sl-barx" x="' + x + '" y="' + y + '" width="' + Math.max(1, w) + '" height="18" rx="2" fill="' + KCOL[k] + '" style="animation-delay:' + (i * 30) + 'ms"/>'); x += w; }
    rows.push(txt(lx + totalW + 12, y + 13, s.operations + ' 条（写 ' + s.writes + ' / 读 ' + s.reads + ' / 未分 ' + s.accesses + '）', 10.5, INK2, '600'));
    rows.push(txt(lx + totalW + 12, y + 28, '调用方 ' + s.callers + ' · 入口覆盖 ' + s.entryCoverage, 9.5, MUTED));
  });
  const ly = H - 18; ['writes:写入', 'reads:读取', 'accesses:访问未分'].forEach((pair, i) => { const [k, lab] = pair.split(':'); const x = 36 + i * 150; rows.push(rect(x, ly - 10, 10, 10, 2, KCOL[k], 'none', 0)); rows.push(txt(x + 16, ly, lab, 10.5, MUTED)); });
  rows.push('<text x="' + (W - 36) + '" y="' + ly + '" font-size="10.5" fill="' + FAINT + '" text-anchor="end">' + esc('Top ' + stores.length + (analysis.data.storesTotal > stores.length ? ' / ' + analysis.data.storesTotal : '') + '；完整见 JSON。') + '</text>');
  rows.push(svgClose()); return { svg: rows.join('\n'), width: W, height: H };
}
