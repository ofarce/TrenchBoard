'use strict';
// ===== Vue 3D (Three.js) =====
// Le plateau est rendu en 3D (terrain en volume, figurines). Les surcouches 2D du jeu (cases de déplacement, lignes de vue,
// cibles, tirs rouges, zones) restent dessinées sur le canvas 2D, appliqué comme texture transparente posée sur le sol.
// Pions-portraits, marqueurs et textes flottants sont des éléments HTML projetés à l'écran.

let VIEW3D = false;
try { VIEW3D = typeof THREE !== 'undefined' && localStorage.getItem('tc_view3d') !== '0'; } catch(e){ VIEW3D = typeof THREE !== 'undefined'; }
let R3 = null;

function init3d(){
  const wrap = document.getElementById('boardwrap');
  const el = document.createElement('canvas'); el.id = 'cv3'; wrap.appendChild(el);
  const badges = document.createElement('div'); badges.id = 'badges'; wrap.appendChild(badges);
  const renderer = new THREE.WebGLRenderer({canvas:el, antialias:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x15130f); scene.fog = new THREE.Fog(0x15130f, 75, 150);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.5, 400);
  scene.add(new THREE.HemisphereLight(0xfff1d6, 0x3a3226, 0.85));
  const sun = new THREE.DirectionalLight(0xffefd0, 0.7); sun.position.set(-8, 30, 4); sun.target.position.set(18, 0, 18); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = -30; sc.right = 30; sc.top = 30; sc.bottom = -30; sc.near = 1; sc.far = 90; sun.shadow.bias = -0.0006;
  scene.add(sun); scene.add(sun.target);
  const tex = new THREE.CanvasTexture(cv); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 4;
  const overlay = new THREE.Mesh(new THREE.PlaneGeometry(BW, BH).rotateX(-Math.PI/2), new THREE.MeshBasicMaterial({map:tex, transparent:true, depthWrite:false}));
  overlay.position.set(BW/2, 0.04, BH/2); overlay.renderOrder = 2; scene.add(overlay);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 8, 40).rotateX(Math.PI/2), new THREE.MeshBasicMaterial({color:0xffffff})); ring.visible = false; scene.add(ring);
  const hl = new THREE.Mesh(new THREE.TorusGeometry(1, 0.1, 8, 40).rotateX(Math.PI/2), new THREE.MeshBasicMaterial({color:0xffeb50})); hl.visible = false; scene.add(hl);
  R3 = {renderer, scene, camera, el, badges, tex, overlay, ring, hl, world:null, worldKey:null, figs:new Map(), badgeEls:new Map(), fxEls:new Map(), cacheMeshes:[], objMeshes:[], proxies:[], ray:new THREE.Raycaster(), W:0, H:0,
        cam:{yaw:0, el:0.95, dist:46, tx:BW/2, tz:BH/2 + 1}, drag:null};
  bind3d();
  setView(VIEW3D);
}
function setView(on){
  VIEW3D = on && typeof THREE !== 'undefined'; try { localStorage.setItem('tc_view3d', VIEW3D ? '1' : '0'); } catch(e){}
  if(VIEW3D && !R3) init3d();
  if(cv) cv.style.display = VIEW3D ? 'none' : 'block';
  if(R3){ R3.el.style.display = VIEW3D ? 'block' : 'none'; R3.badges.style.display = VIEW3D ? 'block' : 'none'; }
  const b = document.getElementById('view3d'); if(b) b.textContent = VIEW3D ? 'Vue 2D' : 'Vue 3D';
  const h = document.querySelector('header h1'); if(h) h.textContent = 'Trench Crusade — ' + (VIEW3D ? 'vue 3D' : 'vue de dessus');
}

// ---------- Caméra et entrées ----------
function bind3d(){
  const el = R3.el, cam = R3.cam;
  const ndc = e => { const r = el.getBoundingClientRect(); return {x:((e.clientX - r.left)/r.width)*2 - 1, y:-((e.clientY - r.top)/r.height)*2 + 1}; };
  const pick = e => {
    const p = ndc(e); R3.ray.setFromCamera(p, R3.camera);
    const hit = R3.ray.intersectObjects(R3.proxies, false)[0];
    if(hit && hit.object.userData.at) return {x:hit.object.userData.at.x, y:hit.object.userData.at.y};
    const pt = new THREE.Vector3(); if(!R3.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), pt)) return null;
    return {x:Math.max(0, Math.min(BW, pt.x)), y:Math.max(0, Math.min(BH, pt.z))};
  };
  R3.pick = pick;
  el.addEventListener('mousedown', e => { R3.drag = {b:e.button, x:e.clientX, y:e.clientY, moved:false}; });
  window.addEventListener('mouseup', e => {
    const d = R3.drag; R3.drag = null; if(!d || e.target !== el) return;
    if(!d.moved && d.b === 0 && G){ const p = pick(e); if(p) boardClick(p.x, p.y); }
    if(!d.moved && d.b === 2 && G && G.act && !G.busy && G.mode){ G.mode = null; G.reachCells = []; refresh(); }
  });
  el.addEventListener('mousemove', e => {
    const d = R3.drag;
    if(d && (e.buttons & 3)){
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      if(!d.moved && Math.hypot(dx, dy) < 5) return; d.moved = true; d.x = e.clientX; d.y = e.clientY;
      if(d.b === 0){ cam.yaw -= dx*0.006; cam.el = Math.max(0.28, Math.min(1.45, cam.el + dy*0.005)); }
      else { const k = cam.dist*0.0016, c = Math.cos(cam.yaw), s = Math.sin(cam.yaw); cam.tx = Math.max(0, Math.min(BW, cam.tx + (-dx*c - dy*s)*k)); cam.tz = Math.max(0, Math.min(BH, cam.tz + (dx*s - dy*c)*k)); }
      return;
    }
    if(!G) return; const p = pick(e); if(p){ G.hover = p; updateHover(); }
  });
  el.addEventListener('contextmenu', e => e.preventDefault());
  el.addEventListener('wheel', e => { e.preventDefault(); cam.dist = Math.max(16, Math.min(95, cam.dist*Math.exp(e.deltaY*0.0012))); }, {passive:false});
  el.addEventListener('dblclick', () => { cam.yaw = 0; cam.el = 0.95; cam.dist = 46; cam.tx = BW/2; cam.tz = BH/2 + 1; });
}

