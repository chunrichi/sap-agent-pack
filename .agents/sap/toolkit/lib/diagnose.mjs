import { CliError } from './report-cli.mjs';
import { isIsoDate } from './fsutil.mjs';

function fail(message) { throw new CliError('INVALID_SNAPSHOT', message); }
function reqStr(v, where) { if (typeof v !== 'string' || !v.trim()) fail(`${where} 必须是非空字符串`); return v.trim(); }
function optStr(v) { return v === undefined || v === null || v === '' ? null : String(v); }
const KINDS = ['dump', 'job_failure', 'idoc_error'];
const norm = (s) => String(s || '').toUpperCase().replace(/=+$/g, '').replace(/\./g, '/');

function cleanLine(raw) {
  if (raw.startsWith('*')) return ''; let inStr = false; let out = '';
  for (let i = 0; i < raw.length; i++) { const ch = raw[i]; if (ch === "'") { if (inStr && raw[i + 1] === "'") { out += "''"; i++; continue; } inStr = !inStr; out += ch; } else if (ch === '"' && !inStr) break; else out += ch; }
  return out.trimEnd();
}

export function analyzeDiagnoseSnapshot(snapshot) {
  const inc = snapshot.incident; if (!inc || typeof inc !== 'object' || Array.isArray(inc)) fail('incident 必须是对象');
  const title = reqStr(inc.title, 'incident.title'); const kind = reqStr(inc.kind, 'incident.kind'); if (!KINDS.includes(kind)) fail(`incident.kind 必须是 ${KINDS.join('/')}`);
  const symptom = reqStr(inc.symptom, 'incident.symptom'); const occurredAt = reqStr(inc.occurredAt, 'incident.occurredAt'); if (!isIsoDate(occurredAt.slice(0, 10))) fail('incident.occurredAt 必须包含 YYYY-MM-DD 日期');
  const subject = inc.subject; if (!subject || typeof subject !== 'object' || Array.isArray(subject)) fail('incident.subject 必须是对象');
  if (kind === 'dump') { reqStr(subject.runtimeError, 'incident.subject.runtimeError'); if (subject.line !== undefined && (!Number.isInteger(subject.line) || subject.line < 1)) fail('incident.subject.line 必须是正整数'); }
  if (kind === 'job_failure') reqStr(subject.jobName, 'incident.subject.jobName');
  if (kind === 'idoc_error') { reqStr(subject.messageType, 'incident.subject.messageType'); reqStr(subject.idocStatus || subject.status, 'incident.subject.idocStatus'); }
  if (subject.lastKnownGoodAt && !isIsoDate(String(subject.lastKnownGoodAt).slice(0, 10))) fail('incident.subject.lastKnownGoodAt 必须包含 YYYY-MM-DD 日期');
  const ev = snapshot.evidence || {}; if (typeof ev !== 'object' || Array.isArray(ev)) fail('evidence 必须是对象');
  const sources = ev.sources === undefined ? [] : ev.sources; if (!Array.isArray(sources)) fail('evidence.sources 必须是数组');
  const cleanSources = sources.map((s, i) => { const w = `evidence.sources[${i}]`; if (!s || typeof s !== 'object') fail(`${w} 必须是对象`); return { name: reqStr(s.name, `${w}.name`), type: optStr(s.type), role: optStr(s.role), source: reqStr(s.source, `${w}.source`) }; });
  const changes = ev.recentChanges === undefined ? [] : ev.recentChanges; if (!Array.isArray(changes)) fail('evidence.recentChanges 必须是数组');
  const cleanChanges = changes.map((c, i) => { const w = `evidence.recentChanges[${i}]`; if (!c || typeof c !== 'object') fail(`${w} 必须是对象`); const request = reqStr(c.request, `${w}.request`); const changedAt = reqStr(c.changedAt, `${w}.changedAt`); if (!isIsoDate(changedAt.slice(0, 10))) fail(`${w}.changedAt 必须包含 YYYY-MM-DD 日期`); if (!Array.isArray(c.objects) || c.objects.length === 0) fail(`${w}.objects 必须是非空数组`); const objects = c.objects.map((o, j) => ({ type: reqStr(o.type, `${w}.objects[${j}].type`), name: reqStr(o.name, `${w}.objects[${j}].name`) })); return { request, changedAt, description: optStr(c.description), objects }; });
  return { title, kind, symptom, occurredAt, subject, sources: cleanSources, recentChanges: cleanChanges };
}

