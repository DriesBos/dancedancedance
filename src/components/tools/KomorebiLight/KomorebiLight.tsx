'use client';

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
import { settingsToSnippet } from '@/lib/komorebi/embed';
import { settingsToPrompt } from '@/lib/komorebi/prompt';
import { createKomorebiRenderer, type KomorebiRenderer } from '@/lib/komorebi/renderer';
import {
  KOMOREBI_DEFAULTS,
  LIMITS,
  normalizeSettings,
  settingsFromFile,
  settingsToFile,
  type KomorebiSettings,
  type NumberKey,
} from '@/lib/komorebi/settings';
import { START_TIME } from '@/lib/komorebi/shader';
import { komorebiCopy } from './komorebiCopy';
import styles from './KomorebiLight.module.sass';

const STORAGE_KEY = 'driesbos.komorebi-light.v1';
const SAVED_KEY = 'driesbos.komorebi-light.saved.v1';

type SavedLight = { name: string; settings: KomorebiSettings };
const HINTS = komorebiCopy.hints;
/** Preview pixels per CSS pixel: the light is soft, so half resolution is plenty. */
const RENDER_SCALE = 0.5;
const POINTER_EASE = 0.03;

type PngSize = 'frame' | '1080p' | '4k';
const PNG_SIZES: { key: PngSize; label: string }[] = [
  { key: 'frame', label: 'Frame ×2' },
  { key: '1080p', label: '1920 × 1080' },
  { key: '4k', label: '3840 × 2160' },
];

const downloadName = (extension: string) => toolDownloadName('komorebi-light', extension);
const percent = (value: number) => `${Math.round(value * 100)}%`;
const times = (value: number) => `${value.toFixed(2)}×`;

function readStored(): KomorebiSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return (raw && normalizeSettings(JSON.parse(raw))) || KOMOREBI_DEFAULTS;
  } catch {
    return KOMOREBI_DEFAULTS;
  }
}

