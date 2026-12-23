// GLSL shared by every material. See material.js for how the hooks fit in.
export const COMMON = /* glsl */`
precision highp float;
precision highp int;
#define PI 3.141592653589793
uniform float uTime, uBeat, uChaos, uNight, uWet, uWind, uGrain, uFlash;
uniform vec3 uSunDir, uKeyDir, uSunCol, uLight, uShade, uSkyTop, uSkyMid, uSkyLow, uInk, uLamp;
uniform float uFogNear, uFogDen, uRim, uSunSize, uSunGlow;
uniform vec2 uBend;            // x: sideways curl, y: how fast the street falls away
uniform float uTwist;
uniform vec2 uSunFlat;         // planar shadow offset per metre of height (x, z)
uniform sampler2D uSwatch;

float h11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float h13(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec2  h22(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h12(i), h12(i+vec2(1,0)), f.x), mix(h12(i+vec2(0,1)), h12(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for(int i=0;i<4;i++){ s += a*vnoise(p); p = p*2.03 + 17.7; a *= .5; } return s; }

// Swatch sheet: 16 rows of 16 colours. row = slot, column chosen by a 0..1 seed.
vec3 swatch(float row, float seed){ return texelFetch(uSwatch, ivec2(int(floor(fract(seed)*16.)), int(row)), 0).rgb; }

// Colour of the air in a direction. Sky and fog share it, so far things dissolve into the sky behind them.
vec3 airColor(vec3 d){
  float e = d.y;
  vec3 c = mix(uSkyLow, uSkyMid, smoothstep(-.02, .22, e));
  c = mix(c, uSkyTop, smoothstep(.16, .78, e));
  float s = max(dot(d, uSunDir), 0.);
  c += uSunCol * uSunGlow * (pow(s, 9.) * .10 + pow(s, 60.) * .30);
  return c;
}
`;

// Vertex-stage bend, in world space: the street curls and falls away ahead of the runner.
export const BEND = /* glsl */`
vec3 bend(vec3 w){
  float d = max(0., -w.z - 4.);
  float q = d * d;
  float a = uTwist * q;
  float c = cos(a), s = sin(a);
  w.xy = mat2(c, s, -s, c) * w.xy;
  w.x += uBend.x * q;
  w.y -= uBend.y * q;
  return w;
}
`;
