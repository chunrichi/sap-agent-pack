import { addDays, dateBetween, diffDays, isIsoDate, parseIsoToUtc } from './fsutil.mjs';

export const PROJECT_TYPES = ['implementation', 'conversion', 'rollout', 'ams', 'task'];
export const TEAM_ROLES = ['pm', 'pmo', 'lead', 'module', 'dev', 'basis', 'security', 'data', 'test', 'ocm', 'business', 'other'];
export const WRICEF_KINDS = ['R', 'I', 'C', 'E', 'F', 'W'];
export const WBS_STATUSES = ['planned', 'in_progress', 'done', 'blocked', 'at_risk'];
export const MILESTONE_STATUSES = ['planned', 'passed', 'conditional', 'failed'];
export const MILESTONE_KINDS = ['qgate', 'golive', 'cutover', 'signoff', 'other'];
export const RISK_IMPACTS = ['H', 'M', 'L'];
export const RISK_STATUSES = ['open', 'closed'];
export const DECISION_STATUSES = ['open', 'decided'];

const CODE_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{1,29}$/;
const ID_RE = /^[A-Za-z0-9][A-Za-z0-9_.-]*$/;
const MODULE_CANON = new Map([
  ['sd', 'SD'], ['mm', 'MM'], ['pp', 'PP'], ['pm', 'PM'], ['qm', 'QM'], ['wm', 'WM'], ['ewm', 'EWM'],
  ['le', 'LE'], ['tm', 'TM'], ['tr', 'TR'], ['fi', 'FI'], ['co', 'CO'], ['hcm', 'HCM'], ['ps', 'PS'],
  ['bw', 'BW'], ['ariba', 'Ariba'], ['bc', 'BC']
]);

export function canonModule(value) {
  const s = String(value ?? '').trim();
  return MODULE_CANON.get(s.toLowerCase()) || s;
}

export function moduleLabel(code, t) {
  const key = `projectDashboard.modules.${code}`;
  return t.has(key) ? t(key) : code;
}

function pad(n, width = 2) { return String(n).padStart(width, '0'); }
function isObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
function nonEmptyString(v) { return typeof v === 'string' && v.trim().length > 0; }

function resolveOwner(roleSpec, team, moduleCode = null) {
  if (!roleSpec) return null;
  let candidates = team.filter((m) => m.role === roleSpec);
  if (moduleCode) {
    const inModule = candidates.find((m) => m.module === moduleCode);
    if (inModule) return inModule.name;
  }
  return candidates.length > 0 ? candidates[0].name : null;
}

function dateFor(anchor, startDate, goLiveDate, endDate, pct) {
  if (anchor === 'pre') return dateBetween(startDate, goLiveDate, pct ?? 0);
  if (anchor === 'post') return dateBetween(goLiveDate, endDate, pct ?? 0);
  if (anchor === 'goLive') return goLiveDate;
  if (anchor === 'end') return endDate;
  throw new Error(`未知的日期锚点: ${anchor}`);
}

