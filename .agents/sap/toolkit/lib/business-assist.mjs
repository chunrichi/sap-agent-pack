// business-assist.mjs v0.7.0：业务单据只读预检、影响分析与动作计划预览；不连接 SAP、不执行业务写入。
import { CliError, normalizeSnapshotMeta } from './report-cli.mjs';
import { isIsoDate, parseIsoToUtc } from './fsutil.mjs';

export const BUSINESS_ASSIST_VERSION = '0.7.0';
export const BUSINESS_SNAPSHOT_VERSION = 1;
export const SAFE_REPORT_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$/;
export const INTENTS = Object.freeze(['order-delivery', 'purchase-fulfillment', 'document-impact', 'action-plan']);
export const DELIVERY_STATUSES = Object.freeze(['open', 'inTransit', 'goodsIssued', 'cancelled']);
export const GOODS_ISSUE_STATUSES = Object.freeze(['posted', 'notPosted']);
export const INVOICE_KINDS = Object.freeze(['sales', 'purchase']);
export const INVOICE_STATUSES = Object.freeze(['posted', 'blocked', 'parked', 'open']);
export const REQUESTED_ACTIONS = Object.freeze(['create-delivery', 'post-goods-issue', 'post-goods-receipt', 'post-invoice', 'clear-item', 'release-block', 'change-master-data']);
export const ORDER_ITEM_STATUSES = Object.freeze(['fulfilled', 'available', 'partial', 'insufficient', 'unknown']);
export const PURCHASE_ITEM_STATUSES = Object.freeze(['received', 'open', 'unknown']);
export const FINDING_CATEGORIES = Object.freeze(['risk', 'gap', 'info']);
export const SEVERITIES = Object.freeze(['high', 'medium', 'low']);
export const OPEN_ITEM_KINDS = Object.freeze(['sales-open-qty', 'sales-open-qty-unknown', 'delivery-pending-issue', 'purchase-unreceived', 'purchase-unreceived-unknown', 'invoice-not-posted', 'action-preview']);
export const ACTION_DOC_SCOPES = Object.freeze({
  'create-delivery': Object.freeze(['salesOrder']),
  'post-goods-issue': Object.freeze(['delivery']),
  'post-goods-receipt': Object.freeze(['purchaseOrder']),
  'post-invoice': Object.freeze(['salesOrder', 'purchaseOrder', 'invoice']),
  'clear-item': Object.freeze(['invoice']),
  'release-block': Object.freeze(['salesOrder']),
  'change-master-data': Object.freeze([]),
});
export const FINDING_CODES = Object.freeze([
  'CREDIT_BLOCK', 'DELIVERY_BLOCK', 'ORDER_BLOCK_FLAGS_NOT_PROVIDED',
  'OPEN_QTY_NOT_PROVIDED', 'OPEN_QTY_MISMATCH', 'OVER_DELIVERED', 'DELIVERED_QTY_NOT_PROVIDED', 'INVOICED_QTY_EXCEEDS_DELIVERED',
  'STOCK_NOT_PROVIDED', 'RESERVED_NOT_PROVIDED', 'RESERVED_EXCEEDS_UNRESTRICTED', 'STOCK_INSUFFICIENT', 'DELIVERY_NOT_ISSUED', 'QUALITY_OR_BLOCKED_STOCK',
  'RECEIVED_QTY_NOT_PROVIDED', 'OVER_RECEIVED', 'INVOICED_QTY_NOT_PROVIDED', 'INVOICE_QTY_EXCEEDS_RECEIVED', 'RECEIVED_NOT_INVOICED', 'OVERDUE_UNRECEIVED', 'DELIVERY_DATE_NOT_PROVIDED', 'ASOF_NOT_PROVIDED',
  'INVOICE_NOT_POSTED', 'INVOICE_AMOUNT_NOT_PROVIDED', 'INVOICE_ITEMS_NOT_PROVIDED', 'NO_LINKED_INVOICES',
  'DELIVERIES_NOT_PROVIDED', 'INVOICES_NOT_PROVIDED', 'STOCKS_NOT_PROVIDED', 'SALES_ORDERS_NOT_PROVIDED', 'PURCHASE_ORDERS_NOT_PROVIDED',
  'NO_LINKED_DELIVERIES', 'GOODS_ISSUED_TIMING', 'DELIVERY_CANCELLED',
  'ACTION_DOC_TYPE_MISMATCH', 'ACTION_DOC_NOT_PROVIDED', 'ACTION_ALREADY_POSTED',
]);
export const NEXT_STEP_CODES = Object.freeze([...FINDING_CODES, 'clean', 'actionGate']);

function isObj(value) { return Boolean(value) && typeof value === 'object' && !Array.isArray(value); }
function present(value) { return value !== undefined && value !== null; }
function snapFail(message) { throw new CliError('INVALID_SNAPSHOT', message); }
function metaFail(message) { throw new CliError('INVALID_SNAPSHOT_META', message); }
function round6(n) { return Math.round((n + Number.EPSILON) * 1e6) / 1e6; }
function fmtNum(n) { return String(Number(Number(n).toFixed(6))); }
function upper(value) { return String(value).trim().toUpperCase(); }
function unique(values) { return [...new Set(values)]; }
function qtyText(n, unit) { return fmtNum(n) + (unit ? ' ' + unit : ''); }

function requireText(value, where) {
  if (typeof value !== 'string' || !value.trim()) snapFail(where + ' 必须是非空字符串');
  return value.trim();
}
function requireToken(value, where, max = 64) {
  const text = requireText(value, where);
  if (text.length > max) snapFail(where + ' 过长（最多 ' + max + ' 个字符）');
  if (/[\u0000-\u001f\u007f]/.test(text)) snapFail(where + ' 不能包含控制字符');
  return text;
}
function optionalText(value, where) {
  if (!present(value)) return null;
  if (typeof value !== 'string') snapFail(where + ' 必须是字符串或省略');
  const text = value.trim();
  return text || null;
}
function optionalToken(value, where, max = 64) {
  if (!present(value)) return null;
  return requireToken(value, where, max);
}
function optionalUnit(value, where) { return optionalToken(value, where, 16); }
function optionalBoolean(value, where) {
  if (!present(value)) return null;
  if (typeof value !== 'boolean') snapFail(where + ' 必须是布尔值或省略');
  return value;
}
function nonNegative(value, where) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) snapFail(where + ' 必须是非负有限数字');
  return value;
}
function optionalQty(value, where) { if (!present(value)) return null; return nonNegative(value, where); }
function optionalCurrency(value, where) {
  if (!present(value)) return null;
  if (typeof value !== 'string' || !/^[A-Za-z]{3}$/.test(value.trim())) snapFail(where + ' 必须是 3 位字母币种代码或省略');
  return value.trim().toUpperCase();
}
function optionalDate(value, where) {
  if (!present(value)) return null;
  if (!isIsoDate(value)) snapFail(where + ' 必须是有效 YYYY-MM-DD 日期或省略');
  return value;
}
function requireArrayPresent(raw, where) {
  if (!present(raw)) return null;
  if (!Array.isArray(raw)) snapFail(where + ' 必须是数组');
  return raw;
}

function normalizeMeta(rawMeta, sha256) {
  if (rawMeta.synthetic !== true && rawMeta.synthetic !== false) metaFail('meta.synthetic 必须显式填写 true 或 false');
  const base = normalizeSnapshotMeta(rawMeta, sha256);
  for (const key of ['capturedAt', 'source']) {
    if (present(rawMeta[key]) && (typeof rawMeta[key] !== 'string' || !rawMeta[key].trim())) metaFail('meta.' + key + ' 必须是非空字符串或省略');
  }
  let asOf = null;
  if (present(rawMeta.asOf)) {
    if (!isIsoDate(rawMeta.asOf)) metaFail('meta.asOf 必须是有效 YYYY-MM-DD 日期');
    asOf = rawMeta.asOf;
  }
  let system = null;
  if (present(rawMeta.system)) {
    if (typeof rawMeta.system === 'string') system = rawMeta.system;
    else if (isObj(rawMeta.system)) system = rawMeta.system;
    else metaFail('meta.system 必须是字符串或对象');
  }
  return { ...base, capturedAt: rawMeta.capturedAt ? rawMeta.capturedAt.trim() : null, source: rawMeta.source ? rawMeta.source.trim() : null, system, asOf };
}

function parseStocks(raw) {
  const list = requireArrayPresent(raw, 'stocks');
  if (list === null) return { provided: false, rows: [], unitByKey: new Map() };
  const unitByKey = new Map();
  const rows = list.map((item, i) => {
    const where = 'stocks[' + i + ']';
    if (!isObj(item)) snapFail(where + ' 必须是对象');
    const row = {
      material: requireToken(item.material, where + '.material'),
      plant: requireToken(item.plant, where + '.plant'),
      unrestricted: nonNegative(item.unrestricted, where + '.unrestricted'),
      qualityInspection: optionalQty(item.qualityInspection, where + '.qualityInspection'),
      blocked: optionalQty(item.blocked, where + '.blocked'),
      reserved: optionalQty(item.reserved, where + '.reserved'),
      unit: optionalUnit(item.unit, where + '.unit'),
    };
    if (row.unit) {
      const key = upper(row.material) + '|' + upper(row.plant);
      const existing = unitByKey.get(key);
      if (existing && existing !== upper(row.unit)) snapFail(where + '.unit 与同物料+工厂的其他库存行单位不一致: ' + row.unit + ' ≠ ' + existing);
      unitByKey.set(key, upper(row.unit));
    }
    return row;
  });
  return { provided: true, rows, unitByKey };
}

function parseSalesOrders(raw) {
  const list = requireArrayPresent(raw, 'salesOrders');
  if (list === null) return { provided: false, rows: [] };
  const rows = list.map((o, i) => {
    const where = 'salesOrders[' + i + ']';
    if (!isObj(o)) snapFail(where + ' 必须是对象');
    if (!Array.isArray(o.items) || o.items.length === 0) snapFail(where + '.items 必须是非空数组');
    const seenItems = new Set();
    const items = o.items.map((it, j) => {
      const iw = where + '.items[' + j + ']';
      if (!isObj(it)) snapFail(iw + ' 必须是对象');
      const item = requireToken(it.item, iw + '.item', 32);
      if (seenItems.has(item)) snapFail(where + ' 出现重复行号 item: ' + item);
      seenItems.add(item);
      return {
        item,
        material: requireToken(it.material, iw + '.material'),
        plant: requireToken(it.plant, iw + '.plant'),
        orderQty: nonNegative(it.orderQty, iw + '.orderQty'),
        unit: requireToken(it.unit, iw + '.unit', 16),
        deliveredQty: optionalQty(it.deliveredQty, iw + '.deliveredQty'),
        invoicedQty: optionalQty(it.invoicedQty, iw + '.invoicedQty'),
        openQty: optionalQty(it.openQty, iw + '.openQty'),
        note: optionalText(it.note, iw + '.note'),
      };
    });
    return {
      id: requireToken(o.id, where + '.id'),
      customer: requireToken(o.customer, where + '.customer'),
      status: optionalText(o.status, where + '.status'),
      currency: optionalCurrency(o.currency, where + '.currency'),
      creditBlocked: optionalBoolean(o.creditBlocked, where + '.creditBlocked'),
      deliveryBlock: optionalBoolean(o.deliveryBlock, where + '.deliveryBlock'),
      note: optionalText(o.note, where + '.note'),
      items,
    };
  });
  return { provided: true, rows };
}

function parsePurchaseOrders(raw) {
  const list = requireArrayPresent(raw, 'purchaseOrders');
  if (list === null) return { provided: false, rows: [] };
  const rows = list.map((o, i) => {
    const where = 'purchaseOrders[' + i + ']';
    if (!isObj(o)) snapFail(where + ' 必须是对象');
    if (!Array.isArray(o.items) || o.items.length === 0) snapFail(where + '.items 必须是非空数组');
    const seenItems = new Set();
    const items = o.items.map((it, j) => {
      const iw = where + '.items[' + j + ']';
      if (!isObj(it)) snapFail(iw + ' 必须是对象');
      const item = requireToken(it.item, iw + '.item', 32);
      if (seenItems.has(item)) snapFail(where + ' 出现重复行号 item: ' + item);
      seenItems.add(item);
      return {
        item,
        material: requireToken(it.material, iw + '.material'),
        plant: requireToken(it.plant, iw + '.plant'),
        orderQty: nonNegative(it.orderQty, iw + '.orderQty'),
        unit: requireToken(it.unit, iw + '.unit', 16),
        receivedQty: optionalQty(it.receivedQty, iw + '.receivedQty'),
        invoicedQty: optionalQty(it.invoicedQty, iw + '.invoicedQty'),
        deliveryDate: optionalDate(it.deliveryDate, iw + '.deliveryDate'),
        note: optionalText(it.note, iw + '.note'),
      };
    });
    return {
      id: requireToken(o.id, where + '.id'),
      vendor: requireToken(o.vendor, where + '.vendor'),
      status: optionalText(o.status, where + '.status'),
      currency: optionalCurrency(o.currency, where + '.currency'),
      note: optionalText(o.note, where + '.note'),
      items,
    };
  });
  return { provided: true, rows };
}

