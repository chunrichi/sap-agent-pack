import { CliError } from './report-cli.mjs';

const K_WARNINGS = 'abapDocs.spec.warnings';
const K_GAPS = 'abapDocs.spec.gaps';
const K_BLOCK_KINDS = 'abapDocs.spec.blockKinds';
const K_PROGRAM_TYPES = 'abapDocs.spec.programTypes';
const K_SELECTION_KINDS = 'abapDocs.spec.selectionKinds';
const K_FIELD_KINDS = 'abapDocs.spec.fieldKinds';
const K_SELECT_FORMS = 'abapDocs.spec.selectForms';
const K_MESSAGE_TYPES = 'abapDocs.spec.messageTypes';
const K_MESSAGE_CATEGORIES = 'abapDocs.spec.messageCategories';
const K_DEPENDENCY_KINDS = 'abapDocs.spec.dependencyKinds';
const K_ENHANCEMENT_KINDS = 'abapDocs.spec.enhancementKinds';
const K_HARDCODING_KINDS = 'abapDocs.spec.hardcodingKinds';
const K_STATUS_LABELS = 'abapDocs.spec.statusLabels';

export const ABAP_SPEC_VERSION = '0.8.0';
export const ABAP_DOC_SNAPSHOT_VERSION = 1;
export const SAFE_REPORT_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$/;
export const MAX_TOTAL_SOURCE_BYTES = 512000;
export const MAX_INCLUDES = 32;
export const MAX_STEPS = 200;
export const MAX_FIELDS = 150;

export const STEP_KINDS = ['event', 'form', 'method', 'function', 'loop', 'if', 'case', 'do', 'while', 'try', 'select', 'class', 'enhancement'];
export const FIELD_KINDS = ['data', 'types', 'constants', 'statics', 'class-data', 'field-symbols', 'ranges', 'tables'];
export const DEPENDENCY_KINDS = ['function-module', 'class', 'method', 'form', 'program', 'transaction', 'include'];
export const HARDCODING_KINDS = ['hardcoded-url', 'hardcoded-client', 'secret-like'];
export const ENHANCEMENT_KINDS = ['enhancement', 'enhancement-point', 'enhancement-section', 'customer-function'];
export const MESSAGE_TYPES = ['E', 'W', 'I', 'S', 'A', 'X', 'dynamic', 'unknown'];
export const PROGRAM_TYPES = ['report', 'program', 'function-pool', 'class-pool', 'interface-pool', 'type-pool', 'include', 'unknown'];
export const SELECTION_KINDS = ['parameter', 'select-option'];
export const SPEC_WARNING_CODES = ['PROGRAM_NAME_MISMATCH', 'HEADER_NOT_FOUND', 'UNCLOSED_BLOCK', 'BLOCKS_TRUNCATED', 'FIELDS_TRUNCATED', 'UNMATCHED_BLOCK_END'];
export const SPEC_GAP_CODES = ['STATIC_SCOPE', 'SAP_NOT_CONNECTED', 'INCLUDES_NOT_PROVIDED', 'INCLUDES_PARTIAL', 'DDIC_UNVERIFIED', 'DYNAMIC_TARGETS', 'NO_AUTHORITY_CHECK_OBSERVED', 'NO_ERROR_HANDLING_OBSERVED', 'NO_DB_ACCESS_OBSERVED', 'MODIFY_TARGET_AMBIGUOUS', 'SELECTION_TEXTS_NOT_PROVIDED', 'MESSAGE_TEXT_NOT_PROVIDED', 'HEADER_METADATA_PARTIAL', 'HARDCODING_HEURISTIC', 'SELECT_WITHOUT_WHERE'];
export const GAP_STATUSES = ['unverified', 'unavailable'];
export const MESSAGE_CATEGORIES = ['message', 'sy-subrc', 'raise', 'catch'];

const LOOP_KINDS = new Set(['loop', 'do', 'while', 'select']);
const EVENT_WORDS = new Set(['INITIALIZATION', 'START-OF-SELECTION', 'END-OF-SELECTION', 'LOAD-OF-PROGRAM', 'TOP-OF-PAGE']);
const CLOSERS = {
  ENDFORM: 'form', ENDMETHOD: 'method', ENDFUNCTION: 'function', ENDLOOP: 'loop', ENDIF: 'if', ENDCASE: 'case',
  ENDDO: 'do', ENDWHILE: 'while', ENDTRY: 'try', ENDCLASS: 'class', ENDENHANCEMENT: 'enhancement', 'END-ENHANCEMENT-SECTION': 'enhancement', ENDSELECT: 'select',
};
const FIELD_KEYWORDS = { DATA: 'data', TYPES: 'types', CONSTANTS: 'constants', STATICS: 'statics', 'CLASS-DATA': 'class-data', 'FIELD-SYMBOLS': 'field-symbols', RANGES: 'ranges', TABLES: 'tables' };
const SQL_RESERVED = new Set(['WHERE', 'INTO', 'UP', 'ORDER', 'GROUP', 'HAVING', 'FOR', 'INNER', 'LEFT', 'RIGHT', 'CROSS', 'JOIN', 'ON', 'CLIENT', 'SPECIFIED', 'APPENDING', 'CORRESPONDING', 'TABLE', 'SINGLE', 'DISTINCT', 'FROM', 'SELECT', 'AS', 'OF', 'ALL', 'ENTRIES', 'SET', 'VALUES', 'FIELDS']);
const HEADER_LABELS = [
  ['author', /^(?:Author|作者)\s*[:：]\s*(.+)$/i],
  ['created', /^(?:Created(?:\s+on|\s+at)?|Date|创建日期|创建时间|创建于)\s*[:：]\s*(.+)$/i],
  ['changedBy', /^(?:Changed\s+by|Last\s+changed\s+by|修改人|最后修改人)\s*[:：]\s*(.+)$/i],
  ['changedOn', /^(?:Changed(?:\s+on)?|Last\s+changed(?:\s+on)?|修改日期|最后修改日期)\s*[:：]\s*(.+)$/i],
  ['description', /^(?:Description|描述|说明)\s*[:：]\s*(.+)$/i],
];

function isObj(value) { return Boolean(value) && typeof value === 'object' && !Array.isArray(value); }
function fail(code, message) { throw new CliError(code, message); }
function asciiUpper(text) { return String(text).replace(/[a-z]/g, (ch) => ch.toUpperCase()); }
function collapse(text) { return String(text).replace(/\s+/g, ' ').trim(); }
function clip(text, max) { const s = String(text === null || text === undefined ? '' : text); return s.length > max ? s.slice(0, max - 1) + '…' : s; }
function pad3(n) { return String(n).padStart(3, '0'); }
function firstWord(upper) { const m = /^([A-Z0-9_\/~<>=!-]+)/.exec(upper); return m ? m[1] : ''; }
function checkKeys(obj, allowed, where) {
  for (const key of Object.keys(obj)) {
    if (!allowed.includes(key)) fail('UNKNOWN_FIELD', where + ' 存在未知字段: ' + key + '（允许字段: ' + allowed.join(', ') + '）');
  }
}
function safeProgramName(value, where, code) {
  if (typeof value !== 'string' || !value.trim()) fail(code, where + ' 必须是非空程序名（1–80 位字母、数字、下划线或斜杠，可带 /命名空间/）');
  const name = value.trim();
  if (name.length > 80 || !/^(?:\/[A-Za-z0-9_]+\/)?[A-Za-z0-9_\/]+$/.test(name) || name.endsWith('/')) {
    fail(code, where + ' 需为 1–80 位字母、数字、下划线或斜杠（可带 /命名空间/）');
  }
  return name;
}
function optionalNonEmpty(value, where, code, max) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string' || !value.trim()) fail(code, where + ' 提供时必须是非空字符串');
  const text = value.trim();
  if (text.length > max) fail(code, where + ' 过长（最多 ' + max + ' 字符）');
  return text;
}

function normalizeMeta(rawMeta) {
  if (!isObj(rawMeta)) fail('INVALID_SNAPSHOT_META', '快照缺少 meta 对象');
  checkKeys(rawMeta, ['id', 'synthetic', 'capturedAt', 'source', 'system'], 'meta');
  if (rawMeta.synthetic !== true && rawMeta.synthetic !== false) fail('INVALID_SNAPSHOT_META', 'meta.synthetic 必须显式填写 true 或 false');
  const id = typeof rawMeta.id === 'string' ? rawMeta.id.trim() : '';
  if (!SAFE_REPORT_ID.test(id)) fail('INVALID_SNAPSHOT_META', 'meta.id 需为 2–64 位字母、数字、点、下划线或连字符，且以字母或数字开头');
  for (const key of ['capturedAt', 'source']) {
    if (typeof rawMeta[key] !== 'string' || !rawMeta[key].trim()) fail('INVALID_SNAPSHOT_META', 'meta.' + key + ' 必须是非空字符串');
  }
  if (rawMeta.capturedAt.length > 80) fail('INVALID_SNAPSHOT_META', 'meta.capturedAt 过长（最多 80 字符）');
  if (rawMeta.source.length > 500) fail('INVALID_SNAPSHOT_META', 'meta.source 过长（最多 500 字符）');
  let system = null;
  if (rawMeta.system !== undefined && rawMeta.system !== null) {
    if (typeof rawMeta.system === 'string') {
      if (!rawMeta.system.trim()) fail('INVALID_SNAPSHOT_META', 'meta.system 提供时必须是非空字符串或对象');
      system = rawMeta.system.trim();
    } else if (isObj(rawMeta.system)) system = rawMeta.system;
    else fail('INVALID_SNAPSHOT_META', 'meta.system 必须是字符串或对象');
  }
  return { id, synthetic: rawMeta.synthetic, capturedAt: rawMeta.capturedAt.trim(), source: rawMeta.source.trim(), system };
}

export function lexStatements(source) {
  const lines = String(source).replace(/\r\n?/g, '\n').split('\n');
  const statements = [];
  let buf = '';
  let startLine = null;
  let state = null;
  const flush = (endLine) => {
    const text = collapse(buf);
    if (text) statements.push({ text, upper: asciiUpper(text), startLine, endLine });
    buf = ''; startLine = null; state = null;
  };
  for (let li = 0; li < lines.length; li++) {
    const line = lines[li];
    const lineNo = li + 1;
    if (state === null && line.trimStart().startsWith('*')) continue;
    let i = 0;
    while (i < line.length) {
      const ch = line[i];
      if (state === null) {
        if (ch === '"') break;
        if (/\s/.test(ch)) { if (startLine !== null) buf += ' '; i++; continue; }
        if (startLine === null) { startLine = lineNo; buf = ''; }
        if (ch === "'") { state = "'"; buf += ch; i++; continue; }
        if (ch === '|') { state = '|'; buf += ch; i++; continue; }
        if (ch === '.') {
          const prev = line[i - 1] || '';
          const next = line[i + 1] || '';
          if (!(/[0-9]/.test(prev) && /[0-9]/.test(next))) { flush(lineNo); i++; continue; }
        }
        buf += ch; i++; continue;
      }
      buf += ch;
      if (state === "'") {
        if (ch === "'") {
          if (line[i + 1] === "'") { buf += "'"; i += 2; continue; }
          state = null;
        }
        i++; continue;
      }
      if (state === '|') {
        if (ch === '\\' && i + 1 < line.length) { buf += line[i + 1]; i += 2; continue; }
        if (ch === '|') state = null;
        i++; continue;
      }
      i++;
    }
    if (startLine !== null && state === null) buf += ' ';
  }
  if (buf.trim()) { const text = collapse(buf); statements.push({ text, upper: asciiUpper(text), startLine, endLine: lines.length }); }
  return statements;
}

