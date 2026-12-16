'use strict';
// ===== Ambiance 3D : lumières des tirs, contours de sélection, heure et météo =====
// Branché sur view3d.js : ambienceInit() à la création de la scène, ambienceFrame() à chaque image avant le rendu.

const AM = {lights:[], t:0, last:0, wx:null, wxName:'standard', rain:null, ash:null, bolt:{next:0, until:0, mul:1}};

// ---------- Lumières ponctuelles brèves (flammes de bouche, impacts, explosions) ----------
const FX_LIGHTS = 4;
function ambienceInit(){
  AM.lights = []; for(let i = 0; i < FX_LIGHTS; i++){ const l = new THREE.PointLight(0xffc060, 0, 22, 1.6); l.position.set(0, 2, 0); R3.scene.add(l); AM.lights.push({l, t0:0, dur:1, peak:0}); }   // nombre constant : pas de recompilation des shaders
  R3.hemi = R3.scene.children.find(o => o.isHemisphereLight);
  let name = 'standard'; try { name = localStorage.getItem('tc_weather') || 'nuit'; } catch(e) {}
  setWeather(WEATHERS[name] ? name : 'standard', true);
  if(typeof skyInit === 'function') skyInit();   // horizon (horizon3d.js)
  if(typeof fxInit === 'function') fxInit();   // post-traitement (postfx3d.js)
  if(typeof smokeInit === 'function') smokeInit();   // fumées (smoke3d.js)
}
function flash3d(x, y, z, color, peak, dur){
  const now = performance.now(); let slot = AM.lights.find(s => now - s.t0 > s.dur * 1000) || AM.lights.reduce((a, b) => a.t0 < b.t0 ? a : b);   // lumière libre, sinon la plus ancienne
  slot.t0 = now; slot.dur = dur; slot.peak = peak; slot.l.color.setHex(color); slot.l.position.set(x, y, z);
}
const elevAt = (x, y) => { const u = G.units.find(q => !q.dead && Math.hypot(q.x - x, q.y - y) < 0.9); return u && typeof elevOf === 'function' ? elevOf(u) : 0; };
const SHOT_LIGHT = {red:0xff5030, green:0x5dff8a};
function ambienceShots(){
  for(const s of G.shots){
    const col = SHOT_LIGHT[s.kind] || 0xffc060, dx = s.bx - s.ax, dy = s.by - s.ay, L = Math.hypot(dx, dy) || 1, shotgun = !!s.pellets;
    if(!s.lit){ s.lit = true; flash3d(s.ax + dx / L * 0.9, elevAt(s.ax, s.ay) + 1.3, s.ay + dy / L * 0.9, col, shotgun ? 12 : 8, shotgun ? 0.18 : 0.12); if(typeof smokeEmit === 'function') smokeEmit(s.ax + dx / L * 0.9, elevAt(s.ax, s.ay) + 1.2, s.ay + dy / L * 0.9, {life:3.6, s0:0.35, s1:1.7, alpha:0.3, rise:0.35, spread:0.15, vel:0.35}, shotgun ? 5 : 2); }   // fumée de poudre   // flamme à la bouche
    const arrive = shotgun ? 0.3 : 0.2;
    if(!s.hit && s.t >= arrive && !s.line){ s.hit = true; flash3d(s.bx, elevAt(s.bx, s.by) + 1, s.by, col, shotgun ? 5 : 3.5, 0.16); if(typeof smokeEmit === 'function') smokeEmit(s.bx, elevAt(s.bx, s.by) + 0.5, s.by, {life:2.6, s0:0.3, s1:1.5, alpha:0.28, rise:0.45, spread:0.2, vel:0.5}, shotgun ? 4 : 3); }   // poussière d'impact   // éclat à l'impact
  }
  for(const f of G.fx || []){ if(!f.smk && typeof f.text === 'string' && f.text.charAt(0) === '☠'){ f.smk = true; if(typeof smokeEmit === 'function') smokeEmit(f.x, 0.6, f.y, {life:6.5, s0:0.4, s1:1.6, alpha:0.26, rise:0.8, spread:0.3, vel:0.2}, 9); } }   // volute là où une figurine tombe
  const b = G.blastFx; if(b && !b.lit){ b.lit = true; flash3d(b.x, elevAt(b.x, b.y) + 1.4, b.y, 0xff8c32, 22, 0.6); if(typeof smokeEmit === 'function'){ smokeEmit(b.x, 0.5, b.y, {life:11, s0:1.2, s1:6 + (b.r || 2), alpha:0.55, rise:0.5, spread:(b.r || 2) * 0.4, vel:0.9, warm:0.7}, 24); smokeEmit(b.x, 0.3, b.y, {life:5, s0:0.8, s1:3.5, alpha:0.4, rise:0.3, spread:(b.r || 2) * 0.6, vel:1.4}, 10); } }   // nuage d'explosion qui s'attarde   // explosion
}
function ambienceLights(){
  const now = performance.now();
  AM.lights.forEach(s => { const k = (now - s.t0) / (s.dur * 1000); s.l.intensity = k >= 1 ? 0 : s.peak * (1 - k) * (1 - k); });
}

