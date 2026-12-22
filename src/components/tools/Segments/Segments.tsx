'use client';

import { randomPick } from '@/components/tools/random';
import { useEffect, useRef, useState } from 'react';
import { useHydrated, usePanelOpen } from '@/components/tools/hooks';
import HintCard from '@/components/tools/HintCard/HintCard';
import { download, downloadName as toolDownloadName } from '@/components/tools/download';
import {
  Action,
  Actions,
  Check,
  ColorField,
  cx,
  FileAction,
  SavedItems,
  Section,
  Slider,
  Status,
  ToolPanel,
} from '@/components/tools/ToolPanel/ToolPanel';
import { settingsToSnippet } from '@/lib/segments/embed';
import { segmentsEngine, type SegmentsEngine } from '@/lib/segments/engine';
import { settingsToPrompt } from '@/lib/segments/prompt';
import {
  LIMITS,
  MAX_COLORS,
  PALETTES,
  PATTERN_PRESETS,
  SEGMENTS_DEFAULTS,
  cssColorToHex,
  normalizeSettings,
  settingsFromFile,
  settingsToFile,
  toEngineSettings,
  type ColorKey,
  type NumberKey,
  type PaletteName,
  type PatternPreset,
  type SegmentsSettings,
} from '@/lib/segments/settings';
import { segmentsCopy } from './segmentsCopy';
import styles from './Segments.module.sass';

const STORAGE_KEY = 'driesbos.segments.v1';
const SAVED_KEY = 'driesbos.segments.saved.v1';

type SavedDrawing = { name: string; settings: SegmentsSettings };
const HINTS = segmentsCopy.hints;

type PngScale = 2 | 4;
const PNG_SCALES: { key: PngScale; label: string }[] = [
  { key: 2, label: 'Frame ×2' },
  { key: 4, label: 'Frame ×4' },
];

const PATTERNS: { key: PatternPreset; label: string }[] = [
  { key: 'original', label: 'Original' },
  { key: 'grid', label: 'Grid' },
  { key: 'cascade', label: 'Cascade' },
  { key: 'shards', label: 'Shards' },
];
const COLORS: { key: ColorKey; label: string }[] = [
  { key: 'background', label: 'Background' },
  { key: 'line', label: 'Lines' },
];
const PALETTE_NAMES = Object.keys(PALETTES) as PaletteName[];

const downloadName = (extension: string) => toolDownloadName('segments', extension);
const percent = (value: number) => `${Math.round(value * 100)}%`;
const whole = (value: number) => String(Math.round(value));
const degrees = (value: number) => `${Math.round(value)}°`;
const pixels = (value: number) => `${Number(value.toFixed(2))}px`;

/** A #rrggbb colour turned by `degrees` in hue, same saturation and lightness. */
function turnHue(hex: string, degrees: number) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255) as [number, number, number];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = d === 0 ? 0 : max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (((h * 60 + degrees) % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r1, g1, b1] =
    h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return `#${[r1, g1, b1].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('')}`;
}

/** A colour row with an on/off switch at its end; the row dims while off. */
function SwitchRow({
  label,
  hint,
  on,
  onToggle,
  children,
}: {
  label: string;
  hint: string;
  on: boolean;
  onToggle: (on: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <div className={styles.switchRow} data-off={on ? 'false' : 'true'}>
      {children}
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={label}
        data-hint={hint}
        onClick={() => onToggle(!on)}
        className={cx(styles.switch, 'cursorInteract')}
      >
        <span className={styles.knob} />
      </button>
    </div>
  );
}

function readStored(): SegmentsSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return (raw && normalizeSettings(JSON.parse(raw))) || SEGMENTS_DEFAULTS;
  } catch {
    return SEGMENTS_DEFAULTS;
  }
}

function readSaved(): SavedDrawing[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(SAVED_KEY) ?? '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((item: { name?: unknown; settings?: unknown }) => {
      const settings = normalizeSettings(item?.settings);
      return settings && typeof item?.name === 'string' ? [{ name: item.name, settings }] : [];
    });
  } catch {
    return [];
  }
}

const newSeed = (current: number) => {
  let seed = current;
  while (seed === current) seed = Math.floor(Math.random() * LIMITS.seed.max) + 1;
  return seed;
};

/**
 * Segments (/tools/segments): the polygon splitting drawing from the site's
 * old SEGMENTS theme, as a tool. A rectangle is cut again and again by
 * straight lines; tune how the cuts fall, the lines and the colours, then
 * export a PNG, the settings, a snippet or an AI prompt.
 */
export default function Segments() {
  const hydrated = useHydrated();
  return hydrated ? <SegmentsTool /> : <div className={styles.tool} aria-hidden="true" />;
}

