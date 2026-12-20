import { CliError } from './report-cli.mjs';

const K_MANUAL_WARNINGS = 'abapDocs.manual.warnings';

export const ABAP_MANUAL_VERSION = '0.6.0';
export const ABAP_DOC_SNAPSHOT_VERSION = 1;
export const SAFE_REPORT_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$/;
export const MANUAL_WARNING_CODES = ['NO_PREREQUISITES_PROVIDED', 'NO_FIELDS_PROVIDED', 'NO_OUTPUTS_PROVIDED', 'NO_MESSAGES_PROVIDED', 'NO_NOTES_PROVIDED', 'NO_CONTACTS_PROVIDED', 'AUDIENCE_NOT_PROVIDED', 'STEP_EXPECTED_MISSING', 'STEP_FIELD_UNDEFINED'];

function isObj(value) { return Boolean(value) && typeof value === 'object' && !Array.isArray(value); }
function fail(code, message) { throw new CliError(code, message); }
function collapse(text) { return String(text).replace(/\s+/g, ' ').trim(); }
function checkKeys(obj, allowed, where) {
  for (const key of Object.keys(obj)) {
    if (!allowed.includes(key)) fail('UNKNOWN_FIELD', where + ' 存在未知字段: ' + key + '（允许字段: ' + allowed.join(', ') + '）');
  }
}
function hasControl(text) { return /[\u0000-\u001f\u007f]/.test(text); }
function reqText(value, where, code, max) {
  if (typeof value !== 'string' || !value.trim()) fail(code, where + ' 必填且必须是非空字符串');
  const text = value.trim();
  if (text.length > max) fail(code, where + ' 过长（最多 ' + max + ' 字符）');
  if (hasControl(text)) fail(code, where + ' 不能包含控制字符');
  return text;
}
function optText(value, where, code, max) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string' || !value.trim()) fail(code, where + ' 提供时必须是非空字符串');
  const text = value.trim();
  if (text.length > max) fail(code, where + ' 过长（最多 ' + max + ' 字符）');
  if (hasControl(text)) fail(code, where + ' 不能包含控制字符');
  return text;
}
function safeProgramName(value, where, code) {
  if (typeof value !== 'string' || !value.trim()) fail(code, where + ' 必须是非空程序名（1–80 位字母、数字、下划线或斜杠，可带 /命名空间/）');
  const name = value.trim();
  if (name.length > 80 || !/^(?:\/[A-Za-z0-9_]+\/)?[A-Za-z0-9_\/]+$/.test(name) || name.endsWith('/')) {
    fail(code, where + ' 需为 1–80 位字母、数字、下划线或斜杠（可带 /命名空间/）');
  }
  return name;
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
function stringArray(value, where, maxItems, maxLen) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) fail('INVALID_SNAPSHOT', where + ' 必须是字符串数组');
  if (value.length > maxItems) fail('INVALID_SNAPSHOT', where + ' 最多 ' + maxItems + ' 项');
  return value.map((item, i) => {
    if (typeof item !== 'string' || !item.trim()) fail('INVALID_SNAPSHOT', where + '[' + i + '] 必须是非空字符串');
    const text = item.trim();
    if (text.length > maxLen) fail('INVALID_SNAPSHOT', where + '[' + i + '] 过长（最多 ' + maxLen + ' 字符）');
    if (hasControl(text)) fail('INVALID_SNAPSHOT', where + '[' + i + '] 不能包含控制字符');
    return text;
  });
}