// ---------- Monde ----------
const mat3 = (c, r = 0.9) => new THREE.MeshStandardMaterial({color:c, roughness:r, metalness:0.05});
function build3dWorld(){
  if(R3.world){ R3.scene.remove(R3.world); R3.world.traverse(o => { if(o.geometry) o.geometry.dispose(); }); }
  if(!G.layer || G.layer.w !== cv.width || G.layer.src !== G.terrain){ G.layer = buildTerrainLayer(); G.layer.src = G.terrain; }
  const w = new THREE.Group(); R3.world = w; R3.worldKey = G.terrain; R3.cacheMeshes = []; R3.objMeshes = [];
  // sol
  const gc = document.createElement('canvas'); gc.width = G.layer.c.width; gc.height = G.layer.c.height; const gg = gc.getContext('2d'); gg.fillStyle = '#4a4436'; gg.fillRect(0, 0, gc.width, gc.height); gg.drawImage(G.layer.c, 0, 0);
  const gt = new THREE.CanvasTexture(gc); gt.encoding = THREE.sRGBEncoding; gt.anisotropy = 8;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(BW, BH).rotateX(-Math.PI/2), new THREE.MeshLambertMaterial({map:gt}));
  ground.position.set(BW/2, 0, BH/2); ground.receiveShadow = true; w.add(ground);
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI/2), mat3(0x1d1a14, 1)); outer.position.set(BW/2, -0.05, BH/2); outer.receiveShadow = true; w.add(outer);
  const rim = new THREE.Mesh(new THREE.BoxGeometry(BW + 1, 0.5, BH + 1), mat3(0x2a251c)); rim.position.set(BW/2, -0.27, BH/2); w.add(rim);
  let seed = 11; G.terrain.forEach(t => { seed = (seed*31 + Math.round(t.x*10) + Math.round(t.y*17)) | 0; }); const rnd = mulberry(seed), R = (a, b) => a + rnd()*(b - a);
  const add = (geo, m, x, y, z, cast = true) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; w.add(o); return o; };
  const wallMats = [mat3(0x8d8a7f), mat3(0x7c796e), mat3(0x9a968a)];
  for(const t of G.terrain){
    const horiz = t.w >= t.h;
    if(t.k === 'wall'){
      const len = horiz ? t.w : t.h, n = Math.max(1, Math.round(len/1.15)), seg = len/n;
      for(let i = 0; i < n; i++){
        const hgt = rnd() < 0.18 ? R(0.5, 0.9) : R(1.3, 2.0), c = (i + .5)*seg;
        const geo = horiz ? new THREE.BoxGeometry(seg*0.98, hgt, t.h) : new THREE.BoxGeometry(t.w, hgt, seg*0.98);
        add(geo, wallMats[(rnd()*3) | 0], horiz ? t.x + c : t.x + t.w/2, hgt/2, horiz ? t.y + t.h/2 : t.y + c);
        if(rnd() < 0.5){ const s = R(0.2, 0.4); add(new THREE.BoxGeometry(s, s*0.7, s), mat3(0x6b685e), (horiz ? t.x + c : t.x + t.w/2) + R(-0.4, 0.4), hgt + s*0.3, (horiz ? t.y + t.h/2 : t.y + c) + R(-0.4, 0.4)); }
      }
    } else if(t.k === 'rubble'){
      const n = Math.round(t.w*t.h*1.1);
      for(let i = 0; i < n; i++){ const s = R(0.18, 0.5), g = new THREE.DodecahedronGeometry(s, 0); const m = add(g, mat3([0x7a6e5c, 0x6b6050, 0x8a7d68][(rnd()*3) | 0], 1), t.x + R(0.2, t.w - 0.2), s*0.5, t.y + R(0.2, t.h - 0.2)); m.rotation.set(R(0, 3), R(0, 3), R(0, 3)); m.scale.y = 0.6; }
      for(let i = 0; i < 3; i++){ const m = add(new THREE.BoxGeometry(R(0.8, 1.6), 0.08, 0.18), mat3(0x6e5636), t.x + R(0.5, t.w - 0.5), R(0.15, 0.4), t.y + R(0.5, t.h - 0.5)); m.rotation.set(R(-0.2, 0.2), R(0, 3), R(-0.2, 0.2)); }
    } else if(t.k === 'low'){
      const len = horiz ? t.w : t.h, n = Math.max(1, Math.round(len/0.9)), seg = len/n;
      for(let row = 0; row < 2; row++) for(let i = 0; i < n; i++){
        const c = (i + .5)*seg + (row ? seg*0.25 : 0); if(c > len) continue;
        const geo = new THREE.BoxGeometry(horiz ? seg*0.92 : Math.max(t.w, 0.6)*(row ? 0.8 : 1), 0.3, horiz ? Math.max(t.h, 0.6)*(row ? 0.8 : 1) : seg*0.92);
        const m = add(geo, mat3([0xa38c5f, 0x9a8456, 0xb09868][(rnd()*3) | 0], 1), horiz ? t.x + c : t.x + t.w/2, 0.15 + row*0.28, horiz ? t.y + t.h/2 : t.y + c); m.scale.set(1, 1, 1);
      }
    } else if(t.k === 'wire'){
      const len = horiz ? t.w : t.h, posts = Math.max(2, Math.round(len/2.5) + 1);
      for(let i = 0; i < posts; i++){ const c = i/(posts - 1)*len; add(new THREE.CylinderGeometry(0.06, 0.07, 1.0, 6), mat3(0x3b2c1c), horiz ? t.x + c : t.x + t.w/2, 0.5, horiz ? t.y + t.h/2 : t.y + c); }
      for(const hh of [0.3, 0.55, 0.8]){ const pts = []; for(let i = 0; i <= len*3; i++){ const c = i/3, z = (i % 2 ? 0.3 : -0.3); pts.push(horiz ? new THREE.Vector3(t.x + c, hh, t.y + t.h/2 + z) : new THREE.Vector3(t.x + t.w/2 + z, hh, t.y + c)); } w.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({color:0xb8b2a8}))); }
    } else if(t.k === 'crater'){
      const m = new THREE.Mesh(new THREE.TorusGeometry(Math.min(t.w, t.h)/2, 0.16, 6, 28).rotateX(Math.PI/2), mat3(0x5a4d3a, 1)); m.position.set(t.x + t.w/2, 0.1, t.y + t.h/2); m.scale.z = t.h/t.w; m.castShadow = true; w.add(m);
    } else if(t.k === 'trench'){
      add(new THREE.BoxGeometry(t.w, 0.25, 0.3), mat3(0x4a3d2a), t.x + t.w/2, 0.12, t.y); add(new THREE.BoxGeometry(t.w, 0.25, 0.3), mat3(0x4a3d2a), t.x + t.w/2, 0.12, t.y + t.h);
    }
  }
  // décors
  for(const d of (G.layer.items || [])){
    if(d.k === 'cross'){ const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.0, 0.12), mat3(0x8b6b3d))); const a = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.12, 0.12), mat3(0x8b6b3d)); a.position.y = 0.25; g.add(a); g.position.set(d.x, 0.5, d.y); g.rotation.set(R(-0.15, 0.15), R(0, 3), R(-0.2, 0.2)); g.traverse(o => { o.castShadow = true; }); w.add(g); }
    else if(d.k === 'tree'){ const g = new THREE.Group(); const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.2, 2.6, 7), mat3(0x2a2018)); tr.position.y = 1.3; g.add(tr); for(let i = 0; i < 5; i++){ const b = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.07, 1.3, 5), mat3(0x2a2018)); const a = R(0, 6.28); b.position.set(Math.cos(a)*0.4, 2.0 + R(0, 0.6), Math.sin(a)*0.4); b.rotation.set(Math.sin(a)*0.9, 0, -Math.cos(a)*0.9); g.add(b); } g.position.set(d.x, 0, d.y); g.traverse(o => { o.castShadow = true; }); w.add(g); }
    else if(d.k === 'barrel'){ add(new THREE.CylinderGeometry(0.4, 0.4, 0.85, 12), mat3(0x6b4a2b), d.x, 0.43, d.y); }
    else { for(let i = 0; i < 4; i++){ const m = add(new THREE.BoxGeometry(R(0.3, 0.8), 0.06, 0.12), mat3(i % 2 ? 0x6e5636 : 0x7b7a72), d.x + R(-0.5, 0.5), 0.05, d.y + R(-0.4, 0.4)); m.rotation.y = R(0, 3); } }
  }
  R3.scene.add(w);
}
function sync3dProps(){
  // caisses de ravitaillement
  (G.caches || []).forEach((c, i) => {
    let m = R3.cacheMeshes[i];
    if(!m){ const g = new THREE.Group(); const box = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.2, 1.5), mat3(0x9a7040)); box.position.y = 0.6; box.castShadow = true; g.add(box); const band = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.2, 1.56), mat3(0xc9a15a)); band.position.y = 0.6; g.add(band); const px_ = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.2, 1.5), new THREE.MeshBasicMaterial({visible:false})); px_.position.y = 0.6; px_.userData.at = {x:c.x, y:c.y}; g.add(px_); g.position.set(c.x, 0, c.y); R3.scene.add(g); m = R3.cacheMeshes[i] = {g, proxy:px_}; }
    m.g.visible = !!c.alive; m.proxy.userData.cache = c;
  });
  // objectifs : mât et fanion
  (G.objectives || []).forEach((o, i) => {
    let m = R3.objMeshes[i];
    if(!m){ const g = new THREE.Group(); const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.4, 6), mat3(0x4a3d2a)); pole.position.y = 1.7; g.add(pole); const flag = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.7, 0.04), new THREE.MeshStandardMaterial({color:0xe8d27a, side:THREE.DoubleSide})); flag.position.set(0.62, 3.0, 0); g.add(flag); g.position.set(o.cx, 0, o.cy); g.traverse(x => { x.castShadow = true; }); R3.scene.add(g); m = R3.objMeshes[i] = {g, flag}; }
    const c = claimControl(o); m.flag.material.color.set(c < 0 ? '#e8d27a' : OWNER_COL[c]);
  });
}

