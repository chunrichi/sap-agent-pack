import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createTranslator, listLanguages } from '../.agents/sap/toolkit/lib/i18n.mjs';
import { parseYaml } from '../.agents/sap/toolkit/lib/yaml.mjs';
import {
  ABAP_SPEC_VERSION, SPEC_WARNING_CODES, SPEC_GAP_CODES, STEP_KINDS, FIELD_KINDS, DEPENDENCY_KINDS,
  HARDCODING_KINDS, ENHANCEMENT_KINDS, MESSAGE_TYPES, PROGRAM_TYPES, SELECTION_KINDS, GAP_STATUSES, MESSAGE_CATEGORIES,
} from '../.agents/sap/toolkit/lib/abap-to-spec.mjs';
import { ABAP_MANUAL_VERSION, MANUAL_WARNING_CODES } from '../.agents/sap/toolkit/lib/abap-to-manual.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SETUP = path.join(ROOT, '.agents/skills/sap-setup/scripts/sap-setup.mjs');
const SPEC_CLI = path.join(ROOT, '.agents/skills/abap-to-spec/scripts/abap-to-spec.mjs');
const MANUAL_CLI = path.join(ROOT, '.agents/skills/abap-to-manual/scripts/abap-to-manual.mjs');
const LIB_DIR = path.join(ROOT, '.agents/sap/toolkit/lib');
const LANG_FILE = path.join(ROOT, '.agents/sap/authoring/lang/zh-CN/abapDocs.json');
const NL = String.fromCharCode(10);