const DIV_ZERO = /^(?:COMPUTE_INT_ZERODIVIDE|BCD_ZERODIVIDE|DIVISION_BY_ZERO|COMPUTE_BCD_ZERODIVIDE)$/i;
const MEMORY = /^(?:TSV_TNEW_PAGE_ALLOC_FAILED|SYSTEM_NO_ROLL|SYSTEM_NO_PAGING|MEMORY_NO_MORE_PAGING|PAGING_ERROR)$/i;
const DB = /^(?:DBIF_|SQL_|OPEN_SQL_|DBSQL_)/i;
const REFERENCE = /(?:GETWA_NOT_ASSIGNED|DEREFERENCE|FIELD_SYMBOL|UNASSIGNED)/i;

function sourceMatches(source, subj) {
  const n = norm(source.name); const p = norm(subj.program); const inc = norm(subj.include);
  return Boolean((p && (n === p || n.startsWith(p))) || (inc && (n === inc || inc.startsWith(n))));
}
function matchedChanges(change, subj) {
  const keys = [norm(subj.program), norm(subj.include)].filter(Boolean);
  for (const o of change.objects) { const name = norm(o.name); if (keys.some((k) => name === k || name.startsWith(k) || k.startsWith(name))) return true; if (subj.messageType && name.includes(norm(subj.messageType))) return true; }
  return false;
}

