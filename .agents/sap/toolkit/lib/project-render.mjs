import { summarizeProject, WRICEF_KINDS, RISK_IMPACTS } from './project-model.mjs';

export const TOOL_VERSION = '0.5.0';

const CSS = `
:root{--ink:#13233f;--muted:#63718a;--line:#dfe5ef;--bg:#f2f5fa;--card:#fff;--brand:#155eef;--brand-soft:#eaf1ff;--navy:#0c1f3d;--green:#0e8a5f;--amber:#b25e00;--red:#c53030;--radius:16px;--shadow:0 10px 30px rgba(15,36,72,.06)}
*{box-sizing:border-box}
html{scroll-behavior:smooth}
body{margin:0;background:var(--bg);color:var(--ink);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC",sans-serif;font-size:14px;line-height:1.65;-webkit-font-smoothing:antialiased}
a{color:var(--brand);text-decoration:none}a:hover{text-decoration:underline}.nowrap{white-space:nowrap}
h1,h2,h3,h4{margin:0;line-height:1.3;font-weight:700}h2{font-size:21px}h3{font-size:16px}p{margin:0}
.shell{max-width:1180px;margin:0 auto;padding:0 24px 56px}
.topbar{background:var(--navy);color:#c8d8f2;font-size:12px;letter-spacing:.02em}
.topbar .inner{max-width:1180px;margin:0 auto;padding:9px 24px;display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap}
.topbar a{color:#dbe9ff}
.hero{margin-top:22px;border-radius:22px;padding:30px 32px 26px;color:#fff;background:radial-gradient(circle at 92% 10%,rgba(100,170,255,.42),transparent 35%),linear-gradient(135deg,#0b1e3b 0%,#123663 58%,#165699 100%);box-shadow:0 18px 44px rgba(11,31,62,.22);position:relative;overflow:hidden}
.hero-top{display:flex;justify-content:space-between;gap:24px;align-items:flex-start;flex-wrap:wrap}
.eyebrow{font-size:12px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#9dc4ff;margin-bottom:8px}
.hero h1{font-size:32px;letter-spacing:-.01em;max-width:820px}
.hero-sub{margin-top:8px;color:#c9dcf9;font-size:14px}
.hero-side{display:flex;flex-direction:column;align-items:flex-end;gap:10px}
.health-pill{display:inline-flex;align-items:center;gap:8px;padding:8px 14px;border-radius:999px;font-weight:700;font-size:13px;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.1);color:#fff}
.health-pill .dot{width:9px;height:9px;border-radius:50%;display:inline-block}.health-green .dot{background:#3ee39a}.health-amber .dot{background:#ffc857}.health-red .dot{background:#ff7b7b}
.hero-link{color:#d9e8ff;font-size:13px;border-bottom:1px solid rgba(217,232,255,.4)}
.meta-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(136px,1fr));gap:12px;margin-top:24px}
.meta-item{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.12);border-radius:12px;padding:10px 12px;min-height:62px}
.meta-label{font-size:11px;color:#a9c7ee;letter-spacing:.04em;margin-bottom:2px}.meta-value{font-size:13px;font-weight:600;color:#fff;word-break:break-word}
.alerts{margin-top:16px;display:flex;flex-direction:column;gap:6px}
.alert{display:flex;align-items:flex-start;gap:8px;padding:9px 13px;background:#fff8e8;border:1px solid #f3d79f;color:#754500;border-radius:10px;font-size:13px}
.alert.red{background:#fff1f0;border-color:#f1b7b2;color:#8f211d}
.section{margin-top:26px}
.panel{background:var(--card);border:1px solid var(--line);border-radius:var(--radius);box-shadow:var(--shadow);padding:22px 24px}
.section-head{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;margin-bottom:14px;flex-wrap:wrap}
.section-head p{color:var(--muted);font-size:13px;margin-top:4px}
.section-kicker{font-size:11px;font-weight:700;letter-spacing:.12em;color:var(--brand);text-transform:uppercase;margin-bottom:4px}
.kpi-grid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:12px}
.kpi{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:15px 16px;box-shadow:var(--shadow);min-height:104px;display:flex;flex-direction:column;justify-content:space-between}
.kpi-label{font-size:12px;color:var(--muted);font-weight:600}.kpi-value{font-size:25px;font-weight:750;letter-spacing:-.02em;color:var(--ink);margin-top:6px}.kpi-note{font-size:11px;color:var(--muted)}
.progress-row{display:grid;grid-template-columns:1.25fr .9fr 1fr;gap:14px;margin-top:14px}
.mini-card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:16px 18px;box-shadow:var(--shadow)}
.mini-title{font-size:12px;color:var(--muted);font-weight:600;margin-bottom:7px}.mini-main{font-size:15px;font-weight:650}.mini-sub{font-size:12px;color:var(--muted);margin-top:5px}
.meter{height:8px;background:#e8eef8;border-radius:99px;overflow:hidden;margin-top:10px}.meter>i{display:block;height:100%;background:linear-gradient(90deg,#2c7ef8,#18a999);border-radius:99px}
.countdown{font-size:23px;font-weight:750;letter-spacing:-.02em}.muted{color:var(--muted)}
.manual-kpis{display:flex;gap:10px;flex-wrap:wrap;margin-top:14px}.manual-kpi{border:1px dashed #cddaf0;border-radius:10px;padding:8px 12px;font-size:12px;background:#fbfdff}.manual-kpi b{font-size:16px}
.timeline{display:flex;flex-direction:column;gap:0}
.ms{display:grid;grid-template-columns:112px 26px minmax(0,1fr);gap:0 10px;padding-bottom:18px;position:relative}
.ms:last-child{padding-bottom:0}
.ms-date{padding-top:1px;text-align:right;font-weight:700;font-size:13px;font-variant-numeric:tabular-nums;color:var(--ink)}.ms-date small{display:block;font-weight:500;font-size:11px;color:var(--muted);margin-top:1px}
.ms-rail{position:relative}.ms-rail::before{content:"";position:absolute;left:12px;top:6px;bottom:-18px;width:2px;background:#e1e8f3}.ms:last-child .ms-rail::before{display:none}
.ms-dot{position:relative;z-index:1;display:block;width:12px;height:12px;border-radius:50%;margin:4px 0 0 7px;background:#fff;border:3px solid var(--brand);box-shadow:0 0 0 3px #eaf1ff}
.ms-passed .ms-dot{background:var(--green);border-color:var(--green);box-shadow:0 0 0 3px #e3f6ef}.ms-conditional .ms-dot{background:var(--amber);border-color:var(--amber);box-shadow:0 0 0 3px #fff0db}.ms-failed .ms-dot{background:var(--red);border-color:var(--red);box-shadow:0 0 0 3px #fde7e5}
.ms-body{border:1px solid var(--line);border-radius:12px;padding:12px 14px;background:#fff}
.ms-head{display:flex;justify-content:space-between;gap:10px;align-items:flex-start;flex-wrap:wrap}.ms-title{font-size:15px;font-weight:700}
.badges{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.badge{display:inline-flex;align-items:center;gap:4px;font-size:11px;font-weight:600;padding:2px 8px;border-radius:999px;background:#eef3fb;color:#39527a;white-space:nowrap}
.badge.green{background:#e6f6ef;color:#0b6e4c}.badge.amber{background:#fff1dc;color:#8e4c00}.badge.red{background:#fde9e7;color:#a0241e}.badge.blue{background:var(--brand-soft);color:#1248b5}.badge.gray{background:#eef1f6;color:#53627b}.badge.purple{background:#f0ebff;color:#5b3dc4}
.ms-meta{display:flex;gap:14px;flex-wrap:wrap;color:var(--muted);font-size:12px;margin-top:7px}.ms-meta b{color:var(--ink);font-weight:600}
.criteria{margin:8px 0 0;padding:0;list-style:none;display:flex;flex-wrap:wrap;gap:6px}.criteria li{font-size:12px;color:#43536e;background:#f7f9fc;border:1px solid #e8eef6;border-radius:8px;padding:3px 8px}
.criteria li::before{content:"✓ ";color:var(--green);font-weight:700}
.table-wrap{overflow-x:auto;border:1px solid var(--line);border-radius:12px}
table{width:100%;border-collapse:collapse;font-size:13px}th{background:#f6f8fc;color:#50617b;text-align:left;font-size:11px;font-weight:700;letter-spacing:.05em;padding:10px 12px;border-bottom:1px solid var(--line);white-space:nowrap}td{padding:10px 12px;border-bottom:1px solid #edf1f7;vertical-align:top}tr:last-child td{border-bottom:0}
.phase-card{border:1px solid var(--line);border-radius:13px;overflow:hidden;margin-top:12px;background:#fff}.phase-card:first-of-type{margin-top:0}
.phase-head{display:flex;justify-content:space-between;gap:16px;align-items:center;flex-wrap:wrap;padding:13px 16px;background:#f7f9fd;border-bottom:1px solid var(--line)}
.phase-title{display:flex;align-items:center;gap:9px;flex-wrap:wrap}.phase-index{display:inline-flex;width:26px;height:26px;align-items:center;justify-content:center;border-radius:8px;background:var(--navy);color:#fff;font-size:11px;font-weight:700}
.phase-name{font-weight:700;font-size:15px}.phase-meta{display:flex;align-items:center;gap:12px;flex-wrap:wrap;font-size:12px;color:var(--muted)}
.phase-body{padding:4px 16px 14px}.task-row{display:grid;grid-template-columns:minmax(0,1fr) 110px 130px 96px 80px;gap:10px;align-items:center;padding:9px 0;border-bottom:1px dashed #e7edf6;font-size:13px}.task-row:last-child{border-bottom:0}.task-label{font-weight:550}.task-meta{font-size:12px;color:var(--muted)}.task-owner{font-size:12px;color:#34445f}.task-owner.unassigned{color:#a55a00;font-weight:600}
.task-program{display:grid;grid-template-columns:minmax(0,1fr) 86px;gap:8px;align-items:center}.meter.small{height:6px;margin-top:0}
.task-head{font-size:11px;color:var(--muted);font-weight:600;letter-spacing:.04em}.phase-body .task-row.task-head{padding-bottom:4px;border-bottom:1px solid #edf1f7}
@media(max-width:900px){.kpi-grid{grid-template-columns:repeat(3,minmax(0,1fr))}.progress-row{grid-template-columns:1fr 1fr}.task-row{grid-template-columns:minmax(0,1fr) 100px}.task-row .hide-sm{display:none}}
@media(max-width:620px){.shell{padding:0 14px 40px}.topbar .inner{padding:8px 14px}.hero{padding:22px 18px;border-radius:16px}.hero h1{font-size:25px}.hero-side{align-items:flex-start;flex-direction:row;flex-wrap:wrap}.kpi-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.progress-row{grid-template-columns:1fr}.ms{grid-template-columns:84px 22px minmax(0,1fr)}.panel{padding:16px}.task-row{grid-template-columns:minmax(0,1fr) 88px}.task-row .hide-sm{display:none}.hero-link{display:none}}
.empty{border:1px dashed #cbd8eb;border-radius:12px;padding:22px;text-align:center;color:var(--muted);background:#fbfdff}
.two-col{display:grid;grid-template-columns:1fr 1fr;gap:14px}@media(max-width:760px){.two-col{grid-template-columns:1fr}}
.item-card{border:1px solid var(--line);border-radius:11px;padding:11px 12px;margin-top:9px;background:#fff}.item-top{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:flex-start}.item-text{font-weight:600;font-size:13px}.item-meta{display:flex;gap:10px;flex-wrap:wrap;color:var(--muted);font-size:12px;margin-top:5px}.item-meta b{color:var(--ink);font-weight:600}
.footer{margin-top:26px;padding:16px 2px 0;color:var(--muted);font-size:12px;display:flex;justify-content:space-between;gap:14px;flex-wrap:wrap}.footnote{margin-top:14px;background:#eef4ff;border:1px solid #d5e3fb;border-radius:11px;padding:10px 13px;color:#314a73;font-size:12px}
.portfolio-kpis{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px;margin-top:25px}@media(max-width:800px){.portfolio-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}}
.portfolio-table td{vertical-align:middle}.project-link{font-weight:650}.project-code{font-size:11px;color:var(--muted);display:block;margin-top:2px}
.health-badge{font-weight:700}.small-note{font-size:11px;color:var(--muted)}
@media print{.topbar{display:none}body{background:#fff;font-size:11px}.shell{max-width:100%;padding:0}.hero{border-radius:0;box-shadow:none}.panel,.kpi,.mini-card{box-shadow:none}details{display:none}.phase-card{break-inside:avoid}.ms{break-inside:avoid}a{color:inherit}}
`;

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}
const esc = escapeHtml;
function label(t, key, fallback) { return t.has(key) ? t(key) : fallback; }
function dateText(value) { return value ? String(value) : label2('common.dash', '—'); }
let currentT = null;
function label2(key, fallback) { return currentT && currentT.has(key) ? currentT(key) : fallback; }
function period(start, end) { return `${esc(start)} <span class="muted">→</span> ${esc(end)}`; }
function progressBar(value, small = false) { const p = Math.max(0, Math.min(100, Number(value) || 0)); return `<div class="meter${small ? ' small' : ''}" role="img" aria-label="${p}%"><i style="width:${p}%"></i></div>`; }
function healthLabel(t, health) { return label(t, `projectDashboard.health.${health}`, health); }
function healthClass(health) { return ['green', 'amber', 'red'].includes(health) ? health : 'green'; }
function renderAlerts(model, summary, t) {
  const alerts = [];
  if (summary.unassignedCount > 0) alerts.push({ cls: '', text: t('projectDashboard.dashboard.alert.unassignedTasks', { count: summary.unassignedCount }) });
  if (!model.team.some((m) => m.role === 'pm' || m.role === 'pmo')) alerts.push({ cls: '', text: t('projectDashboard.dashboard.alert.noOwner') });
  const overdue = summary.overdueMilestones.length;
  if (overdue > 0) alerts.push({ cls: ' red', text: t('projectDashboard.dashboard.alert.overdueMilestones', { count: overdue }) });
  const highDue = (model.risks || []).filter((r) => r.status === 'open' && r.impact === 'H').length;
  if (summary.health === 'red') alerts.push({ cls: ' red', text: summary.healthReasons.map((c) => label(t, `projectDashboard.health.reason.${c}`, c)).join('；') || healthLabel(t, 'red') });
  if (highDue > 0 && summary.health !== 'red') alerts.push({ cls: '', text: summary.healthReasons.map((c) => label(t, `projectDashboard.health.reason.${c}`, c)).join('；') });
  if (!alerts.length) return '';
  return `<div class="alerts" aria-label="${esc(t('projectDashboard.dashboard.alertsTitle'))}">${alerts.map((a) => `<div class="alert${a.cls}"><span>!</span><span>${esc(a.text)}</span></div>`).join('')}</div>`;
}

