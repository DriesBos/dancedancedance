/**
 * Segments engine: a rectangle split again and again by straight cuts, each
 * line drawn as it lands. Plain canvas 2D, no dependencies.
 *
 * The function must stay self-contained (no imports, nothing from outside its
 * body): the embed snippet carries it as source through toString(). Geometry
 * lives in CSS pixels; `scale` only sharpens the drawing, so the same seed
 * and size give the same picture at any resolution (that is how the PNG
 * export works).
 */
export type SegmentsEngineSettings = {
  /** Degrees the cuts turn away from vertical and horizontal. */
  angle: number;
  /** 0–1: chance a square-ish region is cut vertically rather than horizontally. */
  verticalBias: number;
  /** 0–1: how evenly the right to be cut next passes to both halves. */
  fairness: number;
  /** 0–1: how evenly cuts spread over large and small regions. */
  uniformity: number;
  /** Line width in CSS px. */
  thickness: number;
  /** 1–100 on a curve: cuts per second = 6000 ** (speed / 100), so 1 is about one a second and 100 is 6000. */
  speed: number;
  /** Cuts in one drawing. */
  cuts: number;
  /** 1: start a new drawing after a short pause when one is done. */
  loop: number;
  /** 0–1: chance a cut fills one of its halves. */
  fill: number;
  /** Degrees each cut's colour may drift from the set colours. */
  hueSpread: number;
  /** 1: no ground, the canvas stays see-through (the page shows behind it). */
  transparent: number;
  /** #rrggbb */
  background: string;
  line: string;
  /** Fill colours, #rrggbb; each fill takes one at random. */
  palette: string[];
  seed: number;
};

export type SegmentsEngine = ReturnType<typeof segmentsEngine>;