export function createProjectModel({ answers = {}, config = {}, templates, t, now = new Date() }) {
  if (!isObj(templates) || !isObj(templates.projectTypes)) throw new Error('INVALID_TEMPLATE: 缺少 projectTypes');
  const code = String(answers.code ?? config.project?.code ?? '').trim();
  const name = String(answers.name ?? config.project?.name ?? '').trim();
  const type = String(answers.type ?? '').trim();
  const template = templates.projectTypes[type];
  if (!template) throw new Error(`INVALID_TYPE: 未知项目类型 ${type || '(空)'}；可选 ${Object.keys(templates.projectTypes).join(', ')}`);
  if (!CODE_RE.test(code)) throw new Error('INVALID_CODE: 项目代码须为 2–30 位字母、数字、下划线或连字符，并以字母或数字开头');
  if (!name) throw new Error('INVALID_NAME: 项目名称不能为空');
  const language = String(config.language ?? answers.language ?? 'zh-CN');
  const startDate = String(answers.startDate ?? config.startDate ?? '');
  const goLiveDate = String(answers.goLiveDate ?? config.goLiveDate ?? '');
  if (!isIsoDate(startDate)) throw new Error(`INVALID_DATE: startDate 须为有效 YYYY-MM-DD，收到 ${startDate || '(空)'}`);
  if (!isIsoDate(goLiveDate)) throw new Error(`INVALID_DATE: goLiveDate 须为有效 YYYY-MM-DD，收到 ${goLiveDate || '(空)'}`);
  if (startDate > goLiveDate) throw new Error('INVALID_DATE_ORDER: startDate 不能晚于 goLiveDate');
  const hypercare = template.hasHypercare === true ? Number(template.hypercareDays ?? 30) : 0;
  const defaultEnd = hypercare > 0 ? addDays(goLiveDate, hypercare) : goLiveDate;
  const endDate = String(answers.endDate ?? defaultEnd);
  if (!isIsoDate(endDate)) throw new Error(`INVALID_DATE: endDate 须为有效 YYYY-MM-DD，收到 ${endDate || '(空)'}`);
  if (endDate < goLiveDate) throw new Error('INVALID_DATE_ORDER: endDate 不能早于 goLiveDate');
  if (hypercare === 0 && endDate !== goLiveDate) throw new Error('INVALID_DATE: 该类型无上线后阶段，endDate 应与 goLiveDate 相同');
  const modules = [...new Set((answers.modules ?? config.modules ?? []).map(canonModule).filter(Boolean))];
  if (modules.length === 0) throw new Error('INVALID_MODULES: 至少需要一个项目模块');
  const businessCountries = answers.businessCountries ?? config.businessCountries ?? [];
  if (!Array.isArray(businessCountries)) throw new Error('INVALID_COUNTRIES: businessCountries 必须是数组');
  const industry = String(answers.industry ?? config.industry ?? '').trim();
  const system = String(answers.system ?? '').trim();
  const createdAt = now.toISOString();

  const rawTeam = Array.isArray(answers.team) ? answers.team : [];
  const team = rawTeam.map((m, i) => {
    const obj = { id: `T-${pad(i + 1, 3)}`, name: String(m?.name ?? '').trim(), role: String(m?.role ?? '').trim() };
    if (m?.module) obj.module = canonModule(m.module);
    obj.from = String(m?.from ?? startDate);
    if (m?.to) obj.to = String(m.to);
    if (m?.note) obj.note = String(m.note);
    return obj;
  });

  const workstreams = [];
  const wsSeen = new Set();
  for (const m of modules) { workstreams.push({ code: m, label: moduleLabel(m, t), kind: 'module' }); wsSeen.add(m); }
  for (const ws of template.workstreams || []) {
    const w = { code: String(ws.code), label: String(ws.label ?? ws.code), kind: String(ws.kind ?? 'cross') };
    if (!wsSeen.has(w.code)) { workstreams.push(w); wsSeen.add(w.code); }
  }
  const wsExists = (c) => wsSeen.has(c);
  const phaseKeyToId = new Map();
  const wbs = [];
  (template.phases || []).forEach((phase, phaseIndex) => {
    const phaseId = `P-${pad(phaseIndex + 1)}`;
    if (phase.key) phaseKeyToId.set(String(phase.key), phaseId);
    const phaseRange = phase.range || 'pre';
    const phaseWorkstream = phase.workstream || 'PMO';
    if (!wsExists(phaseWorkstream)) throw new Error(`INVALID_TEMPLATE: 阶段 ${phase.label} 的工作流 ${phaseWorkstream} 不存在`);
    const pStart = dateFor(phaseRange, startDate, goLiveDate, endDate, phase.startPct);
    const pEnd = dateFor(phaseRange, startDate, goLiveDate, endDate, phase.endPct);
    wbs.push({
      id: phaseId, parent: null, label: String(phase.label), workstream: phaseWorkstream,
      owner: resolveOwner(phase.ownerRole, team), start: pStart, end: pEnd,
      progress: Number.isInteger(phase.progress) ? phase.progress : 0, status: phase.status || 'planned'
    });
    let taskSeq = 0;
    for (const task of phase.tasks || []) {
      const taskDefs = [];
      if (task.perModule) {
        for (const m of modules) {
          const label = String(task.label).replaceAll('{moduleLabel}', moduleLabel(m, t)).replaceAll('{module}', m);
          taskDefs.push({ ...task, label, workstream: m, _module: m });
        }
      } else taskDefs.push({ ...task, _module: task.module ? canonModule(task.module) : null });
      for (const def of taskDefs) {
        taskSeq += 1;
        const id = `${phaseId}-${pad(taskSeq)}`;
        const ws = def.workstream || phaseWorkstream;
        if (!wsExists(ws)) throw new Error(`INVALID_TEMPLATE: 任务 ${def.label} 的工作流 ${ws} 不存在`);
        const range = def.range || phaseRange;
        const start = dateFor(range, startDate, goLiveDate, endDate, def.startPct ?? phase.startPct);
        const end = dateFor(range, startDate, goLiveDate, endDate, def.endPct ?? phase.endPct);
        wbs.push({
          id, parent: phaseId, label: String(def.label), workstream: ws,
          owner: resolveOwner(def.ownerRole, team, def._module), start, end,
          progress: Number.isInteger(def.progress) ? def.progress : 0, status: def.status || 'planned'
        });
      }
    }
  });

  const milestones = (template.milestones || []).map((m, i) => {
    const anchor = m.at?.anchor;
    const baseDate = dateFor(anchor, startDate, goLiveDate, endDate, m.at?.pct);
    const phase = m.phase ? (phaseKeyToId.get(String(m.phase)) ?? null) : null;
    return {
      id: `M-${pad(i + 1)}`, label: String(m.label), kind: m.kind || 'other', phase,
      baseDate, forecastDate: m.forecastDate ?? null, actualDate: null,
      status: m.status || 'planned', approver: m.approver || null,
      criteria: Array.isArray(m.criteria) ? m.criteria.map(String) : []
    };
  });

  const wricef = (Array.isArray(answers.wricef) ? answers.wricef : []).map((w, i) => {
    const obj = {
      id: `WRICEF-${pad(i + 1, 3)}`, kind: String(w?.kind ?? '').trim().toUpperCase(),
      title: String(w?.title ?? '').trim(), module: canonModule(w?.module),
      owner: w?.owner ? String(w.owner) : null, stage: w?.stage ? String(w.stage) : null,
      objects: Array.isArray(w?.objects) ? w.objects.map(String) : [], due: w?.due ? String(w.due) : null
    };
    return obj;
  });

  const risks = (Array.isArray(answers.risks) ? answers.risks : []).map((r, i) => ({
    id: `R-${pad(i + 1, 3)}`, text: String(r?.text ?? '').trim(), impact: String(r?.impact ?? 'M').toUpperCase(),
    owner: r?.owner ? String(r.owner) : null, due: r?.due ? String(r.due) : null, status: String(r?.status ?? 'open')
  }));

  const decisions = (Array.isArray(answers.decisions) ? answers.decisions : []).map((d, i) => ({
    id: `DC-${pad(i + 1, 3)}`, text: String(d?.text ?? '').trim(),
    owner: d?.owner ? String(d.owner) : null, due: d?.due ? String(d.due) : null,
    status: String(d?.status ?? 'open'), decidedDate: d?.decidedDate ? String(d.decidedDate) : null,
    note: d?.note ? String(d.note) : null
  }));

  const kpis = (Array.isArray(answers.kpis) ? answers.kpis : []).map((k, i) => ({
    id: `KPI-${pad(i + 1, 3)}`, label: String(k?.label ?? '').trim(), group: k?.group ? String(k.group) : null,
    target: k?.target ?? null, current: k?.current ?? null, unit: k?.unit ? String(k.unit) : null
  }));

  const model = {
    schemaVersion: 1, kind: 'sap-project', code, name, type, language, system, industry,
    businessCountries: businessCountries.map(String), modules, startDate, goLiveDate, endDate,
    team, workstreams, wbs, milestones, wricef, kpis, risks, decisions,
    meta: { createdBy: 'sap-agent-pack', toolVersion: '0.8.0', createdAt, updatedAt: createdAt }
  };
  return model;
}

