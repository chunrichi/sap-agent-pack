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
import { ITEM_KINDS, ORIENTATIONS, WARNING_CODES, SKILLS, SKILL_KEYS, KIND_KEYS, ORIENTATION_KEYS, ALIGN_KEYS, WARNING_KEYS } from '../.agents/sap/toolkit/lib/form-preview.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SETUP = path.join(ROOT, '.agents/skills/sap-setup/scripts/sap-setup.mjs');
const SMART = path.join(ROOT, '.agents/skills/smartform-preview/scripts/smartform-preview.mjs');
const ADOBE = path.join(ROOT, '.agents/skills/adobe-preview/scripts/adobe-preview.mjs');
const LIB = path.join(ROOT, '.agents/sap/toolkit/lib');
const LANG_FILE = path.join(ROOT, '.agents/sap/authoring/lang/zh-CN/formPreview.json');
const SKILL_NAMES = ['smartform-preview', 'adobe-preview'];

function tempDir(t) { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sap-agent-pack-form-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); return dir; }
function writeJson(file, value) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(value, null, 2)); return file; }
function run(script, args, cwd) { return spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' }); }
function hash(file) { return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'); }
function runDirs(dir) { const base = path.join(dir, '.sap-workbench/runs'); return fs.existsSync(base) ? fs.readdirSync(base, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name) : []; }
function initProject(t) {
  const dir = tempDir(t);
  const answers = writeJson(path.join(dir, 'inputs/setup.json'), { projectCode: 'FP-TEST', projectName: '表单离线预览测试项目', language: 'zh-CN', modules: ['MM', 'SD'], businessCountries: ['CN'] });
  const res = run(SETUP, ['init', '--answers', answers], dir);
  assert.equal(res.status, 0, res.stderr);
  return dir;
}
const UNRESOLVED = /\{(warnings|pages|items|text|field|table|line|rect|missing|count|distinct|portrait|landscape|outside|overflow|empty|rows|cells|occurrences|value|preview|size|color|width|top|right|bottom|left|total|item|kind|x|y|w|h|actual|declared|height|columns|where|row|column|itemId|offline|background|codes|paper|orientation|generatedAt|version|sha|source|capturedAt|id)\}/;
function assertClean(text, label) {
  assert.doesNotMatch(text, /MISSING_I18N/, label + ': 不应出现 MISSING_I18N');
  assert.doesNotMatch(text, /\bundefined\b/, label + ': 不应出现 undefined');
  const match = UNRESOLVED.exec(text);
  assert.equal(match, null, label + ': 存在未替换的占位符 ' + (match ? match[0] : ''));
}

function baseSnapshot() {
  return {
    schemaVersion: 1,
    meta: { id: 'SF-PREVIEW-01', synthetic: true, capturedAt: '2027-01-20T09:00:00+08:00', source: '合成样例：SmartForm 布局基线', system: { sid: 'QAS', client: '100' } },
    form: { name: 'Z_MM_PO_FORM', title: '采购订单打印布局（合成样例）', description: '合成样例：仅用于离线预览功能验证' },
    page: { size: 'A4', orientation: 'portrait', marginsMm: { top: 15, right: 12, bottom: 15, left: 12 } },
    sampleData: { po_number: '4500012345', vendor_name: '合成供应商' },
    items: [
      { id: 'title', kind: 'text', x: 15, y: 18, w: 120, h: 12, text: '采购订单', style: { fontSizePt: 16, bold: true } },
      { id: 'po-no', kind: 'field', x: 140, y: 18, w: 58, h: 8, field: 'po_number', style: { fontSizePt: 10, align: 'right' } },
      { id: 'vendor', kind: 'field', x: 15, y: 34, w: 100, h: 8, field: 'vendor_name' },
      { id: 'table', kind: 'table', x: 15, y: 52, w: 183, h: 50, columns: [{ label: '行项目', widthMm: 20 }, { label: '物料', widthMm: 60 }, { label: '数量', widthMm: 25, align: 'right' }, { label: '备注', widthMm: 78 }], rows: [[10, '合成物料 A', 5, '加急'], [20, '合成物料 B', 12, '常规']] },
      { id: 'sep', kind: 'line', x: 15, y: 110, w: 183, h: 0, style: { strokeWidthMm: 0.5, dash: 'dashed' } },
      { id: 'box', kind: 'rect', x: 15, y: 116, w: 60, h: 16, style: { fill: '#f8fafc', strokeWidthMm: 0.3 } },
      { id: 'note', kind: 'text', x: 15, y: 140, w: 183, h: 10, text: '第一行\n第二行' }
    ]
  };
}

function cleanSummary(overrides) {
  return Object.assign({
    snapshotSynthetic: true,
    pages: { total: 1, portrait: 1, landscape: 0 },
    items: { total: 7, byKind: { text: 2, field: 2, table: 1, line: 1, rect: 1 } },
    tables: { count: 1, rows: 2, columns: 4, cells: 8 },
    missingFields: { occurrences: 0, distinct: 0, names: [] },
    warnings: { total: 0, codes: [], breakdown: { outsidePage: 0, outsidePrintable: 0, tableColumnOverflow: 0, tableRowOverflow: 0, missingSampleData: 0, emptyPage: 0, tableNoRows: 0 } }
  }, overrides || {});
}

test('smartform-preview：合成快照成功路径、三格式产物、逐页内联 SVG 与证据', (t) => {
  const dir = initProject(t);
  const sf = writeJson(path.join(dir, 'inputs/layout.json'), baseSnapshot());
  const before = hash(sf);
  const res = run(SMART, ['--snapshot', 'inputs/layout.json'], dir);
  assert.equal(res.status, 0, res.stderr);
  assert.equal(res.stderr.trim(), '');
  const out = JSON.parse(res.stdout);
  assert.equal(out.ok, true);
  assert.equal(out.skill, 'smartform-preview');
  assert.equal(out.reportId, 'SF-PREVIEW-01');
  assert.equal(out.snapshotId, 'SF-PREVIEW-01');
  assert.equal(out.title, 'SmartForm 离线打印布局预览');
  assert.equal(out.tone, 'green');
  assert.equal(out.snapshotSynthetic, true);
  assert.equal(out.verdict, '离线预览已生成，未发现布局或数据警告（非 SAP 真实输出）');
  assert.deepEqual(out.warnings, []);
  assert.deepEqual(out.resultSummary, cleanSummary());
  assert.equal(out.htmlPath, 'sap-artifacts/forms/preview/SF-PREVIEW-01/SF-PREVIEW-01-smartform-preview-zh-CN.html');
  assert.equal(out.markdownPath, 'sap-artifacts/forms/preview/SF-PREVIEW-01/SF-PREVIEW-01-smartform-preview-zh-CN.md');
  assert.equal(out.jsonPath, 'sap-artifacts/forms/preview/SF-PREVIEW-01/SF-PREVIEW-01-smartform-preview-zh-CN.json');
  for (const key of ['htmlPath', 'markdownPath', 'jsonPath']) assert.ok(fs.existsSync(path.join(dir, out[key])), key + ' 产物应存在');

  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  const md = fs.readFileSync(path.join(dir, out.markdownPath), 'utf8');
  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.match(html, /<html lang="zh-CN">/);
  assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1">/);
  assert.match(html, /<title>SmartForm 离线打印布局预览 · SF-PREVIEW-01<\/title>/);
  assert.match(html, /SmartForm 离线布局预览/);
  assert.match(html, /合成样例数据，仅用于离线预览功能验证，不代表真实 SAP 表单或客户数据。/);
  assert.match(html, /合成样例数据，仅用于离线预览功能验证/);
  assert.ok(html.includes('不连接 SAP'));
  assert.ok(html.includes('不调用 SAP 表单渲染/打印'));
  assert.ok(html.includes('不产出 PDF'));
  assert.ok(html.includes('不解析 Smart Form 源对象'));
  assert.ok(html.includes('SmartForm 局限'));
  assert.doesNotMatch(html, /<script|rel="stylesheet"|<link\b|<iframe|<object|<embed/i);

  assert.equal((html.match(/<svg /g) || []).length, 1);
  assert.ok(html.includes('viewBox="-4 -4 218 305"'));
  assert.ok(html.includes('data-page="1"'));
  assert.ok(html.includes('data-page-count="1"'));
  assert.ok(html.includes('aria-label="第 1 / 1 页离线预览，页面 210 × 297 mm"'));
  assert.ok(html.includes('data-role="paper"'));
  assert.ok(html.includes('data-role="printable-guide"'));
  assert.ok(html.includes('data-role="crop-marks"'));
  assert.ok(html.includes('data-role="page-header"'));
  assert.ok(html.includes('data-role="page-footer"'));
  assert.ok(html.includes('第 1 / 1 页 · 离线预览 · 非 SAP 真实输出'));
  assert.ok(html.includes('合成样例 · Z_MM_PO_FORM'));
  assert.ok(html.includes('data-kind="text"'));
  assert.equal((html.match(/data-kind="text"/g) || []).length, 2);
  assert.equal((html.match(/data-kind="field"/g) || []).length, 2);
  assert.equal((html.match(/data-kind="table"/g) || []).length, 1);
  assert.equal((html.match(/data-kind="line"/g) || []).length, 1);
  assert.equal((html.match(/data-kind="rect"/g) || []).length, 1);
  for (const id of ['title', 'po-no', 'vendor', 'table', 'sep', 'box', 'note']) assert.ok(html.includes('data-item-id="' + id + '"'), '缺少元素 ' + id);
  for (const text of ['采购订单', '4500012345', '合成供应商', '合成物料 A', '加急', '第一行', '第二行']) assert.ok(html.includes(text), 'HTML 缺少文本: ' + text);
  assert.ok(html.includes('data-missing="false"'));
  assert.ok(html.includes('KPI') === false);
  assert.ok(html.includes('逐页离线预览'));
  assert.ok(html.includes('元素清单'));
  assert.ok(html.includes('布局与数据警告'));
  assert.ok(html.includes('缺失字段'));
  assert.ok(html.includes('范围与声明'));
  assert.ok(html.includes('未发现布局或数据警告。'));
  assert.ok(html.includes('所有被引用的字段均已在 sampleData 中提供。'));
  assert.ok(html.includes('快照 SHA-256'));
  assertClean(html, 'smartform html');

  assert.match(md, /^# SmartForm 离线打印布局预览/);
  assert.ok(md.includes('- 报告 ID: SF-PREVIEW-01'));
  assert.ok(md.includes('- 技能: SmartForm 离线预览 (smartform-preview)'));
  assert.ok(md.includes('## 关键指标'));
  assert.ok(md.includes('| 指标 | 值 | 说明 |'));
  assert.ok(md.includes('| 页面数 | 1 | 纵向 1 · 横向 0 |'));
  assert.ok(md.includes('| 元素总数 | 7 | 文字 2 · 字段 2 · 表格 1 · 线条 1 · 矩形 1 |'));
  assert.ok(md.includes('## 页面与坐标概览'));
  assert.ok(md.includes('| 1 | A4 | 纵向 | 210 × 297 | 15 / 12 / 15 / 12 | #ffffff | 7 |'));
  assert.ok(md.includes('## 逐页离线预览'));
  assert.ok(md.includes('### 第 1 / 1 页 · A4 · 纵向 · 210 × 297 mm · 元素 7'));
  assert.ok(md.includes('## 元素清单'));
  assert.ok(md.includes('| ID | 页 | 类型 | 坐标 x, y (mm) | 尺寸 w × h (mm) | 内容 / 字段 | 样式摘要 | 警告 |'));
  assert.ok(md.includes('| title | 1 | 文字 | 15, 18 | 120 × 12 | 文字：采购订单 | 16pt · 粗体 · 左对齐 | — |'));
  assert.ok(md.includes('| table | 1 | 表格 | 15, 52 | 183 × 50 | 表格：4 列 × 2 行 | 9pt · 描边 #94a3b8 · 线宽 0.3 mm | — |'));
  assert.ok(md.includes('| sep | 1 | 线条 | 15, 110 | 183 × 0 | 线段 (15, 110) → (198, 110) | 描边 #13233f · 线宽 0.5 mm · 虚线 | — |'));
  assert.ok(md.includes('| box | 1 | 矩形 | 15, 116 | 60 × 16 | 矩形 60 × 16 mm | 填充 #f8fafc · 描边 #13233f · 线宽 0.3 mm | — |'));
  assert.ok(md.includes('## 布局与数据警告'));
  assert.ok(md.includes('未发现布局或数据警告。'));
  assert.ok(md.includes('## 缺失字段'));
  assert.ok(md.includes('所有被引用的字段均已在 sampleData 中提供。'));
  assert.ok(md.includes('## 范围与声明'));
  assert.ok(md.includes('SmartForm 局限'));
  assert.ok(md.includes('未实现：'));
  assert.ok(md.includes('> 合成样例数据，仅用于离线预览功能验证，不代表真实 SAP 表单或客户数据。'));
  assertClean(md, 'smartform md');

  assert.equal(report.kind, 'smartform-preview');
  assert.equal(report.skill, 'smartform-preview');
  assert.equal(report.schemaVersion, 1);
  assert.equal(report.language, 'zh-CN');
  assert.equal(report.id, 'SF-PREVIEW-01');
  assert.equal(report.title, 'SmartForm 离线打印布局预览');
  assert.equal(report.tone, 'green');
  assert.equal(report.verdict, out.verdict);
  assert.equal(report.snapshot.id, 'SF-PREVIEW-01');
  assert.equal(report.snapshot.synthetic, true);
  assert.equal(report.snapshot.sha256, before);
  assert.deepEqual(report.snapshot.system, { sid: 'QAS', client: '100' });
  assert.equal(report.form.name, 'Z_MM_PO_FORM');
  assert.equal(report.form.title, '采购订单打印布局（合成样例）');
  assert.equal(report.warnings.length, 0);
  assert.equal(report.missingFields.length, 0);
  assert.equal(report.notices.length, 7);
  assert.ok(report.notices.some((n) => n.includes('不连接 SAP')));
  assert.ok(report.notices.some((n) => n.includes('SmartForm 局限')));
  assert.ok(report.notices.some((n) => n.includes('未实现：')));
  assert.deepEqual(report.sections.map((s) => s.id), ['overview', 'pages', 'items', 'warnings', 'missingFields']);
  assert.equal(report.pages.length, 1);
  assert.equal(report.pages[0].widthMm, 210);
  assert.equal(report.pages[0].heightMm, 297);
  assert.equal(report.pages[0].orientation, 'portrait');
  assert.equal(report.pages[0].size, 'A4');
  assert.deepEqual(report.pages[0].marginsMm, { top: 15, right: 12, bottom: 15, left: 12 });
  assert.equal(report.pages[0].background, '#ffffff');
  assert.equal(report.pages[0].itemCount, 7);
  assert.deepEqual(report.pages[0].itemIds, ['title', 'po-no', 'vendor', 'table', 'sep', 'box', 'note']);
  assert.equal(report.items.length, 7);
  const tableItem = report.items.find((item) => item.id === 'table');
  assert.deepEqual(tableItem.tableLayout.columnWidthsMm, [20, 60, 25, 78]);
  assert.ok(Math.abs(tableItem.tableLayout.rowHeightMm - 9 * 0.352778 * 1.9) < 0.001);
  assert.ok(Math.abs(tableItem.tableLayout.tableHeightMm - 3 * 9 * 0.352778 * 1.9) < 0.001);
  assert.equal(tableItem.tableLayout.columnOverflow, false);
  assert.equal(tableItem.tableLayout.rowOverflow, false);
  assert.deepEqual(tableItem.rows, [[10, '合成物料 A', 5, '加急'], [20, '合成物料 B', 12, '常规']]);
  assert.deepEqual(tableItem.displayRows, [['10', '合成物料 A', '5', '加急'], ['20', '合成物料 B', '12', '常规']]);
  assert.equal(tableItem.columns[2].align, 'right');
  const fieldItem = report.items.find((item) => item.id === 'po-no');
  assert.equal(fieldItem.value, '4500012345');
  assert.equal(fieldItem.display, '4500012345');
  assert.equal(fieldItem.missing, false);
  assert.equal(fieldItem.style.align, 'right');
  const noteItem = report.items.find((item) => item.id === 'note');
  assert.equal(noteItem.text, '第一行\n第二行');
  assert.equal(noteItem.style.fontSizePt, 10);
  assert.equal(noteItem.style.color, '#13233f');
  assert.equal(report.items.find((item) => item.id === 'sep').style.dash, 'dashed');
  assert.equal(report.items.find((item) => item.id === 'box').style.fill, '#f8fafc');
  assert.equal(report.items.find((item) => item.id === 'table').style.stroke, '#94a3b8');
  const kpiMap = Object.fromEntries(report.kpis.map((k) => [k.label, k.value]));
  assert.deepEqual(kpiMap, { '页面数': '1', '元素总数': '7', '缺数据字段': '0', '布局/数据警告': '0', '表格': '1' });
  assert.equal(report.resultSummary.tables.cells, 8);
  assert.deepEqual(report.resultSummary, cleanSummary());

  const runDir = path.join(dir, '.sap-workbench/runs', out.runId);
  const runJson = JSON.parse(fs.readFileSync(path.join(runDir, 'run.json'), 'utf8'));
  assert.equal(runJson.skill, 'smartform-preview');
  assert.equal(runJson.status, 'completed');
  assert.equal(runJson.outputs.length, 3);
  assert.equal(runJson.inputs.snapshotId, 'SF-PREVIEW-01');
  assert.equal(runJson.inputs.reportId, 'SF-PREVIEW-01');
  assert.equal(runJson.inputs.snapshotSha256, before);
  assert.equal(runJson.inputs.snapshotSynthetic, true);
  assert.deepEqual(runJson.warnings, []);
  const outPaths = new Set(runJson.outputs.map((o) => o.path));
  assert.ok(outPaths.has(out.htmlPath) && outPaths.has(out.markdownPath) && outPaths.has(out.jsonPath));
  const ev = fs.readFileSync(path.join(runDir, 'evidence.jsonl'), 'utf8');
  assert.match(ev, /"type":"snapshot-read"/);
  assert.match(ev, /"type":"form-layout-validated"/);
  assert.match(ev, /"type":"form-preview-rendered"/);
  assert.match(ev, /"status":"inferred"/);
  assert.match(ev, /"status":"observed"/);
  assert.ok(ev.includes(before));
  assert.equal(hash(sf), before, '输入快照不得被改写');
  assert.deepEqual(fs.readdirSync(path.join(dir, 'sap-artifacts/forms/preview')), ['SF-PREVIEW-01']);
});

test('adobe-preview：技能差异、同 ID 共存、--id/--root 与非合成无合成横幅', (t) => {
  const dir = initProject(t);
  const snap = baseSnapshot();
  snap.meta = { id: 'SHARED-FORM-01', synthetic: false, capturedAt: '2027-01-21T10:00:00+08:00', source: '人工整理的离线布局快照（非合成）', system: 'QAS · 100' };
  snap.form.title = '采购申请表单离线布局';
  const sf = writeJson(path.join(dir, 'inputs/shared.json'), snap);
  const before = hash(sf);
  const res = run(ADOBE, ['--snapshot', sf, '--root', dir, '--id', 'Report-Shared-01'], ROOT);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.ok, true);
  assert.equal(out.skill, 'adobe-preview');
  assert.equal(out.reportId, 'Report-Shared-01');
  assert.equal(out.snapshotId, 'SHARED-FORM-01');
  assert.equal(out.title, 'Adobe 表单离线打印布局预览');
  assert.equal(out.tone, 'green');
  assert.equal(out.snapshotSynthetic, false);
  assert.equal(out.htmlPath, 'sap-artifacts/forms/preview/Report-Shared-01/Report-Shared-01-adobe-preview-zh-CN.html');
  assert.equal(out.markdownPath, 'sap-artifacts/forms/preview/Report-Shared-01/Report-Shared-01-adobe-preview-zh-CN.md');
  assert.equal(out.jsonPath, 'sap-artifacts/forms/preview/Report-Shared-01/Report-Shared-01-adobe-preview-zh-CN.json');
  const adobeHtmlPath = path.join(dir, out.htmlPath);
  const adobeHtml = fs.readFileSync(adobeHtmlPath, 'utf8');
  const adobeMd = fs.readFileSync(path.join(dir, out.markdownPath), 'utf8');
  assert.ok(adobeHtml.includes('<h1>Adobe 表单离线打印布局预览</h1>'));
  assert.ok(adobeHtml.includes('Adobe 表单离线布局预览'));
  assert.ok(adobeHtml.includes('不调用 Adobe Document Services'));
  assert.ok(adobeHtml.includes('不解析 Adobe 表单模板（XDP/XML）'));
  assert.ok(adobeHtml.includes('Adobe 局限'));
  assert.ok(adobeHtml.includes('不连接 SAP'));
  assert.ok(!adobeHtml.includes('SmartForm'));
  assert.ok(!adobeHtml.includes('合成样例数据，仅用于离线预览功能验证'));
  assert.ok(!adobeHtml.includes('合成样例'));
  assert.ok(!adobeMd.includes('合成样例数据，仅用于离线预览功能验证'));
  assert.ok(!adobeMd.includes('合成样例'));
  assertClean(adobeHtml, 'adobe html');
  assertClean(adobeMd, 'adobe md');
  let report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.kind, 'adobe-preview');
  assert.equal(report.skill, 'adobe-preview');
  assert.equal(report.id, 'Report-Shared-01');
  assert.equal(report.snapshot.id, 'SHARED-FORM-01');
  assert.equal(report.snapshot.synthetic, false);
  assert.equal(report.snapshot.system, 'QAS · 100');
  assert.equal(report.snapshot.sha256, before);
  assert.ok(report.notices.some((n) => n.includes('Adobe 局限')));
  assert.ok(report.notices.some((n) => n.includes('不解析 Adobe 表单模板')));
  assert.ok(report.subtitle.includes('不调用 Adobe Document Services'));
  const adobeHash = hash(adobeHtmlPath);

  const res2 = run(SMART, ['--snapshot', 'inputs/shared.json', '--id', 'Report-Shared-01'], dir);
  assert.equal(res2.status, 0, res2.stderr);
  const out2 = JSON.parse(res2.stdout);
  assert.equal(out2.skill, 'smartform-preview');
  assert.equal(out2.reportId, 'Report-Shared-01');
  assert.equal(out2.snapshotId, 'SHARED-FORM-01');
  assert.equal(out2.title, 'SmartForm 离线打印布局预览');
  assert.equal(out2.snapshotSynthetic, false);
  assert.equal(out2.htmlPath, 'sap-artifacts/forms/preview/Report-Shared-01/Report-Shared-01-smartform-preview-zh-CN.html');
  const smartHtml = fs.readFileSync(path.join(dir, out2.htmlPath), 'utf8');
  assert.ok(smartHtml.includes('<h1>SmartForm 离线打印布局预览</h1>'));
  assert.ok(smartHtml.includes('SmartForm 局限'));
  assert.ok(!smartHtml.includes('Adobe 局限'));
  assert.ok(!smartHtml.includes('合成样例'));
  assertClean(smartHtml, 'smart shared html');
  const files = fs.readdirSync(path.join(dir, 'sap-artifacts/forms/preview/Report-Shared-01')).sort();
  assert.deepEqual(files, [
    'Report-Shared-01-adobe-preview-zh-CN.html', 'Report-Shared-01-adobe-preview-zh-CN.json', 'Report-Shared-01-adobe-preview-zh-CN.md',
    'Report-Shared-01-smartform-preview-zh-CN.html', 'Report-Shared-01-smartform-preview-zh-CN.json', 'Report-Shared-01-smartform-preview-zh-CN.md'
  ]);
  assert.equal(hash(adobeHtmlPath), adobeHash, '另一技能的运行不得覆盖 Adobe 预览 HTML');
  report = JSON.parse(fs.readFileSync(path.join(dir, out2.jsonPath), 'utf8'));
  assert.equal(report.skill, 'smartform-preview');
  assert.equal(report.id, 'Report-Shared-01');
  assert.equal(report.snapshot.id, 'SHARED-FORM-01');
  assert.equal(hash(sf), before, '输入快照不得被改写');
});

test('字段与表格：sampleData 替换、缺字段占位、缺失统计与字面量保留', (t) => {
  const dir = initProject(t);
  const snap = baseSnapshot();
  snap.meta.id = 'MISSING-DEMO-01';
  snap.sampleData = { po_number: '4500012345', vendor_name: '合成供应商', empty_note: '', count: 0, null_field: null, unused: '未使用值' };
  snap.items = [
    { id: 'po', kind: 'field', x: 15, y: 20, w: 80, h: 8, field: 'po_number' },
    { id: 'phone', kind: 'field', x: 15, y: 32, w: 80, h: 8, field: 'missing_phone' },
    { id: 'skus', kind: 'table', x: 15, y: 46, w: 183, h: 30, columns: [{ label: 'A' }, { label: 'B' }, { label: 'C' }], rows: [['{po_number}', '{unknown_item}', '{vendor_name}']] },
    { id: 'nullf', kind: 'field', x: 15, y: 84, w: 80, h: 8, field: 'null_field' },
    { id: 'empty', kind: 'field', x: 15, y: 96, w: 80, h: 8, field: 'empty_note' },
    { id: 'zero', kind: 'field', x: 15, y: 108, w: 80, h: 8, field: 'count' },
    { id: 'lit', kind: 'text', x: 15, y: 120, w: 120, h: 8, text: '字面量 {po_number} 不替换' }
  ];
  const sf = writeJson(path.join(dir, 'inputs/missing.json'), snap);
  const before = hash(sf);
  const res = run(SMART, ['--snapshot', 'inputs/missing.json'], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'amber');
  assert.ok(out.verdict.includes('存在 3 项布局或数据警告'));
  assert.deepEqual(out.warnings, ['MISSING_SAMPLE_DATA']);
  assert.equal(out.resultSummary.warnings.total, 3);
  assert.equal(out.resultSummary.warnings.breakdown.missingSampleData, 3);
  assert.deepEqual(out.resultSummary.missingFields, { occurrences: 3, distinct: 3, names: ['missing_phone', 'unknown_item', 'null_field'] });
  assert.equal(out.resultSummary.items.byKind.text, 1);
  assert.equal(out.resultSummary.items.byKind.field, 5);
  assert.equal(out.resultSummary.items.byKind.table, 1);

  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.warnings.length, 3);
  assert.deepEqual(report.warnings.map((w) => w.id), ['W-001', 'W-002', 'W-003']);
  assert.deepEqual(report.warnings.map((w) => w.code), ['MISSING_SAMPLE_DATA', 'MISSING_SAMPLE_DATA', 'MISSING_SAMPLE_DATA']);
  assert.equal(report.warnings[0].itemId, 'phone');
  assert.equal(report.warnings[0].field, 'missing_phone');
  assert.equal(report.warnings[0].placeholder, '{missing_phone}');
  assert.equal(report.warnings[0].where, '字段元素');
  assert.ok(report.warnings[0].message.includes('{missing_phone}'));
  assert.ok(report.warnings[0].message.includes('missing_phone'));
  assert.equal(report.warnings[1].itemId, 'skus');
  assert.equal(report.warnings[1].field, 'unknown_item');
  assert.equal(report.warnings[1].row, 1);
  assert.equal(report.warnings[1].column, 2);
  assert.equal(report.warnings[1].where, '表格第 1 行第 2 列');
  assert.equal(report.warnings[2].itemId, 'nullf');
  assert.equal(report.warnings[2].field, 'null_field');

  assert.deepEqual(report.missingFields.map((f) => [f.field, f.count, f.placeholder]), [['missing_phone', 1, '{missing_phone}'], ['unknown_item', 1, '{unknown_item}'], ['null_field', 1, '{null_field}']]);
  assert.equal(report.missingFields[1].locations[0].itemId, 'skus');
  assert.equal(report.missingFields[1].locations[0].row, 1);
  assert.equal(report.missingFields[1].locations[0].column, 2);
  const byId = Object.fromEntries(report.items.map((item) => [item.id, item]));
  assert.equal(byId.po.value, '4500012345');
  assert.equal(byId.po.missing, false);
  assert.equal(byId.phone.value, null);
  assert.equal(byId.phone.display, '{missing_phone}');
  assert.equal(byId.phone.missing, true);
  assert.deepEqual(byId.skus.displayRows, [['4500012345', '{unknown_item}', '合成供应商']]);
  assert.equal(byId.skus.rows[0][1], '{unknown_item}');
  assert.equal(byId.nullf.missing, true);
  assert.equal(byId.nullf.display, '{null_field}');
  assert.equal(byId.empty.missing, false);
  assert.equal(byId.empty.value, '');
  assert.equal(byId.empty.display, '');
  assert.equal(byId.zero.missing, false);
  assert.equal(byId.zero.value, '0');
  assert.equal(byId.zero.display, '0');
  assert.equal(byId.lit.text, '字面量 {po_number} 不替换');
  assert.equal(byId.skus.warningCodes.includes('MISSING_SAMPLE_DATA'), true);
  assert.deepEqual(byId.po.warningCodes, []);
  assert.deepEqual(byId.skus.missingFields, ['unknown_item']);

  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  const md = fs.readFileSync(path.join(dir, out.markdownPath), 'utf8');
  for (const placeholder of ['{missing_phone}', '{unknown_item}', '{null_field}']) assert.ok(html.includes(placeholder), 'HTML 应显示占位符 ' + placeholder);
  assert.ok(html.includes('{po_number}'), 'text 元素内的字面量不应被替换');
  assert.ok(html.includes('4500012345'));
  assert.ok(html.includes('合成供应商'));
  assert.ok(html.includes('data-missing="true"'));
  assert.equal((html.match(/data-missing="true"/g) || []).length, 2);
  assert.ok(html.includes('表格第 1 行第 2 列'));
  assert.ok(html.includes('MISSING_SAMPLE_DATA'));
  assert.ok(html.includes('| 字段名 | 缺失次数 | 出现位置 |') === false);
  assert.ok(html.includes('字段名'));
  assert.ok(md.includes('| missing_phone | 1 |'));
  assert.ok(md.includes('| unknown_item | 1 |'));
  assert.ok(md.includes('| null_field | 1 |'));
  assert.ok(md.includes('{missing_phone}'));
  assert.ok(md.includes('| 缺数据字段 | 3 | 共 3 处 · 3 个不同字段 |'));
  assertClean(html, 'missing html');
  assertClean(md, 'missing md');
  assert.equal(hash(sf), before, '输入快照不得被改写');
});

