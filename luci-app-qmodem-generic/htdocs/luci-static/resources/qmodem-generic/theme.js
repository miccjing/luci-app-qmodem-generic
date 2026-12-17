'use strict';
'require baseclass';

/*
 * QM UI v2 —— 统一视觉层（设计令牌 + 组件皮肤 + 响应式 + 旧类适配）
 *
 * 目标（只改前端、不动任何后端与数据链路）：
 *   1) 兼容 OpenWrt/ImmortalWrt 的任意 LuCI 主题（bootstrap / argon / material /
 *      openwrt-2020 / 各 fork 的暗色变体 …）——所有颜色一律走 CSS 变量：
 *      优先取主题自带的变量（--background-color-* / --border-color-* /
 *      --text-color-* / --success-color …），取不到才用内置 fallback 调色板。
 *      主色跟随 LuCI，优先使用 Furina 主题变量。
 *   2) 明/暗自适应：JS 探测主题底色亮度，给 body 加 qm-app / qm-dark，
 *      Furina 切换明暗时同步更新页面。
 *   3) 响应式：一套栅格 + 四个断点（1280 / 1024 / 820 / 560），卡片、表单、
 *      表格、SMS 会话、终端在手机上一律可用，触摸目标 ≥ 38px。
 *   4) 旧类适配：历史视图的 mt-* / qm-* / mtconn-* 等私有类名由本层统一"换肤"，
 *      JS 里的硬编码颜色也已令牌化（见 tools 脚本执行记录），无需改视图逻辑。
 *
 * 用法（视图内）：
 *   'require qmodem-generic.theme as theme';
 *   render: function() { return E('div', {}, [ theme.stylesheet(), ... ]); }
 * stylesheet() 会把 <style> 注入到 document.head（幂等，只注入一次），
 * 返回的占位节点可直接放进视图节点数组。
 */

/* ------------------------------------------------------------------ */
/* 1) 设计令牌                                                          */
/* ------------------------------------------------------------------ */
/* 说明：所有令牌都写成 var(<主题变量>, <内置 fallback>)。
 * 主题提供了变量 → 自动跟随主题；没有变量的老主题 → 用内置调色板。 */

var CSS_TOKENS = [
	/* 亮色（默认） - 白色毛玻璃 (White Frosted Glass) */
	'body.qm-app{',
	'--qm-maxw:1360px;--qm-gap:16px;--qm-radius:18px;--qm-radius-sm:12px;--qm-radius-xs:8px;',
	'--qm-surface:rgba(255,255,255,0.78);',
	'--qm-surface-2:rgba(255,255,255,0.52);',
	'--qm-surface-3:rgba(240,245,252,0.65);',
	'--qm-glass:rgba(255,255,255,0.75);',
	'--qm-glass-blur:blur(22px) saturate(190%) contrast(92%);',
	'--qm-glass-border:rgba(255,255,255,0.82);',
	'--qm-glass-border-soft:rgba(255,255,255,0.62);',
	'--qm-glass-border-strong:rgba(255,255,255,0.95);',
	'--qm-glass-inner:rgba(255,255,255,0.55);',
	'--qm-glass-inner-border:rgba(255,255,255,0.72);',
	'--qm-border:rgba(215,224,235,0.75);',
	'--qm-border-soft:rgba(231,236,242,0.65);',
	'--qm-border-strong:rgba(15,23,42,0.18);',
	'--qm-text:var(--text-color-high,#111827);',
	'--qm-text-soft:var(--text-color-medium,#374151);',
	'--qm-text-muted:var(--text-color-low,#6b7280);',
	'--qm-accent:var(--primary-color,var(--link-color,#0072f5));',
	'--qm-accent-2:var(--primary-color,#38bdf8);',
	'--qm-accent-3:var(--primary-color,#0d9488);',
	'--qm-ok:var(--success-color,#10b981);',
	'--qm-warn:var(--warning-color,#f59e0b);',
	'--qm-danger:var(--error-color,#ef4444);',
	'--qm-on-accent:#ffffff;--qm-on-hero:#ffffff;--qm-scrim:rgba(15,23,42,.45);',
	'--qm-shadow-color:rgba(31,38,135,0.07);',
	'--qm-shadow:0 8px 24px -4px var(--qm-shadow-color),0 2px 6px -1px rgba(0,0,0,0.03),inset 0 1px 1px 0 rgba(255,255,255,0.95);',
	'--qm-shadow-md:0 14px 34px -4px rgba(31,38,135,0.10),0 4px 10px -2px rgba(0,0,0,0.04),inset 0 1px 1px 0 #ffffff;',
	'--qm-shadow-lg:0 22px 48px -4px rgba(31,38,135,0.14),0 8px 18px -2px rgba(0,0,0,0.05),inset 0 1px 1px 0 #ffffff;',
	'--qm-accent-soft:rgba(0,114,245,.10);--qm-accent-border:rgba(0,114,245,.32);',
	'--qm-ok-soft:rgba(16,185,129,.12);--qm-ok-border:rgba(16,185,129,.38);',
	'--qm-warn-soft:rgba(245,158,11,.12);--qm-warn-border:rgba(245,158,11,.38);',
	'--qm-danger-soft:rgba(239,68,68,.10);--qm-danger-border:rgba(239,68,68,.36);',
	'--qm-accent-gradient:linear-gradient(135deg,#0072f5 0%,#2563eb 100%);',
	'--qm-hero-gradient:linear-gradient(135deg,#0072f5 0%,#0284c7 50%,#0d9488 100%);',
	'--qm-surface-gradient:linear-gradient(135deg,rgba(255,255,255,.90) 0%,rgba(242,247,255,.76) 100%);',
	'--qm-glow-a:radial-gradient(circle,rgba(56,189,248,.22) 0%,rgba(99,102,241,.08) 50%,transparent 72%);',
	'--qm-glow-b:radial-gradient(circle,rgba(52,211,153,.20) 0%,rgba(20,184,166,.06) 50%,transparent 70%);',
	'--qm-glow-c:radial-gradient(circle,rgba(168,85,247,.16) 0%,rgba(59,130,246,.05) 50%,transparent 70%);',
	'--qm-terminal-gradient:linear-gradient(135deg,#111820,#1d2733);',
	'--qm-font-mono:var(--font-family-monospace,ui-monospace,SFMono-Regular,Menlo,Consolas,monospace);',
	'color:var(--qm-text);',
	'}',

	/* 暗色：黑曜石毛玻璃 */
	'.qm-app.qm-dark{',
	'--qm-surface:rgba(22,29,42,0.76);',
	'--qm-surface-2:rgba(28,36,52,0.60);',
	'--qm-surface-3:rgba(35,45,64,0.65);',
	'--qm-glass:rgba(20,26,38,0.74);',
	'--qm-glass-blur:blur(22px) saturate(180%);',
	'--qm-glass-border:rgba(255,255,255,0.11);',
	'--qm-glass-border-soft:rgba(255,255,255,0.07);',
	'--qm-glass-border-strong:rgba(255,255,255,0.18);',
	'--qm-glass-inner:rgba(255,255,255,0.04);',
	'--qm-glass-inner-border:rgba(255,255,255,0.07);',
	'--qm-border:rgba(255,255,255,0.10);',
	'--qm-border-soft:rgba(255,255,255,0.06);',
	'--qm-border-strong:rgba(255,255,255,0.22);',
	'--qm-text:var(--text-color-high,#f3f4f6);',
	'--qm-text-soft:var(--text-color-medium,#d1d5db);',
	'--qm-text-muted:var(--text-color-low,#9ca3af);',
	'--qm-ok:var(--success-color,#34d399);',
	'--qm-warn:var(--warning-color,#fbbf24);',
	'--qm-danger:var(--error-color,#f87171);',
	'--qm-accent-2:var(--primary-color,#7dd3fc);',
	'--qm-scrim:rgba(0,0,0,.60);',
	'--qm-shadow-color:rgba(0,0,0,.45);',
	'--qm-shadow:0 8px 24px -4px var(--qm-shadow-color),inset 0 1px 0 0 rgba(255,255,255,0.08);',
	'--qm-shadow-md:0 14px 34px -4px var(--qm-shadow-color),inset 0 1px 0 0 rgba(255,255,255,0.11);',
	'--qm-shadow-lg:0 22px 48px -4px var(--qm-shadow-color),inset 0 1px 0 0 rgba(255,255,255,0.14);',
	'--qm-accent-soft:rgba(56,189,248,.14);--qm-accent-border:rgba(56,189,248,.40);',
	'--qm-ok-soft:rgba(52,211,153,.14);--qm-ok-border:rgba(52,211,153,.40);',
	'--qm-warn-soft:rgba(251,191,36,.14);--qm-warn-border:rgba(251,191,36,.40);',
	'--qm-danger-soft:rgba(248,113,113,.14);--qm-danger-border:rgba(248,113,113,.40);',
	'--qm-accent-gradient:linear-gradient(135deg,var(--qm-accent) 0%,#1d4ed8 100%);',
	'--qm-hero-gradient:linear-gradient(135deg,#0b1220 0%,var(--qm-accent) 100%);',
	'--qm-surface-gradient:linear-gradient(135deg,rgba(30,37,47,.88) 0%,rgba(23,30,40,.76) 100%);',
	'--qm-glow-a:radial-gradient(circle,rgba(56,189,248,.14) 0%,rgba(52,211,153,.04) 50%,transparent 70%);',
	'--qm-glow-b:radial-gradient(circle,rgba(129,140,248,.12) 0%,rgba(56,189,248,.05) 50%,transparent 70%);',
	'--qm-glow-c:radial-gradient(circle,rgba(192,132,252,.12) 0%,rgba(59,130,246,.05) 50%,transparent 70%);',
	'--qm-terminal-gradient:linear-gradient(135deg,#0b1017,#151d27);',
	'}',

	/* 浏览器支持 color-mix 时，半透明/渐变令牌全部从主题主色实时派生，
	 * 主题换主色（如 argon 的 #5e72e4）本插件的强调色也会跟着变。 */
	'@supports (background:color-mix(in srgb,red 50%,blue)){',
	'body.qm-app{',
	'--qm-accent-soft:color-mix(in srgb,var(--qm-accent) 12%,var(--qm-surface));',
	'--qm-accent-border:color-mix(in srgb,var(--qm-accent) 34%,var(--qm-surface));',
	'--qm-ok-soft:color-mix(in srgb,var(--qm-ok) 12%,var(--qm-surface));',
	'--qm-ok-border:color-mix(in srgb,var(--qm-ok) 38%,var(--qm-surface));',
	'--qm-warn-soft:color-mix(in srgb,var(--qm-warn) 13%,var(--qm-surface));',
	'--qm-warn-border:color-mix(in srgb,var(--qm-warn) 38%,var(--qm-surface));',
	'--qm-danger-soft:color-mix(in srgb,var(--qm-danger) 11%,var(--qm-surface));',
	'--qm-danger-border:color-mix(in srgb,var(--qm-danger) 36%,var(--qm-surface));',
	'--qm-glass:color-mix(in srgb,var(--qm-surface) 90%,transparent);',
	'--qm-accent-gradient:linear-gradient(135deg,var(--qm-accent) 0%,color-mix(in srgb,var(--qm-accent) 60%,#0b1220) 100%);',
	'--qm-hero-gradient:linear-gradient(135deg,color-mix(in srgb,var(--qm-accent) 72%,#060b14) 0%,var(--qm-accent) 100%);',
	'--qm-glow-a:radial-gradient(circle,color-mix(in srgb,var(--qm-accent) 14%,transparent) 0%,color-mix(in srgb,var(--qm-ok) 5%,transparent) 50%,transparent 70%);',
	'--qm-glow-b:radial-gradient(circle,color-mix(in srgb,var(--qm-accent-2) 12%,transparent) 0%,color-mix(in srgb,var(--qm-accent) 6%,transparent) 50%,transparent 70%);',
	'}}'
].join('');

/* ------------------------------------------------------------------ */
/* 2) 基础排版与页面容器                                                */
/* ------------------------------------------------------------------ */

