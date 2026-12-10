import type { EngineSettings } from './settings';
import type { AuguriesShaders } from './shaders';

export type EngineConfig = {
  shaders: AuguriesShaders;
  camera: { fov: number; z: number; near: number; far: number };
  haze: { near: number; far: number };
  maxBirds: number;
  /** Keep the frame after drawing, for reading it back (PNG export). */
  preserve?: boolean;
};

export type FlockState = {
  count: number;
  position: Float32Array;
  velocity: Float32Array;
  phase: Float32Array;
};

export type AuguriesEngine = {
  /** Sets the drawing buffer size in device pixels. */
  resize: (width: number, height: number) => void;
  setSettings: (settings: EngineSettings) => void;
  /** Pointer in 0 to 1 from the top left of the canvas; null when it leaves. */
  setPointer: (point: { x: number; y: number } | null) => void;
  /** Advances the flock by this many seconds (already scaled by speed). */
  step: (seconds: number) => void;
  draw: () => void;
  /** Scatters a new flock from the bottom left, like the theme's intro. */
  reseed: (seed: number) => void;
  getState: () => FlockState;
  setState: (state: FlockState) => void;
  dispose: () => void;
};

/**
 * The Auguries flock: boids on the CPU with a spatial hash, drawn with
 * WebGL2 as instanced triangles over a ray-cast sky dome. Returns null
 * without WebGL2.
 *
 * Self-contained on purpose: it uses nothing outside its own body, so the
 * embed snippet can carry it as `auguriesEngine.toString()`. Keep it that
 * way: no imports used at runtime, no helpers from this module, no classes.
 */