function splitTopLevel(text, sep) {
  const parts = [];
  let cur = '';
  let depth = 0;
  let quote = null;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quote) {
      cur += ch;
      if (quote === "'" && ch === "'" && text[i + 1] === "'") { cur += "'"; i++; continue; }
      if (quote === '|' && ch === '\\' && i + 1 < text.length) { cur += text[++i]; continue; }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '|') { quote = ch; cur += ch; continue; }
    if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    if (ch === sep && depth === 0) { parts.push(cur); cur = ''; continue; }
    cur += ch;
  }
  parts.push(cur);
  return parts.map((p) => p.trim()).filter(Boolean);
}

function topLevelColon(text) {
  let depth = 0;
  let quote = null;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quote) {
      if (quote === "'" && ch === "'" && text[i + 1] === "'") { i++; continue; }
      if (quote === '|' && ch === '\\') { i++; continue; }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '|') { quote = ch; continue; }
    if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    else if (ch === ':' && depth === 0) return i;
  }
  return -1;
}

function expandChained(stmt) {
  const idx = topLevelColon(stmt.text);
  if (idx < 0) return [stmt];
  const prefix = stmt.text.slice(0, idx).trim();
  if (!prefix || /\bBEGIN\s+OF\b/i.test(prefix)) return [stmt];
  const segs = splitTopLevel(stmt.text.slice(idx + 1), ',');
  const out = [];
  for (const seg of segs) {
    const text = collapse(prefix + ' ' + seg);
    out.push({ ...stmt, text, upper: asciiUpper(text) });
  }
  return out;
}

function typeAttrs(upper) {
  let m = /\bTYPE\s+(?:STANDARD\s+|SORTED\s+|HASHED\s+)?TABLE\s+OF\s+([A-Z0-9_\/~-]+)/.exec(upper);
  if (m) return { typeKind: 'TYPE', typeRef: 'TABLE OF ' + m[1] };
  m = /\bTYPE\s+RANGE\s+OF\s+([A-Z0-9_\/~-]+)/.exec(upper);
  if (m) return { typeKind: 'TYPE', typeRef: 'RANGE OF ' + m[1] };
  m = /\bTYPE\s+REF\s+TO\s+([A-Z0-9_\/~-]+)/.exec(upper);
  if (m) return { typeKind: 'TYPE', typeRef: 'REF TO ' + m[1] };
  m = /\bTYPE\s+LINE\s+OF\s+([A-Z0-9_\/~-]+)/.exec(upper);
  if (m) return { typeKind: 'TYPE', typeRef: 'LINE OF ' + m[1] };
  m = /\bTYPE\s+([A-Z0-9_\/~-]+)/.exec(upper);
  if (m) return { typeKind: 'TYPE', typeRef: m[1] };
  m = /\bLIKE\s+([A-Z0-9_\/~-]+)/.exec(upper);
  if (m) return { typeKind: 'LIKE', typeRef: m[1] };
  return { typeKind: null, typeRef: null };
}

function defaultLiteral(raw) {
  const m = /\bDEFAULT\s+('(?:[^']|'')*'|\|[^|]*\||[A-Za-z0-9_\/~'.-]+)/i.exec(raw);
  return m ? m[1] : null;
}

function eventNameOf(stmt) {
  const u = stmt.upper;
  const word = firstWord(u);
  if (EVENT_WORDS.has(word)) return word;
  if (/^AT\s+SELECTION-SCREEN\b/.test(u)) return clip(collapse(u), 80);
  if (/^AT\s+LINE-SELECTION\b/.test(u)) return 'AT LINE-SELECTION';
  if (/^AT\s+USER-COMMAND\b/.test(u)) return 'AT USER-COMMAND';
  return null;
}

function findSelectLoops(statements) {
  const map = new Map();
  const stack = [];
  for (let i = 0; i < statements.length; i++) {
    const u = statements[i].upper;
    if (/^SELECT\b/.test(u)) {
      const arrayInto = /\bINTO\s+(?:CORRESPONDING\s+FIELDS\s+OF\s+)?(?:TABLE\b|@?DATA\()/i.test(u) || /\bAPPENDING\s+(?:CORRESPONDING\s+FIELDS\s+OF\s+)?(?:TABLE\b|@?DATA\()/i.test(u);
      const single = /^SELECT\s+(?:DISTINCT\s+)?SINGLE\b/i.test(u) || /\bUP\s+TO\s+1\s+ROWS\b/i.test(u);
      if (!arrayInto && !single) stack.push(i);
    } else if (/^ENDSELECT\b/.test(u)) {
      if (stack.length) map.set(stack.pop(), i);
    }
  }
  return map;
}

function computeContext(statements, lastLine, file) {
  const selectLoops = findSelectLoops(statements);
  const open = [];
  const contexts = [];
  const frames = [];
  const warnings = [];
  let seq = 0;
  const closeEvent = (endLine) => {
    while (open.length && open[open.length - 1].kind === 'event') {
      const f = open.pop();
      f.endLine = endLine;
    }
  };
  for (let i = 0; i < statements.length; i++) {
    const s = statements[i];
    const u = s.upper;
    const word = firstWord(u);
    const ev = eventNameOf(s);
    if (ev) closeEvent(s.startLine - 1);
    contexts.push(open.map((f) => ({ kind: f.kind, name: f.name })));
    const closeKind = CLOSERS[word];
    if (closeKind) {
      let idx = -1;
      for (let k = open.length - 1; k >= 0; k--) { if (open[k].kind === closeKind) { idx = k; break; } }
      if (idx < 0) warnings.push({ code: 'UNMATCHED_BLOCK_END', file, line: s.startLine });
      else {
        for (let k = open.length - 1; k > idx; k--) {
          const f = open.pop();
          f.endLine = Math.max(f.startLine, s.startLine - 1);
          f.unclosed = true;
          warnings.push({ code: 'UNCLOSED_BLOCK', file, line: f.startLine });
        }
        const f = open.pop();
        f.endLine = s.endLine;
      }
      continue;
    }
    if (ev) {
      const f = { kind: 'event', name: ev, startLine: s.startLine, endLine: null, depth: open.length, parent: open.length ? open[open.length - 1] : null, seq: seq++, excerpt: s.text };
      open.push(f); frames.push(f);
      continue;
    }
    let opener = null;
    let m = null;
    if (word === 'FORM') { m = /^FORM\s+([A-Z0-9_\/~-]+)/.exec(u); opener = { kind: 'form', name: m ? m[1] : null }; }
    else if (word === 'METHOD') { m = /^METHOD\s+([A-Z0-9_\/~=><-]+)/.exec(u); opener = { kind: 'method', name: m ? m[1] : null }; }
    else if (word === 'FUNCTION') { m = /^FUNCTION\s+([A-Z0-9_\/~-]+)/.exec(u); opener = { kind: 'function', name: m ? m[1] : null }; }
    else if (word === 'LOOP') opener = { kind: 'loop', name: null };
    else if (word === 'IF') opener = { kind: 'if', name: null };
    else if (word === 'CASE') opener = { kind: 'case', name: null };
    else if (word === 'DO') opener = { kind: 'do', name: null };
    else if (word === 'WHILE') opener = { kind: 'while', name: null };
    else if (word === 'TRY') opener = { kind: 'try', name: null };
    else if (word === 'CLASS') {
      m = /^CLASS\s+([A-Z0-9_\/~]+)\s+(DEFINITION|IMPLEMENTATION)\b/.exec(u);
      if (m && !/\b(?:DEFERRED|LOAD)\b/.test(u)) opener = { kind: 'class', name: m[1] };
    } else if (word === 'ENHANCEMENT') {
      m = /^ENHANCEMENT(?:-POINT|-SECTION)?\s+([A-Z0-9_\/~-]+)/.exec(u);
      opener = { kind: 'enhancement', name: m ? m[1] : null };
    } else if (word === 'SELECT' && selectLoops.has(i)) opener = { kind: 'select', name: null };
    if (opener) {
      const f = { ...opener, startLine: s.startLine, endLine: null, depth: open.length, parent: open.length ? open[open.length - 1] : null, seq: seq++, excerpt: s.text };
      open.push(f); frames.push(f);
    }
  }
  while (open.length) {
    const f = open.pop();
    if (f.kind === 'event') f.endLine = lastLine;
    else { f.endLine = lastLine; f.unclosed = true; warnings.push({ code: 'UNCLOSED_BLOCK', file, line: f.startLine }); }
  }
  return { contexts, frames, selectLoops, warnings };
}

function emptyHeader() {
  return { blockFound: false, declaredType: null, declaredName: null, description: null, author: null, created: null, changedBy: null, changedOn: null, reportLine: null, lines: {} };
}

function headerTypeOf(word) {
  const map = { REPORT: 'report', PROGRAM: 'program', 'FUNCTION-POOL': 'function-pool', 'CLASS-POOL': 'class-pool', 'INTERFACE-POOL': 'interface-pool', 'TYPE-POOL': 'type-pool', INCLUDE: 'include' };
  return map[word] || null;
}

function extractHeader(lines) {
  const out = emptyHeader();
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    if (/^\*&/.test(trimmed)) {
      out.blockFound = true;
      const body = trimmed.replace(/^\*&\s?/, '').trim();
      if (!body) continue;
      const rep = /^(Report|Include|Function-Pool|Class-Pool|Interface-Pool|Program|Type-Pool|Function\s+Module|Function\s+Group)\s+([A-Za-z0-9_\/]+)/i.exec(body);
      if (rep && out.declaredName === null) {
        const w = asciiUpper(rep[1]).replace(/\s+/g, '-');
        out.declaredType = headerTypeOf(w === 'FUNCTION-MODULE' ? 'FUNCTION-POOL' : w === 'FUNCTION-GROUP' ? 'FUNCTION-POOL' : w);
        out.declaredName = rep[2].toUpperCase();
        out.reportLine = i + 1;
        out.lines.declared = i + 1;
        continue;
      }
      let matched = false;
      for (const [key, re] of HEADER_LABELS) {
        const m = re.exec(body);
        if (m) { if (out[key] === null) { out[key] = m[1].trim(); out.lines[key] = i + 1; } matched = true; break; }
      }
      if (matched) continue;
      if (/^[-=_\s*]+$/.test(body)) continue;
      if (out.description === null && !/^(?:Report|Include|Program|Function|Class|Interface|Type)\b/i.test(body)) {
        out.description = body;
        out.lines.description = i + 1;
      }
      continue;
    }
    if (trimmed === '') continue;
    if (out.blockFound) break;
    if (!trimmed.startsWith('*')) break;
  }
  return out;
}

function extractLiterals(text) {
  const out = [];
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (ch === "'") {
      let j = i + 1;
      let val = '';
      while (j < text.length) {
        if (text[j] === "'") { if (text[j + 1] === "'") { val += "'"; j += 2; continue; } break; }
        val += text[j]; j++;
      }
      out.push({ value: val, index: i });
      i = j + 1; continue;
    }
    if (ch === '|') {
      let j = i + 1;
      let val = '';
      while (j < text.length) {
        if (text[j] === '\\' && j + 1 < text.length) { val += text[j + 1]; j += 2; continue; }
        if (text[j] === '|') break;
        val += text[j]; j++;
      }
      out.push({ value: val, index: i });
      i = j + 1; continue;
    }
    i++;
  }
  return out;
}

