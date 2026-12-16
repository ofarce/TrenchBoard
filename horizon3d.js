'use strict';
// ===== Au-delà de la table : champ de bataille qui se prolonge + horizon (ciel, collines, incendies) =====
// Utilise la météo et l'heure d'ambiance3d.js (AM, WEATHERS, shineMat). Branché par ambienceInit() / ambienceFrame() / la reconstruction du monde 3D.

// ---------- Sol lointain peint une fois (boue, cratères, tranchées, flaques) ----------
const OUT_SIZE = 220, OUT_PX = 2048;
function outerCanvases(){
  const tone = MATS[matName].outer; if(AM.outerC && AM.outerC.mat === matName) return AM.outerC;   // sol lointain accordé au tapis
  const c = document.createElement('canvas'); c.width = c.height = OUT_PX; const g = c.getContext('2d');
  const rc = document.createElement('canvas'); rc.width = rc.height = 1024; const r = rc.getContext('2d');
  const random = mulberry(20417), R = (a, b) => a + random() * (b - a), ppi = OUT_PX / OUT_SIZE, rppi = 1024 / OUT_SIZE;
  const TB = {x0:(OUT_SIZE - BW) / 2 - 1, y0:(OUT_SIZE - BH) / 2 - 1, x1:(OUT_SIZE + BW) / 2 + 1, y1:(OUT_SIZE + BH) / 2 + 1};   // emprise de la table au centre de la toile
  const onTable = (x, y, rad) => x + rad > TB.x0 && x - rad < TB.x1 && y + rad > TB.y0 && y - rad < TB.y1;
  g.fillStyle = tone.base; g.fillRect(0, 0, OUT_PX, OUT_PX); r.fillStyle = 'rgb(205,205,205)'; r.fillRect(0, 0, 1024, 1024);
  const blob = (ctx, x, y, rad, col, a0) => { const gr = ctx.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, col.replace('A', a0)); gr.addColorStop(1, col.replace('A', 0)); ctx.fillStyle = gr; ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2); };
  for(let i = 0; i < 520; i++){ const dark = random() < .55; blob(g, R(0, OUT_PX), R(0, OUT_PX), R(3, 16) * ppi, `rgba(${dark ? tone.dark : tone.light},A)`, R(.12, .3)); }   // plaques de boue claire et sombre
  for(let i = 0; i < 160; i++) blob(r, R(0, 1024), R(0, 1024), R(2, 9) * rppi, 'rgba(110,110,110,A)', R(.4, .7));
  // trous d'obus : bourrelet clair puis cuvette sombre, parfois remplie d'eau
  for(let i = 0; i < 150; i++){
    const x = R(0, OUT_PX), y = R(0, OUT_PX), rad = R(1.2, 6.5) * ppi; if(onTable(x / ppi, y / ppi, rad / ppi)) continue;
    g.save(); g.translate(x, y); g.rotate(R(0, 3)); g.scale(1, R(.7, 1)); blob(g, 0, 0, rad * 1.45, `rgba(${tone.lip},A)`, .55); blob(g, 0, 0, rad * 1.02, 'rgba(14,11,8,A)', .85); g.restore();
    if(random() < .4){ g.save(); g.translate(x, y); blob(g, 0, 0, rad * .8, 'rgba(22,30,38,A)', .6); g.restore(); blob(r, x / 2, y / 2, rad * .4, 'rgba(8,8,8,A)', 1); }
  }
  // tranchées en zigzag : parapet clair, fossé sombre
  const trench = (x, y, ang, len) => {
    const pts = [[x, y]]; let seg = 0;
    while(seg < len){ const l = R(5, 9) * ppi, a = ang + (pts.length % 2 ? .45 : -.45), p = pts[pts.length - 1]; pts.push([p[0] + Math.cos(a) * l, p[1] + Math.sin(a) * l]); seg += l; }
    for(const [w, col] of [[2.8 * ppi, 'rgba(100,88,64,.3)'], [1.5 * ppi, 'rgba(10,8,5,.9)']]){ g.strokeStyle = col; g.lineWidth = w; g.lineJoin = 'round'; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); }
  };
  for(let i = 0; i < 9; i++){ const x = R(0, OUT_PX), y = R(0, OUT_PX), a = random() < .5 ? R(-.2, .2) : R(1.35, 1.8); if(!onTable(x / ppi, y / ppi, 20)) trench(x, y, a, R(40, 110) * ppi); }
  // flaques
  for(let i = 0; i < 70; i++){
    const x = R(0, OUT_PX), y = R(0, OUT_PX), rad = R(1, 3.6) * ppi; if(onTable(x / ppi, y / ppi, rad / ppi)) continue;
    for(let k = 0; k < 3; k++){ const px = x + R(-1, 1) * rad * .8, py = y + R(-1, 1) * rad * .5, rr = rad * R(.5, 1); blob(g, px, py, rr, 'rgba(20,28,36,A)', .6); blob(r, px / 2, py / 2, rr / 2, 'rgba(8,8,8,A)', 1); }
  }
  // fondu des bords pour se raccorder au sol de base
  g.globalCompositeOperation = 'destination-in'; const fade = g.createRadialGradient(OUT_PX / 2, OUT_PX / 2, OUT_PX * .3, OUT_PX / 2, OUT_PX / 2, OUT_PX * .5); fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = fade; g.fillRect(0, 0, OUT_PX, OUT_PX); g.globalCompositeOperation = 'source-over';
  return AM.outerC = {c, rc, mat:matName};
}

