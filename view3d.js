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
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5)); renderer.outputEncoding = THREE.sRGBEncoding;   // perf : au-delà de 1,5, le coût du rendu et de l'anticrénelage explose sans gain visible
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;   // perf : les ombres ne sont recalculées que lorsque la scène bouge (voir render3d)
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x15130f); scene.fog = new THREE.Fog(0x15130f, 75, 150);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.2, 400);
  scene.add(new THREE.HemisphereLight(0xfff1d6, 0x3a3226, 0.85));
  const sun = new THREE.DirectionalLight(0xffefd0, 0.7); sun.position.set(-8, 30, 4); sun.target.position.set(18, 0, 18); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = -30; sc.right = 30; sc.top = 30; sc.bottom = -30; sc.near = 1; sc.far = 90; sun.shadow.bias = -0.0006;
  scene.add(sun); scene.add(sun.target);
  const tex = new THREE.CanvasTexture(cv); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 4;
  const overlay = new THREE.Mesh(new THREE.PlaneGeometry(BW, BH).rotateX(-Math.PI/2), new THREE.MeshBasicMaterial({map:tex, transparent:true, depthWrite:false}));
  overlay.position.set(BW/2, 0.04, BH/2); overlay.renderOrder = 2; scene.add(overlay);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 8, 40).rotateX(Math.PI/2), new THREE.MeshBasicMaterial({color:0xffffff})); ring.visible = false; scene.add(ring);
  const hl = new THREE.Mesh(new THREE.TorusGeometry(1, 0.1, 8, 40).rotateX(Math.PI/2), new THREE.MeshBasicMaterial({color:0xffeb50})); hl.visible = false; scene.add(hl);
  R3 = {renderer, scene, camera, el, badges, tex, overlay, ring, hl, sun, world:null, worldKey:null, figs:new Map(), badgeEls:new Map(), fxEls:new Map(), cacheMeshes:[], objMeshes:[], proxies:[], ray:new THREE.Raycaster(), W:0, H:0,
        cam:{yaw:0, el:0.95, dist:46, tx:BW/2, tz:BH/2 + 1}, drag:null, needFit:true, userCam:false};
  if(typeof ambienceInit === 'function') ambienceInit();   // lumières des tirs, contours, météo
  bind3d();
  setView(VIEW3D);
}
// Plateau de taille variable (Armoured Train : 48" × 48")
// Cadre toute la table dans la vue : on éloigne la caméra jusqu'à ce que les quatre coins du plateau (rebord compris) tiennent à l'écran
function fit3dCamera(){
  if(!R3) return; const c = R3.cam, cm = R3.camera, W = R3.W || R3.el.clientWidth, H = R3.H || R3.el.clientHeight; if(!W || !H) return;
  cm.aspect = W / H; cm.updateProjectionMatrix(); c.tx = BW / 2; c.tz = BH / 2; const v = new THREE.Vector3(), pts = [[-0.7, -0.7], [BW + 0.7, -0.7], [-0.7, BH + 0.7], [BW + 0.7, BH + 0.7]];
  const place = d => { cm.position.set(c.tx + d * Math.sin(c.yaw) * Math.cos(c.el), d * Math.sin(c.el), c.tz + d * Math.cos(c.yaw) * Math.cos(c.el)); cm.lookAt(c.tx, 0, c.tz); cm.updateMatrixWorld(); };
  const ext = () => { let mx = 0, ylo = 9, yhi = -9; pts.forEach(([x, z]) => { v.set(x, 0, z).project(cm); mx = Math.max(mx, Math.abs(v.x)); ylo = Math.min(ylo, v.y); yhi = Math.max(yhi, v.y); }); return {mx, ylo, yhi}; };
  const lo = -1 + 2*104/H, hi = 1 - 2*100/H;   // bandes occupées par les barres du HUD (hud.css) : la table est cadrée entre les deux
  const search = () => { for(let d = 14; d <= 140; d += 0.25){ place(d); const e = ext(); if(e.mx <= 0.91 && e.yhi - e.ylo <= hi - lo) return d; } return 95; };
  let d = search();
  for(let i = 0; i < 4; i++){   // recentre verticalement la table puis resserre la caméra
    place(d); const e = ext(), mid = (e.ylo + e.yhi - lo - hi) / 2; c.tz -= mid * BH * 0.5; d = search();
  }
  c.dist = d; place(d);
}
function resize3dBoard(){
  if(!R3) return; R3.overlay.geometry.dispose(); R3.overlay.geometry = new THREE.PlaneGeometry(BW, BH).rotateX(-Math.PI/2); R3.overlay.position.set(BW/2, 0.04, BH/2);
  R3.cam.tx = BW/2; R3.cam.tz = BH/2 + 1; R3.cam.dist = BW*1.28; R3.camGoal = null; R3.needFit = true; R3.userCam = false;
  const s = R3.sun, k = BW*0.85; if(s){ s.target.position.set(BW/2, 0, BH/2); s.position.set(BW/2 - 26, 30, BH/2 - 14); const c = s.shadow.camera; c.left = -k; c.right = k; c.top = k; c.bottom = -k; c.updateProjectionMatrix(); }
  R3.worldKey = null;
}
const elevOf = u => (typeof trainElev==='function'?trainElev(u.x,u.y,typeof trainLevel==='function'?trainLevel(u):false):0)+(typeof trenchElevation==='function'?trenchElevation(u.x,u.y):0)+(typeof groundHeight==='function'?groundHeight(u.x,u.y):0);   // hauteur du sol sous la figurine (toit de wagon, remblai…)
function setView(on){
  VIEW3D = on && typeof THREE !== 'undefined'; try { localStorage.setItem('tc_view3d', VIEW3D ? '1' : '0'); } catch(e){}
  if(VIEW3D && typeof untaintBoardCanvas === 'function') untaintBoardCanvas();   // canvas contaminé par les portraits de la vue 2D : on le remplace
  if(VIEW3D && !R3) init3d();
  if(cv) cv.style.display = VIEW3D ? 'none' : 'block';
  if(R3){ R3.el.style.display = VIEW3D ? 'block' : 'none'; R3.badges.style.display = VIEW3D ? 'block' : 'none'; if(!VIEW3D && typeof AbilityFx !== 'undefined') AbilityFx.hide3d(); }
  const b = document.getElementById('view3d'); if(b) b.textContent = VIEW3D ? 'Vue 2D' : 'Vue 3D';
}

// ---------- Caméra et entrées ----------
function bind3d(){
  const el = R3.el, cam = R3.cam;
  const ndc = e => { const r = el.getBoundingClientRect(); return {x:((e.clientX - r.left)/r.width)*2 - 1, y:-((e.clientY - r.top)/r.height)*2 + 1}; };
  const pick = e => {
    const p = ndc(e); R3.ray.setFromCamera(p, R3.camera);
    if(G && G.phase==='terrain' && !G.terrainPlacement && !G.terrainMoving && R3.world){
      const hitId=worldPieceHit3(R3.ray);
      if(hitId!==undefined){const piece=G.terrainPieces[hitId];if(piece)return {x:piece.x+piece.w/2,y:piece.y+piece.h/2};}
    }
    const hit = R3.ray.intersectObjects(R3.proxies, false)[0];
    if(hit && hit.object.userData.at) return {x:hit.object.userData.at.x, y:hit.object.userData.at.y};
    if(G && typeof trenchElevation==='function'){const q=new THREE.Vector3();if(R3.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),TRENCH_DEPTH-.12),q) && trenchElevation(q.x,q.z)<0)return {x:q.x,y:q.z};}
    if(typeof trainPickElev === 'function'){ const q = trainPickElev(R3.ray.ray); if(q) return q; }   // toits de wagons, remblais, pont
    const pt = typeof reliefPick === 'function' ? reliefPick(R3.ray.ray) : null; if(!pt) return null;   // sol en relief (relief3d.js)
    return {x:Math.max(0, Math.min(BW, pt.x)), y:Math.max(0, Math.min(BH, pt.z))};
  };
  R3.pick = pick;
  // Souris : clic gauche = sélection, clic droit glissé = pivoter, clic du milieu glissé = déplacer, molette = zoom.
  // Clavier : ZQSD (touches physiques, donc WASD en QWERTY) déplace la caméra, appliqué image par image dans render3d.
  el.addEventListener('mousedown', e => { if(e.button === 1) e.preventDefault(); R3.drag = {b:e.button, x:e.clientX, y:e.clientY, moved:false}; });   // pas de défilement automatique au clic du milieu
  R3.keys = new Set();
  const CAM_KEYS = {KeyW:1, KeyA:1, KeyS:1, KeyD:1};
  const typing = t => t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
  window.addEventListener('keydown', e => { if(CAM_KEYS[e.code] && VIEW3D && G && !e.ctrlKey && !e.metaKey && !e.altKey && !typing(e.target)){ R3.keys.add(e.code); e.preventDefault(); } });
  window.addEventListener('keyup', e => R3.keys.delete(e.code));
  window.addEventListener('blur', () => R3.keys.clear());
  window.addEventListener('mouseup', e => {
    const d = R3.drag; R3.drag = null; if(!d || e.target !== el) return;
    if(!d.moved && d.b === 0 && G){ const p = pick(e); if(p) boardClick(p.x, p.y); }
    if(!d.moved && d.b === 2 && G) boardRightClick();   // clic droit : annule l'action en cours, la figurine reste sélectionnée
  });
  el.addEventListener('mousemove', e => {
    const d = R3.drag;
    if(d && d.b !== 0 && (e.buttons & 6)){
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      if(!d.moved && Math.hypot(dx, dy) < 5) return; d.moved = true; d.x = e.clientX; d.y = e.clientY;
      R3.userCam = true; if(d.b === 2){ cam.yaw -= dx*0.006; cam.el = Math.max(0.28, Math.min(1.45, cam.el + dy*0.005)); }
      else { R3.camGoal = null; const k = cam.dist*0.0016, c = Math.cos(cam.yaw), s = Math.sin(cam.yaw); cam.tx = Math.max(0, Math.min(BW, cam.tx + (-dx*c - dy*s)*k)); cam.tz = Math.max(0, Math.min(BH, cam.tz + (dx*s - dy*c)*k)); }
      return;
    }
    if(!G) return; const p = pick(e); if(p){ G.hover = p; updateHover(); }
  });
  el.addEventListener('mouseleave', () => { if(G){ G.hover = null; updateHover(); } });
  el.addEventListener('contextmenu', e => e.preventDefault());
  // molette : zoom vers le point de la table sous le curseur (on met à l'échelle la scène autour de ce point, il reste donc sous le curseur)
  el.addEventListener('wheel', e => {
    e.preventDefault(); R3.camGoal = null; R3.userCam = true;
    const nd = Math.max(5, Math.min(95, cam.dist*Math.exp(e.deltaY*0.0012))), k = nd / cam.dist;
    R3.camera.updateMatrixWorld(); R3.ray.setFromCamera(ndc(e), R3.camera);
    const pt = new THREE.Vector3();
    if(R3.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), pt)){
      cam.tx = Math.max(0, Math.min(BW, pt.x + (cam.tx - pt.x)*k)); cam.tz = Math.max(0, Math.min(BH, pt.z + (cam.tz - pt.z)*k));
    }
    cam.dist = nd;
  }, {passive:false});
  el.addEventListener('dblclick', () => { cam.yaw = 0; cam.el = 0.95; R3.userCam = false; R3.needFit = true; R3.camGoal = null; });   // double-clic : recadre toute la table
}

