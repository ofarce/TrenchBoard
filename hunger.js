'use strict';
// ===== Cult of the Black Grail : Order of the Fly, Dirge (Bereaved), The Great Hunger (Strains, Eternal Appetence, Ravenous Infection) =====

const isGH = side => /thegreathunger/.test((SETUP[side] || {}).fid || '');
const GH_RX = /thegreathunger/;
const hungerHag = u => alive(u.side).some(h => h.def.n === 'Matagot Hag' && edge(h, u) <= 8);

// ---------- Strains ----------
const STRAINS = [
  {n:'Hellfly Host', c:0, text:'Mouvement 6″/Flying et mot-clé Flying ; perd Undead Fortitude. (coût non indiqué dans la règle : gratuit)'},
  {n:'Papillal Hide', c:5, text:'Pas besoin de ligne de vue sur la cible pour une Charge.'},
  {n:'Rotten Cutters', c:10, text:'Ses attaques de mêlée ont Cleave 2.'},
  {n:'Unending Starvation', c:10, text:'+1″ de mouvement.'},
  {n:'Devouring Jaws', c:2, lim:1, text:'Action Devour : attaque de mêlée sans arme (Critical) sur un ennemi à 1″ ; si la cible n’est pas hors de combat, +1 marqueur de sang sur le mangeur.'},
  {n:'Grasping Maw', c:15, text:'Action Grasp (jet risqué) : tire un ennemi en vue à 12″ de 3″ en ligne droite vers le modèle.'},
  {n:'Lockjaw Bite', c:15, text:'Un ennemi qui fait une Retraite à 1″ reçoit 1 marqueur d’infection avant les attaques de mêlée.'},
];
const strainMax = d => /^(Cradle )?Ravenous$/.test(d.n) ? 3 : 1;

(function hungerPatch(){
  for(const k in FACTIONS){
    const F = FACTIONS[k];
    // Order of the Fly (bande de base) : jusqu'à 3 Plague Knights (la validation fixe la combinaison avec le Lord of Tumours)
    if(k === 'fc_cultoftheblackgrail') (F.units || []).filter(d => d.n === 'Plague Knight').forEach(d => { d.max = 3; });
    // Dirge : les Fly Bereaved ont le même Battlekit que les Bereaved (armes à distance, grenades, instrument ou Troop Flag)
    if(/dirgeofthegreathegemon/.test(k)){
      const b = (F.units || []).find(d => d.n === 'Bereaved'), fb = (F.units || []).find(d => d.n === 'Fly Bereaved');
      if(b && fb){ fb.lock = [...b.lock]; fb.allowCat = b.allowCat; fb.bk = b.bk; fb.fixed = Object.assign({}, b.fixed); }
    }
    if(GH_RX.test(k)){
      (F.units || []).filter(d => d.n === 'Butcher Knight').forEach(d => {
        if(!d.up.some(u => u.n === 'Knight of Twin Cleavers')) d.up.push({n:'Knight of Twin Cleavers', c:5, kws:['ignoreOffhandWeapon'], eqs:[], text:'Ignore Off-hand : les attaques avec la seconde arme ne subissent pas le malus de main faible.'});
      });
      (F.units || []).forEach(d => {
        if(d.n === 'Cradle Ravenous') d.max = 3;   // Cradle of Filth : 0-3
        if(d.merc && d.n !== 'Cradle Ravenous') return;
        d.up = d.up || [];
        STRAINS.forEach(s => { if(!d.up.some(x => x.n === s.n)) d.up.push({n:s.n, c:s.c, lim:s.lim || 0, kws:[], eqs:[], text:'Strain — ' + s.text, strain:true}); });
      });
    }
  }
  WEAPONS.x_devour = {n:'Devour', t:'m', hands:1, kw:['critical'], generic:true};
  if(typeof PIL_CODED !== 'undefined') PIL_CODED.add(normName('Ravenous Infection'));
})();

