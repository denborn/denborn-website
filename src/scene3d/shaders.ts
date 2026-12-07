/**
 * The 2.5D scene's shaders, Denborn's own (the MegaKit previews' look comes from the kit's paid version's shader, which
 * is not in the Standard kit, decision 513): a soft banded light with a rim and leaves lit through, wind, a painted sky,
 * a painted floor with its battle circles (decision 516), wind lines, light shafts, the weathers' particles (decision 514)
 * and a colour grade. GLSL in strings, read by renderer.ts.
 */

export const NOISE = /* glsl */ `
float mkHash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float mkNoise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(mkHash(i), mkHash(i + vec2(1.0, 0.0)), u.x), mix(mkHash(i + vec2(0.0, 1.0)), mkHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float mkFbm(vec2 p) { float s = 0.0; float a = 0.5; for (int i = 0; i < 4; i++) { s += a * mkNoise(p); p = p * 2.03 + vec2(17.1, 9.2); a *= 0.5; } return s; }
/** Near 0 on a cell's edge: the floor's cracks. */
float mkCracks(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); float d1 = 8.0; float d2 = 8.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y)); vec2 o = vec2(mkHash(i + g), mkHash(i + g + 19.7));
    vec2 r = g + o - f; float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
  }
  return sqrt(d2) - sqrt(d1);
}
`

export const WIND = /* glsl */ `
uniform float uTime; uniform float uWind; uniform vec2 uWindDir;
/** w: (height from the model's foot 0 to 1, phase, sway at the top in world units, flutter). */
vec3 mkWind(vec3 world, vec4 w) {
  float h = w.x * w.x;
  float travel = dot(world.xz, uWindDir) * 0.12;
  float gust = 0.55 + 0.45 * sin(uTime * 0.6 - travel * 0.5 + w.y * 0.2);
  float sway = (0.5 + 0.5 * sin(uTime * 1.9 - travel + w.y)) * gust + 0.25 * sin(uTime * 3.1 + w.y * 1.7);
  vec3 o = vec3(uWindDir.x, 0.0, uWindDir.y) * (sway * w.z * uWind * h);
  o.y -= 0.3 * length(o) * h;
  o += w.w * min(uWind, 1.5) * 0.045 * vec3(sin(uTime * 7.0 + world.y * 3.0 + w.y), sin(uTime * 8.3 + world.x * 3.0), sin(uTime * 6.1 + world.z * 3.0));
  return o;
}
`

/** three's Lambert direct light, made soft: wrapped round the dark side and gently banded. */
export const LIGHT = /* glsl */ `
varying vec3 vViewPosition;
struct LambertMaterial { vec3 diffuseColor; float specularStrength; };
uniform float uWrap; uniform float uBands;
float mkLight(float ndl) {
  float w = clamp((ndl + uWrap) / (1.0 + uWrap), 0.0, 1.0);
  float x = w * 3.0;
  float banded = (floor(x) + smoothstep(0.25, 0.75, fract(x))) / 3.0;
  return mix(w, banded, uBands);
}
void RE_Direct_Lambert(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight) {
  vec3 irradiance = mkLight(dot(geometryNormal, directLight.direction)) * directLight.color;
  reflectedLight.directDiffuse += irradiance * BRDF_Lambert(material.diffuseColor);
}
void RE_IndirectDiffuse_Lambert(const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight) {
  reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert(material.diffuseColor);
}
#define RE_Direct RE_Direct_Lambert
#define RE_IndirectDiffuse RE_IndirectDiffuse_Lambert
`

