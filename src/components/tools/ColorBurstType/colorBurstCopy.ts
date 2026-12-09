/**
 * ColorBurst Type (/tools/colorburst): the messages it shows and the helper
 * text next to the cursor. The page title and description are in
 * lib/tools.ts; control labels live in the component.
 */
export const colorBurstCopy = {
  name: 'ColorBurst Type',
  composer: {
    label: 'Message',
    placeholder: 'Type a message',
    send: 'Set the message',
    smaller: 'Smaller type',
    larger: 'Larger type',
  },
  status: {
    imported: 'Settings imported',
    saved: (name: string) => `Saved "${name}"`,
    notSettings: 'That file is not a ColorBurst Type settings file',
    rendering: 'Rendering…',
    exportFailed: 'The image could not be made',
  },
  /** Helper text shown next to the cursor when a label, toggle or button is hovered. */
  hints: {
    stage: 'Move over the letters to burst them. On a touch screen, drag.',
    composer: 'Enter sets the message, Shift + Enter starts a new line.',
    fit: 'Size the type to fill the stage. Change the size to set it yourself.',
    size: 'Type size in pixels. Lines wrap when the type is wider than the stage.',
    lineHeight: 'Space between lines, as a multiple of the type size.',
    tracking: 'Space between letters, in em.',
    weight: 'Söhne Buch or Söhne Kräftig.',
    align: 'Line up the lines on the left or in the middle.',
    uppercase: 'Set the message in capitals.',
    theme: 'Background and type colours from the site themes.',
    background: 'Colour behind the type, also in the PNG.',
    color: 'Colour of the type at rest.',
    palette: 'The colours a letter can burst into.',
    radius: 'How far from the pointer letters burst, relative to the type size.',
    activation: 'Share of the letters within the radius that burst.',
    satellites: 'Letters further along the line that burst with the ones under the pointer.',
    hold: 'Longest time a letter stays at full colour.',
    linger: 'Chance a letter stays lit a moment after the pointer moves on.',
    swap: 'Chance a letter turns into its number: A 4, B 8, E 3, L 1, O 0, S 5, T 7.',
    border: 'Chance a bursting letter gets an outline.',
    auto: 'A wave through the whole message every few seconds. 0 turns it off.',
    burstNow: 'Send a wave through the message now.',
    freeze: 'Hold the letters as they are, for a PNG of this moment.',
    saved: 'Settings saved in this browser.',
    save: 'Save the current settings, message included, under this name.',
    export: 'Export the stage as an image, or the settings as a file.',
    pngSize: 'Size of the PNG. Fixed sizes keep the stage’s layout and add background around it.',
    png: 'Download the stage as it is now, mid-burst included.',
    jsonFile: 'Download the settings as a JSON file.',
    importJson: 'Load settings from a JSON file exported here.',
    reset: 'Back to the default settings.',
  },
};
