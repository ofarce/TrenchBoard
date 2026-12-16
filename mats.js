'use strict';
// ===== Tapis de jeu : quatre surfaces peintes par le code (Wasteland, Herbe, Urbain, Glace) =====
// Chaque tapis produit trois toiles alignées : couleur, relief (bump) et rugosité (0 = miroir d'eau, 255 = mat),
// plus une toile d'altitude du sol (gris 128 = 0, 1 niveau = 1/256″) et la liste des éléments à monter en volume en 3D (relief3d.js).
// Purement visuel : aucune règle n'en dépend. Toutes les coordonnées de peinture sont en pouces.
const MAT_HI = 4096, MAT_LO = 2048, MAT_PX = 2048, MAT_EL = 1024;   // pixels : couleur, relief et rugosité, champs calculés pixel par pixel (lissés à l'agrandissement), altitude
// gain : exposition du sol en 3D, pour que les tapis clairs ne soient pas brûlés par l'éclairage
const MATS = {
  wasteland:{label:'Wasteland', gain:.86, paint:matWasteland, outer:{base:'#4b3826', dark:'36,24,14', light:'132,102,66', lip:'150,118,78'}},
  herbe:{label:'Herbe', gain:.72, paint:matHerbe, outer:{base:'#3a3a26', dark:'24,28,14', light:'70,104,34', lip:'104,100,66'}},
  urbain:{label:'Urbain', gain:.74, paint:matUrbain, outer:{base:'#45454a', dark:'26,26,28', light:'112,112,114', lip:'132,130,126'}},
  glace:{label:'Glace', gain:.5, paint:matGlace, outer:{base:'#a9b4ba', dark:'96,116,130', light:'222,230,234', lip:'228,234,238'}}
};
let matName = 'wasteland'; try { const saved = localStorage.getItem('tc_mat'); if(Object.hasOwn(MATS, saved)) matName = saved; } catch(e) {}
let battlefieldMatCache = null;

// Tapis courant, calculé une seule fois par type et par taille de plateau.
function battlefieldMat(){
  const key = matName + BW + 'x' + BH; if(battlefieldMatCache && battlefieldMatCache.key === key) return battlefieldMatCache;
  const K = matKit(); MATS[matName].paint(K); K.grit();
  K.c.relief = K.relief; K.c.rough = K.rough; K.c.elev = K.elev; K.c.props = K.props; K.c.key = key;
  return battlefieldMatCache = K.c;
}
function setMat(name){
  if(!Object.hasOwn(MATS, name)) return; matName = name;
  try { localStorage.setItem('tc_mat', name); } catch(e) {}
  const sel = document.getElementById('matsel'); if(sel) sel.value = name;
  if(typeof G === 'undefined' || !G) return;
  G.layer = null;
  if(typeof R3 !== 'undefined' && R3){ R3.worldKey = null; if(typeof refreshModelBases3 === 'function') refreshModelBases3(); }   // le monde 3D se reconstruit à la prochaine image
  if(typeof draw === 'function' && G.terrain) draw();
}
// Rugosité propre à la partie : les décors posés recouvrent les flaques du tapis.
function matRoughness(){
  const src = battlefieldMat().rough, c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
  const g = c.getContext('2d'), k = c.width / BW; g.drawImage(src, 0, 0); g.fillStyle = 'rgb(212,212,212)';
  for(const t of G.terrain) g.fillRect(t.x * k, t.y * k, t.w * k, t.h * k);
  return c;
}

