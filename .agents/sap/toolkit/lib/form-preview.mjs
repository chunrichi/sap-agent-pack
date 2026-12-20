// form-preview.mjs — 离线打印布局预览核心（smartform-preview / adobe-preview 共用）：
// 校验布局快照、自动归页、字段替换、表格布局、越界/溢出/缺数据警告与报告摘要；不连接 SAP、不产出 PDF。
import { CliError } from './report-cli.mjs';

export const SKILLS = ['smartform-preview', 'adobe-preview'];
export const ITEM_KINDS = ['text', 'field', 'table', 'line', 'rect'];
export const ORIENTATIONS = ['portrait', 'landscape'];
export const ALIGNMENTS = ['left', 'center', 'right'];
export const DASHES = ['solid', 'dashed', 'dotted'];
export const PAGE_SIZES = {
  A4: { widthMm: 210, heightMm: 297 },
  A5: { widthMm: 148, heightMm: 210 },
  LETTER: { widthMm: 215.9, heightMm: 279.4 }
};
export const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$/;
export const FIELD_NAME = /^[A-Za-z_][A-Za-z0-9_.-]{0,79}$/;
export const MAX_PAGES = 50;
export const MAX_ITEMS = 500;
export const MAX_TABLE_COLUMNS = 12;
export const MAX_TABLE_ROWS = 200;
export const MAX_TEXT_LENGTH = 2000;
export const MAX_CELL_LENGTH = 500;
export const EPS = 0.01;
export const DEFAULT_MARGINS = { top: 15, right: 12, bottom: 15, left: 12 };

export const WARNING_CODES = [
  'MISSING_SAMPLE_DATA', 'TABLE_NO_ROWS', 'TABLE_COLUMN_OVERFLOW', 'TABLE_ROW_OVERFLOW',
  'ITEM_OUTSIDE_PRINTABLE_AREA', 'ITEM_OUTSIDE_PAGE', 'EMPTY_PAGE'
];

export const KIND_KEYS = {
  text: 'formPreview.kinds.text', field: 'formPreview.kinds.field', table: 'formPreview.kinds.table',
  line: 'formPreview.kinds.line', rect: 'formPreview.kinds.rect'
};
export const ORIENTATION_KEYS = { portrait: 'formPreview.orientations.portrait', landscape: 'formPreview.orientations.landscape' };
export const ALIGN_KEYS = { left: 'formPreview.style.alignLeft', center: 'formPreview.style.alignCenter', right: 'formPreview.style.alignRight' };
export const WARNING_KEYS = {
  ITEM_OUTSIDE_PAGE: 'formPreview.warnings.ITEM_OUTSIDE_PAGE',
  ITEM_OUTSIDE_PRINTABLE_AREA: 'formPreview.warnings.ITEM_OUTSIDE_PRINTABLE_AREA',
  TABLE_COLUMN_OVERFLOW: 'formPreview.warnings.TABLE_COLUMN_OVERFLOW',
  TABLE_ROW_OVERFLOW: 'formPreview.warnings.TABLE_ROW_OVERFLOW',
  MISSING_SAMPLE_DATA: 'formPreview.warnings.MISSING_SAMPLE_DATA',
  EMPTY_PAGE: 'formPreview.warnings.EMPTY_PAGE',
  TABLE_NO_ROWS: 'formPreview.warnings.TABLE_NO_ROWS'
};
export const SKILL_KEYS = {
  'smartform-preview': {
    reportTitle: 'formPreview.skills.smartform-preview.reportTitle',
    eyebrow: 'formPreview.skills.smartform-preview.eyebrow',
    label: 'formPreview.skills.smartform-preview.label',
    subtitle: 'formPreview.skills.smartform-preview.subtitle',
    boundary: 'formPreview.skills.smartform-preview.boundary',
    limitations: 'formPreview.skills.smartform-preview.limitations'
  },
  'adobe-preview': {
    reportTitle: 'formPreview.skills.adobe-preview.reportTitle',
    eyebrow: 'formPreview.skills.adobe-preview.eyebrow',
    label: 'formPreview.skills.adobe-preview.label',
    subtitle: 'formPreview.skills.adobe-preview.subtitle',
    boundary: 'formPreview.skills.adobe-preview.boundary',
    limitations: 'formPreview.skills.adobe-preview.limitations'
  }
};

const PAGE_KEYS = ['size', 'widthMm', 'heightMm', 'orientation', 'marginsMm', 'background'];
const MARGIN_KEYS = ['top', 'right', 'bottom', 'left'];
const STYLE_KEYS = ['fontSizePt', 'bold', 'italic', 'align', 'color', 'fill', 'stroke', 'strokeWidthMm', 'headerFill', 'headerColor', 'dash'];
const COLUMN_KEYS = ['label', 'key', 'widthMm', 'align'];
const COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const PLACEHOLDER_RE = /\{([A-Za-z_][A-Za-z0-9_.-]{0,79})\}/g;

function fail(code, message) { throw new CliError(code, message); }
function isPlainObject(value) { return !!value && typeof value === 'object' && !Array.isArray(value); }
function isNonEmptyString(value) { return typeof value === 'string' && value.trim().length > 0; }
function isNumber(value) { return typeof value === 'number' && Number.isFinite(value); }
function has(obj, key) { return Object.prototype.hasOwnProperty.call(obj, key); }
export function fmtNum(value) { return String(Number(Number(value).toFixed(2))); }
function isColor(value) { return typeof value === 'string' && COLOR_RE.test(value); }
function isColorOrNone(value) { return value === 'none' || isColor(value); }

function checkPageRaw(raw, where) {
  if (!isPlainObject(raw)) fail('INVALID_PAGE', where + ' 必须是对象');
  for (const key of Object.keys(raw)) {
    if (!PAGE_KEYS.includes(key)) fail('INVALID_PAGE', where + ' 含未知字段: ' + key);
  }
  if (has(raw, 'marginsMm')) {
    if (!isPlainObject(raw.marginsMm)) fail('INVALID_PAGE', where + '.marginsMm 必须是对象');
    for (const key of Object.keys(raw.marginsMm)) {
      if (!MARGIN_KEYS.includes(key)) fail('INVALID_PAGE', where + '.marginsMm 含未知字段: ' + key);
    }
  }
}

