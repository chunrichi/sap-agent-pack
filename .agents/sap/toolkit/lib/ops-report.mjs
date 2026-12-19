import { CliError } from './report-cli.mjs';
import { diffDays, isIsoDate } from './fsutil.mjs';

function fail(message) { throw new CliError('INVALID_SNAPSHOT', message); }
const DATASETS = ['dumps', 'jobFailures', 'updateErrors', 'idocErrors'];
export const OPS_DATASETS = DATASETS;

function validatePeriod(period) {
  if (!period || typeof period !== 'object') fail('meta.period 必须提供 from/to');
  if (!isIsoDate(period.from) || !isIsoDate(period.to)) fail('meta.period.from/to 必须是 YYYY-MM-DD');
  if (period.from > period.to) fail('meta.period.from 不能晚于 to');
  const days = diffDays(period.from, period.to) + 1;
  if (days < 1 || days > 31) fail('统计周期必须在 1–31 天内');
  const hasPrev = period.previousFrom !== undefined || period.previousTo !== undefined;
  let prev = null;
  if (hasPrev) {
    if (!isIsoDate(period.previousFrom) || !isIsoDate(period.previousTo)) fail('previousFrom/previousTo 必须同时提供且为 YYYY-MM-DD');
    if (period.previousFrom > period.previousTo) fail('previousFrom 不能晚于 previousTo');
    if (diffDays(period.previousFrom, period.previousTo) + 1 !== days) fail('上一周期必须与当前周期天数相同');
    if (period.previousTo >= period.from) fail('上一周期应早于当前周期');
    prev = { from: period.previousFrom, to: period.previousTo };
  }
  return { from: period.from, to: period.to, days, previous: prev };
}

function requireFields(item, fields, where) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) fail(`${where} 必须是对象`);
  for (const field of fields) if (typeof item[field] !== 'string' || !item[field].trim()) fail(`${where}.${field} 必须是非空字符串`);
  if (item.count !== undefined && (!Number.isInteger(item.count) || item.count < 1 || item.count > 100000)) fail(`${where}.count 必须是 1–100000 的整数`);
}
const ITEM_FIELDS = {
  dumps: ['runtimeError', 'program'],
  jobFailures: ['name'],
  updateErrors: ['message'],
  idocErrors: ['messageType', 'status'],
};

function validatePeriodData(name, data, period, label) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) fail(`datasets.${name}.${label} 必须是对象`);
  if (data.status !== 'read' && data.status !== 'unavailable') fail(`datasets.${name}.${label}.status 必须是 read 或 unavailable`);
  if (data.status === 'unavailable') {
    if (data.items && data.items.length) fail(`datasets.${name}.${label} 标记 unavailable 时不得携带 items`);
    return { status: 'unavailable', reason: data.reason ? String(data.reason) : null, items: [] };
  }
  const items = Array.isArray(data.items) ? data.items : [];
  if (data.reason !== undefined) fail(`datasets.${name}.${label} 标记 read 时不应提供 unavailable reason`);
  items.forEach((item, idx) => {
    const where = `datasets.${name}.${label}.items[${idx}]`;
    requireFields(item, ITEM_FIELDS[name], where);
    if (!isIsoDate(item.date)) fail(`${where}.date 必须是 YYYY-MM-DD`);
    if (item.date < period.from || item.date > period.to) fail(`${where}.date(${item.date}) 不在对应统计期间 ${period.from}..${period.to} 内`);
  });
  return { status: 'read', reason: null, items: items.map((it) => ({ ...it, count: it.count ?? 1 })) };
}

function totalOf(section) { return section.status === 'read' ? section.items.reduce((n, x) => n + x.count, 0) : null; }

function groupOf(name, items) {
  const keyOf = name === 'dumps' ? (x) => `${x.runtimeError} · ${x.program}` : name === 'jobFailures' ? (x) => x.name : name === 'updateErrors' ? (x) => x.message : (x) => `${x.messageType} · ${x.status}`;
  const map = new Map();
  for (const item of items) { const key = keyOf(item); map.set(key, (map.get(key) || 0) + item.count); }
  return map;
}

