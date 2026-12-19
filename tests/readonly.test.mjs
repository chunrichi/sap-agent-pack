import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SETUP = path.join(ROOT, '.agents/skills/sap-setup/scripts/sap-setup.mjs');
const REVIEW = path.join(ROOT, '.agents/skills/abap-review/scripts/abap-review.mjs');
const OPS = path.join(ROOT, '.agents/skills/ops-report/scripts/ops-report.mjs');
const TRANSPORT = path.join(ROOT, '.agents/skills/sap-transport-check/scripts/sap-transport-check.mjs');
const DIAGNOSE = path.join(ROOT, '.agents/skills/sap-diagnose/scripts/sap-diagnose.mjs');

function tempDir(t) { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sap-agent-pack-ro-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); return dir; }
function writeJson(file, value) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(value, null, 2)); return file; }
function run(script, args, cwd) { return spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' }); }
function parseFail(res) { return JSON.parse(res.stderr); }
function initProject(dir, probe = { host: 'test-host', toolsInspected: true, summary: '测试宿主', capabilities: {} }) {
  const a = writeJson(path.join(dir, 'inputs/setup.json'), { projectCode: 'RO-01', projectName: '只读测试项目', modules: ['MM', 'FI'], businessCountries: ['CN'] });
  const r = run(SETUP, ['init', '--answers', a], dir); assert.equal(r.status, 0, r.stderr);
  const p = writeJson(path.join(dir, 'inputs/probe.json'), probe);
  const rec = run(SETUP, ['record', '--input', p], dir); assert.equal(rec.status, 0, rec.stderr);
}

const reviewSnapshot = {
  schemaVersion: 1,
  meta: { id: 'REVIEW-2026-12', synthetic: true, capturedAt: '2026-12-19T10:00:00+08:00', source: '合成测试源码导出', system: { sid: 'DEV', client: '100', sapVersion: 'S/4HANA 2023', abapRelease: '756' } },
  objects: [
    { name: 'ZMMR_PO_TRACK', type: 'PROG', module: 'MM', description: '采购跟踪报表 <script>alert(1)</script>', source: [
      'REPORT zmmr_po_track.',
      'TABLES: ekko.',
      'SELECT * FROM ekko INTO TABLE @DATA(lt_po).',
      "SELECT SINGLE ernam FROM ekko INTO @DATA(lv_user) WHERE mandt = '100'.",
      'READ TABLE lt_po INTO DATA(ls_po) INDEX 1.',
      "DATA(lv_url) = 'https://example.invalid/api'.",
      "DATA(lv_password) = 'not-a-real-secret'.",
      'LOOP AT lt_po INTO DATA(ls_line).',
      '  SELECT SINGLE eknam FROM t024 INTO @DATA(lv_name) WHERE ekorg = @ls_line-ekorg.',
      'ENDLOOP.',
      'SELECT ebeln FROM ekpo INTO TABLE lt_idx FOR ALL ENTRIES IN lt_po WHERE ebeln = lt_po-ebeln.'
    ].join('\n') },
    { name: 'ZIF_DEMO', type: 'INTF', module: 'MM', description: '演示接口', source: 'INTERFACE zif_demo PUBLIC.\n  METHODS run.\nENDINTERFACE.' },
    { name: 'MSTD_SAMPLE', type: 'PROG', description: '标准对象只读参考', source: 'SELECT SINGLE mtart FROM mara INTO @DATA(lv_mtart) WHERE matnr = @lv_matnr.' }
  ]
};

test('abap-review：通过 file-snapshot 绑定自动取数、规则命中、转义与证据', (t) => {
  const dir = tempDir(t);
  const snapshotFile = writeJson(path.join(dir, 'inputs/review.json'), reviewSnapshot);
  initProject(dir, { host: 'test-host', toolsInspected: true, capabilities: { 'abap.source.read': { status: 'bound', reason: 'file snapshot', binding: { kind: 'file-snapshot', path: 'inputs/review.json' } } } });
  assert.ok(fs.existsSync(snapshotFile));
  const res = run(REVIEW, [], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout);
  assert.equal(out.ok, true); assert.equal(out.snapshotSynthetic, true);
  assert.equal(out.reportId, 'AR-REVIEW-2026-12');
  assert.equal(out.resultSummary.objects, 3); assert.equal(out.resultSummary.counts.high, 2);
  for (const rule of ['AR001','AR002','AR004','AR005','AR006','AR007','AR008','AR009','AR010','AR011']) assert.ok(out.resultSummary.byRule[rule] >= 1, `命中 ${rule}`);
  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  assert.match(html, /<html lang="zh-CN">/);
  assert.match(html, /合成样例数据，仅用于功能验证/);
  assert.match(html, /ABAP 静态审查报告/);
  assert.match(html, /AR010/);
  assert.doesNotMatch(html, /<script>alert\(1\)<\/script>/); assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(html, /MISSING_I18N|undefined|\{[a-zA-Z]+\}/);
  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.snapshot.id, 'REVIEW-2026-12'); assert.match(report.snapshot.sha256, /^[a-f0-9]{64}$/);
  assert.equal(report.findings.find((f) => f.ruleId === 'AR008').evidence, "DATA(lv_password) = 'not-a-real-secret'.");
  const md = fs.readFileSync(path.join(dir, out.markdownPath), 'utf8'); assert.match(md, /合成样例数据/);
  const runJson = JSON.parse(fs.readFileSync(path.join(dir, '.sap-workbench/runs', out.runId, 'run.json'), 'utf8'));
  assert.equal(runJson.status, 'completed'); assert.equal(runJson.outputs.length, 3); assert.equal(runJson.inputs.snapshotSynthetic, true);
  assert.match(fs.readFileSync(path.join(dir, '.sap-workbench/runs', out.runId, 'evidence.jsonl'), 'utf8'), /snapshot-read/);
});