// ---------- Monde ----------
const mat3 = (c, r = 0.9) => new THREE.MeshStandardMaterial({color:c, roughness:r, metalness:0.05});
// Maçonnerie réservée aux ruines ; le tapis conserve son propre matériau.
let ruinMaterials3 = null;
function ruinWallMaterials3(){
  if(ruinMaterials3) return ruinMaterials3;
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), random = mulberry(3917), R = (a, b) => a+random()*(b-a);
  g.fillStyle = '#4f4b43'; g.fillRect(0, 0, 256, 256);
  for(let row = 0; row < 8; row++) for(let col = -1; col < 4; col++){
    const x = col*64+(row%2)*32, y = row*32, tone = R(145, 195)|0;
    g.fillStyle = `rgb(${tone},${tone-5},${tone-16})`; g.fillRect(x+2, y+2, 60, 28);
    g.strokeStyle = 'rgba(240,228,200,.35)'; g.lineWidth = 1; g.strokeRect(x+3, y+3, 58, 26);
    for(let i = 0; i < 25; i++){
      g.fillStyle = random()<.5 ? 'rgba(35,30,25,.22)' : 'rgba(240,230,210,.18)';
      g.fillRect(x+R(3, 59), y+R(3, 27), R(1, 4), R(1, 3));
    }
    if(random()<.45){
      g.strokeStyle = 'rgba(35,30,25,.65)'; g.beginPath(); g.moveTo(x+R(15, 40), y+2);
      g.lineTo(x+30, y+12); g.lineTo(x+23, y+20); g.lineTo(x+29, y+29); g.stroke();
    }
  }
  // Salissures, traces de suie et coulures sur l'ensemble de la tuile.
  for(let i = 0; i < 35; i++){
    const x = R(0, 256), y = R(0, 256), grad = g.createLinearGradient(0, y, 0, y+45);
    grad.addColorStop(0, 'rgba(25,22,18,.25)'); grad.addColorStop(1, 'rgba(25,22,18,0)');
    g.fillStyle = grad; g.fillRect(x, y, R(3, 14), 45);
  }
  const map = new THREE.CanvasTexture(c); map.encoding = THREE.sRGBEncoding;
  map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 8;
  const bump = new THREE.CanvasTexture(c); bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  ruinMaterials3 = [0xb5afa1, 0x9f9b8e, 0xc0b6a3].map(color => new THREE.MeshStandardMaterial({
    color, map, bumpMap:bump, bumpScale:.025, roughness:1, metalness:0
  }));
  return ruinMaterials3;
}
let cornerMaterials3 = null;
function ruinCornerMaterials3(){
  if(cornerMaterials3) return cornerMaterials3;
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), random = mulberry(6371);
  g.drawImage(ruinWallMaterials3()[0].map.image, 0, 0);
  // Enduit arraché, impacts et fissures ramifiées propres aux angles effondrés.
  for(let i = 0; i < 22; i++){
    const x = random()*256, y = random()*256;
    g.fillStyle = i%2 ? 'rgba(190,176,144,.45)' : 'rgba(34,29,24,.3)';
    g.beginPath(); g.moveTo(x, y);
    for(let j = 0; j < 7; j++){ const a = j/7*Math.PI*2, r = 5+random()*16; g.lineTo(x+Math.cos(a)*r, y+Math.sin(a)*r); }
    g.closePath(); g.fill();
  }
  for(let i = 0; i < 12; i++){
    const x = random()*256, y = random()*210;
    g.strokeStyle = '#393128'; g.lineWidth = 1+random(); g.beginPath();
    g.moveTo(x, y); g.lineTo(x+8, y+16); g.lineTo(x+3, y+29); g.lineTo(x+12, y+45);
    g.moveTo(x+8, y+16); g.lineTo(x+21, y+22); g.stroke();
  }
  const map = new THREE.CanvasTexture(c); map.encoding = THREE.sRGBEncoding;
  map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 8;
  const bump = new THREE.CanvasTexture(c); bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  return cornerMaterials3 = [0xaaa08b, 0x958b79, 0xb5aa92].map(color => new THREE.MeshStandardMaterial({
    color, map, bumpMap:bump, bumpScale:.045, roughness:1, metalness:0
  }));
}
let forestMaterials3Cache = null;
function forestMaterials3(){
  if(forestMaterials3Cache) return forestMaterials3Cache;
  const leaf = color => new THREE.MeshStandardMaterial({color, roughness:.9, metalness:0, flatShading:true, transparent:true, opacity:1});
  return forestMaterials3Cache = {bark:new THREE.MeshStandardMaterial({color:0x3b2c1f, roughness:1}), bush:new THREE.MeshStandardMaterial({color:0x34421f, roughness:1, flatShading:true}), leaves:[leaf(0x24402a), leaf(0x3f5a22), leaf(0x55602a)]};
}
// Frondaisons : s'estompent quand une figurine se tient dans la forêt ou qu'on la survole, pour garder les socles visibles.
function forestFrame3(){
  for(const f of R3.forests || []){
    const inside = q => q && inRect(q.x, q.y, f.t);
    const want = (G.units || []).some(u => !u.dead && inside(u)) || inside(G.hover) ? .28 : 1;
    if(Math.abs(f.o - want) < .005) continue; f.o += (want - f.o)*.15; if(Math.abs(f.o - want) < .01) f.o = want;
    for(const m of f.mats){ m.opacity = f.o; m.depthWrite = f.o > .95; }
  }
}
let rubbleMaterials3 = null;
function difficultTerrainMaterials3(){
  if(rubbleMaterials3) return rubbleMaterials3;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), random = mulberry(9271);
  g.fillStyle = '#aaa18e'; g.fillRect(0,0,128,128);
  for(let i = 0; i < 4500; i++){
    const tone = 60+(random()*130|0);
    g.fillStyle = `rgba(${tone},${tone-5},${tone-12},.4)`;
    g.fillRect(random()*128,random()*128,1+random()*3,1+random()*3);
  }
  for(let i = 0; i < 35; i++){
    const x = random()*128, y = random()*128;
    g.strokeStyle = 'rgba(40,33,25,.4)'; g.lineWidth = .7; g.beginPath();g.moveTo(x,y);g.lineTo(x+8,y+4);g.lineTo(x+12,y+14);g.stroke();
  }
  const map = new THREE.CanvasTexture(c); map.encoding = THREE.sRGBEncoding; map.anisotropy = 4;
  const bump = new THREE.CanvasTexture(c);
  return rubbleMaterials3 = [0xa7987f,0x807663,0xb5a38a,0x79614b].map(color => new THREE.MeshStandardMaterial({color,map,bumpMap:bump,bumpScale:.025,roughness:1,metalness:0}));
}
let sandbagMaterials3 = null;
function linearTerrainMaterials3(){
  if(sandbagMaterials3) return sandbagMaterials3;
  const c = document.createElement('canvas'); c.width=c.height=128;
  const g=c.getContext('2d'), random=mulberry(7193);
  g.fillStyle='#b9ab88';g.fillRect(0,0,128,128);
  for(let i=0;i<128;i+=3){
    g.fillStyle='rgba(45,35,20,.2)';g.fillRect(i,0,1,128);
    g.fillStyle='rgba(245,230,190,.3)';g.fillRect(0,i,128,1);
  }
  for(let i=0;i<900;i++){
    g.fillStyle=random()<.5?'rgba(45,32,17,.2)':'rgba(240,225,182,.2)';
    g.fillRect(random()*128,random()*128,1+random()*3,1+random()*3);
  }
  g.strokeStyle='#655438';g.lineWidth=2;g.setLineDash([3,3]);g.strokeRect(7,7,114,114);
  const map=new THREE.CanvasTexture(c);map.encoding=THREE.sRGBEncoding;map.anisotropy=4;
  const bump=new THREE.CanvasTexture(c);
  return sandbagMaterials3=[0xb6a077,0xa9956e,0xc0ad85].map(color=>new THREE.MeshStandardMaterial({color,map,bumpMap:bump,bumpScale:.015,roughness:1,metalness:0}));
}
function roundedTerrainBox3(w,h,d,r){
  const geo=new THREE.BoxGeometry(w,h,d,4,2,4), p=geo.getAttribute('position');
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const cx=Math.max(-w/2+r,Math.min(w/2-r,x)),cy=Math.max(-h/2+r,Math.min(h/2-r,y)),cz=Math.max(-d/2+r,Math.min(d/2-r,z));
    const len=Math.hypot(x-cx,y-cy,z-cz)||1;
    p.setXYZ(i,cx+(x-cx)/len*r,cy+(y-cy)/len*r,cz+(z-cz)/len*r);
  }
  geo.computeVertexNormals();return geo;
}
// Palettes historiques, instanciées séparément pour éviter qu'un style ne réutilise le précédent.
let prewarMaterials3={};
function prewarArchitectureMaterials3(){
  const style=G?.architectureStyle?.id||'roman';
  if(prewarMaterials3[style])return prewarMaterials3[style];
  const palettes={
    roman:{base:'#77705e',stone:'#b0a487',brick:'#78604b',plaster:'#665f52',metal:'#51473a'},
    gothic:{base:'#59636b',stone:'#929da1',brick:'#554d4e',plaster:'#50595d',metal:'#42444a'},
    renaissance:{base:'#826650',stone:'#b7a27f',brick:'#985f42',plaster:'#796952',metal:'#55483b'},
    baroque:{base:'#72564d',stone:'#b79a7b',brick:'#815349',plaster:'#715754',metal:'#584443'},
    neoclassical:{base:'#898a83',stone:'#c0bca9',brick:'#806a5b',plaster:'#85847b',metal:'#54534e'}
  }[style];
  prewarMaterials3[style]=['brick','plaster','stone','iron','wood','sign'].map((kind,index)=>{
    const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d'),random=mulberry(1900+index),R=(a,b)=>a+random()*(b-a);
    g.fillStyle=kind==='brick'?palettes.brick:kind==='plaster'?palettes.plaster:kind==='stone'?palettes.stone:kind==='iron'?palettes.metal:kind==='wood'?'#615446':style==='gothic'?'#303c46':style==='baroque'?'#57413b':'#3d4943';g.fillRect(0,0,256,256);
    if(kind==='brick'||kind==='plaster'){
      for(let row=0;row<20;row++)for(let col=-1;col<8;col++){
        const x=col*36+(row%2)*18,y=row*13;
        g.fillStyle=kind==='brick'?`rgb(${R(95,151)|0},${R(65,112)|0},${R(49,87)|0})`:palettes.base;g.fillRect(x+1,y+1,34,11);
        if(kind==='brick'&&style==='renaissance'){
          g.fillStyle='rgba(225,190,142,.24)';g.fillRect(x+2,y+1,32,1);
        }else if(kind==='brick'&&style==='baroque'){
          g.fillStyle='rgba(42,25,23,.30)';g.fillRect(x+1,y+9,34,2);
        }else if(kind==='plaster'){
          g.fillStyle='rgba(220,213,190,.13)';g.fillRect(x+2,y+2,32,1);
        }
      }
      if(kind==='plaster'){
        // Enduit charbon rongé par la suie, briques sombres dans les arrachements.
        g.fillStyle=palettes.base;g.fillRect(0,0,256,256);
        for(let i=0;i<16;i++){
          const x=R(0,256),y=R(0,256);g.save();g.beginPath();
          for(let j=0;j<8;j++){const a=j/8*Math.PI*2,r=R(8,31);g.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r);}g.closePath();g.clip();
          g.fillStyle=palettes.brick;g.fillRect(x-35,y-35,70,70);
          for(let row=Math.floor((y-35)/13);row<(y+35)/13;row++)for(let col=-1;col<9;col++){g.fillStyle=palettes.brick;g.fillRect(col*36+(row%2)*18+1,row*13+1,34,11);}g.restore();
        }
      }
    }
    for(let i=0;i<2400;i++){g.fillStyle=i%2?'rgba(191,194,180,.10)':'rgba(13,17,15,.23)';g.fillRect(R(0,256),R(0,256),R(.5,2.5),kind==='wood'?R(4,22):R(.5,2));}
    if(kind==='plaster'||kind==='stone')for(let i=0;i<14;i++){const x=R(0,256),y=R(0,230);g.strokeStyle='rgba(13,17,16,.58)';g.lineWidth=.7;g.beginPath();g.moveTo(x,y);g.lineTo(x+5,y+12);g.lineTo(x+2,y+23);g.lineTo(x+10,y+30);g.stroke();}
    if(kind==='plaster'||kind==='brick'){
      for(let i=0;i<26;i++){const x=R(0,256),y=R(0,256),length=R(12,65),fade=g.createLinearGradient(0,y,0,y+length);fade.addColorStop(0,'rgba(6,11,10,.48)');fade.addColorStop(1,'rgba(6,11,10,0)');g.fillStyle=fade;g.fillRect(x,y,R(2,9),length);}
      for(let i=0;i<20;i++){const x=R(0,256),y=R(0,256);g.fillStyle='rgba(50,41,32,.48)';g.beginPath();g.arc(x,y,R(.7,1.7),0,7);g.fill();g.fillStyle='rgba(155,160,144,.27)';g.fillRect(x+1,y+1,1,1);}
    }
    if(kind==='iron')for(let i=0;i<100;i++){g.fillStyle='rgba(132,69,38,.4)';g.fillRect(R(0,256),R(0,256),R(1,6),R(1,8));}
    if(kind==='sign'){g.strokeStyle='#cbb889';g.lineWidth=6;g.strokeRect(7,7,242,242);g.fillStyle='#d9ceb1';g.textAlign='center';g.font='bold 29px Georgia';g.fillText('RUE DES',128,95);g.fillText('TILLEULS',128,139);g.font='22px Georgia';g.fillText('1898',128,192);}
    const map=new THREE.CanvasTexture(c);map.encoding=THREE.sRGBEncoding;map.wrapS=map.wrapT=THREE.RepeatWrapping;map.anisotropy=8;
    const bump=new THREE.CanvasTexture(c);bump.wrapS=bump.wrapT=THREE.RepeatWrapping;
    return new THREE.MeshStandardMaterial({color:0xffffff,map,bumpMap:bump,bumpScale:kind==='brick'?.018:.009,roughness:kind==='iron'?.75:.96,metalness:kind==='iron'?.45:0});
  });return prewarMaterials3[style];
}
function prewarFacadeDetails3(t,piece,wallMeshes,add){
  const [brick,plaster,stone,iron,wood,sign]=prewarArchitectureMaterials3();
  const style=G?.architectureStyle?.id||'roman';
  const horizontal=t.w>=t.h,len=horizontal?t.w:t.h,depth=horizontal?t.h:t.w;
  const boxes=wallMeshes.filter(m=>m.isMesh&&m.name!=='broken-window-frame'&&m.geometry.type==='BoxGeometry').map(m=>{m.updateMatrixWorld(true);return new THREE.Box3().setFromObject(m);});
  const heightAt=a=>Math.max(0,...boxes.filter(b=>{const v=(horizontal?t.x:t.y)+a;return v>=(horizontal?b.min.x:b.min.z)-.001&&v<=(horizontal?b.max.x:b.max.z)+.001&&b.min.y<.05;}).map(b=>b.max.y));
  const front=depth/2+.035;
  const put=(a,y,w,h,d,across,material,name)=>{const mesh=add(new THREE.BoxGeometry(horizontal?w:d,h,horizontal?d:w),material,horizontal?t.x+a:t.x+t.w/2+across,y,horizontal?t.y+t.h/2+across:t.y+a);mesh.name=name;return mesh;};
  // Soubassement et bandeau mouluré, interrompus aux pans effondrés.
  const count=Math.ceil(len/.55),step=len/count;
  for(let i=0;i<count;i++){
    const a=(i+.5)*step,height=heightAt(a);
    if(height>.38){put(a,.17,step*.98,.27,.07,front,stone,'period-stone-plinth');put(a,.33,step,.055,.11,front,stone,'period-moulding');}
    if(piece.kind==='building'&&height>2.8){put(a,2.70,step,.08,.11,front,stone,'period-string-course');put(a,2.77,step,.045,.15,front,stone,'period-cornice');}
  }
  // Chaînages d’angle en pierre de taille aux extrémités conservées.
  for(const a of [.15,len-.15]){const height=Math.min(heightAt(a),2.65);for(let y=.49;y<height-.08;y+=.26)put(a,y,.26+(Math.round(y*10)%2)*.08,.22,.095,front,stone,'period-corner-quoin');}
  // Motifs de façade propres à l'unique courant architectural tiré pour la partie.
  const facadeN=Math.max(1,Math.floor(len/1.5));
  for(let i=0;i<facadeN;i++){
    const a=(i+.5)*len/facadeN,top=Math.min(heightAt(a),2.55);
    if(top<1.5)continue;
    if(style==='roman'||style==='gothic'){
      let arch;
      if(style==='roman')arch=add(new THREE.TorusGeometry(.39,.075,7,14,Math.PI),stone,horizontal?t.x+a:t.x+t.w/2+front,1.85,horizontal?t.y+t.h/2+front:t.y+a);
      else{
        const ogive=new THREE.Shape();ogive.moveTo(0,0);ogive.lineTo(0,.47);ogive.lineTo(.35,.92);ogive.lineTo(.70,.47);ogive.lineTo(.70,0);ogive.lineTo(.59,0);ogive.lineTo(.59,.43);ogive.lineTo(.35,.73);ogive.lineTo(.11,.43);ogive.lineTo(.11,0);ogive.closePath();
        arch=add(new THREE.ShapeGeometry(ogive),stone,horizontal?t.x+a-.35:t.x+t.w/2+front,1.4,horizontal?t.y+t.h/2+front:t.y+a-.35);
      }
      arch.name=style==='roman'?'roman-round-arch':'gothic-pointed-arch';
      if(!horizontal)arch.rotation.y=Math.PI/2;
      if(style==='gothic'){
        // Deux nervures dressent une ogive brisée au-dessus des ouvertures.
        const left=put(a-.20,2.05,.09,.72,.12,front+.04,stone,'gothic-arch-rib');left.rotation[horizontal?'z':'x']=-.36;
        const right=put(a+.20,2.05,.09,.72,.12,front+.04,stone,'gothic-arch-rib');right.rotation[horizontal?'z':'x']=.36;
      }
    }else if(style==='renaissance'){
      for(const side of [-1,1])put(a+side*.29,1.72,.075,1.45,.11,front+.035,stone,'renaissance-pilaster');
      put(a,2.48,.72,.10,.14,front+.04,stone,'renaissance-entablature');
    }else if(style==='baroque'){
      for(const side of [-1,1]){const scroll=add(new THREE.TorusGeometry(.13,.035,6,12,Math.PI*1.6),stone,horizontal?t.x+a+side*.23:t.x+t.w/2+front,2.27,horizontal?t.y+t.h/2+front:t.y+a+side*.23);scroll.name='baroque-stone-scroll';}
      put(a,2.48,.45,.10,.15,front+.04,stone,'baroque-broken-pediment');
    }else{
      const col=add(new THREE.CylinderGeometry(.10,.13,1.6,10),stone,horizontal?t.x+a:t.x+t.w/2+front,1.75,horizontal?t.y+t.h/2+front:t.y+a);col.name='neoclassical-pilaster-column';
      put(a,2.58,.4,.15,.21,front+.04,stone,'neoclassical-capital');
    }
  }
  // Volets, traces d'enseignes et ferronnerie complètent les façades endommagées.
  if(piece.kind==='building'){
    const n=Math.max(2,Math.floor(len/1.2)),seg=len/n;
    for(let i=0;i<n;i++)if(i%2===0){const a=(i+.5)*seg-seg*.44;for(let j=0;j<5;j++)put(a,3.22+j*.10,.16,.065,.04,front+.03,wood,'broken-louvred-shutter');put(a,3.45,.035,.61,.045,front+.055,iron,'shutter-hinge');}
  }
  // Descente d’eau en fonte avec colliers et extrémité arrachée.
  const pipeA=len*.22,pipeHeight=Math.min(heightAt(pipeA)-.22,2.25);
  if(pipeHeight>.8){const x=horizontal?t.x+pipeA:t.x+t.w+.12,z=horizontal?t.y+t.h+.12:t.y+pipeA;
    const pipe=add(new THREE.CylinderGeometry(.033,.033,pipeHeight,8),iron,x,pipeHeight/2+.12,z);pipe.name='cast-iron-downpipe';
    for(const y of [.4,Math.min(1.5,pipeHeight)]){const ring=add(new THREE.TorusGeometry(.042,.009,5,10).rotateX(Math.PI/2),iron,x,y,z);ring.name='pipe-collar';}
  }
  if(heightAt(len*.7)>.95){const plate=add(new THREE.PlaneGeometry(.43,.27),sign,horizontal?t.x+len*.7:t.x+t.w+.06,.85,horizontal?t.y+t.h+.06:t.y+len*.7);if(!horizontal)plate.rotation.y=Math.PI/2;plate.name='enamel-street-sign';}
}
// Habillage purement visuel : aucun ajout à G.terrain, aux obstacles ou aux proxies de clic.
function addBattlefieldDetails3(world){
  const group=new THREE.Group();group.name='battlefield-details';group.userData.cosmetic=true;
  const random=mulberry(81347),R=(a,b)=>a+random()*(b-a);
  const texture=(kind)=>{
    const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');
    g.fillStyle={wood:'#66513a',bark:'#51483a',leaf:'#535339',paper:'#b8ac85',rust:'#665044',brass:'#80704b',cloth:'#71694c'}[kind];g.fillRect(0,0,128,128);
    for(let i=0;i<1100;i++){
      g.fillStyle=i%2?'rgba(222,203,152,.16)':'rgba(20,17,12,.23)';
      g.fillRect(R(0,128),R(0,128),kind==='wood'||kind==='bark'?R(.5,2):R(1,4),kind==='wood'||kind==='bark'?R(5,30):R(1,4));
    }
    if(kind==='wood'){
      g.strokeStyle='#30291e';g.lineWidth=2;for(let x=0;x<=128;x+=25){g.beginPath();g.moveTo(x,0);g.lineTo(x,128);g.stroke();}
      g.fillStyle='#96805a';g.fillRect(0,8,128,10);g.fillRect(0,110,128,10);
      for(const x of [8,119])for(const y of [13,115]){g.fillStyle='#2c2922';g.fillRect(x,y,3,3);}
    }
    if(kind==='cloth'){g.strokeStyle='rgba(28,25,18,.24)';g.lineWidth=.6;for(let j=0;j<128;j+=4){g.beginPath();g.moveTo(j,0);g.lineTo(j,128);g.moveTo(0,j);g.lineTo(128,j);g.stroke();}}
    if(kind==='rust'||kind==='brass')for(let j=0;j<100;j++){g.fillStyle=j%2?'rgba(160,82,38,.4)':'rgba(20,24,20,.4)';g.fillRect(R(0,128),R(0,128),R(1,7),R(1,6));}
    if(kind==='paper'){
      g.strokeStyle='#645538';g.lineWidth=3;g.strokeRect(8,8,112,112);
      g.fillStyle='#773e30';g.beginPath();g.arc(64,43,20,0,7);g.fill();g.fillStyle='#c7b890';g.fillRect(60,27,8,32);g.fillRect(50,37,28,7);
      g.fillStyle='#484031';for(let y=77;y<111;y+=7)g.fillRect(23,y,82-(y%3)*9,2);
      for(let i=0;i<18;i++){g.fillStyle='rgba(49,37,23,.18)';g.fillRect(R(0,128),R(0,128),R(3,15),R(1,5));}
    }
    const map=new THREE.CanvasTexture(c);map.encoding=THREE.sRGBEncoding;map.anisotropy=8;
    return new THREE.MeshStandardMaterial({map,bumpMap:map,bumpScale:kind==='paper'?.003:.022,roughness:1,metalness:0,side:kind==='paper'?THREE.DoubleSide:THREE.FrontSide});
  };
  const wood=texture('wood'),bark=texture('bark'),leaf=texture('leaf'),paper=texture('paper');
  // Les pierres réutilisent les matériaux minéraux granuleux des gravats.
  const stones=difficultTerrainMaterials3();
  const add=(geometry,material,x,y,z)=>{const m=new THREE.Mesh(geometry,material);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;group.add(m);return m;};
  const occupied=[];
  const free=(x,z,r)=>x>r&&z>r&&x<BW-r&&z<BH-r &&
    !G.terrain.some(t=>x+r>t.x-.2&&x-r<t.x+t.w+.2&&z+r>t.y-.2&&z-r<t.y+t.h+.2) &&
    !(G.objectives||[]).some(o=>x+r>o.x-.3&&x-r<o.x+o.w+.3&&z+r>o.y-.3&&z-r<o.y+o.h+.3) &&
    !(G.caches||[]).some(c=>Math.hypot(x-c.x,z-c.y)<r+c.r+.5) &&
    !occupied.some(o=>Math.hypot(x-o.x,z-o.z)<r+o.r+.3);
  for(let i=0;i<160;i++){
    const kind=i<110?'stone':i<157?'bush':'tree',r=kind==='tree'?.4:kind==='bush'?.25:.14;
    let x=R(.5,BW-.5),z=R(.5,BH-.5);
    if(kind==='tree')for(let attempt=0;attempt<80&&!free(x,z,r);attempt++){x=R(.5,BW-.5);z=R(.5,BH-.5);}
    if(!free(x,z,r))continue;occupied.push({x,z,r});
    if(kind==='stone'){
      const size=R(.055,.15),m=add(new THREE.DodecahedronGeometry(size,0),stones[i%stones.length],x,size*.45,z);m.scale.set(R(.9,1.5),R(.45,.8),R(.8,1.3));m.rotation.y=R(0,6.28);
    }else if(kind==='bush'){
      for(let j=0;j<4;j++){
        const m=add(new THREE.IcosahedronGeometry(R(.09,.16),1),leaf,x+R(-.12,.12),R(.08,.17),z+R(-.12,.12));m.scale.y=R(.6,1);m.rotation.set(R(0,3),R(0,3),R(0,3));
        add(new THREE.CylinderGeometry(.008,.014,.23,5),bark,x+R(-.08,.08),.115,z+R(-.08,.08));
      }
    }else{
      const height=R(1.4,2.1),trunk=add(new THREE.CylinderGeometry(.035,.10,height,7),bark,x,height/2,z);trunk.rotation.z=R(-.08,.08);
      for(let j=0;j<5;j++){
        const a=R(0,6.28),start=new THREE.Vector3(x,height*(.4+j*.09),z),end=start.clone().add(new THREE.Vector3(Math.cos(a)*R(.2,.38),R(.2,.5),Math.sin(a)*R(.2,.38)));
        const branch=add(new THREE.CylinderGeometry(.008,.032,start.distanceTo(end),5),bark,...start.clone().add(end).multiplyScalar(.5).toArray());branch.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),end.sub(start).normalize());
      }
    }
  }
  // Débris bas en groupes instanciés : beaucoup de détails, peu d’appels de rendu.
  const rust=texture('rust'),brass=texture('brass'),cloth=texture('cloth');
  const period=prewarArchitectureMaterials3(),batches=new Map(),detailCounts={};
  const scatter=(key,geometry,material,x,y,z,sx,sy,sz,angle=0,tilt=0)=>{
    if(!batches.has(key))batches.set(key,{geometry,material,transforms:[]});else geometry.dispose();
    const dummy=new THREE.Object3D();dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(tilt,angle,0);dummy.updateMatrix();batches.get(key).transforms.push(dummy.matrix.clone());
  };
  const ruins=(G.terrainPieces||[]).filter(p=>p&&['building','corner'].includes(p.kind));
  const types=['brick','tile','timber','sheet','sandbag','cartridge','pipe','wheel','bottle'];
  let placed=0;
  for(let attempt=0;attempt<1200&&placed<190;attempt++){
    const kind=types[placed%types.length],radius=kind==='timber'||kind==='sheet'||kind==='wheel'?.48:.32;
    let x=R(.6,BW-.6),z=R(.6,BH-.6);
    if(ruins.length&&random()<.6){
      const p=ruins[Math.floor(random()*ruins.length)],edge=Math.floor(random()*4),offset=R(.7,1.7);
      x=edge===0?p.x-offset:edge===1?p.x+p.w+offset:R(p.x,p.x+p.w);
      z=edge===2?p.y-offset:edge===3?p.y+p.h+offset:R(p.y,p.y+p.h);
    }
    if(!free(x,z,radius))continue;
    occupied.push({x,z,r:radius});placed++;detailCounts[kind]=(detailCounts[kind]||0)+1;
    const angle=R(0,Math.PI*2);
    if(kind==='brick'||kind==='tile'){
      for(let i=0;i<6;i++){
        const tile=kind==='tile',sx=tile?R(.16,.26):R(.12,.23),sy=tile?.025:R(.055,.10),sz=tile?R(.13,.22):R(.07,.12);
        scatter(kind,new THREE.BoxGeometry(1,1,1),period[0],x+R(-.22,.22),sy/2+R(0,.025),z+R(-.22,.22),sx,sy,sz,R(0,6.28),R(-.12,.12));
      }
    }else if(kind==='timber'){
      for(let i=0;i<3;i++)scatter('timber',new THREE.BoxGeometry(1,1,1),wood,x+R(-.12,.12),.035+i*.025,z+R(-.12,.12),R(.45,.85),.045,R(.06,.11),angle+R(-.45,.45));
      scatter('beam',new THREE.BoxGeometry(1,1,1),bark,x,.07,z,.65,.11,.12,angle+.4);
    }else if(kind==='sheet'){
      // Tôle ondulée froissée : vraie surface en relief, bords irréguliers.
      const geo=new THREE.PlaneGeometry(.7,.48,16,4),pos=geo.attributes.position;
      for(let i=0;i<pos.count;i++)pos.setZ(i,.025*Math.sin(pos.getX(i)*90)+.04*Math.pow(pos.getY(i)/.24,2));geo.computeVertexNormals();geo.rotateX(-Math.PI/2);
      const mesh=add(geo,rust,x,.055,z);mesh.rotation.y=angle;mesh.name='scattered-corrugated-sheet';mesh.material.side=THREE.DoubleSide;
    }else if(kind==='sandbag'){
      for(let i=0;i<3;i++)scatter('torn-bags',roundedTerrainBox3(1,1,1,.15),cloth,x+R(-.17,.17),.055+i*.012,z+R(-.17,.17),.29,.10,.18,angle+R(-.7,.7));
      for(let i=0;i<4;i++)scatter('spilled-earth',new THREE.DodecahedronGeometry(1,0),stones[1],x+R(-.26,.26),.025,z+R(-.26,.26),.045,.025,.035,R(0,6.28));
    }else if(kind==='cartridge'){
      for(let i=0;i<7;i++)scatter('spent-cartridges',new THREE.CylinderGeometry(1,1,1,6).rotateZ(Math.PI/2),brass,x+R(-.24,.24),.022,z+R(-.24,.24),.09,.018,.018,R(0,6.28));
      scatter('ammo-box-fragment',new THREE.BoxGeometry(1,1,1),wood,x,.045,z,.25,.08,.15,angle);
    }else if(kind==='pipe'){
      scatter('broken-pipe',new THREE.CylinderGeometry(.07,.07,1,8,1,true).rotateZ(Math.PI/2),rust,x,.075,z,.65,1,1,angle);
      scatter('pipe-flange',new THREE.TorusGeometry(.085,.016,5,10).rotateY(Math.PI/2),rust,x+Math.cos(angle)*.29,.075,z-Math.sin(angle)*.29,1,1,1,angle);
    }else if(kind==='wheel'){
      // Restes d’une charrette, jante couchée et rayons cassés.
      scatter('cart-wheel',new THREE.TorusGeometry(.25,.025,5,16,Math.PI*1.7).rotateX(Math.PI/2),rust,x,.04,z,1,1,1,angle);
      for(let i=0;i<4;i++)scatter('cart-spokes',new THREE.BoxGeometry(1,1,1),wood,x+R(-.05,.05),.045,z,.44,.035,.035,angle+i*Math.PI/4);
      scatter('cart-hub',new THREE.CylinderGeometry(.06,.06,.08,8),wood,x,.05,z,1,1,1);
    }else{
      for(let i=0;i<3;i++)scatter('bottle-shards',new THREE.DodecahedronGeometry(1,0),leaf,x+R(-.2,.2),.035,z+R(-.2,.2),.05,.03,.09,R(0,6.28));
      scatter('fallen-sign-board',new THREE.BoxGeometry(1,1,1),period[5],x,.025,z,.32,.035,.21,angle);
    }
  }
  for(const [key,batch] of batches){
    const mesh=new THREE.InstancedMesh(batch.geometry,batch.material,batch.transforms.length);mesh.name='scattered-'+key;
    batch.transforms.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));mesh.instanceMatrix.needsUpdate=true;mesh.receiveShadow=true;mesh.castShadow=false;group.add(mesh);
  }
  group.userData.detailCounts=detailCounts;
  // Affiches sur une face réellement existante ; petites caisses au pied de cette face.
  for(const t of G.terrain.filter(t=>t.k==='wall')){
    const horizontal=t.w>=t.h;
    const candidates=world.children.filter(m=>m.isMesh&&m.userData.terrainPieceId===t.pieceId&&m.position.x>=t.x&&m.position.x<=t.x+t.w&&m.position.z>=t.y&&m.position.z<=t.y+t.h&&m.geometry.type==='BoxGeometry'&&m.geometry.parameters.height>.6);
    if(!candidates.length)continue;
    const wall=candidates[Math.floor(candidates.length/2)],height=wall.geometry.parameters.height;
    const x=wall.position.x,z=wall.position.z;
    const poster=add(new THREE.PlaneGeometry(.34,Math.min(.48,height*.5),3,3),paper,horizontal?x:t.x+t.w+.012,Math.min(.75,height*.52),horizontal?t.y+t.h+.012:z);
    if(!horizontal)poster.rotation.y=Math.PI/2;
    poster.castShadow=false;
    const pos=poster.geometry.attributes.position;for(let i=0;i<pos.count;i++)pos.setZ(i,.004*Math.sin(i*3.7));pos.needsUpdate=true;poster.geometry.computeVertexNormals();
    const crate=add(new THREE.BoxGeometry(.36,.3,.32),wood,horizontal?x+.38:t.x+t.w+.185,.15,horizontal?t.y+t.h+.165:z+.38);crate.rotation.y=horizontal?0:Math.PI/2;
  }
  world.add(group);return group;
}
// Rez-de-chaussée occultant continu ; ouvertures dans les étages au-dessus des figurines standard.
function ruinedBuildingWall3(t,piece,add){
  const horizontal=t.w>=t.h,len=horizontal?t.w:t.h,depth=horizontal?t.h:t.w;
  const random=mulberry(Math.round(piece.w*197+piece.h*977+piece.x*113+piece.y*313)),R=(a,b)=>a+random()*(b-a);
  const type=piece.buildingType||'house',storeys=type==='apartment'?3:type==='church'?2:(type==='warehouse'||type==='market')?1:1+Math.floor(random()*3);
  const baseHeight=type==='warehouse'?3.25:type==='church'?3.05:2.85,top=baseHeight+.55+(storeys-1)*1.7;
  const period=prewarArchitectureMaterials3(),materials=[period[1],period[0],period[1]],stone=period[2],dark=period[4].clone();dark.color.multiplyScalar(.48);
  const put=(along,y,width,height,thickness=depth,across=0,material=stone,tag='ruin-wall',exposed=false)=>{
    const geometry=new THREE.BoxGeometry(horizontal?width:thickness,height,horizontal?thickness:width,2,1,2);
    const uv=geometry.attributes.uv,pos=geometry.attributes.position,norm=geometry.attributes.normal;
    for(let i=0;i<pos.count;i++){
      if(exposed && pos.getY(i)>0){
        // Cassures cohérentes sur les sommets, sans réduire le soubassement occultant.
        const a=horizontal?pos.getX(i):pos.getZ(i);
        pos.setY(i,pos.getY(i)-Math.min(height*.42,.07+.13*Math.abs(Math.sin(a*19+along*13+y*7))));
      }
      uv.setXY(i,(Math.abs(norm.getX(i))>.5?pos.getZ(i):pos.getX(i))/2,Math.abs(norm.getY(i))>.5?pos.getZ(i)/2:(pos.getY(i)+y)/2);
    }
    geometry.computeVertexNormals();
    const mesh=add(geometry,material,horizontal?t.x+along:t.x+t.w/2+across,y,horizontal?t.y+t.h/2+across:t.y+along);mesh.name=tag;return mesh;
  };
  const n=Math.max(2,Math.floor(len/1.2)),seg=len/n;
  for(let i=0;i<n;i++){
    const c=(i+.5)*seg,height=top-R(0,.25);
    // Minimum 2,85 pouces de mur plein, y compris sous les fenêtres.
    put(c,baseHeight/2,seg,baseHeight,depth,0,materials[i%3]);
    if(storeys===1){
      const cap=put(c,(baseHeight+height)/2,seg,height-baseHeight);const positions=cap.geometry.attributes.position;
      for(let j=0;j<positions.count;j++)if(positions.getY(j)>0)positions.setY(j,positions.getY(j)-R(.02,.25));cap.geometry.computeVertexNormals();
    }else for(let floor=0;floor<storeys-1;floor++){
      const sill=baseHeight+floor*1.7,opening=.95,band=.28;
      put(c,sill+band/2,seg,band);
      put(c-seg*.4,sill+band+opening/2,seg*.2,opening,depth,0,stone,'ruin-wall',floor===storeys-2);
      put(c+seg*.4,sill+band+opening/2,seg*.2,opening,depth,0,stone,'ruin-wall',floor===storeys-2);
      const exposedTop=floor===storeys-2;
      // Les linteaux intermédiaires rejoignent exactement le niveau suivant (pas de bande flottante).
      const lintelHeight=exposedTop?.26:1.7-band-opening;
      const lintelY=sill+band+opening+lintelHeight/2;
      // Quelques linteaux absents : fenêtres éventrées jusqu’au sommet.
      if(!exposedTop || i%3!==1)put(c,lintelY,seg,lintelHeight,depth,0,stone,'ruin-wall',exposedTop);
      put(c,sill+.24,seg*.77,.10,depth+.12,0,materials[2],'broken-window-sill');
      for(const side of [-1,1]){
        const frame=put(c+side*seg*.31,sill+.73,.045,.68,.085,depth/2+.025,stone,'broken-window-frame');
        if(i%2)frame.rotation[horizontal?'z':'x']=side*.09;
      }
      // Tessons opaques et irréguliers, limités aux coins de l’ouverture.
      const shape=new THREE.Shape();shape.moveTo(0,0);shape.lineTo(seg*.15,0);shape.lineTo(seg*.04,.22);shape.closePath();
      const glass=add(new THREE.ShapeGeometry(shape),dark,horizontal?t.x+c-seg*.27:t.x+t.w+.01,sill+.31,horizontal?t.y+t.h+.01:t.y+c-seg*.27);glass.name='broken-window-shard';if(!horizontal)glass.rotation.y=Math.PI/2;
    }
  }
  // Encadrement fracassé d’une ancienne porte condamnée par les décombres.
  if(len>2.8){
    const c=len*.5,face=depth/2+.055;
    put(c,1.05,.82,2.1,.045,face,dark,'ruined-door-recess');
    put(c-.5,1.16,.16,2.32,.18,face,materials[2],'ruined-door-frame');
    put(c+.5,.9,.16,1.8,.18,face,materials[2],'ruined-door-frame');
    const lintel=put(c-.22,2.34,.62,.20,.2,face,materials[2],'ruined-door-lintel');lintel.rotation[horizontal?'z':'x']=.13;
    for(let i=0;i<5;i++){
      const brick=put(c+R(-.4,.4),R(.1,.45),R(.15,.3),R(.15,.3),.25,face+.04,materials[i%3],'door-rubble');brick.rotation.set(R(-.4,.4),R(-.4,.4),R(-.4,.4));
    }
  }
  return storeys;
}
function ruinedBuildingFloors3(piece,add){
  const random=mulberry(Math.round(piece.w*197+piece.h*977+piece.x*113+piece.y*313));
  const type=piece.buildingType||'house',storeys=type==='apartment'?3:type==='church'?2:(type==='warehouse'||type==='market')?1:1+Math.floor(random()*3);if(storeys===1)return;
  const material=prewarArchitectureMaterials3()[2],iron=prewarArchitectureMaterials3()[3],flipX=piece.turn===1||piece.turn===2,flipY=(piece.turn||0)>=2;
  const x=flipX?piece.x+.48:piece.x+piece.w-.48,z=flipY?piece.y+.48:piece.y+piece.h-.48,dx=flipX?1:-1,dz=flipY?1:-1;
  for(let floor=0;floor<storeys-1;floor++){
    const y=2.83+floor*1.7,w=Math.min(piece.w-.9,2.1+random()*.6),h=Math.min(piece.h-.9,1.6+random()*.6);
    const shape=new THREE.Shape();shape.moveTo(0,0);shape.lineTo(w,0);shape.lineTo(w*.9,h*.3);shape.lineTo(w*.55,h*.32);shape.lineTo(w*.6,h*.65);shape.lineTo(w*.18,h);shape.lineTo(0,h*.9);shape.closePath();
    const geometry=new THREE.ExtrudeGeometry(shape,{depth:.13,bevelEnabled:false});
    // Les fragments restent à l’intérieur de l’emprise du bâtiment.
    const pos=geometry.attributes.position,uv=geometry.attributes.uv;
    for(let i=0;i<pos.count;i++){const a=pos.getX(i),b=pos.getY(i),c=pos.getZ(i);pos.setXYZ(i,x+dx*a,y+c,z+dz*b);uv.setXY(i,a/2,b/2);}geometry.computeVertexNormals();
    const slab=add(geometry,material,0,0,0);slab.name='collapsed-upper-floor';
    // Balcon intérieur brisé, dalle ébréchée et balustrade interrompue.
    const bx=x+dx*Math.min(w*.7,1.45),bz=z+dz*Math.min(h*.6,1.05);
    const balcony=add(roundedTerrainBox3(.85,.12,.5,.03),material,bx,y+.1,bz);balcony.name='ruined-balcony';
    for(let i=0;i<3;i++){
      const post=add(new THREE.BoxGeometry(.035,.38-i*.07,.035),iron,bx-.3+i*.26,y+.3,bz+dz*.22);post.rotation.z=i===2?.23:0;post.name='broken-balustrade';
    }
    const rail=add(new THREE.BoxGeometry(.48,.035,.035),iron,bx-.08,y+.49,bz+dz*.22);rail.rotation.z=.12;
    for(let i=0;i<2;i++){const curl=add(new THREE.TorusGeometry(.075,.012,5,12,Math.PI*1.65),iron,bx-.19+i*.25,y+.30,bz+dz*.22);curl.rotation.z=i*.5;curl.name='wrought-iron-scroll';}
  }
}
function ruinedBuildingTypeDetails3(piece,add){
  const type=piece.buildingType||'house',horizontal=(piece.buildingFace||'x')==='x';
  const [brick,plaster,stone,iron,wood]=prewarArchitectureMaterials3();
  const length=horizontal?piece.w:piece.h,mid=length/2,front=horizontal?piece.y+piece.h+.05:piece.x+piece.w+.05;
  const box=(along,y,width,height,depth,material,name)=>{
    const mesh=add(new THREE.BoxGeometry(horizontal?width:depth,height,horizontal?depth:width),material,
      horizontal?piece.x+along:front,y,horizontal?front:piece.y+along);mesh.name=name;return mesh;
  };
  if(type==='house'){
    const width=Math.max(1.5,Math.min(length-.6,length*.72)),gable=new THREE.Shape();
    gable.moveTo(0,0);gable.lineTo(width,0);gable.lineTo(width*.5,.95);gable.closePath();
    const mesh=add(new THREE.ExtrudeGeometry(gable,{depth:.18,bevelEnabled:false}),brick,
      horizontal?piece.x+(length-width)/2:front,2.75,horizontal?front:piece.y+(length-width)/2);
    if(!horizontal)mesh.rotation.y=Math.PI/2;mesh.name='house-gable-roof';
    // Deux pans de toiture cassés donnent une vraie silhouette de maison.
    if(horizontal){
      for(const side of [-1,1]){const roof=add(new THREE.BoxGeometry(width,.13,piece.h*.58),brick,piece.x+(length-width)/2+width/2,3.22,piece.y+piece.h*(side<0?.25:.75));roof.rotation.x=side*.46;roof.name='house-pitched-roof';}
    }else{
      for(const side of [-1,1]){const roof=add(new THREE.BoxGeometry(piece.w*.58,.13,length),brick,piece.x+piece.w*(side<0?.25:.75),3.22,piece.y+(length-width)/2+width/2);roof.rotation.z=-side*.46;roof.name='house-pitched-roof';}
    }
    for(const side of [-1,1]){
      const brace=box(length*.5+side*.48,2.98,.07,.60,.08,wood,'house-gable-brace');brace.rotation[horizontal?'z':'x']=side*.52;
    }
    const chimney=box(length*.78,3.20,.38,1.0,.42,stone,'house-chimney');
    box(length*.78,3.73,.52,.12,.52,brick,'house-chimney-cap');
  }else if(type==='apartment'){
    // Étages superposés, bandeaux continus et baies répétées signalent un immeuble urbain.
    for(const y of [3.02,4.70,6.38]){
      box(mid,y,length*.94,.12,.22,stone,'apartment-floor-belt');
      for(const along of [length*.18,length*.5,length*.82]){
        box(along,y+.68,.64,.82,.18,brick,'apartment-window-recess');
        box(along,y+1.12,.76,.10,.22,stone,'apartment-window-lintel');
      }
    }
    for(const along of [length*.3,length*.7]){
      for(const y of [3.58,5.26]){
        box(along,y,.98,.16,.78,stone,'apartment-balcony-slab');
        for(let i=0;i<7;i++)box(along-.42+i*.14,y+.31,.035,.60,.045,iron,'apartment-balcony-rail');
        box(along,y+.62,.96,.05,.05,iron,'apartment-handrail');
      }
    }
    box(mid,6.98,length*.94,.23,.32,stone,'apartment-cornice');
  }else if(type==='church'){
    const tx=horizontal?piece.x+length*.76:front,tz=horizontal?front:piece.y+length*.76;
    const tower=add(new THREE.BoxGeometry(.86,3.2,.86),stone,tx,3.05,tz);tower.name='church-bell-tower';
    for(let side=0;side<2;side++){
      const aperture=add(new THREE.BoxGeometry(.27,.54,.035),mat3(0x302b28),tx+(side?0:-.19),4.0,tz+.45);aperture.name='church-belfry-arch';
    }
    const roof=add(new THREE.ConeGeometry(.76,1.2,4),brick,tx,5.18,tz);roof.rotation.y=Math.PI/4;roof.name='church-spire';
    const crossStem=add(new THREE.BoxGeometry(.07,.72,.07),iron,tx,6.12,tz);crossStem.name='church-cross';
    add(new THREE.BoxGeometry(.42,.07,.07),iron,tx,6.18,tz).name='church-crossbar';
    // Nef à toit en bâtière et abside arrondie, visibles au-dessus des murs éventrés.
    if(horizontal){
      const nave=add(new THREE.BoxGeometry(piece.w*.72,.14,piece.h*.66),brick,piece.x+piece.w*.39,3.0,piece.y+piece.h*.48);nave.rotation.x=.36;nave.name='church-nave-roof';
      const apse=add(new THREE.CylinderGeometry(.72,.72,2.45,12,1,true,0,Math.PI),stone,piece.x+piece.w*.23,1.25,piece.y+piece.h*.52);apse.rotation.y=Math.PI/2;apse.name='church-apse';
    }else{
      const nave=add(new THREE.BoxGeometry(piece.w*.66,.14,piece.h*.72),brick,piece.x+piece.w*.48,3.0,piece.y+piece.h*.39);nave.rotation.z=-.36;nave.name='church-nave-roof';
      const apse=add(new THREE.CylinderGeometry(.72,.72,2.45,12,1,true,0,Math.PI),stone,piece.x+piece.w*.52,1.25,piece.y+piece.h*.23);apse.name='church-apse';
    }
    for(const along of [length*.2,length*.48])box(along,1.65,.34,2.75,.28,stone,'church-buttress');
  }else if(type==='warehouse'){
    const doorWidth=Math.min(1.9,length*.48);
    box(mid,1.2,doorWidth,2.15,.12,wood,'warehouse-loading-door');
    for(let i=-2;i<=2;i++)box(mid+i*.23,1.2,.04,2.1,.16,iron,'warehouse-door-strapping');
    box(mid,2.34,doorWidth+.25,.17,.24,stone,'warehouse-loading-lintel');
    for(const along of [length*.17,length*.83])box(along,2.25,.24,.35,.24,stone,'warehouse-door-pier');
    box(mid,2.63,length*.84,.15,.22,wood,'warehouse-beam');
    for(const along of [length*.22,length*.5,length*.78]){
      const rafter=box(along,3.10,.12,.92,.13,wood,'warehouse-roof-rafter');rafter.rotation[horizontal?'z':'x']=along<mid?-.42:.42;
    }
    for(let i=0;i<3;i++){
      const crate=add(new THREE.BoxGeometry(.48,.42,.42),wood,horizontal?piece.x+length*.2+i*.56:front,.23,horizontal?front:piece.y+length*.2+i*.56);
      crate.name='warehouse-loading-crate';
    }
  }else if(type==='market'){
    const fabrics=marketFabricMaterials3(),count=Math.max(3,Math.floor(length/.46)),seg=length/count;
    for(let i=0;i<count;i++)box((i+.5)*seg,2.35,seg*.98,.13,.84,fabrics[i%2],'market-striped-awning');
    for(const along of [length*.17,length*.5,length*.83])box(along,1.2,.075,2.4,.075,iron,'market-awning-post');
    box(mid,.95,length*.7,.13,.7,wood,'market-stall-counter');
    for(const along of [length*.25,length*.5,length*.75]){
      box(along,1.42,.42,.36,.48,wood,'market-display-crate');
      const goods=add(new THREE.SphereGeometry(.13,8,6),mat3(0x8d5739),horizontal?piece.x+along:front+.08,1.68,horizontal?front+.08:piece.y+along);goods.scale.set(1,.65,1);goods.name='market-produce';
    }
    const sign=add(new THREE.BoxGeometry(.7,.38,.08),prewarArchitectureMaterials3()[5],horizontal?piece.x+mid:front,2.75,horizontal?front:piece.y+mid);sign.name='market-hanging-sign';
  }
}
let marketFabrics3=null;
function marketFabricMaterials3(){
  if(marketFabrics3)return marketFabrics3;
  marketFabrics3=['#713f35','#b09a70'].map((base,index)=>{
    const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');g.fillStyle=base;g.fillRect(0,0,128,128);
    for(let x=0;x<128;x+=8){g.fillStyle=index?'rgba(54,43,32,.13)':'rgba(220,190,145,.12)';g.fillRect(x,0,3,128);}
    for(let y=0;y<128;y+=4){g.fillStyle='rgba(27,23,19,.12)';g.fillRect(0,y,128,1);}
    const map=new THREE.CanvasTexture(c);map.encoding=THREE.sRGBEncoding;map.wrapS=map.wrapT=THREE.RepeatWrapping;map.anisotropy=8;
    return new THREE.MeshStandardMaterial({map,bumpMap:map,bumpScale:.03,roughness:1,side:THREE.DoubleSide});
  });return marketFabrics3;
}
function build3dWorld(){
  // L'édition reconstruit le monde : libérer les anciens matériaux et marqueurs,
  // en conservant les textures partagées des décors.
  const shared=new Set([...(ruinMaterials3 || []),...(cornerMaterials3 || []),...(rubbleMaterials3 || []),...(sandbagMaterials3 || []),...(marketFabrics3 || []),...(forestMaterials3Cache ? [forestMaterials3Cache.bark, forestMaterials3Cache.bush, ...forestMaterials3Cache.leaves] : []),...Object.values(prewarMaterials3 || {}).flat()]);
  const keptTextures=new Set([...shared].flatMap(m=>[m.map,m.bumpMap]).filter(Boolean)),disposed=new Set();
  const dispose=o=>{
    R3.scene.remove(o);
    o.traverse(node=>{
      if(node.geometry && !disposed.has(node.geometry)){disposed.add(node.geometry);node.geometry.dispose();}
      for(const material of (Array.isArray(node.material)?node.material:[node.material])){
        if(!material || shared.has(material) || disposed.has(material))continue;
        disposed.add(material);
        for(const texture of [material.map,material.bumpMap,material.roughnessMap])if(texture && !keptTextures.has(texture) && !disposed.has(texture)){disposed.add(texture);texture.dispose();}
        material.dispose();
      }
    });
  };
  if(R3.world)dispose(R3.world);
  for(const prop of [...R3.cacheMeshes,...R3.objMeshes])dispose(prop.g);
  if(!G.layer || G.layer.w !== cv.width || G.layer.src !== G.terrain){ G.layer = buildTerrainLayer(); G.layer.src = G.terrain; }
  const w = new THREE.Group(); R3.world = w; R3.worldKey = G.terrain; R3.forests = []; R3.cacheMeshes = []; R3.objMeshes = []; R3.trainDoors = [];
  // sol
  reliefBuild(); reliefDrapeOverlay();   // altitude du sol peint et calque 2D posé dessus (relief3d.js)
  const gc = buildTerrainLayer(true, MAT_HI / cv.width).c;   // Armoured Train : sol sans le dessin 2D du train (il masquait le dessous du pont)
  const aniso = Math.min(16, R3.renderer.capabilities.getMaxAnisotropy());
  const gt = new THREE.CanvasTexture(gc); gt.encoding = THREE.sRGBEncoding; gt.anisotropy = aniso;
  const groundBump = new THREE.CanvasTexture(battlefieldMat().relief), rm = new THREE.CanvasTexture(matRoughness()); groundBump.anisotropy = rm.anisotropy = aniso;
  const groundMat = new THREE.MeshStandardMaterial({map:gt, bumpMap:groundBump, bumpScale:.075, roughnessMap:rm, roughness:1, metalness:0, color:new THREE.Color().setScalar(MATS[matName].gain)});   // flaques et glace brillantes : rugosité peinte avec le tapis (mats.js)
  reliefDetailMaterial(groundMat);   // grain fin répété : le sol reste net et en relief de près (relief3d.js)
  shineMat(groundMat, 0.9); AM.groundMat = groundMat; if(AM.wxTarget) ambienceEnvUpdate(R3.hemi.intensity);
  const hasTrenches=G.terrain.some(t=>t.k==='trench');
  const ground = new THREE.Mesh(reliefGroundGeometry(),groundMat);   // sol irrégulier, troué par le réseau de tranchées
  ground.receiveShadow = true; w.add(ground); reliefProps3d(w, groundMat);   // pierres, planches, herbes… du tapis en volume
  if(typeof ambienceLandscape === 'function') ambienceLandscape(w);   // sol lointain, décors et horizon (horizon3d.js)
  else { const outer = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI/2), mat3(0x1d1a14, 1)); outer.position.set(BW/2,hasTrenches?-1.25:-.05-RELIEF_BED,BH/2); outer.receiveShadow = true; w.add(outer); }
  { const rimM = mat3(0x2a251c), ry = hasTrenches ? -1.3 : -.27; for(const [sx, sz, x, z] of [[BW + 1, .5, BW/2, -.25], [BW + 1, .5, BW/2, BH + .25], [.5, BH, -.25, BH/2], [.5, BH, BW + .25, BH/2]]){ const rim = new THREE.Mesh(new THREE.BoxGeometry(sx, .5, sz), rimM); rim.position.set(x, ry, z); w.add(rim); } }   // socle du plateau : un cadre, pour que les creux du sol restent visibles
  let seed = 11; G.terrain.forEach(t => { seed = (seed*31 + Math.round(t.x*10) + Math.round(t.y*17)) | 0; }); const rnd = mulberry(seed), R = (a, b) => a + rnd()*(b - a);
  const add = (geo, m, x, y, z, cast = true) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; w.add(o); return o; };
  const wallMats = ruinWallMaterials3();
  for(const t of G.terrain){
    const firstTerrainMesh=w.children.length;
    const horiz = t.w >= t.h;
    if(t.k === 'battery' && t.warbandBattery){
      const cx=t.x+t.w/2, cz=t.y+t.h/2;
      add(new THREE.CylinderGeometry(t.w/2,t.w/2,.12,24),mat3(0x343735),cx,.06,cz);
      add(new THREE.BoxGeometry(.65,.45,.8),mat3(0x596052),cx,.35,cz);
      const barrel=add(new THREE.CylinderGeometry(.13,.17,1.5,12),mat3(0x454b42),cx+.55,.65,cz);
      barrel.rotation.z=-Math.PI/2;
    } else if(t.k === 'wall'){
      const piece = G.terrainPieces && G.terrainPieces[t.pieceId], isCorner = piece && piece.kind === 'corner';
      if(piece?.kind==='bunker')continue;
      if(piece && piece.kind==='building'){ruinedBuildingWall3(t,piece,add);}else{
      const len = horiz ? t.w : t.h, n = Math.max(1, Math.round(len/1.15)), seg = len/n;
      const other = isCorner && G.terrain.find(o => o !== t && o.pieceId === t.pieceId && o.k === 'wall');
      const junction = other && (horiz ? other.x+other.w/2-t.x : other.y+other.h/2-t.y);
      const profile = c => Math.max(.3, .42+1.8*Math.pow(Math.max(0, 1-Math.abs(c-junction)/len), .8)+.1*Math.sin(c*14)-.08*Math.abs(Math.sin(c*23)));
      const materials = isCorner ? [prewarArchitectureMaterials3()[1],prewarArchitectureMaterials3()[0],prewarArchitectureMaterials3()[1]] : wallMats;
      for(let i = 0; i < n; i++){
        const sampledHeight = rnd() < 0.18 ? R(0.5, 0.9) : R(1.3, 2.0), c = (i + .5)*seg;
        const hgt = isCorner ? profile(c) : sampledHeight;
        const geo = horiz ? new THREE.BoxGeometry(seg*0.98, hgt, t.h, isCorner ? 6 : 1, 1, 1) : new THREE.BoxGeometry(t.w, hgt, seg*0.98, 1, 1, isCorner ? 6 : 1);
        const position = geo.getAttribute('position'), normal = geo.getAttribute('normal'), uv = geo.getAttribute('uv');
        // Ébréchures dans le sommet, sans élargir l'emprise des murs.
        for(let v = 0; v < position.count; v++){
          const x = position.getX(v), y = position.getY(v), z = position.getZ(v);
          if(y > 0 && isCorner) position.setY(v, profile(c+(horiz ? x : z))-hgt/2);
          else if(y > 0) position.setY(v, y - .08*(1+Math.sin((x>0 ? 1 : 3)+(z>0 ? 2 : 5)+i*2.7)));
          // Échelle constante des pierres sur les faces longues, courtes et supérieures.
          const side = Math.abs(normal.getX(v))>.5;
          uv.setXY(v, (side ? z : x)/2, Math.abs(normal.getY(v))>.5 ? z/2 : (position.getY(v)+hgt/2)/2);
        }
        position.needsUpdate = true; uv.needsUpdate = true; geo.computeVertexNormals();
        add(geo, materials[(rnd()*3) | 0], horiz ? t.x + c : t.x + t.w/2, hgt/2, horiz ? t.y + t.h/2 : t.y + c);
        if(rnd() < 0.5){ const s = R(0.2, 0.4); add(new THREE.BoxGeometry(s, s*0.7, s), mat3(0x6b685e), (horiz ? t.x + c : t.x + t.w/2) + R(-0.4, 0.4), hgt - .16 + s*0.3, (horiz ? t.y + t.h/2 : t.y + c) + R(-0.4, 0.4)); }
      }
      }
    } else if(t.k === 'rubble'){
      const rubbleMats = difficultTerrainMaterials3(), n = Math.round(t.w*t.h*2.4);
      for(let i = 0; i < n; i++){ const s = R(0.12, 0.34), g = new THREE.DodecahedronGeometry(s, 0); const m = add(g, rubbleMats[(rnd()*3) | 0], t.x + R(0.2, t.w - 0.2), s*0.5, t.y + R(0.2, t.h - 0.2)); m.rotation.set(R(0, 3), R(0, 3), R(0, 3)); m.scale.y = 0.6; }
      for(let i = 0; i < 3; i++){ const m = add(new THREE.BoxGeometry(R(0.8, 1.6), 0.08, 0.18), mat3(0x6e5636), t.x + R(0.5, t.w - 0.5), R(0.15, 0.4), t.y + R(0.5, t.h - 0.5)); m.rotation.set(R(-0.2, 0.2), R(0, 3), R(-0.2, 0.2)); }
      { // Fragments de briques et poutres dans toutes les zones de décombres.
        const debris = mulberry(Math.round(t.x*887+t.y*163)), D = (a, b) => a+debris()*(b-a);
        for(let i = 0; i < 10; i++){
          const brick = add(new THREE.BoxGeometry(.32, .15, .22), (G.terrainPieces && G.terrainPieces[t.pieceId] && G.terrainPieces[t.pieceId].kind === 'corner' ? ruinCornerMaterials3() : rubbleMats)[i%3], t.x+D(.25, t.w-.25), D(.08, .2), t.y+D(.25, t.h-.25));
          brick.rotation.set(D(-.3, .3), D(0, Math.PI), D(-.3, .3));
        }
      }
    } else if(t.k === 'forest'){
      // Arbres sur leur socle de sous-bois : troncs, frondaisons qui s'effacent quand une figurine se tient dessous.
      const fm = forestMaterials3(), leafMats = fm.leaves.map(m => m.clone()), fr = mulberry(Math.round(t.x*613 + t.y*389)), F = (a, b) => a + fr()*(b - a);
      for(const tr of forestTrees(t)){
        const trunkH = tr.conifer ? tr.h*.45 : tr.h*.55;
        const trunk = add(new THREE.CylinderGeometry(.07 + tr.r*.05, .14 + tr.r*.08, trunkH, 7), fm.bark, tr.x, trunkH/2, tr.y); trunk.rotation.set(F(-.05, .05), tr.rot, F(-.05, .05));
        for(let k = 0; k < 3; k++){ const root = add(new THREE.CylinderGeometry(.03, .08, .7, 5), fm.bark, tr.x + Math.cos(tr.rot + k*2.1)*.22, .06, tr.y + Math.sin(tr.rot + k*2.1)*.22); root.rotation.set(0, -(tr.rot + k*2.1), Math.PI/2 - .25); }
        const leaf = leafMats[tr.conifer ? 0 : 1 + (tr.tone < .5 ? 0 : 1)];
        if(tr.conifer){ for(let k = 0; k < 3; k++){ const s = 1 - k*.25, cone = add(new THREE.ConeGeometry(tr.r*s, tr.h*.36, 8), leaf, tr.x, tr.h*.38 + k*tr.h*.19, tr.y); cone.rotation.y = tr.rot + k; } }
        else { for(let k = 0; k < 4; k++){ const a = tr.rot + k*1.7, d = k ? tr.r*.45 : 0, s = tr.r*(k ? F(.55, .75) : .8), blob = add(new THREE.IcosahedronGeometry(s, 1), leaf, tr.x + Math.cos(a)*d, trunkH + s*.45 + (k ? F(-.2, .4) : .5), tr.y + Math.sin(a)*d); blob.scale.y = .8; blob.rotation.set(F(0, 3), F(0, 3), 0); } }
      }
      for(let i = 0; i < Math.round(t.w*t.h/3); i++){ const s = F(.18, .38), b = add(new THREE.IcosahedronGeometry(s, 0), fm.bush, t.x + F(.4, t.w - .4), s*.5, t.y + F(.4, t.h - .4)); b.scale.y = .6; }   // fourrés bas
      for(let i = 0; i < Math.max(1, Math.round(t.w*t.h/12)); i++){ const log = add(new THREE.CylinderGeometry(.09, .11, F(1, 1.8), 7), fm.bark, t.x + F(.8, t.w - .8), .1, t.y + F(.8, t.h - .8)); log.rotation.set(0, F(0, 3), Math.PI/2); }   // bois mort
      (R3.forests = R3.forests || []).push({t, mats:leafMats, o:1});
    } else if(t.k === 'low'){
      const len = horiz ? t.w : t.h, n = Math.max(1, Math.round(len/0.9)), seg = len/n, masonry=t.style==='wall';
      const materials=masonry ? wallMats : linearTerrainMaterials3();
      if(masonry || typeof buildDecorDetails3d !== 'function') for(let row = 0; row < 2; row++) for(let i = 0; i < n; i++){   // sacs de sable : posés un à un par decor3d.js
        const c = Math.min(len-seg*.5,(i + .5)*seg + (row ? seg*.15 : 0));
        const geo = roundedTerrainBox3(horiz ? seg*.94 : Math.max(t.w,.6)*(row ? .85 : 1), .3, horiz ? Math.max(t.h,.6)*(row ? .85 : 1) : seg*.94, masonry ? .025 : .12);
        const m = add(geo, materials[(rnd()*3)|0], horiz ? t.x + c : t.x + t.w/2, 0.15 + row*0.28, horiz ? t.y + t.h/2 : t.y + c); m.scale.set(1, 1, 1);
      }
    } else if(t.k === 'wire'){
      const len = horiz ? t.w : t.h, width = horiz ? t.h : t.w, posts = Math.max(2, Math.round(len/1.7)+1);
      const rust = new THREE.MeshStandardMaterial({color:0x736052,roughness:.85,metalness:.45});
      const wireMat = typeof shineMat === 'function' ? shineMat(new THREE.MeshStandardMaterial({color:0xb9b2a2,roughness:.28,metalness:.95}), 1.6) : rust;   // fil d'acier brillant
      const steel = new THREE.LineBasicMaterial({color:0xe6e0d0});
      const point = (along, height, across) => new THREE.Vector3(horiz ? t.x+along : t.x+t.w/2+across, height, horiz ? t.y+t.h/2+across : t.y+along);
      for(let i=0;i<posts;i++){
        const c=.12+i/(posts-1)*(len-.24), p=point(c,.52,0);
        const post=add(new THREE.BoxGeometry(.07,1.04,.07),mat3(0x594737,1),p.x,p.y,p.z);
        post.rotation.z=.08*Math.sin(i*3.1);
        add(new THREE.BoxGeometry(horiz ? .06 : Math.min(width*.7,.8),.06,horiz ? Math.min(width*.7,.8) : .06),rust,p.x,.78,p.z);
      }
      const barbs=[];
      for(const offset of [-.16,.16]){
        const pts=[], steps=Math.ceil(len*45), radius=Math.min(.36,width*.27);
        for(let i=0;i<=steps;i++){
          const c=.1+i/steps*(len-.2), angle=c*Math.PI*2/.48;
          const p=point(c,.48+Math.sin(angle)*radius,offset+Math.cos(angle)*radius);pts.push(p);
          if(i%7===0){
            for(const sign of [-1,1])barbs.push(p.x-.065,p.y-.07,p.z+sign*.045,p.x+.065,p.y+.07,p.z-sign*.045);
          }
        }
        const geo=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),steps,.016,5,false);
        const wire=new THREE.Mesh(geo,wireMat);wire.castShadow=true;wire.receiveShadow=true;w.add(wire);
      }
      const barbGeo=new THREE.BufferGeometry();barbGeo.setAttribute('position',new THREE.Float32BufferAttribute(barbs,3));
      w.add(new THREE.LineSegments(barbGeo,steel));
      for(const height of [.3,.78])w.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([point(.1,height,0),point(len-.1,height,0)]),steel));
    } else if(t.k === 'crater'){
      // Bourrelet de terre irrégulier : le centre reste ouvert sur le fond peint.
      const segments = 64, radii = [.5, .65, .79, .88, 1], heights = [.015, .12, .3, .18, .015];
      const positions = [], colors = [], uvs = [], indices = [];
      const cr = mulberry(Math.round(t.x*173 + t.y*977 + t.w*619 + t.h*317));
      for(let ring = 0; ring < radii.length; ring++) for(let i = 0; i <= segments; i++){
        const j = i%segments, a = j/segments*Math.PI*2;
        const edge = .93 + .035*Math.sin(j*1.7) + .025*Math.cos(j*2.3), r = radii[ring]*edge;
        const x = t.x+t.w/2+Math.cos(a)*Math.min(t.w,t.h)/2*r, z = t.y+t.h/2+Math.sin(a)*Math.min(t.w,t.h)/2*r;
        const h = heights[ring]*(1 + .2*Math.sin(j*2.1) + .12*Math.cos(j*.9));
        positions.push(x, h, z); uvs.push(x/BW, 1-z/BH);
        const tone = .8+cr()*.2; colors.push(tone, tone, tone);
        if(ring && i){ const k = ring*(segments+1)+i; indices.push(k, k-1, k-segments-2, k, k-segments-2, k-segments-1); }
      }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices); geo.computeVertexNormals();
      const material = new THREE.MeshStandardMaterial({map:gt, vertexColors:true, roughness:1, metalness:0});
      const crater = new THREE.Mesh(geo, material); crater.castShadow = true; crater.receiveShadow = true; w.add(crater);
    } else if(t.k === 'landmark'){
      const firstMesh=w.children.length, cx=t.x+t.w/2, cz=t.y+t.h/2, style=t.style || 'statue';
      const stone=difficultTerrainMaterials3()[2], dark=mat3(0x302a22), bronze=mat3(0x746b4b,.8);
      add(roundedTerrainBox3(t.w,.22,t.h,.04),wallMats[1],cx,.11,cz);
      add(roundedTerrainBox3(t.w*.8,.2,t.h*.8,.03),wallMats[0],cx,.31,cz);
      if(style==='altar'){
        for(const dx of [-.38,.38]) add(new THREE.BoxGeometry(.2,.55,.65),stone,cx+dx,.66,cz);
        add(roundedTerrainBox3(t.w*.9,.18,t.h*.7,.03),stone,cx,.99,cz);
        for(const dx of [-.4,.4]){
          add(new THREE.CylinderGeometry(.055,.055,.2,8),mat3(0xc2b389),cx+dx,1.18,cz);
          add(new THREE.SphereGeometry(.035,6,4),mat3(0xd79d4c),cx+dx,1.3,cz);
        }
      } else if(style==='shrine'){
        add(new THREE.BoxGeometry(t.w*.72,1.15,.22),wallMats[1],cx,.97,cz-.28);
        for(const dx of [-.45,.45])add(new THREE.BoxGeometry(.18,1.15,.65),stone,cx+dx,.97,cz);
        add(new THREE.BoxGeometry(.65,.9,.04),dark,cx,.95,cz-.15);
        add(new THREE.BoxGeometry(.1,.6,.12),bronze,cx,1,cz-.08);
        add(new THREE.BoxGeometry(.4,.1,.12),bronze,cx,1.12,cz-.08);
        const roof=add(new THREE.ConeGeometry(.78,.48,4),stone,cx,1.78,cz);roof.rotation.y=Math.PI/4;
      } else if(typeof buildDecorDetails3d !== 'function'){   // statue détaillée : decor3d.js
        add(new THREE.BoxGeometry(.65,.45,.65),wallMats[0],cx,.62,cz);
        add(new THREE.CylinderGeometry(.18,.35,.85,7),stone,cx,1.26,cz);
        add(new THREE.SphereGeometry(.19,8,6),stone,cx,1.85,cz);
        const arms=add(new THREE.BoxGeometry(.85,.18,.22),stone,cx,1.52,cz);arms.rotation.z=-.1;
        add(new THREE.BoxGeometry(.06,1.3,.06),bronze,cx+.48,1.12,cz);
      }
      const angle=(t.turn || 0)*Math.PI/2;
      for(const mesh of w.children.slice(firstMesh)){
        const dx=mesh.position.x-cx,dz=mesh.position.z-cz;
        mesh.position.x=cx+dx*Math.cos(angle)+dz*Math.sin(angle);
        mesh.position.z=cz-dx*Math.sin(angle)+dz*Math.cos(angle);mesh.rotation.y+=angle;
      }
    } else if(t.k === 'slope'){ /* dessiné avec le remblai */
    } else if(t.k === 'embank'){ trainEmbank(add, t);
    } else if(t.k === 'bridge'){ trainBridge(add, t);
    } else if(t.k === 'wagon'){ trainWagon(add, t);
    } else if(t.k === 'trench'){
      // Les parois sont construites autour de l'union complète, pour ouvrir les jonctions.
    }
    const periodPiece=G.terrainPieces && G.terrainPieces[t.pieceId];
    if(t.k==='wall' && periodPiece && ['building','corner'].includes(periodPiece.kind))prewarFacadeDetails3(t,periodPiece,w.children.slice(firstTerrainMesh),add);
    for(const mesh of w.children.slice(firstTerrainMesh))mesh.userData.terrainPieceId=t.pieceId;
  }
  if(hasTrenches)buildTrenchNetwork3d(add);
  if(typeof buildDecorDetails3d === 'function')buildDecorDetails3d(add);   // détails et accessoires des autres décors
  R3.bunkerRoofs=[];
  for(const [id,piece] of (G.terrainPieces||[]).entries())if(piece?.kind==='bunker'){const start=w.children.length,roofs=buildIntactBunker3d(piece,add);for(const mesh of w.children.slice(start))mesh.userData.terrainPieceId=id;R3.bunkerRoofs.push({piece,roofs});}
  if(typeof isTrain === 'function' && isTrain() && G.train) trainBattery(add);   // Gun Battery : Grand Cannon sur le wagon central
  for(const piece of (G.terrainPieces||[])){
    if(!piece || piece.kind!=='building')continue;
    const start=w.children.length;ruinedBuildingTypeDetails3(piece,add);ruinedBuildingFloors3(piece,add);
    const id=G.terrainPieces.indexOf(piece);for(const mesh of w.children.slice(start))mesh.userData.terrainPieceId=id;
  }
  // décors
  for(const d of (G.layer.items || [])){
    if(d.k === 'cross'){ const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.0, 0.12), mat3(0x8b6b3d))); const a = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.12, 0.12), mat3(0x8b6b3d)); a.position.y = 0.25; g.add(a); g.position.set(d.x, 0.5, d.y); g.rotation.set(R(-0.15, 0.15), R(0, 3), R(-0.2, 0.2)); g.traverse(o => { o.castShadow = true; }); w.add(g); }
    else if(d.k === 'tree'){ const g = new THREE.Group(); const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.2, 2.6, 7), mat3(0x2a2018)); tr.position.y = 1.3; g.add(tr); for(let i = 0; i < 5; i++){ const b = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.07, 1.3, 5), mat3(0x2a2018)); const a = R(0, 6.28); b.position.set(Math.cos(a)*0.4, 2.0 + R(0, 0.6), Math.sin(a)*0.4); b.rotation.set(Math.sin(a)*0.9, 0, -Math.cos(a)*0.9); g.add(b); } g.position.set(d.x, 0, d.y); g.traverse(o => { o.castShadow = true; }); w.add(g); }
    else if(d.k === 'barrel'){ add(new THREE.CylinderGeometry(0.4, 0.4, 0.85, 12), mat3(0x6b4a2b), d.x, 0.43, d.y); }
    else { for(let i = 0; i < 4; i++){ const m = add(new THREE.BoxGeometry(R(0.3, 0.8), 0.06, 0.12), mat3(i % 2 ? 0x6e5636 : 0x7b7a72), d.x + R(-0.5, 0.5), 0.05, d.y + R(-0.4, 0.4)); m.rotation.y = R(0, 3); } }
  }
  addBattlefieldDetails3(w);
  batchStaticWorld3(w);
  w.traverse(o => { o.matrixAutoUpdate = false; o.updateMatrix(); });   // perf : le décor ne bouge plus, on évite de recalculer ses matrices à chaque image
  R3.scene.add(w);
}
// perf : le décor fixe (murs, planches, sacs, gravats, accessoires…) est fusionné par matériau : la carte graphique reçoit
// un dessin par matériau au lieu d'un par objet, pour l'image comme pour la carte d'ombres. Restent à part ce qu'on masque,
// recolore ou anime objet par objet (toits de bunker, portes du train, paysage et salle d'ambiance) et les matériaux translucides.
// Chaque lot garde la table « triangles → décor » pour que le clic sur un décor (phase de terrain) retrouve sa pièce.
function batchStaticWorld3(w){
  const keep = new Set();
  if(typeof AM !== 'undefined') for(const v of Object.values(AM)) if(v && v.isObject3D) keep.add(v);
  for(const b of R3.bunkerRoofs || []) for(const r of b.roofs) keep.add(r);
  for(const d of R3.trainDoors || []) keep.add(d.mesh);
  w.updateMatrixWorld(true);
  const groups = new Map();
  const visit = o => {
    if(o !== w && (keep.has(o) || !o.visible)) return;
    for(const c of o.children) visit(c);
    const g = o.geometry, m = o.material;
    if(!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.children.length || !g || !g.isBufferGeometry || !g.attributes.position || !m || Array.isArray(m) || m.transparent || m.visible === false) return;
    if(o.renderOrder || o.customDepthMaterial || o.customDistanceMaterial || Object.keys(g.morphAttributes || {}).length) return;
    const names = Object.keys(g.attributes).sort();
    if(names.some(n => g.attributes[n].isInterleavedBufferAttribute)) return;
    const key = [m.uuid, o.castShadow ? 1 : 0, o.receiveShadow ? 1 : 0, o.layers.mask, names.map(n => n + g.attributes[n].itemSize).join(',')].join('|');
    let list = groups.get(key); if(!list) groups.set(key, list = []); list.push(o);
  };
  visit(w);
  const v = new THREE.Vector3(), nm = new THREE.Matrix3(), pieceOf = o => o.userData.terrainPieceId !== undefined && o.parent === w ? o.userData.terrainPieceId : -1;
  for(const list of groups.values()){
    if(list.length < 2) continue;
    list.sort((a, b) => pieceOf(a) - pieceOf(b));
    let nv = 0, ni = 0; for(const o of list){ const g = o.geometry; nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
    const first = list[0].geometry, names = Object.keys(first.attributes), arrays = {};
    for(const n of names) arrays[n] = new Float32Array(nv * first.attributes[n].itemSize);
    const index = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), pieceFaces = [];
    let vo = 0, io = 0;
    for(const o of list){
      const g = o.geometry, mw = o.matrixWorld, count = g.attributes.position.count, flip = mw.determinant() < 0, box = new THREE.Box3(); nm.getNormalMatrix(mw);
      for(const n of names){
        const a = g.attributes[n], size = a.itemSize, out = arrays[n];
        if(n === 'position' || n === 'normal'){ for(let i = 0; i < count; i++){ v.fromBufferAttribute(a, i); if(n === 'position') box.expandByPoint(v.applyMatrix4(mw)); else v.applyMatrix3(nm).normalize(); out[(vo + i)*3] = v.x; out[(vo + i)*3 + 1] = v.y; out[(vo + i)*3 + 2] = v.z; } }
        else if(a.array instanceof Float32Array && !a.normalized) out.set(a.array.subarray(0, count*size), vo*size);
        else for(let i = 0; i < count; i++){ const k = (vo + i)*size; out[k] = a.getX(i); if(size > 1) out[k + 1] = a.getY(i); if(size > 2) out[k + 2] = a.getZ(i); if(size > 3) out[k + 3] = a.getW(i); }
      }
      const src = g.index, n = src ? src.count : count, start = io;
      for(let i = 0; i < n; i += 3){ const a = src ? src.getX(i) : i, b = src ? src.getX(i + 1) : i + 1, c = src ? src.getX(i + 2) : i + 2; index[io++] = vo + a; index[io++] = vo + (flip ? c : b); index[io++] = vo + (flip ? b : c); }
      const id = pieceOf(o), last = pieceFaces[pieceFaces.length - 1];
      if(id >= 0){ if(last && last[2] === id){ last[1] = io/3; last[3].union(box); } else pieceFaces.push([start/3, io/3, id, box]); }   // [premier triangle, fin, pièce, boîte englobante]
      vo += count; o.parent.remove(o);
    }
    const geo = new THREE.BufferGeometry();
    for(const n of names) geo.setAttribute(n, new THREE.BufferAttribute(arrays[n], first.attributes[n].itemSize));
    geo.setIndex(new THREE.BufferAttribute(index, 1));
    const merged = new THREE.Mesh(geo, list[0].material); merged.name = 'world-batch'; merged.castShadow = list[0].castShadow; merged.receiveShadow = list[0].receiveShadow; merged.layers.mask = list[0].layers.mask;
    if(pieceFaces.length) merged.userData.pieceFaces = pieceFaces;
    w.add(merged);
  }
}
// Décor touché par un rayon : maillage isolé (terrainPieceId) ou lot fusionné, dont on ne teste que les triangles des pièces que le rayon peut atteindre
function worldPieceHit3(ray){
  const hits = ray.intersectObjects(R3.world.children.filter(o => o.userData.terrainPieceId !== undefined), false);
  for(const o of R3.world.children){
    const ranges = o.userData.pieceFaces; if(!ranges) continue;
    for(const r of ranges) if(ray.ray.intersectsBox(r[3])){ o.geometry.setDrawRange(r[0]*3, (r[1] - r[0])*3); const n = hits.length; o.raycast(ray, hits); for(let i = n; i < hits.length; i++) hits[i].pieceId = r[2]; }
    o.geometry.setDrawRange(0, Infinity);
  }
  let best = null; for(const h of hits) if(!best || h.distance < best.distance) best = h;
  return best ? (best.pieceId !== undefined ? best.pieceId : best.object.userData.terrainPieceId) : undefined;
}
// Texture de caisse militaire : planches, cerclage métallique, pochoir « SUPPLY »
let _crateMats = null;
function crateMats(){
  if(_crateMats) return _crateMats;
  const mk = (face) => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    x.fillStyle = '#8f6a3c'; x.fillRect(0, 0, 128, 128);
    for(let i = 0; i < 8; i++){ x.fillStyle = i % 2 ? '#9c7544' : '#82602f'; x.fillRect(0, i*16, 128, 15); x.fillStyle = 'rgba(40,25,10,.35)'; x.fillRect(0, i*16 + 15, 128, 1); for(let k = 0; k < 6; k++){ x.fillStyle = 'rgba(50,30,10,.18)'; x.fillRect(Math.random()*128, i*16 + 2 + Math.random()*10, 10 + Math.random()*30, 1); } }
    x.fillStyle = '#4a4a4e'; x.fillRect(0, 10, 128, 10); x.fillRect(0, 108, 128, 10); x.fillRect(10, 0, 10, 128); x.fillRect(108, 0, 10, 128);   // cerclage
    x.fillStyle = '#9a9aa0'; [[15, 15], [113, 15], [15, 113], [113, 113]].forEach(([a, b]) => { x.beginPath(); x.arc(a, b, 3, 0, 7); x.fill(); });
    if(face === 'side'){ x.fillStyle = '#e8d9a8'; x.font = 'bold 20px sans-serif'; x.textAlign = 'center'; x.fillText('SUPPLY', 64, 70); x.strokeStyle = '#e8d9a8'; x.lineWidth = 2; x.strokeRect(24, 44, 80, 36); }
    if(face === 'top'){ x.fillStyle = '#d33'; x.fillRect(44, 54, 40, 20); x.fillStyle = '#fff'; x.fillRect(60, 50, 8, 28); x.fillRect(48, 60, 32, 8); }
    const t = new THREE.CanvasTexture(c); return new THREE.MeshStandardMaterial({map:t, roughness:0.85}); };
  const side = mk('side'), top = mk('top'), plain = mk('plain');
  return _crateMats = [side, side, top, plain, side, side];
}
function lootersCrateBadges3d(place,wrapEl){
  R3.looterBadgeEls=R3.looterBadgeEls||new Map();
  const active=new Set();
  for(const c of lootersActive()?(G.crates||[]):[]){
    if(!['ground','carried'].includes(c.state))continue;
    active.add(c.id);
    let el=R3.looterBadgeEls.get(c.id);
    if(!el){el=document.createElement('div');el.className='looter-crate-badge';wrapEl.appendChild(el);R3.looterBadgeEls.set(c.id,el);}
    el.textContent=`◆ Caisse ${c.id+1}${c.state==='carried'?' · portée':''}`;
    const p=place(c.x,c.state==='carried'?3:2,c.y);
    el.style.display=p.z < -1 || p.z > 1?'none':'block';
    el.style.transform=`translate(${p.sx.toFixed(1)}px,${p.sy.toFixed(1)}px) translate(-50%,-100%)`;
  }
  for(const [id,el] of R3.looterBadgeEls)if(!active.has(id)){el.remove();R3.looterBadgeEls.delete(id);}
}
function sync3dProps(){
  R3.looterCrates=R3.looterCrates||[];
  const lootCrates=lootersActive()?(G.crates||[]).filter(c=>['ground','carried'].includes(c.state)):[];
  lootCrates.forEach((c,i)=>{
    let mesh=R3.looterCrates[i];
    if(!mesh){mesh=new THREE.Mesh(new THREE.BoxGeometry(.9,.65,.7),crateMats());mesh.castShadow=true;mesh.receiveShadow=true;
      const ring=new THREE.Mesh(new THREE.RingGeometry(.85,1.08,48).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0xffd34d,transparent:true,opacity:.95,depthWrite:false,depthTest:false}));
      ring.renderOrder=5;mesh.add(ring);mesh.userData.crateRing=ring;R3.scene.add(mesh);R3.looterCrates[i]=mesh;}
    const carrier=c.state==='carried'?G.units.find(u=>u.id===c.carrier):null;
    if(carrier){c.x=carrier.x;c.y=carrier.y;}
    mesh.visible=true;mesh.position.set(c.x,(carrier?1.4:.325)+groundHeight(c.x,c.y),c.y);
    mesh.userData.crateRing.position.y=.06-mesh.position.y;
  });
  for(let i=lootCrates.length;i<R3.looterCrates.length;i++)R3.looterCrates[i].visible=false;

  // Armoured Train : caisses restantes dans les wagons et caisses posées au sol (visibles au-dessus du remblai)
  if(typeof trainCrateList === 'function'){ const list = trainCrateList(); R3.trainCrates = R3.trainCrates || [];
    list.forEach((c, i) => { let m = R3.trainCrates[i]; if(!m){ m = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.55, 0.7), crateMats()); m.castShadow = true; R3.scene.add(m); R3.trainCrates[i] = m; } m.visible = true; m.position.set(c.x, trainElev(c.x, c.y, true) + 0.28, c.y); });
    for(let i = list.length; i < R3.trainCrates.length; i++) R3.trainCrates[i].visible = false; }
  // caisses de ravitaillement
  (G.caches || []).forEach((c, i) => {
    let m = R3.cacheMeshes[i];
    if(!m){ const g = new THREE.Group(); const box = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.2, 1.5), crateMats()); box.position.y = 0.6; box.castShadow = true; g.add(box);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(1.9, 40).rotateX(-Math.PI/2), new THREE.MeshBasicMaterial({color:0xffc83a, transparent:true, opacity:0.22, depthWrite:false})); disc.position.y = 0.07; g.add(disc);   // repère au sol : disque + anneau doré
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.7, 1.95, 48).rotateX(-Math.PI/2), new THREE.MeshBasicMaterial({color:0xffd24a, transparent:true, opacity:0.95, depthWrite:false})); ring.position.y = 0.08; g.add(ring);
      const beacon = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.55, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({color:0xffd24a})); beacon.position.y = 2.1; g.add(beacon); R3.cacheBeacons = (R3.cacheBeacons || []).concat(beacon); const px_ = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.2, 1.5), new THREE.MeshBasicMaterial({visible:false})); px_.position.y = 0.6; px_.userData.at = {x:c.x, y:c.y}; g.add(px_); g.position.set(c.x, groundHeight(c.x, c.y), c.y); R3.scene.add(g); m = R3.cacheMeshes[i] = {g, proxy:px_}; }
    m.g.visible = !!c.alive; m.proxy.userData.cache = c;
    const bk = m.g.children[3]; if(bk) bk.position.y = 2.1 + 0.15*Math.sin(performance.now()/300 + i);
  });
  // objectifs : mât et fanion
  (G.objectives || []).forEach((o, i) => {
    let m = R3.objMeshes[i];
    if(!m){ const g = new THREE.Group(); const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.4, 6), mat3(0x4a3d2a)); pole.position.y = 1.7; g.add(pole); const flag = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.7, 0.04), new THREE.MeshStandardMaterial({color:0xe8d27a, side:THREE.DoubleSide})); flag.position.set(0.62, 3.0, 0); g.add(flag); g.position.set(o.cx, groundHeight(o.cx, o.cy), o.cy); g.traverse(x => { x.castShadow = true; }); R3.scene.add(g); m = R3.objMeshes[i] = {g, flag}; }
    const c = claimControl(o); m.flag.material.color.set(c < 0 ? '#e8d27a' : OWNER_COL[c]);
  });
}