// ---------- Boîte à outils de peinture ----------
function matKit(){
  const W = BW, H = BH, random = mulberry(17491), R = (a, b) => a + random() * (b - a), pick = a => a[random() * a.length | 0];
  const canvas = n => { const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); x.scale(n / W, n / H); x.lineCap = x.lineJoin = 'round'; return [c, x]; };
  const [c, g] = canvas(MAT_HI), [relief, h] = canvas(MAT_LO), [rough, r] = canvas(MAT_LO), [elev, e] = canvas(MAT_EL);
  e.fillStyle = 'rgb(128,128,128)'; e.fillRect(0, 0, W, H);
  const props = [], prop = o => { props.push(o); return o; };
  const hash = (x, y) => { const v = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return v - Math.floor(v); };   // tirage fixe hors de la suite aléatoire : le dessin du tapis ne change pas   // éléments peints à monter en volume dans la vue 3D
  const table = Float32Array.from({length:65536}, random), at = (i, j) => table[((j & 255) << 8) | (i & 255)];
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v; };
  const fbm = (x, y, o = 4) => { let s = 0, a = .5, n = 0; for(let i = 0; i < o; i++){ s += a * noise(x, y); n += a; a *= .5; x = x * 2.03 + 17.3; y = y * 2.03 + 9.1; } return s / n; };
  // Cellules de Worley : écart entre les deux germes les plus proches (0 sur une fissure) et tirage propre à la cellule
  const cell = {edge:0, id:0};
  const worley = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let a = 9, b = 9, id = 0; for(let v = j - 1; v <= j + 1; v++) for(let u = i - 1; u <= i + 1; u++){ const dx = u + at(u, v) - x, dy = v + at(u + 91, v + 47) - y, d = dx * dx + dy * dy; if(d < a){ b = a; a = d; id = at(u + 13, v + 151); } else if(d < b) b = d; } cell.edge = Math.sqrt(b) - Math.sqrt(a); cell.id = id; return cell; };
  // Calcul par pixel : fn(x, y, o) remplit o = [r, v, b, opacité 0–1, relief, rugosité, altitude]
  // elevOp : mode de fusion de l'altitude (« darken » : une flaque ne creuse que ce qui dépasse son niveau d'eau)
  const layer = (fn, elevOp) => {
    const n = MAT_PX, cs = [0, 1, 2, 3].map(() => { const q = document.createElement('canvas'); q.width = q.height = n; return q; }), xs = cs.map(q => q.getContext('2d')), im = xs.map(q => q.createImageData(n, n)), o = [0, 0, 0, 1, 128, 205, 128];
    const [A, B, C, D] = im.map(q => q.data);
    for(let y = 0, k = 0; y < n; y++) for(let x = 0; x < n; x++, k += 4){
      o[3] = 1; o[4] = 128; o[5] = 205; o[6] = 128; fn((x + .5) / n * W, (y + .5) / n * H, o); const al = o[3] * 255;
      A[k] = o[0]; A[k + 1] = o[1]; A[k + 2] = o[2]; B[k] = B[k + 1] = B[k + 2] = o[4]; C[k] = C[k + 1] = C[k + 2] = o[5]; D[k] = D[k + 1] = D[k + 2] = o[6]; A[k + 3] = B[k + 3] = C[k + 3] = D[k + 3] = al;
    }
    xs.forEach((q, i) => q.putImageData(im[i], 0, 0)); [g, h, r, e].forEach((q, i) => { q.imageSmoothingQuality = 'high'; if(i === 3 && elevOp) q.globalCompositeOperation = elevOp; q.drawImage(cs[i], 0, 0, W, H); q.globalCompositeOperation = 'source-over'; });
  };
  // Altitude relative : bosse (dh > 0) ou creux (dh < 0) en pouces, en cloche douce jusqu'au rayon rad
  const swell = (x, y, rad, dh) => {
    const v = Math.min(255, Math.abs(dh) * 256), s = e.createRadialGradient(x, y, 0, x, y, rad); s.addColorStop(0, grey(v)); s.addColorStop(.45, grey(v * .8)); s.addColorStop(1, grey(0));
    e.save(); e.globalCompositeOperation = dh > 0 ? 'lighter' : 'difference'; e.fillStyle = s; e.fillRect(x - rad, y - rad, rad * 2, rad * 2); e.restore();
  };
  const grey = v => `rgb(${v | 0},${v | 0},${v | 0})`;
  const blob = (x, y, rad, j = .25, n = 12, sx = 1, rot = 0) => {
    const P = []; for(let i = 0; i < n; i++){ const a = i / n * 6.2832, q = rad * R(1 - j, 1 + j), u = Math.cos(a) * q * sx, v = Math.sin(a) * q; P.push([x + u * Math.cos(rot) - v * Math.sin(rot), y + u * Math.sin(rot) + v * Math.cos(rot)]); }
    const p = new Path2D(), m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; p.moveTo(...m(P[n - 1], P[0])); for(let i = 0; i < n; i++) p.quadraticCurveTo(...P[i], ...m(P[i], P[(i + 1) % n])); p.closePath(); p.pts = P; return p;
  };
  const glow = (q, x, y, rad, col, a) => { const s = q.createRadialGradient(x, y, 0, x, y, rad); s.addColorStop(0, `rgba(${col},${a})`); s.addColorStop(1, `rgba(${col},0)`); q.fillStyle = s; q.fillRect(x - rad, y - rad, rad * 2, rad * 2); };
  const stone = (x, y, rad, col) => {   // galet à facettes : ombre portée, masse, arête éclairée
    const n = 5 + (random() * 3 | 0), P = Array.from({length:n}, (_, i) => { const a = i / n * 6.2832 + R(-.25, .25), q = rad * R(.75, 1.1); return [Math.cos(a) * q, Math.sin(a) * q * .85]; });
    const poly = (q, dx, dy, s, f) => { q.fillStyle = f; q.beginPath(); P.forEach((p, i) => q[i ? 'lineTo' : 'moveTo'](x + dx + p[0] * s, y + dy + p[1] * s)); q.closePath(); q.fill(); };
    poly(g, rad * .3, rad * .38, 1.1, 'rgba(8,7,6,.45)'); poly(g, 0, 0, 1, `rgb(${col.map(v => v * .72 | 0)})`); poly(g, -rad * .12, -rad * .14, .72, `rgb(${col})`); poly(g, -rad * .24, -rad * .28, .32, `rgb(${col.map(v => Math.min(255, v * 1.22) | 0)})`);
    poly(h, 0, 0, 1, grey(176)); poly(r, 0, 0, 1, grey(215)); prop({k:'stone', x, y, r:rad, c:col.map(v => Math.min(255, v) | 0), s:hash(x, y)});
  };
  const plank = (x, y, len, w, a, col) => {
    for(const q of [g, h, r]){ q.save(); q.translate(x, y); q.rotate(a); }
    g.fillStyle = 'rgba(8,6,4,.5)'; g.fillRect(-len / 2 + .04, -w / 2 + .06, len, w); g.fillStyle = `rgb(${col})`; g.fillRect(-len / 2, -w / 2, len, w);
    for(let i = 0; i < 5; i++){ g.fillStyle = i % 2 ? 'rgba(20,12,6,.4)' : 'rgba(255,226,176,.2)'; g.fillRect(-len / 2, R(-w / 2, w / 2 - .02), len, .018); }
    h.fillStyle = grey(178); h.fillRect(-len / 2, -w / 2, len, w); r.fillStyle = grey(215); r.fillRect(-len / 2, -w / 2, len, w); for(const q of [g, h, r]) q.restore();
    prop({k:'plank', x, y, l:len, w, a, c:col.split(',').map(Number)});
  };
  const branch = (x, y, a, len, w, depth, col) => {
    const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len, mx = (x + ex) / 2 + R(-.18, .18) * len, my = (y + ey) / 2 + R(-.18, .18) * len;
    const line = (q, dx, dy, lw, s) => { q.strokeStyle = s; q.lineWidth = lw; q.beginPath(); q.moveTo(x + dx, y + dy); q.quadraticCurveTo(mx + dx, my + dy, ex + dx, ey + dy); q.stroke(); };
    line(g, .04, .06, w * 1.1, 'rgba(6,8,3,.5)'); line(g, 0, 0, w, `rgb(${col})`); line(g, -w * .2, -w * .2, w * .28, 'rgba(230,200,150,.28)'); line(h, 0, 0, w, grey(170)); line(r, 0, 0, w, grey(210));
    const c3 = col.split(',').map(Number); prop({k:'rod', x0:x, y0:y, x1:mx, y1:my, w, c:c3}); prop({k:'rod', x0:mx, y0:my, x1:ex, y1:ey, w:w * .85, c:c3});
    if(depth) for(let i = 0; i < 2; i++) branch(ex, ey, a + R(.25, .8) * (i ? 1 : -1), len * R(.55, .8), w * .62, depth - 1, col);
  };
  const crack = (x, y, a, len, w, col) => { const p = new Path2D(); p.moveTo(x, y); for(let d = 0; d < len; d += .3){ a += R(-.5, .5); x += Math.cos(a) * .3; y += Math.sin(a) * .3; p.lineTo(x, y); if(random() < .07) crack(x, y, a + R(-1.2, 1.2), len * .35, w * .6, col); } g.lineWidth = w; g.strokeStyle = col; g.stroke(p); h.lineWidth = w * 1.3; h.strokeStyle = grey(84); h.stroke(p); };
  // Flaques : bord détrempé, liseré clair, eau de plus en plus profonde, surface miroir
  const puddles = (freq, seed, level, pal, gate) => layer((x, y, o) => {
    const t = gate && !gate(x, y) ? -1 : (fbm(x * freq + seed, y * freq + seed * .7, 4) - level) / .05;
    if(t < -.5){ o[3] = 0; return; }
    if(t < 0){ const k = (t + .5) * 2; [o[0], o[1], o[2]] = pal.wet; o[3] = k * .6; o[4] = 112; o[5] = 205 - k * 115; o[6] = 126 - k * 6; return; }
    const d = Math.min(1, t / 1.3), rip = Math.sin(t * 16 + noise(x * 2, y * 2) * 3) * 4 * (1 - d), rim = t < .16 ? (1 - t / .16) * 34 : 0;
    for(let i = 0; i < 3; i++) o[i] = pal.shallow[i] + (pal.deep[i] - pal.shallow[i]) * d + rim + rip; o[3] = .72 + d * .24; o[4] = 100; o[5] = 10; o[6] = 116;   // eau à plat, sous le sol qui l'entoure
  }, 'darken');
  const grit = () => {   // grain final à pleine résolution : garde le tapis net de près
    const q = document.createElement('canvas'); q.width = q.height = 256; const x = q.getContext('2d'), im = x.createImageData(256, 256);
    for(let i = 0; i < im.data.length; i += 4){ const v = random(); im.data[i] = im.data[i + 1] = im.data[i + 2] = v < .5 ? 0 : 255; im.data[i + 3] = Math.abs(v - .5) * 22; }
    x.putImageData(im, 0, 0); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.filter = 'blur(.7px)'; g.fillStyle = g.createPattern(q, 'repeat'); g.fillRect(0, 0, MAT_HI, MAT_HI); g.restore();   // grain léger et adouci : texture sans effet de sable
  };
  return {W, H, area:W * H / 1296, c, g, relief, h, rough, r, elev, e, props, prop, swell, hash, random, R, pick, noise, fbm, worley, layer, blob, glow, stone, plank, branch, crack, puddles, grit, grey};
}
const matMix = (o, a, b, t) => { t = t < 0 ? 0 : t > 1 ? 1 : t; for(let i = 0; i < 3; i++) o[i] = a[i] + (b[i] - a[i]) * t; };