function opsBase() {
  return {
    schemaVersion: 1,
    meta: { id: '2026-W51', synthetic: true, capturedAt: '2026-12-20T08:00:00+08:00', source: '合成运维导出', system: { sid: 'PRD', client: '100' }, period: { from: '2026-12-14', to: '2026-12-20', previousFrom: '2026-12-07', previousTo: '2026-12-13' } },
    datasets: {
      dumps: { current: { status: 'read', items: [{ date: '2026-12-17', runtimeError: 'COMPUTE_INT_ZERODIVIDE', program: 'ZMMR_PO_TRACK', count: 2 }, { date: '2026-12-18', runtimeError: 'DBIF_RSQL_SQL_ERROR', program: 'ZMMR_PO_TRACK' }] }, previous: { status: 'read', items: [{ date: '2026-12-10', runtimeError: 'DBIF_RSQL_SQL_ERROR', program: 'ZMMR_PO_TRACK' }] } },
      jobFailures: { current: { status: 'read', items: [] }, previous: { status: 'read', items: [{ date: '2026-12-09', name: 'ZJOB_MONTH_END' }] } },
      updateErrors: { current: { status: 'read', items: [{ date: '2026-12-16', message: '物料主数据未维护', count: 4 }] }, previous: { status: 'unavailable', reason: '未提供上期更新错误导出' } },
      idocErrors: { current: { status: 'unavailable', reason: '未导出 IDoc 错误摘要' }, previous: { status: 'read', items: [] } }
    },
    transportChanges: [{ request: 'DEVK900123', description: '采购报表调整', changedAt: '2026-12-16', changedPrograms: ['ZMMR_PO_TRACK', 'ZMMR_OTHER'] }]
  };
}

