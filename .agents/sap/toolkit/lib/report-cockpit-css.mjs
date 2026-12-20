// report-cockpit-css.mjs — v0.8.0 Stage13 文档驾驶舱与微动效样式（紧凑、离线、可打印、尊重减少动效）。
export const REPORT_COCKPIT_CSS = String.raw`/* ===== Stage13: solution-docs reading cockpit — tighter layout, visual outline, restrained CSS motion ===== */
.page-grid{max-width:1500px;grid-template-columns:228px minmax(0,1fr);gap:28px;padding:22px 26px 60px}
.sidebar{top:64px;max-height:calc(100vh - 84px)}
.toc-card{padding:15px 13px 12px}
.toc-title{font-size:14.5px;margin-bottom:9px}
.toc-nav a{padding:5px 7px;font-size:12px}
.main{gap:14px}
.hero{display:grid;grid-template-columns:minmax(0,1fr) 348px;gap:0;align-items:stretch;padding:0;overflow:hidden;border:1px solid var(--line);border-top:3px solid var(--accent);border-radius:6px;background:var(--card)}
.hero-copy{padding:24px 26px 20px;min-width:0;animation:docRise .5s cubic-bezier(.2,.7,.2,1) both}
.hero-eyebrow{margin-bottom:8px;font-size:10px}
.hero h1{font-size:clamp(25px,2.5vw,33px);line-height:1.28;margin-bottom:7px;letter-spacing:-.012em}
.hero-sub{font-size:12.8px;line-height:1.72;color:var(--muted);margin-top:0;max-width:720px}
.hero-chips{margin-top:11px;gap:5px}
.hero-summary{margin-top:12px;padding:9px 12px;font-size:12px;line-height:1.74;background:var(--card2);border:1px solid var(--line2);border-left:3px solid var(--accent);border-radius:0 3px 3px 0;max-width:none}
.hero-actions{display:flex;gap:7px;flex-wrap:wrap;margin-top:11px}
.hero-start{display:inline-flex;align-items:center;padding:5px 11px;border-radius:3px;background:var(--accent);color:#fff;font-size:11px;font-weight:650;line-height:1.6}
.hero-start:hover{background:var(--accent-deep);color:#fff;text-decoration:none}
.hero-md{display:inline-flex;align-items:center;padding:4px 10px;border:1px solid var(--line);border-radius:3px;background:var(--card);color:var(--ink-2);font-size:11px;font-weight:600;line-height:1.6}
.hero-md:hover{border-color:var(--brand);color:var(--brand);text-decoration:none}
.hero-cockpit{display:flex;flex-direction:column;justify-content:center;gap:9px;padding:17px 18px 15px;border-left:1px solid var(--line2);background:var(--card2);min-width:0;animation:docRise .55s .08s cubic-bezier(.2,.7,.2,1) both}
.cockpit-head{display:flex;justify-content:space-between;align-items:baseline;gap:8px;min-width:0}
.cockpit-kicker{font-family:var(--serif);font-size:14.5px;font-weight:600;color:var(--ink)}
.cockpit-fingerprint{font-size:9.5px;letter-spacing:.05em;text-transform:uppercase;color:var(--muted);white-space:nowrap;max-width:170px;overflow:hidden;text-overflow:ellipsis}
.cockpit-gauge{display:flex;align-items:center;gap:11px}
.cockpit-gauge svg{width:72px;height:72px;flex:0 0 72px;display:block}
.cockpit-ring-track{fill:none;stroke:#e9e5da;stroke-width:6}
.cockpit-ring-val{fill:none;stroke-width:6;stroke-linecap:round;transform:rotate(-90deg);transform-origin:50% 50%;animation:docRing .9s cubic-bezier(.2,.7,.2,1) both}
.cockpit-ring-val.tone-green{stroke:var(--green)}.cockpit-ring-val.tone-amber{stroke:var(--amber)}.cockpit-ring-val.tone-red{stroke:var(--red)}.cockpit-ring-val.tone-brand{stroke:var(--accent)}
.cockpit-ring-num{font-family:var(--sans);font-size:19px;font-weight:650;fill:var(--ink);font-variant-numeric:tabular-nums}
.cockpit-ring-den{font-family:var(--mono);font-size:8px;fill:var(--muted)}
.cockpit-gauge-copy span{display:block;font-size:9px;color:var(--muted);letter-spacing:.05em;text-transform:uppercase;line-height:1.5}
.cockpit-gauge-copy b{display:block;font-family:var(--serif);font-size:16px;font-weight:600;color:var(--ink);line-height:1.4}
.cockpit-gauge-copy small{display:block;font-size:10px;color:var(--muted);line-height:1.5}
.cockpit-facts{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));border:1px solid var(--line2);border-radius:4px;background:var(--card);overflow:hidden}
.cockpit-facts div{padding:5px 8px 4px;border-right:1px solid var(--line2);min-width:0}
.cockpit-facts div:last-child{border-right:0}
.cockpit-facts b{display:block;font-size:17px;line-height:1.25;font-weight:650;color:var(--ink);font-variant-numeric:tabular-nums}
.cockpit-facts span{display:block;font-size:9px;color:var(--muted);line-height:1.4}
.cockpit-map-head{display:flex;justify-content:space-between;gap:8px;font-size:9px;color:var(--muted);margin-bottom:3px;line-height:1.4}
.cockpit-bars{display:flex;align-items:flex-end;gap:5px;height:58px;padding:0 1px;border-bottom:1px solid var(--line)}
.cockpit-bar{flex:1 1 0;min-width:0;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;height:100%;gap:2px}
.cockpit-bar i{display:block;width:100%;max-width:22px;height:var(--h,8px);background:var(--accent);border-radius:2px 2px 0 0;opacity:.82;transform-origin:center bottom;animation:docBar .65s cubic-bezier(.2,.7,.2,1) both;animation-delay:calc(120ms + var(--i) * 35ms)}
.cockpit-bar:hover i{opacity:1;background:var(--accent-deep)}
.cockpit-bar span{font-family:var(--mono);font-size:8px;color:var(--faint);line-height:1.3}
.hero-meta-fold{grid-column:1/-1;border-top:1px solid var(--line2);background:var(--card);padding:0 26px;font-size:10.5px}
.hero-meta-fold>summary{cursor:pointer;padding:8px 0;color:var(--muted);font-size:10.5px;font-weight:600;list-style:none;display:flex;gap:4px;align-items:center}
.hero-meta-fold>summary::-webkit-details-marker{display:none}
.hero-meta-fold>summary::before{content:'+';font-family:var(--mono);color:var(--brand);font-weight:600}
.hero-meta-fold[open]>summary::before{content:'−'}
.hero-meta-fold .hero-meta{margin-top:0;padding:10px 0 15px;border-top:1px solid var(--line2);grid-template-columns:repeat(4,minmax(0,1fr))}
.hero-meta-fold .hero-meta-item{padding-top:2px}
.boundary-fold{border:1px solid var(--line);border-radius:4px;background:var(--card2);font-size:11px}
.boundary-fold>summary{cursor:pointer;padding:6px 11px;color:var(--muted);font-size:10.5px;font-weight:600;line-height:1.6;list-style:none;display:flex;gap:4px;align-items:center}
.boundary-fold>summary::-webkit-details-marker{display:none}
.boundary-fold>summary::before{content:'+';font-family:var(--mono);color:var(--brand);font-weight:600}
.boundary-fold[open]>summary::before{content:'−'}
.boundary-fold .banner{border:0;border-top:1px solid var(--line2);border-radius:0;background:transparent;padding:8px 11px;font-size:11px;line-height:1.7}
.boundary-fold .banner-icon{display:none}
.banner{font-size:11.5px;padding:8px 11px}
.banner-icon{width:16px;height:16px;font-size:9.5px}
.kpi-grid{margin-top:0}
.kpi{padding:10px 14px 9px}
.kpi-label{font-size:9px}
.kpi-value{font-size:21px;margin-top:2px}
.kpi-note{font-size:9.8px;margin-top:2px;line-height:1.55}
.doc-section{padding:20px 24px 22px;scroll-margin-top:66px}
.section-head{padding-bottom:10px;margin-bottom:13px;gap:11px;align-items:flex-start;flex-wrap:wrap}
.section-num{flex:0 0 22px;padding-top:4px;font-size:10.5px}
.doc-section h2{font-size:22px}
.section-desc{font-size:11.5px;line-height:1.68;margin-top:3px}
.sec-meta{font-family:var(--mono);font-size:9.5px;color:var(--muted);white-space:nowrap;margin-top:6px;padding:1px 5px;border:1px solid var(--line2);border-radius:2px;background:var(--card2)}
.doc-section>.blocks{gap:12px}
h3.block-heading{font-size:17.5px;padding-bottom:4px;margin-top:4px;margin-bottom:6px}
h4.block-heading{font-size:13.5px}
.para{font-size:13.2px;line-height:1.8;margin-bottom:4px}
.list{font-size:12.8px;line-height:1.76;gap:4px}
.card{padding:13px 14px 12px;gap:5px}
.card-title{font-size:15.5px}
.card-text{font-size:11.8px;line-height:1.72}
.card:hover{transform:translateY(-1px)}
.card-bullets{font-size:11.5px;line-height:1.65}
.callout{padding:9px 11px;font-size:11.8px;line-height:1.74;gap:8px}
.callout-icon{width:18px;height:18px;font-size:10px}
.table-wrap{margin-top:4px}
table.data th{padding:7px 9px;font-size:10px}
table.data td{padding:7px 9px;font-size:11.8px;line-height:1.65}
table.data.dense td{padding:6px 8px;font-size:11.3px}
.figure-card{padding:11px 12px 10px}
.figure-title{font-size:15px}
.figure-head{margin-bottom:6px}
figcaption.figure-cap{font-size:11px;margin-top:6px;line-height:1.65}
.figure-legend{gap:6px 12px;font-size:10.5px}
.fold>summary{padding:8px 12px;font-size:11.5px}
.fold-body{padding:12px 14px 14px;gap:11px}
.facts{gap:0 18px}
.facts-item{padding:6px 0}
.cross-nav{padding:13px 15px}
.cross-nav h3{font-size:16px;margin-bottom:6px}
.cross-item{padding:7px 9px;font-size:11.5px}
.pn{padding:10px 12px}
.pn b{font-size:14px}
.doc-footer{font-size:10px;margin-top:4px;padding-top:12px}
.rail? {}
@keyframes docRise{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@keyframes docRing{from{stroke-dashoffset:var(--circ)}to{stroke-dashoffset:var(--off)}}
@keyframes docBar{from{transform:scaleY(0)}to{transform:scaleY(1)}}
.kpi,.banner,.doc-section{animation:docRise .45s ease-out both}
.kpi:nth-child(2){animation-delay:25ms}.kpi:nth-child(3){animation-delay:50ms}.kpi:nth-child(4){animation-delay:75ms}.kpi:nth-child(5){animation-delay:100ms}.kpi:nth-child(6){animation-delay:125ms}
@media(prefers-reduced-motion:reduce){.hero-copy,.hero-cockpit,.cockpit-bar i,.cockpit-ring-val,.kpi,.banner,.doc-section{animation:none!important}.card{transition:none!important}.card:hover{transform:none!important}}
@media(max-width:1180px){
  .page-grid{grid-template-columns:1fr;padding:18px 18px 46px;gap:14px}
  .sidebar{display:none}
  .hero{grid-template-columns:minmax(0,1fr) 320px}
}
@media(max-width:900px){
  .hero{grid-template-columns:1fr}
  .hero-copy{padding:20px 18px 16px}
  .hero-cockpit{border-left:0;border-top:1px solid var(--line2);padding:13px 18px 14px;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:9px 16px;align-items:center}
  .cockpit-head{grid-column:1/-1}
  .cockpit-map{grid-column:1/-1}
  .cockpit-bars{height:48px}
}
@media(max-width:640px){
  .page-grid{padding:12px 10px 38px}
  .hero h1{font-size:24px}
  .hero-copy{padding:18px 14px 14px}
  .hero-sub{font-size:12px}
  .hero-summary{font-size:11.5px;padding:8px 10px}
  .hero-cockpit{padding:12px 14px;grid-template-columns:1fr;gap:8px}
  .hero-meta-fold{padding:0 14px}
  .doc-section{padding:15px 13px 17px;scroll-margin-top:88px}
  .doc-section h2{font-size:20px}
  .section-head{gap:8px}
  .sec-meta{margin-left:30px}
  .kpi-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
  .kpi{padding:9px 11px;border-bottom:1px solid var(--line2)}
  .kpi:nth-child(even){border-right:0}
  .cards,.cards.cols-2,.cards.cols-3,.cards.cols-4{grid-template-columns:1fr}
  .toc-mobile{margin-bottom:0}
  .toc-mobile{border-radius:5px}
  .para{font-size:12.8px;line-height:1.78}
  .hero-meta-fold .hero-meta{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media print{
  .hero{display:block!important;padding:0!important;border:0!important;border-top:2px solid #172126!important;border-bottom:1px solid #c7c1b4!important;border-radius:0!important;grid-template-columns:1fr!important;overflow:visible!important}
  .hero-copy{padding:8px 0 10px!important}
  .hero-actions{display:none!important}
  .hero-cockpit{display:block!important;border:1px solid #dcd8ce!important;margin:8px 0 10px!important;padding:8px 10px!important;background:#fff!important;break-inside:avoid;animation:none!important}
  .cockpit-head{margin-bottom:4px!important}
  .cockpit-gauge{display:flex!important;gap:8px!important}
  .cockpit-gauge svg{width:48px!important;height:48px!important;flex-basis:48px!important}
  .cockpit-ring-val{animation:none!important;stroke-dashoffset:var(--off)!important}
  .cockpit-facts{margin:6px 0 0!important;background:#fff!important}
  .cockpit-map{display:block!important;margin-top:6px!important}
  .cockpit-bars{height:34px!important}.cockpit-bar i{animation:none!important;height:calc(var(--h) * .5)!important}
  .hero-meta-fold{display:none!important}
  .boundary-fold{display:block!important;border:0!important;background:#fff!important}
  .boundary-fold>summary{display:none!important}
  .boundary-fold .banner{display:block!important;border:0!important;border-left:2px solid #172126!important;padding:4px 0 4px 8px!important;background:#fff!important}
  details{display:block!important}summary{display:none!important}.fold-body{display:block!important}
  .doc-section{animation:none!important;break-inside:auto!important;padding:12px 0 16px!important}
  .kpi,.banner,.hero-copy,.hero-cockpit,.card,.figure-card,.callout,.table-wrap,.fold{animation:none!important;break-inside:avoid}
  .card:hover{transform:none!important}
  .sec-meta{border-color:#c7c1b4!important;background:#fff!important;color:#354540!important}
  .cockpit-bar i{opacity:1!important;background:#0f5b5f!important}
}
`;
