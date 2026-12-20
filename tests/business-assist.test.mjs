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
  ACTION_DOC_SCOPES, BUSINESS_ASSIST_VERSION, DELIVERY_STATUSES, FINDING_CATEGORIES, FINDING_CODES, GOODS_ISSUE_STATUSES, INTENTS,
  INVOICE_KINDS, INVOICE_STATUSES, NEXT_STEP_CODES, OPEN_ITEM_KINDS, ORDER_ITEM_STATUSES, PURCHASE_ITEM_STATUSES, REQUESTED_ACTIONS, SEVERITIES,
} from '../.agents/sap/toolkit/lib/business-assist.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SETUP = path.join(ROOT, '.agents/skills/sap-setup/scripts/sap-setup.mjs');
const CLI = path.join(ROOT, '.agents/skills/business-assist/scripts/business-assist.mjs');
const LIB = path.join(ROOT, '.agents/sap/toolkit/lib');
const LANG = path.join(ROOT, '.agents/sap/authoring/lang/zh-CN/businessAssist.json');

function tempDir(t) { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sap-agent-pack-business-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); return dir; }
function writeJson(file, value) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(value, null, 2)); return file; }
function run(script, args, cwd) { return spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' }); }
function hash(file) { return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'); }
function assertClean(text, label = '') {
  assert.doesNotMatch(text, /MISSING_I18N/, label + ' 不应包含 MISSING_I18N');
  assert.ok(!text.includes('undefined'), label + ' 不应包含 undefined');
  assert.doesNotMatch(text, /\{[a-zA-Z][A-Za-z0-9_]*\}/, label + ' 不应残留未替换占位符');
}
function initProject(t) {
  const dir = tempDir(t);
  const answers = writeJson(path.join(dir, 'inputs/setup.json'), { projectCode: 'BA-TEST', projectName: '业务单据只读预检项目（示例）', language: 'zh-CN', modules: ['SD', 'MM', 'FI'], businessCountries: ['CN'] });
  const res = run(SETUP, ['init', '--answers', answers], dir);
  assert.equal(res.status, 0, res.stderr);
  return dir;
}
function readRun(dir, out) {
  const runDir = path.join(dir, '.sap-workbench/runs', out.runId);
  const runJson = JSON.parse(fs.readFileSync(path.join(runDir, 'run.json'), 'utf8'));
  const events = fs.readFileSync(path.join(runDir, 'evidence.jsonl'), 'utf8').trim().split('\n').map((line) => JSON.parse(line));
  return { runJson, events };
}
function eventByType(events, type) { const found = events.filter((e) => e.type === type); assert.ok(found.length >= 1, '缺少证据事件 ' + type); return found[found.length - 1]; }
function runDirNames(dir) { const base = path.join(dir, '.sap-workbench/runs'); return fs.existsSync(base) ? fs.readdirSync(base).sort() : []; }

function baseOrderSnapshot() {
  return {
    schemaVersion: 1,
    meta: { id: 'BA-OD-01', synthetic: true, capturedAt: '2027-01-20T09:00:00+08:00', source: '合成样例：销售订单交付预检工作底稿', system: { sid: 'QAS', client: '100' }, asOf: '2027-01-20' },
    stocks: [
      { material: 'M-100', plant: '1000', unrestricted: 10, qualityInspection: 0, blocked: 0, reserved: 2, unit: 'PC' },
      { material: 'M-100', plant: '1000', unrestricted: 2, qualityInspection: 0, blocked: 0, reserved: 1, unit: 'PC' },
      { material: 'M-200', plant: '1000', unrestricted: 10, qualityInspection: 5, blocked: 2, reserved: 8, unit: 'PC' },
    ],
    salesOrders: [{
      id: 'SO-1000', customer: 'C-100', status: 'open', currency: 'CNY', creditBlocked: false, deliveryBlock: false,
      note: '合成样例订单',
      items: [
        { item: '10', material: 'M-100', plant: '1000', orderQty: 10, unit: 'PC', deliveredQty: 4, invoicedQty: 4, note: '合成样例行：部分已交' },
        { item: '20', material: 'M-200', plant: '1000', orderQty: 20, unit: 'PC', deliveredQty: 15, invoicedQty: 15 },
        { item: '30', material: 'M-300', plant: '1000', orderQty: 4, unit: 'PC' },
        { item: '40', material: 'M-100', plant: '1000', orderQty: 2, unit: 'PC', deliveredQty: 2 },
      ],
    }],
    deliveries: [
      { id: 'D-1', orderId: 'SO-1000', status: 'inTransit', items: [{ item: '10', material: 'M-100', qty: 6 }] },
      { id: 'D-2', orderId: 'SO-1000', status: 'goodsIssued', items: [{ item: '20', material: 'M-200', qty: 15 }] },
    ],
    invoices: [
      { id: 'INV-S1', kind: 'sales', orderId: 'SO-1000', status: 'posted', amount: 1200, currency: 'CNY', items: [{ material: 'M-100', qty: 4, amount: 1200 }] },
    ],
  };
}

test('business-assist：order-delivery 交付预检（聚合库存、部分可用、缺数据不当 0、待过账发货、产物/证据/合成）', (t) => {
  const dir = initProject(t);
  const snapshotFile = writeJson(path.join(dir, 'inputs/business.json'), baseOrderSnapshot());
  const before = hash(snapshotFile);
  const configFile = path.join(dir, '.sap-workbench/project.yaml');
  const beforeConfig = hash(configFile);
  const res = run(CLI, ['--snapshot', 'inputs/business.json', '--intent', 'order-delivery', '--doc', 'SO-1000'], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.ok, true);
  assert.equal(out.skill, 'business-assist');
  assert.equal(out.reportId, 'BA-OD-01');
  assert.equal(out.snapshotId, 'BA-OD-01');
  assert.equal(out.intent, 'order-delivery');
  assert.equal(out.intentLabel, '销售订单交付预检');
  assert.equal(out.docId, 'SO-1000');
  assert.equal(out.subjectType, 'salesOrder');
  assert.equal(out.tone, 'red');
  assert.equal(out.snapshotSynthetic, true);
  assert.equal(out.snapshotSha256, before);
  assert.equal(out.htmlPath, 'sap-artifacts/business/BA-OD-01/BA-OD-01-business-assist-zh-CN.html');
  assert.equal(out.markdownPath, 'sap-artifacts/business/BA-OD-01/BA-OD-01-business-assist-zh-CN.md');
  assert.equal(out.jsonPath, 'sap-artifacts/business/BA-OD-01/BA-OD-01-business-assist-zh-CN.json');
  assert.deepEqual(out.actionPlan, { status: 'preview-only', executed: false, approvalRequired: true, total: 0 });

  const rs = out.resultSummary;
  assert.equal(rs.intent, 'order-delivery');
  assert.equal(rs.docId, 'SO-1000');
  assert.equal(rs.subjectType, 'salesOrder');
  assert.equal(rs.subjectLabel, 'SO-1000');
  assert.equal(rs.documentCount, 4);
  assert.deepEqual(rs.documentTypes, { salesOrders: 1, purchaseOrders: 0, deliveries: 2, invoices: 1 });
  assert.equal(rs.openItemCount, 4);
  assert.equal(rs.findingCount, 5);
  assert.deepEqual(rs.findings, { risk: 2, gap: 2, info: 1, high: 1, medium: 1, low: 0 });
  assert.equal(rs.riskCount, 2); assert.equal(rs.gapCount, 2); assert.equal(rs.infoCount, 1); assert.equal(rs.highRiskCount, 1);
  assert.deepEqual(rs.actions, { total: 0, notExecuted: 0, approvalRequired: 0 });
  assert.deepEqual(rs.lines, { total: 4, fulfilled: 1, available: 1, partial: 1, insufficient: 0, unknown: 1 });
  assert.deepEqual(rs.reasonCodes, ['DELIVERY_NOT_ISSUED', 'STOCK_INSUFFICIENT', 'OPEN_QTY_NOT_PROVIDED', 'STOCK_NOT_PROVIDED']);
  assert.deepEqual(out.findingCodes, ['DELIVERY_NOT_ISSUED', 'QUALITY_OR_BLOCKED_STOCK', 'STOCK_INSUFFICIENT', 'OPEN_QTY_NOT_PROVIDED', 'STOCK_NOT_PROVIDED']);
  assert.deepEqual(out.nextSteps.map((s) => s.code), out.findingCodes);
  assert.match(out.verdict, /发现 1 项高关注风险线索/);
  assert.match(out.verdict, /风险共 2 项、数据缺口 2 项/);
  assert.doesNotMatch(out.verdict, /\{/);
  for (const ext of ['html', 'md', 'json']) assert.ok(fs.existsSync(path.join(dir, 'sap-artifacts/business/BA-OD-01', 'BA-OD-01-business-assist-zh-CN.' + ext)));

  const reportText = fs.readFileSync(path.join(dir, out.jsonPath), 'utf8');
  const report = JSON.parse(reportText);
  assert.equal(report.kind, 'business-assist');
  assert.equal(report.id, 'BA-OD-01');
  assert.equal(report.language, 'zh-CN');
  assert.equal(report.tone, 'red');
  assert.equal(report.intent, 'order-delivery');
  assert.deepEqual(report.query, { intent: 'order-delivery', intentLabel: '销售订单交付预检', docId: 'SO-1000', subjectType: 'salesOrder', subjectLabel: 'SO-1000', subjectTypeLabel: '销售订单' });
  for (const key of ['kind', 'id', 'title', 'subtitle', 'verdict', 'tone', 'language', 'generatedAt', 'summary', 'kpis', 'sections', 'notices', 'snapshot', 'query', 'intent', 'docId', 'resultSummary', 'findings', 'openItems', 'nextSteps', 'actionPlan', 'documents', 'stockImpacts', 'items', 'order']) assert.ok(key in report, '报告 JSON 缺少字段 ' + key);
  assert.equal(report.snapshot.id, 'BA-OD-01');
  assert.equal(report.snapshot.synthetic, true);
  assert.equal(report.snapshot.sha256, before);
  assert.equal(report.snapshot.asOf, '2027-01-20');
  assert.equal(report.snapshot.system.sid, 'QAS');
  assert.equal(report.order.id, 'SO-1000');
  assert.equal(report.order.customer, 'C-100');

  const items = report.items;
  assert.equal(items.length, 4);
  const i10 = items[0];
  assert.equal(i10.item, '10'); assert.equal(i10.material, 'M-100');
  assert.equal(i10.openQty, 6); assert.equal(i10.openSource, 'calculated'); assert.equal(i10.status, 'available');
  assert.equal(i10.candidate, 9); assert.equal(i10.stock.unrestricted, 12); assert.equal(i10.stock.reserved, 3); assert.equal(i10.stock.reservedProvided, true);
  assert.equal(i10.pendingDeliveryQty, 6);
  assert.deepEqual(i10.reasonCodes, ['DELIVERY_NOT_ISSUED']);
  assert.equal(i10.note, '合成样例行：部分已交');
  const i20 = items[1];
  assert.equal(i20.openQty, 5); assert.equal(i20.status, 'partial'); assert.equal(i20.candidate, 2); assert.equal(i20.shortfall, 3);
  assert.deepEqual(i20.reasonCodes, ['STOCK_INSUFFICIENT']);
  const i30 = items[2];
  assert.equal(i30.openQty, null); assert.equal(i30.openSource, 'missing'); assert.equal(i30.status, 'unknown'); assert.equal(i30.candidate, null); assert.equal(i30.stock, null);
  assert.deepEqual(i30.reasonCodes, ['OPEN_QTY_NOT_PROVIDED', 'STOCK_NOT_PROVIDED']);
  const i40 = items[3];
  assert.equal(i40.status, 'fulfilled'); assert.equal(i40.openQty, 0); assert.equal(i40.candidate, null); assert.deepEqual(i40.reasonCodes, []);

  const byCode = (code) => report.findings.filter((f) => f.code === code);
  assert.equal(byCode('STOCK_INSUFFICIENT').length, 1);
  const short = byCode('STOCK_INSUFFICIENT')[0];
  assert.equal(short.id, 'BA-003');
  assert.equal(short.category, 'risk'); assert.equal(short.severity, 'high');
  assert.deepEqual(short.subject, { docId: 'SO-1000', item: '20', material: 'M-200', plant: '1000' });
  assert.match(short.detail, /未交\/需求数量 5 PC/); assert.match(short.detail, /可交付量候选 2 PC/); assert.match(short.detail, /缺口 3 PC/); assert.match(short.detail, /部分可覆盖/);
  assert.ok(short.evidence.some((e) => e.includes('stocks[2]') && e.includes('非限制 10 − 已预留 8 = 可交付量候选 2')));
  assert.ok(short.evidence.some((e) => e.includes('orderQty 20 − deliveredQty 15 = openQty 5')));
  const notIssued = byCode('DELIVERY_NOT_ISSUED')[0];
  assert.equal(notIssued.category, 'risk'); assert.equal(notIssued.severity, 'medium');
  assert.deepEqual(notIssued.subject, { docId: 'D-1', item: null, material: null, plant: null });
  assert.match(notIssued.detail, /待发货数量合计 6 PC/); assert.match(notIssued.detail, /行数 1/);
  assert.ok(notIssued.evidence.some((e) => e.includes('deliveries[D-1].items[10]') && e.includes('qty=6') && e.includes('未提供，按交货单状态 inTransit 推导为 notPosted')));
  const quality = byCode('QUALITY_OR_BLOCKED_STOCK')[0];
  assert.equal(quality.category, 'info'); assert.equal(quality.severity, 'low');
  assert.match(quality.detail, /质检库存 5/); assert.match(quality.detail, /冻结库存 2/);
  const openGap = byCode('OPEN_QTY_NOT_PROVIDED')[0];
  assert.equal(openGap.category, 'gap'); assert.equal(openGap.severity, 'medium'); assert.equal(openGap.subject.item, '30');
  assert.match(openGap.detail, /未提供 deliveredQty 与 openQty/);
  const stockGap = byCode('STOCK_NOT_PROVIDED')[0];
  assert.equal(stockGap.category, 'gap'); assert.equal(stockGap.severity, 'medium'); assert.equal(stockGap.subject.material, 'M-300');
  assert.match(stockGap.detail, /不能视为库存为 0/);

  assert.equal(report.stockImpacts.length, 3);
  const s100 = report.stockImpacts[0];
  assert.equal(s100.provided, true); assert.equal(s100.unrestricted, 12); assert.equal(s100.reserved, 3); assert.equal(s100.candidate, 9); assert.equal(s100.qualityInspection, 0); assert.equal(s100.blocked, 0);
  const s300 = report.stockImpacts[2];
  assert.equal(s300.provided, false); assert.equal(s300.material, 'M-300'); assert.equal(s300.unrestricted, null); assert.equal(s300.candidate, null); assert.deepEqual(s300.rowRefs, '');

  assert.deepEqual(report.documents.map((d) => d.id), ['SO-1000', 'D-1', 'D-2', 'INV-S1']);
  assert.deepEqual(report.documents.map((d) => d.type), ['salesOrder', 'delivery', 'delivery', 'invoice']);
  assert.equal(report.documents[0].detail, '客户 C-100 · 4 行 · 可计算未交合计 11 PC；未交无法计算 1 行');
  assert.equal(report.documents[1].statusLabel, '在途（待过账）');
  assert.equal(report.documents[2].statusLabel, '已过账发货');
  assert.equal(report.documents[3].statusLabel, '已过账');
  assert.equal(report.documents[3].detail, '关联订单 SO-1000 · 金额 1200 CNY');

  assert.equal(report.openItems.length, 4);
  assert.deepEqual(report.openItems.map((o) => o.kind), ['sales-open-qty', 'sales-open-qty', 'sales-open-qty-unknown', 'delivery-pending-issue']);
  assert.equal(report.openItems[0].qty, 6); assert.equal(report.openItems[0].unit, 'PC');
  assert.equal(report.openItems[2].qty, null);
  assert.equal(report.openItems[3].docId, 'D-1'); assert.equal(report.openItems[3].qty, 6);

  const plan = report.actionPlan;
  assert.equal(plan.status, 'preview-only'); assert.equal(plan.executed, false); assert.equal(plan.writeCapability, 'unavailable');
  assert.equal(plan.approvalRequired, true); assert.equal(plan.approvalStatus, 'pending');
  assert.equal(plan.gate.allowExecution, false); assert.equal(plan.gate.refusalCode, 'WRITE_CAPABILITY_UNAVAILABLE');
  assert.equal(plan.gate.writeConnector, 'unavailable'); assert.equal(plan.gate.writeBinding, 'unavailable'); assert.equal(plan.gate.executionConfirmation, 'absent');
  assert.deepEqual(plan.actions, []);
  assert.match(plan.gate.statement, /不执行过账、收货、发货、开票、清账/);
  assert.doesNotMatch(reportText, /\{[a-zA-Z][A-Za-z0-9_]*\}/);

  assert.deepEqual(report.sections.map((s) => s.id), ['conclusions', 'lines', 'stocks', 'documents', 'openItems', 'gaps', 'nextSteps', 'actions', 'actionGate']);
  const sec = (id) => report.sections.find((s) => s.id === id);
  assert.deepEqual(sec('conclusions').columns.map((c) => c.label), ['编号', '规则码', '类别', '级别', '结论', '说明', '依据 / 计算', '关联对象']);
  assert.equal(sec('conclusions').rows.length, 5);
  assert.equal(sec('conclusions').rows[0][0].text, 'BA-001');
  assert.equal(sec('conclusions').rows[0][1].text, 'DELIVERY_NOT_ISSUED'); assert.equal(sec('conclusions').rows[0][1].mono, true);
  assert.equal(sec('conclusions').rows[0][2].badge, '风险线索'); assert.equal(sec('conclusions').rows[0][2].tone, 'red');
  assert.equal(sec('conclusions').rows[0][3].badge, '中'); assert.equal(sec('conclusions').rows[0][3].tone, 'amber');
  assert.equal(sec('conclusions').rows[0][7], 'D-1');
  assert.equal(sec('conclusions').rows[2][7], 'SO-1000 / 行 20 / M-200 / 工厂 1000');

  const lines = sec('lines');
  assert.deepEqual(lines.columns.map((c) => c.label), ['行号', '物料 / 工厂', '订单数量', '已交数量', '未交数量', '可交付量候选（非限制−预留）', '结论', '线索 / 备注']);
  assert.equal(lines.rows.length, 4);
  assert.equal(lines.rows[0][0].text, '10'); assert.equal(lines.rows[0][0].sub, 'M-100 / 1000'); assert.equal(lines.rows[0][0].mono, true);
  assert.equal(lines.rows[0][1], '10 PC'); assert.equal(lines.rows[0][2], '4 PC'); assert.equal(lines.rows[0][3], '6 PC');
  assert.equal(lines.rows[0][4].text, '9 PC'); assert.equal(lines.rows[0][4].sub, '非限制 12 − 预留 3');
  assert.equal(lines.rows[0][5].badge, '候选可覆盖'); assert.equal(lines.rows[0][5].tone, 'green');
  assert.match(lines.rows[0][6], /已建交货尚未过账发货/); assert.match(lines.rows[0][6], /备注：合成样例行：部分已交/);
  assert.equal(lines.rows[1][4].text, '2 PC'); assert.equal(lines.rows[1][4].sub, '非限制 10 − 预留 8'); assert.equal(lines.rows[1][5].badge, '部分可覆盖'); assert.equal(lines.rows[1][5].tone, 'amber');
  assert.equal(lines.rows[2][3], '无法计算'); assert.equal(lines.rows[2][4], '库存记录未提供'); assert.equal(lines.rows[2][5].badge, '无法判断（缺数据）'); assert.equal(lines.rows[2][5].tone, 'gray');
  assert.equal(lines.rows[3][3], '0 PC'); assert.equal(lines.rows[3][5].badge, '已交清（快照）'); assert.equal(lines.rows[3][6], '—');

  const stocks = sec('stocks');
  assert.deepEqual(stocks.columns.map((c) => c.label), ['物料', '工厂', '非限制库存', '质检库存', '冻结库存', '已预留', '可交付量候选', '说明']);
  assert.equal(stocks.rows.length, 3);
  assert.deepEqual(stocks.rows[0], [{ text: 'M-100', mono: true }, { text: '1000', mono: true }, '12 PC', '0 PC', '0 PC', '3 PC', '9 PC', '—']);
  assert.equal(stocks.rows[1][5], '8 PC'); assert.equal(stocks.rows[1][6], '2 PC'); assert.match(stocks.rows[1][7], /质检\/冻结库存未计入候选/);
  assert.deepEqual(stocks.rows[2], [{ text: 'M-300', mono: true }, { text: '1000', mono: true }, '未提供', '未提供', '未提供', '未提供', '未提供', '快照未提供该物料+工厂的库存记录（不能视为 0）']);

  const docs = sec('documents');
  assert.equal(docs.rows.length, 4);
  assert.equal(docs.rows[0][0].badge, '销售订单'); assert.equal(docs.rows[0][0].tone, 'blue'); assert.equal(docs.rows[0][1].text, 'SO-1000');
  assert.equal(docs.rows[1][0].badge, '交货单'); assert.equal(docs.rows[1][2], '在途（待过账）');
  assert.equal(docs.rows[3][2], '已过账'); assert.match(docs.rows[3][3], /金额 1200 CNY/);

  const openSec = sec('openItems');
  assert.equal(openSec.rows.length, 4);
  assert.equal(openSec.rows[0][0], '未交订单行'); assert.equal(openSec.rows[0][1].text, 'SO-1000'); assert.equal(openSec.rows[0][3], '6 PC');
  assert.equal(openSec.rows[2][0], '未交数量未知'); assert.equal(openSec.rows[2][3], '—');
  assert.equal(openSec.rows[3][0], '待过账发货行'); assert.equal(openSec.rows[3][1].text, 'D-1'); assert.equal(openSec.rows[3][3], '6 PC');

  const gaps = sec('gaps');
  assert.equal(gaps.kind, 'list'); assert.equal(gaps.items.length, 2);
  assert.equal(gaps.items[0].title, 'OPEN_QTY_NOT_PROVIDED · 未交数量无法计算'); assert.equal(gaps.items[0].badge, '数据缺口'); assert.equal(gaps.items[0].tone, 'amber');
  assert.match(gaps.items[0].meta[0].value, /未提供：deliveredQty, openQty/);
  assert.equal(gaps.items[1].title, 'STOCK_NOT_PROVIDED · 库存记录缺失');

  assert.equal(sec('nextSteps').kind, 'paragraph'); assert.equal(sec('nextSteps').paragraphs.length, 5);
  assert.match(sec('nextSteps').paragraphs[0], /^1\. 在 SAP 中核对交货单的拣配、装运与发货过账状态/);
  assert.equal(sec('actions').kind, 'list'); assert.equal(sec('actions').items.length, 0);
  assert.match(sec('actions').emptyText, /无动作预览/);
  const gate = sec('actionGate');
  assert.equal(gate.kind, 'paragraph'); assert.equal(gate.paragraphs.length, 4);
  assert.ok(gate.paragraphs.some((p) => p.includes('WRITE_CAPABILITY_UNAVAILABLE')));
  assert.ok(gate.paragraphs.some((p) => p.includes('notExecuted')));

  const kpi = Object.fromEntries(report.kpis.map((k) => [k.label, k.value]));
  assert.deepEqual(Object.keys(kpi), ['分析意图', '查询主体', '涉及单据', '开放项', '数据缺口', '风险线索']);
  assert.equal(kpi['分析意图'], '销售订单交付预检'); assert.equal(kpi['查询主体'], 'SO-1000'); assert.equal(kpi['涉及单据'], '4');
  assert.equal(kpi['开放项'], '4'); assert.equal(kpi['数据缺口'], '2'); assert.equal(kpi['风险线索'], '2');
  assert.match(report.kpis[5].note, /高 1 · 中 1 · 低 0/);
  assert.match(report.summary, /本次意图为「销售订单交付预检」，查询主体 SO-1000；涉及单据 4 张/);
  assert.match(report.summary, /开放项 4 项、数据缺口 2 项、风险线索 2 项（高 1 \/ 中 1 \/ 低 0），动作预览 0 项/);
  assert.equal(report.notices.length, 6);
  assert.ok(report.notices.some((n) => n.includes('不连接 SAP') && n.includes('不执行过账、收货、发货、开票、清账')));
  assert.ok(report.notices.some((n) => n.includes('未实现')));

  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  const md = fs.readFileSync(path.join(dir, out.markdownPath), 'utf8');
  assert.match(html, /<html lang="zh-CN">/);
  assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1">/);
  assert.match(html, /业务单据只读预检与动作计划/);
  assert.match(html, /合成样例数据，仅用于功能验证/);
  assert.match(html, /sap-agent-pack v0\.8\.0/);
  assert.match(html, /<header class="hero hero-red">/);
  assert.match(html, /STOCK_INSUFFICIENT/); assert.match(html, /部分可覆盖/);
  assert.match(html, /动作计划门禁声明/); assert.match(html, /WRITE_CAPABILITY_UNAVAILABLE/);
  assert.doesNotMatch(html, /<script[^>]*src=|<link[^>]*rel="stylesheet"|<script>/i);
  assertClean(html, 'html');
  assert.match(md, /^# 业务单据只读预检与动作计划/);
  assert.match(md, /合成样例数据，仅用于功能验证/);
  assert.match(md, /\| 行号 \| 物料 \/ 工厂 \| 订单数量 \| 已交数量 \| 未交数量 \| 可交付量候选（非限制−预留） \| 结论 \| 线索 \/ 备注 \|/);
  assert.match(md, /部分可覆盖/); assert.match(md, /6 PC/); assert.match(md, /STOCK_NOT_PROVIDED/);
  assert.ok(md.includes(report.snapshot.sha256.slice(0, 16)));
  assertClean(md, 'md');

  const { runJson, events } = readRun(dir, out);
  assert.equal(runJson.skill, 'business-assist'); assert.equal(runJson.status, 'completed'); assert.equal(runJson.stage, 'realize');
  assert.equal(runJson.outputs.length, 3);
  assert.deepEqual(runJson.inputs, { snapshotId: 'BA-OD-01', snapshotSha256: before, snapshotSynthetic: true, intent: 'order-delivery', docId: 'SO-1000', reportId: 'BA-OD-01' });
  assert.equal(runJson.summary.reportId, 'BA-OD-01'); assert.equal(runJson.summary.tone, 'red'); assert.equal(runJson.summary.synthetic, true);
  assert.deepEqual(runJson.warnings, ['OPEN_QTY_NOT_PROVIDED', 'STOCK_NOT_PROVIDED']);
  const outputs = new Set(runJson.outputs.map((o) => o.path));
  assert.ok(outputs.has(out.htmlPath) && outputs.has(out.markdownPath) && outputs.has(out.jsonPath));
  assert.equal(eventByType(events, 'snapshot-read').status, 'observed');
  assert.equal(eventByType(events, 'snapshot-read').detail.sha256, before);
  const analyzed = eventByType(events, 'business-assist-analyzed');
  assert.equal(analyzed.status, 'inferred');
  assert.equal(analyzed.detail.intent, 'order-delivery'); assert.equal(analyzed.detail.tone, 'red');
  assert.equal(analyzed.detail.documentCount, 4); assert.equal(analyzed.detail.gapCount, 2); assert.equal(analyzed.detail.riskCount, 2); assert.equal(analyzed.detail.highRiskCount, 1); assert.equal(analyzed.detail.openItemCount, 4);
  const rendered = eventByType(events, 'report-rendered');
  assert.equal(rendered.status, 'observed');
  assert.equal(rendered.detail.reportId, 'BA-OD-01'); assert.equal(rendered.detail.executed, false); assert.equal(rendered.detail.tone, 'red');
  assert.equal(hash(snapshotFile), before, '输入快照不得被改写');
  assert.equal(hash(configFile), beforeConfig, '项目配置不得被改写');
  assert.deepEqual(fs.readdirSync(path.join(dir, 'sap-artifacts/business')), ['BA-OD-01']);
});


test('business-assist：规则边界——部分/不足、预留未提供按上限、信用/交货冻结、超交/开票超额/未交不一致、声明未交与缺省字段不当 0', (t) => {
  const dir = initProject(t);
  const runOd = (name, snap, doc) => {
    const res = run(CLI, ['--snapshot', writeJson(path.join(dir, 'inputs/' + name + '.json'), snap), '--intent', 'order-delivery', '--doc', doc], dir);
    assert.equal(res.status, 0, res.stderr);
    const out = JSON.parse(res.stdout);
    const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
    return { out, report };
  };
  const meta = (id) => ({ id, synthetic: true, capturedAt: '2027-01-20T09:00:00+08:00', source: '合成样例：边界场景', asOf: '2027-01-20' });

  // (a) 已预留未提供 → 候选为非限制库存上限，不是 0；单独记缺口
  const a = runOd('reserved-missing', {
    schemaVersion: 1, meta: meta('BA-RES'),
    salesOrders: [{ id: 'SO-A', customer: 'C-A', creditBlocked: false, deliveryBlock: false, items: [{ item: '10', material: 'M-A', plant: 'P1', orderQty: 5, unit: 'PC', deliveredQty: 0 }] }],
    stocks: [{ material: 'M-A', plant: 'P1', unrestricted: 5, unit: 'PC' }],
    deliveries: [],
  }, 'SO-A');
  assert.equal(a.out.tone, 'amber');
  assert.equal(a.out.resultSummary.riskCount, 0); assert.equal(a.out.resultSummary.gapCount, 1); assert.equal(a.out.resultSummary.infoCount, 0);
  assert.deepEqual(a.out.findingCodes, ['RESERVED_NOT_PROVIDED']);
  assert.deepEqual(a.out.resultSummary.lines, { total: 1, fulfilled: 0, available: 1, partial: 0, insufficient: 0, unknown: 0 });
  const ai = a.report.items[0];
  assert.equal(ai.status, 'available'); assert.equal(ai.candidate, 5); assert.equal(ai.stock.reserved, null); assert.equal(ai.stock.reservedProvided, false);
  assert.equal(ai.stock.qualityInspection, null); assert.equal(ai.stock.blocked, null);
  assert.deepEqual(ai.reasonCodes, ['RESERVED_NOT_PROVIDED']);
  const ag = a.report.findings[0];
  assert.equal(ag.code, 'RESERVED_NOT_PROVIDED'); assert.equal(ag.category, 'gap'); assert.equal(ag.severity, 'medium');
  assert.match(ag.detail, /未完整提供 reserved/); assert.match(ag.detail, /未扣减预留的上限/);
  assert.ok(ag.evidence[0].includes('reserved 未完整提供') && ag.evidence[0].includes('上限 5'));
  assert.equal(a.report.stockImpacts[0].candidate, 5); assert.equal(a.report.stockImpacts[0].reserved, null);
  const aLines = a.report.sections.find((s) => s.id === 'lines');
  assert.match(aLines.rows[0][6], /已预留数量未提供/);
  const aStocks = a.report.sections.find((s) => s.id === 'stocks');
  assert.equal(aStocks.rows[0][3], '未提供'); assert.equal(aStocks.rows[0][5], '未提供'); assert.equal(aStocks.rows[0][6], '5 PC');
  assert.match(aStocks.rows[0][7], /已预留未完整提供，候选为未扣减预留的上限/);
  assert.match(a.out.verdict, /未发现高关注风险线索，但存在风险线索 0 项、数据缺口 1 项/);

  // (b) 候选为 0 → insufficient；声明未交与计算不一致 → OPEN_QTY_MISMATCH，且仍按声明值比较
  const b = runOd('insufficient-mismatch', {
    schemaVersion: 1, meta: meta('BA-INS'),
    salesOrders: [{ id: 'SO-B', customer: 'C-B', creditBlocked: false, deliveryBlock: false, items: [
      { item: '10', material: 'M-B', plant: 'P1', orderQty: 4, unit: 'PC', deliveredQty: 0 },
      { item: '20', material: 'M-C', plant: 'P1', orderQty: 10, unit: 'PC', deliveredQty: 6, openQty: 3 },
    ] }],
    stocks: [
      { material: 'M-B', plant: 'P1', unrestricted: 0, qualityInspection: 0, blocked: 0, reserved: 0, unit: 'PC' },
      { material: 'M-C', plant: 'P1', unrestricted: 10, qualityInspection: 0, blocked: 0, reserved: 0, unit: 'PC' },
    ],
    deliveries: [],
  }, 'SO-B');
  assert.equal(b.out.tone, 'red');
  assert.deepEqual(b.out.findingCodes, ['STOCK_INSUFFICIENT', 'OPEN_QTY_MISMATCH']);
  assert.deepEqual(b.out.resultSummary.findings, { risk: 2, gap: 0, info: 0, high: 1, medium: 1, low: 0 });
  assert.deepEqual(b.out.resultSummary.lines, { total: 2, fulfilled: 0, available: 1, partial: 0, insufficient: 1, unknown: 0 });
  assert.deepEqual(b.out.resultSummary.reasonCodes, ['STOCK_INSUFFICIENT', 'OPEN_QTY_MISMATCH']);
  const b0 = b.report.items[0];
  assert.equal(b0.status, 'insufficient'); assert.equal(b0.candidate, 0); assert.equal(b0.shortfall, 4);
  const b1 = b.report.items[1];
  assert.equal(b1.openQty, 3); assert.equal(b1.openSource, 'provided'); assert.equal(b1.status, 'available'); assert.equal(b1.shortfall, null);
  const bs = b.report.findings[0];
  assert.equal(bs.id, 'BA-001'); assert.equal(bs.code, 'STOCK_INSUFFICIENT'); assert.match(bs.detail, /结论为「候选不足」/); assert.match(bs.detail, /缺口 4 PC/);
  assert.ok(bs.evidence.some((e) => e.includes('stocks[0]') && e.includes('非限制 0 − 已预留 0 = 可交付量候选 0')));
  assert.ok(bs.evidence.some((e) => e.includes('orderQty 4 − deliveredQty 0 = openQty 4')));
  const bm = b.report.findings[1];
  assert.equal(bm.code, 'OPEN_QTY_MISMATCH'); assert.equal(bm.category, 'risk'); assert.equal(bm.severity, 'medium');
  assert.match(bm.detail, /声明的 openQty=3/); assert.match(bm.detail, /计算值 4/); assert.match(bm.detail, /差 -1/);
  assert.equal(bm.evidence.length, 2); assert.ok(bm.evidence[1].includes('items[20]') && bm.evidence[1].includes('= openQty 4'));
  assert.match(b.out.verdict, /发现 1 项高关注风险线索（风险共 2 项、数据缺口 0 项）/);

  // (c) 信用冻结 + 交货冻结 → 两个高风险线索
  const c = runOd('blocks', {
    schemaVersion: 1, meta: meta('BA-BLK'),
    salesOrders: [{ id: 'SO-C', customer: 'C-C', creditBlocked: true, deliveryBlock: true, items: [{ item: '10', material: 'M-D', plant: 'P1', orderQty: 3, unit: 'PC', deliveredQty: 0 }] }],
    stocks: [{ material: 'M-D', plant: 'P1', unrestricted: 5, qualityInspection: 0, blocked: 0, reserved: 0, unit: 'PC' }],
    deliveries: [],
  }, 'SO-C');
  assert.equal(c.out.tone, 'red');
  assert.deepEqual(c.out.findingCodes, ['CREDIT_BLOCK', 'DELIVERY_BLOCK']);
  assert.deepEqual(c.out.resultSummary.findings, { risk: 2, gap: 0, info: 0, high: 2, medium: 0, low: 0 });
  assert.deepEqual(c.out.resultSummary.reasonCodes, ['CREDIT_BLOCK', 'DELIVERY_BLOCK']);
  assert.deepEqual(c.report.items[0].reasonCodes, ['CREDIT_BLOCK', 'DELIVERY_BLOCK']);
  assert.equal(c.report.items[0].status, 'available');
  assert.equal(c.report.findings[0].severity, 'high'); assert.match(c.report.findings[0].detail, /creditBlocked=true/);
  assert.equal(c.report.findings[0].evidence[0], 'salesOrders[SO-C].creditBlocked = true');
  assert.match(c.report.findings[1].detail, /deliveryBlock=true/);
  assert.match(c.out.verdict, /发现 2 项高关注风险线索/);
  assert.match(fs.readFileSync(path.join(dir, c.out.htmlPath), 'utf8'), /<header class="hero hero-red">/);

  // (d) 已交 > 订单、已开票 > 已交（即使已交清）→ 中风险
  const d = runOd('over-delivered', {
    schemaVersion: 1, meta: meta('BA-OVER'),
    salesOrders: [{ id: 'SO-D', customer: 'C-D', creditBlocked: false, deliveryBlock: false, items: [{ item: '10', material: 'M-E', plant: 'P1', orderQty: 5, unit: 'PC', deliveredQty: 7, invoicedQty: 8 }] }],
    deliveries: [], invoices: [],
  }, 'SO-D');
  assert.equal(d.out.tone, 'amber');
  assert.deepEqual(d.out.findingCodes, ['OVER_DELIVERED', 'INVOICED_QTY_EXCEEDS_DELIVERED']);
  assert.deepEqual(d.out.resultSummary.findings, { risk: 2, gap: 0, info: 0, high: 0, medium: 2, low: 0 });
  const di = d.report.items[0];
  assert.equal(di.status, 'fulfilled'); assert.equal(di.openQty, 0); assert.equal(di.openSource, 'calculated'); assert.deepEqual(di.reasonCodes, []);
  assert.match(d.report.findings[0].detail, /超出 2 PC/); assert.match(d.report.findings[0].detail, /deliveredQty=7 大于 orderQty=5/);
  assert.match(d.report.findings[1].detail, /invoicedQty=8 大于 deliveredQty=7（差 1 PC）/);
  assert.equal(d.report.resultSummary.openItemCount, 0);
  assert.equal(d.report.documents.length, 1);
  assert.match(d.report.documents[0].detail, /可计算未交合计 0 PC；未交无法计算 0 行/);

  // (e) 仅声明 openQty、未提供 deliveredQty → 仍可按声明未交比较，但记低级别缺口
  const e = runOd('declared-open', {
    schemaVersion: 1, meta: meta('BA-DECL'),
    salesOrders: [{ id: 'SO-F', customer: 'C-F', creditBlocked: false, deliveryBlock: false, items: [{ item: '10', material: 'M-F', plant: 'P1', orderQty: 8, unit: 'PC', openQty: 3 }] }],
    stocks: [{ material: 'M-F', plant: 'P1', unrestricted: 3, qualityInspection: 0, blocked: 0, reserved: 0, unit: 'PC' }],
    deliveries: [],
  }, 'SO-F');
  assert.equal(e.out.tone, 'amber');
  assert.deepEqual(e.out.findingCodes, ['DELIVERED_QTY_NOT_PROVIDED']);
  assert.equal(e.report.findings[0].category, 'gap'); assert.equal(e.report.findings[0].severity, 'low');
  assert.match(e.report.findings[0].detail, /未提供 deliveredQty/);
  assert.equal(e.report.items[0].openQty, 3); assert.equal(e.report.items[0].openSource, 'provided'); assert.equal(e.report.items[0].status, 'available');
  assert.equal(e.report.openItems[0].qty, 3); assert.equal(e.report.openItems[0].kind, 'sales-open-qty');

  // (f) 未提供冻结标记、deliveries、stocks → 只记缺口，绝不按 0 库存判为不足或绿色
  const f = runOd('missing-data', {
    schemaVersion: 1, meta: meta('BA-MISS'),
    salesOrders: [{ id: 'SO-E', customer: 'C-E', items: [{ item: '10', material: 'M-E', plant: 'P1', orderQty: 4, unit: 'PC', deliveredQty: 0 }] }],
  }, 'SO-E');
  assert.equal(f.out.tone, 'amber');
  assert.deepEqual(f.out.findingCodes, ['DELIVERIES_NOT_PROVIDED', 'ORDER_BLOCK_FLAGS_NOT_PROVIDED', 'STOCK_NOT_PROVIDED']);
  assert.deepEqual(f.out.resultSummary.findings, { risk: 0, gap: 3, info: 0, high: 0, medium: 0, low: 0 });
  assert.equal(f.out.resultSummary.highRiskCount, 0);
  assert.ok(!f.out.findingCodes.includes('STOCK_INSUFFICIENT'), '缺库存记录不得判为库存不足');
  assert.match(f.report.findings.find((x) => x.code === 'ORDER_BLOCK_FLAGS_NOT_PROVIDED').detail, /creditBlocked, deliveryBlock/);
  assert.equal(f.report.items[0].status, 'unknown'); assert.equal(f.report.items[0].candidate, null); assert.equal(f.report.items[0].stock, null);
  assert.deepEqual(f.report.items[0].reasonCodes, ['STOCK_NOT_PROVIDED']);
  assert.equal(f.report.stockImpacts[0].provided, false); assert.equal(f.report.stockImpacts[0].candidate, null);
  assert.equal(f.report.resultSummary.openItemCount, 1);
  assert.equal(f.report.documents.length, 1);
  const fLines = f.report.sections.find((s) => s.id === 'lines');
  assert.equal(fLines.rows[0][4], '库存记录未提供'); assert.equal(fLines.rows[0][5].badge, '无法判断（缺数据）'); assert.equal(fLines.rows[0][5].tone, 'gray');
  assert.match(f.out.verdict, /未发现高关注风险线索，但存在风险线索 0 项、数据缺口 3 项/);
  const fHtml = fs.readFileSync(path.join(dir, f.out.htmlPath), 'utf8');
  assert.match(fHtml, /<header class="hero hero-amber">/);
  assert.doesNotMatch(fHtml, /可交付量候选不足/);
  assertClean(fHtml, 'missing html');
  const fKpi = Object.fromEntries(f.report.kpis.map((k) => [k.label, k.value]));
  assert.equal(fKpi['数据缺口'], '3'); assert.equal(fKpi['风险线索'], '0'); assert.equal(fKpi['开放项'], '1');
  assertClean(fs.readFileSync(path.join(dir, f.out.markdownPath), 'utf8'), 'missing md');
});


function purchaseSnapshot() {
  return {
    schemaVersion: 1,
    meta: { id: 'BA-PO-01', synthetic: true, capturedAt: '2027-01-20T09:00:00+08:00', source: '合成样例：采购到货与发票状态', asOf: '2027-01-20' },
    stocks: [
      { material: 'M-100', plant: '1000', unrestricted: 50, qualityInspection: 0, blocked: 0, reserved: 5, unit: 'PC' },
      { material: 'M-200', plant: '1000', unrestricted: 10, qualityInspection: 0, blocked: 0, reserved: 0, unit: 'PC' },
    ],
    purchaseOrders: [{
      id: 'PO-2000', vendor: 'V-100', status: 'open', currency: 'CNY',
      items: [
        { item: '10', material: 'M-100', plant: '1000', orderQty: 100, unit: 'PC', receivedQty: 60, invoicedQty: 50, deliveryDate: '2027-01-05' },
        { item: '20', material: 'M-200', plant: '1000', orderQty: 20, unit: 'PC', receivedQty: 25, invoicedQty: 30, deliveryDate: '2027-01-25' },
        { item: '30', material: 'M-300', plant: '1000', orderQty: 5, unit: 'PC' },
      ],
    }],
    invoices: [
      { id: 'INV-P1', kind: 'purchase', orderId: 'PO-2000', status: 'posted', amount: 600, currency: 'CNY', items: [{ material: 'M-100', qty: 50, amount: 600 }] },
      { id: 'INV-P2', kind: 'purchase', orderId: 'PO-2000', status: 'parked' },
    ],
  };
}

test('business-assist：purchase-fulfillment 到货/发票状态、差异、逾期、缺数据不当已收，以及 --id/--root/非合成/green', (t) => {
  const dir = initProject(t);
  const file = writeJson(path.join(dir, 'inputs/po.json'), purchaseSnapshot());
  const before = hash(file);
  const res = run(CLI, ['--snapshot', 'inputs/po.json', '--intent', 'purchase-fulfillment', '--doc', 'PO-2000'], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.ok, true); assert.equal(out.intent, 'purchase-fulfillment'); assert.equal(out.intentLabel, '采购订单到货与发票状态');
  assert.equal(out.docId, 'PO-2000'); assert.equal(out.subjectType, 'purchaseOrder'); assert.equal(out.tone, 'amber'); assert.equal(out.snapshotSynthetic, true);
  assert.equal(out.reportId, 'BA-PO-01');
  const rs = out.resultSummary;
  assert.equal(rs.documentCount, 3);
  assert.deepEqual(rs.documentTypes, { salesOrders: 0, purchaseOrders: 1, deliveries: 0, invoices: 2 });
  assert.equal(rs.openItemCount, 3); assert.equal(rs.findingCount, 9);
  assert.deepEqual(rs.findings, { risk: 5, gap: 4, info: 0, high: 0, medium: 4, low: 1 });
  assert.equal(rs.riskCount, 5); assert.equal(rs.gapCount, 4); assert.equal(rs.infoCount, 0); assert.equal(rs.highRiskCount, 0);
  assert.deepEqual(rs.lines, { total: 3, received: 1, open: 1, unknown: 1 });
  assert.deepEqual(out.findingCodes, ['RECEIVED_NOT_INVOICED', 'OVERDUE_UNRECEIVED', 'OVER_RECEIVED', 'INVOICE_QTY_EXCEEDS_RECEIVED', 'RECEIVED_QTY_NOT_PROVIDED', 'INVOICED_QTY_NOT_PROVIDED', 'INVOICE_NOT_POSTED', 'INVOICE_AMOUNT_NOT_PROVIDED', 'INVOICE_ITEMS_NOT_PROVIDED']);
  assert.deepEqual(rs.reasonCodes, ['RECEIVED_NOT_INVOICED', 'OVERDUE_UNRECEIVED', 'OVER_RECEIVED', 'INVOICE_QTY_EXCEEDS_RECEIVED', 'RECEIVED_QTY_NOT_PROVIDED', 'INVOICED_QTY_NOT_PROVIDED', 'INVOICE_NOT_POSTED', 'INVOICE_AMOUNT_NOT_PROVIDED', 'INVOICE_ITEMS_NOT_PROVIDED']);
  assert.equal(out.actionPlan.total, 0);
  assert.match(out.verdict, /未发现高关注风险线索，但存在风险线索 5 项、数据缺口 4 项/);
  assert.doesNotMatch(out.verdict, /\{/);

  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.tone, 'amber');
  assert.equal(report.snapshot.sha256, before);
  assert.equal(report.purchaseOrder.vendor, 'V-100');
  assert.equal(report.order, undefined);
  assert.equal(report.items.length, 3);
  const p10 = report.items[0];
  assert.equal(p10.orderQty, 100); assert.equal(p10.receivedQty, 60); assert.equal(p10.invoicedQty, 50); assert.equal(p10.unreceivedQty, 40);
  assert.equal(p10.status, 'open'); assert.equal(p10.overdueDays, 15); assert.equal(p10.deliveryDate, '2027-01-05');
  assert.deepEqual(p10.reasonCodes, ['OVERDUE_UNRECEIVED', 'RECEIVED_NOT_INVOICED']);
  const p20 = report.items[1];
  assert.equal(p20.unreceivedQty, 0); assert.equal(p20.status, 'received'); assert.equal(p20.overdueDays, null);
  assert.deepEqual(p20.reasonCodes, ['OVER_RECEIVED', 'INVOICE_QTY_EXCEEDS_RECEIVED']);
  const p30 = report.items[2];
  assert.equal(p30.receivedQty, null); assert.equal(p30.unreceivedQty, null); assert.equal(p30.invoicedQty, null); assert.equal(p30.status, 'unknown');
  assert.deepEqual(p30.reasonCodes, ['RECEIVED_QTY_NOT_PROVIDED']);
  assert.equal(report.items[0].note, null);

  const byCode = (code) => report.findings.filter((f) => f.code === code);
  assert.equal(byCode('RECEIVED_NOT_INVOICED')[0].severity, 'low');
  assert.match(byCode('RECEIVED_NOT_INVOICED')[0].detail, /invoicedQty=50 小于 receivedQty=60（差 10 PC）/);
  const overdue = byCode('OVERDUE_UNRECEIVED')[0];
  assert.equal(overdue.severity, 'medium'); assert.deepEqual(overdue.subject, { docId: 'PO-2000', item: '10', material: 'M-100', plant: '1000' });
  assert.match(overdue.detail, /未收数量 40 PC/); assert.match(overdue.detail, /逾期 15 天/);
  assert.ok(overdue.evidence.some((e) => e.includes('orderQty 100 − receivedQty 60 = unreceived 40')));
  assert.ok(overdue.evidence.some((e) => e.includes('交货日期 2027-01-05 早于 meta.asOf 2027-01-20：逾期 15 天')));
  assert.match(byCode('OVER_RECEIVED')[0].detail, /receivedQty=25 大于 orderQty=20（超出 5 PC）/);
  assert.match(byCode('INVOICE_QTY_EXCEEDS_RECEIVED')[0].detail, /invoicedQty=30 大于 receivedQty=25（差 5 PC）/);
  assert.equal(byCode('OVER_RECEIVED')[0].category, 'risk');
  assert.equal(byCode('RECEIVED_QTY_NOT_PROVIDED')[0].category, 'gap'); assert.match(byCode('RECEIVED_QTY_NOT_PROVIDED')[0].detail, /不能视为未收或已收/);
  assert.equal(byCode('INVOICED_QTY_NOT_PROVIDED')[0].category, 'gap'); assert.equal(byCode('INVOICED_QTY_NOT_PROVIDED')[0].subject.item, '30');
  const notPosted = byCode('INVOICE_NOT_POSTED')[0];
  assert.equal(notPosted.category, 'risk'); assert.equal(notPosted.severity, 'medium'); assert.equal(notPosted.subject.docId, 'INV-P2');
  assert.match(notPosted.detail, /「已暂存」/); assert.equal(notPosted.evidence[0], 'invoices[INV-P2].status = parked');
  assert.equal(byCode('INVOICE_AMOUNT_NOT_PROVIDED')[0].category, 'gap'); assert.equal(byCode('INVOICE_AMOUNT_NOT_PROVIDED')[0].subject.docId, 'INV-P2');
  assert.match(byCode('INVOICE_AMOUNT_NOT_PROVIDED')[0].evidence[0], /invoices\[INV-P2\] 未提供 amount/);
  assert.equal(byCode('INVOICE_ITEMS_NOT_PROVIDED')[0].category, 'gap'); assert.equal(byCode('INVOICE_ITEMS_NOT_PROVIDED')[0].subject.docId, 'INV-P2');
  assert.equal(byCode('QUALITY_OR_BLOCKED_STOCK').length, 0);
  assert.equal(byCode('INVOICES_NOT_PROVIDED').length, 0, 'purchase-fulfillment 不要求 stocks/deliveries');

  assert.deepEqual(report.openItems.map((o) => o.kind), ['purchase-unreceived', 'purchase-unreceived-unknown', 'invoice-not-posted']);
  assert.equal(report.openItems[0].docId, 'PO-2000'); assert.equal(report.openItems[0].qty, 40); assert.equal(report.openItems[0].item, '10');
  assert.match(report.openItems[0].detail, /未收 40 PC/);
  assert.equal(report.openItems[1].qty, null);
  assert.equal(report.openItems[2].docId, 'INV-P2'); assert.equal(report.openItems[2].status, 'parked'); assert.equal(report.openItems[2].amount, null);

  assert.deepEqual(report.documents.map((d) => d.id), ['PO-2000', 'INV-P1', 'INV-P2']);
  assert.equal(report.documents[0].statusLabel, 'open');
  assert.equal(report.documents[0].detail, '供应商 V-100 · 3 行 · 可计算已收合计 85 PC；未收清或无法判断 2 行');
  assert.equal(report.documents[1].statusLabel, '已过账'); assert.equal(report.documents[1].detail, '关联订单 PO-2000 · 金额 600 CNY');
  assert.equal(report.documents[2].statusLabel, '已暂存'); assert.equal(report.documents[2].detail, '关联订单 PO-2000 · 金额 金额未提供');

  assert.deepEqual(report.sections.map((s) => s.id), ['conclusions', 'lines', 'documents', 'openItems', 'gaps', 'nextSteps', 'actions', 'actionGate']);
  const sec = (id) => report.sections.find((s) => s.id === id);
  const lines = sec('lines');
  assert.deepEqual(lines.columns.map((c) => c.label), ['行号', '物料 / 工厂', '订单数量', '已收数量', '未收数量', '已开票/已校验数量', '交货日期', '结论', '线索 / 备注']);
  assert.equal(lines.rows.length, 3);
  assert.equal(lines.rows[0][0].sub, 'M-100 / 1000'); assert.equal(lines.rows[0][1], '100 PC'); assert.equal(lines.rows[0][2], '60 PC'); assert.equal(lines.rows[0][3], '40 PC'); assert.equal(lines.rows[0][4], '50 PC'); assert.equal(lines.rows[0][5], '2027-01-05');
  assert.equal(lines.rows[0][6].badge, '未收清'); assert.equal(lines.rows[0][6].tone, 'amber');
  assert.equal(lines.rows[0][7], '未收清且已过交货日期；已收货数量大于已开票数量');
  assert.equal(lines.rows[1][3], '0 PC'); assert.equal(lines.rows[1][6].badge, '已收清（快照）'); assert.equal(lines.rows[1][6].tone, 'green');
  assert.equal(lines.rows[1][7], '已收数量大于采购订单数量；发票数量大于已收数量');
  assert.equal(lines.rows[2][2], '未提供'); assert.equal(lines.rows[2][3], '无法计算'); assert.equal(lines.rows[2][4], '未提供'); assert.equal(lines.rows[2][5], '未提供');
  assert.equal(lines.rows[2][6].badge, '无法判断（缺数据）'); assert.equal(lines.rows[2][6].tone, 'gray');
  assert.equal(sec('stocks'), undefined, 'purchase-fulfillment 不展示库存表');
  assert.equal(sec('openItems').rows.length, 3);
  assert.equal(sec('openItems').rows[0][0], '未收采购行'); assert.equal(sec('openItems').rows[0][3], '40 PC');
  assert.equal(sec('openItems').rows[1][0], '未收数量未知'); assert.equal(sec('openItems').rows[2][0], '未过账发票'); assert.equal(sec('openItems').rows[2][3], '—');
  assert.equal(sec('gaps').items.length, 4);
  assert.deepEqual(sec('gaps').items.map((i) => i.title.split(' · ')[0]), ['RECEIVED_QTY_NOT_PROVIDED', 'INVOICED_QTY_NOT_PROVIDED', 'INVOICE_AMOUNT_NOT_PROVIDED', 'INVOICE_ITEMS_NOT_PROVIDED']);
  const kpi = Object.fromEntries(report.kpis.map((k) => [k.label, k.value]));
  assert.equal(kpi['分析意图'], '采购订单到货与发票状态'); assert.equal(kpi['查询主体'], 'PO-2000'); assert.equal(kpi['涉及单据'], '3'); assert.equal(kpi['开放项'], '3'); assert.equal(kpi['数据缺口'], '4'); assert.equal(kpi['风险线索'], '5');
  assert.match(report.kpis[5].note, /高 0 · 中 4 · 低 1/);
  assert.match(report.summary, /动作预览 0 项/);

  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  const md = fs.readFileSync(path.join(dir, out.markdownPath), 'utf8');
  assert.match(html, /<header class="hero hero-amber">/);
  assert.match(html, /合成样例数据，仅用于功能验证/);
  assert.match(html, /已暂存/); assert.match(html, /金额未提供/); assert.match(html, /逾期 15 天/); assert.match(html, /部分/);
  assertClean(html, 'po html'); assertClean(md, 'po md');
  assert.match(md, /\| 行号 \| 物料 \/ 工厂 \| 订单数量 \| 已收数量 \| 未收数量 \| 已开票\/已校验数量 \| 交货日期 \| 结论 \| 线索 \/ 备注 \|/);
  assert.match(md, /OVERDUE_UNRECEIVED/);
  assert.equal(hash(file), before, '输入快照不得被改写');

  const { runJson, events } = readRun(dir, out);
  assert.equal(runJson.summary.tone, 'amber');
  assert.equal(runJson.inputs.intent, 'purchase-fulfillment'); assert.equal(runJson.inputs.docId, 'PO-2000');
  assert.ok(runJson.warnings.includes('INVOICE_AMOUNT_NOT_PROVIDED'));
  assert.equal(eventByType(events, 'business-assist-analyzed').detail.tone, 'amber');

  // 全部干净 → green（非合成），并验证 --id/--root
  const greenSnap = {
    schemaVersion: 1,
    meta: { id: 'BA-PO-GREEN', synthetic: false, capturedAt: '2027-01-21T09:00:00+08:00', source: '团队整理的采购快照', asOf: '2027-01-20' },
    purchaseOrders: [{ id: 'PO-G', vendor: 'V-G', currency: 'CNY', items: [{ item: '10', material: 'M-G', plant: '2000', orderQty: 10, unit: 'PC', receivedQty: 10, invoicedQty: 10, deliveryDate: '2027-01-10' }] }],
    invoices: [{ id: 'INV-G', kind: 'purchase', orderId: 'PO-G', status: 'posted', amount: 100, currency: 'CNY', items: [{ material: 'M-G', qty: 10, amount: 100 }] }],
  };
  const greenFile = writeJson(path.join(dir, 'inputs/po-green.json'), greenSnap);
  const greenHash = hash(greenFile);
  const res2 = run(CLI, ['--snapshot', greenFile, '--intent', 'purchase-fulfillment', '--doc', 'PO-G', '--id', 'CUSTOM-BA-01', '--root', dir], ROOT);
  assert.equal(res2.status, 0, res2.stderr);
  const out2 = JSON.parse(res2.stdout);
  assert.equal(out2.tone, 'green'); assert.equal(out2.reportId, 'CUSTOM-BA-01'); assert.equal(out2.snapshotId, 'BA-PO-GREEN'); assert.equal(out2.snapshotSynthetic, false);
  assert.equal(out2.htmlPath, 'sap-artifacts/business/CUSTOM-BA-01/CUSTOM-BA-01-business-assist-zh-CN.html');
  assert.equal(out2.resultSummary.findingCount, 0);
  assert.deepEqual(out2.resultSummary.findings, { risk: 0, gap: 0, info: 0, high: 0, medium: 0, low: 0 });
  assert.deepEqual(out2.resultSummary.lines, { total: 1, received: 1, open: 0, unknown: 0 });
  assert.equal(out2.resultSummary.reasonCodes.length, 0);
  assert.deepEqual(out2.nextSteps.map((s) => s.code), ['clean']);
  assert.match(out2.verdict, /按当前快照规则未发现风险线索或数据缺口/);
  assert.match(out2.verdict, /不保证真实/);
  const report2 = JSON.parse(fs.readFileSync(path.join(dir, out2.jsonPath), 'utf8'));
  assert.equal(report2.id, 'CUSTOM-BA-01'); assert.equal(report2.snapshot.id, 'BA-PO-GREEN'); assert.equal(report2.snapshot.synthetic, false); assert.equal(report2.snapshot.sha256, hash(greenFile));
  const html2 = fs.readFileSync(path.join(dir, out2.htmlPath), 'utf8');
  assert.match(html2, /<header class="hero hero-green">/);
  assert.doesNotMatch(html2, /合成样例数据，仅用于功能验证/);
  assertClean(html2, 'green html'); assertClean(fs.readFileSync(path.join(dir, out2.markdownPath), 'utf8'), 'green md');
  const run2 = readRun(dir, out2);
  assert.equal(run2.runJson.summary.reportId, 'CUSTOM-BA-01'); assert.equal(run2.runJson.inputs.snapshotId, 'BA-PO-GREEN'); assert.equal(run2.runJson.inputs.snapshotSynthetic, false);
  assert.equal(hash(greenFile), greenHash, '非合成输入快照也不得被改写');
  assert.ok(fs.existsSync(path.join(dir, 'sap-artifacts/business/CUSTOM-BA-01', 'CUSTOM-BA-01-business-assist-zh-CN.json')));
});

test('business-assist：purchase-fulfillment 日期与关联边界（asOf/交货日期缺失、未关联发票、未提供 invoices）', (t) => {
  const dir = initProject(t);
  const base = {
    schemaVersion: 1, meta: { id: 'BA-PO-DATE', synthetic: true, capturedAt: '2027-01-20T09:00:00+08:00', source: '合成样例：日期边界' },
    purchaseOrders: [{ id: 'PO-D', vendor: 'V-D', currency: 'CNY', items: [
      { item: '10', material: 'M-D1', plant: '1000', orderQty: 5, unit: 'PC', receivedQty: 2, invoicedQty: 2, deliveryDate: '2027-02-01' },
      { item: '20', material: 'M-D2', plant: '1000', orderQty: 5, unit: 'PC', receivedQty: 2, invoicedQty: 2 },
    ] }],
    invoices: [],
  };
  const res = run(CLI, ['--snapshot', writeJson(path.join(dir, 'inputs/po-date.json'), base), '--intent', 'purchase-fulfillment', '--doc', 'PO-D'], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'amber');
  assert.deepEqual(out.findingCodes, ['NO_LINKED_INVOICES', 'ASOF_NOT_PROVIDED', 'DELIVERY_DATE_NOT_PROVIDED']);
  assert.deepEqual(out.resultSummary.findings, { risk: 0, gap: 2, info: 1, high: 0, medium: 0, low: 0 });
  assert.deepEqual(out.resultSummary.reasonCodes, ['ASOF_NOT_PROVIDED', 'DELIVERY_DATE_NOT_PROVIDED']);
  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.findings[0].code, 'NO_LINKED_INVOICES'); assert.equal(report.findings[0].category, 'info'); assert.equal(report.findings[0].severity, 'low');
  assert.match(report.findings[0].detail, /未找到订单 PO-D 的关联发票记录/);
  assert.equal(report.findings[0].evidence[0], '快照 invoices 中无 orderId=PO-D 的行');
  assert.equal(report.findings[1].code, 'ASOF_NOT_PROVIDED'); assert.equal(report.findings[1].severity, 'low');
  assert.equal(report.findings[1].subject.item, '10'); assert.match(report.findings[1].detail, /交货日期 2027-02-01/); assert.match(report.findings[1].detail, /未提供 meta.asOf/);
  assert.equal(report.findings[2].code, 'DELIVERY_DATE_NOT_PROVIDED'); assert.equal(report.findings[2].subject.item, '20');
  assert.equal(out.resultSummary.openItemCount, 2);
  assert.equal(out.resultSummary.infoCount, 1);
  assert.equal(report.items[0].overdueDays, null);
  const kpi = Object.fromEntries(report.kpis.map((k) => [k.label, k.value]));
  assert.equal(kpi['数据缺口'], '2'); assert.equal(kpi['风险线索'], '0');

  // invoices 整个数组未提供 → INVOICES_NOT_PROVIDED 缺口（不是“无发票”）
  const noInv = JSON.parse(JSON.stringify(base));
  noInv.meta.id = 'BA-PO-NOINV';
  delete noInv.invoices;
  const res2 = run(CLI, ['--snapshot', writeJson(path.join(dir, 'inputs/po-noinv.json'), noInv), '--intent', 'purchase-fulfillment', '--doc', 'PO-D'], dir);
  assert.equal(res2.status, 0, res2.stderr);
  const out2 = JSON.parse(res2.stdout);
  assert.equal(out2.tone, 'amber');
  assert.ok(out2.findingCodes.includes('INVOICES_NOT_PROVIDED'));
  assert.ok(!out2.findingCodes.includes('NO_LINKED_INVOICES'));
  const report2 = JSON.parse(fs.readFileSync(path.join(dir, out2.jsonPath), 'utf8'));
  const gap = report2.findings.find((f) => f.code === 'INVOICES_NOT_PROVIDED');
  assert.equal(gap.category, 'gap'); assert.equal(gap.severity, 'medium'); assert.equal(gap.subject.docId, 'PO-D');
  assert.equal(gap.evidence[0], '快照未提供 invoices 数组');
  assert.equal(report2.documents.length, 1);
  assert.deepEqual(out2.resultSummary.documentTypes, { salesOrders: 0, purchaseOrders: 1, deliveries: 0, invoices: 0 });
});


test('business-assist：XSS 转义（客户/状态/物料/行备注/动作备注/来源）、非合成不显示合成横幅、JSON 保留原始文本', (t) => {
  const dir = initProject(t);
  const xss = {
    schemaVersion: 1,
    meta: { id: 'BA-XSS-01', synthetic: false, capturedAt: '2027-01-22T09:00:00+08:00', source: '<b>source</b>', system: { sid: 'QAS', client: '100' }, asOf: '2027-01-22' },
    stocks: [{ material: 'M-XSS', plant: 'P-XSS', unrestricted: 3, qualityInspection: 0, blocked: 0, reserved: 0, unit: 'PC' }],
    salesOrders: [{
      id: 'SO-XSS', customer: '<img src=x onerror=alert(1)> & "引号"', status: '<b>open</b>', currency: 'CNY', creditBlocked: false, deliveryBlock: false,
      note: '<script>alert("order")</script>',
      items: [
        { item: '10', material: 'M-XSS', plant: 'P-XSS', orderQty: 5, unit: 'PC', deliveredQty: 2, note: '<svg/onload=alert(2)>' },
        { item: '20', material: '<img src=x onerror=alert(5)>', plant: 'P-XSS', orderQty: 1, unit: 'PC', deliveredQty: 1 },
      ],
    }],
    invoices: [{ id: 'INV-XSS', kind: 'sales', orderId: 'SO-XSS', status: 'open', note: '<img src=x onerror=alert(4)>', items: [{ material: 'M-XSS', qty: 2 }] }],
    requestedActions: [{ action: 'release-block', docId: 'SO-XSS', note: '<script>alert("action")</script>' }],
  };
  const file = writeJson(path.join(dir, 'inputs/xss.json'), xss);
  const before = hash(file);
  const res = run(CLI, ['--snapshot', 'inputs/xss.json', '--intent', 'document-impact', '--doc', 'SO-XSS'], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.tone, 'amber'); assert.equal(out.snapshotSynthetic, false);
  assert.deepEqual(out.findingCodes, ['DELIVERIES_NOT_PROVIDED', 'INVOICE_NOT_POSTED', 'INVOICE_AMOUNT_NOT_PROVIDED']);
  assert.equal(out.actionPlan.total, 1);
  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  const md = fs.readFileSync(path.join(dir, out.markdownPath), 'utf8');
  assert.match(html, /<header class="hero hero-amber">/);
  assert.doesNotMatch(html, /合成样例数据，仅用于功能验证/, 'meta.synthetic=false 不应显示合成横幅');
  assert.ok(!/<script>alert/i.test(html), '不得输出原始 script 标签');
  assert.ok(!/<img\s+src=x/i.test(html), '不得输出原始 img 标签');
  assert.ok(!/<svg/i.test(html), '不得输出原始 svg 标签');
  assert.ok(!/<b>open<\/b>/.test(html), '不得输出原始 b 标签');
  assert.ok(!/<b>source<\/b>/.test(html), '不得输出原始 b 标签');
  assert.ok(!html.includes('alert(4)'), '未渲染的发票备注不得原样泄漏到 HTML');
  assert.ok(!html.includes('alert("order")'), '未渲染的订单备注不得原样泄漏到 HTML');
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt; &amp; &quot;引号&quot;'), '客户字段须转义');
  assert.ok(html.includes('&lt;b&gt;open&lt;/b&gt;'), '状态字段须转义');
  assert.ok(html.includes('&lt;svg/onload=alert(2)&gt;'), '行备注须转义');
  assert.ok(html.includes('&lt;img src=x onerror=alert(5)&gt; / P-XSS'), '物料须转义');
  assert.ok(html.includes('&lt;script&gt;alert(&quot;action&quot;)&lt;/script&gt;'), '动作备注须转义');
  assert.ok(html.includes('&lt;b&gt;source&lt;/b&gt;'), 'meta.source 须转义');
  assertClean(html, 'xss html'); assertClean(md, 'xss md');

  const reportText = fs.readFileSync(path.join(dir, out.jsonPath), 'utf8');
  assertClean(reportText, 'xss json');
  const report = JSON.parse(reportText);
  assert.equal(report.snapshot.synthetic, false);
  assert.equal(report.order.customer, '<img src=x onerror=alert(1)> & "引号"');
  assert.equal(report.order.status, '<b>open</b>');
  assert.equal(report.items[0].note, '<svg/onload=alert(2)>');
  assert.equal(report.items[1].material, '<img src=x onerror=alert(5)>');
  assert.equal(report.actionPlan.actions[0].note, '<script>alert("action")</script>');
  assert.ok(report.actionPlan.actions[0].dataChecks[0].includes('<b>open</b>'));
  assert.equal(report.actionPlan.actions[0].executionStatus, 'notExecuted');
  assert.equal(report.snapshot.source, '<b>source</b>');
  assert.equal(hash(file), before, '输入快照不得被改写');
  assert.deepEqual(out.nextSteps.map((s) => s.code), ['DELIVERIES_NOT_PROVIDED', 'INVOICE_NOT_POSTED', 'INVOICE_AMOUNT_NOT_PROVIDED']);
});


function impactSalesSnapshot() {
  return {
    schemaVersion: 1,
    meta: { id: 'BA-IMP-01', synthetic: true, capturedAt: '2027-01-23T09:00:00+08:00', source: '合成样例：销售订单影响链', asOf: '2027-01-23' },
    stocks: [
      { material: 'M-100', plant: '1000', unrestricted: 12, qualityInspection: 1, blocked: 0, reserved: 4, unit: 'PC' },
      { material: 'M-200', plant: '1000', unrestricted: 3, qualityInspection: 0, blocked: 2, reserved: 0, unit: 'PC' },
    ],
    salesOrders: [{ id: 'SO-IMP', customer: 'C-9', currency: 'CNY', creditBlocked: false, deliveryBlock: false, items: [
      { item: '10', material: 'M-100', plant: '1000', orderQty: 10, unit: 'PC', deliveredQty: 4, invoicedQty: 4 },
      { item: '20', material: 'M-200', plant: '1000', orderQty: 5, unit: 'PC', deliveredQty: 0, invoicedQty: 0 },
    ] }],
    deliveries: [
      { id: 'D-ISSUED', orderId: 'SO-IMP', status: 'goodsIssued', items: [{ item: '10', material: 'M-100', qty: 4 }] },
      { id: 'D-PEND', orderId: 'SO-IMP', status: 'open', items: [{ item: '10', material: 'M-100', qty: 6 }] },
    ],
    invoices: [
      { id: 'INV-A', kind: 'sales', orderId: 'SO-IMP', status: 'posted', amount: 1000, currency: 'CNY', items: [{ material: 'M-100', qty: 4, amount: 1000 }] },
      { id: 'INV-B', kind: 'sales', orderId: 'SO-IMP', status: 'open' },
    ],
    requestedActions: [
      { action: 'post-goods-issue', docId: 'D-ISSUED' },
      { action: 'post-invoice', docId: 'INV-B' },
      { action: 'clear-item', docId: 'INV-A' },
      { action: 'post-goods-receipt', material: 'M-200' },
      { action: 'change-master-data', material: 'M-999' },
    ],
  };
}

test('business-assist：document-impact 销售订单链（订单→交货/发货→开票→应收线索）、单据根解析、影响动作预览与过滤', (t) => {
  const dir = initProject(t);
  const file = writeJson(path.join(dir, 'inputs/impact-sales.json'), impactSalesSnapshot());
  const before = hash(file);
  const res = run(CLI, ['--snapshot', 'inputs/impact-sales.json', '--intent', 'document-impact', '--doc', 'SO-IMP'], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.ok, true); assert.equal(out.intent, 'document-impact'); assert.equal(out.intentLabel, '单据与库存/财务影响预检');
  assert.equal(out.docId, 'SO-IMP'); assert.equal(out.subjectType, 'salesOrder'); assert.equal(out.tone, 'red');
  const rs = out.resultSummary;
  assert.equal(rs.documentCount, 5);
  assert.deepEqual(rs.documentTypes, { salesOrders: 1, purchaseOrders: 0, deliveries: 2, invoices: 2 });
  assert.equal(rs.openItemCount, 4); assert.equal(rs.findingCount, 10);
  assert.deepEqual(rs.findings, { risk: 4, gap: 3, info: 3, high: 1, medium: 3, low: 0 });
  assert.equal(rs.riskCount, 4); assert.equal(rs.gapCount, 3); assert.equal(rs.infoCount, 3); assert.equal(rs.highRiskCount, 1);
  assert.deepEqual(out.findingCodes, ['GOODS_ISSUED_TIMING', 'DELIVERY_NOT_ISSUED', 'INVOICE_NOT_POSTED', 'INVOICE_AMOUNT_NOT_PROVIDED', 'INVOICE_ITEMS_NOT_PROVIDED', 'QUALITY_OR_BLOCKED_STOCK', 'QUALITY_OR_BLOCKED_STOCK', 'STOCK_INSUFFICIENT', 'ACTION_ALREADY_POSTED', 'ACTION_DOC_NOT_PROVIDED']);
  assert.deepEqual(rs.reasonCodes, ['DELIVERY_NOT_ISSUED', 'INVOICE_NOT_POSTED', 'INVOICE_AMOUNT_NOT_PROVIDED', 'INVOICE_ITEMS_NOT_PROVIDED', 'STOCK_INSUFFICIENT', 'ACTION_ALREADY_POSTED', 'ACTION_DOC_NOT_PROVIDED']);
  assert.deepEqual(rs.lines, { total: 2, fulfilled: 0, available: 1, partial: 1, insufficient: 0, unknown: 0 });
  assert.equal(rs.actions.total, 4); assert.equal(rs.actions.notExecuted, 4); assert.equal(rs.actions.approvalRequired, 4);
  assert.equal(out.actionPlan.status, 'preview-only'); assert.equal(out.actionPlan.executed, false); assert.equal(out.actionPlan.total, 4);
  assert.match(out.verdict, /发现 1 项高关注风险线索（风险共 4 项、数据缺口 3 项）/);

  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.deepEqual(report.query, { intent: 'document-impact', intentLabel: '单据与库存/财务影响预检', docId: 'SO-IMP', subjectType: 'salesOrder', subjectLabel: 'SO-IMP', subjectTypeLabel: '销售订单' });
  assert.deepEqual(report.chainRoot, { type: 'salesOrder', id: 'SO-IMP' });
  assert.equal(report.snapshot.sha256, before);
  const byCode = (code) => report.findings.filter((f) => f.code === code);
  const timing = byCode('GOODS_ISSUED_TIMING')[0];
  assert.equal(timing.category, 'info'); assert.equal(timing.severity, 'low'); assert.equal(timing.subject.docId, 'D-ISSUED');
  assert.match(timing.detail, /不推算过账后库存/);
  assert.equal(timing.evidence[0], 'deliveries[D-ISSUED].status = goodsIssued');
  const notPosted = byCode('INVOICE_NOT_POSTED')[0];
  assert.equal(notPosted.subject.docId, 'INV-B'); assert.match(notPosted.detail, /关联发票 INV-B（订单 SO-IMP）快照状态为「未过账」/);
  assert.equal(byCode('INVOICE_AMOUNT_NOT_PROVIDED')[0].subject.docId, 'INV-B'); assert.equal(byCode('INVOICE_AMOUNT_NOT_PROVIDED')[0].severity, 'low');
  assert.equal(byCode('INVOICE_ITEMS_NOT_PROVIDED')[0].subject.docId, 'INV-B');
  assert.equal(byCode('INVOICE_AMOUNT_NOT_PROVIDED').length, 1, '已提供金额的 INV-A 不应报金额缺口');
  assert.equal(byCode('INVOICE_ITEMS_NOT_PROVIDED').length, 1, '已提供 items 的 INV-A 不应报行项目缺口');
  const q = byCode('QUALITY_OR_BLOCKED_STOCK');
  assert.equal(q.length, 2); assert.equal(q[0].subject.item, '10'); assert.match(q[0].detail, /质检库存 1、冻结库存 0/);
  assert.equal(q[1].subject.item, '20'); assert.match(q[1].detail, /质检库存 0、冻结库存 2/);
  const short = byCode('STOCK_INSUFFICIENT')[0];
  assert.equal(short.subject.item, '20'); assert.equal(short.severity, 'high'); assert.equal(short.id, 'BA-008'); assert.match(short.detail, /缺口 2 PC/);
  const summaryKpi = Object.fromEntries(report.kpis.map((k) => [k.label, k.value]));
  assert.equal(summaryKpi['分析意图'], '单据与库存/财务影响预检'); assert.equal(summaryKpi['查询主体'], 'SO-IMP'); assert.equal(summaryKpi['涉及单据'], '5');
  assert.equal(summaryKpi['开放项'], '4'); assert.equal(summaryKpi['数据缺口'], '3'); assert.equal(summaryKpi['风险线索'], '4');
  assert.match(report.kpis[5].note, /高 1 · 中 3 · 低 0/);

  assert.deepEqual(report.documents.map((d) => d.id), ['SO-IMP', 'D-ISSUED', 'D-PEND', 'INV-A', 'INV-B']);
  assert.equal(report.documents[1].statusLabel, '已过账发货');
  assert.equal(report.documents[2].statusLabel, '开放（待处理）');
  assert.equal(report.documents[3].detail, '关联订单 SO-IMP · 金额 1000 CNY');
  assert.equal(report.documents[4].detail, '关联订单 SO-IMP · 金额 金额未提供');
  assert.deepEqual(report.openItems.map((o) => o.kind), ['sales-open-qty', 'sales-open-qty', 'delivery-pending-issue', 'invoice-not-posted']);
  assert.equal(report.openItems[0].qty, 6); assert.equal(report.openItems[1].qty, 5); assert.equal(report.openItems[2].qty, 6); assert.equal(report.openItems[2].docId, 'D-PEND');
  assert.equal(report.openItems[3].docId, 'INV-B'); assert.equal(report.openItems[3].amount, null); assert.equal(report.openItems[3].currency, 'CNY');
  assert.equal(report.stockImpacts.length, 2);
  assert.equal(report.stockImpacts[0].unrestricted, 12); assert.equal(report.stockImpacts[0].qualityInspection, 1); assert.equal(report.stockImpacts[0].reserved, 4); assert.equal(report.stockImpacts[0].candidate, 8);
  assert.equal(report.stockImpacts[1].blocked, 2); assert.equal(report.stockImpacts[1].candidate, 3);
  assert.deepEqual(report.items[0].reasonCodes, ['DELIVERY_NOT_ISSUED']);
  assert.deepEqual(report.items[1].reasonCodes, ['STOCK_INSUFFICIENT']);
  assert.deepEqual(report.nextSteps.map((s) => s.code), ['GOODS_ISSUED_TIMING', 'DELIVERY_NOT_ISSUED', 'INVOICE_NOT_POSTED', 'INVOICE_AMOUNT_NOT_PROVIDED', 'INVOICE_ITEMS_NOT_PROVIDED', 'QUALITY_OR_BLOCKED_STOCK', 'STOCK_INSUFFICIENT', 'ACTION_ALREADY_POSTED', 'ACTION_DOC_NOT_PROVIDED']);

  // 影响链动作预览：仅包含相关动作；全部未执行、需人工审批
  const actions = report.actionPlan.actions;
  assert.equal(actions.length, 4);
  assert.deepEqual(actions.map((a) => a.id), ['ACT-001', 'ACT-002', 'ACT-003', 'ACT-004']);
  assert.deepEqual(actions.map((a) => a.action), ['post-goods-issue', 'post-invoice', 'clear-item', 'post-goods-receipt']);
  assert.deepEqual(actions.map((a) => a.label), ['发货过账', '发票校验/过账', '应收/应付清账', '采购收货过账']);
  for (const a of actions) {
    assert.equal(a.executionStatus, 'notExecuted'); assert.equal(a.approvalRequired, true); assert.equal(a.approvalStatus, 'pending'); assert.equal(a.writeCapability, 'unavailable');
    assert.ok(Array.isArray(a.approvals) && a.approvals.length >= 1);
    assert.ok(a.prerequisites.length >= 1 && a.permissions.length >= 1 && a.dependencies.length >= 1 && a.rollback.length >= 1 && a.readbacks.length >= 1 && a.unverified.length >= 1);
    assert.equal(a.objective.length > 0, true);
  }
  const a1 = actions[0];
  assert.equal(a1.docId, 'D-ISSUED'); assert.equal(a1.docType, 'delivery'); assert.equal(a1.docTypeLabel, '交货单');
  assert.equal(a1.approvals[0], '物流/仓库负责人审批；涉及异常差异时追加财务确认');
  assert.deepEqual(a1.dataChecks, ['关联单据：交货单 D-ISSUED；快照状态：已过账发货', '快照待过账发货数量（行项目未提供状态时按交货单状态推导）：0']);
  assert.equal(a1.unverified.length, 2); assert.match(a1.unverified[0], /未连接 SAP/); assert.ok(a1.unverified[1].includes('未提供物料、工厂或数量'));
  assert.equal(a1.note, null);
  const a2 = actions[1];
  assert.equal(a2.docId, 'INV-B'); assert.equal(a2.qty, null);
  assert.deepEqual(a2.dataChecks, ['关联单据：发票 INV-B；快照状态：未过账', '发票金额：金额未提供']);
  const a3 = actions[2];
  assert.deepEqual(a3.dataChecks, ['关联单据：发票 INV-A；快照状态：已过账', '发票金额：1000 CNY']);
  assert.ok(!a3.rollback.join(' ').includes('undefined'));
  const a4 = actions[3];
  assert.equal(a4.docId, null); assert.equal(a4.material, 'M-200'); assert.deepEqual(a4.dataChecks, []);
  assert.equal(a4.unverified.length, 2);
  assert.ok(a4.unverified[1].includes('未提供关联单据 ID'));
  assert.ok(report.actionPlan.gate.statement.includes('没有业务写入连接器'));
  assert.equal(byCode('ACTION_ALREADY_POSTED')[0].subject.docId, 'D-ISSUED');
  assert.match(byCode('ACTION_ALREADY_POSTED')[0].detail, /动作「发货过账」的目标交货单 D-ISSUED/);
  assert.ok(byCode('ACTION_ALREADY_POSTED')[0].evidence.includes('requestedActions[0]：action=post-goods-issue，docId=D-ISSUED'));
  const missingDoc = byCode('ACTION_DOC_NOT_PROVIDED')[0];
  assert.equal(missingDoc.category, 'gap'); assert.equal(missingDoc.severity, 'low'); assert.equal(missingDoc.subject.material, 'M-200');
  assert.match(missingDoc.detail, /动作「采购收货过账」未提供 docId/);
  assert.ok(missingDoc.evidence[0].includes('requestedActions[3]：action=post-goods-receipt，docId=未提供'));
  assert.ok(!report.findings.some((f) => f.subject.material === 'M-999'), '不相关动作不应进入本次查询的动作预览');

  assert.deepEqual(report.sections.map((s) => s.id), ['conclusions', 'lines', 'stocks', 'documents', 'openItems', 'gaps', 'nextSteps', 'actions', 'actionGate']);
  const sec = (id) => report.sections.find((s) => s.id === id);
  assert.equal(sec('conclusions').rows.length, 10);
  assert.equal(sec('stocks').rows.length, 2);
  assert.equal(sec('documents').rows.length, 5);
  assert.equal(sec('openItems').rows.length, 4);
  assert.equal(sec('gaps').items.length, 3);
  assert.deepEqual(sec('gaps').items.map((i) => i.title.split(' · ')[0]), ['INVOICE_AMOUNT_NOT_PROVIDED', 'INVOICE_ITEMS_NOT_PROVIDED', 'ACTION_DOC_NOT_PROVIDED']);
  const actionSection = sec('actions');
  assert.equal(actionSection.items.length, 4);
  assert.equal(actionSection.items[0].title, 'ACT-001 · 发货过账');
  assert.equal(actionSection.items[0].badge, '未执行 · 需人工审批'); assert.equal(actionSection.items[0].tone, 'amber');
  assert.equal(actionSection.items[0].body, '对已拣配的交货单执行发货过账（仅预览，不执行）');
  assert.equal(actionSection.items[0].bullets[0], '审批要求：物流/仓库负责人审批；涉及异常差异时追加财务确认');
  assert.ok(actionSection.items[0].bullets.includes('数据核对：关联单据：交货单 D-ISSUED；快照状态：已过账发货'));
  for (const prefix of ['前置条件：', '所需权限：', '依赖关系：', '回滚要点：', '验证读回：', '未验证项：']) {
    assert.ok(actionSection.items[0].bullets.some((b) => b.startsWith(prefix)), '缺少动作要点前缀 ' + prefix);
  }
  assert.deepEqual(actionSection.items[0].meta, [{ label: '关联单据', value: 'D-ISSUED · 交货单' }]);
  assert.deepEqual(actionSection.items[3].meta, [{ label: '物料', value: 'M-200' }]);
  assert.equal(actionSection.items[3].bullets[0], '审批要求：仓库/收货负责人审批；差异收货需采购确认');

  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  const md = fs.readFileSync(path.join(dir, out.markdownPath), 'utf8');
  assert.match(html, /<header class="hero hero-red">/);
  assert.match(html, /合成样例数据，仅用于功能验证/);
  assert.match(html, /ACTION_ALREADY_POSTED/); assert.match(html, /未执行 · 需人工审批/); assert.match(html, /前置条件：/); assert.match(html, /回滚要点：/); assert.match(html, /验证读回：/); assert.match(html, /未验证项：/);
  assert.match(md, /### \[未执行 · 需人工审批\] ACT-001 · 发货过账/);
  assert.match(md, /- 回滚要点：/);
  assertClean(html, 'impact html'); assertClean(md, 'impact md');
  assert.equal(hash(file), before, '输入快照不得被改写');

  // 以交货单为根：解析到同一销售订单链，主体类型为交货单
  const res2 = run(CLI, ['--snapshot', 'inputs/impact-sales.json', '--intent', 'document-impact', '--doc', 'D-PEND'], dir);
  assert.equal(res2.status, 0, res2.stderr);
  const out2 = JSON.parse(res2.stdout);
  assert.equal(out2.subjectType, 'delivery'); assert.equal(out2.docId, 'D-PEND'); assert.equal(out2.tone, 'red');
  assert.deepEqual(out2.findingCodes, out.findingCodes);
  assert.equal(out2.resultSummary.documentCount, 5); assert.equal(out2.actionPlan.total, 4);
  const report2 = JSON.parse(fs.readFileSync(path.join(dir, out2.jsonPath), 'utf8'));
  assert.equal(report2.query.subjectTypeLabel, '交货单'); assert.equal(report2.query.subjectLabel, 'D-PEND');
  assert.deepEqual(report2.chainRoot, { type: 'delivery', id: 'D-PEND' });
  assert.equal(report2.order.id, 'SO-IMP');

  // 以发票为根：同样解析到所属销售订单链；动作预览一致
  const res3 = run(CLI, ['--snapshot', 'inputs/impact-sales.json', '--intent', 'document-impact', '--doc', 'INV-B'], dir);
  assert.equal(res3.status, 0, res3.stderr);
  const out3 = JSON.parse(res3.stdout);
  assert.equal(out3.subjectType, 'invoice'); assert.equal(out3.docId, 'INV-B');
  assert.deepEqual(out3.findingCodes, out.findingCodes);
  const report3 = JSON.parse(fs.readFileSync(path.join(dir, out3.jsonPath), 'utf8'));
  assert.equal(report3.query.subjectTypeLabel, '发票'); assert.deepEqual(report3.chainRoot, { type: 'invoice', id: 'INV-B' });
  assert.equal(report3.documents.length, 5);
  assert.equal(hash(file), before, '多次运行不得改写输入快照');
});


function impactMaterialSnapshot() {
  return {
    schemaVersion: 1,
    meta: { id: 'BA-IMP-02', synthetic: true, capturedAt: '2027-01-24T09:00:00+08:00', source: '合成样例：采购与物料影响链', asOf: '2027-01-20' },
    stocks: [
      { material: 'M-100', plant: '1000', unrestricted: 20, qualityInspection: 2, blocked: 0, reserved: 6, unit: 'PC' },
      { material: 'M-100', plant: '2000', unrestricted: 4, qualityInspection: 0, blocked: 0, reserved: 0, unit: 'PC' },
    ],
    salesOrders: [
      { id: 'SO-M1', customer: 'C-M', currency: 'CNY', creditBlocked: false, deliveryBlock: false, items: [{ item: '10', material: 'M-100', plant: '1000', orderQty: 9, unit: 'PC', deliveredQty: 4 }] },
      { id: 'SO-M2', customer: 'C-M', currency: 'CNY', creditBlocked: false, deliveryBlock: false, items: [
        { item: '10', material: 'M-100', plant: '1000', orderQty: 8, unit: 'PC', deliveredQty: 0, openQty: 8 },
        { item: '20', material: 'M-999', plant: '1000', orderQty: 1, unit: 'PC', deliveredQty: 0 },
      ] },
    ],
    purchaseOrders: [{ id: 'PO-M1', vendor: 'V-M', currency: 'CNY', items: [{ item: '10', material: 'M-100', plant: '1000', orderQty: 50, unit: 'PC', receivedQty: 20, invoicedQty: 10, deliveryDate: '2027-01-10' }] }],
    deliveries: [{ id: 'D-M1', orderId: 'SO-M1', status: 'open', items: [{ item: '10', material: 'M-100', qty: 5 }] }],
    invoices: [
      { id: 'INV-SM', kind: 'sales', orderId: 'SO-M1', status: 'posted', amount: 500, currency: 'CNY', items: [{ material: 'M-100', qty: 4, amount: 500 }] },
      { id: 'INV-PM', kind: 'purchase', orderId: 'PO-M1', status: 'open', items: [{ material: 'M-100', qty: 10 }] },
    ],
  };
}

test('business-assist：document-impact 采购订单根与发票根，以及按物料查询（跨单据链、多工厂库存、未交需求比较）', (t) => {
  const dir = initProject(t);
  const file = writeJson(path.join(dir, 'inputs/impact-material.json'), impactMaterialSnapshot());
  const before = hash(file);

  // ---- 物料根 M-100 ----
  const res = run(CLI, ['--snapshot', 'inputs/impact-material.json', '--intent', 'document-impact', '--doc', 'M-100'], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.ok, true); assert.equal(out.intent, 'document-impact'); assert.equal(out.docId, 'M-100');
  assert.equal(out.subjectType, 'material'); assert.equal(out.tone, 'amber');
  const rs = out.resultSummary;
  assert.equal(rs.documentCount, 6);
  assert.deepEqual(rs.documentTypes, { salesOrders: 2, purchaseOrders: 1, deliveries: 1, invoices: 2 });
  assert.equal(rs.openItemCount, 5); assert.equal(rs.findingCount, 6);
  assert.deepEqual(rs.findings, { risk: 4, gap: 1, info: 1, high: 0, medium: 3, low: 1 });
  assert.equal(rs.riskCount, 4); assert.equal(rs.gapCount, 1); assert.equal(rs.infoCount, 1);
  assert.equal(rs.lines, undefined, '物料查询不输出按订单行结论');
  assert.deepEqual(out.findingCodes, ['RECEIVED_NOT_INVOICED', 'OVERDUE_UNRECEIVED', 'DELIVERY_NOT_ISSUED', 'QUALITY_OR_BLOCKED_STOCK', 'INVOICE_NOT_POSTED', 'INVOICE_AMOUNT_NOT_PROVIDED']);
  assert.deepEqual(rs.reasonCodes, ['RECEIVED_NOT_INVOICED', 'OVERDUE_UNRECEIVED', 'DELIVERY_NOT_ISSUED', 'INVOICE_NOT_POSTED', 'INVOICE_AMOUNT_NOT_PROVIDED']);
  assert.deepEqual(out.nextSteps.map((s) => s.code), out.findingCodes);
  assert.match(out.verdict, /未发现高关注风险线索，但存在风险线索 4 项、数据缺口 1 项/);
  assert.equal(out.actionPlan.total, 0);

  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.material, 'M-100');
  assert.equal(report.order, undefined); assert.equal(report.purchaseOrder, undefined);
  assert.equal(report.chainRoot, null);
  assert.deepEqual(report.query, { intent: 'document-impact', intentLabel: '单据与库存/财务影响预检', docId: 'M-100', subjectType: 'material', subjectLabel: 'M-100', subjectTypeLabel: '物料' });
  assert.equal(report.snapshot.sha256, before);

  const byCode = (code) => report.findings.filter((f) => f.code === code);
  const receivedNotInvoiced = byCode('RECEIVED_NOT_INVOICED')[0];
  assert.equal(receivedNotInvoiced.category, 'risk'); assert.equal(receivedNotInvoiced.severity, 'low');
  assert.equal(receivedNotInvoiced.subject.docId, 'PO-M1'); assert.equal(receivedNotInvoiced.subject.item, '10');
  assert.match(receivedNotInvoiced.detail, /invoicedQty=10 小于 receivedQty=20（差 10 PC）/);
  const overdue = byCode('OVERDUE_UNRECEIVED')[0];
  assert.equal(overdue.severity, 'medium'); assert.match(overdue.detail, /逾期 10 天/); assert.match(overdue.detail, /未收数量 30 PC/);
  const notIssued = byCode('DELIVERY_NOT_ISSUED')[0];
  assert.equal(notIssued.subject.docId, 'D-M1'); assert.equal(notIssued.subject.material, 'M-100');
  assert.match(notIssued.detail, /待发货数量合计 5 PC/);
  assert.ok(notIssued.detail.includes('销售订单 SO-M1 的关联交货单 D-M1'));
  const quality = byCode('QUALITY_OR_BLOCKED_STOCK')[0];
  assert.equal(quality.category, 'info'); assert.deepEqual(quality.subject, { docId: null, item: null, material: 'M-100', plant: '1000' });
  assert.match(quality.detail, /质检库存 2、冻结库存 0/);
  assert.ok(quality.evidence[0].includes('stocks[0]') && quality.evidence[0].includes('非限制 20 − 已预留 6 = 可交付量候选 14'));
  assert.equal(byCode('INVOICE_NOT_POSTED')[0].subject.docId, 'INV-PM'); assert.match(byCode('INVOICE_NOT_POSTED')[0].detail, /「未过账」/);
  assert.equal(byCode('INVOICE_AMOUNT_NOT_PROVIDED')[0].subject.docId, 'INV-PM'); assert.equal(byCode('INVOICE_AMOUNT_NOT_PROVIDED')[0].severity, 'low');
  assert.equal(byCode('OPEN_QTY_MISMATCH').length, 0);
  assert.equal(byCode('STOCK_INSUFFICIENT').length, 0, '未交需求 13 不超过候选 14，不应报不足');

  assert.equal(report.stockImpacts.length, 2);
  const s1000 = report.stockImpacts[0];
  assert.equal(s1000.plant, '1000'); assert.equal(s1000.candidate, 14); assert.equal(s1000.qualityInspection, 2); assert.equal(s1000.reserved, 6);
  assert.equal(s1000.openSalesDemand, 13); assert.equal(s1000.openSalesUnknownLines, 0); assert.equal(s1000.openPurchaseQty, 30);
  const s2000 = report.stockImpacts[1];
  assert.equal(s2000.plant, '2000'); assert.equal(s2000.candidate, 4); assert.equal(s2000.openSalesDemand, 0); assert.equal(s2000.openSalesUnknownLines, 0); assert.equal(s2000.openPurchaseQty, 0);

  assert.deepEqual(report.openItems.map((o) => o.kind), ['sales-open-qty', 'sales-open-qty', 'purchase-unreceived', 'delivery-pending-issue', 'invoice-not-posted']);
  assert.deepEqual(report.openItems.slice(0, 2).map((o) => [o.docId, o.qty]), [['SO-M1', 5], ['SO-M2', 8]]);
  assert.equal(report.openItems[2].qty, 30); assert.equal(report.openItems[3].qty, 5); assert.equal(report.openItems[4].docId, 'INV-PM');
  assert.deepEqual(report.documents.map((d) => d.id), ['SO-M1', 'SO-M2', 'PO-M1', 'D-M1', 'INV-SM', 'INV-PM']);
  assert.deepEqual(report.documents.map((d) => d.type), ['salesOrder', 'salesOrder', 'purchaseOrder', 'delivery', 'invoice', 'invoice']);
  assert.equal(report.documents[1].detail, '客户 C-M · 2 行 · 可计算未交合计 9 PC；未交无法计算 0 行');
  assert.equal(report.documents[2].detail, '供应商 V-M · 1 行 · 可计算已收合计 20 PC；未收清或无法判断 1 行');
  assert.equal(report.documents[4].detail, '关联订单 SO-M1 · 金额 500 CNY');
  assert.equal(report.documents[5].detail, '关联订单 PO-M1 · 金额 金额未提供');

  assert.deepEqual(report.sections.map((s) => s.id), ['conclusions', 'stocks', 'documents', 'openItems', 'gaps', 'nextSteps', 'actions', 'actionGate']);
  const sec = (id) => report.sections.find((s) => s.id === id);
  const stocks = sec('stocks');
  assert.equal(stocks.rows.length, 2);
  assert.deepEqual(stocks.rows[0].slice(0, 7), [{ text: 'M-100', mono: true }, { text: '1000', mono: true }, '20 PC', '2 PC', '0 PC', '6 PC', '14 PC']);
  assert.equal(stocks.rows[0][7], '销售未交需求（可计算行）13 PC · 未提供未交行数 0 · 未收采购数量 30 PC；质检/冻结库存未计入候选');
  assert.deepEqual(stocks.rows[1].slice(0, 7), [{ text: 'M-100', mono: true }, { text: '2000', mono: true }, '4 PC', '0 PC', '0 PC', '0 PC', '4 PC']);
  assert.equal(stocks.rows[1][7], '—');
  const kpi = Object.fromEntries(report.kpis.map((k) => [k.label, k.value]));
  assert.equal(kpi['分析意图'], '单据与库存/财务影响预检'); assert.equal(kpi['查询主体'], 'M-100'); assert.equal(kpi['涉及单据'], '6'); assert.equal(kpi['开放项'], '5'); assert.equal(kpi['数据缺口'], '1'); assert.equal(kpi['风险线索'], '4');
  assert.equal(sec('gaps').items.length, 1); assert.equal(sec('gaps').items[0].title, 'INVOICE_AMOUNT_NOT_PROVIDED · 发票金额未提供');
  assert.equal(sec('actions').items.length, 0);
  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  const md = fs.readFileSync(path.join(dir, out.markdownPath), 'utf8');
  assert.match(html, /<header class="hero hero-amber">/);
  assert.match(html, /SO-M1/); assert.match(html, /SO-M2/); assert.match(html, /D-M1/); assert.match(html, /INV-PM/); assert.match(html, /PO-M1/);
  assert.match(html, /销售未交需求（可计算行）13 PC/); assert.match(html, /质检\/冻结库存未计入候选/);
  assertClean(html, 'material html'); assertClean(md, 'material md');
  assert.equal(hash(file), before);

  // 物料号匹配忽略大小写
  const resLower = run(CLI, ['--snapshot', 'inputs/impact-material.json', '--intent', 'document-impact', '--doc', 'm-100'], dir);
  assert.equal(resLower.status, 0, resLower.stderr);
  const outLower = JSON.parse(resLower.stdout);
  assert.equal(outLower.subjectType, 'material'); assert.equal(outLower.docId, 'm-100'); assert.deepEqual(outLower.findingCodes, out.findingCodes);
  const reportLower = JSON.parse(fs.readFileSync(path.join(dir, outLower.jsonPath), 'utf8'));
  assert.equal(reportLower.material, 'm-100'); assert.equal(reportLower.resultSummary.documentCount, 6); assert.equal(reportLower.stockImpacts[0].candidate, 14);

  // ---- 采购订单根 PO-M1：采购订单→收货→发票校验→应付线索 + 库存快照 ----
  const resPo = run(CLI, ['--snapshot', 'inputs/impact-material.json', '--intent', 'document-impact', '--doc', 'PO-M1'], dir);
  assert.equal(resPo.status, 0, resPo.stderr);
  const outPo = JSON.parse(resPo.stdout);
  assert.equal(outPo.subjectType, 'purchaseOrder'); assert.equal(outPo.docId, 'PO-M1'); assert.equal(outPo.tone, 'amber');
  assert.deepEqual(outPo.findingCodes, ['RECEIVED_NOT_INVOICED', 'OVERDUE_UNRECEIVED', 'INVOICE_NOT_POSTED', 'INVOICE_AMOUNT_NOT_PROVIDED']);
  assert.deepEqual(outPo.resultSummary.findings, { risk: 3, gap: 1, info: 0, high: 0, medium: 2, low: 1 });
  assert.deepEqual(outPo.resultSummary.lines, { total: 1, received: 0, open: 1, unknown: 0 });
  assert.equal(outPo.resultSummary.documentCount, 2); assert.equal(outPo.resultSummary.openItemCount, 2);
  assert.deepEqual(outPo.resultSummary.documentTypes, { salesOrders: 0, purchaseOrders: 1, deliveries: 0, invoices: 1 });
  const reportPo = JSON.parse(fs.readFileSync(path.join(dir, outPo.jsonPath), 'utf8'));
  assert.deepEqual(reportPo.chainRoot, { type: 'purchaseOrder', id: 'PO-M1' });
  assert.equal(reportPo.purchaseOrder.vendor, 'V-M');
  assert.equal(reportPo.items.length, 1); assert.equal(reportPo.items[0].status, 'open'); assert.equal(reportPo.items[0].unreceivedQty, 30);
  assert.deepEqual(reportPo.items[0].reasonCodes, ['OVERDUE_UNRECEIVED', 'RECEIVED_NOT_INVOICED']);
  assert.equal(reportPo.stockImpacts.length, 1); assert.equal(reportPo.stockImpacts[0].provided, true); assert.equal(reportPo.stockImpacts[0].candidate, 14);
  assert.equal(reportPo.stockImpacts[0].openSalesDemand, undefined, '采购根只展示库存快照，不推算未交需求');
  assert.equal(reportPo.stockImpacts[0].reserved, 6);
  const poSec = (id) => reportPo.sections.find((s) => s.id === id);
  assert.deepEqual(reportPo.sections.map((s) => s.id), ['conclusions', 'lines', 'stocks', 'documents', 'openItems', 'gaps', 'nextSteps', 'actions', 'actionGate']);
  assert.equal(poSec('stocks').rows.length, 1);
  assert.equal(poSec('stocks').rows[0][7], '质检/冻结库存未计入候选');
  assert.equal(poSec('lines').rows[0][6].badge, '未收清');
  assert.match(poSec('lines').rows[0][7], /未收清且已过交货日期/);
  assert.deepEqual(reportPo.documents.map((d) => d.id), ['PO-M1', 'INV-PM']);
  const poHtml = fs.readFileSync(path.join(dir, outPo.htmlPath), 'utf8');
  assert.match(poHtml, /单据与库存\/财务影响预检/); assert.match(poHtml, /PO-M1/); assert.match(poHtml, /INV-PM/); assertClean(poHtml, 'po root html');

  // ---- 发票根 INV-PM：解析到所属采购订单链 ----
  const resInv = run(CLI, ['--snapshot', 'inputs/impact-material.json', '--intent', 'document-impact', '--doc', 'INV-PM'], dir);
  assert.equal(resInv.status, 0, resInv.stderr);
  const outInv = JSON.parse(resInv.stdout);
  assert.equal(outInv.subjectType, 'invoice'); assert.equal(outInv.docId, 'INV-PM');
  assert.deepEqual(outInv.findingCodes, outPo.findingCodes);
  assert.equal(outInv.resultSummary.documentCount, 2);
  const reportInv = JSON.parse(fs.readFileSync(path.join(dir, outInv.jsonPath), 'utf8'));
  assert.deepEqual(reportInv.chainRoot, { type: 'invoice', id: 'INV-PM' });
  assert.equal(reportInv.query.subjectTypeLabel, '发票');
  assert.equal(reportInv.purchaseOrder.id, 'PO-M1');
  assert.equal(hash(file), before, '输入快照不得被改写');
});


function actionPlanSnapshot() {
  return {
    schemaVersion: 1,
    meta: { id: 'BA-ACT-01', synthetic: true, capturedAt: '2027-01-25T09:00:00+08:00', source: '合成样例：动作计划与写入门禁', asOf: '2027-01-25' },
    salesOrders: [{ id: 'SO-A', customer: 'C-A', currency: 'CNY', creditBlocked: false, deliveryBlock: false, items: [{ item: '10', material: 'M-A', plant: '1000', orderQty: 10, unit: 'PC', deliveredQty: 4 }] }],
    purchaseOrders: [{ id: 'PO-A', vendor: 'V-A', currency: 'CNY', items: [{ item: '10', material: 'M-B', plant: '1000', orderQty: 8, unit: 'PC', receivedQty: 8, invoicedQty: 8, deliveryDate: '2027-01-10' }] }],
    deliveries: [{ id: 'D-A', orderId: 'SO-A', status: 'goodsIssued', items: [{ item: '10', material: 'M-A', qty: 4 }] }],
    invoices: [{ id: 'INV-A', kind: 'sales', orderId: 'SO-A', status: 'posted', amount: 400, currency: 'CNY', items: [{ material: 'M-A', qty: 4, amount: 400 }] }],
    requestedActions: [
      { action: 'create-delivery', docId: 'SO-A', material: 'M-A', qty: 6, unit: 'PC', note: '合成动作备注' },
      { action: 'post-goods-issue', docId: 'D-A' },
      { action: 'post-goods-receipt', docId: 'PO-A' },
      { action: 'post-invoice', docId: 'INV-A' },
      { action: 'clear-item' },
      { action: 'release-block', docId: 'SO-A', material: 'M-A' },
      { action: 'change-master-data', material: 'M-A', note: '主数据变更预览' },
      { action: 'post-goods-issue', docId: 'SO-A' },
    ],
  };
}

test('business-assist：action-plan 动作预览与写入门禁（前置条件/权限/审批/依赖/回滚/读回/未验证、全未执行、已过账与类型不匹配、缺 docId）', (t) => {
  const dir = initProject(t);
  const file = writeJson(path.join(dir, 'inputs/actions.json'), actionPlanSnapshot());
  const before = hash(file);
  const res = run(CLI, ['--snapshot', 'inputs/actions.json', '--intent', 'action-plan'], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.ok, true); assert.equal(out.intent, 'action-plan'); assert.equal(out.intentLabel, '动作计划与写入门禁预览');
  assert.equal(out.docId, null); assert.equal(out.subjectType, 'actionPlan'); assert.equal(out.tone, 'amber');
  const rs = out.resultSummary;
  assert.equal(rs.documentCount, 4);
  assert.deepEqual(rs.documentTypes, { salesOrders: 1, purchaseOrders: 1, deliveries: 1, invoices: 1 });
  assert.equal(rs.openItemCount, 8); assert.equal(rs.findingCount, 5);
  assert.deepEqual(rs.findings, { risk: 4, gap: 1, info: 0, high: 0, medium: 4, low: 0 });
  assert.equal(rs.riskCount, 4); assert.equal(rs.gapCount, 1); assert.equal(rs.infoCount, 0);
  assert.equal(rs.lines, undefined);
  assert.deepEqual(rs.actions, { total: 8, notExecuted: 8, approvalRequired: 8 });
  assert.deepEqual(out.findingCodes, ['ACTION_ALREADY_POSTED', 'ACTION_ALREADY_POSTED', 'ACTION_ALREADY_POSTED', 'ACTION_DOC_NOT_PROVIDED', 'ACTION_DOC_TYPE_MISMATCH']);
  assert.deepEqual(rs.reasonCodes, ['ACTIONS_NOT_EXECUTED', 'ACTION_ALREADY_POSTED', 'ACTION_DOC_NOT_PROVIDED', 'ACTION_DOC_TYPE_MISMATCH']);
  assert.deepEqual(out.nextSteps.map((s) => s.code), ['actionGate', 'ACTION_ALREADY_POSTED', 'ACTION_DOC_NOT_PROVIDED', 'ACTION_DOC_TYPE_MISMATCH']);
  assert.match(out.nextSteps[0].text, /本基线不具备业务写入能力/);
  assert.match(out.verdict, /已生成 8 项动作预览（全部未执行、需人工审批）/);
  assert.match(out.verdict, /另有风险线索 4 项、数据缺口 1 项需先处理/);
  assert.doesNotMatch(out.verdict, /\{/);
  assert.equal(out.actionPlan.status, 'preview-only'); assert.equal(out.actionPlan.executed, false); assert.equal(out.actionPlan.approvalRequired, true); assert.equal(out.actionPlan.total, 8);

  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.intent, 'action-plan'); assert.equal(report.docId, null);
  assert.deepEqual(report.query, { intent: 'action-plan', intentLabel: '动作计划与写入门禁预览', docId: null, subjectType: 'actionPlan', subjectLabel: '动作计划', subjectTypeLabel: '动作计划' });
  assert.equal(report.chainRoot, null);
  assert.equal(report.items.length, 0); assert.equal(report.stockImpacts.length, 0);
  assert.equal(report.order, undefined); assert.equal(report.purchaseOrder, undefined); assert.equal(report.material, undefined);
  assert.equal(report.snapshot.sha256, before);

  const plan = report.actionPlan;
  assert.equal(plan.status, 'preview-only'); assert.equal(plan.executed, false); assert.equal(plan.writeCapability, 'unavailable');
  assert.equal(plan.approvalRequired, true); assert.equal(plan.approvalStatus, 'pending');
  assert.deepEqual({ allowExecution: plan.gate.allowExecution, writeConnector: plan.gate.writeConnector, writeBinding: plan.gate.writeBinding, executionConfirmation: plan.gate.executionConfirmation, refusalCode: plan.gate.refusalCode }, { allowExecution: false, writeConnector: 'unavailable', writeBinding: 'unavailable', executionConfirmation: 'absent', refusalCode: 'WRITE_CAPABILITY_UNAVAILABLE' });
  assert.match(plan.gate.statement, /没有业务写入连接器\/绑定与执行确认/);
  assert.match(plan.gate.refusalMessage, /--execute/);
  const actions = plan.actions;
  assert.equal(actions.length, 8);
  assert.deepEqual(actions.map((a) => a.id), ['ACT-001', 'ACT-002', 'ACT-003', 'ACT-004', 'ACT-005', 'ACT-006', 'ACT-007', 'ACT-008']);
  assert.deepEqual(actions.map((a) => a.action), ['create-delivery', 'post-goods-issue', 'post-goods-receipt', 'post-invoice', 'clear-item', 'release-block', 'change-master-data', 'post-goods-issue']);
  assert.deepEqual(actions.map((a) => a.label), ['创建销售交货单', '发货过账', '采购收货过账', '发票校验/过账', '应收/应付清账', '解除订单信用/交货冻结', '修改业务主数据', '发货过账']);
  for (const a of actions) {
    assert.equal(a.executionStatus, 'notExecuted');
    assert.equal(a.approvalRequired, true);
    assert.equal(a.approvalStatus, 'pending');
    assert.equal(a.writeCapability, 'unavailable');
    assert.ok(typeof a.objective === 'string' && a.objective.length > 10);
    assert.equal(a.approvals.length, 1); assert.ok(a.approvals[0].length > 4);
    for (const field of ['prerequisites', 'permissions', 'dependencies', 'rollback', 'readbacks', 'unverified']) {
      assert.ok(Array.isArray(a[field]) && a[field].length >= 1, a.id + ' 缺少 ' + field);
      for (const text of a[field]) assert.ok(typeof text === 'string' && text.length > 3);
    }
  }
  const a1 = actions[0];
  assert.equal(a1.docId, 'SO-A'); assert.equal(a1.docType, 'salesOrder'); assert.equal(a1.docTypeLabel, '销售订单');
  assert.equal(a1.material, 'M-A'); assert.equal(a1.qty, 6); assert.equal(a1.unit, 'PC'); assert.equal(a1.note, '合成动作备注');
  assert.deepEqual(a1.dataChecks, ['关联单据：销售订单 SO-A；快照状态：未提供', '快照可计算未交合计：6 PC；未交无法计算行数：0']);
  assert.equal(a1.unverified.length, 1);
  assert.deepEqual(a1.approvals, ['销售负责人与物流负责人书面审批']);
  assert.ok(a1.prerequisites[0].includes('销售订单未交数量'));
  assert.ok(a1.permissions[0].includes('VL01N'));
  assert.ok(a1.dependencies.some((d) => d.includes('post-goods-issue')));
  assert.ok(a1.rollback.length >= 2 && a1.readbacks.length >= 2);
  const a2 = actions[1];
  assert.deepEqual(a2.dataChecks, ['关联单据：交货单 D-A；快照状态：已过账发货', '快照待过账发货数量（行项目未提供状态时按交货单状态推导）：0']);
  const a3 = actions[2];
  assert.deepEqual(a3.dataChecks, ['关联单据：采购订单 PO-A；快照状态：未提供', '快照可计算未收合计：0 PC；未收无法计算行数：0']);
  const a4 = actions[3];
  assert.deepEqual(a4.dataChecks, ['关联单据：发票 INV-A；快照状态：已过账', '发票金额：400 CNY']);
  const a5 = actions[4];
  assert.equal(a5.docId, null); assert.equal(a5.docType, null); assert.deepEqual(a5.dataChecks, []); assert.equal(a5.unverified.length, 3);
  assert.ok(a5.unverified.some((u) => u.includes('未提供关联单据 ID')));
  assert.ok(a5.unverified.some((u) => u.includes('未提供物料、工厂或数量')));
  const a6 = actions[5];
  assert.deepEqual(a6.dataChecks, ['关联单据：销售订单 SO-A；快照状态：未提供', '快照可计算未交合计：6 PC；未交无法计算行数：0']);
  assert.equal(a6.material, 'M-A');
  const a7 = actions[6];
  assert.equal(a7.docId, null); assert.deepEqual(a7.dataChecks, []); assert.equal(a7.unverified.length, 1);
  assert.equal(a7.note, '主数据变更预览'); assert.equal(a7.label, '修改业务主数据');
  const a8 = actions[7];
  assert.equal(a8.docId, 'SO-A'); assert.equal(a8.docType, 'salesOrder');
  assert.equal(a8.dataChecks.length, 2);

  const byCode = (code) => report.findings.filter((f) => f.code === code);
  const already = byCode('ACTION_ALREADY_POSTED');
  assert.equal(already.length, 3);
  assert.deepEqual(already.map((f) => f.subject.docId), ['D-A', 'PO-A', 'INV-A']);
  assert.equal(already[0].severity, 'medium'); assert.equal(already[0].category, 'risk');
  assert.match(already[0].detail, /动作「发货过账」的目标交货单 D-A/); assert.match(already[1].detail, /目标采购订单 PO-A/); assert.match(already[2].detail, /目标发票 INV-A/);
  assert.ok(already[0].evidence.includes('requestedActions[1]：action=post-goods-issue，docId=D-A'));
  assert.ok(already[1].evidence.some((e) => e.includes('purchaseOrders[PO-A] 所有行 receivedQty ≥ orderQty')));
  assert.ok(already[2].evidence.includes('invoices[INV-A].status = posted'));
  const noDoc = byCode('ACTION_DOC_NOT_PROVIDED')[0];
  assert.equal(noDoc.category, 'gap'); assert.equal(noDoc.severity, 'low'); assert.match(noDoc.detail, /动作「应收\/应付清账」未提供 docId/);
  assert.ok(noDoc.evidence[0].includes('requestedActions[4]：action=clear-item，docId=未提供'));
  const mismatch = byCode('ACTION_DOC_TYPE_MISMATCH')[0];
  assert.equal(mismatch.category, 'risk'); assert.equal(mismatch.severity, 'medium');
  assert.match(mismatch.detail, /动作「发货过账」需要关联交货单，但 docId SO-A 在快照中是销售订单/);
  assert.ok(mismatch.evidence.includes('requestedActions[7].docId 指向 salesOrder 单据 SO-A'));

  assert.deepEqual(report.documents.map((d) => d.id), ['SO-A', 'D-A', 'PO-A', 'INV-A']);
  assert.equal(report.documents[0].detail, '客户 C-A · 1 行 · 可计算未交合计 6 PC；未交无法计算 0 行');
  assert.equal(report.documents[2].detail, '供应商 V-A · 1 行 · 可计算已收合计 8 PC；未收清或无法判断 0 行');
  assert.equal(report.openItems.length, 8);
  assert.ok(report.openItems.every((o) => o.kind === 'action-preview'));
  assert.deepEqual(report.openItems.map((o) => o.docId), ['SO-A', 'D-A', 'PO-A', 'INV-A', null, 'SO-A', null, 'SO-A']);
  assert.equal(report.openItems[0].action, 'create-delivery'); assert.equal(report.openItems[0].qty, 6); assert.equal(report.openItems[0].unit, 'PC');
  assert.equal(report.openItems[0].detail, '动作 ACT-001 · 创建销售交货单：仅预览，未执行，需人工审批');

  assert.deepEqual(report.sections.map((s) => s.id), ['conclusions', 'documents', 'openItems', 'gaps', 'nextSteps', 'actions', 'actionGate']);
  const sec = (id) => report.sections.find((s) => s.id === id);
  assert.equal(sec('conclusions').rows.length, 5);
  assert.equal(sec('documents').rows.length, 4);
  assert.equal(sec('openItems').rows.length, 8);
  assert.equal(sec('openItems').rows[0][0], '动作预览（未执行）'); assert.equal(sec('openItems').rows[0][3], '6 PC');
  assert.equal(sec('gaps').items.length, 1); assert.equal(sec('gaps').items[0].title, 'ACTION_DOC_NOT_PROVIDED · 动作缺少关联单据');
  assert.equal(sec('nextSteps').paragraphs.length, 4);
  assert.match(sec('nextSteps').paragraphs[0], /^1\. 本基线不具备业务写入能力/);
  const actionList = sec('actions');
  assert.equal(actionList.items.length, 8);
  assert.equal(actionList.items[0].title, 'ACT-001 · 创建销售交货单');
  assert.equal(actionList.items[0].badge, '未执行 · 需人工审批'); assert.equal(actionList.items[0].tone, 'amber');
  assert.equal(actionList.items[0].body, '为销售订单创建交货单（仅预览，不执行）');
  assert.deepEqual(actionList.items[0].meta, [{ label: '关联单据', value: 'SO-A · 销售订单' }, { label: '物料', value: 'M-A' }, { label: '数量', value: '6 PC' }, { label: '备注', value: '合成动作备注' }]);
  assert.ok(actionList.items[0].bullets.includes('前置条件：销售订单未交数量、交期与可用库存已在 SAP 中核实'));
  assert.ok(actionList.items[4].bullets.some((b) => b === '未验证项：未提供关联单据 ID，无法核对单据状态与前置条件。'));
  assert.equal(actionList.items[4].body, '将已过账发票与收款/付款凭证进行清账（仅预览，不执行）');
  assert.equal(actionList.items[6].title, 'ACT-007 · 修改业务主数据');
  assert.deepEqual(actionList.items[6].meta, [{ label: '物料', value: 'M-A' }, { label: '备注', value: '主数据变更预览' }]);

  const kpi = Object.fromEntries(report.kpis.map((k) => [k.label, k.value]));
  assert.equal(kpi['分析意图'], '动作计划与写入门禁预览'); assert.equal(kpi['查询主体'], '动作计划'); assert.equal(kpi['涉及单据'], '4');
  assert.equal(kpi['开放项'], '8'); assert.equal(kpi['数据缺口'], '1'); assert.equal(kpi['风险线索'], '4');
  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  const md = fs.readFileSync(path.join(dir, out.markdownPath), 'utf8');
  assert.match(html, /<header class="hero hero-amber">/);
  assert.match(html, /合成样例数据，仅用于功能验证/);
  assert.match(html, /未执行 · 需人工审批/); assert.match(html, /WRITE_CAPABILITY_UNAVAILABLE/); assert.match(html, /ACTION_ALREADY_POSTED/);
  assert.match(html, /审批要求：销售负责人与物流负责人书面审批/); assert.match(html, /回滚要点：/); assert.match(html, /验证读回：/);
  assert.match(md, /### \[未执行 · 需人工审批\] ACT-001 · 创建销售交货单/);
  assertClean(html, 'action html'); assertClean(md, 'action md'); assertClean(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'), 'action json');
  assert.equal(hash(file), before, '输入快照不得被改写');

  const { runJson, events } = readRun(dir, out);
  assert.equal(runJson.inputs.intent, 'action-plan'); assert.equal(runJson.inputs.docId, null);
  assert.equal(runJson.summary.resultSummary.actions.total, 8);
  assert.equal(eventByType(events, 'report-rendered').detail.executed, false);
  assert.ok(runJson.warnings.includes('ACTION_DOC_NOT_PROVIDED'));

  // 其它意图仅带入与查询相关的动作预览（不相关动作被过滤）
  const res2 = run(CLI, ['--snapshot', 'inputs/actions.json', '--intent', 'order-delivery', '--doc', 'SO-A', '--id', 'BA-ACT-ORDER'], dir);
  assert.equal(res2.status, 0, res2.stderr);
  const out2 = JSON.parse(res2.stdout);
  assert.equal(out2.tone, 'amber'); assert.equal(out2.subjectType, 'salesOrder');
  assert.deepEqual(out2.findingCodes, ['STOCK_NOT_PROVIDED', 'ACTION_ALREADY_POSTED', 'ACTION_ALREADY_POSTED', 'ACTION_DOC_TYPE_MISMATCH']);
  assert.deepEqual(out2.resultSummary.findings, { risk: 3, gap: 1, info: 0, high: 0, medium: 3, low: 0 });
  assert.deepEqual(out2.resultSummary.lines, { total: 1, fulfilled: 0, available: 0, partial: 0, insufficient: 0, unknown: 1 });
  assert.equal(out2.resultSummary.documentCount, 3);
  assert.equal(out2.resultSummary.openItemCount, 1);
  assert.deepEqual(out2.resultSummary.actions, { total: 6, notExecuted: 6, approvalRequired: 6 });
  assert.equal(out2.actionPlan.total, 6);
  assert.deepEqual(out2.resultSummary.reasonCodes, ['STOCK_NOT_PROVIDED', 'ACTION_ALREADY_POSTED', 'ACTION_DOC_TYPE_MISMATCH']);
  assert.deepEqual(out2.nextSteps.map((s) => s.code), ['STOCK_NOT_PROVIDED', 'ACTION_ALREADY_POSTED', 'ACTION_DOC_TYPE_MISMATCH']);
  const report2 = JSON.parse(fs.readFileSync(path.join(dir, out2.jsonPath), 'utf8'));
  assert.deepEqual(report2.actionPlan.actions.map((a) => a.action), ['create-delivery', 'post-goods-issue', 'post-invoice', 'release-block', 'change-master-data', 'post-goods-issue']);
  assert.deepEqual(report2.actionPlan.actions.map((a) => a.id), ['ACT-001', 'ACT-002', 'ACT-003', 'ACT-004', 'ACT-005', 'ACT-006']);
  assert.deepEqual(report2.actionPlan.actions.map((a) => a.label), ['创建销售交货单', '发货过账', '发票校验/过账', '解除订单信用/交货冻结', '修改业务主数据', '发货过账']);
  assert.ok(!report2.actionPlan.actions.some((a) => a.docId === 'PO-A'), '不相关单据 PO-A 的动作不得进入 SO-A 的动作预览');
  assert.equal(report2.actionPlan.actions[1].docId, 'D-A');
  assert.deepEqual(report2.actionPlan.actions[1].dataChecks, ['关联单据：交货单 D-A；快照状态：已过账发货', '快照待过账发货数量（行项目未提供状态时按交货单状态推导）：0']);
  for (const a of report2.actionPlan.actions) { assert.equal(a.executionStatus, 'notExecuted'); assert.equal(a.approvalStatus, 'pending'); }
  const stored2 = report2.findings.filter((f) => f.code === 'ACTION_ALREADY_POSTED');
  assert.deepEqual(stored2.map((f) => f.subject.docId), ['D-A', 'INV-A']);
  assert.equal(report2.findings[0].code, 'STOCK_NOT_PROVIDED');
  assert.equal(report2.findings[0].category, 'gap');
  assert.match(report2.findings[0].detail, /不能视为库存为 0/);
  assert.deepEqual(report2.openItems.map((o) => o.kind), ['sales-open-qty']);
  assert.equal(report2.documents.length, 3);
  assert.deepEqual(report2.documents.map((d) => d.id), ['SO-A', 'D-A', 'INV-A']);
  assert.equal(out2.actionPlan.executed, false);
});


test('business-assist：--execute 一律以 WRITE_CAPABILITY_UNAVAILABLE 拒绝，不写产物、不建 run，且不影响之后只读运行', (t) => {
  const dir = initProject(t);
  const file = writeJson(path.join(dir, 'inputs/business.json'), baseOrderSnapshot());
  const before = hash(file);
  const runsBefore = runDirNames(dir);
  const cases = [
    ['--snapshot', 'inputs/business.json', '--intent', 'order-delivery', '--doc', 'SO-1000', '--execute'],
    ['--snapshot', 'inputs/business.json', '--intent', 'action-plan', '--execute'],
    ['--execute=true'],
    ['--execute', '--snapshot', 'inputs/business.json'],
    ['--snapshot', 'inputs/business.json', '--intent', 'order-delivery', '--doc', 'SO-1000', '--execute=false'],
  ];
  for (const args of cases) {
    const res = run(CLI, args, dir);
    assert.equal(res.status, 1, 'args=' + args.join(' '));
    assert.equal(res.stdout, '');
    const err = JSON.parse(res.stderr);
    assert.equal(err.ok, false);
    assert.equal(err.error.code, 'WRITE_CAPABILITY_UNAVAILABLE', res.stderr);
    assert.match(err.error.message, /写入/);
    assert.equal(fs.existsSync(path.join(dir, 'sap-artifacts/business')), false, '拒绝时不得写产物');
    assert.deepEqual(runDirNames(dir), runsBefore, '拒绝时不得新增 run');
    assert.equal(hash(file), before);
  }
  const uninit = tempDir(t);
  const res2 = run(CLI, ['--snapshot', 'missing.json', '--intent', 'order-delivery', '--doc', 'SO-1000', '--execute'], uninit);
  assert.equal(res2.status, 1);
  assert.equal(JSON.parse(res2.stderr).error.code, 'WRITE_CAPABILITY_UNAVAILABLE');
  assert.equal(fs.existsSync(path.join(uninit, '.sap-workbench')), false);
  assert.equal(fs.existsSync(path.join(uninit, 'sap-artifacts')), false);
  // 拒绝之后正常只读调用仍可用，且仅新增一个 run / 一份报告
  const okRes = run(CLI, ['--snapshot', 'inputs/business.json', '--intent', 'order-delivery', '--doc', 'SO-1000'], dir);
  assert.equal(okRes.status, 0, okRes.stderr);
  const out = JSON.parse(okRes.stdout);
  assert.equal(out.ok, true);
  assert.equal(runDirNames(dir).length, runsBefore.length + 1);
  assert.deepEqual(fs.readdirSync(path.join(dir, 'sap-artifacts/business')), ['BA-OD-01']);
  assert.equal(hash(file), before);
});

test('business-assist：非法参数/意图/单据与非法快照错误码，失败时不写产物、不建 run', (t) => {
  const empty = tempDir(t);
  writeJson(path.join(empty, 'business.json'), baseOrderSnapshot());
  let r0 = run(CLI, ['--snapshot', 'business.json', '--intent', 'order-delivery', '--doc', 'SO-1000'], empty);
  assert.equal(r0.status, 1); assert.equal(JSON.parse(r0.stderr).error.code, 'NOT_INITIALIZED');
  assert.equal(fs.existsSync(path.join(empty, 'sap-artifacts')), false);
  assert.equal(fs.existsSync(path.join(empty, '.sap-workbench')), false);

  const dir = initProject(t);
  const validRel = 'inputs/valid.json';
  const validFile = writeJson(path.join(dir, validRel), baseOrderSnapshot());
  const validHash = hash(validFile);
  const runsDir = path.join(dir, '.sap-workbench/runs');
  const runsBefore = fs.readdirSync(runsDir).sort();
  const businessDir = path.join(dir, 'sap-artifacts/business');
  const expectFail = (args, code, label = '') => {
    const res = run(CLI, args, dir);
    assert.equal(res.status, 1, label + ' args=' + args.join(' ') + ' stderr=' + res.stderr);
    assert.equal(res.stdout, '', label + ' 失败时 stdout 应为空');
    const err = JSON.parse(res.stderr);
    assert.equal(err.ok, false);
    assert.equal(err.error.code, code, label + ' args=' + args.join(' ') + ' got=' + res.stderr);
    assert.ok(typeof err.error.message === 'string' && err.error.message.length > 0);
    assert.equal(fs.existsSync(businessDir), false, label + ' 失败调用不得写报告产物');
  };
  expectFail([], 'SNAPSHOT_REQUIRED', 'no args');
  expectFail(['--intent', 'order-delivery', '--doc', 'SO-1000'], 'SNAPSHOT_REQUIRED', 'no snapshot');
  expectFail(['--snapshot', '   ', '--intent', 'order-delivery', '--doc', 'SO-1000'], 'SNAPSHOT_REQUIRED', 'blank snapshot');
  expectFail(['--snapshot', validRel], 'INTENT_REQUIRED', 'no intent');
  expectFail(['--snapshot', validRel, '--intent', '  ', '--doc', 'SO-1000'], 'INTENT_REQUIRED', 'blank intent');
  expectFail(['--snapshot', validRel, '--intent', 'ship-it', '--doc', 'SO-1000'], 'UNKNOWN_INTENT', 'unknown intent');
  expectFail(['--snapshot', validRel, '--intent', 'delete-order', '--doc', 'SO-1000'], 'UNKNOWN_INTENT', 'unknown intent 2');
  expectFail(['--snapshot', validRel, '--intent', 'order-delivery'], 'DOC_REQUIRED', 'order no doc');
  expectFail(['--snapshot', validRel, '--intent', 'order-delivery', '--doc', ''], 'DOC_REQUIRED', 'order blank doc');
  expectFail(['--snapshot', validRel, '--intent', 'purchase-fulfillment'], 'DOC_REQUIRED', 'purchase no doc');
  expectFail(['--snapshot', validRel, '--intent', 'document-impact'], 'DOC_REQUIRED', 'impact no doc');
  expectFail(['--snapshot', validRel, '--intent', 'order-delivery', '--doc', 'SO-NOPE'], 'DOC_NOT_FOUND', 'unknown SO');
  expectFail(['--snapshot', validRel, '--intent', 'order-delivery', '--doc', 'D-1'], 'DOC_NOT_FOUND', 'delivery id is not a sales order');
  expectFail(['--snapshot', validRel, '--intent', 'order-delivery', '--doc', '../SO-1000'], 'DOC_NOT_FOUND', 'traversal-like doc id');
  expectFail(['--snapshot', validRel, '--intent', 'purchase-fulfillment', '--doc', 'SO-1000'], 'DOC_NOT_FOUND', 'sales order is not a purchase order');
  expectFail(['--snapshot', validRel, '--intent', 'document-impact', '--doc', 'NOPE-X'], 'DOC_NOT_FOUND', 'unknown impact doc');
  expectFail(['--snapshot', validRel, '--intent', 'order-delivery', '--doc', 'SO-1000', '--id', '../escape'], 'INVALID_ID', 'id traversal');
  expectFail(['--snapshot', validRel, '--intent', 'order-delivery', '--doc', 'SO-1000', '--id', 'a/b'], 'INVALID_ID', 'id slash');
  expectFail(['--snapshot', validRel, '--intent', 'order-delivery', '--doc', 'SO-1000', '--id', 'x'], 'INVALID_ID', 'id too short');
  expectFail(['--snapshot', validRel, '--intent', 'order-delivery', '--doc', 'SO-1000', '--id', 'a'.repeat(65)], 'INVALID_ID', 'id too long');
  expectFail(['--snapshot', validRel, '--intent', 'action-plan', '--doc', 'SO-1000'], 'INVALID_ARGUMENTS', 'action-plan with --doc');
  expectFail(['--snapshot', validRel, '--intent', 'order-delivery', '--doc', 'SO-1000', '--unknown', 'x'], 'INVALID_ARGUMENTS', 'unknown flag');
  expectFail(['--snapshot', validRel, '--intent', 'order-delivery', '--doc', 'SO-1000', 'extra'], 'INVALID_ARGUMENTS', 'positional');
  expectFail(['--snapshot'], 'INVALID_ARGUMENTS', 'flag without value');
  expectFail(['--snapshot', 'inputs/missing.json', '--intent', 'order-delivery', '--doc', 'SO-1000'], 'SNAPSHOT_NOT_FOUND', 'missing snapshot');
  fs.writeFileSync(path.join(dir, 'inputs/broken.json'), '{ broken');
  expectFail(['--snapshot', 'inputs/broken.json', '--intent', 'order-delivery', '--doc', 'SO-1000'], 'INVALID_SNAPSHOT_JSON', 'broken json');
  fs.writeFileSync(path.join(dir, 'inputs/array.json'), '[]');
  expectFail(['--snapshot', 'inputs/array.json', '--intent', 'order-delivery', '--doc', 'SO-1000'], 'INVALID_SNAPSHOT', 'top-level array');
  fs.writeFileSync(path.join(dir, 'inputs/null.json'), 'null');
  expectFail(['--snapshot', 'inputs/null.json', '--intent', 'order-delivery', '--doc', 'SO-1000'], 'INVALID_SNAPSHOT', 'top-level null');

  const mutations = [
    ['schemaVersion 2', (s) => { s.schemaVersion = 2; }, 'UNSUPPORTED_SNAPSHOT_VERSION'],
    ['meta deleted', (s) => { delete s.meta; }, 'INVALID_SNAPSHOT_META'],
    ['synthetic missing', (s) => { delete s.meta.synthetic; }, 'INVALID_SNAPSHOT_META'],
    ['synthetic null', (s) => { s.meta.synthetic = null; }, 'INVALID_SNAPSHOT_META'],
    ['synthetic string', (s) => { s.meta.synthetic = 'true'; }, 'INVALID_SNAPSHOT_META'],
    ['meta id traversal', (s) => { s.meta.id = '../escape'; }, 'INVALID_SNAPSHOT_META'],
    ['meta id empty', (s) => { s.meta.id = ''; }, 'INVALID_SNAPSHOT_META'],
    ['asOf invalid', (s) => { s.meta.asOf = '2027-02-30'; }, 'INVALID_SNAPSHOT_META'],
    ['system invalid', (s) => { s.meta.system = 42; }, 'INVALID_SNAPSHOT_META'],
    ['system array', (s) => { s.meta.system = []; }, 'INVALID_SNAPSHOT_META'],
    ['capturedAt number', (s) => { s.meta.capturedAt = 123; }, 'INVALID_SNAPSHOT_META'],
    ['source blank', (s) => { s.meta.source = '   '; }, 'INVALID_SNAPSHOT_META'],
    ['all datasets deleted', (s) => { delete s.stocks; delete s.salesOrders; delete s.deliveries; delete s.invoices; }, 'INVALID_SNAPSHOT'],
    ['stocks not array', (s) => { s.stocks = {}; }, 'INVALID_SNAPSHOT'],
    ['salesOrders not array', (s) => { s.salesOrders = {}; }, 'INVALID_SNAPSHOT'],
    ['order items empty', (s) => { s.salesOrders[0].items = []; }, 'INVALID_SNAPSHOT'],
    ['order customer empty', (s) => { s.salesOrders[0].customer = ''; }, 'INVALID_SNAPSHOT'],
    ['order item unit empty', (s) => { s.salesOrders[0].items[0].unit = ''; }, 'INVALID_SNAPSHOT'],
    ['duplicate sales order id', (s) => { s.salesOrders.push(structuredClone(s.salesOrders[0])); }, 'INVALID_SNAPSHOT'],
    ['duplicate document id across types', (s) => { s.deliveries[0].id = 'SO-1000'; }, 'INVALID_SNAPSHOT'],
    ['duplicate document id delivery vs invoice', (s) => { s.invoices[0].id = 'D-1'; }, 'INVALID_SNAPSHOT'],
    ['duplicate item number', (s) => { s.salesOrders[0].items.push({ ...structuredClone(s.salesOrders[0].items[0]), material: 'M-Z' }); }, 'INVALID_SNAPSHOT'],
    ['negative orderQty', (s) => { s.salesOrders[0].items[0].orderQty = -1; }, 'INVALID_SNAPSHOT'],
    ['string orderQty', (s) => { s.salesOrders[0].items[0].orderQty = '10'; }, 'INVALID_SNAPSHOT'],
    ['negative deliveredQty', (s) => { s.salesOrders[0].items[0].deliveredQty = -2; }, 'INVALID_SNAPSHOT'],
    ['creditBlocked not boolean', (s) => { s.salesOrders[0].creditBlocked = 'no'; }, 'INVALID_SNAPSHOT'],
    ['deliveryBlock number', (s) => { s.salesOrders[0].deliveryBlock = 1; }, 'INVALID_SNAPSHOT'],
    ['stock unrestricted negative', (s) => { s.stocks[0].unrestricted = -1; }, 'INVALID_SNAPSHOT'],
    ['stock reserved string', (s) => { s.stocks[0].reserved = '2'; }, 'INVALID_SNAPSHOT'],
    ['stock optional negative', (s) => { s.stocks[0].qualityInspection = -3; }, 'INVALID_SNAPSHOT'],
    ['stock rows unit conflict', (s) => { s.stocks[1].unit = 'KG'; }, 'INVALID_SNAPSHOT'],
    ['stock unit vs order unit mismatch', (s) => { s.stocks[0].unit = 'KG'; s.stocks[1].unit = 'KG'; }, 'INVALID_SNAPSHOT'],
    ['delivery status invalid', (s) => { s.deliveries[0].status = 'shipped'; }, 'INVALID_SNAPSHOT'],
    ['delivery unknown order', (s) => { s.deliveries[0].orderId = 'SO-GHOST'; }, 'INVALID_SNAPSHOT'],
    ['delivery items empty', (s) => { s.deliveries[0].items = []; }, 'INVALID_SNAPSHOT'],
    ['delivery item unknown material', (s) => { s.deliveries[0].items[0].material = 'M-GHOST'; }, 'INVALID_SNAPSHOT'],
    ['delivery item negative qty', (s) => { s.deliveries[0].items[0].qty = -6; }, 'INVALID_SNAPSHOT'],
    ['delivery item goodsIssueStatus invalid', (s) => { s.deliveries[0].items[0].goodsIssueStatus = 'done'; }, 'INVALID_SNAPSHOT'],
    ['delivery duplicate item number', (s) => { s.deliveries[0].items.push({ item: '10', material: 'M-100', qty: 1 }); }, 'INVALID_SNAPSHOT'],
    ['invoice kind invalid', (s) => { s.invoices[0].kind = 'other'; }, 'INVALID_SNAPSHOT'],
    ['invoice kind mismatch order', (s) => { s.invoices[0].kind = 'purchase'; }, 'INVALID_SNAPSHOT'],
    ['invoice unknown order', (s) => { s.invoices[0].orderId = 'SO-GHOST'; }, 'INVALID_SNAPSHOT'],
    ['invoice status invalid', (s) => { s.invoices[0].status = 'cleared'; }, 'INVALID_SNAPSHOT'],
    ['invoice amount negative', (s) => { s.invoices[0].amount = -5; }, 'INVALID_SNAPSHOT'],
    ['invoice currency mismatch', (s) => { s.invoices[0].currency = 'USD'; }, 'INVALID_SNAPSHOT'],
    ['invoice items non-array', (s) => { s.invoices[0].items = {}; }, 'INVALID_SNAPSHOT'],
    ['invoice item unknown material', (s) => { s.invoices[0].items[0].material = 'M-GHOST'; }, 'INVALID_SNAPSHOT'],
    ['invoice duplicate item material', (s) => { s.invoices[0].items.push({ material: 'M-100', qty: 1 }); }, 'INVALID_SNAPSHOT'],
    ['requestedActions not array', (s) => { s.requestedActions = {}; }, 'INVALID_SNAPSHOT'],
    ['requested action invalid', (s) => { s.requestedActions = [{ action: 'delete-everything' }]; }, 'INVALID_SNAPSHOT'],
    ['requested action unknown doc', (s) => { s.requestedActions = [{ action: 'create-delivery', docId: 'SO-GHOST' }]; }, 'INVALID_SNAPSHOT'],
    ['requested action negative qty', (s) => { s.requestedActions = [{ action: 'change-master-data', qty: -1 }]; }, 'INVALID_SNAPSHOT'],
    ['requested action unit mismatch', (s) => { s.requestedActions = [{ action: 'create-delivery', docId: 'SO-1000', material: 'M-100', unit: 'KG' }]; }, 'INVALID_SNAPSHOT'],
  ];
  let n = 0;
  for (const [label, mutate, code] of mutations) {
    const snap = baseOrderSnapshot();
    mutate(snap);
    const rel = 'inputs/bad-' + (++n) + '.json';
    writeJson(path.join(dir, rel), snap);
    expectFail(['--snapshot', rel, '--intent', 'order-delivery', '--doc', 'SO-1000'], code, label);
  }
  // 采购交货日期非法
  writeJson(path.join(dir, 'inputs/bad-po-date.json'), { schemaVersion: 1, meta: { id: 'BA-BAD-PO', synthetic: true }, purchaseOrders: [{ id: 'PO-X', vendor: 'V-X', items: [{ item: '10', material: 'M-X', plant: 'P-X', orderQty: 1, unit: 'PC', deliveryDate: '2027-13-01' }] }] });
  expectFail(['--snapshot', 'inputs/bad-po-date.json', '--intent', 'purchase-fulfillment', '--doc', 'PO-X'], 'INVALID_SNAPSHOT', 'invalid deliveryDate');

  // action-plan 缺少/空的 requestedActions（快照本身合法）→ 明确错误码，不写产物
  writeJson(path.join(dir, 'inputs/no-actions.json'), { schemaVersion: 1, meta: { id: 'BA-NOACT', synthetic: true }, salesOrders: [{ id: 'SO-X', customer: 'C', items: [{ item: '10', material: 'M-X', plant: 'P', orderQty: 1, unit: 'PC', deliveredQty: 0 }] }] });
  expectFail(['--snapshot', 'inputs/no-actions.json', '--intent', 'action-plan'], 'REQUESTED_ACTIONS_REQUIRED', 'action-plan missing requestedActions');
  writeJson(path.join(dir, 'inputs/empty-actions.json'), { schemaVersion: 1, meta: { id: 'BA-NOACT', synthetic: true }, salesOrders: [{ id: 'SO-X', customer: 'C', items: [{ item: '10', material: 'M-X', plant: 'P', orderQty: 1, unit: 'PC', deliveredQty: 0 }] }], requestedActions: [] });
  expectFail(['--snapshot', 'inputs/empty-actions.json', '--intent', 'action-plan'], 'REQUESTED_ACTIONS_REQUIRED', 'action-plan empty requestedActions');

  const runsAfterFailures = fs.readdirSync(runsDir).sort();
  assert.deepEqual(runsAfterFailures, runsBefore, '失败调用不得新增 run 或运行证据');
  assert.equal(fs.existsSync(businessDir), false, '失败调用不得写产物');
  // 空 requestedActions 对普通意图不报错：动作预览为空、无 requestedActions 相关缺口
  const emptyRes = run(CLI, ['--snapshot', 'inputs/empty-actions.json', '--intent', 'order-delivery', '--doc', 'SO-X'], dir);
  assert.equal(emptyRes.status, 0, emptyRes.stderr);
  const emptyOut = JSON.parse(emptyRes.stdout);
  assert.equal(emptyOut.actionPlan.total, 0);
  assert.equal(emptyOut.ok, true);
  const runsAfterAllowed = fs.readdirSync(runsDir).sort();
  assert.equal(runsAfterAllowed.length, runsBefore.length + 1, '仅允许的那次普通意图成功调用新增一个 run');
  assert.equal(hash(validFile), validHash, '输入快照不得被改写');
});


test('business-assist：中文语言包键完整（finding/nextStep/actions/sections…）、无占位符遗漏，SKILL 与 manifest 符合 v0.8.0 契约', () => {
  const raw = JSON.parse(fs.readFileSync(LANG, 'utf8'));
  assert.deepEqual(Object.keys(raw), ['businessAssist']);
  const t = createTranslator('zh-CN');
  const has = (key) => { assert.equal(t.has(key), true, '缺少语言键: ' + key); const value = t.raw(key); assert.equal(typeof value, 'string'); assert.ok(value.trim().length > 0, '空字符串: ' + key); };
  const hasList = (key) => { const value = t.raw(key); assert.ok(Array.isArray(value) && value.length > 0, '缺少数组语言键: ' + key); for (const item of value) { assert.equal(typeof item, 'string'); assert.ok(item.trim().length > 0, '空数组项: ' + key); } };

  // 1) 源码中直接引用的语言键全部存在（T('…') / TList('…') / t('…')）
  const literalKeys = new Set();
  const literalListKeys = new Set();
  for (const file of ['business-assist.mjs', 'business-assist-cli.mjs']) {
    const src = fs.readFileSync(path.join(LIB, file), 'utf8');
    for (const m of src.matchAll(/\bT\('([^']+)'/g)) literalKeys.add(m[1]);
    for (const m of src.matchAll(/\bTList\('([^']+)'/g)) literalListKeys.add(m[1]);
    for (const m of src.matchAll(/\bt\('([^']+)'/g)) literalKeys.add(m[1]);
  }
  for (const key of literalListKeys) { if (!key.endsWith('.')) hasList('businessAssist.' + key); else assert.ok(Object.keys(raw.businessAssist).some((k) => k === key.slice(0, -1)), '动态前缀无对应分组: ' + key); }
  assert.ok(literalKeys.size >= 150, '直接引用的语言键数量偏少: ' + literalKeys.size);
  const staticKeys = [...literalKeys].filter((k) => !k.endsWith('.'));
  assert.ok(staticKeys.length >= 150, '静态引用的语言键数量偏少: ' + staticKeys.length);
  for (const key of staticKeys) has('businessAssist.' + key);
  assert.deepEqual(staticKeys.filter((k) => k.includes('{')), [], '直接引用的键不应包含占位符');
  const lookupRaw = (p) => p.split('.').reduce((acc, part) => (acc && typeof acc === 'object' ? acc[part] : undefined), raw.businessAssist);
  for (const prefix of [...literalKeys, ...literalListKeys].filter((k) => k.endsWith('.'))) { const node = lookupRaw(prefix.slice(0, -1)); assert.ok(node && typeof node === 'object', '动态前缀无对应分组: ' + prefix); }

  // 2) 动态键：finding 标题/详情、建议下一步、意图、状态、动作清单等
  assert.equal(FINDING_CODES.length, 37);
  assert.equal(new Set(FINDING_CODES).size, FINDING_CODES.length);
  for (const code of FINDING_CODES) { has('businessAssist.findings.' + code + '.title'); has('businessAssist.findings.' + code + '.detail'); }
  assert.deepEqual([...NEXT_STEP_CODES].sort(), [...new Set([...FINDING_CODES, 'clean', 'actionGate'])].sort());
  for (const code of NEXT_STEP_CODES) has('businessAssist.nextSteps.' + code);
  for (const intent of INTENTS) has('businessAssist.intents.' + intent);
  for (const docType of ['salesOrder', 'purchaseOrder', 'delivery', 'invoice']) has('businessAssist.docTypes.' + docType);
  for (const subjectType of ['salesOrder', 'purchaseOrder', 'delivery', 'invoice', 'material', 'actionPlan']) has('businessAssist.subjectTypes.' + subjectType);
  for (const s of DELIVERY_STATUSES) has('businessAssist.deliveryStatuses.' + s);
  for (const s of GOODS_ISSUE_STATUSES) has('businessAssist.goodsIssueStatuses.' + s);
  for (const s of INVOICE_STATUSES) has('businessAssist.invoiceStatuses.' + s);
  for (const s of ORDER_ITEM_STATUSES) has('businessAssist.itemStatuses.order.' + s);
  for (const s of PURCHASE_ITEM_STATUSES) has('businessAssist.itemStatuses.purchase.' + s);
  for (const s of FINDING_CATEGORIES) has('businessAssist.categories.' + s);
  for (const s of SEVERITIES) has('businessAssist.severity.' + s);
  for (const s of OPEN_ITEM_KINDS) has('businessAssist.openItemKinds.' + s);
  assert.deepEqual([...REQUESTED_ACTIONS].sort(), Object.keys(ACTION_DOC_SCOPES).sort());
  for (const action of REQUESTED_ACTIONS) {
    has('businessAssist.actions.' + action + '.label'); has('businessAssist.actions.' + action + '.objective'); has('businessAssist.actions.' + action + '.approval');
    for (const field of ['prerequisites', 'permissions', 'dependencies', 'rollback', 'readbacks', 'unverified']) hasList('businessAssist.actions.' + action + '.' + field);
  }

  for (const section of ['conclusions', 'lines', 'stocks', 'documents', 'openItems', 'gaps', 'nextSteps', 'actions', 'actionGate']) {
    has('businessAssist.sections.' + section + '.title'); has('businessAssist.sections.' + section + '.empty'); if (section !== 'lines') has('businessAssist.sections.' + section + '.description');
  }
  has('businessAssist.sections.lines.descriptionOrder'); has('businessAssist.sections.lines.descriptionPurchase');
  for (const column of ['id', 'category', 'severity', 'conclusion', 'detail', 'basis', 'subject', 'item', 'materialPlant', 'orderQty', 'deliveredQty', 'openQty', 'stockCandidate', 'lineStatus', 'clues', 'receivedQty', 'unreceivedQty', 'invoicedQty', 'deliveryDate', 'material', 'plant', 'unrestricted', 'qualityInspection', 'blocked', 'reserved', 'candidate', 'stockNote', 'docType', 'docId', 'docStatus', 'docInfo', 'openItemType', 'openItemDoc', 'openItemLine', 'openItemQty', 'openItemDetail']) has('businessAssist.columns.' + column);
  for (const kpi of ['intent', 'subject', 'documents', 'openItems', 'gaps', 'risks']) { has('businessAssist.kpis.' + kpi + '.label'); has('businessAssist.kpis.' + kpi + '.note'); }
  for (const notice of ['readOnly', 'snapshotScope', 'candidate', 'amounts', 'actions', 'notImplemented']) has('businessAssist.notices.' + notice);
  for (const key of ['reportTitle', 'subtitle', 'emptyValue', 'lineNote', 'goodsIssueDerived', 'summary']) has('businessAssist.' + key);
  for (const v of ['red', 'amber', 'green', 'actionPlan', 'actionPlanIssues']) has('businessAssist.verdict.' + v);
  for (const key of ['notProvided', 'amountNotProvided', 'notCalculable', 'stockNotProvided']) has('businessAssist.statuses.' + key);
  for (const key of ['line', 'plant']) has('businessAssist.subjectParts.' + key);
  for (const key of ['basis', 'subject']) has('businessAssist.labels.' + key);
  has('businessAssist.lineSub.stock');
  for (const key of ['missing', 'reservedMissing', 'demand', 'qualityExcluded']) has('businessAssist.stockNotes.' + key);
  for (const key of ['salesOrder', 'purchaseOrder', 'delivery', 'invoice']) has('businessAssist.docDetails.' + key);
  for (const key of ['salesOpen', 'salesOpenUnknown', 'deliveryPending', 'invoiceNotPosted', 'purchaseUnreceived', 'purchaseUnreceivedUnknown', 'actionPreview']) has('businessAssist.openItems.' + key);
  for (const key of ['field', 'calcOpen', 'declaredOpen', 'missingField', 'stockAgg', 'stockNoReserved', 'reservedIncomplete', 'stockMissing', 'deliveryLine', 'datasetMissing', 'noLinked', 'calcUnreceived', 'compareQty', 'overdue', 'invoiceAmountMissing', 'invoiceItemsMissing', 'demandSum', 'actionRef', 'actionDocType', 'poFullyReceived']) has('businessAssist.evidence.' + key);
  for (const key of ['badge', 'docStatus', 'salesOpen', 'deliveryPending', 'poUnreceived', 'invoiceAmount', 'docMissingForCheck', 'scopeMissing', 'bulletApproval', 'bulletData', 'bulletPrerequisite', 'bulletPermission', 'bulletDependency', 'bulletRollback', 'bulletReadback', 'bulletUnverified', 'metaDoc', 'metaMaterial', 'metaPlant', 'metaQty', 'metaNote']) has('businessAssist.actionPreview.' + key);
  has('businessAssist.actionGate.statement'); has('businessAssist.actionGate.refusal'); hasList('businessAssist.actionGate.lines');
  assert.ok(t.raw('businessAssist.actionGate.lines').length === 4);

  // 3) 语言包所有叶子均为非空字符串或非空字符串数组；不含旧产品/外部工具标记
  const langText = fs.readFileSync(LANG, 'utf8');
  assert.doesNotMatch(langText, /MISSING_I18N|mcp__[a-z]/i);
  const walk = (node, where) => {
    if (typeof node === 'string') { assert.ok(node.trim().length > 0, '空文案: ' + where); return 1; }
    if (Array.isArray(node)) { assert.ok(node.length > 0, '空数组: ' + where); let count = 0; for (const [i, item] of node.entries()) { assert.equal(typeof item, 'string'); count += walk(item, where + '[' + i + ']'); } return count; }
    assert.equal(typeof node, 'object');
    let count = 0;
    for (const [k, v] of Object.entries(node)) count += walk(v, where + '.' + k);
    return count;
  };
  assert.ok(walk(raw.businessAssist, 'businessAssist') >= 300);

  // 4) SKILL.md frontmatter 仅 name/description，中文正文 ≤500 行并覆盖 schema/命令/规则/产物/证据/错误码/未实现
  const skillText = fs.readFileSync(path.join(ROOT, '.agents/skills/business-assist/SKILL.md'), 'utf8');
  const match = skillText.match(/^---\n([\s\S]*?)\n---\n/);
  assert.ok(match, 'SKILL.md 缺少 frontmatter');
  const fm = parseYaml(match[1]);
  assert.deepEqual(Object.keys(fm).sort(), ['description', 'name']);
  assert.equal(fm.name, 'business-assist');
  assert.ok(fm.description.length >= 50 && fm.description.length <= 1000, 'description 长度需在 50–1000: ' + fm.description.length);
  assert.match(fm.description, /销售订单/); assert.match(fm.description, /采购订单/); assert.match(fm.description, /影响/); assert.match(fm.description, /动作计划/); assert.match(fm.description, /不连接 SAP/);
  assert.ok(skillText.split('\n').length <= 500, 'SKILL.md 行数需 ≤500');
  assert.match(skillText, /\.\.\/\.\.\/sap\/agent\/AGENT\.md/); assert.match(skillText, /\.\.\/\.\.\/sap\/protocol\/routing\.md/);
  assert.match(skillText, /^# 业务单据只读预检与动作计划/m);
  for (const token of ['schemaVersion: 1', 'meta', 'synthetic', 'stocks', 'salesOrders', 'purchaseOrders', 'deliveries', 'invoices', 'requestedActions', 'creditBlocked', 'deliveryBlock', 'deliveryDate', 'goodsIssueStatus', 'asOf', 'order-delivery', 'purchase-fulfillment', 'document-impact', 'action-plan', '--snapshot', '--intent', '--doc', '--id', '--root', '--execute', 'WRITE_CAPABILITY_UNAVAILABLE', 'INTENT_REQUIRED', 'UNKNOWN_INTENT', 'DOC_REQUIRED', 'DOC_NOT_FOUND', 'REQUESTED_ACTIONS_REQUIRED', 'INVALID_SNAPSHOT_META', 'INVALID_SNAPSHOT', 'INVALID_ID', 'INVALID_ARGUMENTS', 'NOT_INITIALIZED', 'UNSUPPORTED_SNAPSHOT_VERSION', '未实现', '不连接 SAP', '不执行', 'sap-artifacts/business/<id>/<id>-business-assist-zh-CN', 'snapshot-read', 'business-assist-analyzed', 'report-rendered', 'observed', 'inferred', '非限制库存', '已预留', '质检', '冻结', '数据缺口', '未提供']) {
    assert.ok(skillText.includes(token), 'SKILL.md 缺少内容: ' + token);
  }
  assert.doesNotMatch(skillText, /mcp__[a-z]/i);
  assert.doesNotMatch(skillText + langText, /sc4sap|superclaude|CLAUDE_PLUGIN_ROOT/i);

  // 5) skill.yaml manifest 字段与 v0.8.0 契约
  const manifest = parseYaml(fs.readFileSync(path.join(ROOT, '.agents/skills/business-assist/skill.yaml'), 'utf8'));
  for (const key of ['name', 'version', 'stage', 'summary', 'description', 'capabilities', 'hostRequirements', 'dependsOn', 'snapshotSchema', 'produces', 'artifacts', 'commands', 'notIncluded', 'references']) assert.ok(key in manifest, '缺少 manifest 字段 ' + key);
  assert.equal(manifest.name, 'business-assist');
  assert.equal(manifest.version, '0.8.0');
  assert.equal(manifest.stage, 'realize');
  assert.ok(typeof manifest.summary === 'string' && manifest.summary.length > 10);
  assert.ok(typeof manifest.description === 'string' && manifest.description.length > 10);
  assert.deepEqual(manifest.capabilities.required, []); assert.deepEqual(manifest.capabilities.optional, []);
  for (const host of ['file-read', 'file-write', 'terminal']) assert.ok(manifest.hostRequirements.includes(host));
  assert.ok(manifest.dependsOn.includes('sap-setup'));
  assert.deepEqual(manifest.dependsOn, ['sap-setup']);
  assert.ok(typeof manifest.snapshotSchema === 'string' && manifest.snapshotSchema.length > 10);
  assert.equal(manifest.produces.length, 3);
  for (const suffix of ['html', 'md', 'json']) assert.ok(manifest.artifacts.some((a) => a === 'sap-artifacts/business/<id>/<id>-business-assist-zh-CN.' + suffix), '缺少产物声明 ' + suffix);
  assert.equal(manifest.commands.length, 1);
  for (const token of ['--snapshot', '--intent', '--doc', '--id', '--root', 'order-delivery', 'purchase-fulfillment', 'document-impact', 'action-plan']) assert.ok(manifest.commands[0].includes(token), '命令缺少 ' + token);
  assert.ok(manifest.notIncluded.length >= 3); assert.ok(manifest.references.includes('../../sap/agent/AGENT.md')); assert.ok(manifest.references.includes('../../sap/protocol/routing.md'));
  assert.equal(BUSINESS_ASSIST_VERSION, '0.8.0');
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert.ok(pkg);
});

test('business-assist：同一快照多意图默认 ID 冲突保护；--id 区分且不覆盖旧报告、不新增 run', (t) => {
  const dir = initProject(t);
  const file = writeJson(path.join(dir, 'inputs/actions.json'), actionPlanSnapshot());
  const first = run(CLI, ['--snapshot', 'inputs/actions.json', '--intent', 'order-delivery', '--doc', 'SO-A'], dir);
  assert.equal(first.status, 0, first.stderr);
  const out1 = JSON.parse(first.stdout);
  assert.equal(out1.reportId, 'BA-ACT-01');
  const html1 = path.join(dir, out1.htmlPath); const json1 = path.join(dir, out1.jsonPath);
  const beforeHtml = hash(html1); const beforeJson = hash(json1); const runsBefore = runDirNames(dir).length;
  const conflict = run(CLI, ['--snapshot', 'inputs/actions.json', '--intent', 'action-plan'], dir);
  assert.equal(conflict.status, 1);
  const err = JSON.parse(conflict.stderr);
  assert.equal(err.error.code, 'REPORT_ID_CONFLICT');
  assert.ok(err.error.message.includes('--id') && err.error.message.includes('action-plan'));
  assert.equal(runDirNames(dir).length, runsBefore, '冲突失败不应新增 run');
  assert.equal(hash(html1), beforeHtml, '旧 HTML 报告不得被覆盖');
  assert.equal(hash(json1), beforeJson, '旧 JSON 报告不得被覆盖');
  const action = run(CLI, ['--snapshot', 'inputs/actions.json', '--intent', 'action-plan', '--id', 'BA-ACT-PLAN'], dir);
  assert.equal(action.status, 0, action.stderr);
  const out2 = JSON.parse(action.stdout);
  assert.equal(out2.reportId, 'BA-ACT-PLAN');
  assert.equal(out2.intent, 'action-plan');
  assert.ok(fs.existsSync(path.join(dir, out2.htmlPath)) && fs.existsSync(html1));
  assert.equal(hash(json1), beforeJson, '新增另一意图后旧报告保持不变');
  const rerun = run(CLI, ['--snapshot', 'inputs/actions.json', '--intent', 'order-delivery', '--doc', 'SO-A'], dir);
  assert.equal(rerun.status, 0, rerun.stderr);
  assert.equal(JSON.parse(rerun.stdout).reportId, 'BA-ACT-01');
  const explicitConflict = run(CLI, ['--snapshot', 'inputs/actions.json', '--intent', 'action-plan', '--id', 'BA-ACT-01'], dir);
  assert.equal(explicitConflict.status, 1);
  assert.equal(JSON.parse(explicitConflict.stderr).error.code, 'REPORT_ID_CONFLICT');
});
