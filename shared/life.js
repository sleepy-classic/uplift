// Uplift — a little life in the upgraded page, with hard limits.
//
// One canvas behind the top of the page, 30 frames per second at most, paused
// when the tab is hidden, and no motion at all when the system asks for less.
// Reveals, glass and glow are CSS only; with JavaScript off the page is still
// complete and still readable.

import { hexToRgb } from "./identity.js";

export const MOTION_FPS = 30;
const MARK = "data-uplift-life";

function rgba(hex, alpha) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

export function lifeCss(identity) {
  const bg = identity?.bg || "#f6f4ef";
  const ink = identity?.ink || "#1b1b1f";
  const accent = identity?.accent || "#b4532a";
  const link = identity?.link || accent;
  const dark = identity?.dark ?? false;
  const glass = dark ? rgba(identity?.bg || "#0d1117", 0.8) : rgba("#ffffff", 0.55);
  const edge = rgba(ink, dark ? 0.22 : 0.12);
  const glow = rgba(accent, 0.38);
  return `
:root{--u-glow:${glow}}
body::before{content:"";position:fixed;inset:0;z-index:0;pointer-events:none;background:
 radial-gradient(58% 46% at 16% -4%,${rgba(accent, 0.18)} 0%,transparent 68%),
 radial-gradient(46% 40% at 96% 12%,${rgba(link, 0.14)} 0%,transparent 70%),
 linear-gradient(180deg,${rgba(accent, 0.06)} 0%,transparent 42%)}
[data-uplift-canvas]{position:fixed;inset:0;width:100%;height:100%;z-index:0;pointer-events:none;opacity:.62}
header,main,footer{position:relative;z-index:1}
main .card,main [class*="card"],main form,main blockquote{background-color:${glass};border:1px solid ${edge};box-shadow:inset 0 1px 0 ${rgba("#ffffff", dark ? 0.14 : 0.7)};backdrop-filter:blur(14px) saturate(1.12);-webkit-backdrop-filter:blur(14px) saturate(1.12)}
main .card,main [class*="card"]{border-radius:max(14px,0.9em)}
@media (max-width:640px){
 header{padding-block:10px}
 header nav{display:flex;flex-wrap:wrap;gap:2px 8px;font-size:.78rem;line-height:1.25}
 header nav a{min-height:34px;padding:4px 6px}
 header img[data-logo]{max-height:52px;width:auto;height:min(52px,attr(height px))}
 header a[href^="tel:"]{white-space:nowrap}
 main>:first-child,main>section:first-child,.hero{padding-top:clamp(10px,3vw,28px)}
}
@media (prefers-reduced-motion: no-preference){
 html.u-motion [data-u-reveal]{opacity:0;filter:blur(9px);transform:translateY(18px);transition:opacity .65s cubic-bezier(.2,.7,.2,1),filter .65s cubic-bezier(.2,.7,.2,1),transform .65s cubic-bezier(.2,.7,.2,1)}
 html.u-motion [data-u-reveal].is-in{opacity:1;filter:none;transform:none}
 html.u-ready header{animation:u-drop .6s cubic-bezier(.2,.7,.2,1) both}
 html.u-ready main h1,html.u-ready .hero h1{animation:u-rise .8s cubic-bezier(.2,.7,.2,1) both}
 html.u-ready main h1{animation-delay:.06s}
 button,.btn,.button,[class*="btn-"],a[href^="tel:"]{transition:transform .18s ease,box-shadow .25s ease,background-color .2s ease}
 button:hover,.btn:hover,.button:hover,[class*="btn-"]:hover,a[href^="tel:"]:hover{transform:translateY(-2px);box-shadow:0 0 0 1px ${rgba(accent, 0.5)},0 12px 40px ${glow}}
 button:active,.btn:active,.button:active,[class*="btn-"]:active,a[href^="tel:"]:active{transform:scale(.98)}
 a:focus-visible,button:focus-visible{outline:2px solid ${accent};outline-offset:3px}
}
@media (prefers-reduced-motion: reduce){
 [data-u-reveal]{opacity:1!important;filter:none!important;transform:none!important}
 [data-uplift-canvas]{display:none}
 button:hover,.btn:hover,button:active,.btn:active{transform:none;box-shadow:none}
}
@keyframes u-rise{from{opacity:0;transform:translateY(26px);filter:blur(6px)}to{opacity:1;transform:none;filter:none}}
@keyframes u-drop{from{opacity:0;transform:translateY(-10px)}to{opacity:1;transform:none}}
`.trim();
}

