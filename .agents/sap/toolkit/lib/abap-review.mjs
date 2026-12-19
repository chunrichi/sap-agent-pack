import { CliError } from './report-cli.mjs';

function fail(code, message) { throw new CliError(code, message); }

function stripLine(raw) {
  if (raw.startsWith('*')) return '';
  let inStr = false; let out = '';
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === "'") { if (inStr && raw[i + 1] === "'") { out += "''"; i++; continue; } inStr = !inStr; out += ch; }
    else if (ch === '"' && !inStr) break;
    else out += ch;
  }
  return out.replace(/\s+$/, '');
}

const RULES = {
  namespace: { id: 'AR001', severity: 'info' },
  selectStar: { id: 'AR002', severity: 'medium' },
  unboundedSelect: { id: 'AR003', severity: 'medium' },
  hardcodedClient: { id: 'AR004', severity: 'high' },
  readTableSubrc: { id: 'AR005', severity: 'medium' },
  authorityCheck: { id: 'AR006', severity: 'medium' },
  tablesDeclaration: { id: 'AR007', severity: 'low' },
  hardcodedCredential: { id: 'AR008', severity: 'high' },
  hardcodedEndpoint: { id: 'AR009', severity: 'medium' },
  dbInLoop: { id: 'AR010', severity: 'medium' },
  forAllEntries: { id: 'AR011', severity: 'medium' },
};
export const ABAP_REVIEW_RULES = RULES;

