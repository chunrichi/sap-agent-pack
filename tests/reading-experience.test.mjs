import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSystemLogic } from '../.agents/sap/toolkit/lib/system-logic.mjs';
import { renderDocumentHtml, renderDocumentMarkdown } from '../.agents/sap/toolkit/lib/doc-kit.mjs';
import { createTranslator } from '../.agents/sap/toolkit/lib/i18n.mjs';
import { REPORT_COCKPIT_CSS } from '../.agents/sap/toolkit/lib/report-cockpit-css.mjs';
import { LOGIC_CSS } from '../.agents/sap/toolkit/lib/system-logic-css.mjs';

function demoLogicSnapshot() {
  return {
    schemaVersion: 1,
    meta: { id: 'READING-DEMO-01', title: '阅读体验演示', synthetic: true, source: '单元测试显式快照', system: 'S/4HANA · 测试', capturedAt: '2026-01-01T00:00:00.000Z' },
    nodes: [
      { id: 'P1', name: 'Z_DEMO_ENTRY', type: 'PROG', package: 'ZPKG_A', description: '入口程序' },
      { id: 'P2', name: 'Z_DEMO_CALC', type: 'PROG', package: 'ZPKG_B', description: '计算程序' },
      { id: 'T1', name: 'Z_DEMO_DATA', type: 'TABL', package: 'ZPKG_B', description: '数据表' },
    ],
    edges: [
      { from: 'P1', to: 'P2', kind: 'calls', confidence: 'direct', evidence: 'snap:e1' },
      { from: 'P2', to: 'T1', kind: 'writes', confidence: 'direct', evidence: 'snap:e2' },
    ],
    entries: [{ id: 'ENTRY:P1', name: 'TCODE:ZDEMO', kind: 'transaction', node: 'P1', description: '演示入口' }],
    sources: [{ id: 'src-demo', title: '演示来源', kind: 'snapshot', status: 'provided', path: 'inputs/demo.json', summary: '仅用于测试' }],
    gaps: [{ code: 'DEMO_INFO', message: '演示 info 缺口', severity: 'info' }],
  };
}

