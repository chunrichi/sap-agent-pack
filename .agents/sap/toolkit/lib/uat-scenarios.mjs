import { CliError, normalizeSnapshotMeta } from './report-cli.mjs';
import { isIsoDate } from './fsutil.mjs';

export const UAT_SCENARIOS_VERSION = '0.8.0';
export const UAT_SCENARIO_SNAPSHOT_VERSION = 1;
export const SAFE_REPORT_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$/;
export const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;

export const STEP_RESULTS = Object.freeze(['passed', 'failed', 'blocked', 'notRun']);
export const SCENARIO_RESULTS = Object.freeze(['passed', 'failed', 'blocked', 'inProgress', 'notRun']);
export const DEFECT_SEVERITIES = Object.freeze(['critical', 'high', 'medium', 'low']);
export const DEFECT_STATUSES = Object.freeze(['open', 'inProgress', 'fixed', 'closed', 'rejected']);
export const PRIORITIES = Object.freeze(['critical', 'high', 'medium', 'low']);
export const SCOPE_KINDS = Object.freeze(['UAT', 'SIT']);
export const UNCLOSED_DEFECT_STATUSES = Object.freeze(['open', 'inProgress', 'fixed']);

export const WARNING_CODES = Object.freeze([
  'DUPLICATE_DEFECT',
  'ORPHAN_DEFECT',
  'DEFECT_UNKNOWN_SCENARIO',
  'DEFECT_UNKNOWN_STEP',
  'DEFECT_STEP_MISMATCH',
  'UNKNOWN_DEFECT_ID',
  'FAILED_STEP_WITHOUT_DEFECT'
]);

export const TONE_REASON_CODES = Object.freeze([
  'FAILED_STEPS',
  'UNCLOSED_HIGH_DEFECTS',
  'BLOCKED_STEPS',
  'NOT_RUN_STEPS',
  'UNCLOSED_MEDIUM_LOW_DEFECTS'
]);

export const UAT_LIMITS = Object.freeze({
  scenarios: 200,
  stepsPerScenario: 100,
  stepsTotal: 2000,
  defects: 1000,
  criteriaPerList: 50,
  scenarioId: 64,
  stepId: 64,
  defectId: 64,
  title: 200,
  description: 2000,
  owner: 120,
  action: 500,
  expected: 500,
  actual: 1000,
  evidence: 1000,
  defectTitle: 300,
  defectNote: 1000,
  metaText: 200,
  round: 40,
  scopeText: 120,
  criteriaItem: 300,
  environment: 500,
  environmentObject: 2000
});

export const UAT_LABEL_KEYS = Object.freeze({
  stepResult: Object.freeze({
    passed: 'uatScenarios.stepResult.passed',
    failed: 'uatScenarios.stepResult.failed',
    blocked: 'uatScenarios.stepResult.blocked',
    notRun: 'uatScenarios.stepResult.notRun'
  }),
  scenarioResult: Object.freeze({
    passed: 'uatScenarios.scenarioResult.passed',
    failed: 'uatScenarios.scenarioResult.failed',
    blocked: 'uatScenarios.scenarioResult.blocked',
    inProgress: 'uatScenarios.scenarioResult.inProgress',
    notRun: 'uatScenarios.scenarioResult.notRun'
  }),
  severity: Object.freeze({
    critical: 'uatScenarios.severity.critical',
    high: 'uatScenarios.severity.high',
    medium: 'uatScenarios.severity.medium',
    low: 'uatScenarios.severity.low'
  }),
  priority: Object.freeze({
    critical: 'uatScenarios.priority.critical',
    high: 'uatScenarios.priority.high',
    medium: 'uatScenarios.priority.medium',
    low: 'uatScenarios.priority.low'
  }),
  defectStatus: Object.freeze({
    open: 'uatScenarios.defectStatus.open',
    inProgress: 'uatScenarios.defectStatus.inProgress',
    fixed: 'uatScenarios.defectStatus.fixed',
    closed: 'uatScenarios.defectStatus.closed',
    rejected: 'uatScenarios.defectStatus.rejected'
  }),
  scopeKind: Object.freeze({
    UAT: 'uatScenarios.scopeKind.UAT',
    SIT: 'uatScenarios.scopeKind.SIT'
  })
});

const WARNING_KEYS = Object.freeze({
  DUPLICATE_DEFECT: 'uatScenarios.warnings.DUPLICATE_DEFECT',
  ORPHAN_DEFECT: 'uatScenarios.warnings.ORPHAN_DEFECT',
  DEFECT_UNKNOWN_SCENARIO: 'uatScenarios.warnings.DEFECT_UNKNOWN_SCENARIO',
  DEFECT_UNKNOWN_STEP: 'uatScenarios.warnings.DEFECT_UNKNOWN_STEP',
  DEFECT_STEP_MISMATCH: 'uatScenarios.warnings.DEFECT_STEP_MISMATCH',
  UNKNOWN_DEFECT_ID: 'uatScenarios.warnings.UNKNOWN_DEFECT_ID',
  FAILED_STEP_WITHOUT_DEFECT: 'uatScenarios.warnings.FAILED_STEP_WITHOUT_DEFECT'
});

export const UAT_COLUMN_KEYS = Object.freeze({
  scenarioId: 'uatScenarios.columns.scenarioId',
  scenario: 'uatScenarios.columns.scenario',
  priority: 'uatScenarios.columns.priority',
  owner: 'uatScenarios.columns.owner',
  stepCount: 'uatScenarios.columns.stepCount',
  passed: 'uatScenarios.columns.passed',
  failed: 'uatScenarios.columns.failed',
  blocked: 'uatScenarios.columns.blocked',
  notRun: 'uatScenarios.columns.notRun',
  scenarioResult: 'uatScenarios.columns.scenarioResult',
  severity: 'uatScenarios.columns.severity',
  open: 'uatScenarios.columns.open',
  inProgress: 'uatScenarios.columns.inProgress',
  fixed: 'uatScenarios.columns.fixed',
  closed: 'uatScenarios.columns.closed',
  rejected: 'uatScenarios.columns.rejected',
  defectTotal: 'uatScenarios.columns.defectTotal',
  unclosed: 'uatScenarios.columns.unclosed',
  stepId: 'uatScenarios.columns.stepId',
  action: 'uatScenarios.columns.action',
  expected: 'uatScenarios.columns.expected',
  stepResult: 'uatScenarios.columns.stepResult',
  actual: 'uatScenarios.columns.actual',
  evidence: 'uatScenarios.columns.evidence',
  defectIds: 'uatScenarios.columns.defectIds',
  defectId: 'uatScenarios.columns.defectId',
  defectTitle: 'uatScenarios.columns.defectTitle',
  defectSeverity: 'uatScenarios.columns.defectSeverity',
  defectStatus: 'uatScenarios.columns.defectStatus',
  defectScenarioId: 'uatScenarios.columns.defectScenarioId',
  defectStepId: 'uatScenarios.columns.defectStepId',
  defectNote: 'uatScenarios.columns.defectNote'
});