// Ajoute au monde 3D (groupe w) le sol lointain et les décors à bas coût (instances) qui se noient dans le brouillard
function ambienceLandscape(w0){
  const w = new THREE.Group(); w0.add(w); AM.outdoor = w;   // champ de bataille lointain : caché en mode « Table de jeu »
  gameRoom(w0);
  const cc = outerCanvases(), cx = BW / 2, cz = BH / 2;
  const base = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({color:new THREE.Color(MATS[matName].outer.base), roughness:1, metalness:0})); base.position.set(cx,G.terrain.some(t=>t.k==='trench')?-1.31:-.06-RELIEF_BED,cz); w.add(base);
  const map = new THREE.CanvasTexture(cc.c); map.encoding = THREE.sRGBEncoding; map.anisotropy = 8; const bump = new THREE.CanvasTexture(cc.c), rm = new THREE.CanvasTexture(cc.rc);
  const mat = new THREE.MeshStandardMaterial({map, bumpMap:bump, bumpScale:.4, roughnessMap:rm, roughness:1, metalness:0, transparent:true}); shineMat(mat, 0.8);
  const land = new THREE.Mesh(new THREE.PlaneGeometry(OUT_SIZE, OUT_SIZE).rotateX(-Math.PI / 2), mat); land.position.set(cx,G.terrain.some(t=>t.k==='trench')?-1.29:-.04-RELIEF_BED,cz); land.renderOrder = -1; w.add(land);
  (AM.groundMats = AM.groundMats || new Set()).clear(); AM.groundMats.add(mat);
  const random = mulberry(30011), R = (a, b) => a + random() * (b - a);
  const outside = (min, max) => { for(let i = 0; i < 80; i++){ const a = R(0, Math.PI * 2), d = R(min, max), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if(x < -7 || x > BW + 7 || z < -7 || z > BH + 7) return {x, z, a}; } return {x:cx + max, z:cz, a:0}; };
  const dark = new THREE.MeshLambertMaterial({color:0x2c2822}), dummy = new THREE.Object3D();
  const inst = (geo, material, list) => { const m = new THREE.InstancedMesh(geo, material, list.length); list.forEach((o, i) => { dummy.position.set(o.x, o.y, o.z); dummy.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0); dummy.scale.set(o.sx || 1, o.sy || 1, o.sz || 1); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); }); m.instanceMatrix.needsUpdate = true; w.add(m); return m; };
  // ruines : pans de murs éventrés
  const slabs = [];
  for(let i = 0; i < 16; i++){ const p = outside(16, 85), n = 3 + Math.floor(random() * 4), face = R(0, 3); for(let k = 0; k < n; k++){ const hh = R(1.8, 7), ww = R(2, 6); slabs.push({x:p.x + R(-4, 4), y:hh / 2, z:p.z + R(-4, 4), ry:face + R(-.5, .5) + (k % 2 ? 1.57 : 0), rz:R(-.05, .05), sx:ww, sy:hh, sz:R(.5, .8)}); } }
  inst(new THREE.BoxGeometry(1, 1, 1), dark, slabs);
  // poteaux télégraphiques alignés, fils qui pendent
  const poles = [], wires = [];
  for(let l = 0; l < 4; l++){
    const p = outside(25, 80), a = R(0, Math.PI), step = 9, nP = 6 + Math.floor(random() * 4); let prev = null;
    for(let k = 0; k < nP; k++){
      const x = p.x + Math.cos(a) * step * k, z = p.z + Math.sin(a) * step * k, hh = R(8, 10.5); poles.push({x, y:hh / 2, z, rz:R(-.07, .07), sy:hh});
      if(prev) for(const off of [.9, 1.7]){ let q = null; for(let s = 0; s <= 8; s++){ const t = s / 8, pt = [prev.x + (x - prev.x) * t, prev.h - off - Math.sin(t * Math.PI) * .8, prev.z + (z - prev.z) * t]; if(q) wires.push(...q, ...pt); q = pt; } }
      prev = {x, z, h:hh};
    }
  }
  inst(new THREE.CylinderGeometry(.14, .2, 1, 6), dark, poles); inst(new THREE.BoxGeometry(2.2, .12, .12), dark, poles.map(p => ({x:p.x, y:p.sy - .9, z:p.z, ry:.4})));
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3)); w.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({color:0x2a2620})));
  // barbelés lointains : piquets inclinés + fil en zigzag
  const posts = [], zig = [];
  for(let l = 0; l < 7; l++){ const p = outside(14, 70), a = R(0, Math.PI), len = R(14, 36), step = 1.8, nP = Math.floor(len / step); let prev = null; for(let k = 0; k <= nP; k++){ const x = p.x + Math.cos(a) * step * k, z = p.z + Math.sin(a) * step * k; posts.push({x, y:.55, z, rz:R(-.15, .15), ry:R(0, 3), sy:1.1}); if(prev) for(const h of [.4, .75]) zig.push(prev.x, h, prev.z, x, h + R(-.1, .1), z); prev = {x, z}; } }
  inst(new THREE.BoxGeometry(.08, 1, .08), dark, posts); const zg = new THREE.BufferGeometry(); zg.setAttribute('position', new THREE.Float32BufferAttribute(zig, 3)); w.add(new THREE.LineSegments(zg, new THREE.LineBasicMaterial({color:0x4a463c})));
  // arbres morts : tronc + trois branches
  const trunks = [], limbs = [];
  for(let i = 0; i < 22; i++){ const p = outside(14, 95), hh = R(3, 6.5), ry = R(0, 6); trunks.push({x:p.x, y:hh / 2, z:p.z, rz:R(-.08, .08), sy:hh}); for(let k = 0; k < 3; k++) limbs.push({x:p.x + Math.cos(ry + k * 2.1) * .5, y:hh * R(.45, .7), z:p.z + Math.sin(ry + k * 2.1) * .5, rz:(k % 2 ? 1 : -1) * R(.7, 1.1), ry:ry + k * 2.1, sy:R(1.2, 2.6)}); }
  inst(new THREE.CylinderGeometry(.06, .22, 1, 5), dark, trunks); inst(new THREE.CylinderGeometry(.02, .08, 1, 4), dark, limbs);
  tableModeApply();
}