test('多页、横向、自动归页、空页与自定义尺寸', (t) => {
  const dir = initProject(t);

  const auto = baseSnapshot();
  auto.meta.id = 'AUTO-FLOW-01';
  auto.items = [
    { id: 'p1', kind: 'text', x: 15, y: 20, w: 100, h: 8, text: '第一页文本' },
    { id: 'p2', kind: 'field', x: 15, y: 320, w: 100, h: 8, field: 'val' },
    { id: 'p2b', kind: 'rect', x: 140, y: 250, w: 40, h: 10, page: 2 }
  ];
  auto.sampleData = { val: '第二页字段' };
  let res = run(SMART, ['--snapshot', writeJson(path.join(dir, 'inputs/auto.json'), auto)], dir);
  assert.equal(res.status, 0, res.stderr);
  let out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'green');
  assert.deepEqual(out.resultSummary.pages, { total: 2, portrait: 2, landscape: 0 });
  assert.equal(out.resultSummary.warnings.total, 0);
  let report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.pages.length, 2);
  assert.deepEqual(report.pages.map((p) => p.itemCount), [1, 2]);
  assert.deepEqual(report.pages[1].itemIds, ['p2', 'p2b']);
  const p2 = report.items.find((item) => item.id === 'p2');
  assert.equal(p2.page, 2);
  assert.equal(p2.y, 23);
  assert.equal(p2.ySource, 320);
  assert.equal(report.items.find((item) => item.id === 'p2b').y, 250);
  assert.equal(report.items.find((item) => item.id === 'p1').page, 1);
  assert.equal(report.items.find((item) => item.id === 'p1').y, 20);
  let html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  assert.equal((html.match(/<svg /g) || []).length, 2);
  assert.ok(html.includes('data-page="1"') && html.includes('data-page="2"'));
  assert.ok(html.includes('viewBox="-4 -4 218 305"'));
  assert.ok(html.includes('第 2 / 2 页 · 离线预览 · 非 SAP 真实输出'));
  assert.ok(html.includes('第二页字段'));
  assert.ok(html.includes('第一页文本'));
  assertClean(html, 'auto html');

  const mix = baseSnapshot();
  mix.meta.id = 'PAGES-MIX-01';
  mix.page = { size: 'A4', orientation: 'portrait', marginsMm: { top: 15, right: 12, bottom: 15, left: 12 } };
  mix.pages = [{}, { orientation: 'landscape' }, { size: 'A5' }, { size: 'LETTER' }];
  mix.sampleData = { val: '横向字段' };
  mix.items = [
    { id: 'p1a', kind: 'text', x: 15, y: 20, w: 100, h: 8, text: '纵向首页' },
    { id: 'p1b', kind: 'line', x: 20, y: 40, w: 50, h: 0 },
    { id: 'p2', kind: 'field', x: 20, y: 20, w: 100, h: 8, field: 'val', page: 2 },
    { id: 'p3', kind: 'rect', x: 20, y: 20, w: 30, h: 10, page: 3 },
    { id: 'p4', kind: 'text', x: 20, y: 20, w: 100, h: 8, text: 'Letter 页', page: 4 }
  ];
  res = run(SMART, ['--snapshot', writeJson(path.join(dir, 'inputs/mix.json'), mix)], dir);
  assert.equal(res.status, 0, res.stderr);
  out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'green');
  assert.deepEqual(out.resultSummary.pages, { total: 4, portrait: 3, landscape: 1 });
  report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.deepEqual(report.pages.map((p) => [p.size, p.orientation, p.widthMm, p.heightMm]), [
    ['A4', 'portrait', 210, 297], ['A4', 'landscape', 297, 210], ['A5', 'portrait', 148, 210], ['LETTER', 'portrait', 215.9, 279.4]
  ]);
  assert.equal(report.items.find((item) => item.id === 'p1b').page, 1);
  assert.equal(report.items.find((item) => item.id === 'p2').page, 2);
  html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  assert.equal((html.match(/<svg /g) || []).length, 4);
  assert.ok(html.includes('data-page-count="4"'));
  assert.ok(html.includes('viewBox="-4 -4 305 218"'));
  assert.ok(html.includes('viewBox="-4 -4 156 218"'));
  assert.ok(html.includes('viewBox="-4 -4 223.9 287.4"'));
  assert.ok(html.includes('第 4 / 4 页 · 离线预览 · 非 SAP 真实输出'));
  assert.ok(html.includes('Letter 页'));
  assertClean(html, 'mix html');

  const empty = baseSnapshot();
  empty.meta.id = 'PAGES-EMPTY-01';
  empty.pages = [{}, { orientation: 'landscape' }];
  empty.items = [{ id: 'only', kind: 'text', x: 15, y: 20, w: 100, h: 8, text: '仅第一页' }];
  res = run(SMART, ['--snapshot', writeJson(path.join(dir, 'inputs/empty-page.json'), empty)], dir);
  assert.equal(res.status, 0, res.stderr);
  out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'amber');
  assert.deepEqual(out.warnings, ['EMPTY_PAGE']);
  assert.equal(out.resultSummary.warnings.total, 1);
  assert.equal(out.resultSummary.warnings.breakdown.emptyPage, 1);
  assert.deepEqual(out.resultSummary.pages, { total: 2, portrait: 1, landscape: 1 });
  report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.pages[1].itemCount, 0);
  assert.equal(report.pages[1].orientation, 'landscape');
  assert.equal(report.warnings[0].code, 'EMPTY_PAGE');
  assert.equal(report.warnings[0].page, 2);
  assert.equal(report.warnings[0].itemId, null);
  html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  assert.equal((html.match(/<svg /g) || []).length, 2);
  assert.ok(html.includes('本页无元素'));
  assertClean(html, 'empty-page html');

  const custom = baseSnapshot();
  custom.meta.id = 'CUSTOM-SIZE-01';
  custom.page = { widthMm: 100, heightMm: 150, marginsMm: { top: 10, right: 10, bottom: 10, left: 10 }, background: '#f8fafc' };
  custom.items = [{ id: 'custom-text', kind: 'text', x: 15, y: 20, w: 70, h: 8, text: '自定义纸' }];
  res = run(SMART, ['--snapshot', writeJson(path.join(dir, 'inputs/custom.json'), custom)], dir);
  assert.equal(res.status, 0, res.stderr);
  out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'green');
  report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.pages[0].size, null);
  assert.equal(report.pages[0].orientation, 'portrait');
  assert.equal(report.pages[0].widthMm, 100);
  assert.equal(report.pages[0].heightMm, 150);
  assert.equal(report.pages[0].background, '#f8fafc');
  html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  assert.ok(html.includes('viewBox="-4 -4 108 158"'));
  assert.ok(html.includes('fill="#f8fafc" data-role="paper"'));
  assert.ok(html.includes('data-role="paper"'));
  assert.ok(html.includes('>自定义<'));
  assertClean(html, 'custom html');
});