export function segmentsEngine(canvas: HTMLCanvasElement, initial: SegmentsEngineSettings) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const context: CanvasRenderingContext2D = ctx;

  type Point = { x: number; y: number };
  type Region = {
    poly: Point[];
    area: number;
    x: number;
    y: number;
    w: number;
    h: number;
    weight: number;
    failures: number;
  };
  type Cut = { a: Point; b: Point; poly: Point[]; f: number; h: number; c: number };

  const EPS = 1e-9;
  const PEPS = 1e-6;
  const MIN_SPLIT_AREA = 9;
  const MIN_SPLIT_SIZE = 3;
  const ATTEMPTS = 24;
  const REGION_TRIES = 8;
  const MAX_FAILURES = 2;
  const BUCKETS_PER_LOG2 = 4;
  const BUCKETS = 128;
  const NEAR_SQUARE = 0.75;
  const LOOP_PAUSE = 2.5;

  let settings: SegmentsEngineSettings = { ...initial, palette: [...initial.palette] };
  let width = 1;
  let height = 1;
  let scale = 1;
  let run = 0;
  let random = () => 0.5;
  let cuts: Cut[] = [];
  let buckets: Region[][] = [];
  let bucketWeights: number[] = [];
  let poolCount = 0;
  let budget = 0;
  let stuck = false;
  let pause = 0;

  // ——— Random numbers: one stream per seed and run.
  const mulberry = (start: number) => {
    let a = start >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  // ——— Geometry.
  const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
  const signedArea = (poly: Point[]) => {
    let s = 0;
    for (let i = 0; i < poly.length; i += 1) {
      const p = poly[i]!;
      const q = poly[(i + 1) % poly.length]!;
      s += p.x * q.y - q.x * p.y;
    }
    return s / 2;
  };
  const centroid = (poly: Point[]): Point => {
    const area = signedArea(poly);
    let x = 0;
    let y = 0;
    if (Math.abs(area) < EPS) {
      for (const p of poly) {
        x += p.x;
        y += p.y;
      }
      return { x: x / poly.length, y: y / poly.length };
    }
    for (let i = 0; i < poly.length; i += 1) {
      const p = poly[i]!;
      const q = poly[(i + 1) % poly.length]!;
      const c = p.x * q.y - q.x * p.y;
      x += (p.x + q.x) * c;
      y += (p.y + q.y) * c;
    }
    return { x: x / (6 * area), y: y / (6 * area) };
  };
  const inside = (pt: Point, poly: Point[]) => {
    let sign = 0;
    for (let i = 0; i < poly.length; i += 1) {
      const p = poly[i]!;
      const q = poly[(i + 1) % poly.length]!;
      const c = (q.x - p.x) * (pt.y - p.y) - (q.y - p.y) * (pt.x - p.x);
      const s = c > EPS ? 1 : c < -EPS ? -1 : 0;
      if (!s) continue;
      if (!sign) sign = s;
      else if (sign !== s) return false;
    }
    return true;
  };
  const clean = (points: Point[]) => {
    const out: Point[] = [];
    for (const p of points) {
      const last = out[out.length - 1];
      if (!last || Math.hypot(p.x - last.x, p.y - last.y) > PEPS) out.push(p);
    }
    const first = out[0];
    const last = out[out.length - 1];
    if (out.length >= 2 && first && last && Math.hypot(first.x - last.x, first.y - last.y) <= PEPS) out.pop();
    return out;
  };
  // Keep one side of the line through `o` with normal `n`.
  const clip = (poly: Point[], o: Point, n: Point, positive: boolean) => {
    const side = (p: Point) => (p.x - o.x) * n.x + (p.y - o.y) * n.y;
    const keep = (s: number) => (positive ? s >= -EPS : s <= EPS);
    const out: Point[] = [];
    for (let i = 0; i < poly.length; i += 1) {
      const p = poly[i]!;
      const q = poly[(i + 1) % poly.length]!;
      const sp = side(p);
      const sq = side(q);
      if (keep(sp)) out.push(p);
      if (keep(sp) !== keep(sq) && Math.abs(sp - sq) > EPS) {
        const t = sp / (sp - sq);
        out.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
      }
    }
    return clean(out);
  };
  // The longest piece of the line through `o` along `d` inside the polygon.
  const chord = (poly: Point[], o: Point, d: Point): [Point, Point] | null => {
    const hits: Point[] = [];
    for (let i = 0; i < poly.length; i += 1) {
      const a = poly[i]!;
      const b = poly[(i + 1) % poly.length]!;
      const ex = b.x - a.x;
      const ey = b.y - a.y;
      const den = d.x * ey - d.y * ex;
      if (Math.abs(den) < EPS) continue;
      const rx = a.x - o.x;
      const ry = a.y - o.y;
      const t = (rx * ey - ry * ex) / den;
      const u = (rx * d.y - ry * d.x) / den;
      if (u < -PEPS || u > 1 + PEPS) continue;
      const hit = { x: o.x + d.x * t, y: o.y + d.y * t };
      if (!hits.some((h) => Math.hypot(h.x - hit.x, h.y - hit.y) <= PEPS)) hits.push(hit);
    }
    if (hits.length < 2) return null;
    let best: [Point, Point] | null = null;
    let far = -1;
    for (let i = 0; i < hits.length; i += 1) {
      for (let j = i + 1; j < hits.length; j += 1) {
        const p = hits[i]!;
        const q = hits[j]!;
        const dist = (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
        if (dist > far) {
          far = dist;
          best = [p, q];
        }
      }
    }
    return best;
  };
  const region = (poly: Point[], weight = 1): Region | null => {
    const area = Math.abs(signedArea(poly));
    if (area < 1e-6) return null;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of poly) {
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x);
      maxY = Math.max(maxY, p.y);
    }
    return { poly, area, x: minX, y: minY, w: maxX - minX, h: maxY - minY, weight, failures: 0 };
  };
  const splittable = (r: Region) => r.area >= MIN_SPLIT_AREA && (r.w >= MIN_SPLIT_SIZE || r.h >= MIN_SPLIT_SIZE);

  // ——— The pool of regions still to cut, bucketed by area.
  const bucketOf = (area: number) =>
    Math.max(0, Math.min(BUCKETS - 1, Math.floor(Math.log2(Math.max(1, area)) * BUCKETS_PER_LOG2)));
  const add = (r: Region | null) => {
    if (!r || !splittable(r)) return;
    const b = bucketOf(r.area);
    buckets[b]!.push(r);
    bucketWeights[b] = bucketWeights[b]! + r.weight;
    poolCount += 1;
  };
  const take = () => {
    if (!poolCount) return null;
    // Uniformity limits the choice to the largest regions.
    const target = Math.max(1, Math.ceil(poolCount * (1 - 0.9 * clamp01(settings.uniformity))));
    const eligible: number[] = [];
    let counted = 0;
    for (let b = BUCKETS - 1; b >= 0 && counted < target; b -= 1) {
      const size = buckets[b]!.length;
      if (!size) continue;
      eligible.push(b);
      counted += size;
    }
    let total = 0;
    for (const b of eligible) total += bucketWeights[b]!;
    let chosen = eligible[eligible.length - 1]!;
    let threshold = random() * (total > 0 ? total : counted);
    for (const b of eligible) {
      threshold -= total > 0 ? bucketWeights[b]! : buckets[b]!.length;
      if (threshold <= 0) {
        chosen = b;
        break;
      }
    }
    const bucket = buckets[chosen]!;
    const weight = bucketWeights[chosen]!;
    let index = bucket.length - 1;
    if (weight > 0) {
      let t = random() * weight;
      for (let i = 0; i < bucket.length; i += 1) {
        t -= bucket[i]!.weight;
        if (t <= 0) {
          index = i;
          break;
        }
      }
    } else {
      index = Math.floor(random() * bucket.length);
    }
    const r = bucket[index]!;
    bucket[index] = bucket[bucket.length - 1]!;
    bucket.pop();
    bucketWeights[chosen] = Math.max(0, weight - r.weight);
    poolCount -= 1;
    return r;
  };

  // ——— One cut.
  const chooseVertical = (r: Region) => {
    const v = r.w >= MIN_SPLIT_SIZE;
    const h = r.h >= MIN_SPLIT_SIZE;
    if (v !== h) return v;
    if (Math.min(r.w, r.h) / Math.max(r.w, r.h) > NEAR_SQUARE) return random() < clamp01(settings.verticalBias);
    return r.w >= r.h;
  };
  const anchor = (r: Region, vertical: boolean): Point => {
    const margin = Math.min(r.w, r.h) * 0.05;
    for (let i = 0; i < ATTEMPTS; i += 1) {
      const along = 0.1 + random() * 0.8;
      const across = random();
      const pt = vertical
        ? { x: r.x + margin + across * Math.max(0, r.w - margin * 2), y: r.y + along * r.h }
        : { x: r.x + along * r.w, y: r.y + margin + across * Math.max(0, r.h - margin * 2) };
      if (inside(pt, r.poly)) return pt;
    }
    return centroid(r.poly);
  };
  const trySplit = (r: Region) => {
    if (!splittable(r)) return null;
    const turn = (settings.angle * Math.PI) / 180;
    for (let i = 0; i < ATTEMPTS; i += 1) {
      const vertical = chooseVertical(r);
      const base = vertical ? Math.PI / 2 : 0;
      const d = { x: Math.cos(base + turn), y: Math.sin(base + turn) };
      const o = anchor(r, vertical);
      const n = { x: -d.y, y: d.x };
      const a = region(clip(r.poly, o, n, true));
      const b = region(clip(r.poly, o, n, false));
      if (!a || !b || a.poly.length < 3 || b.poly.length < 3) continue;
      const line = chord(r.poly, o, d);
      if (!line) continue;
      return { a, b, line };
    }
    return null;
  };
  const cut = (): Cut | null => {
    const skipped: Region[] = [];
    let result: ReturnType<typeof trySplit> = null;
    let parent: Region | null = null;
    for (let tries = 0; poolCount > 0 && tries < REGION_TRIES; tries += 1) {
      const r = take();
      if (!r) break;
      result = trySplit(r);
      if (result) {
        parent = r;
        break;
      }
      r.failures += 1;
      if (r.failures < MAX_FAILURES) skipped.push(r);
    }
    for (const r of skipped) add(r);
    if (!result || !parent) return null;
    // Fairness: how evenly the parent's weight passes to its halves.
    const fair = clamp01(settings.fairness);
    const share = 0.5 + (random() * 2 - 1) * (0.5 - 0.5 * fair);
    const scaled = parent.weight * (1 - fair) + fair;
    result.a.weight = scaled * share;
    result.b.weight = scaled * (1 - share);
    add(result.a);
    add(result.b);
    const fillSide = random() < 0.5 ? result.a : result.b;
    return { a: result.line[0], b: result.line[1], poly: fillSide.poly, f: random(), h: random() * 2 - 1, c: random() };
  };

  // ——— Colour: each cut may drift in hue from the set colours.
  const toHsl = (hex: string) => {
    const n = parseInt(hex.slice(1), 16);
    const r = ((n >> 16) & 255) / 255;
    const g = ((n >> 8) & 255) / 255;
    const b = (n & 255) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    let h = 0;
    let s = 0;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      h *= 60;
    }
    return { h, s: s * 100, l: l * 100 };
  };
  let lineHsl = toHsl(settings.line);
  let paletteHsl = settings.palette.map(toHsl);
  const tint = (base: { h: number; s: number; l: number }, hex: string, drift: number) =>
    settings.hueSpread > 0 ? `hsl(${base.h + drift * settings.hueSpread} ${base.s}% ${base.l}%)` : hex;

  const paint = (c: Cut) => {
    if (c.f < settings.fill && settings.palette.length) {
      context.beginPath();
      c.poly.forEach((p, i) => (i ? context.lineTo(p.x, p.y) : context.moveTo(p.x, p.y)));
      context.closePath();
      const index = Math.min(settings.palette.length - 1, Math.floor(c.c * settings.palette.length));
      context.fillStyle = tint(paletteHsl[index]!, settings.palette[index]!, c.h);
      context.fill();
    }
    if (settings.thickness > 0) {
      context.beginPath();
      context.moveTo(c.a.x, c.a.y);
      context.lineTo(c.b.x, c.b.y);
      context.strokeStyle = tint(lineHsl, settings.line, c.h);
      context.stroke();
    }
  };
  const prepare = () => {
    context.setTransform(scale, 0, 0, scale, 0, 0);
    context.globalAlpha = 1;
    context.lineWidth = settings.thickness;
    context.lineCap = 'butt';
    context.lineJoin = 'miter';
  };
  const redraw = () => {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.globalAlpha = 1;
    context.clearRect(0, 0, canvas.width, canvas.height);
    if (!settings.transparent) {
      context.fillStyle = settings.background;
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
    prepare();
    for (const c of cuts) paint(c);
  };

  // ——— A drawing.
  const restart = (nextRun = run) => {
    run = nextRun;
    random = mulberry((Math.floor(settings.seed) * 7919 + run * 104729 + 1) >>> 0);
    cuts = [];
    buckets = Array.from({ length: BUCKETS }, () => []);
    bucketWeights = new Array(BUCKETS).fill(0);
    poolCount = 0;
    budget = 0;
    stuck = false;
    pause = 0;
    add(region([{ x: 0, y: 0 }, { x: width, y: 0 }, { x: width, y: height }, { x: 0, y: height }]));
    redraw();
  };
  const grow = (count: number) => {
    prepare();
    for (let i = 0; i < count && cuts.length < settings.cuts; i += 1) {
      const c = cut();
      if (!c) {
        stuck = true;
        break;
      }
      cuts.push(c);
      paint(c);
    }
  };
  const done = () => stuck || cuts.length >= settings.cuts;

  const GEOMETRY = ['angle', 'verticalBias', 'fairness', 'uniformity', 'seed'] as const;

  return {
    /** Size in CSS px; `pixelScale` sets the canvas resolution (devicePixelRatio, or more for a PNG). */
    resize(cssWidth: number, cssHeight: number, pixelScale: number) {
      scale = pixelScale > 0 ? pixelScale : 1;
      width = Math.max(1, cssWidth);
      height = Math.max(1, cssHeight);
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      restart(0);
    },
    /** Line, colour and count changes repaint; changes to how it cuts start over. */
    setSettings(next: SegmentsEngineSettings) {
      const fresh = GEOMETRY.some((key) => next[key] !== settings[key]);
      settings = { ...next, palette: [...next.palette] };
      lineHsl = toHsl(settings.line);
      paletteHsl = settings.palette.map(toHsl);
      if (fresh) {
        restart(0);
        return;
      }
      if (cuts.length > settings.cuts) cuts.length = settings.cuts;
      redraw();
    },
    /** Advance by `seconds` of time; returns true when something was drawn. */
    step(seconds: number) {
      if (done()) {
        if (!settings.loop) return false;
        pause += seconds;
        if (pause < LOOP_PAUSE) return false;
        restart(run + 1);
        return true;
      }
      budget += settings.speed > 0 ? seconds * Math.pow(6000, settings.speed / 100) : 0;
      const count = Math.floor(budget);
      if (count <= 0) return false;
      budget -= count;
      grow(count);
      return true;
    },
    /** Draw the whole drawing at once (reduced motion). */
    finish() {
      grow(settings.cuts - cuts.length);
    },
    /** Rebuild a given drawing up to `count` cuts, e.g. to export the live one bigger. */
    replay(state: { run: number; count: number }) {
      restart(state.run);
      grow(state.count);
    },
    restart() {
      restart(0);
    },
    getState() {
      return { run, count: cuts.length, done: done() };
    },
  };
}
