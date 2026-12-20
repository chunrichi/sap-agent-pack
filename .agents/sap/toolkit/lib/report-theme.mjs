import { REPORT_COCKPIT_CSS } from './report-cockpit-css.mjs';
// report-theme.mjs — v0.8.0 报告信息设计主题（Editorial Enterprise）。
// 参考原则：SAP Fiori Horizon（克制语义色/清晰层级）、IBM Carbon（阅读节奏/左对齐/1px 细分隔）、GOV.UK Design System（对比与焦点可达）。
// 仅 CSS 与离线调色板；不加载外链字体/图片/脚本。追加到 DOC_CSS 以约束既有文档组件，同时供 system-logic 报告共享令牌。
export const REPORT_THEME_VERSION = '0.8.0';

export const REPORT_PALETTE = Object.freeze({
  ink: '#172126', ink2: '#354540', muted: '#66736d', faint: '#8d9791',
  line: '#dcd8ce', line2: '#ece8de', paper: '#fffefb', canvas: '#f3f1eb', band: '#f8f6f0',
  brand: '#0f5b5f', brand2: '#2f6a63', ochre: '#8f621b', rust: '#9a5b3c', green: '#27684a', red: '#9e4033', slate: '#4f6672', plum: '#66516b', olive: '#6f764c', sand: '#a78a54',
});

export const REPORT_SERIF = '"Iowan Old Style", "Palatino Linotype", "Book Antiqua", Palatino, "Songti SC", "STSong", "Noto Serif CJK SC", Georgia, serif';
export const REPORT_SANS = '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';

