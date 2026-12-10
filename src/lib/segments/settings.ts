import type { SegmentsEngineSettings } from './engine';

/**
 * Segments settings: what the controls change, their ranges and the defaults.
 * The defaults are the old SEGMENTS site theme: black hairlines on white,
 * cut straight, split evenly.
 */
export type SegmentsSettings = {
  /** Degrees the cuts turn away from vertical and horizontal. */
  angle: number;
  /** 0–1: chance a square-ish region is cut vertically. */
  verticalBias: number;
  /** 0–1: how evenly the next cuts are shared between both halves. */
  fairness: number;
  /** 0–1: how evenly cuts spread over large and small regions. */
  uniformity: number;
  /** Line width in px. */
  thickness: number;
  /** 1–100 on a curve: about 1 cut a second at 1, 6000 at 100. */
  speed: number;
  /** Cuts in one drawing. */
  cuts: number;
  /** Start a new drawing when one is done. */
  loop: boolean;
  /** 0–1: chance a cut fills one of its halves. */
  fill: number;
  /** Degrees each cut's colour may drift. */
  hueSpread: number;
  /** No ground: the page (or the site theme) shows through. */
  transparent: boolean;
  /** #rrggbb, used when not transparent. */
  background: string;
  line: string;
  /** Draw the lines at all. */
  lines: boolean;
  /** Lines take the site theme's text colour (on export: the page's text colour) instead of `line`. */
  lineTheme: boolean;
  /** Fill colours, #rrggbb, 1 to MAX_COLORS; each fill takes one at random. */
  palette: string[];
  /** Indexes of palette colours switched off (left out of the fills). */
  paletteOff: number[];
  /** The palette preset the colours came from, or custom. */
  paletteName: PaletteChoice;
  /** Picks another drawing. */
  seed: number;
};

export type NumberKey = {
  [K in keyof SegmentsSettings]: SegmentsSettings[K] extends number ? K : never;
}[keyof SegmentsSettings];
export type ColorKey = 'background' | 'line';

/** Palette presets for the fills. */
export const PALETTES = {
  primaries: { label: 'Primaries', colors: ['#d62d20', '#f7c600', '#1d4fa0'] },
  bauhaus: { label: 'Bauhaus', colors: ['#e1462c', '#f2b632', '#2a5caa', '#1a1a1a', '#e8e2d0'] },
  // Japanese greys (nezumi) with one indigo, after Nuevo.Tokyo's "Japanese colours for UI".
  nezumi: { label: 'Nezumi', colors: ['#4d80e6', '#47585c', '#80989b', '#c8d5bb', '#d4dcda', '#e5e4e6'] },
  // Soft blocks with bright accents, sampled from a poster of overlapping rectangles.
  atelier: { label: 'Atelier', colors: ['#a8adca', '#e97590', '#dbbf38', '#c5d4b3', '#fc870b', '#2172aa'] },
} as const satisfies Record<string, { label: string; colors: readonly string[] }>;
export type PaletteName = keyof typeof PALETTES;
export type PaletteChoice = PaletteName | 'custom';
export const MAX_COLORS = 6;

export const SEGMENTS_DEFAULTS: SegmentsSettings = {
  angle: 0,
  verticalBias: 0.5,
  fairness: 0.5,
  uniformity: 0.5,
  thickness: 1,
  speed: 33,
  cuts: 10000,
  loop: false,
  fill: 0,
  hueSpread: 0,
  transparent: true,
  background: '#ffffff',
  line: '#000000',
  lines: true,
  lineTheme: true,
  palette: [...PALETTES.primaries.colors],
  paletteOff: [],
  paletteName: 'primaries',
  seed: 1,
};

export const LIMITS: Record<NumberKey, { min: number; max: number; step: number }> = {
  angle: { min: -90, max: 90, step: 1 },
  verticalBias: { min: 0, max: 1, step: 0.01 },
  fairness: { min: 0, max: 1, step: 0.01 },
  uniformity: { min: 0, max: 1, step: 0.01 },
  thickness: { min: 0, max: 8, step: 0.25 },
  speed: { min: 1, max: 100, step: 1 },
  cuts: { min: 10, max: 30000, step: 10 },
  fill: { min: 0, max: 1, step: 0.01 },
  hueSpread: { min: 0, max: 180, step: 1 },
  seed: { min: 0, max: 9999, step: 1 },
};

/** Patterns: how the cuts fall, together. */
export const PATTERN_PRESETS = {
  original: { angle: 0, verticalBias: 0.5, fairness: 0.5, uniformity: 0.5 },
  grid: { angle: 0, verticalBias: 0.5, fairness: 1, uniformity: 1 },
  cascade: { angle: 0, verticalBias: 0.5, fairness: 0, uniformity: 0 },
  shards: { angle: 27, verticalBias: 0.5, fairness: 0.35, uniformity: 0.3 },
} as const satisfies Record<string, Partial<SegmentsSettings>>;
export type PatternPreset = keyof typeof PATTERN_PRESETS;

