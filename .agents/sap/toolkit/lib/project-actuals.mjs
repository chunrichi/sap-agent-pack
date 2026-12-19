import { CliError, normalizeSnapshotMeta } from './report-cli.mjs';
import { diffDays, formatUtcDate, isIsoDate, parseIsoToUtc } from './fsutil.mjs';
import { MILESTONE_STATUSES, WBS_STATUSES, validateProjectModel } from './project-model.mjs';

const DAY_MS = 86400000;
const ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$/;
const DISTRIBUTION_ORDER = ['done', 'in_progress', 'blocked', 'at_risk', 'planned', 'notReported'];
const STATUS_TONES = { done: 'green', in_progress: 'blue', planned: 'gray', blocked: 'red', at_risk: 'amber', notReported: 'gray' };
const MILESTONE_TONES = { passed: 'green', conditional: 'amber', failed: 'red', planned: 'gray' };

function fail(message) { throw new CliError('INVALID_SNAPSHOT', message); }
function isObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
function obj(v, where) { if (!isObj(v)) fail(`${where} 必须是对象`); return v; }
function arr(v, where) { if (v === undefined || v === null) return []; if (!Array.isArray(v)) fail(`${where} 必须是数组`); return v; }
function reqStr(v, where) { if (typeof v !== 'string' || !v.trim()) fail(`${where} 必须是非空字符串`); return v.trim(); }
function optStr(v, where) { if (v === undefined || v === null) return null; if (typeof v !== 'string' || !v.trim()) fail(`${where} 必须是非空字符串或省略`); return v.trim(); }
function iso(v, where) { if (!isIsoDate(v)) fail(`${where} 必须是有效 YYYY-MM-DD`); return v; }
function intPct(v, where) { if (!Number.isInteger(v) || v < 0 || v > 100) fail(`${where} 必须是 0–100 的整数`); return v; }
function isLeaf(w) { return w.parent !== null && w.parent !== undefined; }
function avg(values) { return values.length ? values.reduce((sum, n) => sum + n, 0) / values.length : null; }
function roundPct(fraction) { return Math.round(fraction * 100); }

// 单任务基线时间进度：开始日 0%，完成日 100%，期间按已过工期线性折算。
export function leafTimeProgress(leaf, asOf) {
  const start = parseIsoToUtc(leaf.start); const end = parseIsoToUtc(leaf.end); const at = parseIsoToUtc(asOf);
  if (at <= start) return 0;
  if (at >= end) return 100;
  return Math.round(((at - start) / (end - start)) * 100);
}

// 基线计划进度曲线（未取整）：全部叶子任务时间进度的平均，用于折算延迟/提前天数。
export function plannedFractionAt(leaves, ms) {
  if (!leaves.length) return 0;
  let total = 0;
  for (const leaf of leaves) {
    const start = parseIsoToUtc(leaf.start); const end = parseIsoToUtc(leaf.end);
    if (end <= start) total += ms >= end ? 1 : 0;
    else if (ms <= start) total += 0;
    else if (ms >= end) total += 1;
    else total += (ms - start) / (end - start);
  }
  return total / leaves.length;
}

// 进度颜色：偏差 ≥ −5 为 green，−15 至 −5 为 amber，低于 −15 为 red；未上报为 gray。
export function progressTone(gapPp, actualProgress) {
  if (actualProgress === null || actualProgress === undefined || gapPp === null || gapPp === undefined) return 'gray';
  if (gapPp >= -5) return 'green';
  if (gapPp >= -15) return 'amber';
  return 'red';
}

// 将总体实际完成度映射回基线时间进度曲线，折算相对评估日的延迟/提前天数。
export function computeSchedule(leaves, asOf, actualProgress, plannedProgress) {
  if (actualProgress === null || plannedProgress === null || leaves.length === 0) {
    return { status: 'notReported', delayDays: null, aheadDays: null, equivalentPlanDate: null };
  }
  const gapPp = actualProgress - plannedProgress;
  if (gapPp === 0) return { status: 'onTrack', delayDays: 0, aheadDays: 0, equivalentPlanDate: asOf };
  const asOfMs = parseIsoToUtc(asOf); const target = actualProgress / 100; const EPS = 1e-9;
  if (gapPp < 0) {
    const minStart = Math.min(...leaves.map((leaf) => parseIsoToUtc(leaf.start)));
    let found = null;
    for (let t = asOfMs; t >= minStart; t -= DAY_MS) {
      if (plannedFractionAt(leaves, t) <= target + EPS) { found = t; break; }
    }
    if (found === null) found = minStart;
    const delayDays = Math.max(0, Math.round((asOfMs - found) / DAY_MS));
    return { status: 'behind', delayDays, aheadDays: 0, equivalentPlanDate: formatUtcDate(found) };
  }
  const maxEnd = Math.max(...leaves.map((leaf) => parseIsoToUtc(leaf.end)));
  let found = null;
  for (let t = asOfMs; t <= maxEnd; t += DAY_MS) {
    if (plannedFractionAt(leaves, t) >= target - EPS) { found = t; break; }
  }
  if (found === null) found = maxEnd;
  const aheadDays = Math.max(0, Math.round((found - asOfMs) / DAY_MS));
  return { status: 'ahead', delayDays: 0, aheadDays, equivalentPlanDate: formatUtcDate(found) };
}