export function analyzeAbapManual(snapshot, { t, sha256 = '' } = {}) {
  if (typeof t !== 'function') throw new Error('abap-to-manual 需要注入语言翻译函数 t');
  if (!isObj(snapshot)) fail('INVALID_SNAPSHOT', '快照顶层必须是 JSON 对象');
  if (snapshot.schemaVersion !== ABAP_DOC_SNAPSHOT_VERSION) fail('UNSUPPORTED_SNAPSHOT_VERSION', '仅支持 schemaVersion: 1 的用户手册事实快照');
  checkKeys(snapshot, ['schemaVersion', 'meta', 'program', 'prerequisites', 'roles', 'fields', 'steps', 'outputs', 'messages', 'errors', 'notes', 'contacts'], '顶层');
  const meta = normalizeMeta(snapshot.meta);
  if (!isObj(snapshot.program)) fail('INVALID_PROGRAM', 'program 必须是对象');
  const rawP = snapshot.program;
  checkKeys(rawP, ['name', 'title', 'purpose', 'audience', 'relatedSpecProgram'], 'program');
  if (!Object.prototype.hasOwnProperty.call(rawP, 'name')) fail('INVALID_PROGRAM', 'program.name 必填');
  const program = {
    name: safeProgramName(rawP.name, 'program.name', 'INVALID_PROGRAM'),
    title: reqText(rawP.title, 'program.title', 'INVALID_PROGRAM', 200),
    purpose: reqText(rawP.purpose, 'program.purpose', 'INVALID_PROGRAM', 2000),
    audience: optText(rawP.audience, 'program.audience', 'INVALID_PROGRAM', 500),
    relatedSpecProgram: optText(rawP.relatedSpecProgram, 'program.relatedSpecProgram', 'INVALID_PROGRAM', 80),
  };
  if (program.relatedSpecProgram !== null) program.relatedSpecProgram = safeProgramName(program.relatedSpecProgram, 'program.relatedSpecProgram', 'INVALID_PROGRAM');
  const prerequisites = stringArray(snapshot.prerequisites, 'prerequisites', 50, 500);
  const roles = stringArray(snapshot.roles, 'roles', 30, 100);
  const outputs = stringArray(snapshot.outputs, 'outputs', 50, 500);
  const notes = stringArray(snapshot.notes, 'notes', 50, 1000);

  const rawFields = snapshot.fields;
  if (rawFields !== undefined && rawFields !== null && !Array.isArray(rawFields)) fail('INVALID_SNAPSHOT', 'fields 必须是数组');
  const fields = [];
  const fieldIndex = new Map();
  if (Array.isArray(rawFields) && rawFields.length > 300) fail('INVALID_FIELD', 'fields 最多 300 项');
  for (const [i, raw] of (rawFields || []).entries()) {
    const where = 'fields[' + i + ']';
    if (!isObj(raw)) fail('INVALID_FIELD', where + ' 必须是对象');
    checkKeys(raw, ['name', 'label', 'required', 'help', 'type'], where);
    const name = reqText(raw.name, where + '.name', 'INVALID_FIELD', 80);
    if (fieldIndex.has(name.toLowerCase())) fail('DUPLICATE_FIELD', 'fields 出现重复字段名（不区分大小写）: ' + name);
    const label = reqText(raw.label, where + '.label', 'INVALID_FIELD', 120);
    let required = null;
    if (raw.required !== undefined && raw.required !== null) {
      if (typeof raw.required !== 'boolean') fail('INVALID_FIELD', where + '.required 必须是布尔值');
      required = raw.required;
    }
    const help = optText(raw.help, where + '.help', 'INVALID_FIELD', 1000);
    const type = optText(raw.type, where + '.type', 'INVALID_FIELD', 100);
    const rec = { name, label, required, help, type };
    fields.push(rec);
    fieldIndex.set(name.toLowerCase(), rec);
  }
  if (snapshot.steps === undefined || snapshot.steps === null) fail('NO_STEPS', 'steps 必填且必须是非空数组；本工具不得编造操作步骤');
  if (!Array.isArray(snapshot.steps)) fail('INVALID_STEP', 'steps 必须是数组');
  if (snapshot.steps.length === 0) fail('NO_STEPS', 'steps 不能为空数组；本工具不得编造操作步骤');
  if (snapshot.steps.length > 200) fail('INVALID_STEP', 'steps 最多 200 步');
  const steps = [];
  const seenStepIds = new Map();
  for (const [i, raw] of snapshot.steps.entries()) {
    const where = 'steps[' + i + ']';
    if (!isObj(raw)) fail('INVALID_STEP', where + ' 必须是对象');
    checkKeys(raw, ['id', 'title', 'instruction', 'expected', 'screen', 'fields'], where);
    let id = null;
    if (raw.id !== undefined && raw.id !== null) {
      if (typeof raw.id !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,31}$/.test(raw.id.trim())) {
        fail('INVALID_STEP', where + '.id 需为 1–32 位字母、数字、点、下划线或连字符，且以字母或数字开头');
      }
      id = raw.id.trim();
      const key = id.toLowerCase();
      if (seenStepIds.has(key)) fail('DUPLICATE_STEP_ID', 'steps 出现重复步骤 ID（不区分大小写）: ' + id);
      seenStepIds.set(key, true);
    }
    const title = reqText(raw.title, where + '.title', 'INVALID_STEP', 200);
    const instruction = reqText(raw.instruction, where + '.instruction', 'INVALID_STEP', 4000);
    const expected = optText(raw.expected, where + '.expected', 'INVALID_STEP', 1000);
    const screen = optText(raw.screen, where + '.screen', 'INVALID_STEP', 1000);
    const refFields = [];
    if (raw.fields !== undefined && raw.fields !== null) {
      if (!Array.isArray(raw.fields)) fail('INVALID_STEP', where + '.fields 必须是字段名数组');
      if (raw.fields.length > 30) fail('INVALID_STEP', where + '.fields 最多 30 项');
      for (const [fi, fn] of raw.fields.entries()) {
        if (typeof fn !== 'string' || !fn.trim()) fail('INVALID_STEP', where + '.fields[' + fi + '] 必须是非空字符串');
        const f = fn.trim();
        if (f.length > 80) fail('INVALID_STEP', where + '.fields[' + fi + '] 过长（最多 80 字符）');
        if (!refFields.includes(f)) refFields.push(f);
      }
    }
    steps.push({ order: i + 1, id, key: id || 'S' + (i + 1), title, instruction, expected, screen, fields: refFields });
  }

  const hasMessages = Object.prototype.hasOwnProperty.call(snapshot, 'messages') && snapshot.messages !== undefined;
  const hasErrors = Object.prototype.hasOwnProperty.call(snapshot, 'errors') && snapshot.errors !== undefined;
  if (hasMessages && hasErrors) fail('INVALID_SNAPSHOT', 'messages 与 errors 只能提供一种写法（同一字段的别名）');
  const rawMessages = hasMessages ? snapshot.messages : (hasErrors ? snapshot.errors : []);
  if (!Array.isArray(rawMessages)) fail('INVALID_MESSAGE', 'messages/errors 必须是数组');
  if (rawMessages.length > 100) fail('INVALID_MESSAGE', 'messages/errors 最多 100 项');
  const messages = [];
  for (const [i, raw] of rawMessages.entries()) {
    const where = (hasMessages ? 'messages' : 'errors') + '[' + i + ']';
    if (!isObj(raw)) fail('INVALID_MESSAGE', where + ' 必须是对象');
    checkKeys(raw, ['code', 'text', 'meaning', 'cause', 'action'], where);
    messages.push({
      code: optText(raw.code, where + '.code', 'INVALID_MESSAGE', 40),
      text: reqText(raw.text, where + '.text', 'INVALID_MESSAGE', 500),
      meaning: reqText(raw.meaning, where + '.meaning', 'INVALID_MESSAGE', 500),
      cause: optText(raw.cause, where + '.cause', 'INVALID_MESSAGE', 1000),
      action: optText(raw.action, where + '.action', 'INVALID_MESSAGE', 1000),
    });
  }

  const rawContacts = snapshot.contacts;
  if (rawContacts !== undefined && rawContacts !== null && !Array.isArray(rawContacts)) fail('INVALID_CONTACT', 'contacts 必须是数组');
  if (Array.isArray(rawContacts) && rawContacts.length > 30) fail('INVALID_CONTACT', 'contacts 最多 30 项');
  const contacts = [];
  for (const [i, raw] of (rawContacts || []).entries()) {
    const where = 'contacts[' + i + ']';
    if (!isObj(raw)) fail('INVALID_CONTACT', where + ' 必须是对象');
    checkKeys(raw, ['name', 'role', 'contact'], where);
    contacts.push({
      name: reqText(raw.name, where + '.name', 'INVALID_CONTACT', 100),
      role: optText(raw.role, where + '.role', 'INVALID_CONTACT', 100),
      contact: optText(raw.contact, where + '.contact', 'INVALID_CONTACT', 200),
    });
  }

  const warnings = [];
  const addWarning = (code, vars = {}, extra = {}) => warnings.push({ code, message: t(K_MANUAL_WARNINGS + '.' + code, vars), ...extra });
  if (!program.audience) addWarning('AUDIENCE_NOT_PROVIDED', {});
  if (prerequisites.length === 0) addWarning('NO_PREREQUISITES_PROVIDED', {});
  if (fields.length === 0) addWarning('NO_FIELDS_PROVIDED', {});
  if (outputs.length === 0) addWarning('NO_OUTPUTS_PROVIDED', {});
  if (messages.length === 0) addWarning('NO_MESSAGES_PROVIDED', {});
  if (notes.length === 0) addWarning('NO_NOTES_PROVIDED', {});
  if (contacts.length === 0) addWarning('NO_CONTACTS_PROVIDED', {});
  let missingFieldRefs = 0;
  let referencedFields = 0;
  for (const step of steps) {
    if (step.expected === null) addWarning('STEP_EXPECTED_MISSING', { order: step.order, stepId: step.key, title: step.title }, { stepId: step.key, order: step.order });
    for (const fieldName of step.fields) {
      referencedFields += 1;
      if (!fieldIndex.has(fieldName.toLowerCase())) {
        missingFieldRefs += 1;
        addWarning('STEP_FIELD_UNDEFINED', { order: step.order, stepId: step.key, field: fieldName }, { stepId: step.key, order: step.order, field: fieldName });
      }
    }
  }
  const codes = [...new Set(warnings.map((w) => w.code))];
  const requiredFields = fields.filter((f) => f.required === true).length;
  const optionalFields = fields.filter((f) => f.required === false).length;
  const unspecifiedFields = fields.filter((f) => f.required === null).length;
  const resultSummary = {
    program: { name: program.name, title: program.title, audienceProvided: Boolean(program.audience), relatedSpecProgram: program.relatedSpecProgram },
    prerequisites: prerequisites.length, roles: roles.length,
    fields: { total: fields.length, required: requiredFields, optional: optionalFields, unspecified: unspecifiedFields, withHelp: fields.filter((f) => f.help !== null).length },
    steps: { total: steps.length, withExpected: steps.filter((s) => s.expected !== null).length, withScreen: steps.filter((s) => s.screen !== null).length, withFields: steps.filter((s) => s.fields.length > 0).length, referencedFields, missingFieldRefs },
    outputs: outputs.length, messages: messages.length, notes: notes.length, contacts: contacts.length,
    warnings: { total: warnings.length, codes },
    completeness: warnings.length === 0 ? 'complete' : 'partial',
  };
  const tone = warnings.length === 0 ? 'green' : 'amber';
  const verdict = warnings.length === 0 ? t('abapDocs.manual.verdict.complete') : t('abapDocs.manual.verdict.partial', { warnings: warnings.length });
  return {
    meta: { ...meta, sha256 }, program, prerequisites, roles, fields, steps, outputs, messages, notes, contacts,
    warnings, resultSummary, tone, verdict,
  };
}

