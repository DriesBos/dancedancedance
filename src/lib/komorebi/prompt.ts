import { FRAGMENT, START_TIME, VERTEX, staticUniforms } from './shader';
import type { KomorebiSettings } from './settings';

const fixed = (value: number, digits = 2) => String(Number(value.toFixed(digits)));
const percent = (value: number) => `${Math.round(value * 100)}%`;

/**
 * A prompt for an AI agent: how the light is made (plain WebGL 1, one
 * fragment shader, no dependencies), the current settings in words and as
 * uniform values, the shader source, and how to run it.
 */
export function settingsToPrompt(settings: KomorebiSettings, name = ''): string {
  const uniforms = staticUniforms(settings);
  const uniformLines = Object.entries(uniforms).map(
    ([key, value]) => `- ${key}: ${value.map((v) => fixed(v, 4)).join(', ')}`,
  );
  const label = name.trim();

  return [
    `Add this light effect to my project as a background${label ? `. It is called "${label}"` : ''}. It was made in Komorebi Light (driesbos.com/tools/komorebi-effect), a tool for sunlight falling through leaves.`,
    '',
    'Technology',
    '- Plain WebGL 1 on a <canvas>, no libraries. One full-screen triangle (vertices -1,-1  3,-1  -1,3) and one fragment shader that draws everything: drifting spots of light in two layers, leaf patches, wind sway, a bloom of brighter light and film grain.',
    '- Draw the canvas at half the CSS pixel size times devicePixelRatio (capped at 2): the light is soft, so this is enough. Stretch it to fill its box with CSS.',
    `- Animate with requestAnimationFrame. uTime starts at ${START_TIME} and advances by the frame's seconds times the speed (${fixed(settings.speed)}). Cap a frame's step at 0.1 s so a hidden tab doesn't jump.`,
    '- uRes is the drawing buffer size in pixels. uPtr is the pointer position from 0 to 1, measured from the bottom left, eased toward the real pointer by 3% per frame; keep it at 0.5, 0.5 without a pointer.',
    '- Place the canvas behind the content (position fixed or absolute, z-index below the page, pointer-events none, aria-hidden). Give its element the ground colour as background so the page looks right before WebGL starts or without it.',
    '',
    'Current settings',
    `- Ground (shade) colour ${settings.ground}, light colour ${settings.sun}.`,
    `- Scale ${fixed(settings.scale)}: one unit of the pattern spans that many times the canvas's longer side.`,
    `- Spots: size ${fixed(settings.spotSize)}×, softness ${fixed(settings.softness)}×, density ${percent(settings.density)}, depth ${percent(settings.depth)}, brightness ${percent(settings.brightness)}.`,
    `- Leaves: warp ${fixed(settings.warp)}, patches ${percent(settings.patches)}.`,
    `- Motion: speed ${fixed(settings.speed)}×, wind ${fixed(settings.wind)}×, pointer interaction ${settings.parallax ? 'on' : 'off'}, leaves seed ${settings.seed}.`,
    `- Bloom layer: at ${percent(settings.bloomX)} from the left and ${percent(settings.bloomY)} from the bottom, radius ${fixed(settings.bloomRadius)}, strength ${fixed(settings.bloomStrength)}×.`,
    `- Grain ${fixed(settings.grain, 3)}.`,
    '',
    'Uniform values for these settings (set once; colours are 0 to 1)',
    ...uniformLines,
    '',
    'Vertex shader',
    VERTEX.trim(),
    '',
    'Fragment shader',
    FRAGMENT.trim(),
    '',
    'Settings as JSON (Komorebi Light can import this)',
    JSON.stringify({ tool: 'komorebi-light', version: 1, settings }, null, 2),
    '',
    'Rules',
    '- Use the shaders exactly as given and set the uniforms to these values; that is what makes it look like the original.',
    "- Fit it to my project's framework (a component with a ref and cleanup on unmount in React or similar) and its styling approach.",
    '- Stop the animation loop and free the WebGL objects when the component unmounts.',
    '- Keep it decorative: no focus, no text, nothing a screen reader announces.',
  ].join('\n');
}
