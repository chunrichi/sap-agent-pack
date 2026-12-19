// Dependency-free YAML subset used by the SAP Agent Pack toolkit.
// Supported: block mappings/sequences, flow []/{}, quoted/plain scalars, comments.
// Unsupported (fail clearly): anchors, tags, block scalars | and >, multi-document streams.

class YamlError extends Error {
  constructor(message, lineNo) {
    super(lineNo ? `${message} (line ${lineNo})` : message);
    this.name = 'YamlError';
    this.lineNo = lineNo;
  }
}

function stripInlineComment(s) {
  let quote = null;
  let depth = 0;
  let escaped = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quote === '"') {
      if (escaped) { escaped = false; continue; }
      if (ch === '\\') { escaped = true; continue; }
      if (ch === '"') quote = null;
      continue;
    }
    if (quote === "'") {
      if (ch === "'" && s[i + 1] === "'") { i++; continue; }
      if (ch === "'") quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") { quote = ch; continue; }
    if (ch === '[' || ch === '{') { depth++; continue; }
    if (ch === ']' || ch === '}') { depth--; continue; }
    if (ch === '#' && depth === 0 && (i === 0 || /\s/.test(s[i - 1]))) {
      return s.slice(0, i).trimEnd();
    }
  }
  return s.trimEnd();
}

function splitTopLevel(s, delimiter) {
  const parts = [];
  let start = 0;
  let quote = null;
  let depth = 0;
  let escaped = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quote === '"') {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') quote = null;
      continue;
    }
    if (quote === "'") {
      if (ch === "'" && s[i + 1] === "'") { i++; continue; }
      if (ch === "'") quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") { quote = ch; continue; }
    if (ch === '[' || ch === '{') depth++;
    else if (ch === ']' || ch === '}') depth--;
    else if (ch === delimiter && depth === 0) {
      parts.push(s.slice(start, i));
      start = i + 1;
    }
  }
  if (quote) throw new YamlError('未闭合的引号');
  parts.push(s.slice(start));
  return parts;
}

function parsePlainScalar(raw) {
  const t = raw.trim();
  if (t === '' || t === 'null' || t === '~' || t === 'Null' || t === 'NULL') return null;
  if (/^(true|True|TRUE)$/.test(t)) return true;
  if (/^(false|False|FALSE)$/.test(t)) return false;
  if (/^-?(0|[1-9][0-9]*)$/.test(t)) return Number.parseInt(t, 10);
  if (/^-?(0|[1-9][0-9]*)\.[0-9]+$/.test(t)) return Number.parseFloat(t);
  return t;
}

function unquoteSingle(raw) {
  return raw.slice(1, -1).replace(/''/g, "'");
}

function parseQuotedString(text) {
  const t = text.trim();
  if (t.startsWith('"')) {
    if (!t.endsWith('"') || t.length < 2) throw new YamlError('双引号字符串未闭合');
    try { return JSON.parse(t); } catch { throw new YamlError('双引号字符串格式无效'); }
  }
  if (t.startsWith("'")) {
    if (!t.endsWith("'") || t.length < 2) throw new YamlError('单引号字符串未闭合');
    return unquoteSingle(t);
  }
  throw new YamlError('Expected quoted string');
}

class FlowParser {
  constructor(text, lineNo) { this.text = text; this.i = 0; this.lineNo = lineNo; }
  skipWs() { while (this.i < this.text.length && /\s/.test(this.text[this.i])) this.i++; }
  fail(msg) { throw new YamlError(msg, this.lineNo); }
  parseValue() {
    this.skipWs();
    const ch = this.text[this.i];
    if (ch === '[') return this.parseArray();
    if (ch === '{') return this.parseObject();
    if (ch === '"' || ch === "'") return parseQuotedString(this.readQuoted());
    return parsePlainScalar(this.readPlain());
  }
  readQuoted() {
    const start = this.i;
    const q = this.text[this.i++];
    let escaped = false;
    for (; this.i < this.text.length; this.i++) {
      const ch = this.text[this.i];
      if (q === '"') {
        if (escaped) { escaped = false; continue; }
        if (ch === '\\') { escaped = true; continue; }
      } else if (ch === "'") {
        if (this.text[this.i + 1] === "'") { this.i++; continue; }
      }
      if (ch === q) { this.i++; return this.text.slice(start, this.i); }
    }
    this.fail('未闭合的引号');
  }
  readPlain(stops = ',]}') {
    this.skipWs();
    const start = this.i;
    while (this.i < this.text.length && !stops.includes(this.text[this.i])) this.i++;
    return this.text.slice(start, this.i).trim();
  }
  parseArray() {
    this.i++; this.skipWs();
    const arr = [];
    if (this.text[this.i] === ']') { this.i++; return arr; }
    for (;;) {
      arr.push(this.parseValue());
      this.skipWs();
      if (this.text[this.i] === ',') { this.i++; continue; }
      if (this.text[this.i] === ']') { this.i++; return arr; }
      this.fail('内联列表格式无效');
    }
  }
  parseObject() {
    this.i++; this.skipWs();
    const obj = {};
    if (this.text[this.i] === '}') { this.i++; return obj; }
    for (;;) {
      this.skipWs();
      let key;
      if (this.text[this.i] === '"' || this.text[this.i] === "'") key = parseQuotedString(this.readQuoted());
      else key = this.readPlain(':,}').trim();
      this.skipWs();
      if (this.text[this.i] !== ':') this.fail('内联映射缺少冒号');
      this.i++;
      obj[String(key)] = this.parseValue();
      this.skipWs();
      if (this.text[this.i] === ',') { this.i++; continue; }
      if (this.text[this.i] === '}') { this.i++; return obj; }
      this.fail('内联映射格式无效');
    }
  }
}