export function buildAbapManualReport(analysis, { t, sha256 = '', generatedAt = '', language = 'zh-CN', reportId } = {}) {
  if (typeof t !== 'function') throw new Error('abap-to-manual 需要注入语言翻译函数 t');
  const a = analysis;
  const id = reportId || a.meta.id;
  if (!SAFE_REPORT_ID.test(id)) fail('INVALID_ID', '报告 id 需为 2–64 位字母、数字、点、下划线或连字符，并以字母或数字开头');
  const dash = t('abapDocs.common.emptyValue');
  const notProvided = t('abapDocs.common.notProvided');
  const notSpecified = t('abapDocs.manual.notSpecified');
  const yes = t('abapDocs.common.yes');
  const no = t('abapDocs.common.no');
  const rs = a.resultSummary;
  const title = t('abapDocs.manual.reportTitle', { program: a.program.name });
  const subtitle = t('abapDocs.manual.subtitle', { title: a.program.title });
  const summary = t('abapDocs.manual.summary', {
    steps: rs.steps.total, fields: rs.fields.total, messages: rs.messages, prerequisites: rs.prerequisites,
    outputs: rs.outputs, notes: rs.notes, contacts: rs.contacts, warnings: rs.warnings.total,
  });
  const kpis = [
    { label: t('abapDocs.manual.kpis.steps.label'), value: String(rs.steps.total), note: t('abapDocs.manual.kpis.steps.note', { withExpected: rs.steps.withExpected, withScreen: rs.steps.withScreen }) },
    { label: t('abapDocs.manual.kpis.fields.label'), value: String(rs.fields.total), note: t('abapDocs.manual.kpis.fields.note', { required: rs.fields.required, unspecified: rs.fields.unspecified }) },
    { label: t('abapDocs.manual.kpis.messages.label'), value: String(rs.messages), note: t('abapDocs.manual.kpis.messages.note') },
    { label: t('abapDocs.manual.kpis.prerequisites.label'), value: String(rs.prerequisites), note: t('abapDocs.manual.kpis.prerequisites.note', { roles: rs.roles }) },
    { label: t('abapDocs.manual.kpis.warnings.label'), value: String(rs.warnings.total), note: t('abapDocs.manual.kpis.warnings.note') },
  ];
  const overviewRows = [
    [t('abapDocs.manual.overview.programName'), { text: a.program.name, mono: true }],
    [t('abapDocs.manual.overview.title'), a.program.title],
    [t('abapDocs.manual.overview.purpose'), a.program.purpose],
    [t('abapDocs.manual.overview.audience'), a.program.audience || notProvided],
    [t('abapDocs.manual.overview.roles'), a.roles.length ? a.roles.join('、') : notProvided],
    [t('abapDocs.manual.overview.relatedSpecProgram'), a.program.relatedSpecProgram ? { text: a.program.relatedSpecProgram, mono: true, sub: t('abapDocs.manual.overview.relatedSpecNote') } : notProvided],
  ];
  const prerequisiteItems = a.prerequisites.map((text, i) => ({ title: t('abapDocs.manual.prerequisites.itemTitle', { n: i + 1 }), body: text }));
  const fieldRows = a.fields.map((f) => [
    { text: f.name, mono: true, nowrap: true }, f.label,
    f.required === true ? yes : (f.required === false ? no : notSpecified),
    f.type || notProvided, f.help || notProvided,
  ]);
  const stepItems = a.steps.map((s) => {
    const bullets = [
      t('abapDocs.manual.steps.expectedLine', { value: s.expected || notProvided }),
      t('abapDocs.manual.steps.screenLine', { value: s.screen || notProvided }),
    ];
    const meta = [];
    if (s.id) meta.push({ label: t('abapDocs.manual.steps.idLabel'), value: s.id });
    if (s.fields.length) meta.push({ label: t('abapDocs.manual.steps.fieldsLabel'), value: s.fields.join(', ') });
    const item = {
      badge: t('abapDocs.manual.steps.badge', { n: s.order }), title: s.title, body: s.instruction, bullets,
    };
    if (meta.length) item.meta = meta;
    return item;
  });
  const outputItems = a.outputs.map((text, i) => ({ title: t('abapDocs.manual.outputs.itemTitle', { n: i + 1 }), body: text }));
  const messageRows = a.messages.map((m) => [
    m.code ? { text: m.code, mono: true, nowrap: true } : dash, m.text, m.meaning,
    m.cause || notProvided, m.action || notProvided,
  ]);
  const noteItems = a.notes.map((text, i) => ({ title: t('abapDocs.manual.notes.itemTitle', { n: i + 1 }), body: text }));
  const contactRows = a.contacts.map((c) => [c.name, c.role || notProvided, c.contact || notProvided]);
  const warningItems = a.warnings.map((w) => ({ title: w.code, badge: t('abapDocs.common.warning'), tone: 'amber', body: w.message }));
  const limitations = [
    t('abapDocs.manual.limitations.noSap'), t('abapDocs.manual.limitations.noUi'), t('abapDocs.manual.limitations.noDiscovery'),
    t('abapDocs.manual.limitations.noFabrication'), t('abapDocs.manual.limitations.snapshotOnly'), t('abapDocs.manual.limitations.notImplemented'),
  ];
  const sections = [
    { id: 'overview', kind: 'table', title: t('abapDocs.manual.sections.overview.title'), description: t('abapDocs.manual.sections.overview.description'), emptyText: '', columns: [{ label: t('abapDocs.manual.columns.item') }, { label: t('abapDocs.manual.columns.value') }], rows: overviewRows },
    { id: 'prerequisites', kind: 'list', title: t('abapDocs.manual.sections.prerequisites.title'), description: t('abapDocs.manual.sections.prerequisites.description'), emptyText: t('abapDocs.manual.sections.prerequisites.empty'), items: prerequisiteItems },
    { id: 'fields', kind: 'table', title: t('abapDocs.manual.sections.fields.title'), description: t('abapDocs.manual.sections.fields.description'), emptyText: t('abapDocs.manual.sections.fields.empty'), columns: [{ label: t('abapDocs.manual.columns.fieldName') }, { label: t('abapDocs.manual.columns.fieldLabel') }, { label: t('abapDocs.manual.columns.required') }, { label: t('abapDocs.manual.columns.fieldType') }, { label: t('abapDocs.manual.columns.fieldHelp') }], rows: fieldRows },
    { id: 'steps', kind: 'list', title: t('abapDocs.manual.sections.steps.title'), description: t('abapDocs.manual.sections.steps.description'), emptyText: t('abapDocs.manual.sections.steps.empty'), items: stepItems },
    { id: 'outputs', kind: 'list', title: t('abapDocs.manual.sections.outputs.title'), description: t('abapDocs.manual.sections.outputs.description'), emptyText: t('abapDocs.manual.sections.outputs.empty'), items: outputItems },
    { id: 'messages', kind: 'table', title: t('abapDocs.manual.sections.messages.title'), description: t('abapDocs.manual.sections.messages.description'), emptyText: t('abapDocs.manual.sections.messages.empty'), columns: [{ label: t('abapDocs.manual.columns.messageCode') }, { label: t('abapDocs.manual.columns.messageText') }, { label: t('abapDocs.manual.columns.messageMeaning') }, { label: t('abapDocs.manual.columns.messageCause') }, { label: t('abapDocs.manual.columns.messageAction') }], rows: messageRows },
    { id: 'notes', kind: 'list', title: t('abapDocs.manual.sections.notes.title'), description: t('abapDocs.manual.sections.notes.description'), emptyText: t('abapDocs.manual.sections.notes.empty'), items: noteItems },
    { id: 'contacts', kind: 'table', title: t('abapDocs.manual.sections.contacts.title'), description: t('abapDocs.manual.sections.contacts.description'), emptyText: t('abapDocs.manual.sections.contacts.empty'), columns: [{ label: t('abapDocs.manual.columns.contactName') }, { label: t('abapDocs.manual.columns.contactRole') }, { label: t('abapDocs.manual.columns.contactInfo') }], rows: contactRows },
    { id: 'limitations', kind: 'paragraph', title: t('abapDocs.manual.sections.limitations.title'), description: t('abapDocs.manual.sections.limitations.description'), emptyText: '', paragraphs: limitations },
    { id: 'warnings', kind: 'list', title: t('abapDocs.manual.sections.warnings.title'), description: t('abapDocs.manual.sections.warnings.description'), emptyText: t('abapDocs.manual.sections.warnings.empty'), items: warningItems },
  ];
  const notices = [
    t('abapDocs.manual.notices.readOnly'), t('abapDocs.manual.notices.sourceScope'), t('abapDocs.manual.notices.noFabrication'),
    t('abapDocs.manual.notices.toneMeaning'), t('abapDocs.manual.notices.privacy'), t('abapDocs.manual.notices.notImplemented'),
  ];
  if (a.meta.synthetic) notices.unshift(t('abapDocs.common.syntheticManual'));
  return {
    kind: 'abap-to-manual', id, title, subtitle, verdict: a.verdict, tone: a.tone, language, generatedAt,
    summary, kpis, sections, notices,
    snapshot: { ...a.meta, sha256: sha256 || a.meta.sha256 || '' },
    links: { specProgram: a.program.relatedSpecProgram },
    program: a.program, prerequisites: a.prerequisites, roles: a.roles, fields: a.fields, steps: a.steps,
    outputs: a.outputs, messages: a.messages, notes: a.notes, contacts: a.contacts, warnings: a.warnings,
    limitations, resultSummary: a.resultSummary,
  };
}