export function buildDiagnoseReport(snapshot, { t }) {
  const inc = analyzeDiagnoseSnapshot(snapshot); const subj = inc.subject;
  const candidates = []; const evidenceItems = []; const confLabel = (c) => t(`diagnose.confidence.${c}`); const confTone = (c) => ({ high: 'red', medium: 'amber', low: 'gray' }[c]);
  const add = (category, confidence, vars = {}, evidence = []) => { const id = `H-${String(candidates.length + 1).padStart(2, '0')}`; candidates.push({ id, category, confidence, title: t(`diagnose.candidates.${category}.title`, vars), summary: t(`diagnose.candidates.${category}.summary`, vars), verify: t(`diagnose.candidates.${category}.verify`), evidence }); };
  const matchSource = inc.sources.find((s) => sourceMatches(s, subj)) || null;
  let snippetInfo = null; let codeLines = [];
  if (matchSource) {
    const rawLines = matchSource.source.replace(/\r\n?/g, '\n').split('\n'); const cleaned = rawLines.map(cleanLine);
    const ln = Number.isInteger(subj.line) ? Math.min(Math.max(subj.line, 1), rawLines.length) : null;
    const start = ln ? Math.max(1, ln - 2) : 1; const end = ln ? Math.min(rawLines.length, ln + 2) : Math.min(rawLines.length, 8);
    codeLines = rawLines.slice(start - 1, end).map((_, k) => `${String(start + k).padStart(3, ' ')}  ${rawLines[start - 1 + k]}`);
    snippetInfo = { name: matchSource.name, line: ln, code: codeLines.join('\n') };
    evidenceItems.push({ title: t('diagnose.evidence.sourceTitle', { name: matchSource.name }), body: ln ? t('diagnose.evidence.sourceAround', { line: ln }) : t('diagnose.evidence.sourceHead'), code: snippetInfo.code });
  }
  const findInSource = (re) => { if (!matchSource) return []; const rawLines = matchSource.source.replace(/\r\n?/g, '\n').split('\n'); const out = []; rawLines.forEach((raw, i) => { const c = cleanLine(raw); if (c && re.test(c)) out.push(`${matchSource.name}:${i + 1} ${c.trim().slice(0, 170)}`); }); return out; };
  const nearbyHas = (re) => { if (!matchSource) return false; const rawLines = matchSource.source.replace(/\r\n?/g, '\n').split('\n'); const ln = Number.isInteger(subj.line) ? Math.min(Math.max(subj.line, 1), rawLines.length) : 1; const radius = Number.isInteger(subj.line) ? 3 : rawLines.length; return rawLines.slice(Math.max(0, ln - radius), Math.min(rawLines.length, ln + radius - 1)).some((r) => re.test(cleanLine(r))); };
  const err = subj.runtimeError || subj.errorText || '';
  if (inc.kind === 'dump') {
    if (DIV_ZERO.test(err)) {
      const hit = nearbyHas(/\bDIVIDE\b|\//);
      add('dumpArithmeticZero', hit ? 'high' : 'medium', { error: err }, hit ? [t('diagnose.evidence.divideNear')] : [t('diagnose.evidence.noDivideNear')]);
    } else if (MEMORY.test(err)) {
      const risky = findInSource(/\bSELECT\s+\*|\bSELECT\b[^;]*\bFROM\b(?![^;]*\bWHERE\b)|\bFOR\s+ALL\s+ENTRIES\b/i);
      add('dumpMemory', 'medium', { error: err }, risky.slice(0, 4).length ? risky.slice(0, 4) : [t('diagnose.evidence.memoryGeneric')]);
    } else if (DB.test(err)) {
      const dbLines = findInSource(/\bSELECT\b|\bOPEN\s+SQL\b|\bEXEC\s+SQL\b/i); add('dumpDatabase', 'medium', { error: err }, dbLines.slice(0, 4).length ? dbLines.slice(0, 4) : [t('diagnose.evidence.dbGeneric')]);
    } else if (REFERENCE.test(err)) {
      const lines = findInSource(/\bREAD\s+TABLE\b|\bASSIGN\b|\bFIELD-SYMBOLS\b/i); add('dumpReference', 'medium', { error: err }, lines.slice(0, 4).length ? lines.slice(0, 4) : [t('diagnose.evidence.refGeneric')]);
    } else {
      add('dumpGeneric', 'low', { error: err }, [t('diagnose.evidence.unmappedRuntime')]);
    }
  } else {
    const textRules = [ ['lock', /\b(?:lock|locked|enqueue|deadlock)\b|锁定|死锁|锁冲突|被锁|加锁|队列锁/i], ['timeout', /\b(?:timeout|timed out|time out)\b|超时/i], ['authorization', /\b(?:authori[sz]ation|auth)\b|权限|授权/i], ['missingData', /\b(?:not found|does not exist|not maintained|missing)\b|未找到|不存在|未维护|缺失/i], ['syntax', /\b(?:syntax error|parse error|syntax)\b|语法错误/i] ];
    const matched = textRules.filter(([, re]) => re.test(err));
    for (const [category] of matched) add(`text_${category}`, 'medium', { error: err || t('diagnose.evidence.noErrorText') }, [t('diagnose.evidence.errorTextKeyword', { text: err })]);
    if (matched.length === 0) add(inc.kind === 'job_failure' ? 'jobGeneric' : 'idocGeneric', 'low', { text: err || t('diagnose.evidence.noErrorText') }, [t('diagnose.evidence.unmappedText')]);
  }
  const changesMatched = inc.recentChanges.filter((c) => matchedChanges(c, subj));
  for (const c of changesMatched) { const after = subj.lastKnownGoodAt && String(c.changedAt).slice(0, 10) > String(subj.lastKnownGoodAt).slice(0, 10) ? '1' : '0'; add('changeMatch', 'medium', { request: c.request, changedAt: c.changedAt, objects: c.objects.map((o) => `${o.type} ${o.name}`).join(', '), afterGood: after === '1' ? t('diagnose.evidence.afterLastGood') : t('diagnose.evidence.relativeUnknown') }, [t('diagnose.evidence.changeRecord', { request: c.request, changedAt: c.changedAt, objects: c.objects.map((o) => `${o.type} ${o.name}`).join(', ') })].concat(after === '1' ? [t('diagnose.evidence.changeAfterGood', { lastGood: subj.lastKnownGoodAt })] : [])); evidenceItems.push({ title: `${c.request} · ${c.description || t('diagnose.evidence.changeRecordShort')}`, badge: after === '1' ? t('diagnose.evidence.changedAfterGood') : null, body: t('diagnose.evidence.changeBody', { changedAt: c.changedAt, objects: c.objects.map((o) => `${o.type} ${o.name}`).join(', ') }) }); }
  const order = { high: 3, medium: 2, low: 1 }; candidates.sort((a, b) => order[b.confidence] - order[a.confidence]);
  const top = candidates[0];
  const tone = 'amber';
  const verdict = t(`diagnose.verdict.${top.confidence}`, { title: top.title });
  const facts = [
    [t('diagnose.facts.title'), inc.title], [t('diagnose.facts.kind'), t(`diagnose.kinds.${inc.kind}`)], [t('diagnose.facts.occurredAt'), inc.occurredAt], [t('diagnose.facts.symptom'), inc.symptom],
    ...(subj.runtimeError ? [[t('diagnose.facts.runtimeError'), subj.runtimeError]] : []), ...(subj.program ? [[t('diagnose.facts.program'), subj.program]] : []), ...(subj.include ? [[t('diagnose.facts.include'), subj.include]] : []), ...(subj.line ? [[t('diagnose.facts.line'), String(subj.line)]] : []),
    ...(subj.jobName ? [[t('diagnose.facts.jobName'), subj.jobName]] : []), ...(subj.jobStatus ? [[t('diagnose.facts.jobStatus'), subj.jobStatus]] : []), ...(subj.step ? [[t('diagnose.facts.step'), String(subj.step)]] : []),
    ...(subj.messageType ? [[t('diagnose.facts.messageType'), subj.messageType]] : []), ...((subj.idocStatus || subj.status) ? [[t('diagnose.facts.idocStatus'), String(subj.idocStatus || subj.status)]] : []), ...(subj.idocNumber ? [[t('diagnose.facts.idocNumber'), String(subj.idocNumber)]] : []),
    ...(subj.errorText ? [[t('diagnose.facts.errorText'), subj.errorText]] : []), ...(subj.lastKnownGoodAt ? [[t('diagnose.facts.lastKnownGoodAt'), subj.lastKnownGoodAt]] : []),
  ];
  const idRaw = snapshot.meta.id;
  return {
    kind: 'diagnose', id: `DG-${idRaw}`, title: t('diagnose.reportTitle'), subtitle: t('diagnose.subtitle', { title: inc.title, kind: t(`diagnose.kinds.${inc.kind}`) }), verdict, tone,
    summary: t('diagnose.summary', { count: candidates.length, changes: changesMatched.length, sources: inc.sources.length }),
    kpis: [{ label: t('diagnose.kpis.candidates'), value: String(candidates.length), note: t('diagnose.kpis.candidatesNote') }, { label: t('diagnose.kpis.topConfidence'), value: confLabel(top.confidence), note: top.title }, { label: t('diagnose.kpis.matchedChanges'), value: String(changesMatched.length), note: t('diagnose.kpis.matchedChangesNote') }, { label: t('diagnose.kpis.sources'), value: String(inc.sources.length), note: t('diagnose.kpis.sourcesNote') }],
    sections: [
      { id: 'facts', kind: 'table', title: t('diagnose.sections.facts.title'), description: t('diagnose.sections.facts.description'), emptyText: t('reports.shell.empty'), columns: [{ label: t('diagnose.columns.fact') }, { label: t('diagnose.columns.value') }], rows: facts }, 
      { id: 'hypotheses', kind: 'list', title: t('diagnose.sections.hypotheses.title'), description: t('diagnose.sections.hypotheses.description'), emptyText: t('diagnose.sections.hypotheses.empty'), items: candidates.map((c) => ({ title: `${c.id} · ${c.title}`, badge: `${t('diagnose.columns.confidence')}: ${confLabel(c.confidence)}`, tone: confTone(c.confidence), body: c.summary, meta: [{ label: t('diagnose.columns.evidence'), value: c.evidence.join(' · ') || '—' }, { label: t('diagnose.columns.verify'), value: c.verify }] })) }, 
      { id: 'evidence', kind: 'list', title: t('diagnose.sections.evidence.title'), description: t('diagnose.sections.evidence.description'), emptyText: t('diagnose.sections.evidence.empty'), items: evidenceItems }, 
      { id: 'next', kind: 'paragraph', title: t('diagnose.sections.next.title'), description: t('diagnose.sections.next.description'), paragraphs: [t('diagnose.nextSteps.common'), t(`diagnose.nextSteps.${inc.kind}`)] }, 
    ],
    notices: [t('diagnose.notices.correlation'), t('diagnose.notices.scope'), t('diagnose.notices.staticSnippet'), t('diagnose.notices.privacy')],
    resultSummary: { incidentKind: inc.kind, candidateCount: candidates.length, top: { category: top.category, confidence: top.confidence, title: top.title }, confidenceCounts: candidates.reduce((acc, c) => { acc[c.confidence] = (acc[c.confidence] || 0) + 1; return acc; }, {}), matchedChanges: changesMatched.map((c) => c.request), sourcesExamined: inc.sources.length },
  };
}
