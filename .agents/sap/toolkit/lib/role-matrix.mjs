import { CliError, normalizeSnapshotMeta } from './report-cli.mjs';
import { isIsoDate } from './fsutil.mjs';

export const ROLE_MATRIX_VERSION = '0.6.0';
export const ROLE_SNAPSHOT_VERSION = 1;
export const SAFE_REPORT_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$/;
export const LEVELS = Object.freeze(['F', 'C', 'D']);
export const LEVEL_RANK = Object.freeze({ D: 1, C: 2, F: 3 });
export const ROLE_TYPES = Object.freeze(['business', 'technical']);
export const SEVERITIES = Object.freeze(['high', 'medium', 'low']);
export const WARNING_CODES = Object.freeze([
  'EMPTY_ROLE',
  'DUPLICATE_TCODE',
  'DUPLICATE_USER_ROLE',
  'USER_WITHOUT_ROLES',
  'UNASSIGNED_ROLE',
  'NO_USERS',
  'NO_SOD_RULES',
]);

const SEVERITY_RANK = { high: 0, medium: 1, low: 2 };

function isObj(value) { return Boolean(value) && typeof value === 'object' && !Array.isArray(value); }
function snapFail(message) { throw new CliError('INVALID_SNAPSHOT', message); }
function metaFail(message) { throw new CliError('INVALID_SNAPSHOT_META', message); }
function requireRecord(value, where) { if (!isObj(value)) snapFail(where + ' 必须是对象'); return value; }
function requiredText(value, where) { if (typeof value !== 'string' || !value.trim()) snapFail(where + ' 必须是非空字符串'); return value.trim(); }
function optionalText(value, where) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') snapFail(where + ' 必须是字符串或省略');
  const text = value.trim();
  return text || null;
}
function token(value, where, max = 64) {
  const text = requiredText(value, where);
  if (text.length > max) snapFail(where + ' 过长（最多 ' + max + ' 字符）');
  if (/[\u0000-\u001f\u007f]/.test(text)) snapFail(where + ' 不能包含控制字符');
  return text;
}
function tcodeToken(value, where) { return token(value, where, 64).toUpperCase(); }

function normalizeMeta(rawMeta, sha256) {
  if (rawMeta.synthetic !== true && rawMeta.synthetic !== false) metaFail('meta.synthetic 必须显式填写 true 或 false');
  const base = normalizeSnapshotMeta(rawMeta, sha256);
  for (const key of ['capturedAt', 'source']) {
    if (rawMeta[key] !== undefined && rawMeta[key] !== null && (typeof rawMeta[key] !== 'string' || !rawMeta[key].trim())) metaFail('meta.' + key + ' 必须是非空字符串或省略');
  }
  let asOf = null;
  if (rawMeta.asOf !== undefined && rawMeta.asOf !== null) {
    if (!isIsoDate(rawMeta.asOf)) metaFail('meta.asOf 必须是有效 YYYY-MM-DD 日期');
    asOf = rawMeta.asOf;
  }
  let system = null;
  if (rawMeta.system !== undefined && rawMeta.system !== null) {
    if (typeof rawMeta.system === 'string') system = rawMeta.system;
    else if (isObj(rawMeta.system)) system = rawMeta.system;
    else metaFail('meta.system 必须是字符串或对象');
  }
  return { ...base, capturedAt: rawMeta.capturedAt ? rawMeta.capturedAt.trim() : null, source: rawMeta.source ? rawMeta.source.trim() : null, system, asOf };
}

