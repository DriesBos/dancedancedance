'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import IconArrow from '@/components/Icons/IconArrow';
import { useHydrated } from '@/components/tools/hooks';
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
import { gsap } from '@/lib/gsap';
import { createColorBurst, type ColorBurst } from '@/lib/colorBurst/engine';
import { renderStage } from '@/lib/colorBurst/png';
import {
  clampNumber,
  COLORBURST_DEFAULTS,
  LIMITS,
  MAX_TEXT,
  normalizeSettings,
  settingsFromFile,
  settingsToFile,
  THEMES,
  type ColorBurstSettings,
  type NumberKey,
} from '@/lib/colorBurst/settings';
import { colorBurstCopy } from './colorBurstCopy';
import styles from './ColorBurstType.module.sass';

const STORAGE_KEY = 'driesbos.colorburst-type.v1';
const SAVED_KEY = 'driesbos.colorburst-type.saved.v1';

type SavedType = { name: string; settings: ColorBurstSettings };
const COPY = colorBurstCopy;
const HINTS = colorBurstCopy.hints;
/** Below this width the panel starts closed and lies over the stage. */
const NARROW = 770;
/** − and + change the size by this factor. */
const SIZE_STEP = 1.15;
/** Type size the fit is measured at. */
const MEASURE_SIZE = 100;
/** Fit leaves this share free: swapped numbers (8, 5, 0) are wider than their letters. */
const FIT_ROOM = 0.92;

type PngSize = 'frame' | '1080p' | '4k';
const PNG_SIZES: { key: PngSize; label: string }[] = [
  { key: 'frame', label: 'Frame ×2' },
  { key: '1080p', label: '1920 × 1080' },
  { key: '4k', label: '3840 × 2160' },
];

const downloadName = (extension: string) => toolDownloadName('colorburst-type', extension);
const percent = (value: number) => `${Math.round(value * 100)}%`;
const seconds = (value: number) => `${value.toFixed(2)} s`;

function readStored(): ColorBurstSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return (raw && normalizeSettings(JSON.parse(raw))) || COLORBURST_DEFAULTS;
  } catch {
    return COLORBURST_DEFAULTS;
  }
}