/** The floor's colours, painted from where a point is: grass, dry patches, dirt with cracks, or sand with ripples. */
export const GROUND = /* glsl */ `
uniform vec3 uGrassA; uniform vec3 uGrassB; uniform vec3 uGrassDry; uniform vec3 uDirt; uniform vec3 uDirtDark;
uniform vec2 uPath[8]; uniform int uPathCount; uniform float uPathWidth; uniform float uClearing; uniform float uSand;
float mkSegment(vec2 p, vec2 a, vec2 b) { vec2 ab = b - a; float t = clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0); return length(p - a - ab * t); }
float mkDirt(vec2 p) {
  float d = min(length(p - uClear[0]), length(p - uClear[1])) - uClearing;
  if (uPathWidth > 0.0) for (int i = 0; i < 7; i++) { if (i + 1 >= uPathCount) break; d = min(d, mkSegment(p, uPath[i], uPath[i + 1]) - uPathWidth); }
  return d;
}
/** 1 on a battle circle, 0 off it, the edge kept one pixel wide at any distance (decision 516). */
float mkOnBase(vec2 p) {
  float r = mkBaseDistance(p);
  float w = max(0.02, fwidth(r));
  return 1.0 - smoothstep(uBaseRadius - w, uBaseRadius + w, r);
}
vec3 mkGround(vec2 p) {
  float n1 = mkFbm(p * 0.045);
  float n2 = mkFbm(p * 0.19 + 7.3);
  float n3 = mkNoise(p * 1.4);
  vec3 field = mix(uGrassA, uGrassB, smoothstep(0.32, 0.68, n1));
  field = mix(field, uGrassDry, smoothstep(0.6, 0.8, n2) * 0.75);
  if (uSand > 0.5) {
    float ripple = sin(dot(p, vec2(0.85, 0.5)) * 2.4 + n2 * 7.0);
    field *= 0.94 + 0.06 * ripple;
  }
  field *= 0.93 + 0.14 * n3;
  float crack = smoothstep(0.0, 0.05, mkCracks(p * 1.3));
  vec3 dirt = mix(uDirtDark, uDirt, 0.5 + 0.5 * n2);
  dirt = mix(dirt * 0.88, dirt, crack) * (0.95 + 0.1 * n3);
  float d = mkDirt(p) + (n2 - 0.5) * 1.8 + (mkNoise(p * 3.1) - 0.5) * 0.7;
  vec3 c = mix(field, dirt, 1.0 - smoothstep(-0.1, 0.18, d));
  // The battle circle: levelled earth, few cracks, a dark rim (decision 516).
  float r = mkBaseDistance(p);
  float w = max(0.02, fwidth(r));
  vec3 level = mix(uDirtDark, uDirt, 0.75 + 0.25 * n2) * 1.06 * mix(0.94, 1.0, crack);
  float rim = smoothstep(uBaseRadius - 0.34 - w, uBaseRadius - 0.34 + w, r);
  level = mix(level, level * 0.72, rim);
  return mix(c, level, mkOnBase(p));
}
`

export const SKY_VS = /* glsl */ `
varying vec3 vDir;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vDir = world.xyz - cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * world;
  gl_Position.z = gl_Position.w * 0.99999;
}`
export const SKY_FS = /* glsl */ `
uniform vec3 uZenith; uniform vec3 uHorizon; uniform vec3 uSunDir; uniform vec3 uSunColor; uniform vec3 uCloudLight; uniform vec3 uCloudShade;
uniform float uSkyTime; uniform float uCover; uniform float uCirrus;
varying vec3 vDir;
${NOISE}
void main() {
  vec3 d = normalize(vDir);
  float e = d.y;
  vec3 c = mix(uHorizon, uZenith, smoothstep(0.0, 0.5, e));
  float s = max(dot(d, uSunDir), 0.0);
  c += uSunColor * (pow(s, 8.0) * 0.3 + pow(s, 400.0) * 4.0);
  if (e > 0.0) {
    vec2 uv = d.xz / (e + 0.1);
    vec2 q = uv * 0.9 + vec2(uSkyTime * 0.012, uSkyTime * 0.004);
    float n = mkFbm(q);
    float cover = smoothstep(1.0 - uCover * 0.7, 1.12 - uCover * 0.7, n + 0.25);
    float lit = smoothstep(-0.04, 0.08, mkFbm(q + vec2(0.05, 0.08)) - n);
    vec3 cloud = mix(uCloudLight, uCloudShade, lit * 0.8);
    float fade = smoothstep(0.0, 0.06, e);
    c = mix(c, cloud, cover * fade);
    float streak = mkFbm(vec2(uv.x * 0.5 + uv.y * 0.35, (uv.y - uv.x * 0.45) * 5.0) + uSkyTime * 0.004);
    c = mix(c, uCloudLight, smoothstep(0.58, 0.78, streak) * uCirrus * fade * 0.55);
  }
  gl_FragColor = vec4(c, 1.0);
}`

/** Light shafts: long soft beams along the sun's direction, each turned to face the camera about its own length. */
export const SHAFT_VS = /* glsl */ `
attribute vec4 aShaft; attribute vec2 aCorner; attribute float aSeed;
uniform vec3 uSunDir; uniform float uShaftTime;
varying vec2 vCorner; varying float vFlicker;
void main() {
  vec3 foot = vec3(aShaft.x, 0.0, aShaft.y);
  vec3 middle = foot + uSunDir * aShaft.z * 0.5;
  vec3 side = normalize(cross(uSunDir, normalize(cameraPosition - middle)));
  vec3 p = foot + uSunDir * aCorner.x * aShaft.z + side * aCorner.y * aShaft.w;
  vCorner = aCorner;
  vFlicker = 0.55 + 0.45 * sin(uShaftTime * 0.35 + aSeed * 6.2832);
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.0);
}`
export const SHAFT_FS = /* glsl */ `
uniform vec3 uShaftColor; uniform float uShaftStrength;
varying vec2 vCorner; varying float vFlicker;
void main() {
  // Brightest just above the floor, fading out well before the beam leaves the screen's top.
  float a = (1.0 - vCorner.y * vCorner.y) * smoothstep(0.0, 0.06, vCorner.x) * (1.0 - smoothstep(0.12, 0.6, vCorner.x)) * vFlicker * uShaftStrength;
  gl_FragColor = vec4(uShaftColor * a, a);
}`

