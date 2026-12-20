import crypto from 'node:crypto';
import { CliError, normalizeSnapshotMeta } from './report-cli.mjs';

export const ABAP_BUILD_VERSION = '0.7.0';
export const ABAP_BUILD_KIND = 'abap-build';
export const ABAP_BUILD_SNAPSHOT_VERSION = 1;
export const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$/;
export const MODES = Object.freeze(['create-program', 'update-program']);
export const TEMPLATES = Object.freeze(['report', 'class']);
export const STEP_KINDS = Object.freeze(['write', 'message', 'check', 'call', 'comment']);
export const MESSAGE_TYPES = Object.freeze(['S', 'E', 'W', 'I']);
export const CHECK_MESSAGE_TYPES = Object.freeze(['E', 'W']);
export const WARNING_CODES = Object.freeze(['NO_AUTHORITY_CHECKS', 'NO_ACCEPTANCE_CRITERIA', 'UPDATE_REBUILDS_SOURCE', 'NO_SOURCE_CHANGE']);
export const WRITE_INTENT_FLAGS = Object.freeze(['apply', 'execute', 'exec', 'activate', 'deploy', 'create', 'write', 'commit', 'publish', 'release', 'confirm', 'yes', 'force', 'allow-write']);
export const WRITE_INTENT_VALUES = Object.freeze(['apply', 'execute', 'exec', 'activate', 'deploy', 'create', 'write', 'commit', 'publish', 'release']);
export const MAX_SOURCE_BYTES = 65536;
export const MAX_PURPOSE_CHARS = 1000;

const MAX_PARAMETERS = 30;
const MAX_SELECTS = 20;
const MAX_AUTHORITY_CHECKS = 20;
const MAX_STEPS = 50;
const MAX_LIST_ITEMS = 30;
const MAX_LIST_TEXT = 300;
const IDENTIFIER_TOKEN = /^[A-Za-z][A-Za-z0-9_]{0,29}$/;

function isObj(value) { return Boolean(value) && typeof value === 'object' && !Array.isArray(value); }
function snapFail(message) { throw new CliError('INVALID_SNAPSHOT', message); }
function metaFail(message) { throw new CliError('INVALID_SNAPSHOT_META', message); }
function sha256Hex(text) { return crypto.createHash('sha256').update(text, 'utf8').digest('hex'); }
function countLines(text) { if (!text) return 0; const body = text.endsWith('\n') ? text.slice(0, -1) : text; return body === '' ? 0 : body.split('\n').length; }
function splitLines(text) { const body = text.endsWith('\n') ? text.slice(0, -1) : text; return body === '' ? [] : body.split('\n'); }

function requiredText(value, where, max = 300) {
  if (typeof value !== 'string' || !value.trim()) snapFail(where + ' 必须是非空字符串');
  const text = value.trim();
  if (text.length > max) snapFail(where + ' 过长（最多 ' + max + ' 字符）');
  if (/[\u0000-\u001f\u007f]/.test(text)) snapFail(where + ' 不能包含控制字符或换行');
  return text;
}

function optionalText(value, where, max = 200) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') snapFail(where + ' 必须是字符串或省略');
  const text = value.trim();
  if (!text) return null;
  if (text.length > max) snapFail(where + ' 过长（最多 ' + max + ' 字符）');
  if (/[\u0000-\u001f\u007f]/.test(text)) snapFail(where + ' 不能包含控制字符或换行');
  return text;
}

function commentText(value, where, max = 500) {
  if (typeof value !== 'string' || !value.trim()) snapFail(where + ' 必须是非空字符串');
  const text = value.replace(/\r\n?/g, '\n').trim();
  if (text.length > max) snapFail(where + ' 过长（最多 ' + max + ' 字符）');
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text)) snapFail(where + ' 不能包含除换行、制表符外的控制字符');
  return text;
}

function abapIdentifier(value, where) {
  const text = requiredText(value, where, 40);
  if (!IDENTIFIER_TOKEN.test(text)) snapFail(where + ' 必须是 ABAP 标识符（字母开头，1–30 位字母、数字或下划线）');
  return text.toUpperCase();
}

function ddicType(value, where) {
  const text = requiredText(value, where, 40);
  if (!IDENTIFIER_TOKEN.test(text)) snapFail(where + ' 必须是类型名（字母开头，1–30 位字母、数字或下划线，如 MATNR、CHAR10）');
  return text.toUpperCase();
}

function ddicTable(value, where) {
  const text = requiredText(value, where, 40);
  if (!IDENTIFIER_TOKEN.test(text)) snapFail(where + ' 必须是表名或视图名（字母开头，1–30 位字母、数字或下划线）');
  return text.toUpperCase();
}

function ddicTableField(value, where) {
  const text = requiredText(value, where, 80);
  if (!/^[A-Za-z][A-Za-z0-9_]{0,29}-[A-Za-z][A-Za-z0-9_]{0,29}$/.test(text)) snapFail(where + ' 必须是 TABLE-FIELD 形式（如 EKKO-EBELN）');
  return text.toUpperCase();
}

function abapField(value, where) {
  const text = requiredText(value, where, 70);
  if (!/^[A-Za-z][A-Za-z0-9_]*(?:~[A-Za-z][A-Za-z0-9_]*)?$/.test(text)) snapFail(where + ' 必须是字段名或 TABLE~FIELD 形式');
  return text.toUpperCase();
}

function abapPath(value, where) {
  const text = requiredText(value, where, 100);
  if (!/^[A-Za-z][A-Za-z0-9_]*(?:-[A-Za-z][A-Za-z0-9_]*)*$/.test(text)) snapFail(where + ' 必须是变量或结构字段路径（如 LV_COUNT、GS_ROW-EBELN）');
  return text.toUpperCase();
}

// 自由表达式仅允许单行文本；字符串外的语句结束符、分号、行内注释、反引号、反斜杠与字符串模板一律拒绝，
// 避免构建规格把额外 ABAP 语句/注释注入生成源码。
function abapExpr(value, where, max = 300) {
  if (typeof value !== 'string' || !value.trim()) snapFail(where + ' 必须是非空 ABAP 表达式字符串');
  const text = value.trim();
  if (text.length > max) snapFail(where + ' 过长（最多 ' + max + ' 字符）');
  let inString = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (/[\u0000-\u001f\u007f]/.test(ch)) snapFail(where + ' 不能包含控制字符或换行');
      if (ch === "'") {
        if (text[i + 1] === "'") i += 1;
        else inString = false;
      }
      continue;
    }
    if (ch === "'") { inString = true; continue; }
    if (ch === '"' || ch === '\u0060' || ch === '\\' || ch === '|' || ch === '.' || ch === ';') {
      snapFail(where + ' 在字符串外不能包含 ABAP 行内注释符、反引号、反斜杠、字符串模板符号、语句结束符或分号');
    }
    if (/[\u0000-\u001f\u007f]/.test(ch)) snapFail(where + ' 不能包含控制字符或换行');
  }
  if (inString) snapFail(where + ' 的单引号字符串未闭合');
  return text;
}

