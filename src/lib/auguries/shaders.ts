/**
 * Auguries shaders (WebGL2, GLSL ES 3.00). The sky is one full-screen
 * triangle that ray-casts the old theme's sky dome; the birds are one
 * instanced draw of a three-triangle bird. Ported from the site's former
 * three.js/WebGPU scene, itself after three.js's webgpu_compute_birds.
 */

/** Camera: 50° vertical field of view, 1000 units from the flock's centre. */
export const CAMERA = { fov: 50, z: 1000, near: 1, far: 5000 } as const;
/** Haze (linear fog in three.js terms): starts and is full at these depths. */
export const HAZE = { near: 700, far: 3000 } as const;

export const SKY_VERTEX = `#version 300 es
in vec2 aPos;
void main() {
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

/**
 * The sky dome: a sphere of radius 1200 around the flock, tilted 0.75 rad,
 * shaded bottom → horizon → top by height, then hazed by distance.
 */
export const SKY_FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uTan;
uniform float uCamZ;
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uBottom;
uniform vec3 uHaze;
uniform float uHazeAmount;
uniform vec2 uHazeRange;
out vec4 outColor;

void main() {
  vec2 ndc = gl_FragCoord.xy / uRes * 2.0 - 1.0;
  float aspect = uRes.x / uRes.y;
  vec3 dir = normalize(vec3(ndc.x * uTan * aspect, ndc.y * uTan, -1.0));
  vec3 cam = vec3(0.0, 0.0, uCamZ);
  float radius = 1200.0;
  float b = dot(cam, dir);
  float t = -b + sqrt(max(b * b - (dot(cam, cam) - radius * radius), 0.0));
  vec3 p = (cam + dir * t) / radius;
  float tilt = 0.75;
  float y = -sin(tilt) * p.x + cos(tilt) * p.y;
  vec3 color = mix(
    mix(uBottom, uHorizon, clamp(y * 0.95 + 0.45, 0.0, 1.0)),
    uTop,
    clamp(y * 1.2 - 0.1, 0.0, 1.0)
  );
  float depth = t * -dir.z;
  float haze = clamp(smoothstep(uHazeRange.x, uHazeRange.y, depth) * uHazeAmount, 0.0, 1.0);
  outColor = vec4(mix(color, uHaze, haze), 1.0);
}
`;

/**
 * One bird: nine vertices (body and two wings). Vertices 4 and 7 are the wing
 * tips; they move with the bird's phase. The bird turns to face its velocity.
 */
export const BIRD_VERTEX = `#version 300 es
in vec3 aVert;
in vec3 aPos;
in vec3 aVel;
in float aPhase;
uniform mat4 uProj;
uniform float uCamZ;
uniform float uSize;
out float vDepth;

void main() {
  vec3 p = aVert * uSize;
  if (gl_VertexID == 4 || gl_VertexID == 7) p.y = sin(aPhase) * 5.0 * uSize;
  p = vec3(p.z, p.y, -p.x);
  vec3 v = aVel;
  if (dot(v, v) < 1e-8) v = vec3(1.0, 0.0, 0.0);
  v = normalize(v);
  v.z *= -1.0;
  float xz = max(length(v.xz), 1e-4);
  float cosry = v.x / xz;
  float sinry = v.z / xz;
  float cosrz = sqrt(max(1.0 - v.y * v.y, 0.0));
  float sinrz = v.y;
  mat3 maty = mat3(cosry, 0.0, -sinry, 0.0, 1.0, 0.0, sinry, 0.0, cosry);
  mat3 matz = mat3(cosrz, sinrz, 0.0, -sinrz, cosrz, 0.0, 0.0, 0.0, 1.0);
  vec3 world = maty * matz * p + aPos;
  vec4 view = vec4(world.x, world.y, world.z - uCamZ, 1.0);
  vDepth = -view.z;
  gl_Position = uProj * view;
}
`;

export const BIRD_FRAGMENT = `#version 300 es
precision highp float;
uniform vec3 uBird;
uniform vec3 uHaze;
uniform float uHazeAmount;
uniform vec2 uHazeRange;
in float vDepth;
out vec4 outColor;

void main() {
  float haze = clamp(smoothstep(uHazeRange.x, uHazeRange.y, vDepth) * uHazeAmount, 0.0, 1.0);
  outColor = vec4(mix(uBird, uHaze, haze), 1.0);
}
`;

export const SHADERS = {
  skyVertex: SKY_VERTEX,
  skyFragment: SKY_FRAGMENT,
  birdVertex: BIRD_VERTEX,
  birdFragment: BIRD_FRAGMENT,
};
export type AuguriesShaders = typeof SHADERS;