export function analyzeOpsSnapshot(snapshot) {
  const period = validatePeriod(snapshot.meta?.period);
  if (!snapshot.datasets || typeof snapshot.datasets !== 'object' || Array.isArray(snapshot.datasets)) fail('datasets 必须是对象');
  const out = {};
  for (const name of DATASETS) {
    const ds = snapshot.datasets[name];
    if (!ds || typeof ds !== 'object' || Array.isArray(ds)) fail(`datasets.${name} 缺失`);
    const current = validatePeriodData(name, ds.current, period, 'current');
    if (ds.previous && !period.previous) fail(`datasets.${name}.previous 已提供，但 meta.period 缺少上一周期 previousFrom/previousTo`);
    const previous = ds.previous ? validatePeriodData(name, ds.previous, period.previous, 'previous') : { status: 'notProvided', reason: null, items: [] };
    const currentTotal = totalOf(current); const previousTotal = totalOf(previous);
    const currentGroups = groupOf(name, current.items); const previousGroups = previous.status === 'read' ? groupOf(name, previous.items) : null;
    const rows = [];
    if (current.status === 'read') {
      const keys = new Set(currentGroups.keys());
      for (const key of keys) {
        const count = currentGroups.get(key); const prev = previousGroups ? (previousGroups.get(key) || 0) : null;
        rows.push({ key, count, previous: prev, delta: prev === null ? null : count - prev, isNew: prev === 0 });
      }
      rows.sort((a, b) => b.count - a.count || String(a.key).localeCompare(String(b.key)));
    }
    out[name] = { current, previous, currentTotal, previousTotal, rows, delta: currentTotal !== null && previousTotal !== null ? currentTotal - previousTotal : null };
  }
  const transportChanges = Array.isArray(snapshot.transportChanges) ? snapshot.transportChanges : [];
  transportChanges.forEach((tc, idx) => { const where = `transportChanges[${idx}]`; if (!tc || typeof tc !== 'object') fail(`${where} 必须是对象`); if (typeof tc.request !== 'string' || !tc.request.trim()) fail(`${where}.request 必须是非空字符串`); if (!Array.isArray(tc.changedPrograms) || tc.changedPrograms.some((p) => typeof p !== 'string' || !p.trim())) fail(`${where}.changedPrograms 必须是程序名数组`); });
  const dumpPrograms = new Map();
  for (const item of out.dumps.current.items) dumpPrograms.set(item.program, (dumpPrograms.get(item.program) || 0) + item.count);
  for (const tc of transportChanges) {
    tc._matched = [...new Set(tc.changedPrograms)].map((p) => ({ program: p, dumps: dumpPrograms.get(p) || 0 }));
    tc._matchedDumps = tc._matched.reduce((n, m) => n + m.dumps, 0);
  }
  return { period, datasets: out, transportChanges };
}

function deltaText(t, delta) { return delta === null ? t('opsReport.changeUnavailable') : delta === 0 ? '0' : delta > 0 ? `+${delta}` : String(delta); }
function changeTone(delta) { return delta === null ? 'gray' : delta > 0 ? 'amber' : delta < 0 ? 'green' : 'gray'; }

