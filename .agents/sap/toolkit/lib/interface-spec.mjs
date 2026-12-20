// interface-spec.mjs — 接口映射规格快照的确定性校验、启发式分析与中文报告构建（只读）。
import { CliError, normalizeSnapshotMeta } from './report-cli.mjs';
import { isIsoDate } from './fsutil.mjs';

export const INTERFACE_SNAPSHOT_VERSION = 1;
export const DIRECTIONS = ['inbound', 'outbound', 'bidirectional'];
export const FINDING_LEVELS = ['blocking', 'attention', 'info'];
export const FINDING_CODES = [
  'REQUIRED_TARGET_UNMAPPED',
  'OPTIONAL_TARGET_UNMAPPED',
  'REQUIRED_SOURCE_UNMAPPED',
  'OPTIONAL_SOURCE_UNMAPPED',
  'TYPE_FAMILY_MISMATCH',
  'TYPE_UNKNOWN',
  'LENGTH_RISK',
  'MANUAL_OPEN_ISSUE',
];
export const RISK_CODES = ['TYPE_FAMILY_MISMATCH', 'TYPE_UNKNOWN', 'LENGTH_RISK'];
export const TYPE_FAMILY = {
  CHAR: 'character', C: 'character', STRING: 'character', SSTRING: 'character', TEXT: 'character', CLNT: 'character', LANG: 'character', UNIT: 'character', CUKY: 'character',
  NUMC: 'numeric', INT: 'numeric', INT1: 'numeric', INT2: 'numeric', INT4: 'numeric', INT8: 'numeric', DEC: 'numeric', CURR: 'numeric', QUAN: 'numeric', FLTP: 'numeric', DECF: 'numeric', NUM: 'numeric', DECIMAL: 'numeric', PREC: 'numeric',
  DATS: 'date', DATE: 'date',
  TIMS: 'time', TIME: 'time',
  TIMESTAMP: 'timestamp', TIMESTAMPL: 'timestamp', UTCLONG: 'timestamp', TZNTSTMPS: 'timestamp',
  RAW: 'binary', RAWSTRING: 'binary', XSTRING: 'binary', HEX: 'binary', RAW16: 'binary',
  BOOLEAN: 'boolean', BOOL: 'boolean',
};
export const TYPE_FAMILIES = ['character', 'numeric', 'date', 'time', 'timestamp', 'binary', 'boolean', 'other'];
export const SAFE_REPORT_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$/;
export const LIMITS = { fields: 500, mappings: 1000, assumptions: 50, openIssues: 50 };

const MAX = {
  fieldName: 64,
  label: 100,
  fieldDescription: 500,
  interfaceName: 200,
  description: 2000,
  system: 200,
  trigger: 500,
  transform: 1000,
  note: 500,
  statement: 500,
};
const TYPE_PATTERN = /^[A-Za-z][A-Za-z0-9_]{0,31}$/;

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
function fail(message) { throw new CliError('INVALID_SNAPSHOT', message); }
function metaFail(message) { throw new CliError('INVALID_SNAPSHOT_META', message); }
function tooLarge(message) { throw new CliError('SNAPSHOT_TOO_LARGE', message); }
function hasControl(text) {
  for (let i = 0; i < text.length; i++) { if (text.charCodeAt(i) < 32) return true; }
  return false;
}

function reqText(value, where, max) {
  if (typeof value !== 'string' || !value.trim()) fail(where + ' 必须是非空字符串');
  const text = value.trim();
  if (text.length > max) fail(where + ' 不能超过 ' + max + ' 个字符');
  return text;
}
function nameText(value, where, max) {
  const text = reqText(value, where, max);
  if (hasControl(text)) fail(where + ' 不能包含控制字符或换行');
  return text;
}
function optText(value, where, max) {
  if (value === undefined || value === null) return null;
  return reqText(value, where, max);
}
function optBool(value, where) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'boolean') fail(where + ' 必须是 true/false 或省略');
  return value;
}

