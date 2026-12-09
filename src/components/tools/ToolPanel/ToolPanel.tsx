'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import IconArrow from '@/components/Icons/IconArrow';
import HelpIcon from '@/components/tools/HelpIcon/HelpIcon';
import styles from './ToolPanel.module.sass';

/**
 * The settings panel the tools share, and the controls that go in it. The
 * panel slides out to the right; put it last inside the tool's flex row so
 * the stage takes the freed space. Helper text goes in `data-hint` for
 * <HintCard> and in a <HelpIcon> for touch screens.
 */

export const cx = (...names: Array<string | false | null | undefined>) =>
  names.filter(Boolean).join(' ');

const about = (label: string) => `About ${label}`;

export const panelStyles = styles;

export function ToolPanel({
  title,
  open,
  onOpenChange,
  children,
}: {
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLElement | null>(null);
  // The fade at the bottom shows only while there is more to scroll to.
  const [more, setMore] = useState(false);

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const update = () => setMore(panel.scrollTop + panel.clientHeight < panel.scrollHeight - 2);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(panel);
    for (const child of Array.from(panel.children)) observer.observe(child);
    panel.addEventListener('scroll', update, { passive: true });
    return () => {
      observer.disconnect();
      panel.removeEventListener('scroll', update);
    };
  }, []);

  return (
    <>
      {/* One toggle for both states, so the arrow can turn: it points left
          to pull the panel out and right to push it away. It sits where the
          panel header's corner is. */}
      <button
        type="button"
        aria-label={open ? 'Close the panel' : 'Open the panel'}
        aria-expanded={open}
        onClick={() => onOpenChange(!open)}
        data-open={open ? 'true' : 'false'}
        className={cx(styles.toggle, 'cursorMagnetic')}
      >
        <IconArrow />
      </button>
      <div className={styles.panelWrap} data-open={open ? 'true' : 'false'}>
        <aside ref={panelRef} inert={!open} className={styles.panel}>
          <header className={styles.panelHeader}>
            <h2 className={styles.title}>{title}</h2>
          </header>
          {children}
        </aside>
        <div className={styles.fade} data-visible={more ? 'true' : 'false'} aria-hidden="true" />
      </div>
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
