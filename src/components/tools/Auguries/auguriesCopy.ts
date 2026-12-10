/**
 * Auguries (/tools/auguries): the messages it shows and the helper text next
 * to the cursor. The page title and description are in lib/tools.ts;
 * control labels live in the component.
 */
export const auguriesCopy = {
  name: 'Auguries',
  noWebgl: 'Auguries needs WebGL2, which this browser does not have or has turned off.',
  status: {
    copied: (what: string) => `${what} copied`,
    copyBlocked: 'Copy was blocked by the browser',
    imported: 'Settings imported',
    saved: (name: string) => `Saved "${name}"`,
    notSettings: 'That file is not an Auguries settings file',
    rendering: 'Rendering…',
    exportFailed: 'The image could not be made',
  },
  /** Helper text shown next to the cursor when a label, toggle or button is hovered. */
  hints: {
    stage: 'Move the pointer through the flock.',
    birds: 'How many birds fly. New birds join beside the others.',
    size: 'Size of each bird.',
    speed: 'How fast the flock flies. 0 stands still.',
    flap: 'How fast the wings beat.',
    flock: 'Presets for how the birds keep together.',
    calm: 'Wide, slow, orderly turns.',
    murmuration: 'The original Auguries flock.',
    chaotic: 'Tight knots that keep breaking apart.',
    separation: 'How much room each bird keeps around it.',
    alignment: 'How strongly birds fly the same way as their neighbours.',
    cohesion: 'How strongly birds pull toward birds further off.',
    gather: 'Pull toward the middle of the frame. Low lets the flock wander off.',
    cursor: 'What the flock does around the pointer.',
    flee: 'Birds scatter away from the pointer while it moves.',
    attract: 'Birds are drawn toward the pointer.',
    off: 'Birds ignore the pointer.',
    reactivity: 'How strongly the birds react to the pointer.',
    radius: 'How far from the pointer birds still react.',
    sky: 'The sky for each time of day, from the old Auguries theme.',
    top: 'Colour at the top of the sky. Changing it makes the sky custom.',
    horizon: 'Colour in the middle of the sky.',
    bottom: 'Colour at the bottom of the sky.',
    haze: 'Far birds and the far sky fade into this colour.',
    hazeAmount: 'How far the haze reaches. 0 turns it off.',
    bird: 'The birds’ colour.',
    play: 'Stop or play the flight.',
    seed: 'Release a new flock from the corner.',
    saved: 'Flocks are saved in this browser only. Download the JSON to keep one elsewhere.',
    save: 'Save under this name. An existing name is replaced.',
    export: 'Exports use the current settings and moment.',
    pngSize: 'Size of the PNG.',
    png: 'Download the current frame as a PNG.',
    snippet:
      'Copy a canvas and script to paste into any page. It flies this flock as a fixed background, with no dependencies.',
    copyPrompt:
      'Writes a prompt for an AI agent with the technology, the current settings, the shaders and the flocking rules, and copies it.',
    jsonFile: 'Download the settings. Import them later to keep editing.',
    reset: 'Back to the original Auguries flock.',
    importJson: 'Open an Auguries settings file.',
  },
} as const;