function sanitizeUrl(value) {
  let v = String(value).trim();
  let queryOmitted = false;
  const q = v.indexOf('?');
  if (q >= 0) { v = v.slice(0, q); queryOmitted = true; }
  const h = v.indexOf('#');
  if (h >= 0) v = v.slice(0, h);
  return { value: clip(v, 120), queryOmitted };
}

function parseMessage(raw) {
  const res = { type: 'unknown', number: null, messageClass: null, text: null, dynamic: false };
  const asType = (literal) => {
    const t = literal.slice(1, -1).trim().toUpperCase();
    return ['E', 'W', 'I', 'S', 'A', 'X'].includes(t.charAt(0)) ? t.charAt(0) : (t ? 'unknown' : 'unknown');
  };
  let m = /^MESSAGE\s+('(?:[^']|'')*')/i.exec(raw);
  if (m) {
    res.text = m[1].slice(1, -1).replace(/''/g, "'");
    const tm = /\bTYPE\s+('(?:[^']|'')*'|[A-Z0-9_\/~-]+)/i.exec(raw);
    if (tm) res.type = tm[1].startsWith("'") ? asType(tm[1]) : 'dynamic';
    return res;
  }
  m = /^MESSAGE\s+ID\s+('(?:[^']|'')*'|[A-Z0-9_\/~-]+)\s+TYPE\s+('(?:[^']|'')*'|[A-Z0-9_\/~-]+)(?:\s+NUMBER\s+('(?:[^']|'')*'|[A-Z0-9_\/~-]+))?/i.exec(raw);
  if (m) {
    res.messageClass = m[1].startsWith("'") ? asciiUpper(m[1].slice(1, -1)) : asciiUpper(m[1]);
    res.type = m[2].startsWith("'") ? asType(m[2]) : 'dynamic';
    if (m[3]) res.number = m[3].startsWith("'") ? m[3].slice(1, -1) : asciiUpper(m[3]);
    res.dynamic = res.type === 'dynamic' || (res.type === 'unknown');
    return res;
  }
  m = /^MESSAGE\s+([EWISAX])(\d{3})\s*\(\s*([A-Z0-9_\/~-]+)\s*\)/i.exec(raw);
  if (m) { res.type = m[1].toUpperCase(); res.number = m[2]; res.messageClass = asciiUpper(m[3]); return res; }
  m = /^MESSAGE\s+([A-Z0-9_\/~-]+)\s*\(\s*([A-Z0-9_\/~-]+)\s*\)/i.exec(raw);
  if (m) {
    res.dynamic = true;
    res.number = asciiUpper(m[1]);
    res.messageClass = asciiUpper(m[2]);
    const tm = /\bTYPE\s+('(?:[^']|'')*'|[A-Z0-9_\/~-]+)/i.exec(raw);
    if (tm && tm[1].startsWith("'")) res.type = asType(tm[1]);
    return res;
  }
  res.dynamic = true;
  const tm2 = /\bTYPE\s+('(?:[^']|'')*'|[A-Z0-9_\/~-]+)/i.exec(raw);
  if (tm2 && tm2[1].startsWith("'")) res.type = asType(tm2[1]);
  return res;
}

function methodParts(target) {
  const up = asciiUpper(target);
  const m = /^([A-Z0-9_\/~]+)(=>|->)([A-Z0-9_\/~]+)$/.exec(up);
  if (m) return { name: up, className: m[1], methodName: m[3] };
  return { name: up, className: null, methodName: up };
}

