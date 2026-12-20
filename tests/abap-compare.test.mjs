import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  ABAP_COMPARE_RULES, ABAP_COMPARE_VERSION, detectSignals, diffLineSequences, computeDiffHunks, parseCompareSnapshot,
} from '../.agents/sap/toolkit/lib/abap-compare.mjs';
import { createTranslator } from '../.agents/sap/toolkit/lib/i18n.mjs';
import { parseYaml } from '../.agents/sap/toolkit/lib/yaml.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SETUP = path.join(ROOT, '.agents/skills/sap-setup/scripts/sap-setup.mjs');
const COMPARE = path.join(ROOT, '.agents/skills/abap-compare/scripts/abap-compare.mjs');
const PLACEHOLDER_RE = /\{(?:baseline|variants|red|amber|green|objects|common|baselineOnly|unique|otherCount|added|removed|hunks|high|medium|low|removedHigh|removedMedium|removedLow|count|changedObjects|missing|addedSignals|removedSignals|object|line|text|shown|oldStart|oldLines|newStart|newLines|severity|location|evidence|baselineCount|variantCount|delta|total)\}/;

const CLEAN_SRC = [
  'REPORT zmm_po_check.',
  "AUTHORITY-CHECK OBJECT 'M_BEST' ID 'ACTVT' FIELD '03'.",
  "SELECT SINGLE ernam FROM ekko INTO @DATA(lv_user) WHERE ebeln = @lv_ebeln.",
  'IF sy-subrc <> 0. RETURN. ENDIF.',
  'WRITE lv_user.',
].join('\n');

const SELECT_STAR_SRC = [
  'REPORT zmm_po_report.',
  "AUTHORITY-CHECK OBJECT 'M_BEST' ID 'ACTVT' FIELD '03'.",
  'SELECT * FROM ekko INTO TABLE @DATA(lt) WHERE ebeln = @lv_ebeln.',
  'IF sy-subrc <> 0. RETURN. ENDIF.',
  'WRITE lines( lt ).',
].join('\n');

const CLASS_SRC = [
  'CLASS zcl_po_helper DEFINITION PUBLIC.',
  '  PUBLIC SECTION.',
  '    METHODS run.',
  'ENDCLASS.',
  'CLASS zcl_po_helper IMPLEMENTATION.',
  '  METHOD run.',
  "    WRITE / 'ok'.",
  '  ENDMETHOD.',
  'ENDCLASS.',
].join('\n');

