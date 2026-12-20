// form-build.mjs — smartform-build / smartform-to-adobe / adobe-build 共用离线核心：
// 复用 form-preview 的只读布局校验与告警分析，生成离线构建规格、映射计划与可行性草案；
// 不连接 SAP、不生成可部署表单/PDF、不调用 ADS；写入意图由 CLI 在任何读取/写入前拒绝。
import { CliError } from './report-cli.mjs';
import { analyzeFormPreview } from './form-preview.mjs';

export const FORM_BUILD_VERSION = '0.6.0';
export const SKILLS = Object.freeze(['smartform-build', 'smartform-to-adobe', 'adobe-build']);
export const LAYOUT_SKILL = Object.freeze({ 'smartform-build': 'smartform-preview', 'smartform-to-adobe': 'smartform-preview', 'adobe-build': 'adobe-preview' });
export const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$/;
export const FORM_NAME_RE = /^[ZY][A-Z0-9_]{1,29}$/;
export const PACKAGE_RE = /^(?:\$TMP|[ZY][A-Z0-9_]{1,29})$/;
export const TRANSPORT_RE = /^[A-Z0-9]{3}K\d{6}$/;
export const ITEM_KINDS = Object.freeze(['text', 'field', 'table', 'line', 'rect']);
export const CONSTRUCT_BY_KIND = Object.freeze({ text: 'windowText', field: 'fieldText', table: 'table', line: 'line', rect: 'box' });
export const CONSTRUCT_CODES = Object.freeze(['windowText', 'fieldText', 'table', 'line', 'box']);
export const ADOBE_TARGETS = Object.freeze({
  text: Object.freeze({ target: 'Text', status: 'equivalent', effortMinutes: 2 }),
  field: Object.freeze({ target: 'Field', status: 'manualReview', effortMinutes: 5 }),
  table: Object.freeze({ target: 'SubformTable', status: 'manualReview', effortMinutes: 20 }),
  line: Object.freeze({ target: 'VectorLine', status: 'equivalent', effortMinutes: 1 }),
  rect: Object.freeze({ target: 'VectorRectangle', status: 'equivalent', effortMinutes: 1 })
});
export const ADOBE_STATUSES = Object.freeze(['equivalent', 'manualReview', 'unsupported']);
export const GAP_CODES = Object.freeze([
  'SMARTFORM_SOURCE_NOT_INCLUDED', 'DYNAMIC_LOGIC_UNVERIFIED', 'COMPLEX_WINDOWS_UNVERIFIED',
  'CONDITIONAL_PRINT_UNVERIFIED', 'PAGINATION_FLOW_UNVERIFIED', 'STYLES_FONTS_UNVERIFIED', 'ADS_OUTPUT_UNAVAILABLE'
]);
export const GAP_STATUS = Object.freeze({
  SMARTFORM_SOURCE_NOT_INCLUDED: 'unverified', DYNAMIC_LOGIC_UNVERIFIED: 'unverified', COMPLEX_WINDOWS_UNVERIFIED: 'unverified',
  CONDITIONAL_PRINT_UNVERIFIED: 'unverified', PAGINATION_FLOW_UNVERIFIED: 'unverified', STYLES_FONTS_UNVERIFIED: 'unverified',
  ADS_OUTPUT_UNAVAILABLE: 'unavailable'
});
export const PRECONDITION_CODES = Object.freeze(['DEV_CLIENT', 'PACKAGE_AND_TRANSPORT', 'AUTHORIZATION', 'FORM_NAME_CONFIRMATION', 'DESIGN_REVIEW', 'TEST_PRINT_CONFIRMATION', 'WRITE_CONFIRMATION']);
export const ACCEPTANCE_CODES = Object.freeze(['LAYOUT_MATCH', 'FIELD_BINDINGS', 'TABLE_PAGINATION', 'WARNINGS_RESOLVED', 'ACTIVATION_READBACK', 'PRINT_OUTPUT_CHECK']);
export const RISK_CODES = Object.freeze(['NO_WRITE_CONNECTOR', 'SNAPSHOT_NOT_SOURCE', 'DYNAMIC_LOGIC_NOT_MODELED', 'NO_REAL_RENDER', 'BUILD_META_DEPENDENCY']);
export const ADOBE_GROUP_DEFS = Object.freeze([
  Object.freeze({ key: 'staticText', kinds: Object.freeze(['text']) }),
  Object.freeze({ key: 'fieldBindings', kinds: Object.freeze(['field']) }),
  Object.freeze({ key: 'tableStructures', kinds: Object.freeze(['table']) }),
  Object.freeze({ key: 'vectorGraphics', kinds: Object.freeze(['line', 'rect']) })
]);
export const MISSING_CAPABILITY_IDS = Object.freeze(['formDesigner', 'renderer', 'writeApi', 'ads', 'sapFormConnector']);
export const ADOBE_PREREQUISITE_CODES = Object.freeze(['CAPABILITY_DECISION', 'ENVIRONMENT', 'DESIGNER_ACCESS', 'RENDERER_AND_ADS', 'WRITE_GATE', 'DESIGN_REVIEW']);
export const FUTURE_WRITE_GATE_CODES = Object.freeze(['BINDING_REQUIRED', 'DRY_RUN_PREVIEW', 'EXPLICIT_CONFIRMATION', 'READBACK', 'AUDIT_ROLLBACK', 'NO_FABRICATION']);
export const EXECUTION_DEFAULT = Object.freeze({
  sapConnected: false, sapFormRead: false, formCreated: false, formActivated: false, formPrinted: false, converted: false,
  adsCalled: false, adobeFormGenerated: false, pdfGenerated: false, sapWritten: false, transportCreated: false
});
export const SKILL_EXECUTION_ROWS = Object.freeze({
  'smartform-build': Object.freeze(['sapConnected', 'formCreated', 'formActivated', 'formPrinted', 'transportCreated', 'pdfGenerated']),
  'smartform-to-adobe': Object.freeze(['sapConnected', 'sapFormRead', 'converted', 'adsCalled', 'adobeFormGenerated', 'pdfGenerated']),
  'adobe-build': Object.freeze(['sapConnected', 'formCreated', 'formActivated', 'adobeFormGenerated', 'adsCalled', 'pdfGenerated', 'sapWritten'])
});
export const WRITE_INTENT_FLAGS = Object.freeze([
  'apply', 'execute', 'exec', 'activate', 'deploy', 'create', 'write', 'commit', 'publish', 'release', 'confirm', 'yes', 'force', 'allow-write',
  'convert', 'migrate', 'render', 'print', 'upload', 'generate', 'build', 'send', 'ads', 'pdf', 'export', 'save', 'install', 'run', 'sync', 'push'
]);
export const WRITE_INTENT_VALUES = Object.freeze([
  'apply', 'execute', 'exec', 'activate', 'deploy', 'create', 'write', 'commit', 'publish', 'release',
  'convert', 'migrate', 'render', 'print', 'upload', 'generate', 'build', 'send', 'ads', 'pdf', 'export', 'save', 'install', 'run', 'sync', 'push'
]);
export const BUILD_META_KEYS = Object.freeze(['formName', 'package', 'transport', 'owner', 'note']);
export const PLACEHOLDER_RE = /\{([A-Za-z_][A-Za-z0-9_.-]{0,79})\}/g;

function isPlainObject(value) { return Boolean(value) && typeof value === 'object' && !Array.isArray(value); }
function hasOwn(obj, key) { return Object.prototype.hasOwnProperty.call(obj, key); }
export function fmtNum(value) { return String(Number(Number(value).toFixed(2))); }
function truncate(value, max = 60) {
  const single = String(value ?? '').replace(/\r?\n/g, ' ');
  return single.length > max ? single.slice(0, max) + '…' : single;
}
function pad3(n) { return String(n).padStart(3, '0'); }
function tKey(t, prefix, suffix, vars) { return t(prefix + suffix, vars); }
function uniqueCodes(list) {
  const out = [];
  for (const warning of list) if (!out.includes(warning.code)) out.push(warning.code);
  return out;
}
function addCode(map, code) { map[code] = (map[code] || 0) + 1; }
function warningBreakdown(warnings, layoutSummary, buildMeta) {
  const source = layoutSummary.warnings.breakdown;
  return {
    outsidePage: source.outsidePage, outsidePrintable: source.outsidePrintable,
    tableColumnOverflow: source.tableColumnOverflow, tableRowOverflow: source.tableRowOverflow,
    missingSampleData: source.missingSampleData, emptyPage: source.emptyPage, tableNoRows: source.tableNoRows,
    buildMeta: buildMeta || 0
  };
}
function warningSummary(warnings, layoutSummary, buildMeta) {
  return { total: warnings.length, codes: uniqueCodes(warnings), breakdown: warningBreakdown(warnings, layoutSummary, buildMeta) };
}

