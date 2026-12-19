#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createTranslator, listLanguages, SAP_ROOT } from '../../../sap/toolkit/lib/i18n.mjs';
import { createRun } from '../../../sap/toolkit/lib/evidence.mjs';
import { ensureDir, readDataFile, readJsonIfExists, relativePosix, writeJsonAtomic, writeTextAtomic, writeYamlAtomic } from '../../../sap/toolkit/lib/fsutil.mjs';
import { bindingsPath, loadBindingsIfExists, loadProjectConfig, projectConfigPath, resolveRoot, writeProjectConfig, resolveArtifactsDir } from '../../../sap/toolkit/lib/workspace.mjs';
import { parseYaml, stringifyYaml } from '../../../sap/toolkit/lib/yaml.mjs';

const STATUSES = ['bound', 'partial', 'candidate', 'unavailable'];
const BINDING_KINDS = ['host-tool', 'connector-cli', 'file-snapshot'];
const CODE_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{1,29}$/;

class CliError extends Error { constructor(code, message, details) { super(message); this.code = code; this.details = details; } }
function fail(code, message, details) { throw new CliError(code, message, details); }

function loadRegistry() {
  const file = path.join(SAP_ROOT, 'capabilities', 'registry.yaml');
  const registry = parseYaml(fs.readFileSync(file, 'utf8'));
  if (!registry || typeof registry.capabilities !== 'object') fail('INVALID_REGISTRY', `能力注册表格式无效: ${file}`);
  return registry;
}

function buildConfig(answers) {
  if (!answers || typeof answers !== 'object' || Array.isArray(answers)) fail('INVALID_ANSWERS', '初始化答案必须是对象');
  const code = String(answers.projectCode ?? answers.project?.code ?? '').trim();
  const name = String(answers.projectName ?? answers.project?.name ?? '').trim();
  if (!CODE_RE.test(code)) fail('INVALID_CODE', 'projectCode 须为 2–30 位字母、数字、下划线或连字符，以字母或数字开头');
  if (!name) fail('INVALID_NAME', 'projectName 不能为空');
  const language = String(answers.language ?? 'zh-CN');
  const available = listLanguages();
  if (!available.includes(language)) fail('UNSUPPORTED_LANGUAGE', `当前版本仅支持语言包: ${available.join(', ')}`, { requested: language, available });
  const companions = Array.isArray(answers.companions) ? answers.companions : [];
  if (companions.length > 0) fail('UNSUPPORTED_COMPANIONS', '双语伴随版本将在后续阶段提供；当前请将 companions 留空');
  const countries = Array.isArray(answers.businessCountries) ? answers.businessCountries.map((c) => String(c).trim().toUpperCase()).filter(Boolean) : [];
  if (countries.some((c) => !/^[A-Z]{2,4}$/.test(c))) fail('INVALID_COUNTRY', 'businessCountries 须为 2–4 位大写地区代码（如 CN、DE、EU）');
  const modules = [...new Set((Array.isArray(answers.modules) ? answers.modules : []).map((m) => String(m).trim()).filter(Boolean))];
  if (modules.length === 0) fail('INVALID_MODULES', '至少需要一个 SAP 模块');
  const artifactsDir = String(answers.artifactsDir ?? 'sap-artifacts').replace(/\\/g, '/').replace(/\/+$/, '');
  if (!artifactsDir || path.isAbsolute(artifactsDir) || artifactsDir.split('/').includes('..') || artifactsDir === '.' || artifactsDir === '.sap-workbench' || artifactsDir.startsWith('.sap-workbench/')) fail('INVALID_ARTIFACTS_DIR', 'artifactsDir 必须是项目内的相对目录，不能指向工作区或项目外');
  return {
    schemaVersion: 1,
    project: { code, name },
    language,
    companions: [],
    businessCountries: countries,
    industry: String(answers.industry ?? '').trim(),
    modules,
    artifactsDir,
    createdAt: new Date().toISOString()
  };
}

