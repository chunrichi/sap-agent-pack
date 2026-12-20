// form-preview-render.mjs — 离线打印布局预览渲染：自包含简体中文 HTML（逐页内联 SVG）与 Markdown。
import { escapeReportHtml as esc, REPORT_VERSION } from './report-render.mjs';
import { fmtNum, KIND_KEYS, ORIENTATION_KEYS, SKILL_KEYS } from './form-preview.mjs';

const CSS = [
  ':root{--ink:#13233f;--muted:#63718a;--line:#dfe5ef;--bg:#f2f5fa;--card:#fff;--brand:#155eef;--brand-soft:#eaf1ff;--navy:#0c1f3d;--green:#0e8a5f;--amber:#b25e00;--radius:16px;--shadow:0 10px 30px rgba(15,36,72,.06)}',
  '*{box-sizing:border-box}html{scroll-behavior:smooth}',
  'body{margin:0;background:var(--bg);color:var(--ink);font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',\'PingFang SC\',\'Hiragino Sans GB\',\'Microsoft YaHei\',\'Noto Sans CJK SC\',sans-serif;font-size:14px;line-height:1.65;-webkit-font-smoothing:antialiased}',
  'a{color:var(--brand);text-decoration:none}',
  'h1,h2,h3{margin:0;line-height:1.3;font-weight:700}h2{font-size:21px}',
  '.shell{max-width:1180px;margin:0 auto;padding:0 24px 56px}',
  '.topbar{background:var(--navy);color:#c8d8f2;font-size:12px;letter-spacing:.02em}',
  '.topbar .inner{max-width:1180px;margin:0 auto;padding:9px 24px;display:flex;justify-content:space-between;gap:14px;flex-wrap:wrap}',
  '.hero{margin-top:22px;border-radius:22px;padding:30px 32px 26px;color:#fff;background:radial-gradient(circle at 92% 10%,rgba(100,170,255,.42),transparent 35%),linear-gradient(135deg,#0b1e3b 0%,#123663 58%,#165699 100%);box-shadow:0 18px 44px rgba(11,31,62,.22);position:relative;overflow:hidden}',
  '.hero.hero-amber{background:radial-gradient(circle at 92% 10%,rgba(255,196,90,.32),transparent 35%),linear-gradient(135deg,#211a0c 0%,#493616 58%,#75561f 100%)}',
  '.hero.hero-green{background:radial-gradient(circle at 92% 10%,rgba(80,230,190,.28),transparent 35%),linear-gradient(135deg,#09211f 0%,#123c37 58%,#1a6053 100%)}',
  '.hero-top{display:flex;justify-content:space-between;gap:24px;align-items:flex-start;flex-wrap:wrap}',
  '.eyebrow{font-size:12px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#9dc4ff;margin-bottom:8px}',
  '.hero h1{font-size:30px;letter-spacing:-.01em;max-width:830px}',
  '.hero-sub{margin:8px 0 0;color:#c9dcf9;font-size:14px}',
  '.hero-side{display:flex;flex-direction:column;align-items:flex-end;gap:10px;max-width:420px}',
  '.health-pill{display:inline-flex;align-items:center;gap:8px;padding:8px 14px;border-radius:999px;font-weight:700;font-size:13px;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.1);color:#fff;line-height:1.45}',
  '.health-pill .dot{width:9px;height:9px;border-radius:50%;display:inline-block;background:#8ec5ff;flex:0 0 auto}.hero-amber .dot{background:#ffd177}.hero-green .dot{background:#62e5ba}',
  '.meta-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;margin-top:24px}',
  '.meta-item{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.12);border-radius:12px;padding:10px 12px;min-height:58px}',
  '.meta-label{font-size:11px;color:#a9c7ee;letter-spacing:.04em;margin-bottom:2px}.meta-value{font-size:13px;font-weight:600;color:#fff;word-break:break-word}',
  '.banner{margin-top:16px;border-radius:12px;padding:11px 14px;font-size:13px;display:flex;gap:9px;align-items:flex-start}',
  '.banner.synthetic{background:#fff6df;border:1px solid #f0d28f;color:#784b00}.banner.info{background:#edf4ff;border:1px solid #cfe0fd;color:#264c82}',
  '.section{margin-top:24px}.panel{background:var(--card);border:1px solid var(--line);border-radius:var(--radius);box-shadow:var(--shadow);padding:22px 24px}',
  '.section-head{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;margin-bottom:14px;flex-wrap:wrap}.section-head p{color:var(--muted);font-size:13px;margin:4px 0 0}',
  '.section-kicker{font-size:11px;font-weight:700;letter-spacing:.12em;color:var(--brand);text-transform:uppercase;margin-bottom:4px}',
  '.kpi-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px}',
  '.kpi{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:15px 16px;box-shadow:var(--shadow);min-height:100px;display:flex;flex-direction:column;justify-content:space-between}',
  '.kpi-label{font-size:12px;color:var(--muted);font-weight:600}.kpi-value{font-size:24px;font-weight:750;letter-spacing:-.02em;color:var(--ink);margin-top:6px;word-break:break-word}.kpi-note{font-size:11px;color:var(--muted)}',
  '.summary-text{font-size:14px;color:#2b3a55;background:#f8faff;border:1px solid #e3ecfa;border-radius:12px;padding:13px 15px;margin-top:14px}',
  '.table-wrap{overflow-x:auto;border:1px solid var(--line);border-radius:12px}table{width:100%;border-collapse:collapse;font-size:13px}th{background:#f6f8fc;color:#50617b;text-align:left;font-size:11px;font-weight:700;letter-spacing:.05em;padding:10px 12px;border-bottom:1px solid var(--line);white-space:nowrap}td{padding:10px 12px;border-bottom:1px solid #edf1f7;vertical-align:top}tr:last-child td{border-bottom:0}',
  '.badge{display:inline-flex;align-items:center;gap:4px;font-size:11px;font-weight:650;padding:2px 8px;border-radius:999px;background:#eef3fb;color:#39527a;white-space:nowrap}.badge.amber{background:#fff1dc;color:#8e4c00}.badge.blue{background:var(--brand-soft);color:#1248b5}.badge.gray{background:#eef1f6;color:#53627b}',
  '.sub{display:block;font-size:11px;color:var(--muted);margin-top:3px;word-break:break-word}',
  'code.inline{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;background:#f1f5fb;border:1px solid #e3ebf5;border-radius:5px;padding:1px 5px;word-break:break-word}',
  '.empty{border:1px dashed #cbd8eb;border-radius:12px;padding:18px;text-align:center;color:var(--muted);background:#fbfdff}',
  '.legend{margin:0 0 14px;color:#50617b;font-size:12px;background:#f8faff;border:1px solid #e3ecfa;border-radius:10px;padding:9px 12px}',
  '.pages-stack{display:flex;flex-direction:column;gap:22px}',
  '.page-card{border:1px solid var(--line);border-radius:14px;background:#f8fafc;padding:14px;box-shadow:var(--shadow)}',
  '.page-card-head{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px}',
  '.page-title{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.page-index{font-weight:700;font-size:14px}',
  '.page-meta{font-size:12px;color:var(--muted)}',
  '.paper-frame{background:#e8edf5;border-radius:8px;padding:12px;overflow:hidden}',
  '.paper-svg{display:block;width:100%;height:auto;background:transparent;border-radius:2px;box-shadow:0 8px 22px rgba(15,36,72,.18);font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',\'PingFang SC\',\'Hiragino Sans GB\',\'Microsoft YaHei\',\'Noto Sans CJK SC\',sans-serif}',
  '.notice-list{margin:0;padding-left:18px;color:#3d4c66;font-size:13px;display:flex;flex-direction:column;gap:6px}.notice-list li::marker{color:var(--amber)}',
  '.footer{margin-top:26px;padding:16px 2px 0;color:var(--muted);font-size:12px;display:flex;justify-content:space-between;gap:14px;flex-wrap:wrap}',
  '@media(max-width:760px){.paper-frame{overflow-x:auto;-webkit-overflow-scrolling:touch}.paper-svg{min-width:560px}}',
  '@media(max-width:620px){.shell{padding:0 14px 40px}.topbar .inner{padding:8px 14px}.hero{padding:22px 18px;border-radius:16px}.hero h1{font-size:25px}.panel{padding:16px}.meta-grid{grid-template-columns:1fr 1fr}.kpi-grid{grid-template-columns:1fr 1fr}.page-card{padding:10px}.paper-frame{padding:8px}}',
  '@media print{.topbar{display:none}body{background:#fff;font-size:11px}.shell{max-width:100%;padding:0}.hero{border-radius:0;box-shadow:none}.panel,.kpi,.page-card{box-shadow:none}.page-card,.kpi{break-inside:avoid}.paper-frame{background:#fff;padding:0}.paper-svg{min-width:0;box-shadow:none}a{color:inherit}}'
].join('\n');

