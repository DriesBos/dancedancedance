'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useHydrated, usePanelOpen } from '@/components/tools/hooks';
import HintCard from '@/components/tools/HintCard/HintCard';
import { randomStep } from '@/components/tools/random';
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
import { createColorBurst, type ColorBurst } from '@/lib/colorBurst/engine';
import { DEFAULT_TEXT } from '@/lib/colorBurst/defaultText';
import { settingsToPrompt } from '@/lib/colorBurst/prompt';
import {
  clampNumber,
  COLORBURST_DEFAULTS,
  LIMITS,
  MAX_TEXT,
  normalizeSettings,
  settingsFromFile,
  settingsToFile,
  THEMES,
  type Align,
  type ColorBurstSettings,
  type NumberKey,
} from '@/lib/colorBurst/settings';
import { colorBurstCopy } from './colorBurstCopy';
import styles from './ColorBurstType.module.sass';

// v3: a short centred paragraph without automatic waves replaces v2's long text.
const STORAGE_KEY = 'driesbos.colorburst-type.v3';
const SAVED_KEY = 'driesbos.colorburst-type.saved.v1';

type SavedType = { name: string; settings: ColorBurstSettings };
const COPY = colorBurstCopy;
const HINTS = colorBurstCopy.hints;
/** − and + change the size by this factor. */
const SIZE_STEP = 1.15;
/** Type size the fit is measured at. */
const MEASURE_SIZE = 100;
/** Fit leaves this share free: swapped numbers (8, 5, 0) are wider than their letters. */
const FIT_ROOM = 0.92;

const ALIGNS: { key: Align; label: string }[] = [
  { key: 'left', label: 'Left' },
  { key: 'center', label: 'Centre' },
  { key: 'justify', label: 'Justify' },
];

const readRootSize = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;

type Position = { element: HTMLElement; x: number; y: number };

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

/**
 * One `.cbc` span per letter, up to about `limit` letters; the rest of a
 * long text stays one plain text node (it runs off the bottom of the stage
 * anyway). Spaces and line breaks stay text: the block is white-space:
 * pre-wrap. Thousands of spans make every letter swap a slow layout.
 */
function buildCharacters(container: HTMLElement, text: string, limit: number): HTMLElement[] {
  const characters: HTMLElement[] = [];
  const nodes: Node[] = [];
  const letters = Array.from(text);
  let index = 0;
  for (; index < letters.length; index += 1) {
    const character = letters[index] ?? '';
    if (/\s/.test(character)) {
      if (characters.length >= limit) break;
      nodes.push(document.createTextNode(character));
      continue;
    }
    const span = document.createElement('span');
    span.className = 'cbc';
    span.textContent = character;
    characters.push(span);
    nodes.push(span);
  }
  if (index < letters.length) nodes.push(document.createTextNode(letters.slice(index).join('')));
  container.replaceChildren(...nodes);
  return characters;
}

/** Roughly how many letters fill the stage, rounded up so small resizes don't rebuild. */
const stageCapacity = (width: number, height: number, size: number, lineHeight: number) => {
  const perLine = width / (size * 0.4);
  const lines = height / (size * lineHeight) + 2;
  return Math.max(1000, Math.ceil((perLine * lines * 1.2) / 1000) * 1000);
};

