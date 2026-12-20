// solution-docs.mjs — solution-docs v0.8.0 编排层：快照 → 规范化模型 → 质量/警告 → 六卷文档 + 门户 + 图表 + manifest + knowledge-model。
// 单一事实源：六卷 HTML/MD/JSON、门户、SVG、manifest 与知识模型全部由同一规范化模型派生；仅离线编译输入快照。
import crypto from 'node:crypto';
import {
  DOC_VERSION, SCHEMA_VERSION, VOLUMES, VOLUME_KEYS, VOLUME_BY_KEY, DIAGRAM_FILES, DOCUMENT_FILES, TOTAL_OUTPUT_FILES,
  DIAGRAM_LIMITS, normalizeSnapshot, collectReferences, collectWarnings, computeQuality, warningCodes, formatSystem,
  VOLUME_WEIGHTS, QUALITY_GAP_KEYS, QUALITY_CHECK_LABEL_KEYS, GRADE_KEYS, LIMITS, SNAPSHOT_MAX_BYTES,
  REQUIREMENT_KINDS, REQUIREMENT_PRIORITIES, REQUIREMENT_STATUSES, FUNCTION_PRIORITIES, FUNCTION_STATUSES,
  ARCH_SYSTEM_KINDS, FLOW_DIRECTIONS, DECISION_STATUSES, INTERFACE_DIRECTIONS, ENTITY_TYPES, CONFIG_ACTIVITY_STATUSES,
  BASELINE_STATUSES, RISK_LEVELS, EVIDENCE_STATUSES, ISSUE_STATUSES, META_STATUSES, SYSTEM_KIND_LABEL_KEYS, ENTITY_TYPE_LABEL_KEYS,
} from './doc-model.mjs';
import { renderDocumentHtml, renderDocumentMarkdown, escapeHtml } from './doc-kit.mjs';
import { renderDocumentMapSvg, renderArchitectureContextSvg, renderArchitectureLayersSvg, renderFunctionalProcessSvg, renderDevelopmentDependenciesSvg, KIND_LABEL_KEYS, KIND_COLORS } from './doc-diagrams.mjs';

export const SKILL_NAME = 'solution-docs';
export const DOC_ENGINE_VERSION = DOC_VERSION;

export const VOLUME_FILE_KEYS = Object.freeze(Object.fromEntries(VOLUMES.map((v) => [v.key, v.fileKey])));
export const VOLUME_ACCENTS = Object.freeze(Object.fromEntries(VOLUMES.map((v) => [v.key, v.accent])));

export const DOC_TITLE_KEYS = Object.freeze({
  architecture: 'solutionDocs.docs.architecture.title', functional: 'solutionDocs.docs.functional.title', detail: 'solutionDocs.docs.detail.title',
  development: 'solutionDocs.docs.development.title', configuration: 'solutionDocs.docs.configuration.title', user: 'solutionDocs.docs.user.title',
  portal: 'solutionDocs.portal.title',
});
export const DOC_SUBTITLE_KEYS = Object.freeze({
  architecture: 'solutionDocs.docs.architecture.subtitle', functional: 'solutionDocs.docs.functional.subtitle', detail: 'solutionDocs.docs.detail.subtitle',
  development: 'solutionDocs.docs.development.subtitle', configuration: 'solutionDocs.docs.configuration.subtitle', user: 'solutionDocs.docs.user.subtitle',
  portal: 'solutionDocs.portal.subtitle',
});
export const DOC_SUMMARY_KEYS = Object.freeze({
  architecture: 'solutionDocs.docs.architecture.summary', functional: 'solutionDocs.docs.functional.summary', detail: 'solutionDocs.docs.detail.summary',
  development: 'solutionDocs.docs.development.summary', configuration: 'solutionDocs.docs.configuration.summary', user: 'solutionDocs.docs.user.summary',
  portal: 'solutionDocs.portal.summary',
});
export const DOC_ACCENT_KEYS = Object.freeze({
  architecture: 'blue', functional: 'violet', detail: 'teal', development: 'amber', configuration: 'cyan', user: 'rose', portal: 'blue',
});
export const VERDICT_KEYS = Object.freeze({ green: 'solutionDocs.verdict.green', amber: 'solutionDocs.verdict.amber', red: 'solutionDocs.verdict.red' });

// 动态枚举标签映射（完整 key，避免字面量前缀拼接）。
export const ENUM_LABEL_KEYS = Object.freeze({
  requirementKind: Object.freeze({ business: 'solutionDocs.enums.requirementKind.business', functional: 'solutionDocs.enums.requirementKind.functional', nonFunctional: 'solutionDocs.enums.requirementKind.nonFunctional', constraint: 'solutionDocs.enums.requirementKind.constraint' }),
  priority: Object.freeze({ must: 'solutionDocs.enums.priority.must', should: 'solutionDocs.enums.priority.should', could: 'solutionDocs.enums.priority.could' }),
  itemStatus: Object.freeze({ proposed: 'solutionDocs.enums.itemStatus.proposed', approved: 'solutionDocs.enums.itemStatus.approved', inProgress: 'solutionDocs.enums.itemStatus.inProgress', done: 'solutionDocs.enums.itemStatus.done', deferred: 'solutionDocs.enums.itemStatus.deferred' }),
  systemKind: SYSTEM_KIND_LABEL_KEYS,
  flowDirection: Object.freeze({ oneWay: 'solutionDocs.enums.flowDirection.oneWay', twoWay: 'solutionDocs.enums.flowDirection.twoWay' }),
  decisionStatus: Object.freeze({ proposed: 'solutionDocs.enums.decisionStatus.proposed', accepted: 'solutionDocs.enums.decisionStatus.accepted', superseded: 'solutionDocs.enums.decisionStatus.superseded', rejected: 'solutionDocs.enums.decisionStatus.rejected' }),
  riskLevel: Object.freeze({ low: 'solutionDocs.enums.riskLevel.low', medium: 'solutionDocs.enums.riskLevel.medium', high: 'solutionDocs.enums.riskLevel.high' }),
  interfaceDirection: Object.freeze({ inbound: 'solutionDocs.enums.interfaceDirection.inbound', outbound: 'solutionDocs.enums.interfaceDirection.outbound', bidirectional: 'solutionDocs.enums.interfaceDirection.bidirectional' }),
  entityType: Object.freeze({ table: 'solutionDocs.enums.entityType.table', structure: 'solutionDocs.enums.entityType.structure', view: 'solutionDocs.enums.entityType.view', dataElement: 'solutionDocs.enums.entityType.dataElement', domain: 'solutionDocs.enums.entityType.domain', entity: 'solutionDocs.enums.entityType.entity' }),
  configStatus: Object.freeze({ read: 'solutionDocs.enums.configStatus.read', unavailable: 'solutionDocs.enums.configStatus.unavailable', notProvided: 'solutionDocs.enums.configStatus.notProvided' }),
  baselineStatus: Object.freeze({ provided: 'solutionDocs.enums.baseline.provided', notProvided: 'solutionDocs.enums.baseline.notProvided', unavailable: 'solutionDocs.enums.baseline.unavailable' }),
  evidenceStatus: Object.freeze({ provided: 'solutionDocs.enums.evidenceStatus.provided', missing: 'solutionDocs.enums.evidenceStatus.missing', unverified: 'solutionDocs.enums.evidenceStatus.unverified' }),
  issueStatus: Object.freeze({ open: 'solutionDocs.enums.issueStatus.open', inProgress: 'solutionDocs.enums.issueStatus.inProgress', closed: 'solutionDocs.enums.issueStatus.closed' }),
  metaStatus: Object.freeze({ draft: 'solutionDocs.enums.metaStatus.draft', inReview: 'solutionDocs.enums.metaStatus.inReview', approved: 'solutionDocs.enums.metaStatus.approved', baseline: 'solutionDocs.enums.metaStatus.baseline', archived: 'solutionDocs.enums.metaStatus.archived' }),
  bool: Object.freeze({ true: 'solutionDocs.enums.bool.true', false: 'solutionDocs.enums.bool.false' }),
});
export const TONES = Object.freeze({
  requirementKind: { business: 'blue', functional: 'purple', nonFunctional: 'teal', constraint: 'amber' },
  priority: { must: 'red', should: 'amber', could: 'blue' },
  itemStatus: { proposed: 'gray', approved: 'blue', inProgress: 'amber', done: 'green', deferred: 'gray' },
  systemKind: { actor: 'purple', channel: 'cyan', sap: 'blue', external: 'amber', data: 'teal', platform: 'gray' },
  decisionStatus: { proposed: 'amber', accepted: 'green', superseded: 'gray', rejected: 'red' },
  riskLevel: { low: 'green', medium: 'amber', high: 'red' },
  interfaceDirection: { inbound: 'teal', outbound: 'blue', bidirectional: 'purple' },
  configStatus: { read: 'green', unavailable: 'red', notProvided: 'gray' },
  baselineStatus: { provided: 'green', notProvided: 'gray', unavailable: 'red' },
  evidenceStatus: { provided: 'green', missing: 'red', unverified: 'amber' },
  issueStatus: { open: 'red', inProgress: 'amber', closed: 'green' },
  metaStatus: { draft: 'gray', inReview: 'amber', approved: 'blue', baseline: 'green', archived: 'gray' },
});

export const RELATION_KEYS = Object.freeze({
  archToFunctional: 'solutionDocs.relations.archToFunctional', archToDetail: 'solutionDocs.relations.archToDetail', archToDevelopment: 'solutionDocs.relations.archToDevelopment', archToConfiguration: 'solutionDocs.relations.archToConfiguration',
  functionalToArchitecture: 'solutionDocs.relations.functionalToArchitecture', functionalToDetail: 'solutionDocs.relations.functionalToDetail', functionalToUser: 'solutionDocs.relations.functionalToUser', functionalToConfiguration: 'solutionDocs.relations.functionalToConfiguration',
  detailToFunctional: 'solutionDocs.relations.detailToFunctional', detailToDevelopment: 'solutionDocs.relations.detailToDevelopment', detailToConfiguration: 'solutionDocs.relations.detailToConfiguration', detailToArchitecture: 'solutionDocs.relations.detailToArchitecture',
  devToDetail: 'solutionDocs.relations.devToDetail', devToFunctional: 'solutionDocs.relations.devToFunctional', devToArchitecture: 'solutionDocs.relations.devToArchitecture', devToConfiguration: 'solutionDocs.relations.devToConfiguration',
  configToFunctional: 'solutionDocs.relations.configToFunctional', configToDetail: 'solutionDocs.relations.configToDetail', configToDevelopment: 'solutionDocs.relations.configToDevelopment', configToUser: 'solutionDocs.relations.configToUser',
  userToFunctional: 'solutionDocs.relations.userToFunctional', userToDetail: 'solutionDocs.relations.userToDetail', userToConfiguration: 'solutionDocs.relations.userToConfiguration',
});

/* ------------------------------ shared builder helpers ------------------------------ */

function round4(n) { return Math.round(n * 10000) / 10000; }
function npOf(t) { return t('solutionDocs.common.notProvided'); }

export function enumLabel(t, group, value) {
  if (value === null || value === undefined) return npOf(t);
  const keys = ENUM_LABEL_KEYS[group];
  const key = keys && keys[value];
  return key ? t(key) : String(value);
}
export function enumTone(group, value) { return (TONES[group] && TONES[group][value]) || 'gray'; }
export function enumBadge(t, group, value) {
  if (value === null || value === undefined) return { text: npOf(t) };
  return { badge: enumLabel(t, group, value), tone: enumTone(group, value) };
}
export function monoCell(value, opts = {}) {
  if (value === null || value === undefined || value === '') return opts.empty !== undefined ? opts.empty : '—';
  const cell = { text: String(value), mono: true };
  if (opts.sub) cell.sub = opts.sub;
  if (opts.nowrap === false) cell.nowrap = false;
  return cell;
}
export function textCell(value, opts = {}) {
  if (value === null || value === undefined || value === '') return opts.empty !== undefined ? opts.empty : '—';
  const cell = { text: String(value) };
  if (opts.sub) cell.sub = opts.sub;
  return cell;
}
export function boolBadge(t, value) {
  if (value === null || value === undefined) return { text: npOf(t) };
  return value ? { badge: t('solutionDocs.common.yes'), tone: 'green' } : { badge: t('solutionDocs.common.no'), tone: 'gray' };
}
function isActive(value) { return value !== null && value !== undefined && String(value).trim() !== ''; }

export function listText(ctx, items, sep = '、') { if (!items || !items.length) return ctx.t ? ctx.t('solutionDocs.common.notProvided') : npOf(ctx); return items.join(sep); }

let buildHooks = null;
export function registerVolumeBuilders(hooks) { buildHooks = hooks; }

export function snapshotViewOf(model, t) {
  const s = model.snapshot;
  return {
    id: s.id, synthetic: s.synthetic, capturedAt: s.capturedAt, source: s.source, system: s.system || null,
    systemText: formatSystem(s.system) || t('solutionDocs.common.notProvided'),
    asOf: s.asOf || null, title: s.title || null, subtitle: s.subtitle || null, version: s.version || null, status: s.status || null,
    statusLabel: s.status ? enumLabel(t, 'metaStatus', s.status) : null,
    sha256: s.sha256, bytes: s.bytes,
  };
}

/* ------------------------------ document assembly ------------------------------ */

function collectBlockStats(sections) {
  let tables = 0, figures = 0, cards = 0, lists = 0, callouts = 0, blocks = 0;
  const diagrams = [];
  const walk = (arr) => {
    for (const b of arr || []) {
      blocks++;
      if (b.type === 'table' || b.type === 'matrix') tables++;
      if (b.type === 'cards') { cards += Array.isArray(b.items) ? b.items.length : 0; }
      if (b.type === 'list') lists++;
      if (b.type === 'callout') callouts++;
      if (b.type === 'figure') { figures++; if (b.diagram && !diagrams.includes(b.diagram)) diagrams.push(b.diagram); }
      if (b.type === 'details') walk(b.blocks || []);
    }
  };
  for (const s of sections || []) walk(s.blocks || []);
  return { sections: (sections || []).length, blocks, tables, figures, diagrams, cards, lists, callouts };
}

function finalizeDocument(doc, { prev = null, next = null } = {}) {
  doc.sections.forEach((s, i) => { s.kicker = String(i + 1).padStart(2, '0'); });
  doc.toc = doc.sections.map((s) => ({ id: s.id, kicker: s.kicker, title: s.title }));
  doc.stats = collectBlockStats(doc.sections);
  doc.nav = { prev, next };
  return doc;
}

function crossLinksFor(ctx, key, relationKeys) {
  const t = ctx.t;
  return relationKeys.map(([target, relKey]) => ({
    key: target, title: t(DOC_TITLE_KEYS[target]), href: VOLUME_FILE_KEYS[target] + '.html', mdHref: VOLUME_FILE_KEYS[target] + '.md', relation: t(relKey),
  }));
}

function volumeHeader(ctx, key, extra = {}) {
  const t = ctx.t; const fileKey = VOLUME_FILE_KEYS[key];
  return {
    kind: 'solution-docs-volume', schemaVersion: 1, key, fileKey, filePrefix: fileKey, id: ctx.reportId + '-' + key, reportId: ctx.reportId,
    language: ctx.language, version: DOC_VERSION, generatedAt: ctx.generatedAt,
    title: t(DOC_TITLE_KEYS[key]), docLabel: t(DOC_TITLE_KEYS[key]), accent: VOLUME_ACCENTS[key],
    subtitle: t(DOC_SUBTITLE_KEYS[key], { project: ctx.model.project.name, snapshotId: ctx.model.snapshot.id, projectCode: ctx.model.project.code || t('solutionDocs.common.notProvided') }),
    summary: t(DOC_SUMMARY_KEYS[key], ctx.summaryVars),
    snapshot: ctx.snapshotView, meta: ctx.snapshotView, snapshotHash: ctx.model.snapshot.sha256,
    project: ctx.model.project, report: { skill: SKILL_NAME, version: DOC_VERSION, engine: 'solution-docs', source: 'snapshot' },
    htmlFile: fileKey + '.html', mdFile: fileKey + '.md', jsonFile: fileKey + '.json',
    completeness: ctx.quality.volumes[key], kpis: [], sections: [], crossLinks: [], warnings: ctx.model.warnings,
    qualityGaps: ctx.quality.qualityGaps.filter((g) => g.volume === key),
    ...extra,
  };
}

/* ------------------------------ top-level build ------------------------------ */