function parseDeliveries(raw, salesOrders) {
  const list = requireArrayPresent(raw, 'deliveries');
  if (list === null) return { provided: false, rows: [] };
  const soMap = new Map(salesOrders.rows.map((o) => [o.id, o]));
  const rows = list.map((d, i) => {
    const where = 'deliveries[' + i + ']';
    if (!isObj(d)) snapFail(where + ' 必须是对象');
    const id = requireToken(d.id, where + '.id');
    const orderId = requireToken(d.orderId, where + '.orderId');
    const order = soMap.get(orderId);
    if (!order) snapFail(where + '.orderId 引用未知销售订单: ' + orderId);
    if (!DELIVERY_STATUSES.includes(d.status)) snapFail(where + '.status 必须是 open、inTransit、goodsIssued 或 cancelled');
    if (!Array.isArray(d.items) || d.items.length === 0) snapFail(where + '.items 必须是非空数组');
    const orderMaterials = new Set(order.items.map((it) => upper(it.material)));
    const seenItems = new Set();
    const items = d.items.map((it, j) => {
      const iw = where + '.items[' + j + ']';
      if (!isObj(it)) snapFail(iw + ' 必须是对象');
      const item = requireToken(it.item, iw + '.item', 32);
      if (seenItems.has(item)) snapFail(where + ' 出现重复行号 item: ' + item);
      seenItems.add(item);
      const material = requireToken(it.material, iw + '.material');
      if (!orderMaterials.has(upper(material))) snapFail(iw + '.material 未在关联销售订单 ' + orderId + ' 的行项目中出现: ' + material);
      const qty = nonNegative(it.qty, iw + '.qty');
      let goodsIssueStatus = null;
      if (present(it.goodsIssueStatus)) {
        if (!GOODS_ISSUE_STATUSES.includes(it.goodsIssueStatus)) snapFail(iw + '.goodsIssueStatus 必须是 posted 或 notPosted');
        goodsIssueStatus = it.goodsIssueStatus;
      }
      return {
        item,
        material,
        qty,
        goodsIssueStatus,
        goodsIssueDerived: goodsIssueStatus === null,
        effectiveGoodsIssueStatus: goodsIssueStatus !== null ? goodsIssueStatus : (d.status === 'goodsIssued' ? 'posted' : 'notPosted'),
        note: optionalText(it.note, iw + '.note'),
      };
    });
    return { id, orderId, status: d.status, note: optionalText(d.note, where + '.note'), items };
  });
  return { provided: true, rows };
}

function parseInvoices(raw, salesOrders, purchaseOrders) {
  const list = requireArrayPresent(raw, 'invoices');
  if (list === null) return { provided: false, rows: [] };
  const soMap = new Map(salesOrders.rows.map((o) => [o.id, o]));
  const poMap = new Map(purchaseOrders.rows.map((o) => [o.id, o]));
  const rows = list.map((inv, i) => {
    const where = 'invoices[' + i + ']';
    if (!isObj(inv)) snapFail(where + ' 必须是对象');
    const id = requireToken(inv.id, where + '.id');
    if (!INVOICE_KINDS.includes(inv.kind)) snapFail(where + '.kind 必须是 sales 或 purchase');
    const kind = inv.kind;
    const orderId = requireToken(inv.orderId, where + '.orderId');
    const order = kind === 'sales' ? soMap.get(orderId) : poMap.get(orderId);
    if (!order) snapFail(where + '.orderId 引用未知' + (kind === 'sales' ? '销售订单' : '采购订单') + ': ' + orderId);
    if (!INVOICE_STATUSES.includes(inv.status)) snapFail(where + '.status 必须是 posted、blocked、parked 或 open');
    const amount = optionalQty(inv.amount, where + '.amount');
    const currency = optionalCurrency(inv.currency, where + '.currency');
    if (currency && order.currency && currency !== order.currency) snapFail(where + '.currency 与关联订单币种不一致: ' + currency + ' ≠ ' + order.currency);
    if (present(inv.items) && !Array.isArray(inv.items)) snapFail(where + '.items 必须是数组或省略');
    let items = null;
    if (Array.isArray(inv.items)) {
      const orderMaterials = new Set(order.items.map((it) => upper(it.material)));
      const seen = new Set();
      items = inv.items.map((it, j) => {
        const iw = where + '.items[' + j + ']';
        if (!isObj(it)) snapFail(iw + ' 必须是对象');
        const material = requireToken(it.material, iw + '.material');
        if (!orderMaterials.has(upper(material))) snapFail(iw + '.material 未在关联订单 ' + orderId + ' 的行项目中出现: ' + material);
        if (seen.has(upper(material))) snapFail(where + ' 的发票行项目出现重复物料: ' + material);
        seen.add(upper(material));
        return { material, qty: optionalQty(it.qty, iw + '.qty'), amount: optionalQty(it.amount, iw + '.amount') };
      });
    }
    return { id, kind, orderId, status: inv.status, amount, currency, resolvedCurrency: currency || order.currency || null, items, note: optionalText(inv.note, where + '.note') };
  });
  return { provided: true, rows };
}

function parseRequestedActions(raw, documentIndex) {
  const list = requireArrayPresent(raw, 'requestedActions');
  if (list === null) return { provided: false, rows: [] };
  const rows = list.map((a, i) => {
    const where = 'requestedActions[' + i + ']';
    if (!isObj(a)) snapFail(where + ' 必须是对象');
    if (!REQUESTED_ACTIONS.includes(a.action)) snapFail(where + '.action 必须是以下之一: ' + REQUESTED_ACTIONS.join(', '));
    const docId = optionalToken(a.docId, where + '.docId');
    if (docId && !documentIndex.has(docId)) snapFail(where + '.docId 引用未知单据: ' + docId);
    const material = optionalToken(a.material, where + '.material');
    const plant = optionalToken(a.plant, where + '.plant');
    const qty = optionalQty(a.qty, where + '.qty');
    const unit = optionalUnit(a.unit, where + '.unit');
    if (docId && material && unit) {
      const entry = documentIndex.get(docId);
      const units = new Set();
      if (Array.isArray(entry.doc.items)) {
        for (const it of entry.doc.items) {
          if (isObj(it) && typeof it.material === 'string' && upper(it.material) === upper(material) && typeof it.unit === 'string') units.add(upper(it.unit));
        }
      }
      if (units.size > 0 && !units.has(upper(unit))) snapFail(where + '.unit 与单据 ' + docId + ' 中物料 ' + material + ' 的单位不一致: ' + unit);
    }
    return { action: a.action, docId, material, plant, qty, unit, note: optionalText(a.note, where + '.note') };
  });
  return { provided: true, rows };
}

export function parseBusinessSnapshot(snapshot, { sha256 = '' } = {}) {
  if (!isObj(snapshot)) throw new CliError('INVALID_SNAPSHOT', '快照顶层必须是 JSON 对象');
  if (snapshot.schemaVersion !== BUSINESS_SNAPSHOT_VERSION) throw new CliError('UNSUPPORTED_SNAPSHOT_VERSION', '仅支持 schemaVersion: 1 的业务快照');
  if (!isObj(snapshot.meta)) metaFail('快照缺少 meta 对象');
  const meta = normalizeMeta(snapshot.meta, sha256);
  const stocks = parseStocks(snapshot.stocks);
  const salesOrders = parseSalesOrders(snapshot.salesOrders);
  const purchaseOrders = parsePurchaseOrders(snapshot.purchaseOrders);
  const deliveries = parseDeliveries(snapshot.deliveries, salesOrders);
  const invoices = parseInvoices(snapshot.invoices, salesOrders, purchaseOrders);
  const documentIndex = new Map();
  const addDocuments = (type, rows) => {
    for (const doc of rows) {
      if (documentIndex.has(doc.id)) snapFail('重复单据 ID: ' + doc.id + '（销售订单、采购订单、交货单、发票的单据 ID 必须全局唯一）');
      documentIndex.set(doc.id, { type, id: doc.id, doc });
    }
  };
  addDocuments('salesOrder', salesOrders.rows);
  addDocuments('purchaseOrder', purchaseOrders.rows);
  addDocuments('delivery', deliveries.rows);
  addDocuments('invoice', invoices.rows);
  const requestedActions = parseRequestedActions(snapshot.requestedActions, documentIndex);
  if (![stocks, salesOrders, purchaseOrders, deliveries, invoices, requestedActions].some((d) => d.provided)) {
    snapFail('快照至少需要提供 stocks、salesOrders、purchaseOrders、deliveries、invoices、requestedActions 之一');
  }
  for (const [key, unit] of stocks.unitByKey) {
    const checkItems = (doc, type) => {
      for (const it of doc.items) {
        if (upper(it.material) + '|' + upper(it.plant) === key && upper(it.unit) !== unit) {
          snapFail('单位不一致: ' + type + '[' + doc.id + '] 行 ' + it.item + ' 的单位 ' + it.unit + ' 与同物料+工厂库存记录单位 ' + unit + ' 不一致');
        }
      }
    };
    for (const o of salesOrders.rows) checkItems(o, 'salesOrders');
    for (const o of purchaseOrders.rows) checkItems(o, 'purchaseOrders');
  }
  return { meta, stocks, salesOrders, purchaseOrders, deliveries, invoices, requestedActions, documentIndex };
}


function aggregateStockRows(rows) {
  const unrestricted = round6(rows.reduce((s, r) => s + r.unrestricted, 0));
  const allQI = rows.every((r) => r.qualityInspection !== null);
  const qualityInspection = allQI ? round6(rows.reduce((s, r) => s + r.qualityInspection, 0)) : null;
  const allBlocked = rows.every((r) => r.blocked !== null);
  const blocked = allBlocked ? round6(rows.reduce((s, r) => s + r.blocked, 0)) : null;
  const allReserved = rows.every((r) => r.reserved !== null);
  const reserved = allReserved ? round6(rows.reduce((s, r) => s + r.reserved, 0)) : null;
  const candidate = reserved !== null ? Math.max(0, round6(unrestricted - reserved)) : unrestricted;
  let unit = null;
  for (const r of rows) { if (r.unit) { unit = r.unit; break; } }
  return { unrestricted, qualityInspection, blocked, reserved, reservedProvided: allReserved, candidate, unit };
}

function sumQtyInfo(entries) {
  let sum = 0;
  let unknown = 0;
  const units = new Set();
  for (const e of entries) {
    if (e.qty === null || e.qty === undefined) { unknown += 1; continue; }
    sum = round6(sum + e.qty);
    if (e.unit) units.add(e.unit);
  }
  return { sum, unknown, unit: units.size === 1 ? [...units][0] : '' };
}

function openQtyQuiet(item) {
  if (item.openQty !== null) return { openQty: round6(item.openQty), openSource: 'provided' };
  if (item.deliveredQty !== null) return { openQty: round6(Math.max(0, item.orderQty - item.deliveredQty)), openSource: 'calculated' };
  return { openQty: null, openSource: 'missing' };
}

function unreceivedQuiet(item) {
  return item.receivedQty !== null ? round6(Math.max(0, item.orderQty - item.receivedQty)) : null;
}

function unitForOrderMaterial(order, material) {
  const found = order.items.find((it) => upper(it.material) === upper(material));
  return found ? found.unit : '';
}

