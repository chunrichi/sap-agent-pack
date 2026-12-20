// doc-model.mjs — solution-docs v0.7.0 的输入快照校验、规范化模型、引用检查与质量/完整度模型。
// 只读消费显式 JSON 快照；不连接 SAP、不联网、不修改输入。所有错误在写产物/建 run 之前抛出。

export const DOC_VERSION = '0.7.0';
export const SCHEMA_VERSION = 1;
export const SAFE_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$/;
export const ENTITY_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
export const SNAPSHOT_MAX_BYTES = 2 * 1024 * 1024;

export const LIMITS = Object.freeze({
  requirements: 300, functions: 200, processes: 80, processSteps: 80, interfaces: 200, dataEntities: 300,
  configActivities: 100, configItems: 80, configTables: 30, configTableColumns: 60, configTableRows: 200, configTotalRows: 2000,
  configChanges: 300, baselineRows: 500, verificationSteps: 50,
  devObjects: 400, devStandards: 80, devBuildSequence: 200, devLayout: 80, devChecklists: 80,
  roles: 80, quickStart: 60, faq: 120, support: 30, glossary: 200,
  stakeholders: 60, milestones: 80, evidence: 200, openIssues: 100,
  archPrinciples: 40, contextSystems: 80, contextFlows: 200, layers: 30, layerComponents: 100, layerFlows: 200,
  decisions: 100, environments: 40, nonFunctional: 60, archRisks: 80,
  functionInputs: 40, functionOutputs: 30, functionLogic: 60, functionRules: 40, functionExceptions: 30,
  functionOwners: 30, functionActors: 30, functionTriggers: 30, functionPreconditions: 30, acceptanceCriteria: 30,
  relates: 200, interfaceFields: 200, interfaceNotes: 30, entityFields: 150, entityKeyFields: 60, entityRelationships: 50,
  devDependencies: 60, devObjectFunctions: 100, stringList: 40, shortList: 30,
});

export const STRING_LIMITS = Object.freeze({
  id: 64, code: 80, label: 200, title: 300, short: 600, text: 5000, long: 10000, note: 2000, step: 500,
});

export const REQUIREMENT_KINDS = Object.freeze(['business', 'functional', 'nonFunctional', 'constraint']);
export const REQUIREMENT_PRIORITIES = Object.freeze(['must', 'should', 'could']);
export const REQUIREMENT_STATUSES = Object.freeze(['proposed', 'approved', 'inProgress', 'done', 'deferred']);
export const FUNCTION_PRIORITIES = Object.freeze(['must', 'should', 'could']);
export const FUNCTION_STATUSES = Object.freeze(['proposed', 'approved', 'inProgress', 'done', 'deferred']);
export const ARCH_SYSTEM_KINDS = Object.freeze(['actor', 'channel', 'sap', 'external', 'data', 'platform']);
export const FLOW_DIRECTIONS = Object.freeze(['oneWay', 'twoWay']);
export const DECISION_STATUSES = Object.freeze(['proposed', 'accepted', 'superseded', 'rejected']);
export const INTERFACE_DIRECTIONS = Object.freeze(['inbound', 'outbound', 'bidirectional']);
export const ENTITY_TYPES = Object.freeze(['table', 'structure', 'view', 'dataElement', 'domain', 'entity']);
export const CONFIG_ACTIVITY_STATUSES = Object.freeze(['read', 'unavailable', 'notProvided']);
export const BASELINE_STATUSES = Object.freeze(['provided', 'notProvided', 'unavailable']);
export const RISK_LEVELS = Object.freeze(['low', 'medium', 'high']);
export const EVIDENCE_STATUSES = Object.freeze(['provided', 'missing', 'unverified']);
export const ISSUE_STATUSES = Object.freeze(['open', 'inProgress', 'closed']);
export const META_STATUSES = Object.freeze(['draft', 'inReview', 'approved', 'baseline', 'archived']);

export const WARNING_CODES = Object.freeze(['BROKEN_REFERENCE', 'DIAGRAM_TRUNCATED', 'DEPENDENCY_CYCLE', 'CONFIG_NOT_READ', 'EVIDENCE_GAP']);
export const GRADE_KEYS = Object.freeze({ complete: 'solutionDocs.grades.complete', partial: 'solutionDocs.grades.partial', draft: 'solutionDocs.grades.draft' });
export const GRADE_THRESHOLDS = Object.freeze({ complete: 80, partial: 50 });

// 六卷文档元数据：key 为机器键，fileKey 为产物文件名前缀（zh-CN）。
export const VOLUMES = Object.freeze([
  { key: 'architecture', fileKey: 'architecture-design-zh-CN', index: 1, accent: 'blue', diagram: 'architecture' },
  { key: 'functional', fileKey: 'functional-design-zh-CN', index: 2, accent: 'violet', diagram: null },
  { key: 'detail', fileKey: 'detail-design-zh-CN', index: 3, accent: 'teal', diagram: null },
  { key: 'development', fileKey: 'development-guide-zh-CN', index: 4, accent: 'amber', diagram: 'development' },
  { key: 'configuration', fileKey: 'configuration-guide-zh-CN', index: 5, accent: 'cyan', diagram: null },
  { key: 'user', fileKey: 'user-guide-zh-CN', index: 6, accent: 'rose', diagram: null },
]);
export const VOLUME_KEYS = Object.freeze(VOLUMES.map((v) => v.key));
export const VOLUME_BY_KEY = Object.freeze(Object.fromEntries(VOLUMES.map((v) => [v.key, v])));
export const DIAGRAM_FILES = Object.freeze({
  documentMap: 'diagrams/document-map.svg',
  architectureContext: 'diagrams/architecture-context.svg',
  architectureLayers: 'diagrams/architecture-layers.svg',
  functionalProcess: 'diagrams/functional-process.svg',
  developmentDependencies: 'diagrams/development-dependencies.svg',
});
export const DOCUMENT_FILES = Object.freeze({
  portalHtml: 'index.html', portalMd: 'index.md', manifest: 'manifest.json', knowledgeModel: 'knowledge-model.json',
});
export const TOTAL_OUTPUT_FILES = 27;

// 图表截断上限（HTML/SVG 截断展示，表格/JSON 保留全量）。
export const DIAGRAM_LIMITS = Object.freeze({
  docMapVolumes: 6,
  contextSystems: 24, contextFlows: 14,
  layerBands: 8, layerComponentsPerBand: 8, layerComponentsTotal: 36,
  processBands: 4, processStepsPerBand: 10,
  devNodes: 24, devEdges: 36,
});

const CONTEXT_KIND_LABEL_KEYS = Object.freeze({
  actor: 'solutionDocs.enums.systemKind.actor', channel: 'solutionDocs.enums.systemKind.channel', sap: 'solutionDocs.enums.systemKind.sap',
  external: 'solutionDocs.enums.systemKind.external', data: 'solutionDocs.enums.systemKind.data', platform: 'solutionDocs.enums.systemKind.platform',
});
export const SYSTEM_KIND_LABEL_KEYS = CONTEXT_KIND_LABEL_KEYS;

export function fail(code, message) { throw new Error(code + ': ' + message); }
function isObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
function has(v) { return v !== undefined && v !== null; }
function isScalar(v) { return v === null || typeof v === 'string' || typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v)); }
function cleanText(value, path, max, { multiline = true, code = 'INVALID_FIELD' } = {}) {
  if (typeof value !== 'string') fail(code, path + ' 必须是字符串');
  const text = value.replace(/\r\n?/g, '\n').trim();
  if (!text) fail(code, path + ' 不能为空');
  if (text.length > max) fail('LIMIT_EXCEEDED', path + ' 超过字符串上限 ' + max + ' 字符');
  for (const ch of text) {
    const c = ch.codePointAt(0);
    if (c < 0x20 && c !== 0x0a && c !== 0x09) fail(code, path + ' 含非法控制字符');
    if (!multiline && (c === 0x0a || c === 0x09)) fail(code, path + ' 不能包含换行/制表符');
  }
  return text;
}
function optString(obj, key, path, max, { multiline = true, code = 'INVALID_FIELD' } = {}) {
  if (!has(obj[key])) return null;
  return cleanText(obj[key], path + '.' + key, max, { multiline, code });
}
function reqString(obj, key, path, max, { multiline = false, code = 'INVALID_FIELD' } = {}) {
  if (!has(obj[key])) fail(code, path + '.' + key + ' 为必填字符串');
  return cleanText(obj[key], path + '.' + key, max, { multiline, code });
}
function optBool(obj, key, path, code = 'INVALID_FIELD') {
  if (!has(obj[key])) return null;
  if (typeof obj[key] !== 'boolean') fail(code, path + '.' + key + ' 必须是布尔值');
  return obj[key];
}
function optScalarText(obj, key, path, max, code = 'INVALID_FIELD') {
  if (!has(obj[key])) return null;
  const v = obj[key];
  if (typeof v === 'string') return cleanText(v, path + '.' + key, max, { multiline: false, code });
  if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  fail(code, path + '.' + key + ' 必须是标量（字符串/有限数字/布尔）');
}
function reqEnum(obj, key, path, allowed, code = 'INVALID_ENUM') {
  if (!has(obj[key])) fail(code, path + '.' + key + ' 为必填枚举值');
  if (typeof obj[key] !== 'string' || !allowed.includes(obj[key])) fail(code, path + '.' + key + ' 非法枚举值: ' + String(obj[key]) + '（允许 ' + allowed.join('|') + '）');
  return obj[key];
}
function optEnum(obj, key, path, allowed, code = 'INVALID_ENUM') {
  if (!has(obj[key])) return null;
  if (typeof obj[key] !== 'string' || !allowed.includes(obj[key])) fail(code, path + '.' + key + ' 非法枚举值: ' + String(obj[key]) + '（允许 ' + allowed.join('|') + '）');
  return obj[key];
}
function listField(obj, key, path, { maxItems = 100, maxLen = STRING_LIMITS.short, multiline = false, code = 'INVALID_FIELD' } = {}) {
  if (!has(obj[key])) return [];
  const v = obj[key];
  if (!Array.isArray(v)) fail(code, path + '.' + key + ' 必须是字符串数组');
  if (v.length > maxItems) fail('LIMIT_EXCEEDED', path + '.' + key + ' 超过数组上限 ' + maxItems + ' 项');
  const out = [];
  const seen = new Set();
  v.forEach((item, i) => {
    const text = cleanText(item, path + '.' + key + '[' + i + ']', maxLen, { multiline, code });
    if (!seen.has(text)) { seen.add(text); out.push(text); }
  });
  return out;
}
function optObject(obj, key, path, code) {
  if (!has(obj[key])) return null;
  if (!isObj(obj[key])) fail(code, path + '.' + key + ' 必须是对象');
  return obj[key];
}
function arrayField(obj, key, path, maxItems, code, { required = false } = {}) {
  if (!has(obj[key])) {
    if (required) fail(code, path + '.' + key + ' 为必填数组');
    return [];
  }
  if (!Array.isArray(obj[key])) fail(code, path + '.' + key + ' 必须是数组');
  if (obj[key].length > maxItems) fail('LIMIT_EXCEEDED', path + '.' + key + ' 超过上限 ' + maxItems + ' 项');
  return obj[key];
}
function checkIdValue(value, path, code) {
  if (typeof value !== 'string' || !ENTITY_ID_RE.test(value)) fail(code, path + ' 需为 1–64 位字母、数字、点、下划线或连字符，并以字母或数字开头');
  return value;
}
function checkId(obj, key, path, code) {
  if (!has(obj[key])) fail(code, path + '.' + key + ' 为必填 ID');
  return checkIdValue(obj[key], path + '.' + key, code);
}
function optId(obj, key, path, code) {
  if (!has(obj[key])) return null;
  return checkIdValue(obj[key], path + '.' + key, code);
}
function uniquePush(map, id, path, code) {
  if (map.has(id)) fail(code, path + ' 出现重复 ID: ' + id);
  map.set(id, true);
}

/* ------------------------------ meta / project ------------------------------ */