// ---------- Modèles 3D (GLB) ----------
// Les fichiers sont exportés des STL à l'échelle 1 mm ; plusieurs pièces assemblées dans le même repère.
// keys : un fichier (ou plusieurs variantes de sculpture, choisies par numéro de modèle) ; files : chemins GLB de secours ; paint : fonction de peinture
const G3 = (keys, pal, extra) => Object.assign({keys, dir:'gen', scale:1/25.4, rotY:0, tint:0xb8a88c, paint:sc => paintFigure(sc, PAL[pal])}, extra || {});
const MODEL3D = {
  'Praetor':{keys:['praetor'], scale:1/25.4, rotY:Math.PI, tint:0xb8a88c, paint:paintPraetor},
  'Sorcerer':{keys:['sorcerer'], scale:1/25.4, rotY:0, tint:0xb8a88c, paint:sc => paintFigure(sc, PAL.sorcerer)},
  'Yoke Fiend':{keys:['yokefiend_1', 'yokefiend_2', 'yokefiend_3'], scale:1/25.4, rotY:0, tint:0xb8a88c, paint:sc => paintFigure(sc, PAL.yoke)},
  'Wretched':{keys:['wretched'], scale:1/25.4, rotY:0, tint:0xb8a88c, paint:sc => paintFigure(sc, PAL.wretched)},
  'Hell Knight':{keys:['hellknight_1', 'hellknight_2', 'hellknight_3'], scale:1/25.4, rotY:0, tint:0xb8a88c, paint:sc => paintFigure(sc, PAL.hell)},
};
Object.assign(MODEL3D, {
  'Stigmatic Nun':G3(['stigmaticnun'], 'nun', {paint:paint_stigmaticnun}),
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
  'Communicant':G3(['communicant'], 'communicant', {paint:paintCommunicant}),
  'Lazarist Communicant':G3(['communicant'], 'communicant', {paint:paintCommunicant}),
  'Lazarist Communicant of the Flock':G3(['communicant'], 'communicant', {paint:paintCommunicant}),
  'Communicant Anti-Tank Hunter':G3(['cath'], 'communicant', {paint:paint_cath}),
  'Grail Thrall':G3(['thrall_1', 'thrall_2', 'thrall_3', 'thrall_4'], 'thrall'),
  'Fly Thrall':G3(['flythrall_1', 'flythrall_2', 'flythrall_3'], 'thrall'),
  'Castigator':G3(['castigator', 'castigator_flail'], 'pilgrim', {paint:paint_castigator}),
  'Lazarist Castigator':G3(['castigator', 'castigator_flail'], 'pilgrim', {paint:paint_castigator}),
  'Trench Pilgrim':G3(['pilgrim_1', 'pilgrim_2', 'pilgrim_3', 'pilgrim_4', 'pilgrim_5', 'pilgrim_6', 'pilgrim_7', 'pilgrim_8', 'pilgrim_9'], 'pilgrim', {paintBy:{pilgrim_1:paint_pilgrim_1, pilgrim_2:paint_pilgrim_2, pilgrim_3:paint_pilgrim_3, pilgrim_4:paint_pilgrim_4}}),
  'Leper-Pilgrims':G3(['pilgrim_1', 'pilgrim_2', 'pilgrim_3', 'pilgrim_4', 'pilgrim_5', 'pilgrim_6', 'pilgrim_7', 'pilgrim_8', 'pilgrim_9'], 'pilgrim', {paintBy:{pilgrim_1:paint_pilgrim_1, pilgrim_2:paint_pilgrim_2, pilgrim_3:paint_pilgrim_3, pilgrim_4:paint_pilgrim_4}}),
  'War Prophet':G3(['warprophet'], 'pilgrim', {paint:paint_warprophet}),
  'Observer':G3(['observer'], 'observer'),
  'Mamluk Faris':G3(['mamluk'], 'sultan'),
  'Fāris':G3(['faris'], 'sultan'),
  'Sipahi Automaton Cavalry':G3(['mamluk'], 'sultan'),
  'Mendelist Ammo Monk':G3(['monk'], 'monk'),
  'Sin Eater':G3(['sineater'], 'sineater'),
  'Sin Eater of Gluttony':G3(['sineater'], 'sineater'),
  'Witchburner':G3(['witchburner'], 'witchburner'),
  'Combat Medic':G3(['medic'], 'medic'),
  'Trench Dog':G3(['dog'], 'dog'),
  'Guard Dog':G3(['dog'], 'dog'),
  'Mercy Dog':G3(['dog'], 'dog'),
  'Attack Dog':G3(['dog'], 'dog'),
  'Goetic Warlock':G3(['warlock'], 'warlock'),
  'Desecrated Saint':G3(['saint'], 'hell'),
  'Desecrated Saint of Lust':G3(['saint'], 'hell'),
  'Desecrated Saint of Pride':G3(['saint'], 'hell'),
  'Desecrated Saint of Sloth':G3(['saint'], 'hell'),
  'Scripture Guardian':G3(['guardian'], 'pilgrim'),
  'Anchorite Shrine':G3(['shrine'], 'shrine', {paint:paint_shrine}),
  'Lord of Tumors':G3(['tumours'], 'grail'),
  'Amalgam':G3(['amalgam'], 'grail'),
  'Herald of Beelzebub':G3(['herald'], 'hound'),
  'Hunter of the Left-Hand Path':G3(['hunter'], 'hell', {rotX:Math.PI/2}),
  'Pit Locust':G3(['locust'], 'wretched'),
  'Takwin Homunculus':G3(['homunculus'], 'alchemist'),
  'Death Commando':G3(['deathcommando'], 'commando'),
  'Jabirean Alchemist':G3(['alchemist'], 'alchemist'),
});
// Variantes régionales : même figurine que l'unité de base
Object.assign(MODEL3D, {
  'Eire Lieutenant':MODEL3D['Lieutenant'], 'Highland Lieutenant':MODEL3D['Lieutenant'],
  'Highland Shocktrooper':MODEL3D['Shocktrooper'],
  'Highland Mechanized Infantry':MODEL3D['Mechanized Heavy Infantry'], 'Abyssinian Mechanized Infantry':MODEL3D['Mechanized Heavy Infantry'],
  'Holy Warrior':MODEL3D['Trench Cleric'], 'Eire Warrior Priest':MODEL3D['Trench Cleric'],
  'Lazarist Prophet':MODEL3D['War Prophet'],
});
MODEL3D['Survivor Yeoman'] = MODEL3D['Yeoman'];   // même modèle que le Yeoman classique
Object.assign(MODEL3D, {
  'Ecclesiastic Prisoner':G3(['prisoner_1', 'prisoner_2'], 'prisoner', {paintBy:{prisoner_1:paint_prisoner_1, prisoner_2:paint_prisoner_2}}),
  'Brazen Bull':G3(['bull'], 'bull'),
  'Lion of Jabir':G3(['lion'], 'lion'),
});
// Unités de variantes qui réutilisent la figurine d'une unité existante
Object.assign(MODEL3D, {
  'Abyssal Commando':MODEL3D['Death Commando'],
  'Dessicated Husk':MODEL3D['Corpse Guard'],
  'Ravenous':MODEL3D['Grail Thrall'], 'Cradle Ravenous':MODEL3D['Grail Thrall'],
  'Fly Bereaved':MODEL3D['Fly Thrall'],
  'Leper Knight':MODEL3D['Lazarist Castigator'],
  'Silahdar':MODEL3D['Yüzbaşı Captain'],
  'Heretic Captain':MODEL3D['Heretic Priest'],
  'Heretic Raider':MODEL3D['Heretic Trooper'],
  'Raider\'s Wretched':MODEL3D['Wretched'], 'Choir Wretched':MODEL3D['Wretched'],
  'Anointed Heretic Raiders':MODEL3D['Anointed Heavy Infantry'],
  'Sea Hag':MODEL3D['Artillery Witch'],
  'Drowned Chorister':MODEL3D['Heretic Chorister'], 'Leviathal Chorus Chorister':MODEL3D['Heretic Chorister'],
});
// Figurines propres à la Red Brigade (prioritaires sur les modèles génériques)
const MODEL3D_RB = {
  'Trench Cleric':G3(['rb_cleric'], 'rbred'),
  'Lieutenant':G3(['rb_lieutenant'], 'rbred'),
  'Combat Medic':G3(['rb_medic'], 'rbred'),
  'Crimson Communicant':G3(['crimson'], 'rbred'),
};
// Kits Highlanders : réservés aux bandes Kingdom of Alba et Eire Rangers (mêmes noms d'unités que New Antioch, autres figurines)
const MODEL3D_HL = {
  'Eire Lieutenant':G3(['hl_lieutenant'], 'highland'), 'Highland Lieutenant':G3(['hl_lieutenant'], 'highland'),
  'Trench Cleric':G3(['hl_cleric'], 'highland'), 'Eire Warrior Priest':G3(['hl_cleric'], 'highland'),
  'Sniper Priest':G3(['hl_sniper'], 'highland'),
  'Yeoman':G3(['hl_yeoman_1', 'hl_yeoman_2', 'hl_yeoman_3', 'hl_yeoman_4', 'hl_yeoman_5'], 'highland'), 'Survivor Yeoman':G3(['hl_yeoman_1', 'hl_yeoman_2', 'hl_yeoman_3', 'hl_yeoman_4', 'hl_yeoman_5'], 'highland'),
  'Shocktrooper':G3(['hl_shock_1', 'hl_shock_2', 'hl_shock_3'], 'highland'), 'Highland Shocktrooper':G3(['hl_shock_1', 'hl_shock_2', 'hl_shock_3'], 'highland'),
  'Combat Engineer':G3(['hl_engineer'], 'highland'),
  'Mechanized Heavy Infantry':G3(['hl_heavy_1', 'hl_heavy_2', 'hl_heavy_3', 'hl_heavy_4'], 'highland'), 'Highland Mechanized Infantry':G3(['hl_heavy_1', 'hl_heavy_2', 'hl_heavy_3', 'hl_heavy_4'], 'highland'),
};
// Kits The Great Hunger : réservés à la variante The Great Hunger du Cult of the Black Grail
const MODEL3D_GH = {
  'Gregori Gula':G3(['gh_gula_1', 'gh_gula_2'], 'grail'),
  'Matagot Hag':G3(['gh_matagot'], 'grail'),
  'Great Maw':G3(['gh_maw_1', 'gh_maw_2'], 'grail'),
  'Butcher Knight':G3(['gh_butcher_1', 'gh_butcher_2', 'gh_butcher_3', 'gh_butcher_4', 'gh_butcher_5'], 'grail'),
  'Dessicated Husk':G3(['gh_husk_1', 'gh_husk_2', 'gh_husk_3', 'gh_husk_4'], 'grail'),
  'Hounds of the Black Grail':G3(['gh_hound_1', 'gh_hound_2'], 'hound'),
  'Ravenous':G3(['gh_thrall_1', 'gh_thrall_2', 'gh_thrall_3', 'gh_thrall_4', 'gh_thrall_5', 'gh_thrall_6', 'gh_thrall_7', 'gh_thrall_8', 'gh_thrall_9'], 'thrall'),
  'Cradle Ravenous':G3(['gh_thrall_1', 'gh_thrall_2', 'gh_thrall_3', 'gh_thrall_4', 'gh_thrall_5', 'gh_thrall_6', 'gh_thrall_7', 'gh_thrall_8', 'gh_thrall_9'], 'thrall'),
};
const modelKey = u => { const base = u.def.n.replace(/\s*\(.*\)\s*$/, ''), fid_ = (SETUP[u.side] || {}).fid || '', rb = /redbrigade/.test(fid_), hl = /kingdomofalba|eirerangers/.test(fid_), gh = /thegreathunger/.test(fid_); const spec = (gh && (MODEL3D_GH[u.def.n] || MODEL3D_GH[base])) || (hl && (MODEL3D_HL[u.def.n] || MODEL3D_HL[base])) || (rb && (MODEL3D_RB[u.def.n] || MODEL3D_RB[base])) || MODEL3D[u.def.n] || MODEL3D[base]; if(!spec) return null;
  // Les variantes sculptées avec une arme précise suivent l'équipement réel.
  let key = spec.keys[u.id % spec.keys.length];
  const weaponNames = ids => (ids || []).map(id => ((WEAPONS[id] || {}).n || id).toLowerCase()).join(' ');
  const rangedName = weaponNames(u.ranged), meleeName = weaponNames(u.melee);
  if(spec.keys.includes('mhi_mg') && base === 'Mechanized Heavy Infantry')
    key = u.ranged?.length ? 'mhi_mg' : /polearm|halberd|lochaber|spear|glaive/.test(meleeName) ? 'mhi_polearm' : 'mhi_hammer';
  else if(spec.keys.includes('anointed_flamer') && spec.keys.includes('anointed_axe'))
    key = u.ranged?.length || /flame|flamer|fire|torch/.test(rangedName + ' ' + meleeName) ? 'anointed_flamer' : 'anointed_axe';
  else if(spec.keys.includes('pilgrim_6')){   // pèlerins au fusil à pompe et bouclier (pilgrim_6 à 9) ; les autres pour le reste de l'équipement
    const pool = (u.ranged || []).some(id => /shotgun/.test(id)) || (u.shield && u.shield !== 'none') ? ['pilgrim_6', 'pilgrim_7', 'pilgrim_8', 'pilgrim_9'] : ['pilgrim_1', 'pilgrim_2', 'pilgrim_3', 'pilgrim_4', 'pilgrim_5'];
    key = pool[u.id % pool.length];
  }
  else if(spec.keys.includes('castigator_flail'))   // le Castigator au Punt Gun, ou celui au bouclier et au fléau
    key = (u.ranged || []).includes('punt') ? 'castigator' : 'castigator_flail';
  else if(spec.keys.includes('sniper_mg') && spec.keys.includes('sniper_s'))
    key = /machine gun|machinegun|\bmg\b/.test(rangedName) ? 'sniper_mg' : 'sniper_s';
  return {key, spec}; };