function num(value) { return fmtNum(value); }
function attr(value) { return esc(value); }

function formatSystem(system, t) {
  if (system === null || system === undefined) return t('formPreview.meta.notAvailable');
  if (typeof system === 'string') return system;
  if (typeof system !== 'object' || Array.isArray(system)) return t('formPreview.meta.notAvailable');
  const parts = [];
  for (const key of ['sid', 'client', 'sapVersion', 'abapRelease']) {
    const value = system[key];
    if (value !== undefined && value !== null && String(value).trim() !== '') parts.push(String(value));
  }
  return parts.length ? parts.join(' · ') : t('formPreview.meta.notAvailable');
}

function anchorFor(align) { return align === 'center' ? 'middle' : (align === 'right' ? 'end' : 'start'); }
function xFor(align, left, width) { return align === 'center' ? left + width / 2 : (align === 'right' ? left + width : left); }

function effectiveBox(item) {
  if (item.kind === 'table') {
    return { x: item.x, y: item.y, w: Math.max(item.w, item.tableLayout.tableWidthMm), h: Math.max(item.h, item.tableLayout.tableHeightMm) };
  }
  return { x: item.x, y: item.y, w: item.w, h: item.h };
}

function textElements(lines, options) {
  let out = '';
  for (let i = 0; i < lines.length; i++) {
    if (!lines[i]) continue;
    const ty = options.y + options.fontSizeMm * 0.9 + i * options.lineHeightMm;
    out += '<text x="' + num(options.x) + '" y="' + num(ty) + '" font-size="' + num(options.fontSizeMm) + '" font-weight="' + (options.bold ? '700' : '400') + '" font-style="' + (options.italic ? 'italic' : 'normal') + '" text-anchor="' + options.anchor + '" fill="' + attr(options.fill) + '" xml:space="preserve">' + esc(lines[i]) + '</text>';
  }
  return out;
}

