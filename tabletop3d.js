'use strict';
// ===== Table de jeu « physique » (vue 3D) : on manipule de vraies figurines =====
// Penchée vers l'avant quand on la déplace, petit tassement à la pose ; couchée sur le flanc quand elle est à terre ;
// retirée de la table à sa mort ; jetons sculptés posés près du socle ; gabarits en plastique transparent ;
// dés lancés sur la table près de l'action. Purement visuel : aucune règle n'en dépend.

// Surface sous le socle, pour le « toc » de la pose (bois, pierre ou boue)
function baseSurface(u){
  if(typeof G === 'undefined' || !G || !u) return 'mud';
  try { if(typeof trainLevel === 'function' && trainLevel(u)) return 'wood'; } catch(e) {}
  for(const t of G.terrain || []){
    if(t.w == null || !inRect(u.x, u.y, t)) continue;
    if(['wagon', 'bridge', 'barrel', 'battery', 'debris'].includes(t.k)) return 'wood';
    if(['wall', 'rubble', 'low', 'landmark', 'cross'].includes(t.k) || t.kind === 'building' || t.kind === 'bunker') return 'stone';
    if(['trench', 'crater', 'forest', 'embank', 'slope', 'hill', 'wire', 'tree'].includes(t.k)) return 'mud';
  }
  return typeof matName !== 'undefined' && (matName === 'urbain' || matName === 'glace') ? 'stone' : 'mud';
}