function tempDir(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sap-agent-pack-abapdocs-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}
function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value, null, 2));
  return file;
}
function run(script, args, cwd) {
  return spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' });
}
function hash(file) { return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'); }
function initProject(t) {
  const dir = tempDir(t);
  const answers = writeJson(path.join(dir, 'inputs/setup.json'), { projectCode: 'ABAPDOCS-TEST', projectName: 'ABAP 文档技能测试项目（示例）', language: 'zh-CN', modules: ['MM'], businessCountries: ['CN'] });
  const res = run(SETUP, ['init', '--answers', answers], dir);
  assert.equal(res.status, 0, res.stderr);
  return dir;
}
function runsOf(dir) {
  const runsDir = path.join(dir, '.sap-workbench/runs');
  return fs.existsSync(runsDir) ? fs.readdirSync(runsDir).sort() : [];
}
function assertClean(text, label) {
  assert.doesNotMatch(text, /MISSING_I18N|undefined|\{[a-zA-Z][A-Za-z0-9_]*\}/, label || 'rendered output');
}
function clone(value) { return JSON.parse(JSON.stringify(value)); }

const MAIN_LINES = [
  '*&---------------------------------------------------------------------*',
  '*& Report ZMMR_PO_TRACK',
  '*&---------------------------------------------------------------------*',
  '*& 采购订单跟踪报表（合成样例）',
  '*& Author: Sample Dev',
  '*& Created on: 2027-01-01',
  '*&---------------------------------------------------------------------*',
  'REPORT zmmr_po_track.',
  '',
  'TABLES: ekpo.',
  "PARAMETERS: p_werks LIKE ekpo-werks OBLIGATORY DEFAULT '1000',",
  '            p_days TYPE i DEFAULT 30.',
  'SELECT-OPTIONS: s_budat FOR sy-datum,',
  '                s_ebeln FOR ekpo-ebeln NO INTERVALS.',
  'DATA: gv_count TYPE i,',
  '      gv_url TYPE string.',
  'TYPES: BEGIN OF ty_po,',
  '        ebeln TYPE ebeln,',
  '        werks TYPE werks_d,',
  '      END OF ty_po.',
  'DATA lt_po TYPE TABLE OF ty_po.',
  "CONSTANTS c_mandt TYPE mandt VALUE '100'.",
  'START-OF-SELECTION.',
  "  AUTHORITY-CHECK OBJECT 'S_TCODE'",
  "    ID 'TCD' FIELD 'ZMMR_PO_TRACK'.",
  '  IF sy-subrc <> 0.',
  "    MESSAGE e001(zmm_msg) WITH '无权限'.",
  '  ENDIF.',
  '  SELECT SINGLE * FROM ekpo INTO @DATA(ls_po)',
  "    WHERE ebeln = @s_ebeln-low AND mandt = '100'.",
  '  SELECT ebeln, werks FROM ekpo AS e',
  '    INNER JOIN ekko AS k ON k~ebeln = e~ebeln',
  '    INTO TABLE @DATA(lt_join)',
  '    WHERE e~werks = @p_werks.',
  '  LOOP AT lt_join INTO DATA(ls_join).',
  '    SELECT COUNT(*) FROM ekpo INTO @DATA(lv_cnt)',
  '      WHERE werks = @ls_join-werks.',
  "    CALL FUNCTION 'ZMM_GET_PO_TEXT'",
  '      EXPORTING iv_ebeln = ls_join-ebeln',
  '      IMPORTING ev_text = DATA(lv_text)',
  '      EXCEPTIONS not_found = 1.',
  '    IF sy-subrc <> 0.',
  "      MESSAGE '未找到采购订单文本' TYPE 'W'.",
  '    ENDIF.',
  '  ENDLOOP.',
  '  PERFORM fill_report.',
  '  CALL METHOD zcl_po_tracker=>run',
  '    EXPORTING iv_werks = p_werks.',
  '  IF gv_count > 0.',
  '    UPDATE ekpo SET werks = werks WHERE ebeln = @s_ebeln-low.',
  '  ENDIF.',
  '  INSERT INTO zmmt_po_log VALUES @ls_po.',
  '  MODIFY zmmt_po_log FROM @ls_po.',
  '  DELETE FROM zmmt_po_log WHERE ebeln = @s_ebeln-low.',
  "  WRITE: / '采购订单跟踪完成', / gv_count.",
  '  ENHANCEMENT-POINT zmmr_po_track_ep1 SPOTS zmmr_po_track_spot.',
  '  " TODO: 后续接入接口',
  'END-OF-SELECTION.',
  '',
  'FORM fill_report.',
  "  DATA(lv_url) = 'https://example.invalid/api/po?token=secret'.",
  "  lv_password = 'S3cr3t'.",
  '  TRY.',
  '      RAISE EXCEPTION TYPE zcx_po_error.',
  '    CATCH zcx_po_error INTO DATA(lo_err).',
  '      MESSAGE ID sy-msgid TYPE sy-msgty NUMBER sy-msgno.',
  '  ENDTRY.',
  'ENDFORM.',
];
const INC_LINES = [
  'FORM fill_po_text.',
  "  CALL FUNCTION 'ZMM_GET_PO_TEXT'",
  "    EXPORTING iv_ebeln = '0000000001'",
  '    IMPORTING ev_text = DATA(lv_text).',
  '  IF sy-subrc <> 0.',
  "    MESSAGE '未找到文本' TYPE 'E'.",
  '  ENDIF.',
  'ENDFORM.',
];
const lineOfMain = (needle) => MAIN_LINES.findIndex((line) => line.includes(needle)) + 1;
const lineOfInc = (needle) => INC_LINES.findIndex((line) => line.includes(needle)) + 1;

function specSnapshot() {
  return {
    schemaVersion: 1,
    meta: { id: 'SPEC-PO-TRACK', synthetic: true, capturedAt: '2027-01-10T09:00:00+08:00', source: '合成样例：ABAP 源码导出', system: { sid: 'DEV', client: '100' } },
    program: {
      name: 'ZMMR_PO_TRACK', title: '采购订单跟踪报表', description: '合成样例：按工厂与日期查询采购订单',
      source: MAIN_LINES.join(NL),
      includes: [{ name: 'ZMMR_PO_TRACK_F01', source: INC_LINES.join(NL) }],
    },
  };
}

test('abap-to-spec：合成源码成功路径——抽取、行号、三格式产物、证据与合成声明', (t) => {
  const dir = initProject(t);
  const file = writeJson(path.join(dir, 'inputs/spec.json'), specSnapshot());
  const before = hash(file);
  const res = run(SPEC_CLI, ['--snapshot', 'inputs/spec.json'], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.ok, true);
  assert.equal(out.skill, 'abap-to-spec');
  assert.equal(out.reportId, 'SPEC-PO-TRACK');
  assert.equal(out.snapshotId, 'SPEC-PO-TRACK');
  assert.equal(out.program, 'ZMMR_PO_TRACK');
  assert.equal(out.snapshotSynthetic, true);
  assert.equal(out.tone, 'amber');
  assert.match(out.verdict, /未验证/);
  assert.equal(out.htmlPath, 'sap-artifacts/spec/SPEC-PO-TRACK/SPEC-PO-TRACK-abap-spec-zh-CN.html');
  assert.equal(out.markdownPath, 'sap-artifacts/spec/SPEC-PO-TRACK/SPEC-PO-TRACK-abap-spec-zh-CN.md');
  assert.equal(out.jsonPath, 'sap-artifacts/spec/SPEC-PO-TRACK/SPEC-PO-TRACK-abap-spec-zh-CN.json');
  for (const ext of ['html', 'md', 'json']) assert.ok(fs.existsSync(path.join(dir, 'sap-artifacts/spec/SPEC-PO-TRACK', 'SPEC-PO-TRACK-abap-spec-zh-CN.' + ext)), ext);
  assert.equal(hash(file), before);

  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  const md = fs.readFileSync(path.join(dir, out.markdownPath), 'utf8');
  const json = fs.readFileSync(path.join(dir, out.jsonPath), 'utf8');
  assertClean(html, 'spec html');
  assertClean(md, 'spec md');
  assertClean(json, 'spec json');
  assert.match(html, /<html lang="zh-CN">/);
  assert.match(html, /name="viewport"/);
  assert.equal(html.includes('<script'), false);
  assert.equal(html.includes('<link '), false);
  assert.match(html, /合成样例/);
  assert.match(html, /ASSUMPTIONS/);
  assert.match(html, /S_TCODE/);
  assert.match(html, /ZMMR_PO_TRACK_F01/);
  assert.match(md, /合成样例/);
  assert.equal(html.includes('S3cr3t'), false, '疑似凭据取值不得进入报告');
  assert.equal(json.includes('S3cr3t'), false, '疑似凭据取值不得进入 JSON');
  assert.equal(json.includes('token=secret'), false, 'URL 查询串应被去除');

  const report = JSON.parse(json);
  assert.equal(report.kind, 'abap-to-spec');
  assert.equal(report.id, 'SPEC-PO-TRACK');
  assert.equal(report.language, 'zh-CN');
  assert.equal(report.snapshot.id, 'SPEC-PO-TRACK');
  assert.equal(report.snapshot.synthetic, true);
  assert.equal(report.snapshot.sha256, hash(file));
  assert.equal(report.program.name, 'ZMMR_PO_TRACK');
  assert.equal(report.programType, 'report');
  assert.deepEqual(report.programDecl, { type: 'report', name: 'ZMMR_PO_TRACK', line: lineOfMain('REPORT zmmr_po_track'), file: 'ZMMR_PO_TRACK' });
  assert.equal(report.header.author, 'Sample Dev');
  assert.equal(report.header.created, '2027-01-01');
  assert.equal(report.header.description, '采购订单跟踪报表（合成样例）');
  assert.deepEqual(report.sections.map((s) => s.id), ['programHeader', 'selectionScreen', 'fields', 'tables', 'selects', 'loopDbAccess', 'steps', 'authorityChecks', 'messages', 'dependencies', 'enhancements', 'outputs', 'hardcoding', 'gaps', 'assumptions', 'warnings']);
  assert.equal(report.kpis.length, 6);
  assert.equal(report.assumptions.length, 6);
  assert.ok(report.sections.find((s) => s.id === 'assumptions').title.includes('ASSUMPTIONS'));
  assert.equal(report.sections.find((s) => s.id === 'assumptions').paragraphs.length, 6);
  assert.equal(report.sections.find((s) => s.id === 'programHeader').rows.length, 10);

  const rs = report.resultSummary;
  assert.deepEqual({ main: rs.files.main, includes: rs.files.includes, total: rs.files.total, sourceLines: rs.files.sourceLines }, { main: 1, includes: 1, total: 2, sourceLines: MAIN_LINES.length + INC_LINES.length });
  assert.equal(rs.header.programType, 'report');
  assert.equal(rs.header.declaredName, 'ZMMR_PO_TRACK');
  assert.equal(rs.header.headerBlockFound, true);
  assert.equal(rs.header.authorFound, true);
  assert.equal(rs.header.createdFound, true);
  assert.equal(rs.header.headerDescriptionFound, true);
  assert.deepEqual(rs.selectionScreen, { parameters: 2, selectOptions: 2, total: 4 });
  assert.equal(rs.fields.total, 7);
  assert.equal(rs.fields.shown, 7);
  assert.deepEqual(rs.fields.byKind, { tables: 1, data: 4, types: 1, constants: 1 });

  // 选择屏幕与行号
  assert.deepEqual(report.selectionScreen.map((x) => x.name), ['P_WERKS', 'P_DAYS', 'S_BUDAT', 'S_EBELN']);
  const pW = report.selectionScreen.find((x) => x.name === 'P_WERKS');
  assert.equal(pW.kind, 'parameter');
  assert.equal(pW.typeKind, 'LIKE');
  assert.equal(pW.typeRef, 'EKPO-WERKS');
  assert.equal(pW.defaultValue, "'1000'");
  assert.equal(pW.obligatory, true);
  assert.equal(pW.line, lineOfMain('p_werks LIKE'));
  assert.equal(pW.endLine, lineOfMain('p_days TYPE'));
  const sE = report.selectionScreen.find((x) => x.name === 'S_EBELN');
  assert.equal(sE.kind, 'select-option');
  assert.equal(sE.forField, 'EKPO-EBELN');
  assert.equal(sE.noIntervals, true);
  assert.equal(sE.defaultValue, null);
  assert.equal(sE.obligatory, false);
  assert.equal(sE.line, lineOfMain('SELECT-OPTIONS: s_budat'));

  // 字段与数据声明
  const ltPo = report.fields.find((f) => f.name === 'LT_PO');
  assert.equal(ltPo.typeKind, 'TYPE');
  assert.equal(ltPo.typeRef, 'TABLE OF TY_PO');
  assert.equal(ltPo.line, lineOfMain('DATA lt_po TYPE TABLE OF ty_po'));
  const tyPo = report.fields.find((f) => f.name === 'TY_PO');
  assert.equal(tyPo.kind, 'types');
  assert.equal(tyPo.structure, true);
  const lvUrl = report.fields.find((f) => f.inline === true);
  assert.equal(lvUrl.name, 'LV_URL');
  assert.equal(lvUrl.line, lineOfMain('DATA(lv_url)'));
  assert.equal(report.fields.some((f) => f.name === 'LV_PASSWORD'), false, '赋值语句不是数据声明');

  // 表/视图访问与 SELECT
  assert.deepEqual(report.tables.map((x) => x.object), ['EKKO', 'EKPO', 'ZMMT_PO_LOG']);
  const ekpo = report.tables.find((x) => x.object === 'EKPO');
  assert.equal(ekpo.reads, 3);
  assert.equal(ekpo.writes, 1);
  assert.ok(ekpo.accesses.some((a) => a.op === 'SELECT' && a.line === lineOfMain('SELECT COUNT(*)') && a.inLoop === true));
  assert.equal(report.tables.find((x) => x.object === 'EKKO').reads, 1);
  const logTable = report.tables.find((x) => x.object === 'ZMMT_PO_LOG');
  assert.equal(logTable.reads, 0);
  assert.equal(logTable.writes, 3);
  assert.equal(rs.database.tableObjects, 3);
  assert.equal(rs.database.tablesRead, 2);
  assert.equal(rs.database.tablesWritten, 2);
  assert.equal(rs.database.tableAccesses, 8);
  assert.equal(rs.database.selectStatements, 3);
  assert.equal(rs.database.joinClauses, 1);
  assert.equal(rs.database.updateStatements, 1);
  assert.equal(rs.database.insertStatements, 1);
  assert.equal(rs.database.modifyStatements, 1);
  assert.equal(rs.database.deleteStatements, 1);
  assert.equal(rs.database.loopDbAccess, 1);
  assert.equal(rs.database.selectsInLoop, 1);
  assert.equal(rs.database.selectsWithoutWhere, 0);
  assert.equal(rs.database.selectStar, 1);
  assert.equal(rs.database.forAllEntries, 0);
  assert.equal(rs.database.dynamicTargets, 0);
  assert.deepEqual(report.selects.map((s) => s.id), ['SEL-001', 'SEL-002', 'SEL-003']);
  const s1 = report.selects[0];
  assert.equal(s1.single, true);
  assert.equal(s1.star, true);
  assert.equal(s1.fields, '*');
  assert.deepEqual(s1.tables, ['EKPO']);
  assert.equal(s1.hasWhere, true);
  assert.equal(s1.inLoop, false);
  assert.equal(s1.line, lineOfMain('SELECT SINGLE * FROM ekpo'));
  assert.equal(s1.endLine, lineOfMain("WHERE ebeln = @s_ebeln-low AND mandt = '100'"));
  const s2 = report.selects[1];
  assert.equal(s2.fields, 'ebeln, werks');
  assert.deepEqual(s2.tables, ['EKPO', 'EKKO']);
  assert.equal(s2.line, lineOfMain('SELECT ebeln, werks FROM ekpo'));
  assert.equal(s2.inLoop, false);
  const s3 = report.selects[2];
  assert.equal(s3.fields, 'COUNT(*)');
  assert.equal(s3.inLoop, true);
  assert.equal(s3.line, lineOfMain('SELECT COUNT(*) FROM ekpo'));
  assert.equal(report.loopDbAccess.length, 1);
  assert.equal(report.loopDbAccess[0].target, 'EKPO');
  assert.equal(report.loopDbAccess[0].line, lineOfMain('SELECT COUNT(*) FROM ekpo'));
  assert.ok(report.loopDbAccess[0].blockPath.some((b) => b.kind === 'loop'));

  // 步骤/处理块与行号
  assert.equal(rs.steps.total, 10);
  assert.equal(rs.steps.shown, 10);
  assert.equal(rs.steps.unclosed, 0);
  assert.deepEqual(rs.steps.byKind, { event: 2, form: 2, loop: 1, if: 4, try: 1 });
  assert.deepEqual(report.steps.map((s) => s.id), ['STEP-001', 'STEP-002', 'STEP-003', 'STEP-004', 'STEP-005', 'STEP-006', 'STEP-007', 'STEP-008', 'STEP-009', 'STEP-010']);
  const eventStart = report.steps.find((s) => s.kind === 'event' && s.name === 'START-OF-SELECTION');
  assert.equal(eventStart.startLine, lineOfMain('START-OF-SELECTION.'));
  assert.equal(eventStart.endLine, lineOfMain('END-OF-SELECTION.') - 1);
  const loopStep = report.steps.find((s) => s.kind === 'loop');
  assert.equal(loopStep.startLine, lineOfMain('LOOP AT lt_join'));
  assert.equal(loopStep.endLine, lineOfMain('ENDLOOP'));
  assert.equal(loopStep.parentId, eventStart.id);
  const ifStep = report.steps.find((s) => s.kind === 'if' && s.startLine === lineOfMain('IF sy-subrc <> 0.'));
  assert.equal(ifStep.endLine, lineOfMain('ENDIF.'));
  assert.equal(ifStep.parentId, eventStart.id);
  const formStep = report.steps.find((s) => s.kind === 'form' && s.name === 'FILL_REPORT');
  assert.equal(formStep.startLine, MAIN_LINES.indexOf('FORM fill_report.') + 1);
  assert.equal(formStep.endLine, lineOfMain('ENDFORM'));
  const formInc = report.steps.find((s) => s.kind === 'form' && s.name === 'FILL_PO_TEXT');
  assert.equal(formInc.file, 'ZMMR_PO_TRACK_F01');
  assert.equal(formInc.startLine, lineOfInc('FORM fill_po_text'));
  assert.equal(formInc.endLine, lineOfInc('ENDFORM'));
  const tryStep = report.steps.find((s) => s.kind === 'try');
  assert.equal(tryStep.startLine, lineOfMain('TRY.'));
  assert.equal(tryStep.endLine, lineOfMain('ENDTRY.'));
  assert.equal(report.steps.filter((s) => s.unclosed).length, 0);

  // 权限检查
  assert.equal(report.authorityChecks.length, 1);
  const ac = report.authorityChecks[0];
  assert.equal(ac.object, 'S_TCODE');
  assert.deepEqual(ac.fields, ['TCD']);
  assert.equal(ac.dynamic, false);
  assert.equal(ac.line, lineOfMain('AUTHORITY-CHECK OBJECT'));
  assert.equal(ac.endLine, lineOfMain("ID 'TCD' FIELD"));
  assert.deepEqual(rs.authorityChecks, { total: 1, distinctObjects: 1 });

  // 消息 / sy-subrc / 异常
  assert.equal(report.messages.length, 4);
  const mE = report.messages.find((m) => m.type === 'E');
  assert.equal(mE.number, '001');
  assert.equal(mE.messageClass, 'ZMM_MSG');
  assert.equal(mE.text, null);
  assert.equal(mE.line, lineOfMain('MESSAGE e001(zmm_msg)'));
  const mW = report.messages.find((m) => m.type === 'W');
  assert.equal(mW.text, '未找到采购订单文本');
  assert.equal(mW.line, lineOfMain("MESSAGE '未找到采购订单文本'"));
  const mD = report.messages.find((m) => m.type === 'dynamic');
  assert.equal(mD.dynamic, true);
  assert.equal(mD.messageClass, 'SY-MSGID');
  assert.equal(mD.line, lineOfMain('MESSAGE ID sy-msgid'));
  assert.deepEqual(rs.errorHandling.messagesByType, { E: 2, W: 1, I: 0, S: 0, A: 0, X: 0, dynamic: 1, unknown: 0 });
  assert.equal(rs.errorHandling.sySubrcChecks, 3);
  assert.deepEqual(report.sySubrcChecks.map((x) => x.line), [lineOfMain('IF sy-subrc <> 0.'), lineOfMain('    IF sy-subrc <> 0.'), lineOfInc('IF sy-subrc')]);
  assert.equal(rs.errorHandling.exceptionsRaised, 1);
  assert.equal(rs.errorHandling.exceptionsCaught, 1);
  const raise = report.exceptions.find((e) => e.kind === 'raise');
  assert.equal(raise.className, 'ZCX_PO_ERROR');
  assert.equal(raise.line, lineOfMain('RAISE EXCEPTION TYPE'));
  assert.equal(report.exceptions.find((e) => e.kind === 'catch').className, 'ZCX_PO_ERROR');

  // 调用依赖
  assert.equal(rs.dependencies.total, 4);
  assert.equal(rs.dependencies.distinct, 3);
  assert.equal(rs.dependencies.functionModules, 2);
  assert.equal(rs.dependencies.distinctFunctionModules, 1);
  assert.equal(rs.dependencies.methods, 1);
  assert.equal(rs.dependencies.forms, 1);
  assert.equal(rs.dependencies.dynamic, 0);
  const fm = report.dependencies.find((d) => d.kind === 'function-module' && d.file === 'ZMMR_PO_TRACK');
  assert.equal(fm.name, 'ZMM_GET_PO_TEXT');
  assert.equal(fm.line, lineOfMain("CALL FUNCTION 'ZMM_GET_PO_TEXT'"));
  const incFm = report.dependencies.find((d) => d.kind === 'function-module' && d.file === 'ZMMR_PO_TRACK_F01');
  assert.equal(incFm.name, 'ZMM_GET_PO_TEXT');
  assert.equal(incFm.line, lineOfInc("CALL FUNCTION 'ZMM_GET_PO_TEXT'"));
  const cm = report.dependencies.find((d) => d.kind === 'method');
  assert.equal(cm.name, 'ZCL_PO_TRACKER=>RUN');
  assert.equal(cm.className, 'ZCL_PO_TRACKER');
  assert.equal(cm.methodName, 'RUN');
  assert.equal(cm.line, lineOfMain('CALL METHOD zcl_po_tracker=>run'));
  assert.equal(report.dependencies.find((d) => d.kind === 'form').name, 'FILL_REPORT');

  // 增强 / 输出 / 硬编码
  assert.equal(rs.enhancements.total, 1);
  assert.deepEqual(rs.enhancements.byKind, { 'enhancement-point': 1 });
  assert.equal(report.enhancements[0].kind, 'enhancement-point');
  assert.equal(report.enhancements[0].name, 'ZMMR_PO_TRACK_EP1');
  assert.equal(report.enhancements[0].line, lineOfMain('ENHANCEMENT-POINT'));
  assert.equal(rs.outputs.total, 2);
  assert.deepEqual(report.outputs.map((o) => o.text), ["'采购订单跟踪完成'", 'gv_count']);
  assert.equal(report.outputs[0].line, lineOfMain('WRITE: /'));
  assert.deepEqual(rs.hardcoding.byKind, { 'hardcoded-url': 1, 'hardcoded-client': 2, 'secret-like': 1 });
  assert.equal(rs.hardcoding.total, 4);
  const urlClue = report.hardcoding.find((h) => h.kind === 'hardcoded-url');
  assert.equal(urlClue.value, 'https://example.invalid/api/po');
  assert.equal(urlClue.queryOmitted, true);
  assert.equal(urlClue.line, lineOfMain('DATA(lv_url)'));
  const secretClue = report.hardcoding.find((h) => h.kind === 'secret-like');
  assert.equal(secretClue.identifier, 'LV_PASSWORD');
  assert.equal(secretClue.line, lineOfMain('lv_password ='));
  assert.equal(Object.prototype.hasOwnProperty.call(secretClue, 'value'), false);
  assert.equal(report.hardcoding.filter((h) => h.kind === 'hardcoded-client').every((h) => h.values.includes('100')), true);

  // 缺口、假设、警告、行引用
  assert.deepEqual(report.gaps.map((g) => g.code), ['STATIC_SCOPE', 'SAP_NOT_CONNECTED', 'INCLUDES_PARTIAL', 'DDIC_UNVERIFIED', 'MODIFY_TARGET_AMBIGUOUS', 'SELECTION_TEXTS_NOT_PROVIDED', 'MESSAGE_TEXT_NOT_PROVIDED', 'HARDCODING_HEURISTIC']);
  assert.equal(rs.gaps.total, 8);
  assert.equal(rs.gaps.unverified, 7);
  assert.equal(rs.gaps.unavailable, 1);
  assert.equal(report.gaps[0].status, 'unverified');
  assert.equal(report.gaps[1].status, 'unavailable');
  assert.deepEqual(rs.warnings, { total: 0, codes: [] });
  assert.ok(report.lineRefs.some((r) => r.file === 'ZMMR_PO_TRACK' && r.line === lineOfMain('p_werks LIKE') && r.category === 'selection-screen' && r.ref === 'P_WERKS'));
  assert.ok(report.lineRefs.some((r) => r.file === 'ZMMR_PO_TRACK' && r.line === lineOfMain('AUTHORITY-CHECK OBJECT') && r.category === 'authority-check'));
  assert.ok(report.lineRefs.some((r) => r.file === 'ZMMR_PO_TRACK_F01' && r.line === lineOfInc("CALL FUNCTION 'ZMM_GET_PO_TEXT'") && r.category === 'dependency'));
  assert.ok(report.lineRefs.some((r) => r.category === 'step' && r.line === lineOfMain('LOOP AT lt_join')));
  assert.ok(report.lineRefs.some((r) => r.category === 'hardcoding' && r.line === lineOfMain('lv_password =')));

  // 证据
  const runDir = path.join(dir, '.sap-workbench/runs', out.runId);
  const runJson = JSON.parse(fs.readFileSync(path.join(runDir, 'run.json'), 'utf8'));
  assert.equal(runJson.status, 'completed');
  assert.equal(runJson.skill, 'abap-to-spec');
  assert.equal(runJson.inputs.snapshotId, 'SPEC-PO-TRACK');
  assert.equal(runJson.inputs.snapshotSha256, hash(file));
  assert.equal(runJson.inputs.snapshotSynthetic, true);
  assert.deepEqual(runJson.outputs.map((o) => o.path).sort(), [out.htmlPath, out.jsonPath, out.markdownPath].sort());
  assert.deepEqual(runJson.warnings, []);
  const events = fs.readFileSync(path.join(runDir, 'evidence.jsonl'), 'utf8').trim().split(NL).map((line) => JSON.parse(line));
  const types = events.map((e) => e.type);
  for (const needed of ['run-started', 'snapshot-read', 'abap-spec-analyzed', 'abap-spec-rendered', 'run-finished']) assert.ok(types.includes(needed), needed);
  assert.equal(events.find((e) => e.type === 'snapshot-read').status, 'observed');
  assert.equal(events.find((e) => e.type === 'abap-spec-analyzed').status, 'inferred');
  assert.equal(events.find((e) => e.type === 'abap-spec-rendered').status, 'observed');
});

test('abap-to-spec：边界启发式——动态表名、FOR ALL ENTRIES、无 WHERE、未闭合循环、名称不一致与缺口', (t) => {
  const dir = initProject(t);
  const edgeLines = [
    'REPORT zother_prog.',
    'DATA lv_total TYPE i.',
    'SELECT * FROM (lv_tab) INTO TABLE @DATA(lt_dyn).',
    'SELECT SINGLE matnr FROM mara INTO @DATA(ls_mara) FOR ALL ENTRIES IN lt_keys WHERE matnr = lt_keys-matnr.',
    'SELECT COUNT(*) FROM likp INTO @DATA(lv_count).',
    'SELECT matnr FROM makt INTO @DATA(lv_matnr) WHERE matnr = @lv_total.',
    'SELECT COUNT(*) FROM lips INTO @DATA(lv_lips).',
    'LOOP AT lt_data INTO DATA(ls_data).',
    '  SELECT SINGLE matnr FROM mseg INTO @DATA(lv_mseg) WHERE matnr = @ls_data-matnr.',
  ];
  const snap = {
    schemaVersion: 1,
    meta: { id: 'SPEC-EDGE', synthetic: false, capturedAt: '2027-01-12T09:00:00+08:00', source: '人工整理的非合成边界样例' },
    program: { name: 'ZEDGE_DEMO', source: edgeLines.join(NL) },
  };
  const file = writeJson(path.join(dir, 'inputs/spec-edge.json'), snap);
  const res = run(SPEC_CLI, ['--snapshot', 'inputs/spec-edge.json'], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.snapshotSynthetic, false);
  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  assertClean(html, 'edge html');
  assert.equal(html.includes('合成样例'), false, '非合成快照不应显示合成声明');
  const rs = report.resultSummary;
  assert.equal(rs.header.headerBlockFound, false);
  assert.deepEqual(rs.warnings.codes, ['HEADER_NOT_FOUND', 'PROGRAM_NAME_MISMATCH', 'UNCLOSED_BLOCK']);
  assert.equal(rs.warnings.total, 3);
  assert.equal(rs.gaps.total, 8);
  assert.deepEqual(report.gaps.map((g) => g.code), ['STATIC_SCOPE', 'SAP_NOT_CONNECTED', 'INCLUDES_NOT_PROVIDED', 'DDIC_UNVERIFIED', 'DYNAMIC_TARGETS', 'NO_AUTHORITY_CHECK_OBSERVED', 'NO_ERROR_HANDLING_OBSERVED', 'SELECT_WITHOUT_WHERE']);
  assert.equal(rs.database.tableObjects, 5);
  assert.equal(rs.database.selectStatements, 6);
  assert.equal(rs.database.dynamicTargets, 1);
  assert.equal(rs.database.forAllEntries, 1);
  assert.equal(rs.database.selectsWithoutWhere, 3);
  assert.equal(rs.database.loopDbAccess, 1);
  assert.equal(rs.database.selectsInLoop, 1);
  assert.equal(rs.steps.unclosed, 1);
  assert.equal(rs.steps.byKind.loop, 1);
  assert.equal(report.dynamicTargets.length, 1);
  assert.deepEqual({ kind: report.dynamicTargets[0].kind, line: report.dynamicTargets[0].line, expression: report.dynamicTargets[0].expression }, { kind: 'table', line: 3, expression: 'LV_TAB' });
  const fae = report.selects.find((s) => s.forAllEntries);
  assert.equal(fae.forAllEntriesIn, 'LT_KEYS');
  assert.deepEqual(fae.tables, ['MARA']);
  assert.equal(fae.single, true);
  assert.equal(fae.hasWhere, true);
  const noWhere = report.selects.find((s) => !s.hasWhere && s.tables[0] === 'LIKP');
  assert.deepEqual(noWhere.tables, ['LIKP']);
  assert.equal(noWhere.where, null);
  assert.equal(noWhere.line, 5);
  const loopStep = report.steps.find((s) => s.kind === 'loop');
  assert.equal(loopStep.startLine, 8);
  assert.equal(loopStep.endLine, 9);
  assert.equal(loopStep.unclosed, true);
  assert.ok(report.gaps.find((g) => g.code === 'DYNAMIC_TARGETS').lineRefs.some((r) => r.line === 3));
  assert.ok(report.gaps.find((g) => g.code === 'SELECT_WITHOUT_WHERE').lineRefs.some((r) => r.line === 5));
  const nameWarn = report.warnings.find((w) => w.code === 'PROGRAM_NAME_MISMATCH');
  assert.ok(nameWarn.message.includes('ZOTHER_PROG') && nameWarn.message.includes('ZEDGE_DEMO'));
  assert.equal(report.programType, 'report');
  assert.equal(report.programDecl.name, 'ZOTHER_PROG');
});

test('abap-to-spec：非法输入与超限以明确错误码拒绝，不写产物也不建 run，输入哈希不变', (t) => {
  const dir = initProject(t);
  const baseFile = writeJson(path.join(dir, 'inputs/base.json'), specSnapshot());
  const baseHash = hash(baseFile);
  const cases = [];
  const add = (name, mutate, code) => {
    const snap = specSnapshot();
    mutate(snap);
    cases.push({ name, file: writeJson(path.join(dir, 'inputs/bad-' + name + '.json'), snap), code });
  };
  add('empty-source', (s) => { s.program.source = '   \n  '; }, 'EMPTY_SOURCE');
  add('too-large', (s) => { s.program.source = 'A'.repeat(512001); }, 'SOURCE_TOO_LARGE');
  add('unknown-top', (s) => { s.extra = true; }, 'UNKNOWN_FIELD');
  add('unknown-meta', (s) => { s.meta.extra = 1; }, 'UNKNOWN_FIELD');
  add('unknown-program', (s) => { s.program.pkg = 'ZMM'; }, 'UNKNOWN_FIELD');
  add('unknown-include', (s) => { s.program.includes[0].extra = 1; }, 'UNKNOWN_FIELD');
  add('dup-include', (s) => { s.program.includes.push({ name: 'zmmr_po_track_f01', source: 'FORM x.\nENDFORM.' }); }, 'DUPLICATE_INCLUDE');
  add('dup-include-main', (s) => { s.program.includes.push({ name: 'zmmr_po_track', source: 'FORM x.\nENDFORM.' }); }, 'DUPLICATE_INCLUDE');
  add('missing-name', (s) => { delete s.program.name; }, 'INVALID_PROGRAM');
  add('bad-name', (s) => { s.program.name = 'bad name!'; }, 'INVALID_PROGRAM');
  add('bad-title', (s) => { s.program.title = '   '; }, 'INVALID_PROGRAM');
  add('missing-source', (s) => { delete s.program.source; }, 'INVALID_PROGRAM');
  add('missing-synthetic', (s) => { delete s.meta.synthetic; }, 'INVALID_SNAPSHOT_META');
  add('bad-id-meta', (s) => { s.meta.id = '../evil'; }, 'INVALID_SNAPSHOT_META');
  add('missing-captured', (s) => { delete s.meta.capturedAt; }, 'INVALID_SNAPSHOT_META');
  add('schema-v2', (s) => { s.schemaVersion = 2; }, 'UNSUPPORTED_SNAPSHOT_VERSION');
  add('empty-include', (s) => { s.program.includes[0].source = ' '; }, 'EMPTY_SOURCE');
  add('bad-include-name', (s) => { s.program.includes[0].name = 'bad name'; }, 'INVALID_INCLUDE');
  add('includes-not-array', (s) => { s.program.includes = 'x'; }, 'INVALID_SNAPSHOT');
  add('too-many-includes', (s) => { s.program.includes = Array.from({ length: 33 }, (_, i) => ({ name: 'ZINC_' + i, source: 'FORM f.\nENDFORM.' })); }, 'TOO_MANY_INCLUDES');
  const runsBefore = runsOf(dir).length;
  for (const c of cases) {
    const h = hash(c.file);
    const res = run(SPEC_CLI, ['--snapshot', path.relative(dir, c.file)], dir);
    assert.equal(res.status, 1, c.name + ' 退出码');
    const err = JSON.parse(res.stderr);
    assert.equal(err.ok, false, c.name);
    assert.equal(err.error.code, c.code, c.name + ': ' + res.stderr);
    assert.ok(err.error.message.length > 0, c.name + ' message');
    assert.equal(hash(c.file), h, c.name + ' 输入哈希不变');
  }
  const argCases = [
    { args: [], code: 'SNAPSHOT_REQUIRED' },
    { args: ['--snapshot', 'inputs/base.json', '--bogus', 'x'], code: 'INVALID_ARGUMENTS' },
    { args: ['--snapshot', 'inputs/base.json', 'extra'], code: 'INVALID_ARGUMENTS' },
    { args: ['--snapshot', 'inputs/base.json', '--id', '../evil'], code: 'INVALID_ID' },
    { args: ['--snapshot', 'inputs/does-not-exist.json'], code: 'SNAPSHOT_NOT_FOUND' },
  ];
  for (const c of argCases) {
    const res = run(SPEC_CLI, c.args, dir);
    assert.equal(res.status, 1, c.args.join(' '));
    assert.equal(JSON.parse(res.stderr).error.code, c.code, c.args.join(' '));
  }
  fs.writeFileSync(path.join(dir, 'inputs/broken.json'), '{not json');
  let res = run(SPEC_CLI, ['--snapshot', 'inputs/broken.json'], dir);
  assert.equal(res.status, 1);
  assert.equal(JSON.parse(res.stderr).error.code, 'INVALID_SNAPSHOT_JSON');
  const emptyDir = tempDir(t);
  res = run(SPEC_CLI, ['--snapshot', baseFile, '--root', emptyDir], emptyDir);
  assert.equal(res.status, 1);
  assert.equal(JSON.parse(res.stderr).error.code, 'NOT_INITIALIZED');
  assert.equal(fs.existsSync(path.join(dir, 'sap-artifacts/spec')), false, '非法输入不得写出产物目录');
  assert.equal(runsOf(dir).length, runsBefore, '非法输入不得新建 run');
  assert.equal(hash(baseFile), baseHash);
});

test('abap-to-spec：--root/--id 覆盖、默认 id、确定性与输入哈希不变', (t) => {
  const dir = initProject(t);
  const file = writeJson(path.join(dir, 'inputs/spec.json'), specSnapshot());
  const before = hash(file);
  const otherCwd = tempDir(t);
  const res = run(SPEC_CLI, ['--snapshot', file, '--root', dir, '--id', 'CUSTOM-SPEC-ID'], otherCwd);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.ok, true);
  assert.equal(out.reportId, 'CUSTOM-SPEC-ID');
  assert.equal(out.snapshotId, 'SPEC-PO-TRACK');
  assert.equal(out.htmlPath, 'sap-artifacts/spec/CUSTOM-SPEC-ID/CUSTOM-SPEC-ID-abap-spec-zh-CN.html');
  assert.equal(out.markdownPath, 'sap-artifacts/spec/CUSTOM-SPEC-ID/CUSTOM-SPEC-ID-abap-spec-zh-CN.md');
  assert.equal(out.jsonPath, 'sap-artifacts/spec/CUSTOM-SPEC-ID/CUSTOM-SPEC-ID-abap-spec-zh-CN.json');
  assert.ok(fs.existsSync(path.join(dir, out.htmlPath)));
  assert.ok(fs.existsSync(path.join(dir, '.sap-workbench/runs', out.runId, 'run.json')));
  const customReport = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(customReport.id, 'CUSTOM-SPEC-ID');
  assert.equal(customReport.snapshot.id, 'SPEC-PO-TRACK');
  assert.equal(customReport.snapshot.sha256, before);
  const res2 = run(SPEC_CLI, ['--snapshot', 'inputs/spec.json'], dir);
  assert.equal(res2.status, 0, res2.stderr);
  const out2 = JSON.parse(res2.stdout);
  assert.equal(out2.reportId, 'SPEC-PO-TRACK');
  assert.notEqual(out.runId, out2.runId);
  const report2 = JSON.parse(fs.readFileSync(path.join(dir, out2.jsonPath), 'utf8'));
  for (const key of ['sections', 'resultSummary', 'lineRefs', 'steps', 'gaps', 'tables', 'selects', 'authorityChecks', 'messages', 'dependencies', 'hardcoding', 'assumptions']) {
    assert.deepEqual(report2[key], customReport[key], key + ' 应可确定复现');
  }
  assert.equal(hash(file), before, '输入快照只读');
  const runs = runsOf(dir);
  assert.ok(runs.includes(out.runId) && runs.includes(out2.runId));
});