function renderTable(item) {
  const style = item.style;
  const tl = item.tableLayout;
  const x0 = item.x;
  const y0 = item.y;
  const rh = tl.rowHeightMm;
  const widths = tl.columnWidthsMm;
  const columns = item.columns;
  const rows = item.displayRows;
  const n = columns.length;
  const totalW = tl.tableWidthMm;
  const totalH = tl.tableHeightMm;
  const fontSizeMm = style.fontSizePt * 0.352778;
  let content = '';
  content += '<rect x="' + num(x0) + '" y="' + num(y0) + '" width="' + num(totalW) + '" height="' + num(rh) + '" fill="' + attr(style.headerFill) + '" stroke="none" />';
  let boundaries = [x0];
  let acc = x0;
  for (const width of widths) { acc += width; boundaries.push(acc); }
  if (style.stroke !== 'none') {
    const grid = ' stroke="' + attr(style.stroke) + '" stroke-width="' + num(style.strokeWidthMm) + '"';
    for (let ci = 1; ci < n; ci++) {
      content += '<line x1="' + num(boundaries[ci]) + '" y1="' + num(y0) + '" x2="' + num(boundaries[ci]) + '" y2="' + num(y0 + totalH) + '"' + grid + ' />';
    }
    for (let ri = 1; ri <= rows.length; ri++) {
      const ly = y0 + rh * ri;
      content += '<line x1="' + num(x0) + '" y1="' + num(ly) + '" x2="' + num(x0 + totalW) + '" y2="' + num(ly) + '"' + grid + ' />';
    }
  }
  for (let ci = 0; ci < n; ci++) {
    const col = columns[ci];
    const left = boundaries[ci];
    const width = widths[ci];
    const pad = Math.min(1.2, width * 0.2);
    const tx = xFor(col.align, left + pad, Math.max(0, width - pad * 2));
    const ty = y0 + rh / 2 + fontSizeMm * 0.35;
    content += '<text x="' + num(tx) + '" y="' + num(ty) + '" font-size="' + num(fontSizeMm) + '" font-weight="700" text-anchor="' + anchorFor(col.align) + '" fill="' + attr(style.headerColor) + '" xml:space="preserve">' + esc(col.label) + '</text>';
  }
  for (let ri = 0; ri < rows.length; ri++) {
    for (let ci = 0; ci < n; ci++) {
      const value = rows[ri][ci];
      if (value === '') continue;
      const col = columns[ci];
      const left = boundaries[ci];
      const width = widths[ci];
      const pad = Math.min(1.2, width * 0.2);
      const tx = xFor(col.align, left + pad, Math.max(0, width - pad * 2));
      const ty = y0 + rh * (ri + 1) + rh / 2 + fontSizeMm * 0.35;
      content += '<text x="' + num(tx) + '" y="' + num(ty) + '" font-size="' + num(fontSizeMm) + '" font-weight="' + (style.bold ? '700' : '400') + '" font-style="' + (style.italic ? 'italic' : 'normal') + '" text-anchor="' + anchorFor(col.align) + '" fill="' + attr(style.color) + '" xml:space="preserve">' + esc(value) + '</text>';
    }
  }
  if (style.stroke !== 'none') {
    content += '<rect x="' + num(x0) + '" y="' + num(y0) + '" width="' + num(totalW) + '" height="' + num(totalH) + '" fill="none" stroke="' + attr(style.stroke) + '" stroke-width="' + num(style.strokeWidthMm) + '" />';
  }
  return content;
}

