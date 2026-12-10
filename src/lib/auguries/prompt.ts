import { FLOCK_PRESETS, SKY_LABELS, toEngineSettings, type AuguriesSettings } from './settings';
import { BIRD_FRAGMENT, BIRD_VERTEX, CAMERA, HAZE, SKY_FRAGMENT, SKY_VERTEX } from './shaders';

const fixed = (value: number, digits = 2) => String(Number(value.toFixed(digits)));

const cursorText = (settings: AuguriesSettings) =>
  settings.cursor === 'off'
    ? 'off: birds ignore the pointer'
    : settings.cursor === 'flee'
      ? `flee: while the pointer moves (and for 160 ms after), birds within ${settings.radius} units of the ray from the camera through the pointer are pushed away, by (distSq / radiusSq - 1) * dt * 100 * ${fixed(settings.reactivity)}, and may fly faster (speed limit +5)`
      : `attract: while the pointer is over the canvas, birds within ${settings.radius} units of the pointer ray are pulled toward it by (1 - distSq / radiusSq) * dt * 30 * ${fixed(settings.reactivity)}`;

/**
 * A prompt for an AI agent: how the flock is made (CPU boids, WebGL2
 * instancing, a ray-cast sky dome, no libraries), the current settings, the
 * shaders and the simulation rules.
 */
export function settingsToPrompt(settings: AuguriesSettings, name = ''): string {
  const engine = toEngineSettings(settings);
  const label = name.trim();
  const sky =
    settings.sky === 'custom'
      ? 'custom colours'
      : SKY_LABELS[settings.sky];
  const zone = settings.separation + settings.alignment + settings.cohesion;

  return [
    `Add this flock of birds to my project as a background${label ? `. It is called "${label}"` : ''}. It was made in Auguries (driesbos.com/tools/auguries), a tool for a flock of birds flying through a sky that reacts to the pointer.`,
    '',
    'Technology',
    '- Plain WebGL2 on a <canvas>, no libraries. The flock is simulated on the CPU in JavaScript (boids with a spatial hash); each frame the bird positions, velocities and wing phases go into one instance buffer and are drawn with drawArraysInstanced (9 vertices per bird).',
    `- Camera: perspective, ${CAMERA.fov}° vertical field of view, at z = ${CAMERA.z} looking down -z, near ${CAMERA.near}, far ${CAMERA.far}. Birds live in world units around the origin.`,
    '- Draw the sky first (a full-screen triangle, the sky shaders below), then clear depth and draw the birds with depth testing and no face culling.',
    `- Haze: birds and sky fade into the haze colour by smoothstep(${HAZE.near}, ${HAZE.far}, view depth) times the haze amount.`,
    '- Canvas size: CSS size times devicePixelRatio capped at 2. Animate with requestAnimationFrame; dt = frame seconds (capped at 0.1) times the speed.',
    '',
    'Simulation, per bird per frame',
    `- Zone radius = separation + alignment + cohesion = ${zone}. For each neighbour within the zone, with percent = distSq / zoneSq: below separation/zone push away by (sepThresh / percent - 1) * dt; below (separation + alignment)/zone add the neighbour's normalized velocity times (1 - cos(t * 2π) * 0.5) * dt; otherwise move toward it by (0.5 - (0.5 - cos(t * 2π) * 0.5)) * dt, where t is percent rescaled within its band.`,
    `- Gather: subtract normalize(position with y * 2.5) * dt * ${fixed(settings.gather)} from the velocity, so the flock keeps to the middle, flatter vertically.`,
    `- Pointer, ${cursorText(settings)}.`,
    '- Clamp speed to 9 units, then position += velocity * dt * 15.',
    `- Wing phase += (dt + |velocity.xz| * dt * 3 + max(velocity.y, 0) * dt * 6) * ${fixed(settings.flap)}, modulo 62.83. The wing tips (vertices 4 and 7) sit at y = sin(phase) * 5 * size.`,
    '- Start: every bird bursts outward from a 180 unit ball near the bottom left of the view (10% from the left, 90% from the top), at 4 to 10 units per frame, plus a little jitter.',
    '- Bird shape (before × 0.2 × size), three triangles: (0,0,-20) (0,-8,10) (0,0,30); (0,0,-15) (-20,0,5) (0,0,15); (0,0,15) (20,0,5) (0,0,-15).',
    '',
    'Current settings',
    `- ${settings.birds} birds, size ${fixed(settings.size)}×, speed ${fixed(settings.speed)}×, wing beat ${fixed(settings.flap)}×.`,
    `- Separation ${settings.separation}, alignment ${settings.alignment}, cohesion ${settings.cohesion}, gather ${fixed(settings.gather)} (the original flock is ${JSON.stringify(FLOCK_PRESETS.murmuration)}).`,
    `- Pointer: ${settings.cursor}, reactivity ${fixed(settings.reactivity)}×, radius ${settings.radius}.`,
    `- Sky: ${sky}. Top ${engine.top}, horizon ${engine.horizon}, bottom ${engine.bottom}, haze ${engine.haze}, haze amount ${fixed(settings.hazeAmount)}. Birds ${engine.bird}.`,
    '',
    'Sky vertex shader',
    SKY_VERTEX.trim(),
    '',
    'Sky fragment shader',
    SKY_FRAGMENT.trim(),
    '',
    'Bird vertex shader',
    BIRD_VERTEX.trim(),
    '',
    'Bird fragment shader',
    BIRD_FRAGMENT.trim(),
    '',
    'Settings as JSON (Auguries can import this)',
    JSON.stringify({ tool: 'auguries', version: 1, settings }, null, 2),
    '',
    'Rules',
    '- Use the shaders and the simulation constants exactly as given; that is what makes it look like the original.',
    "- Fit it to my project's framework (a component with a ref and cleanup on unmount in React or similar) and its styling approach.",
    '- Give the canvas the sky as a CSS linear-gradient (top 0%, horizon 52%, bottom 100%) so the page looks right before WebGL2 starts or without it.',
    '- Stop the animation loop and free the WebGL objects when the component unmounts. Show one still frame for prefers-reduced-motion.',
    '- Keep it decorative: no focus, no text, nothing a screen reader announces.',
  ].join('\n');
}
