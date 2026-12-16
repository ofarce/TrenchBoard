'use strict';
// ===== Post-traitement : occlusion ambiante (SSAO), halo lumineux (bloom), brume basse volumétrique, étalonnage, FXAA =====
// La scène est rendue dans une cible demi-flottante (linéaire) avec sa profondeur ; tout le reste se fait en passes plein écran.
// Modes : 'full' (tout), 'light' (sans SSAO), 'off' (rendu direct). Le choix de l'utilisateur est mémorisé et jamais modifié automatiquement.
const FX = {mode:'full', active:false, ready:false, w:0, h:0, frames:0, acc:0, last:0, T:{}, cur:null};
AM.lin = {value:0};   // 1 quand le post-traitement encode lui-même en sRGB : les ShaderMaterial « bruts » (ciel, contours, fumée) doivent alors sortir du linéaire

// Étalonnage par ambiance : saturation, contraste, teinte, vignette, intensité du halo, densité de la brume (par unité de hauteur ~0,7)
const GRADES = {
  standard:{sat:1.06, con:1.07, tint:[1.0, .985, .95], vig:.3, bloom:.55, mist:.035, mistCol:[.62, .6, .55]},
  jour:{sat:1.1, con:1.06, tint:[1.02, 1.0, .96], vig:.22, bloom:.4, mist:.025, mistCol:[.8, .82, .82]},
  crepuscule:{sat:1.08, con:1.1, tint:[1.06, .96, .9], vig:.34, bloom:.7, mist:.06, mistCol:[.7, .52, .48]},
  nuit:{sat:.92, con:1.12, tint:[.9, .97, 1.1], vig:.42, bloom:.8, mist:.085, mistCol:[.22, .27, .38]},
  orage:{sat:.78, con:1.12, tint:[.92, .98, 1.06], vig:.4, bloom:.6, mist:.075, mistCol:[.34, .4, .46]},
  table:{sat:1.16, con:1.02, tint:[1.02, 1.0, .97], vig:.1, bloom:.3, mist:0, mistCol:[.8, .78, .74]},
  cendres:{sat:.96, con:1.1, tint:[1.08, .94, .86], vig:.38, bloom:.75, mist:.1, mistCol:[.5, .36, .3]}
};
const FX_VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const FX_AO_FS = `
varying vec2 vUv; uniform sampler2D tDepth; uniform vec2 uPx; uniform float uNear, uFar, uScale, uRad, uStr;
float lin(vec2 uv){ float d = texture2D(tDepth, uv).x; return uNear * uFar / (uFar - d * (uFar - uNear)); }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
void main(){
  float d0 = texture2D(tDepth, vUv).x; if(d0 > .9998){ gl_FragColor = vec4(1.); return; }
  float z = lin(vUv);
  float zx1 = lin(vUv + vec2(uPx.x, 0.)), zx0 = lin(vUv - vec2(uPx.x, 0.)), zy1 = lin(vUv + vec2(0., uPx.y)), zy0 = lin(vUv - vec2(0., uPx.y));
  float dzx = abs(zx1 - z) < abs(z - zx0) ? zx1 - z : z - zx0, dzy = abs(zy1 - z) < abs(z - zy0) ? zy1 - z : z - zy0;   // plan local : évite l'ombrage parasite des pentes
  float R = clamp(uRad * uScale / z, 3., 56.); float ang0 = ign(gl_FragCoord.xy) * 6.2831; float occ = 0.;
  for(int i = 0; i < 12; i++){
    float a = ang0 + float(i) * 2.39996; float r = (float(i) + .5) / 12.; vec2 off = vec2(cos(a), sin(a)) * r * R;
    float s = lin(vUv + off * uPx); float expect = z + dzx * off.x + dzy * off.y; float diff = expect - s;
    occ += smoothstep(.04, .3, diff) * (1. - smoothstep(uRad, uRad * 2.4, diff));
  }
  gl_FragColor = vec4(vec3(clamp(1. - occ / 12. * uStr, 0., 1.)), 1.);
}`;
const FX_BRIGHT_FS = 'varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uPx; uniform float uThr; vec3 br(vec3 c){ float l = max(c.r, max(c.g, c.b)); return c * smoothstep(uThr, uThr + .45, l); } void main(){ vec3 s = br(texture2D(tSrc, vUv + uPx * vec2(-1., -1.)).rgb) + br(texture2D(tSrc, vUv + uPx * vec2(1., -1.)).rgb) + br(texture2D(tSrc, vUv + uPx * vec2(-1., 1.)).rgb) + br(texture2D(tSrc, vUv + uPx * vec2(1., 1.)).rgb); gl_FragColor = vec4(min(s * .25, vec3(6.)), 1.); }';
const FX_DOWN_FS = 'varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uPx; void main(){ vec3 s = texture2D(tSrc, vUv + uPx * vec2(-1., -1.)).rgb + texture2D(tSrc, vUv + uPx * vec2(1., -1.)).rgb + texture2D(tSrc, vUv + uPx * vec2(-1., 1.)).rgb + texture2D(tSrc, vUv + uPx * vec2(1., 1.)).rgb; gl_FragColor = vec4(s * .25, 1.); }';
const FX_BLUR_FS = 'varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uDir; void main(){ vec3 s = texture2D(tSrc, vUv).rgb * .2270; s += (texture2D(tSrc, vUv + uDir * 1.3846).rgb + texture2D(tSrc, vUv - uDir * 1.3846).rgb) * .3162; s += (texture2D(tSrc, vUv + uDir * 3.2308).rgb + texture2D(tSrc, vUv - uDir * 3.2308).rgb) * .0703; gl_FragColor = vec4(s, 1.); }';
const FX_FINAL_FS = `
varying vec2 vUv;
uniform sampler2D tScene, tDepth, tAO, tB, tC; uniform vec2 uPx, uAoPx; uniform float uAO, uBloom, uSat, uCon, uVig, uMist, uT, uAspect, uFlash; uniform vec3 uTint, uMistCol, uCam; uniform mat4 uInvProj, uCamWorld;
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float nz(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
float fbm(vec2 p){ return .55 * nz(p) + .3 * nz(p * 2.1 + 7.3) + .15 * nz(p * 4.3 + 2.9); }
vec3 S(vec2 uv){ return texture2D(tScene, uv).rgb; }
float L(vec3 c){ return sqrt(dot(c, vec3(.299, .587, .114))); }
vec3 fxaa(vec2 uv){
  vec3 m = S(uv); float lM = L(m), lNW = L(S(uv + uPx * vec2(-1., -1.))), lNE = L(S(uv + uPx * vec2(1., -1.))), lSW = L(S(uv + uPx * vec2(-1., 1.))), lSE = L(S(uv + uPx * vec2(1., 1.)));
  float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE))), lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
  if(lMax - lMin < max(.04, lMax * .12)) return m;
  vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), (lNW + lSW) - (lNE + lSE));
  float rcp = 1. / (min(abs(dir.x), abs(dir.y)) + max((lNW + lNE + lSW + lSE) * .03125, .0078)); dir = clamp(dir * rcp, vec2(-6.), vec2(6.)) * uPx;
  vec3 a = .5 * (S(uv + dir * (1. / 3. - .5)) + S(uv + dir * (2. / 3. - .5))), b = a * .5 + .25 * (S(uv + dir * -.5) + S(uv + dir * .5));
  float lB = L(b); return (lB < lMin || lB > lMax) ? a : b;
}
void main(){
  vec3 col = fxaa(vUv);
  if(uAO > 0.){ float ao = (texture2D(tAO, vUv).r * 2. + texture2D(tAO, vUv + vec2(uAoPx.x, 0.)).r + texture2D(tAO, vUv - vec2(uAoPx.x, 0.)).r + texture2D(tAO, vUv + vec2(0., uAoPx.y)).r + texture2D(tAO, vUv - vec2(0., uAoPx.y)).r) / 6.; col *= mix(1., ao, uAO); }
  float d = texture2D(tDepth, vUv).x;
  if(uMist > 0. && d < .9998){   // brume basse : brouillard exponentiel en hauteur, intégré le long du rayon, modulé par un bruit qui dérive
    vec4 v = uInvProj * vec4(vec3(vUv, d) * 2. - 1., 1.); v /= v.w; vec3 wp = (uCamWorld * v).xyz; vec3 ray = wp - uCam; float len = length(ray); vec3 dr = ray / len; const float K = .7;
    float dy = dr.y * len; float tau = uMist * exp(-K * uCam.y) * (abs(dr.y) < .002 ? len : (1. - exp(-K * dy)) / (K * dr.y));
    tau = max(tau, 0.) * (.3 + 1.4 * fbm(wp.xz * .09 + vec2(uT * .02, uT * .013)));
    col = mix(col, uMistCol * (1. + uFlash * 3.), 1. - exp(-min(tau, 6.)));
  }
  col += (texture2D(tB, vUv).rgb * .7 + texture2D(tC, vUv).rgb * .6) * uBloom;
  vec3 c = pow(max(col, 0.), vec3(1. / 2.2));
  float lum = dot(c, vec3(.299, .587, .114)); c = mix(vec3(lum), c, uSat); c = (c - .5) * uCon + .5; c *= uTint;
  vec2 q = (vUv - .5) * vec2(uAspect, 1.); c *= 1. - uVig * smoothstep(.3, .95, length(q) * 1.15);
  gl_FragColor = vec4(c, 1.);
}`;