export function buildSolutionDocs(snapshot, { t, sha256, rawBytes = 0, generatedAt = new Date().toISOString(), reportId = null, language = 'zh-CN' } = {}) {
  if (typeof t !== 'function') throw new Error('INTERNAL_ERROR: 缺少翻译函数 t');
  const model = normalizeSnapshot(snapshot, { sha256, rawBytes });
  collectReferences(model, t);
  const quality = computeQuality(model, t);
  model.warnings = collectWarnings(model, t);
  model.quality = quality; model.stats = quality.counts; model.trace = quality.trace; model.substantiveDomains = model.substantiveDomains;
  const overall = quality.overall; const warnCodes = warningCodes(model.warnings);
  const tone = overall.grade === 'draft' ? 'red' : (overall.grade === 'complete' && model.warnings.length === 0 ? 'green' : 'amber');
  const verdict = t(VERDICT_KEYS[tone], { score: overall.score, grade: overall.gradeLabel, warnings: model.warnings.length, codes: warnCodes.length ? warnCodes.join('、') : t('solutionDocs.common.none') });
  const snapshotView = snapshotViewOf(model, t);
  const rid = reportId || model.snapshot.id;
  const substantiveVolumeCount = VOLUME_KEYS.filter((k) => isVolumeSubstantive(k, model)).length;
  const documentCoverage = { total: 6, generated: 6, substantive: substantiveVolumeCount, coverage: round4(substantiveVolumeCount / 6) };
  const ctx = { t, model, quality, snapshotView, generatedAt, reportId: rid, language, version: DOC_VERSION, summaryVars: {}, documentCoverage };
  ctx.summaryVars = { project: model.project.name, snapshotId: model.snapshot.id, score: overall.score, grade: overall.gradeLabel, requirements: quality.counts.requirements, functions: quality.counts.functions, processes: quality.counts.processes, interfaces: quality.counts.interfaces, entities: quality.counts.dataEntities, substantive: substantiveVolumeCount, principles: quality.counts.principles, systems: quality.counts.systems, layers: quality.counts.layers, decisions: quality.counts.decisions, risks: quality.counts.archRisks, devObjects: quality.counts.devObjects, configActivities: quality.counts.configActivities, roles: quality.counts.roles, quickStart: quality.counts.quickStart, faq: quality.counts.faq, glossary: quality.counts.glossary, warnings: model.warnings.length };

  // 四张卷内图先渲染（门户文档地图依赖六卷统计，稍后渲染）。
  const diagrams = {
    architectureContext: renderArchitectureContextSvg(model, t),
    architectureLayers: renderArchitectureLayersSvg(model, t),
    functionalProcess: renderFunctionalProcessSvg(model, t),
    developmentDependencies: renderDevelopmentDependenciesSvg(model, t),
  };
  const diagramFiles = { architectureContext: 'diagrams/architecture-context.svg', architectureLayers: 'diagrams/architecture-layers.svg', functionalProcess: 'diagrams/functional-process.svg', developmentDependencies: 'diagrams/development-dependencies.svg', documentMap: 'diagrams/document-map.svg' };
  const diagramTitles = {
    architectureContext: t('solutionDocs.diagrams.context.title'), architectureLayers: t('solutionDocs.diagrams.layers.title'), functionalProcess: t('solutionDocs.diagrams.process.title'),
    developmentDependencies: t('solutionDocs.diagrams.dependencies.title'), documentMap: t('solutionDocs.diagrams.documentMap.title'),
  };
  for (const k of Object.keys(diagrams)) { diagrams[k].file = diagramFiles[k]; diagrams[k].title = diagramTitles[k]; }
  ctx.diagrams = diagrams;

  // 六卷
  const hooks = buildHooks || resolveBuilders();
  const builders = {
    architecture: hooks.buildArchitecture, functional: hooks.buildFunctional, detail: hooks.buildDetail,
    development: hooks.buildDevelopment, configuration: hooks.buildConfiguration, user: hooks.buildUser,
  };
  const volumeOrder = VOLUME_KEYS;
  const docs = {};
  for (const key of volumeOrder) {
    const doc = builders[key](ctx);
    const idx = volumeOrder.indexOf(key);
    const prev = idx > 0 ? { key: volumeOrder[idx - 1], title: t(DOC_TITLE_KEYS[volumeOrder[idx - 1]]), href: VOLUME_FILE_KEYS[volumeOrder[idx - 1]] + '.html', mdHref: VOLUME_FILE_KEYS[volumeOrder[idx - 1]] + '.md' } : null;
    const vocals = idx < volumeOrder.length - 1 ? { key: volumeOrder[idx + 1], title: t(DOC_TITLE_KEYS[volumeOrder[idx + 1]]), href: VOLUME_FILE_KEYS[volumeOrder[idx + 1]] + '.html', mdHref: VOLUME_FILE_KEYS[volumeOrder[idx + 1]] + '.md' } : null;
    finalizeDocument(doc, { prev, next: vocals });
    // schema 必需字段保证存在
    doc.kind = 'solution-docs-volume'; doc.key = key; doc.title = doc.title; doc.project = model.project; doc.meta = snapshotView; doc.snapshotHash = model.snapshot.sha256; doc.generatedAt = generatedAt;
    docs[key] = doc;
  }

  // 文档地图 SVG（门户）
  const mapInput = {
    projectName: model.project.name, reportId: rid, overallScore: overall.score, overallGradeLabel: overall.gradeLabel,
    volumes: volumeOrder.map((key) => {
      const d = docs[key]; const v = VOLUME_BY_KEY[key];
      return { key, index: v.index, title: t(DOC_TITLE_KEYS[key]), fileKey: VOLUME_FILE_KEYS[key], accent: VOLUME_ACCENTS[key], score: d.completeness.score, grade: d.completeness.grade, gradeLabel: d.completeness.gradeLabel, stats: { sections: d.stats.sections, tables: d.stats.tables, figures: d.stats.figures }, crossCount: d.crossLinks.length };
    }),
  };
  const docMap = renderDocumentMapSvg(mapInput, t);
  docMap.file = diagramFiles.documentMap; docMap.title = diagramTitles.documentMap;
  diagrams.documentMap = docMap;

  // 门户
  const portal = hooks.buildPortal(ctx, docs, docMap);
  finalizeDocument(portal, { prev: null, next: null });
  portal.kind = 'solution-docs-portal'; portal.key = 'portal'; portal.project = model.project; portal.meta = snapshotView; portal.snapshotHash = model.snapshot.sha256; portal.generatedAt = generatedAt;
  finalizePortalLinks(portal, docs, ctx);

  // 质量/统计结果
  const truncatedDiagrams = Object.values(diagrams).filter((d) => d.truncated).map((d) => d.key || d.diagram || '');
  const resultSummary = {
    documents: documentCoverage,
    completeness: { overall: overall.score, grade: overall.grade, gradeLabel: overall.gradeLabel, volumes: Object.fromEntries(volumeOrder.map((k) => [k, quality.volumes[k].score])) },
    counts: quality.counts,
    trace: quality.trace,
    warnings: {
      total: model.warnings.length, codes: warnCodes, brokenReferences: model.warnings.filter((w) => w.code === 'BROKEN_REFERENCE').length,
      diagramTruncations: model.warnings.filter((w) => w.code === 'DIAGRAM_TRUNCATED').length, configNotRead: model.warnings.filter((w) => w.code === 'CONFIG_NOT_READ').length,
      evidenceGap: model.warnings.filter((w) => w.code === 'EVIDENCE_GAP').length, dependencyCycles: model.warnings.filter((w) => w.code === 'DEPENDENCY_CYCLE').length,
    },
    diagrams: { total: 5, truncated: truncatedDiagrams },
    outputs: { total: TOTAL_OUTPUT_FILES, html: 7, markdown: 7, json: 8, svg: 5 },
  };

  // 文件清单（固定 27 个）
  const files = [];
  const addFile = (path, content, type) => { files.push({ path, type, content }); };
  addFile('index.html', renderDocumentHtml(portal, t, { version: DOC_VERSION }), 'html');
  addFile('index.md', renderDocumentMarkdown(portal, t, { version: DOC_VERSION }), 'markdown');
  for (const key of volumeOrder) {
    const d = docs[key]; const base = VOLUME_FILE_KEYS[key];
    addFile(base + '.html', renderDocumentHtml(d, t, { version: DOC_VERSION }), 'html');
    addFile(base + '.md', renderDocumentMarkdown(d, t, { version: DOC_VERSION }), 'markdown');
    addFile(base + '.json', JSON.stringify(d, null, 2) + '\n', 'json');
  }
  // 先占位 manifest / knowledge-model / svg，随后填入真实内容
  const manifestIndex = files.length;
  addFile('manifest.json', '', 'json');
  addFile('knowledge-model.json', '', 'json');
  for (const key of ['documentMap', 'architectureContext', 'architectureLayers', 'functionalProcess', 'developmentDependencies']) {
    const dg = diagrams[key];
    addFile(dg.file, '<?xml version="1.0" encoding="UTF-8"?>\n' + dg.svg + '\n', 'svg');
  }
  if (files.length !== TOTAL_OUTPUT_FILES) throw new Error('INTERNAL_ERROR: 产物文件数应为 ' + TOTAL_OUTPUT_FILES + '，实际 ' + files.length);

  const diagramMeta = Object.values(diagrams).map((d) => ({
    key: d.key || (d === diagrams.documentMap ? 'documentMap' : ''), title: d.title, file: d.file, width: d.width, height: d.height, truncated: d.truncated, shown: d.shown, total: d.total, limit: d.limit,
    usedIn: d === diagrams.documentMap ? ['portal'] : d === diagrams.architectureContext || d === diagrams.architectureLayers ? ['architecture'] : d === diagrams.functionalProcess ? ['functional'] : ['development'],
  }));

  const knowledgeModel = {
    kind: 'solution-docs-knowledge-model', schemaVersion: 1, version: DOC_VERSION, skill: SKILL_NAME, language, reportId: rid, generatedAt,
    snapshot: { ...snapshotView, schemaVersion: SCHEMA_VERSION, hashAlgorithm: 'SHA-256' },
    substantiveDomains: model.substantiveDomains, substantive: model.substantive,
    project: model.project, requirements: model.requirements, functions: model.functions, processes: model.processes, architecture: model.architecture,
    interfaces: model.interfaces, dataEntities: model.dataEntities, configuration: model.configuration, development: model.development, users: model.users,
    evidence: model.evidence, openIssues: model.openIssues,
    referenceGraph: { edges: model.referenceGraph.edges, broken: model.referenceGraph.broken }, dependencyCycles: model.dependencyCycles || [],
    warnings: model.warnings, warningCodes: warnCodes, tone, verdict, grade: overall.grade, overallScore: overall.score,
    stats: quality.counts, trace: quality.trace, quality: { overall: quality.overall, volumes: quality.volumes, gaps: quality.qualityGaps, weights: VOLUME_WEIGHTS },
    diagrams: diagramMeta, documentCoverage, boundaries: { readOnly: true, sapConnected: false, snapshotCompiledOnly: true, verified: false, synthetic: model.snapshot.synthetic },
  };
  files[manifestIndex + 1].content = JSON.stringify(knowledgeModel, null, 2) + '\n';

  // manifest（文件哈希在写入内容确定后计算）
  const createdAt = generatedAt;
  const docIndex = [];
  const portalEntry = { key: 'portal', fileKey: 'index', title: portal.title, html: 'index.html', md: 'index.md', json: null, summary: portal.summary, completeness: null, stats: portal.stats, toc: portal.toc, kpis: portal.kpis, crossLinks: portal.crossLinks, diagrams: portal.stats.diagrams };
  docIndex.push(portalEntry);
  for (const key of volumeOrder) {
    const d = docs[key];
    docIndex.push({
      key, fileKey: VOLUME_FILE_KEYS[key], title: d.title, html: VOLUME_FILE_KEYS[key] + '.html', md: VOLUME_FILE_KEYS[key] + '.md', json: VOLUME_FILE_KEYS[key] + '.json',
      summary: d.summary, completeness: { score: d.completeness.score, grade: d.completeness.grade, gradeLabel: d.completeness.gradeLabel, checks: d.completeness.checks }, stats: d.stats, toc: d.toc, kpis: d.kpis,
      crossLinks: d.crossLinks, diagrams: d.stats.diagrams,
    });
  }
  const fileEntries = files.map((f) => (f.path === 'manifest.json'
    ? { path: f.path, type: f.type, self: true, note: t('solutionDocs.manifest.selfNote') }
    : { path: f.path, type: f.type, bytes: Buffer.byteLength(f.content, 'utf8'), sha256: crypto.createHash('sha256').update(f.content, 'utf8').digest('hex') }));
  const manifest = {
    kind: 'solution-docs-manifest', schemaVersion: 1, version: DOC_VERSION, skill: SKILL_NAME, reportId: rid, title: portal.title, language, generatedAt,
    snapshotId: model.snapshot.id, snapshotHash: model.snapshot.sha256, snapshotSynthetic: model.snapshot.synthetic, snapshot: snapshotView,
    project: { name: model.project.name, code: model.project.code, type: model.project.type, owner: model.project.owner, modules: model.project.modules, audiences: model.project.audiences },
    engine: { name: 'solution-docs', version: DOC_VERSION, documentKit: DOC_VERSION, outputRoot: 'sap-artifacts/docs/' + rid, boundary: t('solutionDocs.manifest.boundary') },
    verdict: { tone, text: verdict, grade: overall.grade, gradeLabel: overall.gradeLabel, score: overall.score },
    completeness: { overall: { score: overall.score, grade: overall.grade, gradeLabel: overall.gradeLabel }, volumes: Object.fromEntries(volumeOrder.map((k) => [k, { score: quality.volumes[k].score, grade: quality.volumes[k].grade, gradeLabel: quality.volumes[k].gradeLabel }])) },
    documentCoverage, documents: docIndex, diagrams: diagramMeta, files: fileEntries, outputCount: files.length,
    warnings: model.warnings, warningCodes: warnCodes, qualityGaps: quality.qualityGaps, resultSummary,
    knowledgeModel: { file: 'knowledge-model.json', kind: knowledgeModel.kind, schemaVersion: 1 },
    crossLinks: { portal: './index.html', documents: volumeOrder.map((k) => ({ key: k, html: VOLUME_FILE_KEYS[k] + '.html', md: VOLUME_FILE_KEYS[k] + '.md', json: VOLUME_FILE_KEYS[k] + '.json' })) },
    generatedBy: { tool: 'solution-docs', version: DOC_VERSION, package: 'sap-agent-pack', source: 'snapshot-only' },
  };
  files[manifestIndex].content = JSON.stringify(manifest, null, 2) + '\n';

  const outputs = files.map((f) => ({ path: f.path, type: f.type, bytes: Buffer.byteLength(f.content, 'utf8') }));

  return {
    model, quality, tone, verdict, reportId: rid, title: portal.title, portalTitle: portal.title, snapshot: snapshotView,
    docs, portal, diagrams, diagramMeta, manifest, knowledgeModel, files, outputs, resultSummary,
    volumeOrder, diagramFiles,
  };
}

function isVolumeSubstantive(key, model) {
  const m = model;
  const anyArch = Boolean(m.architecture && (m.architecture.overview || m.architecture.principles.length || m.architecture.decisions.length || m.architecture.environments.length || m.architecture.nonFunctional.length || m.architecture.risks.length || (m.architecture.context && (m.architecture.context.systems.length || m.architecture.context.flows.length || m.architecture.context.systems.length)) || m.architecture.layers.some((l) => l.components.length > 0)));
  const anyCfg = Boolean(m.configuration && (m.configuration.activities.length || m.configuration.changes.length || m.configuration.verificationSteps.length || m.configuration.baseline || m.configuration.scope));
  const anyDev = Boolean(m.development && (m.development.overview || m.development.objects.length || m.development.standards.length || m.development.buildSequence.length || m.development.repositoryLayout.length || m.development.checklists.length));
  const anyUsers = Boolean(m.users && (m.users.roles.length || m.users.quickStart.length || m.users.faq.length || m.users.support.length || m.users.glossary.length));
  const anyDetail = m.functions.length > 0 || m.processes.length > 0 || m.interfaces.length > 0 || m.dataEntities.length > 0;
  const anyFunctional = m.functions.length > 0 || m.requirements.length > 0 || m.processes.length > 0;
  switch (key) {
    case 'architecture': return anyArch || m.processes.length > 0 || m.functions.length > 0;
    case 'functional': return anyFunctional;
    case 'detail': return anyDetail;
    case 'development': return anyDev || m.functions.length > 0;
    case 'configuration': return anyCfg;
    case 'user': return anyUsers || m.functions.length > 0;
    default: return false;
  }
}

/* ------------------------------ builder helpers (content) ------------------------------ */

function heading(level, text, id) { const b = { type: 'heading', level, text }; if (id) b.id = id; return b; }
function paragraph(text) { return { type: 'paragraph', text }; }
function callout(t, tone, titleKey, textKey, vars = {}, items) {
  const b = { type: 'callout', tone };
  if (titleKey) b.title = t(titleKey, vars);
  if (textKey) b.text = t(textKey, vars);
  if (Array.isArray(items) && items.length) b.items = items;
  return b;
}
function emptyState(t, key, vars = {}) { return { type: 'empty', text: t(key, vars) }; }
function table(t, columnKeys, rows, opts = {}) {
  const b = { type: 'table', columns: columnKeys.map((k) => (typeof k === 'string' ? { label: t(k) } : { label: t(k.label), mono: k.mono, align: k.align })), rows };
  if (opts.caption) b.caption = t(opts.caption, opts.vars || {});
  b.emptyText = opts.emptyKey ? t(opts.emptyKey, opts.vars || {}) : t('solutionDocs.common.emptyTable');
  if (opts.dense) b.dense = true;
  if (opts.minWidth) b.minWidth = opts.minWidth;
  if (opts.colWidths) b.colWidths = opts.colWidths;
  return b;
}
function figureBlock(t, dg, opts = {}) {
  return { type: 'figure', diagram: dg.key, title: dg.title, file: dg.file, svg: dg.svg, caption: opts.caption || '', legend: opts.legend || [] };
}
function kpi(t, labelKey, value, opts = {}) {
  const k = { label: t(labelKey), value: value === null || value === undefined ? '—' : String(value) };
  if (opts.noteKey) k.note = t(opts.noteKey, opts.vars || {});
  else if (opts.note) k.note = opts.note;
  if (opts.tone) k.tone = opts.tone;
  if (opts.mono) k.mono = true;
  return k;
}
function pctText(n) { return n === null || n === undefined ? '—' : (Math.round(n * 1000) / 10) + '%'; }
function qualityNote(t, ctx, key) {
  const gaps = ctx.quality.qualityGaps.filter((g) => g.volume === key);
  if (!gaps.length) return callout(t, 'success', 'solutionDocs.quality.allGoodTitle', 'solutionDocs.quality.allGoodText');
  return { type: 'callout', tone: 'note', title: t('solutionDocs.quality.gapsTitle', { count: gaps.length }), items: gaps.map((g) => g.message) };
}
function warningsListBlock(ctx, limit = null) {
  const t = ctx.t; const ws = ctx.model.warnings;
  if (!ws.length) return emptyState(t, 'solutionDocs.portal.gaps.noWarnings');
  const items = (limit ? ws.slice(0, limit) : ws).map((w) => ({ title: t(WARNING_NAME_KEYS[w.code] || 'solutionDocs.warningNames.BROKEN_REFERENCE'), badge: w.code, tone: w.code === 'BROKEN_REFERENCE' || w.code === 'DEPENDENCY_CYCLE' ? 'red' : 'amber', text: w.message }));
  return { type: 'list', items };
}
function linkCards(t, links) {
  return { type: 'cards', columns: links.length > 2 ? 3 : 2, items: links.map((l) => ({ title: l.title, text: l.relation || '', links: [{ label: t('solutionDocs.shell.openHtml'), href: l.href }, { label: t('solutionDocs.common.markdown'), href: l.mdHref, ghost: true }] })) };
}
function entityKindCounts(t, group, values, all) {
  return all.filter((v) => values.includes(v)).map((v) => [enumLabel(t, group, v), values.filter((x) => x === v).length]);
}

/* ------------------------------ 1. 架构设计文档 ------------------------------ */