export function detectWriteIntent(argv = []) {
  for (let i = 0; i < argv.length; i += 1) {
    const raw = String(argv[i]);
    if (!raw.startsWith('--')) continue;
    const eq = raw.indexOf('=');
    const flag = (eq >= 0 ? raw.slice(2, eq) : raw.slice(2)).toLowerCase();
    if (WRITE_INTENT_FLAGS.includes(flag)) return raw;
    if (flag === 'mode') {
      const value = eq >= 0 ? raw.slice(eq + 1) : argv[i + 1];
      if (typeof value === 'string' && WRITE_INTENT_VALUES.includes(value.trim().toLowerCase())) return raw;
    }
  }
  return null;
}

function buildFail(message) { throw new CliError('INVALID_BUILD', message); }
function optionalBuildLine(value, where, max) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') buildFail('build.' + where + ' 必须是字符串或省略');
  const text = value.trim();
  if (!text) return null;
  if (text.length > max) buildFail('build.' + where + ' 过长（最多 ' + max + ' 字符）');
  if (/[\u0000-\u001f\u007f]/.test(text)) buildFail('build.' + where + ' 不能包含控制字符或换行');
  return text;
}

// 校验可选 build 元数据：仅做安全格式校验，不查询 SAP 对象目录、不验证存在性/权限。
export function normalizeBuildTarget(rawBuild, form) {
  if (!isPlainObject(rawBuild)) buildFail('build 必须是对象，仅允许 formName、package、transport、owner、note');
  for (const key of Object.keys(rawBuild)) if (!BUILD_META_KEYS.includes(key)) buildFail('build 含未知字段: ' + key);
  if (typeof rawBuild.formName !== 'string' || !rawBuild.formName.trim()) buildFail('build.formName 必填，需为以 Z 或 Y 开头的自定义 SmartForm 名称（2–30 位字母、数字或下划线，转大写后校验）');
  const formName = rawBuild.formName.trim().toUpperCase();
  if (!FORM_NAME_RE.test(formName)) buildFail('build.formName 需为以 Z 或 Y 开头、2–30 位大写字母/数字/下划线的自定义表单名: ' + rawBuild.formName);
  if (typeof rawBuild.package !== 'string' || !rawBuild.package.trim()) buildFail('build.package 必填，需为 $TMP 或以 Z/Y 开头的自定义包（2–30 位字母、数字或下划线，转大写后校验）');
  const pkg = rawBuild.package.trim().toUpperCase();
  if (!PACKAGE_RE.test(pkg)) buildFail('build.package 需为 $TMP 或以 Z/Y 开头的自定义包: ' + rawBuild.package);
  let transport = null;
  if (rawBuild.transport !== undefined && rawBuild.transport !== null && String(rawBuild.transport).trim() !== '') {
    if (typeof rawBuild.transport !== 'string') buildFail('build.transport 必须是字符串或省略');
    transport = rawBuild.transport.trim().toUpperCase();
    if (!TRANSPORT_RE.test(transport)) buildFail('build.transport 需为 3 位系统号 + K + 6 位数字的传输请求号（如 DEVK900123）: ' + rawBuild.transport);
  }
  if (pkg === '$TMP' && transport) buildFail('本地包 $TMP 不得提供 build.transport');
  if (pkg !== '$TMP' && !transport) buildFail('非 $TMP 自定义包必须提供 build.transport（格式如 DEVK900123）');
  const owner = optionalBuildLine(rawBuild.owner, 'owner', 100);
  const note = optionalBuildLine(rawBuild.note, 'note', 500);
  const layoutName = typeof form.name === 'string' ? form.name.trim().toUpperCase() : '';
  return { formName, package: pkg, transport, owner, note, matchesLayoutName: layoutName === formName };
}

export function collectFieldReferences(items, missingFields, t) {
  const missingNames = new Set((missingFields || []).map((entry) => entry.field));
  const map = new Map();
  function add(name, location) {
    let entry = map.get(name);
    if (!entry) { entry = { field: name, locations: [] }; map.set(name, entry); }
    entry.locations.push(location);
  }
  for (const item of items) {
    if (item.kind === 'field') {
      add(item.field, { page: item.page, itemId: item.id, where: t('formBuild.locations.fieldItem') });
    } else if (item.kind === 'table') {
      for (let ri = 0; ri < item.rows.length; ri += 1) {
        for (let ci = 0; ci < item.rows[ri].length; ci += 1) {
          const cell = item.rows[ri][ci];
          if (typeof cell !== 'string') continue;
          PLACEHOLDER_RE.lastIndex = 0;
          let match;
          while ((match = PLACEHOLDER_RE.exec(cell)) !== null) {
            add(match[1], { page: item.page, itemId: item.id, where: t('formBuild.locations.tableCell', { row: ri + 1, column: ci + 1 }) });
          }
        }
      }
    }
  }
  const list = [];
  let total = 0;
  for (const entry of map.values()) {
    total += entry.locations.length;
    list.push({
      field: entry.field, count: entry.locations.length,
      itemIds: [...new Set(entry.locations.map((loc) => loc.itemId))],
      locations: entry.locations, provided: !missingNames.has(entry.field)
    });
  }
  return { occurrences: total, distinct: list.length, names: list.map((entry) => entry.field), list };
}

export function contentSummary(item, t) {
  if (item.kind === 'text') return t('formBuild.contentSummary.text', { preview: truncate(item.text, 60) });
  if (item.kind === 'field') {
    if (item.missing) return t('formBuild.contentSummary.fieldMissing', { field: item.field, placeholder: '{' + item.field + '}' });
    return t('formBuild.contentSummary.field', { field: item.field, value: truncate(item.value, 40) });
  }
  if (item.kind === 'table') return t('formBuild.contentSummary.table', { columns: item.columns.length, rows: item.rows.length });
  if (item.kind === 'line') return t('formBuild.contentSummary.line');
  return t('formBuild.contentSummary.rect');
}

function analyzeSmartformBuild(snapshot, layout, t) {
  const buildWarnings = [];
  let target = null;
  let targetProvided = false;
  if (hasOwn(snapshot, 'build')) {
    targetProvided = true;
    target = normalizeBuildTarget(snapshot.build, layout.form);
  } else {
    buildWarnings.push({
      code: 'BUILD_META_NOT_PROVIDED', severity: 'amber', source: 'build', page: null, itemId: null,
      message: t('formBuild.warnings.BUILD_META_NOT_PROVIDED')
    });
  }
  const planTarget = targetProvided
    ? { provided: true, ...target }
    : { provided: false, formName: null, package: null, transport: null, owner: null, note: null, matchesLayoutName: null };
  const byConstruct = {};
  for (const code of CONSTRUCT_CODES) byConstruct[code] = 0;
  const mapping = layout.items.map((item) => {
    const entry = {
      itemId: item.id, page: item.page, kind: item.kind, construct: CONSTRUCT_BY_KIND[item.kind],
      x: item.x, y: item.y, w: item.w, h: item.h, warningCodes: [...item.warningCodes]
    };
    byConstruct[entry.construct] += 1;
    if (item.kind === 'text') {
      entry.textLines = item.text.split(/\r?\n/).length;
      entry.textChars = item.text.length;
      entry.preview = truncate(item.text, 80);
    } else if (item.kind === 'field') {
      entry.field = item.field;
      entry.sampleProvided = !item.missing;
    } else if (item.kind === 'table') {
      entry.columns = item.columns.length;
      entry.rows = item.rows.length;
      entry.cells = item.rows.length * item.columns.length;
      entry.columnWidthsMm = [...item.tableLayout.columnWidthsMm];
      entry.tableWidthMm = item.tableLayout.tableWidthMm;
      entry.tableHeightMm = item.tableLayout.tableHeightMm;
      entry.rowHeightMm = item.tableLayout.rowHeightMm;
      entry.columnOverflow = item.tableLayout.columnOverflow;
      entry.rowOverflow = item.tableLayout.rowOverflow;
    } else if (item.kind === 'line') {
      entry.x1 = item.x; entry.y1 = item.y; entry.x2 = item.x + item.w; entry.y2 = item.y + item.h;
      entry.dash = item.style.dash;
      entry.strokeWidthMm = item.style.strokeWidthMm;
    } else {
      entry.fill = item.style.fill;
      entry.stroke = item.style.stroke;
      entry.strokeWidthMm = item.style.strokeWidthMm;
    }
    return entry;
  });
  const tables = layout.items.filter((item) => item.kind === 'table').map((item) => ({
    itemId: item.id, page: item.page, columns: item.columns.length, rows: item.rows.length, cells: item.rows.length * item.columns.length,
    declaredWidthMm: item.w, declaredHeightMm: item.h,
    requiredWidthMm: item.tableLayout.tableWidthMm, requiredHeightMm: item.tableLayout.tableHeightMm,
    rowHeightMm: item.tableLayout.rowHeightMm, columnWidthsMm: [...item.tableLayout.columnWidthsMm],
    columnOverflow: item.tableLayout.columnOverflow, rowOverflow: item.tableLayout.rowOverflow,
    warningCodes: [...item.warningCodes]
  }));
  const fieldReferences = collectFieldReferences(layout.items, layout.missingFields, t);
  return {
    targetProvided, target: planTarget, buildWarnings, mapping, mappingSummary: { total: mapping.length, byConstruct, byKind: { ...layout.summary.items.byKind } },
    tables, fieldReferences
  };
}