export function analyzeRoleMatrix(snapshot, { t, sha256 = '' } = {}) {
  if (typeof t !== 'function') throw new Error('role-matrix 需要注入语言翻译函数 t');
  if (!isObj(snapshot)) snapFail('快照顶层必须是 JSON 对象');
  if (snapshot.schemaVersion !== ROLE_SNAPSHOT_VERSION) throw new CliError('UNSUPPORTED_SNAPSHOT_VERSION', '仅支持 schemaVersion: 1 的角色与授权快照');
  if (!isObj(snapshot.meta)) metaFail('快照缺少 meta 对象');
  const meta = normalizeMeta(snapshot.meta, sha256);
  const warnings = [];
  const warn = (code, context = {}) => { warnings.push({ code, message: t(`roleMatrix.warnings.${code}`, context), ...context }); };

  if (!Array.isArray(snapshot.roles) || snapshot.roles.length === 0) snapFail('roles 必须是非空数组');
  const roleMap = new Map();
  const roles = [];
  for (const [index, raw] of snapshot.roles.entries()) {
    const where = 'roles[' + index + ']';
    requireRecord(raw, where);
    const id = token(raw.id, where + '.id');
    if (roleMap.has(id)) snapFail('roles 出现重复角色 id: ' + id);
    const role = {
      id,
      name: requiredText(raw.name, where + '.name'),
      type: raw.type,
      owner: optionalText(raw.owner, where + '.owner'),
      description: optionalText(raw.description, where + '.description'),
      tcodes: [],
      conflictCount: 0,
    };
    if (!ROLE_TYPES.includes(role.type)) snapFail(where + '.type 必须是 business 或 technical');
    if (!Array.isArray(raw.tcodes)) snapFail(where + '.tcodes 必须是数组（无 T-code 时请提供空数组）');
    const byCode = new Map();
    const codeOrder = [];
    for (const [tIndex, rawTcode] of raw.tcodes.entries()) {
      const tWhere = where + '.tcodes[' + tIndex + ']';
      requireRecord(rawTcode, tWhere);
      const code = tcodeToken(rawTcode.code, tWhere + '.code');
      const level = rawTcode.level;
      if (!LEVELS.includes(level)) snapFail(tWhere + '.level 必须是 F、C 或 D');
      const note = optionalText(rawTcode.note, tWhere + '.note');
      const existing = byCode.get(code);
      if (!existing) {
        byCode.set(code, { code, level, note, count: 1 });
        codeOrder.push(code);
      } else {
        existing.count += 1;
        if (LEVEL_RANK[level] > LEVEL_RANK[existing.level]) existing.level = level;
        if (note) {
          const notes = existing.note ? existing.note.split('；') : [];
          if (!notes.includes(note)) existing.note = existing.note ? existing.note + '；' + note : note;
        }
      }
    }
    if (codeOrder.length === 0) warn('EMPTY_ROLE', { roleId: id });
    for (const code of codeOrder) {
      const entry = byCode.get(code);
      role.tcodes.push({ code, level: entry.level, note: entry.note });
      if (entry.count > 1) warn('DUPLICATE_TCODE', { roleId: id, tcode: code, count: entry.count, level: entry.level });
    }
    role.assignedUserIds = [];
    role.authorizationObjectCount = 0;
    roles.push(role);
    roleMap.set(id, role);
  }

  const hasUsers = Object.prototype.hasOwnProperty.call(snapshot, 'users') && snapshot.users !== undefined;
  const hasAssignments = Object.prototype.hasOwnProperty.call(snapshot, 'assignments') && snapshot.assignments !== undefined;
  if (hasUsers && hasAssignments) snapFail('users 与 assignments 只能提供一种写法（同一字段的别名）');
  if (!hasUsers && !hasAssignments) snapFail('必须提供 users 或 assignments 数组');
  const usersKey = hasUsers ? 'users' : 'assignments';
  const rawUsers = snapshot[usersKey];
  if (!Array.isArray(rawUsers)) snapFail(usersKey + ' 必须是数组');
  const users = [];
  const seenUserIds = new Set();
  for (const [index, raw] of rawUsers.entries()) {
    const where = usersKey + '[' + index + ']';
    requireRecord(raw, where);
    const userId = token(raw.userId, where + '.userId');
    if (seenUserIds.has(userId)) snapFail(usersKey + ' 出现重复 userId: ' + userId);
    seenUserIds.add(userId);
    if (!Array.isArray(raw.roleIds)) snapFail(where + '.roleIds 必须是数组（未分配角色时请提供空数组）');
    const roleCounts = new Map();
    const roleOrder = [];
    for (const [rIndex, rawRoleId] of raw.roleIds.entries()) {
      const roleId = token(rawRoleId, where + '.roleIds[' + rIndex + ']');
      if (!roleMap.has(roleId)) snapFail(where + '.roleIds 引用未知角色: ' + roleId);
      const count = roleCounts.get(roleId);
      if (count === undefined) { roleCounts.set(roleId, 1); roleOrder.push(roleId); }
      else roleCounts.set(roleId, count + 1);
    }
    for (const roleId of roleOrder) {
      const count = roleCounts.get(roleId);
      if (count > 1) warn('DUPLICATE_USER_ROLE', { userId, roleId, count });
    }
    if (roleOrder.length === 0) warn('USER_WITHOUT_ROLES', { userId });
    const effective = new Map();
    const effectiveOrder = [];
    for (const roleId of roleOrder) {
      const role = roleMap.get(roleId);
      if (!role.assignedUserIds.includes(userId)) role.assignedUserIds.push(userId);
      for (const tcode of role.tcodes) {
        const existing = effective.get(tcode.code);
        if (!existing) {
          effective.set(tcode.code, { code: tcode.code, level: tcode.level, roles: [roleId] });
          effectiveOrder.push(tcode.code);
        } else {
          if (LEVEL_RANK[tcode.level] > LEVEL_RANK[existing.level]) existing.level = tcode.level;
          if (!existing.roles.includes(roleId)) existing.roles.push(roleId);
        }
      }
    }
    users.push({ userId, roleIds: roleOrder, tcodes: effectiveOrder.map((code) => effective.get(code)), conflictCount: 0 });
  }
  for (const role of roles) if (role.assignedUserIds.length === 0) warn('UNASSIGNED_ROLE', { roleId: role.id });
  if (users.length === 0) warn('NO_USERS');

  const rawAuthObjects = snapshot.authorizationObjects;
  if (rawAuthObjects !== undefined && rawAuthObjects !== null && !Array.isArray(rawAuthObjects)) snapFail('authorizationObjects 必须是数组');
  const authorizationObjects = [];
  const authIds = new Set();
  for (const [index, raw] of (rawAuthObjects || []).entries()) {
    const where = 'authorizationObjects[' + index + ']';
    requireRecord(raw, where);
    const id = token(raw.id, where + '.id');
    if (authIds.has(id)) snapFail('authorizationObjects 出现重复 id: ' + id);
    authIds.add(id);
    const roleId = token(raw.roleId, where + '.roleId');
    const role = roleMap.get(roleId);
    if (!role) snapFail(where + '.roleId 引用未知角色: ' + roleId);
    const object = token(raw.object, where + '.object', 128);
    const field = token(raw.field, where + '.field', 128);
    let value = null;
    if (raw.value !== undefined && raw.value !== null) {
      if (typeof raw.value === 'string') value = raw.value.trim();
      else if (typeof raw.value === 'number' || typeof raw.value === 'boolean') value = String(raw.value);
      else snapFail(where + '.value 必须是字符串、数字或布尔值');
    }
    authorizationObjects.push({ id, roleId, object, field, value });
    role.authorizationObjectCount += 1;
  }

  const rawRules = snapshot.sodRules;
  if (rawRules !== undefined && rawRules !== null && !Array.isArray(rawRules)) snapFail('sodRules 必须是数组');
  const rules = [];
  const ruleIds = new Set();
  for (const [index, raw] of (rawRules || []).entries()) {
    const where = 'sodRules[' + index + ']';
    requireRecord(raw, where);
    const id = token(raw.id, where + '.id');
    if (ruleIds.has(id)) snapFail('sodRules 出现重复 id: ' + id);
    ruleIds.add(id);
    const rawTitle = optionalText(raw.title, where + '.title');
    const rawDescription = optionalText(raw.description, where + '.description');
    if (!rawTitle && !rawDescription) snapFail(where + ' 必须提供非空的 title 或 description');
    if (!SEVERITIES.includes(raw.severity)) snapFail(where + '.severity 必须是 high、medium 或 low');
    const side = (value, key) => {
      const sideWhere = where + '.' + key;
      if (!Array.isArray(value)) snapFail(sideWhere + ' 必须是 T-code 数组');
      if (value.length === 0) snapFail(sideWhere + ' 不能为空');
      const codes = [];
      for (const [cIndex, rawCode] of value.entries()) {
        const code = tcodeToken(rawCode, sideWhere + '[' + cIndex + ']');
        if (!codes.includes(code)) codes.push(code);
      }
      return codes;
    };
    const sideA = side(raw.sideA, 'sideA');
    const sideB = side(raw.sideB, 'sideB');
    const overlap = sideA.filter((code) => sideB.includes(code));
    if (overlap.length > 0) snapFail(where + ': sideA 与 sideB 不能包含同一 T-code: ' + overlap.join(', '));
    rules.push({ id, title: rawTitle || rawDescription, description: rawTitle && rawDescription ? rawDescription : null, severity: raw.severity, sideA, sideB });
  }
  if (rules.length === 0) warn('NO_SOD_RULES');

  const roleCodeSets = roles.map((role) => new Set(role.tcodes.map((tcode) => tcode.code)));
  const userCodeSets = users.map((user) => new Set(user.tcodes.map((tcode) => tcode.code)));
  const ruleSummaries = rules.map((rule) => ({ id: rule.id, title: rule.title, description: rule.description, severity: rule.severity, sideA: rule.sideA, sideB: rule.sideB, roleConflictCount: 0, userConflictCount: 0, conflictCount: 0 }));
  const candidates = [];
  rules.forEach((rule, ruleIndex) => {
    roles.forEach((role, roleIndex) => {
      const codes = roleCodeSets[roleIndex];
      const matchedA = rule.sideA.filter((code) => codes.has(code));
      const matchedB = rule.sideB.filter((code) => codes.has(code));
      if (matchedA.length > 0 && matchedB.length > 0) {
        candidates.push({ rule, ruleIndex, severity: rule.severity, scope: 'role', scopeRank: 0, subjectId: role.id, subjectName: role.name, subjectIndex: roleIndex, viaRoles: [role.id], matchedA, matchedB });
      }
    });
    users.forEach((user, userIndex) => {
      const codes = userCodeSets[userIndex];
      const matchedA = rule.sideA.filter((code) => codes.has(code));
      const matchedB = rule.sideB.filter((code) => codes.has(code));
      if (matchedA.length > 0 && matchedB.length > 0) {
        const matched = new Set([...matchedA, ...matchedB]);
        const viaRoles = roles.filter((role) => role.tcodes.some((tcode) => matched.has(tcode.code))).map((role) => role.id);
        candidates.push({ rule, ruleIndex, severity: rule.severity, scope: 'user', scopeRank: 1, subjectId: user.userId, subjectName: null, subjectIndex: userIndex, viaRoles, matchedA, matchedB });
      }
    });
  });
  candidates.sort((a, b) => (SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]) || (a.ruleIndex - b.ruleIndex) || (a.scopeRank - b.scopeRank) || (a.subjectIndex - b.subjectIndex));
  const sodFindings = candidates.map((candidate, index) => {
    const detail = candidate.scope === 'role'
      ? t('roleMatrix.sod.detailRole')
      : t('roleMatrix.sod.detailUser', { roles: candidate.viaRoles.join(', ') });
    return {
      id: 'SOD-' + String(index + 1).padStart(3, '0'),
      ruleId: candidate.rule.id,
      ruleTitle: candidate.rule.title,
      ruleDescription: candidate.rule.description,
      severity: candidate.severity,
      scope: candidate.scope,
      subjectId: candidate.subjectId,
      subjectName: candidate.subjectName,
      viaRoles: candidate.viaRoles,
      matchedA: candidate.matchedA,
      matchedB: candidate.matchedB,
      detail: candidate.rule.description ? detail + ' ' + candidate.rule.description : detail,
    };
  });
  for (const finding of sodFindings) {
    const ruleSummary = ruleSummaries.find((rule) => rule.id === finding.ruleId);
    if (finding.scope === 'role') ruleSummary.roleConflictCount += 1; else ruleSummary.userConflictCount += 1;
    ruleSummary.conflictCount += 1;
    if (finding.scope === 'role') {
      const role = roleMap.get(finding.subjectId);
      if (role) role.conflictCount += 1;
    } else {
      const user = users.find((item) => item.userId === finding.subjectId);
      if (user) user.conflictCount += 1;
    }
  }

  for (const role of roles) {
    role.tcodeCount = role.tcodes.length;
    role.assignedUserCount = role.assignedUserIds.length;
    role.unassigned = role.assignedUserCount === 0;
    role.empty = role.tcodeCount === 0;
  }
  for (const user of users) user.tcodeCount = user.tcodes.length;

  const counts = { high: 0, medium: 0, low: 0 };
  for (const finding of sodFindings) counts[finding.severity] += 1;
  const roleLevel = sodFindings.filter((finding) => finding.scope === 'role').length;
  const userLevel = sodFindings.length - roleLevel;
  const distinctTcodes = new Set();
  const byLevel = { F: 0, C: 0, D: 0 };
  let tcodeEntries = 0;
  for (const role of roles) for (const tcode of role.tcodes) { tcodeEntries += 1; distinctTcodes.add(tcode.code); byLevel[tcode.level] += 1; }
  const warningCodes = [...new Set(warnings.map((warning) => warning.code))];
  const reasonCodes = [];
  if (counts.high > 0) reasonCodes.push('HIGH_SOD_CONFLICT');
  if (counts.medium > 0) reasonCodes.push('MEDIUM_SOD_CONFLICT');
  if (counts.low > 0) reasonCodes.push('LOW_SOD_CONFLICT');
  if (warnings.length > 0) reasonCodes.push('DATA_WARNINGS');
  const tone = counts.high > 0 ? 'red' : (sodFindings.length > 0 || warnings.length > 0) ? 'amber' : 'green';
  let verdict;
  if (tone === 'red') verdict = t('roleMatrix.verdict.red', { high: counts.high, conflicts: sodFindings.length });
  else if (tone === 'amber') verdict = sodFindings.length > 0
    ? t('roleMatrix.verdict.amberConflict', { conflicts: sodFindings.length, warnings: warnings.length })
    : t('roleMatrix.verdict.amberWarnings', { warnings: warnings.length });
  else verdict = t('roleMatrix.verdict.green');
  const matrix = roles.flatMap((role) => role.tcodes.map((tcode) => ({ roleId: role.id, roleName: role.name, roleType: role.type, tcode: tcode.code, level: tcode.level, note: tcode.note })));
  const resultSummary = {
    roles: {
      total: roles.length,
      business: roles.filter((role) => role.type === 'business').length,
      technical: roles.filter((role) => role.type === 'technical').length,
      assigned: roles.filter((role) => role.assignedUserCount > 0).length,
      unassigned: roles.filter((role) => role.unassigned).length,
      empty: roles.filter((role) => role.empty).length,
    },
    users: {
      total: users.length,
      assigned: users.filter((user) => user.roleIds.length > 0).length,
      withoutRoles: users.filter((user) => user.roleIds.length === 0).length,
      withUserConflicts: new Set(sodFindings.filter((finding) => finding.scope === 'user').map((finding) => finding.subjectId)).size,
    },
    tcodes: { entries: tcodeEntries, distinct: distinctTcodes.size, byLevel },
    authorizationObjects: { total: authorizationObjects.length, rolesWithObjects: roles.filter((role) => role.authorizationObjectCount > 0).length },
    sod: {
      rules: rules.length,
      conflicts: sodFindings.length,
      high: counts.high,
      medium: counts.medium,
      low: counts.low,
      roleLevel,
      userLevel,
      rulesWithConflicts: ruleSummaries.filter((rule) => rule.conflictCount > 0).length,
    },
    warnings: { total: warnings.length, codes: warningCodes },
    reasonCodes,
  };
  return { meta, roles, users, rules: ruleSummaries, authorizationObjects, matrix, sodFindings, warnings, resultSummary, tone, verdict };
}