function parseInlineValue(text, lineNo) {
  const t = text.trim();
  if (t === '') return null;
  if (t[0] === '[' || t[0] === '{') {
    const fp = new FlowParser(t, lineNo);
    const value = fp.parseValue();
    fp.skipWs();
    if (fp.i !== t.length) throw new YamlError('内联值末尾有多余内容', lineNo);
    return value;
  }
  if (t[0] === '"' || t[0] === "'") {
    if (t.length < 2 || (t[0] === '"' ? t[t.length - 1] !== '"' : t[t.length - 1] !== "'")) throw new YamlError('引号字符串未闭合', lineNo);
    return parseQuotedString(t);
  }
  if (/^[|>][+-]?\s*$/.test(t)) throw new YamlError('不支持块标量（| 或 >）', lineNo);
  return parsePlainScalar(t);
}

function isSeqStart(content) { return content === '-' || content.startsWith('- '); }

function findMapColon(content) {
  let quote = null;
  let depth = 0;
  let escaped = false;
  for (let i = 0; i < content.length; i++) {
    const ch = content[i];
    if (quote === '"') {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') quote = null;
      continue;
    }
    if (quote === "'") {
      if (ch === "'" && content[i + 1] === "'") { i++; continue; }
      if (ch === "'") quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") { quote = ch; continue; }
    if (ch === '[' || ch === '{') depth++;
    else if (ch === ']' || ch === '}') depth--;
    else if (ch === ':' && depth === 0 && (i === content.length - 1 || /\s/.test(content[i + 1]))) return i;
  }
  return -1;
}

function splitMapEntry(content, lineNo) {
  const idx = findMapColon(content);
  if (idx < 0) throw new YamlError(`无效的映射行: ${content.slice(0, 60)}`, lineNo);
  const rawKey = content.slice(0, idx).trim();
  if (!rawKey) throw new YamlError('映射键不能为空', lineNo);
  const key = (rawKey[0] === '"' || rawKey[0] === "'") ? parseQuotedString(rawKey) : rawKey;
  return [String(key), content.slice(idx + 1).trim()];
}

function parseNode(lines, state, indent) {
  if (state.i >= lines.length) return null;
  return isSeqStart(lines[state.i].content) ? parseSequence(lines, state, indent) : parseMapping(lines, state, indent);
}

function assignEntry(obj, key, valueText, lines, state, indent, lineNo) {
  if (Object.prototype.hasOwnProperty.call(obj, key)) throw new YamlError(`重复的键: ${key}`, lineNo);
  if (valueText === '') {
    const next = lines[state.i];
    if (next && (next.indent > indent || (next.indent === indent && isSeqStart(next.content)))) {
      obj[key] = parseNode(lines, state, next.indent);
    } else {
      obj[key] = null;
    }
  } else {
    obj[key] = parseInlineValue(valueText, lineNo);
  }
}

function parseMapping(lines, state, indent, target = {}) {
  while (state.i < lines.length) {
    const line = lines[state.i];
    if (line.indent < indent) break;
    if (line.indent > indent) throw new YamlError('缩进不一致', line.lineNo);
    if (isSeqStart(line.content)) break;
    const [key, valueText] = splitMapEntry(line.content, line.lineNo);
    state.i++;
    assignEntry(target, key, valueText, lines, state, indent, line.lineNo);
  }
  return target;
}

function parseSequence(lines, state, indent) {
  const arr = [];
  while (state.i < lines.length) {
    const line = lines[state.i];
    if (line.indent < indent) break;
    if (line.indent > indent) throw new YamlError('序列缩进不一致', line.lineNo);
    if (!isSeqStart(line.content)) break;
    const rest = line.content === '-' ? '' : line.content.slice(1).trimStart();
    state.i++;
    if (rest === '') {
      const next = lines[state.i];
      if (next && next.indent > indent) arr.push(parseNode(lines, state, next.indent));
      else arr.push(null);
    } else if (findMapColon(rest) >= 0 && !rest.startsWith('[') && !rest.startsWith('{') && rest[0] !== '"' && rest[0] !== "'") {
      const [key, valueText] = splitMapEntry(rest, line.lineNo);
      const obj = {};
      const itemIndent = indent + 2;
      assignEntry(obj, key, valueText, lines, state, itemIndent, line.lineNo);
      parseMapping(lines, state, itemIndent, obj);
      arr.push(obj);
    } else {
      arr.push(parseInlineValue(rest, line.lineNo));
    }
  }
  return arr;
}

export function parseYaml(text) {
  if (typeof text !== 'string') throw new YamlError('YAML 输入必须是字符串');
  const raw = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n');
  const lines = [];
  for (let i = 0; i < raw.length; i++) {
    const line = raw[i];
    if (/^ *\t/.test(line)) throw new YamlError('缩进只能使用空格', i + 1);
    const m = line.match(/^( *)(.*)$/);
    const trimmedRaw = m[2].trim();
    if (trimmedRaw === '' || trimmedRaw.startsWith('#')) continue;
    if (m[1].length === 0 && (trimmedRaw === '---' || trimmedRaw === '...')) continue;
    const content = stripInlineComment(m[2]);
    if (content.trim() === '') continue;
    lines.push({ indent: m[1].length, content: content.trimStart(), lineNo: i + 1 });
  }
  if (lines.length === 0) return null;
  if (lines.length === 1 && (lines[0].content.startsWith('{') || lines[0].content.startsWith('['))) {
    return parseInlineValue(lines[0].content, lines[0].lineNo);
  }
  const state = { i: 0 };
  const value = parseNode(lines, state, lines[0].indent);
  if (state.i < lines.length) throw new YamlError('文档末尾存在无法解析的内容', lines[state.i].lineNo);
  return value;
}

function isPlainSafe(s) {
  if (s === '') return false;
  if (!/^[A-Za-z0-9_\u4e00-\u9fff][A-Za-z0-9_./-]*$/.test(s)) return false;
  if (/^(true|false|null|yes|no|on|off|y|n)$/i.test(s)) return false;
  if (/^-?(0|[1-9][0-9]*)(\.[0-9]+)?$/.test(s)) return false;
  if (/^[0-9]{1,4}-[0-9]{2}-[0-9]{2}/.test(s)) return false;
  return true;
}

function formatKey(key) {
  if (typeof key !== 'string') throw new YamlError('YAML 映射键必须是字符串');
  return isPlainSafe(key) ? key : JSON.stringify(key);
}

function formatScalar(value) {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new YamlError('YAML 不支持非有限数字');
    return String(value);
  }
  if (typeof value === 'string') return isPlainSafe(value) ? value : JSON.stringify(value);
  throw new YamlError(`不支持的标量类型: ${typeof value}`);
}