function tempDir(t) { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sap-agent-pack-compare-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); return dir; }
function writeJson(file, value) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(value, null, 2)); return file; }
function run(script, args, cwd) { return spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' }); }
function failCode(res) { try { return JSON.parse(res.stderr).error.code; } catch { return res.stderr; } }
function hash(file) { return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'); }
function initProject(t, code = 'CMP-TEST') {
  const dir = tempDir(t);
  const answers = writeJson(path.join(dir, 'inputs/setup.json'), { projectCode: code, projectName: 'ABAP 对比测试项目', language: 'zh-CN', modules: ['MM', 'CO'], businessCountries: ['CN'] });
  const res = run(SETUP, ['init', '--answers', answers], dir);
  assert.equal(res.status, 0, res.stderr);
  return dir;
}
function baseSnapshot(id = 'CMP-2026-01') {
  const sources = () => [{ name: 'ZMM_PO_CHECK', kind: 'program', source: CLEAN_SRC }, { name: 'ZCL_PO_HELPER', kind: 'class', source: CLASS_SRC }];
  return {
    schemaVersion: 1,
    meta: { id, synthetic: true, capturedAt: '2026-12-20T09:00:00+08:00', source: '合成样例：测试导出的两版源码', system: { sid: 'DEV', client: '100' }, scenario: 'ABAP 多版本对比测试' },
    variants: [
      { id: 'before', label: '上线前版本', system: 'DEV', note: '基线版本', sources: sources() },
      { id: 'after', label: '优化版本', note: '对比版本', sources: sources() },
    ],
  };
}

test('abap-compare CLI：完全一致 → green/无差异，产物、合成标记、证据与输入不变', (t) => {
  const dir = initProject(t);
  const snap = baseSnapshot();
  const sf = writeJson(path.join(dir, 'inputs/compare.json'), snap);
  const before = hash(sf);
  const res = run(COMPARE, ['--snapshot', 'inputs/compare.json'], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.ok, true); assert.equal(out.skill, 'abap-compare');
  assert.equal(out.reportId, 'CMP-2026-01'); assert.equal(out.snapshotId, 'CMP-2026-01'); assert.equal(out.snapshotSynthetic, true);
  assert.equal(out.tone, 'green'); assert.equal(out.resultSummary.verdictKey, 'identical'); assert.equal(out.resultSummary.allIdentical, true);
  assert.deepEqual(out.resultSummary.counts, { baseline: 1, red: 0, amber: 0, green: 1 });
  assert.deepEqual(out.resultSummary.changedLines, { added: 0, removed: 0 }); assert.equal(out.resultSummary.hunks, 0);
  assert.deepEqual(out.resultSummary.objects, { total: 2, commonWithBaseline: 2, baselineOnly: 0, variantOnly: 0 });
  assert.match(out.verdict, /无差异/);
  assert.equal(out.htmlPath, 'sap-artifacts/abap/compare/CMP-2026-01/CMP-2026-01-abap-compare-zh-CN.html');
  assert.equal(out.markdownPath, 'sap-artifacts/abap/compare/CMP-2026-01/CMP-2026-01-abap-compare-zh-CN.md');
  assert.equal(out.jsonPath, 'sap-artifacts/abap/compare/CMP-2026-01/CMP-2026-01-abap-compare-zh-CN.json');
  for (const p of [out.htmlPath, out.markdownPath, out.jsonPath]) assert.ok(fs.existsSync(path.join(dir, p)), p);
  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  assert.match(html, /<html lang="zh-CN">/); assert.match(html, /ABAP 多版本对比报告/); assert.match(html, /合成样例数据/); assert.match(html, /无差异/); assert.match(html, /verdict-matrix/);
  assert.doesNotMatch(html, /MISSING_I18N|undefined/); assert.doesNotMatch(html, PLACEHOLDER_RE);
  const md = fs.readFileSync(path.join(dir, out.markdownPath), 'utf8');
  assert.match(md, /^# ABAP 多版本对比报告/); assert.match(md, /无差异/); assert.match(md, /合成样例数据/); assert.doesNotMatch(md, /MISSING_I18N|undefined/); assert.doesNotMatch(md, PLACEHOLDER_RE);
  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.kind, 'abap-compare'); assert.equal(report.id, 'CMP-2026-01'); assert.equal(report.tone, 'green');
  assert.equal(report.snapshot.sha256, before); assert.equal(report.snapshot.synthetic, true);
  assert.deepEqual(report.resultSummary, out.resultSummary);
  assert.deepEqual(report.sections.map((s) => s.id), ['verdict-matrix', 'changes', 'signals', 'objects', 'rules', 'catalog']);
  assert.equal(report.comparisons.length, 1); assert.equal(report.comparisons[0].status, 'identical'); assert.equal(report.comparisons[0].objectDiffs.length, 0);
  assert.ok(report.comparisons[0].signalDiffs.every((d) => d.added === 0 && d.removed === 0));
  assert.equal(report.verdictRules.length, 6); assert.equal(report.signalCatalog.length, 12); assert.equal(report.objects.length, 2);
  assert.deepEqual(report.objects.map((o) => o.states), [{ before: 'baseline', after: 'identical' }, { before: 'baseline', after: 'identical' }]);
  const matrix = report.sections.find((s) => s.id === 'verdict-matrix'); assert.equal(matrix.rows.length, 2);
  assert.equal(matrix.rows[0][6].badge, '基线参照'); assert.equal(matrix.rows[0][1], '—');
  assert.equal(matrix.rows[1][6].badge, '完全一致'); assert.equal(matrix.rows[1][6].tone, 'green'); assert.equal(matrix.rows[1][1], '+0 / -0');
  const runJson = JSON.parse(fs.readFileSync(path.join(dir, '.sap-workbench/runs', out.runId, 'run.json'), 'utf8'));
  assert.equal(runJson.skill, 'abap-compare'); assert.equal(runJson.status, 'completed'); assert.equal(runJson.outputs.length, 3);
  assert.equal(runJson.inputs.snapshotSha256, before); assert.equal(runJson.inputs.snapshotSynthetic, true);
  assert.equal(runJson.summary.allIdentical, true); assert.equal(runJson.summary.tone, 'green');
  const ev = fs.readFileSync(path.join(dir, '.sap-workbench/runs', out.runId, 'evidence.jsonl'), 'utf8').trim().split('\n').map((line) => JSON.parse(line));
  const types = ev.map((entry) => entry.type);
  for (const type of ['run-started', 'snapshot-read', 'compare-analyzed', 'compare-report-rendered', 'run-finished']) assert.ok(types.includes(type), type);
  assert.equal(ev.find((entry) => entry.type === 'snapshot-read').detail.sha256, before);
  assert.equal(ev.find((entry) => entry.type === 'compare-analyzed').status, 'inferred');
  assert.equal(ev.find((entry) => entry.type === 'compare-report-rendered').detail.tone, 'green');
  assert.equal(hash(sf), before, '输入快照不得被改写');

  // 非合成快照不应出现合成 banner
  const real = baseSnapshot('CMP-REAL-01'); real.meta.synthetic = false;
  const rf = writeJson(path.join(dir, 'inputs/real.json'), real); const realBefore = hash(rf);
  const r2 = run(COMPARE, ['--snapshot', 'inputs/real.json'], dir); assert.equal(r2.status, 0, r2.stderr);
  const o2 = JSON.parse(r2.stdout); assert.equal(o2.snapshotSynthetic, false);
  const html2 = fs.readFileSync(path.join(dir, o2.htmlPath), 'utf8');
  assert.doesNotMatch(html2, /合成样例数据，仅用于功能验证/); assert.match(html2, /ABAP 多版本对比报告/);
  const report2 = JSON.parse(fs.readFileSync(path.join(dir, o2.jsonPath), 'utf8')); assert.equal(report2.snapshot.synthetic, false);
  assert.equal(hash(rf), realBefore);
});

test('abap-compare CLI：新增中风险信号→amber，hunk 行列号、信号新增/仍存在与风险移除', (t) => {
  const dir = initProject(t);
  const snap = baseSnapshot('CMP-AMBER-01');
  snap.variants[0].sources = [{ name: 'ZMM_PO_REPORT', kind: 'program', source: SELECT_STAR_SRC }];
  const urlSrc = SELECT_STAR_SRC.split('\n').slice(0, 4).concat(["DATA(lv_url) = 'https://example.invalid/api'.", 'WRITE lv_url.']).join('\n');
  snap.variants[1].sources = [{ name: 'ZMM_PO_REPORT', kind: 'program', source: urlSrc }];
  const sf = writeJson(path.join(dir, 'inputs/amber.json'), snap);
  const res = run(COMPARE, ['--snapshot', 'inputs/amber.json'], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'amber'); assert.equal(out.resultSummary.verdictKey, 'attention');
  assert.deepEqual(out.resultSummary.counts, { baseline: 1, red: 0, amber: 1, green: 0 });
  assert.deepEqual(out.resultSummary.changedLines, { added: 2, removed: 1 }); assert.equal(out.resultSummary.hunks, 1);
  assert.deepEqual(out.resultSummary.signals.added, { high: 0, medium: 1, low: 0, total: 1 });
  assert.deepEqual(out.resultSummary.signals.removed, { high: 0, medium: 0, low: 0, total: 0 });
  const after = out.resultSummary.variants.find((v) => v.id === 'after');
  assert.equal(after.status, 'attention'); assert.equal(after.tone, 'amber');
  assert.deepEqual(after.reasonCodes, ['MEDIUM_RISK_ADDED', 'CODE_CHANGED']);
  assert.deepEqual(after.signalCounts, { high: 0, medium: 2, low: 0, total: 2 });
  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  const cmp = report.comparisons[0];
  assert.equal(cmp.status, 'attention');
  const od = cmp.objectDiffs[0]; assert.equal(od.object, 'ZMM_PO_REPORT'); assert.equal(od.formatOnly, false); assert.deepEqual(od.stats, { added: 2, removed: 1, hunks: 1 });
  const hunk = od.hunks[0]; assert.equal(hunk.added, 2); assert.equal(hunk.removed, 1);
  assert.equal(hunk.oldStart, 3); assert.equal(hunk.oldLines, 3); assert.equal(hunk.newStart, 3); assert.equal(hunk.newLines, 4);
  assert.ok(hunk.lines.some((l) => l.type === 'del' && l.oldLine === 5 && l.newLine === null));
  assert.ok(hunk.lines.some((l) => l.type === 'add' && l.newLine === 5 && l.oldLine === null && l.text.includes('lv_url')));
  const sig = (key) => cmp.signalDiffs.find((d) => d.key === key);
  assert.equal(sig('selectStar').status, 'retained'); assert.equal(sig('selectStar').baselineCount, 1); assert.equal(sig('selectStar').variantCount, 1); assert.equal(sig('selectStar').retained, 1);
  const endpoint = sig('hardcodedEndpoint'); assert.equal(endpoint.status, 'added'); assert.equal(endpoint.added, 1);
  assert.equal(endpoint.objects[0].scope, 'common'); assert.equal(endpoint.objects[0].baseline, 0); assert.equal(endpoint.objects[0].variant, 1);
  const changes = report.sections.find((s) => s.id === 'changes'); assert.equal(changes.items.length, 1);
  assert.equal(changes.items[0].badge, '需关注'); assert.ok(changes.items[0].code.includes('DATA(lv_url)')); assert.ok(changes.items[0].code.includes('@@ -3,3 +3,4 @@'));
  const signalItems = report.sections.find((s) => s.id === 'signals').items;
  const endpointItem = signalItems.find((it) => it.title.includes('AC010')); assert.ok(endpointItem); assert.equal(endpointItem.badge, '新增'); assert.equal(endpointItem.tone, 'amber');
  assert.ok(endpointItem.bullets.some((b) => b.includes('ZMM_PO_REPORT') && b.includes('+1')));
  const retainedItem = signalItems.find((it) => it.title.includes('AC001')); assert.ok(retainedItem); assert.equal(retainedItem.badge, '仍存在'); assert.equal(retainedItem.tone, 'gray');
  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  assert.match(html, /新增中风险信号 1 处/); assert.match(html, /需关注/); assert.match(html, /AC010/); assert.doesNotMatch(html, /MISSING_I18N|undefined/); assert.doesNotMatch(html, PLACEHOLDER_RE);
  assert.equal(hash(sf), crypto.createHash('sha256').update(fs.readFileSync(sf)).digest('hex'));

  // 风险信号被移除：仍是有效代码改动 → amber，记录移除 1 处
  const reduced = baseSnapshot('CMP-RISK-REDUCED-01');
  reduced.variants[0].sources = [{ name: 'ZMM_PO_REPORT', kind: 'program', source: SELECT_STAR_SRC }];
  reduced.variants[1].sources = [{ name: 'ZMM_PO_REPORT', kind: 'program', source: SELECT_STAR_SRC.replace('SELECT * FROM ekko', 'SELECT ebeln FROM ekko') }];
  writeJson(path.join(dir, 'inputs/reduced.json'), reduced);
  const r2 = run(COMPARE, ['--snapshot', 'inputs/reduced.json'], dir); assert.equal(r2.status, 0, r2.stderr);
  const o2 = JSON.parse(r2.stdout); assert.equal(o2.tone, 'amber');
  assert.deepEqual(o2.resultSummary.signals.added, { high: 0, medium: 0, low: 0, total: 0 });
  assert.deepEqual(o2.resultSummary.signals.removed, { high: 0, medium: 1, low: 0, total: 1 });
  const report2 = JSON.parse(fs.readFileSync(path.join(dir, o2.jsonPath), 'utf8'));
  const s2 = report2.comparisons[0].signalDiffs.find((d) => d.key === 'selectStar');
  assert.equal(s2.status, 'removed'); assert.equal(s2.removed, 1); assert.equal(s2.variantCount, 0);
  assert.ok(report2.comparisons[0].reasons.some((r) => r.code === 'RISK_REMOVED' && r.tone === 'amber'));
  assert.equal(report2.comparisons[0].objectDiffs[0].hunks[0].added, 1); assert.equal(report2.comparisons[0].objectDiffs[0].hunks[0].removed, 1);
});

test('abap-compare CLI：新增高风险信号或移除权限检查→red，并给出原因与权限检查证据', (t) => {
  const dir = initProject(t);
  const snap = baseSnapshot('CMP-RED-01');
  const highSrc = CLEAN_SRC.split('\n').concat(["SELECT SINGLE name1 FROM lfa1 INTO @DATA(lv_name) WHERE mandt = '100'.", "DATA(lv_password) = 'not-a-real-secret'."]).join('\n');
  const noAuthSrc = CLEAN_SRC.split('\n').filter((line) => !line.includes('AUTHORITY-CHECK')).join('\n');
  snap.variants = [
    snap.variants[0],
    snap.variants[1],
    { id: 'high-risk', label: '新增高风险版本', sources: [{ name: 'ZMM_PO_CHECK', kind: 'program', source: highSrc }, { name: 'ZCL_PO_HELPER', kind: 'class', source: CLASS_SRC }] },
    { id: 'no-auth', label: '删除权限检查版本', sources: [{ name: 'ZMM_PO_CHECK', kind: 'program', source: noAuthSrc }, { name: 'ZCL_PO_HELPER', kind: 'class', source: CLASS_SRC }] },
  ];
  writeJson(path.join(dir, 'inputs/red.json'), snap);
  const res = run(COMPARE, ['--snapshot', 'inputs/red.json'], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'red'); assert.equal(out.resultSummary.verdictKey, 'priority');
  assert.deepEqual(out.resultSummary.counts, { baseline: 1, red: 2, amber: 0, green: 1 });
  assert.match(out.verdict, /2 个版本需重点审查/);
  assert.deepEqual(out.resultSummary.signals.added, { high: 2, medium: 1, low: 0, total: 3 });
  assert.equal(out.resultSummary.authorityCheckRemoved, 1);
  const high = out.resultSummary.variants.find((v) => v.id === 'high-risk');
  assert.equal(high.status, 'priority'); assert.equal(high.tone, 'red');
  assert.deepEqual(high.addedSignals, { high: 2, medium: 0, low: 0, total: 2 });
  assert.deepEqual(high.reasonCodes, ['HIGH_RISK_ADDED', 'DATA_ACCESS_ADDED', 'CODE_CHANGED']);
  const noAuth = out.resultSummary.variants.find((v) => v.id === 'no-auth');
  assert.equal(noAuth.authorityCheckRemoved, 1); assert.equal(noAuth.tone, 'red');
  assert.deepEqual(noAuth.reasonCodes, ['AUTHORITY_CHECK_REMOVED', 'MEDIUM_RISK_ADDED', 'CODE_CHANGED']);
  assert.equal(out.resultSummary.variants.find((v) => v.id === 'after').status, 'identical');
  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  const highCmp = report.comparisons.find((c) => c.variantId === 'high-risk');
  for (const key of ['hardcodedClient', 'hardcodedCredential']) {
    const diff = highCmp.signalDiffs.find((d) => d.key === key);
    assert.equal(diff.status, 'added'); assert.equal(diff.added, 1); assert.equal(diff.severity, 'high');
    assert.equal(diff.objects[0].object, 'ZMM_PO_CHECK'); assert.equal(diff.objects[0].variant, 1);
  }
  const noAuthCmp = report.comparisons.find((c) => c.variantId === 'no-auth');
  assert.deepEqual(noAuthCmp.authorityCheck.removed, [{ object: 'ZMM_PO_CHECK', baseline: 1, variant: 0 }]);
  assert.ok(noAuthCmp.signalDiffs.some((d) => d.key === 'noAuthorityCheck' && d.status === 'added'));
  const signalItems = report.sections.find((s) => s.id === 'signals').items;
  const removedAuth = signalItems.find((it) => it.title === 'AUTHORITY-CHECK 权限检查' && it.badge === '移除');
  assert.ok(removedAuth); assert.equal(removedAuth.tone, 'red');
  assert.ok(removedAuth.bullets.includes('ZMM_PO_CHECK: 基线 1 处 → 变体 0 处'));
  const highItem = signalItems.find((it) => it.title.includes('AC009') && it.tone === 'red'); assert.ok(highItem); assert.equal(highItem.badge, '新增');
  const matrix = report.sections.find((s) => s.id === 'verdict-matrix'); assert.equal(matrix.rows.length, 4);
  assert.equal(matrix.rows[1][6].badge, '完全一致'); assert.equal(matrix.rows[2][6].badge, '需重点审查'); assert.equal(matrix.rows[2][6].tone, 'red'); assert.equal(matrix.rows[3][6].badge, '需重点审查');
  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  assert.match(html, /需重点审查/); assert.match(html, /新增高风险信号 2 处/); assert.match(html, /AUTHORITY-CHECK 被移除/); assert.match(html, /AC008/); assert.match(html, /AC009/);
  assert.doesNotMatch(html, /MISSING_I18N|undefined/); assert.doesNotMatch(html, PLACEHOLDER_RE);
});

test('abap-compare CLI：仅注释/空白/大小写变化→green（formatOnly），记录行级变化但无有效代码差异', (t) => {
  const dir = initProject(t);
  const snap = baseSnapshot('CMP-FORMAT-01');
  const changed = ['* 仅增加一行注释', ...CLEAN_SRC.split('\n').map((line, i) => i === 2 ? line.replace('SELECT SINGLE', 'select single').replace(/\s+/g, ' ') : line), ''].join('\n');
  snap.variants[1].sources[0].source = changed;
  snap.variants[1].sources[1].source = CLASS_SRC.replace('METHOD run.', 'METHOD run.   ');
  writeJson(path.join(dir, 'inputs/format.json'), snap);
  const res = run(COMPARE, ['--snapshot', 'inputs/format.json'], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'green'); assert.equal(out.resultSummary.verdictKey, 'formatOnly'); assert.equal(out.resultSummary.allIdentical, false);
  assert.deepEqual(out.resultSummary.counts, { baseline: 1, red: 0, amber: 0, green: 1 });
  assert.deepEqual(out.resultSummary.signals.added, { high: 0, medium: 0, low: 0, total: 0 });
  assert.deepEqual(out.resultSummary.signals.removed, { high: 0, medium: 0, low: 0, total: 0 });
  assert.equal(out.resultSummary.variants[1].status, 'formatOnly');
  assert.ok(out.resultSummary.changedLines.added > 0, '原始行仍存在差异');
  assert.match(out.verdict, /仅注释\/格式变化/);
  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  const cmp = report.comparisons[0];
  assert.equal(cmp.status, 'formatOnly'); assert.equal(cmp.tone, 'green');
  assert.deepEqual(cmp.reasons.map((r) => r.code), ['FORMAT_ONLY']);
  assert.equal(cmp.signalDiffs.length, 0);
  assert.ok(cmp.objectDiffs.length >= 1 && cmp.objectDiffs.every((d) => d.formatOnly === true && d.changed === false));
  const changes = report.sections.find((s) => s.id === 'changes').items[0];
  assert.equal(changes.badge, '仅注释/格式变化'); assert.equal(changes.tone, 'green');
  assert.match(changes.body, /仅存在注释\/空白\/大小写/); assert.ok(changes.code);
  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  assert.match(html, /仅注释\/格式变化/); assert.match(html, /无有效代码差异/); assert.doesNotMatch(html, /MISSING_I18N|undefined/); assert.doesNotMatch(html, PLACEHOLDER_RE);
});

test('abap-compare CLI：5 个版本、整体 tone 取最严、独有对象与截断 diff（受行数预算限制）', (t) => {
  const dir = initProject(t);
  const bigOld = ['REPORT zbig.', "AUTHORITY-CHECK OBJECT 'M_BEST' ID 'ACTVT' FIELD '03'."];
  for (let i = 1; i <= 60; i++) bigOld.push("WRITE 'line " + i + "'.");
  const bigNew = ['REPORT zbig.', "AUTHORITY-CHECK OBJECT 'M_BEST' ID 'ACTVT' FIELD '03'."];
  for (let i = 1; i <= 60; i++) bigNew.push(i % 2 === 0 ? "WRITE 'changed " + i + "'." : "WRITE 'line " + i + "'.");
  const baseSources = () => [{ name: 'ZBIG', kind: 'program', source: bigOld.join('\n') }, { name: 'ZOLD_ONLY', kind: 'program', source: CLEAN_SRC }];
  const snap = baseSnapshot('CMP-FIVE-01');
  snap.variants = [
    { id: 'base', label: '基线版本', sources: baseSources() },
    { id: 'same', label: '完全一致版本', sources: [{ name: 'zbig', kind: 'program', source: bigOld.join('\n') }, { name: 'zold_only', kind: 'program', source: CLEAN_SRC }] },
    { id: 'comments', label: '仅注释版本', sources: [{ name: 'ZBIG', kind: 'program', source: '* 顶部注释\n' + bigOld.join('\n') }, { name: 'ZOLD_ONLY', kind: 'program', source: CLEAN_SRC }] },
    { id: 'medium', label: '中风险变化版本', sources: [{ name: 'ZBIG', kind: 'program', source: bigNew.join('\n') }, { name: 'ZOLD_ONLY', kind: 'program', source: CLEAN_SRC }, { name: 'ZNEW_ONLY', kind: 'include', source: "WRITE 'new'." }] },
    { id: 'high', label: '高风险变化版本', sources: [{ name: 'ZBIG', kind: 'program', source: bigOld.join('\n') }, { name: 'ZOLD_ONLY', kind: 'program', source: CLEAN_SRC + "\nDATA(lv_password) = 'not-a-real-secret'." }] },
  ];
  writeJson(path.join(dir, 'inputs/five.json'), snap);
  const res = run(COMPARE, ['--snapshot', 'inputs/five.json'], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.resultSummary.variantCount, 5);
  assert.deepEqual(out.resultSummary.counts, { baseline: 1, red: 1, amber: 1, green: 2 });
  assert.equal(out.tone, 'red'); assert.equal(out.resultSummary.verdictKey, 'priority');
  assert.deepEqual(out.resultSummary.objects, { total: 3, commonWithBaseline: 2, baselineOnly: 0, variantOnly: 1 });
  assert.deepEqual(out.resultSummary.variants.map((v) => v.status), ['baseline', 'identical', 'formatOnly', 'attention', 'priority']);
  const medium = out.resultSummary.variants.find((v) => v.id === 'medium');
  assert.deepEqual(medium.changedLines, { added: 30, removed: 30 }); assert.equal(medium.hunks, 1);
  assert.equal(medium.uniqueObjects, 1); assert.equal(medium.missingObjects, 0);
  assert.ok(medium.reasonCodes.includes('UNIQUE_OBJECTS_ADDED')); assert.ok(medium.reasonCodes.includes('CODE_CHANGED'));
  const high = out.resultSummary.variants.find((v) => v.id === 'high');
  assert.equal(high.tone, 'red'); assert.equal(high.addedSignals.high, 1); assert.ok(high.reasonCodes.includes('HIGH_RISK_ADDED'));
  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  const matrix = report.sections.find((s) => s.id === 'verdict-matrix'); assert.equal(matrix.rows.length, 5);
  assert.deepEqual(matrix.rows.map((r) => r[6].badge), ['基线参照', '完全一致', '仅注释/格式变化', '需关注', '需重点审查']);
  const changes = report.sections.find((s) => s.id === 'changes'); assert.equal(changes.items.length, 4);
  const sameItem = changes.items.find((it) => it.title === '完全一致版本'); assert.equal(sameItem.code, undefined);
  const commentsItem = changes.items.find((it) => it.title === '仅注释版本'); assert.equal(commentsItem.badge, '仅注释/格式变化');
  const mediumItem = changes.items.find((it) => it.title === '中风险变化版本');
  assert.ok(mediumItem.code); assert.ok(mediumItem.code.split('\n').length <= 36, '截断 diff 行数不超过预算'); assert.match(mediumItem.code, /已截断/); assert.match(mediumItem.code, /@@ -/);
  assert.match(mediumItem.code, /changed \d+/);
  const highItem = changes.items.find((it) => it.title === '高风险变化版本'); assert.ok(highItem.code.includes('lv_password'));
  assert.ok(changes.items.every((it) => it.bullets.every((b) => typeof b === 'string' && b.length > 0)));
  const objectsSection = report.sections.find((s) => s.id === 'objects');
  assert.equal(objectsSection.columns.length, 7); assert.equal(objectsSection.rows.length, 3);
  const rowByName = (name) => objectsSection.rows.find((r) => r[0].text === name);
  assert.ok(rowByName('ZBIG')); assert.ok(rowByName('ZOLD_ONLY')); assert.ok(rowByName('ZNEW_ONLY'));
  const newRow = rowByName('ZNEW_ONLY');
  assert.equal(newRow[1], '包含'); assert.equal(newRow[2], '—'); assert.equal(newRow[3], '—'); assert.equal(newRow[4], '—');
  assert.equal(newRow[5].badge, '独有'); assert.equal(newRow[5].tone, 'purple'); assert.equal(newRow[6], '—');
  const oldRow = rowByName('ZOLD_ONLY');
  assert.equal(oldRow[2].badge, '基线'); assert.equal(oldRow[3].badge, '一致'); assert.equal(oldRow[4].badge, '一致'); assert.equal(oldRow[5].badge, '一致');
  assert.equal(oldRow[6].badge, '已修改'); assert.equal(oldRow[6].tone, 'amber');
  const bigRow = rowByName('ZBIG'); assert.equal(bigRow[4].badge, '仅注释/格式'); assert.equal(bigRow[5].badge, '已修改'); assert.equal(bigRow[6].badge, '一致');
  const odMedium = report.comparisons.find((c) => c.variantId === 'medium').objectDiffs.find((d) => d.object === 'ZBIG');
  assert.equal(odMedium.stats.hunks, 1); assert.equal(odMedium.hunks[0].added, 30); assert.equal(odMedium.hunks[0].removed, 30);
  assert.ok(odMedium.hunks[0].lines.some((l) => l.type === 'add' && typeof l.newLine === 'number' && l.newLine > 0));
  assert.ok(odMedium.hunks[0].lines.some((l) => l.type === 'del' && typeof l.oldLine === 'number' && l.oldLine > 0));
  assert.equal(report.comparisons.find((c) => c.variantId === 'same').objectDiffs.length, 0, '对象名大小写不敏感对齐且完全一致');
  const newSignals = report.comparisons.find((c) => c.variantId === 'medium').signalDiffs;
  assert.equal(newSignals.length, 0);
  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  assert.match(html, /需重点审查/); assert.match(html, /独有/); assert.match(html, /已截断/); assert.doesNotMatch(html, /MISSING_I18N|undefined/); assert.doesNotMatch(html, PLACEHOLDER_RE);
});

test('abap-compare CLI：独有对象中的高风险信号计为新增并触发 red；缺失对象计为关注项', (t) => {
  const dir = initProject(t);
  const uniq = baseSnapshot('CMP-UNIQ-HIGH-01');
  uniq.variants[1].sources.push({ name: 'ZNEW_RISK', kind: 'program', source: ["REPORT znew_risk.", "DATA(lv_password) = 'x'.", 'WRITE lv_password.'].join('\n') });
  writeJson(path.join(dir, 'inputs/unique-high.json'), uniq);
  let res = run(COMPARE, ['--snapshot', 'inputs/unique-high.json'], dir); assert.equal(res.status, 0, res.stderr);
  let out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'red'); assert.equal(out.resultSummary.objects.variantOnly, 1);
  assert.deepEqual(out.resultSummary.signals.added, { high: 1, medium: 0, low: 0, total: 1 });
  const v = out.resultSummary.variants.find((x) => x.id === 'after');
  assert.equal(v.uniqueObjects, 1); assert.deepEqual(v.reasonCodes, ['HIGH_RISK_ADDED', 'UNIQUE_OBJECTS_ADDED']);
  let report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  const credential = report.comparisons[0].signalDiffs.find((d) => d.key === 'hardcodedCredential');
  assert.equal(credential.status, 'added'); assert.equal(credential.objects[0].scope, 'variantOnly'); assert.equal(credential.objects[0].object, 'ZNEW_RISK');
  assert.equal(report.objects.find((o) => o.name === 'ZNEW_RISK').states.after, 'unique');

  const missing = baseSnapshot('CMP-MISSING-01');
  missing.variants[1].sources = missing.variants[1].sources.filter((s) => s.name !== 'ZCL_PO_HELPER');
  writeJson(path.join(dir, 'inputs/missing.json'), missing);
  res = run(COMPARE, ['--snapshot', 'inputs/missing.json'], dir); assert.equal(res.status, 0, res.stderr);
  out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'amber'); assert.equal(out.resultSummary.objects.baselineOnly, 1);
  const mv = out.resultSummary.variants.find((x) => x.id === 'after');
  assert.equal(mv.missingObjects, 1); assert.ok(mv.reasonCodes.includes('OBJECTS_REMOVED'));
  report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.objects.find((o) => o.name === 'ZCL_PO_HELPER').states.after, 'removed');
  const objectsSection = report.sections.find((s) => s.id === 'objects');
  const missingRow = objectsSection.rows.find((r) => r[0].text === 'ZCL_PO_HELPER');
  assert.equal(missingRow[2].badge, '基线'); assert.equal(missingRow[3].badge, '缺失'); assert.equal(missingRow[3].tone, 'amber');
});