const HEX = /^#[0-9a-f]{6}$/i;
const COLOR_KEYS: readonly ColorKey[] = ['background', 'line'];

/** Settings from a file or storage: known keys only, numbers clamped, the rest from the defaults. */
export function normalizeSettings(value: unknown): SegmentsSettings | null {
  if (!value || typeof value !== 'object') return null;
  const input = value as Record<string, unknown>;
  const out: SegmentsSettings = { ...SEGMENTS_DEFAULTS };
  for (const key of Object.keys(LIMITS) as NumberKey[]) {
    const raw = input[key];
    if (typeof raw === 'number' && Number.isFinite(raw)) {
      out[key] = Math.min(LIMITS[key].max, Math.max(LIMITS[key].min, raw));
    }
  }
  out.cuts = Math.round(out.cuts);
  out.seed = Math.round(out.seed);
  for (const key of COLOR_KEYS) {
    const raw = input[key];
    if (typeof raw === 'string' && HEX.test(raw)) out[key] = raw.toLowerCase();
  }
  if (typeof input.loop === 'boolean') out.loop = input.loop;
  if (typeof input.transparent === 'boolean') out.transparent = input.transparent;
  if (typeof input.lines === 'boolean') out.lines = input.lines;
  if (typeof input.lineTheme === 'boolean') out.lineTheme = input.lineTheme;
  else if (typeof input.line === 'string') out.lineTheme = false;
  else if (typeof input.background === 'string') out.transparent = false;
  if (Array.isArray(input.palette)) {
    const colors = input.palette
      .filter((color): color is string => typeof color === 'string' && HEX.test(color))
      .slice(0, MAX_COLORS)
      .map((color) => color.toLowerCase());
    if (colors.length) out.palette = colors;
  } else if (typeof input.fillColor === 'string' && HEX.test(input.fillColor)) {
    // Files from before the palette had one fill colour.
    out.palette = [input.fillColor.toLowerCase()];
  }
  out.paletteOff = Array.isArray(input.paletteOff)
    ? [...new Set(input.paletteOff.filter((i): i is number => Number.isInteger(i) && i >= 0 && i < out.palette.length))]
    : [];
  const name = input.paletteName;
  out.paletteName =
    typeof name === 'string' && name in PALETTES && Array.isArray(input.palette) ? (name as PaletteName) : 'custom';
  if (out.paletteName === 'custom' && out.palette.join() === SEGMENTS_DEFAULTS.palette.join()) {
    out.paletteName = SEGMENTS_DEFAULTS.paletteName;
  }
  return out;
}

/** The JSON file the tool writes and reads. */
export const FILE_TAG = 'segments';

export function settingsToFile(settings: SegmentsSettings) {
  return JSON.stringify({ tool: FILE_TAG, version: 1, settings }, null, 2);
}

export function settingsFromFile(text: string): SegmentsSettings | null {
  try {
    const parsed = JSON.parse(text) as { tool?: unknown; settings?: unknown };
    if (parsed?.tool !== FILE_TAG) return null;
    return normalizeSettings(parsed.settings);
  } catch {
    return null;
  }
}

/** What the engine needs (the embed snippet passes the same object). */
/** Any CSS colour as #rrggbb (alpha dropped), via the canvas parser; null when it can't parse. */
/** The palette colours that are switched on. */
export function activePalette(settings: SegmentsSettings): string[] {
  return settings.palette.filter((_, index) => !settings.paletteOff.includes(index));
}

export function cssColorToHex(color: string): string | null {
  if (typeof document === 'undefined' || !color) return null;
  const ctx = document.createElement('canvas').getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#000000';
  ctx.fillStyle = color;
  const value = String(ctx.fillStyle);
  if (/^#[0-9a-f]{6}$/i.test(value)) return value.toLowerCase();
  const parts = value.match(/[\d.]+/g)?.slice(0, 3).map(Number);
  if (!parts || parts.length < 3) return null;
  return `#${parts.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
}

/**
 * What the engine needs (the embed snippet passes the same object). `themeLine`
 * is the theme's text colour, used when the lines follow the theme.
 */
export function toEngineSettings(settings: SegmentsSettings, themeLine?: string | null): SegmentsEngineSettings {
  const { paletteName: _paletteName, lineTheme: _lineTheme, lines, paletteOff: _paletteOff, ...rest } = settings;
  return {
    ...rest,
    thickness: lines ? settings.thickness : 0,
    palette: activePalette(settings),
    line: settings.lineTheme && themeLine ? themeLine : settings.line,
    loop: settings.loop ? 1 : 0,
    transparent: settings.transparent ? 1 : 0,
  };
}