export function buildArchitecture(ctx) {
  const t = ctx.t; const model = ctx.model; const q = ctx.quality; const c = q.counts; const np = npOf(t);
  const arch = model.architecture; const project = model.project; const diagrams = ctx.diagrams;
  const d = volumeHeader(ctx, 'architecture');
  d.crossLinks = crossLinksFor(ctx, 'architecture', [['functional', RELATION_KEYS.archToFunctional], ['detail', RELATION_KEYS.archToDetail], ['development', RELATION_KEYS.archToDevelopment], ['configuration', RELATION_KEYS.archToConfiguration]]);
  const systems = arch?.context?.systems || []; const flows = arch?.context?.flows || [];
  const layers = arch?.layers || []; const decisions = arch?.decisions || [];
  const sysName = new Map(systems.map((s) => [s.id, s.name]));
  const compName = new Map();
  for (const l of layers) for (const comp of l.components) compName.set(comp.id, comp.name);
  const fnName = new Map(model.functions.map((f) => [f.id, f.name]));
  const fnText = (ids) => (ids && ids.length ? ids.map((id) => (fnName.has(id) ? fnName.get(id) + '（' + id + '）' : id)).join('、') : np);

  d.kpis = [
    kpi(t, 'solutionDocs.kpis.volumeScore', d.completeness.score, { note: d.completeness.gradeLabel, tone: d.completeness.grade === 'complete' ? 'green' : d.completeness.grade === 'partial' ? 'amber' : 'red' }),
    kpi(t, 'solutionDocs.kpis.systems', c.systems),
    kpi(t, 'solutionDocs.kpis.layersComponents', c.layers + ' / ' + c.components),
    kpi(t, 'solutionDocs.kpis.decisions', c.decisions),
    kpi(t, 'solutionDocs.kpis.interfaces', c.interfaces),
    kpi(t, 'solutionDocs.kpis.dataEntities', c.dataEntities),
  ];

  const sections = [];
  // 01 摘要与驱动
  {
    const blocks = [];
    const overview = arch?.overview || project.description || project.businessContext || null;
    blocks.push(overview ? paragraph(overview) : emptyState(t, 'solutionDocs.sections.architecture.summary.empty'));
    if (arch?.overview && project.businessContext) blocks.push(heading(3, t('solutionDocs.sections.architecture.summary.businessHeading')), paragraph(project.businessContext));
    if (project.vision) blocks.push(heading(3, t('solutionDocs.sections.architecture.summary.visionHeading')), paragraph(project.vision));
    const driverRows = [];
    for (const g of project.goals) driverRows.push([textCell(t('solutionDocs.drivers.goal')), textCell(g)]);
    for (const g of project.constraints) driverRows.push([textCell(t('solutionDocs.drivers.constraint')), textCell(g)]);
    for (const g of project.assumptions) driverRows.push([textCell(t('solutionDocs.drivers.assumption')), textCell(g)]);
    for (const n of arch?.nonFunctional || []) driverRows.push([textCell(t('solutionDocs.drivers.nonFunctional')), textCell(n.title + ' ' + n.target + (n.description ? ' — ' + n.description : ''))]);
    blocks.push(heading(3, t('solutionDocs.sections.architecture.summary.driversHeading')), table(t, ['solutionDocs.columns.driverType', 'solutionDocs.columns.content'], driverRows, { emptyKey: 'solutionDocs.sections.architecture.summary.emptyDrivers' }));
    const milestones = project.timeline?.milestones || [];
    if (milestones.length) {
      blocks.push(heading(3, t('solutionDocs.sections.architecture.summary.milestonesHeading')), { type: 'timeline', items: milestones.map((m) => ({ title: (m.id ? m.id + ' · ' : '') + m.name, text: [m.date, m.status, m.description].filter(Boolean).join(' · ') || np, tone: m.status ? 'blue' : null })) });
    }
    sections.push({ id: 'arch-summary', title: t('solutionDocs.sections.architecture.summary.title'), description: t('solutionDocs.sections.architecture.summary.desc'), blocks });
  }
  // 02 原则
  {
    const items = (arch?.principles || []).map((p) => ({ title: p.title, badge: p.id || undefined, text: p.description, bullets: p.implications, meta: p.rationale ? [{ label: t('solutionDocs.columns.rationale'), value: p.rationale }] : undefined }));
    const blocks = items.length
      ? [{ type: 'cards', columns: 2, items }]
      : [emptyState(t, 'solutionDocs.sections.architecture.principles.empty'), callout(t, 'warning', 'solutionDocs.sections.architecture.principles.emptyTitle', 'solutionDocs.sections.architecture.principles.emptyText')];
    sections.push({ id: 'arch-principles', title: t('solutionDocs.sections.architecture.principles.title'), description: t('solutionDocs.sections.architecture.principles.desc'), blocks });
  }
  // 03 业务与系统上下文
  {
    const blocks = [];
    blocks.push(paragraph(project.businessContext || t('solutionDocs.sections.architecture.context.businessFallback')));
    const dg = diagrams.architectureContext;
    const presentKinds = ARCH_SYSTEM_KINDS.filter((k) => systems.some((s) => s.kind === k));
    blocks.push(figureBlock(t, dg, {
      legend: presentKinds.map((k) => ({ color: KIND_COLORS[k], label: t(KIND_LABEL_KEYS[k]) })),
      caption: dg.truncated ? t('solutionDocs.sections.architecture.context.captionTruncated', { shownSystems: dg.shown.systems, totalSystems: dg.total.systems, shownFlows: dg.shown.flows, totalFlows: dg.total.flows }) : t('solutionDocs.sections.architecture.context.captionAll', { systems: dg.total.systems, flows: dg.total.flows }),
    }));
    blocks.push(heading(3, t('solutionDocs.sections.architecture.context.systemsHeading')));
    if (systems.length) {
      blocks.push(table(t, ['solutionDocs.columns.kind', 'solutionDocs.columns.id', 'solutionDocs.columns.name', 'solutionDocs.columns.technologyOwner', 'solutionDocs.columns.responsibility'], systems.map((s) => [
        { badge: t(KIND_LABEL_KEYS[s.kind]), tone: enumTone('systemKind', s.kind) }, monoCell(s.id), textCell(s.name, { sub: s.description || undefined }), textCell([s.technology, s.owner].filter(Boolean).join(' · ') || np), textCell(s.responsibility || np),
      ])));
    } else blocks.push(emptyState(t, 'solutionDocs.sections.architecture.context.emptySystems'));
    blocks.push(heading(3, t('solutionDocs.sections.architecture.context.flowsHeading')));
    if (flows.length) {
      blocks.push(table(t, ['solutionDocs.columns.from', 'solutionDocs.columns.to', 'solutionDocs.columns.interaction', 'solutionDocs.columns.protocol', 'solutionDocs.columns.direction'], flows.map((f) => [
        textCell(sysName.get(f.from) || np, { sub: f.from }), textCell(sysName.get(f.to) || np, { sub: f.to }), textCell(f.label), textCell(f.protocol || np), f.direction ? { badge: t(ENUM_LABEL_KEYS.flowDirection[f.direction]), tone: f.direction === 'twoWay' ? 'purple' : 'blue' } : textCell(np),
      ])));
    } else blocks.push(emptyState(t, 'solutionDocs.sections.architecture.context.emptyFlows'));
    blocks.push(callout(t, 'note', 'solutionDocs.sections.architecture.context.noteTitle', 'solutionDocs.sections.architecture.context.noteText'));
    sections.push({ id: 'arch-context', title: t('solutionDocs.sections.architecture.context.title'), description: t('solutionDocs.sections.architecture.context.desc'), blocks });
  }
  // 04 分层与组件
  {
    const blocks = [];
    const dg = diagrams.architectureLayers;
    blocks.push(figureBlock(t, dg, {
      legend: layers.slice(0, 8).map((l, i) => ({ color: LAYER_LEGEND_COLORS[i % LAYER_LEGEND_COLORS.length], label: l.name })),
      caption: dg.truncated ? t('solutionDocs.sections.architecture.layers.captionTruncated', { shownLayers: dg.shown.layers, totalLayers: dg.total.layers, shownComponents: dg.shown.components, totalComponents: dg.total.components }) : t('solutionDocs.sections.architecture.layers.captionAll', { layers: dg.total.layers, components: dg.total.components }),
    }));
    if (!layers.length || !layers.some((l) => l.components.length)) {
      blocks.push(emptyState(t, 'solutionDocs.sections.architecture.layers.empty'));
    } else {
      blocks.push(heading(3, t('solutionDocs.sections.architecture.layers.layersHeading')));
      blocks.push(table(t, ['solutionDocs.columns.order', 'solutionDocs.columns.layer', 'solutionDocs.columns.id', 'solutionDocs.columns.description', 'solutionDocs.columns.components', 'solutionDocs.columns.flows'], layers.map((l, i) => [String(i + 1), textCell(l.name), monoCell(l.id), textCell(l.description || np), String(l.components.length), String(l.flows.length)])));
      blocks.push(heading(3, t('solutionDocs.sections.architecture.layers.componentsHeading')));
      const compRows = [];
      for (const l of layers) for (const comp of l.components) compRows.push([
        textCell(l.name, { sub: l.id }), textCell(comp.name, { sub: comp.id }), textCell([comp.technology, comp.module].filter(Boolean).join(' · ') || np), textCell(comp.responsibility || comp.description || np), textCell(fnText(comp.functions)),
      ]);
      blocks.push(table(t, ['solutionDocs.columns.layer', 'solutionDocs.columns.component', 'solutionDocs.columns.technologyModule', 'solutionDocs.columns.responsibility', 'solutionDocs.columns.functions'], compRows, { emptyKey: 'solutionDocs.sections.architecture.layers.empty', dense: compRows.length > 12 }));
      const flowBlocks = [];
      for (const l of layers) if (l.flows.length) {
        flowBlocks.push(heading(4, l.name + '（' + l.id + '）'));
        flowBlocks.push(table(t, ['solutionDocs.columns.from', 'solutionDocs.columns.to', 'solutionDocs.columns.description'], l.flows.map((f) => [textCell(compName.get(f.from) || np, { sub: f.from }), textCell(compName.get(f.to) || np, { sub: f.to }), textCell(f.label || np)])));
      }
      if (flowBlocks.length) blocks.push({ type: 'details', summary: t('solutionDocs.sections.architecture.layers.flowsSummary'), badge: t('solutionDocs.sections.architecture.layers.flowsBadge', { count: layers.reduce((n, l) => n + l.flows.length, 0) }), blocks: flowBlocks });
    }
    sections.push({ id: 'arch-layers', title: t('solutionDocs.sections.architecture.layers.title'), description: t('solutionDocs.sections.architecture.layers.desc'), blocks });
  }
  // 05 集成与数据流
  {
    const blocks = [];
    if (!model.interfaces.length && !model.dataEntities.length && !flows.length) {
      blocks.push(emptyState(t, 'solutionDocs.sections.architecture.integration.empty'));
    } else {
      if (flows.length) blocks.push(callout(t, 'info', 'solutionDocs.sections.architecture.integration.flowsNoteTitle', 'solutionDocs.sections.architecture.integration.flowsNoteText', { count: flows.length }));
      blocks.push(heading(3, t('solutionDocs.sections.architecture.integration.interfacesHeading')));
      if (model.interfaces.length) {
        blocks.push(table(t, ['solutionDocs.columns.id', 'solutionDocs.columns.name', 'solutionDocs.columns.source', 'solutionDocs.columns.target', 'solutionDocs.columns.direction', 'solutionDocs.columns.protocol', 'solutionDocs.columns.fields', 'solutionDocs.columns.relatedFunctions'], model.interfaces.map((x) => [
          monoCell(x.id), textCell(x.name), textCell(x.source), textCell(x.target), { badge: t(ENUM_LABEL_KEYS.interfaceDirection[x.direction]), tone: enumTone('interfaceDirection', x.direction) }, textCell(x.protocol || np), String(x.fields.length), textCell(x.relatedFunctions.length ? x.relatedFunctions.join('、') : np),
        ]), { dense: model.interfaces.length > 10 }));
      } else blocks.push(emptyState(t, 'solutionDocs.sections.architecture.integration.emptyInterfaces'));
      blocks.push(heading(3, t('solutionDocs.sections.architecture.integration.entitiesHeading')));
      if (model.dataEntities.length) {
        blocks.push(table(t, ['solutionDocs.columns.id', 'solutionDocs.columns.name', 'solutionDocs.columns.entityType', 'solutionDocs.columns.module', 'solutionDocs.columns.owner', 'solutionDocs.columns.fields', 'solutionDocs.columns.relationships', 'solutionDocs.columns.relatedFunctions'], model.dataEntities.map((e) => [
          monoCell(e.id || '—'), textCell(e.name), { badge: t(ENUM_LABEL_KEYS.entityType[e.type]), tone: 'teal' }, textCell(e.module || np), textCell(e.owner || np), String(e.fields.length + e.keyFields.length), String(e.relationships.length), textCell(e.relatedFunctions.length ? e.relatedFunctions.join('、') : np),
        ]), { dense: model.dataEntities.length > 10 }));
      } else blocks.push(emptyState(t, 'solutionDocs.sections.architecture.integration.emptyEntities'));
      blocks.push(callout(t, 'info', 'solutionDocs.sections.architecture.integration.detailNoteTitle', 'solutionDocs.sections.architecture.integration.detailNoteText'));
    }
    sections.push({ id: 'arch-integration', title: t('solutionDocs.sections.architecture.integration.title'), description: t('solutionDocs.sections.architecture.integration.desc'), blocks });
  }
  // 06 ADR
  {
    const items = decisions.map((x) => {
      const meta = [];
      if (x.owners.length) meta.push({ label: t('solutionDocs.columns.owners'), value: x.owners.join('、') });
      if (x.relatedRequirements.length) meta.push({ label: t('solutionDocs.columns.relatedRequirements'), value: x.relatedRequirements.join('、') });
      const bullets = [];
      for (const cons of x.consequences) bullets.push(t('solutionDocs.sections.architecture.decisions.consequencePrefix') + cons);
      if (x.alternatives.length) bullets.push(t('solutionDocs.sections.architecture.decisions.alternativesPrefix') + x.alternatives.join('；'));
      return { title: x.key + ' · ' + x.title, badge: t(ENUM_LABEL_KEYS.decisionStatus[x.status]), tone: enumTone('decisionStatus', x.status), text: t('solutionDocs.sections.architecture.decisions.cardText', { context: x.context, decision: x.decision }), bullets: bullets.length ? bullets : undefined, meta: meta.length ? meta : undefined };
    });
    const blocks = items.length ? [{ type: 'cards', columns: 2, items }] : [emptyState(t, 'solutionDocs.sections.architecture.decisions.empty'), callout(t, 'warning', 'solutionDocs.sections.architecture.decisions.emptyTitle', 'solutionDocs.sections.architecture.decisions.emptyText')];
    sections.push({ id: 'arch-decisions', title: t('solutionDocs.sections.architecture.decisions.title'), description: t('solutionDocs.sections.architecture.decisions.desc'), blocks });
  }
  // 07 环境与非功能目标
  {
    const blocks = [];
    blocks.push(heading(3, t('solutionDocs.sections.architecture.environment.envHeading')));
    const envs = arch?.environments || [];
    blocks.push(envs.length ? table(t, ['solutionDocs.columns.environment', 'solutionDocs.columns.purpose', 'solutionDocs.columns.system', 'solutionDocs.columns.client', 'solutionDocs.columns.note'], envs.map((e) => [textCell(e.name), textCell(e.purpose || np), textCell(e.system || np), monoCell(e.client || np), textCell(e.note || np)])) : emptyState(t, 'solutionDocs.sections.architecture.environment.emptyEnv'));
    blocks.push(heading(3, t('solutionDocs.sections.architecture.environment.nfrHeading')));
    const nfrs = arch?.nonFunctional || [];
    blocks.push(nfrs.length ? table(t, ['solutionDocs.columns.id', 'solutionDocs.columns.nonFunctional', 'solutionDocs.columns.targetValue', 'solutionDocs.columns.description'], nfrs.map((n) => [monoCell(n.id || '—'), textCell(n.title), textCell(n.target), textCell(n.description || np)])) : emptyState(t, 'solutionDocs.sections.architecture.environment.emptyNfr'));
    sections.push({ id: 'arch-environment', title: t('solutionDocs.sections.architecture.environment.title'), description: t('solutionDocs.sections.architecture.environment.desc'), blocks });
  }
  // 08 风险与开放问题
  {
    const blocks = [];
    blocks.push(heading(3, t('solutionDocs.sections.architecture.risks.risksHeading')));
    const risks = arch?.risks || [];
    blocks.push(risks.length ? table(t, ['solutionDocs.columns.id', 'solutionDocs.columns.risk', 'solutionDocs.columns.description', 'solutionDocs.columns.probability', 'solutionDocs.columns.impact', 'solutionDocs.columns.response', 'solutionDocs.columns.owner', 'solutionDocs.columns.status'], risks.map((r) => [monoCell(r.id || '—'), textCell(r.title), textCell(r.description), r.probability ? { badge: enumLabel(t, 'riskLevel', r.probability), tone: enumTone('riskLevel', r.probability) } : textCell(np), r.impact ? { badge: enumLabel(t, 'riskLevel', r.impact), tone: enumTone('riskLevel', r.impact) } : textCell(np), textCell(r.response || np), textCell(r.owner || np), textCell(r.status || np)])) : emptyState(t, 'solutionDocs.sections.architecture.risks.emptyRisks'));
    blocks.push(heading(3, t('solutionDocs.sections.architecture.risks.issuesHeading')));
    blocks.push(model.openIssues.length ? issueTable(t, model.openIssues) : emptyState(t, 'solutionDocs.sections.architecture.risks.emptyIssues'));
    sections.push({ id: 'arch-risks', title: t('solutionDocs.sections.architecture.risks.title'), description: t('solutionDocs.sections.architecture.risks.desc'), blocks });
  }
  // 09 追溯与相关文档
  {
    const blocks = [];
    const reqKindRows = ARCH_REQ_KINDS.filter((k) => model.requirements.some((r) => (r.kind || 'unspecified') === k.key)).map((k) => [textCell(t(k.labelKey)), String(model.requirements.filter((r) => (r.kind || 'unspecified') === k.key).length)]);
    blocks.push(heading(3, t('solutionDocs.sections.architecture.trace.reqHeading')));
    blocks.push(table(t, ['solutionDocs.columns.requirementKind', 'solutionDocs.columns.count'], reqKindRows, { emptyKey: 'solutionDocs.sections.architecture.trace.emptyReqs' }));
    const compFn = [];
    for (const l of layers) for (const comp of l.components) if (comp.functions.length) compFn.push([textCell(l.name, { sub: l.id }), textCell(comp.name, { sub: comp.id }), textCell(fnText(comp.functions))]);
    blocks.push(heading(3, t('solutionDocs.sections.architecture.trace.compFnHeading')));
    blocks.push(table(t, ['solutionDocs.columns.layer', 'solutionDocs.columns.component', 'solutionDocs.columns.functions'], compFn, { emptyKey: 'solutionDocs.sections.architecture.trace.emptyCompFn' }));
    blocks.push(heading(3, t('solutionDocs.sections.architecture.trace.docsHeading')));
    blocks.push(linkCards(t, d.crossLinks));
    blocks.push(qualityNote(t, ctx, 'architecture'));
    sections.push({ id: 'arch-trace', title: t('solutionDocs.sections.architecture.trace.title'), description: t('solutionDocs.sections.architecture.trace.desc'), blocks });
  }
  d.sections = sections;
  d.crossLinks = crossLinksFor(ctx, 'architecture', [['functional', RELATION_KEYS.archToFunctional], ['detail', RELATION_KEYS.archToDetail], ['development', RELATION_KEYS.archToDevelopment], ['configuration', RELATION_KEYS.archToConfiguration]]);
  d.qualityGaps = q.qualityGaps.filter((g) => g.volume === 'architecture');
  return d;
}

export const LAYER_LEGEND_COLORS = Object.freeze(['#0f5b5f', '#2f6a63', '#66516b', '#8f621b', '#3d6372', '#8e534a', '#4f6672', '#2f6a63']);
export const ARCH_REQ_KINDS = Object.freeze([{ key: 'business', labelKey: 'solutionDocs.enums.requirementKind.business' }, { key: 'functional', labelKey: 'solutionDocs.enums.requirementKind.functional' }, { key: 'nonFunctional', labelKey: 'solutionDocs.enums.requirementKind.nonFunctional' }, { key: 'constraint', labelKey: 'solutionDocs.enums.requirementKind.constraint' }, { key: 'unspecified', labelKey: 'solutionDocs.enums.requirementKind.unspecified' }]);

function issueTable(t, issues) {
  return table(t, ['solutionDocs.columns.id', 'solutionDocs.columns.issue', 'solutionDocs.columns.description', 'solutionDocs.columns.impact', 'solutionDocs.columns.owner', 'solutionDocs.columns.status'], issues.map((x) => [monoCell(x.key), textCell(x.title), textCell(x.description || npOf(t)), textCell(x.impact || npOf(t)), textCell(x.owner || npOf(t)), x.status ? { badge: enumLabel(t, 'issueStatus', x.status), tone: enumTone('issueStatus', x.status) } : { text: npOf(t) }]));
}

/* ------------------------------ 2. 功能设计文档 ------------------------------ */

