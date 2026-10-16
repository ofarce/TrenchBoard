'use strict';
// ===== Fumées 3D : volutes sur la table (foyers, épaves), poudre des tirs, poussière d'impact, nuages d'explosion qui s'attardent =====
// Un seul système de particules (Points, sprites doux) réutilisé en piscine ; la couleur suit la lumière de l'ambiance.
const SMOKE_MAX = 900;
const SM = {n:0, p:[], sites:[], key:null, t:0, wind:{x:.32, z:.1}};

function smokeSprite(){
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), random = mulberry(4242);
  for(let i = 0; i < 22; i++){ const a = random() * 6.28, d = random() * 30, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, r = 18 + random() * 26, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.34)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }
  const fade = g.createRadialGradient(64, 64, 20, 64, 64, 64); fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(1, 'rgba(0,0,0,0)'); g.globalCompositeOperation = 'destination-in'; g.fillStyle = fade; g.fillRect(0, 0, 128, 128);
  return c;
}
const SMOKE_VS = 'attribute float aSize, aAlpha, aRot, aWarm; uniform float uScale; varying float vA, vRot, vW; void main(){ vA = aAlpha; vRot = aRot; vW = aWarm; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_PointSize = min(aSize * uScale / max(-mv.z, .5), 420.); gl_Position = projectionMatrix * mv; }';
const SMOKE_FS = 'uniform sampler2D tMap; uniform vec3 uCol; uniform float uLin, uBoost; varying float vA, vRot, vW; void main(){ vec2 p = gl_PointCoord - .5; float c = cos(vRot), s = sin(vRot); p = vec2(c * p.x - s * p.y, s * p.x + c * p.y) + .5; float a = texture2D(tMap, p).a * vA; if(a < .004) discard; vec3 col = mix(uCol, vec3(1., .5, .18), vW * .7); col *= 1. + vW * .6; a = min(1., a * uBoost); gl_FragColor = vec4(mix(col, pow(col, vec3(2.2)), uLin), a); }';