test('ops-report：周期对比、未读取语义、传输线索与报告产物', (t) => {
  const dir = tempDir(t); initProject(dir);
  const f = writeJson(path.join(dir, 'inputs/ops.json'), opsBase());
  const res = run(OPS, ['--snapshot', f], dir); assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout); assert.equal(out.ok, true); assert.equal(out.snapshotSynthetic, true); assert.equal(out.reportId, 'OPS-2026-W51');
  assert.deepEqual(out.resultSummary.totals, { dumps: 3, jobFailures: 0, updateErrors: 4, idocErrors: null });
  assert.deepEqual(out.resultSummary.unavailable, ['idocErrors']); assert.equal(out.resultSummary.datasetsRead, 3);
  assert.equal(out.resultSummary.groupedCounts.dumps, 2); assert.equal(out.resultSummary.matchedTransportChanges, 1);
  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.equal(report.kpis[0].value, '3'); assert.match(report.kpis[0].note, /上一周期 1/);
  const dumps = report.sections.find((s) => s.id === 'dumps');
  const newGroup = dumps.rows.find((r) => r[0].text === 'COMPUTE_INT_ZERODIVIDE · ZMMR_PO_TRACK'); assert.ok(newGroup); assert.equal(newGroup[1], '2'); assert.equal(newGroup[4].badge, '新出现');
  const idoc = report.sections.find((s) => s.id === 'idocErrors'); assert.match(idoc.emptyText, /本数据集未读取：未导出 IDoc 错误摘要/);
  const totalSection = report.sections.find((s) => s.id === 'status'); assert.equal(totalSection.rows[3][2], '—');
  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  assert.match(html, /OPS-2026-W51/); assert.match(html, /合成样例数据/); assert.match(html, /未读取/); assert.doesNotMatch(html, /MISSING_I18N|undefined/);
  assert.doesNotMatch(out.verdict, /\{/);
  assert.doesNotMatch(fs.readFileSync(path.join(dir, out.markdownPath), 'utf8'), /\{[a-z]+\}/);
});

test('ops-report：拒绝非法日期/周期与 unavailable 携带 items，且不写产物', (t) => {
  const dir = tempDir(t); initProject(dir);
  const bad1 = opsBase(); bad1.meta.id = 'BAD-DATE'; bad1.datasets.dumps.current.items[0].date = '2026-12-28';
  let res = run(OPS, ['--snapshot', writeJson(path.join(dir, 'inputs/bad1.json'), bad1)], dir);
  assert.equal(res.status, 1); assert.equal(parseFail(res).error.code, 'INVALID_SNAPSHOT');
  assert.equal(fs.existsSync(path.join(dir, 'sap-artifacts/ops/OPS-BAD-DATE')), false);
  const bad2 = opsBase(); bad2.meta.id = 'BAD-UNAVAIL'; bad2.datasets.idocErrors.current.items = [{ date: '2026-12-15', messageType: 'ORDERS', status: '51' }];
  res = run(OPS, ['--snapshot', writeJson(path.join(dir, 'inputs/bad2.json'), bad2)], dir);
  assert.equal(res.status, 1); assert.equal(parseFail(res).error.code, 'INVALID_SNAPSHOT');
  const bad3 = opsBase(); bad3.meta.period.to = '2027-01-20';
  res = run(OPS, ['--snapshot', writeJson(path.join(dir, 'inputs/bad3.json'), bad3)], dir);
  assert.equal(res.status, 1); assert.equal(parseFail(res).error.code, 'INVALID_SNAPSHOT');
});