function conversionRule(t, kind) {
  const def = ADOBE_TARGETS[kind];
  const manualRequired = def.status === 'manualReview';
  return {
    kind,
    target: tKey(t, 'formBuild.conversion.rules.', kind + '.target'),
    targetCode: def.target,
    status: def.status,
    manualRequired,
    effortMinutes: def.effortMinutes,
    note: tKey(t, 'formBuild.conversion.rules.', kind + '.note'),
    manualSteps: manualRequired ? [tKey(t, 'formBuild.conversion.rules.', kind + '.step1'), tKey(t, 'formBuild.conversion.rules.', kind + '.step2')] : []
  };
}

function analyzeConversion(layout, t) {
  const rules = ITEM_KINDS.map((kind) => conversionRule(t, kind));
  const byKindRule = {};
  for (const rule of rules) byKindRule[rule.kind] = rule;
  const mappings = layout.items.map((item) => {
    const rule = byKindRule[item.kind];
    const def = ADOBE_TARGETS[item.kind];
    return {
      itemId: item.id, page: item.page, kind: item.kind, target: rule.target, targetCode: def.target,
      status: def.status, manualRequired: rule.manualRequired, effortMinutes: def.effortMinutes,
      basis: tKey(t, 'formBuild.conversion.basis.', item.kind),
      manualSteps: [...rule.manualSteps],
      summary: contentSummary(item, t),
      x: item.x, y: item.y, w: item.w, h: item.h,
      warningCodes: [...item.warningCodes], missingFields: [...item.missingFields]
    };
  });
  const byStatus = { equivalent: 0, manualReview: 0, unsupported: 0 };
  let manualElements = 0;
  let totalMinutes = 0;
  for (const mapping of mappings) {
    byStatus[mapping.status] += 1;
    if (mapping.manualRequired) manualElements += 1;
    totalMinutes += mapping.effortMinutes;
  }
  const effortByKind = {};
  for (const kind of ITEM_KINDS) effortByKind[kind] = layout.summary.items.byKind[kind] * ADOBE_TARGETS[kind].effortMinutes;
  const gaps = GAP_CODES.map((code, index) => ({
    id: 'GAP-' + pad3(index + 1) + '-' + code, code, status: GAP_STATUS[code],
    title: tKey(t, 'formBuild.conversion.gaps.', code + '.title'),
    description: tKey(t, 'formBuild.conversion.gaps.', code + '.description'),
    advice: tKey(t, 'formBuild.conversion.gaps.', code + '.advice')
  }));
  const manualPlan = [];
  let mp = 0;
  for (const rule of rules) {
    if (!rule.manualRequired || layout.summary.items.byKind[rule.kind] === 0) continue;
    mp += 1;
    manualPlan.push({
      id: 'MP-' + pad3(mp), title: t('formBuild.conversion.manualRuleTitle', { kind: tKey(t, 'formBuild.kinds.', rule.kind), target: rule.target }),
      steps: [...rule.manualSteps], status: 'pending', source: 'conversionRule', kind: rule.kind
    });
  }
  for (const gap of gaps) {
    if (gap.status !== 'unverified') continue;
    mp += 1;
    manualPlan.push({ id: 'MP-' + pad3(mp), title: gap.title, steps: [gap.advice], status: 'pending', source: 'gap', code: gap.code });
  }
  const gapUnverified = gaps.filter((gap) => gap.status === 'unverified').length;
  const gapUnavailable = gaps.filter((gap) => gap.status === 'unavailable').length;
  const mappingTypesPresent = ITEM_KINDS.filter((kind) => layout.summary.items.byKind[kind] > 0);
  return {
    rules, mappings, byStatus, manualElements, gapUnverified, gapUnavailable, gaps, manualPlan,
    mappingTypes: mappingTypesPresent.length, mappingTypesPresent,
    effort: { unit: 'minutes', totalMinutes, byKind: effortByKind, heuristic: true },
    manualTotal: manualElements + gapUnverified
  };
}

function analyzeAdobeBuild(layout, t) {
  const groups = [];
  for (const def of ADOBE_GROUP_DEFS) {
    const ids = layout.items.filter((item) => def.kinds.includes(item.kind)).map((item) => item.id);
    if (ids.length === 0) continue;
    groups.push({
      key: def.key, kinds: [...def.kinds], itemIds: ids, count: ids.length,
      title: tKey(t, 'formBuild.adobe.groups.', def.key + '.title'),
      description: tKey(t, 'formBuild.adobe.groups.', def.key + '.description')
    });
  }
  const fieldRefs = collectFieldReferences(layout.items, layout.missingFields, t);
  const potentialFieldBindings = fieldRefs.list.map((entry) => ({
    field: entry.field, count: entry.count, itemIds: entry.itemIds, locations: entry.locations,
    sampleProvided: entry.provided, status: 'candidate', bound: false, target: null
  }));
  const missingCapabilities = MISSING_CAPABILITY_IDS.map((capId) => ({
    id: capId, title: tKey(t, 'formBuild.adobe.capabilities.', capId + '.title'),
    description: tKey(t, 'formBuild.adobe.capabilities.', capId + '.description'),
    impact: tKey(t, 'formBuild.adobe.capabilities.', capId + '.impact'), status: 'unavailable'
  }));
  const prerequisites = ADOBE_PREREQUISITE_CODES.map((code, index) => ({
    id: 'PRE-' + pad3(index + 1), code, title: tKey(t, 'formBuild.adobe.prerequisites.', code + '.title'),
    detail: tKey(t, 'formBuild.adobe.prerequisites.', code + '.detail'), status: 'pending'
  }));
  const futureWriteGate = FUTURE_WRITE_GATE_CODES.map((code, index) => ({
    id: 'GATE-' + pad3(index + 1), code, title: tKey(t, 'formBuild.adobe.writeGate.', code + '.title'),
    detail: tKey(t, 'formBuild.adobe.writeGate.', code + '.detail'), status: 'pending'
  }));
  const groupedCount = groups.reduce((sum, group) => sum + group.count, 0);
  return { groups, groupedCount, fieldReferences: fieldRefs, potentialFieldBindings, missingCapabilities, prerequisites, futureWriteGate };
}

export function analyzeFormBuild(snapshot, { t, skill, sha256 = '' } = {}) {
  if (typeof t !== 'function') throw new Error('form-build 需要注入语言翻译函数 t');
  if (!SKILLS.includes(skill)) throw new CliError('INVALID_ARGUMENTS', '未知的表单构建技能: ' + skill);
  if (!isPlainObject(snapshot)) throw new CliError('INVALID_SNAPSHOT', '快照顶层必须是 JSON 对象');
  if (snapshot.schemaVersion !== 1) throw new CliError('UNSUPPORTED_SNAPSHOT_VERSION', '仅支持 schemaVersion: 1 的布局快照');
  const layout = analyzeFormPreview(snapshot, { t, skill: LAYOUT_SKILL[skill] });
  const base = { skill, layout, snapshot, sha256 };
  if (skill === 'smartform-build') return { ...base, smartform: analyzeSmartformBuild(snapshot, layout, t) };
  if (skill === 'smartform-to-adobe') return { ...base, conversion: analyzeConversion(layout, t) };
  return { ...base, adobe: analyzeAdobeBuild(layout, t) };
}

function snapshotOf(model) {
  const meta = model.layout.meta;
  return {
    id: meta.id, synthetic: meta.synthetic, capturedAt: meta.capturedAt, source: meta.source,
    system: meta.system === undefined ? null : meta.system, sha256: model.sha256 || null
  };
}