function extractUnit(unit, isMain) {
  const source = unit.source;
  const rawLines = source.replace(/\r\n?/g, '\n').split('\n');
  const lineCount = rawLines.length;
  const header = isMain ? extractHeader(rawLines) : emptyHeader();
  const statements = lexStatements(source);
  const ctx = computeContext(statements, lineCount, unit.name);
  const contexts = ctx.contexts;
  const frames = ctx.frames;
  const warnings = ctx.warnings;
  const result = {
    header, lineCount, statementCount: statements.length, programDecl: null,
    selectionScreen: [], fields: [], fieldsTotal: 0,
    tableAccesses: [], selects: [], authorityChecks: [], messages: [], sySubrcChecks: [], exceptions: [],
    dependencies: [], enhancements: [], hardcoding: [], outputs: [], dynamicTargets: [], frames,
  };
  const dependencySeen = new Set();
  const pushDependency = (rec) => {
    const key = rec.kind + ':' + (rec.name || '') + ':' + (rec.dynamic ? '1' : '0') + ':' + (rec.target || '');
    if (dependencySeen.has(key)) return;
    dependencySeen.add(key);
    result.dependencies.push(rec);
  };
  const pushField = (rec) => {
    result.fieldsTotal += 1;
    if (result.fields.length < MAX_FIELDS) result.fields.push(rec);
  };
  for (let i = 0; i < statements.length; i++) {
    const s = statements[i];
    const u = s.upper;
    const raw = s.text;
    const word = firstWord(u);
    const path = contexts[i];
    const blockPath = path.map((f) => ({ kind: f.kind, name: f.name }));
    const inLoop = path.some((f) => LOOP_KINDS.has(f.kind));
    const loc = { file: unit.name, line: s.startLine, endLine: s.endLine };
    if (!result.programDecl) {
      const m = /^(REPORT|PROGRAM|FUNCTION-POOL|CLASS-POOL|INTERFACE-POOL|TYPE-POOL)\s+([A-Z0-9_\/]+)/.exec(u);
      if (m) result.programDecl = { type: headerTypeOf(m[1]), name: m[2], line: s.startLine };
    }
    if (word === 'PARAMETERS' || word === 'SELECT-OPTIONS') {
      const isOpt = word === 'SELECT-OPTIONS';
      for (const part of expandChained(s)) {
        const pu = part.upper;
        const pr = part.text;
        let name = null;
        let forField = null;
        if (isOpt) {
          const mm = /^SELECT-OPTIONS\s+([A-Z0-9_\/~$-]+)\s+FOR\s+([A-Z0-9_\/~-]+)/.exec(pu);
          if (mm) { name = mm[1]; forField = mm[2]; }
          else { const n = /^SELECT-OPTIONS\s+([A-Z0-9_\/~$-]+)/.exec(pu); if (!n || n[1].startsWith('(')) continue; name = n[1]; }
        } else {
          const n = /^PARAMETERS\s+([A-Z0-9_\/~$-]+)/.exec(pu);
          if (!n || n[1].startsWith('(')) continue;
          name = n[1];
        }
        const attrs = typeAttrs(pu);
        result.selectionScreen.push({
          kind: isOpt ? 'select-option' : 'parameter', name, ...attrs, forField,
          defaultValue: defaultLiteral(pr),
          obligatory: /\bOBLIGATORY\b/i.test(pr),
          noDisplay: /\bNO-DISPLAY\b/i.test(pr),
          checkbox: /\bAS\s+CHECKBOX\b/i.test(pr),
          radioButton: /\bRADIOBUTTON\b/i.test(pr),
          lowerCase: /\bLOWER\s+CASE\b/i.test(pr),
          noIntervals: /\bNO[\s-]+INTERVALS\b/i.test(pr),
          noExtensions: /\bNO\s+EXTENSIONS\b/i.test(pr),
          ...loc, blockPath,
        });
      }
    }
    if (FIELD_KEYWORDS[word] !== undefined) {
      const kind = FIELD_KEYWORDS[word];
      const base = { kind, ...loc };
      const structName = /\bBEGIN\s+OF\s+([A-Z0-9_\/~-]+)/.exec(u);
      if (structName && (kind === 'data' || kind === 'types')) {
        pushField({ ...base, name: structName[1], typeKind: null, typeRef: null, structure: true, inline: false });
      } else if (kind === 'tables') {
        for (const part of expandChained(s)) {
          const mm = /^TABLES\s+([A-Z0-9_\/~$-]+)/.exec(part.upper);
          if (mm) pushField({ ...base, name: mm[1], typeKind: null, typeRef: null, structure: false, inline: false });
        }
      } else if (kind === 'ranges') {
        for (const part of expandChained(s)) {
          const mm = /^RANGES\s+([A-Z0-9_\/~$-]+)(?:\s+FOR\s+([A-Z0-9_\/~-]+))?/.exec(part.upper);
          if (mm) pushField({ ...base, name: mm[1], typeKind: mm[2] ? 'FOR' : null, typeRef: mm[2] || null, structure: false, inline: false });
        }
      } else if (kind === 'field-symbols') {
        for (const part of expandChained(s)) {
          const mm = /^FIELD-SYMBOLS\s+(<[A-Z0-9_\/~-]+>|[A-Z0-9_\/~$-]+)/.exec(part.upper);
          if (!mm) continue;
          const attrs = typeAttrs(part.upper);
          pushField({ ...base, name: mm[1], ...attrs, structure: false, inline: false });
        }
      } else {
        for (const part of expandChained(s)) {
          const pu = part.upper;
          const inline = /^DATA\s*\(\s*([A-Z0-9_\/~-]+)\s*\)/.exec(pu);
          if (inline && kind === 'data') {
            pushField({ ...base, name: inline[1], typeKind: null, typeRef: null, structure: false, inline: true });
            continue;
          }
          if (!(pu === word || pu.startsWith(word + ' '))) continue;
          const rest = pu.slice(word.length).trim();
          const mm = /^([A-Z0-9_\/~$-]+)\s*(.*)$/.exec(rest);
          if (!mm) continue;
          if (mm[1] === 'BEGIN' || mm[1] === 'END') continue;
          const attrs = typeAttrs(rest);
          pushField({ ...base, name: mm[1], ...attrs, structure: false, inline: false });
        }
      }
    }
    if (word === 'SELECT') {
      const fieldsM = /^SELECT\s+(?:SINGLE\s+)?(?:DISTINCT\s+)?(.+?)\s+FROM\s+/i.exec(raw);
      const fieldsRaw = fieldsM ? collapse(fieldsM[1]) : null;
      const single = /^SELECT\s+(?:DISTINCT\s+)?SINGLE\b/.test(u);
      const distinct = /^SELECT\s+(?:SINGLE\s+)?DISTINCT\b/.test(u);
      const hits = [];
      const seen = new Set();
      const addHit = (op, target) => {
        if (SQL_RESERVED.has(target)) return;
        const key = op + ':' + target;
        if (seen.has(key)) return;
        seen.add(key);
        hits.push({ op, target });
      };
      let m;
      const direct = /\b(FROM|JOIN)\s+@?([A-Z0-9_\/~$]+)/g;
      while ((m = direct.exec(u)) !== null) addHit(m[1], m[2]);
      const paren = /\b(FROM|JOIN)\s+\(\s*@?([A-Z0-9_\/~$-]+)\s*\)/g;
      while ((m = paren.exec(u)) !== null) {
        if (SQL_RESERVED.has(m[2])) continue;
        result.dynamicTargets.push({ kind: 'table', file: unit.name, line: s.startLine, expression: m[2] });
      }
      const whereM = /\bWHERE\b/i.exec(raw);
      let where = null;
      if (whereM) {
        let tail = raw.slice(whereM.index + whereM[0].length);
        const stop = /\b(?:ORDER\s+BY|GROUP\s+BY|HAVING|INTO|APPENDING|UP\s+TO|FOR\s+ALL\s+ENTRIES|ENDSELECT|UNION)\b/i.exec(tail);
        if (stop) tail = tail.slice(0, stop.index);
        where = clip(collapse(tail), 240);
      }
      const upTo = /\bUP\s+TO\s+(\d+)\s+ROWS\b/i.exec(raw);
      const fae = /\bFOR\s+ALL\s+ENTRIES\b/i.test(raw);
      const faeIn = /\bFOR\s+ALL\s+ENTRIES\s+IN\s+@?([A-Z0-9_\/~-]+)/i.exec(raw);
      const intoM = /\bINTO\s+(?:CORRESPONDING\s+FIELDS\s+OF\s+)?(?:TABLE\s+)?(?:@?[A-Z0-9_\/~()]+|\([^)]*\))/i.exec(raw);
      const tableList = [];
      for (const h of hits) if (!tableList.includes(h.target)) tableList.push(h.target);
      result.selects.push({
        file: unit.name, line: s.startLine, endLine: s.endLine, single, distinct,
        fields: fieldsRaw === null ? null : clip(fieldsRaw, 200), star: fieldsRaw === '*',
        tables: tableList, where, hasWhere: Boolean(whereM),
        upToRows: upTo ? Number(upTo[1]) : null, forAllEntries: fae,
        forAllEntriesIn: faeIn ? asciiUpper(faeIn[1]) : null,
        into: intoM ? clip(collapse(intoM[0]), 120) : null, inLoop, blockPath,
      });
      for (const h of hits) {
        result.tableAccesses.push({ op: h.op === 'FROM' ? 'SELECT' : h.op, access: 'read', target: h.target, ...loc, inLoop, blockPath });
      }
    }
    if (word === 'UPDATE' || word === 'INSERT' || word === 'MODIFY' || word === 'DELETE') {
      let target = null;
      let dynamic = null;
      let m;
      if (word === 'UPDATE') {
        m = /^UPDATE\s+(?:\(([^)]*)\)|@?([A-Z0-9_\/~$]+))/i.exec(raw);
        if (m) { if (m[1] !== undefined) dynamic = m[1]; else target = asciiUpper(m[2]); }
      } else if (word === 'INSERT') {
        if (!/^INSERT\s+LINES\s+OF\b/i.test(raw) && !/^INSERT\s+INTO\s+TABLE\b/i.test(raw)) {
          m = /^INSERT\s+INTO\s+\(([^)]*)\)/i.exec(raw);
          if (m) dynamic = m[1];
          else {
            m = /^INSERT\s+INTO\s+@?([A-Z0-9_\/~$]+)/i.exec(raw);
            if (m) target = asciiUpper(m[1]);
            else { m = /^INSERT\s+@?([A-Z0-9_\/~$]+)\s+FROM\b/i.exec(raw); if (m) target = asciiUpper(m[1]); }
          }
        }
      } else if (word === 'MODIFY') {
        if (!/^MODIFY\s+TABLE\b/i.test(raw)) {
          m = /^MODIFY\s+(?:\(([^)]*)\)|@?([A-Z0-9_\/~$]+))/i.exec(raw);
          if (m) { if (m[1] !== undefined) dynamic = m[1]; else target = asciiUpper(m[2]); }
        }
      } else {
        m = /^DELETE\s+FROM\s+(?:\(([^)]*)\)|@?([A-Z0-9_\/~$]+))/i.exec(raw);
        if (m) { if (m[1] !== undefined) dynamic = m[1]; else target = asciiUpper(m[2]); }
      }
      if (dynamic) result.dynamicTargets.push({ kind: 'table', file: unit.name, line: s.startLine, expression: clip(dynamic, 80) });
      if (target && !SQL_RESERVED.has(target)) {
        result.tableAccesses.push({ op: word, access: 'write', target, ...loc, inLoop, blockPath });
      }
    }
    if (word === 'AUTHORITY-CHECK') {
      const m = /^AUTHORITY-CHECK\s+OBJECT\s+('(?:[^']|'')*'|\([^)]*\)|[A-Z0-9_\/~-]+)/i.exec(raw);
      if (m) {
        const token = m[1];
        let object = null;
        let dynamic = false;
        if (token.startsWith("'")) object = asciiUpper(token.slice(1, -1).replace(/''/g, "'"));
        else if (token.startsWith('(')) { object = asciiUpper(collapse(token)); dynamic = true; }
        else object = asciiUpper(token);
        const fields = [];
        const re = /\bID\s+('(?:[^']|'')*'|[A-Z0-9_\/~-]+)/gi;
        let fm;
        while ((fm = re.exec(raw)) !== null) {
          const f = fm[1].startsWith("'") ? asciiUpper(fm[1].slice(1, -1)) : asciiUpper(fm[1]);
          if (f && !fields.includes(f)) fields.push(f);
        }
        result.authorityChecks.push({ object, dynamic, fields, ...loc, blockPath });
      }
    }
    if (word === 'MESSAGE') {
      for (const part of expandChained(s)) {
        if (firstWord(part.upper) !== 'MESSAGE') continue;
        const parsed = parseMessage(part.text);
        result.messages.push({ ...parsed, ...loc, blockPath, excerpt: clip(part.text, 200) });
      }
    }
    if (/\bSY-SUBRC\b/.test(u)) {
      result.sySubrcChecks.push({ file: unit.name, line: s.startLine, endLine: s.endLine, keyword: word || null, statement: clip(raw, 200), blockPath });
    }
    if (word === 'RAISE') {
      const m = /^RAISE\s+(?:RESUMABLE\s+)?EXCEPTION\s+(?:TYPE\s+)?(\([^)]*\)|[A-Z0-9_\/~-]+)/i.exec(raw);
      if (m) {
        const tok = m[1];
        const dynamic = tok.startsWith('(');
        result.exceptions.push({ kind: 'raise', className: dynamic ? null : asciiUpper(tok), dynamic, ...loc, blockPath });
      }
    }
    if (word === 'CATCH' && !/^CATCH\s+SYSTEM-EXCEPTIONS\b/i.test(raw)) {
      const m = /^CATCH\s+(.+?)(?:\s+INTO\s+|\s+BEFORE\s+|\s+AFTER\s+|$)/i.exec(raw);
      if (m) {
        for (const tok of m[1].trim().split(/\s+/)) {
          const t2 = tok.replace(/,$/, '');
          if (!/^[A-Za-z0-9_\/~-]+$/.test(t2)) continue;
          const up = asciiUpper(t2);
          if (['SYSTEM-EXCEPTIONS', 'INTO', 'BEFORE', 'AFTER'].includes(up)) continue;
          result.exceptions.push({ kind: 'catch', className: up, dynamic: false, ...loc, blockPath });
        }
      }
    }
    if (word === 'CALL') {
      let m = /^CALL\s+FUNCTION\s+('(?:[^']|'')*'|\([^)]*\)|@?[A-Z0-9_\/~-]+)/i.exec(raw);
      if (m) {
        const tok = m[1];
        let rec;
        if (tok.startsWith("'")) rec = { kind: 'function-module', name: tok.slice(1, -1).replace(/''/g, "'").toUpperCase(), dynamic: false };
        else if (tok.startsWith('(')) rec = { kind: 'function-module', name: null, dynamic: true, target: clip(tok, 80) };
        else rec = { kind: 'function-module', name: null, dynamic: true, target: asciiUpper(tok.replace(/^@/, '')) };
        pushDependency({ ...rec, ...loc, blockPath });
      }
      m = /^CALL\s+METHOD\s+(\S+)/i.exec(raw);
      if (m) {
        const tok = m[1].replace(/\($/, '');
        if (tok.startsWith('(')) pushDependency({ kind: 'method', name: null, className: null, methodName: null, dynamic: true, target: clip(tok, 80), ...loc, blockPath });
        else { const parts = methodParts(tok); pushDependency({ kind: 'method', ...parts, dynamic: false, ...loc, blockPath }); }
      }
      m = /^CALL\s+TRANSACTION\s+('(?:[^']|'')*'|[A-Z0-9_\/~-]+)/i.exec(raw);
      if (m) {
        const tok = m[1];
        if (tok.startsWith("'")) pushDependency({ kind: 'transaction', name: tok.slice(1, -1).replace(/''/g, "'").toUpperCase(), dynamic: false, ...loc, blockPath });
        else pushDependency({ kind: 'transaction', name: null, dynamic: true, target: asciiUpper(tok), ...loc, blockPath });
      }
      m = /^CALL\s+CUSTOMER-FUNCTION\s+('(?:[^']|'')*'|[A-Z0-9_\/~-]+)/i.exec(raw);
      if (m) {
        const tok = m[1];
        result.enhancements.push({ kind: 'customer-function', name: tok.startsWith("'") ? tok.slice(1, -1) : asciiUpper(tok), ...loc });
      }
    }
    if (word === 'CREATE') {
      const m = /^CREATE\s+OBJECT\s+(\([^)]*\)|[A-Z0-9_\/~-]+)(?:\s+TYPE\s+([A-Z0-9_\/~-]+))?/i.exec(raw);
      if (m) {
        const typeName = m[2] ? asciiUpper(m[2]) : null;
        pushDependency({ kind: 'class', name: typeName, dynamic: !typeName, target: asciiUpper(m[1]), ...loc, blockPath });
      }
    }
    if (word === 'PERFORM') {
      const m = /^PERFORM\s+(\([^)]*\)|[A-Z0-9_\/~-]+)/i.exec(raw);
      if (m) {
        const tok = m[1];
        const pm = /\bIN\s+PROGRAM\s+([A-Z0-9_\/~-]+)/i.exec(raw);
        if (tok.startsWith('(')) pushDependency({ kind: 'form', name: null, dynamic: true, target: clip(tok, 80), ...loc, blockPath });
        else pushDependency({ kind: 'form', name: asciiUpper(tok), dynamic: false, program: pm ? asciiUpper(pm[1]) : null, ...loc, blockPath });
      }
    }
    if (word === 'SUBMIT') {
      const m = /^SUBMIT\s+(\([^)]*\)|[A-Z0-9_\/~-]+)/i.exec(raw);
      if (m) {
        const tok = m[1];
        if (tok.startsWith('(')) pushDependency({ kind: 'program', name: null, dynamic: true, target: clip(tok, 80), ...loc, blockPath });
        else pushDependency({ kind: 'program', name: asciiUpper(tok), dynamic: false, ...loc, blockPath });
      }
    }
    if (word === 'LEAVE') {
      const m = /^LEAVE\s+TO\s+TRANSACTION\s+('(?:[^']|'')*'|[A-Z0-9_\/~-]+)/i.exec(raw);
      if (m) {
        const tok = m[1];
        if (tok.startsWith("'")) pushDependency({ kind: 'transaction', name: tok.slice(1, -1).replace(/''/g, "'").toUpperCase(), dynamic: false, ...loc, blockPath });
        else pushDependency({ kind: 'transaction', name: null, dynamic: true, target: asciiUpper(tok), ...loc, blockPath });
      }
    }
    if (word === 'INCLUDE') {
      const m = /^INCLUDE\s+([A-Z0-9_\/~-]+)/i.exec(raw);
      if (m && !['TYPE', 'STRUCTURE'].includes(asciiUpper(m[1]))) pushDependency({ kind: 'include', name: asciiUpper(m[1]), dynamic: false, ...loc, blockPath });
    }
    if (word !== 'CALL') {
      let fm;
      const fre = /\b([A-Za-z0-9_\/~]+(?:=>|->)[A-Za-z0-9_\/~]+)\s*\(/g;
      while ((fm = fre.exec(raw)) !== null) {
        const parts = methodParts(fm[1]);
        pushDependency({ kind: 'method', ...parts, dynamic: false, ...loc, blockPath });
      }
      const nre = /\bNEW\s+([A-Za-z0-9_\/~]+)\s*\(/g;
      while ((fm = nre.exec(raw)) !== null) {
        if (fm[1] === '#') continue;
        pushDependency({ kind: 'class', name: asciiUpper(fm[1]), dynamic: false, ...loc, blockPath });
      }
    }
    if (word === 'ENHANCEMENT' || word === 'ENHANCEMENT-POINT' || word === 'ENHANCEMENT-SECTION') {
      let kind = 'enhancement';
      if (/^ENHANCEMENT-SECTION\b/.test(u)) kind = 'enhancement-section';
      else if (/^ENHANCEMENT-POINT\b/.test(u)) kind = 'enhancement-point';
      const m = /^ENHANCEMENT(?:-POINT|-SECTION)?\s+([A-Z0-9_\/~-]+)/.exec(u);
      result.enhancements.push({ kind, name: m ? m[1] : null, ...loc });
    }
    if (word === 'WRITE') {
      for (const part of expandChained(s)) {
        if (firstWord(part.upper) !== 'WRITE') continue;
        let rest = part.text.replace(/^WRITE\s*/i, '').replace(/^\//, '').trim();
        if (!rest) continue;
        result.outputs.push({ ...loc, text: clip(collapse(rest), 120), blockPath });
      }
    }
    const literals = extractLiterals(raw);
    for (const lit of literals) {
      if (/https?:\/\//i.test(lit.value)) {
        const safe = sanitizeUrl(lit.value);
        result.hardcoding.push({ kind: 'hardcoded-url', ...loc, value: safe.value, queryOmitted: safe.queryOmitted });
      }
    }
    if (/\b(?:SY-MANDT|MANDT)\b/i.test(raw)) {
      const vals = [];
      const re2 = /'\s*(\d{3})\s*'/g;
      let mm2;
      while ((mm2 = re2.exec(raw)) !== null) if (!vals.includes(mm2[1])) vals.push(mm2[1]);
      if (vals.length) result.hardcoding.push({ kind: 'hardcoded-client', ...loc, values: vals });
    }
    const secretRe = /\b([A-Z0-9_\/~]*(?:PASSWORD|PASSWD|PWD|SECRET|TOKEN|API_KEY|APIKEY|CREDENTIAL)[A-Z0-9_\/~]*)\s*=\s*('(?:[^']|'')*'|\|[^|]*\||\d+)/i;
    const secret = secretRe.exec(raw);
    if (secret) result.hardcoding.push({ kind: 'secret-like', ...loc, identifier: asciiUpper(secret[1]) });
    else if (literals.some((l) => /(?:password|passwd|pwd)\s*=/i.test(l.value))) result.hardcoding.push({ kind: 'secret-like', ...loc, identifier: null });
    else if (word === 'PARAMETERS' && /\bDEFAULT\s+/i.test(raw)) {
      const pm = /^PARAMETERS\s+([A-Z0-9_\/~]*(?:PASSWORD|PASSWD|PWD|SECRET|TOKEN|API_KEY|APIKEY|CREDENTIAL)[A-Z0-9_\/~]*)/i.exec(raw);
      if (pm) result.hardcoding.push({ kind: 'secret-like', ...loc, identifier: asciiUpper(pm[1]) });
    }
  }
  return { ...result, warnings };
}