function normalizeMeta(meta, rawBytes) {
  const code = 'INVALID_SNAPSHOT_META';
  if (!isObj(meta)) fail(code, '快照缺少 meta 对象');
  if (typeof meta.id !== 'string' || !SAFE_ID_RE.test(meta.id)) fail(code, 'meta.id 需为 2–64 位字母、数字、点、下划线或连字符，并以字母或数字开头');
  if (typeof meta.synthetic !== 'boolean') fail(code, 'meta.synthetic 必须显式填写 true 或 false');
  const capturedAt = reqString(meta, 'capturedAt', 'meta', 100, { multiline: false, code });
  const source = reqString(meta, 'source', 'meta', 600, { multiline: false, code });
  let system = null;
  if (has(meta.system)) {
    if (typeof meta.system === 'string') system = cleanText(meta.system, 'meta.system', 500, { multiline: false, code });
    else if (isObj(meta.system)) {
      const keys = Object.keys(meta.system);
      if (keys.length > 20) fail('LIMIT_EXCEEDED', 'meta.system 字段过多');
      system = {};
      for (const k of keys) {
        if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(k)) fail(code, 'meta.system 键名非法: ' + k);
        const v = meta.system[k];
        if (typeof v === 'string') system[k] = cleanText(v, 'meta.system.' + k, 200, { multiline: false, code });
        else if (typeof v === 'number' && Number.isFinite(v)) system[k] = String(v);
        else if (typeof v === 'boolean') system[k] = v ? 'true' : 'false';
        else fail(code, 'meta.system.' + k + ' 必须是字符串、有限数字或布尔');
      }
    } else fail(code, 'meta.system 必须是字符串或对象');
  }
  let asOf = null;
  if (has(meta.asOf)) {
    if (typeof meta.asOf !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(meta.asOf)) fail(code, 'meta.asOf 必须是 YYYY-MM-DD 日期');
    const [y, m, d] = meta.asOf.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) fail(code, 'meta.asOf 不是有效日期');
    asOf = meta.asOf;
  }
  return {
    id: meta.id, synthetic: meta.synthetic, capturedAt, source, system, asOf,
    title: optString(meta, 'title', 'meta', 300, { multiline: false, code }),
    subtitle: optString(meta, 'subtitle', 'meta', 400, { multiline: false, code }),
    version: optString(meta, 'version', 'meta', 80, { multiline: false, code }),
    status: optEnum(meta, 'status', 'meta', META_STATUSES, 'INVALID_ENUM'),
    rawBytes,
  };
}

function normalizeProject(project) {
  if (!isObj(project)) fail('INVALID_PROJECT', '快照缺少 project 对象');
  const p = 'project';
  const out = {
    name: reqString(project, 'name', p, STRING_LIMITS.label, { code: 'INVALID_PROJECT' }),
    code: optString(project, 'code', p, 80, { multiline: false, code: 'INVALID_PROJECT' }),
    type: optString(project, 'type', p, 120, { multiline: false, code: 'INVALID_PROJECT' }),
    description: optString(project, 'description', p, STRING_LIMITS.long, { code: 'INVALID_PROJECT' }),
    businessContext: optString(project, 'businessContext', p, STRING_LIMITS.text, { code: 'INVALID_PROJECT' }),
    vision: optString(project, 'vision', p, STRING_LIMITS.text, { code: 'INVALID_PROJECT' }),
    goals: listField(project, 'goals', p, { maxItems: LIMITS.stringList, maxLen: STRING_LIMITS.short, code: 'INVALID_PROJECT' }),
    scopeIn: listField(project, 'scopeIn', p, { maxItems: LIMITS.stringList, maxLen: STRING_LIMITS.short, code: 'INVALID_PROJECT' }),
    scopeOut: listField(project, 'scopeOut', p, { maxItems: LIMITS.stringList, maxLen: STRING_LIMITS.short, code: 'INVALID_PROJECT' }),
    constraints: listField(project, 'constraints', p, { maxItems: LIMITS.stringList, maxLen: STRING_LIMITS.short, code: 'INVALID_PROJECT' }),
    assumptions: listField(project, 'assumptions', p, { maxItems: LIMITS.stringList, maxLen: STRING_LIMITS.short, code: 'INVALID_PROJECT' }),
    modules: listField(project, 'modules', p, { maxItems: LIMITS.shortList, maxLen: 80, code: 'INVALID_PROJECT' }),
    audiences: listField(project, 'audiences', p, { maxItems: LIMITS.shortList, maxLen: 120, code: 'INVALID_PROJECT' }),
    owner: optString(project, 'owner', p, STRING_LIMITS.label, { multiline: false, code: 'INVALID_PROJECT' }),
    stakeholders: [],
    timeline: null,
  };
  for (const [i, s] of arrayField(project, 'stakeholders', p, LIMITS.stakeholders, 'INVALID_PROJECT').entries()) {
    const path = p + '.stakeholders[' + i + ']';
    if (!isObj(s)) fail('INVALID_PROJECT', path + ' 必须是对象');
    out.stakeholders.push({
      name: reqString(s, 'name', path, STRING_LIMITS.label, { code: 'INVALID_PROJECT' }),
      role: reqString(s, 'role', path, STRING_LIMITS.label, { code: 'INVALID_PROJECT' }),
      responsibility: optString(s, 'responsibility', path, STRING_LIMITS.note, { code: 'INVALID_PROJECT' }),
      concern: optString(s, 'concern', path, STRING_LIMITS.note, { code: 'INVALID_PROJECT' }),
    });
  }
  const tl = optObject(project, 'timeline', p, 'INVALID_PROJECT');
  if (tl) {
    out.timeline = {
      start: optString(tl, 'start', p + '.timeline', 80, { multiline: false, code: 'INVALID_PROJECT' }),
      goLive: optString(tl, 'goLive', p + '.timeline', 80, { multiline: false, code: 'INVALID_PROJECT' }),
      milestones: arrayField(tl, 'milestones', p + '.timeline', LIMITS.milestones, 'INVALID_PROJECT').map((m, i) => {
        const path = p + '.timeline.milestones[' + i + ']';
        if (!isObj(m)) fail('INVALID_PROJECT', path + ' 必须是对象');
        return {
          id: optString(m, 'id', path, STRING_LIMITS.id, { multiline: false, code: 'INVALID_PROJECT' }),
          name: reqString(m, 'name', path, STRING_LIMITS.label, { code: 'INVALID_PROJECT' }),
          date: optString(m, 'date', path, 80, { multiline: false, code: 'INVALID_PROJECT' }),
          status: optString(m, 'status', path, 80, { multiline: false, code: 'INVALID_PROJECT' }),
          description: optString(m, 'description', path, STRING_LIMITS.note, { code: 'INVALID_PROJECT' }),
        };
      }),
    };
  }
  return out;
}

/* ------------------------------ domains ------------------------------ */

function normalizeRequirements(list) {
  const seen = new Map();
  return list.map((r, i) => {
    const path = 'requirements[' + i + ']';
    if (!isObj(r)) fail('INVALID_REQUIREMENT', path + ' 必须是对象');
    const id = checkId(r, 'id', path, 'INVALID_REQUIREMENT');
    uniquePush(seen, id, path, 'DUPLICATE_REQUIREMENT_ID');
    return {
      id, title: reqString(r, 'title', path, STRING_LIMITS.title, { code: 'INVALID_REQUIREMENT' }),
      kind: optEnum(r, 'kind', path, REQUIREMENT_KINDS, 'INVALID_ENUM'),
      priority: optEnum(r, 'priority', path, REQUIREMENT_PRIORITIES, 'INVALID_ENUM'),
      status: optEnum(r, 'status', path, REQUIREMENT_STATUSES, 'INVALID_ENUM'),
      description: optString(r, 'description', path, STRING_LIMITS.text, { code: 'INVALID_REQUIREMENT' }),
      rationale: optString(r, 'rationale', path, STRING_LIMITS.text, { code: 'INVALID_REQUIREMENT' }),
      source: optString(r, 'source', path, STRING_LIMITS.label, { multiline: false, code: 'INVALID_REQUIREMENT' }),
      functions: listField(r, 'functions', path, { maxItems: LIMITS.relates, maxLen: STRING_LIMITS.id, code: 'INVALID_REQUIREMENT' }),
      acceptanceCriteria: listField(r, 'acceptanceCriteria', path, { maxItems: LIMITS.acceptanceCriteria, maxLen: 1000, multiline: true, code: 'INVALID_REQUIREMENT' }),
    };
  });
}

function normalizeFunctions(list) {
  const seen = new Map();
  return list.map((f, i) => {
    const path = 'functions[' + i + ']';
    if (!isObj(f)) fail('INVALID_FUNCTION', path + ' 必须是对象');
    const id = checkId(f, 'id', path, 'INVALID_FUNCTION');
    uniquePush(seen, id, path, 'DUPLICATE_FUNCTION_ID');
    const inputs = arrayField(f, 'inputs', path, LIMITS.functionInputs, 'INVALID_FUNCTION').map((x, j) => {
      const p = path + '.inputs[' + j + ']';
      if (!isObj(x)) fail('INVALID_FUNCTION', p + ' 必须是对象');
      return { name: reqString(x, 'name', p, STRING_LIMITS.label, { code: 'INVALID_FUNCTION' }), type: optString(x, 'type', p, 120, { multiline: false, code: 'INVALID_FUNCTION' }), required: optBool(x, 'required', p, 'INVALID_FUNCTION'), description: optString(x, 'description', p, STRING_LIMITS.note, { code: 'INVALID_FUNCTION' }) };
    });
    const outputs = arrayField(f, 'outputs', path, LIMITS.functionOutputs, 'INVALID_FUNCTION').map((x, j) => {
      const p = path + '.outputs[' + j + ']';
      if (!isObj(x)) fail('INVALID_FUNCTION', p + ' 必须是对象');
      return { name: reqString(x, 'name', p, STRING_LIMITS.label, { code: 'INVALID_FUNCTION' }), type: optString(x, 'type', p, 120, { multiline: false, code: 'INVALID_FUNCTION' }), description: optString(x, 'description', p, STRING_LIMITS.note, { code: 'INVALID_FUNCTION' }) };
    });
    const logic = arrayField(f, 'logic', path, LIMITS.functionLogic, 'INVALID_FUNCTION').map((x, j) => {
      const p = path + '.logic[' + j + ']';
      if (!isObj(x)) fail('INVALID_FUNCTION', p + ' 必须是对象');
      if (!has(x.step)) fail('INVALID_FUNCTION', p + '.step 为必填');
      const step = typeof x.step === 'number' && Number.isFinite(x.step) ? String(x.step) : x.step;
      return { step: cleanText(step, p + '.step', STRING_LIMITS.step, { multiline: true, code: 'INVALID_FUNCTION' }), detail: optString(x, 'detail', p, STRING_LIMITS.text, { code: 'INVALID_FUNCTION' }), actor: optString(x, 'actor', p, STRING_LIMITS.label, { code: 'INVALID_FUNCTION' }), system: optString(x, 'system', p, STRING_LIMITS.label, { code: 'INVALID_FUNCTION' }) };
    });
    const businessRules = arrayField(f, 'businessRules', path, LIMITS.functionRules, 'INVALID_FUNCTION').map((x, j) => {
      const p = path + '.businessRules[' + j + ']';
      if (!isObj(x)) fail('INVALID_FUNCTION', p + ' 必须是对象');
      return { id: optString(x, 'id', p, STRING_LIMITS.id, { multiline: false, code: 'INVALID_FUNCTION' }), rule: reqString(x, 'rule', p, 2000, { multiline: true, code: 'INVALID_FUNCTION' }), rationale: optString(x, 'rationale', p, STRING_LIMITS.note, { code: 'INVALID_FUNCTION' }) };
    });
    const exceptions = arrayField(f, 'exceptions', path, LIMITS.functionExceptions, 'INVALID_FUNCTION').map((x, j) => {
      const p = path + '.exceptions[' + j + ']';
      if (!isObj(x)) fail('INVALID_FUNCTION', p + ' 必须是对象');
      return { code: optScalarText(x, 'code', p, 80, 'INVALID_FUNCTION'), message: reqString(x, 'message', p, 2000, { multiline: true, code: 'INVALID_FUNCTION' }), handling: optString(x, 'handling', p, STRING_LIMITS.note, { code: 'INVALID_FUNCTION' }) };
    });
    const rel = optObject(f, 'relates', path, 'INVALID_FUNCTION') || {};
    const rpath = path + '.relates';
    const relates = {
      requirements: listField(rel, 'requirements', rpath, { maxItems: LIMITS.relates, maxLen: STRING_LIMITS.id, code: 'INVALID_FUNCTION' }),
      processes: listField(rel, 'processes', rpath, { maxItems: LIMITS.relates, maxLen: STRING_LIMITS.id, code: 'INVALID_FUNCTION' }),
      interfaces: listField(rel, 'interfaces', rpath, { maxItems: LIMITS.relates, maxLen: STRING_LIMITS.id, code: 'INVALID_FUNCTION' }),
      configActivities: listField(rel, 'configActivities', rpath, { maxItems: LIMITS.relates, maxLen: STRING_LIMITS.id, code: 'INVALID_FUNCTION' }),
      dataEntities: listField(rel, 'dataEntities', rpath, { maxItems: LIMITS.relates, maxLen: STRING_LIMITS.label, code: 'INVALID_FUNCTION' }),
      developmentObjects: listField(rel, 'developmentObjects', rpath, { maxItems: LIMITS.relates, maxLen: STRING_LIMITS.label, code: 'INVALID_FUNCTION' }),
      roles: listField(rel, 'roles', rpath, { maxItems: LIMITS.relates, maxLen: STRING_LIMITS.label, code: 'INVALID_FUNCTION' }),
    };
    return {
      id, name: reqString(f, 'name', path, STRING_LIMITS.label, { code: 'INVALID_FUNCTION' }),
      module: optString(f, 'module', path, 120, { multiline: false, code: 'INVALID_FUNCTION' }),
      group: optString(f, 'group', path, 120, { multiline: false, code: 'INVALID_FUNCTION' }),
      description: optString(f, 'description', path, STRING_LIMITS.text, { code: 'INVALID_FUNCTION' }),
      benefit: optString(f, 'benefit', path, STRING_LIMITS.text, { code: 'INVALID_FUNCTION' }),
      priority: optEnum(f, 'priority', path, FUNCTION_PRIORITIES, 'INVALID_ENUM'),
      status: optEnum(f, 'status', path, FUNCTION_STATUSES, 'INVALID_ENUM'),
      owners: listField(f, 'owners', path, { maxItems: LIMITS.functionOwners, maxLen: STRING_LIMITS.label, code: 'INVALID_FUNCTION' }),
      actors: listField(f, 'actors', path, { maxItems: LIMITS.functionActors, maxLen: STRING_LIMITS.label, code: 'INVALID_FUNCTION' }),
      triggers: listField(f, 'triggers', path, { maxItems: LIMITS.functionTriggers, maxLen: STRING_LIMITS.short, code: 'INVALID_FUNCTION' }),
      preconditions: listField(f, 'preconditions', path, { maxItems: LIMITS.functionPreconditions, maxLen: STRING_LIMITS.short, code: 'INVALID_FUNCTION' }),
      inputs, outputs, logic, businessRules, exceptions,
      acceptanceCriteria: listField(f, 'acceptanceCriteria', path, { maxItems: LIMITS.acceptanceCriteria, maxLen: 1000, multiline: true, code: 'INVALID_FUNCTION' }),
      relates,
    };
  });
}