function formOf(model) {
  const form = model.layout.form;
  return { name: form.name, title: form.title, description: form.description };
}

function paperOf(page, t) { return page.size === null ? t('formBuild.customSize') : page.size; }

function pageKindsText(layout, pageIndex, t) {
  const counts = { text: 0, field: 0, table: 0, line: 0, rect: 0 };
  for (const item of layout.items) if (item.page === pageIndex) counts[item.kind] += 1;
  const parts = ITEM_KINDS.filter((kind) => counts[kind] > 0).map((kind) => tKey(t, 'formBuild.kinds.', kind) + ' ' + counts[kind]);
  return parts.length ? parts.join(' · ') : t('formBuild.emptyValue');
}

function missingRows(missingFields, t) {
  return missingFields.map((entry) => [
    { text: entry.field, mono: true },
    String(entry.count),
    entry.locations.map((loc) => t('formBuild.locations.pageItem', { page: loc.page, itemId: loc.itemId }) + ' · ' + loc.where).join('；')
  ]);
}

function warningRows(warnings, t) {
  return warnings.map((warning) => [
    { text: warning.code, mono: true },
    warning.itemId
      ? t('formBuild.locations.pageItem', { page: warning.page, itemId: warning.itemId })
      : (warning.page ? t('formBuild.locations.page', { page: warning.page }) : t('formBuild.locations.global')),
    tKey(t, 'formBuild.source.', (warning.source === 'build' ? 'build' : 'layout')),
    warning.message
  ]);
}

function executionRows(t, skill) {
  return SKILL_EXECUTION_ROWS[skill].map((key) => {
    const connectedKey = key === 'sapConnected';
    return [
      tKey(t, 'formBuild.execution.rows.', key),
      { badge: tKey(t, 'formBuild.execution.status.', (connectedKey ? 'notConnected' : 'notExecuted')), tone: connectedKey ? 'gray' : 'amber' },
      t('formBuild.execution.rowNote')
    ];
  });
}

function executionSection(t, skill) {
  return {
    id: 'execution', kind: 'table', title: t('formBuild.sections.execution.title'), description: t('formBuild.sections.execution.description'),
    columns: [{ label: t('formBuild.columns.executionItem') }, { label: t('formBuild.columns.executionStatus') }, { label: t('formBuild.columns.executionNote') }],
    rows: executionRows(t, skill), emptyText: t('formBuild.sections.execution.empty')
  };
}

function warningsSection(t, warnings) {
  return {
    id: 'warnings', kind: 'table', title: t('formBuild.sections.warnings.title'), description: t('formBuild.sections.warnings.description'),
    columns: [{ label: t('formBuild.columns.warningCode') }, { label: t('formBuild.columns.warningLocation') }, { label: t('formBuild.columns.source') }, { label: t('formBuild.columns.warningMessage') }],
    rows: warningRows(warnings, t), emptyText: t('formBuild.sections.warnings.empty')
  };
}

function missingFieldsSection(t, missingFields) {
  return {
    id: 'missingFields', kind: 'table', title: t('formBuild.sections.missingFields.title'), description: t('formBuild.sections.missingFields.description'),
    columns: [{ label: t('formBuild.columns.field') }, { label: t('formBuild.columns.referenceCount') }, { label: t('formBuild.columns.locations') }],
    rows: missingRows(missingFields, t), emptyText: t('formBuild.sections.missingFields.empty')
  };
}

function mappingDetail(entry, t) {
  if (entry.kind === 'text') return t('formBuild.mappingDetail.text', { lines: entry.textLines, chars: entry.textChars });
  if (entry.kind === 'field') return t('formBuild.mappingDetail.field', { field: entry.field }) + (entry.sampleProvided ? '' : ' · ' + t('formBuild.sampleState.missing'));
  if (entry.kind === 'table') return t('formBuild.mappingDetail.table', { columns: entry.columns, rows: entry.rows, cells: entry.cells });
  if (entry.kind === 'line') return t('formBuild.mappingDetail.line', { x1: fmtNum(entry.x1), y1: fmtNum(entry.y1), x2: fmtNum(entry.x2), y2: fmtNum(entry.y2) });
  return t('formBuild.mappingDetail.rect', { w: fmtNum(entry.w), h: fmtNum(entry.h), fill: entry.fill, stroke: entry.stroke });
}

function tableOverflowText(table, t) {
  const parts = [];
  if (table.columnOverflow) parts.push(t('formBuild.tables.overflowColumn'));
  if (table.rowOverflow) parts.push(t('formBuild.tables.overflowRow'));
  return parts.length ? parts.join(' · ') : t('formBuild.tables.noOverflow');
}

function targetRows(t, target, targetProvided, form) {
  const na = t('formBuild.target.notProvided');
  return [
    [t('formBuild.target.formName'), target.formName || na, targetProvided ? (target.matchesLayoutName ? t('formBuild.target.nameMatches') : t('formBuild.target.nameDiffers')) : t('formBuild.target.missingNote')],
    [t('formBuild.target.package'), target.package || na, target.package === '$TMP' ? t('formBuild.target.localPackage') : (target.package ? t('formBuild.target.customPackage') : t('formBuild.target.missingNote'))],
    [t('formBuild.target.transport'), target.transport || (target.package === '$TMP' ? t('formBuild.emptyValue') : na), target.package === '$TMP' ? t('formBuild.target.localPackage') : (targetProvided ? t('formBuild.target.transportChecked') : t('formBuild.target.missingNote'))],
    [t('formBuild.target.owner'), target.owner || na, t('formBuild.emptyValue')],
    [t('formBuild.target.note'), target.note || na, t('formBuild.emptyValue')],
    [t('formBuild.target.layoutName'), form.name || na, t('formBuild.target.layoutReadOnly')],
    [t('formBuild.target.layoutTitle'), form.title || na, t('formBuild.target.layoutReadOnly')],
    [t('formBuild.target.layoutDescription'), form.description || na, t('formBuild.target.layoutReadOnly')]
  ];
}