function renderItemSvg(item) {
  const style = item.style;
  const fontSizeMm = style.fontSizePt * 0.352778;
  let body = '';
  if (item.kind === 'text' || item.kind === 'field') {
    const rawText = item.kind === 'field' ? item.display : item.text;
    const lines = String(rawText).split(/\r?\n/);
    const anchor = anchorFor(style.align);
    const x = xFor(style.align, item.x, item.w);
    body = textElements(lines, {
      x, y: item.y, fontSizeMm, lineHeightMm: fontSizeMm * 1.35, anchor,
      fill: style.color, bold: style.bold, italic: style.italic
    });
  } else if (item.kind === 'rect') {
    body = '<rect x="' + num(item.x) + '" y="' + num(item.y) + '" width="' + num(item.w) + '" height="' + num(item.h) + '" fill="' + attr(style.fill) + '" stroke="' + attr(style.stroke) + '" stroke-width="' + num(style.strokeWidthMm) + '" />';
  } else if (item.kind === 'line') {
    const dash = style.dash === 'dashed' ? ' stroke-dasharray="1.5 1"' : (style.dash === 'dotted' ? ' stroke-dasharray="0.4 0.9"' : '');
    body = '<line x1="' + num(item.x) + '" y1="' + num(item.y) + '" x2="' + num(item.x + item.w) + '" y2="' + num(item.y + item.h) + '" stroke="' + attr(style.stroke) + '" stroke-width="' + num(style.strokeWidthMm) + '" stroke-linecap="round"' + dash + ' />';
  } else if (item.kind === 'table') {
    body = renderTable(item);
  }
  const missingAttr = item.kind === 'field' ? ' data-missing="' + (item.missing ? 'true' : 'false') + '"' : '';
  return '<g data-item-id="' + attr(item.id) + '" data-kind="' + item.kind + '"' + missingAttr + '>' + body + '</g>';
}

function cropMarks(width, height) {
  const inner = 1.2;
  const outer = 3.4;
  const segments = [
    [-outer, 0, -inner, 0], [0, -outer, 0, -inner],
    [width + inner, 0, width + outer, 0], [width, -outer, width, -inner],
    [-outer, height, -inner, height], [0, height + inner, 0, height + outer],
    [width + inner, height, width + outer, height], [width, height + inner, width, height + outer]
  ];
  return segments.map((s) => '<line x1="' + num(s[0]) + '" y1="' + num(s[1]) + '" x2="' + num(s[2]) + '" y2="' + num(s[3]) + '" stroke="#94a3b8" stroke-width="0.2" />').join('');
}

