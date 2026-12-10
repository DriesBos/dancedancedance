'use client';

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import IconArrow from '@/components/Icons/IconArrow';
import IconFullscreen from '@/components/Icons/IconFullscreen';
import IconReload from '@/components/Icons/IconReload';
import HelpIcon from '@/components/tools/HelpIcon/HelpIcon';
import { useToggleFullscreen } from '@/store/useToggleFullscreen';
import styles from './ToolPanel.module.sass';

/**
 * The settings panel the tools share, and the controls that go in it. The
 * panel slides out to the right; put it last inside the tool's flex row so
 * the stage takes the freed space. On phones it is a drawer at the bottom
 * of the screen: closed, only its title row shows (grabber, title, randomise,
 * arrow) under the stage; dragged, tapped or opened with the
 * arrow, it comes up over the stage to one of four heights. Opening a tool on
 * a phone also turns the site's fullscreen layout on, once. Helper text goes in `data-hint` for <HintCard> and in a
 * <HelpIcon> for touch screens.
 */

export const cx = (...names: Array<string | false | null | undefined>) =>
  names.filter(Boolean).join(' ');

const about = (label: string) => `About ${label}`;

export const panelStyles = styles;

/**
 * The drawer's open heights on phones, as shares of its full height (just
 * under the site header). It opens at the half.
 */
const SNAPS = [0.25, 0.5, 0.75, 1] as const;
const DEFAULT_SNAP = 1;
const snapLabel = (index: number) => `${Math.round(SNAPS[index]! * 100)}% height`;

/** Pixels a press may move and still count as a tap on the handle. */
const TAP_SLOP = 6;

/** The tools' phone breakpoint, as in the Sass. */
const NARROW_QUERY = '(max-width: 770px)';

const subscribeNarrow = (onChange: () => void) => {
  const query = window.matchMedia(NARROW_QUERY);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};

/** True on phones, where the panel is the drawer. False on the server. */
const useNarrow = () =>
  useSyncExternalStore(
    subscribeNarrow,
    () => window.matchMedia(NARROW_QUERY).matches,
    () => false,
  );

