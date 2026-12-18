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
  if(typeof THREE === 'undefined') return {pose:() => 0, casualty:() => null, frame(){}, flame(){}};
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
    if(d.throwQ) g.quaternion.premultiply(d.throwQ);   // geste du lancer de grenade (warcross3d.js)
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
  const TOK_COL = {blood:0xb0101a, bless:0x2a62d9, inf:0x3c9a2e, sin:0x7a2fb5, down:0xd2702a, act:0x35c24a};
  const TOK_STEP = {blood:.3, bless:.3, inf:.34, sin:.32, down:.34, act:.62};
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
    // coche d'activation : grande, verte, cernée de noir (coque noire légèrement plus grosse, vue par l'arrière)
    const chk = flat([[-.13, .17], [-.08, .22], [-.03, .14], [.1, .33], [.15, .28], [-.03, .03]], 2.4); chk.computeBoundingBox();
    const cb = chk.boundingBox, cx = (cb.min.x + cb.max.x)/2, cy = (cb.min.y + cb.max.y)/2; chk.translate(-cx, -cy, 0);
    const rim = new THREE.MeshStandardMaterial({color:0x000000, roughness:.6, side:THREE.BackSide});
    P.act = [[chk, resin(TOK_COL.act, .3, .1), cx, cy + .04, 0], [chk, rim, cx, cy + .04, 0, 1.16]];
    return P;
  }
  function makeToken(kind){
    tokParts = tokParts || buildTokParts();
    const g = new THREE.Group();
    for(const [geo, mat, x, y, z, k = 1] of tokParts[kind]){ const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.setScalar(k); m.castShadow = true; m.receiveShadow = true; g.add(m); }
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
      if(items.some(([k]) => k === 'act')){ const m = makeToken('act'); m.position.set(0, .14, u.r*.8); e.grp.add(m); }   // coche d'activation : debout sur le bord avant du socle (dessus à 0,14)
      for(const [k, n] of items) for(let i = 0; i < n && k !== 'act'; i++){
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

  // ---------- une image ----------
  function frame(){
    if(!R3 || !G) return;
    const now = performance.now();
    if(G !== lastG){ lastG = G; deadSeq.clear(); seqN = 0; lastBlast = G.blastFx; }
    scene();
    for(const u of G.units){ const g = R3.figs.get(u.id); syncTokens(u, g, !!(g && g.visible && !u.dead && u.placed && !(g.userData.cas))); }
    updateTemplates(now);
    if(moving){ R3.renderer.shadowMap.needsUpdate = true; moving = false; }
  }
  return {pose, casualty, frame, flame};
})();
