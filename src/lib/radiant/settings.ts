/**
 * Radiant settings: what the controls change, their ranges and the defaults.
 * Lengths are in units of a thousandth of the canvas's shorter side, so a
 * 4K PNG shows the same picture as the stage, only sharper.
 */

/** Where the rays end: a rectangle that follows the canvas, or a circle. */
export type EndShape = 'frame' | 'circle';
export type DiscStyle = 'solid' | 'ring';

export const SCHEME_NAMES = ['gold', 'silver', 'radiant', 'ember', 'ink'] as const;
export type SchemeName = (typeof SCHEME_NAMES)[number];
/** `custom` keeps the colours as set. */
export type SchemeChoice = SchemeName | 'custom';

export type Palette = {
  /** #rrggbb */
  background: string;
  rays: string;
  disc: string;
};

/**
 * Colour schemes. Gold on black is the foil print the tool started from;
 * Radiant is the old RADIANT site theme (red-orange on a blue-grey).
 */
export const SCHEMES: Record<SchemeName, Palette> = {
  gold: { background: '#151413', rays: '#cfad6a', disc: '#0b0b0a' },
  silver: { background: '#0f1114', rays: '#d7dbe0', disc: '#060708' },
  radiant: { background: '#d9d8df', rays: '#fa5942', disc: '#fa5942' },
  ember: { background: '#1b0805', rays: '#ff6a2c', disc: '#050100' },
  ink: { background: '#f3f0e9', rays: '#161616', disc: '#161616' },
};

export const SCHEME_LABELS: Record<SchemeName, string> = {
  gold: 'Gold',
  silver: 'Silver',
  radiant: 'Radiant',
  ember: 'Ember',
  ink: 'Ink',
};

export type RadiantSettings = {
  /** Number of rays. */
  rays: number;
  /** Where the sun sits, as a share of the canvas width and height. */
  x: number;
  y: number;
  /** How much of the circle the rays fan over, in degrees, centred on up; 180 is a rising sun. */
  arc: number;
  /** Frame size, as a share of the canvas width and height (times reach). */
  frameWidth: number;
  frameHeight: number;
  /** Every other ray this much shorter, 0 to 1. */
  alternate: number;
  discStyle: DiscStyle;
  /** Length motion: all rays grow and shrink together, 0 to 1. */
  breathe: number;
  /** Length motion: a wave of shorter rays travelling round the sun, 0 to 1. */
  wave: number;
  /** Number of crests in the wave. */
  waves: number;
  /** Length motion: each ray flickers on its own rhythm, 0 to 1. */
  shimmer: number;
  /** Speed of the length motion; one breath is 8 seconds at 1. */
  tempo: number;
  /** Rays grow out from the sun when the page opens. */
  growIn: boolean;
  /** How far the rays reach, 1 is the edge of the canvas (frame) or its shorter side (circle). */
  reach: number;
  ends: EndShape;
  /** How much shorter some rays end, 0 all even, 1 some barely leave the sun. */
  irregular: number;
  /** Width of a ray, in units. */
  thickness: number;
  /** How much the width differs from ray to ray, 0 to 1. */
  variation: number;
  /** How far rays move from even spacing, 0 to 1 of the space between two rays. */
  spacing: number;
  /** Radius of the sun disc, as a share of half the shorter side; 0 none. */
  disc: number;
  /** Space between the disc and where the rays start, in units. */
  gap: number;
  /** Radius of a dot at the end of each ray, in units; 0 none. */
  dots: number;
  /** Turns per minute; negative turns the other way, 0 stands still. */
  spin: number;
  scheme: SchemeChoice;
  background: string;
  rayColor: string;
  discColor: string;
  /** Picks another set of ray lengths and widths. */
  seed: number;
};

export type NumberKey = {
  [K in keyof RadiantSettings]: RadiantSettings[K] extends number ? K : never;
}[keyof RadiantSettings];
export type ColorKey = 'background' | 'rayColor' | 'discColor';

/** Gold foil on black: a centred sun, dense fine rays ending in a circle. */
export const RADIANT_DEFAULTS: RadiantSettings = {
  rays: 419,
  x: 0.5,
  y: 0.5,
  arc: 360,
  frameWidth: 1,
  frameHeight: 1,
  alternate: 0,
  discStyle: 'solid',
  breathe: 0,
  wave: 0,
  waves: 3,
  shimmer: 0.4,
  tempo: 1,
  growIn: false,
  reach: 1,
  ends: 'circle',
  irregular: 0,
  thickness: 1,
  variation: 0.45,
  spacing: 0.39,
  disc: 0.22,
  gap: 0,
  dots: 0,
  spin: 0.25,
  scheme: 'gold',
  background: SCHEMES.gold.background,
  rayColor: SCHEMES.gold.rays,
  discColor: SCHEMES.gold.disc,
  seed: 695,
};

export const MAX_RAYS = 720;