export function ToolPanel({
  title,
  open,
  onOpenChange,
  onRandomise,
  children,
}: {
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Shows a randomise button next to the fullscreen toggle. */
  onRandomise?: () => void;
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const drawerRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ y: number; height: number; max: number; moved: boolean; grabber: boolean } | null>(
    null,
  );
  const [snap, setSnap] = useState<number>(DEFAULT_SNAP);
  // The fade at the bottom shows only while there is more to scroll to.
  const [more, setMore] = useState(false);
  // The pinned header gets its bottom border once the panel has scrolled.
  const [scrolled, setScrolled] = useState(false);
  // The site's fullscreen layout, the same switch as the header icon.
  const { fullscreen, toggleFullscreen } = useToggleFullscreen();
  // Phones: the drawer is fixed to the screen, so it goes to <body>, out of
  // the tool blok (whose transform and perspective would pin it to the blok).
  const narrow = useNarrow();

  // Phones: a tool opens in the site's fullscreen layout, through the same
  // switch as the header icon. Once per visit to the tool, so turning it off
  // afterwards sticks.
  const autoFullscreenRef = useRef(false);
  useEffect(() => {
    if (!narrow || autoFullscreenRef.current) return;
    autoFullscreenRef.current = true;
    if (!fullscreen) toggleFullscreen();
  }, [narrow, fullscreen, toggleFullscreen]);

  // The drawer in <body> shows only while this panel is mounted and active,
  // so it never stays behind when the route changes.
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    wrap.dataset.mounted = 'true';
    return () => {
      delete wrap.dataset.mounted;
    };
  }, [narrow]);

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const update = () => {
      setMore(panel.scrollTop + panel.clientHeight < panel.scrollHeight - 2);
      setScrolled(panel.scrollTop > 0);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(panel);
    for (const child of Array.from(panel.children)) observer.observe(child);
    panel.addEventListener('scroll', update, { passive: true });
    return () => {
      observer.disconnect();
      panel.removeEventListener('scroll', update);
    };
  }, [narrow]);

  // Drawer drag (phones), from the grabber or the title row but not its
  // buttons, open or closed. The height follows the finger directly on the
  // element; on release it snaps to the nearest height, or closes back to
  // the title row well below the lowest.
  const onHandleDown = (event: PointerEvent<HTMLDivElement>) => {
    const drawer = drawerRef.current;
    const wrap = drawer?.parentElement;
    if (!drawer || !wrap || !narrow) return;
    const target = event.target as Element;
    const zone = target.closest('[data-drag]');
    const button = target.closest('button, a, input, label');
    if (!zone || (button && !button.hasAttribute('data-drag'))) return;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // The pointer is already gone; the drag still ends on pointerup.
    }
    dragRef.current = {
      y: event.clientY,
      // Closed, the drawer is just its title row, so this is the bar's height.
      height: drawer.getBoundingClientRect().height,
      max: parseFloat(getComputedStyle(drawer).maxHeight) || wrap.clientHeight,
      moved: false,
      grabber: zone.tagName === 'BUTTON',
    };
  };

  const onHandleMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const drawer = drawerRef.current;
    if (!drag || !drawer) return;
    const dy = event.clientY - drag.y;
    if (!drag.moved) {
      // Nothing changes until the finger has really moved, so a touch alone
      // keeps the height and its transition.
      if (Math.abs(dy) <= TAP_SLOP) return;
      drag.moved = true;
      // From here the height follows the finger, without easing.
      drawer.dataset.dragging = 'true';
    }
    drawer.style.height = `${Math.max(0, Math.min(drag.max, drag.height - dy))}px`;
  };

  const onHandleEnd = () => {
    const drag = dragRef.current;
    const drawer = drawerRef.current;
    if (!drag || !drawer) return;
    dragRef.current = null;
    delete drawer.dataset.dragging;
    if (!drag.moved) {
      // Closed, a tap on the bar opens it at half. Open, a tap on the grabber
      // steps up a height; from full it drops back to half.
      if (!open) openDrawer();
      else if (drag.grabber) setSnap(snap === SNAPS.length - 1 ? DEFAULT_SNAP : snap + 1);
      return;
    }
    const height = drawer.getBoundingClientRect().height;
    drawer.style.height = '';
    if (height < SNAPS[0] * drag.max * 0.6) {
      onOpenChange(false);
      return;
    }
    if (!open) onOpenChange(true);
    let nearest = 0;
    SNAPS.forEach((share, index) => {
      if (Math.abs(share * drag.max - height) < Math.abs(SNAPS[nearest]! * drag.max - height)) nearest = index;
    });
    setSnap(nearest);
  };

  const openDrawer = () => {
    // The drawer always opens at half.
    setSnap(DEFAULT_SNAP);
    onOpenChange(true);
  };

  const onHandleKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!open) {
      if (event.key === 'ArrowUp') {
        event.preventDefault();
        openDrawer();
      }
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setSnap(Math.min(SNAPS.length - 1, snap + 1));
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (snap > 0) setSnap(snap - 1);
      else onOpenChange(false);
    }
  };

  const randomiseButton = onRandomise ? (
    <button
      type="button"
      aria-label="Randomise"
      title="Randomise"
      onClick={onRandomise}
      className={cx(styles.randomise, 'cursorMagnetic')}
    >
      <IconReload />
    </button>
  ) : null;

  const fullscreenButton = (
    <button
      type="button"
      aria-label={`Toggle fullscreen. Fullscreen is ${fullscreen ? 'on' : 'off'}`}
      aria-pressed={fullscreen}
      onClick={toggleFullscreen}
      className={cx(styles.fullscreen, 'cursorMagnetic')}
    >
      <IconFullscreen active={!fullscreen} />
    </button>
  );

  // One toggle for both states, so the arrow can turn: it points left to
  // pull the panel out and right to push it away; on phones, in the drawer's
  // title row, up and down.
  const toggleButton = (className?: string) => (
    <button
      type="button"
      aria-label={open ? 'Close the panel' : 'Open the panel'}
      aria-expanded={open}
      onClick={() => (open ? onOpenChange(false) : openDrawer())}
      data-open={open ? 'true' : 'false'}
      className={cx(className, 'cursorMagnetic')}
    >
      <IconArrow />
    </button>
  );

  const panel = (
    <div
      ref={wrapRef}
      className={styles.panelWrap}
      data-open={open ? 'true' : 'false'}
      data-randomise={onRandomise ? 'true' : 'false'}
    >
      <div
        ref={drawerRef}
        className={styles.drawer}
        style={{ '--snap': SNAPS[snap] } as CSSProperties}
        onPointerDown={onHandleDown}
        onPointerMove={onHandleMove}
        onPointerUp={onHandleEnd}
        onPointerCancel={onHandleEnd}
      >
        {/* Phones only: the grabber. Drag it or the title row to resize or
            close; tap or arrow keys to step. */}
        <button
          type="button"
          aria-label={`Resize the panel. It is at ${snapLabel(snap)}`}
          title="Drag to resize"
          tabIndex={narrow ? 0 : -1}
          data-drag
          onKeyDown={onHandleKey}
          className={styles.handle}
        >
          <span className={styles.grip} aria-hidden="true" />
        </button>
        <aside ref={panelRef} className={styles.panel}>
          <header
            className={styles.panelHeader}
            data-scrolled={scrolled ? 'true' : 'false'}
            data-drag
          >
            <h2 className={styles.title}>{title}</h2>
            {narrow ? (
              <div className={styles.headerButtons}>
                {randomiseButton}
                {toggleButton(styles.stripToggle)}
              </div>
            ) : null}
          </header>
          {/* Closed, only the title row is live; the controls wait. */}
          <div className={styles.content} inert={!open}>
            {children}
          </div>
        </aside>
        <div className={styles.fade} data-visible={more ? 'true' : 'false'} aria-hidden="true" />
      </div>
    </div>
  );

  return (
    <>
      {/* Wide screens: the toggles sit in the tool's top right corner,
          over the panel header when it is open. */}
      {narrow ? null : (
        <>
          {toggleButton(styles.toggle)}
          {fullscreenButton}
          {randomiseButton}
        </>
      )}
      {narrow ? createPortal(panel, document.body) : panel}
    </>
  );
}

