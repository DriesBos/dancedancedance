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
  FileAction,
  SavedItems,
  Section,
  Slider,
  Status,
  ToolPanel,
} from '@/components/tools/ToolPanel/ToolPanel';
import { settingsToSnippet } from '@/lib/auguries/embed';
import { auguriesEngine, type AuguriesEngine } from '@/lib/auguries/engine';
import { settingsToPrompt } from '@/lib/auguries/prompt';
import {
  AUGURIES_DEFAULTS,
  FLOCK_PRESETS,
  LIMITS,
  MAX_BIRDS,
  SKY_LABELS,
  SKY_PALETTES,
  normalizeSettings,
  resolvePalette,
  settingsFromFile,
  settingsToFile,
  toEngineSettings,
  type AuguriesSettings,
  type ColorKey,
  type CursorMode,
  type FlockPreset,
  type NumberKey,
  type SkyChoice,
} from '@/lib/auguries/settings';
import { CAMERA, HAZE, SHADERS } from '@/lib/auguries/shaders';
import { auguriesCopy } from './auguriesCopy';
import styles from './Auguries.module.sass';

const STORAGE_KEY = 'driesbos.auguries.v1';
const SAVED_KEY = 'driesbos.auguries.saved.v1';
const ENGINE_CONFIG = { shaders: SHADERS, camera: CAMERA, haze: HAZE, maxBirds: MAX_BIRDS };

type SavedFlock = { name: string; settings: AuguriesSettings };
const HINTS = auguriesCopy.hints;

type PngSize = 'frame' | '1080p' | '4k';
const PNG_SIZES: { key: PngSize; label: string }[] = [
  { key: 'frame', label: 'Frame ×2' },
  { key: '1080p', label: '1920 × 1080' },
  { key: '4k', label: '3840 × 2160' },
];

const CURSORS: { key: CursorMode; label: string }[] = [
  { key: 'flee', label: 'Flee' },
  { key: 'attract', label: 'Attract' },
  { key: 'off', label: 'Off' },
];
const FLOCKS: { key: FlockPreset; label: string }[] = [
  { key: 'calm', label: 'Calm' },
  { key: 'murmuration', label: 'Murmuration' },
  { key: 'chaotic', label: 'Chaotic' },
];
const SKIES = Object.keys(SKY_LABELS) as Exclude<SkyChoice, 'custom'>[];
const COLORS: { key: Exclude<ColorKey, 'bird'>; label: string }[] = [
  { key: 'top', label: 'Top' },
  { key: 'horizon', label: 'Horizon' },
  { key: 'bottom', label: 'Bottom' },
  { key: 'haze', label: 'Haze' },
];

const downloadName = (extension: string) => toolDownloadName('auguries', extension);
const times = (value: number) => `${value.toFixed(2)}×`;
const whole = (value: number) => String(Math.round(value));

function readStored(): AuguriesSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return (raw && normalizeSettings(JSON.parse(raw))) || AUGURIES_DEFAULTS;
  } catch {
    return AUGURIES_DEFAULTS;
  }
}