function normalizeMeta(rawMeta, sha256) {
  if (!isRecord(rawMeta)) metaFail('快照缺少 meta 对象');
  if (rawMeta.synthetic !== true && rawMeta.synthetic !== false) metaFail('meta.synthetic 必须显式填写 true 或 false');
  if (typeof rawMeta.id !== 'string') metaFail('meta.id 必须是字符串');
  for (const key of ['capturedAt', 'source']) {
    if (rawMeta[key] !== undefined && rawMeta[key] !== null) {
      if (typeof rawMeta[key] !== 'string' || !rawMeta[key].trim()) metaFail('meta.' + key + ' 必须是非空字符串或省略');
    }
  }
  if (rawMeta.system !== undefined && rawMeta.system !== null) {
    if (typeof rawMeta.system === 'string') { if (!rawMeta.system.trim()) metaFail('meta.system 必须是非空字符串或对象'); }
    else if (!isRecord(rawMeta.system)) metaFail('meta.system 必须是字符串或对象');
  }
  if (rawMeta.asOf !== undefined && rawMeta.asOf !== null && !isIsoDate(rawMeta.asOf)) metaFail('meta.asOf 必须是有效 YYYY-MM-DD 日期');
  const base = normalizeSnapshotMeta(rawMeta, sha256);
  return {
    ...base,
    capturedAt: rawMeta.capturedAt ? rawMeta.capturedAt.trim() : null,
    source: rawMeta.source ? rawMeta.source.trim() : null,
    system: rawMeta.system === undefined ? null : rawMeta.system,
    asOf: rawMeta.asOf === undefined ? null : rawMeta.asOf,
  };
}

function normalizeInterface(raw) {
  if (!isRecord(raw)) fail('interface 必须是对象');
  const name = reqText(raw.name, 'interface.name', MAX.interfaceName);
  const direction = reqText(raw.direction, 'interface.direction', 32);
  if (!DIRECTIONS.includes(direction)) fail('interface.direction 必须是 inbound、outbound 或 bidirectional 之一');
  const description = reqText(raw.description, 'interface.description', MAX.description);
  const sourceSystem = reqText(raw.sourceSystem, 'interface.sourceSystem', MAX.system);
  const targetSystem = reqText(raw.targetSystem, 'interface.targetSystem', MAX.system);
  const trigger = optText(raw.trigger, 'interface.trigger', MAX.trigger);
  return { name, direction, description, sourceSystem, targetSystem, trigger };
}

function normalizeFields(raw, side) {
  if (!Array.isArray(raw) || raw.length === 0) fail(side + ' 必须是非空数组');
  if (raw.length > LIMITS.fields) tooLarge(side + ' 超过 ' + LIMITS.fields + ' 个字段上限');
  const seen = new Set();
  const list = [];
  raw.forEach((item, index) => {
    const where = side + '[' + index + ']';
    if (!isRecord(item)) fail(where + ' 必须是对象');
    const name = nameText(item.name, where + '.name', MAX.fieldName);
    const key = name.toLowerCase();
    if (seen.has(key)) fail(side + ' 出现重复字段名（不区分大小写）: ' + name);
    seen.add(key);
    const rawType = reqText(item.type, where + '.type', 32);
    if (!TYPE_PATTERN.test(rawType)) fail(where + '.type 必须是 1–32 位字母、数字或下划线组成的类型名（如 CHAR、INT4、DATS）');
    let length = null;
    if (item.length !== undefined && item.length !== null) {
      if (!Number.isInteger(item.length) || item.length < 1 || item.length > 100000) fail(where + '.length 必须是 1–100000 的整数或省略');
      length = item.length;
    }
    let required = false;
    if (item.required !== undefined && item.required !== null) {
      if (typeof item.required !== 'boolean') fail(where + '.required 必须是 true/false 或省略');
      required = item.required;
    }
    const label = optText(item.label, where + '.label', MAX.label);
    const description = optText(item.description, where + '.description', MAX.fieldDescription);
    list.push({ name, type: rawType.toUpperCase(), length, required, label, description });
  });
  return list;
}

