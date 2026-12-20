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
  MODES, TEMPLATES, STEP_KINDS, MESSAGE_TYPES, CHECK_MESSAGE_TYPES, WARNING_CODES, MAX_SOURCE_BYTES,
  detectWriteIntent, buildUnifiedDiff, ABAP_BUILD_VERSION,
} from '../.agents/sap/toolkit/lib/abap-build.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SETUP = path.join(ROOT, '.agents/skills/sap-setup/scripts/sap-setup.mjs');
const CLI = path.join(ROOT, '.agents/skills/abap-build/scripts/abap-build.mjs');
const LIB = path.join(ROOT, '.agents/sap/toolkit/lib');
const LANG = path.join(ROOT, '.agents/sap/authoring/lang/zh-CN/abapBuild.json');
const FENCE = String.fromCharCode(96).repeat(3);

function tempDir(t) { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sap-agent-pack-abap-build-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); return dir; }
function writeJson(file, value) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(value, null, 2)); return file; }
function run(script, args, cwd) { return spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' }); }
function hash(file) { return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'); }
function shaText(text) { return crypto.createHash('sha256').update(text, 'utf8').digest('hex'); }
function runDirs(dir) { const base = path.join(dir, '.sap-workbench', 'runs'); return fs.existsSync(base) ? fs.readdirSync(base).sort() : []; }
function initProject(t) {
  const dir = tempDir(t);
  const answers = writeJson(path.join(dir, 'inputs/setup.json'), { projectCode: 'BLD-TEST', projectName: 'ABAP 构建计划项目（示例）', language: 'zh-CN', businessCountries: ['CN'], modules: ['MM'] });
  const res = run(SETUP, ['init', '--answers', answers], dir);
  assert.equal(res.status, 0, res.stderr);
  return dir;
}
function assertClean(text) { assert.doesNotMatch(text, /MISSING_I18N|undefined|\{[a-zA-Z][A-Za-z0-9_]*\}/); }

function baseBuildSnapshot() {
  return {
    schemaVersion: 1,
    meta: { id: 'BLD-2027-01', synthetic: true, capturedAt: '2027-01-18T09:00:00+08:00', source: '合成样例：构建计划评审底稿', system: { sid: 'DEV', client: '100' } },
    mode: 'create-program',
    template: 'report',
    target: { name: 'ZMMR_PO_LIST', package: '$TMP', description: '采购订单只读列表草稿' },
    spec: {
      purpose: '按采购订单号读取采购订单行项目并输出清单',
      author: '示例开发',
      parameters: [
        { name: 'p_ebeln', label: '采购订单号', kind: 'param', type: 'ebeln' },
        { name: 's_werks', label: '工厂', kind: 'select-option', type: 'ekpo-werks' },
      ],
      selects: [{ fields: ['ebeln', 'ebelp'], from: 'ekpo', where: 'EBELN = P_EBELN', into: 'gt_data' }],
      authorityChecks: [{ object: 'M_BEST_ORDER', field: 'ACTVT', value: "'03'" }],
      steps: [
        { kind: 'write', loop: 'gt_data', text: '采购订单行', value: 'ebeln' },
        { kind: 'write', text: '共计', value: 'LINES( GT_DATA )' },
        { kind: 'message', type: 'S', text: '查询完成' },
        { kind: 'check', condition: 'GT_DATA IS INITIAL', message: '未找到采购订单行', type: 'E' },
        { kind: 'call', function: 'zmm_get_price', exporting: [{ name: 'iv_matnr', value: 'P_EBELN' }], importing: [{ name: 'ev_price', target: 'lv_price' }], exceptions: ['not_found'] },
        { kind: 'comment', text: '以下为人工确认点\n请核对权限与选择条件' },
      ],
    },
    requirements: ['离线生成可审查的 ABAP 源码草稿'],
    acceptanceCriteria: ['人工审查通过并完成目标系统 ATC 后才可进入传输流程'],
  };
}

function classSnapshot() {
  return {
    schemaVersion: 1,
    meta: { id: 'BLD-CLASS-01', synthetic: true, capturedAt: '2027-01-18T09:30:00+08:00', source: '合成样例：类构建计划' },
    mode: 'create-program',
    template: 'class',
    target: { name: 'ZCL_MM_PO_SERVICE', package: 'ZMM_DEV', transport: 'DEVK900123', description: '采购订单读取服务草稿' },
    spec: {
      purpose: '封装采购订单行项目的离线读取方法',
      author: '示例开发',
      parameters: [{ name: 'iv_ebeln', label: '采购订单号', type: 'ebeln' }],
      selects: [{ fields: '*', from: 'ekpo', where: 'EBELN = IV_EBELN', into: 'gt_data' }],
      authorityChecks: [{ object: 'M_BEST_ORDER', field: 'ACTVT', value: "'03'" }],
      steps: [
        { kind: 'comment', text: '入口参数为空时不查询数据库' },
        { kind: 'check', condition: 'IV_EBELN IS INITIAL', message: '采购订单号不能为空', type: 'E' },
        { kind: 'message', type: 'S', text: '读取完成' },
        { kind: 'call', function: 'ZMM_GET_PRICE', exporting: [{ name: 'iv_ebeln', value: 'IV_EBELN' }], importing: [{ name: 'ev_price', target: 'lv_price' }], exceptions: ['not_found'] },
      ],
    },
    requirements: ['封装可审查的类方法草稿'],
    acceptanceCriteria: ['人工审查与目标系统 ATC 通过'],
  };
}

test('abap-build 单元：Myers unified diff、写入意图检测与常量', () => {
  assert.equal(ABAP_BUILD_VERSION, '0.6.0');
  assert.deepEqual(MODES, ['create-program', 'update-program']);
  assert.deepEqual(TEMPLATES, ['report', 'class']);
  assert.deepEqual(STEP_KINDS, ['write', 'message', 'check', 'call', 'comment']);
  assert.deepEqual(MESSAGE_TYPES, ['S', 'E', 'W', 'I']);
  assert.deepEqual(CHECK_MESSAGE_TYPES, ['E', 'W']);
  assert.equal(detectWriteIntent(['--snapshot', 'x.json', '--apply']), '--apply');
  assert.equal(detectWriteIntent(['--mode=apply', '--snapshot', 'x']), '--mode=apply');
  assert.equal(detectWriteIntent(['--mode', 'write']), '--mode');
  assert.equal(detectWriteIntent(['--snapshot', 'x', '--execute']), '--execute');
  assert.equal(detectWriteIntent(['--snapshot', 'x', '--unknown']), null);
  assert.equal(detectWriteIntent(['--mode', 'preview']), null);

  const changed = buildUnifiedDiff(['A', 'B', 'C', 'D'], ['A', 'B2', 'C', 'D', 'E'], 'ZDEMO.abap');
  assert.match(changed.text, /^--- a\/ZDEMO\.abap\n\+\+\+ b\/ZDEMO\.abap\n@@ /);
  assert.match(changed.text, /-B\n\+B2\n/);
  assert.match(changed.text, /\+E\n/);
  assert.equal(changed.addedLines, 2);
  assert.equal(changed.removedLines, 1);
  assert.ok(changed.hunks >= 1);
  const noChange = buildUnifiedDiff(['A'], ['A'], 'ZDEMO.abap');
  assert.equal(noChange.text, ''); assert.equal(noChange.hunks, 0);
  const pureInsert = buildUnifiedDiff(['A'], ['A', 'B'], 'ZDEMO.abap');
  assert.match(pureInsert.text, /@@ -1,1 \+1,2 @@/);
  const pureDelete = buildUnifiedDiff(['A', 'B'], ['A'], 'ZDEMO.abap');
  assert.match(pureDelete.text, /-B/); assert.equal(pureDelete.removedLines, 1); assert.equal(pureDelete.addedLines, 0);
  const emptyOld = buildUnifiedDiff([], ['A'], 'ZDEMO.abap');
  assert.match(emptyOld.text, /@@ -0,0 \+1,1 @@/);
  const oldMany = Array.from({ length: 20 }, (_, i) => 'L' + i);
  const newMany = oldMany.map((line, i) => (i === 2 || i === 15 ? 'X' + i : line));
  const multi = buildUnifiedDiff(oldMany, newMany, 'Z.abap');
  assert.ok(multi.hunks >= 2, '相隔较远的改动应形成多个 hunk');
});

test('abap-build：create-program report 模板生成真实源码、报告、证据与合成声明', (t) => {
  const dir = initProject(t);
  const snapshot = baseBuildSnapshot();
  const sf = writeJson(path.join(dir, 'inputs/build.json'), snapshot);
  const before = hash(sf);
  const res = run(CLI, ['--snapshot', 'inputs/build.json'], dir);
  assert.equal(res.status, 0, res.stderr);
  assert.equal(res.stderr, '');
  const out = JSON.parse(res.stdout);
  const id = 'BLD-2027-01';
  assert.equal(out.ok, true); assert.equal(out.skill, 'abap-build'); assert.equal(out.reportId, id); assert.equal(out.snapshotId, id);
  assert.equal(out.mode, 'create-program'); assert.equal(out.template, 'report'); assert.equal(out.state, 'offlineBuilt');
  assert.equal(out.snapshotSynthetic, true); assert.equal(out.tone, 'amber');
  assert.deepEqual(out.warnings, []);
  assert.equal(out.htmlPath, 'sap-artifacts/builds/abap/' + id + '/' + id + '-abap-build-zh-CN.html');
  assert.equal(out.markdownPath, 'sap-artifacts/builds/abap/' + id + '/' + id + '-abap-build-zh-CN.md');
  assert.equal(out.jsonPath, 'sap-artifacts/builds/abap/' + id + '/' + id + '-abap-build-zh-CN.json');
  assert.equal(out.sourcePath, 'sap-artifacts/builds/abap/' + id + '/' + id + '-ZMMR_PO_LIST.abap');
  assert.equal(out.patchPath, null);
  for (const key of ['htmlPath', 'markdownPath', 'jsonPath', 'sourcePath']) assert.ok(fs.existsSync(path.join(dir, out[key])), key);
  assert.ok(!fs.existsSync(path.join(dir, 'sap-artifacts/builds/abap/' + id + '/' + id + '-ZMMR_PO_LIST.abap.patch')));

  const rs = out.resultSummary;
  assert.equal(rs.mode, 'create-program'); assert.equal(rs.objectKind, 'program'); assert.equal(rs.state, 'offlineBuilt');
  assert.deepEqual(rs.object, { name: 'ZMMR_PO_LIST', package: '$TMP', transport: null, description: '采购订单只读列表草稿' });
  assert.equal(rs.existing.provided, false); assert.equal(rs.existing.sha256, null);
  assert.deepEqual(rs.diff, { available: false, changed: false, addedLines: 0, removedLines: 0, hunks: 0 });
  assert.deepEqual(rs.parameters, { total: 2, params: 1, selectOptions: 1 });
  assert.equal(rs.selects, 1); assert.equal(rs.authorityChecks, 1);
  assert.deepEqual(rs.steps, { total: 6, byKind: { write: 2, message: 1, check: 1, call: 1, comment: 1 } });
  assert.deepEqual(rs.warnings, { total: 0, codes: [] });
  assert.deepEqual(rs.write, { intent: false, capability: 'unavailable', applied: false });
  assert.deepEqual(rs.reasonCodes, ['OFFLINE_BUILD_ONLY']);
  assert.equal(rs.requirements, 1); assert.equal(rs.acceptanceCriteria, 1);

  const source = fs.readFileSync(path.join(dir, out.sourcePath), 'utf8');
  assert.equal(Buffer.byteLength(source, 'utf8'), rs.source.bytes);
  assert.equal(shaText(source), rs.source.sha256);
  assert.equal(source.split('\n').length - 1, rs.source.lines);
  const mustHave = [
    '* 离线构建草稿（abap-build v0.6.0，模式 新建（create-program），模板 报表程序（report））',
    '本文件尚未在 SAP 中创建/修改/激活，也未读回校验；不得视为已激活或可上线即用。必须经过代码审查、ATC 检查、传输释放与写入前明确确认。',
    '* 对象: ZMMR_PO_LIST | 包: $TMP | 传输: 本地（$TMP，无传输请求）',
    '* 用途: 按采购订单号读取采购订单行项目并输出清单',
    '* 作者: 示例开发',
    'REPORT ZMMR_PO_LIST.',
    'TABLES: EKPO.',
    'PARAMETERS P_EBELN TYPE EBELN.',
    'SELECT-OPTIONS S_WERKS FOR EKPO-WERKS.',
    'DATA GT_DATA TYPE STANDARD TABLE OF EKPO WITH EMPTY KEY.',
    "AUTHORITY-CHECK OBJECT 'M_BEST_ORDER'",
    "  ID 'ACTVT' FIELD '03'.",
    'IF sy-subrc <> 0.',
    "  MESSAGE '权限检查未通过：M_BEST_ORDER / ACTVT' TYPE 'E'.",
    'SELECT EBELN EBELP FROM EKPO INTO CORRESPONDING FIELDS OF TABLE GT_DATA WHERE EBELN = P_EBELN.',
    'LOOP AT GT_DATA INTO DATA(LS_OUT_1).',
    "  WRITE: / '采购订单行', LS_OUT_1-EBELN.",
    'ENDLOOP.',
    "WRITE: / '共计', LINES( GT_DATA ).",
    "MESSAGE '查询完成' TYPE 'S'.",
    'IF GT_DATA IS INITIAL.',
    "  MESSAGE '未找到采购订单行' TYPE 'E'.",
    "CALL FUNCTION 'ZMM_GET_PRICE'",
    '    IV_MATNR = P_EBELN',
    '    EV_PRICE = LV_PRICE',
    '    NOT_FOUND = 1',
    '    OTHERS = 2.',
    "  MESSAGE '调用函数 ZMM_GET_PRICE 失败' TYPE 'E'.",
    '* 以下为人工确认点',
    '* 请核对权限与选择条件',
    '* 离线构建结束（未写入 SAP）',
  ];
  for (const text of mustHave) assert.ok(source.includes(text), '源码应包含: ' + text);
  assert.ok(source.endsWith('\n')); assert.ok(!source.includes('\r'));

  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.kind, 'abap-build'); assert.equal(report.id, id); assert.equal(report.language, 'zh-CN');
  assert.equal(report.snapshot.id, id); assert.equal(report.snapshot.synthetic, true); assert.equal(report.snapshot.sha256, before);
  assert.equal(report.snapshot.source, '合成样例：构建计划评审底稿');
  assert.equal(report.build.state, 'offlineBuilt'); assert.equal(report.build.writeGate.applied, false);
  assert.equal(report.build.generatedSource, source); assert.equal(report.build.diff.available, false);
  assert.deepEqual(report.warnings, []); assert.equal(report.spec.steps.length, 6);
  assert.equal(report.spec.steps[4].function, 'ZMM_GET_PRICE');
  assert.deepEqual(report.sections.map((s) => s.id), ['scope', 'parameters', 'selects', 'authorityChecks', 'steps', 'generatedSource', 'sourceDiff', 'requirements', 'acceptance', 'checklist', 'warnings', 'writeGate']);
  const paramRows = report.sections.find((s) => s.id === 'parameters').rows;
  assert.equal(paramRows.length, 2);
  assert.equal(paramRows[0][0].text, 'P_EBELN'); assert.equal(paramRows[0][1].text, 'EBELN'); assert.equal(paramRows[0][2].badge, '参数'); assert.equal(paramRows[0][3], '采购订单号');
  assert.equal(paramRows[1][2].badge, '选择选项'); assert.equal(paramRows[1][3], '工厂');
  const selectRows = report.sections.find((s) => s.id === 'selects').rows;
  assert.equal(selectRows[0][1].text, 'EBELN EBELP'); assert.equal(selectRows[0][2].text, 'EKPO'); assert.equal(selectRows[0][3].text, 'EBELN = P_EBELN'); assert.equal(selectRows[0][4].text, 'GT_DATA');
  const stepItems = report.sections.find((s) => s.id === 'steps').items;
  assert.equal(stepItems.length, 6); assert.equal(stepItems[0].badge, '输出'); assert.match(stepItems[0].body, /遍历 GT_DATA/); assert.match(stepItems[0].body, /LS_OUT_1/);
  assert.equal(stepItems[4].badge, '函数调用'); assert.ok(stepItems[4].body.includes('ZMM_GET_PRICE'));
  const checklist = report.sections.find((s) => s.id === 'checklist');
  assert.equal(checklist.rows.length, 5);
  assert.equal(checklist.rows[0][2].badge, '未执行'); assert.equal(checklist.rows[3][2].badge, '不可用'); assert.equal(checklist.rows[3][2].tone, 'red');
  assert.equal(checklist.rows[4][2].badge, '不可用');
  const writeGate = report.sections.find((s) => s.id === 'writeGate');
  assert.equal(writeGate.paragraphs.length, 3);
  assert.ok(writeGate.paragraphs.join(' ').includes('WRITE_CAPABILITY_UNAVAILABLE'));
  assert.ok(writeGate.paragraphs.join(' ').includes('未授权'));
  assert.ok(report.notices.some((n) => n.includes('不连接 SAP')));
  assert.ok(report.notices.some((n) => n.includes('尚未在 SAP 中创建、修改、激活')));
  const kpi = Object.fromEntries(report.kpis.map((k) => [k.label, k.value]));
  assert.equal(kpi['构建模式'], '新建（create-program）');
  assert.equal(kpi['目标对象'], 'ZMMR_PO_LIST');
  assert.equal(kpi['生成源码行数'], String(rs.source.lines));
  assert.equal(kpi['声明步骤'], '6');
  assert.equal(kpi['更新差异'], '—');
  assert.equal(kpi['警告'], '0');
  assert.equal(report.sections.find((s) => s.id === 'sourceDiff').items.length, 0);
  assert.ok(report.sections.find((s) => s.id === 'sourceDiff').emptyText.includes('create-program'));
  assert.match(report.summary, /对象 ZMMR_PO_LIST/); assert.match(report.verdict, /离线构建工件已生成/); assert.match(report.verdict, /未连接或写入 SAP/);

  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  const md = fs.readFileSync(path.join(dir, out.markdownPath), 'utf8');
  assert.match(html, /<html lang="zh-CN">/); assert.match(html, /<meta name="viewport"/);
  assert.match(html, /<header class="hero hero-amber">/);
  assert.match(html, /ABAP 离线构建计划与源码草稿/);
  assert.match(html, /合成样例数据，仅用于功能验证/);
  assert.match(html, /sap-agent-pack v0\.6\.0/);
  assert.ok(html.includes('REPORT ZMMR_PO_LIST.'));
  assert.match(html, /class="code"/);
  assert.match(html, /当前基线没有 SAP 写入连接器\/绑定/);
  assert.match(html, /写入前后必须执行的检查/);
  assert.doesNotMatch(html, /<script[^>]*src=|<link[^>]*rel="stylesheet"|<script>/i);
  assert.ok(html.includes('不得视为已激活'));
  assert.ok(html.includes('尚未在 SAP 中创建、修改、激活'));
  assertClean(html);
  assert.match(md, /^# ABAP 离线构建计划与源码草稿/m);
  assert.match(md, /合成样例数据，仅用于功能验证/);
  assert.match(md, /REPORT ZMMR_PO_LIST\./);
  assert.ok(md.includes('## 生成源码草稿'));
  assert.ok(md.includes('## 写入门禁与未执行声明'));
  assert.ok(md.includes(FENCE + 'text'));
  assertClean(md);

  const runDir = path.join(dir, '.sap-workbench/runs', out.runId);
  const runJson = JSON.parse(fs.readFileSync(path.join(runDir, 'run.json'), 'utf8'));
  assert.equal(runJson.skill, 'abap-build'); assert.equal(runJson.status, 'completed'); assert.equal(runJson.stage, 'realize');
  assert.equal(runJson.inputs.snapshotId, id); assert.equal(runJson.inputs.reportId, id); assert.equal(runJson.inputs.snapshotSha256, before);
  assert.equal(runJson.inputs.snapshotSynthetic, true); assert.equal(runJson.inputs.mode, 'create-program'); assert.equal(runJson.inputs.template, 'report');
  assert.equal(runJson.outputs.length, 4);
  const outputPaths = new Set(runJson.outputs.map((o) => o.path));
  for (const p of [out.htmlPath, out.jsonPath, out.markdownPath, out.sourcePath]) assert.ok(outputPaths.has(p), 'outputs 缺少 ' + p);
  assert.ok(runJson.outputs.some((o) => o.type === 'abap-source-draft' && o.path === out.sourcePath));
  assert.deepEqual(runJson.warnings, []); assert.equal(runJson.summary.state, 'offlineBuilt'); assert.equal(runJson.summary.sourceSha256, rs.source.sha256);
  assert.equal(runJson.summary.write.applied, false);
  const ev = fs.readFileSync(path.join(runDir, 'evidence.jsonl'), 'utf8');
  for (const type of ['snapshot-read', 'write-gate-checked', 'build-validated', 'source-draft-generated', 'abap-build-rendered', 'run-finished']) assert.ok(ev.includes('"type":"' + type + '"'), '证据缺少 ' + type);
  assert.ok(ev.includes('"status":"inferred"')); assert.ok(ev.includes('"status":"observed"'));
  assert.ok(ev.includes('"writeCapability":"unavailable"')); assert.ok(ev.includes(before));
  assert.equal(hash(sf), before, '输入快照不得被改写');
  assert.deepEqual(fs.readdirSync(path.join(dir, 'sap-artifacts/builds/abap')), [id]);
});

test('abap-build：create-program class 模板生成类定义/实现，参数转 IMPORTING，无 TABLES/write', (t) => {
  const dir = initProject(t);
  const snapshot = classSnapshot();
  snapshot.target.name = 'zcl_mm_po_service';
  snapshot.target.transport = 'devk900123';
  const sf = writeJson(path.join(dir, 'inputs/class.json'), snapshot);
  const before = hash(sf);
  const res = run(CLI, ['--snapshot', 'inputs/class.json'], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.reportId, 'BLD-CLASS-01'); assert.equal(out.mode, 'create-program'); assert.equal(out.template, 'class');
  assert.equal(out.tone, 'amber'); assert.equal(out.state, 'offlineBuilt'); assert.deepEqual(out.warnings, []);
  assert.deepEqual(out.object, { name: 'ZCL_MM_PO_SERVICE', package: 'ZMM_DEV', transport: 'DEVK900123', description: '采购订单读取服务草稿' });
  assert.equal(out.resultSummary.objectKind, 'class');
  assert.ok(out.resultSummary.source.bytes > 0);
  assert.equal(out.sourcePath, 'sap-artifacts/builds/abap/BLD-CLASS-01/BLD-CLASS-01-ZCL_MM_PO_SERVICE.abap');
  const source = fs.readFileSync(path.join(dir, out.sourcePath), 'utf8');
  const mustHave = [
    '* 离线构建草稿（abap-build v0.6.0，模式 新建（create-program），模板 类（class））',
    'CLASS ZCL_MM_PO_SERVICE DEFINITION',
    '  PUBLIC',
    '  FINAL',
    '  CREATE PUBLIC.',
    '  PUBLIC SECTION.',
    '    METHODS RUN',
    '      IMPORTING',
    '        VALUE(IV_EBELN) TYPE EBELN OPTIONAL.',
    'ENDCLASS.',
    'CLASS ZCL_MM_PO_SERVICE IMPLEMENTATION.',
    '  METHOD RUN.',
    'DATA GT_DATA TYPE STANDARD TABLE OF EKPO WITH EMPTY KEY.',
    'SELECT * FROM EKPO INTO CORRESPONDING FIELDS OF TABLE GT_DATA WHERE EBELN = IV_EBELN.',
    '* 入口参数为空时不查询数据库',
    'IF IV_EBELN IS INITIAL.',
    "  MESSAGE '采购订单号不能为空' TYPE 'E'.",
    "MESSAGE '读取完成' TYPE 'S'.",
    "CALL FUNCTION 'ZMM_GET_PRICE'",
    '    IV_EBELN = IV_EBELN',
    '    EV_PRICE = LV_PRICE',
    '    OTHERS = 2.',
    '  ENDMETHOD.',
    'ENDCLASS.',
  ];
  for (const text of mustHave) assert.ok(source.includes(text), '类源码应包含: ' + text);
  assert.ok(!source.includes('TABLES:'));
  assert.ok(!source.includes('WRITE:'));
  assert.ok(!source.includes('REPORT '));
  assert.ok(source.includes('\n    DATA GT_DATA')); assert.ok(source.includes('\n* 入口参数为空时不查询数据库'));

  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.build.template, 'class'); assert.equal(report.build.objectKind, 'class');
  assert.equal(report.spec.parameters[0].name, 'IV_EBELN'); assert.equal(report.spec.parameters[0].type, 'EBELN'); assert.equal(report.spec.parameters[0].kind, 'param');
  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  assert.match(html, /CLASS ZCL_MM_PO_SERVICE DEFINITION/); assert.match(html, /ZCL_MM_PO_SERVICE/); assertClean(html);
  assert.ok(!html.includes('<header class="hero hero-green">'));
  assert.equal(hash(sf), before, '输入快照不得被改写');
  const runJson = JSON.parse(fs.readFileSync(path.join(dir, '.sap-workbench/runs', out.runId, 'run.json'), 'utf8'));
  assert.equal(runJson.inputs.template, 'class'); assert.equal(runJson.outputs.length, 4);
});

test('abap-build：update-program 整文件重建生成 unified diff/patch，并区分 UPDATE_REBUILDS_SOURCE 与 NO_SOURCE_CHANGE', (t) => {
  const dir = initProject(t);
  const base = baseBuildSnapshot();
  writeJson(path.join(dir, 'inputs/create.json'), base);
  let res = run(CLI, ['--snapshot', 'inputs/create.json'], dir);
  assert.equal(res.status, 0, res.stderr);
  const created = JSON.parse(res.stdout);
  const createdSource = fs.readFileSync(path.join(dir, created.sourcePath), 'utf8');

  const update = baseBuildSnapshot();
  update.meta.id = 'BLD-UP-01';
  update.mode = 'update-program';
  update.target.existingSource = createdSource + '* 旧的手工注释会被整文件重建移除\n';
  update.spec.purpose = '更新后的用途：按采购订单号读取并展示采购订单行项目';
  update.spec.steps.push({ kind: 'message', type: 'S', text: '更新版本已就绪' });
  const updateFile = writeJson(path.join(dir, 'inputs/update.json'), update);
  const updateBefore = hash(updateFile);
  res = run(CLI, ['--snapshot', 'inputs/update.json'], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.reportId, 'BLD-UP-01'); assert.equal(out.mode, 'update-program'); assert.equal(out.state, 'offlineBuilt');
  assert.deepEqual(out.warnings, ['UPDATE_REBUILDS_SOURCE']);
  assert.equal(out.patchPath, 'sap-artifacts/builds/abap/BLD-UP-01/BLD-UP-01-ZMMR_PO_LIST.abap.patch');
  assert.ok(fs.existsSync(path.join(dir, out.patchPath)));
  const rs = out.resultSummary;
  assert.equal(rs.existing.provided, true); assert.equal(rs.existing.sha256, shaText(createdSource + '* 旧的手工注释会被整文件重建移除\n'));
  assert.equal(rs.diff.available, true); assert.equal(rs.diff.changed, true); assert.ok(rs.diff.addedLines > 0); assert.ok(rs.diff.removedLines > 0); assert.ok(rs.diff.hunks >= 1);
  assert.ok(rs.reasonCodes.includes('OFFLINE_BUILD_ONLY')); assert.ok(rs.reasonCodes.includes('UPDATE_REBUILDS_SOURCE'));
  const patch = fs.readFileSync(path.join(dir, out.patchPath), 'utf8');
  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.build.diff.unified, patch);
  assert.ok(patch.startsWith('--- a/ZMMR_PO_LIST.abap\n+++ b/ZMMR_PO_LIST.abap\n'));
  assert.match(patch, /@@ -\d+,\d+ \+\d+,\d+ @@/);
  assert.ok(patch.includes('-* 旧的手工注释会被整文件重建移除'), 'patch 应显示被移除的旧行');
  assert.ok(patch.includes('+* 用途: 更新后的用途：按采购订单号读取并展示采购订单行项目'), 'patch 应显示新增的用途行');
  const newSource = fs.readFileSync(path.join(dir, out.sourcePath), 'utf8');
  assert.ok(!newSource.includes('旧的手工注释会被整文件重建移除'));
  assert.match(newSource, /更新后的用途/);
  assert.ok(newSource.includes("MESSAGE '更新版本已就绪' TYPE 'S'."));
  const diffSection = report.sections.find((s) => s.id === 'sourceDiff');
  assert.equal(diffSection.items.length, 1); assert.equal(diffSection.items[0].code, patch); assert.equal(diffSection.items[0].title, 'BLD-UP-01-ZMMR_PO_LIST.abap.patch');
  assert.match(report.sections.find((s) => s.id === 'warnings').items[0].title, /UPDATE_REBUILDS_SOURCE/);
  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  assert.match(html, /UPDATE_REBUILDS_SOURCE/); assert.match(html, /与既有源码的差异/); assert.ok(html.includes('@@ -'));
  assertClean(html);
  assertClean(fs.readFileSync(path.join(dir, out.markdownPath), 'utf8'));
  assert.equal(report.sections.find((s) => s.id === 'sourceDiff').items[0].badge, 'Unified diff');
  const runJson1 = JSON.parse(fs.readFileSync(path.join(dir, '.sap-workbench/runs', out.runId, 'run.json'), 'utf8'));
  assert.equal(runJson1.outputs.length, 5);
  assert.ok(runJson1.outputs.some((o) => o.type === 'abap-update-patch' && o.path === out.patchPath));
  assert.deepEqual(runJson1.warnings, ['UPDATE_REBUILDS_SOURCE']);
  assert.equal(hash(updateFile), updateBefore, '输入快照不得被改写');

  const update2 = baseBuildSnapshot();
  update2.meta.id = 'BLD-UP-02';
  update2.mode = 'update-program';
  update2.target.existingSource = newSource;
  update2.spec.purpose = '更新后的用途：按采购订单号读取并展示采购订单行项目';
  update2.spec.steps.push({ kind: 'message', type: 'S', text: '更新版本已就绪' });
  const update2File = writeJson(path.join(dir, 'inputs/update2.json'), update2);
  const u2Before = hash(update2File);
  res = run(CLI, ['--snapshot', 'inputs/update2.json'], dir);
  assert.equal(res.status, 0, res.stderr);
  const out2 = JSON.parse(res.stdout);
  assert.equal(out2.state, 'noChange'); assert.deepEqual(out2.warnings, ['NO_SOURCE_CHANGE']); assert.equal(out2.patchPath, null);
  assert.equal(out2.resultSummary.diff.available, true); assert.equal(out2.resultSummary.diff.changed, false); assert.equal(out2.resultSummary.diff.hunks, 0);
  assert.ok(!fs.existsSync(path.join(dir, 'sap-artifacts/builds/abap/BLD-UP-02/BLD-UP-02-ZMMR_PO_LIST.abap.patch')));
  const report2 = JSON.parse(fs.readFileSync(path.join(dir, out2.jsonPath), 'utf8'));
  const diff2 = report2.sections.find((s) => s.id === 'sourceDiff');
  assert.equal(diff2.items.length, 0); assert.ok(diff2.emptyText.includes('NO_SOURCE_CHANGE'));
  assert.equal(report2.build.patchFileName, null);
  assert.match(report2.verdict, /NO_SOURCE_CHANGE/); assert.match(report2.verdict, /未连接或写入 SAP/);
  const html2 = fs.readFileSync(path.join(dir, out2.htmlPath), 'utf8');
  assert.match(html2, /NO_SOURCE_CHANGE/); assert.match(html2, /<header class="hero hero-amber">/); assertClean(html2);
  const runJson2 = JSON.parse(fs.readFileSync(path.join(dir, '.sap-workbench/runs', out2.runId, 'run.json'), 'utf8'));
  assert.equal(runJson2.outputs.length, 4); assert.deepEqual(runJson2.warnings, ['NO_SOURCE_CHANGE']);
  assert.equal(hash(update2File), u2Before);

  const unsafe = baseBuildSnapshot(); unsafe.meta.id = 'BLD-UP-UNSAFE'; unsafe.mode = 'update-program'; unsafe.target.existingSource = 'REPORT ZOTHER_PROGRAM.\nWRITE / 1.\n';
  const runsBefore = runDirs(dir);
  res = run(CLI, ['--snapshot', writeJson(path.join(dir, 'inputs/unsafe.json'), unsafe)], dir);
  assert.equal(res.status, 1); assert.equal(JSON.parse(res.stderr).error.code, 'UNSAFE_UPDATE_TARGET');
  assert.ok(!fs.existsSync(path.join(dir, 'sap-artifacts/builds/abap/BLD-UP-UNSAFE')));
  assert.deepEqual(runDirs(dir), runsBefore);

  const include = baseBuildSnapshot(); include.meta.id = 'BLD-UP-INCLUDE'; include.mode = 'update-program'; include.target.existingSource = 'REPORT ZMMR_PO_LIST.\nINCLUDE zmmr_po_list_top.\n';
  res = run(CLI, ['--snapshot', writeJson(path.join(dir, 'inputs/include.json'), include)], dir);
  assert.equal(res.status, 1); assert.equal(JSON.parse(res.stderr).error.code, 'UNSAFE_UPDATE_TARGET');
  assert.deepEqual(runDirs(dir), runsBefore);
  assert.ok(!fs.existsSync(path.join(dir, 'sap-artifacts/builds/abap/BLD-UP-INCLUDE')));
});

