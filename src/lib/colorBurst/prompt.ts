import { FILE_TAG, type ColorBurstSettings } from './settings';

const fixed = (value: number, digits = 2) => String(Number(value.toFixed(digits)));
const percent = (value: number) => `${Math.round(value * 100)}%`;
/** Long messages go in as an excerpt: the agent needs the shape, not 9,000 characters. */
const EXCERPT = 400;

const sizeInWords = (settings: ColorBurstSettings) =>
  settings.sizing === 'paragraph'
    ? 'the paragraph size of the page (1rem)'
    : settings.sizing === 'fit'
      ? 'as large as fits the box: measure the text at 100px with white-space: pre, then scale the font size to the box, leaving 8% room because swapped numbers are wider than their letters'
      : `${Math.round(settings.size)}px, lines wrapping in the box`;

/**
 * A prompt for an AI agent: how the burst works (character spans, pointer
 * distance, GSAP colour tweens, letter swaps), the current settings in
 * words, and the settings as JSON.
 */
export function settingsToPrompt(settings: ColorBurstSettings, name = ''): string {
  const label = name.trim();
  const text = settings.uppercase ? settings.text.toUpperCase() : settings.text;
  const message =
    text.length > EXCERPT
      ? `${text.slice(0, EXCERPT).trimEnd()}… (${text.length.toLocaleString('en')} characters in total; use my own copy where it goes)`
      : text;
  const { text: _text, ...rest } = settings;

  return [
    `Add this colour burst typography to my project${label ? `. It is called "${label}"` : ''}. It was made in ColorBurst Type (driesbos.com/tools/colorburst): letters near the pointer flash into bright colours, some turn into numbers or get an outline, then fade back.`,
    '',
    'How it works',
    '- Split the text into one inline <span> per letter (spaces stay plain text, so lines still wrap and justify between words). Keep the real text for screen readers in a visually hidden element and put aria-hidden on the spans.',
    '- On pointermove over the text (once per animation frame), measure each letter\'s centre and its distance to the pointer. Only letters within six radii can burst, so filter by a cached position list first for long texts and measure again after resize.',
    `- Every letter gets a stable random weight (0 to 1, kept in a WeakMap). Letters within the radius whose weight is at or below ${percent(settings.activation)} burst; the nearest letter always bursts.`,
    `- Satellites: ${settings.satellites > 0 ? `${settings.satellites} (or one fewer, by the nearest letter's weight) letters further along the same block, at least 8 letters away from the nearest one and 2 to 6 radii from the pointer, picked by lowest weight and at least 3 letters apart, burst too` : 'none'}.`,
    '- A burst: tween the letter\'s colour to a random burst colour with GSAP (duration 0.3 s, ease power3.out, delay of 0.03 s per step of radius × 0.24 in distance), hold up to the hold time at random, then yoyo back. On start, swap the letter for its number (A 4, B 8, E 3, L 1, O 0, S 5, T 7) at the swap chance; on complete restore the original letter and clear the inline colour.',
    `- When the pointer moves on, a letter fades back over 0.3 s, or lingers 250 to 700 ms first at the linger chance (at most 4 letters at once). On pointerleave all lit letters fade back. On touch screens let a drag do the same (touch-action: none on the text).`,
    `- Outline: at the outline chance a bursting letter gets "outline: 1px solid currentColor; outline-offset: 1px".`,
    '- Respect prefers-reduced-motion: skip the bursts or keep only the colour change without letter swaps.',
    '',
    'Current settings',
    `- Type: Söhne ${settings.weight === 'medium' ? 'Kräftig (500)' : 'Buch (400)'} or my project's sans-serif, size ${sizeInWords(settings)}, line height ${fixed(settings.lineHeight)}, ${settings.sizing === 'fit' ? '' : `max width ${fixed(settings.width, 1)}em, centred in its box, `}letter spacing ${fixed(settings.tracking, 3)}em, ${settings.align === 'justify' ? 'justified (text-align: justify, last line left)' : settings.align === 'center' ? 'centred' : 'left aligned'}${settings.uppercase ? ', uppercase' : ''}.`,
    `- Colours: background ${settings.background}, type ${settings.color}, burst colours ${settings.palette.join(', ')}.`,
    `- Burst: radius ${fixed(settings.radius)}em of the type size, amount ${percent(settings.activation)}, spread ${settings.satellites}, hold up to ${fixed(settings.hold)} s, linger ${percent(settings.linger)}, letter swap ${percent(settings.swap)}, outline ${percent(settings.border)}.`,
    '',
    'Message',
    message,
    '',
    'Settings as JSON, without the message (ColorBurst Type imports the full file from Export JSON)',
    JSON.stringify({ tool: FILE_TAG, version: 1, settings: rest }, null, 2),
    '',
    'Rules',
    "- Fit it to my project's framework (a component with a ref, listeners removed and tweens killed on unmount in React or similar) and its styling approach.",
    '- Never let the framework re-render the letter spans while a burst runs: build them in an effect from the text, and rebuild only when the text changes.',
    '- The effect is decorative: the text stays readable and selectable through the hidden copy, and nothing else is announced.',
  ].join('\n');
}