function SegmentsTool() {
  const [settings, setSettings] = useState<SegmentsSettings>(readStored);
  const [playing, setPlaying] = useState(true);
  const [panelOpen, setPanelOpen] = usePanelOpen();
  const [pngScale, setPngScale] = useState<PngScale>(2);
  const [status, setStatus] = useState('');
  const [saved, setSaved] = useState<SavedDrawing[]>(readSaved);
  const [name, setName] = useState('');
  const [failed, setFailed] = useState(false);
  // The site theme's text colour, for lines that follow the theme.
  const [themeLine, setThemeLine] = useState<string | null>(() =>
    cssColorToHex(getComputedStyle(document.body).getPropertyValue('--theme-type').trim()),
  );
  const themeLineRef = useRef(themeLine);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<SegmentsEngine | null>(null);
  // The animation reads these, so changing a slider never restarts the loop.
  const settingsRef = useRef(settings);
  const playingRef = useRef(playing);
  const stillRef = useRef(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Storage full or blocked: the tool still works, it just won't remember.
    }
    settingsRef.current = settings;
    themeLineRef.current = themeLine;
    const engine = engineRef.current;
    if (!engine) return;
    engine.setSettings(toEngineSettings(settings, themeLine));
    if (stillRef.current) engine.finish();
  }, [settings, themeLine]);

  // Follow theme switches (the body's data-theme).
  useEffect(() => {
    const read = () =>
      setThemeLine(cssColorToHex(getComputedStyle(document.body).getPropertyValue('--theme-type').trim()));
    const observer = new MutationObserver(read);
    observer.observe(document.body, { attributes: true, attributeFilter: ['data-theme', 'class', 'style'] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(SAVED_KEY, JSON.stringify(saved));
    } catch {
      // Storage full or blocked: saved drawings last until the page closes.
    }
  }, [saved]);

  useEffect(() => {
    playingRef.current = playing;
  }, [playing]);

  // The engine, its size and the animation loop.
  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return;
    const engine = segmentsEngine(canvas, toEngineSettings(settingsRef.current, themeLineRef.current));
    if (!engine) {
      setFailed(true);
      return;
    }
    engineRef.current = engine;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    stillRef.current = reduced.matches;

    let size = '';
    const resize = () => {
      const next = `${stage.clientWidth}×${stage.clientHeight}`;
      if (next === size) return;
      size = next;
      engine.resize(stage.clientWidth, stage.clientHeight, Math.min(window.devicePixelRatio || 1, 2));
      if (stillRef.current) engine.finish();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(stage);
    resize();

    // Skip work while the tool is scrolled out of view.
    let visible = true;
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? true;
    });
    visibility.observe(stage);

    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const seconds = Math.min(now - last, 100) / 1000;
      last = now;
      if (playingRef.current && visible && !stillRef.current) engine.step(seconds);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      visibility.disconnect();
      engineRef.current = null;
    };
  }, []);

  const patch = (next: Partial<SegmentsSettings>) => setSettings((current) => ({ ...current, ...next }));

  // Choosing a preset copies its colours in; any edit after that makes the palette custom.
  // B&W also sets an opaque background and its own line colour.
  const choosePalette = (paletteName: PaletteName) => {
    const preset = PALETTES[paletteName];
    patch({
      paletteName,
      palette: [...preset.colors],
      paletteOff: [],
      fill: settings.fill || 0.15,
      ...('background' in preset
        ? { background: preset.background, transparent: false, line: preset.line, lineTheme: false, lines: true }
        : {}),
    });
  };
  const editPalette = (palette: string[]) =>
    patch({ palette, paletteName: 'custom', paletteOff: settings.paletteOff.filter((i) => i < palette.length) });
  // A new swatch comes from the preset the palette started from, else the last colour turned in hue.
  const addColor = () => {
    const { palette } = settings;
    const preset = PALETTE_NAMES.find((key) => (PALETTES[key].colors as readonly string[]).includes(palette[0] ?? ''));
    const source: readonly string[] = preset ? PALETTES[preset].colors : [];
    const last = palette[palette.length - 1] ?? '#2f4bff';
    // Turning a grey's hue gives the same grey, so black and white add each other.
    const greys = ['#000000', '#ffffff'].filter((color) => !palette.includes(color));
    const next =
      source.find((color) => !palette.includes(color)) ??
      (turnHue(last, 137) === last.toLowerCase() ? greys[0] : undefined) ??
      turnHue(last, 137);
    editPalette([...palette, next]);
  };

  const flash = (text: string) => {
    setStatus(text);
    window.setTimeout(() => setStatus((current) => (current === text ? '' : current)), 2000);
  };

  const copy = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      flash(segmentsCopy.status.copied(label));
    } catch {
      flash(segmentsCopy.status.copyBlocked);
    }
  };

  // Rebuild the live drawing at a higher resolution: same seed, size and cut count.
  const downloadPng = () => {
    const stage = stageRef.current;
    const live = engineRef.current;
    if (!stage || !live) return;
    flash(segmentsCopy.status.rendering);
    const canvas = document.createElement('canvas');
    const engine = segmentsEngine(canvas, toEngineSettings(settings, themeLine));
    if (!engine) {
      flash(segmentsCopy.status.exportFailed);
      return;
    }
    engine.resize(stage.clientWidth, stage.clientHeight, pngScale);
    engine.replay(live.getState());
    canvas.toBlob((blob) => {
      if (!blob) {
        flash(segmentsCopy.status.exportFailed);
        return;
      }
      download(downloadName('png'), blob);
      setStatus('');
    }, 'image/png');
  };

  const saveDrawing = () => {
    const label = name.trim();
    if (!label) return;
    setSaved((current) => [...current.filter((item) => item.name !== label), { name: label, settings }]);
    flash(segmentsCopy.status.saved(label));
    setName('');
  };

  const importFile = async (file: File) => {
    const next = settingsFromFile(await file.text());
    if (!next) {
      flash(segmentsCopy.status.notSettings);
      return;
    }
    setSettings(next);
    setName(file.name.replace(/\.json$/i, ''));
    flash(segmentsCopy.status.imported);
  };

  const slider = (key: NumberKey, label: string, hint: string, display: (value: number) => string) => (
    <Slider
      id={`segments-${key}`}
      label={label}
      hint={hint}
      value={settings[key]}
      min={LIMITS[key].min}
      max={LIMITS[key].max}
      step={LIMITS[key].step}
      display={display(settings[key])}
      onChange={(value) => patch({ [key]: value })}
    />
  );

  const pattern = PATTERNS.find(({ key }) =>
    Object.entries(PATTERN_PRESETS[key]).every(([field, value]) => settings[field as NumberKey] === value),
  )?.key;

  return (
    <div className={styles.tool}>
      <div
        ref={stageRef}
        className={styles.stage}
        data-hint={HINTS.stage}
        onClick={() => patch({ seed: newSeed(settings.seed) })}
        style={{ background: settings.transparent ? 'transparent' : settings.background }}
      >
        <canvas ref={canvasRef} className={styles.canvas} aria-label={segmentsCopy.name} role="img" />
        {failed ? <p className={styles.notice}>{segmentsCopy.noCanvas}</p> : null}
      </div>

      <ToolPanel
        title={segmentsCopy.name}
        open={panelOpen}
        onOpenChange={setPanelOpen}
        onRandomise={() => {
          // A new drawing in a new colour scheme.
          const paletteName = randomPick(PALETTE_NAMES.filter((key) => key !== settings.paletteName));
          choosePalette(paletteName);
          patch({ seed: newSeed(settings.seed) });
        }}
      >
        <Section title="Cuts" hint={HINTS.pattern}>
          <Actions>
            {PATTERNS.map((item) => (
              <Check
                key={item.key}
                label={item.label}
                hint={HINTS[item.key]}
                checked={pattern === item.key}
                onChange={() => patch(PATTERN_PRESETS[item.key])}
              />
            ))}
          </Actions>
          {slider('angle', 'Angle', HINTS.angle, degrees)}
          {slider('verticalBias', 'Vertical', HINTS.verticalBias, percent)}
          {slider('fairness', 'Balance', HINTS.fairness, percent)}
          {slider('uniformity', 'Uniformity', HINTS.uniformity, percent)}
        </Section>

        <Section title="Drawing" hint={HINTS.drawing}>
          {slider('speed', 'Speed', HINTS.speed, whole)}
          {slider('cuts', 'Cuts', HINTS.cuts, whole)}
          {slider('seed', 'Seed', HINTS.seedValue, whole)}
          <Actions>
            <Action hint={HINTS.play} onClick={() => setPlaying(!playing)}>
              {playing ? 'Stop' : 'Play'}
            </Action>
            <Action hint={HINTS.seed} onClick={() => patch({ seed: newSeed(settings.seed) })}>
              New drawing
            </Action>
            <Check label="Loop" hint={HINTS.loop} checked={settings.loop} onChange={(loop) => patch({ loop })} />
          </Actions>
        </Section>

        <Section title="Look">
          {slider('thickness', 'Thickness', HINTS.thickness, pixels)}
          {COLORS.map((color) => (
            <SwitchRow
              key={color.key}
              label={color.label}
              hint={color.key === 'background' ? HINTS.backgroundSwitch : HINTS.linesSwitch}
              on={color.key === 'background' ? !settings.transparent : settings.lines}
              onToggle={(on) => patch(color.key === 'background' ? { transparent: !on } : { lines: on })}
            >
              <ColorField
                label={color.label}
                hint={HINTS[color.key]}
                value={color.key === 'line' && settings.lineTheme && themeLine ? themeLine : settings[color.key]}
                // Picking a colour switches it on (and stops the lines following the theme).
                onChange={(value) =>
                  patch(
                    color.key === 'background'
                      ? { background: value, transparent: false }
                      : { line: value, lineTheme: false, lines: true },
                  )
                }
              />
            </SwitchRow>
          ))}
        </Section>

        <Section title="Colour" hint={HINTS.palette}>
          <Actions>
            {PALETTE_NAMES.map((key) => (
              <Check
                key={key}
                label={PALETTES[key].label}
                hint={HINTS.palettePreset}
                checked={settings.paletteName === key}
                onChange={() => choosePalette(key)}
              />
            ))}
            {settings.paletteName === 'custom' ? (
              <Check label="Custom" hint={HINTS.custom} checked onChange={() => undefined} />
            ) : null}
          </Actions>
          {slider('fill', 'Fill', HINTS.fill, percent)}
          {settings.palette.map((color, index) => (
            <SwitchRow
              key={index}
              label={`Colour ${index + 1}`}
              hint={HINTS.swatchSwitch}
              on={!settings.paletteOff.includes(index)}
              onToggle={(on) =>
                patch({
                  paletteOff: on
                    ? settings.paletteOff.filter((i) => i !== index)
                    : [...settings.paletteOff, index],
                })
              }
            >
              <ColorField
                label={`Colour ${index + 1}`}
                hint={HINTS.swatch}
                value={color}
                onChange={(value) =>
                  patch({
                    palette: settings.palette.map((other, i) => (i === index ? value : other)),
                    paletteOff: settings.paletteOff.filter((i) => i !== index),
                    paletteName: 'custom',
                  })
                }
              />
            </SwitchRow>
          ))}
          <Actions>
            <Action hint={HINTS.addColor} disabled={settings.palette.length >= MAX_COLORS} onClick={addColor}>
              Add colour
            </Action>
            <Action
              hint={HINTS.removeColor}
              disabled={settings.palette.length <= 1}
              onClick={() => editPalette(settings.palette.slice(0, -1))}
            >
              Remove colour
            </Action>
          </Actions>
          {slider('hueSpread', 'Hue drift', HINTS.hueSpread, degrees)}
        </Section>

        <Section title="Saved items" hint={HINTS.saved}>
          <SavedItems
            id="segments-name"
            placeholder="Save name"
            saveHint={HINTS.save}
            name={name}
            onNameChange={setName}
            onSave={saveDrawing}
            items={saved.map((item) => item.name)}
            onLoad={(itemName) => {
              const item = saved.find((other) => other.name === itemName);
              if (!item) return;
              setSettings(item.settings);
              setName(item.name);
            }}
            onDelete={(itemName) => setSaved(saved.filter((other) => other.name !== itemName))}
          />
        </Section>

        <Section title="Export" hint={HINTS.export}>
          <Actions>
            {PNG_SCALES.map((size) => (
              <Check
                key={size.key}
                label={size.label}
                hint={HINTS.pngSize}
                checked={pngScale === size.key}
                onChange={() => setPngScale(size.key)}
              />
            ))}
          </Actions>
          <Actions>
            <Action hint={HINTS.png} disabled={failed} onClick={downloadPng}>
              Download PNG
            </Action>
            <Action hint={HINTS.snippet} onClick={() => void copy('Snippet', settingsToSnippet(settings))}>
              Copy snippet
            </Action>
            <Action hint={HINTS.copyPrompt} onClick={() => void copy('AI prompt', settingsToPrompt(settings, name))}>
              Generate AI prompt
            </Action>
            <Action
              hint={HINTS.jsonFile}
              onClick={() =>
                download(downloadName('json'), new Blob([settingsToFile(settings)], { type: 'application/json' }))
              }
            >
              Export JSON
            </Action>
            <FileAction
              hint={HINTS.importJson}
              label="Choose a Segments settings file"
              accept=".json,application/json"
              onFile={(file) => void importFile(file)}
            >
              Import JSON
            </FileAction>
            <Action
              hint={HINTS.reset}
              onClick={() => {
                // Back to the defaults and draw again from the first cut, even if nothing changed.
                setSettings(SEGMENTS_DEFAULTS);
                engineRef.current?.restart();
              }}
            >
              Reset
            </Action>
          </Actions>
          <Status>{status}</Status>
        </Section>
      </ToolPanel>
      <HintCard />
    </div>
  );
}