export const LIMITS: Record<NumberKey, { min: number; max: number; step: number }> = {
  rays: { min: 6, max: MAX_RAYS, step: 1 },
  x: { min: 0, max: 1, step: 0.01 },
  y: { min: 0, max: 1, step: 0.01 },
  arc: { min: 10, max: 360, step: 1 },
  frameWidth: { min: 0.1, max: 1, step: 0.01 },
  frameHeight: { min: 0.1, max: 1, step: 0.01 },
  alternate: { min: 0, max: 1, step: 0.01 },
  breathe: { min: 0, max: 1, step: 0.01 },
  wave: { min: 0, max: 1, step: 0.01 },
  waves: { min: 1, max: 12, step: 1 },
  shimmer: { min: 0, max: 1, step: 0.01 },
  tempo: { min: 0, max: 4, step: 0.05 },
  reach: { min: 0.1, max: 1, step: 0.01 },
  irregular: { min: 0, max: 1, step: 0.01 },
  thickness: { min: 0.2, max: 24, step: 0.1 },
  variation: { min: 0, max: 1, step: 0.01 },
  spacing: { min: 0, max: 1, step: 0.01 },
  disc: { min: 0, max: 0.8, step: 0.01 },
  gap: { min: 0, max: 120, step: 1 },
  dots: { min: 0, max: 8, step: 0.1 },
  spin: { min: -4, max: 4, step: 0.05 },
  seed: { min: 0, max: 999, step: 1 },
};

const HEX = /^#[0-9a-f]{6}$/i;
const ENDS: readonly EndShape[] = ['frame', 'circle'];
const DISC_STYLES: readonly DiscStyle[] = ['solid', 'ring'];
const SCHEME_CHOICES: readonly SchemeChoice[] = [...SCHEME_NAMES, 'custom'];
const COLOR_KEYS: readonly ColorKey[] = ['background', 'rayColor', 'discColor'];

/** The settings that make up a scheme's colours. */
export const schemeColors = (scheme: SchemeName) => ({
  background: SCHEMES[scheme].background,
  rayColor: SCHEMES[scheme].rays,
  discColor: SCHEMES[scheme].disc,
});

/** Settings from a file or storage: known keys only, numbers clamped, the rest from the defaults. */
export function normalizeSettings(value: unknown): RadiantSettings | null {
  if (!value || typeof value !== 'object') return null;
  const input = value as Record<string, unknown>;
  const out: RadiantSettings = { ...RADIANT_DEFAULTS };
  for (const key of Object.keys(LIMITS) as NumberKey[]) {
    const raw = input[key];
    if (typeof raw === 'number' && Number.isFinite(raw)) {
      out[key] = Math.min(LIMITS[key].max, Math.max(LIMITS[key].min, raw));
    }
  }
  for (const key of ['rays', 'waves', 'seed'] as const) out[key] = Math.round(out[key]);
  for (const key of COLOR_KEYS) {
    const raw = input[key];
    if (typeof raw === 'string' && HEX.test(raw)) out[key] = raw.toLowerCase();
  }
  if (ENDS.includes(input.ends as EndShape)) out.ends = input.ends as EndShape;
  if (DISC_STYLES.includes(input.discStyle as DiscStyle)) out.discStyle = input.discStyle as DiscStyle;
  if (typeof input.growIn === 'boolean') out.growIn = input.growIn;
  if (SCHEME_CHOICES.includes(input.scheme as SchemeChoice)) out.scheme = input.scheme as SchemeChoice;
  else if (input.scheme !== undefined && out.scheme !== 'custom') {
    // A scheme that no longer exists: back to the default scheme's colours.
    Object.assign(out, schemeColors(out.scheme));
  }
  return out;
}

/** The JSON file the tool writes and reads. */
export const FILE_TAG = 'radiant';

export function settingsToFile(settings: RadiantSettings) {
  return JSON.stringify({ tool: FILE_TAG, version: 1, settings }, null, 2);
}

export function settingsFromFile(text: string): RadiantSettings | null {
  try {
    const parsed = JSON.parse(text) as { tool?: unknown; settings?: unknown };
    if (parsed?.tool !== FILE_TAG) return null;
    return normalizeSettings(parsed.settings);
  } catch {
    return null;
  }
}

/** What the engine needs: numbers and colours only. The snippet passes the same object. */
export type EngineSettings = Omit<RadiantSettings, 'scheme' | 'ends' | 'discStyle' | 'growIn'> & {
  /** 0 frame, 1 circle. */
  ends: number;
  /** 1 draws the disc as a ring in the ray colour. */
  ring: number;
};

export function toEngineSettings(settings: RadiantSettings): EngineSettings {
  const { scheme: _scheme, ends, discStyle, growIn: _growIn, ...rest } = settings;
  return { ...rest, ends: ends === 'circle' ? 1 : 0, ring: discStyle === 'ring' ? 1 : 0 };
}

/**
 * Compositions after the kinds of layout in foil sun prints: where the sun
 * sits, how far the rays fan and what they end on. Colours stay as they are.
 */
