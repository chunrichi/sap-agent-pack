import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseYaml } from './yaml.mjs';
import { CliError } from './report-cli.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const KNOWLEDGE_ROOT = path.resolve(HERE, '..', '..', 'knowledge', 'modules');
export const CONSULT_KNOWLEDGE_VERSION = '0.8.0';
const CATEGORY_TONES = { overview: 'blue', process: 'green', 'master-data': 'purple', config: 'amber', integration: 'blue', pitfall: 'red', enhancement: 'purple' };
const STOP_WORDS_ZH = ['共同点','共同','有什么','为什么','怎么样','怎么','怎样','什么','哪些','多少','如何','是否','可以','需要','应该','请问','一下','以及','关于','对于','这个','那个','一个','有没有','有哪些','介绍','解释','说明','了解','情况','内容','方面','地方','主要','具体','一般','通常','相关','进行','处理','问题','方法','模块','系统','功能','操作','设置','请','我','我们','你','的','了','和','与','及','在','是','中','里','时','后','吗','呢']; 
const STOP_WORDS_EN = new Set(['the', 'and', 'for', 'with', 'how', 'what', 'why', 'which', 'does', 'do', 'is', 'are', 'to', 'of', 'in', 'on', 'a', 'an', 'i', 'we', 'you', 'sap', 's4hana', 's/4hana']);

export function loadKnowledgeModules() {
  const indexFile = path.join(KNOWLEDGE_ROOT, 'index.yaml');
  if (!fs.existsSync(indexFile)) throw new CliError('KNOWLEDGE_MISSING', `未找到模块知识索引: ${indexFile}`);
  const index = parseYaml(fs.readFileSync(indexFile, 'utf8'));
  if (!index || index.schemaVersion !== 1 || !Array.isArray(index.modules) || index.modules.length === 0) throw new CliError('INVALID_KNOWLEDGE_INDEX', '模块知识索引格式无效');
  const modules = []; const entries = []; const seenIds = new Set();
  for (const item of index.modules) {
    if (!item || typeof item.code !== 'string' || typeof item.pack !== 'string') throw new CliError('INVALID_KNOWLEDGE_INDEX', '知识索引模块项缺少 code/pack');
    const file = path.join(KNOWLEDGE_ROOT, item.pack);
    if (!fs.existsSync(file)) throw new CliError('KNOWLEDGE_MISSING', `知识包缺失: ${item.pack}`);
    const pack = parseYaml(fs.readFileSync(file, 'utf8'));
    if (!pack || pack.schemaVersion !== 1 || pack.language !== 'zh-CN' || !pack.module || pack.module.code !== item.code || !Array.isArray(pack.entries)) throw new CliError('INVALID_KNOWLEDGE_PACK', `知识包格式无效: ${item.pack}`);
    const modEntries = []; const mod = { code: pack.module.code, name: pack.module.name || item.name, nameEn: pack.module.nameEn || item.nameEn || '', aliases: Array.isArray(pack.module.aliases) ? pack.module.aliases : [], relatedModules: Array.isArray(pack.module.relatedModules) ? pack.module.relatedModules : [], file: item.pack, entries: modEntries };
    for (const e of pack.entries) {
      if (!e || typeof e.id !== 'string' || typeof e.title !== 'string' || typeof e.summary !== 'string' || !Array.isArray(e.bullets) || e.bullets.length === 0) throw new CliError('INVALID_KNOWLEDGE_PACK', `知识条目字段不完整: ${item.pack} / ${e && e.id}`);
      if (seenIds.has(e.id)) throw new CliError('DUPLICATE_KNOWLEDGE_ID', `知识条目 ID 重复: ${e.id}`); seenIds.add(e.id);
      const entry = { ...e, tags: Array.isArray(e.tags) ? e.tags : [], bullets: e.bullets.map(String), caveats: e.caveats || '', relatedModules: Array.isArray(e.relatedModules) ? e.relatedModules : [], module: mod.code, moduleName: mod.name, packFile: item.pack }; entries.push(entry); modEntries.push(entry);
    }
    modules.push(mod);
  }
  const codeSet = new Set(modules.map((m) => m.code));
  for (const e of entries) { e.relatedModules = e.relatedModules.filter((c) => codeSet.has(c)); }
  return { index, modules, entries };
}

