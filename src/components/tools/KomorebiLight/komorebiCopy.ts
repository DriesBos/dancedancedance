/**
 * Komorebi Light (/tools/komorebi-effect): the messages it shows and the
 * helper text next to the cursor. The page title and description are in
 * lib/tools.ts; control labels live in the component.
 */
export const komorebiCopy = {
  name: 'Komorebi Light',
  noWebgl: 'Komorebi Light needs WebGL, which this browser has turned off.',
  status: {
    copied: (what: string) => `${what} copied`,
    copyBlocked: 'Copy was blocked by the browser',
    imported: 'Settings imported',
    saved: (name: string) => `Saved "${name}"`,
    notSettings: 'That file is not a Komorebi Light settings file',
    rendering: 'Rendering…',
    exportFailed: 'The image could not be made',
  },
  /** Helper text shown next to the cursor when a label, toggle or button is hovered. */
  hints: {
    stage: 'Drag to move the bloom of light.',
    scale: 'How large the light is, relative to the longer side of the canvas. Exports keep it.',
    spotSize: 'Size of each spot of light.',
    softness: 'How blurred the edges of the spots are.',
    density: 'How many of the possible spots are lit.',
    depth: 'Strength of the larger, softer spots behind the sharp ones.',
    brightness: 'How strongly the light shows on the ground.',
    patches: 'Larger leaf-shaped patches of light between the spots.',
    warp: 'How much the spots bend and stretch.',
    speed: 'How fast the light moves. 0 stands still.',
    wind: 'How far the light sways in the wind.',
    play: 'Stop or play the motion.',
    parallax: 'The light shifts a little with the pointer.',
    seed: 'Another arrangement of the same light.',
    bloom: 'A pool of brighter light. Drag on the canvas to move it.',
    bloomX: 'Bloom position from the left.',
    bloomY: 'Bloom position from the bottom.',
    bloomRadius: 'How far the bloom reaches.',
    bloomStrength: 'How bright the bloom is. 0 turns it off.',
    ground: 'The shade colour.',
    sun: 'The light colour.',
    grain: 'Fine film grain over everything.',
    saved: 'Lights are saved in this browser only. Download the JSON to keep one elsewhere.',
    save: 'Save under this name. An existing name is replaced.',
    export: 'Exports use the current settings and moment.',
    pngSize: 'Size of the PNG.',
    png: 'Download the current frame as a PNG.',
    snippet: 'Copy a canvas and script to paste into any page. It draws this light as a fixed background, with no dependencies.',
    copyPrompt: 'Writes a prompt for an AI agent with the technology, the current settings and the shader, and copies it.',
    jsonFile: 'Download the settings. Import them later to keep editing.',
    reset: 'Back to the original Komorebi light.',
    importJson: 'Open a Komorebi Light settings file.',
  },
} as const;