var CSS_BASE = [
	'.qm-app *,.qm-app *::before,.qm-app *::after{box-sizing:border-box}',
	/* 页面容器：历史视图各自的根类统一宽度与居中 */
	'.qm-app .qm-shell,.qm-app [class$="-page"],.qm-app .mt-net,.qm-app .mt-system,.qm-app .mt-sms,',
	'.qm-app .mt-hardware,.qm-app .mt-terminal,.qm-app .mt-ui-page{width:100%;max-width:var(--qm-maxw);margin:0 auto}',
	'.qm-app h1,.qm-app h2,.qm-app h3,.qm-app h4{margin:0;color:var(--qm-text);line-height:1.32}',
	'.qm-app p{margin:0}',
	'.qm-app #view a{color:var(--qm-accent);text-decoration:none}',
	'.qm-app #view a:hover{text-decoration:underline}',
	'.qm-app hr{border:0;border-top:1px solid var(--qm-border-soft);margin:14px 0}',
	/* 数字/指标统一等宽数字，避免跳动 */
	'.qm-app strong,.qm-app b{color:var(--qm-text)}',
	'.qm-app :focus-visible{outline:2px solid var(--qm-accent);outline-offset:2px;border-radius:6px}',
	/* 环境氛围光晕：烘托白色毛玻璃通透层级感 */
	'.qm-app .qm-ambient-orb,.qm-app [class*="bg-glow"]{position:absolute;border-radius:50%;pointer-events:none;z-index:0;animation:qmAuroraFloat 22s ease-in-out infinite alternate}',
	'.qm-app .qm-ambient-orb.orb-1,.qm-app .qmodem-glass-bg-glow{top:-30px;left:8%;width:480px;height:480px;background:var(--qm-glow-a);filter:blur(70px)}',
	'.qm-app .qm-ambient-orb.orb-2,.qm-app .qmodem-glass-bg-glow2{top:300px;right:6%;width:420px;height:420px;background:var(--qm-glow-b);filter:blur(75px);animation-delay:-7s}',
	'.qm-app .qm-ambient-orb.orb-3{bottom:40px;left:20%;width:500px;height:500px;background:var(--qm-glow-c);filter:blur(80px);animation-delay:-14s}',
	'@keyframes qmAuroraFloat{0%{transform:translate3d(0,0,0) scale(1)}50%{transform:translate3d(32px,24px,0) scale(1.08)}100%{transform:translate3d(-24px,36px,0) scale(0.96)}}'
].join('');

var CSS_TOPOLOGY = [
	'.qm-app .qm-btn-primary,.qm-app .mt-sys-btn-primary,.qm-app .mtconn-btn-primary,.qm-app .mt-sms-btn-primary,',
	'.qm-app .cbi-button-apply,.qm-app .cbi-button-action{background:var(--qm-accent-gradient);border-color:transparent;color:var(--qm-on-accent)}',
	'.qm-app .qm-topology{display:grid;grid-template-columns:minmax(0,1fr) 54px minmax(0,1fr) 54px minmax(0,1fr);align-items:center;padding:18px 0 6px;width:100%;min-width:0}',
	'.qm-app .qm-topology-node{display:flex;align-items:center;gap:13px;min-width:0;min-height:92px;padding:16px;',
	'border:1px solid var(--qm-border);border-radius:14px;background:var(--qm-surface-2)}',
	'.qm-app .qm-topology-number{display:flex;align-items:center;justify-content:center;flex:0 0 34px;height:34px;border-radius:11px;',
	'background:var(--qm-accent-gradient);color:#fff;font-size:12px;font-weight:750}',
	'.qm-app .qm-topology-copy{display:flex;flex-direction:column;gap:5px;min-width:0}',
	'.qm-app .qm-topology-title{font-size:14px;line-height:1.5;white-space:normal;overflow-wrap:anywhere}',
	'.qm-app .qm-topology-sub{font-size:12px;line-height:1.6;color:var(--qm-text-muted);white-space:normal;overflow-wrap:anywhere}',
	'.qm-app .qm-topology-node.is-ok{border-color:var(--qm-ok-border)}',
	'.qm-app .qm-topology-node.is-ok .qm-topology-sub{color:var(--qm-ok)}',
	'.qm-app .qm-topology-link{position:relative;min-width:0;height:24px;color:var(--qm-accent)}',
	'.qm-app .qm-topology-link::before{content:"";position:absolute;top:11px;left:0;width:100%;height:2px;',
	'background:repeating-linear-gradient(90deg,currentColor 0 6px,transparent 6px 11px);background-size:22px 2px;animation:qmTopologyDash 1.3s linear infinite}',
	'.qm-app .qm-topology-link::after{content:"";position:absolute;left:0;top:8px;width:8px;height:8px;border-radius:50%;background:currentColor;box-shadow:0 0 9px var(--qm-accent-soft);animation:qmTopologyFlow 1.8s ease-in-out infinite}',
	'.qm-app .qm-topology-link.is-idle{color:var(--qm-text-muted);opacity:.55}',
	'.qm-app .qm-topology-link.is-idle::before{animation:none}',
	'.qm-app .qm-topology-link.is-idle::after{display:none}',
	'@keyframes qmTopologyDash{to{background-position:22px 0}}',
	'@keyframes qmTopologyFlow{0%{left:0;opacity:0}15%{opacity:1}85%{opacity:1}100%{left:calc(100% - 8px);opacity:0}}',
	'@keyframes qmTopologyDashDown{to{background-position:0 22px}}',
	'@keyframes qmTopologyFlowDown{0%{top:0;opacity:0}15%{opacity:1}85%{opacity:1}100%{top:calc(100% - 8px);opacity:0}}',
	'@media(max-width:680px){.qm-app .qm-topology{grid-template-columns:minmax(0,1fr);padding-top:10px}',
	'.qm-app .qm-topology-node{min-height:78px;padding:14px}',
	'.qm-app .qm-topology-link{height:30px;width:24px;justify-self:center}',
	'.qm-app .qm-topology-link::before{left:11px;top:0;height:100%;width:2px;background:repeating-linear-gradient(180deg,currentColor 0 6px,transparent 6px 11px);background-size:2px 22px;animation-name:qmTopologyDashDown}',
	'.qm-app .qm-topology-link::after{left:8px;top:0;animation-name:qmTopologyFlowDown}}'
].join('');

/* ------------------------------------------------------------------ */
/* 3) 新组件类（QM UI v2 标准件，新代码优先使用）                        */
/* ------------------------------------------------------------------ */

var CSS_COMPONENTS = [
	'.qm-shell{display:flex;flex-direction:column;gap:var(--qm-gap);padding:2px 0 26px}',
	'.qm-grid{display:grid;gap:var(--qm-gap);grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))}',
	'.qm-grid-2{display:grid;gap:var(--qm-gap);grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr))}',
	'.qm-grid-3{display:grid;gap:var(--qm-gap);grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr))}',
	'.qm-span-all{grid-column:1/-1}',

	'.qm-card{position:relative;padding:16px 18px;border:1px solid var(--qm-border);border-radius:var(--qm-radius);',
	'background:var(--qm-surface);box-shadow:var(--qm-shadow);transition:box-shadow .18s ease,border-color .18s ease}',
	'.qm-card:hover{box-shadow:var(--qm-shadow-md);border-color:var(--qm-border-strong)}',
	'.qm-card.is-flat{box-shadow:none}',
	'.qm-card-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:12px}',
	'.qm-card-title{display:flex;align-items:center;gap:8px;min-width:0;font-size:14px;font-weight:700;color:var(--qm-text)}',
	'.qm-card-title svg{width:18px;height:18px;flex:0 0 auto;stroke:var(--qm-accent)}',
	'.qm-card-sub{margin-top:3px;font-size:11.5px;line-height:1.45;color:var(--qm-text-muted)}',
	'.qm-card-foot{margin-top:12px;padding-top:10px;border-top:1px solid var(--qm-border-soft)}',

	'.qm-kv{display:flex;flex-direction:column}',
	'.qm-kv-row{display:flex;align-items:baseline;justify-content:space-between;gap:12px;padding:7px 0;',
	'border-bottom:1px solid var(--qm-border-soft);font-size:12.5px;line-height:1.5}',
	'.qm-kv-row:last-child{border-bottom:0}',
	'.qm-kv-key{flex:0 0 auto;color:var(--qm-text-muted)}',
	'.qm-kv-val{min-width:0;text-align:right;font-weight:600;word-break:break-word;font-variant-numeric:tabular-nums}',

	'.qm-stat{display:flex;flex-direction:column;gap:4px;padding:14px 16px;border:1px solid var(--qm-border);',
	'border-radius:var(--qm-radius-sm);background:var(--qm-surface-2)}',
	'.qm-stat-label{font-size:11.5px;color:var(--qm-text-muted)}',
	'.qm-stat-val{font-size:20px;font-weight:750;line-height:1.2;font-variant-numeric:tabular-nums;',
	'color:var(--qm-text);text-align:left}',
	'.qm-stat-sub{font-size:11px;color:var(--qm-text-muted)}',

	'.qm-badge{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;',
	'border:1px solid var(--qm-border);background:var(--qm-surface-2);color:var(--qm-text-soft);',
	'font-size:11px;font-weight:650;line-height:1.5;white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis}',
	'.qm-badge.is-ok{background:var(--qm-ok-soft);border-color:var(--qm-ok-border);color:var(--qm-ok)}',
	'.qm-badge.is-warn{background:var(--qm-warn-soft);border-color:var(--qm-warn-border);color:var(--qm-warn)}',
	'.qm-badge.is-danger{background:var(--qm-danger-soft);border-color:var(--qm-danger-border);color:var(--qm-danger)}',
	'.qm-badge.is-accent{background:var(--qm-accent-soft);border-color:var(--qm-accent-border);color:var(--qm-accent)}',
	'.qm-dot{width:8px;height:8px;border-radius:50%;background:var(--qm-text-muted);flex:0 0 auto;display:inline-block}',
	'.qm-dot.is-ok{background:var(--qm-ok)}.qm-dot.is-warn{background:var(--qm-warn)}',
	'.qm-dot.is-danger{background:var(--qm-danger)}.qm-dot.is-accent{background:var(--qm-accent)}',

	'.qm-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:36px;padding:7px 14px;',
	'border:1px solid var(--qm-border);border-radius:var(--qm-radius-sm);background:var(--qm-surface);',
	'color:var(--qm-text);font-size:12.5px;font-weight:650;cursor:pointer;transition:background-color .16s ease,border-color .16s ease}',
	'.qm-btn:hover{background:var(--qm-surface-2);border-color:var(--qm-border-strong)}',
	'.qm-btn-primary{background:var(--qm-accent);border-color:var(--qm-accent);color:var(--qm-on-accent)}',
	'.qm-btn-primary:hover{background:var(--qm-accent);filter:brightness(1.06)}',
	'.qm-btn-danger{background:var(--qm-danger);border-color:var(--qm-danger);color:#fff}',
	'.qm-btn[disabled]{opacity:.55;cursor:not-allowed}',

	'.qm-alert{display:flex;gap:8px;padding:10px 12px;border-radius:var(--qm-radius-sm);border:1px solid var(--qm-border);',
	'background:var(--qm-surface-2);color:var(--qm-text-soft);font-size:12px;line-height:1.55}',
	'.qm-alert.is-ok{background:var(--qm-ok-soft);border-color:var(--qm-ok-border);color:var(--qm-ok)}',
	'.qm-alert.is-warn{background:var(--qm-warn-soft);border-color:var(--qm-warn-border);color:var(--qm-warn)}',
	'.qm-alert.is-danger{background:var(--qm-danger-soft);border-color:var(--qm-danger-border);color:var(--qm-danger)}',

	'.qm-empty{padding:26px 14px;text-align:center;color:var(--qm-text-muted);font-size:12px}',
	'.qm-app .qm-error-banner{display:flex;gap:8px;align-items:flex-start;padding:10px 14px;border-radius:var(--qm-radius-sm);background:var(--qm-danger-soft);border:1px solid var(--qm-danger-border);color:var(--qm-danger);font-size:12.5px;line-height:1.55;margin-bottom:12px;word-break:break-word}',
	'.qm-app .qm-error-banner::before{content:"!";flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:50%;background:var(--qm-danger);color:#fff;font-weight:800;font-size:12px;margin-top:1px}',
	'.qm-app .qm-warn-banner{display:flex;gap:8px;align-items:flex-start;padding:10px 14px;border-radius:var(--qm-radius-sm);background:var(--qm-warn-soft);border:1px solid var(--qm-warn-border);color:var(--qm-warn);font-size:12.5px;line-height:1.55;margin-bottom:12px;word-break:break-word}',
	'.qm-app .qm-warn-banner::before{content:"!";flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:50%;background:var(--qm-warn);color:#fff;font-weight:800;font-size:12px;margin-top:1px}',
	'.qm-mono{font-family:var(--qm-font-mono);font-size:12px;line-height:1.55;white-space:pre-wrap;word-break:break-all}',
	'.qm-scroll{max-height:340px;overflow:auto;-webkit-overflow-scrolling:touch}',
	'.qm-table-wrap{width:100%;overflow-x:auto;-webkit-overflow-scrolling:touch}',
	'.qm-progress{height:6px;border-radius:999px;background:var(--qm-surface-3);overflow:hidden}',
	'.qm-progress>i{display:block;height:100%;border-radius:999px;background:var(--qm-accent);transition:width .4s ease}',
	'.qm-hide-sm{display:initial}.qm-only-sm{display:none}',
	/* 终端/日志等深色块：跟随主题，不做硬编码黑底 */
	'.qm-terminal{background:var(--qm-surface-3);color:var(--qm-text);border:1px solid var(--qm-border);',
	'border-radius:var(--qm-radius-sm);padding:12px 14px;font-family:var(--qm-font-mono);font-size:12px;overflow:auto}'
].join('');

