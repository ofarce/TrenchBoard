'use strict';
// ===== Auras permanentes : zone d'effet stylisée autour des figurines qui la portent =====
// Seules les règles qui s'appliquent en continu autour du porteur sont listées (pas les sorts, ACTIONS ni effets ponctuels).
// Clé = nom de la règle : capacité du profil, pouvoir goétique, ou règle d'un objet (EQ_INFO[objet].abs[].n).
// who : 'ami' (aide les alliés), 'ennemi' (gêne les ennemis). r : rayon en pouces, mesuré depuis le bord du socle.
const PERMANENT_AURAS = {
  // capacités de profil
  'Onward, Christian Soldiers!':{r:8, who:'ami', icon:'✚'},
  'Unholy Hymns':{r:u => typeof hymnRange === 'function' ? hymnRange(u) : 8, who:'ennemi', icon:'♫'},
  'Death Wail':{r:8, who:'ennemi', icon:'☠'},
  'Dread Harmony':{r:8, who:'ennemi', icon:'♫'},
  'Wretched Chorus':{r:8, who:'ami', icon:'♫'},
  'Aura of Lust':{r:4, who:'ennemi', icon:'♥'},
  'Aura of Pride':{r:8, who:'ennemi', icon:'♛'},
  'Barbed Embrace':{r:1, who:'ennemi', icon:'⛓'},
  'Disease Carrier':{r:1, who:'ennemi', icon:'☣'},
  'Pilgrim Bodyguard':{r:1, who:'ami', icon:'⛨'},
  'Black Grail Bodyguard':{r:1, who:'ami', icon:'⛨'},
  'Cadre of Flesh':{r:3, who:'ami', icon:'⛨'},
  // pouvoirs goétiques
  'Daemonium Meridianum':{r:6, who:'ennemi', icon:'⌛'},
  // objets (règle de l'objet)
  'Fanfare':{r:4, who:'ami', icon:'♪'},
  'Angelic Fanfare':{r:8, who:'ami', icon:'♪'},
  'Gathering Call':{r:4, who:'ami', icon:'♪'},
  'Bagpipes':{r:8, who:'ami', icon:'✚'},
  'Sandstorm':{r:12, who:'ennemi', icon:'≋'},
  'Kneel Before Me':{r:1, who:'ennemi', icon:'♛'},
  'Illusions':{r:3, who:'ennemi', icon:'◈'},
  'Cower Before The Lord':{r:1, who:'ennemi', icon:'✝'},
  'Sinister Whispers':{r:3, who:'ami', icon:'⛨'},
  'Searing Flames':{r:1, who:'ennemi', icon:'✹'},
  'Locus of Despair':{r:1, who:'ennemi', icon:'☣'},
  'Hack and Hew':{r:3, who:'ami', icon:'⚔'},
  'Glorious Advance':{r:3, who:'ami', icon:'✿'},
  'Indentured Computation':{r:1, who:'ami', icon:'⚖'},
  'Irresistible Delights':{r:8, who:'ennemi', icon:'◈'},
  'Most Conspicuous':{r:3, who:'ami', icon:'⛨'},
  'Distressing Presence':{r:1, who:'ennemi', icon:'✹'},
  'Rapt In Pleasure':{r:4, who:'ennemi', icon:'♥'},
  'Rhadamanthine Presence':{r:8, who:'ami', icon:'✝'},
};
const AURA_COL = {ami:[236, 200, 110], ennemi:[214, 72, 96]};

// Auras portées par une figurine : [{name, source, r, who, icon}], une seule par règle
function permanentAuras(u){
  const out = [], seen = new Set();
  const push = (rule, source) => { const a = PERMANENT_AURAS[rule]; if(!a || seen.has(rule)) return; seen.add(rule); const r = typeof a.r === 'function' ? a.r(u) : a.r; if(r > 0) out.push({name:rule, source, r, who:a.who, icon:a.icon}); };
  (u.def.abilList || []).forEach(([n]) => push(n, n));
  (u.powers || []).forEach(p => push(typeof p === 'string' ? p : p.n, 'goétique'));
  (u.items || []).forEach(item => { const info = typeof EQ_INFO !== 'undefined' && EQ_INFO[item]; if(info) info.abs.forEach(a => push(a.n, item)); });
  return out;
}

// Dessin sur le plateau (canvas 2D, aussi posé sur le sol en vue 3D) : halo dégradé, cercle en pointillés qui tourne lentement, icône et rayon sur le bord
function drawPermanentAuras(){
  if(!G || !G.units) return;
  const t = Date.now() / 1000;
  alive().filter(u => u.placed).forEach(u => {
    const list = permanentAuras(u); if(!list.length) return;
    // plusieurs règles de même rayon et même camp : un seul cercle, icônes regroupées
    const groups = new Map(); list.forEach(a => { const k = a.r + '|' + a.who; if(!groups.has(k)) groups.set(k, {r:a.r, who:a.who, icons:[]}); const g = groups.get(k); if(!g.icons.includes(a.icon)) g.icons.push(a.icon); });
    [...groups.values()].sort((a, b) => b.r - a.r).forEach((g, gi) => {
      const [cr, cg, cb] = AURA_COL[g.who], dim = u.down ? 0.45 : 1, x = px(u.x), y = px(u.y), r0 = px(u.r), R = px(u.r + g.r);
      const pulse = 0.85 + 0.15 * Math.sin(t * 1.6 + u.id + gi);
      ctx.save();
      const grad = ctx.createRadialGradient(x, y, r0, x, y, R);
      grad.addColorStop(0, `rgba(${cr},${cg},${cb},0)`); grad.addColorStop(0.6, `rgba(${cr},${cg},${cb},${0.07 * dim})`); grad.addColorStop(1, `rgba(${cr},${cg},${cb},${0.26 * dim * pulse})`);
      ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = `rgba(${cr},${cg},${cb},${0.85 * dim})`; ctx.lineWidth = Math.max(1.6, px(0.09)); ctx.setLineDash([px(0.35), px(0.25)]); ctx.lineDashOffset = -t * px(0.4) * (g.who === 'ami' ? 1 : -1);
      ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      if(R > 22){   // étiquette sur le bord, décalée selon le cercle pour ne pas se superposer
        const ang = -Math.PI / 2 + gi * 0.55, lx = x + Math.cos(ang) * R, ly = y + Math.sin(ang) * R, txt = g.icons.join('') + ' ' + g.r + '″';
        const fs = Math.max(12, px(0.62)), h = fs * 1.45;   // taille liée à l'échelle du plateau : lisible même quand le canvas est réduit à l'écran
        ctx.font = `bold ${fs}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const w = ctx.measureText(txt).width + fs * 0.8;
        ctx.fillStyle = `rgba(20,16,12,${0.8 * dim})`; ctx.strokeStyle = `rgba(${cr},${cg},${cb},${0.7 * dim})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(lx - w / 2, ly - h / 2, w, h, h / 2) : ctx.rect(lx - w / 2, ly - h / 2, w, h); ctx.fill(); ctx.stroke();
        ctx.fillStyle = `rgba(${cr},${cg},${cb},${dim})`; ctx.fillText(txt, lx, ly + 0.5);
      }
      ctx.restore();
    });
  });
}