// ---------- Validation de composition ----------
function hungerValidate(S, errs){
  const fid = S.fid, defs = S.roster.map(e => unitDef(fid, e.t)).filter(Boolean), count = rx => defs.filter(d => rx.test(d.n)).length;
  if(/cultoftheblackgrail/.test(fid)) S.roster.forEach(e => { const d = unitDef(fid, e.t); if(d && /must have a suit of armour/i.test(d.bk || '') && (!eff(fid, e).armour || eff(fid, e).armour === 'none')) errs.push(`${d.n} : doit porter une armure`); });
  if(fid === 'fc_cultoftheblackgrail'){   // The Order of the Fly
    const lords = count(/^Lord of Tumors$/), pks = count(/^Plague Knight$/);
    const ok = (lords === 1 && pks <= 2) || (lords === 0 && pks >= 1 && pks <= 3);
    if(!ok) errs.push('Order of the Fly : soit 1 Lord of Tumours + 0-2 Plague Knights, soit 1-3 Plague Knights sans Lord of Tumours');
  }
  if(GH_RX.test(fid)){
    S.roster.forEach(e => { const d = unitDef(fid, e.t); if(!d) return; const n = (e.ups || []).filter(u => STRAINS.some(s => s.n === u)).length; if(n > strainMax(d)) errs.push(`${d.n} : ${n} Strains (max ${strainMax(d)})`); });
    if(count(/^Great Maw$/)){
      let rest = 0; S.roster.forEach(e => { const d = unitDef(fid, e.t); if(d && d.n !== 'Great Maw') rest += entryCost(fid, e); });
      if(rest < 1000) errs.push(`The Great Maw : le reste de la bande doit coûter 1000 ducats ou plus (${rest} actuellement)`);
    }
  }
}

// ---------- Effets sur le modèle ----------
function hungerMakeUnit(u, e){
  const ups = e.ups || [], has = n => ups.includes(n);
  if(has('Hellfly Host')){ u.move = 6; u.fly = true; u.noUF = true; }
  if(has('Unending Starvation')) u.move += 1;
  if(has('Papillal Hide')) u.noLOSCharge = true;
  if(has('Rotten Cutters')) u.cleaveMelee = 2;
  if(has('Devouring Jaws')) u.devour = true;
  if(has('Grasping Maw')) u.grasp = true;
  if(has('Lockjaw Bite')) u.lockjaw = true;
  if(/^Dessicated Husk$/.test(u.def.n)) u.critMelee = true;   // Desiccated Husks : attaques de mêlée Critical
}

// Lockjaw Bite : avant les attaques de mêlée contre un modèle qui fait Retraite
async function hungerOnRetreat(u){
  for(const h of foes(u).filter(h => h.lockjaw && !h.dead && edge(h, u) <= 1)){
    G.infPlace = true; try { await giveBlood(h, u, 1); } finally { G.infPlace = false; }
    log(`<small>Lockjaw Bite : ${ulabel(u)} reçoit 1 marqueur d'infection en battant en retraite devant ${ulabel(h)}.</small>`);
  }
}