function manualSnapshot() {
  return {
    schemaVersion: 1,
    meta: { id: 'MANUAL-PO-TRACK', synthetic: true, capturedAt: '2027-01-10T09:00:00+08:00', source: '合成样例：采购订单跟踪报表用户访谈整理', system: { sid: 'QAS', client: '100' } },
    program: { name: 'ZMMR_PO_TRACK', title: '采购订单跟踪报表', purpose: '按工厂与日期范围查询采购订单执行情况并导出清单。', audience: '采购执行人员与采购主管', relatedSpecProgram: 'ZMMR_PO_TRACK' },
    prerequisites: ['已获得事务代码 ZMMR_PO_TRACK 的访问权限', '工厂与采购组织主数据已维护'],
    roles: ['采购执行人员', '采购主管'],
    fields: [
      { name: 'P_WERKS', label: '工厂', required: true, type: 'CHAR(4)', help: '输入要查询的工厂代码' },
      { name: 'S_BUDAT', label: '凭证日期', required: false },
      { name: 'P_DAYS', label: '回溯天数' },
    ],
    steps: [
      { id: 'S1', title: '打开报表', instruction: '在命令框中输入事务代码 ZMMR_PO_TRACK 并回车，进入选择屏幕。', expected: '显示采购订单跟踪报表选择屏幕。', screen: '采购订单跟踪报表选择屏幕', fields: [] },
      { id: 'S2', title: '输入查询条件', instruction: '在“工厂”输入 1000，在“凭证日期”选择本月范围后点击执行。', expected: '系统列出符合条件的采购订单清单。', screen: '选择屏幕', fields: ['P_WERKS', 'S_BUDAT'] },
    ],
    outputs: ['采购订单跟踪清单（可按 ALV 导出）'],
    messages: [
      { code: 'E001', text: '未找到符合条件的采购订单', meaning: '当前筛选条件下没有数据', cause: '筛选范围过窄或数据尚未创建', action: '放宽日期范围后重试' },
      { code: 'W001', text: '请检查必填字段', meaning: '必填字段为空' },
    ],
    notes: ['导出前请确认清单中的数据范围符合授权要求。'],
    contacts: [{ name: '采购系统支持组', role: '业务支持', contact: '内线 8000' }],
  };
}