export function normalizeActualsSnapshot(model, snapshot, sha256) {
  const rawMeta = snapshot.meta;
  if (!isObj(rawMeta)) throw new CliError('INVALID_SNAPSHOT_META', '快照缺少 meta 对象');
  const meta = normalizeSnapshotMeta(rawMeta, sha256);
  const asOf = iso(rawMeta.asOf, 'meta.asOf');
  let period = null;
  if (rawMeta.period !== undefined && rawMeta.period !== null) {
    const p = obj(rawMeta.period, 'meta.period');
    const from = iso(p.from, 'meta.period.from'); const to = iso(p.to, 'meta.period.to');
    if (from > to) fail('meta.period.from 不能晚于 to');
    const days = diffDays(from, to) + 1; if (days > 31) fail('meta.period 不得超过 31 天');
    if (asOf < to) fail('meta.asOf 不能早于 meta.period.to');
    period = { from, to, days };
  }
  if (snapshot.projectCode !== undefined && snapshot.projectCode !== null) {
    if (typeof snapshot.projectCode !== 'string' || snapshot.projectCode.trim() !== model.code) {
      throw new CliError('PROJECT_MISMATCH', `快照 projectCode(${String(snapshot.projectCode)}) 与项目模型(${model.code}) 不一致`);
    }
  }
  const leaves = model.wbs.filter(isLeaf);
  const leafMap = new Map(leaves.map((w) => [w.id, w]));
  const phaseIds = new Set(model.wbs.filter((w) => !isLeaf(w)).map((w) => w.id));
  const msMap = new Map(model.milestones.map((m) => [m.id, m]));
  const kpiMap = new Map((model.kpis || []).map((k) => [k.id, k]));

  const tasks = new Map();
  for (const [i, raw] of arr(snapshot.tasks, 'tasks').entries()) {
    const w = `tasks[${i}]`; obj(raw, w);
    const id = reqStr(raw.id, `${w}.id`);
    if (!leafMap.has(id)) fail(phaseIds.has(id) ? `${w}.id(${id}) 是阶段汇总行，只能上报叶子任务` : `${w}.id(${id}) 不在项目模型叶子任务中`);
    if (tasks.has(id)) fail(`tasks 出现重复 id: ${id}`);
    const status = reqStr(raw.status, `${w}.status`);
    if (!WBS_STATUSES.includes(status)) fail(`${w}.status 必须是 ${WBS_STATUSES.join('/')}`);
    let progress;
    if (raw.progress !== undefined) progress = intPct(raw.progress, `${w}.progress`);
    if (status === 'planned') { if (progress !== undefined && progress !== 0) fail(`${w}: planned 状态 progress 必须省略或为 0`); progress = 0; }
    else if (status === 'done') { if (progress !== undefined && progress !== 100) fail(`${w}: done 状态 progress 必须省略或为 100`); progress = 100; }
    else if (progress === undefined) fail(`${w}: ${status} 状态必须提供 progress（0–100 整数）`);
    else if (status === 'in_progress' && progress === 100) fail(`${w}: in_progress 的 progress 必须小于 100，或改报 done`);
    const forecastEnd = raw.forecastEnd === undefined || raw.forecastEnd === null ? null : iso(raw.forecastEnd, `${w}.forecastEnd`);
    const note = optStr(raw.note, `${w}.note`);
    if ((status === 'blocked' || status === 'at_risk') && !note) fail(`${w}: ${status} 状态必须提供 note 说明`);
    tasks.set(id, { status, progress, forecastEnd, note });
  }

  const milestones = new Map();
  for (const [i, raw] of arr(snapshot.milestones, 'milestones').entries()) {
    const w = `milestones[${i}]`; obj(raw, w);
    const id = reqStr(raw.id, `${w}.id`);
    if (!msMap.has(id)) fail(`${w}.id(${id}) 不在项目模型中`);
    if (milestones.has(id)) fail(`milestones 出现重复 id: ${id}`);
    const status = reqStr(raw.status, `${w}.status`);
    if (!MILESTONE_STATUSES.includes(status)) fail(`${w}.status 必须是 ${MILESTONE_STATUSES.join('/')}`);
    const forecastDate = raw.forecastDate === undefined || raw.forecastDate === null ? null : iso(raw.forecastDate, `${w}.forecastDate`);
    const actualDate = raw.actualDate === undefined || raw.actualDate === null ? null : iso(raw.actualDate, `${w}.actualDate`);
    const note = optStr(raw.note, `${w}.note`);
    if (status === 'passed' && !actualDate) fail(`${w}: passed 必须提供 actualDate`);
    if (status === 'planned' && actualDate) fail(`${w}: planned 不应提供 actualDate`);
    if (status === 'conditional' && !note) fail(`${w}: conditional 必须提供 note`);
    if (status === 'failed' && !note) fail(`${w}: failed 必须提供 note`);
    milestones.set(id, { status, forecastDate, actualDate, note });
  }

  const kpis = new Map();
  for (const [i, raw] of arr(snapshot.kpis, 'kpis').entries()) {
    const w = `kpis[${i}]`; obj(raw, w);
    const id = reqStr(raw.id, `${w}.id`);
    if (!kpiMap.has(id)) fail(`${w}.id(${id}) 不在项目模型中`);
    if (kpis.has(id)) fail(`kpis 出现重复 id: ${id}`);
    const current = reqStr(raw.current, `${w}.current`);
    const note = optStr(raw.note, `${w}.note`);
    kpis.set(id, { current, note });
  }
  return { meta, asOf, period, projectCode: model.code, tasks, milestones, kpis };
}

