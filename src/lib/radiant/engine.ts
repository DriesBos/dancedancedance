import type { EngineSettings } from './settings';

export type RadiantState = { angle: number; time: number; intro: number };

export type RadiantEngine = {
  setSettings: (settings: EngineSettings) => void;
  /** Canvas size in device pixels. */
  resize: (width: number, height: number) => void;
  /** Moves the animation on by this many seconds: spin, length motion, grow-in. */
  step: (seconds: number) => void;
  draw: () => void;
  /** True while something moves: spin, length motion or a grow-in. */
  isAnimating: () => boolean;
  /** Starts the grow-in: rays grow out from the sun one after another. */
  growIn: () => void;
  /** Turn (radians), motion clock (seconds) and grow-in progress, so an export can match the stage. */
  getState: () => RadiantState;
  setState: (state: RadiantState) => void;
  /** The current picture as an SVG document, at the canvas size. */
  svg: () => string;
};

/**
 * Radiant: rays from a sun, drawn on a 2D canvas or written as SVG.
 * Self-contained on purpose: the embed snippet carries this function as
 * source (radiantEngine.toString()), so it may not use imports or helpers
 * from outside its body.
 */
export function radiantEngine(canvas: HTMLCanvasElement): RadiantEngine | null {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  let settings: EngineSettings | null = null;
  let width = canvas.width || 1;
  let height = canvas.height || 1;
  let angle = 0;
  let time = 0;
  // Grow-in clock in seconds; INTRO and above is done.
  const INTRO = 2.4;
  let intro = INTRO;

  type Quad = [number, number, number, number, number, number, number, number];
  type Dot = [number, number, number];

  // Same seed, same picture: a hash, not Math.random.
  const rand = (index: number, salt: number, seed: number) => {
    const x = Math.sin(index * 127.1 + salt * 311.7 + seed * 74.7) * 43758.5453;
    return x - Math.floor(x);
  };

  const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

  /**
   * Distance from the sun (x, y) along (c, n) to where the ray leaves the
   * end shape, centred on the canvas: a frame (rectangle) or a circle.
   * The rays always start at the sun, even when it sits outside the shape.
   */
  const exit = (s: EngineSettings, x: number, y: number, c: number, n: number) => {
    const half = Math.min(width, height) / 2;
    const cx = width / 2;
    const cy = height / 2;
    if (s.ends === 1) {
      const r = s.reach * half;
      const dx = x - cx;
      const dy = y - cy;
      const b = dx * c + dy * n;
      const q = b * b - (dx * dx + dy * dy - r * r);
      return q < 0 ? -1 : -b + Math.sqrt(q);
    }
    const hw = (width / 2) * s.reach * s.frameWidth;
    const hh = (height / 2) * s.reach * s.frameHeight;
    const tx = c > 1e-9 ? (cx + hw - x) / c : c < -1e-9 ? (cx - hw - x) / c : Infinity;
    const ty = n > 1e-9 ? (cy + hh - y) / n : n < -1e-9 ? (cy - hh - y) / n : Infinity;
    return Math.min(tx, ty);
  };

  /** Everything to draw, in pixels. */
  const build = (s: EngineSettings) => {
    const half = Math.min(width, height) / 2;
    const unit = half / 500;
    const cx = s.x * width;
    const cy = s.y * height;
    const discR = s.disc * half;
    // No disc: rays meet in the very centre.
    const start = discR > 0 ? discR + s.gap * unit : 0;
    const rays: Quad[] = [];
    const dots: Dot[] = [];
    const count = Math.round(s.rays);
    const full = s.arc >= 359.5;
    const arc = (s.arc / 180) * Math.PI;
    // The fan is centred on up.
    const aim = -Math.PI / 2;
    const omega = (Math.PI * 2) / 8;
    for (let i = 0; i < count; i += 1) {
      const jitter = (rand(i, 1, s.seed) - 0.5) * s.spacing;
      const along = full ? (i + jitter) / count : (i + 0.5 + jitter) / count;
      const a = aim + angle + (full ? along * Math.PI * 2 : (along - 0.5) * arc);
      const c = Math.cos(a);
      const n = Math.sin(a);
      const edge = exit(s, cx, cy, c, n);
      if (edge <= start) continue;
      let f = 1 - s.irregular * Math.pow(rand(i, 2, s.seed), 1.3);
      if (i % 2 === 1) f *= 1 - s.alternate;
      // Length motion: breathe together, a wave around the sun, a shimmer per ray.
      const theta = along * Math.PI * 2;
      f -= s.breathe * f * (0.5 - 0.5 * Math.cos(omega * time));
      f -= s.wave * f * (0.5 + 0.5 * Math.sin(Math.round(s.waves) * theta - omega * time));
      f -= s.shimmer * f * (0.5 + 0.5 * Math.sin(omega * time * (0.6 + 1.6 * rand(i, 4, s.seed)) + rand(i, 5, s.seed) * 6.283));
      if (intro < INTRO) {
        const delay = (i / Math.max(1, count)) * (INTRO - 1.2);
        f *= ease((intro - delay) / 1.2);
      }
      const end = start + (edge - start) * Math.max(0, f);
      if (end - start < 0.01) continue;
      const w = (s.thickness * unit * (1 - s.variation * 0.85 * rand(i, 3, s.seed))) / 2;
      rays.push([
        cx + c * start - n * w, cy + n * start + c * w,
        cx + c * end - n * w, cy + n * end + c * w,
        cx + c * end + n * w, cy + n * end - c * w,
        cx + c * start + n * w, cy + n * start - c * w,
      ]);
      if (s.dots > 0) dots.push([cx + c * end, cy + n * end, s.dots * unit]);
    }
    return { cx, cy, unit, discR, rays, dots };
  };

  const draw = () => {
    const s = settings;
    if (!s) return;
    const g = build(s);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = s.background;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = s.rayColor;
    ctx.beginPath();
    for (const p of g.rays) {
      ctx.moveTo(p[0], p[1]);
      ctx.lineTo(p[2], p[3]);
      ctx.lineTo(p[4], p[5]);
      ctx.lineTo(p[6], p[7]);
      ctx.closePath();
    }
    ctx.fill();
    // Dots get their own fill, so a dot over a ray end never cancels it out.
    if (g.dots.length) {
      ctx.beginPath();
      for (const d of g.dots) {
        ctx.moveTo(d[0] + d[2], d[1]);
        ctx.arc(d[0], d[1], d[2], 0, Math.PI * 2);
      }
      ctx.fill();
    }
    if (g.discR > 0) {
      ctx.beginPath();
      ctx.arc(g.cx, g.cy, g.discR, 0, Math.PI * 2);
      if (s.ring) {
        ctx.strokeStyle = s.rayColor;
        ctx.lineWidth = Math.max(1, s.thickness * g.unit);
        ctx.stroke();
      } else {
        // A solid disc is the background colour: the rays stop around it.
        ctx.fillStyle = s.background;
        ctx.fill();
      }
    }
  };

  const svg = () => {
    const s = settings;
    if (!s) return '';
    const g = build(s);
    const r = (value: number) => String(Math.round(value * 100) / 100);
    const circle = (d: Dot) =>
      `M${r(d[0] + d[2])} ${r(d[1])}a${r(d[2])} ${r(d[2])} 0 1 0 ${r(-2 * d[2])} 0a${r(d[2])} ${r(d[2])} 0 1 0 ${r(2 * d[2])} 0z`;
    const rays = g.rays
      .map((p) => `M${r(p[0])} ${r(p[1])}L${r(p[2])} ${r(p[3])}L${r(p[4])} ${r(p[5])}L${r(p[6])} ${r(p[7])}z`)
      .join('');
    const parts = [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
      `<rect width="${width}" height="${height}" fill="${s.background}"/>`,
    ];
    if (rays) parts.push(`<path fill="${s.rayColor}" d="${rays}"/>`);
    if (g.dots.length) parts.push(`<path fill="${s.rayColor}" d="${g.dots.map(circle).join('')}"/>`);
    if (g.discR > 0) {
      parts.push(
        s.ring
          ? `<circle cx="${r(g.cx)}" cy="${r(g.cy)}" r="${r(g.discR)}" fill="none" stroke="${s.rayColor}" stroke-width="${r(Math.max(1, s.thickness * g.unit))}"/>`
          : `<circle cx="${r(g.cx)}" cy="${r(g.cy)}" r="${r(g.discR)}" fill="${s.background}"/>`,
      );
    }
    parts.push('</svg>');
    return parts.join('\n');
  };

  return {
    setSettings: (next) => {
      settings = next;
    },
    resize: (nextWidth, nextHeight) => {
      width = Math.max(1, Math.round(nextWidth));
      height = Math.max(1, Math.round(nextHeight));
      canvas.width = width;
      canvas.height = height;
    },
    step: (seconds) => {
      if (!settings) return;
      angle = (angle + (settings.spin / 60) * Math.PI * 2 * seconds) % (Math.PI * 2);
      time = (time + seconds * settings.tempo) % 7200;
      if (intro < INTRO) intro = Math.min(INTRO, intro + seconds);
    },
    draw,
    isAnimating: () =>
      !!settings &&
      (settings.spin !== 0 ||
        (settings.tempo > 0 && settings.breathe + settings.wave + settings.shimmer > 0) ||
        intro < INTRO),
    growIn: () => {
      intro = 0;
    },
    getState: () => ({ angle, time, intro }),
    setState: (state) => {
      angle = state.angle;
      time = state.time;
      intro = state.intro;
    },
    svg,
  };
}
