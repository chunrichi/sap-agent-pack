import { CliError, normalizeSnapshotMeta } from './report-cli.mjs';
import { diffDays, isIsoDate } from './fsutil.mjs';

export const CUTOVER_RULES = [
  'TASKS_NOT_PROVIDED', 'TASK_BLOCKED', 'TASK_OVERDUE', 'TASK_NOT_DONE', 'TASK_DONE_NO_EVIDENCE', 'DEPENDENCY_INCOMPLETE',
  'REHEARSALS_NOT_PROVIDED', 'REHEARSAL_FAILED', 'REHEARSAL_PLANNED', 'REHEARSAL_NOT_RUN',
  'ROLLBACK_NOT_PROVIDED', 'ROLLBACK_PLAN_NOT_READY', 'ROLLBACK_NOT_TESTED',
  'APPROVALS_NOT_PROVIDED', 'APPROVAL_REJECTED', 'APPROVAL_PENDING_CRITICAL', 'APPROVAL_PENDING_NONCRITICAL', 'GONOGO_OPEN_ISSUES'
];
export const TASK_STATUSES = ['done', 'in_progress', 'planned', 'blocked'];
export const CRITICALITIES = ['critical', 'high', 'medium', 'low'];
export const REHEARSAL_STATUSES = ['passed', 'failed', 'planned', 'notRun'];
export const APPROVAL_STATUSES = ['approved', 'pending', 'rejected'];
export const DEFAULT_REHEARSAL_CRITICALITY = 'high';
export const DEFAULT_APPROVAL_CRITICALITY = 'high';

const TASK_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const REPORT_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$/;
const isKey = (criticality) => criticality === 'critical' || criticality === 'high';
const severityFor = (criticality) => (isKey(criticality) ? 'red' : 'amber');

function fail(message) { throw new CliError('INVALID_SNAPSHOT', message); }
function metaFail(message) { throw new CliError('INVALID_SNAPSHOT_META', message); }
function requireObj(value, where) { if (!value || typeof value !== 'object' || Array.isArray(value)) fail(where + ' 必须是对象'); return value; }
function reqStr(value, where) { if (typeof value !== 'string' || !value.trim()) fail(where + ' 必须是非空字符串'); return value.trim(); }
function optStr(value, where) { if (value === undefined || value === null) return null; if (typeof value !== 'string' || !value.trim()) fail(where + ' 必须是非空字符串或省略'); return value.trim(); }
function iso(value, where) { if (!isIsoDate(value)) fail(where + ' 必须是有效 YYYY-MM-DD 日期'); return value; }
function optIso(value, where) { return value === undefined || value === null ? null : iso(value, where); }
function safeId(value, where) { const id = reqStr(value, where); if (!TASK_ID_PATTERN.test(id)) fail(where + ' 需为 1–64 位字母、数字、点、下划线或连字符，且以字母或数字开头'); return id; }
function metaReqStr(value, where) { if (typeof value !== 'string' || !value.trim()) metaFail(where + ' 必须是非空字符串'); return value.trim(); }
function metaIso(value, where) { if (!isIsoDate(value)) metaFail(where + ' 必须是有效 YYYY-MM-DD 日期'); return value; }

function findDependencyCycle(tasks, byId) {
  const state = new Map();
  const stack = [];
  let cycle = null;
  const visit = (id) => {
    if (cycle) return;
    state.set(id, 1);
    stack.push(id);
    for (const dep of byId.get(id).dependsOn) {
      const st = state.get(dep) || 0;
      if (st === 0) { visit(dep); if (cycle) return; }
      else if (st === 1) { const at = stack.lastIndexOf(dep); cycle = [...stack.slice(at), dep]; return; }
    }
    stack.pop();
    state.set(id, 2);
  };
  for (const task of tasks) { if (!state.get(task.id)) visit(task.id); if (cycle) break; }
  return cycle;
}

