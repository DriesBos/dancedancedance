/**
 * Komorebi Light settings: what the sliders change, their ranges and the
 * defaults. Sizes are relative to the canvas's longer side, so a PNG at 4K looks like
 * the preview, only sharper.
 */
export type KomorebiSettings = {
  /** Pattern size: one unit of the pattern spans this many times the canvas's longer side. */
  scale: number;
  /** Radius of each spot, as a multiple of the original. */
  spotSize: number;
  /** Edge blur of the spots, as a multiple of the original. */
  softness: number;
  /** Share of possible spots that are lit, 0 to 1. */
  density: number;
  /** Strength of the larger, softer spots behind, 0 to 1. */
  depth: number;
  /** How strongly the light shows on the ground, 0 to 1. */
  brightness: number;
  /** Strength of the larger leaf-shaped patches of light, 0 to 1. */
  patches: number;
  /** How much the spots bend and stretch. */
  warp: number;
  /** Time multiplier; 0 stands still. */
  speed: number;
  /** How far the light sways, as a multiple of the original. */
  wind: number;
  /** Bloom centre, 0 to 1 across the canvas, from the bottom left. */
  bloomX: number;
  bloomY: number;
  /** Bloom radius in pattern units. */
  bloomRadius: number;
  /** Bloom strength, as a multiple of the original. */
  bloomStrength: number;
  /** Film grain amount. */
  grain: number;
  /** The shade colour, #rrggbb. */
  ground: string;
  /** The light colour, #rrggbb. */
  sun: string;
  /** The light follows the pointer a little. */
  parallax: boolean;
  /** Picks another arrangement of the same light. */
  seed: number;
};

export type NumberKey = {
  [K in keyof KomorebiSettings]: KomorebiSettings[K] extends number ? K : never;
}[keyof KomorebiSettings];

/** The light behind the Komorebi Reader homepage. */
export const KOMOREBI_DEFAULTS: KomorebiSettings = {
  scale: 2.5,
  spotSize: 1,
  softness: 1,
  density: 0.75,
  depth: 0.55,
  brightness: 0.92,
  patches: 0.75,
  warp: 0.28,
  speed: 1,
  wind: 1,
  bloomX: 0,
  bloomY: 0,
  bloomRadius: 0.45,
  bloomStrength: 1,
  grain: 0.02,
  ground: '#cbd0d5',
  sun: '#fff9eb',
  parallax: true,
  seed: 0,
};

export const LIMITS: Record<NumberKey, { min: number; max: number; step: number }> = {
  scale: { min: 0.8, max: 6, step: 0.05 },
  spotSize: { min: 0.4, max: 1.6, step: 0.01 },
  softness: { min: 0.2, max: 3, step: 0.01 },
  density: { min: 0.05, max: 1, step: 0.01 },
  depth: { min: 0, max: 1, step: 0.01 },
  brightness: { min: 0, max: 1, step: 0.01 },
  patches: { min: 0, max: 1, step: 0.01 },
  warp: { min: 0, max: 0.8, step: 0.01 },
  speed: { min: 0, max: 4, step: 0.05 },
  wind: { min: 0, max: 4, step: 0.05 },
  bloomX: { min: 0, max: 1, step: 0.01 },
  bloomY: { min: 0, max: 1, step: 0.01 },
  bloomRadius: { min: 0, max: 1.5, step: 0.01 },
  bloomStrength: { min: 0, max: 2, step: 0.01 },
  grain: { min: 0, max: 0.12, step: 0.005 },
  seed: { min: 0, max: 999, step: 1 },
};

const HEX = /^#[0-9a-f]{6}$/i;

/** Settings from a file or storage: known keys only, numbers clamped, the rest from the defaults. */
export function normalizeSettings(value: unknown): KomorebiSettings | null {
  if (!value || typeof value !== 'object') return null;
  const input = value as Record<string, unknown>;
  const out: KomorebiSettings = { ...KOMOREBI_DEFAULTS };
  for (const key of Object.keys(LIMITS) as NumberKey[]) {
    const raw = input[key];
    if (typeof raw === 'number' && Number.isFinite(raw)) {
      out[key] = Math.min(LIMITS[key].max, Math.max(LIMITS[key].min, raw));
    }
  }
  if (typeof input.ground === 'string' && HEX.test(input.ground)) out.ground = input.ground.toLowerCase();
  if (typeof input.sun === 'string' && HEX.test(input.sun)) out.sun = input.sun.toLowerCase();
  if (typeof input.parallax === 'boolean') out.parallax = input.parallax;
  return out;
}

/** The JSON file the tool writes and reads. */
export const FILE_TAG = 'komorebi-light';

export function settingsToFile(settings: KomorebiSettings) {
  return JSON.stringify({ tool: FILE_TAG, version: 1, settings }, null, 2);
}

export function settingsFromFile(text: string): KomorebiSettings | null {
  try {
    const parsed = JSON.parse(text) as { tool?: unknown; settings?: unknown };
    if (parsed?.tool !== FILE_TAG) return null;
    return normalizeSettings(parsed.settings);
  } catch {
    return null;
  }
}

export function hexToRgb(hex: string): [number, number, number] {
  const value = parseInt(hex.slice(1), 16);
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}