test('abap-compare CLI：参数/快照/版本/对象错误码，失败不写产物与运行记录', (t) => {
  const notInit = tempDir(t);
  const res0 = run(COMPARE, ['--snapshot', 'inputs/compare.json'], notInit);
  assert.equal(res0.status, 1); assert.equal(failCode(res0), 'NOT_INITIALIZED'); assert.equal(fs.existsSync(path.join(notInit, 'sap-artifacts')), false);
  const dir = initProject(t);
  const runRoot = path.join(dir, '.sap-workbench/runs');
  const artifactRoot = path.join(dir, 'sap-artifacts');
  const listTree = (target) => { const out = []; if (!fs.existsSync(target)) return out; const walk = (current) => { for (const entry of fs.readdirSync(current, { withFileTypes: true })) { const full = path.join(current, entry.name); out.push(path.relative(dir, full)); if (entry.isDirectory()) walk(full); } }; walk(target); return out.sort(); };
  const initialArtifacts = listTree(artifactRoot);
  const initialRuns = listTree(runRoot);
  const assertNoSideEffects = (label) => { assert.deepEqual(listTree(artifactRoot), initialArtifacts, label + ' 不应写产物'); assert.deepEqual(listTree(runRoot), initialRuns, label + ' 不应写运行记录'); };
  const base = baseSnapshot('CMP-ERR-01');
  writeJson(path.join(dir, 'inputs/ok.json'), base);
  const argCases = [
    [[], 'SNAPSHOT_REQUIRED'],
    [['--bogus', 'x'], 'INVALID_ARGUMENTS'],
    [['--snapshot', 'inputs/missing.json'], 'SNAPSHOT_NOT_FOUND'],
    [['--snapshot', 'inputs/ok.json', '--id', '../escape'], 'INVALID_ID'],
    [['--snapshot'], 'INVALID_ARGUMENTS'],
    [['inputs/ok.json'], 'INVALID_ARGUMENTS'],
  ];
  for (const [args, code] of argCases) {
    const ar = run(COMPARE, args, dir);
    assert.equal(ar.status, 1, args.join(' ')); assert.equal(failCode(ar), code, args.join(' ') + ': ' + ar.stderr);
    const err = JSON.parse(ar.stderr); assert.equal(err.ok, false); assert.ok(typeof err.error.message === 'string' && err.error.message.length > 0);
  }
  fs.writeFileSync(path.join(dir, 'inputs/broken.json'), '{ not json');
  let r = run(COMPARE, ['--snapshot', 'inputs/broken.json'], dir); assert.equal(r.status, 1); assert.equal(failCode(r), 'INVALID_SNAPSHOT_JSON');
  writeJson(path.join(dir, 'inputs/array.json'), []);
  r = run(COMPARE, ['--snapshot', 'inputs/array.json'], dir); assert.equal(r.status, 1); assert.equal(failCode(r), 'INVALID_SNAPSHOT');
  const v2 = structuredClone(base); v2.meta.id = 'CMP-V2-01'; v2.schemaVersion = 2;
  writeJson(path.join(dir, 'inputs/v2.json'), v2);
  r = run(COMPARE, ['--snapshot', 'inputs/v2.json'], dir); assert.equal(r.status, 1); assert.equal(failCode(r), 'UNSUPPORTED_SNAPSHOT_VERSION');
  const noMeta = structuredClone(base); delete noMeta.meta;
  writeJson(path.join(dir, 'inputs/no-meta.json'), noMeta);
  r = run(COMPARE, ['--snapshot', 'inputs/no-meta.json'], dir); assert.equal(r.status, 1); assert.equal(failCode(r), 'INVALID_SNAPSHOT_META');
  assertNoSideEffects('参数/JSON/版本错误');

  const cases = [
    ['one-variant', (s) => { s.variants = s.variants.slice(0, 1); }, 'INVALID_VARIANT_COUNT'],
    ['six-variants', (s) => { for (let i = 2; i <= 5; i++) s.variants.push({ id: 'extra' + i, label: '额外版本 ' + i, sources: [{ name: 'ZMM_PO_CHECK', kind: 'program', source: CLEAN_SRC }, { name: 'ZCL_PO_HELPER', kind: 'class', source: CLASS_SRC }] }); }, 'INVALID_VARIANT_COUNT'],
    ['variant-not-array', (s) => { s.variants = {}; }, 'INVALID_VARIANT_COUNT'],
    ['dup-variant', (s) => { s.variants[1].id = s.variants[0].id; }, 'DUPLICATE_VARIANT'],
    ['dup-variant-case', (s) => { s.variants[1].id = 'Before'; }, 'DUPLICATE_VARIANT'],
    ['dup-source', (s) => { s.variants[1].sources.push({ name: 'zmm_po_check', kind: 'program', source: CLEAN_SRC }); }, 'DUPLICATE_SOURCE'],
    ['empty-source', (s) => { s.variants[1].sources[0].source = '   \n  '; }, 'INVALID_SOURCE'],
    ['empty-sources', (s) => { s.variants[1].sources = []; }, 'INVALID_SOURCE'],
    ['bad-kind', (s) => { s.variants[1].sources[0].kind = 'report'; }, 'INVALID_SOURCE'],
    ['bad-name', (s) => { s.variants[1].sources[0].name = '../ZMM_PO_CHECK'; }, 'INVALID_SOURCE'],
    ['bad-variant-id', (s) => { s.variants[1].id = '../x'; }, 'INVALID_VARIANT'],
    ['no-synthetic', (s) => { delete s.meta.synthetic; }, 'INVALID_SNAPSHOT_META'],
    ['string-synthetic', (s) => { s.meta.synthetic = 'true'; }, 'INVALID_SNAPSHOT_META'],
    ['bad-meta-id', (s) => { s.meta.id = '../escape'; }, 'INVALID_SNAPSHOT_META'],
    ['no-capturedAt', (s) => { delete s.meta.capturedAt; }, 'INVALID_SNAPSHOT_META'],
    ['no-meta-source', (s) => { delete s.meta.source; }, 'INVALID_SNAPSHOT_META'],
    ['too-large', (s) => { s.variants[0].sources[0].source = 'A'.repeat(260 * 1024); s.variants[1].sources[0].source = 'B'.repeat(260 * 1024); }, 'SOURCE_TOO_LARGE'],
  ];
  for (const [name, mutate, code] of cases) {
    const snap = structuredClone(base); snap.meta.id = 'BAD-' + name;
    mutate(snap);
    const file = writeJson(path.join(dir, 'inputs/bad-' + name + '.json'), snap);
    const rr = run(COMPARE, ['--snapshot', path.relative(dir, file)], dir);
    assert.equal(rr.status, 1, name + ' 应失败: ' + rr.stdout); assert.equal(failCode(rr), code, name + ': ' + rr.stderr);
    const err = JSON.parse(rr.stderr); assert.equal(err.ok, false); assert.ok(typeof err.error.message === 'string' && err.error.message.length > 0);
    assertNoSideEffects(name);
  }
});

