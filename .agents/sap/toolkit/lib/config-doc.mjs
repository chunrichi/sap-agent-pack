// config-doc.mjs — 配置快照的确定性校验、缺口分析与中文配置文档构建（只读）。
import { CliError, normalizeSnapshotMeta } from './report-cli.mjs';
import { isIsoDate } from './fsutil.mjs';

export const CONFIG_SNAPSHOT_VERSION = 1;
export const ACTIVITY_STATUSES = ['read', 'unavailable', 'notProvided'];
export const BASELINE_STATUSES = ['provided', 'notProvided', 'unavailable'];
export const GAP_CODES = [
  'ACTIVITIES_NOT_PROVIDED',
  'ACTIVITY_UNAVAILABLE',
  'ACTIVITY_NOT_PROVIDED',
  'READ_ACTIVITY_WITHOUT_DATA',
  'TABLE_WITHOUT_ROWS',
  'CHANGES_NOT_PROVIDED',
  'BASELINE_NOT_PROVIDED',
  'BASELINE_NOT_READ',
];
export const SAFE_REPORT_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$/;
export const ENTITY_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
export const LIMITS = { activities: 200, items: 2000, tables: 500, rows: 20000, changes: 2000, baselineRows: 2000, verificationSteps: 30, tableColumns: 80 };

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
function fail(message) { throw new CliError('INVALID_SNAPSHOT', message); }
function metaFail(message) { throw new CliError('INVALID_SNAPSHOT_META', message); }
function tooLarge(message) { throw new CliError('SNAPSHOT_TOO_LARGE', message); }
function hasControl(text) {
  for (let i = 0; i < text.length; i++) { if (text.charCodeAt(i) < 32) return true; }
  return false;
}
function reqText(value, where, max) {
  if (typeof value !== 'string' || !value.trim()) fail(where + ' 必须是非空字符串');
  const text = value.trim();
  if (text.length > max) fail(where + ' 不能超过 ' + max + ' 个字符');
  return text;
}
function optText(value, where, max) {
  if (value === undefined || value === null) return null;
  return reqText(value, where, max);
}
function scalar(value, where, allowEmptyString) {
  if (typeof value === 'string') {
    if (!allowEmptyString && !value.trim()) fail(where + ' 不能为空字符串');
    return value;
  }
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'boolean') return value;
  fail(where + ' 必须是字符串、数字或布尔值');
}
function optScalar(value, where, allowEmptyString) {
  if (value === undefined || value === null) return null;
  return scalar(value, where, allowEmptyString);
}

function normalizeMeta(rawMeta, sha256) {
  if (!isRecord(rawMeta)) metaFail('快照缺少 meta 对象');
  if (rawMeta.synthetic !== true && rawMeta.synthetic !== false) metaFail('meta.synthetic 必须显式填写 true 或 false');
  if (typeof rawMeta.id !== 'string') metaFail('meta.id 必须是字符串');
  for (const key of ['capturedAt', 'source']) {
    if (rawMeta[key] !== undefined && rawMeta[key] !== null) {
      if (typeof rawMeta[key] !== 'string' || !rawMeta[key].trim()) metaFail('meta.' + key + ' 必须是非空字符串或省略');
    }
  }
  if (rawMeta.system !== undefined && rawMeta.system !== null) {
    if (typeof rawMeta.system === 'string') { if (!rawMeta.system.trim()) metaFail('meta.system 必须是非空字符串或对象'); }
    else if (!isRecord(rawMeta.system)) metaFail('meta.system 必须是字符串或对象');
  }
  if (rawMeta.asOf !== undefined && rawMeta.asOf !== null && !isIsoDate(rawMeta.asOf)) metaFail('meta.asOf 必须是有效 YYYY-MM-DD 日期');
  const base = normalizeSnapshotMeta(rawMeta, sha256);
  return {
    ...base,
    capturedAt: rawMeta.capturedAt ? rawMeta.capturedAt.trim() : null,
    source: rawMeta.source ? rawMeta.source.trim() : null,
    system: rawMeta.system === undefined ? null : rawMeta.system,
    asOf: rawMeta.asOf === undefined ? null : rawMeta.asOf,
  };
}