function transportBase() {
  return {
    schemaVersion: 1,
    meta: { id: '2026-12-QA', synthetic: true, capturedAt: '2026-12-19T10:00:00+08:00', source: '合成传输导出', system: { sid: 'DEV', client: '100' } },
    candidateRequests: [
      { id: 'DEVK900123', description: '采购报表增强', owner: 'DEV_USER_A', status: 'open', tasks: [
        { id: 'DEVK900124', status: 'released', objects: [{ type: 'PROG', name: 'ZMMR_PO_TRACK', package: 'ZMM' }, { type: 'TABL', name: 'ZMMT_PO_HDR', package: '$TMP' }] },
        { id: 'DEVK900125', status: 'open', objects: [] }
      ] },
      { id: 'DEVK900124', description: '采购报表配套表', status: 'open', tasks: [
        { status: 'released', objects: [{ type: 'PROG', name: 'ZMMR_PO_TRACK', package: 'ZMM' }, { type: 'TABL', name: 'ZMMT_PO_NEW', package: 'ZMM' }] }
      ] },
      { id: 'DEVK900125', description: '健康小程序', status: 'open', tasks: [ { status: 'released', objects: [{ type: 'PROG', name: 'ZHEALTHY_DEMO', package: 'ZMM' }] } ] }
    ],
    inactiveObjects: [{ type: 'PROG', name: 'ZMMR_PO_TRACK' }],
    dependencies: [{ object: { type: 'PROG', name: 'ZMMR_PO_TRACK' }, uses: { type: 'TABL', name: 'ZMMT_PO_NEW' }, released: false, dependencyRequest: 'DEVK900201' }],
    target: { requested: true, status: 'read', overwrites: [{ request: 'DEVK900123', object: { type: 'PROG', name: 'ZMMR_PO_TRACK' }, detail: '目标存在不同版本' }], missingDependencies: [{ request: 'DEVK900124', object: { type: 'TABL', name: 'ZMMT_PO_NEW' } }], rollbacks: [{ request: 'DEVK900124', object: { type: 'TABL', name: 'ZMMT_PO_NEW' }, detail: '回滚影响历史数据' }] }
  };
}

test('sap-transport-check：阻断/需检查/就绪、规则覆盖与目标未读取语义', (t) => {
  const dir = tempDir(t); initProject(dir);
  const f = writeJson(path.join(dir, 'inputs/transport.json'), transportBase());
  const res = run(TRANSPORT, ['--snapshot', f], dir); assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout); assert.equal(out.ok, true); assert.equal(out.reportId, 'TR-2026-12-QA');
  assert.deepEqual(out.resultSummary.counts, { ready: 1, check: 0, blocked: 2 });
  assert.deepEqual(out.resultSummary.target, { requested: true, status: 'read' });
  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  const reqs = report.sections.find((s) => s.id === 'requests').rows;
  assert.deepEqual(reqs.map((r) => r[0].text), ['DEVK900123', 'DEVK900124', 'DEVK900125']);
  assert.deepEqual(reqs.map((r) => r[1].badge), ['阻断', '阻断', '就绪']);
  const rulesHit = new Set(report.sections.find((s) => s.id === 'findings').rows.map((r) => r[1].text.slice(0, 5)));
  for (const id of ['TR001','TR002','TR003','TR004','TR005','TR007','TR008','TR009']) assert.ok(rulesHit.has(id), `命中 ${id}`);
  assert.equal(rulesHit.has('TR006'), false);
  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  assert.match(html, /<html lang="zh-CN">/); assert.match(html, /合成样例数据/); assert.match(html, /阻断/); assert.match(html, /本地包/); assert.doesNotMatch(html, /MISSING_I18N|undefined/);

  const unavailable = transportBase(); unavailable.meta.id = 'TARGET-UNREAD'; unavailable.target = { requested: true, status: 'unavailable', reason: '尚未导出目标状态' };
  const f2 = writeJson(path.join(dir, 'inputs/transport-unread.json'), unavailable);
  const res2 = run(TRANSPORT, ['--snapshot', f2], dir); assert.equal(res2.status, 0, res2.stderr);
  const out2 = JSON.parse(res2.stdout);
  assert.equal(out2.resultSummary.counts.ready, 0); assert.equal(out2.resultSummary.counts.check, 1); assert.equal(out2.resultSummary.counts.blocked, 2);
  assert.ok(JSON.parse(fs.readFileSync(path.join(dir, out2.jsonPath), 'utf8')).sections.find((s) => s.id === 'findings').rows.some((r) => r[1].text.startsWith('TR006')));
  assert.doesNotMatch(out2.verdict, /\{/);

  const bad = transportBase(); bad.meta.id = 'BAD-TARGET'; bad.target.overwrites[0].request = 'NOT-A-CANDIDATE';
  const res3 = run(TRANSPORT, ['--snapshot', writeJson(path.join(dir, 'inputs/transport-bad.json'), bad)], dir);
  assert.equal(res3.status, 1); assert.equal(parseFail(res3).error.code, 'INVALID_SNAPSHOT');
  assert.equal(fs.existsSync(path.join(dir, 'sap-artifacts/transport/checks/TR-BAD-TARGET')), false);
});

