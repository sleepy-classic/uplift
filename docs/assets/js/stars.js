// Uplift — the star field. Gold and cool points in three depths above the hero
// picture. The field is painted once at the device's real size (ratio capped
// at 1.25), then the compositor keeps it alive with a gentle opacity breathe.
// No rAF loop, no full-screen redraw while the visitor scrolls or reads.
// Less motion paints the same still frame with no animation.
const WIDE = 120;
const NARROW = 56;
const WARM = "246,222,168";
const COOL = "162,204,238";
const WARM_INK = "110,68,16";
const COOL_INK = "34,66,104";

/** One soft dot as a sprite: drawImage is cheaper than a blur per point. */
function sprite(rgb) {
  const dot = document.createElement("canvas");
  dot.width = dot.height = 64;
  const ctx = dot.getContext("2d");
  if (!ctx) return dot;
  const glow = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  glow.addColorStop(0, `rgba(${rgb},1)`);
  glow.addColorStop(0.16, `rgba(${rgb},.85)`);
  glow.addColorStop(0.45, `rgba(${rgb},.28)`);
  glow.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 64, 64);
  return dot;
}

function makePoints(count) {
  const points = [];
  for (let i = 0; i < count; i += 1) {
    const depth = i % 10 < 5 ? 0 : i % 10 < 8 ? 1 : 2;
    const near = depth === 2;
    const mid = depth === 1;
    points.push({
      x: Math.random(),
      y: Math.random(),
      depth,
      parallax: depth === 2 ? 1.8 : depth === 1 ? 1.0 : 0.5,
      core: near ? 1.6 + Math.random() : mid ? 1 + Math.random() * 0.5 : 0.5 + Math.random() * 0.4,
      glow: near ? 6 + Math.random() * 8 : mid ? 3.5 + Math.random() * 2.5 : 2.2 + Math.random() * 1.4,
      a: near ? 0.82 + Math.random() * 0.18 : mid ? 0.55 + Math.random() * 0.25 : 0.32 + Math.random() * 0.23,
      phase: Math.random() * Math.PI * 2,
      pulse: Math.random() < 0.3,
      cool: i % 5 === 0,
    });
  }
  return points;
}

export function initStars(host) {
  if (!host || document.querySelector(".aura__stars")) return;
  const root = document.documentElement;
  const canvas = document.createElement("canvas");
  canvas.className = "aura__stars";
  canvas.setAttribute("aria-hidden", "true");
  const anchor = document.querySelector("body > .page") ||
    document.querySelector("body > .site-header") ||
    document.body.firstElementChild;
  document.body.insertBefore(canvas, anchor || null);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const lightQuery = window.matchMedia ? window.matchMedia("(prefers-color-scheme: light)") : { matches: false, addEventListener: null };
  const stillQuery = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false, addEventListener: null };
  const isLight = () => root.dataset.theme === "light" || (!root.dataset.theme && lightQuery.matches);

  let width = 0;
  let height = 0;
  let dpr = 1;
  let points = [];
  let sprites = null;
  let darkSprites = null;

  const paint = () => {
    if (!width || !height) return;
    const dark = !isLight();
    if (!sprites || darkSprites !== dark) {
      darkSprites = dark;
      sprites = dark ? [sprite(WARM), sprite(COOL)] : [sprite(WARM_INK), sprite(COOL_INK)];
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const warmCore = dark ? "rgb(246,222,168)" : "rgb(110,68,16)";
    const coolCore = dark ? "rgb(162,204,238)" : "rgb(34,66,104)";
    for (let i = 0; i < points.length; i += 1) {
      const point = points[i];
      const x = point.x * width;
      const y = point.y * height;
      const breathe = point.pulse ? 0.82 + 0.18 * Math.sin(point.phase) : 1;
      const alpha = Math.max(0, Math.min(1, point.a * (0.88 + 0.12 * Math.sin(point.phase + 1.3)) * breathe));
      const glow = point.glow * (point.pulse ? 0.9 + 0.2 * breathe : 1);
      const size = glow * 2;
      const spriteIndex = point.cool ? 1 : 0;
      const core = Math.max(0.5, point.core * (point.pulse ? 0.92 + 0.12 * breathe : 1));
      ctx.globalAlpha = alpha;
      ctx.drawImage(sprites[spriteIndex], x - size / 2, y - size / 2, size, size);
      ctx.beginPath();
      ctx.arc(x, y, core, 0, Math.PI * 2);
      ctx.fillStyle = point.cool ? coolCore : warmCore;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  const fit = () => {
    width = window.innerWidth || 390;
    height = window.innerHeight || 844;
    dpr = Math.min(window.devicePixelRatio || 1, 1.25);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    points = makePoints(width < 720 ? NARROW : WIDE);
    paint();
  };

  lightQuery.addEventListener?.("change", paint);
  document.addEventListener("uplift:theme", paint);

  let resize = 0;
  window.addEventListener(
    "resize",
    () => {
      window.clearTimeout(resize);
      resize = window.setTimeout(fit, 180);
    },
    { passive: true },
  );

  fit();
  // Kept so callers and tests can read the current motion preference; the CSS
  // breathe is switched off by the reduced-motion media query.
  void stillQuery;
}