export function knowledgePackDigest(kb = loadKnowledgeModules()) {
  const h = crypto.createHash('sha256');
  h.update(fs.readFileSync(path.join(KNOWLEDGE_ROOT, 'index.yaml')));
  for (const mod of kb.modules) h.update(fs.readFileSync(path.join(KNOWLEDGE_ROOT, mod.file)));
  return h.digest('hex');
}

function normalizeText(text) { return String(text || '').normalize('NFKC').toLowerCase(); }
function stripStopZh(text) { let s = text; const sorted = [...STOP_WORDS_ZH].sort((a, b) => b.length - a.length); for (const w of sorted) s = s.split(w).join(' '); return s; }
function hanFeatures(text) {
  const cleaned = stripStopZh(normalizeText(text)); const runs = cleaned.match(/\p{Script=Han}+/gu) || []; const out = [];
  for (const run of runs) { const chars = [...run]; if (chars.length < 2) continue; for (let i = 0; i < chars.length - 1; i++) out.push(chars[i] + chars[i + 1]); }
  return out;
}
function asciiFeatures(text) { const tokens = normalizeText(text).match(/[a-z0-9][a-z0-9_\/.-]*/g) || []; return tokens.filter((t) => t.length >= 2 && !STOP_WORDS_EN.has(t)); }
function featuresOf(text) { return [...asciiFeatures(text), ...hanFeatures(text)]; }
function countMap(tokens) { const m = new Map(); for (const t of tokens) m.set(t, (m.get(t) || 0) + 1); return m; }

const FIELD_WEIGHTS = [ ['title', 4], ['tags', 3], ['summary', 2], ['bullets', 1.5], ['caveats', 1] ];
function buildFeatureIndex(entries) {
  const df = new Map(); const docs = [];
  for (const e of entries) {
    const fields = { title: [e.title], tags: e.tags, summary: [e.summary], bullets: e.bullets, caveats: [e.caveats || ''] };
    const weights = new Map();
    for (const [field, weight] of FIELD_WEIGHTS) {
      const counts = countMap(featuresOf((fields[field] || []).join(' ')));
      for (const [feature, count] of counts) { const w = weight * (1 + 0.12 * Math.min(count - 1, 3)); if (w > (weights.get(feature) || 0)) weights.set(feature, w); }
    }
    for (const feature of weights.keys()) df.set(feature, (df.get(feature) || 0) + 1);
    docs.push({ entry: e, weights });
  }
  return { docs, df };
}

function mentionedModules(kb, query) {
  const q = normalizeText(query); const mentioned = new Set();
  for (const mod of kb.modules) {
    for (const alias of [mod.code, mod.name, ...mod.aliases]) { const a = normalizeText(String(alias || '').trim()); if (!a) continue; if (/^[a-z0-9]+$/.test(a)) { if (new RegExp(`(^|[^a-z0-9])${a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`, 'i').test(q)) { mentioned.add(mod.code); break; } } else if (q.includes(a)) { mentioned.add(mod.code); break; } }
  }
  return mentioned;
}

function detectOutOfScope(kb, query) {
  const q = normalizeText(query); const found = [];
  for (const item of kb.index.outOfScopeModules || []) {
    const code = String(item.code || ''); const name = String(item.name || ''); let hit = false;
    if (code && new RegExp(`(^|[^a-z0-9])${code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`, 'i').test(q)) hit = true;
    if (!hit && name && q.includes(normalizeText(name))) hit = true;
    if (hit) found.push({ code, name });
  }
  return found;
}

