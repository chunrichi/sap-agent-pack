// system-logic-svg.mjs — v0.8.0 全系统逻辑报告的内联/独立 SVG 图（确定性；无脚本/外链）。
import { escapeHtml as esc } from './doc-kit.mjs';
import { NODE_TYPE_LABELS, EDGE_KIND_LABELS, DATA_STORE_TYPES, ENTRY_KIND_LABELS, pct } from './system-logic-model.mjs';

const PALETTE = ['#2457e6', '#0c6f6a', '#5a36c2', '#a81d55', '#c26a00', '#0b6a86', '#2f7d32', '#6b4e9e', '#9a5600', '#0e7a54'];
const KCOL = { writes: '#b3261e', reads: '#0c6f6a', accesses: '#5a36c2' };
function trunc(s, n) { s = String(s ?? ''); return s.length > n ? s.slice(0, Math.max(1, n - 1)) + '…' : s; }
function rect(x, y, w, h, rx, fill, stroke, sw) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + rx + '" fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + sw + '"/>'; }
function txt(x, y, s, size, fill, weight) { return '<text x="' + x + '" y="' + y + '" font-size="' + size + '" fill="' + fill + '"' + (weight ? ' font-weight="' + weight + '"' : '') + '>' + esc(s) + '</text>'; }
function tspan(x, y, s, size, fill, weight) { return '<text x="' + x + '" y="' + y + '" font-size="' + size + '" fill="' + fill + '"' + (weight ? ' font-weight="' + weight + '"' : '') + '>' + esc(s) + '</text>'; }
function svgOpen(w, h, title, desc) {
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" role="img" aria-labelledby="svg-title svg-desc" font-family="-apple-system,BlinkMacSystemFont,Segoe UI,PingFang SC,Microsoft YaHei,sans-serif">\n'
    + '<title id="svg-title">' + esc(title) + '</title>\n<desc id="svg-desc">' + esc(desc) + '</desc>\n'
    + '<defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#5d6e86"/></marker>'
    + '<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f7faff"/><stop offset="1" stop-color="#eef4ff"/></linearGradient></defs>\n'
    + '<rect width="' + w + '" height="' + h + '" rx="18" fill="url(#bg)"/>\n';
}
function svgClose() { return '</svg>\n'; }
function placeholder(w, h, title, message) {
  const parts = [svgOpen(w, h, title, message)];
  parts.push(rect(32, 70, w - 64, Math.min(180, h - 100), 16, '#ffffff', '#d7e2f4', 1.2));
  parts.push(txt(w / 2, Math.min(150, h / 2 + 8), trunc(message, 68), 17, '#5d6e86', '600'));
  parts.push('</svg>\n'); return { svg: parts.join(''), width: w, height: h };
}