/* ------------------------------------------------------------------ */
/* 4) 旧类适配层（历史视图的私有类名统一换肤）                            */
/* ------------------------------------------------------------------ */
/* 类名来源：全量扫描 controls.js + 8 个视图的 'class' 属性，按语义分组。 */

var CARD_CLASSES = [
	'mt-adv-card', 'mt-adv-topo-card', 'mt-control-card', 'mt-control-state-current', 'mt-diag-card',
	'mt-diag-topo-card', 'mt-info-card', 'mt-lock-cell-card', 'mt-locksum', 'mt-net-card',
	'mt-net-metric-card', 'mt-hardware-band', 'mt-hardware-head', 'mt-hardware-tools', 'mt-scan-panel',
	'mt-sys-topo-card', 'mt-system-card', 'mt-system-maint-tools', 'mt-system-maintenance',
	'mt-system-temp-box', 'mt-terminal-card', 'mt-ui-card', 'mtconn-card', 'mtconn-config-card',
	'mtconn-fact-card', 'mtconn-topo-card', 'qm-glass-card', 'qm-stat-card', 'qm-cc-card',
	'qm-address-card', 'qm-ip-box', 'qm-carrier-topo-box', 'qm-signal-dial-box', 'qm-traffic-chart-box',
	'qm-mini-item', 'qm-cc-metrics', 'mt-band-option',
	'qm-glass-panel', 'qm-cockpit-header', 'qm-wing-spectrum', 'qm-wing-session', 'qm-traffic-stage', 'qm-triad-card', 'qm-dock-tile', 'qm-telemetry-tile', 'qm-flow-card', 'qm-info-drawer'
];
/* Hero 容器类（带背景渐变的整块区域）与其内部元素类分开：
 * 背景/圆角只给容器，文字反色给容器的后代。 */
var HERO_CLASSES = [
	'qm-hero', 'mt-ui-hero', 'mt-system-hero', 'mtconn-hero', 'mt-diag-hero', 'mt-net-hero',
	'mt-sms-hero', 'mt-terminal-hero', 'mt-hardware-head'
];
var HERO_INNER_CLASSES = [
	'qm-hero-title', 'qm-hero-sub', 'qm-hero-meta', 'qm-hero-actions', 'mt-sms-hero-actions'
];
var TITLE_CLASSES = [
	'mt-card-title', 'mt-diag-title', 'mt-net-title', 'mt-ssb-serving-title', 'mt-system-title',
	'mtconn-sec-title', 'mtconn-title', 'mtconn-topo-title', 'qm-card-title', 'qm-hero-title'
];
var SUB_CLASSES = [
	'mt-diag-sub', 'mt-net-sub', 'mt-system-sub', 'mtconn-sec-sub', 'mtconn-sub', 'mtconn-topo-sub',
	'qm-card-sub', 'qm-hero-sub', 'qm-stat-sub', 'mt-control-desc', 'mt-net-kicker', 'mt-system-kicker'
];
var BADGE_CLASSES = [
	'mt-diag-badge', 'mt-net-badge', 'mt-sms-count-badge', 'mtconn-badge', 'qm-badge', 'qm-cc-badge',
	'qm-pill-tag', 'qm-status-badge', 'mt-cell-role', 'mt-locksum-chip'
];
var GRID_CLASSES = [
	'mt-control-grid', 'mt-info-grid-all', 'mt-lock-cell-grid', 'mt-net-grid', 'mt-system-grid',
	'mtconn-address-grid', 'mtconn-session-grid', 'qm-mini-grid',
	/* 视图内原本写死的 4 列 / 3 列栅格，统一交给自适应网格 */
	'mt-net-metrics', 'mtconn-facts', 'qm-grid-2', 'qm-grid-3', 'qm-shortcuts', 'qm-traffic-layout',
	'mt-hardware-bands', 'mt-system-thermal-form',
	'qm-cockpit-stage', 'qm-triad-grid', 'qm-command-dock', 'qm-flow-metrics', 'qm-telemetry-grid'
];
var ROW_CLASSES = [
	'mt-info-row', 'mt-net-row', 'mt-system-row', 'mtconn-kv-row', 'qm-ip-row', 'qm-list-row',
	'mt-control-state', 'mtconn-dial-item', 'mt-sms-contact', 'qm-kv-item'
];
var KEY_CLASSES = [
	'mt-info-key', 'mt-modem-bar-label', 'mt-net-metric-label', 'mt-sbar-label', 'mtconn-dial-key',
	'mtconn-fact-label', 'mtconn-kv-label', 'qm-mini-label', 'qm-stat-label', 'mt-locksum-label'
];
/* 仅"旧视图里本就右对齐的数值"参与统一右对齐；
 * 新组件的数值（qm-stat-val / qm-mini-val）与仪表数值保持各自视图的对齐方式。 */
var VAL_CLASSES = [
	'mt-info-val', 'mt-system-temp-val', 'mtconn-dial-val', 'mtconn-fact-val', 'mtconn-kv-val',
	'qm-ip-val', 'mt-sbar-value'
];
var BTN_CLASSES = [
	'mt-diag-back-btn', 'mt-diag-save-btn', 'mt-sms-btn', 'mt-sys-btn', 'mtconn-btn', 'qm-refresh-btn'
];
var MONO_CLASSES = [ 'mt-hardware-raw', 'mt-scan-raw', 'mt-system-raw', 'mtconn-term-log' ];

function sel(list) {
	return list.map(function(c) { return '.qm-app .' + c; }).join(',');
}

/* 带后缀（伪类 / 后代）的选择器必须逐类展开：
 * 若写成 sel(list) + ' svg{…}'，逗号列表里只有最后一项会带上 svg，
 * 前面几项会变成裸选择器直接命中元素自身（历史上曾把标题压成 18px 宽）。 */
function selDesc(list, suffix) {
	return list.map(function(c) { return '.qm-app .' + c + suffix; }).join(',');
}