function normalizePage(raw, where) {
  checkPageRaw(raw, where);
  let size = null;
  let widthMm;
  let heightMm;
  let orientation;
  const hasW = has(raw, 'widthMm');
  const hasH = has(raw, 'heightMm');
  if (hasW !== hasH) fail('INVALID_PAGE', where + ': widthMm 与 heightMm 必须同时提供');
  if (hasW) {
    if (has(raw, 'size')) fail('INVALID_PAGE', where + ': size 与 widthMm/heightMm 只能提供一种');
    widthMm = raw.widthMm;
    heightMm = raw.heightMm;
    if (!isNumber(widthMm) || widthMm < 20 || widthMm > 2000) fail('INVALID_PAGE', where + '.widthMm 必须是 20–2000 之间的数字（mm）');
    if (!isNumber(heightMm) || heightMm < 20 || heightMm > 2000) fail('INVALID_PAGE', where + '.heightMm 必须是 20–2000 之间的数字（mm）');
    if (has(raw, 'orientation')) {
      if (!ORIENTATIONS.includes(raw.orientation)) fail('INVALID_PAGE', where + '.orientation 只能是 portrait 或 landscape');
      const derived = widthMm > heightMm ? 'landscape' : (widthMm < heightMm ? 'portrait' : null);
      if (derived && derived !== raw.orientation) fail('INVALID_PAGE', where + '.orientation 与 widthMm/heightMm 的宽高方向不一致');
      orientation = raw.orientation;
    } else {
      orientation = widthMm > heightMm ? 'landscape' : 'portrait';
    }
  } else {
    size = has(raw, 'size') ? raw.size : 'A4';
    if (typeof size !== 'string' || !Object.prototype.hasOwnProperty.call(PAGE_SIZES, size)) fail('INVALID_PAGE', where + '.size 只支持 A4、A5、LETTER');
    orientation = has(raw, 'orientation') ? raw.orientation : 'portrait';
    if (!ORIENTATIONS.includes(orientation)) fail('INVALID_PAGE', where + '.orientation 只能是 portrait 或 landscape');
    const preset = PAGE_SIZES[size];
    widthMm = orientation === 'landscape' ? preset.heightMm : preset.widthMm;
    heightMm = orientation === 'landscape' ? preset.widthMm : preset.heightMm;
  }
  const rawMargins = has(raw, 'marginsMm') ? raw.marginsMm : {};
  const marginsMm = {};
  for (const key of MARGIN_KEYS) {
    const value = has(rawMargins, key) ? rawMargins[key] : DEFAULT_MARGINS[key];
    if (!isNumber(value) || value < 0 || value > 1000) fail('INVALID_PAGE', where + '.marginsMm.' + key + ' 必须是 0–1000 之间的数字（mm）');
    marginsMm[key] = value;
  }
  if (widthMm - marginsMm.left - marginsMm.right <= 0 || heightMm - marginsMm.top - marginsMm.bottom <= 0) {
    fail('INVALID_PAGE', where + ': 页边距必须小于页面尺寸并留下可打印区域');
  }
  let background = '#ffffff';
  if (has(raw, 'background')) {
    if (raw.background !== 'white' && !isColor(raw.background)) fail('INVALID_PAGE', where + '.background 仅支持 white 或 #RGB/#RRGGBB');
    background = raw.background;
  }
  return { size, orientation, widthMm, heightMm, marginsMm, background };
}

function resolvePages(snapshot) {
  if (has(snapshot, 'page') && !isPlainObject(snapshot.page)) fail('INVALID_PAGE', 'page 必须是对象');
  const baseRaw = has(snapshot, 'page') ? snapshot.page : {};
  checkPageRaw(baseRaw, 'page');
  const base = normalizePage(baseRaw, 'page');
  let pages = null;
  if (has(snapshot, 'pages')) {
    if (!Array.isArray(snapshot.pages)) fail('INVALID_PAGE', 'pages 必须是数组');
    if (snapshot.pages.length === 0) fail('EMPTY_PAGES', 'pages 不能为空数组；至少声明 1 页');
    if (snapshot.pages.length > MAX_PAGES) fail('INVALID_PAGE', 'pages 最多声明 ' + MAX_PAGES + ' 页');
    pages = snapshot.pages.map((entry, index) => {
      const where = 'pages[' + index + ']';
      checkPageRaw(entry, where);
      if ((has(entry, 'widthMm') || has(entry, 'heightMm')) && has(entry, 'size')) fail('INVALID_PAGE', where + ': size 与 widthMm/heightMm 只能提供一种');
      const merged = { ...baseRaw, ...entry };
      if (has(entry, 'widthMm') || has(entry, 'heightMm')) delete merged.size;
      if (has(entry, 'size')) { delete merged.widthMm; delete merged.heightMm; }
      if (has(baseRaw, 'marginsMm') || has(entry, 'marginsMm')) {
        merged.marginsMm = { ...(has(baseRaw, 'marginsMm') ? baseRaw.marginsMm : {}), ...(has(entry, 'marginsMm') ? entry.marginsMm : {}) };
      }
      return normalizePage(merged, where);
    });
  }
  return { base, pages };
}