// ---------- Wasteland : terre ocre et rouille craquelée, petits impacts, bois brisé, sang séché ----------
function matWasteland(K){
  const {W, H, area, g, h, r, R, random, pick, noise, fbm, worley, layer, blob, glow, stone, plank, crack, grey, prop, swell} = K;
  const umber = [74, 49, 30], ochre = [164, 130, 86], rust = [132, 76, 48];
  layer((x, y, o) => {
    const big = fbm(x * .16, y * .16, 4), mid = fbm(x * .7 + 40, y * .7, 3), fine = fbm(x * 4, y * 4 + 70, 2), red = fbm(x * .28 + 90, y * .28 + 30, 3);
    matMix(o, umber, ochre, (big - .32) * 2.1 + (mid - .5) * .9); const k = Math.max(0, Math.min(.5, (red - .53) * 4)); for(let i = 0; i < 3; i++) o[i] += (rust[i] - o[i]) * k;
    const e = worley(x * 1.9 + mid * 1.2, y * 1.9).edge, dry = Math.max(0, (big - .47) * 5), cr = e < .07 ? (1 - e / .07) * Math.min(1, dry) : 0, l = (fine - .5) * 62 - cr * 46;
    o[0] += l; o[1] += l; o[2] += l * .85; o[4] = 128 + (fine - .5) * 90 + (mid - .5) * 50 - cr * 60; o[5] = 212;
    o[6] = 128 + (big - .47) * 230 + (mid - .5) * 80 + (fine - .5) * 8 + dry * 4;   // terre bosselée : larges ondulations, buttes sèches et craquelées
  });
  for(let i = 0; i < 26 * area; i++) glow(g, R(0, W), R(0, H), R(.8, 3), '34,22,14', R(.25, .5));
  // dalles de béton éclatées
  for(let i = 0; i < 3 * area; i++){
    const x = R(3, W - 3), y = R(3, H - 3), p = blob(x, y, R(.9, 1.6), .35, 9, R(1, 1.5), R(0, 3)); prop({k:'slab', x, y, pts:p.pts, c:[141, 146, 144]}); g.save(); g.translate(.06, .09); g.fillStyle = 'rgba(12,9,7,.55)'; g.fill(p); g.restore(); g.fillStyle = '#8d9290'; g.fill(p); h.fillStyle = grey(168); h.fill(p); r.fillStyle = grey(170); r.fill(p);
    g.save(); g.clip(p); for(let k = 0; k < 30; k++) glow(g, x + R(-2, 2), y + R(-2, 2), R(.1, .6), random() < .5 ? '190,194,190' : '62,60,56', .35); for(let k = 0; k < 4; k++) crack(x + R(-1, 1), y + R(-1, 1), R(0, 6.28), 1.6, .04, 'rgba(34,32,30,.8)'); g.restore();
    for(let k = 0; k < 16; k++){ const a = R(0, 6.28), d = R(1.2, 2.4); stone(x + Math.cos(a) * d, y + Math.sin(a) * d, R(.05, .16), [150, 152, 146]); }
  }
  // petits impacts imprimés (moins de 2″ : les vrais cratères jouables restent des décors en relief)
  for(let i = 0; i < 17 * area; i++){
    const x = R(1, W - 1), y = R(1, H - 1), q = R(.35, .9);
    swell(x, y, q * 1.75, .07); swell(x, y, q * 1.05, -.26);   // bourrelet de terre projetée et cuvette de l'impact
    glow(g, x, y, q * 1.9, '40,26,16', .55); g.fillStyle = 'rgba(188,148,100,.5)'; g.fill(blob(x, y, q * 1.14, .2, 18)); h.fillStyle = grey(182); h.fill(blob(x, y, q * 1.12, .1, 16));
    const p = blob(x, y, q * .92, .14, 18), s = g.createRadialGradient(x + q * .28, y + q * .34, q * .1, x, y, q); s.addColorStop(0, '#777663'); s.addColorStop(.6, '#4c4a3d'); s.addColorStop(1, '#221b15'); g.fillStyle = s; g.fill(p); h.fillStyle = grey(70); h.fill(p);
  }
  // caillebotis et planches brisées, parfois alignés
  for(let i = 0; i < 24 * area; i++){
    const x = R(1, W - 1), y = R(1, H - 1), a = R(0, 3.14), n = 3 + random() * 7 | 0; glow(g, x, y, 1.5, '24,16,10', .5);
    for(let k = 0; k < n; k++){ const d = (k - n / 2) * .24; plank(x + Math.cos(a) * d + R(-.05, .05), y + Math.sin(a) * d + R(-.05, .05), R(.35, .85), R(.07, .13), a + 1.57 + R(-.35, .35), pick(['146,110,68', '112,80,48', '172,136,90'])); }
  }
  for(let i = 0; i < 520 * area; i++){ const v = R(.7, 1.15); stone(R(0, W), R(0, H), R(.03, .11), [150 * v, 122 * v, 92 * v]); }
  // fil de fer enroulé
  for(let i = 0; i < 9 * area; i++){ let x = R(1, W - 1), y = R(1, H - 1); const a = R(0, 6.28), pts = []; g.strokeStyle = 'rgba(26,20,18,.75)'; g.lineWidth = .035; g.beginPath(); for(let t = 0; t < 30; t += .3){ const u = x + Math.cos(a) * t * .1 + Math.cos(t) * .32, v = y + Math.sin(a) * t * .1 + Math.sin(t) * .26; g[t ? 'lineTo' : 'moveTo'](u, v); pts.push([u, v, Math.sin(t + 1.2) * .5 + .5]); } g.stroke(); prop({k:'wire', pts}); }
  // sang séché
  for(let i = 0; i < 15 * area; i++){
    const x = R(1, W - 1), y = R(1, H - 1), s = R(.4, 1.1), a = R(0, 6.28); glow(g, x, y, s * 1.6, '120,16,12', .5);
    for(let k = 0; k < 46; k++){ const d = Math.pow(random(), 1.6) * s * 2.4, b = a + R(-1.1, 1.1) * (k % 3 ? 1 : 3); g.fillStyle = `rgba(${R(105, 160) | 0},${R(8, 22) | 0},12,${R(.45, .85)})`; g.fill(blob(x + Math.cos(b) * d, y + Math.sin(b) * d, R(.02, .13) * (1.3 - d / s / 3), .35, 7)); }
  }
  K.puddles(.34, 211, .69, {wet:[46, 31, 20], shallow:[82, 98, 80], deep:[16, 44, 50]});
}