var CSS_LEGACY = [
	/* 卡片容器：统一白色毛玻璃质感 */
	sel(CARD_CLASSES) + '{background:var(--qm-glass);backdrop-filter:var(--qm-glass-blur);-webkit-backdrop-filter:var(--qm-glass-blur);',
	'border:1px solid var(--qm-glass-border);border-radius:var(--qm-radius);box-shadow:var(--qm-shadow);color:var(--qm-text);',
	'transition:box-shadow .24s cubic-bezier(.2,.8,.4,1),border-color .24s ease,transform .24s cubic-bezier(.2,.8,.4,1)}',
	selDesc(CARD_CLASSES, ':hover') + '{box-shadow:var(--qm-shadow-md);border-color:var(--qm-glass-border-strong);transform:translateY(-2px)}',
	sel(CARD_CLASSES.filter(function(c){return /mini-item|ip-row|cc-card|stat-card/.test(c);})) + '{background:var(--qm-glass-inner);border:1px solid var(--qm-glass-inner-border);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}',

	/* 标题 / 副标题：nowrap 防止 flex 收缩把中文标题压成竖排 */
	sel(TITLE_CLASSES) + '{display:flex;align-items:center;gap:8px;min-width:0;font-size:14px;',
	'font-weight:700;color:var(--qm-text);line-height:1.35;white-space:nowrap;',
	'overflow:hidden;text-overflow:ellipsis;background-image:none!important;',
	'-webkit-text-fill-color:currentColor!important}',
	selDesc(TITLE_CLASSES, ' svg') + '{width:18px;height:18px;flex:0 0 auto;stroke:var(--qm-accent)}',
	sel(SUB_CLASSES) + '{color:var(--qm-text-muted);font-size:11.5px;line-height:1.5}',

	/* 卡片头：左侧文案区可伸缩，右侧徽章不被压缩 */
	'.qm-app .qm-card-head,.qm-app [class*="-card-head"],.qm-app [class*="-head"]>*{min-width:0}',
	'.qm-app .qm-card-head>*:first-child,.qm-app [class*="-card-head"]>*:first-child{flex:1 1 auto}',

	/* 历史视图用 background-clip:text 做的"渐变文字"，在任意主题下都可能
	 * 变成透明字（渐变令牌随主题变化）。统一还原为纯色文字。 */
	'.qm-app [class*="-val"],.qm-app [class*="-value"],.qm-app [class*="-label"],',
	'.qm-app [class*="-kicker"]{background-image:none!important;-webkit-text-fill-color:currentColor!important}',

	/* 徽章 */
	sel(BADGE_CLASSES) + '{display:inline-flex;align-items:center;gap:5px;max-width:100%;padding:3px 9px;',
	'border:1px solid var(--qm-border);border-radius:999px;background:var(--qm-surface-2);',
	'color:var(--qm-text-soft);font-size:11px;font-weight:650;line-height:1.5;',
	'white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',

	/* 栅格：统一为自适应网格（原固定 2 列在窄屏会挤） */
	sel(GRID_CLASSES) + '{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr))}',
	'.qm-app .mt-hardware-caps{display:flex;flex-wrap:wrap}',
	'.qm-app .mt-net-row.mt-net-row-block{display:block}',
	'.qm-app .mt-net-row-block>span:first-child{display:block;margin-bottom:8px}',
	'.qm-app .mt-locksum{min-width:0;width:100%;padding:10px;box-sizing:border-box}',
	'.qm-app .mt-locksum-group{display:flex;flex-direction:column;align-items:flex-start;gap:6px;padding:6px 0}',
	'.qm-app .mt-locksum-chips{display:flex;flex-wrap:wrap;gap:5px;min-width:0;max-width:100%}',
	'.qm-app .mt-locksum-chip{flex:0 0 auto;padding:2px 7px;min-width:26px;box-shadow:none}',

	/* 键值行 */
	sel(ROW_CLASSES) + '{display:flex;align-items:baseline;justify-content:space-between;gap:12px;',
	'border-bottom:1px solid var(--qm-border-soft);font-size:12.5px}',
	selDesc(ROW_CLASSES, ':last-child') + '{border-bottom:0}',
	sel(KEY_CLASSES) + '{color:var(--qm-text-muted);font-size:11.5px}',
	sel(VAL_CLASSES) + '{font-weight:650;text-align:right;word-break:break-word;font-variant-numeric:tabular-nums}',

	/* 按钮：统一触摸目标与圆角 */
	sel(BTN_CLASSES) + '{display:inline-flex;align-items:center;justify-content:center;gap:6px;',
	'min-height:36px;padding:7px 14px;border:1px solid var(--qm-border);border-radius:var(--qm-radius-sm);',
	'background:var(--qm-surface);color:var(--qm-text);font-size:12.5px;font-weight:650;cursor:pointer;',
	'transition:background-color .16s ease,border-color .16s ease,filter .16s ease}',
	selDesc(BTN_CLASSES, ':hover') + '{background:var(--qm-surface-2);border-color:var(--qm-border-strong)}',
	'.qm-app .mtconn-btn-primary,.qm-app .mt-sys-btn-primary,.qm-app .mt-sms-btn-primary',
	'{background:var(--qm-accent);border-color:var(--qm-accent);color:var(--qm-on-accent)}',
	'.qm-app .mtconn-btn-danger,.qm-app .mt-sys-btn-danger',
	'{background:var(--qm-danger-soft);border-color:var(--qm-danger-border);color:var(--qm-danger)}',
	sel(BTN_CLASSES.filter(function(c) { return /primary|save/.test(c); })) +
		'{background:var(--qm-accent);border-color:var(--qm-accent);color:var(--qm-on-accent)}',
	/* 等宽输出块 */
	sel(MONO_CLASSES) + '{font-family:var(--qm-font-mono);font-size:12px;line-height:1.55;',
	'white-space:pre-wrap;word-break:break-all;background:var(--qm-surface-2);color:var(--qm-text);',
	'border:1px solid var(--qm-border-soft);border-radius:var(--qm-radius-sm);padding:10px 12px}',

	/* Hero：白色毛玻璃高阶主横幅 */
	sel(HERO_CLASSES) + '{background:var(--qm-surface-gradient)!important;backdrop-filter:var(--qm-glass-blur)!important;-webkit-backdrop-filter:var(--qm-glass-blur)!important;',
	'border:1px solid var(--qm-glass-border-strong)!important;border-radius:20px!important;box-shadow:var(--qm-shadow-md)!important;color:var(--qm-text)!important;position:relative;overflow:hidden}',
	selDesc(HERO_CLASSES, ' .qm-hero-title') + '{background:var(--qm-hero-gradient)!important;-webkit-background-clip:text!important;-webkit-text-fill-color:transparent!important}',
	selDesc(HERO_CLASSES, ' .qm-hero-sub') + '{color:var(--qm-text-muted)!important}',
	selDesc(HERO_CLASSES, ' [class*="badge"]') + ',' + selDesc(HERO_CLASSES, ' [class*="-dot"]') +
		'{background:var(--qm-glass-inner)!important;border-color:var(--qm-glass-inner-border)!important}',
	selDesc(HERO_CLASSES, ' button') + ',' + selDesc(HERO_CLASSES, ' a.btn') +
		'{background:var(--qm-glass)!important;color:var(--qm-text)!important;border-color:var(--qm-glass-border)!important}',
	selDesc(HERO_CLASSES, ' button:hover') + ',' + selDesc(HERO_CLASSES, ' a.btn:hover') +
		'{background:var(--qm-surface)!important;box-shadow:var(--qm-shadow-md)!important}',
	'.qm-app .mt-system-hero .mt-system-temp-box{background:var(--qm-glass-inner);border-color:var(--qm-glass-inner-border);box-shadow:none}',
	'.qm-app .qm-hero-op,.qm-app .qm-hero .qm-pill-tag,.qm-app .mtconn-hero .mtconn-state',
	'{background:var(--qm-glass-inner)!important;border-color:var(--qm-glass-inner-border)!important}',

	/* 进度条 / 条形图轨道 */
	'.qm-app .qm-mini-bar,.qm-app .mt-sbar-track,.qm-app .mt-sbar{background:var(--qm-surface-3);border-radius:999px;overflow:hidden}',
	'.qm-app .mt-sbar-fill{background:var(--qm-accent)}',
	'.qm-app .qm-mini-item{display:flex;flex-direction:column;gap:4px}',

	/* 表单（LuCI cbi）：输入控件跟随主题，宽屏保持 LuCI 默认布局 */
	'.qm-app .cbi-input-text,.qm-app .cbi-input-select,.qm-app .cbi-input-textarea,',
	'.qm-app input[type="text"],.qm-app input[type="password"],.qm-app select,.qm-app textarea',
	'{background:var(--qm-surface);color:var(--qm-text);border:1px solid var(--qm-border);',
	'border-radius:var(--qm-radius-xs);padding:6px 9px;max-width:100%;min-width:0;box-sizing:border-box}',
	'.qm-app .mt-control-row{grid-template-columns:minmax(0,120px) minmax(0,1fr)}',
	'.qm-app .mt-control-row>*,.qm-app .cbi-value>*,.qm-app .cbi-value-field>*,.qm-app .mt-sms-compose-row>*{min-width:0;max-width:100%}',
	'.qm-app .mtconn-config-card .cbi-value,.qm-app .mt-diag-card .cbi-value{grid-template-columns:minmax(0,160px) minmax(0,1fr);gap:12px}',
	'.qm-app .mtconn-config-card .cbi-value-title,.qm-app .mt-diag-card .cbi-value-title{float:none;width:auto;padding:0;text-align:left}',
	'.qm-app .mtconn-config-card .cbi-value-field,.qm-app .mt-diag-card .cbi-value-field{margin:0;padding:0;min-width:0;width:100%}',
	'.qm-app .mtconn-address-grid{grid-template-columns:1fr}',
	'.qm-app .mtconn-inbound-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:14px;padding-top:14px}',
	'.qm-app .qm-ip-val,.qm-app .mtconn-kv-val,.qm-app .mt-system-row strong,.qm-app .mt-net-row strong,.qm-app .qm-list-row strong',
	'{min-width:0;overflow-wrap:anywhere;word-break:normal}',
	'.qm-app .qm-list-row>span:first-child,.qm-app .mt-net-row>span:first-child,.qm-app .mt-system-row>span:first-child{flex:0 1 45%;min-width:0}',
	'.qm-app .mt-hardware-head h2{background:none;-webkit-text-fill-color:currentColor;color:var(--qm-text)}',
	'.qm-app .cbi-button:focus,.qm-app .btn:focus{outline:2px solid var(--qm-accent);outline-offset:2px}',
	/* 分区标题（设置/高级/网络等表单页） */
	'.qm-app .mt-control-section{margin-top:18px}',
	'.qm-app .mt-control-section-head h3{font-size:16px;font-weight:750}',
	'.qm-app .mt-control-note{background:var(--qm-warn-soft);border:1px solid var(--qm-warn-border);',
	'color:var(--qm-warn);border-radius:var(--qm-radius-xs);padding:10px 12px;font-size:11.5px;line-height:1.5}',
	'.qm-app .mt-modem-bar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;',
	'background:var(--qm-surface);border:1px solid var(--qm-border);border-radius:var(--qm-radius-sm);padding:10px 14px}',

	/* SVG 内联颜色统一令牌化：CSS 属性选择器按原色值命中，
	 * presentation attribute 优先级低于 CSS，因此可直接覆盖（无需改 JS 里的 SVG 字符串） */
	'.qm-app [stroke="#0072f5"],.qm-app [stroke="#2563eb"],.qm-app [stroke="#1264d8"],',
	'.qm-app [stroke="#176bc1"],.qm-app [stroke="#1a85ff"],.qm-app [stroke="#1d4ed8"],',
	'.qm-app [stroke="#087eae"],.qm-app [stroke="#07988e"]{stroke:var(--qm-accent)}',
	'.qm-app [fill="#0072f5"],.qm-app [fill="#2563eb"],.qm-app [fill="#1264d8"],',
	'.qm-app [fill="#1d4ed8"],.qm-app [fill="#07988e"]{fill:var(--qm-accent)}',
	'.qm-app [stop-color="#0072f5"],.qm-app [stop-color="#2563eb"]{stop-color:var(--qm-accent)}',
	'.qm-app [stroke="#60a5fa"],.qm-app [stroke="#38bdf8"],.qm-app [stroke="#bfdbfe"]{stroke:var(--qm-accent-2)}',
	'.qm-app [fill="#60a5fa"],.qm-app [fill="#38bdf8"]{fill:var(--qm-accent-2)}',
	'.qm-app [stroke="#10b981"],.qm-app [stroke="#059669"]{stroke:var(--qm-ok)}',
	'.qm-app [fill="#10b981"],.qm-app [fill="#059669"]{fill:var(--qm-ok)}',
	'.qm-app [stop-color="#10b981"]{stop-color:var(--qm-ok)}',
	'.qm-app [stop-color="#f59e0b"]{stop-color:var(--qm-warn)}',
	'.qm-app [stop-color="#ef4444"]{stop-color:var(--qm-danger)}',
	'.qm-app [stop-color="#94a3b8"],.qm-app [stop-color="#64748b"]{stop-color:var(--qm-text-muted)}',
	'.qm-app [stop-color="#0ea5e9"]{stop-color:var(--qm-accent-2)}',
	'.qm-app [stroke="#f59e0b"]{stroke:var(--qm-warn)}.qm-app [fill="#f59e0b"]{fill:var(--qm-warn)}',
	'.qm-app [stroke="#ef4444"],.qm-app [stroke="#dc2626"],.qm-app [stroke="#b91c1c"]{stroke:var(--qm-danger)}',
	'.qm-app [fill="#ef4444"],.qm-app [fill="#dc2626"],.qm-app [fill="#b91c1c"]{fill:var(--qm-danger)}',
	'.qm-app [stroke="#0f172a"],.qm-app [stroke="#1e293b"],.qm-app [stroke="#334155"]{stroke:var(--qm-text)}',
	'.qm-app [fill="#0f172a"],.qm-app [fill="#1e293b"],.qm-app [fill="#334155"],',
	'.qm-app [fill="#475569"]{fill:var(--qm-text)}',
	'.qm-app [stroke="#64748b"],.qm-app [stroke="#94a3b8"],.qm-app [stroke="#cbd5e1"]{stroke:var(--qm-text-muted)}',
	'.qm-app [fill="#64748b"],.qm-app [fill="#94a3b8"]{fill:var(--qm-text-muted)}',
	'.qm-app [stroke="#e2e8f0"],.qm-app [stroke="#cbd5e1"],.qm-app [stroke="#226"],',
	'.qm-app [stroke="rgba(226,232,240,0.8)"]{stroke:var(--qm-border)}',
	'.qm-app [fill="#f1f5f9"],.qm-app [fill="#f8fafc"],.qm-app [fill="#e2e8f0"],',
	'.qm-app [fill="rgba(241,245,249,0.85)"],.qm-app [fill="rgba(241,245,249,0.9)"]{fill:var(--qm-surface-2)}',
	'.qm-app [fill="#fff"],.qm-app [fill="#ffffff"]{fill:var(--qm-surface)}'
].join('');

/* ------------------------------------------------------------------ */
/* 4.5) 首屏入场动画                                                  */
/* ------------------------------------------------------------------ */
/* 只由视图根节点上的 .qm-enter 触发（首次渲染加类，轮询重绘不加），
 * 尊重 prefers-reduced-motion（见 CSS_RESPONSIVE）。 */
function selEnter(list) {
	return list.map(function(c) { return '.qm-enter .' + c; }).join(',');
}

var CSS_ENTER = [
	'@keyframes qmFadeUp{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}',
	selEnter(CARD_CLASSES) + '{animation:qmFadeUp .42s cubic-bezier(.2,.8,.4,1) backwards}',
	selEnter(HERO_CLASSES) + '{animation:qmFadeUp .5s cubic-bezier(.2,.8,.4,1) backwards}',
	'.qm-enter .qm-shortcut-item,.qm-enter .qm-shortcuts>a{animation:qmFadeUp .42s cubic-bezier(.2,.8,.4,1) backwards}',
	'.qm-enter .qm-topology-node{animation:qmFadeUp .42s cubic-bezier(.2,.8,.4,1) backwards}'
].join('');

/* ------------------------------------------------------------------ */
/* 5) 响应式                                                            */
/* ------------------------------------------------------------------ */