export function auguriesEngine(canvas: HTMLCanvasElement, config: EngineConfig): AuguriesEngine | null {
  const gl = canvas.getContext('webgl2', {
    antialias: true,
    alpha: false,
    preserveDrawingBuffer: !!config.preserve,
    powerPreference: 'low-power',
  });
  if (!gl) return null;

  const MAX = config.maxBirds;
  const SPEED_LIMIT = 9;
  /** Flee reacts only while the pointer moves, as on the old theme. */
  const POINTER_ACTIVE_MS = 160;
  const HASH_SIZE = 4096;

  // ---- WebGL setup ----
  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  };
  const link = (vertex: string, fragment: string) => {
    const vs = compile(gl.VERTEX_SHADER, vertex);
    const fs = compile(gl.FRAGMENT_SHADER, fragment);
    const program = gl.createProgram();
    if (!vs || !fs || !program) return null;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    return program;
  };
  const skyProgram = link(config.shaders.skyVertex, config.shaders.skyFragment);
  const birdProgram = link(config.shaders.birdVertex, config.shaders.birdFragment);
  if (!skyProgram || !birdProgram) return null;
  // Computed on purpose: React Refresh treats a call named use…() as a hook
  // and wraps this function in dev, which would break the snippet's copy.
  const activate = (program: WebGLProgram) => gl['useProgram'](program);

  const uniformCache = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>();
  const uniform = (program: WebGLProgram, name: string) => {
    let cache = uniformCache.get(program);
    if (!cache) {
      cache = new Map();
      uniformCache.set(program, cache);
    }
    if (!cache.has(name)) cache.set(name, gl.getUniformLocation(program, name));
    return cache.get(name) ?? null;
  };
  const set = (program: WebGLProgram, name: string, value: number[]) => {
    const at = uniform(program, name);
    if (value.length === 1) gl.uniform1f(at, value[0]!);
    else if (value.length === 2) gl.uniform2f(at, value[0]!, value[1]!);
    else gl.uniform3f(at, value[0]!, value[1]!, value[2]!);
  };

  // Sky: one full-screen triangle.
  const skyVao = gl.createVertexArray();
  const skyBuffer = gl.createBuffer();
  gl.bindVertexArray(skyVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, skyBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const skyPos = gl.getAttribLocation(skyProgram, 'aPos');
  gl.enableVertexAttribArray(skyPos);
  gl.vertexAttribPointer(skyPos, 2, gl.FLOAT, false, 0, 0);

  // Bird: body and two wings, scaled like the original (0.2).
  const wing = 20;
  const birdShape = new Float32Array([
    0, 0, -20, 0, -8, 10, 0, 0, 30,
    0, 0, -15, -wing, 0, 5, 0, 0, 15,
    0, 0, 15, wing, 0, 5, 0, 0, -15,
  ]).map((v) => v * 0.2);
  const birdVao = gl.createVertexArray();
  const shapeBuffer = gl.createBuffer();
  const instanceBuffer = gl.createBuffer();
  const instanceData = new Float32Array(MAX * 7);
  gl.bindVertexArray(birdVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, shapeBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, birdShape, gl.STATIC_DRAW);
  const aVert = gl.getAttribLocation(birdProgram, 'aVert');
  gl.enableVertexAttribArray(aVert);
  gl.vertexAttribPointer(aVert, 3, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, instanceData.byteLength, gl.DYNAMIC_DRAW);
  const instanced = (name: string, size: number, offset: number) => {
    const at = gl.getAttribLocation(birdProgram, name);
    if (at < 0) return;
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, size, gl.FLOAT, false, 28, offset * 4);
    gl.vertexAttribDivisor(at, 1);
  };
  instanced('aPos', 3, 0);
  instanced('aVel', 3, 3);
  instanced('aPhase', 1, 6);
  gl.bindVertexArray(null);

  // ---- Flock state ----
  const position = new Float32Array(MAX * 3);
  const velocity = new Float32Array(MAX * 3);
  const phase = new Float32Array(MAX);
  const cellX = new Int32Array(MAX);
  const cellY = new Int32Array(MAX);
  const cellZ = new Int32Array(MAX);
  const next = new Int32Array(MAX);
  const heads = new Int32Array(HASH_SIZE);
  let count = 0;
  let width = 1;
  let height = 1;
  let settings: EngineSettings | null = null;
  let pointer: { x: number; y: number } | null = null;
  let pointerAt = -Infinity;
  let rng = () => Math.random();

  const tanHalf = Math.tan((config.camera.fov * Math.PI) / 360);
  const camZ = config.camera.z;

  const seeded = (seed: number) => {
    let a = (seed * 2654435761) >>> 0 || 1;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  const hex = (value: string) => {
    const n = parseInt(value.slice(1), 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  };

  /** Bird i bursts outward from a point near the bottom left, like the theme's intro. */
  const spawnBurst = (i: number) => {
    const halfH = tanHalf * camZ;
    const halfW = halfH * (width / height);
    const cx = (0.1 * 2 - 1) * halfW;
    const cy = (1 - 0.9 * 2) * halfH;
    // A random direction, then a random point inside a 180 unit ball.
    const u = rng() * 2 - 1;
    const theta = rng() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    const dx = s * Math.cos(theta);
    const dy = s * Math.sin(theta);
    const dz = u;
    const r = 180 * Math.cbrt(rng());
    position[i * 3] = cx + dx * r;
    position[i * 3 + 1] = cy + dy * r;
    position[i * 3 + 2] = dz * r;
    const speed = 4 + rng() * 6;
    velocity[i * 3] = dx * speed + (rng() - 0.5) * 3;
    velocity[i * 3 + 1] = dy * speed + (rng() - 0.5) * 3;
    velocity[i * 3 + 2] = dz * speed + (rng() - 0.5) * 3;
    phase[i] = rng() * Math.PI * 2;
  };

  /** A new bird joins next to an existing one, flying the same way. */
  const spawnBeside = (i: number) => {
    const j = Math.floor(rng() * i);
    for (let k = 0; k < 3; k += 1) {
      position[i * 3 + k] = position[j * 3 + k]! + (rng() - 0.5) * 40;
      velocity[i * 3 + k] = velocity[j * 3 + k]! + (rng() - 0.5) * 2;
    }
    phase[i] = rng() * Math.PI * 2;
  };

  const setCount = (target: number) => {
    const n = Math.max(0, Math.min(MAX, Math.round(target)));
    for (let i = count; i < n; i += 1) {
      if (i === 0) spawnBurst(i);
      else spawnBeside(i);
    }
    count = n;
  };

  const hashCell = (x: number, y: number, z: number) =>
    ((Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) >>> 0) & (HASH_SIZE - 1);

  const step = (seconds: number) => {
    if (!settings || count === 0 || seconds <= 0) return;
    const dt = Math.min(seconds, 0.1);
    const s = settings;
    const zone = s.separation + s.alignment + s.cohesion;
    const zoneSq = zone * zone;
    const sepThresh = s.separation / zone;
    const aliThresh = (s.separation + s.alignment) / zone;
    const TWO_PI = Math.PI * 2;

    // Pointer ray from the camera through the pointer.
    const now = performance.now();
    const flee = s.cursor > 0 && pointer && now - pointerAt < POINTER_ACTIVE_MS;
    const attract = s.cursor < 0 && pointer;
    let rdx = 0;
    let rdy = 0;
    let rdz = -1;
    if (pointer) {
      const aspect = width / height;
      rdx = (pointer.x * 2 - 1) * tanHalf * aspect;
      rdy = (1 - pointer.y * 2) * tanHalf;
      const len = Math.hypot(rdx, rdy, 1);
      rdx /= len;
      rdy /= len;
      rdz = -1 / len;
    }
    const rayRadiusSq = s.radius * s.radius;

    // Spatial hash of the flock, one cell per zone.
    heads.fill(-1);
    for (let i = 0; i < count; i += 1) {
      const x = Math.floor(position[i * 3]! / zone);
      const y = Math.floor(position[i * 3 + 1]! / zone);
      const z = Math.floor(position[i * 3 + 2]! / zone);
      cellX[i] = x;
      cellY[i] = y;
      cellZ[i] = z;
      const h = hashCell(x, y, z);
      next[i] = heads[h]!;
      heads[h] = i;
    }

    for (let i = 0; i < count; i += 1) {
      const px = position[i * 3]!;
      const py = position[i * 3 + 1]!;
      const pz = position[i * 3 + 2]!;
      let vx = velocity[i * 3]!;
      let vy = velocity[i * 3 + 1]!;
      let vz = velocity[i * 3 + 2]!;
      let limit = SPEED_LIMIT;

      if (flee || attract) {
        // Closest point on the pointer ray.
        const ox = -px;
        const oy = -py;
        const oz = camZ - pz;
        const proj = ox * rdx + oy * rdy + oz * rdz;
        const tx = ox - rdx * proj;
        const ty = oy - rdy * proj;
        const tz = oz - rdz * proj;
        const distSq = tx * tx + ty * ty + tz * tz;
        if (distSq < rayRadiusSq && distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          if (flee) {
            const adjust = (distSq / rayRadiusSq - 1) * dt * 100 * s.reactivity;
            vx += (tx / dist) * adjust;
            vy += (ty / dist) * adjust;
            vz += (tz / dist) * adjust;
            limit += 5 * Math.min(s.reactivity, 2);
          } else {
            const adjust = (1 - distSq / rayRadiusSq) * dt * 30 * s.reactivity;
            vx += (tx / dist) * adjust;
            vy += (ty / dist) * adjust;
            vz += (tz / dist) * adjust;
          }
        }
      }

      // Pull toward the centre, flatter vertically.
      const cy = py * 2.5;
      const centreLen = Math.hypot(px, cy, pz);
      if (centreLen > 1e-6) {
        const pull = (dt * s.gather) / centreLen;
        vx -= px * pull;
        vy -= cy * pull;
        vz -= pz * pull;
      }

      // Neighbours in the 27 cells around this one.
      const bx = cellX[i]!;
      const by = cellY[i]!;
      const bz = cellZ[i]!;
      for (let ox = -1; ox <= 1; ox += 1) {
        for (let oy = -1; oy <= 1; oy += 1) {
          for (let oz = -1; oz <= 1; oz += 1) {
            const cxx = bx + ox;
            const cyy = by + oy;
            const czz = bz + oz;
            let j = heads[hashCell(cxx, cyy, czz)]!;
            while (j !== -1) {
              if (j !== i && cellX[j]! === cxx && cellY[j]! === cyy && cellZ[j]! === czz) {
                const dx = position[j * 3]! - px;
                const dy = position[j * 3 + 1]! - py;
                const dz = position[j * 3 + 2]! - pz;
                const distSq = dx * dx + dy * dy + dz * dz;
                if (distSq > 1e-8 && distSq < zoneSq) {
                  const dist = Math.sqrt(distSq);
                  const percent = distSq / zoneSq;
                  if (percent < sepThresh) {
                    // Separation: move away from birds that are too close.
                    const adjust = (sepThresh / percent - 1) * dt;
                    vx -= (dx / dist) * adjust;
                    vy -= (dy / dist) * adjust;
                    vz -= (dz / dist) * adjust;
                  } else if (percent < aliThresh) {
                    // Alignment: fly the same way as neighbours.
                    const adjusted = (percent - sepThresh) / (aliThresh - sepThresh);
                    const adjust = (0.5 - Math.cos(adjusted * TWO_PI) * 0.5 + 0.5) * dt;
                    const ux = velocity[j * 3]!;
                    const uy = velocity[j * 3 + 1]!;
                    const uz = velocity[j * 3 + 2]!;
                    const ulen = Math.hypot(ux, uy, uz);
                    if (ulen > 1e-6) {
                      vx += (ux / ulen) * adjust;
                      vy += (uy / ulen) * adjust;
                      vz += (uz / ulen) * adjust;
                    }
                  } else {
                    // Cohesion: move toward neighbours further off.
                    const delta = 1 - aliThresh;
                    const adjusted = delta === 0 ? 1 : (percent - aliThresh) / delta;
                    const adjust = (0.5 - (Math.cos(adjusted * TWO_PI) * -0.5 + 0.5)) * dt;
                    vx += (dx / dist) * adjust;
                    vy += (dy / dist) * adjust;
                    vz += (dz / dist) * adjust;
                  }
                }
              }
              j = next[j]!;
            }
          }
        }
      }

      const speed = Math.hypot(vx, vy, vz);
      if (speed > limit) {
        vx = (vx / speed) * limit;
        vy = (vy / speed) * limit;
        vz = (vz / speed) * limit;
      }
      velocity[i * 3] = vx;
      velocity[i * 3 + 1] = vy;
      velocity[i * 3 + 2] = vz;
    }

    for (let i = 0; i < count; i += 1) {
      const vx = velocity[i * 3]!;
      const vy = velocity[i * 3 + 1]!;
      const vz = velocity[i * 3 + 2]!;
      position[i * 3] = position[i * 3]! + vx * dt * 15;
      position[i * 3 + 1] = position[i * 3 + 1]! + vy * dt * 15;
      position[i * 3 + 2] = position[i * 3 + 2]! + vz * dt * 15;
      const beat = dt + Math.hypot(vx, vz) * dt * 3 + Math.max(vy, 0) * dt * 6;
      phase[i] = (phase[i]! + beat * s.flap) % 62.83;
    }
  };

  const projection = () => {
    const { near, far } = config.camera;
    const f = 1 / tanHalf;
    const aspect = width / height;
    const nf = 1 / (near - far);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, -1,
      0, 0, 2 * far * near * nf, 0,
    ]);
  };

  const draw = () => {
    if (!settings) return;
    const s = settings;
    const haze = hex(s.haze);
    gl.viewport(0, 0, width, height);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);

    activate(skyProgram);
    set(skyProgram, 'uRes', [width, height]);
    set(skyProgram, 'uTan', [tanHalf]);
    set(skyProgram, 'uCamZ', [camZ]);
    set(skyProgram, 'uTop', hex(s.top));
    set(skyProgram, 'uHorizon', hex(s.horizon));
    set(skyProgram, 'uBottom', hex(s.bottom));
    set(skyProgram, 'uHaze', haze);
    set(skyProgram, 'uHazeAmount', [s.hazeAmount]);
    set(skyProgram, 'uHazeRange', [config.haze.near, config.haze.far]);
    gl.bindVertexArray(skyVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    if (count > 0) {
      for (let i = 0; i < count; i += 1) {
        instanceData[i * 7] = position[i * 3]!;
        instanceData[i * 7 + 1] = position[i * 3 + 1]!;
        instanceData[i * 7 + 2] = position[i * 3 + 2]!;
        instanceData[i * 7 + 3] = velocity[i * 3]!;
        instanceData[i * 7 + 4] = velocity[i * 3 + 1]!;
        instanceData[i * 7 + 5] = velocity[i * 3 + 2]!;
        instanceData[i * 7 + 6] = phase[i]!;
      }
      gl.enable(gl.DEPTH_TEST);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      activate(birdProgram);
      gl.uniformMatrix4fv(uniform(birdProgram, 'uProj'), false, projection());
      set(birdProgram, 'uCamZ', [camZ]);
      set(birdProgram, 'uSize', [s.size]);
      set(birdProgram, 'uBird', hex(s.bird));
      set(birdProgram, 'uHaze', haze);
      set(birdProgram, 'uHazeAmount', [s.hazeAmount]);
      set(birdProgram, 'uHazeRange', [config.haze.near, config.haze.far]);
      gl.bindVertexArray(birdVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, instanceData, 0, count * 7);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 9, count);
    }
    gl.bindVertexArray(null);
  };

  const reseed = (seed: number) => {
    rng = seed ? seeded(seed) : () => Math.random();
    const target = count || (settings ? settings.birds : 0);
    count = 0;
    for (let i = 0; i < target; i += 1) spawnBurst(i);
    count = target;
  };

  return {
    resize(w, h) {
      const nw = Math.max(1, Math.round(w));
      const nh = Math.max(1, Math.round(h));
      if (canvas.width !== nw || canvas.height !== nh) {
        canvas.width = nw;
        canvas.height = nh;
      }
      width = nw;
      height = nh;
    },
    setSettings(next) {
      const first = !settings;
      settings = next;
      if (first) reseed(next.seed);
      else setCount(next.birds);
    },
    setPointer(point) {
      pointer = point;
      if (point) pointerAt = performance.now();
    },
    step,
    draw,
    reseed,
    getState() {
      return {
        count,
        position: position.slice(0, count * 3),
        velocity: velocity.slice(0, count * 3),
        phase: phase.slice(0, count),
      };
    },
    setState(state) {
      count = Math.min(MAX, state.count);
      position.set(state.position.subarray(0, count * 3));
      velocity.set(state.velocity.subarray(0, count * 3));
      phase.set(state.phase.subarray(0, count));
    },
    dispose() {
      gl.deleteBuffer(skyBuffer);
      gl.deleteBuffer(shapeBuffer);
      gl.deleteBuffer(instanceBuffer);
      gl.deleteVertexArray(skyVao);
      gl.deleteVertexArray(birdVao);
      gl.deleteProgram(skyProgram);
      gl.deleteProgram(birdProgram);
    },
  };
}