const CONTROL_ID = /[\u0000-\u001f\u007f]/;
const CONTROL_TEXT = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;

function isObj(value) { return Boolean(value) && typeof value === 'object' && !Array.isArray(value); }
function fail(code, message) { throw new CliError(code, message); }

function reqStr(value, where, max, code) {
  if (typeof value !== 'string' || !value.trim()) fail(code, where + ' 必须是非空字符串');
  const text = value.trim();
  if (text.length > max) fail('UAT_TOO_LARGE', where + ' 超过长度上限 ' + max + ' 字符');
  if (CONTROL_TEXT.test(text)) fail(code, where + ' 不能包含控制字符');
  return text;
}

function optStr(value, where, max, code) {
  if (value === undefined || value === null) return null;
  return reqStr(value, where, max, code);
}

function reqId(value, where, code) {
  if (typeof value !== 'string' || !value.trim()) fail(code, where + ' 必须是非空字符串 ID');
  const id = value.trim();
  if (!SAFE_ID.test(id)) fail(code, where + ' 需为 1–64 位字母、数字、点、下划线或连字符，且以字母或数字开头');
  return id;
}

function metaText(value, where, max, required = true) {
  if (value === undefined || value === null) {
    if (required) fail('INVALID_SNAPSHOT_META', where + ' 必须是非空字符串');
    return null;
  }
  if (typeof value !== 'string' || !value.trim()) fail('INVALID_SNAPSHOT_META', where + ' 必须是非空字符串');
  const text = value.trim();
  if (text.length > max) fail('INVALID_SNAPSHOT_META', where + ' 超过长度上限 ' + max + ' 字符');
  if (CONTROL_TEXT.test(text)) fail('INVALID_SNAPSHOT_META', where + ' 不能包含控制字符');
  return text;
}

function normalizeRound(raw) {
  if (raw === undefined || raw === null) return null;
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) fail('INVALID_SNAPSHOT_META', 'meta.round 必须是有限数字或非空字符串');
    return String(raw);
  }
  if (typeof raw !== 'string') fail('INVALID_SNAPSHOT_META', 'meta.round 必须是字符串或数字');
  const text = raw.trim();
  if (!text) fail('INVALID_SNAPSHOT_META', 'meta.round 必须是非空字符串或省略');
  if (text.length > UAT_LIMITS.round) fail('INVALID_SNAPSHOT_META', 'meta.round 超过长度上限 ' + UAT_LIMITS.round + ' 字符');
  if (CONTROL_TEXT.test(text)) fail('INVALID_SNAPSHOT_META', 'meta.round 不能包含控制字符');
  return text;
}

function normalizeMeta(rawMeta, sha256) {
  if (!isObj(rawMeta)) fail('INVALID_SNAPSHOT_META', '快照缺少 meta 对象');
  if (rawMeta.synthetic !== true && rawMeta.synthetic !== false) fail('INVALID_SNAPSHOT_META', 'meta.synthetic 必须显式填写 true 或 false');
  if (typeof rawMeta.id !== 'string') fail('INVALID_SNAPSHOT_META', 'meta.id 必须是字符串');
  const base = normalizeSnapshotMeta(rawMeta, sha256);
  let system = null;
  if (rawMeta.system !== undefined && rawMeta.system !== null) {
    if (typeof rawMeta.system === 'string') system = metaText(rawMeta.system, 'meta.system', UAT_LIMITS.metaText);
    else if (isObj(rawMeta.system)) system = rawMeta.system;
    else fail('INVALID_SNAPSHOT_META', 'meta.system 必须是字符串或对象');
  }
  if (!isIsoDate(rawMeta.asOf)) fail('INVALID_SNAPSHOT_META', 'meta.asOf 必须是有效 YYYY-MM-DD 日期');
  return {
    id: base.id,
    synthetic: base.synthetic,
    capturedAt: metaText(rawMeta.capturedAt, 'meta.capturedAt', UAT_LIMITS.metaText),
    source: metaText(rawMeta.source, 'meta.source', UAT_LIMITS.metaText),
    system,
    asOf: rawMeta.asOf,
    round: normalizeRound(rawMeta.round),
    sha256
  };
}

function normalizeScope(raw) {
  if (!isObj(raw)) fail('INVALID_SCOPE', 'scope 必须是对象');
  if (typeof raw.kind !== 'string' || !SCOPE_KINDS.includes(raw.kind.trim())) fail('INVALID_SCOPE', 'scope.kind 必须是 UAT 或 SIT');
  return {
    kind: raw.kind.trim(),
    module: optStr(raw.module, 'scope.module', UAT_LIMITS.scopeText, 'INVALID_SCOPE'),
    process: optStr(raw.process, 'scope.process', UAT_LIMITS.scopeText, 'INVALID_SCOPE'),
    tester: optStr(raw.tester, 'scope.tester', UAT_LIMITS.scopeText, 'INVALID_SCOPE')
  };
}

function normalizeEnvironment(raw) {
  if (raw === undefined || raw === null) return null;
  if (typeof raw === 'string') {
    const text = raw.trim();
    if (!text) fail('INVALID_SNAPSHOT', 'environment 必须是非空字符串或对象');
    if (text.length > UAT_LIMITS.environment) fail('UAT_TOO_LARGE', 'environment 超过长度上限 ' + UAT_LIMITS.environment + ' 字符');
    if (CONTROL_TEXT.test(text)) fail('INVALID_SNAPSHOT', 'environment 不能包含控制字符');
    return text;
  }
  if (isObj(raw)) {
    const text = JSON.stringify(raw);
    if (text.length > UAT_LIMITS.environmentObject) fail('UAT_TOO_LARGE', 'environment 对象序列化后超过长度上限 ' + UAT_LIMITS.environmentObject + ' 字符');
    return text;
  }
  fail('INVALID_SNAPSHOT', 'environment 必须是字符串或对象');
}