test('abap-build：警告 NO_AUTHORITY_CHECKS / NO_ACCEPTANCE_CRITERIA、class 无效更新拒绝与成功更新', (t) => {
  const dir = initProject(t);
  const snapshot = baseBuildSnapshot();
  snapshot.meta.id = 'BLD-WARN-01';
  snapshot.spec.authorityChecks = [];
  snapshot.spec.steps.splice(3, 1);
  delete snapshot.acceptanceCriteria;
  delete snapshot.requirements;
  const res = run(CLI, ['--snapshot', writeJson(path.join(dir, 'inputs/warn.json'), snapshot)], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.deepEqual(out.warnings, ['NO_AUTHORITY_CHECKS', 'NO_ACCEPTANCE_CRITERIA']);
  assert.equal(out.resultSummary.warnings.total, 2);
  assert.match(out.verdict, /2 项警告/); assert.match(out.verdict, /未连接或写入 SAP/);
  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.warnings.length, 2); assert.equal(report.warnings[0].code, 'NO_AUTHORITY_CHECKS'); assert.equal(report.warnings[1].code, 'NO_ACCEPTANCE_CRITERIA');
  assert.ok(report.warnings[0].message.includes('AUTHORITY-CHECK'));
  assert.equal(report.sections.find((s) => s.id === 'authorityChecks').rows.length, 0);
  assert.equal(report.sections.find((s) => s.id === 'acceptance').items.length, 0);
  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  assert.match(html, /NO_AUTHORITY_CHECKS/); assert.match(html, /NO_ACCEPTANCE_CRITERIA/); assertClean(html);
  const runJson = JSON.parse(fs.readFileSync(path.join(dir, '.sap-workbench/runs', out.runId, 'run.json'), 'utf8'));
  assert.deepEqual(runJson.warnings, ['NO_AUTHORITY_CHECKS', 'NO_ACCEPTANCE_CRITERIA']);
  assert.deepEqual(runJson.summary.warnings, ['NO_AUTHORITY_CHECKS', 'NO_ACCEPTANCE_CRITERIA']);

  const runsBefore = runDirs(dir);
  const cls = classSnapshot(); cls.mode = 'update-program'; cls.target.existingSource = 'REPORT ZCL_MM_PO_SERVICE.\n';
  let r = run(CLI, ['--snapshot', writeJson(path.join(dir, 'inputs/cls-unsafe1.json'), cls)], dir);
  assert.equal(r.status, 1); assert.equal(JSON.parse(r.stderr).error.code, 'UNSAFE_UPDATE_TARGET');
  cls.target.existingSource = 'CLASS ZCL_MM_PO_SERVICE DEFINITION PUBLIC FINAL CREATE PUBLIC.\nENDCLASS.\n';
  r = run(CLI, ['--snapshot', writeJson(path.join(dir, 'inputs/cls-unsafe2.json'), cls)], dir);
  assert.equal(r.status, 1); assert.equal(JSON.parse(r.stderr).error.code, 'UNSAFE_UPDATE_TARGET');
  assert.deepEqual(runDirs(dir), runsBefore);
  assert.ok(!fs.existsSync(path.join(dir, 'sap-artifacts/builds/abap/BLD-CLASS-01')));

  const clsOk = classSnapshot(); clsOk.meta.id = 'BLD-CLASS-UP'; clsOk.mode = 'update-program';
  clsOk.target.existingSource = 'CLASS ZCL_MM_PO_SERVICE DEFINITION PUBLIC FINAL CREATE PUBLIC.\n  PUBLIC SECTION.\n    METHODS RUN.\nENDCLASS.\nCLASS ZCL_MM_PO_SERVICE IMPLEMENTATION.\n  METHOD RUN.\n  ENDMETHOD.\nENDCLASS.\n';
  r = run(CLI, ['--snapshot', writeJson(path.join(dir, 'inputs/cls-update.json'), clsOk)], dir);
  assert.equal(r.status, 0, r.stderr);
  const clsOut = JSON.parse(r.stdout);
  assert.equal(clsOut.state, 'offlineBuilt'); assert.deepEqual(clsOut.warnings, ['UPDATE_REBUILDS_SOURCE']);
  assert.ok(fs.existsSync(path.join(dir, clsOut.patchPath)));
  assert.match(fs.readFileSync(path.join(dir, clsOut.patchPath), 'utf8'), /@@ -1,\d+ \+1,\d+ @@/);
});

