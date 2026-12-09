import { FRAGMENT, START_TIME, VERTEX, staticUniforms } from './shader';
import type { KomorebiSettings } from './settings';

const CREDIT = 'Komorebi Light by Dries Bos: https://www.driesbos.com/tools/komorebi-effect';

/** Canvas pixels per CSS pixel: the light is soft, so half resolution is plenty. */
const RENDER_SCALE = 0.5;

/**
 * A drop-in background: a fixed canvas behind the page and a script with no
 * dependencies that draws these settings. Draws one still frame for
 * visitors who prefer reduced motion; without WebGL the canvas shows the
 * ground colour.
 */
export function settingsToSnippet(settings: KomorebiSettings) {
  const uniforms = JSON.stringify(staticUniforms(settings));
  return `<!-- ${CREDIT} -->
<canvas aria-hidden="true" style="position:fixed;inset:0;z-index:-1;display:block;width:100%;height:100%;pointer-events:none;background:${settings.ground}"></canvas>
<script>
(() => {
  const canvas = document.currentScript.previousElementSibling;
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) return;
  const uniforms = ${uniforms};
  const speed = ${settings.speed};
  const scale = ${RENDER_SCALE} * Math.min(window.devicePixelRatio || 1, 2);
  const shader = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    return s;
  };
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, \`${VERTEX.trim()}\`));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, \`${FRAGMENT.trim()}\`));
  gl.bindAttribLocation(program, 0, 'aPos');
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const set = (name, v) => {
    const at = gl.getUniformLocation(program, name);
    if (v.length === 1) gl.uniform1f(at, v[0]);
    else if (v.length === 2) gl.uniform2f(at, v[0], v[1]);
    else gl.uniform3f(at, v[0], v[1], v[2]);
  };
  for (const name in uniforms) set(name, uniforms[name]);
  const pointer = { x: 0.5, y: 0.5 };
  const target = { x: 0.5, y: 0.5 };
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  let time = ${START_TIME};
  let last = performance.now();
  const draw = () => {
    set('uTime', [time]);
    set('uPtr', [pointer.x, pointer.y]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const resize = () => {
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * scale));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * scale));
    gl.viewport(0, 0, canvas.width, canvas.height);
    set('uRes', [canvas.width, canvas.height]);
    draw();
  };
  const tick = (now) => {
    time += (Math.min(now - last, 100) / 1000) * speed;
    last = now;
    pointer.x += (target.x - pointer.x) * 0.03;
    pointer.y += (target.y - pointer.y) * 0.03;
    draw();
    if (!still.matches) requestAnimationFrame(tick);
  };
  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', (e) => {
    target.x = e.clientX / window.innerWidth;
    target.y = 1 - e.clientY / window.innerHeight;
  }, { passive: true });
  still.addEventListener('change', () => {
    last = performance.now();
    if (!still.matches) requestAnimationFrame(tick);
  });
  resize();
  if (!still.matches) requestAnimationFrame(tick);
})();
</script>`;
}