// Palettes des figurines de la Cour (peinture par zone : pieds, tissu bas, armure, tête, cornes, armes éloignées du corps)
const PAL = {
  highland:{foot:0x2b2a22, horn:0xc9bfa0, metal:0x8b9096, skin:0xc8a58a, cloth:0x3d5a3a, cloth2:0x7a2a2a, armor:0x5a5e4c},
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
  pilgrim:{foot:0x2a241e, horn:0xcfc7a3, metal:0x7d8084, skin:0xc2a48e, cloth:0x6a5a44, cloth2:0x4a3f32, armor:0x5a5648},
  observer:{foot:0x20201f, horn:0xd8d2c0, metal:0xb4b8c0, skin:0xcdb8a8, cloth:0xcfc8b4, cloth2:0x7a7a72, armor:0x8a8a84},
  monk:{foot:0x2a2018, horn:0xcfc7a3, metal:0x8c9096, skin:0xc3a58f, cloth:0x5a3f2a, cloth2:0x3a2a1c, armor:0x6b5b48},
  sineater:{foot:0x2a2018, horn:0xcfc7a3, metal:0x8a8d90, skin:0xb58b6c, cloth:0x4a2a24, cloth2:0x2f1c18, armor:0x5a4636},
  witchburner:{foot:0x1f1a18, horn:0xcfc7a3, metal:0x8a8d90, skin:0xc3a58f, cloth:0x2a2a2c, cloth2:0x6a1c1c, armor:0x3a3a3c},
  medic:{foot:0x2a2420, horn:0xe6e0d2, metal:0x9a9a9a, skin:0xd2b39c, cloth:0xe0dccf, cloth2:0xa83030, armor:0x8a8a82},
  dog:{foot:0x2a2018, horn:0xcfc7a3, metal:0x8a8d90, skin:0x7a5a40, cloth:0x7a5a40, cloth2:0x5a4030, armor:0x7a1c1c},
  warlock:{foot:0x201a1c, horn:0xc9a24a, metal:0xb08a40, skin:0xa88c82, cloth:0x3a1f44, cloth2:0x5a2a54, armor:0x2e2430},
  rbred:{foot:0x2a2018, horn:0xd8cfb4, metal:0x8a8d90, skin:0xd2b39c, cloth:0x9a1c1c, cloth2:0x5a1214, armor:0x6a1c1c},
  shrine:{foot:0x3a342c, horn:0xc9a24a, metal:0x8a8d90, skin:0x8a7a66, cloth:0x5a5446, cloth2:0x4a4438, armor:0x6a6a64},
  prisoner:{foot:0x3a2f28, horn:0xcfc7a3, metal:0x7d8084, skin:0xc2a48e, cloth:0x6a5a44, cloth2:0x4a3f32, armor:0x8a7a60},
  bull:{foot:0x2a2018, horn:0xe0d6c0, metal:0xa0a4a8, skin:0x7a5a40, cloth:0x2f4a6b, cloth2:0x8a2f2a, armor:0x7a6a4a},
  lion:{foot:0x4a3a28, horn:0xe6dcc0, metal:0xb0a070, skin:0xc8a46a, cloth:0xb88a48, cloth2:0x8a6a38, armor:0xd0b070},
  commando:{foot:0x1f1a1c, horn:0xcfc4a6, metal:0x9ea5ad, skin:0xa38d82, cloth:0x4a2a2a, cloth2:0x2f1c1c, armor:0x3b3437},
  alchemist:{foot:0x2a2018, horn:0xe0d6c0, metal:0xb08a40, skin:0xb58b6c, cloth:0x3a4a5a, cloth2:0x7a3a2a, armor:0x6a5a3a},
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
    for(let i = 0; i < n; i++){ const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), ny = nor.getY(i); fn(c, x, y, z, i, g);const h = Math.sin(x*12.9898 + y*78.233 + z*37.719)*43758.5453, grain = h - Math.floor(h); c.multiplyScalar(1 + 0.13*Math.max(0, ny) - 0.4*Math.max(0, -ny) + (grain - 0.5)*0.09); c.convertSRGBToLinear(); col[i*3] = c.r; col[i*3 + 1] = c.g; col[i*3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); o.material = new THREE.MeshStandardMaterial({vertexColors:true, roughness:0.55, metalness:0.12}); });
}
const lerpHex = (c, a, b, t) => { const k = Math.max(0, Math.min(1, t)); c.set(a).lerp(new THREE.Color(b), k); };
function paintPraetor(scenes){   // corps, queue et ailes sont fondus dans un seul maillage : on colore par zone
  const root = scenes[0], B = new THREE.Box3().setFromObject(root), H = B.max.y - B.min.y;
  paintVertices(root, (c, x, y, z) => {
    const t = (y - B.min.y)/H, back = z < -47;
    if(back && t < 0.3) lerpHex(c, 0x8a1c1c, 0x6b4a40, Math.min(1, t*3));                       // queue
    else if(back || Math.abs(x - 14) > 38) lerpHex(c, 0x7a1414, 0xc4a398, Math.min(1, Math.max(0, (1 - t)*1.5)));   // ailes
    else if(t < 0.04) c.set(0x2e2321);                                                            // sabots
    else if(t < 0.30) c.set(0x5b3a33);                                                            // jambes : chair brun-rouge
    else if(t > 0.93) c.set(0xcdbfa4);                                                            // cornes, couronne, étendard : os
    else if(t > 0.80) lerpHex(c, 0x8c1d1d, 0x6a1212, (t - 0.8)*6);                                // masque / casque rouge sang
    else if(x < -2 && t > 0.6) c.set(0x9ea5ad);                                                   // lame de l'épée
    else if(x > 34) c.set(0x3f4348);                                                              // gantelet de l'autre bras
    else lerpHex(c, 0x4a4e54, 0x62666d, (t - 0.3)*2);                                             // armure gris acier
  });
}
// Convexité par sommet (écart au barycentre des voisins, le long de la normale) : repère rivets, clous et pointes
function vertexConvexity(g){
  const pos = g.attributes.position, nor = g.attributes.normal, n = pos.count, idx = g.index ? g.index.array : null, m = idx ? idx.length : n;
  const sum = new Float32Array(n*3), cnt = new Uint16Array(n), out = new Float32Array(n);
  const link = (a, b) => { sum[a*3] += pos.getX(b); sum[a*3 + 1] += pos.getY(b); sum[a*3 + 2] += pos.getZ(b); cnt[a]++; };
  for(let f = 0; f < m; f += 3){ const a = idx ? idx[f] : f, b = idx ? idx[f + 1] : f + 1, c = idx ? idx[f + 2] : f + 2; link(a, b); link(a, c); link(b, a); link(b, c); link(c, a); link(c, b); }
  for(let i = 0; i < n; i++){ if(!cnt[i]) continue; const nx = nor.getX(i), ny = nor.getY(i), nz = nor.getZ(i), l = Math.hypot(nx, ny, nz) || 1;
    out[i] = ((pos.getX(i) - sum[i*3]/cnt[i])*nx + (pos.getY(i) - sum[i*3 + 1]/cnt[i])*ny + (pos.getZ(i) - sum[i*3 + 2]/cnt[i])*nz)/l; }
  return out;
}
// Communicant (Pèlerins) : peinture fine par pièce d'équipement, repérée dans les coordonnées du maillage (face vers +z, pieds en y = 0)
function paintCommunicant(scenes){
  const A = new THREE.Vector3(9.58, 18.73, 17.61), D = new THREE.Vector3(3.74, 50.05, -22.13).sub(A), LEN = D.length(); D.normalize();   // axe de la hampe
  const BALLS = [[4.2, 25.2, -34.0, 3.2], [11.6, 18.2, -24.6, 3.2], [-3.0, 31.0, -19.6, 2.7], [3.5, 32.2, -17.5, 2.7]];   // boules cloutées du fléau
  const p = new THREE.Vector3(), q = new THREE.Vector3(), DIRT = new THREE.Color(0x5c4a36); let conv = null, geo = null;
  const noise = (x, y, z) => Math.sin(x*0.9 + z*0.4)*Math.sin(y*0.7 - x*0.3)*Math.sin(z*0.8 + y*0.25);
  paintVertices(scenes[0], (c, x, y, z, i, g) => {
    if(g !== geo){ geo = g; conv = vertexConvexity(g); }
    p.set(x, y, z); const t = q.copy(p).sub(A).dot(D), r = q.addScaledVector(D, -t).length(), stud = conv[i] > 0.35, studW = conv[i] > 0.45;
    if(r < 1.6 && t > -1 && t < LEN*0.86) return lerpHex(c, 0x4e3420, 0x3a2616, noise(x*3, y*3, z*3) + 0.5);   // hampe en bois
    if(r < 3.5 && t >= LEN*0.86) return c.set(stud ? 0x8a8d92 : 0x55575c);                                         // fer de lance
    if((x > 14 && z < -6 && y > 16 && y < 32) || (x > 22.5 && y > 9 && y < 28.5)) return c.set(studW ? 0xb08d45 : 0x5a4028);   // cage-reliquaire
    if(z < -9.5 && y > 9){                                                                                             // fléau : chaînes, boules, cloche
      for(const [bx, by, bz, R] of BALLS){ const d = Math.hypot(x - bx, y - by, z - bz); if(d < R + 0.4) return lerpHex(c, 0x8a6a35, 0x5e4a2a, noise(x*2, y*2, z*2) + 0.4); if(d < R + 3) return c.set(0x3f4044); }
      if(y < 23 && z < -25) return lerpHex(c, 0x9a7434, 0x5f7a5c, Math.max(0, noise(x*1.5, y*1.5, z*1.5))*0.9);       // cloche en bronze, vert-de-gris
      return c.set(stud ? 0x7a7d82 : 0x505256);                                                                        // chaînes
    }
    if(x > 19 && y > 32 && Math.abs(z - (-4 + 0.667*(y - 34))) < 3.2) return c.set(studW ? 0xb08d45 : 0x4a3424);   // tablette sainte dans le dos
    if((x < 9.5 && y > 31 && y < 44) || (z < -3 && y > 33 && y < 43 && x < 19) || (x > 19 && y > 32 && y < 42 && z > -4)) return c.set(stud ? 0xb08d45 : 0x6d7075);   // bras armuré, épaulière
    if(y > 23.5 && y < 31.5 && z > 5 && x > 11) return c.set(stud ? 0x9a9ca0 : 0x3b2b20);                           // brassard de cuir clouté
    if(y < 4.5) return c.set(0x9c8574);                                                                                // pieds nus
    if(y < 27){ lerpHex(c, 0x4e3e2e, 0xb3a688, (y - 4.5)/12); return c.lerp(DIRT, Math.max(0, noise(x, y, z))*0.45); }   // robe de lin, crottée et tachée
    if(y < 29.5) return c.set(0x3a2a1f);                                                                               // ceinture
    if(y > 41.5 && z > 12) return c.set(stud ? 0x6d7075 : 0x34353a);                                                  // masque de fer
    if(y > 42) return lerpHex(c, 0x5e1a17, 0x461310, noise(x, y, z) + 0.5);                                         // capuche pourpre
    lerpHex(c, 0xb8a493, 0x9c7f72, Math.max(0, noise(x*1.3, y*1.3, z*1.3))*1.5);                                     // peau pâle, meurtrie
  });
}
// Castigator (Pèlerins) : peinture fine par pièce, repérée dans les coordonnées du maillage (corps tourné vers +x+z, axe du torse en x = 11.5, z = -8.5, pieds en y = 0)
function paint_castigator(scenes){
  const G = new THREE.Vector3(20.97, 29.49, 17.07), D = new THREE.Vector3(0.4835, 0.0394, 0.8745), S = new THREE.Vector3(0.8756, 0, -0.4838);   // axe du fusil
  const p = new THREE.Vector3(), DIRT = new THREE.Color(0x5c4a36); let conv = null, geo = null;
  const noise = (x, y, z) => Math.sin(x*0.9 + z*0.4)*Math.sin(y*0.7 - x*0.3)*Math.sin(z*0.8 + y*0.25);
  paintVertices(scenes[0], (c, x, y, z, i, g) => {
    if(g !== geo){ geo = g; conv = vertexConvexity(g); }
    p.set(x, y, z).sub(G); const t = p.dot(D), up = y - G.y - t*D.y, sd = p.dot(S), ra = Math.hypot(up, sd), stud = conv[i] > 0.12;
    const fwd = (x - 11.5)*0.5 + (z + 8.5)*0.866, side = (x - 11.5)*0.866 - (z + 8.5)*0.5, rr = Math.hypot(x - 11.5, z + 8.5), n = Math.max(0, noise(x, y, z));
    if(t > -21 && t < 6 && Math.abs(sd) < 1.4 && up > -7 && up < 4) return c.set(stud ? 0x6d7075 : 0x3c3e42);              // fusil-mitrailleur, acier bruni
    if(t > -30 && t <= -21 && Math.abs(sd) < 1.3 && up > -4 && up < 2.5) return c.set(0x4e3420);                           // crosse en bois
    if(y > 31 && z < -5) return c.set(z > -8.05 && x > 12 && x < 15 && y > 32.3 ? 0xb08d45 : 0x55575c);                      // heaume de fer, croix de laiton
    if(z > -6.6 && ((x > 8.4 && x < 11.8 && y > 14.4 && y < 21.6) || (x > 11.7 && x < 15.6 && y > 14.6 && y < 19.4))) return c.set(stud ? 0xb08d45 : 0x8a6a35);   // plaques saintes (ventre)
    if(x > 11.5 && x < 17.5 && y > 20.3 && y < 29.3 && Math.abs(z - (0.616*x + 0.192*y - 26.876)) < 0.8) return c.set(stud ? 0xb08d45 : 0x8a6a35);   // plaque-reliquaire dorsale
    if(z > -16.4 && z < -11 && x > 8.6 && x < 11.6 && y > 21.3 && y < 27.7) return c.set(stud ? 0xb08d45 : 0x8a6a35);       // seconde plaque dorsale
    if(y > 22 && t > -25 && t < -6 && ra < 3.4) return c.set(0x2a211b);                                                      // gants de cuir
    if(y > 23 && rr > 7) return c.set(y < 27.5 && rr > 8.5 ? 0x3b2b20 : 0x55575c);                                         // brassards de cuir, épaulières de fer
    if(y > 27.5) return lerpHex(c, 0x5e1a17, 0x461310, noise(x*2, y*2, z*2) + 0.5);                                         // camail pourpre
    if(y > 19 && y < 22.5) return c.set(0x3b2b20);                                                                           // ceinturon et cartouchières
    if(y < 2.5) return c.set(0x3b2b20);                                                                                      // bottes
    if(fwd < -3 || Math.abs(side) > 7 || (x > 18.3 && z < 0)){ lerpHex(c, 0x2a1f1c, 0x4a1512, (y - 2)/14); return c.multiplyScalar(1 - 0.15*n); }   // cape rouge sang séché
    lerpHex(c, 0x4e3e2e, 0xb3a688, (y - 2.5)/12); c.lerp(DIRT, n*0.35);                                                      // robe de lin, crottée et tachée
  });
}
// War Prophet (Pèlerins) : peinture fine par pièce, repérée dans les coordonnées du maillage (face vers +z, dos chargé de cloches vers -z, pieds en y = 0)
function paint_warprophet(scenes){
  const A = new THREE.Vector3(13.1, 22.98, -30.61), D = new THREE.Vector3(0.7249, 0.265, -0.6359);   // axe de la hampe du pic de guerre
  const p = new THREE.Vector3(), DIRT = new THREE.Color(0x5c4a36); let conv = null, geo = null;
  const noise = (x, y, z) => Math.sin(x*0.9 + z*0.4)*Math.sin(y*0.7 - x*0.3)*Math.sin(z*0.8 + y*0.25);
  paintVertices(scenes[0], (c, x, y, z, i, g) => {
    if(g !== geo){ geo = g; conv = vertexConvexity(g); }
    p.set(x, y, z).sub(A); const t = p.dot(D), r = p.addScaledVector(D, -t).length(), n = Math.max(0, noise(x, y, z)), stud = conv[i] > 0.3;
    if(r < 1.08 && t > -23 && t < 17){ if(t > -1) return c.set(Math.sin(t*5) > 0 ? 0x3b2b20 : 0x2e2119); return lerpHex(c, 0x4e3420, 0x3a2616, noise(x*3, y*3, z*3) + 0.5); }   // hampe : bois, poignée gainée de cuir
    if(x < -2.6) return c.set(stud ? 0x8a8d92 : 0x55575c);                                                              // tête de pic et contrepoids en fer
    if(x > 16.5 && z > -12 && y > 12 && y < 26.8){                                                                      // bannière de parchemin
      if((x - 20.8)**2 + (y - 19.6)**2 < 0.6) return c.set(0x7a1a14);                                                    // sceau de cire
      return lerpHex(c, 0xcfc0a0, 0x8a7656, n*1.2 + Math.max(0, 14.5 - y)*0.25);
    }
    if((y > 12.5 && z < -23) || (y > 24 && y < 33 && z < -21.5 && x > 9 && x < 23) || (x > 18.5 && z < -20.5 && y > 12 && y < 24)){   // cloches dans le dos
      if(y > 29.8 && y < 33.8 && x > 11 && x < 18 && z > -24) return c.set(0x8a7a55);                                   // corde qui les retient
      return lerpHex(c, 0x9a7434, 0x5f7a5c, Math.max(0, noise(x*1.5, y*1.5, z*1.5))*0.9);                                 // bronze, vert-de-gris
    }
    if(y > 29.8 && y < 33.8 && x > 11 && x < 18 && z < -20) return c.set(0x8a7a55);                                     // corde de chanvre
    if(y > 29.3 && y < 31.2 && x > 9.5 && x < 17.5 && z > -20) return lerpHex(c, 0x5e1a17, 0x461310, noise(x*2, y*2, z*2) + 0.5);   // écharpe pourpre
    if(y > 30.8 && x > 10 && x < 17.5 && z > -21.5){                                                                    // tête
      if(y > 36.3 || z < -19.3) return c.set(0x2e231c);                                                                  // cheveux ras
      return lerpHex(c, 0xb8a493, 0x9c7f72, n*1.5);                                                                      // visage pâle
    }
    if((y > 29.5 && (x < 10 || x > 17.5 || y > 37)) || (z < -19.5 && y > 31)) return c.set(stud ? 0xb08d45 : 0x4e3420);   // croix-reliquaires de bois, clous de laiton
    if(y > 19.3 && y < 21.5) return c.set(x > 12 && x < 14.3 && z > -14.6 ? 0xb08d45 : 0x3b2b20);                      // ceinturon, étoile de laiton
    if(y >= 21.5) return c.set(stud ? 0x8a8d92 : 0x6d7075);                                                             // armure d'acier (plastron, bras)
    if(((x > 5.3 && x < 10.3) || (x > 14.8 && x < 20.8)) && y > 8.8 && y < 19.5 && z > -17) return c.set(0x55575c);    // tassettes de fer
    if(x > 10.9 && x < 12.8 && z > -13 && y < 19.3) return c.set(0xd4c8a8);                                             // chapelet d'os
    if(y < 1.6) return c.set(0x3b2b20);                                                                                  // bottes
    lerpHex(c, 0x4e3e2e, 0xb3a688, (y - 1.6)/12); c.lerp(DIRT, n*0.35);                                                 // robe de lin, crottée et tachée
  });
}
// Communicant Anti-Tank Hunter (Pèlerins) : peinture fine par pièce, repérée dans les coordonnées du maillage (face vers +z, fusil pointé vers +x+z, pieds en y = 0)
function paint_cath(scenes){
  const G = new THREE.Vector3(20.49, 27.14, 54.78), D = new THREE.Vector3(0.7012, -0.3918, 0.5957);   // axe du fusil antichar
  const E1 = new THREE.Vector3(0.2986, 0.92, 0.2537), E2 = new THREE.Vector3(-0.6475, 0, 0.7621);     // repère de section de la crosse
  const ARMS = [[-7.5, 46.5, 28, -11.5, 39.5, 28.5], [-11.5, 39.5, 28.5, 0.5, 36, 35.5], [7.5, 46.5, 28.5, 9.5, 40, 31.5], [9.5, 40, 31.5, 9.5, 32.5, 45.5], [0.5, 36, 35.5, 2.2, 34.6, 36.2]];   // bras : épaule-coude-main
  const p = new THREE.Vector3(); let conv = null, geo = null;
  const noise = (x, y, z) => Math.sin(x*0.9 + z*0.4)*Math.sin(y*0.7 - x*0.3)*Math.sin(z*0.8 + y*0.25);
  const seg = (x, y, z, s) => { const dx = s[3] - s[0], dy = s[4] - s[1], dz = s[5] - s[2], u = Math.max(0, Math.min(1, ((x - s[0])*dx + (y - s[1])*dy + (z - s[2])*dz)/(dx*dx + dy*dy + dz*dz)));
    return Math.hypot(x - s[0] - u*dx, y - s[1] - u*dy, z - s[2] - u*dz); };
  paintVertices(scenes[0], (c, x, y, z, i, g) => {
    if(g !== geo){ geo = g; conv = vertexConvexity(g); }
    p.set(x, y, z).sub(G); const t = p.dot(D), a = p.dot(E1), b = p.dot(E2), r = Math.sqrt(Math.max(0, p.lengthSq() - t*t)), n = Math.max(0, noise(x, y, z)), stud = conv[i] > 0.2;
    const k = (y - 4)/18, dl = Math.hypot(x - (-1.5 - 1.3*k), z - (27.2 + 2.8*k)), dr = Math.hypot(x - (8.5 - 3.1*k), z - (34 + 0.5*k)), leg = Math.min(dl, dr);   // axes des jambes
    let arm = 1e9; for(const s of ARMS) arm = Math.min(arm, seg(x, y, z, s));
    if(t >= -22 && t < 21 && r < 2.0) return c.set(stud ? 0x8a8d92 : 0x3c3e42);                                        // canon bruni
    if(y > 36.3 && y < 39.8 && arm > 1.7 && Math.hypot(x - 1.5, z - 31.5) < 8) return y < 37.2 ? c.set(0x3b2b20) : lerpHex(c, 0xb08d45, 0x8a6a35, n*1.5);   // cartouchière : ceinture, obus de laiton
    if(arm < 2.3) return lerpHex(c, 0xb8a493, 0x9c7f72, n*1.5);                                                           // bras nus, meurtris
    if((t >= -22 && t < 21 && r < 2.7) || (t > -43 && t < -22 && ((b > -2.1 && b < 2.0 && a > -1.8 && a < 4.2) || (Math.abs(b) < 1.0 && a > -4.8 && a <= -1.8)))){   // fusil antichar
      if(t < -30) return lerpHex(c, 0x4e3420, 0x3a2616, noise(x*3, y*3, z*3) + 0.5);                                     // crosse en bois
      return c.set(stud ? 0x8a8d92 : (t > -8 ? 0x3c3e42 : 0x55575c));                                                     // boîtier de fer, manchon
    }
    if(y > 50.3) return c.set(stud ? 0xb08d45 : 0x55575c);                                                                // heaume-masque riveté
    if(y < 3.5) return c.set(stud ? 0x6d7075 : 0x3b2b20);                                                                 // sabots ferrés
    if(y < 21.5 && leg < 4.5){
      if(y > 16) return c.set(stud ? 0x8a8d92 : 0x55575c);                                                                // genouillères de fer
      lerpHex(c, 0xb3a688, 0x4e3e2e, (16 - y)/12); return c.multiplyScalar(1 - 0.3*n);                                  // bandes de lin crottées
    }
    if(y < 30.5 && leg < 3.4) return c.set(stud ? 0x8a8d92 : 0x3b2b20);                                                  // sangles de cuisse cloutées
    if(y < 36.3 && x > -3.2 && x < 3.2 && z > 31) return lerpHex(c, 0xb08d45, 0x8a6a35, n*1.5);                         // chapelet d'obus devant
    if(y < 36.3 && y > 30.5 && z < 29.5) return c.set(stud ? 0x8a8d92 : 0x55575c);                                       // plaque de reins rivetée
    if(y < 36.3) return lerpHex(c, 0xb3a688, 0x5c4a36, n*0.6 + Math.max(0, 30 - y)*0.08);                                // pagne de toile sale
    if(stud) return c.set(0x55575c);                                                                                       // anneaux de fer percés dans la chair
    lerpHex(c, 0xb8a493, 0x9c7f72, n*1.5);                                                                                // peau nue, pâle et meurtrie
  });
}
// Pèlerin de tranchée n°1 : peinture fine par pièce (face vers +z, pieds en y = 0) ; capuche et cape pourpres, tabard de lin
function paint_pilgrim_1(scenes){
  const C = [-48.83, 22.24, -30.27], SN = [0.9537, 0.1305, -0.271], SA = [-0.2268, -0.28, -0.9328], SB = [-0.1976, 0.9511, -0.2375];   // repère du bouclier
  const ARMS = [[-3.26, 3.26, 2.68, -2.2], [-2.65, -1.66, 2.08, 2.89]];                  // croix du bouclier (coordonnées dans son plan)
  const M = [-46.2, 22.3, -22.2], S = [-66.0, 21.0, -33.5];                              // fusil : bouche -> crosse
  const RL = Math.sqrt((S[0]-M[0])*(S[0]-M[0]) + (S[1]-M[1])*(S[1]-M[1]) + (S[2]-M[2])*(S[2]-M[2])), RD = [(S[0]-M[0])/RL, (S[1]-M[1])/RL, (S[2]-M[2])/RL];
  const HANDS = [[-60.0, 21.6, -30.6, 1.9], [-52.4, 22.0, -28.0, 1.8]];                   // mains sur le fusil
  const noise = (x, y, z) => Math.sin(x*0.9 + z*0.4)*Math.sin(y*0.7 - x*0.3)*Math.sin(z*0.8 + y*0.25);
  const seg2 = (u, v, s) => { const dx = s[2] - s[0], dy = s[3] - s[1], t = Math.min(1, Math.max(0, ((u - s[0])*dx + (v - s[1])*dy)/(dx*dx + dy*dy))); return Math.sqrt((u - s[0] - t*dx)*(u - s[0] - t*dx) + (v - s[1] - t*dy)*(v - s[1] - t*dy)); };
  let conv = null, geo = null;
  paintVertices(scenes[0], (c, x, y, z, i, g) => {
    if(g !== geo){ geo = g; conv = vertexConvexity(g); }
    const stud = conv[i] > 0.1, qx = x - C[0], qy = y - C[1], qz = z - C[2];
    const d = qx*SN[0] + qy*SN[1] + qz*SN[2], A = qx*SA[0] + qy*SA[1] + qz*SA[2], B = qx*SB[0] + qy*SB[1] + qz*SB[2];
    if(d > -1.6 && Math.abs(A) < 10.5 && Math.abs(B) < 8.2 && x > -51.5){                // bouclier : lin peint, croix pourpre, rivets, revers en bois
      if(stud) return c.set(0xb08d45);
      if(d > -0.4 && Math.min(seg2(A, B, ARMS[0]), seg2(A, B, ARMS[1])) < 0.45) return c.set(0x5e1a17);
      if(d < -0.5) return c.set(0x4e3420);
      return lerpHex(c, 0xb3a688, 0x5c4a36, Math.max(0, noise(x*2, y*2, z*2))*0.8);
    }
    const mx = x - M[0], my = y - M[1], mz = z - M[2], t = mx*RD[0] + my*RD[1] + mz*RD[2];
    const r = Math.sqrt(Math.max(0, mx*mx + my*my + mz*mz - t*t));
    for(const h of HANDS){ const hx = x - h[0], hy = y - h[1], hz = z - h[2]; if(hx*hx + hy*hy + hz*hz < h[3]*h[3] && r > 0.9) return c.set(0xb8a493); }   // mains
    if(t > -0.5 && t < RL + 1 && r < (t < 15 ? 1.1 : 1.9)){                               // fusil : pompe et crosse en bois, canon en fer
      if((x > -55 && x < -51.3) || x < -59.5) return c.set(0x4e3420);
      return c.set(stud ? 0x8a8d92 : 0x55575c);
    }
    if(y > 33.6 && y < 38.2 && Math.abs(x + 55.6) < 0.8 && z > -30.7) return c.set(0xb08d45);   // croix frontale en laiton
    if(y > 33.7) return stud ? c.set(0xb08d45) : lerpHex(c, 0x5e1a17, 0x461310, noise(x, y, z) + 0.5);   // capuche pointue pourpre
    if(y > 26.8 && x > -58.6 && x < -53 && z > -38) return c.set(stud ? 0xb08d45 : (conv[i] < -0.08 ? 0x2a2a2c : 0x55575c));   // masque de fer percé
    if(x < -60.2 && y > 8.5 && y < 19.6 && z > -37.5) return c.set(stud ? 0x8a8d92 : (x > -62.3 && y > 12.5 ? 0x3b2b20 : 0x55575c));   // poignée gainée, masse et chaîne
    if(y > 23.5 && x < -59 && z > -38) return c.set(stud ? 0xb08d45 : 0x6d7075);          // épaulière
    if(z < -38.3 && ((Math.abs(x + 56.1) < 0.55 && y > 20.8 && y < 25.7) || (Math.abs(y - 24) < 0.6 && Math.abs(x + 56) < 2))) return c.set(0xd4c8a8);   // croix brodée de la cape
    if(z < -38.3 && y > 9.5 && y < 28) return lerpHex(c, 0x5e1a17, 0x461310, noise(x, y, z) + 0.5);   // cape pourpre
    if(y > 23.2 && y < 27.5) return c.set(stud ? 0xb08d45 : 0x6d7075);                    // gorgerin riveté
    if(y > 17.6 && y < 19.6) return c.set(stud ? 0xb08d45 : 0x3b2b20);                    // ceinture
    if(x > -58.3 && x < -52.8 && y > 10.5 && y < 17.6 && z > -33) return lerpHex(c, 0xb3a688, 0x5c4a36, Math.max(0, noise(x, y, z))*0.6);   // tabard de lin taché
    if(y < 5.6) return lerpHex(c, 0x6e5a48, 0x9c8574, y/3);                               // jambes et pieds nus
    lerpHex(c, 0x4e3e2e, 0x8a7c62, (y - 5)/8);                                            // chausses de toile, bas crotté
  });
}
// Pèlerin de tranchée n°2 : peinture fine par pièce (face vers +z, pieds en y = 0) ; capuche bordeaux, cape de lin, tabard pourpre
function paint_pilgrim_2(scenes){
  const nrm = v => { const l = Math.sqrt(v[0]*v[0] + v[1]*v[1] + v[2]*v[2]); return [v[0]/l, v[1]/l, v[2]/l]; };
  const SC = [-11.82, 19.17, -32.43], SN = nrm([0.961, 0.113, -0.252]);                        // plan du bouclier
  const CROSS = [[-12.39, 23.83, -32.50, -12.21, 16.11, -35.28], [-11.40, 19.17, -30.83, -13.13, 20.83, -36.67]];   // croix du bouclier
  const M = [-8.2, 18.9, -25.9], RD0 = [-31.8 + 8.2, 18.3 - 18.9, -35.6 + 25.9];               // fusil : bouche -> crosse
  const RL = Math.sqrt(RD0[0]*RD0[0] + RD0[1]*RD0[1] + RD0[2]*RD0[2]);
  const RD = nrm(RD0);
  const HANDS = [[-24.8, 17.8, -32.9, 1.9], [-15.3, 18.6, -28.8, 1.8]];                         // mains sur le fusil
  const noise = (x, y, z) => Math.sin(x*0.9 + z*0.4)*Math.sin(y*0.7 - x*0.3)*Math.sin(z*0.8 + y*0.25);
  const seg3 = (x, y, z, s) => { const dx = s[3] - s[0], dy = s[4] - s[1], dz = s[5] - s[2], t = Math.min(1, Math.max(0, ((x - s[0])*dx + (y - s[1])*dy + (z - s[2])*dz)/(dx*dx + dy*dy + dz*dz)));
    const ex = x - s[0] - t*dx, ey = y - s[1] - t*dy, ez = z - s[2] - t*dz; return Math.sqrt(ex*ex + ey*ey + ez*ez); };
  let conv = null, geo = null;
  paintVertices(scenes[0], (c, x, y, z, i, g) => {
    if(g !== geo){ geo = g; conv = vertexConvexity(g); }
    const stud = conv[i] > 0.1, mx = x - M[0], my = y - M[1], mz = z - M[2], t = mx*RD[0] + my*RD[1] + mz*RD[2];
    const r = Math.sqrt(Math.max(0, mx*mx + my*my + mz*mz - t*t));
    for(const h of HANDS){ const hx = x - h[0], hy = y - h[1], hz = z - h[2]; if(hx*hx + hy*hy + hz*hz < h[3]*h[3] && r > 0.9) return lerpHex(c, 0xb8a493, 0x9c7f72, Math.max(0, noise(x*2, y*2, z*2))); }   // mains
    if(t > -0.5 && t < RL + 1 && r < (x > -25 ? 1.1 : 2.0)){                                     // fusil : pompe et crosse en bois, canon en fer
      if((x > -18.6 && x < -14.4) || x < -24.6) return c.set(0x4e3420);
      return c.set(stud ? 0x8a8d92 : 0x55575c);
    }
    const d = (x - SC[0])*SN[0] + (y - SC[1])*SN[1] + (z - SC[2])*SN[2];
    if(d > -1.6 && x > -15 && -z > 27.2 && -z < 38.2 && y > 11 && y < 26.8){                      // bouclier : lin peint, croix bordeaux, rivets, revers en bois
      if(stud) return c.set(0xb08d45);
      if(d > -0.4 && Math.min(seg3(x - SN[0]*d, y - SN[1]*d, z - SN[2]*d, CROSS[0]), seg3(x - SN[0]*d, y - SN[1]*d, z - SN[2]*d, CROSS[1])) < 0.45) return c.set(0x461310);
      if(d < -0.5) return c.set(0x4e3420);
      return lerpHex(c, 0xb3a688, 0x5c4a36, Math.max(0, noise(x*2, y*2, z*2))*0.8);
    }
    if(y > 31.2 && y < 35.8 && Math.abs(x + 19.9) < 0.8 && z > -31.0) return c.set(0xb08d45);    // croix frontale en laiton
    if(y > 31.2) return stud ? c.set(0xb08d45) : lerpHex(c, 0x4a1614, 0x330e0c, noise(x, y, z) + 0.5);   // capuche pointue bordeaux
    if(y > 24.4 && x > -23.4 && x < -16.6 && z > -39) return c.set(stud ? 0xb08d45 : (conv[i] < -0.08 ? 0x2a2a2c : 0x55575c));   // masque de fer percé
    if(x < -25.5 && y > 19.8 && z > -40) return c.set(stud ? 0xb08d45 : 0x6d7075);              // épaulière
    if(z < -41.5 && y > 18.3 && y < 23.6 && (Math.abs(x + 21.3) < 0.5 || (Math.abs(y - 22.7) < 0.55 && Math.abs(x + 21.4) < 2.1))) return c.set(0xb08d45);   // pendentif en croix dans le dos
    if(z < -40.5 && y > 4.5 && y < 27.5) return lerpHex(c, 0x4e3e2e, 0xb3a688, (y - 4.5)/10);   // cape de lin, bas crotté
    if(y > 20.3 && y < 22.3 && Math.abs(x + 20.3) < 1.3 && z > -33) return c.set(0xb08d45);     // cadenas sur la poitrine
    if(y > 19.6 && y < 27.5) return c.set(stud ? 0xb08d45 : 0x6d7075);                          // gorgerin et plastron
    if(x < -26.3 && y > 10.5 && y < 15.8) return c.set(stud ? 0x8a8d92 : 0x55575c);             // tête du fléau
    if(y > 15.4 && y < 17.2) return c.set(stud ? 0xb08d45 : 0x3b2b20);                          // ceinture
    if(x > -23.2 && x < -18.4 && y > 2.5 && y < 15.2 && z > -38 && !(z > -35 && y > 8)) return lerpHex(c, 0x5e1a17, 0x461310, noise(x, y, z) + 0.5);   // tabard pourpre
    if(y < 5.8) return lerpHex(c, 0x6e5a48, 0x9c8574, y/3);                                     // jambes et pieds nus
    lerpHex(c, 0x4e3e2e, 0x8a7c62, (y - 5)/8);                                                  // chausses de toile, bas crotté
  });
}
// Pèlerin de tranchée n°3 (accroupi sur un rocher, face vers +z) : peinture fine par pièce ; capuche rouille inclinée, cape de toile brune
function paint_pilgrim_3(scenes){
  const SN = [0.7269, -0.1992, 0.6572], SO = -11.0;                                           // plan du bouclier (face avant : p·SN = SO)
  const CROSS = [[12.13, 18.40, -24.58, 14.05, 11.50, -28.79], [10.70, 13.60, -24.45, 15.25, 16.30, -28.66]];   // croix du bouclier
  const M = [8.3, 12.7, -18.1], RD0 = [5.9 - 8.3, 18.6 - 12.7, -35.0 + 18.1];                 // fusil : bouche -> crosse
  const RL = Math.sqrt(RD0[0]*RD0[0] + RD0[1]*RD0[1] + RD0[2]*RD0[2]);
  const RD = [RD0[0]/RL, RD0[1]/RL, RD0[2]/RL];
  const HANDS = [[7.0, 14.6, -26.6, 1.8], [6.3, 17.6, -32.0, 1.9]];                           // mains sur le fusil
  const AP = [10.4, 37.5, -26.9], HC = [11.5, 22.6, -32.5], CD0 = [11.5 - 10.4, 22.6 - 37.5, -32.5 + 26.9];   // capuche : pointe -> centre de la tête
  const CL = Math.sqrt(CD0[0]*CD0[0] + CD0[1]*CD0[1] + CD0[2]*CD0[2]);
  const CD = [CD0[0]/CL, CD0[1]/CL, CD0[2]/CL];
  const noise = (x, y, z) => Math.sin(x*0.9 + z*0.4)*Math.sin(y*0.7 - x*0.3)*Math.sin(z*0.8 + y*0.25);
  const seg3 = (x, y, z, s) => { const dx = s[3] - s[0], dy = s[4] - s[1], dz = s[5] - s[2], t = Math.min(1, Math.max(0, ((x - s[0])*dx + (y - s[1])*dy + (z - s[2])*dz)/(dx*dx + dy*dy + dz*dz)));
    const ex = x - s[0] - t*dx, ey = y - s[1] - t*dy, ez = z - s[2] - t*dz; return Math.sqrt(ex*ex + ey*ey + ez*ez); };
  let conv = null, geo = null;
  paintVertices(scenes[0], (c, x, y, z, i, g) => {
    if(g !== geo){ geo = g; conv = vertexConvexity(g); }
    const stud = conv[i] > 0.1, mx = x - M[0], my = y - M[1], mz = z - M[2], t = mx*RD[0] + my*RD[1] + mz*RD[2];
    const r = Math.sqrt(Math.max(0, mx*mx + my*my + mz*mz - t*t));
    for(const h of HANDS){ const hx = x - h[0], hy = y - h[1], hz = z - h[2]; if(hx*hx + hy*hy + hz*hz < h[3]*h[3] && r > 0.9) return lerpHex(c, 0xb8a493, 0x9c7f72, Math.max(0, noise(x*2, y*2, z*2))); }   // mains
    if(t > -0.5 && t < RL + 1 && r < (z > -31 ? 1.1 : 2.0)){                                     // fusil : pompe et crosse en bois, canon en fer
      if((z > -28.8 && z < -24.4) || z < -31.5) return c.set(0x4e3420);
      return c.set(stud ? 0x8a8d92 : 0x55575c);
    }
    const d = x*SN[0] + y*SN[1] + z*SN[2] - SO;
    if(d > -1.6 && x > 7.5 && y > 6 && y < 21.6 && z > -31.5 && z < -19){                       // bouclier : lin peint, croix pourpre, rivets, revers en bois
      if(stud) return c.set(0xb08d45);
      if(d < -0.9) return c.set(0x4e3420);
      if(d > -0.4 && Math.min(seg3(x - SN[0]*d, y - SN[1]*d, z - SN[2]*d, CROSS[0]), seg3(x - SN[0]*d, y - SN[1]*d, z - SN[2]*d, CROSS[1])) < 0.45) return c.set(0x5e1a17);
      return lerpHex(c, 0xb3a688, 0x5c4a36, Math.max(0, noise(x*2, y*2, z*2))*0.8);
    }
    const ax = x - AP[0], ay = y - AP[1], az = z - AP[2], ct = ax*CD[0] + ay*CD[1] + az*CD[2], cr = Math.sqrt(Math.max(0, ax*ax + ay*ay + az*az - ct*ct));
    if(ct < 14 && cr < ct*0.33 + 1.0 && !(z > -32.2 && y < 26.5)) return stud ? c.set(0xb08d45) : lerpHex(c, 0x6b2a1c, 0x4a1c12, noise(x, y, z) + 0.5);   // capuche pointue rouille (inclinée)
    const kx = x - HC[0], ky = y - HC[1], kz = z - HC[2];
    if(kx*kx + ky*ky + kz*kz < 4.2*4.2 && y > 19.5) return c.set(stud ? 0xb08d45 : (conv[i] < -0.08 ? 0x2a2a2c : 0x55575c));   // masque de fer percé et heaume
    if(x < 12.2 && y > 19.3 && z > -46 && z < -35.5) return c.set(stud ? 0xb08d45 : 0x6d7075);   // épaulière
    const gx = x - 10.5, gy = y - 19.0, gz = z + 33.5;
    if(gx*gx + gy*gy + gz*gz < 3.6*3.6) return c.set(stud ? 0xb08d45 : 0x6d7075);              // gorgerin et chaîne de poitrine
    if(y < 4.4 && z > -45) return lerpHex(c, 0x4a4540, 0x6b6259, noise(x*1.5, y*1.5, z*1.5) + 0.5);   // rocher du socle
    if(z < -40.5 && y > 6) return lerpHex(c, 0x3e3024, 0x7a6a52, (y - 6)/9);                  // cape de toile brune, bas crotté
    if(y < 5.5) return lerpHex(c, 0x6e5a48, 0x9c8574, y/3);                                    // jambes et pieds nus
    lerpHex(c, 0x4e3e2e, 0x8a7c62, (y - 5)/8);                                                 // chausses de toile, bas crotté
  });
}
// Pèlerin de tranchée n°4 : peinture fine par pièce (face vers +z, pieds en y = 0) ; capuche pourpre, cape de laine sombre, tabard parchemin
function paint_pilgrim_4(scenes){
  const SN = [0.9533, 0.1104, -0.281], SO = 65.0;                                             // plan du bouclier (face avant : p·SN = SO)
  const CROSS = [[54.74, 25.97, -34.94, 54.82, 18.47, -37.61], [55.73, 21.61, -33.28, 53.71, 23.06, -39.56]];   // croix du bouclier
  const M = [60.4, 22.0, -29.4], RD0 = [35.6 - 60.4, 20.4 - 22.0, -36.5 + 29.4];              // fusil : bouche -> crosse
  const RL = Math.sqrt(RD0[0]*RD0[0] + RD0[1]*RD0[1] + RD0[2]*RD0[2]);
  const RD = [RD0[0]/RL, RD0[1]/RL, RD0[2]/RL];
  const HANDS = [[42.5, 21.3, -34.5, 2.0], [52.8, 21.5, -31.6, 1.8]];                         // mains sur le fusil
  const noise = (x, y, z) => Math.sin(x*0.9 + z*0.4)*Math.sin(y*0.7 - x*0.3)*Math.sin(z*0.8 + y*0.25);
  const seg3 = (x, y, z, s) => { const dx = s[3] - s[0], dy = s[4] - s[1], dz = s[5] - s[2], t = Math.min(1, Math.max(0, ((x - s[0])*dx + (y - s[1])*dy + (z - s[2])*dz)/(dx*dx + dy*dy + dz*dz)));
    const ex = x - s[0] - t*dx, ey = y - s[1] - t*dy, ez = z - s[2] - t*dz; return Math.sqrt(ex*ex + ey*ey + ez*ez); };
  let conv = null, geo = null;
  paintVertices(scenes[0], (c, x, y, z, i, g) => {
    if(g !== geo){ geo = g; conv = vertexConvexity(g); }
    const stud = conv[i] > 0.1, mx = x - M[0], my = y - M[1], mz = z - M[2], t = mx*RD[0] + my*RD[1] + mz*RD[2];
    const r = Math.sqrt(Math.max(0, mx*mx + my*my + mz*mz - t*t));
    for(const h of HANDS){ const hx = x - h[0], hy = y - h[1], hz = z - h[2]; if(hx*hx + hy*hy + hz*hz < h[3]*h[3] && r > 0.9) return lerpHex(c, 0xb8a493, 0x9c7f72, Math.max(0, noise(x*2, y*2, z*2))); }   // mains
    if(t > -0.5 && t < RL + 1 && r < (x > 43 ? 1.1 : 2.0)){                                     // fusil : pompe et crosse en bois, canon en fer
      if((x > 50.4 && x < 54.4) || x < 42.8) return c.set(0x4e3420);
      return c.set(stud ? 0x8a8d92 : 0x55575c);
    }
    const d = x*SN[0] + y*SN[1] + z*SN[2] - SO;
    if(d > -2.2 && x > 51.2 && -z > 29.5 && -z < 41.8 && y > 13.3 && y < 28.8){                 // bouclier : lin peint, croix pourpre, rivets, revers en bois
      if(stud) return c.set(0xb08d45);
      if(d < -0.9) return c.set(0x4e3420);
      if(d > -0.4 && Math.min(seg3(x - SN[0]*d, y - SN[1]*d, z - SN[2]*d, CROSS[0]), seg3(x - SN[0]*d, y - SN[1]*d, z - SN[2]*d, CROSS[1])) < 0.45) return c.set(0x5e1a17);
      return lerpHex(c, 0xb3a688, 0x5c4a36, Math.max(0, noise(x*2, y*2, z*2))*0.8);
    }
    if(y > 32.6 && y < 36.4 && Math.abs(x - 46.1) < 0.7 && z > -37.0) return c.set(0xb08d45);   // croix frontale en laiton
    if(y > 32.4) return stud ? c.set(0xb08d45) : lerpHex(c, 0x5e1a17, 0x461310, noise(x, y, z) + 0.5);   // capuche pointue pourpre
    if(y > 27.6 && x > 43.2 && x < 49 && z > -42.5) return c.set(stud ? 0xb08d45 : (conv[i] < -0.08 ? 0x2a2a2c : 0x55575c));   // masque de fer percé
    if(x < 36.8 && y > 9 && y < 17) return c.set(stud ? 0x8a8d92 : 0x55575c);                  // têtes du fléau
    if(x < 42 && y > 21.9 && z > -42) return c.set(stud ? 0xb08d45 : 0x6d7075);                // épaulière
    if(z < -42.3 && y > 16.8 && y < 23 && (Math.abs(x - 45.3) < 0.5 || (Math.abs(y - 21.8) < 0.55 && Math.abs(x - 45.3) < 2.6))) return c.set(0xb08d45);   // pendentif en croix dans le dos
    if(z < -41.8 && y > 5.5 && y < 28.5) return lerpHex(c, 0x2e2622, 0x4a4038, (y - 5.5)/10);   // cape de laine sombre, bas crotté
    if(y > 24.2 && y < 26.2 && Math.abs(x - 46.5) < 1.1 && z > -35.5) return c.set(0xb08d45);   // cadenas sur la poitrine
    if(y > 21.6 && y < 28.6) return c.set(stud ? 0xb08d45 : 0x6d7075);                         // gorgerin et plastron
    if(y > 17.6 && y < 19.7) return c.set(stud ? 0xb08d45 : 0x3b2b20);                         // ceinture
    if(x > 45.2 && x < 48.6 && y > 7.8 && y < 17.6 && z > -36.5) return lerpHex(c, 0xcfc0a0, 0x5c4a36, Math.max(0, noise(x, y, z))*0.6);   // tabard parchemin taché
    if(y < 5.8) return lerpHex(c, 0x6e5a48, 0x9c8574, y/3);                                    // jambes et pieds nus
    lerpHex(c, 0x4e3e2e, 0x8a7c62, (y - 5)/8);                                                 // chausses de toile, bas crotté
  });
}
// Nonne stigmatisée : armure à pointes ensanglantée, voile-guimpe, coordonnées brutes du maillage (face vers -z, pieds en y ≈ -6.6)
function paint_stigmaticnun(scenes){
  const SA = new THREE.Vector3(20.3, -5.5, -4.0), SD = new THREE.Vector3(-0.13, 1.0, 0.85).normalize();   // axe de l'épée (depuis la pointe)
  const HC = new THREE.Vector3(10.28, 26.18, 12.47);   // centre du heaume (r 2.67)
  const p = new THREE.Vector3(), q = new THREE.Vector3(); let conv = null, geo = null;
  const noise = (x, y, z) => Math.sin(x*0.9 + z*0.4)*Math.sin(y*0.7 - x*0.3)*Math.sin(z*0.8 + y*0.25);
  const blood = (x, y, z) => Math.max(0, noise(x*2.6, y*0.35, z*2.6) - 0.3)*2.2;   // coulures de sang verticales
  paintVertices(scenes[0], (c, x, y, z, i, g) => {
    if(g !== geo){ geo = g; conv = vertexConvexity(g); }
    const spike = conv[i] > 0.3;
    p.set(x, y, z); const st = q.copy(p).sub(SA).dot(SD), sr = q.addScaledVector(SD, -st).length();
    if(x > 15 && sr < 1.1 && st < 15.6) return lerpHex(c, 0x9a9ca0, 0x6d7075, Math.abs(noise(x*4, y*4, z*4)));        // lame de l'épée
    if(x > 14.5 && sr < 3.2 && st >= 15.6 && st < 16.9) return c.set(0x55575c);                                         // garde
    if(x > 14.5 && sr < 1.0 && st >= 16.9 && st < 21) return c.set(0x3b2b20);                                           // fusée de cuir
    if(x < 4.6 && y > 1.5 && y < 7.6 && z > 12.6) return c.set(x < 3.4 ? 0x55575c : 0x4e3420);                                       // pistolet : canon de fer, crosse de bois
    const dh = p.distanceTo(HC);
    if(dh < 3.05 && y > 22.8) return spike ? c.set(0x8a8d92) : lerpHex(c, 0x6d7075, 0x5a0f0c, blood(x, y, z)*1.4);   // heaume, larmes de sang
    if(y > 23.2 && (z < 10.4 || dh > 5.0)) return c.set(spike ? 0xc9a65a : 0xb08d45);                                  // liseré de laiton du voile
    if(y > 23.2) return spike ? c.set(0xb08d45) : lerpHex(c, 0xd8ceb4, 0xb3a688, noise(x*2, y*2, z*2) + 0.5);         // voile-guimpe crème
    if(Math.abs(x - 11.3) < 0.7 && y > 19.8 && y < 21.4 && z < 10.5) return c.set(0xb08d45);                           // médaillon-reliquaire
    if(z > 14.2 && y > 3 && y < 15.5 && x > 6) return y > 6.5 ? lerpHex(c, 0x1e1a1a, 0x2e2626, noise(x, y, z) + 0.5) : lerpHex(c, 0x3a2e24, 0x1e1a1a, (y - 3)/3.5);   // habit noir, bas crotté
    const mail = (x > 14.8 && x < 18 && y > 15 && y < 18.5) || (x > 3.8 && x < 7 && y > 13.8 && y < 17.3) || (Math.abs(x - 12.7) < 2.1 && y > 8.2 && y < 10.8 && z < 10);
    if(mail && !spike) return lerpHex(c, 0x3c3e42, 0x6d7075, Math.abs(noise(x*5, y*5, z*5))*1.5);                      // cotte de mailles (bras, entrejambe)
    const b = blood(x, y, z);
    if(spike) return lerpHex(c, 0x9a9ca0, 0x7a1a14, b*1.2);                                                              // pointes (stigmates)
    if(y < -4) return c.set(0x4a4c50);                                                                                   // solerets
    if(b > 0) return lerpHex(c, 0x55575c, 0x5a0f0c, b*1.3);                                                              // armure de fer, sang
    lerpHex(c, 0x55575c, 0x6d7075, noise(x*0.7, y*0.7, z*0.7) + 0.5);                                                   // armure de fer ternie
  });
}
// Prisonnier ecclésiastique 1 : peinture fine par pièce, coordonnées brutes du maillage (face vers +z, pieds en y ≈ 119)
function paint_prisoner_1(scenes){
  const A = new THREE.Vector3(48.2, 139.5, 4.5), D = new THREE.Vector3(52.5, 149.8, 9.5).sub(A), LEN = D.length(); D.normalize();   // axe de la bombe dorsale
  const BA = new THREE.Vector3(51.0, 133.6, 16.0), BD = new THREE.Vector3(61.5, 135.3, 8.5).sub(BA), BL = BD.length(); BD.normalize();   // barre tenue à deux mains
  const H = new THREE.Vector3(57.6, 147.3, 13.4);   // centre du casque-bombe
  const p = new THREE.Vector3(), q = new THREE.Vector3(); let conv = null, geo = null;
  const noise = (x, y, z) => Math.sin(x*0.9 + z*0.4)*Math.sin(y*0.7 - x*0.3)*Math.sin(z*0.8 + y*0.25);
  paintVertices(scenes[0], (c, x, y, z, i, g) => {
    if(g !== geo){ geo = g; conv = vertexConvexity(g); }
    const cv = conv[i], stud = cv > 0.18;
    p.set(x, y, z); const t = q.copy(p).sub(A).dot(D), r = q.addScaledVector(D, -t).length();
    if(t > LEN - 0.3 && r < 4.5 && y > 149) return c.set(stud ? 0x6d7075 : 0x55575c);                                   // ailettes de la bombe
    if(t > -1 && t <= LEN && r < 3.6) return r > 3.05 ? c.set(0xb3a688) : lerpHex(c, 0x4a4f3a, 0x3a3d30, noise(x*2, y*2, z*2) + 0.5);   // bombe vert-de-gris, cordes
    const tb = q.copy(p).sub(BA).dot(BD), rb = q.addScaledVector(BD, -tb).length();
    if(tb > -0.8 && tb < BL + 0.8 && rb < 1.5) return c.set(stud ? 0x9a9ca0 : (tb < 1.2 || tb > BL - 1.2 || Math.abs(tb - BL/2) < 0.8) ? 0x55575c : 0x4e3420);   // barre de bois ferrée
    const dh = p.distanceTo(H);
    if(dh < 4.6 && y > 143.3){                                                                                           // casque-bombe à pointes
      if(cv > 0.25) return c.set(0x8a8d92);                                                                              // pointes
      if(y < 145.2) return dh < 3.7 ? lerpHex(c, 0xb8a493, 0x9c7f72, 0.4) : c.set(0x7a6030);                           // menton, bord de laiton
      return c.set(0x3c3e42);                                                                                            // calotte de fer
    }
    if(x > 53 && z < 7.5 && y > 140.5 && y < 152) return (y > 148.5 && x > 56) ? c.set(0x55575c) : lerpHex(c, 0x4e3420, 0x3a2616, noise(x*3, y*3, z*3) + 0.5);   // planche dorsale, platine de serrure
    if(z < 5 && y > 130 && y < 138.5 && x < 54.5) return c.set(x > 47.5 && x < 52 && z < 3 ? 0x8a6a35 : 0x4e3420);     // dévidoir de bois, fil de cuivre
    if(cv > 0.12 && y > 137 && y < 147 && x > 49 && x < 59 && z > 6) return c.set(0xa8987a);                          // cordes sur le torse
    if(y < 121) return c.set(0x9c8574);                                                                                  // pieds nus
    if(y > 136.8 && y < 138.6) return c.set(0xb3a688);                                                                   // corde à la taille
    if(y > 130.3 && y <= 136.8 && x > 49.5 && x < 58.5) return lerpHex(c, 0x4e3e2e, 0x8a7d62, (y - 130.3)/5);          // pagne crotté
    lerpHex(c, 0xb8a493, 0x9c7f72, Math.max(0, noise(x*1.3, y*1.3, z*1.3))*1.5);                                       // peau pâle, meurtrie
  });
}
// Prisonnier ecclésiastique 2 (qui court) : peinture fine par pièce, coordonnées brutes du maillage (face vers +z, socle en y ≈ 119)
function paint_prisoner_2(scenes){
  const A = new THREE.Vector3(52.6, 140.5, 10.9), D = new THREE.Vector3(49.4, 151.0, 15.2).sub(A), LEN = D.length(); D.normalize();   // axe de la bombe dorsale
  const H = new THREE.Vector3(51.2, 148.65, 20.1);   // centre du casque-bombe (r 3.6)
  const p = new THREE.Vector3(), q = new THREE.Vector3(); let conv = null, geo = null;
  const noise = (x, y, z) => Math.sin(x*0.9 + z*0.4)*Math.sin(y*0.7 - x*0.3)*Math.sin(z*0.8 + y*0.25);
  paintVertices(scenes[0], (c, x, y, z, i, g) => {
    if(g !== geo){ geo = g; conv = vertexConvexity(g); }
    const cv = conv[i], stud = cv > 0.18;
    p.set(x, y, z); const t = q.copy(p).sub(A).dot(D), r = q.addScaledVector(D, -t).length();
    if(t > LEN - 0.5 && r < 4.5 && y > 150) return c.set(stud ? 0x6d7075 : 0x55575c);                                   // ailettes de la bombe
    if(t > -2.5 && t <= LEN && r < 3.9 && z < A.z + t*D.z + 0.6 && !(x > 54.2 && y < 147.5))                           // bombe (moitié arrière), cordes
      return (cv > 0.1 || r > 3.65) ? c.set(0xb3a688) : lerpHex(c, 0x4a4f3a, 0x3a3d30, noise(x*2, y*2, z*2) + 0.5);
    if(p.distanceTo(H) < 4.8 && y > 145.2) return c.set(cv > 0.25 ? 0x8a8d92 : 0x3c3e42);                              // casque-bombe à pointes
    if(x > 43 && x < 48.5 && y > 138.8 && y < 148.5 && z < 19.5) return lerpHex(c, 0x4e3420, 0x3a2616, noise(x*3, y*3, z*3) + 0.5);   // planche dorsale
    if(z < 9 && y > 134 && y < 140.5 && x > 51) return c.set(z < 6.5 && x > 52.5 && x < 56.5 ? 0x8a6a35 : 0x4e3420);   // dévidoir de bois, fil de cuivre
    if((z > 9 && y > 128.6 && y < 131.3 && x > 52.5) || (z < 9 && y > 124.2 && y < 127.1 && x > 51.3)) return c.set(stud ? 0x8a8d92 : 0x55575c);   // fers aux chevilles
    if((z > 9 && x > 56.4 && y > 125 && y < 131.3) || (z < 9 && x < 51.8 && y > 122.2 && y < 127.1)) return c.set(stud ? 0x7a7d82 : 0x4a4c50);    // chaînons brisés
    if((x > 56.3 && z < 9.6 && y > 140.8 && y < 145) || (x < 47 && z > 17 && z < 21.5 && y > 140.8 && y < 144.6)) return c.set(stud ? 0x8a8d92 : 0x55575c);   // fers aux poignets
    if(y > 138.6 && y < 140.6) return c.set(0xb3a688);                                                                   // corde à la taille
    if(y > 135.3 && y <= 138.6 && Math.abs(x - 52.8) < 0.6 + (y - 135.3)*1.05) return lerpHex(c, 0x4e3e2e, 0x8a7d62, (y - 135.3)/3);   // pagne crotté
    if(cv > 0.12 && y > 140.6 && y < 147.5 && x > 47.5 && x < 56.5 && z > 12) return c.set(0xa8987a);                  // cordes sur le torse
    if(y < 121.6) return lerpHex(c, 0x4a4038, 0x6b5d4c, noise(x*2, y*2, z*2) + 0.5);                                    // socle : gravats
    if(y < 123.3) return c.set(0x9c8574);                                                                                // pieds nus
    lerpHex(c, 0xb8a493, 0x9c7f72, Math.max(0, noise(x*1.3, y*1.3, z*1.3))*1.5);                                       // peau pâle, meurtrie
  });
}
// Anchorite Shrine (Pèlerins) : peinture fine par pièce. Les pièces sont les composantes connexes du maillage
// (sommets soudés par position), reconnues par un sommet-graine ; puis zones dans les coordonnées brutes (face vers +z, socle en y = 0)
function paint_shrine(scenes){
  const SEEDS = {arm:[487.08, 44.19, -501.42], base:[498.53, 5.51, -498.83], shL:[479.12, 46.38, -504.2], cell:[499.68, 67.45, -498.99],
    leg:[498.35, 24.08, -500.14], spire:[497.42, 80.91, -496.48], body:[499.49, 29.93, -500.17], core:[502.39, 57.76, -504.33],
    shR:[515.29, 43.55, -504.13], wheel:[534.18, 29.17, -502.8]};
  const WC = [534.91, 31.18, -500.13], WA = [0.847, 0.218, -0.485];   // centre et axe de la roue
  const DIRT = new THREE.Color(0x5c4a36); let conv = null, geo = null, part = null;
  const noise = (x, y, z) => Math.sin(x*0.9 + z*0.4)*Math.sin(y*0.7 - x*0.3)*Math.sin(z*0.8 + y*0.25);
  const parts = g => {   // union-find sur les faces, sommets soudés par position, puis nom de pièce par graine
    const pos = g.attributes.position, n = pos.count, idx = g.index ? g.index.array : null, m = idx ? idx.length : n, key = new Map(), w = new Int32Array(n);
    for(let i = 0; i < n; i++){ const k = pos.getX(i).toFixed(3) + ',' + pos.getY(i).toFixed(3) + ',' + pos.getZ(i).toFixed(3); if(!key.has(k)) key.set(k, key.size); w[i] = key.get(k); }
    const par = new Int32Array(key.size).map((_, i) => i), find = a => { while(par[a] !== a){ par[a] = par[par[a]]; a = par[a]; } return a; };
    for(let f = 0; f < m; f += 3){ const a = w[idx ? idx[f] : f], b = w[idx ? idx[f + 1] : f + 1], c = w[idx ? idx[f + 2] : f + 2]; par[find(a)] = find(b); par[find(b)] = find(c); }
    const name = new Map();
    for(const [nm, [sx, sy, sz]] of Object.entries(SEEDS)){ let best = 0, bd = Infinity;
      for(let i = 0; i < n; i++){ const d = (pos.getX(i) - sx)**2 + (pos.getY(i) - sy)**2 + (pos.getZ(i) - sz)**2; if(d < bd){ bd = d; best = i; } }
      name.set(find(w[best]), nm); }
    const out = new Array(n); for(let i = 0; i < n; i++) out[i] = name.get(find(w[i])) || 'misc'; return out;
  };
  const metal = (c, stud, base) => c.set(stud ? 0xb08d45 : base);   // plaque de fer, rivets de laiton
  const purple = (c, n) => lerpHex(c, 0x5e1a17, 0x461310, n + 0.5);
  paintVertices(scenes[0], (c, x, y, z, i, g) => {
    if(g !== geo){ geo = g; conv = vertexConvexity(g); part = parts(g); }
    const pt = part[i], n = noise(x, y, z), cv = conv[i], stud = cv > 1.25;
    if(pt === 'base') return lerpHex(c, 0x3e3226, 0x6e6456, n*0.8 + 0.45 + (y - 6)*0.05);                       // socle : terre et gravats
    if(pt === 'spire'){                                                                                          // flèche gothique
      if(stud || y > 101) return c.set(0xb08d45);                                                                 // crochets et pointe en laiton
      if(y < 70.6) return c.set(0x8a6a35);                                                                        // anneau de base, bronze
      if(y < 81) return lerpHex(c, 0x8c8474, 0x2e2a26, -cv*1.5);                                                  // remplages de pierre, creux sombres
      return lerpHex(c, 0x45474c, 0x34353a, n + 0.5);                                                             // toit de plomb
    }
    if(pt === 'cell'){                                                                                           // cellule de l'anachorète
      if(z < -510 && x > 493 && x < 507 && y > 54 && y < 64.5) return lerpHex(c, 0x1c1612, 0x6a4a22, (y - 54)/12);   // lucarne : intérieur sombre, lueur de cierge
      if((x < 489.5 || x > 510.5) && Math.hypot(y - 62.8, z + 500) < 5) return metal(c, stud, 0x8a6a35);         // bossages latéraux en bronze
      if(y < 53.5) return metal(c, stud, 0x55575c);                                                               // cerclage de fer
      if(z > -491) return purple(c, n);                                                                           // suaire pourpre sur la façade
      return lerpHex(c, 0x7d7466, 0x5f574c, n + 0.5);                                                             // pierre de la cellule
    }
    if(pt === 'core') return y > 58.5 ? metal(c, stud, 0x8a6a35) : c.set(0x3f4044);                              // carcasse interne, cheminées d'encensoir
    if(pt === 'wheel'){                                                                                          // roue de supplice cloutée
      const dx = x - WC[0], dy = y - WC[1], dz = z - WC[2], h = dx*WA[0] + dy*WA[1] + dz*WA[2], r = Math.hypot(dx - h*WA[0], dy - h*WA[1], dz - h*WA[2]);
      if(r > 21.8 || (stud && r > 12)) return c.set(0x8a8d92);                                                   // pointes d'acier
      if(r > 12.3) return c.set(Math.abs(r - 17) > 3 ? 0x55575c : 0x4e3420);                                      // jante en bois cerclée de fer
      if(r < 4.5) return metal(c, stud, 0x55575c);                                                                // moyeu
      return lerpHex(c, 0x4e3420, 0x3a2616, n + 0.5);                                                             // rayons
    }
    if(pt === 'arm') return metal(c, stud, 0x6d7075);                                                            // bras gauche : canon d'avant-bras
    if(pt === 'leg'){                                                                                            // jambe avant
      if(y < 15) return c.set(0x3f4044);                                                                          // soleret
      if(y < 25) return metal(c, stud, 0x55575c);                                                                 // grève
      return lerpHex(c, 0xb3a688, 0x5c4a36, n*0.6 + 0.2);                                                         // cuisse bandée de lin
    }
    if(pt === 'shL' || pt === 'shR'){                                                                            // épaulières et lambeaux
      if(y > 52){
        if(((pt === 'shL' && x < 476) || (pt === 'shR' && x > 524)) && Math.hypot(y - 60.5, z + 495) < 4.8) return c.set(0xb08d45);   // bossage de laiton
        return metal(c, stud, 0x55575c);                                                                          // épaulière de fer
      }
      if(pt === 'shR' && z > -500.5 && y > 32) return metal(c, stud, 0x6d7075);                                   // bras droit armé
      if(Math.sin(x*0.8 + z*1.1) > 0.88) return purple(c, n);                                                     // rubans pourpres
      return lerpHex(c, 0xb3a688, 0x5c4a36, Math.max(0, n)*0.9 + (32 - y)/20);                                    // lambeaux de lin
    }
    if(pt === 'body'){                                                                                           // bassin, jambe arrière, robe en lambeaux
      if(y > 44) return metal(c, stud, 0x55575c);                                                                 // plastron de bassin
      if(z > -495 && x > 485 && x < 495.5 && y > 29.5 && y < 44) return c.set(0xcfc0a0);                         // tablette de prière (avant gauche)
      if(z > -494 && x > 503.5 && x < 514 && y > 25.5 && y < 37.5) return c.set(0xcfc0a0);                       // icône (avant)
      if(z > -495 && x > 496 && x < 511 && y > 33.5 && y < 42) return metal(c, stud, 0x8a6a35);                   // reliquaire de poitrine
      if(z < -505 && x > 503.5 && x < 514.5 && y > 29.5 && y < 44.5) return c.set(0x77705f);                     // pierre tombale (dos)
      if(z < -504.5 && x > 495.5 && x < 502.5 && y > 37.5 && y < 43.5) return c.set(0xcfc0a0);                   // sceau de parchemin (dos)
      if(x < 497 && y < 33.5 && z > -497) return metal(c, stud, 0x55575c);                                        // grève gauche, plaques
      if(y < 13.5) return c.set(0x3f4044);                                                                        // pieds
      if(y > 20 && Math.sin(x*0.8 + z*1.1) > 0.88) return purple(c, n);                                           // rubans pourpres
      lerpHex(c, 0x4e3e2e, 0xb3a688, (y - 13)/12); return c.lerp(DIRT, Math.max(0, n)*0.45);                      // robe de lin, bas crotté et taché
    }
    c.set(0x55575c);                                                                                             // éclats isolés : fer
  });
}
const MODELS = {};
const MODEL_BASES = ['public/models/', 'models/', '/models/', '/public/models/'];   // selon la racine du serveur local
// Sculptures repeintes en textures (tools/minipaint/bake.py) : models3d/<clé>_hd.js remplace la peinture par sommets.
// localStorage tc_hd = '0' revient à l'ancienne peinture pour comparer.
const MODEL_HD = new Set(['pilgrim_1', 'stigmaticnun', 'shrine', 'communicant', 'castigator', 'prisoner_1', 'prisoner_2', 'warprophet',
  'hereticpriest', 'deathcommando', 'chorister', 'anointed_flamer', 'anointed_axe', 'warwolf', 'artillerywitch', 'wretched', 'trooper_1', 'trooper_2', 'trooper_3',
  'lieutenant', 'trenchcleric', 'sniper_s', 'engineer', 'mhi_mg', 'mhi_polearm', 'mhi_hammer', 'shock_1', 'shock_2', 'shock_3', 'shock_4', 'yeoman2_1', 'yeoman2_2', 'yeoman2_3', 'yeoman2_4',
  'witchburner', 'cath', 'observer', 'monk', 'medic', 'sineater', 'guardian', 'mamluk', 'warlock',
  'plagueknight', 'hound_1', 'hound_2', 'thrall_1', 'thrall_2', 'thrall_3', 'thrall_4', 'tumours', 'herald', 'corpseguard_1', 'corpseguard_2', 'amalgam',
  'locust', 'hellknight_1', 'hellknight_2', 'hellknight_3', 'yokefiend_1', 'yokefiend_2', 'yokefiend_3', 'sorcerer', 'hunter', 'praetor', 'saint',
  'alchemist', 'assassin', 'sapper', 'lion', 'yubazi', 'bull', 'azeb_1', 'azeb_2', 'azeb_3', 'azeb_4', 'janissary_1', 'janissary_2', 'janissary_3', 'janissary_4']);
