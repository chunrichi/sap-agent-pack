// doc-kit.mjs — solution-docs v0.8.0 文档引擎：离线自包含 HTML 与 Markdown 渲染（同一结构化 blocks 驱动）。
// 所有来自快照的文本在 HTML 文本/属性与 Markdown 表格/链接中统一转义；不使用脚本、外链字体、图片或样式。
import { DOC_CSS } from './doc-css.mjs';

export { DOC_CSS };
export const DOC_KIT_VERSION = '0.8.0';

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}
const esc = escapeHtml;

function clampPct(value) { const n = Number(value); return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : 0; }
function toneClass(tone) { return typeof tone === 'string' && /^[a-z]+$/.test(tone) ? ' badge--' + tone : ''; }
function badgeHtml(text, tone) { if (text === null || text === undefined || text === '') return ''; return '<span class="badge' + toneClass(tone) + '">' + esc(text) + '</span>'; }

/* ------------------------------ Markdown helpers ------------------------------ */

export function mdText(value) {
  return String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\|/g, '\\|').replace(/\[/g, '\\[').replace(/\]/g, '\\]').replace(/\r?\n/g, '<br>');
}
export function mdPlain(value) {
  return String(value ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}
export function mdLink(label, href) {
  const safeHref = String(href ?? '').replace(/[\s()<>]/g, (ch) => encodeURIComponent(ch));
  return '[' + mdText(label).replace(/\\([\[\]])/g, '$1') + '](' + safeHref + ')';
}
const BACKTICK = String.fromCharCode(96);
function mdCode(value) {
  const raw = String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
  let fence = BACKTICK;
  while (raw.includes(fence)) fence += BACKTICK;
  const pad = raw.startsWith(BACKTICK) || raw.endsWith(BACKTICK) ? ' ' : '';
  return fence + pad + raw + pad + fence;
}
function mdFence(code, lang = 'text') {
  const raw = String(code ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  let fence = '~~~';
  while (raw.includes(fence)) fence += '~';
  return fence + lang + '\n' + raw + '\n' + fence;
}

/* ------------------------------ HTML blocks ------------------------------ */

const CALLOUT_GLYPHS = Object.freeze({ info: 'i', warning: '!', risk: '×', success: '✓', note: '✎' });

function cellHtml(cell) {
  if (cell === null || cell === undefined) return '';
  if (typeof cell === 'object') {
    const out = [];
    const hasBadge = cell.badge !== undefined || cell.tone !== undefined;
    if (hasBadge) out.push(badgeHtml(cell.badge !== undefined ? cell.badge : cell.text, cell.tone));
    const textual = hasBadge ? '' : (cell.text !== undefined ? cell.text : '');
    if (textual !== '' && textual !== null && textual !== undefined) {
      if (cell.mono) out.push('<code class="mono' + (cell.nowrap === false ? ' wrap' : '') + '">' + esc(textual) + '</code>');
      else out.push(esc(textual));
    }
    if (cell.sub) out.push('<span class="sub">' + esc(cell.sub) + '</span>');
    return out.join('');
  }
  return esc(cell);
}

function scrollHintHtml(ctx, kind) {
  if (!ctx || typeof ctx.t !== 'function') return '';
  const key = kind === 'figure' ? 'solutionDocs.shell.scrollFigureHint' : 'solutionDocs.shell.scrollTableHint';
  return '<div class="scroll-hint scroll-hint--' + kind + '">' + esc(ctx.t(key)) + '</div>';
}

function renderTableHtml(b, ctx) {
  const columns = (b.columns || []).map((c) => (typeof c === 'string' ? { label: c } : c));
  const rows = Array.isArray(b.rows) ? b.rows : [];
  let out = '';
  if (!rows.length) out = '<div class="empty-state"><span class="empty-mark">∅</span><span>' + esc(b.emptyText || '') + '</span></div>';
  else {
    const head = columns.map((c) => '<th' + (c.align === 'center' ? ' class="center"' : '') + '>' + esc(c.label) + '</th>').join('');
    const body = rows.map((row) => '<tr>' + columns.map((c, ci) => {
      const cell = row[ci];
      const center = c.align === 'center' || (cell && typeof cell === 'object' && cell.align === 'center');
      return '<td' + (center ? ' class="center"' : '') + '>' + cellHtml(cell) + '</td>';
    }).join('') + '</tr>').join('');
    const minW = Number(b.minWidth) > 0 ? ' style="min-width:' + Math.round(Number(b.minWidth)) + 'px"' : '';
    const colgroup = Array.isArray(b.colWidths) && b.colWidths.length ? '<colgroup>' + columns.map((c, ci) => '<col style="width:' + esc(b.colWidths[ci] || 'auto') + '">').join('') + '</colgroup>' : '';
    out = '<div class="table-scroll">' + scrollHintHtml(ctx, 'table') + '<div class="table-wrap"><table class="data' + (b.dense ? ' dense' : '') + (colgroup ? ' fixed' : '') + '"' + minW + '>' + colgroup + '<thead><tr>' + head + '</tr></thead><tbody>' + body + '</tbody></table></div></div>';
  }
  if (b.caption) out += '<p class="table-caption">' + esc(b.caption) + '</p>';
  return out;
}

const MX_STATUS_CLASS = Object.freeze({ covered: 'mx--covered', partial: 'mx--partial', gap: 'mx--gap', none: 'mx--none', na: 'mx--na', text: 'mx--text' });
const MX_STATUS_GLYPH = Object.freeze({ covered: '●', partial: '◐', gap: '×', none: '○', na: '—' });
const MX_STATUS_ARIA = Object.freeze({ covered: '已覆盖', partial: '部分覆盖', gap: '缺口', none: '未覆盖', na: '不适用' });

function matrixCellHtml(cell) {
  if (cell === null || cell === undefined) return '';
  const item = typeof cell === 'object' ? cell : { status: 'text', text: String(cell) };
  if (Array.isArray(item.cells)) return '<span class="mx-cells">' + item.cells.map(matrixCellHtml).join('') + '</span>';
  const status = MX_STATUS_CLASS[item.status] ? item.status : 'text';
  if (status === 'text') return '<span class="mx mx--text" title="' + esc(item.title || item.text || '') + '">' + esc(item.text || '') + '</span>';
  const glyph = item.text || MX_STATUS_GLYPH[status];
  const title = item.title || MX_STATUS_ARIA[status] || status;
  return '<span class="mx ' + MX_STATUS_CLASS[status] + '" title="' + esc(title) + '" aria-label="' + esc(title) + '">' + esc(glyph) + '</span>';
}

function renderMatrixHtml(b, ctx) {
  const columns = (b.columns || []).map((c) => (typeof c === 'string' ? { label: c } : c));
  const rows = Array.isArray(b.rows) ? b.rows : [];
  const legend = (b.legend && b.legend.length ? b.legend : [{ status: 'covered', label: '已覆盖' }, { status: 'partial', label: '部分覆盖' }, { status: 'gap', label: '缺口' }, { status: 'none', label: '未覆盖' }, { status: 'na', label: '不适用' }]);
  const legendHtml = '<div class="mx-legend">' + legend.map((l) => '<span><i class="mx ' + (MX_STATUS_CLASS[l.status] || 'mx--none') + '">' + esc(MX_STATUS_GLYPH[l.status] || '·') + '</i>' + esc(l.label) + '</span>').join('') + '</div>';
  if (!rows.length) return legendHtml + '<div class="empty-state"><span class="empty-mark">∅</span><span>' + esc(b.emptyText || '') + '</span></div>';
  const head = '<tr><th class="mx-rowhead">' + esc(b.rowHeader || '') + '</th>' + columns.map((c) => '<th title="' + esc(c.sub || c.label) + '">' + esc(c.label) + '</th>').join('') + '</tr>';
  const body = rows.map((row) => '<tr><td class="mx-rowhead"><div class="mx-rowlabel">' + esc(row.label) + '</div>' + (row.sub ? '<span class="sub">' + esc(row.sub) + '</span>' : '') + '</td>' + (row.cells || []).map((cell) => '<td>' + matrixCellHtml(cell) + '</td>').join('') + '</tr>').join('');
  let out = legendHtml + '<div class="table-scroll">' + scrollHintHtml(ctx, 'table') + '<div class="table-wrap"><table class="matrix"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div></div>';
  if (b.caption) out += '<p class="table-caption">' + esc(b.caption) + '</p>';
  return out;
}

function renderCardsHtml(b) {
  const items = Array.isArray(b.items) ? b.items : [];
  if (!items.length) return '<div class="empty-state"><span class="empty-mark">∅</span><span>' + esc(b.emptyText || '') + '</span></div>';
  const cls = 'cards' + (b.columns >= 2 && b.columns <= 4 ? ' cols-' + b.columns : '');
  const cards = items.map((it) => {
    const parts = [];
    const top = [];
    const titleTag = it.href ? '<a class="card-title" href="' + esc(it.href) + '">' + esc(it.title) + '</a>' : '<div class="card-title">' + esc(it.title) + '</div>';
    top.push(titleTag);
    if (it.badge !== undefined && it.badge !== null && it.badge !== '') top.push(badgeHtml(it.badge, it.tone));
    parts.push('<div class="card-top">' + top.join('') + '</div>');
    if (it.subtitle) parts.push('<div class="card-sub">' + esc(it.subtitle) + '</div>');
    if (typeof it.score === 'number') parts.push('<div class="meter' + (it.scoreTone ? ' tone-' + esc(it.scoreTone) : '') + '" role="img" aria-label="' + esc((it.scoreLabel || '') + ' ' + clampPct(it.score) + '%') + '"><i style="width:' + clampPct(it.score) + '%"></i></div>');
    if (it.text) parts.push('<div class="card-text">' + esc(it.text) + '</div>');
    if (Array.isArray(it.bullets) && it.bullets.length) parts.push('<ul class="card-bullets">' + it.bullets.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>');
    if (Array.isArray(it.tags) && it.tags.length) parts.push('<div class="card-tags">' + it.tags.map((x) => '<span class="tag">' + esc(x) + '</span>').join('') + '</div>');
    if (Array.isArray(it.stats) && it.stats.length) parts.push('<div class="card-stats">' + it.stats.map((s) => '<span>' + esc(s.label) + ' <b>' + esc(s.value) + '</b></span>').join('') + '</div>');
    if (Array.isArray(it.meta) && it.meta.length) parts.push('<dl class="card-meta">' + it.meta.map((m) => '<dt>' + esc(m.label) + '</dt><dd>' + esc(m.value) + '</dd>').join('') + '</dl>');
    const links = Array.isArray(it.links) && it.links.length ? it.links : [];
    if (links.length) parts.push('<div class="card-links">' + links.map((l) => '<a class="btn-link' + (l.ghost ? ' btn-link--ghost' : '') + '" href="' + esc(l.href) + '">' + esc(l.label) + '</a>').join('') + '</div>');
    return '<article class="card' + (it.tone ? ' card--' + esc(it.tone) : '') + '">' + parts.join('') + '</article>';
  }).join('');
  let out = '<div class="' + cls + '">' + cards + '</div>';
  if (b.caption) out += '<p class="table-caption">' + esc(b.caption) + '</p>';
  return out;
}

function renderTimelineHtml(b) {
  const items = Array.isArray(b.items) ? b.items : [];
  if (!items.length) return '<div class="empty-state"><span class="empty-mark">∅</span><span>' + esc(b.emptyText || '') + '</span></div>';
  return '<ol class="timeline">' + items.map((it, i) => {
    const marker = it.marker !== undefined && it.marker !== null ? String(it.marker) : String(i + 1);
    const meta = Array.isArray(it.meta) && it.meta.length ? '<div class="tl-meta">' + it.meta.map((m) => '<span>' + esc(m.label) + (m.value ? ' <b>' + esc(m.value) + '</b>' : '') + '</span>').join('') + '</div>' : '';
    const bullets = Array.isArray(it.bullets) && it.bullets.length ? '<ul class="tl-bullets">' + it.bullets.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '';
    const step = it.step !== undefined && it.step !== null && String(it.step) !== '' ? '<span class="tl-step">' + esc(it.step) + '</span>' : '';
    return '<li class="tl-item' + (it.tone ? ' tone-' + esc(it.tone) : '') + '"><span class="tl-marker">' + esc(marker) + '</span><div class="tl-title">' + step + esc(it.title) + '</div>' + (it.text ? '<div class="tl-text">' + esc(it.text) + '</div>' : '') + meta + bullets + '</li>';
  }).join('') + '</ol>';
}

function renderProgressHtml(b) {
  const items = Array.isArray(b.items) ? b.items : [];
  if (!items.length) return '<div class="empty-state"><span class="empty-mark">∅</span><span>' + esc(b.emptyText || '') + '</span></div>';
  return '<div class="progress-grid">' + items.map((it) => {
    const pct = clampPct(it.value);
    const display = it.display !== undefined ? it.display : pct + '%';
    return '<div class="meter-row"><div class="meter-head"><span>' + esc(it.label) + '</span><b>' + esc(display) + '</b></div><div class="meter' + (it.tone ? ' tone-' + esc(it.tone) : '') + '" role="img" aria-label="' + esc(it.label + ' ' + display) + '"><i style="width:' + pct + '%"></i></div>' + (it.note ? '<div class="meter-note">' + esc(it.note) + '</div>' : '') + '</div>';
  }).join('') + '</div>';
}

function renderFactsHtml(b) {
  const items = Array.isArray(b.items) ? b.items : [];
  if (!items.length) return '<div class="empty-state"><span class="empty-mark">∅</span><span>' + esc(b.emptyText || '') + '</span></div>';
  return '<dl class="facts">' + items.map((it) => '<div class="facts-item"><dt>' + esc(it.label) + '</dt><dd>' + (it.mono ? '<code class="mono wrap">' + esc(it.value) + '</code>' : esc(it.value)) + '</dd></div>').join('') + '</dl>';
}

function renderListHtml(b) {
  const items = Array.isArray(b.items) ? b.items : [];
  if (!items.length) return '<div class="empty-state"><span class="empty-mark">∅</span><span>' + esc(b.emptyText || '') + '</span></div>';
  const rich = items.some((it) => it && typeof it === 'object');
  if (rich) {
    return '<ul class="list-rich">' + items.map((it) => {
      if (it && typeof it === 'object') {
        const badge = it.badge !== undefined ? ' ' + badgeHtml(it.badge, it.tone) : '';
        return '<li>' + (it.title ? '<b>' + esc(it.title) + '</b>' : '') + badge + (it.text ? ' — ' + esc(it.text) : '') + '</li>';
      }
      return '<li>' + esc(it) + '</li>';
    }).join('') + '</ul>';
  }
  const cls = 'list' + (b.style === 'check' ? ' list--check' : '');
  const tag = b.style === 'numbered' ? 'ol' : 'ul';
  const start = b.style === 'numbered' && b.start ? ' start="' + Number(b.start) + '"' : '';
  return '<' + tag + ' class="' + cls + '"' + start + '>' + items.map((x) => '<li>' + esc(x) + '</li>').join('') + '</' + tag + '>';
}

function renderCalloutHtml(b) {
  const tone = CALLOUT_GLYPHS[b.tone] ? b.tone : 'info';
  const items = Array.isArray(b.items) && b.items.length ? '<ul class="callout-ul">' + b.items.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '';
  return '<div class="callout callout--' + tone + '"><span class="callout-icon" aria-hidden="true">' + CALLOUT_GLYPHS[tone] + '</span><div class="callout-body">' + (b.title ? '<div class="callout-title">' + esc(b.title) + '</div>' : '') + (b.text ? '<div>' + esc(b.text) + '</div>' : '') + items + '</div></div>';
}

function renderFigureHtml(b, ctx) {
  const legend = Array.isArray(b.legend) && b.legend.length ? '<div class="figure-legend">' + b.legend.map((l) => '<span><i style="background:' + esc(l.color || '#0f5b5f') + '"></i>' + esc(l.label) + '</span>').join('') + '</div>' : '';
  return '<figure class="figure-card" id="fig-' + esc(b.diagram || 'diagram') + '"><div class="figure-head"><div class="figure-title">' + esc(b.title) + '</div>' + (b.file ? '<a class="figure-link" href="' + esc(b.file) + '">SVG 原图 ↗</a>' : '') + '</div>' + scrollHintHtml(ctx, 'figure') + '<div class="figure-canvas">' + (b.svg || '') + '</div>' + legend + (b.caption ? '<figcaption class="figure-cap">' + esc(b.caption) + '</figcaption>' : '') + '</figure>';
}

function renderBlockHtml(b, ctx) {
  if (!b || typeof b !== 'object') return '';
  switch (b.type) {
    case 'heading': {
      const lvl = b.level === 2 ? 2 : b.level === 4 ? 4 : 3;
      return '<h' + lvl + ' class="block-heading"' + (b.id ? ' id="' + esc(b.id) + '"' : '') + '>' + esc(b.text) + '</h' + lvl + '>';
    }
    case 'paragraph': return '<p class="para">' + esc(b.text) + '</p>';
    case 'callout': return renderCalloutHtml(b);
    case 'list': return renderListHtml(b);
    case 'cards': return renderCardsHtml(b);
    case 'table': return renderTableHtml(b, ctx);
    case 'matrix': return renderMatrixHtml(b, ctx);
    case 'kpis': {
      const items = Array.isArray(b.items) ? b.items : [];
      if (!items.length) return '<div class="empty-state"><span class="empty-mark">∅</span><span>' + esc(b.emptyText || '') + '</span></div>';
      return '<div class="kpi-grid">' + items.map((k) => '<div class="kpi' + (k.tone ? ' tone-' + esc(k.tone) : '') + '"><div class="kpi-label">' + esc(k.label) + '</div><div class="kpi-value' + (k.mono ? ' mono' : '') + '">' + esc(k.value) + '</div>' + (k.note ? '<div class="kpi-note">' + esc(k.note) + '</div>' : '') + '</div>').join('') + '</div>';
    }
    case 'timeline': return renderTimelineHtml(b);
    case 'figure': return renderFigureHtml(b, ctx);
    case 'progress': return renderProgressHtml(b);
    case 'facts': return renderFactsHtml(b);
    case 'code': return '<figure class="code-card">' + (b.caption ? '<figcaption>' + esc(b.caption) + '</figcaption>' : '') + '<pre class="code-block"><code>' + esc(b.code) + '</code></pre></figure>';
    case 'empty': return '<div class="empty-state"><span class="empty-mark">∅</span><span>' + esc(b.text || '') + '</span></div>';
    case 'details': {
      const inner = renderBlocksHtml(b.blocks || [], ctx);
      return '<details class="fold"' + (b.id ? ' id="' + esc(b.id) + '"' : '') + (b.open ? ' open' : '') + '><summary><span class="fold-caret" aria-hidden="true"></span><span class="fold-title">' + esc(b.summary) + '</span>' + (b.badge !== undefined && b.badge !== null && b.badge !== '' ? badgeHtml(b.badge, b.tone) : '') + '</summary><div class="fold-body">' + inner + '</div></details>';
    }
    default: return '';
  }
}

export function renderBlocksHtml(blocks, ctx = {}) {
  return '<div class="blocks">' + (Array.isArray(blocks) ? blocks : []).map((b) => renderBlockHtml(b, ctx)).join('') + '</div>';
}

/* ------------------------------ Markdown blocks ------------------------------ */

function cellMarkdown(cell, inTable = true) {
  if (cell === null || cell === undefined) return '';
  const br = inTable ? '<br>' : ' ';
  if (typeof cell === 'object') {
    const parts = [];
    const hasBadge = cell.badge !== undefined || cell.tone !== undefined;
    if (hasBadge) parts.push('**' + mdText(cell.badge !== undefined ? cell.badge : cell.text) + '**');
    const textual = hasBadge ? '' : (cell.text !== undefined ? cell.text : '');
    if (textual !== '' && textual !== null && textual !== undefined) parts.push(cell.mono ? mdCode(textual) : mdText(textual).replace(/<br>/g, br));
    if (cell.sub) parts.push(mdText(cell.sub));
    return parts.join(inTable ? '<br>' : ' — ');
  }
  return mdText(cell).replace(/<br>/g, inTable ? '<br>' : ' ');
}

function renderTableMarkdown(b) {
  const columns = (b.columns || []).map((c) => (typeof c === 'string' ? { label: c } : c));
  const rows = Array.isArray(b.rows) ? b.rows : [];
  const out = [];
  if (!rows.length) out.push('_' + mdPlain(b.emptyText || '') + '_');
  else {
    out.push('| ' + columns.map((c) => mdPlain(c.label)).join(' | ') + ' |');
    out.push('| ' + columns.map(() => '---').join(' | ') + ' |');
    for (const row of rows) out.push('| ' + columns.map((c, i) => cellMarkdown(row[i], true).replace(/\n/g, '<br>')).join(' | ') + ' |');
  }
  if (b.caption) { out.push(''); out.push('_' + mdText(b.caption) + '_'); }
  return out.join('\n');
}

function matrixCellMarkdown(cell) {
  if (cell === null || cell === undefined) return '';
  const item = typeof cell === 'object' ? cell : { status: 'text', text: String(cell) };
  if (Array.isArray(item.cells)) return item.cells.map(matrixCellMarkdown).join(' ');
  if (item.status === 'covered') return '●';
  if (item.status === 'partial') return '◐';
  if (item.status === 'gap') return '×';
  if (item.status === 'none') return '○';
  if (item.status === 'na') return '—';
  return mdText(item.text || '');
}

function renderMatrixMarkdown(b) {
  const columns = (b.columns || []).map((c) => (typeof c === 'string' ? { label: c } : c));
  const rows = Array.isArray(b.rows) ? b.rows : [];
  const legend = (b.legend && b.legend.length ? b.legend : [{ status: 'covered', label: '已覆盖' }, { status: 'partial', label: '部分覆盖' }, { status: 'gap', label: '缺口' }, { status: 'none', label: '未覆盖' }, { status: 'na', label: '不适用' }]);
  const out = [];
  out.push('图例：' + legend.map((l) => (l.status === 'covered' ? '●' : l.status === 'partial' ? '◐' : l.status === 'gap' ? '×' : l.status === 'none' ? '○' : '—') + ' ' + mdText(l.label)).join(' · '), '');
  if (!rows.length) out.push('_' + mdPlain(b.emptyText || '') + '_');
  else {
    out.push('| ' + mdPlain(b.rowHeader || '') + ' | ' + columns.map((c) => mdPlain(c.label)).join(' | ') + ' |');
    out.push('| ' + Array(columns.length + 1).fill('---').join(' | ') + ' |');
    for (const row of rows) out.push('| **' + mdText(row.label) + '**' + (row.sub ? '<br>' + mdText(row.sub) : '') + ' | ' + (row.cells || []).map((c) => matrixCellMarkdown(c)).join(' | ') + ' |');
  }
  if (b.caption) { out.push(''); out.push('_' + mdText(b.caption) + '_'); }
  return out.join('\n');
}

function renderCardsMarkdown(b) {
  const items = Array.isArray(b.items) ? b.items : [];
  if (!items.length) return '_' + mdPlain(b.emptyText || '') + '_';
  const out = [];
  for (const it of items) {
    let title = '**' + mdText(it.title) + '**';
    if (it.href) title = mdLink(it.title, it.href);
    const sub = it.subtitle ? ' · ' + mdText(it.subtitle) : '';
    const badge = it.badge !== undefined && it.badge !== null && it.badge !== '' ? ' ' + mdCode(it.badge) : '';
    out.push('#### ' + title + sub + badge, '');
    if (typeof it.score === 'number') out.push('- 完整度：**' + clampPct(it.score) + '%**' + (it.grade ? '（' + mdPlain(it.grade) + '）' : ''), '');
    if (it.text) out.push(mdText(it.text).replace(/<br>/g, '\n'), '');
    if (Array.isArray(it.bullets) && it.bullets.length) out.push(...it.bullets.map((x) => '- ' + mdText(x)), '');
    if (Array.isArray(it.stats) && it.stats.length) out.push('- ' + it.stats.map((s) => mdText(s.label) + '：**' + mdText(s.value) + '**').join(' · '), '');
    if (Array.isArray(it.tags) && it.tags.length) out.push('- 标签：' + it.tags.map((x) => mdCode(x)).join(' '), '');
    if (Array.isArray(it.meta) && it.meta.length) out.push(...it.meta.map((m) => '- ' + mdText(m.label) + '：' + mdText(m.value)), '');
    if (Array.isArray(it.links) && it.links.length) out.push('- ' + it.links.map((l) => mdLink(l.label, l.href)).join(' · '), '');
  }
  if (b.caption) out.push('_' + mdText(b.caption) + '_', '');
  return out.join('\n');
}

function renderTimelineMarkdown(b) {
  const items = Array.isArray(b.items) ? b.items : [];
  if (!items.length) return '_' + mdPlain(b.emptyText || '') + '_';
  const out = [];
  items.forEach((it, i) => {
    const step = it.step !== undefined && it.step !== null && String(it.step) !== '' ? mdCode(it.step) + ' ' : '';
    out.push((i + 1) + '. ' + step + '**' + mdText(it.title) + '**');
    if (it.text) out.push('   ' + mdText(it.text).replace(/<br>/g, '<br>   '));
    if (Array.isArray(it.meta) && it.meta.length) out.push('   ' + it.meta.map((m) => mdText(m.label) + (m.value ? '：' + mdText(m.value) : '')).join(' · '));
    if (Array.isArray(it.bullets) && it.bullets.length) out.push(...it.bullets.map((x) => '   - ' + mdText(x)));
    out.push('');
  });
  return out.join('\n');
}

function renderBlockMarkdown(b, ctx) {
  if (!b || typeof b !== 'object') return '';
  switch (b.type) {
    case 'heading': {
      const lvl = Math.min(6, Math.max(3, (b.level === 2 ? 3 : b.level === 4 ? 5 : 4) + (ctx.mdDepth || 0)));
      return '#'.repeat(lvl) + ' ' + mdText(b.text);
    }
    case 'paragraph': return mdText(b.text).replace(/<br>/g, '\n');
    case 'callout': {
      const parts = [];
      if (b.title) parts.push('**' + mdText(b.title) + '**');
      if (b.text) parts.push(mdText(b.text).replace(/<br>/g, '\n'));
      const lines = parts.join(' — ').split('\n');
      const items = Array.isArray(b.items) && b.items.length ? b.items.map((x) => mdText(x)) : [];
      const all = [lines[0] || '', ...lines.slice(1), ...items.map((x) => '- ' + x)];
      return all.map((line) => '> ' + line).join('\n');
    }
    case 'list': {
      const items = Array.isArray(b.items) ? b.items : [];
      if (!items.length) return '_' + mdPlain(b.emptyText || '') + '_';
      const ordered = b.style === 'numbered';
      return items.map((it, i) => {
        const prefix = ordered ? (i + 1) + '. ' : '- ';
        if (it && typeof it === 'object') return prefix + (it.title ? '**' + mdText(it.title) + '**' : '') + (it.badge !== undefined ? ' ' + mdCode(it.badge) : '') + (it.text ? ' — ' + mdText(it.text) : '');
        return prefix + mdText(it);
      }).join('\n');
    }
    case 'cards': return renderCardsMarkdown(b);
    case 'table': return renderTableMarkdown(b);
    case 'matrix': return renderMatrixMarkdown(b);
    case 'kpis': {
      const items = Array.isArray(b.items) ? b.items : [];
      if (!items.length) return '_' + mdPlain(b.emptyText || '') + '_';
      return ['| 指标 | 值 | 说明 |', '| --- | --- | --- |', ...items.map((k) => '| ' + mdText(k.label) + ' | ' + mdText(k.value) + ' | ' + mdText(k.note || '') + ' |')].join('\n');
    }
    case 'timeline': return renderTimelineMarkdown(b);
    case 'figure': {
      const file = b.file || '';
      const lines = ['**图：' + mdText(b.title) + '**', '', '[' + mdText('打开 SVG 图：' + b.title) + '](' + String(file).replace(/[\s()]/g, encodeURIComponent) + ')', ''];
      if (Array.isArray(b.legend) && b.legend.length) lines.push('图例：' + b.legend.map((l) => mdText(l.label)).join(' · '), '');
      if (b.caption) lines.push('_' + mdText(b.caption) + '_', '');
      lines.push('> 图示为自包含 SVG 矢量图（独立文件见上方链接）；HTML 版内联展示同一图形。', '');
      return lines.join('\n');
    }
    case 'progress': {
      const items = Array.isArray(b.items) ? b.items : [];
      if (!items.length) return '_' + mdPlain(b.emptyText || '') + '_';
      return ['| 指标 | 完整度 | 说明 |', '| --- | --- | --- |', ...items.map((it) => '| ' + mdText(it.label) + ' | ' + mdText(it.display !== undefined ? it.display : clampPct(it.value) + '%') + ' | ' + mdText(it.note || '') + ' |')].join('\n');
    }
    case 'facts': {
      const items = Array.isArray(b.items) ? b.items : [];
      if (!items.length) return '_' + mdPlain(b.emptyText || '') + '_';
      return ['| 字段 | 内容 |', '| --- | --- |', ...items.map((it) => '| ' + mdText(it.label) + ' | ' + (it.mono ? mdCode(it.value) : mdText(it.value)) + ' |')].join('\n');
    }
    case 'code': return (b.caption ? '**' + mdText(b.caption) + '**\n\n' : '') + mdFence(b.code, b.language || 'text');
    case 'empty': return '_' + mdPlain(b.text || '') + '_';
    case 'details': {
      const out = [];
      if (b.id) out.push('<a id="' + esc(b.id) + '"></a>', '');
      out.push('#'.repeat(Math.min(6, 3 + (ctx.mdDepth || 0))) + ' ' + mdText(b.summary) + (b.badge !== undefined && b.badge !== null && b.badge !== '' ? ' ' + mdCode(b.badge) : ''), '');
      out.push(renderBlocksMarkdown(b.blocks || [], { mdDepth: (ctx.mdDepth || 0) + 1 }));
      return out.join('\n');
    }
    default: return '';
  }
}

export function renderBlocksMarkdown(blocks, ctx = {}) {
  return (Array.isArray(blocks) ? blocks : []).map((b) => renderBlockMarkdown(b, ctx)).filter((s) => s !== '').join('\n\n');
}

/* ------------------------------ document shells ------------------------------ */

const BRAND_MARK = '<span class="brand-mark" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="2.2" y="2.2" width="6.4" height="6.4" rx="1.8" fill="#fff" fill-opacity=".95"/><rect x="11.4" y="2.2" width="6.4" height="6.4" rx="1.8" fill="#fff" fill-opacity=".55"/><rect x="2.2" y="11.4" width="6.4" height="6.4" rx="1.8" fill="#fff" fill-opacity=".55"/><rect x="11.4" y="11.4" width="6.4" height="6.4" rx="1.8" fill="#fff" fill-opacity=".95"/></svg></span>';

function tocLinks(doc) {
  return (doc.sections || []).map((s, i) => '<a href="#' + esc(s.id) + '"><span class="toc-num">' + esc(s.kicker || String(i + 1).padStart(2, '0')) + '</span><span>' + esc(s.title) + '</span></a>').join('');
}

function heroMetaHtml(doc, t) {
  const snap = doc.snapshot || {};
  const items = [
    [t('solutionDocs.shell.metaSource'), snap.source || t('solutionDocs.common.notProvided'), false],
    [t('solutionDocs.shell.metaCapturedAt'), snap.capturedAt || t('solutionDocs.common.notProvided'), false],
    [t('solutionDocs.shell.metaGeneratedAt'), doc.generatedAt || '—', false],
    [t('solutionDocs.shell.metaSnapshot'), snap.id || '—', true],
    [t('solutionDocs.shell.metaFingerprint'), snap.sha256 ? snap.sha256.slice(0, 16) + '…' : '—', true],
  ];
  return items.map(([label, value, mono]) => '<div class="hero-meta-item"><div class="hero-meta-label">' + esc(label) + '</div><div class="hero-meta-value' + (mono ? ' mono' : '') + '">' + esc(value) + '</div></div>').join('');
}

function docBlockStats(s) {
  const st = { blocks: 0, tables: 0, figures: 0, cards: 0, lists: 0 };
  const walk = (arr) => { for (const b of Array.isArray(arr) ? arr : []) { if (!b || typeof b !== 'object') continue; st.blocks++; if (b.type === 'table' || b.type === 'matrix' || b.type === 'kpis' || b.type === 'facts' || b.type === 'progress') st.tables++; if (b.type === 'figure') st.figures++; if (b.type === 'cards') st.cards++; if (b.type === 'list') st.lists++; if (Array.isArray(b.blocks)) walk(b.blocks); } };
  walk(s && s.blocks); return st;
}
function docCockpitHtml(doc, stList) {
  const score = doc.completeness && typeof doc.completeness.score === 'number' ? Math.max(0, Math.min(100, doc.completeness.score)) : null;
  const stAll = stList.reduce((a, b) => ({ blocks: a.blocks + b.blocks, tables: a.tables + b.tables, figures: a.figures + b.figures }), { blocks: 0, tables: 0, figures: 0 });
  const stats = doc.stats || {}; const sectionsN = stats.sections !== undefined ? stats.sections : stList.length; const blocksN = stats.blocks !== undefined ? stats.blocks : stAll.blocks; const tablesN = stats.tables !== undefined ? stats.tables : stAll.tables; const figuresN = stats.figures !== undefined ? stats.figures : stAll.figures;
  const R = 32; const C = 2 * Math.PI * R; const off = score === null ? C : C * (1 - score / 100); const tone = score === null ? 'brand' : score >= 80 ? 'green' : score >= 50 ? 'amber' : 'red';
  const gauge = score === null ? '' : '<div class="cockpit-gauge"><svg viewBox="0 0 84 84" role="img" aria-label="完整度 ' + esc(score) + ' / 100"><circle class="cockpit-ring-track" cx="42" cy="42" r="' + R + '"/><circle class="cockpit-ring-val tone-' + tone + '" cx="42" cy="42" r="' + R + '" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '" style="--circ:' + C.toFixed(1) + ';--off:' + off.toFixed(1) + '"/><text x="42" y="41" text-anchor="middle" class="cockpit-ring-num">' + esc(score) + '</text><text x="42" y="53" text-anchor="middle" class="cockpit-ring-den">/ 100</text></svg><div class="cockpit-gauge-copy"><span>本卷完整度</span><b>' + esc(doc.completeness.gradeLabel || '') + '</b><small>' + esc((doc.completeness.checks || []).length) + ' 个检查项</small></div></div>';
  const maxBlocks = Math.max(1, ...stList.map((s) => s.blocks));
  const bars = (doc.sections || []).map((s, i) => { const st = stList[i]; const h = Math.max(6, Math.round(st.blocks / maxBlocks * 34)); const label = String(s.kicker || String(i + 1).padStart(2, '0')).replace(/^0/, '') || String(i + 1); return '<div class="cockpit-bar" style="--h:' + h + 'px;--i:' + i + '" title="' + esc((s.kicker || '') + ' ' + s.title + '：' + st.blocks + ' 块 · ' + st.tables + ' 表 · ' + st.figures + ' 图') + '"><i></i><span>' + esc(label) + '</span></div>'; }).join('');
  return '<aside class="hero-cockpit" aria-label="本卷速览"><div class="cockpit-head"><span class="cockpit-kicker">本卷速览</span><span class="cockpit-fingerprint">' + esc(doc.key === 'portal' ? '门户' : (doc.docLabel || '文档')) + '</span></div>' + gauge + '<div class="cockpit-facts"><div><b>' + esc(sectionsN) + '</b><span>章节</span></div><div><b>' + esc(blocksN) + '</b><span>内容块</span></div><div><b>' + esc(tablesN) + '</b><span>表格</span></div><div><b>' + esc(figuresN) + '</b><span>图表</span></div></div><div class="cockpit-map"><div class="cockpit-map-head"><span>各章节内容密度</span><span>柱高 = 内容块数</span></div><div class="cockpit-bars">' + (bars || '<span class="muted">暂无章节</span>') + '</div></div></aside>';
}

export function renderDocumentHtml(doc, t, { version = DOC_KIT_VERSION } = {}) {
  const snap = doc.snapshot || {};
  const accent = doc.accent || 'blue';
  const scoreTone = doc.completeness ? (doc.completeness.score >= 80 ? 'green' : doc.completeness.score >= 50 ? 'amber' : 'red') : '';
  const toc = tocLinks(doc);
  const heroChips = [];
  if (doc.docLabel) heroChips.push('<span class="chip">' + esc(doc.docLabel) + '</span>');
  if (doc.reportId) heroChips.push('<span class="chip chip--mono">' + esc(doc.reportId) + '</span>');
  if (snap.version) heroChips.push('<span class="chip">' + esc(t('solutionDocs.shell.chipVersion')) + ' ' + esc(snap.version) + '</span>');
  if (snap.statusLabel) heroChips.push('<span class="chip">' + esc(snap.statusLabel) + '</span>');
  if (doc.completeness) heroChips.push('<span class="chip">' + esc(t('solutionDocs.shell.chipCompleteness', { score: doc.completeness.score, grade: doc.completeness.gradeLabel })) + '</span>');
  if (snap.synthetic) heroChips.push('<span class="chip chip--warn">' + esc(t('solutionDocs.shell.syntheticChip')) + '</span>');
  const sections = Array.isArray(doc.sections) ? doc.sections : [];
  const stList = sections.map((s) => docBlockStats(s));
  const sectionsHtml = sections.map((s, i) => {
    const num = s.kicker || String(i + 1).padStart(2, '0');
    const st = stList[i];
    const desc = s.description ? '<p class="section-desc">' + esc(s.description) + '</p>' : '';
    const metaBits = [st.blocks + ' 块'];
    if (st.tables) metaBits.push(st.tables + ' 表');
    if (st.figures) metaBits.push(st.figures + ' 图');
    return '<section class="doc-section" id="' + esc(s.id) + '" aria-labelledby="h-' + esc(s.id) + '"><header class="section-head"><span class="section-num" aria-hidden="true">' + esc(num) + '</span><div class="section-head-main">' + (s.kickerText ? '<div class="section-kicker">' + esc(s.kickerText) + '</div>' : '') + '<h2 id="h-' + esc(s.id) + '">' + esc(s.title) + '</h2>' + desc + '</div><span class="sec-meta" aria-hidden="true">' + esc(metaBits.join(' · ')) + '</span></header>' + renderBlocksHtml(s.blocks || [], { t }) + '</section>';
  }).join('\n');
  const links = Array.isArray(doc.crossLinks) ? doc.crossLinks : [];
  const crossHtml = links.length ? '<nav class="cross-nav" aria-label="' + esc(t('solutionDocs.shell.crossLinks')) + '"><h3>' + esc(t('solutionDocs.shell.crossLinks')) + '</h3><div class="cross-grid">' + links.map((l) => '<div class="cross-item"><b>' + esc(l.title) + '</b><span>' + esc(l.relation || '') + '</span><span class="cross-links-row"><a href="' + esc(l.href) + '">' + esc(t('solutionDocs.shell.openHtml')) + '</a>' + (l.mdHref ? '<a href="' + esc(l.mdHref) + '">Markdown</a>' : '') + '</span></div>').join('') + '</div></nav>' : '';
  const prev = doc.nav && doc.nav.prev; const next = doc.nav && doc.nav.next;
  const pn = '<nav class="prevnext" aria-label="' + esc(t('solutionDocs.shell.prevNext')) + '">' + (prev ? '<a class="pn pn--prev" href="' + esc(prev.href) + '"><small>' + esc(t('solutionDocs.shell.prevDoc')) + '</small><b>← ' + esc(prev.title) + '</b></a>' : '<span class="pn pn--empty" aria-hidden="true"></span>') + (next ? '<a class="pn pn--next" href="' + esc(next.href) + '"><small>' + esc(t('solutionDocs.shell.nextDoc')) + '</small><b>' + esc(next.title) + ' →</b></a>' : '<span class="pn pn--empty" aria-hidden="true"></span>') + '</nav>';
  const topLinks = [
    '<a href="index.html">' + esc(t('solutionDocs.shell.portalLink')) + '</a>',
    doc.mdFile && doc.key !== 'portal' ? '<a href="' + esc(doc.mdFile) + '">Markdown</a>' : '',
    doc.jsonFile ? '<a href="' + esc(doc.jsonFile) + '">JSON</a>' : '',
    snap.synthetic ? '<span class="pill pill--synthetic">' + esc(t('solutionDocs.shell.syntheticPill')) + '</span>' : '',
    snap.statusLabel ? '<span class="pill">' + esc(snap.statusLabel) + '</span>' : '',
  ].filter(Boolean).join('');
  const footer = '<footer class="doc-footer"><div><b>' + esc(t('solutionDocs.shell.footerTitle', { version })) + '</b> ' + esc(t('solutionDocs.shell.footerBoundary')) + '</div><div>' + esc(t('solutionDocs.shell.footerSnapshot', { snapshotId: snap.id || '—', generatedAt: doc.generatedAt || '—', source: snap.source || t('solutionDocs.common.notProvided') })) + '</div><div>' + esc(t('solutionDocs.shell.footerHash')) + ' <code>' + esc(snap.sha256 || '—') + '</code></div></footer>';
  const subtitle = doc.subtitle ? '<p class="hero-sub">' + esc(doc.subtitle) + '</p>' : '';
  const summary = doc.summary ? '<div class="hero-summary">' + esc(doc.summary) + '</div>' : '';
  const banners = [];
  if (snap.synthetic) banners.push('<div class="banner banner--synthetic" role="note"><span class="banner-icon" aria-hidden="true">!</span><div><b>' + esc(t('solutionDocs.shell.syntheticTitle')) + '</b> ' + esc(t('solutionDocs.shell.syntheticBanner')) + '</div></div>');
  banners.push('<details class="boundary-fold"><summary>' + esc(t('solutionDocs.shell.boundaryTitle')) + '</summary><div class="banner banner--boundary" role="note"><div><b>' + esc(t('solutionDocs.shell.boundaryTitle')) + '</b> ' + esc(t('solutionDocs.shell.boundaryBanner')) + '</div></div></details>');
  const kpis = Array.isArray(doc.kpis) && doc.kpis.length ? '<div class="kpi-grid">' + doc.kpis.map((k) => '<div class="kpi' + (k.tone ? ' tone-' + esc(k.tone) : '') + '"><div class="kpi-label">' + esc(k.label) + '</div><div class="kpi-value' + (k.mono ? ' mono' : '') + '">' + esc(k.value) + '</div>' + (k.note ? '<div class="kpi-note">' + esc(k.note) + '</div>' : '') + '</div>').join('') + '</div>' : '';
  const heroLabel = esc(t('solutionDocs.shell.heroLabel', { docLabel: doc.docLabel || doc.title, project: doc.project?.name || '' }));
  const firstId = sections[0] ? sections[0].id : '';
  const mdHref = doc.key === 'portal' ? 'index.md' : (doc.mdFile || '');
  const heroActions = '<div class="hero-actions"><a class="hero-start" href="#' + esc(firstId) + '">开始阅读 →</a>' + (mdHref ? '<a class="hero-md" href="' + esc(mdHref) + '">Markdown 版</a>' : '') + '</div>';
  const heroCockpit = docCockpitHtml(doc, stList);
  const heroMetaFold = '<details class="hero-meta-fold"><summary>快照来源、版本与指纹</summary><div class="hero-meta">' + heroMetaHtml(doc, t) + '</div></details>';
  const hero = '<section class="hero" aria-label="' + esc(doc.docLabel || doc.title) + '"><div class="hero-copy"><div class="hero-eyebrow">' + heroLabel + '</div><h1>' + esc(doc.title) + '</h1>' + subtitle + '<div class="hero-chips">' + heroChips.join('') + '</div>' + summary + heroActions + '</div>' + heroCockpit + heroMetaFold + '</section>';
  return '<!doctype html>\n<html lang="' + esc(doc.language || 'zh-CN') + '">\n<head>\n<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">\n<title>' + esc(doc.title) + ' · ' + esc(doc.project?.name || '') + '</title>\n<meta name="generator" content="solution-docs ' + esc(version) + '">\n<meta name="color-scheme" content="light">\n<style>' + DOC_CSS + '</style>\n</head>\n<body class="accent-' + esc(accent) + '">\n<a class="skip-link" href="#content">' + esc(t('solutionDocs.shell.skipToContent')) + '</a>\n<header class="topbar"><div class="topbar-inner"><a class="brand" href="index.html">' + BRAND_MARK + '<span class="brand-text"><b>' + esc(doc.project?.name || doc.title) + '</b><small>' + esc(t('solutionDocs.shell.brandTagline', { docLabel: doc.docLabel || doc.title })) + '</small></span></a><nav class="top-links" aria-label="' + esc(t('solutionDocs.shell.topNav')) + '">' + topLinks + '</nav></div></header>\n<div class="page-grid">\n<aside class="sidebar" aria-label="' + esc(t('solutionDocs.shell.tocLabel')) + '">\n<div class="toc-card"><div class="toc-head"><span class="toc-kicker">' + esc(doc.docLabel || doc.title) + '</span>' + (doc.completeness ? '<span class="toc-score tone-' + scoreTone + '">' + esc(t('solutionDocs.shell.tocScore', { score: doc.completeness.score })) + '</span>' : '') + '</div><div class="toc-title">' + esc(doc.title) + '</div><nav class="toc-nav" aria-label="' + esc(t('solutionDocs.shell.tocLabel')) + '">' + toc + '</nav><div class="toc-foot">' + esc(doc.reportId || '') + '<br>' + esc(t('solutionDocs.shell.tocVersion', { version })) + '<br><code>' + esc((snap.sha256 || '').slice(0, 24)) + '</code></div></div>\n</aside>\n<main class="main" id="content">\n<details class="toc-mobile"><summary>' + esc(t('solutionDocs.shell.mobileToc')) + '</summary><nav class="toc-nav">' + toc + '</nav></details>\n' + hero + '\n' + banners.join('\n') + '\n' + kpis + '\n' + sectionsHtml + '\n' + crossHtml + '\n' + pn + '\n' + footer + '\n</main>\n</div>\n</body>\n</html>\n';
}

export function renderDocumentMarkdown(doc, t, { version = DOC_KIT_VERSION } = {}) {
  const snap = doc.snapshot || {};
  const sections = Array.isArray(doc.sections) ? doc.sections : [];
  const stList = sections.map((s) => docBlockStats(s));
  const score = doc.completeness && typeof doc.completeness.score === 'number' ? Math.max(0, Math.min(100, doc.completeness.score)) : null;
  const bar = score === null ? '' : BACKTICK + '█'.repeat(Math.round(score / 10)) + '░'.repeat(10 - Math.round(score / 10)) + BACKTICK;
  const out = [];
  out.push('# ' + mdText(doc.title), '');
  const headBits = [];
  if (doc.docLabel) headBits.push('**' + mdText(doc.docLabel) + '**');
  if (doc.reportId) headBits.push('报告 ' + mdCode(doc.reportId));
  if (score !== null) headBits.push('完整度 **' + doc.completeness.score + ' / 100**（' + mdText(doc.completeness.gradeLabel || '') + '） ' + bar);
  if (snap.id) headBits.push('快照 ' + mdCode(snap.id));
  if (doc.generatedAt) headBits.push('生成 ' + mdPlain(doc.generatedAt) + ' · solution-docs v' + mdPlain(version));
  out.push('> ' + headBits.join(' · '));
  const notes = [];
  if (snap.synthetic) notes.push('> **合成样例声明**：' + mdPlain(t('solutionDocs.shell.syntheticBanner')));
  notes.push('> **边界声明**：' + mdPlain(t('solutionDocs.shell.boundaryBanner')));
  out.push(notes.join('\n>\n>'), '');
  const metaLines = [];
  if (snap.version) metaLines.push('- 快照版本：' + mdPlain(snap.version));
  if (snap.statusLabel) metaLines.push('- 快照状态：' + mdPlain(snap.statusLabel));
  metaLines.push('- 快照来源：' + mdText(snap.source || '—'));
  metaLines.push('- 采集时间：' + mdPlain(snap.capturedAt || '—') + (snap.asOf ? ' · 评估日：' + mdPlain(snap.asOf) : ''));
  if (snap.systemText) metaLines.push('- 系统：' + mdText(snap.systemText));
  metaLines.push('- 快照 SHA-256：' + mdCode(snap.sha256 || '—'));
  out.push('<details>', '<summary>来源、快照与版本</summary>', '', metaLines.join('\n'), '', '</details>', '');

  out.push('## 先看结论', '');
  if (doc.summary) out.push(mdText(doc.summary), '');
  if (Array.isArray(doc.kpis) && doc.kpis.length) {
    out.push('| 指标 | 值 | 说明 |', '| --- | --- | --- |');
    for (const k of doc.kpis) out.push('| ' + mdText(k.label) + ' | **' + mdText(k.value) + '** | ' + mdText(k.note || '') + ' |');
    out.push('');
  }
  out.push('## 本卷速览', '');
  if (sections.length) {
    out.push('| # | 章节 | 内容块 | 表格 | 图表 | 这一章讲什么 |', '| --- | --- | --- | --- | --- | --- |');
    sections.forEach((s, i) => { const st = stList[i]; out.push('| ' + mdPlain(s.kicker || String(i + 1).padStart(2, '0')) + ' | ' + mdText(s.title) + ' | ' + st.blocks + ' | ' + st.tables + ' | ' + st.figures + ' | ' + mdText(s.description || '') + ' |'); });
    out.push('');
    if (sections.length > 1) {
      const F = BACKTICK.repeat(3);
      out.push(F + 'mermaid', 'flowchart LR');
      sections.forEach((s, i) => { const label = mdText((s.kicker || String(i + 1).padStart(2, '0')) + ' ' + s.title).replace(/"/g, '&quot;'); out.push('  R' + i + '["' + label + '"]' + (i < sections.length - 1 ? ' --> R' + (i + 1) : '')); });
      out.push(F, '');
    }
  }
  out.push('## 目录', '');
  sections.forEach((s, i) => {
    const label = (s.kicker || String(i + 1).padStart(2, '0')) + '. ' + s.title;
    out.push('- [' + mdText(label).replace(/\\([\[\]])/g, '$1') + '](#' + s.id + ')' + (s.description ? ' — ' + mdText(s.description) : ''));
  });
  out.push('');
  sections.forEach((s, i) => {
    out.push('<a id="' + s.id + '"></a>', '');
    out.push('## ' + mdText((s.kicker || String(i + 1).padStart(2, '0')) + '. ' + s.title), '');
    if (s.description) out.push(mdText(s.description), '');
    out.push(renderBlocksMarkdown(s.blocks || [], { mdDepth: 0 }), '');
  });
  const links = Array.isArray(doc.crossLinks) ? doc.crossLinks : [];
  if (links.length) {
    out.push('## ' + mdPlain(t('solutionDocs.shell.crossLinks')), '');
    for (const l of links) out.push('- ' + mdLink(l.title, './' + l.mdHref) + ' — ' + mdText(l.relation || '') + ' · [HTML](./' + l.href + ')');
    out.push('');
  }
  if (doc.nav && (doc.nav.prev || doc.nav.next)) {
    out.push('---', '');
    const prevTxt = doc.nav.prev ? '← 上一卷：' + mdLink(doc.nav.prev.title, './' + doc.nav.prev.href) : '';
    const nextTxt = doc.nav.next ? '下一卷：' + mdLink(doc.nav.next.title, './' + doc.nav.next.href) + ' →' : '';
    out.push(prevTxt + (prevTxt && nextTxt ? '　|　' : '') + nextTxt);
    out.push('');
  }
  out.push('---', '');
  out.push('> ' + mdPlain(t('solutionDocs.shell.footerTitle', { version })) + ' ' + mdPlain(t('solutionDocs.shell.footerBoundary')));
  out.push('> 快照 ' + mdCode(snap.id || '—') + ' · 生成 ' + mdPlain(doc.generatedAt || '—') + ' · SHA-256 ' + mdCode(snap.sha256 || '—'), '');
  return out.join('\n');
}