// ---------- Herbe : terre sombre et marais moussu vert vif, racines, rochers, petites fleurs pâles ----------
function matHerbe(K){
  const {W, H, area, g, h, R, random, pick, noise, fbm, layer, blob, glow, stone, plank, branch, prop} = K;
  const moss = (x, y) => fbm(x * .2 + 31, y * .2 + 77, 5) + (noise(x * 2.4, y * 2.4) - .5) * .05, LV = .5;
  layer((x, y, o) => {
    const m = (moss(x, y) - LV) / .05, fine = fbm(x * 4.5, y * 4.5, 2), mid = fbm(x * .9, y * .9 + 20, 3);
    matMix(o, [62, 54, 44], [134, 120, 98], (mid - .25) * 1.5); let l = (fine - .5) * 78;
    if(m > -.4){
      const k = Math.min(1, (m + .4) / .6), lush = fbm(x * .75 + 9, y * .75 + 50, 3), q = [0, 0, 0]; matMix(q, [24, 66, 14], [126, 178, 30], (lush - .34) * 2.6); if(m < .45) matMix(q, [18, 38, 12], q, Math.max(0, m) / .45);
      for(let i = 0; i < 3; i++) o[i] += (q[i] - o[i]) * k; l *= .7;
    }
    o[0] += l; o[1] += l; o[2] += l * .7; o[4] = 128 + (fine - .5) * 100 + (m > 0 ? 10 : 0); o[5] = 214;
    const hump = m > -.6 ? Math.min(1, (m + .6) / 1.6) : 0; o[6] = 122 + (mid - .5) * 100 + hump * hump * (3 - 2 * hump) * 44 + (fine - .5) * 10;   // buttes moussues au-dessus de la terre du marais
  });
  // brins d'herbe : denses sur la mousse, épars et secs sur la terre
  for(let i = 0; i < 15000 * area; i++){
    const x = R(0, W), y = R(0, H), m = moss(x, y) - LV; if(m < 0 && random() < .72) continue;
    const c = m > 0 ? [R(50, 190) | 0, R(120, 222) | 0, R(14, 50) | 0] : [R(110, 170) | 0, R(104, 150) | 0, R(58, 88) | 0]; g.strokeStyle = `rgba(${c},${m > 0 ? .6 : .5})`; g.lineWidth = R(.014, .034); const a = R(-2.3, -.8), L = R(.09, .26); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * L * .5, y - L * .6, x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke();
    prop({k:'blade', x, y, a, l:L * 1.1, w:g.lineWidth * 1.1, lean:.3 + K.hash(x, y) * .5, c});
  }
  K.puddles(.2, 31, .6, {wet:[16, 44, 12], shallow:[76, 142, 34], deep:[6, 50, 32]}, null);
  for(let i = 0; i < 42 * area; i++){ const x = R(0, W), y = R(0, H); if(moss(x, y) > LV - .02) branch(x, y, R(0, 6.28), R(.7, 1.6), R(.07, .14), 3, pick(['84,62,38', '66,48,30', '104,80,50'])); }
  for(let i = 0; i < 46 * area; i++){ const x = R(0, W), y = R(0, H); if(moss(x, y) < LV - .03) continue; for(let k = 0; k < 9; k++){ const v = R(.75, 1.15); stone(x + R(-.9, .9), y + R(-.9, .9), R(.06, .3), [132 * v, 122 * v, 106 * v]); } }
  for(let i = 0; i < 420 * area; i++){ const v = R(.6, 1.1); stone(R(0, W), R(0, H), R(.025, .08), [146 * v, 134 * v, 112 * v]); }
  // colonies de fleurs et de champignons pâles
  for(let i = 0; i < 26 * area; i++){ const x = R(0, W), y = R(0, H); if(moss(x, y) < LV - .01) continue; for(let k = 0; k < 60; k++){ const u = x + R(-1, 1) * R(.2, 1.3), v = y + R(-1, 1) * R(.2, 1.3), s = R(.025, .065); g.fillStyle = 'rgba(8,24,6,.5)'; g.beginPath(); g.arc(u + .03, v + .04, s, 0, 7); g.fill(); g.fillStyle = pick(['#e2edb4', '#c9dc8a', '#f2f4d8']); g.beginPath(); g.arc(u, v, s, 0, 7); g.fill(); prop({k:'bloom', x:u, y:v, r:s, c:g.fillStyle}); } }
  for(let i = 0; i < 5 * area; i++) plank(R(1, W - 1), R(1, H - 1), R(1.4, 2.4), R(.16, .24), R(0, 3.14), '112,88,58');
  // ossements
  for(let i = 0; i < 12 * area; i++){ const x = R(1, W - 1), y = R(1, H - 1); for(let k = 0; k < 6; k++){ const a = R(0, 3.14), L = R(.1, .24), u = x + R(-.35, .35), v = y + R(-.35, .35); for(const [d, s, w] of [[.03, 'rgba(8,8,4,.5)', .06], [0, '#d3cdb2', .045]]){ g.strokeStyle = s; g.lineWidth = w; g.beginPath(); g.moveTo(u - Math.cos(a) * L + d, v - Math.sin(a) * L + d); g.lineTo(u + Math.cos(a) * L + d, v + Math.sin(a) * L + d); g.stroke(); } prop({k:'rod', x0:u - Math.cos(a) * L, y0:v - Math.sin(a) * L, x1:u + Math.cos(a) * L, y1:v + Math.sin(a) * L, w:.045, c:[211, 205, 178], knob:true}); } g.fillStyle = '#ddd7bd'; g.beginPath(); g.arc(x, y, .1, 0, 7); g.fill(); prop({k:'skull', x, y, r:.1}); }
}