// ---------- Eternal Appetence ----------
const APPETITES = {
  agonised:{n:'Agonised Churning', txt:'À l’activation d’un modèle ami à 8″ d’une Matagot Hag avec ≥2 infections : il peut retirer 2 infections et les placer sur un ennemi à 1″ (non Artificiel/Démoniaque).'},
  ruinous:{n:'Ruinous Masticating', txt:'+1 infection sur chaque autre modèle ami à 8″ de la Matagot Hag ; l’adversaire ne peut pas dépenser les infections d’un ami à ≥2 infections pour pénaliser ses attaques de mêlée.'},
  spasmodic:{n:'Spasmodic Wretching', txt:'+1 infection sur chaque autre modèle ami à 8″ de la Matagot Hag ; -1D aux attaques à distance contre un ami à ≥2 infections.'},
  vile:{n:'Vile Craving', txt:'À l’activation d’un modèle ami à 8″ d’une Matagot Hag avec ≥2 infections : il peut retirer 2 infections et avancer de la moitié de son mouvement (max 4″) vers l’ennemi le plus proche.'},
};
async function hungerTurnStart(){
  G.hunger = G.hunger || {};
  for(const s of [0, 1]){
    if(!isGH(s) || !alive(s).length) continue;
    let k;
    if(isAI(s)){ const hag = alive(s).some(h => h.def.n === 'Matagot Hag'); k = hag ? pick(['ruinous', 'spasmodic', 'agonised', 'vile']) : 'ruinous'; }
    else k = await askFor(s,`Eternal Appetence — ${SETUP[s].name}`, Object.entries(APPETITES).map(([key, a]) => ({label:a.n, value:key})), Object.values(APPETITES).map(a => `<b>${a.n}</b> : ${a.txt}`).join('<br>'));
    G.hunger[s] = k; log(`<b>Eternal Appetence :</b> ${SETUP[s].name} — ${APPETITES[k].n}.`);
    if(k === 'ruinous' || k === 'spasmodic'){
      const hags = alive(s).filter(h => h.def.n === 'Matagot Hag');
      alive(s).filter(m => m.def.n !== 'Matagot Hag' && hags.some(h => edge(h, m) <= 8)).forEach(m => { const h=hags.find(h=>edge(h,m)<=8); abilityFx(k==='ruinous'?'aura':'infection',h,m); m.inf = Math.min(6, (m.inf || 0) + 1); fx(m.x, m.y, '+🦠', '#9c4'); });
    }
  }
}
function hungerStep(v, src, dist){
  if(v.noForce) return 0;   // déplacement en ligne droite vers src, arrêté par contact, obstacle ou terrain difficile/dangereux
  const ang = Math.atan2(src.y - v.y, src.x - v.x), st = getStatic(v.r); let moved = 0;
  for(let s = 0.25; s <= dist + 1e-9; s += 0.25){
    const nx = v.x + Math.cos(ang)*0.25, ny = v.y + Math.sin(ang)*0.25, k = cellIdx(nx, ny);
    if(Math.hypot(nx - src.x, ny - src.y) < src.r + v.r + 0.05 || st.blocked[k] || st.mul[k] > 1 || st.danger[k] || alive().some(o => o !== v && Math.hypot(nx - o.x, ny - o.y) < v.r + o.r)) break;
    v.x = nx; v.y = ny; moved += 0.25;
  }
  return moved;
}
async function hungerActivationStart(x){
  const k = G.hunger && G.hunger[x.side]; if(!k || (k !== 'agonised' && k !== 'vile') || (x.inf || 0) < 2 || !hungerHag(x)) return;
  if(k === 'agonised'){
    const tg = foes(x).filter(e => edge(x, e) <= 1 && !e.kw.has('artificial') && !e.kw.has('demonic')); if(!tg.length) return;
    let go = true, t = tg[0];
    if(!isAI(x.side)){ const c = await askFor(x.side,'Agonised Churning', [...tg.map((e, i) => ({label:`Sur ${e.name}`, value:i})), {label:'Non', value:-1}], `${x.name} : retirer 2 infections et les placer sur un ennemi à 1″ ?`); go = c >= 0; if(go) t = tg[c]; }
    if(go){ abilityFx('transfer',x,t); x.inf -= 2; t.inf = Math.min(6, (t.inf || 0) + 2); fx(t.x, t.y, '+🦠🦠', '#9c4'); log(`<b>Agonised Churning :</b> ${ulabel(x)} transmet 2 infections à ${ulabel(t)}.`); }
  } else {
    const en = foes(x).sort((a, b) => edge(x, a) - edge(x, b))[0]; if(!en || edge(x, en) <= 1) return;
    let go = true;
    if(!isAI(x.side)) go = !!await askFor(x.side,'Vile Craving', [{label:'Avancer', value:1}, {label:'Non', value:0}], `${x.name} : retirer 2 infections et avancer de ${Math.min(4, x.move/2)}″ vers ${en.name} ?`);
    if(go){ abilityFx('craving',en,x); x.inf -= 2; const m = hungerStep(x, en, Math.min(4, x.move/2)); log(`<b>Vile Craving :</b> ${ulabel(x)} avance de ${m.toFixed(1)}″ vers ${ulabel(en)}.`); }
  }
}