export function analyzeBusinessAssist(snapshot, { intent, docId = null, t, sha256 = '' } = {}) {
  if (typeof t !== 'function') throw new Error('business-assist 需要注入语言翻译函数 t');
  if (!intent) throw new CliError('INTENT_REQUIRED', '必须提供 --intent <意图>；可选值：' + INTENTS.join('、'));
  if (!INTENTS.includes(intent)) throw new CliError('UNKNOWN_INTENT', '未识别的意图: ' + intent + '；可选值：' + INTENTS.join('、'));
  const targetDoc = docId === null || docId === undefined ? null : (String(docId).trim() || null);
  if (intent === 'action-plan' && targetDoc) throw new CliError('INVALID_ARGUMENTS', 'action-plan 不使用 --doc；请在 requestedActions[].docId 中引用单据');
  const model = parseBusinessSnapshot(snapshot, { sha256 });
  const NS = 'businessAssist';
  const T = (suffix, vars) => t(NS + '.' + suffix, vars);
  const TList = (suffix) => {
    const value = t.raw(NS + '.' + suffix);
    if (!Array.isArray(value)) throw new Error('MISSING_I18N: ' + NS + '.' + suffix);
    return value;
  };
  const findings = [];
  const findingKeys = new Set();
  function addFinding(code, { category, severity, subject = {}, vars = {}, evidence = [], extraKey = '' } = {}) {
    const cleanSubject = { docId: subject.docId || null, item: subject.item || null, material: subject.material || null, plant: subject.plant || null };
    const key = [code, cleanSubject.docId || '', cleanSubject.item || '', cleanSubject.material || '', cleanSubject.plant || '', extraKey].join('|');
    if (findingKeys.has(key)) return null;
    findingKeys.add(key);
    const finding = {
      id: 'BA-' + String(findings.length + 1).padStart(3, '0'),
      code,
      category,
      severity,
      title: T('findings.' + code + '.title'),
      detail: T('findings.' + code + '.detail', vars),
      evidence: evidence.slice(),
      subject: cleanSubject,
    };
    findings.push(finding);
    return finding;
  }
  const evField = (source, field, value) => T('evidence.field', { source, field, value: String(value) });
  const evDatasetMissing = (dataset) => T('evidence.datasetMissing', { dataset });
  const evNoLinked = (dataset, field, value) => T('evidence.noLinked', { dataset, field, value });
  const evStockAgg = (info) => info.reserved !== null
    ? T('evidence.stockAgg', { refs: info.refs, material: info.material, plant: info.plant, unrestricted: fmtNum(info.unrestricted), reserved: fmtNum(info.reserved), candidate: fmtNum(info.candidate) })
    : T('evidence.stockNoReserved', { refs: info.refs, material: info.material, plant: info.plant, unrestricted: fmtNum(info.unrestricted), candidate: fmtNum(info.candidate) });

  const stockCache = new Map();
  function getStockInfo(material, plant) {
    const key = upper(material) + '|' + upper(plant);
    if (stockCache.has(key)) return stockCache.get(key);
    const matched = model.stocks.rows.map((row, index) => ({ row, index })).filter((x) => upper(x.row.material) === upper(material) && upper(x.row.plant) === upper(plant));
    let info = null;
    if (matched.length) {
      const agg = aggregateStockRows(matched.map((x) => x.row));
      info = { key, material: matched[0].row.material, plant: matched[0].row.plant, ...agg, refs: matched.map((x) => x.index).join(', ') };
    }
    stockCache.set(key, info);
    return info;
  }
  const stockImpacts = [];
  const stockImpactByKey = new Map();
  function stockImpact(material, plant) {
    const key = upper(material) + '|' + upper(plant);
    if (stockImpactByKey.has(key)) return stockImpactByKey.get(key);
    const info = getStockInfo(material, plant);
    const row = info
      ? { key, material: info.material, plant: info.plant, provided: true, unrestricted: info.unrestricted, qualityInspection: info.qualityInspection, blocked: info.blocked, reserved: info.reserved, reservedProvided: info.reservedProvided, candidate: info.candidate, unit: info.unit, rowRefs: info.refs }
      : { key, material, plant, provided: false, unrestricted: null, qualityInspection: null, blocked: null, reserved: null, reservedProvided: false, candidate: null, unit: null, rowRefs: '' };
    const entry = { row, info };
    stockImpacts.push(row);
    stockImpactByKey.set(key, entry);
    return entry;
  }
  function stockQualityChecks(info, subject, material, plant) {
    const evidence = [evStockAgg(info)];
    if (info.reserved === null) {
      addFinding('RESERVED_NOT_PROVIDED', {
        category: 'gap', severity: 'medium', subject, vars: { material, plant }, evidence: [T('evidence.reservedIncomplete', { refs: info.refs, material, plant, candidate: fmtNum(info.candidate) })],
      });
    }
    if (info.reserved !== null && info.reserved > info.unrestricted) {
      addFinding('RESERVED_EXCEEDS_UNRESTRICTED', {
        category: 'risk', severity: 'low', subject, vars: { material, plant, reserved: fmtNum(info.reserved), unrestricted: fmtNum(info.unrestricted) }, evidence,
      });
    }
    const q = info.qualityInspection;
    const b = info.blocked;
    if ((q !== null && q > 0) || (b !== null && b > 0)) {
      addFinding('QUALITY_OR_BLOCKED_STOCK', {
        category: 'info', severity: 'low', subject,
        vars: { material, plant, quality: q === null ? T('statuses.notProvided') : fmtNum(q), blocked: b === null ? T('statuses.notProvided') : fmtNum(b) },
        evidence,
      });
    }
  }

  function salesOrderDocRecord(order) {
    const openInfo = sumQtyInfo(order.items.map((it) => ({ qty: openQtyQuiet(it).openQty, unit: it.unit })));
    return {
      type: 'salesOrder', id: order.id, status: order.status, statusLabel: order.status || T('statuses.notProvided'),
      detail: T('docDetails.salesOrder', { customer: order.customer, lines: order.items.length, open: qtyText(openInfo.sum, openInfo.unit), unknown: openInfo.unknown }),
    };
  }
  function purchaseOrderDocRecord(order) {
    const recv = sumQtyInfo(order.items.map((it) => ({ qty: it.receivedQty, unit: it.unit })));
    const openLines = order.items.filter((it) => it.receivedQty === null || it.receivedQty < it.orderQty).length;
    return {
      type: 'purchaseOrder', id: order.id, status: order.status, statusLabel: order.status || T('statuses.notProvided'),
      detail: T('docDetails.purchaseOrder', { vendor: order.vendor, lines: order.items.length, received: qtyText(recv.sum, recv.unit), openLines }),
    };
  }
  function deliveryDocRecord(d) {
    return { type: 'delivery', id: d.id, status: d.status, statusLabel: T('deliveryStatuses.' + d.status), detail: T('docDetails.delivery', { orderId: d.orderId, lines: d.items.length }) };
  }
  function invoiceDocRecord(inv) {
    const amount = inv.amount === null ? T('statuses.amountNotProvided') : qtyText(inv.amount, inv.resolvedCurrency || '');
    return { type: 'invoice', id: inv.id, status: inv.status, statusLabel: T('invoiceStatuses.' + inv.status), detail: T('docDetails.invoice', { orderId: inv.orderId, amount }) };
  }
  function docRecordFor(entry) {
    if (entry.type === 'salesOrder') return salesOrderDocRecord(entry.doc);
    if (entry.type === 'purchaseOrder') return purchaseOrderDocRecord(entry.doc);
    if (entry.type === 'delivery') return deliveryDocRecord(entry.doc);
    return invoiceDocRecord(entry.doc);
  }

  function invoiceChecks(inv, orderId) {
    if (inv.status !== 'posted') {
      addFinding('INVOICE_NOT_POSTED', {
        category: 'risk', severity: 'medium', subject: { docId: inv.id },
        vars: { invoiceId: inv.id, orderId, status: T('invoiceStatuses.' + inv.status) },
        evidence: [evField('invoices[' + inv.id + ']', 'status', inv.status)],
      });
    }
    if (inv.amount === null) {
      addFinding('INVOICE_AMOUNT_NOT_PROVIDED', {
        category: 'gap', severity: 'low', subject: { docId: inv.id }, vars: { invoiceId: inv.id, orderId },
        evidence: [T('evidence.invoiceAmountMissing', { invoiceId: inv.id })],
      });
    }
    if (inv.items === null) {
      addFinding('INVOICE_ITEMS_NOT_PROVIDED', {
        category: 'gap', severity: 'low', subject: { docId: inv.id }, vars: { invoiceId: inv.id, orderId },
        evidence: [T('evidence.invoiceItemsMissing', { invoiceId: inv.id })],
      });
    }
  }

  function analyzeSalesLine(order, item) {
    const orderRef = 'salesOrders[' + order.id + ']';
    const subject = { docId: order.id, item: item.item, material: item.material, plant: item.plant };
    const base = { orderId: order.id, item: item.item, material: item.material, plant: item.plant, unit: item.unit };
    const line = openQtyQuiet(item);
    const deliveredProvided = item.deliveredQty !== null;
    const openProvided = item.openQty !== null;
    const itemRef = orderRef + '.items[' + item.item + ']';
    if (!openProvided && !deliveredProvided) {
      addFinding('OPEN_QTY_NOT_PROVIDED', {
        category: 'gap', severity: 'medium', subject, vars: base,
        evidence: [T('evidence.missingField', { source: itemRef, fields: 'deliveredQty, openQty' })],
      });
    }
    if (openProvided && !deliveredProvided) {
      addFinding('DELIVERED_QTY_NOT_PROVIDED', {
        category: 'gap', severity: 'low', subject, vars: base,
        evidence: [T('evidence.missingField', { source: itemRef, fields: 'deliveredQty' }), T('evidence.declaredOpen', { source: orderRef, item: item.item, open: fmtNum(line.openQty) })],
      });
    }
    if (deliveredProvided && openProvided) {
      const expected = round6(Math.max(0, item.orderQty - item.deliveredQty));
      if (expected !== round6(item.openQty)) {
        const diff = round6(item.openQty - expected);
        addFinding('OPEN_QTY_MISMATCH', {
          category: 'risk', severity: 'medium', subject,
          vars: { ...base, declared: fmtNum(item.openQty), expected: fmtNum(expected), diff: fmtNum(diff) },
          evidence: [T('evidence.declaredOpen', { source: orderRef, item: item.item, open: fmtNum(item.openQty) }), T('evidence.calcOpen', { source: orderRef, item: item.item, orderQty: fmtNum(item.orderQty), deliveredQty: fmtNum(item.deliveredQty), open: fmtNum(expected) })],
        });
      }
    }
    if (deliveredProvided && item.deliveredQty > item.orderQty) {
      const excess = round6(item.deliveredQty - item.orderQty);
      addFinding('OVER_DELIVERED', {
        category: 'risk', severity: 'medium', subject,
        vars: { ...base, orderQty: fmtNum(item.orderQty), deliveredQty: fmtNum(item.deliveredQty), excess: fmtNum(excess) },
        evidence: [T('evidence.compareQty', { left: 'deliveredQty', leftQty: fmtNum(item.deliveredQty), right: 'orderQty', rightQty: fmtNum(item.orderQty), diff: fmtNum(excess) })],
      });
    }
    if (deliveredProvided && item.invoicedQty !== null && item.invoicedQty > item.deliveredQty) {
      const diff = round6(item.invoicedQty - item.deliveredQty);
      addFinding('INVOICED_QTY_EXCEEDS_DELIVERED', {
        category: 'risk', severity: 'medium', subject,
        vars: { ...base, invoicedQty: fmtNum(item.invoicedQty), deliveredQty: fmtNum(item.deliveredQty), diff: fmtNum(diff) },
        evidence: [T('evidence.compareQty', { left: 'invoicedQty', leftQty: fmtNum(item.invoicedQty), right: 'deliveredQty', rightQty: fmtNum(item.deliveredQty), diff: fmtNum(diff) })],
      });
    }
    return line;
  }

  function analyzePurchaseLine(order, item) {
    const orderRef = 'purchaseOrders[' + order.id + ']';
    const subject = { docId: order.id, item: item.item, material: item.material, plant: item.plant };
    const base = { poId: order.id, item: item.item, material: item.material, plant: item.plant, unit: item.unit };
    const itemRef = orderRef + '.items[' + item.item + ']';
    const receivedProvided = item.receivedQty !== null;
    const unreceived = unreceivedQuiet(item);
    if (!receivedProvided) {
      addFinding('RECEIVED_QTY_NOT_PROVIDED', {
        category: 'gap', severity: 'medium', subject, vars: base,
        evidence: [T('evidence.missingField', { source: itemRef, fields: 'receivedQty' })],
      });
    }
    if (receivedProvided && item.receivedQty > item.orderQty) {
      const excess = round6(item.receivedQty - item.orderQty);
      addFinding('OVER_RECEIVED', {
        category: 'risk', severity: 'medium', subject,
        vars: { ...base, orderQty: fmtNum(item.orderQty), receivedQty: fmtNum(item.receivedQty), excess: fmtNum(excess) },
        evidence: [T('evidence.compareQty', { left: 'receivedQty', leftQty: fmtNum(item.receivedQty), right: 'orderQty', rightQty: fmtNum(item.orderQty), diff: fmtNum(excess) })],
      });
    }
    if (item.invoicedQty === null) {
      addFinding('INVOICED_QTY_NOT_PROVIDED', {
        category: 'gap', severity: 'low', subject, vars: base,
        evidence: [T('evidence.missingField', { source: itemRef, fields: 'invoicedQty' })],
      });
    } else if (receivedProvided) {
      if (item.invoicedQty > item.receivedQty) {
        const diff = round6(item.invoicedQty - item.receivedQty);
        addFinding('INVOICE_QTY_EXCEEDS_RECEIVED', {
          category: 'risk', severity: 'medium', subject,
          vars: { ...base, invoicedQty: fmtNum(item.invoicedQty), receivedQty: fmtNum(item.receivedQty), diff: fmtNum(diff) },
          evidence: [T('evidence.compareQty', { left: 'invoicedQty', leftQty: fmtNum(item.invoicedQty), right: 'receivedQty', rightQty: fmtNum(item.receivedQty), diff: fmtNum(diff) })],
        });
      } else if (item.invoicedQty < item.receivedQty) {
        const diff = round6(item.receivedQty - item.invoicedQty);
        addFinding('RECEIVED_NOT_INVOICED', {
          category: 'risk', severity: 'low', subject,
          vars: { ...base, invoicedQty: fmtNum(item.invoicedQty), receivedQty: fmtNum(item.receivedQty), diff: fmtNum(diff) },
          evidence: [T('evidence.compareQty', { left: 'receivedQty', leftQty: fmtNum(item.receivedQty), right: 'invoicedQty', rightQty: fmtNum(item.invoicedQty), diff: fmtNum(diff) })],
        });
      }
    }
    let overdueDays = null;
    if (unreceived !== null && unreceived > 0) {
      if (item.deliveryDate === null) {
        addFinding('DELIVERY_DATE_NOT_PROVIDED', {
          category: 'gap', severity: 'low', subject, vars: base,
          evidence: [T('evidence.missingField', { source: itemRef, fields: 'deliveryDate' })],
        });
      } else if (model.meta.asOf === null) {
        addFinding('ASOF_NOT_PROVIDED', {
          category: 'gap', severity: 'low', subject, vars: { ...base, deliveryDate: item.deliveryDate },
          evidence: [T('evidence.missingField', { source: 'snapshot.meta', fields: 'asOf' }), evField(itemRef, 'deliveryDate', item.deliveryDate)],
        });
      } else if (item.deliveryDate < model.meta.asOf) {
        overdueDays = Math.round((parseIsoToUtc(model.meta.asOf) - parseIsoToUtc(item.deliveryDate)) / 86400000);
        addFinding('OVERDUE_UNRECEIVED', {
          category: 'risk', severity: 'medium', subject,
          vars: { ...base, unreceived: fmtNum(unreceived), deliveryDate: item.deliveryDate, asOf: model.meta.asOf, days: overdueDays },
          evidence: [
            T('evidence.calcUnreceived', { source: orderRef, item: item.item, orderQty: fmtNum(item.orderQty), receivedQty: fmtNum(item.receivedQty), unreceived: fmtNum(unreceived) }),
            T('evidence.overdue', { deliveryDate: item.deliveryDate, asOf: model.meta.asOf, days: overdueDays }),
          ],
        });
      }
    }
    const status = !receivedProvided ? 'unknown' : (unreceived <= 0 ? 'received' : 'open');
    return { receivedProvided, unreceived, overdueDays, status };
  }

  function analyzeSalesOrder(order, { mode }) {
    const impact = mode === 'impact';
    const deliveriesProvided = model.deliveries.provided;
    const invoicesProvided = model.invoices.provided;
    const linkedDeliveries = deliveriesProvided ? model.deliveries.rows.filter((d) => d.orderId === order.id) : [];
    const linkedInvoices = invoicesProvided ? model.invoices.rows.filter((inv) => inv.kind === 'sales' && inv.orderId === order.id) : [];
    if (!deliveriesProvided) {
      addFinding('DELIVERIES_NOT_PROVIDED', { category: 'gap', severity: 'medium', subject: { docId: order.id }, vars: { orderId: order.id }, evidence: [evDatasetMissing('deliveries')] });
    }
    if (impact && !invoicesProvided) {
      addFinding('INVOICES_NOT_PROVIDED', { category: 'gap', severity: 'medium', subject: { docId: order.id }, vars: { orderId: order.id }, evidence: [evDatasetMissing('invoices')] });
    }
    const missingFlags = [];
    if (order.creditBlocked === null) missingFlags.push('creditBlocked');
    if (order.deliveryBlock === null) missingFlags.push('deliveryBlock');
    if (missingFlags.length) {
      addFinding('ORDER_BLOCK_FLAGS_NOT_PROVIDED', {
        category: 'gap', severity: 'medium', subject: { docId: order.id }, vars: { orderId: order.id, fields: missingFlags.join(', ') },
        evidence: [T('evidence.missingField', { source: 'salesOrders[' + order.id + ']', fields: missingFlags.join(', ') })],
      });
    }
    if (order.creditBlocked === true) {
      addFinding('CREDIT_BLOCK', { category: 'risk', severity: 'high', subject: { docId: order.id }, vars: { orderId: order.id }, evidence: [evField('salesOrders[' + order.id + ']', 'creditBlocked', 'true')] });
    }
    if (order.deliveryBlock === true) {
      addFinding('DELIVERY_BLOCK', { category: 'risk', severity: 'high', subject: { docId: order.id }, vars: { orderId: order.id }, evidence: [evField('salesOrders[' + order.id + ']', 'deliveryBlock', 'true')] });
    }
    const pendingItems = [];
    if (deliveriesProvided) {
      for (const d of linkedDeliveries) {
        if (d.status === 'cancelled') {
          if (impact) addFinding('DELIVERY_CANCELLED', { category: 'info', severity: 'low', subject: { docId: d.id }, vars: { deliveryId: d.id, orderId: order.id }, evidence: [evField('deliveries[' + d.id + ']', 'status', d.status)] });
          continue;
        }
        if (impact && d.status === 'goodsIssued') {
          addFinding('GOODS_ISSUED_TIMING', { category: 'info', severity: 'low', subject: { docId: d.id }, vars: { deliveryId: d.id }, evidence: [evField('deliveries[' + d.id + ']', 'status', d.status)] });
        }
        const pend = d.items.filter((di) => di.effectiveGoodsIssueStatus !== 'posted');
        if (pend.length) {
          for (const di of pend) pendingItems.push({ deliveryId: d.id, orderId: order.id, item: di.item, material: di.material, qty: di.qty, unit: unitForOrderMaterial(order, di.material) });
          const total = round6(pend.reduce((s, di) => s + di.qty, 0));
          const units = unique(pend.map((di) => unitForOrderMaterial(order, di.material)).filter(Boolean));
          const unit = units.length === 1 ? units[0] : '';
          const evidence = [evField('deliveries[' + d.id + ']', 'status', d.status)].concat(pend.map((di) => T('evidence.deliveryLine', {
            deliveryId: d.id, item: di.item, qty: fmtNum(di.qty), goodsIssueStatus: di.goodsIssueStatus !== null ? di.goodsIssueStatus : T('goodsIssueDerived', { status: d.status, effective: di.effectiveGoodsIssueStatus }),
          })));
          addFinding('DELIVERY_NOT_ISSUED', {
            category: 'risk', severity: 'medium', subject: { docId: d.id },
            vars: { orderId: order.id, deliveryId: d.id, lines: pend.length, qty: qtyText(total, unit) }, evidence,
          });
        }
      }
    }
    if (impact) {
      if (deliveriesProvided && linkedDeliveries.length === 0) {
        addFinding('NO_LINKED_DELIVERIES', { category: 'info', severity: 'low', subject: { docId: order.id }, vars: { orderId: order.id }, evidence: [evNoLinked('deliveries', 'orderId', order.id)] });
      }
      if (invoicesProvided && linkedInvoices.length === 0) {
        addFinding('NO_LINKED_INVOICES', { category: 'info', severity: 'low', subject: { docId: order.id }, vars: { orderId: order.id }, evidence: [evNoLinked('invoices', 'orderId', order.id)] });
      }
      for (const inv of linkedInvoices) invoiceChecks(inv, order.id);
    }
    const items = [];
    const openItems = [];
    for (const item of order.items) {
      const line = analyzeSalesLine(order, item);
      const subject = { docId: order.id, item: item.item, material: item.material, plant: item.plant };
      const base = { orderId: order.id, item: item.item, material: item.material, plant: item.plant, unit: item.unit };
      const reasonCodes = [];
      let status = 'unknown';
      let stockInfo = null;
      let candidate = null;
      let shortfall = null;
      if (line.openQty !== null && line.openQty <= 0) {
        status = 'fulfilled';
      } else {
        if (line.openQty === null) reasonCodes.push('OPEN_QTY_NOT_PROVIDED');
        const entry = stockImpact(item.material, item.plant);
        stockInfo = entry.info;
        if (!stockInfo) {
          reasonCodes.push('STOCK_NOT_PROVIDED');
          addFinding('STOCK_NOT_PROVIDED', {
            category: 'gap', severity: 'medium', subject, vars: { material: item.material, plant: item.plant },
            evidence: [T('evidence.stockMissing', { material: item.material, plant: item.plant })],
          });
          status = 'unknown';
        } else {
          candidate = stockInfo.candidate;
          stockQualityChecks(stockInfo, subject, item.material, item.plant);
          if (stockInfo.reserved === null) reasonCodes.push('RESERVED_NOT_PROVIDED');
          if (line.openQty === null) {
            status = 'unknown';
          } else if (line.openQty > candidate) {
            status = candidate > 0 ? 'partial' : 'insufficient';
            shortfall = round6(line.openQty - candidate);
            reasonCodes.push('STOCK_INSUFFICIENT');
            const evidence = [evStockAgg(stockInfo)];
            if (line.openSource === 'calculated') evidence.push(T('evidence.calcOpen', { source: 'salesOrders[' + order.id + ']', item: item.item, orderQty: fmtNum(item.orderQty), deliveredQty: fmtNum(item.deliveredQty), open: fmtNum(line.openQty) }));
            else evidence.push(T('evidence.declaredOpen', { source: 'salesOrders[' + order.id + ']', item: item.item, open: fmtNum(line.openQty) }));
            addFinding('STOCK_INSUFFICIENT', {
              category: 'risk', severity: 'high', subject,
              vars: { ...base, open: qtyText(line.openQty, item.unit), candidate: qtyText(candidate, item.unit), shortfall: qtyText(shortfall, item.unit), status: T('itemStatuses.order.' + status) },
              evidence,
            });
          } else {
            status = 'available';
          }
        }
      }
      const pendingQty = round6(pendingItems.filter((p) => upper(p.material) === upper(item.material)).reduce((s, p) => s + p.qty, 0));
      if (status !== 'fulfilled') {
        if (pendingQty > 0) reasonCodes.push('DELIVERY_NOT_ISSUED');
        if (order.creditBlocked === true) reasonCodes.push('CREDIT_BLOCK');
        if (order.deliveryBlock === true) reasonCodes.push('DELIVERY_BLOCK');
      }
      items.push({
        item: item.item, material: item.material, plant: item.plant, unit: item.unit,
        orderQty: item.orderQty, deliveredQty: item.deliveredQty, invoicedQty: item.invoicedQty,
        openQty: line.openQty, openSource: line.openSource, status,
        stock: stockInfo ? { key: stockInfo.key, unrestricted: stockInfo.unrestricted, qualityInspection: stockInfo.qualityInspection, blocked: stockInfo.blocked, reserved: stockInfo.reserved, reservedProvided: stockInfo.reservedProvided, candidate: stockInfo.candidate } : null,
        candidate, shortfall, pendingDeliveryQty: pendingQty, reasonCodes: unique(reasonCodes), note: item.note,
      });
      if (line.openQty === null) {
        openItems.push({ kind: 'sales-open-qty-unknown', docId: order.id, item: item.item, material: item.material, plant: item.plant, qty: null, unit: item.unit, detail: T('openItems.salesOpenUnknown', { orderId: order.id, item: item.item, material: item.material, plant: item.plant }) });
      } else if (line.openQty > 0) {
        openItems.push({ kind: 'sales-open-qty', docId: order.id, item: item.item, material: item.material, plant: item.plant, qty: line.openQty, unit: item.unit, detail: T('openItems.salesOpen', { orderId: order.id, item: item.item, material: item.material, plant: item.plant, qty: fmtNum(line.openQty), unit: item.unit }) });
      }
    }
    for (const p of pendingItems) {
      openItems.push({ kind: 'delivery-pending-issue', docId: p.deliveryId, orderId: p.orderId, item: p.item, material: p.material, qty: p.qty, unit: p.unit, detail: T('openItems.deliveryPending', { deliveryId: p.deliveryId, orderId: p.orderId, item: p.item, material: p.material, qty: fmtNum(p.qty), unit: p.unit }) });
    }
    if (impact) {
      for (const inv of linkedInvoices) {
        if (inv.status !== 'posted') {
          openItems.push({ kind: 'invoice-not-posted', docId: inv.id, orderId: order.id, status: inv.status, amount: inv.amount, currency: inv.resolvedCurrency, detail: T('openItems.invoiceNotPosted', { invoiceId: inv.id, orderId: order.id, status: T('invoiceStatuses.' + inv.status) }) });
        }
      }
    }
    const documents = [salesOrderDocRecord(order)];
    for (const d of linkedDeliveries) documents.push(deliveryDocRecord(d));
    for (const inv of linkedInvoices) documents.push(invoiceDocRecord(inv));
    return { mode, order, items, documents, openItems };
  }

  function analyzePurchaseOrder(order, { mode }) {
    const impact = mode === 'impact';
    const invoicesProvided = model.invoices.provided;
    const linkedInvoices = invoicesProvided ? model.invoices.rows.filter((inv) => inv.kind === 'purchase' && inv.orderId === order.id) : [];
    if (!invoicesProvided) {
      addFinding('INVOICES_NOT_PROVIDED', { category: 'gap', severity: 'medium', subject: { docId: order.id }, vars: { poId: order.id }, evidence: [evDatasetMissing('invoices')] });
    }
    if (impact && !model.stocks.provided) {
      addFinding('STOCKS_NOT_PROVIDED', { category: 'gap', severity: 'medium', subject: { docId: order.id }, vars: { poId: order.id }, evidence: [evDatasetMissing('stocks')] });
    }
    if (invoicesProvided && linkedInvoices.length === 0) {
      addFinding('NO_LINKED_INVOICES', { category: 'info', severity: 'low', subject: { docId: order.id }, vars: { orderId: order.id }, evidence: [evNoLinked('invoices', 'orderId', order.id)] });
    }
    const items = [];
    const openItems = [];
    for (const item of order.items) {
      const line = analyzePurchaseLine(order, item);
      const reasonCodes = [];
      if (item.receivedQty === null) reasonCodes.push('RECEIVED_QTY_NOT_PROVIDED');
      if (line.overdueDays !== null) reasonCodes.push('OVERDUE_UNRECEIVED');
      if (item.receivedQty !== null && item.receivedQty > item.orderQty) reasonCodes.push('OVER_RECEIVED');
      if (item.invoicedQty !== null && item.receivedQty !== null) {
        if (item.invoicedQty > item.receivedQty) reasonCodes.push('INVOICE_QTY_EXCEEDS_RECEIVED');
        else if (item.invoicedQty < item.receivedQty) reasonCodes.push('RECEIVED_NOT_INVOICED');
      }
      if (impact) {
        const entry = stockImpact(item.material, item.plant);
        if (model.stocks.provided && !entry.info) {
          addFinding('STOCK_NOT_PROVIDED', {
            category: 'gap', severity: 'medium', subject: { docId: order.id, item: item.item, material: item.material, plant: item.plant },
            vars: { material: item.material, plant: item.plant }, evidence: [T('evidence.stockMissing', { material: item.material, plant: item.plant })],
          });
        }
      }
      items.push({
        item: item.item, material: item.material, plant: item.plant, unit: item.unit,
        orderQty: item.orderQty, receivedQty: item.receivedQty, invoicedQty: item.invoicedQty,
        unreceivedQty: line.unreceived, deliveryDate: item.deliveryDate, status: line.status, overdueDays: line.overdueDays,
        reasonCodes: unique(reasonCodes), note: item.note,
      });
      if (line.unreceived === null) {
        openItems.push({ kind: 'purchase-unreceived-unknown', docId: order.id, item: item.item, material: item.material, plant: item.plant, qty: null, unit: item.unit, detail: T('openItems.purchaseUnreceivedUnknown', { poId: order.id, item: item.item, material: item.material, plant: item.plant }) });
      } else if (line.unreceived > 0) {
        openItems.push({ kind: 'purchase-unreceived', docId: order.id, item: item.item, material: item.material, plant: item.plant, qty: line.unreceived, unit: item.unit, detail: T('openItems.purchaseUnreceived', { poId: order.id, item: item.item, material: item.material, plant: item.plant, qty: fmtNum(line.unreceived), unit: item.unit }) });
      }
    }
    if (invoicesProvided) {
      for (const inv of linkedInvoices) {
        invoiceChecks(inv, order.id);
        if (inv.status !== 'posted') {
          openItems.push({ kind: 'invoice-not-posted', docId: inv.id, orderId: order.id, status: inv.status, amount: inv.amount, currency: inv.resolvedCurrency, detail: T('openItems.invoiceNotPosted', { invoiceId: inv.id, orderId: order.id, status: T('invoiceStatuses.' + inv.status) }) });
        }
      }
    }
    const documents = [purchaseOrderDocRecord(order)].concat(linkedInvoices.map(invoiceDocRecord));
    return { mode, order, items, documents, openItems };
  }

  function materialExists(value) {
    const mu = upper(value);
    if (model.stocks.rows.some((r) => upper(r.material) === mu)) return true;
    if (model.salesOrders.rows.some((o) => o.items.some((it) => upper(it.material) === mu))) return true;
    if (model.purchaseOrders.rows.some((o) => o.items.some((it) => upper(it.material) === mu))) return true;
    if (model.deliveries.rows.some((d) => d.items.some((di) => upper(di.material) === mu))) return true;
    if (model.invoices.rows.some((inv) => inv.items !== null && inv.items.some((it) => upper(it.material) === mu))) return true;
    return false;
  }

  function analyzeMaterial(rawMaterial) {
    const mu = upper(rawMaterial);
    const openItems = [];
    if (!model.stocks.provided) addFinding('STOCKS_NOT_PROVIDED', { category: 'gap', severity: 'medium', subject: { material: rawMaterial }, vars: {}, evidence: [evDatasetMissing('stocks')] });
    if (!model.deliveries.provided) addFinding('DELIVERIES_NOT_PROVIDED', { category: 'gap', severity: 'medium', subject: { material: rawMaterial }, vars: {}, evidence: [evDatasetMissing('deliveries')] });
    if (!model.invoices.provided) addFinding('INVOICES_NOT_PROVIDED', { category: 'gap', severity: 'medium', subject: { material: rawMaterial }, vars: {}, evidence: [evDatasetMissing('invoices')] });
    if (!model.salesOrders.provided) addFinding('SALES_ORDERS_NOT_PROVIDED', { category: 'gap', severity: 'low', subject: { material: rawMaterial }, vars: {}, evidence: [evDatasetMissing('salesOrders')] });
    if (!model.purchaseOrders.provided) addFinding('PURCHASE_ORDERS_NOT_PROVIDED', { category: 'gap', severity: 'low', subject: { material: rawMaterial }, vars: {}, evidence: [evDatasetMissing('purchaseOrders')] });

    const salesItems = [];
    for (const order of model.salesOrders.rows) {
      for (const item of order.items) {
        if (upper(item.material) !== mu) continue;
        const line = analyzeSalesLine(order, item);
        salesItems.push({ order, item, openQty: line.openQty, openSource: line.openSource });
      }
    }
    const purchaseItems = [];
    for (const order of model.purchaseOrders.rows) {
      for (const item of order.items) {
        if (upper(item.material) !== mu) continue;
        const line = analyzePurchaseLine(order, item);
        purchaseItems.push({ order, item, unreceived: line.unreceived, overdueDays: line.overdueDays });
      }
    }

    const pending = [];
    if (model.deliveries.provided) {
      for (const d of model.deliveries.rows) {
        if (!d.items.some((di) => upper(di.material) === mu)) continue;
        const parent = model.salesOrders.rows.find((o) => o.id === d.orderId);
        if (d.status === 'cancelled') {
          addFinding('DELIVERY_CANCELLED', { category: 'info', severity: 'low', subject: { docId: d.id, material: rawMaterial }, vars: { deliveryId: d.id, orderId: d.orderId }, evidence: [evField('deliveries[' + d.id + ']', 'status', d.status)] });
          continue;
        }
        if (d.status === 'goodsIssued') {
          addFinding('GOODS_ISSUED_TIMING', { category: 'info', severity: 'low', subject: { docId: d.id, material: rawMaterial }, vars: { deliveryId: d.id }, evidence: [evField('deliveries[' + d.id + ']', 'status', d.status)] });
        }
        const pend = d.items.filter((di) => upper(di.material) === mu && di.effectiveGoodsIssueStatus !== 'posted');
        if (!pend.length) continue;
        const unit = parent ? unitForOrderMaterial(parent, rawMaterial) : '';
        for (const di of pend) pending.push({ deliveryId: d.id, orderId: d.orderId, item: di.item, material: di.material, qty: di.qty, unit });
        const total = round6(pend.reduce((s, di) => s + di.qty, 0));
        const evidence = [evField('deliveries[' + d.id + ']', 'status', d.status)].concat(pend.map((di) => T('evidence.deliveryLine', {
          deliveryId: d.id, item: di.item, qty: fmtNum(di.qty), goodsIssueStatus: di.goodsIssueStatus !== null ? di.goodsIssueStatus : T('goodsIssueDerived', { status: d.status, effective: di.effectiveGoodsIssueStatus }),
        })));
        addFinding('DELIVERY_NOT_ISSUED', {
          category: 'risk', severity: 'medium', subject: { docId: d.id, material: rawMaterial },
          vars: { orderId: d.orderId, deliveryId: d.id, lines: pend.length, qty: qtyText(total, unit) }, evidence,
        });
      }
    }

    const plants = new Map();
    const ensurePlant = (material, plant) => {
      const key = upper(material) + '|' + upper(plant);
      if (!plants.has(key)) plants.set(key, { material, plant });
      return plants.get(key);
    };
    for (const sl of salesItems) ensurePlant(sl.item.material, sl.item.plant);
    for (const pl of purchaseItems) ensurePlant(pl.item.material, pl.item.plant);
    if (model.stocks.provided) for (const r of model.stocks.rows) if (upper(r.material) === mu) ensurePlant(r.material, r.plant);
    for (const entry of plants.values()) {
      const pkey = upper(entry.material) + '|' + upper(entry.plant);
      const plantSales = salesItems.filter((sl) => upper(sl.item.material) + '|' + upper(sl.item.plant) === pkey);
      const plantPurchase = purchaseItems.filter((pl) => upper(pl.item.material) + '|' + upper(pl.item.plant) === pkey);
      const openSales = round6(plantSales.reduce((s, sl) => s + (sl.openQty !== null ? sl.openQty : 0), 0));
      const unknownSales = plantSales.filter((sl) => sl.openQty === null).length;
      const openPurchase = round6(plantPurchase.reduce((s, pl) => s + (pl.unreceived !== null ? pl.unreceived : 0), 0));
      const imp = stockImpact(entry.material, entry.plant);
      imp.row.openSalesDemand = openSales;
      imp.row.openSalesUnknownLines = unknownSales;
      imp.row.openPurchaseQty = openPurchase;
      const info = imp.info;
      if (!model.stocks.provided) continue;
      if (!info) {
        if (plantSales.length > 0 || plantPurchase.length > 0) {
          addFinding('STOCK_NOT_PROVIDED', {
            category: 'gap', severity: 'medium', subject: { material: rawMaterial, plant: entry.plant },
            vars: { material: rawMaterial, plant: entry.plant },
            evidence: [T('evidence.stockMissing', { material: rawMaterial, plant: entry.plant })],
          });
        }
        continue;
      }
      stockQualityChecks(info, { material: rawMaterial, plant: entry.plant }, rawMaterial, entry.plant);
      if (openSales > 0 && openSales > info.candidate) {
        const shortfall = round6(openSales - info.candidate);
        const unit = info.unit || (plantSales[0] ? plantSales[0].item.unit : '');
        addFinding('STOCK_INSUFFICIENT', {
          category: 'risk', severity: 'high', subject: { material: rawMaterial, plant: entry.plant },
          vars: { material: rawMaterial, plant: entry.plant, open: qtyText(openSales, unit), candidate: qtyText(info.candidate, unit), shortfall: qtyText(shortfall, unit), status: T('itemStatuses.order.' + (info.candidate > 0 ? 'partial' : 'insufficient')) },
          evidence: [evStockAgg(info), T('evidence.demandSum', { material: rawMaterial, plant: entry.plant, open: qtyText(openSales, unit), lines: plantSales.filter((sl) => sl.openQty !== null).length })],
        });
      }
    }

    for (const sl of salesItems) {
      if (sl.openQty === null) {
        openItems.push({ kind: 'sales-open-qty-unknown', docId: sl.order.id, item: sl.item.item, material: sl.item.material, plant: sl.item.plant, qty: null, unit: sl.item.unit, detail: T('openItems.salesOpenUnknown', { orderId: sl.order.id, item: sl.item.item, material: sl.item.material, plant: sl.item.plant }) });
      } else if (sl.openQty > 0) {
        openItems.push({ kind: 'sales-open-qty', docId: sl.order.id, item: sl.item.item, material: sl.item.material, plant: sl.item.plant, qty: sl.openQty, unit: sl.item.unit, detail: T('openItems.salesOpen', { orderId: sl.order.id, item: sl.item.item, material: sl.item.material, plant: sl.item.plant, qty: fmtNum(sl.openQty), unit: sl.item.unit }) });
      }
    }
    for (const pl of purchaseItems) {
      if (pl.unreceived === null) {
        openItems.push({ kind: 'purchase-unreceived-unknown', docId: pl.order.id, item: pl.item.item, material: pl.item.material, plant: pl.item.plant, qty: null, unit: pl.item.unit, detail: T('openItems.purchaseUnreceivedUnknown', { poId: pl.order.id, item: pl.item.item, material: pl.item.material, plant: pl.item.plant }) });
      } else if (pl.unreceived > 0) {
        openItems.push({ kind: 'purchase-unreceived', docId: pl.order.id, item: pl.item.item, material: pl.item.material, plant: pl.item.plant, qty: pl.unreceived, unit: pl.item.unit, detail: T('openItems.purchaseUnreceived', { poId: pl.order.id, item: pl.item.item, material: pl.item.material, plant: pl.item.plant, qty: fmtNum(pl.unreceived), unit: pl.item.unit }) });
      }
    }
    for (const p of pending) {
      openItems.push({ kind: 'delivery-pending-issue', docId: p.deliveryId, orderId: p.orderId, item: p.item, material: p.material, qty: p.qty, unit: p.unit, detail: T('openItems.deliveryPending', { deliveryId: p.deliveryId, orderId: p.orderId, item: p.item, material: p.material, qty: fmtNum(p.qty), unit: p.unit }) });
    }

    const linkedInvoices = [];
    if (model.invoices.provided) {
      for (const inv of model.invoices.rows) {
        if (inv.items !== null) {
          if (inv.items.some((it) => upper(it.material) === mu)) linkedInvoices.push(inv);
        } else {
          const order = inv.kind === 'sales' ? model.salesOrders.rows.find((o) => o.id === inv.orderId) : model.purchaseOrders.rows.find((o) => o.id === inv.orderId);
          if (order && order.items.some((it) => upper(it.material) === mu)) {
            linkedInvoices.push(inv);
            addFinding('INVOICE_ITEMS_NOT_PROVIDED', {
              category: 'gap', severity: 'low', subject: { docId: inv.id, material: rawMaterial }, vars: { invoiceId: inv.id, orderId: inv.orderId },
              evidence: [T('evidence.invoiceItemsMissing', { invoiceId: inv.id })],
            });
          }
        }
      }
      for (const inv of linkedInvoices) {
        if (inv.status !== 'posted') {
          addFinding('INVOICE_NOT_POSTED', {
            category: 'risk', severity: 'medium', subject: { docId: inv.id, material: rawMaterial },
            vars: { invoiceId: inv.id, orderId: inv.orderId, status: T('invoiceStatuses.' + inv.status) },
            evidence: [evField('invoices[' + inv.id + ']', 'status', inv.status)],
          });
          openItems.push({ kind: 'invoice-not-posted', docId: inv.id, orderId: inv.orderId, status: inv.status, amount: inv.amount, currency: inv.resolvedCurrency, detail: T('openItems.invoiceNotPosted', { invoiceId: inv.id, orderId: inv.orderId, status: T('invoiceStatuses.' + inv.status) }) });
        }
        if (inv.amount === null) {
          addFinding('INVOICE_AMOUNT_NOT_PROVIDED', {
            category: 'gap', severity: 'low', subject: { docId: inv.id, material: rawMaterial }, vars: { invoiceId: inv.id, orderId: inv.orderId },
            evidence: [T('evidence.invoiceAmountMissing', { invoiceId: inv.id })],
          });
        }
      }
    }

    const documents = [];
    const seenDocIds = new Set();
    const addDoc = (rec) => { if (seenDocIds.has(rec.id)) return; seenDocIds.add(rec.id); documents.push(rec); };
    for (const order of model.salesOrders.rows) if (order.items.some((it) => upper(it.material) === mu)) addDoc(salesOrderDocRecord(order));
    for (const order of model.purchaseOrders.rows) if (order.items.some((it) => upper(it.material) === mu)) addDoc(purchaseOrderDocRecord(order));
    for (const d of model.deliveries.rows) if (d.items.some((di) => upper(di.material) === mu)) addDoc(deliveryDocRecord(d));
    for (const inv of linkedInvoices) addDoc(invoiceDocRecord(inv));
    return { material: rawMaterial, items: [], documents, openItems };
  }

  function buildActionPlan(actionList) {
    const actions = [];
    for (const { raw, index } of actionList) {
      const n = actions.length + 1;
      const id = 'ACT-' + String(n).padStart(3, '0');
      const label = T('actions.' + raw.action + '.label');
      const scope = ACTION_DOC_SCOPES[raw.action];
      const ref = raw.docId ? model.documentIndex.get(raw.docId) : null;
      const dataChecks = [];
      const unverified = TList('actions.' + raw.action + '.unverified').slice();
      const evidence = [T('evidence.actionRef', { index, action: raw.action, docId: raw.docId || T('statuses.notProvided') })];
      const extraKey = 'action:' + id;
      const subject = { docId: raw.docId, material: raw.material, plant: raw.plant };
      if (scope.length > 0 && !raw.docId) {
        addFinding('ACTION_DOC_NOT_PROVIDED', { category: 'gap', severity: 'low', subject, vars: { action: label }, evidence, extraKey });
        unverified.push(T('actionPreview.docMissingForCheck'));
      } else if (ref && scope.length > 0 && !scope.includes(ref.type)) {
        addFinding('ACTION_DOC_TYPE_MISMATCH', {
          category: 'risk', severity: 'medium', subject,
          vars: { action: label, expected: scope.map((x) => T('docTypes.' + x)).join('、'), docId: raw.docId, docType: T('docTypes.' + ref.type) },
          evidence: evidence.concat([T('evidence.actionDocType', { index, docType: ref.type, docId: raw.docId })]), extraKey,
        });
      }
      if (ref) {
        const rec = docRecordFor(ref);
        dataChecks.push(T('actionPreview.docStatus', { docType: T('docTypes.' + ref.type), docId: ref.id, status: rec.statusLabel }));
        if (ref.type === 'salesOrder') {
          const openInfo = sumQtyInfo(ref.doc.items.map((it) => ({ qty: openQtyQuiet(it).openQty, unit: it.unit })));
          dataChecks.push(T('actionPreview.salesOpen', { open: qtyText(openInfo.sum, openInfo.unit), unknown: openInfo.unknown }));
        } else if (ref.type === 'delivery') {
          const parent = model.salesOrders.rows.find((o) => o.id === ref.doc.orderId);
          const pend = ref.doc.status === 'cancelled' ? [] : ref.doc.items.filter((di) => di.effectiveGoodsIssueStatus !== 'posted');
          const total = round6(pend.reduce((s, di) => s + di.qty, 0));
          const units = unique(pend.map((di) => (parent ? unitForOrderMaterial(parent, di.material) : '')).filter(Boolean));
          dataChecks.push(T('actionPreview.deliveryPending', { pending: qtyText(total, units.length === 1 ? units[0] : '') }));
        } else if (ref.type === 'purchaseOrder') {
          const openInfo = sumQtyInfo(ref.doc.items.map((it) => ({ qty: unreceivedQuiet(it), unit: it.unit })));
          dataChecks.push(T('actionPreview.poUnreceived', { open: qtyText(openInfo.sum, openInfo.unit), unknown: openInfo.unknown }));
        } else {
          const amount = ref.doc.amount === null ? T('statuses.amountNotProvided') : qtyText(ref.doc.amount, ref.doc.resolvedCurrency || '');
          dataChecks.push(T('actionPreview.invoiceAmount', { amount }));
        }
        if (raw.action === 'post-goods-issue' && ref.type === 'delivery' && ref.doc.status === 'goodsIssued') {
          addFinding('ACTION_ALREADY_POSTED', {
            category: 'risk', severity: 'medium', subject, vars: { action: label, docType: T('docTypes.delivery'), docId: raw.docId },
            evidence: evidence.concat([evField('deliveries[' + raw.docId + ']', 'status', 'goodsIssued')]), extraKey,
          });
        }
        if (raw.action === 'post-invoice' && ref.type === 'invoice' && ref.doc.status === 'posted') {
          addFinding('ACTION_ALREADY_POSTED', {
            category: 'risk', severity: 'medium', subject, vars: { action: label, docType: T('docTypes.invoice'), docId: raw.docId },
            evidence: evidence.concat([evField('invoices[' + raw.docId + ']', 'status', 'posted')]), extraKey,
          });
        }
        if (raw.action === 'post-goods-receipt' && ref.type === 'purchaseOrder' && ref.doc.items.every((it) => it.receivedQty !== null && it.receivedQty >= it.orderQty)) {
          addFinding('ACTION_ALREADY_POSTED', {
            category: 'risk', severity: 'medium', subject, vars: { action: label, docType: T('docTypes.purchaseOrder'), docId: raw.docId },
            evidence: evidence.concat([T('evidence.poFullyReceived', { poId: raw.docId })]), extraKey,
          });
        }
      }
      if (!raw.material && !raw.plant && raw.qty === null) unverified.push(T('actionPreview.scopeMissing'));
      actions.push({
        id, action: raw.action, label, objective: T('actions.' + raw.action + '.objective'),
        docId: raw.docId, docType: ref ? ref.type : null, docTypeLabel: ref ? T('docTypes.' + ref.type) : null,
        material: raw.material, plant: raw.plant, qty: raw.qty, unit: raw.unit, note: raw.note,
        executionStatus: 'notExecuted', approvalRequired: true, approvalStatus: 'pending', writeCapability: 'unavailable',
        approvals: [T('actions.' + raw.action + '.approval')],
        prerequisites: TList('actions.' + raw.action + '.prerequisites').slice(),
        permissions: TList('actions.' + raw.action + '.permissions').slice(),
        dependencies: TList('actions.' + raw.action + '.dependencies').slice(),
        rollback: TList('actions.' + raw.action + '.rollback').slice(),
        readbacks: TList('actions.' + raw.action + '.readbacks').slice(),
        unverified,
        dataChecks,
      });
    }
    return actions;
  }

  function makeActionPlan(actions) {
    return {
      status: 'preview-only', executed: false, writeCapability: 'unavailable', approvalRequired: true, approvalStatus: 'pending',
      gate: {
        allowExecution: false, writeConnector: 'unavailable', writeBinding: 'unavailable', executionConfirmation: 'absent',
        refusalCode: 'WRITE_CAPABILITY_UNAVAILABLE', statement: T('actionGate.statement'), refusalMessage: T('actionGate.refusal'),
      },
      actions,
    };
  }
  function orderLineCounts(items) {
    const c = { total: items.length, fulfilled: 0, available: 0, partial: 0, insufficient: 0, unknown: 0 };
    for (const it of items) c[it.status] += 1;
    return c;
  }
  function purchaseLineCounts(items) {
    const c = { total: items.length, received: 0, open: 0, unknown: 0 };
    for (const it of items) c[it.status] += 1;
    return c;
  }
  function collectRequestedPreview(documents, materials) {
    if (!model.requestedActions.provided || model.requestedActions.rows.length === 0) return makeActionPlan([]);
    const docIds = new Set(documents.map((d) => d.id));
    const list = [];
    model.requestedActions.rows.forEach((raw, index) => {
      const byDoc = raw.docId ? docIds.has(raw.docId) : false;
      const byMat = raw.material ? materials.has(upper(raw.material)) : false;
      if (byDoc || byMat) list.push({ raw, index });
    });
    return makeActionPlan(buildActionPlan(list));
  }

  const intentLabel = T('intents.' + intent);
  let subjectType = null;
  let subjectLabel = null;
  let documents = [];
  let openItems = [];
  let orderOut = null;
  let purchaseOut = null;
  let materialOut = null;
  let items = [];
  let linesCounts = null;
  let chainRoot = null;
  let actionPlan = makeActionPlan([]);

  if (intent === 'action-plan') {
    if (!model.requestedActions.provided || model.requestedActions.rows.length === 0) {
      throw new CliError('REQUESTED_ACTIONS_REQUIRED', 'action-plan 意图要求快照提供非空的 requestedActions 数组');
    }
    const actions = buildActionPlan(model.requestedActions.rows.map((raw, index) => ({ raw, index })));
    actionPlan = makeActionPlan(actions);
    subjectType = 'actionPlan';
    subjectLabel = T('subjectTypes.actionPlan');
    const seen = new Set();
    for (const a of actions) {
      if (!a.docId || seen.has(a.docId)) continue;
      seen.add(a.docId);
      documents.push(docRecordFor(model.documentIndex.get(a.docId)));
    }
    for (const a of actions) {
      openItems.push({ kind: 'action-preview', docId: a.docId, action: a.action, material: a.material, plant: a.plant, qty: a.qty, unit: a.unit, detail: T('openItems.actionPreview', { actionId: a.id, label: a.label }) });
    }
  } else if (intent === 'order-delivery' || intent === 'purchase-fulfillment') {
    if (!targetDoc) {
      throw new CliError('DOC_REQUIRED', intent === 'order-delivery' ? 'order-delivery 必须提供 --doc <销售订单 ID>' : 'purchase-fulfillment 必须提供 --doc <采购订单 ID>');
    }
    const pool = intent === 'order-delivery' ? model.salesOrders.rows : model.purchaseOrders.rows;
    const found = pool.find((o) => o.id === targetDoc) || null;
    if (!found) throw new CliError('DOC_NOT_FOUND', '未找到' + (intent === 'order-delivery' ? '销售订单' : '采购订单') + ': ' + targetDoc);
    if (intent === 'order-delivery') {
      const r = analyzeSalesOrder(found, { mode: 'order-delivery' });
      orderOut = found; items = r.items; documents = r.documents; openItems = r.openItems;
      subjectType = 'salesOrder'; linesCounts = orderLineCounts(r.items);
    } else {
      const r = analyzePurchaseOrder(found, { mode: 'purchase-fulfillment' });
      purchaseOut = found; items = r.items; documents = r.documents; openItems = r.openItems;
      subjectType = 'purchaseOrder'; linesCounts = purchaseLineCounts(r.items);
    }
    subjectLabel = targetDoc;
    const materials = new Set(items.map((it) => upper(it.material)));
    actionPlan = collectRequestedPreview(documents, materials);
  } else {
    if (!targetDoc) throw new CliError('DOC_REQUIRED', 'document-impact 必须提供 --doc <单据 ID 或物料号>');
    const ref = model.documentIndex.get(targetDoc) || null;
    if (ref) {
      chainRoot = { type: ref.type, id: ref.id };
      subjectType = ref.type;
      subjectLabel = targetDoc;
      if (ref.type === 'salesOrder') {
        const r = analyzeSalesOrder(ref.doc, { mode: 'impact' });
        orderOut = ref.doc; items = r.items; documents = r.documents; openItems = r.openItems; linesCounts = orderLineCounts(r.items);
      } else if (ref.type === 'purchaseOrder') {
        const r = analyzePurchaseOrder(ref.doc, { mode: 'impact' });
        purchaseOut = ref.doc; items = r.items; documents = r.documents; openItems = r.openItems; linesCounts = purchaseLineCounts(r.items);
      } else if (ref.type === 'delivery') {
        const parent = model.salesOrders.rows.find((o) => o.id === ref.doc.orderId);
        const r = analyzeSalesOrder(parent, { mode: 'impact' });
        orderOut = parent; items = r.items; documents = r.documents; openItems = r.openItems; linesCounts = orderLineCounts(r.items);
      } else {
        const order = ref.doc.kind === 'sales'
          ? model.salesOrders.rows.find((o) => o.id === ref.doc.orderId)
          : model.purchaseOrders.rows.find((o) => o.id === ref.doc.orderId);
        if (ref.doc.kind === 'sales') {
          const r = analyzeSalesOrder(order, { mode: 'impact' });
          orderOut = order; items = r.items; documents = r.documents; openItems = r.openItems; linesCounts = orderLineCounts(r.items);
        } else {
          const r = analyzePurchaseOrder(order, { mode: 'impact' });
          purchaseOut = order; items = r.items; documents = r.documents; openItems = r.openItems; linesCounts = purchaseLineCounts(r.items);
        }
      }
    } else if (materialExists(targetDoc)) {
      const r = analyzeMaterial(targetDoc);
      materialOut = targetDoc; documents = r.documents; openItems = r.openItems;
      subjectType = 'material'; subjectLabel = targetDoc;
    } else {
      throw new CliError('DOC_NOT_FOUND', '未找到单据或物料: ' + targetDoc);
    }
    const materials = new Set(items.map((it) => upper(it.material)));
    if (materialOut) materials.add(upper(materialOut));
    actionPlan = collectRequestedPreview(documents, materials);
  }

  const counts = { risk: 0, gap: 0, info: 0, high: 0, medium: 0, low: 0 };
  for (const f of findings) {
    counts[f.category] += 1;
    if (f.category === 'risk') counts[f.severity] += 1;
  }
  const riskCount = counts.risk;
  const gapCount = counts.gap;
  const infoCount = counts.info;
  const highRisk = counts.high;
  let tone;
  let verdict;
  if (intent === 'action-plan') {
    tone = 'amber';
    verdict = (riskCount + gapCount) > 0
      ? T('verdict.actionPlanIssues', { actions: actionPlan.actions.length, risks: riskCount, gaps: gapCount })
      : T('verdict.actionPlan', { actions: actionPlan.actions.length });
  } else if (highRisk > 0) {
    tone = 'red';
    verdict = T('verdict.red', { high: highRisk, risks: riskCount, gaps: gapCount });
  } else if (riskCount > 0 || gapCount > 0) {
    tone = 'amber';
    verdict = T('verdict.amber', { risks: riskCount, gaps: gapCount });
  } else {
    tone = 'green';
    verdict = T('verdict.green');
  }
  const documentTypes = { salesOrders: 0, purchaseOrders: 0, deliveries: 0, invoices: 0 };
  const typeKey = { salesOrder: 'salesOrders', purchaseOrder: 'purchaseOrders', delivery: 'deliveries', invoice: 'invoices' };
  for (const d of documents) documentTypes[typeKey[d.type]] += 1;
  const reasonCodes = unique(findings.filter((f) => f.category !== 'info').map((f) => f.code));
  if (intent === 'action-plan') reasonCodes.unshift('ACTIONS_NOT_EXECUTED');
  const resultSummary = {
    intent, intentLabel, docId: targetDoc || null, subjectType, subjectLabel,
    documentCount: documents.length, documentTypes,
    openItemCount: openItems.length,
    findingCount: findings.length,
    findings: counts,
    riskCount, gapCount, infoCount, highRiskCount: highRisk,
    actions: { total: actionPlan.actions.length, notExecuted: actionPlan.actions.length, approvalRequired: actionPlan.actions.length },
    reasonCodes,
  };
  if (linesCounts) resultSummary.lines = linesCounts;
  const nextCodes = [];
  for (const f of findings) if (!nextCodes.includes(f.code)) nextCodes.push(f.code);
  if (intent === 'action-plan') nextCodes.unshift('actionGate');
  else if (nextCodes.length === 0) nextCodes.push('clean');
  const nextSteps = nextCodes.map((code) => ({ code, text: T('nextSteps.' + code) }));
  const query = { intent, intentLabel, docId: targetDoc || null, subjectType, subjectLabel, subjectTypeLabel: T('subjectTypes.' + subjectType) };
  return {
    meta: model.meta, intent, intentLabel, docId: targetDoc || null, subjectType, subjectLabel, query,
    tone, verdict, findings, openItems, nextSteps, actionPlan, documents, stockImpacts, items,
    order: orderOut, purchaseOrder: purchaseOut, material: materialOut, chainRoot, resultSummary,
  };
}