function validateMeta(meta) {
  if (!isPlainObject(meta)) fail('INVALID_SNAPSHOT_META', '快照缺少 meta 对象');
  if (meta.synthetic !== true && meta.synthetic !== false) fail('INVALID_SNAPSHOT_META', 'meta.synthetic 必须显式填写 true 或 false');
  if (typeof meta.id !== 'string' || !SAFE_ID.test(meta.id.trim())) {
    fail('INVALID_SNAPSHOT_META', 'meta.id 需为 2–64 位字母、数字、点、下划线或连字符，且以字母或数字开头（用作布局 ID 与产物目录/文件名）');
  }
  if (!isNonEmptyString(meta.capturedAt)) fail('INVALID_SNAPSHOT_META', 'meta.capturedAt 必须是非空字符串');
  if (!isNonEmptyString(meta.source)) fail('INVALID_SNAPSHOT_META', 'meta.source 必须是非空字符串');
  let system = null;
  if (has(meta, 'system') && meta.system !== null && meta.system !== undefined) {
    if (typeof meta.system === 'string') {
      if (!meta.system.trim()) fail('INVALID_SNAPSHOT_META', 'meta.system 字符串不能为空');
      system = meta.system;
    } else if (isPlainObject(meta.system)) {
      system = meta.system;
    } else {
      fail('INVALID_SNAPSHOT_META', 'meta.system 只能是非空字符串或对象');
    }
  }
  return { id: meta.id.trim(), synthetic: meta.synthetic, capturedAt: meta.capturedAt.trim(), source: meta.source.trim(), system };
}

function validateForm(form) {
  if (!isPlainObject(form)) fail('INVALID_FORM', '快照缺少 form 对象');
  if (!isNonEmptyString(form.name) || form.name.length > 120) fail('INVALID_FORM', 'form.name 必须是 1–120 字符的非空字符串');
  if (!isNonEmptyString(form.title) || form.title.length > 200) fail('INVALID_FORM', 'form.title 必须是 1–200 字符的非空字符串');
  let description = null;
  if (has(form, 'description')) {
    if (!isNonEmptyString(form.description) || form.description.length > 1000) fail('INVALID_FORM', 'form.description 提供时必须是 1–1000 字符的非空字符串');
    description = form.description;
  }
  return { name: form.name, title: form.title, description };
}

function validateStyle(rawStyle, kind, index) {
  const raw = rawStyle === undefined ? {} : rawStyle;
  if (!isPlainObject(raw)) fail('INVALID_ITEM', 'items[' + index + '].style 必须是对象');
  for (const key of Object.keys(raw)) {
    if (!STYLE_KEYS.includes(key)) fail('INVALID_ITEM', 'items[' + index + '].style 含未知字段: ' + key);
  }
  const style = {
    fontSizePt: kind === 'table' ? 9 : 10,
    bold: false,
    italic: false,
    align: 'left',
    color: '#13233f',
    fill: 'none',
    stroke: kind === 'table' ? '#94a3b8' : '#13233f',
    strokeWidthMm: 0.3,
    headerFill: '#eef3fb',
    headerColor: '#13233f',
    dash: 'solid'
  };
  if (has(raw, 'fontSizePt')) {
    if (!isNumber(raw.fontSizePt) || raw.fontSizePt < 4 || raw.fontSizePt > 72) fail('INVALID_ITEM', 'items[' + index + '].style.fontSizePt 必须是 4–72 之间的数字');
    style.fontSizePt = raw.fontSizePt;
  }
  for (const key of ['bold', 'italic']) {
    if (has(raw, key)) {
      if (typeof raw[key] !== 'boolean') fail('INVALID_ITEM', 'items[' + index + '].style.' + key + ' 必须是布尔值');
      style[key] = raw[key];
    }
  }
  if (has(raw, 'align')) {
    if (!ALIGNMENTS.includes(raw.align)) fail('INVALID_ITEM', 'items[' + index + '].style.align 只能是 left、center 或 right');
    style.align = raw.align;
  }
  for (const key of ['color', 'headerFill', 'headerColor']) {
    if (has(raw, key)) {
      if (!isColor(raw[key])) fail('INVALID_ITEM', 'items[' + index + '].style.' + key + ' 必须是 #RGB 或 #RRGGBB 颜色');
      style[key] = raw[key];
    }
  }
  for (const key of ['fill', 'stroke']) {
    if (has(raw, key)) {
      if (!isColorOrNone(raw[key])) fail('INVALID_ITEM', 'items[' + index + '].style.' + key + ' 必须是 #RGB/#RRGGBB 或 none');
      style[key] = raw[key];
    }
  }
  if (has(raw, 'strokeWidthMm')) {
    if (!isNumber(raw.strokeWidthMm) || raw.strokeWidthMm < 0 || raw.strokeWidthMm > 10) fail('INVALID_ITEM', 'items[' + index + '].style.strokeWidthMm 必须是 0–10 之间的数字');
    style.strokeWidthMm = raw.strokeWidthMm;
  }
  if (has(raw, 'dash')) {
    if (!DASHES.includes(raw.dash)) fail('INVALID_ITEM', 'items[' + index + '].style.dash 只能是 solid、dashed 或 dotted');
    style.dash = raw.dash;
  }
  return style;
}

function layoutTable(columns, rowCount, itemWidth, itemHeight, fontSizePt) {
  const n = columns.length;
  const explicitCount = columns.filter((c) => c.widthMm !== null).length;
  let widths;
  let columnOverflow = false;
  let declaredSum = 0;
  if (explicitCount === 0) {
    widths = columns.map(() => itemWidth / n);
  } else if (explicitCount === n) {
    widths = columns.map((c) => c.widthMm);
    declaredSum = widths.reduce((a, b) => a + b, 0);
    columnOverflow = declaredSum > itemWidth + EPS;
  } else {
    declaredSum = columns.reduce((a, c) => a + (c.widthMm === null ? 0 : c.widthMm), 0);
    const remaining = itemWidth - declaredSum;
    if (remaining <= EPS) {
      columnOverflow = true;
      widths = columns.map(() => itemWidth / n);
    } else {
      const unspecified = n - explicitCount;
      const share = remaining / unspecified;
      widths = columns.map((c) => (c.widthMm === null ? share : c.widthMm));
    }
  }
  const tableWidthMm = widths.reduce((a, b) => a + b, 0);
  const rowHeightMm = Math.max(3.5, fontSizePt * 0.352778 * 1.9);
  const tableHeightMm = rowHeightMm * (rowCount + 1);
  return {
    columnWidthsMm: widths,
    rowHeightMm,
    tableWidthMm,
    tableHeightMm,
    columnOverflow,
    declaredSumMm: declaredSum,
    rowOverflow: tableHeightMm > itemHeight + EPS
  };
}

