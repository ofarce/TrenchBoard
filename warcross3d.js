'use strict';
// ===== Grenade War-Cross en 3D : la figurine arme son bras, lance la croix en cloche, la croix éclate en feu sacré =====
// La croix (modèle et animation « Vol ») et la planche de l'explosion sont faites dans Blender : tools/fx/warcross.py
// → models3d/warcross_fx.js. Purement visuel : lob() rend la main à l'impact, aucune règle n'en dépend.

const WarCross3D = (() => {
  if(typeof THREE === 'undefined') return {lob:async () => false, frame(){}};
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => t < .5 ? 2*t*t : 1 - Math.pow(-2*t + 2, 2)/2, out = k => 1 - (1 - k)*(1 - k)*(1 - k);
  const WIND = 300, RECOVER = 650, BLAST = 950;   // ms : armer le bras, se redresser, durée de l'explosion
  let asset = null, loading = null;
  const live = [];   // lancers en cours
  const sparks = []; let sparkMat = null;

  function load(){
    if(asset) return Promise.resolve(asset);
    if(loading) return loading;
    loading = (async () => {
      if(!(window.MODEL_DATA && window.MODEL_DATA.warcross && window.FX_SHEETS && window.FX_SHEETS.warcross))
        await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'models3d/warcross_fx.js'; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
      const bin = atob(window.MODEL_DATA.warcross[0]), u8 = new Uint8Array(bin.length); for(let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      const gltf = await new Promise((res, rej) => new THREE.GLTFLoader().parse(u8.buffer, '', res, rej));
      gltf.scene.traverse(o => { if(o.isMesh){ o.castShadow = true; o.receiveShadow = false; if(typeof shineMat === 'function') shineMat(o.material, .6); } });
      const sh = window.FX_SHEETS.warcross, img = new Image(); img.src = sh.src; await img.decode();
      const tex = new THREE.Texture(img); tex.encoding = THREE.sRGBEncoding; tex.needsUpdate = true;
      tex.repeat.set(1/sh.cols, 1/sh.rows);
      return asset = {scene:gltf.scene, clip:THREE.AnimationClip.findByName(gltf.animations, 'Vol') || gltf.animations[0], tex, sheet:sh};
    })().catch(e => { console.warn('War-Cross 3D indisponible :', e); loading = null; return null; });
    return loading;
  }

  // braise de la traînée : petites étincelles additives qui retombent en s'éteignant
  function glowTex(){
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,250,220,1)'); g.addColorStop(.25, 'rgba(255,200,90,.9)'); g.addColorStop(1, 'rgba(255,120,20,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
  }
  const glowMat = () => sparkMat = sparkMat || new THREE.SpriteMaterial({map:glowTex(), blending:THREE.AdditiveBlending, depthWrite:false, transparent:true, toneMapped:false});
  function spark(p, s, life, vel){
    const sp = new THREE.Sprite(glowMat().clone()); sp.position.copy(p); sp.scale.setScalar(s); sp.renderOrder = 5; R3.scene.add(sp);
    sparks.push({sp, t0:performance.now(), life, s, v:vel || new THREE.Vector3((Math.random() - .5)*.6, Math.random()*.5, (Math.random() - .5)*.6)});
  }

  // ---------- lancer : rend la main quand la croix touche ----------
  async function lob(att, tgt, miss){
    if(typeof R3 === 'undefined' || !R3 || !VIEW3D) return false;
    const A = await load(); if(!A || !R3 || !VIEW3D) return false;
    const ga = R3.figs.get(att.id), gt = R3.figs.get(tgt.id);
    if(!ga || !ga.visible) return false;
    const H = ga.userData.H || figH(att), dx = tgt.x - att.x, dz = tgt.y - att.y, len = Math.hypot(dx, dz) || 1, fx = dx/len, fz = dz/len;
    // point de chute : sur la cible (à mi-hauteur) si elle est touchée, sinon par terre à côté d'elle
    let ex = tgt.x, ez = tgt.y, ey;
    if(miss){ const side = Math.random() < .5 ? -1 : 1, off = (tgt.r || .5) + .8 + Math.random()*.6; ex += -fz*side*off + fx*.4; ez += fx*side*off + fz*.4; ey = groundAt(ex, ez) + .15; }
    else ey = (gt && gt.visible ? gt.position.y : groundAt(ex, ez)) + (gt ? gt.userData.H || 1.5 : 1.5)*.5;
    const spin = A.scene.clone(true), mixer = new THREE.AnimationMixer(spin), cross = new THREE.Group();   // l'animation « Vol » pilote la croix elle-même (rotation et position d'origine) : on la déplace par un parent
    if(A.clip){ const act = mixer.clipAction(A.clip); act.timeScale = 2.4; act.play(); }
    cross.add(spin); cross.scale.setScalar(.8); cross.visible = false; R3.scene.add(cross);
    const halo = new THREE.Sprite(glowMat().clone()); halo.material.opacity = .55;   // lueur de la mèche et des reflets dorés
    halo.scale.setScalar(.55); halo.renderOrder = 5; cross.add(halo);
    const flight = clamp(480 + len*38, 550, 950), apex = .7 + len*.16;
    if(typeof SFX !== 'undefined' && SFX.whoosh) setTimeout(() => SFX.whoosh(), WIND - 40);
    return new Promise(done => live.push({r:tgt.r || .5, halo, att, ga, H, fx, fz, ex, ey, ez, cross, mixer, flight, apex, miss, t0:performance.now(), last:performance.now(), done, sx:0, sy:0, sz:0, trail:0}));
  }
  const groundAt = (x, z) => (typeof trenchElevation === 'function' ? trenchElevation(x, z) : 0) + (typeof groundHeight === 'function' ? groundHeight(x, z) : 0);

  // la figurine : penchée en arrière pour armer, jetée en avant au lâcher, puis redressée (tabletop3d.js applique throwQ)
  const AX = new THREE.Vector3();
  function lean(L, a){ const d = L.ga.userData; d.throwQ = d.throwQ || new THREE.Quaternion(); d.throwQ.setFromAxisAngle(AX.set(L.fz, 0, -L.fx), a); }

  function explode(L){
    const A = asset, sh = A.sheet, tex = A.tex.clone(); tex.needsUpdate = true;
    const big = L.miss ? 3.4 : 4.3, sp = new THREE.Sprite(new THREE.SpriteMaterial({map:tex, transparent:true, depthWrite:false, toneMapped:false, fog:false}));
    sp.material.color.setRGB(1.5, 1.35, 1.2);   // le feu éclaire : couleurs poussées au-delà du blanc de la planche
    const front = L.miss ? 0 : L.r + .3;   // sur une cible touchée, la boule éclate devant elle, côté lanceur : la figurine ne la cache pas
    sp.scale.set(big, big, 1); sp.center.set(.5, .36); sp.position.set(L.ex - L.fx*front, L.ey - (L.miss ? .15 : .35), L.ez - L.fz*front); sp.renderOrder = 6; R3.scene.add(sp);   // la planche est cadrée plus haut que la boule (fumée qui monte)
    L.blast = {sp, tex, t0:performance.now(), sh};
    if(typeof flash3d === 'function') flash3d(L.ex, L.ey + .6, L.ez, 0xffb04a, L.miss ? 12 : 18, .55);
    if(typeof smokeEmit === 'function') smokeEmit(L.ex, L.ey, L.ez, {life:7, s0:.8, s1:3.4, alpha:.42, rise:.6, spread:.5, vel:.6, warm:.6}, 10);
    const p = new THREE.Vector3(L.ex, L.ey, L.ez);
    for(let i = 0; i < 14; i++) spark(p, .12 + Math.random()*.12, 500 + Math.random()*500, new THREE.Vector3((Math.random() - .5)*5, 1.5 + Math.random()*3.5, (Math.random() - .5)*5));
    if(typeof SFX !== 'undefined' && SFX.boom) SFX.boom();
  }

  // ---------- une image ----------
  const P = new THREE.Vector3();
  function frame(){
    if(typeof R3 === 'undefined' || !R3) return;
    const now = performance.now();
    for(let i = live.length - 1; i >= 0; i--){
      const L = live[i], t = now - L.t0, dt = Math.min(.05, (now - L.last)/1000); L.last = now; L.mixer.update(dt);
      // corps : armer (en arrière), lancer (en avant), se redresser
      if(t < WIND) lean(L, -.32*ease(t/WIND));
      else if(t < WIND + 140) lean(L, -.32 + .62*out((t - WIND)/140));
      else if(t < WIND + 140 + RECOVER) lean(L, .3*(1 - ease((t - WIND - 140)/RECOVER)));
      else if(L.ga.userData.throwQ){ L.ga.userData.throwQ = null; }
      // main : au-dessus de l'épaule droite, reculée pendant qu'on arme
      const gp = L.ga.position, back = t < WIND ? ease(t/WIND)*.35 : 0;
      const hx = gp.x - L.fx*back - L.fz*.22, hz = gp.z - L.fz*back + L.fx*.22, hy = gp.y + L.H*.86 + back*.4;
      if(!L.thrown){
        L.cross.visible = t > 60; L.cross.position.set(hx, hy, hz); L.cross.rotation.set(0, Math.atan2(L.fx, L.fz), 0);
        if(t >= WIND){ L.thrown = true; L.sx = hx; L.sy = hy; L.sz = hz; L.tf = now; }
      }
      if(L.thrown && !L.blast){
        const k = clamp((now - L.tf)/L.flight, 0, 1);
        P.set(L.sx + (L.ex - L.sx)*k, L.sy + (L.ey - L.sy)*k + 4*L.apex*k*(1 - k), L.sz + (L.ez - L.sz)*k);
        L.cross.position.copy(P);
        if((L.trail += dt) > .022){ L.trail = 0; spark(P, .1 + Math.random()*.07, 380, new THREE.Vector3((Math.random() - .5)*.4, .25, (Math.random() - .5)*.4)); }
        R3.renderer.shadowMap.needsUpdate = true;   // l'ombre de la croix court sur la table
        if(k >= 1){ R3.scene.remove(L.cross); L.halo.material.dispose(); explode(L); L.done(true); }
      }
      if(L.blast){
        const b = L.blast, k = (now - b.t0)/BLAST, f = clamp(Math.floor(k*b.sh.n), 0, b.sh.n - 1);
        b.tex.offset.set((f % b.sh.cols)/b.sh.cols, 1 - (Math.floor(f/b.sh.cols) + 1)/b.sh.rows);
        b.sp.material.opacity = k > .8 ? (1 - k)/.2 : 1;
        if(k >= 1){ R3.scene.remove(b.sp); b.sp.material.dispose(); b.tex.dispose(); L.blast = null; L.over = true; }
      }
      if(L.over && t > WIND + 140 + RECOVER){ L.ga.userData.throwQ = null; live.splice(i, 1); }
    }
    for(let i = sparks.length - 1; i >= 0; i--){
      const s = sparks[i], k = (now - s.t0)/s.life;
      if(k >= 1){ R3.scene.remove(s.sp); s.sp.material.dispose(); sparks.splice(i, 1); continue; }
      s.sp.position.addScaledVector(s.v, .016); s.v.y -= .09; s.sp.scale.setScalar(s.s*(1 - k*.7)); s.sp.material.opacity = 1 - k*k;
    }
  }
  return {lob, frame, load};
})();