export function validateProjectModel(model) {
  const errors = [];
  const warnings = [];
  const err = (code, path, message) => errors.push({ code, path, message });
  const warn = (code, path, message) => warnings.push({ code, path, message });
  if (!isObj(model)) { err('INVALID_MODEL', '$', '模型必须是对象'); return { valid: false, errors, warnings }; }
  if (model.schemaVersion !== 1) err('UNSUPPORTED_SCHEMA', '$.schemaVersion', 'schemaVersion 必须为 1');
  if (model.kind !== 'sap-project') err('INVALID_KIND', '$.kind', 'kind 必须为 sap-project');
  if (!CODE_RE.test(String(model.code ?? ''))) err('INVALID_CODE', '$.code', '项目代码格式无效');
  if (!nonEmptyString(model.name)) err('INVALID_NAME', '$.name', '项目名称不能为空');
  if (!PROJECT_TYPES.includes(model.type)) err('INVALID_TYPE', '$.type', `项目类型必须是 ${PROJECT_TYPES.join('/')}`);
  if (!nonEmptyString(model.language)) err('INVALID_LANGUAGE', '$.language', 'language 不能为空');
  for (const key of ['startDate', 'goLiveDate', 'endDate']) {
    if (!isIsoDate(model[key])) err('INVALID_DATE', `$.${key}`, `${key} 须为有效 YYYY-MM-DD`);
  }
  if (isIsoDate(model.startDate) && isIsoDate(model.goLiveDate) && model.startDate > model.goLiveDate) err('INVALID_DATE_ORDER', '$.startDate', '开始日期不能晚于上线日期');
  if (isIsoDate(model.goLiveDate) && isIsoDate(model.endDate) && model.goLiveDate > model.endDate) err('INVALID_DATE_ORDER', '$.endDate', '结束日期不能早于上线日期');
  if (!Array.isArray(model.modules) || model.modules.length === 0) err('INVALID_MODULES', '$.modules', '至少需要一个模块');
  const moduleSet = new Set(Array.isArray(model.modules) ? model.modules : []);
  if (moduleSet.size !== (Array.isArray(model.modules) ? model.modules.length : 0)) err('DUPLICATE_MODULE', '$.modules', '模块列表存在重复');
  if (!Array.isArray(model.businessCountries)) err('INVALID_COUNTRIES', '$.businessCountries', 'businessCountries 必须是数组');

  const wsCodes = new Set();
  if (!Array.isArray(model.workstreams) || model.workstreams.length === 0) err('EMPTY_WORKSTREAMS', '$.workstreams', '至少需要一个工作流');
  (Array.isArray(model.workstreams) ? model.workstreams : []).forEach((w, i) => {
    const p = `$.workstreams[${i}]`;
    if (!isObj(w) || !nonEmptyString(w.code)) { err('INVALID_WORKSTREAM', p, '工作流需要 code'); return; }
    if (wsCodes.has(w.code)) err('DUPLICATE_WORKSTREAM', `${p}.code`, `工作流代码重复: ${w.code}`);
    wsCodes.add(w.code);
    if (!nonEmptyString(w.label)) err('INVALID_WORKSTREAM', `${p}.label`, '工作流需要名称');
    if (!['module', 'cross'].includes(w.kind)) err('INVALID_WORKSTREAM', `${p}.kind`, '工作流 kind 须为 module 或 cross');
  });
  for (const m of moduleSet) if (!wsCodes.has(m)) err('MISSING_MODULE_WORKSTREAM', '$.workstreams', `模块 ${m} 缺少对应工作流`);

  const teamIds = new Set();
  if (!Array.isArray(model.team)) err('INVALID_TEAM', '$.team', 'team 必须是数组');
  (Array.isArray(model.team) ? model.team : []).forEach((m, i) => {
    const p = `$.team[${i}]`;
    if (!isObj(m)) { err('INVALID_MEMBER', p, '团队成员必须是对象'); return; }
    if (!nonEmptyString(m.id) || !ID_RE.test(m.id)) err('INVALID_MEMBER_ID', `${p}.id`, '成员 id 无效');
    else if (teamIds.has(m.id)) err('DUPLICATE_MEMBER_ID', `${p}.id`, `成员 id 重复: ${m.id}`); else teamIds.add(m.id);
    if (!nonEmptyString(m.name)) err('INVALID_MEMBER_NAME', `${p}.name`, '成员姓名不能为空');
    if (!TEAM_ROLES.includes(m.role)) err('INVALID_MEMBER_ROLE', `${p}.role`, `未知角色: ${m.role}`);
    if (m.from !== undefined && m.from !== null && !isIsoDate(m.from)) err('INVALID_DATE', `${p}.from`, 'from 须为有效 YYYY-MM-DD');
    if (m.to !== undefined && m.to !== null && !isIsoDate(m.to)) err('INVALID_DATE', `${p}.to`, 'to 须为有效 YYYY-MM-DD');
    if (isIsoDate(m.from) && isIsoDate(m.to) && m.from > m.to) err('INVALID_DATE_ORDER', `${p}.from`, '成员开始日期不能晚于结束日期');
  });
  if (Array.isArray(model.team)) {
    if (model.team.length === 0) warn('EMPTY_TEAM', '$.team', '尚未录入项目团队成员');
    if (!model.team.some((m) => m.role === 'pm' || m.role === 'pmo')) warn('NO_PM_OR_PMO', '$.team', '团队中尚未指定 PM 或 PMO');
  }

  const wbsIds = new Set();
  if (!Array.isArray(model.wbs) || model.wbs.length === 0) err('EMPTY_WBS', '$.wbs', '至少需要一项 WBS 任务或阶段');
  const wbsList = Array.isArray(model.wbs) ? model.wbs : [];
  wbsList.forEach((w, i) => {
    const p = `$.wbs[${i}]`;
    if (!isObj(w)) { err('INVALID_WBS', p, 'WBS 项必须是对象'); return; }
    if (!nonEmptyString(w.id) || !ID_RE.test(w.id)) err('INVALID_WBS_ID', `${p}.id`, 'WBS id 无效');
    else if (wbsIds.has(w.id)) err('DUPLICATE_WBS_ID', `${p}.id`, `WBS id 重复: ${w.id}`); else wbsIds.add(w.id);
    if (!nonEmptyString(w.label)) err('INVALID_WBS_LABEL', `${p}.label`, 'WBS 名称不能为空');
    if (w.parent !== null && w.parent !== undefined && !nonEmptyString(w.parent)) err('INVALID_WBS_PARENT', `${p}.parent`, 'parent 须为 null 或 WBS id');
    if (!wsCodes.has(w.workstream)) err('INVALID_WBS_WORKSTREAM', `${p}.workstream`, `未知工作流: ${w.workstream}`);
    if (!isIsoDate(w.start) || !isIsoDate(w.end)) err('INVALID_DATE', p, 'WBS 起止日期须为有效 YYYY-MM-DD');
    else if (w.start > w.end) err('INVALID_DATE_ORDER', `${p}.start`, 'WBS 开始日期不能晚于结束日期');
    if (!Number.isInteger(w.progress) || w.progress < 0 || w.progress > 100) err('INVALID_PROGRESS', `${p}.progress`, 'progress 须为 0–100 的整数');
    if (!WBS_STATUSES.includes(w.status)) err('INVALID_WBS_STATUS', `${p}.status`, `未知 WBS 状态: ${w.status}`);
    if (w.owner !== null && w.owner !== undefined && typeof w.owner !== 'string') err('INVALID_WBS_OWNER', `${p}.owner`, 'owner 须为字符串或 null');
  });
  wbsList.forEach((w, i) => {
    if (isObj(w) && w.parent !== null && w.parent !== undefined && !wbsIds.has(w.parent)) err('MISSING_WBS_PARENT', `$.wbs[${i}].parent`, `找不到父项: ${w.parent}`);
  });
  for (const w of wbsList) {
    if (!isObj(w) || !wbsIds.has(w.id)) continue;
    const seen = new Set();
    let cur = w;
    while (cur && cur.parent !== null && cur.parent !== undefined) {
      if (seen.has(cur.id)) { err('WBS_CYCLE', '$.wbs', `WBS 存在循环父子关系: ${w.id}`); break; }
      seen.add(cur.id);
      cur = wbsList.find((x) => isObj(x) && x.id === cur.parent);
    }
  }
  const withChildren = new Set(wbsList.filter((w) => isObj(w) && w.parent !== null && w.parent !== undefined).map((w) => w.parent));
  const unassigned = wbsList.filter((w) => isObj(w) && !withChildren.has(w.id) && !nonEmptyString(w.owner));
  if (unassigned.length > 0) warn('UNASSIGNED_WBS_OWNER', '$.wbs', `${unassigned.length} 项叶子任务尚未分配负责人`, { taskIds: unassigned.map((w) => w.id) });
  if (wbsList.length > 0 && !wbsList.some((w) => isObj(w) && (w.parent === null || w.parent === undefined))) err('MISSING_WBS_PHASE', '$.wbs', '至少需要一个顶层阶段');

  const msIds = new Set();
  if (!Array.isArray(model.milestones) || model.milestones.length === 0) err('EMPTY_MILESTONES', '$.milestones', '至少需要一个里程碑');
  (Array.isArray(model.milestones) ? model.milestones : []).forEach((m, i) => {
    const p = `$.milestones[${i}]`;
    if (!isObj(m)) { err('INVALID_MILESTONE', p, '里程碑必须是对象'); return; }
    if (!nonEmptyString(m.id) || !ID_RE.test(m.id)) err('INVALID_MILESTONE_ID', `${p}.id`, '里程碑 id 无效');
    else if (msIds.has(m.id)) err('DUPLICATE_MILESTONE_ID', `${p}.id`, `里程碑 id 重复: ${m.id}`); else msIds.add(m.id);
    if (!nonEmptyString(m.label)) err('INVALID_MILESTONE_LABEL', `${p}.label`, '里程碑名称不能为空');
    if (!MILESTONE_KINDS.includes(m.kind)) err('INVALID_MILESTONE_KIND', `${p}.kind`, `未知里程碑类型: ${m.kind}`);
    if (!MILESTONE_STATUSES.includes(m.status)) err('INVALID_MILESTONE_STATUS', `${p}.status`, `未知里程碑状态: ${m.status}`);
    if (!isIsoDate(m.baseDate)) err('INVALID_DATE', `${p}.baseDate`, 'baseDate 须为有效 YYYY-MM-DD');
    for (const k of ['forecastDate', 'actualDate']) {
      if (m[k] !== null && m[k] !== undefined && !isIsoDate(m[k])) err('INVALID_DATE', `${p}.${k}`, `${k} 须为有效 YYYY-MM-DD 或 null`);
    }
    if (m.phase !== null && m.phase !== undefined && !wbsIds.has(m.phase)) err('INVALID_MILESTONE_PHASE', `${p}.phase`, `找不到阶段: ${m.phase}`);
    if (!Array.isArray(m.criteria) || m.criteria.some((c) => typeof c !== 'string')) err('INVALID_CRITERIA', `${p}.criteria`, 'criteria 须为字符串数组');
    if (['passed', 'conditional', 'failed'].includes(m.status) && !m.actualDate) warn('MILESTONE_WITHOUT_ACTUAL', p, '已判定里程碑缺少 actualDate');
  });

  const checkUnique = (items, prefix, label) => {
    if (items === undefined) return;
    if (!Array.isArray(items)) { err(`INVALID_${prefix}`, `$.${prefix.toLowerCase()}`, `${label} 必须是数组`); return; }
    const ids = new Set();
    items.forEach((it, i) => {
      const p = `$.${prefix.toLowerCase()}[${i}]`;
      if (!isObj(it)) { err(`INVALID_${prefix}`, p, `${label}项必须是对象`); return; }
      if (!nonEmptyString(it.id)) err(`INVALID_${prefix}_ID`, `${p}.id`, `${label}需要 id`);
      else if (ids.has(it.id)) err(`DUPLICATE_${prefix}_ID`, `${p}.id`, `${label} id 重复: ${it.id}`); else ids.add(it.id);
    });
  };
  checkUnique(model.wricef, 'WRICEF', 'WRICEF');
  if (Array.isArray(model.wricef)) model.wricef.forEach((w, i) => {
    const p = `$.wricef[${i}]`;
    if (!isObj(w)) return;
    if (!WRICEF_KINDS.includes(w.kind)) err('INVALID_WRICEF_KIND', `${p}.kind`, `WRICEF 类型须为 ${WRICEF_KINDS.join('/')}`);
    if (!nonEmptyString(w.title)) err('INVALID_WRICEF_TITLE', `${p}.title`, 'WRICEF 标题不能为空');
    if (!moduleSet.has(w.module)) err('INVALID_WRICEF_MODULE', `${p}.module`, `模块 ${w.module} 不在项目模块列表中`);
    if (w.due !== null && w.due !== undefined && !isIsoDate(w.due)) err('INVALID_DATE', `${p}.due`, 'due 须为有效 YYYY-MM-DD 或 null');
    if (!Array.isArray(w.objects || []) || (w.objects || []).some((o) => typeof o !== 'string')) err('INVALID_WRICEF_OBJECTS', `${p}.objects`, 'objects 须为字符串数组');
  });
  checkUnique(model.kpis, 'KPI', 'KPI');
  if (Array.isArray(model.kpis)) model.kpis.forEach((k, i) => { if (isObj(k) && !nonEmptyString(k.label)) err('INVALID_KPI_LABEL', `$.kpis[${i}].label`, 'KPI 名称不能为空'); });
  checkUnique(model.risks, 'RISK', '风险');
  if (Array.isArray(model.risks)) model.risks.forEach((r, i) => {
    const p = `$.risks[${i}]`; if (!isObj(r)) return;
    if (!nonEmptyString(r.text)) err('INVALID_RISK_TEXT', `${p}.text`, '风险描述不能为空');
    if (!RISK_IMPACTS.includes(r.impact)) err('INVALID_RISK_IMPACT', `${p}.impact`, 'impact 须为 H/M/L');
    if (!RISK_STATUSES.includes(r.status)) err('INVALID_RISK_STATUS', `${p}.status`, 'status 须为 open/closed');
    if (r.due !== null && r.due !== undefined && !isIsoDate(r.due)) err('INVALID_DATE', `${p}.due`, 'due 须为有效 YYYY-MM-DD 或 null');
  });
  checkUnique(model.decisions, 'DECISION', '待决事项');
  if (Array.isArray(model.decisions)) model.decisions.forEach((d, i) => {
    const p = `$.decisions[${i}]`; if (!isObj(d)) return;
    if (!nonEmptyString(d.text)) err('INVALID_DECISION_TEXT', `${p}.text`, '待决事项描述不能为空');
    if (!DECISION_STATUSES.includes(d.status)) err('INVALID_DECISION_STATUS', `${p}.status`, 'status 须为 open/decided');
    if (d.due !== null && d.due !== undefined && !isIsoDate(d.due)) err('INVALID_DATE', `${p}.due`, 'due 须为有效 YYYY-MM-DD 或 null');
    if (d.decidedDate !== null && d.decidedDate !== undefined && !isIsoDate(d.decidedDate)) err('INVALID_DATE', `${p}.decidedDate`, 'decidedDate 须为有效 YYYY-MM-DD 或 null');
  });
  if (Array.isArray(model.wricef) && model.wricef.length === 0) warn('NO_WRICEF', '$.wricef', '尚未录入 WRICEF 清单');
  return { valid: errors.length === 0, errors, warnings };
}

