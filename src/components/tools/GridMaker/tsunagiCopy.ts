/**
 * Tsunagi Grid (/tools/tsunagi): the messages it shows and the helper text
 * next to the cursor. The page title and description are in lib/tools.ts;
 * control labels live in the component.
 */
export const tsunagiCopy = {
  name: 'Tsunagi Grid',
  tooNarrow: 'Tsunagi Grid needs a wider window.',
  status: {
    copied: (what: string) => `${what} copied`,
    copyBlocked: 'Copy was blocked by the browser',
    imported: 'Shape imported',
    notAShape: 'That file is not a Tsunagi shape',
    saved: (name: string) => `Saved "${name}"`,
  },
  /** Helper text shown next to the cursor when a label, toggle or button is hovered. */
  hints: {
    corners: 'Rounds every corner, outer and inner. 0 is square, 100% is a circle.',
    connections: 'Connectors join cells that touch at one corner only.',
    spread: 'How wide a connector attaches to its two cells. 0 turns connectors off.',
    radius: 'How curved a connector is. 0 is a straight bridge.',
    columns: 'Number of columns. Cells outside the grid are kept and come back when you widen it.',
    rows: 'Number of rows. Cells outside the grid are kept and come back when you add rows.',
    cell: 'Cell size in px. Exports use this size.',
    gap: 'Space between cells in px. Connectors stretch across it.',
    merge: 'On: neighbouring cells fuse into one shape. Off: every cell stays separate and connectors are off.',
    menuPreset: 'The menu grid: 40 px cells, 4 px gaps, full corners.',
    outline: 'Show the shape as a line instead of a fill.',
    grid: 'Show the cell squares.',
    circles: 'Show a circle guide in every cell.',
    labels: 'Show row letters and column numbers.',
    edit: 'Click fills or empties a cell. Drag paints. Alt and drag erases. Arrow keys move the shape. Cmd Z undoes, Shift Cmd Z redoes.',
    clear: 'Empty the grid. Undo brings it back.',
    mirrorX: 'Flip left to right.',
    mirrorY: 'Flip top to bottom.',
    rotate: 'Turn a quarter clockwise. Columns and rows swap.',
    saved: 'Shapes are saved in this browser only. Export a JSON file to keep one in the repo.',
    save: 'Save under this name. An existing name is replaced.',
    export: 'Exports are cropped to the shape.',
    copySvg: 'Copy the SVG markup.',
    copyPrompt: 'Writes a prompt for an AI agent with the grid, the cells, the settings and the SVG, and copies it.',
    svgFile: 'Download as an SVG file.',
    pngFile: 'Download as a PNG at 4 times the size.',
    jsonFile: 'Download the drawing with its settings. Import it later to keep editing.',
    importJson: 'Open a Tsunagi JSON file.',
  },
} as const;