// ---------- Actions ----------
function hungerSpecials(u){
  const o = [];
  if(hasAb(u, 'Ravenous Infection')) o.push({key:'ex:hg:rinf', n:'Ravenous Infection', tip:'Jet risqué. Réussite : 1 marqueur d’infection sur un autre modèle à 1″ ; l’activation prend fin ensuite.', used:!!u.used['ex:hg:rinf'], coded:true});
  if(u.devour) o.push({key:'ex:hg:devour', n:'Devour (Devouring Jaws)', tip:STRAINS[4].text, used:!!u.used['ex:hg:devour'] || !!u.used.fight || u.shotNonAssault, coded:true});
  if(u.grasp) o.push({key:'ex:hg:grasp', n:'Grasp (Grasping Maw)', tip:STRAINS[5].text, used:!!u.used['ex:hg:grasp'], coded:true});
  return o;
}
async function hungerRun(u, key){
  if(key === 'ex:hg:rinf'){
    u.used[key] = true; note(u, 'Ravenous Infection');
    const res = await successRoll(u, {risky:true, label:'Ravenous Infection'}); if(res === 'fail') return;
    const tg = alive().filter(o => o !== u && edge(u, o) <= 1);
    if(!tg.length){ log('<small>Ravenous Infection : aucun modèle à 1″.</small>'); endAct(); return; }
    const go = async t => { abilityFx('infection',u,t); t.inf = Math.min(6, (t.inf || 0) + 1); fx(t.x, t.y, '+🦠', '#9c4'); log(`${ulabel(u)} infecte ${ulabel(t)} (+1 marqueur d’infection).`); endAct(); };
    if(isAI(u.side)) return go(tg.filter(t => t.side !== u.side)[0] || tg[0]);
    G.mode = {type:'pick', hint:'Cliquez sur le modèle à infecter (1″).', targets:tg, cb:go}; return;
  }
  if(key === 'ex:hg:devour'){
    const tg = foes(u).filter(e => edge(u, e) <= 1 && !isHidden(e));
    if(!tg.length){ log('<small>Devour : aucun ennemi à 1″.</small>'); return; }
    const go = async t => { u.used[key] = true; u.used.fight = true; u.fought = true; u.fort = false; note(u, 'Devour : ' + t.name); abilityFx('devour',u,t); log(`${ulabel(u)} dévore ${ulabel(t)} (Devouring Jaws).`);
      await resolveAttack(u, t, 'x_devour', {melee:true}); if(!t.dead && !u.dead){ await giveBlood(u, u, 1); log(`<small>Devour : ${u.name} reçoit 1 marqueur de sang.</small>`); } };
    G.mode = {type:'pick', hint:'Cliquez sur l’ennemi à dévorer (1″).', targets:tg, cb:go}; return;
  }
  if(key === 'ex:hg:grasp'){
    u.used[key] = true; note(u, 'Grasping Maw');
    const res = await successRoll(u, {risky:true, label:'Grasping Maw'}); if(res === 'fail') return;
    const tg = foes(u).filter(e => edge(u, e) <= 12 && hasLOS(u, e) && !isHidden(e));
    if(!tg.length){ log('<small>Grasping Maw : aucun ennemi en vue à 12″.</small>'); return; }
    const go = async t => { abilityFx('grasp',u,t); const m = hungerStep(t, u, 3); log(`${ulabel(u)} attire ${ulabel(t)} de ${m.toFixed(1)}″ (Grasping Maw).`); };
    if(isAI(u.side)) return go(tg.sort((a, b) => edge(u, b) - edge(u, a))[0]);
    G.mode = {type:'pick', hint:'Cliquez sur l’ennemi à attirer (12″, en vue).', targets:tg, cb:go}; return;
  }
}
