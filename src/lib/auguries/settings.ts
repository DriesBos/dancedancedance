/**
 * Auguries settings: what the controls change, their ranges and the defaults.
 * The flock is simulated in world units (the camera sits 1000 units from the
 * centre of the flock), so a PNG at 4K shows the same picture, only sharper.
 */
export type CursorMode = 'flee' | 'attract' | 'off';

/** The sky presets: the times of day from the old Auguries site theme. */
export const SKY_NAMES = ['morning', 'noon', 'sunset', 'dusk', 'night'] as const;
export type SkyName = (typeof SKY_NAMES)[number];
/** `custom` keeps the colours as set. */
export type SkyChoice = SkyName | 'custom';

export type SkyPalette = {
  /** Gradient colours, #rrggbb. */
  top: string;
  horizon: string;
  bottom: string;
  /** Far birds and the far sky fade into this colour. */
  haze: string;
};

export const SKY_PALETTES: Record<SkyName, SkyPalette> = {
  morning: { top: '#375189', horizon: '#6d79af', bottom: '#bfc4de', haze: '#6c79a8' },
  noon: { top: '#6ea6ff', horizon: '#b7d5ff', bottom: '#e6f2ff', haze: '#dcebff' },
  sunset: { top: '#3b4e8a', horizon: '#ff8a5b', bottom: '#ffc28b', haze: '#f8b286' },
  dusk: { top: '#1d2959', horizon: '#8e5ca5', bottom: '#f39d88', haze: '#9a7aa9' },
  night: { top: '#101c43', horizon: '#2b3d74', bottom: '#6f6ea1', haze: '#3a477a' },
};

export const SKY_LABELS: Record<Exclude<SkyChoice, 'custom'>, string> = {
  morning: 'Morning',
  noon: 'Noon',
  sunset: 'Sunset',
  dusk: 'Dusk',
  night: 'Night',
};

export type AuguriesSettings = {
  /** Number of birds. */
  birds: number;
  /** Bird size, as a multiple of the original. */
  size: number;
  /** Time multiplier; 0 stands still. */
  speed: number;
  /** Wing beat speed, as a multiple of the original. */
  flap: number;
  /** Boids: how strongly birds keep their distance (also widens the zone). */
  separation: number;
  /** Boids: how strongly birds match their neighbours' heading. */
  alignment: number;
  /** Boids: how strongly birds pull toward their neighbours. */
  cohesion: number;
  /** Pull toward the middle of the frame; low lets the flock wander off. */
  gather: number;
  /** What the flock does around the pointer. */
  cursor: CursorMode;
  /** Strength of the pointer's push or pull, as a multiple of the original. */
  reactivity: number;
  /** Reach of the pointer in world units. */
  radius: number;
  sky: SkyChoice;
  top: string;
  horizon: string;
  bottom: string;
  haze: string;
  /** How far the haze reaches, 0 none, 1 the original. */
  hazeAmount: number;
  /** The birds' colour, #rrggbb. */
  bird: string;
  /** Picks another starting flock. */
  seed: number;
};

export type NumberKey = {
  [K in keyof AuguriesSettings]: AuguriesSettings[K] extends number ? K : never;
}[keyof AuguriesSettings];
export type ColorKey = 'top' | 'horizon' | 'bottom' | 'haze' | 'bird';

/** The flock of the old Auguries theme, with fewer birds, black, under the morning sky. */
export const AUGURIES_DEFAULTS: AuguriesSettings = {
  birds: 320,
  size: 1.5,
  speed: 1,
  flap: 1,
  separation: 15,
  alignment: 20,
  cohesion: 20,
  gather: 5,
  cursor: 'flee',
  reactivity: 1,
  radius: 150,
  sky: 'morning',
  ...SKY_PALETTES.morning,
  hazeAmount: 1,
  bird: '#000000',
  seed: 0,
};

export const MAX_BIRDS = 1200;