export function buildFunctional(ctx) {
  const t = ctx.t; const model = ctx.model; const q = ctx.quality; const c = q.counts; const np = npOf(t);
  const project = model.project; const fns = model.functions; const reqs = model.requirements; const procs = model.processes;
  const d = volumeHeader(ctx, 'functional');
  const tr = q.trace;
  const fnName = new Map(fns.map((f) => [f.id, f.name]));
  const procName = new Map(procs.map((p) => [p.id, p.name]));
  d.kpis = [
    kpi(t, 'solutionDocs.kpis.volumeScore', d.completeness.score, { note: d.completeness.gradeLabel, tone: d.completeness.grade === 'complete' ? 'green' : d.completeness.grade === 'partial' ? 'amber' : 'red' }),
    kpi(t, 'solutionDocs.kpis.requirements', c.requirements),
    kpi(t, 'solutionDocs.kpis.functions', c.functions),
    kpi(t, 'solutionDocs.kpis.requirementCoverage', pctText(tr.requirements.coverage), { noteKey: 'solutionDocs.kpis.requirementCoverageNote', vars: { covered: tr.requirements.covered, total: tr.requirements.total } }),
    kpi(t, 'solutionDocs.kpis.functionsWithLogic', tr.functions.withLogic + ' / ' + tr.functions.total),
    kpi(t, 'solutionDocs.kpis.processes', c.processes + ' / ' + c.processSteps, { noteKey: 'solutionDocs.kpis.processesNote', vars: { processes: c.processes, processSteps: c.processSteps } }),
  ];
  const sections = [];
  // 01 背景
  {
    const blocks = [];
    if (project.description || project.businessContext) {
      if (project.description) blocks.push(paragraph(project.description));
      if (project.businessContext) blocks.push(heading(3, t('solutionDocs.sections.functional.background.businessHeading')), paragraph(project.businessContext));
    } else blocks.push(emptyState(t, 'solutionDocs.sections.functional.background.emptyDescription'));
    blocks.push(heading(3, t('solutionDocs.sections.functional.background.goalsHeading')));
    blocks.push(project.goals.length ? { type: 'list', style: 'check', items: project.goals } : emptyState(t, 'solutionDocs.sections.functional.background.emptyGoals'));
    blocks.push(heading(3, t('solutionDocs.sections.functional.background.scopeHeading')));
    blocks.push({ type: 'cards', columns: 2, items: [
      { title: t('solutionDocs.sections.functional.background.scopeIn'), badge: String(project.scopeIn.length), tone: 'green', bullets: project.scopeIn.length ? project.scopeIn : undefined, text: project.scopeIn.length ? undefined : t('solutionDocs.sections.functional.background.emptyScope') },
      { title: t('solutionDocs.sections.functional.background.scopeOut'), badge: String(project.scopeOut.length), tone: 'gray', bullets: project.scopeOut.length ? project.scopeOut : undefined, text: project.scopeOut.length ? undefined : t('solutionDocs.sections.functional.background.emptyScope') },
    ] });
    blocks.push(heading(3, t('solutionDocs.sections.functional.background.constraintsHeading')));
    const caRows = [];
    for (const x of project.constraints) caRows.push([textCell(t('solutionDocs.drivers.constraint')), textCell(x)]);
    for (const x of project.assumptions) caRows.push([textCell(t('solutionDocs.drivers.assumption')), textCell(x)]);
    blocks.push(table(t, ['solutionDocs.columns.constraintType', 'solutionDocs.columns.description'], caRows, { emptyKey: 'solutionDocs.sections.functional.background.emptyConstraints' }));
    blocks.push(heading(3, t('solutionDocs.sections.functional.background.stakeholdersHeading')));
    blocks.push(project.stakeholders.length ? table(t, ['solutionDocs.columns.stakeholder', 'solutionDocs.columns.role', 'solutionDocs.columns.responsibility', 'solutionDocs.columns.concern'], project.stakeholders.map((s) => [textCell(s.name), textCell(s.role), textCell(s.responsibility || np), textCell(s.concern || np)])) : emptyState(t, 'solutionDocs.sections.functional.background.emptyStakeholders'));
    sections.push({ id: 'fn-background', title: t('solutionDocs.sections.functional.background.title'), description: t('solutionDocs.sections.functional.background.desc'), blocks });
  }
  // 02 能力地图
  {
    const blocks = [];
    if (!fns.length) {
      blocks.push(emptyState(t, 'solutionDocs.sections.functional.capabilities.empty'));
      blocks.push(callout(t, 'warning', 'solutionDocs.sections.functional.capabilities.emptyTitle', 'solutionDocs.sections.functional.capabilities.emptyText'));
    } else {
      const moduleOrder = []; const byModule = new Map();
      for (const f of fns) { const m = f.module || t('solutionDocs.common.unassignedModule'); if (!byModule.has(m)) { byModule.set(m, []); moduleOrder.push(m); } byModule.get(m).push(f); }
      const items = moduleOrder.map((m) => {
        const list = byModule.get(m); const shown = list.slice(0, 8);
        const bullets = shown.map((f) => f.id + ' · ' + f.name);
        if (list.length > shown.length) bullets.push(t('solutionDocs.sections.functional.capabilities.moreItems', { count: list.length - shown.length }));
        return { title: m, badge: t('solutionDocs.sections.functional.capabilities.moduleBadge', { count: list.length }), tone: 'purple', bullets, stats: [{ label: t('solutionDocs.sections.functional.capabilities.mustLabel'), value: String(list.filter((f) => f.priority === 'must').length) }, { label: t('solutionDocs.sections.functional.capabilities.doneLabel'), value: String(list.filter((f) => f.status === 'done').length) }] };
      });
      blocks.push({ type: 'cards', columns: 3, items });
      blocks.push(heading(3, t('solutionDocs.sections.functional.capabilities.listHeading')));
      blocks.push(table(t, ['solutionDocs.columns.module', 'solutionDocs.columns.functionId', 'solutionDocs.columns.functionName', 'solutionDocs.columns.priority', 'solutionDocs.columns.status', 'solutionDocs.columns.ownersActors', 'solutionDocs.columns.processes'], fns.map((f) => [
        textCell(f.module || np), monoCell(f.id), textCell(f.name, { sub: f.description ? f.description.slice(0, 80) + (f.description.length > 80 ? '…' : '') : undefined }), f.priority ? { badge: enumLabel(t, 'priority', f.priority), tone: enumTone('priority', f.priority) } : textCell(np), f.status ? { badge: enumLabel(t, 'itemStatus', f.status), tone: enumTone('itemStatus', f.status) } : textCell(np), textCell([...f.owners, ...f.actors].join('、') || np), textCell(f.relates.processes.length ? f.relates.processes.join('、') : np),
      ]), { dense: fns.length > 12 }));
    }
    sections.push({ id: 'fn-capabilities', title: t('solutionDocs.sections.functional.capabilities.title'), description: t('solutionDocs.sections.functional.capabilities.desc'), blocks });
  }
  // 03 端到端业务流程
  {
    const blocks = [];
    if (!procs.length) {
      blocks.push(emptyState(t, 'solutionDocs.sections.functional.processes.empty'));
      blocks.push(callout(t, 'note', 'solutionDocs.sections.functional.processes.emptyTitle', 'solutionDocs.sections.functional.processes.emptyText'));
    } else {
      blocks.push(table(t, ['solutionDocs.columns.processId', 'solutionDocs.columns.processName', 'solutionDocs.columns.owner', 'solutionDocs.columns.trigger', 'solutionDocs.columns.steps', 'solutionDocs.columns.outcome', 'solutionDocs.columns.relatedFunctions'], procs.map((p) => [monoCell(p.id), textCell(p.name), textCell(p.owner || np), textCell(p.trigger || np), String(p.steps.length), textCell(p.outcome || np), textCell(p.relatedFunctions.length ? p.relatedFunctions.map((id) => fnName.has(id) ? fnName.get(id) + '（' + id + '）' : id).join('、') : np)]), { dense: procs.length > 8 }));
      procs.forEach((p, pi) => {
        const facts = [
          [t('solutionDocs.columns.owner'), p.owner || np], [t('solutionDocs.columns.trigger'), p.trigger || np], [t('solutionDocs.columns.outcome'), p.outcome || np], [t('solutionDocs.columns.frequency'), p.frequency || np],
          [t('solutionDocs.columns.actors'), p.actors.length ? p.actors.join('、') : np], [t('solutionDocs.columns.systems'), p.systems.length ? p.systems.join('、') : np],
        ].map(([label, value]) => ({ label, value }));
        const pblocks = [];
        if (p.description) pblocks.push(paragraph(p.description));
        pblocks.push({ type: 'facts', items: facts });
        if (p.steps.length) {
          pblocks.push(heading(4, t('solutionDocs.sections.functional.processes.stepsHeading')));
          pblocks.push({ type: 'timeline', items: p.steps.map((s) => {
            const bullets = [];
            if (s.inputs.length) bullets.push(t('solutionDocs.sections.functional.processes.inputsLabel') + '：' + s.inputs.join('、'));
            if (s.outputs.length) bullets.push(t('solutionDocs.sections.functional.processes.outputsLabel') + '：' + s.outputs.join('、'));
            if (s.controls.length) bullets.push(t('solutionDocs.sections.functional.processes.controlsLabel') + '：' + s.controls.join('、'));
            if (s.exceptions.length) bullets.push(t('solutionDocs.sections.functional.processes.exceptionsLabel') + '：' + s.exceptions.join('、'));
            const meta = [];
            if (s.actor) meta.push({ label: t('solutionDocs.columns.actor'), value: s.actor });
            if (s.system) meta.push({ label: t('solutionDocs.columns.system'), value: s.system });
            return { marker: String(pi + 1) + '.' + (s.id || ''), step: s.id || undefined, title: s.step, text: s.description || undefined, meta: meta.length ? meta : undefined, bullets: bullets.length ? bullets : undefined };
          }) });
        } else pblocks.push(emptyState(t, 'solutionDocs.sections.functional.processes.noSteps'));
        blocks.push({ type: 'details', summary: p.name + '（' + p.id + '）', badge: t('solutionDocs.sections.functional.processes.badge', { count: p.steps.length }), blocks: pblocks });
      });
    }
    sections.push({ id: 'fn-processes', title: t('solutionDocs.sections.functional.processes.title'), description: t('solutionDocs.sections.functional.processes.desc'), blocks });
  }
  // 04 功能明细
  {
    const blocks = [];
    if (!fns.length) {
      blocks.push(emptyState(t, 'solutionDocs.sections.functional.functions.empty'));
      blocks.push(callout(t, 'warning', 'solutionDocs.sections.functional.functions.emptyTitle', 'solutionDocs.sections.functional.functions.emptyText'));
    } else {
      const relateFacts = (f) => {
        const rel = f.relates; const rows = [];
        const fmt = (ids, names) => ids.length ? ids.map((id) => names && names.has(id) ? names.get(id) + '（' + id + '）' : id).join('、') : np;
        rows.push([t('solutionDocs.columns.relatedRequirements'), fmt(rel.requirements)]);
        rows.push([t('solutionDocs.columns.relatedProcesses'), fmt(rel.processes, procName)]);
        rows.push([t('solutionDocs.columns.relatedInterfaces'), fmt(rel.interfaces)]);
        rows.push([t('solutionDocs.columns.relatedConfigActivities'), fmt(rel.configActivities)]);
        rows.push([t('solutionDocs.columns.relatedDataEntities'), fmt(rel.dataEntities)]);
        rows.push([t('solutionDocs.columns.relatedDevelopmentObjects'), fmt(rel.developmentObjects)]);
        rows.push([t('solutionDocs.columns.relatedRoles'), fmt(rel.roles)]);
        return rows;
      };
      for (const f of fns) {
        const b = [];
        b.push({ type: 'facts', items: [
          { label: t('solutionDocs.columns.module'), value: f.module || np }, { label: t('solutionDocs.columns.group'), value: f.group || np },
          { label: t('solutionDocs.columns.priority'), value: f.priority ? enumLabel(t, 'priority', f.priority) : np }, { label: t('solutionDocs.columns.status'), value: f.status ? enumLabel(t, 'itemStatus', f.status) : np },
          { label: t('solutionDocs.columns.owners'), value: f.owners.length ? f.owners.join('、') : np }, { label: t('solutionDocs.columns.actors'), value: f.actors.length ? f.actors.join('、') : np },
          { label: t('solutionDocs.columns.triggers'), value: f.triggers.length ? f.triggers.join('；') : np }, { label: t('solutionDocs.columns.preconditions'), value: f.preconditions.length ? f.preconditions.join('；') : np },
        ] });
        b.push(heading(4, t('solutionDocs.sections.functional.functions.responsibility')));
        b.push(f.description ? paragraph(f.description) : emptyState(t, 'solutionDocs.sections.functional.functions.noDescription'));
        if (f.benefit) { b.push(heading(4, t('solutionDocs.sections.functional.functions.benefit'))); b.push(paragraph(f.benefit)); }
        b.push(heading(4, t('solutionDocs.sections.functional.functions.inputs')));
        b.push(f.inputs.length ? table(t, ['solutionDocs.columns.inputName', 'solutionDocs.columns.inputType', 'solutionDocs.columns.required', 'solutionDocs.columns.description'], f.inputs.map((x) => [textCell(x.name), textCell(x.type || np), boolBadge(t, x.required), textCell(x.description || np)]), { dense: true }) : emptyState(t, 'solutionDocs.sections.functional.functions.noInputs'));
        b.push(heading(4, t('solutionDocs.sections.functional.functions.logic')));
        b.push(f.logic.length ? { type: 'timeline', items: f.logic.map((x, i) => ({ marker: String(i + 1), step: x.actor || x.system ? [x.actor, x.system].filter(Boolean).join(' · ') : undefined, title: x.step, text: x.detail || undefined })) } : emptyState(t, 'solutionDocs.sections.functional.functions.noLogic'));
        b.push(heading(4, t('solutionDocs.sections.functional.functions.rules')));
        b.push(f.businessRules.length ? table(t, ['solutionDocs.columns.ruleId', 'solutionDocs.columns.rule', 'solutionDocs.columns.rationale'], f.businessRules.map((x) => [monoCell(x.id || '—'), textCell(x.rule), textCell(x.rationale || np)]), { dense: true }) : emptyState(t, 'solutionDocs.sections.functional.functions.noRules'));
        b.push(heading(4, t('solutionDocs.sections.functional.functions.outputs')));
        b.push(f.outputs.length ? table(t, ['solutionDocs.columns.outputName', 'solutionDocs.columns.outputType', 'solutionDocs.columns.description'], f.outputs.map((x) => [textCell(x.name), textCell(x.type || np), textCell(x.description || np)]), { dense: true }) : emptyState(t, 'solutionDocs.sections.functional.functions.noOutputs'));
        b.push(heading(4, t('solutionDocs.sections.functional.functions.exceptions')));
        b.push(f.exceptions.length ? table(t, ['solutionDocs.columns.exceptionCode', 'solutionDocs.columns.message', 'solutionDocs.columns.handling'], f.exceptions.map((x) => [monoCell(x.code || '—'), textCell(x.message), textCell(x.handling || np)]), { dense: true }) : emptyState(t, 'solutionDocs.sections.functional.functions.noExceptions'));
        b.push(heading(4, t('solutionDocs.sections.functional.functions.acceptance')));
        b.push(f.acceptanceCriteria.length ? { type: 'list', style: 'check', items: f.acceptanceCriteria } : emptyState(t, 'solutionDocs.sections.functional.functions.noAcceptance'));
        b.push(heading(4, t('solutionDocs.sections.functional.functions.relates')));
        b.push({ type: 'facts', items: relateFacts(f).map(([label, value]) => ({ label, value })) });
        blocks.push({ type: 'details', id: 'fn-' + f.id, summary: f.id + ' · ' + f.name, badge: f.priority ? enumLabel(t, 'priority', f.priority) : f.status ? enumLabel(t, 'itemStatus', f.status) : undefined, tone: f.priority ? enumTone('priority', f.priority) : f.status ? enumTone('itemStatus', f.status) : undefined, blocks: b });
      }
    }
    sections.push({ id: 'fn-functions', title: t('solutionDocs.sections.functional.functions.title'), description: t('solutionDocs.sections.functional.functions.desc'), blocks });
  }
  // 05 需求→功能追溯矩阵
  {
    const blocks = [];
    const linkedFunctionIds = [];
    const linkedSet = new Map();
    for (const r of reqs) for (const id of r.functions) if (fnName.has(id) && !linkedSet.has(id)) { linkedSet.set(id, []); linkedFunctionIds.push(id); }
    for (const f of fns) for (const rid of f.relates.requirements) if (reqs.some((r) => r.id === rid) && !linkedSet.has(f.id)) { linkedSet.set(f.id, []); linkedFunctionIds.push(f.id); }
    for (const r of reqs) {
      const ids = new Set();
      for (const id of r.functions) if (fnName.has(id)) ids.add(id);
      for (const f of fns) if (f.relates.requirements.includes(r.id)) ids.add(f.id);
      linkedSet.set(r.id, [...ids]);
    }
    if (!reqs.length) {
      blocks.push(emptyState(t, 'solutionDocs.sections.functional.trace.empty'));
      blocks.push(callout(t, 'warning', 'solutionDocs.sections.functional.trace.emptyTitle', 'solutionDocs.sections.functional.trace.emptyText'));
    } else {
      const shownFns = linkedFunctionIds.slice(0, 36);
      const columns = shownFns.map((id) => ({ label: id }));
      columns.push({ label: t('solutionDocs.columns.coverage') });
      const rows = reqs.map((r) => {
        const linked = linkedSet.get(r.id) || [];
        const cells = shownFns.map((id) => (linked.includes(id) ? { status: 'covered', title: fnName.get(id) + '（' + id + '）' } : { status: 'none', title: t('solutionDocs.sections.functional.trace.cellNone') }));
        cells.push(linked.length ? { status: 'covered', text: t('solutionDocs.sections.functional.trace.covered'), title: t('solutionDocs.sections.functional.trace.covered') } : { status: 'gap', text: t('solutionDocs.sections.functional.trace.uncovered'), title: t('solutionDocs.sections.functional.trace.uncovered') });
        return { label: r.id + ' · ' + r.title, sub: enumLabel(t, 'requirementKind', r.kind || 'business') + ' · ' + (r.priority ? enumLabel(t, 'priority', r.priority) : np), cells };
      });
      if (linkedFunctionIds.length > shownFns.length) blocks.push(callout(t, 'note', 'solutionDocs.sections.functional.trace.cappedTitle', 'solutionDocs.sections.functional.trace.cappedText', { shown: shownFns.length, total: linkedFunctionIds.length }));
      blocks.push({ type: 'matrix', rowHeader: t('solutionDocs.columns.requirement'), columns, rows, caption: t('solutionDocs.sections.functional.trace.matrixCaption', { requirements: reqs.length, functions: shownFns.length }) });
      blocks.push(callout(t, 'info', 'solutionDocs.sections.functional.trace.coverageTitle', 'solutionDocs.sections.functional.trace.coverageNote', { covered: tr.requirements.covered, total: tr.requirements.total, rate: pctText(tr.requirements.coverage) }, tr.requirements.uncoveredIds.length ? [t('solutionDocs.sections.functional.trace.uncoveredList', { ids: tr.requirements.uncoveredIds.join('、') })] : undefined));
      blocks.push(heading(3, t('solutionDocs.sections.functional.trace.tableHeading')));
      blocks.push(table(t, ['solutionDocs.columns.requirementId', 'solutionDocs.columns.requirementTitle', 'solutionDocs.columns.requirementKind', 'solutionDocs.columns.priority', 'solutionDocs.columns.status', 'solutionDocs.columns.linkedFunctions', 'solutionDocs.columns.coverage'], reqs.map((r) => {
        const linked = linkedSet.get(r.id) || [];
        return [monoCell(r.id), textCell(r.title, { sub: r.description ? r.description.slice(0, 100) + (r.description.length > 100 ? '…' : '') : undefined }), r.kind ? { badge: enumLabel(t, 'requirementKind', r.kind), tone: enumTone('requirementKind', r.kind) } : textCell(np), r.priority ? { badge: enumLabel(t, 'priority', r.priority), tone: enumTone('priority', r.priority) } : textCell(np), r.status ? { badge: enumLabel(t, 'itemStatus', r.status), tone: enumTone('itemStatus', r.status) } : textCell(np), textCell(linked.length ? linked.map((id) => id + ' · ' + fnName.get(id)).join('；') : np), linked.length ? { badge: t('solutionDocs.sections.functional.trace.covered'), tone: 'green' } : { badge: t('solutionDocs.sections.functional.trace.uncovered'), tone: 'red' }];
      }), { dense: reqs.length > 8 }));
      const acRows = [];
      for (const r of reqs) for (const ac of r.acceptanceCriteria) acRows.push([monoCell(r.id), textCell(r.title), textCell(ac)]);
      if (acRows.length) { blocks.push(heading(3, t('solutionDocs.sections.functional.trace.acHeading'))); blocks.push(table(t, ['solutionDocs.columns.requirementId', 'solutionDocs.columns.requirementTitle', 'solutionDocs.columns.acceptanceCriterion'], acRows, { dense: true })); }
    }
    sections.push({ id: 'fn-trace', title: t('solutionDocs.sections.functional.trace.title'), description: t('solutionDocs.sections.functional.trace.desc'), blocks });
  }
  // 06 缺口与待确认
  {
    const blocks = [];
    const missing = [
      ['logic', fns.filter((f) => !f.logic.length), 'solutionDocs.sections.functional.gaps.missingLogic'],
      ['rules', fns.filter((f) => !f.businessRules.length), 'solutionDocs.sections.functional.gaps.missingRules'],
      ['exceptions', fns.filter((f) => !f.exceptions.length), 'solutionDocs.sections.functional.gaps.missingExceptions'],
      ['acceptance', fns.filter((f) => !f.acceptanceCriteria.length), 'solutionDocs.sections.functional.gaps.missingAcceptance'],
      ['description', fns.filter((f) => !f.description), 'solutionDocs.sections.functional.gaps.missingDescription'],
    ];
    const items = missing.filter((x) => x[1].length).map(([, list, key]) => ({ title: t(key), badge: String(list.length), tone: 'amber', text: t('solutionDocs.sections.functional.gaps.missingList', { ids: list.slice(0, 14).map((f) => f.id).join('、') + (list.length > 14 ? ' …' : '') }) }));
    blocks.push(heading(3, t('solutionDocs.sections.functional.gaps.missingTitle')));
    blocks.push(items.length ? { type: 'list', items } : callout(t, 'success', 'solutionDocs.sections.functional.gaps.noMissingTitle', 'solutionDocs.sections.functional.gaps.noMissingText'));
    blocks.push(heading(3, t('solutionDocs.sections.functional.gaps.issuesHeading')));
    blocks.push(model.openIssues.length ? issueTable(t, model.openIssues) : emptyState(t, 'solutionDocs.sections.functional.gaps.emptyIssues'));
    blocks.push(heading(3, t('solutionDocs.sections.functional.gaps.qualityHeading')));
    blocks.push(qualityNote(t, ctx, 'functional'));
    blocks.push(heading(3, t('solutionDocs.sections.functional.gaps.warningsHeading')));
    blocks.push(warningsListBlock(ctx));
    sections.push({ id: 'fn-gaps', title: t('solutionDocs.sections.functional.gaps.title'), description: t('solutionDocs.sections.functional.gaps.desc'), blocks });
  }
  d.sections = sections;
  d.crossLinks = crossLinksFor(ctx, 'functional', [['architecture', RELATION_KEYS.functionalToArchitecture], ['detail', RELATION_KEYS.functionalToDetail], ['user', RELATION_KEYS.functionalToUser], ['configuration', RELATION_KEYS.functionalToConfiguration]]);
  return d;
}

/* ------------------------------ 3. 详细设计文档 ------------------------------ */