test('abap-build：写入意图参数一律 WRITE_CAPABILITY_UNAVAILABLE 拒绝，且不写产物/不建 run', (t) => {
  const dir = initProject(t);
  const validFile = writeJson(path.join(dir, 'inputs/build.json'), baseBuildSnapshot());
  const runsBefore = runDirs(dir);
  const buildDir = path.join(dir, 'sap-artifacts/builds');
  const cases = [
    ['--apply'],
    ['--snapshot', 'inputs/build.json', '--apply'],
    ['--snapshot', 'inputs/build.json', '--apply=true'],
    ['--snapshot', 'inputs/build.json', '--execute'],
    ['--snapshot', 'inputs/build.json', '--exec'],
    ['--snapshot', 'inputs/build.json', '--activate'],
    ['--snapshot', 'inputs/build.json', '--deploy'],
    ['--snapshot', 'inputs/build.json', '--create'],
    ['--snapshot', 'inputs/build.json', '--write'],
    ['--snapshot', 'inputs/build.json', '--commit'],
    ['--snapshot', 'inputs/build.json', '--publish'],
    ['--snapshot', 'inputs/build.json', '--release'],
    ['--snapshot', 'inputs/build.json', '--confirm'],
    ['--snapshot', 'inputs/build.json', '--yes'],
    ['--snapshot', 'inputs/build.json', '--force'],
    ['--snapshot', 'inputs/build.json', '--allow-write'],
    ['--snapshot', 'inputs/build.json', '--mode=apply'],
    ['--snapshot', 'inputs/build.json', '--mode', 'write'],
    ['--mode', 'activate', '--snapshot', 'inputs/build.json'],
    ['--apply', '--snapshot', 'inputs/does-not-exist.json'],
    ['--root', dir, '--apply'],
  ];
  for (const args of cases) {
    const res = run(CLI, args, dir);
    assert.equal(res.status, 1, '应退出 1: ' + args.join(' ') + ' stdout=' + res.stdout);
    assert.equal(res.stdout, '', '失败时 stdout 应为空: ' + args.join(' '));
    const err = JSON.parse(res.stderr);
    assert.equal(err.ok, false); assert.equal(err.error.code, 'WRITE_CAPABILITY_UNAVAILABLE', args.join(' ') + ' → ' + res.stderr);
    assert.ok(err.error.message.includes('写入连接器') || err.error.message.includes('写入能力'), '错误消息应说明无写入连接器: ' + err.error.message);
    assert.ok(err.error.message.includes('未授权') || err.error.message.includes('不支持'), '错误消息应说明未授权/不支持写入');
    assert.equal(fs.existsSync(buildDir), false, '写入意图拒绝不得写产物: ' + args.join(' '));
    assert.deepEqual(runDirs(dir), runsBefore, '写入意图拒绝不得建 run: ' + args.join(' '));
  }
  let res = run(CLI, ['--snapshot', 'inputs/build.json', '--bogus'], dir);
  assert.equal(res.status, 1); assert.equal(JSON.parse(res.stderr).error.code, 'INVALID_ARGUMENTS');
  assert.equal(fs.existsSync(buildDir), false); assert.deepEqual(runDirs(dir), runsBefore);
  const empty = tempDir(t);
  res = run(CLI, ['--apply', '--snapshot', validFile], empty);
  assert.equal(res.status, 1); assert.equal(JSON.parse(res.stderr).error.code, 'WRITE_CAPABILITY_UNAVAILABLE');
  assert.equal(fs.existsSync(path.join(empty, 'sap-artifacts')), false);
  assert.equal(fs.existsSync(path.join(empty, '.sap-workbench')), false);
  res = run(CLI, ['--snapshot', 'inputs/build.json'], dir);
  assert.equal(res.status, 0, res.stderr);
  assert.equal(runDirs(dir).length, runsBefore.length + 1);
});

