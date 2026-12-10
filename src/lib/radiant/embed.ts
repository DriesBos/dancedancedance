import { radiantEngine } from './engine';
import { toEngineSettings, type RadiantSettings } from './settings';

const CREDIT = 'Radiant by Dries Bos: https://www.driesbos.com/tools/radiant';

/**
 * A drop-in background: a fixed canvas behind the page and a script with no
 * dependencies that draws these rays. The engine is the tool's own, carried
 * as source. Visitors who prefer reduced motion see the rays standing still.
 * The loop stops by itself once nothing moves (no spin or length motion).
 */
export function settingsToSnippet(settings: RadiantSettings) {
  const engine = toEngineSettings(settings);
  return `<!-- ${CREDIT} -->
<canvas aria-hidden="true" style="position:fixed;inset:0;z-index:-1;display:block;width:100%;height:100%;pointer-events:none;background:${engine.background}"></canvas>
<script>
(() => {
  const canvas = document.currentScript.previousElementSibling;
  const settings = ${JSON.stringify(engine)};
  const createEngine = ${radiantEngine.toString()};
  const engine = createEngine(canvas);
  if (!engine) return;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    engine.resize(canvas.clientWidth * dpr, canvas.clientHeight * dpr);
    engine.draw();
  };
  engine.setSettings(settings);
${settings.growIn ? '  if (!still.matches) engine.growIn();\n' : ''}  resize();
  let last = 0;
  let running = false;
  const tick = (now) => {
    engine.step(Math.min(now - last, 100) / 1000);
    last = now;
    engine.draw();
    if (engine.isAnimating() && !still.matches && !document.hidden) requestAnimationFrame(tick);
    else running = false;
  };
  const start = () => {
    if (running || !engine.isAnimating() || still.matches || document.hidden) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(tick);
  };
  window.addEventListener('resize', resize);
  still.addEventListener('change', start);
  document.addEventListener('visibilitychange', start);
  start();
})();
</script>`;
}