function smokeInit(){
  if(SM.pts) return;
  const geo = new THREE.BufferGeometry(); SM.pos = new Float32Array(SMOKE_MAX * 3); SM.size = new Float32Array(SMOKE_MAX); SM.alpha = new Float32Array(SMOKE_MAX); SM.rot = new Float32Array(SMOKE_MAX); SM.warm = new Float32Array(SMOKE_MAX);
  geo.setAttribute('position', new THREE.BufferAttribute(SM.pos, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('aSize', new THREE.BufferAttribute(SM.size, 1).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('aAlpha', new THREE.BufferAttribute(SM.alpha, 1).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('aRot', new THREE.BufferAttribute(SM.rot, 1).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('aWarm', new THREE.BufferAttribute(SM.warm, 1).setUsage(THREE.DynamicDrawUsage));
  const tex = new THREE.CanvasTexture(smokeSprite());
  SM.u = {tMap:{value:tex}, uCol:{value:new THREE.Color(.4, .4, .4)}, uScale:{value:1000}, uLin:AM.lin, uBoost:{value:1}};
  SM.pts = new THREE.Points(geo, new THREE.ShaderMaterial({uniforms:SM.u, vertexShader:SMOKE_VS, fragmentShader:SMOKE_FS, transparent:true, depthWrite:false, fog:false}));
  SM.pts.frustumCulled = false; SM.pts.renderOrder = 6; R3.scene.add(SM.pts);
  geo.setDrawRange(0, 0);
}
// Émet n particules en (x, y, z) : o = {life, s0, s1 (diamètre au début / à la fin), alpha, rise, spread, vel, warm, drift}
function smokeEmit(x, y, z, o = {}, n = 1){
  if(!SM.pts) return;
  for(let i = 0; i < n; i++){
    if(SM.p.length >= SMOKE_MAX) SM.p.shift();   // piscine pleine : la plus ancienne disparaît
    const a = Math.random() * 6.283, sp = (o.spread || 0.3) * Math.random(), life = (o.life || 4) * (0.75 + Math.random() * 0.5);
    SM.p.push({x:x + Math.cos(a) * sp, y:y + Math.random() * 0.2, z:z + Math.sin(a) * sp, vx:Math.cos(a) * (o.vel || 0.2) * Math.random(), vz:Math.sin(a) * (o.vel || 0.2) * Math.random(), vy:(o.rise || 0.6) * (0.6 + Math.random() * 0.8), age:0, life, s0:o.s0 || 0.5, s1:(o.s1 || 2) * (0.8 + Math.random() * 0.4), a0:o.alpha || 0.3, rot:Math.random() * 6.28, rv:(Math.random() - .5) * 0.4, warm:o.warm || 0, drift:o.drift == null ? 1 : o.drift});
  }
}
// Foyers permanents : quelques gravats, cratères ou épaves de la table fument en continu
function smokeSites(){
  SM.key = R3.worldKey; SM.sites = [];
  const cand = (G.terrain || []).filter(t => ['rubble', 'crater', 'wagon', 'embank'].includes(t.k) && !(t.x < 0)); let i = 0;
  for(const t of cand){ if(i++ % 2 === 0 && SM.sites.length < 5) SM.sites.push({x:t.x + t.w / 2, z:t.y + t.h / 2, t:Math.random() * 2, fire:t.k === 'rubble' || t.k === 'wagon'}); }
}
function smokeFrame(dt){
  if(!SM.pts || !G) return;
  SM.t += dt; if(SM.key !== R3.worldKey) smokeSites();
  const wx = AM.wxName, w = SM.wind, gust = 1 + 0.4 * Math.sin(SM.t * 0.3), windK = wx === 'orage' ? 2.2 : wx === 'cendres' ? 1.5 : 1;
  const dimN = Math.max(0, 1 - (R3.hemi ? R3.hemi.intensity : 0.8) / 0.8);
  for(const s of SM.sites){ s.t -= dt; if(s.t <= 0){ s.t = 0.16 + Math.random() * 0.1; if(s.fire) smokeEmit(s.x, 0.6, s.z, {life:0.8, s0:1.4, s1:2.4, alpha:0.1 + 0.45 * dimN, rise:0.35, spread:0.25, vel:0.05, warm:1}, 1);   // lueur braise : repère lumineux surtout la nuit
 smokeEmit(s.x, 0.4, s.z, {life:9, s0:1, s1:5, alpha:0.38 * (1 + dimN), rise:0.9, spread:0.5, vel:0.1, warm:s.fire ? 0.35 : 0}); } }
  // mise à jour des particules
  const P = SM.p; let n = 0, j = 0;
  for(let i = 0; i < P.length; i++){
    const q = P[i]; q.age += dt; if(q.age >= q.life) continue; P[j++] = q;
    const k = q.age / q.life; q.x += (q.vx + w.x * windK * gust * q.drift * (0.3 + k)) * dt; q.z += (q.vz + w.z * windK * q.drift * (0.3 + k)) * dt; q.y += q.vy * dt * (1 - k * 0.6); q.rot += q.rv * dt;
    const fi = Math.min(1, q.age / 0.35), fo = 1 - k;   // apparition rapide, dissipation lente
    SM.pos[n * 3] = q.x; SM.pos[n * 3 + 1] = q.y; SM.pos[n * 3 + 2] = q.z; SM.size[n] = q.s0 + (q.s1 - q.s0) * Math.sqrt(k); SM.alpha[n] = q.a0 * fi * fo * fo; SM.rot[n] = q.rot; SM.warm[n] = q.warm * Math.max(0, 1 - k * 2.2); n++;
  }
  P.length = j;
  const g = SM.pts.geometry; ['position', 'aSize', 'aAlpha', 'aRot', 'aWarm'].forEach(a => { g.attributes[a].needsUpdate = true; }); g.setDrawRange(0, n);
  // couleur : suit la lumière ambiante (nuit sombre, jour clair, éclair blanchâtre)
  const hemi = R3.hemi ? R3.hemi.intensity : 0.8, fog = R3.scene.fog ? R3.scene.fog.color : new THREE.Color(.4, .4, .4), base = Math.min(0.75, 0.36 + hemi * 0.34), dim = Math.max(0, 1 - hemi / 0.8), fl = Math.min(1, (AM.flash || 0));
  SM.u.uBoost.value = 1 + dim * 2;   // la nuit les volutes sont plus denses et plus claires pour se détacher du sol sombre
  SM.u.uCol.value.setRGB(base * (0.7 + fog.r * 1.6) + fl * .5, base * (0.7 + fog.g * 1.6) + fl * .5, base * (0.7 + fog.b * 1.6) + fl * .55);
  SM.u.uScale.value = R3.renderer.getDrawingBufferSize(new THREE.Vector2()).y / (2 * Math.tan(R3.camera.fov * Math.PI / 360));
}
