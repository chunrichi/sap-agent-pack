import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createTranslator } from '../.agents/sap/toolkit/lib/i18n.mjs';
import { parseYaml } from '../.agents/sap/toolkit/lib/yaml.mjs';
import {
  FORM_BUILD_VERSION, SKILLS, CONSTRUCT_BY_KIND, CONSTRUCT_CODES, ITEM_KINDS, GAP_CODES, ADOBE_TARGETS,
  PRECONDITION_CODES, ACCEPTANCE_CODES, RISK_CODES, ADOBE_GROUP_DEFS, MISSING_CAPABILITY_IDS, ADOBE_PREREQUISITE_CODES,
  FUTURE_WRITE_GATE_CODES, EXECUTION_DEFAULT, SKILL_EXECUTION_ROWS, detectWriteIntent, normalizeBuildTarget
} from '../.agents/sap/toolkit/lib/form-build.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SETUP = path.join(ROOT, '.agents/skills/sap-setup/scripts/sap-setup.mjs');
const CLIS = {
  'smartform-build': path.join(ROOT, '.agents/skills/smartform-build/scripts/smartform-build.mjs'),
  'smartform-to-adobe': path.join(ROOT, '.agents/skills/smartform-to-adobe/scripts/smartform-to-adobe.mjs'),
  'adobe-build': path.join(ROOT, '.agents/skills/adobe-build/scripts/adobe-build.mjs')
};
const LANG_FILE = path.join(ROOT, '.agents/sap/authoring/lang/zh-CN/formBuild.json');