const Tabletop3D = (() => {
  if(typeof THREE === 'undefined') return {pose:() => 0, casualty:() => null, frame(){}, dice:() => false, flame(){}};
  const UP = new THREE.Vector3(0, 1, 0), AX = new THREE.Vector3(), QY = new THREE.Quaternion(), QF = new THREE.Quaternion(), QL = new THREE.Quaternion();
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => t < .5 ? 2*t*t : 1 - Math.pow(-2*t + 2, 2)/2;
  const groundY = (x, y) => (typeof trenchElevation === 'function' ? trenchElevation(x, y) : 0) + (typeof groundHeight === 'function' ? groundHeight(x, y) : 0);
  const tableY = () => G.terrain.some(t => t.k === 'trench') ? -1.3 : -.05 - RELIEF_BED;   // dessus de la table (ou du sol) hors du plateau
  const sfx = k => { if(typeof SFX !== 'undefined' && SFX.base) SFX.base(k); };
  let root = null, lastG = null, moving = false;
  const scene = () => { if(!root || root.parent !== R3.scene){ root = new THREE.Group(); R3.scene.add(root); } return root; };
  const disposeTree = o => o.traverse(m => { if(m.geometry) m.geometry.dispose(); if(m.material) [].concat(m.material).forEach(x => x.dispose()); });

  // ---------- pose d'une figurine en jeu : orientation, inclinaison, chute sur le flanc, tassement à la pose ----------
  function pose(u, g, yaw){
    const d = g.userData, now = performance.now();
    if(d.cas){ d.cas = null; d.down = 0; }   // revenue sur la table (action annulée)
    deadSeq.delete(u.id);
    d.down = (d.down || 0) + ((u.down ? 1 : 0) - (d.down || 0))*.18;
    const fall = d.down*1.42, R = d.r*1.18;
    const hop = u.hop || 0; if((d.prevHop || 0) > .02 && !hop) d.land = now; d.prevHop = hop;
    let bounce = 0, squash = 1;
    if(d.land){ const k = (now - d.land)/340;
      if(k >= 1) d.land = 0;
      else if(k < .3) squash = 1 - .07*Math.sin(k/.3*Math.PI);   // le socle tape la table, la figurine se tasse un instant
      else bounce = .07*Math.sin((k - .3)/.7*Math.PI)*(1 - k); }    // puis un tout petit rebond
    d.inner.scale.y = squash;
    QY.setFromAxisAngle(UP, yaw);
    QF.setFromAxisAngle(AX.set(Math.sin(yaw), 0, Math.cos(yaw)), fall);   // sur le flanc : pivot autour de l'axe avant-arrière
    const dir = u.hopDir, lean = u.lean || 0;
    if(dir && lean) QL.setFromAxisAngle(AX.set(dir[1], 0, -dir[0]).normalize(), lean); else QL.identity();   // le haut part dans le sens du déplacement
    g.quaternion.copy(QL).multiply(QF).multiply(QY);
    return R*Math.sin(fall) + bounce;   // le bord du socle reste sur la table
  }

  // ---------- figurines retirées : soulevées puis posées hors du plateau, côté de leur bande ----------
  const deadSeq = new Map(); let seqN = 0;
  function slotOf(u){
    for(const v of G.units) if(v.dead && !deadSeq.has(v.id)) deadSeq.set(v.id, ++seqN);
    const list = G.units.filter(v => v.dead && v.side === u.side).sort((a, b) => deadSeq.get(a.id) - deadSeq.get(b.id));
    let z = 1.5, col = 0;
    for(const v of list){ const s = v.r*1.18 + .15; if(z + 2*s > BH - 1){ col++; z = 1.5; } if(v === u){ z += s; break; } z += 2*s; }
    const off = 3 + col*2.4 + (u.side >= 2 ? 6 : 0), left = u.side % 2 === 0;
    return {x:left ? -off : BW + off, z, yaw:left ? Math.PI/2 : -Math.PI/2};
  }
  function casualty(u, g){
    if(R3.modelBursts && R3.modelBursts.has(u.id)) return null;   // la figurine vole encore en éclats
    if(!g && !u.placed) return null;
    const fresh = !g || !g.visible;   // déjà morte à l'image précédente (partie chargée, éclats finis) : posée directement
    if(!g){ g = makeFigure(u); R3.figs.set(u.id, g); R3.scene.add(g); }
    const d = g.userData, now = performance.now(), s = slotOf(u), ty = tableY();
    if(!d.cas) d.cas = {t0:fresh ? 0 : now, from:g.position.clone(), q0:g.quaternion.clone(), done:fresh};
    const c = d.cas; g.visible = true; d.inner.scale.y = 1; d.down = 0; d.land = 0;
    QY.setFromAxisAngle(UP, s.yaw);
    if(c.done){ g.position.x += (s.x - g.position.x)*.2; g.position.z += (s.z - g.position.z)*.2; g.position.y = ty; g.quaternion.copy(QY); return g; }
    const k = (now - c.t0)/1150, H = 2.6;
    if(k >= 1){ c.done = true; g.position.set(s.x, ty, s.z); g.quaternion.copy(QY); sfx('wood'); return g; }
    const p = ease(clamp((k - .18)/.64, 0, 1)), h = k < .18 ? ease(k/.18) : k > .82 ? ease((1 - k)/.18) : 1;
    g.position.set(c.from.x + (s.x - c.from.x)*p, c.from.y + (ty - c.from.y)*p + H*h, c.from.z + (s.z - c.from.z)*p);
    g.quaternion.copy(c.q0).slerp(QY, ease(clamp(k/.35, 0, 1)));   // on la redresse en la soulevant
    moving = true; return g;
  }

  // ---------- jetons sculptés posés à côté du socle ----------
  // goutte de sang rouge, croix de bénédiction bleue, amas d'infection vert, crâne de péché violet, flèche « à terre », coche d'activation
  const TOK_COL = {blood:0xb0101a, bless:0x2a62d9, inf:0x3c9a2e, sin:0x7a2fb5, down:0xd2702a, act:0xd8b04a};
  const TOK_STEP = {blood:.3, bless:.3, inf:.34, sin:.32, down:.34, act:.36};
  let tokParts = null;
  function buildTokParts(){
    const resin = (c, r = .18, m = 0) => new THREE.MeshStandardMaterial({color:c, roughness:r, metalness:m});
    const P = {};
    // goutte : profil tourné, ventre rond et pointe en haut
    const pts = []; const R = .1;
    for(let i = 0; i <= 10; i++){ const a = -Math.PI/2 + i/10*(Math.PI/2 + .45); pts.push(new THREE.Vector2(Math.max(.001, R*Math.cos(a)), R + R*Math.sin(a))); }
    pts.push(new THREE.Vector2(.045, .25), new THREE.Vector2(.001, .33));
    P.blood = [[new THREE.LatheGeometry(pts, 18), resin(TOK_COL.blood, .12), 0, 0, 0]];
    // croix sur un petit socle rond
    const cm = resin(TOK_COL.bless, .25, .3);
    P.bless = [[new THREE.CylinderGeometry(.08, .09, .03, 16), cm, 0, .015, 0], [new THREE.BoxGeometry(.065, .32, .065), cm, 0, .19, 0], [new THREE.BoxGeometry(.22, .065, .065), cm, 0, .25, 0]];
    // amas visqueux de bulles
    const gm = resin(TOK_COL.inf, .1);
    P.inf = [[0, .075, 0, .085], [.07, .055, .03, .06], [-.055, .055, .045, .055], [.01, .14, -.01, .055], [-.03, .045, -.07, .045]].map(([x, y, z, r]) => [new THREE.SphereGeometry(r, 14, 10), gm, x, y, z]);
    // crâne : calotte, mâchoire, orbites sombres
    const sm = resin(TOK_COL.sin, .3), dark = resin(0x1a0a22, .8);
    P.sin = [[new THREE.SphereGeometry(.11, 16, 12).scale(1, .92, 1.05), sm, 0, .15, 0], [new THREE.BoxGeometry(.13, .07, .1), sm, 0, .055, .035],
      [new THREE.SphereGeometry(.032, 10, 8), dark, -.045, .15, .09], [new THREE.SphereGeometry(.032, 10, 8), dark, .045, .15, .09], [new THREE.ConeGeometry(.018, .04, 6).rotateX(Math.PI), dark, 0, .1, .105]];
    // flèche vers le bas et coche, découpées et extrudées, debout face au joueur
    const flat = (pts2, s, col) => { const sh = new THREE.Shape(pts2.map(([x, y]) => new THREE.Vector2(x*s, y*s))); return new THREE.ExtrudeGeometry(sh, {depth:.06, bevelEnabled:true, bevelSize:.012, bevelThickness:.012, bevelSegments:2}).translate(0, 0, -.03); };
    P.down = [[flat([[-.04, .34], [.04, .34], [.04, .14], [.11, .14], [0, .01], [-.11, .14], [-.04, .14]], 1), resin(TOK_COL.down, .3), 0, 0, 0]];
    P.act = [[flat([[-.13, .17], [-.08, .22], [-.03, .14], [.1, .33], [.15, .28], [-.03, .03]], 1), resin(TOK_COL.act, .25, .6), 0, 0, 0]];
    return P;
  }
  function makeToken(kind){
    tokParts = tokParts || buildTokParts();
    const g = new THREE.Group();
    for(const [geo, mat, x, y, z] of tokParts[kind]){ const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); }
    return g;
  }
  const tokens = new Map();   // id d'unité → {grp, sig}
  function syncTokens(u, g, show){
    let e = tokens.get(u.id);
    if(!show){ if(e) e.grp.visible = false; return; }
    const items = [];
    if(u.acted && G.phase === 'play') items.push(['act', 1]);
    if(u.down) items.push(['down', 1]);
    for(const k of ['blood', 'inf', 'bless', 'sin']) if(u[k] > 0) items.push([k, Math.min(6, u[k])]);
    const sig = items.map(i => i.join(':')).join('|') + '|' + u.r;
    if(!e){ e = {grp:new THREE.Group(), sig:null}; tokens.set(u.id, e); }
    if(e.grp.parent !== scene()) root.add(e.grp);
    if(e.sig !== sig){ e.sig = sig;
      while(e.grp.children.length) e.grp.remove(e.grp.children[0]);
      const dist = u.r*1.18 + .24; let a = .55;   // en arc autour du socle, devant à droite (vu de la position de jeu par défaut)
      for(const [k, n] of items) for(let i = 0; i < n; i++){
        const m = makeToken(k), d = dist + (i % 2)*.12;   // les jetons d'un même type se serrent sur deux rangs
        m.position.set(Math.sin(a)*d, 0, Math.cos(a)*d);
        m.rotation.y = (k === 'down' || k === 'act' || k === 'sin') ? 0 : Math.random()*6.28;   // flèche, coche et crâne regardent le joueur
        e.grp.add(m); a += (i % 2 || i === n - 1 ? TOK_STEP[k] : TOK_STEP[k]*.45)/dist;
      }
    }
    e.grp.visible = items.length > 0;
    e.grp.position.set(g.position.x, groundY(g.position.x, g.position.z) + (typeof elevOf === 'function' ? elevOf(u) - groundY(u.x, u.y) : 0), g.position.z);
  }

  // ---------- gabarits en plastique transparent ----------
  const templates = []; let lastBlast = null;
  const plastic = (col, op) => new THREE.MeshStandardMaterial({color:col, transparent:true, opacity:op, roughness:.15, metalness:0, depthWrite:false, side:THREE.DoubleSide});
  function addTemplate(grp, x, z, life){
    const mats = []; grp.traverse(m => { if(m.material){ m.material.userData.op = m.material.opacity; mats.push(m.material); m.renderOrder = 3; } });
    grp.position.set(x, groundY(x, z) + .07, z); scene().add(grp);
    templates.push({grp, mats, t0:performance.now(), life, y:grp.position.y});
  }
  function blastTemplate(b){
    const grp = new THREE.Group(), r = b.r;
    grp.add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, .05, 72), plastic(0xff8a2a, .3)));
    for(let k = 1; k <= Math.floor(r - .01); k++){ const ring = new THREE.Mesh(new THREE.RingGeometry(k - .025, k + .025, 72).rotateX(-Math.PI/2), plastic(0xffd9a0, .75)); ring.position.y = .028; grp.add(ring); }   // un cercle par pouce
    const edge = new THREE.Mesh(new THREE.TorusGeometry(r, .045, 6, 72).rotateX(Math.PI/2), plastic(0xff9a3a, .8)); grp.add(edge);
    const hole = new THREE.Mesh(new THREE.RingGeometry(.12, .17, 24).rotateX(-Math.PI/2), plastic(0xffffff, .8)); hole.position.y = .028; grp.add(hole);   // trou de centrage
    addTemplate(grp, b.x, b.y, 3400);
  }
  function flame(att, tgt){
    if(!R3 || !VIEW3D || !att || !tgt) return;
    const dx = tgt.x - att.x, dz = tgt.y - att.y, len = Math.hypot(dx, dz); if(len < .1) return;
    const st = att.r*1.18 + .05, L = Math.max(1.5, len - st + tgt.r*.3), W = Math.max(.9, tgt.r + .45), n = .28;
    const sh = new THREE.Shape(); sh.moveTo(0, -n); sh.lineTo(L, -W); sh.absarc(L, 0, W, -Math.PI/2, Math.PI/2, false); sh.lineTo(0, n); sh.closePath();   // gabarit en goutte, pointe sur le socle du lanceur
    const geo = new THREE.ExtrudeGeometry(sh, {depth:.05, bevelEnabled:false, curveSegments:24}).rotateX(Math.PI/2);
    const grp = new THREE.Group(), body = new THREE.Mesh(geo, plastic(0xffb02e, .32)); body.position.y = .05; grp.add(body);
    const ln = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 30), new THREE.LineBasicMaterial({color:0xffe0a0, transparent:true, opacity:.85, depthWrite:false})); ln.position.y = .05; grp.add(ln);
    grp.rotation.y = Math.atan2(-dz/len, dx/len);
    addTemplate(grp, att.x + dx/len*st, att.y + dz/len*st, 3000);
  }
  function updateTemplates(now){
    if(G.blastFx && G.blastFx !== lastBlast){ lastBlast = G.blastFx; blastTemplate(G.blastFx); }
    for(let i = templates.length - 1; i >= 0; i--){
      const t = templates[i], k = now - t.t0;
      if(k > t.life){ root.remove(t.grp); disposeTree(t.grp); templates.splice(i, 1); continue; }
      const a = k < 220 ? ease(k/220) : k > t.life - 400 ? ease((t.life - k)/400) : 1;   // posé d'en haut, puis relevé
      t.grp.position.y = t.y + (1 - a)*1.2; t.mats.forEach(m => m.opacity = m.userData.op*a); moving = true;
    }
  }

  // ---------- dés lancés sur la table ----------
  const S = .62, FACE_V = [3, 4, 1, 6, 2, 5], FACE_N = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];   // faces de BoxGeometry : +x −x +y −y +z −z
  const PIP = {1:[4], 2:[0, 8], 3:[0, 4, 8], 4:[0, 2, 6, 8], 5:[0, 2, 4, 6, 8], 6:[0, 2, 3, 5, 6, 8]};
  const faceTex = {};
  function dieTex(v, num){
    const key = (num ? 'n' : 'p') + v; if(faceTex[key]) return faceTex[key];
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 64, 64); gr.addColorStop(0, '#fbf4e2'); gr.addColorStop(1, '#d8caa6'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    g.strokeStyle = 'rgba(120,100,70,.55)'; g.lineWidth = 4; g.strokeRect(2, 2, 60, 60);
    g.fillStyle = '#2b1a10';
    if(!num){ for(const p of PIP[v] || []){ g.beginPath(); g.arc(32 + (p % 3 - 1)*17, 32 + ((p/3 | 0) - 1)*17, 5.6, 0, 7); g.fill(); } }
    else if(v != null){ g.font = '700 34px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(v), 32, 34); }
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return faceTex[key] = t;
  }
  let dieGeo;
  const sets = [];
  function spotFor(detail){
    const a = detail.actor, t = detail.target, cam = R3.camera.position;
    let cx, cz, px, pz;
    if(a && t && a !== t){ cx = (a.x + t.x)/2; cz = (a.y + t.y)/2; const dx = t.x - a.x, dz = t.y - a.y, l = Math.hypot(dx, dz) || 1; px = -dz/l; pz = dx/l; }
    else { const u = a || t; cx = u ? u.x : R3.cam.tx; cz = u ? u.y : R3.cam.tz; const dx = cam.x - cx, dz = cam.z - cz, l = Math.hypot(dx, dz) || 1; px = dx/l; pz = dz/l; }
    if(px*(cam.x - cx) + pz*(cam.z - cz) < 0){ px = -px; pz = -pz; }   // du côté du joueur (de la caméra)
    let best = null, bs = -Infinity;
    for(const off of [2.6, -2.6, 4, -4, 5.5, -5.5]){
      const x = clamp(cx + px*off, 2, BW - 2), z = clamp(cz + pz*off, 2, BH - 2);
      let m = 9; for(const u of G.units) if(!u.dead && u.placed) m = Math.min(m, Math.hypot(u.x - x, u.y - z) - u.r);
      for(const s of sets) if(!s.gone) m = Math.min(m, Math.hypot(s.cx - x, s.cz - z) - 1.6);
      const sc = m - Math.abs(off)*.15; if(sc > bs){ bs = sc; best = {x, z}; }
    }
    return best;
  }
  function dice(job, detail){
    if(!R3 || !VIEW3D || !G || typeof document === 'undefined' || document.hidden) return false;
    dieGeo = dieGeo || new THREE.BoxGeometry(S, S, S);
    const spot = spotFor(detail || {}), cam = R3.camera.position, grp = new THREE.Group(); scene().add(grp);
    let tx = cam.x - spot.x, tz = cam.z - spot.z; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;   // lancés depuis le bord du joueur, vers l'action
    const n = job.vals.length, reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const set = {grp, dice:[], cx:spot.x, cz:spot.z, t0:performance.now(), settled:0, job, plate:null};
    job.vals.forEach((v, i) => {
      const mats = FACE_V.map((fv, f) => new THREE.MeshStandardMaterial({map:dieTex(job.d6 ? fv : (f === 2 ? v : null), !job.d6), roughness:.35, transparent:true}));
      const m = new THREE.Mesh(dieGeo, mats); m.castShadow = true; grp.add(m);
      const side = (i - (n - 1)/2)*.75, sx = -tz, sz = tx;
      const p = new THREE.Vector3(spot.x + tx*4 + sx*side + (Math.random() - .5)*.4, groundY(spot.x, spot.z) + 3.6 + Math.random()*.6, spot.z + tz*4 + sz*side + (Math.random() - .5)*.4);
      const vel = new THREE.Vector3(-tx*(11 + Math.random()*2.5) + sx*(Math.random() - .5)*4, 1 + Math.random()*2, -tz*(11 + Math.random()*2.5) + sz*(Math.random() - .5)*4);
      m.position.copy(p); m.quaternion.setFromEuler(new THREE.Euler(Math.random()*6.28, Math.random()*6.28, Math.random()*6.28));
      set.dice.push({m, mats, v, kept:job.kept[i], vel, w:new THREE.Vector3((Math.random() - .5)*24, (Math.random() - .5)*10, (Math.random() - .5)*24), q0:null, qT:null, st:0});
    });
    if(reduce) for(const d of set.dice) settleDie(d, set, performance.now() - 300);
    sets.push(set); while(sets.filter(s => !s.gone).length > 3) sets.find(s => !s.gone).gone = performance.now();
    return true;
  }
  function settleDie(d, set, now){
    const n = new THREE.Vector3(...FACE_N[set.job.d6 ? FACE_V.indexOf(d.v) : 2]);
    const e = new THREE.Euler().setFromQuaternion(d.m.quaternion, 'YXZ');
    d.qT = new THREE.Quaternion().setFromAxisAngle(UP, e.y).multiply(new THREE.Quaternion().setFromUnitVectors(n, UP));   // la bonne face en haut, en gardant à peu près l'angle du dé
    d.q0 = d.m.quaternion.clone(); d.st = now; d.vel.set(0, 0, 0);
  }
  const DQ = new THREE.Quaternion(), DV = new THREE.Vector3();
  function stepDice(set, dt, now){
    const half = S/2;
    for(const d of set.dice){
      if(d.st) continue;
      const p = d.m.position, gy = groundY(p.x, p.z) + half;
      d.vel.y -= 140*dt; p.addScaledVector(d.vel, dt);
      if(p.y <= gy){ p.y = gy;
        if(d.vel.y < -4){ d.vel.y = -d.vel.y*.36; d.vel.x *= .78; d.vel.z *= .78; d.w.multiplyScalar(.6); }   // rebond
        else { d.vel.y = 0; const f = Math.exp(-6*dt); d.vel.x *= f; d.vel.z *= f;
          const sp = Math.hypot(d.vel.x, d.vel.z); d.w.set(d.vel.z, 0, -d.vel.x).multiplyScalar(sp > .01 ? 1/half : 0); }   // il roule
      }
      if(p.x < .4 || p.x > BW - .4){ p.x = clamp(p.x, .4, BW - .4); d.vel.x *= -.5; }
      if(p.z < .4 || p.z > BH - .4){ p.z = clamp(p.z, .4, BH - .4); d.vel.z *= -.5; }
      const wl = d.w.length(); if(wl > 1e-4){ DQ.setFromAxisAngle(DV.copy(d.w).divideScalar(wl), wl*dt); d.m.quaternion.premultiply(DQ); }
      if((p.y <= gy + 1e-3 && Math.hypot(d.vel.x, d.vel.z) < .6) || now - set.t0 > 1900) settleDie(d, set, now);
    }
    for(let i = 0; i < set.dice.length; i++) for(let j = i + 1; j < set.dice.length; j++){   // les dés s'écartent l'un de l'autre
      const a = set.dice[i].m.position, b = set.dice[j].m.position, dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || .01, min = S*1.2;
      if(l < min){ const o = (min - l)/2, nx = dx/l, nz = dz/l; a.x -= nx*o; a.z -= nz*o; b.x += nx*o; b.z += nz*o;
        const A = set.dice[i], B = set.dice[j], rel = (A.vel.x - B.vel.x)*nx + (A.vel.z - B.vel.z)*nz; if(rel > 0 && !A.st && !B.st){ A.vel.x -= rel*nx*.9; A.vel.z -= rel*nz*.9; B.vel.x += rel*nx*.9; B.vel.z += rel*nz*.9; } }
    }
  }
  const OUT_COL = {success:'#9fdc8a', fail:'#ff8673', ooa:'#ff8673', down:'#ffb45e', minorDown:'#ffb45e', minor:'#f1d38c', none:'#d8cfb8'};
  function plateFor(set){
    const el = document.createElement('div'), j = set.job;
    el.style.cssText = 'position:absolute;transform:translate(-50%,-100%);pointer-events:none;white-space:nowrap;background:rgba(30,16,6,.93);border:1px solid #b8924a;border-radius:3px;padding:3px 9px;font:600 12px Georgia,serif;color:#f1d38c;box-shadow:0 4px 12px rgba(0,0,0,.5);opacity:0;transition:opacity .35s;text-align:center;line-height:1.25';
    el.innerHTML = `<div style="font-size:10px;opacity:.8;max-width:220px;overflow:hidden;text-overflow:ellipsis">${esc(j.label)}</div><b style="font-size:14px">${esc(String(j.total))}</b>${j.outcome ? ` <span style="color:${OUT_COL[j.cls] || '#f1d38c'}">${esc(j.outcome)}</span>` : ''}`;
    (R3.badges || R3.el.parentNode).appendChild(el); return el;
  }
  const PV = new THREE.Vector3();
  function updateDice(now, dt){
    for(let si = sets.length - 1; si >= 0; si--){
      const set = sets[si];
      if(!set.settled){
        for(let n = Math.max(1, Math.round(dt*120)); n--;) stepDice(set, 1/120, now);
        if(set.dice.every(d => d.st)) set.settled = now;
        moving = true;
      }
      for(const d of set.dice) if(d.st){ const k = clamp((now - d.st)/240, 0, 1); d.m.quaternion.copy(d.q0).slerp(d.qT, ease(k)); d.m.position.y = groundY(d.m.position.x, d.m.position.z) + S/2; if(k < 1) moving = true; }
      if(set.settled && !set.plate){ set.plate = plateFor(set); requestAnimationFrame(() => { if(set.plate) set.plate.style.opacity = '1'; }); }
      const held = set.settled ? now - set.settled : 0;
      if(held > 5200 && !set.gone) set.gone = now;
      const fadeUnkept = set.settled ? clamp((held - 200)/450, 0, 1) : 0, out = set.gone ? clamp((now - set.gone)/500, 0, 1) : 0;
      for(const d of set.dice){ const op = (d.kept ? 1 : 1 - .6*fadeUnkept)*(1 - out); for(const m of d.mats){ m.opacity = op; m.color.setScalar(d.kept ? 1 : 1 - .45*fadeUnkept); } }
      if(set.plate){
        let x = 0, z = 0; for(const d of set.dice){ x += d.m.position.x; z += d.m.position.z; } x /= set.dice.length; z /= set.dice.length;
        PV.set(x, groundY(x, z) + S*1.4, z).project(R3.camera);
        set.plate.style.left = ((PV.x*.5 + .5)*R3.W).toFixed(1) + 'px'; set.plate.style.top = ((-PV.y*.5 + .5)*R3.H).toFixed(1) + 'px';
        set.plate.style.display = PV.z > 1 ? 'none' : ''; if(set.gone) set.plate.style.opacity = String(1 - out);
      }
      if(out >= 1){ root.remove(set.grp); set.dice.forEach(d => d.mats.forEach(m => m.dispose())); if(set.plate) set.plate.remove(); sets.splice(si, 1); }
      else if(out > 0) moving = true;
    }
  }

  // ---------- une image ----------
  let lastT = 0;
  function frame(){
    if(!R3 || !G) return;
    const now = performance.now(), dt = Math.min(.25, (now - (lastT || now))/1000); lastT = now;
    if(G !== lastG){ lastG = G; deadSeq.clear(); seqN = 0; lastBlast = G.blastFx; }
    scene();
    for(const u of G.units){ const g = R3.figs.get(u.id); syncTokens(u, g, !!(g && g.visible && !u.dead && u.placed && !(g.userData.cas))); }
    updateTemplates(now); updateDice(now, dt);
    if(moving){ R3.renderer.shadowMap.needsUpdate = true; moving = false; }
  }
  return {pose, casualty, frame, dice, flame};
})();