function uniqueSorted(values) { return [...new Set(values)].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)); }

export function analyzeAbapSpec(snapshot, { t, sha256 = '' } = {}) {
  if (typeof t !== 'function') throw new Error('abap-to-spec 需要注入语言翻译函数 t');
  if (!isObj(snapshot)) fail('INVALID_SNAPSHOT', '快照顶层必须是 JSON 对象');
  if (snapshot.schemaVersion !== ABAP_DOC_SNAPSHOT_VERSION) fail('UNSUPPORTED_SNAPSHOT_VERSION', '仅支持 schemaVersion: 1 的 ABAP 源码快照');
  checkKeys(snapshot, ['schemaVersion', 'meta', 'program'], '顶层');
  const meta = normalizeMeta(snapshot.meta);
  if (!isObj(snapshot.program)) fail('INVALID_PROGRAM', 'program 必须是对象');
  const rawProgram = snapshot.program;
  checkKeys(rawProgram, ['name', 'title', 'description', 'source', 'includes'], 'program');
  if (!Object.prototype.hasOwnProperty.call(rawProgram, 'name')) fail('INVALID_PROGRAM', 'program.name 必填（1–80 位字母、数字、下划线或斜杠）');
  const programName = safeProgramName(rawProgram.name, 'program.name', 'INVALID_PROGRAM');
  const title = optionalNonEmpty(rawProgram.title, 'program.title', 'INVALID_PROGRAM', 200);
  const description = optionalNonEmpty(rawProgram.description, 'program.description', 'INVALID_PROGRAM', 1000);
  if (typeof rawProgram.source !== 'string') fail('INVALID_PROGRAM', 'program.source 必填，且必须是字符串');
  if (!rawProgram.source.trim()) fail('EMPTY_SOURCE', 'program.source 不能为空；空源码无法生成规格观察');
  const rawIncludes = rawProgram.includes;
  if (rawIncludes !== undefined && rawIncludes !== null && !Array.isArray(rawIncludes)) fail('INVALID_SNAPSHOT', 'program.includes 必须是数组');
  const includes = [];
  if (Array.isArray(rawIncludes) && rawIncludes.length > MAX_INCLUDES) fail('TOO_MANY_INCLUDES', 'program.includes 最多 ' + MAX_INCLUDES + ' 个');
  const seenNames = new Map();
  seenNames.set(asciiUpper(programName), 'program.name');
  for (const [idx, rawInc] of (rawIncludes || []).entries()) {
    const where = 'program.includes[' + idx + ']';
    if (!isObj(rawInc)) fail('INVALID_INCLUDE', where + ' 必须是对象');
    checkKeys(rawInc, ['name', 'source'], where);
    const incName = safeProgramName(rawInc.name, where + '.name', 'INVALID_INCLUDE');
    if (typeof rawInc.source !== 'string') fail('INVALID_INCLUDE', where + '.source 必填，且必须是字符串');
    if (!rawInc.source.trim()) fail('EMPTY_SOURCE', where + '.source（' + incName + '）不能为空');
    const key = asciiUpper(incName);
    if (seenNames.has(key)) fail('DUPLICATE_INCLUDE', 'include 名重复（不区分大小写）: ' + incName + '，与 ' + seenNames.get(key) + ' 冲突');
    seenNames.set(key, where + '.name');
    includes.push({ name: incName, source: rawInc.source });
  }
  const units = [{ name: programName, source: rawProgram.source, role: 'main' }, ...includes.map((inc) => ({ name: inc.name, source: inc.source, role: 'include' }))];
  let totalBytes = 0;
  for (const unit of units) totalBytes += Buffer.byteLength(unit.source, 'utf8');
  if (totalBytes > MAX_TOTAL_SOURCE_BYTES) fail('SOURCE_TOO_LARGE', '源码总大小 ' + totalBytes + ' 字节超过上限 ' + MAX_TOTAL_SOURCE_BYTES + ' 字节（主程序与全部 include 合计）');
  const extracted = units.map((unit, idx) => ({ unit, isMain: idx === 0, ...extractUnit(unit, idx === 0) }));
  const warnings = [];
  const addWarning = (code, vars = {}, extra = {}) => warnings.push({ code, message: t(K_WARNINGS + '.' + code, vars), ...extra });

  const selectionScreen = [];
  const fields = [];
  const tableAccesses = [];
  const selects = [];
  const authorityChecks = [];
  const messages = [];
  const sySubrcChecks = [];
  const exceptions = [];
  const dependencies = [];
  const enhancements = [];
  const hardcoding = [];
  const outputs = [];
  const dynamicTargets = [];
  const frames = [];
  let fieldsTotal = 0;
  for (const ex of extracted) {
    selectionScreen.push(...ex.selectionScreen);
    fields.push(...ex.fields);
    fieldsTotal += ex.fieldsTotal;
    tableAccesses.push(...ex.tableAccesses);
    selects.push(...ex.selects);
    authorityChecks.push(...ex.authorityChecks);
    messages.push(...ex.messages);
    sySubrcChecks.push(...ex.sySubrcChecks);
    exceptions.push(...ex.exceptions);
    dependencies.push(...ex.dependencies);
    enhancements.push(...ex.enhancements);
    hardcoding.push(...ex.hardcoding);
    outputs.push(...ex.outputs);
    dynamicTargets.push(...ex.dynamicTargets);
    const copiedFrames = ex.frames.map((f) => ({ ...f, _file: ex.unit.name, parent: null }));
    const frameCopy = new Map(ex.frames.map((f, i) => [f, copiedFrames[i]]));
    for (let fi = 0; fi < ex.frames.length; fi++) copiedFrames[fi].parent = ex.frames[fi].parent ? frameCopy.get(ex.frames[fi].parent) : null;
    frames.push(...copiedFrames);
    for (const w of ex.warnings) addWarning(w.code, { file: w.file, line: w.line }, { file: w.file, line: w.line });
  }
  const files = extracted.map((ex) => ({
    name: ex.unit.name, role: ex.isMain ? 'main' : 'include', lines: ex.lineCount, statements: ex.statementCount,
    bytes: Buffer.byteLength(ex.unit.source, 'utf8'),
  }));
  const fileRank = new Map(files.map((f, i) => [f.name, i]));
  const byLoc = (a, b) => (fileRank.get(a.file) - fileRank.get(b.file)) || (a.line - b.line) || ((a.endLine || a.line) - (b.endLine || b.line));

  selectionScreen.sort(byLoc);
  fields.sort(byLoc);
  selects.sort(byLoc);
  selects.forEach((rec, i) => { rec.id = 'SEL-' + pad3(i + 1); });
  authorityChecks.sort(byLoc);
  messages.sort(byLoc);
  sySubrcChecks.sort(byLoc);
  exceptions.sort(byLoc);
  dependencies.sort(byLoc);
  enhancements.sort(byLoc);
  hardcoding.sort(byLoc);
  outputs.sort(byLoc);
  dynamicTargets.sort(byLoc);
  tableAccesses.sort(byLoc);
  fields.forEach((f) => { delete f.fileRank; });

  const mainEx = extracted[0];
  const header = { ...mainEx.header, lines: { ...mainEx.header.lines } };
  let programDecl = null;
  for (const ex of extracted) { if (ex.programDecl) { programDecl = { ...ex.programDecl, file: ex.unit.name }; break; } }
  let programType = programDecl ? programDecl.type : (header.declaredType || 'unknown');
  if (programType === 'include') programType = 'unknown';
  const declaredName = programDecl ? programDecl.name : (header.declaredName || null);
  const declaredRef = programDecl
    ? { file: programDecl.file, line: programDecl.line }
    : (header.declaredName && header.lines.declared ? { file: programName, line: header.lines.declared } : null);
  if (declaredName && asciiUpper(declaredName) !== asciiUpper(programName)) {
    addWarning('PROGRAM_NAME_MISMATCH', { declared: declaredName, snapshot: programName }, declaredRef || {});
  }
  if (!header.blockFound) addWarning('HEADER_NOT_FOUND', {});

  // Steps (global order, stable IDs).
  frames.sort((a, b) => (fileRank.get(a._file) - fileRank.get(b._file)) || (a.startLine - b.startLine) || (a.depth - b.depth) || (a.seq - b.seq));
  frames.forEach((f, i) => { f.id = 'STEP-' + pad3(i + 1); });
  for (const f of frames) f.parentId = f.parent ? f.parent.id : null;
  const stepsTotal = frames.length;
  const steps = frames.slice(0, MAX_STEPS).map((f) => ({
    id: f.id, kind: f.kind, name: f.name === undefined ? null : f.name, file: f._file,
    startLine: f.startLine, endLine: f.endLine, parentId: f.parentId, depth: f.depth,
    unclosed: Boolean(f.unclosed), excerpt: clip(collapse(f.excerpt || ''), 160),
  }));
  if (stepsTotal > MAX_STEPS) addWarning('BLOCKS_TRUNCATED', { total: stepsTotal, shown: MAX_STEPS });
  if (fieldsTotal > MAX_FIELDS) addWarning('FIELDS_TRUNCATED', { total: fieldsTotal, shown: MAX_FIELDS });

  // Table aggregation.
  const tableMap = new Map();
  for (const acc of tableAccesses) {
    let entry = tableMap.get(acc.target);
    if (!entry) { entry = { object: acc.target, reads: 0, writes: 0, accesses: [] }; tableMap.set(acc.target, entry); }
    if (acc.access === 'read') entry.reads += 1; else entry.writes += 1;
    entry.accesses.push({ op: acc.op, access: acc.access, file: acc.file, line: acc.line, inLoop: acc.inLoop });
  }
  const tables = [...tableMap.values()].map((entry) => ({
    object: entry.object, reads: entry.reads, writes: entry.writes,
    accesses: entry.accesses.sort(byLoc),
  })).sort((a, b) => (a.object < b.object ? -1 : a.object > b.object ? 1 : 0));
  const loopDbAccess = tableAccesses.filter((a) => a.inLoop).map((a) => ({ op: a.op, access: a.access, target: a.target, file: a.file, line: a.line, blockPath: a.blockPath }));

  // Line reference index.
  const lineRefs = [];
  const pushRef = (file, line, endLine, category, ref) => lineRefs.push({ file, line, endLine: endLine || line, category, ref });
  for (const key of Object.keys(header.lines || {})) pushRef(programName, header.lines[key], header.lines[key], 'program-header', key);
  if (programDecl) pushRef(programDecl.file, programDecl.line, programDecl.line, 'program-header', 'declaration');
  for (const x of selectionScreen) pushRef(x.file, x.line, x.endLine, 'selection-screen', x.name);
  for (const x of fields) pushRef(x.file, x.line, x.endLine, 'field', x.name);
  for (const x of tableAccesses) pushRef(x.file, x.line, x.endLine, 'table-access', x.target);
  for (const x of selects) pushRef(x.file, x.line, x.endLine, 'select', x.id);
  for (const x of steps) pushRef(x.file, x.startLine, x.endLine, 'step', x.id);
  for (const x of authorityChecks) pushRef(x.file, x.line, x.endLine, 'authority-check', x.object || 'dynamic');
  for (const x of messages) pushRef(x.file, x.line, x.endLine, 'message', x.type);
  for (const x of sySubrcChecks) pushRef(x.file, x.line, x.endLine, 'sy-subrc', x.keyword || 'sy-subrc');
  for (const x of exceptions) pushRef(x.file, x.line, x.endLine, 'exception', 'raise');
  for (const x of dependencies) pushRef(x.file, x.line, x.endLine, 'dependency', x.name || x.target || x.kind);
  for (const x of enhancements) pushRef(x.file, x.line, x.endLine, 'enhancement', x.name || x.kind);
  for (const x of hardcoding) pushRef(x.file, x.line, x.endLine, 'hardcoding', x.kind);
  for (const x of outputs) pushRef(x.file, x.line, x.endLine, 'output', x.text);
  lineRefs.sort((a, b) => (fileRank.get(a.file) - fileRank.get(b.file)) || (a.line - b.line));

  // Gaps.
  const gaps = [];
  const addGap = (code, status, vars = {}, refs = []) => gaps.push({ id: 'GAP-' + pad3(gaps.length + 1), code, status, message: t(K_GAPS + '.' + code, vars), lineRefs: refs.map((r) => ({ file: r.file, line: r.line, endLine: r.endLine || r.line })) });
  addGap('STATIC_SCOPE', 'unverified', {});
  addGap('SAP_NOT_CONNECTED', 'unavailable', {});
  if (includes.length === 0) addGap('INCLUDES_NOT_PROVIDED', 'unavailable', {});
  else addGap('INCLUDES_PARTIAL', 'unverified', { includes: includes.length });
  if (tables.length > 0) addGap('DDIC_UNVERIFIED', 'unverified', { tables: tables.length });
  if (dynamicTargets.length > 0) addGap('DYNAMIC_TARGETS', 'unverified', { count: dynamicTargets.length }, dynamicTargets);
  if (authorityChecks.length === 0) addGap('NO_AUTHORITY_CHECK_OBSERVED', 'unverified', {});
  if (messages.length === 0 && sySubrcChecks.length === 0 && exceptions.length === 0) addGap('NO_ERROR_HANDLING_OBSERVED', 'unverified', {});
  if (tableAccesses.length === 0) addGap('NO_DB_ACCESS_OBSERVED', 'unverified', {});
  const modifyHits = tableAccesses.filter((a) => a.op === 'MODIFY');
  if (modifyHits.length > 0) addGap('MODIFY_TARGET_AMBIGUOUS', 'unverified', { count: modifyHits.length }, modifyHits);
  if (selectionScreen.length > 0) addGap('SELECTION_TEXTS_NOT_PROVIDED', 'unverified', { count: selectionScreen.length });
  const messageTextMissing = messages.filter((m) => m.text === null);
  if (messageTextMissing.length > 0) addGap('MESSAGE_TEXT_NOT_PROVIDED', 'unverified', { count: messageTextMissing.length }, messageTextMissing);
  const metaMissing = [];
  if (!header.author) metaMissing.push(t('abapDocs.spec.headerRows.author'));
  if (!header.created) metaMissing.push(t('abapDocs.spec.headerRows.created'));
  if (!header.description) metaMissing.push(t('abapDocs.spec.headerRows.headerDescription'));
  if (header.blockFound && metaMissing.length > 0) addGap('HEADER_METADATA_PARTIAL', 'unverified', { missing: metaMissing.join('、') }, header.reportLine ? [{ file: programName, line: header.reportLine }] : []);
  if (hardcoding.length > 0) addGap('HARDCODING_HEURISTIC', 'unverified', { count: hardcoding.length }, hardcoding);
  const noWhere = selects.filter((s) => !s.hasWhere);
  if (noWhere.length > 0) addGap('SELECT_WITHOUT_WHERE', 'unverified', { count: noWhere.length }, noWhere);
  const assumptions = [
    t('abapDocs.spec.assumptions.staticScope'),
    t('abapDocs.spec.assumptions.heuristic'),
    t('abapDocs.spec.assumptions.lineNumbers'),
    t('abapDocs.spec.assumptions.noSap'),
    t('abapDocs.spec.assumptions.absence'),
    t('abapDocs.spec.assumptions.hardcoding'),
  ];

  const byKind = (arr, key) => { const out = {}; for (const x of arr) { const k = x[key] === null || x[key] === undefined ? 'unknown' : x[key]; out[k] = (out[k] || 0) + 1; } return out; };
  const messagesByType = {}; for (const k of MESSAGE_TYPES) messagesByType[k] = 0; for (const m of messages) messagesByType[m.type] = (messagesByType[m.type] || 0) + 1;
  const readObjects = uniqueSorted(tableAccesses.filter((a) => a.access === 'read').map((a) => a.target));
  const writeObjects = uniqueSorted(tableAccesses.filter((a) => a.access === 'write').map((a) => a.target));
  const depCount = (kind) => dependencies.filter((d) => d.kind === kind).length;
  const depNames = (kind) => uniqueSorted(dependencies.filter((d) => d.kind === kind && d.name).map((d) => d.name));
  const warningCodes = uniqueSorted(warnings.map((w) => w.code));
  const totalLines = files.reduce((n, f) => n + f.lines, 0);
  const resultSummary = {
    files: { main: 1, includes: includes.length, total: files.length, sourceLines: totalLines, sourceBytes: totalBytes },
    header: {
      programType,
      declaredName: declaredName || null,
      snapshotName: programName,
      snapshotTitleProvided: Boolean(title), snapshotDescriptionProvided: Boolean(description),
      headerBlockFound: header.blockFound,
      headerDescriptionFound: Boolean(header.description), authorFound: Boolean(header.author), createdFound: Boolean(header.created),
      changedByFound: Boolean(header.changedBy), changedOnFound: Boolean(header.changedOn),
    },
    selectionScreen: { parameters: selectionScreen.filter((x) => x.kind === 'parameter').length, selectOptions: selectionScreen.filter((x) => x.kind === 'select-option').length, total: selectionScreen.length },
    fields: { total: fieldsTotal, shown: fields.length, byKind: byKind(fields, 'kind') },
    database: {
      tableObjects: tables.length, tablesRead: readObjects.length, tablesWritten: writeObjects.length,
      tableAccesses: tableAccesses.length, selectStatements: selects.length, joinClauses: tableAccesses.filter((a) => a.op === 'JOIN').length,
      updateStatements: tableAccesses.filter((a) => a.op === 'UPDATE').length, insertStatements: tableAccesses.filter((a) => a.op === 'INSERT').length,
      modifyStatements: tableAccesses.filter((a) => a.op === 'MODIFY').length, deleteStatements: tableAccesses.filter((a) => a.op === 'DELETE').length,
      loopDbAccess: loopDbAccess.length, selectsInLoop: selects.filter((s) => s.inLoop).length,
      selectsWithoutWhere: selects.filter((s) => !s.hasWhere).length, selectStar: selects.filter((s) => s.star).length,
      forAllEntries: selects.filter((s) => s.forAllEntries).length, upToRows: selects.filter((s) => s.upToRows !== null).length,
      dynamicTargets: dynamicTargets.length,
    },
    steps: { total: stepsTotal, shown: steps.length, byKind: byKind(frames, 'kind'), unclosed: frames.filter((f) => f.unclosed).length },
    authorityChecks: { total: authorityChecks.length, distinctObjects: uniqueSorted(authorityChecks.map((a) => a.object || 'DYNAMIC')).length },
    errorHandling: { messages: messages.length, messagesByType, sySubrcChecks: sySubrcChecks.length, exceptionsRaised: exceptions.filter((e) => e.kind === 'raise').length, exceptionsCaught: exceptions.filter((e) => e.kind === 'catch').length },
    dependencies: {
      total: dependencies.length, distinct: uniqueSorted(dependencies.map((d) => d.kind + ':' + (d.name || d.target || '?'))).length,
      functionModules: depCount('function-module'), distinctFunctionModules: depNames('function-module').length,
      classes: depCount('class'), methods: depCount('method'), forms: depCount('form'), programs: depCount('program'), transactions: depCount('transaction'), includes: depCount('include'),
      dynamic: dependencies.filter((d) => d.dynamic).length,
    },
    enhancements: { total: enhancements.length, byKind: byKind(enhancements, 'kind') },
    outputs: { total: outputs.length },
    hardcoding: { total: hardcoding.length, byKind: byKind(hardcoding, 'kind') },
    gaps: { total: gaps.length, unverified: gaps.filter((g) => g.status === 'unverified').length, unavailable: gaps.filter((g) => g.status === 'unavailable').length },
    warnings: { total: warnings.length, codes: warningCodes },
  };
  const tone = 'amber';
  const verdict = t('abapDocs.spec.verdict', { gaps: gaps.length });
  return {
    meta: { ...meta, sha256 }, program: { name: programName, title, description }, programType, header, programDecl, files,
    selectionScreen, fields, tables, tableAccesses, selects, loopDbAccess, steps, stepsTotal,
    authorityChecks, messages, sySubrcChecks, exceptions, dependencies, enhancements, hardcoding, outputs, dynamicTargets,
    gaps, assumptions, warnings, lineRefs, resultSummary, tone, verdict,
  };
}