export function buildDetail(ctx) {
  const t = ctx.t; const model = ctx.model; const q = ctx.quality; const c = q.counts; const np = npOf(t);
  const fns = model.functions; const procs = model.processes; const ifaces = model.interfaces; const ents = model.dataEntities; const project = model.project;
  const d = volumeHeader(ctx, 'detail'); const tr = q.trace;
  d.crossLinks = crossLinksFor(ctx, 'detail', [['functional', RELATION_KEYS.detailToFunctional], ['development', RELATION_KEYS.detailToDevelopment], ['configuration', RELATION_KEYS.detailToConfiguration], ['architecture', RELATION_KEYS.detailToArchitecture]]);
  const fnName = new Map(fns.map((f) => [f.id, f.name]));
  d.kpis = [
    kpi(t, 'solutionDocs.kpis.volumeScore', d.completeness.score, { note: d.completeness.gradeLabel, tone: d.completeness.grade === 'complete' ? 'green' : d.completeness.grade === 'partial' ? 'amber' : 'red' }),
    kpi(t, 'solutionDocs.kpis.functionsWithLogic', tr.functions.withLogic + ' / ' + tr.functions.total),
    kpi(t, 'solutionDocs.kpis.functionsWithRules', tr.functions.withRules + ' / ' + tr.functions.total),
    kpi(t, 'solutionDocs.kpis.functionsWithExceptions', tr.functions.withExceptions + ' / ' + tr.functions.total),
    kpi(t, 'solutionDocs.kpis.interfaceFields', tr.interfaces.fields, { noteKey: 'solutionDocs.kpis.interfaceFieldsNote', vars: { interfaces: tr.interfaces.total, withFields: tr.interfaces.withFields, mapped: tr.interfaces.mappedFields } }),
    kpi(t, 'solutionDocs.kpis.entityFields', tr.dataEntities.fields, { noteKey: 'solutionDocs.kpis.entityFieldsNote', vars: { entities: tr.dataEntities.total, relationships: tr.dataEntities.relationships } }),
  ];
  const sections = [];
  // 01 概览
  {
    const blocks = [];
    blocks.push(paragraph(project.description || t('solutionDocs.sections.detail.overview.intro', { functions: c.functions, requirements: c.requirements, interfaces: c.interfaces, entities: c.dataEntities, processes: c.processes })));
    blocks.push(heading(3, t('solutionDocs.sections.detail.overview.constraintsHeading')));
    blocks.push(project.constraints.length ? { type: 'list', items: project.constraints } : emptyState(t, 'solutionDocs.sections.detail.overview.emptyConstraints'));
    blocks.push(heading(3, t('solutionDocs.sections.detail.overview.assumptionsHeading')));
    blocks.push(project.assumptions.length ? { type: 'list', items: project.assumptions } : emptyState(t, 'solutionDocs.sections.detail.overview.emptyAssumptions'));
    blocks.push(heading(3, t('solutionDocs.sections.detail.overview.principlesHeading')));
    const principles = model.architecture?.principles || [];
    blocks.push(principles.length ? table(t, ['solutionDocs.columns.id', 'solutionDocs.columns.principle', 'solutionDocs.columns.description', 'solutionDocs.columns.implications'], principles.map((p) => [monoCell(p.id || '—'), textCell(p.title), textCell(p.description), textCell(p.implications.length ? p.implications.join('；') : np)])) : emptyState(t, 'solutionDocs.sections.detail.overview.emptyPrinciples'));
    sections.push({ id: 'detail-overview', title: t('solutionDocs.sections.detail.overview.title'), description: t('solutionDocs.sections.detail.overview.desc'), blocks });
  }
  // 02 实现级逻辑链
  {
    const blocks = [];
    if (!fns.length) {
      blocks.push(emptyState(t, 'solutionDocs.sections.detail.logic.empty'));
      blocks.push(callout(t, 'warning', 'solutionDocs.sections.detail.logic.emptyTitle', 'solutionDocs.sections.detail.logic.emptyText'));
    } else {
      for (const f of fns) {
        const b = [];
        const systems = [...new Set(f.logic.map((x) => x.system).filter(Boolean))];
        b.push({ type: 'facts', items: [
          { label: t('solutionDocs.columns.triggers'), value: f.triggers.length ? f.triggers.join('；') : np },
          { label: t('solutionDocs.columns.actors'), value: f.actors.length ? f.actors.join('、') : np },
          { label: t('solutionDocs.columns.preconditions'), value: f.preconditions.length ? f.preconditions.join('；') : np },
          { label: t('solutionDocs.columns.systems'), value: systems.length ? systems.join('、') : np },
        ] });
        b.push(heading(4, t('solutionDocs.sections.detail.logic.inputs')));
        b.push(f.inputs.length ? table(t, ['solutionDocs.columns.inputName', 'solutionDocs.columns.inputType', 'solutionDocs.columns.required', 'solutionDocs.columns.description'], f.inputs.map((x) => [textCell(x.name), textCell(x.type || np), boolBadge(t, x.required), textCell(x.description || np)]), { dense: true }) : emptyState(t, 'solutionDocs.sections.detail.logic.noInputs'));
        b.push(heading(4, t('solutionDocs.sections.detail.logic.steps')));
        b.push(f.logic.length ? { type: 'timeline', items: f.logic.map((x, i) => ({ marker: String(i + 1), title: x.step, text: x.detail || undefined, meta: [x.actor ? { label: t('solutionDocs.columns.actor'), value: x.actor } : null, x.system ? { label: t('solutionDocs.columns.system'), value: x.system } : null].filter(Boolean) })) } : emptyState(t, 'solutionDocs.sections.detail.logic.noLogic'));
        b.push(heading(4, t('solutionDocs.sections.detail.logic.rules')));
        b.push(f.businessRules.length ? table(t, ['solutionDocs.columns.ruleId', 'solutionDocs.columns.rule', 'solutionDocs.columns.rationale'], f.businessRules.map((x) => [monoCell(x.id || '—'), textCell(x.rule), textCell(x.rationale || np)]), { dense: true }) : emptyState(t, 'solutionDocs.sections.detail.logic.noRules'));
        b.push(heading(4, t('solutionDocs.sections.detail.logic.outputs')));
        b.push(f.outputs.length ? table(t, ['solutionDocs.columns.outputName', 'solutionDocs.columns.outputType', 'solutionDocs.columns.description'], f.outputs.map((x) => [textCell(x.name), textCell(x.type || np), textCell(x.description || np)]), { dense: true }) : emptyState(t, 'solutionDocs.sections.detail.logic.noOutputs'));
        b.push(heading(4, t('solutionDocs.sections.detail.logic.exceptions')));
        b.push(f.exceptions.length ? table(t, ['solutionDocs.columns.exceptionCode', 'solutionDocs.columns.message', 'solutionDocs.columns.handling'], f.exceptions.map((x) => [monoCell(x.code || '—'), textCell(x.message), textCell(x.handling || np)]), { dense: true }) : emptyState(t, 'solutionDocs.sections.detail.logic.noExceptions'));
        b.push(heading(4, t('solutionDocs.sections.detail.logic.acceptance')));
        b.push(f.acceptanceCriteria.length ? { type: 'list', style: 'check', items: f.acceptanceCriteria } : emptyState(t, 'solutionDocs.sections.detail.logic.noAcceptance'));
        blocks.push({ type: 'details', id: 'fn-' + f.id, summary: f.id + ' · ' + f.name, badge: f.status ? enumLabel(t, 'itemStatus', f.status) : f.priority ? enumLabel(t, 'priority', f.priority) : undefined, tone: f.status ? enumTone('itemStatus', f.status) : f.priority ? enumTone('priority', f.priority) : undefined, blocks: b });
      }
    }
    sections.push({ id: 'detail-logic', title: t('solutionDocs.sections.detail.logic.title'), description: t('solutionDocs.sections.detail.logic.desc'), blocks });
  }
  // 03 流程控制与异常
  {
    const blocks = [];
    const rows = [];
    for (const p of procs) for (const s of p.steps) rows.push([
      textCell(p.name, { sub: p.id }), textCell(s.step, { sub: s.id || undefined }), textCell([s.actor, s.system].filter(Boolean).join(' · ') || np),
      textCell(s.controls.length ? s.controls.join('；') : np), textCell(s.exceptions.length ? s.exceptions.join('；') : np), textCell(s.inputs.length || s.outputs.length ? [s.inputs.length ? t('solutionDocs.sections.detail.process.inPrefix') + s.inputs.join('、') : '', s.outputs.length ? t('solutionDocs.sections.detail.process.outPrefix') + s.outputs.join('、') : ''].filter(Boolean).join('；') : np),
    ]);
    blocks.push(heading(3, t('solutionDocs.sections.detail.process.processTableHeading')));
    blocks.push(table(t, ['solutionDocs.columns.processName', 'solutionDocs.columns.step', 'solutionDocs.columns.actorSystem', 'solutionDocs.columns.controls', 'solutionDocs.columns.exceptionHandling', 'solutionDocs.columns.inputsOutputs'], rows, { emptyKey: 'solutionDocs.sections.detail.process.emptyProcessSteps', dense: rows.length > 10 }));
    const exRows = [];
    for (const f of fns) for (const x of f.exceptions) exRows.push([textCell(f.name, { sub: f.id }), monoCell(x.code || '—'), textCell(x.message), textCell(x.handling || np)]);
    blocks.push(heading(3, t('solutionDocs.sections.detail.process.exceptionsHeading')));
    blocks.push(table(t, ['solutionDocs.columns.function', 'solutionDocs.columns.exceptionCode', 'solutionDocs.columns.message', 'solutionDocs.columns.handling'], exRows, { emptyKey: 'solutionDocs.sections.detail.process.emptyExceptions', dense: exRows.length > 10 }));
    sections.push({ id: 'detail-process', title: t('solutionDocs.sections.detail.process.title'), description: t('solutionDocs.sections.detail.process.desc'), blocks });
  }
  // 04 接口
  {
    const blocks = [];
    if (!ifaces.length) {
      blocks.push(emptyState(t, 'solutionDocs.sections.detail.interfaces.empty'));
      blocks.push(callout(t, 'note', 'solutionDocs.sections.detail.interfaces.emptyTitle', 'solutionDocs.sections.detail.interfaces.emptyText'));
    } else {
      blocks.push(callout(t, 'info', 'solutionDocs.sections.detail.interfaces.statsTitle', 'solutionDocs.sections.detail.interfaces.fieldsStats', { fields: tr.interfaces.fields, mapped: tr.interfaces.mappedFields, required: tr.interfaces.requiredFields, interfaces: tr.interfaces.total, withFields: tr.interfaces.withFields }));
      for (const x of ifaces) {
        const b = [];
        b.push(paragraph(x.description || t('solutionDocs.sections.detail.interfaces.noDescription')));
        b.push({ type: 'facts', items: [
          { label: t('solutionDocs.columns.source'), value: x.source }, { label: t('solutionDocs.columns.target'), value: x.target },
          { label: t('solutionDocs.columns.direction'), value: t(ENUM_LABEL_KEYS.interfaceDirection[x.direction]) },
          { label: t('solutionDocs.columns.protocol'), value: x.protocol || np }, { label: t('solutionDocs.columns.trigger'), value: x.trigger || np },
          { label: t('solutionDocs.columns.frequency'), value: x.frequency || np }, { label: t('solutionDocs.columns.status'), value: x.status || np },
          { label: t('solutionDocs.columns.relatedFunctions'), value: x.relatedFunctions.length ? x.relatedFunctions.map((id) => fnName.has(id) ? fnName.get(id) + '（' + id + '）' : id).join('、') : np },
        ] });
        b.push(heading(4, t('solutionDocs.sections.detail.interfaces.fieldsHeading')));
        b.push(x.fields.length ? table(t, ['solutionDocs.columns.fieldName', 'solutionDocs.columns.targetField', 'solutionDocs.columns.fieldType', 'solutionDocs.columns.fieldLength', 'solutionDocs.columns.required', 'solutionDocs.columns.description', 'solutionDocs.columns.transform'], x.fields.map((f) => [monoCell(f.name), monoCell(f.targetName || '—'), textCell(f.type || np), monoCell(f.length || '—'), boolBadge(t, f.required), textCell(f.description || np), textCell(f.transform || np)]), { dense: x.fields.length > 8 }) : emptyState(t, 'solutionDocs.sections.detail.interfaces.noFields'));
        b.push(heading(4, t('solutionDocs.sections.detail.interfaces.notesHeading')));
        const notes = [];
        for (const s of x.security) notes.push(t('solutionDocs.sections.detail.interfaces.securityPrefix') + s);
        for (const s of x.errorHandling) notes.push(t('solutionDocs.sections.detail.interfaces.errorPrefix') + s);
        b.push(notes.length ? { type: 'list', items: notes } : emptyState(t, 'solutionDocs.sections.detail.interfaces.noNotes'));
        blocks.push({ type: 'details', id: 'iface-' + x.id, summary: x.id + ' · ' + x.name + '（' + x.source + ' → ' + x.target + '）', badge: t(ENUM_LABEL_KEYS.interfaceDirection[x.direction]), tone: enumTone('interfaceDirection', x.direction), blocks: b });
      }
    }
    sections.push({ id: 'detail-interfaces', title: t('solutionDocs.sections.detail.interfaces.title'), description: t('solutionDocs.sections.detail.interfaces.desc'), blocks });
  }
  // 05 数据实体
  {
    const blocks = [];
    if (!ents.length) {
      blocks.push(emptyState(t, 'solutionDocs.sections.detail.data.empty'));
      blocks.push(callout(t, 'note', 'solutionDocs.sections.detail.data.emptyTitle', 'solutionDocs.sections.detail.data.emptyText'));
    } else {
      blocks.push(heading(3, t('solutionDocs.sections.detail.data.summaryHeading')));
      blocks.push(table(t, ['solutionDocs.columns.id', 'solutionDocs.columns.entityName', 'solutionDocs.columns.entityType', 'solutionDocs.columns.module', 'solutionDocs.columns.owner', 'solutionDocs.columns.fields', 'solutionDocs.columns.relationships', 'solutionDocs.columns.relatedFunctions'], ents.map((e) => [monoCell(e.id || '—'), textCell(e.name, { sub: e.description ? e.description.slice(0, 90) + (e.description.length > 90 ? '…' : '') : undefined }), { badge: t(ENUM_LABEL_KEYS.entityType[e.type]), tone: 'teal' }, textCell(e.module || np), textCell(e.owner || np), String(e.fields.length), String(e.relationships.length), textCell(e.relatedFunctions.length ? e.relatedFunctions.map((id) => fnName.has(id) ? fnName.get(id) + '（' + id + '）' : id).join('、') : np)]), { dense: ents.length > 8 }));
      for (const e of ents) {
        const b = [];
        if (e.description) b.push(paragraph(e.description));
        b.push({ type: 'facts', items: [{ label: t('solutionDocs.columns.entityType'), value: t(ENUM_LABEL_KEYS.entityType[e.type]) }, { label: t('solutionDocs.columns.module'), value: e.module || np }, { label: t('solutionDocs.columns.owner'), value: e.owner || np }, { label: t('solutionDocs.columns.id'), value: e.id || '—', mono: true }] });
        b.push(heading(4, t('solutionDocs.sections.detail.data.keyFields')));
        b.push(e.keyFields.length ? { type: 'list', items: e.keyFields } : emptyState(t, 'solutionDocs.sections.detail.data.noKeyFields'));
        b.push(heading(4, t('solutionDocs.sections.detail.data.fields')));
        b.push(e.fields.length ? table(t, ['solutionDocs.columns.fieldName', 'solutionDocs.columns.fieldType', 'solutionDocs.columns.keyField', 'solutionDocs.columns.description'], e.fields.map((f) => [monoCell(f.name), textCell(f.type || np), boolBadge(t, f.key), textCell(f.description || np)]), { dense: e.fields.length > 8 }) : emptyState(t, 'solutionDocs.sections.detail.data.noFields'));
        b.push(heading(4, t('solutionDocs.sections.detail.data.relationships')));
        b.push(e.relationships.length ? table(t, ['solutionDocs.columns.relationshipTarget', 'solutionDocs.columns.cardinality', 'solutionDocs.columns.description'], e.relationships.map((r) => [textCell(r.to), textCell(r.cardinality || np), textCell(r.description || np)])) : emptyState(t, 'solutionDocs.sections.detail.data.noRelationships'));
        b.push(heading(4, t('solutionDocs.sections.detail.data.relatedFunctions')));
        b.push(e.relatedFunctions.length ? { type: 'list', items: e.relatedFunctions.map((id) => fnName.has(id) ? fnName.get(id) + '（' + id + '）' : id) } : emptyState(t, 'solutionDocs.sections.detail.data.noRelated'));
        blocks.push({ type: 'details', id: 'entity-' + e.key.replace(/[^A-Za-z0-9_-]/g, '_'), summary: e.name + '（' + t(ENUM_LABEL_KEYS.entityType[e.type]) + '）', badge: e.id || undefined, blocks: b });
      }
    }
    sections.push({ id: 'detail-data', title: t('solutionDocs.sections.detail.data.title'), description: t('solutionDocs.sections.detail.data.desc'), blocks });
  }
  // 06 约束、假设与待确认
  {
    const blocks = [];
    const caRows = [];
    for (const x of project.constraints) caRows.push([textCell(t('solutionDocs.drivers.constraint')), textCell(x)]);
    for (const x of project.assumptions) caRows.push([textCell(t('solutionDocs.drivers.assumption')), textCell(x)]);
    blocks.push(heading(3, t('solutionDocs.sections.detail.constraints.constraintsHeading')));
    blocks.push(table(t, ['solutionDocs.columns.constraintType', 'solutionDocs.columns.description'], caRows, { emptyKey: 'solutionDocs.sections.detail.constraints.emptyConstraints' }));
    blocks.push(heading(3, t('solutionDocs.sections.detail.constraints.designGapsHeading')));
    const designGaps = [];
    const noLogic = fns.filter((f) => !f.logic.length); if (noLogic.length) designGaps.push(t('solutionDocs.sections.detail.constraints.gapNoLogic', { count: noLogic.length, ids: noLogic.slice(0, 12).map((f) => f.id).join('、') }));
    const noFields = ifaces.filter((x) => !x.fields.length); if (noFields.length) designGaps.push(t('solutionDocs.sections.detail.constraints.gapInterfaceFields', { count: noFields.length, ids: noFields.slice(0, 12).map((x) => x.id).join('、') }));
    const noRule = fns.filter((f) => !f.businessRules.length); if (noRule.length) designGaps.push(t('solutionDocs.sections.detail.constraints.gapNoRules', { count: noRule.length, ids: noRule.slice(0, 12).map((f) => f.id).join('、') }));
    const noAcc = fns.filter((f) => !f.acceptanceCriteria.length); if (noAcc.length) designGaps.push(t('solutionDocs.sections.detail.constraints.gapNoAcceptance', { count: noAcc.length, ids: noAcc.slice(0, 12).map((f) => f.id).join('、') }));
    blocks.push(designGaps.length ? { type: 'list', items: designGaps } : callout(t, 'success', 'solutionDocs.sections.detail.constraints.noGapsTitle', 'solutionDocs.sections.detail.constraints.noGapsText'));
    blocks.push(heading(3, t('solutionDocs.sections.detail.constraints.issuesHeading')));
    blocks.push(model.openIssues.length ? issueTable(t, model.openIssues) : emptyState(t, 'solutionDocs.sections.detail.constraints.emptyIssues'));
    sections.push({ id: 'detail-constraints', title: t('solutionDocs.sections.detail.constraints.title'), description: t('solutionDocs.sections.detail.constraints.desc'), blocks });
  }
  // 07 追溯
  {
    const blocks = [];
    blocks.push(heading(3, t('solutionDocs.sections.detail.trace.tableHeading')));
    const rows = fns.filter((f) => Object.values(f.relates).some((a) => a.length > 0)).map((f) => [monoCell(f.id), textCell(f.name), textCell(f.relates.developmentObjects.length ? f.relates.developmentObjects.join('、') : np), textCell(f.relates.configActivities.length ? f.relates.configActivities.join('、') : np), textCell(f.relates.interfaces.length ? f.relates.interfaces.join('、') : np), textCell(f.relates.dataEntities.length ? f.relates.dataEntities.join('、') : np)]);
    blocks.push(table(t, ['solutionDocs.columns.functionId', 'solutionDocs.columns.functionName', 'solutionDocs.columns.detailDevObjects', 'solutionDocs.columns.detailConfigActivities', 'solutionDocs.columns.detailInterfaces', 'solutionDocs.columns.detailEntities'], rows, { emptyKey: 'solutionDocs.sections.detail.trace.empty', dense: rows.length > 10 }));
    const cfg = model.configuration;
    if (cfg && cfg.activities.length) {
      blocks.push(heading(3, t('solutionDocs.sections.detail.trace.configHeading')));
      blocks.push(table(t, ['solutionDocs.columns.activityId', 'solutionDocs.columns.activityName', 'solutionDocs.columns.status', 'solutionDocs.columns.relatedFunctions'], cfg.activities.map((a) => [monoCell(a.id), textCell(a.name), { badge: t(ENUM_LABEL_KEYS.configStatus[a.status]), tone: enumTone('configStatus', a.status) }, textCell(fns.filter((f) => f.relates.configActivities.includes(a.id)).map((f) => f.id + ' · ' + f.name).join('；') || np)]), { dense: cfg.activities.length > 10 }));
    }
    blocks.push(heading(3, t('solutionDocs.sections.detail.trace.docsHeading')));
    blocks.push(linkCards(t, d.crossLinks));
    blocks.push(qualityNote(t, ctx, 'detail'));
    sections.push({ id: 'detail-trace', title: t('solutionDocs.sections.detail.trace.title'), description: t('solutionDocs.sections.detail.trace.desc'), blocks });
  }
  d.sections = sections;
  d.crossLinks = crossLinksFor(ctx, 'detail', [['functional', RELATION_KEYS.detailToFunctional], ['development', RELATION_KEYS.detailToDevelopment], ['configuration', RELATION_KEYS.detailToConfiguration], ['architecture', RELATION_KEYS.detailToArchitecture]]);
  return d;
}

/* ------------------------------ 4. 开发文档 ------------------------------ */

export function buildDevelopment(ctx) {
  const t = ctx.t; const model = ctx.model; const q = ctx.quality; const c = q.counts; const np = npOf(t);
  const dev = model.development; const fns = model.functions; const diagrams = ctx.diagrams; const tr = q.trace;
  const objs = dev ? dev.objects : [];
  const d = volumeHeader(ctx, 'development');
  const fnName = new Map(fns.map((f) => [f.id, f.name]));
  d.kpis = [
    kpi(t, 'solutionDocs.kpis.volumeScore', d.completeness.score, { note: d.completeness.gradeLabel, tone: d.completeness.grade === 'complete' ? 'green' : d.completeness.grade === 'partial' ? 'amber' : 'red' }),
    kpi(t, 'solutionDocs.kpis.devObjects', c.devObjects),
    kpi(t, 'solutionDocs.kpis.objectsWithOwner', tr.development.withOwner + ' / ' + tr.development.objects),
    kpi(t, 'solutionDocs.kpis.objectsWithPackage', tr.development.withPackage + ' / ' + tr.development.objects),
    kpi(t, 'solutionDocs.kpis.dependencyEdges', tr.development.dependencyEdges, { noteKey: 'solutionDocs.kpis.dependencyEdgesNote', vars: { withDeps: tr.development.withDependencies } }),
    kpi(t, 'solutionDocs.kpis.buildSteps', tr.development.buildSteps),
  ];
  const sections = [];
  // 01 概览
  {
    const blocks = [];
    blocks.push(paragraph(dev?.overview || t('solutionDocs.sections.development.overview.intro', { objects: objs.length, modules: Object.keys(c.devObjectsByModule || {}).length, functions: fns.length })));
    blocks.push(callout(t, 'info', 'solutionDocs.sections.development.overview.noteTitle', 'solutionDocs.sections.development.overview.noteText'));
    blocks.push(heading(3, t('solutionDocs.sections.development.overview.typeHeading')));
    const typeKeys = Object.keys(c.devObjectsByType || {});
    blocks.push(table(t, ['solutionDocs.columns.objectType', 'solutionDocs.columns.count', 'solutionDocs.columns.share'], typeKeys.map((k) => [textCell(k), String(c.devObjectsByType[k]), pctText(c.devObjectsByType[k] / Math.max(1, objs.length))]), { emptyKey: 'solutionDocs.sections.development.overview.emptyTypes' }));
    blocks.push(heading(3, t('solutionDocs.sections.development.overview.moduleHeading')));
    const modKeys = Object.keys(c.devObjectsByModule || {});
    blocks.push(table(t, ['solutionDocs.columns.module', 'solutionDocs.columns.count', 'solutionDocs.columns.share'], modKeys.map((k) => [textCell(k === 'unspecified' ? t('solutionDocs.common.unassignedModule') : k), String(c.devObjectsByModule[k]), pctText(c.devObjectsByModule[k] / Math.max(1, objs.length))]), { emptyKey: 'solutionDocs.sections.development.overview.emptyModules' }));
    sections.push({ id: 'dev-overview', title: t('solutionDocs.sections.development.overview.title'), description: t('solutionDocs.sections.development.overview.desc'), blocks });
  }
  // 02 对象清单
  {
    const blocks = [];
    if (!objs.length) {
      blocks.push(emptyState(t, 'solutionDocs.sections.development.objects.empty'));
      blocks.push(callout(t, 'warning', 'solutionDocs.sections.development.objects.emptyTitle', 'solutionDocs.sections.development.objects.emptyText'));
    } else {
      blocks.push(table(t, ['solutionDocs.columns.objectName', 'solutionDocs.columns.objectType', 'solutionDocs.columns.moduleLayer', 'solutionDocs.columns.packageTransport', 'solutionDocs.columns.status', 'solutionDocs.columns.owner', 'solutionDocs.columns.functions', 'solutionDocs.columns.dependenciesCount'], objs.map((o) => [
        monoCell(o.name, { nowrap: false, sub: o.description ? o.description.slice(0, 70) + (o.description.length > 70 ? '…' : '') : undefined }),
        textCell(o.type),
        textCell([o.module, o.layer].filter(Boolean).join(' / ') || np),
        textCell(o.package || np, { sub: o.transport ? t('solutionDocs.columns.transport') + ' ' + o.transport : undefined }),
        o.status ? { badge: o.status, tone: 'blue' } : textCell(np),
        textCell(o.owner || np),
        textCell(o.functions.length ? o.functions.map((id) => fnName.has(id) ? id + ' · ' + fnName.get(id) : id).join('；') : np),
        String(o.dependencies.length),
      ]), { dense: objs.length > 12, minWidth: 1010, colWidths: ['190px', '70px', '100px', '140px', '110px', '98px', '184px', '58px'] }));
      for (const o of objs) {
        if (!o.description && !o.notes && !o.responsibility && !o.sourceRef) continue;
        const b = [];
        if (o.description) b.push(paragraph(o.description));
        b.push({ type: 'facts', items: [{ label: t('solutionDocs.columns.responsibility'), value: o.responsibility || np }, { label: t('solutionDocs.columns.sourceRef'), value: o.sourceRef || np, mono: true }, { label: t('solutionDocs.columns.notes'), value: o.notes || np }, { label: t('solutionDocs.columns.dependencies'), value: o.dependencies.length ? o.dependencies.join('、') : np }] });
        blocks.push({ type: 'details', id: 'dev-' + o.name.replace(/[^A-Za-z0-9_.-]/g, '_'), summary: o.name + ' · ' + o.type, badge: o.status || undefined, blocks: b });
      }
    }
    sections.push({ id: 'dev-objects', title: t('solutionDocs.sections.development.objects.title'), description: t('solutionDocs.sections.development.objects.desc'), blocks });
  }
  // 03 依赖关系
  {
    const blocks = [];
    const dg = diagrams.developmentDependencies;
    blocks.push(figureBlock(t, dg, { legend: [{ color: '#8d9791', label: t('solutionDocs.sections.development.dependencies.arrowNote') }], caption: dg.truncated ? t('solutionDocs.sections.development.dependencies.captionTruncated', { shownNodes: dg.shown.nodes, totalNodes: dg.total.nodes, shownEdges: dg.shown.edges, totalEdges: dg.total.edges }) : t('solutionDocs.sections.development.dependencies.captionAll', { nodes: dg.total.nodes, edges: dg.total.edges }) }));
    const edges = model.referenceGraph.edges.filter((e) => e.sourceType === 'developmentObject' && e.field === 'dependencies');
    blocks.push(heading(3, t('solutionDocs.sections.development.dependencies.tableHeading')));
    blocks.push(table(t, ['solutionDocs.columns.objectName', 'solutionDocs.columns.dependsOn', 'solutionDocs.columns.dependencyRelation'], edges.map((e) => [monoCell(e.sourceId), monoCell(e.targetId), e.resolved ? { badge: t('solutionDocs.sections.development.dependencies.resolved'), tone: 'green' } : { badge: t('solutionDocs.sections.development.dependencies.unresolved'), tone: 'red' }]), { emptyKey: 'solutionDocs.sections.development.dependencies.empty', dense: edges.length > 10 }));
    if (model.dependencyCycles && model.dependencyCycles.length) blocks.push(callout(t, 'risk', 'solutionDocs.sections.development.dependencies.cycleTitle', null, {}, model.dependencyCycles.map((cy) => cy.join(' → '))));
    blocks.push(callout(t, 'note', 'solutionDocs.sections.development.dependencies.noteTitle', 'solutionDocs.sections.development.dependencies.noteText'));
    sections.push({ id: 'dev-dependencies', title: t('solutionDocs.sections.development.dependencies.title'), description: t('solutionDocs.sections.development.dependencies.desc'), blocks });
  }
  // 04 构建与交付顺序
  {
    const blocks = [];
    const seq = dev ? dev.buildSequence : [];
    if (!seq.length) {
      blocks.push(emptyState(t, 'solutionDocs.sections.development.build.empty'));
      blocks.push(callout(t, 'warning', 'solutionDocs.sections.development.build.emptyTitle', 'solutionDocs.sections.development.build.emptyText'));
    } else {
      blocks.push({ type: 'timeline', items: seq.map((b, i) => ({ marker: b.order || String(i + 1), step: b.order ? t('solutionDocs.sections.development.build.orderLabel') + ' ' + b.order : undefined, title: b.object, text: b.description || undefined, meta: b.checkpoint ? [{ label: t('solutionDocs.sections.development.build.checkpoint'), value: b.checkpoint }] : undefined })) });
    }
    sections.push({ id: 'dev-build', title: t('solutionDocs.sections.development.build.title'), description: t('solutionDocs.sections.development.build.desc'), blocks });
  }
  // 05 仓库结构、规范与检查清单
  {
    const blocks = [];
    blocks.push(heading(3, t('solutionDocs.sections.development.standards.layoutHeading')));
    const layout = dev ? dev.repositoryLayout : [];
    blocks.push(layout.length ? table(t, ['solutionDocs.columns.path', 'solutionDocs.columns.description'], layout.map((r) => [monoCell(r.path), textCell(r.description || np)])) : emptyState(t, 'solutionDocs.sections.development.standards.emptyLayout'));
    blocks.push(heading(3, t('solutionDocs.sections.development.standards.standardsHeading')));
    const standards = dev ? dev.standards : [];
    blocks.push(standards.length ? { type: 'cards', columns: 2, items: standards.map((s) => ({ title: s.title, badge: s.id || undefined, text: s.detail })) } : emptyState(t, 'solutionDocs.sections.development.standards.emptyStandards'));
    blocks.push(heading(3, t('solutionDocs.sections.development.standards.checklistHeading')));
    const checks = dev ? dev.checklists : [];
    blocks.push(checks.length ? { type: 'list', style: 'check', items: checks } : emptyState(t, 'solutionDocs.sections.development.standards.emptyChecklists'));
    sections.push({ id: 'dev-standards', title: t('solutionDocs.sections.development.standards.title'), description: t('solutionDocs.sections.development.standards.desc'), blocks });
  }
  // 06 对象到功能/模块职责映射
  {
    const blocks = [];
    if (!objs.length) blocks.push(emptyState(t, 'solutionDocs.sections.development.responsibility.empty'));
    else {
      const groups = new Map();
      for (const o of objs) { const m = o.module || t('solutionDocs.common.unassignedModule'); if (!groups.has(m)) groups.set(m, []); groups.get(m).push(o); }
      blocks.push(table(t, ['solutionDocs.columns.module', 'solutionDocs.columns.objectCount', 'solutionDocs.columns.objectList', 'solutionDocs.columns.relatedFunctions', 'solutionDocs.columns.owners'], [...groups.entries()].map(([m, list]) => {
        const relFns = new Set(); for (const o of list) for (const id of o.functions) relFns.add(id);
        return [textCell(m), String(list.length), textCell(list.map((o) => o.name + '（' + o.type + '）').join('、')), textCell(relFns.size ? [...relFns].map((id) => fnName.has(id) ? fnName.get(id) + '（' + id + '）' : id).join('、') : np), textCell([...new Set(list.map((o) => o.owner).filter(Boolean))].join('、') || np)];
      }), { dense: objs.length > 12 }));
      const linked = new Set(); for (const o of objs) for (const id of o.functions) if (fnName.has(id)) linked.add(id);
      for (const f of fns) if (f.relates.developmentObjects.some((n) => objs.some((o) => o.name === n))) linked.add(f.id);
      const unmapped = fns.filter((f) => !linked.has(f.id));
      blocks.push(heading(3, t('solutionDocs.sections.development.responsibility.unmappedHeading')));
      blocks.push(unmapped.length ? { type: 'list', items: unmapped.map((f) => ({ title: f.id + ' · ' + f.name, text: f.module || np, badge: t('solutionDocs.sections.development.responsibility.unmappedBadge'), tone: 'amber' })) } : callout(t, 'success', 'solutionDocs.sections.development.responsibility.emptyUnmappedTitle', 'solutionDocs.sections.development.responsibility.emptyUnmappedText'));
      blocks.push(callout(t, 'note', 'solutionDocs.sections.development.responsibility.noteTitle', 'solutionDocs.sections.development.responsibility.noteText'));
    }
    sections.push({ id: 'dev-responsibility', title: t('solutionDocs.sections.development.responsibility.title'), description: t('solutionDocs.sections.development.responsibility.desc'), blocks });
  }
  // 07 测试、验收与代码审查注意
  {
    const blocks = [];
    blocks.push(callout(t, 'note', 'solutionDocs.sections.development.quality.noteTitle', 'solutionDocs.sections.development.quality.noteText'));
    const accRows = [];
    for (const f of fns) for (const ac of f.acceptanceCriteria) accRows.push([textCell(f.name, { sub: f.id }), textCell(ac)]);
    blocks.push(heading(3, t('solutionDocs.sections.development.quality.acceptanceHeading')));
    blocks.push(table(t, ['solutionDocs.columns.function', 'solutionDocs.columns.acceptanceCriterion'], accRows, { emptyKey: 'solutionDocs.sections.development.quality.emptyAcceptance', dense: accRows.length > 10 }));
    const exRows = [];
    for (const f of fns) for (const x of f.exceptions) exRows.push([textCell(f.name, { sub: f.id }), monoCell(x.code || '—'), textCell(x.message), textCell(x.handling || np)]);
    blocks.push(heading(3, t('solutionDocs.sections.development.quality.exceptionsHeading')));
    blocks.push(table(t, ['solutionDocs.columns.function', 'solutionDocs.columns.exceptionCode', 'solutionDocs.columns.message', 'solutionDocs.columns.handling'], exRows, { emptyKey: 'solutionDocs.sections.development.quality.emptyExceptions', dense: exRows.length > 10 }));
    blocks.push(heading(3, t('solutionDocs.sections.development.quality.checklistHeading')));
    const checks = dev ? dev.checklists : [];
    blocks.push(checks.length ? { type: 'list', style: 'check', items: checks } : emptyState(t, 'solutionDocs.sections.development.quality.emptyChecklist'));
    const std = dev ? dev.standards : [];
    if (std.length) { blocks.push(heading(3, t('solutionDocs.sections.development.quality.reviewHeading'))); blocks.push({ type: 'list', items: std.map((s) => ({ title: s.title, text: s.detail })) }); }
    sections.push({ id: 'dev-quality', title: t('solutionDocs.sections.development.quality.title'), description: t('solutionDocs.sections.development.quality.desc'), blocks });
  }
  // 08 状态与缺口
  {
    const blocks = [];
    blocks.push(heading(3, t('solutionDocs.sections.development.gaps.missingHeading')));
    const miss = [
      [t('solutionDocs.sections.development.gaps.missingDesc'), objs.filter((o) => !o.description)],
      [t('solutionDocs.sections.development.gaps.missingOwner'), objs.filter((o) => !o.owner && !o.responsibility)],
      [t('solutionDocs.sections.development.gaps.missingMeta'), objs.filter((o) => !o.package && !o.transport && !o.sourceRef)],
      [t('solutionDocs.sections.development.gaps.missingSourceRef'), objs.filter((o) => !o.sourceRef)],
    ].filter((x) => x[1].length).map(([title, list]) => ({ title, badge: String(list.length), tone: 'amber', text: list.slice(0, 14).map((o) => o.name).join('、') + (list.length > 14 ? ' …' : '') }));
    blocks.push(miss.length ? { type: 'list', items: miss } : callout(t, 'success', 'solutionDocs.sections.development.gaps.noMissingTitle', 'solutionDocs.sections.development.gaps.noMissingText'));
    blocks.push(heading(3, t('solutionDocs.sections.development.gaps.brokenHeading')));
    const broken = model.referenceGraph.broken.filter((b) => b.sourceType === 'developmentObject' || b.sourceType === 'buildSequence');
    blocks.push(broken.length ? { type: 'list', items: broken.map((b) => ({ title: b.code, badge: b.sourceId, tone: 'red', text: b.message })) } : emptyState(t, 'solutionDocs.sections.development.gaps.emptyBroken'));
    blocks.push(heading(3, t('solutionDocs.sections.development.gaps.qualityHeading')));
    blocks.push(qualityNote(t, ctx, 'development'));
    blocks.push(heading(3, t('solutionDocs.sections.development.gaps.warningsHeading')));
    blocks.push(warningsListBlock(ctx));
    sections.push({ id: 'dev-gaps', title: t('solutionDocs.sections.development.gaps.title'), description: t('solutionDocs.sections.development.gaps.desc'), blocks });
  }
  d.sections = sections;
  d.crossLinks = crossLinksFor(ctx, 'development', [['detail', RELATION_KEYS.devToDetail], ['functional', RELATION_KEYS.devToFunctional], ['architecture', RELATION_KEYS.devToArchitecture], ['configuration', RELATION_KEYS.devToConfiguration]]);
  return d;
}

