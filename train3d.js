'use strict';
// ===== Armoured Train : textures procédurales et modèles 3D (remblais, ballast, rails, pont, wagons) =====
// Les cotes (haut du remblai 0,9″, toit des wagons 2,63″) restent celles de trainElev() : seul l'habillage change.

const TR3 = {tex:{}};
const TR_GAUGE = 1.7;                                   // les rails sont à ± TR_GAUGE de l'axe de la voie
let _trs = 11; const trnd = () => (_trs = (_trs * 16807) % 2147483647) / 2147483647;
const trr = (a, b) => a + trnd() * (b - a);
function trTex(w, h, key, fn){
  if(TR3.tex[key]) return TR3.tex[key];
  const c = document.createElement('canvas'); c.width = Math.max(8, Math.round(w)); c.height = Math.max(8, Math.round(h)); fn(c.getContext('2d'), c.width, c.height);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return TR3.tex[key] = t;
}
const trMat = (map, r = 0.9, m = 0.05) => new THREE.MeshStandardMaterial({map, roughness:r, metalness:m});

// ---------- Voie : traverses, éclisses, rails (dessinés dans la texture du dessus) ----------
function drawTrack(g, W, H, S){
  const cx = W / 2;
  for(let y = 0.25 * S; y < H; y += 0.95 * S){
    g.fillStyle = `rgb(${trr(44, 66) | 0},${trr(32, 46) | 0},${trr(22, 32) | 0})`; g.fillRect(cx - 2.6 * S + trr(-.06, .06) * S, y, 5.2 * S, 0.46 * S);
    g.fillStyle = 'rgba(0,0,0,.28)'; for(let k = 0; k < 5; k++) g.fillRect(cx - 2.6 * S, y + trr(0, .44) * S, 5.2 * S, 1);
    g.fillStyle = 'rgba(200,170,120,.10)'; g.fillRect(cx - 2.6 * S, y, 5.2 * S, 1);
  }
  [-1, 1].forEach(sg => {
    const rx = cx + sg * TR_GAUGE * S;
    for(let y = 0.25 * S; y < H; y += 0.95 * S){ g.fillStyle = '#4b4d53'; g.fillRect(rx - .34 * S, y + .04 * S, .68 * S, .38 * S); g.fillStyle = '#8b8e95'; g.fillRect(rx - .24 * S, y + .1 * S, 2, 2); g.fillRect(rx + .2 * S, y + .1 * S, 2, 2); }   // selles + tire-fonds
    g.fillStyle = '#2b2d31'; g.fillRect(rx - .19 * S, 0, .38 * S, H); g.fillStyle = '#656870'; g.fillRect(rx - .12 * S, 0, .24 * S, H); g.fillStyle = '#b4b8bf'; g.fillRect(rx - .04 * S, 0, .08 * S, H);
    for(let k = 0; k < H / (2.2 * S) * 3; k++){ g.fillStyle = `rgba(${trr(110, 150) | 0},${trr(60, 80) | 0},30,${trr(.15, .4)})`; g.fillRect(rx - .15 * S, trr(0, H), .3 * S, trr(.2, 1.4) * S); }   // rouille
  });
}
// Ballast (remblai) ou tablier métallique (pont) vu de dessus : w × h pouces
function trainTopTex(w, h, deck){
  const S = 24;
  return trTex(w * S, h * S, `top${w}_${h}_${deck ? 1 : 0}`, (g, W, H) => {
    if(deck){
      g.fillStyle = '#585c62'; g.fillRect(0, 0, W, H);
      for(let y = 0; y < H; y += 2.5 * S) for(let x = 0; x < W; x += 3 * S){
        const v = trr(-8, 8) | 0; g.fillStyle = `rgb(${88 + v},${92 + v},${98 + v})`; g.fillRect(x + 2, y + 2, 3 * S - 4, 2.5 * S - 4);
        g.fillStyle = '#2e3136'; [[8, 8], [3 * S - 8, 8], [8, 2.5 * S - 8], [3 * S - 8, 2.5 * S - 8]].forEach(([a, b]) => { g.beginPath(); g.arc(x + a, y + b, 2.2, 0, 7); g.fill(); });
      }
      for(let k = 0; k < 40; k++){ g.fillStyle = `rgba(${trr(110, 140) | 0},${trr(60, 80) | 0},35,${trr(.08, .25)})`; g.fillRect(trr(0, W), trr(0, H), trr(10, 60), trr(10, 60)); }
    } else {
      g.fillStyle = '#5b5446'; g.fillRect(0, 0, W, H);
      for(let i = 0; i < W * H / 7; i++){ const v = trr(60, 150) | 0; g.fillStyle = `rgba(${v},${v - 6},${v - 18},${trr(.35, .9)})`; const s = trr(1, 3.2); g.fillRect(trr(0, W), trr(0, H), s, s * trr(.6, 1)); }
      const cx = W / 2;   // épaulement de ballast autour de la voie, banquettes herbeuses de part et d'autre
      g.fillStyle = 'rgba(30,26,20,.18)'; g.fillRect(cx - 3.4 * S, 0, 6.8 * S, H);
      for(let i = 0; i < W * H / 180; i++){ const x = trr(0, W), out = Math.abs(x - cx) > 3.4 * S; if(!out) continue; g.fillStyle = `rgba(${trr(70, 110) | 0},${trr(85, 120) | 0},${trr(40, 60) | 0},${trr(.4, .85)})`; g.fillRect(x, trr(0, H), trr(1, 4), trr(2, 6)); }
      for(let k = 0; k < 18; k++){ g.fillStyle = 'rgba(15,12,8,.35)'; g.beginPath(); g.ellipse(cx + trr(-3, 3) * S, trr(0, H), trr(.3, 1) * S, trr(.3, .9) * S, 0, 0, 7); g.fill(); }   // taches d'huile et de suie
    }
    drawTrack(g, W, H, S);
  });
}
const slopeTex = () => trTex(256, 768, 'slope', (g, W, H) => {   // talus : terre, éboulis, touffes d'herbe et ravinements
  g.fillStyle = '#5a4a33'; g.fillRect(0, 0, W, H);
  for(let i = 0; i < 90; i++){ g.fillStyle = `rgba(${trr(30, 60) | 0},${trr(22, 44) | 0},12,${trr(.15, .35)})`; g.fillRect(trr(0, W), 0, trr(1, 4), H); }
  for(let i = 0; i < 5200; i++){ const v = trr(70, 150) | 0; g.fillStyle = `rgba(${v},${v - 8},${v - 24},${trr(.3, .8)})`; g.fillRect(trr(0, W), trr(0, H), trr(1, 4), trr(1, 3)); }
  for(let i = 0; i < 260; i++){ g.fillStyle = `rgba(${trr(70, 105) | 0},${trr(88, 120) | 0},${trr(36, 56) | 0},${trr(.35, .8)})`; g.fillRect(trr(0, W), trr(0, H), trr(2, 6), trr(3, 9)); }
  for(let i = 0; i < 40; i++){ const v = trr(90, 140) | 0; g.fillStyle = `rgb(${v},${v - 6},${v - 18})`; g.beginPath(); g.ellipse(trr(0, W), trr(0, H), trr(5, 14), trr(4, 10), trr(0, 3), 0, 7); g.fill(); g.strokeStyle = 'rgba(20,16,10,.5)'; g.lineWidth = 1.5; g.stroke(); }
});
// Texture « sol » : mêmes teintes de boue olive et brune que le terrain, avec davantage de plaques claires (sable, calcaire) ; carrelable
const groundishTex = () => { const first = !TR3.tex.groundish; const t = trTex(512, 512, 'groundish', (g, W, H) => {
  g.fillStyle = '#4b4534'; g.fillRect(0, 0, W, H);
  const pal = ['rgba(88,80,52,.55)', 'rgba(70,76,46,.5)', 'rgba(96,78,56,.5)', 'rgba(128,112,80,.3)', 'rgba(160,142,102,.2)', 'rgba(62,54,40,.5)', 'rgba(176,158,116,.16)'];
  for(let i = 0; i < 150; i++){ g.fillStyle = pal[i % pal.length]; const x = trr(0, W), y = trr(0, H), rx = trr(18, 80), ry = trr(14, 60), a = trr(0, 3); for(const dx of [-W, 0, W]) for(const dy of [-H, 0, H]){ g.beginPath(); g.ellipse(x + dx, y + dy, rx, ry, a, 0, 7); g.fill(); } }
  for(let i = 0; i < 9000; i++){ const v = trr(60, 175) | 0; g.fillStyle = `rgba(${v},${v - 6},${v - 26},${trr(.15, .55)})`; g.fillRect(trr(0, W), trr(0, H), trr(1, 3), trr(1, 3)); }
  for(let i = 0; i < 380; i++){ g.fillStyle = `rgba(${trr(70, 110) | 0},${trr(88, 125) | 0},${trr(38, 58) | 0},${trr(.3, .75)})`; g.fillRect(trr(0, W), trr(0, H), trr(1, 3), trr(3, 8)); }   // brins d'herbe
  for(let i = 0; i < 90; i++){ const v = trr(120, 190) | 0; g.fillStyle = `rgba(${v},${v - 8},${v - 30},.75)`; g.beginPath(); g.ellipse(trr(0, W), trr(0, H), trr(1.5, 5), trr(1.2, 4), trr(0, 3), 0, 7); g.fill(); }   // cailloux clairs
}); if(first){ t.wrapS = t.wrapT = THREE.RepeatWrapping; } return t; };
const groundMat = (rep, vc) => { const t = groundishTex().clone(); t.needsUpdate = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); return new THREE.MeshStandardMaterial({map:t, roughness:1, metalness:0, vertexColors:!!vc, side:THREE.DoubleSide}); };
const capTex = () => null;
const dirtSideTex = () => trTex(512, 128, 'dirt2', (g, W, H) => {
  g.fillStyle = '#54452e'; g.fillRect(0, 0, W, H);
  for(let y = 0; y < H; y += 8){ g.fillStyle = `rgba(${trr(30, 80) | 0},${trr(24, 60) | 0},14,.35)`; g.fillRect(0, y, W, trr(2, 6)); }
  for(let i = 0; i < 260; i++){ const v = trr(80, 150) | 0; g.fillStyle = `rgba(${v},${v - 8},${v - 24},.7)`; g.beginPath(); g.ellipse(trr(0, W), trr(0, H), trr(1, 4), trr(1, 3), 0, 0, 7); g.fill(); }
  g.fillStyle = 'rgba(85,110,45,.65)'; for(let i = 0; i < 80; i++) g.fillRect(trr(0, W), trr(0, 6), trr(1, 3), trr(2, 6));
});
const stoneTex = () => trTex(128, 128, 'stone', (g, W, H) => {
  g.fillStyle = '#6b685e'; g.fillRect(0, 0, W, H);
  for(let y = 0; y < H; y += 16){ for(let x = (y / 16 % 2) * 16; x < W; x += 32){ const v = trr(-14, 14) | 0; g.fillStyle = `rgb(${108 + v},${104 + v},${94 + v})`; g.fillRect(x + 1, y + 1, 30, 14); } }
  g.strokeStyle = 'rgba(25,22,18,.55)'; g.lineWidth = 1; for(let y = 0; y <= H; y += 16){ g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  g.fillStyle = 'rgba(70,95,50,.35)'; for(let i = 0; i < 40; i++) g.fillRect(trr(0, W), trr(0, H), trr(2, 8), trr(2, 8));
});
const girderTex = () => trTex(256, 64, 'girder', (g, W, H) => {
  g.fillStyle = '#4b5056'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#6b7178'; g.fillRect(0, 0, W, 8); g.fillRect(0, H - 8, W, 8);
  g.fillStyle = '#23262a'; for(let x = 6; x < W; x += 16){ g.beginPath(); g.arc(x, 4, 2, 0, 7); g.arc(x, H - 4, 2, 0, 7); g.fill(); }
  for(let k = 0; k < 20; k++){ g.fillStyle = `rgba(${trr(110, 150) | 0},${trr(60, 80) | 0},30,${trr(.12, .3)})`; g.fillRect(trr(0, W), trr(0, H), trr(4, 30), trr(4, 20)); }
});

// ---------- Wagons ----------
const WG_BODY0 = EMB_H + 0.3, WG_TOP = EMB_H + WAGON_H;                      // dessous de la caisse / toit (le toit est le sol des figurines)
function wagonSideTex(len, wid, side){
  const S = 36, H = (WG_TOP - WG_BODY0) * S;
  return trTex(len * S, H, `wside${len}_${wid}_${side}`, (g, W, H) => {
    g.fillStyle = '#4c534b'; g.fillRect(0, 0, W, H);
    const pw = 2.5 * S;
    for(let x = 0; x < W; x += pw){ const v = trr(-7, 7) | 0; g.fillStyle = `rgb(${76 + v},${84 + v},${75 + v})`; g.fillRect(x + 2, 3, pw - 4, H - 6); g.strokeStyle = 'rgba(15,18,15,.7)'; g.lineWidth = 2; g.strokeRect(x + 2, 3, pw - 4, H - 6);
      g.fillStyle = '#272b27'; for(let y = 8; y < H - 4; y += 14){ g.beginPath(); g.arc(x + 6, y, 1.7, 0, 7); g.arc(x + pw - 6, y, 1.7, 0, 7); g.fill(); } }
    g.fillStyle = 'rgba(30,34,30,.55)'; g.fillRect(0, H - 9, W, 9); g.fillRect(0, 0, W, 5);   // soubassement et bandeau de toit
    for(let k = 0; k < W / 10; k++){ const x = trr(0, W); const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, `rgba(120,65,30,${trr(.0, .35)})`); gr.addColorStop(1, 'rgba(120,65,30,0)'); g.fillStyle = gr; g.fillRect(x, 3, trr(1, 4), H - 6); }   // coulures de rouille
    for(let k = 0; k < 7; k++){ g.fillStyle = `rgba(${trr(40, 70) | 0},${trr(55, 80) | 0},40,${trr(.2, .4)})`; g.beginPath(); g.ellipse(trr(0, W), trr(10, H - 10), trr(10, 40), trr(5, 14), 0, 0, 7); g.fill(); }   // camouflage défraîchi
    const cx = W / 2; g.fillStyle = '#1d2024'; g.fillRect(cx - 0.85 * S, 6, 1.7 * S, H - 12);                                                  // encadrement de la porte coulissante
    g.fillStyle = '#d8b13a'; for(let i = 0; i < 8; i++){ g.fillRect(cx - 0.85 * S, 6 + i * (H - 12) / 8, 5, (H - 12) / 16); g.fillRect(cx + 0.85 * S - 5, 6 + i * (H - 12) / 8, 5, (H - 12) / 16); }
    g.fillStyle = '#e0d8b8'; g.font = `bold ${Math.round(H * 0.28)}px sans-serif`; g.textAlign = 'center'; g.fillText(`№ ${wid + 1}`, cx - 4.5 * S * (len > 12 ? 1 : 0.55), H * 0.52); g.fillText(`№ ${wid + 1}`, cx + 4.5 * S * (len > 12 ? 1 : 0.55), H * 0.52);
  });
}
const wagonEndTex = () => trTex(180, 52, 'wend', (g, W, H) => {
  g.fillStyle = '#434942'; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(15,18,15,.7)'; g.lineWidth = 2; g.strokeRect(3, 3, W - 6, H - 6);
  g.fillStyle = '#272b27'; for(let y = 8; y < H; y += 14) for(let x = 12; x < W; x += 24){ g.beginPath(); g.arc(x, y, 1.7, 0, 7); g.fill(); }
  g.fillStyle = '#7d3a1f'; g.fillRect(W / 2 - 22, H / 2 - 7, 44, 14);
});
function wagonRoofTex(len){
  const S = 28;
  return trTex(4 * S, len * S, `wroof${len}`, (g, W, H) => {
    g.fillStyle = '#585d57'; g.fillRect(0, 0, W, H);
    for(let y = 0; y < H; y += 2.2 * S){ const v = trr(-8, 8) | 0; g.fillStyle = `rgb(${88 + v},${94 + v},${88 + v})`; g.fillRect(2, y + 2, W - 4, 2.2 * S - 4); g.strokeStyle = 'rgba(20,22,20,.6)'; g.lineWidth = 2; g.strokeRect(2, y + 2, W - 4, 2.2 * S - 4); }
    g.fillStyle = '#2a2d2a'; for(let y = 6; y < H; y += 10) for(const x of [7, W - 7]){ g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(25,28,25,.35)'; g.lineWidth = 1; for(let x = W / 5; x < W; x += W / 5){ g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
    for(let k = 0; k < 30; k++){ g.fillStyle = `rgba(${trr(110, 150) | 0},${trr(60, 80) | 0},30,${trr(.1, .28)})`; g.fillRect(trr(0, W), trr(0, H), trr(6, 40), trr(6, 40)); }
    for(let k = 0; k < 8; k++){ g.fillStyle = 'rgba(20,18,14,.3)'; g.beginPath(); g.ellipse(trr(0, W), trr(0, H), trr(8, 22), trr(8, 22), 0, 0, 7); g.fill(); }
  });
}

// ---------- Constructeurs (add = closure de build3dWorld) ----------
function trainRails(add, t, y){
  const cx = t.x + t.w / 2, cz = t.y + t.h / 2, steel = new THREE.MeshStandardMaterial({color:0x6e7279, roughness:0.35, metalness:0.7});
  [-1, 1].forEach(sg => add(new THREE.BoxGeometry(0.2, 0.15, t.h), steel, cx + sg * TR_GAUGE, y + 0.075, cz, false));
}
// Transition sol / talus : bande dégradée (transparence qui s'estompe) posée sur le sol au pied du talus, avec quelques cailloux
function slopeApron(t, dir, add){
  const NZ = Math.round(t.h * 2), NU = 6, W = 2.6, pos = [], uv = [], col = [], idx = [], x0 = dir < 0 ? t.x - SLOPE_W : t.x + t.w + SLOPE_W;
  for(let j = 0; j <= NZ; j++) for(let i = 0; i <= NU; i++){
    const f = i / NU, d = -0.5 + f * (W + 0.5), z = t.y + j / NZ * t.h, x = x0 + dir * d, y = d < 0 ? slopeProfile(dir, SLOPE_W + d, z) + 0.03 : 0.06;
    const n = 0.5 + 0.5 * Math.sin(z * 1.9 + dir) * Math.sin(z * 0.7 + 2), a = d <= 0 ? 1 : Math.max(0, 1 - d / (W * (0.75 + 0.25 * n)));
    pos.push(x, y, z); uv.push(x / 16, z / 16); const L = 0.6 + 0.1 * n; col.push(L, L * 0.97, L * 0.9, a * a * (3 - 2 * a));
  }
  for(let j = 0; j < NZ; j++) for(let i = 0; i < NU; i++){ const a = j * (NU + 1) + i, b = a + 1, c = a + NU + 1, e = c + 1; idx.push(a, c, b, b, c, e); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); geo.setIndex(idx); geo.computeVertexNormals();
  const m = groundMat(1, true); m.transparent = true; m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2;
  const o = add(geo, m, 0, 0, 0, false); o.renderOrder = 2; return o;
}
// Talus : maillage irrégulier (hauteurs de slopeProfile), texturé comme le sol avec un éclaircissement progressif vers le haut
function slopeMesh(t, dir, add){
  const NZ = Math.round(t.h * 2), NU = 16, pos = [], uv = [], col = [], idx = [];
  const x0 = dir < 0 ? t.x : t.x + t.w;   // bord du plateau
  for(let j = 0; j <= NZ; j++) for(let i = 0; i <= NU; i++){
    const d = i / NU * SLOPE_W, z = t.y + j / NZ * t.h, x = x0 + dir * d, y = slopeProfile(dir, d, z), n = 0.5 + 0.5 * Math.sin(x * 1.7 + z * 2.3) * Math.sin(z * 0.9 - x * 1.1);
    pos.push(x, y, z); uv.push(x / 16, z / 16);
    const L = 0.62 + 0.22 * (y / EMB_H) + 0.12 * n; col.push(L, L * 0.97, L * 0.9);
  }
  for(let j = 0; j < NZ; j++) for(let i = 0; i < NU; i++){ const a = j * (NU + 1) + i, b = a + 1, c = a + NU + 1, e = c + 1; idx.push(a, c, b, b, c, e); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  return add(geo, groundMat(1, true), 0, 0, 0);
}
function trainEmbank(add, t){
  const cx = t.x + t.w / 2, cz = t.y + t.h / 2;
  add(new THREE.PlaneGeometry(t.w, t.h).rotateX(-Math.PI / 2), trMat(trainTopTex(t.w, t.h, false), 1, 0), cx, EMB_H, cz, false);   // plateau de 12″ : ballast et voie
  slopeMesh(t, -1, add); slopeMesh(t, 1, add); slopeApron(t, -1, add); slopeApron(t, 1, add);
  for(let i = 0; i < 34; i++){   // cailloux et gravats au pied du talus, qui se fondent dans le sol
    const sg = trnd() < 0.5 ? -1 : 1, d = trr(-0.3, 1.8), z = t.y + trr(0.3, t.h - 0.3), x = sg < 0 ? t.x - SLOPE_W - d : t.x + t.w + SLOPE_W + d;
    const m = add(new THREE.DodecahedronGeometry(trr(0.07, 0.2), 0), trMat(null, 1, 0).clone(), x, 0.06, z, false); m.material.color.set([0x8a8272, 0x6c675c, 0x58534a][Math.floor(trnd() * 3)]); m.scale.y = 0.6; m.rotation.set(trr(0, 3), trr(0, 3), 0);
  }
  [t.y, t.y + t.h].forEach(z => {   // extrémités : section reprenant le profil réel du talus
    const pts = []; for(let i = 0; i <= 16; i++){ const d = (1 - i / 16) * SLOPE_W; pts.push([t.x - d, slopeProfile(-1, d, z)]); } for(let i = 0; i <= 16; i++){ const d = i / 16 * SLOPE_W; pts.push([t.x + t.w + d, slopeProfile(1, d, z)]); }
    const sh = new THREE.Shape(); sh.moveTo(pts[0][0], 0); pts.forEach(p => sh.lineTo(p[0], p[1])); sh.lineTo(pts[pts.length - 1][0], 0); sh.closePath();
    const br = G.terrain.find(k => k.k === 'bridge'), facing = br && (Math.abs(z - br.y) < 0.01 || Math.abs(z - (br.y + br.h)) < 0.01);
    if(facing){   // face côté pont : mur de soutènement en pierre, pour un effet pont / tunnel
      const st = stoneTex().clone(); st.needsUpdate = true; st.wrapS = st.wrapT = THREE.RepeatWrapping; st.repeat.set(1 / 3, 1 / 3);
      const wm = new THREE.MeshStandardMaterial({map:st, roughness:1, metalness:0, side:THREE.DoubleSide}); add(new THREE.ShapeGeometry(sh), wm, 0, 0, z, false);
      const sm = trMat(stoneTex(), 1, 0);
      const inward = z === t.y ? -1 : 1;   // sens qui s'éloigne du remblai, vers le passage sous le pont
      [t.x + 0.45, t.x + t.w - 0.45].forEach(px_ => add(new THREE.BoxGeometry(0.9, EMB_H - 0.35, 0.4), sm, px_, (EMB_H - 0.35) / 2, z + inward * 0.2));   // pilastres de chaque côté du tablier
      add(new THREE.BoxGeometry(t.w + 0.9, 0.35, 0.55), sm, cx, EMB_H - 0.5, z + inward * 0.27);                                                          // corniche sous le tablier
      add(new THREE.BoxGeometry(t.w + 2.4, 0.5, 0.7), sm, cx, 0.25, z + inward * 0.35, false);                                                           // soubassement
      [-1, 1].forEach(sg => add(new THREE.BoxGeometry(0.7, 2.2, 0.6), sm, t.x + (sg < 0 ? -0.35 : t.w + 0.35), 1.1, z + inward * 0.3));                    // contreforts aux angles du tablier
    } else { const cm = groundMat(1 / 16, false); cm.color.setScalar(0.7); add(new THREE.ShapeGeometry(sh), cm, 0, 0, z, false); }
  });
  trainRails(add, t, EMB_H);
  for(let i = 0; i < 30; i++){   // blocs de ballast et tas de gravier épars
    const m = add(new THREE.DodecahedronGeometry(trr(0.08, 0.2), 0), trMat(null, 1, 0).clone(), cx + trr(-1, 1) * (t.w / 2 - 0.3), EMB_H + 0.02, t.y + trr(0.3, t.h - 0.3), false);
    m.material.color.set(trnd() < .5 ? 0x7b756a : 0x5f5a50); m.scale.y = 0.6; m.rotation.set(trr(0, 3), trr(0, 3), 0);
  }
  for(let i = 0; i < 34; i++){   // rochers clairs et sombres semés sur les talus
    const sg = trnd() < 0.5 ? -1 : 1, d = trr(0.3, SLOPE_W - 0.5), z = t.y + trr(0.5, t.h - 0.5), x = sg < 0 ? t.x - d : t.x + t.w + d;
    const m = add(new THREE.DodecahedronGeometry(trr(0.22, 0.6), 0), trMat(null, 1, 0).clone(), x, slopeProfile(sg, d, z) + 0.06, z);
    m.material.color.set([0x8a8272, 0x6c675c, 0x9a917c, 0x58534a][Math.floor(trnd() * 4)]); m.scale.set(1, trr(0.6, 1), 1); m.rotation.set(trr(0, 3), trr(0, 3), 0);
  }
}
// Pont : tablier à 5″ posé sur les deux remblais (il déborde de 0,4″ dessus) ; passage libre dessous (le tablier repose sur les deux remblais)
function trainBridge(add, t){
  const cx = t.x + t.w / 2, cz = t.y + t.h / 2, L = t.h + 0.8, deckTop = trMat(trainTopTex(t.w, L, true), 0.7, 0.2), gm = trMat(girderTex(), 0.6, 0.3), sm = trMat(stoneTex(), 1, 0);
  add(new THREE.BoxGeometry(t.w, 0.5, L), [gm, gm, deckTop, gm, gm, gm], cx, EMB_H - 0.25, cz);
  trainRails(add, Object.assign({}, t, {h:L, y:t.y - 0.4}), EMB_H);
  for(let x = t.x + 1.5; x < t.x + t.w; x += 3){ add(new THREE.BoxGeometry(0.3, 0.45, t.h), gm, x, EMB_H - 0.72, cz, false); }   // poutres transversales sous le tablier
  for(let z = t.y + 1.2; z < t.y + t.h; z += 2.4){ add(new THREE.BoxGeometry(t.w, 0.2, 0.2), gm, cx, EMB_H - 0.6, z, false); }
  [-1, 1].forEach(sg => {   // poutres latérales treillis au-dessus du tablier
    const x = cx + sg * (t.w / 2 - 0.15);
    add(new THREE.BoxGeometry(0.3, 0.16, L), gm, x, EMB_H + 0.95, cz, false); add(new THREE.BoxGeometry(0.3, 0.16, L), gm, x, EMB_H + 0.15, cz, false);
    for(let z = t.y - 0.3; z <= t.y + t.h + 0.3; z += 1.25) add(new THREE.BoxGeometry(0.1, 0.8, 0.1), gm, x, EMB_H + 0.55, z, false);
    for(let z = t.y - 0.3; z < t.y + t.h - 0.9; z += 1.25){ const d = add(new THREE.BoxGeometry(0.08, 0.08, 1.5), gm, x, EMB_H + 0.55, z + 0.62, false); d.rotation.x = (Math.floor((z - t.y) / 1.25) % 2 ? 1 : -1) * 0.5; }
  });
}
// Gun Battery : canon sur socle de 50 mm (rayon 1″) au centre du wagon central, entouré de sacs de sable
function trainBattery(add){
  const b = G.train.battery, top = WG_TOP, metal = new THREE.MeshStandardMaterial({color:0x2c2f34, roughness:0.4, metalness:0.7}), brass = new THREE.MeshStandardMaterial({color:0xb08a3c, roughness:0.35, metalness:0.8}), sand = mat3(0x9b8a62, 1);
  add(new THREE.CylinderGeometry(b.r, b.r + 0.05, 0.3, 28), mat3(0x3a3d42, 0.5), b.x, top + 0.15, b.y);
  add(new THREE.TorusGeometry(b.r - 0.05, 0.05, 8, 28).rotateX(Math.PI / 2), brass, b.x, top + 0.31, b.y, false);
  for(let i = 0; i < 12; i++){ const a = i / 12 * Math.PI * 2; if(Math.cos(a) > 0.8) continue; const m = add(new THREE.BoxGeometry(0.42, 0.22, 0.26), sand, b.x + Math.cos(a) * (b.r + 0.18), top + 0.11, b.y + Math.sin(a) * (b.r + 0.18)); m.rotation.y = -a + Math.PI / 2; }
  add(new THREE.BoxGeometry(1.3, 0.5, 0.9), metal, b.x, top + 0.55, b.y);                                                                       // affût
  [-1, 1].forEach(sg => add(new THREE.BoxGeometry(1.2, 0.55, 0.12), metal, b.x, top + 0.95, b.y + sg * 0.5));                                   // flasques
  const barrel = add(new THREE.CylinderGeometry(0.3, 0.38, 3.6, 18).rotateZ(Math.PI / 2), metal, b.x + 1.2, top + 1.05, b.y); barrel.rotation.z = 0.08;
  add(new THREE.CylinderGeometry(0.4, 0.4, 0.25, 18).rotateZ(Math.PI / 2), brass, b.x + 2.95, top + 1.12, b.y);                               // bouche
  [0.2, 0.9, 1.6, 2.3].forEach(dx => add(new THREE.CylinderGeometry(0.4, 0.4, 0.1, 18).rotateZ(Math.PI / 2), brass, b.x + dx + 0.3, top + 1.05 + dx * 0.0, b.y, false));
  add(new THREE.SphereGeometry(0.4, 14, 10), metal, b.x - 0.7, top + 1.05, b.y);                                                                // culasse
  [-1, 1].forEach(sg => add(new THREE.CylinderGeometry(0.4, 0.4, 0.12, 18).rotateX(Math.PI / 2), mat3(0x1b1c1f, 0.5), b.x, top + 0.55, b.y + sg * 0.62, false));   // roues
}
// Attelage entre deux wagons : barre à vis centrale, crochets, anneaux et deux chaînes de sécurité en caténaire
function trainCoupling(add, cx, z0, z1){
  const y = EMB_H + 0.55, L = z1 - z0, mid = (z0 + z1) / 2, steel = new THREE.MeshStandardMaterial({color:0x3a3d42, roughness:0.45, metalness:0.65}), dark = mat3(0x1b1c1f, 0.5), rust = new THREE.MeshStandardMaterial({color:0x6a4a30, roughness:0.7, metalness:0.5});
  [[z0 + 0.3, mid - 0.45], [mid + 0.45, z1 - 0.3]].forEach(([a, b]) => add(new THREE.BoxGeometry(0.16, 0.16, b - a), steel, cx, y, (a + b) / 2, false));   // deux demi-barres
  add(new THREE.CylinderGeometry(0.17, 0.17, 0.9, 10).rotateX(Math.PI / 2), rust, cx, y, mid, false);                                                          // manchon à vis
  [-0.4, 0.4].forEach(dz => add(new THREE.CylinderGeometry(0.24, 0.24, 0.07, 10).rotateX(Math.PI / 2), dark, cx, y, mid + dz, false));
  [[z0, 1], [z1, -1]].forEach(([z, sg]) => {                                                                                                                  // crochets et anneaux d'attelage
    add(new THREE.BoxGeometry(0.34, 0.24, 0.5), dark, cx, y, z + sg * 0.28, false);
    const r = add(new THREE.TorusGeometry(0.2, 0.05, 8, 14), steel, cx, y, z + sg * 0.68, false); r.rotation.y = Math.PI / 2;
    const h = add(new THREE.TorusGeometry(0.16, 0.05, 8, 12, Math.PI * 1.5), steel, cx, y - 0.03, z + sg * 0.5, false); h.rotation.set(0, Math.PI / 2, 0);
  });
  const lg = new THREE.TorusGeometry(0.09, 0.025, 6, 10);
  [-0.55, 0.55].forEach(dx => { const n = Math.max(8, Math.round(L / 0.2)); for(let i = 0; i <= n; i++){ const f = i / n, z = z0 + 0.2 + f * (L - 0.4), sag = 0.9 * 4 * f * (1 - f), m = add(lg, steel, cx + dx, y - 0.12 - sag, z, false); m.rotation.set(i % 2 ? Math.PI / 2 : 0, Math.PI / 2, 0); } });   // chaînes de sécurité qui pendent
}
function trainWagon(add, t){
  const cx = t.x + t.w / 2, cz = t.y + t.h / 2, bh = WG_TOP - WG_BODY0, wg = G.train && G.train.wagons.find(w => w.id === t.wid);
  const side = trMat(wagonSideTex(t.h, t.wid, 0), 0.55, 0.3), end = trMat(wagonEndTex(), 0.55, 0.3), roof = trMat(wagonRoofTex(t.h), 0.75, 0.2), under = mat3(0x1d1f22, 0.6);
  add(new THREE.BoxGeometry(t.w, bh, t.h), [side, side, roof, under, end, end], cx, WG_BODY0 + bh / 2, cz);
  const steel = new THREE.MeshStandardMaterial({color:0x3a3d42, roughness:0.45, metalness:0.6}), dark = mat3(0x1b1c1f, 0.5);
  add(new THREE.BoxGeometry(t.w * 0.7, 0.28, t.h * 0.94), dark, cx, WG_BODY0 - 0.08, cz, false);                                                     // châssis
  [-1, 1].forEach(sg => { const o = (t.h / 2 - 2.0) * sg;                                                                                              // bogies et roues
    add(new THREE.BoxGeometry(t.w * 0.85, 0.2, 1.7), dark, cx, EMB_H + 0.12, cz + o, false);
    [-0.65, 0.65].forEach(dz => [-1, 1].forEach(sx => { const wh = add(new THREE.CylinderGeometry(0.34, 0.34, 0.14, 18).rotateZ(Math.PI / 2), steel, cx + sx * TR_GAUGE, EMB_H + 0.34, cz + o + dz, false); wh.castShadow = true; add(new THREE.CylinderGeometry(0.1, 0.1, 0.18, 8).rotateZ(Math.PI / 2), dark, cx + sx * TR_GAUGE, EMB_H + 0.34, cz + o + dz, false); }));
  });
  [-1, 1].forEach(sg => [-1.6, 1.6].forEach(dx => add(new THREE.CylinderGeometry(0.22, 0.22, 0.32, 14).rotateX(Math.PI / 2), steel, cx + dx, EMB_H + 0.65, cz + sg * (t.h / 2 + 0.16), false)));   // tampons
  const nx = G.train && G.train.wagons.find(w => w.id === t.wid + 1); if(nx) trainCoupling(add, cx, t.y + t.h, nx.y);   // attelage vers le wagon suivant
  [-1, 1].forEach(sg => {                                                                                                                                 // échelles de chaque côté
    const x = sg < 0 ? t.x - 0.08 : t.x + t.w + 0.08, z = cz + Math.min(3.3, t.h / 2 - 1.4);
    [-0.32, 0.32].forEach(dz => add(new THREE.BoxGeometry(0.07, WG_TOP - EMB_H + 0.2, 0.07), steel, x, EMB_H + (WG_TOP - EMB_H + 0.2) / 2, z + dz, false));
    for(let y = EMB_H + 0.2; y < WG_TOP + 0.1; y += 0.26) add(new THREE.BoxGeometry(0.07, 0.06, 0.7), steel, x, y, z, false);
  });
  const lip = mat3(0x30332f, 0.6);                                                                                                                       // rebord de toit bas
  add(new THREE.BoxGeometry(t.w, 0.1, 0.1), lip, cx, WG_TOP + 0.05, t.y + 0.05, false); add(new THREE.BoxGeometry(t.w, 0.1, 0.1), lip, cx, WG_TOP + 0.05, t.y + t.h - 0.05, false);
  add(new THREE.BoxGeometry(0.1, 0.1, t.h), lip, t.x + 0.05, WG_TOP + 0.05, cz, false); add(new THREE.BoxGeometry(0.1, 0.1, t.h), lip, t.x + t.w - 0.05, WG_TOP + 0.05, cz, false);
  [-1, 1].forEach(sg => { const z = cz + sg * (t.h / 2 - 2.0);                                                                                           // trappes et évents
    add(new THREE.BoxGeometry(1.3, 0.09, 1.0), steel, cx, WG_TOP + 0.045, z, false); add(new THREE.CylinderGeometry(0.22, 0.26, 0.2, 10), dark, cx + 1.4, WG_TOP + 0.1, z, false); });
  if(wg) wg.doors.forEach(d => {                                                                                                                         // porte : rouge = verrouillée, verte = ouverte
    const m = add(new THREE.BoxGeometry(0.14, 1.0, 1.4), new THREE.MeshStandardMaterial({color:0xe05555, roughness:0.45, metalness:0.2}), d.x + (d.x < cx ? -0.07 : 0.07), WG_BODY0 + bh / 2, d.y, false);
    R3.trainDoors.push({mesh:m, door:d});
  });
}