function buildSmartformBuildReport(model, ctx) {
  const { t, generatedAt, language } = ctx;
  const layout = model.layout;
  const sm = model.smartform;
  const id = ctx.reportId || layout.meta.id;
  const artifacts = ctx.artifactPaths || {};
  const buildDir = artifacts.buildDir || ('sap-artifacts/forms/build/' + id);
  const htmlPath = artifacts.htmlPath || (buildDir + '/' + id + '-smartform-build-zh-CN.html');
  const markdownPath = artifacts.markdownPath || (buildDir + '/' + id + '-smartform-build-zh-CN.md');
  const jsonPath = artifacts.jsonPath || (buildDir + '/' + id + '-smartform-build-zh-CN.json');
  const previewPath = artifacts.previewPath || ('sap-artifacts/forms/preview/' + id + '/' + id + '-smartform-preview-zh-CN.html');
  const layoutWarnings = layout.warnings.map((warning) => ({ ...warning, source: 'layout' }));
  const warnings = [...layoutWarnings, ...sm.buildWarnings].map((warning, index) => ({ ...warning, id: 'W-' + pad3(index + 1) }));
  const warningInfo = warningSummary(warnings, layout.summary, sm.buildWarnings.length);
  const execution = { ...EXECUTION_DEFAULT };
  const writeGate = { intent: false, capability: 'unavailable', applied: false };
  const target = sm.target;
  const targetProvided = sm.targetProvided;
  const form = formOf(model);
  const snapshot = snapshotOf(model);
  const byKind = layout.summary.items.byKind;
  const b = warningInfo.breakdown;
  const preconditionList = PRECONDITION_CODES.map((code, index) => ({
    id: 'PRE-' + pad3(index + 1), code, title: tKey(t, 'formBuild.smartform.preconditions.', code + '.title'),
    detail: tKey(t, 'formBuild.smartform.preconditions.', code + '.detail'), status: 'pending'
  }));
  const acceptanceChecklist = ACCEPTANCE_CODES.map((code, index) => ({
    id: 'ACC-' + pad3(index + 1), code, title: tKey(t, 'formBuild.smartform.acceptance.', code + '.title'),
    detail: tKey(t, 'formBuild.smartform.acceptance.', code + '.detail'), status: 'notExecuted'
  }));
  const risks = RISK_CODES.map((code, index) => ({
    id: 'RISK-' + pad3(index + 1), code, severity: 'amber',
    title: tKey(t, 'formBuild.smartform.risks.', code + '.title'), detail: tKey(t, 'formBuild.smartform.risks.', code + '.detail')
  }));
  const deliverables = [
    { id: 'DEL-001', kind: 'jsonBundle', path: jsonPath, status: 'generated' },
    { id: 'DEL-002', kind: 'htmlReport', path: htmlPath, status: 'generated' },
    { id: 'DEL-003', kind: 'markdownReport', path: markdownPath, status: 'generated' },
    { id: 'DEL-004', kind: 'offlinePreview', path: previewPath, status: 'notGenerated' }
  ];
  const kpis = [
    { key: 'target', label: t('formBuild.kpis.target.label'), value: target.formName || t('formBuild.target.notProvided'),
      note: targetProvided ? t('formBuild.kpis.target.note', { package: target.package, transport: target.transport || t('formBuild.target.localPackage') }) : t('formBuild.kpis.target.noteMissing') },
    { key: 'pages', label: t('formBuild.kpis.pages.label'), value: String(layout.summary.pages.total), note: t('formBuild.kpis.pages.note', { portrait: layout.summary.pages.portrait, landscape: layout.summary.pages.landscape }) },
    { key: 'items', label: t('formBuild.kpis.items.label'), value: String(layout.summary.items.total), note: t('formBuild.kpis.items.note', { text: byKind.text, field: byKind.field, table: byKind.table, line: byKind.line, rect: byKind.rect }) },
    { key: 'fieldRefs', label: t('formBuild.kpis.fieldRefs.label'), value: String(sm.fieldReferences.distinct), note: t('formBuild.kpis.fieldRefs.note', { occurrences: sm.fieldReferences.occurrences }) },
    { key: 'tables', label: t('formBuild.kpis.tables.label'), value: String(layout.summary.tables.count), note: t('formBuild.kpis.tables.note', { rows: layout.summary.tables.rows, columns: layout.summary.tables.columns, cells: layout.summary.tables.cells }) },
    { key: 'warnings', label: t('formBuild.kpis.warnings.label'), value: String(warningInfo.total), note: t('formBuild.kpis.warnings.note', { outside: b.outsidePage + b.outsidePrintable, table: b.tableColumnOverflow + b.tableRowOverflow + b.tableNoRows, missing: b.missingSampleData, empty: b.emptyPage, buildMeta: b.buildMeta }) }
  ];
  const summary = t('formBuild.summary.smartformBuild', {
    pages: layout.summary.pages.total, items: layout.summary.items.total,
    text: byKind.text, field: byKind.field, table: byKind.table, line: byKind.line, rect: byKind.rect,
    fieldRefs: sm.fieldReferences.occurrences, distinctFields: sm.fieldReferences.distinct,
    tableCount: layout.summary.tables.count, tableRows: layout.summary.tables.rows,
    warnings: warningInfo.total, missing: layout.summary.missingFields.occurrences
  });
  const verdict = t('formBuild.verdict.smartformBuild', { warnings: warningInfo.total });
  const itemById = new Map(layout.items.map((item) => [item.id, item]));
  const mappingRows = sm.mapping.map((entry) => [
    { text: entry.itemId, mono: true }, String(entry.page), { badge: tKey(t, 'formBuild.kinds.', entry.kind), tone: 'blue' },
    tKey(t, 'formBuild.constructs.', entry.construct), contentSummary(itemById.get(entry.itemId), t),
    fmtNum(entry.x) + ', ' + fmtNum(entry.y), fmtNum(entry.w) + ' × ' + fmtNum(entry.h), mappingDetail(entry, t),
    entry.warningCodes.length ? { badge: t('formBuild.badge.warning'), tone: 'amber', sub: entry.warningCodes.join(' · ') } : t('formBuild.emptyValue')
  ]);
  const fieldRefRows = sm.fieldReferences.list.map((entry) => [
    { text: entry.field, mono: true }, String(entry.count),
    entry.locations.map((loc) => t('formBuild.locations.pageItem', { page: loc.page, itemId: loc.itemId }) + ' · ' + loc.where).join('；'),
    { badge: entry.provided ? t('formBuild.sampleState.provided') : t('formBuild.sampleState.missing'), tone: entry.provided ? 'green' : 'amber' }
  ]);
  const tableRows = sm.tables.map((table) => [
    { text: table.itemId, mono: true }, String(table.page), String(table.columns), String(table.rows), String(table.cells),
    fmtNum(table.declaredWidthMm) + ' × ' + fmtNum(table.declaredHeightMm), fmtNum(table.requiredWidthMm) + ' × ' + fmtNum(table.requiredHeightMm),
    { badge: tableOverflowText(table, t), tone: table.columnOverflow || table.rowOverflow ? 'amber' : 'green' }
  ]);
  const preconditionRows = preconditionList.map((pre) => [{ text: pre.id, mono: true }, pre.title, pre.detail, { badge: tKey(t, 'formBuild.status.', pre.status), tone: 'amber' }]);
  const deliverableRows = deliverables.map((del) => [
    { text: del.id, mono: true }, tKey(t, 'formBuild.smartform.deliverables.', del.kind + '.label'), { text: del.path, mono: true },
    { badge: tKey(t, 'formBuild.status.', del.status), tone: del.status === 'generated' ? 'green' : 'gray' },
    tKey(t, 'formBuild.smartform.deliverables.', del.kind + '.note')
  ]);
  const acceptanceRows = acceptanceChecklist.map((acc) => [{ text: acc.id, mono: true }, acc.title, acc.detail, { badge: tKey(t, 'formBuild.status.', acc.status), tone: 'amber' }]);
  const sections = [
    { id: 'target', kind: 'table', title: t('formBuild.sections.target.title'), description: t('formBuild.sections.target.description'),
      columns: [{ label: t('formBuild.columns.label') }, { label: t('formBuild.columns.value') }, { label: t('formBuild.columns.remark') }],
      rows: targetRows(t, target, targetProvided, form), emptyText: t('formBuild.sections.target.empty') },
    { id: 'mapping', kind: 'table', title: t('formBuild.sections.mapping.title'), description: t('formBuild.sections.mapping.description'),
      columns: [{ label: t('formBuild.columns.itemId') }, { label: t('formBuild.columns.page') }, { label: t('formBuild.columns.kind') },
        { label: t('formBuild.columns.construct') }, { label: t('formBuild.columns.content') }, { label: t('formBuild.columns.position') },
        { label: t('formBuild.columns.size') }, { label: t('formBuild.columns.mappingNote') }, { label: t('formBuild.columns.warnings') }],
      rows: mappingRows, emptyText: t('formBuild.sections.mapping.empty') },
    { id: 'fieldReferences', kind: 'table', title: t('formBuild.sections.fieldReferences.title'), description: t('formBuild.sections.fieldReferences.description'),
      columns: [{ label: t('formBuild.columns.field') }, { label: t('formBuild.columns.referenceCount') }, { label: t('formBuild.columns.locations') }, { label: t('formBuild.columns.sampleState') }],
      rows: fieldRefRows, emptyText: t('formBuild.sections.fieldReferences.empty') },
    { id: 'tables', kind: 'table', title: t('formBuild.sections.tables.title'), description: t('formBuild.sections.tables.description'),
      columns: [{ label: t('formBuild.columns.tableId') }, { label: t('formBuild.columns.page') }, { label: t('formBuild.columns.columns') },
        { label: t('formBuild.columns.dataRows') }, { label: t('formBuild.columns.cells') }, { label: t('formBuild.columns.declaredSize') },
        { label: t('formBuild.columns.requiredSize') }, { label: t('formBuild.columns.tableState') }],
      rows: tableRows, emptyText: t('formBuild.sections.tables.empty') },
    { id: 'preconditions', kind: 'table', title: t('formBuild.sections.preconditions.title'), description: t('formBuild.sections.preconditions.description'),
      columns: [{ label: t('formBuild.columns.code') }, { label: t('formBuild.columns.precondition') }, { label: t('formBuild.columns.detail') }, { label: t('formBuild.columns.status') }],
      rows: preconditionRows, emptyText: t('formBuild.sections.preconditions.empty') },
    { id: 'deliverables', kind: 'table', title: t('formBuild.sections.deliverables.title'), description: t('formBuild.sections.deliverables.description'),
      columns: [{ label: t('formBuild.columns.code') }, { label: t('formBuild.columns.deliverable') }, { label: t('formBuild.columns.path') },
        { label: t('formBuild.columns.status') }, { label: t('formBuild.columns.remark') }],
      rows: deliverableRows, emptyText: t('formBuild.sections.deliverables.empty') },
    { id: 'acceptance', kind: 'table', title: t('formBuild.sections.acceptance.title'), description: t('formBuild.sections.acceptance.description'),
      columns: [{ label: t('formBuild.columns.code') }, { label: t('formBuild.columns.acceptanceItem') }, { label: t('formBuild.columns.detail') }, { label: t('formBuild.columns.status') }],
      rows: acceptanceRows, emptyText: t('formBuild.sections.acceptance.empty') },
    { id: 'risks', kind: 'list', title: t('formBuild.sections.risks.title'), description: t('formBuild.sections.risks.description'),
      items: risks.map((risk) => ({ title: risk.title, body: risk.detail, badge: t('formBuild.badge.risk'), tone: 'amber', meta: [{ label: t('formBuild.columns.code'), value: risk.code }] })),
      emptyText: t('formBuild.sections.risks.empty') },
    warningsSection(t, warnings),
    missingFieldsSection(t, layout.missingFields),
    executionSection(t, 'smartform-build')
  ];
  const notices = [
    t('formBuild.notices.smartformBuild.offline'),
    t('formBuild.notices.smartformBuild.snapshotScope'),
    t('formBuild.notices.smartformBuild.writeGate'),
    t('formBuild.notices.smartformBuild.noRealOutput'),
    t('formBuild.notices.smartformBuild.notImplemented')
  ];
  const bundle = {
    kind: 'smartform-offline-build-spec', schemaVersion: 1, bundleId: id, deterministic: true,
    target, targetProvided, mapping: sm.mapping, mappingSummary: sm.mappingSummary, fieldReferences: sm.fieldReferences,
    tables: sm.tables, preconditions: preconditionList, acceptanceChecklist, risks, notExecuted: true
  };
  const plan = {
    stage: 'offline-smartform-build-spec', target, targetProvided, mappingRule: t('formBuild.smartform.mappingRule'),
    preconditions: preconditionList, deliverables, acceptanceChecklist, risks,
    offlinePreview: { path: previewPath, generated: false, note: t('formBuild.smartform.previewNote') },
    notExecuted: true
  };
  const resultSummary = {
    snapshotSynthetic: snapshot.synthetic,
    pages: layout.summary.pages, items: layout.summary.items, tables: layout.summary.tables, missingFields: layout.summary.missingFields,
    fieldReferences: { occurrences: sm.fieldReferences.occurrences, distinct: sm.fieldReferences.distinct, names: sm.fieldReferences.names },
    mapping: { total: sm.mappingSummary.total, byConstruct: sm.mappingSummary.byConstruct, byKind: sm.mappingSummary.byKind },
    warnings: warningInfo, build: { provided: targetProvided, targetReady: targetProvided, formName: target.formName, package: target.package, transport: target.transport, owner: target.owner, note: target.note, matchesLayoutName: target.matchesLayoutName },
    preconditions: preconditionList.length, deliverables: deliverables.length, acceptanceChecklist: acceptanceChecklist.length, risks: risks.length,
    notExecuted: true, write: writeGate
  };
  return {
    kind: 'smartform-build', skill: 'smartform-build', schemaVersion: 1, language, generatedAt, id,
    title: t('formBuild.skills.smartform-build.title'), subtitle: t('formBuild.skills.smartform-build.subtitle'),
    verdict, tone: 'amber', summary, snapshot, form, kpis, sections, notices,
    pages: layout.pages, items: layout.items, layoutWarnings, missingFields: layout.missingFields,
    warnings, notExecuted: true, execution, writeGate, bundle, plan, resultSummary
  };
}