function blockLabel(blockPath, t) {
  if (!blockPath || !blockPath.length) return t('abapDocs.common.emptyValue');
  return blockPath.map((f) => t(K_BLOCK_KINDS + '.' + f.kind) + (f.name ? ' ' + f.name : '')).join(' › ');
}

function typeTextOf(item) {
  if (!item) return null;
  const parts = [];
  if (item.typeRef) parts.push((item.typeKind && item.typeKind !== 'FOR' ? item.typeKind + ' ' : item.typeKind === 'FOR' ? 'FOR ' : '') + item.typeRef);
  if (item.forField) parts.push('FOR ' + item.forField);
  return parts.length ? parts.join(' / ') : null;
}

export function buildAbapSpecReport(analysis, { t, sha256 = '', generatedAt = '', language = 'zh-CN', reportId } = {}) {
  if (typeof t !== 'function') throw new Error('abap-to-spec 需要注入语言翻译函数 t');
  const a = analysis;
  const id = reportId || a.meta.id;
  if (!SAFE_REPORT_ID.test(id)) fail('INVALID_ID', '报告 id 需为 2–64 位字母、数字、点、下划线或连字符，并以字母或数字开头');
  const dash = t('abapDocs.common.emptyValue');
  const notProvided = t('abapDocs.common.notProvided');
  const yes = t('abapDocs.common.yes');
  const no = t('abapDocs.common.no');
  const rs = a.resultSummary;
  const snapRef = t('abapDocs.spec.origins.snapshot');
  const refText = (ref) => (ref && ref.file ? t('abapDocs.spec.origins.sourceRef', { file: ref.file, line: ref.line }) : dash);
  const title = t('abapDocs.spec.reportTitle', { program: a.program.name });
  const subtitle = t('abapDocs.spec.subtitle', { program: a.program.name });
  const summary = t('abapDocs.spec.summary', {
    files: rs.files.total, includes: rs.files.includes, lines: rs.files.sourceLines, selectFields: rs.selectionScreen.total,
    fieldTotal: rs.fields.total, tables: rs.database.tableObjects, selects: rs.database.selectStatements,
    loopDbAccess: rs.database.loopDbAccess, authorityChecks: rs.authorityChecks.total, steps: rs.steps.total, gaps: rs.gaps.total, warnings: rs.warnings.total,
  });
  const kpis = [
    { label: t('abapDocs.spec.kpis.files.label'), value: String(rs.files.total), note: t('abapDocs.spec.kpis.files.note', { includes: rs.files.includes, lines: rs.files.sourceLines }) },
    { label: t('abapDocs.spec.kpis.tables.label'), value: String(rs.database.tableObjects), note: t('abapDocs.spec.kpis.tables.note', { reads: rs.database.tablesRead, writes: rs.database.tablesWritten }) },
    { label: t('abapDocs.spec.kpis.selects.label'), value: String(rs.database.selectStatements), note: t('abapDocs.spec.kpis.selects.note', { loopDb: rs.database.loopDbAccess, fae: rs.database.forAllEntries }) },
    { label: t('abapDocs.spec.kpis.authority.label'), value: String(rs.authorityChecks.total), note: t('abapDocs.spec.kpis.authority.note', { objects: rs.authorityChecks.distinctObjects }) },
    { label: t('abapDocs.spec.kpis.steps.label'), value: String(rs.steps.total), note: t('abapDocs.spec.kpis.steps.note', { shown: rs.steps.shown, unclosed: rs.steps.unclosed }) },
    { label: t('abapDocs.spec.kpis.gaps.label'), value: String(rs.gaps.total), note: t('abapDocs.spec.kpis.gaps.note', { unverified: rs.gaps.unverified, unavailable: rs.gaps.unavailable, warnings: rs.warnings.total }) },
  ];
  const locCell = (file, line) => ({ text: file + ':' + line, mono: true });

  const h = a.header;
  const headerRows = [
    [t('abapDocs.spec.headerRows.programName'), { text: a.program.name, mono: true }, snapRef],
    [t('abapDocs.spec.headerRows.programType'), t(K_PROGRAM_TYPES + '.' + a.programType), a.programDecl ? refText(a.programDecl) : (h.declaredName && h.lines.declared ? refText({ file: a.program.name, line: h.lines.declared }) : dash)],
    [t('abapDocs.spec.headerRows.declaredName'), a.programDecl ? { text: a.programDecl.name, mono: true } : (h.declaredName ? { text: h.declaredName, mono: true } : notProvided), a.programDecl ? refText(a.programDecl) : (h.declaredName && h.lines.declared ? refText({ file: a.program.name, line: h.lines.declared }) : dash)],
    [t('abapDocs.spec.headerRows.snapshotTitle'), a.program.title || notProvided, snapRef],
    [t('abapDocs.spec.headerRows.snapshotDescription'), a.program.description || notProvided, snapRef],
    [t('abapDocs.spec.headerRows.headerDescription'), h.description || notProvided, refText(h.description && h.lines.description ? { file: a.program.name, line: h.lines.description } : null)],
    [t('abapDocs.spec.headerRows.author'), h.author || notProvided, refText(h.author && h.lines.author ? { file: a.program.name, line: h.lines.author } : null)],
    [t('abapDocs.spec.headerRows.created'), h.created || notProvided, refText(h.created && h.lines.created ? { file: a.program.name, line: h.lines.created } : null)],
    [t('abapDocs.spec.headerRows.changedBy'), h.changedBy || notProvided, refText(h.changedBy && h.lines.changedBy ? { file: a.program.name, line: h.lines.changedBy } : null)],
    [t('abapDocs.spec.headerRows.changedOn'), h.changedOn || notProvided, refText(h.changedOn && h.lines.changedOn ? { file: a.program.name, line: h.lines.changedOn } : null)],
  ];
  const selectionRows = a.selectionScreen.map((x) => {
    const mods = [];
    if (x.noDisplay) mods.push('NO-DISPLAY');
    if (x.checkbox) mods.push('AS CHECKBOX');
    if (x.radioButton) mods.push('RADIOBUTTON');
    if (x.lowerCase) mods.push('LOWER CASE');
    if (x.noIntervals) mods.push('NO INTERVALS');
    if (x.noExtensions) mods.push('NO EXTENSIONS');
    const tx = typeTextOf(x);
    return [
      t(K_SELECTION_KINDS + '.' + x.kind), { text: x.name, mono: true, nowrap: true }, tx || notProvided,
      x.defaultValue !== null ? { text: x.defaultValue, mono: true } : dash, x.obligatory ? yes : no, mods.length ? mods.join(' · ') : dash, locCell(x.file, x.line),
    ];
  });
  const fieldRows = a.fields.map((x) => [
    { text: x.name, mono: true, nowrap: true }, t(K_FIELD_KINDS + '.' + x.kind),
    typeTextOf(x) || dash, locCell(x.file, x.line),
    x.structure ? t('abapDocs.spec.fieldNotes.structure') : (x.inline ? t('abapDocs.spec.fieldNotes.inline') : dash),
  ]);
  const tableRows = a.tables.map((x) => [
    { text: x.object, mono: true, nowrap: true }, String(x.reads), String(x.writes),
    x.accesses.map((acc) => acc.file + ':' + acc.line + ' ' + acc.op + (acc.inLoop ? ' [' + t('abapDocs.spec.loopMark') + ']' : '')).join('；'),
  ]);
  const selectRows = a.selects.map((x) => {
    const flags = [];
    if (x.star) flags.push('SELECT *');
    if (x.upToRows !== null) flags.push('UP TO ' + x.upToRows + ' ROWS');
    if (x.forAllEntries) flags.push('FOR ALL ENTRIES' + (x.forAllEntriesIn ? ' IN ' + x.forAllEntriesIn : ''));
    if (x.into) flags.push(x.into);
    if (x.inLoop) flags.push(t('abapDocs.spec.loopMark'));
    return [
      { text: x.id, mono: true, nowrap: true }, locCell(x.file, x.line),
      t(K_SELECT_FORMS + '.' + (x.single ? 'single' : 'standard')) + (x.distinct ? ' · DISTINCT' : ''),
      x.fields !== null ? { text: x.fields, mono: true } : notProvided,
      x.tables.length ? { text: x.tables.join(', '), mono: true } : dash,
      x.hasWhere ? (x.where || dash) : t('abapDocs.spec.selectNoWhere'),
      flags.length ? flags.join(' · ') : dash,
    ];
  });
  const loopRows = a.loopDbAccess.map((x) => [locCell(x.file, x.line), x.op, { text: x.target, mono: true }, blockLabel(x.blockPath, t)]);
  const stepRows = a.steps.map((x) => [
    { text: x.id, mono: true, nowrap: true }, t(K_BLOCK_KINDS + '.' + x.kind),
    x.name ? { text: x.name, mono: true, sub: x.excerpt } : x.excerpt,
    x.file + ':' + x.startLine + '–' + x.endLine + (x.unclosed ? ' (' + t('abapDocs.spec.unclosedMark') + ')' : ''),
    x.parentId ? { text: x.parentId, mono: true } : dash,
  ]);
  const authRows = a.authorityChecks.map((x) => [
    locCell(x.file, x.line), { text: x.object || notProvided, mono: true }, x.fields.length ? { text: x.fields.join(', '), mono: true } : dash, blockLabel(x.blockPath, t),
  ]);
  const messageRows = [];
  for (const m of a.messages) messageRows.push({ line: m.line, file: m.file, endLine: m.endLine, cat: 'message', row: [
    t('abapDocs.spec.messageCategories.message'), locCell(m.file, m.line),
    '[' + t(K_MESSAGE_TYPES + '.' + m.type) + '] ' + (m.text !== null ? m.text : ((m.messageClass ? m.messageClass + '-' : '') + (m.number || '') || t('abapDocs.spec.messageDynamic'))),
    blockLabel(m.blockPath, t),
  ] });
  for (const s of a.sySubrcChecks) messageRows.push({ line: s.line, file: s.file, endLine: s.endLine, cat: 'sy-subrc', row: [
    t('abapDocs.spec.messageCategories.sy-subrc'), locCell(s.file, s.line), s.statement, blockLabel(s.blockPath, t),
  ] });
  for (const e of a.exceptions) messageRows.push({ line: e.line, file: e.file, endLine: e.endLine, cat: e.kind, row: [
    t(K_MESSAGE_CATEGORIES + '.' + e.kind), locCell(e.file, e.line),
    (e.kind === 'raise' ? 'RAISE ' : 'CATCH ') + (e.className || t('abapDocs.spec.messageDynamic')), blockLabel(e.blockPath, t),
  ] });
  const fileRank = new Map(a.files.map((f, i) => [f.name, i]));
  const catOrder = { message: 0, 'sy-subrc': 1, raise: 2, catch: 3 };
  messageRows.sort((x, y) => (fileRank.get(x.file) - fileRank.get(y.file)) || (x.line - y.line) || (catOrder[x.cat] - catOrder[y.cat]));
  const dependencyRows = a.dependencies.map((x) => [
    t(K_DEPENDENCY_KINDS + '.' + x.kind),
    x.name ? { text: x.name, mono: true, sub: x.className ? t('abapDocs.spec.dependencyClassNote', { className: x.className }) : undefined } : (x.target ? { text: x.target, mono: true } : notProvided),
    x.dynamic ? yes : no, locCell(x.file, x.line), blockLabel(x.blockPath, t),
  ]);
  const enhancementRows = a.enhancements.map((x) => [t(K_ENHANCEMENT_KINDS + '.' + x.kind), x.name ? { text: x.name, mono: true } : notProvided, locCell(x.file, x.line)]);
  const hardcodingRows = a.hardcoding.map((x) => {
    let detail;
    if (x.kind === 'hardcoded-url') detail = t('abapDocs.spec.hardcodingDetails.hardcoded-url', { value: x.value + (x.queryOmitted ? t('abapDocs.spec.hardcodingDetails.queryOmitted') : '') });
    else if (x.kind === 'hardcoded-client') detail = t('abapDocs.spec.hardcodingDetails.hardcoded-client', { values: x.values.join(', ') });
    else detail = t('abapDocs.spec.hardcodingDetails.secret-like', { identifier: x.identifier || t('abapDocs.spec.hardcodingDetails.unknownIdentifier') });
    return [t(K_HARDCODING_KINDS + '.' + x.kind), detail, locCell(x.file, x.line)];
  });
  const outputRows = a.outputs.map((x) => [locCell(x.file, x.line), { text: x.text, mono: true }, blockLabel(x.blockPath, t)]);
  const gapItems = a.gaps.map((g) => ({
    title: g.code, badge: t(K_STATUS_LABELS + '.' + g.status), tone: g.status === 'unverified' ? 'amber' : 'gray', body: g.message,
    meta: g.lineRefs.length ? [{ label: t('abapDocs.spec.columns.location'), value: g.lineRefs.slice(0, 8).map((r) => r.file + ':' + r.line).join(', ') + (g.lineRefs.length > 8 ? ' …' : '') }] : undefined,
  }));
  const warningItems = a.warnings.map((w) => ({ title: w.code, badge: t('abapDocs.common.warning'), tone: 'amber', body: w.message }));

  const sections = [
    { id: 'programHeader', kind: 'table', title: t('abapDocs.spec.sections.programHeader.title'), description: t('abapDocs.spec.sections.programHeader.description'), emptyText: '', columns: [{ label: t('abapDocs.spec.columns.item') }, { label: t('abapDocs.spec.columns.value') }, { label: t('abapDocs.spec.columns.basis') }], rows: headerRows },
    { id: 'selectionScreen', kind: 'table', title: t('abapDocs.spec.sections.selectionScreen.title'), description: t('abapDocs.spec.sections.selectionScreen.description'), emptyText: t('abapDocs.spec.sections.selectionScreen.empty'), columns: [{ label: t('abapDocs.spec.columns.selectionKind') }, { label: t('abapDocs.spec.columns.name') }, { label: t('abapDocs.spec.columns.typeRef') }, { label: t('abapDocs.spec.columns.defaultValue') }, { label: t('abapDocs.spec.columns.obligatory') }, { label: t('abapDocs.spec.columns.modifiers') }, { label: t('abapDocs.spec.columns.location') }], rows: selectionRows },
    { id: 'fields', kind: 'table', title: t('abapDocs.spec.sections.fields.title'), description: t('abapDocs.spec.sections.fields.description'), emptyText: t('abapDocs.spec.sections.fields.empty'), columns: [{ label: t('abapDocs.spec.columns.fieldName') }, { label: t('abapDocs.spec.columns.fieldKind') }, { label: t('abapDocs.spec.columns.typeRef') }, { label: t('abapDocs.spec.columns.location') }, { label: t('abapDocs.spec.columns.note') }], rows: fieldRows },
    { id: 'tables', kind: 'table', title: t('abapDocs.spec.sections.tables.title'), description: t('abapDocs.spec.sections.tables.description'), emptyText: t('abapDocs.spec.sections.tables.empty'), columns: [{ label: t('abapDocs.spec.columns.object') }, { label: t('abapDocs.spec.columns.readCount') }, { label: t('abapDocs.spec.columns.writeCount') }, { label: t('abapDocs.spec.columns.accessDetail') }], rows: tableRows },
    { id: 'selects', kind: 'table', title: t('abapDocs.spec.sections.selects.title'), description: t('abapDocs.spec.sections.selects.description'), emptyText: t('abapDocs.spec.sections.selects.empty'), columns: [{ label: t('abapDocs.spec.columns.selectId') }, { label: t('abapDocs.spec.columns.location') }, { label: t('abapDocs.spec.columns.selectForm') }, { label: t('abapDocs.spec.columns.selectFields') }, { label: t('abapDocs.spec.columns.selectTables') }, { label: t('abapDocs.spec.columns.selectWhere') }, { label: t('abapDocs.spec.columns.flags') }], rows: selectRows },
    { id: 'loopDbAccess', kind: 'table', title: t('abapDocs.spec.sections.loopDbAccess.title'), description: t('abapDocs.spec.sections.loopDbAccess.description'), emptyText: t('abapDocs.spec.sections.loopDbAccess.empty'), columns: [{ label: t('abapDocs.spec.columns.location') }, { label: t('abapDocs.spec.columns.operation') }, { label: t('abapDocs.spec.columns.object') }, { label: t('abapDocs.spec.columns.enclosingLoop') }], rows: loopRows },
    { id: 'steps', kind: 'table', title: t('abapDocs.spec.sections.steps.title'), description: t('abapDocs.spec.sections.steps.description'), emptyText: t('abapDocs.spec.sections.steps.empty'), columns: [{ label: t('abapDocs.spec.columns.stepId') }, { label: t('abapDocs.spec.columns.blockKind') }, { label: t('abapDocs.spec.columns.stepName') }, { label: t('abapDocs.spec.columns.lineRange') }, { label: t('abapDocs.spec.columns.parentStep') }], rows: stepRows },
    { id: 'authorityChecks', kind: 'table', title: t('abapDocs.spec.sections.authorityChecks.title'), description: t('abapDocs.spec.sections.authorityChecks.description'), emptyText: t('abapDocs.spec.sections.authorityChecks.empty'), columns: [{ label: t('abapDocs.spec.columns.location') }, { label: t('abapDocs.spec.columns.authObject') }, { label: t('abapDocs.spec.columns.authFields') }, { label: t('abapDocs.spec.columns.enclosingBlock') }], rows: authRows },
    { id: 'messages', kind: 'table', title: t('abapDocs.spec.sections.messages.title'), description: t('abapDocs.spec.sections.messages.description'), emptyText: t('abapDocs.spec.sections.messages.empty'), columns: [{ label: t('abapDocs.spec.columns.messageCategory') }, { label: t('abapDocs.spec.columns.location') }, { label: t('abapDocs.spec.columns.messageContent') }, { label: t('abapDocs.spec.columns.enclosingBlock') }], rows: messageRows.map((r) => r.row) },
    { id: 'dependencies', kind: 'table', title: t('abapDocs.spec.sections.dependencies.title'), description: t('abapDocs.spec.sections.dependencies.description'), emptyText: t('abapDocs.spec.sections.dependencies.empty'), columns: [{ label: t('abapDocs.spec.columns.dependencyKind') }, { label: t('abapDocs.spec.columns.dependencyTarget') }, { label: t('abapDocs.spec.columns.dynamic') }, { label: t('abapDocs.spec.columns.location') }, { label: t('abapDocs.spec.columns.enclosingBlock') }], rows: dependencyRows },
    { id: 'enhancements', kind: 'table', title: t('abapDocs.spec.sections.enhancements.title'), description: t('abapDocs.spec.sections.enhancements.description'), emptyText: t('abapDocs.spec.sections.enhancements.empty'), columns: [{ label: t('abapDocs.spec.columns.enhancementKind') }, { label: t('abapDocs.spec.columns.name') }, { label: t('abapDocs.spec.columns.location') }], rows: enhancementRows },
    { id: 'outputs', kind: 'table', title: t('abapDocs.spec.sections.outputs.title'), description: t('abapDocs.spec.sections.outputs.description'), emptyText: t('abapDocs.spec.sections.outputs.empty'), columns: [{ label: t('abapDocs.spec.columns.location') }, { label: t('abapDocs.spec.columns.outputText') }, { label: t('abapDocs.spec.columns.enclosingBlock') }], rows: outputRows },
    { id: 'hardcoding', kind: 'table', title: t('abapDocs.spec.sections.hardcoding.title'), description: t('abapDocs.spec.sections.hardcoding.description'), emptyText: t('abapDocs.spec.sections.hardcoding.empty'), columns: [{ label: t('abapDocs.spec.columns.hardcodingKind') }, { label: t('abapDocs.spec.columns.hardcodingDetail') }, { label: t('abapDocs.spec.columns.location') }], rows: hardcodingRows },
    { id: 'gaps', kind: 'list', title: t('abapDocs.spec.sections.gaps.title'), description: t('abapDocs.spec.sections.gaps.description'), emptyText: t('abapDocs.spec.sections.gaps.empty'), items: gapItems },
    { id: 'assumptions', kind: 'paragraph', title: t('abapDocs.spec.sections.assumptions.title'), description: t('abapDocs.spec.sections.assumptions.description'), emptyText: '', paragraphs: a.assumptions },
    { id: 'warnings', kind: 'list', title: t('abapDocs.spec.sections.warnings.title'), description: t('abapDocs.spec.sections.warnings.description'), emptyText: t('abapDocs.spec.sections.warnings.empty'), items: warningItems },
  ];
  const notices = [
    t('abapDocs.spec.notices.readOnly'), t('abapDocs.spec.notices.sourceScope'), t('abapDocs.spec.notices.heuristic'),
    t('abapDocs.spec.notices.noSap'), t('abapDocs.spec.notices.privacy'), t('abapDocs.spec.notices.notImplemented'),
  ];
  if (a.meta.synthetic) notices.unshift(t('abapDocs.common.syntheticSpec'));
  return {
    kind: 'abap-to-spec', id, title, subtitle, verdict: a.verdict, tone: a.tone, language, generatedAt,
    summary, kpis, sections, notices,
    snapshot: { ...a.meta, sha256: sha256 || a.meta.sha256 || '' },
    program: a.program, programType: a.programType, header: a.header, programDecl: a.programDecl, files: a.files,
    selectionScreen: a.selectionScreen, fields: a.fields, tables: a.tables, tableAccesses: a.tableAccesses,
    selects: a.selects, loopDbAccess: a.loopDbAccess, steps: a.steps, stepsTotal: a.stepsTotal,
    authorityChecks: a.authorityChecks, messages: a.messages, sySubrcChecks: a.sySubrcChecks, exceptions: a.exceptions,
    dependencies: a.dependencies, enhancements: a.enhancements, hardcoding: a.hardcoding, outputs: a.outputs,
    dynamicTargets: a.dynamicTargets, gaps: a.gaps, assumptions: a.assumptions, warnings: a.warnings, lineRefs: a.lineRefs,
    resultSummary: a.resultSummary,
  };
}
