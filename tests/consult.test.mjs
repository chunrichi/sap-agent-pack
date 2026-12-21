import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadKnowledgeModules, knowledgePackDigest, searchKnowledge, buildConsultReport, CONSULT_KNOWLEDGE_VERSION } from '../.agents/sap/toolkit/lib/consult.mjs';
import { createTranslator } from '../.agents/sap/toolkit/lib/i18n.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SETUP = path.join(ROOT, '.agents/skills/sap-setup/scripts/sap-setup.mjs');
const CONSULT = path.join(ROOT, '.agents/skills/sap-consult/scripts/sap-consult.mjs');
function tempDir(t) { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sap-agent-pack-consult-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); return dir; }
function run(script, args, cwd) { return spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' }); }
function initProject(t) {
  const dir = tempDir(t); const answers = path.join(dir, 'setup.json');
  fs.writeFileSync(answers, JSON.stringify({ projectCode: 'RETAIL-S4', projectName: '零售模块咨询示例', language: 'zh-CN', modules: ['MM', 'SD', 'FI', 'CO', 'WM'], businessCountries: ['CN'] }));
  const res = run(SETUP, ['init', '--answers', answers], dir); assert.equal(res.status, 0, res.stderr); return dir;
}

test('consult：知识包完整性、中文检索相关性、模块过滤与未覆盖边界', () => {
  assert.equal(CONSULT_KNOWLEDGE_VERSION, '0.8.0');
  const kb = loadKnowledgeModules();
  assert.deepEqual(kb.modules.map((m) => m.code), ['MM','SD','FI','CO','WM','PP','QM','PM','PS','TM','HCM','BW','Ariba','TR','EWM','LE','BC','CROSS']);
  assert.deepEqual(kb.modules.slice(0, 14).map((m) => m.entries.length), Array(14).fill(7));
  assert.deepEqual(kb.modules.slice(14, 17).map((m) => m.entries.length), [6, 6, 6]);
  assert.equal(kb.modules[17].entries.length, 11);
  assert.equal(kb.entries.length, 127); assert.equal(new Set(kb.entries.map((e) => e.id)).size, 127);
  const categories = new Set(['overview','process','master-data','config','integration','pitfall','enhancement']); const codes = new Set(kb.modules.map((m) => m.code));
  for (const e of kb.entries) { assert.ok(e.id && e.title && e.summary && e.category && e.module); assert.ok(categories.has(e.category), e.id); assert.ok(e.bullets.length >= 4, e.id); assert.ok(e.tags.length >= 3, e.id); assert.ok(e.caveats.length > 10, e.id); for (const rel of e.relatedModules) assert.ok(codes.has(rel), e.id + ': ' + rel); }
  for (const mod of kb.modules.slice(0, 17)) for (const c of ['overview','process','master-data','config','integration','pitfall']) assert.ok(mod.entries.some((e) => e.category === c), mod.code + ' 缺少 ' + c);
  for (const mod of kb.modules.slice(0, 14)) assert.ok(mod.entries.some((e) => e.category === 'enhancement'), mod.code + ' 缺少增强参考');
  for (const mod of kb.modules.slice(0, 14)) for (const topic of ['workflows','tcodes','tables','spro','bapi','enhancements']) assert.ok(fs.existsSync(path.join(ROOT, '.agents/sap/knowledge/references/modules', mod.code + '-' + topic + '.md')), mod.code + ' ' + topic + ' 参考文件');
  assert.ok(fs.existsSync(path.join(ROOT, '.agents/sap/knowledge/references/common/tcodes.md')));
  assert.ok(fs.existsSync(path.join(ROOT, '.agents/sap/knowledge/references/country/cn.md')));
  assert.ok(fs.existsSync(path.join(ROOT, '.agents/sap/knowledge/references/industry/retail.md')));
  assert.ok(fs.existsSync(path.join(ROOT, '.agents/sap/knowledge/references/relations/procurement.json')));
  const digest = knowledgePackDigest(kb); assert.match(digest, /^[0-9a-f]{64}$/); assert.equal(digest, knowledgePackDigest(kb));

  const p2p = searchKnowledge('采购订单收货后发票校验差异怎么排查？MM 与 FI 分别看什么？');
  assert.ok(p2p.hits.length >= 3 && p2p.hits.length <= 5); assert.ok(p2p.topScore > 10);
  assert.ok(p2p.hits.some((h) => h.id === 'CROSS-P2P-01')); assert.ok(p2p.hits.some((h) => h.id === 'MM-PROCESS-01'));
  assert.ok(p2p.hits.every((h) => ['MM', 'FI', 'CO', 'WM', 'SD', 'CROSS'].includes(h.module)));
  assert.ok(p2p.mentionedModules.includes('MM') && p2p.mentionedModules.includes('FI')); assert.deepEqual(p2p.outOfScopeMentions, []); assert.equal(p2p.noHitReason, null);
  const mmProcessText = p2p.hits.find((h) => h.id === 'MM-PROCESS-01').bullets.join(' '); assert.ok(mmProcessText.includes('MIRO') && mmProcessText.includes('MIGO'));
  assert.equal(p2p.digest, digest); assert.ok(p2p.hits.every((h, i) => i === 0 || h.score <= p2p.hits[i - 1].score));

  const o2c = searchKnowledge('销售订单到开票再到收款，SD 和 FI 的衔接点是什么？');
  assert.ok(o2c.hits.some((h) => h.category === 'process' && h.module === 'SD')); assert.ok(o2c.hits.some((h) => h.category === 'integration'));
  const fiOnly = searchKnowledge('收货发票校验 GR/IR 与应付账款怎么排查？', { modules: ['fi'], top: 8 });
  assert.ok(fiOnly.hits.length >= 2); assert.ok(fiOnly.hits.every((h) => h.module === 'FI')); assert.deepEqual(fiOnly.moduleFilter, ['FI']);
  const co = searchKnowledge('成本中心和利润中心在 S/4HANA 中与总账 ACDOCA 是什么关系？');
  assert.ok(co.hits.some((h) => h.module === 'CO')); assert.ok(co.hits[0].id.startsWith('CO-'));
  const wm = searchKnowledge('WM 和 EWM 如何选择？');
  assert.ok(wm.hits.some((h) => h.module === 'WM')); assert.ok(wm.hits.some((h) => h.module === 'EWM')); assert.deepEqual(wm.outOfScopeMentions, []);
  const ewm = searchKnowledge('EWM 仓储任务和波次怎么配置？');
  assert.ok(ewm.hits.length > 0); assert.ok(ewm.hits.some((h) => h.module === 'EWM' && h.category === 'config')); assert.deepEqual(ewm.outOfScopeMentions, []); assert.equal(ewm.noHitReason, null);
  const qm = searchKnowledge('QM 检验批的采样方案和检验计划怎么设置？');
  assert.ok(qm.hits.length > 0); assert.ok(qm.hits.some((h) => h.id === 'QM-CONFIG-01' && h.category === 'config')); assert.equal(qm.hits[0].module, 'QM'); assert.deepEqual(qm.outOfScopeMentions, []); assert.equal(qm.noHitReason, null);
  for (const code of ['PP', 'QM', 'PM', 'PS', 'TM', 'HCM', 'BW', 'Ariba', 'TR']) { const q = searchKnowledge(code + ' 增强 BAdI 客户出口', { modules: [code], top: 1 }); assert.ok(q.hits.length === 1 && q.hits[0].id === code + '-ENHANCEMENTS-01' && q.hits[0].category === 'enhancement', code + ' 应能检索增强条目'); }
  const miss = searchKnowledge('量子纠缠与中世纪炼金术有什么共同点？');
  assert.equal(miss.hits.length, 0); assert.equal(miss.noHitReason, 'NO_RELEVANT_KNOWLEDGE');
  assert.throws(() => searchKnowledge('采购订单', { modules: ['XYZ'] }), (e) => e.code === 'UNSUPPORTED_MODULE');
  assert.throws(() => searchKnowledge('a'), (e) => e.code === 'INVALID_QUESTION');
  assert.throws(() => searchKnowledge('有效问题测试', { top: 9 }), (e) => e.code === 'INVALID_TOP');

  const t = createTranslator('zh-CN'); const report = buildConsultReport(p2p, { t, id: 'T-01', generatedAt: '2027-01-01T00:00:00.000Z' });
  assert.equal(report.kind, 'consult'); assert.equal(report.title, '模块知识咨询简报'); assert.equal(report.tone, 'neutral');
  assert.equal(report.snapshot.sha256, digest); assert.equal(report.sections.find((s) => s.id === 'hits').items.length, p2p.hits.length);
  for (const k of Object.keys(report)) assert.notEqual(report[k], undefined);
});

test('consult CLI：简报三格式、运行证据、零命中不编造与 XSS 转义', (t) => {
  const dir = initProject(t);
  let res = run(CONSULT, ['--question', '采购订单收货后发票校验差异怎么排查？MM 与 FI 分别看什么？', '--id', 'C-P2P-01'], dir);
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(res.stdout); assert.equal(out.ok, true); assert.equal(out.skill, 'sap-consult'); assert.equal(out.consultationId, 'C-P2P-01'); assert.ok(out.hitCount >= 3);
  assert.ok(out.topHits.some((h) => h.id === 'CROSS-P2P-01')); assert.deepEqual(out.warnings, []);
  assert.match(out.htmlPath, /^sap-artifacts\/consult\/C-P2P-01\/C-P2P-01-brief-zh-CN\.html$/);
  const dirPath = path.join(dir, 'sap-artifacts/consult/C-P2P-01'); for (const ext of ['html', 'md', 'json']) assert.ok(fs.existsSync(path.join(dirPath, `C-P2P-01-brief-zh-CN.${ext}`)));
  const html = fs.readFileSync(path.join(dir, out.htmlPath), 'utf8'); const md = fs.readFileSync(path.join(dir, out.markdownPath), 'utf8'); const report = JSON.parse(fs.readFileSync(path.join(dir, out.jsonPath), 'utf8'));
  assert.match(html, /<html lang="zh-CN">/); assert.match(html, /模块知识咨询简报/); assert.match(html, /item-bullets/); assert.match(html, /sap-agent-pack v0\.8\.0/); assert.match(md, /# 模块知识咨询简报/); assert.match(md, /- 1）需求与采购/);
  assert.doesNotMatch(`${html}\n${md}`, /MISSING_I18N|undefined|\{(?:question|count|modules|items|supported|entries)\}/);
  assert.equal(report.kind, 'consult'); assert.equal(report.resultSummary.hitCount, out.hitCount); assert.equal(report.resultSummary.knowledgeDigest, knowledgePackDigest()); assert.equal(report.snapshot.sha256, report.resultSummary.knowledgeDigest);
  assert.equal(report.knowledgeHits.length, out.hitCount); assert.ok(report.knowledgeHits[0].bullets.length > 0); assert.equal(report.snapshot.synthetic, false);
  assert.ok(report.sections.find((s) => s.id === 'hits').items[0].bullets.some((b) => b.startsWith('注意：')));
  assert.ok(!html.includes('合成样例数据，仅用于功能验证'), '知识简报不是合成快照样例，不应套用合成声明');
  const runJson = JSON.parse(fs.readFileSync(path.join(dir, '.sap-workbench/runs', out.runId, 'run.json'), 'utf8'));
  assert.equal(runJson.skill, 'sap-consult'); assert.equal(runJson.status, 'completed'); assert.equal(runJson.outputs.length, 3); assert.equal(runJson.inputs.knowledgeDigest, report.snapshot.sha256); assert.equal(runJson.inputs.question, report.knowledgeHits.length ? '采购订单收货后发票校验差异怎么排查？MM 与 FI 分别看什么？' : '');
  const ev = fs.readFileSync(path.join(dir, '.sap-workbench/runs', out.runId, 'evidence.jsonl'), 'utf8'); assert.match(ev, /knowledge-search/); assert.match(ev, /consult-brief-rendered/);

  res = run(CONSULT, ['--question', 'QM 检验批的采样方案和检验计划怎么设置？', '--id', 'C-QM-01'], dir);
  assert.equal(res.status, 0, res.stderr); const qmOut = JSON.parse(res.stdout);
  assert.ok(qmOut.hitCount > 0); assert.equal(qmOut.outOfScopeMentions.length, 0); assert.ok(qmOut.topHits.some((h) => h.id === 'QM-CONFIG-01'));
  const qmMd = fs.readFileSync(path.join(dir, qmOut.markdownPath), 'utf8'); assert.match(qmMd, /QM-CONFIG-01/);

  res = run(CONSULT, ['--question', 'EWM 仓储任务和波次怎么配置？', '--id', 'C-EWM-01'], dir);
  assert.equal(res.status, 0, res.stderr); const ewmOut = JSON.parse(res.stdout);
  assert.ok(ewmOut.hitCount > 0); assert.ok(ewmOut.topHits.some((h) => h.module === 'EWM')); assert.equal(ewmOut.outOfScopeMentions.length, 0);

  res = run(CONSULT, ['--question', '量子纠缠与中世纪炼金术有什么共同点？', '--id', 'C-MISS-01'], dir);
  assert.equal(res.status, 0, res.stderr); const miss = JSON.parse(res.stdout);
  assert.equal(miss.hitCount, 0); assert.deepEqual(miss.matchedModules, []); assert.deepEqual(miss.warnings, ['NO_KNOWLEDGE_HIT']);
  const missHtml = fs.readFileSync(path.join(dir, miss.htmlPath), 'utf8'); assert.match(missHtml, /未命中内置知识/);
  const missReport = JSON.parse(fs.readFileSync(path.join(dir, miss.jsonPath), 'utf8')); assert.equal(missReport.resultSummary.noHitReason, 'NO_RELEVANT_KNOWLEDGE'); assert.deepEqual(missReport.knowledgeHits, []);
  const missRun = JSON.parse(fs.readFileSync(path.join(dir, '.sap-workbench/runs', miss.runId, 'run.json'), 'utf8')); assert.deepEqual(missRun.warnings, ['NO_KNOWLEDGE_HIT']); assert.equal(missRun.status, 'completed');

  res = run(CONSULT, ['--module', 'FI', '--top', '3', '--id', 'C-FI-TOP3', '--question', '采购发票与应付账款、GR/IR 对账看哪些表？'], dir);
  assert.equal(res.status, 0, res.stderr); const filtered = JSON.parse(res.stdout); assert.ok(filtered.hitCount >= 1 && filtered.hitCount <= 3); assert.ok(filtered.topHits.every((h) => h.module === 'FI')); assert.equal(filtered.resultSummary.moduleFilter[0], 'FI');

  const xssDir = tempDir(t); fs.writeFileSync(path.join(xssDir, 'setup.json'), JSON.stringify({ projectCode: 'XSS-01', projectName: '转义验证', modules: ['FI'] })); assert.equal(run(SETUP, ['init', '--answers', path.join(xssDir, 'setup.json')], xssDir).status, 0);
  const xssQ = '<script>alert("x")</script> 总账凭证'; res = run(CONSULT, ['--question', xssQ, '--id', 'C-ESC-01'], xssDir); assert.equal(res.status, 0, res.stderr);
  const escHtml = fs.readFileSync(path.join(xssDir, JSON.parse(res.stdout).htmlPath), 'utf8'); assert.ok(!escHtml.includes('<script>alert("x")</script>')); assert.match(escHtml, /&lt;script&gt;alert\(&quot;x&quot;\)&lt;\/script&gt; 总账凭证/);
});

test('consult CLI：参数与初始化错误码且不写产物', (t) => {
  const empty = tempDir(t); let res = run(CONSULT, ['--question', '采购订单流程'], empty); assert.equal(res.status, 1); assert.equal(JSON.parse(res.stderr).error.code, 'NOT_INITIALIZED'); assert.equal(fs.existsSync(path.join(empty, 'sap-artifacts')), false);
  const dir = initProject(t);
  const cases = [
    [[], 'INVALID_ARGUMENTS'], [['--question', 'a'], 'INVALID_QUESTION'], [['--question', 'x'.repeat(501)], 'INVALID_QUESTION'],
    [['--question', '采购订单流程', '--module', 'XYZ'], 'UNSUPPORTED_MODULE'], [['--question', '采购订单流程', '--top', '9'], 'INVALID_TOP'],
    [['--question', '采购订单流程', '--id', '../escape'], 'INVALID_ID'], [['--question', '采购订单流程', '--unknown', 'x'], 'INVALID_ARGUMENTS']
  ];
  for (const [args, code] of cases) {
    res = run(CONSULT, args, dir); assert.equal(res.status, 1, `${args.join(' ')} 应失败`); const err = JSON.parse(res.stderr); assert.equal(err.ok, false); assert.equal(err.error.code, code, `${args.join(' ')}: ${res.stderr}`);
  }
  assert.equal(fs.existsSync(path.join(dir, 'sap-artifacts/consult')), false);
});