function validateProbeInput(input, registry) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) fail('INVALID_INPUT', '能力检查输入必须是对象');
  const host = String(input.host ?? 'unknown').trim() || 'unknown';
  const toolsInspected = input.toolsInspected === true;
  const declared = input.capabilities && typeof input.capabilities === 'object' ? input.capabilities : {};
  for (const id of Object.keys(declared)) if (!(id in registry.capabilities)) fail('UNKNOWN_CAPABILITY', `能力注册表中不存在: ${id}`, { capability: id });
  const evaluated = {};
  for (const [id, def] of Object.entries(registry.capabilities)) {
    const raw = declared[id] || {};
    const status = String(raw.status ?? 'unavailable');
    if (!STATUSES.includes(status)) fail('INVALID_STATUS', `${id}: status 须为 ${STATUSES.join('/')}`);
    const reason = String(raw.reason ?? (toolsInspected ? '当前会话未发现提供该能力的工具或连接器' : '未探测')).trim();
    let binding = null;
    if (status === 'bound' || status === 'partial') {
      const b = raw.binding;
      if (!b || typeof b !== 'object') fail('MISSING_BINDING', `${id}: 状态 ${status} 必须提供 binding`);
      if (!BINDING_KINDS.includes(b.kind)) fail('INVALID_BINDING', `${id}: binding.kind 须为 ${BINDING_KINDS.join('/')}`);
      if (!b.tool && !b.command && !b.path) fail('INVALID_BINDING', `${id}: binding 至少需要 tool / command / path 之一`);
      binding = { kind: b.kind, ...(b.tool ? { tool: String(b.tool) } : {}), ...(b.command ? { command: String(b.command) } : {}), ...(b.path ? { path: String(b.path) } : {}), ...(b.notes ? { notes: String(b.notes) } : {}) };
    }
    evaluated[id] = { id, name: def.name, description: def.description, effect: def.effect, status, reason, ...(binding ? { binding } : {}) };
  }
  return { host, toolsInspected, summary: String(input.summary ?? '').trim(), evaluated };
}

function mdCell(value) { return String(value ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' '); }

function renderCapabilityMarkdown({ t, config, report, artifactsDir }) {
  const lines = [];
  lines.push(`# ${t('setup.reportTitle')}`, '');
  lines.push(`- ${t('setup.projectCode')}: ${config.project.code}`);
  lines.push(`- ${t('setup.projectName')}: ${config.project.name}`);
  lines.push(`- ${t('setup.host')}: ${report.host}`);
  lines.push(`- ${t('setup.inspectedAt')}: ${report.inspectedAt}`);
  lines.push(`- ${t('setup.generatedAt')}: ${report.generatedAt}`, '');
  lines.push(`## ${t('setup.summary')}`, '', report.summary || '未发现可用的 SAP 连接器工具；已完成本地项目初始化。', '');
  lines.push(`## ${t('setup.capabilitiesTitle')}`, '');
  if (report.capabilities.length === 0) lines.push(t('setup.capabilitiesEmpty'));
  else {
    lines.push(`| ${t('setup.capability')} | ${t('setup.status')} | ${t('setup.reason')} |`, '| --- | --- | --- |');
    for (const cap of report.capabilities) {
      lines.push(`| \`${mdCell(cap.id)}\` — ${mdCell(cap.name)} | ${mdCell(cap.statusLabel)} | ${mdCell(cap.reason)} |`);
    }
  }
  lines.push('', `## ${t('setup.nextSteps')}`, '');
  const missing = report.capabilities.filter((c) => c.status !== 'bound').length;
  lines.push(missing > 0 ? `- ${t('setup.nextStepsMissing')}` : `- ${t('setup.nextStepsNone')}`);
  if (missing > 0) lines.push(`- ${t('setup.onlineProbeNote')}`);
  lines.push('', `## ${t('setup.boundary')}`, '', t('setup.boundaryText'), '');
  lines.push(`> ${t('setup.evidenceRun')}: \`.sap-workbench/runs/${report.runId}/run.json\``, '');
  return lines.join('\n');
}