function normalizeCriteria(raw, where) {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) fail('INVALID_SNAPSHOT', where + ' 必须是字符串数组');
  if (raw.length > UAT_LIMITS.criteriaPerList) fail('UAT_TOO_LARGE', where + ' 最多 ' + UAT_LIMITS.criteriaPerList + ' 条');
  return raw.map((value, index) => reqStr(value, where + '[' + index + ']', UAT_LIMITS.criteriaItem, 'INVALID_SNAPSHOT'));
}

function normalizeScenarios(rawScenarios) {
  if (rawScenarios === undefined || rawScenarios === null) fail('NO_SCENARIOS', '必须提供非空的 scenarios 数组');
  if (!Array.isArray(rawScenarios)) fail('NO_SCENARIOS', 'scenarios 必须是非空数组');
  if (rawScenarios.length === 0) fail('NO_SCENARIOS', 'scenarios 不能为空');
  if (rawScenarios.length > UAT_LIMITS.scenarios) fail('UAT_TOO_LARGE', 'scenarios 超过上限 ' + UAT_LIMITS.scenarios);
  const scenarios = [];
  const steps = [];
  const scenarioIds = new Set();
  const stepIds = new Set();
  let stepSeq = 0;
  rawScenarios.forEach((raw, index) => {
    const where = 'scenarios[' + index + ']';
    if (!isObj(raw)) fail('INVALID_SCENARIO', where + ' 必须是对象');
    const id = reqId(raw.id, where + '.id', 'INVALID_SCENARIO');
    if (scenarioIds.has(id)) fail('DUPLICATE_SCENARIO_ID', 'scenarios 出现重复 id: ' + id);
    scenarioIds.add(id);
    const title = reqStr(raw.title, where + '.title', UAT_LIMITS.title, 'INVALID_SCENARIO');
    const description = optStr(raw.description, where + '.description', UAT_LIMITS.description, 'INVALID_SCENARIO');
    let priority = null;
    if (raw.priority !== undefined && raw.priority !== null) {
      if (typeof raw.priority !== 'string' || !PRIORITIES.includes(raw.priority.trim())) fail('INVALID_SCENARIO', where + '.priority 必须是 critical/high/medium/low 之一');
      priority = raw.priority.trim();
    }
    const owner = optStr(raw.owner, where + '.owner', UAT_LIMITS.owner, 'INVALID_SCENARIO');
    if (raw.steps === undefined || raw.steps === null || !Array.isArray(raw.steps) || raw.steps.length === 0) fail('EMPTY_STEPS', where + '(' + id + ').steps 必须是非空数组');
    if (raw.steps.length > UAT_LIMITS.stepsPerScenario) fail('UAT_TOO_LARGE', where + '(' + id + ').steps 超过单场景上限 ' + UAT_LIMITS.stepsPerScenario);
    const scenario = { id, title, description, priority, owner, steps: [], result: null, counts: null };
    raw.steps.forEach((rawStep, stepIndex) => {
      stepSeq += 1;
      if (stepSeq > UAT_LIMITS.stepsTotal) fail('UAT_TOO_LARGE', 'steps 总数超过上限 ' + UAT_LIMITS.stepsTotal);
      const sw = where + '.steps[' + stepIndex + ']';
      if (!isObj(rawStep)) fail('INVALID_STEP', sw + ' 必须是对象');
      let stepId;
      let idGenerated = false;
      if (rawStep.id === undefined || rawStep.id === null) {
        stepId = 'S' + String(index + 1).padStart(2, '0') + '-T' + String(stepIndex + 1).padStart(2, '0');
        idGenerated = true;
      } else {
        stepId = reqId(rawStep.id, sw + '.id', 'INVALID_STEP');
      }
      if (stepIds.has(stepId)) fail('DUPLICATE_STEP_ID', '步骤 id 重复: ' + stepId + (idGenerated ? '（省略 id 时自动生成的 ' + stepId + ' 与已有步骤冲突，请显式提供唯一 id）' : ''));
      stepIds.add(stepId);
      const action = reqStr(rawStep.action, sw + '.action', UAT_LIMITS.action, 'INVALID_STEP');
      const expected = reqStr(rawStep.expected, sw + '.expected', UAT_LIMITS.expected, 'INVALID_STEP');
      if (typeof rawStep.result !== 'string' || !STEP_RESULTS.includes(rawStep.result.trim())) fail('INVALID_STEP_RESULT', sw + '.result 必须是 passed/failed/blocked/notRun 之一');
      const result = rawStep.result.trim();
      const actual = optStr(rawStep.actual, sw + '.actual', UAT_LIMITS.actual, 'INVALID_STEP');
      const evidence = optStr(rawStep.evidence, sw + '.evidence', UAT_LIMITS.evidence, 'INVALID_STEP');
      let defectId = null;
      if (rawStep.defectId !== undefined && rawStep.defectId !== null) {
        if (typeof rawStep.defectId !== 'string' || !rawStep.defectId.trim()) fail('INVALID_STEP', sw + '.defectId 必须是非空字符串或省略');
        defectId = rawStep.defectId.trim();
        if (defectId.length > UAT_LIMITS.defectId) fail('UAT_TOO_LARGE', sw + '.defectId 超过长度上限 ' + UAT_LIMITS.defectId + ' 字符');
        if (CONTROL_ID.test(defectId)) fail('INVALID_STEP', sw + '.defectId 不能包含控制字符');
      }
      const step = { scenarioId: id, id: stepId, idGenerated, action, expected, result, actual, evidence, defectId, defectIds: [] };
      scenario.steps.push(step);
      steps.push(step);
    });
    scenarios.push(scenario);
  });
  return { scenarios, steps };
}