export function searchKnowledge(question, { modules: moduleFilter = [], top = 5 } = {}) {
  const q = String(question || '').trim(); if (q.length < 2) throw new CliError('INVALID_QUESTION', '问题至少需要 2 个字符'); if (q.length > 500) throw new CliError('INVALID_QUESTION', '问题过长（最多 500 字符）；请拆分为更聚焦的问题');
  const kb = loadKnowledgeModules(); const supported = kb.modules.map((m) => m.code);
  const filter = [...new Set((Array.isArray(moduleFilter) ? moduleFilter : []).map((x) => { const up = String(x).trim().toUpperCase(); return supported.find((c) => c.toUpperCase() === up) || up; }).filter(Boolean))];
  for (const code of filter) if (!supported.includes(code)) throw new CliError('UNSUPPORTED_MODULE', `不支持的知识模块: ${code}；当前知识包覆盖 ${supported.join('/')}`);
  if (!Number.isInteger(top) || top < 1 || top > 8) throw new CliError('INVALID_TOP', 'top 必须是 1–8 的整数');
  const index = buildFeatureIndex(kb.entries); const qFeatures = [...new Set(featuresOf(q))];
  const mentioned = mentionedModules(kb, q); const outOfScope = detectOutOfScope(kb, q);
  const N = kb.entries.length;
  const scored = [];
  for (const doc of index.docs) {
    const e = doc.entry; if (filter.length && !filter.includes(e.module)) continue;
    let score = 0;
    for (const f of qFeatures) { const w = doc.weights.get(f); if (!w) continue; const idf = Math.log(1 + N / (1 + (index.df.get(f) || 1))); score += idf * w; }
    const qn = normalizeText(q); let tagBoost = 0;
    for (const tag of e.tags) { const tg = normalizeText(String(tag)); if (tg.length >= 2 && tg.length <= 18 && qn.includes(tg)) { tagBoost += 2.2; if (tagBoost >= 6.6) break; } }
    score += tagBoost;
    if (!filter.length) { for (const code of mentioned) { if (e.module === code) score += 3.0; else if (e.module === 'CROSS' && e.relatedModules.includes(code)) score += 1.3; } }
    if (score > 0) scored.push({ entry: e, score: Math.round(score * 100) / 100 });
  }
  scored.sort((a, b) => b.score - a.score || a.entry.module.localeCompare(b.entry.module) || a.entry.id.localeCompare(b.entry.id));
  const topScore = scored[0]?.score || 0; const MIN_SCORE = 1.8;
  const suppressForOutOfScope = outOfScope.length > 0 && mentioned.size === 0;
  const kept = topScore >= MIN_SCORE && !suppressForOutOfScope ? scored.slice(0, top) : [];
  const noHitReason = kept.length === 0 ? (outOfScope.length > 0 && mentioned.size === 0 ? 'OUT_OF_SCOPE_ONLY' : 'NO_RELEVANT_KNOWLEDGE') : null;
  const hits = kept.map((x) => ({ id: x.entry.id, module: x.entry.module, moduleName: x.entry.moduleName, category: x.entry.category, title: x.entry.title, summary: x.entry.summary, bullets: x.entry.bullets, caveats: x.entry.caveats, tags: x.entry.tags, relatedModules: x.entry.relatedModules, packFile: x.entry.packFile, score: x.score }));
  const matchedModules = [...new Set(hits.map((h) => h.module))];
  return { question: q, moduleFilter: filter, mentionedModules: [...mentioned], outOfScopeMentions: [...new Set(outOfScope.map((x) => x.code))], hits, topScore, noHitReason, matchedModules, supportedModules: supported, modulesInfo: kb.modules.map((m) => ({ code: m.code, name: m.name, entryCount: m.entries.length })), totalEntries: N, digest: knowledgePackDigest(kb) };
}