test('abap-to-manual：完整事实快照成功路径——步骤/字段/消息渲染、三格式产物、证据与合成声明', (t) => {
  const dir = initProject(t);
  const file = writeJson(path.join(dir, 'inputs/manual.json'), manualSnapshot());
  const before = hash(file);
  const res = run(MANUAL_CLI, ['--snapshot', 'inputs/manual.json'], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.ok, true);
  assert.equal(out.skill, 'abap-to-manual');
  assert.equal(out.reportId, 'MANUAL-PO-TRACK');
  assert.equal(out.snapshotId, 'MANUAL-PO-TRACK');
  assert.equal(out.program, 'ZMMR_PO_TRACK');
  assert.equal(out.snapshotSynthetic, true);
  assert.equal(out.tone, 'green');
  assert.equal(out.verdict, '用户手册基于已提供事实生成 · 未发现数据缺口警告');
  assert.deepEqual(out.warnings, []);
  assert.equal(out.htmlPath, 'sap-artifacts/manual/MANUAL-PO-TRACK/MANUAL-PO-TRACK-manual-zh-CN.html');
  assert.equal(out.markdownPath, 'sap-artifacts/manual/MANUAL-PO-TRACK/MANUAL-PO-TRACK-manual-zh-CN.md');
  assert.equal(out.jsonPath, 'sap-artifacts/manual/MANUAL-PO-TRACK/MANUAL-PO-TRACK-manual-zh-CN.json');
  for (const ext of ['html', 'md', 'json']) assert.ok(fs.existsSync(path.join(dir, 'sap-artifacts/manual/MANUAL-PO-TRACK', 'MANUAL-PO-TRACK-manual-zh-CN.' + ext)), ext);
  assert.equal(hash(file), before);

  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  const md = fs.readFileSync(path.join(dir, out.markdownPath), 'utf8');
  const json = fs.readFileSync(path.join(dir, out.jsonPath), 'utf8');
  assertClean(html, 'manual html');
  assertClean(md, 'manual md');
  assertClean(json, 'manual json');
  assert.match(html, /<html lang="zh-CN">/);
  assert.match(html, /name="viewport"/);
  assert.equal(html.includes('<script'), false);
  assert.equal(html.includes('<link '), false);
  assert.match(html, /合成样例/);
  assert.match(html, /字段说明表/);
  assert.match(html, /步骤 1/);
  assert.match(html, /E001/);
  assert.match(html, /采购系统支持组/);
  assert.match(html, /最终用户操作手册/);
  assert.match(md, /合成样例/);

  const report = JSON.parse(json);
  assert.equal(report.kind, 'abap-to-manual');
  assert.equal(report.id, 'MANUAL-PO-TRACK');
  assert.equal(report.language, 'zh-CN');
  assert.equal(report.snapshot.id, 'MANUAL-PO-TRACK');
  assert.equal(report.snapshot.synthetic, true);
  assert.equal(report.snapshot.sha256, hash(file));
  assert.deepEqual(report.links, { specProgram: 'ZMMR_PO_TRACK' });
  assert.equal(report.kind === 'abap-to-manual' && report.tone, 'green');
  assert.equal(report.verdict, out.verdict);
  assert.deepEqual(report.sections.map((s) => s.id), ['overview', 'prerequisites', 'fields', 'steps', 'outputs', 'messages', 'notes', 'contacts', 'limitations', 'warnings']);
  assert.equal(report.kpis.length, 5);
  assert.equal(report.limitations.length, 6);

  const rs = report.resultSummary;
  assert.equal(rs.completeness, 'complete');
  assert.deepEqual(rs.program, { name: 'ZMMR_PO_TRACK', title: '采购订单跟踪报表', audienceProvided: true, relatedSpecProgram: 'ZMMR_PO_TRACK' });
  assert.equal(rs.prerequisites, 2);
  assert.equal(rs.roles, 2);
  assert.deepEqual(rs.fields, { total: 3, required: 1, optional: 1, unspecified: 1, withHelp: 1 });
  assert.deepEqual(rs.steps, { total: 2, withExpected: 2, withScreen: 2, withFields: 1, referencedFields: 2, missingFieldRefs: 0 });
  assert.equal(rs.outputs, 1);
  assert.equal(rs.messages, 2);
  assert.equal(rs.notes, 1);
  assert.equal(rs.contacts, 1);
  assert.deepEqual(rs.warnings, { total: 0, codes: [] });

  // 归一化字段：required 缺省为 null（未说明），不是 false
  const pDays = report.fields.find((f) => f.name === 'P_DAYS');
  assert.equal(pDays.required, null);
  assert.equal(pDays.help, null);
  assert.equal(pDays.type, null);
  assert.equal(report.fields.find((f) => f.name === 'P_WERKS').required, true);
  assert.equal(report.fields.find((f) => f.name === 'S_BUDAT').required, false);
  // 归一化步骤与消息
  assert.deepEqual(report.steps.map((s) => ({ order: s.order, id: s.id, key: s.key, title: s.title })), [
    { order: 1, id: 'S1', key: 'S1', title: '打开报表' },
    { order: 2, id: 'S2', key: 'S2', title: '输入查询条件' },
  ]);
  assert.deepEqual(report.steps[1].fields, ['P_WERKS', 'S_BUDAT']);
  assert.equal(report.steps[0].screen, '采购订单跟踪报表选择屏幕');
  assert.deepEqual(report.messages[1], { code: 'W001', text: '请检查必填字段', meaning: '必填字段为空', cause: null, action: null });

  // sections 渲染断言
  const overview = report.sections.find((s) => s.id === 'overview');
  const overviewMap = Object.fromEntries(overview.rows.map((row) => [row[0], row[1]]));
  assert.equal(overviewMap['适用对象'], '采购执行人员与采购主管');
  assert.equal(overviewMap['适用角色'], '采购执行人员、采购主管');
  assert.equal(overviewMap['关联规格程序'].text, 'ZMMR_PO_TRACK');
  const fieldsSection = report.sections.find((s) => s.id === 'fields');
  assert.deepEqual(fieldsSection.columns.map((c) => c.label), ['字段名', '界面标签', '是否必填', '类型', '帮助说明']);
  const pDaysRow = fieldsSection.rows.find((row) => row[0].text === 'P_DAYS');
  assert.equal(pDaysRow[1], '回溯天数');
  assert.equal(pDaysRow[2], '未说明');
  assert.equal(pDaysRow[3], '未提供');
  assert.equal(pDaysRow[4], '未提供');
  const pWerksRow = fieldsSection.rows.find((row) => row[0].text === 'P_WERKS');
  assert.equal(pWerksRow[2], '是');
  assert.equal(pWerksRow[3], 'CHAR(4)');
  assert.equal(pWerksRow[4], '输入要查询的工厂代码');
  const stepsSection = report.sections.find((s) => s.id === 'steps');
  assert.equal(stepsSection.kind, 'list');
  assert.equal(stepsSection.items.length, 2);
  assert.equal(stepsSection.items[0].badge, '步骤 1');
  assert.equal(stepsSection.items[0].title, '打开报表');
  assert.ok(stepsSection.items[0].body.includes('ZMMR_PO_TRACK'));
  assert.deepEqual(stepsSection.items[0].bullets, ['预期结果：显示采购订单跟踪报表选择屏幕。', '界面/屏幕：采购订单跟踪报表选择屏幕']);
  assert.equal(stepsSection.items[1].badge, '步骤 2');
  assert.ok(stepsSection.items[1].meta.some((m) => m.label === '步骤 ID' && m.value === 'S2'));
  assert.ok(stepsSection.items[1].meta.some((m) => m.label === '引用字段' && m.value === 'P_WERKS, S_BUDAT'));
  const messagesSection = report.sections.find((s) => s.id === 'messages');
  assert.deepEqual(messagesSection.columns.map((c) => c.label), ['消息代码', '消息文本', '含义', '可能原因', '建议处理']);
  assert.equal(messagesSection.rows.length, 2);
  assert.equal(messagesSection.rows[0][0].text, 'E001');
  assert.equal(messagesSection.rows[0][4], '放宽日期范围后重试');
  assert.equal(messagesSection.rows[1][0].text, 'W001');
  assert.equal(messagesSection.rows[1][3], '未提供');
  assert.equal(messagesSection.rows[1][4], '未提供');
  assert.equal(report.sections.find((s) => s.id === 'prerequisites').items.length, 2);
  assert.equal(report.sections.find((s) => s.id === 'outputs').items[0].body, '采购订单跟踪清单（可按 ALV 导出）');
  assert.equal(report.sections.find((s) => s.id === 'notes').items[0].body, '导出前请确认清单中的数据范围符合授权要求。');
  assert.equal(report.sections.find((s) => s.id === 'contacts').rows[0][2], '内线 8000');
  assert.equal(report.sections.find((s) => s.id === 'warnings').items.length, 0);

  const runDir = path.join(dir, '.sap-workbench/runs', out.runId);
  const runJson = JSON.parse(fs.readFileSync(path.join(runDir, 'run.json'), 'utf8'));
  assert.equal(runJson.status, 'completed');
  assert.equal(runJson.skill, 'abap-to-manual');
  assert.equal(runJson.inputs.snapshotId, 'MANUAL-PO-TRACK');
  assert.equal(runJson.inputs.snapshotSha256, hash(file));
  assert.equal(runJson.inputs.snapshotSynthetic, true);
  assert.deepEqual(runJson.outputs.map((o) => o.path).sort(), [out.htmlPath, out.jsonPath, out.markdownPath].sort());
  const events = fs.readFileSync(path.join(runDir, 'evidence.jsonl'), 'utf8').trim().split(NL).map((line) => JSON.parse(line));
  const types = events.map((e) => e.type);
  for (const needed of ['run-started', 'snapshot-read', 'manual-validated', 'abap-manual-rendered', 'run-finished']) assert.ok(types.includes(needed), needed);
  assert.equal(events.find((e) => e.type === 'snapshot-read').status, 'observed');
  assert.equal(events.find((e) => e.type === 'manual-validated').status, 'inferred');
  assert.equal(events.find((e) => e.type === 'abap-manual-rendered').status, 'observed');
});