function normalizeDefects(rawDefects) {
  if (rawDefects === undefined || rawDefects === null) return [];
  if (!Array.isArray(rawDefects)) fail('INVALID_SNAPSHOT', 'defects 必须是数组');
  if (rawDefects.length > UAT_LIMITS.defects) fail('UAT_TOO_LARGE', 'defects 超过上限 ' + UAT_LIMITS.defects);
  const defects = [];
  const seen = new Set();
  rawDefects.forEach((raw, index) => {
    const where = 'defects[' + index + ']';
    if (!isObj(raw)) fail('INVALID_DEFECT', where + ' 必须是对象');
    const id = reqId(raw.id, where + '.id', 'INVALID_DEFECT');
    if (seen.has(id)) fail('DUPLICATE_DEFECT_ID', 'defects 出现重复 id: ' + id);
    seen.add(id);
    const title = reqStr(raw.title, where + '.title', UAT_LIMITS.defectTitle, 'INVALID_DEFECT');
    if (typeof raw.severity !== 'string' || !DEFECT_SEVERITIES.includes(raw.severity.trim())) fail('INVALID_DEFECT_SEVERITY', where + '.severity 必须是 critical/high/medium/low 之一');
    if (typeof raw.status !== 'string' || !DEFECT_STATUSES.includes(raw.status.trim())) fail('INVALID_DEFECT_STATUS', where + '.status 必须是 open/inProgress/fixed/closed/rejected 之一');
    const ref = (value, key) => {
      if (value === undefined || value === null) return null;
      if (typeof value !== 'string' || !value.trim()) fail('INVALID_DEFECT', where + '.' + key + ' 必须是非空字符串或省略');
      const text = value.trim();
      if (text.length > UAT_LIMITS.defectId) fail('UAT_TOO_LARGE', where + '.' + key + ' 超过长度上限 ' + UAT_LIMITS.defectId + ' 字符');
      if (CONTROL_ID.test(text)) fail('INVALID_DEFECT', where + '.' + key + ' 不能包含控制字符');
      return text;
    };
    const scenarioId = ref(raw.scenarioId, 'scenarioId');
    const stepId = ref(raw.stepId, 'stepId');
    const note = optStr(raw.note, where + '.note', UAT_LIMITS.defectNote, 'INVALID_DEFECT');
    defects.push({ id, title, severity: raw.severity.trim(), status: raw.status.trim(), scenarioId, stepId, note, effectiveScenarioId: null, effectiveStepId: null, linked: false, linkState: 'orphan' });
  });
  return defects;
}

export function scenarioResultOf(steps) {
  if (steps.some((step) => step.result === 'failed')) return 'failed';
  if (steps.some((step) => step.result === 'blocked')) return 'blocked';
  if (steps.every((step) => step.result === 'passed')) return 'passed';
  if (steps.some((step) => step.result === 'passed')) return 'inProgress';
  return 'notRun';
}

function stepResultCounts(list) {
  const counts = { total: list.length, passed: 0, failed: 0, blocked: 0, notRun: 0 };
  for (const step of list) counts[step.result] += 1;
  return counts;
}

function makeRate(numerator, denominator) {
  return { numerator, denominator, rate: denominator === 0 ? null : Math.round((numerator / denominator) * 10000) / 10000 };
}

function isUnclosed(status) { return UNCLOSED_DEFECT_STATUSES.includes(status); }
function isHighSeverity(severity) { return severity === 'critical' || severity === 'high'; }