// ---------- Modèles 3D (GLB) ----------
// Les fichiers sont exportés des STL à l'échelle 1 mm ; plusieurs pièces assemblées dans le même repère.
// keys : un fichier (ou plusieurs variantes de sculpture, choisies par numéro de modèle) ; files : chemins GLB de secours ; paint : fonction de peinture
const G3 = (keys, pal, extra) => Object.assign({keys, dir:'gen', scale:1/25.4, rotY:0, tint:0xb8a88c, paint:sc => paintFigure(sc, PAL[pal])}, extra || {});
const MODEL3D = {
  'Praetor':{keys:['praetor'], files:{praetor:['praetor/body.glb', 'praetor/tail.glb', 'praetor/wings.glb']}, scale:1/25.4, rotY:Math.PI, tint:0xb8a88c, paint:paintPraetor},
  'Sorcerer':{keys:['sorcerer'], scale:1/25.4, rotY:0, tint:0xb8a88c, paint:sc => paintFigure(sc, PAL.sorcerer)},
  'Yoke Fiend':{keys:['yokefiend_1', 'yokefiend_2', 'yokefiend_3'], scale:1/25.4, rotY:0, tint:0xb8a88c, paint:sc => paintFigure(sc, PAL.yoke)},
  'Wretched':{keys:['wretched'], scale:1/25.4, rotY:0, tint:0xb8a88c, paint:sc => paintFigure(sc, PAL.wretched)},
  'Hell Knight':{keys:['hellknight_1', 'hellknight_2', 'hellknight_3'], scale:1/25.4, rotY:0, tint:0xb8a88c, paint:sc => paintFigure(sc, PAL.hell)},
};
Object.assign(MODEL3D, {
  'Stigmatic Nun':G3(['stigmaticnun'], 'nun'),
  'Plague Knight':G3(['plagueknight'], 'grail'),
  'Executor':G3(['plagueknight'], 'grail', {scale:1.12/25.4}),
  'Corpse Guard':G3(['corpseguard_1', 'corpseguard_2'], 'grail'),
  'Bereaved':G3(['thrall_1', 'thrall_2', 'thrall_3', 'thrall_4'], 'thrall'),
  'Hounds of the Black Grail':G3(['hound_1', 'hound_2'], 'hound'),
  'Heretic Priest':G3(['hereticpriest'], 'priest'),
  'Heretic Chorister':G3(['chorister'], 'chorister'),
  'Barbed Wire Banshee':G3(['chorister'], 'chorister'),
  'Artillery Witch':G3(['artillerywitch'], 'witch'),
  'Artillery Witches of Mammon':G3(['artillerywitch'], 'witch'),
  'Heretic Priest of Mammon':G3(['hereticpriest'], 'priest'),
  'War Wolf Assault Beast':G3(['warwolf'], 'wolf'),
  'Anointed Heavy Infantry':G3(['anointed_flamer', 'anointed_axe'], 'anointed'),
  'Heretic Trooper':G3(['trooper_1', 'trooper_2', 'trooper_3'], 'trooper'),
  'Yeoman':G3(['yeoman2_1', 'yeoman2_2', 'yeoman2_3', 'yeoman2_4', 'yeoman_b1', 'yeoman_b2', 'yeoman_b3', 'yeoman_s2', 'yeoman_s3'], 'yeoman'),
  'Lieutenant':G3(['lieutenant'], 'officer'),
  'Master Assassin':G3(['yubazi'], 'sultan'),
  'Yüzbaşı Captain':G3(['yubazi'], 'sultan'),
  'Sultanate Assassin':G3(['assassin'], 'assassin'),
  'Dervish':G3(['azeb_1', 'azeb_2', 'azeb_3', 'azeb_4'], 'azeb'),
  'Azeb':G3(['azeb_1', 'azeb_2', 'azeb_3', 'azeb_4'], 'azeb'),
  'Sultanate Sapper':G3(['sapper'], 'sapper'),
  'Assassin Acolyte':G3(['janissary_1', 'janissary_2', 'janissary_3', 'janissary_4'], 'janissary'),
  'Janissary':G3(['janissary_1', 'janissary_2', 'janissary_3', 'janissary_4'], 'janissary'),
  'Janissary Officer':G3(['janissary_1', 'janissary_2', 'janissary_3', 'janissary_4'], 'janissary'),
  'Sniper Priest':G3(['sniper_mg', 'sniper_s'], 'cleric'),
  'Trench Cleric':G3(['trenchcleric'], 'cleric2'),
  'Lector':G3(['trenchcleric'], 'cleric2'),
  'Combat Engineer':G3(['engineer'], 'yeoman'),
  'Mechanized Heavy Infantry':G3(['mhi_mg', 'mhi_polearm', 'mhi_hammer'], 'mhi'),
  'Shocktrooper':G3(['shock_1', 'shock_2', 'shock_3', 'shock_4'], 'shock'),
  'Communicant':G3(['communicant'], 'communicant'),
  'Lazarist Communicant':G3(['communicant'], 'communicant'),
  'Lazarist Communicant of the Flock':G3(['communicant'], 'communicant'),
  'Communicant Anti-Tank Hunter':G3(['communicant'], 'communicant'),
});
MODEL3D['Survivor Yeoman'] = MODEL3D['Yeoman'];   // même modèle que le Yeoman classique
const modelKey = u => { const spec = MODEL3D[u.def.n] || MODEL3D[u.def.n.replace(/\s*\(.*\)\s*$/, '')]; return spec ? {key:spec.keys[u.id % spec.keys.length], spec} : null; };
// Palettes des figurines de la Cour (peinture par zone : pieds, tissu bas, armure, tête, cornes, armes éloignées du corps)
const PAL = {
  sorcerer:{foot:0x2a1f2a, horn:0xd2c6aa, metal:0xb4b8c0, skin:0xb8a2ad, cloth:0x5a1f44, cloth2:0x7e2c40, armor:0x3b2a45},
  yoke:{foot:0x2a2420, horn:0xcfc4a6, metal:0x8d9399, skin:0x8f7766, cloth:0x4a3a30, cloth2:0x6a5040, armor:0x5a4a44},
  wretched:{foot:0x3a3028, horn:0xcfc4a6, metal:0x7d8288, skin:0xc3ad94, cloth:0x7a6850, cloth2:0x5d4c3a, armor:0x6e5e4a},
  hell:{foot:0x1f1a1c, horn:0xcfc4a6, metal:0x9ea5ad, skin:0xa38d82, cloth:0x7a1c1c, cloth2:0x4a1214, armor:0x3b3437},
  nun:{foot:0x3a2f2a, horn:0xe6e0d2, metal:0x9aa0a8, skin:0xd9bca6, cloth:0xd8d2c4, cloth2:0xa87878, armor:0x8a8a86},
  grail:{foot:0x2b2b25, horn:0xcfc7a3, metal:0x8b8f8a, skin:0x9aa584, cloth:0x4d5a3f, cloth2:0x6b6a45, armor:0x4a4f4a},
  thrall:{foot:0x3a3a30, horn:0xbdb79a, metal:0x7d807a, skin:0x9ea58a, cloth:0x5a5a40, cloth2:0x6e6a50, armor:0x66684f},
  hound:{foot:0x2e3328, horn:0xcfc7a3, metal:0x8b8f8a, skin:0x7e8a70, cloth:0x6a7660, cloth2:0x56624c, armor:0x626e58},
  priest:{foot:0x201818, horn:0xc9a24a, metal:0xa8a8a8, skin:0xb89a88, cloth:0x4a1818, cloth2:0x2a1414, armor:0x35302e},
  chorister:{foot:0x201a22, horn:0xcfc4a6, metal:0x9a9aa2, skin:0xcdb8a8, cloth:0x3a2a3a, cloth2:0x5a3a4a, armor:0x2e2430},
  witch:{foot:0x201a1a, horn:0xcfc4a6, metal:0xb08a40, skin:0xb89a88, cloth:0x3a3030, cloth2:0x55403a, armor:0x4a3c34},
  wolf:{foot:0x2a2018, horn:0xcfc4a6, metal:0x8a8a8a, skin:0x6b4a34, cloth:0x6b4a34, cloth2:0x4f3626, armor:0x4a4440},
  anointed:{foot:0x1f1c1c, horn:0x4b4a4a, metal:0x8f949a, skin:0x7a5a4a, cloth:0x7a2020, cloth2:0x4a1818, armor:0x4b4a4a},
  trooper:{foot:0x2a2620, horn:0x555a50, metal:0x6e7378, skin:0xc3a58f, cloth:0x5a5e50, cloth2:0x6a6a56, armor:0x4b4f45},
  yeoman:{foot:0x2a2420, horn:0x5e6258, metal:0x77797c, skin:0xd2b39c, cloth:0x3a4a63, cloth2:0x57493a, armor:0x6b5e4a},
  sultan:{foot:0x2a2018, horn:0xe0d6c0, metal:0xb0b4b8, skin:0xb58b6c, cloth:0x2f4a6b, cloth2:0x8a2f2a, armor:0x7a6a4a},
  assassin:{foot:0x1f1c1c, horn:0x2a2a30, metal:0x9aa0a8, skin:0xa87c60, cloth:0x2a2a30, cloth2:0x5a1c1c, armor:0x3a3a40},
  azeb:{foot:0x2a2018, horn:0xe0d6c0, metal:0x8a8d90, skin:0xa87c60, cloth:0x6a5a40, cloth2:0x3a4a5a, armor:0x5a4a30},
  sapper:{foot:0x2a2018, horn:0x5a4a30, metal:0x8a8d90, skin:0xa87c60, cloth:0x5a4a30, cloth2:0x3a2f20, armor:0x6b5b3a},
  janissary:{foot:0x2a2018, horn:0xe0d6c0, metal:0xb0b4b8, skin:0xb58b6c, cloth:0x8a2424, cloth2:0x2f4a6b, armor:0x6a5a3a},
  officer:{foot:0x2a2420, horn:0x2f3d5a, metal:0x8a8d90, skin:0xd2b39c, cloth:0x2f3d5a, cloth2:0x57493a, armor:0x3f4a5f},
  cleric:{foot:0x2a2420, horn:0x3b3a3a, metal:0x77797c, skin:0xd2b39c, cloth:0x3b3a3a, cloth2:0x7a6a4a, armor:0x4a4a4a},
  cleric2:{foot:0x2a2420, horn:0xa89a80, metal:0x9a9a9a, skin:0xd2b39c, cloth:0xa89a80, cloth2:0x7a1c1c, armor:0x8a7c66},
  mhi:{foot:0x2a2a2c, horn:0x5a5f66, metal:0x77797c, skin:0xd2b39c, cloth:0x3a4a63, cloth2:0x57493a, armor:0x5a5f66},
  shock:{foot:0x2a2420, horn:0x4b4f45, metal:0x77797c, skin:0xd2b39c, cloth:0x4f5b45, cloth2:0x6b5e4a, armor:0x5a5240},
  communicant:{foot:0x2e2822, horn:0xcfc7a3, metal:0x8c9096, skin:0xb59a85, cloth:0x6b5b48, cloth2:0x4f4234, armor:0x7a7468},
};
function paintFigure(scenes, P){
  const root = scenes[0], B = new THREE.Box3().setFromObject(root), hw = (B.max.x - B.min.x)/2, cx = (B.max.x + B.min.x)/2;
  paintVertices(root, (c, x, y, z) => {
    const t = (y - B.min.y)/(B.max.y - B.min.y), lat = Math.abs(x - cx)/hw, patch = Math.sin(x*0.45)*Math.sin(y*0.6 + z*0.3);
    if(t < 0.07) c.set(P.foot);
    else if(t > 0.9) c.set(P.horn);
    else if(lat > 0.8 && t > 0.2) c.set(P.metal);                         // arme, bouclier ou bâton éloignés du corps
    else if(t > 0.74) c.set(P.skin);                                       // tête
    else if(t < 0.42) lerpHex(c, P.cloth, P.cloth2, patch + 0.5);          // bas : tissu / jambes
    else lerpHex(c, P.armor, P.cloth2, (patch + 1)/2*0.8);                 // buste : armure et tissu
  });
}
// Peinture procédurale : les STL n'ont ni couleur ni texture ; on colore par zone (hauteur / côté) et par orientation des faces
function paintVertices(root, fn){
  root.traverse(o => { if(!o.isMesh) return; const g = o.geometry; if(!g.attributes.normal) g.computeVertexNormals(); const pos = g.attributes.position, nor = g.attributes.normal, n = pos.count, col = new Float32Array(n*3), c = new THREE.Color();
    for(let i = 0; i < n; i++){ const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), ny = nor.getY(i); fn(c, x, y, z); const h = Math.sin(x*12.9898 + y*78.233 + z*37.719)*43758.5453, grain = h - Math.floor(h); c.multiplyScalar(1 + 0.13*Math.max(0, ny) - 0.4*Math.max(0, -ny) + (grain - 0.5)*0.09); c.convertSRGBToLinear(); col[i*3] = c.r; col[i*3 + 1] = c.g; col[i*3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); o.material = new THREE.MeshStandardMaterial({vertexColors:true, roughness:0.55, metalness:0.12}); });
}
const lerpHex = (c, a, b, t) => { const k = Math.max(0, Math.min(1, t)); c.set(a).lerp(new THREE.Color(b), k); };
function paintPraetor(scenes){
  const [body, tail, wings] = scenes, B = new THREE.Box3().setFromObject(body), T = new THREE.Box3().setFromObject(tail), W = new THREE.Box3().setFromObject(wings);
  paintVertices(body, (c, x, y, z) => {
    const t = (y - B.min.y)/(B.max.y - B.min.y), side = (x - B.min.x)/(B.max.x - B.min.x);
    if(t < 0.04) c.set(0x2e2321);                                        // sabots
    else if(t < 0.30) c.set(0x5b3a33);                                   // jambes : chair brun-rouge
    else if(t > 0.93) c.set(0xcdbfa4);                                   // cornes et couronne : os
    else if(t > 0.80) lerpHex(c, 0x8c1d1d, 0x6a1212, (t - 0.8)*6);       // masque / casque rouge sang
    else if(side < 0.22 && t > 0.72) c.set(0x9ea5ad);                    // lame de l'épée
    else if(side < 0.2) c.set(0xb98f84);                                 // bras nu
    else if(side > 0.82) c.set(0x3f4348);                                // gantelet de l'autre bras
    else lerpHex(c, 0x4a4e54, 0x62666d, (t - 0.3)*2);                    // armure gris acier
  });
  paintVertices(tail, (c, x, y, z) => { const t = (x - T.min.x)/(T.max.x - T.min.x); lerpHex(c, 0x8a1c1c, 0x6b4a40, t*1.6); });
  paintVertices(wings, (c, x, y, z) => { const t = (y - W.min.y)/(W.max.y - W.min.y); lerpHex(c, 0x7a1414, 0xc4a398, (t - 0.12)*1.6); });
}
const MODELS = {};
const MODEL_BASES = ['public/models/', 'models/', '/models/', '/public/models/'];   // selon la racine du serveur local

