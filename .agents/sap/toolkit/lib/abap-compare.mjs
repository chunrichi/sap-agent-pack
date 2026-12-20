import { CliError } from './report-cli.mjs';

export const ABAP_COMPARE_VERSION = '0.7.0';
export const MAX_SOURCE_BYTES = 500 * 1024;
export const MIN_VARIANTS = 2;
export const MAX_VARIANTS = 5;
export const MAX_DISPLAY_DIFF_LINES = 36;
const I18N_PREFIX = 'abapCompare';
const MAX_MYERS_D = 1500;
const REPORT_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$/;
const VARIANT_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{1,47}$/;
const OBJECT_NAME_RE = /^[A-Za-z0-9_/]{1,60}$/;
const SOURCE_KINDS = ['program', 'class', 'include', 'function', 'interface'];

// 文本启发式信号目录：与 abap-review 的规则思路类似，但独立实现、独立编号（ACxxx）。
export const ABAP_COMPARE_RULES = [
  { id: 'AC001', key: 'selectStar', severity: 'medium' },
  { id: 'AC002', key: 'unboundedSelect', severity: 'medium' },
  { id: 'AC003', key: 'dbInLoop', severity: 'medium' },
  { id: 'AC004', key: 'forAllEntriesNoGuard', severity: 'medium' },
  { id: 'AC005', key: 'forAllEntriesNoSubrc', severity: 'medium' },
  { id: 'AC006', key: 'readTableNoSubrc', severity: 'medium' },
  { id: 'AC007', key: 'noAuthorityCheck', severity: 'medium' },
  { id: 'AC008', key: 'hardcodedClient', severity: 'high' },
  { id: 'AC009', key: 'hardcodedCredential', severity: 'high' },
  { id: 'AC010', key: 'hardcodedEndpoint', severity: 'medium' },
  { id: 'AC011', key: 'callFunctionNoException', severity: 'medium' },
  { id: 'AC012', key: 'tablesDeclaration', severity: 'low' },
];
const RULE_BY_KEY = new Map(ABAP_COMPARE_RULES.map((rule) => [rule.key, rule]));
const RULE_KEYS = ABAP_COMPARE_RULES.map((rule) => rule.key);

function fail(code, message) { throw new CliError(code, message); }
function isPlainObject(value) { return value !== null && typeof value === 'object' && !Array.isArray(value); }
export function clipText(value, maxLength) { const text = String(value === null || value === undefined ? '' : value); return text.length > maxLength ? text.slice(0, Math.max(0, maxLength - 1)) + '…' : text; }
function zeroSeverity() { return { high: 0, medium: 0, low: 0, total: 0 }; }
function addSeverity(target, source) { target.high += source.high; target.medium += source.medium; target.low += source.low; target.total += source.total; return target; }
function bumpSeverity(target, severity, count) { if (!count) return; target[severity] += count; target.total += count; }
function signed(value) { return value > 0 ? '+' + value : String(value); }
function sameLines(a, b) { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; }

function normalizeOptionalSystem(value, code, where) {
  if (value === undefined || value === null) return null;
  if (typeof value === 'string') { const text = value.trim(); return text || null; }
  if (isPlainObject(value)) return value;
  fail(code, where + ' 必须是字符串或对象');
  return null;
}

export function parseCompareSnapshot(snapshot) {
  if (!isPlainObject(snapshot)) fail('INVALID_SNAPSHOT', '快照顶层必须是 JSON 对象');
  if (snapshot.schemaVersion !== 1) fail('UNSUPPORTED_SNAPSHOT_VERSION', '仅支持 schemaVersion: 1 的快照');
  const rawMeta = snapshot.meta;
  if (!isPlainObject(rawMeta)) fail('INVALID_SNAPSHOT_META', '快照缺少 meta 对象');
  if (rawMeta.synthetic !== true && rawMeta.synthetic !== false) fail('INVALID_SNAPSHOT_META', 'meta.synthetic 必须显式填写 true 或 false');
  const metaId = typeof rawMeta.id === 'string' ? rawMeta.id.trim() : '';
  if (!REPORT_ID_RE.test(metaId)) fail('INVALID_SNAPSHOT_META', 'meta.id 需为 2–64 位字母、数字、点、下划线或连字符');
  const capturedAt = typeof rawMeta.capturedAt === 'string' ? rawMeta.capturedAt.trim() : '';
  if (!capturedAt || capturedAt.length > 100) fail('INVALID_SNAPSHOT_META', 'meta.capturedAt 必须是非空字符串（最多 100 字符）');
  const source = typeof rawMeta.source === 'string' ? rawMeta.source.trim() : '';
  if (!source || source.length > 300) fail('INVALID_SNAPSHOT_META', 'meta.source 必须是非空字符串（最多 300 字符）');
  let scenario = null;
  if (rawMeta.scenario !== undefined && rawMeta.scenario !== null) {
    if (typeof rawMeta.scenario !== 'string') fail('INVALID_SNAPSHOT_META', 'meta.scenario 必须是字符串');
    scenario = rawMeta.scenario.trim() || null;
    if (scenario && scenario.length > 300) fail('INVALID_SNAPSHOT_META', 'meta.scenario 过长（最多 300 字符）');
  }
  const meta = { id: metaId, synthetic: rawMeta.synthetic, capturedAt, source, system: normalizeOptionalSystem(rawMeta.system, 'INVALID_SNAPSHOT_META', 'meta.system'), scenario };
  if (!Array.isArray(snapshot.variants)) fail('INVALID_VARIANT_COUNT', 'variants 必须是包含 2–5 个版本的数组');
  if (snapshot.variants.length < MIN_VARIANTS || snapshot.variants.length > MAX_VARIANTS) fail('INVALID_VARIANT_COUNT', 'variants 数量必须为 2–5，当前为 ' + snapshot.variants.length);
  let totalBytes = 0;
  const seenVariantIds = new Map();
  const variants = snapshot.variants.map((rawVariant, vi) => {
    const where = 'variants[' + vi + ']';
    if (!isPlainObject(rawVariant)) fail('INVALID_VARIANT', where + ' 必须是对象');
    const id = typeof rawVariant.id === 'string' ? rawVariant.id.trim() : '';
    if (!VARIANT_ID_RE.test(id)) fail('INVALID_VARIANT', where + '.id 需为 2–48 位字母、数字、点、下划线或连字符');
    const idKey = id.toLowerCase();
    if (seenVariantIds.has(idKey)) fail('DUPLICATE_VARIANT', '变体 ID 重复: ' + id);
    seenVariantIds.set(idKey, vi);
    const label = typeof rawVariant.label === 'string' ? rawVariant.label.trim() : '';
    if (!label) fail('INVALID_VARIANT', where + '.label 必须是非空字符串');
    if (label.length > 80) fail('INVALID_VARIANT', where + '.label 过长（最多 80 字符）');
    let note = null;
    if (rawVariant.note !== undefined && rawVariant.note !== null) {
      if (typeof rawVariant.note !== 'string') fail('INVALID_VARIANT', where + '.note 必须是字符串');
      if (rawVariant.note.length > 500) fail('INVALID_VARIANT', where + '.note 过长（最多 500 字符）');
      note = rawVariant.note.trim() || null;
    }
    const system = normalizeOptionalSystem(rawVariant.system, 'INVALID_VARIANT', where + '.system');
    if (!Array.isArray(rawVariant.sources) || rawVariant.sources.length === 0) fail('INVALID_SOURCE', where + '.sources 必须是非空数组');
    const seenNames = new Map();
    const sources = rawVariant.sources.map((rawSource, si) => {
      const sw = where + '.sources[' + si + ']';
      if (!isPlainObject(rawSource)) fail('INVALID_SOURCE', sw + ' 必须是对象');
      const name = typeof rawSource.name === 'string' ? rawSource.name.trim() : '';
      if (!OBJECT_NAME_RE.test(name)) fail('INVALID_SOURCE', sw + '.name 需为 1–60 位字母、数字、下划线或斜杠');
      const key = name.toUpperCase();
      if (seenNames.has(key)) fail('DUPLICATE_SOURCE', '变体 ' + id + ' 内对象名重复: ' + name);
      seenNames.set(key, si);
      const kind = rawSource.kind === undefined || rawSource.kind === null ? 'program' : String(rawSource.kind).trim().toLowerCase();
      if (!SOURCE_KINDS.includes(kind)) fail('INVALID_SOURCE', sw + '.kind 必须是 program|class|include|function|interface 之一');
      if (typeof rawSource.source !== 'string' || !rawSource.source.trim()) fail('INVALID_SOURCE', sw + '.source 必须是非空字符串（对象 ' + name + '）');
      const bytes = Buffer.byteLength(rawSource.source, 'utf8');
      totalBytes += bytes;
      if (totalBytes > MAX_SOURCE_BYTES) fail('SOURCE_TOO_LARGE', '全部变体源码总大小超过 500KB 上限（当前 ' + totalBytes + ' 字节）');
      let sourceNote = null;
      if (rawSource.note !== undefined && rawSource.note !== null) {
        if (typeof rawSource.note !== 'string') fail('INVALID_SOURCE', sw + '.note 必须是字符串');
        if (rawSource.note.length > 500) fail('INVALID_SOURCE', sw + '.note 过长（最多 500 字符）');
        sourceNote = rawSource.note.trim() || null;
      }
      return { name, key, kind, source: rawSource.source, note: sourceNote };
    });
    return { id, label, note, system, sources };
  });
  return { meta, variants };
}