function renderMilestones(model, summary, t) {
  if (!model.milestones.length) return `<div class="empty">${esc(t('projectDashboard.dashboard.milestones.empty'))}</div>`;
  const phaseById = new Map(model.wbs.filter((w) => w.parent === null).map((w) => [w.id, w]));
  const cards = [...model.milestones].sort((a, b) => String(a.baseDate).localeCompare(String(b.baseDate))).map((m) => {
    const status = ['planned', 'passed', 'conditional', 'failed'].includes(m.status) ? m.status : 'planned';
    const overdue = status === 'planned' && m.baseDate < summary.asOf;
    const kindLabel = label(t, `projectDashboard.milestoneKinds.${m.kind}`, m.kind);
    const statusLabel = overdue ? '已逾期' : label(t, `projectDashboard.status.milestones.${status}`, status);
    const statusClass = overdue ? 'red' : status === 'passed' ? 'green' : status === 'conditional' ? 'amber' : status === 'failed' ? 'red' : 'gray';
    const phase = m.phase && phaseById.get(m.phase) ? phaseById.get(m.phase).label : null;
    const extra = [];
    if (m.forecastDate) extra.push(`<span>${esc(t('projectDashboard.dashboard.milestones.forecast'))}: <b>${esc(m.forecastDate)}</b></span>`);
    if (m.actualDate) extra.push(`<span>${esc(t('projectDashboard.dashboard.milestones.actual'))}: <b>${esc(m.actualDate)}</b></span>`);
    if (m.approver) extra.push(`<span>${esc(t('projectDashboard.dashboard.milestones.approver'))}: <b>${esc(m.approver)}</b></span>`);
    const criteria = (m.criteria || []).length ? `<ul class="criteria">${m.criteria.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>` : '';
    return `<div class="ms ms-${status}${overdue ? ' ms-overdue' : ''}"><div class="ms-date">${esc(m.baseDate)}<small>${esc(m.id)}</small></div><div class="ms-rail"><span class="ms-dot"></span></div><div class="ms-body"><div class="ms-head"><div class="ms-title">${esc(m.label)}</div><div class="badges"><span class="badge blue">${esc(kindLabel)}</span><span class="badge ${statusClass}">${esc(statusLabel)}</span></div></div><div class="ms-meta"><span>${esc(t('projectDashboard.dashboard.milestones.base'))}: <b>${esc(m.baseDate)}</b></span>${phase ? `<span>${esc(t('projectDashboard.dashboard.milestones.phase'))}: <b>${esc(phase)}</b></span>` : ''}${extra.join('')}</div>${criteria}</div></div>`;
  }).join('');
  return `<div class="timeline">${cards}</div>`;
}

