import { hexToRgb, type KomorebiSettings } from './settings';

/**
 * Komorebi: sunlight through leaves. Ported from the Komorebi Reader
 * homepage, with its fixed numbers turned into uniforms. Plain WebGL 1, one
 * triangle that covers the canvas. The tool and the exported snippet both
 * use these sources and staticUniforms(), so they draw the same light.
 */
export const VERTEX = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

export const FRAGMENT = `
precision highp float;
uniform float uTime;
uniform vec2 uRes;
uniform vec2 uPtr;
uniform float uZoom;
uniform vec2 uSeed;
uniform float uSize;
uniform float uSoft;
uniform float uFill;
uniform float uDepth;
uniform float uBright;
uniform float uPatch;
uniform float uWarp;
uniform float uWind;
uniform float uParallax;
uniform vec2 uBloomPos;
uniform float uBloomR;
uniform float uBloomK;
uniform float uGrain;
uniform vec3 uGround;
uniform vec3 uSun;

vec2 h2(vec2 p) {
  return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453);
}
float h1(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}
float vn(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = h1(i);
  float b = h1(i + vec2(1.0, 0.0));
  float c = h1(i + vec2(0.0, 1.0));
  float d = h1(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * vn(p);
    p = p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}
float spots(vec2 p, float t, float size, float soft, float fill) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float m = 0.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 o = vec2(float(x), float(y));
      vec2 h = h2(i + o);
      vec2 c = o + 0.5 + 0.32 * sin(t * (0.35 + 0.3 * h.y) + 6.2831 * h);
      vec2 d = f - c;
      d.x *= 1.0 + 0.35 * (h.x - 0.5);
      float on = step(1.0 - fill, fract(h.x * 7.13 + h.y * 3.7));
      float r = size * (0.7 + 0.6 * h.y);
      m = max(m, on * (1.0 - smoothstep(r - soft, r + soft, length(d))));
    }
  }
  return m;
}
void main() {
  // Pattern coordinates: one unit spans uZoom times the canvas's longer side,
  // from the bottom left, so portrait and landscape get the same size of light.
  float side = max(uRes.x, uRes.y);
  vec2 frag = gl_FragCoord.xy / side;
  vec2 uv = frag / uZoom + uSeed;
  float t = uTime;
  vec2 bd = (frag - uBloomPos * uRes / side) / uZoom;
  float bloom = 1.0 - smoothstep(0.0, max(uBloomR, 0.0001), length(bd * vec2(0.8, 1.0)));
  bloom *= bloom * uBloomK;
  float gust = 0.6 + 0.4 * sin(t * 0.11) * sin(t * 0.07 + 1.3);
  vec2 sway = vec2(sin(t * 0.45 + uv.y * 1.3), cos(t * 0.37 + uv.x * 1.1)) * 0.035 * gust * uWind;
  vec2 par = (uPtr - 0.5) * 0.04 * uParallax;
  vec2 warp = vec2(fbm(uv * 2.5 + t * 0.04), fbm(uv * 2.5 + 7.3 - t * 0.03)) * uWarp;
  float canopy = fbm(uv * 1.3 + vec2(t * 0.015, 0.0) + sway * 1.5);
  float gate = max(smoothstep(0.40, 0.64, canopy), min(bloom, 1.0) * 0.8);
  float nearS = spots((uv + warp + sway + par) * 10.0, t, 0.26 * uSize, 0.09 * uSoft, uFill);
  float farS = spots((uv + warp * 0.7 + sway * 0.6 + par * 0.4) * 5.5 + 3.1, t * 0.8, 0.30 * uSize, 0.2 * uSoft, uFill * 0.8);
  float pch = smoothstep(0.56, 0.70, fbm((uv + warp + sway) * 4.2 + 11.0));
  float l = gate * max(max(nearS * 0.95, farS * uDepth), pch * uPatch);
  l = max(l, bloom * max(nearS, max(farS * uDepth * 1.55, pch * uPatch * 0.93)));
  vec3 ground = uGround * (0.95 + 0.06 * canopy);
  vec3 col = mix(ground, uSun, clamp(l, 0.0, 1.0) * uBright);
  col = mix(col, uSun, clamp(bloom * 0.12, 0.0, 1.0));
  col += (h1(gl_FragCoord.xy + fract(t) * 91.0) - 0.5) * uGrain;
  gl_FragColor = vec4(col, 1.0);
}
`;

/** Uniforms that only change with the settings, by name. */
export function staticUniforms(s: KomorebiSettings): Record<string, number[]> {
  // A different, far-away part of the same endless pattern per seed.
  const seed = [((s.seed * 37.31) % 97) + s.seed * 0.013, ((s.seed * 53.17) % 89) + s.seed * 0.029];
  return {
    uZoom: [s.scale],
    uSeed: seed,
    uSize: [s.spotSize],
    uSoft: [s.softness],
    uFill: [s.density],
    uDepth: [s.depth],
    uBright: [s.brightness],
    uPatch: [s.patches],
    uWarp: [s.warp],
    uWind: [s.wind],
    uParallax: [s.parallax ? 1 : 0],
    uBloomPos: [s.bloomX, s.bloomY],
    uBloomR: [s.bloomRadius],
    uBloomK: [s.bloomStrength],
    uGrain: [s.grain],
    uGround: hexToRgb(s.ground),
    uSun: hexToRgb(s.sun),
  };
}

/** The clock starts here, so the first frame already looks settled. */
export const START_TIME = 20;