test('system-logic 阅读层：覆盖环图/关键发现/漏斗/渐进折叠/Markdown 图形与无脚本动效', () => {
  const r = buildSystemLogic(demoLogicSnapshot(), { generatedAt: '2026-01-01T00:00:00.000Z' });
  const html = r.files.find((f) => f.path === 'index.html').content;
  const md = r.files.find((f) => f.path === 'index.md').content;
  for (const needle of ['lg-cover-grid', 'lg-readout', 'lg-rings', 'lg-ring-val', 'lg-findings', '关键发现', 'lg-funnel', '入口漏斗', 'lg-fold', 'lg-toc-m', 'lg-statline', '@keyframes lgRing', '@keyframes lgGrow', 'prefers-reduced-motion:reduce', '@media print']) assert.ok(html.includes(needle), 'HTML 缺少 ' + needle);
  assert.ok(html.includes('lg-synth') && html.includes('合成样例'), '合成样例应显式标注');
  assert.ok(html.includes('<details class="lg-fold"'), '大表/口径应按需折叠');
  assert.ok(html.includes('<details class="lg-hero-meta">'), '快照来源与口径应折叠');
  assert.ok(!/<script\b/i.test(html), 'HTML 必须保持无脚本');
  assert.ok(!/https?:\/\/(?!www\.w3\.org\/2000\/svg)/.test(html), 'HTML 不得有外链资源');
  for (const needle of ['## 30 秒看懂', '## 关键发现', '## 阅读路线', '## 04 入口链路与代表链', '```mermaid', 'flowchart LR', '![包级逻辑拓扑](diagrams/system-topology.svg)', '[入口代表链](diagrams/entry-flow.svg)', '████', '<details>', '| 覆盖指标 | 进度 | 数值 |']) assert.ok(md.includes(needle), 'Markdown 缺少 ' + needle);
  assert.ok(!/<script\b/i.test(md) && !md.includes('左右滑动'), 'Markdown 不得出现脚本或横滑提示');
  assert.ok(LOGIC_CSS.includes('@keyframes lgRise') && LOGIC_CSS.includes('prefers-reduced-motion:reduce') && LOGIC_CSS.includes('@media print'), 'LOGIC_CSS 动效/减动效/打印契约');
  assert.ok(!/(?:linear|radial)-gradient\(|url\(|@import/.test(LOGIC_CSS), 'LOGIC_CSS 禁止渐变/外链');
});

function demoDoc() {
  return {
    key: 'architecture-design', title: '架构设计文档', docLabel: '架构设计文档', reportId: 'DOC-DEMO-01', language: 'zh-CN', generatedAt: '2026-01-01T00:00:00.000Z',
    docLabelShort: '架构', subtitle: '演示卷 · 阅读驾驶舱', summary: '本卷用一章说明架构结论与证据边界，供阅读体验单元测试使用。',
    project: { name: '阅读体验演示项目' },
    snapshot: { id: 'SNAP-DEMO-01', synthetic: false, version: 'v1-demo', statusLabel: '评审中', source: '显式只读快照来源', capturedAt: '2026-01-01T00:00:00.000Z', sha256: 'a'.repeat(64) },
    reportId: 'DOC-DEMO-01', htmlFile: 'architecture-design-zh-CN.html', mdFile: 'architecture-design-zh-CN.md', jsonFile: 'architecture-design-zh-CN.json',
    completeness: { score: 86, grade: 'complete', gradeLabel: '完整', checks: [{ key: 'a', label: '检查 A', weight: 10, points: 10, ratio: 1 }, { key: 'b', label: '检查 B', weight: 10, points: 6, ratio: 0.6 }] },
    kpis: [{ label: '本卷完整度', value: '86', note: '完整', tone: 'green' }, { label: '架构决策', value: '3' }],
    stats: { sections: 1, blocks: 2, tables: 1, figures: 0 },
    sections: [{ id: 'arch-demo', kicker: '01', title: '架构摘要', description: '先给出结论、约束与证据边界。', blocks: [{ type: 'paragraph', text: '正文结论。' }, { type: 'table', columns: [{ label: '字段' }, { label: '内容' }], rows: [['约束', '只读离线']] }] }, { id: 'arch-risks', kicker: '02', title: '风险与缺口', description: '列出开放问题与边界。', blocks: [{ type: 'paragraph', text: '风险说明。' }] }],
    crossLinks: [], nav: {}, accent: 'teal',
  };
}

test('solution-docs 驾驶舱：完整度环图/章节密度/章节 meta/折叠口径与 Markdown 速览/Mermaid 阅读流', () => {
  const t = createTranslator('zh-CN'); const doc = demoDoc();
  const html = renderDocumentHtml(doc, t, { version: '0.8.0' });
  const md = renderDocumentMarkdown(doc, t, { version: '0.8.0' });
  for (const needle of ['hero-cockpit', 'cockpit-ring-val', 'cockpit-ring-num', 'cockpit-facts', 'cockpit-bars', 'sec-meta', '内容块', 'boundary-fold', 'hero-meta-fold', 'hero-actions', '开始阅读', 'Markdown 版', '@keyframes docRing', '@keyframes docBar', 'prefers-reduced-motion:reduce', '@media print']) assert.ok(html.includes(needle), '文档 HTML 缺少 ' + needle);
  assert.ok(html.includes('class="banner banner--boundary"'), '边界声明语义保留在折叠口径内');
  assert.ok(html.includes('a'.repeat(64)), '页面保留快照指纹');
  for (const needle of ['## 先看结论', '## 本卷速览', '| # | 章节 | 内容块 | 表格 | 图表 | 这一章讲什么 |', '```mermaid', 'flowchart LR', 'R0["01 架构摘要"]', '## 目录', '- [01. 架构摘要](#arch-demo)', '<details>', '来源、快照与版本', '边界声明', '完整度 **86 / 100**', '█']) assert.ok(md.includes(needle), '文档 Markdown 缺少 ' + needle);
  assert.ok(!/<script\b/i.test(html) && !/<script\b/i.test(md), '文档 HTML/Markdown 无脚本');
  assert.ok(REPORT_COCKPIT_CSS.includes('@keyframes docRise') && REPORT_COCKPIT_CSS.includes('prefers-reduced-motion:reduce') && REPORT_COCKPIT_CSS.includes('@media print'));
  assert.ok(!/(?:linear|radial)-gradient\(|url\(|@import/.test(REPORT_COCKPIT_CSS), '驾驶舱 CSS 无渐变/外链');
});