test('abap-build：非法参数与非法快照错误码，失败不写产物/不建 run', (t) => {
  const empty = tempDir(t);
  const emptyFile = writeJson(path.join(empty, 'build.json'), baseBuildSnapshot());
  let res = run(CLI, ['--snapshot', 'build.json'], empty);
  assert.equal(res.status, 1); assert.equal(JSON.parse(res.stderr).error.code, 'NOT_INITIALIZED');
  assert.equal(fs.existsSync(path.join(empty, 'sap-artifacts')), false); assert.equal(fs.existsSync(path.join(empty, '.sap-workbench')), false);

  const dir = initProject(t);
  const buildDir = path.join(dir, 'sap-artifacts/builds');
  const validFile = writeJson(path.join(dir, 'inputs/valid.json'), baseBuildSnapshot());
  const baselineRuns = runDirs(dir);
  const expectFail = (args, code) => {
    const r = run(CLI, args, dir);
    assert.equal(r.status, 1, 'args=' + args.join(' ') + ' stderr=' + r.stderr + ' stdout=' + r.stdout);
    assert.equal(r.stdout, '');
    const err = JSON.parse(r.stderr);
    assert.equal(err.ok, false); assert.equal(err.error.code, code, 'args=' + args.join(' ') + ' got=' + r.stderr);
    assert.ok(err.error.message && err.error.message.length > 0);
    assert.equal(fs.existsSync(buildDir), false, '失败调用不得写产物: ' + args.join(' '));
    assert.deepEqual(runDirs(dir), baselineRuns, '失败调用不得新建 run: ' + args.join(' '));
  };
  expectFail([], 'SNAPSHOT_REQUIRED');
  expectFail(['extra-positional'], 'INVALID_ARGUMENTS');
  expectFail(['--snapshot'], 'INVALID_ARGUMENTS');
  expectFail(['--unknown', 'x'], 'INVALID_ARGUMENTS');
  expectFail(['--snapshot', 'inputs/valid.json', '--id', '../escape'], 'INVALID_ID');
  expectFail(['--snapshot', 'inputs/valid.json', '--id', 'a/b'], 'INVALID_ID');
  expectFail(['--snapshot', 'inputs/valid.json', '--id', ''], 'INVALID_ID');
  expectFail(['--snapshot', 'inputs/valid.json', '--id', 'X'], 'INVALID_ID');
  expectFail(['--snapshot', 'inputs/nope.json'], 'SNAPSHOT_NOT_FOUND');
  expectFail(['--snapshot', 'inputs'], 'SNAPSHOT_NOT_FOUND');
  const badJson = path.join(dir, 'inputs/bad.json'); fs.writeFileSync(badJson, '{ bad');
  expectFail(['--snapshot', 'inputs/bad.json'], 'INVALID_SNAPSHOT_JSON');
  expectFail(['--snapshot', writeJson(path.join(dir, 'inputs/array.json'), [])], 'INVALID_SNAPSHOT');
  expectFail(['--snapshot', writeJson(path.join(dir, 'inputs/v2.json'), { schemaVersion: 2 })], 'UNSUPPORTED_SNAPSHOT_VERSION');

  const metaCases = [
    ['missing-meta', (s) => { delete s.meta; }],
    ['synthetic-missing', (s) => { delete s.meta.synthetic; }],
    ['synthetic-string', (s) => { s.meta.synthetic = 'true'; }],
    ['synthetic-number', (s) => { s.meta.synthetic = 1; }],
    ['id-number', (s) => { s.meta.id = 12345; }],
    ['id-traversal', (s) => { s.meta.id = '../escape'; }],
    ['id-short', (s) => { s.meta.id = 'A'; }],
    ['captured-missing', (s) => { delete s.meta.capturedAt; }],
    ['captured-empty', (s) => { s.meta.capturedAt = '   '; }],
    ['source-missing', (s) => { delete s.meta.source; }],
    ['source-empty', (s) => { s.meta.source = ''; }],
    ['system-array', (s) => { s.meta.system = ['DEV']; }],
    ['system-empty', (s) => { s.meta.system = '   '; }],
  ];
  let n = 0;
  for (const [label, mutate] of metaCases) {
    const snap = baseBuildSnapshot(); snap.meta.id = 'BAD-META-' + (++n); mutate(snap);
    res = run(CLI, ['--snapshot', writeJson(path.join(dir, 'inputs/bad-meta-' + n + '.json'), snap)], dir);
    assert.equal(res.status, 1, label + ': ' + res.stderr);
    assert.equal(JSON.parse(res.stderr).error.code, 'INVALID_SNAPSHOT_META', label + ': ' + res.stderr);
    assert.equal(fs.existsSync(buildDir), false, label + ' 不得写产物');
    assert.deepEqual(runDirs(dir), baselineRuns, label + ' 不得建 run');
  }

  const mutationCases = [
    ['mode-invalid', 'INVALID_SNAPSHOT', (s) => { s.mode = 'delete-program'; }],
    ['template-invalid', 'INVALID_SNAPSHOT', (s) => { s.template = 'alv-report'; }],
    ['template-missing', 'INVALID_SNAPSHOT', (s) => { delete s.template; }],
    ['target-missing', 'INVALID_SNAPSHOT', (s) => { delete s.target; }],
    ['report-name-noncustom', 'INVALID_SNAPSHOT', (s) => { s.target.name = 'MMR_PO_LIST'; }],
    ['report-name-too-short', 'INVALID_SNAPSHOT', (s) => { s.target.name = 'Z'; }],
    ['report-name-illegal-char', 'INVALID_SNAPSHOT', (s) => { s.target.name = 'ZMMR-PO'; }],
    ['package-missing', 'INVALID_SNAPSHOT', (s) => { delete s.target.package; }],
    ['package-invalid', 'INVALID_SNAPSHOT', (s) => { s.target.package = 'DEV'; }],
    ['transport-missing-for-zpkg', 'INVALID_SNAPSHOT', (s) => { s.target.package = 'ZMM_DEV'; }],
    ['transport-with-tmp', 'INVALID_SNAPSHOT', (s) => { s.target.transport = 'DEVK900123'; }],
    ['transport-bad-format', 'INVALID_SNAPSHOT', (s) => { s.target.package = 'ZMM_DEV'; s.target.transport = 'DEV123'; }],
    ['transport-nonstring', 'INVALID_SNAPSHOT', (s) => { s.target.package = 'ZMM_DEV'; s.target.transport = 900123; }],
    ['create-with-existing-source', 'INVALID_SNAPSHOT', (s) => { s.target.existingSource = 'REPORT ZMMR_PO_LIST.\n'; }],
    ['description-nonstring', 'INVALID_SNAPSHOT', (s) => { s.target.description = 42; }],
    ['spec-missing', 'INVALID_SNAPSHOT', (s) => { delete s.spec; }],
    ['purpose-missing', 'INVALID_SNAPSHOT', (s) => { delete s.spec.purpose; }],
    ['purpose-blank', 'INVALID_SNAPSHOT', (s) => { s.spec.purpose = '   '; }],
    ['purpose-too-long', 'INVALID_SNAPSHOT', (s) => { s.spec.purpose = 'x'.repeat(1001); }],
    ['purpose-newline', 'INVALID_SNAPSHOT', (s) => { s.spec.purpose = '第一行\n第二行'; }],
    ['parameters-not-array', 'INVALID_SNAPSHOT', (s) => { s.spec.parameters = {}; }],
    ['parameter-duplicate', 'INVALID_SNAPSHOT', (s) => { s.spec.parameters.push({ name: 'P_EBELN', type: 'ebeln' }); }],
    ['parameter-name-invalid', 'INVALID_SNAPSHOT', (s) => { s.spec.parameters[0].name = '1P_EBELN'; }],
    ['parameter-kind-invalid', 'INVALID_SNAPSHOT', (s) => { s.spec.parameters[0].kind = 'radio'; }],
    ['parameter-type-invalid', 'INVALID_SNAPSHOT', (s) => { s.spec.parameters[0].type = 'mat nr'; }],
    ['select-option-type-missing', 'INVALID_SNAPSHOT', (s) => { delete s.spec.parameters[1].type; }],
    ['select-option-type-shape', 'INVALID_SNAPSHOT', (s) => { s.spec.parameters[1].type = 'ekpo'; }],
    ['selects-not-array', 'INVALID_SNAPSHOT', (s) => { s.spec.selects = 'ekpo'; }],
    ['select-fields-string', 'INVALID_SNAPSHOT', (s) => { s.spec.selects[0].fields = 'EBELN'; }],
    ['select-fields-empty', 'INVALID_SNAPSHOT', (s) => { s.spec.selects[0].fields = []; }],
    ['select-fields-duplicate', 'INVALID_SNAPSHOT', (s) => { s.spec.selects[0].fields = ['EBELN', 'ebeln']; }],
    ['select-fields-mixed-star', 'INVALID_SNAPSHOT', (s) => { s.spec.selects[0].fields = ['*', 'EBELN']; }],
    ['select-from-invalid', 'INVALID_SNAPSHOT', (s) => { s.spec.selects[0].from = 'ek po'; }],
    ['select-into-duplicate', 'INVALID_SNAPSHOT', (s) => { s.spec.selects.push({ fields: '*', from: 'ekko', into: 'gt_data' }); }],
    ['select-into-same-as-param', 'INVALID_SNAPSHOT', (s) => { s.spec.selects[0].into = 'p_ebeln'; }],
    ['select-into-invalid', 'INVALID_SNAPSHOT', (s) => { s.spec.selects[0].into = 'gt-data'; }],
    ['where-statement-injection', 'INVALID_SNAPSHOT', (s) => { s.spec.selects[0].where = 'ebeln = p_ebeln. DELETE FROM ekpo'; }],
    ['where-comment-injection', 'INVALID_SNAPSHOT', (s) => { s.spec.selects[0].where = 'ebeln = p_ebeln " x'; }],
    ['where-semicolon', 'INVALID_SNAPSHOT', (s) => { s.spec.selects[0].where = 'ebeln = p_ebeln;'; }],
    ['where-unclosed-string', 'INVALID_SNAPSHOT', (s) => { s.spec.selects[0].where = "ebeln = 'abc"; }],
    ['where-newline', 'INVALID_SNAPSHOT', (s) => { s.spec.selects[0].where = 'ebeln = p_ebeln\nOR 1 = 1'; }],
    ['authority-not-array', 'INVALID_SNAPSHOT', (s) => { s.spec.authorityChecks = {}; }],
    ['authority-object-missing', 'INVALID_SNAPSHOT', (s) => { delete s.spec.authorityChecks[0].object; }],
    ['authority-value-missing', 'INVALID_SNAPSHOT', (s) => { delete s.spec.authorityChecks[0].value; }],
    ['authority-duplicate', 'INVALID_SNAPSHOT', (s) => { s.spec.authorityChecks.push({ object: 'm_best_order', field: 'actvt', value: "'03'" }); }],
    ['steps-not-array', 'INVALID_SNAPSHOT', (s) => { s.spec.steps = {}; }],
    ['step-unknown-kind', 'INVALID_SNAPSHOT', (s) => { s.spec.steps.push({ kind: 'loop', over: 'gt_data' }); }],
    ['step-duplicate', 'INVALID_SNAPSHOT', (s) => { s.spec.steps.push({ kind: 'message', type: 'S', text: '查询完成' }); }],
    ['step-write-both-empty', 'INVALID_SNAPSHOT', (s) => { s.spec.steps.push({ kind: 'write' }); }],
    ['step-write-loop-undeclared', 'INVALID_SNAPSHOT', (s) => { s.spec.steps.push({ kind: 'write', loop: 'gt_missing', text: 'x' }); }],
    ['step-write-loop-bad-field', 'INVALID_SNAPSHOT', (s) => { s.spec.steps.push({ kind: 'write', loop: 'gt_data', value: 'EBELN. DELETE' }); }],
    ['step-message-type-invalid', 'INVALID_SNAPSHOT', (s) => { s.spec.steps[2].type = 'X'; }],
    ['step-message-text-empty', 'INVALID_SNAPSHOT', (s) => { s.spec.steps[2].text = '  '; }],
    ['step-check-type-invalid', 'INVALID_SNAPSHOT', (s) => { s.spec.steps[3].type = 'S'; }],
    ['step-check-condition-injection', 'INVALID_SNAPSHOT', (s) => { s.spec.steps[3].condition = "gt_data IS INITIAL. MESSAGE 'x' TYPE 'S'"; }],
    ['step-call-function-invalid', 'INVALID_SNAPSHOT', (s) => { s.spec.steps[4].function = '1BAD'; }],
    ['step-call-exporting-dup', 'INVALID_SNAPSHOT', (s) => { s.spec.steps[4].exporting.push({ name: 'IV_MATNR', value: 'p_ebeln' }); }],
    ['step-call-exception-others', 'INVALID_SNAPSHOT', (s) => { s.spec.steps[4].exceptions.push('OTHERS'); }],
    ['step-call-exception-dup', 'INVALID_SNAPSHOT', (s) => { s.spec.steps[4].exceptions.push('NOT_FOUND'); }],
    ['step-call-importing-bad-target', 'INVALID_SNAPSHOT', (s) => { s.spec.steps[4].importing[0].target = 'lv price'; }],
    ['step-comment-blank', 'INVALID_SNAPSHOT', (s) => { s.spec.steps[5].text = '   '; }],
    ['requirements-not-array', 'INVALID_SNAPSHOT', (s) => { s.requirements = '离线'; }],
    ['requirements-empty-item', 'INVALID_SNAPSHOT', (s) => { s.requirements = ['']; }],
    ['acceptance-too-long-item', 'INVALID_SNAPSHOT', (s) => { s.acceptanceCriteria = ['x'.repeat(301)]; }],
    ['update-missing-existing', 'INVALID_SNAPSHOT', (s) => { s.mode = 'update-program'; }],
    ['update-existing-nonstring', 'INVALID_SNAPSHOT', (s) => { s.mode = 'update-program'; s.target.existingSource = ['REPORT ZMMR_PO_LIST.']; }],
    ['update-existing-too-large', 'INVALID_SNAPSHOT', (s) => { s.mode = 'update-program'; s.target.existingSource = 'REPORT ZMMR_PO_LIST.\n' + 'A'.repeat(MAX_SOURCE_BYTES + 10); }],
    ['update-existing-wrong-report', 'UNSAFE_UPDATE_TARGET', (s) => { s.mode = 'update-program'; s.target.existingSource = 'REPORT ZOTHER.\n'; }],
    ['update-existing-include', 'UNSAFE_UPDATE_TARGET', (s) => { s.mode = 'update-program'; s.target.existingSource = 'REPORT ZMMR_PO_LIST.\nINCLUDE ztop.\n'; }],
  ];
  let caseNo = 0;
  for (const [label, code, mutate] of mutationCases) {
    const snap = baseBuildSnapshot(); snap.meta.id = 'BAD-' + String(++caseNo).padStart(3, '0'); mutate(snap);
    const file = writeJson(path.join(dir, 'inputs/bad-' + caseNo + '.json'), snap);
    res = run(CLI, ['--snapshot', path.relative(dir, file)], dir);
    assert.equal(res.status, 1, label + ': ' + res.stdout + ' ' + res.stderr);
    const err = JSON.parse(res.stderr);
    assert.equal(err.ok, false, label); assert.equal(err.error.code, code, label + ': ' + res.stderr);
    assert.ok(err.error.message.length > 0, label);
    assert.equal(fs.existsSync(buildDir), false, label + ' 不得写产物');
    assert.deepEqual(runDirs(dir), baselineRuns, label + ' 不得建 run');
  }

  const classCases = [
    ['class-name-zif', 'INVALID_SNAPSHOT', (s) => { s.target.name = 'ZIF_MM_SERVICE'; }],
    ['class-name-report-style', 'INVALID_SNAPSHOT', (s) => { s.target.name = 'ZMMR_PO_LIST'; }],
    ['class-select-option', 'INVALID_SNAPSHOT', (s) => { s.spec.parameters.push({ name: 's_werks', kind: 'select-option', type: 'EKPO-WERKS' }); }],
    ['class-write-step', 'INVALID_SNAPSHOT', (s) => { s.spec.steps.push({ kind: 'write', text: '输出' }); }],
    ['class-update-existing-report', 'UNSAFE_UPDATE_TARGET', (s) => { s.mode = 'update-program'; s.target.existingSource = 'REPORT ZCL_MM_PO_SERVICE.\n'; }],
    ['class-update-missing-implementation', 'UNSAFE_UPDATE_TARGET', (s) => { s.mode = 'update-program'; s.target.existingSource = 'CLASS ZCL_MM_PO_SERVICE DEFINITION PUBLIC FINAL CREATE PUBLIC.\nENDCLASS.\n'; }],
    ['class-update-include', 'UNSAFE_UPDATE_TARGET', (s) => { s.mode = 'update-program'; s.target.existingSource = 'CLASS ZCL_MM_PO_SERVICE DEFINITION PUBLIC.\nENDCLASS.\nCLASS ZCL_MM_PO_SERVICE IMPLEMENTATION.\nINCLUDE zimpl.\nENDCLASS.\n'; }],
  ];
  for (const [label, code, mutate] of classCases) {
    const snap = classSnapshot(); snap.meta.id = 'BAD-CLS-' + String(++caseNo); mutate(snap);
    res = run(CLI, ['--snapshot', writeJson(path.join(dir, 'inputs/bad-cls-' + caseNo + '.json'), snap)], dir);
    assert.equal(res.status, 1, label + ': ' + res.stdout + ' ' + res.stderr);
    assert.equal(JSON.parse(res.stderr).error.code, code, label + ': ' + res.stderr);
    assert.equal(fs.existsSync(buildDir), false, label + ' 不得写产物');
    assert.deepEqual(runDirs(dir), baselineRuns, label + ' 不得建 run');
  }

  const huge = baseBuildSnapshot(); huge.meta.id = 'BLD-HUGE'; huge.spec.steps = [];
  for (let i = 0; i < 50; i += 1) {
    const exporting = [];
    for (let j = 0; j < 12; j += 1) exporting.push({ name: 'IV_PARAM_' + j, value: "'" + String(i).padStart(2, '0') + j + '-' + 'Z'.repeat(190) + "'" });
    huge.spec.steps.push({ kind: 'call', function: 'ZMM_BIG_CALL_' + i, exporting });
  }
  res = run(CLI, ['--snapshot', writeJson(path.join(dir, 'inputs/huge.json'), huge)], dir);
  assert.equal(res.status, 1, res.stdout); assert.equal(JSON.parse(res.stderr).error.code, 'INVALID_SNAPSHOT');
  assert.match(JSON.parse(res.stderr).error.message, /65536|超过上限/);
  assert.equal(fs.existsSync(buildDir), false); assert.deepEqual(runDirs(dir), baselineRuns);
});