export function analyzeFormPreview(snapshot, { t, skill }) {
  if (!SKILLS.includes(skill)) throw new Error('未知的预览技能: ' + skill);
  const meta = validateMeta(snapshot.meta);
  const form = validateForm(snapshot.form);
  const { base, pages: declaredPages } = resolvePages(snapshot);
  const pagesDeclared = declaredPages !== null;

  if (!Array.isArray(snapshot.items)) fail('NO_ITEMS', 'items 必须是数组且至少包含 1 个元素');
  if (snapshot.items.length === 0) fail('NO_ITEMS', 'items 不能为空数组；至少需要 1 个元素才能生成预览');
  if (snapshot.items.length > MAX_ITEMS) fail('SNAPSHOT_TOO_LARGE', 'items 最多 ' + MAX_ITEMS + ' 个元素');
  const rawItems = snapshot.items;

  const sampleData = {};
  if (has(snapshot, 'sampleData')) {
    if (!isPlainObject(snapshot.sampleData)) fail('INVALID_SAMPLE_DATA', 'sampleData 必须是对象（字段名 → 标量值）');
    const keys = Object.keys(snapshot.sampleData);
    if (keys.length > 1000) fail('INVALID_SAMPLE_DATA', 'sampleData 最多 1000 个字段');
    for (const key of keys) {
      if (!FIELD_NAME.test(key)) fail('INVALID_SAMPLE_DATA', 'sampleData 字段名不合法: ' + key + '（需匹配 [A-Za-z_][A-Za-z0-9_.-]*，最长 80）');
      const value = snapshot.sampleData[key];
      if (value === null) { sampleData[key] = null; continue; }
      if (typeof value === 'string') {
        if (value.length > MAX_TEXT_LENGTH) fail('INVALID_SAMPLE_DATA', 'sampleData.' + key + ' 字符串过长（最多 ' + MAX_TEXT_LENGTH + ' 字符）');
        sampleData[key] = value;
      } else if (typeof value === 'number') {
        if (!Number.isFinite(value)) fail('INVALID_SAMPLE_DATA', 'sampleData.' + key + ' 必须是有限数字');
        sampleData[key] = value;
      } else if (typeof value === 'boolean') {
        sampleData[key] = value;
      } else {
        fail('INVALID_SAMPLE_DATA', 'sampleData.' + key + ' 只能是字符串、有限数字、布尔值或 null');
      }
    }
  }
  function sampleProvided(name) {
    return has(sampleData, name) && sampleData[name] !== null;
  }

  // 先收集显式元素 id，校验唯一性；缺省 id 在后续分配时避让。
  const usedIds = new Set();
  for (let i = 0; i < rawItems.length; i++) {
    const raw = rawItems[i];
    if (!isPlainObject(raw)) fail('INVALID_ITEM', 'items[' + i + '] 必须是对象');
    if (raw.id !== undefined) {
      if (typeof raw.id !== 'string' || !SAFE_ID.test(raw.id.trim())) {
        fail('INVALID_ITEM', 'items[' + i + '].id 需为 2–64 位字母、数字、点、下划线或连字符，并以字母或数字开头');
      }
      const id = raw.id.trim();
      if (usedIds.has(id)) fail('DUPLICATE_ITEM_ID', 'items[' + i + '].id 重复: ' + id);
      usedIds.add(id);
    }
  }

  const items = [];
  const warnings = [];
  const missingOccurrences = [];
  let maxPage = 1;

  function pushWarning(code, vars, message, extra) {
    const warning = {
      id: 'W-' + String(warnings.length + 1).padStart(3, '0'),
      code,
      severity: 'amber',
      message,
      ...(extra || {}),
      ...vars
    };
    warnings.push(warning);
    return warning;
  }

  for (let i = 0; i < rawItems.length; i++) {
    const raw = rawItems[i];
    const kind = raw.kind;
    if (typeof kind !== 'string' || !ITEM_KINDS.includes(kind)) {
      fail('INVALID_ITEM_KIND', 'items[' + i + '].kind 不受支持: ' + (kind === undefined ? '（缺失）' : String(kind)) + '；允许值: text, field, table, line, rect');
    }
    let id;
    if (raw.id !== undefined) {
      id = raw.id.trim();
    } else {
      id = 'item-' + (i + 1);
      let suffix = 0;
      while (usedIds.has(id)) { suffix += 1; id = 'item-' + (i + 1) + '-' + suffix; }
      usedIds.add(id);
    }
    for (const key of ['x', 'y', 'w', 'h']) {
      if (!isNumber(raw[key])) fail('INVALID_ITEM', 'items[' + i + '].' + key + ' 必须是有限数字（mm）');
    }
    const x = raw.x;
    const ySource = raw.y;
    const w = raw.w;
    const h = raw.h;
    if (w < 0 || h < 0) fail('INVALID_ITEM', 'items[' + i + '] 的 w/h 不能为负数（mm）');
    if (x < -2000 || x > 10000 || ySource < -2000 || ySource > 10000) fail('INVALID_ITEM', 'items[' + i + '] 的坐标超出支持范围（-2000–10000 mm）');
    if (w > 5000 || h > 5000) fail('INVALID_ITEM', 'items[' + i + '] 的尺寸超出支持范围（0–5000 mm）');
    if (kind === 'line') {
      if (w === 0 && h === 0) fail('INVALID_ITEM', 'items[' + i + '] 为线段，w 与 h 不能同时为 0');
    } else if (w <= 0 || h <= 0) {
      fail('INVALID_ITEM', 'items[' + i + ']（' + kind + '）需要 w > 0 且 h > 0');
    }
    let explicitPage = null;
    if (raw.page !== undefined) {
      if (typeof raw.page !== 'number' || !Number.isInteger(raw.page) || raw.page < 1) fail('INVALID_ITEM_PAGE', 'items[' + i + '].page 必须是 ≥1 的整数（1-based）');
      explicitPage = raw.page;
      if (pagesDeclared && explicitPage > declaredPages.length) fail('INVALID_ITEM_PAGE', 'items[' + i + '].page=' + explicitPage + ' 超出 pages 声明范围（1–' + declaredPages.length + '）');
      if (!pagesDeclared && explicitPage > MAX_PAGES) fail('INVALID_ITEM_PAGE', 'items[' + i + '].page=' + explicitPage + ' 超过最大页数 ' + MAX_PAGES);
    }
    const style = validateStyle(raw.style, kind, i);

    let pageNo;
    let y;
    if (explicitPage !== null) { pageNo = explicitPage; y = ySource; }
    else if (pagesDeclared) { pageNo = 1; y = ySource; }
    else if (ySource >= 0) {
      pageNo = Math.floor(ySource / base.heightMm) + 1;
      if (pageNo > MAX_PAGES) fail('INVALID_ITEM_PAGE', 'items[' + i + '] 的 y=' + ySource + ' 自动归页后超过最大页数 ' + MAX_PAGES);
      y = ySource - (pageNo - 1) * base.heightMm;
    } else { pageNo = 1; y = ySource; }
    if (pageNo > maxPage) maxPage = pageNo;

    const item = {
      id, page: pageNo, kind, x, y, ySource, w, h, style,
      warningCodes: [], missingFields: []
    };
    const missingRefs = [];
    const warningStartIndex = warnings.length;

    if (kind === 'text') {
      if (typeof raw.text !== 'string' || !isNonEmptyString(raw.text) || raw.text.length > MAX_TEXT_LENGTH) {
        fail('INVALID_ITEM', 'items[' + i + '].text 必须是 1–' + MAX_TEXT_LENGTH + ' 字符的非空字符串');
      }
      item.text = raw.text;
    } else if (kind === 'field') {
      if (typeof raw.field !== 'string' || !FIELD_NAME.test(raw.field)) {
        fail('INVALID_ITEM', 'items[' + i + '].field 必须是合法字段名（[A-Za-z_][A-Za-z0-9_.-]*，最长 80）');
      }
      item.field = raw.field;
      const present = sampleProvided(raw.field);
      item.value = present ? String(sampleData[raw.field]) : null;
      item.display = present ? item.value : '{' + raw.field + '}';
      item.missing = !present;
      if (!present) missingRefs.push({ field: raw.field, where: t('formPreview.location.fieldItem'), row: null, column: null });
    } else if (kind === 'table') {
      if (!Array.isArray(raw.columns) || raw.columns.length < 1 || raw.columns.length > MAX_TABLE_COLUMNS) {
        fail('INVALID_ITEM', 'items[' + i + '].columns 必须是 1–' + MAX_TABLE_COLUMNS + ' 列的数组');
      }
      const columns = raw.columns.map((col, ci) => {
        if (!isPlainObject(col)) fail('INVALID_ITEM', 'items[' + i + '].columns[' + ci + '] 必须是对象');
        for (const key of Object.keys(col)) {
          if (!COLUMN_KEYS.includes(key)) fail('INVALID_ITEM', 'items[' + i + '].columns[' + ci + '] 含未知字段: ' + key);
        }
        if (!isNonEmptyString(col.label) || col.label.length > 200) fail('INVALID_ITEM', 'items[' + i + '].columns[' + ci + '].label 必须是 1–200 字符的非空字符串');
        let key = null;
        if (has(col, 'key')) {
          if (!isNonEmptyString(col.key) || col.key.length > 80) fail('INVALID_ITEM', 'items[' + i + '].columns[' + ci + '].key 提供时必须是 1–80 字符的非空字符串');
          key = col.key;
        }
        let widthMm = null;
        if (has(col, 'widthMm')) {
          if (!isNumber(col.widthMm) || col.widthMm < 2 || col.widthMm > 2000) fail('INVALID_ITEM', 'items[' + i + '].columns[' + ci + '].widthMm 必须是 2–2000 之间的数字（mm）');
          widthMm = col.widthMm;
        }
        let align = 'left';
        if (has(col, 'align')) {
          if (!ALIGNMENTS.includes(col.align)) fail('INVALID_ITEM', 'items[' + i + '].columns[' + ci + '].align 只能是 left、center 或 right');
          align = col.align;
        }
        return { label: col.label, key, widthMm, align };
      });
      if (!Array.isArray(raw.rows)) fail('INVALID_ITEM', 'items[' + i + '].rows 必须是数组');
      if (raw.rows.length > MAX_TABLE_ROWS) fail('INVALID_ITEM', 'items[' + i + '].rows 最多 ' + MAX_TABLE_ROWS + ' 行');
      const rows = [];
      const displayRows = [];
      for (let ri = 0; ri < raw.rows.length; ri++) {
        const row = raw.rows[ri];
        if (!Array.isArray(row) || row.length !== columns.length) fail('INVALID_ITEM', 'items[' + i + '].rows[' + ri + '] 必须是长度为 ' + columns.length + ' 的数组（与 columns 对齐）');
        const normRow = [];
        const dispRow = [];
        for (let ci = 0; ci < row.length; ci++) {
          const cell = row[ci];
          if (cell === null) { normRow.push(null); dispRow.push(''); continue; }
          if (typeof cell === 'string') {
            if (cell.length > MAX_CELL_LENGTH) fail('INVALID_ITEM', 'items[' + i + '].rows[' + ri + '][' + ci + '] 字符串过长（最多 ' + MAX_CELL_LENGTH + ' 字符）');
            normRow.push(cell);
            const re = new RegExp(PLACEHOLDER_RE.source, 'g');
            const display = cell.replace(re, (match, name) => {
              if (!sampleProvided(name)) {
                missingRefs.push({ field: name, where: t('formPreview.location.tableCell', { row: ri + 1, column: ci + 1 }), row: ri + 1, column: ci + 1 });
                return match;
              }
              return String(sampleData[name]);
            });
            dispRow.push(display);
          } else if (typeof cell === 'number') {
            if (!Number.isFinite(cell)) fail('INVALID_ITEM', 'items[' + i + '].rows[' + ri + '][' + ci + '] 必须是有限数字');
            normRow.push(cell);
            dispRow.push(String(cell));
          } else if (typeof cell === 'boolean') {
            normRow.push(cell);
            dispRow.push(String(cell));
          } else {
            fail('INVALID_ITEM', 'items[' + i + '].rows[' + ri + '][' + ci + '] 只能是字符串、有限数字、布尔值或 null');
          }
        }
        rows.push(normRow);
        displayRows.push(dispRow);
      }
      const tableLayout = layoutTable(columns, rows.length, w, h, style.fontSizePt);
      item.columns = columns;
      item.rows = rows;
      item.displayRows = displayRows;
      item.tableLayout = tableLayout;
    } else if (kind === 'line') {
      // 线段端点为 (x, y) → (x + w, y + h)；无需额外字段。
    } else if (kind === 'rect') {
      // 矩形使用 x, y, w, h 与 style.fill / stroke / strokeWidthMm。
    }

    const pageConfig = pagesDeclared ? declaredPages[pageNo - 1] : base;
    let effectiveW = w;
    let effectiveH = h;
    if (kind === 'table') {
      effectiveW = Math.max(w, item.tableLayout.tableWidthMm);
      effectiveH = Math.max(h, item.tableLayout.tableHeightMm);
    }

    // 1) 缺失字段
    for (const miss of missingRefs) {
      const placeholder = '{' + miss.field + '}';
      const vars = { page: pageNo, item: id, kind, field: miss.field, placeholder, where: miss.where, row: miss.row, column: miss.column };
      const warning = pushWarning('MISSING_SAMPLE_DATA', vars, t(WARNING_KEYS.MISSING_SAMPLE_DATA, vars), { itemId: id, field: miss.field });
      void warning;
      if (!item.missingFields.includes(miss.field)) item.missingFields.push(miss.field);
      missingOccurrences.push({ field: miss.field, page: pageNo, itemId: id, kind, where: miss.where, row: miss.row, column: miss.column });
    }
    // 2) 表格结构警告
    if (kind === 'table') {
      const tableLayout = item.tableLayout;
      if (item.rows.length === 0) {
        const vars = { page: pageNo, item: id, kind };
        pushWarning('TABLE_NO_ROWS', vars, t(WARNING_KEYS.TABLE_NO_ROWS, vars), { itemId: id });
      }
      if (item.tableLayout.columnOverflow) {
        const vars = { page: pageNo, item: id, kind, declared: fmtNum(item.tableLayout.declaredSumMm), width: fmtNum(w), declaredMm: item.tableLayout.declaredSumMm, itemWidthMm: w };
        pushWarning('TABLE_COLUMN_OVERFLOW', vars, t(WARNING_KEYS.TABLE_COLUMN_OVERFLOW, vars), { itemId: id });
      }
      if (item.tableLayout.rowOverflow) {
        const vars = { page: pageNo, item: id, kind, actual: fmtNum(item.tableLayout.tableHeightMm), rows: item.rows.length, height: fmtNum(h), actualHeightMm: item.tableLayout.tableHeightMm, itemHeightMm: h };
        pushWarning('TABLE_ROW_OVERFLOW', vars, t(WARNING_KEYS.TABLE_ROW_OVERFLOW, vars), { itemId: id });
      }
    }
    // 3) 越界：先可打印区域，再页面边界；两条可同时命中
    const left = x;
    const top = y;
    const right = x + effectiveW;
    const bottom = y + effectiveH;
    const m = pageConfig.marginsMm;
    const outsidePrintable = left < m.left - EPS || top < m.top - EPS || right > pageConfig.widthMm - m.right + EPS || bottom > pageConfig.heightMm - m.bottom + EPS;
    const outsidePage = left < -EPS || top < -EPS || right > pageConfig.widthMm + EPS || bottom > pageConfig.heightMm + EPS;
    if (outsidePrintable) {
      const vars = {
        page: pageNo, item: id, kind, x: fmtNum(x), y: fmtNum(y), w: fmtNum(effectiveW), h: fmtNum(effectiveH),
        top: fmtNum(m.top), right: fmtNum(m.right), bottom: fmtNum(m.bottom), left: fmtNum(m.left),
        marginsMm: m, pageWidthMm: pageConfig.widthMm, pageHeightMm: pageConfig.heightMm
      };
      pushWarning('ITEM_OUTSIDE_PRINTABLE_AREA', vars, t(WARNING_KEYS.ITEM_OUTSIDE_PRINTABLE_AREA, vars), { itemId: id });
    }
    if (outsidePage) {
      const vars = {
        page: pageNo, item: id, kind, x: fmtNum(x), y: fmtNum(y), w: fmtNum(effectiveW), h: fmtNum(effectiveH),
        width: fmtNum(pageConfig.widthMm), height: fmtNum(pageConfig.heightMm), pageWidthMm: pageConfig.widthMm, pageHeightMm: pageConfig.heightMm
      };
      pushWarning('ITEM_OUTSIDE_PAGE', vars, t(WARNING_KEYS.ITEM_OUTSIDE_PAGE, vars), { itemId: id });
    }
    item.warningCodes = [...new Set(warnings.slice(warningStartIndex).map((warning) => warning.code))];
    items.push(item);
  }

  let pageConfigs;
  if (pagesDeclared) {
    pageConfigs = declaredPages;
  } else {
    pageConfigs = Array.from({ length: maxPage }, () => ({ ...base }));
  }
  const pageCount = pageConfigs.length;
  const pageItemIds = pageConfigs.map(() => []);
  const pageItemCounts = pageConfigs.map(() => 0);
  for (const item of items) {
    pageItemIds[item.page - 1].push(item.id);
    pageItemCounts[item.page - 1] += 1;
  }
  for (let index = 0; index < pageCount; index++) {
    if (pageItemCounts[index] === 0) {
      const vars = { page: index + 1 };
      pushWarning('EMPTY_PAGE', vars, t(WARNING_KEYS.EMPTY_PAGE, vars), { itemId: null });
    }
  }
  const pages = pageConfigs.map((config, index) => ({
    index: index + 1,
    size: config.size,
    orientation: config.orientation,
    widthMm: config.widthMm,
    heightMm: config.heightMm,
    marginsMm: config.marginsMm,
    background: config.background,
    itemCount: pageItemCounts[index],
    itemIds: pageItemIds[index]
  }));

  const missingByField = new Map();
  for (const occ of missingOccurrences) {
    let entry = missingByField.get(occ.field);
    if (!entry) {
      entry = { field: occ.field, placeholder: '{' + occ.field + '}', count: 0, locations: [] };
      missingByField.set(occ.field, entry);
    }
    entry.count += 1;
    entry.locations.push({ page: occ.page, itemId: occ.itemId, kind: occ.kind, where: occ.where, row: occ.row, column: occ.column });
  }
  const missingFields = [...missingByField.values()];

  const byKind = {};
  for (const kind of ITEM_KINDS) byKind[kind] = 0;
  for (const item of items) byKind[item.kind] += 1;
  const tableItems = items.filter((item) => item.kind === 'table');
  const warningCodes = [];
  for (const warning of warnings) if (!warningCodes.includes(warning.code)) warningCodes.push(warning.code);
  const countCode = (code) => warnings.filter((warning) => warning.code === code).length;
  const breakdown = {
    outsidePage: countCode('ITEM_OUTSIDE_PAGE'),
    outsidePrintable: countCode('ITEM_OUTSIDE_PRINTABLE_AREA'),
    tableColumnOverflow: countCode('TABLE_COLUMN_OVERFLOW'),
    tableRowOverflow: countCode('TABLE_ROW_OVERFLOW'),
    missingSampleData: countCode('MISSING_SAMPLE_DATA'),
    emptyPage: countCode('EMPTY_PAGE'),
    tableNoRows: countCode('TABLE_NO_ROWS')
  };
  const summary = {
    snapshotSynthetic: meta.synthetic,
    pages: {
      total: pages.length,
      portrait: pages.filter((page) => page.orientation === 'portrait').length,
      landscape: pages.filter((page) => page.orientation === 'landscape').length
    },
    items: { total: items.length, byKind },
    tables: {
      count: tableItems.length,
      rows: tableItems.reduce((sum, item) => sum + item.rows.length, 0),
      columns: tableItems.reduce((sum, item) => sum + item.columns.length, 0),
      cells: tableItems.reduce((sum, item) => sum + item.rows.length * item.columns.length, 0)
    },
    missingFields: { occurrences: missingOccurrences.length, distinct: missingFields.length, names: missingFields.map((entry) => entry.field) },
    warnings: { total: warnings.length, codes: warningCodes, breakdown }
  };

  return { meta, form, pages, items, warnings, missingFields, summary };
}