export function buildRoleMatrixReport(analysis, { t, generatedAt, language = 'zh-CN', reportId } = {}) {
  if (typeof t !== 'function') throw new Error('role-matrix 需要注入语言翻译函数 t');
  if (!analysis || typeof analysis !== 'object') throw new Error('role-matrix 需要分析结果');
  const a = analysis;
  const rs = a.resultSummary;
  const id = reportId || a.meta.id;
  if (!SAFE_REPORT_ID.test(id)) throw new CliError('INVALID_ID', '报告 id 需为 2–64 位字母、数字、点、下划线或连字符，并以字母或数字开头');
  const sevTone = { high: 'red', medium: 'amber', low: 'blue' };
  const typeTone = { business: 'blue', technical: 'purple' };
  const levelTone = { F: 'red', C: 'amber', D: 'blue' };
  const scopeTone = { role: 'purple', user: 'blue' };

  const summary = t('roleMatrix.summary', {
    roles: rs.roles.total, users: rs.users.total, assignedUsers: rs.users.assigned,
    tcodeEntries: rs.tcodes.entries, distinctTcodes: rs.tcodes.distinct, rules: rs.sod.rules,
    conflicts: rs.sod.conflicts, high: rs.sod.high, medium: rs.sod.medium, low: rs.sod.low,
    roleLevel: rs.sod.roleLevel, userLevel: rs.sod.userLevel, warnings: rs.warnings.total,
  });
  const kpis = [
    { label: t('roleMatrix.kpis.roles.label'), value: String(rs.roles.total), note: t('roleMatrix.kpis.roles.note', { business: rs.roles.business, technical: rs.roles.technical }) },
    { label: t('roleMatrix.kpis.users.label'), value: String(rs.users.total), note: t('roleMatrix.kpis.users.note', { assigned: rs.users.assigned, withoutRoles: rs.users.withoutRoles }) },
    { label: t('roleMatrix.kpis.tcodes.label'), value: String(rs.tcodes.distinct), note: t('roleMatrix.kpis.tcodes.note', { entries: rs.tcodes.entries, f: rs.tcodes.byLevel.F, c: rs.tcodes.byLevel.C, d: rs.tcodes.byLevel.D }) },
    { label: t('roleMatrix.kpis.sod.label'), value: String(rs.sod.conflicts), note: t('roleMatrix.kpis.sod.note', { high: rs.sod.high, medium: rs.sod.medium, low: rs.sod.low }) },
    { label: t('roleMatrix.kpis.authObjects.label'), value: String(rs.authorizationObjects.total), note: t('roleMatrix.kpis.authObjects.note', { roles: rs.authorizationObjects.rolesWithObjects }) },
    { label: t('roleMatrix.kpis.warnings.label'), value: String(rs.warnings.total), note: t('roleMatrix.kpis.warnings.note') },
  ];

  const findingRows = a.sodFindings.map((finding) => [
    { badge: t(`roleMatrix.severity.${finding.severity}`), tone: sevTone[finding.severity] },
    { badge: t(`roleMatrix.scope.${finding.scope}`), tone: scopeTone[finding.scope] },
    finding.scope === 'role' ? { text: finding.subjectId, mono: true, nowrap: true, sub: finding.subjectName } : { text: finding.subjectId, mono: true, nowrap: true },
    finding.ruleId + ' · ' + finding.ruleTitle,
    { text: finding.matchedA.join(', '), mono: true, nowrap: true },
    { text: finding.matchedB.join(', '), mono: true, nowrap: true },
    finding.detail,
  ]);
  const matrixRows = a.matrix.map((entry) => [
    { text: entry.roleId, mono: true, nowrap: true, sub: entry.roleName },
    { badge: t(`roleMatrix.roleTypes.${entry.roleType}`), tone: typeTone[entry.roleType] },
    { text: entry.tcode, mono: true, nowrap: true },
    { badge: t(`roleMatrix.levels.${entry.level}`), tone: levelTone[entry.level] },
    entry.note || t('roleMatrix.emptyValue'),
  ]);
  const userRows = a.users.map((user) => [
    { text: user.userId, mono: true, nowrap: true },
    user.roleIds.length ? { text: user.roleIds.join(', '), mono: true } : t('roleMatrix.unassignedRoles'),
    String(user.roleIds.length),
    String(user.tcodeCount),
    String(user.conflictCount),
  ]);
  const authRows = a.authorizationObjects.map((item) => [
    { text: item.id, mono: true, nowrap: true },
    { text: item.roleId, mono: true, nowrap: true },
    { text: item.object, mono: true },
    { text: item.field, mono: true },
    item.value === null || item.value === '' ? t('roleMatrix.emptyValue') : item.value,
  ]);
  const ruleRows = a.rules.map((rule) => [
    rule.id + ' · ' + rule.title,
    { badge: t(`roleMatrix.severity.${rule.severity}`), tone: sevTone[rule.severity] },
    { text: rule.sideA.join(', '), mono: true, nowrap: true },
    { text: rule.sideB.join(', '), mono: true, nowrap: true },
    String(rule.roleConflictCount),
    String(rule.userConflictCount),
    rule.description || t('roleMatrix.emptyValue'),
  ]);
  const roleRows = a.roles.map((role) => {
    const marks = [];
    if (role.empty) marks.push(t('roleMatrix.roleMarks.empty'));
    if (role.unassigned) marks.push(t('roleMatrix.roleMarks.unassigned'));
    return [
      { text: role.id, mono: true },
      role.name,
      { badge: t(`roleMatrix.roleTypes.${role.type}`), tone: typeTone[role.type] },
      String(role.tcodes.length),
      String(role.assignedUserIds.length),
      String(role.authorizationObjectCount),
      marks.length ? marks.join(' / ') : t('roleMatrix.emptyValue'),
      role.owner || t('roleMatrix.emptyValue'),
      role.description || t('roleMatrix.emptyValue'),
    ];
  });
  const warningItems = a.warnings.map((warning) => ({ title: warning.code, badge: t('roleMatrix.warningBadge'), tone: 'amber', body: warning.message }));

  const sections = [
    {
      id: 'sodFindings', kind: 'table', title: t('roleMatrix.sections.sodFindings.title'), description: t('roleMatrix.sections.sodFindings.description'),
      emptyText: t('roleMatrix.sections.sodFindings.empty'),
      columns: [
        { label: t('roleMatrix.columns.severity') }, { label: t('roleMatrix.columns.scope') }, { label: t('roleMatrix.columns.subject') },
        { label: t('roleMatrix.columns.rule') }, { label: t('roleMatrix.columns.matchedA') }, { label: t('roleMatrix.columns.matchedB') }, { label: t('roleMatrix.columns.detail') },
      ],
      rows: findingRows,
    },
    {
      id: 'matrix', kind: 'table', title: t('roleMatrix.sections.matrix.title'), description: t('roleMatrix.sections.matrix.description'),
      emptyText: t('roleMatrix.sections.matrix.empty'),
      columns: [
        { label: t('roleMatrix.columns.role') }, { label: t('roleMatrix.columns.roleType') }, { label: t('roleMatrix.columns.tcode') },
        { label: t('roleMatrix.columns.level') }, { label: t('roleMatrix.columns.note') },
      ],
      rows: matrixRows,
    },
    {
      id: 'userAssignments', kind: 'table', title: t('roleMatrix.sections.userAssignments.title'), description: t('roleMatrix.sections.userAssignments.description'),
      emptyText: t('roleMatrix.sections.userAssignments.empty'),
      columns: [
        { label: t('roleMatrix.columns.userId') }, { label: t('roleMatrix.columns.assignedRoles') }, { label: t('roleMatrix.columns.roleCount') },
        { label: t('roleMatrix.columns.effectiveTcodeCount') }, { label: t('roleMatrix.columns.userConflictCount') },
      ],
      rows: userRows,
    },
    {
      id: 'authorizationObjects', kind: 'table', title: t('roleMatrix.sections.authorizationObjects.title'), description: t('roleMatrix.sections.authorizationObjects.description'),
      emptyText: t('roleMatrix.sections.authorizationObjects.empty'),
      columns: [
        { label: t('roleMatrix.columns.authId') }, { label: t('roleMatrix.columns.authRole') }, { label: t('roleMatrix.columns.object') },
        { label: t('roleMatrix.columns.field') }, { label: t('roleMatrix.columns.value') },
      ],
      rows: authRows,
    },
    {
      id: 'rules', kind: 'table', title: t('roleMatrix.sections.rules.title'), description: t('roleMatrix.sections.rules.description'),
      emptyText: t('roleMatrix.sections.rules.empty'),
      columns: [
        { label: t('roleMatrix.columns.ruleId') }, { label: t('roleMatrix.columns.ruleSeverity') }, { label: t('roleMatrix.columns.sideA') },
        { label: t('roleMatrix.columns.sideB') }, { label: t('roleMatrix.columns.ruleRoleHits') }, { label: t('roleMatrix.columns.ruleUserHits') }, { label: t('roleMatrix.columns.ruleDescription') },
      ],
      rows: ruleRows,
    },
    {
      id: 'roles', kind: 'table', title: t('roleMatrix.sections.roles.title'), description: t('roleMatrix.sections.roles.description'),
      emptyText: t('roleMatrix.sections.roles.empty'),
      columns: [
        { label: t('roleMatrix.columns.roleId') }, { label: t('roleMatrix.columns.roleName') }, { label: t('roleMatrix.columns.roleType') },
        { label: t('roleMatrix.columns.roleTcodeCount') }, { label: t('roleMatrix.columns.roleUserCount') }, { label: t('roleMatrix.columns.roleAuthCount') }, { label: t('roleMatrix.columns.roleMarks') },
        { label: t('roleMatrix.columns.roleOwner') }, { label: t('roleMatrix.columns.roleDesc') },
      ],
      rows: roleRows,
    },
    {
      id: 'warnings', kind: 'list', title: t('roleMatrix.sections.warnings.title'), description: t('roleMatrix.sections.warnings.description'),
      emptyText: t('roleMatrix.sections.warnings.empty'), items: warningItems,
    },
  ];

  const notices = [
    t('roleMatrix.notices.readOnly'), t('roleMatrix.notices.snapshotScope'), t('roleMatrix.notices.heuristic'),
    t('roleMatrix.notices.levels'), t('roleMatrix.notices.authObjects'), t('roleMatrix.notices.notImplemented'),
  ];

  return {
    kind: 'role-matrix',
    id,
    title: t('roleMatrix.reportTitle'),
    subtitle: t('roleMatrix.subtitle'),
    verdict: a.verdict,
    tone: a.tone,
    language,
    generatedAt,
    summary,
    kpis,
    sections,
    notices,
    snapshot: a.meta,
    roles: a.roles,
    users: a.users,
    rules: a.rules,
    authorizationObjects: a.authorizationObjects,
    matrix: a.matrix,
    sodFindings: a.sodFindings,
    warnings: a.warnings,
    resultSummary: rs,
  };
}
