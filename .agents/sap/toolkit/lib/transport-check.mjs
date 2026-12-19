import { CliError } from './report-cli.mjs';

function fail(message) { throw new CliError('INVALID_SNAPSHOT', message); }
function requireObj(value, where) { if (!value || typeof value !== 'object' || Array.isArray(value)) fail(`${where} 必须是对象`); return value; }
function reqStr(value, where) { if (typeof value !== 'string' || !value.trim()) fail(`${where} 必须是非空字符串`); return value.trim(); }
function objKey(obj, where) { requireObj(obj, where); const type = reqStr(obj.type, `${where}.type`).toUpperCase(); const name = reqStr(obj.name, `${where}.name`); if (!/^[A-Z0-9_/]{2,30}$/.test(type)) fail(`${where}.type 非法: ${type}`); if (!/^[A-Za-z0-9_/]{1,60}$/.test(name)) fail(`${where}.name 非法: ${name}`); return { type, name, key: `${type}:${name.toUpperCase()}` }; }

export const TRANSPORT_RULES = [
  { id: 'TR001', severity: 'check' }, { id: 'TR002', severity: 'block' }, { id: 'TR003', severity: 'block' },
  { id: 'TR004', severity: 'check' }, { id: 'TR005', severity: 'block' }, { id: 'TR006', severity: 'check' },
  { id: 'TR007', severity: 'block' }, { id: 'TR008', severity: 'block' }, { id: 'TR009', severity: 'block' },
];