let MODEL_HD_ON = true; try { MODEL_HD_ON = localStorage.getItem('tc_hd') !== '0'; } catch(e) {}

function loadModel3d(key, spec){
  if(!spec) return null;
  const name = MODEL_HD_ON && MODEL_HD.has(key) ? key + '_hd' : key;   // fichier chargé ; le cache MODELS reste indexé par la clé de sculpture (le plateau la consulte)
  if(typeof THREE.GLTFLoader === 'undefined'){ if(!MODELS[key]){ MODELS[key] = {state:'error'}; if(typeof log === 'function') log('<small>Chargeur de modèles 3D (GLTFLoader) indisponible : connexion au CDN jsdelivr requise.</small>'); } return null; }
  let m = MODELS[key]; if(m) return m.state === 'ready' ? m : null;
  m = MODELS[key] = {state:'loading', group:null};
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
    if(spec.rotX) g.rotation.x = spec.rotX;   // modèle exporté couché (axe vertical = Z) : on le redresse avant de le poser sur son socle
    let textured = false; g.traverse(o => { if(o.isMesh && o.material && o.material.map) textured = true; });   // peinture cuite : on garde le matériau du fichier
    const paint = textured ? null : (spec.paintBy && spec.paintBy[key]) || spec.paint;   // paintBy : une peinture par variante de sculpture
    if(paint) paint(scenes);
    g.traverse(o => { if(o.isMesh){ if(textured){ o.material.side = THREE.FrontSide; if(typeof shineMat === 'function') shineMat(o.material, 0.5); } else if(!paint) o.material = new THREE.MeshStandardMaterial({color:spec.tint, roughness:0.65, metalness:0.1}); o.castShadow = true; o.receiveShadow = true; } });
    const box = new THREE.Box3().setFromObject(g), c = box.getCenter(new THREE.Vector3());
    g.traverse(o => { const bc = o.userData && o.userData.baseCenter; if(bc){ c.x = bc[0]; c.z = bc[1]; } });   // figurine décentrée (arme tendue) : le socle suit les pieds
    const wrap = new THREE.Group(); g.position.set(-c.x, -box.min.y, -c.z); wrap.add(g); wrap.scale.setScalar(spec.scale); wrap.rotation.y = spec.rotY;
    m.group = wrap; m.height = (box.max.y - box.min.y)*spec.scale; m.state = 'ready';
  }).catch(e => { m.state = 'error'; console.warn('Modèle 3D indisponible :', name, e); if(typeof log === 'function') log(`<small>Modèle 3D « ${name} » introuvable : servez le dossier du jeu par un serveur local (http://…) et vérifiez <code>public/models/</code>. Figurine générique utilisée.</small>`); });
  return null;
}

