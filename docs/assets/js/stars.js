// Uplift — the star field. Gold and cool points in three depths, drawn above
// the hero picture so the light adds to it. About 8 to 20 px a second, a slow
// pulse on every third point, a still field for less motion, and no frames
// while the tab is hidden.
//
// All motion runs in one requestAnimationFrame loop with a frame-time step.
// The scroll listener only stores the target; the field eases toward it with
// the same step, so a phone that reports the scroll in bursts still shows one
// fluid move and no jump at each tick. Nothing is read from layout in the
// frame: the size is cached, the stars are made once, and the frame only
// draws. The stars are pixels on one canvas, so they move in the canvas
// transform, never with top, left or margin, and the canvas stays on its own
// compositor layer. On a slow device the field drops points instead of frames.

const WIDE = 220;
const NARROW = 110;
// A frame longer than this means the device is busy; enough of them in a row
// and the field gets lighter. A long pause must never jump the stars.
const SLOW_MS = 22;
const SLOW_FRAMES = 45;
const MIN_POINTS = 48;
const MAX_DT = 0.05;
// How fast the field catches up with the scroll. Higher is tighter.
const EASE = 9;

const WARM = "246,222,168";
const COOL = "162,204,238";
const WARM_INK = "110,68,16";
const COOL_INK = "34,66,104";

