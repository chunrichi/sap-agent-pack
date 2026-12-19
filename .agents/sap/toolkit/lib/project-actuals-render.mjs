import { REPORT_VERSION, escapeReportHtml } from './report-render.mjs';

const esc = escapeReportHtml;
const CSS = `:root{--ink:#13233f;--muted:#63718a;--line:#dfe5ef;--bg:#f2f5fa;--card:#fff;--brand:#155eef;--brand-soft:#eaf1ff;--navy:#0c1f3d;--green:#0e8a5f;--amber:#b25e00;--red:#c53030;--radius:16px;--shadow:0 10px 30px rgba(15,36,72,.06)}
*{box-sizing:border-box}html{scroll-behavior:smooth}
body{margin:0;background:var(--bg);color:var(--ink);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC",sans-serif;font-size:14px;line-height:1.65;-webkit-font-smoothing:antialiased}
a{color:var(--brand);text-decoration:none}a:hover{text-decoration:underline}
h1,h2,h3{margin:0;line-height:1.3;font-weight:700}h2{font-size:21px}h3{font-size:16px}p{margin:0}
.shell{max-width:1180px;margin:0 auto;padding:0 24px 56px}
.topbar{background:var(--navy);color:#c8d8f2;font-size:12px;letter-spacing:.02em}
.topbar .inner{max-width:1180px;margin:0 auto;padding:9px 24px;display:flex;justify-content:space-between;gap:14px;flex-wrap:wrap}
.hero{margin-top:22px;border-radius:22px;padding:30px 32px 26px;color:#fff;background:radial-gradient(circle at 92% 10%,rgba(100,170,255,.42),transparent 35%),linear-gradient(135deg,#0b1e3b 0%,#123663 58%,#165699 100%);box-shadow:0 18px 44px rgba(11,31,62,.22);position:relative;overflow:hidden}
.hero.hero-red{background:radial-gradient(circle at 92% 10%,rgba(255,130,120,.32),transparent 35%),linear-gradient(135deg,#2a1418 0%,#4b2028 58%,#74303c 100%)}
.hero.hero-amber{background:radial-gradient(circle at 92% 10%,rgba(255,196,90,.32),transparent 35%),linear-gradient(135deg,#211a0c 0%,#493616 58%,#75561f 100%)}
.hero.hero-green{background:radial-gradient(circle at 92% 10%,rgba(80,230,190,.28),transparent 35%),linear-gradient(135deg,#09211f 0%,#123c37 58%,#1a6053 100%)}
.hero-top{display:flex;justify-content:space-between;gap:24px;align-items:flex-start;flex-wrap:wrap}
.eyebrow{font-size:12px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#9dc4ff;margin-bottom:8px}
.hero h1{font-size:30px;letter-spacing:-.01em;max-width:830px;overflow-wrap:anywhere}
.hero-sub{margin-top:8px;color:#c9dcf9;font-size:14px;overflow-wrap:anywhere}
.hero-side{display:flex;flex-direction:column;align-items:flex-end;gap:10px;max-width:100%}
.health-pill{display:inline-flex;align-items:center;gap:8px;padding:8px 14px;border-radius:999px;font-weight:700;font-size:13px;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.1);color:#fff;max-width:100%;overflow-wrap:anywhere}
.health-pill .dot{width:9px;height:9px;border-radius:50%;display:inline-block;background:#8ec5ff;flex:0 0 auto}.hero-red .dot{background:#ff9c94}.hero-amber .dot{background:#ffd177}.hero-green .dot{background:#62e5ba}
.meta-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;margin-top:24px}
.meta-item{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.12);border-radius:12px;padding:10px 12px;min-height:58px;min-width:0}
.meta-label{font-size:11px;color:#a9c7ee;letter-spacing:.04em;margin-bottom:2px}.meta-value{font-size:13px;font-weight:600;color:#fff;word-break:break-word;overflow-wrap:anywhere}
.banner{margin-top:16px;border-radius:12px;padding:11px 14px;font-size:13px;display:flex;gap:9px;align-items:flex-start}
.banner.synthetic{background:#fff6df;border:1px solid #f0d28f;color:#784b00}.banner.info{background:#edf4ff;border:1px solid #cfe0fd;color:#264c82}
.section{margin-top:24px}.panel{background:var(--card);border:1px solid var(--line);border-radius:var(--radius);box-shadow:var(--shadow);padding:22px 24px;min-width:0}
.section-head{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;margin-bottom:14px;flex-wrap:wrap}.section-head p{color:var(--muted);font-size:13px;margin-top:4px}
.section-kicker{font-size:11px;font-weight:700;letter-spacing:.12em;color:var(--brand);text-transform:uppercase;margin-bottom:4px}
.kpi-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px}
.kpi{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:15px 16px;box-shadow:var(--shadow);min-height:100px;display:flex;flex-direction:column;justify-content:space-between;min-width:0}
.kpi-label{font-size:12px;color:var(--muted);font-weight:600}.kpi-value{font-size:24px;font-weight:750;letter-spacing:-.02em;color:var(--ink);margin-top:6px;word-break:break-word}.kpi-note{font-size:11px;color:var(--muted);margin-top:4px}
.summary-text{font-size:14px;color:#2b3a55;background:#f8faff;border:1px solid #e3ecfa;border-radius:12px;padding:13px 15px;margin-top:14px;overflow-wrap:anywhere}
.table-wrap{overflow-x:auto;max-width:100%;border:1px solid var(--line);border-radius:12px}table{width:100%;border-collapse:collapse;font-size:13px}th{background:#f6f8fc;color:#50617b;text-align:left;font-size:11px;font-weight:700;letter-spacing:.05em;padding:10px 12px;border-bottom:1px solid var(--line);white-space:nowrap}td{padding:10px 12px;border-bottom:1px solid #edf1f7;vertical-align:top;overflow-wrap:anywhere}tr:last-child td{border-bottom:0}
.badge{display:inline-flex;align-items:center;gap:4px;font-size:11px;font-weight:650;padding:2px 8px;border-radius:999px;background:#eef3fb;color:#39527a;white-space:nowrap}.badge.red{background:#fde9e7;color:#a0241e}.badge.amber{background:#fff1dc;color:#8e4c00}.badge.green{background:#e6f6ef;color:#0b6e4c}.badge.blue{background:var(--brand-soft);color:#1248b5}.badge.gray{background:#eef1f6;color:#53627b}.badge.purple{background:#f0ebff;color:#5b3dc4}
.sub{display:block;font-size:11px;color:var(--muted);margin-top:3px}
code.inline{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;background:#f1f5fb;border:1px solid #e3ebf5;border-radius:5px;padding:1px 5px;word-break:break-word}
pre.code{margin:8px 0 0;padding:10px 12px;background:#0f1e36;color:#dce9ff;border-radius:10px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;line-height:1.55;overflow-x:auto;white-space:pre;max-width:100%}
.item{border:1px solid var(--line);border-radius:12px;padding:13px 15px;margin-top:10px;background:#fff;min-width:0}.item:first-child{margin-top:0}.item-head{display:flex;justify-content:space-between;gap:10px;align-items:flex-start;flex-wrap:wrap}.item-title{font-weight:700;font-size:14px;overflow-wrap:anywhere}.item-body{margin-top:5px;color:#34445f;font-size:13px;overflow-wrap:anywhere}.item-bullets{margin:7px 0 0;padding-left:20px;color:#34445f;font-size:13px;display:flex;flex-direction:column;gap:4px}.item-bullets li::marker{color:var(--brand)}.item-meta{display:flex;gap:12px;flex-wrap:wrap;color:var(--muted);font-size:12px;margin-top:7px}.item-meta b{color:var(--ink);font-weight:600}
.paragraphs{display:flex;flex-direction:column;gap:8px;color:#2b3a55}.paragraphs p{background:#f8faff;border:1px solid #e6eefb;border-radius:9px;padding:9px 12px;overflow-wrap:anywhere}
.empty{border:1px dashed #cbd8eb;border-radius:12px;padding:18px;text-align:center;color:var(--muted);background:#fbfdff}
.notice-list{margin:0;padding-left:18px;color:#3d4c66;font-size:13px;display:flex;flex-direction:column;gap:6px}.notice-list li::marker{color:var(--amber)}
.footer{margin-top:26px;padding:16px 2px 0;color:var(--muted);font-size:12px;display:flex;justify-content:space-between;gap:14px;flex-wrap:wrap}.footer span{overflow-wrap:anywhere}
.bars{display:flex;flex-direction:column;gap:12px}
.bar-row{border:1px solid var(--line);border-radius:12px;padding:13px 15px;background:#fff;min-width:0}
.bar-head{display:flex;justify-content:space-between;gap:10px;align-items:flex-start;flex-wrap:wrap;margin-bottom:8px}
.bar-label{font-weight:700;font-size:14px;overflow-wrap:anywhere}
.bar-sub{font-size:11px;color:var(--muted);margin-top:2px;overflow-wrap:anywhere}
.bar-line{display:grid;grid-template-columns:64px minmax(0,1fr) 62px;gap:9px;align-items:center;margin-top:6px}
.bar-line-label{font-size:11px;color:var(--muted);font-weight:600;white-space:nowrap}
.bar-track{height:12px;border-radius:999px;background:#edf2f9;overflow:hidden;min-width:0}
.bar-fill{height:100%;border-radius:999px;min-width:0}
.bar-fill.plan{background:linear-gradient(90deg,#6d9cf5,#155eef)}
.bar-fill.actual.tone-green{background:linear-gradient(90deg,#37b98a,#0e8a5f)}
.bar-fill.actual.tone-amber{background:linear-gradient(90deg,#f0a63c,#c57913)}
.bar-fill.actual.tone-red{background:linear-gradient(90deg,#ea7a72,#c53030)}
.bar-fill.actual.tone-gray{background:linear-gradient(90deg,#9fb0c8,#6b7d98)}
.bar-empty{height:12px;border-radius:999px;border:1px dashed #c3d0e4;background:repeating-linear-gradient(135deg,#f7f9fc,#f7f9fc 6px,#eef3fa 6px,#eef3fa 12px)}
.bar-num{font-size:12px;font-weight:700;text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.bar-gap{font-size:12px;color:var(--muted);margin-top:7px;overflow-wrap:anywhere}
.bar-legend{display:flex;gap:16px;flex-wrap:wrap;color:var(--muted);font-size:12px;margin-bottom:12px}
.legend-dot{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:-1px}.legend-dot.plan{background:#155eef}.legend-dot.actual{background:#0e8a5f}
.notes{margin:12px 0 0;padding-left:18px;color:var(--muted);font-size:12px;display:flex;flex-direction:column;gap:4px}.notes li::marker{color:var(--brand)}
@media(max-width:620px){.shell{padding:0 14px 40px}.topbar .inner{padding:8px 14px}.hero{padding:22px 18px;border-radius:16px}.hero h1{font-size:25px}.panel{padding:16px}.meta-grid{grid-template-columns:1fr 1fr}.kpi-grid{grid-template-columns:1fr 1fr}.bar-line{grid-template-columns:52px minmax(0,1fr) 52px;gap:6px}.bar-line-label{font-size:10px}}
@media print{.topbar{display:none}body{background:#fff;font-size:11px}.shell{max-width:100%;padding:0}.hero{border-radius:0;box-shadow:none}.panel,.kpi{box-shadow:none}.item,.kpi,.bar-row{break-inside:avoid}a{color:inherit}}`;

