'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useHydrated, useKeydown, usePanelOpen } from '@/components/tools/hooks';
import HintCard from '@/components/tools/HintCard/HintCard';
import { randomStep } from '@/components/tools/random';
import { download, downloadName as toolDownloadName } from '@/components/tools/download';
import {
  Action,
  Actions,
  Check,
  Section,
  Slider,
  Status,
  SavedItems,
  FileAction,
  ToolPanel,
} from '@/components/tools/ToolPanel/ToolPanel';
import {
  cellKey,
  cellName,
  gridShapePath,
  gridSize,
  parseCellKey,
  rowLabel,
  type GridShapeSettings,
} from '@/lib/gridShape/gridShape';
import {
  DEFAULT_DOC,
  docToPrompt,
  docToSvg,
  effectiveSettings,
  GRID_LIMITS,
  normalizeDoc,
  type GridDoc,
} from '@/lib/gridShape/gridDoc';
import { tsunagiCopy } from './tsunagiCopy';
import styles from './GridMaker.module.sass';

const STORAGE_KEY = 'driesbos.tsunagi.v1';
const HISTORY_LIMIT = 100;

type View = { outline: boolean; grid: boolean; circles: boolean; labels: boolean };
type SavedShape = { name: string; doc: GridDoc };
type Stored = { doc: GridDoc; view: View; saved: SavedShape[] };

const HINTS = tsunagiCopy.hints;

const DEFAULT_VIEW: View = { outline: false, grid: true, circles: true, labels: true };

function readStored(): Stored {
  const fallback: Stored = { doc: DEFAULT_DOC, view: DEFAULT_VIEW, saved: [] };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<Stored>;
    const saved = Array.isArray(parsed.saved)
      ? parsed.saved.flatMap((item) => {
          const doc = normalizeDoc(item?.doc);
          return doc && typeof item?.name === 'string' ? [{ name: item.name, doc }] : [];
        })
      : [];
    return {
      doc: normalizeDoc(parsed.doc) ?? DEFAULT_DOC,
      view: { ...DEFAULT_VIEW, ...(parsed.view ?? {}) },
      saved,
    };
  } catch {
    return fallback;
  }
}

const downloadName = (extension: string) => toolDownloadName('tsunagi', extension);

/**
 * Tsunagi Grid (/tools/tsunagi): draw a shape by filling grid cells, soften it
 * with the Corners and Connections sliders, export it. It fills the blok it
 * sits in.
 */
export default function GridMaker() {
  const hydrated = useHydrated();
  return hydrated ? <GridMakerTool /> : <div className={styles.tool} aria-hidden="true" />;
}