// 去掉整行注释（列首 *）与行内注释（引号外的 "），保留字符串字面量。
export function stripAbapLine(raw) {
  if (raw.startsWith('*')) return '';
  let inString = false; let out = '';
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === "'") { if (inString && raw[i + 1] === "'") { out += "''"; i += 1; continue; } inString = !inString; out += ch; }
    else if (ch === '"' && !inString) break;
    else out += ch;
  }
  return out.replace(/\s+$/, '');
}

function endsStatement(line) {
  let inString = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === "'") { if (inString && line[i + 1] === "'") { i += 1; continue; } inString = !inString; }
    else if (ch === '.' && !inString) return true;
  }
  return false;
}

function statementEndIndex(codeLines, start, maxScan = 30) {
  const limit = Math.min(codeLines.length - 1, start + maxScan);
  for (let i = start; i <= limit; i++) if (endsStatement(codeLines[i])) return i;
  return Math.min(codeLines.length - 1, start + 2);
}

export function detectSignals(objectName, source) {
  const rawLines = String(source).replace(/\r\n?/g, '\n').split('\n');
  const codeLines = rawLines.map(stripAbapLine);
  const occurrences = [];
  const add = (key, line, evidence) => { const rule = RULE_BY_KEY.get(key); occurrences.push({ ruleId: rule.id, key: rule.key, severity: rule.severity, object: objectName, line, evidence: clipText(String(evidence || '').trim(), 200) }); };
  let loopDepth = 0;
  let authorityCheckCount = 0;
  let firstAccessLine = null;
  let dataAccessCount = 0;
  const authorityCheckLines = [];
  for (let i = 0; i < codeLines.length; i++) {
    const code = codeLines[i]; const line = i + 1;
    if (!code.trim()) continue;
    const authMatches = code.match(/\bAUTHORITY-CHECK\b/gi);
    if (authMatches) { authorityCheckCount += authMatches.length; authorityCheckLines.push(line); }
    const accessMatches = code.match(/\b(?:SELECT|READ\s+TABLE|CALL\s+FUNCTION|INSERT|UPDATE|DELETE|MODIFY)\b/gi);
    if (accessMatches) { dataAccessCount += accessMatches.length; if (firstAccessLine === null) firstAccessLine = line; }
    if (/\bLOOP\s+AT\b/i.test(code)) loopDepth += 1;
    if (loopDepth > 0 && /\b(?:SELECT|INSERT|UPDATE|DELETE|MODIFY)\b/i.test(code)) add('dbInLoop', line, code);
    if (/\bENDLOOP\b/i.test(code)) loopDepth = Math.max(0, loopDepth - 1);
    if (/\bSELECT\b/i.test(code)) {
      if (/\bSELECT\s+\*/i.test(code)) add('selectStar', line, code);
      const end = statementEndIndex(codeLines, i);
      const statement = codeLines.slice(i, end + 1).join(' ');
      const bounded = /\bWHERE\b/i.test(statement) || /\bUP\s+TO\s+\d+\s+ROWS\b/i.test(statement) || /\bSELECT\b[\s\S]*?\bSINGLE\b/i.test(statement);
      if (!bounded) add('unboundedSelect', line, code);
    }
    if (/\bFOR\s+ALL\s+ENTRIES\b/i.test(code)) {
      const before = codeLines.slice(Math.max(0, i - 6), i).join('\n');
      if (!/\bIS\s+NOT\s+INITIAL\b/i.test(before) && !/\bIS\s+NOT\s+INITIAL\b/i.test(code)) add('forAllEntriesNoGuard', line, code);
      const end = statementEndIndex(codeLines, i);
      const after = codeLines.slice(end, Math.min(codeLines.length, end + 4)).join('\n');
      if (!/\bsy-subrc\b/i.test(after)) add('forAllEntriesNoSubrc', line, code);
    }
    if (/\bREAD\s+TABLE\b/i.test(code)) {
      const window = codeLines.slice(i, Math.min(codeLines.length, i + 4)).join('\n');
      if (!/\bsy-subrc\b/i.test(window)) add('readTableNoSubrc', line, code);
    }
    if (/\b(?:MANDT|sy-mandt)\s*=\s*'[0-9]{3}'/i.test(code)) add('hardcodedClient', line, code);
    if (/\b[A-Za-z0-9_]*(?:PASSWORD|PWD|API_KEY|SECRET)[A-Za-z0-9_]*\)?\s*=\s*'/i.test(code)) add('hardcodedCredential', line, code);
    if (/https?:\/\/[^\s'"]+/i.test(code)) add('hardcodedEndpoint', line, code);
    if (/\bTABLES\s*:/i.test(code)) add('tablesDeclaration', line, code);
    if (/\bCALL\s+FUNCTION\b/i.test(code)) {
      const end = statementEndIndex(codeLines, i);
      const statement = codeLines.slice(i, end + 1).join('\n');
      if (!/\bEXCEPTIONS\b/i.test(statement)) {
        const around = codeLines.slice(Math.max(0, i - 4), Math.min(codeLines.length, end + 5)).join('\n');
        if (!/\b(?:TRY|CATCH)\b/i.test(around)) add('callFunctionNoException', line, code);
      }
    }
  }
  if (authorityCheckCount === 0 && firstAccessLine !== null) add('noAuthorityCheck', firstAccessLine, codeLines[firstAccessLine - 1]);
  occurrences.sort((a, b) => a.line - b.line || a.ruleId.localeCompare(b.ruleId));
  const countsByRule = new Map(); const bySeverity = zeroSeverity();
  for (const occurrence of occurrences) { countsByRule.set(occurrence.key, (countsByRule.get(occurrence.key) || 0) + 1); bySeverity[occurrence.severity] += 1; bySeverity.total += 1; }
  return { signals: occurrences, countsByRule, bySeverity, authorityCheckCount, authorityCheckLines, dataAccessCount };
}

function myersOps(a, b, maxD) {
  const n = a.length; const m = b.length;
  const max = Math.min(maxD, n + m);
  const offset = max + 1; const size = 2 * max + 3;
  const v = new Int32Array(size);
  const trace = [];
  let found = -1;
  for (let d = 0; d <= max; d++) {
    trace.push(v.slice());
    for (let k = -d; k <= d; k += 2) {
      let x;
      if (k === -d || (k !== d && v[offset + k - 1] < v[offset + k + 1])) x = v[offset + k + 1]; else x = v[offset + k - 1] + 1;
      let y = x - k;
      while (x < n && y < m && a[x] === b[y]) { x += 1; y += 1; }
      v[offset + k] = x;
      if (x >= n && y >= m) { found = d; break; }
    }
    if (found >= 0) break;
  }
  if (found < 0) return null;
  const ops = []; let x = n; let y = m;
  for (let d = found; d > 0; d--) {
    const vd = trace[d]; const k = x - y; let prevK;
    if (k === -d || (k !== d && vd[offset + k - 1] < vd[offset + k + 1])) prevK = k + 1; else prevK = k - 1;
    const prevX = vd[offset + prevK]; const prevY = prevX - prevK;
    while (x > prevX && y > prevY) { ops.push({ type: 'equal', oldIndex: x - 1, newIndex: y - 1 }); x -= 1; y -= 1; }
    if (x === prevX) { ops.push({ type: 'add', newIndex: y - 1 }); y -= 1; } else { ops.push({ type: 'del', oldIndex: x - 1 }); x -= 1; }
  }
  while (x > 0 && y > 0) { ops.push({ type: 'equal', oldIndex: x - 1, newIndex: y - 1 }); x -= 1; y -= 1; }
  while (x > 0) { ops.push({ type: 'del', oldIndex: x - 1 }); x -= 1; }
  while (y > 0) { ops.push({ type: 'add', newIndex: y - 1 }); y -= 1; }
  ops.reverse();
  return ops;
}

// 行级 diff：Myers 最短编辑脚本（等价于 LCS）。差异过大超过预算时退化为整段删除 + 整段新增。
export function diffLineSequences(a, b) {
  const n = a.length; const m = b.length; const ops = [];
  let prefix = 0;
  while (prefix < n && prefix < m && a[prefix] === b[prefix]) prefix += 1;
  let suffix = 0;
  while (suffix < n - prefix && suffix < m - prefix && a[n - 1 - suffix] === b[m - 1 - suffix]) suffix += 1;
  for (let i = 0; i < prefix; i++) ops.push({ type: 'equal', oldLine: i + 1, newLine: i + 1, text: a[i] });
  const midA = a.slice(prefix, n - suffix); const midB = b.slice(prefix, m - suffix);
  if (midA.length === 0) { for (let j = 0; j < midB.length; j++) ops.push({ type: 'add', oldLine: null, newLine: prefix + j + 1, text: midB[j] }); }
  else if (midB.length === 0) { for (let i = 0; i < midA.length; i++) ops.push({ type: 'del', oldLine: prefix + i + 1, newLine: null, text: midA[i] }); }
  else {
    const midOps = myersOps(midA, midB, Math.min(MAX_MYERS_D, midA.length + midB.length));
    if (midOps) {
      for (const op of midOps) {
        if (op.type === 'equal') ops.push({ type: 'equal', oldLine: prefix + op.oldIndex + 1, newLine: prefix + op.newIndex + 1, text: midA[op.oldIndex] });
        else if (op.type === 'del') ops.push({ type: 'del', oldLine: prefix + op.oldIndex + 1, newLine: null, text: midA[op.oldIndex] });
        else ops.push({ type: 'add', oldLine: null, newLine: prefix + op.newIndex + 1, text: midB[op.newIndex] });
      }
    } else {
      for (let i = 0; i < midA.length; i++) ops.push({ type: 'del', oldLine: prefix + i + 1, newLine: null, text: midA[i] });
      for (let j = 0; j < midB.length; j++) ops.push({ type: 'add', oldLine: null, newLine: prefix + j + 1, text: midB[j] });
    }
  }
  for (let k = 0; k < suffix; k++) ops.push({ type: 'equal', oldLine: n - suffix + k + 1, newLine: m - suffix + k + 1, text: a[n - suffix + k] });
  return ops;
}

export function computeDiffHunks(ops, options = {}) {
  const context = options.context === undefined ? 2 : options.context;
  const maxHunks = options.maxHunks === undefined ? 40 : options.maxHunks;
  const maxHunkLines = options.maxHunkLines === undefined ? 200 : options.maxHunkLines;
  const maxTextLength = options.maxTextLength === undefined ? 240 : options.maxTextLength;
  const ranges = [];
  let start = -1; let last = -1;
  for (let i = 0; i < ops.length; i++) {
    if (ops[i].type === 'equal') continue;
    if (start < 0) { start = i; last = i; }
    else if (i - last - 1 > context * 2) { ranges.push([start, last]); start = i; last = i; }
    else last = i;
  }
  if (start >= 0) ranges.push([start, last]);
  const hunks = [];
  for (const range of ranges.slice(0, maxHunks)) {
    const from = Math.max(0, range[0] - context);
    const to = Math.min(ops.length - 1, range[1] + context);
    let oldBefore = 0; let newBefore = 0;
    for (let r = 0; r < from; r++) { if (ops[r].oldLine !== null) oldBefore += 1; if (ops[r].newLine !== null) newBefore += 1; }
    let oldLines = 0; let newLines = 0; let added = 0; let removed = 0;
    for (let r = from; r <= to; r++) {
      const op = ops[r];
      if (op.oldLine !== null) oldLines += 1;
      if (op.newLine !== null) newLines += 1;
      if (op.type === 'add') added += 1; else if (op.type === 'del') removed += 1;
    }
    const rangeLength = to - from + 1;
    const lines = ops.slice(from, from + Math.min(rangeLength, maxHunkLines)).map((op) => ({ type: op.type, oldLine: op.oldLine, newLine: op.newLine, text: clipText(op.text, maxTextLength) }));
    hunks.push({ oldStart: oldLines > 0 ? oldBefore + 1 : oldBefore, oldLines, newStart: newLines > 0 ? newBefore + 1 : newBefore, newLines, added, removed, lines, truncated: rangeLength > maxHunkLines });
  }
  return { hunks, totalHunks: ranges.length, hunksOmitted: ranges.length - hunks.length, truncatedHunks: hunks.some((h) => h.truncated) };
}

function prepareVariant(variant) {
  const objects = new Map(); const order = [];
  for (const source of variant.sources) {
    const rawLines = source.source.replace(/\r\n?/g, '\n').split('\n');
    const effective = [];
    for (const rawLine of rawLines) { const normalized = stripAbapLine(rawLine).replace(/\s+/g, '').toLowerCase(); if (normalized) effective.push(normalized); }
    const analysis = detectSignals(source.name, source.source);
    objects.set(source.key, { key: source.key, name: source.name, kind: source.kind, note: source.note, rawLines, effective, analysis });
    order.push(source.key);
  }
  return { id: variant.id, label: variant.label, note: variant.note, system: variant.system, objects, order };
}

function signalCountsOf(analyzed) {
  const result = zeroSeverity();
  for (const key of analyzed.order) addSeverity(result, analyzed.objects.get(key).analysis.bySeverity);
  return result;
}
function totalAuthorityCount(analyzed) { let n = 0; for (const key of analyzed.order) n += analyzed.objects.get(key).analysis.authorityCheckCount; return n; }
function countObjectsWithAuthority(analyzed) { let n = 0; for (const key of analyzed.order) if (analyzed.objects.get(key).analysis.authorityCheckCount > 0) n += 1; return n; }

function signalEvidence(object, ruleKey) {
  const out = [];
  for (const signal of object.analysis.signals) { if (signal.key === ruleKey) { out.push({ line: signal.line, evidence: signal.evidence }); if (out.length >= 3) break; } }
  return out;
}

function buildComparison(base, variant, t) {
  const commonKeys = base.order.filter((key) => variant.objects.has(key));
  const variantOnlyKeys = variant.order.filter((key) => !base.objects.has(key));
  const baselineOnlyKeys = base.order.filter((key) => !variant.objects.has(key));
  const stateMap = new Map();
  const objectDiffs = [];
  let totalAdded = 0; let totalRemoved = 0; let totalHunks = 0;
  let changedObjects = 0; let formatOnlyObjects = 0; let identical = true;
  const ruleAgg = new Map();
  for (const ruleKey of RULE_KEYS) ruleAgg.set(ruleKey, { baselineCount: 0, variantCount: 0, added: 0, removed: 0, retained: 0, objects: [] });
  for (const key of base.order) { const counts = base.objects.get(key).analysis.countsByRule; for (const ruleKey of RULE_KEYS) { const n = counts.get(ruleKey) || 0; if (n) ruleAgg.get(ruleKey).baselineCount += n; } }
  for (const key of variant.order) { const counts = variant.objects.get(key).analysis.countsByRule; for (const ruleKey of RULE_KEYS) { const n = counts.get(ruleKey) || 0; if (n) ruleAgg.get(ruleKey).variantCount += n; } }
  const addedSignals = zeroSeverity(); const removedSignals = zeroSeverity(); const retainedSignals = zeroSeverity();

  for (const key of commonKeys) {
    const b = base.objects.get(key); const v = variant.objects.get(key);
    const same = sameLines(b.rawLines, v.rawLines);
    if (same) stateMap.set(key, 'identical');
    else {
      identical = false;
      const formatOnly = sameLines(b.effective, v.effective);
      const ops = diffLineSequences(b.rawLines, v.rawLines);
      let added = 0; let removed = 0;
      for (const op of ops) { if (op.type === 'add') added += 1; else if (op.type === 'del') removed += 1; }
      const hunkSet = computeDiffHunks(ops);
      objectDiffs.push({ object: v.name, kind: v.kind, identical: false, formatOnly, changed: !formatOnly, stats: { added, removed, hunks: hunkSet.totalHunks }, hunks: hunkSet.hunks, hunksOmitted: hunkSet.hunksOmitted });
      totalAdded += added; totalRemoved += removed; totalHunks += hunkSet.totalHunks;
      if (formatOnly) { formatOnlyObjects += 1; stateMap.set(key, 'formatOnly'); } else { changedObjects += 1; stateMap.set(key, 'changed'); }
    }
    for (const ruleKey of RULE_KEYS) {
      const bc = b.analysis.countsByRule.get(ruleKey) || 0; const vc = v.analysis.countsByRule.get(ruleKey) || 0;
      if (bc === 0 && vc === 0) continue;
      const a = Math.max(0, vc - bc); const r = Math.max(0, bc - vc); const kept = Math.min(bc, vc);
      const severity = RULE_BY_KEY.get(ruleKey).severity;
      const agg = ruleAgg.get(ruleKey); agg.added += a; agg.removed += r; agg.retained += kept;
      bumpSeverity(addedSignals, severity, a); bumpSeverity(removedSignals, severity, r); bumpSeverity(retainedSignals, severity, kept);
      agg.objects.push({ object: v.name, scope: 'common', baseline: bc, variant: vc, added: a, removed: r, retained: kept, baselineEvidence: signalEvidence(b, ruleKey), variantEvidence: signalEvidence(v, ruleKey) });
    }
  }
  for (const key of variantOnlyKeys) {
    identical = false; stateMap.set(key, 'unique');
    const v = variant.objects.get(key);
    for (const ruleKey of RULE_KEYS) {
      const vc = v.analysis.countsByRule.get(ruleKey) || 0; if (!vc) continue;
      const severity = RULE_BY_KEY.get(ruleKey).severity;
      ruleAgg.get(ruleKey).added += vc; bumpSeverity(addedSignals, severity, vc);
      ruleAgg.get(ruleKey).objects.push({ object: v.name, scope: 'variantOnly', baseline: 0, variant: vc, added: vc, removed: 0, retained: 0, baselineEvidence: [], variantEvidence: signalEvidence(v, ruleKey) });
    }
  }
  for (const key of baselineOnlyKeys) {
    identical = false; stateMap.set(key, 'removed');
    const b = base.objects.get(key);
    for (const ruleKey of RULE_KEYS) {
      const bc = b.analysis.countsByRule.get(ruleKey) || 0; if (!bc) continue;
      const severity = RULE_BY_KEY.get(ruleKey).severity;
      ruleAgg.get(ruleKey).removed += bc; bumpSeverity(removedSignals, severity, bc);
      ruleAgg.get(ruleKey).objects.push({ object: b.name, scope: 'baselineOnly', baseline: bc, variant: 0, added: 0, removed: bc, retained: 0, baselineEvidence: signalEvidence(b, ruleKey), variantEvidence: [] });
    }
  }

  const authority = { baselineCount: totalAuthorityCount(base), variantCount: totalAuthorityCount(variant), removed: [], added: [], retained: [] };
  for (const key of commonKeys) {
    const bc = base.objects.get(key).analysis.authorityCheckCount; const vc = variant.objects.get(key).analysis.authorityCheckCount;
    const name = variant.objects.get(key).name;
    if (bc > 0 && vc === 0) authority.removed.push({ object: name, baseline: bc, variant: 0 });
    else if (bc === 0 && vc > 0) authority.added.push({ object: name, baseline: 0, variant: vc });
    else if (bc > 0 && vc > 0) authority.retained.push({ object: name, baseline: bc, variant: vc });
  }

  const signalDiffs = [];
  for (const ruleKey of RULE_KEYS) {
    const agg = ruleAgg.get(ruleKey);
    if (agg.baselineCount === 0 && agg.variantCount === 0) continue;
    const delta = agg.variantCount - agg.baselineCount;
    let status;
    if (agg.added > 0 && agg.removed > 0 && delta === 0) status = 'shifted';
    else if (delta > 0) status = 'added';
    else if (delta < 0) status = agg.variantCount === 0 ? 'removed' : 'decreased';
    else status = 'retained';
    const rule = RULE_BY_KEY.get(ruleKey);
    signalDiffs.push({
      ruleId: rule.id, key: ruleKey, severity: rule.severity,
      title: t(I18N_PREFIX + '.rules.' + ruleKey + '.title'),
      description: t(I18N_PREFIX + '.rules.' + ruleKey + '.message'),
      recommendation: t(I18N_PREFIX + '.rules.' + ruleKey + '.recommendation'),
      baselineCount: agg.baselineCount, variantCount: agg.variantCount, added: agg.added, removed: agg.removed, retained: agg.retained, delta, status,
      objects: agg.objects,
    });
  }

  const dbAccessAdded = [];
  for (const key of commonKeys) { const b = base.objects.get(key).analysis; const v = variant.objects.get(key).analysis; if (v.dataAccessCount > b.dataAccessCount) dbAccessAdded.push(variant.objects.get(key).name); }

  const namesText = (names) => { if (names.length <= 4) return names.join('、'); return names.slice(0, 4).join('、') + t('abapCompare.common.moreNames', { count: names.length }); };
  const reasons = [];
  const pushReason = (code, tone, key, vars) => { reasons.push({ code, tone, message: t(I18N_PREFIX + '.reasons.' + key, vars || {}) }); };
  if (identical) pushReason('IDENTICAL', 'green', 'identical');
  else {
    if (addedSignals.high > 0) pushReason('HIGH_RISK_ADDED', 'red', 'highRiskAdded', { count: addedSignals.high });
    if (authority.removed.length > 0) pushReason('AUTHORITY_CHECK_REMOVED', 'red', 'authorityCheckRemoved', { objects: namesText(authority.removed.map((x) => x.object)) });
    if (addedSignals.medium > 0) pushReason('MEDIUM_RISK_ADDED', 'amber', 'mediumRiskAdded', { count: addedSignals.medium });
    if (addedSignals.low > 0) pushReason('LOW_RISK_ADDED', 'amber', 'lowRiskAdded', { count: addedSignals.low });
    if (authority.added.length > 0) pushReason('AUTHORITY_CHECK_ADDED', 'amber', 'authorityCheckAdded', { objects: namesText(authority.added.map((x) => x.object)) });
    if (dbAccessAdded.length > 0) pushReason('DATA_ACCESS_ADDED', 'amber', 'dataAccessAdded', { objects: namesText(dbAccessAdded) });
    if (removedSignals.total > 0) pushReason('RISK_REMOVED', 'amber', 'riskRemoved', { count: removedSignals.total, high: removedSignals.high, medium: removedSignals.medium, low: removedSignals.low });
    if (changedObjects > 0) pushReason('CODE_CHANGED', 'amber', 'codeChanged', { count: changedObjects, added: totalAdded, removed: totalRemoved, hunks: totalHunks });
    if (formatOnlyObjects > 0) pushReason('FORMAT_ONLY', 'green', 'formatOnly', { count: formatOnlyObjects });
    if (variantOnlyKeys.length > 0) pushReason('UNIQUE_OBJECTS_ADDED', 'amber', 'uniqueObjects', { count: variantOnlyKeys.length, objects: namesText(variantOnlyKeys.map((k) => variant.objects.get(k).name)) });
    if (baselineOnlyKeys.length > 0) pushReason('OBJECTS_REMOVED', 'amber', 'objectsRemoved', { count: baselineOnlyKeys.length, objects: namesText(baselineOnlyKeys.map((k) => base.objects.get(k).name)) });
  }
  const tone = reasons.some((r) => r.tone === 'red') ? 'red' : reasons.some((r) => r.tone === 'amber') ? 'amber' : 'green';
  const status = tone === 'red' ? 'priority' : tone === 'amber' ? 'attention' : identical ? 'identical' : 'formatOnly';
  const conclusion = t(I18N_PREFIX + '.conclusions.' + status);
  const stats = {
    commonObjects: commonKeys.length, variantOnlyObjects: variantOnlyKeys.length, baselineOnlyObjects: baselineOnlyKeys.length,
    changedObjects, formatOnlyObjects, changedLines: { added: totalAdded, removed: totalRemoved }, hunks: totalHunks,
    signalCounts: signalCountsOf(variant), addedSignals, removedSignals, retainedSignals,
    authorityCheck: { count: authority.variantCount, presentObjects: countObjectsWithAuthority(variant), removedObjects: authority.removed.length, addedObjects: authority.added.length },
  };
  const info = { id: variant.id, label: variant.label, role: 'variant', system: variant.system, note: variant.note, status, tone, conclusion, reasons, stats };
  const comparison = {
    variantId: variant.id, label: variant.label, status, tone, conclusion, reasons, stats,
    objectDiffs, signalDiffs, authorityCheck: authority,
    variantOnly: variantOnlyKeys.map((k) => variant.objects.get(k).name),
    baselineOnly: baselineOnlyKeys.map((k) => base.objects.get(k).name),
    objectStates: [],
  };
  return { comparison, info, stateMap };
}

function stateTone(state) {
  if (state === 'identical') return 'green';
  if (state === 'formatOnly') return 'blue';
  if (state === 'changed') return 'amber';
  if (state === 'unique') return 'purple';
  if (state === 'removed') return 'amber';
  return 'gray';
}

function buildVariantDiffCode(comparison, t, maxLines) {
  const out = [];
  let truncated = false;
  const diffs = comparison.objectDiffs.slice().sort((a, b) => Number(a.formatOnly) - Number(b.formatOnly));
  outer:
  for (const objectDiff of diffs) {
    if (out.length + 2 > maxLines) { truncated = true; break; }
    out.push(t('abapCompare.changes.diffOld', { object: objectDiff.object }));
    out.push(t('abapCompare.changes.diffNew', { object: objectDiff.object }));
    let shownHunks = 0;
    for (const hunk of objectDiff.hunks) {
      if (shownHunks >= 2) { truncated = true; break; }
      if (out.length + 1 > maxLines) { truncated = true; break outer; }
      out.push(t('abapCompare.changes.hunkHeader', { oldStart: hunk.oldStart, oldLines: hunk.oldLines, newStart: hunk.newStart, newLines: hunk.newLines }));
      shownHunks += 1;
      for (const ln of hunk.lines) {
        if (out.length >= maxLines) { truncated = true; break outer; }
        const text = clipText(ln.text, 200);
        if (ln.type === 'add') out.push(t('abapCompare.changes.addedLine', { line: ln.newLine, text }));
        else if (ln.type === 'del') out.push(t('abapCompare.changes.removedLine', { line: ln.oldLine, text }));
        else out.push(t('abapCompare.changes.contextLine', { line: ln.oldLine, text }));
      }
      if (hunk.truncated) truncated = true;
    }
    if (objectDiff.hunksOmitted > 0) truncated = true;
  }
  if (!out.length) return null;
  if (truncated) {
    if (out.length >= maxLines) out.pop();
    const shownBeforeNote = out.length;
    out.push(t('abapCompare.changes.truncated', { shown: shownBeforeNote }));
  }
  return out.join('\n');
}

export function buildAbapCompareReport(snapshot, options = {}) {
  const t = options.t;
  if (typeof t !== 'function') fail('INTERNAL_ERROR', '缺少翻译器 t');
  const generatedAt = options.generatedAt || new Date().toISOString();
  const language = options.language || 'zh-CN';
  const sha256 = options.sha256 || null;
  const { meta, variants } = parseCompareSnapshot(snapshot);
  const reportId = options.id === undefined || options.id === null ? meta.id : String(options.id).trim();
  if (!REPORT_ID_RE.test(reportId)) fail('INVALID_ID', '报告 ID 需为 2–64 位字母、数字、点、下划线或连字符');
  const prepared = variants.map(prepareVariant);
  const base = prepared[0];
  const severityLabel = (severity) => t(I18N_PREFIX + '.severity.' + severity);
  const baselineInfo = {
    id: base.id, label: base.label, role: 'baseline', system: base.system, note: base.note,
    status: 'baseline', tone: 'gray', conclusion: t('abapCompare.conclusions.baseline'), reasons: [],
    stats: {
      commonObjects: base.order.length, variantOnlyObjects: 0, baselineOnlyObjects: 0, changedObjects: 0, formatOnlyObjects: 0,
      changedLines: { added: 0, removed: 0 }, hunks: 0,
      signalCounts: signalCountsOf(base), addedSignals: zeroSeverity(), removedSignals: zeroSeverity(), retainedSignals: zeroSeverity(),
      authorityCheck: { count: totalAuthorityCount(base), presentObjects: countObjectsWithAuthority(base), removedObjects: 0, addedObjects: 0 },
    },
  };
  const comparisons = []; const infos = [baselineInfo]; const stateMaps = new Map();
  for (let i = 1; i < prepared.length; i++) {
    const result = buildComparison(base, prepared[i], t);
    comparisons.push(result.comparison); infos.push(result.info); stateMaps.set(prepared[i].id, result.stateMap);
  }
  const variantById = new Map(prepared.map((variant) => [variant.id, variant]));
  const unionOrder = []; const unionMap = new Map();
  for (const variant of prepared) for (const key of variant.order) if (!unionMap.has(key)) { const obj = variant.objects.get(key); unionMap.set(key, { name: obj.name, kind: obj.kind }); unionOrder.push(key); }
  for (const comparison of comparisons) {
    const variant = variantById.get(comparison.variantId);
    const map = stateMaps.get(comparison.variantId);
    comparison.objectStates = unionOrder.map((key) => { const obj = variant.objects.get(key) || base.objects.get(key) || unionMap.get(key); return { object: obj.name, state: map.get(key) || 'absent' }; });
  }
  const comparedVariants = prepared.slice(1);
  let commonWithBaseline = 0; let baselineOnlyGlobal = 0;
  for (const key of base.order) { if (comparedVariants.some((variant) => variant.objects.has(key))) commonWithBaseline += 1; else baselineOnlyGlobal += 1; }
  let variantOnlyGlobal = 0;
  for (const key of unionOrder) if (!base.objects.has(key)) variantOnlyGlobal += 1;
  const totalObjects = unionOrder.length;

  const addedSignalsTotal = zeroSeverity(); const removedSignalsTotal = zeroSeverity();
  let addedLines = 0; let removedLines = 0; let totalHunks = 0;
  for (const comparison of comparisons) {
    addSeverity(addedSignalsTotal, comparison.stats.addedSignals); addSeverity(removedSignalsTotal, comparison.stats.removedSignals);
    addedLines += comparison.stats.changedLines.added; removedLines += comparison.stats.changedLines.removed; totalHunks += comparison.stats.hunks;
  }
  const redCount = infos.filter((info) => info.tone === 'red').length;
  const amberCount = infos.filter((info) => info.tone === 'amber').length;
  const greenCount = infos.filter((info) => info.tone === 'green').length;
  const allIdentical = comparisons.length > 0 && comparisons.every((comparison) => comparison.status === 'identical');
  const overallTone = redCount > 0 ? 'red' : amberCount > 0 ? 'amber' : 'green';
  const verdictKey = redCount > 0 ? 'priority' : amberCount > 0 ? 'attention' : allIdentical ? 'identical' : 'formatOnly';
  const verdict = t(I18N_PREFIX + '.verdict.' + verdictKey, { baseline: base.label, variants: comparisons.length, red: redCount, amber: amberCount });
  const summary = t('abapCompare.summary', { baseline: base.label, otherCount: comparisons.length, objects: totalObjects, common: commonWithBaseline, baselineOnly: baselineOnlyGlobal, unique: variantOnlyGlobal, red: redCount, amber: amberCount, green: greenCount, added: addedLines, removed: removedLines, hunks: totalHunks, high: addedSignalsTotal.high, medium: addedSignalsTotal.medium, low: addedSignalsTotal.low, removedHigh: removedSignalsTotal.high, removedMedium: removedSignalsTotal.medium, removedLow: removedSignalsTotal.low });
  const kpis = [
    { label: t('abapCompare.kpis.variants'), value: String(variants.length), note: t('abapCompare.kpis.variantsNote', { count: comparisons.length }) },
    { label: t('abapCompare.kpis.objects'), value: String(totalObjects), note: t('abapCompare.kpis.objectsNote', { common: commonWithBaseline, baselineOnly: baselineOnlyGlobal, unique: variantOnlyGlobal }) },
    { label: t('abapCompare.kpis.highAdded'), value: String(addedSignalsTotal.high), note: t('abapCompare.kpis.highAddedNote', { medium: addedSignalsTotal.medium, low: addedSignalsTotal.low }) },
    { label: t('abapCompare.kpis.flags'), value: String(redCount), note: t('abapCompare.kpis.flagsNote', { amber: amberCount, green: greenCount }) },
  ];

  const matrixRows = infos.map((info) => {
    const isBase = info.role === 'baseline';
    const stats = info.stats;
    const authorityText = stats.authorityCheck.count > 0 ? t('abapCompare.authority.present', { count: stats.authorityCheck.count }) : t('abapCompare.authority.none');
    const authSubParts = [];
    if (!isBase && stats.authorityCheck.removedObjects > 0) authSubParts.push(t('abapCompare.authority.removed', { count: stats.authorityCheck.removedObjects }));
    if (!isBase && stats.authorityCheck.addedObjects > 0) authSubParts.push(t('abapCompare.authority.added', { count: stats.authorityCheck.addedObjects }));
    const authorityCell = authSubParts.length ? { text: authorityText, sub: authSubParts.join(' · ') } : { text: authorityText };
    const signalText = severityLabel('high') + ' ' + stats.signalCounts.high + ' · ' + severityLabel('medium') + ' ' + stats.signalCounts.medium + ' · ' + severityLabel('low') + ' ' + stats.signalCounts.low;
    const signalCell = isBase ? { text: signalText } : { text: signalText, sub: t('abapCompare.matrix.signalSub', { added: stats.addedSignals.total, removed: stats.removedSignals.total }) };
    return [
      { text: info.label, sub: info.id },
      isBase ? '—' : '+' + stats.changedLines.added + ' / -' + stats.changedLines.removed,
      isBase ? '—' : String(stats.hunks),
      isBase ? '—' : t('abapCompare.matrix.objectChanges', { unique: stats.variantOnlyObjects, missing: stats.baselineOnlyObjects }),
      signalCell,
      authorityCell,
      { badge: info.conclusion, tone: info.tone },
    ];
  });

  const changeItems = [];
  for (const comparison of comparisons) {
    const stats = comparison.stats;
    const isIdentical = comparison.status === 'identical';
    const isFormatOnly = comparison.status === 'formatOnly';
    const body = isIdentical ? t('abapCompare.changes.identicalBody') : isFormatOnly ? t('abapCompare.changes.formatOnlyBody') : t('abapCompare.changes.body', { changedObjects: stats.changedObjects, added: stats.changedLines.added, removed: stats.changedLines.removed, hunks: stats.hunks, unique: stats.variantOnlyObjects, missing: stats.baselineOnlyObjects, addedSignals: stats.addedSignals.total, high: stats.addedSignals.high, medium: stats.addedSignals.medium, low: stats.addedSignals.low, removedSignals: stats.removedSignals.total });
    const bullets = comparison.reasons.map((reason) => reason.message);
    const objectLines = [];
    const sortedDiffs = comparison.objectDiffs.slice().sort((a, b) => Number(a.formatOnly) - Number(b.formatOnly));
    for (const objectDiff of sortedDiffs) {
      if (objectDiff.formatOnly) objectLines.push(t('abapCompare.changes.formatObjectLine', { object: objectDiff.object }));
      else objectLines.push(t('abapCompare.changes.objectLine', { object: objectDiff.object, added: objectDiff.stats.added, removed: objectDiff.stats.removed, hunks: objectDiff.stats.hunks }));
    }
    for (const name of comparison.variantOnly) objectLines.push(t('abapCompare.changes.uniqueObjectLine', { object: name }));
    for (const name of comparison.baselineOnly) objectLines.push(t('abapCompare.changes.missingObjectLine', { object: name }));
    const maxObjectLines = 10;
    for (let i = 0; i < objectLines.length && i < maxObjectLines; i++) bullets.push(objectLines[i]);
    if (objectLines.length > maxObjectLines) bullets.push(t('abapCompare.changes.moreObjects', { count: objectLines.length - maxObjectLines }));
    const code = buildVariantDiffCode(comparison, t, MAX_DISPLAY_DIFF_LINES);
    const item = {
      title: comparison.label, badge: comparison.conclusion, tone: comparison.tone, body, bullets,
      meta: [
        { label: t('abapCompare.meta.variant'), value: comparison.variantId },
        { label: t('abapCompare.columns.changedLines'), value: '+' + stats.changedLines.added + ' / -' + stats.changedLines.removed },
        { label: t('abapCompare.columns.hunks'), value: String(stats.hunks) },
        { label: t('abapCompare.meta.addedSignals'), value: String(stats.addedSignals.total) },
        { label: t('abapCompare.meta.removedSignals'), value: String(stats.removedSignals.total) },
      ],
    };
    if (code) item.code = code;
    changeItems.push(item);
  }

  const signalItems = [];
  for (const comparison of comparisons) {
    const info = infos.find((entry) => entry.id === comparison.variantId);
    for (const diff of comparison.signalDiffs) {
      const severity = diff.severity;
      let tone = 'gray';
      if (diff.status === 'added') tone = severity === 'high' ? 'red' : severity === 'medium' ? 'amber' : 'blue';
      else if (diff.status === 'removed' || diff.status === 'decreased') tone = 'green';
      else if (diff.status === 'shifted') tone = 'amber';
      const bullets = [];
      const detailObjects = diff.objects.slice(0, 8);
      for (const detail of detailObjects) {
        if (detail.scope === 'common') bullets.push(t('abapCompare.signals.objectLineCommon', { object: detail.object, baseline: detail.baseline, variant: detail.variant, delta: signed(detail.variant - detail.baseline) }));
        else if (detail.scope === 'variantOnly') bullets.push(t('abapCompare.signals.objectLineUnique', { object: detail.object, variant: detail.variant }));
        else bullets.push(t('abapCompare.signals.objectLineMissing', { object: detail.object, baseline: detail.baseline }));
      }
      if (diff.objects.length > detailObjects.length) bullets.push(t('abapCompare.signals.moreObjects', { count: diff.objects.length - detailObjects.length }));
      if (diff.added > 0) {
        let evidenceCount = 0;
        for (const detail of diff.objects) {
          if (evidenceCount >= 2) break;
          for (const evidence of detail.variantEvidence) {
            if (evidenceCount >= 2) break;
            bullets.push(t('abapCompare.signals.evidenceBullet', { location: detail.object + ':' + evidence.line, evidence: evidence.evidence }));
            evidenceCount += 1;
          }
        }
      }
      signalItems.push({ title: diff.ruleId + ' · ' + diff.title, badge: t(I18N_PREFIX + '.signalStatus.' + diff.status), tone, body: diff.description, bullets, meta: [
        { label: t('abapCompare.meta.variant'), value: info.label + ' (' + info.id + ')' },
        { label: t('abapCompare.meta.severity'), value: severityLabel(severity) },
        { label: t('abapCompare.meta.count'), value: diff.baselineCount + ' → ' + diff.variantCount + ' (' + signed(diff.delta) + ')' },
      ] });
    }
    const ac = comparison.authorityCheck;
    const authorityEntries = [];
    if (ac.removed.length) authorityEntries.push({ label: 'removed', tone: 'red', body: t('abapCompare.signals.authorityRemovedBody'), list: ac.removed });
    if (ac.added.length) authorityEntries.push({ label: 'added', tone: 'blue', body: t('abapCompare.signals.authorityAddedBody'), list: ac.added });
    if (ac.retained.length) authorityEntries.push({ label: 'retained', tone: 'gray', body: t('abapCompare.signals.authorityRetainedBody'), list: ac.retained });
    for (const entry of authorityEntries) {
      const bullets = entry.list.slice(0, 8).map((detail) => t('abapCompare.signals.authorityObjectLine', { object: detail.object, baseline: detail.baseline, variant: detail.variant }));
      if (entry.list.length > 8) bullets.push(t('abapCompare.signals.moreObjects', { count: entry.list.length - 8 }));
      signalItems.push({ title: t('abapCompare.signals.authorityTitle'), badge: t(I18N_PREFIX + '.signalStatus.' + entry.label), tone: entry.tone, body: entry.body, bullets, meta: [
        { label: t('abapCompare.meta.variant'), value: info.label + ' (' + info.id + ')' },
        { label: t('abapCompare.meta.count'), value: ac.baselineCount + ' → ' + ac.variantCount },
      ] });
    }
  }

  const objectColumns = [{ label: t('abapCompare.columns.object') }, { label: t('abapCompare.columns.kind') }].concat(infos.map((info) => ({ label: info.label + ' · ' + info.id })));
  const objectRows = unionOrder.map((key) => {
    const unionEntry = unionMap.get(key);
    const row = [{ text: unionEntry.name, mono: true }, t(I18N_PREFIX + '.kinds.' + unionEntry.kind)];
    for (let i = 0; i < prepared.length; i++) {
      const variant = prepared[i];
      let state;
      if (i === 0) state = variant.objects.has(key) ? 'baseline' : 'absent';
      else state = stateMaps.get(variant.id).get(key) || 'absent';
      if (state === 'absent') row.push('—');
      else row.push({ badge: t(I18N_PREFIX + '.objectStates.' + state), tone: stateTone(state) });
    }
    return row;
  });

  const catalogRows = ABAP_COMPARE_RULES.map((rule) => [
    { text: rule.id, mono: true },
    t(I18N_PREFIX + '.rules.' + rule.key + '.title'),
    { badge: severityLabel(rule.severity), tone: rule.severity === 'high' ? 'red' : rule.severity === 'medium' ? 'amber' : 'blue' },
    t(I18N_PREFIX + '.rules.' + rule.key + '.message'),
    t(I18N_PREFIX + '.rules.' + rule.key + '.recommendation'),
  ]);
  const verdictRules = ['baseline', 'diff', 'red', 'amber', 'green', 'scope'].map((key) => t(I18N_PREFIX + '.verdictRules.' + key));

  const sections = [
    { id: 'verdict-matrix', kind: 'table', title: t('abapCompare.sections.matrix.title'), description: t('abapCompare.sections.matrix.description'), emptyText: t('abapCompare.sections.matrix.empty'),
      columns: [{ label: t('abapCompare.columns.variant') }, { label: t('abapCompare.columns.changedLines') }, { label: t('abapCompare.columns.hunks') }, { label: t('abapCompare.columns.objectChanges') }, { label: t('abapCompare.columns.signalCounts') }, { label: t('abapCompare.columns.authorityCheck') }, { label: t('abapCompare.columns.conclusion') }],
      rows: matrixRows },
    { id: 'changes', kind: 'list', title: t('abapCompare.sections.changes.title'), description: t('abapCompare.sections.changes.description'), emptyText: t('abapCompare.sections.changes.empty'), items: changeItems },
    { id: 'signals', kind: 'list', title: t('abapCompare.sections.signals.title'), description: t('abapCompare.sections.signals.description'), emptyText: t('abapCompare.sections.signals.empty'), items: signalItems },
    { id: 'objects', kind: 'table', title: t('abapCompare.sections.objects.title'), description: t('abapCompare.sections.objects.description'), emptyText: t('abapCompare.sections.objects.empty'), columns: objectColumns, rows: objectRows },
    { id: 'rules', kind: 'paragraph', title: t('abapCompare.sections.rules.title'), description: t('abapCompare.sections.rules.description'), paragraphs: verdictRules },
    { id: 'catalog', kind: 'table', title: t('abapCompare.sections.catalog.title'), description: t('abapCompare.sections.catalog.description'), emptyText: t('abapCompare.sections.catalog.empty'),
      columns: [{ label: t('abapCompare.columns.ruleId') }, { label: t('abapCompare.columns.signal') }, { label: t('abapCompare.columns.severity') }, { label: t('abapCompare.columns.description') }, { label: t('abapCompare.columns.recommendation') }],
      rows: catalogRows },
  ];
  const signalCatalog = ABAP_COMPARE_RULES.map((rule) => ({ id: rule.id, key: rule.key, severity: rule.severity, title: t(I18N_PREFIX + '.rules.' + rule.key + '.title'), message: t(I18N_PREFIX + '.rules.' + rule.key + '.message'), recommendation: t(I18N_PREFIX + '.rules.' + rule.key + '.recommendation') }));
  const resultSummary = {
    baselineId: base.id, baselineLabel: base.label, variantCount: variants.length, comparedVariants: comparisons.length,
    tone: overallTone, verdictKey, allIdentical,
    counts: { baseline: 1, red: redCount, amber: amberCount, green: greenCount },
    objects: { total: totalObjects, commonWithBaseline, baselineOnly: baselineOnlyGlobal, variantOnly: variantOnlyGlobal },
    changedLines: { added: addedLines, removed: removedLines }, hunks: totalHunks,
    signals: { added: { high: addedSignalsTotal.high, medium: addedSignalsTotal.medium, low: addedSignalsTotal.low, total: addedSignalsTotal.total }, removed: { high: removedSignalsTotal.high, medium: removedSignalsTotal.medium, low: removedSignalsTotal.low, total: removedSignalsTotal.total } },
    authorityCheckRemoved: comparisons.reduce((count, comparison) => count + comparison.authorityCheck.removed.length, 0),
    variants: infos.map((info) => ({
      id: info.id, label: info.label, role: info.role, status: info.status, tone: info.tone,
      changedLines: info.stats.changedLines, hunks: info.stats.hunks,
      uniqueObjects: info.stats.variantOnlyObjects, missingObjects: info.stats.baselineOnlyObjects,
      signalCounts: info.stats.signalCounts, addedSignals: info.stats.addedSignals, removedSignals: info.stats.removedSignals,
      authorityCheckRemoved: info.stats.authorityCheck.removedObjects, authorityCheckAdded: info.stats.authorityCheck.addedObjects,
      reasonCodes: info.reasons.map((reason) => reason.code),
    })),
    ruleCount: ABAP_COMPARE_RULES.length,
  };
  return {
    schemaVersion: 1, kind: 'abap-compare', id: reportId, language, generatedAt,
    title: t('abapCompare.reportTitle'), subtitle: t('abapCompare.subtitle'), verdict, tone: overallTone,
    summary, kpis, sections,
    notices: [t('abapCompare.notices.heuristic'), t('abapCompare.notices.noAbsolute'), t('abapCompare.notices.scope'), t('abapCompare.notices.authority')],
    resultSummary,
    snapshot: { id: meta.id, synthetic: meta.synthetic, capturedAt: meta.capturedAt, source: meta.source, system: meta.system, scenario: meta.scenario, sha256 },
    baselineId: base.id,
    variants: infos,
    comparisons,
    objects: unionOrder.map((key) => ({ name: unionMap.get(key).name, kind: unionMap.get(key).kind, states: Object.fromEntries(prepared.map((variant, i) => [variant.id, i === 0 ? (variant.objects.has(key) ? 'baseline' : 'absent') : (stateMaps.get(variant.id).get(key) || 'absent')])) })),
    verdictRules,
    signalCatalog,
    ruleSetVersion: ABAP_COMPARE_VERSION,
  };
}
