import crypto from 'node:crypto';
import { CliError, normalizeSnapshotMeta } from './report-cli.mjs';
import { isIsoDate } from './fsutil.mjs';

export const ABAP_TEST_VERSION = '0.6.0';
export const ABAP_TEST_KIND = 'abap-test';
export const ABAP_TEST_SNAPSHOT_VERSION = 1;
export const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$/;
export const CASE_STATUSES = Object.freeze(['passed', 'failed', 'blocked', 'notRun']);
export const TEST_TYPES = Object.freeze(['unit', 'integration', 'regression', 'negative']);
export const PRIORITIES = Object.freeze(['high', 'medium', 'low']);
export const SEVERITIES = Object.freeze(['critical', 'high', 'medium', 'low']);
export const DEFECT_STATUSES = Object.freeze(['open', 'inProgress', 'closed']);
export const TYPE_BUCKETS = Object.freeze(['unit', 'integration', 'regression', 'negative', 'unspecified']);
export const PRIORITY_BUCKETS = Object.freeze(['high', 'medium', 'low', 'unspecified']);
export const WARNING_CODES = Object.freeze(['PASSED_WITHOUT_EVIDENCE', 'FAILED_WITHOUT_DEFECT', 'DEFECT_WITHOUT_CASE']);
export const HIGH_SEVERITIES = Object.freeze(['critical', 'high']);

const STATUS_TONES = Object.freeze({ passed: 'green', failed: 'red', blocked: 'amber', notRun: 'gray' });
const SEVERITY_TONES = Object.freeze({ critical: 'red', high: 'red', medium: 'amber', low: 'blue' });

function isObj(value) { return Boolean(value) && typeof value === 'object' && !Array.isArray(value); }
function snapFail(message) { throw new CliError('INVALID_SNAPSHOT', message); }
function metaFail(message) { throw new CliError('INVALID_SNAPSHOT_META', message); }
function sha256Hex(text) { return crypto.createHash('sha256').update(text, 'utf8').digest('hex'); }

function requiredText(value, where, max = 500) {
  if (typeof value !== 'string' || !value.trim()) snapFail(where + ' 必须是非空字符串');
  const text = value.trim();
  if (text.length > max) snapFail(where + ' 过长（最多 ' + max + ' 字符）');
  if (/[\u0000-\u001f\u007f]/.test(text)) snapFail(where + ' 不能包含控制字符或换行');
  return text;
}

function optionalText(value, where, max = 500) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') snapFail(where + ' 必须是字符串或省略');
  const text = value.trim();
  if (!text) return null;
  if (text.length > max) snapFail(where + ' 过长（最多 ' + max + ' 字符）');
  if (/[\u0000-\u001f\u007f]/.test(text)) snapFail(where + ' 不能包含控制字符或换行');
  return text;
}

function safeToken(value, where) {
  const text = requiredText(value, where, 64);
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(text)) snapFail(where + ' 必须是 1–64 位字母、数字、点、下划线或连字符，且以字母或数字开头');
  return text;
}

function normalizeTestMeta(rawMeta, sha256) {
  if (!isObj(rawMeta)) metaFail('快照缺少 meta 对象');
  if (rawMeta.synthetic !== true && rawMeta.synthetic !== false) metaFail('meta.synthetic 必须显式填写 true 或 false');
  if (typeof rawMeta.id !== 'string') metaFail('meta.id 必须是 2–64 位字母、数字、点、下划线或连字符组成的字符串');
  for (const key of ['capturedAt', 'source']) {
    if (typeof rawMeta[key] !== 'string' || !rawMeta[key].trim()) metaFail('meta.' + key + ' 必须是非空字符串');
    if (rawMeta[key].length > 500) metaFail('meta.' + key + ' 过长（最多 500 字符）');
    if (/[\u0000-\u001f\u007f]/.test(rawMeta[key])) metaFail('meta.' + key + ' 不能包含控制字符或换行');
  }
  if (!isIsoDate(rawMeta.asOf)) metaFail('meta.asOf 必须是有效 YYYY-MM-DD 日期');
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
  return { ...base, capturedAt: rawMeta.capturedAt.trim(), source: rawMeta.source.trim(), asOf: rawMeta.asOf, system };
}