/* ------------------------------ 5. 配置文档 ------------------------------ */

function cfgTableColumns(tableDef) {
  const cols = [...tableDef.columns];
  for (const row of tableDef.rows) for (const k of Object.keys(row)) if (!cols.includes(k)) cols.push(k);
  return cols;
}
function cfgScalar(scalar, t) {
  if (scalar === null || scalar === undefined) return npOf(t);
  if (typeof scalar === 'boolean') return scalar ? t('solutionDocs.enums.bool.true') : t('solutionDocs.enums.bool.false');
  return String(scalar);
}

export function buildConfiguration(ctx) {
  const t = ctx.t; const model = ctx.model; const q = ctx.quality; const c = q.counts; const np = npOf(t);
  const cfg = model.configuration; const fns = model.functions; const tr = q.trace;
  const acts = cfg ? cfg.activities : [];
  const d = volumeHeader(ctx, 'configuration');
  const fnName = new Map(fns.map((f) => [f.id, f.name]));
  const unread = acts.filter((a) => a.status !== 'read');
  const linkedFnsOf = (act) => fns.filter((f) => f.relates.configActivities.includes(act.id));
  d.kpis = [
    kpi(t, 'solutionDocs.kpis.volumeScore', d.completeness.score, { note: d.completeness.gradeLabel, tone: d.completeness.grade === 'complete' ? 'green' : d.completeness.grade === 'partial' ? 'amber' : 'red' }),
    kpi(t, 'solutionDocs.kpis.configActivities', acts.length),
    kpi(t, 'solutionDocs.kpis.configRead', tr.configuration.read + ' / ' + tr.configuration.activities, { noteKey: 'solutionDocs.kpis.configReadNote', vars: { unavailable: tr.configuration.unavailable, notProvided: tr.configuration.notProvided }, tone: tr.configuration.read === tr.configuration.activities && acts.length ? 'green' : 'amber' }),
    kpi(t, 'solutionDocs.kpis.configItemsTables', c.configItems + ' / ' + c.configTables, { noteKey: 'solutionDocs.kpis.configRowsNote', vars: { rows: c.configRows } }),
    kpi(t, 'solutionDocs.kpis.configBaseline', cfg?.baseline ? t(ENUM_LABEL_KEYS.baselineStatus[cfg.baseline.status]) : np, { noteKey: 'solutionDocs.kpis.configBaselineNote', vars: { rows: c.baselineRows }, tone: cfg?.baseline?.status === 'provided' ? 'green' : 'amber' }),
    kpi(t, 'solutionDocs.kpis.configChanges', c.configChanges, { noteKey: 'solutionDocs.kpis.configVerificationNote', vars: { steps: c.configVerificationSteps } }),
  ];
  const sections = [];
  // 01 配置范围
  {
    const blocks = [];
    blocks.push(paragraph(cfg?.scope || t('solutionDocs.sections.configuration.scope.fallback')));
    blocks.push(heading(3, t('solutionDocs.sections.configuration.scope.statusHeading')));
    const statusRows = CONFIG_STATUS_ORDER.map((status) => {
      const count = acts.filter((a) => a.status === status).length;
      return [{ badge: t(ENUM_LABEL_KEYS.configStatus[status]), tone: enumTone('configStatus', status) }, String(count), textCell(t(CONFIG_STATUS_NOTE_KEYS[status]))];
    });
    blocks.push(table(t, ['solutionDocs.columns.activityStatus', 'solutionDocs.columns.count', 'solutionDocs.columns.caliber'], statusRows, { emptyKey: 'solutionDocs.sections.configuration.scope.empty' }));
    blocks.push(callout(t, 'warning', 'solutionDocs.sections.configuration.scope.noteTitle', 'solutionDocs.sections.configuration.scope.noteText'));
    sections.push({ id: 'cfg-scope', title: t('solutionDocs.sections.configuration.scope.title'), description: t('solutionDocs.sections.configuration.scope.desc'), blocks });
  }
  // 02 活动
  {
    const blocks = [];
    if (!acts.length) {
      blocks.push(emptyState(t, 'solutionDocs.sections.configuration.activities.empty'));
      blocks.push(callout(t, 'note', 'solutionDocs.sections.configuration.activities.emptyTitle', 'solutionDocs.sections.configuration.activities.emptyText'));
    } else {
      blocks.push(table(t, ['solutionDocs.columns.activityId', 'solutionDocs.columns.activityName', 'solutionDocs.columns.path', 'solutionDocs.columns.status', 'solutionDocs.columns.detailSummary'], acts.map((a) => [
        monoCell(a.id),
        textCell(a.name, { sub: a.status === 'read' ? (a.description || undefined) : (a.note || undefined) }),
        monoCell(a.path || '—', { nowrap: false }),
        { badge: t(ENUM_LABEL_KEYS.configStatus[a.status]), tone: enumTone('configStatus', a.status) },
        textCell(t('solutionDocs.sections.configuration.activities.detailSummary', { items: a.items.length, tables: a.tables.length, rows: a.tables.reduce((n, tb) => n + tb.rows.length, 0) })),
      ]), { dense: acts.length > 8, minWidth: 940, colWidths: ['100px', '220px', '300px', '160px', '160px'] }));
      for (const a of acts) {
        const b = [];
        if (a.status !== 'read') {
          b.push(callout(t, a.status === 'unavailable' ? 'risk' : 'warning', 'solutionDocs.sections.configuration.activities.notReadTitle', 'solutionDocs.sections.configuration.activities.notReadText', { status: t(ENUM_LABEL_KEYS.configStatus[a.status]), id: a.id }));
        } else {
          if (a.description) b.push(paragraph(a.description));
          b.push({ type: 'facts', items: [{ label: t('solutionDocs.columns.path'), value: a.path || np, mono: true }, { label: t('solutionDocs.columns.note'), value: a.note || np }] });
          b.push(heading(4, t('solutionDocs.sections.configuration.activities.itemsHeading')));
          b.push(a.items.length ? table(t, ['solutionDocs.columns.itemName', 'solutionDocs.columns.itemValue', 'solutionDocs.columns.description'], a.items.map((it) => [monoCell(it.name), monoCell(cfgScalar(it.value, t), { nowrap: false, sub: typeof it.value === 'string' && it.value.length > 60 ? undefined : undefined }), textCell(it.description || np)]), { dense: a.items.length > 8 }) : emptyState(t, 'solutionDocs.sections.configuration.activities.noItems'));
          b.push(heading(4, t('solutionDocs.sections.configuration.activities.tablesHeading')));
          if (a.tables.length) {
            for (const tb of a.tables) {
              const cols = cfgTableColumns(tb);
              let cap = tb.description || '';
              b.push(heading(4, t('solutionDocs.sections.configuration.activities.tableCaption', { table: tb.table, rows: tb.rows.length })));
              if (cap) b.push(paragraph(cap));
              if (!tb.rows.length) { b.push(emptyState(t, 'solutionDocs.sections.configuration.activities.emptyRows')); continue; }
              b.push({ type: 'table', dense: true, columns: cols.map((k) => ({ label: k, mono: false })), rows: tb.rows.map((row) => cols.map((k) => (k in row ? monoCell(cfgScalar(row[k], t), { nowrap: false }) : '—'))), emptyText: t('solutionDocs.sections.configuration.activities.emptyRows') });
            }
          } else b.push(emptyState(t, 'solutionDocs.sections.configuration.activities.noTables'));
          if (!a.items.length && !a.tables.length) b.push(callout(t, 'warning', 'solutionDocs.sections.configuration.activities.noDetailTitle', 'solutionDocs.sections.configuration.activities.noDetailText'));
        }
        blocks.push({ type: 'details', id: 'cfg-' + a.id, summary: a.id + ' · ' + a.name, badge: t(ENUM_LABEL_KEYS.configStatus[a.status]), tone: enumTone('configStatus', a.status), blocks: b });
      }
    }
    sections.push({ id: 'cfg-activities', title: t('solutionDocs.sections.configuration.activities.title'), description: t('solutionDocs.sections.configuration.activities.desc'), blocks });
  }
  // 03 基线对比
  {
    const blocks = [];
    const base = cfg?.baseline;
    if (!base) {
      blocks.push(emptyState(t, 'solutionDocs.sections.configuration.baseline.empty'));
      blocks.push(callout(t, 'warning', 'solutionDocs.sections.configuration.baseline.emptyTitle', 'solutionDocs.sections.configuration.baseline.emptyText'));
    } else {
      blocks.push({ type: 'facts', items: [{ label: t('solutionDocs.columns.baselineStatus'), value: t(ENUM_LABEL_KEYS.baselineStatus[base.status]) }, { label: t('solutionDocs.columns.source'), value: base.source || np }, { label: t('solutionDocs.columns.description'), value: base.description || np }, { label: t('solutionDocs.columns.rowsCount'), value: String(base.rows.length) }] });
      if (base.status !== 'provided') blocks.push(callout(t, base.status === 'unavailable' ? 'risk' : 'warning', 'solutionDocs.sections.configuration.baseline.notProvidedTitle', 'solutionDocs.sections.configuration.baseline.notProvidedText', { status: t(ENUM_LABEL_KEYS.baselineStatus[base.status]) }));
      else if (!base.rows.length) blocks.push(callout(t, 'note', 'solutionDocs.sections.configuration.baseline.noRowsTitle', 'solutionDocs.sections.configuration.baseline.noRowsText'));
      else {
        const changed = base.rows.filter((r) => (r.standardValue ?? null) !== (r.customerValue ?? null) && !(r.standardValue === null && r.customerValue === null) && r.standardValue !== r.customerValue).length;
        blocks.push(callout(t, 'info', 'solutionDocs.sections.configuration.baseline.diffTitle', 'solutionDocs.sections.configuration.baseline.diffNote', { changed, total: base.rows.length }));
        blocks.push(table(t, ['solutionDocs.columns.baselineObject', 'solutionDocs.columns.standardValue', 'solutionDocs.columns.customerValue', 'solutionDocs.columns.note'], base.rows.map((r) => [textCell(r.object || np), monoCell(r.standardValue === null || r.standardValue === undefined ? '—' : r.standardValue, { nowrap: false }), monoCell(r.customerValue === null || r.customerValue === undefined ? '—' : r.customerValue, { nowrap: false }), textCell(r.note || np)]), { dense: base.rows.length > 10 }));
      }
    }
    sections.push({ id: 'cfg-baseline', title: t('solutionDocs.sections.configuration.baseline.title'), description: t('solutionDocs.sections.configuration.baseline.desc'), blocks });
  }
  // 04 变更记录
  {
    const blocks = [];
    const changes = cfg ? cfg.changes : [];
    blocks.push(changes.length ? table(t, ['solutionDocs.columns.transport', 'solutionDocs.columns.owner', 'solutionDocs.columns.date', 'solutionDocs.columns.object', 'solutionDocs.columns.oldValue', 'solutionDocs.columns.newValue', 'solutionDocs.columns.note'], changes.map((x) => [monoCell(x.transport || '—'), textCell(x.owner || np), monoCell(x.date || '—'), textCell(x.object || np), textCell(x.oldValue || '—'), textCell(x.newValue || '—'), textCell(x.note || np)]), { dense: changes.length > 10 }) : emptyState(t, 'solutionDocs.sections.configuration.changes.empty'));
    sections.push({ id: 'cfg-changes', title: t('solutionDocs.sections.configuration.changes.title'), description: t('solutionDocs.sections.configuration.changes.desc'), blocks });
  }
  // 05 验证步骤
  {
    const blocks = [];
    const steps = cfg ? cfg.verificationSteps : [];
    blocks.push(steps.length ? { type: 'list', style: 'numbered', items: steps } : emptyState(t, 'solutionDocs.sections.configuration.verification.empty'));
    sections.push({ id: 'cfg-verification', title: t('solutionDocs.sections.configuration.verification.title'), description: t('solutionDocs.sections.configuration.verification.desc'), blocks });
  }
  // 06 缺口
  {
    const blocks = [];
    blocks.push(heading(3, t('solutionDocs.sections.configuration.gaps.unreadHeading')));
    blocks.push(unread.length ? { type: 'list', items: unread.map((a) => ({ title: a.id + ' · ' + a.name, badge: t(ENUM_LABEL_KEYS.configStatus[a.status]), tone: enumTone('configStatus', a.status), text: a.note || t('solutionDocs.sections.configuration.gaps.unreadNote') })) } : callout(t, 'success', 'solutionDocs.sections.configuration.gaps.noUnreadTitle', 'solutionDocs.sections.configuration.gaps.noUnreadText'));
    const noDetail = acts.filter((a) => a.status === 'read' && !a.items.length && !a.tables.length);
    blocks.push(heading(3, t('solutionDocs.sections.configuration.gaps.noDetailHeading')));
    blocks.push(noDetail.length ? { type: 'list', items: noDetail.map((a) => ({ title: a.id + ' · ' + a.name, badge: t('solutionDocs.sections.configuration.gaps.noDetailBadge'), tone: 'amber', text: t('solutionDocs.sections.configuration.gaps.noDetailText') })) } : callout(t, 'success', 'solutionDocs.sections.configuration.gaps.hasDetailTitle', 'solutionDocs.sections.configuration.gaps.hasDetailText'));
    const broken = model.referenceGraph.broken.filter((b) => b.sourceType === 'function' && b.field === 'relates.configActivities' || b.sourceType === 'function' && b.field === 'relates.configActivities' || b.targetType === 'configActivity');
    blocks.push(heading(3, t('solutionDocs.sections.configuration.gaps.brokenHeading')));
    blocks.push(broken.length ? { type: 'list', items: broken.map((b) => ({ title: b.code, badge: b.sourceId, tone: 'red', text: b.message })) } : emptyState(t, 'solutionDocs.sections.configuration.gaps.emptyBroken'));
    blocks.push(heading(3, t('solutionDocs.sections.configuration.gaps.issuesHeading')));
    blocks.push(model.openIssues.length ? issueTable(t, model.openIssues) : emptyState(t, 'solutionDocs.sections.configuration.gaps.emptyIssues'));
    blocks.push(qualityNote(t, ctx, 'configuration'));
    blocks.push(warningsListBlock(ctx));
    sections.push({ id: 'cfg-gaps', title: t('solutionDocs.sections.configuration.gaps.title'), description: t('solutionDocs.sections.configuration.gaps.desc'), blocks });
  }
  // 07 活动→功能矩阵
  {
    const blocks = [];
    if (!acts.length) blocks.push(emptyState(t, 'solutionDocs.sections.configuration.trace.empty'));
    else {
      const linkedFnIds = [];
      for (const f of fns) if (f.relates.configActivities.some((id) => acts.some((a) => a.id === id)) && !linkedFnIds.includes(f.id)) linkedFnIds.push(f.id);
      const shownFns = linkedFnIds.slice(0, 30);
      const columns = shownFns.map((id) => ({ label: id }));
      columns.push({ label: t('solutionDocs.columns.configStatus') });
      const rows = acts.map((a) => {
        const linked = linkedFnsOf(a).map((f) => f.id);
        const cells = shownFns.map((id) => (linked.includes(id) ? { status: 'covered', title: t('solutionDocs.sections.configuration.trace.linked', { fn: fnName.get(id) + '（' + id + '）' }) } : { status: 'none', title: t('solutionDocs.sections.configuration.trace.notLinked') }));
        cells.push({ status: a.status === 'read' ? 'covered' : a.status === 'unavailable' ? 'gap' : 'partial', text: t(ENUM_LABEL_KEYS.configStatus[a.status]), title: t(ENUM_LABEL_KEYS.configStatus[a.status]) });
        return { label: a.id + ' · ' + a.name, cells };
      });
      if (linkedFnIds.length > shownFns.length) blocks.push(callout(t, 'note', 'solutionDocs.sections.configuration.trace.cappedTitle', 'solutionDocs.sections.configuration.trace.cappedText', { shown: shownFns.length, total: linkedFnIds.length }));
      blocks.push({ type: 'matrix', rowHeader: t('solutionDocs.columns.configActivity'), columns, rows, caption: t('solutionDocs.sections.configuration.trace.matrixCaption', { activities: acts.length, functions: shownFns.length }) });
      if (!linkedFnIds.length) blocks.push(callout(t, 'note', 'solutionDocs.sections.configuration.trace.noLinksTitle', 'solutionDocs.sections.configuration.trace.noLinksText'));
      blocks.push(heading(3, t('solutionDocs.sections.configuration.trace.tableHeading')));
      blocks.push(table(t, ['solutionDocs.columns.activityId', 'solutionDocs.columns.activityName', 'solutionDocs.columns.status', 'solutionDocs.columns.relatedFunctions'], acts.map((a) => { const lf = linkedFnsOf(a); return [monoCell(a.id), textCell(a.name), { badge: t(ENUM_LABEL_KEYS.configStatus[a.status]), tone: enumTone('configStatus', a.status) }, textCell(lf.length ? lf.map((f) => f.id + ' · ' + f.name).join('；') : np)]; }), { dense: acts.length > 10 }));
    }
    sections.push({ id: 'cfg-trace', title: t('solutionDocs.sections.configuration.trace.title'), description: t('solutionDocs.sections.configuration.trace.desc'), blocks });
  }
  d.sections = sections;
  d.crossLinks = crossLinksFor(ctx, 'configuration', [['functional', RELATION_KEYS.configToFunctional], ['detail', RELATION_KEYS.configToDetail], ['development', RELATION_KEYS.configToDevelopment], ['user', RELATION_KEYS.configToUser]]);
  return d;
}