function normalizeTasks(rawTasks) {
  if (rawTasks === undefined || rawTasks === null) return [];
  if (!Array.isArray(rawTasks)) fail('tasks 必须是数组');
  const tasks = [];
  const byId = new Map();
  rawTasks.forEach((raw, i) => {
    const w = 'tasks[' + i + ']';
    requireObj(raw, w);
    const id = safeId(raw.id, w + '.id');
    if (byId.has(id)) fail('tasks 出现重复 id: ' + id);
    const title = reqStr(raw.title, w + '.title');
    const owner = reqStr(raw.owner, w + '.owner');
    const start = optIso(raw.start, w + '.start');
    const end = optIso(raw.end, w + '.end');
    if (start && end && start > end) fail(w + '(' + id + '): start 不能晚于 end');
    const status = reqStr(raw.status, w + '.status');
    if (!TASK_STATUSES.includes(status)) fail(w + '.status 必须是 ' + TASK_STATUSES.join('/') + ' 之一');
    const criticality = reqStr(raw.criticality, w + '.criticality');
    if (!CRITICALITIES.includes(criticality)) fail(w + '.criticality 必须是 ' + CRITICALITIES.join('/') + ' 之一');
    let dependsOn = [];
    if (raw.dependsOn !== undefined && raw.dependsOn !== null) {
      if (!Array.isArray(raw.dependsOn)) fail(w + '.dependsOn 必须是任务 id 数组');
      const seen = new Set();
      dependsOn = raw.dependsOn.map((value, j) => {
        const dep = reqStr(value, w + '.dependsOn[' + j + ']');
        if (seen.has(dep)) fail(w + '.dependsOn 出现重复依赖: ' + dep);
        seen.add(dep);
        return dep;
      });
    }
    const evidence = optStr(raw.evidence, w + '.evidence');
    const note = optStr(raw.note, w + '.note');
    if (status === 'blocked' && !note) fail(w + '(' + id + '): blocked 状态必须提供非空 note 说明');
    const task = { id, title, owner, start, end, status, criticality, dependsOn, evidence, note };
    byId.set(id, task);
    tasks.push(task);
  });
  for (const task of tasks) {
    for (const dep of task.dependsOn) if (!byId.has(dep)) fail('任务 ' + task.id + ' 的 dependsOn 引用了不存在的任务: ' + dep);
  }
  const cycle = findDependencyCycle(tasks, byId);
  if (cycle) fail('任务依赖存在循环: ' + cycle.join(' → '));
  return tasks;
}

function normalizeRehearsals(rawRehearsals, asOf) {
  if (rawRehearsals === undefined || rawRehearsals === null) return [];
  if (!Array.isArray(rawRehearsals)) fail('rehearsals 必须是数组');
  const list = [];
  const seen = new Set();
  rawRehearsals.forEach((raw, i) => {
    const w = 'rehearsals[' + i + ']';
    requireObj(raw, w);
    const id = safeId(raw.id, w + '.id');
    if (seen.has(id)) fail('rehearsals 出现重复 id: ' + id);
    seen.add(id);
    const name = reqStr(raw.name, w + '.name');
    const date = optIso(raw.date, w + '.date');
    const status = reqStr(raw.status, w + '.status');
    if (!REHEARSAL_STATUSES.includes(status)) fail(w + '.status 必须是 ' + REHEARSAL_STATUSES.join('/') + ' 之一');
    const criticality = raw.criticality === undefined || raw.criticality === null ? DEFAULT_REHEARSAL_CRITICALITY : reqStr(raw.criticality, w + '.criticality');
    if (!CRITICALITIES.includes(criticality)) fail(w + '.criticality 必须是 ' + CRITICALITIES.join('/') + ' 之一');
    const issues = optStr(raw.issues, w + '.issues');
    if ((status === 'passed' || status === 'failed') && date && date > asOf) fail(w + '(' + id + '): ' + status + ' 状态的 date 不能晚于 meta.asOf(' + asOf + ')');
    list.push({ id, name, date, status, criticality, issues });
  });
  return list;
}

function normalizeRollback(rawRollback, asOf) {
  if (rawRollback === undefined || rawRollback === null) return null;
  requireObj(rawRollback, 'rollback');
  if (typeof rawRollback.planReady !== 'boolean') fail('rollback.planReady 必须是 true 或 false');
  if (typeof rawRollback.tested !== 'boolean') fail('rollback.tested 必须是 true 或 false');
  const owner = optStr(rawRollback.owner, 'rollback.owner');
  const lastTestedAt = optIso(rawRollback.lastTestedAt, 'rollback.lastTestedAt');
  const note = optStr(rawRollback.note, 'rollback.note');
  if (!rawRollback.tested && lastTestedAt) fail('rollback.tested=false 时不应提供 lastTestedAt');
  if (lastTestedAt && lastTestedAt > asOf) fail('rollback.lastTestedAt(' + lastTestedAt + ') 不能晚于 meta.asOf(' + asOf + ')');
  return { planReady: rawRollback.planReady, tested: rawRollback.tested, owner, lastTestedAt, note };
}