function normalizeTarget(raw) {
  if (!isObj(raw)) snapFail('target 必须是对象');
  const hasObject = raw.object !== undefined && raw.object !== null;
  const hasProgram = raw.program !== undefined && raw.program !== null;
  if (!hasObject && !hasProgram) snapFail('target 必须提供 object（或别名 program）');
  const objectSource = requiredText(hasObject ? raw.object : raw.program, hasObject ? 'target.object' : 'target.program', 60).toUpperCase();
  if (!/^[A-Z][A-Z0-9_/]{1,39}$/.test(objectSource)) snapFail('target.object 必须是 2–40 位字母、数字、下划线或斜杠组成的 ABAP 对象名');
  if (hasObject && hasProgram) {
    const program = requiredText(raw.program, 'target.program', 60).toUpperCase();
    if (program !== objectSource) snapFail('target.object 与 target.program 同时提供时必须指向同一对象');
  }
  let pkg = null;
  if (raw.package !== undefined && raw.package !== null) {
    pkg = requiredText(raw.package, 'target.package', 40).toUpperCase();
    if (!(pkg === '$TMP' || /^[ZY][A-Z0-9_]{1,29}$/.test(pkg))) snapFail('target.package 只支持 $TMP 本地包或以 Z/Y 开头的自定义包');
  }
  let transport = null;
  if (raw.transport !== undefined && raw.transport !== null) {
    transport = requiredText(raw.transport, 'target.transport', 20).toUpperCase();
    if (!/^[A-Z0-9]{3}K\d{6}$/.test(transport)) snapFail('target.transport 格式应为 3 位请求前缀 + K + 6 位数字（如 DEVK900123）');
  }
  const specRef = optionalText(raw.specRef, 'target.specRef', 200);
  return { object: objectSource, package: pkg, transport, specRef };
}

function normalizeEnvironment(raw) {
  if (raw === undefined || raw === null) return null;
  if (!isObj(raw)) snapFail('environment 必须是对象或省略');
  const system = requiredText(raw.system, 'environment.system', 60);
  if (typeof raw.client !== 'string' && typeof raw.client !== 'number') snapFail('environment.client 必须是 3 位数字客户端（字符串或数字）');
  const client = String(raw.client).trim();
  if (!/^\d{3}$/.test(client)) snapFail('environment.client 必须是 3 位数字客户端（如 100）');
  const note = optionalText(raw.note, 'environment.note', 300);
  return { system, client, note };
}

function primitiveInput(value, where) {
  if (typeof value === 'string') return requiredText(value, where, 300);
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) snapFail(where + ' 必须是有限数字');
    return value;
  }
  if (typeof value === 'boolean') return value;
  snapFail(where + ' 只能是字符串、有限数字或布尔值');
  return null;
}

function normalizeInputs(value, where) {
  if (value === undefined || value === null) return null;
  if (typeof value === 'string') return requiredText(value, where, 500);
  if (Array.isArray(value)) {
    if (value.length > 50) snapFail(where + ' 最多 50 项');
    return value.map((item, index) => primitiveInput(item, where + '[' + index + ']'));
  }
  if (isObj(value)) {
    const entries = Object.entries(value);
    if (entries.length > 50) snapFail(where + ' 最多 50 个键');
    const result = {};
    for (const [key, item] of entries) {
      if (!key || key.length > 60) snapFail(where + ' 的键必须是非空字符串（最多 60 字符）');
      if (/[\u0000-\u001f\u007f]/.test(key)) snapFail(where + ' 的键不能包含控制字符或换行');
      result[key] = primitiveInput(item, where + '.' + key);
    }
    return result;
  }
  snapFail(where + ' 必须是字符串、数组、键值对象或省略');
  return null;
}

function normalizeExpected(value, where) {
  if (typeof value === 'string') return [requiredText(value, where, 500)];
  if (Array.isArray(value)) {
    if (value.length === 0) snapFail(where + ' 必须是非空数组或非空字符串');
    if (value.length > 20) snapFail(where + ' 最多 20 项');
    return value.map((item, index) => requiredText(item, where + '[' + index + ']', 500));
  }
  snapFail(where + ' 必须是非空字符串或非空字符串数组');
  return [];
}