test('abap-to-manual：缺口警告、未提供标注、errors 别名、--root/--id 与非合成快照', (t) => {
  const dir = initProject(t);
  const partial = {
    schemaVersion: 1,
    meta: { id: 'MANUAL-PARTIAL', synthetic: false, capturedAt: '2027-01-11T09:00:00+08:00', source: '人工整理（非合成）' },
    program: { name: 'ZDEMO_MANUAL', title: '演示程序', purpose: '验证缺口警告与未提供标注。' },
    steps: [
      { id: 'S1', title: '执行操作', instruction: '按界面提示执行操作。', expected: '出现完成提示。', fields: ['P_UNKNOWN'] },
      { title: '未提供预期结果', instruction: '继续下一步操作。' },
    ],
  };
  const file = writeJson(path.join(dir, 'inputs/manual-partial.json'), partial);
  const before = hash(file);
  const otherCwd = tempDir(t);
  const res = run(MANUAL_CLI, ['--snapshot', file, '--root', dir, '--id', 'MANUAL-ALT'], otherCwd);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.ok, true);
  assert.equal(out.reportId, 'MANUAL-ALT');
  assert.equal(out.snapshotId, 'MANUAL-PARTIAL');
  assert.equal(out.snapshotSynthetic, false);
  assert.equal(out.tone, 'amber');
  assert.equal(out.htmlPath, 'sap-artifacts/manual/MANUAL-ALT/MANUAL-ALT-manual-zh-CN.html');
  assert.equal(out.markdownPath, 'sap-artifacts/manual/MANUAL-ALT/MANUAL-ALT-manual-zh-CN.md');
  assert.equal(out.jsonPath, 'sap-artifacts/manual/MANUAL-ALT/MANUAL-ALT-manual-zh-CN.json');
  const expectedCodes = ['AUDIENCE_NOT_PROVIDED', 'NO_PREREQUISITES_PROVIDED', 'NO_FIELDS_PROVIDED', 'NO_OUTPUTS_PROVIDED', 'NO_MESSAGES_PROVIDED', 'NO_NOTES_PROVIDED', 'NO_CONTACTS_PROVIDED', 'STEP_FIELD_UNDEFINED', 'STEP_EXPECTED_MISSING'];
  assert.deepEqual(out.warnings, expectedCodes);
  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.id, 'MANUAL-ALT');
  assert.equal(report.snapshot.id, 'MANUAL-PARTIAL');
  assert.equal(report.snapshot.sha256, before);
  assert.equal(report.tone, 'amber');
  const rs = report.resultSummary;
  assert.equal(rs.completeness, 'partial');
  assert.equal(rs.warnings.total, 9);
  assert.deepEqual(rs.warnings.codes, expectedCodes);
  assert.equal(rs.steps.total, 2);
  assert.equal(rs.steps.withExpected, 1);
  assert.equal(rs.steps.missingFieldRefs, 1);
  assert.equal(rs.fields.total, 0);
  const fieldWarn = report.warnings.find((w) => w.code === 'STEP_FIELD_UNDEFINED');
  assert.equal(fieldWarn.stepId, 'S1');
  assert.equal(fieldWarn.order, 1);
  assert.equal(fieldWarn.field, 'P_UNKNOWN');
  assert.ok(fieldWarn.message.includes('P_UNKNOWN'));
  const expectedWarn = report.warnings.find((w) => w.code === 'STEP_EXPECTED_MISSING');
  assert.equal(expectedWarn.stepId, 'S2');
  assert.equal(expectedWarn.order, 2);
  assert.equal(report.steps[1].id, null);
  assert.equal(report.steps[1].key, 'S2');
  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  const md = fs.readFileSync(path.join(dir, out.markdownPath), 'utf8');
  assertClean(html, 'partial html');
  assertClean(md, 'partial md');
  assert.equal(html.includes('合成样例快照'), false, '非合成快照不应显示合成声明');
  assert.equal(html.includes('合成样例'), false, '非合成快照不应出现合成声明');
  assert.match(html, /未说明/);
  assert.match(html, /未提供/);
  assert.match(html, /STEP_FIELD_UNDEFINED/);
  const fieldsSection = report.sections.find((s) => s.id === 'fields');
  assert.equal(fieldsSection.rows.length, 0);
  assert.ok(fieldsSection.emptyText.includes('未提供字段说明'));
  const prereqSection = report.sections.find((s) => s.id === 'prerequisites');
  assert.equal(prereqSection.items.length, 0);
  assert.ok(prereqSection.emptyText.includes('未提供前置条件'));
  const stepsSection = report.sections.find((s) => s.id === 'steps');
  assert.equal(stepsSection.items.length, 2);
  assert.deepEqual(stepsSection.items[1].bullets, ['预期结果：未提供', '界面/屏幕：未提供']);
  assert.equal(stepsSection.items[1].meta, undefined);
  assert.equal(report.sections.find((s) => s.id === 'warnings').items.length, 9);
  assert.equal(hash(file), before);

  // errors 是 messages 的别名，归一化输出为 messages
  const alias = manualSnapshot();
  alias.meta.id = 'MANUAL-ERR-ALIAS';
  alias.errors = alias.messages;
  delete alias.messages;
  writeJson(path.join(dir, 'inputs/manual-errors-alias.json'), alias);
  const resAlias = run(MANUAL_CLI, ['--snapshot', 'inputs/manual-errors-alias.json'], dir);
  assert.equal(resAlias.status, 0, resAlias.stderr);
  const outAlias = JSON.parse(resAlias.stdout);
  assert.deepEqual(outAlias.warnings, []);
  const aliasReport = JSON.parse(fs.readFileSync(path.join(dir, outAlias.jsonPath), 'utf8'));
  assert.equal(aliasReport.messages.length, 2);
  assert.equal(aliasReport.messages[0].code, 'E001');
  assert.equal(aliasReport.messages[1].meaning, '必填字段为空');
});