function readSaved(): SavedType[] {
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

/** One `.cbc` span per letter; spaces stay text and lines end in <br>. */
function buildCharacters(container: HTMLElement, text: string): HTMLElement[] {
  const characters: HTMLElement[] = [];
  const nodes: Node[] = [];
  text.split('\n').forEach((line, index) => {
    if (index > 0) nodes.push(document.createElement('br'));
    for (const character of Array.from(line)) {
      if (/\s/.test(character)) {
        nodes.push(document.createTextNode(character));
        continue;
      }
      const span = document.createElement('span');
      span.className = 'cbc';
      span.textContent = character;
      characters.push(span);
      nodes.push(span);
    }
  });
  container.replaceChildren(...nodes);
  return characters;
}

/**
 * ColorBurst Type (/tools/colorburst): the site's colour burst typography
 * on a stage of its own. Type a message, size it, tune how it bursts, and
 * export a PNG or the settings. The burst is lib/colorBurst/engine.ts, the
 * same one the site runs.
 */
export default function ColorBurstType() {
  const hydrated = useHydrated();
  return hydrated ? <ColorBurstTypeTool /> : <div className={styles.tool} aria-hidden="true" />;
}

function ColorBurstTypeTool() {
  const [settings, setSettings] = useState<ColorBurstSettings>(readStored);
  const [draft, setDraft] = useState(settings.text);
  const [fittedSize, setFittedSize] = useState(settings.size);
  const [frozen, setFrozen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(() => window.innerWidth > NARROW);
  const [pngSize, setPngSize] = useState<PngSize>('frame');
  const [status, setStatus] = useState('');
  const [saved, setSaved] = useState<SavedType[]>(readSaved);
  const [name, setName] = useState('');

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const textRef = useRef<HTMLDivElement | null>(null);
  const charactersRef = useRef<HTMLElement[]>([]);
  const engineRef = useRef<ColorBurst | null>(null);
  const frozenRef = useRef(frozen);
  const burstNextRef = useRef(false);
  const pointerRef = useRef({ x: 0, y: 0 });
  const frameRef = useRef(0);

  const displayText = settings.uppercase ? settings.text.toUpperCase() : settings.text;
  const typeSize = settings.fit ? fittedSize : settings.size;

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Storage full or blocked: the tool still works, it just won't remember.
    }
  }, [settings]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SAVED_KEY, JSON.stringify(saved));
    } catch {
      // Storage full or blocked: saved settings last until the page closes.
    }
  }, [saved]);

  // The engine, for the life of the tool.
  useEffect(() => {
    const engine = createColorBurst();
    engineRef.current = engine;
    return () => {
      cancelAnimationFrame(frameRef.current);
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setOptions({
      colors: settings.palette,
      radius: settings.radius * typeSize,
      activation: settings.activation,
      satellites: settings.satellites,
      hold: settings.hold,
      linger: settings.linger,
      swap: settings.swap,
      border: settings.border,
    });
  }, [settings, typeSize]);

  // The letters: rebuilt when the message changes.
  useLayoutEffect(() => {
    const container = textRef.current;
    if (!container) return;
    engineRef.current?.restoreAll();
    charactersRef.current = buildCharacters(container, displayText);
    if (burstNextRef.current) {
      burstNextRef.current = false;
      engineRef.current?.burst(charactersRef.current, {
        stagger: Math.min(0.03, 1.5 / Math.max(1, charactersRef.current.length)),
      });
    }
  }, [displayText]);

  // Fit: measure the message at a known size, then scale it to the stage.
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const text = textRef.current;
    if (!settings.fit || !canvas || !text) return;
    const fit = () => {
      const style = getComputedStyle(canvas);
      const width = canvas.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      const height = canvas.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      text.style.fontSize = `${MEASURE_SIZE}px`;
      const ratio = Math.min(width / Math.max(1, text.offsetWidth), height / Math.max(1, text.offsetHeight));
      const size = clampNumber('size', Math.floor(MEASURE_SIZE * ratio * FIT_ROOM));
      text.style.fontSize = `${size}px`;
      setFittedSize(size);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(canvas);
    let active = true;
    // Söhne may arrive after the first measure.
    void document.fonts.ready.then(() => {
      if (active) fit();
    });
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [settings.fit, displayText, settings.lineHeight, settings.tracking, settings.weight]);

  // Automatic waves.
  useEffect(() => {
    if (!settings.auto || frozen) return;
    let timeout = 0;
    const schedule = () => {
      timeout = window.setTimeout(
        () => {
          const characters = charactersRef.current;
          engineRef.current?.burst(characters, {
            stagger: Math.min(0.03, 1.5 / Math.max(1, characters.length)),
          });
          schedule();
        },
        settings.auto * 1000 * (0.75 + Math.random() * 0.5),
      );
    };
    schedule();
    return () => window.clearTimeout(timeout);
  }, [settings.auto, frozen]);

  // Freeze holds every running tween where it is.
  useEffect(() => {
    frozenRef.current = frozen;
    const tweens = gsap.getTweensOf(charactersRef.current);
    tweens.forEach((tween) => (frozen ? tween.pause() : tween.resume()));
  }, [frozen]);

  const patch = (next: Partial<ColorBurstSettings>) => setSettings((current) => ({ ...current, ...next }));

  const flash = (text: string) => {
    setStatus(text);
    window.setTimeout(() => setStatus((current) => (current === text ? '' : current)), 2000);
  };

  const burstNow = () => {
    const characters = charactersRef.current;
    if (frozen) setFrozen(false);
    engineRef.current?.burst(characters, {
      stagger: Math.min(0.03, 1.5 / Math.max(1, characters.length)),
    });
  };

  const submit = () => {
    const text = draft.slice(0, MAX_TEXT);
    if (!text.trim()) return;
    if (text === settings.text) {
      burstNow();
      return;
    }
    burstNextRef.current = true;
    patch({ text });
  };

  const resize = (direction: 1 | -1) => {
    const next = direction > 0 ? typeSize * SIZE_STEP : typeSize / SIZE_STEP;
    patch({ fit: false, size: clampNumber('size', Math.round(next)) });
  };

  // Stage: the letters near the pointer burst, once per frame.
  const track = (event: React.PointerEvent) => {
    if (frozenRef.current) return;
    pointerRef.current = { x: event.clientX, y: event.clientY };
    if (frameRef.current) return;
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = 0;
      const { x, y } = pointerRef.current;
      engineRef.current?.update(charactersRef.current, x, y, () => textRef.current);
    });
  };
  const release = () => {
    if (frozenRef.current) return;
    cancelAnimationFrame(frameRef.current);
    frameRef.current = 0;
    // A pointer far away: the lit letters fade out (or linger) as usual.
    engineRef.current?.update(charactersRef.current, -1e5, -1e5, () => textRef.current);
  };

  const downloadPng = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const size =
      pngSize === '1080p'
        ? { width: 1920, height: 1080 }
        : pngSize === '4k'
          ? { width: 3840, height: 2160 }
          : { width: canvas.clientWidth * 2, height: canvas.clientHeight * 2 };
    flash(COPY.status.rendering);
    const blob = await renderStage(canvas, charactersRef.current, {
      ...size,
      background: settings.background,
    }).catch(() => null);
    if (!blob) {
      flash(COPY.status.exportFailed);
      return;
    }
    download(downloadName('png'), blob);
    setStatus('');
  };

  const load = (next: ColorBurstSettings) => {
    setSettings(next);
    setDraft(next.text);
  };

  const saveType = () => {
    const label = name.trim();
    if (!label) return;
    setSaved((current) => [...current.filter((item) => item.name !== label), { name: label, settings }]);
    flash(COPY.status.saved(label));
    setName('');
  };

  const importFile = async (file: File) => {
    const next = settingsFromFile(await file.text());
    if (!next) {
      flash(COPY.status.notSettings);
      return;
    }
    load(next);
    setName(file.name.replace(/\.json$/i, ''));
    flash(COPY.status.imported);
  };

  const slider = (
    key: NumberKey,
    label: string,
    hint: string,
    display: (value: number) => string,
    value = settings[key],
    onChange: (value: number) => void = (next) => patch({ [key]: next }),
  ) => (
    <Slider
      id={`colorburst-${key}`}
      label={label}
      hint={hint}
      value={value}
      min={LIMITS[key].min}
      max={LIMITS[key].max}
      step={LIMITS[key].step}
      display={display(value)}
      onChange={onChange}
    />
  );

  return (
    <div className={styles.tool}>
      <div className={styles.stage} style={{ background: settings.background, color: settings.color }}>
        <div
          ref={canvasRef}
          className={styles.canvas}
          data-hint={HINTS.stage}
          data-fit={settings.fit ? 'true' : 'false'}
          data-align={settings.align}
          onPointerMove={track}
          onPointerDown={track}
          onPointerUp={(event) => {
            if (event.pointerType !== 'mouse') release();
          }}
          onPointerCancel={release}
          onPointerLeave={release}
        >
          <p className="visuallyHidden">{settings.text}</p>
          <div
            ref={textRef}
            aria-hidden="true"
            className={styles.text}
            style={{
              fontSize: settings.fit ? undefined : `${settings.size}px`,
              lineHeight: settings.lineHeight,
              letterSpacing: `${settings.tracking}em`,
              fontWeight: settings.weight === 'medium' ? 500 : 400,
            }}
          />
        </div>

        <form
          className={styles.composer}
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <button
            type="button"
            className={cx(styles.composerButton, 'cursorInteract')}
            aria-label={COPY.composer.smaller}
            data-hint={COPY.composer.smaller}
            onClick={() => resize(-1)}
          >
            −
          </button>
          <button
            type="button"
            className={cx(styles.composerButton, 'cursorInteract')}
            aria-label={COPY.composer.larger}
            data-hint={COPY.composer.larger}
            onClick={() => resize(1)}
          >
            +
          </button>
          <textarea
            className={styles.composerField}
            aria-label={COPY.composer.label}
            placeholder={COPY.composer.placeholder}
            data-focus-hint={HINTS.composer}
            value={draft}
            maxLength={MAX_TEXT}
            rows={Math.min(4, Math.max(1, draft.split('\n').length))}
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                submit();
              }
            }}
          />
          <button
            type="submit"
            className={cx(styles.composerButton, styles.send, 'cursorInteract')}
            aria-label={COPY.composer.send}
            data-hint={HINTS.composer}
            disabled={!draft.trim()}
          >
            <IconArrow />
          </button>
        </form>
      </div>

      <ToolPanel title={COPY.name} open={panelOpen} onOpenChange={setPanelOpen}>
        <Section title="Type">
          <Actions>
            <Check label="Fit" hint={HINTS.fit} checked={settings.fit} onChange={(fit) => patch({ fit, size: typeSize })} />
            <Check
              label="Uppercase"
              hint={HINTS.uppercase}
              checked={settings.uppercase}
              onChange={(uppercase) => patch({ uppercase })}
            />
          </Actions>
          {slider('size', 'Size', HINTS.size, (value) => `${Math.round(value)} px`, typeSize, (size) =>
            patch({ fit: false, size }),
          )}
          {slider('lineHeight', 'Line height', HINTS.lineHeight, (value) => value.toFixed(2))}
          {slider('tracking', 'Letter spacing', HINTS.tracking, (value) => value.toFixed(3))}
          <Actions>
            <Check
              label="Buch"
              hint={HINTS.weight}
              checked={settings.weight === 'regular'}
              onChange={() => patch({ weight: 'regular' })}
            />
            <Check
              label="Kräftig"
              hint={HINTS.weight}
              checked={settings.weight === 'medium'}
              onChange={() => patch({ weight: 'medium' })}
            />
          </Actions>
          <Actions>
            <Check
              label="Left"
              hint={HINTS.align}
              checked={settings.align === 'left'}
              onChange={() => patch({ align: 'left' })}
            />
            <Check
              label="Centre"
              hint={HINTS.align}
              checked={settings.align === 'center'}
              onChange={() => patch({ align: 'center' })}
            />
          </Actions>
        </Section>

        <Section title="Colour">
          <Actions>
            {THEMES.map((theme) => (
              <Check
                key={theme.name}
                label={theme.name}
                hint={HINTS.theme}
                checked={settings.background === theme.background && settings.color === theme.color}
                onChange={() => patch({ background: theme.background, color: theme.color })}
              />
            ))}
          </Actions>
          <ColorField
            label="Background"
            hint={HINTS.background}
            value={settings.background}
            onChange={(background) => patch({ background })}
          />
          <ColorField label="Type" hint={HINTS.color} value={settings.color} onChange={(color) => patch({ color })} />
        </Section>

        <Section title="Burst colours" hint={HINTS.palette}>
          {settings.palette.map((color, index) => (
            <ColorField
              key={index}
              label={`Colour ${index + 1}`}
              hint={HINTS.palette}
              value={color}
              onChange={(next) =>
                patch({ palette: settings.palette.map((other, at) => (at === index ? next : other)) })
              }
            />
          ))}
        </Section>

        <Section title="Burst">
          {slider('radius', 'Radius', HINTS.radius, (value) => `${value.toFixed(2)} em`)}
          {slider('activation', 'Amount', HINTS.activation, percent)}
          {slider('satellites', 'Spread', HINTS.satellites, (value) => String(value))}
          {slider('hold', 'Hold', HINTS.hold, seconds)}
          {slider('linger', 'Linger', HINTS.linger, percent)}
          {slider('swap', 'Letter swap', HINTS.swap, percent)}
          {slider('border', 'Outline', HINTS.border, percent)}
        </Section>

        <Section title="Motion">
          {slider('auto', 'Auto burst', HINTS.auto, (value) => (value ? `${value.toFixed(1)} s` : 'Off'))}
          <Actions>
            <Action hint={HINTS.burstNow} onClick={burstNow}>
              Burst now
            </Action>
            <Check label="Freeze" hint={HINTS.freeze} checked={frozen} onChange={setFrozen} />
          </Actions>
        </Section>

        <Section title="Saved items" hint={HINTS.saved}>
          <SavedItems
            id="colorburst-name"
            placeholder="Save name"
            saveHint={HINTS.save}
            name={name}
            onNameChange={setName}
            onSave={saveType}
            items={saved.map((item) => item.name)}
            onLoad={(itemName) => {
              const item = saved.find((other) => other.name === itemName);
              if (!item) return;
              load(item.settings);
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
            <Action hint={HINTS.png} onClick={() => void downloadPng()}>
              Download PNG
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
              label="Choose a ColorBurst Type settings file"
              accept=".json,application/json"
              onFile={(file) => void importFile(file)}
            >
              Import JSON
            </FileAction>
            <Action hint={HINTS.reset} onClick={() => load(COLORBURST_DEFAULTS)}>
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