test('abap-build：XSS 转义、--id/--root、非合成报告与输入不变', (t) => {
  const dir = initProject(t);
  const payload = '<script>alert("x")</script><img src=x onerror=alert(1)>';
  const snap = baseBuildSnapshot();
  snap.meta.id = 'BLD-XSS-01'; snap.meta.synthetic = false;
  snap.meta.source = '人工整理 <b>source</b> <script>alert("src")</script>';
  snap.target.description = payload + ' 描述';
  snap.spec.purpose = '用途 <svg onload=alert(2)> 与 <b>粗体</b>';
  snap.spec.author = '<i>author</i>';
  snap.spec.parameters[0].label = '<script>alert("label")</script>';
  snap.spec.steps[1].text = payload + ' 文本';
  snap.spec.steps[2].text = '<script>alert("msg")</script>';
  snap.spec.steps[3].message = '<img src=x onerror=alert(3)>';
  snap.spec.steps[5].text = '<script>alert("comment")</script>\n第二行 <b>bold</b>';
  snap.requirements = ['需求 <script>alert("req")</script>'];
  snap.acceptanceCriteria = ['验收 <img src=x onerror=alert(4)>'];
  const sf = writeJson(path.join(dir, 'inputs/xss.json'), snap);
  const before = hash(sf);
  const res = run(CLI, ['--snapshot', 'inputs/xss.json', '--id', 'Custom-Build-01', '--root', dir], ROOT);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.ok, true); assert.equal(out.reportId, 'Custom-Build-01'); assert.equal(out.snapshotId, 'BLD-XSS-01');
  assert.equal(out.snapshotSynthetic, false); assert.equal(out.tone, 'amber');
  assert.equal(out.htmlPath, 'sap-artifacts/builds/abap/Custom-Build-01/Custom-Build-01-abap-build-zh-CN.html');
  assert.equal(out.sourcePath, 'sap-artifacts/builds/abap/Custom-Build-01/Custom-Build-01-ZMMR_PO_LIST.abap');
  assert.ok(fs.existsSync(path.join(dir, out.htmlPath)));
  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  const md = fs.readFileSync(path.join(dir, out.markdownPath), 'utf8');
  for (const rawTag of ['<script>alert("x")</script>', '<img src=x onerror=alert(1)>', '<svg onload=alert(2)>', '<script>alert("src")</script>', '<script>alert("msg")</script>', '<script>alert("comment")</script>', '<img src=x onerror=alert(3)>', '<img src=x onerror=alert(4)>', '<b>source</b>', '<i>author</i>']) {
    assert.ok(!html.includes(rawTag), 'HTML 不得含未转义片段: ' + rawTag);
  }
  assert.ok(html.includes('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(html.includes('&lt;svg onload=alert(2)&gt;')); assert.ok(html.includes('&lt;b&gt;粗体&lt;/b&gt;'));
  assert.ok(html.includes('&lt;i&gt;author&lt;/i&gt;')); assert.ok(html.includes('&lt;script&gt;alert(&quot;label&quot;)&lt;/script&gt;'));
  assert.ok(html.includes('&lt;script&gt;alert(&quot;msg&quot;)&lt;/script&gt;')); assert.ok(html.includes('&lt;img src=x onerror=alert(3)&gt;'));
  assert.ok(html.includes('&lt;script&gt;alert(&quot;comment&quot;)&lt;/script&gt;'));
  assert.ok(html.includes('&lt;script&gt;alert(&quot;req&quot;)&lt;/script&gt;')); assert.ok(html.includes('&lt;img src=x onerror=alert(4)&gt;'));
  assert.ok(html.includes('&lt;script&gt;alert(&quot;src&quot;)&lt;/script&gt;')); assert.ok(html.includes('&lt;b&gt;source&lt;/b&gt;'));
  assert.match(html, /人工整理 &lt;b&gt;source&lt;\/b&gt;/);
  assert.doesNotMatch(html, /合成样例数据，仅用于功能验证/); assert.doesNotMatch(md, /合成样例数据，仅用于功能验证/);
  assert.match(html, /<header class="hero hero-amber">/);
  assert.doesNotMatch(html, /<script[^>]*src=|<link[^>]*rel="stylesheet"|<script>/i);
  assertClean(html); assertClean(md);
  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.id, 'Custom-Build-01'); assert.equal(report.snapshot.id, 'BLD-XSS-01'); assert.equal(report.snapshot.synthetic, false);
  assert.equal(report.snapshot.sha256, before); assert.equal(report.build.target.description, payload + ' 描述');
  assert.equal(report.spec.steps[2].text, '<script>alert("msg")</script>');
  assert.equal(report.warnings.length, 0);
  const source = fs.readFileSync(path.join(dir, out.sourcePath), 'utf8');
  assert.ok(source.includes('REPORT ZMMR_PO_LIST.')); assert.ok(source.includes('* 用途: 用途 <svg onload=alert(2)> 与 <b>粗体</b>'));
  assert.equal(hash(sf), before, '输入快照不得被改写');
  const runJson = JSON.parse(fs.readFileSync(path.join(dir, '.sap-workbench/runs', out.runId, 'run.json'), 'utf8'));
  assert.equal(runJson.inputs.snapshotId, 'BLD-XSS-01'); assert.equal(runJson.inputs.reportId, 'Custom-Build-01');
  assert.equal(runJson.inputs.snapshotSha256, before); assert.equal(runJson.inputs.snapshotSynthetic, false);

  const quote = baseBuildSnapshot(); quote.meta.id = 'BLD-QUOTE-01';
  quote.spec.steps = [{ kind: 'message', type: 'S', text: "it's ready" }, { kind: 'comment', text: '第一行\n\n第三行' }];
  const qres = run(CLI, ['--snapshot', writeJson(path.join(dir, 'inputs/quote.json'), quote)], dir);
  assert.equal(qres.status, 0, qres.stderr);
  const qout = JSON.parse(qres.stdout);
  const qsource = fs.readFileSync(path.join(dir, qout.sourcePath), 'utf8');
  assert.ok(qsource.includes("MESSAGE 'it''s ready' TYPE 'S'."));
  assert.ok(qsource.includes('* 第一行\n*\n* 第三行'));
});