export function analyzeAbapObjects(objects, { t }) {
  if (!Array.isArray(objects) || objects.length === 0) fail('INVALID_SNAPSHOT', 'objects 必须是非空数组');
  const seen = new Set(); const findings = []; const objectsAudit = [];
  const texts = (key) => ({ title: t(`abapReview.rules.${key}.title`), message: t(`abapReview.rules.${key}.message`), recommendation: t(`abapReview.rules.${key}.recommendation`) });
  const add = (ruleKey, obj, line, evidence) => {
    const r = RULES[ruleKey]; const copy = texts(ruleKey);
    findings.push({ id: `F-${String(findings.length + 1).padStart(3, '0')}`, ruleId: r.id, severity: r.severity, object: obj.name, objectType: obj.type, line: line ?? null, message: copy.message, recommendation: copy.recommendation, evidence: evidence ?? null, basis: 'static-text-heuristic' });
  };
  for (const [idx, rawObj] of objects.entries()) {
    const where = `objects[${idx}]`;
    if (!rawObj || typeof rawObj !== 'object' || Array.isArray(rawObj)) fail('INVALID_SNAPSHOT', `${where} 必须是对象`);
    const name = String(rawObj.name || '').trim();
    if (!/^[A-Za-z0-9_/]{1,60}$/.test(name)) fail('INVALID_SNAPSHOT', `${where}.name 缺失或含非法字符`);
    if (seen.has(name.toUpperCase())) fail('INVALID_SNAPSHOT', `对象名称重复: ${name}`); seen.add(name.toUpperCase());
    if (typeof rawObj.source !== 'string' || !rawObj.source.trim()) fail('INVALID_SNAPSHOT', `${where}(${name}).source 必须是非空字符串`);
    const obj = { name, type: String(rawObj.type || 'PROG').toUpperCase(), module: rawObj.module ? String(rawObj.module) : null, description: rawObj.description ? String(rawObj.description) : null };
    if (!/^[ZY]/i.test(name)) add('namespace', obj, null, null);
    const rawLines = rawObj.source.replace(/\r\n?/g, '\n').split('\n');
    const lines = rawLines.map(stripLine);
    const before = findings.length;
    for (let i = 0; i < lines.length; i++) {
      const code = lines[i]; const lineNo = i + 1; if (!code.trim()) continue;
      if (/\bSELECT\s+\*/i.test(code)) add('selectStar', obj, lineNo, code.trim());
      if (/\bSELECT\s+(?!SINGLE\b)[^;]*\bFROM\b/i.test(code) && !/\bWHERE\b/i.test(code) && !/\bUP\s+TO\s+\d+\s+ROWS\b/i.test(code) && !/\bSINGLE\b/i.test(code)) add('unboundedSelect', obj, lineNo, code.trim());
      if (/\b(?:MANDT|sy-mandt)\s*=\s*'[0-9]{3}'/i.test(code)) add('hardcodedClient', obj, lineNo, code.trim());
      if (/\bREAD\s+TABLE\b/i.test(code)) {
        const window = lines.slice(i + 1, i + 4).join('\n');
        if (!/\bsy-subrc\b/i.test(code) && !/\bsy-subrc\b/i.test(window)) add('readTableSubrc', obj, lineNo, code.trim());
      }
      if (/\bTABLES\s*:/i.test(code)) add('tablesDeclaration', obj, lineNo, code.trim());
      if (/\b[A-Za-z0-9_]*(?:PASSWORD|PWD|API_KEY|SECRET)[A-Za-z0-9_]*\)?\s*=\s*'/i.test(code)) add('hardcodedCredential', obj, lineNo, code.trim());
      if (/https?:\/\/[^\s'"]+/i.test(code)) add('hardcodedEndpoint', obj, lineNo, code.trim());
      if (/\bFOR\s+ALL\s+ENTRIES\b/i.test(code)) {
        const window = lines.slice(Math.max(0, i - 6), i).join('\n');
        if (!/\bIS\s+NOT\s+INITIAL\b/i.test(window) && !/\bIS\s+NOT\s+INITIAL\b/i.test(code)) add('forAllEntries', obj, lineNo, code.trim());
      }
    }
    const dataAccess = lines.findIndex((l) => /\b(?:SELECT\b|READ\s+TABLE\b|CALL\s+FUNCTION\b)/i.test(l));
    if (dataAccess >= 0 && !lines.some((l) => /\bAUTHORITY-CHECK\b/i.test(l))) add('authorityCheck', obj, dataAccess + 1, lines[dataAccess].trim());
    let loopDepth = 0;
    for (let i = 0; i < lines.length; i++) {
      const code = lines[i];
      if (/\bLOOP\s+AT\b/i.test(code)) loopDepth++;
      else if (loopDepth > 0 && /\b(?:SELECT|INSERT|UPDATE|DELETE|MODIFY)\b/i.test(code) && !/^\s*(?:"|\*)/.test(code)) add('dbInLoop', obj, i + 1, code.trim());
      if (/\bENDLOOP\b/i.test(code)) loopDepth = Math.max(0, loopDepth - 1);
    }
    objectsAudit.push({ ...obj, lines: rawLines.length, findingCount: findings.length - before });
  }
  const counts = { high: 0, medium: 0, low: 0, info: 0, total: findings.length };
  const byRule = {};
  for (const f of findings) { counts[f.severity]++; byRule[f.ruleId] = (byRule[f.ruleId] || 0) + 1; }
  return { findings, objects: objectsAudit, counts, byRule, rules: Object.entries(RULES).map(([key, r]) => ({ id: r.id, severity: r.severity, title: t(`abapReview.rules.${key}.title`), description: t(`abapReview.rules.${key}.message`) })) };
}

export function buildAbapReviewReport(snapshot, { t }) {
  const meta = snapshot.meta || {};
  const { findings, objects, counts, rules } = analyzeAbapObjects(snapshot.objects, { t });
  const tone = counts.high > 0 ? 'red' : counts.medium > 0 ? 'amber' : 'green';
  const verdict = counts.high > 0 ? t('abapReview.verdict.high', { objects: objects.length, total: counts.total, high: counts.high }) : counts.medium > 0 ? t('abapReview.verdict.medium', { objects: objects.length, total: counts.total, medium: counts.medium }) : t('abapReview.verdict.low', { objects: objects.length, total: counts.total });
  const sev = (s) => t(`reports.labels.${s}`);
  const sevTone = (s) => ({ high: 'red', medium: 'amber', low: 'blue', info: 'gray' }[s] || 'gray');
  return {
    kind: 'abap-review', id: `AR-${meta.id || 'review'}`, title: t('abapReview.reportTitle'), subtitle: t('abapReview.subtitle'),
    verdict, tone,
    findings,
    summary: t('abapReview.summary', { objects: objects.length, total: counts.total, high: counts.high, medium: counts.medium, low: counts.low, info: counts.info }),
    kpis: [
      { label: t('abapReview.kpis.objects'), value: String(objects.length), note: t('abapReview.kpis.objectsNote') },
      { label: t('abapReview.kpis.total'), value: String(counts.total), note: t('abapReview.kpis.totalNote') },
      { label: t('abapReview.kpis.high'), value: String(counts.high), note: sev('high') },
      { label: t('abapReview.kpis.medium'), value: String(counts.medium), note: sev('medium') },
    ],
    sections: [
      { id: 'findings', kind: 'table', title: t('abapReview.sections.findings.title'), description: t('abapReview.sections.findings.description'), emptyText: t('abapReview.sections.findings.empty'),
        columns: [{ label: t('abapReview.columns.severity') }, { label: t('abapReview.columns.rule') }, { label: t('abapReview.columns.location') }, { label: t('abapReview.columns.observation') }, { label: t('abapReview.columns.recommendation') }, { label: t('abapReview.columns.evidence') }],
        rows: findings.map((f) => [{ badge: sev(f.severity), tone: sevTone(f.severity) }, { badge: f.ruleId, tone: 'gray' }, { text: `${f.object}${f.line ? `:${f.line}` : ''}`, mono: true }, { text: f.message }, { text: f.recommendation }, f.evidence ? { text: f.evidence.length > 180 ? `${f.evidence.slice(0, 177)}...` : f.evidence, mono: true } : '—']) },
      { id: 'coverage', kind: 'table', title: t('abapReview.sections.coverage.title'), description: t('abapReview.sections.coverage.description'), emptyText: t('abapReview.sections.coverage.empty'),
        columns: [{ label: t('abapReview.columns.object') }, { label: t('abapReview.columns.type') }, { label: t('abapReview.columns.module') }, { label: t('abapReview.columns.description') }, { label: t('abapReview.columns.lines') }, { label: t('abapReview.columns.findings') }],
        rows: objects.map((o) => [{ text: o.name, mono: true }, o.type, o.module || '—', o.description || '—', String(o.lines), String(o.findingCount)]) },
      { id: 'rules', kind: 'list', title: t('abapReview.sections.rules.title'), description: t('abapReview.sections.rules.description'),
        items: rules.map((r) => ({ title: `${r.id} · ${r.title}`, badge: sev(r.severity), tone: sevTone(r.severity), body: r.description })) },
    ],
    notices: [t('abapReview.notices.heuristic'), t('abapReview.notices.noRuntime'), ...(snapshot.meta?.synthetic === true ? [] : [])],
    resultSummary: { counts, objects: objects.length, byRule: findings.reduce((acc, f) => { acc[f.ruleId] = (acc[f.ruleId] || 0) + 1; return acc; }, {}), tone },
  };
}