function normalizeProcesses(list) {
  const seen = new Map();
  return list.map((p, i) => {
    const path = 'processes[' + i + ']';
    if (!isObj(p)) fail('INVALID_PROCESS', path + ' 必须是对象');
    const id = checkId(p, 'id', path, 'INVALID_PROCESS');
    uniquePush(seen, id, path, 'DUPLICATE_PROCESS_ID');
    const steps = arrayField(p, 'steps', path, LIMITS.processSteps, 'INVALID_PROCESS', { required: true }).map((s, j) => {
      const sp = path + '.steps[' + j + ']';
      if (!isObj(s)) fail('INVALID_PROCESS', sp + ' 必须是对象');
      return {
        id: optString(s, 'id', sp, STRING_LIMITS.id, { multiline: false, code: 'INVALID_PROCESS' }),
        step: reqString(s, 'step', sp, STRING_LIMITS.step, { code: 'INVALID_PROCESS' }),
        actor: optString(s, 'actor', sp, STRING_LIMITS.label, { code: 'INVALID_PROCESS' }),
        system: optString(s, 'system', sp, STRING_LIMITS.label, { code: 'INVALID_PROCESS' }),
        description: optString(s, 'description', sp, STRING_LIMITS.text, { code: 'INVALID_PROCESS' }),
        inputs: listField(s, 'inputs', sp, { maxItems: LIMITS.shortList, maxLen: STRING_LIMITS.short, code: 'INVALID_PROCESS' }),
        outputs: listField(s, 'outputs', sp, { maxItems: LIMITS.shortList, maxLen: STRING_LIMITS.short, code: 'INVALID_PROCESS' }),
        controls: listField(s, 'controls', sp, { maxItems: LIMITS.shortList, maxLen: STRING_LIMITS.short, code: 'INVALID_PROCESS' }),
        exceptions: listField(s, 'exceptions', sp, { maxItems: LIMITS.shortList, maxLen: STRING_LIMITS.short, code: 'INVALID_PROCESS' }),
      };
    });
    return {
      id, name: reqString(p, 'name', path, STRING_LIMITS.label, { code: 'INVALID_PROCESS' }),
      description: optString(p, 'description', path, STRING_LIMITS.text, { code: 'INVALID_PROCESS' }),
      owner: optString(p, 'owner', path, STRING_LIMITS.label, { code: 'INVALID_PROCESS' }),
      trigger: optString(p, 'trigger', path, STRING_LIMITS.note, { code: 'INVALID_PROCESS' }),
      outcome: optString(p, 'outcome', path, STRING_LIMITS.note, { code: 'INVALID_PROCESS' }),
      frequency: optString(p, 'frequency', path, 120, { multiline: false, code: 'INVALID_PROCESS' }),
      actors: listField(p, 'actors', path, { maxItems: LIMITS.shortList, maxLen: STRING_LIMITS.label, code: 'INVALID_PROCESS' }),
      systems: listField(p, 'systems', path, { maxItems: LIMITS.shortList, maxLen: STRING_LIMITS.label, code: 'INVALID_PROCESS' }),
      steps,
      relatedFunctions: listField(p, 'relatedFunctions', path, { maxItems: LIMITS.relates, maxLen: STRING_LIMITS.id, code: 'INVALID_PROCESS' }),
    };
  });
}

function normalizeArchitecture(arch) {
  if (!has(arch)) return null;
  if (!isObj(arch)) fail('INVALID_ARCHITECTURE', 'architecture 必须是对象');
  const p = 'architecture';
  const C = 'INVALID_ARCHITECTURE';
  const out = {
    overview: optString(arch, 'overview', p, STRING_LIMITS.long, { code: C }),
    principles: [], context: null, layers: [], decisions: [], environments: [], nonFunctional: [], risks: [],
  };
  for (const [i, x] of arrayField(arch, 'principles', p, LIMITS.archPrinciples, C).entries()) {
    const path = p + '.principles[' + i + ']';
    if (!isObj(x)) fail(C, path + ' 必须是对象');
    out.principles.push({ id: optString(x, 'id', path, STRING_LIMITS.id, { multiline: false, code: C }), title: reqString(x, 'title', path, STRING_LIMITS.label, { code: C }), description: reqString(x, 'description', path, STRING_LIMITS.text, { multiline: true, code: C }), rationale: optString(x, 'rationale', path, STRING_LIMITS.text, { code: C }), implications: listField(x, 'implications', path, { maxItems: LIMITS.shortList, maxLen: STRING_LIMITS.short, code: C }) });
  }
  const ctx = optObject(arch, 'context', p, C);
  if (ctx) {
    const cp = p + '.context';
    const systemIds = new Map();
    const systems = arrayField(ctx, 'systems', cp, LIMITS.contextSystems, C, { required: true }).map((s, i) => {
      const path = cp + '.systems[' + i + ']';
      if (!isObj(s)) fail(C, path + ' 必须是对象');
      const id = checkId(s, 'id', path, C);
      uniquePush(systemIds, id, path, 'DUPLICATE_SYSTEM_ID');
      return { id, name: reqString(s, 'name', path, STRING_LIMITS.label, { code: C }), kind: reqEnum(s, 'kind', path, ARCH_SYSTEM_KINDS, 'INVALID_ENUM'), description: optString(s, 'description', path, STRING_LIMITS.text, { code: C }), technology: optString(s, 'technology', path, STRING_LIMITS.label, { code: C }), owner: optString(s, 'owner', path, STRING_LIMITS.label, { code: C }), responsibility: optString(s, 'responsibility', path, STRING_LIMITS.text, { code: C }), tags: listField(s, 'tags', path, { maxItems: LIMITS.shortList, maxLen: 60, code: C }) };
    });
    const flows = [];
    const flowSeen = new Set();
    arrayField(ctx, 'flows', cp, LIMITS.contextFlows, C, { required: true }).forEach((f, i) => {
      const path = cp + '.flows[' + i + ']';
      if (!isObj(f)) fail(C, path + ' 必须是对象');
      const from = reqString(f, 'from', path, STRING_LIMITS.id, { multiline: false, code: C });
      const to = reqString(f, 'to', path, STRING_LIMITS.id, { multiline: false, code: C });
      const label = reqString(f, 'label', path, STRING_LIMITS.label, { code: C });
      const key = from + '\u0000' + to + '\u0000' + label;
      if (flowSeen.has(key)) return;
      flowSeen.add(key);
      flows.push({ from, to, label, protocol: optString(f, 'protocol', path, STRING_LIMITS.label, { multiline: false, code: C }), direction: optEnum(f, 'direction', path, FLOW_DIRECTIONS, 'INVALID_ENUM') });
    });
    out.context = { systems, flows };
  }
  const compIds = new Set();
  for (const [i, l] of arrayField(arch, 'layers', p, LIMITS.layers, C).entries()) {
    const path = p + '.layers[' + i + ']';
    if (!isObj(l)) fail(C, path + ' 必须是对象');
    const id = checkId(l, 'id', path, C);
    if (compIds.has('layer:' + id)) fail('DUPLICATE_LAYER_ID', path + ' 出现重复层级 ID: ' + id);
    compIds.add('layer:' + id);
    const ids = new Map();
    const components = arrayField(l, 'components', path, LIMITS.layerComponents, C, { required: true }).map((c, j) => {
      const cp = path + '.components[' + j + ']';
      if (!isObj(c)) fail(C, cp + ' 必须是对象');
      const cid = checkId(c, 'id', cp, C);
      uniquePush(ids, cid, cp, 'DUPLICATE_COMPONENT_ID');
      return { id: cid, name: reqString(c, 'name', cp, STRING_LIMITS.label, { code: C }), description: optString(c, 'description', cp, STRING_LIMITS.text, { code: C }), technology: optString(c, 'technology', cp, STRING_LIMITS.label, { code: C }), module: optString(c, 'module', cp, 120, { multiline: false, code: C }), responsibility: optString(c, 'responsibility', cp, STRING_LIMITS.text, { code: C }), functions: listField(c, 'functions', cp, { maxItems: LIMITS.devObjectFunctions, maxLen: STRING_LIMITS.id, code: C }), tags: listField(c, 'tags', cp, { maxItems: LIMITS.shortList, maxLen: 60, code: C }) };
    });
    const flows = arrayField(l, 'flows', path, LIMITS.layerFlows, C).map((f, j) => {
      const fp = path + '.flows[' + j + ']';
      if (!isObj(f)) fail(C, fp + ' 必须是对象');
      return { from: reqString(f, 'from', fp, STRING_LIMITS.id, { multiline: false, code: C }), to: reqString(f, 'to', fp, STRING_LIMITS.id, { multiline: false, code: C }), label: optString(f, 'label', fp, STRING_LIMITS.label, { multiline: false, code: C }) };
    });
    out.layers.push({ id, name: reqString(l, 'name', path, STRING_LIMITS.label, { code: C }), description: optString(l, 'description', path, STRING_LIMITS.text, { code: C }), components, flows });
  }
  const decisionIds = new Map();
  arrayField(arch, 'decisions', p, LIMITS.decisions, C).forEach((d, i) => {
    const path = p + '.decisions[' + i + ']';
    if (!isObj(d)) fail(C, path + ' 必须是对象');
    const id = optId(d, 'id', path, C);
    if (id) uniquePush(decisionIds, id, path, 'DUPLICATE_DECISION_ID');
    out.decisions.push({ id, key: id || ('ADR-' + String(i + 1).padStart(3, '0')), title: reqString(d, 'title', path, STRING_LIMITS.label, { code: C }), status: reqEnum(d, 'status', path, DECISION_STATUSES, 'INVALID_ENUM'), context: reqString(d, 'context', path, STRING_LIMITS.text, { multiline: true, code: C }), decision: reqString(d, 'decision', path, STRING_LIMITS.text, { multiline: true, code: C }), consequences: listField(d, 'consequences', path, { maxItems: LIMITS.shortList, maxLen: STRING_LIMITS.short, code: C }), alternatives: listField(d, 'alternatives', path, { maxItems: LIMITS.shortList, maxLen: STRING_LIMITS.short, code: C }), owners: listField(d, 'owners', path, { maxItems: LIMITS.shortList, maxLen: STRING_LIMITS.label, code: C }), relatedRequirements: listField(d, 'relatedRequirements', path, { maxItems: LIMITS.relates, maxLen: STRING_LIMITS.id, code: C }) });
  });
  for (const [i, e] of arrayField(arch, 'environments', p, LIMITS.environments, C).entries()) {
    const path = p + '.environments[' + i + ']';
    if (!isObj(e)) fail(C, path + ' 必须是对象');
    out.environments.push({ name: reqString(e, 'name', path, STRING_LIMITS.label, { code: C }), purpose: optString(e, 'purpose', path, STRING_LIMITS.note, { code: C }), system: optString(e, 'system', path, STRING_LIMITS.label, { code: C }), client: optScalarText(e, 'client', path, 80, C), note: optString(e, 'note', path, STRING_LIMITS.note, { code: C }) });
  }
  for (const [i, n] of arrayField(arch, 'nonFunctional', p, LIMITS.nonFunctional, C).entries()) {
    const path = p + '.nonFunctional[' + i + ']';
    if (!isObj(n)) fail(C, path + ' 必须是对象');
    if (!has(n.target) || (typeof n.target !== 'string' && !(typeof n.target === 'number' && Number.isFinite(n.target)))) fail(C, path + '.target 为必填字符串或有限数字');
    out.nonFunctional.push({ id: optString(n, 'id', path, STRING_LIMITS.id, { multiline: false, code: C }), title: reqString(n, 'title', path, STRING_LIMITS.label, { code: C }), target: typeof n.target === 'number' ? String(n.target) : cleanText(n.target, path + '.target', STRING_LIMITS.label, { multiline: false, code: C }), description: optString(n, 'description', path, STRING_LIMITS.text, { code: C }) });
  }
  arrayField(arch, 'risks', p, LIMITS.archRisks, C).forEach((r, i) => {
    const path = p + '.risks[' + i + ']';
    if (!isObj(r)) fail(C, path + ' 必须是对象');
    out.risks.push({ id: optString(r, 'id', path, STRING_LIMITS.id, { multiline: false, code: C }), title: reqString(r, 'title', path, STRING_LIMITS.label, { code: C }), description: reqString(r, 'description', path, STRING_LIMITS.text, { multiline: true, code: C }), probability: optEnum(r, 'probability', path, RISK_LEVELS, 'INVALID_ENUM'), impact: optEnum(r, 'impact', path, RISK_LEVELS, 'INVALID_ENUM'), response: optString(r, 'response', path, STRING_LIMITS.note, { code: C }), owner: optString(r, 'owner', path, STRING_LIMITS.label, { code: C }), status: optString(r, 'status', path, 80, { multiline: false, code: C }) });
  });
  return out;
}

