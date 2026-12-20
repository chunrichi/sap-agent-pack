import { renderReportHtml } from './report-render.mjs';

export { renderReportHtml };

function cellToMarkdown(cell) {
  if (cell && typeof cell === 'object') {
    if (cell.badge || cell.tone) return String(cell.badge ?? cell.text ?? '').replace(/\|/g, '\\|');
    const text = cell.mono ? '`' + String(cell.text ?? '') + '`' : String(cell.text ?? '');
    return text.replace(/\|/g, '\\|').replace(/\n/g, ' ');
  }
  return String(cell ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
}

function fenceFor(code, lang = 'text') {
  const text = String(code ?? '');
  const runs = text.match(/`+/g) || [];
  const longest = runs.reduce((max, run) => Math.max(max, run.length), 0);
  const fence = '`'.repeat(Math.max(3, longest + 1));
  return [fence + lang, text, fence];
}

// 与 report-render 的 Markdown 结构保持一致，但代码围栏长度随内容自适应，避免源码中的反引号截断围栏。
export function renderAbapMarkdown(report, t, { generatedAt = report.generatedAt, version } = {}) {
  const out = [];
  const snap = report.snapshot || {};
  out.push('# ' + report.title, '');
  out.push('- 报告 ID: ' + report.id);
  out.push('- 结论: ' + (report.verdict || '—'));
  out.push('- 快照: ' + (snap.id || '—') + ' · 来源: ' + (snap.source || '—') + ' · 采集: ' + (snap.capturedAt || '—') + (snap.sha256 ? ' · SHA-256: ' + snap.sha256.slice(0, 16) + '…' : ''));
  out.push('- 生成: ' + generatedAt + ' · sap-agent-pack v' + version, '');
  if (snap.synthetic) out.push('> ' + t('reports.shell.synthetic'), '');
  out.push('> ' + t('reports.shell.readOnly'), '');
  if (report.summary) out.push(report.summary, '');
  if (Array.isArray(report.kpis) && report.kpis.length) {
    out.push('| 指标 | 值 | 说明 |', '| --- | --- | --- |');
    for (const k of report.kpis) out.push('| ' + String(k.label).replace(/\|/g, '\\|') + ' | ' + String(k.value).replace(/\|/g, '\\|') + ' | ' + String(k.note ?? '').replace(/\|/g, '\\|') + ' |');
    out.push('');
  }
  for (const s of report.sections || []) {
    out.push('## ' + s.title, '');
    if (s.description) out.push(s.description, '');
    if (s.kind === 'table') {
      const cols = s.columns || [];
      if (!(s.rows || []).length) out.push('_' + (s.emptyText || '暂无记录') + '_', '');
      else {
        out.push('| ' + cols.map((c) => c.label).join(' | ') + ' |', '| ' + cols.map(() => '---').join(' | ') + ' |');
        for (const row of s.rows) out.push('| ' + cols.map((_, i) => cellToMarkdown(row[i])).join(' | ') + ' |');
        out.push('');
      }
    } else if (s.kind === 'list') {
      if (!(s.items || []).length) out.push('_' + (s.emptyText || '暂无记录') + '_', '');
      else for (const it of s.items) {
        out.push('### ' + (it.badge ? '[' + it.badge + '] ' : '') + it.title, '');
        if (it.body) out.push(it.body, '');
        if (Array.isArray(it.bullets) && it.bullets.length) out.push(...it.bullets.map((b) => '- ' + b), '');
        if (it.meta && it.meta.length) out.push(it.meta.map((m) => '- ' + m.label + ': ' + m.value).join('\n'), '');
        if (it.code) out.push(...fenceFor(it.code, 'text'), '');
      }
    } else if (s.kind === 'paragraph') {
      if (!(s.paragraphs || []).length) out.push('_' + (s.emptyText || '暂无记录') + '_', '');
      else out.push(...(s.paragraphs || []).flatMap((p) => [p, '']));
    }
  }
  out.push('## ' + t('reports.shell.notices'), '');
  if ((report.notices || []).length) out.push(...report.notices.map((n) => '- ' + n), '');
  else out.push('- ' + t('reports.shell.noNotices'), '');
  return out.join('\n');
}