// ---------- Urbain : carrefour d'asphalte, trottoirs dallés, marquages usés, îlots en ruine ----------
function matUrbain(K){
  const {W, H, area, g, h, r, e, R, random, pick, noise, fbm, layer, blob, glow, stone, plank, crack, grey, prop, swell} = K;
  const A = W * .29, B = W * .77, S = H * .63, hw = 2.6, hb = 2.2, far = 3;
  const blocks = [[-far, -far, A - hw, S - hw, 'beton'], [A + hw, -far, B - hb, S - hw, 'terre'], [B + hb, -far, W + far, S - hw, 'beton'], [-far, S + hw, A - hw, H + far, 'damier'], [A + hw, S + hw, W + far, H + far, 'terre']];
  layer((x, y, o) => {   // asphalte
    const big = fbm(x * .22, y * .22, 4), fine = fbm(x * 6, y * 6, 2), v = 62 + (big - .5) * 64 + (fine - .5) * 46; o[0] = v; o[1] = v + 1; o[2] = v + 5; o[4] = 112 + (fine - .5) * 70; o[5] = 178; o[6] = 128 + (big - .5) * 44 + (fine - .5) * 4;   // chaussée affaissée par endroits
  });
  for(const [x0, y0, x1, y1, kind] of blocks){
    const w = x1 - x0, d = y1 - y0, walk = 1.9, rect = (q, m) => { q.beginPath(); q.rect(x0 + m, y0 + m, w - m * 2, d - m * 2); };
    g.fillStyle = 'rgba(8,8,10,.55)'; g.fillRect(x0 - .16, y0 - .16, w + .32, d + .32);   // caniveau
    g.fillStyle = '#8f9093'; g.fillRect(x0, y0, w, d); h.fillStyle = grey(168); h.fillRect(x0, y0, w, d); r.fillStyle = grey(205); r.fillRect(x0, y0, w, d);
    e.fillStyle = grey(128 + 40); e.fillRect(x0, y0, w, d);   // trottoir surélevé de 0,16″ au-dessus de la chaussée
    g.save(); rect(g, 0); g.clip(); h.save(); rect(h, 0); h.clip();
    for(let y = y0, j = 0; y < y1; y += .62, j++) for(let x = x0 - (j % 2) * .31; x < x1; x += .62){ const v = R(106, 158); g.fillStyle = `rgb(${v | 0},${v | 0},${v + 3 | 0})`; g.fillRect(x + .018, y + .018, .584, .584); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x + .018, y + .018, .584, .03); h.strokeStyle = grey(120); h.lineWidth = .05; h.strokeRect(x, y, .62, .62); }
    g.lineWidth = .34; g.strokeStyle = '#b9babb'; rect(g, .14); g.stroke(); g.lineWidth = .035; g.strokeStyle = 'rgba(24,24,26,.8)'; rect(g, .32); g.stroke(); h.lineWidth = .34; h.strokeStyle = grey(196); rect(h, .14); h.stroke();   // bordure
    // cœur d'îlot
    const ix = x0 + walk, iy = y0 + walk, iw = w - walk * 2, id = d - walk * 2; rect(g, walk); g.clip();
    if(kind === 'terre'){ g.fillStyle = '#6a6059'; g.fillRect(ix, iy, iw, id); for(let i = 0; i < iw * id * .9; i++) glow(g, ix + R(0, iw), iy + R(0, id), R(.3, 1.6), pick(['44,36,32', '138,124,110', '98,80,66']), .4); e.save(); e.beginPath(); e.rect(ix, iy, iw, id); e.clip(); for(let i = 0; i < iw * id * .12; i++){ const u = K.hash(ix + i, iy), v = K.hash(iy, ix + i * 1.7); swell(ix + u * iw, iy + v * id, .8 + K.hash(u, v) * 1.6, K.hash(v, u) * .18 - .06); } e.restore(); }
    else if(kind === 'damier') for(let y = iy; y < y1; y += .5) for(let x = ix; x < x1; x += .5){ const v = R(.85, 1.1), q = (Math.round((x - ix) * 2) + Math.round((y - iy) * 2)) % 2 ? [134, 124, 116] : [94, 58, 50]; g.fillStyle = `rgb(${q.map(c => c * v | 0)})`; g.fillRect(x + .01, y + .01, .48, .48); }
    else for(let y = iy; y < y1; y += 2.4) for(let x = ix; x < x1; x += 2.4){ const v = R(112, 140); g.fillStyle = grey(v); g.fillRect(x + .03, y + .03, 2.34, 2.34); }
    h.fillStyle = grey(140); h.fillRect(ix, iy, iw, id);
    g.lineWidth = .16; g.strokeStyle = 'rgba(206,206,202,.75)'; rect(g, walk); g.stroke(); g.restore(); h.restore();
  }
  // marquages au sol, usés au tampon
  const q = document.createElement('canvas'); q.width = q.height = MAT_HI; const p = q.getContext('2d'); p.scale(MAT_HI / W, MAT_HI / H); p.fillStyle = '#d6a628';
  for(let y = 0; y < H; y += 1.5) if(Math.abs(y - S + .4) > hw + 1.7) p.fillRect(A - .09, y, .18, .9);
  for(let y = 0; y < S - hw - 2.2; y += 1.5) p.fillRect(B - .09, y, .18, .9);
  for(let x = 0; x < W; x += 1.5) if(Math.abs(x - A + .4) > hw + 1.7) p.fillRect(x, S - .09, .9, .18);
  p.fillStyle = '#dcdcd6';
  for(let k = -hw + .3; k < hw - .3; k += .66){ p.fillRect(A + k, S - hw - 1.5, .36, 1.2); p.fillRect(A + k, S + hw + .3, .36, 1.2); p.fillRect(A - hw - 1.5, S + k, 1.2, .36); p.fillRect(A + hw + .3, S + k, 1.2, .36); }
  for(let k = -hb + .3; k < hb - .3; k += .66) p.fillRect(B + k, S - hw - 1.5, .36, 1.2);
  p.globalCompositeOperation = 'destination-out'; for(let i = 0; i < 5200 * area; i++){ p.fillStyle = `rgba(0,0,0,${R(.3, 1)})`; p.fillRect(R(0, W), R(0, H), R(.02, .2), R(.02, .14)); }
  g.globalAlpha = .85; g.drawImage(q, 0, 0, W, H); g.globalAlpha = 1;
  for(let i = 0; i < 34 * area; i++) crack(R(0, W), R(0, H), R(0, 6.28), R(1.5, 5), R(.025, .06), 'rgba(16,16,18,.8)');
  for(let i = 0; i < 40 * area; i++) glow(g, R(0, W), R(0, H), R(.8, 3), '18,17,18', R(.2, .42));
  for(const [x, y] of [[A + 1.2, S * .42], [W * .55, S - 1.2], [B - .9, S * .3]]){ prop({k:'grate', x, y, r:.46}); g.fillStyle = '#26272a'; g.beginPath(); g.arc(x, y, .46, 0, 7); g.fill(); g.strokeStyle = '#85878b'; g.lineWidth = .05; g.stroke(); for(let k = -.3; k <= .3; k += .15){ g.beginPath(); g.moveTo(x - .26, y + k); g.lineTo(x + .26, y + k); g.stroke(); } r.fillStyle = grey(90); r.beginPath(); r.arc(x, y, .46, 0, 7); r.fill(); }   // plaques d'égout
  K.puddles(.32, 140, .665, {wet:[26, 27, 32], shallow:[74, 86, 96], deep:[20, 30, 42]});
  // gravats des façades effondrées : briques brunes et béton
  const inner = (x, y) => blocks.some(b => x > b[0] + 2.2 && x < b[2] - 2.2 && y > b[1] + 2.2 && y < b[3] - 2.2);
  for(let i = 0; i < 46 * area; i++){ const x = R(0, W), y = R(0, H); if(!inner(x, y)) continue; const s = R(.6, 1.9), brick = random() < .55; glow(g, x, y, s * 1.3, '20,16,14', .55); for(let k = 0; k < s * 46; k++){ const a = R(0, 6.28), d = Math.sqrt(random()) * s, v = R(.7, 1.15); stone(x + Math.cos(a) * d, y + Math.sin(a) * d, R(.05, .2), brick ? [132 * v, 84 * v, 66 * v] : [158 * v, 156 * v, 150 * v]); } for(let k = 0; k < 2; k++) plank(x + R(-s, s) * .6, y + R(-s, s) * .6, R(.6, 1.4), .12, R(0, 3.14), '92,68,50'); }
  for(let i = 0; i < 520 * area; i++){ const v = R(110, 170); stone(R(0, W), R(0, H), R(.02, .075), [v, v, v]); }
  for(let i = 0; i < 70 * area; i++){ const x = R(0, W), y = R(0, H), a = R(0, 3); g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = pick(['#d9d5c4', '#c9b98e', '#e8e6de']); const pw = R(.1, .22), ph = R(.08, .16); g.fillRect(0, 0, pw, ph); g.restore(); prop({k:'paper', x0:x, y0:y, w:pw, h:ph, a, c:g.fillStyle}); }   // papiers
}