function loadModel3d(name, spec){
  if(!spec) return null;
  if(typeof THREE.GLTFLoader === 'undefined'){ if(!MODELS[name]){ MODELS[name] = {state:'error'}; if(typeof log === 'function') log('<small>Chargeur de modèles 3D (GLTFLoader) indisponible : connexion au CDN jsdelivr requise.</small>'); } return null; }
  let m = MODELS[name]; if(m) return m.state === 'ready' ? m : null;
  m = MODELS[name] = {state:'loading', group:null};
  const loader = new THREE.GLTFLoader();
  // 1) données embarquées (models3d/*.js, chargées à la demande : fonctionne sans serveur) ; 2) fichiers GLB via plusieurs racines possibles
  const fromEmbedded = async () => {
    if(!(window.MODEL_DATA && window.MODEL_DATA[name])) await new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'models3d/' + name + '.js'; sc.onload = res; sc.onerror = () => rej(new Error('script introuvable')); document.head.appendChild(sc); });
    const arr = window.MODEL_DATA[name]; if(!arr) throw new Error('données absentes');
    return Promise.all(arr.map(b64 => new Promise((res, rej) => { const bin = atob(b64), u8 = new Uint8Array(bin.length); for(let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); loader.parse(u8.buffer, '', g => res(g.scene), rej); })));
  };
  const tryBase = async i => { if(i >= MODEL_BASES.length) throw new Error('fichiers introuvables'); try { return await Promise.all(((spec.files && spec.files[name]) || [(spec.dir || 'court') + '/' + name + '.glb']).map(f => new Promise((res, rej) => loader.load(MODEL_BASES[i] + f, g => res(g.scene), undefined, rej)))); } catch(e){ return tryBase(i + 1); } };
  fromEmbedded().catch(() => tryBase(0)).then(scenes => {
    const g = new THREE.Group(); scenes.forEach(s => g.add(s));
    if(spec.paint) spec.paint(scenes);
    g.traverse(o => { if(o.isMesh){ if(!spec.paint) o.material = new THREE.MeshStandardMaterial({color:spec.tint, roughness:0.65, metalness:0.1}); o.castShadow = true; o.receiveShadow = true; } });
    const box = new THREE.Box3().setFromObject(g), c = box.getCenter(new THREE.Vector3());
    const wrap = new THREE.Group(); g.position.set(-c.x, -box.min.y, -c.z); wrap.add(g); wrap.scale.setScalar(spec.scale); wrap.rotation.y = spec.rotY;
    m.group = wrap; m.height = (box.max.y - box.min.y)*spec.scale; m.state = 'ready';
  }).catch(e => { m.state = 'error'; console.warn('Modèle 3D indisponible :', name, e); if(typeof log === 'function') log(`<small>Modèle 3D « ${name} » introuvable : servez le dossier du jeu par un serveur local (http://…) et vérifiez <code>public/models/</code>. Figurine générique utilisée.</small>`); });
  return null;
}