function tempDir(t) { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sap-agent-pack-form-build-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); return dir; }
function writeJson(file, value) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(value, null, 2)); return file; }
function run(script, args, cwd) { return spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' }); }
function hash(file) { return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'); }
function shaText(text) { return crypto.createHash('sha256').update(text, 'utf8').digest('hex'); }
function runDirs(dir) { const base = path.join(dir, '.sap-workbench', 'runs'); return fs.existsSync(base) ? fs.readdirSync(base).sort() : []; }
function formRunDirs(dir) { return runDirs(dir).filter((runId) => /-(smartform-build|smartform-to-adobe|adobe-build)(-\d+)?$/.test(runId)); }
function failOf(res) { return JSON.parse(res.stderr); }
function initProject(t) {
  const dir = tempDir(t);
  const answers = writeJson(path.join(dir, 'inputs/setup.json'), { projectCode: 'FB-TEST', projectName: '表单构建/转换计划测试项目', language: 'zh-CN', businessCountries: ['CN'], modules: ['MM'] });
  const res = run(SETUP, ['init', '--answers', answers], dir);
  assert.equal(res.status, 0, res.stderr);
  return dir;
}
function assertClean(text, label) {
  assert.doesNotMatch(text, /MISSING_I18N/, label + ': MISSING_I18N');
  assert.doesNotMatch(text, /\bundefined\b/, label + ': undefined');
}
function baseSnapshot() {
  return {
    schemaVersion: 1,
    meta: { id: 'FB-BASE-01', synthetic: true, capturedAt: '2027-01-20T09:00:00+08:00', source: '合成样例：布局基线', system: { sid: 'QAS', client: '100' } },
    build: { formName: 'Z_MM_PO_FORM', package: '$TMP', owner: '合成开发', note: '合成样例' },
    form: { name: 'Z_MM_PO_FORM', title: '采购订单打印布局（合成样例）', description: '合成样例，仅用于演示离线构建与转换计划' },
    page: { size: 'A4', orientation: 'portrait', marginsMm: { top: 15, right: 12, bottom: 15, left: 12 } },
    sampleData: { po_number: '4500012345', vendor_name: '合成供应商' },
    items: [
      { id: 'title', kind: 'text', x: 15, y: 20, w: 120, h: 12, text: '采购订单', style: { fontSizePt: 16, bold: true } },
      { id: 'po-no', kind: 'field', x: 140, y: 20, w: 58, h: 8, field: 'po_number' },
      { id: 'vendor', kind: 'field', x: 15, y: 36, w: 80, h: 8, field: 'vendor_name' },
      { id: 'missing', kind: 'field', x: 15, y: 46, w: 80, h: 8, field: 'missing_field' },
      { id: 'items', kind: 'table', x: 15, y: 60, w: 183, h: 60, columns: [{ label: '行项目', widthMm: 20 }, { label: '物料', widthMm: 50 }, { label: '数量', widthMm: 25, align: 'right' }], rows: [[10, '合成物料 A', 5], [20, '合成物料 B', 12]] },
      { id: 'sep', kind: 'line', x: 15, y: 130, w: 183, h: 0, style: { strokeWidthMm: 0.5 } },
      { id: 'box', kind: 'rect', x: 15, y: 140, w: 60, h: 18, style: { fill: '#f8fafc', strokeWidthMm: 0.3 } }
    ]
  };
}
function overflowSnapshot() {
  const snap = baseSnapshot();
  snap.meta.id = 'FB-OVERFLOW-01';
  const table = snap.items.find((item) => item.id === 'items');
  table.w = 80; table.h = 10;
  table.columns = [{ label: '列一', widthMm: 40 }, { label: '列二', widthMm: 40 }, { label: '列三', widthMm: 40 }];
  table.rows = [[1, '物料 A', 1], [2, '物料 B', 2], [3, '物料 C', 3]];
  snap.items.push({ id: 'beyond', kind: 'rect', x: 200, y: 280, w: 30, h: 30, style: { fill: '#fde9e7' } });
  return snap;
}
function runAll(t, snapshot, extraArgs = []) {
  const dir = initProject(t);
  const sf = writeJson(path.join(dir, 'inputs/layout.json'), snapshot);
  const before = hash(sf);
  const results = {};
  for (const skill of SKILLS) {
    const res = run(CLIS[skill], ['--snapshot', 'inputs/layout.json', ...extraArgs], dir);
    assert.equal(res.status, 0, skill + ': ' + res.stderr);
    assert.equal(res.stderr, '', skill + ' 成功时 stderr 应为空');
    results[skill] = { res, out: JSON.parse(res.stdout) };
  }
  assert.equal(hash(sf), before, '输入快照哈希不得改变');
  return { dir, sf, before, results };
}

test('form-build 单元：常量、写入意图检测与 build 元数据校验', () => {
  assert.equal(FORM_BUILD_VERSION, '0.6.0');
  assert.deepEqual([...SKILLS], ['smartform-build', 'smartform-to-adobe', 'adobe-build']);
  assert.deepEqual({ ...CONSTRUCT_BY_KIND }, { text: 'windowText', field: 'fieldText', table: 'table', line: 'line', rect: 'box' });
  assert.deepEqual([...CONSTRUCT_CODES], ['windowText', 'fieldText', 'table', 'line', 'box']);
  assert.deepEqual([...ITEM_KINDS], ['text', 'field', 'table', 'line', 'rect']);
  assert.equal(GAP_CODES.length, 7);
  assert.equal(ADOBE_TARGETS.text.status, 'equivalent');
  assert.equal(ADOBE_TARGETS.field.status, 'manualReview');
  assert.equal(ADOBE_TARGETS.table.status, 'manualReview');
  for (const kind of ITEM_KINDS) assert.ok(ADOBE_TARGETS[kind].effortMinutes > 0);
  assert.equal(PRECONDITION_CODES.length, 7);
  assert.equal(ACCEPTANCE_CODES.length, 6);
  assert.equal(RISK_CODES.length, 5);
  assert.equal(ADOBE_GROUP_DEFS.length, 4);
  assert.equal(MISSING_CAPABILITY_IDS.length, 5);
  assert.equal(ADOBE_PREREQUISITE_CODES.length, 6);
  assert.equal(FUTURE_WRITE_GATE_CODES.length, 6);
  for (const key of Object.keys(EXECUTION_DEFAULT)) assert.equal(EXECUTION_DEFAULT[key], false, key);
  for (const skill of SKILLS) for (const key of SKILL_EXECUTION_ROWS[skill]) assert.ok(key in EXECUTION_DEFAULT, skill + ':' + key);

  assert.equal(detectWriteIntent(['--snapshot', 'x.json', '--apply']), '--apply');
  assert.equal(detectWriteIntent(['--execute', '--snapshot', 'x.json']), '--execute');
  assert.equal(detectWriteIntent(['--snapshot', 'x.json', '--mode', 'apply']), '--mode');
  assert.equal(detectWriteIntent(['--mode=convert']), '--mode=convert');
  assert.equal(detectWriteIntent(['--snapshot', 'x.json', '--activate']), '--activate');
  assert.equal(detectWriteIntent(['--snapshot', 'x.json', '--print']), '--print');
  assert.equal(detectWriteIntent(['--snapshot', 'x.json', '--ads']), '--ads');
  assert.equal(detectWriteIntent(['--snapshot', 'x.json', '--mode', 'preview']), null);
  assert.equal(detectWriteIntent(['--snapshot', 'x.json', '--id', 'MY-ID']), null);
  assert.equal(detectWriteIntent(['--bogus']), null);

  const form = baseSnapshot().form;
  const local = normalizeBuildTarget({ formName: 'z_mm_po_form', package: '$tmp', owner: '开发', note: '备注' }, form);
  assert.deepEqual(local, { formName: 'Z_MM_PO_FORM', package: '$TMP', transport: null, owner: '开发', note: '备注', matchesLayoutName: true });
  const custom = normalizeBuildTarget({ formName: 'ZALT_FORM', package: 'zmm_dev', transport: 'devk900123' }, form);
  assert.deepEqual(custom, { formName: 'ZALT_FORM', package: 'ZMM_DEV', transport: 'DEVK900123', owner: null, note: null, matchesLayoutName: false });
  const invalidBuilds = [
    {}, { formName: 'X_BAD', package: '$TMP' }, { formName: 'Z_OK', package: 'ZMM_DEV' },
    { formName: 'Z_OK', package: '$TMP', transport: 'DEVK900123' }, { formName: 'Z_OK', package: '$TMP', bogus: 1 },
    { formName: 'Z_OK', package: '$TMP', owner: 'a\nb' }, { formName: 'Z_OK', package: '$TMP', transport: 'BAD' }
  ];
  for (const raw of invalidBuilds) assert.throws(() => normalizeBuildTarget(raw, form), (error) => error.code === 'INVALID_BUILD');
  assert.throws(() => normalizeBuildTarget(null, form), (error) => error.code === 'INVALID_BUILD');
});

test('三技能：合成布局成功、三格式产物、证据=3、映射/计划/未执行/实验标记', (t) => {
  const snapshot = baseSnapshot();
  const { dir, results } = runAll(t, snapshot);
  const expectDir = { 'smartform-build': 'forms/build', 'smartform-to-adobe': 'forms/convert', 'adobe-build': 'forms/build' };
  const expectWarnings = ['MISSING_SAMPLE_DATA'];
  for (const skill of SKILLS) {
    const { out } = results[skill];
    assert.equal(out.ok, true);
    assert.equal(out.skill, skill);
    assert.equal(out.reportId, 'FB-BASE-01');
    assert.equal(out.snapshotId, 'FB-BASE-01');
    assert.equal(out.snapshotSynthetic, true);
    assert.equal(out.tone, 'amber');
    assert.equal(out.notExecuted, true);
    assert.deepEqual(out.warnings, expectWarnings, skill);
    const base = 'sap-artifacts/' + expectDir[skill] + '/FB-BASE-01/FB-BASE-01-' + skill + '-zh-CN';
    assert.equal(out.htmlPath, base + '.html');
    assert.equal(out.markdownPath, base + '.md');
    assert.equal(out.jsonPath, base + '.json');
    for (const key of ['htmlPath', 'markdownPath', 'jsonPath']) assert.ok(fs.existsSync(path.join(dir, out[key])), skill + ':' + key);
    const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
    const md = fs.readFileSync(path.join(dir, out.markdownPath), 'utf8');
    const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
    assertClean(html, skill + ' html'); assertClean(md, skill + ' md'); assertClean(JSON.stringify(report), skill + ' json');
    assert.match(html, /^<!doctype html>/i); assert.match(html, /<html lang="zh-CN">/); assert.match(html, /name="viewport"/);
    assert.doesNotMatch(html, /<script|<link[^>]+href=/i, skill + ' HTML 应自包含无外部脚本/样式');
    assert.equal(report.skill, skill); assert.equal(report.kind, skill);
    assert.equal(report.snapshot.id, 'FB-BASE-01'); assert.equal(report.snapshot.sha256, hash(path.join(dir, 'inputs/layout.json')));
    assert.equal(report.snapshot.synthetic, true);
    assert.equal(report.notExecuted, true);
    assert.equal(report.writeGate.capability, 'unavailable'); assert.equal(report.writeGate.applied, false);
    assert.equal(report.snapshot.synthetic, true); assert.match(html, /合成样例数据，仅用于功能验证/); assert.match(md, /合成样例数据/);
    for (const key of Object.keys(EXECUTION_DEFAULT)) assert.equal(report.execution[key], false, skill + ':' + key);
    assert.equal(report.tone, 'amber');

    const runJson = JSON.parse(fs.readFileSync(path.join(dir, '.sap-workbench/runs', out.runId, 'run.json'), 'utf8'));
    assert.equal(runJson.status, 'completed'); assert.equal(runJson.outputs.length, 3, skill + ' 证据 outputs 应为 3');
    assert.equal(runJson.inputs.snapshotSha256, report.snapshot.sha256);
    assert.equal(runJson.inputs.snapshotSynthetic, true);
    assert.deepEqual(runJson.outputs.map((entry) => entry.path).sort(), [out.htmlPath, out.jsonPath, out.markdownPath].sort());
    const events = fs.readFileSync(path.join(dir, '.sap-workbench/runs', out.runId, 'evidence.jsonl'), 'utf8').trim().split('\n').map((line) => JSON.parse(line));
    const types = events.map((event) => event.type);
    for (const required of ['snapshot-read', 'form-layout-validated', 'write-gate-checked', 'form-build-rendered', 'run-finished']) assert.ok(types.includes(required), skill + ' 缺证据 ' + required);
    const skillEvent = { 'smartform-build': 'smartform-build-planned', 'smartform-to-adobe': 'smartform-to-adobe-mapped', 'adobe-build': 'adobe-build-feasibility-drafted' }[skill];
    assert.ok(types.includes(skillEvent), skill + ' 缺证据 ' + skillEvent);
    const gate = events.find((event) => event.type === 'write-gate-checked');
    assert.equal(gate.detail.writeCapability, 'unavailable'); assert.equal(gate.detail.applied, false); assert.equal(gate.detail.sapConnected, false);
  }

  const sf = results['smartform-build'].out.resultSummary;
  assert.equal(sf.mapping.total, 7);
  assert.deepEqual(sf.mapping.byConstruct, { windowText: 1, fieldText: 3, table: 1, line: 1, box: 1 });
  assert.deepEqual(sf.mapping.byKind, { text: 1, field: 3, table: 1, line: 1, rect: 1 });
  assert.deepEqual(sf.fieldReferences, { occurrences: 3, distinct: 3, names: ['po_number', 'vendor_name', 'missing_field'] });
  assert.deepEqual(sf.tables, { count: 1, rows: 2, columns: 3, cells: 6 });
  assert.equal(sf.build.provided, true); assert.equal(sf.build.targetReady, true); assert.equal(sf.build.formName, 'Z_MM_PO_FORM'); assert.equal(sf.build.package, '$TMP'); assert.equal(sf.build.transport, null);
  assert.equal(sf.preconditions, 7); assert.equal(sf.acceptanceChecklist, 6); assert.equal(sf.deliverables, 4); assert.equal(sf.risks, 5);
  const sfReport = JSON.parse(fs.readFileSync(path.join(dir, results['smartform-build'].out.jsonPath), 'utf8'));
  assert.equal(sfReport.bundle.kind, 'smartform-offline-build-spec'); assert.equal(sfReport.bundle.mapping.length, 7);
  assert.deepEqual(sfReport.bundle.mapping.map((entry) => entry.construct), ['windowText', 'fieldText', 'fieldText', 'fieldText', 'table', 'line', 'box']);
  assert.equal(sfReport.bundle.fieldReferences.list.find((entry) => entry.field === 'missing_field').provided, false);
  assert.equal(sfReport.bundle.tables[0].columnOverflow, false); assert.equal(sfReport.bundle.tables[0].rowOverflow, false);
  assert.equal(sfReport.plan.target.formName, 'Z_MM_PO_FORM');
  assert.ok(sfReport.plan.preconditions.length === 7 && sfReport.plan.acceptanceChecklist.length === 6);
  const previewEntry = sfReport.plan.deliverables.find((entry) => entry.kind === 'offlinePreview');
  assert.equal(previewEntry.status, 'notGenerated');
  assert.equal(previewEntry.path, 'sap-artifacts/forms/preview/FB-BASE-01/FB-BASE-01-smartform-preview-zh-CN.html');
  assert.equal(sfReport.notExecuted, true); assert.equal(sfReport.plan.notExecuted, true);
  assert.match(sfReport.verdict, /未创建\/激活\/打印/);
  const sfHtml = fs.readFileSync(path.join(dir, results['smartform-build'].out.htmlPath), 'utf8');
  assert.match(sfHtml, /未连接 SAP/); assert.match(sfHtml, /不生成可导入 SAP 的 SmartForm 源码或 XML/); assert.match(sfHtml, /构造映射/); assert.match(sfHtml, /验收与回读核对清单/);

  const ad = results['smartform-to-adobe'].out.resultSummary;
  assert.equal(ad.mappingTypes, 5); assert.deepEqual(ad.mappingTypesPresent, ['text', 'field', 'table', 'line', 'rect']);
  assert.equal(ad.mappings.total, 7); assert.deepEqual(ad.mappings.byStatus, { equivalent: 3, manualReview: 4, unsupported: 0 });
  assert.equal(ad.mappings.manualRequired, 4); assert.deepEqual(ad.manual, { elements: 4, gaps: 6, total: 10 });
  assert.deepEqual(ad.gaps, { total: 7, unverified: 6, unavailable: 1, codes: [...GAP_CODES] });
  assert.equal(ad.effort.totalMinutes, 39); assert.deepEqual(ad.effort.byKind, { text: 2, field: 15, table: 20, line: 1, rect: 1 }); assert.equal(ad.effort.unit, 'minutes'); assert.equal(ad.effort.heuristic, true);
  assert.equal(ad.conversion.performed, false); assert.equal(ad.conversion.adsCalled, false); assert.equal(ad.conversion.adobeFormGenerated, false); assert.equal(ad.conversion.pdfGenerated, false);
  assert.equal(results['smartform-to-adobe'].out.converted, false); assert.equal(results['smartform-to-adobe'].out.adsCalled, false); assert.equal(results['smartform-to-adobe'].out.manualRequired, 10);
  const adReport = JSON.parse(fs.readFileSync(path.join(dir, results['smartform-to-adobe'].out.jsonPath), 'utf8'));
  assert.equal(adReport.rules.length, 5); assert.equal(adReport.mappings.length, 7); assert.equal(adReport.gaps.length, 7); assert.equal(adReport.manualPlan.length, 8);
  assert.ok(adReport.rules.every((rule, index) => rule.kind === ITEM_KINDS[index]));
  assert.equal(adReport.rules.find((rule) => rule.kind === 'text').status, 'equivalent'); assert.equal(adReport.rules.find((rule) => rule.kind === 'field').manualRequired, true);
  assert.deepEqual(adReport.plan.oneToOne, false); assert.equal(adReport.plan.executable, false); assert.equal(adReport.plan.automated, false);
  assert.equal(adReport.gaps.find((gap) => gap.code === 'ADS_OUTPUT_UNAVAILABLE').status, 'unavailable');
  assert.equal(adReport.gaps.find((gap) => gap.code === 'DYNAMIC_LOGIC_UNVERIFIED').status, 'unverified');
  assert.ok(adReport.manualPlan.every((step) => step.status === 'pending'));
  const adHtml = fs.readFileSync(path.join(dir, results['smartform-to-adobe'].out.htmlPath), 'utf8');
  assert.match(adHtml, /不宣称 1:1 等价或可自动执行/); assert.match(adHtml, /未执行转换/); assert.match(adHtml, /逐类型映射规则/); assert.match(adHtml, /转换缺口与未验证项/);
  assert.match(adHtml, /不包含 SmartForm 源码/);

  const ab = results['adobe-build'].out;
  assert.equal(ab.experimental, true); assert.equal(ab.notExecuted, true); assert.equal(ab.deployableFormGenerated, false);
  assert.equal(ab.verdict, '实验/未来项 · 未执行/未生成可部署表单');
  assert.deepEqual(ab.missingCapabilities, ['formDesigner', 'renderer', 'writeApi', 'ads', 'sapFormConnector']);
  assert.deepEqual(ab.resultSummary.groups, { total: 4, itemsGrouped: 7 });
  assert.deepEqual(ab.resultSummary.fieldBindings, { distinct: 3, occurrences: 3, names: ['po_number', 'vendor_name', 'missing_field'], boundCount: 0, allCandidates: true });
  assert.deepEqual(ab.resultSummary.missingCapabilities, { total: 5, ids: ['formDesigner', 'renderer', 'writeApi', 'ads', 'sapFormConnector'] });
  assert.equal(ab.resultSummary.deployableFormGenerated, false); assert.equal(ab.resultSummary.experimental, true); assert.equal(ab.resultSummary.notExecuted, true);
  const abReport = JSON.parse(fs.readFileSync(path.join(dir, ab.jsonPath), 'utf8'));
  assert.equal(abReport.experimental, true); assert.equal(abReport.notExecuted, true); assert.equal(abReport.verdict, '实验/未来项 · 未执行/未生成可部署表单');
  assert.equal(abReport.plan.experimental, true); assert.equal(abReport.plan.baselineCommitment, false); assert.equal(abReport.plan.feasibility, 'draft'); assert.equal(abReport.plan.deployableFormGenerated, false);
  assert.deepEqual(abReport.groups.map((group) => group.key), ['staticText', 'fieldBindings', 'tableStructures', 'vectorGraphics']);
  assert.deepEqual(abReport.groups.map((group) => group.count), [1, 3, 1, 2]);
  assert.equal(abReport.potentialFieldBindings.length, 3);
  for (const binding of abReport.potentialFieldBindings) { assert.equal(binding.bound, false); assert.equal(binding.target, null); assert.equal(binding.status, 'candidate'); }
  assert.equal(abReport.potentialFieldBindings.find((binding) => binding.field === 'missing_field').sampleProvided, false);
  assert.deepEqual(abReport.missingCapabilities.map((cap) => cap.id), ['formDesigner', 'renderer', 'writeApi', 'ads', 'sapFormConnector']);
  for (const cap of abReport.missingCapabilities) assert.equal(cap.status, 'unavailable');
  assert.equal(abReport.prerequisites.length, 6); assert.equal(abReport.futureWriteGate.length, 6);
  assert.equal(abReport.capabilityRegistry.checked, true); assert.ok(Number.isInteger(abReport.capabilityRegistry.capabilityCount)); assert.ok(Array.isArray(abReport.capabilityRegistry.formRelatedIds));
  const abHtml = fs.readFileSync(path.join(dir, ab.htmlPath), 'utf8');
  assert.match(abHtml, /实验\/未来项 · 未执行\/未生成可部署表单/); assert.match(abHtml, /实验\/未来项声明与可行性结论/);
  assert.match(abHtml, /表单设计器/); assert.match(abHtml, /写入 API/); assert.match(abHtml, /潜在字段绑定清单（未绑定）/); assert.match(abHtml, /未来写入门禁/);
  assert.match(abHtml, /合成样例数据，仅用于功能验证/); assert.match(abHtml, /未连接 SAP/);
});

test('越界与表格列宽/行高超限警告贯通三技能', (t) => {
  const snapshot = overflowSnapshot();
  const { dir, results } = runAll(t, snapshot);
  const expected = ['TABLE_COLUMN_OVERFLOW', 'TABLE_ROW_OVERFLOW', 'ITEM_OUTSIDE_PRINTABLE_AREA', 'ITEM_OUTSIDE_PAGE', 'MISSING_SAMPLE_DATA'];
  for (const skill of SKILLS) {
    const { out } = results[skill];
    for (const code of expected) assert.ok(out.warnings.includes(code), skill + ' 缺警告 ' + code);
    const breakdown = out.resultSummary.warnings.breakdown;
    assert.ok(breakdown.tableColumnOverflow >= 1, skill); assert.ok(breakdown.tableRowOverflow >= 1, skill);
    assert.ok(breakdown.outsidePage >= 1, skill); assert.ok(breakdown.outsidePrintable >= 1, skill);
    assert.ok(breakdown.missingSampleData >= 1, skill);
    const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
    assert.ok(report.warnings.some((warning) => warning.code === 'TABLE_COLUMN_OVERFLOW' && warning.itemId === 'items'));
    assert.ok(report.warnings.some((warning) => warning.code === 'ITEM_OUTSIDE_PAGE' && warning.itemId === 'beyond'));
    assert.equal(report.resultSummary.warnings.total, report.warnings.length);
    const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
    assert.match(html, /TABLE_COLUMN_OVERFLOW/); assert.match(html, /ITEM_OUTSIDE_PAGE/);
  }
  const sf = JSON.parse(fs.readFileSync(path.join(dir, results['smartform-build'].out.jsonPath), 'utf8'));
  const mapping = sf.bundle.mapping.find((entry) => entry.itemId === 'items');
  assert.equal(mapping.columnOverflow, true); assert.equal(mapping.rowOverflow, true);
  assert.equal(mapping.columns, 3); assert.equal(mapping.rows, 3);
  assert.equal(sf.bundle.tables[0].columnOverflow, true); assert.equal(sf.bundle.tables[0].rowOverflow, true);
  assert.ok(sf.bundle.mapping.find((entry) => entry.itemId === 'beyond').warningCodes.includes('ITEM_OUTSIDE_PAGE'));
  const ad = JSON.parse(fs.readFileSync(path.join(dir, results['smartform-to-adobe'].out.jsonPath), 'utf8'));
  assert.ok(ad.mappings.find((entry) => entry.itemId === 'items').warningCodes.includes('TABLE_ROW_OVERFLOW'));
  assert.ok(ad.mappings.find((entry) => entry.itemId === 'beyond').warningCodes.includes('ITEM_OUTSIDE_PAGE'));
  assert.equal(ad.resultSummary.manual.total, 10, '溢出/越界不改变需人工计数口径');
  const ab = JSON.parse(fs.readFileSync(path.join(dir, results['adobe-build'].out.jsonPath), 'utf8'));
  assert.ok(ab.items.find((item) => item.id === 'items').warningCodes.includes('TABLE_COLUMN_OVERFLOW'));
  assert.ok(ab.items.find((item) => item.id === 'beyond').warningCodes.includes('ITEM_OUTSIDE_PAGE'));
});

test('--apply 等写入意图全部拒绝：退出码 1、WRITE_CAPABILITY_UNAVAILABLE、不写产物/不建 run', (t) => {
  const dir = initProject(t);
  const sf = writeJson(path.join(dir, 'inputs/layout.json'), baseSnapshot());
  const before = hash(sf);
  const baselineRuns = runDirs(dir);
  const intents = [['--apply'], ['--execute'], ['--mode', 'apply'], ['--mode=convert'], ['--activate'], ['--print'], ['--ads'], ['--generate'], ['--id', 'OK-ID', '--apply']];
  for (const skill of SKILLS) {
    for (const intent of intents) {
      const res = run(CLIS[skill], ['--snapshot', 'inputs/layout.json', ...intent], dir);
      assert.equal(res.status, 1, skill + ' ' + intent.join(' '));
      assert.equal(res.stdout, '', skill + ' 拒绝时不应有 stdout');
      const parsed = failOf(res);
      assert.equal(parsed.ok, false); assert.equal(parsed.error.code, 'WRITE_CAPABILITY_UNAVAILABLE', skill + ' ' + intent.join(' '));
      assert.match(parsed.error.message, /无.*连接|未授权|不支持/);
      assert.match(parsed.error.message, /命中参数/);
    }
  }
  assert.equal(hash(sf), before, '拒绝写入后输入哈希不变');
  assert.deepEqual(runDirs(dir), baselineRuns, '写入意图拒绝不得建 run');
  assert.equal(fs.existsSync(path.join(dir, 'sap-artifacts', 'forms')), false, '写入意图拒绝不得写产物');
});

test('非法布局/参数错误码：不写产物、不建 run、不改输入', (t) => {
  const dir = initProject(t);
  const sf = writeJson(path.join(dir, 'inputs/layout.json'), baseSnapshot());
  const before = hash(sf);
  const baselineRuns = runDirs(dir);
  const cases = [
    { mutate: (snap) => { delete snap.meta; }, code: 'INVALID_SNAPSHOT_META', skills: SKILLS },
    { mutate: (snap) => { snap.meta.synthetic = 'yes'; }, code: 'INVALID_SNAPSHOT_META', skills: SKILLS },
    { mutate: (snap) => { snap.schemaVersion = 2; }, code: 'UNSUPPORTED_SNAPSHOT_VERSION', skills: SKILLS },
    { mutate: (snap) => { snap.items[0].kind = 'image'; }, code: 'INVALID_ITEM_KIND', skills: SKILLS },
    { mutate: (snap) => { snap.items[1].id = snap.items[0].id; }, code: 'DUPLICATE_ITEM_ID', skills: SKILLS },
    { mutate: (snap) => { snap.items[0].x = 'NaN'; }, code: 'INVALID_ITEM', skills: SKILLS },
    { mutate: (snap) => { snap.items = []; }, code: 'NO_ITEMS', skills: SKILLS },
    { mutate: (snap) => { snap.sampleData.po_number = { nested: true }; }, code: 'INVALID_SAMPLE_DATA', skills: ['smartform-build'] }
  ];
  let index = 0;
  for (const entry of cases) {
    index += 1;
    const snap = baseSnapshot(); entry.mutate(snap);
    const file = writeJson(path.join(dir, 'inputs/bad-' + index + '.json'), snap);
    for (const skill of entry.skills) {
      const res = run(CLIS[skill], ['--snapshot', 'inputs/bad-' + index + '.json'], dir);
      assert.equal(res.status, 1, skill + ' case ' + index);
      assert.equal(res.stdout, '');
      const parsed = failOf(res); assert.equal(parsed.ok, false); assert.equal(parsed.error.code, entry.code, skill + ' case ' + index);
      assert.equal(typeof parsed.error.message, 'string'); assert.ok(parsed.error.message.length > 0);
      assert.doesNotMatch(res.stderr, /\n\s+at /, '不得漏出堆栈');
      assert.ok(fs.existsSync(file));
    }
  }
  // 参数/环境类错误
  const argCases = [
    { args: [], code: 'SNAPSHOT_REQUIRED' },
    { args: ['--snapshot', 'inputs/missing.json'], code: 'SNAPSHOT_NOT_FOUND' },
    { args: ['--snapshot', 'inputs/layout.json', '--bogus'], code: 'INVALID_ARGUMENTS' },
    { args: ['--snapshot', 'inputs/layout.json', '--id', '../evil'], code: 'INVALID_ID' },
    { args: ['--snapshot', 'inputs/layout.json', '--id', 'x'], code: 'INVALID_ID' },
    { args: ['--snapshot', 'inputs/layout.json', 'extra'], code: 'INVALID_ARGUMENTS' }
  ];
  for (const skill of SKILLS) {
    for (const c of argCases) {
      const res = run(CLIS[skill], c.args, dir);
      assert.equal(res.status, 1, skill + ' ' + c.args.join(' '));
      assert.equal(failOf(res).error.code, c.code, skill + ' ' + c.args.join(' '));
    }
  }
  const badJson = path.join(dir, 'inputs/broken.json');
  fs.writeFileSync(badJson, '{ broken');
  for (const skill of SKILLS) {
    const r1 = run(CLIS[skill], ['--snapshot', 'inputs/broken.json'], dir);
    assert.equal(r1.status, 1); assert.equal(failOf(r1).error.code, 'INVALID_SNAPSHOT_JSON');
    const r2 = run(CLIS[skill], ['--snapshot', 'inputs/layout.json'], tempDir(t));
    assert.equal(r2.status, 1); assert.equal(failOf(r2).error.code, 'NOT_INITIALIZED');
  }
  assert.equal(hash(sf), before);
  assert.deepEqual(runDirs(dir), baselineRuns, '非法输入不得建 run');
  assert.equal(fs.existsSync(path.join(dir, 'sap-artifacts', 'forms')), false, '非法输入不得写产物');
});

test('build 元数据：省略告警、自定义包/传输规范化、非法 build 拒绝且不影响忽略它的技能', (t) => {
  const dirA = initProject(t);
  const noBuild = baseSnapshot(); delete noBuild.build; noBuild.meta.id = 'FB-NOBUILD-01';
  writeJson(path.join(dirA, 'inputs/no-build.json'), noBuild);
  const res = run(CLIS['smartform-build'], ['--snapshot', 'inputs/no-build.json'], dirA);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.ok(out.warnings.includes('BUILD_META_NOT_PROVIDED'));
  assert.ok(out.warnings.includes('MISSING_SAMPLE_DATA'));
  assert.equal(out.resultSummary.build.provided, false); assert.equal(out.resultSummary.build.targetReady, false);
  assert.equal(out.target.formName, null); assert.equal(out.target.package, null); assert.equal(out.target.transport, null);
  assert.equal(out.resultSummary.warnings.breakdown.buildMeta, 1);
  const report = JSON.parse(fs.readFileSync(path.join(dirA, out.jsonPath), 'utf8'));
  assert.equal(report.bundle.targetProvided, false);
  assert.ok(report.warnings.some((warning) => warning.code === 'BUILD_META_NOT_PROVIDED' && warning.source === 'build'));
  assert.ok(report.sections.some((section) => section.id === 'warnings'));
  assert.match(fs.readFileSync(path.join(dirA, out.htmlPath), 'utf8'), /BUILD_META_NOT_PROVIDED/);

  const dirB = initProject(t);
  const custom = baseSnapshot(); custom.meta.id = 'FB-CUSTOM-01';
  custom.build = { formName: 'zalt_form', package: 'zmm_dev', transport: 'devk900123', owner: '示例开发', note: '自定义包示例' };
  writeJson(path.join(dirB, 'inputs/custom.json'), custom);
  const resB = run(CLIS['smartform-build'], ['--snapshot', 'inputs/custom.json'], dirB);
  assert.equal(resB.status, 0, resB.stderr);
  const outB = JSON.parse(resB.stdout);
  assert.deepEqual(outB.warnings, ['MISSING_SAMPLE_DATA']);
  assert.deepEqual(outB.target, { provided: true, formName: 'ZALT_FORM', package: 'ZMM_DEV', transport: 'DEVK900123', owner: '示例开发', note: '自定义包示例', matchesLayoutName: false });
  assert.equal(outB.resultSummary.warnings.breakdown.buildMeta, 0);

  const dirC = initProject(t);
  const baselineRunsC = runDirs(dirC).length;
  const invalidBuilds = [
    { formName: 'X_BAD', package: '$TMP' }, { formName: 'Z_OK', package: 'ZMM_DEV' }, { formName: 'Z_OK', package: '$TMP', transport: 'DEVK900123' },
    { formName: 'Z_OK', package: '$TMP', bogus: true }, { formName: 'Z_OK', package: 'bad pkg' }, null
  ];
  let n = 0;
  for (const bad of invalidBuilds) {
    n += 1;
    const snap = baseSnapshot(); snap.meta.id = 'FB-BADBUILD-0' + n; snap.build = bad;
    const file = writeJson(path.join(dirC, 'inputs/bad-build-' + n + '.json'), snap);
    const r = run(CLIS['smartform-build'], ['--snapshot', 'inputs/bad-build-' + n + '.json'], dirC);
    assert.equal(r.status, 1, 'bad build ' + n); assert.equal(r.stdout, '');
    assert.equal(failOf(r).error.code, 'INVALID_BUILD');
    assert.ok(fs.existsSync(file));
  }
  // to-adobe / adobe-build 忽略 build 元数据：非法 build 也不影响它们
  const ignored = baseSnapshot(); ignored.meta.id = 'FB-IGNORE-BUILD-01'; ignored.build = { formName: 'X', bogus: 1 };
  writeJson(path.join(dirC, 'inputs/ignored.json'), ignored);
  for (const skill of ['smartform-to-adobe', 'adobe-build']) {
    const r = run(CLIS[skill], ['--snapshot', 'inputs/ignored.json'], dirC);
    assert.equal(r.status, 0, skill + ' 应忽略 build: ' + r.stderr);
  }
  assert.equal(runDirs(dirC).length, baselineRunsC + 2, '仅两次成功运行建 run，INVALID_BUILD 不建 run');
  assert.equal(fs.existsSync(path.join(dirC, 'sap-artifacts/forms/build')), true);
});

test('XSS 转义：标题/文本/单元格/sampleData 注入仅作为转义文本出现在 HTML', (t) => {
  const snap = baseSnapshot();
  snap.meta.id = 'FB-XSS-01';
  snap.meta.source = '合成样例 <script>alert(2)</script>';
  snap.form.title = '采购订单 <script>alert(1)</script> 打印布局';
  snap.items[0].text = '<img src=x onerror=alert(3)> 文本注入';
  snap.items[4].columns[1].label = '<b>物料</b>';
  snap.items[4].rows[0][1] = '<svg onload=alert(4)> 合成物料';
  snap.sampleData.vendor_name = '<iframe srcdoc="x"></iframe> 合成供应商';
  const { dir, results } = runAll(t, snap);
  for (const skill of SKILLS) {
    const out = results[skill].out;
    const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
    assertClean(html, skill + ' xss html');
    for (const raw of ['<script>alert(1)</script>', '<script>alert(2)</script>', '<img src=x onerror=alert(3)>', '<svg onload=alert(4)>', '<iframe srcdoc="x"></iframe>', '<b>物料</b>']) {
      assert.ok(!html.includes(raw), skill + ' HTML 不应含未转义: ' + raw);
    }
    assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
    assert.match(html, /&lt;img src=x onerror=alert\(3\)&gt;/);
    assert.match(html, /&lt;iframe srcdoc=&quot;x&quot;&gt;&lt;\/iframe&gt; 合成供应商/);
    assert.doesNotMatch(html, /<script/i); assert.doesNotMatch(html, /<img[^>]*onerror/i); assert.doesNotMatch(html, /<svg[^>]*onload/i); assert.doesNotMatch(html, /<iframe/i);
    const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
    assert.equal(report.form.title, '采购订单 <script>alert(1)</script> 打印布局');
    assert.equal(report.items[0].text, '<img src=x onerror=alert(3)> 文本注入');
    assert.equal(report.items[4].columns[1].label, '<b>物料</b>');
    assert.equal(report.items[4].rows[0][1], '<svg onload=alert(4)> 合成物料');
    assert.equal(report.snapshot.source, '合成样例 <script>alert(2)</script>');
  }
  // 非合成快照：不出现合成样例横幅，但仍保留只读声明与“未连接 SAP”
  const dir2 = initProject(t);
  const real = baseSnapshot(); real.meta.id = 'FB-REAL-01'; real.meta.synthetic = false; real.meta.source = '人工整理布局基线';
  writeJson(path.join(dir2, 'inputs/real.json'), real);
  for (const skill of SKILLS) {
    const r = run(CLIS[skill], ['--snapshot', 'inputs/real.json'], dir2);
    assert.equal(r.status, 0, r.stderr);
    const out = JSON.parse(r.stdout);
    assert.equal(out.snapshotSynthetic, false);
    const html = fs.readFileSync(path.join(dir2, out.htmlPath), 'utf8');
    const md = fs.readFileSync(path.join(dir2, out.markdownPath), 'utf8');
    assert.ok(!html.includes('合成样例数据'), skill + ' 非合成不应显示合成横幅');
    assert.ok(!md.includes('合成样例数据'), skill + ' 非合成 MD 不应显示合成横幅');
    assert.match(html, /本报告仅基于输入快照与确定性规则生成/);
    const report = JSON.parse(fs.readFileSync(path.join(dir2, out.jsonPath), 'utf8'));
    assert.equal(report.snapshot.synthetic, false);
  }
});

test('--root/--id：跨目录调用、覆盖产物 id 不改 snapshot.id、证据路径仍相对项目根', (t) => {
  const dir = initProject(t);
  const snap = baseSnapshot();
  const sf = writeJson(path.join(dir, 'inputs/layout.json'), snap);
  const before = hash(sf);
  const otherCwd = tempDir(t);
  for (const skill of SKILLS) {
    const res = run(CLIS[skill], ['--root', dir, '--snapshot', sf, '--id', 'CUSTOM-' + skill], otherCwd);
    assert.equal(res.status, 0, skill + ': ' + res.stderr);
    const out = JSON.parse(res.stdout);
    assert.equal(out.ok, true); assert.equal(out.reportId, 'CUSTOM-' + skill); assert.equal(out.snapshotId, 'FB-BASE-01');
    const base = 'sap-artifacts/forms/' + (skill === 'smartform-to-adobe' ? 'convert' : 'build') + '/CUSTOM-' + skill + '/CUSTOM-' + skill + '-' + skill + '-zh-CN';
    assert.equal(out.htmlPath, base + '.html'); assert.equal(out.markdownPath, base + '.md'); assert.equal(out.jsonPath, base + '.json');
    for (const key of ['htmlPath', 'markdownPath', 'jsonPath']) assert.ok(fs.existsSync(path.join(dir, out[key])), skill + ':' + key);
    assert.ok(fs.existsSync(path.join(dir, '.sap-workbench/runs', out.runId, 'run.json')));
    const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
    assert.equal(report.id, 'CUSTOM-' + skill); assert.equal(report.snapshot.id, 'FB-BASE-01');
    assert.equal(fs.existsSync(path.join(otherCwd, 'sap-artifacts')), false, '--root 时不应写到调用者 cwd');
  }
  assert.equal(hash(sf), before, '多次运行后输入哈希不变');
  // 使用 --id 后的产物与报告 id 一致，run.json inputs.reportId 记录覆盖后的 id
  const runs = formRunDirs(dir);
  assert.equal(runs.length, 3);
  for (const runId of runs) {
    const runJson = JSON.parse(fs.readFileSync(path.join(dir, '.sap-workbench/runs', runId, 'run.json'), 'utf8'));
    assert.equal(runJson.inputs.snapshotId, 'FB-BASE-01');
    assert.match(runJson.inputs.reportId, /^CUSTOM-/);
    assert.equal(runJson.outputs.length, 3);
  }
  // --id 非法时仍不写产物/不建 run
  const res = run(CLIS['smartform-build'], ['--root', dir, '--snapshot', sf, '--id', 'a/b'], otherCwd);
  assert.equal(res.status, 1); assert.equal(failOf(res).error.code, 'INVALID_ID');
  assert.equal(formRunDirs(dir).length, 3);
});

test('to-adobe 逐类型映射规则与仅文本布局的统计口径', (t) => {
  const dir = initProject(t);
  const snap = baseSnapshot(); snap.meta.id = 'FB-TEXT-ONLY-01';
  snap.items = [{ id: 'only-text', kind: 'text', x: 15, y: 20, w: 100, h: 12, text: '只有文字' }];
  writeJson(path.join(dir, 'inputs/text-only.json'), snap);
  const res = run(CLIS['smartform-to-adobe'], ['--snapshot', 'inputs/text-only.json'], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.resultSummary.mappingTypes, 1); assert.deepEqual(out.resultSummary.mappingTypesPresent, ['text']);
  assert.deepEqual(out.resultSummary.mappings.byStatus, { equivalent: 1, manualReview: 0, unsupported: 0 });
  assert.deepEqual(out.resultSummary.manual, { elements: 0, gaps: 6, total: 6 });
  assert.equal(out.resultSummary.effort.totalMinutes, 2);
  assert.equal(out.resultSummary.gaps.total, 7); assert.equal(out.resultSummary.gaps.unverified, 6); assert.equal(out.resultSummary.gaps.unavailable, 1);
  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.rules.length, 5, '规则始终给出 5 类（含未出现类型）');
  assert.equal(report.mappings.length, 1);
  assert.equal(report.mappings[0].targetCode, 'Text'); assert.equal(report.mappings[0].status, 'equivalent'); assert.equal(report.mappings[0].manualRequired, false);
  assert.equal(report.manualPlan.length, 6, '仅未验证缺口需人工，不含文本规则');
  assert.equal(report.manualPlan.filter((step) => step.source === 'gap').length, 6);
  assert.equal(report.rules.find((rule) => rule.kind === 'field').status, 'manualReview');
  assert.equal(report.rules.find((rule) => rule.kind === 'table').status, 'manualReview');
  for (const kind of ['text', 'field', 'table', 'line', 'rect']) {
    const rule = report.rules.find((entry) => entry.kind === kind);
    assert.ok(rule.target.length > 0, kind); assert.ok(rule.note.length > 0, kind); assert.equal(rule.effortMinutes, ADOBE_TARGETS[kind].effortMinutes);
  }
  // 空 sampleData 时字段引用为空，不应编造字段
  const dir2 = initProject(t);
  const snap2 = baseSnapshot(); snap2.meta.id = 'FB-NOFIELDS-01'; delete snap2.sampleData;
  snap2.items = snap2.items.filter((item) => item.kind !== 'field');
  writeJson(path.join(dir2, 'inputs/no-fields.json'), snap2);
  const r2 = run(CLIS['adobe-build'], ['--snapshot', 'inputs/no-fields.json'], dir2);
  assert.equal(r2.status, 0, r2.stderr);
  const o2 = JSON.parse(r2.stdout);
  assert.deepEqual(o2.resultSummary.fieldBindings, { distinct: 0, occurrences: 0, names: [], boundCount: 0, allCandidates: true });
  assert.deepEqual(o2.resultSummary.groups.total, 3);
});

test('语言包：仅顶层 formBuild、直接引用键与动态家族键完整、报告无 MISSING_I18N/undefined/未替换占位符', (t) => {
  const raw = JSON.parse(fs.readFileSync(LANG_FILE, 'utf8'));
  assert.deepEqual(Object.keys(raw), ['formBuild']);
  const t2 = createTranslator('zh-CN');
  const src = fs.readFileSync(path.join(ROOT, '.agents/sap/toolkit/lib/form-build.mjs'), 'utf8') + fs.readFileSync(path.join(ROOT, '.agents/sap/toolkit/lib/form-build-cli.mjs'), 'utf8');
  const literals = new Set();
  for (const m of src.matchAll(/\bt\('([^']+)'/g)) literals.add(m[1]);
  for (const m of src.matchAll(/label\(t, '([^']+)'/g)) literals.add(m[1]);
  assert.ok(literals.size > 150);
  for (const key of literals) assert.equal(t2.has(key), true, '缺少语言键: ' + key);
  const dynamic = [];
  for (const code of CONSTRUCT_CODES) dynamic.push('formBuild.constructs.' + code);
  for (const kind of ITEM_KINDS) dynamic.push('formBuild.kinds.' + kind);
  for (const status of ['equivalent', 'manualReview', 'unsupported', 'unverified', 'unavailable', 'pending', 'notExecuted', 'generated', 'notGenerated', 'candidate', 'notConnected']) dynamic.push('formBuild.status.' + status);
  for (const source of ['layout', 'build', 'conversionRule', 'gap']) dynamic.push('formBuild.source.' + source);
  for (const orientation of ['portrait', 'landscape']) dynamic.push('formBuild.orientation.' + orientation);
  for (const key of Object.keys(EXECUTION_DEFAULT)) dynamic.push('formBuild.execution.rows.' + key);
  for (const status of ['notExecuted', 'notConnected']) dynamic.push('formBuild.execution.status.' + status);
  for (const kind of ITEM_KINDS) {
    for (const part of ['target', 'note', 'step1', 'step2']) dynamic.push('formBuild.conversion.rules.' + kind + '.' + part);
    dynamic.push('formBuild.conversion.basis.' + kind);
  }
  for (const code of GAP_CODES) for (const part of ['title', 'description', 'advice']) dynamic.push('formBuild.conversion.gaps.' + code + '.' + part);
  for (const group of ADOBE_GROUP_DEFS) for (const part of ['title', 'description']) dynamic.push('formBuild.adobe.groups.' + group.key + '.' + part);
  for (const cap of MISSING_CAPABILITY_IDS) for (const part of ['title', 'description', 'impact']) dynamic.push('formBuild.adobe.capabilities.' + cap + '.' + part);
  for (const code of ADOBE_PREREQUISITE_CODES) for (const part of ['title', 'detail']) dynamic.push('formBuild.adobe.prerequisites.' + code + '.' + part);
  for (const code of FUTURE_WRITE_GATE_CODES) for (const part of ['title', 'detail']) dynamic.push('formBuild.adobe.writeGate.' + code + '.' + part);
  for (const code of PRECONDITION_CODES) for (const part of ['title', 'detail']) dynamic.push('formBuild.smartform.preconditions.' + code + '.' + part);
  for (const code of ACCEPTANCE_CODES) for (const part of ['title', 'detail']) dynamic.push('formBuild.smartform.acceptance.' + code + '.' + part);
  for (const code of RISK_CODES) for (const part of ['title', 'detail']) dynamic.push('formBuild.smartform.risks.' + code + '.' + part);
  for (const kind of ['jsonBundle', 'htmlReport', 'markdownReport', 'offlinePreview']) for (const part of ['label', 'note']) dynamic.push('formBuild.smartform.deliverables.' + kind + '.' + part);
  for (const key of new Set(dynamic)) assert.equal(t2.has(key), true, '缺少动态语言键: ' + key);
  // 语言包内占位符名不应原样残留在报告中
  const placeholderNames = new Set();
  (function walk(value) { if (typeof value === 'string') { for (const m of value.matchAll(/\{(\w+)\}/g)) placeholderNames.add(m[1]); } else if (value && typeof value === 'object') { for (const v of Object.values(value)) walk(v); } })(raw);
  assert.ok(placeholderNames.size > 20);
  const { dir, results } = runAll(t, baseSnapshot());
  for (const skill of SKILLS) {
    const out = results[skill].out;
    for (const key of ['htmlPath', 'markdownPath', 'jsonPath']) {
      const text = fs.readFileSync(path.join(dir, out[key]), 'utf8');
      assertClean(text, skill + ' ' + key);
      for (const name of placeholderNames) assert.ok(!text.includes('{' + name + '}'), skill + ' ' + key + ' 存在未替换占位符 {' + name + '}');
    }
    const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
    assert.ok(!html.includes('formBuild.'), skill + ' HTML 不应出现原始语言键');
    const md = fs.readFileSync(path.join(dir, out.markdownPath), 'utf8');
    assert.ok(!md.includes('formBuild.'), skill + ' MD 不应出现原始语言键');
  }
  // 清空/非法字符串防御：报表文本键均应非空
  for (const [key, value] of Object.entries(raw.formBuild.notices)) {
    assert.ok(value && typeof value === 'object');
    for (const [name, text] of Object.entries(value)) assert.ok(typeof text === 'string' && text.length > 20, 'notice 文案过短: ' + key + '.' + name);
  }
});