export function renderPageSvg(report, page, pageItems, t) {
  const totalPages = report.pages.length;
  const width = page.widthMm;
  const height = page.heightMm;
  let minX = 0;
  let minY = 0;
  let maxX = width;
  let maxY = height;
  for (const item of pageItems) {
    const box = effectiveBox(item);
    minX = Math.min(minX, box.x);
    minY = Math.min(minY, box.y);
    maxX = Math.max(maxX, box.x + box.w);
    maxY = Math.max(maxY, box.y + box.h);
  }
  const bleed = 4;
  const viewX = minX - bleed;
  const viewY = minY - bleed;
  const viewW = (maxX - minX) + bleed * 2;
  const viewH = (maxY - minY) + bleed * 2;
  const background = page.background === 'white' ? '#ffffff' : page.background;
  const margins = page.marginsMm;
  let svg = '<svg xmlns="http://www.w3.org/2000/svg" class="paper-svg" viewBox="' + [viewX, viewY, viewW, viewH].map(num).join(' ') + '" role="img" aria-label="' + attr(t('formPreview.page.aria', { page: page.index, total: totalPages, width: num(width), height: num(height) })) + '" data-page="' + page.index + '" data-page-count="' + totalPages + '">';
  svg += '<title>' + esc(t('formPreview.page.aria', { page: page.index, total: totalPages, width: num(width), height: num(height) })) + '</title>';
  svg += '<rect x="0" y="0" width="' + num(width) + '" height="' + num(height) + '" fill="' + attr(background) + '" data-role="paper" />';
  svg += '<rect x="' + num(margins.left) + '" y="' + num(margins.top) + '" width="' + num(width - margins.left - margins.right) + '" height="' + num(height - margins.top - margins.bottom) + '" fill="none" stroke="#93c5fd" stroke-width="0.25" stroke-dasharray="1.2 1.2" data-role="printable-guide" />';
  svg += '<g data-role="crop-marks" stroke-linecap="round">' + cropMarks(width, height) + '</g>';
  const geometryCodes = ['ITEM_OUTSIDE_PAGE', 'ITEM_OUTSIDE_PRINTABLE_AREA', 'TABLE_COLUMN_OVERFLOW', 'TABLE_ROW_OVERFLOW'];
  for (const item of pageItems) svg += renderItemSvg(item);
  for (const item of pageItems) {
    const hits = item.warningCodes.filter((code) => geometryCodes.includes(code));
    if (!hits.length) continue;
    const box = effectiveBox(item);
    const color = hits.includes('ITEM_OUTSIDE_PAGE') ? '#dc2626' : '#d97706';
    svg += '<rect x="' + num(box.x) + '" y="' + num(box.y) + '" width="' + num(box.w) + '" height="' + num(box.h) + '" fill="none" stroke="' + color + '" stroke-width="0.5" stroke-dasharray="2 1.2" data-warning-marker="' + attr(hits.join(' ')) + '" />';
  }
  if (!pageItems.length) {
    svg += '<text x="' + num(width / 2) + '" y="' + num(height / 2) + '" font-size="5" fill="#94a3b8" text-anchor="middle">' + esc(t('formPreview.page.emptySvg')) + '</text>';
  }
  const headerY = margins.top >= 8 ? margins.top / 2 + 1 : 3.5;
  const footerY = (height - margins.bottom) >= 8 ? height - margins.bottom / 2 + 1 : height - 3.5;
  svg += '<text x="' + num(margins.left) + '" y="' + num(headerY) + '" font-size="2.8" fill="#64748b" data-role="page-header">' + esc(report.form.title) + '</text>';
  svg += '<text x="' + num(width - margins.right) + '" y="' + num(headerY) + '" font-size="2.8" fill="#64748b" text-anchor="end" data-role="page-header">' + esc(t(SKILL_KEYS[report.skill].label)) + '</text>';
  const footerText = t('formPreview.page.footer', { page: page.index, total: totalPages, offline: t('formPreview.page.offline') });
  svg += '<text x="' + num(margins.left) + '" y="' + num(footerY) + '" font-size="2.6" fill="#64748b" data-role="page-footer">' + esc(footerText) + '</text>';
  const rightFooter = report.snapshot.synthetic ? t('formPreview.page.syntheticTag') + ' · ' + report.form.name : report.form.name;
  svg += '<text x="' + num(width - margins.right) + '" y="' + num(footerY) + '" font-size="2.6" fill="#64748b" text-anchor="end" data-role="page-footer">' + esc(rightFooter) + '</text>';
  svg += '</svg>';
  return svg;
}

function cellHtml(cell) {
  if (cell && typeof cell === 'object') {
    const hasBadge = cell.badge || cell.tone;
    const badge = hasBadge ? '<span class="badge ' + attr(cell.tone || '') + '">' + esc(cell.badge !== undefined ? cell.badge : (cell.text !== undefined ? cell.text : '')) + '</span>' : '';
    let text = '';
    if (!hasBadge) {
      const raw = cell.text === undefined || cell.text === null ? '' : cell.text;
      text = cell.mono ? '<code class="inline">' + esc(raw) + '</code>' : esc(raw);
    }
    const sub = cell.sub ? '<span class="sub">' + esc(cell.sub) + '</span>' : '';
    return badge + text + sub;
  }
  return cell === null || cell === undefined ? '' : esc(cell);
}