function textList(value, where) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) snapFail(where + ' 必须是字符串数组');
  if (value.length > MAX_LIST_ITEMS) snapFail(where + ' 最多 ' + MAX_LIST_ITEMS + ' 项');
  return value.map((item, index) => requiredText(item, where + '[' + index + ']', MAX_LIST_TEXT));
}

function normalizeBuildMeta(rawMeta, sha256) {
  if (!isObj(rawMeta)) metaFail('快照缺少 meta 对象');
  if (rawMeta.synthetic !== true && rawMeta.synthetic !== false) metaFail('meta.synthetic 必须显式填写 true 或 false');
  if (typeof rawMeta.id !== 'string') metaFail('meta.id 必须是 2–64 位字母、数字、点、下划线或连字符组成的字符串');
  for (const key of ['capturedAt', 'source']) {
    if (typeof rawMeta[key] !== 'string' || !rawMeta[key].trim()) metaFail('meta.' + key + ' 必须是非空字符串');
    if (rawMeta[key].length > 500) metaFail('meta.' + key + ' 过长（最多 500 字符）');
    if (/[\u0000-\u001f\u007f]/.test(rawMeta[key])) metaFail('meta.' + key + ' 不能包含控制字符或换行');
  }
  let system = null;
  if (rawMeta.system !== undefined && rawMeta.system !== null) {
    if (typeof rawMeta.system === 'string') {
      if (!rawMeta.system.trim()) metaFail('meta.system 必须是非空字符串或对象');
      system = rawMeta.system.trim();
    } else if (isObj(rawMeta.system)) {
      system = rawMeta.system;
    } else {
      metaFail('meta.system 必须是字符串或对象');
    }
  }
  const base = normalizeSnapshotMeta(rawMeta, sha256);
  return { ...base, capturedAt: rawMeta.capturedAt.trim(), source: rawMeta.source.trim(), system };
}

function normalizeObjectName(value, template) {
  const raw = requiredText(value, 'target.name', 60).toUpperCase();
  if (template === 'report') {
    if (!/^[ZY][A-Z0-9_]{1,29}$/.test(raw)) snapFail('target.name 不符合自定义程序命名规则：report 模板要求以 Z 或 Y 开头、共 2–30 位大写字母/数字/下划线（如 ZMMR_PO_TRACK）');
    return raw;
  }
  if (/^ZIF_/.test(raw)) snapFail('target.name：ZIF_ 前缀为接口保留，class 模板当前仅生成 ZCL_/LCL_ 类源码，接口不在生成范围');
  if (!/^(ZCL|LCL)_[A-Z0-9_]{1,26}$/.test(raw)) snapFail('target.name 不符合自定义类命名规则：class 模板要求 ZCL_ 或 LCL_ 前缀、共 5–30 位大写字母/数字/下划线（如 ZCL_MM_PO_SERVICE）');
  return raw;
}

function normalizeTarget(raw, { mode, template }) {
  if (!isObj(raw)) snapFail('target 必须是对象');
  const name = normalizeObjectName(raw.name, template);
  const kind = template === 'report' ? 'program' : 'class';
  const pkgRaw = requiredText(raw.package, 'target.package', 40).toUpperCase();
  const isLocal = pkgRaw === '$TMP';
  if (!isLocal && !/^[ZY][A-Z0-9_]{1,29}$/.test(pkgRaw)) snapFail('target.package 只支持 $TMP 本地包或以 Z/Y 开头的自定义包（2–30 位大写字母/数字/下划线）');
  let transport = null;
  if (raw.transport !== undefined && raw.transport !== null && raw.transport !== '') {
    if (typeof raw.transport !== 'string') snapFail('target.transport 必须是字符串或省略');
    transport = raw.transport.trim().toUpperCase();
    if (!/^[A-Z0-9]{3}K\d{6}$/.test(transport)) snapFail('target.transport 格式应为 3 位请求前缀 + K + 6 位数字（如 DEVK900123）');
  }
  if (isLocal && transport) snapFail('target.package 为 $TMP 本地包时不应提供 target.transport（本地对象不进入传输请求）');
  if (!isLocal && !transport) snapFail('非 $TMP 自定义包必须提供 target.transport（如 DEVK900123）');
  const description = optionalText(raw.description, 'target.description', 200);
  let existingSource = null;
  if (mode === 'create-program') {
    if (raw.existingSource !== undefined && raw.existingSource !== null) snapFail('create-program 模式不应提供 target.existingSource；如需基于既有源码修改请使用 update-program');
  } else {
    if (typeof raw.existingSource !== 'string' || !raw.existingSource.trim()) snapFail('update-program 模式必须提供非空 target.existingSource');
    const rawBytes = Buffer.byteLength(raw.existingSource, 'utf8');
    if (rawBytes > MAX_SOURCE_BYTES) snapFail('target.existingSource UTF-8 长度 ' + rawBytes + ' 字节超过上限 ' + MAX_SOURCE_BYTES + ' 字节');
    existingSource = raw.existingSource.replace(/\r\n?/g, '\n');
    if (!existingSource.endsWith('\n')) existingSource += '\n';
  }
  return { name, kind, package: pkgRaw, transport, description, existingSource };
}

function normalizeParameters(rawList, { template, paramNames }) {
  if (rawList === undefined || rawList === null) return [];
  if (!Array.isArray(rawList)) snapFail('spec.parameters 必须是数组');
  if (rawList.length > MAX_PARAMETERS) snapFail('spec.parameters 最多 ' + MAX_PARAMETERS + ' 项');
  const parameters = [];
  rawList.forEach((raw, index) => {
    const where = 'spec.parameters[' + index + ']';
    if (!isObj(raw)) snapFail(where + ' 必须是对象');
    const name = abapIdentifier(raw.name, where + '.name');
    if (paramNames.has(name)) snapFail(where + '.name 与已有参数重复: ' + name);
    paramNames.add(name);
    const kind = raw.kind === undefined || raw.kind === null ? 'param' : raw.kind;
    if (kind !== 'param' && kind !== 'select-option') snapFail(where + ".kind 必须是 'param' 或 'select-option'");
    if (kind === 'select-option' && template === 'class') snapFail(where + '.kind：class 模板仅支持 param（作为 run 方法导入参数）；select-option 仅适用于 report 模板');
    let type;
    if (kind === 'select-option') {
      if (raw.type === undefined || raw.type === null) snapFail(where + '.type：select-option 必须提供 TABLE-FIELD 形式的 type（如 EKKO-EBELN）');
      type = ddicTableField(raw.type, where + '.type');
    } else if (raw.type === undefined || raw.type === null) {
      type = 'CHAR10';
    } else {
      type = ddicType(raw.type, where + '.type');
    }
    const label = optionalText(raw.label, where + '.label', 60);
    let defaultValue = null;
    if (raw.default !== undefined && raw.default !== null) {
      if (template === 'class') snapFail(where + '.default：class 模板的方法导入参数不支持默认值；default 仅适用于 report 模板的 param');
      if (kind === 'select-option') snapFail(where + '.default：select-option 不支持默认值；default 仅适用于 report 模板的 kind=param');
      defaultValue = abapExpr(raw.default, where + '.default', 100);
    }
    parameters.push({ name, kind, type, label, default: defaultValue });
  });
  return parameters;
}