export function buildOpsReport(snapshot, { t }) {
  const a = analyzeOpsSnapshot(snapshot);
  const { period, datasets: d, transportChanges } = a;
  const unavailable = DATASETS.filter((n) => d[n].current.status === 'unavailable');
  const allZero = DATASETS.every((n) => d[n].currentTotal === 0);
  const tone = unavailable.length ? 'amber' : allZero ? 'green' : 'amber';
  const totals = DATASETS.reduce((acc, n) => { acc[n] = d[n].currentTotal; return acc; }, {});
  const verdict = unavailable.length ? t('opsReport.verdict.partial', { read: DATASETS.length - unavailable.length, unread: unavailable.length, datasets: DATASETS.length }) : allZero ? t('opsReport.verdict.clear', { from: period.from, to: period.to }) : t('opsReport.verdict.attention', { dumps: totals.dumps, jobs: totals.jobFailures, updates: totals.updateErrors, idocs: totals.idocErrors });
  const prevNote = (name) => { const ds = d[name]; if (ds.previous.status === 'read') return t('opsReport.kpis.previousRead', { value: ds.previousTotal }); return ds.previous.status === 'unavailable' ? t('opsReport.kpis.previousUnavailable') : t('opsReport.kpis.previousNotProvided'); };
  const statusText = (s, reason) => s === 'read' ? t('reports.labels.read') : s === 'unavailable' ? t('reports.labels.unavailable') : t('opsReport.notProvided');
  const kpis = [
    { label: t('opsReport.kpis.dumps'), value: d.dumps.current.status === 'read' ? String(d.dumps.currentTotal) : '—', note: prevNote('dumps') },
    { label: t('opsReport.kpis.affectedPrograms'), value: String(new Set(d.dumps.current.items.map((x) => x.program)).size), note: t('opsReport.kpis.groupedBy', { count: d.dumps.rows.length }) },
    { label: t('opsReport.kpis.failedJobs'), value: d.jobFailures.current.status === 'read' ? String(d.jobFailures.currentTotal) : '—', note: prevNote('jobFailures') },
    { label: t('opsReport.kpis.updateErrors'), value: d.updateErrors.current.status === 'read' ? String(d.updateErrors.currentTotal) : '—', note: prevNote('updateErrors') },
    { label: t('opsReport.kpis.idocErrors'), value: d.idocErrors.current.status === 'read' ? String(d.idocErrors.currentTotal) : '—', note: prevNote('idocErrors') },
  ];
  const statusRows = DATASETS.map((name) => {
    const ds = d[name];
    return [{ text: t(`opsReport.datasets.${name}`), mono: false }, { badge: statusText(ds.current.status), tone: ds.current.status === 'read' ? 'green' : 'amber', sub: ds.current.status === 'unavailable' && ds.current.reason ? String(ds.current.reason) : undefined }, ds.currentTotal === null ? '—' : String(ds.currentTotal), { badge: ds.previous.status === 'read' ? t('reports.labels.read') : ds.previous.status === 'unavailable' ? t('reports.labels.unavailable') : t('opsReport.notProvided'), tone: ds.previous.status === 'read' ? 'green' : 'gray' }, ds.previousTotal === null ? '—' : String(ds.previousTotal), { badge: deltaText(t, ds.delta), tone: changeTone(ds.delta) }];
  });
  const groupRows = (rows) => rows.map((r) => [{ text: r.key, mono: true }, String(r.count), r.previous === null ? '—' : String(r.previous), { badge: deltaText(t, r.delta), tone: changeTone(r.delta) }, r.isNew ? { badge: t('opsReport.newGroup'), tone: 'amber' } : { badge: '—', tone: 'gray' }]);
  const groupSection = (name, id) => {
    const ds = d[name]; const unavailableNow = ds.current.status === 'unavailable';
    const empty = unavailableNow ? t('opsReport.unavailableBody', { reason: ds.current.reason || t('opsReport.noReason') }) : t('opsReport.emptyRead');
    return { id, kind: 'table', title: t(`opsReport.sections.${name}.title`), description: t(`opsReport.sections.${name}.description`), emptyText: empty,
      columns: [{ label: t(`opsReport.columns.${name}`) }, { label: t('opsReport.columns.current') }, { label: t('opsReport.columns.previous') }, { label: t('opsReport.columns.change') }, { label: t('opsReport.columns.flag') }], rows: groupRows(ds.rows) };
  };
  const transportRows = transportChanges.map((tc) => [{ text: tc.request, mono: true }, tc.description || '—', tc.changedAt || '—', { text: tc.changedPrograms.join(', '), mono: true }, String(tc._matchedDumps), tc._matchedDumps > 0 ? { badge: t('opsReport.transportMatched'), tone: 'amber' } : { badge: t('opsReport.transportNoMatch'), tone: 'gray' }]);
  return {
    kind: 'ops-report', id: `OPS-${snapshot.meta.id}`, title: t('opsReport.reportTitle'), subtitle: t('opsReport.subtitle', { from: period.from, to: period.to }), verdict, tone,
    summary: t('opsReport.summary', { from: period.from, to: period.to, days: period.days, read: DATASETS.length - unavailable.length, total: DATASETS.length, prev: period.previous ? `${period.previous.from}..${period.previous.to}` : t('opsReport.noPreviousPeriod') }),
    kpis,
    sections: [
      { id: 'status', kind: 'table', title: t('opsReport.sections.status.title'), description: t('opsReport.sections.status.description'), emptyText: t('opsReport.emptyRead'), columns: [{ label: t('opsReport.columns.dataset') }, { label: t('opsReport.columns.currentStatus') }, { label: t('opsReport.columns.current') }, { label: t('opsReport.columns.previousStatus') }, { label: t('opsReport.columns.previous') }, { label: t('opsReport.columns.change') }], rows: statusRows },
      groupSection('dumps', 'dumps'), groupSection('jobFailures', 'jobFailures'), groupSection('updateErrors', 'updateErrors'), groupSection('idocErrors', 'idocErrors'),
      { id: 'transport', kind: 'table', title: t('opsReport.sections.transport.title'), description: t('opsReport.sections.transport.description'), emptyText: t('opsReport.sections.transport.empty'), columns: [{ label: t('opsReport.columns.request') }, { label: t('opsReport.columns.description') }, { label: t('opsReport.columns.changedAt') }, { label: t('opsReport.columns.changedPrograms') }, { label: t('opsReport.columns.matchedDumps') }, { label: t('opsReport.columns.match') }], rows: transportRows },
    ],
    notices: [t('opsReport.notices.scope'), t('opsReport.notices.unavailable'), t('opsReport.notices.correlation'), t('opsReport.notices.grouping')],
    resultSummary: { tone, period, totals, unavailable, datasetsRead: DATASETS.length - unavailable.length, groupedCounts: Object.fromEntries(DATASETS.map((n) => [n, d[n].rows.length])), transportChanges: transportChanges.length, matchedTransportChanges: transportChanges.filter((x) => x._matchedDumps > 0).length },
  };
}