test('abap-to-manual：非法输入以明确错误码拒绝，不写产物也不建 run，输入哈希不变', (t) => {
  const dir = initProject(t);
  const baseFile = writeJson(path.join(dir, 'inputs/manual-base.json'), manualSnapshot());
  const baseHash = hash(baseFile);
  const cases = [];
  const add = (name, mutate, code) => {
    const snap = manualSnapshot();
    mutate(snap);
    cases.push({ name, file: writeJson(path.join(dir, 'inputs/bad-manual-' + name + '.json'), snap), code });
  };
  add('steps-missing', (s) => { delete s.steps; }, 'NO_STEPS');
  add('steps-empty', (s) => { s.steps = []; }, 'NO_STEPS');
  add('dup-step-id', (s) => { s.steps[1].id = 's1'; }, 'DUPLICATE_STEP_ID');
  add('step-id-bad', (s) => { s.steps[0].id = '../S1'; }, 'INVALID_STEP');
  add('step-title-missing', (s) => { s.steps[0].title = '   '; }, 'INVALID_STEP');
  add('step-instruction-missing', (s) => { delete s.steps[0].instruction; }, 'INVALID_STEP');
  add('step-expected-type', (s) => { s.steps[0].expected = 123; }, 'INVALID_STEP');
  add('step-unknown-key', (s) => { s.steps[0].extra = 1; }, 'UNKNOWN_FIELD');
  add('step-fields-type', (s) => { s.steps[0].fields = 'P_WERKS'; }, 'INVALID_STEP');
  add('fields-dup', (s) => { s.fields.push({ name: 'p_werks', label: '重复字段' }); }, 'DUPLICATE_FIELD');
  add('field-label-missing', (s) => { delete s.fields[0].label; }, 'INVALID_FIELD');
  add('field-required-type', (s) => { s.fields[0].required = 'yes'; }, 'INVALID_FIELD');
  add('field-unknown-key', (s) => { s.fields[0].placeholder = 'x'; }, 'UNKNOWN_FIELD');
  add('program-purpose-missing', (s) => { delete s.program.purpose; }, 'INVALID_PROGRAM');
  add('program-unknown-key', (s) => { s.program.screen = 'X'; }, 'UNKNOWN_FIELD');
  add('meta-unknown', (s) => { s.meta.version = 1; }, 'UNKNOWN_FIELD');
  add('meta-no-synthetic', (s) => { delete s.meta.synthetic; }, 'INVALID_SNAPSHOT_META');
  add('message-no-meaning', (s) => { delete s.messages[0].meaning; }, 'INVALID_MESSAGE');
  add('message-unknown-key', (s) => { s.messages[0].severity = 'E'; }, 'UNKNOWN_FIELD');
  add('both-messages-errors', (s) => { s.errors = s.messages.slice(); }, 'INVALID_SNAPSHOT');
  add('contact-bad', (s) => { s.contacts[0].contact = 123; }, 'INVALID_CONTACT');
  add('prereq-not-array', (s) => { s.prerequisites = 'no'; }, 'INVALID_SNAPSHOT');
  add('top-unknown', (s) => { s.version = '1'; }, 'UNKNOWN_FIELD');
  add('schema-v2', (s) => { s.schemaVersion = 2; }, 'UNSUPPORTED_SNAPSHOT_VERSION');
  add('audience-type', (s) => { s.program.audience = 42; }, 'INVALID_PROGRAM');
  add('outputs-type', (s) => { s.outputs = 'no'; }, 'INVALID_SNAPSHOT');
  const runsBefore = runsOf(dir).length;
  for (const c of cases) {
    const h = hash(c.file);
    const res = run(MANUAL_CLI, ['--snapshot', path.relative(dir, c.file)], dir);
    assert.equal(res.status, 1, c.name + ' 退出码');
    const err = JSON.parse(res.stderr);
    assert.equal(err.ok, false, c.name);
    assert.equal(err.error.code, c.code, c.name + ': ' + res.stderr);
    assert.ok(err.error.message.length > 0, c.name + ' message');
    assert.equal(hash(c.file), h, c.name + ' 输入哈希不变');
  }
  const argCases = [
    { args: [], code: 'SNAPSHOT_REQUIRED' },
    { args: ['--snapshot', 'inputs/manual-base.json', '--bogus', 'x'], code: 'INVALID_ARGUMENTS' },
    { args: ['--snapshot', 'inputs/manual-base.json', 'extra'], code: 'INVALID_ARGUMENTS' },
    { args: ['--snapshot', 'inputs/manual-base.json', '--id', '../evil'], code: 'INVALID_ID' },
    { args: ['--snapshot', 'inputs/does-not-exist.json'], code: 'SNAPSHOT_NOT_FOUND' },
  ];
  for (const c of argCases) {
    const res = run(MANUAL_CLI, c.args, dir);
    assert.equal(res.status, 1, c.args.join(' '));
    assert.equal(JSON.parse(res.stderr).error.code, c.code, c.args.join(' '));
  }
  fs.writeFileSync(path.join(dir, 'inputs/broken-manual.json'), '[1,2,');
  let res = run(MANUAL_CLI, ['--snapshot', 'inputs/broken-manual.json'], dir);
  assert.equal(res.status, 1);
  assert.equal(JSON.parse(res.stderr).error.code, 'INVALID_SNAPSHOT_JSON');
  const emptyDir = tempDir(t);
  res = run(MANUAL_CLI, ['--snapshot', baseFile, '--root', emptyDir], emptyDir);
  assert.equal(res.status, 1);
  assert.equal(JSON.parse(res.stderr).error.code, 'NOT_INITIALIZED');
  assert.equal(fs.existsSync(path.join(dir, 'sap-artifacts/manual')), false, '非法输入不得写出产物目录');
  assert.equal(runsOf(dir).length, runsBefore, '非法输入不得新建 run');
  assert.equal(hash(baseFile), baseHash);
});

