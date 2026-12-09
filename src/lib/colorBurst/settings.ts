import { COLORS } from './engine';

/**
 * ColorBurst Type settings: the message, its type, colours and how it
 * bursts. Radius is relative to the type size, so the burst feels the same
 * at 40 px and at 400 px.
 */
export type ColorBurstSettings = {
  text: string;
  /** Size the type to fill the stage. Off: `size` in px, lines wrap. */
  fit: boolean;
  size: number;
  lineHeight: number;
  /** Letter spacing in em. */
  tracking: number;
  weight: 'regular' | 'medium';
  align: 'left' | 'center';
  uppercase: boolean;
  background: string;
  color: string;
  /** Five burst colours, #rrggbb. */
  palette: string[];
  /** Burst radius in em of the type size. */
  radius: number;
  /** Share of letters in the radius that burst. */
  activation: number;
  /** Extra letters that burst further along the line. */
  satellites: number;
  /** Longest hold at full colour, seconds. */
  hold: number;
  linger: number;
  swap: number;
  border: number;
  /** Seconds between automatic bursts; 0 turns them off. */
  auto: number;
};

export type NumberKey = {
  [K in keyof ColorBurstSettings]: ColorBurstSettings[K] extends number ? K : never;
}[keyof ColorBurstSettings];

export const COLORBURST_DEFAULTS: ColorBurstSettings = {
  text: 'Dance\ndance\ndance',
  fit: true,
  size: 160,
  lineHeight: 1,
  tracking: -0.02,
  weight: 'regular',
  align: 'left',
  uppercase: false,
  background: '#000000',
  color: '#ffffff',
  palette: [...COLORS].map((color) => color.toLowerCase()),
  radius: 1.2,
  activation: 0.9,
  satellites: 3,
  hold: 0.45,
  linger: 0.35,
  swap: 0.5,
  border: 0.1,
  auto: 5,
};

export const LIMITS: Record<NumberKey, { min: number; max: number; step: number }> = {
  size: { min: 12, max: 480, step: 1 },
  lineHeight: { min: 0.7, max: 1.8, step: 0.01 },
  tracking: { min: -0.1, max: 0.3, step: 0.005 },
  radius: { min: 0.2, max: 6, step: 0.05 },
  activation: { min: 0.05, max: 1, step: 0.01 },
  satellites: { min: 0, max: 8, step: 1 },
  hold: { min: 0, max: 2, step: 0.05 },
  linger: { min: 0, max: 1, step: 0.01 },
  swap: { min: 0, max: 1, step: 0.01 },
  border: { min: 0, max: 1, step: 0.01 },
  auto: { min: 0, max: 30, step: 0.5 },
};

export const MAX_TEXT = 600;
const HEX = /^#[0-9a-f]{6}$/i;

export const clampNumber = (key: NumberKey, value: number) =>
  Math.min(LIMITS[key].max, Math.max(LIMITS[key].min, value));

/** Settings from a file or storage: known keys only, numbers clamped, the rest from the defaults. */
export function normalizeSettings(value: unknown): ColorBurstSettings | null {
  if (!value || typeof value !== 'object') return null;
  const input = value as Record<string, unknown>;
  const out: ColorBurstSettings = { ...COLORBURST_DEFAULTS, palette: [...COLORBURST_DEFAULTS.palette] };

  for (const key of Object.keys(LIMITS) as NumberKey[]) {
    const raw = input[key];
    if (typeof raw === 'number' && Number.isFinite(raw)) out[key] = clampNumber(key, raw);
  }
  if (typeof input.text === 'string') out.text = input.text.slice(0, MAX_TEXT);
  if (typeof input.fit === 'boolean') out.fit = input.fit;
  if (typeof input.uppercase === 'boolean') out.uppercase = input.uppercase;
  if (input.weight === 'regular' || input.weight === 'medium') out.weight = input.weight;
  if (input.align === 'left' || input.align === 'center') out.align = input.align;
  if (typeof input.background === 'string' && HEX.test(input.background)) {
    out.background = input.background.toLowerCase();
  }
  if (typeof input.color === 'string' && HEX.test(input.color)) out.color = input.color.toLowerCase();
  if (Array.isArray(input.palette)) {
    input.palette.slice(0, out.palette.length).forEach((color, index) => {
      if (typeof color === 'string' && HEX.test(color)) out.palette[index] = color.toLowerCase();
    });
  }
  return out;
}

/** The JSON file the tool writes and reads. */
export const FILE_TAG = 'colorburst-type';

export function settingsToFile(settings: ColorBurstSettings) {
  return JSON.stringify({ tool: FILE_TAG, version: 1, settings }, null, 2);
}

export function settingsFromFile(text: string): ColorBurstSettings | null {
  try {
    const parsed = JSON.parse(text) as { tool?: unknown; settings?: unknown };
    if (parsed?.tool !== FILE_TAG) return null;
    return normalizeSettings(parsed.settings);
  } catch {
    return null;
  }
}

/** Colour presets: the site's themes. */
export const THEMES = [
  { name: 'Dark', background: '#000000', color: '#ffffff' },
  { name: 'Light', background: '#e6e4df', color: '#050200' },
  { name: 'Night', background: '#000000', color: '#ff0000' },
] as const;