/**
 * ColorBurst Type (/tools/colorburst): the site's colour burst typography
 * on a stage of its own. Type a message, size it, tune how it bursts, and
 * export the settings or an AI prompt. The burst is lib/colorBurst/engine.ts, the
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
  const [paragraphSize, setParagraphSize] = useState(readRootSize);
  const [stageSize, setStageSize] = useState({ width: 0, height: 0 });
  const [panelOpen, setPanelOpen] = usePanelOpen();
  const [status, setStatus] = useState('');
  const [saved, setSaved] = useState<SavedType[]>(readSaved);
  const [name, setName] = useState('');

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const textRef = useRef<HTMLDivElement | null>(null);
  const charactersRef = useRef<HTMLElement[]>([]);
  const engineRef = useRef<ColorBurst | null>(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const frameRef = useRef(0);
  // Letter centres relative to the text block, measured once per layout:
  // a long text has thousands of letters, too many to measure per frame.
  const positionsRef = useRef<Position[] | null>(null);
  const centersRef = useRef(new WeakMap<HTMLElement, Position>());
  /** The text block's top left on screen, for the frame being handled. */
  const originRef = useRef({ x: 0, y: 0 });

  const displayText = settings.uppercase ? settings.text.toUpperCase() : settings.text;
  const typeSize =
    settings.sizing === 'fit' ? fittedSize : settings.sizing === 'paragraph' ? paragraphSize : settings.size;
  // Fit measures the whole message, so it splits all of it.
  const limit =
    settings.sizing === 'fit' || !stageSize.width
      ? Number.POSITIVE_INFINITY
      : stageCapacity(stageSize.width, stageSize.height, typeSize, settings.lineHeight);

  const positions = () => {
    const text = textRef.current;
    if (!text) return [];
    if (!positionsRef.current) {
      const box = text.getBoundingClientRect();
      const centers = new WeakMap<HTMLElement, Position>();
      positionsRef.current = charactersRef.current.map((element) => {
        const rect = element.getBoundingClientRect();
        const position = {
          element,
          x: rect.left + rect.width / 2 - box.left,
          y: rect.top + rect.height / 2 - box.top,
        };
        centers.set(element, position);
        return position;
      });
      centersRef.current = centers;
    }
    return positionsRef.current;
  };

  /** Letters within `range` px of a point on screen. */
  const charactersNear = (clientX: number, clientY: number, range: number) => {
    const text = textRef.current;
    if (!text) return [];
    const box = text.getBoundingClientRect();
    originRef.current = { x: box.left, y: box.top };
    const x = clientX - box.left;
    const y = clientY - box.top;
    return positions()
      .filter((position) => Math.hypot(position.x - x, position.y - y) <= range)
      .map((position) => position.element);
  };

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
    const engine = createColorBurst({
      // Centres from the cache, so a frame measures nothing.
      locate: (element) => {
        const position = centersRef.current.get(element);
        const origin = originRef.current;
        return position ? { x: origin.x + position.x, y: origin.y + position.y } : { x: -1e5, y: -1e5 };
      },
    });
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
    charactersRef.current = buildCharacters(container, displayText, limit);
    positionsRef.current = null;
  }, [displayText, limit]);

  // Any layout change moves the letters: measure again on next use.
  useEffect(() => {
    positionsRef.current = null;
  }, [settings, typeSize, panelOpen]);

  useEffect(() => {
    const text = textRef.current;
    if (!text) return;
    const canvas = canvasRef.current;
    const observer = new ResizeObserver(() => {
      positionsRef.current = null;
      if (canvas) setStageSize({ width: canvas.clientWidth, height: canvas.clientHeight });
    });
    observer.observe(text);
    if (canvas) observer.observe(canvas);
    const onResize = () => setParagraphSize(readRootSize());
    window.addEventListener('resize', onResize);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', onResize);
    };
  }, []);

  // Fit: measure the message at a known size, then scale it to the stage.
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const text = textRef.current;
    if (settings.sizing !== 'fit' || !canvas || !text) return;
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
  }, [settings.sizing, displayText, settings.lineHeight, settings.tracking, settings.weight]);

  const patch = (next: Partial<ColorBurstSettings>) => setSettings((current) => ({ ...current, ...next }));

  // A new burst: radius, reach and timing within the sliders' limits; the
  // text, type and colours stay.
  const randomise = () => {
    const pick = (key: NumberKey) => randomStep(LIMITS[key].min, LIMITS[key].max, LIMITS[key].step);
    patch({
      radius: pick('radius'),
      activation: pick('activation'),
      satellites: pick('satellites'),
      hold: pick('hold'),
      linger: pick('linger'),
      swap: pick('swap'),
      border: pick('border'),
    });
  };

  const flash = (text: string) => {
    setStatus(text);
    window.setTimeout(() => setStatus((current) => (current === text ? '' : current)), 2000);
  };

  const copy = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      flash(COPY.status.copied(label));
    } catch {
      flash(COPY.status.copyBlocked);
    }
  };

  const submit = () => {
    const text = draft.slice(0, MAX_TEXT);
    if (!text.trim()) return;
    if (text !== settings.text) patch({ text });
  };

  const resize = (direction: 1 | -1) => {
    const next = direction > 0 ? typeSize * SIZE_STEP : typeSize / SIZE_STEP;
    patch({ sizing: 'custom', size: clampNumber('size', Math.round(next)) });
  };

  // Stage: the letters near the pointer burst, once per frame.
  const track = (event: React.PointerEvent) => {
    pointerRef.current = { x: event.clientX, y: event.clientY };
    if (frameRef.current) return;
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = 0;
      const { x, y } = pointerRef.current;
      // Satellites reach six radii out; nothing further can burst.
      const range = (engineRef.current ? settings.radius * typeSize : 0) * 6;
      engineRef.current?.update(charactersNear(x, y, range), x, y, () => textRef.current);
    });
  };
  const release = () => {
    cancelAnimationFrame(frameRef.current);
    frameRef.current = 0;
    // A pointer far away: the lit letters fade out (or linger) as usual.
    engineRef.current?.update([], -1e5, -1e5, () => textRef.current);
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
      <div
        ref={canvasRef}
        className={styles.stage}
        style={{ background: settings.background, color: settings.color }}
        data-hint={HINTS.stage}
        data-sizing={settings.sizing}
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
            fontSize:
              settings.sizing === 'custom' ? `${settings.size}px` : settings.sizing === 'paragraph' ? '1rem' : undefined,
            lineHeight: settings.lineHeight,
            letterSpacing: `${settings.tracking}em`,
            fontWeight: settings.weight === 'medium' ? 500 : 400,
            maxWidth: settings.sizing === 'fit' ? undefined : `${settings.width}em`,
          }}
        />
      </div>

      <ToolPanel title={COPY.name} open={panelOpen} onOpenChange={setPanelOpen} onRandomise={randomise}>
        <Section title="Type">
          <Actions>
            <Check
              label="Paragraph"
              hint={HINTS.paragraph}
              checked={settings.sizing === 'paragraph'}
              onChange={() => patch({ sizing: 'paragraph' })}
            />
            <Check
              label="Fit"
              hint={HINTS.fit}
              checked={settings.sizing === 'fit'}
              onChange={() => patch({ sizing: 'fit' })}
            />
            <Check
              label="Uppercase"
              hint={HINTS.uppercase}
              checked={settings.uppercase}
              onChange={(uppercase) => patch({ uppercase })}
            />
          </Actions>
          {slider('size', 'Size', HINTS.size, (value) => `${Math.round(value)} px`, typeSize, (size) =>
            patch({ sizing: 'custom', size }),
          )}
          <Actions>
            <Action hint={HINTS.smaller} onClick={() => resize(-1)}>
              Smaller
            </Action>
            <Action hint={HINTS.larger} onClick={() => resize(1)}>
              Larger
            </Action>
          </Actions>
          {settings.sizing !== 'fit'
            ? slider('width', 'Width', HINTS.width, (value) => `${value.toFixed(1)} em`)
            : null}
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
            {ALIGNS.map((align) => (
              <Check
                key={align.key}
                label={align.label}
                hint={HINTS.align}
                checked={settings.align === align.key}
                onChange={() => patch({ align: align.key })}
              />
            ))}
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


        <Section title="Message" hint={HINTS.message}>
          <textarea
            id="colorburst-message"
            className={styles.message}
            aria-label={COPY.message.label}
            placeholder={COPY.message.placeholder}
            data-focus-hint={HINTS.message}
            value={draft}
            maxLength={MAX_TEXT}
            rows={6}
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
          <Actions>
            <Action hint={HINTS.setMessage} disabled={!draft.trim()} onClick={submit}>
              Set message
            </Action>
            <Action hint={HINTS.defaultText} onClick={() => setDraft(DEFAULT_TEXT)}>
              Winnie-the-Pooh
            </Action>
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
            <Action hint={HINTS.copyPrompt} onClick={() => void copy('AI prompt', settingsToPrompt(settings, name))}>
              Generate AI prompt
            </Action>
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