const CONFIG_STATUS_ORDER = Object.freeze(['read', 'unavailable', 'notProvided']);
const CONFIG_STATUS_NOTE_KEYS = Object.freeze({
  read: 'solutionDocs.sections.configuration.scope.statusRead', unavailable: 'solutionDocs.sections.configuration.scope.statusUnavailable', notProvided: 'solutionDocs.sections.configuration.scope.statusNotProvided',
});

/* ------------------------------ 6. 用户使用文档 ------------------------------ */

export function buildUser(ctx) {
  const t = ctx.t; const model = ctx.model; const q = ctx.quality; const c = q.counts; const np = npOf(t);
  const users = model.users; const fns = model.functions; const tr = q.trace;
  const roles = users ? users.roles : [];
  const d = volumeHeader(ctx, 'user');
  const fnName = new Map(fns.map((f) => [f.id, f.name]));
  const roleNamesOf = (f) => { const out = []; for (const r of roles) if (r.functions.includes(f.id) || f.relates.roles.includes(r.key) || f.relates.roles.includes(r.id) || f.relates.roles.includes(r.name)) out.push(r.name); return out; };
  d.kpis = [
    kpi(t, 'solutionDocs.kpis.volumeScore', d.completeness.score, { note: d.completeness.gradeLabel, tone: d.completeness.grade === 'complete' ? 'green' : d.completeness.grade === 'partial' ? 'amber' : 'red' }),
    kpi(t, 'solutionDocs.kpis.roles', c.roles),
    kpi(t, 'solutionDocs.kpis.quickStart', c.quickStart),
    kpi(t, 'solutionDocs.kpis.faqGlossary', c.faq + ' / ' + c.glossary),
    kpi(t, 'solutionDocs.kpis.functionsWithSteps', tr.functions.withLogic + ' / ' + tr.functions.total),
    kpi(t, 'solutionDocs.kpis.supportChannels', c.support),
  ];
  const sections = [];
  // 01 适用对象与角色
  {
    const blocks = [];
    blocks.push(paragraph(model.project.audiences.length ? t('solutionDocs.sections.user.audience.intro', { audiences: model.project.audiences.join('、') }) : t('solutionDocs.sections.user.audience.introFallback')));
    blocks.push(callout(t, 'info', 'solutionDocs.sections.user.audience.noteTitle', 'solutionDocs.sections.user.audience.noteText'));
    if (!roles.length) {
      blocks.push(emptyState(t, 'solutionDocs.sections.user.audience.emptyRoles'));
      blocks.push(callout(t, 'warning', 'solutionDocs.sections.user.audience.emptyRolesTitle', 'solutionDocs.sections.user.audience.emptyRolesText'));
    } else {
      blocks.push({ type: 'cards', columns: 3, items: roles.map((r) => {
        const bullets = [...r.responsibilities, ...r.trainingNotes.map((x) => t('solutionDocs.sections.user.audience.trainingPrefix') + x)];
        return { title: r.name, badge: r.id || t('solutionDocs.columns.role'), tone: 'blue', text: r.description || undefined, bullets: bullets.length ? bullets : undefined, meta: [{ label: t('solutionDocs.columns.roleFunctions'), value: r.functions.length ? r.functions.map((id) => fnName.has(id) ? fnName.get(id) + '（' + id + '）' : id).join('、') : np }] };
      }) });
      blocks.push(heading(3, t('solutionDocs.sections.user.audience.tableHeading')));
      blocks.push(table(t, ['solutionDocs.columns.roleName', 'solutionDocs.columns.description', 'solutionDocs.columns.roleFunctions', 'solutionDocs.columns.trainingNotes'], roles.map((r) => [textCell(r.name, { sub: r.id || undefined }), textCell(r.description || np), textCell(r.functions.length ? r.functions.map((id) => fnName.has(id) ? fnName.get(id) + '（' + id + '）' : id).join('、') : np), textCell(r.trainingNotes.length ? r.trainingNotes.join('；') : np)])));
    }
    sections.push({ id: 'user-audience', title: t('solutionDocs.sections.user.audience.title'), description: t('solutionDocs.sections.user.audience.desc'), blocks });
  }
  // 02 快速开始
  {
    const blocks = [];
    const qs = users ? users.quickStart : [];
    if (!qs.length) {
      blocks.push(emptyState(t, 'solutionDocs.sections.user.quickstart.empty'));
      blocks.push(callout(t, 'note', 'solutionDocs.sections.user.quickstart.emptyTitle', 'solutionDocs.sections.user.quickstart.emptyText'));
    } else {
      blocks.push({ type: 'timeline', items: qs.map((s, i) => ({ marker: s.step, title: s.title, text: s.detail || undefined, meta: s.expected ? [{ label: t('solutionDocs.columns.expected'), value: s.expected }] : undefined })) });
    }
    sections.push({ id: 'user-quickstart', title: t('solutionDocs.sections.user.quickstart.title'), description: t('solutionDocs.sections.user.quickstart.desc'), blocks });
  }
  // 03 角色 / 功能导航矩阵
  {
    const blocks = [];
    if (!roles.length || !fns.length) {
      blocks.push(emptyState(t, 'solutionDocs.sections.user.navigation.empty'));
    } else {
      const roleFnIds = [];
      for (const r of roles) for (const id of r.functions) if (fnName.has(id) && !roleFnIds.includes(id)) roleFnIds.push(id);
      let mappedAny = false;
      for (const r of roles) if (r.functions.some((id) => fnName.has(id))) mappedAny = true;
      if (!mappedAny) blocks.push(callout(t, 'note', 'solutionDocs.sections.user.navigation.noLinksTitle', 'solutionDocs.sections.user.navigation.noLinksText'));
      const shownFns = roleFnIds.slice(0, 36);
      const columns = shownFns.map((id) => ({ label: id }));
      const rows = roles.map((r) => {
        const linked = r.functions.filter((id) => fnName.has(id));
        return { label: r.name, sub: r.id || undefined, cells: shownFns.map((id) => (linked.includes(id) ? { status: 'covered', title: fnName.get(id) + '（' + id + '）' } : { status: 'none', title: t('solutionDocs.sections.user.navigation.notLinked') })) };
      });
      if (roleFnIds.length > shownFns.length) blocks.push(callout(t, 'note', 'solutionDocs.sections.user.navigation.cappedTitle', 'solutionDocs.sections.user.navigation.cappedText', { shown: shownFns.length, total: roleFnIds.length }));
      if (shownFns.length) blocks.push({ type: 'matrix', rowHeader: t('solutionDocs.columns.roleName'), columns, rows, caption: t('solutionDocs.sections.user.navigation.matrixCaption', { roles: roles.length, functions: shownFns.length }) });
      const noRoleFns = fns.filter((f) => !roles.some((r) => r.functions.includes(f.id)) && !f.relates.roles.length);
      if (noRoleFns.length) blocks.push(callout(t, 'warning', 'solutionDocs.sections.user.navigation.unmappedTitle', 'solutionDocs.sections.user.navigation.unmappedText', { count: noRoleFns.length }, [noRoleFns.slice(0, 20).map((f) => f.id + ' · ' + f.name).join('、') + (noRoleFns.length > 20 ? ' …' : '')]));
      blocks.push(heading(3, t('solutionDocs.sections.user.navigation.byFunctionHeading')));
      blocks.push(table(t, ['solutionDocs.columns.module', 'solutionDocs.columns.functionId', 'solutionDocs.columns.functionName', 'solutionDocs.columns.actors', 'solutionDocs.columns.applicableRoles', 'solutionDocs.columns.triggers'], fns.map((f) => [textCell(f.module || np), monoCell(f.id), textCell(f.name), textCell(f.actors.length ? f.actors.join('、') : np), textCell(roleNamesOf(f).length ? roleNamesOf(f).join('、') : np), textCell(f.triggers.length ? f.triggers.join('；') : np)]), { dense: fns.length > 10 }));
    }
    sections.push({ id: 'user-navigation', title: t('solutionDocs.sections.user.navigation.title'), description: t('solutionDocs.sections.user.navigation.desc'), blocks });
  }
  // 04 按功能操作指引
  {
    const blocks = [];
    blocks.push(callout(t, 'warning', 'solutionDocs.sections.user.operations.noteTitle', 'solutionDocs.sections.user.operations.noteText'));
    if (!fns.length) {
      blocks.push(emptyState(t, 'solutionDocs.sections.user.operations.empty'));
    } else {
      for (const f of fns) {
        const b = [];
        if (!f.logic.length) b.push(callout(t, 'note', 'solutionDocs.sections.user.operations.noStepsTitle', 'solutionDocs.sections.user.operations.noStepsText', { id: f.id }));
        b.push({ type: 'facts', items: [
          { label: t('solutionDocs.columns.applicableRoles'), value: roleNamesOf(f).length ? roleNamesOf(f).join('、') : (f.actors.length ? f.actors.join('、') : np) },
          { label: t('solutionDocs.columns.owners'), value: f.owners.length ? f.owners.join('、') : np },
          { label: t('solutionDocs.columns.module'), value: f.module || np }, { label: t('solutionDocs.columns.triggers'), value: f.triggers.length ? f.triggers.join('；') : np },
        ] });
        b.push(heading(4, t('solutionDocs.sections.user.operations.descriptionHeading')));
        b.push(f.description ? paragraph(f.description) : emptyState(t, 'solutionDocs.sections.user.operations.noDescription'));
        if (f.benefit) b.push(paragraph(t('solutionDocs.sections.user.operations.benefitPrefix') + f.benefit));
        b.push(heading(4, t('solutionDocs.sections.user.operations.preparationHeading')));
        b.push(f.preconditions.length ? { type: 'list', items: f.preconditions } : emptyState(t, 'solutionDocs.sections.user.operations.noPreparation'));
        b.push(heading(4, t('solutionDocs.sections.user.operations.inputsHeading')));
        b.push(f.inputs.length ? table(t, ['solutionDocs.columns.inputName', 'solutionDocs.columns.inputType', 'solutionDocs.columns.required', 'solutionDocs.columns.description'], f.inputs.map((x) => [textCell(x.name), textCell(x.type || np), boolBadge(t, x.required), textCell(x.description || np)]), { dense: true }) : emptyState(t, 'solutionDocs.sections.user.operations.noInputs'));
        b.push(heading(4, t('solutionDocs.sections.user.operations.stepsHeading')));
        b.push(f.logic.length ? { type: 'timeline', items: f.logic.map((x, i) => ({ marker: String(i + 1), title: x.step, text: x.detail || undefined, meta: [x.actor ? { label: t('solutionDocs.columns.actor'), value: x.actor } : null, x.system ? { label: t('solutionDocs.columns.system'), value: x.system } : null].filter(Boolean) })) } : emptyState(t, 'solutionDocs.sections.user.operations.noSteps'));
        b.push(heading(4, t('solutionDocs.sections.user.operations.expectedHeading')));
        b.push(f.outputs.length ? { type: 'list', style: 'check', items: f.outputs.map((x) => x.name + (x.type ? '（' + x.type + '）' : '') + (x.description ? '：' + x.description : '')) } : emptyState(t, 'solutionDocs.sections.user.operations.noOutputs'));
        b.push(heading(4, t('solutionDocs.sections.user.operations.rulesHeading')));
        b.push(f.businessRules.length ? { type: 'list', items: f.businessRules.map((x) => x.rule + (x.rationale ? '（' + x.rationale + '）' : '')) } : emptyState(t, 'solutionDocs.sections.user.operations.noRules'));
        b.push(heading(4, t('solutionDocs.sections.user.operations.exceptionsHeading')));
        b.push(f.exceptions.length ? table(t, ['solutionDocs.columns.exceptionCode', 'solutionDocs.columns.message', 'solutionDocs.columns.handling'], f.exceptions.map((x) => [monoCell(x.code || '—'), textCell(x.message), textCell(x.handling || np)]), { dense: true }) : emptyState(t, 'solutionDocs.sections.user.operations.noExceptions'));
        b.push(heading(4, t('solutionDocs.sections.user.operations.confirmHeading')));
        b.push(f.acceptanceCriteria.length ? { type: 'list', style: 'check', items: f.acceptanceCriteria } : emptyState(t, 'solutionDocs.sections.user.operations.noConfirm'));
        blocks.push({ type: 'details', id: 'op-' + f.id, summary: f.id + ' · ' + f.name, badge: f.module || undefined, tone: 'blue', blocks: b });
      }
    }
    sections.push({ id: 'user-operations', title: t('solutionDocs.sections.user.operations.title'), description: t('solutionDocs.sections.user.operations.desc'), blocks });
  }
  // 05 FAQ
  {
    const blocks = [];
    const faq = users ? users.faq : [];
    blocks.push(faq.length ? { type: 'cards', columns: 2, items: faq.map((x, i) => ({ title: 'Q' + (i + 1) + ' · ' + x.question, text: x.answer })) } : emptyState(t, 'solutionDocs.sections.user.faq.empty'));
    sections.push({ id: 'user-faq', title: t('solutionDocs.sections.user.faq.title'), description: t('solutionDocs.sections.user.faq.desc'), blocks });
  }
  // 06 术语表
  {
    const blocks = [];
    const glossary = users ? users.glossary : [];
    blocks.push(glossary.length ? table(t, ['solutionDocs.columns.term', 'solutionDocs.columns.definition'], glossary.map((x) => [textCell(x.term), textCell(x.definition)])) : emptyState(t, 'solutionDocs.sections.user.glossary.empty'));
    sections.push({ id: 'user-glossary', title: t('solutionDocs.sections.user.glossary.title'), description: t('solutionDocs.sections.user.glossary.desc'), blocks });
  }
  // 07 支持渠道
  {
    const blocks = [];
    const support = users ? users.support : [];
    blocks.push(support.length ? table(t, ['solutionDocs.columns.supportRole', 'solutionDocs.columns.when', 'solutionDocs.columns.channel'], support.map((x) => [textCell(x.role), textCell(x.when || np), textCell(x.channel || np)])) : emptyState(t, 'solutionDocs.sections.user.support.empty'));
    sections.push({ id: 'user-support', title: t('solutionDocs.sections.user.support.title'), description: t('solutionDocs.sections.user.support.desc'), blocks });
  }
  // 08 边界与待确认
  {
    const blocks = [];
    blocks.push(callout(t, 'note', 'solutionDocs.sections.user.boundaries.noteTitle', 'solutionDocs.sections.user.boundaries.noteText'));
    blocks.push(heading(3, t('solutionDocs.sections.user.boundaries.missingHeading')));
    const noSteps = fns.filter((f) => !f.logic.length);
    const noInputs = fns.filter((f) => !f.inputs.length && !f.outputs.length);
    const noRoles = fns.filter((f) => !roleNamesOf(f).length);
    const items = [];
    if (noSteps.length) items.push({ title: t('solutionDocs.sections.user.boundaries.missingSteps'), badge: String(noSteps.length), tone: 'amber', text: noSteps.slice(0, 16).map((f) => f.id).join('、') + (noSteps.length > 16 ? ' …' : '') });
    if (noInputs.length) items.push({ title: t('solutionDocs.sections.user.boundaries.missingIO'), badge: String(noInputs.length), tone: 'amber', text: noInputs.slice(0, 16).map((f) => f.id).join('、') + (noInputs.length > 16 ? ' …' : '') });
    if (noRoles.length) items.push({ title: t('solutionDocs.sections.user.boundaries.missingRoleLinks'), badge: String(noRoles.length), tone: 'amber', text: noRoles.slice(0, 16).map((f) => f.id).join('、') + (noRoles.length > 16 ? ' …' : '') });
    blocks.push(items.length ? { type: 'list', items } : callout(t, 'success', 'solutionDocs.sections.user.boundaries.noMissingTitle', 'solutionDocs.sections.user.boundaries.noMissingText'));
    const broken = model.referenceGraph.broken.filter((b) => b.targetType === 'role' || b.sourceType === 'role');
    blocks.push(heading(3, t('solutionDocs.sections.user.boundaries.brokenHeading')));
    blocks.push(broken.length ? { type: 'list', items: broken.map((b) => ({ title: b.code, badge: b.sourceId, tone: 'red', text: b.message })) } : emptyState(t, 'solutionDocs.sections.user.boundaries.emptyBroken'));
    blocks.push(heading(3, t('solutionDocs.sections.user.boundaries.qualityHeading')));
    blocks.push(qualityNote(t, ctx, 'user'));
    blocks.push(heading(3, t('solutionDocs.sections.user.boundaries.warningsHeading')));
    blocks.push(warningsListBlock(ctx));
    sections.push({ id: 'user-boundaries', title: t('solutionDocs.sections.user.boundaries.title'), description: t('solutionDocs.sections.user.boundaries.desc'), blocks });
  }
  d.sections = sections;
  d.crossLinks = crossLinksFor(ctx, 'user', [['functional', RELATION_KEYS.userToFunctional], ['configuration', RELATION_KEYS.userToConfiguration], ['detail', RELATION_KEYS.userToDetail]]);
  return d;
}

/* ------------------------------ 7. 门户（index.html / index.md） ------------------------------ */

const PORTAL_READING_ROUTES = Object.freeze([
  { key: 'business', titleKey: 'solutionDocs.portal.routes.business.title', audienceKey: 'solutionDocs.portal.routes.business.audience', descKey: 'solutionDocs.portal.routes.business.desc', steps: ['functional', 'user', 'configuration'] },
  { key: 'architect', titleKey: 'solutionDocs.portal.routes.architect.title', audienceKey: 'solutionDocs.portal.routes.architect.audience', descKey: 'solutionDocs.portal.routes.architect.desc', steps: ['architecture', 'detail', 'functional', 'development'] },
  { key: 'developer', titleKey: 'solutionDocs.portal.routes.developer.title', audienceKey: 'solutionDocs.portal.routes.developer.audience', descKey: 'solutionDocs.portal.routes.developer.desc', steps: ['detail', 'development', 'functional', 'architecture'] },
  { key: 'consultant', titleKey: 'solutionDocs.portal.routes.consultant.title', audienceKey: 'solutionDocs.portal.routes.consultant.audience', descKey: 'solutionDocs.portal.routes.consultant.desc', steps: ['configuration', 'functional', 'detail', 'user'] },
  { key: 'endUser', titleKey: 'solutionDocs.portal.routes.endUser.title', audienceKey: 'solutionDocs.portal.routes.endUser.audience', descKey: 'solutionDocs.portal.routes.endUser.desc', steps: ['user', 'functional', 'configuration'] },
]);
const WARNING_CODE_KEYS = Object.freeze({
  BROKEN_REFERENCE: 'solutionDocs.warningCodes.BROKEN_REFERENCE', DIAGRAM_TRUNCATED: 'solutionDocs.warningCodes.DIAGRAM_TRUNCATED', DEPENDENCY_CYCLE: 'solutionDocs.warningCodes.DEPENDENCY_CYCLE',
  CONFIG_NOT_READ: 'solutionDocs.warningCodes.CONFIG_NOT_READ', EVIDENCE_GAP: 'solutionDocs.warningCodes.EVIDENCE_GAP',
});
export const WARNING_NAME_KEYS = Object.freeze({
  BROKEN_REFERENCE: 'solutionDocs.warningNames.BROKEN_REFERENCE', DIAGRAM_TRUNCATED: 'solutionDocs.warningNames.DIAGRAM_TRUNCATED', DEPENDENCY_CYCLE: 'solutionDocs.warningNames.DEPENDENCY_CYCLE',
  CONFIG_NOT_READ: 'solutionDocs.warningNames.CONFIG_NOT_READ', EVIDENCE_GAP: 'solutionDocs.warningNames.EVIDENCE_GAP',
});
const GRADE_ORDER = Object.freeze([{ grade: 'complete', rangeKey: 'solutionDocs.portal.guide.gradeCompleteRange', meanKey: 'solutionDocs.portal.guide.gradeCompleteMean', tone: 'green' }, { grade: 'partial', rangeKey: 'solutionDocs.portal.guide.gradePartialRange', meanKey: 'solutionDocs.portal.guide.gradePartialMean', tone: 'amber' }, { grade: 'draft', rangeKey: 'solutionDocs.portal.guide.gradeDraftRange', meanKey: 'solutionDocs.portal.guide.gradeDraftMean', tone: 'red' }]);

