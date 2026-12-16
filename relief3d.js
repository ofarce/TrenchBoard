'use strict';
// ===== Relief du tapis en 3D : sol irrégulier et éléments peints montés en volume =====
// Purement visuel : les règles (hauteur de Pride, lignes de vue…) ignorent ce relief.
// L'altitude vient de la toile « elev » du tapis (mats.js) ; elle retombe à 0 sous et autour des décors, des tranchées et au bord du plateau,
// pour que bâtiments, remblais et parois de tranchée restent posés à plat.
const RELIEF_STEP = 1 / 8;   // maille du sol, en pouces
const RELIEF_BED = .4;   // creux le plus profond du sol : la table, le paysage et le socle du plateau sont abaissés d'autant pour ne pas le recouvrir
let reliefState = null;

function reliefBuild(){
  const mat = battlefieldMat(), src = mat.elev;
  if(!mat.elevData){ const n = src.width; mat.elevData = {n, d:src.getContext('2d').getImageData(0, 0, n, n).data}; }
  reliefState = {mat, rects:G.terrain.map(t => ({x:t.x, y:t.y, w:t.w, h:t.h})), craters:G.terrain.filter(t => t.k === 'crater').map(t => ({x:t.x + t.w/2, y:t.y + t.h/2, r:Math.min(t.w, t.h)/2}))};
}
// Altitude brute du tapis (pouces), interpolée entre les pixels de la toile d'altitude
function reliefRaw(x, y){
  const {n, d} = reliefState.mat.elevData, fx = Math.max(0, Math.min(n - 1.001, x / BW * n - .5)), fy = Math.max(0, Math.min(n - 1.001, y / BH * n - .5));
  const i = fx | 0, j = fy | 0, a = fx - i, b = fy - j, k = (j * n + i) * 4, v = d[k] * (1 - a) * (1 - b) + d[k + 4] * a * (1 - b) + d[k + n * 4] * (1 - a) * b + d[k + n * 4 + 4] * a * b;
  return Math.max(-RELIEF_BED + .02, (v - 128) / 256);
}
// 1 en terrain libre, 0 sous un décor et au bord de la table, en fondu sur un pouce
function reliefMask(x, y){
  let m = Math.min(1, Math.max(0, Math.min(x, BW - x, y, BH - y) - .2) / 1.2);
  for(const t of reliefState.rects){ if(m <= 0) break; const dx = Math.max(t.x - x, 0, x - t.x - t.w), dy = Math.max(t.y - y, 0, y - t.y - t.h); if(dx < 1.25 && dy < 1.25) m = Math.min(m, Math.max(0, Math.hypot(dx, dy) - .15) / 1.1); }
  m = Math.min(1, m); return m * m * (3 - 2 * m);
}
// Hauteur du sol peint sous un point du plateau (0 tant que la vue 3D n'a pas construit son relief)
function groundHeight(x, y){
  if(!reliefState) return 0; const m = reliefMask(x, y); return (m ? reliefRaw(x, y) * m : 0) + reliefCrater(x, y);
}
// Cuvette des cratères : le sol se creuse vraiment sous la lèvre de terre (les figurines y descendent)
function reliefCrater(x, y){
  let h = 0;
  for(const c of reliefState.craters){ const d = Math.hypot(x - c.x, y - c.y) / (c.r * .47); if(d < 1) h -= (typeof craterBowlDepth === 'function' ? craterBowlDepth(c.r) : .2) * Math.pow(1 - d * d, 1.5); }
  return h;
}
// Grille du sol : maille régulière, plus les lignes du réseau de tranchées pour que le bord du sol tombe pile sur les parois
function reliefLines(len, extra){
  const ex = extra.filter(e => e > 0 && e < len), v = [];
  for(let i = 0, n = Math.ceil(len / RELIEF_STEP); i <= n; i++){ const x = Math.min(len, i * RELIEF_STEP); if(!ex.some(e => Math.abs(e - x) < .02)) v.push(x); }
  return [...new Set(v.concat(ex))].sort((a, b) => a - b);
}
function reliefGrid(skipTrench, lift){
  const topo = skipTrench && typeof trenchTopology === 'function' ? trenchTopology() : null, hasT = !!(topo && topo.rects.length);
  const xs = reliefLines(BW, hasT ? topo.xs : []), zs = reliefLines(BH, hasT ? topo.ys : []), nx = xs.length, nz = zs.length;
  const pos = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2), idx = [];
  for(let j = 0, k = 0; j < nz; j++) for(let i = 0; i < nx; i++, k++){ const x = xs[i], z = zs[j]; pos[k * 3] = x; pos[k * 3 + 1] = groundHeight(x, z) + lift; pos[k * 3 + 2] = z; uv[k * 2] = x / BW; uv[k * 2 + 1] = 1 - z / BH; }
  for(let j = 0; j < nz - 1; j++) for(let i = 0; i < nx - 1; i++){
    if(hasT && trenchElevation((xs[i] + xs[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2) < 0) continue;   // fond de tranchée : maillé à part (trenches3d.js)
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const reliefGroundGeometry = () => reliefGrid(true, 0);
// Calque 2D (zones, portées, règles) drapé sur le relief, juste au-dessus du sol
function reliefDrapeOverlay(){
  if(!R3 || !R3.overlay) return; R3.overlay.geometry.dispose(); R3.overlay.geometry = reliefGrid(false, 0); R3.overlay.position.set(0, .04, 0);
}
// Point du sol sous un rayon de la caméra : plan moyen puis quelques corrections par la hauteur locale
function reliefPick(ray){
  const pt = new THREE.Vector3(), pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  if(!ray.intersectPlane(pl, pt)) return null;
  for(let i = 0; i < 4 && reliefState; i++){ pl.constant = -groundHeight(pt.x, pt.z); if(!ray.intersectPlane(pl, pt)) break; }
  return pt;
}

// ---------- Éléments du tapis en volume ----------
function reliefProps3d(w, groundMat){
  const props = reliefState.mat.props || []; if(!props.length) return;
  const gain = MATS[matName].gain, col = new THREE.Color(), O = new THREE.Object3D();
  const tint = c => (typeof c === 'string' ? col.set(c) : col.setRGB(c[0] / 255, c[1] / 255, c[2] / 255)).convertSRGBToLinear().multiplyScalar(gain);
  const hidden = (x, y) => x < .1 || y < .1 || x > BW - .1 || y > BH - .1 || reliefState.rects.some(t => x > t.x - .08 && x < t.x + t.w + .08 && y > t.y - .08 && y < t.y + t.h + .08);
  const by = {}; for(const p of props){ const x = p.x ?? p.x0, y = p.y ?? p.y0; if(!hidden(x, y)) (by[p.k] = by[p.k] || []).push(p); }
  const mat = (o) => new THREE.MeshStandardMaterial(Object.assign({color:0xffffff, roughness:.9, metalness:0}, o));
  const inst = (geo, material, list, fill, shadow, color) => {
    if(!list || !list.length) return; const m = new THREE.InstancedMesh(geo, material, list.length);
    list.forEach((p, i) => { O.position.set(0, 0, 0); O.rotation.set(0, 0, 0, 'YXZ'); O.scale.set(1, 1, 1); fill(p, O); O.updateMatrix(); m.setMatrixAt(i, O.matrix); m.setColorAt(i, tint(color ? color(p) : p.c)); });
    m.instanceMatrix.needsUpdate = true; if(m.instanceColor) m.instanceColor.needsUpdate = true;
    m.castShadow = shadow; m.receiveShadow = true; m.name = 'mat-props'; w.add(m); return m;
  };
  // pierres : trois galets à facettes, aplatis et tournés au hasard
  const pebble = seed => {
    const g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position, off = new Map();
    for(let i = 0; i < p.count; i++){ const key = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`; if(!off.has(key)){ const v = Math.sin((off.size + 1) * 91.7 + seed * 37.1) * 43758.5; off.set(key, .72 + (v - Math.floor(v)) * .5); } const k = off.get(key); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
    g.computeVertexNormals(); return g;
  };
  const stoneMat = mat({roughness:.93, flatShading:true});
  const stones = by.stone || [];
  for(let v = 0; v < 3; v++) inst(pebble(v), stoneMat, stones.filter(p => (p.s * 3 | 0) === v), (p, o) => {
    const r = p.r; o.position.set(p.x, groundHeight(p.x, p.y) + r * .12, p.y); o.scale.set(r, r * (.42 + p.s * .3), r * .85); o.rotation.set(p.s * .5 - .25, p.s * 40, 0, 'YXZ');
  }, true);
  // planches et caillebotis
  inst(new THREE.BoxGeometry(1, 1, 1), mat({roughness:.88}), by.plank, (p, o) => {
    const t = Math.sin(p.x * 7.1 + p.y * 3.3) * .05; o.position.set(p.x, groundHeight(p.x, p.y) + .022, p.y); o.scale.set(p.l, .045, p.w); o.rotation.set(0, -p.a, t, 'YXZ');
  }, true);
  // branches, racines et os : segments couchés qui suivent la pente
  const rodGeo = new THREE.CylinderGeometry(1, 1, 1, 6).rotateZ(Math.PI / 2);
  const rod = (p, o) => {
    const dx = p.x1 - p.x0, dz = p.y1 - p.y0, len = Math.hypot(dx, dz) || .01, h0 = groundHeight(p.x0, p.y0), h1 = groundHeight(p.x1, p.y1), r = p.w / 2;
    o.position.set((p.x0 + p.x1) / 2, (h0 + h1) / 2 + r * .75, (p.y0 + p.y1) / 2); o.scale.set(len + r, r, r * .9); o.rotation.set(0, -Math.atan2(dz, dx), Math.atan2(h1 - h0, len), 'YXZ');
  };
  inst(rodGeo, mat({roughness:.9}), by.rod, rod, true);
  const knobGeo = new THREE.SphereGeometry(1, 7, 5), bone = mat({roughness:.7});
  const ends = (by.rod || []).filter(p => p.knob).flatMap(p => [{x:p.x0, y:p.y0, r:p.w * .85, c:p.c}, {x:p.x1, y:p.y1, r:p.w * .85, c:p.c}]);
  inst(knobGeo, bone, ends, (p, o) => { o.position.set(p.x, groundHeight(p.x, p.y) + p.r * .7, p.y); o.scale.setScalar(p.r); }, true);
  inst(knobGeo, bone, by.skull, (p, o) => { o.position.set(p.x, groundHeight(p.x, p.y) + p.r * .55, p.y); o.scale.set(p.r, p.r * .85, p.r * 1.15); }, true, () => [221, 215, 189]);
  // brins d'herbe et touffes gelées : lames fines qui se dressent en s'inclinant vers leur pointe peinte
  const bladeGeo = new THREE.BufferGeometry(); bladeGeo.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .32, .55, .06, -.5, 0, 0, .32, .55, .06, .1, 1, .22], 3)); bladeGeo.computeVertexNormals();   // lame pliée qui se recourbe vers sa pointe
  inst(bladeGeo, mat({roughness:.8, side:THREE.DoubleSide}), by.blade, (p, o) => {
    o.position.set(p.x, groundHeight(p.x, p.y) - .01, p.y); o.scale.set(p.w, p.l, 1); o.rotation.set(p.lean, Math.PI / 2 - p.a, 0, 'YXZ');
  }, false);
  // fleurs et champignons pâles
  inst(new THREE.SphereGeometry(1, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), mat({roughness:.6}), by.bloom, (p, o) => {
    o.position.set(p.x, groundHeight(p.x, p.y) + p.r * .25, p.y); o.scale.set(p.r, p.r * .7, p.r);
  }, false);
  // papiers abandonnés
  inst(new THREE.BoxGeometry(1, 1, 1), mat({roughness:.95}), by.paper, (p, o) => {
    const c = Math.cos(p.a), s = Math.sin(p.a), x = p.x0 + c * p.w / 2 - s * p.h / 2, y = p.y0 + s * p.w / 2 + c * p.h / 2;
    o.position.set(x, groundHeight(x, y) + .008, y); o.scale.set(p.w, .006, p.h); o.rotation.set(0, -p.a, 0, 'YXZ');
  }, false);
  // plaques d'égout en fonte
  inst(new THREE.CylinderGeometry(1, 1, 1, 28), mat({roughness:.45, metalness:.6}), by.grate, (p, o) => {
    o.position.set(p.x, groundHeight(p.x, p.y) + .012, p.y); o.scale.set(p.r, .03, p.r);
  }, true, () => [44, 45, 48]);
  // dalles de béton éclatées : la forme peinte, extrudée, avec la peinture du tapis sur le dessus
  const slabMat = groundMat ? new THREE.MeshStandardMaterial({map:groundMat.map, bumpMap:groundMat.bumpMap, bumpScale:groundMat.bumpScale, color:groundMat.color.clone(), roughness:.95, metalness:0}) : mat({roughness:.95});
  for(const p of by.slab || []){
    const pts = p.pts, n = pts.length, sh = new THREE.Shape(), mid = (a, b) => [(a[0] + b[0]) / 2 - p.x, (a[1] + b[1]) / 2 - p.y];
    sh.moveTo(...mid(pts[n - 1], pts[0])); for(let i = 0; i < n; i++) sh.quadraticCurveTo(pts[i][0] - p.x, pts[i][1] - p.y, ...mid(pts[i], pts[(i + 1) % n]));
    const geo = new THREE.ExtrudeGeometry(sh, {depth:.16, bevelEnabled:true, bevelThickness:.02, bevelSize:.03, bevelSegments:1, curveSegments:6}).rotateX(Math.PI / 2);
    const pa = geo.attributes.position, uv = geo.attributes.uv; for(let i = 0; i < pa.count; i++) uv.setXY(i, (pa.getX(i) + p.x) / BW, 1 - (pa.getZ(i) + p.y) / BH);   // béton peint du tapis, vu d'en haut
    const gh = pts.reduce((a, q) => Math.min(a, groundHeight(q[0], q[1])), groundHeight(p.x, p.y)), m = new THREE.Mesh(geo, slabMat); m.position.set(p.x, gh + .045, p.y);   // calée sur le point le plus bas : aucun bord ne flotte m.castShadow = m.receiveShadow = true; w.add(m);
  }
  // fil de fer barbelé : spirale en hélice au-dessus du sol
  const wireMat = mat({color:tint([58, 50, 46]).getHex(), roughness:.5, metalness:.7});
  for(const p of by.wire || []){
    const pts = p.pts.filter(q => !hidden(q[0], q[1])); if(pts.length < 4) continue;
    const curve = new THREE.CatmullRomCurve3(pts.map(q => new THREE.Vector3(q[0], groundHeight(q[0], q[1]) + .03 + q[2] * .36, q[1])));
    const m = new THREE.Mesh(new THREE.TubeGeometry(curve, pts.length * 3, .014, 4), wireMat); m.castShadow = true; w.add(m);
  }
}