// ---------- Table de jeu : le plateau posé sur une table de salle de jeu, bordures en bois à bandes jaunes et noires ----------
function hazardCanvas(){
  if(AM.hazardC) return AM.hazardC;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#e9b21c'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#16130f';
  for(let i = -128; i < 256; i += 64){ g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 32, 0); g.lineTo(i + 32 + 128, 128); g.lineTo(i + 128, 128); g.closePath(); g.fill(); }   // diagonales à 45° : motif raccordable
  const random = mulberry(771); for(let i = 0; i < 260; i++){ g.fillStyle = `rgba(${random() < .5 ? '255,240,200' : '20,16,10'},${.04 + random() * .08})`; g.fillRect(random() * 128, random() * 128, 1 + random() * 3, 1); }   // usure de la peinture
  return AM.hazardC = c;
}
function woodCanvas(base, seed){
  const c = document.createElement('canvas'); c.width = 512; c.height = 64; const g = c.getContext('2d'), random = mulberry(seed), R = (a, b) => a + random() * (b - a);
  g.fillStyle = base; g.fillRect(0, 0, 512, 64);
  for(let i = 0; i < 70; i++){ const y = R(0, 64), a = R(.04, .14); g.strokeStyle = random() < .6 ? `rgba(20,8,4,${a})` : `rgba(255,210,170,${a * .6})`; g.lineWidth = R(.5, 2); g.beginPath(); g.moveTo(0, y); for(let x = 0; x <= 512; x += 32) g.lineTo(x, y + Math.sin(x / R(40, 90) + i) * R(.5, 2.5)); g.stroke(); }
  return c;
}
function gameRoom(w0){
  const room = new THREE.Group(); w0.add(room); AM.room = room;
  const hasTrenches = G.terrain.some(t => t.k === 'trench'), top = hasTrenches ? -1.31 : -.06 - RELIEF_BED, cx = BW / 2, cz = BH / 2;
  const tex = (c, rx, ry) => { const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t; };
  const box = (sx, sy, sz, mat, x, y, z, cast) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat); m.position.set(x, y, z); m.receiveShadow = true; m.castShadow = !!cast; room.add(m); return m; };
  // bordures : bois rouge sombre, dessus à bandes de signalisation
  const woodC = woodCanvas('#5b2219', 4021), RW = 1.4, RH = .75 - top, ry = top + RH / 2;
  const rail = (len, alongX, x, z) => {
    const woodT = tex(woodC, len / 24, 1);
    const wood = new THREE.MeshStandardMaterial({map:woodT, roughness:.6, metalness:0});
    const hz = tex(hazardCanvas(), alongX ? len / 2.2 : RW / 2.2, alongX ? RW / 2.2 : len / 2.2), haz = new THREE.MeshStandardMaterial({map:hz, roughness:.5, metalness:0});
    box(alongX ? len : RW, RH, alongX ? RW : len, [wood, wood, haz, wood, wood, wood], x, ry, z, true);
  };
  rail(BW + RW * 2, true, cx, -RW / 2); rail(BW + RW * 2, true, cx, BH + RW / 2);
  rail(BH, false, -RW / 2, cz); rail(BH, false, BW + RW / 2, cz);
  // table de salle de jeu : plateau stratifié, chant en bois, pieds
  const TW = BW + 22, TD = BH + 16, TT = 1.4, LEG = 29;
  const tableTop = new THREE.MeshStandardMaterial({color:0x34383b, roughness:.7, metalness:0}), edgeM = new THREE.MeshStandardMaterial({map:tex(woodCanvas('#6b3a24', 9113), 4, 1), roughness:.55});
  box(TW, TT, TD, [edgeM, edgeM, tableTop, edgeM, edgeM, edgeM], cx, top - TT / 2, cz);
  const legM = new THREE.MeshStandardMaterial({color:0x2a2a2c, roughness:.5, metalness:.4}), floorY = top - TT - LEG;
  for(const sx of [-1, 1]) for(const sz of [-1, 1]) box(1.6, LEG, 1.6, legM, cx + sx * (TW / 2 - 2.5), top - TT - LEG / 2, cz + sz * (TD / 2 - 2.5));
  // salle : sol, murs, plafond lumineux, autres tables et une vitrine de figurines
  const floorC = document.createElement('canvas'); floorC.width = floorC.height = 256; { const g = floorC.getContext('2d'), random = mulberry(661); g.fillStyle = '#3e3933'; g.fillRect(0, 0, 256, 256); for(let i = 0; i < 1600; i++){ const v = 50 + random() * 40 | 0; g.fillStyle = `rgba(${v},${v - 6},${v - 14},.35)`; g.fillRect(random() * 256, random() * 256, 2, 2); } g.strokeStyle = 'rgba(30,26,20,.35)'; g.lineWidth = 2; g.strokeRect(0, 0, 256, 256); }
  const S = 320, H = 130;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(S, S).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({map:tex(floorC, S / 24, S / 24), roughness:.9})); floor.position.set(cx, floorY, cz); floor.receiveShadow = true; room.add(floor);
  const wallM = new THREE.MeshStandardMaterial({color:0x5e584f, roughness:.95}), lowM = new THREE.MeshStandardMaterial({color:0x263038, roughness:.8});
  for(const [x, z, ry] of [[cx, cz - S / 2, 0], [cx, cz + S / 2, Math.PI], [cx - S / 2, cz, Math.PI / 2], [cx + S / 2, cz, -Math.PI / 2]]){
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(S, H), wallM); wall.position.set(x, floorY + H / 2, z); wall.rotation.y = ry; room.add(wall);
    const low = new THREE.Mesh(new THREE.PlaneGeometry(S, 36), lowM); low.position.set(x, floorY + 18, z); low.rotation.y = ry; low.translateZ(.2); room.add(low);   // soubassement
  }
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(S, S).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({color:0x7a756c, roughness:1})); ceil.position.set(cx, floorY + H, cz); room.add(ceil);
  const lampM = new THREE.MeshBasicMaterial({color:0xfff6e2}); for(let i = -1; i <= 1; i++) for(let j = -1; j <= 1; j++){ const l = new THREE.Mesh(new THREE.BoxGeometry(18, .6, 6), lampM); l.position.set(cx + i * 70, floorY + H - .4, cz + j * 70); room.add(l); }
  const random = mulberry(5150), R = (a, b) => a + random() * (b - a);
  for(const [ox, oz] of [[-95, -20], [95, 30], [-30, 105], [70, -100]]){   // autres tables, avec quelques décors posés
    const x = cx + ox, z = cz + oz, w = R(44, 60), d = R(30, 44);
    box(w, TT, d, [edgeM, edgeM, tableTop, edgeM, edgeM, edgeM], x, top - TT / 2, z, true);
    for(const sx of [-1, 1]) for(const sz of [-1, 1]) box(1.6, LEG, 1.6, legM, x + sx * (w / 2 - 2.5), top - TT - LEG / 2, z + sz * (d / 2 - 2.5));
    box(w - 4, .2, d - 4, new THREE.MeshStandardMaterial({color:[0x6b6150, 0x5c6a4a, 0x7a6f62][Math.floor(random() * 3)], roughness:1}), x, top + .1, z);
    for(let k = 0; k < 5; k++) box(R(2, 6), R(2, 9), R(2, 6), new THREE.MeshStandardMaterial({color:[0x5a5650, 0x46423c, 0x6e6658][k % 3], roughness:.9}), x + R(-w / 3, w / 3), top + 1, z + R(-d / 3, d / 3), true).position.y = top + .2 + R(1, 4.5);
  }
  const vit = new THREE.Group(); vit.position.set(cx + 40, floorY, cz - S / 2 + 10); room.add(vit);   // vitrine éclairée
  const frameM = new THREE.MeshStandardMaterial({color:0x1e1e20, roughness:.4, metalness:.5}), glowM = new THREE.MeshBasicMaterial({color:0x8a8478});
  const vb = (sx, sy, sz, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); o.position.set(x, y, z); vit.add(o); };
  vb(46, 74, 16, glowM, 0, 37, 0); vb(48, 2, 18, frameM, 0, 1, 0); vb(48, 2, 18, frameM, 0, 75, 0);
  for(let s = 1; s < 5; s++){ vb(46, .5, 16, frameM, 0, s * 15, .2); for(let k = 0; k < 9; k++) vb(1.2, R(1.6, 2.6), 1.2, frameM, -20 + k * 5 + R(-1, 1), s * 15 + 1.3, R(-4, 4)); }
  tableModeApply();
}
function tableModeApply(){
  const t = AM.wxName === 'table';
  if(AM.outdoor) AM.outdoor.visible = !t; if(AM.room) AM.room.visible = t;
  if(AM.dome) AM.dome.visible = !t; if(AM.ring) AM.ring.visible = !t;
  if(typeof R3 !== 'undefined' && R3 && R3.renderer) R3.renderer.shadowMap.needsUpdate = true;
}