function readSaved(): SavedFlock[] {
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
 * Auguries (/tools/auguries): the flock of birds from the site's old
 * Auguries theme, as a tool. Boids on the CPU, drawn with WebGL2 over a sky
 * for each time of day. Export a still, the settings, a snippet or an AI prompt.
 */
export default function Auguries() {
  const hydrated = useHydrated();
  return hydrated ? <AuguriesTool /> : <div className={styles.tool} aria-hidden="true" />;
}

function AuguriesTool() {
  const [settings, setSettings] = useState<AuguriesSettings>(readStored);
  const [playing, setPlaying] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [panelOpen, setPanelOpen] = usePanelOpen();
  const [pngSize, setPngSize] = useState<PngSize>('frame');
  const [status, setStatus] = useState('');
  const [saved, setSaved] = useState<SavedFlock[]>(readSaved);
  const [name, setName] = useState('');
  const [failed, setFailed] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<AuguriesEngine | null>(null);
  // The animation reads these, so changing a slider never restarts it.
  const settingsRef = useRef(settings);
  const playingRef = useRef(playing);
  const seedRef = useRef(settings.seed);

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
    if (seedRef.current !== settings.seed) {
      seedRef.current = settings.seed;
      engine.reseed(settings.seed);
    }
    if (!playingRef.current) engine.draw();
  }, [settings]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SAVED_KEY, JSON.stringify(saved));
    } catch {
      // Storage full or blocked: saved flocks last until the page closes.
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
    const engine = auguriesEngine(canvas, ENGINE_CONFIG);
    if (!engine) {
      setFailed(true);
      return;
    }
    engineRef.current = engine;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      engine.resize(stage.clientWidth * dpr, stage.clientHeight * dpr);
      engine.draw();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(stage);
    resize();
    engine.setSettings(toEngineSettings(settingsRef.current));
    engine.draw();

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
      if (playingRef.current && visible) {
        engine.step(seconds * settingsRef.current.speed);
        engine.draw();
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      visibility.disconnect();
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const patch = (next: Partial<AuguriesSettings>) => setSettings((current) => ({ ...current, ...next }));

  const chooseSky = (sky: Exclude<SkyChoice, 'custom'>) =>
    setSettings((current) => ({ ...current, sky, ...SKY_PALETTES[sky] }));

  // A colour change turns the current sky into a custom one, starting from what shows.
  const setSkyColor = (key: Exclude<ColorKey, 'bird'>, value: string) =>
    setSettings((current) => ({ ...current, ...resolvePalette(current), sky: 'custom', [key]: value }));

  const flash = (text: string) => {
    setStatus(text);
    window.setTimeout(() => setStatus((current) => (current === text ? '' : current)), 2000);
  };

  const copy = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      flash(auguriesCopy.status.copied(label));
    } catch {
      flash(auguriesCopy.status.copyBlocked);
    }
  };

  const stagePoint = (event: React.PointerEvent) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) / rect.width,
      y: (event.clientY - rect.top) / rect.height,
    };
  };

  const downloadPng = () => {
    const stage = stageRef.current;
    const live = engineRef.current;
    if (!stage || !live) return;
    const size =
      pngSize === '1080p'
        ? { width: 1920, height: 1080 }
        : pngSize === '4k'
          ? { width: 3840, height: 2160 }
          : { width: stage.clientWidth * 2, height: stage.clientHeight * 2 };
    flash(auguriesCopy.status.rendering);
    const canvas = document.createElement('canvas');
    const engine = auguriesEngine(canvas, { ...ENGINE_CONFIG, preserve: true });
    if (!engine) {
      flash(auguriesCopy.status.exportFailed);
      return;
    }
    engine.resize(size.width, size.height);
    engine.setSettings(toEngineSettings(settings));
    engine.setState(live.getState());
    engine.draw();
    canvas.toBlob((blob) => {
      engine.dispose();
      canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
      if (!blob) {
        flash(auguriesCopy.status.exportFailed);
        return;
      }
      download(downloadName('png'), blob);
      setStatus('');
    }, 'image/png');
  };

  const saveFlock = () => {
    const label = name.trim();
    if (!label) return;
    setSaved((current) => [...current.filter((item) => item.name !== label), { name: label, settings }]);
    flash(auguriesCopy.status.saved(label));
    setName('');
  };

  const importFile = async (file: File) => {
    const next = settingsFromFile(await file.text());
    if (!next) {
      flash(auguriesCopy.status.notSettings);
      return;
    }
    setSettings(next);
    setName(file.name.replace(/\.json$/i, ''));
    flash(auguriesCopy.status.imported);
  };

  const slider = (key: NumberKey, label: string, hint: string, display: (value: number) => string) => (
    <Slider
      id={`auguries-${key}`}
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

  const palette = resolvePalette(settings);
  const flockPreset = FLOCKS.find(({ key }) =>
    Object.entries(FLOCK_PRESETS[key]).every(([field, value]) => settings[field as NumberKey] === value),
  )?.key;

  return (
    <div className={styles.tool}>
      <div
        ref={stageRef}
        className={styles.stage}
        data-hint={HINTS.stage}
        onPointerMove={(event) => engineRef.current?.setPointer(stagePoint(event))}
        onPointerDown={(event) => engineRef.current?.setPointer(stagePoint(event))}
        onPointerLeave={() => engineRef.current?.setPointer(null)}
        style={{
          background: `linear-gradient(180deg, ${palette.top} 0%, ${palette.horizon} 52%, ${palette.bottom} 100%)`,
        }}
      >
        <canvas ref={canvasRef} className={styles.canvas} aria-label={auguriesCopy.name} role="img" />
        {failed ? <p className={styles.notice}>{auguriesCopy.noWebgl}</p> : null}
      </div>

      <ToolPanel
        title={auguriesCopy.name}
        open={panelOpen}
        onOpenChange={setPanelOpen}
        onRandomise={() => {
          // A new flock under a new sky.
          const sky = randomPick(SKIES.filter((name) => name !== settings.sky));
          setSettings((current) => ({
            ...current,
            seed: Math.floor(Math.random() * 999) + 1,
            sky,
            ...SKY_PALETTES[sky],
          }));
        }}
      >
        <Section title="Flock">
          {slider('birds', 'Birds', HINTS.birds, whole)}
          {slider('size', 'Size', HINTS.size, times)}
          {slider('speed', 'Speed', HINTS.speed, times)}
          {slider('flap', 'Wing beat', HINTS.flap, times)}
          <Actions>
            <Action hint={HINTS.play} onClick={() => setPlaying(!playing)}>
              {playing ? 'Stop' : 'Play'}
            </Action>
            <Action hint={HINTS.seed} onClick={() => patch({ seed: Math.floor(Math.random() * 999) + 1 })}>
              Release again
            </Action>
          </Actions>
        </Section>

        <Section title="Behaviour" hint={HINTS.flock}>
          <Actions>
            {FLOCKS.map((flock) => (
              <Check
                key={flock.key}
                label={flock.label}
                hint={HINTS[flock.key]}
                checked={flockPreset === flock.key}
                onChange={() => patch(FLOCK_PRESETS[flock.key])}
              />
            ))}
          </Actions>
          {slider('separation', 'Separation', HINTS.separation, whole)}
          {slider('alignment', 'Alignment', HINTS.alignment, whole)}
          {slider('cohesion', 'Cohesion', HINTS.cohesion, whole)}
          {slider('gather', 'Gather', HINTS.gather, (value) => value.toFixed(1))}
        </Section>

        <Section title="Pointer" hint={HINTS.cursor}>
          <Actions>
            {CURSORS.map((cursor) => (
              <Check
                key={cursor.key}
                label={cursor.label}
                hint={HINTS[cursor.key]}
                checked={settings.cursor === cursor.key}
                onChange={() => patch({ cursor: cursor.key })}
              />
            ))}
          </Actions>
          {slider('reactivity', 'Reactivity', HINTS.reactivity, times)}
          {slider('radius', 'Radius', HINTS.radius, whole)}
        </Section>

        <Section title="Sky" hint={HINTS.sky}>
          <Actions>
            {SKIES.map((sky) => (
              <Check
                key={sky}
                label={SKY_LABELS[sky]}
                hint={HINTS.sky}
                checked={settings.sky === sky}
                onChange={() => chooseSky(sky)}
              />
            ))}
          </Actions>
          {COLORS.map((color) => (
            <ColorField
              key={color.key}
              label={color.label}
              hint={HINTS[color.key]}
              value={palette[color.key]}
              onChange={(value) => setSkyColor(color.key, value)}
            />
          ))}
          {slider('hazeAmount', 'Haze amount', HINTS.hazeAmount, times)}
          <ColorField label="Birds" hint={HINTS.bird} value={settings.bird} onChange={(bird) => patch({ bird })} />
        </Section>

        <Section title="Saved items" hint={HINTS.saved}>
          <SavedItems
            id="auguries-name"
            placeholder="Save name"
            saveHint={HINTS.save}
            name={name}
            onNameChange={setName}
            onSave={saveFlock}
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
            {PNG_SIZES.map((size) => (
              <Check
                key={size.key}
                label={size.label}
                hint={HINTS.pngSize}
                checked={pngSize === size.key}
                onChange={() => setPngSize(size.key)}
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
              label="Choose an Auguries settings file"
              accept=".json,application/json"
              onFile={(file) => void importFile(file)}
            >
              Import JSON
            </FileAction>
            <Action hint={HINTS.reset} onClick={() => setSettings(AUGURIES_DEFAULTS)}>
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