/** One soft dot as a sprite: drawImage is much cheaper than a blur per point. */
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
      // Cached, so the frame does no branching for the depth.
      parallax: depth === 2 ? 0.9 : depth === 1 ? 0.5 : 0.25,
      // Near points are 1.6 to 2.6 px wide with a 6 to 14 px glow.
      core: near ? 1.6 + Math.random() : mid ? 1 + Math.random() * 0.5 : 0.5 + Math.random() * 0.4,
      glow: near ? 6 + Math.random() * 8 : mid ? 3.5 + Math.random() * 2.5 : 2.2 + Math.random() * 1.4,
      a: near ? 0.82 + Math.random() * 0.18 : mid ? 0.55 + Math.random() * 0.25 : 0.32 + Math.random() * 0.23,
      // Drift: 8 to 20 px a second, faster when it is nearer.
      vy: near ? 14 + Math.random() * 6 : mid ? 10 + Math.random() * 4 : 8 + Math.random() * 2,
      sway: near ? 6 + Math.random() * 5 : mid ? 4 + Math.random() * 4 : 2 + Math.random() * 3,
      phase: Math.random() * Math.PI * 2,
      tw: 0.8 + Math.random() * 1.6,
      // Roughly 30 percent breathe in size and brightness, slowly.
      pulse: Math.random() < 0.3,
      pulseRate: 0.9 + Math.random() * 0.9,
      // Four gold to one pale blue.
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
  // Above the hero picture and under the text: the header and the page text
  // paint after it, the picture sits at z-index 0. A fixed layer, so the
  // screen blend adds to the photo and to the cream sections alike.
  // The page wrapper holds the header, the hero and the footer. The canvas
  // goes before it, so cards and text that build their own layer stay above.
  const anchor = document.querySelector("body > .page") ||
    document.querySelector("body > .site-header") ||
    document.body.firstElementChild;
  document.body.insertBefore(canvas, anchor || null);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const lightQuery = window.matchMedia ? window.matchMedia("(prefers-color-scheme: light)") : { matches: false, addEventListener: null };
  const stillQuery = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false, addEventListener: null };
  const isLight = () => root.dataset.theme === "light" || (!root.dataset.theme && lightQuery.matches);
  const still = () => Boolean(stillQuery.matches);

  const start = performance.now();
  let width = 0;
  let height = 0;
  let span = 0;
  let dpr = 1;
  let points = [];
  let sprites = null;
  let darkSprites = null;
  let frame = 0;
  let last = 0;
  let slow = 0;
  // The scroll listener writes this one number and nothing else.
  let scrollTarget = window.scrollY || 0;
  let scrollSmooth = scrollTarget;

  const paint = (now, dt) => {
    const time = (now - start) / 1000;
    // Frame-time ease: the same feel at 60 or 120 frames a second.
    scrollSmooth += (scrollTarget - scrollSmooth) * (still() ? 1 : 1 - Math.exp(-dt * EASE));
    if (Math.abs(scrollTarget - scrollSmooth) < 0.1) scrollSmooth = scrollTarget;
    const dark = !isLight();
    if (!sprites || darkSprites !== dark) {
      darkSprites = dark;
      sprites = dark ? [sprite(WARM), sprite(COOL)] : [sprite(WARM_INK), sprite(COOL_INK)];
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const wrap = span;
    for (let i = 0; i < points.length; i += 1) {
      const point = points[i];
      let y = ((point.y * height - point.vy * time - scrollSmooth * point.parallax) % wrap + wrap) % wrap - 40;
      const x = point.x * width + Math.sin(time * 0.24 + point.phase) * point.sway;
      const breathe = point.pulse ? 0.78 + 0.32 * Math.sin(time * point.pulseRate + point.phase) : 1;
      const alpha = point.a * (0.82 + 0.18 * Math.sin(time * point.tw + point.phase)) * breathe;
      const glow = point.glow * (point.pulse ? 0.85 + 0.3 * breathe : 1);
      const size = glow * 2;
      const spriteIndex = point.cool ? 1 : 0;
      const core = Math.max(0.5, point.core * (point.pulse ? 0.9 + 0.2 * breathe : 1));
      ctx.globalAlpha = alpha > 1 ? 1 : alpha < 0 ? 0 : alpha;
      ctx.drawImage(sprites[spriteIndex], x - size / 2, y - size / 2, size, size);
      // A small, bright core so the point reads at arm's length.
      ctx.beginPath();
      ctx.arc(x, y, core, 0, Math.PI * 2);
      ctx.fillStyle = point.cool ? "rgb(162,204,238)" : "rgb(246,222,168)";
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  /** Fewer points, never fewer frames: the field thins on a slow device. */
  const thin = () => {
    if (points.length <= MIN_POINTS) return;
    points = points.slice(0, Math.max(MIN_POINTS, Math.floor(points.length * 0.6)));
  };

  const loop = (now) => {
    frame = window.requestAnimationFrame(loop);
    if (document.hidden || still()) {
      last = 0;
      return;
    }
    const step = last ? now - last : 0;
    last = now;
    const dt = step ? Math.min(step / 1000, MAX_DT) : 1 / 60;
    // A frame that takes too long means a busy device. Enough of them and the
    // field drops points, so the frame stays short.
    if (step > SLOW_MS) {
      slow += 1;
      if (slow >= SLOW_FRAMES) {
        thin();
        slow = 0;
      }
    } else if (slow > 0) {
      slow -= 1;
    }
    paint(now, dt);
  };

  const stop = () => {
    if (frame) window.cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
  };

  const run = () => {
    stop();
    scrollTarget = window.scrollY || 0;
    scrollSmooth = scrollTarget;
    if (still() || document.hidden) {
      paint(performance.now(), 0);
      return;
    }
    frame = window.requestAnimationFrame(loop);
  };

  const fit = () => {
    width = window.innerWidth;
    height = window.innerHeight;
    span = height + 80;
    dpr = Math.min(window.devicePixelRatio || 1, width < 720 ? 1.5 : 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    points = makePoints(width < 720 ? NARROW : WIDE);
    slow = 0;
  };

  // The only listener for the scroll: it records the target and does no work.
  window.addEventListener("scroll", () => {
    scrollTarget = window.scrollY || 0;
  }, { passive: true });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
    else run();
  });
  stillQuery.addEventListener?.("change", run);
  lightQuery.addEventListener?.("change", () => {
    if (still() || document.hidden) paint(performance.now(), 0);
  });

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
  run();
}