function normalizeMappings(raw, sourceByLower, targetByLower) {
  if (raw === undefined || raw === null) fail('mappings 必须是非空数组');
  if (!Array.isArray(raw)) fail('mappings 必须是数组');
  if (raw.length === 0) fail('mappings 不能为空数组：接口规格至少需要一条映射');
  if (raw.length > LIMITS.mappings) tooLarge('mappings 超过 ' + LIMITS.mappings + ' 条上限');
  const seenTargets = new Map();
  const list = [];
  raw.forEach((item, index) => {
    const where = 'mappings[' + index + ']';
    if (!isRecord(item)) fail(where + ' 必须是对象');
    const targetRaw = nameText(item.targetField, where + '.targetField', MAX.fieldName);
    const target = targetByLower.get(targetRaw.toLowerCase());
    if (!target) fail(where + '.targetField 引用未知目标字段: ' + targetRaw);
    const targetKey = target.name.toLowerCase();
    if (seenTargets.has(targetKey)) fail(where + ': 目标字段 ' + target.name + ' 被多次映射（首次出现在 mappings[' + seenTargets.get(targetKey) + ']）');
    const hasSource = item.sourceField !== undefined && item.sourceField !== null;
    const hasFixed = item.fixedValue !== undefined && item.fixedValue !== null;
    if (!hasSource && !hasFixed) fail(where + ' 必须至少提供 sourceField 或 fixedValue 之一');
    if (hasSource && hasFixed) fail(where + ': sourceField 与 fixedValue 只能提供一种（二选一，避免映射歧义）');
    let source = null;
    if (hasSource) {
      const sourceRaw = nameText(item.sourceField, where + '.sourceField', MAX.fieldName);
      source = sourceByLower.get(sourceRaw.toLowerCase());
      if (!source) fail(where + '.sourceField 引用未知源字段: ' + sourceRaw);
    }
    let fixedValue = null;
    if (hasFixed) {
      const value = item.fixedValue;
      if (typeof value === 'string') {
        if (!value.trim()) fail(where + '.fixedValue 不能为空字符串');
        fixedValue = value;
      } else if (typeof value === 'number' && Number.isFinite(value)) {
        fixedValue = value;
      } else if (typeof value === 'boolean') {
        fixedValue = value;
      } else {
        fail(where + '.fixedValue 必须是字符串（非空）、数字或布尔值');
      }
    }
    const transform = optText(item.transform, where + '.transform', MAX.transform);
    const required = optBool(item.required, where + '.required');
    const note = optText(item.note, where + '.note', MAX.note);
    seenTargets.set(targetKey, index);
    list.push({ index: index + 1, kind: hasFixed ? 'fixed' : 'source', sourceField: source ? source.name : null, targetField: target.name, transform, fixedValue, required, note });
  });
  return list;
}

function normalizeStringList(raw, where, maxItems) {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) fail(where + ' 必须是字符串数组或省略');
  if (raw.length > maxItems) tooLarge(where + ' 超过 ' + maxItems + ' 条上限');
  const out = [];
  const seen = new Set();
  raw.forEach((value, index) => {
    const text = reqText(value, where + '[' + index + ']', MAX.statement);
    if (!seen.has(text)) { seen.add(text); out.push(text); }
  });
  return out;
}

function typeFamily(type) { return TYPE_FAMILY[String(type).toUpperCase()] || 'other'; }
function roundPct(numerator, denominator) { return denominator === 0 ? null : Math.round((numerator / denominator) * 1000) / 10; }