// ---------- Contours de sélection (coque inversée : on redessine le modèle gonflé le long des normales, face arrière, en couleur unie) ----------
const OUTLINE_COL = {active:0xffd24a, target:0xff4a3c, friend:0x5fe08a, hover:0xfff27a};
function figureOutline(g){
  if(g.userData.outline) return g.userData.outline;
  const col = new THREE.Color(1, 1, 1), meshes = [];
  g.userData.inner.traverse(o => {
    if(!o.isMesh || !o.geometry || !o.geometry.attributes.normal || o.userData.isOutline) return;
    const sc = new THREE.Vector3(); o.getWorldScale(sc); const k = Math.max(1e-4, (sc.x + sc.y + sc.z) / 3);
    const mat = new THREE.ShaderMaterial({uniforms:{c:{value:col}, th:{value:0.011 / k}, lin:AM.lin}, side:THREE.BackSide,
      vertexShader:'uniform float th; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normalize(normal) * th, 1.0); }', fragmentShader:'uniform vec3 c; uniform float lin; void main(){ gl_FragColor = vec4(mix(c, pow(c, vec3(2.2)), lin), 1.0); }'});
    const m = new THREE.Mesh(o.geometry, mat); m.userData.isOutline = true; m.visible = false; m.castShadow = false; m.receiveShadow = false; o.add(m); meshes.push(m);
  });
  return g.userData.outline = {col, meshes};
}
function setOutline(g, hex){
  if(hex == null){ if(g.userData.outline) g.userData.outline.meshes.forEach(m => { m.visible = false; }); return; }
  const o = figureOutline(g); o.col.setHex(hex); o.meshes.forEach(m => { m.visible = true; });
}
function ambienceOutlines(){
  const m = G.mode, cur = G.act && G.cur && !G.cur.dead ? G.cur : null;
  let hov = null; if(G.hover && typeof unitAt === 'function') hov = unitAt(G.hover.x, G.hover.y);
  for(const u of G.units){
    const g = R3.figs.get(u.id); if(!g || !g.visible) continue; let want = null;
    if(cur === u) want = OUTLINE_COL.active;
    else if(m && m.targets && m.targets.includes(u)) want = hov === u ? OUTLINE_COL.hover : (m.friendly ? OUTLINE_COL.friend : OUTLINE_COL.target);
    if(g.userData.olc !== want){ g.userData.olc = want; setOutline(g, want); }
  }
}