function truncateText(value, max) {
  const single = String(value ?? '').replace(/\r?\n/g, ' ');
  return single.length > max ? single.slice(0, max) + '…' : single;
}

function contentSummary(item, t) {
  if (item.kind === 'text') {
    const firstLine = String(item.text).split(/\r?\n/)[0];
    const preview = truncateText(firstLine, 80);
    return t('formPreview.itemContent.text', { preview: item.text.includes('\n') || item.text.length > 80 ? preview + '…' : preview });
  }
  if (item.kind === 'field') {
    if (item.missing) return t('formPreview.itemContent.fieldMissing', { field: item.field, placeholder: '{' + item.field + '}' });
    return t('formPreview.itemContent.field', { field: item.field, value: truncateText(item.value, 80) });
  }
  if (item.kind === 'table') return t('formPreview.itemContent.table', { columns: item.columns.length, rows: item.rows.length });
  if (item.kind === 'line') return t('formPreview.itemContent.line', { x1: fmtNum(item.x), y1: fmtNum(item.y), x2: fmtNum(item.x + item.w), y2: fmtNum(item.y + item.h) });
  return t('formPreview.itemContent.rect', { w: fmtNum(item.w), h: fmtNum(item.h) });
}

function styleSummary(item, t) {
  const style = item.style;
  const parts = [];
  if (['text', 'field', 'table'].includes(item.kind)) parts.push(t('formPreview.style.fontSize', { size: fmtNum(style.fontSizePt) }));
  if (style.bold) parts.push(t('formPreview.style.bold'));
  if (style.italic) parts.push(t('formPreview.style.italic'));
  if (['text', 'field'].includes(item.kind)) parts.push(t(ALIGN_KEYS[style.align]));
  if (item.kind === 'rect' && style.fill !== 'none') parts.push(t('formPreview.style.fill', { color: style.fill }));
  if (['rect', 'line', 'table'].includes(item.kind)) {
    if (style.stroke !== 'none') parts.push(t('formPreview.style.stroke', { color: style.stroke }));
    parts.push(t('formPreview.style.strokeWidth', { width: fmtNum(style.strokeWidthMm) }));
  }
  if (item.kind === 'line') {
    if (style.dash === 'dashed') parts.push(t('formPreview.style.dashDashed'));
    if (style.dash === 'dotted') parts.push(t('formPreview.style.dashDotted'));
  }
  return parts.length ? parts.join(' · ') : t('formPreview.emptyValue');
}