var CSS_RESPONSIVE = [
	/* ≥1280：宽屏给更密的栅格 */
	'@media (min-width:1280px){.qm-app{--qm-gap:18px}}',

	/* ≤1024：卡片最小宽度下调，Hero 收紧 */
	'@media (max-width:1024px){',
	'.qm-app{--qm-gap:14px}',
	sel(GRID_CLASSES) + '{grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr))}',
	sel(HERO_CLASSES) + '{padding:18px 20px;border-radius:16px}',
	'.qm-app .qm-shell,' + sel(['mt-ui-page', 'mtconn-page', 'mt-diag-page']) + '{padding-bottom:18px}',
	'}',

	/* ≤820：平板/竖屏 —— 卡片单列或双列、表单堆叠、表格可横滑 */
	'@media (max-width:820px){',
	'.qm-app{--qm-gap:12px;--qm-radius:12px}',
	'.qm-app .qm-grid,.qm-app .qm-grid-2,.qm-app .qm-grid-3,' + sel(GRID_CLASSES) +
		'{grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr))}',
	sel(HERO_CLASSES) + '{flex-direction:column;align-items:flex-start;gap:14px;padding:18px}',
	selDesc(HERO_CLASSES, ' [class*="actions"]') + '{width:100%;flex-wrap:wrap}',
	sel(CARD_CLASSES) + '{padding:14px 15px}',
	'.qm-app .mt-control-grid,.qm-app .mt-system-grid,.qm-app .mt-net-grid,',
	'.qm-app .mt-hardware-bands,.qm-app .mt-system-thermal-form{grid-template-columns:1fr}',
	/* 4 列指标条 → 2 列 */
	'.qm-app .mt-net-metrics,.qm-app .mtconn-facts{grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr))}',
	/* SMS 双栏（联系人 + 会话）改为单栏堆叠 */
	'.qm-app .mt-sms-shell{grid-template-columns:1fr;min-height:0}',
	'.qm-app .mt-sms-sidebar{max-height:240px;overflow:auto}',
	/* 表单行：标题与控件上下堆叠（含视图内自定义的两列表单行） */
	'.qm-app .mt-control-row,.qm-app .mt-sms-settings-row{grid-template-columns:1fr;gap:6px}',
	'.qm-app .mtconn-config-card .cbi-value,.qm-app .mt-diag-card .cbi-value{grid-template-columns:1fr;gap:6px}',
	'.qm-app .mtconn-config-card .cbi-input-text,.qm-app .mtconn-config-card select,',
	'.qm-app .mt-diag-card .cbi-input-text,.qm-app .mt-diag-card select{max-width:100%}',
	/* LuCI cbi 表单：标题与控件由左右分栏改为上下堆叠 */
	'.qm-app .cbi-value{display:block;width:100%}',
	'.qm-app .cbi-value-title,.qm-app .cbi-value-field{display:block;width:100%;float:none;padding:0 0 6px}',
	'.qm-app .cbi-section-table-row,.qm-app .cbi-section-table-cell{display:block}',
	'.qm-app .cbi-input-text,.qm-app .cbi-input-select,.qm-app select,.qm-app textarea,',
	'.qm-app input[type="text"],.qm-app input[type="password"]{width:100%;min-height:38px}',
	'.qm-app .btn,.qm-app .cbi-button{min-height:38px}',
	'.qm-app table{display:block;width:100%;overflow-x:auto}',
	'.qm-hide-sm{display:none}.qm-only-sm{display:initial}',
	'}',

	/* ≤560：手机 —— 全部单列，触摸优先 */
	'@media (max-width:560px){',
	'.qm-app{--qm-gap:10px;--qm-radius:12px;--qm-maxw:100%}',
	'.qm-app .qm-grid,.qm-app .qm-grid-2,.qm-app .qm-grid-3,' + sel(GRID_CLASSES) + '{grid-template-columns:1fr}',
	sel(CARD_CLASSES) + '{padding:13px 14px;border-radius:12px}',
	'.qm-app .qm-card-head,' + sel(ROW_CLASSES) + '{gap:8px}',
	sel(HERO_CLASSES) + '{padding:16px;border-radius:14px}',
	'.qm-app .qm-stat-val{font-size:18px}',
	'.qm-app .qm-btn,' + sel(BTN_CLASSES) + '{width:100%;min-height:42px}',
	'.qm-app .qm-scroll{max-height:280px}',
	'.qm-app .mt-sms-shell{grid-template-columns:1fr!important}',
	'.qm-app .mt-sms-sidebar,.qm-app .mt-sms-contacts-scroll{max-height:220px}',
	'.qm-app [class*="-hero"] [class*="-title"]{font-size:18px}',
	'.qm-app .qm-kv-val,' + sel(VAL_CLASSES) + '{text-align:right}',
	'}',

	/* 无障碍：尊重"减少动态效果" */
	'@media (prefers-reduced-motion:reduce){.qm-app *{animation-duration:.001ms!important;',
	'animation-iteration-count:1!important;transition-duration:.001ms!important}',
	'.qm-app .qm-topology-link::before,.qm-app .qm-topology-link::after{animation:none!important}}'
].join('');

/* QModem 主标签：SVG 随文字着色，保持 LuCI 原生点击与选中状态。 */
var CSS_NAV_TABS = [
  '.qm-app #tabmenu a.qm-tab-link{display:inline-flex;align-items:center;gap:7px;white-space:nowrap;text-decoration:none;transition:color .18s ease,background-color .18s ease}',
  '.qm-app #tabmenu a.qm-tab-link .qm-tab-icon{display:block;width:16px;height:16px;flex:none;opacity:.86;pointer-events:none}',
  '.qm-app #tabmenu a.qm-tab-link:hover .qm-tab-icon,.qm-app #tabmenu li.active a.qm-tab-link .qm-tab-icon{opacity:1}',
  '.qm-app #tabmenu a.qm-tab-link:hover{background:var(--qm-accent-soft);border-radius:8px;text-decoration:none}',
  '@media(max-width:680px){.qm-app #tabmenu{overflow-x:auto;overflow-y:hidden;-webkit-overflow-scrolling:touch}.qm-app #tabmenu ul.tabs{display:flex;flex-wrap:nowrap;min-width:max-content}.qm-app #tabmenu a.qm-tab-link{gap:6px;min-height:40px}}'
].join('');

/* 显式重置主题给 h2 加的缩进/伪元素，图标与文字只保留一个固定间距。 */
var CSS_PAGE_TITLES = [
	'.qm-app h2.qm-page-title{display:flex;align-items:center;gap:10px;min-width:0;max-width:100%;',
	'margin:0 0 6px!important;padding:0!important;border:0!important;text-indent:0!important;',
	'font-size:24px!important;font-weight:800;line-height:1.35;letter-spacing:-.02em;',
	'white-space:normal;overflow:visible;text-overflow:clip;background:none!important;',
	'-webkit-text-fill-color:currentColor!important}',
	'.qm-app h2.qm-page-title::before,.qm-app h2.qm-page-title::after{content:none!important;display:none!important}',
	'.qm-app h2.qm-page-title>.qm-page-title-icon{display:block;width:24px;height:24px;flex:0 0 24px;',
	'margin:0!important;padding:0!important;stroke:currentColor;pointer-events:none}',
	'.qm-app .qm-page-title-text{min-width:0;overflow-wrap:anywhere}',
	'.qm-app .qm-page-title-text img{display:inline-block;vertical-align:middle;margin:0 8px 0 0}',
	'@media(max-width:560px){.qm-app h2.qm-page-title{font-size:21px!important;gap:8px}',
	'.qm-app h2.qm-page-title>.qm-page-title-icon{width:22px;height:22px;flex-basis:22px}}'
].join('');

/* Keep all LuCI navigation outside the modem color overrides. */
var CSS_LUCI = [
	'body.qm-app #view{',
	'--qm-accent:var(--fm-accent,var(--primary-color,#2f7fe0));--qm-accent-2:var(--fm-accent-strong,var(--qm-accent));',
	'--qm-accent-3:var(--qm-accent);--qm-accent-gradient:linear-gradient(115deg,var(--qm-accent),var(--qm-accent-2));',
	'--mt5700-accent:var(--qm-accent);--mt5700-text:var(--qm-text);--mt5700-text-secondary:var(--qm-text-muted);',
	'--mt5700-text-muted:var(--qm-text-muted);--mt5700-card-bg:var(--qm-glass);--mt5700-card-bg-hover:var(--qm-surface);',
	'--mt5700-border:var(--qm-border);--mt5700-glass:var(--qm-glass-blur)}',
	'body.qm-app.qm-furina #view{',
	'--qm-text:var(--fm-text,inherit);--qm-text-muted:var(--fm-text-2,currentColor);',
	'--qm-glass:var(--fm-glass,var(--fm-card));--qm-surface:var(--fm-card-solid);--qm-surface-2:var(--fm-card);',
	'--qm-surface-3:var(--fm-card-2);--qm-border:var(--fm-border);--qm-border-soft:var(--fm-card-edge);',
	'--qm-primary:var(--qm-accent);--qm-glass-bg:var(--qm-glass);--qm-glass-border:var(--fm-border);--qm-glass-shadow:var(--fm-shadow);--qm-glass-blur:var(--qm-native-blur,none);',
	'--qm-hero-gradient:var(--qm-accent-gradient);--qm-accent-soft:var(--fm-accent-t)}',
	'.qm-app #view .mt-hardware-head h2{color:var(--qm-text)!important;-webkit-text-fill-color:currentColor!important}',
	'.qm-app #view .mt-hardware-head .qm-page-title-icon{color:var(--qm-accent)}',
	'.qm-app #view .qm-ambient-orb,.qm-app #view [class*="bg-glow"],.qm-app #view .mt5700-app::before{display:none!important}'
].join('');

/* Bootstrap: use native LuCI colors without changing the navigation or other apps. */
var CSS_BOOTSTRAP = [
	'body.qm-app.qm-bootstrap #view{',
	'--qm-accent:var(--primary-color-high);--qm-accent-2:var(--primary-color-medium);',
	'--qm-primary:var(--qm-accent);--qm-accent-gradient:var(--qm-accent);--qm-on-accent:var(--on-primary-color);',
	'--qm-ok:var(--success-color-high);--qm-danger:var(--error-color-high);--qm-warn:var(--warn-color-high);',
	'--qm-text:var(--text-color-high);--qm-text-soft:var(--text-color-medium);--qm-text-muted:var(--text-color-medium);',
	'--qm-surface:var(--background-color-high);--qm-surface-2:var(--background-color-medium);--qm-surface-3:var(--background-color-low);',
	'--qm-border:var(--border-color-medium);--qm-border-soft:var(--border-color-low);--qm-border-strong:var(--border-color-high);',
	'--qm-glass:var(--qm-surface);--qm-glass-bg:var(--qm-surface);--qm-glass-border:var(--qm-border);',
	'--qm-glass-inner:var(--qm-surface-2);--qm-glass-inner-border:var(--qm-border-soft);--qm-glass-blur:none;',
	'--qm-hero-gradient:var(--qm-surface);--qm-on-hero:var(--qm-text);--qm-surface-gradient:var(--qm-surface);',
	'--qm-shadow:none;--qm-shadow-md:none;--qm-shadow-lg:none;--qm-glass-shadow:none;',
	'--qm-radius:4px;--qm-radius-sm:4px;--qm-radius-xs:3px;--mt5700-card-bg-hover:var(--qm-surface-2);',
	'--qm-accent-soft:color-mix(in srgb,var(--qm-accent) 10%,var(--qm-surface));',
	'--qm-accent-border:color-mix(in srgb,var(--qm-accent) 35%,var(--qm-surface));color:var(--qm-text)}',
	'.qm-bootstrap #view :is(.mt-hardware,.mt-net,.mt-system,.mt-sms,.mt-terminal,.mt5700-page,.mtconn-page){font-family:inherit}',
	'.qm-bootstrap #view :is(.qm-card,.mt-adv-card,.mt-control-card,.mt-ui-card,.mt-net-card,.mt-system-card,.mt-diag-card,',
	'.mtconn-card,.mt-info-card,.mt5700-card,.mt5700-hero-card,.mt-ui-hero,.mt-terminal-hero,.mtconn-hero,.mt-net-hero,',
	'.mt-system-hero,.mt-sms-hero,.mt-adv-hero,.mt-diag-hero,.qm-topology-node){',
	'background:var(--qm-surface)!important;color:var(--qm-text)!important;border:1px solid var(--qm-border)!important;',
	'border-radius:4px!important;box-shadow:none!important;backdrop-filter:none!important;transform:none!important}',
	'.qm-bootstrap #view h2.qm-page-title{font-size:20px!important;font-weight:600!important;color:var(--qm-text)!important}',
	'.qm-bootstrap #view .qm-page-title-icon{color:var(--qm-accent)}',
	'.qm-bootstrap #view :is(.mt-terminal-hero,.mtconn-hero,.mt-net-hero,.mt-system-hero,.mt-sms-hero,.mt-adv-hero,.mt-diag-hero) :is(p,.mt-diag-sub){',
	'color:var(--qm-text-muted)!important;-webkit-text-fill-color:currentColor!important}',
	'.qm-bootstrap #view :is(.qm-topology-number,.qm-btn,.mt5700-btn,.mt-control-btn,.cbi-button,select,textarea,input[type=text],input[type=number]){',
	'border-radius:3px!important;box-shadow:none!important}',
	'.qm-bootstrap #view :is(.qm-topology-number,.qm-btn-primary,.mt-adv-btn-primary,.mt-sms-btn-primary,.mt-sys-btn-primary,',
	'.mt5700-btn-primary,.mtconn-btn-primary,.cbi-button-apply,.cbi-button-action){',
	'background:var(--qm-accent)!important;color:var(--on-primary-color)!important;border-color:var(--qm-accent)!important}',
	'.qm-bootstrap #view button:not(:disabled):is(.qm-btn-primary,.mt-adv-btn-primary,.mt-sms-btn-primary,.mt-sys-btn-primary,',
	'.mt5700-btn-primary,.mtconn-btn-primary,.cbi-button-apply,.cbi-button-action):hover{background:var(--primary-color-medium)!important}'
].join('');

