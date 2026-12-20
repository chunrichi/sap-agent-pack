import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseYaml } from '../.agents/sap/toolkit/lib/yaml.mjs';
import { createTranslator, listLanguages, AUTHORING_ROOT } from '../.agents/sap/toolkit/lib/i18n.mjs';
import { PROJECT_TYPES, TEAM_ROLES, WBS_STATUSES, MILESTONE_STATUSES, MILESTONE_KINDS, WRICEF_KINDS, RISK_IMPACTS, RISK_STATUSES, DECISION_STATUSES } from '../.agents/sap/toolkit/lib/project-model.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

test('技能包契约：frontmatter 仅通用字段，skill.yaml 与注册表一致', () => {
  const registry = parseYaml(read('.agents/sap/capabilities/registry.yaml'));
  assert.equal(registry.schemaVersion, 1);
  assert.ok(Object.keys(registry.capabilities).length >= 1);
  for (const [id, def] of Object.entries(registry.capabilities)) {
    assert.match(id, /^(?:sap|abap)\./);
    assert.ok(def.name && def.description);
    assert.equal(def.effect, 'read');
  }
  const skillDirs = fs.readdirSync(path.join(ROOT, '.agents/skills'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
  assert.deepEqual(skillDirs, ['abap-build', 'abap-compare', 'abap-review', 'abap-test', 'abap-to-manual', 'abap-to-spec', 'adobe-build', 'adobe-preview', 'business-assist', 'cbo-inventory', 'cbo-relation-map', 'config-doc', 'cutover-readiness', 'interface-spec', 'ops-report', 'process-map', 'project-actuals', 'project-dashboard', 'role-matrix', 'sap-consult', 'sap-diagnose', 'sap-setup', 'sap-transport-check', 'smartform-build', 'smartform-preview', 'smartform-to-adobe', 'solution-docs', 'system-logic', 'uat-scenarios', 'weekly-status']);
  for (const name of skillDirs) {
    const skill = read(`.agents/skills/${name}/SKILL.md`);
    const m = skill.match(/^---\n([\s\S]*?)\n---\n/);
    assert.ok(m, `${name}: 缺少 frontmatter`);
    assert.equal(skill.split('\n').filter((line) => line === '---').length, 2, `${name}: SKILL 只应有一个 frontmatter 块（避免替换串中 $\u0060 导致重复）`);
    assert.equal((skill.match(/^name: /gm) || []).length, 1, `${name}: SKILL 只应有一个顶层 name`);
    const fm = parseYaml(m[1]);
    assert.deepEqual(Object.keys(fm).sort(), ['description', 'name']);
    assert.equal(fm.name, name);
    assert.ok(fm.description.length > 20 && fm.description.length <= 1024);
    assert.ok(skill.split('\n').length <= 500);
    assert.match(skill, /AGENT\.md/);
    assert.doesNotMatch(skill, /mcp__[a-z]/i);
    const manifest = parseYaml(read(`.agents/skills/${name}/skill.yaml`));
    assert.equal(manifest.name, name);
    assert.match(manifest.version, /^0\.8\.0$/);
    const descVersion = fm.description.match(/当前 v([0-9]+\.[0-9]+\.[0-9]+)/); if (descVersion) assert.equal(descVersion[1], manifest.version, `${name}: description 版本与 skill.yaml 一致`);
    const titleVersion = (skill.match(/^# .*?（[^\n]*?v([0-9]+\.[0-9]+\.[0-9]+)/m) || [])[1]; assert.equal(titleVersion, manifest.version, `${name}: 标题版本与 skill.yaml 一致`);
    assert.ok(manifest.summary.length > 0 && manifest.produces.length > 0);
    for (const cap of [...(manifest.capabilities?.required || []), ...(manifest.capabilities?.optional || [])]) {
      assert.ok(cap in registry.capabilities, `${name}: 未注册能力 ${cap}`);
    }
  }
});

test('语言包：仅 zh-CN 已交付，直接引用的词条全部存在', () => {
  assert.deepEqual(listLanguages(), ['zh-CN']);
  const t = createTranslator('zh-CN');
  const sources = ['.agents/sap/toolkit/lib/project-render.mjs', '.agents/skills/sap-setup/scripts/sap-setup.mjs'];
  for (const file of fs.readdirSync(path.join(ROOT, '.agents/sap/toolkit/lib'))) {
    if (file.endsWith('.mjs')) sources.push(`.agents/sap/toolkit/lib/${file}`);
  }
  const keys = new Set();
  for (const file of sources) {
    const src = read(file);
    for (const m of src.matchAll(/\bt\('([^']+)'/g)) keys.add(m[1]);
    for (const m of src.matchAll(/label\(t, '([^']+)'/g)) keys.add(m[1]);
  }
  assert.ok(keys.size > 40);
  for (const key of keys) assert.equal(t.has(key), true, `缺少语言键: ${key}`);
  for (const type of PROJECT_TYPES) assert.equal(t.has(`projectDashboard.types.${type}`), true);
  for (const role of TEAM_ROLES) assert.equal(t.has(`projectDashboard.roles.${role}`), true);
  for (const kind of MILESTONE_KINDS) assert.equal(t.has(`projectDashboard.milestoneKinds.${kind}`), true);
  for (const kind of WRICEF_KINDS) assert.equal(t.has(`projectDashboard.wricefKinds.${kind}`), true);
  for (const s of MILESTONE_STATUSES) assert.equal(t.has(`projectDashboard.status.milestones.${s}`), true);
  for (const s of WBS_STATUSES) assert.equal(t.has(`projectDashboard.status.wbs.${s}`), true);
  for (const s of RISK_STATUSES) assert.equal(t.has(`projectDashboard.status.risks.${s}`), true);
  for (const s of DECISION_STATUSES) assert.equal(t.has(`projectDashboard.status.decisions.${s}`), true);
  for (const s of RISK_IMPACTS) assert.equal(t.has(`projectDashboard.status.impact.${s}`), true);
  for (const m of ['SD', 'MM', 'PP', 'PM', 'QM', 'WM', 'EWM', 'LE', 'TM', 'TR', 'FI', 'CO', 'HCM', 'PS', 'BW', 'Ariba', 'BC']) assert.equal(t.has(`projectDashboard.modules.${m}`), true, m);
  for (const h of ['green', 'amber', 'red']) assert.equal(t.has(`projectDashboard.health.${h}`), true);
  for (const r of ['milestone_failed', 'high_risk_due', 'conditional_milestone', 'overdue_milestone', 'high_risk_open', 'decision_due']) assert.equal(t.has(`projectDashboard.health.reason.${r}`), true);
  for (const s of ['bound', 'partial', 'candidate', 'unavailable']) assert.equal(t.has(`setup.statusLabels.${s}`), true);
});

test('语言与文风资产可解析，术语表非空', () => {
  const terms = parseYaml(fs.readFileSync(path.join(AUTHORING_ROOT, 'terminology', 'zh-CN.yaml'), 'utf8'));
  assert.equal(terms.language, 'zh-CN');
  assert.ok(Object.keys(terms.terms).length >= 20);
  for (const [key, term] of Object.entries(terms.terms)) {
    assert.ok(key && term.en && term.zh, `术语不完整: ${key}`);
  }
  const style = fs.readFileSync(path.join(AUTHORING_ROOT, 'style', 'zh-CN.md'), 'utf8');
  assert.match(style, /简体中文写作规范/);
  const gate = parseYaml(read('.agents/skills/project-dashboard/assets/templates/zh-CN.yaml'));
  for (const type of PROJECT_TYPES) {
    const tpl = gate.projectTypes[type];
    assert.ok(tpl, `模板缺少 ${type}`);
    assert.ok(tpl.label && tpl.phases.length > 0 && tpl.milestones.length > 0);
    const cross = new Set((tpl.workstreams || []).map((w) => w.code));
    for (const phase of tpl.phases) {
      for (const task of phase.tasks || []) {
        if (!task.perModule) assert.ok(cross.has(task.workstream), `${type}: 未知工作流 ${task.workstream}`);
      }
    }
  }
});

test('核心文件不绑定某家宿主或具体 MCP 工具', () => {
  const files = [];
  function walk(dir) { for (const d of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, d.name); if (d.isDirectory()) walk(p); else if (/\.(md|ya?ml|mjs)$/.test(d.name)) files.push(p); } }
  walk(path.join(ROOT, '.agents'));
  for (const file of files) {
    const text = fs.readFileSync(file, 'utf8');
    if (!file.includes('_template.yaml')) {
      assert.doesNotMatch(text, /mcp__[a-z]/i, `技能/契约不应绑定具体 MCP 工具: ${path.relative(ROOT, file)}`);
    }
    if (!file.includes('/authoring/style/')) {
      assert.doesNotMatch(text, /sc4sap|superclaude|CLAUDE_PLUGIN_ROOT/i, `不应包含旧产品或宿主专属标识: ${path.relative(ROOT, file)}`);
    }
  }
});