export const LIMITS: Record<NumberKey, { min: number; max: number; step: number }> = {
  birds: { min: 10, max: MAX_BIRDS, step: 10 },
  size: { min: 0.3, max: 3, step: 0.05 },
  speed: { min: 0, max: 3, step: 0.05 },
  flap: { min: 0, max: 3, step: 0.05 },
  separation: { min: 1, max: 60, step: 1 },
  alignment: { min: 0, max: 60, step: 1 },
  cohesion: { min: 0, max: 60, step: 1 },
  gather: { min: 0, max: 20, step: 0.5 },
  reactivity: { min: 0, max: 4, step: 0.05 },
  radius: { min: 40, max: 400, step: 5 },
  hazeAmount: { min: 0, max: 1.5, step: 0.01 },
  seed: { min: 0, max: 999, step: 1 },
};

/** Flock presets: separation, alignment, cohesion and gather together. */
export const FLOCK_PRESETS = {
  calm: { separation: 20, alignment: 35, cohesion: 12, gather: 3 },
  murmuration: { separation: 15, alignment: 20, cohesion: 20, gather: 5 },
  chaotic: { separation: 8, alignment: 4, cohesion: 40, gather: 12 },
} as const satisfies Record<string, Partial<AuguriesSettings>>;
export type FlockPreset = keyof typeof FLOCK_PRESETS;

const HEX = /^#[0-9a-f]{6}$/i;
const CURSORS: readonly CursorMode[] = ['flee', 'attract', 'off'];
const SKIES: readonly SkyChoice[] = [...SKY_NAMES, 'custom'];
const COLOR_KEYS: readonly ColorKey[] = ['top', 'horizon', 'bottom', 'haze', 'bird'];

/** The sky colours to draw: a preset's or the custom ones. */
export function resolvePalette(settings: AuguriesSettings): SkyPalette {
  if (settings.sky === 'custom') {
    const { top, horizon, bottom, haze } = settings;
    return { top, horizon, bottom, haze };
  }
  return SKY_PALETTES[settings.sky];
}

/** Settings from a file or storage: known keys only, numbers clamped, the rest from the defaults. */
export function normalizeSettings(value: unknown): AuguriesSettings | null {
  if (!value || typeof value !== 'object') return null;
  const input = value as Record<string, unknown>;
  const out: AuguriesSettings = { ...AUGURIES_DEFAULTS };
  for (const key of Object.keys(LIMITS) as NumberKey[]) {
    const raw = input[key];
    if (typeof raw === 'number' && Number.isFinite(raw)) {
      out[key] = Math.min(LIMITS[key].max, Math.max(LIMITS[key].min, raw));
    }
  }
  out.birds = Math.round(out.birds);
  for (const key of COLOR_KEYS) {
    const raw = input[key];
    if (typeof raw === 'string' && HEX.test(raw)) out[key] = raw.toLowerCase();
  }
  if (CURSORS.includes(input.cursor as CursorMode)) out.cursor = input.cursor as CursorMode;
  if (SKIES.includes(input.sky as SkyChoice)) out.sky = input.sky as SkyChoice;
  return out;
}

/** The JSON file the tool writes and reads. */
export const FILE_TAG = 'auguries';

export function settingsToFile(settings: AuguriesSettings) {
  return JSON.stringify({ tool: FILE_TAG, version: 1, settings }, null, 2);
}

export function settingsFromFile(text: string): AuguriesSettings | null {
  try {
    const parsed = JSON.parse(text) as { tool?: unknown; settings?: unknown };
    if (parsed?.tool !== FILE_TAG) return null;
    return normalizeSettings(parsed.settings);
  } catch {
    return null;
  }
}

/**
 * What the engine needs: numbers and colours only, the sky already resolved.
 * The embed snippet passes the same object.
 */
export type EngineSettings = Omit<AuguriesSettings, 'sky' | 'cursor'> & {
  /** 1 flee, -1 attract, 0 off. */
  cursor: number;
};

export function toEngineSettings(settings: AuguriesSettings): EngineSettings {
  const { sky: _sky, cursor, ...rest } = settings;
  return {
    ...rest,
    ...resolvePalette(settings),
    cursor: cursor === 'flee' ? 1 : cursor === 'attract' ? -1 : 0,
  };
}