function normalizeRow(raw, where) {
  if (!isRecord(raw)) fail(where + ' 必须是对象');
  let key = null;
  if (raw.key !== undefined && raw.key !== null) {
    if (typeof raw.key === 'string') {
      if (!raw.key.trim()) fail(where + '.key 不能为空字符串');
      key = raw.key.trim();
    } else if (typeof raw.key === 'number' && Number.isFinite(raw.key)) {
      key = String(raw.key);
    } else {
      fail(where + '.key 必须是字符串或数字，或省略');
    }
  }
  const hasFields = raw.fields !== undefined && raw.fields !== null;
  const hasValues = raw.values !== undefined && raw.values !== null;
  if (!hasFields && !hasValues) fail(where + ' 是空表行：必须提供 fields 或 values 之一');
  if (hasFields && hasValues) fail(where + ': fields 与 values 只能提供一种（二选一）');
  const source = hasFields ? raw.fields : raw.values;
  const label = hasFields ? 'fields' : 'values';
  if (!isRecord(source)) fail(where + '.' + label + ' 必须是字段值对象');
  const names = Object.keys(source);
  if (names.length === 0) fail(where + '.' + label + ' 不能为空对象');
  if (names.length > LIMITS.tableColumns) tooLarge(where + '.' + label + ' 字段数超过 ' + LIMITS.tableColumns + ' 列上限');
  const fields = Object.create(null);
  for (const fieldName of names) {
    if (!fieldName.trim()) fail(where + '.' + label + ' 的字段名不能为空');
    if (fieldName.length > 128) fail(where + '.' + label + ' 的字段名不能超过 128 个字符');
    if (hasControl(fieldName)) fail(where + '.' + label + ' 的字段名不能包含控制字符或换行');
    fields[fieldName] = scalar(source[fieldName], where + '.' + label + '.' + fieldName, true);
  }
  return { key, fields };
}

function normalizeActivity(raw, index, seenIds, counters) {
  const where = 'activities[' + index + ']';
  if (!isRecord(raw)) fail(where + ' 必须是对象');
  const id = reqText(raw.id, where + '.id', 64);
  if (!ENTITY_ID.test(id)) fail(where + '.id 需为 1–64 位字母、数字、点、下划线或连字符，且以字母或数字开头');
  if (seenIds.has(id)) fail('activities 出现重复 id: ' + id);
  seenIds.add(id);
  const name = reqText(raw.name, where + '.name', 200);
  const status = raw.status;
  if (!ACTIVITY_STATUSES.includes(status)) fail(where + '.status 必须是 read、unavailable 或 notProvided 之一');
  const path = optText(raw.path, where + '.path', 500);
  const imgActivity = optText(raw.imgActivity, where + '.imgActivity', 200);
  const description = optText(raw.description, where + '.description', 2000);
  const note = optText(raw.note, where + '.note', 1000);

  const rawItems = raw.items === undefined || raw.items === null ? [] : raw.items;
  if (!Array.isArray(rawItems)) fail(where + '.items 必须是数组或省略');
  if (status !== 'read' && rawItems.length > 0) fail(where + '（' + id + '）: 状态为 ' + status + ' 的活动不得携带 items 数据；未读取/未提供的活动不能填充配置内容');
  const items = rawItems.map((item, itemIndex) => {
    const w = where + '.items[' + itemIndex + ']';
    if (!isRecord(item)) fail(w + ' 必须是对象');
    const itemName = reqText(item.name, w + '.name', 200);
    const value = optScalar(item.value, w + '.value', false);
    const itemDescription = optText(item.description, w + '.description', 1000);
    const itemNote = optText(item.note, w + '.note', 1000);
    if (value === null && itemDescription === null && itemNote === null) fail(w + ' 是空配置项：至少需要 value、description 或 note 之一');
    return { name: itemName, value, description: itemDescription, note: itemNote };
  });
  counters.items += items.length;
  if (counters.items > LIMITS.items) tooLarge('配置项总数超过 ' + LIMITS.items + ' 条上限');

  const rawTables = raw.tables === undefined || raw.tables === null ? [] : raw.tables;
  if (!Array.isArray(rawTables)) fail(where + '.tables 必须是数组或省略');
  if (status !== 'read' && rawTables.length > 0) fail(where + '（' + id + '）: 状态为 ' + status + ' 的活动不得携带 tables 数据；未读取/未提供的活动不能填充配置内容');
  const seenTables = new Set();
  const tables = rawTables.map((tableRaw, tableIndex) => {
    const w = where + '.tables[' + tableIndex + ']';
    if (!isRecord(tableRaw)) fail(w + ' 必须是对象');
    const tableName = reqText(tableRaw.table, w + '.table', 128);
    const tableKey = tableName.toLowerCase();
    if (seenTables.has(tableKey)) fail(w + ': 同一活动内表名重复: ' + tableName);
    seenTables.add(tableKey);
    const view = optText(tableRaw.view, w + '.view', 128);
    const tableDescription = optText(tableRaw.description, w + '.description', 500);
    let rowsProvided = false;
    let rows = [];
    if (tableRaw.rows !== undefined && tableRaw.rows !== null) {
      if (!Array.isArray(tableRaw.rows)) fail(w + '.rows 必须是数组或省略');
      rowsProvided = true;
      rows = tableRaw.rows.map((row, rowIndex) => normalizeRow(row, w + '.rows[' + rowIndex + ']'));
      const fieldUnion = new Set();
      for (const row of rows) for (const fieldName of Object.keys(row.fields)) fieldUnion.add(fieldName);
      if (fieldUnion.size > LIMITS.tableColumns) tooLarge(w + ' 的行字段并集超过 ' + LIMITS.tableColumns + ' 列上限');
    }
    counters.tables += 1;
    if (counters.tables > LIMITS.tables) tooLarge('配置表总数超过 ' + LIMITS.tables + ' 张上限');
    counters.rows += rows.length;
    if (counters.rows > LIMITS.rows) tooLarge('表行总数超过 ' + LIMITS.rows + ' 行上限');
    return { table: tableName, view, description: tableDescription, rowsProvided, rows };
  });
  return { id, name, path, imgActivity, description, status, note, items, tables };
}