test('警告：越界/表格溢出/空表/空页告警、可打印区域与页面边界标注', (t) => {
  const dir = initProject(t);
  const snap = baseSnapshot();
  snap.meta.id = 'WARN-DEMO-01';
  snap.pages = [{}, {}];
  snap.sampleData = { customer: '合成客户' };
  snap.items = [
    { id: 'right-over', kind: 'text', x: 200, y: 20, w: 20, h: 8, text: '出界文字' },
    { id: 'margin-only', kind: 'rect', x: 100, y: 275, w: 40, h: 15, style: { fill: '#fef3c7' } },
    { id: 'col-over', kind: 'table', x: 15, y: 60, w: 60, h: 40, columns: [{ label: 'A', widthMm: 30 }, { label: 'B', widthMm: 30 }, { label: 'C', widthMm: 20 }], rows: [[1, 2, 3]] },
    { id: 'row-over', kind: 'table', x: 110, y: 60, w: 60, h: 5, columns: [{ label: 'A' }, { label: 'B' }], rows: [[1, 2], [3, 4], [5, 6]] },
    { id: 'no-rows', kind: 'table', x: 15, y: 200, w: 60, h: 20, columns: [{ label: 'A' }, { label: 'B' }], rows: [] },
    { id: 'negative', kind: 'field', x: -5, y: 100, w: 20, h: 8, field: 'customer' },
    { id: 'ok', kind: 'text', x: 120, y: 200, w: 60, h: 8, text: '正常元素' }
  ];
  const sf = writeJson(path.join(dir, 'inputs/warnings.json'), snap);
  const before = hash(sf);
  const res = run(SMART, ['--snapshot', 'inputs/warnings.json'], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.ok, true);
  assert.equal(out.tone, 'amber');
  assert.ok(out.verdict.includes('存在 9 项布局或数据警告'));
  assert.deepEqual(out.warnings, ['ITEM_OUTSIDE_PRINTABLE_AREA', 'ITEM_OUTSIDE_PAGE', 'TABLE_COLUMN_OVERFLOW', 'TABLE_ROW_OVERFLOW', 'TABLE_NO_ROWS', 'EMPTY_PAGE']);
  assert.equal(out.resultSummary.warnings.total, 9);
  assert.deepEqual(out.resultSummary.warnings.breakdown, { outsidePage: 2, outsidePrintable: 3, tableColumnOverflow: 1, tableRowOverflow: 1, missingSampleData: 0, emptyPage: 1, tableNoRows: 1 });
  assert.deepEqual(out.resultSummary.pages, { total: 2, portrait: 2, landscape: 0 });

  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.warnings.length, 9);
  const seq = report.warnings.map((w) => [w.id, w.code, w.itemId]);
  assert.deepEqual(seq, [
    ['W-001', 'ITEM_OUTSIDE_PRINTABLE_AREA', 'right-over'],
    ['W-002', 'ITEM_OUTSIDE_PAGE', 'right-over'],
    ['W-003', 'ITEM_OUTSIDE_PRINTABLE_AREA', 'margin-only'],
    ['W-004', 'TABLE_COLUMN_OVERFLOW', 'col-over'],
    ['W-005', 'TABLE_ROW_OVERFLOW', 'row-over'],
    ['W-006', 'TABLE_NO_ROWS', 'no-rows'],
    ['W-007', 'ITEM_OUTSIDE_PRINTABLE_AREA', 'negative'],
    ['W-008', 'ITEM_OUTSIDE_PAGE', 'negative'],
    ['W-009', 'EMPTY_PAGE', null]
  ]);
  for (const w of report.warnings) assert.ok(w.message.length > 20, w.code + ' 应有说明');
  const colWarn = report.warnings.find((w) => w.code === 'TABLE_COLUMN_OVERFLOW');
  assert.equal(colWarn.declaredMm, 80);
  assert.equal(colWarn.itemWidthMm, 60);
  assert.ok(colWarn.message.includes('80'));
  assert.ok(colWarn.message.includes('60'));
  const rowWarn = report.warnings.find((w) => w.code === 'TABLE_ROW_OVERFLOW');
  assert.ok(Math.abs(rowWarn.actualHeightMm - 9 * 0.352778 * 1.9 * 4) < 0.001);
  assert.equal(rowWarn.rows, 3);
  assert.equal(rowWarn.itemHeightMm, 5);
  const printWarn = report.warnings.find((w) => w.itemId === 'margin-only');
  assert.deepEqual(printWarn.marginsMm, { top: 15, right: 12, bottom: 15, left: 12 });
  assert.equal(printWarn.pageWidthMm, 210);
  const emptyWarn = report.warnings[8];
  assert.equal(emptyWarn.page, 2);
  assert.equal(emptyWarn.itemId, null);
  const byId = Object.fromEntries(report.items.map((item) => [item.id, item]));
  assert.deepEqual(byId['right-over'].warningCodes, ['ITEM_OUTSIDE_PRINTABLE_AREA', 'ITEM_OUTSIDE_PAGE']);
  assert.deepEqual(byId['margin-only'].warningCodes, ['ITEM_OUTSIDE_PRINTABLE_AREA']);
  assert.deepEqual(byId['col-over'].warningCodes, ['TABLE_COLUMN_OVERFLOW']);
  assert.deepEqual(byId['row-over'].warningCodes, ['TABLE_ROW_OVERFLOW']);
  assert.deepEqual(byId['no-rows'].warningCodes, ['TABLE_NO_ROWS']);
  assert.deepEqual(byId.ok.warningCodes, []);
  assert.equal(byId['col-over'].tableLayout.tableWidthMm, 80);
  assert.equal(byId['row-over'].tableLayout.rowOverflow, true);
  assert.equal(byId['no-rows'].rows.length, 0);
  assert.equal(byId['margin-only'].page, 1);
  assert.equal(byId['right-over'].page, 1);

  let html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  assert.equal((html.match(/<svg /g) || []).length, 2);
  assert.ok(html.includes('viewBox="-9 -4 233 305"'));
  assert.ok(html.includes('本页无元素'));
  for (const text of ['出界文字', '正常元素', '合成客户', 'margin-only', 'col-over', 'row-over', 'no-rows']) assert.ok(html.includes(text), 'HTML 应保留 ' + text);
  const markers = html.match(/data-warning-marker="[^"]*"/g) || [];
  assert.equal(markers.length, 5);
  assert.ok(markers.includes('data-warning-marker="ITEM_OUTSIDE_PRINTABLE_AREA ITEM_OUTSIDE_PAGE"'));
  assert.ok(markers.includes('data-warning-marker="ITEM_OUTSIDE_PRINTABLE_AREA"'));
  assert.ok(markers.includes('data-warning-marker="TABLE_COLUMN_OVERFLOW"'));
  assert.ok(markers.includes('data-warning-marker="TABLE_ROW_OVERFLOW"'));
  assert.ok(html.includes('data-warning-marker="ITEM_OUTSIDE_PRINTABLE_AREA ITEM_OUTSIDE_PAGE"'));
  assert.ok(html.includes('stroke="#dc2626"'));
  assert.ok(html.includes('stroke="#d97706"'));
  assert.ok(html.includes('ITEM_OUTSIDE_PRINTABLE_AREA'));
  assert.ok(html.includes('TABLE_COLUMN_OVERFLOW'));
  assert.ok(html.includes('TABLE_ROW_OVERFLOW'));
  assert.ok(html.includes('TABLE_NO_ROWS'));
  assert.ok(html.includes('EMPTY_PAGE'));
  assertClean(html, 'warnings html');
  const md = fs.readFileSync(path.join(dir, out.markdownPath), 'utf8');
  assert.ok(md.includes('| 布局/数据警告 | 9 | 越界 5 · 表格溢出 3 · 缺数据 0 · 空页 1 |'));
  assert.ok(md.includes('| ITEM_OUTSIDE_PRINTABLE_AREA | 第 1 页 · right-over |'));
  assert.ok(md.includes('| EMPTY_PAGE | 第 2 页 |'));
  assert.ok(md.includes('- 本页警告: EMPTY_PAGE'));
  assert.ok(md.includes('| 本页警告: EMPTY_PAGE |') === false);
  assertClean(md, 'warnings md');

  const runJson = JSON.parse(fs.readFileSync(path.join(dir, '.sap-workbench/runs', out.runId, 'run.json'), 'utf8'));
  assert.deepEqual(runJson.warnings, out.warnings);
  assert.equal(runJson.summary.tone, 'amber');
  assert.equal(runJson.summary.resultSummary.warnings.total, 9);
  const ev = fs.readFileSync(path.join(dir, '.sap-workbench/runs', out.runId, 'evidence.jsonl'), 'utf8');
  assert.match(ev, /"type":"form-layout-validated"/);
  assert.ok(ev.includes('"status":"inferred"'));
  assert.equal(hash(sf), before, '输入快照不得被改写');

  const fallback = baseSnapshot();
  fallback.meta.id = 'COL-FALLBACK-01';
  fallback.items = [{ id: 'tbl', kind: 'table', x: 15, y: 20, w: 60, h: 20, columns: [{ label: 'A', widthMm: 70 }, { label: 'B' }], rows: [[1, 2]] }];
  const resF = run(SMART, ['--snapshot', writeJson(path.join(dir, 'inputs/fallback.json'), fallback)], dir);
  assert.equal(resF.status, 0, resF.stderr);
  const outF = JSON.parse(resF.stdout);
  assert.equal(outF.tone, 'amber');
  assert.deepEqual(outF.warnings, ['TABLE_COLUMN_OVERFLOW']);
  const reportF = JSON.parse(fs.readFileSync(path.join(dir, outF.jsonPath), 'utf8'));
  const tf = reportF.items[0];
  assert.equal(tf.tableLayout.columnOverflow, true);
  assert.equal(tf.tableLayout.declaredSumMm, 70);
  assert.deepEqual(tf.tableLayout.columnWidthsMm, [30, 30]);
  assert.equal(tf.tableLayout.tableWidthMm, 60);
  assert.equal(reportF.warnings[0].declaredMm, 70);
  assert.equal(reportF.warnings[0].itemWidthMm, 60);
  const htmlF = fs.readFileSync(path.join(dir, outF.htmlPath), 'utf8');
  assert.ok(htmlF.includes('data-warning-marker="TABLE_COLUMN_OVERFLOW"'));
  assertClean(htmlF, 'fallback html');
});

