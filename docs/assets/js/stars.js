// Uplift — the star field. Gold and cool light points in three depth levels,
// drifting and twinkling behind the glass. 60 fps at most, a still field for
// less motion, and no frames while the tab is hidden.

const WIDE = 220;
const NARROW = 110;
const FRAME_MS = 16;

const WARM = "244,222,176";
const COOL = "158,196,224";
const WARM_INK = "146,101,42";
const COOL_INK = "74,106,144";

/** One soft dot as a sprite: drawImage is much cheaper than a blur per point. */
function sprite(rgb) {
  const dot = document.createElement("canvas");
  dot.width = dot.height = 64;
  const ctx = dot.getContext("2d");
  if (!ctx) return dot;
  const glow = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  glow.addColorStop(0, `rgba(${rgb},1)`);
  glow.addColorStop(0.22, `rgba(${rgb},.72)`);
  glow.addColorStop(0.55, `rgba(${rgb},.2)`);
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
      r: near ? 1.6 + Math.random() * 1.4 : mid ? 0.9 + Math.random() * 0.8 : 0.42 + Math.random() * 0.5,
      a: near ? 0.55 + Math.random() * 0.35 : mid ? 0.28 + Math.random() * 0.26 : 0.12 + Math.random() * 0.16,
      vy: near ? 7 + Math.random() * 6 : mid ? 3.6 + Math.random() * 4 : 1.4 + Math.random() * 2.2,
      sway: (near ? 7 : mid ? 5 : 3) + Math.random() * 5,
      phase: Math.random() * Math.PI * 2,
      tw: 0.8 + Math.random() * 1.6,
      cool: i % 7 === 0,
    });
  }
  return points;
}

export function initStars(host) {
  if (!host || host.querySelector(".aura__stars")) return;
  const root = document.documentElement;
  const canvas = document.createElement("canvas");
  canvas.className = "aura__stars";
  canvas.setAttribute("aria-hidden", "true");
  host.append(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const lightQuery = window.matchMedia ? window.matchMedia("(prefers-color-scheme: light)") : { matches: false, addEventListener: null };
  const stillQuery = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false, addEventListener: null };
  const isLight = () => root.dataset.theme === "light" || (!root.dataset.theme && lightQuery.matches);

  const start = performance.now();
  let width = 0;
  let height = 0;
  let dpr = 1;
  let points = [];
  let sprites = null;
  let darkSprites = null;
  let frame = 0;
  let last = 0;

  const paint = (now) => {
    const time = (now - start) / 1000;
    const scroll = parseFloat(root.style.getPropertyValue("--sy")) || 0;
    const dark = !isLight();
    if (!sprites || darkSprites !== dark) {
      darkSprites = dark;
      sprites = dark ? [sprite(WARM), sprite(COOL)] : [sprite(WARM_INK), sprite(COOL_INK)];
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    for (const point of points) {
      const span = height + 60;
      let y = (point.y * height - point.vy * time - scroll * (point.depth === 2 ? 0.26 : point.depth === 1 ? 0.14 : 0.06)) % span;
      if (y < -30) y += span;
      const x = point.x * width + Math.sin(time * 0.24 + point.phase) * point.sway;
      const alpha = point.a * (0.62 + 0.38 * Math.sin(time * point.tw + point.phase));
      const size = point.r * 8;
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.drawImage(sprites[point.cool ? 1 : 0], x - size / 2, y - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
  };

  const loop = (now) => {
    frame = window.requestAnimationFrame(loop);
    if (document.hidden || now - last < FRAME_MS) return;
    last = now;
    paint(now);
  };

  const stop = () => {
    if (frame) window.cancelAnimationFrame(frame);
    frame = 0;
  };

  const run = () => {
    stop();
    if (stillQuery.matches || document.hidden) {
      paint(performance.now());
      return;
    }
    frame = window.requestAnimationFrame(loop);
  };

  const fit = () => {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, width < 720 ? 1.5 : 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    points = makePoints(width < 720 ? NARROW : WIDE);
  };

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
    else run();
  });
  stillQuery.addEventListener?.("change", run);
  lightQuery.addEventListener?.("change", () => paint(performance.now()));

  let resize = 0;
  window.addEventListener(
    "resize",
    () => {
      window.clearTimeout(resize);
      resize = window.setTimeout(() => {
        fit();
        run();
      }, 180);
    },
    { passive: true },
  );

  fit();
  paint(performance.now());
  run();
}