function buildToAdobeReport(model, ctx) {
  const { t, generatedAt, language } = ctx;
  const layout = model.layout;
  const conv = model.conversion;
  const id = ctx.reportId || layout.meta.id;
  const warnings = layout.warnings.map((warning) => ({ ...warning, source: 'layout' }));
  const warningInfo = warningSummary(warnings, layout.summary, 0);
  const execution = { ...EXECUTION_DEFAULT };
  const writeGate = { intent: false, capability: 'unavailable', applied: false };
  const form = formOf(model);
  const snapshot = snapshotOf(model);
  const byKind = layout.summary.items.byKind;
  const b = warningInfo.breakdown;
  const gaps = conv.gaps;
  const manualTotal = conv.manualTotal;
  const kpis = [
    { key: 'pages', label: t('formBuild.kpis.pages.label'), value: String(layout.summary.pages.total), note: t('formBuild.kpis.pages.note', { portrait: layout.summary.pages.portrait, landscape: layout.summary.pages.landscape }) },
    { key: 'items', label: t('formBuild.kpis.items.label'), value: String(layout.summary.items.total), note: t('formBuild.kpis.items.note', { text: byKind.text, field: byKind.field, table: byKind.table, line: byKind.line, rect: byKind.rect }) },
    { key: 'mappingTypes', label: t('formBuild.kpis.mappingTypes.label'), value: String(conv.mappingTypes), note: t('formBuild.kpis.mappingTypes.note', { rules: conv.rules.length }) },
    { key: 'manual', label: t('formBuild.kpis.manual.label'), value: String(manualTotal), note: t('formBuild.kpis.manual.note', { elements: conv.manualElements, gaps: conv.gapUnverified }) },
    { key: 'gaps', label: t('formBuild.kpis.gaps.label'), value: String(gaps.length), note: t('formBuild.kpis.gaps.note', { unverified: conv.gapUnverified, unavailable: conv.gapUnavailable }) },
    { key: 'warnings', label: t('formBuild.kpis.warnings.label'), value: String(warningInfo.total), note: t('formBuild.kpis.warnings.noteGeneric', { outside: b.outsidePage + b.outsidePrintable, table: b.tableColumnOverflow + b.tableRowOverflow + b.tableNoRows, missing: b.missingSampleData, empty: b.emptyPage }) },
    { key: 'effort', label: t('formBuild.kpis.effort.label'), value: t('formBuild.kpis.effort.value', { minutes: conv.effort.totalMinutes }), note: t('formBuild.kpis.effort.note') }
  ];
  const summary = t('formBuild.summary.toAdobe', {
    pages: layout.summary.pages.total, items: layout.summary.items.total, mappingTypes: conv.mappingTypes, rules: conv.rules.length,
    mappings: conv.mappings.length, manual: manualTotal, gaps: gaps.length, unverified: conv.gapUnverified, warnings: warningInfo.total
  });
  const verdict = t('formBuild.verdict.toAdobe', { mappings: conv.mappings.length, manual: manualTotal, gaps: gaps.length, warnings: warningInfo.total });
  const pageRows = layout.pages.map((page) => [
    String(page.index), paperOf(page, t), tKey(t, 'formBuild.orientation.', page.orientation),
    fmtNum(page.widthMm) + ' × ' + fmtNum(page.heightMm),
    [page.marginsMm.top, page.marginsMm.right, page.marginsMm.bottom, page.marginsMm.left].map((v) => fmtNum(v)).join(' / '),
    String(page.itemCount), pageKindsText(layout, page.index, t)
  ]);
  const ruleRows = conv.rules.map((rule) => [
    { badge: tKey(t, 'formBuild.kinds.', rule.kind), tone: 'blue' }, rule.target,
    { badge: tKey(t, 'formBuild.status.', rule.status), tone: rule.status === 'manualReview' ? 'amber' : 'green' },
    rule.manualRequired ? t('formBuild.yes') : t('formBuild.no'), String(rule.effortMinutes), rule.note,
    rule.manualSteps.length ? rule.manualSteps.join('；') : t('formBuild.emptyValue')
  ]);
  const mappingRows = conv.mappings.map((entry) => [
    { text: entry.itemId, mono: true }, String(entry.page), { badge: tKey(t, 'formBuild.kinds.', entry.kind), tone: 'blue' },
    entry.target, { badge: tKey(t, 'formBuild.status.', entry.status), tone: entry.status === 'manualReview' ? 'amber' : 'green' },
    String(entry.effortMinutes), entry.summary,
    entry.manualSteps.length ? entry.manualSteps.join('；') : entry.basis
  ]);
  const gapRows = gaps.map((gap) => [
    { text: gap.id, mono: true }, gap.title,
    { badge: tKey(t, 'formBuild.status.', gap.status), tone: gap.status === 'unavailable' ? 'red' : 'amber' },
    gap.description, gap.advice
  ]);
  const sections = [
    { id: 'scope', kind: 'paragraph', title: t('formBuild.sections.scope.title'), description: t('formBuild.sections.scope.description'),
      paragraphs: [
        t('formBuild.conversion.scopeP1', { formName: form.name, formTitle: form.title, formDescription: form.description || t('formBuild.target.notProvided') }),
        t('formBuild.conversion.scopeP2', { snapshotId: snapshot.id })
      ], emptyText: t('formBuild.sections.scope.empty') },
    { id: 'pages', kind: 'table', title: t('formBuild.sections.pages.title'), description: t('formBuild.sections.pages.description'),
      columns: [{ label: t('formBuild.columns.pageNo') }, { label: t('formBuild.columns.paper') }, { label: t('formBuild.columns.orientation') },
        { label: t('formBuild.columns.pageSizeMm') }, { label: t('formBuild.columns.margins') }, { label: t('formBuild.columns.itemCount') }, { label: t('formBuild.columns.itemKinds') }],
      rows: pageRows, emptyText: t('formBuild.sections.pages.empty') },
    { id: 'rules', kind: 'table', title: t('formBuild.sections.rules.title'), description: t('formBuild.sections.rules.description'),
      columns: [{ label: t('formBuild.columns.kind') }, { label: t('formBuild.columns.adobeTarget') }, { label: t('formBuild.columns.mappingStatus') },
        { label: t('formBuild.columns.manualRequired') }, { label: t('formBuild.columns.effortMinutes') }, { label: t('formBuild.columns.ruleNote') }, { label: t('formBuild.columns.manualSteps') }],
      rows: ruleRows, emptyText: t('formBuild.sections.rules.empty') },
    { id: 'mapping', kind: 'table', title: t('formBuild.sections.mapping.title'), description: t('formBuild.sections.mapping.description'),
      columns: [{ label: t('formBuild.columns.itemId') }, { label: t('formBuild.columns.page') }, { label: t('formBuild.columns.kind') },
        { label: t('formBuild.columns.adobeTarget') }, { label: t('formBuild.columns.mappingStatus') }, { label: t('formBuild.columns.effortMinutes') },
        { label: t('formBuild.columns.elementSummary') }, { label: t('formBuild.columns.manualSteps') }],
      rows: mappingRows, emptyText: t('formBuild.sections.mapping.empty') },
    { id: 'gaps', kind: 'table', title: t('formBuild.sections.gaps.title'), description: t('formBuild.sections.gaps.description'),
      columns: [{ label: t('formBuild.columns.code') }, { label: t('formBuild.columns.gapTitle') }, { label: t('formBuild.columns.gapStatus') },
        { label: t('formBuild.columns.gapDetail') }, { label: t('formBuild.columns.gapAdvice') }],
      rows: gapRows, emptyText: t('formBuild.sections.gaps.empty') },
    { id: 'manual', kind: 'list', title: t('formBuild.sections.manual.title'), description: t('formBuild.sections.manual.description'),
      items: conv.manualPlan.map((step) => ({
        title: step.title, bullets: step.steps, badge: tKey(t, 'formBuild.status.', step.status), tone: 'amber',
        meta: [{ label: t('formBuild.columns.code'), value: step.id }, { label: t('formBuild.columns.source'), value: tKey(t, 'formBuild.source.', step.source) }]
      })), emptyText: t('formBuild.sections.manual.empty') },
    warningsSection(t, warnings),
    missingFieldsSection(t, layout.missingFields),
    executionSection(t, 'smartform-to-adobe')
  ];
  const notices = [
    t('formBuild.notices.toAdobe.offline'),
    t('formBuild.notices.toAdobe.snapshotScope'),
    t('formBuild.notices.toAdobe.noOneToOne'),
    t('formBuild.notices.toAdobe.noRealOutput'),
    t('formBuild.notices.toAdobe.notImplemented')
  ];
  const resultSummary = {
    snapshotSynthetic: snapshot.synthetic,
    pages: layout.summary.pages, items: layout.summary.items, tables: layout.summary.tables, missingFields: layout.summary.missingFields,
    mappingTypes: conv.mappingTypes, mappingTypesPresent: conv.mappingTypesPresent,
    mappings: { total: conv.mappings.length, byKind: { ...byKind }, byStatus: conv.byStatus, manualRequired: conv.manualElements },
    effort: conv.effort,
    manual: { elements: conv.manualElements, gaps: conv.gapUnverified, total: manualTotal },
    gaps: { total: gaps.length, unverified: conv.gapUnverified, unavailable: conv.gapUnavailable, codes: gaps.map((gap) => gap.code) },
    warnings: warningInfo,
    conversion: { performed: false, adsCalled: false, adobeFormGenerated: false, pdfGenerated: false, sapFormRead: false },
    notExecuted: true
  };
  return {
    kind: 'smartform-to-adobe', skill: 'smartform-to-adobe', schemaVersion: 1, language, generatedAt, id,
    title: t('formBuild.skills.smartform-to-adobe.title'), subtitle: t('formBuild.skills.smartform-to-adobe.subtitle'),
    verdict, tone: 'amber', summary, snapshot, form, kpis, sections, notices,
    pages: layout.pages, items: layout.items, layoutWarnings: warnings, missingFields: layout.missingFields, warnings,
    notExecuted: true, execution, writeGate,
    rules: conv.rules, mappings: conv.mappings, gaps, manualPlan: conv.manualPlan, effort: conv.effort,
    plan: {
      stage: 'offline-smartform-to-adobe-mapping-plan', oneToOne: false, executable: false, automated: false,
      rules: conv.rules, mappings: conv.mappings, gaps, manualPlan: conv.manualPlan, effort: conv.effort,
      conversion: { performed: false, adsCalled: false, adobeFormGenerated: false, pdfGenerated: false, notExecuted: true }
    },
    resultSummary
  };
}

