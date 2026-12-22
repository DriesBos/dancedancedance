import { radiantEngine } from './engine';
import { SCHEME_LABELS, settingsToFile, type RadiantSettings } from './settings';

const fixed = (value: number, digits = 2) => String(Number(value.toFixed(digits)));

/**
 * A prompt for an AI agent: how the rays are made (2D canvas or SVG, no
 * libraries), the current settings, the geometry and the engine source.
 */
export function settingsToPrompt(settings: RadiantSettings, name = ''): string {
  const label = name.trim();
  const scheme = settings.scheme === 'custom' ? 'custom colours' : `the ${SCHEME_LABELS[settings.scheme]} scheme`;
  const spin =
    settings.spin === 0
      ? 'still'
      : `${fixed(Math.abs(settings.spin))} turns per minute, ${settings.spin > 0 ? 'clockwise' : 'counter-clockwise'}`;

  return [
    `Add this radiating sun to my project as a background${label ? `. It is called "${label}"` : ''}. It was made in Radiant (driesbos.com/tools/radiant), a tool for rays radiating from a sun.`,
    '',
    'Technology',
    '- A plain 2D <canvas>, no libraries. All rays go in one path and one fill, so hundreds of rays stay cheap. The same geometry can be written as SVG paths.',
    '- Canvas size: CSS size times devicePixelRatio capped at 2. If anything moves, animate with requestAnimationFrame and redraw each frame.',
    '- Unit: half the shorter canvas side / 500, so the picture scales with the canvas.',
    '',
    'Geometry, per ray i of N',
    '- rand(i, salt) = fract(sin(i * 127.1 + salt * 311.7 + seed * 74.7) * 43758.5453), so the same seed gives the same picture.',
    '- The sun sits at (x * width, y * height). Rays fan over `arc` degrees centred on up, plus the current spin turn; a full 360° fan spaces them i / N, a partial fan (i + 0.5) / N across it. Spacing jitter moves each by (rand(i, 1) - 0.5) * spacing of a step.',
    '- Disc radius = disc * half the shorter side. Rays start at disc radius + gap * unit, or at the very centre when there is no disc.',
    '- The end shape is centred on the canvas. Frame: a rectangle width * reach * frameWidth by height * reach * frameHeight, so reach 1 runs to the canvas edge. Circle: radius reach * half the shorter side. Each ray runs from its start to where it leaves the shape.',
    '- Length factor f = 1 - irregular * rand(i, 2)^1.3; odd rays also times (1 - alternate).',
    '- Length motion (t = motion clock in seconds, times tempo; ω = 2π / 8): f -= breathe * f * (0.5 - 0.5cos(ωt)); f -= wave * f * (0.5 + 0.5sin(waves * θ - ωt)) with θ the ray\'s place in the fan times 2π; f -= shimmer * f * (0.5 + 0.5sin(ωt * (0.6 + 1.6rand(i, 4)) + 2π rand(i, 5))).',
    '- Grow-in: over 2.4 s each ray grows with an ease-out cubic over 1.2 s, ray i starting at i / N * 1.2 s.',
    '- Width = thickness * unit * (1 - variation * 0.85 * rand(i, 3)); each ray is an even-width quad, all in one path and one fill.',
    '- Dots: a circle of radius dots * unit at each ray end (its own fill).',
    '- Disc: solid in the background colour (a clear centre the rays stop around), or a ring in the ray colour as wide as a ray. Nothing at all when disc is 0.',
    '- Draw order: background, rays, dots, disc.',
    '',
    'Current settings',
    `- ${settings.rays} rays from a sun at ${Math.round(settings.x * 100)}% across and ${Math.round(settings.y * 100)}% down, fanning ${settings.arc}°.`,
    `- Ends on a ${settings.ends}, reach ${fixed(settings.reach)}, frame ${fixed(settings.frameWidth)} × ${fixed(settings.frameHeight)}, irregular ends ${fixed(settings.irregular)}, alternate ${fixed(settings.alternate)}, spacing ${fixed(settings.spacing)}.`,
    `- Thickness ${fixed(settings.thickness, 1)} units, width variation ${fixed(settings.variation)}, end dots ${fixed(settings.dots, 1)}.`,
    `- Disc ${fixed(settings.disc)} (${settings.discStyle}), gap ${settings.gap} units, seed ${settings.seed}.`,
    `- Spin: ${spin}. Length motion: breathe ${fixed(settings.breathe)}, wave ${fixed(settings.wave)} with ${settings.waves} crests, shimmer ${fixed(settings.shimmer)}, tempo ${fixed(settings.tempo)}. Grow in on load: ${settings.growIn ? 'yes' : 'no'}.`,
    `- Colours, ${scheme}: background ${settings.background}, rays ${settings.rayColor}; a solid disc takes the background colour.`,
    '',
    'Reference engine (TypeScript, self-contained)',
    radiantEngine.toString(),
    '',
    'Settings as JSON (Radiant can import this)',
    settingsToFile(settings),
    '',
    'Rules',
    '- Keep the geometry and the hash exactly as given; that is what makes it match the tool.',
    "- Fit it to my project's framework (a component with a ref and cleanup on unmount in React or similar) and its styling approach.",
    '- Give the canvas the background colour in CSS so the page looks right before the first frame.',
    '- Stop the animation loop when the component unmounts or the tab is hidden. Show one still frame for prefers-reduced-motion.',
    '- Keep it decorative: no focus, no text, nothing a screen reader announces.',
  ].join('\n');
}