export function analyzeUatScenarios(snapshot, { t, sha256 = '' } = {}) {
  if (typeof t !== 'function') throw new Error('uat-scenarios 需要注入语言翻译函数 t');
  if (!isObj(snapshot)) fail('INVALID_SNAPSHOT', '快照顶层必须是 JSON 对象');
  if (snapshot.schemaVersion !== UAT_SCENARIO_SNAPSHOT_VERSION) throw new CliError('UNSUPPORTED_SNAPSHOT_VERSION', '仅支持 schemaVersion: 1 的 UAT/SIT 场景快照');
  if (!isObj(snapshot.meta)) fail('INVALID_SNAPSHOT_META', '快照缺少 meta 对象');
  const meta = normalizeMeta(snapshot.meta, sha256);
  const scope = normalizeScope(snapshot.scope);
  const { scenarios, steps } = normalizeScenarios(snapshot.scenarios);
  const defects = normalizeDefects(snapshot.defects);
  const environment = normalizeEnvironment(snapshot.environment);
  const entryCriteria = normalizeCriteria(snapshot.entryCriteria, 'entryCriteria');
  const exitCriteria = normalizeCriteria(snapshot.exitCriteria, 'exitCriteria');

  const scenarioById = new Map(scenarios.map((scenario) => [scenario.id, scenario]));
  const stepById = new Map(steps.map((step) => [step.id, step]));
  const defectById = new Map(defects.map((defect) => [defect.id, defect]));
  const warnings = [];
  const warn = (code, context, vars) => { warnings.push({ code, message: t(WARNING_KEYS[code], vars), ...context }); };

  // Reverse links declared by steps (step.defectId) so a defect can be linked from either side.
  const reverseLinks = new Map();
  for (const step of steps) {
    if (step.defectId && defectById.has(step.defectId) && !reverseLinks.has(step.defectId)) reverseLinks.set(step.defectId, { scenarioId: step.scenarioId, stepId: step.id });
  }

  for (const defect of defects) {
    const scenarioKnown = defect.scenarioId !== null && scenarioById.has(defect.scenarioId);
    const stepInfo = defect.stepId !== null ? stepById.get(defect.stepId) : null;
    let invalidLink = false;
    if (defect.scenarioId !== null && !scenarioKnown) {
      invalidLink = true;
      warn('DEFECT_UNKNOWN_SCENARIO', { defectId: defect.id, scenarioId: defect.scenarioId }, { defectId: defect.id, scenarioId: defect.scenarioId });
    }
    if (defect.stepId !== null && !stepInfo) {
      invalidLink = true;
      warn('DEFECT_UNKNOWN_STEP', { defectId: defect.id, stepId: defect.stepId }, { defectId: defect.id, stepId: defect.stepId });
    }
    if (scenarioKnown && stepInfo && stepInfo.scenarioId !== defect.scenarioId) {
      invalidLink = true;
      warn('DEFECT_STEP_MISMATCH', { defectId: defect.id, scenarioId: defect.scenarioId, stepId: defect.stepId, actualScenarioId: stepInfo.scenarioId }, { defectId: defect.id, scenarioId: defect.scenarioId, stepId: defect.stepId, actualScenarioId: stepInfo.scenarioId });
    }
    let effectiveScenarioId = scenarioKnown ? defect.scenarioId : null;
    let effectiveStepId = stepInfo ? stepInfo.id : null;
    if (!effectiveScenarioId && stepInfo) effectiveScenarioId = stepInfo.scenarioId;
    if (!effectiveScenarioId && !effectiveStepId) {
      const reverse = reverseLinks.get(defect.id);
      if (reverse) { effectiveScenarioId = reverse.scenarioId; effectiveStepId = reverse.stepId; }
    }
    defect.effectiveScenarioId = effectiveScenarioId;
    defect.effectiveStepId = effectiveStepId;
    defect.linked = Boolean(effectiveScenarioId || effectiveStepId);
    if (!defect.linked) {
      defect.linkState = 'orphan';
      warn('ORPHAN_DEFECT', { defectId: defect.id, title: defect.title }, { defectId: defect.id, title: defect.title });
    } else {
      defect.linkState = invalidLink ? 'invalid' : 'linked';
    }
  }

  const normalizeTitle = (text) => text.trim().replace(/\s+/g, ' ').toLowerCase();
  const seenDefectKeys = new Map();
  const duplicateCandidates = [];
  for (const defect of defects) {
    const key = [defect.effectiveScenarioId || '', defect.effectiveStepId || '', normalizeTitle(defect.title)].join('\u0000');
    if (seenDefectKeys.has(key)) {
      const otherId = seenDefectKeys.get(key);
      duplicateCandidates.push(defect.id);
      warn('DUPLICATE_DEFECT', { defectId: defect.id, otherId, title: defect.title }, { defectId: defect.id, otherId, title: defect.title });
    } else {
      seenDefectKeys.set(key, defect.id);
    }
  }

  const defectsByStep = new Map();
  const defectsByScenario = new Map();
  for (const defect of defects) {
    if (defect.effectiveStepId) {
      if (!defectsByStep.has(defect.effectiveStepId)) defectsByStep.set(defect.effectiveStepId, []);
      defectsByStep.get(defect.effectiveStepId).push(defect.id);
    }
    if (defect.effectiveScenarioId) {
      if (!defectsByScenario.has(defect.effectiveScenarioId)) defectsByScenario.set(defect.effectiveScenarioId, []);
      defectsByScenario.get(defect.effectiveScenarioId).push(defect.id);
    }
  }

  for (const step of steps) {
    const ids = [];
    if (step.defectId) ids.push(step.defectId);
    for (const defectId of defectsByStep.get(step.id) || []) if (!ids.includes(defectId)) ids.push(defectId);
    step.defectIds = ids;
    if (step.defectId && !defectById.has(step.defectId)) {
      warn('UNKNOWN_DEFECT_ID', { defectId: step.defectId, scenarioId: step.scenarioId, stepId: step.id }, { defectId: step.defectId, scenarioId: step.scenarioId, stepId: step.id });
    }
    if (step.result === 'failed' && !(defectsByScenario.get(step.scenarioId) || []).length) {
      warn('FAILED_STEP_WITHOUT_DEFECT', { scenarioId: step.scenarioId, stepId: step.id }, { scenarioId: step.scenarioId, stepId: step.id });
    }
  }
  warnings.sort((a, b) => WARNING_CODES.indexOf(a.code) - WARNING_CODES.indexOf(b.code));

  for (const scenario of scenarios) {
    scenario.counts = stepResultCounts(scenario.steps);
    scenario.result = scenarioResultOf(scenario.steps);
  }

  const scenarioCounts = { total: scenarios.length, passed: 0, failed: 0, blocked: 0, inProgress: 0, notRun: 0 };
  for (const scenario of scenarios) scenarioCounts[scenario.result] += 1;

  const stepCounts = stepResultCounts(steps);
  stepCounts.executed = stepCounts.passed + stepCounts.failed + stepCounts.blocked;
  stepCounts.decided = stepCounts.passed + stepCounts.failed;

  const defectCounts = {
    total: defects.length, open: 0, inProgress: 0, fixed: 0, closed: 0, rejected: 0,
    unclosed: 0, unclosedHigh: 0, unclosedMediumLow: 0,
    critical: 0, high: 0, medium: 0, low: 0,
    linked: 0, orphan: 0, duplicateCandidates: duplicateCandidates.length,
    bySeverity: { critical: 0, high: 0, medium: 0, low: 0 },
    byStatus: { open: 0, inProgress: 0, fixed: 0, closed: 0, rejected: 0 },
    bySeverityStatus: {
      critical: { open: 0, inProgress: 0, fixed: 0, closed: 0, rejected: 0 },
      high: { open: 0, inProgress: 0, fixed: 0, closed: 0, rejected: 0 },
      medium: { open: 0, inProgress: 0, fixed: 0, closed: 0, rejected: 0 },
      low: { open: 0, inProgress: 0, fixed: 0, closed: 0, rejected: 0 }
    }
  };
  for (const defect of defects) {
    defectCounts[defect.status] += 1;
    defectCounts[defect.severity] += 1;
    defectCounts.bySeverity[defect.severity] += 1;
    defectCounts.byStatus[defect.status] += 1;
    defectCounts.bySeverityStatus[defect.severity][defect.status] += 1;
    if (defect.linked) defectCounts.linked += 1; else defectCounts.orphan += 1;
    if (isUnclosed(defect.status)) {
      defectCounts.unclosed += 1;
      if (isHighSeverity(defect.severity)) defectCounts.unclosedHigh += 1;
      else defectCounts.unclosedMediumLow += 1;
    }
  }

  const rates = {
    scenarioPass: makeRate(scenarioCounts.passed, scenarioCounts.total),
    stepPassExecuted: makeRate(stepCounts.passed, stepCounts.executed),
    stepPassDecided: makeRate(stepCounts.passed, stepCounts.decided),
    stepPassAll: makeRate(stepCounts.passed, stepCounts.total),
    execution: makeRate(stepCounts.executed, stepCounts.total)
  };

  const blocking = {
    failedSteps: stepCounts.failed,
    blockedSteps: stepCounts.blocked,
    unclosedHighDefects: defectCounts.unclosedHigh,
    total: stepCounts.failed + stepCounts.blocked + defectCounts.unclosedHigh
  };
  const attention = {
    notRunSteps: stepCounts.notRun,
    unclosedMediumLowDefects: defectCounts.unclosedMediumLow,
    total: stepCounts.notRun + defectCounts.unclosedMediumLow
  };

  const stepIssue = (type, step) => {
    const scenario = scenarioById.get(step.scenarioId);
    return {
      type, scenarioId: step.scenarioId, scenarioTitle: scenario.title, stepId: step.id, action: step.action, expected: step.expected,
      result: step.result, actual: step.actual, evidence: step.evidence, defectIds: step.defectIds.slice(), priority: scenario.priority, owner: scenario.owner
    };
  };
  const defectIssue = (type, defect) => ({
    type, defectId: defect.id, title: defect.title, severity: defect.severity, status: defect.status,
    scenarioId: defect.effectiveScenarioId, stepId: defect.effectiveStepId, note: defect.note
  });
  const blockingItems = [];
  for (const step of steps) if (step.result === 'failed') blockingItems.push(stepIssue('failedStep', step));
  for (const step of steps) if (step.result === 'blocked') blockingItems.push(stepIssue('blockedStep', step));
  for (const defect of defects) if (isUnclosed(defect.status) && isHighSeverity(defect.severity)) blockingItems.push(defectIssue('unclosedHighDefect', defect));
  const attentionItems = [];
  for (const step of steps) if (step.result === 'notRun') attentionItems.push(stepIssue('notRunStep', step));
  for (const defect of defects) if (isUnclosed(defect.status) && !isHighSeverity(defect.severity)) attentionItems.push(defectIssue('unclosedMediumLowDefect', defect));

  const reasonCodes = [];
  if (stepCounts.failed > 0) reasonCodes.push('FAILED_STEPS');
  if (defectCounts.unclosedHigh > 0) reasonCodes.push('UNCLOSED_HIGH_DEFECTS');
  if (stepCounts.blocked > 0) reasonCodes.push('BLOCKED_STEPS');
  if (stepCounts.notRun > 0) reasonCodes.push('NOT_RUN_STEPS');
  if (defectCounts.unclosedMediumLow > 0) reasonCodes.push('UNCLOSED_MEDIUM_LOW_DEFECTS');
  const tone = (stepCounts.failed > 0 || defectCounts.unclosedHigh > 0) ? 'red'
    : (stepCounts.blocked > 0 || stepCounts.notRun > 0 || defectCounts.unclosedMediumLow > 0) ? 'amber' : 'green';
  const verdict = tone === 'red'
    ? t('uatScenarios.verdict.red', { failed: stepCounts.failed, blocked: stepCounts.blocked, highOpen: defectCounts.unclosedHigh })
    : tone === 'amber'
      ? t('uatScenarios.verdict.amber', { blocked: stepCounts.blocked, notRun: stepCounts.notRun, medLowOpen: defectCounts.unclosedMediumLow })
      : t('uatScenarios.verdict.green', { passed: stepCounts.passed });

  const warningCodes = WARNING_CODES.filter((code) => warnings.some((warning) => warning.code === code));
  const resultSummary = {
    tone,
    reasonCodes,
    counts: {
      scenarios: scenarioCounts,
      steps: stepCounts,
      defects: defectCounts,
      blocking,
      attention,
      warnings: { total: warnings.length, codes: warningCodes }
    },
    rates,
    snapshotSynthetic: meta.synthetic,
    snapshotSha256: sha256
  };

  return { meta, scope, environment, entryCriteria, exitCriteria, scenarios, steps, defects, blockingItems, attentionItems, warnings, resultSummary, tone, verdict };
}