function formatInputs(inputs, t) {
  if (inputs === null || inputs === undefined) return t('abapTest.values.none');
  if (typeof inputs === 'string') return inputs;
  if (Array.isArray(inputs)) return inputs.length ? inputs.map((item) => String(item)).join('；') : t('abapTest.values.none');
  const entries = Object.entries(inputs);
  if (!entries.length) return t('abapTest.values.none');
  return entries.map(([key, value]) => key + ' = ' + String(value)).join('；');
}

function emptyBucket() { return { total: 0, passed: 0, failed: 0, blocked: 0, notRun: 0 }; }

export function analyzeAbapTest(snapshot, { t, sha256 = '' } = {}) {
  if (typeof t !== 'function') throw new Error('abap-test 需要注入语言翻译函数 t');
  if (!isObj(snapshot)) snapFail('快照顶层必须是 JSON 对象');
  if (snapshot.schemaVersion !== ABAP_TEST_SNAPSHOT_VERSION) throw new CliError('UNSUPPORTED_SNAPSHOT_VERSION', '仅支持 schemaVersion: 1 的 ABAP 测试快照');
  const meta = normalizeTestMeta(snapshot.meta, sha256);
  const target = normalizeTarget(snapshot.target);
  const environment = normalizeEnvironment(snapshot.environment);

  if (!Array.isArray(snapshot.cases) || snapshot.cases.length === 0) snapFail('cases 必须是非空数组（至少一个测试用例；测试设计/执行快照不能为空）');
  if (snapshot.cases.length > 500) snapFail('cases 最多 500 个用例');
  const cases = [];
  const caseIds = new Set();
  snapshot.cases.forEach((raw, index) => {
    const where = 'cases[' + index + ']';
    if (!isObj(raw)) snapFail(where + ' 必须是对象');
    const id = safeToken(raw.id, where + '.id');
    if (caseIds.has(id)) snapFail(where + '.id 出现重复用例 ID: ' + id);
    caseIds.add(id);
    const title = requiredText(raw.title, where + '.title', 200);
    let type = 'unspecified';
    if (raw.type !== undefined && raw.type !== null) {
      if (!TEST_TYPES.includes(raw.type)) snapFail(where + '.type 必须是 unit、integration、regression 或 negative');
      type = raw.type;
    }
    let priority = 'unspecified';
    if (raw.priority !== undefined && raw.priority !== null) {
      if (!PRIORITIES.includes(raw.priority)) snapFail(where + '.priority 必须是 high、medium 或 low');
      priority = raw.priority;
    }
    if (!CASE_STATUSES.includes(raw.status)) snapFail(where + '.status 必须是 passed、failed、blocked 或 notRun');
    const status = raw.status;
    const hasWhen = raw.when !== undefined && raw.when !== null;
    const hasTrigger = raw.trigger !== undefined && raw.trigger !== null;
    if (hasWhen && hasTrigger) snapFail(where + '：when 与 trigger 为同一字段的别名，只能提供一种');
    if (!hasWhen && !hasTrigger) snapFail(where + ' 必须提供非空 when（或别名 trigger）');
    const trigger = requiredText(hasWhen ? raw.when : raw.trigger, where + (hasWhen ? '.when' : '.trigger'), 500);
    const hasThen = raw.then !== undefined && raw.then !== null;
    const hasExpected = raw.expected !== undefined && raw.expected !== null;
    if (hasThen && hasExpected) snapFail(where + '：then 与 expected 为同一字段的别名，只能提供一种');
    if (!hasThen && !hasExpected) snapFail(where + ' 必须提供非空 then（或别名 expected）');
    const expected = normalizeExpected(hasThen ? raw.then : raw.expected, where + (hasThen ? '.then' : '.expected'));
    const given = optionalText(raw.given, where + '.given', 500);
    const inputs = normalizeInputs(raw.inputs, where + '.inputs');
    const actual = optionalText(raw.actual, where + '.actual', 500);
    const evidence = optionalText(raw.evidence, where + '.evidence', 500);
    const note = optionalText(raw.note, where + '.note', 500);
    let defectId = null;
    if (raw.defectId !== undefined && raw.defectId !== null) defectId = safeToken(raw.defectId, where + '.defectId');
    if (status === 'passed' && !actual && !evidence) snapFail(where + '：status=passed 必须至少提供非空 actual 或 evidence');
    if (status === 'failed' && !actual && !evidence) snapFail(where + '：status=failed 必须至少提供非空 actual 或 evidence');
    if (status === 'blocked' && !note) snapFail(where + '：status=blocked 必须提供非空 note');
    cases.push({ id, title, type, priority, given, inputs, trigger, expected, status, actual, evidence, defectId, note, warnings: [] });
  });

  const rawDefects = snapshot.defects === undefined || snapshot.defects === null ? [] : snapshot.defects;
  if (!Array.isArray(rawDefects)) snapFail('defects 必须是数组或省略');
  if (rawDefects.length > 200) snapFail('defects 最多 200 个缺陷');
  const defects = [];
  const defectMap = new Map();
  rawDefects.forEach((raw, index) => {
    const where = 'defects[' + index + ']';
    if (!isObj(raw)) snapFail(where + ' 必须是对象');
    const id = safeToken(raw.id, where + '.id');
    if (defectMap.has(id)) snapFail(where + '.id 出现重复缺陷 ID: ' + id);
    const title = requiredText(raw.title, where + '.title', 200);
    if (!SEVERITIES.includes(raw.severity)) snapFail(where + '.severity 必须是 critical、high、medium 或 low');
    if (!DEFECT_STATUSES.includes(raw.status)) snapFail(where + '.status 必须是 open、inProgress 或 closed');
    const linkedIds = [];
    if (raw.caseIds !== undefined && raw.caseIds !== null) {
      if (!Array.isArray(raw.caseIds)) snapFail(where + '.caseIds 必须是用例 ID 数组');
      raw.caseIds.forEach((item, cIndex) => {
        const caseId = safeToken(item, where + '.caseIds[' + cIndex + ']');
        if (!caseIds.has(caseId)) snapFail(where + '.caseIds 引用未知用例: ' + caseId);
        if (!linkedIds.includes(caseId)) linkedIds.push(caseId);
      });
    }
    const note = optionalText(raw.note, where + '.note', 500);
    const defect = { id, title, severity: raw.severity, status: raw.status, caseIds: linkedIds, note };
    defectMap.set(id, defect);
    defects.push(defect);
  });
  for (const item of cases) {
    if (item.defectId !== null && !defectMap.has(item.defectId)) snapFail('用例 ' + item.id + ' 的 defectId 引用未知缺陷: ' + item.defectId);
  }
  for (const defect of defects) {
    const linked = [];
    for (const item of cases) {
      if (item.defectId === defect.id || defect.caseIds.includes(item.id)) linked.push(item.id);
    }
    defect.caseIds = linked;
  }

  const warnings = [];
  const warn = (code, context = {}) => {
    const key = 'abapTest.warnings.' + code;
    warnings.push({ code, message: t(key, context), ...context });
  };
  for (const item of cases) {
    if (item.status === 'passed' && !item.evidence) { item.warnings.push('PASSED_WITHOUT_EVIDENCE'); warn('PASSED_WITHOUT_EVIDENCE', { caseId: item.id }); }
    if (item.status === 'failed' && !item.defectId) { item.warnings.push('FAILED_WITHOUT_DEFECT'); warn('FAILED_WITHOUT_DEFECT', { caseId: item.id }); }
  }
  for (const defect of defects) {
    if (defect.caseIds.length === 0) warn('DEFECT_WITHOUT_CASE', { defectId: defect.id });
  }

  const counts = { total: cases.length, passed: 0, failed: 0, blocked: 0, notRun: 0, executed: 0, unexecuted: 0 };
  const typeCoverage = {};
  for (const bucket of TYPE_BUCKETS) typeCoverage[bucket] = emptyBucket();
  const priorityCoverage = {};
  for (const bucket of PRIORITY_BUCKETS) priorityCoverage[bucket] = emptyBucket();
  for (const item of cases) {
    counts[item.status] += 1;
    for (const bucket of [typeCoverage[item.type], priorityCoverage[item.priority]]) {
      bucket.total += 1;
      bucket[item.status] += 1;
    }
  }
  counts.executed = counts.passed + counts.failed;
  counts.unexecuted = counts.blocked + counts.notRun;

  const percent = (numerator, denominator) => (denominator > 0 ? Math.round((numerator / denominator) * 1000) / 10 : null);
  const passRate = {
    executedBasis: { passed: counts.passed, executed: counts.executed, percent: percent(counts.passed, counts.executed) },
    totalBasis: { passed: counts.passed, total: counts.total, percent: percent(counts.passed, counts.total) },
  };

  const defectSummary = {
    total: defects.length, open: 0, closed: 0, unclosedHighCritical: 0, unclosedHigh: 0, unclosedCritical: 0,
    bySeverity: { critical: 0, high: 0, medium: 0, low: 0 },
    byStatus: { open: 0, inProgress: 0, closed: 0 },
  };
  for (const defect of defects) {
    defectSummary.bySeverity[defect.severity] += 1;
    defectSummary.byStatus[defect.status] += 1;
    if (defect.status === 'closed') {
      defectSummary.closed += 1;
    } else {
      defectSummary.open += 1;
      if (HIGH_SEVERITIES.includes(defect.severity)) defectSummary.unclosedHighCritical += 1;
      if (defect.severity === 'high') defectSummary.unclosedHigh += 1;
      if (defect.severity === 'critical') defectSummary.unclosedCritical += 1;
    }
  }
  const otherOpenDefects = defectSummary.open - defectSummary.unclosedHighCritical;

  const blockers = cases.filter((item) => item.status === 'failed' || item.status === 'blocked');
  const notRunCases = cases.filter((item) => item.status === 'notRun');

  const reasonCodes = [];
  if (counts.failed > 0) reasonCodes.push('TEST_FAILED');
  if (defectSummary.unclosedHighCritical > 0) reasonCodes.push('OPEN_HIGH_CRITICAL_DEFECT');
  if (counts.blocked > 0) reasonCodes.push('BLOCKED_CASES');
  if (counts.notRun > 0) reasonCodes.push('NOT_RUN_CASES');
  if (warnings.length > 0) reasonCodes.push('EVIDENCE_WARNINGS');
  if (otherOpenDefects > 0) reasonCodes.push('OPEN_DEFECTS');
  let tone;
  if (counts.failed > 0 || defectSummary.unclosedHighCritical > 0) tone = 'red';
  else if (counts.blocked > 0 || counts.notRun > 0 || warnings.length > 0 || otherOpenDefects > 0) tone = 'amber';
  else tone = 'green';
  const verdictKey = 'abapTest.verdict.' + tone;
  const verdict = t(verdictKey, {
    total: counts.total, passed: counts.passed, failed: counts.failed, blocked: counts.blocked, notRun: counts.notRun,
    executed: counts.executed, warnings: warnings.length, openDefects: defectSummary.open, unclosedHighCritical: defectSummary.unclosedHighCritical,
  });
  const warningCodes = [...new Set(warnings.map((warning) => warning.code))];
  const resultSummary = {
    counts, passRate, typeCoverage, priorityCoverage,
    defects: defectSummary,
    warnings: { total: warnings.length, codes: warningCodes },
    reasonCodes,
  };
  return { meta, target, environment, cases, defects, blockers, notRunCases, warnings, resultSummary, tone, verdict };
}