function normalizeSelects(rawList, { paramNames }) {
  if (rawList === undefined || rawList === null) return [];
  if (!Array.isArray(rawList)) snapFail('spec.selects 必须是数组');
  if (rawList.length > MAX_SELECTS) snapFail('spec.selects 最多 ' + MAX_SELECTS + ' 项');
  const selects = [];
  const intoNames = new Set();
  rawList.forEach((raw, index) => {
    const where = 'spec.selects[' + index + ']';
    if (!isObj(raw)) snapFail(where + ' 必须是对象');
    const fields = [];
    if (raw.fields === '*') {
      fields.push('*');
    } else if (Array.isArray(raw.fields) && raw.fields.length > 0) {
      raw.fields.forEach((item, fIndex) => {
        const token = abapField(item, where + '.fields[' + fIndex + ']');
        if (fields.includes(token)) snapFail(where + '.fields 出现重复字段: ' + token);
        fields.push(token);
      });
      if (fields.includes('*') && fields.length > 1) snapFail(where + '.fields 不能把 * 与其他字段混用');
    } else {
      snapFail(where + ".fields 必须是 '*' 或非空字段数组（字段名或 TABLE~FIELD）");
    }
    const from = ddicTable(raw.from, where + '.from');
    const whereExpr = raw.where === undefined || raw.where === null ? null : abapExpr(raw.where, where + '.where', 500);
    const into = abapIdentifier(raw.into, where + '.into');
    if (intoNames.has(into)) snapFail(where + '.into 与其他 SELECT 的目标内表重复: ' + into);
    if (paramNames.has(into)) snapFail(where + '.into 不能与参数同名: ' + into);
    intoNames.add(into);
    selects.push({ fields, from, where: whereExpr, into });
  });
  return selects;
}

function normalizeAuthorityChecks(rawList) {
  if (rawList === undefined || rawList === null) return [];
  if (!Array.isArray(rawList)) snapFail('spec.authorityChecks 必须是数组');
  if (rawList.length > MAX_AUTHORITY_CHECKS) snapFail('spec.authorityChecks 最多 ' + MAX_AUTHORITY_CHECKS + ' 项');
  const checks = [];
  const seen = new Set();
  rawList.forEach((raw, index) => {
    const where = 'spec.authorityChecks[' + index + ']';
    if (!isObj(raw)) snapFail(where + ' 必须是对象');
    const object = abapIdentifier(raw.object, where + '.object');
    const field = abapIdentifier(raw.field, where + '.field');
    const value = abapExpr(raw.value, where + '.value', 100);
    const key = object + '|' + field + '|' + value;
    if (seen.has(key)) snapFail(where + ' 与前面的权限检查重复: ' + object + ' / ' + field);
    seen.add(key);
    checks.push({ object, field, value });
  });
  return checks;
}

function callParamList(value, where, key, valueKey) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) snapFail(where + '.' + key + ' 必须是数组');
  if (value.length > 30) snapFail(where + '.' + key + ' 最多 30 项');
  const list = [];
  const seen = new Set();
  value.forEach((item, index) => {
    const itemWhere = where + '.' + key + '[' + index + ']';
    if (!isObj(item)) snapFail(itemWhere + ' 必须是对象');
    const name = abapIdentifier(item.name, itemWhere + '.name');
    if (seen.has(name)) snapFail(itemWhere + '.name 重复: ' + name);
    seen.add(name);
    const rawValue = valueKey === 'value' ? item.value : item.target;
    const parsed = valueKey === 'value' ? abapExpr(rawValue, itemWhere + '.value', 200) : abapPath(rawValue, itemWhere + '.target');
    const entry = { name };
    entry[valueKey] = parsed;
    list.push(entry);
  });
  return list;
}

function normalizeSteps(rawList, { template, selects }) {
  if (rawList === undefined || rawList === null) return [];
  if (!Array.isArray(rawList)) snapFail('spec.steps 必须是数组');
  if (rawList.length > MAX_STEPS) snapFail('spec.steps 最多 ' + MAX_STEPS + ' 项');
  const steps = [];
  const seen = new Set();
  const intoSet = new Set(selects.map((sel) => sel.into));
  rawList.forEach((raw, index) => {
    const where = 'spec.steps[' + index + ']';
    if (!isObj(raw)) snapFail(where + ' 必须是对象');
    const kind = raw.kind;
    if (!STEP_KINDS.includes(kind)) snapFail(where + '.kind 不受支持: ' + String(kind) + '；支持 write、message、check、call、comment');
    let step;
    if (kind === 'write') {
      if (template !== 'report') snapFail(where + '：write 步骤仅适用于 report 模板（class 模板不支持列表 WRITE）');
      const text = optionalText(raw.text, where + '.text', 200);
      const loop = raw.loop === undefined || raw.loop === null ? null : abapIdentifier(raw.loop, where + '.loop');
      if (loop) {
        if (!intoSet.has(loop)) snapFail(where + '.loop 引用未声明的内表: ' + loop + '（必须与某个 selects[].into 一致）');
        const value = raw.value === undefined || raw.value === null ? null : abapPath(raw.value, where + '.value');
        if (!text && !value) snapFail(where + '：write 步骤必须提供非空 text 或 value');
        step = { kind, text, loop, value };
      } else {
        const value = raw.value === undefined || raw.value === null ? null : abapExpr(raw.value, where + '.value', 200);
        if (!text && !value) snapFail(where + '：write 步骤必须提供非空 text 或 value');
        step = { kind, text, loop: null, value };
      }
    } else if (kind === 'message') {
      const type = raw.type === undefined || raw.type === null ? 'S' : String(raw.type).toUpperCase();
      if (!MESSAGE_TYPES.includes(type)) snapFail(where + '.type 必须是 S、E、W 或 I');
      const text = requiredText(raw.text, where + '.text', 300);
      step = { kind, type, text };
    } else if (kind === 'check') {
      const type = raw.type === undefined || raw.type === null ? 'E' : String(raw.type).toUpperCase();
      if (!CHECK_MESSAGE_TYPES.includes(type)) snapFail(where + '.type 必须是 E 或 W');
      const condition = abapExpr(raw.condition, where + '.condition', 300);
      const message = requiredText(raw.message, where + '.message', 300);
      step = { kind, condition, message, type };
    } else if (kind === 'call') {
      const fn = abapIdentifier(raw.function, where + '.function');
      const exporting = callParamList(raw.exporting, where, 'exporting', 'value');
      const importing = callParamList(raw.importing, where, 'importing', 'target');
      const exceptions = [];
      if (raw.exceptions !== undefined && raw.exceptions !== null) {
        if (!Array.isArray(raw.exceptions)) snapFail(where + '.exceptions 必须是字符串数组');
        if (raw.exceptions.length > 30) snapFail(where + '.exceptions 最多 30 项');
        raw.exceptions.forEach((item, exIndex) => {
          const name = abapIdentifier(item, where + '.exceptions[' + exIndex + ']');
          if (name === 'OTHERS') snapFail(where + '.exceptions 不应包含 OTHERS（生成器会自动追加）');
          if (exceptions.includes(name)) snapFail(where + '.exceptions 出现重复异常: ' + name);
          exceptions.push(name);
        });
      }
      step = { kind, function: fn, exporting, importing, exceptions };
    } else {
      const text = commentText(raw.text, where + '.text', 500);
      step = { kind, text };
    }
    const key = JSON.stringify(step);
    if (seen.has(key)) snapFail(where + ' 与前面的步骤完全重复');
    seen.add(key);
    steps.push(step);
  });
  return steps;
}