function pct(rate, t) {
  return rate === null || rate === undefined ? t('uatScenarios.notAvailable') : (rate * 100).toFixed(1) + '%';
}

export function buildUatScenariosReport(analysis, { t, generatedAt, language = 'zh-CN', reportId } = {}) {
  if (typeof t !== 'function') throw new Error('uat-scenarios 需要注入语言翻译函数 t');
  if (!analysis || typeof analysis !== 'object') throw new Error('uat-scenarios 需要分析结果');
  const a = analysis;
  const id = reportId || a.meta.id;
  if (typeof id !== 'string' || !SAFE_REPORT_ID.test(id)) throw new CliError('INVALID_ID', '报告 id 需为 2–64 位字母、数字、点、下划线或连字符，并以字母或数字开头');
  const rs = a.resultSummary;
  const sc = rs.counts.scenarios;
  const st = rs.counts.steps;
  const dc = rs.counts.defects;
  const bl = rs.counts.blocking;
  const at = rs.counts.attention;
  const labelOf = (map, value) => t(map[value]);
  const stepLabel = (value) => labelOf(UAT_LABEL_KEYS.stepResult, value);
  const scenarioLabel = (value) => labelOf(UAT_LABEL_KEYS.scenarioResult, value);
  const severityLabel = (value) => labelOf(UAT_LABEL_KEYS.severity, value);
  const priorityLabel = (value) => labelOf(UAT_LABEL_KEYS.priority, value);
  const statusLabel = (value) => labelOf(UAT_LABEL_KEYS.defectStatus, value);
  const kindLabel = labelOf(UAT_LABEL_KEYS.scopeKind, a.scope.kind);
  const dash = t('uatScenarios.emptyValue');
  const notProvided = t('uatScenarios.notProvided');
  const rateExecuted = pct(rs.rates.stepPassExecuted.rate, t);
  const rateAll = pct(rs.rates.stepPassAll.rate, t);
  const scenarioTone = { passed: 'green', failed: 'red', blocked: 'amber', inProgress: 'blue', notRun: 'gray' };
  const stepTone = { passed: 'green', failed: 'red', blocked: 'amber', notRun: 'gray' };
  const severityTone = { critical: 'red', high: 'red', medium: 'amber', low: 'blue' };
  const statusTone = { open: 'red', inProgress: 'amber', fixed: 'blue', closed: 'green', rejected: 'gray' };

  const summary = t('uatScenarios.summary', {
    kind: kindLabel, scenarios: sc.total, steps: st.total, passed: st.passed, failed: st.failed, blocked: st.blocked, notRun: st.notRun,
    rateExecuted, rateAll, defects: dc.total, unclosed: dc.unclosed, highOpen: dc.unclosedHigh, blocking: bl.total, attention: at.total, warnings: rs.counts.warnings.total
  });
  const kpis = [
    { label: t('uatScenarios.kpis.scenarios.label'), value: sc.passed + '/' + sc.total, note: t('uatScenarios.kpis.scenarios.note', { passed: sc.passed, total: sc.total, failed: sc.failed, blocked: sc.blocked, inProgress: sc.inProgress, notRun: sc.notRun }) },
    { label: t('uatScenarios.kpis.passRateExecuted.label'), value: rateExecuted, note: t('uatScenarios.kpis.passRateExecuted.note', { passed: st.passed, executed: st.executed, notRun: st.notRun }) },
    { label: t('uatScenarios.kpis.passRateAll.label'), value: rateAll, note: t('uatScenarios.kpis.passRateAll.note', { passed: st.passed, total: st.total }) },
    { label: t('uatScenarios.kpis.notRun.label'), value: String(st.notRun), note: t('uatScenarios.kpis.notRun.note', { blocked: st.blocked, executed: st.executed, total: st.total }) },
    { label: t('uatScenarios.kpis.unclosedDefects.label'), value: String(dc.unclosed), note: t('uatScenarios.kpis.unclosedDefects.note', { highOpen: dc.unclosedHigh, medLowOpen: dc.unclosedMediumLow, total: dc.total }) },
    { label: t('uatScenarios.kpis.blocking.label'), value: String(bl.total), note: t('uatScenarios.kpis.blocking.note', { failedSteps: bl.failedSteps, blockedSteps: bl.blockedSteps, highOpenDefects: bl.unclosedHighDefects }) },
    { label: t('uatScenarios.kpis.attention.label'), value: String(at.total), note: t('uatScenarios.kpis.attention.note', { notRunSteps: at.notRunSteps, medLowDefects: at.unclosedMediumLowDefects }) },
    { label: t('uatScenarios.kpis.warnings.label'), value: String(rs.counts.warnings.total), note: t('uatScenarios.kpis.warnings.note') }
  ];

  const metaOfStep = (step) => [
    { label: t('uatScenarios.meta.owner'), value: step.owner || notProvided },
    { label: t('uatScenarios.meta.priority'), value: step.priority ? priorityLabel(step.priority) : notProvided }
  ];
  const stepItem = (step, kind) => {
    const bullets = [t('uatScenarios.items.expected', { expected: step.expected })];
    if (kind === 'failed') {
      bullets.push(step.actual ? t('uatScenarios.items.actual', { actual: step.actual }) : t('uatScenarios.items.actualMissing'));
      if (step.evidence) bullets.push(t('uatScenarios.items.evidence', { evidence: step.evidence }));
      if (step.defectIds.length) bullets.push(t('uatScenarios.items.defects', { defects: step.defectIds.join('; ') }));
    } else if (kind === 'blocked') {
      bullets.push(step.actual ? t('uatScenarios.items.blockedActual', { actual: step.actual }) : t('uatScenarios.items.blockedActualMissing'));
      if (step.evidence) bullets.push(t('uatScenarios.items.evidence', { evidence: step.evidence }));
      if (step.defectIds.length) bullets.push(t('uatScenarios.items.defects', { defects: step.defectIds.join('; ') }));
    }
    return {
      title: t('uatScenarios.items.stepTitle', { label: stepLabel(step.result), scenarioId: step.scenarioId, stepId: step.stepId }),
      badge: stepLabel(step.result),
      tone: kind === 'failed' ? 'red' : kind === 'blocked' ? 'amber' : 'gray',
      body: step.action,
      bullets,
      meta: metaOfStep(step)
    };
  };
  const defectItem = (defect) => {
    const bullets = [
      t('uatScenarios.items.defectStatus', { status: statusLabel(defect.status) }),
      t('uatScenarios.items.defectLink', { link: (defect.scenarioId || notProvided) + ' / ' + (defect.stepId || notProvided) })
    ];
    if (defect.note) bullets.push(t('uatScenarios.items.defectNote', { note: defect.note }));
    return {
      title: t('uatScenarios.items.defectTitle', { defectId: defect.defectId }),
      badge: severityLabel(defect.severity),
      tone: isHighSeverity(defect.severity) ? 'red' : 'amber',
      body: defect.title,
      bullets
    };
  };
  const renderItem = (item) => {
    if (item.type === 'failedStep') return stepItem(item, 'failed');
    if (item.type === 'blockedStep') return stepItem(item, 'blocked');
    if (item.type === 'notRunStep') return stepItem(item, 'notRun');
    return defectItem(item);
  };
  const blockingList = a.blockingItems.map(renderItem);
  const attentionList = a.attentionItems.map(renderItem);

  const scenarioRows = a.scenarios.map((scenario) => [
    { text: scenario.id, mono: true, nowrap: true },
    scenario.title,
    scenario.priority ? priorityLabel(scenario.priority) : dash,
    scenario.owner || dash,
    String(scenario.counts.total), String(scenario.counts.passed), String(scenario.counts.failed), String(scenario.counts.blocked), String(scenario.counts.notRun),
    { badge: scenarioLabel(scenario.result), tone: scenarioTone[scenario.result] }
  ]);
  const defectStatsRows = dc.total === 0 ? [] : DEFECT_SEVERITIES.map((severity) => {
    const row = dc.bySeverityStatus[severity];
    const unclosed = row.open + row.inProgress + row.fixed;
    return [
      { badge: severityLabel(severity), tone: severityTone[severity] },
      String(row.open), String(row.inProgress), String(row.fixed), String(row.closed), String(row.rejected),
      String(dc.bySeverity[severity]), String(unclosed)
    ];
  });
  const stepRows = a.steps.map((step) => [
    { text: step.scenarioId, mono: true, nowrap: true },
    { text: step.id, mono: true, nowrap: true },
    step.action,
    step.expected,
    { badge: stepLabel(step.result), tone: stepTone[step.result] },
    step.actual || dash,
    step.evidence || dash,
    step.defectIds.length ? { text: step.defectIds.join('; '), mono: true } : dash
  ]);
  const defectRows = a.defects.map((defect) => [
    { text: defect.id, mono: true, nowrap: true },
    defect.title,
    { badge: severityLabel(defect.severity), tone: severityTone[defect.severity] },
    { badge: statusLabel(defect.status), tone: statusTone[defect.status] },
    defect.effectiveScenarioId ? { text: defect.effectiveScenarioId, mono: true, nowrap: true } : dash,
    defect.effectiveStepId ? { text: defect.effectiveStepId, mono: true, nowrap: true } : dash,
    defect.note || dash
  ]);
  const notRunRows = a.steps.filter((step) => step.result === 'notRun').map((step) => {
    const scenario = a.scenarios.find((item) => item.id === step.scenarioId);
    return [
      { text: step.scenarioId, mono: true, nowrap: true },
      { text: step.id, mono: true, nowrap: true },
      step.action,
      step.expected,
      scenario.owner || dash,
      scenario.priority ? priorityLabel(scenario.priority) : dash
    ];
  });

  const coverageParagraphs = [
    t('uatScenarios.coverage.scope', { kind: kindLabel, scenarios: sc.total, steps: st.total, executed: st.executed, passed: st.passed, failed: st.failed, blocked: st.blocked, notRun: st.notRun, decided: st.decided }),
    t('uatScenarios.coverage.rates', { rateExecuted, passed: st.passed, executed: st.executed, rateAll, total: st.total }),
    t('uatScenarios.coverage.risk', { blocking: bl.total, attention: at.total, warnings: rs.counts.warnings.total })
  ];
  const environmentLine = a.environment ? t('uatScenarios.scopeInfo.environment', { environment: a.environment }) : t('uatScenarios.scopeInfo.environmentMissing');
  const entryLine = a.entryCriteria.length ? t('uatScenarios.scopeInfo.entryCriteria', { criteria: a.entryCriteria.join('；') }) : t('uatScenarios.scopeInfo.entryCriteriaMissing');
  const exitLine = a.exitCriteria.length ? t('uatScenarios.scopeInfo.exitCriteria', { criteria: a.exitCriteria.join('；') }) : t('uatScenarios.scopeInfo.exitCriteriaMissing');
  const scopeParagraphs = [
    t('uatScenarios.scopeInfo.summary', { kind: kindLabel, module: a.scope.module || notProvided, process: a.scope.process || notProvided, tester: a.scope.tester || notProvided, round: a.meta.round || notProvided, asOf: a.meta.asOf, capturedAt: a.meta.capturedAt, source: a.meta.source }),
    environmentLine, entryLine, exitLine, t('uatScenarios.scopeInfo.displayOnly')
  ];
  const warningItems = a.warnings.map((warning) => ({ title: warning.code, badge: t('uatScenarios.warningBadge'), tone: 'amber', body: warning.message }));

  const sections = [
    { id: 'blocking', kind: 'list', title: t('uatScenarios.sections.blocking.title'), description: t('uatScenarios.sections.blocking.description'), emptyText: t('uatScenarios.sections.blocking.empty'), items: blockingList },
    { id: 'attention', kind: 'list', title: t('uatScenarios.sections.attention.title'), description: t('uatScenarios.sections.attention.description'), emptyText: t('uatScenarios.sections.attention.empty'), items: attentionList },
    { id: 'scenarioProgress', kind: 'table', title: t('uatScenarios.sections.scenarioProgress.title'), description: t('uatScenarios.sections.scenarioProgress.description'), emptyText: t('uatScenarios.sections.scenarioProgress.empty'),
      columns: ['scenarioId', 'scenario', 'priority', 'owner', 'stepCount', 'passed', 'failed', 'blocked', 'notRun', 'scenarioResult'].map((key) => ({ label: t(UAT_COLUMN_KEYS[key]) })), rows: scenarioRows },
    { id: 'defectStats', kind: 'table', title: t('uatScenarios.sections.defectStats.title'), description: t('uatScenarios.sections.defectStats.description'), emptyText: t('uatScenarios.sections.defectStats.empty'),
      columns: ['severity', 'open', 'inProgress', 'fixed', 'closed', 'rejected', 'defectTotal', 'unclosed'].map((key) => ({ label: t(UAT_COLUMN_KEYS[key]) })), rows: defectStatsRows },
    { id: 'stepDetails', kind: 'table', title: t('uatScenarios.sections.stepDetails.title'), description: t('uatScenarios.sections.stepDetails.description'), emptyText: t('uatScenarios.sections.stepDetails.empty'),
      columns: ['scenarioId', 'stepId', 'action', 'expected', 'stepResult', 'actual', 'evidence', 'defectIds'].map((key) => ({ label: t(UAT_COLUMN_KEYS[key]) })), rows: stepRows },
    { id: 'defects', kind: 'table', title: t('uatScenarios.sections.defects.title'), description: t('uatScenarios.sections.defects.description'), emptyText: t('uatScenarios.sections.defects.empty'),
      columns: ['defectId', 'defectTitle', 'defectSeverity', 'defectStatus', 'defectScenarioId', 'defectStepId', 'defectNote'].map((key) => ({ label: t(UAT_COLUMN_KEYS[key]) })), rows: defectRows },
    { id: 'notRun', kind: 'table', title: t('uatScenarios.sections.notRun.title'), description: t('uatScenarios.sections.notRun.description'), emptyText: t('uatScenarios.sections.notRun.empty'),
      columns: ['scenarioId', 'stepId', 'action', 'expected', 'owner', 'priority'].map((key) => ({ label: t(UAT_COLUMN_KEYS[key]) })), rows: notRunRows },
    { id: 'coverage', kind: 'paragraph', title: t('uatScenarios.sections.coverage.title'), description: t('uatScenarios.sections.coverage.description'), emptyText: t('uatScenarios.sections.coverage.empty'), paragraphs: coverageParagraphs },
    { id: 'scopeInfo', kind: 'paragraph', title: t('uatScenarios.sections.scopeInfo.title'), description: t('uatScenarios.sections.scopeInfo.description'), emptyText: t('uatScenarios.sections.scopeInfo.empty'), paragraphs: scopeParagraphs },
    { id: 'warnings', kind: 'list', title: t('uatScenarios.sections.warnings.title'), description: t('uatScenarios.sections.warnings.description'), emptyText: t('uatScenarios.sections.warnings.empty'), items: warningItems }
  ];

  const notices = [
    t('uatScenarios.notices.readOnly'),
    t('uatScenarios.notices.snapshotScope'),
    t('uatScenarios.notices.toneRule'),
    t('uatScenarios.notices.notRunAndRates'),
    t('uatScenarios.notices.defectSemantics'),
    t('uatScenarios.notices.notSignoff'),
    t('uatScenarios.notices.notImplemented')
  ];

  return {
    schemaVersion: 1,
    kind: 'uat-scenarios',
    id,
    title: t('uatScenarios.reportTitle'),
    subtitle: t('uatScenarios.subtitle', { kind: kindLabel, asOf: a.meta.asOf, round: a.meta.round || notProvided }),
    verdict: a.verdict,
    tone: a.tone,
    language,
    generatedAt,
    summary,
    kpis,
    sections,
    notices,
    resultSummary: rs,
    snapshot: a.meta,
    scope: a.scope,
    environment: a.environment,
    entryCriteria: a.entryCriteria,
    exitCriteria: a.exitCriteria,
    scenarios: a.scenarios,
    steps: a.steps,
    defects: a.defects,
    blockingItems: a.blockingItems,
    attentionItems: a.attentionItems,
    warnings: a.warnings
  };
}