/* Shared LuCI surfaces. Leave alerts, terminal output and signal colors intact. */
var PAGE_HEADERS = HERO_CLASSES.concat(['mt5700-hero-card', 'mt-hero-card']);
var PAGE_CARDS = CARD_CLASSES.filter(function(name) {
	return ['mt-band-option', 'mt-scan-panel', 'mt-control-state-current'].indexOf(name) < 0;
}).concat(PAGE_HEADERS, ['mt-card', 'mt5700-card', 'mt5700-sms-layout', 'qm-card']);
var CSS_SURFACES = [
	'body.qm-app #view{--qm-panel:var(--qm-native-bg,var(--fm-liquid-card,var(--background-color-high,var(--qm-glass))));',
	'--qm-panel-radius:var(--qm-native-radius,var(--fm-radius,var(--qm-radius)));--qm-panel-shadow:var(--qm-native-shadow,none);',
	'--qm-on-hero:var(--qm-text);--qm-hero-gradient:var(--qm-panel);--qm-text-soft:var(--fm-text-2,var(--text-color-medium,var(--qm-text-muted)))}',
	'body.qm-app #view :is(.' + PAGE_CARDS.join(',.') + '){',
	'min-width:0;transition:none!important;background:var(--qm-panel)!important;border:var(--qm-native-border,1px solid var(--qm-border))!important;',
	'border-radius:var(--qm-panel-radius)!important;box-shadow:var(--qm-panel-shadow)!important;',
	'color:var(--qm-text)!important;backdrop-filter:var(--qm-native-blur,none)!important;',
	'-webkit-backdrop-filter:var(--qm-native-blur,none)!important;transform:none!important}',
	'body.qm-app #view :is(.' + PAGE_HEADERS.join(',.') + ')::before{content:none!important}',
	'body.qm-app #view :is(.' + PAGE_HEADERS.join(',.') + ') :is(h2,.qm-page-title-text,.qm-term-title,.mt-diag-title,.mtconn-title){',
	'color:var(--qm-text)!important;-webkit-text-fill-color:currentColor!important;background:none!important;text-shadow:none!important}',
	'body.qm-app #view :is(.' + PAGE_HEADERS.join(',.') + ') :is(p,[class$="-sub"],[class$="-kicker"],[class$="-eyebrow"]){',
	'color:var(--qm-text-muted)!important;-webkit-text-fill-color:currentColor!important;text-shadow:none!important}',
	'body.qm-app #view :is(.qm-page-title-icon,.mt-card-title svg){color:var(--qm-accent)!important;stroke:currentColor!important}',
	'body.qm-app #view :is(.mt-net-badge,.mtconn-badge,.mt-diag-badge):not(.off){background:var(--qm-surface-2)!important;color:var(--qm-text)!important;border-color:var(--qm-border)!important}',
	'body.qm-app #view .mt-net-badge.off{color:var(--qm-danger)!important;background:var(--qm-danger-soft)!important}',
	'body.qm-app #view :is(.btn,.qm-btn,.mt5700-btn,.mtconn-btn,.mt-sys-btn,.mt-sms-btn){',
	'border-radius:var(--fm-radius-sm,var(--qm-radius-xs))!important;box-shadow:none!important;font-family:inherit}',
	'body.qm-app #view :is(.cbi-button-apply,.cbi-button-action,.qm-btn-primary,.mt5700-btn-primary,.mtconn-btn-primary,.mt-sys-btn-primary,.mt-sms-btn-primary):not(.cbi-button-negative):not(.cbi-button-remove){',
	'background:var(--qm-accent)!important;color:var(--fm-card-solid,var(--qm-on-accent))!important;border-color:var(--qm-accent)!important}',
	'body.qm-app #view :is(.cbi-button-apply,.cbi-button-action,.qm-btn-primary):enabled:hover{filter:brightness(.92)}'
].join('');

/* Keep nested groups flat and use the same text colors as LuCI. */
var CSS_DETAILS = [
	'body.qm-app #view{--qm-field:var(--fm-card-solid,var(--background-color-high,var(--qm-surface)));',
	'--qm-tint:color-mix(in srgb,var(--qm-accent) 15%,var(--qm-field));',
	'--qm-muted:color-mix(in srgb,var(--qm-text) 75%,var(--qm-field));',
	'--mt5700-text-secondary:var(--qm-muted);--mt5700-text-muted:var(--qm-muted);',
	'--mt5700-subtle-bg:var(--qm-surface-2);--mt5700-border-subtle:var(--qm-border);--qm-text-muted:var(--qm-muted)}',
	'body.qm-app #view :is(.mt-net-card,.mt-adv-card,.mt-system-card,.mtconn-card,.mt-diag-card,.mt-ui-card,.mt-card) ',
	':is(.mt-ui-card,.mt-control-card,.mt-locksum,.mt-system-maint-tools,.mt-system-temp-box,.mtconn-fact-card,.mt-info-card,.mt-lock-cell-card,.qm-glass-card,.qm-topology-node,.mt-card,.mt-control-state-current){',
	'background:transparent!important;box-shadow:none!important;border:0!important;border-radius:0!important;',
	'backdrop-filter:none!important;-webkit-backdrop-filter:none!important;transform:none!important}',
	'body.qm-app #view .mt-net-card>.mt-control-grid>.mt-ui-card{padding:12px 0!important;border-top:1px solid var(--qm-border)!important}',
	'body.qm-app #view :is(.mt-card-title,.mt-control-section-head h3,.mt-control-card h3,.mt-system-temp-val,.mtconn-state,.mt-diag-title,.mt-net-row strong,.mt-gauge-val,.mtconn-fact-value,.mt-ui-card h4,.mt-control-row strong,.mt-system-row strong){',
	'color:var(--qm-text)!important;-webkit-text-fill-color:currentColor!important}',
	'body.qm-app #view :is(.mt-system-temp-desc,.mt-net-metric-label,.mt-control-desc,.mt-control-section-head p,.mt-control-note,.mt-net-row span:first-child,.mt-system-row span:first-child,.mtconn-fact-label,.qm-topology-sub){',
	'color:var(--qm-muted)!important;-webkit-text-fill-color:currentColor!important}',
	'body.qm-app #view :is(.mtconn-state.online,.mt-badge-online){background:var(--qm-ok-soft)!important;color:var(--qm-text)!important}',
	'body.qm-app #view :is(input[type=text],input[type=number],input[type=password],input[type=tel],select,textarea:not(.qmodem-generic-output)){',
	'background:var(--qm-field)!important;color:var(--qm-text)!important;border-color:var(--qm-border-strong)!important;-webkit-text-fill-color:currentColor!important}',
	'body.qm-app #view :is(input,textarea)::placeholder{color:var(--qm-muted)!important;opacity:1;-webkit-text-fill-color:currentColor!important}',
	'body.qm-app #view select option{color:var(--qm-text);background:var(--qm-field)}',
	'body.qm-app #view .btn:not([class*="cbi-button-"]):not(.btn-primary):not(.btn-danger){color:var(--qm-text)!important;background:var(--qm-field)!important;border-color:var(--qm-border)!important}',
	'body.qm-app #view .mt5700-sms-shell{--sms-text:var(--qm-text);--sms-line:var(--qm-border);--sms-muted:var(--qm-muted);--sms-soft:var(--qm-muted);',
	'--sms-blue:var(--qm-accent);--sms-blue-deep:var(--qm-accent-2);--sms-selected:var(--qm-tint);--sms-bubble-in:var(--qm-field);',
	'--sms-bg:var(--qm-field);--sms-panel:var(--qm-field);--sms-side:var(--qm-surface-2);color:var(--qm-text)!important}',
	'body.qm-app #view .mt5700-sms-layout{overflow:hidden;gap:0!important}',
	'body.qm-app #view .mt5700-sms-shell :is(.mt5700-sms-chat,.mt5700-sms-side,.mt5700-sms-side-head,.mt5700-sms-chat-head,.mt5700-sms-convs,.mt5700-sms-side-foot,.mt5700-sms-filters,.mt5700-sms-composer,.mt5700-sms-msgs){',
	'background:transparent!important;border-color:var(--qm-border)!important;box-shadow:none!important;border-radius:0!important;backdrop-filter:none!important;color:var(--qm-text)!important}',
	'body.qm-app #view .mt5700-sms-shell .mt5700-sms-side{background:color-mix(in srgb,var(--qm-field) 68%,transparent)!important}',
	'@media(min-width:821px){body.qm-app #view .mt5700-sms-side{border-right:1px solid var(--qm-border)!important}}',
	'body.qm-app #view .mt5700-sms-shell .mt5700-sms-msgs{background:color-mix(in srgb,var(--qm-field) 45%,transparent)!important}',
	'body.qm-app #view .mt5700-sms-shell :is(h2,h3,strong,.mt5700-sms-conv-name,.mt5700-sms-back){color:var(--qm-text)!important;-webkit-text-fill-color:currentColor!important}',
	'body.qm-app #view .mt5700-sms-shell :is(.mt5700-sms-conv-time,.mt5700-sms-conv-preview,.mt5700-sms-storage,.mt5700-sms-channel,.mt5700-sms-time,.mt5700-sms-search){color:var(--qm-muted)!important}',
	'body.qm-app #view .mt5700-sms-shell :is(.mt5700-sms-conv,.mt5700-sms-filters button,.mt5700-sms-back){color:var(--qm-text)!important;background:transparent!important;box-shadow:none!important}',
	'body.qm-app #view .mt5700-sms-shell :is(.mt5700-sms-conv,.mt5700-sms-filters button):hover{background:var(--qm-accent-soft)!important}',
	'body.qm-app #view .mt5700-sms-shell :is(.mt5700-sms-conv.active,.mt5700-sms-filters button.active){background:var(--qm-tint)!important;box-shadow:inset 3px 0 var(--qm-accent)!important}',
	'body.qm-app #view .mt5700-sms-shell :is(.mt5700-sms-time,.mt5700-sms-conv-time,.mt5700-sms-storage){opacity:1!important;font-size:11.5px}',
	'body.qm-app #view .mt5700-sms-shell .mt5700-sms-search:focus-within{outline:2px solid var(--qm-accent);outline-offset:1px}',
	'body.qm-app #view .mt5700-sms-shell .mt5700-sms-composer textarea{border:1px solid var(--qm-border-strong)!important}',
	'body.qm-app #view .mt5700-sms-shell .mt5700-sms-composer textarea:focus{border-color:var(--qm-accent)!important}',
	'body.qm-app #view .mt5700-sms-shell .mt5700-sms-search{background:var(--qm-field)!important;border-color:var(--qm-border)!important}',
	'body.qm-app #view .mt5700-sms-shell .mt5700-sms-search input{border:0!important;box-shadow:none!important;background:transparent!important}',
	'body.qm-app #view .mt5700-sms-shell .mt5700-sms-bubble{background:var(--qm-field)!important;color:var(--qm-text)!important;box-shadow:none!important;border:1px solid var(--qm-border)!important}',
	'body.qm-app #view .mt5700-sms-shell .outgoing .mt5700-sms-bubble{background:var(--qm-tint)!important;border-color:var(--qm-accent-border)!important}',
	'body.qm-app #view .mt5700-sms-shell .mt5700-sms-del{background:transparent!important;color:var(--qm-muted)!important}',
	'body.qm-app #view .mt5700-sms-shell .mt5700-sms-del:hover{color:var(--qm-danger)!important}',
	'body.qm-app #view .mt5700-sms-shell :is(.mt5700-sms-send,.mt5700-sms-mark){background:var(--qm-accent)!important;color:var(--fm-card-solid,var(--qm-on-accent))!important;box-shadow:none!important}'
].join('');