function dumpDiagnoseBase() {
  return {
    schemaVersion: 1,
    meta: { id: 'INC-2026-1201', synthetic: true, capturedAt: '2026-12-19T10:00:00+08:00', source: '合成事件导出', system: { sid: 'PRD', client: '100' } },
    incident: { title: '采购订单跟踪报表运行时转储', kind: 'dump', symptom: '用户执行报表时触发短转储', occurredAt: '2026-12-18T09:20:00+08:00', subject: { runtimeError: 'COMPUTE_INT_ZERODIVIDE', program: 'ZMMR_PO_TRACK', line: 2, lastKnownGoodAt: '2026-12-15' } },
    evidence: {
      sources: [{ name: 'ZMMR_PO_TRACK', type: 'PROG', source: 'REPORT zmmr_po_track.\nDATA(lv_rate) = lv_amount / lv_qty.\nWRITE lv_rate.' }],
      recentChanges: [{ request: 'DEVK900123', changedAt: '2026-12-17', description: '采购报表调整', objects: [{ type: 'PROG', name: 'ZMMR_PO_TRACK' }] }]
    }
  };
}

test('sap-diagnose：直接证据给高可信候选，变更按时间关系列为线索', (t) => {
  const dir = tempDir(t); initProject(dir);
  const f = writeJson(path.join(dir, 'inputs/diagnose.json'), dumpDiagnoseBase());
  const res = run(DIAGNOSE, ['--snapshot', f], dir); assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout); assert.equal(out.ok, true); assert.equal(out.reportId, 'DG-INC-2026-1201');
  assert.equal(out.resultSummary.incidentKind, 'dump'); assert.equal(out.resultSummary.top.category, 'dumpArithmeticZero'); assert.equal(out.resultSummary.top.confidence, 'high');
  assert.ok(out.resultSummary.candidateCount >= 2); assert.deepEqual(out.resultSummary.matchedChanges, ['DEVK900123']);
  assert.equal(out.resultSummary.sourcesExamined, 1);
  const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  const ev = report.sections.find((s) => s.id === 'evidence').items; assert.ok(ev.some((x) => x.code && x.code.includes('lv_amount / lv_qty')));
  assert.ok(ev.some((x) => /DEVK900123/.test(x.title) && /晚于上次/.test(x.badge)));
  const hyp = report.sections.find((s) => s.id === 'hypotheses').items;
  assert.ok(hyp.some((x) => x.title.includes('近期变更与故障对象') && x.meta[0].value.includes('晚于上次已知良好时点')));
  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8');
  assert.match(html, /<html lang="zh-CN">/); assert.match(html, /合成样例数据/); assert.match(html, /根因候选/); assert.match(html, /算术异常/); assert.doesNotMatch(html, /MISSING_I18N|undefined/);

  const noEvidence = { schemaVersion: 1, meta: { id: 'JOB-2026-01', synthetic: true }, incident: { title: '月末作业中止', kind: 'job_failure', symptom: '作业在步骤 2 中止', occurredAt: '2026-12-18', subject: { jobName: 'ZJOB_MONTH_END' } } };
  const f2 = writeJson(path.join(dir, 'inputs/job-generic.json'), noEvidence);
  const r2 = run(DIAGNOSE, ['--snapshot', f2], dir); assert.equal(r2.status, 0, r2.stderr);
  const o2 = JSON.parse(r2.stdout); assert.equal(o2.resultSummary.top.category, 'jobGeneric'); assert.equal(o2.resultSummary.top.confidence, 'low');

  const idoc = { schemaVersion: 1, meta: { id: 'IDOC-2026-01', synthetic: true }, incident: { title: '采购订单 IDoc 错误', kind: 'idoc_error', symptom: '订单接口报错', occurredAt: '2026-12-18', subject: { messageType: 'ORDERS', idocStatus: '51', errorText: '供应商主数据未维护，请检查' } }, evidence: { recentChanges: [{ request: 'DEVK900300', changedAt: '2026-12-17', objects: [{ type: 'PROG', name: 'Z_IDOC_ORDERS_IN' }] }] } };
  const f3 = writeJson(path.join(dir, 'inputs/idoc.json'), idoc);
  const r3 = run(DIAGNOSE, ['--snapshot', f3], dir); assert.equal(r3.status, 0, r3.stderr);
  const o3 = JSON.parse(r3.stdout); assert.equal(o3.resultSummary.top.category, 'text_missingData'); assert.deepEqual(o3.resultSummary.matchedChanges, ['DEVK900300']);
  const jobLock = { schemaVersion: 1, meta: { id: 'JOB-LOCK-01', synthetic: true }, incident: { title: '月末作业锁冲突', kind: 'job_failure', symptom: '步骤 2 中止', occurredAt: '2026-12-19', subject: { jobName: 'ZJOB_MONTH_END', errorText: '作业步骤 2 因锁冲突中止（合成样例）' } } };
  const r5 = run(DIAGNOSE, ['--snapshot', writeJson(path.join(dir, 'inputs/job-lock.json'), jobLock)], dir); assert.equal(r5.status, 0, r5.stderr);
  const o5 = JSON.parse(r5.stdout); assert.equal(o5.resultSummary.top.category, 'text_lock'); assert.equal(o5.resultSummary.top.confidence, 'medium');

  const bad = dumpDiagnoseBase(); bad.meta.id = 'BAD-DUMP'; delete bad.incident.subject.runtimeError;
  const r4 = run(DIAGNOSE, ['--snapshot', writeJson(path.join(dir, 'inputs/bad-dump.json'), bad)], dir);
  assert.equal(r4.status, 1); assert.equal(parseFail(r4).error.code, 'INVALID_SNAPSHOT');
});