function normalizeInterfaces(list) {
  const seen = new Map();
  return list.map((x, i) => {
    const path = 'interfaces[' + i + ']';
    if (!isObj(x)) fail('INVALID_INTERFACE', path + ' 必须是对象');
    const id = checkId(x, 'id', path, 'INVALID_INTERFACE');
    uniquePush(seen, id, path, 'DUPLICATE_INTERFACE_ID');
    const I = 'INVALID_INTERFACE';
    const fields = arrayField(x, 'fields', path, LIMITS.interfaceFields, I).map((f, j) => {
      const fp = path + '.fields[' + j + ']';
      if (!isObj(f)) fail(I, fp + ' 必须是对象');
      return { name: reqString(f, 'name', fp, STRING_LIMITS.label, { code: I }), targetName: optString(f, 'targetName', fp, STRING_LIMITS.label, { multiline: false, code: I }), type: optString(f, 'type', fp, 120, { multiline: false, code: I }), length: optScalarText(f, 'length', fp, 80, I), required: optBool(f, 'required', fp, I), description: optString(f, 'description', fp, STRING_LIMITS.note, { code: I }), transform: optString(f, 'transform', fp, STRING_LIMITS.note, { code: I }) };
    });
    return {
      id, name: reqString(x, 'name', path, STRING_LIMITS.label, { code: I }), source: reqString(x, 'source', path, STRING_LIMITS.label, { code: I }), target: reqString(x, 'target', path, STRING_LIMITS.label, { code: I }),
      direction: reqEnum(x, 'direction', path, INTERFACE_DIRECTIONS, 'INVALID_ENUM'),
      protocol: optString(x, 'protocol', path, STRING_LIMITS.label, { multiline: false, code: I }),
      trigger: optString(x, 'trigger', path, STRING_LIMITS.note, { code: I }), description: optString(x, 'description', path, STRING_LIMITS.text, { code: I }), frequency: optString(x, 'frequency', path, 120, { multiline: false, code: I }), status: optString(x, 'status', path, 80, { multiline: false, code: I }),
      fields, security: listField(x, 'security', path, { maxItems: LIMITS.interfaceNotes, maxLen: STRING_LIMITS.short, code: I }), errorHandling: listField(x, 'errorHandling', path, { maxItems: LIMITS.interfaceNotes, maxLen: STRING_LIMITS.short, code: I }), relatedFunctions: listField(x, 'relatedFunctions', path, { maxItems: LIMITS.relates, maxLen: STRING_LIMITS.id, code: I }),
    };
  });
}

function normalizeDataEntities(list) {
  const seen = new Map();
  return list.map((x, i) => {
    const path = 'dataEntities[' + i + ']';
    if (!isObj(x)) fail('INVALID_DATA_ENTITY', path + ' 必须是对象');
    const D = 'INVALID_DATA_ENTITY';
    const id = optId(x, 'id', path, D);
    const name = reqString(x, 'name', path, STRING_LIMITS.label, { code: D });
    const key = id || name;
    uniquePush(seen, key, path, 'DUPLICATE_DATA_ENTITY');
    const fields = arrayField(x, 'fields', path, LIMITS.entityFields, D).map((f, j) => {
      const fp = path + '.fields[' + j + ']';
      if (!isObj(f)) fail(D, fp + ' 必须是对象');
      return { name: reqString(f, 'name', fp, STRING_LIMITS.label, { code: D }), type: optString(f, 'type', fp, 120, { multiline: false, code: D }), key: optBool(f, 'key', fp, D), description: optString(f, 'description', fp, STRING_LIMITS.note, { code: D }) };
    });
    const relationships = arrayField(x, 'relationships', path, LIMITS.entityRelationships, D).map((r, j) => {
      const rp = path + '.relationships[' + j + ']';
      if (!isObj(r)) fail(D, rp + ' 必须是对象');
      return { to: reqString(r, 'to', rp, STRING_LIMITS.label, { multiline: false, code: D }), cardinality: optString(r, 'cardinality', rp, 80, { multiline: false, code: D }), description: optString(r, 'description', rp, STRING_LIMITS.note, { code: D }) };
    });
    return { id, key, name, type: reqEnum(x, 'type', path, ENTITY_TYPES, 'INVALID_ENUM'), description: optString(x, 'description', path, STRING_LIMITS.text, { code: D }), module: optString(x, 'module', path, 120, { multiline: false, code: D }), owner: optString(x, 'owner', path, STRING_LIMITS.label, { code: D }), keyFields: listField(x, 'keyFields', path, { maxItems: LIMITS.entityKeyFields, maxLen: STRING_LIMITS.label, code: D }), fields, relationships, relatedFunctions: listField(x, 'relatedFunctions', path, { maxItems: LIMITS.relates, maxLen: STRING_LIMITS.id, code: D }) };
  });
}

function normalizeConfiguration(cfg) {
  if (!has(cfg)) return null;
  if (!isObj(cfg)) fail('INVALID_CONFIGURATION', 'configuration 必须是对象');
  const p = 'configuration';
  const C = 'INVALID_CONFIGURATION';
  const out = { scope: optString(cfg, 'scope', p, STRING_LIMITS.text, { code: C }), activities: [], changes: [], baseline: null, verificationSteps: [] };
  const actSeen = new Map();
  let totalRows = 0;
  arrayField(cfg, 'activities', p, LIMITS.configActivities, C).forEach((a, i) => {
    const path = p + '.activities[' + i + ']';
    if (!isObj(a)) fail(C, path + ' 必须是对象');
    const id = checkId(a, 'id', path, C);
    uniquePush(actSeen, id, path, 'DUPLICATE_CONFIG_ACTIVITY_ID');
    const items = arrayField(a, 'items', path, LIMITS.configItems, C).map((it, j) => {
      const ip = path + '.items[' + j + ']';
      if (!isObj(it)) fail(C, ip + ' 必须是对象');
      if (has(it.value) && !isScalar(it.value)) fail(C, ip + '.value 必须是标量');
      if (typeof it.value === 'string' && it.value.length > 2000) fail('LIMIT_EXCEEDED', ip + '.value 超过字符串上限 2000 字符');
      return { name: reqString(it, 'name', ip, STRING_LIMITS.label, { code: C }), value: has(it.value) ? it.value : null, description: optString(it, 'description', ip, STRING_LIMITS.note, { code: C }) };
    });
    const tables = arrayField(a, 'tables', path, LIMITS.configTables, C).map((t, j) => {
      const tp = path + '.tables[' + j + ']';
      if (!isObj(t)) fail(C, tp + ' 必须是对象');
      const table = reqString(t, 'table', tp, STRING_LIMITS.label, { code: C });
      const columns = listField(t, 'columns', tp, { maxItems: LIMITS.configTableColumns, maxLen: 120, code: C });
      const rawRows = arrayField(t, 'rows', tp, LIMITS.configTableRows, C);
      totalRows += rawRows.length;
      if (totalRows > LIMITS.configTotalRows) fail('LIMIT_EXCEEDED', p + ' 配置表行总数超过上限 ' + LIMITS.configTotalRows);
      const rows = rawRows.map((row, k) => {
        const rp = tp + '.rows[' + k + ']';
        if (!isObj(row)) fail(C, rp + ' 必须是对象（字段名 → 标量）');
        const keys = Object.keys(row);
        if (keys.length > LIMITS.configTableColumns) fail('LIMIT_EXCEEDED', rp + ' 字段数超过上限');
        const clean = {};
        for (const key of keys) {
          if (!key || key.length > 80) fail(C, rp + ' 字段名非法: ' + key);
          for (const ch of key) { const c = ch.codePointAt(0); if (c < 0x20) fail(C, rp + ' 字段名含控制字符'); }
          const v = row[key];
          if (!isScalar(v)) fail(C, rp + '.' + key + ' 只能是标量（字符串/有限数字/布尔/null）');
          if (typeof v === 'string' && v.length > 2000) fail('LIMIT_EXCEEDED', rp + '.' + key + ' 超过字符串上限 2000 字符');
          clean[key] = v;
        }
        return clean;
      });
      return { table, description: optString(t, 'description', tp, STRING_LIMITS.note, { code: C }), columns, rows };
    });
    out.activities.push({ id, name: reqString(a, 'name', path, STRING_LIMITS.label, { code: C }), path: optString(a, 'path', path, STRING_LIMITS.label, { code: C }), description: optString(a, 'description', path, STRING_LIMITS.text, { code: C }), status: reqEnum(a, 'status', path, CONFIG_ACTIVITY_STATUSES, 'INVALID_ENUM'), note: optString(a, 'note', path, STRING_LIMITS.note, { code: C }), items, tables });
  });
  arrayField(cfg, 'changes', p, LIMITS.configChanges, C).forEach((c, i) => {
    const path = p + '.changes[' + i + ']';
    if (!isObj(c)) fail(C, path + ' 必须是对象');
    out.changes.push({ transport: optScalarText(c, 'transport', path, STRING_LIMITS.label, C), owner: optString(c, 'owner', path, STRING_LIMITS.label, { code: C }), date: optScalarText(c, 'date', path, 80, C), object: optString(c, 'object', path, STRING_LIMITS.label, { code: C }), oldValue: optScalarText(c, 'oldValue', path, 2000, C), newValue: optScalarText(c, 'newValue', path, 2000, C), note: optString(c, 'note', path, STRING_LIMITS.note, { code: C }) });
  });
  const base = optObject(cfg, 'baseline', p, C);
  if (base) {
    const bp = p + '.baseline';
    out.baseline = { status: reqEnum(base, 'status', bp, BASELINE_STATUSES, 'INVALID_ENUM'), source: optString(base, 'source', bp, STRING_LIMITS.label, { code: C }), description: optString(base, 'description', bp, STRING_LIMITS.text, { code: C }), rows: arrayField(base, 'rows', bp, LIMITS.baselineRows, C).map((r, j) => {
      const rp = bp + '.rows[' + j + ']';
      if (!isObj(r)) fail(C, rp + ' 必须是对象');
      return { object: optString(r, 'object', rp, STRING_LIMITS.label, { code: C }), standardValue: optScalarText(r, 'standardValue', rp, 2000, C), customerValue: optScalarText(r, 'customerValue', rp, 2000, C), note: optString(r, 'note', rp, STRING_LIMITS.note, { code: C }) };
    }) };
  }
  out.verificationSteps = listField(cfg, 'verificationSteps', p, { maxItems: LIMITS.verificationSteps, maxLen: 1000, multiline: true, code: C });
  return out;
}

function normalizeDevelopment(dev) {
  if (!has(dev)) return null;
  if (!isObj(dev)) fail('INVALID_DEVELOPMENT', 'development 必须是对象');
  const p = 'development';
  const D = 'INVALID_DEVELOPMENT';
  const out = { overview: optString(dev, 'overview', p, STRING_LIMITS.long, { code: D }), objects: [], standards: [], buildSequence: [], repositoryLayout: [], checklists: [] };
  const seen = new Map();
  arrayField(dev, 'objects', p, LIMITS.devObjects, D).forEach((o, i) => {
    const path = p + '.objects[' + i + ']';
    if (!isObj(o)) fail(D, path + ' 必须是对象');
    const name = reqString(o, 'name', path, STRING_LIMITS.label, { code: D });
    uniquePush(seen, name, path, 'DUPLICATE_DEVELOPMENT_OBJECT');
    out.objects.push({ name, type: reqString(o, 'type', path, 120, { multiline: false, code: D }), description: optString(o, 'description', path, STRING_LIMITS.text, { code: D }), module: optString(o, 'module', path, 120, { multiline: false, code: D }), layer: optString(o, 'layer', path, 120, { multiline: false, code: D }), package: optString(o, 'package', path, STRING_LIMITS.label, { multiline: false, code: D }), transport: optString(o, 'transport', path, STRING_LIMITS.label, { multiline: false, code: D }), status: optString(o, 'status', path, 80, { multiline: false, code: D }), owner: optString(o, 'owner', path, STRING_LIMITS.label, { code: D }), responsibility: optString(o, 'responsibility', path, STRING_LIMITS.text, { code: D }), functions: listField(o, 'functions', path, { maxItems: LIMITS.devObjectFunctions, maxLen: STRING_LIMITS.id, code: D }), dependencies: listField(o, 'dependencies', path, { maxItems: LIMITS.devDependencies, maxLen: STRING_LIMITS.label, code: D }), sourceRef: optString(o, 'sourceRef', path, STRING_LIMITS.label, { code: D }), notes: optString(o, 'notes', path, STRING_LIMITS.note, { code: D }) });
  });
  arrayField(dev, 'standards', p, LIMITS.devStandards, D).forEach((s, i) => {
    const path = p + '.standards[' + i + ']';
    if (!isObj(s)) fail(D, path + ' 必须是对象');
    out.standards.push({ id: optString(s, 'id', path, STRING_LIMITS.id, { multiline: false, code: D }), title: reqString(s, 'title', path, STRING_LIMITS.label, { code: D }), detail: reqString(s, 'detail', path, STRING_LIMITS.text, { multiline: true, code: D }) });
  });
  arrayField(dev, 'buildSequence', p, LIMITS.devBuildSequence, D).forEach((b, i) => {
    const path = p + '.buildSequence[' + i + ']';
    if (!isObj(b)) fail(D, path + ' 必须是对象');
    let order = null;
    if (has(b.order)) {
      if (typeof b.order === 'number' && Number.isFinite(b.order)) order = String(b.order);
      else if (typeof b.order === 'string') order = cleanText(b.order, path + '.order', 80, { multiline: false, code: D });
      else fail(D, path + '.order 必须是字符串或有限数字');
    }
    out.buildSequence.push({ order, object: reqString(b, 'object', path, STRING_LIMITS.label, { code: D }), description: optString(b, 'description', path, STRING_LIMITS.text, { code: D }), checkpoint: optString(b, 'checkpoint', path, STRING_LIMITS.note, { code: D }) });
  });
  arrayField(dev, 'repositoryLayout', p, LIMITS.devLayout, D).forEach((r, i) => {
    const path = p + '.repositoryLayout[' + i + ']';
    if (!isObj(r)) fail(D, path + ' 必须是对象');
    out.repositoryLayout.push({ path: reqString(r, 'path', path, STRING_LIMITS.label, { multiline: false, code: D }), description: optString(r, 'description', path, STRING_LIMITS.note, { code: D }) });
  });
  out.checklists = listField(dev, 'checklists', p, { maxItems: LIMITS.devChecklists, maxLen: 1000, multiline: true, code: D });
  return out;
}