function cmdInit(args) {
  if (!args.answers) fail('MISSING_ARGUMENT', '缺少 --answers <file>');
  const root = resolveRoot(args.root);
  if (fs.existsSync(projectConfigPath(root))) fail('ALREADY_INITIALIZED', '项目已初始化（存在 .sap-workbench/project.yaml）；如需查看请运行 check，本版本不覆盖已有配置');
  const answers = readDataFile(path.resolve(args.answers));
  const config = buildConfig(answers);
  const t = createTranslator(config.language);
  const run = createRun(root, 'sap-setup', { stage: 'prepare', trigger: 'skill', inputs: { action: 'init', answers: path.basename(String(args.answers)) } });
  try {
    const file = writeProjectConfig(root, config);
    ensureDir(resolveArtifactsDir(root, config));
    const outputs = [file];
    run.record('decision', { status: 'observed', detail: { action: 'project-config-created', projectCode: config.project.code, language: config.language, modules: config.modules } });
    const summary = {
      ok: true, action: 'init', projectCode: config.project.code, projectName: config.project.name,
      language: config.language, modules: config.modules, artifactsDir: config.artifactsDir,
      configPath: relativePosix(root, file), runId: run.id, next: '运行 check 或 record 完成能力检查并生成能力报告。'
    };
    run.finish({ status: 'completed', summary, outputs: [relativePosix(root, file)] });
    return summary;
  } catch (err) { run.fail(err); throw err; }
}

function cmdRecord(args) {
  if (!args.input) fail('MISSING_ARGUMENT', '缺少 --input <file>');
  const root = resolveRoot(args.root);
  const config = loadProjectConfig(root);
  if (!config) fail('NOT_INITIALIZED', '尚未初始化项目配置，请先运行 sap-setup init');
  const t = createTranslator(config.language);
  const registry = loadRegistry();
  const input = readDataFile(path.resolve(args.input));
  const probe = validateProbeInput(input, registry);
  const artifactsDir = resolveArtifactsDir(root, config);
  const reportDir = path.join(artifactsDir, 'setup');
  ensureDir(reportDir);
  const run = createRun(root, 'sap-setup', { stage: 'prepare', trigger: 'skill', inputs: { action: 'record', host: probe.host, toolsInspected: probe.toolsInspected } });
  try {
    const inspectedAt = new Date().toISOString();
    const checkedAt = new Date().toISOString();
    const bindings = {};
    const statusMap = {};
    const capabilities = [];
    for (const cap of Object.values(probe.evaluated)) {
      statusMap[cap.id] = { status: cap.status, reason: cap.reason, ...(cap.binding ? { binding: cap.binding } : {}) };
      if (cap.binding) bindings[cap.id] = cap.binding;
      capabilities.push({ ...cap, statusLabel: t(`setup.statusLabels.${cap.status}`) });
    }
    const bindingDoc = {
      schemaVersion: 1, host: probe.host, toolsInspected: probe.toolsInspected, inspectedAt,
      bindings, status: statusMap
    };
    const bindingFile = bindingsPath(root);
    ensureDir(path.dirname(bindingFile));
    writeYamlAtomic(bindingFile, bindingDoc);
    const counts = { bound: 0, partial: 0, candidate: 0, unavailable: 0 };
    for (const cap of capabilities) counts[cap.status] += 1;
    const report = {
      schemaVersion: 1, generatedAt: checkedAt, inspectedAt, runId: run.id, kind: 'capability-report',
      project: { code: config.project.code, name: config.project.name, language: config.language },
      host: probe.host, toolsInspected: probe.toolsInspected, summary: probe.summary,
      capabilities, counts, boundary: 'read-only inspection; no SAP write, no connector install, no credential stored'
    };
    const reportJson = path.join(reportDir, 'capability-report.json');
    const reportMd = path.join(reportDir, 'capability-report.md');
    writeJsonAtomic(reportJson, report);
    writeTextAtomic(reportMd, renderCapabilityMarkdown({ t, config, report, artifactsDir }));
    run.record('probe-result', { status: 'observed', detail: { host: probe.host, toolsInspected: probe.toolsInspected, counts } });
    for (const cap of capabilities) run.record('capability-status', { status: cap.status === 'unavailable' ? 'incomplete' : 'observed', detail: { capability: cap.id, status: cap.status, reason: cap.reason } });
    const summary = {
      ok: true, action: 'record', projectCode: config.project.code, host: probe.host, toolsInspected: probe.toolsInspected,
      counts, bindings: relativePosix(root, bindingFile), reportJson: relativePosix(root, reportJson), reportMarkdown: relativePosix(root, reportMd), runId: run.id,
      next: counts.bound === capabilities.length && capabilities.length > 0 ? '能力已就绪，可继续项目工作。' : '按报告下一步在宿主或连接器中配置 SAP 工具后重新运行 sap-setup。'
    };
    run.finish({ status: 'completed', summary, outputs: [relativePosix(root, bindingFile), relativePosix(root, reportJson), relativePosix(root, reportMd)] });
    return summary;
  } catch (err) { run.fail(err); throw err; }
}