test('XSS 转义：源码、程序标题/说明与手册字段/步骤/消息文本在 HTML 中全部转义', (t) => {
  const dir = initProject(t);
  const specXss = '<script>alert("spec-xss")</script>';
  const img = '<img src=x onerror=alert(1)>';
  const spec = specSnapshot();
  spec.meta.id = 'SPEC-XSS';
  spec.program.title = '标题 ' + specXss;
  spec.program.description = '说明 ' + img;
  spec.program.source = [
    '*& Report ZXSS_DEMO',
    '*& 描述 ' + img,
    'REPORT zxss_demo.',
    "PARAMETERS p_text TYPE string DEFAULT '" + specXss + "'.",
    "MESSAGE '" + img + "' TYPE 'E'.",
    "WRITE '" + specXss + "'.",
  ].join(NL);
  spec.program.includes = [];
  writeJson(path.join(dir, 'inputs/spec-xss.json'), spec);
  let res = run(SPEC_CLI, ['--snapshot', 'inputs/spec-xss.json'], dir);
  assert.equal(res.status, 0, res.stderr);
  let out = JSON.parse(res.stdout);
  const specHtml = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  assertClean(specHtml, 'spec xss html');
  assert.equal(specHtml.includes('<script'), false, 'HTML 不得出现原始 script 标签');
  assert.equal(specHtml.includes('<img src=x'), false, 'HTML 不得出现原始 img 标签');
  assert.ok(specHtml.includes('&lt;script&gt;alert(&quot;spec-xss&quot;)&lt;/script&gt;'), '脚本字面量应被 HTML 转义');
  assert.ok(specHtml.includes('&lt;img src=x onerror=alert(1)&gt;'), 'img 字面量应被 HTML 转义');
  assert.ok(specHtml.includes('&lt;script&gt;'), '源码字符串中的脚本应在 HTML 中转义');
  const specReport = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(specReport.program.title, '标题 ' + specXss, 'JSON 保留原始数据，仅 HTML 转义');
  assert.equal(specReport.program.description, '说明 ' + img);

  const manual = manualSnapshot();
  manual.meta.id = 'MANUAL-XSS';
  manual.program.title = '手册 ' + specXss;
  manual.program.purpose = '用途 ' + img;
  manual.program.audience = '对象 ' + specXss;
  manual.prerequisites = ['前置 ' + img];
  manual.roles = ['角色 ' + specXss];
  manual.fields[0].label = '标签 ' + specXss;
  manual.fields[0].help = '帮助 ' + img;
  manual.steps[0].title = '步骤 ' + specXss;
  manual.steps[0].instruction = '指令 ' + img;
  manual.steps[0].expected = '预期 ' + img;
  manual.steps[0].screen = '屏幕 ' + specXss;
  manual.messages[0].text = '消息 ' + specXss;
  manual.messages[0].meaning = '含义 ' + img;
  manual.messages[0].cause = '原因 ' + img;
  manual.messages[0].action = '处理 ' + specXss;
  manual.notes = ['注意 ' + img];
  manual.outputs = ['输出 ' + specXss];
  manual.contacts[0].name = '联系 ' + specXss;
  manual.contacts[0].role = '角色 ' + img;
  manual.contacts[0].contact = '方式 ' + specXss;
  writeJson(path.join(dir, 'inputs/manual-xss.json'), manual);
  res = run(MANUAL_CLI, ['--snapshot', 'inputs/manual-xss.json'], dir);
  assert.equal(res.status, 0, res.stderr);
  out = JSON.parse(res.stdout);
  const manualHtml = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  assertClean(manualHtml, 'manual xss html');
  assert.equal(manualHtml.includes('<script'), false, 'HTML 不得出现原始 script 标签');
  assert.equal(manualHtml.includes('<img src=x'), false, 'HTML 不得出现原始 img 标签');
  assert.ok(manualHtml.includes('&lt;script&gt;alert(&quot;spec-xss&quot;)&lt;/script&gt;'), '手册脚本字面量应被 HTML 转义');
  assert.ok(manualHtml.includes('&lt;img src=x onerror=alert(1)&gt;'), '手册 img 字面量应被 HTML 转义');
});