function normalizeUsers(users) {
  if (!has(users)) return null;
  if (!isObj(users)) fail('INVALID_USERS', 'users 必须是对象');
  const p = 'users';
  const U = 'INVALID_USERS';
  const out = { roles: [], quickStart: [], faq: [], support: [], glossary: [] };
  const roleSeen = new Map();
  arrayField(users, 'roles', p, LIMITS.roles, U).forEach((r, i) => {
    const path = p + '.roles[' + i + ']';
    if (!isObj(r)) fail(U, path + ' 必须是对象');
    const id = optId(r, 'id', path, U);
    const name = reqString(r, 'name', path, STRING_LIMITS.label, { code: U });
    const key = id || name;
    uniquePush(roleSeen, key, path, 'DUPLICATE_ROLE');
    out.roles.push({ id, key, name, description: optString(r, 'description', path, STRING_LIMITS.text, { code: U }), responsibilities: listField(r, 'responsibilities', path, { maxItems: LIMITS.shortList, maxLen: STRING_LIMITS.short, code: U }), functions: listField(r, 'functions', path, { maxItems: LIMITS.relates, maxLen: STRING_LIMITS.id, code: U }), trainingNotes: listField(r, 'trainingNotes', path, { maxItems: LIMITS.shortList, maxLen: STRING_LIMITS.short, code: U }) });
  });
  arrayField(users, 'quickStart', p, LIMITS.quickStart, U).forEach((s, i) => {
    const path = p + '.quickStart[' + i + ']';
    if (!isObj(s)) fail(U, path + ' 必须是对象');
    if (!has(s.step)) fail(U, path + '.step 为必填');
    const step = typeof s.step === 'number' && Number.isFinite(s.step) ? String(s.step) : s.step;
    out.quickStart.push({ step: cleanText(step, path + '.step', 80, { multiline: false, code: U }), title: reqString(s, 'title', path, STRING_LIMITS.label, { code: U }), detail: optString(s, 'detail', path, STRING_LIMITS.text, { code: U }), expected: optString(s, 'expected', path, STRING_LIMITS.note, { code: U }) });
  });
  arrayField(users, 'faq', p, LIMITS.faq, U).forEach((f, i) => {
    const path = p + '.faq[' + i + ']';
    if (!isObj(f)) fail(U, path + ' 必须是对象');
    out.faq.push({ question: reqString(f, 'question', path, STRING_LIMITS.label, { code: U }), answer: reqString(f, 'answer', path, STRING_LIMITS.text, { multiline: true, code: U }) });
  });
  arrayField(users, 'support', p, LIMITS.support, U).forEach((s, i) => {
    const path = p + '.support[' + i + ']';
    if (!isObj(s)) fail(U, path + ' 必须是对象');
    out.support.push({ role: reqString(s, 'role', path, STRING_LIMITS.label, { code: U }), when: optString(s, 'when', path, STRING_LIMITS.note, { code: U }), channel: optString(s, 'channel', path, STRING_LIMITS.note, { code: U }) });
  });
  arrayField(users, 'glossary', p, LIMITS.glossary, U).forEach((g, i) => {
    const path = p + '.glossary[' + i + ']';
    if (!isObj(g)) fail(U, path + ' 必须是对象');
    out.glossary.push({ term: reqString(g, 'term', path, STRING_LIMITS.label, { code: U }), definition: reqString(g, 'definition', path, STRING_LIMITS.text, { multiline: true, code: U }) });
  });
  return out;
}

function normalizeEvidence(list) {
  return list.map((e, i) => {
    const path = 'evidence[' + i + ']';
    if (!isObj(e)) fail('INVALID_EVIDENCE', path + ' 必须是对象');
    const E = 'INVALID_EVIDENCE';
    return { id: optString(e, 'id', path, STRING_LIMITS.id, { multiline: false, code: E }), title: reqString(e, 'title', path, STRING_LIMITS.title, { code: E }), kind: optString(e, 'kind', path, 120, { multiline: false, code: E }), source: optString(e, 'source', path, STRING_LIMITS.label, { multiline: false, code: E }), path: optString(e, 'path', path, STRING_LIMITS.label, { multiline: false, code: E }), summary: optString(e, 'summary', path, STRING_LIMITS.note, { code: E }), status: optEnum(e, 'status', path, EVIDENCE_STATUSES, 'INVALID_ENUM') };
  });
}

function normalizeOpenIssues(list) {
  return list.map((x, i) => {
    const path = 'openIssues[' + i + ']';
    if (!isObj(x)) fail('INVALID_OPEN_ISSUE', path + ' 必须是对象');
    const O = 'INVALID_OPEN_ISSUE';
    const id = optString(x, 'id', path, STRING_LIMITS.id, { multiline: false, code: O });
    return { id, key: id || ('ISSUE-' + String(i + 1).padStart(3, '0')), title: reqString(x, 'title', path, STRING_LIMITS.title, { code: O }), description: optString(x, 'description', path, STRING_LIMITS.text, { code: O }), impact: optString(x, 'impact', path, STRING_LIMITS.note, { code: O }), owner: optString(x, 'owner', path, STRING_LIMITS.label, { code: O }), status: optEnum(x, 'status', path, ISSUE_STATUSES, 'INVALID_ENUM') };
  });
}

export function formatSystem(system) {
  if (!system) return null;
  if (typeof system === 'string') return system;
  const parts = [];
  if (system.sid) parts.push(system.sid);
  if (system.client) parts.push('客户端 ' + system.client);
  if (system.sapVersion) parts.push(system.sapVersion);
  if (system.abapRelease) parts.push('ABAP ' + system.abapRelease);
  for (const [k, v] of Object.entries(system)) {
    if (['sid', 'client', 'sapVersion', 'abapRelease'].includes(k)) continue;
    parts.push(k + ': ' + v);
  }
  return parts.join(' · ') || null;
}

/* ------------------------------ snapshot normalization ------------------------------ */

export function normalizeSnapshot(snapshot, { sha256, rawBytes = 0 } = {}) {
  if (!isObj(snapshot)) fail('INVALID_SNAPSHOT', '快照顶层必须是 JSON 对象');
  if (snapshot.schemaVersion !== SCHEMA_VERSION) fail('UNSUPPORTED_SNAPSHOT_VERSION', '仅支持 schemaVersion: 1 的 solution-docs 快照');
  const meta = normalizeMeta(snapshot.meta, rawBytes);
  const project = normalizeProject(snapshot.project);
  const requirements = normalizeRequirements(arrayField(snapshot, 'requirements', 'snapshot', LIMITS.requirements, 'INVALID_REQUIREMENT'));
  const functions = normalizeFunctions(arrayField(snapshot, 'functions', 'snapshot', LIMITS.functions, 'INVALID_FUNCTION'));
  const processes = normalizeProcesses(arrayField(snapshot, 'processes', 'snapshot', LIMITS.processes, 'INVALID_PROCESS'));
  const architecture = normalizeArchitecture(snapshot.architecture);
  const interfaces = normalizeInterfaces(arrayField(snapshot, 'interfaces', 'snapshot', LIMITS.interfaces, 'INVALID_INTERFACE'));
  const dataEntities = normalizeDataEntities(arrayField(snapshot, 'dataEntities', 'snapshot', LIMITS.dataEntities, 'INVALID_DATA_ENTITY'));
  const configuration = normalizeConfiguration(snapshot.configuration);
  const development = normalizeDevelopment(snapshot.development);
  const users = normalizeUsers(snapshot.users);
  const evidence = normalizeEvidence(arrayField(snapshot, 'evidence', 'snapshot', LIMITS.evidence, 'INVALID_EVIDENCE'));
  const openIssues = normalizeOpenIssues(arrayField(snapshot, 'openIssues', 'snapshot', LIMITS.openIssues, 'INVALID_OPEN_ISSUE'));

  const model = {
    kind: 'solution-docs-knowledge-model', schemaVersion: 1, version: DOC_VERSION, language: 'zh-CN',
    snapshot: { id: meta.id, synthetic: meta.synthetic, capturedAt: meta.capturedAt, source: meta.source, system: meta.system, asOf: meta.asOf, title: meta.title, subtitle: meta.subtitle, version: meta.version, status: meta.status, sha256, bytes: rawBytes },
    project, requirements, functions, processes, architecture, interfaces, dataEntities, configuration, development, users, evidence, openIssues,
    referenceGraph: { edges: [], broken: [] }, warnings: [], stats: {}, gaps: [],
  };

  const substantive = {
    requirements: requirements.length > 0,
    functions: functions.length > 0,
    processes: processes.some((p) => p.steps.length > 0),
    architecture: Boolean(architecture && (architecture.overview || architecture.principles.length || architecture.decisions.length || architecture.environments.length || architecture.nonFunctional.length || architecture.risks.length || (architecture.context && (architecture.context.systems.length || architecture.context.flows.length)) || architecture.layers.some((l) => l.components.length > 0))),
    interfaces: interfaces.length > 0,
    dataEntities: dataEntities.length > 0,
    configuration: Boolean(configuration && (configuration.activities.length || configuration.changes.length || configuration.verificationSteps.length || (configuration.baseline && (configuration.baseline.rows.length || configuration.baseline.description || configuration.baseline.source)) || configuration.scope)),
    development: Boolean(development && (development.overview || development.objects.length || development.standards.length || development.buildSequence.length || development.repositoryLayout.length || development.checklists.length)),
  };
  const substantiveKeys = Object.keys(substantive).filter((k) => substantive[k]);
  if (substantiveKeys.length === 0) fail('NO_CONTENT', '快照未提供任何实质领域内容（requirements/functions/processes/architecture/interfaces/dataEntities/configuration/development 至少一项需有内容）');
  model.substantive = substantive;
  model.substantiveDomains = substantiveKeys;
  return model;
}

/* ------------------------------ references & warnings ------------------------------ */

const ENTITY_LABEL_KEYS = Object.freeze({
  requirement: 'solutionDocs.entityTypes.requirement', function: 'solutionDocs.entityTypes.function', process: 'solutionDocs.entityTypes.process',
  system: 'solutionDocs.entityTypes.system', component: 'solutionDocs.entityTypes.component', layer: 'solutionDocs.entityTypes.layer',
  interface: 'solutionDocs.entityTypes.interface', dataEntity: 'solutionDocs.entityTypes.dataEntity', configActivity: 'solutionDocs.entityTypes.configActivity',
  developmentObject: 'solutionDocs.entityTypes.developmentObject', role: 'solutionDocs.entityTypes.role', buildSequence: 'solutionDocs.entityTypes.buildSequence',
});
export const ENTITY_TYPE_LABEL_KEYS = ENTITY_LABEL_KEYS;