// ---------- Figurines ----------
function figH(u){ return Math.max(1.5, u.r*4.1); }
function makeFigure(u){
  const g = new THREE.Group(), inner = new THREE.Group(); g.add(inner);
  const r = u.r; let H = figH(u); const col = new THREE.Color(OWNER_COL[u.side]);
  const mk = modelKey(u), mdl = mk ? loadModel3d(mk.key, mk.spec) : null;
  if(mdl){
    const base = new THREE.Mesh(new THREE.CylinderGeometry(r*1.12, r*1.18, 0.14, 28), new THREE.MeshStandardMaterial({color:col.clone().multiplyScalar(0.55), roughness:0.6})); base.position.y = 0.07; base.castShadow = true; g.add(base);
    const fig = mdl.group.clone(true); fig.position.y = 0.14; inner.add(fig); H = mdl.height + 0.14;
    const proxy = new THREE.Mesh(new THREE.CylinderGeometry(r*1.3, r*1.3, H*1.05, 10), new THREE.MeshBasicMaterial({visible:false})); proxy.position.y = H*0.52; proxy.userData.at = {x:u.x, y:u.y}; g.add(proxy);
    g.userData = {inner, proxy, H, r, model:true}; return g;
  }
  const dark = col.clone().multiplyScalar(0.55), mid = col.clone().multiplyScalar(0.8);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(r*1.12, r*1.18, 0.14, 28), new THREE.MeshStandardMaterial({color:dark, roughness:0.6})); base.position.y = 0.07; g.add(base);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r*(0.38 + (u.strong ? 0.1 : 0)), r*(0.62 + (u.strong ? 0.15 : 0)), H*0.5, 14), new THREE.MeshStandardMaterial({color:mid, roughness:0.7})); body.position.y = 0.14 + H*0.25; inner.add(body);
  const sh = new THREE.Mesh(new THREE.BoxGeometry(r*(1.45 + (u.strong ? 0.35 : 0)), r*0.3, r*0.55), new THREE.MeshStandardMaterial({color:col.clone().multiplyScalar(0.7), roughness:0.7})); sh.position.y = 0.14 + H*0.46; inner.add(sh);
  const head = new THREE.Mesh(new THREE.SphereGeometry(r*0.36, 14, 10), new THREE.MeshStandardMaterial({color:0xd7b99a, roughness:0.8})); head.position.y = 0.14 + H*0.5 + r*0.32; inner.add(head);
  const helm = new THREE.Mesh(new THREE.SphereGeometry(r*0.4, 14, 8, 0, Math.PI*2, 0, Math.PI*0.55), new THREE.MeshStandardMaterial({color:u.kw.has('elite') ? 0xcfc07a : 0x555a4a, roughness:0.6})); helm.position.y = head.position.y + r*0.03; inner.add(helm);
  if(u.ranged.length){ const gun = new THREE.Mesh(new THREE.BoxGeometry(r*0.18, r*0.18, r*2.6), mat3(0x2c2c2c, 0.5)); gun.position.set(r*0.62, 0.14 + H*0.4, r*0.8); inner.add(gun); }
  else if(u.melee.length && u.melee[0] !== 'unarmed'){ const bl = new THREE.Mesh(new THREE.BoxGeometry(r*0.14, r*0.14, r*1.8), mat3(0x9aa0a6, 0.4)); bl.position.set(r*0.7, 0.14 + H*0.4, r*0.7); inner.add(bl); }
  if(u.kw.has('leader')){ const crown = new THREE.Mesh(new THREE.TorusGeometry(r*0.3, 0.04, 6, 16).rotateX(Math.PI/2), new THREE.MeshBasicMaterial({color:0xfff2a0})); crown.position.y = head.position.y + r*0.5; inner.add(crown); }
  inner.traverse(o => { o.castShadow = true; });
  const proxy = new THREE.Mesh(new THREE.CylinderGeometry(r*1.3, r*1.3, H*1.15, 10), new THREE.MeshBasicMaterial({visible:false})); proxy.position.y = H*0.57; proxy.userData.at = {x:u.x, y:u.y}; g.add(proxy);
  g.userData = {inner, proxy, H, r};
  return g;
}
function badgeHTML(u){
  const chips = (u.blood ? `<i class="cb">🩸${u.blood}</i>` : '') + (u.inf ? `<i class="cb">🦠${u.inf}</i>` : '') + (u.bless ? `<i class="cb">✨${u.bless}</i>` : '') + (u.sin ? `<i class="cb">☠${u.sin}</i>` : '') + (u.down ? '<i class="cb">↓</i>' : '');
  const init = u.def.n.split(' ').map(w => w[0]).join('').slice(0, 2);
  return `${u.def.img ? `<img src="${IMG_BASE}${u.def.img}" alt="" onerror="this.style.display='none'">` : ''}<span class="ini">${init}</span><div class="chips">${chips}</div>`;
}
const lerpAngle = (a, b, t) => { let d = ((b - a + Math.PI) % (Math.PI*2) + Math.PI*2) % (Math.PI*2) - Math.PI; return a + d*t; };