function normalizeGoNoGo(rawGoNoGo) {
  if (rawGoNoGo === undefined || rawGoNoGo === null) return { approvals: [], openIssues: null };
  requireObj(rawGoNoGo, 'goNoGo');
  const openIssues = optStr(rawGoNoGo.openIssues, 'goNoGo.openIssues');
  const approvals = [];
  if (rawGoNoGo.approvals !== undefined && rawGoNoGo.approvals !== null) {
    if (!Array.isArray(rawGoNoGo.approvals)) fail('goNoGo.approvals 必须是数组');
    rawGoNoGo.approvals.forEach((raw, i) => {
      const w = 'goNoGo.approvals[' + i + ']';
      requireObj(raw, w);
      const role = reqStr(raw.role, w + '.role');
      const name = optStr(raw.name, w + '.name');
      const status = reqStr(raw.status, w + '.status');
      if (!APPROVAL_STATUSES.includes(status)) fail(w + '.status 必须是 ' + APPROVAL_STATUSES.join('/') + ' 之一');
      const criticality = raw.criticality === undefined || raw.criticality === null ? DEFAULT_APPROVAL_CRITICALITY : reqStr(raw.criticality, w + '.criticality');
      if (!CRITICALITIES.includes(criticality)) fail(w + '.criticality 必须是 ' + CRITICALITIES.join('/') + ' 之一');
      const note = optStr(raw.note, w + '.note');
      approvals.push({ role, name, status, criticality, note });
    });
  }
  return { approvals, openIssues };
}

export function normalizeCutoverSnapshot(snapshot, sha256) {
  if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) fail('快照顶层必须是 JSON 对象');
  if (snapshot.schemaVersion !== 1) throw new CliError('UNSUPPORTED_SNAPSHOT_VERSION', '仅支持 schemaVersion: 1 的快照');
  const rawMeta = snapshot.meta;
  if (!rawMeta || typeof rawMeta !== 'object' || Array.isArray(rawMeta)) throw new CliError('INVALID_SNAPSHOT_META', '快照缺少 meta 对象');
  if (typeof rawMeta.id !== 'string') metaFail('meta.id 必须是字符串');
  const base = normalizeSnapshotMeta(rawMeta, sha256);
  const capturedAt = metaReqStr(rawMeta.capturedAt, 'meta.capturedAt');
  const source = metaReqStr(rawMeta.source, 'meta.source');
  if (rawMeta.system !== undefined && rawMeta.system !== null) {
    if (typeof rawMeta.system === 'string') { if (!rawMeta.system.trim()) metaFail('meta.system 必须是非空字符串或对象'); }
    else if (typeof rawMeta.system !== 'object' || Array.isArray(rawMeta.system)) metaFail('meta.system 必须是字符串或对象');
  }
  const asOf = metaIso(rawMeta.asOf, 'meta.asOf');
  const plannedCutoverStart = metaIso(rawMeta.plannedCutoverStart, 'meta.plannedCutoverStart');
  const plannedGoLive = metaIso(rawMeta.plannedGoLive, 'meta.plannedGoLive');
  if (plannedCutoverStart > plannedGoLive) metaFail('meta.plannedCutoverStart 不能晚于 meta.plannedGoLive');
  const meta = { ...base, capturedAt, source, asOf, plannedCutoverStart, plannedGoLive, system: rawMeta.system ?? null };
  const tasks = normalizeTasks(snapshot.tasks);
  const rehearsals = normalizeRehearsals(snapshot.rehearsals, asOf);
  const rollback = normalizeRollback(snapshot.rollback, asOf);
  const goNoGo = normalizeGoNoGo(snapshot.goNoGo);
  return { meta, tasks, rehearsals, rollback, approvals: goNoGo.approvals, openIssues: goNoGo.openIssues };
}