/* One spacing scale per view. Keep table scrolling and form actions local. */
var CSS_LAYOUT = [
	'body.qm-app #view .qmodem-generic-live{--qm-space:clamp(12px,1.2vw,18px);--qm-pad:clamp(14px,1.6vw,22px);min-width:0;max-width:100%}',
	'#view .qmodem-generic-live :is(.mt-net,.mt-hardware,.mt-system,.mt-diag-page,.mtconn-page,.mt-terminal,.mt-ui-page){',
	'gap:var(--qm-space);margin:0 auto;padding-bottom:var(--qm-space);font-family:inherit}',
	'#view .qmodem-generic-live :is(.mt-net,.mt-hardware,.mt-system,.mt-diag-page,.mtconn-page,.mt-terminal,.mt-ui-page)>:is(section,details,.mt-net-grid,.mt-net-metrics,.mt-system-grid,.mt-control-grid,.mtconn-facts,.mt-modem-bar){margin-block:0!important;min-width:0}',
	'#view .qmodem-generic-live :is(.mt-net-grid,.mt-control-grid,.mt-net-metrics,.mt-system-grid,.mtconn-facts){gap:var(--qm-space)!important}',
	'#view .qmodem-generic-live :is(.mt-net-card,.mt-ui-card,.mt-system-card,.mt-adv-card,.mt-diag-card,.mtconn-card,.mt-terminal-card){padding:var(--qm-pad)}',
	'#view .qmodem-generic-live :is(.' + PAGE_HEADERS.join(',.') + '){gap:12px;flex-wrap:wrap;min-width:0}',
	'#view .qmodem-generic-live :is(.' + PAGE_HEADERS.join(',.') + ')>div:first-child{min-width:0;max-width:100%;overflow-wrap:anywhere}',
	'#view .qmodem-generic-live :is(.mt-control-section-head,.mtconn-sec-head,.mt-card-head,.mt-net-metric-head){gap:8px;flex-wrap:wrap;align-items:center}',
	'#view .qmodem-generic-live :is(.mt-card-title,.mt-control-section-head h3,.mt-control-card h3,.mtconn-sec-title){font-size:15px;font-weight:700;line-height:1.45;white-space:normal;overflow-wrap:anywhere}',
	'#view .qmodem-generic-live :is(.mt-card-title,.mt-control-section-head){margin-bottom:12px}',
	'#view .qmodem-generic-live :is(.mt-control-desc,.mt-net-sub,.mt-control-section-head p,.mt-system-sub,.mtconn-sub,.mt-diag-sub){font-size:12.5px;line-height:1.6;overflow-wrap:anywhere}',
	'#view .qmodem-generic-live :is(.mt-net-row,.mt-system-row,.mtconn-kv-row,.mt-info-row){gap:12px;line-height:1.5;padding-block:10px;font-size:13px;font-variant-numeric:tabular-nums;border-color:var(--qm-border)}',
	'#view .qmodem-generic-live :is(.mt-net-row,.mt-system-row,.mtconn-kv-row,.mt-info-row)>:is(span,strong,div){min-width:0;overflow-wrap:anywhere;word-break:normal}',
	'#view .qmodem-generic-live :is(.mt-control-grid,.mt-net-grid,.mt-system-grid,.mtconn-facts)>*{min-width:0}',
	'#view .qmodem-generic-live .mt-net-metric-card{padding:16px 12px;justify-content:space-between}',
	'#view .qmodem-generic-live .mt-net-metric-head{min-height:36px;margin-bottom:6px}',
	'#view .qmodem-generic-live .mt-net-metric-label{flex:1 1 90px;text-align:left;line-height:1.45;font-size:12px;white-space:normal}',
	'.qm-light #view .mt-net-qual.excellent{color:#056244}.qm-dark #view .mt-net-qual.excellent{color:#69e4ba}',
	'.qm-light #view .mt-net-qual.good{color:#14569d}.qm-dark #view .mt-net-qual.good{color:#93cbff}',
	'.qm-light #view .mt-net-qual.fair{color:#814200}.qm-dark #view .mt-net-qual.fair{color:#ffd080}',
	'.qm-light #view .mt-net-qual.weak{color:#a32633}.qm-dark #view .mt-net-qual.weak{color:#ffadb4}',
	'#view .qmodem-generic-live .mt-net-metric-card>span:last-child{font-size:12px!important;line-height:1.5}',
	'#view .qmodem-generic-live .mt-net-metrics:has(>.mt-net-metric-card:nth-child(3):last-child){grid-template-columns:repeat(3,minmax(0,1fr))}',
	'@media(max-width:680px){#view .qmodem-generic-live .mt-net-metrics>.mt-net-metric-card:only-child{grid-column:1/-1}}',
	'#view .qmodem-generic-live .mt-net-qual{flex:none;white-space:nowrap;font-size:11px;line-height:1.45}',
	'#view .qmodem-generic-live :is(.mt-net-badge,.mtconn-state,.mt-diag-badge){max-width:100%;white-space:normal;overflow-wrap:anywhere}',
	'#view .qmodem-generic-live .mt-band-option{transition:background-color .12s,border-color .12s}',
	'#view .qmodem-generic-live .mt-band-option.checked::after{content:"";position:absolute;right:5px;top:5px;width:4px;height:7px;border:solid currentColor;border-width:0 1.5px 1.5px 0;transform:rotate(45deg)}',
	'#view .qmodem-generic-live .mt-band-option input{width:1px;height:1px;position:absolute;opacity:0}',
	'#view .qmodem-generic-live .mt-band-heading p{line-height:1.6;font-size:12px!important;overflow-wrap:anywhere}',
	'#view .qmodem-generic-live .mt-locksum{padding:0!important}',
	'#view .qmodem-generic-live .mt-locksum-chips{gap:5px;flex-wrap:wrap}',
	'#view .qmodem-generic-live .mt-locksum-chip{font-variant-numeric:tabular-nums;min-width:28px;justify-content:center}',
	'#view .qmodem-generic-live .btn{max-width:100%;white-space:normal;overflow-wrap:anywhere;line-height:1.4;min-height:34px}',
	'#view .qmodem-generic-live :is(button,input,textarea,select,a):focus-visible{outline:2px solid var(--qm-accent)!important;outline-offset:2px}',
	'#view .qmodem-generic-live :is(button,select):disabled{cursor:not-allowed;opacity:.65}',
	'#view .qmodem-generic-live :is(select,textarea,input:not([type=checkbox]):not([type=radio])){max-width:100%;min-width:0;box-sizing:border-box}',
	'#view .qmodem-generic-live :is(.mt5700-sms-conv-copy,.mt5700-sms-chat-copy,.mt5700-sms-composer>div){min-width:0}',
	'#view .qmodem-generic-live .mt5700-sms-bubble{overflow-wrap:anywhere;line-height:1.55}',
	'#view .qmodem-generic-live .mt5700-sms-filters button.active{box-shadow:none!important;background:var(--qm-tint)!important;color:var(--qm-text)!important;font-weight:700}',
	'#view .qmodem-generic-live .mt5700-sms-time{font-variant-numeric:tabular-nums}',
	'@media(max-width:680px){',
	'#view .qmodem-generic-live .btn{min-height:40px}',
	'#view .qmodem-generic-live .mt-net-metrics{grid-template-columns:repeat(2,minmax(0,1fr))!important}',
	'#view .qmodem-generic-live .mt-net-metric-card{padding:12px 8px!important}',
	'#view .qmodem-generic-live .mt-net-metric-head{flex-direction:column;gap:5px;justify-content:flex-start}',
	'#view .qmodem-generic-live .mt-net-metric-label{flex:none;min-height:34px;text-align:center}',
	'#view .qmodem-generic-live .mt-gauge-svg-box{max-width:100%}',
	'#view .qmodem-generic-live .mt5700-sms-bubble{max-width:78%}',
	'#view .qmodem-generic-live .mt-band-heading>div:last-child{width:100%;justify-content:flex-end}',
	'#view .qmodem-generic-live .mt-band-heading>div:last-child>:first-child{margin-right:auto}',
	'#view .qmodem-generic-live :is(.mt-net-row,.mt-system-row,.mtconn-kv-row){font-size:12px;gap:8px}',
	'#view .qmodem-generic-live h2.qm-page-title{font-size:20px!important}}',
	'@media(max-width:350px){#view .qmodem-generic-live .mt-net-metrics{grid-template-columns:1fr!important}}',
	'@media(prefers-reduced-motion:reduce){#view .qmodem-generic-live :is(.qm-enter,.mt-band-option,.btn,.qm-topology-link)::after,#view .qmodem-generic-live :is(.qm-enter,.mt-band-option,.btn,.qm-topology-link){transition:none!important;animation:none!important}}'
].join('');

var QM_CSS = [ CSS_TOKENS, CSS_BASE, CSS_COMPONENTS, CSS_LEGACY, CSS_ENTER, CSS_TOPOLOGY, CSS_RESPONSIVE, CSS_NAV_TABS, CSS_PAGE_TITLES, CSS_LUCI, CSS_BOOTSTRAP, CSS_SURFACES, CSS_DETAILS, CSS_LAYOUT ].join('\n');

/* ------------------------------------------------------------------ */
/* 6) 运行时：注入 + 明暗探测                                            */
/* ------------------------------------------------------------------ */

var STYLE_ID = 'qm-ui-theme';
function injectOnce() {
	if (typeof document === 'undefined' || !document.createElement)
		return;
	if (document.getElementById(STYLE_ID))
		return;
	var style = document.createElement('style');
	style.id = STYLE_ID;
	style.type = 'text/css';
	style.appendChild(document.createTextNode(QM_CSS));
	(document.head || document.documentElement).appendChild(style);
}