export function analyzeTransportSnapshot(snapshot) {
  if (!Array.isArray(snapshot.candidateRequests) || snapshot.candidateRequests.length === 0) fail('candidateRequests 必须是非空数组');
  const ids = new Set(); const requests = [];
  snapshot.candidateRequests.forEach((raw, i) => {
    const where = `candidateRequests[${i}]`; requireObj(raw, where);
    const id = reqStr(raw.id, `${where}.id`); if (!/^[A-Za-z0-9_./-]{2,64}$/.test(id)) fail(`${where}.id 非法`); if (ids.has(id.toUpperCase())) fail(`请求 id 重复: ${id}`); ids.add(id.toUpperCase());
    const status = raw.status === undefined ? 'open' : raw.status; if (status !== 'open' && status !== 'released') fail(`${where}.status 只能是 open 或 released`);
    if (!Array.isArray(raw.tasks) || raw.tasks.length === 0) fail(`${where}.tasks 必须是非空数组`);
    const objects = new Map(); const tasks = [];
    raw.tasks.forEach((task, j) => { const w = `${where}.tasks[${j}]`; requireObj(task, w); const tid = reqStr(task.id || `${id}-T${j + 1}`, `${w}.id`); const taskStatus = task.status === undefined ? 'open' : task.status; if (taskStatus !== 'open' && taskStatus !== 'released') fail(`${w}.status 只能是 open 或 released`); if (!Array.isArray(task.objects)) fail(`${w}.objects 必须是数组`); const taskObjects = task.objects.map((o, k) => { const p = `${w}.objects[${k}]`; const parsed = objKey(o, p); const pkg = o.package === undefined ? null : reqStr(o.package, `${p}.package`); const inactive = o.inactive === true; const localPackage = o.localPackage === true; const rec = { ...parsed, package: pkg, inactive, localPackage }; if (!objects.has(rec.key)) objects.set(rec.key, rec); return rec; }); tasks.push({ id: tid, status: taskStatus, objects: taskObjects }); });
    requests.push({ id, description: raw.description ? String(raw.description) : null, owner: raw.owner ? String(raw.owner) : null, status, tasks, objects: [...objects.values()] });
  });
  const inactiveSet = new Set((snapshot.inactiveObjects || []).map((o, i) => objKey(o, `inactiveObjects[${i}]`).key));
  const candidates = [];
  for (const req of requests) {
    const others = requests.filter((r) => r.id !== req.id && r.status === 'open');
    const objects = req.objects.map((obj) => ({
      ...obj,
      duplicateIn: others.filter((r) => r.objects.some((o) => o.key === obj.key)).map((r) => r.id),
      inactiveFlagged: inactiveSet.has(obj.key), isLocalPackage: obj.localPackage || (typeof obj.package === 'string' && obj.package.startsWith('$')),
    }));
    candidates.push({ ...req, objects });
  }
  const candidateIds = new Map(candidates.map((r) => [r.id, r]));
  const dependencies = (snapshot.dependencies || []).map((dep, i) => {
    const where = `dependencies[${i}]`; requireObj(dep, where); const object = objKey(dep.object, `${where}.object`); const uses = objKey(dep.uses, `${where}.uses`); if (typeof dep.released !== 'boolean') fail(`${where}.released 必须是 true 或 false`); if (object.key === uses.key) fail(`${where} 对象不能依赖自身`); return { object, uses, released: dep.released, usedInRequest: dep.usedInRequest ? String(dep.usedInRequest) : null, dependencyRequest: dep.dependencyRequest ? String(dep.dependencyRequest) : null }; });
  const rawTarget = snapshot.target;
  let target = { requested: false, status: 'not-requested', reason: null, overwrites: [], missingDependencies: [], rollbacks: [] };
  if (rawTarget !== undefined) {
    requireObj(rawTarget, 'target');
    if (rawTarget.requested !== undefined && typeof rawTarget.requested !== 'boolean') fail('target.requested 必须是布尔值');
    target.requested = rawTarget.requested === true;
    if (target.requested) {
      if (rawTarget.status !== 'read' && rawTarget.status !== 'unavailable') fail('target.requested=true 时 target.status 必须是 read 或 unavailable');
      target.status = rawTarget.status; target.reason = rawTarget.reason ? String(rawTarget.reason) : null;
      const lists = ['overwrites', 'missingDependencies', 'rollbacks'];
      for (const list of lists) {
        const items = rawTarget[list]; if (items === undefined) continue; if (!Array.isArray(items)) fail(`target.${list} 必须是数组`);
        target[list] = items.map((it, i) => { const w = `target.${list}[${i}]`; requireObj(it, w); const request = reqStr(it.request, `${w}.request`); if (!candidateIds.has(request)) fail(`${w}.request 指向不存在的候选请求: ${request}`); const object = objKey(it.object, `${w}.object`); return { request, object, detail: it.detail ? String(it.detail) : null }; });
      }
    } else if (rawTarget.status && rawTarget.status !== 'not-requested') fail('target.requested=false 时不应提供目标读取状态或结果');
  }
  return { requests: candidates, dependencies, target, inactiveObjectCount: inactiveSet.size };
}