function GridMakerTool() {
  // Only rendered in the browser, so saved work can be read straight away.
  const [initial] = useState(readStored);
  const [doc, setDoc] = useState<GridDoc>(initial.doc);
  const [view, setView] = useState<View>(initial.view);
  const [saved, setSaved] = useState<SavedShape[]>(initial.saved);
  const [history, setHistory] = useState<{ past: string[][]; future: string[][] }>({
    past: [],
    future: [],
  });
  const [hover, setHover] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [status, setStatus] = useState('');
  const [panelOpen, setPanelOpen] = usePanelOpen();

  const rootRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const paintRef = useRef<{ fill: boolean } | null>(null);
  // The keyboard belongs to the tool only after a press inside it, so the
  // arrow keys still scroll the page until then.
  const engagedRef = useRef(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ doc, view, saved } satisfies Stored));
    } catch {
      // Storage full or blocked: the tool still works, it just won't remember.
    }
  }, [doc, view, saved]);

  useEffect(() => {
    const onDown = (event: PointerEvent) => {
      engagedRef.current =
        event.target instanceof Node && !!rootRef.current?.contains(event.target);
    };
    document.addEventListener('pointerdown', onDown, true);
    return () => document.removeEventListener('pointerdown', onDown, true);
  }, []);

  const settings = useMemo(() => effectiveSettings(doc), [doc]);
  const { cols, rows, cell, gap } = settings;
  const pitch = cell + gap;
  const size = gridSize(settings);
  const cells = useMemo(() => new Set(doc.cells), [doc.cells]);
  const path = useMemo(() => gridShapePath(cells, settings), [cells, settings]);
  const ghostPath = useMemo(() => {
    if (!hover || cells.has(hover)) return '';
    return gridShapePath(new Set([...cells, hover]), settings);
  }, [cells, hover, settings]);
  const visible = doc.cells.filter((key) => {
    const [col, row] = parseCellKey(key);
    return col < cols && row < rows;
  });

  const patchSettings = (patch: Partial<GridShapeSettings>) =>
    setDoc((current) => ({ ...current, settings: { ...current.settings, ...patch } }));

  /** Replace the cells as one undo step. */
  const commitCells = (next: string[]) => {
    setHistory((current) => ({
      past: [...current.past, doc.cells].slice(-HISTORY_LIMIT),
      future: [],
    }));
    setDoc((current) => ({ ...current, cells: next }));
  };

  // A new shape: about two in five cells filled at random (one undo step),
  // and new corners and connections.
  const randomise = () => {
    const next: string[] = [];
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        if (Math.random() < 0.4) next.push(cellKey(col, row));
      }
    }
    commitCells(next);
    const share = () => randomStep(0, 1, 0.01);
    patchSettings({ corners: share(), spread: share(), radius: share() });
  };

  const undo = () => {
    const previous = history.past[history.past.length - 1];
    if (!previous) return;
    setHistory({ past: history.past.slice(0, -1), future: [doc.cells, ...history.future] });
    setDoc((current) => ({ ...current, cells: previous }));
  };

  const redo = () => {
    const next = history.future[0];
    if (!next) return;
    setHistory({ past: [...history.past, doc.cells], future: history.future.slice(1) });
    setDoc((current) => ({ ...current, cells: next }));
  };

  const mapCells = (map: (col: number, row: number) => [number, number]) =>
    visible.map((key) => {
      const [col, row] = parseCellKey(key);
      return cellKey(...map(col, row));
    });

  const nudge = (dx: number, dy: number) => {
    if (visible.length === 0) return;
    const fits = visible.every((key) => {
      const [col, row] = parseCellKey(key);
      return col + dx >= 0 && col + dx < cols && row + dy >= 0 && row + dy < rows;
    });
    if (fits) commitCells(mapCells((col, row) => [col + dx, row + dy]));
  };

  const rotate = () => {
    const next = mapCells((col, row) => [rows - 1 - row, col]);
    setHistory((current) => ({ past: [...current.past, doc.cells].slice(-HISTORY_LIMIT), future: [] }));
    setDoc((current) => ({
      ...current,
      cells: next,
      settings: { ...current.settings, cols: rows, rows: cols },
    }));
  };

  useKeydown((event) => {
    if (!engagedRef.current) return;
    const target = event.target;
    if (target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      if (event.shiftKey) redo();
      else undo();
      return;
    }
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    const move = moves[event.key];
    if (move) {
      event.preventDefault();
      nudge(...move);
    }
  });

  /** The grid cell under the pointer, or null outside the grid. */
  const cellAt = (event: React.PointerEvent): string | null => {
    const svg = svgRef.current;
    const matrix = svg?.getScreenCTM();
    if (!svg || !matrix) return null;
    const local = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    const col = Math.floor((local.x + gap / 2) / pitch);
    const row = Math.floor((local.y + gap / 2) / pitch);
    if (col < 0 || row < 0 || col >= cols || row >= rows) return null;
    return cellKey(col, row);
  };

  const paint = (key: string, fill: boolean) => {
    setDoc((current) => {
      const has = current.cells.includes(key);
      if (has === fill) return current;
      return {
        ...current,
        cells: fill ? [...current.cells, key] : current.cells.filter((cellId) => cellId !== key),
      };
    });
  };

  const onPointerDown = (event: React.PointerEvent<SVGRectElement>) => {
    const key = cellAt(event);
    if (!key) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    // Leave a focused slider, so the arrow keys move the shape again.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    // Alt always erases; otherwise the first cell decides: fill or erase.
    const fill = event.altKey ? false : !cells.has(key);
    paintRef.current = { fill };
    setHistory((current) => ({
      past: [...current.past, doc.cells].slice(-HISTORY_LIMIT),
      future: [],
    }));
    paint(key, fill);
  };

  const onPointerMove = (event: React.PointerEvent<SVGRectElement>) => {
    const key = cellAt(event);
    setHover(key);
    if (key && paintRef.current) paint(key, paintRef.current.fill);
  };

  const endPaint = () => {
    paintRef.current = null;
  };

  const flash = (text: string) => {
    setStatus(text);
    window.setTimeout(() => setStatus((current) => (current === text ? '' : current)), 2000);
  };

  const copy = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      flash(tsunagiCopy.status.copied(label));
    } catch {
      flash(tsunagiCopy.status.copyBlocked);
    }
  };

  const exported = () => docToSvg(doc);

  const downloadPng = () => {
    const out = exported();
    if (!out) return;
    const image = new Image();
    const url = URL.createObjectURL(new Blob([out.svg], { type: 'image/svg+xml' }));
    image.onload = () => {
      const scale = 4;
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(out.width * scale);
      canvas.height = Math.ceil(out.height * scale);
      canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob((blob) => {
        if (blob) download(downloadName('png'), blob);
      }, 'image/png');
    };
    image.src = url;
  };

  const importFile = async (file: File) => {
    try {
      const next = normalizeDoc(JSON.parse(await file.text()));
      if (!next) throw new Error('not a shape');
      setHistory({ past: [], future: [] });
      setDoc(next);
      setName(file.name.replace(/\.json$/i, ''));
      flash(tsunagiCopy.status.imported);
    } catch {
      flash(tsunagiCopy.status.notAShape);
    }
  };

  const saveShape = () => {
    const label = name.trim();
    if (!label) return;
    setSaved((current) => [...current.filter((item) => item.name !== label), { name: label, doc }]);
    flash(tsunagiCopy.status.saved(label));
    setName('');
  };

  const margin = Math.max(20, cell * 0.7);
  const labelSize = Math.max(9, Math.min(14, cell * 0.3));
  const half = cell / 2;
  const px = (value: number) => `${Math.round(value * half * 10) / 10}px`;
  const percent = (value: number) => `${Math.round(value * 100)}%`;
  const empty = visible.length === 0;

  return (
    <div ref={rootRef} className={styles.tool}>
      <div className={styles.stage}>
        <svg
          ref={svgRef}
          className={styles.canvas}
          viewBox={`${-margin} ${-margin} ${size.width + margin * 2} ${size.height + margin * 2}`}
          role="img"
          aria-label={
            empty
              ? 'Empty grid'
              : `Shape on cells ${visible.map((key) => cellName(...parseCellKey(key), rows)).join(', ')}`
          }
        >
          {view.grid || view.circles
            ? Array.from({ length: rows * cols }, (_, index) => {
                const col = index % cols;
                const row = Math.floor(index / cols);
                const x = col * pitch;
                const y = row * pitch;
                return (
                  <g key={index} className={styles.guide} strokeWidth={1} vectorEffect="non-scaling-stroke">
                    {view.grid ? <rect x={x} y={y} width={cell} height={cell} /> : null}
                    {view.circles ? <circle cx={x + half} cy={y + half} r={half} /> : null}
                  </g>
                );
              })
            : null}
          {view.labels ? (
            <g className={styles.labels} fontSize={labelSize} textAnchor="middle" dominantBaseline="central">
              {Array.from({ length: rows }, (_, row) => (
                <text key={`r${row}`} x={-margin / 2} y={row * pitch + half}>
                  {rowLabel(row, rows)}
                </text>
              ))}
              {Array.from({ length: cols }, (_, col) => (
                <text key={`c${col}`} x={col * pitch + half} y={size.height + margin / 2}>
                  {col + 1}
                </text>
              ))}
            </g>
          ) : null}
          {/* Hover preview: the shape as it would be with the hovered cell filled. */}
          {ghostPath ? <path d={ghostPath} className={styles.ghost} /> : null}
          <path
            d={path}
            className={view.outline ? styles.shapeOutline : styles.shape}
            strokeWidth={view.outline ? 1.5 : undefined}
            vectorEffect="non-scaling-stroke"
          />
          <rect
            x={-gap / 2}
            y={-gap / 2}
            width={size.width + gap}
            height={size.height + gap}
            fill="transparent"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endPaint}
            onPointerCancel={endPaint}
            onPointerLeave={() => setHover(null)}
          />
        </svg>
      </div>

      <ToolPanel title={tsunagiCopy.name} open={panelOpen} onOpenChange={setPanelOpen} onRandomise={randomise}>
        <Section title="Corners">
          <Slider
            label="Corners" hint={HINTS.corners}
            value={doc.settings.corners}
            note={px(doc.settings.corners)}
            display={percent(doc.settings.corners)}
            onChange={(corners) => patchSettings({ corners })}
          />
        </Section>

        <Section title="Connections" hint={HINTS.connections}>
          <Slider
            label="Spread" hint={HINTS.spread}
            value={doc.settings.spread}
            display={doc.settings.spread === 0 ? 'Off' : percent(doc.settings.spread)}
            disabled={!doc.settings.merge}
            onChange={(spread) => patchSettings({ spread })}
          />
          <Slider
            label="Radius" hint={HINTS.radius}
            value={doc.settings.radius}
            display={percent(doc.settings.radius)}
            disabled={!doc.settings.merge || doc.settings.spread === 0}
            onChange={(radius) => patchSettings({ radius })}
          />
        </Section>

        <Section title="Grid">
          <Slider label="Columns" hint={HINTS.columns} value={cols} min={GRID_LIMITS.min} max={GRID_LIMITS.max} step={1} display={String(cols)} onChange={(value) => patchSettings({ cols: value })} />
          <Slider label="Rows" hint={HINTS.rows} value={rows} min={GRID_LIMITS.min} max={GRID_LIMITS.max} step={1} display={String(rows)} onChange={(value) => patchSettings({ rows: value })} />
          <Slider label="Cell" hint={HINTS.cell} value={cell} min={GRID_LIMITS.cellMin} max={GRID_LIMITS.cellMax} step={1} display={String(cell)} onChange={(value) => patchSettings({ cell: value })} />
          <Slider label="Gap" hint={HINTS.gap} value={gap} min={0} max={GRID_LIMITS.gapMax} step={1} display={String(gap)} onChange={(value) => patchSettings({ gap: value })} />
          <Check
            label="Neighbours fuse across the gap" hint={HINTS.merge}
            checked={doc.settings.merge}
            onChange={(merge) => patchSettings({ merge })}
          />
          <Actions>
            <Action hint={HINTS.menuPreset} onClick={() => patchSettings({ cell: 40, gap: 4, merge: true, corners: 1 })}>
              Menu preset
            </Action>
          </Actions>
        </Section>

        <Section title="View">
          <Actions>
            <Check label="Outline" hint={HINTS.outline} checked={view.outline} onChange={(outline) => setView({ ...view, outline })} />
            <Check label="Grid" hint={HINTS.grid} checked={view.grid} onChange={(grid) => setView({ ...view, grid })} />
            <Check label="Circles" hint={HINTS.circles} checked={view.circles} onChange={(circles) => setView({ ...view, circles })} />
            <Check label="Labels" hint={HINTS.labels} checked={view.labels} onChange={(labels) => setView({ ...view, labels })} />
          </Actions>
        </Section>

        <Section title="Edit" hint={HINTS.edit}>
          <Actions>
            <Action onClick={undo} disabled={history.past.length === 0}>Undo</Action>
            <Action onClick={redo} disabled={history.future.length === 0}>Redo</Action>
            <Action hint={HINTS.clear} onClick={() => commitCells([])} disabled={empty}>Clear</Action>
            <Action hint={HINTS.mirrorX} onClick={() => commitCells(mapCells((col, row) => [cols - 1 - col, row]))} disabled={empty}>
              Mirror ↔
            </Action>
            <Action hint={HINTS.mirrorY} onClick={() => commitCells(mapCells((col, row) => [col, rows - 1 - row]))} disabled={empty}>
              Mirror ↕
            </Action>
            <Action hint={HINTS.rotate} onClick={rotate} disabled={empty}>Rotate</Action>
          </Actions>
        </Section>

        <Section title="Saved items" hint={HINTS.saved}>
          <SavedItems
            id="grid-maker-name"
            placeholder="Save name"
            saveHint={HINTS.save}
            name={name}
            onNameChange={setName}
            onSave={saveShape}
            items={saved.map((item) => item.name)}
            onLoad={(itemName) => {
              const item = saved.find((other) => other.name === itemName);
              if (!item) return;
              setHistory({ past: [], future: [] });
              setDoc(item.doc);
              setName(item.name);
            }}
            onDelete={(itemName) => setSaved(saved.filter((other) => other.name !== itemName))}
          />
        </Section>

        <Section title="Export" hint={HINTS.export}>
          <Actions>
            <Action hint={HINTS.copySvg} disabled={empty} onClick={() => void copy('SVG markup', exported()?.svg ?? '')}>
              Copy SVG markup
            </Action>
            <Action hint={HINTS.copyPrompt} disabled={empty} onClick={() => void copy('AI prompt', docToPrompt(doc, name) ?? '')}>
              Generate AI prompt
            </Action>
            <Action
              hint={HINTS.svgFile}
              disabled={empty}
              onClick={() => {
                const out = exported();
                if (out) download(downloadName('svg'), new Blob([out.svg], { type: 'image/svg+xml' }));
              }}
            >
              Download SVG
            </Action>
            <Action hint={HINTS.pngFile} disabled={empty} onClick={downloadPng}>Download PNG</Action>
            <Action
              hint={HINTS.jsonFile}
              onClick={() =>
                download(downloadName('json'), new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' }))
              }
            >
              Export JSON
            </Action>
            <FileAction
              hint={HINTS.importJson}
              label="Choose a Tsunagi JSON file"
              accept=".json,application/json"
              onFile={(file) => void importFile(file)}
            >
              Import JSON
            </FileAction>
          </Actions>
          <Status>{status}</Status>
        </Section>
      </ToolPanel>
      <HintCard />
    </div>
  );
}