test('只读报告 CLI：缺少快照来源、非法 JSON/版本与路径边界', (t) => {
  const dir = tempDir(t);
  const notInit = run(REVIEW, ['--snapshot', path.join(dir, 'missing.json')], dir); assert.equal(notInit.status, 1); assert.equal(parseFail(notInit).error.code, 'NOT_INITIALIZED');
  initProject(dir);
  const noSource = run(REVIEW, [], dir); assert.equal(noSource.status, 1); assert.equal(parseFail(noSource).error.code, 'NO_SNAPSHOT_SOURCE');
  const badJson = path.join(dir, 'inputs/bad.json'); fs.mkdirSync(path.dirname(badJson), { recursive: true }); fs.writeFileSync(badJson, '{ broken');
  const r = run(REVIEW, ['--snapshot', badJson], dir); assert.equal(r.status, 1); assert.equal(parseFail(r).error.code, 'INVALID_SNAPSHOT_JSON');
  const wrongVersion = writeJson(path.join(dir, 'inputs/v2.json'), { schemaVersion: 2, meta: { id: 'X-01', synthetic: true } });
  const rv = run(REVIEW, ['--snapshot', wrongVersion], dir); assert.equal(rv.status, 1); assert.equal(parseFail(rv).error.code, 'UNSUPPORTED_SNAPSHOT_VERSION');
  const noSynthetic = structuredClone(reviewSnapshot); noSynthetic.meta.id = 'NO-SYNTH'; delete noSynthetic.meta.synthetic;
  const rs = run(REVIEW, ['--snapshot', writeJson(path.join(dir, 'inputs/no-synthetic.json'), noSynthetic)], dir);
  assert.equal(rs.status, 1); assert.equal(parseFail(rs).error.code, 'INVALID_SNAPSHOT_META');
  assert.equal(run(REVIEW, ['--bogus'], dir).status, 1);
});