function renderTableSection(section, t) {
  const columns = section.columns || [];
  const rows = section.rows || [];
  if (!rows.length) return '<div class="empty">' + esc(section.emptyText || t('reports.shell.empty')) + '</div>';
  const head = columns.map((c) => '<th>' + esc(c.label) + '</th>').join('');
  const body = rows.map((row) => '<tr>' + columns.map((c, ci) => '<td>' + cellHtml(row[ci]) + '</td>').join('') + '</tr>').join('');
  return '<div class="table-wrap"><table><thead><tr>' + head + '</tr></thead><tbody>' + body + '</tbody></table></div>';
}

function renderPagesSection(report, t) {
  const byId = new Map(report.items.map((item) => [item.id, item]));
  const cards = report.pages.map((page) => {
    const pageItems = (page.itemIds || []).map((id) => byId.get(id)).filter(Boolean);
    const warningCount = report.warnings.filter((warning) => warning.page === page.index).length;
    const paper = page.size === null ? t('formPreview.customSize') : page.size;
    const svg = renderPageSvg(report, page, pageItems, t);
    let meta = t('formPreview.page.dims', { width: num(page.widthMm), height: num(page.heightMm) }) + ' · ' + t('formPreview.page.items', { count: page.itemCount });
    if (warningCount) meta += ' · ' + t('formPreview.page.warnings', { count: warningCount });
    return '<article class="page-card" id="preview-page-' + page.index + '" data-page="' + page.index + '">'
      + '<div class="page-card-head"><div class="page-title"><span class="page-index">' + esc(t('formPreview.page.no', { page: page.index, total: report.pages.length })) + '</span>'
      + '<span class="badge blue">' + esc(paper) + '</span><span class="badge gray">' + esc(t(ORIENTATION_KEYS[page.orientation])) + '</span></div>'
      + '<div class="page-meta">' + esc(meta) + '</div></div>'
      + '<div class="paper-frame">' + svg + '</div></article>';
  }).join('');
  return '<p class="legend">' + esc(t('formPreview.legend.guide')) + '</p><div class="pages-stack">' + cards + '</div>';
}

function renderSection(section, index, report, t) {
  const n = String(index + 1).padStart(2, '0');
  let content = '';
  if (section.kind === 'table') content = renderTableSection(section, t);
  else if (section.kind === 'pages') content = report.pages.length && report.items.length ? renderPagesSection(report, t) : '<div class="empty">' + esc(section.emptyText || t('reports.shell.empty')) + '</div>';
  else if (section.kind === 'list') {
    const items = section.items || [];
    content = items.length ? '<ul class="notice-list">' + items.map((item) => '<li>' + esc(typeof item === 'string' ? item : item.text) + '</li>').join('') + '</ul>' : '<div class="empty">' + esc(section.emptyText || t('reports.shell.empty')) + '</div>';
  } else if (section.kind === 'paragraph') {
    const paras = section.paragraphs || [];
    content = paras.length ? '<div class="paragraphs">' + paras.map((p) => '<p>' + esc(p) + '</p>').join('') + '</div>' : '<div class="empty">' + esc(section.emptyText || t('reports.shell.empty')) + '</div>';
  } else {
    content = '<div class="empty">' + esc(section.emptyText || t('reports.shell.empty')) + '</div>';
  }
  return '<section class="section panel" id="' + attr(section.id || ('section-' + (index + 1))) + '"><div class="section-head"><div><div class="section-kicker">' + n + '</div><h2>' + esc(section.title) + '</h2>' + (section.description ? '<p>' + esc(section.description) + '</p>' : '') + '</div></div>' + content + '</section>';
}