export function svgSystemTopology(analysis) {
  const title = '全系统跨包逻辑拓扑（包级聚合）';
  const W = 1120; const rows = [];
  const pkgs = analysis.packages ? analysis.packages.topByCross.filter((p) => p.crossDegree > 0).slice(0, 8) : [];
  if (pkgs.length < 2 || !analysis.packages.topPairs.length) return placeholder(W, 440, title, '暂无跨包关系：跨包拓扑为空（不表示系统无依赖，可能尚未采集包间关系）。');
  const names = pkgs.map((p) => p.package);
  const selectedPairs = analysis.packages.topPairs.filter((p) => names.includes(p.from) && names.includes(p.to)).slice(0, 14);
  const nameCut = (s) => (s.length > 24 ? s.slice(0, 22) + '…' : s);
  const cols = 4; const bw = 246; const bh = 62; const gx = 22; const gy = 36; const x0 = 36; const y0 = 128;
  const pos = new Map(); names.forEach((p, i) => { const col = i % cols; const row = Math.floor(i / cols); pos.set(p, { x: x0 + col * (bw + gx), y: y0 + row * (bh + gy), color: PALETTE[i % PALETTE.length], stat: pkgs[i] }); });
  const H = Math.max(380, y0 + Math.ceil(names.length / cols) * (bh + gy) + 86);
  rows.push(svgOpen(W, H, title, '箭头从调用方/写入方所在包指向被依赖包；边粗细按关系数分级；仅显示跨包度最高的最多 8 个包和 14 条最强跨包边。'));
  rows.push(rect(24, 24, W - 48, 52, 14, '#ffffff', '#dce7f6', 1));
  rows.push(txt(48, 56, title, 20, '#0d1a2e', '750'));
  rows.push(txt(48, 92, '节点 = 包（按跨包度选取前 ' + pkgs.length + '）；边 = 跨包关系聚合数（标签）与依赖方向（箭头）。', 12.5, '#5d6e86'));
  for (const p of selectedPairs) {
    const a = pos.get(p.from), b = pos.get(p.to); if (!a || !b) continue;
    const ax = a.x + bw / 2, ay = a.y + bh / 2, bx = b.x + bw / 2, by = b.y + bh / 2;
    const dx = bx - ax, dy = by - ay; const off = 8; const x1 = ax + (dx ? dx / Math.hypot(dx, dy) * 96 : 0), y1 = ay + (dy ? dy / Math.hypot(dx, dy) * off * 3.2 : 0);
    const sw = Math.min(4, 1 + Math.log2(p.count + 1) * 0.7);
    const curveX = (ax + bx) / 2 + (a.y === b.y ? 0 : 14), curveY = (ay + by) / 2 + (a.y === b.y ? 24 : 0);
    rows.push('<path d="M ' + x1.toFixed(1) + ' ' + y1.toFixed(1) + ' Q ' + curveX.toFixed(1) + ' ' + curveY.toFixed(1) + ' ' + (bx - (dx ? dx / Math.hypot(dx, dy) * 128 : 0)).toFixed(1) + ' ' + (by - (dy ? dy / Math.hypot(dx, dy) * 37 : 0)).toFixed(1) + '" fill="none" stroke="#516987" stroke-opacity="0.55" stroke-width="' + sw.toFixed(1) + '" marker-end="url(#arr)"/>');
    const labW = Math.max(24, String(p.count).length * 7 + 12); rows.push('<rect x="' + (curveX - labW / 2).toFixed(1) + '" y="' + (curveY - 8).toFixed(1) + '" width="' + labW + '" height="18" rx="9" fill="#ffffff" fill-opacity="0.94" stroke="#d6e2f3"/>'); rows.push('<text x="' + curveX.toFixed(1) + '" y="' + (curveY + 5).toFixed(1) + '" font-size="10.5" font-weight="700" fill="#243650" text-anchor="middle">' + esc(String(p.count)) + '</text>');
  }
  for (const p of names) {
    const a = pos.get(p);
    rows.push(rect(a.x, a.y, bw, bh, 12, '#ffffff', a.color, 2));
    rows.push('<rect x="' + a.x + '" y="' + a.y + '" width="7" height="' + bh + '" rx="3" fill="' + a.color + '"/>');
    rows.push(txt(a.x + 18, a.y + 26, trunc(nameCut(p), 26), 13.5, '#0d1a2e', '750'));
    rows.push(txt(a.x + 18, a.y + 46, a.stat.nodes + ' 对象 · 跨包入 ' + a.stat.incomingCrossEdges + ' / 出 ' + a.stat.crossEdgeCount + ' · 内聚 ' + (a.stat.cohesion === null ? '—' : pct(a.stat.cohesion)), 11, '#5d6e86'));
  }
  rows.push('<text x="' + (W - 36) + '" y="' + (H - 22) + '" font-size="11" fill="#8494aa" text-anchor="end">' + esc('边标签为跨包关系数；最多 8 个包 / 14 条边，完整见矩阵与 JSON。') + '</text>');
  rows.push(svgClose()); return { svg: rows.join('\n'), width: W, height: H };
}