// ---------- Figurines ----------
function figH(u){ return Math.max(1.5, u.r*4.1); }
// Dessus partagé : même terre que le tapis, à la même échelle et avec le même grain fin que le sol (relief3d.js).
// Couleur et normales sont peintes à 320 px/pouce ; le socle lui-même est sculpté (modelBaseGeometry3).
let modelBaseTopMaterial3, modelBaseStoneMaterial3;
function refreshModelBases3(){   // recopie un coin du tapis courant sur les socles
  if(!modelBaseTopMaterial3)return;const mat=battlefieldMat(),d=groundDetail(matName).data,n=DETAIL_PX,k=mat.width/BW;
  const g=modelBaseTopMaterial3.map.image.getContext('2d'),h=modelBaseTopMaterial3.normalMap.image.getContext('2d');
  g.imageSmoothingQuality='high';g.drawImage(mat,10.9*k,15.5*k,DETAIL_TILE*k,DETAIL_TILE*k,0,0,n,n);
  const im=g.getImageData(0,0,n,n),c=im.data,nm=h.createImageData(n,n),o=nm.data;
  for(let q=0;q<n*n*4;q+=4){
    const f=1+(d[q+2]-128)/127*2.2;c[q]*=f;c[q+1]*=f;c[q+2]*=f;   // creux assombris, gravillons éclaircis
    const x=(d[q]-128)/127*1.7,y=(d[q+1]-128)/127*1.7,l=127/Math.sqrt(x*x+y*y+1);o[q]=128+x*l;o[q+1]=128-y*l;o[q+2]=128+l;o[q+3]=255;   // la toile est retournée à l'envoi : pente verticale inversée
  }
  g.putImageData(im,0,0);h.putImageData(nm,0,0);modelBaseTopMaterial3.map.needsUpdate=modelBaseTopMaterial3.normalMap.needsUpdate=true;
  const lip=MATS[matName].outer.lip.split(',').map(v=>v/255);modelBaseStoneMaterial3.color.setRGB(lip[0],lip[1],lip[2]).convertSRGBToLinear().multiplyScalar(.8);
}
function modelBaseMaterials3(col){
  if(!modelBaseTopMaterial3){
    const [map,normalMap]=[0,0].map(()=>{const c=document.createElement('canvas');c.width=c.height=DETAIL_PX;const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.MirroredRepeatWrapping;t.anisotropy=8;return t;});map.encoding=THREE.sRGBEncoding;
    modelBaseTopMaterial3=new THREE.MeshStandardMaterial({map,normalMap,roughness:.92,metalness:0});
    modelBaseStoneMaterial3=new THREE.MeshStandardMaterial({roughness:.9,metalness:0,flatShading:true});refreshModelBases3();
  }
  const edge=new THREE.MeshStandardMaterial({color:col,roughness:.5});
  return [edge,modelBaseTopMaterial3];
}
// Socle sculpté : flanc biseauté à la couleur du camp, dessus bosselé (plat sous les pieds, relevé en mottes vers le bord) et quelques cailloux.
// Quatre variantes par diamètre, pour que deux socles voisins ne se ressemblent pas.
const modelBaseGeo3=new Map();
function modelBaseGeometry3(r,variant){
  const key=r.toFixed(3)+':'+variant;if(modelBaseGeo3.has(key))return modelBaseGeo3.get(key);
  const hash=(x,y)=>{const v=Math.sin(x*127.1+y*311.7+variant*74.7)*43758.5453;return v-Math.floor(v);};
  const noise=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j,u=a*a*(3-2*a),v=b*b*(3-2*b);return (hash(i,j)*(1-u)+hash(i+1,j)*u)*(1-v)+(hash(i,j+1)*(1-u)+hash(i+1,j+1)*u)*v;};
  const R0=r*1.18,R1=r*1.12,RT=R1-.03,NS=56,NR=12,pos=[],uv=[],idx=[],ox=hash(1,2)*.6,oz=hash(3,4)*.6;
  // flanc : pied, biseau, lèvre
  const prof=[[R0,0],[R0,.03],[R0,.03],[R1,.118],[R1,.118],[RT,.14]];
  for(const [pr,py] of prof)for(let s=0;s<=NS;s++){const a=s/NS*Math.PI*2;pos.push(Math.cos(a)*pr,py,Math.sin(a)*pr);uv.push(0,0);}
  for(let p=0;p<prof.length-1;p+=2)for(let s=0;s<NS;s++){const a=p*(NS+1)+s,b=a+NS+1;idx.push(a,b,a+1,a+1,b,b+1);}
  const sideCount=idx.length,top0=pos.length/3;
  // dessus : disque en anneaux, soulevé par un bruit à deux échelles
  const height=(x,z)=>{const q=Math.hypot(x,z)/RT,rim=1-Math.min(1,Math.max(0,(q-.78)/.22)),foot=.3+.7*Math.min(1,Math.max(0,(q-.1)/.5));
    return .14+rim*rim*(3-2*rim)*(.012+foot*((noise(x*6+9,z*6+4)-.5)*.07+(noise(x*17+2,z*17+7)-.5)*.03));};
  pos.push(0,height(0,0),0);uv.push(.5+ox,.5+oz);
  for(let q=1;q<=NR;q++)for(let s=0;s<NS;s++){const a=s/NS*Math.PI*2,x=Math.cos(a)*RT*q/NR,z=Math.sin(a)*RT*q/NR;pos.push(x,height(x,z),z);uv.push(x/DETAIL_TILE+.5+ox,z/DETAIL_TILE+.5+oz);}
  for(let s=0;s<NS;s++)idx.push(top0,top0+1+(s+1)%NS,top0+1+s);
  for(let q=1;q<NR;q++)for(let s=0;s<NS;s++){const a=top0+1+(q-1)*NS+s,b=top0+1+(q-1)*NS+(s+1)%NS,c=a+NS,d=b+NS;idx.push(a,b,c,b,d,c);}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(idx);
  geo.addGroup(0,sideCount,0);geo.addGroup(sideCount,idx.length-sideCount,1);geo.computeVertexNormals();
  // cailloux : petits blocs à facettes sur le pourtour, à demi enfoncés
  const sp=[],count=3+Math.floor(hash(5,6)*3+r*2);
  for(let i=0;i<count;i++){
    const a=hash(i,7)*Math.PI*2,d=RT*(.62+hash(i,8)*.3),x=Math.cos(a)*d,z=Math.sin(a)*d,sz=(.028+hash(i,9)*.04)*Math.min(1.6,.6+r),ico=new THREE.IcosahedronGeometry(1,0).toNonIndexed(),p=ico.attributes.position,m=new THREE.Matrix4();
    for(let v=0;v<p.count;v++){const f=.7+hash(Math.round(p.getX(v)*50)+i*13,Math.round(p.getY(v)*50+p.getZ(v)*20))*.55;p.setXYZ(v,p.getX(v)*f,p.getY(v)*f,p.getZ(v)*f);}
    m.compose(new THREE.Vector3(x,height(x,z)+sz*.25,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(hash(i,10)*3,hash(i,11)*6,0)),new THREE.Vector3(sz*(1+hash(i,12)*.6),sz*.7,sz));p.applyMatrix4(m);for(let v=0;v<p.count;v++)sp.push(p.getX(v),p.getY(v),p.getZ(v));
  }
  const stones=new THREE.BufferGeometry();stones.setAttribute('position',new THREE.Float32BufferAttribute(sp,3));stones.computeVertexNormals();
  const out={geo,stones};modelBaseGeo3.set(key,out);return out;
}
function makeBase3(u,col){
  const v=modelBaseGeometry3(u.r,u.id%4),base=new THREE.Mesh(v.geo,modelBaseMaterials3(col)),stones=new THREE.Mesh(v.stones,modelBaseStoneMaterial3);
  base.rotation.y=u.id*2.399;base.castShadow=stones.castShadow=true;base.receiveShadow=stones.receiveShadow=true;base.add(stones);return base;
}
function makeFigure(u){
  const g = new THREE.Group(), inner = new THREE.Group(); g.add(inner);
  const r = u.r; let H = figH(u); const col = new THREE.Color(OWNER_COL[u.side]);
  const mk = modelKey(u), mdl = mk ? loadModel3d(mk.key, mk.spec) : null;
  if(mdl){
    const base = makeBase3(u, col); g.add(base);
    const fig = mdl.group.clone(true); fig.position.y = 0.14; inner.add(fig); H = mdl.height + 0.14;
    const proxy = new THREE.Mesh(new THREE.CylinderGeometry(r*1.3, r*1.3, H*1.05, 10), new THREE.MeshBasicMaterial({visible:false})); proxy.position.y = H*0.52; proxy.userData.at = {x:u.x, y:u.y}; g.add(proxy);
    g.userData = {inner, proxy, H, r, model:true}; return g;
  }
  const dark = col.clone().multiplyScalar(0.55), mid = col.clone().multiplyScalar(0.8);
  const base = makeBase3(u, col); g.add(base);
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
// Fracture the actual 3D figure into sampled surface triangles and throw the shards outward.
function burstModel3d(u){
  if(!R3 || !u) return;
  const figure=R3.figs.get(u.id), inner=figure && figure.userData.inner;
  if(!inner) return;
  figure.updateMatrixWorld(true);
  const sources=[];let totalFaces=0;
  inner.traverse(o=>{if(!o.isMesh||!o.geometry?.attributes?.position)return;const geo=o.geometry,n=geo.index?geo.index.count:geo.attributes.position.count,faces=Math.floor(n/3);if(faces){sources.push({o,geo,faces});totalFaces+=faces;}});
  if(!totalFaces)return;
  const stride=Math.max(1,Math.ceil(totalFaces/900)),group=new THREE.Group(),pieces=[];
  let faceNo=0,seed=(u.id*9301+49297)%233280;
  const rand=()=>{seed=(seed*9301+49297)%233280;return seed/233280;};
  for(const {o,geo,faces} of sources){
    const pos=geo.attributes.position,colors=geo.attributes.color,idx=geo.index,groups=geo.groups||[];
    for(let f=0;f<faces;f++,faceNo++){
      if(faceNo%stride!==0)continue;
      const verts=[],cols=[],center=new THREE.Vector3();
      for(let j=0;j<3;j++){
        const vi=idx?idx.getX(f*3+j):f*3+j,p=new THREE.Vector3(pos.getX(vi),pos.getY(vi),pos.getZ(vi)).applyMatrix4(o.matrixWorld);
        verts.push(p.x,p.y,p.z);center.add(p);if(colors)cols.push(colors.getX(vi),colors.getY(vi),colors.getZ(vi));
      }
      center.multiplyScalar(1/3);
      for(let j=0;j<3;j++){verts[j*3]-=center.x;verts[j*3+1]-=center.y;verts[j*3+2]-=center.z;}
      const shardGeo=new THREE.BufferGeometry();shardGeo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));if(cols.length)shardGeo.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));shardGeo.computeVertexNormals();
      const grp=groups.find(gr=>f*3>=gr.start&&f*3<gr.start+gr.count),mi=grp?grp.materialIndex:0,sourceMat=Array.isArray(o.material)?o.material[mi]||o.material[0]:o.material;
      const material=sourceMat.clone();material.side=THREE.DoubleSide;material.transparent=false;
      const mesh=new THREE.Mesh(shardGeo,material);mesh.position.copy(center);mesh.castShadow=false;mesh.receiveShadow=false;group.add(mesh);
      const velocity=new THREE.Vector3(center.x-figure.position.x,Math.max(.18,center.y-figure.position.y),center.z-figure.position.z);
      if(velocity.lengthSq()<.001)velocity.set(rand()-.5,.6,rand()-.5);velocity.normalize().multiplyScalar(1.1+rand()*2.4);velocity.y+=.7+rand()*1.7;
      pieces.push({mesh,velocity,spin:new THREE.Vector3((rand()-.5)*12,(rand()-.5)*12,(rand()-.5)*12)});
    }
  }
  if(!pieces.length)return;
  const duration=900;R3.scene.add(group);R3.modelBursts=R3.modelBursts||new Map();R3.modelBursts.set(u.id,{group,pieces,started:Date.now(),duration});figure.visible=false;
}
function updateModelBursts3d(){
  if(!R3?.modelBursts?.size)return false;
  const now=Date.now();
  for(const [id,b] of R3.modelBursts){
    const t=(now-b.started)/1000,p=t*1000/b.duration;
    if(p>=1){R3.scene.remove(b.group);for(const piece of b.pieces){piece.mesh.geometry.dispose();piece.mesh.material.dispose();}R3.modelBursts.delete(id);continue;}
    for(const piece of b.pieces){piece.mesh.position.x+=piece.velocity.x/60;piece.mesh.position.z+=piece.velocity.z/60;piece.mesh.position.y+=piece.velocity.y/60-3.4*t/60;piece.mesh.rotation.x+=piece.spin.x/60;piece.mesh.rotation.y+=piece.spin.y/60;piece.mesh.rotation.z+=piece.spin.z/60;}
  }
  return R3.modelBursts.size>0;
}
// Plus de bulle-portrait au-dessus des figurines : seul un 📦 signale une figurine qui porte une caisse
// (sang, infection, bénédiction, péché, à terre : jetons posés près du socle, tabletop3d.js)
function badgeHTML(u){ return '📦'; }
const lerpAngle = (a, b, t) => { let d = ((b - a + Math.PI) % (Math.PI*2) + Math.PI*2) % (Math.PI*2) - Math.PI; return a + d*t; };