export function collectReferences(model, t) {
  const edges = [];
  const broken = [];
  const idx = {
    requirements: new Set(model.requirements.map((x) => x.id)),
    functions: new Set(model.functions.map((x) => x.id)),
    processes: new Set(model.processes.map((x) => x.id)),
    systems: new Set((model.architecture?.context?.systems || []).map((x) => x.id)),
    interfaces: new Set(model.interfaces.map((x) => x.id)),
    configActivities: new Set((model.configuration?.activities || []).map((x) => x.id)),
    dataEntities: new Set(model.dataEntities.flatMap((x) => [x.key, x.id, x.name].filter(Boolean))),
    developmentObjects: new Set((model.development?.objects || []).map((x) => x.name)),
    roles: new Set((model.users?.roles || []).flatMap((x) => [x.key, x.id, x.name].filter(Boolean))),
  };
  const typeLabels = {};
  const label = (type) => { if (!typeLabels[type]) typeLabels[type] = t(ENTITY_LABEL_KEYS[type] || 'solutionDocs.entityTypes.other'); return typeLabels[type]; };
  const IDX_KEYS = { requirement: 'requirements', function: 'functions', process: 'processes', system: 'systems', interface: 'interfaces', configActivity: 'configActivities', dataEntity: 'dataEntities', developmentObject: 'developmentObjects', role: 'roles' };
  function ref(sourceType, sourceId, field, targetType, targetId) {
    const bucket = IDX_KEYS[targetType] ? idx[IDX_KEYS[targetType]] : null;
    const ok = bucket ? bucket.has(targetId) : false;
    const edge = { sourceType, sourceId, field, targetType, targetId, resolved: ok };
    edges.push(edge);
    if (!ok) {
      const item = { code: 'BROKEN_REFERENCE', sourceType, sourceId, field, targetType, targetId, message: t('solutionDocs.warnings.BROKEN_REFERENCE', { sourceType: label(sourceType), sourceId, field, targetType: label(targetType), targetId }) };
      broken.push(item);
    }
  }
  for (const r of model.requirements) for (const fn of r.functions) ref('requirement', r.id, 'functions', 'function', fn);
  for (const f of model.functions) {
    for (const id of f.relates.requirements) ref('function', f.id, 'relates.requirements', 'requirement', id);
    for (const id of f.relates.processes) ref('function', f.id, 'relates.processes', 'process', id);
    for (const id of f.relates.interfaces) ref('function', f.id, 'relates.interfaces', 'interface', id);
    for (const id of f.relates.configActivities) ref('function', f.id, 'relates.configActivities', 'configActivity', id);
    for (const id of f.relates.dataEntities) ref('function', f.id, 'relates.dataEntities', 'dataEntity', id);
    for (const id of f.relates.developmentObjects) ref('function', f.id, 'relates.developmentObjects', 'developmentObject', id);
    for (const id of f.relates.roles) ref('function', f.id, 'relates.roles', 'role', id);
  }
  for (const p of model.processes) for (const id of p.relatedFunctions) ref('process', p.id, 'relatedFunctions', 'function', id);
  const arch = model.architecture;
  if (arch) {
    if (arch.context) for (const f of arch.context.flows) { ref('system', f.from, 'flows.from', 'system', f.from); ref('system', f.to, 'flows.to', 'system', f.to); }
    for (const layer of arch.layers) {
      const compIds = new Set(layer.components.map((c) => c.id));
      for (const c of layer.components) for (const id of c.functions) ref('component', c.id, 'functions', 'function', id);
      for (const f of layer.flows) {
        if (!compIds.has(f.from)) broken.push({ code: 'BROKEN_REFERENCE', sourceType: 'layer', sourceId: layer.id, field: 'flows.from', targetType: 'component', targetId: f.from, message: t('solutionDocs.warnings.BROKEN_REFERENCE', { sourceType: label('layer'), sourceId: layer.id, field: 'flows.from', targetType: label('component'), targetId: f.from }) });
        else edges.push({ sourceType: 'layer', sourceId: layer.id, field: 'flows.from', targetType: 'component', targetId: f.from, resolved: true });
        if (!compIds.has(f.to)) broken.push({ code: 'BROKEN_REFERENCE', sourceType: 'layer', sourceId: layer.id, field: 'flows.to', targetType: 'component', targetId: f.to, message: t('solutionDocs.warnings.BROKEN_REFERENCE', { sourceType: label('layer'), sourceId: layer.id, field: 'flows.to', targetType: label('component'), targetId: f.to }) });
        else edges.push({ sourceType: 'layer', sourceId: layer.id, field: 'flows.to', targetType: 'component', targetId: f.to, resolved: true });
      }
    }
    for (const d of arch.decisions) for (const id of d.relatedRequirements) ref('decision', d.key, 'relatedRequirements', 'requirement', id);
  }
  for (const x of model.interfaces) for (const id of x.relatedFunctions) ref('interface', x.id, 'relatedFunctions', 'function', id);
  for (const e of model.dataEntities) {
    for (const id of e.relatedFunctions) ref('dataEntity', e.key, 'relatedFunctions', 'function', id);
    for (const rel of e.relationships) ref('dataEntity', e.key, 'relationships.to', 'dataEntity', rel.to);
  }
  const dev = model.development;
  if (dev) {
    for (const o of dev.objects) {
      for (const id of o.functions) ref('developmentObject', o.name, 'functions', 'function', id);
      for (const dep of o.dependencies) ref('developmentObject', o.name, 'dependencies', 'developmentObject', dep);
    }
    for (const [i, b] of dev.buildSequence.entries()) ref('buildSequence', b.order || ('#' + (i + 1)), 'object', 'developmentObject', b.object);
  }
  const users = model.users;
  if (users) for (const r of users.roles) for (const id of r.functions) ref('role', r.key, 'functions', 'function', id);

  // 开发对象依赖环检测（警告，不拒绝）。
  if (dev) {
    const deps = new Map(dev.objects.map((o) => [o.name, o.dependencies.filter((d) => idx.developmentObjects.has(d))]));
    const state = new Map();
    const stack = [];
    const cycles = [];
    const visit = (name) => {
      const s = state.get(name) || 0;
      if (s === 1) { const at = stack.indexOf(name); cycles.push([...stack.slice(at), name]); return; }
      if (s === 2) return;
      state.set(name, 1); stack.push(name);
      for (const d of deps.get(name) || []) visit(d);
      stack.pop(); state.set(name, 2);
    };
    for (const o of dev.objects) visit(o.name);
    if (cycles.length) {
      model.dependencyCycles = cycles;
      for (const c of cycles) broken.push({ code: 'DEPENDENCY_CYCLE', cycle: c, message: t('solutionDocs.warnings.DEPENDENCY_CYCLE', { cycle: c.join(' → ') }) });
    } else model.dependencyCycles = [];
  } else model.dependencyCycles = [];
  model.referenceGraph = { edges, broken };
  return { edges, broken };
}

export function collectWarnings(model, t) {
  const warnings = model.referenceGraph.broken.map((w) => ({ ...w }));
  if (model.architecture) {
    const ctx = model.architecture.context;
    if (ctx) {
      if (ctx.systems.length > DIAGRAM_LIMITS.contextSystems || ctx.flows.length > DIAGRAM_LIMITS.contextFlows) {
        warnings.push({ code: 'DIAGRAM_TRUNCATED', diagram: 'architectureContext', message: t('solutionDocs.warnings.DIAGRAM_TRUNCATED_CONTEXT', { systems: ctx.systems.length, systemsLimit: DIAGRAM_LIMITS.contextSystems, flows: ctx.flows.length, flowsLimit: DIAGRAM_LIMITS.contextFlows }) });
      }
    }
    let compTotal = 0; let layerCount = 0;
    for (const l of model.architecture.layers) { layerCount++; compTotal += l.components.length; }
    if (layerCount > DIAGRAM_LIMITS.layerBands || compTotal > DIAGRAM_LIMITS.layerComponentsTotal || model.architecture.layers.some((l) => l.components.length > DIAGRAM_LIMITS.layerComponentsPerBand)) {
      warnings.push({ code: 'DIAGRAM_TRUNCATED', diagram: 'architectureLayers', message: t('solutionDocs.warnings.DIAGRAM_TRUNCATED_LAYERS', { layers: layerCount, layersLimit: DIAGRAM_LIMITS.layerBands, components: compTotal, componentsLimit: DIAGRAM_LIMITS.layerComponentsTotal }) });
    }
  }
  if (model.processes.length > DIAGRAM_LIMITS.processBands || model.processes.some((p) => p.steps.length > DIAGRAM_LIMITS.processStepsPerBand)) {
    warnings.push({ code: 'DIAGRAM_TRUNCATED', diagram: 'functionalProcess', message: t('solutionDocs.warnings.DIAGRAM_TRUNCATED_PROCESS', { processes: model.processes.length, processesLimit: DIAGRAM_LIMITS.processBands, stepsLimit: DIAGRAM_LIMITS.processStepsPerBand }) });
  }
  if (model.development) {
    const devEdges = model.referenceGraph.edges.filter((e) => e.sourceType === 'developmentObject' && e.field === 'dependencies').length;
    if (model.development.objects.length > DIAGRAM_LIMITS.devNodes || devEdges > DIAGRAM_LIMITS.devEdges) {
      warnings.push({ code: 'DIAGRAM_TRUNCATED', diagram: 'developmentDependencies', message: t('solutionDocs.warnings.DIAGRAM_TRUNCATED_DEV', { nodes: model.development.objects.length, nodesLimit: DIAGRAM_LIMITS.devNodes, edges: devEdges, edgesLimit: DIAGRAM_LIMITS.devEdges }) });
    }
  }
  if (model.configuration) {
    const unread = model.configuration.activities.filter((a) => a.status !== 'read');
    if (unread.length) warnings.push({ code: 'CONFIG_NOT_READ', count: unread.length, ids: unread.map((a) => a.id), message: t('solutionDocs.warnings.CONFIG_NOT_READ', { count: unread.length, ids: unread.map((a) => a.id).join('、') }) });
    const b = model.configuration.baseline;
    if (b && b.status !== 'provided') warnings.push({ code: 'CONFIG_NOT_READ', baseline: b.status, message: t('solutionDocs.warnings.BASELINE_NOT_PROVIDED', { status: t(BASELINE_STATUS_LABEL_KEYS[b.status]) }) });
  }
  const gapEvidence = model.evidence.filter((e) => e.status === 'missing' || e.status === 'unverified');
  if (gapEvidence.length) warnings.push({ code: 'EVIDENCE_GAP', count: gapEvidence.length, message: t('solutionDocs.warnings.EVIDENCE_GAP', { count: gapEvidence.length, titles: gapEvidence.map((e) => e.title).join('、') }) });
  return warnings;
}

export const BASELINE_STATUS_LABEL_KEYS = Object.freeze({
  provided: 'solutionDocs.enums.baseline.provided', notProvided: 'solutionDocs.enums.baseline.notProvided', unavailable: 'solutionDocs.enums.baseline.unavailable',
});

export function warningCodes(warnings) {
  const out = [];
  for (const w of warnings) if (!out.includes(w.code)) out.push(w.code);
  return out;
}

/* ------------------------------ quality / completeness ------------------------------ */

function ratioOf(n, d) { return d > 0 ? n / d : 0; }
function capped(n, max) { return Math.max(0, Math.min(1, n / max)); }
function gradeOf(score) {
  if (score >= GRADE_THRESHOLDS.complete) return 'complete';
  if (score >= GRADE_THRESHOLDS.partial) return 'partial';
  return 'draft';
}
export const VOLUME_WEIGHTS = Object.freeze({ architecture: 0.18, functional: 0.22, detail: 0.2, development: 0.15, configuration: 0.12, user: 0.13 });