const TONES = ['red', 'amber', 'green', 'blue', 'gray', 'purple'];

function formatSystem(system) {
  if (!system) return null;
  if (typeof system === 'string') return system;
  const parts = [];
  if (system.sid) parts.push(system.sid);
  if (system.client) parts.push(`客户端 ${system.client}`);
  if (system.sapVersion) parts.push(system.sapVersion);
  if (system.abapRelease) parts.push(`ABAP ${system.abapRelease}`);
  return parts.join(' · ') || null;
}

function renderCell(cell) {
  if (cell && typeof cell === 'object') {
    const hasBadge = cell.badge !== undefined || cell.tone !== undefined;
    const tone = TONES.includes(cell.tone) ? cell.tone : '';
    const badge = hasBadge ? `<span class="badge ${tone}">${esc(cell.badge ?? cell.text ?? '')}</span>` : '';
    const text = hasBadge ? '' : (cell.mono ? `<code class="inline">${esc(cell.text ?? '')}</code>` : esc(cell.text ?? ''));
    return `<td>${badge}${text}${cell.sub ? `<span class="sub">${esc(cell.sub)}</span>` : ''}</td>`;
  }
  return `<td>${cell === null || cell === undefined ? '' : esc(cell)}</td>`;
}

function renderBars(s, t) {
  const rows = Array.isArray(s.rows) ? s.rows : [];
  if (!rows.length) return `<div class="empty">${esc(s.emptyText || t('reports.shell.empty'))}</div>`;
  const legend = `<div class="bar-legend"><span><span class="legend-dot plan"></span>${esc(t('projectActuals.bars.legendPlan'))}</span><span><span class="legend-dot actual"></span>${esc(t('projectActuals.bars.legendActual'))}</span></div>`;
  const body = rows.map((row) => {
    const plannedNum = typeof row.planned === 'number' && Number.isFinite(row.planned) ? Math.max(0, Math.min(100, row.planned)) : null;
    const actualNum = typeof row.actual === 'number' && Number.isFinite(row.actual) ? Math.max(0, Math.min(100, row.actual)) : null;
    const tone = ['green', 'amber', 'red', 'gray'].includes(row.tone) ? row.tone : 'gray';
    const plannedBar = plannedNum === null ? '<div class="bar-empty"></div>' : `<div class="bar-fill plan" style="width:${plannedNum}%"></div>`;
    const actualBar = actualNum === null ? '<div class="bar-empty"></div>' : `<div class="bar-fill actual tone-${tone}" style="width:${actualNum}%"></div>`;
    const plannedText = plannedNum === null ? '—' : `${plannedNum}%`;
    const actualText = actualNum === null ? t('projectActuals.bars.actualUnreported') : `${actualNum}%`;
    const badge = row.badge ? `<span class="badge ${tone}">${esc(row.badge)}</span>` : '';
    return `<div class="bar-row"><div class="bar-head"><div><div class="bar-label">${esc(row.label)}</div>${row.sub ? `<div class="bar-sub">${esc(row.sub)}</div>` : ''}</div>${badge}</div><div class="bar-line"><span class="bar-line-label">${esc(t('projectActuals.bars.planned'))}</span><div class="bar-track">${plannedBar}</div><span class="bar-num">${plannedText}</span></div><div class="bar-line"><span class="bar-line-label">${esc(t('projectActuals.bars.actual'))}</span><div class="bar-track">${actualBar}</div><span class="bar-num">${esc(actualText)}</span></div>${row.gapLabel ? `<div class="bar-gap">${esc(row.gapLabel)}</div>` : ''}</div>`;
  }).join('');
  return `${legend}<div class="bars">${body}</div>`;
}