// ---------- Heure et météo ----------
const WEATHERS = {
  standard:{label:'Standard', bg:0x15130f, fog:[0x15130f, 75, 150], hemi:[0xfff1d6, 0x3a3226, 0.85], sun:[0xffefd0, 0.7, [-8, 30, 4]], rain:0, ash:0},
  jour:{label:'Jour', bg:0x95a9b6, fog:[0xa7b6c0, 85, 190], hemi:[0xffffff, 0x5b5546, 1.0], sun:[0xfff2d6, 1.0, [-14, 34, 10]], rain:0, ash:0},
  crepuscule:{label:'Crépuscule', bg:0x4a3a40, fog:[0x6a4a44, 60, 150], hemi:[0xffb88a, 0x2a2230, 0.7], sun:[0xff8a4a, 0.95, [-32, 11, 6]], rain:0, ash:0},
  nuit:{label:'Nuit', bg:0x070a12, fog:[0x0a0e18, 50, 125], hemi:[0x6a86c0, 0x10141c, 0.5], sun:[0x9ab4ff, 0.38, [10, 30, -12]], rain:0, ash:0},
  orage:{label:'Orage', bg:0x20262c, fog:[0x2b3238, 32, 105], hemi:[0x8fa0b0, 0x1c2128, 0.6], sun:[0xaabbd0, 0.32, [-6, 30, 6]], rain:1, ash:0, bolts:true},
  table:{label:'Table de jeu', bg:0x4f4a42, fog:[0x4f4a42, 220, 480], hemi:[0xfff5e6, 0x6e6252, 1.05], sun:[0xfff1dc, 0.85, [-6, 36, 8]], rain:0, ash:0},
  cendres:{label:'Cendres', bg:0x3a2f2a, fog:[0x4a3a30, 40, 120], hemi:[0xffc89a, 0x2a1f1a, 0.75], sun:[0xffb070, 0.6, [-18, 24, 8]], rain:0, ash:1},
};
function buildRain(){
  const N = 3200, pos = new Float32Array(N * 6), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({color:0xc4d4e4, transparent:true, opacity:0.55, depthWrite:false})); m.frustumCulled = false; m.userData.N = N; m.userData.v = new Float32Array(N);
  for(let i = 0; i < N; i++){ const x = Math.random() * (BW + 16) - 8, z = Math.random() * (BH + 16) - 8, y = Math.random() * 34; pos.set([x, y, z, x - 0.12, y + 1.0, z], i * 6); m.userData.v[i] = 38 + Math.random() * 14; }
  R3.scene.add(m); return m;
}
function buildAsh(){
  const N = 700, pos = new Float32Array(N * 3), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({color:0xffa766, size:0.16, transparent:true, opacity:0.85, depthWrite:false, blending:THREE.AdditiveBlending})); m.frustumCulled = false; m.userData.N = N; m.userData.ph = new Float32Array(N);
  for(let i = 0; i < N; i++){ pos.set([Math.random() * (BW + 16) - 8, Math.random() * 22, Math.random() * (BH + 16) - 8], i * 3); m.userData.ph[i] = Math.random() * 6.28; }
  R3.scene.add(m); return m;
}
function setWeather(name, quiet){
  const w = WEATHERS[name] || WEATHERS.standard; AM.wxName = name in WEATHERS ? name : 'standard';
  AM.wxTarget = {bg:new THREE.Color(w.bg), fog:new THREE.Color(w.fog[0]), fogNear:w.fog[1], fogFar:w.fog[2], hs:new THREE.Color(w.hemi[0]), hg:new THREE.Color(w.hemi[1]), hi:w.hemi[2], sc:new THREE.Color(w.sun[0]), si:w.sun[1], sp:new THREE.Vector3(...w.sun[2])};
  if(!AM.wx){ // première application : valeurs directes
    const T = AM.wxTarget; R3.scene.background = T.bg.clone(); R3.scene.fog = new THREE.Fog(T.fog.getHex(), T.fogNear, T.fogFar); R3.hemi.color.copy(T.hs); R3.hemi.groundColor.copy(T.hg); R3.hemi.intensity = T.hi; R3.sun.color.copy(T.sc); R3.sun.intensity = T.si; R3.sun.position.copy(T.sp); AM.wx = true; R3.renderer.shadowMap.needsUpdate = true;
  }
  if(w.rain && !R3.rain) R3.rain = buildRain(); if(R3.rain) R3.rain.visible = !!w.rain;
  if(w.ash && !R3.ash) R3.ash = buildAsh(); if(R3.ash) R3.ash.visible = !!w.ash;
  AM.bolts = !!w.bolts; AM.bolt.next = performance.now() + 4000 + Math.random() * 6000;
  if(typeof tableModeApply === 'function') tableModeApply();   // Table de jeu : salle de jeu à la place du champ de bataille (horizon3d.js)
  try { localStorage.setItem('tc_weather', AM.wxName); } catch(e) {}
  const sel = document.getElementById('wxsel'); if(sel && sel.value !== AM.wxName) sel.value = AM.wxName;
  if(!quiet && typeof SFX !== 'undefined') SFX.weather(w.rain ? (w.bolts ? 'storm' : 'rain') : (w.ash ? 'ash' : 'none'));
}
function weatherSoundRefresh(){ if(typeof SFX !== 'undefined' && AM.wx){ const w = WEATHERS[AM.wxName]; SFX.weather(w.rain ? (w.bolts ? 'storm' : 'rain') : (w.ash ? 'ash' : 'none')); } }
function ambienceWeather(dt){
  const T = AM.wxTarget; if(!T) return; const k = Math.min(1, dt * 1.6), sc = R3.scene;
  sc.background.lerp(T.bg, k); sc.fog.color.lerp(T.fog, k); sc.fog.near += (T.fogNear - sc.fog.near) * k; sc.fog.far += (T.fogFar - sc.fog.far) * k;
  R3.hemi.color.lerp(T.hs, k); R3.hemi.groundColor.lerp(T.hg, k);
  // éclairs : l'éclair gonfle brièvement l'éclairage, puis le tonnerre suit
  const now = performance.now(); let mul = 1;
  if(AM.bolts){
    if(now > AM.bolt.next){ AM.bolt.until = now + 140 + Math.random() * 120; AM.bolt.next = now + 5000 + Math.random() * 9000; setTimeout(() => { if(typeof SFX !== 'undefined') SFX.thunder(); }, 250 + Math.random() * 700); }
    if(now < AM.bolt.until) mul = 1 + 3.2 * (Math.sin(now / 22) * 0.5 + 0.6);
  }
  AM.flash = mul > 1 ? Math.min(1, (mul - 1) / 3) : 0;
  const hi = T.hi * mul, si = T.si * mul; R3.hemi.intensity += (hi - R3.hemi.intensity) * Math.min(1, dt * (mul > 1 ? 30 : 1.6)); R3.sun.intensity += (si - R3.sun.intensity) * Math.min(1, dt * (mul > 1 ? 30 : 1.6));
  if((AM.envT = (AM.envT || 0) + dt) > 0.15){ AM.envT = 0; ambienceEnvUpdate(R3.hemi.intensity / (mul > 1 ? mul : 1)); { const wr = (WEATHERS[AM.wxName] || {}).rain ? 0.62 : 1; for(const gm of [AM.groundMat, ...(AM.groundMats || [])]) if(gm) gm.roughness += (wr - gm.roughness) * 0.2; } }
  R3.sun.color.lerp(T.sc, k); const before = R3.sun.position.clone(); R3.sun.position.lerp(T.sp, k); if(before.distanceTo(R3.sun.position) > 0.01) R3.renderer.shadowMap.needsUpdate = true;
  const rn = R3.rain; if(rn && rn.visible){ const p = rn.geometry.attributes.position, a = p.array, N = rn.userData.N; for(let i = 0; i < N; i++){ const j = i * 6, dy = rn.userData.v[i] * dt; a[j + 1] -= dy; a[j + 4] -= dy; a[j] -= dy * 0.08; a[j + 3] -= dy * 0.08; if(a[j + 1] < 0){ const x = Math.random() * (BW + 16) - 8, z = Math.random() * (BH + 16) - 8, y = 30 + Math.random() * 6; a[j] = x; a[j + 1] = y; a[j + 2] = z; a[j + 3] = x - 0.12; a[j + 4] = y + 1; a[j + 5] = z; } } p.needsUpdate = true; }
  const as = R3.ash; if(as && as.visible){ const p = as.geometry.attributes.position, a = p.array, N = as.userData.N, tt = now / 1000; for(let i = 0; i < N; i++){ const j = i * 3; a[j + 1] -= dt * (0.7 + 0.5 * Math.sin(as.userData.ph[i])); a[j] += Math.sin(tt * 0.7 + as.userData.ph[i]) * dt * 0.8; a[j + 2] += Math.cos(tt * 0.5 + as.userData.ph[i]) * dt * 0.6; if(a[j + 1] < 0){ a[j + 1] = 22; a[j] = Math.random() * (BW + 16) - 8; a[j + 2] = Math.random() * (BH + 16) - 8; } } p.needsUpdate = true; }
}