export function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section className={styles.section}>
      <div className={styles.sectionHead}>
        <h3 data-hint={hint} className={styles.sectionTitle}>
          {title}
        </h3>
        {hint ? <HelpIcon label={about(title)} text={hint} /> : null}
      </div>
      {children}
    </section>
  );
}

export function Actions({ children }: { children: ReactNode }) {
  return <div className={styles.actions}>{children}</div>;
}

/**
 * A line with a pill on it; the pill shows the value. A native range input
 * lies invisibly on top, so dragging, arrow keys and screen readers work.
 */
export function Slider({
  id,
  label,
  hint,
  note,
  value,
  min = 0,
  max = 1,
  step = 0.01,
  display,
  disabled,
  onChange,
}: {
  /** Unique on the page; defaults to one made from the label. */
  id?: string;
  label: string;
  hint?: string;
  /** Extra reading next to the label, e.g. the radius in px. */
  note?: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  /** The text in the pill. */
  display: string;
  disabled?: boolean;
  onChange: (value: number) => void;
}) {
  const inputId = id ?? `tool-${label.toLowerCase().replace(/\s+/g, '-')}`;
  const percent = max > min ? ((Math.max(min, Math.min(max, value)) - min) / (max - min)) * 100 : 0;
  return (
    <div className={styles.slider} data-disabled={disabled ? 'true' : 'false'}>
      <div className={styles.sliderHead}>
        <label htmlFor={inputId} data-hint={hint}>
          {label}
        </label>
        {hint ? <HelpIcon label={about(label)} text={hint} /> : null}
        {note ? <span className={styles.note}>{note}</span> : null}
      </div>
      <div className={cx(styles.track, 'cursorInteract')}>
        <div className={styles.line} />
        <div className={styles.lineFill} style={{ width: `${percent}%` }} />
        <input
          id={inputId}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          aria-valuetext={display}
          data-focus-hint={hint}
          onChange={(event) => onChange(Number(event.target.value))}
          className={styles.range}
        />
        <span
          aria-hidden="true"
          className={styles.pill}
          style={{ left: `calc((100% - var(--pill-width)) * ${percent / 100})` }}
        >
          {display}
        </span>
      </div>
    </div>
  );
}