function adobeGroupTitle(kind, t) {
  const def = ADOBE_GROUP_DEFS.find((entry) => entry.kinds.includes(kind));
  return def ? tKey(t, 'formBuild.adobe.groups.', def.key + '.title') : t('formBuild.emptyValue');
}

function buildAdobeBuildReport(model, ctx) {
  const { t, generatedAt, language } = ctx;
  const layout = model.layout;
  const ad = model.adobe;
  const id = ctx.reportId || layout.meta.id;
  const registry = ctx.registryInfo || { checked: false, capabilityCount: 0, formRelatedIds: [] };
  const warnings = layout.warnings.map((warning) => ({ ...warning, source: 'layout' }));
  const warningInfo = warningSummary(warnings, layout.summary, 0);
  const execution = { ...EXECUTION_DEFAULT };
  const writeGate = { intent: false, capability: 'unavailable', applied: false };
  const form = formOf(model);
  const snapshot = snapshotOf(model);
  const byKind = layout.summary.items.byKind;
  const b = warningInfo.breakdown;
  const registryText = registry.checked
    ? t('formBuild.adobe.registryChecked', { count: registry.capabilityCount, formRelated: registry.formRelatedIds.length })
    : t('formBuild.adobe.registryUnavailable');
  const kpis = [
    { key: 'experimental', label: t('formBuild.kpis.experimental.label'), value: t('formBuild.kpis.experimental.value'), note: t('formBuild.kpis.experimental.note') },
    { key: 'pages', label: t('formBuild.kpis.pages.label'), value: String(layout.summary.pages.total), note: t('formBuild.kpis.pages.note', { portrait: layout.summary.pages.portrait, landscape: layout.summary.pages.landscape }) },
    { key: 'items', label: t('formBuild.kpis.items.label'), value: String(layout.summary.items.total), note: t('formBuild.kpis.items.note', { text: byKind.text, field: byKind.field, table: byKind.table, line: byKind.line, rect: byKind.rect }) },
    { key: 'groups', label: t('formBuild.kpis.groups.label'), value: String(ad.groups.length), note: t('formBuild.kpis.groups.note', { items: ad.groupedCount }) },
    { key: 'fieldBindings', label: t('formBuild.kpis.fieldBindings.label'), value: String(ad.fieldReferences.distinct), note: t('formBuild.kpis.fieldBindings.note', { occurrences: ad.fieldReferences.occurrences }) },
    { key: 'missingCapabilities', label: t('formBuild.kpis.missingCapabilities.label'), value: String(ad.missingCapabilities.length), note: t('formBuild.kpis.missingCapabilities.note') },
    { key: 'warnings', label: t('formBuild.kpis.warnings.label'), value: String(warningInfo.total), note: t('formBuild.kpis.warnings.noteGeneric', { outside: b.outsidePage + b.outsidePrintable, table: b.tableColumnOverflow + b.tableRowOverflow + b.tableNoRows, missing: b.missingSampleData, empty: b.emptyPage }) }
  ];
  const summary = t('formBuild.summary.adobeBuild', {
    pages: layout.summary.pages.total, items: layout.summary.items.total, groups: ad.groups.length, grouped: ad.groupedCount,
    bindings: ad.fieldReferences.distinct, bindingRefs: ad.fieldReferences.occurrences, caps: ad.missingCapabilities.length,
    warnings: warningInfo.total, missing: layout.summary.missingFields.occurrences
  });
  const verdict = t('formBuild.verdict.adobeBuild');
  const groupRows = ad.groups.map((group) => [
    group.title, group.description, String(group.count), group.itemIds.join('、')
  ]);
  const bindingRows = ad.potentialFieldBindings.map((entry) => [
    { text: entry.field, mono: true }, String(entry.count), entry.itemIds.join('、'),
    { badge: entry.sampleProvided ? t('formBuild.sampleState.provided') : t('formBuild.sampleState.missing'), tone: entry.sampleProvided ? 'green' : 'amber' },
    { badge: tKey(t, 'formBuild.status.', entry.status), tone: 'amber' }, t('formBuild.adobe.bindingCandidateNote')
  ]);
  const capabilityRows = ad.missingCapabilities.map((cap) => [
    cap.title, { badge: tKey(t, 'formBuild.status.', cap.status), tone: 'red' }, cap.description, cap.impact
  ]);
  const prerequisiteRows = ad.prerequisites.map((pre) => [{ text: pre.id, mono: true }, pre.title, pre.detail, { badge: tKey(t, 'formBuild.status.', pre.status), tone: 'amber' }]);
  const itemRows = layout.items.map((item) => [
    { text: item.id, mono: true }, String(item.page), { badge: tKey(t, 'formBuild.kinds.', item.kind), tone: 'blue' },
    fmtNum(item.x) + ', ' + fmtNum(item.y), fmtNum(item.w) + ' × ' + fmtNum(item.h), contentSummary(item, t), adobeGroupTitle(item.kind, t)
  ]);
  const sections = [
    { id: 'feasibility', kind: 'paragraph', title: t('formBuild.sections.feasibility.title'), description: t('formBuild.sections.feasibility.description'),
      paragraphs: [
        t('formBuild.adobe.feasibility.p1', { formName: form.name, formTitle: form.title }),
        t('formBuild.adobe.feasibility.p2', { groups: ad.groups.length, bindings: ad.fieldReferences.distinct, caps: ad.missingCapabilities.length }),
        t('formBuild.adobe.feasibility.p3', { registry: registryText })
      ], emptyText: t('formBuild.sections.feasibility.empty') },
    { id: 'groups', kind: 'table', title: t('formBuild.sections.groups.title'), description: t('formBuild.sections.groups.description'),
      columns: [{ label: t('formBuild.columns.group') }, { label: t('formBuild.columns.groupNote') }, { label: t('formBuild.columns.itemCount') }, { label: t('formBuild.columns.itemIds') }],
      rows: groupRows, emptyText: t('formBuild.sections.groups.empty') },
    { id: 'fieldBindings', kind: 'table', title: t('formBuild.sections.fieldBindings.title'), description: t('formBuild.sections.fieldBindings.description'),
      columns: [{ label: t('formBuild.columns.bindingField') }, { label: t('formBuild.columns.bindingCount') }, { label: t('formBuild.columns.bindingItems') },
        { label: t('formBuild.columns.sampleState') }, { label: t('formBuild.columns.bindingState') }, { label: t('formBuild.columns.bindingNote') }],
      rows: bindingRows, emptyText: t('formBuild.sections.fieldBindings.empty') },
    { id: 'missingCapabilities', kind: 'table', title: t('formBuild.sections.missingCapabilities.title'), description: t('formBuild.sections.missingCapabilities.description', { registry: registryText }),
      columns: [{ label: t('formBuild.columns.capability') }, { label: t('formBuild.columns.capabilityStatus') }, { label: t('formBuild.columns.detail') }, { label: t('formBuild.columns.capabilityImpact') }],
      rows: capabilityRows, emptyText: t('formBuild.sections.missingCapabilities.empty') },
    { id: 'prerequisites', kind: 'table', title: t('formBuild.sections.prerequisites.title'), description: t('formBuild.sections.prerequisites.description'),
      columns: [{ label: t('formBuild.columns.code') }, { label: t('formBuild.columns.precondition') }, { label: t('formBuild.columns.detail') }, { label: t('formBuild.columns.status') }],
      rows: prerequisiteRows, emptyText: t('formBuild.sections.prerequisites.empty') },
    { id: 'futureWriteGate', kind: 'list', title: t('formBuild.sections.futureWriteGate.title'), description: t('formBuild.sections.futureWriteGate.description'),
      items: ad.futureWriteGate.map((gate) => ({ title: gate.title, body: gate.detail, badge: tKey(t, 'formBuild.status.', gate.status), tone: 'amber', meta: [{ label: t('formBuild.columns.code'), value: gate.code }] })),
      emptyText: t('formBuild.sections.futureWriteGate.empty') },
    { id: 'items', kind: 'table', title: t('formBuild.sections.items.title'), description: t('formBuild.sections.items.description'),
      columns: [{ label: t('formBuild.columns.itemId') }, { label: t('formBuild.columns.page') }, { label: t('formBuild.columns.kind') },
        { label: t('formBuild.columns.position') }, { label: t('formBuild.columns.size') }, { label: t('formBuild.columns.content') }, { label: t('formBuild.columns.group') }],
      rows: itemRows, emptyText: t('formBuild.sections.items.empty') },
    warningsSection(t, warnings),
    missingFieldsSection(t, layout.missingFields),
    executionSection(t, 'adobe-build')
  ];
  const notices = [
    t('formBuild.notices.adobeBuild.experimental'),
    t('formBuild.notices.adobeBuild.missingCapabilities'),
    t('formBuild.notices.adobeBuild.futureWriteGate'),
    t('formBuild.notices.adobeBuild.noRealOutput'),
    t('formBuild.notices.adobeBuild.notImplemented')
  ];
  const resultSummary = {
    snapshotSynthetic: snapshot.synthetic, experimental: true, notExecuted: true,
    pages: layout.summary.pages, items: layout.summary.items, tables: layout.summary.tables, missingFields: layout.summary.missingFields,
    groups: { total: ad.groups.length, itemsGrouped: ad.groupedCount },
    fieldBindings: { distinct: ad.fieldReferences.distinct, occurrences: ad.fieldReferences.occurrences, names: ad.fieldReferences.names, boundCount: 0, allCandidates: true },
    missingCapabilities: { total: ad.missingCapabilities.length, ids: ad.missingCapabilities.map((cap) => cap.id) },
    prerequisites: ad.prerequisites.length, futureWriteGate: ad.futureWriteGate.length,
    warnings: warningInfo, deployableFormGenerated: false, capabilityRegistry: registry, write: writeGate
  };
  return {
    kind: 'adobe-build', skill: 'adobe-build', schemaVersion: 1, language, generatedAt, id,
    experimental: true, notExecuted: true,
    title: t('formBuild.skills.adobe-build.title'), subtitle: t('formBuild.skills.adobe-build.subtitle'),
    verdict, tone: 'amber', summary, snapshot, form, kpis, sections, notices,
    pages: layout.pages, items: layout.items, layoutWarnings: warnings, missingFields: layout.missingFields, warnings,
    execution, writeGate,
    groups: ad.groups, potentialFieldBindings: ad.potentialFieldBindings, prerequisites: ad.prerequisites,
    missingCapabilities: ad.missingCapabilities, futureWriteGate: ad.futureWriteGate, capabilityRegistry: registry,
    plan: {
      stage: 'experimental-adobe-build-feasibility-draft', experimental: true, baselineCommitment: false, feasibility: 'draft',
      groups: ad.groups, potentialFieldBindings: ad.potentialFieldBindings, prerequisites: ad.prerequisites,
      missingCapabilities: ad.missingCapabilities, futureWriteGate: ad.futureWriteGate, capabilityRegistry: registry,
      notExecuted: true, deployableFormGenerated: false
    },
    resultSummary
  };
}

export function buildFormBuildReport(model, ctx) {
  if (!model || !SKILLS.includes(model.skill)) throw new Error('未知的表单构建技能');
  if (!ctx || typeof ctx.t !== 'function') throw new Error('form-build 报告需要语言翻译函数 t');
  if (model.skill === 'smartform-build') return buildSmartformBuildReport(model, ctx);
  if (model.skill === 'smartform-to-adobe') return buildToAdobeReport(model, ctx);
  return buildAdobeBuildReport(model, ctx);
}