export function buildConsultReport(search, { t, id, generatedAt }) {
  const hitCount = search.hits.length; const top = search.hits[0] || null;
  const supported = search.modulesInfo.filter((m) => m.code !== 'CROSS'); const cross = search.modulesInfo.find((m) => m.code === 'CROSS');
  const supportedText = [...supported.map((m) => `${m.code} ${m.name}`), ...(cross ? [`${cross.code} ${cross.name}`] : [])].join('、');
  const categoryLabel = (c) => t(`consult.categories.${c}`);
  const tone = hitCount > 0 ? 'neutral' : 'amber';
  const verdict = hitCount > 0 ? t('consult.verdict.hit', { count: hitCount, modules: search.matchedModules.join('、') }) : t('consult.verdict.miss');
  const scopeLine = search.moduleFilter.length ? t('consult.question.scopeFiltered', { modules: search.moduleFilter.join('、') }) : t('consult.question.scopeAll');
  const outOfScopeLine = search.outOfScopeMentions.length ? t(search.hits.length ? 'consult.question.outOfScope' : 'consult.question.outOfScopeMiss', { items: search.outOfScopeMentions.join('、') }) : '';
  const outOfScopeCoverageLine = search.outOfScopeMentions.length ? t(search.hits.length ? 'consult.question.outOfScope' : 'consult.coverage.outOfScopeMiss', { items: search.outOfScopeMentions.join('、') }) : '';
  const questionParagraphs = [t('consult.question.display', { question: search.question }), scopeLine, t('consult.question.mode')]; if (outOfScopeLine) questionParagraphs.push(outOfScopeLine);
  const hitItems = search.hits.map((h) => ({ title: `${h.id} · ${h.title}`, badge: categoryLabel(h.category), tone: CATEGORY_TONES[h.category] || 'gray', body: h.summary, bullets: [...h.bullets, ...(h.caveats ? [`${t('consult.caveatPrefix')}${h.caveats}`] : [])], meta: [{ label: t('consult.meta.module'), value: `${h.module} ${h.moduleName}` }, { label: t('consult.meta.tags'), value: h.tags.join('、') || '—' }, ...(h.relatedModules.length ? [{ label: t('consult.meta.related'), value: h.relatedModules.join('、') }] : [])] }));
  const supportedLine = t('consult.coverage.supported', { modules: supportedText, entries: search.totalEntries });
  const coverageParagraphs = [supportedLine, ...(outOfScopeCoverageLine ? [outOfScopeCoverageLine] : []), t('consult.coverage.scopeNote'), t('consult.coverage.limit')];
  const categories = [...new Set(search.hits.map((h) => h.category))];
  return {
    schemaVersion: 1, kind: 'consult', id, language: 'zh-CN', generatedAt,
    title: t('consult.reportTitle'), subtitle: t('consult.subtitle'), verdict, tone,
    summary: hitCount > 0 ? t('consult.summary.hit', { count: hitCount, top: top.id }) : t('consult.summary.miss', { supported: supportedText }),
    kpis: [
      { label: t('consult.kpis.hits'), value: String(hitCount), note: t('consult.kpis.hitsNote') },
      { label: t('consult.kpis.modules'), value: String(search.matchedModules.length), note: search.matchedModules.join('、') || '—' },
      { label: t('consult.kpis.categories'), value: String(categories.length), note: categories.map(categoryLabel).join('、') || '—' },
      { label: t('consult.kpis.corpus'), value: String(search.totalEntries), note: t('consult.kpis.corpusNote') },
    ],
    sections: [
      { id: 'question', kind: 'paragraph', title: t('consult.sections.question.title'), description: t('consult.sections.question.description'), paragraphs: questionParagraphs },
      { id: 'hits', kind: 'list', title: t('consult.sections.hits.title'), description: t('consult.sections.hits.description'), emptyText: t('consult.sections.hits.empty'), items: hitItems },
      { id: 'coverage', kind: 'paragraph', title: t('consult.sections.coverage.title'), description: t('consult.sections.coverage.description'), paragraphs: coverageParagraphs },
    ],
    notices: [t('consult.notices.retrieval'), t('consult.notices.version'), t('consult.notices.citation'), t('consult.notices.readOnly')],
    resultSummary: { hitCount, topIds: search.hits.map((h) => h.id), topScore: search.topScore, noHitReason: search.noHitReason, matchedModules: search.matchedModules, mentionedModules: search.mentionedModules, outOfScopeMentions: search.outOfScopeMentions, categories, moduleFilter: search.moduleFilter, supportedModules: search.supportedModules, corpusEntries: search.totalEntries, knowledgeDigest: search.digest, tone },
    knowledgeHits: search.hits,
    snapshot: { id: `KB-${search.digest.slice(0, 12)}`, synthetic: false, capturedAt: generatedAt, source: t('consult.snapshot.source'), system: t('consult.snapshot.system'), sha256: search.digest },
    moduleEntries: search.modulesInfo,
  };
}
