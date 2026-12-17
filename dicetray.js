'use strict';
// ===== Piste à dés hexagonale en cuir, vue de dessus, toujours visible en bas à droite =====
// Appelée par showDice (engine.js) avec les vrais dés du jet : simple animation, les règles ne changent pas.
// Chaque jet est une vraie simulation de corps rigides (gravité, rebonds, frottement, chocs entre dés) :
// on la calcule d'abord en entier, on lit quelle face finit en haut, puis on fait pivoter le dé dans son propre repère
// (une symétrie du cube, invisible) pour que cette face porte la valeur tirée. Le dé rejoué roule donc vraiment jusqu'à son résultat.
// Tous les dés sont lancés ; ceux qui ne comptent pas dans le total s'estompent une fois arrêtés.
const DiceTray = (() => {
  if(typeof THREE === 'undefined' || typeof document === 'undefined') return {roll(){}};
  const W = 300, H = 262, PLATE = 30, DPR = Math.min(2, window.devicePixelRatio || 1);
  const DIE = 2.25;                                 // grosseur des dés par rapport à la piste (1 = taille d'origine)
  const dieFor = n => n <= 4 ? DIE : n <= 6 ? 1.5 : 1.25;   // au-delà de quatre dés ils ne tiennent plus à plat : on les réduit
  let die = DIE;                                    // grosseur du jet en cours
  const HW = 7.4, HH = HW * H / W;                  // demi-largeur / demi-hauteur du plancher visible, en unités de piste (une unité = un dé / DIE)
  const RI = 5, RO = 6.35, AP = RI * Math.cos(Math.PI / 6);   // hexagone « à plat » : fond en suédine (RI), rebord en cuir (RO)
  const OUT_COL = {success:'#9fdc8a', fail:'#ff8673', ooa:'#ff8673', down:'#ffb45e', minorDown:'#ffb45e', minor:'#f1d38c', none:'#d8cfb8'};
  const reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => 1 - Math.pow(1 - t, 3);
  const esc = s => String(s).replace(/[&<>"]/g, ch => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;'})[ch]);

  // ---------- dessin du plateau (texture posée sur le plan du sol) ----------
  const LIGHT = [-.54, -.84];                       // lumière venant du haut-gauche de l'écran (comme la lampe 3D)
  const hex = (g, R, keep = false) => { if(!keep) g.beginPath(); for(let i = 0; i < 6; i++){ const a = i * Math.PI / 3; g[i ? 'lineTo' : 'moveTo'](R * Math.cos(a), R * Math.sin(a)); } g.closePath(); };
  const P = (R, deg) => [R * Math.cos(deg * Math.PI / 180), R * Math.sin(deg * Math.PI / 180)];
  function grain(g, k, x0, y0, w, h, n, size, light, dark){   // grain du cuir : petites taches claires et sombres
    for(let i = 0; i < n; i++){ g.fillStyle = Math.random() < .5 ? light : dark; const s = size * rnd(.4, 1.2);
      g.beginPath(); g.ellipse(rnd(x0, x0 + w), rnd(y0, y0 + h), s, s * rnd(.5, 1), rnd(0, 3.14), 0, 7); g.fill(); }
  }
  function paintTray(){
    const CW = Math.round(W * 2), CH = Math.round(H * 2), k = CW / (2 * HW);
    const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH; const g = cv.getContext('2d');
    g.setTransform(k, 0, 0, k, CW / 2, CH / 2); g.lineJoin = 'round'; g.lineCap = 'round';
    const leather = (f, a = 1) => `rgba(${Math.round(205 * f)},${Math.round(191 * f)},${Math.round(162 * f)},${a})`;
    const ear = (deg, grow = 0) => {   // oreille pincée au coin : les deux rabats se rejoignent et sont pressionnés
      g.save(); g.rotate(deg * Math.PI / 180); g.beginPath();
      g.moveTo(RO - .55, -.5 - grow); g.lineTo(RO + .42 + grow, -.38 - grow); g.quadraticCurveTo(RO + .72 + grow, 0, RO + .42 + grow, .38 + grow); g.lineTo(RO - .55, .5 + grow); g.closePath(); g.restore();
    };
    // ombre portée de toute la piste sur l'écran
    g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = .45 * k; g.shadowOffsetY = .22 * k; g.fillStyle = leather(.6);
    hex(g, RO); g.fill(); for(let i = 0; i < 6; i++){ ear(i * 60); g.fill(); } g.restore();
    // rebords : un trapèze par côté, éclairé selon son orientation
    for(let i = 0; i < 6; i++){
      const m = 30 + 60 * i, ox = Math.cos(m * Math.PI / 180), oz = Math.sin(m * Math.PI / 180), lit = -(ox * LIGHT[0] + oz * LIGHT[1]);
      const a = P(RI, m - 30), b = P(RI, m + 30), c = P(RO, m + 30), d = P(RO, m - 30);
      const gr = g.createLinearGradient(ox * RI, oz * RI, ox * RO * .866, oz * RO * .866), f = .93 + .13 * lit;
      gr.addColorStop(0, leather(f * .78)); gr.addColorStop(.18, leather(f * .9)); gr.addColorStop(.75, leather(f)); gr.addColorStop(1, leather(f * 1.04));
      g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.lineTo(...c); g.lineTo(...d); g.closePath(); g.fillStyle = gr; g.fill();
    }
    g.save(); hex(g, RO); hex(g, RI, true); g.clip('evenodd'); grain(g, k, -RO, -RO, 2 * RO, 2 * RO, 2600, .05, 'rgba(255,250,238,.1)', 'rgba(70,55,35,.12)'); g.restore();
    // plis des coins (du coin du fond jusqu'à l'oreille), un côté dans l'ombre
    for(let i = 0; i < 6; i++){
      const deg = i * 60, [ix, iz] = P(RI, deg), [ex, ez] = P(RO, deg), [lx, lz] = P(RO - .2, deg - 7), [rx, rz] = P(RO - .2, deg + 7);
      const shadeL = (Math.cos((deg - 30) * Math.PI / 180) * LIGHT[0] + Math.sin((deg - 30) * Math.PI / 180) * LIGHT[1]) > 0;
      g.beginPath(); g.moveTo(ix, iz); g.lineTo(ex, ez); g.lineTo(...(shadeL ? [lx, lz] : [rx, rz])); g.closePath(); g.fillStyle = 'rgba(60,45,30,.16)'; g.fill();
      g.beginPath(); g.moveTo(ix, iz); g.lineTo(ex, ez); g.strokeStyle = 'rgba(70,58,44,.55)'; g.lineWidth = .035; g.stroke();
    }
    // oreilles, tranche grise, surpiqûres, pressions
    for(let i = 0; i < 6; i++){
      const deg = i * 60;
      ear(deg); g.fillStyle = leather(.97); g.fill(); g.strokeStyle = '#5d5852'; g.lineWidth = .06; g.stroke();
      g.save(); g.rotate(deg * Math.PI / 180);
      g.beginPath(); g.moveTo(RO - .45, 0); g.lineTo(RO + .55, 0); g.strokeStyle = 'rgba(80,66,48,.45)'; g.lineWidth = .03; g.stroke();   // pli de l'oreille
      const sx = RO + .08, gs = g.createRadialGradient(sx - .06, -.07, .02, sx, 0, .22);
      gs.addColorStop(0, '#ffffff'); gs.addColorStop(.45, '#c9ccd0'); gs.addColorStop(.85, '#7d8187'); gs.addColorStop(1, '#4b4e53');
      g.beginPath(); g.arc(sx, 0, .21, 0, 7); g.fillStyle = gs; g.fill(); g.strokeStyle = 'rgba(30,30,32,.6)'; g.lineWidth = .025; g.stroke();
      g.beginPath(); g.arc(sx, 0, .1, 0, 7); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = .02; g.stroke();
      g.restore();
    }
    hex(g, RO); g.strokeStyle = '#5d5852'; g.lineWidth = .07; g.stroke();   // tranche teintée gris foncé
    g.save(); hex(g, RO - .2); g.setLineDash([.15, .09]); g.strokeStyle = 'rgba(252,248,238,.92)'; g.lineWidth = .045; g.stroke();
    g.lineDashOffset = .02; g.strokeStyle = 'rgba(90,75,55,.25)'; g.lineWidth = .02; g.translate(.012, .018); g.stroke(); g.restore();
    // fond en suédine : grain fin, ombre intérieure au pied des rebords, couture sombre
    const fw = Math.ceil(2 * RI * k), fk = document.createElement('canvas'); fk.width = fk.height = fw; const fg = fk.getContext('2d'), id = fg.createImageData(fw, fw);
    for(let j = 0; j < fw; j++) for(let i = 0; i < fw; i++){ const n = (Math.random() - .5) * 14 + Math.sin(i * .045 + j * .02) * 2.5 + Math.sin(j * .07 - i * .015) * 2, p = (j * fw + i) * 4;
      id.data[p] = 178 + n; id.data[p + 1] = 160 + n; id.data[p + 2] = 131 + n; id.data[p + 3] = 255; }
    fg.putImageData(id, 0, 0);
    g.save(); hex(g, RI); g.clip(); g.drawImage(fk, -RI, -RI, 2 * RI, 2 * RI);
    for(let i = 0; i < 7; i++){ const rg = g.createRadialGradient(rnd(-3, 3), rnd(-3, 3), 0, 0, 0, rnd(2, 4)); rg.addColorStop(0, `rgba(${Math.random() < .5 ? '255,245,225,.06' : '60,45,30,.06'})`); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(-RI, -RI, 2 * RI, 2 * RI); }
    g.shadowColor = 'rgba(35,25,15,.55)'; g.shadowBlur = .35 * k; g.shadowOffsetX = -LIGHT[0] * .12 * k; g.shadowOffsetY = -LIGHT[1] * .12 * k;
    g.beginPath(); g.rect(-HW * 2, -HH * 2, HW * 4, HH * 4); hex(g, RI, true); g.fillStyle = '#000'; g.fill('evenodd');
    g.restore();
    hex(g, RI); g.strokeStyle = '#57504a'; g.lineWidth = .06; g.stroke();
    return cv;
  }

  // ---------- dés ----------
  const RND = .12, CI = .5 - RND, IINV = 6;   // dé de côté 1, arrondi RND ; cube plein de masse 1 : I = m·s²/6
  const FACE_V = [3, 4, 1, 6, 2, 5];          // faces de BoxGeometry : +x −x +y −y +z −z (opposées = 7)
  const FACE_N = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(a => new THREE.Vector3(...a));
  const PIP = {1:[4], 2:[0, 8], 3:[0, 4, 8], 4:[0, 2, 6, 8], 5:[0, 2, 4, 6, 8], 6:[0, 2, 3, 5, 6, 8]};
  const texCache = {};
  function faceTex(v, num){
    const key = (num ? 'n' : 'p') + v; if(texCache[key]) return texCache[key];
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    const gr = g.createRadialGradient(54, 50, 10, 64, 64, 96); gr.addColorStop(0, '#fbf9f3'); gr.addColorStop(1, '#e6e1d4'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    if(!num) for(const p of PIP[v] || []){
      const x = 64 + (p % 3 - 1) * 33, y = 64 + ((p / 3 | 0) - 1) * 33, pg = g.createRadialGradient(x + 2.5, y + 2.5, 1, x, y, 11);
      pg.addColorStop(0, '#2a2a2a'); pg.addColorStop(.75, '#0e0e0e'); pg.addColorStop(1, '#000');
      g.beginPath(); g.arc(x, y, 11, 0, 7); g.fillStyle = pg; g.fill();
      g.beginPath(); g.arc(x, y, 11.5, Math.PI * .9, Math.PI * 1.7); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 1.5; g.stroke();   // bord du creux, côté lumière
    }
    else { g.fillStyle = '#111'; g.font = '700 64px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(v), 64, 68); if(v === 6 || v === 9){ g.fillRect(44, 104, 40, 6); } }
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return texCache[key] = t;
  }
  function roundedBox(){   // cube aux arêtes arrondies : chaque sommet est ramené sur une sphère autour du cube intérieur
    const geo = new THREE.BoxGeometry(1, 1, 1, 6, 6, 6), pos = geo.attributes.position, nor = geo.attributes.normal, p = new THREE.Vector3(), q = new THREE.Vector3();
    for(let i = 0; i < pos.count; i++){
      p.fromBufferAttribute(pos, i); q.set(clamp(p.x, -CI, CI), clamp(p.y, -CI, CI), clamp(p.z, -CI, CI));
      const n = p.sub(q); if(n.lengthSq() < 1e-9) continue; n.normalize(); nor.setXYZ(i, n.x, n.y, n.z); q.addScaledVector(n, RND); pos.setXYZ(i, q.x, q.y, q.z);
    }
    return geo;
  }

  // ---------- physique : corps rigides, contacts par sphères aux coins du cube intérieur ----------
  const CAM_H = 24, G = -80, STEP = 1 / 240, REC = 4, MAX_T = 6;   // gravité un peu ralentie pour qu'on voie le jet dans une si petite piste
  const UP = new THREE.Vector3(0, 1, 0), CORNERS = [];
  for(const x of [-1, 1]) for(const y of [-1, 1]) for(const z of [-1, 1]) CORNERS.push(new THREE.Vector3(x * CI, y * CI, z * CI));
  const WALLS = Array.from({length:6}, (_, i) => { const m = (30 + 60 * i) * Math.PI / 180; return new THREE.Vector3(-Math.cos(m), 0, -Math.sin(m)); });   // normales tournées vers l'intérieur
  const _r = new THREE.Vector3(), _r2 = new THREE.Vector3(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _t = new THREE.Vector3(), _rn = new THREE.Vector3(), _rn2 = new THREE.Vector3(), _pt = new THREE.Vector3(), _n = new THREE.Vector3(), _l = new THREE.Vector3(), _c = new THREE.Vector3(), _q = new THREE.Quaternion(), _qi = new THREE.Quaternion();

  function hit(b, pt, n, e, mu){   // impulsion d'un dé contre le décor (fond ou rebord), avec frottement de Coulomb
    _r.subVectors(pt, b.p); _v.crossVectors(b.w, _r).add(b.v);
    const vn = _v.dot(n); if(vn >= 0) return;
    _rn.crossVectors(_r, n); const j = -(1 + (vn < -1.5 ? e : 0)) * vn / (1 + IINV * _rn.lengthSq());
    b.v.addScaledVector(n, j); b.w.addScaledVector(_rn, IINV * j);
    _v.crossVectors(b.w, _r).add(b.v); _t.copy(_v).addScaledVector(n, -_v.dot(n)); const tl = _t.length();
    if(tl > 1e-6){ _t.divideScalar(tl); _rn.crossVectors(_r, _t); const jt = Math.min(tl / (1 + IINV * _rn.lengthSq()), mu * j); b.v.addScaledVector(_t, -jt); b.w.addScaledVector(_rn, -IINV * jt); }
  }
  function hit2(a, b, pt, n, pen){   // choc entre deux dés ; n va de b vers a
    a.p.addScaledVector(n, pen * .5); b.p.addScaledVector(n, -pen * .5);
    _r.subVectors(pt, a.p); _r2.subVectors(pt, b.p);
    _v.crossVectors(a.w, _r).add(a.v); _v2.crossVectors(b.w, _r2).add(b.v); _v.sub(_v2);
    const vn = _v.dot(n); if(vn >= 0) return;
    if(vn < -.3){ a.sleep = b.sleep = false; a.still = b.still = 0; }
    _rn.crossVectors(_r, n); _rn2.crossVectors(_r2, n);
    const j = -(1 + (vn < -1.5 ? .4 : 0)) * vn / (2 + IINV * (_rn.lengthSq() + _rn2.lengthSq()));
    a.v.addScaledVector(n, j); a.w.addScaledVector(_rn, IINV * j); b.v.addScaledVector(n, -j); b.w.addScaledVector(_rn2, -IINV * j);
    _v.crossVectors(a.w, _r).add(a.v); _v2.crossVectors(b.w, _r2).add(b.v); _v.sub(_v2); _t.copy(_v).addScaledVector(n, -_v.dot(n)); const tl = _t.length();
    if(tl > 1e-6){ _t.divideScalar(tl); _rn.crossVectors(_r, _t); _rn2.crossVectors(_r2, _t);
      const jt = Math.min(tl / (2 + IINV * (_rn.lengthSq() + _rn2.lengthSq())), .3 * j);
      a.v.addScaledVector(_t, -jt); a.w.addScaledVector(_rn, -IINV * jt); b.v.addScaledVector(_t, jt); b.w.addScaledVector(_rn2, IINV * jt); }
  }
  function corners(b){ for(let i = 0; i < 8; i++) b.c[i].copy(CORNERS[i]).applyQuaternion(b.q).add(b.p); }
  function pair(a, b){   // coins (sphères) de a contre le cube arrondi b
    _qi.copy(b.q).invert();
    for(const c of a.c){
      _l.copy(c).sub(b.p).applyQuaternion(_qi); _c.set(clamp(_l.x, -CI, CI), clamp(_l.y, -CI, CI), clamp(_l.z, -CI, CI));
      _n.subVectors(_l, _c); let d = _n.length();
      if(d >= 2 * RND) continue;
      if(d > 1e-6) _n.divideScalar(d);
      else { const ax = ['x', 'y', 'z'].reduce((m, k) => CI - Math.abs(_l[k]) < CI - Math.abs(_l[m]) ? k : m, 'x'); _n.set(0, 0, 0); _n[ax] = Math.sign(_l[ax]) || 1; d = -(CI - Math.abs(_l[ax])); }
      _n.applyQuaternion(b.q); _pt.copy(c).addScaledVector(_n, -RND);
      hit2(a, b, _pt, _n.clone(), 2 * RND - d); corners(a); corners(b);
    }
  }
  function step(bodies){
    const dt = STEP;
    for(const b of bodies){ if(b.sleep) continue;
      b.v.y += G * dt; b.p.addScaledVector(b.v, dt);
      _q.set(b.w.x * dt * .5, b.w.y * dt * .5, b.w.z * dt * .5, 0).multiply(b.q); b.q.set(b.q.x + _q.x, b.q.y + _q.y, b.q.z + _q.z, b.q.w + _q.w).normalize();
    }
    for(let it = 0; it < 3; it++){
      for(const b of bodies){ if(b.sleep) continue;
        corners(b); let pen = 0; if(!it) b.ground = false;
        for(const c of b.c) if(c.y < RND){ pen = Math.max(pen, RND - c.y); _pt.set(c.x, c.y - RND, c.z); hit(b, _pt, UP, .32, .5); b.ground = true; }
        b.p.y += pen;
        for(const n of WALLS){ corners(b); let wp = 0;
          for(const c of b.c){ const s = n.dot(c) + AP / die; if(s < RND){ wp = Math.max(wp, RND - s); _pt.copy(c).addScaledVector(n, -RND); hit(b, _pt, n, .45, .25); } }
          b.p.addScaledVector(n, wp); }
      }
      for(const b of bodies) corners(b);
      for(let i = 0; i < bodies.length; i++) for(let j = i + 1; j < bodies.length; j++){
        const a = bodies[i], b = bodies[j]; if(a.sleep && b.sleep) continue;
        const d = a.p.distanceTo(b.p); if(d > 1.8) continue;
        pair(a, b); pair(b, a);
        const d2 = a.p.distanceTo(b.p); if(d2 < 1){ _n.subVectors(a.p, b.p).divideScalar(d2 || 1); _pt.addVectors(a.p, b.p).multiplyScalar(.5); hit2(a, b, _pt, _n.clone(), 1 - d2); }   // garde-fou : arêtes croisées
      }
    }
    for(const b of bodies){ if(b.sleep) continue;
      if(b.ground){ const slow = b.v.lengthSq() < .36 && b.w.lengthSq() < 4; b.w.multiplyScalar(Math.exp(-(slow ? 4 : 1.2) * dt)); if(slow) b.v.multiplyScalar(Math.exp(-4 * dt)); }
      if(b.ground && b.v.lengthSq() < .04 && b.w.lengthSq() < .36){ if((b.still += dt) > .25){ b.sleep = true; b.v.set(0, 0, 0); b.w.set(0, 0, 0); } }
      else b.still = 0;
    }
  }
  const topFace = q => { let best = 0, bd = -2; FACE_N.forEach((n, f) => { const d = _v.copy(n).applyQuaternion(q).y; if(d > bd){ bd = d; best = f; } }); return [best, bd]; };
  // lance n dés depuis un bord pris au hasard, enregistre la trajectoire à 60 images/s ; recommence si un dé finit penché sur un autre
  function simulate(n){
    let rec; die = dieFor(n);
    for(let attempt = 0; attempt < 8; attempt++){
      const th = rnd(0, Math.PI * 2), dx = -Math.cos(th), dz = -Math.sin(th), px = -dz, pz = dx, big = die > 2, rows = big ? Math.ceil(n / 2) : n > 4 ? 2 : 1, per = Math.ceil(n / rows);   // gros dés : deux de front au plus, la piste ne fait guère que quatre dés de large
      const bodies = Array.from({length:n}, (_, i) => {
        const row = Math.floor(i / per), col = i % per, cnt = Math.min(per, n - row * per), side = (col - (cnt - 1) / 2) * 1.2 + rnd(-.1, .1), back = big ? .9 - row * 1.15 : 3 / die - row * 1.1;
        const sp = big ? rnd(6.5, 9) : rnd(9, 12.5), w = new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(14, 28));
        return {p:new THREE.Vector3(-dx * back + px * side, rnd(2.4, 3.4), -dz * back + pz * side),
          q:new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(0, 6.28), rnd(0, 6.28), rnd(0, 6.28))),
          v:new THREE.Vector3(dx * sp + px * rnd(-2.5, 2.5), rnd(-.5, 2), dz * sp + pz * rnd(-2.5, 2.5)), w, sleep:false, still:0, ground:false, c:CORNERS.map(() => new THREE.Vector3())};
      });
      rec = bodies.map(() => []);
      const save = () => bodies.forEach((b, i) => rec[i].push(b.p.x, b.p.y, b.p.z, b.q.x, b.q.y, b.q.z, b.q.w));
      save();
      let s = 0; for(; s < MAX_T / STEP; s++){ step(bodies); if((s + 1) % REC === 0) save(); if(bodies.every(b => b.sleep)) break; }
      if(s % REC) save();
      const tops = bodies.map(b => topFace(b.q));
      if(tops.every(([, d]) => d > .985) || attempt === 7) return {rec, tops:tops.map(t => t[0]), frames:rec[0].length / 7};
    }
  }

  // ---------- scène ----------
  let host, plate, renderer, scene, camera, floor, meshes = [], cur = null, queue = [], raf = 0, idleShown = false;
  function ensure(){
    if(host) return !!renderer;
    host = document.createElement('div'); host.id = 'diceTray'; host.setAttribute('aria-hidden', 'true');
    host.style.cssText = `position:fixed;right:12px;bottom:12px;width:${W}px;height:${H + PLATE}px;z-index:26;pointer-events:none;user-select:none`;
    plate = document.createElement('div');
    plate.style.cssText = `position:absolute;left:50%;bottom:0;transform:translateX(-50%);max-width:${W - 16}px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;background:rgba(30,16,6,.93);border:1px solid #b8924a;border-radius:3px;padding:3px 10px;font:600 12px Georgia,serif;color:#f1d38c;box-shadow:0 4px 12px rgba(0,0,0,.5);line-height:1.35`;
    host.appendChild(plate); document.body.appendChild(host);
    const place = () => { host.style.bottom = innerWidth < 1100 ? '100px' : '12px'; host.style.transform = innerWidth < 640 ? 'scale(.72)' : ''; host.style.transformOrigin = 'bottom right'; };
    addEventListener('resize', place); place();
    try { renderer = new THREE.WebGLRenderer({antialias:true, alpha:true}); }
    catch(e){ renderer = null; plate.textContent = 'Piste à dés indisponible (WebGL)'; return false; }
    renderer.setPixelRatio(DPR); renderer.setSize(W, H); renderer.outputEncoding = THREE.sRGBEncoding; renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.cssText = 'display:block;position:absolute;left:0;top:0';
    host.insertBefore(renderer.domElement, plate);
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(2 * Math.atan(HH / DIE / CAM_H) * 180 / Math.PI, W / H, 1, 60);
    camera.position.set(0, CAM_H, 0); camera.up.set(0, 0, -1); camera.lookAt(0, 0, 0);   // vue de dessus, +z vers le bas de l'écran
    scene.add(new THREE.AmbientLight(0xffffff, .5));
    const sun = new THREE.DirectionalLight(0xffffff, .62); sun.position.set(LIGHT[0] * 6, 12, LIGHT[1] * 6); sun.castShadow = true;
    Object.assign(sun.shadow.camera, {left:-8, right:8, top:8, bottom:-8, near:1, far:30}); sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 3; sun.shadow.bias = -.0015;
    scene.add(sun);
    const tex = new THREE.CanvasTexture(paintTray()); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 4;
    floor = new THREE.Mesh(new THREE.PlaneGeometry(2 * HW, 2 * HH).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({map:tex, transparent:true}));
    floor.receiveShadow = true; scene.add(floor); zoom(DIE);
    const geo = roundedBox();
    for(let i = 0; i < 8; i++){
      const mats = FACE_V.map(v => new THREE.MeshStandardMaterial({map:faceTex(v), roughness:.32, metalness:0, transparent:true}));
      const m = new THREE.Mesh(geo, mats); m.castShadow = true; m.visible = false; m.userData.mats = mats; scene.add(m); meshes.push(m);
    }
    return true;
  }
  // la piste garde sa taille à l'écran : c'est le monde (en tailles de dé) qui rétrécit autour des dés
  function zoom(d){ floor.scale.set(1 / d, 1, 1 / d); camera.fov = 2 * Math.atan(HH / d / CAM_H) * 180 / Math.PI; camera.updateProjectionMatrix(); }
  function idle(){ if(idleShown || cur) return; idleShown = true; plate.innerHTML = '<span style="opacity:.75">Piste à dés</span>'; renderer.render(scene, camera); }

  const QA = new THREE.Quaternion(), QB = new THREE.Quaternion();
  function start(job){
    const n = job.vals.length, sim = simulate(n); zoom(die);
    job.sim = sim; job.fix = []; job.t0 = performance.now(); job.dur = (sim.frames - 1) / 60 * 1000; job.settled = 0;
    if(reduce()) job.t0 -= job.dur;
    meshes.forEach((m, i) => {
      m.visible = i < n; if(i >= n) return;
      const top = sim.tops[i], mats = m.userData.mats, v = job.vals[i];
      if(job.d6){ FACE_V.forEach((fv, f) => { mats[f].map = faceTex(fv); });
        job.fix[i] = new THREE.Quaternion().setFromUnitVectors(FACE_N[FACE_V.indexOf(v)], FACE_N[top]); }   // symétrie du cube : la face tirée prend la place de celle qui finit en haut
      else { const pool = Array.from({length:job.sides}, (_, k) => k + 1).filter(x => x !== v).sort(() => Math.random() - .5);
        mats.forEach((mt, f) => { mt.map = faceTex(f === top ? v : pool[f % Math.max(1, pool.length)] ?? v, true); }); job.fix[i] = new THREE.Quaternion(); }
      mats.forEach(mt => { mt.opacity = 1; mt.color.setScalar(1); mt.needsUpdate = true; });
    });
    plate.innerHTML = `<span style="opacity:.8">${esc(job.label)}</span>`;
    cur = job; idleShown = false;
    if(!raf) raf = requestAnimationFrame(loop);
  }
  function pose(job, t){
    const f = clamp(t / 1000 * 60, 0, job.sim.frames - 1), i0 = Math.floor(f), i1 = Math.min(job.sim.frames - 1, i0 + 1), a = f - i0;
    job.sim.rec.forEach((r, i) => {
      const m = meshes[i], o0 = i0 * 7, o1 = i1 * 7;
      m.position.set(r[o0] + (r[o1] - r[o0]) * a, r[o0 + 1] + (r[o1 + 1] - r[o0 + 1]) * a, r[o0 + 2] + (r[o1 + 2] - r[o0 + 2]) * a);
      QA.set(r[o0 + 3], r[o0 + 4], r[o0 + 5], r[o0 + 6]); QB.set(r[o1 + 3], r[o1 + 4], r[o1 + 5], r[o1 + 6]);
      m.quaternion.copy(QA.slerp(QB, a)).multiply(job.fix[i]);
    });
  }
  function loop(now){
    raf = 0; const job = cur; if(!job) return;
    const t = now - job.t0; let busy = true;
    pose(job, t);
    if(t >= job.dur && !job.settled){
      job.settled = now;
      plate.innerHTML = `<span style="opacity:.8">${esc(job.label)}</span> · <b style="font-size:14px">${esc(String(job.total))}</b>${job.outcome ? ` <span style="color:${OUT_COL[job.cls] || '#f1d38c'}">${esc(job.outcome)}</span>` : ''}`;
    }
    if(job.settled){
      const k = ease(clamp((now - job.settled) / 450, 0, 1));   // les dés écartés du total s'estompent, les autres restent nets
      job.kept.forEach((kp, i) => { if(!kp) meshes[i].userData.mats.forEach(mt => { mt.opacity = 1 - .62 * k; mt.color.setScalar(1 - .45 * k); }); });
      const held = now - job.settled;
      if(queue.length && held > (queue.length > 1 ? 500 : 900)){ start(queue.shift()); return; }   // jets enchaînés (toucher puis blessure)
      busy = k < 1;
    }
    renderer.render(scene, camera);
    if(busy || queue.length) raf = requestAnimationFrame(loop);
  }

  // label, r = {dice, kept, total}, outcome, cls, detail : mêmes arguments que showDice
  function roll(label, r, outcome, cls, detail = {}){
    if(!r || !r.dice || !r.dice.length || !ensure()) return;
    const pool = [...(r.kept || [])], kept = r.dice.map(v => { const i = pool.indexOf(v); if(i >= 0){ pool.splice(i, 1); return true; } return false; });
    const sides = detail.sides || 6, total = detail.total ?? (r.total + (detail.modifier || 0));
    const job = {label:String(label || ''), vals:r.dice.slice(0, 8), kept:kept.slice(0, 8), total, outcome:String(outcome || ''), cls:cls || '', sides,
      d6:sides === 6 && r.dice.every(v => v >= 1 && v <= 6)};
    if(cur && !cur.settled || queue.length){ queue.push(job); if(queue.length > 3) queue.splice(0, queue.length - 3); if(!raf) raf = requestAnimationFrame(loop); }   // l'IA peut enchaîner beaucoup de jets : on garde les derniers
    else start(job);
  }
  // la piste est toujours là, même avant le premier jet
  const boot = () => { if(ensure()) idle(); };
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  return {roll};
})();
