'use client';

import { useEffect, useRef, useState } from 'react';
import { useHydrated, usePanelOpen } from '@/components/tools/hooks';
import HintCard from '@/components/tools/HintCard/HintCard';
import { randomPick } from '@/components/tools/random';
import { download, downloadName as toolDownloadName } from '@/components/tools/download';
import {
  Action,
  Actions,
  Check,
  ColorField,
  FileAction,
  SavedItems,
  Section,
  Slider,
  Status,
  ToolPanel,
} from '@/components/tools/ToolPanel/ToolPanel';
import { settingsToSnippet } from '@/lib/radiant/embed';
import { radiantEngine, type RadiantEngine } from '@/lib/radiant/engine';
import { settingsToPrompt } from '@/lib/radiant/prompt';
import {
  COMPOSITIONS,
  COMPOSITION_LABELS,
  LIMITS,
  randomLook,
  MOTIONS,
  RADIANT_DEFAULTS,
  SCHEME_LABELS,
  SCHEME_NAMES,
  normalizeSettings,
  schemeColors,
  settingsFromFile,
  settingsToFile,
  toEngineSettings,
  type ColorKey,
  type Composition,
  type Motion,
  type NumberKey,
  type RadiantSettings,
} from '@/lib/radiant/settings';
import { radiantCopy } from './radiantCopy';
import styles from './Radiant.module.sass';

const STORAGE_KEY = 'driesbos.radiant.v1';
const SAVED_KEY = 'driesbos.radiant.saved.v1';

type SavedSun = { name: string; settings: RadiantSettings };
const HINTS = radiantCopy.hints;

type ExportSize = 'frame' | 'square' | '1080p' | '4k';
const EXPORT_SIZES: { key: ExportSize; label: string }[] = [
  { key: 'frame', label: 'Frame ×2' },
  { key: 'square', label: '2160 × 2160' },
  { key: '1080p', label: '1920 × 1080' },
  { key: '4k', label: '3840 × 2160' },
];

const COLORS: { key: ColorKey; label: string; hint: string }[] = [
  { key: 'background', label: 'Background', hint: HINTS.background },
  { key: 'rayColor', label: 'Rays', hint: HINTS.rayColor },
  { key: 'discColor', label: 'Disc', hint: HINTS.discColor },
];

const COMPOSITION_KEYS = Object.keys(COMPOSITIONS) as Composition[];
const MOTION_KEYS: { key: Motion; label: string }[] = [
  { key: 'still', label: 'Still' },
  { key: 'breathe', label: 'Breathe' },
  { key: 'wave', label: 'Wave' },
  { key: 'shimmer', label: 'Shimmer' },
];
const degrees = (value: number) => `${Math.round(value)}°`;

const downloadName = (extension: string) => toolDownloadName('radiant', extension);
const fixed = (digits: number) => (value: number) => value.toFixed(digits);
const whole = (value: number) => String(Math.round(value));
const percent = (value: number) => `${Math.round(value * 100)}%`;

function readStored(): RadiantSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return (raw && normalizeSettings(JSON.parse(raw))) || RADIANT_DEFAULTS;
  } catch {
    return RADIANT_DEFAULTS;
  }
}