function render3d(){
  if(!R3 || !VIEW3D || !G) return;
  const { renderer, camera, scene } = R3, el = R3.el;
  // taille
  const W = el.clientWidth, Hh = el.clientHeight; if(!W || !Hh) return;
  if(W !== R3.W || Hh !== R3.H){ R3.W = W; R3.H = Hh; renderer.setSize(W, Hh, false); camera.aspect = W/Hh; camera.updateProjectionMatrix(); }
  if(R3.worldKey !== G.terrain) build3dWorld();
  sync3dProps();
  // caméra
  const c = R3.cam; camera.position.set(c.tx + c.dist*Math.sin(c.yaw)*Math.cos(c.el), c.dist*Math.sin(c.el), c.tz + c.dist*Math.cos(c.yaw)*Math.cos(c.el)); camera.lookAt(c.tx, 0, c.tz);
  // figurines
  const seen = new Set(); R3.proxies = [];
  for(const u of G.units){
    const live = !u.dead && !u.reserve && u.placed;
    const mk = live ? modelKey(u) : null; if(mk) loadModel3d(mk.key, mk.spec);
    let g = R3.figs.get(u.id);
    if(!live){ if(g) g.visible = false; continue; }
    if(!g || Math.abs(g.userData.r - u.r) > 1e-6 || (!g.userData.model && mk && MODELS[mk.key] && MODELS[mk.key].state === 'ready')){ if(g) scene.remove(g); g = makeFigure(u); R3.figs.set(u.id, g); scene.add(g); }
    seen.add(u.id); g.visible = true;
    const lift = (u.fly && !g.userData.model) ? 1.2 : 0; g.position.set(u.x, lift, u.y);
    let tgt = null, bd = Infinity; for(const e of alive(1 - u.side)){ const d = Math.hypot(e.x - u.x, e.y - u.y); if(d < bd){ bd = d; tgt = e; } }
    if(tgt) g.rotation.y = lerpAngle(g.rotation.y, Math.atan2(tgt.x - u.x, tgt.y - u.y), 0.2);
    const inner = g.userData.inner; inner.rotation.z += ((u.down ? 1.45 : 0) - inner.rotation.z)*0.25; inner.position.y += ((u.down ? u.r*0.55 : 0) - inner.position.y)*0.25;
    g.userData.proxy.userData.at = {x:u.x, y:u.y}; R3.proxies.push(g.userData.proxy);
  }
  R3.cacheMeshes.forEach(m => { if(m.g.visible) R3.proxies.push(m.proxy); });
  for(const [id, g] of R3.figs) if(!seen.has(id)) g.visible = false;
  // anneaux
  const cu = G.act && G.cur && !G.cur.dead ? G.cur : null;
  R3.ring.visible = !!cu; if(cu){ R3.ring.position.set(cu.x, 0.08, cu.y); R3.ring.scale.setScalar(cu.r*1.5); }
  const hu = G.hl != null ? G.units.find(u => u.id === G.hl && !u.dead) : null;
  R3.hl.visible = !!hu; if(hu){ const k = 0.5 + 0.5*Math.sin(Date.now()/160); R3.hl.position.set(hu.x, 0.1, hu.y); R3.hl.scale.setScalar(hu.r*(1.9 + k*0.5)); }
  R3.tex.needsUpdate = true;
  renderer.render(scene, camera);
  // badges (portraits) et textes flottants
  const v = new THREE.Vector3(), place = (x, y, z) => { v.set(x, y, z).project(camera); return {sx:(v.x*0.5 + 0.5)*W, sy:(-v.y*0.5 + 0.5)*Hh, z:v.z}; };
  const wrapEl = R3.badges; Object.assign(wrapEl.style, {left:el.offsetLeft + 'px', top:el.offsetTop + 'px', width:W + 'px', height:Hh + 'px'});
  for(const u of G.units){
    let b = R3.badgeEls.get(u.id); const g = R3.figs.get(u.id);
    const live = g && g.visible && !u.dead;
    if(!live){ if(b) b.style.display = 'none'; continue; }
    if(!b){ b = document.createElement('div'); b.className = 'b3'; wrapEl.appendChild(b); R3.badgeEls.set(u.id, b); }
    const html = badgeHTML(u); if(b._h !== html){ b.innerHTML = html; b._h = html; }
    const p = place(u.x, ((u.fly && !g.userData.model) ? 1.2 : 0) + g.userData.H*(u.down ? 0.45 : 1.18) + 0.5, u.y);
    if(p.z > 1){ b.style.display = 'none'; continue; }
    const dist = camera.position.distanceTo(g.position), s = Math.max(24, Math.min(70, 1500*Math.max(u.r, 0.45)*1.4/dist));
    b.style.display = 'block'; b.style.width = b.style.height = s + 'px'; b.style.transform = `translate(${(p.sx - s/2).toFixed(1)}px, ${(p.sy - s).toFixed(1)}px)`; b.style.zIndex = String(Math.round((1 - p.z)*10000));
    const col = G.phase === 'play' ? (u.acted ? '#ff9f1a' : '#4cd964') : OWNER_COL[u.side];
    b.style.borderColor = G.cur === u && G.act ? '#fff' : col; b.style.boxShadow = `0 0 0 2px ${OWNER_COL[u.side]}, 0 2px 6px #000${G.hl === u.id ? ', 0 0 14px 4px #ffeb50' : ''}`; b.style.fontSize = Math.max(10, s*0.34) + 'px';
  }
  const live = new Set(G.fx);
  for(const [f, e] of R3.fxEls) if(!live.has(f)){ e.remove(); R3.fxEls.delete(f); }
  for(const f of G.fx){
    let e = R3.fxEls.get(f); if(!e){ e = document.createElement('div'); e.className = 'fx3'; e.textContent = f.text; e.style.color = f.col; wrapEl.appendChild(e); R3.fxEls.set(f, e); }
    const p = place(f.x, 2.4 + f.t*2.2 + (f.dy ? -f.dy*0.8 : 0), f.y);
    if(p.z > 1){ e.style.display = 'none'; continue; }
    e.style.display = 'block'; e.style.opacity = String(Math.min(1, 2*(1 - f.t))); e.style.transform = `translate(${p.sx.toFixed(1)}px, ${p.sy.toFixed(1)}px) translate(-50%, -100%)`; e.style.zIndex = '20000';
  }
}

window.addEventListener('DOMContentLoaded', () => { if(VIEW3D) init3d(); else setView(false); });