/* 解析 rgb()/rgba()/#hex 为亮度（0-1） */
function luminance(value) {
	if (!value)
		return null;
	var str = String(value).trim();
	var m = str.match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i);
	if (m)
		return (0.299 * m[1] + 0.587 * m[2] + 0.114 * m[3]) / 255;
	m = str.match(/^#([0-9a-f]{3})$/i);
	if (m) {
		var h = m[1];
		return (0.299 * parseInt(h[0] + h[0], 16) + 0.587 * parseInt(h[1] + h[1], 16) +
			0.114 * parseInt(h[2] + h[2], 16)) / 255;
	}
	m = str.match(/^#([0-9a-f]{6})$/i);
	if (m) {
		var n = parseInt(m[1], 16);
		return (0.299 * (n >> 16 & 255) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255;
	}
	return null;
}

/* 明暗探测：① 主题变量 → ② body 背景计算色 → ③ 系统偏好。
 * 主题自带变量始终优先，探测结果只决定内置 fallback 调色板。 */
function detectTone() {
	if (typeof document !== 'undefined' && document.documentElement.getAttribute) {
		var mode = document.documentElement.getAttribute('data-darkmode');
		if (mode === 'true' || mode === 'false') return mode === 'true' ? 'dark' : 'light';
	}
	var dark = false, decided = false;
	try {
		var root = window.getComputedStyle(document.documentElement);
		var themeVar = (root.getPropertyValue('--background-color-normal') || '') ||
			(root.getPropertyValue('--background-color-high') || '') ||
			(root.getPropertyValue('--background-color') || '');
		var lum = luminance(themeVar);
		if (lum === null) {
			var bodyBg = window.getComputedStyle(document.body).backgroundColor || '';
			lum = luminance(bodyBg);
		}
		if (lum !== null) {
			dark = lum < 0.5;
			decided = true;
		}
	} catch (e) { /* 忽略：取不到就走系统偏好 */ }

	if (!decided && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches)
		dark = true;

	return dark ? 'dark' : 'light';
}

/* 整体的 try/catch 兜底：极简 DOM 替身（单元测试）或异常环境下一律静默跳过，
 * 绝不让"注入皮肤"这件事本身把页面/测试搞崩。 */
/* 固定 SVG 轮廓，不加载第三方图标库、不改菜单地址或事件。 */
var ICON_PATHS = {
  status: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  connection: 'M7 3v14m-4-4 4 4 4-4M17 21V7m-4 4 4-4 4 4',
  network: 'M12 21V10m-4 11h8M10 14l2-5 2 5M5 7a10 10 0 0 1 14 0M2 4a14 14 0 0 1 20 0',
  sms: 'M20 11.5a8 8 0 0 1-8 8c-1.4 0-2.7-.3-3.9-.9L3 21l1.7-5.1A8 8 0 1 1 20 11.5zM8 11h8m-8 3h5',
  system: 'M8 2h6l5 5v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a3 3 0 0 1 3-3zM9 12h6v6H9zM12 12v6',
  advanced: 'M3 6h10m4 0h4M3 18h4m4 0h10M13 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0M7 18a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  settings: 'M4 5h16v14H4zM8 9h8M8 15h8M10 7v4M14 13v4',
  terminal: 'M4 3h16a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM7 8l4 4-4 4M13 16h4'
};
var tabIconObserver = null, tabIconReadyListener = false;

function icon(kind, className) {
	var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
	var attrs = { 'class': className, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
		'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
		'aria-hidden': 'true', focusable: 'false' };
	Object.keys(attrs).forEach(function(key) { svg.setAttribute(key, attrs[key]); });
	var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
	path.setAttribute('d', ICON_PATHS[kind] || ICON_PATHS.status);
	svg.appendChild(path);
	return svg;
}

/* 标题内容只按文本/DOM 节点追加，模组名称不能作为 HTML 解析。 */
function pageTitle(kind, label, className) {
	var title = document.createElement('h2');
	title.setAttribute('class', 'qm-page-title' + (className ? ' ' + className : ''));
	title.appendChild(icon(kind, 'qm-page-title-icon'));
	var text = document.createElement('span');
	text.setAttribute('class', 'qm-page-title-text');
	(Array.isArray(label) ? label : [ label ]).forEach(function(value) {
		if (value != null) text.appendChild(value.nodeType ? value : document.createTextNode(String(value)));
	});
	title.appendChild(text);
	return title;
}

function decorateNavTabs() {
  if (!document.querySelectorAll || !document.createElementNS) return;
  var links = document.querySelectorAll('#tabmenu a[href]');
  for (var i = 0; i < links.length; i++) {
    var a = links[i], href = a.getAttribute('href') || '';
    var match = href.match(/\/admin\/modem\/qmodem-generic\/(status|connection|network|sms|system|advanced)\/?(?:[?#]|$)/);
    if (!match || (a.querySelector && a.querySelector('svg.qm-tab-icon'))) continue;
    a.insertBefore(icon(match[1], 'qm-tab-icon'), a.firstChild);
    if (a.classList) a.classList.add('qm-tab-link');
  }
}
function ensureNavTabIcons() {
  if (!document.querySelectorAll || !document.createElementNS) return;
  decorateNavTabs();
  /* 仅观察 LuCI 标签栏，支持异步重建，避免监视整页数据轮询。 */
  var tabmenu = document.getElementById('tabmenu');
  if (tabmenu && !tabIconObserver && typeof MutationObserver !== 'undefined') {
    tabIconObserver = new MutationObserver(function() { decorateNavTabs(); });
    tabIconObserver.observe(tabmenu, { childList: true, subtree: true });
  } else if (!tabmenu && !tabIconReadyListener && document.addEventListener && document.readyState === 'loading') {
    tabIconReadyListener = true;
    document.addEventListener('DOMContentLoaded', ensureNavTabIcons, { once: true });
  }
}


// Read one native LuCI surface on theme changes, never on modem polling.
var toneObserver, surfaceKey;
function syncSurface() {
	var body = document.body;
	var probe = document.createElement('div');
	probe.className = body.classList.contains('qm-furina') ? 'fm-card' :
		body.classList.contains('qm-bootstrap') ? 'ifacebox' : 'cbi-section-node';
	probe.setAttribute('aria-hidden', 'true');
	probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;animation:none!important;transition:none!important';
	probe.textContent = ' ';
	body.appendChild(probe);
	try {
		var style = window.getComputedStyle(probe);
		var values = {
			bg: style.backgroundColor + ' ' + style.backgroundImage,
			blur: style.backdropFilter || style.webkitBackdropFilter || 'none',
			border: style.borderTop,
			radius: style.borderTopLeftRadius,
			shadow: style.boxShadow
		};
		Object.keys(values).forEach(function(key) {
			body.style.setProperty('--qm-native-' + key, values[key]);
		});
	} finally {
		probe.remove();
	}
}

function syncTone() {
	var body = document.body;
	if (!body) return;
	var dark = detectTone() === 'dark';
	body.classList.add('qm-app');
	// Bootstrap and Furina both use data-darkmode. Identify the palette separately.
	var root = window.getComputedStyle(document.documentElement);
	var furina = !!root.getPropertyValue('--fm-accent').trim();
	body.classList.toggle('qm-furina', furina);
	body.classList.toggle('qm-bootstrap', !furina && !!root.getPropertyValue('--primary-color-high').trim());
	body.classList.toggle('qm-dark', dark);
	body.classList.toggle('qm-light', !dark);
	var key = [dark, furina, root.getPropertyValue('--primary-color-high'),
		root.getPropertyValue('--fm-liquid-card'), document.documentElement.className].join('|');
	if (key !== surfaceKey) {
		syncSurface();
		surfaceKey = key;
	}
}

function apply() {
	try {
		if (typeof window !== 'undefined' && !window._qmodem_css_injected) {
			window._qmodem_css_injected = true;
			var link = document.createElement('link');
			link.rel = 'stylesheet';
			link.href = '/luci-static/resources/qmodem-generic/qmodem.css?v=2.42.8';
			document.head.appendChild(link);
		}

		if (typeof document === 'undefined' || !document.createElement)
			return null;
		injectOnce();
		ensureNavTabIcons();
		syncTone();
		if (!toneObserver && typeof MutationObserver !== 'undefined') {
			toneObserver = new MutationObserver(syncTone);
			if (window.matchMedia) {
				['(prefers-reduced-transparency: reduce)', '(max-width: 1023px)'].forEach(function(query) {
					var media = window.matchMedia(query);
					if (media.addEventListener) media.addEventListener('change', syncSurface);
				});
			}
			toneObserver.observe(document.documentElement, {
				attributes: true, attributeFilter: ['data-darkmode', 'data-theme', 'class']
			});
		}
	} catch (e) { /* 忽略 */ }
	return null;
}

/* 视图内使用：注入样式表（幂等）并返回一个可直接放入节点数组的占位节点 */
function stylesheet() {
	apply();
	return document.createElement('div');
}

/* ------------------------------------------------------------------ */
/* 7) 组件构造helper（新代码可直接用，旧代码不受影响）                    */
/* ------------------------------------------------------------------ */

function el(tag, cls, data, attrs) {
	var node = document.createElement(tag);
	if (cls)
		node.className = cls;
	if (attrs)
		for (var k in attrs)
			node.setAttribute(k, attrs[k]);
	if (data != null) {
		if (data instanceof Array)
			data.forEach(function(x) {
				if (x == null) return;
				node.appendChild(x instanceof Node ? x : document.createTextNode(String(x)));
			});
		else if (data instanceof Node)
			node.appendChild(data);
		else
			node.appendChild(document.createTextNode(String(data)));
	}
	return node;
}

function card(opts) {
	opts = opts || {};
	var body = [];
	if (opts.title) {
		body.push(el('div', 'qm-card-head', [
			el('div', '', [
				el('div', 'qm-card-title', opts.icon ? [ opts.icon, opts.title ] : opts.title),
				opts.sub ? el('div', 'qm-card-sub', opts.sub) : null
			].filter(Boolean)),
			opts.badge || null
		].filter(Boolean)));
	}
	if (opts.body)
		body = body.concat(opts.body instanceof Array ? opts.body : [ opts.body ]);
	if (opts.foot)
		body.push(el('div', 'qm-card-foot', opts.foot));
	apply();
	return el('section', 'qm-card' + (opts.flat ? ' is-flat' : ''), body);
}

function kv(pairs) {
	return el('div', 'qm-kv', (pairs || []).map(function(p) {
		return el('div', 'qm-kv-row', [
			el('span', 'qm-kv-key', p[0]),
			el('span', 'qm-kv-val', (p[1] == null || p[1] === '') ? '--' : String(p[1]))
		]);
	}));
}

function stat(label, value, sub) {
	return el('div', 'qm-stat', [
		el('span', 'qm-stat-label', label),
		el('strong', 'qm-stat-val', (value == null || value === '') ? '--' : String(value)),
		sub ? el('span', 'qm-stat-sub', sub) : null
	].filter(Boolean));
}

function badge(text, tone) {
	return el('span', 'qm-badge' + (tone ? ' is-' + tone : ''), text);
}

function alertBox(text, tone) {
	return el('div', 'qm-alert' + (tone ? ' is-' + tone : ''), text);
}

function empty(text) {
	return el('div', 'qm-empty', text);
}

function progress(pct, tone) {
	var bar = el('div', 'qm-progress', el('i'));
	bar.firstChild.style.width = Math.max(0, Math.min(100, Number(pct) || 0)) + '%';
	if (tone)
		bar.firstChild.style.background = 'var(--qm-' + tone + ')';
	return bar;
}

/* 文案使用普通文本节点，型号和卡槽值不会拼入 SVG/HTML。 */
function topology(nodes, links) {
	var children = [];
	(nodes || []).forEach(function(node, i) {
		if (i) children.push(el('div', 'qm-topology-link' + (links && links[i - 1] === false ? ' is-idle' : ''), null, { 'aria-hidden': 'true' }));
		children.push(el('div', 'qm-topology-node' + (node.ok ? ' is-ok' : ''), [
			el('span', 'qm-topology-number', [ String(i + 1).padStart(2, '0') ], { 'aria-hidden': 'true' }),
			el('div', 'qm-topology-copy', [
				el('strong', 'qm-topology-title', [ node.title ]),
				el('span', 'qm-topology-sub', [ node.sub ])
			])
		]));
	});
	return el('div', 'qm-topology', children, { 'role': 'group' });
}

/* 模块被 require 时立即注入一次：任何视图只要依赖 controls（本包所有视图都依赖），
 * 皮肤就会先于内容渲染生效，无需逐个视图改写。 */
try {
	if (typeof document !== 'undefined' && document.body)
		apply();
} catch (e) { /* 忽略：非浏览器环境（如 Node 单元测试）不注入 */ }

var API = {
	css: function() { return QM_CSS; },
	apply: apply,
	stylesheet: stylesheet,
	topology: topology,
	pageTitle: pageTitle,
	detectTone: detectTone,
	card: card,
	kv: kv,
	stat: stat,
	badge: badge,
	alert: alertBox,
	empty: empty,
	progress: progress,
	el: el
};

/* 供预览页 / 单元测试直接取 CSS 与 helper：
 * Node 下可 require（本模块自带 baseclass 缺失兜底）；LuCI 内没有 module，不会生效。 */
if (typeof module !== 'undefined' && module.exports)
	module.exports = {
		css: QM_CSS, tokens: CSS_TOKENS, base: CSS_BASE, components: CSS_COMPONENTS,
		legacy: CSS_LEGACY, responsive: CSS_RESPONSIVE, api: API
	};

return (typeof baseclass !== 'undefined' && baseclass && baseclass.extend) ? baseclass.extend(API) : API;