function render3d(){
  if(R3 && G) syncSamael3d();
  if(!R3 || !VIEW3D || !G) return;
  const { renderer, camera, scene } = R3, el = R3.el;
  // taille
  const W = el.clientWidth, Hh = el.clientHeight; if(!W || !Hh) return;
  const modelBurstActive=updateModelBursts3d();if(modelBurstActive)renderer.shadowMap.needsUpdate=true;
  if(W !== R3.W || Hh !== R3.H){ R3.W = W; R3.H = Hh; renderer.setSize(W, Hh, false); camera.aspect = W/Hh; camera.updateProjectionMatrix(); if(!R3.userCam) R3.needFit = true; }   // fenêtre redimensionnée : recadrage tant que l'utilisateur n'a pas touché la caméra
  if(R3.needFit){ R3.needFit = false; fit3dCamera(); }
  if(R3.worldKey !== G.terrain) build3dWorld();
  sync3dProps();
  for(const {piece,roofs} of R3.bunkerRoofs||[]){const occupied=alive().some(u=>u.placed && inRect(u.x,u.y,piece));for(const roof of roofs)roof.visible=!occupied;}
  // caméra
  const c = R3.cam;
  const now = performance.now(), dt = Math.min(0.05, ((now - (R3.lastFrame || now)) / 1000)); R3.lastFrame = now;
  if(R3.keys && R3.keys.size){   // ZQSD : avancer / reculer / glisser, vitesse proportionnelle au zoom
    const f = (R3.keys.has('KeyW') ? 1 : 0) - (R3.keys.has('KeyS') ? 1 : 0), r = (R3.keys.has('KeyD') ? 1 : 0) - (R3.keys.has('KeyA') ? 1 : 0);
    if(f || r){ const v = c.dist * 0.9 * dt, sy = Math.sin(c.yaw), cy = Math.cos(c.yaw); R3.camGoal = null; R3.userCam = true;
      c.tx = Math.max(0, Math.min(BW, c.tx + (r*cy - f*sy) * v)); c.tz = Math.max(0, Math.min(BH, c.tz + (-r*sy - f*cy) * v)); }
  }
  if(R3.camGoal){ const g = R3.camGoal; c.tx += (g.tx - c.tx)*0.1; c.tz += (g.tz - c.tz)*0.1; let done = Math.hypot(g.tx - c.tx, g.tz - c.tz) < 0.05;
    if(g.dist != null){ c.dist += (g.dist - c.dist)*0.1; c.el += (g.el - c.el)*0.1; c.yaw = lerpAngle(c.yaw, g.yaw, 0.1); done = done && Math.abs(g.dist - c.dist) < 0.2 && Math.abs(g.el - c.el) < 0.01 && Math.abs(Math.atan2(Math.sin(g.yaw - c.yaw), Math.cos(g.yaw - c.yaw))) < 0.01; }
    if(done) R3.camGoal = null; }
  camera.position.set(c.tx + c.dist*Math.sin(c.yaw)*Math.cos(c.el), c.dist*Math.sin(c.el), c.tz + c.dist*Math.cos(c.yaw)*Math.cos(c.el)); camera.lookAt(c.tx, 0, c.tz);
  // figurines
  const seen = new Set(); R3.proxies = [];
  const gD = G.deploy, gu = (G.phase === 'deploy' && gD && gD.queue.length && G.hover && !gD.queue[0].placed) ? gD.queue[0] : null;   // figurine en cours de déploiement : elle suit le curseur
  for(const u of G.units){
    const live = u === gu || (!u.dead && !u.reserve && !u.escaped && u.placed);
    const mk = live ? modelKey(u) : null; if(mk) loadModel3d(mk.key, mk.spec);
    let g = R3.figs.get(u.id);
    if(!live){ if(u.dead && typeof Tabletop3D !== 'undefined' && (g = Tabletop3D.casualty(u, g))){ seen.add(u.id); continue; }   // retirée de la table, posée à côté
      if(g) g.visible = false; continue; }
    if(!g || Math.abs(g.userData.r - u.r) > 1e-6 || (!g.userData.model && mk && MODELS[mk.key] && MODELS[mk.key].state === 'ready')){ if(g) scene.remove(g); g = makeFigure(u); R3.figs.set(u.id, g); scene.add(g); }
    seen.add(u.id); g.visible = true;
    const ux = u === gu ? G.hover.x : u.x, uy = u === gu ? G.hover.y : u.y;
    const lift = ((u.fly && !g.userData.model) ? 1.2 : 0) + (u===gu?trenchElevation(ux,uy)+groundHeight(ux,uy):elevOf(u)) + (u.hop || 0); g.position.set(ux, lift, uy);
    let yaw = g.userData.yaw ?? 0;
    if(Number.isFinite(u.facing)) yaw = u.facing;
    else { let tgt = null, bd = Infinity; for(const e of G.units){ if(e.side === u.side || e.dead || e.reserve || e.escaped) continue; const d = Math.hypot(e.x - ux, e.y - uy); if(d < bd){ bd = d; tgt = e; } }   // ennemi le plus proche (sans allouer de tableau)
      if(tgt) yaw = lerpAngle(yaw, Math.atan2(tgt.x - ux, tgt.y - uy), 0.2); }
    g.userData.yaw = yaw;
    if(typeof Tabletop3D !== 'undefined') g.position.y += Tabletop3D.pose(u, g, yaw); else g.rotation.y = yaw;   // inclinaison, chute sur le flanc, pose (tabletop3d.js)
    g.userData.proxy.userData.at = {x:ux, y:uy}; if(u !== gu) R3.proxies.push(g.userData.proxy);
  }
  syncLhpPortals3d();
  R3.cacheMeshes.forEach(m => { if(m.g.visible) R3.proxies.push(m.proxy); });
  for(const [id, g] of R3.figs) if(!seen.has(id)) g.visible = false;
  // anneaux
  const cu = G.act && G.cur && !G.cur.dead ? G.cur : null;
  R3.ring.visible = !!cu; if(cu){ R3.ring.position.set(cu.x, 0.08 + elevOf(cu), cu.y); R3.ring.scale.setScalar(cu.r*1.5); }
  const hu = G.hl != null ? G.units.find(u => u.id === G.hl && !u.dead) : null;
  R3.hl.visible = !!hu; if(hu){ const k = 0.5 + 0.5*Math.sin(Date.now()/160); R3.hl.position.set(hu.x,.1+elevOf(hu),hu.y); R3.hl.scale.setScalar(hu.r*(1.9 + k*0.5)); }
  // perf : on ne renvoie à la carte graphique ni la texture de surcouche (canvas 2D, plusieurs Mo) ni la carte d'ombres que si quelque chose a changé (+ filet de sécurité périodique)
  const fno = R3.frameNo = (R3.frameNo || 0) + 1; let usig = '';
  for(const u of G.units){ const g = R3.figs.get(u.id); usig += g && g.visible ? u.id + ':' + g.position.x.toFixed(2) + ',' + g.position.y.toFixed(2) + ',' + g.position.z.toFixed(2) + ',' + g.rotation.y.toFixed(2) + ',' + g.userData.inner.rotation.z.toFixed(2) + ';' : '-'; }
  usig += ':' + scene.children.length + ':' + (R3.trainCrates || []).reduce((s, m) => s + (m.visible ? m.position.x + m.position.z : 0), 0).toFixed(2);
  if(usig !== R3.usig || R3.shadowWorld !== R3.world || fno % 40 === 0){ R3.usig = usig; R3.shadowWorld = R3.world; renderer.shadowMap.needsUpdate = true; }
  const osig = [G.phase, G.turn, G.cur && G.cur.id, G.mode && G.mode.type, G.mode && G.mode.targets ? G.mode.targets.length : 0, G.reachCells ? G.reachCells.length : 0, G.losUnit && G.losUnit.id, G.hover ? (G.hover.x * 4 | 0) + ',' + (G.hover.y * 4 | 0) : '', G.hoverKey, G.hl, G.markerPlace ? `${G.markerPlace.side}:${G.markerPlace.n}` : '', (G.crates||[]).map(c=>`${c.id}:${c.state}:${c.x}:${c.y}`).join(';'), G.terrainPlacement ? 1 : 0, G.terrainMoving ? 1 : 0, G.terrainSelected, (G.caches || []).map(c => c.alive ? 1 : 0).join(''), (G.rollTags || []).length, G.deploy && G.deploy.queue ? G.deploy.queue.length : 0, G.waitSelect ? 1 : 0, (G.objectives || []).map(o => claimControl(o)).join(''), R3.worldKey === G.terrain ? 1 : 0, usig].join('|');
  // effets dessinés au sol : renvoyés à chaque image tant qu'ils durent, plus une fois après leur fin pour effacer la dernière (textes flottants et colonne de Samael ne sont pas sur ce calque)
  const fxLive = !!((G.fx && G.fx.some(f => f.kind && f.kind !== 'samael')) || (G.slashes && G.slashes.length));
  if(osig !== R3.osig || (G.shots && G.shots.length) || (G.lobs && G.lobs.length) || G.blastFx || fxLive || R3.fxLive || fno % 20 === 0){ R3.osig = osig; R3.tex.needsUpdate = true; }
  R3.fxLive = fxLive;
  forestFrame3();
  if(typeof Tabletop3D !== 'undefined') Tabletop3D.frame();   // jetons, gabarits, dés sur la table
  if(typeof WarCross3D !== 'undefined') WarCross3D.frame();   // grenade War-Cross : croix en vol et explosion (warcross3d.js)
  if(typeof ambienceFrame === 'function') ambienceFrame();
  if(typeof AbilityFx !== 'undefined') AbilityFx.frame3d();   // effets des capacités (abilityfx.js)
  if(!(typeof postRender === 'function' && postRender())) renderer.render(scene, camera);   // post-traitement (postfx3d.js) ou rendu direct
  // badges (portraits) et textes flottants
  const v = new THREE.Vector3(), place = (x, y, z) => { v.set(x, y, z).project(camera); return {sx:(v.x*0.5 + 0.5)*W, sy:(-v.y*0.5 + 0.5)*Hh, z:v.z}; };
  const wrapEl = R3.badges; Object.assign(wrapEl.style, {left:el.offsetLeft + 'px', top:el.offsetTop + 'px', width:W + 'px', height:Hh + 'px'});
  for(const u of G.units){
    let b = R3.badgeEls.get(u.id); const g = R3.figs.get(u.id);
    const live = g && g.visible && !u.dead && (u.carry || u.carryingCrate);
    if(!live){ if(b){ b.style.display = 'none'; b._st = null; } continue; }
    if(!b){ b = document.createElement('div'); b.className = 'b3'; wrapEl.appendChild(b); R3.badgeEls.set(u.id, b); b.innerHTML = badgeHTML(u); }
    const p = place(u.x, ((u.fly && !g.userData.model) ? 1.2 : 0) + elevOf(u) + (u.hop || 0) + g.userData.H*(u.down ? 0.45 : 1.18) + 0.3, u.y);
    if(p.z > 1){ b.style.display = 'none'; b._st = null; continue; }
    const st = [p.sx.toFixed(1), p.sy.toFixed(1), Math.round((1 - p.z)*10000)].join('|');
    if(b._st !== st){ b._st = st; b.style.display = 'block'; b.style.transform = `translate(${p.sx.toFixed(1)}px, ${p.sy.toFixed(1)}px) translate(-50%, -100%)`; b.style.zIndex = String(Math.round((1 - p.z)*10000)); }
  }
  lootersCrateBadges3d(place,wrapEl);
  // jets de l'attaque sous la figurine ciblée
  { const tags = G.rollTags || [], tl = new Set(tags); R3.tagEls = R3.tagEls || new Map();
    for(const [t, e] of R3.tagEls) if(!tl.has(t)){ e.remove(); R3.tagEls.delete(t); }
    for(const tag of tags){
      const u = G.units.find(x => x.id === tag.uid), age = (Date.now() - tag.t0)/1000; let e = R3.tagEls.get(tag);
      if(!u || age > 6 || !R3.figs.get(u.id)){ if(e) e.style.display = 'none'; continue; }
      if(!e){ e = document.createElement('div'); e.className = 'rt3'; wrapEl.appendChild(e); R3.tagEls.set(tag, e); }
      if(e._rev !== tag.rev){ e._rev = tag.rev; e.innerHTML = tag.lines.map(l => `<div class="${l.cls}">${l.txt}</div>`).join(''); }
      const p = place(u.x, 0.05, u.y + u.r*0.9); if(p.z > 1){ e.style.display = 'none'; continue; }
      e.style.display = 'block'; e.style.opacity = String(age > 5 ? 6 - age : 1); e.style.transform = `translate(${p.sx.toFixed(1)}px, ${(p.sy + 4).toFixed(1)}px) translate(-50%, 0)`; e.style.zIndex = '19000';
    } }
  (R3.trainDoors || []).forEach(({mesh, door}) => { const c = door.open ? 0x5fd35f : 0xe05555; mesh.material.color.set(c); mesh.material.emissive.set(c).multiplyScalar(0.35); });   // portes : rouge = verrouillée, vert = ouverte
  const live = new Set(G.fx);
  for(const [f, e] of R3.fxEls) if(!live.has(f)){ e.remove(); R3.fxEls.delete(f); }
  for(const f of G.fx){
    let e = R3.fxEls.get(f); if(!e){ e = document.createElement('div'); e.className = 'fx3'; e.textContent = f.text; e.style.color = f.col; wrapEl.appendChild(e); R3.fxEls.set(f, e); }
    const p = place(f.x, 2.4 + f.t*2.2 + (f.dy ? -f.dy*0.8 : 0), f.y);
    if(p.z > 1){ e.style.display = 'none'; continue; }
    e.style.display = 'block'; e.style.opacity = String(Math.min(1, 2*(1 - f.t))); e.style.transform = `translate(${p.sx.toFixed(1)}px, ${p.sy.toFixed(1)}px) translate(-50%, -100%)`; e.style.zIndex = '20000';
  }
}

