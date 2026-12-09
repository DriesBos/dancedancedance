import { FRAGMENT, VERTEX, staticUniforms } from './shader';
import type { KomorebiSettings } from './settings';

export type KomorebiRenderer = {
  /** Sets the drawing buffer size in device pixels. */
  resize: (width: number, height: number) => void;
  setSettings: (settings: KomorebiSettings) => void;
  /** Draws one frame. Pointer is 0 to 1 from the bottom left. */
  draw: (time: number, pointer: { x: number; y: number }) => void;
  dispose: () => void;
};

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

/**
 * Draws the Komorebi light into a canvas. Returns null without WebGL.
 * `preserve` keeps the frame after drawing, for reading it back (PNG export).
 */
export function createKomorebiRenderer(
  canvas: HTMLCanvasElement,
  { preserve = false }: { preserve?: boolean } = {},
): KomorebiRenderer | null {
  const gl = canvas.getContext('webgl', {
    antialias: false,
    alpha: false,
    preserveDrawingBuffer: preserve,
    powerPreference: 'low-power',
  });
  if (!gl) return null;

  const vs = compile(gl, gl.VERTEX_SHADER, VERTEX);
  const fs = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl.createProgram();
  if (!vs || !fs || !program) return null;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(program, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const locations = new Map<string, WebGLUniformLocation | null>();
  const at = (name: string) => {
    if (!locations.has(name)) locations.set(name, gl.getUniformLocation(program, name));
    return locations.get(name) ?? null;
  };
  const set = (name: string, value: number[]) => {
    const location = at(name);
    const [x = 0, y = 0, z = 0] = value;
    if (value.length === 1) gl.uniform1f(location, x);
    else if (value.length === 2) gl.uniform2f(location, x, y);
    else gl.uniform3f(location, x, y, z);
  };

  return {
    resize(width, height) {
      const w = Math.max(1, Math.round(width));
      const h = Math.max(1, Math.round(height));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
      set('uRes', [w, h]);
    },
    setSettings(settings) {
      for (const [name, value] of Object.entries(staticUniforms(settings))) set(name, value);
    },
    draw(time, pointer) {
      set('uTime', [time]);
      set('uPtr', [pointer.x, pointer.y]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    },
  };
}