function normalizeChange(raw, index, prefix) {
  const where = prefix + '[' + index + ']';
  if (!isRecord(raw)) fail(where + ' 必须是对象');
  const transport = optText(raw.transport, where + '.transport', 128);
  const owner = optText(raw.owner, where + '.owner', 100);
  const object = optText(raw.object, where + '.object', 200);
  let date = null;
  if (raw.date !== undefined && raw.date !== null) {
    if (!isIsoDate(raw.date)) fail(where + '.date 必须是有效 YYYY-MM-DD 日期');
    date = raw.date;
  }
  const oldValue = optScalar(raw.oldValue, where + '.oldValue', true);
  const newValue = optScalar(raw.newValue, where + '.newValue', true);
  const note = optText(raw.note, where + '.note', 1000);
  if (transport === null && owner === null && object === null && date === null && oldValue === null && newValue === null && note === null) {
    fail(where + ' 是空变更记录：至少提供一个非空字段');
  }
  return { transport, owner, date, object, oldValue, newValue, note };
}

function normalizeBaseline(raw) {
  if (raw === undefined || raw === null) return null;
  if (!isRecord(raw)) fail('baseline 必须是对象或省略');
  const status = raw.status;
  if (!BASELINE_STATUSES.includes(status)) fail('baseline.status 必须是 provided、notProvided 或 unavailable 之一');
  const source = optText(raw.source, 'baseline.source', 200);
  const description = optText(raw.description, 'baseline.description', 1000);
  const rawRows = raw.rows === undefined || raw.rows === null ? [] : raw.rows;
  if (!Array.isArray(rawRows)) fail('baseline.rows 必须是数组或省略');
  if (status !== 'provided' && rawRows.length > 0) fail('baseline.status 为 ' + status + ' 时不得提供 rows 数据；未提供/不可用的基线不能填充标准值或客户值');
  if (status === 'provided' && rawRows.length === 0) fail('baseline.status=provided 时必须提供非空的 rows');
  if (rawRows.length > LIMITS.baselineRows) tooLarge('baseline.rows 超过 ' + LIMITS.baselineRows + ' 行上限');
  const rows = rawRows.map((row, index) => {
    const where = 'baseline.rows[' + index + ']';
    if (!isRecord(row)) fail(where + ' 必须是对象');
    const object = reqText(row.object, where + '.object', 200);
    const standardValue = optScalar(row.standardValue, where + '.standardValue', true);
    const customerValue = optScalar(row.customerValue, where + '.customerValue', true);
    const note = optText(row.note, where + '.note', 1000);
    if (standardValue === null && customerValue === null) fail(where + ' 至少需要 standardValue 或 customerValue 之一（否则无法形成基线对比）');
    return { object, standardValue, customerValue, note };
  });
  return { status, source, description, rows };
}