// Colonne volumétrique : montée douce, cœur blanc et halo doré, puis extinction.
function syncSamael3d(){
  R3.samael = R3.samael || new Map();
  const live = new Set((G.fx || []).filter(f=>f.kind==='samael'));
  for(const [f,g] of R3.samael) if(!live.has(f)){
    R3.scene.remove(g);g.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose();});R3.samael.delete(f);
  }
  for(const f of live){
    let g=R3.samael.get(f);
    if(!g){
      g=new THREE.Group();
      for(const [radius,color,alpha] of [[1.5,0xffce77,.12],[1,0xffe5a4,.23],[.4,0xffffed,.6]]){
        const m=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,1,32,1,true),new THREE.MeshBasicMaterial({color,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}));
        m.position.y=.5;m.userData.alpha=alpha;g.add(m);
      }
      const halo=new THREE.Mesh(new THREE.CircleGeometry(2,48),new THREE.MeshBasicMaterial({color:0xffdf99,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));halo.rotation.x=-Math.PI/2;halo.position.y=.04;halo.userData.alpha=.35;g.add(halo);
      R3.scene.add(g);R3.samael.set(f,g);
    }
    const t=Math.max(0,Math.min(1,(Date.now()-f.started)/f.duration)),p=Math.min(1,t/.4),rise=p*p*(3-2*p),fade=Math.min(1,(1-t)/.3);
    g.position.set(f.x,0,f.y);
    g.children.forEach((m,i)=>{
      m.material.opacity=m.userData.alpha*rise*fade;
      if(i<3){m.scale.set(f.r*(.3+.7*rise),18*rise,f.r*(.3+.7*rise));m.position.y=9*rise;}
      else m.scale.setScalar(f.r*(.5+.5*rise));
    });
  }
}

function makeLhpPortal3d(){
  const g=new THREE.Group(),add=(mesh,alpha)=>{mesh.userData.baseOpacity=alpha;g.add(mesh);return mesh;};
  const core=add(new THREE.Mesh(new THREE.CircleGeometry(.53,48),new THREE.MeshBasicMaterial({color:0x16051f,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide})),.9);
  const ring=add(new THREE.Mesh(new THREE.TorusGeometry(.56,.09,10,56),new THREE.MeshBasicMaterial({color:0xb12bbd,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending})),.86);
  const inner=add(new THREE.Mesh(new THREE.TorusGeometry(.42,.025,8,48),new THREE.MeshBasicMaterial({color:0xff83dc,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending})),.72);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,rad=.57+.035*Math.sin(i*2.7),size=.07+(i%3)*.018;
    const lump=add(new THREE.Mesh(new THREE.SphereGeometry(1,10,8),new THREE.MeshStandardMaterial({color:i%2?0x812184:0xc447a9,emissive:0x3e0d48,roughness:.38,transparent:true,opacity:0})),.92);
    lump.position.set(Math.cos(a)*rad,Math.sin(a)*rad,0.025);lump.scale.set(size,size*(1.2+(i%2)*.4),size*.7);
  }
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3,pts=[new THREE.Vector3(Math.cos(a)*.45,Math.sin(a)*.45,.035),new THREE.Vector3(Math.cos(a+.18)*.65,Math.sin(a+.18)*.65,.04),new THREE.Vector3(Math.cos(a-.1)*(.7+(i%2)*.1),Math.sin(a-.1)*(.7+(i%2)*.1),.02)];
    const curve=new THREE.CatmullRomCurve3(pts),vein=add(new THREE.Mesh(new THREE.TubeGeometry(curve,10,.018,5,false),new THREE.MeshBasicMaterial({color:0xf06cd4,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending})),.65);
    vein.userData.vein=true;
  }
  core.userData.core=true;ring.userData.ring=true;inner.userData.innerRing=true;
  return g;
}
function syncLhpPortals3d(){
  R3.lhpPortals=R3.lhpPortals||new Map();
  const f=G.lhpFx,live=f?[f]:[];
  for(const [key,entry] of R3.lhpPortals)if(!live.includes(key)){entry.groups.forEach(g=>{R3.scene.remove(g);g.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose();});});R3.lhpPortals.delete(key);}
  for(const fx of live){
    let entry=R3.lhpPortals.get(fx);
    if(!entry){const groups=[makeLhpPortal3d(),makeLhpPortal3d()];groups.forEach(g=>R3.scene.add(g));entry={groups};R3.lhpPortals.set(fx,entry);}
    const unit=G.units.find(u=>u.id===fx.uid),fig=unit&&R3.figs.get(unit.id),t=lhpPhaseProgress(fx);
    if(fig){let size=1,sink=0;if(fx.phase==='entering'){size=1-t;sink=t*fig.userData.H*.42;}else if(fx.phase==='emerging'){size=t;sink=(1-t)*fig.userData.H*.25;}fig.scale.setScalar(Math.max(.01,size));fig.position.y-=sink;}
    [fx.from,fx.to].forEach((p,i)=>{
      const g=entry.groups[i],unitHeight=fig?.userData.H||2,baseX=Math.max(.8,(unit?.r||.5)*1.7),baseY=Math.max(1.2,unitHeight*.62),fade=fx.phase==='closing'?1-t:1,open=fx.phase==='opening'?(i===0?t:0):fx.phase==='entering'?(i===0?1:t):1;
      g.position.set(p.x,elevOf(p)+baseY*.78,p.y);g.rotation.y=R3.cam.yaw;g.scale.set(baseX*Math.max(.02,open),baseY*Math.max(.02,open),1);g.rotation.z=Math.sin(Date.now()/190+i)*.035;
      g.traverse(o=>{if(!o.material)return;const pulse=.88+.12*Math.sin(Date.now()/110+(o.position.x+o.position.y)*4),factor=o.userData.core ? .9 : o.userData.ring ? pulse : o.userData.innerRing ? .65+.35*pulse : 1;o.material.opacity=o.userData.baseOpacity*fade*factor;if(o.userData.vein)o.rotation.z=Date.now()/1600;});
    });
  }
  if(!f)for(const g of R3.figs.values())g.scale.setScalar(1);
}

// Recentre la caméra sur un modèle (activation d'un ennemi)
// Cadre le tireur et la cible dans la même vue : angle perpendiculaire à la ligne de tir, distance adaptée
function focusBoth(a, b){
  if(!R3 || !VIEW3D || !a || !b) return;
  const dx = b.x - a.x, dz = b.y - a.y, len = Math.max(1, Math.hypot(dx, dz)), cam = R3.cam;
  const cand = [[-dz/len, dx/len], [dz/len, -dx/len]].map(([px, pz]) => Math.atan2(px, pz));
  const diff = y => Math.abs(Math.atan2(Math.sin(y - cam.yaw), Math.cos(y - cam.yaw)));
  const yaw = diff(cand[0]) <= diff(cand[1]) ? cand[0] : cand[1];
  const el = 0.8, asp = (R3.W && R3.H) ? R3.W/R3.H : 1.6, half = len/2 + 5;
  const dist = Math.max(20, Math.min(95, half/(Math.tan(21*Math.PI/180)*asp*0.85)));
  R3.camGoal = {tx:(a.x + b.x)/2, tz:(a.y + b.y)/2, dist, yaw, el};
}
function focusCamera(u){ if(R3 && VIEW3D && u) R3.camGoal = {tx:Math.max(0, Math.min(BW, u.x)), tz:Math.max(0, Math.min(BH, u.y))}; }
window.addEventListener('DOMContentLoaded', () => { if(VIEW3D) init3d(); else setView(false); });