function renderWbs(model, t, summary) {
  if (!model.wbs.length) return `<div class="empty">${esc(t('projectDashboard.dashboard.wbs.empty'))}</div>`;
  const wsByCode = new Map(model.workstreams.map((w) => [w.code, w]));
  const top = model.wbs.filter((w) => w.parent === null || w.parent === undefined);
  const childrenByParent = new Map();
  for (const w of model.wbs) if (w.parent !== null && w.parent !== undefined) { if (!childrenByParent.has(w.parent)) childrenByParent.set(w.parent, []); childrenByParent.get(w.parent).push(w); }
  const statusOf = (s) => label(t, `projectDashboard.status.wbs.${s}`, s);
  const statusCls = (s) => s === 'done' ? 'green' : s === 'blocked' || s === 'at_risk' ? 'red' : s === 'in_progress' ? 'blue' : 'gray';
  const ownerHtml = (o) => o ? `<span class="task-owner">${esc(o)}</span>` : `<span class="task-owner unassigned">${esc(t('projectDashboard.common.unassigned'))}</span>`;
  return top.map((phase, idx) => {
    const kids = childrenByParent.get(phase.id) || [];
    const phaseProgress = kids.length ? Math.round(kids.reduce((s, k) => s + (Number(k.progress) || 0), 0) / kids.length) : (Number(phase.progress) || 0);
    const ws = wsByCode.get(phase.workstream);
    const rows = kids.map((task) => {
      const tws = wsByCode.get(task.workstream);
      return `<div class="task-row"><div><div class="task-label">${esc(task.label)}</div><div class="task-meta">${esc(task.id)}</div></div><div class="task-owner">${task.owner ? esc(task.owner) : `<span class="unassigned">${esc(t('projectDashboard.common.unassigned'))}</span>`}</div><div class="task-meta hide-sm">${esc(tws ? tws.label : task.workstream)}</div><div class="task-meta hide-sm">${period(task.start, task.end)}</div><div class="task-program"><div>${progressBar(task.progress, true)}<div class="task-meta" style="margin-top:4px">${Number(task.progress) || 0}%</div></div><span class="badge ${statusCls(task.status)}">${esc(statusOf(task.status))}</span></div></div>`;
    }).join('');
    const head = kids.length ? `<div class="task-row task-head"><div>${esc(t('projectDashboard.dashboard.wbs.owner'))} / 任务</div><div>${esc(t('projectDashboard.dashboard.wbs.owner'))}</div><div class="hide-sm">${esc(t('projectDashboard.dashboard.wbs.workstream'))}</div><div class="hide-sm">${esc(t('projectDashboard.dashboard.wbs.period'))}</div><div>${esc(t('projectDashboard.dashboard.wbs.progress'))}</div></div>` : '';
    return `<div class="phase-card"><div class="phase-head"><div class="phase-title"><span class="phase-index">${String(idx + 1).padStart(2, '0')}</span><span class="phase-name">${esc(phase.label)}</span><span class="badge gray">${esc(ws ? ws.label : phase.workstream)}</span></div><div class="phase-meta"><span>${period(phase.start, phase.end)}</span><span>${esc(t('projectDashboard.dashboard.wbs.progress'))} <b>${phaseProgress}%</b></span><div style="width:96px">${progressBar(phaseProgress, true)}</div></div></div>${kids.length ? `<div class="phase-body">${head}${rows}</div>` : ''}</div>`;
  }).join('');
}

