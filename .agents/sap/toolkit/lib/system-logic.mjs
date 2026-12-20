// system-logic.mjs — v0.8.0 全系统逻辑反演编排：规范化证据图 → 确定性分析 → 4 SVG / HTML / Markdown / JSON / manifest。
import crypto from 'node:crypto';
import { SAFE_REPORT_ID_RE, SKILL_NAME, SYSTEM_LOGIC_VERSION, normalizeSystemScan, analyzeSystem } from './system-logic-model.mjs';
import { renderSystemLogicHtml, renderSystemLogicMarkdown, LOGIC_HTML_TITLE_SUFFIX } from './system-logic-render.mjs';
import { svgSystemTopology, svgEntryFlow, svgLogicLayers, svgDataGravity } from './system-logic-svg.mjs';

export { SKILL_NAME, SYSTEM_LOGIC_VERSION };
export const SYSTEM_LOGIC_OUTPUTS = Object.freeze(['index.html', 'index.md', 'system-logic.json', 'manifest.json', 'diagrams/system-topology.svg', 'diagrams/entry-flow.svg', 'diagrams/logic-layers.svg', 'diagrams/data-gravity.svg']);

function sha256Of(text) { return crypto.createHash('sha256').update(text).digest('hex'); }
function sortJsonObj(obj) { if (Array.isArray(obj)) return obj.map(sortJsonObj); if (obj && typeof obj === 'object') { const out = {}; for (const k of Object.keys(obj).sort()) out[k] = sortJsonObj(obj[k]); return out; } return obj; }