function coverageRows(coverage, buckets, prefix, t) {
  return buckets.map((bucket) => {
    const key = prefix + '.' + bucket;
    const value = coverage[bucket];
    return [t(key), String(value.passed), String(value.failed), String(value.blocked), String(value.notRun), String(value.total)];
  });
}

export function buildAbapTestReport(analysis, { t, generatedAt, language = 'zh-CN', reportId } = {}) {
  if (typeof t !== 'function') throw new Error('abap-test 需要注入语言翻译函数 t');
  if (!analysis || typeof analysis !== 'object') throw new Error('abap-test 需要分析结果');
  const a = analysis;
  const rs = a.resultSummary;
  const id = reportId || a.meta.id;
  if (!SAFE_ID.test(id)) throw new CliError('INVALID_ID', '报告 id 需为 2–64 位字母、数字、点、下划线或连字符，并以字母或数字开头');
  const formatPercent = (value) => (value === null ? t('abapTest.values.notApplicable') : t('abapTest.values.percent', { value }));
  const executedRate = rs.passRate.executedBasis;
  const totalRate = rs.passRate.totalBasis;
  const typeLabel = (key) => { const full = 'abapTest.types.' + key; return t(full); };
  const priorityLabel = (key) => { const full = 'abapTest.priorities.' + key; return t(full); };
  const statusLabel = (key) => { const full = 'abapTest.statuses.' + key; return t(full); };
  const severityLabel = (key) => { const full = 'abapTest.severities.' + key; return t(full); };
  const defectStatusLabel = (key) => { const full = 'abapTest.defectStatuses.' + key; return t(full); };

  const summaryBase = t('abapTest.summary', {
    asOf: a.meta.asOf, total: rs.counts.total, passed: rs.counts.passed, failed: rs.counts.failed, blocked: rs.counts.blocked, notRun: rs.counts.notRun,
    executed: rs.counts.executed, passRate: formatPercent(executedRate.percent), passRateTotal: formatPercent(totalRate.percent),
    defects: rs.defects.total, openDefects: rs.defects.open, unclosedHighCritical: rs.defects.unclosedHighCritical, warnings: rs.warnings.total,
  });
  const summary = rs.reasonCodes.length
    ? summaryBase + ' ' + t('abapTest.reasonCodesLine', { codes: rs.reasonCodes.join('、') })
    : summaryBase;
  const kpis = [
    { label: t('abapTest.kpis.total.label'), value: String(rs.counts.total), note: t('abapTest.kpis.total.note', { unit: rs.typeCoverage.unit.total, integration: rs.typeCoverage.integration.total, regression: rs.typeCoverage.regression.total, negative: rs.typeCoverage.negative.total, unspecified: rs.typeCoverage.unspecified.total }) },
    { label: t('abapTest.kpis.passed.label'), value: String(rs.counts.passed), note: t('abapTest.kpis.passed.note') },
    { label: t('abapTest.kpis.failed.label'), value: String(rs.counts.failed), note: t('abapTest.kpis.failed.note') },
    { label: t('abapTest.kpis.blocked.label'), value: String(rs.counts.blocked), note: t('abapTest.kpis.blocked.note') },
    { label: t('abapTest.kpis.notRun.label'), value: String(rs.counts.notRun), note: t('abapTest.kpis.notRun.note') },
    { label: t('abapTest.kpis.passRate.label'), value: formatPercent(executedRate.percent), note: t('abapTest.kpis.passRate.note', { passed: executedRate.passed, executed: executedRate.executed, totalBasis: formatPercent(totalRate.percent) }) },
    { label: t('abapTest.kpis.defects.label'), value: String(rs.defects.open), note: t('abapTest.kpis.defects.note', { total: rs.defects.total, unclosedHighCritical: rs.defects.unclosedHighCritical }) },
  ];

  const env = a.environment;
  const scopeRows = [
    [t('abapTest.scope.object'), { text: a.target.object, mono: true, nowrap: true }],
    [t('abapTest.scope.package'), a.target.package ? { text: a.target.package, mono: true, nowrap: true } : t('abapTest.values.notProvided')],
    [t('abapTest.scope.transport'), a.target.transport ? { text: a.target.transport, mono: true, nowrap: true } : t('abapTest.values.notProvided')],
    [t('abapTest.scope.specRef'), a.target.specRef || t('abapTest.values.notProvided')],
    [t('abapTest.scope.environmentSystem'), env ? env.system : t('abapTest.values.notProvided')],
    [t('abapTest.scope.environmentClient'), env ? { text: env.client, mono: true } : t('abapTest.values.notProvided')],
    [t('abapTest.scope.environmentNote'), env && env.note ? env.note : t('abapTest.values.notProvided')],
    [t('abapTest.scope.asOf'), a.meta.asOf],
    [t('abapTest.scope.capturedAt'), a.meta.capturedAt],
    [t('abapTest.scope.source'), a.meta.source],
  ];

  const typeRows = coverageRows(rs.typeCoverage, TYPE_BUCKETS, 'abapTest.types', t);
  const priorityRows = coverageRows(rs.priorityCoverage, PRIORITY_BUCKETS, 'abapTest.priorities', t);

  const caseItems = a.cases.map((item) => {
    const bullets = [];
    if (item.given) bullets.push(t('abapTest.case.given', { given: item.given }));
    if (item.inputs !== null) bullets.push(t('abapTest.case.inputs', { inputs: formatInputs(item.inputs, t) }));
    bullets.push(t('abapTest.case.expected', { expected: item.expected.join('；') }));
    if (item.actual) bullets.push(t('abapTest.case.actual', { actual: item.actual }));
    if (item.evidence) bullets.push(t('abapTest.case.evidence', { evidence: item.evidence }));
    if (item.note) bullets.push(t('abapTest.case.note', { note: item.note }));
    if (item.warnings.length) {
      const warningTexts = item.warnings.map((code) => t('abapTest.case.warningLine', { code }));
      bullets.push(t('abapTest.case.warnings', { warnings: warningTexts.join('；') }));
    }
    const meta = [
      { label: t('abapTest.case.metaType'), value: typeLabel(item.type) },
      { label: t('abapTest.case.metaPriority'), value: priorityLabel(item.priority) },
      { label: t('abapTest.case.metaStatus'), value: statusLabel(item.status) },
      { label: t('abapTest.case.metaDefect'), value: item.defectId || t('abapTest.values.none') },
    ];
    return {
      title: t('abapTest.case.itemTitle', { id: item.id, title: item.title }),
      badge: statusLabel(item.status),
      tone: STATUS_TONES[item.status],
      body: t('abapTest.case.trigger', { trigger: item.trigger }),
      bullets,
      meta,
    };
  });

  const blockerRows = a.blockers.map((item) => {
    const detail = item.status === 'blocked'
      ? (item.note || t('abapTest.values.notProvided'))
      : (item.actual || item.evidence || item.note || t('abapTest.values.notProvided'));
    return [
      { text: item.id, mono: true, nowrap: true },
      item.title,
      { badge: statusLabel(item.status), tone: STATUS_TONES[item.status] },
      priorityLabel(item.priority),
      item.defectId ? { text: item.defectId, mono: true, nowrap: true } : t('abapTest.values.none'),
      detail,
    ];
  });
  const notRunRows = a.notRunCases.map((item) => [
    { text: item.id, mono: true, nowrap: true },
    item.title,
    typeLabel(item.type),
    priorityLabel(item.priority),
    item.note || t('abapTest.values.notProvided'),
  ]);
  const defectRows = a.defects.map((defect) => [
    { text: defect.id, mono: true, nowrap: true },
    defect.title,
    { badge: severityLabel(defect.severity), tone: SEVERITY_TONES[defect.severity] },
    { badge: defectStatusLabel(defect.status), tone: defect.status === 'closed' ? 'green' : 'red' },
    defect.caseIds.length ? { text: defect.caseIds.join(', '), mono: true } : t('abapTest.values.none'),
    defect.note || t('abapTest.values.none'),
  ]);
  const warningItems = a.warnings.map((warning) => ({ title: warning.code, badge: t('abapTest.badges.warning'), tone: 'amber', body: warning.message }));

  const sections = [
    {
      id: 'scope', kind: 'table', title: t('abapTest.sections.scope.title'), description: t('abapTest.sections.scope.description'), emptyText: t('abapTest.sections.scope.empty'),
      columns: [{ label: t('abapTest.columns.scopeItem') }, { label: t('abapTest.columns.scopeValue') }], rows: scopeRows,
    },
    {
      id: 'typeCoverage', kind: 'table', title: t('abapTest.sections.typeCoverage.title'), description: t('abapTest.sections.typeCoverage.description'), emptyText: t('abapTest.sections.typeCoverage.empty'),
      columns: [{ label: t('abapTest.columns.testType') }, { label: t('abapTest.columns.passed') }, { label: t('abapTest.columns.failed') }, { label: t('abapTest.columns.blocked') }, { label: t('abapTest.columns.notRun') }, { label: t('abapTest.columns.total') }],
      rows: typeRows,
    },
    {
      id: 'priorityCoverage', kind: 'table', title: t('abapTest.sections.priorityCoverage.title'), description: t('abapTest.sections.priorityCoverage.description'), emptyText: t('abapTest.sections.priorityCoverage.empty'),
      columns: [{ label: t('abapTest.columns.priority') }, { label: t('abapTest.columns.passed') }, { label: t('abapTest.columns.failed') }, { label: t('abapTest.columns.blocked') }, { label: t('abapTest.columns.notRun') }, { label: t('abapTest.columns.total') }],
      rows: priorityRows,
    },
    {
      id: 'cases', kind: 'list', title: t('abapTest.sections.cases.title'), description: t('abapTest.sections.cases.description'), emptyText: t('abapTest.sections.cases.empty'), items: caseItems,
    },
    {
      id: 'blockers', kind: 'table', title: t('abapTest.sections.blockers.title'), description: t('abapTest.sections.blockers.description'), emptyText: t('abapTest.sections.blockers.empty'),
      columns: [{ label: t('abapTest.columns.caseId') }, { label: t('abapTest.columns.caseTitle') }, { label: t('abapTest.columns.status') }, { label: t('abapTest.columns.priority') }, { label: t('abapTest.columns.defect') }, { label: t('abapTest.columns.detail') }],
      rows: blockerRows,
    },
    {
      id: 'notRun', kind: 'table', title: t('abapTest.sections.notRun.title'), description: t('abapTest.sections.notRun.description'), emptyText: t('abapTest.sections.notRun.empty'),
      columns: [{ label: t('abapTest.columns.caseId') }, { label: t('abapTest.columns.caseTitle') }, { label: t('abapTest.columns.testType') }, { label: t('abapTest.columns.priority') }, { label: t('abapTest.columns.note') }],
      rows: notRunRows,
    },
    {
      id: 'defects', kind: 'table', title: t('abapTest.sections.defects.title'), description: t('abapTest.sections.defects.description'), emptyText: t('abapTest.sections.defects.empty'),
      columns: [{ label: t('abapTest.columns.defectId') }, { label: t('abapTest.columns.defectTitle') }, { label: t('abapTest.columns.severity') }, { label: t('abapTest.columns.defectStatus') }, { label: t('abapTest.columns.linkedCases') }, { label: t('abapTest.columns.note') }],
      rows: defectRows,
    },
    {
      id: 'gaps', kind: 'list', title: t('abapTest.sections.gaps.title'), description: t('abapTest.sections.gaps.description'), emptyText: t('abapTest.sections.gaps.empty'), items: warningItems,
    },
    {
      id: 'evidencePolicy', kind: 'paragraph', title: t('abapTest.sections.evidencePolicy.title'), description: t('abapTest.sections.evidencePolicy.description'), emptyText: t('abapTest.sections.evidencePolicy.empty'),
      paragraphs: [t('abapTest.evidencePolicy.paragraph1'), t('abapTest.evidencePolicy.paragraph2'), t('abapTest.evidencePolicy.paragraph3'), t('abapTest.evidencePolicy.paragraph4')],
    },
  ];
  const notices = [
    t('abapTest.notices.readOnly'), t('abapTest.notices.snapshotScope'), t('abapTest.notices.passRate'),
    t('abapTest.notices.notAtc'), t('abapTest.notices.notSignoff'), t('abapTest.notices.toneRule'),
  ];
  return {
    kind: ABAP_TEST_KIND,
    id,
    title: t('abapTest.reportTitle'),
    subtitle: t('abapTest.subtitle'),
    verdict: a.verdict,
    tone: a.tone,
    language,
    generatedAt,
    summary,
    kpis,
    sections,
    notices,
    snapshot: a.meta,
    target: a.target,
    environment: a.environment,
    cases: a.cases,
    defects: a.defects,
    blockers: a.blockers,
    notRunCases: a.notRunCases,
    warnings: a.warnings,
    resultSummary: rs,
  };
}