// 每个检查项：weight 总和 100，ratio 0..1 由快照数据计算；不同快照得到不同分值与缺口。
function buildChecks(model) {
  const fns = model.functions; const reqs = model.requirements; const arch = model.architecture;
  const dev = model.development; const cfg = model.configuration; const users = model.users;
  const count = (arr, fn) => arr.filter(fn).length;
  const devObjects = dev ? dev.objects : [];
  const depEdges = model.referenceGraph.edges.filter((e) => e.sourceType === 'developmentObject' && e.field === 'dependencies' && e.resolved).length;
  const readActs = cfg ? cfg.activities.filter((a) => a.status === 'read') : [];
  const fnIdSet = new Set(fns.map((f) => f.id));
  const reqIdSet = new Set(reqs.map((r) => r.id));
  const linkedFnIds = new Set();
  for (const r of reqs) for (const id of r.functions) if (fnIdSet.has(id)) linkedFnIds.add(id);
  for (const f of fns) for (const id of f.relates.requirements) if (reqIdSet.has(id)) linkedFnIds.add(f.id);
  const reqsCovered = count(reqs, (r) => r.functions.some((id) => fnIdSet.has(id)) || fns.some((f) => f.relates.requirements.includes(r.id)));

  const archSystems = arch?.context?.systems || []; const archFlows = arch?.context?.flows || [];
  const layersWithComp = arch ? arch.layers.filter((l) => l.components.length > 0) : [];
  const archCompTotal = arch ? arch.layers.reduce((n, l) => n + l.components.length, 0) : 0;

  return {
    architecture: [
      { key: 'overview', weight: 10, ratio: (arch && arch.overview) || model.project.description || model.project.businessContext ? 1 : 0, detail: {} },
      { key: 'principles', weight: 10, ratio: capped(arch ? arch.principles.length : 0, 2), detail: { count: arch ? arch.principles.length : 0 } },
      { key: 'context', weight: 20, ratio: 0.6 * capped(archSystems.length, 3) + 0.4 * capped(archFlows.length, 2), detail: { systems: archSystems.length, flows: archFlows.length } },
      { key: 'layers', weight: 20, ratio: 0.6 * capped(layersWithComp.length, 2) + 0.4 * capped(archCompTotal, 4), detail: { layers: layersWithComp.length, components: archCompTotal } },
      { key: 'decisions', weight: 15, ratio: capped(arch ? arch.decisions.length : 0, 2), detail: { count: arch ? arch.decisions.length : 0 } },
      { key: 'environments', weight: 10, ratio: capped(arch ? arch.environments.length : 0, 2), detail: { count: arch ? arch.environments.length : 0 } },
      { key: 'nonFunctional', weight: 5, ratio: capped(arch ? arch.nonFunctional.length : 0, 3), detail: { count: arch ? arch.nonFunctional.length : 0 } },
      { key: 'risks', weight: 10, ratio: capped(arch ? arch.risks.length : 0, 2), detail: { count: arch ? arch.risks.length : 0 } },
    ],
    functional: [
      { key: 'requirements', weight: 10, ratio: capped(reqs.length, 5), detail: { count: reqs.length } },
      { key: 'functions', weight: 15, ratio: capped(fns.length, 5), detail: { count: fns.length } },
      { key: 'descriptions', weight: 10, ratio: ratioOf(count(fns, (f) => Boolean(f.description)), fns.length), detail: { done: count(fns, (f) => Boolean(f.description)), total: fns.length } },
      { key: 'logic', weight: 15, ratio: ratioOf(count(fns, (f) => f.logic.length > 0), fns.length), detail: { done: count(fns, (f) => f.logic.length > 0), total: fns.length } },
      { key: 'rules', weight: 10, ratio: ratioOf(count(fns, (f) => f.businessRules.length > 0), fns.length), detail: { done: count(fns, (f) => f.businessRules.length > 0), total: fns.length } },
      { key: 'exceptions', weight: 10, ratio: ratioOf(count(fns, (f) => f.exceptions.length > 0), fns.length), detail: { done: count(fns, (f) => f.exceptions.length > 0), total: fns.length } },
      { key: 'acceptance', weight: 10, ratio: ratioOf(count(fns, (f) => f.acceptanceCriteria.length > 0), fns.length), detail: { done: count(fns, (f) => f.acceptanceCriteria.length > 0), total: fns.length } },
      { key: 'trace', weight: 20, ratio: reqs.length ? 0.6 * ratioOf(reqsCovered, reqs.length) + 0.4 * ratioOf(linkedFnIds.size, fns.length) : 0, detail: { covered: reqsCovered, requirements: reqs.length, linked: linkedFnIds.size, functions: fns.length } },
    ],
    detail: [
      { key: 'logic', weight: 25, ratio: ratioOf(count(fns, (f) => f.logic.length > 0), fns.length), detail: { done: count(fns, (f) => f.logic.length > 0), total: fns.length } },
      { key: 'rules', weight: 10, ratio: ratioOf(count(fns, (f) => f.businessRules.length > 0), fns.length), detail: { done: count(fns, (f) => f.businessRules.length > 0), total: fns.length } },
      { key: 'exceptions', weight: 15, ratio: ratioOf(count(fns, (f) => f.exceptions.length > 0), fns.length), detail: { done: count(fns, (f) => f.exceptions.length > 0), total: fns.length } },
      { key: 'processes', weight: 15, ratio: ratioOf(count(model.processes, (p) => p.steps.length > 0), model.processes.length), detail: { done: count(model.processes, (p) => p.steps.length > 0), total: model.processes.length } },
      { key: 'interfaces', weight: 15, ratio: ratioOf(count(model.interfaces, (x) => x.fields.length > 0), model.interfaces.length), detail: { done: count(model.interfaces, (x) => x.fields.length > 0), total: model.interfaces.length } },
      { key: 'entityFields', weight: 9, ratio: ratioOf(count(model.dataEntities, (e) => e.fields.length > 0 || e.keyFields.length > 0), model.dataEntities.length), detail: { done: count(model.dataEntities, (e) => e.fields.length > 0 || e.keyFields.length > 0), total: model.dataEntities.length } },
      { key: 'entityRelationships', weight: 6, ratio: model.dataEntities.length ? (model.dataEntities.some((e) => e.relationships.length > 0) ? 1 : 0) : 0, detail: { declared: count(model.dataEntities, (e) => e.relationships.length > 0), total: model.dataEntities.length } },
      { key: 'trace', weight: 5, ratio: ratioOf(count(fns, (f) => f.relates.developmentObjects.length > 0 || f.relates.configActivities.length > 0 || f.relates.interfaces.length > 0 || f.relates.dataEntities.length > 0), fns.length), detail: { done: count(fns, (f) => f.relates.developmentObjects.length > 0 || f.relates.configActivities.length > 0 || f.relates.interfaces.length > 0 || f.relates.dataEntities.length > 0), total: fns.length } },
    ],
    development: [
      { key: 'objects', weight: 30, ratio: capped(devObjects.length, 6), detail: { count: devObjects.length } },
      { key: 'descriptions', weight: 10, ratio: ratioOf(count(devObjects, (o) => Boolean(o.description)), devObjects.length), detail: { done: count(devObjects, (o) => Boolean(o.description)), total: devObjects.length } },
      { key: 'ownership', weight: 10, ratio: ratioOf(count(devObjects, (o) => Boolean(o.owner) || Boolean(o.responsibility)), devObjects.length), detail: { done: count(devObjects, (o) => Boolean(o.owner) || Boolean(o.responsibility)), total: devObjects.length } },
      { key: 'metadata', weight: 10, ratio: ratioOf(count(devObjects, (o) => Boolean(o.package) || Boolean(o.transport) || Boolean(o.sourceRef)), devObjects.length), detail: { done: count(devObjects, (o) => Boolean(o.package) || Boolean(o.transport) || Boolean(o.sourceRef)), total: devObjects.length } },
      { key: 'dependencies', weight: 15, ratio: devObjects.length ? Math.min(1, depEdges / Math.max(1, devObjects.length - 1)) : 0, detail: { edges: depEdges, objects: devObjects.length } },
      { key: 'buildSequence', weight: 15, ratio: capped(dev ? dev.buildSequence.length : 0, 5), detail: { count: dev ? dev.buildSequence.length : 0 } },
      { key: 'standards', weight: 10, ratio: 0.5 * capped(dev ? dev.standards.length : 0, 2) + 0.5 * capped(dev ? dev.checklists.length : 0, 3), detail: { standards: dev ? dev.standards.length : 0, checklists: dev ? dev.checklists.length : 0 } },
    ],
    configuration: [
      { key: 'activities', weight: 25, ratio: capped(cfg ? cfg.activities.length : 0, 4), detail: { count: cfg ? cfg.activities.length : 0 } },
      { key: 'activityDetail', weight: 15, ratio: ratioOf(count(readActs, (a) => Boolean(a.description) || Boolean(a.path) || a.items.length > 0 || a.tables.length > 0), readActs.length), detail: { done: count(readActs, (a) => Boolean(a.description) || Boolean(a.path) || a.items.length > 0 || a.tables.length > 0), total: readActs.length } },
      { key: 'readRate', weight: 20, ratio: ratioOf(readActs.length, cfg ? cfg.activities.length : 0), detail: { read: readActs.length, total: cfg ? cfg.activities.length : 0 }, gapByWarning: 'CONFIG_NOT_READ' },
      { key: 'itemsTables', weight: 10, ratio: ratioOf(count(readActs, (a) => a.items.length > 0 || a.tables.length > 0), readActs.length), detail: { done: count(readActs, (a) => a.items.length > 0 || a.tables.length > 0), total: readActs.length } },
      { key: 'changes', weight: 10, ratio: capped(cfg ? cfg.changes.length : 0, 2), detail: { count: cfg ? cfg.changes.length : 0 } },
      { key: 'baseline', weight: 10, ratio: cfg && cfg.baseline && cfg.baseline.status === 'provided' ? (cfg.baseline.rows.length > 0 ? 1 : 0.6) : 0, detail: { rows: cfg && cfg.baseline ? cfg.baseline.rows.length : 0 } },
      { key: 'verification', weight: 10, ratio: capped(cfg ? cfg.verificationSteps.length : 0, 3), detail: { count: cfg ? cfg.verificationSteps.length : 0 } },
    ],
    user: [
      { key: 'roles', weight: 20, ratio: capped(users ? users.roles.length : 0, 3), detail: { count: users ? users.roles.length : 0 } },
      { key: 'quickStart', weight: 20, ratio: capped(users ? users.quickStart.length : 0, 4), detail: { count: users ? users.quickStart.length : 0 } },
      { key: 'faq', weight: 15, ratio: capped(users ? users.faq.length : 0, 4), detail: { count: users ? users.faq.length : 0 } },
      { key: 'glossary', weight: 15, ratio: capped(users ? users.glossary.length : 0, 5), detail: { count: users ? users.glossary.length : 0 } },
      { key: 'operations', weight: 20, ratio: fns.length ? 0.5 * ratioOf(count(fns, (f) => f.logic.length > 0), fns.length) + 0.5 * ratioOf(count(fns, (f) => f.inputs.length > 0 || f.outputs.length > 0), fns.length) : 0, detail: { logic: count(fns, (f) => f.logic.length > 0), inputs: count(fns, (f) => f.inputs.length > 0 || f.outputs.length > 0), total: fns.length } },
      { key: 'support', weight: 10, ratio: capped(users ? users.support.length : 0, 1), detail: { count: users ? users.support.length : 0 } },
    ],
  };
}

export const QUALITY_GAP_KEYS = Object.freeze({
  'architecture.overview': 'solutionDocs.quality.gaps.architectureOverview',
  'architecture.principles': 'solutionDocs.quality.gaps.architecturePrinciples',
  'architecture.context': 'solutionDocs.quality.gaps.architectureContext',
  'architecture.layers': 'solutionDocs.quality.gaps.architectureLayers',
  'architecture.decisions': 'solutionDocs.quality.gaps.architectureDecisions',
  'architecture.environments': 'solutionDocs.quality.gaps.architectureEnvironments',
  'architecture.nonFunctional': 'solutionDocs.quality.gaps.architectureNonFunctional',
  'architecture.risks': 'solutionDocs.quality.gaps.architectureRisks',
  'functional.requirements': 'solutionDocs.quality.gaps.functionalRequirements',
  'functional.functions': 'solutionDocs.quality.gaps.functionalFunctions',
  'functional.descriptions': 'solutionDocs.quality.gaps.functionalDescriptions',
  'functional.logic': 'solutionDocs.quality.gaps.functionalLogic',
  'functional.rules': 'solutionDocs.quality.gaps.functionalRules',
  'functional.exceptions': 'solutionDocs.quality.gaps.functionalExceptions',
  'functional.acceptance': 'solutionDocs.quality.gaps.functionalAcceptance',
  'functional.trace': 'solutionDocs.quality.gaps.functionalTrace',
  'detail.logic': 'solutionDocs.quality.gaps.detailLogic',
  'detail.rules': 'solutionDocs.quality.gaps.detailRules',
  'detail.exceptions': 'solutionDocs.quality.gaps.detailExceptions',
  'detail.processes': 'solutionDocs.quality.gaps.detailProcesses',
  'detail.interfaces': 'solutionDocs.quality.gaps.detailInterfaces',
  'detail.entityFields': 'solutionDocs.quality.gaps.detailEntityFields',
  'detail.entityRelationships': 'solutionDocs.quality.gaps.detailEntityRelationships',
  'detail.trace': 'solutionDocs.quality.gaps.detailTrace',
  'development.objects': 'solutionDocs.quality.gaps.developmentObjects',
  'development.descriptions': 'solutionDocs.quality.gaps.developmentDescriptions',
  'development.ownership': 'solutionDocs.quality.gaps.developmentOwnership',
  'development.metadata': 'solutionDocs.quality.gaps.developmentMetadata',
  'development.dependencies': 'solutionDocs.quality.gaps.developmentDependencies',
  'development.buildSequence': 'solutionDocs.quality.gaps.developmentBuildSequence',
  'development.standards': 'solutionDocs.quality.gaps.developmentStandards',
  'configuration.activities': 'solutionDocs.quality.gaps.configurationActivities',
  'configuration.activityDetail': 'solutionDocs.quality.gaps.configurationActivityDetail',
  'configuration.readRate': 'solutionDocs.quality.gaps.configurationReadRate',
  'configuration.itemsTables': 'solutionDocs.quality.gaps.configurationItemsTables',
  'configuration.changes': 'solutionDocs.quality.gaps.configurationChanges',
  'configuration.baseline': 'solutionDocs.quality.gaps.configurationBaseline',
  'configuration.verification': 'solutionDocs.quality.gaps.configurationVerification',
  'user.roles': 'solutionDocs.quality.gaps.userRoles',
  'user.quickStart': 'solutionDocs.quality.gaps.userQuickStart',
  'user.faq': 'solutionDocs.quality.gaps.userFaq',
  'user.glossary': 'solutionDocs.quality.gaps.userGlossary',
  'user.operations': 'solutionDocs.quality.gaps.userOperations',
  'user.support': 'solutionDocs.quality.gaps.userSupport',
});

