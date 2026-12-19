import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createRun } from './evidence.mjs';
import { ensureDir, relativePosix, writeJsonAtomic, writeTextAtomic } from './fsutil.mjs';
import { createTranslator } from './i18n.mjs';
import { buildConsultReport, searchKnowledge } from './consult.mjs';
import { CliError } from './report-cli.mjs';
import { REPORT_VERSION, renderReportHtml, renderReportMarkdown } from './report-render.mjs';
import { loadProjectConfig, resolveArtifactsDir, resolveRoot } from './workspace.mjs';

function errorInfo(error) { if (error instanceof CliError) return { code: error.code, message: error.message }; const message = error instanceof Error ? error.message : String(error); const m = /^([A-Z][A-Z0-9_]+):\s*(.+)$/s.exec(message); return m ? { code: m[1], message: m[2] } : { code: 'INTERNAL_ERROR', message }; }
function stamp(d = new Date()) { const p = (n, w = 2) => String(n).padStart(w, '0'); return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`; }

export function runConsultCli(argv) {
  let run = null;
  try {
    let values; try { ({ values } = parseArgs({ args: argv, options: { question: { type: 'string' }, module: { type: 'string' }, top: { type: 'string' }, id: { type: 'string' }, root: { type: 'string' } }, allowPositionals: false })); } catch (error) { throw new CliError('INVALID_ARGUMENTS', error.message); }
    const root = resolveRoot(values.root); const config = loadProjectConfig(root); if (!config) throw new CliError('NOT_INITIALIZED', '尚未初始化项目配置，请先运行 sap-setup init');
    const language = config.language || 'zh-CN'; let t; try { t = createTranslator(language); } catch (error) { throw new CliError('UNSUPPORTED_LANGUAGE', error.message); }
    const question = String(values.question || '').trim(); if (!question) throw new CliError('INVALID_ARGUMENTS', '必须使用 --question "<问题>" 提供咨询问题');
    const filters = values.module ? values.module.split(',').map((x) => x.trim()).filter(Boolean) : [];
    const top = values.top === undefined ? 5 : Number(values.top); if (!Number.isInteger(top) || top < 1 || top > 8) throw new CliError('INVALID_TOP', '--top 必须是 1–8 的整数');
    const generatedAt = new Date().toISOString(); const id = values.id ? String(values.id).trim() : `Q-${stamp()}`;
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$/.test(id)) throw new CliError('INVALID_ID', '--id 需为 2–64 位字母、数字、点、下划线或连字符');
    const search = searchKnowledge(question, { modules: filters, top });
    const report = buildConsultReport(search, { t, id, generatedAt }); report.id = id; report.language = language;
    const artifactsDir = resolveArtifactsDir(root, config); const outDir = path.join(artifactsDir, 'consult', id); const baseName = `${id}-brief-${language}`;
    const htmlPath = path.join(outDir, `${baseName}.html`); const markdownPath = path.join(outDir, `${baseName}.md`); const jsonPath = path.join(outDir, `${baseName}.json`);
    const warnings = search.hits.length === 0 ? ['NO_KNOWLEDGE_HIT'] : [];
    run = createRun(root, 'sap-consult', { stage: 'realize', trigger: 'skill', inputs: { consultationId: id, question, moduleFilter: search.moduleFilter, top, knowledgeDigest: search.digest } });
    ensureDir(outDir);
    writeTextAtomic(htmlPath, renderReportHtml(report, t, { generatedAt, version: REPORT_VERSION }));
    writeTextAtomic(markdownPath, renderReportMarkdown(report, t, { generatedAt, version: REPORT_VERSION }));
    writeJsonAtomic(jsonPath, report);
    const outputs = [{ type: 'consult-brief-html', path: relativePosix(root, htmlPath) }, { type: 'consult-brief-json', path: relativePosix(root, jsonPath) }, { type: 'consult-brief-markdown', path: relativePosix(root, markdownPath) }];
    run.record('knowledge-search', { status: 'observed', detail: { question, moduleFilter: search.moduleFilter, hitCount: search.hits.length, topIds: search.hits.map((h) => h.id), topScore: search.topScore, outOfScopeMentions: search.outOfScopeMentions, knowledgeDigest: search.digest } });
    run.record('consult-brief-rendered', { status: search.hits.length ? 'observed' : 'unavailable', detail: { consultationId: id, verdict: report.verdict, tone: report.tone, resultSummary: report.resultSummary } });
    const finalRun = run.finish({ status: 'completed', summary: { consultationId: id, verdict: report.verdict, hitCount: search.hits.length, matchedModules: search.matchedModules, outOfScopeMentions: search.outOfScopeMentions, warnings }, outputs, warnings });
    const payload = { ok: true, skill: 'sap-consult', consultationId: id, question, hitCount: search.hits.length, matchedModules: search.matchedModules, outOfScopeMentions: search.outOfScopeMentions, topHits: search.hits.map((h) => ({ id: h.id, module: h.module, category: h.category, title: h.title, score: h.score })), warnings, resultSummary: report.resultSummary, htmlPath: relativePosix(root, htmlPath), markdownPath: relativePosix(root, markdownPath), jsonPath: relativePosix(root, jsonPath), runId: finalRun.id };
    process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
  } catch (error) {
    if (run) { try { run.fail(error); } catch { /* 保留原始错误 */ } }
    const info = errorInfo(error); process.stderr.write(`${JSON.stringify({ ok: false, error: info })}\n`); process.exitCode = error instanceof CliError || info.code !== 'INTERNAL_ERROR' ? 1 : 2;
  }
}