test('语言键与技能契约：abapDocs 顶层键唯一、动态前缀已常量化、枚举键完整、manifest/SKILL.md 合规', () => {
  const lang = JSON.parse(fs.readFileSync(LANG_FILE, 'utf8'));
  assert.deepEqual(Object.keys(lang), ['abapDocs']);
  assert.deepEqual(listLanguages(), ['zh-CN']);
  const t = createTranslator('zh-CN');
  assert.equal(ABAP_SPEC_VERSION, '0.8.0');
  assert.equal(ABAP_MANUAL_VERSION, '0.8.0');
  const libs = ['abap-to-spec.mjs', 'abap-to-spec-cli.mjs', 'abap-to-manual.mjs', 'abap-to-manual-cli.mjs'];
  const keys = new Set();
  for (const name of libs) {
    const src = fs.readFileSync(path.join(LIB_DIR, name), 'utf8');
    for (const m of src.matchAll(/\bt\('([^']+)'/g)) keys.add(m[1]);
    for (const m of src.matchAll(/\bt\.raw\('([^']+)'/g)) keys.add(m[1]);
    assert.doesNotMatch(src, /\bt\('[^']*'\s*\+/, name + ' 仍存在字面量前缀动态 t() 调用（契约测试会误判为缺键）');
    assert.doesNotMatch(src, /mcp__[a-z]/i, name + ' 不应绑定具体 MCP 工具');
  }
  assert.ok(keys.size > 100, '应扫描到足够多的语言键: ' + keys.size);
  for (const key of keys) assert.equal(t.has(key), true, '缺少语言键: ' + key);
  const enumChecks = [
    ['abapDocs.spec.warnings.', SPEC_WARNING_CODES],
    ['abapDocs.spec.gaps.', SPEC_GAP_CODES],
    ['abapDocs.spec.blockKinds.', STEP_KINDS],
    ['abapDocs.spec.fieldKinds.', FIELD_KINDS],
    ['abapDocs.spec.dependencyKinds.', DEPENDENCY_KINDS],
    ['abapDocs.spec.hardcodingKinds.', HARDCODING_KINDS],
    ['abapDocs.spec.enhancementKinds.', ENHANCEMENT_KINDS],
    ['abapDocs.spec.messageTypes.', MESSAGE_TYPES],
    ['abapDocs.spec.programTypes.', PROGRAM_TYPES],
    ['abapDocs.spec.selectionKinds.', SELECTION_KINDS],
    ['abapDocs.spec.statusLabels.', GAP_STATUSES],
    ['abapDocs.spec.messageCategories.', MESSAGE_CATEGORIES],
    ['abapDocs.manual.warnings.', MANUAL_WARNING_CODES],
  ];
  for (const [prefix, list] of enumChecks) {
    for (const item of list) assert.equal(t.has(prefix + item), true, '缺少语言键: ' + prefix + item);
  }
  assert.equal(t.has('abapDocs.manual.warnings.'), false, '不应存在带尾点的伪键');
  assert.equal(t.has('abapDocs.spec.warnings.'), false, '不应存在带尾点的伪键');

  const expectedManifestKeys = ['artifacts', 'capabilities', 'commands', 'dependsOn', 'description', 'hostRequirements', 'name', 'notIncluded', 'produces', 'references', 'snapshotSchema', 'stage', 'summary', 'version'];
  for (const name of ['abap-to-spec', 'abap-to-manual']) {
    const manifest = parseYaml(fs.readFileSync(path.join(ROOT, '.agents/skills', name, 'skill.yaml'), 'utf8'));
    assert.equal(manifest.name, name);
    assert.equal(manifest.version, '0.8.0');
    assert.deepEqual(Object.keys(manifest).sort(), expectedManifestKeys);
    assert.deepEqual(manifest.capabilities, { required: [], optional: [] });
    assert.deepEqual(manifest.dependsOn, ['sap-setup']);
    assert.ok(Array.isArray(manifest.produces) && manifest.produces.length === 3);
    assert.ok(Array.isArray(manifest.artifacts) && manifest.artifacts.length === 1);
    assert.ok(Array.isArray(manifest.commands) && manifest.commands.length === 1);
    assert.ok(Array.isArray(manifest.notIncluded) && manifest.notIncluded.length >= 3);
    assert.ok(Array.isArray(manifest.references) && manifest.references.some((r) => r.includes('AGENT.md')));
    assert.ok(manifest.hostRequirements.includes('file-read') && manifest.hostRequirements.includes('file-write') && manifest.hostRequirements.includes('terminal'));
    assert.ok(manifest.summary.length > 0 && manifest.description.length > 0 && manifest.snapshotSchema.length > 0);
    const skill = fs.readFileSync(path.join(ROOT, '.agents/skills', name, 'SKILL.md'), 'utf8');
    const m = skill.match(/^---\n([\s\S]*?)\n---\n/);
    assert.ok(m, name + ' 缺少 frontmatter');
    const fm = parseYaml(m[1]);
    assert.deepEqual(Object.keys(fm).sort(), ['description', 'name']);
    assert.equal(fm.name, name);
    assert.ok(fm.description.length >= 50 && fm.description.length <= 1000, name + ' description 长度: ' + fm.description.length);
    assert.ok(skill.split('\n').length <= 500, name + ' SKILL.md 行数');
    assert.match(skill, /AGENT\.md/);
    assert.match(skill, /routing\.md/);
    assert.doesNotMatch(skill, /mcp__[a-z]/i);
    assert.ok(fs.existsSync(path.join(ROOT, '.agents/skills', name, 'scripts', name + '.mjs')));
  }
});