function fxSupported(){ const r = R3.renderer, gl = r.getContext(); return !!(r.capabilities.isWebGL2 && (r.extensions.has('EXT_color_buffer_float') || r.extensions.has('EXT_color_buffer_half_float'))); }
function fxInit(){
  const half = fxSupported(); if(!half){ FX.ready = false; return; }
  FX.quadScene = new THREE.Scene(); FX.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); FX.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial()); FX.quad.frustumCulled = false; FX.quadScene.add(FX.quad);
  const mk = (fs, uniforms) => new THREE.ShaderMaterial({vertexShader:FX_VS, fragmentShader:fs, uniforms, depthTest:false, depthWrite:false});
  const V2 = () => ({value:new THREE.Vector2()});
  FX.mAO = mk(FX_AO_FS, {tDepth:{value:null}, uPx:V2(), uNear:{value:.5}, uFar:{value:400}, uScale:{value:1000}, uRad:{value:1.1}, uStr:{value:1.15}});
  FX.mBright = mk(FX_BRIGHT_FS, {tSrc:{value:null}, uPx:V2(), uThr:{value:.9}});
  FX.mDown = mk(FX_DOWN_FS, {tSrc:{value:null}, uPx:V2()});
  FX.mBlur = mk(FX_BLUR_FS, {tSrc:{value:null}, uDir:V2()});
  FX.mFinal = mk(FX_FINAL_FS, {tScene:{value:null}, tDepth:{value:null}, tAO:{value:null}, tB:{value:null}, tC:{value:null}, uPx:V2(), uAoPx:V2(), uAO:{value:1}, uBloom:{value:.6}, uSat:{value:1}, uCon:{value:1}, uVig:{value:.3}, uMist:{value:.05}, uT:{value:0}, uAspect:{value:1.6}, uFlash:{value:0}, uTint:{value:new THREE.Vector3(1, 1, 1)}, uMistCol:{value:new THREE.Vector3(.6, .6, .6)}, uCam:{value:new THREE.Vector3()}, uInvProj:{value:new THREE.Matrix4()}, uCamWorld:{value:new THREE.Matrix4()}});
  FX.T = {sat:1, con:1, vig:.3, bloom:.5, mist:.05, tint:new THREE.Vector3(1, 1, 1), mistCol:new THREE.Vector3(.6, .6, .6)};
  FX.ready = true; let m = 'full'; try { m = localStorage.getItem('tc_fx') || 'full'; } catch(e) {} FX.mode = ['full', 'light', 'off'].includes(m) ? m : 'full';
  const sel = document.getElementById('fxsel'); if(sel) sel.value = FX.mode;
}
function fxTargets(w, h){
  if(FX.w === w && FX.h === h && FX.rtS) return;
  for(const k of ['rtS', 'rtAO', 'rtB0', 'rtB1', 'rtC0', 'rtC1']) if(FX[k]) FX[k].dispose();
  const opt = (type, extra) => Object.assign({minFilter:THREE.LinearFilter, magFilter:THREE.LinearFilter, format:THREE.RGBAFormat, type, depthBuffer:false, stencilBuffer:false}, extra || {});
  const dt = new THREE.DepthTexture(w, h); dt.type = THREE.UnsignedIntType; dt.format = THREE.DepthFormat; dt.minFilter = dt.magFilter = THREE.NearestFilter;
  FX.rtS = new THREE.WebGLRenderTarget(w, h, opt(THREE.HalfFloatType, {depthBuffer:true, depthTexture:dt}));
  FX.rtAO = new THREE.WebGLRenderTarget(Math.max(2, w >> 1), Math.max(2, h >> 1), opt(THREE.UnsignedByteType));
  const w4 = Math.max(2, w >> 2), h4 = Math.max(2, h >> 2), w8 = Math.max(2, w >> 3), h8 = Math.max(2, h >> 3);
  FX.rtB0 = new THREE.WebGLRenderTarget(w4, h4, opt(THREE.HalfFloatType)); FX.rtB1 = new THREE.WebGLRenderTarget(w4, h4, opt(THREE.HalfFloatType));
  FX.rtC0 = new THREE.WebGLRenderTarget(w8, h8, opt(THREE.HalfFloatType)); FX.rtC1 = new THREE.WebGLRenderTarget(w8, h8, opt(THREE.HalfFloatType));
  FX.w = w; FX.h = h;
}
function fxPass(mat, target){ FX.quad.material = mat; R3.renderer.setRenderTarget(target); R3.renderer.render(FX.quadScene, FX.quadCam); }
function setFx(mode){
  FX.mode = mode; try { localStorage.setItem('tc_fx', mode); } catch(e) {} FX.cur = null; FX.acc = 0; FX.frames = 0;
  const sel = document.getElementById('fxsel'); if(sel && sel.value !== mode) sel.value = mode;
}
// Rend la scène avec le post-traitement ; renvoie false si le mode est « aucun » ou si le matériel ne suit pas (le rendu direct prend alors le relais)
function postRender(){
  const r = R3.renderer, cam = R3.camera, scene = R3.scene;
  if(!FX.ready || FX.mode === 'off'){ FX.active = false; AM.lin.value = 0; return false; }
  const now = performance.now();
  const sz = r.getDrawingBufferSize(new THREE.Vector2()), w = sz.x | 0, h = sz.y | 0; if(w < 8 || h < 8) return false;
  if(FX.mode === 'off'){ FX.active = false; AM.lin.value = 0; return false; }
  try { fxTargets(w, h); } catch(e) { console.warn('[fx] cibles indisponibles', e); FX.ready = false; AM.lin.value = 0; FX.active = false; return false; }
  FX.active = true; AM.lin.value = 1;
  const g = GRADES[AM.wxName] || GRADES.standard, T = FX.T, k = .06;   // fondu progressif entre les ambiances
  T.sat += (g.sat - T.sat) * k; T.con += (g.con - T.con) * k; T.vig += (g.vig - T.vig) * k; T.bloom += (g.bloom - T.bloom) * k; T.mist += (g.mist - T.mist) * k; if(!g.mist && T.mist < .004) T.mist = 0;   // Table de jeu : la brume en hauteur noierait la salle sous le plateau
  T.tint.x += (g.tint[0] - T.tint.x) * k; T.tint.y += (g.tint[1] - T.tint.y) * k; T.tint.z += (g.tint[2] - T.tint.z) * k; T.mistCol.x += (g.mistCol[0] - T.mistCol.x) * k; T.mistCol.y += (g.mistCol[1] - T.mistCol.y) * k; T.mistCol.z += (g.mistCol[2] - T.mistCol.z) * k;
  r.setRenderTarget(FX.rtS); r.render(scene, cam);
  const full = FX.mode === 'full';
  if(full){ const u = FX.mAO.uniforms; u.tDepth.value = FX.rtS.depthTexture; u.uPx.value.set(1 / w, 1 / h); u.uNear.value = cam.near; u.uFar.value = cam.far; u.uScale.value = h / (2 * Math.tan(cam.fov * Math.PI / 360)); fxPass(FX.mAO, FX.rtAO); }
  let u = FX.mBright.uniforms; u.tSrc.value = FX.rtS.texture; u.uPx.value.set(1 / w, 1 / h); fxPass(FX.mBright, FX.rtB0);
  const w4 = FX.rtB0.width, h4 = FX.rtB0.height, w8 = FX.rtC0.width, h8 = FX.rtC0.height;
  u = FX.mBlur.uniforms; u.tSrc.value = FX.rtB0.texture; u.uDir.value.set(1 / w4, 0); fxPass(FX.mBlur, FX.rtB1); u.tSrc.value = FX.rtB1.texture; u.uDir.value.set(0, 1 / h4); fxPass(FX.mBlur, FX.rtB0);
  u = FX.mDown.uniforms; u.tSrc.value = FX.rtB0.texture; u.uPx.value.set(1 / w4, 1 / h4); fxPass(FX.mDown, FX.rtC0);
  u = FX.mBlur.uniforms; u.tSrc.value = FX.rtC0.texture; u.uDir.value.set(1 / w8, 0); fxPass(FX.mBlur, FX.rtC1); u.tSrc.value = FX.rtC1.texture; u.uDir.value.set(0, 1 / h8); fxPass(FX.mBlur, FX.rtC0);
  u = FX.mFinal.uniforms; u.tScene.value = FX.rtS.texture; u.tDepth.value = FX.rtS.depthTexture; u.tAO.value = FX.rtAO.texture; u.tB.value = FX.rtB0.texture; u.tC.value = FX.rtC0.texture;
  u.uPx.value.set(1 / w, 1 / h); u.uAoPx.value.set(2 / w, 2 / h); u.uAO.value = full ? 1 : 0; u.uBloom.value = T.bloom; u.uSat.value = T.sat; u.uCon.value = T.con; u.uVig.value = T.vig; u.uMist.value = T.mist; u.uT.value = now / 1000; u.uAspect.value = w / h; u.uFlash.value = AM.flash || 0;
  u.uTint.value.copy(T.tint); u.uMistCol.value.copy(T.mistCol); u.uCam.value.copy(cam.position); u.uInvProj.value.copy(cam.projectionMatrixInverse); u.uCamWorld.value.copy(cam.matrixWorld);
  fxPass(FX.mFinal, null);
  return true;
}