export const REPORT_THEME_CSS = String.raw`
/* ==========================================================================
   Report theme 0.8 — "Editorial Enterprise"
   Reference principles: SAP Fiori Horizon (restrained semantic color),
   IBM Carbon (16px reading rhythm, left-flush hierarchy, 1px subtle rules),
   GOV.UK Design System (clear focus/hierarchy/contrast).
   ========================================================================== */
:root{
  --ink:#172126;--ink-2:#354540;--muted:#66736d;--faint:#8d9791;
  --line:#dcd8ce;--line-2:#ece8de;--line-strong:#c7c1b4;
  --bg:#f3f1eb;--card:#fffefb;--card-2:#f8f6f0;
  --brand:#0f5b5f;--brand-soft:#e9f0ed;--navy:#122b2b;
  --accent:#0f5b5f;--accent-soft:#e9f0ed;--accent-ink:#0d4b4f;--accent-deep:#0b4245;
  --green:#27684a;--green-soft:#eaf2ed;--amber:#8f621b;--amber-soft:#f7eedf;--red:#9e4033;--red-soft:#f8eae6;
  --purple:#66516b;--purple-soft:#f0ebf0;--teal:#2f6a63;--teal-soft:#e9f1ef;--rose:#8e534a;--rose-soft:#f5eae6;--cyan:#3d6372;--cyan-soft:#eaf1f3;
  --radius:8px;--radius-sm:6px;--shadow:none;--shadow-sm:none;
  --sans:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC",sans-serif;
  --serif:"Iowan Old Style","Palatino Linotype","Book Antiqua",Palatino,"Songti SC","STSong","Noto Serif CJK SC",Georgia,serif;
  --mono:ui-monospace,SFMono-Regular,"SF Mono",Menlo,Consolas,"Liberation Mono",monospace;
}
html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);background-image:none;color:var(--ink);font-family:var(--sans);font-size:15px;line-height:1.78;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
a{color:var(--brand);text-decoration:none}a:hover{text-decoration:underline;text-underline-offset:3px;text-decoration-thickness:1px}
h1,h2,h3,h4{color:var(--ink)}
:focus-visible{outline:2px solid var(--brand);outline-offset:3px}
.skip-link{position:absolute;left:-9999px;top:8px;background:var(--card);color:var(--brand);padding:8px 14px;border:1px solid var(--line-strong);border-radius:3px;z-index:99;font-size:12px}
.skip-link:focus{left:16px}

/* Accent variants: subtle editorial identification, never gradients */
.accent-blue{--accent:#0f5b5f;--accent-soft:#e9f0ed;--accent-ink:#0d4b4f;--accent-deep:#0b4245}
.accent-violet{--accent:#66516b;--accent-soft:#f0ebf0;--accent-ink:#54405a;--accent-deep:#4a374f}
.accent-teal{--accent:#2f6a63;--accent-soft:#e9f1ef;--accent-ink:#265852;--accent-deep:#214c47}
.accent-amber{--accent:#8f621b;--accent-soft:#f7eedf;--accent-ink:#775015;--accent-deep:#684412}
.accent-cyan{--accent:#3d6372;--accent-soft:#eaf1f3;--accent-ink:#315360;--accent-deep:#2a4853}
.accent-rose{--accent:#8e534a;--accent-soft:#f5eae6;--accent-ink:#76443c;--accent-deep:#653a33}

/* Masthead */
.topbar{background:rgba(255,254,251,.96);color:var(--ink-2);border-bottom:1px solid var(--line-strong);font-size:12px;position:sticky;top:0;z-index:20;-webkit-backdrop-filter:saturate(140%) blur(8px);backdrop-filter:saturate(140%) blur(8px)}
.topbar-inner{max-width:1360px;margin:0 auto;padding:11px 28px;display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap}
.brand{display:inline-flex;align-items:center;gap:10px;color:var(--ink);text-decoration:none;min-width:0}
.brand:hover{text-decoration:none}
.brand-mark{width:28px;height:28px;flex:0 0 28px;border-radius:4px;display:inline-flex;align-items:center;justify-content:center;background:var(--brand);box-shadow:none}
.brand-mark svg{width:17px;height:17px}
.brand-text{display:flex;flex-direction:column;line-height:1.35;min-width:0}
.brand-text b{font-size:12.5px;font-weight:650;letter-spacing:.005em;color:var(--ink)}
.brand-text small{font-size:10.5px;color:var(--muted);letter-spacing:.04em}
.top-links{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.top-links a{color:var(--ink-2);padding:4px 10px;border-radius:3px;border:1px solid var(--line);background:transparent;font-size:11.5px;font-weight:600}
.top-links a:hover{background:var(--card-2);border-color:var(--line-strong);text-decoration:none}
.pill{display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:3px;font-size:10.5px;font-weight:650;letter-spacing:.02em;border:1px solid var(--line);background:var(--card-2);color:var(--ink-2);white-space:nowrap}
.pill--synthetic{background:#f7eedf;color:#6f4c12;border-color:#e2d0ae}

/* Reading canvas */
.page-grid{max-width:1360px;margin:0 auto;padding:30px 28px 72px;display:grid;grid-template-columns:240px minmax(0,1fr);gap:36px;align-items:start}
.sidebar{position:sticky;top:72px;max-height:calc(100vh - 92px);overflow:auto;scrollbar-width:thin}
.toc-card{background:var(--card);border:1px solid var(--line);border-radius:6px;box-shadow:none;padding:18px 15px 14px;-webkit-backdrop-filter:none;backdrop-filter:none}
.toc-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}
.toc-kicker{font-size:9.5px;font-weight:700;letter-spacing:.1em;color:var(--muted);text-transform:uppercase}
.toc-score{font-size:10.5px;font-weight:650;padding:2px 7px;border-radius:3px;border:1px solid var(--line);background:var(--card-2);color:var(--ink-2);white-space:nowrap}
.toc-score.tone-green{background:var(--green-soft);color:var(--green);border-color:#cfdfd3}
.toc-score.tone-amber{background:var(--amber-soft);color:var(--amber);border-color:#e4d5b6}
.toc-score.tone-red{background:var(--red-soft);color:var(--red);border-color:#e8cfc9}
.toc-title{font-family:var(--serif);font-size:15.5px;font-weight:600;line-height:1.45;margin-bottom:12px;color:var(--ink)}
.toc-nav{display:flex;flex-direction:column;gap:1px}
.toc-nav a{display:flex;align-items:baseline;gap:9px;padding:6px 8px;border-radius:3px;color:var(--ink-2);font-size:12.2px;line-height:1.5;border-left:0}
.toc-nav a:hover{background:var(--card-2);color:var(--brand);text-decoration:none}
.toc-num{font-family:var(--mono);font-size:10px;color:var(--faint);min-width:18px}
.toc-foot{margin-top:14px;padding-top:11px;border-top:1px solid var(--line-2);font-size:10.5px;color:var(--muted);line-height:1.7}
.toc-foot code{font-family:var(--mono);font-size:10px;color:var(--muted);word-break:break-all}
.toc-mobile{display:none}
.main{min-width:0;display:flex;flex-direction:column;gap:22px}

/* Report cover */
.hero{position:relative;overflow:hidden;border-radius:6px;padding:34px 38px 28px;color:var(--ink);background:var(--card);border:1px solid var(--line);border-top:3px solid var(--accent);box-shadow:none}
.hero::before,.hero::after{display:none}
.hero-eyebrow{display:block;font-size:10.5px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--accent);margin-bottom:12px}
.hero-eyebrow::before{display:none}
.hero h1{font-family:var(--serif);font-size:clamp(27px,3vw,38px);font-weight:600;letter-spacing:-.012em;line-height:1.3;max-width:1000px;color:var(--ink);text-wrap:balance}
.hero-sub{margin-top:10px;font-size:13.5px;color:var(--muted);max-width:900px;line-height:1.75}
.hero-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:16px}
.chip{display:inline-flex;align-items:center;gap:5px;padding:2px 7px;border-radius:3px;font-size:10.5px;font-weight:600;color:var(--ink-2);background:var(--card-2);border:1px solid var(--line);white-space:normal;line-height:1.65}
.chip--mono{font-family:var(--mono);font-size:10px;letter-spacing:0}
.chip--warn{background:#f7eedf;color:#6f4c12;border-color:#e2d0ae}
.hero-summary{margin-top:18px;padding:13px 15px;border-radius:0 4px 4px 0;background:var(--card-2);border:1px solid var(--line);border-left:3px solid var(--accent);color:var(--ink-2);font-size:13px;line-height:1.8;max-width:1020px}
.hero-meta{margin-top:20px;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:0;border-top:1px solid var(--line);padding-top:0}
.hero-meta-item{padding:10px 14px 2px 0;margin-right:14px;border-radius:0;background:transparent;border:0;border-right:1px solid var(--line-2);min-width:0}
.hero-meta-item:first-child{grid-column:1/-1;border-right:0;margin-right:0;padding-right:0;border-bottom:1px solid var(--line-2);padding-bottom:12px;margin-bottom:6px}
.hero-meta-item:last-child{border-right:0;margin-right:0;padding-right:0}
.hero-meta-label{font-size:9.5px;color:var(--muted);letter-spacing:.08em;text-transform:uppercase;margin-bottom:3px}
.hero-meta-value{font-size:11.5px;color:var(--ink-2);line-height:1.7;word-break:normal;overflow-wrap:anywhere}
.hero-meta-item:nth-child(2) .hero-meta-value,.hero-meta-item:nth-child(3) .hero-meta-value{white-space:nowrap;font-size:11px;font-variant-numeric:tabular-nums}
.hero-meta-value.mono,.hero-meta-value code{background:transparent!important;border:0!important;padding:0!important;border-radius:0!important;font-family:var(--mono);font-size:10.5px;color:var(--ink-2);white-space:normal;overflow-wrap:anywhere}

/* Notices */
.banner{display:flex;gap:10px;align-items:flex-start;padding:10px 13px;border-radius:4px;font-size:12px;line-height:1.75;border:1px solid var(--line);background:var(--card);color:var(--ink-2);border-left:3px solid var(--line-strong)}
.banner-icon{flex:0 0 auto;width:18px;height:18px;border-radius:3px;display:inline-flex;align-items:center;justify-content:center;font-size:10.5px;font-weight:700;margin-top:2px;background:var(--muted);color:#fff}
.banner--synthetic{background:#faf4e8;border-color:#e6d7ba;border-left-color:var(--amber);color:#654a17}
.banner--synthetic .banner-icon{background:var(--amber);color:#fff}
.banner--boundary{background:var(--card-2);border-color:var(--line);border-left-color:var(--brand);color:var(--ink-2)}
.banner--boundary .banner-icon{background:var(--brand);color:#fff}
.banner b{font-weight:650;color:var(--ink)}

/* Metric strip */
.kpi-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(148px,1fr));gap:0;background:var(--card);border:1px solid var(--line);border-radius:6px;overflow:hidden}
.kpi{position:relative;background:transparent;border:0;border-right:1px solid var(--line-2);border-radius:0;padding:14px 17px 13px;box-shadow:none;overflow:hidden;min-width:0}
.kpi:last-child{border-right:0}
.kpi::before{display:none}
.kpi-label{font-size:9.5px;font-weight:650;color:var(--muted);letter-spacing:.08em;text-transform:uppercase}
.kpi-value{margin-top:5px;font-size:23px;font-weight:650;letter-spacing:-.015em;color:var(--ink);line-height:1.25;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
.kpi-value.mono{font-family:var(--mono);font-size:13px;font-weight:600;letter-spacing:0;line-height:1.5}
.kpi-note{margin-top:5px;font-size:10.5px;color:var(--muted);line-height:1.6}
.kpi.tone-green .kpi-value{color:var(--green)}.kpi.tone-amber .kpi-value{color:var(--amber)}.kpi.tone-red .kpi-value{color:var(--red)}

/* Sections */
.doc-section{background:var(--card);border:1px solid var(--line);border-radius:6px;box-shadow:none;padding:28px 34px 32px;scroll-margin-top:72px;min-width:0}
.section-head{display:flex;gap:15px;align-items:baseline;margin-bottom:19px;padding-bottom:14px;border-bottom:1px solid var(--line)}
.section-num{flex:0 0 26px;width:26px;height:auto;background:transparent;border-radius:0;color:var(--accent);font-family:var(--mono);font-size:11px;font-weight:650;letter-spacing:.02em;padding-top:7px;display:inline-block}
.section-head-main{min-width:0;flex:1}
.doc-section h2{font-family:var(--serif);font-size:24px;font-weight:600;letter-spacing:-.008em;line-height:1.36;color:var(--ink)}
.section-desc{margin-top:6px;color:var(--muted);font-size:12.2px;line-height:1.75;max-width:980px}
.block-heading{margin-top:8px;color:var(--ink);font-weight:650;letter-spacing:-.005em;scroll-margin-top:72px}
h3.block-heading{font-family:var(--serif);font-size:19px;font-weight:600;letter-spacing:-.003em;border-left:0;padding:0 0 6px;border-bottom:1px solid var(--line-2);line-height:1.45}
h4.block-heading{font-size:14.5px;font-weight:650;color:var(--ink-2)}
.para{color:var(--ink-2);font-size:14px;line-height:1.85;white-space:pre-line;overflow-wrap:anywhere}
a{text-underline-offset:3px}

/* Lists and inline facts */
.list{color:var(--ink-2);font-size:13.5px;line-height:1.8;gap:6px}
.list li{padding-left:1px}
.list li::marker{color:var(--accent)}
.list--check li::before{border-radius:3px;background:var(--green-soft);color:var(--green);font-size:10px;width:17px;height:17px}
.list-rich{gap:0}
.list-rich li{padding:9px 0;border-radius:0;background:transparent;border:0;border-bottom:1px solid var(--line-2)}
.list-rich li:last-child{border-bottom:0}
.list-rich b{font-weight:650;color:var(--ink)}
.facts{gap:0 24px}
.facts-item{padding:7px 0;border-radius:0;background:transparent;border:0;border-bottom:1px solid var(--line-2)}

/* Callouts */
.callout{display:flex;gap:10px;padding:12px 14px;border-radius:4px;border:1px solid var(--line);border-left-width:3px;background:var(--card-2);font-size:12.5px;line-height:1.8;color:var(--ink-2)}
.callout-icon{flex:0 0 auto;width:20px;height:20px;border-radius:3px;display:inline-flex;align-items:center;justify-content:center;font-weight:700;font-size:11px;margin-top:2px;background:var(--muted);color:#fff}
.callout-title{font-weight:650;margin-bottom:2px;color:var(--ink)}
.callout-body{color:var(--ink-2)}
.callout-ul{gap:2px;margin-top:5px;padding-left:18px}
.callout--info{background:#f4f7f6;border-color:#d7e1df;border-left-color:#3d6372}
.callout--info .callout-icon{background:#3d6372;color:#fff}.callout--info .callout-title{color:#2f5260}
.callout--warning{background:#faf4e8;border-color:#e7d9bd;border-left-color:var(--amber)}
.callout--warning .callout-icon{background:var(--amber);color:#fff}.callout--warning .callout-title{color:#735015}
.callout--risk{background:#faf0ed;border-color:#ebd3cc;border-left-color:var(--red)}
.callout--risk .callout-icon{background:var(--red);color:#fff}.callout--risk .callout-title{color:#7e2f24}
.callout--success{background:#f1f6f2;border-color:#d0e1d6;border-left-color:var(--green)}
.callout--success .callout-icon{background:var(--green);color:#fff}.callout--success .callout-title{color:#1e563b}
.callout--note{background:#f6f2f5;border-color:#e2d8de;border-left-color:#66516b}
.callout--note .callout-icon{background:#66516b;color:#fff}.callout--note .callout-title{color:#55415a}

/* Cards: flat, editorial index entries */
.cards{gap:12px}
.card{position:relative;display:flex;flex-direction:column;gap:7px;padding:16px 17px 14px;border-radius:5px;border:1px solid var(--line);background:var(--card);box-shadow:none;min-width:0;transition:border-color .15s ease}
.card:hover{border-color:var(--line-strong);box-shadow:none;transform:none}
.card-top{gap:8px}
.card-title{font-family:var(--serif);font-size:16.5px;font-weight:600;line-height:1.42;color:var(--ink);letter-spacing:-.005em;overflow-wrap:anywhere}
a.card-title{color:var(--ink)}
a.card-title:hover{color:var(--brand);text-decoration:underline;text-underline-offset:3px}
.card-text{font-size:12.2px;color:var(--ink-2);line-height:1.75;white-space:pre-line;overflow-wrap:anywhere}
.card-sub{font-size:11px;color:var(--muted);line-height:1.65}
.card-bullets{gap:2px;font-size:12px;line-height:1.7}
.card-stats{font-size:11px;color:var(--muted);border-top:1px solid var(--line-2);padding-top:8px}
.btn-link{display:inline-flex;align-items:center;gap:4px;padding:4px 9px;border-radius:3px;font-size:11px;font-weight:600;color:var(--accent-ink);background:var(--card-2);border:1px solid var(--line);white-space:nowrap}
.btn-link:hover{text-decoration:none;border-color:var(--brand);color:var(--brand);background:var(--card)}
.btn-link--ghost{background:transparent;border-color:var(--line);color:var(--ink-2)}
.btn-link--ghost:hover{border-color:var(--brand);color:var(--brand)}

/* Badges and status markers */
.badge{display:inline-flex;align-items:center;gap:4px;font-size:10.5px;font-weight:650;padding:1px 6px;border-radius:3px;background:var(--card-2);border:1px solid var(--line);color:var(--ink-2);white-space:nowrap;line-height:1.65;letter-spacing:.01em}
.badge--blue{background:#edf3f2;color:#23585b;border-color:#d2e1de}.badge--green{background:var(--green-soft);color:var(--green);border-color:#cfe0d4}.badge--amber{background:var(--amber-soft);color:var(--amber);border-color:#e4d5b6}.badge--red{background:var(--red-soft);color:var(--red);border-color:#e8cfc9}.badge--gray{background:var(--card-2);color:var(--muted);border-color:var(--line)}.badge--purple{background:var(--purple-soft);color:var(--purple);border-color:#ded3df}.badge--teal{background:var(--teal-soft);color:var(--teal);border-color:#cfe0dc}.badge--rose{background:var(--rose-soft);color:var(--rose);border-color:#e6d1cb}.badge--cyan{background:var(--cyan-soft);color:var(--cyan);border-color:#d0dde1}

/* Progress */
.meter{height:6px;border-radius:2px;background:#e9e5da;overflow:hidden}
.meter i{display:block;height:100%;border-radius:2px;background:var(--accent)}
.meter.tone-green i{background:var(--green)}.meter.tone-amber i{background:var(--amber)}.meter.tone-red i{background:var(--red)}
.meter-head span{font-weight:600;color:var(--ink-2);font-size:12.5px}
.meter-head b{font-family:var(--mono);font-size:11.5px;color:var(--ink-2);font-weight:600}
.meter-note{font-size:11px;color:var(--muted);line-height:1.65;margin-top:2px}
.progress-grid{gap:14px 24px}

/* Tables */
.table-wrap{border:1px solid var(--line);border-radius:5px;background:var(--card)}
table.data{font-size:12.5px;line-height:1.7}
table.data th{background:var(--card-2);color:var(--muted);font-size:10.5px;font-weight:650;letter-spacing:.035em;padding:9px 11px;border-bottom:1px solid var(--line-strong)}
table.data td{padding:9px 11px;border-bottom:1px solid var(--line-2);vertical-align:top;color:var(--ink-2);overflow-wrap:anywhere}
table.data tbody tr:hover td{background:#fbfaf6}
table.data td.num{font-variant-numeric:tabular-nums;white-space:nowrap}
table.data.dense td{padding:7px 10px;font-size:12px}
table.matrix{font-size:12px}
table.matrix th{background:var(--card-2);color:var(--muted);font-size:10.5px;font-weight:650;padding:8px 7px;border-bottom:1px solid var(--line-strong)}
table.matrix th.mx-rowhead,table.matrix td.mx-rowhead{background:var(--card);border-right:1px solid var(--line)}
table.matrix th.mx-rowhead{background:var(--card-2)}
table.matrix td{padding:7px 7px;border-bottom:1px solid var(--line-2);color:var(--ink-2)}
table.matrix tbody tr:hover td{background:#fbfaf6}
table.matrix tbody tr:hover td.mx-rowhead{background:#fbfaf6}

/* Collapsible appendix */
.fold{border:1px solid var(--line);border-radius:5px;background:var(--card);overflow:hidden}
.fold>summary{background:var(--card-2);padding:11px 14px;font-size:12.5px;font-weight:650;color:var(--ink);gap:9px}
.fold>summary:hover{background:#f4f1e9}
.fold-caret{width:18px;height:18px;border-radius:3px;background:var(--card);color:var(--muted);border:1px solid var(--line);font-size:12px;font-weight:600}
.fold[open]>summary{border-bottom:1px solid var(--line-2)}
.fold-body{padding:16px 18px 18px;gap:13px}

/* Figures */
.figure-card{margin:0;padding:15px 15px 12px;border-radius:5px;border:1px solid var(--line);background:var(--card);box-shadow:none;min-width:0}
.figure-head{display:flex;align-items:baseline;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:9px}
.figure-title{font-family:var(--serif);font-size:16px;font-weight:600;color:var(--ink)}
.figure-link{font-size:10.5px;font-weight:600;color:var(--brand);white-space:nowrap}
.figure-canvas{overflow-x:auto;border-radius:4px;border:1px solid var(--line);background:#fbfaf6;-webkit-overflow-scrolling:touch}
.figure-canvas svg{display:block;width:100%;height:auto;min-width:740px}
figcaption.figure-cap{margin-top:8px;font-size:11.5px;color:var(--muted);line-height:1.7}
.doc-svg{max-width:100%;height:auto;display:block}

/* Timeline, cross links, prev/next, footer */
.timeline{list-style:none;margin:0;padding:0}
.tl-marker{background:var(--brand-soft);color:var(--brand);border-radius:3px;font-family:var(--mono);font-size:10.5px}
.tl-text{color:var(--ink-2);font-size:13px;line-height:1.75}
.cross-nav{background:var(--card-2);border:1px solid var(--line);border-radius:5px;box-shadow:none;padding:16px 18px}
.cross-nav h3{font-family:var(--serif);font-size:17px;font-weight:600;margin-bottom:8px}
.cross-grid{gap:8px}
.cross-item{padding:9px 11px;border:1px solid var(--line);border-radius:4px;background:var(--card);font-size:12px}
.prevnext{gap:12px}
.pn{border:1px solid var(--line);border-radius:5px;background:var(--card);box-shadow:none;padding:12px 14px;color:var(--ink-2);font-size:12px;line-height:1.65}
.pn:hover{border-color:var(--brand);text-decoration:none;background:var(--card-2)}
.pn b{font-family:var(--serif);font-size:15px;font-weight:600;color:var(--ink)}
.doc-footer{border-top:1px solid var(--line);margin-top:8px;padding:15px 2px 0;color:var(--muted);font-size:10.5px;line-height:1.75}
.doc-footer b{font-weight:650;color:var(--ink-2)}
.empty-state{border:1px dashed var(--line-strong);border-radius:5px;background:var(--card-2);color:var(--muted);font-size:12px;padding:14px}
.scroll-hint{color:var(--muted);font-size:10.5px;line-height:1.6}
.scroll-hint--table,.scroll-hint--figure{display:none}

/* Responsive adjustments (override legacy breakpoints) */
@media(max-width:1180px){
  .page-grid{grid-template-columns:1fr;padding:20px 20px 50px;gap:16px}
  .sidebar{display:none;position:static;max-height:none}
  .toc-mobile{display:block;border:1px solid var(--line);border-radius:5px;background:var(--card);box-shadow:none;overflow:hidden}
  .toc-mobile>summary{cursor:pointer;padding:11px 14px;font-weight:650;font-size:12.5px;color:var(--ink);list-style:none;display:flex;align-items:center;gap:8px}
  .toc-mobile>summary::-webkit-details-marker{display:none}
  .toc-mobile>summary::before{content:"≡";font-size:16px;color:var(--muted);font-weight:500;line-height:1}
  .toc-mobile .toc-nav{padding:4px 10px 12px}
  .cards.cols-4,.cards.cols-3{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media(max-width:780px){
  body{font-size:14px}
  .topbar-inner{padding:9px 14px}
  .brand-text b{font-size:11.5px}
  .brand-text small{font-size:10px}
  .top-links a{padding:3px 8px;font-size:10.5px}
  .page-grid{padding:14px 12px 42px}
  .hero{padding:24px 18px 22px;border-radius:5px}
  .hero h1{font-size:25px}
  .hero-sub{font-size:12.5px}
  .hero-summary{font-size:12.5px;padding:11px 12px}
  .hero-meta{grid-template-columns:repeat(2,minmax(0,1fr))}
  .hero-meta-item{padding:10px 12px 2px 0;margin-right:10px}
  .hero-meta-item:nth-child(2) .hero-meta-value,.hero-meta-item:nth-child(3) .hero-meta-value{font-size:10px}
  .hero-meta-item:first-child{grid-column:1/-1}
  .hero-meta-item:nth-child(3),.hero-meta-item:nth-child(5){border-right:0;margin-right:0;padding-right:0}
  .doc-section{padding:20px 16px 22px;border-radius:5px;scroll-margin-top:92px}
  .block-heading{scroll-margin-top:92px}
  .section-head{gap:10px;margin-bottom:14px;padding-bottom:12px;align-items:baseline}
  .section-num{width:22px;flex-basis:22px;font-size:10px;padding-top:6px}
  .doc-section h2{font-size:21px}
  .kpi-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
  .kpi{padding:12px 13px 11px;border-bottom:1px solid var(--line-2)}
  .kpi:nth-child(even){border-right:0}
  .kpi-value{font-size:21px}
  .cards,.cards.cols-2,.cards.cols-3,.cards.cols-4{grid-template-columns:1fr}
  .prevnext{grid-template-columns:1fr}.pn--empty{display:none}
  .figure-canvas svg{min-width:680px}
  .facts{grid-template-columns:1fr}
  .cross-nav{padding:14px 12px}
  table.data th,table.data td{padding:8px 9px}
}
@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto!important;transition:none!important;animation:none!important}}

/* Print: paper-white editorial, never the legacy navy poster */
@media print{
  @page{margin:14mm}
  html{scroll-behavior:auto}
  body{background:#fff!important;color:#172126!important;font-size:10.5px;line-height:1.6}
  .topbar,.sidebar,.toc-mobile,.prevnext,.skip-link,.cross-nav,.scroll-hint{display:none!important}
  .page-grid{display:block;max-width:none;padding:0}
  .main{gap:12px}
  .hero{background:#fff!important;color:#172126!important;border:0!important;border-top:2px solid #172126!important;border-bottom:1px solid #c7c1b4!important;border-radius:0!important;padding:10px 0 16px!important;margin-bottom:6px;box-shadow:none!important}
  .hero::before,.hero::after{display:none!important}
  .hero-eyebrow{color:#0f5b5f!important}
  .hero h1{font-size:25px!important;color:#172126!important}
  .hero-sub,.hero-summary,.hero-meta-value{color:#354540!important}
  .hero-summary{background:transparent!important;border:0!important;border-left:2px solid #0f5b5f!important;border-radius:0!important;padding:2px 0 2px 12px!important}
  .hero-meta{grid-template-columns:repeat(4,minmax(0,1fr))!important;border-top:1px solid #dcd8ce!important;padding-top:0!important;margin-top:14px!important}
  .hero-meta-item{background:transparent!important;border:0!important;border-right:1px solid #ece8de!important;padding:8px 10px 0 0!important;margin-right:10px!important}
  .hero-meta-item:first-child{grid-column:1/-1!important;border-right:0!important;border-bottom:1px solid #ece8de!important;padding-bottom:8px!important;margin:0 0 5px!important}
  .chip{color:#172126!important;background:transparent!important;border-color:#c7c1b4!important}
  .banner{background:#f8f6f0!important;color:#172126!important;border-color:#dcd8ce!important;border-left:2px solid #172126!important;border-radius:0!important}
  .banner-icon{display:none!important}
  .kpi-grid{background:#fff!important;border-color:#c7c1b4!important;border-radius:0!important}
  .kpi{border-right-color:#dcd8ce!important;padding:8px 10px!important}
  .doc-section{border:0!important;border-top:1px solid #172126!important;border-radius:0!important;padding:12px 0 16px!important;background:transparent!important;box-shadow:none!important}
  .doc-section h2{font-size:19px!important}
  .section-head{padding-bottom:8px!important;margin-bottom:10px!important}
  .section-num{color:#0f5b5f!important}
  .card,.figure-card,.fold,.callout,.empty-state,.table-wrap,.kpi,.tl-item,.cross-nav,.pn,.banner{box-shadow:none!important;break-inside:avoid}
  .card,.figure-card,.callout,.kpi,.fold,.table-wrap{background:#fff!important;border-color:#dcd8ce!important;border-radius:0!important}
  .fold>summary,.card,.figure-canvas{background:#fff!important}
  .figure-canvas{overflow:visible!important;border-color:#dcd8ce!important}
  .figure-canvas svg{min-width:0!important;width:100%!important}
  .table-wrap{overflow:visible!important;border:0!important}
  .table-wrap table.data,.table-wrap table.matrix{min-width:0!important}
  table.data{font-size:9.5px}
  table.data th{font-size:8.5px;background:#f4f2ec!important;color:#354540!important;padding:6px 8px!important}
  table.data td{padding:6px 8px!important;color:#172126!important}
  .fold-body{padding:10px 0!important}
  .doc-footer{font-size:9px;border-top-color:#c7c1b4!important;color:#354540!important}
  a{color:inherit!important;text-decoration:none!important}
  h2,h3,h4{break-after:avoid}
}
` + REPORT_COCKPIT_CSS;