function ambienceFrame(){
  if(!R3 || !G) return; const now = performance.now(), dt = Math.min(0.1, (now - (AM.last || now)) / 1000); AM.last = now;
  ambienceWeather(dt); if(typeof skyFrame === 'function') skyFrame(dt); if(typeof smokeFrame === 'function') smokeFrame(dt); ambienceShots(); ambienceLights(); ambienceOutlines();
}

// ---------- Matériaux : sol de boue humide, flaques, métal brillant ----------
// Ciel procédural prélavé (PMREM) : sert uniquement de reflet aux flaques et aux fils barbelés, sans éclairer les figurines.
function ambienceEnv(){
  if(AM.env) return AM.env;
  const sky = new THREE.Scene(), geo = new THREE.SphereGeometry(50, 24, 16), pos = geo.attributes.position, col = new Float32Array(pos.count * 3), c = new THREE.Color();
  const top = new THREE.Color(0xb4c4d8), hor = new THREE.Color(0xd8cdb8), bot = new THREE.Color(0x2a251d);
  for(let i = 0; i < pos.count; i++){ const y = pos.getY(i) / 50; if(y > 0) c.copy(hor).lerp(top, Math.pow(y, 0.6)); else c.copy(hor).lerp(bot, Math.min(1, -y * 3)); col.set([c.r, c.g, c.b], i * 3); }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  sky.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({vertexColors:true, side:THREE.BackSide})));
  const sun = new THREE.Mesh(new THREE.SphereGeometry(4, 8, 6), new THREE.MeshBasicMaterial({color:0xffffff})); sun.position.set(-20, 30, 10); sky.add(sun);   // reflet vif de l'astre
  const pm = new THREE.PMREMGenerator(R3.renderer); AM.env = pm.fromScene(sky, 0.02).texture; pm.dispose();
  return AM.env;
}
AM.envMats = new Set();
function shineMat(m, intensity){ m.envMap = ambienceEnv(); m.userData.envK = intensity; m.envMapIntensity = intensity; AM.envMats.add(m); return m; }
function ambienceEnvUpdate(hi){ for(const m of AM.envMats) m.envMapIntensity = (m.userData.envK || 1) * (0.25 + hi * 1.1); }