// ---------- Horizon : dôme de ciel + anneau de collines et de fumées ----------
const SKYS = {   // couleur du zénith, nuages, lueur des incendies, étoiles, intensité de l'astre
  standard:{top:0x39445a, cloud:.45, fire:.55, stars:0, sunI:.45},
  jour:{top:0x6f9acb, cloud:.35, fire:.12, stars:0, sunI:1},
  crepuscule:{top:0x2e2f4e, cloud:.5, fire:.75, stars:.2, sunI:.9},
  nuit:{top:0x03050d, cloud:.25, fire:1, stars:1, sunI:.55},
  orage:{top:0x151a20, cloud:1, fire:.3, stars:0, sunI:0},
  cendres:{top:0x3a1c14, cloud:.9, fire:1.3, stars:0, sunI:.15},
  table:{top:0x9c9384, cloud:0, fire:0, stars:0, sunI:0}
};
const SKY_VS = 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w * .9999; }';
const SKY_FS = [
  'varying vec3 vD; uniform vec3 uTop, uHor, uSunDir, uSunCol; uniform float uCloud, uStars, uFire, uSunI, uFlash, uT, uLin; uniform vec4 uFires[6];',
  'float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
  'float nz(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }',
  'float fbm(vec2 p){ float a = .5, s = 0.; for(int i = 0; i < 5; i++){ s += a * nz(p); p *= 2.03; a *= .5; } return s; }',
  'void main(){',
  '  vec3 d = normalize(vD); float h = d.y; float az = atan(d.z, d.x);',
  '  vec3 col = mix(uHor, uTop, pow(clamp(h, 0., 1.), .45));',
  '  col = mix(col, uHor * 1.12, exp(-max(h, 0.) * 7.) * .45);',
  '  vec2 cp = d.xz / (max(h, 0.) + .22) * 1.3 + vec2(uT * .006, uT * .002);',
  '  float cl = fbm(cp * 1.4); float dens = smoothstep(.62 - uCloud * .3, .95, cl) * smoothstep(-.02, .22, h) * clamp(uCloud * 1.25, 0., 1.);',
  '  col = mix(col, mix(uTop * .55 + uHor * .25, uHor * 1.05, 1. - cl), dens * .85);',
  '  if(uStars > 0. && h > .05){ vec2 sp = floor(d.xz / (h + .3) * 210.); float s = step(.9965, h21(sp)); col += vec3(.85, .9, 1.) * s * uStars * smoothstep(.05, .4, h) * (1. - dens); }',
  '  float sd = max(dot(d, normalize(uSunDir)), 0.); float disc = smoothstep(.9992, .9997, sd); float glow = pow(sd, 48.) * .45 + pow(sd, 6.) * .12;',
  '  col += uSunCol * (disc * 1.6 + glow) * uSunI * (1. - dens * .85) * step(0., h + .02);',
  '  float fg = 0.;',
  '  for(int i = 0; i < 6; i++){ float da = az - uFires[i].x; da = atan(sin(da), cos(da)); float fl = .72 + .28 * sin(uT * (3. + float(i)) + float(i) * 2.3) * sin(uT * 1.7 + float(i)); fg += uFires[i].y * fl * exp(-da * da / uFires[i].z) * exp(-max(h, 0.) * uFires[i].w); }',
  '  col += vec3(1., .42, .1) * fg * uFire * (.35 + .65 * (1. - uSunI * .6));',
  '  col += vec3(.55, .65, 1.) * uFlash * (dens * 1.6 + .25) * smoothstep(-.1, .2, h);',
  '  gl_FragColor = vec4(mix(col, pow(max(col, vec3(0.)), vec3(2.2)), uLin), 1.);',
  '}'
].join('\n');