export const QUALITY_CHECK_LABEL_KEYS = Object.freeze({
  'architecture.overview': 'solutionDocs.quality.checks.architecture.overview',
  'architecture.principles': 'solutionDocs.quality.checks.architecture.principles',
  'architecture.context': 'solutionDocs.quality.checks.architecture.context',
  'architecture.layers': 'solutionDocs.quality.checks.architecture.layers',
  'architecture.decisions': 'solutionDocs.quality.checks.architecture.decisions',
  'architecture.environments': 'solutionDocs.quality.checks.architecture.environments',
  'architecture.nonFunctional': 'solutionDocs.quality.checks.architecture.nonFunctional',
  'architecture.risks': 'solutionDocs.quality.checks.architecture.risks',
  'functional.requirements': 'solutionDocs.quality.checks.functional.requirements',
  'functional.functions': 'solutionDocs.quality.checks.functional.functions',
  'functional.descriptions': 'solutionDocs.quality.checks.functional.descriptions',
  'functional.logic': 'solutionDocs.quality.checks.functional.logic',
  'functional.rules': 'solutionDocs.quality.checks.functional.rules',
  'functional.exceptions': 'solutionDocs.quality.checks.functional.exceptions',
  'functional.acceptance': 'solutionDocs.quality.checks.functional.acceptance',
  'functional.trace': 'solutionDocs.quality.checks.functional.trace',
  'detail.logic': 'solutionDocs.quality.checks.detail.logic',
  'detail.rules': 'solutionDocs.quality.checks.detail.rules',
  'detail.exceptions': 'solutionDocs.quality.checks.detail.exceptions',
  'detail.processes': 'solutionDocs.quality.checks.detail.processes',
  'detail.interfaces': 'solutionDocs.quality.checks.detail.interfaces',
  'detail.entityFields': 'solutionDocs.quality.checks.detail.entityFields',
  'detail.entityRelationships': 'solutionDocs.quality.checks.detail.entityRelationships',
  'detail.trace': 'solutionDocs.quality.checks.detail.trace',
  'development.objects': 'solutionDocs.quality.checks.development.objects',
  'development.descriptions': 'solutionDocs.quality.checks.development.descriptions',
  'development.ownership': 'solutionDocs.quality.checks.development.ownership',
  'development.metadata': 'solutionDocs.quality.checks.development.metadata',
  'development.dependencies': 'solutionDocs.quality.checks.development.dependencies',
  'development.buildSequence': 'solutionDocs.quality.checks.development.buildSequence',
  'development.standards': 'solutionDocs.quality.checks.development.standards',
  'configuration.activities': 'solutionDocs.quality.checks.configuration.activities',
  'configuration.activityDetail': 'solutionDocs.quality.checks.configuration.activityDetail',
  'configuration.readRate': 'solutionDocs.quality.checks.configuration.readRate',
  'configuration.itemsTables': 'solutionDocs.quality.checks.configuration.itemsTables',
  'configuration.changes': 'solutionDocs.quality.checks.configuration.changes',
  'configuration.baseline': 'solutionDocs.quality.checks.configuration.baseline',
  'configuration.verification': 'solutionDocs.quality.checks.configuration.verification',
  'user.roles': 'solutionDocs.quality.checks.user.roles',
  'user.quickStart': 'solutionDocs.quality.checks.user.quickStart',
  'user.faq': 'solutionDocs.quality.checks.user.faq',
  'user.glossary': 'solutionDocs.quality.checks.user.glossary',
  'user.operations': 'solutionDocs.quality.checks.user.operations',
  'user.support': 'solutionDocs.quality.checks.user.support',
});

export function computeQuality(model, t) {
  const raw = buildChecks(model);
  const volumes = {};
  const qualityGaps = [];
  for (const key of VOLUME_KEYS) {
    const checks = raw[key].map((c) => {
      const points = Math.round(c.weight * c.ratio * 10) / 10;
      const gapKey = QUALITY_GAP_KEYS[key + '.' + c.key];
      const gap = c.ratio < 0.999 ? { code: 'QUALITY_GAP', volume: key, check: c.key, ratio: Math.round(c.ratio * 1000) / 1000, message: t(gapKey, c.detail) } : null;
      if (gap && !c.gapByWarning) qualityGaps.push(gap);
      const check = { key: c.key, label: t(QUALITY_CHECK_LABEL_KEYS[key + '.' + c.key]), weight: c.weight, points, ratio: Math.round(c.ratio * 1000) / 1000, gap: gap && !c.gapByWarning ? gap.message : null };
      if (c.gapByWarning) check.gapByWarning = c.gapByWarning;
      return check;
    });
    const score = Math.max(0, Math.min(100, Math.round(checks.reduce((n, c) => n + c.weight * c.ratio, 0))));
    volumes[key] = { score, grade: gradeOf(score), gradeLabel: t(GRADE_KEYS[gradeOf(score)]), checks };
  }
  let overallRaw = 0;
  for (const key of VOLUME_KEYS) overallRaw += volumes[key].score * VOLUME_WEIGHTS[key];
  const overallScore = Math.max(0, Math.min(100, Math.round(overallRaw)));
  const counts = computeCounts(model);
  const trace = computeTrace(model);
  return { volumes, overall: { score: overallScore, grade: gradeOf(overallScore), gradeLabel: t(GRADE_KEYS[gradeOf(overallScore)]) }, counts, trace, qualityGaps };
}

export function computeCounts(model) {
  const cfg = model.configuration; const dev = model.development; const users = model.users; const arch = model.architecture;
  const byStatus = (arr, key = 'status') => { const out = {}; for (const x of arr) { const k = x[key] || 'unspecified'; out[k] = (out[k] || 0) + 1; } return out; };
  const systems = arch?.context?.systems || [];
  const layers = arch?.layers || [];
  const components = layers.reduce((n, l) => n + l.components.length, 0);
  return {
    requirements: model.requirements.length, functions: model.functions.length, processes: model.processes.length,
    processSteps: model.processes.reduce((n, p) => n + p.steps.length, 0),
    interfaces: model.interfaces.length, interfaceFields: model.interfaces.reduce((n, x) => n + x.fields.length, 0),
    dataEntities: model.dataEntities.length, entityFields: model.dataEntities.reduce((n, e) => n + e.fields.length, 0),
    entityRelationships: model.dataEntities.reduce((n, e) => n + e.relationships.length, 0),
    systems: systems.length, contextFlows: arch?.context?.flows.length || 0, layers: layers.length, components,
    principles: arch?.principles.length || 0, decisions: arch?.decisions.length || 0, environments: arch?.environments.length || 0,
    nonFunctional: arch?.nonFunctional.length || 0, archRisks: arch?.risks.length || 0,
    configActivities: cfg?.activities.length || 0, configActivitiesByStatus: cfg ? { read: cfg.activities.filter((a) => a.status === 'read').length, unavailable: cfg.activities.filter((a) => a.status === 'unavailable').length, notProvided: cfg.activities.filter((a) => a.status === 'notProvided').length } : { read: 0, unavailable: 0, notProvided: 0 },
    configItems: cfg ? cfg.activities.reduce((n, a) => n + a.items.length, 0) : 0,
    configTables: cfg ? cfg.activities.reduce((n, a) => n + a.tables.length, 0) : 0,
    configRows: cfg ? cfg.activities.reduce((n, a) => n + a.tables.reduce((m, tb) => m + tb.rows.length, 0), 0) : 0,
    configChanges: cfg?.changes.length || 0, configVerificationSteps: cfg?.verificationSteps.length || 0,
    baselineStatus: cfg?.baseline ? cfg.baseline.status : null, baselineRows: cfg?.baseline?.rows.length || 0,
    devObjects: dev?.objects.length || 0, devObjectsByType: dev ? byStatus(dev.objects, 'type') : {}, devObjectsByModule: dev ? byStatus(dev.objects, 'module') : {}, devObjectsByStatus: dev ? byStatus(dev.objects, 'status') : {},
    devStandards: dev?.standards.length || 0, devBuildSequence: dev?.buildSequence.length || 0, devRepositoryLayout: dev?.repositoryLayout.length || 0, devChecklists: dev?.checklists.length || 0,
    roles: users?.roles.length || 0, quickStart: users?.quickStart.length || 0, faq: users?.faq.length || 0, support: users?.support.length || 0, glossary: users?.glossary.length || 0,
    evidence: model.evidence.length, evidenceByStatus: { provided: model.evidence.filter((e) => e.status === 'provided').length, missing: model.evidence.filter((e) => e.status === 'missing').length, unverified: model.evidence.filter((e) => e.status === 'unverified').length, unspecified: model.evidence.filter((e) => !e.status).length },
    openIssues: model.openIssues.length, openIssuesByStatus: byStatus(model.openIssues), stakeholders: model.project.stakeholders.length, milestones: model.project.timeline?.milestones.length || 0,
  };
}

export function computeTrace(model) {
  const fns = model.functions; const reqs = model.requirements;
  const fnIds = new Set(fns.map((f) => f.id));
  const reqIds = new Set(reqs.map((r) => r.id));
  const reqsCovered = reqs.filter((r) => r.functions.some((id) => fnIds.has(id)) || fns.some((f) => f.relates.requirements.includes(r.id)));
  const fnsWithReq = fns.filter((f) => f.relates.requirements.some((id) => reqIds.has(id)) || reqs.some((r) => r.functions.includes(f.id)));
  const fields = model.interfaces.flatMap((x) => x.fields);
  const requiredFields = fields.filter((x) => x.required === true).length;
  const mappedFields = fields.filter((x) => Boolean(x.targetName) || Boolean(x.transform)).length;
  const devObjects = model.development ? model.development.objects : [];
  const cfg = model.configuration;
  return {
    requirements: { total: reqs.length, covered: reqsCovered.length, coverage: reqs.length ? Math.round((reqsCovered.length / reqs.length) * 10000) / 10000 : null, uncoveredIds: reqs.filter((r) => !reqsCovered.includes(r)).map((r) => r.id) },
    functions: { total: fns.length, withRequirements: fnsWithReq.length, withLogic: fns.filter((f) => f.logic.length > 0).length, withRules: fns.filter((f) => f.businessRules.length > 0).length, withExceptions: fns.filter((f) => f.exceptions.length > 0).length, withAcceptance: fns.filter((f) => f.acceptanceCriteria.length > 0).length, withDescription: fns.filter((f) => Boolean(f.description)).length, withRelates: fns.filter((f) => Object.values(f.relates).some((a) => a.length > 0)).length },
    interfaces: { total: model.interfaces.length, withFields: model.interfaces.filter((x) => x.fields.length > 0).length, fields: fields.length, requiredFields, mappedFields },
    dataEntities: { total: model.dataEntities.length, withFields: model.dataEntities.filter((e) => e.fields.length > 0 || e.keyFields.length > 0).length, fields: model.dataEntities.reduce((n, e) => n + e.fields.length, 0), withRelationships: model.dataEntities.filter((e) => e.relationships.length > 0).length, relationships: model.dataEntities.reduce((n, e) => n + e.relationships.length, 0) },
    development: { objects: devObjects.length, withDependencies: devObjects.filter((o) => o.dependencies.length > 0).length, dependencyEdges: model.referenceGraph.edges.filter((e) => e.sourceType === 'developmentObject' && e.field === 'dependencies' && e.resolved).length, brokenDependencies: model.referenceGraph.broken.filter((e) => e.sourceType === 'developmentObject' && e.field === 'dependencies').length, withFunctions: devObjects.filter((o) => o.functions.length > 0).length, withOwner: devObjects.filter((o) => Boolean(o.owner) || Boolean(o.responsibility)).length, withPackage: devObjects.filter((o) => Boolean(o.package)).length, withTransport: devObjects.filter((o) => Boolean(o.transport)).length, buildSteps: model.development ? model.development.buildSequence.length : 0, dependencyCycles: model.dependencyCycles ? model.dependencyCycles.length : 0 },
    configuration: { activities: cfg ? cfg.activities.length : 0, read: cfg ? cfg.activities.filter((a) => a.status === 'read').length : 0, unavailable: cfg ? cfg.activities.filter((a) => a.status === 'unavailable').length : 0, notProvided: cfg ? cfg.activities.filter((a) => a.status === 'notProvided').length : 0, activitiesWithItemsOrTables: cfg ? cfg.activities.filter((a) => a.items.length > 0 || a.tables.length > 0).length : 0, linkedActivities: cfg ? cfg.activities.filter((a) => fns.some((f) => f.relates.configActivities.includes(a.id))).length : 0, baselineStatus: cfg?.baseline ? cfg.baseline.status : null, changes: cfg ? cfg.changes.length : 0, verificationSteps: cfg ? cfg.verificationSteps.length : 0 },
    users: { roles: model.users ? model.users.roles.length : 0, rolesWithFunctions: model.users ? model.users.roles.filter((r) => r.functions.length > 0).length : 0, quickStart: model.users ? model.users.quickStart.length : 0, faq: model.users ? model.users.faq.length : 0, support: model.users ? model.users.support.length : 0, glossary: model.users ? model.users.glossary.length : 0, rolesLinked: model.users ? model.users.roles.filter((r) => r.functions.some((id) => fnIds.has(id))).length : 0 },
    brokenReferences: model.referenceGraph.broken.filter((b) => b.code === 'BROKEN_REFERENCE').length,
  };
}