// Peint les flaques sur la texture du sol, fabrique la carte de rugosité (rayures, boue luisante, flaques miroir) et aplanit le relief dans les flaques
function wetGround(gc, relief, seedKey){
  const W = gc.width, H = gc.height, ppi = W / BW, random = mulberry(seedKey || 5151), R = (a, b) => a + random() * (b - a);
  const g = gc.getContext('2d'), rough = document.createElement('canvas'); rough.width = W; rough.height = H;
  const r = rough.getContext('2d'); r.fillStyle = 'rgb(205,205,205)'; r.fillRect(0, 0, W, H);
  // plaques de boue détrempée : moins rugueuses, bords doux
  for(let i = 0; i < 90; i++){ const x = R(0, W), y = R(0, H), rad = R(1.2, 4.5) * ppi, gr = r.createRadialGradient(x, y, 0, x, y, rad), v = R(120, 165); gr.addColorStop(0, `rgba(${v|0},${v|0},${v|0},.7)`); gr.addColorStop(1, 'rgba(0,0,0,0)'); r.fillStyle = gr; r.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
  // ornières et rayures : traits fins plus lisses qui accrochent la lumière
  r.lineCap = 'round';
  for(let i = 0; i < 70; i++){ const x = R(0, W), y = R(0, H), a = R(0, Math.PI), L = R(2, 9) * ppi, bend = R(-1, 1) * ppi; r.strokeStyle = `rgba(${R(70, 120)|0},${R(70, 120)|0},${R(70, 120)|0},${R(.35, .7)})`; r.lineWidth = R(.5, 1.6) * ppi * .12 + .6; r.beginPath(); r.moveTo(x, y); r.quadraticCurveTo(x + Math.cos(a) * L / 2 + bend, y + Math.sin(a) * L / 2 + bend, x + Math.cos(a) * L, y + Math.sin(a) * L); r.stroke(); }
  // couche de relief aplanie dans les flaques
  const flat = document.createElement('canvas'); flat.width = relief.width; flat.height = relief.height; const f = flat.getContext('2d'); f.drawImage(relief, 0, 0);
  const n = 11 + Math.floor(random() * 5);
  for(let i = 0; i < n; i++){
    const cx = R(2, BW - 2) * ppi, cy = R(2, BH - 2) * ppi, size = R(0.9, 2.6) * ppi, lobes = 3 + Math.floor(random() * 3), spots = [];
    for(let k = 0; k < lobes; k++) spots.push([cx + R(-1, 1) * size * 0.9, cy + R(-1, 1) * size * 0.6, size * R(0.55, 1)]);
    for(const [x, y, rad] of spots){
      const gd = g.createRadialGradient(x, y, rad * 0.25, x, y, rad); gd.addColorStop(0, 'rgba(18,26,34,.62)'); gd.addColorStop(0.7, 'rgba(24,30,36,.42)'); gd.addColorStop(1, 'rgba(24,30,36,0)'); g.fillStyle = gd; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      const gr = r.createRadialGradient(x, y, rad * 0.3, x, y, rad); gr.addColorStop(0, 'rgb(8,8,8)'); gr.addColorStop(0.65, 'rgba(8,8,8,.9)'); gr.addColorStop(1, 'rgba(8,8,8,0)'); r.fillStyle = gr; r.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      const gf = f.createRadialGradient(x, y, rad * 0.3, x, y, rad); gf.addColorStop(0, 'rgba(128,128,128,1)'); gf.addColorStop(0.7, 'rgba(128,128,128,.8)'); gf.addColorStop(1, 'rgba(128,128,128,0)'); f.fillStyle = gf; f.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  }
  return {rough, flat};
}