function emitMap(obj, indent, out, firstPrefix = null) {
  const pad = ' '.repeat(indent);
  const entries = Object.entries(obj).filter(([, v]) => v !== undefined);
  entries.forEach(([key, value], index) => {
    const lineStart = index === 0 && firstPrefix ? `${' '.repeat(indent - 2)}${firstPrefix}` : pad;
    const prefix = `${lineStart}${formatKey(key)}:`;
    if (value === null || typeof value !== 'object') {
      out.push(`${prefix} ${formatScalar(value)}`);
    } else if (Array.isArray(value)) {
      if (value.length === 0) out.push(`${prefix} []`);
      else { out.push(prefix); emitSeq(value, indent + 2, out); }
    } else {
      const keys = Object.keys(value).filter((k) => value[k] !== undefined);
      if (keys.length === 0) out.push(`${prefix} {}`);
      else { out.push(prefix); emitMap(value, indent + 2, out); }
    }
  });
}

function emitSeq(arr, indent, out) {
  const pad = ' '.repeat(indent);
  for (const item of arr) {
    if (item === null || typeof item !== 'object') {
      out.push(`${pad}- ${formatScalar(item)}`);
    } else if (Array.isArray(item)) {
      if (item.length === 0) out.push(`${pad}- []`);
      else { out.push(`${pad}-`); emitSeq(item, indent + 2, out); }
    } else {
      const keys = Object.keys(item).filter((k) => item[k] !== undefined);
      if (keys.length === 0) { out.push(`${pad}- {}`); continue; }
      emitMap(item, indent + 2, out, '- ');
    }
  }
}

export function stringifyYaml(value) {
  if (value === null || value === undefined) return 'null\n';
  if (typeof value !== 'object') return `${formatScalar(value)}\n`;
  const out = [];
  if (Array.isArray(value)) {
    if (value.length === 0) return '[]\n';
    emitSeq(value, 0, out);
  } else {
    const keys = Object.keys(value).filter((k) => value[k] !== undefined);
    if (keys.length === 0) return '{}\n';
    emitMap(value, 0, out);
  }
  return `${out.join('\n')}\n`;
}
