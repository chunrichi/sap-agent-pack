#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { createTranslator, listLanguages } from '../../../sap/toolkit/lib/i18n.mjs';
import { createRun } from '../../../sap/toolkit/lib/evidence.mjs';
import { ensureDir, isIsoDate, readDataFile, readJsonIfExists, relativePosix, todayLocal, writeJsonAtomic, writeTextAtomic } from '../../../sap/toolkit/lib/fsutil.mjs';
import { readYamlFile } from '../../../sap/toolkit/lib/fsutil.mjs';
import { createProjectModel, summarizeProject, validateProjectModel } from '../../../sap/toolkit/lib/project-model.mjs';
import { renderDashboardHtml, renderPortfolioHtml } from '../../../sap/toolkit/lib/project-render.mjs';
import { loadProjectConfig, resolveArtifactsDir, resolveRoot } from '../../../sap/toolkit/lib/workspace.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SKILL_ROOT = path.resolve(HERE, '..');
const CODE_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{1,29}$/;

class CliError extends Error { constructor(code, message, details) { super(message); this.code = code; this.details = details; } }
function fail(code, message, details) { throw new CliError(code, message, details); }

function getContext(args) {
  const root = resolveRoot(args.root);
  const config = loadProjectConfig(root);
  if (!config) fail('NOT_INITIALIZED', '尚未初始化项目配置；请先按 sap-setup 技能完成初始化。');
  const language = String(config.language || 'zh-CN');
  if (!listLanguages().includes(language)) fail('UNSUPPORTED_LANGUAGE', `当前版本没有 ${language} 语言包；可用: ${listLanguages().join(', ')}`);
  const t = createTranslator(language);
  const artifactsDir = resolveArtifactsDir(root, config);
  const projectsDir = path.join(artifactsDir, 'projects');
  return { root, config, language, t, artifactsDir, projectsDir };
}

function pathsFor(ctx, code) {
  if (!CODE_RE.test(String(code || ''))) fail('INVALID_CODE', `项目代码无效: ${code || '(空)'}`);
  const dir = path.join(ctx.projectsDir, code);
  return {
    dir,
    model: path.join(dir, `${code}-project.json`),
    dashboard: path.join(dir, `${code}-dashboard-${ctx.language}.html`),
    portfolio: path.join(ctx.projectsDir, `portfolio-${ctx.language}.html`)
  };
}

function resolveAsOf(args) {
  const asOf = args.asOf ? String(args.asOf) : todayLocal();
  if (!isIsoDate(asOf)) fail('INVALID_AS_OF', '--as-of 须为有效 YYYY-MM-DD');
  return asOf;
}

function loadTemplates(ctx) {
  const file = path.join(SKILL_ROOT, 'assets', 'templates', `${ctx.language}.yaml`);
  if (!fs.existsSync(file)) fail('MISSING_TEMPLATE', `缺少 ${ctx.language} 项目模板: ${file}`);
  return readYamlFile(file);
}

function publicSummary(s) {
  return {
    health: s.health, healthReasons: s.healthReasons, progress: s.progress,
    passedMilestones: s.passedMilestones, totalMilestones: s.totalMilestones,
    nextMilestone: s.nextMilestone ? { id: s.nextMilestone.id, label: s.nextMilestone.label, baseDate: s.nextMilestone.baseDate } : null,
    overdueMilestones: s.overdueMilestones, daysToGoLive: s.daysToGoLive, teamCount: s.teamCount,
    leafTaskCount: s.leafCount, unassignedTasks: s.unassignedCount,
    wricefCount: s.wricefCount, wricefByKind: s.wricefByKind,
    openRisks: s.openRisks, highOpenRisks: s.highOpenRisks, openDecisions: s.openDecisions
  };
}

function formatErrors(errors) { return errors.map((e) => `${e.path} [${e.code}] ${e.message}`).join('; '); }