test('非法输入：参数/初始化/meta/form/page/items/sampleData 错误码，失败不写产物也不建 run', (t) => {
  const empty = tempDir(t);
  let res = run(SMART, ['--snapshot', 'inputs/none.json'], empty);
  assert.equal(res.status, 1);
  let err = JSON.parse(res.stderr);
  assert.equal(err.ok, false);
  assert.equal(err.error.code, 'NOT_INITIALIZED');
  assert.ok(err.error.message.length > 0);
  assert.equal(fs.existsSync(path.join(empty, 'sap-artifacts')), false);

  const dir = initProject(t);
  const baselineRuns = runDirs(dir).length;
  const formsDir = path.join(dir, 'sap-artifacts/forms');
  const validFile = writeJson(path.join(dir, 'inputs/valid.json'), baseSnapshot());
  const base = baseSnapshot();
  base.meta.id = 'BAD-BASE-01';
  const writeBad = (name, snapshot) => writeJson(path.join(dir, 'inputs/bad-' + name + '.json'), snapshot);

  function expectCliFail(args, expected, label) {
    const r = run(SMART, args, dir);
    assert.equal(r.status, 1, label + ': ' + r.stdout + r.stderr);
    const e = JSON.parse(r.stderr);
    assert.equal(e.ok, false, label);
    assert.equal(e.error.code, expected, label + ': ' + r.stderr);
    assert.ok(e.error.message.length > 0, label);
    assert.equal(fs.existsSync(formsDir), false, label + ': 失败不应写产物');
    assert.equal(runDirs(dir).length, baselineRuns, label + ': 失败不应创建 run');
  }
  const argCases = [
    [[], 'SNAPSHOT_REQUIRED'],
    [['--snapshot'], 'INVALID_ARGUMENTS'],
    [['--snapshot', 'inputs/nope.json'], 'SNAPSHOT_NOT_FOUND'],
    [['--snapshot', validFile, '--unknown', 'x'], 'INVALID_ARGUMENTS'],
    [['--snapshot', validFile, 'extra'], 'INVALID_ARGUMENTS'],
    [['--snapshot', validFile, '--id', '../escape'], 'INVALID_ID'],
    [['--snapshot', validFile, '--id', 'a/b'], 'INVALID_ID'],
    [['--snapshot', validFile, '--id', ''], 'INVALID_ID'],
    [['--snapshot', validFile, '--id', 'a'], 'INVALID_ID']
  ];
  for (const [args, expected] of argCases) expectCliFail(args, expected, 'args ' + JSON.stringify(args));

  const badJson = path.join(dir, 'inputs/bad-json.json');
  fs.writeFileSync(badJson, '{ bad');
  expectCliFail(['--snapshot', badJson], 'INVALID_SNAPSHOT_JSON', 'bad-json');

  res = run(SMART, ['--snapshot', writeJson(path.join(dir, 'inputs/bad-top-array.json'), [])], dir);
  assert.equal(res.status, 1);
  err = JSON.parse(res.stderr);
  assert.equal(err.error.code, 'INVALID_SNAPSHOT');
  assert.equal(fs.existsSync(formsDir), false);
  assert.equal(runDirs(dir).length, baselineRuns);

  function expectSnapFail(name, expected, mutate) {
    const snap = structuredClone(base);
    mutate(snap);
    const r = run(SMART, ['--snapshot', writeBad(name, snap)], dir);
    assert.equal(r.status, 1, name + ': ' + r.stdout + r.stderr);
    const e = JSON.parse(r.stderr);
    assert.equal(e.ok, false, name);
    assert.equal(e.error.code, expected, name + ': ' + r.stderr);
    assert.ok(e.error.message.length > 0, name);
    assert.equal(fs.existsSync(formsDir), false, name + ': 失败不应写产物');
    assert.equal(runDirs(dir).length, baselineRuns, name + ': 失败不应创建 run');
  }
  const cases = [
    ['schema-v2', 'UNSUPPORTED_SNAPSHOT_VERSION', (s) => { s.schemaVersion = 2; }],
    ['schema-string', 'UNSUPPORTED_SNAPSHOT_VERSION', (s) => { s.schemaVersion = '1'; }],
    ['no-meta', 'INVALID_SNAPSHOT_META', (s) => { delete s.meta; }],
    ['synthetic-string', 'INVALID_SNAPSHOT_META', (s) => { s.meta.synthetic = 'true'; }],
    ['synthetic-missing', 'INVALID_SNAPSHOT_META', (s) => { delete s.meta.synthetic; }],
    ['id-traversal', 'INVALID_SNAPSHOT_META', (s) => { s.meta.id = '../escape'; }],
    ['id-short', 'INVALID_SNAPSHOT_META', (s) => { s.meta.id = 'a'; }],
    ['id-number', 'INVALID_SNAPSHOT_META', (s) => { s.meta.id = 12345; }],
    ['captured-missing', 'INVALID_SNAPSHOT_META', (s) => { delete s.meta.capturedAt; }],
    ['source-blank', 'INVALID_SNAPSHOT_META', (s) => { s.meta.source = '   '; }],
    ['system-array', 'INVALID_SNAPSHOT_META', (s) => { s.meta.system = ['QAS']; }],
    ['no-form', 'INVALID_FORM', (s) => { delete s.form; }],
    ['form-name-missing', 'INVALID_FORM', (s) => { delete s.form.name; }],
    ['form-title-blank', 'INVALID_FORM', (s) => { s.form.title = '  '; }],
    ['form-desc-number', 'INVALID_FORM', (s) => { s.form.description = 123; }],
    ['items-missing', 'NO_ITEMS', (s) => { delete s.items; }],
    ['items-object', 'NO_ITEMS', (s) => { s.items = {}; }],
    ['items-empty', 'NO_ITEMS', (s) => { s.items = []; }],
    ['pages-empty', 'EMPTY_PAGES', (s) => { s.pages = []; }],
    ['pages-object', 'INVALID_PAGE', (s) => { s.pages = {}; }],
    ['page-width-only', 'INVALID_PAGE', (s) => { s.page = { widthMm: 210 }; }],
    ['page-size-unknown', 'INVALID_PAGE', (s) => { s.page = { size: 'A3' }; }],
    ['page-orientation-unknown', 'INVALID_PAGE', (s) => { s.page = { size: 'A4', orientation: 'sideways' }; }],
    ['page-margin-too-large', 'INVALID_PAGE', (s) => { s.page = { size: 'A4', marginsMm: { left: 200, right: 20 } }; }],
    ['page-background-invalid', 'INVALID_PAGE', (s) => { s.page = { size: 'A4', background: 'red' }; }],
    ['page-unknown-key', 'INVALID_PAGE', (s) => { s.page = { size: 'A4', unknown: 1 }; }],
    ['page-width-too-small', 'INVALID_PAGE', (s) => { s.page = { widthMm: 10, heightMm: 100 }; }],
    ['page-orientation-mismatch', 'INVALID_PAGE', (s) => { s.pages = [{ widthMm: 210, heightMm: 297, orientation: 'landscape' }]; }],
    ['pages-entry-unknown', 'INVALID_PAGE', (s) => { s.pages = [{ size: 'A4', foo: 1 }]; }],
    ['pages-entry-width-only', 'INVALID_PAGE', (s) => { s.pages = [{ widthMm: 100 }]; }],
    ['item-kind-image', 'INVALID_ITEM_KIND', (s) => { s.items[0].kind = 'image'; }],
    ['item-kind-missing', 'INVALID_ITEM_KIND', (s) => { delete s.items[0].kind; }],
    ['item-x-string', 'INVALID_ITEM', (s) => { s.items[0].x = '15'; }],
    ['item-x-null', 'INVALID_ITEM', (s) => { s.items[0].x = null; }],
    ['item-w-negative', 'INVALID_ITEM', (s) => { s.items[0].w = -5; }],
    ['item-text-w-zero', 'INVALID_ITEM', (s) => { s.items[0].w = 0; }],
    ['item-line-zero', 'INVALID_ITEM', (s) => { s.items[4] = { id: 'zero-line', kind: 'line', x: 15, y: 100, w: 0, h: 0 }; }],
    ['item-x-range', 'INVALID_ITEM', (s) => { s.items[0].x = 20000; }],
    ['item-w-range', 'INVALID_ITEM', (s) => { s.items[0].w = 6000; }],
    ['item-text-missing', 'INVALID_ITEM', (s) => { delete s.items[0].text; }],
    ['item-text-blank', 'INVALID_ITEM', (s) => { s.items[0].text = '   '; }],
    ['item-field-invalid', 'INVALID_ITEM', (s) => { s.items[1].field = 'bad field'; }],
    ['item-id-traversal', 'INVALID_ITEM', (s) => { s.items[0].id = '../x'; }],
    ['item-id-short', 'INVALID_ITEM', (s) => { s.items[0].id = 'a'; }],
    ['item-id-duplicate', 'DUPLICATE_ITEM_ID', (s) => { s.items[1].id = 'title'; }],
    ['item-page-zero', 'INVALID_ITEM_PAGE', (s) => { s.items[0].page = 0; }],
    ['item-page-float', 'INVALID_ITEM_PAGE', (s) => { s.items[0].page = 1.5; }],
    ['item-page-string', 'INVALID_ITEM_PAGE', (s) => { s.items[0].page = '2'; }],
    ['item-page-too-many', 'INVALID_ITEM_PAGE', (s) => { s.items[0].page = 51; }],
    ['item-page-over-pages', 'INVALID_ITEM_PAGE', (s) => { s.pages = [{}, {}]; s.items[0].page = 3; }],
    ['table-columns-empty', 'INVALID_ITEM', (s) => { s.items[3].columns = []; }],
    ['table-column-unknown', 'INVALID_ITEM', (s) => { s.items[3].columns[0].foo = 1; }],
    ['table-row-length', 'INVALID_ITEM', (s) => { s.items[3].rows[0] = [1, 2]; }],
    ['table-cell-object', 'INVALID_ITEM', (s) => { s.items[3].rows[0][0] = { a: 1 }; }],
    ['style-unknown', 'INVALID_ITEM', (s) => { s.items[0].style.foo = 1; }],
    ['style-font-too-large', 'INVALID_ITEM', (s) => { s.items[0].style.fontSizePt = 100; }],
    ['style-color-name', 'INVALID_ITEM', (s) => { s.items[0].style.color = 'red'; }],
    ['style-align-invalid', 'INVALID_ITEM', (s) => { s.items[0].style.align = 'justify'; }],
    ['style-fill-url', 'INVALID_ITEM', (s) => { s.items[5].style.fill = 'url(#x)'; }],
    ['style-bold-string', 'INVALID_ITEM', (s) => { s.items[0].style.bold = 'yes'; }],
    ['style-stroke-negative', 'INVALID_ITEM', (s) => { s.items[4].style.strokeWidthMm = -1; }],
    ['style-dash-invalid', 'INVALID_ITEM', (s) => { s.items[4].style.dash = 'wavy'; }],
    ['sample-array', 'INVALID_SAMPLE_DATA', (s) => { s.sampleData = []; }],
    ['sample-bad-key', 'INVALID_SAMPLE_DATA', (s) => { s.sampleData = { 'bad key': 1 }; }],
    ['sample-object-value', 'INVALID_SAMPLE_DATA', (s) => { s.sampleData = { ok: { x: 1 } }; }]
  ];
  for (const [name, expected, mutate] of cases) expectSnapFail(name, expected, mutate);
  assert.equal(fs.existsSync(formsDir), false, '所有非法输入均不应创建产物目录');
  assert.equal(runDirs(dir).length, baselineRuns, '所有非法输入均不应创建 run');
  assert.equal(hash(validFile), hash(validFile));
});