export function buildSystemLogic(snapshot, { sha256 = '', rawBytes = 0, generatedAt = new Date().toISOString(), reportId = null } = {}) {
  const model = normalizeSystemScan(snapshot, { sha256, rawBytes });
  const rid = reportId === null || reportId === undefined ? model.snapshot.id : String(reportId).trim();
  if (!SAFE_REPORT_ID_RE.test(rid)) { const err = new Error('报告 ID 非法：需为 2–64 位字母、数字、点、下划线或连字符，并以字母或数字开头'); err.code = 'INVALID_ID'; throw err; }
  const analysis = analyzeSystem(model);
  const title = model.snapshot.title;
  const diagrams = {
    topology: svgSystemTopology(analysis),
    entry: svgEntryFlow(analysis),
    layers: svgLogicLayers(analysis),
    data: svgDataGravity(analysis),
  };
  // 截断口径（图内也会显示）：拓扑最多 8 包/14 边；入口最多 5 条链/每条 6 步；分层最多 30 层；数据重力 Top 8。
  const tracedCandidates = analysis.entryResults.filter((x) => x.status === 'traced' && x.chain.length > 1);
  const topoPackages = analysis.packages.topByCross.filter((x) => x.crossDegree > 0).slice(0, 8).map((x) => x.package);
  const topoEdges = analysis.packages.topPairs.filter((p) => topoPackages.includes(p.from) && topoPackages.includes(p.to)).slice(0, 14);
  const metaOf = {
    topology: { key: 'topology', title: '全系统跨包逻辑拓扑', file: 'diagrams/system-topology.svg', width: diagrams.topology.width, height: diagrams.topology.height, truncated: topoPackages.length < analysis.packages.topByCross.filter((x) => x.crossDegree > 0).length || topoEdges.length < analysis.packages.topPairs.filter((p) => topoPackages.includes(p.from) && topoPackages.includes(p.to)).length },
    entry: { key: 'entry', title: '入口到数据的观测逻辑链', file: 'diagrams/entry-flow.svg', width: diagrams.entry.width, height: diagrams.entry.height, truncated: tracedCandidates.length > 5 || tracedCandidates.slice(0, 5).some((x) => x.chainTruncated) },
    layers: { key: 'layers', title: '计算层级分布', file: 'diagrams/logic-layers.svg', width: diagrams.layers.width, height: diagrams.layers.height, truncated: analysis.layers.truncated },
    data: { key: 'data', title: '数据重力', file: 'diagrams/data-gravity.svg', width: diagrams.data.width, height: diagrams.data.height, truncated: analysis.data.storesTotal > 8 },
  };
  const html = renderSystemLogicHtml(analysis, { reportId: rid, generatedAt, title, diagrams: { topology: { svg: diagrams.topology.svg, meta: metaOf.topology }, entry: { svg: diagrams.entry.svg, meta: metaOf.entry }, layers: { svg: diagrams.layers.svg, meta: metaOf.layers }, data: { svg: diagrams.data.svg, meta: metaOf.data } }, snapshotHash: sha256 });
  const markdown = renderSystemLogicMarkdown(analysis, { reportId: rid, generatedAt, title });
  const jsonDoc = {
    schemaVersion: 1, kind: 'system-logic-analysis', skill: SKILL_NAME, version: SYSTEM_LOGIC_VERSION, reportId: rid, generatedAt,
    title, snapshot: { ...model.snapshot, sha256, rawBytes }, counts: analysis.counts, coverage: analysis.coverage, verdict: analysis.verdict,
    scope: analysis.scope, gaps: analysis.gaps, sources: analysis.sources, graph: analysis.graph, packages: analysis.packages, layers: analysis.layers,
    objectCycles: analysis.objectCycles, hubs: analysis.hubs, entryResults: analysis.entryResults, shared: analysis.shared, data: analysis.data,
    provenance: analysis.provenance, nodeMetrics: analysis.nodeMetrics, limits: analysis.limits,
  };
  const json = JSON.stringify(jsonDoc, null, 2) + '\n';
  const fileMap = new Map([
    ['index.html', { type: 'html', content: html }],
    ['index.md', { type: 'markdown', content: markdown }],
    ['system-logic.json', { type: 'json', content: json }],
    ['diagrams/system-topology.svg', { type: 'svg', content: diagrams.topology.svg }],
    ['diagrams/entry-flow.svg', { type: 'svg', content: diagrams.entry.svg }],
    ['diagrams/logic-layers.svg', { type: 'svg', content: diagrams.layers.svg }],
    ['diagrams/data-gravity.svg', { type: 'svg', content: diagrams.data.svg }],
  ]);
  const fileMetas = [...fileMap.entries()].map(([path, f]) => ({ path, type: f.type, bytes: Buffer.byteLength(f.content, 'utf8'), sha256: sha256Of(f.content) }));
  const manifest = {
    schemaVersion: 1, kind: 'system-logic-manifest', skill: SKILL_NAME, version: SYSTEM_LOGIC_VERSION, reportId: rid, generatedAt, title,
    snapshot: { id: model.snapshot.id, synthetic: model.snapshot.synthetic, sha256, rawBytes }, verdict: analysis.verdict, counts: analysis.counts, coverage: analysis.coverage,
    gaps: analysis.gaps.map((g) => ({ code: g.code, severity: g.severity, origin: g.origin })),
    diagrams: Object.values(metaOf).map((d) => ({ ...d })),
    files: fileMetas,
    boundaries: ['离线只读编译，不连接 SAP、不修改快照或 SAP 对象。', '覆盖/verdict 仅表示快照证据覆盖，不代表系统质量、业务正确性、安全性或上线资格。', '静态关系不等同运行时调用；动态调用、服务/作业/接口入口、标准对象等未纳入范围时须补证。'],
  };
  const manifestContent = JSON.stringify(manifest, null, 2) + '\n';
  fileMap.set('manifest.json', { type: 'json', content: manifestContent });
  const files = [...fileMap.entries()].map(([path, f]) => ({ path, type: f.type, content: f.content }));
  const warnings = [...new Set(analysis.gaps.map((g) => g.code))].sort();
  return {
    reportId: rid, title, generatedAt, sha256, rawBytes, analysis, files, manifest,
    diagrams: Object.values(metaOf), summary: { counts: analysis.counts, coverage: analysis.coverage, verdict: analysis.verdict, warnings, gapCounts: { warning: analysis.counts.warningGaps, blocker: analysis.counts.blockerGaps, info: analysis.counts.gapsTotal - analysis.counts.warningGaps - analysis.counts.blockerGaps }, engineGaps: analysis.engineGaps.length } };
}

export function manifestFor(result) { return result.manifest; }
export { sortJsonObj, LOGIC_HTML_TITLE_SUFFIX };