function readSaved(): SavedSun[] {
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

/**
 * Radiant (/tools/radiant): the rays from the site's old RADIANT theme, as a
 * tool. Rays from a centre disc on a 2D canvas, with tapering, uneven ends,
 * glow, grain and colour schemes. Export a PNG, an SVG, the settings, a
 * snippet or an AI prompt.
 */
export default function Radiant() {
  const hydrated = useHydrated();
  return hydrated ? <RadiantTool /> : <div className={styles.tool} aria-hidden="true" />;
}

function RadiantTool() {
  const [settings, setSettings] = useState<RadiantSettings>(readStored);
  const [playing, setPlaying] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [panelOpen, setPanelOpen] = usePanelOpen();
  const [exportSize, setExportSize] = useState<ExportSize>('frame');
  const [status, setStatus] = useState('');
  const [saved, setSaved] = useState<SavedSun[]>(readSaved);
  const [name, setName] = useState('');
  const [failed, setFailed] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<RadiantEngine | null>(null);
  // The animation reads these, so changing a slider never restarts it.
  const settingsRef = useRef(settings);
  const playingRef = useRef(playing);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Storage full or blocked: the tool still works, it just won't remember.
    }
    settingsRef.current = settings;
    const engine = engineRef.current;
    if (!engine) return;
    engine.setSettings(toEngineSettings(settings));
    engine.draw();
  }, [settings]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SAVED_KEY, JSON.stringify(saved));
    } catch {
      // Storage full or blocked: saved suns last until the page closes.
    }
  }, [saved]);

  useEffect(() => {
    playingRef.current = playing;
  }, [playing]);

  // The engine, its size and the spin.
  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return;
    const engine = radiantEngine(canvas);
    if (!engine) {
      setFailed(true);
      return;
    }
    engineRef.current = engine;
    engine.setSettings(toEngineSettings(settingsRef.current));
    if (settingsRef.current.growIn && playingRef.current) engine.growIn();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      engine.resize(stage.clientWidth * dpr, stage.clientHeight * dpr);
      engine.draw();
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
      if (playingRef.current && visible && engine.isAnimating()) {
        engine.step(seconds);
        engine.draw();
      }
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

  const patch = (next: Partial<RadiantSettings>) => setSettings((current) => ({ ...current, ...next }));

  // A new sun: new seed, shape and colour scheme, within the sliders' limits
  // (the rays and thickness in their calmer part).
  const randomise = () => {
    const randomScheme = () => {
      const scheme = randomPick(SCHEME_NAMES.filter((name) => name !== settings.scheme));
      return { scheme, ...schemeColors(scheme) };
    };
    // Dense fine rays near the defaults; the ranges are RADIANT_RANDOM.
    patch({ ...randomLook(), ...randomScheme() });
  };

  // A colour change turns the scheme custom.
  const setColor = (key: ColorKey, value: string) => patch({ scheme: 'custom', [key]: value });

  const flash = (text: string) => {
    setStatus(text);
    window.setTimeout(() => setStatus((current) => (current === text ? '' : current)), 2000);
  };

  const copy = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      flash(radiantCopy.status.copied(label));
    } catch {
      flash(radiantCopy.status.copyBlocked);
    }
  };

  /** A second engine at the export size, at the stage's current turn. */
  const exportEngine = () => {
    const stage = stageRef.current;
    const live = engineRef.current;
    if (!stage || !live) return null;
    const size =
      exportSize === 'square'
        ? { width: 2160, height: 2160 }
        : exportSize === '1080p'
          ? { width: 1920, height: 1080 }
          : exportSize === '4k'
            ? { width: 3840, height: 2160 }
            : { width: stage.clientWidth * 2, height: stage.clientHeight * 2 };
    const canvas = document.createElement('canvas');
    const engine = radiantEngine(canvas);
    if (!engine) return null;
    engine.resize(size.width, size.height);
    engine.setSettings(toEngineSettings(settings));
    engine.setState(live.getState());
    return { canvas, engine };
  };

  const downloadPng = () => {
    flash(radiantCopy.status.rendering);
    const made = exportEngine();
    if (!made) {
      flash(radiantCopy.status.exportFailed);
      return;
    }
    made.engine.draw();
    made.canvas.toBlob((blob) => {
      if (!blob) {
        flash(radiantCopy.status.exportFailed);
        return;
      }
      download(downloadName('png'), blob);
      setStatus('');
    }, 'image/png');
  };

  const downloadSvg = () => {
    const made = exportEngine();
    if (!made) {
      flash(radiantCopy.status.exportFailed);
      return;
    }
    download(downloadName('svg'), new Blob([made.engine.svg()], { type: 'image/svg+xml' }));
  };

  const saveSun = () => {
    const label = name.trim();
    if (!label) return;
    setSaved((current) => [...current.filter((item) => item.name !== label), { name: label, settings }]);
    flash(radiantCopy.status.saved(label));
    setName('');
  };

  const importFile = async (file: File) => {
    const next = settingsFromFile(await file.text());
    if (!next) {
      flash(radiantCopy.status.notSettings);
      return;
    }
    setSettings(next);
    setName(file.name.replace(/\.json$/i, ''));
    flash(radiantCopy.status.imported);
  };

  const slider = (key: NumberKey, label: string, hint: string, display: (value: number) => string) => (
    <Slider
      id={`radiant-${key}`}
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

  const toEdge =
    settings.ends === 'frame' &&
    settings.reach === 1 &&
    settings.frameWidth === 1 &&
    settings.frameHeight === 1 &&
    settings.irregular === 0;
  const matches = (preset: Partial<RadiantSettings>) =>
    Object.entries(preset).every(([field, value]) => settings[field as keyof RadiantSettings] === value);
  const composition = COMPOSITION_KEYS.find((key) => matches(COMPOSITIONS[key]));
  const motion = MOTION_KEYS.find(({ key }) => matches(MOTIONS[key]))?.key;
  const growIn = () => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.growIn();
    setPlaying(true);
  };

  return (
    <div className={styles.tool}>
      <div ref={stageRef} className={styles.stage} data-hint={HINTS.stage} style={{ background: settings.background }}>
        <canvas ref={canvasRef} className={styles.canvas} aria-label={radiantCopy.name} role="img" />
        {failed ? <p className={styles.notice}>{radiantCopy.noCanvas}</p> : null}
      </div>

      <ToolPanel title={radiantCopy.name} open={panelOpen} onOpenChange={setPanelOpen} onRandomise={randomise}>
        <Section title="Composition" hint={HINTS.composition}>
          <Actions>
            {COMPOSITION_KEYS.map((key) => (
              <Check
                key={key}
                label={COMPOSITION_LABELS[key]}
                hint={radiantCopy.compositions[key]}
                checked={composition === key}
                onChange={() => patch(COMPOSITIONS[key])}
              />
            ))}
          </Actions>
        </Section>

        <Section title="Sun">
          {slider('x', 'Left to right', HINTS.x, percent)}
          {slider('y', 'Top to bottom', HINTS.y, percent)}
          {slider('disc', 'Disc', HINTS.disc, fixed(2))}
          <Actions>
            <Check
              label="Solid"
              hint={HINTS.solid}
              checked={settings.discStyle === 'solid'}
              onChange={() => patch({ discStyle: 'solid' })}
            />
            <Check
              label="Ring"
              hint={HINTS.ring}
              checked={settings.discStyle === 'ring'}
              onChange={() => patch({ discStyle: 'ring' })}
            />
          </Actions>
          {slider('gap', 'Gap', HINTS.gap, whole)}
        </Section>

        <Section title="Rays">
          {slider('rays', 'Rays', HINTS.rays, whole)}
          {slider('arc', 'Fan', HINTS.arc, degrees)}
          {slider('thickness', 'Thickness', HINTS.thickness, fixed(1))}
          {slider('variation', 'Width variation', HINTS.variation, percent)}
          {slider('spacing', 'Spacing jitter', HINTS.spacing, percent)}
          {slider('alternate', 'Alternate', HINTS.alternate, percent)}
        </Section>

        <Section title="Ends" hint={HINTS.ends}>
          <Actions>
            <Check
              label="Frame"
              hint={HINTS.frame}
              checked={settings.ends === 'frame' && !toEdge}
              onChange={() => patch({ ends: 'frame' })}
            />
            <Check
              label="Circle"
              hint={HINTS.circle}
              checked={settings.ends === 'circle'}
              onChange={() => patch({ ends: 'circle' })}
            />
            <Check
              label="To the edge"
              hint={HINTS.edge}
              checked={toEdge}
              onChange={() => patch({ ends: 'frame', reach: 1, frameWidth: 1, frameHeight: 1, irregular: 0 })}
            />
          </Actions>
          {slider('reach', 'Reach', HINTS.reach, fixed(2))}
          {slider('frameWidth', 'Frame width', HINTS.frameWidth, percent)}
          {slider('frameHeight', 'Frame height', HINTS.frameHeight, percent)}
          {slider('irregular', 'Irregular ends', HINTS.irregular, percent)}
          {slider('dots', 'End dots', HINTS.dots, fixed(1))}
        </Section>

        <Section title="Motion" hint={HINTS.motion}>
          {slider('spin', 'Spin', HINTS.spin, fixed(2))}
          <Actions>
            {MOTION_KEYS.map(({ key, label }) => (
              <Check
                key={key}
                label={label}
                hint={HINTS[`${key}Motion`]}
                checked={motion === key}
                onChange={() => patch(MOTIONS[key])}
              />
            ))}
          </Actions>
          {slider('breathe', 'Breathe', HINTS.breatheMotion, percent)}
          {slider('wave', 'Wave', HINTS.waveMotion, percent)}
          {settings.wave > 0 ? slider('waves', 'Wave crests', HINTS.waves, whole) : null}
          {slider('shimmer', 'Shimmer', HINTS.shimmerMotion, percent)}
          {slider('tempo', 'Tempo', HINTS.tempo, fixed(2))}
          <Actions>
            <Check
              label="Grow in on load"
              hint={HINTS.growInOnLoad}
              checked={settings.growIn}
              onChange={(value) => patch({ growIn: value })}
            />
          </Actions>
          <Actions>
            <Action hint={HINTS.play} onClick={() => setPlaying(!playing)}>
              {playing ? 'Stop' : 'Play'}
            </Action>
            <Action hint={HINTS.growIn} onClick={growIn}>
              Grow in
            </Action>
            <Action hint={HINTS.seed} onClick={() => patch({ seed: Math.floor(Math.random() * 999) + 1 })}>
              Shuffle
            </Action>
          </Actions>
        </Section>

        <Section title="Colour" hint={HINTS.scheme}>
          <Actions>
            {SCHEME_NAMES.map((scheme) => (
              <Check
                key={scheme}
                label={SCHEME_LABELS[scheme]}
                hint={HINTS.scheme}
                checked={settings.scheme === scheme}
                onChange={() => patch({ scheme, ...schemeColors(scheme) })}
              />
            ))}
          </Actions>
          {COLORS.map((color) => (
            <ColorField
              key={color.key}
              label={color.label}
              hint={color.hint}
              value={settings[color.key]}
              onChange={(value) => setColor(color.key, value)}
            />
          ))}
        </Section>

        <Section title="Saved items" hint={HINTS.saved}>
          <SavedItems
            id="radiant-name"
            placeholder="Save name"
            saveHint={HINTS.save}
            name={name}
            onNameChange={setName}
            onSave={saveSun}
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
            {EXPORT_SIZES.map((size) => (
              <Check
                key={size.key}
                label={size.label}
                hint={HINTS.pngSize}
                checked={exportSize === size.key}
                onChange={() => setExportSize(size.key)}
              />
            ))}
          </Actions>
          <Actions>
            <Action hint={HINTS.png} disabled={failed} onClick={downloadPng}>
              Download PNG
            </Action>
            <Action hint={HINTS.svgFile} disabled={failed} onClick={downloadSvg}>
              Download SVG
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
              label="Choose a Radiant settings file"
              accept=".json,application/json"
              onFile={(file) => void importFile(file)}
            >
              Import JSON
            </FileAction>
            <Action hint={HINTS.reset} onClick={() => setSettings(RADIANT_DEFAULTS)}>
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