function listProjectModels(ctx) {
  if (!fs.existsSync(ctx.projectsDir)) return [];
  const entries = [];
  for (const d of fs.readdirSync(ctx.projectsDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (!d.isDirectory() || !CODE_RE.test(d.name)) continue;
    const modelPath = path.join(ctx.projectsDir, d.name, `${d.name}-project.json`);
    if (!fs.existsSync(modelPath)) continue;
    let model;
    try { model = JSON.parse(fs.readFileSync(modelPath, 'utf8')); } catch (err) { fail('INVALID_MODEL', `无法解析项目模型 ${relativePosix(ctx.root, modelPath)}: ${err.message}`); }
    const validation = validateProjectModel(model);
    if (!validation.valid) fail('INVALID_PROJECT', `项目 ${d.name} 校验失败: ${formatErrors(validation.errors)}`, { project: d.name, errors: validation.errors });
    entries.push({ model, modelPath, code: d.name });
  }
  return entries;
}

function renderPortfolio(ctx, asOf, generatedAt) {
  const entries = listProjectModels(ctx);
  const projects = entries.map(({ model }) => ({ model, summary: summarizeProject(model, { asOf }) }));
  const file = path.join(ctx.projectsDir, `portfolio-${ctx.language}.html`);
  ensureDir(ctx.projectsDir);
  writeTextAtomic(file, renderPortfolioHtml({ projects, t: ctx.t, asOf, generatedAt }));
  return { file, projects };
}

function loadProject(ctx, args) {
  if (!args.project) fail('MISSING_ARGUMENT', '缺少 --project <CODE>');
  const paths = pathsFor(ctx, args.project);
  if (!fs.existsSync(paths.model)) fail('PROJECT_NOT_FOUND', `项目 ${args.project} 尚未初始化（缺少 ${relativePosix(ctx.root, paths.model)}）`);
  let model;
  try { model = JSON.parse(fs.readFileSync(paths.model, 'utf8')); } catch (err) { fail('INVALID_MODEL', `无法解析模型: ${err.message}`); }
  return { model, paths };
}

function renderAndWrite(ctx, model, paths, asOf, generatedAt) {
  const validation = validateProjectModel(model);
  if (!validation.valid) fail('INVALID_PROJECT', `项目模型校验失败: ${formatErrors(validation.errors)}`, { errors: validation.errors, warnings: validation.warnings });
  const summary = summarizeProject(model, { asOf });
  ensureDir(paths.dir);
  const html = renderDashboardHtml({ model, summary, t: ctx.t, asOf, generatedAt });
  writeTextAtomic(paths.dashboard, html);
  const portfolio = renderPortfolio(ctx, asOf, generatedAt);
  return { summary, validation, portfolio };
}

function printWarnings(validation) { return validation.warnings.map((w) => ({ code: w.code, message: w.message })); }

function cmdInit(args) {
  if (!args.answers) fail('MISSING_ARGUMENT', '缺少 --answers <file>');
  const ctx = getContext(args);
  const asOf = resolveAsOf(args);
  const answers = readDataFile(path.resolve(args.answers));
  const templates = loadTemplates(ctx);
  const now = new Date();
  let model;
  try { model = createProjectModel({ answers, config: ctx.config, templates, t: ctx.t, now }); }
  catch (err) { fail('INVALID_PROJECT_INPUT', err.message); }
  const paths = pathsFor(ctx, model.code);
  if (fs.existsSync(paths.model)) fail('PROJECT_EXISTS', `项目 ${model.code} 已存在（${relativePosix(ctx.root, paths.model)}）；v0.1 不覆盖已有项目，如需重新渲染请运行 build`);
  const validation = validateProjectModel(model);
  if (!validation.valid) fail('INVALID_PROJECT', `项目模型校验失败: ${formatErrors(validation.errors)}`, { errors: validation.errors, warnings: validation.warnings });
  const generatedAt = now.toISOString();
  ensureDir(paths.dir);
  writeJsonAtomic(paths.model, model);
  const run = createRun(ctx.root, 'project-dashboard', { stage: 'prepare', trigger: 'skill', inputs: { action: 'init', project: model.code, type: model.type } });
  try {
    const summary = summarizeProject(model, { asOf });
    writeTextAtomic(paths.dashboard, renderDashboardHtml({ model, summary, t: ctx.t, asOf, generatedAt }));
    const portfolio = renderPortfolio(ctx, asOf, generatedAt);
    run.record('observation', { status: 'observed', detail: { input: relativePosix(ctx.root, path.resolve(args.answers)), template: model.type, model: relativePosix(ctx.root, paths.model) } });
    run.record('validation', { status: validation.valid ? 'observed' : 'incomplete', detail: { errors: validation.errors.length, warnings: validation.warnings.length } });
    const out = {
      ok: true, action: 'init', projectCode: model.code, modelPath: relativePosix(ctx.root, paths.model),
      dashboardPath: relativePosix(ctx.root, paths.dashboard), portfolioPath: relativePosix(ctx.root, paths.portfolio),
      asOf, generatedAt, runId: run.id, warnings: printWarnings(validation), summary: publicSummary(summary),
      sequence: { projects: portfolio.projects.map((p) => ({ code: p.model.code, health: p.summary.health })) }
    };
    run.finish({ status: 'completed', summary: { ...publicSummary(summary), artifacts: [relativePosix(ctx.root, paths.model), relativePosix(ctx.root, paths.dashboard), relativePosix(ctx.root, paths.portfolio)] }, outputs: [paths.model, paths.dashboard, paths.portfolio].map((p) => relativePosix(ctx.root, p)), warnings: printWarnings(validation) });
    return out;
  } catch (err) { run.fail(err); throw err; }
}

function cmdBuild(args) {
  const ctx = getContext(args);
  const asOf = resolveAsOf(args);
  const { model, paths } = loadProject(ctx, args);
  const generatedAt = new Date().toISOString();
  const run = createRun(ctx.root, 'project-dashboard', { stage: 'prepare', trigger: 'skill', inputs: { action: 'build', project: model.code } });
  try {
    const validation = validateProjectModel(model);
    if (!validation.valid) fail('INVALID_PROJECT', `项目模型校验失败: ${formatErrors(validation.errors)}`, { errors: validation.errors, warnings: validation.warnings });
    const { summary, portfolio } = renderAndWrite(ctx, model, paths, asOf, generatedAt);
    run.record('validation', { status: 'observed', detail: { errors: 0, warnings: validation.warnings.length } });
    const out = {
      ok: true, action: 'build', projectCode: model.code, dashboardPath: relativePosix(ctx.root, paths.dashboard), portfolioPath: relativePosix(ctx.root, paths.portfolio),
      asOf, generatedAt, runId: run.id, warnings: printWarnings(validation), summary: publicSummary(summary)
    };
    run.finish({ status: 'completed', summary: out.summary, outputs: [paths.dashboard, paths.portfolio].map((p) => relativePosix(ctx.root, p)), warnings: out.warnings });
    return out;
  } catch (err) { run.fail(err); throw err; }
}

function cmdCheck(args) {
  const ctx = getContext(args);
  const { model } = loadProject(ctx, args);
  const validation = validateProjectModel(model);
  const asOf = resolveAsOf(args);
  const summary = summarizeProject(model, { asOf });
  return { ok: validation.valid, action: 'check', projectCode: model.code, valid: validation.valid, errors: validation.errors, warnings: validation.warnings, summary: publicSummary(summary), asOf };
}

function cmdPortfolio(args) {
  const ctx = getContext(args);
  const asOf = resolveAsOf(args);
  const generatedAt = new Date().toISOString();
  const run = createRun(ctx.root, 'project-dashboard', { stage: 'prepare', trigger: 'skill', inputs: { action: 'portfolio' } });
  try {
    const portfolio = renderPortfolio(ctx, asOf, generatedAt);
    const projects = portfolio.projects.map(({ model, summary }) => ({ code: model.code, name: model.name, type: model.type, health: summary.health, progress: summary.progress, passedMilestones: summary.passedMilestones, totalMilestones: summary.totalMilestones }));
    run.finish({ status: 'completed', summary: { projects }, outputs: [relativePosix(ctx.root, portfolio.file)] });
    return { ok: true, action: 'portfolio', portfolioPath: relativePosix(ctx.root, portfolio.file), asOf, generatedAt, runId: run.id, projects };
  } catch (err) { run.fail(err); throw err; }
}

function main() {
  let parsed;
  try { parsed = parseArgs({ options: { answers: { type: 'string' }, project: { type: 'string' }, root: { type: 'string' }, 'as-of': { type: 'string' } }, allowPositionals: true }); }
  catch (err) { fail('INVALID_ARGUMENTS', err.message); }
  const args = { ...parsed.values, asOf: parsed.values['as-of'] };
  const command = parsed.positionals[0];
  let out;
  if (command === 'init') out = cmdInit(args);
  else if (command === 'build') out = cmdBuild(args);
  else if (command === 'check') out = cmdCheck(args);
  else if (command === 'portfolio') out = cmdPortfolio(args);
  else fail('UNKNOWN_COMMAND', '用法: project.mjs <init|build|check|portfolio> [--project CODE] [--answers file] [--root dir] [--as-of YYYY-MM-DD]');
  process.stdout.write(`${JSON.stringify(out, null, 2)}\n`);
  if (out && out.ok === false) process.exitCode = 1;
}

try { main(); } catch (err) {
  const payload = { ok: false, error: { code: err.code || 'UNEXPECTED_ERROR', message: err.message, ...(err.details ? { details: err.details } : {}) } };
  process.stderr.write(`${JSON.stringify(payload, null, 2)}\n`);
  process.exitCode = err.code ? 1 : 2;
}