export const COMPOSITIONS = {
  eclipse: {
    x: 0.5, y: 0.5, arc: 360, ends: 'frame', reach: 1, frameWidth: 1, frameHeight: 1,
    irregular: 0.35, alternate: 0, disc: 0.22, gap: 0, discStyle: 'solid',
  },
  sunrise: {
    x: 0.5, y: 1, arc: 180, ends: 'frame', reach: 1, frameWidth: 1, frameHeight: 1,
    irregular: 0, alternate: 0.45, disc: 0.16, gap: 0, discStyle: 'solid',
  },
  aurora: {
    x: 0.5, y: 0.9, arc: 180, ends: 'circle', reach: 0.85, frameWidth: 1, frameHeight: 1,
    irregular: 0, alternate: 0, disc: 0, gap: 0, discStyle: 'solid',
  },
  halo: {
    x: 0.5, y: 0.5, arc: 360, ends: 'circle', reach: 0.9, frameWidth: 1, frameHeight: 1,
    irregular: 0.2, alternate: 0.3, disc: 0.3, gap: 10, discStyle: 'ring',
  },
} as const satisfies Record<string, Partial<RadiantSettings>>;
export type Composition = keyof typeof COMPOSITIONS;
export const COMPOSITION_LABELS: Record<Composition, string> = {
  eclipse: 'Eclipse',
  sunrise: 'Sunrise',
  aurora: 'Aurora',
  halo: 'Halo',
};

/** Length motion presets. */
export const MOTIONS = {
  still: { breathe: 0, wave: 0, shimmer: 0 },
  breathe: { breathe: 0.35, wave: 0, shimmer: 0 },
  wave: { breathe: 0, wave: 0.45, shimmer: 0 },
  shimmer: { breathe: 0, wave: 0, shimmer: 0.4 },
} as const satisfies Record<string, Partial<RadiantSettings>>;
export type Motion = keyof typeof MOTIONS;

/**
 * What Randomise may change, and how far: dense fine rays near the defaults,
 * not the whole slider range. Shares are chances from 0 to 1.
 */
export const RADIANT_RANDOM = {
  rays: { min: 240, max: 520 },
  thickness: { min: 0.6, max: 1.6 },
  variation: { min: 0.2, max: 0.6 },
  spacing: { min: 0.25, max: 0.5 },
  /** Otherwise a half sun (180°). */
  fullCircle: 0.8,
  /** Otherwise on the middle of an edge (a full sun) or the bottom (a half sun). */
  centred: 0.6,
  disc: { min: 0.12, max: 0.3 },
  noDisc: 0.15,
  /** Circle ends reach this far; a sun on an edge always runs to the frame. */
  reach: { min: 0.85, max: 1 },
  /** Irregular ends and every other ray shorter: off most of the time, low otherwise. */
  irregular: { off: 0.6, min: 0.05, max: 0.3 },
  alternate: { off: 0.75, min: 0.05, max: 0.3 },
  /**
   * The shortest a ray may be, as a share of its full length. A ray's length
   * is (1 - irregular · r^1.3), times (1 - alternate) for every other ray, so
   * the shortest is (1 - irregular)(1 - alternate); alternate is cut back to
   * keep that at least this.
   */
  shortest: 0.55,
  /** Turns a minute, either way; a half sun stands still. */
  spin: { min: 0.1, max: 0.4 },
} as const;

/**
 * A random look for Randomise: composition, rays and seed. Motion (breathe,
 * wave, shimmer, tempo, grow-in) and the colours are left to the caller.
 */
export function randomLook(random: () => number = Math.random): Partial<RadiantSettings> {
  const R = RADIANT_RANDOM;
  const chance = (share: number) => random() < share;
  const between = (key: NumberKey, range: { min: number; max: number }) => {
    const { step } = LIMITS[key];
    const steps = Math.round((range.max - range.min) / step);
    return Number((range.min + Math.floor(random() * (steps + 1)) * step).toFixed(6));
  };
  const full = chance(R.fullCircle);
  const centred = chance(R.centred);
  // A half sun fans up from the bottom edge; a full one off centre sits on
  // the middle of the left, right or bottom edge.
  const [x, y] = centred
    ? [0.5, 0.5]
    : full
      ? ([[0, 0.5], [1, 0.5], [0.5, 1]] as const)[Math.floor(random() * 3)]!
      : [0.5, 1];
  const irregular = chance(R.irregular.off) ? 0 : between('irregular', R.irregular);
  let alternate = chance(R.alternate.off) ? 0 : between('alternate', R.alternate);
  const room = 1 - R.shortest / (1 - irregular);
  if (alternate > room) alternate = Math.max(0, Math.floor(room * 100) / 100);
  const circle = centred && chance(0.5);
  const spin = full ? between('spin', R.spin) * (chance(0.5) ? 1 : -1) : 0;
  return {
    seed: between('seed', { min: 1, max: LIMITS.seed.max }),
    rays: between('rays', R.rays),
    thickness: between('thickness', R.thickness),
    variation: between('variation', R.variation),
    spacing: between('spacing', R.spacing),
    arc: full ? 360 : 180,
    x,
    y,
    disc: chance(R.noDisc) ? 0 : between('disc', R.disc),
    discStyle: 'solid',
    gap: 0,
    ends: circle ? 'circle' : 'frame',
    reach: circle ? between('reach', R.reach) : 1,
    irregular,
    alternate,
    dots: 0,
    spin,
  };
}