export function evaluateCutoverReadiness(snapshot, { t, sha256, artifactId = null }) {
  const s = normalizeCutoverSnapshot(snapshot, sha256);
  const { meta, tasks, rehearsals, rollback, approvals, openIssues } = s;
  const tr = (key, vars) => t(key, vars);
  const asOf = meta.asOf;
  const plannedCutoverStart = meta.plannedCutoverStart;
  const plannedGoLive = meta.plannedGoLive;
  const reportId = artifactId === null || artifactId === undefined ? meta.id : artifactId;
  if (typeof reportId !== 'string' || !REPORT_ID_PATTERN.test(reportId)) throw new CliError('INVALID_ID', '报告 id 需为 2–64 位字母、数字、点、下划线或连字符，且以字母或数字开头');
  const criticalityLabel = (value) => tr('cutoverReadiness.criticality.' + value);
  const taskStatusLabel = (value) => tr('cutoverReadiness.taskStatus.' + value);
  const rehearsalStatusLabel = (value) => tr('cutoverReadiness.rehearsalStatus.' + value);
  const approvalStatusLabel = (value) => tr('cutoverReadiness.approvalStatus.' + value);
  const levelLabel = (value) => tr('cutoverReadiness.levels.' + value);
  const boolLabel = (value) => tr('cutoverReadiness.boolean.' + (value ? 'true' : 'false'));
  const criticalityTone = (value) => ({ critical: 'red', high: 'amber', medium: 'blue', low: 'gray' }[value] || 'gray');
  const taskStatusTone = (value) => ({ done: 'green', in_progress: 'blue', planned: 'gray', blocked: 'red' }[value] || 'gray');
  const rehearsalStatusTone = (value) => ({ passed: 'green', failed: 'red', planned: 'blue', notRun: 'gray' }[value] || 'gray');
  const approvalStatusTone = (value) => ({ approved: 'green', pending: 'amber', rejected: 'red' }[value] || 'gray');

  const findings = [];
  const taskCodes = new Map(tasks.map((item) => [item.id, new Set()]));
  const rehearsalCodes = new Map(rehearsals.map((item) => [item.id, new Set()]));
  const approvalCodes = new Map(approvals.map((_, index) => [index, new Set()]));
  const rollbackCodes = new Set();
  const addFinding = (code, level, evidence) => { findings.push({ code, level, evidence }); };
  const addTaskFinding = (task, code, level, evidence) => { addFinding(code, level, evidence); taskCodes.get(task.id).add(code); };
  const addRehearsalFinding = (item, code, level, evidence) => { addFinding(code, level, evidence); rehearsalCodes.get(item.id).add(code); };
  const addApprovalFinding = (index, code, level, evidence) => { addFinding(code, level, evidence); approvalCodes.get(index).add(code); };

  const taskById = new Map(tasks.map((item) => [item.id, item]));
  const tasksProvided = tasks.length > 0;
  if (!tasksProvided) addFinding('TASKS_NOT_PROVIDED', 'red', t('cutoverReadiness.evidence.tasksNotProvided'));
  for (const task of tasks) {
    const common = { id: task.id, title: task.title, criticality: criticalityLabel(task.criticality), owner: task.owner };
    if (task.status === 'blocked') addTaskFinding(task, 'TASK_BLOCKED', severityFor(task.criticality), t('cutoverReadiness.evidence.taskBlocked', { ...common, note: task.note || t('cutoverReadiness.none') }));
    if (task.status !== 'done' && task.end && task.end < asOf) addTaskFinding(task, 'TASK_OVERDUE', severityFor(task.criticality), t('cutoverReadiness.evidence.taskOverdue', { ...common, end: task.end, status: taskStatusLabel(task.status), asOf, days: diffDays(task.end, asOf) }));
    if (task.status === 'planned' || task.status === 'in_progress') addTaskFinding(task, 'TASK_NOT_DONE', severityFor(task.criticality), t('cutoverReadiness.evidence.taskNotDone', { ...common, status: taskStatusLabel(task.status) }));
    if (task.status === 'done' && !task.evidence) addTaskFinding(task, 'TASK_DONE_NO_EVIDENCE', severityFor(task.criticality), t('cutoverReadiness.evidence.taskDoneNoEvidence', common));
    for (const depId of task.dependsOn) {
      const dep = taskById.get(depId);
      if (dep.status !== 'done') addTaskFinding(task, 'DEPENDENCY_INCOMPLETE', severityFor(task.criticality), t('cutoverReadiness.evidence.dependencyIncomplete', { id: task.id, title: task.title, criticality: criticalityLabel(task.criticality), depId: dep.id, depTitle: dep.title, depStatus: taskStatusLabel(dep.status) }));
    }
  }

  const rehearsalsProvided = rehearsals.length > 0;
  if (!rehearsalsProvided) addFinding('REHEARSALS_NOT_PROVIDED', 'red', t('cutoverReadiness.evidence.rehearsalsNotProvided'));
  for (const item of rehearsals) {
    const date = item.date || t('cutoverReadiness.notProvided');
    const criticality = criticalityLabel(item.criticality);
    if (item.status === 'failed') addRehearsalFinding(item, 'REHEARSAL_FAILED', severityFor(item.criticality), t('cutoverReadiness.evidence.rehearsalFailed', { id: item.id, name: item.name, criticality, date, issues: item.issues || t('cutoverReadiness.none') }));
    else if (item.status === 'planned') addRehearsalFinding(item, 'REHEARSAL_PLANNED', 'amber', t('cutoverReadiness.evidence.rehearsalPlanned', { id: item.id, name: item.name, criticality, date }));
    else if (item.status === 'notRun') addRehearsalFinding(item, 'REHEARSAL_NOT_RUN', 'amber', t('cutoverReadiness.evidence.rehearsalNotRun', { id: item.id, name: item.name, criticality, date }));
  }

  const rollbackProvided = Boolean(rollback);
  if (!rollbackProvided) addFinding('ROLLBACK_NOT_PROVIDED', 'red', t('cutoverReadiness.evidence.rollbackNotProvided'));
  else {
    const owner = rollback.owner || t('cutoverReadiness.notProvided');
    const note = rollback.note || t('cutoverReadiness.none');
    if (!rollback.planReady) { addFinding('ROLLBACK_PLAN_NOT_READY', 'red', t('cutoverReadiness.evidence.rollbackPlanNotReady', { owner, note })); rollbackCodes.add('ROLLBACK_PLAN_NOT_READY'); }
    if (!rollback.tested) { addFinding('ROLLBACK_NOT_TESTED', 'red', t('cutoverReadiness.evidence.rollbackNotTested', { lastTestedAt: rollback.lastTestedAt || t('cutoverReadiness.notProvided'), note })); rollbackCodes.add('ROLLBACK_NOT_TESTED'); }
  }

  const approvalsProvided = approvals.length > 0;
  if (!approvalsProvided) addFinding('APPROVALS_NOT_PROVIDED', 'red', t('cutoverReadiness.evidence.approvalsNotProvided'));
  approvals.forEach((item, index) => {
    const who = t('cutoverReadiness.approvalWho', { role: item.role, name: item.name || t('cutoverReadiness.notProvided') });
    const common = { who, criticality: criticalityLabel(item.criticality), note: item.note || t('cutoverReadiness.none') };
    if (item.status === 'rejected') addApprovalFinding(index, 'APPROVAL_REJECTED', 'red', t('cutoverReadiness.evidence.approvalRejected', common));
    else if (item.status === 'pending') {
      if (isKey(item.criticality)) addApprovalFinding(index, 'APPROVAL_PENDING_CRITICAL', 'red', t('cutoverReadiness.evidence.approvalPendingCritical', common));
      else addApprovalFinding(index, 'APPROVAL_PENDING_NONCRITICAL', 'amber', t('cutoverReadiness.evidence.approvalPendingNoncritical', common));
    }
  });
  if (openIssues) addFinding('GONOGO_OPEN_ISSUES', 'amber', t('cutoverReadiness.evidence.openIssues', { text: openIssues }));

  const reasons = [];
  for (const ruleCode of CUTOVER_RULES) {
    const items = findings.filter((item) => item.code === ruleCode);
    if (!items.length) continue;
    const redItems = items.filter((item) => item.level === 'red');
    const amberItems = items.filter((item) => item.level === 'amber');
    const level = redItems.length ? 'red' : 'amber';
    reasons.push({
      ruleCode, level, count: items.length, redCount: redItems.length, amberCount: amberItems.length,
      title: ruleCode + ' · ' + tr('cutoverReadiness.rules.' + ruleCode + '.title'),
      badge: levelLabel(level), tone: level,
      body: tr('cutoverReadiness.rules.' + ruleCode + '.detail'),
      bullets: items.map((item) => item.evidence),
      meta: [
        { label: t('cutoverReadiness.meta.ruleCode'), value: ruleCode },
        { label: t('cutoverReadiness.meta.level'), value: levelLabel(level) },
        { label: t('cutoverReadiness.meta.count'), value: String(items.length) }
      ]
    });
  }
  const redTotal = findings.filter((item) => item.level === 'red').length;
  const amberTotal = findings.filter((item) => item.level === 'amber').length;
  const tone = redTotal > 0 ? 'red' : amberTotal > 0 ? 'amber' : 'green';
  const ready = tone === 'green';
  const redGroups = reasons.filter((item) => item.level === 'red').length;
  const amberGroups = reasons.filter((item) => item.level === 'amber').length;
  const codesText = (set) => { if (!set || !set.size) return t('cutoverReadiness.none'); return [...set].sort((a, b) => CUTOVER_RULES.indexOf(a) - CUTOVER_RULES.indexOf(b)).join('、'); };

  const taskRows = tasks.map((task) => {
    const evidenceCell = task.evidence ? task.evidence : task.status === 'done'
      ? { badge: t('cutoverReadiness.labels.missingEvidence'), tone: isKey(task.criticality) ? 'red' : 'amber' }
      : t('cutoverReadiness.none');
    return [
      { text: task.id, mono: true, sub: task.title },
      task.owner,
      { badge: criticalityLabel(task.criticality), tone: criticalityTone(task.criticality) },
      { badge: taskStatusLabel(task.status), tone: taskStatusTone(task.status) },
      (task.start || t('cutoverReadiness.notProvided')) + ' → ' + (task.end || t('cutoverReadiness.notProvided')),
      task.dependsOn.length ? task.dependsOn.join('、') : t('cutoverReadiness.none'),
      evidenceCell,
      codesText(taskCodes.get(task.id)),
      task.note || t('cutoverReadiness.none')
    ];
  });
  const rehearsalRows = rehearsals.map((item) => [
    { text: item.id, mono: true, sub: item.name },
    item.date || t('cutoverReadiness.notProvided'),
    { badge: criticalityLabel(item.criticality), tone: criticalityTone(item.criticality) },
    { badge: rehearsalStatusLabel(item.status), tone: rehearsalStatusTone(item.status) },
    item.issues || t('cutoverReadiness.none'),
    codesText(rehearsalCodes.get(item.id))
  ]);
  const approvalRows = approvals.map((item, index) => [
    item.role,
    item.name || t('cutoverReadiness.notProvided'),
    { badge: criticalityLabel(item.criticality), tone: criticalityTone(item.criticality) },
    { badge: approvalStatusLabel(item.status), tone: approvalStatusTone(item.status) },
    item.note || t('cutoverReadiness.none'),
    codesText(approvalCodes.get(index))
  ]);
  const rollbackRows = rollback ? [[
    { badge: boolLabel(rollback.planReady), tone: rollback.planReady ? 'green' : 'red' },
    { badge: boolLabel(rollback.tested), tone: rollback.tested ? 'green' : 'red' },
    rollback.owner || t('cutoverReadiness.notProvided'),
    rollback.lastTestedAt || t('cutoverReadiness.notProvided'),
    rollback.note || t('cutoverReadiness.none'),
    codesText(rollbackCodes)
  ]] : [];

  const countBy = (list, key, values) => Object.fromEntries(values.map((value) => [value, list.filter((item) => item[key] === value).length]));
  const taskCounts = {
    total: tasks.length,
    done: tasks.filter((item) => item.status === 'done').length,
    notDone: tasks.filter((item) => item.status !== 'done').length,
    blocked: tasks.filter((item) => item.status === 'blocked').length,
    overdue: tasks.filter((item) => item.status !== 'done' && item.end && item.end < asOf).length,
    missingEvidence: tasks.filter((item) => item.status === 'done' && !item.evidence).length,
    missingEnd: tasks.filter((item) => item.status !== 'done' && !item.end).length,
    byStatus: countBy(tasks, 'status', TASK_STATUSES),
    byCriticality: countBy(tasks, 'criticality', CRITICALITIES)
  };
  const rehearsalCounts = {
    total: rehearsals.length,
    passed: rehearsals.filter((item) => item.status === 'passed').length,
    failed: rehearsals.filter((item) => item.status === 'failed').length,
    planned: rehearsals.filter((item) => item.status === 'planned').length,
    notRun: rehearsals.filter((item) => item.status === 'notRun').length,
    missingDate: rehearsals.filter((item) => !item.date).length,
    byCriticality: countBy(rehearsals, 'criticality', CRITICALITIES)
  };
  const approvalCounts = {
    total: approvals.length,
    approved: approvals.filter((item) => item.status === 'approved').length,
    pending: approvals.filter((item) => item.status === 'pending').length,
    rejected: approvals.filter((item) => item.status === 'rejected').length,
    criticalPending: approvals.filter((item) => item.status === 'pending' && isKey(item.criticality)).length,
    byStatus: countBy(approvals, 'status', APPROVAL_STATUSES),
    byCriticality: countBy(approvals, 'criticality', CRITICALITIES)
  };
  const depEdges = tasks.reduce((total, item) => total + item.dependsOn.length, 0);
  const unmetDependencies = findings.filter((item) => item.code === 'DEPENDENCY_INCOMPLETE').length;
  const rollbackStateKey = !rollback ? 'notProvided' : rollback.planReady && rollback.tested ? 'readyTested' : !rollback.planReady && rollback.tested ? 'planNotReady' : rollback.planReady && !rollback.tested ? 'notTested' : 'planNotReadyNotTested';
  const rollbackState = tr('cutoverReadiness.rollbackStates.' + rollbackStateKey);
  const dataGaps = {
    tasks: !tasksProvided, rehearsals: !rehearsalsProvided, rollback: !rollbackProvided, approvals: !approvalsProvided,
    nonDoneTasksWithoutEnd: taskCounts.missingEnd, doneTasksWithoutEvidence: taskCounts.missingEvidence,
    rehearsalsWithoutDate: rehearsalCounts.missingDate,
    rollbackTestedWithoutDate: Boolean(rollback && rollback.tested && !rollback.lastTestedAt)
  };
  const verdict = tone === 'red'
    ? t('cutoverReadiness.verdict.red', { red: redTotal, amber: amberTotal })
    : tone === 'amber' ? t('cutoverReadiness.verdict.amber', { amber: amberTotal }) : t('cutoverReadiness.verdict.green');

  const gaps = [t('cutoverReadiness.gaps.snapshot', { id: meta.id, asOf, source: meta.source, capturedAt: meta.capturedAt, start: plannedCutoverStart, goLive: plannedGoLive })];
  gaps.push(tasksProvided ? t('cutoverReadiness.gaps.tasksCoverage', { count: taskCounts.total, done: taskCounts.done }) : t('cutoverReadiness.gaps.tasksMissing'));
  gaps.push(rehearsalsProvided ? t('cutoverReadiness.gaps.rehearsalsCoverage', { count: rehearsalCounts.total, passed: rehearsalCounts.passed, missingDate: rehearsalCounts.missingDate }) : t('cutoverReadiness.gaps.rehearsalsMissing'));
  gaps.push(rollbackProvided
    ? t('cutoverReadiness.gaps.rollbackCoverage', { planReady: boolLabel(rollback.planReady), tested: boolLabel(rollback.tested), lastTestedAt: rollback.lastTestedAt || t('cutoverReadiness.notProvided') })
    : t('cutoverReadiness.gaps.rollbackMissing'));
  gaps.push(approvalsProvided ? t('cutoverReadiness.gaps.approvalsCoverage', { count: approvalCounts.total, approved: approvalCounts.approved }) : t('cutoverReadiness.gaps.approvalsMissing'));
  if (taskCounts.missingEnd > 0) gaps.push(t('cutoverReadiness.gaps.nonDoneTasksWithoutEnd', { count: taskCounts.missingEnd }));
  if (taskCounts.missingEvidence > 0) gaps.push(t('cutoverReadiness.gaps.doneTasksWithoutEvidence', { count: taskCounts.missingEvidence }));
  if (rehearsalCounts.missingDate > 0) gaps.push(t('cutoverReadiness.gaps.rehearsalsWithoutDate', { count: rehearsalCounts.missingDate }));
  if (rollback && rollback.tested && !rollback.lastTestedAt) gaps.push(t('cutoverReadiness.gaps.rollbackTestedWithoutDate'));
  gaps.push(t('cutoverReadiness.gaps.boundary'));

  const kpis = [
    { label: t('cutoverReadiness.kpis.ready'), value: tr('cutoverReadiness.readyValue.' + (ready ? 'true' : 'false')), note: t('cutoverReadiness.kpis.readyNote') },
    { label: t('cutoverReadiness.kpis.tasks'), value: tasksProvided ? taskCounts.done + '/' + taskCounts.total : t('cutoverReadiness.notProvided'), note: tasksProvided ? t('cutoverReadiness.kpis.tasksNote', { missingEvidence: taskCounts.missingEvidence, blocked: taskCounts.blocked, overdue: taskCounts.overdue }) : t('cutoverReadiness.kpis.tasksMissingNote') },
    { label: t('cutoverReadiness.kpis.blockers'), value: String(redTotal), note: t('cutoverReadiness.kpis.blockersNote') },
    { label: t('cutoverReadiness.kpis.rehearsals'), value: rehearsalsProvided ? rehearsalCounts.passed + '/' + rehearsalCounts.total : t('cutoverReadiness.notProvided'), note: rehearsalsProvided ? t('cutoverReadiness.kpis.rehearsalsNote', { failed: rehearsalCounts.failed, planned: rehearsalCounts.planned, notRun: rehearsalCounts.notRun }) : t('cutoverReadiness.kpis.rehearsalsMissingNote') },
    { label: t('cutoverReadiness.kpis.rollback'), value: rollbackState, note: rollbackProvided ? t('cutoverReadiness.kpis.rollbackNote', { planReady: boolLabel(rollback.planReady), tested: boolLabel(rollback.tested), lastTestedAt: rollback.lastTestedAt || t('cutoverReadiness.notProvided') }) : t('cutoverReadiness.kpis.rollbackMissingNote') },
    { label: t('cutoverReadiness.kpis.approvals'), value: approvalsProvided ? approvalCounts.approved + '/' + approvalCounts.total : t('cutoverReadiness.notProvided'), note: approvalsProvided ? t('cutoverReadiness.kpis.approvalsNote', { pending: approvalCounts.pending, rejected: approvalCounts.rejected }) : t('cutoverReadiness.kpis.approvalsMissingNote') }
  ];

  const byCode = {};
  for (const reason of reasons) byCode[reason.ruleCode] = { level: reason.level, count: reason.count, red: reason.redCount, amber: reason.amberCount };
  const resultSummary = {
    ready, tone, asOf, plannedCutoverStart, plannedGoLive,
    counts: {
      tasks: { ...taskCounts, provided: tasksProvided },
      dependencies: { edges: depEdges, unmet: unmetDependencies },
      rehearsals: { ...rehearsalCounts, provided: rehearsalsProvided },
      rollback: { provided: rollbackProvided, planReady: rollback ? rollback.planReady : null, tested: rollback ? rollback.tested : null, lastTestedAt: rollback ? rollback.lastTestedAt : null },
      approvals: { ...approvalCounts, provided: approvalsProvided }
    },
    findings: {
      total: redTotal + amberTotal, red: redTotal, amber: amberTotal, groups: reasons.length, redGroups, amberGroups,
      codes: reasons.map((reason) => reason.ruleCode),
      redCodes: reasons.filter((reason) => reason.level === 'red').map((reason) => reason.ruleCode),
      amberCodes: reasons.filter((reason) => reason.level === 'amber').map((reason) => reason.ruleCode),
      byCode
    },
    reasonCodes: reasons.map((reason) => reason.ruleCode),
    dataGaps,
    openIssuesProvided: Boolean(openIssues),
    snapshotSynthetic: meta.synthetic,
    snapshotSha256: sha256
  };

  return {
    schemaVersion: 1, kind: 'cutover-readiness', id: reportId, language: 'zh-CN',
    title: t('cutoverReadiness.reportTitle'),
    subtitle: t('cutoverReadiness.subtitle', { asOf, start: plannedCutoverStart, goLive: plannedGoLive }),
    ready, tone, verdict,
    summary: t('cutoverReadiness.summary', {
      asOf, start: plannedCutoverStart, goLive: plannedGoLive,
      tasksDone: taskCounts.done, tasksTotal: taskCounts.total,
      rehearsalsPassed: rehearsalCounts.passed, rehearsalsTotal: rehearsalCounts.total,
      rollbackState, approvalsApproved: approvalCounts.approved, approvalsTotal: approvalCounts.total,
      red: redTotal, amber: amberTotal, ready: String(ready), tone
    }),
    kpis,
    sections: [
      { id: 'findings', kind: 'list', title: t('cutoverReadiness.sections.findings.title'), description: t('cutoverReadiness.sections.findings.description'), emptyText: t('cutoverReadiness.sections.findings.empty'), items: reasons },
      { id: 'tasks', kind: 'table', title: t('cutoverReadiness.sections.tasks.title'), description: t('cutoverReadiness.sections.tasks.description'), emptyText: t('cutoverReadiness.sections.tasks.empty'), columns: [{ label: t('cutoverReadiness.columns.task') }, { label: t('cutoverReadiness.columns.owner') }, { label: t('cutoverReadiness.columns.criticality') }, { label: t('cutoverReadiness.columns.status') }, { label: t('cutoverReadiness.columns.window') }, { label: t('cutoverReadiness.columns.dependsOn') }, { label: t('cutoverReadiness.columns.evidence') }, { label: t('cutoverReadiness.columns.checks') }, { label: t('cutoverReadiness.columns.note') }], rows: taskRows },
      { id: 'rehearsals', kind: 'table', title: t('cutoverReadiness.sections.rehearsals.title'), description: t('cutoverReadiness.sections.rehearsals.description'), emptyText: t('cutoverReadiness.sections.rehearsals.empty'), columns: [{ label: t('cutoverReadiness.columns.rehearsal') }, { label: t('cutoverReadiness.columns.date') }, { label: t('cutoverReadiness.columns.criticality') }, { label: t('cutoverReadiness.columns.status') }, { label: t('cutoverReadiness.columns.issues') }, { label: t('cutoverReadiness.columns.checks') }], rows: rehearsalRows },
      { id: 'approvals', kind: 'table', title: t('cutoverReadiness.sections.approvals.title'), description: t('cutoverReadiness.sections.approvals.description'), emptyText: t('cutoverReadiness.sections.approvals.empty'), columns: [{ label: t('cutoverReadiness.columns.approvalRole') }, { label: t('cutoverReadiness.columns.approvalName') }, { label: t('cutoverReadiness.columns.criticality') }, { label: t('cutoverReadiness.columns.status') }, { label: t('cutoverReadiness.columns.approvalNote') }, { label: t('cutoverReadiness.columns.checks') }], rows: approvalRows },
      { id: 'rollback', kind: 'table', title: t('cutoverReadiness.sections.rollback.title'), description: t('cutoverReadiness.sections.rollback.description'), emptyText: t('cutoverReadiness.sections.rollback.empty'), columns: [{ label: t('cutoverReadiness.columns.rollbackPlanReady') }, { label: t('cutoverReadiness.columns.rollbackTested') }, { label: t('cutoverReadiness.columns.rollbackOwner') }, { label: t('cutoverReadiness.columns.rollbackLastTestedAt') }, { label: t('cutoverReadiness.columns.rollbackNote') }, { label: t('cutoverReadiness.columns.checks') }], rows: rollbackRows },
      { id: 'dataGaps', kind: 'paragraph', title: t('cutoverReadiness.sections.dataGaps.title'), description: t('cutoverReadiness.sections.dataGaps.description'), paragraphs: gaps }
    ],
    notices: [t('cutoverReadiness.notices.readOnly'), t('cutoverReadiness.notices.notApproval'), t('cutoverReadiness.notices.snapshotScope'), t('cutoverReadiness.notices.rules')],
    resultSummary,
    snapshot: { ...meta, sha256 }
  };
}