test('abap-compare CLI：--id/--root 约定、XSS 转义与输入保留', (t) => {
  const dir = initProject(t, 'CMP-XSS');
  const otherCwd = tempDir(t);
  const snap = baseSnapshot('CMP-XSS-01');
  snap.meta.source = '来源 <script>alert("source")</script>';
  snap.meta.scenario = '<b>场景</b>';
  snap.variants[0].label = '基线 <script>alert("label")</script>';
  snap.variants[1].label = '变体 <img src=x onerror=alert(1)>';
  snap.variants[1].note = '<b>note</b>';
  const evil = ["REPORT zxss.", "DATA(lv) = '<script>alert(\"src\")</script>'.", "DATA(lv_password) = 'not-a-real-secret'."].join('\n');
  snap.variants[0].sources = [{ name: 'ZMM_PO_CHECK', kind: 'program', source: CLEAN_SRC }, { name: 'ZCL_PO_HELPER', kind: 'class', source: CLASS_SRC }];
  snap.variants[1].sources = [{ name: 'ZMM_PO_CHECK', kind: 'program', note: '<script>note()</script>', source: evil }, { name: 'ZCL_PO_HELPER', kind: 'class', source: CLASS_SRC }];
  const sf = writeJson(path.join(dir, 'inputs/xss.json'), snap); const before = hash(sf);
  const res = run(COMPARE, ['--root', dir, '--snapshot', 'inputs/xss.json', '--id', 'CMP-CUSTOM-01'], otherCwd);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.reportId, 'CMP-CUSTOM-01'); assert.equal(out.snapshotId, 'CMP-XSS-01'); assert.equal(out.skill, 'abap-compare');
  assert.equal(out.htmlPath, 'sap-artifacts/abap/compare/CMP-CUSTOM-01/CMP-CUSTOM-01-abap-compare-zh-CN.html');
  assert.equal(out.jsonPath, 'sap-artifacts/abap/compare/CMP-CUSTOM-01/CMP-CUSTOM-01-abap-compare-zh-CN.json');
  assert.equal(out.markdownPath, 'sap-artifacts/abap/compare/CMP-CUSTOM-01/CMP-CUSTOM-01-abap-compare-zh-CN.md');
  assert.ok(fs.existsSync(path.join(dir, out.htmlPath)));
  assert.equal(fs.existsSync(path.join(otherCwd, 'sap-artifacts')), false, '--root 时不在当前目录写产物');
  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  assert.ok(!html.includes('<script>alert'));
  assert.ok(!html.includes('<img src=x onerror=alert(1)>'));
  assert.match(html, /&lt;script&gt;alert\(&quot;label&quot;\)&lt;\/script&gt;/);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.match(html, /&lt;script&gt;alert\(&quot;src&quot;\)&lt;\/script&gt;/);
  assert.match(html, /&lt;script&gt;alert\(&quot;source&quot;\)&lt;\/script&gt;/);
  assert.doesNotMatch(html, /MISSING_I18N|undefined/); assert.doesNotMatch(html, PLACEHOLDER_RE);
  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.variants[0].label, '基线 <script>alert("label")</script>');
  assert.equal(report.variants[1].label, '变体 <img src=x onerror=alert(1)>');
  assert.equal(report.snapshot.source, '来源 <script>alert("source")</script>');
  assert.equal(hash(sf), before, '输入快照不得被改写');
  assert.equal(fs.readFileSync(sf, 'utf8'), JSON.stringify(snap, null, 2), '输入快照内容不变');
  const r2 = run(COMPARE, ['--root', dir, '--snapshot', 'inputs/xss.json'], otherCwd);
  assert.equal(r2.status, 0, r2.stderr); const o2 = JSON.parse(r2.stdout); assert.equal(o2.reportId, 'CMP-XSS-01');
  assert.ok(fs.existsSync(path.join(dir, 'sap-artifacts/abap/compare/CMP-XSS-01/CMP-XSS-01-abap-compare-zh-CN.html')));
});