export function buildPortal(ctx, docs, docMap) {
  const t = ctx.t; const model = ctx.model; const q = ctx.quality; const c = q.counts; const np = npOf(t); const project = model.project;
  const overall = q.overall; const snapshot = ctx.snapshotView; const tr = q.trace;
  const d = {
    kind: 'solution-docs-portal', schemaVersion: 1, key: 'portal', fileKey: 'index', id: ctx.reportId + '-portal', reportId: ctx.reportId,
    language: ctx.language, version: DOC_VERSION, generatedAt: ctx.generatedAt,
    title: t('solutionDocs.portal.title', { project: project.name }), docLabel: t('solutionDocs.portal.docLabel'), accent: 'blue',
    subtitle: t('solutionDocs.portal.subtitle', { project: project.name, snapshotId: model.snapshot.id, projectCode: project.code || np }),
    summary: t('solutionDocs.portal.summary', { score: overall.score, grade: overall.gradeLabel, volumes: 6, substantive: ctx.documentCoverage.substantive, docs: Object.keys(docs).length, requirements: c.requirements, functions: c.functions, warnings: model.warnings.length, snapshotId: model.snapshot.id }),
    snapshot, meta: snapshot, snapshotHash: model.snapshot.sha256, project, report: { skill: SKILL_NAME, version: DOC_VERSION, engine: 'solution-docs', source: 'snapshot' },
    htmlFile: 'index.html', mdFile: 'index.md', jsonFile: null,
    completeness: { score: overall.score, grade: overall.grade, gradeLabel: overall.gradeLabel, checks: [] },
    kpis: [], sections: [], crossLinks: [], warnings: model.warnings, qualityGaps: q.qualityGaps,
  };
  d.kpis = [
    kpi(t, 'solutionDocs.kpis.overallScore', overall.score + ' / 100', { note: overall.gradeLabel, tone: overall.grade === 'complete' ? 'green' : overall.grade === 'partial' ? 'amber' : 'red' }),
    kpi(t, 'solutionDocs.kpis.documentCoverage', ctx.documentCoverage.substantive + ' / 6', { noteKey: 'solutionDocs.kpis.documentCoverageNote', vars: { total: 6, substantive: ctx.documentCoverage.substantive } }),
    kpi(t, 'solutionDocs.kpis.requirementCoverage', pctText(tr.requirements.coverage), { noteKey: 'solutionDocs.kpis.requirementCoveragePortalNote', vars: { covered: tr.requirements.covered, total: tr.requirements.total } }),
    kpi(t, 'solutionDocs.kpis.functions', c.functions, { noteKey: 'solutionDocs.kpis.functionsNote', vars: { withLogic: tr.functions.withLogic } }),
    kpi(t, 'solutionDocs.kpis.configRead', tr.configuration.read + ' / ' + tr.configuration.activities, { noteKey: 'solutionDocs.kpis.configReadPortalNote', vars: { unread: tr.configuration.unavailable + tr.configuration.notProvided } }),
    kpi(t, 'solutionDocs.kpis.warnings', model.warnings.length, { noteKey: 'solutionDocs.kpis.warningsNote', tone: model.warnings.length ? 'amber' : 'green' }),
  ];
  const sections = [];
  // 01 项目全景
  {
    const blocks = [];
    blocks.push(paragraph(project.description || project.businessContext || t('solutionDocs.portal.overview.fallback')));
    blocks.push({ type: 'facts', items: [
      { label: t('solutionDocs.columns.projectName'), value: project.name }, { label: t('solutionDocs.columns.projectCode'), value: project.code || np },
      { label: t('solutionDocs.columns.projectType'), value: project.type || np }, { label: t('solutionDocs.columns.owner'), value: project.owner || np },
      { label: t('solutionDocs.columns.modules'), value: project.modules.length ? project.modules.join('、') : np }, { label: t('solutionDocs.columns.audiences'), value: project.audiences.length ? project.audiences.join('、') : np },
      { label: t('solutionDocs.columns.snapshotVersion'), value: snapshot.version || np }, { label: t('solutionDocs.columns.snapshotStatus'), value: snapshot.statusLabel || np },
      { label: t('solutionDocs.columns.synthetic'), value: snapshot.synthetic ? t('solutionDocs.common.syntheticYes') : t('solutionDocs.common.syntheticNo') },
    ] });
    if (project.vision) { blocks.push(heading(3, t('solutionDocs.portal.overview.visionHeading'))); blocks.push(paragraph(project.vision)); }
    blocks.push(heading(3, t('solutionDocs.portal.overview.goalsHeading')));
    blocks.push(project.goals.length ? { type: 'list', style: 'check', items: project.goals } : emptyState(t, 'solutionDocs.portal.overview.emptyGoals'));
    blocks.push(heading(3, t('solutionDocs.portal.overview.scopeHeading')));
    blocks.push({ type: 'cards', columns: 2, items: [
      { title: t('solutionDocs.portal.overview.scopeIn'), badge: String(project.scopeIn.length), tone: 'green', bullets: project.scopeIn.length ? project.scopeIn : undefined, text: project.scopeIn.length ? undefined : t('solutionDocs.portal.overview.emptyScope') },
      { title: t('solutionDocs.portal.overview.scopeOut'), badge: String(project.scopeOut.length), tone: 'gray', bullets: project.scopeOut.length ? project.scopeOut : undefined, text: project.scopeOut.length ? undefined : t('solutionDocs.portal.overview.emptyScope') },
    ] });
    if (project.businessContext && project.description) { blocks.push(heading(3, t('solutionDocs.portal.overview.businessHeading'))); blocks.push(paragraph(project.businessContext)); }
    const milestones = project.timeline?.milestones || [];
    if (milestones.length || project.timeline?.start || project.timeline?.goLive) {
      blocks.push(heading(3, t('solutionDocs.portal.overview.timelineHeading')));
      blocks.push({ type: 'facts', items: [{ label: t('solutionDocs.columns.timelineStart'), value: project.timeline?.start || np }, { label: t('solutionDocs.columns.goLive'), value: project.timeline?.goLive || np }] });
      if (milestones.length) blocks.push({ type: 'timeline', items: milestones.map((m) => ({ title: (m.id ? m.id + ' · ' : '') + m.name, text: [m.date, m.status, m.description].filter(Boolean).join(' · ') || np })) });
    }
    if (project.stakeholders.length) {
      blocks.push(heading(3, t('solutionDocs.portal.overview.stakeholdersHeading')));
      blocks.push(table(t, ['solutionDocs.columns.stakeholder', 'solutionDocs.columns.role', 'solutionDocs.columns.responsibility', 'solutionDocs.columns.concern'], project.stakeholders.map((s) => [textCell(s.name), textCell(s.role), textCell(s.responsibility || np), textCell(s.concern || np)])));
    }
    sections.push({ id: 'portal-overview', title: t('solutionDocs.portal.overview.title'), description: t('solutionDocs.portal.overview.desc'), blocks });
  }
  // 02 文档地图与阅读路线
  {
    const blocks = [];
    blocks.push(figureBlock(t, docMap, { legend: [{ color: '#0f5b5f', label: t('solutionDocs.diagrams.documentMap.mainLegend') }, { color: '#66736d', label: t('solutionDocs.diagrams.documentMap.jumpLegend') }], caption: t('solutionDocs.portal.map.caption', { volumes: 6 }) }));
    blocks.push(heading(3, t('solutionDocs.portal.map.routesHeading')));
    blocks.push({ type: 'cards', columns: 2, items: PORTAL_READING_ROUTES.map((r) => {
      const first = VOLUME_FILE_KEYS[r.steps[0]];
      return {
        title: t(r.titleKey), badge: t(r.audienceKey), tone: 'blue', text: t(r.descKey),
        bullets: r.steps.map((key, i) => (i + 1) + '. ' + t(DOC_TITLE_KEYS[key])),
        links: [{ label: t('solutionDocs.portal.map.startReading'), href: first + '.html' }, { label: 'Markdown', href: first + '.md', ghost: true }],
      };
    }) });
    blocks.push(callout(t, 'note', 'solutionDocs.portal.map.noteTitle', 'solutionDocs.portal.map.noteText'));
    sections.push({ id: 'portal-map', title: t('solutionDocs.portal.map.title'), description: t('solutionDocs.portal.map.desc'), blocks });
  }
  // 03 六卷文档
  {
    const blocks = [];
    const items = volumeOrderKeys().map((key) => {
      const doc = docs[key]; const fileKey = VOLUME_FILE_KEYS[key];
      return {
        title: t(DOC_TITLE_KEYS[key]), badge: doc.completeness.gradeLabel, tone: doc.completeness.grade === 'complete' ? 'green' : doc.completeness.grade === 'partial' ? 'amber' : 'red',
        subtitle: t('solutionDocs.portal.volumes.cardSubtitle', { index: String(VOLUME_BY_KEY[key].index).padStart(2, '0'), fileKey }),
        score: doc.completeness.score, scoreTone: doc.completeness.grade === 'complete' ? 'green' : doc.completeness.grade === 'partial' ? 'amber' : 'red', scoreLabel: t('solutionDocs.kpis.volumeScore'),
        text: doc.summary,
        stats: [{ label: t('solutionDocs.portal.volumes.statSections'), value: String(doc.stats.sections) }, { label: t('solutionDocs.portal.volumes.statTables'), value: String(doc.stats.tables) }, { label: t('solutionDocs.portal.volumes.statFigures'), value: String(doc.stats.figures) }],
        links: [{ label: t('solutionDocs.portal.volumes.openHtml'), href: fileKey + '.html' }, { label: 'Markdown', href: fileKey + '.md', ghost: true }, { label: 'JSON', href: fileKey + '.json', ghost: true }],
      };
    });
    blocks.push({ type: 'cards', columns: 3, items });
    blocks.push(heading(3, t('solutionDocs.portal.volumes.tableHeading')));
    blocks.push(table(t, ['solutionDocs.columns.docIndex', 'solutionDocs.columns.docTitle', 'solutionDocs.columns.completenessCol', 'solutionDocs.columns.grade', 'solutionDocs.columns.htmlMdJson'], volumeOrderKeys().map((key) => {
      const doc = docs[key]; const fileKey = VOLUME_FILE_KEYS[key];
      return [monoCell(String(VOLUME_BY_KEY[key].index).padStart(2, '0')), textCell(t(DOC_TITLE_KEYS[key])), doc.completeness.score + ' / 100', { badge: doc.completeness.gradeLabel, tone: doc.completeness.grade === 'complete' ? 'green' : doc.completeness.grade === 'partial' ? 'amber' : 'red' }, textCell(fileKey + '.html · .md · .json')];
    })));
    sections.push({ id: 'portal-volumes', title: t('solutionDocs.portal.volumes.title'), description: t('solutionDocs.portal.volumes.desc'), blocks });
  }
  // 04 覆盖度量
  {
    const blocks = [];
    const items = volumeOrderKeys().map((key) => {
      const doc = docs[key]; const vol = doc.completeness;
      const passed = vol.checks.filter((ch) => ch.points >= ch.weight - 0.001).length;
      return { label: t(DOC_TITLE_KEYS[key]), value: vol.score, display: vol.score + ' / 100 · ' + vol.gradeLabel, tone: vol.grade === 'complete' ? 'green' : vol.grade === 'partial' ? 'amber' : 'red', note: t('solutionDocs.portal.coverage.checkNote', { passed, total: vol.checks.length }) };
    });
    items.unshift({ label: t('solutionDocs.portal.coverage.overallLabel'), value: overall.score, display: overall.score + ' / 100 · ' + overall.gradeLabel, tone: overall.grade === 'complete' ? 'green' : overall.grade === 'partial' ? 'amber' : 'red', note: t('solutionDocs.portal.coverage.overallNote') });
    if (tr.requirements.total > 0) items.push({ label: t('solutionDocs.portal.coverage.reqLabel'), value: Math.round((tr.requirements.coverage || 0) * 100), display: pctText(tr.requirements.coverage), tone: tr.requirements.coverage >= 0.8 ? 'green' : tr.requirements.coverage >= 0.5 ? 'amber' : 'red', note: t('solutionDocs.portal.coverage.reqNote', { covered: tr.requirements.covered, total: tr.requirements.total }) });
    if (tr.functions.total > 0) items.push({ label: t('solutionDocs.portal.coverage.fnLogicLabel'), value: Math.round((tr.functions.withLogic / tr.functions.total) * 100), display: tr.functions.withLogic + ' / ' + tr.functions.total, tone: tr.functions.withLogic === tr.functions.total ? 'green' : 'amber', note: t('solutionDocs.portal.coverage.fnLogicNote') });
    if (tr.interfaces.total > 0) items.push({ label: t('solutionDocs.portal.coverage.ifaceLabel'), value: Math.round((tr.interfaces.withFields / tr.interfaces.total) * 100), display: tr.interfaces.withFields + ' / ' + tr.interfaces.total, tone: tr.interfaces.withFields === tr.interfaces.total ? 'green' : 'amber', note: t('solutionDocs.portal.coverage.ifaceNote', { fields: tr.interfaces.fields, mapped: tr.interfaces.mappedFields }) });
    items.push({ label: t('solutionDocs.portal.coverage.cfgLabel'), value: tr.configuration.activities ? Math.round((tr.configuration.read / tr.configuration.activities) * 100) : 0, display: tr.configuration.read + ' / ' + tr.configuration.activities, tone: tr.configuration.activities > 0 && tr.configuration.read === tr.configuration.activities ? 'green' : 'amber', note: t('solutionDocs.portal.coverage.cfgNote', { unavailable: tr.configuration.unavailable, notProvided: tr.configuration.notProvided }) });
    blocks.push({ type: 'progress', items });
    blocks.push(heading(3, t('solutionDocs.portal.coverage.detailHeading')));
    const detailFolds = volumeOrderKeys().map((key) => {
      const doc = docs[key]; const vol = doc.completeness;
      return { type: 'details', summary: t(DOC_TITLE_KEYS[key]) + ' · ' + vol.score + ' / 100', badge: vol.gradeLabel, tone: vol.grade === 'complete' ? 'green' : vol.grade === 'partial' ? 'amber' : 'red', blocks: [
        { type: 'table', dense: true, columns: [{ label: t('solutionDocs.columns.checkItem') }, { label: t('solutionDocs.columns.weight') }, { label: t('solutionDocs.columns.points') }, { label: t('solutionDocs.columns.gapNote') }], rows: vol.checks.map((ch) => [textCell(ch.label), String(ch.weight), String(ch.points), textCell(ch.gap || t('solutionDocs.common.satisfied'))]), emptyText: t('solutionDocs.common.emptyTable') },
      ] };
    });
    blocks.push(...detailFolds);
    blocks.push(callout(t, 'note', 'solutionDocs.portal.coverage.noteTitle', 'solutionDocs.portal.coverage.noteText'));
    sections.push({ id: 'portal-coverage', title: t('solutionDocs.portal.coverage.title'), description: t('solutionDocs.portal.coverage.desc'), blocks });
  }
  // 05 数据缺口、警告与开放问题
  {
    const blocks = [];
    blocks.push(heading(3, t('solutionDocs.portal.gaps.warningsHeading')));
    blocks.push(warningsListBlock(ctx));
    blocks.push(heading(3, t('solutionDocs.portal.gaps.gapsHeading')));
    const gapByVolume = volumeOrderKeys().map((key) => ({ key, gaps: q.qualityGaps.filter((g) => g.volume === key) }));
    blocks.push(table(t, ['solutionDocs.columns.docTitle', 'solutionDocs.columns.gapCount', 'solutionDocs.columns.mainGaps'], gapByVolume.map(({ key, gaps }) => [textCell(t(DOC_TITLE_KEYS[key])), String(gaps.length), textCell(gaps.length ? gaps.slice(0, 3).map((g) => g.message).join(' ') + (gaps.length > 3 ? ' …' : '') : t('solutionDocs.common.none'))]), { emptyKey: 'solutionDocs.portal.gaps.noGaps' }));
    const dataGaps = [];
    if (tr.configuration.unavailable) dataGaps.push(t('solutionDocs.portal.gaps.cfgUnavailable', { count: tr.configuration.unavailable }));
    if (tr.configuration.notProvided) dataGaps.push(t('solutionDocs.portal.gaps.cfgNotProvided', { count: tr.configuration.notProvided }));
    if (model.configuration && model.configuration.baseline && model.configuration.baseline.status !== 'provided') dataGaps.push(t('solutionDocs.portal.gaps.baselineGap', { status: t(ENUM_LABEL_KEYS.baselineStatus[model.configuration.baseline.status]) }));
    const evidenceGapCount = model.evidence.filter((e) => e.status === 'missing' || e.status === 'unverified').length;
    if (evidenceGapCount) dataGaps.push(t('solutionDocs.portal.gaps.evidenceGap', { count: evidenceGapCount }));
    if (!model.architecture?.context?.systems?.length) dataGaps.push(t('solutionDocs.portal.gaps.noSystems'));
    if (!model.development || !model.development.objects.length) dataGaps.push(t('solutionDocs.portal.gaps.noDevObjects'));
    if (!model.users || !model.users.quickStart.length) dataGaps.push(t('solutionDocs.portal.gaps.noQuickStart'));
    if (dataGaps.length) blocks.push(callout(t, 'warning', 'solutionDocs.portal.gaps.dataGapsTitle', null, {}, dataGaps));
    blocks.push(heading(3, t('solutionDocs.portal.gaps.issuesHeading')));
    blocks.push(model.openIssues.length ? issueTable(t, model.openIssues) : emptyState(t, 'solutionDocs.portal.gaps.noIssues'));
    blocks.push(heading(3, t('solutionDocs.portal.gaps.nextHeading')));
    blocks.push(callout(t, 'note', 'solutionDocs.portal.gaps.nextTitle', 'solutionDocs.portal.gaps.nextText'));
    sections.push({ id: 'portal-gaps', title: t('solutionDocs.portal.gaps.title'), description: t('solutionDocs.portal.gaps.desc'), blocks });
  }
  // 06 阅读指南与口径
  {
    const blocks = [];
    blocks.push({ type: 'cards', columns: 2, items: [
      { title: t('solutionDocs.portal.guide.readTitle'), text: t('solutionDocs.portal.guide.readText'), bullets: [t('solutionDocs.portal.guide.readBullet1'), t('solutionDocs.portal.guide.readBullet2'), t('solutionDocs.portal.guide.readBullet3')] },
      { title: t('solutionDocs.portal.guide.formatTitle'), text: t('solutionDocs.portal.guide.formatText'), bullets: [t('solutionDocs.portal.guide.formatBullet1'), t('solutionDocs.portal.guide.formatBullet2'), t('solutionDocs.portal.guide.formatBullet3')] },
      { title: t('solutionDocs.portal.guide.badgeTitle'), text: t('solutionDocs.portal.guide.badgeText'), bullets: [t('solutionDocs.portal.guide.badgeBullet1'), t('solutionDocs.portal.guide.badgeBullet2'), t('solutionDocs.portal.guide.badgeBullet3')] },
      { title: t('solutionDocs.portal.guide.boundaryTitle'), text: t('solutionDocs.portal.guide.boundaryText'), bullets: [t('solutionDocs.portal.guide.boundaryBullet1'), t('solutionDocs.portal.guide.boundaryBullet2'), t('solutionDocs.portal.guide.boundaryBullet3')] },
    ] });
    blocks.push(heading(3, t('solutionDocs.portal.guide.gradeHeading')));
    blocks.push(table(t, ['solutionDocs.columns.grade', 'solutionDocs.columns.scoreRange', 'solutionDocs.columns.meaning'], GRADE_ORDER.map((g) => [{ badge: t(GRADE_KEYS[g.grade]), tone: g.tone }, textCell(t(g.rangeKey)), textCell(t(g.meanKey))])));
    blocks.push(heading(3, t('solutionDocs.portal.guide.weightsHeading')));
    blocks.push(table(t, ['solutionDocs.columns.docTitle', 'solutionDocs.columns.weightPct', 'solutionDocs.columns.checkItemCount'], volumeOrderKeys().map((key) => [textCell(t(DOC_TITLE_KEYS[key])), Math.round(VOLUME_WEIGHTS[key] * 100) + '%', String(q.volumes[key].checks.length)])));
    blocks.push(heading(3, t('solutionDocs.portal.guide.warningHeading')));
    blocks.push(table(t, ['solutionDocs.columns.warningCode', 'solutionDocs.columns.meaning', 'solutionDocs.columns.countCol'], Object.keys(WARNING_CODE_KEYS).map((code) => [monoCell(code), textCell(t(WARNING_CODE_KEYS[code])), String(model.warnings.filter((w) => w.code === code).length)])));
    sections.push({ id: 'portal-guide', title: t('solutionDocs.portal.guide.title'), description: t('solutionDocs.portal.guide.desc'), blocks });
  }
  // 07 来源、版本与证据
  {
    const blocks = [];
    blocks.push(heading(3, t('solutionDocs.portal.evidence.snapshotHeading')));
    blocks.push({ type: 'facts', items: [
      { label: t('solutionDocs.columns.snapshotId'), value: snapshot.id, mono: true }, { label: t('solutionDocs.columns.source'), value: snapshot.source }, { label: t('solutionDocs.columns.capturedAt'), value: snapshot.capturedAt },
      { label: t('solutionDocs.columns.asOf'), value: snapshot.asOf || np }, { label: t('solutionDocs.columns.system'), value: snapshot.systemText }, { label: t('solutionDocs.columns.snapshotVersion'), value: snapshot.version || np },
      { label: t('solutionDocs.columns.snapshotStatus'), value: snapshot.statusLabel || np }, { label: t('solutionDocs.columns.synthetic'), value: snapshot.synthetic ? t('solutionDocs.common.syntheticYes') : t('solutionDocs.common.syntheticNo') },
      { label: t('solutionDocs.columns.reportId'), value: ctx.reportId, mono: true }, { label: t('solutionDocs.columns.generatedAt'), value: ctx.generatedAt, mono: true },
      { label: t('solutionDocs.columns.snapshotSha'), value: snapshot.sha256, mono: true }, { label: t('solutionDocs.columns.docVersion'), value: DOC_VERSION },
    ] });
    blocks.push(callout(t, 'note', 'solutionDocs.portal.evidence.boundaryTitle', 'solutionDocs.portal.evidence.boundaryText'));
    blocks.push(heading(3, t('solutionDocs.portal.evidence.evidenceHeading')));
    blocks.push(model.evidence.length ? table(t, ['solutionDocs.columns.evidenceId', 'solutionDocs.columns.evidenceTitle', 'solutionDocs.columns.evidenceKind', 'solutionDocs.columns.source', 'solutionDocs.columns.path', 'solutionDocs.columns.summary', 'solutionDocs.columns.status'], model.evidence.map((e) => [monoCell(e.id || '—'), textCell(e.title), textCell(e.kind || np), textCell(e.source || np), monoCell(e.path || '—'), textCell(e.summary || np), e.status ? { badge: t(ENUM_LABEL_KEYS.evidenceStatus[e.status]), tone: enumTone('evidenceStatus', e.status) } : textCell(np)]), { emptyKey: 'solutionDocs.portal.evidence.emptyEvidence', dense: model.evidence.length > 8 }) : emptyState(t, 'solutionDocs.portal.evidence.emptyEvidence'));
    blocks.push(heading(3, t('solutionDocs.portal.evidence.filesHeading')));
    blocks.push({ type: 'details', summary: t('solutionDocs.portal.evidence.filesSummary', { count: TOTAL_OUTPUT_FILES }), blocks: [
      { type: 'table', dense: true, columns: [{ label: t('solutionDocs.columns.fileCategory') }, { label: t('solutionDocs.columns.files') }], rows: [
        [textCell(t('solutionDocs.portal.evidence.catPortal')), monoCell('index.html · index.md')],
        [textCell(t('solutionDocs.portal.evidence.catVolumes')), monoCell('architecture-design-zh-CN · functional-design-zh-CN · detail-design-zh-CN · development-guide-zh-CN · configuration-guide-zh-CN · user-guide-zh-CN（.html / .md / .json）')],
        [textCell(t('solutionDocs.portal.evidence.catMeta')), monoCell('manifest.json · knowledge-model.json')],
        [textCell(t('solutionDocs.portal.evidence.catDiagrams')), monoCell('diagrams/document-map.svg · architecture-context.svg · architecture-layers.svg · functional-process.svg · development-dependencies.svg')],
      ], emptyText: t('solutionDocs.common.emptyTable') },
    ] });
    sections.push({ id: 'portal-evidence', title: t('solutionDocs.portal.evidence.title'), description: t('solutionDocs.portal.evidence.desc'), blocks });
  }
  d.sections = sections;
  return d;
}

function volumeOrderKeys() { return VOLUME_KEYS; }

function finalizePortalLinks(portal, docs, ctx) {
  portal.crossLinks = VOLUME_KEYS.map((key) => ({ key, title: ctx.t(DOC_TITLE_KEYS[key]), href: VOLUME_FILE_KEYS[key] + '.html', mdHref: VOLUME_FILE_KEYS[key] + '.md', relation: ctx.t('solutionDocs.portal.volumeLinkRelation', { grade: docs[key].completeness.gradeLabel, score: docs[key].completeness.score }) }));
  portal.kpis = portal.kpis || [];
}

registerBuilders({ buildArchitecture, buildFunctional, buildDetail, buildDevelopment, buildConfiguration, buildUser, buildPortal });








function resolveBuilders() {
  if (!buildHooks) throw new Error('INTERNAL_ERROR: 卷构建函数未注册');
  return buildHooks;
}

export function registerBuilders(hooks) { buildHooks = hooks; }