/** Wind lines: thin white ribbons that run with the wind, now and then curling once, then fade. */
export const LINE_VS = /* glsl */ `
attribute vec3 aLine;
uniform float uLineTime; uniform float uLineCount; uniform vec2 uWindDir; uniform float uLineSpeed;
varying float vAlpha;
float h1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
void main() {
  float i = aLine.x; float t = aLine.y; float side = aLine.z;
  if (i >= uLineCount) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vAlpha = 0.0; return; }
  float period = (3.0 + 3.5 * h1(i + 1.0)) / uLineSpeed;
  float phase = h1(i + 7.0) * period;
  float cycle = floor((uLineTime + phase) / period);
  float p = fract((uLineTime + phase) / period);
  float seed = i * 13.1 + cycle * 7.7;
  vec3 origin = vec3(mix(-40.0, 6.0, h1(seed + 1.0)), mix(1.0, 6.5, h1(seed + 2.0)), mix(-52.0, 4.0, h1(seed + 3.0)));
  float len = 10.0 + 12.0 * h1(seed + 4.0);
  vec3 dir = normalize(vec3(uWindDir.x, 0.0, uWindDir.y));
  vec3 lateral = vec3(-dir.z, 0.0, dir.x);
  float head = p * 1.45; float tail = head - 0.45;
  float u = mix(tail, head, t);
  vec3 pos = origin + dir * (u * len) + vec3(0.0, sin(u * 4.0 + seed) * 0.35, 0.0) + lateral * sin(u * 2.3 + seed * 0.5) * 0.8;
  if (h1(seed + 5.0) > 0.6) {
    float c = clamp((u - 0.45) / 0.2, 0.0, 1.0);
    float a = 6.2832 * c; float r = 0.55 + 0.35 * h1(seed + 6.0);
    pos += dir * (-r * sin(a)) + vec3(0.0, r * (1.0 - cos(a)), 0.0);
  }
  vAlpha = smoothstep(0.0, 0.2, t) * (1.0 - smoothstep(0.75, 1.0, t)) * smoothstep(0.0, 0.12, p) * (1.0 - smoothstep(0.8, 1.0, p)) * step(0.0, u);
  vec4 view = viewMatrix * modelMatrix * vec4(pos, 1.0);
  view.y += side * 0.0016 * -view.z;
  gl_Position = projectionMatrix * view;
}`
export const LINE_FS = /* glsl */ `
uniform float uLineAlpha; varying float vAlpha;
void main() { float a = vAlpha * uLineAlpha; gl_FragColor = vec4(vec3(a), a); }`

/**
 * The weathers' particles, drawn after the Pokémon so that rain falls in front of them too, hidden only by the 3D world
 * in front of them (a proposal: how the games place a weather against the Pokémon is not read yet). kind: 0 rain
 * (streaks), 1 hail (pellets that bounce), 2 snow (drifting flakes), 3 sand (blowing grains), 4 leaves (tumbling bits).
 */