export function buildBusinessAssistReport(analysis, { t, generatedAt, language = 'zh-CN', reportId } = {}) {
  if (typeof t !== 'function') throw new Error('business-assist 需要注入语言翻译函数 t');
  if (!analysis || typeof analysis !== 'object') throw new Error('business-assist 需要分析结果');
  const a = analysis;
  const rs = a.resultSummary;
  const NS = 'businessAssist';
  const T = (suffix, vars) => t(NS + '.' + suffix, vars);
  const TList = (suffix) => {
    const value = t.raw(NS + '.' + suffix);
    if (!Array.isArray(value)) throw new Error('MISSING_I18N: ' + NS + '.' + suffix);
    return value;
  };
  const id = reportId || a.meta.id;
  if (!SAFE_REPORT_ID.test(id)) throw new CliError('INVALID_ID', '报告 id 需为 2–64 位字母、数字、点、下划线或连字符，并以字母或数字开头');
  const qty = (n, unit) => fmtNum(n) + (unit ? ' ' + unit : '');
  const catTone = { risk: 'red', gap: 'amber', info: 'blue' };
  const sevTone = { high: 'red', medium: 'amber', low: 'blue' };
  const orderStatusTone = { fulfilled: 'green', available: 'green', partial: 'amber', insufficient: 'red', unknown: 'gray' };
  const purchaseStatusTone = { received: 'green', open: 'amber', unknown: 'gray' };
  const subjectTextOf = (s) => {
    const parts = [];
    if (s.docId) parts.push(s.docId);
    if (s.item) parts.push(T('subjectParts.line', { item: s.item }));
    if (s.material) parts.push(s.material);
    if (s.plant) parts.push(T('subjectParts.plant', { plant: s.plant }));
    return parts.length ? parts.join(' / ') : T('emptyValue');
  };

  const summary = T('summary', {
    intentLabel: a.intentLabel, subject: a.subjectLabel, documents: rs.documentCount, openItems: rs.openItemCount,
    gaps: rs.gapCount, risks: rs.riskCount, high: rs.findings.high, medium: rs.findings.medium, low: rs.findings.low, actions: rs.actions.total,
  });
  const kpis = [
    { label: T('kpis.intent.label'), value: a.intentLabel, note: T('kpis.intent.note', { intent: a.intent }) },
    { label: T('kpis.subject.label'), value: a.subjectLabel, note: T('kpis.subject.note', { type: T('subjectTypes.' + a.subjectType) }) },
    { label: T('kpis.documents.label'), value: String(rs.documentCount), note: T('kpis.documents.note', { salesOrders: rs.documentTypes.salesOrders, purchaseOrders: rs.documentTypes.purchaseOrders, deliveries: rs.documentTypes.deliveries, invoices: rs.documentTypes.invoices }) },
    { label: T('kpis.openItems.label'), value: String(rs.openItemCount), note: T('kpis.openItems.note') },
    { label: T('kpis.gaps.label'), value: String(rs.gapCount), note: T('kpis.gaps.note') },
    { label: T('kpis.risks.label'), value: String(rs.riskCount), note: T('kpis.risks.note', { high: rs.findings.high, medium: rs.findings.medium, low: rs.findings.low }) },
  ];

  const findingRows = a.findings.map((f) => [
    { text: f.id, mono: true, nowrap: true },
    { text: f.code, mono: true, nowrap: true },
    { badge: T('categories.' + f.category), tone: catTone[f.category] },
    { badge: T('severity.' + f.severity), tone: sevTone[f.severity] },
    f.title,
    f.detail,
    f.evidence.length ? f.evidence.join('；') : T('emptyValue'),
    subjectTextOf(f.subject),
  ]);
  const sections = [];
  sections.push({
    id: 'conclusions', kind: 'table', title: T('sections.conclusions.title'), description: T('sections.conclusions.description'),
    emptyText: T('sections.conclusions.empty'),
    columns: [
      { label: T('columns.id') }, { label: T('columns.code') }, { label: T('columns.category') }, { label: T('columns.severity') }, { label: T('columns.conclusion') },
      { label: T('columns.detail') }, { label: T('columns.basis') }, { label: T('columns.subject') },
    ],
    rows: findingRows,
  });

  const lineClues = (it) => {
    const parts = it.reasonCodes.map((code) => T('findings.' + code + '.title'));
    if (it.note) parts.push(T('lineNote', { note: it.note }));
    return parts.length ? parts.join('；') : T('emptyValue');
  };
  if (Array.isArray(a.items) && a.items.length > 0) {
    if (a.order) {
      const orderRows = a.items.map((it) => {
        const stockCell = it.stock
          ? { text: qty(it.candidate, it.unit), sub: T('lineSub.stock', { unrestricted: fmtNum(it.stock.unrestricted), reserved: it.stock.reserved === null ? T('statuses.notProvided') : fmtNum(it.stock.reserved) }) }
          : T('statuses.stockNotProvided');
        return [
          { text: it.item, mono: true, nowrap: true, sub: it.material + ' / ' + it.plant },
          qty(it.orderQty, it.unit),
          it.deliveredQty === null ? T('statuses.notProvided') : qty(it.deliveredQty, it.unit),
          it.openQty === null ? T('statuses.notCalculable') : qty(it.openQty, it.unit),
          stockCell,
          { badge: T('itemStatuses.order.' + it.status), tone: orderStatusTone[it.status] },
          lineClues(it),
        ];
      });
      sections.push({
        id: 'lines', kind: 'table', title: T('sections.lines.title'), description: T('sections.lines.descriptionOrder'),
        emptyText: T('sections.lines.empty'),
        columns: [
          { label: T('columns.item') }, { label: T('columns.materialPlant') }, { label: T('columns.orderQty') }, { label: T('columns.deliveredQty') },
          { label: T('columns.openQty') }, { label: T('columns.stockCandidate') }, { label: T('columns.lineStatus') }, { label: T('columns.clues') },
        ],
        rows: orderRows,
      });
    } else if (a.purchaseOrder) {
      const purchaseRows = a.items.map((it) => [
        { text: it.item, mono: true, nowrap: true, sub: it.material + ' / ' + it.plant },
        qty(it.orderQty, it.unit),
        it.receivedQty === null ? T('statuses.notProvided') : qty(it.receivedQty, it.unit),
        it.unreceivedQty === null ? T('statuses.notCalculable') : qty(it.unreceivedQty, it.unit),
        it.invoicedQty === null ? T('statuses.notProvided') : qty(it.invoicedQty, it.unit),
        it.deliveryDate || T('statuses.notProvided'),
        { badge: T('itemStatuses.purchase.' + it.status), tone: purchaseStatusTone[it.status] },
        lineClues(it),
      ]);
      sections.push({
        id: 'lines', kind: 'table', title: T('sections.lines.title'), description: T('sections.lines.descriptionPurchase'),
        emptyText: T('sections.lines.empty'),
        columns: [
          { label: T('columns.item') }, { label: T('columns.materialPlant') }, { label: T('columns.orderQty') }, { label: T('columns.receivedQty') },
          { label: T('columns.unreceivedQty') }, { label: T('columns.invoicedQty') }, { label: T('columns.deliveryDate') }, { label: T('columns.lineStatus') }, { label: T('columns.clues') },
        ],
        rows: purchaseRows,
      });
    }
  }

  const stockNote = (s) => {
    if (!s.provided) return T('stockNotes.missing');
    const parts = [];
    if (!s.reservedProvided) parts.push(T('stockNotes.reservedMissing'));
    if (s.openSalesDemand !== undefined && ((s.openSalesDemand || 0) > 0 || (s.openSalesUnknownLines || 0) > 0 || (s.openPurchaseQty || 0) > 0)) parts.push(T('stockNotes.demand', { open: qty(s.openSalesDemand, s.unit || ''), unknown: s.openSalesUnknownLines, purchase: qty(s.openPurchaseQty || 0, s.unit || '') }));
    const q = s.qualityInspection;
    const b = s.blocked;
    if ((q !== null && q > 0) || (b !== null && b > 0)) parts.push(T('stockNotes.qualityExcluded'));
    return parts.length ? parts.join('；') : T('emptyValue');
  };
  if (Array.isArray(a.stockImpacts) && a.stockImpacts.length > 0) {
    const stockRows = a.stockImpacts.map((s) => [
      { text: s.material, mono: true },
      { text: s.plant, mono: true },
      s.provided ? qty(s.unrestricted, s.unit) : T('statuses.notProvided'),
      s.provided ? (s.qualityInspection === null ? T('statuses.notProvided') : qty(s.qualityInspection, s.unit)) : T('statuses.notProvided'),
      s.provided ? (s.blocked === null ? T('statuses.notProvided') : qty(s.blocked, s.unit)) : T('statuses.notProvided'),
      s.provided ? (s.reserved === null ? T('statuses.notProvided') : qty(s.reserved, s.unit)) : T('statuses.notProvided'),
      s.provided ? qty(s.candidate, s.unit) : T('statuses.notProvided'),
      stockNote(s),
    ]);
    sections.push({
      id: 'stocks', kind: 'table', title: T('sections.stocks.title'), description: T('sections.stocks.description'),
      emptyText: T('sections.stocks.empty'),
      columns: [
        { label: T('columns.material') }, { label: T('columns.plant') }, { label: T('columns.unrestricted') }, { label: T('columns.qualityInspection') },
        { label: T('columns.blocked') }, { label: T('columns.reserved') }, { label: T('columns.candidate') }, { label: T('columns.stockNote') },
      ],
      rows: stockRows,
    });
  }

  const docTone = (d) => {
    if (d.type === 'salesOrder') return 'blue';
    if (d.type === 'purchaseOrder') return 'purple';
    if (d.type === 'delivery') return d.status === 'goodsIssued' ? 'green' : d.status === 'cancelled' ? 'gray' : 'amber';
    return d.status === 'posted' ? 'green' : 'amber';
  };
  sections.push({
    id: 'documents', kind: 'table', title: T('sections.documents.title'), description: T('sections.documents.description'),
    emptyText: T('sections.documents.empty'),
    columns: [{ label: T('columns.docType') }, { label: T('columns.docId') }, { label: T('columns.docStatus') }, { label: T('columns.docInfo') }],
    rows: a.documents.map((d) => [{ badge: T('docTypes.' + d.type), tone: docTone(d) }, { text: d.id, mono: true, nowrap: true }, d.statusLabel, d.detail]),
  });

  const openItemQty = (o) => {
    if (o.qty !== undefined && o.qty !== null) return qty(o.qty, o.unit || '');
    if (o.amount !== undefined && o.amount !== null) return qty(o.amount, o.currency || '');
    return T('emptyValue');
  };
  sections.push({
    id: 'openItems', kind: 'table', title: T('sections.openItems.title'), description: T('sections.openItems.description'),
    emptyText: T('sections.openItems.empty'),
    columns: [{ label: T('columns.openItemType') }, { label: T('columns.openItemDoc') }, { label: T('columns.openItemLine') }, { label: T('columns.openItemQty') }, { label: T('columns.openItemDetail') }],
    rows: a.openItems.map((o) => {
      const line = [o.item ? T('subjectParts.line', { item: o.item }) : null, o.material || null, o.plant ? T('subjectParts.plant', { plant: o.plant }) : null].filter(Boolean).join(' / ');
      return [
        T('openItemKinds.' + o.kind),
        o.docId ? { text: o.docId, mono: true, nowrap: true } : T('emptyValue'),
        line || T('emptyValue'),
        openItemQty(o),
        o.detail,
      ];
    }),
  });

  const gapItems = a.findings.filter((f) => f.category === 'gap').map((f) => ({
    title: f.code + ' · ' + f.title, badge: T('categories.gap'), tone: 'amber', body: f.detail,
    meta: [{ label: T('labels.basis'), value: f.evidence.length ? f.evidence.join('；') : T('emptyValue') }, { label: T('labels.subject'), value: subjectTextOf(f.subject) }],
  }));
  sections.push({
    id: 'gaps', kind: 'list', title: T('sections.gaps.title'), description: T('sections.gaps.description'),
    emptyText: T('sections.gaps.empty'), items: gapItems,
  });

  sections.push({
    id: 'nextSteps', kind: 'paragraph', title: T('sections.nextSteps.title'), description: T('sections.nextSteps.description'),
    emptyText: T('sections.nextSteps.empty'),
    paragraphs: a.nextSteps.map((s, i) => String(i + 1) + '. ' + s.text),
  });

  const actionItems = a.actionPlan.actions.map((act) => {
    const bullets = [];
    bullets.push(T('actionPreview.bulletApproval', { text: act.approvals.join('；') }));
    for (const c of act.dataChecks) bullets.push(T('actionPreview.bulletData', { text: c }));
    for (const c of act.prerequisites) bullets.push(T('actionPreview.bulletPrerequisite', { text: c }));
    for (const c of act.permissions) bullets.push(T('actionPreview.bulletPermission', { text: c }));
    for (const c of act.dependencies) bullets.push(T('actionPreview.bulletDependency', { text: c }));
    for (const c of act.rollback) bullets.push(T('actionPreview.bulletRollback', { text: c }));
    for (const c of act.readbacks) bullets.push(T('actionPreview.bulletReadback', { text: c }));
    for (const c of act.unverified) bullets.push(T('actionPreview.bulletUnverified', { text: c }));
    const meta = [];
    if (act.docId) meta.push({ label: T('actionPreview.metaDoc'), value: act.docId + (act.docTypeLabel ? ' · ' + act.docTypeLabel : '') });
    if (act.material) meta.push({ label: T('actionPreview.metaMaterial'), value: act.material });
    if (act.plant) meta.push({ label: T('actionPreview.metaPlant'), value: act.plant });
    if (act.qty !== null && act.qty !== undefined) meta.push({ label: T('actionPreview.metaQty'), value: qty(act.qty, act.unit || '') });
    if (act.note) meta.push({ label: T('actionPreview.metaNote'), value: act.note });
    return { title: act.id + ' · ' + act.label, badge: T('actionPreview.badge'), tone: 'amber', body: act.objective, bullets, meta };
  });
  sections.push({
    id: 'actions', kind: 'list', title: T('sections.actions.title'), description: T('sections.actions.description'),
    emptyText: T('sections.actions.empty'), items: actionItems,
  });
  sections.push({
    id: 'actionGate', kind: 'paragraph', title: T('sections.actionGate.title'), description: T('sections.actionGate.description'),
    emptyText: T('sections.actionGate.empty'), paragraphs: TList('actionGate.lines').slice(),
  });

  const notices = [T('notices.readOnly'), T('notices.snapshotScope'), T('notices.candidate'), T('notices.amounts'), T('notices.actions'), T('notices.notImplemented')];
  const report = {
    kind: 'business-assist', id, title: T('reportTitle'), subtitle: T('subtitle'), verdict: a.verdict, tone: a.tone,
    language, generatedAt, summary, kpis, sections, notices,
    snapshot: a.meta, query: a.query, intent: a.intent, docId: a.docId,
    resultSummary: rs, findings: a.findings, openItems: a.openItems, nextSteps: a.nextSteps, actionPlan: a.actionPlan,
    documents: a.documents, stockImpacts: a.stockImpacts, items: a.items, chainRoot: a.chainRoot || null,
  };
  if (a.order) report.order = a.order;
  if (a.purchaseOrder) report.purchaseOrder = a.purchaseOrder;
  if (a.material) report.material = a.material;
  return report;
}