function readSaved(): SavedLight[] {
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
 * Komorebi Light (/tools/komorebi-effect): sunlight through leaves, drawn in
 * WebGL, with every part of it on a slider. Export a still, the settings, or
 * a snippet that runs the light as a page background.
 */
export default function KomorebiLight() {
  const hydrated = useHydrated();
  return hydrated ? <KomorebiLightTool /> : <div className={styles.tool} aria-hidden="true" />;
}

function KomorebiLightTool() {
  const [settings, setSettings] = useState<KomorebiSettings>(readStored);
  const [playing, setPlaying] = useState(true);
  const [panelOpen, setPanelOpen] = usePanelOpen();
  const [pngSize, setPngSize] = useState<PngSize>('frame');
  const [status, setStatus] = useState('');
  const [saved, setSaved] = useState<SavedLight[]>(readSaved);
  const [name, setName] = useState('');
  const [failed, setFailed] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<KomorebiRenderer | null>(null);
  // The animation reads these, so changing a slider never restarts it.
  const settingsRef = useRef(settings);
  const playingRef = useRef(playing);
  const timeRef = useRef(START_TIME);
  const pointerRef = useRef({ x: 0.5, y: 0.5 });
  const targetRef = useRef({ x: 0.5, y: 0.5 });
  const dragRef = useRef(false);

  const drawNow = () =>
    rendererRef.current?.draw(timeRef.current, pointerRef.current);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Storage full or blocked: the tool still works, it just won't remember.
    }
    settingsRef.current = settings;
    rendererRef.current?.setSettings(settings);
    if (!playingRef.current) drawNow();
  }, [settings]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SAVED_KEY, JSON.stringify(saved));
    } catch {
      // Storage full or blocked: saved lights last until the page closes.
    }
  }, [saved]);

  useEffect(() => {
    playingRef.current = playing;
  }, [playing]);

  // The renderer, its size and the animation loop.
  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return;
    const renderer = createKomorebiRenderer(canvas);
    if (!renderer) {
      setFailed(true);
      return;
    }
    rendererRef.current = renderer;
    renderer.setSettings(settingsRef.current);

    const resize = () => {
      const scale = RENDER_SCALE * Math.min(window.devicePixelRatio || 1, 2);
      renderer.resize(stage.clientWidth * scale, stage.clientHeight * scale);
      renderer.draw(timeRef.current, pointerRef.current);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(stage);
    resize();

    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(now - last, 100) / 1000;
      last = now;
      if (playingRef.current) {
        timeRef.current += dt * settingsRef.current.speed;
        const pointer = pointerRef.current;
        const target = targetRef.current;
        pointer.x += (target.x - pointer.x) * POINTER_EASE;
        pointer.y += (target.y - pointer.y) * POINTER_EASE;
        renderer.draw(timeRef.current, pointer);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      renderer.dispose();
      rendererRef.current = null;
    };
  }, []);

  const patch = (next: Partial<KomorebiSettings>) => setSettings((current) => ({ ...current, ...next }));

  const flash = (text: string) => {
    setStatus(text);
    window.setTimeout(() => setStatus((current) => (current === text ? '' : current)), 2000);
  };

  const copy = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      flash(komorebiCopy.status.copied(label));
    } catch {
      flash(komorebiCopy.status.copyBlocked);
    }
  };

  // Stage: pointer position (from the bottom left, 0 to 1); dragging moves the bloom.
  const stagePoint = (event: React.PointerEvent) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, 1 - (event.clientY - rect.top) / rect.height)),
    };
  };
  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    dragRef.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = stagePoint(event);
    patch({ bloomX: point.x, bloomY: point.y });
  };
  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const point = stagePoint(event);
    targetRef.current = point;
    if (dragRef.current) patch({ bloomX: point.x, bloomY: point.y });
  };
  const endDrag = () => {
    dragRef.current = false;
  };

  const downloadPng = () => {
    const stage = stageRef.current;
    if (!stage) return;
    const size =
      pngSize === '1080p'
        ? { width: 1920, height: 1080 }
        : pngSize === '4k'
          ? { width: 3840, height: 2160 }
          : { width: stage.clientWidth * 2, height: stage.clientHeight * 2 };
    flash(komorebiCopy.status.rendering);
    const canvas = document.createElement('canvas');
    const renderer = createKomorebiRenderer(canvas, { preserve: true });
    if (!renderer) {
      flash(komorebiCopy.status.exportFailed);
      return;
    }
    renderer.setSettings(settings);
    renderer.resize(size.width, size.height);
    renderer.draw(timeRef.current, pointerRef.current);
    canvas.toBlob((blob) => {
      renderer.dispose();
      canvas.getContext('webgl')?.getExtension('WEBGL_lose_context')?.loseContext();
      if (!blob) {
        flash(komorebiCopy.status.exportFailed);
        return;
      }
      download(downloadName('png'), blob);
      setStatus('');
    }, 'image/png');
  };

  const saveLight = () => {
    const label = name.trim();
    if (!label) return;
    setSaved((current) => [...current.filter((item) => item.name !== label), { name: label, settings }]);
    flash(komorebiCopy.status.saved(label));
    setName('');
  };

  const importFile = async (file: File) => {
    const next = settingsFromFile(await file.text());
    if (!next) {
      flash(komorebiCopy.status.notSettings);
      return;
    }
    setSettings(next);
    setName(file.name.replace(/\.json$/i, ''));
    flash(komorebiCopy.status.imported);
  };

  const slider = (key: NumberKey, label: string, hint: string, display: (value: number) => string) => (
    <Slider
      id={`komorebi-${key}`}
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

  return (
    <div className={styles.tool}>
      <div
        ref={stageRef}
        className={styles.stage}
        data-hint={HINTS.stage}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onPointerLeave={() => {
          targetRef.current = { x: 0.5, y: 0.5 };
        }}
        style={{ background: settings.ground }}
      >
        <canvas ref={canvasRef} className={styles.canvas} aria-label={komorebiCopy.name} role="img" />
        {failed ? <p className={styles.notice}>{komorebiCopy.noWebgl}</p> : null}
      </div>

      <ToolPanel
        title={komorebiCopy.name}
        open={panelOpen}
        onOpenChange={setPanelOpen}
        onRandomise={() => patch({ seed: Math.floor(Math.random() * 999) + 1 })}
      >
        <Section title="Light">
          {slider('spotSize', 'Spot size', HINTS.spotSize, times)}
          {slider('softness', 'Softness', HINTS.softness, times)}
          {slider('density', 'Density', HINTS.density, percent)}
          {slider('depth', 'Depth', HINTS.depth, percent)}
          {slider('brightness', 'Brightness', HINTS.brightness, percent)}
        </Section>

        <Section title="Leaves">
          {slider('scale', 'Scale', HINTS.scale, (value) => value.toFixed(1))}
          {slider('warp', 'Warp', HINTS.warp, (value) => value.toFixed(2))}
          {slider('patches', 'Patches', HINTS.patches, percent)}
        </Section>

        <Section title="Motion">
          {slider('speed', 'Speed', HINTS.speed, times)}
          {slider('wind', 'Wind', HINTS.wind, times)}
          <Actions>
            <Action hint={HINTS.play} onClick={() => setPlaying(!playing)}>
              {playing ? 'Stop' : 'Play'}
            </Action>
            <Check
              label="Pointer interaction"
              hint={HINTS.parallax}
              checked={settings.parallax}
              onChange={(parallax) => patch({ parallax })}
            />
            <Action hint={HINTS.seed} onClick={() => patch({ seed: Math.floor(Math.random() * 999) + 1 })}>
              Renew leaves
            </Action>
          </Actions>
        </Section>

        <Section title="Bloom Layer" hint={HINTS.bloom}>
          {slider('bloomStrength', 'Strength', HINTS.bloomStrength, times)}
          {slider('bloomRadius', 'Radius', HINTS.bloomRadius, (value) => value.toFixed(2))}
          {slider('bloomX', 'From left', HINTS.bloomX, percent)}
          {slider('bloomY', 'From bottom', HINTS.bloomY, percent)}
        </Section>

        <Section title="Colour">
          <ColorField label="Ground" hint={HINTS.ground} value={settings.ground} onChange={(ground) => patch({ ground })} />
          <ColorField label="Light" hint={HINTS.sun} value={settings.sun} onChange={(sun) => patch({ sun })} />
          {slider('grain', 'Grain', HINTS.grain, (value) => value.toFixed(3))}
        </Section>

        <Section title="Saved items" hint={HINTS.saved}>
          <SavedItems
            id="komorebi-name"
            placeholder="Save name"
            saveHint={HINTS.save}
            name={name}
            onNameChange={setName}
            onSave={saveLight}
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
              label="Choose a Komorebi Light settings file"
              accept=".json,application/json"
              onFile={(file) => void importFile(file)}
            >
              Import JSON
            </FileAction>
            <Action hint={HINTS.reset} onClick={() => setSettings(KOMOREBI_DEFAULTS)}>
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