function normalizeVerificationSteps(raw) {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) fail('verificationSteps 必须是字符串数组或省略');
  if (raw.length > LIMITS.verificationSteps) tooLarge('verificationSteps 超过 ' + LIMITS.verificationSteps + ' 条上限');
  return raw.map((value, index) => reqText(value, 'verificationSteps[' + index + ']', 1000));
}

export function analyzeConfigDoc(snapshot, { t, sha256 = '' } = {}) {
  if (typeof t !== 'function') throw new Error('config-doc 需要注入语言翻译函数 t');
  if (!isRecord(snapshot)) fail('快照顶层必须是 JSON 对象');
  if (snapshot.schemaVersion !== CONFIG_SNAPSHOT_VERSION) throw new CliError('UNSUPPORTED_SNAPSHOT_VERSION', '仅支持 schemaVersion: 1 的配置文档快照');
  const tr = (key, vars) => t(key, vars);
  const meta = normalizeMeta(snapshot.meta, sha256);
  const project = reqText(snapshot.project, 'project', 200);
  const moduleName = reqText(snapshot.module, 'module', 64);
  const scope = reqText(snapshot.scope, 'scope', 2000);

  const hasActivities = snapshot.activities !== undefined;
  const hasAreas = snapshot.areas !== undefined;
  if (hasActivities && hasAreas) fail('activities 与 areas 只能提供一种写法（同一字段的别名）');
  const activitiesKey = hasActivities ? 'activities' : hasAreas ? 'areas' : null;
  const activities = [];
  if (activitiesKey) {
    const rawActivities = snapshot[activitiesKey];
    if (!Array.isArray(rawActivities)) fail(activitiesKey + ' 必须是数组');
    if (rawActivities.length > LIMITS.activities) tooLarge(activitiesKey + ' 超过 ' + LIMITS.activities + ' 个活动上限');
    const seenIds = new Set();
    const counters = { items: 0, tables: 0, rows: 0 };
    rawActivities.forEach((raw, index) => { activities.push(normalizeActivity(raw, index, seenIds, counters)); });
  }

  const hasChanges = snapshot.changes !== undefined;
  const hasCustomizing = snapshot.customizing !== undefined;
  if (hasChanges && hasCustomizing) fail('changes 与 customizing 只能提供一种写法（同一字段的别名）');
  const changesKey = hasChanges ? 'changes' : hasCustomizing ? 'customizing' : null;
  const changesProvided = changesKey !== null;
  let changes = [];
  if (changesKey) {
    const rawChanges = snapshot[changesKey];
    if (!Array.isArray(rawChanges)) fail(changesKey + ' 必须是数组');
    if (rawChanges.length > LIMITS.changes) tooLarge(changesKey + ' 超过 ' + LIMITS.changes + ' 条上限');
    changes = rawChanges.map((raw, index) => normalizeChange(raw, index, changesKey));
  }

  const baseline = normalizeBaseline(snapshot.baseline);
  const customSteps = normalizeVerificationSteps(snapshot.verificationSteps);
  const baselineStatus = baseline ? baseline.status : 'notProvided';
  const baselineStatusLabel = tr('configDoc.baselineStatus.' + baselineStatus);

  const gaps = [];
  const addGap = (code, detail = {}) => {
    const gap = { id: 'GAP-' + String(gaps.length + 1).padStart(2, '0'), code, title: tr('configDoc.gaps.' + code + '.title'), message: tr('configDoc.gaps.' + code + '.message', detail.vars || {}) };
    if (detail.activityId) { gap.activityId = detail.activityId; gap.activityName = detail.activityName; }
    if (detail.table) gap.table = detail.table;
    if (detail.status) gap.status = detail.status;
    gaps.push(gap);
  };
  if (activities.length === 0) addGap('ACTIVITIES_NOT_PROVIDED');
  for (const activity of activities) {
    if (activity.status === 'unavailable' || activity.status === 'notProvided') {
      const code = activity.status === 'unavailable' ? 'ACTIVITY_UNAVAILABLE' : 'ACTIVITY_NOT_PROVIDED';
      addGap(code, { activityId: activity.id, activityName: activity.name, vars: { id: activity.id, name: activity.name, note: activity.note || t('configDoc.gapNoteMissing') } });
      continue;
    }
    if (activity.items.length === 0 && activity.tables.length === 0) addGap('READ_ACTIVITY_WITHOUT_DATA', { activityId: activity.id, activityName: activity.name, vars: { id: activity.id, name: activity.name } });
    for (const table of activity.tables) {
      if (!table.rowsProvided) addGap('TABLE_WITHOUT_ROWS', { activityId: activity.id, activityName: activity.name, table: table.table, vars: { id: activity.id, name: activity.name, table: table.table } });
    }
  }
  if (!changesProvided) addGap('CHANGES_NOT_PROVIDED');
  if (!baseline) addGap('BASELINE_NOT_PROVIDED');
  else if (baseline.status !== 'provided') addGap('BASELINE_NOT_READ', { status: baseline.status, vars: { status: baselineStatusLabel, note: baseline.description || baseline.source || t('configDoc.gapNoteMissing') } });

  const byStatus = { read: 0, unavailable: 0, notProvided: 0 };
  for (const activity of activities) byStatus[activity.status] += 1;
  const readActivities = activities.filter((activity) => activity.status === 'read');
  const tableDefs = [];
  for (const activity of readActivities) for (const table of activity.tables) tableDefs.push({ activity, table });
  const tablesWithRows = tableDefs.filter((entry) => entry.table.rowsProvided).length;
  const tablesWithoutRows = tableDefs.length - tablesWithRows;
  const tablesWithZeroRows = tableDefs.filter((entry) => entry.table.rowsProvided && entry.table.rows.length === 0).length;
  const itemsTotal = readActivities.reduce((total, activity) => total + activity.items.length, 0);
  const rowsTotal = tableDefs.reduce((total, entry) => total + entry.table.rows.length, 0);
  const changesWithTransport = changes.filter((change) => change.transport !== null).length;
  const baselineRows = baseline ? baseline.rows.length : 0;
  const readCount = byStatus.read;
  const gapByCode = {};
  for (const code of GAP_CODES) gapByCode[code] = gaps.filter((gap) => gap.code === code).length;
  const gapCodes = GAP_CODES.filter((code) => gapByCode[code] > 0);
  const tone = readCount === 0 ? 'red' : gaps.length > 0 ? 'amber' : 'green';
  const reasonCodes = tone === 'red' ? ['NO_READABLE_CONFIG', ...gapCodes] : tone === 'amber' ? gapCodes : [];
  const verdict = tone === 'red'
    ? t('configDoc.verdict.red', { activities: activities.length, unavailable: byStatus.unavailable, notProvided: byStatus.notProvided, gaps: gaps.length })
    : tone === 'amber'
      ? t('configDoc.verdict.amber', { read: readCount, activities: activities.length, gaps: gaps.length })
      : t('configDoc.verdict.green', { read: readCount });
  const resultSummary = {
    project, module: moduleName, scope,
    counts: {
      activities: { total: activities.length, read: byStatus.read, unavailable: byStatus.unavailable, notProvided: byStatus.notProvided },
      items: { total: itemsTotal },
      tables: { total: tableDefs.length, withRows: tablesWithRows, withoutRows: tablesWithoutRows, zeroRows: tablesWithZeroRows },
      rows: { total: rowsTotal },
      changes: { provided: changesProvided, total: changes.length, withTransport: changesWithTransport },
      baseline: { provided: baseline !== null, status: baselineStatus, rows: baselineRows },
      gaps: { total: gaps.length, byCode: gapByCode },
    },
    gapCodes,
    reasonCodes,
    snapshotSynthetic: meta.synthetic,
    snapshotSha256: sha256,
  };
  return { meta, project, module: moduleName, scope, activities, changes, changesProvided, baseline, baselineStatus, baselineStatusLabel, customSteps, gaps, gapCodes, tone, verdict, resultSummary };
}