test('abap-build：中文语言键完整、动态键齐全，manifest 与 SKILL 契约符合 v0.6.0', () => {
  const raw = JSON.parse(fs.readFileSync(LANG, 'utf8'));
  assert.deepEqual(Object.keys(raw), ['abapBuild']);
  const t = createTranslator('zh-CN');
  assert.equal(t.raw('abapBuild.reportTitle'), 'ABAP 离线构建计划与源码草稿');
  const literalKeys = new Set();
  for (const file of ['abap-build.mjs', 'abap-build-cli.mjs']) {
    const src = fs.readFileSync(path.join(LIB, file), 'utf8');
    for (const match of src.matchAll(/\bt\('([^']+)'/g)) literalKeys.add(match[1]);
  }
  assert.ok(literalKeys.size >= 90, '应至少有 90 个直接引用的语言键: ' + literalKeys.size);
  for (const key of literalKeys) assert.equal(t.has(key), true, '缺少语言键或误捕获动态前缀: ' + key);
  for (const mode of MODES) assert.equal(t.has('abapBuild.modes.' + mode), true, mode);
  for (const template of TEMPLATES) assert.equal(t.has('abapBuild.templates.' + template), true, template);
  for (const kind of ['program', 'class']) assert.equal(t.has('abapBuild.objectKinds.' + kind), true, kind);
  for (const kind of ['param', 'select-option']) assert.equal(t.has('abapBuild.paramKinds.' + kind), true, kind);
  for (const kind of STEP_KINDS) assert.equal(t.has('abapBuild.stepKinds.' + kind), true, kind);
  for (const code of WARNING_CODES) assert.equal(t.has('abapBuild.warnings.' + code), true, code);
  for (const key of ['built', 'builtClean', 'noChange']) assert.equal(t.has('abapBuild.verdict.' + key), true, key);
  for (const key of ['create', 'changed', 'noChange']) assert.equal(t.has('abapBuild.diffSummary.' + key), true, key);
  for (const item of ['review', 'atc', 'transport', 'preview', 'readback']) {
    for (const field of ['item', 'requirement']) assert.equal(t.has('abapBuild.checklist.items.' + item + '.' + field), true, item + '.' + field);
  }
  for (const status of ['notExecuted', 'unavailable']) assert.equal(t.has('abapBuild.checklist.status.' + status), true, status);
  for (const key of ['write', 'writeLoop', 'message', 'check', 'call']) assert.equal(t.has('abapBuild.stepSummary.' + key), true, key);
  for (const key of ['none', 'notApplicable', 'notProvided', 'noChange']) assert.equal(t.has('abapBuild.values.' + key), true, key);
  for (const key of ['offlineOnly', 'notActivated', 'reviewRequired', 'writeGate', 'limits', 'noFabrication']) assert.equal(t.has('abapBuild.notices.' + key), true, key);
  for (const key of ['paragraph1', 'paragraph2', 'paragraph3']) assert.equal(t.has('abapBuild.writeGate.' + key), true, key);
  for (const section of ['scope', 'parameters', 'selects', 'authorityChecks', 'steps', 'generatedSource', 'sourceDiff', 'requirements', 'acceptance', 'checklist', 'warnings', 'writeGate']) {
    for (const field of ['title', 'description', 'empty']) assert.equal(t.has('abapBuild.sections.' + section + '.' + field), true, section + '.' + field);
  }
  for (const field of ['emptyCreate', 'emptyNoChange']) assert.equal(t.has('abapBuild.sections.sourceDiff.' + field), true, field);
  for (const key of ['scopeItem', 'scopeValue', 'paramName', 'paramType', 'paramKind', 'paramLabel', 'index', 'selectFields', 'selectFrom', 'selectWhere', 'selectInto', 'authObject', 'authField', 'authValue', 'checkItem', 'checkRequirement', 'checkStatus']) assert.equal(t.has('abapBuild.columns.' + key), true, key);

  const manifest = parseYaml(fs.readFileSync(path.join(ROOT, '.agents/skills/abap-build/skill.yaml'), 'utf8'));
  assert.equal(manifest.name, 'abap-build'); assert.equal(manifest.version, '0.6.0');
  assert.deepEqual(manifest.dependsOn, ['sap-setup']);
  assert.deepEqual(manifest.capabilities, { required: [], optional: [] });
  for (const item of ['abap-build-plan-html', 'abap-build-plan-json', 'abap-build-plan-markdown', 'abap-source-draft', 'abap-update-patch']) assert.ok(manifest.produces.includes(item), item);
  for (const field of ['name', 'version', 'stage', 'summary', 'description', 'capabilities', 'hostRequirements', 'dependsOn', 'snapshotSchema', 'produces', 'artifacts', 'commands', 'notIncluded', 'references']) assert.ok(field in manifest, 'skill.yaml 缺少字段: ' + field);
  assert.ok(manifest.artifacts.some((a) => a.includes('sap-artifacts/builds/abap/<id>/<id>-abap-build-zh-CN.html')));
  assert.ok(manifest.artifacts.some((a) => a.includes('<id>-<object>.abap.patch')));

  const skillText = fs.readFileSync(path.join(ROOT, '.agents/skills/abap-build/SKILL.md'), 'utf8');
  const m = skillText.match(/^---\n([\s\S]*?)\n---\n/); assert.ok(m, 'SKILL.md 缺少 frontmatter');
  const fm = parseYaml(m[1]); assert.deepEqual(Object.keys(fm).sort(), ['description', 'name']); assert.equal(fm.name, 'abap-build');
  assert.ok(fm.description.length > 50 && fm.description.length <= 1000, 'description 长度: ' + fm.description.length);
  assert.ok(skillText.split('\n').length <= 500);
  assert.match(skillText, /AGENT\.md/); assert.match(skillText, /routing\.md/); assert.match(skillText, /schemaVersion/);
  assert.match(skillText, /WRITE_CAPABILITY_UNAVAILABLE/); assert.match(skillText, /--apply/); assert.match(skillText, /--snapshot/);
  assert.match(skillText, /UNSAFE_UPDATE_TARGET/); assert.match(skillText, /NO_SOURCE_CHANGE/); assert.match(skillText, /UPDATE_REBUILDS_SOURCE/);
  assert.match(skillText, /65536/); assert.match(skillText, /ZCL_/); assert.match(skillText, /ZIF_/);
  assert.doesNotMatch(skillText, /mcp__[a-z]/i);
  for (const code of WARNING_CODES) assert.ok(skillText.includes(code), 'SKILL.md 应记录警告码: ' + code);
});

test('abap-build：report 参数支持 DEFAULT 表达式，select-option/class 拒绝默认值且不写产物/不建 run', (t) => {
  const dir = initProject(t);
  const snapshot = baseBuildSnapshot();
  snapshot.spec.parameters[0].default = "'0099100000'";
  const sf = writeJson(path.join(dir, 'inputs/build-default.json'), snapshot);
  let res = run(CLI, ['--snapshot', 'inputs/build-default.json'], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  const source = fs.readFileSync(path.join(dir, out.sourcePath), 'utf8');
  assert.ok(source.includes("PARAMETERS P_EBELN TYPE EBELN DEFAULT '0099100000'."));
  assert.ok(source.includes('SELECT EBELN EBELP FROM EKPO INTO CORRESPONDING FIELDS OF TABLE GT_DATA'));
  assert.ok(!source.includes('INTO TABLE GT_DATA'));
  assert.equal(hash(sf), crypto.createHash('sha256').update(fs.readFileSync(sf)).digest('hex'));
  const runsBefore = runDirs(dir).length;
  const badOption = baseBuildSnapshot();
  badOption.meta.id = 'BLD-DEFAULT-BAD-01';
  badOption.spec.parameters[1].default = "'1000'";
  res = run(CLI, ['--snapshot', writeJson(path.join(dir, 'inputs/bad-default-option.json'), badOption)], dir);
  assert.equal(res.status, 1); assert.equal(JSON.parse(res.stderr).error.code, 'INVALID_SNAPSHOT');
  assert.equal(runDirs(dir).length, runsBefore);
  const badClass = classSnapshot();
  badClass.meta.id = 'BLD-DEFAULT-BAD-CLASS-01';
  badClass.spec.parameters[0].default = "'X'";
  res = run(CLI, ['--snapshot', writeJson(path.join(dir, 'inputs/bad-default-class.json'), badClass)], dir);
  assert.equal(res.status, 1); assert.equal(JSON.parse(res.stderr).error.code, 'INVALID_SNAPSHOT');
  assert.equal(runDirs(dir).length, runsBefore);
  const badExpr = baseBuildSnapshot();
  badExpr.meta.id = 'BLD-DEFAULT-BAD-EXPR-01';
  badExpr.spec.parameters[0].default = "'X'; DELETE FROM EKPO";
  res = run(CLI, ['--snapshot', writeJson(path.join(dir, 'inputs/bad-default-expr.json'), badExpr)], dir);
  assert.equal(res.status, 1); assert.equal(JSON.parse(res.stderr).error.code, 'INVALID_SNAPSHOT');
  assert.equal(runDirs(dir).length, runsBefore);
});