export function renderFormPreviewHtml(report, t, { generatedAt = report.generatedAt, version = REPORT_VERSION } = {}) {
  const snap = report.snapshot || {};
  const tone = ['amber', 'green'].includes(report.tone) ? report.tone : '';
  const meta = [
    [t('formPreview.meta.snapshotId'), snap.id || t('formPreview.meta.notAvailable')],
    [t('formPreview.meta.source'), snap.source || t('formPreview.meta.notAvailable')],
    [t('formPreview.meta.capturedAt'), snap.capturedAt || t('formPreview.meta.notAvailable')],
    [t('formPreview.meta.system'), formatSystem(snap.system, t)],
    [t('formPreview.meta.generatedAt'), generatedAt]
  ];
  const metaHtml = meta.map(([k, v]) => '<div class="meta-item"><div class="meta-label">' + esc(k) + '</div><div class="meta-value">' + esc(v) + '</div></div>').join('');
  const bannerSynthetic = snap.synthetic ? '<div class="banner synthetic"><span>!</span><span>' + esc(t('formPreview.notices.synthetic')) + '</span></div>' : '';
  const bannerReadOnly = '<div class="banner info"><span>i</span><span>' + esc(t('formPreview.notices.readOnly')) + '</span></div>';
  const kpis = (report.kpis || []).map((k) => '<div class="kpi"><div class="kpi-label">' + esc(k.label) + '</div><div class="kpi-value">' + esc(k.value) + '</div>' + (k.note ? '<div class="kpi-note">' + esc(k.note) + '</div>' : '') + '</div>').join('');
  const sections = (report.sections || []).map((section, index) => renderSection(section, index, report, t)).join('');
  const notices = (report.notices || []).length
    ? '<ul class="notice-list">' + report.notices.map((n) => '<li>' + esc(n) + '</li>').join('') + '</ul>'
    : '<p class="empty">' + esc(t('reports.shell.noNotices')) + '</p>';
  const noticeIndex = (report.sections || []).length + 1;
  const fingerprint = snap.sha256 ? snap.sha256.slice(0, 16) : '—';
  const skillKeys = SKILL_KEYS[report.skill];
  return '<!doctype html>\n<html lang="' + esc(report.language || 'zh-CN') + '">\n<head>\n<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">\n<title>' + esc(report.title) + ' · ' + esc(report.id) + '</title>\n<meta name="generator" content="sap-agent-pack ' + esc(version) + '">\n<style>' + CSS + '</style>\n</head>\n<body>\n'
    + '<div class="topbar"><div class="inner"><span>' + esc(report.id) + ' · ' + esc(t('formPreview.topbar.kicker')) + ' · ' + esc(t('formPreview.topbar.language')) + '</span><span>' + esc(t('formPreview.meta.generatedAt')) + ': ' + esc(generatedAt) + '</span></div></div>\n'
    + '<main class="shell">\n'
    + '<header class="hero ' + (tone ? 'hero-' + tone : '') + '"><div class="hero-top"><div><div class="eyebrow">' + esc(t(skillKeys.eyebrow)) + '</div><h1>' + esc(report.title) + '</h1>' + (report.subtitle ? '<p class="hero-sub">' + esc(report.subtitle) + '</p>' : '') + '</div><div class="hero-side"><div class="health-pill"><span class="dot"></span>' + esc(report.verdict) + '</div></div></div><div class="meta-grid">' + metaHtml + '</div></header>\n'
    + bannerSynthetic + bannerReadOnly + '\n'
    + '<section class="section panel" id="summary"><div class="section-head"><div><div class="section-kicker">00</div><h2>' + esc(t('reports.shell.summary')) + '</h2></div></div><div class="kpi-grid">' + kpis + '</div>' + (report.summary ? '<div class="summary-text">' + esc(report.summary) + '</div>' : '') + '</section>\n'
    + sections + '\n'
    + '<section class="section panel" id="notices"><div class="section-head"><div><div class="section-kicker">' + String(noticeIndex).padStart(2, '0') + '</div><h2>' + esc(t('formPreview.noticesTitle')) + '</h2></div></div>' + notices + '</section>\n'
    + '<footer class="footer"><span>' + esc(t('formPreview.htmlFooter', { version })) + '</span><span>' + esc(t('formPreview.fingerprint')) + ': ' + esc(fingerprint) + '</span></footer>\n'
    + '</main>\n</body>\n</html>\n';
}

