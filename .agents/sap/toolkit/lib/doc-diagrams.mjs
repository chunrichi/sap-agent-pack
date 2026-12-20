// doc-diagrams.mjs — solution-docs v0.8.0 的五张确定性内联 SVG 图表（文档关系/阅读路线、架构上下文、架构分层、功能流程、开发依赖）。
// 纯字符串拼接：无随机、无脚本、无外链；含 xmlns/viewBox/背景/标题/图例/截断说明；所有文本转义并安全换行/截断。
import { escapeHtml } from './doc-kit.mjs';
import { DIAGRAM_LIMITS } from './doc-model.mjs';

const esc = escapeHtml;
const FONT = '-apple-system,BlinkMacSystemFont,Segoe UI,PingFang SC,Hiragino Sans GB,Microsoft YaHei,Noto Sans CJK SC,sans-serif';
const MONO = 'ui-monospace,SFMono-Regular,Menlo,Consolas,Liberation Mono,monospace';

const KIND_ORDER = Object.freeze(['actor', 'channel', 'sap', 'external', 'data', 'platform']);
export const KIND_COLORS = Object.freeze({ actor: '#7c3aed', channel: '#0e7490', sap: '#2457e6', external: '#b45309', data: '#0f766e', platform: '#64748b' });
const KIND_SOFT = Object.freeze({ actor: '#f1eafe', channel: '#e2f5fa', sap: '#eaf1ff', external: '#fff3da', data: '#e0f5f1', platform: '#eef2f7' });
export const KIND_LABEL_KEYS = Object.freeze({
  actor: 'solutionDocs.enums.systemKind.actor', channel: 'solutionDocs.enums.systemKind.channel', sap: 'solutionDocs.enums.systemKind.sap',
  external: 'solutionDocs.enums.systemKind.external', data: 'solutionDocs.enums.systemKind.data', platform: 'solutionDocs.enums.systemKind.platform',
});
const GRADE_COLORS = Object.freeze({ complete: '#0f8a5f', partial: '#b06a05', draft: '#b3261e' });
const GRADE_SOFT = Object.freeze({ complete: '#e4f5ed', partial: '#fff3da', draft: '#fdebe9' });
const LAYER_PALETTE = Object.freeze(['#2457e6', '#0b7a74', '#6a3de0', '#b45309', '#0b6a86', '#b01c5c', '#4f46e5', '#0f766e']);
const DEV_PALETTE = Object.freeze(['#2457e6', '#0b7a74', '#6a3de0', '#b45309', '#0b6a86', '#b01c5c', '#0f766e', '#7c3aed']);