export const WEATHER_VS = /* glsl */ `
precision highp float;
attribute vec2 corner; attribute vec4 seed;
uniform mat4 viewProjection; uniform vec2 viewport; uniform float time; uniform float kind;
uniform vec3 boxMin; uniform vec3 boxSize; uniform vec2 windDir; uniform float speed; uniform float drift; uniform float size; uniform float streak;
uniform vec3 colourA; uniform vec3 colourB;
varying vec2 vCorner; varying float vAlpha; varying vec3 vColour;
void main() {
  float sp = speed * (0.75 + 0.5 * seed.w);
  vec3 wind = vec3(windDir.x, 0.0, windDir.y);
  vec3 vel = wind * drift + vec3(0.0, -sp, 0.0);
  if (kind > 2.5) vel = wind * sp + vec3(0.0, -0.6 + 1.2 * sin(time * 2.0 + seed.w * 40.0), 0.0) + vec3(-wind.z, 0.0, wind.x) * sin(time * 1.3 + seed.x * 30.0) * 2.0;
  vec3 p = boxMin + seed.xyz * boxSize + vel * time;
  if (kind > 1.5 && kind < 2.5) p += vec3(sin(time * 1.1 + seed.w * 50.0), 0.0, cos(time * 0.9 + seed.y * 40.0)) * 0.6;
  p = boxMin + mod(p - boxMin, boxSize);
  vAlpha = 1.0;
  bool isRound = kind > 0.5;
  if (kind > 0.5 && kind < 1.5) {
    // Hail: falls from the box's top, strikes the floor and bounces once, low, then is gone.
    float top = boxMin.y + boxSize.y * (0.55 + 0.45 * seed.y);
    float fall = (top - 0.15) / sp;
    float cycle = fall + 0.45 + seed.z * 0.6;
    float t = mod(time + seed.w * 9.0, cycle);
    p.y = top - sp * t;
    vel = vec3(0.0, -sp, 0.0);
    if (t > fall) {
      float b = (t - fall) / 0.45;
      p.y = b < 1.0 ? 0.15 + 1.6 * b * (1.0 - b) * (0.4 + 0.6 * seed.x) : -50.0;
      p.xz += (wind.xz * 0.6 + (seed.xy - 0.5)) * b;
      vel = vec3(0.0);
    }
  }
  vec4 a = viewProjection * vec4(p, 1.0);
  vec4 b = viewProjection * vec4(p - vel * streak, 1.0);
  if (a.w < 1.0 || b.w < 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec2 sa = a.xy / a.w; vec2 sb = b.xy / b.w;
  vec2 pixel = 2.0 / viewport;
  vec2 offset;
  if (isRound) {
    float px = size * clamp(24.0 / a.w, 0.7, 2.2);
    offset = (corner * 2.0 - 1.0) * px * 0.5 * pixel;
    sb = sa;
  } else {
    vec2 d = (sa - sb) / pixel; float l = length(d);
    vec2 along = l > 0.001 ? d / l : vec2(0.0, 1.0);
    vec2 across = vec2(-along.y, along.x);
    offset = across * (corner.y * 2.0 - 1.0) * size * 0.5 * pixel;
    sa = mix(sb, sa, corner.x);
  }
  vCorner = corner * 2.0 - 1.0;
  vColour = mix(colourA, colourB, seed.y);
  gl_Position = vec4((sa + offset) * a.w, a.z, a.w);
}`
export const WEATHER_FS = /* glsl */ `
precision highp float;
uniform sampler2D worldDepth; uniform vec2 viewport; uniform float kind; uniform float opacity;
varying vec2 vCorner; varying float vAlpha; varying vec3 vColour;
void main() {
  if (gl_FragCoord.z > texture2D(worldDepth, gl_FragCoord.xy / viewport).r) discard;
  float a = opacity * vAlpha;
  if (kind > 0.5) a *= 1.0 - smoothstep(0.55, 1.0, length(vCorner));
  else a *= 0.35 + 0.65 * (vCorner.x * 0.5 + 0.5);
  if (a <= 0.004) discard;
  gl_FragColor = vec4(vColour * a, a);
}`

export const GRADE_FS = /* glsl */ `
uniform sampler2D tDiffuse; uniform float uSaturation; uniform float uContrast; uniform vec3 uTint; uniform float uVignette;
varying vec2 vUv;
void main() {
  vec4 t = texture2D(tDiffuse, vUv);
  vec3 c = t.rgb * uTint;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = max(mix(vec3(l), c, uSaturation), 0.0);
  c = pow(c / 0.18, vec3(uContrast)) * 0.18;
  c *= mix(1.0, smoothstep(0.95, 0.35, length(vUv - 0.5)), uVignette);
  gl_FragColor = vec4(c, t.a);
}`
/** Trick Room (decision 518): the world's colours turned to their negative, as far as `uNegative` goes. */
export const NEGATIVE_FS = /* glsl */ `
uniform sampler2D tDiffuse; uniform float uNegative;
varying vec2 vUv;
void main() { vec4 t = texture2D(tDiffuse, vUv); gl_FragColor = vec4(mix(t.rgb, 1.0 - t.rgb, uNegative), t.a); }`

export const GRADE_VS = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`

/** The water's colour: shallow to deep, the waves' light, the foam where it meets the shore (`renderer.ts`, a place's water). */
export const WATER_PARS = /* glsl */ `
uniform float uTime; uniform vec3 uShallow; uniform vec3 uDeep; uniform vec3 uFoam;
varying float vDepth; varying vec2 vWater;
${NOISE}`
export const WATER_COLOUR = /* glsl */ `
float waves = mkFbm(vWater * 0.12 + vec2(uTime * 0.05, uTime * 0.03)) - mkFbm(vWater * 0.2 - vec2(uTime * 0.04, 0.0));
vec3 water = mix(uShallow, uDeep, smoothstep(0.0, 3.5, vDepth)) * (1.0 + 0.25 * waves);
float edge = 0.25 + 0.18 * sin(uTime * 1.1 + vWater.x * 0.15 + vWater.y * 0.05);
float foam = (1.0 - smoothstep(edge * 0.4, edge, vDepth)) * step(0.0, vDepth);
diffuseColor.rgb = mix(water, uFoam, foam);
diffuseColor.a = smoothstep(0.0, 0.05, vDepth) * mix(0.75, 0.95, smoothstep(0.0, 3.0, vDepth));`