// ---------- Glace : neige mouchetée, rivage de roche, mer bleu profond et banquise fracturée ----------
function matGlace(K){
  const {W, H, area, g, h, R, random, noise, fbm, worley, layer, glow, stone, crack, prop} = K;
  const shore = (x, y) => (fbm(x * .085 + 12, y * .085 + 58, 5) - .505) / .05 + (noise(x * 1.7, y * 1.7) - .5) * .5;   // > 0 : terre ferme
  layer((x, y, o) => {
    const s = shore(x, y), fine = fbm(x * 5, y * 5, 2), mid = fbm(x * .8, y * .8 + 33, 3);
    if(s > .55){   // neige
      matMix(o, [166, 184, 198], [226, 232, 236], (mid - .2) * 1.7); const t = fbm(x * 1.5 + 70, y * 1.5, 3), sp = t > .58 ? Math.min(1, (t - .58) * 9) * (fine > .48 ? .62 : .15) : 0; for(let i = 0; i < 3; i++) o[i] += ([92, 98, 98][i] - o[i]) * sp;
      if(s < .95) for(let i = 0; i < 3; i++) o[i] *= .72 + (s - .55) * .7; const l = (fine - .5) * 26; o[0] += l; o[1] += l; o[2] += l; o[4] = 150 + (mid - .5) * 110 + (fine - .5) * 34; o[5] = 196;
      o[6] = 136 + Math.min(1, (s - .55) / 2.5) * 42 + (mid - .5) * 100 + (fine - .5) * 5;   // congères
    } else if(s > 0){   // rivage rocheux
      const v = 78 + (fine - .5) * 120 + (mid - .5) * 50; o[0] = v; o[1] = v * .98; o[2] = v * .95; o[4] = 128 + (fine - .5) * 150; o[5] = 190; o[6] = 118 + s * 33 + (fine - .5) * 22 + (mid - .5) * 30;
    } else {
      const wx = x * .4 + mid * .7, wy = y * .4 + fine * .12, c = worley(wx, wy), gap = c.edge, solid = c.id < .5 || s > -.5, edge = .05 + c.id * .09;
      if(solid && gap > edge){   // plaques de glace
        const tone = c.id * 1.4 + (mid - .4) * .8, e2 = worley(x * 1.5 + 60, y * 1.5 + mid).edge; matMix(o, [112, 176, 208], [206, 228, 238], tone); if(e2 < .045){ const k = (1 - e2 / .045) * .75; for(let i = 0; i < 3; i++) o[i] += ([44, 112, 152][i] - o[i]) * k; } if(gap < edge + .06) for(let i = 0; i < 3; i++) o[i] += (244 - o[i]) * .8;
        const l = (fine - .5) * 26; o[0] += l; o[1] += l; o[2] += l; o[4] = 172 - (e2 < .045 ? 40 : 0); o[5] = 66; o[6] = 100 + c.id * 12 + (mid - .5) * 6 - (e2 < .045 ? 3 : 0);   // plaques flottantes, inclinées une à une
      } else { matMix(o, [40, 128, 168], [10, 58, 100], -s * .22 + (mid - .35) * 1.1); const l = (fine - .5) * 22; o[0] += l; o[1] += l; o[2] += l; o[4] = 78 + (fine - .5) * 16; o[5] = 14; o[6] = 84; }   // mer libre, sous la banquise
    }
  });
  for(let i = 0; i < 1500 * area; i++){ const x = R(0, W), y = R(0, H), s = shore(x, y); if(s > .02 && s < .75){ const v = R(.6, 1.2); stone(x, y, R(.05, .2), [124 * v, 122 * v, 118 * v]); } else if(s < -.2 && random() < .5){ g.fillStyle = `rgba(214,240,250,${R(.25, .7)})`; g.beginPath(); g.arc(x, y, R(.015, .06), 0, 7); g.fill(); } else if(s > .9 && random() < .25){ const v = R(.7, 1.1); stone(x, y, R(.025, .08), [128 * v, 130 * v, 130 * v]); } }
  // touffes gelées qui percent la neige
  for(let i = 0; i < 620 * area; i++){ const x = R(0, W), y = R(0, H); if(shore(x, y) < .85 || fbm(x * 1.5 + 70, y * 1.5, 3) < .5) continue; for(let k = 0; k < 7; k++){ const a = R(0, 6.28), L = R(.06, .2), c = [R(66, 110) | 0, R(76, 110) | 0, R(74, 96) | 0]; g.strokeStyle = `rgba(${c},.6)`; g.lineWidth = .022; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke(); prop({k:'blade', x, y, a, l:L * 1.1, w:.03, lean:.5 + K.hash(x + k, y) * .5, c}); } }
  for(let i = 0; i < 12 * area; i++){ const x = R(0, W), y = R(0, H); if(shore(x, y) < -1) crack(x, y, R(0, 6.28), R(1.5, 4), .035, 'rgba(236,248,252,.75)'); }
}
document.getElementById('matsel').value = matName;   // le script est chargé après l'en-tête