function unitsOf(ch) { return ch.codePointAt(0) > 0x2e7f ? 1 : 0.56; }
function unitsOfText(text) { let n = 0; for (const ch of String(text ?? '')) n += unitsOf(ch); return n; }
function oneLine(text) { return String(text ?? '').replace(/\s+/g, ' ').trim(); }
export function clipSvgText(text, maxUnits) {
  const value = oneLine(text);
  let units = 0; let out = '';
  for (const ch of value) {
    const w = unitsOf(ch);
    if (units + w > maxUnits) { return out ? out + '…' : '…'; }
    units += w; out += ch;
  }
  return out;
}
export function wrapSvgText(text, maxUnits, maxLines = 2) {
  const value = oneLine(text);
  const lines = [];
  let cur = ''; let units = 0;
  for (const ch of value) {
    const w = unitsOf(ch);
    if (units + w > maxUnits) {
      lines.push(cur);
      if (lines.length >= maxLines) {
        const last = lines[maxLines - 1];
        lines[maxLines - 1] = last.length > 1 ? last.slice(0, -1) + '…' : '…';
        return lines;
      }
      cur = ch; units = w;
    } else { cur += ch; units += w; }
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [''];
}

function svgOpen(w, h, prefix, cls, title, desc, aria) {
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" class="doc-svg doc-svg--' + prefix + (cls ? ' ' + cls : '') + '" role="img" aria-label="' + esc(aria) + '" font-family="' + FONT + '">'
    + '<title>' + esc(title) + '</title><desc>' + esc(desc) + '</desc>'
    + '<defs>'
    + '<linearGradient id="' + prefix + '-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fcfdff"/><stop offset="1" stop-color="#eef3fa"/></linearGradient>'
    + '<marker id="' + prefix + '-arrow" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 1 L 9 5 L 0 9 z" fill="#64748b"/></marker>'
    + '<marker id="' + prefix + '-arrow-accent" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 1 L 9 5 L 0 9 z" fill="#2457e6"/></marker>'
    + '</defs>'
    + '<rect x="0" y="0" width="' + w + '" height="' + h + '" rx="16" fill="url(#' + prefix + '-bg)"/>'
    + '<rect x="0.75" y="0.75" width="' + (w - 1.5) + '" height="' + (h - 1.5) + '" rx="15.5" fill="none" stroke="#dbe4f0" stroke-width="1.5"/>';
}
function svgTitle(w, title, subtitle) {
  return '<text x="40" y="42" font-size="19" font-weight="800" fill="#0d1a2e">' + esc(clipSvgText(title, 46)) + '</text>'
    + '<text x="40" y="65" font-size="11.5" fill="#5d6e86">' + esc(clipSvgText(subtitle, 96)) + '</text>'
    + '<rect x="40" y="78" width="1080" height="1" fill="#e1e8f2"/>';
}
function svgText(x, y, text, attrs = '') {
  return '<text x="' + x + '" y="' + y + '"' + (attrs ? ' ' + attrs : '') + '>' + esc(text) + '</text>';
}
function svgRoundedText(x, y, text, opts = {}) {
  const size = opts.size || 10.5; const weight = opts.weight || 700;
  const w = opts.w || (unitsOfText(text) * size + 18); const h = opts.h || 20; const rx = opts.rx !== undefined ? opts.rx : 10;
  const cx = opts.anchor === 'end' ? x - w : x;
  const fill = opts.fill || '#eef3fb'; const color = opts.color || '#39527a';
  return '<rect x="' + cx + '" y="' + (y - h + 5) + '" width="' + w + '" height="' + h + '" rx="' + rx + '" fill="' + fill + '"/>'
    + '<text x="' + (cx + w / 2) + '" y="' + (y - 1) + '" text-anchor="middle" font-size="' + size + '" font-weight="' + weight + '" fill="' + color + '">' + esc(text) + '</text>';
}

function placeholderSvg(t, { prefix, titleKey, subtitleKey, emptyKey, ariaKey, w = 1160, h = 360 }) {
  const zero = { systems: 0, flows: 0, layers: 0, components: 0, processes: 0, steps: 0, nodes: 0, edges: 0, shown: 0, total: 0, shownLayers: 0, totalLayers: 0, shownComponents: 0, totalComponents: 0, shownProcesses: 0, totalProcesses: 0, shownSteps: 0, totalSteps: 0, shownSystems: 0, totalSystems: 0, shownFlows: 0, totalFlows: 0, shownNodes: 0, totalNodes: 0, shownEdges: 0, totalEdges: 0 };
  const title = t(titleKey); const subtitle = t(subtitleKey, zero); const empty = t(emptyKey); const aria = t(ariaKey, zero);
  const lines = wrapSvgText(empty, 58, 3);
  let body = '<rect x="40" y="100" width="1080" height="210" rx="16" fill="#ffffff" stroke="#cbd7e8" stroke-width="1.5" stroke-dasharray="6 6"/>';
  body += '<circle cx="580" cy="166" r="22" fill="#eaf1ff"/><text x="580" y="172" text-anchor="middle" font-size="17" font-weight="800" fill="#2457e6">∅</text>';
  lines.forEach((line, i) => { body += '<text x="580" y="' + (218 + i * 22) + '" text-anchor="middle" font-size="13" fill="#5d6e86">' + esc(line) + '</text>'; });
  return { svg: svgOpen(w, h, prefix, 'doc-svg--empty', title, subtitle + ' ' + empty, aria) + svgTitle(w, title, subtitle) + body + '</svg>', width: w, height: h, truncated: false };
}

/* ------------------------------ 1. 文档关系 / 阅读路线 ------------------------------ */

export function renderDocumentMapSvg(input, t) {
  const W = 1160; const H = 672; const prefix = 'docmap';
  const title = t('solutionDocs.diagrams.documentMap.title');
  const subtitle = t('solutionDocs.diagrams.documentMap.subtitle', { count: input.volumes.length, score: input.overallScore, grade: input.overallGradeLabel });
  const aria = t('solutionDocs.diagrams.documentMap.aria', { count: input.volumes.length, score: input.overallScore });
  let body = '';
  // hub
  body += '<rect x="40" y="96" width="1080" height="58" rx="14" fill="#0c2145"/>';
  body += '<rect x="40" y="96" width="6" height="58" rx="3" fill="#5b9cff"/>';
  body += '<text x="64" y="121" font-size="14" font-weight="800" fill="#ffffff">' + esc(t('solutionDocs.diagrams.documentMap.hubTitle')) + '</text>';
  body += '<text x="64" y="140" font-size="10.5" fill="#a9c4ea">' + esc(t('solutionDocs.diagrams.documentMap.hubSub')) + '</text>';
  body += '<text x="1096" y="130" text-anchor="end" font-size="11" font-weight="700" fill="#8fd3ff">' + esc(clipSvgText(input.projectName || '', 24)) + '</text>';
  const positions = { architecture: [40, 196], functional: [316, 196], detail: [592, 196], development: [868, 196], configuration: [316, 446], user: [592, 446] };
  const CW = 252; const CH = 152;
  // connectors hub → row1
  for (const key of ['architecture', 'functional', 'detail', 'development']) {
    const [x, y] = positions[key];
    const cx = x + CW / 2;
    body += '<path d="M ' + cx + ' 154 V 196" fill="none" stroke="#9fb6d8" stroke-width="1.4" stroke-dasharray="3 4"/><circle cx="' + cx + '" cy="154" r="2.6" fill="#9fb6d8"/>';
  }
  // main line arrows
  const arrowY = 196 + CH / 2;
  for (const [a, b] of [['architecture', 'functional'], ['functional', 'detail'], ['detail', 'development']]) {
    const ax = positions[a][0] + CW; const bx = positions[b][0];
    body += '<path d="M ' + (ax + 2) + ' ' + arrowY + ' H ' + (bx - 3) + '" fill="none" stroke="#2457e6" stroke-width="2.2" marker-end="url(#' + prefix + '-arrow-accent)"/>';
  }
  // dashed jumps
  body += '<path d="M ' + (316 + CW / 2) + ' 348 V 443" fill="none" stroke="#64748b" stroke-width="1.8" stroke-dasharray="5 5" marker-end="url(#' + prefix + '-arrow)"/>';
  body += '<text x="' + (316 + CW / 2 + 10) + '" y="389" font-size="10.5" font-weight="700" fill="#44597d" stroke="#f4f8ff" stroke-width="4" paint-order="stroke" stroke-linejoin="round">' + esc(t('solutionDocs.diagrams.documentMap.relationConfig')) + '</text>';
  body += '<path d="M ' + (592 + CW / 2) + ' 348 V 443" fill="none" stroke="#64748b" stroke-width="1.8" stroke-dasharray="5 5" marker-end="url(#' + prefix + '-arrow)"/>';
  body += '<text x="' + (592 + CW / 2 + 10) + '" y="389" font-size="10.5" font-weight="700" fill="#44597d" stroke="#f4f8ff" stroke-width="4" paint-order="stroke" stroke-linejoin="round">' + esc(t('solutionDocs.diagrams.documentMap.relationUser')) + '</text>';
  // cards
  for (const v of input.volumes) {
    const pos = positions[v.key]; if (!pos) continue;
    const [x, y] = pos; const color = v.accent === 'blue' ? '#2457e6' : v.accent === 'violet' ? '#6a3de0' : v.accent === 'teal' ? '#0b7a74' : v.accent === 'amber' ? '#b45309' : v.accent === 'cyan' ? '#0b6a86' : '#b01c5c';
    const soft = GRADE_SOFT[v.grade] || '#eef3fb'; const gcol = GRADE_COLORS[v.grade] || '#53627b';
    const tooltip = t('solutionDocs.diagrams.documentMap.cardTooltip', { title: v.title, fileKey: v.fileKey, score: v.score, grade: v.gradeLabel, sections: v.stats.sections, tables: v.stats.tables, figures: v.stats.figures, cross: v.crossCount });
    body += '<g class="docmap-node" data-key="' + esc(v.key) + '" data-score="' + v.score + '"><title>' + esc(tooltip) + '</title>';
    body += '<rect x="' + x + '" y="' + y + '" width="' + CW + '" height="' + CH + '" rx="15" fill="#ffffff" stroke="#d5e0ee" stroke-width="1.4"/>';
    body += '<rect x="' + x + '" y="' + y + '" width="' + CW + '" height="5" rx="2.5" fill="' + color + '"/>';
    body += '<rect x="' + (x + 16) + '" y="' + (y + 18) + '" width="30" height="22" rx="7" fill="' + color + '"/>';
    body += '<text x="' + (x + 31) + '" y="' + (y + 33) + '" text-anchor="middle" font-size="11" font-weight="800" fill="#ffffff" font-family="' + MONO + '">' + esc(String(v.index).padStart(2, '0')) + '</text>';
    body += '<text x="' + (x + 54) + '" y="' + (y + 34) + '" font-size="15" font-weight="800" fill="#0d1a2e">' + esc(clipSvgText(v.title, 14)) + '</text>';
    body += '<text x="' + (x + 18) + '" y="' + (y + 56) + '" font-size="9.5" fill="#7b8da6" font-family="' + MONO + '">' + esc(clipSvgText(v.fileKey, 34)) + '</text>';
    const gradeW = unitsOfText(v.gradeLabel) * 10 + 18;
    body += '<rect x="' + (x + CW - 16 - gradeW) + '" y="' + (y + 62) + '" width="' + gradeW + '" height="20" rx="10" fill="' + soft + '"/>';
    body += '<text x="' + (x + CW - 16 - gradeW / 2) + '" y="' + (y + 76) + '" text-anchor="middle" font-size="10" font-weight="800" fill="' + gcol + '">' + esc(v.gradeLabel) + '</text>';
    body += '<text x="' + (x + 18) + '" y="' + (y + 76) + '" font-size="10.5" fill="#5d6e86">' + esc(t('solutionDocs.diagrams.documentMap.cardScore', { score: v.score })) + '</text>';
    // progress
    const barW = CW - 36; const fillW = Math.max(2, Math.round(barW * Math.max(0, Math.min(100, v.score)) / 100));
    body += '<rect x="' + (x + 18) + '" y="' + (y + 90) + '" width="' + barW + '" height="7" rx="3.5" fill="#e8eef7"/>';
    body += '<rect x="' + (x + 18) + '" y="' + (y + 90) + '" width="' + fillW + '" height="7" rx="3.5" fill="' + color + '"/>';
    body += '<text x="' + (x + 18) + '" y="' + (y + 118) + '" font-size="10.5" fill="#44597d">' + esc(t('solutionDocs.diagrams.documentMap.cardStats', { sections: v.stats.sections, tables: v.stats.tables, figures: v.stats.figures })) + '</text>';
    body += '<text x="' + (x + 18) + '" y="' + (y + 136) + '" font-size="10" fill="#8494aa">' + esc(t('solutionDocs.diagrams.documentMap.cardCross', { count: v.crossCount })) + '</text>';
    body += '</g>';
  }
  // legend + footer
  body += '<path d="M 50 630 H 92" fill="none" stroke="#2457e6" stroke-width="2.2" marker-end="url(#' + prefix + '-arrow-accent)"/>';
  body += '<text x="102" y="634" font-size="11" fill="#44597d">' + esc(t('solutionDocs.diagrams.documentMap.mainLegend')) + '</text>';
  body += '<path d="M 290 630 H 332" fill="none" stroke="#64748b" stroke-width="1.8" stroke-dasharray="5 5" marker-end="url(#' + prefix + '-arrow)"/>';
  body += '<text x="342" y="634" font-size="11" fill="#44597d">' + esc(t('solutionDocs.diagrams.documentMap.jumpLegend')) + '</text>';
  body += '<text x="1120" y="634" text-anchor="end" font-size="10.5" fill="#8494aa">' + esc(t('solutionDocs.diagrams.documentMap.footnote')) + '</text>';
  const svg = svgOpen(W, H, prefix, 'doc-svg--docmap', title, subtitle, aria) + svgTitle(W, title, subtitle) + body + '</svg>';
  return { key: 'documentMap', svg, width: W, height: H, truncated: false, shown: { volumes: input.volumes.length }, total: { volumes: input.volumes.length }, limit: null };
}

/* ------------------------------ 2. 架构上下文 ------------------------------ */

function pickContextSystems(systems, limit) {
  const byKind = new Map(KIND_ORDER.map((k) => [k, []]));
  for (const s of systems) if (byKind.has(s.kind)) byKind.get(s.kind).push(s);
  const picked = new Set(); let remaining = limit; let progress = true;
  const cursors = new Map(KIND_ORDER.map((k) => [k, 0]));
  while (remaining > 0 && progress) {
    progress = false;
    for (const kind of KIND_ORDER) {
      if (remaining <= 0) break;
      const arr = byKind.get(kind); const idx = cursors.get(kind);
      if (idx < arr.length) { picked.add(arr[idx].id); cursors.set(kind, idx + 1); remaining--; progress = true; }
    }
  }
  return systems.filter((s) => picked.has(s.id));
}

function flowEndpoints(flow, pos, cardW, cardH) {
  const a = pos.get(flow.from); const b = pos.get(flow.to); if (!a || !b) return null;
  const sameCol = a.x === b.x;
  if (sameCol) {
    // 同列：从右侧绕出回到左侧
    const x1 = a.x + cardW; const y1 = a.y + cardH / 2; const x2 = b.x; const y2 = b.y + cardH / 2;
    const out = 34; const dx = Math.abs(y2 - y1) < 8 ? 26 : 30;
    return { d: 'M ' + x1 + ' ' + y1 + ' C ' + (x1 + out + dx) + ' ' + y1 + ', ' + (x2 - out - dx) + ' ' + y2 + ', ' + x2 + ' ' + y2, mx: (x1 + x2) / 2 + out, my: (y1 + y2) / 2 - 3 };
  }
  const rightward = b.x > a.x;
  const x1 = rightward ? a.x + cardW : a.x; const y1 = a.y + cardH / 2;
  const x2 = rightward ? b.x : b.x + cardW; const y2 = b.y + cardH / 2;
  const span = Math.max(30, Math.abs(x2 - x1) * 0.42);
  const c1 = rightward ? x1 + span : x1 - span; const c2 = rightward ? x2 - span : x2 + span;
  return { d: 'M ' + x1 + ' ' + y1 + ' C ' + c1 + ' ' + y1 + ', ' + c2 + ' ' + y2 + ', ' + x2 + ' ' + y2, mx: (x1 + x2) / 2, my: (y1 + y2) / 2 - 5 };
}

export function renderArchitectureContextSvg(model, t) {
  const prefix = 'ctx'; const W = 1160;
  const title = t('solutionDocs.diagrams.context.title');
  const all = model.architecture?.context?.systems || [];
  const allFlows = model.architecture?.context?.flows || [];
  if (!all.length) {
    return { ...placeholderSvg(t, { prefix, titleKey: 'solutionDocs.diagrams.context.title', subtitleKey: 'solutionDocs.diagrams.context.subtitle', emptyKey: 'solutionDocs.diagrams.context.empty', ariaKey: 'solutionDocs.diagrams.context.aria' }), key: 'architectureContext', truncated: false, shown: { systems: 0, flows: 0 }, total: { systems: 0, flows: allFlows.length }, limit: { systems: DIAGRAM_LIMITS.contextSystems, flows: DIAGRAM_LIMITS.contextFlows } };
  }
  const shownSystems = pickContextSystems(all, DIAGRAM_LIMITS.contextSystems);
  const shownSet = new Set(shownSystems.map((s) => s.id));
  const resolvedFlows = allFlows.filter((f) => shownSet.has(f.from) && shownSet.has(f.to));
  const shownFlows = resolvedFlows.slice(0, DIAGRAM_LIMITS.contextFlows);
  const kinds = KIND_ORDER.filter((k) => shownSystems.some((s) => s.kind === k));
  const LEFT = 40; const GAP = 28; const colW = (1080 - (kinds.length - 1) * GAP) / kinds.length;
  const CARD_H = 62; const CARD_GAP = 14; const HEAD_Y = 104; const HEAD_H = 34; const TOP = HEAD_Y + HEAD_H + 16;
  const cols = new Map(kinds.map((k) => [k, shownSystems.filter((s) => s.kind === k)]));
  const maxRows = Math.max(...[...cols.values()].map((a) => a.length), 1);
  const cardsBottom = TOP + maxRows * (CARD_H + CARD_GAP) - CARD_GAP;
  const LANE_GAP = 26; const laneTop = cardsBottom + 30;
  const H = shownFlows.length ? laneTop + (shownFlows.length - 1) * LANE_GAP + 66 : cardsBottom + 66;
  const colLeft = (ci) => LEFT + ci * (colW + GAP);
  const colRight = (ci) => colLeft(ci) + colW;
  const pos = new Map();
  kinds.forEach((kind, ci) => { cols.get(kind).forEach((s, ri) => pos.set(s.id, { x: colLeft(ci), y: TOP + ri * (CARD_H + CARD_GAP), col: ci })); });
  const subtitle = t('solutionDocs.diagrams.context.subtitle', { systems: all.length, flows: allFlows.length });
  const aria = t('solutionDocs.diagrams.context.aria', { shown: shownSystems.length, total: all.length, flows: shownFlows.length });
  let body = '';
  for (const kind of kinds) {
    const ci = kinds.indexOf(kind); const cx = colLeft(ci);
    body += '<rect x="' + cx + '" y="' + HEAD_Y + '" width="' + colW + '" height="' + HEAD_H + '" rx="10" fill="' + KIND_COLORS[kind] + '"/>';
    body += '<text x="' + (cx + 12) + '" y="' + (HEAD_Y + 22) + '" font-size="12.5" font-weight="800" fill="#ffffff">' + esc(t(KIND_LABEL_KEYS[kind])) + '</text>';
    body += '<text x="' + (cx + colW - 10) + '" y="' + (HEAD_Y + 22) + '" text-anchor="end" font-size="10.5" font-weight="700" fill="#ffffff" opacity="0.9">' + esc(String(cols.get(kind).length)) + '</text>';
  }
  for (const s of shownSystems) {
    const p = pos.get(s.id); const color = KIND_COLORS[s.kind];
    const tooltip = [s.name, s.id, t(KIND_LABEL_KEYS[s.kind]), s.technology, s.owner, s.responsibility].filter(Boolean).join(' · ');
    body += '<g class="ctx-node" data-id="' + esc(s.id) + '" data-kind="' + esc(s.kind) + '"><title>' + esc(tooltip) + '</title>';
    body += '<rect x="' + p.x + '" y="' + p.y + '" width="' + colW + '" height="' + CARD_H + '" rx="11" fill="#ffffff" stroke="' + KIND_SOFT[s.kind] + '" stroke-width="2"/>';
    body += '<rect x="' + p.x + '" y="' + p.y + '" width="5" height="' + CARD_H + '" rx="2.5" fill="' + color + '"/>';
    body += '<text x="' + (p.x + 14) + '" y="' + (p.y + 23) + '" font-size="13" font-weight="750" fill="#0d1a2e">' + esc(clipSvgText(s.name, (colW - 26) / 13)) + '</text>';
    const metaLine = [s.id, s.technology].filter(Boolean).join(' · ');
    body += '<text x="' + (p.x + 14) + '" y="' + (p.y + 41) + '" font-size="9.6" fill="#5d6e86">' + esc(clipSvgText(metaLine, (colW - 26) / 9.6)) + '</text>';
    if (s.owner) body += '<text x="' + (p.x + 14) + '" y="' + (p.y + 55) + '" font-size="9" fill="#8494aa">' + esc(clipSvgText(s.owner, (colW - 26) / 9)) + '</text>';
    body += '</g>';
  }
  shownFlows.forEach((f, idx) => {
    const a = pos.get(f.from); const b = pos.get(f.to); if (!a || !b) return;
    const laneY = laneTop + idx * LANE_GAP;
    let exitX; let srcX; let enterX; let tgtX;
    if (b.col > a.col) { exitX = colRight(a.col) + 7; srcX = colRight(a.col); enterX = colLeft(b.col) - 7; tgtX = colLeft(b.col); }
    else if (b.col < a.col) { exitX = colLeft(a.col) - 7; srcX = colLeft(a.col); enterX = colRight(b.col) + 7; tgtX = colRight(b.col); }
    else { exitX = colRight(a.col) + 7; srcX = colRight(a.col); enterX = colRight(b.col) + 18; tgtX = colRight(b.col); }
    const sy = a.y + CARD_H * 0.62; const ty = b.y + CARD_H * 0.5;
    const d = 'M ' + srcX + ' ' + sy + ' H ' + exitX + ' V ' + laneY + ' H ' + enterX + ' V ' + ty + ' H ' + tgtX;
    const two = f.direction === 'twoWay';
    const titleText = f.from + ' → ' + f.to + ' · ' + f.label + (f.protocol ? ' · ' + f.protocol : '') + (two ? ' · ' + t('solutionDocs.diagrams.context.twoWay') : '');
    body += '<g class="ctx-flow" data-from="' + esc(f.from) + '" data-to="' + esc(f.to) + '"><title>' + esc(titleText) + '</title>';
    body += '<path d="' + d + '" fill="none" stroke="#64748b" stroke-width="1.6" stroke-linejoin="round" opacity="0.85"' + (two ? ' marker-start="url(#' + prefix + '-arrow)"' : '') + ' marker-end="url(#' + prefix + '-arrow)"/>';
    body += '<circle cx="' + srcX + '" cy="' + sy + '" r="2.8" fill="#64748b"/>';
    const label = clipSvgText(f.label, 16);
    const lw = unitsOfText(label) * 9.4 + 18; const lh = 19;
    let cx = (exitX + enterX) / 2;
    if (b.col === a.col) cx = exitX + 16 + lw / 2;
    cx = Math.max(lw / 2 + 46, Math.min(1114 - lw / 2, cx));
    body += '<rect x="' + (cx - lw / 2).toFixed(1) + '" y="' + (laneY - lh / 2) + '" width="' + lw.toFixed(1) + '" height="' + lh + '" rx="9.5" fill="#ffffff" stroke="#d7e1ef" stroke-width="1"/>';
    body += '<text x="' + cx.toFixed(1) + '" y="' + (laneY + 3.4) + '" text-anchor="middle" font-size="9.4" font-weight="650" fill="#33465e">' + esc(label) + '</text>';
    body += '</g>';
  });
  const truncated = shownSystems.length < all.length || shownFlows.length < allFlows.length;
  const footer = truncated
    ? t('solutionDocs.diagrams.context.footerTruncated', { shown: shownSystems.length, total: all.length, shownFlows: shownFlows.length, totalFlows: allFlows.length })
    : t('solutionDocs.diagrams.context.footer', { systems: all.length, flows: allFlows.length });
  body += '<text x="40" y="' + (H - 22) + '" font-size="10.5" fill="#7b8da6">' + esc(clipSvgText(footer, 78)) + '</text>';
  body += '<text x="1120" y="' + (H - 22) + '" text-anchor="end" font-size="10" fill="#9aa9bd">' + esc(t('solutionDocs.diagrams.context.flowArrowNote')) + '</text>';
  const svg = svgOpen(W, H, prefix, 'doc-svg--context', title, subtitle, aria) + svgTitle(W, title, subtitle) + body + '</svg>';
  return { key: 'architectureContext', svg, width: W, height: H, truncated, shown: { systems: shownSystems.length, flows: shownFlows.length }, total: { systems: all.length, flows: allFlows.length }, limit: { systems: DIAGRAM_LIMITS.contextSystems, flows: DIAGRAM_LIMITS.contextFlows } };
}

/* ------------------------------ 3. 架构分层 ------------------------------ */

export function renderArchitectureLayersSvg(model, t) {
  const prefix = 'lay'; const W = 1160;
  const title = t('solutionDocs.diagrams.layers.title');
  const allLayers = model.architecture?.layers || [];
  if (!allLayers.length || allLayers.every((l) => l.components.length === 0)) {
    return { ...placeholderSvg(t, { prefix, titleKey: 'solutionDocs.diagrams.layers.title', subtitleKey: 'solutionDocs.diagrams.layers.subtitle', emptyKey: 'solutionDocs.diagrams.layers.empty', ariaKey: 'solutionDocs.diagrams.layers.aria' }), key: 'architectureLayers', truncated: false, shown: { layers: 0, components: 0 }, total: { layers: allLayers.length, components: allLayers.reduce((n, l) => n + l.components.length, 0) }, limit: { layers: DIAGRAM_LIMITS.layerBands, components: DIAGRAM_LIMITS.layerComponentsTotal } };
  }
  const totalComponents = allLayers.reduce((n, l) => n + l.components.length, 0);
  const shownLayers = allLayers.slice(0, DIAGRAM_LIMITS.layerBands).map((l) => ({ layer: l, comps: l.components.slice(0, Math.min(DIAGRAM_LIMITS.layerComponentsPerBand, DIAGRAM_LIMITS.layerComponentsTotal)) }));
  let budget = DIAGRAM_LIMITS.layerComponentsTotal;
  for (const item of shownLayers) { const take = item.comps.slice(0, Math.max(0, budget)); item.comps = take; budget -= take.length; }
  const shownCompCount = shownLayers.reduce((n, x) => n + x.comps.length, 0);
  const subtitle = t('solutionDocs.diagrams.layers.subtitle', { layers: allLayers.length, components: totalComponents });
  const aria = t('solutionDocs.diagrams.layers.aria', { shownLayers: shownLayers.length, totalLayers: allLayers.length, shownComponents: shownCompCount, totalComponents });
  const TOP = 100; const BAND_X = 40; const BAND_W = 1080; const PAD = 16; const GRID_COLS = 4; const CARD_GAP = 12; const CARD_H = 50; const CARD_W = (BAND_W - PAD * 2 - (GRID_COLS - 1) * CARD_GAP) / GRID_COLS;
  let y = TOP; let body = '';
  shownLayers.forEach((item, li) => {
    const l = item.layer; const accent = LAYER_PALETTE[li % LAYER_PALETTE.length];
    const rows = Math.ceil(Math.max(item.comps.length, 1) / GRID_COLS);
    const bandH = 54 + rows * (CARD_H + 10) + 8;
    body += '<g class="lay-band" data-id="' + esc(l.id) + '">';
    body += '<rect x="' + BAND_X + '" y="' + y + '" width="' + BAND_W + '" height="' + bandH + '" rx="15" fill="#ffffff" stroke="#d8e2ef" stroke-width="1.4"/>';
    body += '<rect x="' + BAND_X + '" y="' + y + '" width="6" height="' + bandH + '" rx="3" fill="' + accent + '"/>';
    body += '<rect x="' + (BAND_X + PAD) + '" y="' + (y + 13) + '" width="28" height="24" rx="7" fill="' + accent + '"/>';
    body += '<text x="' + (BAND_X + PAD + 14) + '" y="' + (y + 29) + '" text-anchor="middle" font-size="11" font-weight="800" fill="#ffffff" font-family="' + MONO + '">L' + (li + 1) + '</text>';
    body += '<text x="' + (BAND_X + PAD + 38) + '" y="' + (y + 25) + '" font-size="14.5" font-weight="800" fill="#0d1a2e">' + esc(clipSvgText(l.name, 28)) + '</text>';
    const descLine = [l.id, l.description].filter(Boolean).join(' · ');
    body += '<text x="' + (BAND_X + PAD + 38) + '" y="' + (y + 42) + '" font-size="10" fill="#5d6e86">' + esc(clipSvgText(descLine, 60)) + '</text>';
    const stats = t('solutionDocs.diagrams.layers.bandStats', { shown: item.comps.length, total: l.components.length, flows: l.flows.length });
    body += '<text x="' + (BAND_X + BAND_W - PAD) + '" y="' + (y + 28) + '" text-anchor="end" font-size="10.5" font-weight="700" fill="' + accent + '">' + esc(stats) + '</text>';
    if (l.flows.length) {
      const flowText = l.flows.slice(0, 2).map((f) => f.from + ' → ' + f.to + (f.label ? '（' + f.label + '）' : '')).join('；') + (l.flows.length > 2 ? ' …' : '');
      body += '<text x="' + (BAND_X + BAND_W - PAD) + '" y="' + (y + 43) + '" text-anchor="end" font-size="9.5" fill="#7b8da6"><title>' + esc(l.flows.map((f) => f.from + ' → ' + f.to + (f.label ? ' · ' + f.label : '')).join('\n')) + '</title>' + esc(clipSvgText(t('solutionDocs.diagrams.layers.flowsPrefix') + ' ' + flowText, 50)) + '</text>';
    }
    if (!item.comps.length) {
      body += '<text x="' + (BAND_X + PAD + 4) + '" y="' + (y + 74) + '" font-size="11" fill="#8494aa">' + esc(t('solutionDocs.diagrams.layers.noComponents')) + '</text>';
    }
    item.comps.forEach((c, ci) => {
      const col = ci % GRID_COLS; const row = Math.floor(ci / GRID_COLS);
      const cx = BAND_X + PAD + col * (CARD_W + CARD_GAP); const cy = y + 54 + row * (CARD_H + 10);
      const tooltip = [c.name, c.id, c.technology, c.module, c.responsibility].filter(Boolean).join(' · ');
      body += '<g class="lay-node" data-id="' + esc(c.id) + '" data-layer="' + esc(l.id) + '"><title>' + esc(tooltip) + '</title>';
      body += '<rect x="' + cx + '" y="' + cy + '" width="' + CARD_W + '" height="' + CARD_H + '" rx="10" fill="#fbfdff" stroke="#dfe7f2" stroke-width="1.2"/>';
      body += '<rect x="' + cx + '" y="' + cy + '" width="4" height="' + CARD_H + '" rx="2" fill="' + accent + '" opacity="0.8"/>';
      body += '<text x="' + (cx + 13) + '" y="' + (cy + 21) + '" font-size="12.2" font-weight="750" fill="#0d1a2e">' + esc(clipSvgText(c.name, (CARD_W - 22) / 12.2)) + '</text>';
      const meta = [c.id, c.technology || c.module].filter(Boolean).join(' · ');
      body += '<text x="' + (cx + 13) + '" y="' + (cy + 38) + '" font-size="9.3" fill="#5d6e86">' + esc(clipSvgText(meta, (CARD_W - 22) / 9.3)) + '</text>';
      body += '</g>';
    });
    body += '</g>';
    y += bandH + 16;
  });
  const H = y + 34;
  const truncated = shownLayers.length < allLayers.length || shownCompCount < totalComponents;
  const footer = truncated
    ? t('solutionDocs.diagrams.layers.footerTruncated', { shownLayers: shownLayers.length, totalLayers: allLayers.length, shownComponents: shownCompCount, totalComponents })
    : t('solutionDocs.diagrams.layers.footer', { layers: allLayers.length, components: totalComponents });
  body += '<text x="40" y="' + (H - 18) + '" font-size="10.5" fill="#7b8da6">' + esc(clipSvgText(footer, 100)) + '</text>';
  const svg = svgOpen(W, H, prefix, 'doc-svg--layers', title, subtitle, aria) + svgTitle(W, title, subtitle) + body + '</svg>';
  return { key: 'architectureLayers', svg, width: W, height: H, truncated, shown: { layers: shownLayers.length, components: shownCompCount }, total: { layers: allLayers.length, components: totalComponents }, limit: { layers: DIAGRAM_LIMITS.layerBands, componentsPerBand: DIAGRAM_LIMITS.layerComponentsPerBand, componentsTotal: DIAGRAM_LIMITS.layerComponentsTotal } };
}

/* ------------------------------ 4. 功能流程 ------------------------------ */

export function renderFunctionalProcessSvg(model, t) {
  const prefix = 'proc'; const W = 1160;
  const title = t('solutionDocs.diagrams.process.title');
  const all = model.processes || [];
  if (!all.length) {
    return { ...placeholderSvg(t, { prefix, titleKey: 'solutionDocs.diagrams.process.title', subtitleKey: 'solutionDocs.diagrams.process.subtitle', emptyKey: 'solutionDocs.diagrams.process.empty', ariaKey: 'solutionDocs.diagrams.process.aria' }), key: 'functionalProcess', truncated: false, shown: { processes: 0, steps: 0 }, total: { processes: 0, steps: 0 }, limit: { processes: DIAGRAM_LIMITS.processBands, stepsPerProcess: DIAGRAM_LIMITS.processStepsPerBand } };
  }
  const totalSteps = all.reduce((n, p) => n + p.steps.length, 0);
  const shown = all.slice(0, DIAGRAM_LIMITS.processBands).map((p) => ({ process: p, steps: p.steps.slice(0, DIAGRAM_LIMITS.processStepsPerBand) }));
  const shownSteps = shown.reduce((n, x) => n + x.steps.length, 0);
  const subtitle = t('solutionDocs.diagrams.process.subtitle', { processes: all.length, steps: totalSteps });
  const aria = t('solutionDocs.diagrams.process.aria', { shownProcesses: shown.length, shownSteps, totalProcesses: all.length });
  const COLS = 5; const PAD = 18; const BOX_W = (1080 - PAD * 2 - (COLS - 1) * 14) / COLS; const BOX_H = 64; const ROW_GAP = 24;
  let y = 100; let body = '';
  shown.forEach((item, pi) => {
    const p = item.process; const accent = LAYER_PALETTE[pi % LAYER_PALETTE.length];
    const rows = Math.max(1, Math.ceil(item.steps.length / COLS));
    const bandH = 52 + rows * (BOX_H + ROW_GAP) + 4;
    body += '<g class="proc-band" data-id="' + esc(p.id) + '">';
    body += '<rect x="40" y="' + y + '" width="1080" height="' + bandH + '" rx="15" fill="#ffffff" stroke="#d8e2ef" stroke-width="1.4"/>';
    body += '<path d="M 40 ' + (y + 16) + ' Q 40 ' + y + ' 56 ' + y + ' H 1104 Q 1120 ' + y + ' 1120 ' + (y + 16) + ' V ' + (y + 46) + ' H 40 Z" fill="' + accent + '" opacity="0.09"/>';
    body += '<rect x="56" y="' + (y + 11) + '" width="30" height="24" rx="7" fill="' + accent + '"/>';
    body += '<text x="71" y="' + (y + 27) + '" text-anchor="middle" font-size="11" font-weight="800" fill="#ffffff" font-family="' + MONO + '">P' + (pi + 1) + '</text>';
    body += '<text x="96" y="' + (y + 28) + '" font-size="14.5" font-weight="800" fill="#0d1a2e">' + esc(clipSvgText(p.name, 26)) + '</text>';
    body += '<text x="' + (96 + Math.min(26, unitsOfText(p.name)) * 14.5 + 12) + '" y="' + (y + 28) + '" font-size="9.8" fill="#7b8da6" font-family="' + MONO + '">' + esc(clipSvgText(p.id, 20)) + '</text>';
    const meta = [t('solutionDocs.diagrams.process.bandOwner', { owner: p.owner || t('solutionDocs.common.notProvided') }), t('solutionDocs.diagrams.process.bandSteps', { shown: item.steps.length, total: p.steps.length })];
    if (p.systems.length) meta.push(p.systems.slice(0, 3).join('、'));
    body += '<text x="1104" y="' + (y + 28) + '" text-anchor="end" font-size="10" font-weight="650" fill="#44597d">' + esc(clipSvgText(meta.join(' · '), 62)) + '</text>';
    if (!item.steps.length) {
      body += '<text x="' + (40 + PAD + 4) + '" y="' + (y + 82) + '" font-size="11.5" fill="#8494aa">' + esc(t('solutionDocs.diagrams.process.noSteps')) + '</text>';
    }
    // connectors
    item.steps.forEach((s, si) => {
      if (si === 0) return;
      const prevCol = (si - 1) % COLS; const prevRow = Math.floor((si - 1) / COLS);
      const curCol = si % COLS; const curRow = Math.floor(si / COLS);
      const px = 40 + PAD + prevCol * (BOX_W + 14); const py = y + 52 + prevRow * (BOX_H + ROW_GAP);
      if (curRow === prevRow) {
        body += '<path d="M ' + (px + BOX_W + 1) + ' ' + (py + BOX_H / 2) + ' H ' + (px + BOX_W + 12) + '" fill="none" stroke="#8fa3c0" stroke-width="1.8" marker-end="url(#' + prefix + '-arrow)"/>';
      } else {
        const tx = 40 + PAD + curCol * (BOX_W + 14) + BOX_W / 2;
        const startX = px + BOX_W / 2; const midY = py + BOX_H + ROW_GAP / 2;
        body += '<path d="M ' + startX + ' ' + (py + BOX_H + 1) + ' V ' + midY + ' H ' + tx + ' V ' + (py + BOX_H + ROW_GAP - 2) + '" fill="none" stroke="#8fa3c0" stroke-width="1.8" stroke-linejoin="round" marker-end="url(#' + prefix + '-arrow)"/>';
      }
    });
    item.steps.forEach((s, si) => {
      const col = si % COLS; const row = Math.floor(si / COLS);
      const bx = 40 + PAD + col * (BOX_W + 14); const by = y + 52 + row * (BOX_H + ROW_GAP);
      const tooltip = [String(si + 1), s.step, s.actor, s.system, s.description].filter(Boolean).join(' · ');
      body += '<g class="proc-node" data-id="' + esc(p.id + ':' + (s.id || (si + 1))) + '" data-step="' + (si + 1) + '"><title>' + esc(tooltip) + '</title>';
      body += '<rect x="' + bx + '" y="' + by + '" width="' + BOX_W + '" height="' + BOX_H + '" rx="10" fill="#fdfefe" stroke="#dbe4f0" stroke-width="1.3"/>';
      body += '<rect x="' + bx + '" y="' + by + '" width="4" height="' + BOX_H + '" rx="2" fill="' + accent + '" opacity="0.85"/>';
      body += '<circle cx="' + (bx + 20) + '" cy="' + (by + 17) + '" r="9" fill="' + accent + '" opacity="0.14"/>';
      body += '<text x="' + (bx + 20) + '" y="' + (by + 20.5) + '" text-anchor="middle" font-size="9.5" font-weight="800" fill="' + accent + '" font-family="' + MONO + '">' + (si + 1) + '</text>';
      const lines = wrapSvgText(s.step, (BOX_W - 48) / 11.2, 2);
      lines.forEach((line, li) => { body += '<text x="' + (bx + 35) + '" y="' + (by + 20 + li * 14) + '" font-size="11.2" font-weight="700" fill="#0d1a2e">' + esc(line) + '</text>'; });
      const metaLine = [s.actor, s.system].filter(Boolean).join(' · ') || t('solutionDocs.diagrams.process.stepMetaEmpty');
      body += '<text x="' + (bx + 12) + '" y="' + (by + 55) + '" font-size="8.8" fill="#7b8da6">' + esc(clipSvgText(metaLine, (BOX_W - 20) / 8.8)) + '</text>';
      body += '</g>';
    });
    body += '</g>';
    y += bandH + 16;
  });
  const H = y + 30;
  const truncated = shown.length < all.length || shown.some((x) => x.process.steps.length > x.steps.length) || all.some((p) => p.steps.length > DIAGRAM_LIMITS.processStepsPerBand);
  const footer = truncated
    ? t('solutionDocs.diagrams.process.footerTruncated', { shownProcesses: shown.length, totalProcesses: all.length, shownSteps, totalSteps })
    : t('solutionDocs.diagrams.process.footer', { processes: all.length, steps: totalSteps });
  body += '<text x="40" y="' + (H - 14) + '" font-size="10.5" fill="#7b8da6">' + esc(clipSvgText(footer, 100)) + '</text>';
  const svg = svgOpen(W, H, prefix, 'doc-svg--process', title, subtitle, aria) + svgTitle(W, title, subtitle) + body + '</svg>';
  return { key: 'functionalProcess', svg, width: W, height: H, truncated, shown: { processes: shown.length, steps: shownSteps }, total: { processes: all.length, steps: totalSteps }, limit: { processes: DIAGRAM_LIMITS.processBands, stepsPerProcess: DIAGRAM_LIMITS.processStepsPerBand } };
}

/* ------------------------------ 5. 开发依赖 ------------------------------ */

function pickDevNodes(objects, limit) {
  const names = new Set(objects.map((o) => o.name));
  const outDeg = new Map(objects.map((o) => [o.name, 0])); const inDeg = new Map(objects.map((o) => [o.name, 0]));
  for (const o of objects) for (const d of o.dependencies) if (names.has(d)) { outDeg.set(o.name, outDeg.get(o.name) + 1); inDeg.set(d, inDeg.get(d) + 1); }
  const indexed = objects.map((o, i) => ({ o, i, score: outDeg.get(o.name) + inDeg.get(o.name) }));
  const chosen = new Set(indexed.slice().sort((a, b) => b.score - a.score || a.i - b.i).slice(0, limit).map((x) => x.o.name));
  return { chosen, outDeg, inDeg };
}

function moduleColor(module, indexMap) {
  if (!module) return '#64748b';
  if (!indexMap.has(module)) indexMap.set(module, indexMap.size);
  return DEV_PALETTE[indexMap.get(module) % DEV_PALETTE.length];
}

function rectEdgePoint(from, to, hw, hh) {
  const dx = to.x - from.x; const dy = to.y - from.y;
  if (dx === 0 && dy === 0) return { x: from.x, y: from.y };
  const sx = dx === 0 ? Infinity : hw / Math.abs(dx); const sy = dy === 0 ? Infinity : hh / Math.abs(dy);
  const t = Math.min(sx, sy);
  return { x: from.x + dx * t, y: from.y + dy * t };
}

export function renderDevelopmentDependenciesSvg(model, t) {
  const prefix = 'dev'; const W = 1160;
  const title = t('solutionDocs.diagrams.dependencies.title');
  const objects = model.development?.objects || [];
  if (!objects.length) {
    return { ...placeholderSvg(t, { prefix, titleKey: 'solutionDocs.diagrams.dependencies.title', subtitleKey: 'solutionDocs.diagrams.dependencies.subtitle', emptyKey: 'solutionDocs.diagrams.dependencies.empty', ariaKey: 'solutionDocs.diagrams.dependencies.aria' }), key: 'developmentDependencies', truncated: false, shown: { nodes: 0, edges: 0 }, total: { nodes: 0, edges: 0 }, limit: { nodes: DIAGRAM_LIMITS.devNodes, edges: DIAGRAM_LIMITS.devEdges } };
  }
  const names = new Set(objects.map((o) => o.name));
  const allEdges = [];
  for (const o of objects) for (const d of o.dependencies) if (names.has(d)) allEdges.push({ from: o.name, to: d });
  const { chosen, outDeg, inDeg } = pickDevNodes(objects, DIAGRAM_LIMITS.devNodes);
  const shownObjects = objects.filter((o) => chosen.has(o.name)).slice().sort((a, b) => String(a.module || '~').localeCompare(String(b.module || '~')) || objects.indexOf(a) - objects.indexOf(b));
  const shownEdges = allEdges.filter((e) => chosen.has(e.from) && chosen.has(e.to)).slice(0, DIAGRAM_LIMITS.devEdges);
  const subtitle = t('solutionDocs.diagrams.dependencies.subtitle', { nodes: objects.length, edges: allEdges.length });
  const shownEdgeCount = shownEdges.length;
  const aria = t('solutionDocs.diagrams.dependencies.aria', { shown: shownObjects.length, total: objects.length, edges: shownEdgeCount });
  const COLS = 4; const LEFT = 40; const GAP_X = 24; const CARD_W = (1080 - (COLS - 1) * GAP_X) / COLS; const CARD_H = 50; const GAP_Y = 22; const TOP = 102;
  const rows = Math.max(1, Math.ceil(shownObjects.length / COLS));
  const pos = new Map();
  shownObjects.forEach((o, i) => { pos.set(o.name, { x: LEFT + (i % COLS) * (CARD_W + GAP_X), y: TOP + Math.floor(i / COLS) * (CARD_H + GAP_Y) }); });
  const H = TOP + rows * (CARD_H + GAP_Y) - GAP_Y + 62;
  const modColors = new Map();
  let body = '';
  // edges below nodes
  shownEdges.forEach((e) => {
    const a = pos.get(e.from); const b = pos.get(e.to); if (!a || !b) return;
    const ca = { x: a.x + CARD_W / 2, y: a.y + CARD_H / 2 }; const cb = { x: b.x + CARD_W / 2, y: b.y + CARD_H / 2 };
    const p1 = rectEdgePoint(ca, cb, CARD_W / 2 + 2, CARD_H / 2 + 2); const p2 = rectEdgePoint(cb, ca, CARD_W / 2 + 5, CARD_H / 2 + 5);
    const dx = cb.x - ca.x; const dy = cb.y - ca.y; const len = Math.hypot(dx, dy) || 1;
    const bend = Math.min(46, len * 0.12) * (e.from < e.to ? 1 : -1);
    const mx = (p1.x + p2.x) / 2 - (dy / len) * bend; const my = (p1.y + p2.y) / 2 + (dx / len) * bend;
    body += '<g class="dev-edge" data-from="' + esc(e.from) + '" data-to="' + esc(e.to) + '"><title>' + esc(e.from + ' → ' + e.to + ' · ' + t('solutionDocs.diagrams.dependencies.dependsOn')) + '</title>';
    body += '<path d="M ' + p1.x.toFixed(1) + ' ' + p1.y.toFixed(1) + ' Q ' + mx.toFixed(1) + ' ' + my.toFixed(1) + ' ' + p2.x.toFixed(1) + ' ' + p2.y.toFixed(1) + '" fill="none" stroke="#52627a" stroke-width="1.9" stroke-linecap="round" opacity="0.9" marker-end="url(#' + prefix + '-arrow)"/>';
    body += '</g>';
  });
  shownObjects.forEach((o) => {
    const p = pos.get(o.name); const color = moduleColor(o.module, modColors);
    const tooltip = [o.name, o.type, o.module, o.layer, o.owner, o.dependencies.length ? t('solutionDocs.diagrams.dependencies.dependsOn') + ' ' + o.dependencies.join('、') : null].filter(Boolean).join(' · ');
    body += '<g class="dev-node" data-name="' + esc(o.name) + '" data-module="' + esc(o.module || '') + '"><title>' + esc(tooltip) + '</title>';
    body += '<rect x="' + p.x + '" y="' + p.y + '" width="' + CARD_W + '" height="' + CARD_H + '" rx="11" fill="#ffffff" stroke="#d8e2ef" stroke-width="1.4"/>';
    body += '<rect x="' + p.x + '" y="' + p.y + '" width="5" height="' + CARD_H + '" rx="2.5" fill="' + color + '"/>';
    body += '<text x="' + (p.x + 14) + '" y="' + (p.y + 21) + '" font-size="11.8" font-weight="750" fill="#0d1a2e" font-family="' + MONO + '">' + esc(clipSvgText(o.name, (CARD_W - 78) / 11.8)) + '</text>';
    const meta = [o.type, o.module].filter(Boolean).join(' · ');
    body += '<text x="' + (p.x + 14) + '" y="' + (p.y + 39) + '" font-size="9.4" fill="#5d6e86">' + esc(clipSvgText(meta, (CARD_W - 78) / 9.4)) + '</text>';
    body += '<text x="' + (p.x + CARD_W - 10) + '" y="' + (p.y + 21) + '" text-anchor="end" font-size="9" font-weight="700" fill="#7b8da6">' + esc(t('solutionDocs.diagrams.dependencies.degree', { out: outDeg.get(o.name) || 0, in: inDeg.get(o.name) || 0 })) + '</text>';
    body += '</g>';
  });
  const truncated = shownObjects.length < objects.length || shownEdgeCount < allEdges.length;
  let footer;
  if (!allEdges.length) footer = t('solutionDocs.diagrams.dependencies.footerNoDeps', { objects: objects.length });
  else if (truncated) footer = t('solutionDocs.diagrams.dependencies.footerTruncated', { shownNodes: shownObjects.length, totalNodes: objects.length, shownEdges: shownEdgeCount, totalEdges: allEdges.length });
  else footer = t('solutionDocs.diagrams.dependencies.footer', { nodes: objects.length, edges: allEdges.length });
  body += '<text x="40" y="' + (H - 22) + '" font-size="10.5" fill="#7b8da6">' + esc(clipSvgText(footer, 70)) + '</text>';
  const legendText = t('solutionDocs.diagrams.dependencies.arrowLegend');
  const legendW = unitsOfText(legendText) * 10;
  body += '<path d="M ' + (1120 - legendW - 40) + ' ' + (H - 25) + ' H ' + (1120 - legendW - 10) + '" fill="none" stroke="#52627a" stroke-width="1.9" marker-end="url(#' + prefix + '-arrow)"/>';
  body += '<text x="1120" y="' + (H - 22) + '" text-anchor="end" font-size="10" fill="#7b8da6">' + esc(legendText) + '</text>';
  const svg = svgOpen(W, H, prefix, 'doc-svg--dependencies', title, subtitle, aria) + svgTitle(W, title, subtitle) + body + '</svg>';
  return { key: 'developmentDependencies', svg, width: W, height: H, truncated, shown: { nodes: shownObjects.length, edges: shownEdgeCount }, total: { nodes: objects.length, edges: allEdges.length }, limit: { nodes: DIAGRAM_LIMITS.devNodes, edges: DIAGRAM_LIMITS.devEdges } };
}

export function renderAllDiagrams(model, docMapInput, t) {
  return {
    documentMap: renderDocumentMapSvg(docMapInput, t),
    architectureContext: renderArchitectureContextSvg(model, t),
    architectureLayers: renderArchitectureLayersSvg(model, t),
    functionalProcess: renderFunctionalProcessSvg(model, t),
    developmentDependencies: renderDevelopmentDependenciesSvg(model, t),
  };
}

export const DIAGRAM_EXPORTS = Object.freeze({
  documentMap: { file: 'diagrams/document-map.svg', titleKey: 'solutionDocs.diagrams.documentMap.title' },
  architectureContext: { file: 'diagrams/architecture-context.svg', titleKey: 'solutionDocs.diagrams.context.title' },
  architectureLayers: { file: 'diagrams/architecture-layers.svg', titleKey: 'solutionDocs.diagrams.layers.title' },
  functionalProcess: { file: 'diagrams/functional-process.svg', titleKey: 'solutionDocs.diagrams.process.title' },
  developmentDependencies: { file: 'diagrams/development-dependencies.svg', titleKey: 'solutionDocs.diagrams.dependencies.title' },
});