export function svgEntryFlow(analysis) {
  const title = '入口到数据的观测逻辑链（代表链）';
  const W = 1120; const traced = analysis.entryResults.filter((e) => e.status === 'traced' && e.chain.length > 1)
    .sort((a, b) => b.chainLength - a.chainLength || b.dataSinkCount - a.dataSinkCount || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)).slice(0, 5);
  if (!traced.length) return placeholder(W, 390, title, '暂无可展示的入口→后续逻辑链：入口未解析、无出边或尚未采集关系；不表示系统没有逻辑。');
  const H = 118 + traced.length * 106 + 42; const rows = [svgOpen(W, H, title, '最多展示 5 个入口的代表性最长观测链（压缩循环）；每行从左到右为入口节点到后续依赖/数据节点；实际可达数据存储另见报告表。')];
  rows.push(rect(24, 24, W - 48, 52, 14, '#ffffff', '#dce7f6', 1));
  rows.push(txt(48, 56, title, 20, '#0d1a2e', '750'));
  rows.push(txt(48, 92, '选样：有出边的入口按最长链、数据存储数排序取前 ' + traced.length + '；循环合并为一步显示，截断见链长标注。', 13, '#5d6e86'));
  traced.forEach((entry, ei) => {
    const y = 124 + ei * 106; const label = trunc(entry.name, 22);
    rows.push(txt(34, y + 26, label, 13.5, '#0d1a2e', '750'));
    rows.push(txt(34, y + 44, (ENTRY_KIND_LABELS[entry.kind] || entry.kind) + ' · 链长 ' + entry.chainLength + ' · 数据存储 ' + entry.dataSinkCount, 11, '#5d6e86'));
    const nodes = entry.chain.slice(0, 6); const startX = 238; const boxW = 128; const gap = 18;
    nodes.forEach((n, ni) => {
      const x = startX + ni * (boxW + gap);
      if (ni > 0) {
        const mv = n.via ? EDGE_KIND_LABELS[n.via.kind] || n.via.kind : '关系';
        rows.push('<line x1="' + (x - gap + 1) + '" y1="' + (y + 22) + '" x2="' + (x - 3) + '" y2="' + (y + 22) + '" stroke="#516987" stroke-width="1.6" marker-end="url(#arr)"/>');
        rows.push('<text x="' + (x - gap / 2) + '" y="' + (y + 11) + '" font-size="8.5" fill="#5d6e86" text-anchor="middle">' + esc(trunc(mv, 5)) + '</text>');
      }
      const isData = DATA_STORE_TYPES.includes(n.type);
      const fill = ni === 0 ? '#eaf1ff' : isData ? '#e4f5ed' : '#ffffff'; const stroke = ni === 0 ? '#2457e6' : isData ? '#0e7a54' : '#b9c9df';
      rows.push(rect(x, y - 8, boxW, 56, 11, fill, stroke, 1.2));
      rows.push(txt(x + 9, y + 12, trunc(n.name, 16), 10.5, '#0d1a2e', '700'));
      rows.push(txt(x + 9, y + 28, trunc((NODE_TYPE_LABELS[n.type] || n.type) + ' · ' + n.package, 20), 8.5, '#5d6e86'));
      rows.push(txt(x + 9, y + 41, n.cycle ? '循环/同层' : (n.via ? (n.via.confidence || 'direct') : '入口'), 8.5, n.cycle ? '#9a5600' : '#8494aa'));
    });
    if (entry.chainLength > nodes.length) rows.push('<text x="' + (W - 34) + '" y="' + (y + 24) + '" font-size="10.5" fill="#9a5600" font-weight="600" text-anchor="end">+' + (entry.chainLength - nodes.length) + ' 步</text>');
    rows.push('<line x1="34" y1="' + (y + 70) + '" x2="' + (W - 34) + '" y2="' + (y + 70) + '" stroke="#e1e8f2" stroke-width="1"/>');
  });
  rows.push(txt(34, H - 20, '链是快照关系的代表性最长路径，不代表唯一/完整执行路径或运行时调用实测；数据访问方向与读写语义须结合边类型及来源。', 11, '#8494aa'));
  rows.push(svgClose()); return { svg: rows.join('\n'), width: W, height: H };
}

