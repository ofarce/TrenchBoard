'use strict';
// ===== Piste à dés « feutre et noyer » : chaque jet roule dans un encart en bas à droite, vu de dessus =====
// Appelée par showDice (engine.js) avec les vrais dés du jet : simple animation, les règles ne changent pas.
// Les dés non retenus s'estompent (gris, translucides) une fois arrêtés ; le total et l'issue s'affichent sur une plaque.
const DiceTray = (() => {
  const W = 280, H = 218, M = 14, TOP = 22, BOT = 34, S = 27, DPR = Math.min(2, window.devicePixelRatio || 1);
  const PIP = {1:[4], 2:[0,8], 3:[0,4,8], 4:[0,2,6,8], 5:[0,2,4,6,8], 6:[0,2,3,5,6,8]};
  const OUT_COL = {success:'#9fdc8a', fail:'#ff8673', ooa:'#ff8673', down:'#ffb45e', minorDown:'#ffb45e', minor:'#f1d38c', none:'#d8cfb8'};
  const reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => 1 - Math.pow(1 - t, 3);
  let host, cv, c, bg, cur = null, queue = [], last = 0, hideAt = 0, running = false;

  function noise(w, h, [r, g, b], amp, streak = 0){
    const k = document.createElement('canvas'); k.width = w; k.height = h; const x = k.getContext('2d'), id = x.createImageData(w, h);
    for(let j = 0; j < h; j++){ const line = streak ? Math.sin(j * 0.21) * streak + (Math.random() - .5) * streak * .6 : 0;
      for(let i = 0; i < w; i++){ const n = (Math.random() - .5) * amp + line, p = (j * w + i) * 4; id.data[p] = r + n; id.data[p+1] = g + n; id.data[p+2] = b + n; id.data[p+3] = 255; } }
    x.putImageData(id, 0, 0); return k;
  }
  // fond fixe (cadre en noyer + feutre bordeaux), dessiné une seule fois
  function background(){
    const k = document.createElement('canvas'); k.width = W * DPR; k.height = H * DPR; const g = k.getContext('2d'); g.scale(DPR, DPR);
    g.drawImage(noise(W, H, [92, 58, 32], 22, 14), 0, 0);
    g.strokeStyle = 'rgba(0,0,0,.32)'; g.lineWidth = 1; for(let y = 4; y < H; y += 7){ g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(W*.3, y+3, W*.6, y-3, W, y+1); g.stroke(); }
    g.drawImage(noise(W - 2*M, H - TOP - BOT, [118, 24, 30], 26), M, TOP);
    let s = g.createLinearGradient(0, TOP, 0, TOP + 10); s.addColorStop(0, 'rgba(0,0,0,.55)'); s.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = s; g.fillRect(M, TOP, W - 2*M, 10);
    s = g.createLinearGradient(M, 0, M + 10, 0); s.addColorStop(0, 'rgba(0,0,0,.45)'); s.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = s; g.fillRect(M, TOP, 10, H - TOP - BOT);
    g.strokeStyle = '#2a170a'; g.lineWidth = 2; g.strokeRect(M - 1, TOP - 1, W - 2*M + 2, H - TOP - BOT + 2);
    return k;
  }
  function ensure(){
    if(host) return;
    host = document.createElement('div'); host.id = 'diceTray'; host.title = 'Cliquer pour fermer';
    host.style.cssText = 'position:fixed;right:16px;bottom:20px;width:' + W + 'px;height:' + H + 'px;z-index:26;display:none;cursor:pointer;box-shadow:0 10px 28px rgba(0,0,0,.65);transition:opacity .35s';
    cv = document.createElement('canvas'); cv.width = W * DPR; cv.height = H * DPR; cv.style.cssText = 'width:100%;height:100%;display:block';
    host.appendChild(cv); document.body.appendChild(host); c = cv.getContext('2d'); bg = background();
    host.onclick = () => { queue = []; cur = null; host.style.display = 'none'; };
    const place = () => { const narrow = innerWidth < 1100; host.style.bottom = narrow ? '104px' : '20px'; host.style.transform = innerWidth < 640 ? 'scale(.75)' : ''; host.style.transformOrigin = 'bottom right'; };
    addEventListener('resize', place); place();
  }

  function start(job){
    const n = job.vals.length, ry = H - TOP - BOT;
    job.dice = job.vals.map((v, i) => ({v, face:job.d6 ? 1 + (Math.random() * 6 | 0) : v, kept:job.kept[i],
      x:M + S*.8 + rnd(0, 10), y:TOP + ry/2 + (i - (n-1)/2) * Math.min(S * 1.12, (ry - S) / Math.max(1, n-1)) + rnd(-3, 3),
      vx:rnd(330, 470), vy:rnd(-170, 170), ang:rnd(0, 6.28), va:rnd(-14, 14), roll:0, sq:0}));
    job.t0 = performance.now(); job.settled = 0;
    if(reduce()) settle(job, job.t0);
    cur = job; host.style.display = 'block'; host.style.opacity = '1'; hideAt = 0;
    if(!running){ running = true; last = performance.now(); requestAnimationFrame(loop); }
  }
  function settle(job, now){ job.dice.forEach(d => { d.vx = d.vy = d.va = 0; d.face = d.v; d.sq = 0; }); for(let n = 0; n < 40; n++) separate(job); job.settled = now; }
  function step(job, dt){
    const L = M + S*.62, R = W - M - S*.62, T = TOP + S*.62, B = H - BOT - S*.62;
    for(const d of job.dice){
      d.x += d.vx * dt; d.y += d.vy * dt; d.ang += d.va * dt;
      const sp = Math.hypot(d.vx, d.vy), f = sp < 40 ? .86 : .975; d.vx *= f; d.vy *= f; d.va *= sp < 40 ? .85 : .975;
      if(d.x < L){ d.x = L; d.vx = Math.abs(d.vx) * .55; d.va += d.vy * .03; } if(d.x > R){ d.x = R; d.vx = -Math.abs(d.vx) * .55; d.va -= d.vy * .03; }
      if(d.y < T){ d.y = T; d.vy = Math.abs(d.vy) * .55; d.va -= d.vx * .03; } if(d.y > B){ d.y = B; d.vy = -Math.abs(d.vy) * .55; d.va += d.vx * .03; }
      d.roll += sp * dt; const st = S * .75;
      if(d.roll > st){ d.roll -= st; d.face = sp > 90 && job.d6 ? 1 + (Math.random() * 6 | 0) : d.v; }   // le dé « bascule » sur une autre face tant qu'il roule vite
      d.sq = sp > 60 ? .22 * Math.sin(Math.PI * d.roll / st) : d.sq * .8;
    }
    separate(job, true);
  }
  // chocs entre dés ; sans vitesse (à l'arrêt), simple écartement répété pour qu'aucun dé ne reste caché sous un autre, coincé contre un bord
  function separate(job, bounce){
    const L = M + S*.62, R = W - M - S*.62, T = TOP + S*.62, B = H - BOT - S*.62;
    for(let i = 0; i < job.dice.length; i++) for(let j = i + 1; j < job.dice.length; j++){
      const a = job.dice[i], b = job.dice[j], dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy) || .01, min = S * 1.12;
      if(dist < min){ const nx = dist > .05 ? dx / dist : 1, ny = dist > .05 ? dy / dist : 0, o = (min - dist) / 2; a.x -= nx*o; a.y -= ny*o; b.x += nx*o; b.y += ny*o;
        for(const d of [a, b]){ d.x = clamp(d.x, L, R); d.y = clamp(d.y, T, B); }
        if(!bounce) continue;
        const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; if(rel > 0){ const k = rel * .9; a.vx -= k*nx; a.vy -= k*ny; b.vx += k*nx; b.vy += k*ny; a.va += rnd(-4, 4); b.va += rnd(-4, 4); } }
    }
  }
  function loop(now){
    if(!cur){ running = false; return; }
    requestAnimationFrame(loop);
    const el = Math.min(.25, (now - last) / 1000); last = now;   // pas fixes : même simulation si l'onglet ralentit l'affichage
    if(!cur.settled){ for(let n = Math.max(1, Math.round(el * 120)); n--;) step(cur, 1/120);
      if(cur.dice.every(d => Math.hypot(d.vx, d.vy) < 6) || now - cur.t0 > 2600) settle(cur, now); }
    else {
      const held = now - cur.settled;
      if(queue.length && held > (queue.length > 1 ? 450 : 900)){ start(queue.shift()); }   // jets enchaînés (toucher puis blessure) : on passe au suivant
      else if(!queue.length){ if(!hideAt) hideAt = now + 4500; if(now > hideAt){ host.style.opacity = '0'; if(now > hideAt + 400){ host.style.display = 'none'; cur = null; } } }
    }
    if(cur) draw(now);
  }
  function drawDie(d, fade, d6){
    const r = S * .22;
    c.save(); c.translate(d.x, d.y);
    if(fade){ c.globalAlpha = 1 - .7 * fade; c.filter = `grayscale(${fade}) brightness(${1 - .25 * fade})`; }
    c.save(); c.rotate(d.ang); c.beginPath(); c.roundRect(-S/2 + 3, -S/2 + 4, S, S, r); c.restore(); c.fillStyle = 'rgba(0,0,0,.38)'; c.fill();
    c.rotate(d.ang);
    if(d.sq > .01){ const va = Math.atan2(d.vy, d.vx) - d.ang; c.rotate(va); c.scale(1 - d.sq, 1); c.rotate(-va); }
    const g = c.createLinearGradient(-S/2, -S/2, S/2, S/2); g.addColorStop(0, '#fbf4e2'); g.addColorStop(1, '#d8caa6');
    c.beginPath(); c.roundRect(-S/2, -S/2, S, S, r); c.fillStyle = g; c.fill(); c.lineWidth = 1; c.strokeStyle = '#8f7d58'; c.stroke();
    c.fillStyle = '#2b1a10';
    if(d6 && PIP[d.face]){ const o = S * .27, pr = S * .085; for(const p of PIP[d.face]){ c.beginPath(); c.arc((p % 3 - 1) * o, ((p / 3 | 0) - 1) * o, pr, 0, 7); c.fill(); } }
    else { c.font = '700 15px Georgia,serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(d.face), 0, 1); }
    c.restore();
  }
  function fit(txt, max){ if(c.measureText(txt).width <= max) return txt; while(txt.length > 1 && c.measureText(txt + '…').width > max) txt = txt.slice(0, -1); return txt + '…'; }
  function draw(now){
    const job = cur; c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(bg, 0, 0); c.setTransform(DPR, 0, 0, DPR, 0, 0);
    c.font = '600 11px Georgia,serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = 'rgba(241,211,140,.9)'; c.fillText(fit(job.label, W - 2*M), M, TOP / 2 + 1);
    const t = job.settled ? clamp((now - job.settled) / 450, 0, 1) : 0, fading = job.kept.some(k => !k);
    for(const d of [...job.dice].sort((a, b) => a.kept - b.kept)) drawDie(d, fading && !d.kept ? t : 0, job.d6);
    if(t > 0){ const e = ease(t), y = H - BOT / 2 + (1 - e) * 6;   // plaque dans la bande de bois du bas : elle ne cache aucun dé
      c.globalAlpha = e; c.font = '700 14px Georgia,serif'; const tot = String(job.total), out = job.outcome ? '  ' + job.outcome : '';
      c.font = '600 12px Georgia,serif'; const ow = c.measureText(out).width; c.font = '700 14px Georgia,serif'; const tw = c.measureText(tot).width;
      const w = Math.min(W - 2*M - 8, tw + ow + 24), x0 = W/2 - w/2;
      c.beginPath(); c.roundRect(x0, y - 12, w, 24, 3); c.fillStyle = 'rgba(30,16,6,.93)'; c.fill(); c.strokeStyle = '#b8924a'; c.lineWidth = 1; c.stroke();
      c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillStyle = '#f1d38c'; c.fillText(tot, x0 + 12, y + 1);
      c.font = '600 12px Georgia,serif'; c.fillStyle = OUT_COL[job.cls] || '#f1d38c'; c.fillText(fit(out, w - tw - 24), x0 + 12 + tw, y + 1);
      c.globalAlpha = 1; }
  }

  // label, r = {dice, kept, total}, outcome, cls, detail : mêmes arguments que showDice
  function roll(label, r, outcome, cls, detail = {}){
    if(!r || !r.dice || !r.dice.length || typeof document === 'undefined') return;
    ensure();
    const pool = [...(r.kept || [])], kept = r.dice.map(v => { const i = pool.indexOf(v); if(i >= 0){ pool.splice(i, 1); return true; } return false; });
    const sides = detail.sides || 6, total = detail.total ?? (r.total + (detail.modifier || 0));
    const job = {label:String(label || ''), vals:r.dice.slice(0, 8), kept:kept.slice(0, 8), total, outcome:String(outcome || ''), cls:cls || '', d6:sides === 6 && r.dice.every(v => v >= 1 && v <= 6)};
    if(typeof Tabletop3D !== 'undefined' && Tabletop3D.dice(job, detail)) return;   // vue 3D : les dés roulent sur la table, près de l'action
    if(cur && !cur.settled || cur && queue.length){ queue.push(job); if(queue.length > 3) queue.splice(0, queue.length - 3); }   // l'IA peut enchaîner beaucoup de jets : on garde les derniers
    else start(job);
  }
  return {roll};
})();