function cmdCheck(args) {
  const root = resolveRoot(args.root);
  const config = loadProjectConfig(root);
  if (!config) fail('NOT_INITIALIZED', '尚未初始化项目配置，请先运行 sap-setup init');
  const registry = loadRegistry();
  const bindings = loadBindingsIfExists(root);
  const artifactsDir = resolveArtifactsDir(root, config);
  const reportPath = path.join(artifactsDir, 'setup', 'capability-report.json');
  const report = readJsonIfExists(reportPath);
  const warnings = [];
  if (!bindings) warnings.push('尚未记录本机能力绑定；请运行 sap-setup 的检查流程。');
  const statuses = {};
  for (const id of Object.keys(registry.capabilities || {})) {
    statuses[id] = bindings?.status?.[id]?.status || 'unavailable';
  }
  return {
    ok: true, initialized: true, projectCode: config.project?.code, projectName: config.project?.name,
    language: config.language, modules: config.modules, businessCountries: config.businessCountries || [], industry: config.industry || '',
    artifactsDir: config.artifactsDir || 'sap-artifacts', configPath: relativePosix(root, projectConfigPath(root)),
    bindingsPath: bindings ? relativePosix(root, bindingsPath(root)) : null,
    host: bindings?.host || null, toolsInspected: bindings?.toolsInspected ?? null, capabilityStatus: statuses,
    reportPath: report ? relativePosix(root, reportPath) : null, warnings
  };
}

function main() {
  let parsed;
  try { parsed = parseArgs({ options: { answers: { type: 'string' }, input: { type: 'string' }, root: { type: 'string' } }, allowPositionals: true }); }
  catch (err) { fail('INVALID_ARGUMENTS', err.message); }
  const command = parsed.positionals[0];
  let result;
  if (command === 'init') result = cmdInit(parsed.values);
  else if (command === 'record') result = cmdRecord(parsed.values);
  else if (command === 'check') result = cmdCheck(parsed.values);
  else fail('UNKNOWN_COMMAND', `用法: sap-setup.mjs <init|record|check> [--answers file | --input file] [--root dir]`);
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
}

try { main(); } catch (err) {
  const payload = { ok: false, error: { code: err.code || 'UNEXPECTED_ERROR', message: err.message, ...(err.details ? { details: err.details } : {}) } };
  process.stderr.write(`${JSON.stringify(payload, null, 2)}\n`);
  process.exitCode = err.code ? 1 : 2;
}
