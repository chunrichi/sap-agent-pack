import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DOC_CSS } from '../.agents/sap/toolkit/lib/doc-css.mjs';
import { REPORT_THEME_VERSION, REPORT_THEME_CSS, REPORT_PALETTE, REPORT_SERIF } from '../.agents/sap/toolkit/lib/report-theme.mjs';
import { LOGIC_CSS } from '../.agents/sap/toolkit/lib/system-logic-css.mjs';
import { KIND_COLORS } from '../.agents/sap/toolkit/lib/doc-diagrams.mjs';
import { buildSystemLogic } from '../.agents/sap/toolkit/lib/system-logic.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIB = path.join(ROOT, '.agents/sap/toolkit/lib');

test('报告主题契约：共享纸面/墨色令牌、无渐变/外链、DOC_CSS 追加载入与打印覆盖', () => {
  assert.equal(REPORT_THEME_VERSION, '0.8.0');
  assert.equal(REPORT_PALETTE.brand, '#0f5b5f'); assert.equal(REPORT_PALETTE.canvas, '#f3f1eb'); assert.equal(REPORT_PALETTE.ink, '#172126');
  assert.ok(REPORT_SERIF.includes('Songti SC') && REPORT_SERIF.includes('Iowan Old Style'));
  for (const [name, css] of [['report-theme', REPORT_THEME_CSS], ['system-logic', LOGIC_CSS]]) {
    assert.ok(css.length > 4000, name + ' 主题样式非空');
    assert.ok(!/(?:linear|radial)-gradient\s*\(/i.test(css), name + ' 不以渐变装饰');
    assert.ok(!/(?:url\s*\(|@import|<script\b)/i.test(css), name + ' 无外链资源或脚本');
    assert.ok(!/(?:#2457e6|#6a3de0|#7c3aed|#0b7a74|#b45309|#b01c5c)/i.test(css), name + ' 不含旧高饱和蓝紫主题色');
    assert.ok(css.includes('@media print'), name + ' 包含打印规则');
    assert.ok(css.includes('@media(prefers-reduced-motion:reduce)'), name + ' 尊重减少动效');
  }
  assert.ok(DOC_CSS.endsWith(REPORT_THEME_CSS), '主题作为覆盖层追加在基础 DOC_CSS 后，旧选择器可被统一覆盖');
  assert.ok(DOC_CSS.includes('scroll-margin-top:72px') && DOC_CSS.includes('@media(max-width:1180px)'), '粘性顶栏锚点偏移与响应式规则');
  assert.ok(REPORT_THEME_CSS.indexOf('@media print') > REPORT_THEME_CSS.indexOf('@media(max-width:780px)'), '主题打印规则位于响应式规则后');
  assert.ok(REPORT_THEME_CSS.includes('.hero{background:#fff!important;color:#172126!important'), '打印时封面不沿用深色海报');
  assert.ok(REPORT_THEME_CSS.includes('.scroll-hint{display:none!important}'), '打印隐藏滑动提示');
  const dg0 = fs.readFileSync(path.join(LIB, 'doc-diagrams.mjs'), 'utf8');
  for (const id of ['#27684a', '#8f621b', '#9e4033']) assert.ok(dg0.includes(id), 'SVG 语义色统一');
  assert.ok(LOGIC_CSS.includes('.lg-scroll-hint{display:none}') && LOGIC_CSS.includes('table.lg-table td,table.lg-table th{white-space:nowrap}'), '窄屏宽表自有滑动提示与列宽保护');
  assert.ok(LOGIC_CSS.includes('.lg-grid2>*,.lg-grid3>*{min-width:0}'), '双栏子项允许内容收缩避免撑宽移动布局');
});

test('主题进入 system-logic 渲染产物：纸面报告标签、编辑式布局、无旧蓝紫/脚本/外链', () => {
  const snap = { schemaVersion: 1, meta: { id: 'SL-THEME-01', synthetic: true, source: 'unit theme' }, nodes: [{ id: 'P', name: 'ZP', type: 'PROG', package: 'ZA' }], entries: [{ id: 'E1', name: 'TCODE:ZP', kind: 'transaction', node: 'P' }] };
  const r = buildSystemLogic(snap, { generatedAt: '2026-01-01T00:00:00.000Z' });
  const html = r.files.find((f) => f.path === 'index.html').content;
  assert.ok(html.includes('Report theme 0.8') || html.includes('Editorial Enterprise'));
  assert.ok(html.includes('<div class="lg-toc-kicker">报告目录</div>'));
  assert.ok(html.includes('system-logic v0.8.0 · 离线只读报告'));
  assert.ok(html.includes('class="lg-kpis"') && html.includes('class="lg-top"'));
  assert.ok(!/<script\b|(?:src|href)="https?:\/\//i.test(html));
  const themeAt = html.indexOf('Report theme 0.8'); assert.ok(themeAt > 0, '内联生效主题');
  const activeTail = html.slice(themeAt);
  assert.ok(!/(?:linear|radial)-gradient\s*\(/i.test(activeTail), '生效主题覆盖层与逻辑报告样式不含渐变');
  assert.ok(activeTail.includes('Editorial Enterprise') && activeTail.includes('.lg-kpis') && activeTail.includes('@media print'));
  const md = r.files.find((f) => f.path === 'index.md').content;
  assert.ok(!md.includes('<style') && !md.includes('linear-gradient'));
});

test('SVG 调色板统一为克制石油蓝绿/赭石/灰调，移除高饱和蓝紫配色', () => {
  assert.equal(KIND_COLORS.sap, '#0f5b5f'); assert.equal(KIND_COLORS.actor, '#66516b'); assert.equal(KIND_COLORS.data, '#2f6a63');
  const dg = fs.readFileSync(path.join(LIB, 'doc-diagrams.mjs'), 'utf8');
  assert.ok(!/(?:#2457e6|#6a3de0|#7c3aed|#b01c5c|#b45309|#0b7a74)/i.test(dg), 'solution-docs 图示不再使用旧高饱和蓝紫色');
  const sl = fs.readFileSync(path.join(LIB, 'system-logic-svg.mjs'), 'utf8');
  assert.ok(sl.includes('#0f5b5f') && sl.includes('#8f621b') && sl.includes('Iowan Old Style'));
  assert.ok(!/(?:#2457e6|#6a3de0|#7c3aed|#b01c5c|#b45309|#0b7a74)/i.test(sl), 'system-logic SVG 配色全局一致');
  for (const id of ['#0f5b5f', '#8f621b', '#2f6a63']) assert.ok(sl.includes(id));
});