export function buildTransportReport(snapshot, { t }) {
  const a = analyzeTransportSnapshot(snapshot);
  const rule = (id) => ({ title: t(`transportCheck.rules.${id}.title`), recommendation: t(`transportCheck.rules.${id}.recommendation`) });
  const sevLabel = (s) => s === 'block' ? t('reports.labels.blocked') : t('reports.labels.check');
  const sevTone = (s) => s === 'block' ? 'red' : 'amber';
  const results = [];
  for (const req of a.requests) {
    const findings = [];
    const add = (ruleId, evidence, evidenceLabel) => { const meta = rule(ruleId); const r = TRANSPORT_RULES.find((x) => x.id === ruleId); findings.push({ ruleId, severity: r.severity, request: req.id, evidenceLabel: evidenceLabel || '—', evidence: evidence || null, title: meta.title, recommendation: meta.recommendation }); };
    const openTasks = req.tasks.filter((x) => x.status !== 'released').map((x) => x.id);
    if (openTasks.length) add('TR001', openTasks.join(', '), t('transportCheck.columns.tasks'));
    for (const obj of req.objects) {
      if (obj.isLocalPackage) add('TR002', `${obj.type} ${obj.name}${obj.package ? ` · 包 ${obj.package}` : ''}`, t('transportCheck.columns.object'));
      if (obj.inactive || obj.inactiveFlagged) add('TR003', `${obj.type} ${obj.name}`, t('transportCheck.columns.object'));
      if (obj.duplicateIn.length) add('TR004', `${obj.type} ${obj.name} · 也出现在 ${obj.duplicateIn.join(', ')}`, t('transportCheck.columns.object'));
      for (const dep of a.dependencies.filter((d) => d.object.key === obj.key)) {
        if (!dep.released) add('TR005', `${obj.type} ${obj.name} → ${dep.uses.type} ${dep.uses.name}${dep.dependencyRequest ? ` · 依赖请求 ${dep.dependencyRequest}` : ''}`, t('transportCheck.columns.object'));
      }
    }
    if (a.target.requested) {
      if (a.target.status === 'unavailable') add('TR006', a.target.reason || t('transportCheck.noReason'), t('transportCheck.columns.target'));
      else {
        for (const it of a.target.overwrites.filter((x) => x.request === req.id)) add('TR007', `${it.object.type} ${it.object.name}${it.detail ? ` · ${it.detail}` : ''}`, t('transportCheck.columns.target'));
        for (const it of a.target.missingDependencies.filter((x) => x.request === req.id)) add('TR008', `${it.object.type} ${it.object.name}${it.detail ? ` · ${it.detail}` : ''}`, t('transportCheck.columns.target'));
        for (const it of a.target.rollbacks.filter((x) => x.request === req.id)) add('TR009', `${it.object.type} ${it.object.name}${it.detail ? ` · ${it.detail}` : ''}`, t('transportCheck.columns.target'));
      }
    }
    const blockCount = findings.filter((f) => f.severity === 'block').length; const checkCount = findings.filter((f) => f.severity === 'check').length;
    const verdict = blockCount > 0 ? 'blocked' : checkCount > 0 ? 'check' : 'ready';
    results.push({ ...req, findings, blockCount, checkCount, verdict });
  }
  const counts = { ready: results.filter((r) => r.verdict === 'ready').length, check: results.filter((r) => r.verdict === 'check').length, blocked: results.filter((r) => r.verdict === 'blocked').length };
  const findingsAll = results.flatMap((r) => r.findings);
  const blockFindings = findingsAll.filter((f) => f.severity === 'block').length; const checkFindings = findingsAll.length - blockFindings;
  const tone = counts.blocked > 0 ? 'red' : counts.check > 0 ? 'amber' : 'green';
  const verdictLabel = (v) => t(`transportCheck.verdicts.${v}`); const verdictTone = (v) => ({ ready: 'green', check: 'amber', blocked: 'red' }[v]);
  const verdict = counts.blocked > 0 ? t('transportCheck.verdict.blocked', { total: results.length, ready: counts.ready, check: counts.check, blocked: counts.blocked }) : counts.check > 0 ? t('transportCheck.verdict.check', { total: results.length, ready: counts.ready, check: counts.check }) : t('transportCheck.verdict.ready', { total: results.length });
  const targetSummary = !a.target.requested ? t('transportCheck.target.notRequested') : a.target.status === 'unavailable' ? t('transportCheck.target.unavailable', { reason: a.target.reason || t('transportCheck.noReason') }) : t('transportCheck.target.read', { overwrites: a.target.overwrites.length, missing: a.target.missingDependencies.length, rollbacks: a.target.rollbacks.length });
  const resultRows = results.map((r) => [{ text: r.id, mono: true }, { badge: verdictLabel(r.verdict), tone: verdictTone(r.verdict), sub: t('transportCheck.findingCounts', { block: r.blockCount, check: r.checkCount }) }, r.description || '—', r.owner || '—', String(r.objects.length), String(r.tasks.length), String(r.tasks.filter((x) => x.status !== 'released').length)]);
  const findingRows = findingsAll.map((f) => [{ badge: sevLabel(f.severity), tone: sevTone(f.severity) }, { text: `${f.ruleId} · ${f.title}`, mono: false }, { text: f.request, mono: true }, { text: f.evidence || '—', mono: true }, f.recommendation]);
  const objectRows = results.flatMap((r) => r.objects.map((o) => [{ text: r.id, mono: true }, { text: o.type, mono: true }, { text: o.name, mono: true }, o.package || '—', o.isLocalPackage ? { badge: t('transportCheck.localPackage'), tone: 'red' } : { badge: t('transportCheck.transportable'), tone: 'green' }, o.inactive || o.inactiveFlagged ? { badge: t('transportCheck.inactive'), tone: 'red' } : { badge: t('transportCheck.active'), tone: 'gray' }, o.duplicateIn.length ? o.duplicateIn.join(', ') : '—']));
  return {
    kind: 'transport-check', id: `TR-${snapshot.meta.id}`, title: t('transportCheck.reportTitle'), subtitle: t('transportCheck.subtitle'), verdict, tone,
    summary: t('transportCheck.summary', { total: results.length, ready: counts.ready, check: counts.check, blocked: counts.blocked, blockFindings, checkFindings }),
    kpis: [{ label: t('transportCheck.kpis.total'), value: String(results.length), note: t('transportCheck.kpis.totalNote') }, { label: verdictLabel('ready'), value: String(counts.ready), note: verdictLabel('ready') }, { label: verdictLabel('check'), value: String(counts.check), note: verdictLabel('check') }, { label: verdictLabel('blocked'), value: String(counts.blocked), note: verdictLabel('blocked') }, { label: t('transportCheck.kpis.target'), value: !a.target.requested ? '—' : a.target.status === 'read' ? t('transportCheck.read') : t('transportCheck.unavailable'), note: !a.target.requested ? t('transportCheck.target.notRequestedShort') : t('transportCheck.kpis.targetNote') }],
    sections: [
      { id: 'requests', kind: 'table', title: t('transportCheck.sections.requests.title'), description: t('transportCheck.sections.requests.description'), emptyText: t('reports.shell.empty'), columns: [{ label: t('transportCheck.columns.request') }, { label: t('transportCheck.columns.verdict') }, { label: t('transportCheck.columns.description') }, { label: t('transportCheck.columns.owner') }, { label: t('transportCheck.columns.objects') }, { label: t('transportCheck.columns.tasks') }, { label: t('transportCheck.columns.openTasks') }], rows: resultRows },
      { id: 'findings', kind: 'table', title: t('transportCheck.sections.findings.title'), description: t('transportCheck.sections.findings.description'), emptyText: t('transportCheck.sections.findings.empty'), columns: [{ label: t('transportCheck.columns.severity') }, { label: t('transportCheck.columns.rule') }, { label: t('transportCheck.columns.request') }, { label: t('transportCheck.columns.evidence') }, { label: t('transportCheck.columns.recommendation') }], rows: findingRows },
      { id: 'objects', kind: 'table', title: t('transportCheck.sections.objects.title'), description: t('transportCheck.sections.objects.description'), emptyText: t('reports.shell.empty'), columns: [{ label: t('transportCheck.columns.request') }, { label: t('transportCheck.columns.type') }, { label: t('transportCheck.columns.name') }, { label: t('transportCheck.columns.package') }, { label: t('transportCheck.columns.transportability') }, { label: t('transportCheck.columns.activation') }, { label: t('transportCheck.columns.alsoIn') }], rows: objectRows },
      { id: 'target', kind: 'paragraph', title: t('transportCheck.sections.target.title'), description: t('transportCheck.sections.target.description'), paragraphs: [targetSummary, a.dependencies.length ? t('transportCheck.dependenciesSummary', { count: a.dependencies.length }) : t('transportCheck.noDependencies'), t('transportCheck.targetReadBoundary')] },
    ],
    notices: [t('transportCheck.notices.readOnly'), t('transportCheck.notices.snapshotScope'), t('transportCheck.notices.rules'), t('transportCheck.notices.targetHint')],
    resultSummary: { counts, findings: { block: blockFindings, check: checkFindings, total: findingsAll.length }, target: { requested: a.target.requested, status: a.target.status }, requests: results.length },
  };
}