export function svgLogicLayers(analysis) {
  const title = '计算层级分布（从数据/被依赖端到入口/调用方）';
  const W = 1120; const levels = analysis.layers ? analysis.layers.levels : [];
  if (!levels.length) return placeholder(W, 340, title, '暂无可计算层级：没有可用的非 other 关系边。');
  const H = 368; const rows = [svgOpen(W, H, title, '层级由快照关系图确定性推导：出边指向被依赖对象，数据存储/被依赖端为低层；SCC 强连通分量合并到同一层；柱高为自定义对象数。')];
  rows.push(txt(36, 48, title, 19, '#0d1a2e', '750'));
  rows.push(txt(36, 74, '低层 = 数据存储/被依赖端；高层 = 调用/依赖方；强连通循环合并为同层；仅统计自定义对象。', 13, '#5d6e86'));
  const maxCount = Math.max(1, ...levels.map((l) => l.count)); const chartX = 68; const chartY = 98; const chartH = 190; const chartW = W - 132;
  const barW = Math.max(12, Math.min(54, (chartW - (levels.length - 1) * 8) / levels.length));
  rows.push('<line x1="' + chartX + '" y1="' + (chartY + chartH) + '" x2="' + (chartX + chartW) + '" y2="' + (chartY + chartH) + '" stroke="#cfdaeb" stroke-width="1"/>');
  levels.forEach((l, i) => {
    const h = Math.max(2, (l.count / maxCount) * chartH); const x = chartX + i * (barW + 8); const y = chartY + chartH - h;
    const color = PALETTE[i % PALETTE.length];
    rows.push(rect(x, y, barW, h, 5, color, 'none', 0));
    rows.push(txt(x + barW / 2, y - 6, String(l.count), 11, '#243650', '700'));
    rows.push(txt(x + barW / 2, chartY + chartH + 20, 'L' + l.level, 10.5, '#5d6e86'));
  });
  let note = '层级 ' + (levels[0]?.level ?? 0) + '–' + (levels[levels.length - 1]?.level ?? 0) + '；已分配 ' + analysis.layers.assignedCustom + ' 个自定义对象；无关系边未分配 ' + analysis.layers.unassigned + ' 个节点。';
  if (analysis.layers.truncated) note += ' 仅展示前 ' + levels.length + ' 层（最高 ' + analysis.layers.maxLevel + ' 层）。';
  rows.push('<text x="36" y="' + (H - 24) + '" font-size="10.5" fill="#8494aa">' + esc(note) + '</text>');
  rows.push(svgClose()); return { svg: rows.join('\n'), width: W, height: H };
}

export function svgDataGravity(analysis) {
  const title = '数据重力：被依赖的数据存储（入边操作分布）';
  const W = 1120; const stores = analysis.data && analysis.data.stores ? analysis.data.stores.slice(0, 8) : [];
  if (!stores.length) return placeholder(W, 320, title, '暂无数据访问边（reads/writes/accesses）；无法计算数据重力，未读取不等于无数据依赖。');
  const H = 96 + stores.length * 42 + 42; const rows = [svgOpen(W, H, title, '按 incoming 数据操作计数排序；堆叠柱显示 reads/writes/accesses；由于 where-used 可能不区分读写，按实际边类型展示。')];
  rows.push(rect(24, 24, W - 48, 52, 14, '#ffffff', '#dce7f6', 1)); rows.push(txt(48, 56, title, 20, '#0d1a2e', '750'));
  const maxOps = Math.max(1, ...stores.map((s) => s.operations)); const lx = 250; const maxW = 610;
  stores.forEach((s, i) => {
    const y = 102 + i * 42; const totalW = Math.max(2, (s.operations / maxOps) * maxW);
    rows.push(txt(34, y + 17, trunc(s.name, 28), 12.5, '#0d1a2e', '700')); rows.push(txt(34, y + 31, (NODE_TYPE_LABELS[s.type] || s.type) + ' · ' + s.package, 10, '#5d6e86'));
    let x = lx; let remain = totalW;
    for (const k of ['writes', 'reads', 'accesses']) { const v = s[k]; if (!v || remain <= 0) continue; const w = (v / s.operations) * totalW; rows.push(rect(x, y + 4, Math.max(1, w), 20, 4, KCOL[k], 'none', 0)); x += w; remain -= w; }
    rows.push(txt(lx + totalW + 12, y + 19, s.operations + ' 条（写 ' + s.writes + ' / 读 ' + s.reads + ' / 未分 ' + s.accesses + '）· 调用方 ' + s.callers + ' · 入口 ' + s.entryCoverage, 11, '#243650'));
  });
  const ly = H - 20; ['writes:写入', 'reads:读取', 'accesses:访问未分'].forEach((pair, i) => { const [k, lab] = pair.split(':'); const x = 36 + i * 178; rows.push(rect(x, ly - 11, 12, 12, 3, KCOL[k], 'none', 0)); rows.push(txt(x + 18, ly, lab, 11, '#5d6e86')); });
  rows.push('<text x="' + (W - 36) + '" y="' + ly + '" font-size="11" fill="#8494aa" text-anchor="end">' + esc('Top ' + stores.length + (analysis.data.storesTotal > stores.length ? ' / ' + analysis.data.storesTotal : '') + '；完整 JSON。') + '</text>');
  rows.push(svgClose()); return { svg: rows.join('\n'), width: W, height: H };
}