/** The canvas drawing and the reveal. One copy, marker-guarded. */
export function lifeScript(identity) {
  const accent = identity?.accent || "#b4532a";
  const link = identity?.link || accent;
  const bg = identity?.bg || "#f6f4ef";
  return `(function(){try{
var m=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)");
if(m&&m.matches)return;
var root=document.documentElement,body=document.body;
if(!root||!body)return;
root.classList.add("u-motion");
var items=[].slice.call(document.querySelectorAll("main section,main article,main .card")).slice(0,36);
items.forEach(function(el){el.setAttribute("data-u-reveal","")});
if("IntersectionObserver" in window){
var io=new IntersectionObserver(function(list){list.forEach(function(entry){if(!entry.isIntersecting)return;entry.target.classList.add("is-in");io.unobserve(entry.target)})},{rootMargin:"0px 0px -8% 0px",threshold:0.05});
items.forEach(function(el){io.observe(el)});
}else{items.forEach(function(el){el.classList.add("is-in")})}
requestAnimationFrame(function(){root.classList.add("u-ready")});
var c=document.querySelector("[data-uplift-canvas]");
if(!c||!c.getContext)return;
var ctx=c.getContext("2d");
if(!ctx)return;
var dpr=Math.min(1.5,window.devicePixelRatio||1),W=0,H=0,vis=!document.hidden,raf=0,last=0,scrollY0=0,px=0,py=0;
var pal=${JSON.stringify([accent, link, bg])};
function size(){W=c.clientWidth||window.innerWidth;H=c.clientHeight||window.innerHeight;c.width=Math.max(1,Math.round(W*dpr));c.height=Math.max(1,Math.round(H*dpr))}
function tint(hex,a){var n=parseInt(hex.slice(1),16);return "rgba("+((n>>16)&255)+","+((n>>8)&255)+","+(n&255)+","+a+")"}
// One small sprite per colour: a full-screen radial gradient every frame is a
// long task, a scaled sprite is cheap.
var sprites=pal.map(function(hex){var s=document.createElement("canvas");s.width=s.height=256;var sc=s.getContext("2d");var g=sc.createRadialGradient(128,128,0,128,128,128);g.addColorStop(0,tint(hex,0.62));g.addColorStop(1,tint(hex,0));sc.fillStyle=g;sc.fillRect(0,0,256,256);return s});
function blob(x,y,r,sprite,a){ctx.globalAlpha=a;ctx.drawImage(sprite,x-r,y-r,r*2,r*2);ctx.globalAlpha=1}
function draw(t){ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);var s=(t||0)/1000;px+=(scrollY0-px)*0.06;py+=((window.scrollY||0)-py)*0.06;
blob(W*0.18+Math.sin(s*0.23)*W*0.05+py*0.04,H*0.22+Math.cos(s*0.19)*H*0.05+px*0.03,Math.min(W,H)*0.42,sprites[0],0.2);
blob(W*0.82+Math.cos(s*0.17)*W*0.05,H*0.14+Math.sin(s*0.21)*H*0.04,Math.min(W,H)*0.36,sprites[1],0.16);
blob(W*0.55+Math.sin(s*0.13+2)*W*0.06,H*0.62+Math.cos(s*0.15)*H*0.05,Math.min(W,H)*0.4,sprites[2],0.1)}
function loop(ts){raf=0;if(!vis)return;if(ts-last<1000/30){raf=requestAnimationFrame(loop);return}last=ts;draw(ts);raf=requestAnimationFrame(loop)}
function start(){if(!raf&&vis)raf=requestAnimationFrame(loop)}
window.addEventListener("pointermove",function(e){scrollY0=(e.clientY/window.innerHeight-0.5)*40},{passive:true});
window.addEventListener("touchmove",function(e){if(e.touches[0])scrollY0=(e.touches[0].clientY/window.innerHeight-0.5)*40},{passive:true});
window.addEventListener("scroll",function(){scrollY0=window.scrollY||0},{passive:true});
window.addEventListener("resize",function(){size();draw(performance.now())});
document.addEventListener("visibilitychange",function(){vis=!document.hidden;if(vis)start()});
size();draw(performance.now());start();
}catch(e){}})();`.trim();
}

/** Add the canvas, the CSS and the one script. Safe to call twice. */
export function addLife(html, identity) {
  if (!identity || !html) return html;
  let page = String(html);
  page = page.replace(/<canvas\b[^>]*data-uplift-canvas[^>]*>\s*<\/canvas>/gi, "");
  page = page.replace(new RegExp(`<script\\b[^>]*${MARK}[^>]*>[\\s\\S]*?<\\/script>`, "gi"), "");
  page = page.replace(new RegExp(`<style\\b[^>]*${MARK}[^>]*>[\\s\\S]*?<\\/style>`, "gi"), "");
  const css = `<style ${MARK}>${lifeCss(identity)}</style>`;
  const script = `<script ${MARK}>${lifeScript(identity)}</script>`;
  const canvas = '<canvas data-uplift-canvas aria-hidden="true"></canvas>';
  if (/<\/head>/i.test(page)) page = page.replace(/<\/head>/i, `${css}</head>`);
  else page = `${css}${page}`;
  if (/<body\b[^>]*>/i.test(page)) page = page.replace(/<body\b([^>]*)>/i, `<body$1>${canvas}`);
  else if (/<html\b[^>]*>/i.test(page)) page = page.replace(/<\/html>/i, `${canvas}</html>`);
  if (/<\/body>/i.test(page)) page = page.replace(/<\/body>/i, `${script}</body>`);
  else page = `${page}${script}`;
  return page;
}