/** A text toggle: underlined when on. */
export function Check({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={checked}
      data-hint={hint}
      onClick={() => onChange(!checked)}
      className={cx(styles.textButton, styles.check, 'cursorInteract')}
    >
      {label}
    </button>
  );
}

export function Action({
  children,
  hint,
  disabled,
  onClick,
}: {
  children: ReactNode;
  hint?: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      data-hint={hint}
      className={cx(styles.textButton, styles.action, !disabled && 'cursorInteract')}
    >
      {children}
    </button>
  );
}

/** A colour swatch; the native colour picker lies invisibly on top. */
export function ColorField({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  /** #rrggbb */
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className={cx(styles.color, 'cursorInteract')} data-hint={hint}>
      <span className={styles.swatch} style={{ background: value }}>
        <input
          type="color"
          value={value}
          data-focus-hint={hint}
          onChange={(event) => onChange(event.target.value)}
        />
      </span>
      {label}
      <span className={styles.colorValue}>{value}</span>
    </label>
  );
}

/** One line for short messages after an action ("Copied"); read out by screen readers. */
export function Status({ children }: { children: ReactNode }) {
  return (
    <p className={styles.status} role="status">
      {children}
    </p>
  );
}

/** An action that opens the file dialog; the file input itself stays hidden. */
export function FileAction({
  children,
  hint,
  label,
  accept,
  onFile,
}: {
  children: ReactNode;
  hint?: string;
  /** Accessible name of the file input. */
  label: string;
  accept: string;
  onFile: (file: File) => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  return (
    <>
      <Action hint={hint} onClick={() => inputRef.current?.click()}>
        {children}
      </Action>
      <input
        ref={inputRef}
        type="file"
        hidden
        aria-label={label}
        accept={accept}
        className={styles.fileInput}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) onFile(file);
        }}
      />
    </>
  );
}

/**
 * Save under a name in this browser, then load or delete. The tool keeps the
 * items (in localStorage); this is only the controls.
 */
export function SavedItems({
  id,
  placeholder,
  saveHint,
  name,
  onNameChange,
  onSave,
  items,
  onLoad,
  onDelete,
}: {
  id: string;
  placeholder: string;
  saveHint?: string;
  name: string;
  onNameChange: (name: string) => void;
  onSave: () => void;
  items: string[];
  onLoad: (name: string) => void;
  onDelete: (name: string) => void;
}) {
  return (
    <>
      <div className={styles.saveRow}>
        <input
          id={id}
          aria-label={placeholder}
          placeholder={placeholder}
          value={name}
          autoComplete="off"
          onChange={(event) => onNameChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && name.trim()) onSave();
          }}
          className={styles.saveField}
        />
        <Action hint={saveHint} onClick={onSave} disabled={!name.trim()}>
          Save
        </Action>
      </div>
      {items.length > 0 ? (
        <ul className={styles.savedList}>
          {items.map((item) => (
            <li key={item} className={styles.savedItem}>
              <span className={styles.savedName}>{item}</span>
              <Action onClick={() => onLoad(item)}>Load</Action>
              <Action onClick={() => onDelete(item)}>Delete</Action>
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}