export function analyzeInterfaceSpec(snapshot, { t, sha256 = '' } = {}) {
  if (typeof t !== 'function') throw new Error('interface-spec 需要注入语言翻译函数 t');
  const tr = (key, vars) => t(key, vars);
  if (!isRecord(snapshot)) fail('快照顶层必须是 JSON 对象');
  if (snapshot.schemaVersion !== INTERFACE_SNAPSHOT_VERSION) throw new CliError('UNSUPPORTED_SNAPSHOT_VERSION', '仅支持 schemaVersion: 1 的接口规格快照');
  const meta = normalizeMeta(snapshot.meta, sha256);
  const iface = normalizeInterface(snapshot.interface);
  const sourceFields = normalizeFields(snapshot.sourceFields, 'sourceFields');
  const targetFields = normalizeFields(snapshot.targetFields, 'targetFields');
  const sourceByLower = new Map(sourceFields.map((field) => [field.name.toLowerCase(), field]));
  const targetByLower = new Map(targetFields.map((field) => [field.name.toLowerCase(), field]));
  const mappings = normalizeMappings(snapshot.mappings, sourceByLower, targetByLower);
  const inputAssumptions = normalizeStringList(snapshot.assumptions, 'assumptions', LIMITS.assumptions);
  const inputOpenIssues = normalizeStringList(snapshot.openIssues, 'openIssues', LIMITS.openIssues);

  const mappingByTarget = new Map(mappings.map((mapping) => [mapping.targetField.toLowerCase(), mapping]));
  const usedSourceKeys = new Set(mappings.filter((mapping) => mapping.sourceField).map((mapping) => mapping.sourceField.toLowerCase()));
  const findings = [];
  const byTarget = new Map();
  const bySource = new Map();
  const byMapping = new Map();
  const pushTo = (map, key, id) => { if (!map.has(key)) map.set(key, []); map.get(key).push(id); };
  function addFinding(code, level, message, context = {}) {
    const finding = { id: 'FND-' + String(findings.length + 1).padStart(3, '0'), code, level, message };
    if (context.targetField) finding.targetField = context.targetField;
    if (context.sourceField) finding.sourceField = context.sourceField;
    if (context.mappingIndex) finding.mappingIndex = context.mappingIndex;
    if (context.manual) finding.manual = true;
    findings.push(finding);
    if (finding.targetField) pushTo(byTarget, finding.targetField.toLowerCase(), finding.id);
    if (finding.sourceField) pushTo(bySource, finding.sourceField.toLowerCase(), finding.id);
    if (finding.mappingIndex) pushTo(byMapping, finding.mappingIndex, finding.id);
    return finding;
  }

  // 1) 目标字段缺失（按目标字段定义顺序）
  for (const target of targetFields) {
    if (mappingByTarget.has(target.name.toLowerCase())) continue;
    const code = target.required ? 'REQUIRED_TARGET_UNMAPPED' : 'OPTIONAL_TARGET_UNMAPPED';
    addFinding(code, target.required ? 'blocking' : 'attention', tr('interfaceSpec.findings.' + code + '.message', { targetField: target.name }), { targetField: target.name });
  }
  // 2) 源字段未使用（按源字段定义顺序；区分必填/可选）
  for (const source of sourceFields) {
    if (usedSourceKeys.has(source.name.toLowerCase())) continue;
    const code = source.required ? 'REQUIRED_SOURCE_UNMAPPED' : 'OPTIONAL_SOURCE_UNMAPPED';
    addFinding(code, source.required ? 'attention' : 'info', tr('interfaceSpec.findings.' + code + '.message', { sourceField: source.name }), { sourceField: source.name });
  }
  // 3) 类型族与长度启发式（按映射输入顺序）
  for (const mapping of mappings) {
    if (!mapping.sourceField) continue;
    const source = sourceByLower.get(mapping.sourceField.toLowerCase());
    const target = targetByLower.get(mapping.targetField.toLowerCase());
    if (source.type !== target.type) {
      const sourceFamily = typeFamily(source.type);
      const targetFamily = typeFamily(target.type);
      if (sourceFamily === 'other' || targetFamily === 'other') {
        addFinding('TYPE_UNKNOWN', 'attention', t('interfaceSpec.findings.TYPE_UNKNOWN.message', { sourceField: source.name, sourceType: source.type, targetField: target.name, targetType: target.type }), { mappingIndex: mapping.index, sourceField: source.name, targetField: target.name });
      } else if (sourceFamily !== targetFamily) {
        addFinding('TYPE_FAMILY_MISMATCH', 'attention', t('interfaceSpec.findings.TYPE_FAMILY_MISMATCH.message', {
          sourceField: source.name, sourceType: source.type, targetField: target.name, targetType: target.type,
          sourceFamily: tr('interfaceSpec.typeFamilies.' + sourceFamily), targetFamily: tr('interfaceSpec.typeFamilies.' + targetFamily),
        }), { mappingIndex: mapping.index, sourceField: source.name, targetField: target.name });
      }
    }
    if (source.length !== null && target.length !== null && source.length > target.length) {
      addFinding('LENGTH_RISK', 'attention', t('interfaceSpec.findings.LENGTH_RISK.message', { sourceField: source.name, sourceLength: source.length, targetField: target.name, targetLength: target.length }), { mappingIndex: mapping.index, sourceField: source.name, targetField: target.name });
    }
  }
  // 4) 人工未决项（按输入顺序）
  for (const text of inputOpenIssues) addFinding('MANUAL_OPEN_ISSUE', 'attention', t('interfaceSpec.findings.MANUAL_OPEN_ISSUE.message', { text }), { manual: true });

  const blocking = findings.filter((item) => item.level === 'blocking').length;
  const attention = findings.filter((item) => item.level === 'attention').length;
  const info = findings.filter((item) => item.level === 'info').length;
  const tone = blocking > 0 ? 'red' : attention > 0 ? 'amber' : 'green';
  const unresolvedItems = findings.filter((item) => item.level !== 'info');
  const riskFindings = findings.filter((item) => RISK_CODES.includes(item.code));
  const mappingsWithRisk = new Set(riskFindings.map((item) => item.mappingIndex)).size;
  const findingsByCode = {};
  for (const code of FINDING_CODES) findingsByCode[code] = findings.filter((item) => item.code === code).length;

  const mappedTargets = targetFields.filter((field) => mappingByTarget.has(field.name.toLowerCase())).length;
  const unmappedTargets = targetFields.length - mappedTargets;
  const requiredTargets = targetFields.filter((field) => field.required === true || mappingByTarget.get(field.name.toLowerCase())?.required === true);
  const requiredTargetUnmapped = findings.filter((item) => item.code === 'REQUIRED_TARGET_UNMAPPED').length;
  const requiredTargetsMapped = requiredTargets.length - requiredTargetUnmapped;
  const optionalTargetUnmapped = findings.filter((item) => item.code === 'OPTIONAL_TARGET_UNMAPPED').length;
  const mappedSources = sourceFields.filter((field) => usedSourceKeys.has(field.name.toLowerCase())).length;
  const unmappedSources = sourceFields.length - mappedSources;
  const requiredSources = sourceFields.filter((field) => field.required === true).length;
  const requiredSourceUnmapped = findings.filter((item) => item.code === 'REQUIRED_SOURCE_UNMAPPED').length;
  const optionalSourceUnmapped = findings.filter((item) => item.code === 'OPTIONAL_SOURCE_UNMAPPED').length;
  const sourceMappings = mappings.filter((mapping) => mapping.kind === 'source').length;
  const fixedMappings = mappings.filter((mapping) => mapping.kind === 'fixed').length;
  const transformedMappings = mappings.filter((mapping) => mapping.transform !== null).length;

  const coverage = {
    target: { total: targetFields.length, mapped: mappedTargets, ratePct: roundPct(mappedTargets, targetFields.length) },
    requiredTarget: { total: requiredTargets.length, mapped: requiredTargetsMapped, ratePct: roundPct(requiredTargetsMapped, requiredTargets.length) },
    source: { total: sourceFields.length, mapped: mappedSources, ratePct: roundPct(mappedSources, sourceFields.length) },
  };
  const assumptions = [
    t('interfaceSpec.baseAssumptions.typeHeuristic'),
    t('interfaceSpec.baseAssumptions.noTransform'),
    t('interfaceSpec.baseAssumptions.scope'),
    t('interfaceSpec.baseAssumptions.snapshot'),
    ...inputAssumptions,
  ];
  const reasonCodes = FINDING_CODES.filter((code) => findings.some((item) => item.code === code && item.level !== 'info'));
  const counts = {
    sourceFields: sourceFields.length,
    targetFields: targetFields.length,
    mappings: mappings.length,
    sourceMappings,
    fixedMappings,
    transformedMappings,
    mappedTargets,
    unmappedTargets,
    requiredTargets: requiredTargets.length,
    requiredTargetsMapped,
    requiredTargetUnmapped,
    optionalTargets: targetFields.length - requiredTargets.length,
    optionalTargetUnmapped,
    mappedSources,
    unmappedSources,
    requiredSources,
    requiredSourcesUnmapped: requiredSourceUnmapped,
    optionalSourcesUnmapped: optionalSourceUnmapped,
  };
  const risks = {
    familyMismatch: findingsByCode.TYPE_FAMILY_MISMATCH,
    lengthInsufficient: findingsByCode.LENGTH_RISK,
    unknownType: findingsByCode.TYPE_UNKNOWN,
    mappingsWithRisk,
    total: riskFindings.length,
  };
  const resultSummary = {
    interface: { name: iface.name, direction: iface.direction, sourceSystem: iface.sourceSystem, targetSystem: iface.targetSystem },
    counts,
    coverage,
    risks,
    findings: { total: findings.length, blocking, attention, info, byCode: findingsByCode },
    reasonCodes,
    unresolvedCount: unresolvedItems.length,
    assumptions: assumptions.length,
    inputAssumptions: inputAssumptions.length,
    snapshotSynthetic: meta.synthetic,
    snapshotSha256: sha256,
  };
  const verdict = tone === 'red'
    ? t('interfaceSpec.verdict.red', { blocking, attention })
    : tone === 'amber'
      ? t('interfaceSpec.verdict.amber', { attention })
      : t('interfaceSpec.verdict.green', { info });
  return {
    meta, iface, sourceFields, targetFields, mappings, inputAssumptions, assumptions, findings, unresolvedItems,
    byTarget, bySource, byMapping, tone, verdict, resultSummary,
  };
}

