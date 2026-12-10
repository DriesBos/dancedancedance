/**
 * ColorBurst Type (/tools/colorburst): the messages it shows and the helper
 * text next to the cursor. The page title and description are in
 * lib/tools.ts; control labels live in the component.
 */
export const colorBurstCopy = {
  name: 'ColorBurst Type',
  message: {
    label: 'Message',
    placeholder: 'Type or paste a message',
  },
  status: {
    imported: 'Settings imported',
    saved: (name: string) => `Saved "${name}"`,
    notSettings: 'That file is not a ColorBurst Type settings file',
    copied: (what: string) => `${what} copied`,
    copyBlocked: 'Copy was blocked by the browser',
  },
  /** Helper text shown next to the cursor when a label, toggle or button is hovered. */
  hints: {
    stage: 'Move over the letters to burst them. On a touch screen, drag.',
    paragraph: 'The size of the paragraphs on this site.',
    width: 'Longest line, relative to the type size. The text sits in the middle of the stage.',
    fit: 'As large as the message fits the stage.',
    size: 'Type size in pixels. Lines wrap when the type is wider than the stage.',
    smaller: 'Make the type smaller.',
    larger: 'Make the type larger.',
    lineHeight: 'Space between lines, as a multiple of the type size.',
    tracking: 'Space between letters, in em.',
    weight: 'Söhne Buch or Söhne Kräftig.',
    align: 'Line up the text on the left, in the middle, or on both sides.',
    uppercase: 'Set the message in capitals.',
    theme: 'Background and type colours from the site themes.',
    background: 'Colour behind the type.',
    color: 'Colour of the type at rest.',
    palette: 'The colours a letter can burst into.',
    radius: 'How far from the pointer letters burst, relative to the type size.',
    activation: 'Share of the letters within the radius that burst.',
    satellites: 'Letters further along the line that burst with the ones under the pointer.',
    hold: 'Longest time a letter stays at full colour.',
    linger: 'Chance a letter stays lit a moment after the pointer moves on.',
    swap: 'Chance a letter turns into its number: A 4, B 8, E 3, L 1, O 0, S 5, T 7.',
    border: 'Chance a bursting letter gets an outline.',
    message: 'The text on the stage. Enter sets it, Shift + Enter starts a new line.',
    setMessage: 'Put this text on the stage.',
    defaultText: 'Back to the default text: the opening of Winnie-the-Pooh.',
    saved: 'Settings saved in this browser.',
    save: 'Save the current settings, message included, under this name.',
    export: 'Export or import the settings as a file, or copy a prompt to build the effect elsewhere.',
    jsonFile: 'Download the settings, message included, as a JSON file.',
    importJson: 'Load settings from a JSON file exported here.',
    copyPrompt: 'Writes a prompt for an AI agent with how the burst works, the current settings and the message, and copies it.',
    reset: 'Back to the default settings.',
  },
};