test('abap-compare 单测：12 条信号边界、LCS 行级 hunk、解析校验与语言包契约', () => {
  assert.equal(ABAP_COMPARE_VERSION, '0.8.0');
  assert.equal(ABAP_COMPARE_RULES.length, 12);
  assert.deepEqual(ABAP_COMPARE_RULES.map((r) => r.id), ['AC001', 'AC002', 'AC003', 'AC004', 'AC005', 'AC006', 'AC007', 'AC008', 'AC009', 'AC010', 'AC011', 'AC012']);
  assert.deepEqual(ABAP_COMPARE_RULES.map((r) => r.severity), ['medium', 'medium', 'medium', 'medium', 'medium', 'medium', 'medium', 'high', 'high', 'medium', 'medium', 'low']);
  const AUTH = "AUTHORITY-CHECK OBJECT 'M_BEST' ID 'ACTVT' FIELD '03'.";
  const keysOf = (src) => detectSignals('ZTEST', AUTH + '\n' + src).signals.map((s) => s.key);

  // 注释中的关键字不计入
  const commented = detectSignals('ZTEST', AUTH + "\n* DATA(lv_password) = 'x'.\n\" SELECT * FROM t WHERE mandt = '100'.");
  assert.equal(commented.signals.length, 0);
  assert.deepEqual(commented.countsByRule.size, 0);
  assert.equal(commented.authorityCheckCount, 1);
  // SELECT SINGLE / 多行 WHERE 不触发 unbounded；SELECT * 带 WHERE 仅 selectStar
  assert.deepEqual(keysOf("SELECT SINGLE a FROM t INTO @DATA(x) WHERE a = @y.\nWRITE x."), []);
  assert.deepEqual(keysOf("SELECT a FROM t\n  INTO TABLE @DATA(lt)\n  WHERE a = @x."), []);
  assert.deepEqual(keysOf("SELECT * FROM ekko INTO TABLE @DATA(lt) WHERE ebeln = '1'."), ['selectStar']);
  assert.deepEqual(keysOf('SELECT * FROM ekko INTO TABLE @DATA(lt).'), ['selectStar', 'unboundedSelect']);
  assert.deepEqual(keysOf('SELECT a FROM t INTO TABLE @DATA(lt) UP TO 10 ROWS.'), []);
  // LOOP 内 SELECT → dbInLoop；ENDLOOP 之后不命中
  assert.ok(keysOf("LOOP AT lt INTO DATA(ls).\n  SELECT SINGLE a FROM t INTO @DATA(x) WHERE a = @ls-a.\nENDLOOP.").includes('dbInLoop'));
  const afterLoop = keysOf("LOOP AT lt INTO DATA(ls).\n  WRITE ls-a.\nENDLOOP.\nSELECT SINGLE a FROM t INTO @DATA(x) WHERE a = @ls-a.");
  assert.equal(afterLoop.includes('dbInLoop'), false);
  // READ TABLE sy-subrc 边界（后 3 行）
  const readNo = detectSignals('ZTEST', AUTH + "\nREAD TABLE lt INTO DATA(ls) INDEX 1.\nWRITE ls-a.");
  assert.deepEqual(readNo.signals.filter((s) => s.key === 'readTableNoSubrc').map((s) => s.line), [2]);
  const readYes = detectSignals('ZTEST', AUTH + "\nREAD TABLE lt INTO DATA(ls) INDEX 1.\nIF sy-subrc <> 0. RETURN. ENDIF.");
  assert.equal(readYes.signals.some((s) => s.key === 'readTableNoSubrc'), false);
  // FOR ALL ENTRIES：非空保护 + sy-subrc
  const faeBad = detectSignals('ZTEST', AUTH + "\nSELECT a FROM t INTO TABLE @DATA(lt2)\n  FOR ALL ENTRIES IN @lt\n  WHERE a = @lt-a.\nWRITE lines( lt2 ).");
  assert.ok(faeBad.signals.some((s) => s.key === 'forAllEntriesNoGuard'));
  assert.ok(faeBad.signals.some((s) => s.key === 'forAllEntriesNoSubrc'));
  const faeGood = detectSignals('ZTEST', AUTH + "\nIF lt IS NOT INITIAL.\n  SELECT a FROM t INTO TABLE @DATA(lt2)\n    FOR ALL ENTRIES IN @lt\n    WHERE a = @lt-a.\n  IF sy-subrc <> 0. RETURN. ENDIF.\nENDIF.");
  assert.equal(faeGood.signals.some((s) => s.key === 'forAllEntriesNoGuard' || s.key === 'forAllEntriesNoSubrc'), false);
  // AUTHORITY-CHECK 缺失/存在
  const noAuth = detectSignals('ZTEST', "SELECT SINGLE a FROM t INTO @DATA(x) WHERE a = '1'.");
  assert.ok(noAuth.signals.some((s) => s.key === 'noAuthorityCheck')); assert.equal(noAuth.authorityCheckCount, 0);
  const withAuth = detectSignals('ZTEST', AUTH + "\nSELECT SINGLE a FROM t INTO @DATA(x) WHERE a = '1'.");
  assert.equal(withAuth.signals.some((s) => s.key === 'noAuthorityCheck'), false); assert.equal(withAuth.authorityCheckCount, 1);
  // CALL FUNCTION 异常处理：EXCEPTIONS / TRY-CATCH / 都未出现
  assert.ok(detectSignals('ZTEST', "CALL FUNCTION 'Z_DEMO'.").signals.some((s) => s.key === 'callFunctionNoException'));
  assert.equal(detectSignals('ZTEST', "CALL FUNCTION 'Z_DEMO'\n  EXCEPTIONS OTHERS = 1.").signals.some((s) => s.key === 'callFunctionNoException'), false);
  assert.equal(detectSignals('ZTEST', "TRY.\n  CALL FUNCTION 'Z_DEMO'.\nCATCH cx_root.\nENDTRY.").signals.some((s) => s.key === 'callFunctionNoException'), false);
  // 硬编码客户端/凭据/URL 与 TABLES
  const hard = detectSignals('ZTEST', AUTH + "\nSELECT SINGLE a FROM t INTO @DATA(x) WHERE mandt = '100'.\nDATA(lv_password) = 'x'.\nDATA(lv_url) = 'https://example.invalid/a'.\nTABLES: ekko.");
  for (const key of ['hardcodedClient', 'hardcodedCredential', 'hardcodedEndpoint', 'tablesDeclaration']) assert.ok(hard.signals.some((s) => s.key === key), key);
  assert.equal(keysOf("DATA(lv_url) = 'https://example.invalid/a'.").includes('hardcodedEndpoint'), true);
  assert.equal(keysOf("DATA(lv_endpoint) = 'http://example.invalid/x'.").includes('hardcodedEndpoint'), true);

  // LCS / Myers 行级 diff 与 hunk 行号
  const ops = diffLineSequences(['a', 'b', 'c', 'd'], ['a', 'x', 'c', 'd', 'e']);
  assert.deepEqual(ops.map((o) => o.type), ['equal', 'del', 'add', 'equal', 'equal', 'add']);
  assert.equal(ops.filter((o) => o.type === 'equal').length, 3, 'LCS 长度 3');
  assert.ok(diffLineSequences(['a', 'b'], ['a', 'b']).every((o) => o.type === 'equal'));
  const hunkSet = computeDiffHunks(diffLineSequences(['1', '2', '3', '4', '5', '6', '7', '8'], ['1', '2', '3', '4', 'X', '6', '7', '8']), { context: 1 });
  assert.equal(hunkSet.totalHunks, 1); assert.equal(hunkSet.hunks.length, 1);
  assert.equal(hunkSet.hunks[0].oldStart, 4); assert.equal(hunkSet.hunks[0].oldLines, 3);
  assert.equal(hunkSet.hunks[0].newStart, 4); assert.equal(hunkSet.hunks[0].newLines, 3);
  assert.equal(hunkSet.hunks[0].added, 1); assert.equal(hunkSet.hunks[0].removed, 1);
  const hunkLines = hunkSet.hunks[0].lines;
  assert.ok(hunkLines.some((l) => l.type === 'del' && l.oldLine === 5 && l.newLine === null));
  assert.ok(hunkLines.some((l) => l.type === 'add' && l.newLine === 5 && l.oldLine === null));
  assert.ok(hunkLines.some((l) => l.type === 'equal' && l.oldLine === 4 && l.newLine === 4));
  const twoHunks = computeDiffHunks(diffLineSequences(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'], ['A', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'J']), { context: 1 });
  assert.equal(twoHunks.totalHunks, 2);
  const insertion = computeDiffHunks(diffLineSequences([], ['a']), { context: 0 });
  assert.equal(insertion.hunks[0].oldLines, 0); assert.equal(insertion.hunks[0].newLines, 1); assert.equal(insertion.hunks[0].added, 1);

  // 解析校验（直接调用）
  const valid = baseSnapshot('CMP-UNIT-01');
  const parsed = parseCompareSnapshot(valid);
  assert.equal(parsed.meta.id, 'CMP-UNIT-01'); assert.equal(parsed.variants.length, 2); assert.equal(parsed.variants[1].sources[0].key, 'ZMM_PO_CHECK');
  const defaultKind = structuredClone(valid); delete defaultKind.variants[0].sources[0].kind;
  assert.equal(parseCompareSnapshot(defaultKind).variants[0].sources[0].kind, 'program');
  assert.throws(() => parseCompareSnapshot({ ...valid, schemaVersion: 2 }), (e) => e.code === 'UNSUPPORTED_SNAPSHOT_VERSION');
  assert.throws(() => parseCompareSnapshot({ ...valid, variants: valid.variants.slice(0, 1) }), (e) => e.code === 'INVALID_VARIANT_COUNT');
  const dup = structuredClone(valid); dup.variants[1].sources.push({ name: 'zmm_po_check', source: CLEAN_SRC });
  assert.throws(() => parseCompareSnapshot(dup), (e) => e.code === 'DUPLICATE_SOURCE');
  const noSynth = structuredClone(valid); delete noSynth.meta.synthetic;
  assert.throws(() => parseCompareSnapshot(noSynth), (e) => e.code === 'INVALID_SNAPSHOT_META');
  assert.equal(parseCompareSnapshot(valid).meta.synthetic, true);

  // 语言包、技能清单与 frontmatter 契约
  const t = createTranslator('zh-CN');
  for (const rule of ABAP_COMPARE_RULES) for (const field of ['title', 'message', 'recommendation']) assert.equal(t.has('abapCompare.rules.' + rule.key + '.' + field), true, rule.key + '.' + field);
  for (const key of ['reportTitle', 'subtitle', 'summary', 'verdict.priority', 'verdict.attention', 'verdict.identical', 'verdict.formatOnly', 'sections.matrix.title', 'sections.changes.title', 'sections.signals.title', 'sections.objects.title', 'sections.rules.title', 'sections.catalog.title', 'notices.heuristic', 'notices.noAbsolute', 'notices.scope', 'notices.authority', 'verdictRules.baseline', 'verdictRules.diff', 'verdictRules.red', 'verdictRules.amber', 'verdictRules.green', 'verdictRules.scope', 'kpis.variants', 'columns.variant', 'conclusions.priority', 'signalStatus.retained', 'objectStates.unique', 'reasons.identical', 'common.moreNames']) assert.equal(t.has('abapCompare.' + key), true, key);
  const langFile = JSON.parse(fs.readFileSync(path.join(ROOT, '.agents/sap/authoring/lang/zh-CN/abapCompare.json'), 'utf8'));
  assert.deepEqual(Object.keys(langFile), ['abapCompare']);
  const manifest = parseYaml(fs.readFileSync(path.join(ROOT, '.agents/skills/abap-compare/skill.yaml'), 'utf8'));
  assert.equal(manifest.name, 'abap-compare'); assert.equal(manifest.version, '0.8.0');
  assert.deepEqual(manifest.capabilities, { required: [], optional: [] });
  assert.deepEqual(manifest.dependsOn, ['sap-setup']);
  assert.equal(manifest.produces.length, 3);
  assert.match(manifest.artifacts[0], /abap\/compare\/<id>\/<id>-abap-compare-zh-CN\.html$/);
  assert.ok(manifest.notIncluded.length >= 3 && manifest.references.length >= 3);
  const skillText = fs.readFileSync(path.join(ROOT, '.agents/skills/abap-compare/SKILL.md'), 'utf8');
  const fmMatch = skillText.match(/^---\n([\s\S]*?)\n---\n/); assert.ok(fmMatch);
  const fm = parseYaml(fmMatch[1]);
  assert.deepEqual(Object.keys(fm).sort(), ['description', 'name']); assert.equal(fm.name, 'abap-compare');
  assert.ok(fm.description.length > 20 && fm.description.length <= 1024);
  assert.ok(skillText.split('\n').length <= 500); assert.match(skillText, /AGENT\.md/);
  assert.doesNotMatch(skillText, /mcp__[a-z]/i);
});