function formatScalar(value) {
  return typeof value === 'string' ? JSON.stringify(value) : String(value);
}

export function buildInterfaceSpecReport(analysis, { t, generatedAt, language = 'zh-CN', reportId } = {}) {
  if (typeof t !== 'function') throw new Error('interface-spec 需要注入语言翻译函数 t');
  if (!analysis || typeof analysis !== 'object') throw new Error('interface-spec 需要分析结果');
  const tr = (key, vars) => t(key, vars);
  const a = analysis;
  const rs = a.resultSummary;
  const id = reportId || a.meta.id;
  if (!SAFE_REPORT_ID.test(id)) throw new CliError('INVALID_ID', '报告 id 需为 2–64 位字母、数字、点、下划线或连字符，并以字母或数字开头');
  const empty = t('interfaceSpec.emptyValue');
  const listSep = t('interfaceSpec.listSeparator');
  const joined = (parts) => parts.filter((part) => part !== null && part !== undefined && part !== '').join(t('interfaceSpec.joiner'));
  const toneForLevel = { blocking: 'red', attention: 'amber', info: 'blue' };
  const levelLabel = (level) => tr('interfaceSpec.levels.' + level);
  const pctText = (block) => block.ratePct === null ? empty : block.ratePct.toFixed(1) + '%';
  const directionLabel = tr('interfaceSpec.directions.' + a.iface.direction);
  const findingById = new Map(a.findings.map((item) => [item.id, item]));
  const codesFor = (map, key) => (map.get(key) || []).map((fid) => findingById.get(fid).code);
  const codeText = (codes) => codes.length ? t('interfaceSpec.codesPrefix', { codes: codes.join(listSep) }) : null;
  const requiredBadge = (required) => ({ badge: required ? t('interfaceSpec.requiredLabels.required') : t('interfaceSpec.requiredLabels.optional'), tone: required ? 'blue' : 'gray' });

  const overviewRows = [
    [t('interfaceSpec.overviewLabels.interfaceName'), a.iface.name],
    [t('interfaceSpec.overviewLabels.direction'), { badge: directionLabel, tone: 'blue' }],
    [t('interfaceSpec.overviewLabels.description'), a.iface.description],
    [t('interfaceSpec.overviewLabels.sourceSystem'), a.iface.sourceSystem],
    [t('interfaceSpec.overviewLabels.targetSystem'), a.iface.targetSystem],
    [t('interfaceSpec.overviewLabels.trigger'), a.iface.trigger || t('interfaceSpec.notProvided')],
    [t('interfaceSpec.overviewLabels.snapshot'), { text: a.meta.id, mono: true }],
    [t('interfaceSpec.overviewLabels.source'), a.meta.source || t('interfaceSpec.notProvided')],
    [t('interfaceSpec.overviewLabels.generatedAt'), generatedAt],
  ];

  const sourceByLower = new Map(a.sourceFields.map((field) => [field.name.toLowerCase(), field]));
  const targetByLower = new Map(a.targetFields.map((field) => [field.name.toLowerCase(), field]));
  const mappingByTarget = new Map(a.mappings.map((mapping) => [mapping.targetField.toLowerCase(), mapping]));
  const requiredFlagForTarget = (target) => target.required === true || mappingByTarget.get(target.name.toLowerCase())?.required === true;

  const mappingRows = a.targetFields.map((target) => {
    const mapping = mappingByTarget.get(target.name.toLowerCase());
    const required = requiredFlagForTarget(target);
    const codes = codesFor(a.byTarget, target.name.toLowerCase());
    let sourceCell = empty;
    if (mapping && mapping.sourceField) {
      const source = sourceByLower.get(mapping.sourceField.toLowerCase());
      sourceCell = { text: source.name, mono: true, sub: source.label || undefined };
    } else if (mapping && mapping.kind === 'fixed') {
      sourceCell = t('interfaceSpec.fixedValueSource');
    }
    let transformCell = empty;
    if (mapping) {
      const parts = [];
      if (mapping.transform !== null) parts.push(mapping.transform);
      if (mapping.kind === 'fixed') parts.push(t('interfaceSpec.fixedValueDisplay', { value: formatScalar(mapping.fixedValue) }));
      transformCell = parts.length ? joined(parts) : empty;
    }
    let statusKey;
    let statusTone;
    if (!mapping) { statusKey = required ? 'missingRequired' : 'missingOptional'; statusTone = required ? 'red' : 'amber'; }
    else if (mapping.kind === 'fixed') { statusKey = 'fixed'; statusTone = 'purple'; }
    else { statusKey = 'mapped'; statusTone = 'green'; }
    const subParts = [mapping ? mapping.note : null, codeText(codes)];
    const sub = joined(subParts) || undefined;
    return [
      sourceCell,
      { text: target.name, mono: true, sub: target.label || undefined },
      transformCell,
      requiredBadge(required),
      { badge: tr('interfaceSpec.statusLabels.' + statusKey), tone: statusTone, sub },
    ];
  });

  const sourceRows = a.sourceFields.map((source) => {
    const usedTargets = a.mappings.filter((mapping) => mapping.sourceField && mapping.sourceField.toLowerCase() === source.name.toLowerCase()).map((mapping) => mapping.targetField);
    const used = usedTargets.length > 0;
    const codes = codesFor(a.bySource, source.name.toLowerCase());
    const usageKey = used ? 'used' : source.required ? 'unusedRequired' : 'unusedOptional';
    const usageTone = used ? 'green' : source.required ? 'amber' : 'blue';
    const note = joined([source.description, codeText(codes)]) || empty;
    return [
      { text: source.name, mono: true, sub: source.label || undefined },
      { text: source.type, mono: true },
      source.length === null ? empty : String(source.length),
      requiredBadge(source.required),
      { badge: tr('interfaceSpec.usage.' + usageKey), tone: usageTone },
      used ? { text: usedTargets.join(listSep), mono: true } : empty,
      note,
    ];
  });

  function findingItem(finding) {
    const meta = [
      { label: t('interfaceSpec.findingMeta.ruleCode'), value: finding.code },
      { label: t('interfaceSpec.findingMeta.level'), value: levelLabel(finding.level) },
    ];
    if (finding.targetField) meta.push({ label: t('interfaceSpec.findingMeta.targetField'), value: finding.targetField });
    if (finding.sourceField) meta.push({ label: t('interfaceSpec.findingMeta.sourceField'), value: finding.sourceField });
    if (finding.mappingIndex) meta.push({ label: t('interfaceSpec.findingMeta.mapping'), value: '#' + finding.mappingIndex });
    return {
      title: finding.code + ' · ' + tr('interfaceSpec.findings.' + finding.code + '.title'),
      badge: levelLabel(finding.level),
      tone: toneForLevel[finding.level],
      body: finding.message,
      meta,
    };
  }
  const findingItems = a.findings.map(findingItem);
  const unresolvedItems = a.unresolvedItems.map(findingItem);

  const sections = [
    {
      id: 'overview', kind: 'table', title: t('interfaceSpec.sections.overview.title'), description: t('interfaceSpec.sections.overview.description'),
      emptyText: t('interfaceSpec.sections.overview.empty'),
      columns: [{ label: t('interfaceSpec.columns.overviewItem') }, { label: t('interfaceSpec.columns.overviewValue') }], rows: overviewRows,
    },
    {
      id: 'mappingTable', kind: 'table', title: t('interfaceSpec.sections.mappingTable.title'), description: t('interfaceSpec.sections.mappingTable.description'),
      emptyText: t('interfaceSpec.sections.mappingTable.empty'),
      columns: [
        { label: t('interfaceSpec.columns.sourceField') }, { label: t('interfaceSpec.columns.targetField') },
        { label: t('interfaceSpec.columns.transform') }, { label: t('interfaceSpec.columns.required') }, { label: t('interfaceSpec.columns.statusNote') },
      ],
      rows: mappingRows,
    },
    {
      id: 'sourceUsage', kind: 'table', title: t('interfaceSpec.sections.sourceUsage.title'), description: t('interfaceSpec.sections.sourceUsage.description'),
      emptyText: t('interfaceSpec.sections.sourceUsage.empty'),
      columns: [
        { label: t('interfaceSpec.columns.sourceField') }, { label: t('interfaceSpec.columns.type') }, { label: t('interfaceSpec.columns.length') },
        { label: t('interfaceSpec.columns.required') }, { label: t('interfaceSpec.columns.usage') }, { label: t('interfaceSpec.columns.usedBy') }, { label: t('interfaceSpec.columns.note') },
      ],
      rows: sourceRows,
    },
    {
      id: 'validationFindings', kind: 'list', title: t('interfaceSpec.sections.validationFindings.title'), description: t('interfaceSpec.sections.validationFindings.description'),
      emptyText: t('interfaceSpec.sections.validationFindings.empty'), items: findingItems,
    },
    {
      id: 'unresolved', kind: 'list', title: t('interfaceSpec.sections.unresolved.title'), description: t('interfaceSpec.sections.unresolved.description'),
      emptyText: t('interfaceSpec.sections.unresolved.empty'), items: unresolvedItems,
    },
    {
      id: 'assumptions', kind: 'paragraph', title: t('interfaceSpec.sections.assumptions.title'), description: t('interfaceSpec.sections.assumptions.description'),
      emptyText: t('interfaceSpec.sections.assumptions.empty'), paragraphs: a.assumptions,
    },
  ];

  const summary = t('interfaceSpec.summary', {
    name: a.iface.name, direction: directionLabel,
    sourceFields: rs.counts.sourceFields, targetFields: rs.counts.targetFields, mappings: rs.counts.mappings,
    mappedTargets: rs.counts.mappedTargets, targetCoverage: pctText(rs.coverage.target),
    requiredTargetUnmapped: rs.counts.requiredTargetUnmapped,
    unmappedSources: rs.counts.unmappedSources, requiredSourceUnmapped: rs.counts.requiredSourcesUnmapped, optionalSourceUnmapped: rs.counts.optionalSourcesUnmapped,
    riskMappings: rs.risks.mappingsWithRisk, riskFindings: rs.risks.total,
    unresolved: rs.unresolvedCount, assumptions: rs.assumptions,
  });
  const kpis = [
    { label: t('interfaceSpec.kpis.targetCoverage.label'), value: pctText(rs.coverage.target), note: t('interfaceSpec.kpis.targetCoverage.note', { mapped: rs.counts.mappedTargets, total: rs.counts.targetFields, requiredMapped: rs.coverage.requiredTarget.mapped, requiredTotal: rs.coverage.requiredTarget.total }) },
    { label: t('interfaceSpec.kpis.requiredGap.label'), value: String(rs.counts.requiredTargetUnmapped), note: t('interfaceSpec.kpis.requiredGap.note') },
    { label: t('interfaceSpec.kpis.sourceUnmapped.label'), value: String(rs.counts.unmappedSources), note: t('interfaceSpec.kpis.sourceUnmapped.note', { required: rs.counts.requiredSourcesUnmapped, optional: rs.counts.optionalSourcesUnmapped }) },
    { label: t('interfaceSpec.kpis.typeRisk.label'), value: String(rs.risks.mappingsWithRisk), note: t('interfaceSpec.kpis.typeRisk.note', { findings: rs.risks.total, family: rs.risks.familyMismatch, length: rs.risks.lengthInsufficient, unknown: rs.risks.unknownType }) },
    { label: t('interfaceSpec.kpis.fixed.label'), value: String(rs.counts.fixedMappings), note: t('interfaceSpec.kpis.fixed.note', { transformed: rs.counts.transformedMappings, total: rs.counts.mappings }) },
    { label: t('interfaceSpec.kpis.unresolved.label'), value: String(rs.unresolvedCount), note: t('interfaceSpec.kpis.unresolved.note', { blocking: rs.findings.blocking, attention: rs.findings.attention, info: rs.findings.info }) },
  ];
  const notices = [
    t('interfaceSpec.notices.readOnly'),
    t('interfaceSpec.notices.snapshotScope'),
    t('interfaceSpec.notices.heuristic'),
    t('interfaceSpec.notices.noTransform'),
    t('interfaceSpec.notices.notImplemented'),
  ];
  return {
    kind: 'interface-spec',
    id,
    title: t('interfaceSpec.reportTitle'),
    subtitle: t('interfaceSpec.subtitle', { name: a.iface.name, direction: directionLabel }),
    verdict: a.verdict,
    tone: a.tone,
    language,
    generatedAt,
    summary,
    kpis,
    sections,
    notices,
    snapshot: a.meta,
    interface: a.iface,
    sourceFields: a.sourceFields,
    targetFields: a.targetFields,
    mappings: a.mappings,
    assumptions: a.assumptions,
    findings: a.findings,
    unresolvedItems: a.unresolvedItems,
    resultSummary: rs,
  };
}