function renderWricef(model, t) {
  if (!model.wricef.length) return `<div class="empty">${esc(t('projectDashboard.dashboard.wricef.empty'))}</div>`;
  const rows = model.wricef.map((w) => {
    const kind = label(t, `projectDashboard.wricefKinds.${w.kind}`, w.kind);
    const mod = label(t, `projectDashboard.modules.${w.module}`, w.module);
    return `<tr><td><span class="badge purple">${esc(kind)}</span></td><td><strong>${esc(w.title)}</strong><div class="small-note">${esc(w.id)}</div></td><td>${esc(w.module)} <span class="muted">${esc(mod)}</span></td><td>${esc(w.stage || label2('common.dash', '—'))}</td><td>${esc(w.owner || t('projectDashboard.common.unassigned'))}</td><td>${esc(w.due || '—')}</td><td>${(w.objects || []).length ? w.objects.map((o) => `<span class="badge gray">${esc(o)}</span>`).join(' ') : '<span class="muted">—</span>'}</td></tr>`;
  }).join('');
  return `<div class="table-wrap"><table><thead><tr><th>${esc(t('projectDashboard.dashboard.wricef.kind'))}</th><th>${esc(t('projectDashboard.dashboard.wricef.titleCol'))}</th><th>${esc(t('projectDashboard.dashboard.wricef.module'))}</th><th>${esc(t('projectDashboard.dashboard.wricef.stage'))}</th><th>${esc(t('projectDashboard.dashboard.wricef.owner'))}</th><th>${esc(t('projectDashboard.dashboard.wricef.due'))}</th><th>${esc(t('projectDashboard.dashboard.wricef.objects'))}</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

function renderTeam(model, t, summary) {
  if (!model.team.length) return `<div class="empty">${esc(t('projectDashboard.dashboard.team.empty'))}</div>`;
  const rows = model.team.map((m) => {
    const active = !m.to || m.to >= summary.asOf;
    const role = label(t, `projectDashboard.roles.${m.role}`, m.role);
    const mod = m.module ? `${esc(m.module)} <span class="muted">${esc(label(t, `projectDashboard.modules.${m.module}`, m.module))}</span>` : '<span class="muted">—</span>';
    return `<tr><td><strong>${esc(m.name)}</strong><div class="small-note">${esc(m.id)}</div></td><td>${esc(role)}</td><td>${mod}</td><td>${esc(m.from || '—')} <span class="muted">→</span> ${esc(m.to || '至今')} <span class="badge ${active ? 'green' : 'gray'}">${esc(active ? t('projectDashboard.dashboard.team.current') : t('projectDashboard.dashboard.team.departed'))}</span></td><td>${esc(m.note || '—')}</td></tr>`;
  }).join('');
  return `<div class="table-wrap"><table><thead><tr><th>${esc(t('projectDashboard.dashboard.team.name'))}</th><th>${esc(t('projectDashboard.dashboard.team.role'))}</th><th>${esc(t('projectDashboard.dashboard.team.module'))}</th><th>${esc(t('projectDashboard.dashboard.team.period'))}</th><th>${esc(t('projectDashboard.dashboard.team.note'))}</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

function renderRiskDecisions(model, t, summary) {
  const riskItems = model.risks.length ? model.risks.map((r) => {
    const impact = label(t, `projectDashboard.status.impact.${r.impact}`, r.impact);
    const status = label(t, `projectDashboard.status.risks.${r.status}`, r.status);
    const overdue = r.status === 'open' && r.due && r.due < summary.asOf;
    return `<div class="item-card"><div class="item-top"><div class="item-text">${esc(r.text)}</div><div class="badges"><span class="badge ${r.impact === 'H' ? 'red' : r.impact === 'M' ? 'amber' : 'gray'}">${esc(t('projectDashboard.dashboard.risks.impact'))}: ${esc(impact)}</span><span class="badge ${r.status === 'open' ? 'blue' : 'gray'}">${esc(status)}</span></div></div><div class="item-meta"><span>${esc(r.id)}</span>${r.owner ? `<span>${esc(t('projectDashboard.dashboard.risks.owner'))}: <b>${esc(r.owner)}</b></span>` : ''}${r.due ? `<span>${esc(t('projectDashboard.dashboard.risks.due'))}: <b class="${overdue ? 'overdue' : ''}">${esc(r.due)}</b></span>` : ''}</div></div>`;
  }).join('') : `<div class="empty">${esc(t('projectDashboard.dashboard.risks.risksEmpty'))}</div>`;
  const decisionItems = model.decisions.length ? model.decisions.map((d) => {
    const status = label(t, `projectDashboard.status.decisions.${d.status}`, d.status);
    const overdue = d.status === 'open' && d.due && d.due < summary.asOf;
    return `<div class="item-card"><div class="item-top"><div class="item-text">${esc(d.text)}</div><span class="badge ${d.status === 'open' ? 'amber' : 'green'}">${esc(status)}</span></div><div class="item-meta"><span>${esc(d.id)}</span>${d.owner ? `<span>${esc(t('projectDashboard.dashboard.risks.owner'))}: <b>${esc(d.owner)}</b></span>` : ''}${d.due ? `<span>${esc(t('projectDashboard.dashboard.risks.due'))}: <b class="${overdue ? 'overdue' : ''}">${esc(d.due)}</b></span>` : ''}${d.decidedDate ? `<span>${esc(t('projectDashboard.dashboard.risks.decided'))}: <b>${esc(d.decidedDate)}</b></span>` : ''}</div>${d.note ? `<div class="item-meta">${esc(d.note)}</div>` : ''}</div>`;
  }).join('') : `<div class="empty">${esc(t('projectDashboard.dashboard.risks.decisionsEmpty'))}</div>`;
  return `<div class="two-col"><div><h3 style="margin-bottom:4px">${esc(t('projectDashboard.dashboard.risks.risksCol'))}</h3>${riskItems}</div><div><h3 style="margin-bottom:4px">${esc(t('projectDashboard.dashboard.risks.decisionsCol'))}</h3>${decisionItems}</div></div>`;
}

function renderManualKpis(model, t) {
  if (!model.kpis || model.kpis.length === 0) return '';
  const items = model.kpis.map((k) => { const showUnit = k.unit && ![k.current, k.target].some((v) => typeof v === 'string' && v.trim().endsWith(k.unit)); return `<div class="manual-kpi">${esc(k.label)} <b>${esc(k.current ?? '—')}</b>${k.target !== null && k.target !== undefined ? ` / ${esc(k.target)}` : ''}${showUnit ? ` ${esc(k.unit)}` : ''}</div>`; }).join('');
  return `<div class="manual-kpis"><span class="mini-title" style="align-self:center">${esc(t('projectDashboard.dashboard.kpi.manualKpis'))}</span>${items}</div>`;
}

export function renderDashboardHtml({ model, summary, t, asOf, generatedAt = new Date().toISOString() }) {
  currentT = t;
  const s = summary || summarizeProject(model, { asOf });
  const h = healthClass(s.health);
  const hLabel = healthLabel(t, s.health);
  const typeLabel = label(t, `projectDashboard.types.${model.type}`, model.type);
  const metaItems = [
    [t('projectDashboard.dashboard.meta.type'), typeLabel],
    [t('projectDashboard.dashboard.meta.system'), model.system || '—'],
    [t('projectDashboard.dashboard.meta.industry'), model.industry || '—'],
    [t('projectDashboard.dashboard.meta.countries'), (model.businessCountries || []).join('、') || '—'],
    [t('projectDashboard.dashboard.meta.modules'), model.modules.map((m) => `${m} ${label(t, `projectDashboard.modules.${m}`, '')}`.trim()).join(' · ')],
    [t('projectDashboard.dashboard.meta.period'), `${model.startDate} → ${model.goLiveDate}`],
    [t('projectDashboard.dashboard.meta.goLive'), model.goLiveDate],
  ];
  const metaHtml = metaItems.map(([k, v]) => `<div class="meta-item"><div class="meta-label">${esc(k)}</div><div class="meta-value">${esc(v)}</div></div>`).join('');
  const kpis = [
    [t('projectDashboard.dashboard.kpi.milestones'), t('projectDashboard.dashboard.kpi.milestonesValue', { passed: s.passedMilestones, total: s.totalMilestones }), `${s.overdueMilestones.length ? s.overdueMilestones.length + ' 已逾期' : '按计划日期跟踪'}`],
    [t('projectDashboard.dashboard.kpi.progress'), `${s.progress}%`, `${s.leafCount} 项叶子任务`],
    [t('projectDashboard.dashboard.kpi.team'), String(s.teamCount), '含模块顾问与跨职能角色'],
    [t('projectDashboard.dashboard.kpi.wricef'), String(s.wricefCount), WRICEF_KINDS.map((k) => `${k}:${s.wricefByKind[k] || 0}`).join(' · ')],
    [t('projectDashboard.dashboard.kpi.risks'), String(s.openRisks), s.highOpenRisks ? `其中高影响 ${s.highOpenRisks} 项` : '当前无高影响开放风险'],
    [t('projectDashboard.dashboard.kpi.decisions'), String(s.openDecisions), '等待项目决策'],
  ];
  const kpiHtml = kpis.map(([k, v, note]) => `<div class="kpi"><div class="kpi-label">${esc(k)}</div><div class="kpi-value">${esc(v)}</div><div class="kpi-note">${esc(note)}</div></div>`).join('');
  const days = s.daysToGoLive;
  const countdownText = days === null ? '—' : days > 0 ? t('projectDashboard.dashboard.daysToGoLive', { days }) : days === 0 ? t('projectDashboard.dashboard.goLiveToday') : t('projectDashboard.dashboard.goLivePast', { days: Math.abs(days) });
  const nextText = s.nextMilestone ? `<div class="mini-main">${esc(s.nextMilestone.label)}</div><div class="mini-sub">${esc(s.nextMilestone.baseDate)} · ${esc(s.nextMilestone.id)}</div>` : `<div class="mini-main">${esc(t('projectDashboard.dashboard.noNextMilestone'))}</div>`;
  const reasons = s.healthReasons.map((c) => label(t, `projectDashboard.health.reason.${c}`, c));
  const alerts = renderAlerts(model, s, t);
  return `<!doctype html>
<html lang="${esc(t.lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(model.name)} · ${esc(typeLabel)}</title>
<meta name="generator" content="sap-agent-pack ${TOOL_VERSION}">
<style>${CSS}</style>
</head>
<body>
<div class="topbar"><div class="inner"><span>${esc(model.code)} · ${esc(t('projectDashboard.common.offlineReadOnly'))}</span><span>${esc(t('projectDashboard.common.asOf'))}: ${esc(s.asOf)}</span></div></div>
<main class="shell">
  <header class="hero">
    <div class="hero-top">
      <div><div class="eyebrow">${esc(t('projectDashboard.dashboard.kicker'))}</div><h1>${esc(model.name)}</h1><p class="hero-sub">${esc(model.code)} · ${esc(typeLabel)} · ${esc(label(t, `projectDashboard.common.languageName`, model.language))}</p></div>
      <div class="hero-side"><div class="health-pill health-${h}"><span class="dot"></span>${esc(t('projectDashboard.dashboard.health'))} · ${esc(hLabel)}</div><a class="hero-link" href="../portfolio-${esc(model.language)}.html">${esc(t('projectDashboard.dashboard.portfolioLink'))} →</a></div>
    </div>
    <div class="meta-grid">${metaHtml}</div>
  </header>
  ${alerts}
  <section class="section" id="summary">
    <div class="section-head"><div><div class="section-kicker">01</div><h2>${esc(t('projectDashboard.dashboard.summary'))}</h2></div><span class="small-note">${esc(t('projectDashboard.dashboard.health'))}: ${esc(hLabel)}${reasons.length ? ' — ' + esc(reasons.join('；')) : ''}</span></div>
    <div class="kpi-grid">${kpiHtml}</div>
    <div class="progress-row">
      <div class="mini-card"><div class="mini-title">${esc(t('projectDashboard.dashboard.nextMilestone'))}</div>${nextText}</div>
      <div class="mini-card"><div class="mini-title">${esc(t('projectDashboard.dashboard.kpi.progress'))}</div><div class="mini-main">${s.progress}%</div>${progressBar(s.progress)}</div>
      <div class="mini-card"><div class="mini-title">${esc(t('projectDashboard.dashboard.meta.goLive'))}</div><div class="countdown">${esc(countdownText)}</div><div class="mini-sub">${esc(model.goLiveDate)}</div></div>
    </div>
    ${renderManualKpis(model, t)}
  </section>
  <section class="section panel" id="milestones">
    <div class="section-head"><div><div class="section-kicker">02</div><h2>${esc(t('projectDashboard.dashboard.milestones.title'))}</h2><p>${esc(t('projectDashboard.dashboard.milestones.desc'))}</p></div><span class="badge blue">${esc(t('projectDashboard.dashboard.kpi.milestonesValue', { passed: s.passedMilestones, total: s.totalMilestones }))}</span></div>
    ${renderMilestones(model, s, t)}
  </section>
  <section class="section panel" id="wbs">
    <div class="section-head"><div><div class="section-kicker">03</div><h2>${esc(t('projectDashboard.dashboard.wbs.title'))}</h2><p>${esc(t('projectDashboard.dashboard.wbs.desc'))}</p></div><span class="badge gray">${esc(t('projectDashboard.dashboard.wbs.counts', { count: s.leafCount }))}</span></div>
    ${renderWbs(model, t, s)}
  </section>
  <section class="section panel" id="wricef">
    <div class="section-head"><div><div class="section-kicker">04</div><h2>${esc(t('projectDashboard.dashboard.wricef.title'))}</h2><p>${esc(t('projectDashboard.dashboard.wricef.desc'))}</p></div><span class="badge purple">${s.wricefCount} 条</span></div>
    ${renderWricef(model, t)}
  </section>
  <section class="section panel" id="team">
    <div class="section-head"><div><div class="section-kicker">05</div><h2>${esc(t('projectDashboard.dashboard.team.title'))}</h2><p>${esc(t('projectDashboard.dashboard.team.desc'))}</p></div><span class="badge gray">${s.teamCount} 人</span></div>
    ${renderTeam(model, t, s)}
  </section>
  <section class="section panel" id="risks">
    <div class="section-head"><div><div class="section-kicker">06</div><h2>${esc(t('projectDashboard.dashboard.risks.title'))}</h2></div></div>
    ${renderRiskDecisions(model, t, s)}
  </section>
  <div class="footnote">${esc(t('projectDashboard.dashboard.footerNote'))}</div>
  <footer class="footer"><span>${esc(t('projectDashboard.common.footer', { version: TOOL_VERSION }))}</span><span>${esc(t('projectDashboard.common.generatedAt'))}: ${esc(generatedAt)} · ${esc(t('projectDashboard.common.modelVersion'))}: ${esc(model.meta?.toolVersion || TOOL_VERSION)}</span></footer>
</main>
</body>
</html>
`;
}

export function renderPortfolioHtml({ projects, t, asOf, generatedAt = new Date().toISOString() }) {
  currentT = t;
  const rows = projects.map(({ model, summary }) => {
    const s = summary;
    const h = healthClass(s.health);
    const typeLabel = label(t, `projectDashboard.types.${model.type}`, model.type);
    const next = s.nextMilestone ? `${s.nextMilestone.label}<div class="small-note">${esc(s.nextMilestone.baseDate)}</div>` : esc(t('projectDashboard.portfolio.none'));
    const dashFile = `${model.code}-dashboard-${model.language}.html`;
    return `<tr><td><a class="project-link" href="./${esc(model.code)}/${esc(dashFile)}">${esc(model.name)}</a><span class="project-code">${esc(model.code)}</span></td><td>${esc(typeLabel)}</td><td><span class="badge ${h}">${esc(healthLabel(t, s.health))}</span></td><td><div class="task-program"><div>${progressBar(s.progress, true)}<div class="small-note" style="margin-top:3px">${s.progress}%</div></div></div></td><td>${esc(t('projectDashboard.portfolio.milestonesValue', { passed: s.passedMilestones, total: s.totalMilestones }))}</td><td>${next}</td><td class="nowrap">${esc(model.goLiveDate)}</td><td>${esc(t('projectDashboard.portfolio.risksValue', { risks: s.openRisks, decisions: s.openDecisions })).replace(' · ', '<br>')}</td><td><a href="./${esc(model.code)}/${esc(dashFile)}">${esc(t('projectDashboard.common.linkDashboard'))} →</a></td></tr>`;
  }).join('');
  const healthCounts = { green: 0, amber: 0, red: 0 };
  let openRisks = 0, openDecisions = 0;
  for (const { summary } of projects) { healthCounts[healthClass(summary.health)] += 1; openRisks += summary.openRisks; openDecisions += summary.openDecisions; }
  const tableHtml = projects.length === 0 ? `<div class="empty">${esc(t('projectDashboard.portfolio.empty'))}</div>` : `<div class="table-wrap portfolio-table"><table><thead><tr><th>${esc(t('projectDashboard.portfolio.col.project'))}</th><th>${esc(t('projectDashboard.portfolio.col.type'))}</th><th>${esc(t('projectDashboard.portfolio.col.health'))}</th><th>${esc(t('projectDashboard.portfolio.col.progress'))}</th><th>${esc(t('projectDashboard.portfolio.col.milestones'))}</th><th>${esc(t('projectDashboard.portfolio.col.next'))}</th><th>${esc(t('projectDashboard.portfolio.col.goLive'))}</th><th>${esc(t('projectDashboard.portfolio.col.risks'))}</th><th>${esc(t('projectDashboard.portfolio.col.link'))}</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  return `<!doctype html>
<html lang="${esc(t.lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(t('projectDashboard.portfolio.title'))}</title>
<meta name="generator" content="sap-agent-pack ${TOOL_VERSION}">
<style>${CSS}</style>
</head>
<body>
<div class="topbar"><div class="inner"><span>${esc(t('projectDashboard.portfolio.kicker'))}</span><span>${esc(t('projectDashboard.common.asOf'))}: ${esc(asOf)}</span></div></div>
<main class="shell">
  <header class="hero">
    <div class="hero-top"><div><div class="eyebrow">${esc(t('projectDashboard.portfolio.kicker'))}</div><h1>${esc(t('projectDashboard.portfolio.title'))}</h1><p class="hero-sub">${esc(t('projectDashboard.portfolio.subtitle', { count: projects.length, asOf }))}</p></div><div class="hero-side"><div class="health-pill"><span class="dot" style="background:#8ec5ff"></span>${esc(t('projectDashboard.common.offlineReadOnly'))}</div></div></div>
  </header>
  <section class="portfolio-kpis">
    <div class="kpi"><div class="kpi-label">${esc(t('projectDashboard.portfolio.kpi.projects'))}</div><div class="kpi-value">${projects.length}</div><div class="kpi-note">${esc(t('projectDashboard.common.asOf'))}: ${esc(asOf)}</div></div>
    <div class="kpi"><div class="kpi-label">${esc(t('projectDashboard.portfolio.kpi.green'))}</div><div class="kpi-value" style="color:var(--green)">${healthCounts.green}</div><div class="kpi-note">${esc(t('projectDashboard.health.green'))}</div></div>
    <div class="kpi"><div class="kpi-label">${esc(t('projectDashboard.portfolio.kpi.amber'))}</div><div class="kpi-value" style="color:var(--amber)">${healthCounts.amber}</div><div class="kpi-note">${esc(t('projectDashboard.health.amber'))}</div></div>
    <div class="kpi"><div class="kpi-label">${esc(t('projectDashboard.portfolio.kpi.red'))}</div><div class="kpi-value" style="color:var(--red)">${healthCounts.red}</div><div class="kpi-note">${esc(t('projectDashboard.health.red'))}</div></div>
    <div class="kpi"><div class="kpi-label">${esc(t('projectDashboard.portfolio.kpi.openRisks'))}</div><div class="kpi-value">${openRisks}</div><div class="kpi-note">${esc(t('projectDashboard.portfolio.kpi.openDecisions'))}: ${openDecisions}</div></div>
  </section>
  <section class="section panel">${tableHtml}</section>
  <footer class="footer"><span>${esc(t('projectDashboard.common.footer', { version: TOOL_VERSION }))}</span><span>${esc(t('projectDashboard.common.generatedAt'))}: ${esc(generatedAt)}</span></footer>
</main>
</body>
</html>
`;
}