function mdEscape(value) {
  return String(value === null || value === undefined ? '' : value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function mdInline(value) {
  return mdEscape(value).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}
function mdCell(cell) {
  if (cell && typeof cell === 'object') {
    if (cell.badge !== undefined || cell.tone !== undefined) return mdInline(cell.badge !== undefined ? cell.badge : (cell.text !== undefined ? cell.text : ''));
    return mdInline(cell.text !== undefined && cell.text !== null ? cell.text : '');
  }
  return mdInline(cell);
}

export function renderFormPreviewMarkdown(report, t, { generatedAt = report.generatedAt, version = REPORT_VERSION } = {}) {
  const snap = report.snapshot || {};
  const skillKeys = SKILL_KEYS[report.skill];
  const out = [];
  out.push('# ' + mdEscape(report.title), '');
  out.push('- ' + t('formPreview.markdown.reportId') + ': ' + mdInline(report.id));
  out.push('- ' + t('formPreview.markdown.skill') + ': ' + mdInline(t(skillKeys.label)) + ' (' + report.skill + ')');
  out.push('- ' + t('formPreview.markdown.verdict') + ': ' + mdInline(report.verdict));
  const shaPart = snap.sha256 ? t('formPreview.markdown.sha', { sha: snap.sha256.slice(0, 16) }) : '';
  out.push('- ' + t('formPreview.markdown.snapshotLine', {
    id: mdInline(snap.id || t('formPreview.meta.notAvailable')),
    source: mdInline(snap.source || t('formPreview.meta.notAvailable')),
    capturedAt: mdInline(snap.capturedAt || t('formPreview.meta.notAvailable')),
    sha: shaPart
  }));
  out.push('- ' + t('formPreview.markdown.generated', { generatedAt, version }), '');
  if (snap.synthetic) out.push('> ' + t('formPreview.notices.synthetic'), '');
  out.push('> ' + t('formPreview.notices.readOnly'), '');
  if (report.summary) out.push(report.summary, '');
  if (Array.isArray(report.kpis) && report.kpis.length) {
    out.push('## ' + t('formPreview.markdown.kpis'), '');
    out.push('| ' + t('formPreview.markdown.metric') + ' | ' + t('formPreview.markdown.value') + ' | ' + t('formPreview.markdown.note') + ' |', '| --- | --- | --- |');
    for (const k of report.kpis) out.push('| ' + mdInline(k.label) + ' | ' + mdInline(k.value) + ' | ' + mdInline(k.note) + ' |');
    out.push('');
  }
  for (const section of report.sections || []) {
    out.push('## ' + mdEscape(section.title), '');
    if (section.description) out.push(mdEscape(section.description), '');
    if (section.kind === 'table') {
      const cols = section.columns || [];
      if (!(section.rows || []).length) out.push('_' + mdEscape(section.emptyText || '') + '_', '');
      else {
        out.push('| ' + cols.map((c) => mdInline(c.label)).join(' | ') + ' |', '| ' + cols.map(() => '---').join(' | ') + ' |');
        for (const row of section.rows) out.push('| ' + cols.map((_, i) => mdCell(row[i])).join(' | ') + ' |');
        out.push('');
      }
    } else if (section.kind === 'pages') {
      if (!report.pages.length) out.push('_' + mdEscape(section.emptyText || '') + '_', '');
      else {
        out.push(mdEscape(t('formPreview.markdown.svgInHtml')), '');
        for (const page of report.pages) {
          const paper = page.size === null ? t('formPreview.customSize') : page.size;
          out.push('### ' + mdEscape(t('formPreview.markdown.pageSummary', {
            page: page.index, total: report.pages.length, paper, orientation: t(ORIENTATION_KEYS[page.orientation]),
            width: num(page.widthMm), height: num(page.heightMm), items: page.itemCount
          })), '');
          out.push('- ' + t('formPreview.markdown.pageMargins', {
            top: num(page.marginsMm.top), right: num(page.marginsMm.right), bottom: num(page.marginsMm.bottom), left: num(page.marginsMm.left), background: page.background
          }));
          const pageWarnings = report.warnings.filter((warning) => warning.page === page.index);
          out.push('- ' + t('formPreview.markdown.pageWarnings', { codes: pageWarnings.length ? pageWarnings.map((warning) => warning.code).join(', ') : t('formPreview.sections.warnings.empty') }), '');
        }
      }
    } else if (section.kind === 'list') {
      const items = section.items || [];
      if (!items.length) out.push('_' + mdEscape(section.emptyText || '') + '_', '');
      else out.push(...items.map((it) => '- ' + mdEscape(typeof it === 'string' ? it : it.text)), '');
    } else if (section.kind === 'paragraph') {
      const paras = section.paragraphs || [];
      if (!paras.length) out.push('_' + mdEscape(section.emptyText || '') + '_', '');
      else out.push(...paras.flatMap((p) => [mdEscape(p), '']));
    }
  }
  out.push('## ' + mdEscape(t('formPreview.noticesTitle')), '');
  if ((report.notices || []).length) out.push(...report.notices.map((n) => '- ' + mdEscape(n)));
  else out.push('- ' + mdEscape(t('reports.shell.noNotices')));
  out.push('');
  return out.join('\n');
}