function ringTexture(){
  const W = 2048, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), random = mulberry(8123), R = (a, b) => a + random() * (b - a);
  g.fillStyle = '#fff';
  const ph = [R(0, 6), R(0, 6), R(0, 6)], hill = x => 120 + 26 * Math.sin(x / W * 6.28 * 3 + ph[0]) + 16 * Math.sin(x / W * 6.28 * 7 + ph[1]) + 9 * Math.sin(x / W * 6.28 * 17 + ph[2]);
  g.beginPath(); g.moveTo(0, H); for(let x = 0; x <= W; x += 4) g.lineTo(x, H - hill(x)); g.lineTo(W, H); g.closePath(); g.fill();
  // silhouettes posées sur la crête : pans de mur, clochers, poteaux, arbres brisés
  for(let i = 0; i < 70; i++){
    const x = R(0, W), top = H - hill(x), k = random();
    if(k < .35){ const w = R(14, 34), h = R(14, 38); g.fillRect(x, top - h, w, h + 4); g.clearRect(x + R(2, w - 6), top - h, R(3, 8), R(3, 9)); }
    else if(k < .5){ g.fillRect(x, top - R(34, 60), 6, 60); g.beginPath(); g.moveTo(x - 4, top - 40); g.lineTo(x + 3, top - R(60, 80)); g.lineTo(x + 10, top - 40); g.fill(); }
    else if(k < .75){ g.fillRect(x, top - R(26, 44), 2, 50); g.fillRect(x - 8, top - R(26, 40), 18, 2); }
    else { g.lineWidth = 2; g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(x, top + 3); g.lineTo(x + R(-3, 3), top - R(18, 34)); g.moveTo(x, top - 14); g.lineTo(x + R(8, 16), top - R(26, 40)); g.moveTo(x, top - 10); g.lineTo(x - R(8, 14), top - R(20, 34)); g.stroke(); }
  }
  // colonnes de fumée au-dessus des foyers d'incendie (mêmes azimuts que les lueurs du ciel)
  AM.fires.forEach(f => { const x = f.az / (Math.PI * 2) * W; for(let k = 0; k < 26; k++){ const t = k / 26, y = H - hill(x) - t * 125, rad = 9 + t * 22; g.fillStyle = 'rgba(255,255,255,' + (.22 * (1 - t * .6)) + ')'; g.beginPath(); g.arc(x + Math.sin(t * 5 + f.az) * 8 * t + t * 22, y, rad, 0, 7); g.fill(); } });
  g.globalCompositeOperation = 'destination-in'; const fd = g.createLinearGradient(0, H * .5, 0, H); fd.addColorStop(0, 'rgba(0,0,0,1)'); fd.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = fd; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over';   // le pied des collines se fond dans la brume
  return c;
}
function skyInit(){
  const rnd = mulberry(555);
  AM.fires = [0.35, 1.5, 2.55, 3.6, 4.5, 5.5].map(a => ({az:a + (rnd() - .5) * .3, s:.7 + rnd() * .5, w:.012 + rnd() * .012, fall:10 + rnd() * 14}));
  const sk = SKYS[AM.wxName] || SKYS.standard; AM.sky = {top:new THREE.Color(sk.top), cloud:sk.cloud, fire:sk.fire, stars:sk.stars, sunI:sk.sunI};
  const u = {uTop:{value:new THREE.Color(sk.top)}, uHor:{value:new THREE.Color()}, uSunDir:{value:new THREE.Vector3(0, 1, 0)}, uSunCol:{value:new THREE.Color(1, 1, 1)}, uCloud:{value:sk.cloud}, uStars:{value:sk.stars}, uFire:{value:sk.fire}, uSunI:{value:sk.sunI}, uFlash:{value:0}, uT:{value:0}, uLin:AM.lin, uFires:{value:AM.fires.map(f => new THREE.Vector4(f.az, f.s, f.w, f.fall))}};
  const dome = new THREE.Mesh(new THREE.SphereGeometry(350, 32, 20), new THREE.ShaderMaterial({uniforms:u, vertexShader:SKY_VS, fragmentShader:SKY_FS, side:THREE.BackSide, depthWrite:false, fog:false}));
  dome.renderOrder = -20; dome.frustumCulled = false; R3.scene.add(dome); AM.dome = dome; AM.skyU = u;
  const tex = new THREE.CanvasTexture(ringTexture()); tex.wrapS = THREE.RepeatWrapping; tex.anisotropy = 4;
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(300, 300, 90, 64, 1, true), new THREE.MeshBasicMaterial({map:tex, color:0x222222, transparent:true, side:THREE.BackSide, depthWrite:false, fog:false}));
  ring.renderOrder = -10; ring.frustumCulled = false; R3.scene.add(ring); AM.ring = ring;
  tableModeApply();
}
function skyFrame(dt){
  if(!AM.dome) return; const u = AM.skyU, sk = SKYS[AM.wxName] || SKYS.standard, k = Math.min(1, dt * 1.6), cam = R3.camera;
  AM.dome.position.copy(cam.position); AM.ring.position.set(cam.position.x, 15, cam.position.z);
  AM.sky.top.lerp(new THREE.Color(sk.top), k); for(const p of ['cloud', 'fire', 'stars', 'sunI']) AM.sky[p] += (sk[p] - AM.sky[p]) * k;
  u.uTop.value.copy(AM.sky.top); u.uHor.value.copy(R3.scene.fog.color); u.uCloud.value = AM.sky.cloud; u.uFire.value = AM.sky.fire; u.uStars.value = AM.sky.stars; u.uSunI.value = AM.sky.sunI;
  u.uSunDir.value.copy(R3.sun.position).normalize(); u.uSunCol.value.copy(R3.sun.color); u.uT.value = performance.now() / 1000; u.uFlash.value = AM.flash || 0;
  AM.ring.material.color.copy(R3.scene.fog.color).multiplyScalar(0.55);
}