function normalizeSpec(raw, { template, paramNames }) {
  if (!isObj(raw)) snapFail('spec 必须是对象');
  const purpose = requiredText(raw.purpose, 'spec.purpose', MAX_PURPOSE_CHARS);
  const author = optionalText(raw.author, 'spec.author', 100);
  const parameters = normalizeParameters(raw.parameters, { template, paramNames });
  const selects = normalizeSelects(raw.selects, { paramNames });
  const authorityChecks = normalizeAuthorityChecks(raw.authorityChecks);
  const steps = normalizeSteps(raw.steps, { template, selects });
  return { purpose, author, parameters, selects, authorityChecks, steps };
}

function escapeAbapString(text) { return String(text).replace(/'/g, "''"); }

function headerCommentLines(model, t) {
  const lines = [];
  const transport = model.target.transport || t('abapBuild.code.transportLocal');
  const modeKey = 'abapBuild.modes.' + model.mode;
  const templateKey = 'abapBuild.templates.' + model.template;
  lines.push('* ' + t('abapBuild.code.header', { version: ABAP_BUILD_VERSION, mode: t(modeKey), template: t(templateKey) }));
  lines.push('* ' + t('abapBuild.code.warning'));
  lines.push('* ' + t('abapBuild.code.objectLine', { object: model.target.name, package: model.target.package, transport }));
  lines.push('* ' + t('abapBuild.code.purposeLine', { purpose: model.spec.purpose }));
  if (model.spec.author) lines.push('* ' + t('abapBuild.code.authorLine', { author: model.spec.author }));
  lines.push('*');
  return lines;
}

function emitAuthorityChecks(lines, checks, t) {
  checks.forEach((check, index) => {
    if (index > 0) lines.push('');
    lines.push("AUTHORITY-CHECK OBJECT '" + check.object + "'");
    lines.push("  ID '" + check.field + "' FIELD " + check.value + '.');
    lines.push('IF sy-subrc <> 0.');
    lines.push("  MESSAGE '" + escapeAbapString(t('abapBuild.code.authorityMessage', { object: check.object, field: check.field })) + "' TYPE 'E'.");
    lines.push('ENDIF.');
  });
}

function emitSelectStatements(lines, selects) {
  for (const sel of selects) {
    const fieldList = sel.fields.includes('*') ? '*' : sel.fields.join(' ');
    lines.push('SELECT ' + fieldList + ' FROM ' + sel.from + ' INTO CORRESPONDING FIELDS OF TABLE ' + sel.into + (sel.where ? ' WHERE ' + sel.where : '') + '.');
  }
}

function emitSteps(lines, steps, t) {
  steps.forEach((step, index) => {
    const n = index + 1;
    if (step.kind === 'comment') {
      lines.push('');
      for (const line of step.text.split('\n')) lines.push(line ? '* ' + line : '*');
      return;
    }
    lines.push('');
    const kindKey = 'abapBuild.stepKinds.' + step.kind;
    lines.push('* ' + t('abapBuild.code.stepLine', { index: n, kind: t(kindKey) }));
    if (step.kind === 'write') {
      if (step.loop) {
        const rowVar = 'LS_OUT_' + n;
        const parts = [];
        if (step.text) parts.push("'" + escapeAbapString(step.text) + "'");
        if (step.value) parts.push(rowVar + '-' + step.value);
        lines.push('LOOP AT ' + step.loop + ' INTO DATA(' + rowVar + ').');
        lines.push('  WRITE: / ' + parts.join(', ') + '.');
        lines.push('ENDLOOP.');
      } else {
        const parts = [];
        if (step.text) parts.push("'" + escapeAbapString(step.text) + "'");
        if (step.value) parts.push(step.value);
        lines.push('WRITE: / ' + parts.join(', ') + '.');
      }
    } else if (step.kind === 'message') {
      lines.push("MESSAGE '" + escapeAbapString(step.text) + "' TYPE '" + step.type + "'.");
    } else if (step.kind === 'check') {
      lines.push('IF ' + step.condition + '.');
      lines.push("  MESSAGE '" + escapeAbapString(step.message) + "' TYPE '" + step.type + "'.");
      lines.push('ENDIF.');
    } else if (step.kind === 'call') {
      lines.push("CALL FUNCTION '" + step.function + "'");
      if (step.exporting.length) {
        lines.push('  EXPORTING');
        for (const item of step.exporting) lines.push('    ' + item.name + ' = ' + item.value);
      }
      if (step.importing.length) {
        lines.push('  IMPORTING');
        for (const item of step.importing) lines.push('    ' + item.name + ' = ' + item.target);
      }
      lines.push('  EXCEPTIONS');
      step.exceptions.forEach((name, exIndex) => lines.push('    ' + name + ' = ' + (exIndex + 1)));
      lines.push('    OTHERS = ' + (step.exceptions.length + 1) + '.');
      lines.push('IF sy-subrc <> 0.');
      lines.push("  MESSAGE '" + escapeAbapString(t('abapBuild.code.callFailed', { function: step.function })) + "' TYPE 'E'.");
      lines.push('ENDIF.');
    }
  });
}

export function generateAbapSource(model, t) {
  const target = model.target;
  const spec = model.spec;
  const lines = headerCommentLines(model, t);
  if (model.template === 'class') {
    lines.push('CLASS ' + target.name + ' DEFINITION');
    lines.push('  PUBLIC');
    lines.push('  FINAL');
    lines.push('  CREATE PUBLIC.');
    lines.push('');
    lines.push('  PUBLIC SECTION.');
    if (spec.parameters.length) {
      lines.push('    METHODS RUN');
      lines.push('      IMPORTING');
      spec.parameters.forEach((p, index) => {
        lines.push('        VALUE(' + p.name + ') TYPE ' + p.type + ' OPTIONAL' + (index === spec.parameters.length - 1 ? '.' : ''));
      });
    } else {
      lines.push('    METHODS RUN.');
    }
    lines.push('ENDCLASS.');
    lines.push('');
    lines.push('CLASS ' + target.name + ' IMPLEMENTATION.');
    lines.push('  METHOD RUN.');
    const body = [];
    if (spec.selects.length) {
      body.push('* ' + t('abapBuild.code.declarationsComment'));
      for (const sel of spec.selects) body.push('DATA ' + sel.into + ' TYPE STANDARD TABLE OF ' + sel.from + ' WITH EMPTY KEY.');
    }
    if (spec.authorityChecks.length) {
      body.push('* ' + t('abapBuild.code.authorityComment'));
      emitAuthorityChecks(body, spec.authorityChecks, t);
    }
    if (spec.selects.length) {
      body.push('* ' + t('abapBuild.code.selectComment'));
      emitSelectStatements(body, spec.selects);
    }
    if (spec.steps.length) {
      body.push('* ' + t('abapBuild.code.stepsComment'));
      emitSteps(body, spec.steps, t);
    }
    for (const line of body) {
      if (line === '') lines.push('');
      else if (line.startsWith('*')) lines.push(line);
      else lines.push('    ' + line);
    }
    lines.push('  ENDMETHOD.');
    lines.push('ENDCLASS.');
    return lines.join('\n') + '\n';
  }
  lines.push('REPORT ' + target.name + '.');
  const tables = [...new Set(spec.selects.map((sel) => sel.from))];
  if (tables.length) lines.push('TABLES: ' + tables.join(', ') + '.');
  if (spec.parameters.length) {
    lines.push('');
    lines.push('* ' + t('abapBuild.code.parametersComment'));
    for (const p of spec.parameters) {
      lines.push('* ' + p.name + (p.label ? ' · ' + p.label : ''));
      if (p.kind === 'select-option') lines.push('SELECT-OPTIONS ' + p.name + ' FOR ' + p.type + '.');
      else lines.push('PARAMETERS ' + p.name + ' TYPE ' + p.type + (p.default ? ' DEFAULT ' + p.default : '') + '.');
    }
  }
  if (spec.selects.length) {
    lines.push('');
    lines.push('* ' + t('abapBuild.code.declarationsComment'));
    for (const sel of spec.selects) lines.push('DATA ' + sel.into + ' TYPE STANDARD TABLE OF ' + sel.from + ' WITH EMPTY KEY.');
  }
  if (spec.authorityChecks.length) {
    lines.push('');
    lines.push('* ' + t('abapBuild.code.authorityComment'));
    emitAuthorityChecks(lines, spec.authorityChecks, t);
  }
  if (spec.selects.length) {
    lines.push('');
    lines.push('* ' + t('abapBuild.code.selectComment'));
    emitSelectStatements(lines, spec.selects);
  }
  if (spec.steps.length) {
    lines.push('');
    lines.push('* ' + t('abapBuild.code.stepsComment'));
    emitSteps(lines, spec.steps, t);
  }
  lines.push('');
  lines.push('* ' + t('abapBuild.code.endComment'));
  return lines.join('\n') + '\n';
}

// Myers O(ND) 行级 diff，零外部依赖。
function diffOperations(a, b) {
  const n = a.length;
  const m = b.length;
  const max = n + m;
  const offset = max + 1;
  const v = new Array(2 * max + 3).fill(0);
  const trace = [];
  for (let d = 0; d <= max; d += 1) {
    trace.push(v.slice());
    for (let k = -d; k <= d; k += 2) {
      let x;
      if (k === -d || (k !== d && v[offset + k - 1] < v[offset + k + 1])) x = v[offset + k + 1];
      else x = v[offset + k - 1] + 1;
      let y = x - k;
      while (x < n && y < m && a[x] === b[y]) { x += 1; y += 1; }
      v[offset + k] = x;
      if (x >= n && y >= m) {
        const ops = [];
        let cx = n;
        let cy = m;
        for (let d1 = d; d1 > 0; d1 -= 1) {
          const pv = trace[d1];
          const ck = cx - cy;
          let prevK;
          if (ck === -d1 || (ck !== d1 && pv[offset + ck - 1] < pv[offset + ck + 1])) prevK = ck + 1;
          else prevK = ck - 1;
          const prevX = pv[offset + prevK];
          const prevY = prevX - prevK;
          while (cx > prevX && cy > prevY) { ops.push({ type: 'equal', text: a[cx - 1] }); cx -= 1; cy -= 1; }
          if (cx === prevX) { ops.push({ type: 'insert', text: b[cy - 1] }); cy -= 1; }
          else { ops.push({ type: 'delete', text: a[cx - 1] }); cx -= 1; }
        }
        while (cx > 0 && cy > 0) { ops.push({ type: 'equal', text: a[cx - 1] }); cx -= 1; cy -= 1; }
        while (cx > 0) { ops.push({ type: 'delete', text: a[cx - 1] }); cx -= 1; }
        while (cy > 0) { ops.push({ type: 'insert', text: b[cy - 1] }); cy -= 1; }
        return ops.reverse();
      }
    }
  }
  return [];
}

export function buildUnifiedDiff(oldLines, newLines, fileName, context = 3) {
  const ops = diffOperations(oldLines, newLines);
  let oldNo = 1;
  let newNo = 1;
  let addedLines = 0;
  let removedLines = 0;
  for (const op of ops) {
    op.oldNo = oldNo;
    op.newNo = newNo;
    if (op.type === 'equal') { oldNo += 1; newNo += 1; }
    else if (op.type === 'delete') { oldNo += 1; removedLines += 1; }
    else { newNo += 1; addedLines += 1; }
  }
  const changeIndexes = [];
  ops.forEach((op, index) => { if (op.type !== 'equal') changeIndexes.push(index); });
  if (!changeIndexes.length) return { text: '', addedLines: 0, removedLines: 0, hunks: 0 };
  const ranges = [];
  let start = Math.max(0, changeIndexes[0] - context);
  let end = Math.min(ops.length - 1, changeIndexes[0] + context);
  for (let i = 1; i < changeIndexes.length; i += 1) {
    const nextStart = Math.max(0, changeIndexes[i] - context);
    const nextEnd = Math.min(ops.length - 1, changeIndexes[i] + context);
    if (nextStart <= end + 1) end = Math.max(end, nextEnd);
    else { ranges.push([start, end]); start = nextStart; end = nextEnd; }
  }
  ranges.push([start, end]);
  const out = ['--- a/' + fileName, '+++ b/' + fileName];
  for (const [from, to] of ranges) {
    const slice = ops.slice(from, to + 1);
    const oldCount = slice.filter((op) => op.type !== 'insert').length;
    const newCount = slice.filter((op) => op.type !== 'delete').length;
    const oldStart = oldCount === 0 ? slice[0].oldNo - 1 : slice[0].oldNo;
    const newStart = newCount === 0 ? slice[0].newNo - 1 : slice[0].newNo;
    out.push('@@ -' + oldStart + ',' + oldCount + ' +' + newStart + ',' + newCount + ' @@');
    for (const op of slice) {
      if (op.type === 'equal') out.push(' ' + op.text);
      else if (op.type === 'delete') out.push('-' + op.text);
      else out.push('+' + op.text);
    }
  }
  return { text: out.join('\n') + '\n', addedLines, removedLines, hunks: ranges.length };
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

function assertUpdatable(target, template) {
  const src = target.existingSource;
  const name = target.name;
  if (template === 'report') {
    const header = new RegExp('^[ \\t]*REPORT[ \\t]+' + name + '[ \\t]*\\.', 'mi');
    if (!header.test(src)) throw new CliError('UNSAFE_UPDATE_TARGET', '既有源码中未找到与目标同名的 REPORT ' + name + '. 声明；无法确认目标，拒绝自动重建更新');
  } else {
    const definition = new RegExp('^[ \\t]*CLASS[ \\t]+' + name + '[ \\t]+DEFINITION\\b', 'mi');
    const implementation = new RegExp('^[ \\t]*CLASS[ \\t]+' + name + '[ \\t]+IMPLEMENTATION\\b', 'mi');
    if (!definition.test(src) || !implementation.test(src)) throw new CliError('UNSAFE_UPDATE_TARGET', '既有源码中未同时找到与目标同名的 CLASS ' + name + ' DEFINITION 与 IMPLEMENTATION 声明；无法确认目标，拒绝自动重建更新');
  }
  if (/^[ \t]*INCLUDE[ \t]+[A-Za-z0-9_/]+/mi.test(src)) throw new CliError('UNSAFE_UPDATE_TARGET', '既有源码包含 INCLUDE 语句；整文件重建会丢失包含结构，标记为不可自动更新');
}

export function analyzeAbapBuild(snapshot, { t, sha256 = '' } = {}) {
  if (typeof t !== 'function') throw new Error('abap-build 需要注入语言翻译函数 t');
  if (!isObj(snapshot)) snapFail('快照顶层必须是 JSON 对象');
  if (snapshot.schemaVersion !== ABAP_BUILD_SNAPSHOT_VERSION) throw new CliError('UNSUPPORTED_SNAPSHOT_VERSION', '仅支持 schemaVersion: 1 的构建计划快照');
  const meta = normalizeBuildMeta(snapshot.meta, sha256);
  const warnings = [];
  const warn = (code, context = {}) => {
    const key = 'abapBuild.warnings.' + code;
    warnings.push({ code, message: t(key, context), ...context });
  };
  const mode = snapshot.mode;
  if (!MODES.includes(mode)) snapFail("mode 必须是 'create-program' 或 'update-program'");
  const template = snapshot.template;
  if (!TEMPLATES.includes(template)) snapFail("template 必须是 'report' 或 'class'（alv-report 等其他模板未实现）");
  const target = normalizeTarget(snapshot.target, { mode, template });
  const paramNames = new Set();
  const parsedSpec = normalizeSpec(snapshot.spec, { template, paramNames });
  const requirements = textList(snapshot.requirements, 'requirements');
  const acceptanceCriteria = textList(snapshot.acceptanceCriteria, 'acceptanceCriteria');
  const spec = { ...parsedSpec, requirements, acceptanceCriteria };
  if (spec.authorityChecks.length === 0) warn('NO_AUTHORITY_CHECKS');
  if (acceptanceCriteria.length === 0) warn('NO_ACCEPTANCE_CRITERIA');

  if (mode === 'update-program') assertUpdatable(target, template);

  const model = { mode, template, target: { name: target.name, package: target.package, transport: target.transport, description: target.description }, spec };
  const generatedSource = generateAbapSource(model, t);
  const sourceBytes = Buffer.byteLength(generatedSource, 'utf8');
  if (sourceBytes > MAX_SOURCE_BYTES) snapFail('生成源码 UTF-8 长度 ' + sourceBytes + ' 字节超过上限 ' + MAX_SOURCE_BYTES + ' 字节；请缩减 spec 后重试');
  const sourceInfo = { bytes: sourceBytes, lines: countLines(generatedSource), sha256: sha256Hex(generatedSource) };

  let existingInfo = { provided: false, bytes: null, lines: null, sha256: null };
  let diff = { available: false, changed: false, addedLines: 0, removedLines: 0, hunks: 0, unified: '' };
  let state = 'offlineBuilt';
  if (mode === 'update-program') {
    existingInfo = { provided: true, bytes: Buffer.byteLength(target.existingSource, 'utf8'), lines: countLines(target.existingSource), sha256: sha256Hex(target.existingSource) };
    if (target.existingSource === generatedSource) {
      state = 'noChange';
      diff = { available: true, changed: false, addedLines: 0, removedLines: 0, hunks: 0, unified: '' };
      warn('NO_SOURCE_CHANGE');
    } else {
      const unified = buildUnifiedDiff(splitLines(target.existingSource), splitLines(generatedSource), target.name + '.abap');
      diff = { available: true, changed: true, addedLines: unified.addedLines, removedLines: unified.removedLines, hunks: unified.hunks, unified: unified.text };
      warn('UPDATE_REBUILDS_SOURCE');
    }
  }

  const stepCounts = { write: 0, message: 0, check: 0, call: 0, comment: 0 };
  for (const step of spec.steps) stepCounts[step.kind] += 1;
  const warningCodes = [...new Set(warnings.map((warning) => warning.code))];
  const reasonCodes = ['OFFLINE_BUILD_ONLY', ...warningCodes];
  const resultSummary = {
    mode,
    template,
    objectKind: target.kind,
    state,
    object: { name: target.name, package: target.package, transport: target.transport, description: target.description },
    source: sourceInfo,
    existing: existingInfo,
    diff: { available: diff.available, changed: diff.changed, addedLines: diff.addedLines, removedLines: diff.removedLines, hunks: diff.hunks },
    parameters: { total: spec.parameters.length, params: spec.parameters.filter((p) => p.kind === 'param').length, selectOptions: spec.parameters.filter((p) => p.kind === 'select-option').length },
    selects: spec.selects.length,
    authorityChecks: spec.authorityChecks.length,
    steps: { total: spec.steps.length, byKind: stepCounts },
    requirements: requirements.length,
    acceptanceCriteria: acceptanceCriteria.length,
    warnings: { total: warnings.length, codes: warningCodes },
    write: { intent: false, capability: 'unavailable', applied: false },
    reasonCodes,
  };
  let verdictKey = 'builtClean';
  if (state === 'noChange') verdictKey = 'noChange';
  else if (warnings.length > 0) verdictKey = 'built';
  const verdictKeyFull = 'abapBuild.verdict.' + verdictKey;
  const verdict = t(verdictKeyFull, { warnings: warnings.length, added: diff.addedLines, removed: diff.removedLines, hunks: diff.hunks });
  return {
    meta, mode, template,
    target: { name: target.name, kind: target.kind, package: target.package, transport: target.transport, description: target.description },
    spec, generatedSource, existingSource: target.existingSource, diff, warnings, resultSummary, verdict, tone: 'amber', state,
  };
}

function stepSummary(step, index, t) {
  const none = t('abapBuild.values.none');
  if (step.kind === 'write') {
    const parts = [];
    if (step.text) parts.push('「' + step.text + '」');
    if (step.value) parts.push(step.value);
    const items = parts.join(' + ') || none;
    if (step.loop) return t('abapBuild.stepSummary.writeLoop', { loop: step.loop, row: 'LS_OUT_' + index, items });
    return t('abapBuild.stepSummary.write', { items });
  }
  if (step.kind === 'message') return t('abapBuild.stepSummary.message', { type: step.type, text: step.text });
  if (step.kind === 'check') return t('abapBuild.stepSummary.check', { condition: step.condition, type: step.type, message: step.message });
  if (step.kind === 'call') {
    const exporting = step.exporting.map((item) => item.name + ' = ' + item.value).join('；') || none;
    const importing = step.importing.map((item) => item.name + ' = ' + item.target).join('；') || none;
    const exceptions = step.exceptions.join('、') || none;
    return t('abapBuild.stepSummary.call', { function: step.function, exporting, importing, exceptions });
  }
  return step.text;
}

export function buildAbapBuildReport(analysis, { t, generatedAt, language = 'zh-CN', reportId } = {}) {
  if (typeof t !== 'function') throw new Error('abap-build 需要注入语言翻译函数 t');
  if (!analysis || typeof analysis !== 'object') throw new Error('abap-build 需要分析结果');
  const a = analysis;
  const rs = a.resultSummary;
  const id = reportId || a.meta.id;
  if (!SAFE_ID.test(id)) throw new CliError('INVALID_ID', '报告 id 需为 2–64 位字母、数字、点、下划线或连字符，并以字母或数字开头');
  const target = a.target;
  const spec = a.spec;
  const sourceFileName = id + '-' + target.name + '.abap';
  const patchFileName = rs.diff.available && rs.diff.changed ? id + '-' + target.name + '.abap.patch' : null;
  const modeKey = 'abapBuild.modes.' + a.mode;
  const templateKey = 'abapBuild.templates.' + a.template;
  const modeLabel = t(modeKey);
  const templateLabel = t(templateKey);
  const transportLabel = target.transport || t('abapBuild.scope.transportLocal');
  let diffSummaryKey = 'create';
  if (a.mode === 'update-program') diffSummaryKey = rs.diff.changed ? 'changed' : 'noChange';
  const diffSummaryKeyFull = 'abapBuild.diffSummary.' + diffSummaryKey;
  const diffSummaryLabel = t(diffSummaryKeyFull, { added: rs.diff.addedLines, removed: rs.diff.removedLines, hunks: rs.diff.hunks });
  const summary = t('abapBuild.summary', {
    object: target.name, template: templateLabel, mode: modeLabel, package: target.package, transport: transportLabel,
    lines: rs.source.lines, bytes: rs.source.bytes, parameters: spec.parameters.length, selects: spec.selects.length,
    authorityChecks: spec.authorityChecks.length, steps: spec.steps.length, warnings: rs.warnings.total,
    diffSummary: diffSummaryLabel,
  });
  let diffKpiValue;
  let diffKpiNote;
  if (a.mode === 'create-program') {
    diffKpiValue = t('abapBuild.values.notApplicable');
    diffKpiNote = t('abapBuild.kpis.diff.createNote');
  } else if (rs.diff.changed) {
    diffKpiValue = t('abapBuild.kpis.diff.changedValue', { added: rs.diff.addedLines, removed: rs.diff.removedLines });
    diffKpiNote = t('abapBuild.kpis.diff.changedNote', { hunks: rs.diff.hunks });
  } else {
    diffKpiValue = t('abapBuild.values.noChange');
    diffKpiNote = t('abapBuild.kpis.diff.noChangeNote');
  }
  const kpis = [
    { label: t('abapBuild.kpis.mode.label'), value: modeLabel, note: t('abapBuild.kpis.mode.note') },
    { label: t('abapBuild.kpis.object.label'), value: target.name, note: t('abapBuild.kpis.object.note', { template: templateLabel, package: target.package }) },
    { label: t('abapBuild.kpis.sourceLines.label'), value: String(rs.source.lines), note: t('abapBuild.kpis.sourceLines.note', { bytes: rs.source.bytes, sha: rs.source.sha256.slice(0, 12) }) },
    { label: t('abapBuild.kpis.declared.label'), value: String(spec.steps.length), note: t('abapBuild.kpis.declared.note', { parameters: spec.parameters.length, selects: spec.selects.length, authorityChecks: spec.authorityChecks.length }) },
    { label: t('abapBuild.kpis.diff.label'), value: diffKpiValue, note: diffKpiNote },
    { label: t('abapBuild.kpis.warnings.label'), value: String(rs.warnings.total), note: t('abapBuild.kpis.warnings.note') },
  ];

  const objectKindKey = 'abapBuild.objectKinds.' + target.kind;
  const scopeRows = [
    [t('abapBuild.scope.mode'), modeLabel],
    [t('abapBuild.scope.template'), templateLabel],
    [t('abapBuild.scope.objectKind'), t(objectKindKey)],
    [t('abapBuild.scope.object'), { text: target.name, mono: true, nowrap: true }],
    [t('abapBuild.scope.package'), { text: target.package, mono: true, nowrap: true }],
    [t('abapBuild.scope.transport'), target.transport ? { text: target.transport, mono: true, nowrap: true } : t('abapBuild.scope.transportLocal')],
    [t('abapBuild.scope.description'), target.description || t('abapBuild.values.notProvided')],
    [t('abapBuild.scope.source'), t('abapBuild.scope.sourceValue', { lines: rs.source.lines, bytes: rs.source.bytes })],
    [t('abapBuild.scope.existing'), a.mode === 'create-program' ? t('abapBuild.scope.existingCreate') : t('abapBuild.scope.existingUpdate', { bytes: rs.existing.bytes, lines: rs.existing.lines, sha: rs.existing.sha256.slice(0, 12) })],
    [t('abapBuild.scope.diff'), a.mode === 'create-program' ? t('abapBuild.scope.diffCreate') : (rs.diff.changed ? t('abapBuild.scope.diffChanged', { added: rs.diff.addedLines, removed: rs.diff.removedLines, hunks: rs.diff.hunks }) : t('abapBuild.scope.diffNoChange'))],
  ];

  const parameterRows = spec.parameters.map((p) => {
    const kindKey = 'abapBuild.paramKinds.' + p.kind;
    return [
      { text: p.name, mono: true, nowrap: true },
      { text: p.type, mono: true },
      { badge: t(kindKey), tone: p.kind === 'select-option' ? 'purple' : 'blue' },
      p.label || t('abapBuild.values.none'),
    ];
  });
  const selectRows = spec.selects.map((sel, index) => [
    { text: '#' + (index + 1), mono: true },
    { text: sel.fields.includes('*') ? '*' : sel.fields.join(' '), mono: true },
    { text: sel.from, mono: true, nowrap: true },
    sel.where ? { text: sel.where, mono: true } : t('abapBuild.values.none'),
    { text: sel.into, mono: true, nowrap: true },
  ]);
  const authorityRows = spec.authorityChecks.map((check, index) => [
    { text: '#' + (index + 1), mono: true },
    { text: check.object, mono: true, nowrap: true },
    { text: check.field, mono: true, nowrap: true },
    { text: check.value, mono: true },
  ]);
  const stepItems = spec.steps.map((step, index) => {
    const kindKey = 'abapBuild.stepKinds.' + step.kind;
    return {
      title: t('abapBuild.steps.itemTitle', { index: index + 1 }),
      badge: t(kindKey),
      tone: 'blue',
      body: stepSummary(step, index + 1, t),
    };
  });
  const generatedItems = [{
    title: sourceFileName,
    badge: t('abapBuild.sourceBadge'),
    tone: 'blue',
    body: t('abapBuild.generatedSourceNote', { file: sourceFileName, lines: rs.source.lines, bytes: rs.source.bytes }),
    code: a.generatedSource,
  }];
  const diffItems = [];
  if (a.mode === 'update-program' && rs.diff.changed) {
    diffItems.push({
      title: patchFileName,
      badge: t('abapBuild.diffBadge'),
      tone: 'amber',
      body: t('abapBuild.sourceDiffNote', { file: patchFileName, added: rs.diff.addedLines, removed: rs.diff.removedLines, hunks: rs.diff.hunks }),
      code: a.diff.unified,
    });
  }
  const requirementItems = spec.requirements.map((text, index) => ({ title: t('abapBuild.listItem', { index: index + 1, text }), badge: t('abapBuild.requirementBadge'), tone: 'blue' }));
  const acceptanceItems = spec.acceptanceCriteria.map((text, index) => ({ title: t('abapBuild.listItem', { index: index + 1, text }), badge: t('abapBuild.acceptanceBadge'), tone: 'green' }));
  const checklistKeys = ['review', 'atc', 'transport', 'preview', 'readback'];
  const checklistRows = checklistKeys.map((key) => {
    const unavailable = key === 'preview' || key === 'readback';
    const itemKey = 'abapBuild.checklist.items.' + key + '.item';
    const requirementKey = 'abapBuild.checklist.items.' + key + '.requirement';
    return [
      t(itemKey),
      t(requirementKey),
      { badge: t(unavailable ? 'abapBuild.checklist.status.unavailable' : 'abapBuild.checklist.status.notExecuted'), tone: unavailable ? 'red' : 'gray' },
    ];
  });
  const warningItems = a.warnings.map((warning) => ({ title: warning.code, badge: t('abapBuild.warningBadge'), tone: 'amber', body: warning.message }));

  const sections = [
    {
      id: 'scope', kind: 'table', title: t('abapBuild.sections.scope.title'), description: t('abapBuild.sections.scope.description'),
      emptyText: t('abapBuild.sections.scope.empty'),
      columns: [{ label: t('abapBuild.columns.scopeItem') }, { label: t('abapBuild.columns.scopeValue') }],
      rows: scopeRows,
    },
    {
      id: 'parameters', kind: 'table', title: t('abapBuild.sections.parameters.title'), description: t('abapBuild.sections.parameters.description'),
      emptyText: t('abapBuild.sections.parameters.empty'),
      columns: [{ label: t('abapBuild.columns.paramName') }, { label: t('abapBuild.columns.paramType') }, { label: t('abapBuild.columns.paramKind') }, { label: t('abapBuild.columns.paramLabel') }],
      rows: parameterRows,
    },
    {
      id: 'selects', kind: 'table', title: t('abapBuild.sections.selects.title'), description: t('abapBuild.sections.selects.description'),
      emptyText: t('abapBuild.sections.selects.empty'),
      columns: [{ label: t('abapBuild.columns.index') }, { label: t('abapBuild.columns.selectFields') }, { label: t('abapBuild.columns.selectFrom') }, { label: t('abapBuild.columns.selectWhere') }, { label: t('abapBuild.columns.selectInto') }],
      rows: selectRows,
    },
    {
      id: 'authorityChecks', kind: 'table', title: t('abapBuild.sections.authorityChecks.title'), description: t('abapBuild.sections.authorityChecks.description'),
      emptyText: t('abapBuild.sections.authorityChecks.empty'),
      columns: [{ label: t('abapBuild.columns.index') }, { label: t('abapBuild.columns.authObject') }, { label: t('abapBuild.columns.authField') }, { label: t('abapBuild.columns.authValue') }],
      rows: authorityRows,
    },
    {
      id: 'steps', kind: 'list', title: t('abapBuild.sections.steps.title'), description: t('abapBuild.sections.steps.description'),
      emptyText: t('abapBuild.sections.steps.empty'), items: stepItems,
    },
    {
      id: 'generatedSource', kind: 'list', title: t('abapBuild.sections.generatedSource.title'), description: t('abapBuild.sections.generatedSource.description'),
      emptyText: t('abapBuild.sections.generatedSource.empty'), items: generatedItems,
    },
    {
      id: 'sourceDiff', kind: 'list', title: t('abapBuild.sections.sourceDiff.title'), description: t('abapBuild.sections.sourceDiff.description'),
      emptyText: a.mode === 'update-program' ? t('abapBuild.sections.sourceDiff.emptyNoChange') : t('abapBuild.sections.sourceDiff.emptyCreate'),
      items: diffItems,
    },
    {
      id: 'requirements', kind: 'list', title: t('abapBuild.sections.requirements.title'), description: t('abapBuild.sections.requirements.description'),
      emptyText: t('abapBuild.sections.requirements.empty'), items: requirementItems,
    },
    {
      id: 'acceptance', kind: 'list', title: t('abapBuild.sections.acceptance.title'), description: t('abapBuild.sections.acceptance.description'),
      emptyText: t('abapBuild.sections.acceptance.empty'), items: acceptanceItems,
    },
    {
      id: 'checklist', kind: 'table', title: t('abapBuild.sections.checklist.title'), description: t('abapBuild.sections.checklist.description'),
      emptyText: t('abapBuild.sections.checklist.empty'),
      columns: [{ label: t('abapBuild.columns.checkItem') }, { label: t('abapBuild.columns.checkRequirement') }, { label: t('abapBuild.columns.checkStatus') }],
      rows: checklistRows,
    },
    {
      id: 'warnings', kind: 'list', title: t('abapBuild.sections.warnings.title'), description: t('abapBuild.sections.warnings.description'),
      emptyText: t('abapBuild.sections.warnings.empty'), items: warningItems,
    },
    {
      id: 'writeGate', kind: 'paragraph', title: t('abapBuild.sections.writeGate.title'), description: t('abapBuild.sections.writeGate.description'),
      emptyText: t('abapBuild.sections.writeGate.empty'),
      paragraphs: [t('abapBuild.writeGate.paragraph1'), t('abapBuild.writeGate.paragraph2'), t('abapBuild.writeGate.paragraph3')],
    },
  ];
  const notices = [
    t('abapBuild.notices.offlineOnly'), t('abapBuild.notices.notActivated'), t('abapBuild.notices.reviewRequired'),
    t('abapBuild.notices.writeGate'), t('abapBuild.notices.limits'), t('abapBuild.notices.noFabrication'),
  ];
  return {
    kind: ABAP_BUILD_KIND,
    id,
    title: t('abapBuild.reportTitle'),
    subtitle: t('abapBuild.subtitle'),
    verdict: a.verdict,
    tone: a.tone,
    language,
    generatedAt,
    summary,
    kpis,
    sections,
    notices,
    snapshot: a.meta,
    build: {
      mode: a.mode,
      template: a.template,
      objectKind: target.kind,
      state: a.state,
      target: { name: target.name, package: target.package, transport: target.transport, description: target.description },
      sourceFileName,
      patchFileName,
      generatedSource: a.generatedSource,
      diff: { ...a.diff },
      writeGate: rs.write,
    },
    spec,
    warnings: a.warnings,
    resultSummary: rs,
  };
}