function renderNotes(s) {
  if (!Array.isArray(s.notes) || !s.notes.length) return '';
  return `<ul class="notes">${s.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>`;
}

function renderSection(s, idx, t) {
  const n = String(idx + 1).padStart(2, '0');
  let content = '';
  if (s.kind === 'table') {
    const columns = s.columns || [];
    const rows = Array.isArray(s.rows) ? s.rows : [];
    if (!rows.length) content = `<div class="empty">${esc(s.emptyText || t('reports.shell.empty'))}</div>`;
    else {
      const head = columns.map((c) => `<th>${esc(c.label)}</th>`).join('');
      const body = rows.map((row) => `<tr>${columns.map((_, ci) => renderCell(row[ci])).join('')}</tr>`).join('');
      content = `<div class="table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
    }
  } else if (s.kind === 'list') {
    const items = Array.isArray(s.items) ? s.items : [];
    content = items.length ? items.map((it) => {
      const badge = it.badge || it.tone ? `<span class="badge ${TONES.includes(it.tone) ? it.tone : ''}">${esc(it.badge ?? '')}</span>` : '';
      const meta = Array.isArray(it.meta) && it.meta.length ? `<div class="item-meta">${it.meta.map((m) => `<span>${esc(m.label)}: <b>${esc(m.value)}</b></span>`).join('')}</div>` : '';
      const bullets = Array.isArray(it.bullets) && it.bullets.length ? `<ul class="item-bullets">${it.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>` : '';
      return `<div class="item"><div class="item-head"><div class="item-title">${esc(it.title)}</div>${badge}</div>${it.body ? `<div class="item-body">${esc(it.body)}</div>` : ''}${bullets}${it.code ? `<pre class="code">${esc(it.code)}</pre>` : ''}${meta}</div>`;
    }).join('') : `<div class="empty">${esc(s.emptyText || t('reports.shell.empty'))}</div>`;
  } else if (s.kind === 'paragraph') {
    const paras = Array.isArray(s.paragraphs) ? s.paragraphs : [];
    content = paras.length ? `<div class="paragraphs">${paras.map((p) => `<p>${esc(p)}</p>`).join('')}</div>` : `<div class="empty">${esc(s.emptyText || t('reports.shell.empty'))}</div>`;
  } else if (s.kind === 'bars') {
    content = renderBars(s, t);
  } else {
    content = `<div class="empty">${esc(s.emptyText || t('reports.shell.empty'))}</div>`;
  }
  return `<section class="section panel" id="${esc(s.id || `section-${idx + 1}`)}"><div class="section-head"><div><div class="section-kicker">${n}</div><h2>${esc(s.title)}</h2>${s.description ? `<p>${esc(s.description)}</p>` : ''}</div></div>${content}${renderNotes(s)}</section>`;
}

export function renderActualsHtml(report, t, { generatedAt = report.generatedAt, version = REPORT_VERSION } = {}) {
  const snap = report.snapshot || {};
  const base = report.baseline || {};
  const rs = report.resultSummary || {};
  const tone = ['red', 'amber', 'green'].includes(report.tone) ? report.tone : '';
  const na = t('reports.shell.notAvailable');
  const projectText = base.name ? `${base.name}（${base.code || ''}）` : (base.code || na);
  const meta = [
    [t('projectActuals.meta.project'), projectText],
    [t('projectActuals.meta.snapshotId'), snap.id || na],
    [t('projectActuals.meta.source'), snap.source || na],
    [t('projectActuals.meta.capturedAt'), snap.capturedAt || na],
    [t('projectActuals.meta.system'), formatSystem(snap.system) || na],
    [t('projectActuals.meta.asOf'), rs.asOf || na],
    [t('reports.shell.generatedAt'), generatedAt]
  ];
  const metaHtml = meta.map(([k, v]) => `<div class="meta-item"><div class="meta-label">${esc(k)}</div><div class="meta-value">${esc(v)}</div></div>`).join('');
  const bannerSynthetic = snap.synthetic ? `<div class="banner synthetic"><span>!</span><span>${esc(t('reports.shell.synthetic'))}</span></div>` : '';
  const bannerReadOnly = `<div class="banner info"><span>i</span><span>${esc(t('reports.shell.readOnly'))}</span></div>`;
  const kpiHtml = Array.isArray(report.kpis) && report.kpis.length ? `<div class="kpi-grid">${report.kpis.map((k) => `<div class="kpi"><div class="kpi-label">${esc(k.label)}</div><div class="kpi-value">${esc(k.value)}</div>${k.note ? `<div class="kpi-note">${esc(k.note)}</div>` : ''}</div>`).join('')}</div>` : '';
  const sections = (report.sections || []).map((s, idx) => renderSection(s, idx, t)).join('');
  const notices = Array.isArray(report.notices) && report.notices.length ? `<ul class="notice-list">${report.notices.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : `<p class="muted">${esc(t('reports.shell.noNotices'))}</p>`;
  const subtitle = report.subtitle ? `<p class="hero-sub">${esc(report.subtitle)}</p>` : '';
  const baselineFp = base.sha256 ? base.sha256.slice(0, 16) : '—';
  return `<!doctype html>
<html lang="${esc(report.language || 'zh-CN')}">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(report.title)} · ${esc(report.id)}</title>
<meta name="generator" content="sap-agent-pack ${esc(version)}">
<style>${CSS}</style>
</head>
<body>
<div class="topbar"><div class="inner"><span>${esc(report.id)} · ${esc(t('projectActuals.kicker'))} · ${esc(t('reports.shell.languageName'))}</span><span>${esc(t('reports.shell.generatedAt'))}: ${esc(generatedAt)}</span></div></div>
<main class="shell">
  <header class="hero ${tone ? `hero-${tone}` : ''}">
    <div class="hero-top"><div><div class="eyebrow">${esc(t('projectActuals.kicker'))}</div><h1>${esc(report.title)}</h1>${subtitle}</div><div class="hero-side"><div class="health-pill"><span class="dot"></span>${esc(report.verdict || t('reports.shell.verdict'))}</div></div></div>
    <div class="meta-grid">${metaHtml}</div>
  </header>
  ${bannerSynthetic}${bannerReadOnly}
  <section class="section panel" id="summary"><div class="section-head"><div><div class="section-kicker">00</div><h2>${esc(t('reports.shell.summary'))}</h2></div></div>${kpiHtml}${report.summary ? `<div class="summary-text">${esc(report.summary)}</div>` : ''}</section>
  ${sections}
  <section class="section panel" id="notices"><div class="section-head"><div><div class="section-kicker">${String((report.sections || []).length + 1).padStart(2, '0')}</div><h2>${esc(t('reports.shell.notices'))}</h2></div></div>${notices}</section>
  <footer class="footer"><span>${esc(t('reports.shell.footer', { version }))}</span><span>${esc(t('reports.shell.fingerprint'))}: ${esc(snap.sha256 ? snap.sha256.slice(0, 16) : '—')} · ${esc(t('projectActuals.baselineFingerprint'))}: ${esc(baselineFp)}</span></footer>
</main>
</body>
</html>
`;
}

function cellToMarkdown(cell) {
  if (cell && typeof cell === 'object') {
    const bt = String.fromCharCode(96);
    const raw = cell.badge !== undefined || cell.tone !== undefined ? String(cell.badge ?? cell.text ?? '') : (cell.mono ? `${bt}${cell.text ?? ''}${bt}` : String(cell.text ?? ''));
    return raw.replace(/\|/g, '\\|').replace(/\n/g, ' ');
  }
  return String(cell ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
}

export function renderActualsMarkdown(report, t, { generatedAt = report.generatedAt, version = REPORT_VERSION } = {}) {
  const out = [];
  const snap = report.snapshot || {};
  const base = report.baseline || {};
  const rs = report.resultSummary || {};
  out.push(`# ${report.title}`, '');
  out.push(`- 报告 ID: ${report.id}`);
  out.push(`- 结论: ${report.verdict || '—'}`);
  out.push(`- 项目: ${base.name || '—'}（${base.code || '—'}） · 评估日: ${rs.asOf || '—'}`);
  out.push(`- 快照: ${snap.id || '—'} · 来源: ${snap.source || '—'} · 采集: ${snap.capturedAt || '—'}${snap.sha256 ? ` · SHA-256: ${snap.sha256.slice(0, 16)}…` : ''}`);
  out.push(`- 基线模型 SHA-256: ${base.sha256 ? `${base.sha256.slice(0, 16)}…` : '—'}`);
  out.push(`- 生成: ${generatedAt} · sap-agent-pack v${version}`, '');
  if (snap.synthetic) out.push(`> ${t('reports.shell.synthetic')}`, '');
  out.push(`> ${t('reports.shell.readOnly')}`, '');
  if (report.summary) out.push(report.summary, '');
  if (Array.isArray(report.kpis) && report.kpis.length) {
    out.push('| 指标 | 值 | 说明 |', '| --- | --- | --- |');
    for (const k of report.kpis) out.push(`| ${String(k.label).replace(/\|/g, '\\|')} | ${String(k.value).replace(/\|/g, '\\|')} | ${String(k.note ?? '').replace(/\|/g, '\\|')} |`);
    out.push('');
  }
  for (const s of report.sections || []) {
    out.push(`## ${s.title}`, '');
    if (s.description) out.push(s.description, '');
    if (s.kind === 'table') {
      const cols = s.columns || [];
      if (!(s.rows || []).length) out.push(`_${s.emptyText || '暂无记录'}_`, '');
      else {
        out.push(`| ${cols.map((c) => c.label).join(' | ')} |`, `| ${cols.map(() => '---').join(' | ')} |`);
        for (const row of s.rows) out.push(`| ${cols.map((_, i) => cellToMarkdown(row[i])).join(' | ')} |`);
        out.push('');
      }
    } else if (s.kind === 'list') {
      if (!(s.items || []).length) out.push(`_${s.emptyText || '暂无记录'}_`, '');
      else for (const it of s.items) {
        out.push(`### ${it.badge ? `[${it.badge}] ` : ''}${it.title}`, '');
        if (it.body) out.push(it.body, '');
        if (Array.isArray(it.bullets) && it.bullets.length) out.push(...it.bullets.map((b) => `- ${b}`), '');
        if (it.meta && it.meta.length) out.push(it.meta.map((m) => `- ${m.label}: ${m.value}`).join('\n'), '');
        if (it.code) out.push('```text', it.code, '```', '');
      }
    } else if (s.kind === 'paragraph') {
      if (!(s.paragraphs || []).length) out.push(`_${s.emptyText || '暂无记录'}_`, '');
      else out.push(...(s.paragraphs || []).flatMap((p) => [p, '']));
    } else if (s.kind === 'bars') {
      const rows = s.rows || [];
      if (!rows.length) out.push(`_${s.emptyText || '暂无记录'}_`, '');
      else {
        out.push(`| ${t('projectActuals.columns.scope')} | ${t('projectActuals.columns.basis')} | ${t('projectActuals.columns.planned')} | ${t('projectActuals.columns.actual')} | ${t('projectActuals.columns.gap')} | ${t('projectActuals.columns.judgement')} |`, '| --- | --- | --- | --- | --- | --- |');
        for (const row of rows) out.push(`| ${cellToMarkdown(`${row.label} · ${row.sub || ''}`)} | ${row.reported}/${row.total} | ${row.planned === null || row.planned === undefined ? '—' : `${row.planned}%`} | ${row.actual === null || row.actual === undefined ? '未上报' : `${row.actual}%`} | ${cellToMarkdown(row.gapLabel || '—')} | ${cellToMarkdown(row.badge || '—')} |`);
        out.push('');
      }
    }
    if (Array.isArray(s.notes) && s.notes.length) out.push(...s.notes.map((n) => `- ${n}`), '');
  }
  out.push(`## ${t('reports.shell.notices')}`, '');
  if ((report.notices || []).length) out.push(...report.notices.map((n) => `- ${n}`), '');
  else out.push(`- ${t('reports.shell.noNotices')}`);
  return out.join('\n');
}