function withUnit(value, unit) {
  if (value === null || value === undefined || value === '') return '—';
  const text = String(value);
  if (!unit) return text;
  const u = String(unit);
  return text.endsWith(u) ? text : `${text} ${u}`;
}

function scopeMetrics(scopedLeaves, asOf) {
  const planned = scopedLeaves.length ? roundPct(avg(scopedLeaves.map((leaf) => leafTimeProgress(leaf, asOf))) / 100) : null;
  const reportedLeaves = scopedLeaves.filter((leaf) => leaf.reported);
  const actual = reportedLeaves.length ? Math.round(avg(reportedLeaves.map((leaf) => leaf.progress))) : null;
  const gapPp = actual === null || planned === null ? null : actual - planned;
  return { planned, actual, gapPp, reported: reportedLeaves.length, total: scopedLeaves.length };
}

export function evaluateProjectActuals(model, snapshot, { t, sha256, modelSha256 = null, id: requestedId = null } = {}) {
  const valid = validateProjectModel(model);
  if (!valid.valid) throw new CliError('INVALID_PROJECT_MODEL', `项目模型校验失败: ${valid.errors.map((e) => e.code).join(', ')}`);
  if (!isObj(snapshot)) throw new CliError('INVALID_SNAPSHOT', '快照顶层必须是 JSON 对象');
  const s = normalizeActualsSnapshot(model, snapshot, sha256);
  const { asOf } = s;
  const leaves = model.wbs.filter(isLeaf);
  const workstreamMap = new Map(model.workstreams.map((w) => [w.code, w]));
  let reportId = requestedId !== null && requestedId !== undefined ? String(requestedId).trim() : s.meta.id;
  if (!ID_RE.test(reportId)) throw new CliError('INVALID_ID', '报告 id（--id 或 meta.id）需为 2–64 位字母、数字、点、下划线或连字符');

  const taskViews = leaves.map((leaf) => {
    const u = s.tasks.get(leaf.id);
    const reported = Boolean(u);
    const status = u ? u.status : 'notReported';
    const progress = u ? u.progress : null;
    const forecastEnd = u ? u.forecastEnd : null;
    const note = u ? u.note : null;
    const plannedProgress = leafTimeProgress(leaf, asOf);
    const effectiveEnd = forecastEnd || leaf.end;
    const overdue = reported && status !== 'done' && effectiveEnd < asOf;
    const overdueDays = overdue ? diffDays(effectiveEnd, asOf) : 0;
    const slipping = reported && status !== 'done' && forecastEnd !== null && forecastEnd > leaf.end;
    const slipDays = slipping ? diffDays(leaf.end, forecastEnd) : 0;
    const unreportedPastDue = !reported && leaf.end < asOf;
    const gapPp = reported ? progress - plannedProgress : null;
    const behindPlan = reported && gapPp !== null && gapPp <= -15;
    return { ...leaf, reported, status, progress, forecastEnd, note, plannedProgress, effectiveEnd, overdue, overdueDays, slipping, slipDays, unreportedPastDue, gapPp, behindPlan };
  });
  const taskById = new Map(taskViews.map((x) => [x.id, x]));
  const reportedTasks = taskViews.filter((x) => x.reported);
  const statusCounts = { planned: 0, in_progress: 0, done: 0, blocked: 0, at_risk: 0, notReported: 0 };
  for (const x of taskViews) statusCounts[x.reported ? x.status : 'notReported'] += 1;
  const plannedProgress = leaves.length ? Math.round(avg(taskViews.map((x) => x.plannedProgress))) : null;
  const actualProgress = reportedTasks.length ? Math.round(avg(reportedTasks.map((x) => x.progress))) : null;
  const gapPp = actualProgress !== null && plannedProgress !== null ? actualProgress - plannedProgress : null;
  const schedule = computeSchedule(leaves, asOf, actualProgress, plannedProgress);
  const overallTone = progressTone(gapPp, actualProgress);
  const overdueTasks = taskViews.filter((x) => x.overdue);
  const unreportedPastDue = taskViews.filter((x) => x.unreportedPastDue);
  const slippingTasks = taskViews.filter((x) => x.slipping);
  const blockedTasks = reportedTasks.filter((x) => x.status === 'blocked');
  const atRiskTasks = reportedTasks.filter((x) => x.status === 'at_risk');
  const behindPlanTasks = reportedTasks.filter((x) => x.behindPlan);
  const attentionIds = new Set([...overdueTasks, ...unreportedPastDue, ...slippingTasks, ...blockedTasks, ...atRiskTasks, ...behindPlanTasks].map((x) => x.id));
  const attentionTasks = taskViews.filter((x) => attentionIds.has(x.id));

  const milestoneViews = model.milestones.map((m) => {
    const u = s.milestones.get(m.id);
    const reported = Boolean(u);
    const status = u ? u.status : m.status;
    const forecastDate = u ? u.forecastDate : (m.forecastDate ?? null);
    const actualDate = u ? u.actualDate : (m.actualDate ?? null);
    const note = u ? u.note : null;
    const effectiveDate = forecastDate || m.baseDate;
    const deviationBasis = actualDate ? 'actual' : forecastDate ? 'forecast' : null;
    const deviationDays = deviationBasis === 'actual' ? diffDays(m.baseDate, actualDate) : deviationBasis === 'forecast' ? diffDays(m.baseDate, forecastDate) : null;
    const delayed = deviationDays !== null && deviationDays > 0;
    const aheadDeviation = deviationDays !== null && deviationDays < 0;
    const overdue = status !== 'passed' && effectiveDate < asOf;
    const overdueDays = overdue ? diffDays(effectiveDate, asOf) : 0;
    let tone = 'gray';
    if (status === 'failed') tone = 'red';
    else if (overdue) tone = 'red';
    else if (status === 'conditional') tone = 'amber';
    else if (delayed) tone = 'amber';
    else if (status === 'passed') tone = 'green';
    return { ...m, reported, status, forecastDate, actualDate, note, effectiveDate, deviationBasis, deviationDays, delayed, aheadDeviation, overdue, overdueDays, tone };
  });
  const delayedMilestones = milestoneViews.filter((m) => m.delayed);
  const overdueMilestones = milestoneViews.filter((m) => m.overdue);
  const failedMilestones = milestoneViews.filter((m) => m.status === 'failed');
  const milestoneCounts = {
    total: milestoneViews.length,
    reported: milestoneViews.filter((m) => m.reported).length,
    passed: milestoneViews.filter((m) => m.status === 'passed').length,
    conditional: milestoneViews.filter((m) => m.status === 'conditional').length,
    failed: failedMilestones.length,
    planned: milestoneViews.filter((m) => m.status === 'planned').length,
    overdue: overdueMilestones.length,
    delayed: delayedMilestones.length,
    ahead: milestoneViews.filter((m) => m.aheadDeviation).length,
    unreported: milestoneViews.filter((m) => !m.reported).length
  };
  const kpiViews = (model.kpis || []).map((k) => {
    const u = s.kpis.get(k.id);
    const reported = Boolean(u);
    return { ...k, reported, currentValue: u ? u.current : (k.current ?? null), updateNote: u ? u.note : null };
  });

  const reasons = [];
  const addReason = (level, code, title, detail) => reasons.push({ level, code, title, detail });
  if (failedMilestones.length) addReason('red', 'MILESTONE_FAILED', t('projectActuals.reasons.MILESTONE_FAILED.title', { count: failedMilestones.length }), t('projectActuals.reasons.MILESTONE_FAILED.detail', { items: failedMilestones.map((m) => `${m.id} · ${m.label}`).join('、') }));
  if (delayedMilestones.length) addReason('amber', 'MILESTONE_DELAYED', t('projectActuals.reasons.MILESTONE_DELAYED.title', { count: delayedMilestones.length }), t('projectActuals.reasons.MILESTONE_DELAYED.detail', { items: delayedMilestones.map((m) => `${m.id}（${m.deviationBasis === 'actual' ? t('projectActuals.deviation.actualLate', { days: m.deviationDays }) : t('projectActuals.deviation.forecastLate', { days: m.deviationDays })}）`).join('、') }));
  if (overdueMilestones.length) addReason('amber', 'MILESTONE_OVERDUE', t('projectActuals.reasons.MILESTONE_OVERDUE.title', { count: overdueMilestones.length }), t('projectActuals.reasons.MILESTONE_OVERDUE.detail', { items: overdueMilestones.map((m) => `${m.id}（${t('projectActuals.milestoneFlags.overdue', { days: m.overdueDays })}）`).join('、') }));
  if (blockedTasks.length) addReason('amber', 'TASK_BLOCKED', t('projectActuals.reasons.TASK_BLOCKED.title', { count: blockedTasks.length }), t('projectActuals.reasons.TASK_BLOCKED.detail', { items: blockedTasks.map((x) => `${x.id}（${x.note || '—'}）`).join('、') }));
  if (atRiskTasks.length) addReason('amber', 'TASK_AT_RISK', t('projectActuals.reasons.TASK_AT_RISK.title', { count: atRiskTasks.length }), t('projectActuals.reasons.TASK_AT_RISK.detail', { items: atRiskTasks.map((x) => `${x.id}（${x.note || '—'}）`).join('、') }));
  if (overdueTasks.length) addReason('amber', 'TASK_OVERDUE', t('projectActuals.reasons.TASK_OVERDUE.title', { count: overdueTasks.length }), t('projectActuals.reasons.TASK_OVERDUE.detail', { items: overdueTasks.map((x) => `${x.id}（${t('projectActuals.taskFlags.overdue', { days: x.overdueDays })}）`).join('、') }));
  if (unreportedPastDue.length) addReason('amber', 'TASK_UNREPORTED_PAST_DUE', t('projectActuals.reasons.TASK_UNREPORTED_PAST_DUE.title', { count: unreportedPastDue.length }), t('projectActuals.reasons.TASK_UNREPORTED_PAST_DUE.detail', { items: unreportedPastDue.map((x) => x.id).join('、') }));
  if (slippingTasks.length) addReason('amber', 'TASK_FORECAST_DELAYED', t('projectActuals.reasons.TASK_FORECAST_DELAYED.title', { count: slippingTasks.length }), t('projectActuals.reasons.TASK_FORECAST_DELAYED.detail', { items: slippingTasks.map((x) => `${x.id}（${t('projectActuals.taskFlags.slipping', { days: x.slipDays })}）`).join('、') }));
  if (behindPlanTasks.length) addReason('amber', 'TASK_PROGRESS_BEHIND', t('projectActuals.reasons.TASK_PROGRESS_BEHIND.title', { count: behindPlanTasks.length }), t('projectActuals.reasons.TASK_PROGRESS_BEHIND.detail', { items: behindPlanTasks.map((x) => `${x.id}（${t('projectActuals.taskFlags.behindPlan', { gap: Math.abs(x.gapPp) })}）`).join('、') }));
  if (reportedTasks.length > 0 && gapPp !== null && gapPp < 0) addReason('amber', 'SCHEDULE_BEHIND', t('projectActuals.reasons.SCHEDULE_BEHIND.title'), t('projectActuals.reasons.SCHEDULE_BEHIND.detail', { planned: plannedProgress, actual: actualProgress, gap: Math.abs(gapPp), days: schedule.delayDays }));
  if (reportedTasks.length === 0) addReason('amber', 'NO_TASK_UPDATES', t('projectActuals.reasons.NO_TASK_UPDATES.title'), t('projectActuals.reasons.NO_TASK_UPDATES.detail'));
  const redReasons = reasons.filter((r) => r.level === 'red');
  const amberReasons = reasons.filter((r) => r.level === 'amber');
  const tone = redReasons.length ? 'red' : amberReasons.length ? 'amber' : 'green';
  const verdict = tone === 'red'
    ? t('projectActuals.verdict.red', { red: redReasons.length, amber: amberReasons.length })
    : reportedTasks.length === 0 ? t('projectActuals.verdict.noReports')
    : tone === 'amber' ? t('projectActuals.verdict.amber', { amber: amberReasons.length })
    : t('projectActuals.verdict.green');

  const scopeBadge = (rowTone) => t(`projectActuals.scopeBadge.${rowTone}`);
  const gapLabel = (row) => {
    if (row.actual === null) return t('projectActuals.gapText.notReported');
    if (row.gapPp > 0) return t('projectActuals.gapText.ahead', { gap: row.gapPp });
    if (row.gapPp < 0) return t('projectActuals.gapText.behind', { gap: Math.abs(row.gapPp) });
    return t('projectActuals.gapText.same');
  };
  const metricRow = (id, label, sub, metrics) => {
    const rowTone = progressTone(metrics.gapPp, metrics.actual);
    const row = { id, label, sub, planned: metrics.planned, actual: metrics.actual, reported: metrics.reported, total: metrics.total, gapPp: metrics.gapPp, tone: rowTone };
    row.badge = scopeBadge(rowTone);
    row.gapLabel = gapLabel(row);
    return row;
  };
  const overallRow = metricRow('overall', t('projectActuals.bars.overallRow'), t('projectActuals.bars.overallSub', { reported: reportedTasks.length, total: leaves.length }), { planned: plannedProgress, actual: actualProgress, gapPp, reported: reportedTasks.length, total: leaves.length });
  const workstreamRows = model.workstreams.map((ws) => {
    const scoped = taskViews.filter((x) => x.workstream === ws.code);
    if (!scoped.length) return null;
    const metrics = scopeMetrics(scoped, asOf);
    return metricRow(ws.code, ws.label, t('projectActuals.bars.workstreamSub', { reported: metrics.reported, total: metrics.total }), metrics);
  }).filter(Boolean);
  const phaseRows = model.wbs.filter((w) => !isLeaf(w)).map((phase) => {
    const scoped = taskViews.filter((x) => x.parent === phase.id);
    if (!scoped.length) return null;
    const metrics = scopeMetrics(scoped, asOf);
    return metricRow(phase.id, `${phase.id} · ${phase.label}`, t('projectActuals.bars.phaseSub', { from: phase.start, to: phase.end, reported: metrics.reported, total: metrics.total }), metrics);
  }).filter(Boolean);

  const taskStatusLabel = (x) => x.reported ? t(`projectActuals.taskStatus.${x.status}`) : t('projectActuals.taskStatus.notReported');
  const taskTone = (x) => STATUS_TONES[x.reported ? x.status : 'notReported'] || 'gray';
  const msStatusLabel = (status) => t(`projectActuals.milestoneStatus.${status}`);
  const wsLabel = (code) => workstreamMap.get(code)?.label || code;
  const taskName = (x) => t('projectActuals.taskName', { id: x.id, label: x.label });
  const milestoneName = (m) => t('projectActuals.milestoneName', { id: m.id, label: m.label });
  const pad = (n) => String(n).padStart(2, '0');

  const reasonsItems = reasons.map((r, i) => ({ title: `${pad(i + 1)} · ${r.title}`, badge: r.level === 'red' ? t('projectActuals.reasons.red') : t('projectActuals.reasons.amber'), tone: r.level, body: r.detail }));
  const distributionRows = DISTRIBUTION_ORDER.map((st) => {
    const count = statusCounts[st];
    const share = leaves.length ? Math.round((count / leaves.length) * 100) : 0;
    return [{ badge: t(`projectActuals.taskStatus.${st}`), tone: STATUS_TONES[st] || 'gray' }, String(count), `${share}%`, t(`projectActuals.distribution.${st}`)];
  });
  const attentionRows = attentionTasks.map((x) => {
    const flags = [];
    if (x.unreportedPastDue) flags.push(t('projectActuals.taskFlags.unreportedPastDue'));
    if (x.reported && x.overdue) flags.push(t('projectActuals.taskFlags.overdue', { days: x.overdueDays }));
    if (x.slipping) flags.push(t('projectActuals.taskFlags.slipping', { days: x.slipDays }));
    if (x.reported && x.status === 'blocked') flags.push(t('projectActuals.taskFlags.blocked'));
    if (x.reported && x.status === 'at_risk') flags.push(t('projectActuals.taskFlags.atRisk'));
    if (x.behindPlan) flags.push(t('projectActuals.taskFlags.behindPlan', { gap: Math.abs(x.gapPp) }));
    if (x.note) flags.push(x.note);
    return [
      { text: taskName(x) }, x.owner || '—', wsLabel(x.workstream), x.end,
      { badge: taskStatusLabel(x), tone: taskTone(x) },
      x.reported ? `${x.progress}%` : '—', x.forecastEnd || '—', flags.join('；') || '—'
    ];
  });
  const milestoneRows = milestoneViews.map((m) => {
    const flags = [];
    if (m.overdue) flags.push(t('projectActuals.milestoneFlags.overdue', { days: m.overdueDays }));
    if (m.note) flags.push(m.note);
    let deviationCell = '—';
    if (m.deviationDays !== null) {
      const key = m.deviationBasis === 'actual'
        ? m.deviationDays > 0 ? 'actualLate' : m.deviationDays < 0 ? 'actualAhead' : 'onTime'
        : m.deviationDays > 0 ? 'forecastLate' : m.deviationDays < 0 ? 'forecastAhead' : 'onTime';
      const devText = m.deviationDays === 0 ? t('projectActuals.deviation.onTime') : t(`projectActuals.deviation.${key}`, { days: Math.abs(m.deviationDays) });
      deviationCell = { badge: devText, tone: m.deviationDays > 0 ? 'amber' : 'green' };
    }
    return [
      { text: milestoneName(m) }, t(`projectActuals.milestoneKinds.${m.kind}`), m.baseDate,
      m.actualDate ? t('projectActuals.dates.actual', { date: m.actualDate }) : m.forecastDate ? t('projectActuals.dates.forecast', { date: m.forecastDate }) : '—',
      { badge: msStatusLabel(m.status), tone: MILESTONE_TONES[m.status] || 'gray', sub: m.reported ? t('projectActuals.reportedThisPeriod') : t('projectActuals.notUpdatedBaseline') },
      deviationCell, flags.join('；') || '—'
    ];
  });
  const kpiRows = kpiViews.map((k) => [
    k.label, withUnit(k.target, k.unit), withUnit(k.current, k.unit),
    withUnit(k.currentValue, k.unit),
    { badge: k.reported ? t('projectActuals.kpiUpdated') : t('projectActuals.kpiBaseline'), tone: k.reported ? 'blue' : 'gray' },
    k.reported ? (k.updateNote || t('projectActuals.kpiManualNote')) : t('projectActuals.kpiBaselineNote')
  ]);

  const scheduleText = schedule.status === 'behind' ? t('projectActuals.schedule.delay', { days: schedule.delayDays }) : schedule.status === 'ahead' ? t('projectActuals.schedule.ahead', { days: schedule.aheadDays }) : schedule.status === 'onTrack' ? t('projectActuals.schedule.onTrack') : t('projectActuals.schedule.notReported');
  const periodText = s.period ? `${s.period.from} ${t('projectActuals.periodJoin')} ${s.period.to}` : t('projectActuals.notProvided');
  const gapText = gapPp === null ? t('projectActuals.notReported') : `${gapPp > 0 ? '+' : ''}${gapPp} ${t('projectActuals.unitPp')}`;
  const summary = t('projectActuals.summary', { reported: reportedTasks.length, total: leaves.length, actual: actualProgress === null ? t('projectActuals.notReported') : `${actualProgress}%`, asOf, planned: plannedProgress === null ? '—' : `${plannedProgress}%`, gap: gapText, schedule: scheduleText, msDelayed: delayedMilestones.length, msFailed: failedMilestones.length, red: redReasons.length, amber: amberReasons.length });

  const report = {
    schemaVersion: 1, kind: 'project-actuals', id: reportId, language: 'zh-CN',
    title: t('projectActuals.reportTitle'),
    subtitle: t('projectActuals.subtitle', { project: model.name, code: model.code, asOf, snapshot: s.meta.id, period: periodText }),
    verdict, tone,
    summary,
    baseline: { code: model.code, name: model.name, type: model.type, sha256: modelSha256 },
    kpis: [
      { label: t('projectActuals.kpis.planned'), value: plannedProgress === null ? '—' : `${plannedProgress}%`, note: t('projectActuals.kpis.plannedNote') },
      { label: t('projectActuals.kpis.actual'), value: actualProgress === null ? t('projectActuals.kpis.notReportedValue') : `${actualProgress}%`, note: t('projectActuals.kpis.actualNote', { reported: reportedTasks.length, total: leaves.length }) },
      { label: t('projectActuals.kpis.gap'), value: gapPp === null ? '—' : `${gapPp > 0 ? '+' : ''}${gapPp} pp`, note: t('projectActuals.kpis.gapNote') },
      { label: t('projectActuals.kpis.schedule'), value: scheduleText, note: t('projectActuals.kpis.scheduleNote') },
      { label: t('projectActuals.kpis.coverage'), value: `${reportedTasks.length}/${leaves.length}`, note: t('projectActuals.kpis.coverageNote') },
      { label: t('projectActuals.kpis.attention'), value: String(attentionTasks.length), note: t('projectActuals.kpis.attentionNote') }
    ],
    sections: [
      { id: 'overall', kind: 'bars', title: t('projectActuals.sections.overall.title'), description: t('projectActuals.sections.overall.description', { asOf }), rows: [overallRow], notes: [t('projectActuals.coverage.plannedFormula'), t('projectActuals.coverage.actualFormula'), t('projectActuals.coverage.gapFormula'), t('projectActuals.coverage.scheduleFormula')] },
      { id: 'reasons', kind: 'list', title: t('projectActuals.sections.reasons.title'), description: t('projectActuals.sections.reasons.description'), emptyText: t('projectActuals.sections.reasons.empty'), items: reasonsItems },
      { id: 'workstreams', kind: 'bars', title: t('projectActuals.sections.workstreams.title'), description: t('projectActuals.sections.workstreams.description'), emptyText: t('projectActuals.sections.workstreams.empty'), rows: workstreamRows },
      { id: 'phases', kind: 'bars', title: t('projectActuals.sections.phases.title'), description: t('projectActuals.sections.phases.description'), emptyText: t('projectActuals.sections.phases.empty'), rows: phaseRows },
      { id: 'milestones', kind: 'table', title: t('projectActuals.sections.milestones.title'), description: t('projectActuals.sections.milestones.description'), emptyText: t('projectActuals.sections.milestones.empty'), columns: [{ label: t('projectActuals.columns.milestone') }, { label: t('projectActuals.columns.milestoneKind') }, { label: t('projectActuals.columns.baseDate') }, { label: t('projectActuals.columns.dateOrForecast') }, { label: t('projectActuals.columns.milestoneStatus') }, { label: t('projectActuals.columns.deviation') }, { label: t('projectActuals.columns.note') }], rows: milestoneRows },
      { id: 'distribution', kind: 'table', title: t('projectActuals.sections.distribution.title'), description: t('projectActuals.sections.distribution.description'), emptyText: t('projectActuals.sections.distribution.empty'), columns: [{ label: t('projectActuals.columns.status') }, { label: t('projectActuals.columns.count') }, { label: t('projectActuals.columns.share') }, { label: t('projectActuals.columns.scopeNote') }], rows: distributionRows },
      { id: 'attention', kind: 'table', title: t('projectActuals.sections.attention.title'), description: t('projectActuals.sections.attention.description'), emptyText: t('projectActuals.sections.attention.empty'), columns: [{ label: t('projectActuals.columns.task') }, { label: t('projectActuals.columns.owner') }, { label: t('projectActuals.columns.workstream') }, { label: t('projectActuals.columns.plannedEnd') }, { label: t('projectActuals.columns.reportedStatus') }, { label: t('projectActuals.columns.progress') }, { label: t('projectActuals.columns.forecastEnd') }, { label: t('projectActuals.columns.flags') }], rows: attentionRows },
      { id: 'kpis', kind: 'table', title: t('projectActuals.sections.kpis.title'), description: t('projectActuals.sections.kpis.description'), emptyText: t('projectActuals.sections.kpis.empty'), columns: [{ label: t('projectActuals.columns.kpi') }, { label: t('projectActuals.columns.target') }, { label: t('projectActuals.columns.baselineValue') }, { label: t('projectActuals.columns.currentValue') }, { label: t('projectActuals.columns.dataStatus') }, { label: t('projectActuals.columns.kpiNote') }], rows: kpiRows },
      { id: 'methodology', kind: 'paragraph', title: t('projectActuals.sections.methodology.title'), description: t('projectActuals.sections.methodology.description'), paragraphs: [
        t('projectActuals.coverage.snapshot', { id: s.meta.id, source: s.meta.source || t('projectActuals.notProvided'), capturedAt: s.meta.capturedAt || t('projectActuals.notProvided'), asOf, period: periodText }),
        t('projectActuals.coverage.coverageNote', { reported: reportedTasks.length, total: leaves.length, kpiReported: kpiViews.filter((k) => k.reported).length, kpiTotal: kpiViews.length }),
        t('projectActuals.coverage.milestoneFormula'),
        t('projectActuals.coverage.boundary')
      ] }
    ],
    notices: [t('projectActuals.notices.unreported'), t('projectActuals.notices.milestone'), t('projectActuals.notices.schedule'), t('projectActuals.notices.readOnly')],
    resultSummary: {
      tone, asOf, period: s.period, projectCode: model.code, actualsId: reportId,
      leafTasks: leaves.length, reportedTasks: reportedTasks.length, unreportedTasks: leaves.length - reportedTasks.length,
      plannedProgress, actualProgress, gapPp,
      scheduleStatus: schedule.status, delayDays: schedule.delayDays, aheadDays: schedule.aheadDays, equivalentPlanDate: schedule.equivalentPlanDate,
      overallTone,
      statusCounts,
      attentionTasks: attentionTasks.length, overdueTasks: overdueTasks.length, unreportedPastDue: unreportedPastDue.length,
      delayedForecastTasks: slippingTasks.length, blockedTasks: blockedTasks.length, atRiskTasks: atRiskTasks.length, behindPlanTasks: behindPlanTasks.length,
      milestones: milestoneCounts,
      kpis: { total: kpiViews.length, reported: kpiViews.filter((k) => k.reported).length, baselineOnly: kpiViews.filter((k) => !k.reported).length },
      reasonCodes: reasons.map((r) => r.code), redReasons: redReasons.length, amberReasons: amberReasons.length,
      snapshotSynthetic: s.meta.synthetic, snapshotSha256: sha256, baselineSha256: modelSha256
    },
    snapshot: s.meta
  };
  return report;
}