function displayScalar(value, missingText, emptyText) {
  if (value === null || value === undefined) return missingText;
  if (typeof value === 'string') return value === '' ? emptyText : value;
  return String(value);
}

export function buildConfigDocReport(analysis, { t, generatedAt, language = 'zh-CN', reportId } = {}) {
  if (typeof t !== 'function') throw new Error('config-doc 需要注入语言翻译函数 t');
  if (!analysis || typeof analysis !== 'object') throw new Error('config-doc 需要分析结果');
  const a = analysis;
  const rs = a.resultSummary;
  const tr = (key, vars) => t(key, vars);
  const id = reportId || a.meta.id;
  if (!SAFE_REPORT_ID.test(id)) throw new CliError('INVALID_ID', '报告 id 需为 2–64 位字母、数字、点、下划线或连字符，并以字母或数字开头');
  const empty = t('configDoc.emptyValue');
  const missing = t('configDoc.valueMissing');
  const emptyString = t('configDoc.emptyStringValue');
  const listSep = t('configDoc.listSeparator');
  const joined = (parts) => parts.filter((part) => part !== null && part !== undefined && part !== '').join(t('configDoc.joiner'));
  const statusLabel = (status) => tr('configDoc.status.' + status);
  const statusTone = { read: 'green', unavailable: 'red', notProvided: 'amber' };
  const readActivities = a.activities.filter((activity) => activity.status === 'read');
  const unreadActivities = a.activities.filter((activity) => activity.status !== 'read');
  const systemText = (system) => {
    if (!system) return null;
    if (typeof system === 'string') return system;
    const parts = [];
    if (system.sid) parts.push(String(system.sid));
    if (system.client) parts.push(t('configDoc.systemClient', { client: String(system.client) }));
    if (system.sapVersion) parts.push(String(system.sapVersion));
    if (system.abapRelease) parts.push('ABAP ' + String(system.abapRelease));
    return parts.length ? parts.join(' / ') : JSON.stringify(system);
  };

  const overviewRows = [
    [t('configDoc.overviewLabels.project'), a.project],
    [t('configDoc.overviewLabels.module'), a.module],
    [t('configDoc.overviewLabels.scope'), a.scope],
    [t('configDoc.overviewLabels.snapshotId'), { text: a.meta.id, mono: true }],
    [t('configDoc.overviewLabels.source'), a.meta.source || t('configDoc.notProvided')],
    [t('configDoc.overviewLabels.system'), systemText(a.meta.system) || t('configDoc.notProvided')],
    [t('configDoc.overviewLabels.asOf'), a.meta.asOf || t('configDoc.notProvided')],
    [t('configDoc.overviewLabels.generatedAt'), generatedAt],
  ];

  const activityRows = a.activities.map((activity) => {
    const isRead = activity.status === 'read';
    const rowCount = activity.tables.reduce((total, table) => total + table.rows.length, 0);
    return [
      { text: activity.id, mono: true },
      activity.name,
      { badge: statusLabel(activity.status), tone: statusTone[activity.status] },
      activity.imgActivity || empty,
      activity.path || empty,
      isRead ? String(activity.items.length) : empty,
      isRead ? String(activity.tables.length) : empty,
      isRead ? String(rowCount) : empty,
      joined([activity.description, activity.note]) || empty,
    ];
  });

  const itemRows = [];
  for (const activity of readActivities) {
    for (const item of activity.items) {
      itemRows.push([
        { text: activity.id, mono: true, sub: activity.name },
        item.name,
        displayScalar(item.value, missing, emptyString),
        item.description || empty,
        item.note || empty,
      ]);
    }
  }

  const tableSections = [];
  let tableSeq = 0;
  for (const activity of readActivities) {
    for (const table of activity.tables) {
      if (!table.rowsProvided) continue;
      tableSeq += 1;
      const fieldKeys = [];
      for (const row of table.rows) for (const fieldName of Object.keys(row.fields)) if (!fieldKeys.includes(fieldName)) fieldKeys.push(fieldName);
      const columns = [{ label: t('configDoc.columns.key') }, ...fieldKeys.map((fieldName) => ({ label: fieldName }))];
      const rows = table.rows.map((row) => [
        row.key === null ? empty : { text: row.key, mono: true },
        ...fieldKeys.map((fieldName) => Object.prototype.hasOwnProperty.call(row.fields, fieldName) ? { text: displayScalar(row.fields[fieldName], empty, emptyString), mono: true } : empty),
      ]);
      let description = t('configDoc.tableSection.description', { table: table.table, view: table.view || empty });
      if (table.description) description = description + ' ' + table.description;
      tableSections.push({ id: 'table-' + tableSeq, kind: 'table', title: t('configDoc.tableSection.title', { table: table.table, activityId: activity.id, activityName: activity.name }), description, emptyText: t('configDoc.tableSection.empty'), columns, rows });
    }
  }

  const unreadRows = unreadActivities.map((activity) => [
    { text: activity.id, mono: true },
    activity.name,
    { badge: statusLabel(activity.status), tone: statusTone[activity.status] },
    activity.imgActivity || empty,
    activity.path || empty,
    joined([activity.description, activity.note]) || empty,
  ]);

  const changeRows = a.changes.map((change) => [
    change.transport ? { text: change.transport, mono: true } : empty,
    change.owner || empty,
    change.date || empty,
    change.object || empty,
    displayScalar(change.oldValue, missing, emptyString),
    displayScalar(change.newValue, missing, emptyString),
    change.note || empty,
  ]);
  const changeEmpty = a.changesProvided ? t('configDoc.sections.changes.emptyNone') : t('configDoc.sections.changes.emptyNotProvided');

  const baselineRows = a.baseline ? a.baseline.rows.map((row) => [
    row.object,
    displayScalar(row.standardValue, missing, emptyString),
    displayScalar(row.customerValue, missing, emptyString),
    row.note || empty,
  ]) : [];

  const gapItems = a.gaps.map((gap) => {
    const meta = [];
    if (gap.activityId) meta.push({ label: t('configDoc.findingMeta.activityId'), value: gap.activityId });
    if (gap.table) meta.push({ label: t('configDoc.findingMeta.table'), value: gap.table });
    return { title: gap.code + ' · ' + gap.title, badge: t('configDoc.gapBadge'), tone: 'amber', body: gap.message, meta };
  });

  const defaultSteps = [
    t('configDoc.steps.one'),
    t('configDoc.steps.two'),
    t('configDoc.steps.three'),
    t('configDoc.steps.four'),
    t('configDoc.steps.five'),
    t('configDoc.steps.six'),
  ];
  const verificationSteps = [...defaultSteps, ...a.customSteps];
  const stepItems = verificationSteps.map((text, index) => ({ title: t('configDoc.steps.step', { n: String(index + 1).padStart(2, '0') }), body: text }));

  const sections = [
    {
      id: 'overview', kind: 'table', title: t('configDoc.sections.overview.title'), description: t('configDoc.sections.overview.description'),
      emptyText: t('configDoc.sections.overview.empty'),
      columns: [{ label: t('configDoc.columns.overviewItem') }, { label: t('configDoc.columns.overviewValue') }], rows: overviewRows,
    },
    {
      id: 'activityIndex', kind: 'table', title: t('configDoc.sections.activityIndex.title'), description: t('configDoc.sections.activityIndex.description'),
      emptyText: t('configDoc.sections.activityIndex.empty'),
      columns: [
        { label: t('configDoc.columns.activityId') }, { label: t('configDoc.columns.activityName') }, { label: t('configDoc.columns.status') },
        { label: t('configDoc.columns.imgActivity') }, { label: t('configDoc.columns.path') }, { label: t('configDoc.columns.items') },
        { label: t('configDoc.columns.tables') }, { label: t('configDoc.columns.rows') }, { label: t('configDoc.columns.note') },
      ],
      rows: activityRows,
    },
    {
      id: 'items', kind: 'table', title: t('configDoc.sections.items.title'), description: t('configDoc.sections.items.description'),
      emptyText: t('configDoc.sections.items.empty'),
      columns: [
        { label: t('configDoc.columns.activity') }, { label: t('configDoc.columns.name') }, { label: t('configDoc.columns.value') },
        { label: t('configDoc.columns.description') }, { label: t('configDoc.columns.note') },
      ],
      rows: itemRows,
    },
    ...tableSections,
    {
      id: 'unreadActivities', kind: 'table', title: t('configDoc.sections.unreadActivities.title'), description: t('configDoc.sections.unreadActivities.description'),
      emptyText: t('configDoc.sections.unreadActivities.empty'),
      columns: [
        { label: t('configDoc.columns.activityId') }, { label: t('configDoc.columns.activityName') }, { label: t('configDoc.columns.status') },
        { label: t('configDoc.columns.imgActivity') }, { label: t('configDoc.columns.path') }, { label: t('configDoc.columns.note') },
      ],
      rows: unreadRows,
    },
    {
      id: 'changes', kind: 'table', title: t('configDoc.sections.changes.title'), description: t('configDoc.sections.changes.description'),
      emptyText: changeEmpty,
      columns: [
        { label: t('configDoc.columns.transport') }, { label: t('configDoc.columns.owner') }, { label: t('configDoc.columns.date') },
        { label: t('configDoc.columns.object') }, { label: t('configDoc.columns.oldValue') }, { label: t('configDoc.columns.newValue') }, { label: t('configDoc.columns.note') },
      ],
      rows: changeRows,
    },
    {
      id: 'baseline', kind: 'table', title: t('configDoc.sections.baseline.title'), description: t('configDoc.sections.baseline.description'),
      emptyText: t('configDoc.sections.baseline.empty'),
      columns: [
        { label: t('configDoc.columns.object') }, { label: t('configDoc.columns.standardValue') },
        { label: t('configDoc.columns.customerValue') }, { label: t('configDoc.columns.note') },
      ],
      rows: baselineRows,
    },
    {
      id: 'dataGaps', kind: 'list', title: t('configDoc.sections.dataGaps.title'), description: t('configDoc.sections.dataGaps.description'),
      emptyText: t('configDoc.sections.dataGaps.empty'), items: gapItems,
    },
    {
      id: 'verificationSteps', kind: 'list', title: t('configDoc.sections.verificationSteps.title'), description: t('configDoc.sections.verificationSteps.description'),
      emptyText: t('configDoc.sections.verificationSteps.empty'), items: stepItems,
    },
  ];

  const summary = t('configDoc.summary', {
    project: a.project, module: a.module, activities: rs.counts.activities.total, read: rs.counts.activities.read,
    unavailable: rs.counts.activities.unavailable, notProvided: rs.counts.activities.notProvided,
    items: rs.counts.items.total, tables: rs.counts.tables.total, rows: rs.counts.rows.total,
    changesText: a.changesProvided ? t('configDoc.changesCount', { count: rs.counts.changes.total }) : t('configDoc.notProvided'),
    baselineState: a.baselineStatusLabel, gaps: rs.counts.gaps.total,
  });
  const kpis = [
    { label: t('configDoc.kpis.activities.label'), value: String(rs.counts.activities.total), note: t('configDoc.kpis.activities.note', { read: rs.counts.activities.read, unavailable: rs.counts.activities.unavailable, notProvided: rs.counts.activities.notProvided }) },
    { label: t('configDoc.kpis.items.label'), value: String(rs.counts.items.total), note: t('configDoc.kpis.items.note') },
    { label: t('configDoc.kpis.tables.label'), value: String(rs.counts.tables.total), note: t('configDoc.kpis.tables.note', { rows: rs.counts.rows.total, withRows: rs.counts.tables.withRows, withoutRows: rs.counts.tables.withoutRows }) },
    { label: t('configDoc.kpis.changes.label'), value: a.changesProvided ? String(rs.counts.changes.total) : t('configDoc.notProvided'), note: a.changesProvided ? t('configDoc.kpis.changes.note', { transport: rs.counts.changes.withTransport }) : t('configDoc.kpis.changes.noteMissing') },
    { label: t('configDoc.kpis.baseline.label'), value: a.baselineStatusLabel, note: a.baseline ? t('configDoc.kpis.baseline.noteProvided', { rows: rs.counts.baseline.rows }) : t('configDoc.kpis.baseline.noteMissing') },
    { label: t('configDoc.kpis.gaps.label'), value: String(rs.counts.gaps.total), note: t('configDoc.kpis.gaps.note') },
  ];
  const notices = [
    t('configDoc.notices.readOnly'),
    t('configDoc.notices.snapshotScope'),
    t('configDoc.notices.missingNotDefault'),
    t('configDoc.notices.noLive'),
    t('configDoc.notices.notImplemented'),
  ];
  return {
    kind: 'config-doc',
    id,
    title: t('configDoc.reportTitle'),
    subtitle: t('configDoc.subtitle', { project: a.project, module: a.module }),
    verdict: a.verdict,
    tone: a.tone,
    language,
    generatedAt,
    summary,
    kpis,
    sections,
    notices,
    snapshot: a.meta,
    project: a.project,
    module: a.module,
    scope: a.scope,
    activities: a.activities,
    changes: a.changes,
    changesProvided: a.changesProvided,
    baseline: a.baseline,
    verificationSteps,
    dataGaps: a.gaps,
    resultSummary: rs,
  };
}
