import { auguriesEngine } from './engine';
import { MAX_BIRDS, toEngineSettings, type AuguriesSettings } from './settings';
import { CAMERA, HAZE, SHADERS } from './shaders';

const CREDIT = 'Auguries by Dries Bos: https://www.driesbos.com/tools/auguries';

/**
 * A drop-in background: a fixed canvas behind the page and a script with no
 * dependencies that flies this flock. The engine is the tool's own, carried
 * as source. Visitors who prefer reduced motion see one still frame; without
 * WebGL2 the canvas shows a CSS gradient of the same sky.
 */
export function settingsToSnippet(settings: AuguriesSettings) {
  const engine = toEngineSettings(settings);
  const config = { shaders: SHADERS, camera: CAMERA, haze: HAZE, maxBirds: Math.max(MAX_BIRDS, settings.birds) };
  const gradient = `linear-gradient(180deg, ${engine.top} 0%, ${engine.horizon} 52%, ${engine.bottom} 100%)`;
  return `<!-- ${CREDIT} -->
<canvas aria-hidden="true" style="position:fixed;inset:0;z-index:-1;display:block;width:100%;height:100%;pointer-events:none;background:${gradient}"></canvas>
<script>
(() => {
  const canvas = document.currentScript.previousElementSibling;
  const settings = ${JSON.stringify(engine)};
  const createEngine = ${auguriesEngine.toString()};
  const engine = createEngine(canvas, ${JSON.stringify(config)});
  if (!engine) return;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    engine.resize(canvas.clientWidth * dpr, canvas.clientHeight * dpr);
    engine.draw();
  };
  resize();
  engine.setSettings(settings);
  let last = performance.now();
  const tick = (now) => {
    engine.step((Math.min(now - last, 100) / 1000) * settings.speed);
    last = now;
    engine.draw();
    if (!still.matches) requestAnimationFrame(tick);
  };
  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', (e) => {
    engine.setPointer({ x: e.clientX / window.innerWidth, y: e.clientY / window.innerHeight });
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => engine.setPointer(null));
  still.addEventListener('change', () => {
    last = performance.now();
    if (!still.matches) requestAnimationFrame(tick);
  });
  if (still.matches) {
    // Let the flock form, then show one frame.
    for (let i = 0; i < 360; i += 1) engine.step(1 / 60);
    engine.draw();
  } else {
    requestAnimationFrame(tick);
  }
})();
</script>`;
}
