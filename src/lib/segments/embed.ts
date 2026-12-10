import { segmentsEngine } from './engine';
import { toEngineSettings, type SegmentsSettings } from './settings';

const CREDIT = 'Segments by Dries Bos: https://www.driesbos.com/tools/segments';

/**
 * A drop-in background: a fixed canvas behind the page and a script with no
 * dependencies that draws these segments. The engine is the tool's own,
 * carried as source. Visitors who prefer reduced motion see the finished
 * drawing at once.
 */
export function settingsToSnippet(settings: SegmentsSettings) {
  const engine = toEngineSettings(settings);
  return `<!-- ${CREDIT} -->
<canvas aria-hidden="true" style="position:fixed;inset:0;z-index:-1;display:block;width:100%;height:100%;pointer-events:none;background:${settings.transparent ? 'transparent' : engine.background}"></canvas>
<script>
(() => {
  const canvas = document.currentScript.previousElementSibling;
  const settings = ${JSON.stringify(engine)};
${
  settings.lineTheme
    ? `  // Lines take the page's text colour.
  const parse = document.createElement('canvas').getContext('2d');
  parse.fillStyle = getComputedStyle(canvas.parentElement || document.body).color;
  const rgb = String(parse.fillStyle).match(/[\\d.]+/g);
  settings.line = String(parse.fillStyle).startsWith('#')
    ? String(parse.fillStyle)
    : '#' + rgb.slice(0, 3).map((v) => Math.round(+v).toString(16).padStart(2, '0')).join('');
`
    : ''
}  const createEngine = ${segmentsEngine.toString()};
  const engine = createEngine(canvas, settings);
  if (!engine) return;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  let width = 0;
  const resize = () => {
    // Mobile toolbars change the height while scrolling: only start over for a real resize.
    if (Math.abs(canvas.clientWidth - width) < 1 && width) return;
    width = canvas.clientWidth;
    engine.resize(canvas.clientWidth, canvas.clientHeight, Math.min(window.devicePixelRatio || 1, 2));
    if (still.matches) engine.finish();
  };
  resize();
  window.addEventListener('resize', resize);
  let last = performance.now();
  const tick = (now) => {
    engine.step(Math.min(now - last, 100) / 1000);
    last = now;
    if (!still.matches) requestAnimationFrame(tick);
  };
  if (still.matches) engine.finish();
  else requestAnimationFrame(tick);
})();
</script>`;
}