export function summarizeProject(model, { asOf = null } = {}) {
  const wbs = Array.isArray(model.wbs) ? model.wbs : [];
  const milestones = Array.isArray(model.milestones) ? model.milestones : [];
  const team = Array.isArray(model.team) ? model.team : [];
  const wricef = Array.isArray(model.wricef) ? model.wricef : [];
  const risks = Array.isArray(model.risks) ? model.risks : [];
  const decisions = Array.isArray(model.decisions) ? model.decisions : [];
  const children = new Set(wbs.filter((w) => w.parent !== null && w.parent !== undefined).map((w) => w.parent));
  const leaves = wbs.filter((w) => !children.has(w.id));
  const progress = leaves.length === 0 ? 0 : Math.round(leaves.reduce((sum, w) => sum + (Number(w.progress) || 0), 0) / leaves.length);
  const passed = milestones.filter((m) => m.status === 'passed').length;
  const sortedMs = [...milestones].sort((a, b) => String(a.baseDate).localeCompare(String(b.baseDate)));
  const next = sortedMs.find((m) => m.status === 'planned' || m.status === 'conditional' || m.status === 'failed') || null;
  const today = asOf || new Date().toISOString().slice(0, 10);
  const overdueMilestones = sortedMs.filter((m) => (m.status === 'planned' || m.status === 'conditional') && m.baseDate < today);
  const openRisks = risks.filter((r) => r.status === 'open');
  const highOpenRisks = openRisks.filter((r) => r.impact === 'H');
  const highRisksOverdue = highOpenRisks.filter((r) => r.due && r.due < today);
  const overdueDecisions = decisions.filter((d) => d.status === 'open' && d.due && d.due < today);
  const openDecisions = decisions.filter((d) => d.status === 'open');
  const reasons = [];
  if (milestones.some((m) => m.status === 'failed')) reasons.push('milestone_failed');
  if (highRisksOverdue.length > 0) reasons.push('high_risk_due');
  if (milestones.some((m) => m.status === 'conditional')) reasons.push('conditional_milestone');
  if (overdueMilestones.length > 0) reasons.push('overdue_milestone');
  if (highOpenRisks.length > 0) reasons.push('high_risk_open');
  if (overdueDecisions.length > 0 && !reasons.includes('decision_due')) reasons.push('decision_due');
  const red = milestones.some((m) => m.status === 'failed') || highRisksOverdue.length > 0;
  const amber = milestones.some((m) => m.status === 'conditional') || overdueMilestones.length > 0 || highOpenRisks.length > 0 || overdueDecisions.length > 0;
  const health = red ? 'red' : amber ? 'amber' : 'green';
  const unassigned = leaves.filter((w) => !nonEmptyString(w.owner));
  const wricefByKind = Object.fromEntries(WRICEF_KINDS.map((k) => [k, 0]));
  for (const w of wricef) if (w.kind in wricefByKind) wricefByKind[w.kind] += 1;
  const daysToGoLive = isIsoDate(model.goLiveDate) ? diffDays(today, model.goLiveDate) : null;
  return {
    asOf: today, progress, passedMilestones: passed, totalMilestones: milestones.length, nextMilestone: next,
    overdueMilestones: overdueMilestones.map((m) => m.id), health, healthReasons: [...new Set(reasons)],
    daysToGoLive, openRisks: openRisks.length, highOpenRisks: highOpenRisks.length,
    openDecisions: openDecisions.length, risks, decisions, wricefCount: wricef.length, wricefByKind,
    teamCount: team.length, leafCount: leaves.length, unassignedCount: unassigned.length,
    unassignedTaskIds: unassigned.map((w) => w.id), today
  };
}