test('XSS：text/field/sampleData/表格单元格/属性转义，JSON 保留原始数据，Markdown 无原始标签', (t) => {
  const dir = initProject(t);
  const snap = baseSnapshot();
  snap.meta.id = 'XSS-DEMO-01';
  snap.meta.synthetic = false;
  snap.meta.capturedAt = '2027-01-22T08:00:00+08:00';
  snap.meta.source = '人工快照 <script>alert("src")</script>';
  snap.meta.system = { sid: 'QAS', client: '<b>100</b>' };
  snap.form.name = '表单 <img src=x onerror=alert("name")>';
  snap.form.title = '标题 <script>alert("title")</script>';
  snap.sampleData.payload_field = '<svg onload=alert(2)> & "quoted"';
  snap.items[0].text = '<script>alert("x")</script><img src=x onerror=alert(1)>';
  snap.items[1].field = 'payload_field';
  snap.items[2] = { id: 'payload', kind: 'field', x: 15, y: 34, w: 100, h: 8, field: 'payload_field' };
  snap.items[3].columns[1].label = '列 <b>名</b> "q"';
  snap.items[3].rows[0][1] = '<img src=x onerror=alert(3)> & "cell"';
  snap.items[3].rows[1][1] = '<script>alert("cell")</script>';
  snap.items[6].text = '换行 <script>alert("note")</script> & 第二行';
  const sf = writeJson(path.join(dir, 'inputs/xss.json'), snap);
  const before = hash(sf);
  const res = run(SMART, ['--snapshot', 'inputs/xss.json'], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'green');
  assert.equal(out.snapshotSynthetic, false);
  assert.equal(out.warnings.length, 0);
  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  const md = fs.readFileSync(path.join(dir, out.markdownPath), 'utf8');
  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  const payloads = ['<script>alert("x")</script>', '<img src=x onerror=alert(1)>', '<svg onload=alert(2)>', '<script>alert("src")</script>', '<script>alert("title")</script>', '<b>100</b>', '<img src=x onerror=alert("name")>', '<b>名</b>', '<img src=x onerror=alert(3)>', '<script>alert("cell")</script>', '<script>alert("note")</script>'];
  for (const raw of payloads) assert.ok(!html.includes(raw), 'HTML 不应含未转义片段: ' + raw);
  assert.doesNotMatch(html, /<script/i);
  assert.doesNotMatch(html, /<img/i);
  assert.doesNotMatch(html, /<iframe/i);
  assert.equal((html.match(/<svg /g) || []).length, 1);
  assert.ok(html.includes('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(html.includes('&lt;svg onload=alert(2)&gt; &amp; &quot;quoted&quot;'));
  assert.ok(html.includes('&lt;b&gt;100&lt;/b&gt;'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(&quot;name&quot;)&gt;'));
  assert.ok(html.includes('列 &lt;b&gt;名&lt;/b&gt; &quot;q&quot;'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(3)&gt; &amp; &quot;cell&quot;'));
  assert.ok(html.includes('标题 &lt;script&gt;alert(&quot;title&quot;)&lt;/script&gt;'));
  assert.ok(html.includes('data-item-id="payload"'));
  assert.ok(!html.includes('合成样例数据，仅用于离线预览功能验证'));
  assertClean(html, 'xss html');
  assert.doesNotMatch(md, /<script/i);
  assert.doesNotMatch(md, /<img/i);
  assert.ok(md.includes('&lt;script&gt;alert("x")&lt;/script&gt;'));
  assert.ok(!md.includes('合成样例数据，仅用于离线预览功能验证'));
  assertClean(md, 'xss md');
  assert.equal(report.form.title, '标题 <script>alert("title")</script>');
  assert.equal(report.form.name, '表单 <img src=x onerror=alert("name")>');
  assert.equal(report.snapshot.source, '人工快照 <script>alert("src")</script>');
  assert.deepEqual(report.snapshot.system, { sid: 'QAS', client: '<b>100</b>' });
  assert.equal(report.items.find((item) => item.id === 'title').text, '<script>alert("x")</script><img src=x onerror=alert(1)>');
  assert.equal(report.items.find((item) => item.id === 'payload').value, '<svg onload=alert(2)> & "quoted"');
  assert.equal(report.items.find((item) => item.id === 'table').displayRows[0][1], '<img src=x onerror=alert(3)> & "cell"');
  assert.equal(hash(sf), before, '输入快照不得被改写');
});

test('渲染细节：对齐/粗斜体/虚线/填充、默认 ID 避让与混合列宽', (t) => {
  const dir = initProject(t);
  const snap = baseSnapshot();
  snap.meta.id = 'RENDER-DETAILS-01';
  snap.page = { size: 'A5', orientation: 'portrait', marginsMm: { top: 10, right: 10, bottom: 10, left: 10 }, background: '#fffdf5' };
  snap.sampleData = { who: 'SAP 顾问' };
  snap.items = [
    { kind: 'text', x: 20, y: 20, w: 60, h: 10, text: '居中粗斜体', style: { align: 'center', bold: true, italic: true, fontSizePt: 12 } },
    { id: 'item-1', kind: 'field', x: 20, y: 34, w: 60, h: 8, field: 'who', style: { align: 'right' } },
    { id: 'dash-line', kind: 'line', x: 20, y: 50, w: 60, h: 10, style: { dash: 'dashed', stroke: '#155eef', strokeWidthMm: 0.8 } },
    { id: 'filled-rect', kind: 'rect', x: 20, y: 70, w: 40, h: 15, style: { fill: '#e8f0fe', stroke: '#155eef' } },
    { id: 'mixed-table', kind: 'table', x: 20, y: 95, w: 80, h: 30, columns: [{ label: '名', widthMm: 30 }, { label: '值', align: 'right' }], rows: [['甲', 1], ['乙', 2]] }
  ];
  const sf = writeJson(path.join(dir, 'inputs/details.json'), snap);
  const before = hash(sf);
  const res = run(ADOBE, ['--snapshot', 'inputs/details.json'], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.skill, 'adobe-preview');
  assert.equal(out.tone, 'green');
  assert.equal(out.resultSummary.warnings.total, 0);
  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.items[0].id, 'item-1-1');
  assert.equal(report.items[1].id, 'item-1');
  assert.equal(report.items[2].id, 'dash-line');
  assert.equal(report.items[4].id, 'mixed-table');
  assert.deepEqual(report.items[4].tableLayout.columnWidthsMm, [30, 50]);
  assert.equal(report.items[4].tableLayout.columnOverflow, false);
  assert.equal(report.items[0].style.bold, true);
  assert.equal(report.items[0].style.italic, true);
  assert.equal(report.items[0].style.align, 'center');
  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  assert.ok(html.includes('viewBox="-4 -4 156 218"'));
  assert.ok(html.includes('data-role="paper"'));
  assert.ok(html.includes('fill="#fffdf5"'));
  const centerGroup = /<g data-item-id="item-1-1" data-kind="text">([\s\S]*?)<\/g>/.exec(html);
  assert.ok(centerGroup);
  assert.ok(centerGroup[1].includes('text-anchor="middle"'));
  assert.ok(centerGroup[1].includes('font-weight="700"'));
  assert.ok(centerGroup[1].includes('font-style="italic"'));
  assert.ok(centerGroup[1].includes('font-size="4.23"'));
  assert.ok(centerGroup[1].includes('居中粗斜体'));
  const fieldGroup = /<g data-item-id="item-1" data-kind="field"[^>]*>([\s\S]*?)<\/g>/.exec(html);
  assert.ok(fieldGroup);
  assert.ok(fieldGroup[1].includes('text-anchor="end"'));
  assert.ok(fieldGroup[1].includes('SAP 顾问'));
  assert.ok(html.includes('stroke-dasharray="1.5 1"'));
  assert.ok(html.includes('stroke="#155eef"'));
  assert.ok(html.includes('fill="#e8f0fe"'));
  const tableGroup = /<g data-item-id="mixed-table" data-kind="table">([\s\S]*?)<\/g>/.exec(html);
  assert.ok(tableGroup);
  assert.ok(tableGroup[1].includes('>名<'));
  assert.ok(tableGroup[1].includes('>值<'));
  assert.ok(tableGroup[1].includes('>甲<'));
  assert.ok(tableGroup[1].includes('>乙<'));
  assert.ok(tableGroup[1].includes('text-anchor="end"'));
  assertClean(html, 'details html');
  const md = fs.readFileSync(path.join(dir, out.markdownPath), 'utf8');
  assert.ok(md.includes('| item-1-1 | 1 | 文字 | 20, 20 | 60 × 10 | 文字：居中粗斜体 | 12pt · 粗体 · 斜体 · 居中对齐 | — |'));
  assert.ok(md.includes('| mixed-table | 1 | 表格 | 20, 95 | 80 × 30 | 表格：2 列 × 2 行 | 9pt · 描边 #94a3b8 · 线宽 0.3 mm | — |'));
  assertClean(md, 'details md');
  assert.equal(hash(sf), before, '输入快照不得被改写');
});

test('语言包与技能契约：formPreview 顶层键、文案键完整、manifest 0.6.0 与 SKILL frontmatter', () => {
  const t = createTranslator('zh-CN');
  const lang = JSON.parse(fs.readFileSync(LANG_FILE, 'utf8'));
  assert.deepEqual(Object.keys(lang), ['formPreview']);
  const leaves = [];
  const walk = (node, prefix) => {
    for (const [key, value] of Object.entries(node)) {
      const full = prefix + '.' + key;
      if (typeof value === 'string') { assert.ok(value.trim().length > 0, '空文案: ' + full); leaves.push(full); }
      else if (value && typeof value === 'object') walk(value, full);
    }
  };
  walk(lang.formPreview, 'formPreview');
  assert.ok(leaves.length > 140, '语言键数量应足够: ' + leaves.length);
  for (const key of leaves) assert.equal(t.has(key), true, '语言键未加载: ' + key);
  assert.equal(t.raw('formPreview.skills.smartform-preview.reportTitle'), 'SmartForm 离线打印布局预览');
  assert.equal(t.raw('formPreview.skills.adobe-preview.reportTitle'), 'Adobe 表单离线打印布局预览');
  assert.equal(t.raw('formPreview.sections.pages.title'), '逐页离线预览');
  assert.equal(t.raw('formPreview.noticesTitle'), '范围与声明');
  for (const kind of ITEM_KINDS) { assert.equal(t.has(KIND_KEYS[kind]), true, kind); assert.equal(t.has('formPreview.kinds.' + kind), true, kind); }
  for (const orientation of ORIENTATIONS) assert.equal(t.has(ORIENTATION_KEYS[orientation]), true, orientation);
  for (const align of ['left', 'center', 'right']) assert.equal(t.has(ALIGN_KEYS[align]), true, align);
  for (const code of WARNING_CODES) {
    assert.equal(t.has('formPreview.warnings.' + code), true, code);
    assert.equal(t.has('formPreview.warningLabels.' + code), true, code);
    assert.equal(t.has(WARNING_KEYS[code]), true, code);
  }
  for (const skill of SKILLS) {
    for (const key of Object.values(SKILL_KEYS[skill])) assert.equal(t.has(key), true, skill + ' ' + key);
    for (const key of ['reportTitle', 'eyebrow', 'label', 'subtitle', 'boundary', 'limitations']) assert.equal(t.has('formPreview.skills.' + skill + '.' + key), true, 'formPreview.skills.' + skill + '.' + key);
  }
  for (const key of ['pages', 'items', 'missingFields', 'warnings', 'tables']) for (const leaf of ['label', 'note']) assert.equal(t.has('formPreview.kpis.' + key + '.' + leaf), true, 'kpi ' + key + '.' + leaf);
  for (const section of ['overview', 'pages', 'items', 'warnings', 'missingFields']) for (const leaf of ['title', 'description', 'empty']) assert.equal(t.has('formPreview.sections.' + section + '.' + leaf), true, section + '.' + leaf);
  for (const col of ['pageNo', 'paper', 'orientation', 'pageSizeMm', 'margins', 'background', 'itemCount', 'itemId', 'page', 'kind', 'position', 'size', 'content', 'style', 'warnings', 'warningCode', 'warningLocation', 'warningMessage', 'missingField', 'missingCount', 'missingLocations']) assert.equal(t.has('formPreview.columns.' + col), true, col);
  for (const leaf of ['readOnly', 'synthetic', 'scope', 'noRealOutput', 'coordinates', 'notImplemented']) assert.equal(t.has('formPreview.notices.' + leaf), true, leaf);
  for (const leaf of ['fieldItem', 'tableCell', 'page', 'pageItem']) assert.equal(t.has('formPreview.location.' + leaf), true, leaf);

  for (const file of ['form-preview.mjs', 'form-preview-cli.mjs', 'form-preview-render.mjs']) {
    const src = fs.readFileSync(path.join(LIB, file), 'utf8');
    const literalKeys = [...src.matchAll(/\bt\('([^']+)'/g)].map((m) => m[1]);
    if (file !== 'form-preview-cli.mjs') assert.ok(literalKeys.length > 5, file + ' 应有 t() 文案引用');
    for (const key of literalKeys) assert.equal(t.has(key), true, file + ' 缺少语言键: ' + key);
    assert.doesNotMatch(src, /\bt\('[^']*'\s*\+/, file + ' 不应动态拼接 t() 键');
    for (const m of src.matchAll(/from\s+'([^']+)'/g)) assert.ok(m[1].startsWith('./') || m[1].startsWith('node:'), file + ' 不应引入外部依赖: ' + m[1]);
    for (const m of src.matchAll(/import\s*\(\s*'([^']+)'/g)) assert.ok(m[1].startsWith('./') || m[1].startsWith('node:'), file + ' 不应动态引入外部依赖: ' + m[1]);
  }
  for (const name of SKILLS) {
    const skillDir = path.join(ROOT, '.agents/skills', name);
    const yaml = parseYaml(fs.readFileSync(path.join(skillDir, 'skill.yaml'), 'utf8'));
    assert.equal(yaml.name, name);
    assert.equal(yaml.version, '0.6.0');
    assert.equal(yaml.stage, 'realize');
    assert.ok(yaml.summary.length > 10 && yaml.description.length > 10);
    assert.deepEqual(yaml.capabilities, { required: [], optional: [] });
    assert.deepEqual(yaml.dependsOn, ['sap-setup']);
    assert.deepEqual(yaml.hostRequirements, ['file-read', 'file-write', 'terminal']);
    for (const field of ['name', 'version', 'stage', 'summary', 'description', 'capabilities', 'hostRequirements', 'dependsOn', 'snapshotSchema', 'produces', 'artifacts', 'commands', 'notIncluded', 'references']) assert.ok(field in yaml, name + ' skill.yaml 缺少字段: ' + field);
    assert.deepEqual(yaml.produces, [name + '-report-html', name + '-report-json', name + '-report-markdown']);
    assert.ok(yaml.artifacts[0].includes('sap-artifacts/forms/preview/<id>/<id>-' + name + '-zh-CN.html'));
    assert.ok(yaml.artifacts.some((a) => a.endsWith('.md')) && yaml.artifacts.some((a) => a.endsWith('.json')));
    assert.ok(yaml.commands[0].includes('.agents/skills/' + name + '/scripts/' + name + '.mjs --snapshot'));
    assert.ok(yaml.notIncluded.length >= 3);
    assert.ok(yaml.references.includes('../../sap/agent/AGENT.md') && yaml.references.includes('../../sap/protocol/routing.md'));
    assert.doesNotMatch(JSON.stringify(yaml), /sc4sap|superclaude|CLAUDE_PLUGIN_ROOT/i);

    const skillText = fs.readFileSync(path.join(skillDir, 'SKILL.md'), 'utf8');
    const m = /^---\n([\s\S]*?)\n---\n/.exec(skillText);
    assert.ok(m, name + ' SKILL.md 缺少 frontmatter');
    const fm = parseYaml(m[1]);
    assert.deepEqual(Object.keys(fm).sort(), ['description', 'name']);
    assert.equal(fm.name, name);
    assert.ok(fm.description.length >= 50 && fm.description.length <= 1000, name + ' description 长度: ' + fm.description.length);
    assert.ok(fm.description.includes('离线'));
    assert.ok(skillText.split('\n').length <= 500, name + ' SKILL.md 行数: ' + skillText.split('\n').length);
    assert.match(skillText, /AGENT\.md/);
    assert.match(skillText, /routing\.md/);
    assert.match(skillText, /schemaVersion/);
    assert.match(skillText, /--snapshot/);
    assert.match(skillText, /--id/);
    assert.match(skillText, /--root/);
    for (const code of WARNING_CODES) assert.ok(skillText.includes(code), name + ' SKILL.md 应记录警告码 ' + code);
    for (const code of ['INVALID_SNAPSHOT_META', 'INVALID_FORM', 'INVALID_PAGE', 'EMPTY_PAGES', 'NO_ITEMS', 'INVALID_ITEM', 'INVALID_ITEM_KIND', 'INVALID_ITEM_PAGE', 'DUPLICATE_ITEM_ID', 'INVALID_SAMPLE_DATA', 'SNAPSHOT_REQUIRED', 'NOT_INITIALIZED']) assert.ok(skillText.includes(code), name + ' SKILL.md 应记录错误码 ' + code);
    assert.ok(skillText.includes('sap-artifacts/forms/preview/<id>/<id>-' + name + '-zh-CN.html'));
    assert.ok(skillText.includes('不连接 SAP'));
    assert.ok(skillText.includes('不产出 PDF'));
    assert.ok(skillText.includes('未实现'));
    assert.doesNotMatch(skillText, /mcp__[a-z]/i);
    assert.doesNotMatch(skillText, /sc4sap|superclaude|CLAUDE_PLUGIN_ROOT/i);
    assert.ok(fs.existsSync(path.join(skillDir, 'scripts', name + '.mjs')));
    if (name === 'smartform-preview') { assert.ok(skillText.includes('SmartForm')); assert.ok(skillText.includes('Smart Forms')); }
    else { assert.ok(skillText.includes('Adobe 表单')); assert.ok(skillText.includes('XDP/XML')); assert.ok(skillText.includes('Adobe Document Services')); }
  }
});