export function buildFormPreviewReport(analysis, { t, skill, generatedAt, language = 'zh-CN', reportId, sha256 }) {
  if (!SKILLS.includes(skill)) throw new Error('未知的预览技能: ' + skill);
  const keys = SKILL_KEYS[skill];
  const { meta, form, pages, items, warnings, missingFields, summary } = analysis;
  const id = reportId || meta.id;
  const totalWarnings = warnings.length;
  const tone = totalWarnings ? 'amber' : 'green';
  const verdict = totalWarnings
    ? t('formPreview.verdict.warnings', { warnings: totalWarnings })
    : t('formPreview.verdict.clean');
  const byKind = summary.items.byKind;
  const summaryText = t('formPreview.summary', {
    pages: pages.length, items: items.length, text: byKind.text, field: byKind.field, table: byKind.table, line: byKind.line, rect: byKind.rect,
    missing: summary.missingFields.occurrences, warnings: totalWarnings
  });
  const breakdown = summary.warnings.breakdown;
  const kpis = [
    {
      key: 'pages', label: t('formPreview.kpis.pages.label'), value: String(pages.length),
      note: t('formPreview.kpis.pages.note', { portrait: summary.pages.portrait, landscape: summary.pages.landscape })
    },
    {
      key: 'items', label: t('formPreview.kpis.items.label'), value: String(items.length),
      note: t('formPreview.kpis.items.note', { text: byKind.text, field: byKind.field, table: byKind.table, line: byKind.line, rect: byKind.rect })
    },
    {
      key: 'missingFields', label: t('formPreview.kpis.missingFields.label'), value: String(summary.missingFields.occurrences),
      note: t('formPreview.kpis.missingFields.note', { occurrences: summary.missingFields.occurrences, distinct: summary.missingFields.distinct })
    },
    {
      key: 'warnings', label: t('formPreview.kpis.warnings.label'), value: String(totalWarnings),
      note: t('formPreview.kpis.warnings.note', {
        outside: breakdown.outsidePage + breakdown.outsidePrintable,
        table: breakdown.tableColumnOverflow + breakdown.tableRowOverflow + breakdown.tableNoRows,
        missing: breakdown.missingSampleData, empty: breakdown.emptyPage
      })
    },
    {
      key: 'tables', label: t('formPreview.kpis.tables.label'), value: String(summary.tables.count),
      note: t('formPreview.kpis.tables.note', { rows: summary.tables.rows, cells: summary.tables.cells })
    }
  ];

  const overviewRows = pages.map((page) => [
    String(page.index),
    page.size === null ? t('formPreview.customSize') : page.size,
    t(ORIENTATION_KEYS[page.orientation]),
    fmtNum(page.widthMm) + ' × ' + fmtNum(page.heightMm),
    [page.marginsMm.top, page.marginsMm.right, page.marginsMm.bottom, page.marginsMm.left].map((v) => fmtNum(v)).join(' / '),
    page.background,
    String(page.itemCount)
  ]);
  const itemRows = items.map((item) => [
    { text: item.id, mono: true },
    String(item.page),
    { badge: t(KIND_KEYS[item.kind]), tone: 'blue' },
    fmtNum(item.x) + ', ' + fmtNum(item.y),
    fmtNum(item.w) + ' × ' + fmtNum(item.h),
    contentSummary(item, t),
    styleSummary(item, t),
    item.warningCodes.length
      ? { badge: t('formPreview.badge.warning'), tone: 'amber', sub: item.warningCodes.join(' · ') }
      : t('formPreview.emptyValue')
  ]);
  const warningRows = warnings.map((warning) => [
    { text: warning.code, mono: true },
    warning.itemId
      ? t('formPreview.location.pageItem', { page: warning.page, itemId: warning.itemId })
      : t('formPreview.location.page', { page: warning.page }),
    warning.message
  ]);
  const missingRows = missingFields.map((entry) => [
    { text: entry.field, mono: true },
    String(entry.count),
    entry.locations.map((loc) => t('formPreview.location.pageItem', { page: loc.page, itemId: loc.itemId }) + ' · ' + loc.where).join('；')
  ]);

  const sections = [
    {
      id: 'overview', kind: 'table', title: t('formPreview.sections.overview.title'), description: t('formPreview.sections.overview.description'),
      columns: [
        { label: t('formPreview.columns.pageNo') }, { label: t('formPreview.columns.paper') }, { label: t('formPreview.columns.orientation') },
        { label: t('formPreview.columns.pageSizeMm') }, { label: t('formPreview.columns.margins') }, { label: t('formPreview.columns.background') },
        { label: t('formPreview.columns.itemCount') }
      ],
      rows: overviewRows, emptyText: t('formPreview.sections.overview.empty')
    },
    {
      id: 'pages', kind: 'pages', title: t('formPreview.sections.pages.title'), description: t('formPreview.sections.pages.description'),
      emptyText: t('formPreview.sections.pages.empty')
    },
    {
      id: 'items', kind: 'table', title: t('formPreview.sections.items.title'), description: t('formPreview.sections.items.description'),
      columns: [
        { label: t('formPreview.columns.itemId') }, { label: t('formPreview.columns.page') }, { label: t('formPreview.columns.kind') },
        { label: t('formPreview.columns.position') }, { label: t('formPreview.columns.size') }, { label: t('formPreview.columns.content') },
        { label: t('formPreview.columns.style') }, { label: t('formPreview.columns.warnings') }
      ],
      rows: itemRows, emptyText: t('formPreview.sections.items.empty')
    },
    {
      id: 'warnings', kind: 'table', title: t('formPreview.sections.warnings.title'), description: t('formPreview.sections.warnings.description'),
      columns: [
        { label: t('formPreview.columns.warningCode') }, { label: t('formPreview.columns.warningLocation') }, { label: t('formPreview.columns.warningMessage') }
      ],
      rows: warningRows, emptyText: t('formPreview.sections.warnings.empty')
    },
    {
      id: 'missingFields', kind: 'table', title: t('formPreview.sections.missingFields.title'), description: t('formPreview.sections.missingFields.description'),
      columns: [
        { label: t('formPreview.columns.missingField') }, { label: t('formPreview.columns.missingCount') }, { label: t('formPreview.columns.missingLocations') }
      ],
      rows: missingRows, emptyText: t('formPreview.sections.missingFields.empty')
    }
  ];

  const notices = [
    t('formPreview.notices.readOnly'),
    t(keys.boundary),
    t('formPreview.notices.scope'),
    t('formPreview.notices.noRealOutput'),
    t('formPreview.notices.coordinates'),
    t(keys.limitations),
    t('formPreview.notices.notImplemented')
  ];

  return {
    kind: skill,
    skill,
    schemaVersion: 1,
    language,
    generatedAt,
    id,
    title: t(keys.reportTitle),
    subtitle: t(keys.subtitle),
    verdict,
    tone,
    summary: summaryText,
    snapshot: {
      id: meta.id, synthetic: meta.synthetic, capturedAt: meta.capturedAt, source: meta.source,
      system: meta.system === undefined ? null : meta.system, sha256
    },
    form: { name: form.name, title: form.title, description: form.description },
    kpis,
    sections,
    notices,
    pages,
    items,
    warnings,
    missingFields,
    resultSummary: summary
  };
}
