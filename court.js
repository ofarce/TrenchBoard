'use strict';
// ===== Court of the Seven-Headed Serpent : Marqueurs de Péché, pouvoirs et sorts goétiques, règles de bande =====
// Texte des règles : compendium Trench Companion (Goetic Powers, Sin Markers, règles de chaque Péché).
const COURT_RX = /courtofthesevenheadedserpent/;
const isCourt = side => COURT_RX.test(SETUP[side].fid);
const courtVar = side => { const m = /_fv_(.*)$/.exec(SETUP[side].fid); return m ? m[1] : 'base'; };
const pn = s => normName(s).replace(/\bblessings\b/, 'blessing').replace(/^the /, '').replace(/ sort$/, '');
const hasP = (u, n) => !!(u.powers && u.powers.has(pn(n)));
const isDemonic = u => u.kw.has('demonic');
const isBG = u => u.kw.has('blackGrail');

// Pouvoirs supplémentaires de la bande (listes d'élite du Court)
const COURT_EXTRA = [
  {n:'Raining Blood', c:10, lim:3, apply:['*ELITE*'], spell:'1-3', cast:true, kind:'a', text:'GOETIC (1-3) : Cast Spell. Cible autant d\'ennemis à 18\'\' (sans LdV) que de marqueurs de Péché payés ; place 1 marqueur de sang sur chacun.'},
  {n:'Infernal Challenge', c:10, lim:0, apply:['Hell Knight'], spell:'', cast:false, kind:'t', text:'+1 dé de blessure aux attaques de mêlée contre une cible ayant le mot-clé TOUGH.'},
];
// Black Heart : pouvoir goétique achetable par les Élites des bandes du Court of the Seven-Headed Serpent seulement.
const blackHeartTemplate = (FACTIONS.fc_courtofthesevenheadedserpent_fv_goldenseatofgreed.goetic || []).find(p => p.n === 'Black Heart');
if(blackHeartTemplate) for(const k of FACTION_ORDER){
  if(!COURT_RX.test(k)) continue;
  const F = FACTIONS[k]; F.goetic = F.goetic || [];
  if(!F.goetic.some(p => p.n === 'Black Heart')) F.goetic.push(Object.assign({}, blackHeartTemplate));
}
(function(){
  for(const k of FACTION_ORDER){
    if(!COURT_RX.test(k)) continue; const F = FACTIONS[k]; F.goetic = F.goetic || [];
    F.goetic.forEach(p => { if(p.cast && p.n === 'Greedy Hearts') p.n = 'Greedy Hearts (sort)'; if(p.n === 'Burning Inferno'){ p.c = 0; p.innate = true; } });   // v1.1 : Burning Inferno inné et gratuit pour le Sorcerer
    COURT_EXTRA.forEach(p => { if(!F.goetic.some(q => q.n === p.n)) F.goetic.push(Object.assign({}, p)); });
    F.units.forEach(u => { if(u.n === 'Wretched') { u.max = 99; u.maxByDemonic = true; } });
    if(k === 'fc_courtofthesevenheadedserpent'){
      // Coûts de la composition 1.1 fournie ; les anciennes lignes d'armurerie
      // coexistent dans le compendium avec les nouvelles.
      ownArm(F);
      for(const c in F.arm){ const m = new Map(); F.arm[c].forEach(i => m.set(i.id, i)); F.arm[c] = [...m.values()]; }   // doublons de l'armurerie : la ligne la plus récente remplace l'ancienne
      F.arm.melee = F.arm.melee.map(i => i.id === 'malebranche' ? Object.assign({}, i, {c:35}) : i.id === 'torture' ? Object.assign({}, i, {c:10}) : i);
      F.arm.ranged = F.arm.ranged.map(i => i.id === 'x_fiendbound_gattling_gun' ? Object.assign({}, i, {c:20}) : i);
      F.arm.gren = F.arm.gren.map(i => i.id === 'x_jaws_of_iron' ? Object.assign({}, i, {c:5}) : i);
      const knight = F.units.find(d => d.n === 'Hell Knight');
      if(knight && !knight.up.some(u => u.n === 'Corpse Candles')) knight.up.push({n:'Corpse Candles', c:5, kws:[], eqs:[], text:'Option de la composition 1.1 ; effet à appliquer manuellement.'});
    }
  }
})();
const goeticFor = (fkey, def) => (FACTIONS[fkey].goetic || []).filter(p => p.apply.some(a => a === '*ELITE*' ? def.kw.includes('elite') : normName(def.n).startsWith(normName(a)) || normName(a).startsWith(normName(def.n))));
// Coût d'un sort : '1-3' -> [1,2,3] ; '2/4/6' -> [2,4,6] ; '2' -> [2]
function spellCosts(text){
  const m = /GOETIC \(([^)]*)\)/i.exec(text || ''); if(!m) return null; const s = m[1];
  if(/\//.test(s)) return s.split('/').map(Number); const r = /(\d+)\s*-\s*(\d+)/.exec(s); if(r) return Array.from({length:+r[2] - +r[1] + 1}, (_, i) => +r[1] + i); return [num(s) || 1];
}
function powerText(name){
  for(const k in ABILITY_FULL) if(pn(k) === pn(name)) return ABILITY_FULL[k];
  for(const k of FACTION_ORDER){ const p = (FACTIONS[k].goetic || []).find(q => pn(q.n) === pn(name)); if(p) return p.text; }
  return '';
}

// ================= Marqueurs de Péché =================
function gainSin(u, n = 1, why = ''){
  if(!n || u.dead) return; const b = u.sin || 0; u.sin = Math.min(6, b + n);
  if(u.sin > b){ fx(u.x, u.y, `+${u.sin - b} Péché`, '#c9a0ff'); log(`<small>☠ ${u.name} gagne ${u.sin - b} marqueur(s) de Péché${why ? ' — ' + why : ''}.</small>`); }
}
const weregild = () => G.turn <= 1 ? 100 : G.turn === 2 ? 80 : G.turn === 3 ? 60 : 40;
// Remplace des marqueurs de sang par des marqueurs de Péché (Mortal Suffering, Avaritian Audit) ou retire du Péché (Perversion of God's Laws)
async function courtBloodIntercept(src, t, n){
  let kept = n;
  // Perversion of God's Laws : l'adversaire peut retirer 1 Péché à un modèle démoniaque au lieu de placer du sang
  if(isCourt(t.side) && isDemonic(t) && (t.sin || 0) > 0 && src && src.side !== t.side){
    const max = Math.min(kept, t.sin); let x = 0;
    if(isAI(src.side)) x = max; else x = await askFor(src.side,'Perversion of God\'s Laws', spendButtons(max), `${t.name} porte ${t.sin} marqueur(s) de Péché : vous pouvez en retirer à la place de placer du sang (${kept} marqueur(s) de sang prévus).`);
    if(x){ t.sin -= x; kept -= x; log(`<small>${t.name} perd ${x} marqueur(s) de Péché au lieu de sang.</small>`); }
  }
  // Mortal Suffering : un modèle démoniaque qui placerait du sang sur un ennemi peut mettre du Péché sur lui-même
  if(src && src.side !== t.side && isCourt(src.side) && isDemonic(src) && kept > 0){
    const v = courtVar(src.side); let ok = v === 'base';
    if(v === 'goldenseatofgreed') ok = (t.cost || 0) >= weregild();            // Avaritian Audit
    if(ok && (src.sin || 0) < 6){
      const max = Math.min(kept, 6 - (src.sin || 0)); let x = 0;
      if(isAI(src.side)) x = max; else x = await askFor(src.side,v === 'base' ? 'Mortal Suffering' : 'Avaritian Audit', spendButtons(max), `${src.name} peut placer du Péché sur lui-même à la place de sang sur ${t.name} (${kept} marqueur(s)).`);
      if(x){ gainSin(src, x, v === 'base' ? 'Mortal Suffering' : 'Avaritian Audit'); kept -= x; }
    }
  }
  return kept;
}

// ================= Réserve et paiement des sorts =================
// Les sorts se paient en marqueurs de sang retirés à des modèles non Démoniaques / non Black Grail (amis ou ennemis, n'importe où),
// ou en marqueurs de Péché des modèles amis.
// v1.1 : une bande de la Cour paie UNIQUEMENT en Péchés de modèles amis DEMONIC (Lust : tout modèle ami) ; les autres lanceurs gardent l'ancien paiement en sang.
function goeticPool(caster){
  const pool = [], court = isCourt(caster.side), lust = court && courtVar(caster.side) === 'fleshdivanoflust';
  alive().forEach(u => {
    if(!court && u.blood > 0 && !isDemonic(u) && !isBG(u)) pool.push({u, kind:'sang', n:u.blood});
    if((u.sin || 0) > 0 && u.side === caster.side && (isDemonic(u) || lust)) pool.push({u, kind:'péché', n:u.sin});
  });
  return pool;
}
const poolTotal = caster => goeticPool(caster).reduce((s, e) => s + e.n, 0);
function autoAllocate(caster, cost){
  const pool = goeticPool(caster); const rank = e => e.kind === 'péché' && e.u.side === caster.side ? 0 : e.kind === 'sang' && e.u.side === caster.side ? 1 : 2;
  pool.sort((a, b) => rank(a) - rank(b) || b.n - a.n); const take = []; let left = cost;
  for(const e of pool){ if(left <= 0) break; const k = Math.min(left, e.n); take.push({u:e.u, kind:e.kind, n:k}); left -= k; }
  return left > 0 ? null : take;
}
function allocationModal(caster, cost, title){
  if(typeof onlineActive==='function'&&onlineActive())return onlineAllocation(caster,cost,title);
  return new Promise(res => {
    const pool = goeticPool(caster), take = pool.map(() => 0); const m = $('#modal'); m.classList.remove('hidden');
    const draw = () => {
      const sum = take.reduce((a, b) => a + b, 0);
      m.innerHTML = `<div class="box wide"><h3>${title} — payer ${cost} marqueur(s)</h3><p>${isCourt(caster.side) ? 'Retirez des marqueurs de Péché de modèles amis.' : 'Retirez des marqueurs de sang (modèles non Démoniaques, amis ou ennemis) ou de Péché (modèles amis).'} <b>${sum} / ${cost}</b></p>
        <div class="alloc">${pool.map((e, i) => `<div class="arow"><span style="color:${HUD_COL[e.u.side]}">${e.u.name}</span> <small>${e.kind === 'sang' ? '🩸 sang' : '☠ péché'} (${e.n})</small><span><button data-i="${i}" data-d="-1">−</button> <b>${take[i]}</b> <button data-i="${i}" data-d="1">+</button></span></div>`).join('')}</div>
        <div class="btns"><button id="aAuto">Auto</button><button id="aOk" ${sum === cost ? '' : 'disabled'}>Payer</button><button id="aNo">Annuler</button></div></div>`;
      m.querySelectorAll('button[data-i]').forEach(b => b.onclick = () => { const i = +b.dataset.i, d = +b.dataset.d; take[i] = clamp(take[i] + d, 0, pool[i].n); if(take.reduce((a, c) => a + c, 0) > cost) take[i] -= 1; draw(); });
      $('#aAuto').onclick = () => { const a = autoAllocate(caster, cost) || []; take.fill(0); a.forEach(x => { const i = pool.findIndex(e => e.u === x.u && e.kind === x.kind); if(i >= 0) take[i] = x.n; }); draw(); };
      $('#aOk').onclick = () => { m.classList.add('hidden'); res(pool.map((e, i) => ({u:e.u, kind:e.kind, n:take[i]})).filter(x => x.n > 0)); };
      $('#aNo').onclick = () => { m.classList.add('hidden'); res(null); };
    };
    draw();
  });
}
// Paie un sort : retourne {cost, sin, blood} ou null
async function payGoetic(caster, name, costs, text){
  if(caster.freeSpell){ caster.freeSpell = false; const cost = Math.max(...costs); log(`✦ ${ulabel(caster)} lance <b>${name}</b> gratuitement (Infanticide, coût ${cost} ignoré).`); fx(caster.x, caster.y - 1, '✦ ' + name, '#c9a0ff'); return {cost, sin:0, blood:0}; }
  const total = poolTotal(caster); const ok = costs.filter(c => c <= total); if(!ok.length){ log(`<small>${caster.name} : pas assez de marqueurs pour lancer ${name}.</small>`); return null; }
  let cost = ok[0];
  if(ok.length > 1){
    if(isAI(caster.side)) cost = ok.length > 2 ? ok[1] : ok[0];
    else cost = await askFor(caster.side,name, ok.map(c => ({label:`Payer ${c}`, value:c})), (text || '').slice(0, 220));
  }
  let take;
  if(isAI(caster.side)) take = autoAllocate(caster, cost); else take = await allocationModal(caster, cost, name);
  if(!take) return null;
  let sin = 0, blood = 0;
  take.forEach(x => { if(x.kind === 'sang'){ x.u.blood -= x.n; blood += x.n; } else { x.u.sin -= x.n; sin += x.n; } });
  log(`✦ ${ulabel(caster)} lance <b>${name}</b> (coût ${cost} : ${blood} sang, ${sin} Péché) — ${take.map(x => `${x.u.name} −${x.n}`).join(', ')}`);
  const style=/Blood Magic/i.test(name)?'pain':/Serpent Moon/i.test(name)?'moon':/Oracle Beast Cloak/i.test(name)?'beast':/Shadow Walker/i.test(name)?'shadow':/Raining Blood/i.test(name)?'blood':/Dread Harmony|Chorus/i.test(name)?'aura':'scripture';
  abilityFx(style,caster,caster); fx(caster.x, caster.y - 1, '✦ ' + name, '#c9a0ff');
  return {cost, sin, blood};
}
async function offerSpell(u, name, why){
  // Sorts de réaction : proposés au joueur (ou lancés automatiquement par l'IA s'ils sont abordables)
  if(!hasP(u, name)) return null; const costs = spellCosts(powerText(name)) || [1];
  if(poolTotal(u) < costs[0]) return null;
  if(!isAI(u.side)){ const c = await askFor(u.side,`${name} ?`, [{label:`Lancer ${name}`, value:1}, {label:'Non', value:0}], `${u.name} : ${why}<br><small>${powerText(name).slice(0, 260)}</small>`); if(!c) return null; }
  return payGoetic(u, name, costs, powerText(name));
}

// ================= Hooks de jeu =================
// Avant une attaque : Blood Magic (+1 dé de blessure à toutes les blessures de l'attaque)
async function courtPreAttack(att){ if(hasP(att, 'Blood Magic')){ const r = await offerSpell(att, 'Blood Magic', '+1 dé de blessure à toutes les blessures de cette attaque.'); if(r) return 1; } return 0; }
// Avant une blessure sur t : Blessing of the Serpent Moon (-1 modificateur par 2 marqueurs payés)
async function courtPreInjury(t){
  if(hasP(t, 'Blessing of the Serpent Moon')){ const costs = spellCosts(powerText('Blessings of the Serpent Moon')) || [2, 4, 6];
    if(poolTotal(t) >= costs[0]){ let go = true; if(!isAI(t.side)) go = !!await askFor(t.side,'Blessing of the Serpent Moon ?', [{label:'Lancer', value:1}, {label:'Non', value:0}], `${t.name} : -1 au modificateur de blessure par 2 marqueurs payés (2/4/6).`);
      if(go){ const r = await payGoetic(t, 'Blessing of the Serpent Moon', costs, ''); if(r) return -Math.floor(r.cost/2); } } }
  return 0;
}
// Après le jet de blessure : Oracle Beast Cloak (résultat → Sans effet, une fois par tour)
async function courtPostInjury(t, out){
  if(out !== 'none' && hasP(t, 'Oracle Beast Cloak') && t.oracleTurn !== G.turn && !t.items.includes('Bestial Skin Cloak')){
    const r = await offerSpell(t, 'Oracle Beast Cloak', 'le résultat de la blessure devient Sans effet (une fois par tour).'); if(r){ t.oracleTurn = G.turn; return 'none'; } }
  return out;
}
// Quand t est mis À terre : Too Proud to Fall
async function courtOnDown(t){
  if(hasP(t, 'Too Proud to Fall')){ const r = await offerSpell(t, 'Too Proud to Fall', 'le modèle ignore le résultat « À terre ».'); if(r) return true; } return false;
}
// Avant un jet de réussite : Black Heart (+1D), Taedium Operandi (jet risqué + 2 Péché)
async function courtPreRoll(u, o){
  const out = {mod:0, risky:false, notes:[]};
  if(hasP(u, 'Black Heart') && poolTotal(u) >= 1 && !(o && o.noSpell)){
    let go = isAI(u.side) ? (o && o.attack) : false;
    if(!isAI(u.side)) go = !!await askFor(u.side,'Black Heart ?', [{label:'Lancer (1)', value:1}, {label:'Non', value:0}], `${u.name} : +1D à ce jet (${(o && o.label) || 'jet'}).`);
    if(go){ const r = await payGoetic(u, 'Black Heart', [1], ''); if(r){ out.mod += 1; out.notes.push('Black Heart +1D'); } }
  }
  if(isCourt(u.side) && courtVar(u.side) === 'silkbedofsloth' && isDemonic(u) && !(G.act && G.act.taedium) && (u.sin || 0) <= 4 && !(o && o.noSpell)){
    let go = false; if(isAI(u.side)) go = false; else go = !!await askFor(u.side,'Taedium Operandi ?', [{label:'Jet risqué + 2 Péché', value:1}, {label:'Non', value:0}], `${u.name} : transformer ce jet en jet risqué et gagner 2 marqueurs de Péché (une fois par activation).`);
    if(go){ out.risky = true; if(G.act) G.act.taedium = true; gainSin(u, 2, 'Taedium Operandi'); out.notes.push('Taedium Operandi'); }
  }
  return out;
}
// Après blessure : effets des pouvoirs liés au sang placé et aux règles de Péché
async function courtAfterBlood(att, t, placed, out, w, o){
  if(placed > 0){
    if(o.melee && hasP(t, 'Belly of the Beast')) await giveBlood(t, att, 1);
    if(o.melee && hasP(att, 'Eater of the Flesh') && !isDemonic(t) && !isBG(t)) att.blood = Math.max(0, att.blood - placed);
    if(hasP(t, 'Wounded Pride') && !att.kw.has('elite') && ['r','g','m'].includes(w.t) && (o.bloodPlaced??placed)>0) await giveBlood(t, att, o.bloodPlaced??placed);
  }
  const sv = isCourt(att.side) ? courtVar(att.side) : '';
  if(sv === 'ironcuruleofwrath' && isDemonic(att) && w.kw.includes('fire') && att.side !== t.side) gainSin(att, 1, 'Exterminans Omnium');
  if(sv === 'hungeringthroneofgluttony' && isDemonic(att) && o.melee && t.down && !att._omnia){ att._omnia = true; gainSin(att, 1, 'Omnia Devoranda'); }
  if((out === 'down' || out === 'ooa') && isCourt(att.side) && isDemonic(att)){
    if(sv === 'blackklismosofenvy' && att.side !== t.side) alive(att.side).filter(f => f !== att && isDemonic(f) && edge(f, att) <= 6).forEach(f => gainSin(f, 1, 'Potestas Negata'));
    if(sv === 'hungeringthroneofgluttony' && out === 'down') gainSin(att, 1, 'Omnia Devoranda');
  }
}
// Début d'activation : Non Pavebo, Hateful
async function courtActivationStart(u){
  if(!isCourt(u.side)) return;
  const v = courtVar(u.side);
  if(typeof prideActivationStart==='function')prideActivationStart(u);
  u.cast = {}; u._omnia = false;
  // v1.1 : Beacon of Corruption (Praetor : +1 Péché à chaque activation) ; Totemic (DEMONIC ami qui s'active à 1″ d'un Desecrated Saint : +1 Péché)
  if(/^Praetor/.test(u.def.n)) gainSin(u, 1, 'Beacon of Corruption');
  if(isDemonic(u) && !/^Desecrated Saint/.test(u.def.n) && friends(u).some(s => /^Desecrated Saint/.test(s.def.n) && edge(u, s) <= 1)) gainSin(u, 1, 'Totemic');
}
// Obligation de charger (Hateful) : renvoie la cible ou null
// v1.1 : Hateful est retiré du Yoke Fiend de base ; seule la Colère garde la charge obligatoire (Wrathful), sans exclusion DEMONIC / BLACK GRAIL
function hatefulTarget(u){
  if(!(/^Yoke Fiend/.test(u.def.n) && isCourt(u.side) && courtVar(u.side) === 'ironcuruleofwrath')) return null;
  if(u.items.includes('Restraining Muzzle') || touching(u).length) return null;
  const c = foes(u).filter(e => edge(u, e) <= 12 && hasLOS(u, e) && !isHidden(e)).sort((a, b) => edge(u, a) - edge(u, b))[0];
  return c || null;
}
// Fin d'activation : Aura of Pride, Crown of Hellfire
async function courtActivationEnd(u){
  if(u.dead) return;
  if(/^Desecrated Saint of Pride/.test(u.def.n)) for(const e of foes(u).filter(e => edge(u, e) <= 8)) await giveBlood(u, e, 1);
  if(u.items.includes('Crown of Hellfire')) for(const e of foes(u).filter(e => edge(u, e) <= 1 && !e.neg.has('fire'))) await giveBlood(u, e, 1);
}
// Début de partie
async function courtGameStart(){
  for(const u of G.units) if(u.shovel && u.placed && !u.dead && !G.terrain.some(t => t.w > 0 && t.h > 0 && inRect(u.x, u.y, t))){ u.dugIn = true; log(`<small>Dug In : ${u.name} commence sur terrain ouvert et bénéficie du couvert tant qu'il ne bouge pas.</small>`); }   // Shovel : Dug In
  for(const s of SETUP.keys()){
    if(!isCourt(s)) continue; const v = courtVar(s), mine = alive(s);
    if(v === 'hungeringthroneofgluttony'){ const top = [...mine].sort((a, b) => b.cost - a.cost)[0]; if(top) gainSin(top, 2, 'Conspicuous Consumption'); }
    for(const u of mine.filter(x=>hasP(x,'Forbidden Pleasures'))){const t=mine.filter(x=>!isDemonic(x)&&!x.wrath).sort((a,b)=>a.cost-b.cost)[0];if(t){const n=await giveBlood(u,t,3);if(n)log(`<small>Forbidden Pleasures : ${n} marqueur(s) de sang sur ${t.name}.</small>`);}}
    mine.filter(u => hasP(u, 'Greedy Hearts')).forEach(u => { const n = foes(u).filter(e => e.cost >= 150).length; if(n){ gainBless(u, n); log(`<small>Greedy Hearts : ${n} bénédiction(s) pour ${u.name}.</small>`); } });
  }
}
const moraleSkipped = s => alive(s).some(u => hasP(u, 'Proud Defiance'));

// ================= Sorts lancés par une action « Cast Spell » =================
const CAST = {
  'burning inferno':{target:'enemyLOS36', crates:true, async run(u, c, tgt){ if(tgt && tgt.alive === true && !tgt.def){ WEAPONS.x_burning_inferno = {n:'Burning Inferno', t:'r', range:36, blast:Math.max(1, c.cost), injD:0, kw:['scatter', 'fire', 'ignoreLong'], hands:0}; await infernoOnCache(u, tgt, WEAPONS.x_burning_inferno); return; } WEAPONS.x_burning_inferno = {n:'Burning Inferno', t:'r', range:36, blast:Math.max(1, c.cost), injD:0, kw:['scatter', 'fire', 'ignoreLong', ...(c.cost >= 2 ? ['armourPiercing'] : [])], hands:0, infernoIA:c.cost >= 3};   /* v1.1 : AP à 2 Péchés, IGNORE ARMOUR à 3 */ await resolveAttack(u, tgt, 'x_burning_inferno', {});   }},
  'slavemaster':{target:'friendYoke', async run(u, c, tgt){ const act = await askFor(u.side,'Slavemaster', [{label:'Move', value:'m'}, {label:'Shoot', value:'s'}, {label:'Fight', value:'f'}, {label:'Sacrifice', value:'x'}], 'Commande donnée à ' + tgt.name);
    if(act === 'x'){ tgt.dead = true; log(`${tgt.name} se sacrifie.`); fx(tgt.x, tgt.y, '☠', '#f44'); }
    else if(act === 's'){ const best = bestShotFor(tgt); if(best) await doShoot(tgt, best.wid, best.t); else log('<small>Aucune cible.</small>'); }
    else if(act === 'f'){ const e = engagedWith(tgt)[0]; if(e) await resolveAttack(tgt, e, tgt.melee[0], {melee:true}); else log('<small>Aucun ennemi au contact.</small>'); }
    else if(act === 'm'){ const R = reachOf(tgt, tgt.move, 'move'); let bk = -1, bd = Infinity; const en = foes(tgt); for(let k = 0; k < GN*GN; k++){ if(!cellOK(tgt, R, k, tgt.move, 'move')) continue; const [cx, cy] = cellXY(k); const d = Math.min(...en.map(e => Math.hypot(cx - e.x, cy - e.y))); if(d < bd){ bd = d; bk = k; } } if(bk >= 0) await execMove(tgt, pathTo(R, bk)); } }},
  'exquisite pain':{target:'anyLOS', async run(u, c, tgt){ abilityFx('pain',u,tgt); const n=await giveBlood(u,tgt,c.cost);if(n)log(`${tgt.name} reçoit ${n} marqueur(s) de sang.`); }},
  'what is yours is mine':{target:'anyLOS', async run(u, c, tgt){ abilityFx('transfer',tgt,u); if(tgt.blood > 0){ tgt.blood--; u.blood = Math.min(6, u.blood + 1); log(`${u.name} prend 1 marqueur de sang de ${tgt.name}.`); } else if(tgt.bless > 0){ tgt.bless--; gainBless(u); log(`${u.name} prend 1 bénédiction de ${tgt.name}.`); } else log('<small>Rien à prendre.</small>'); }},
  'dispassionate gaze':{target:'enemyLOS12', async run(u, c, tgt){ abilityFx('gaze',u,tgt); await giveBlood(u, tgt, tgt.acted ? 2 : 1); }},
  'raining blood':{target:'none', async run(u, c){ const n = c.sin; const cand = foes(u).filter(e => edge(u, e) <= 18).sort((a, b) => b.cost - a.cost).slice(0, n); cand.forEach(e=>abilityFx('blood',u,e)); for(const e of cand) await giveBlood(u, e, 1); log(`Raining Blood : ${cand.length} ennemi(s) touché(s).`); }},
  'coveted position':{target:'anyLOS12', async run(u, c, tgt){ abilityFx('swap',u,tgt); const a = {x:u.x, y:u.y}; u.x = tgt.x; u.y = tgt.y; tgt.x = a.x; tgt.y = a.y; log(`${u.name} échange sa place avec ${tgt.name}.`); }},
  'light of samael':{target:'enemyLOS24', async run(u,c,tgt){fx(tgt.x,tgt.y,'Light of Samael','#fff2bb',{kind:'samael',r:Math.max(.7,tgt.r),started:Date.now(),duration:G.fast?650:2400});await sleep(G.fast?0:850);await injuryRoll(u,tgt,{n:'Light of Samael',kw:[],injD:0},{});if(!tgt.dead && tgt.r<=40/25.4/2+.001 && typeof prideForcedAway==='function')await prideForcedAway(tgt,u,d6());}},
  'charm of acedia':{target:'none', async run(u){ u.autoSuccess = true; log(`${u.name} : le prochain jet de réussite de cette activation est automatiquement réussi.`); }},
};
function bestShotFor(u){ let best = null; for(const wid of u.ranged){ for(const t of validShootTargets(u, wid)){ const s = shotScore(u, wid, t); if(!best || s > best.s) best = {s, wid, t}; } } return best; }
function castableSpells(u){
  const out = [];
  (u.powers ? [...u.powers] : []).forEach(key => { const c = CAST[key]; const txt = powerText(key); const costs = spellCosts(txt); if(!costs) return; const isCast = /Cast Spell ACTION/i.test(txt); if(!isCast) return; out.push({key, n:displayPower(key), costs, impl:!!c, txt}); });
  return out;
}
const POWER_NAMES = {};
function displayPower(key){ return POWER_NAMES[key] || key.replace(/\b\w/g, c => c.toUpperCase()); }

// ================= Capacités liées aux modèles =================
const isWretchedModel = u => /^(Wretched|Choir Wretched|Raider's Wretched)$/.test(u.def.n);
function wretchedOOA(t){   // Dark Blessing
  if(!isWretchedModel(t)) return;
  const c = alive(t.side).filter(f => f.kw.has('elite') && f.kw.has('heretic')).sort((a, b) => edge(t, a) - edge(t, b))[0];
  if(c){ gainBless(c); log(`<small>Dark Blessing : ${c.name} reçoit une bénédiction.</small>`); fx(c.x, c.y, '+✨', '#ffd'); }
}
function courtOnKill(att, t){   // Law of Hell : le Wretched qui tue un Élite est libéré
  if(isWretchedModel(att) && t.kw.has('elite')){ att.freed = true; att.dead = true; log(`<b>${att.name} gagne sa liberté (Law of Hell) et quitte la partie.</b>`); fx(att.x, att.y, 'Libre !', '#9f9'); }
}
// Ciblage des sorts « Cast Spell »
function spellTargets(u, type){
  const los = e => hasLOS(u, e) && !isHidden(e);
  switch(type){
    case 'enemyLOS12': return foes(u).filter(e => edge(u, e) <= 12 && los(e));
    case 'enemyLOS24': return foes(u).filter(e => edge(u, e) <= 24 && los(e));
    case 'enemyLOS36': return foes(u).filter(e => edge(u, e) <= 36 && los(e));
    case 'anyLOS': return alive().filter(e => e !== u && hasLOS(u, e));
    case 'anyLOS12': return alive().filter(e => e !== u && edge(u, e) <= 12 && hasLOS(u, e));
    case 'friendYoke': return friends(u).filter(f => /Yoke Fiend/i.test(f.def.n) && edge(u, f) <= 18);
    default: return [];
  }
}
// Cibles d'un sort : unités, plus les caisses de ravitaillement (Supply Raid) pour les sorts qui peuvent les viser
function spellTargetsFor(u, impl){
  const t = spellTargets(u, impl.target);
  if(impl.crates && typeof isSupply === 'function' && isSupply()) (G.caches || []).filter(k => k.alive && edge(u, k) <= 36 && hasLOS(u, {x:k.x, y:k.y, r:k.r})).forEach(k => t.push(k));
  return t;
}
// Burning Inferno sur une caisse : jet de réussite ; en cas d'échec le point de visée se disperse. Toute caisse touchée par le souffle est détruite
async function infernoOnCache(u, cr, w){
  note(u, 'Burning Inferno (caisse)'); log(`${ulabel(u)} lance Burning Inferno sur une caisse de ravitaillement.`);
  if(typeof focusBoth === 'function') focusBoth(u, {x:cr.x, y:cr.y, r:cr.r});
  const res = await successRoll(u, {mod:u.rD, attack:true, label:'Attaque (Burning Inferno) sur caisse', noEnd:!(G.act && G.act.set.includes(u))});
  const p = {x:cr.x, y:cr.y};
  if(res === 'fail'){ const dist = Math.max(1, 7 - (G.lastRoll || 4)), a = Math.random() * Math.PI * 2; p.x = clamp(cr.x + Math.cos(a) * dist, 0, BW); p.y = clamp(cr.y + Math.sin(a) * dist, 0, BH); log(`<small>Dispersion de ${dist}'' !</small>`); }
  await lobBlast(u, p); if(typeof SFX !== 'undefined') SFX.boom(); G.blastFx = {x:p.x, y:p.y, r:w.blast, t:0}; await sleep(G.fast ? 0 : 250);
  (G.caches || []).filter(k => k.alive && Math.hypot(k.x - p.x, k.y - p.y) - k.r <= w.blast).forEach(k => {
    k.alive = false; k.by = u.side; log(`<b>📦 Caisse de ravitaillement détruite par ${u.name} !</b>`); fx(k.x, k.y, 'Détruite !', '#f94');
    if(u.side === G.attacker && typeof completeSupplyDeed === 'function'){ completeSupplyDeed('daring', u.side); if((G.caches || []).filter(x => !x.alive && x.by === u.side).length >= 2) completeSupplyDeed('rampage', u.side); } });
  const ghost = {x:p.x, y:p.y, r:0};
  for(const v of alive().filter(v => v !== u && Math.hypot(v.x - p.x, v.y - p.y) - v.r <= w.blast && hasLOS(ghost, v))){ if(!v.dead) await injuryRoll(u, v, w, {}); }
  if(typeof refresh === 'function') refresh();
}
async function castSpell(u, key){
  const sp = castableSpells(u).find(s => s.key === key); if(!sp) return;
  if(u.cast && u.cast[key]){
    if(u.shroud && !u.shroudUsed && Object.keys(u.cast).length === 1) u.shroudUsed = true;   // Shroud of Balak : un même sort deux fois
    else { log('<small>Ce sort a déjà été lancé pendant cette activation.</small>'); return; }
  } else if(u.shroudUsed){ log('<small>Shroud of Balak : plus aucun sort pour cette activation.</small>'); return; }
  const impl = CAST[key];
  if(impl && impl.target !== 'none' && !spellTargetsFor(u, impl).length){ log(`<small>${sp.n} : aucune cible valide (ligne de vue / portée) — le sort n'est pas lancé et rien n'est payé.</small>`); return; }   // on vérifie avant de payer
  const c = await payGoetic(u, sp.n, sp.costs, sp.txt); if(!c) return;
  u.cast = u.cast || {}; u.cast[key] = true; note(u, '✦ ' + sp.n);
  if(!impl){ log(`<small>Sort payé — appliquez l'effet décrit : ${sp.txt.slice(0, 320)}</small>`); return; }
  if(impl.target === 'none'){ await aiAnnounce(u, 'lance', sp.n); await impl.run(u, c); return; }
  const targets = spellTargetsFor(u, impl);
  if(!targets.length){ log('<small>Aucune cible valide : le sort est perdu.</small>'); return; }
  if(isAI(u.side)){ const caches = targets.filter(t => t.alive === true && !t.def); if(caches.length && isSupply() && u.side === G.attacker){ const cc = caches.sort((a, b) => edge(u, a) - edge(u, b))[0]; await aiAnnounce(u, 'lance', sp.n, {name:'une caisse'}); await impl.run(u, c, cc); return; } targets.splice(0, targets.length, ...targets.filter(t => !(t.alive === true && !t.def)));
    if(!targets.length){ log('<small>Aucune cible valide : le sort est perdu.</small>'); return; }
    const enemy = targets.filter(t => t.side !== u.side); const t = (enemy.length ? enemy : targets).sort((a, b) => b.cost - a.cost)[0]; await aiAnnounce(u, 'lance', sp.n, t); await impl.run(u, c, t); return; }
  G.mode = {type:'spell', key, c, targets};
}
async function doGaze(u, t){
  abilityFx('gaze',u,t);
  note(u, 'Necrotic Gaze'); const res = await successRoll(u, {label:'Necrotic Gaze', attack:true});
  if(res === 'fail') return;
  const b = t.blood || 0, add = b ? Math.min(6, b * 2) - b : 1;   // v1.1 : double les marqueurs de sang (max 6), 1 si aucun
  if(add > 0) await giveBlood(u, t, add); log(`<small>Necrotic Gaze : ${t.name} passe de ${b} à ${t.blood} marqueur(s) de sang.</small>`);
}
async function doVengeful(u, t){
  u.used.vengeful = u.used.shoot = true; u.hidden = false;   // v1.1 : Vengeful Scripture est l'arme de tir du Guardian, pas une attaque en plus
  abilityFx('scripture',u,t);
  note(u, 'Vengeful Scripture'); const near = edge(u, t) <= 9;
  void near; const res = await successRoll(u, {mod:2, label:'Vengeful Scripture', attack:true});   // v1.1 : tir +2 dés
  if(res === 'fail') return;
  // Unmaking : +1 modificateur par marqueur de sang ; critique : IGNORE ARMOUR, +1 dé, et le bonus par sang compte deux fois
  await injuryRoll(u, t, {n:'Vengeful Scripture', kw:res === 'crit' ? ['ignoreArmour', 'ignoreCover'] : ['ignoreCover'], injD:res === 'crit' ? 1 : 0, injM:(t.blood || 0) * (res === 'crit' ? 2 : 1)}, {});
}
async function doPortal(u, x, y){
  const d = Math.hypot(x - u.x, y - u.y); const st = getStatic(u.r);
  if(d > 6 || x < u.r || y < u.r || x > BW - u.r || y > BH - u.r || st.blocked[cellIdx(x, y)] || alive().some(o => o !== u && Math.hypot(x - o.x, y - o.y) < u.r + o.r)){ log('<small>Emplacement invalide : choisissez un point libre à 6″ du Warlock.</small>'); return false; }
  const ox=u.x, oy=u.y;
  note(u, 'Goetic Portal'); timedFx('portal', ox, oy); u.x = x; u.y = y; u.fort = false; timedFx('portal', x, y); fx(x, y, 'Portail', '#c9a0ff'); return true;
}
// IA du Court : regard, sorts offensifs, écritures vengeresses
async function aiCourt(u){
  if(!isCourt(u.side) && !u.def.abilList.some(a => /Vengeful Scripture|Goetic Gaze|Necrotic Gaze/i.test(a[0]))) return;
  if(u.abil.has('gaze') && !u.used.gaze){ const t = foes(u).filter(e => edge(u, e) <= 24 && hasLOS(u, e) && !isHidden(e)).sort((a, b) => b.cost - a.cost)[0]; if(t){ u.used.gaze = true; await doGaze(u, t); if(G.act.done) return; } }
  if(u.abil.has('vengeful') && !u.used.vengeful && !u.used.shoot){ const t = foes(u).filter(e => edge(u, e) <= 18 && hasLOS(u, e) && !isHidden(e)).sort((a, b) => edge(u, a) - edge(u, b))[0]; if(t){ u.used.vengeful = true; await doVengeful(u, t); if(G.act.done) return; } }
  for(const sp of castableSpells(u)){
    if(!sp.impl || (u.cast && u.cast[sp.key]) || !['burning inferno', 'raining blood', 'dispassionate gaze', 'light of samael', 'exquisite pain'].includes(sp.key)) continue;
    if(poolTotal(u) < sp.costs[0] || Math.random() < .35) continue;
    await castSpell(u, sp.key); if(G.act.done || u.dead) return;
  }
}
// Restrictions propres aux modèles du Court
(function(){
  for(const k of FACTION_ORDER){ if(!COURT_RX.test(k)) continue;
    FACTIONS[k].units.forEach(d => {
      if(d.n === 'Pit Locust'){ d.lock = d.lock.filter(x => x !== 'equip'); if(!d.lock.includes('ranged')) d.lock.push('ranged'); d.allowCat = {equip:new Set(['crown of hellfire'])}; }
      if(d.n === 'Wretched') d.maxItemCost = 10;
      if(d.n === 'Yoke Fiend') d.maxCostCat = {ranged:30};
    });
  }
})();

// ---------- Objets de la Court : Unholy Relic, Arquebus (Batter), Bestial Skin Cloak, Chthonic Vessel ----------
WEAPONS.x_arquebus_batter = {n:'Arquebus (Batter)', t:'m', hands:2, kw:[]};
function courtItemsMakeUnit(u){
  // Iron Curule of Wrath (v1.1) : les aiguillons des Pit Locusts ont FIRE à la place de SHRAPNEL
  if(/ironcuruleofwrath/.test((SETUP[u.side] || {}).fid || '') && u.melee.includes('stingers')){ WEAPONS.stingersFire = WEAPONS.stingersFire || Object.assign({}, WEAPONS.stingers, {kw:['fire']}); u.melee = u.melee.map(id => id === 'stingers' ? 'stingersFire' : id); }
  if(hasIt(u, /^Unholy Relic$/)) u.kw.add('fear');                                              // l'objet donne le mot-clé Fear
  if(hasIt(u, /^Ch?thonic Vessel$/)) u.vessel = true;
  if(hasIt(u, /^Bestial Skin Cloak$/)) u.beastCloak = true;
  if(hasIt(u, /^(Marid )?Shovel$/)){                                                            // Shovel : arme de mêlée à deux mains à la place des autres armes ; Dug In au début de partie
    u.shovel = true; const real = (u.melee || []).filter(id => id !== 'unarmed' && id !== 'shovel');
    if(!real.length) u.melee = ['shovel']; else { u.melee = [...real, 'shovel']; u.chooseMelee = true; }
  }
  if((u.ranged || []).includes('x_arquebus')){                                                  // Batter : l'arquebuse sert d'arme de mêlée à deux mains
    const real = (u.melee || []).filter(id => id !== 'unarmed');
    if(!real.length) u.melee = ['x_arquebus_batter']; else if(real.length === 1){ u.melee = [...real, 'x_arquebus_batter']; u.chooseMelee = true; }
  }
}
// Spirit of the Beast : une fois par Tour, +1D à une attaque de mêlée, ou +1 dé de blessure en mêlée, ou +1D au jet de Dash
async function courtBeast(u, kind){
  if(!u.beastCloak || u.dead || u.beastTurn === G.turn) return kind === 'dash' ? 0 : {hit:0, inj:0};
  let pick;
  if(isAI(u.side)) pick = 1;
  else pick = await askFor(u.side,'Spirit of the Beast (Bestial Skin Cloak)', kind === 'dash' ? [{label:'+1D au jet de Dash', value:1}, {label:'Non', value:0}] : [{label:'+1D à cette attaque de mêlée', value:1}, {label:'+1 dé de blessure à cette attaque', value:2}, {label:'Non', value:0}], 'Une fois par Tour : un seul de ces bonus.');
  if(!pick) return kind === 'dash' ? 0 : {hit:0, inj:0};
  u.beastTurn = G.turn; log('<small>Spirit of the Beast : ' + (kind === 'dash' ? '+1D au Dash' : pick === 1 ? '+1D à l\'attaque de mêlée' : '+1 dé de blessure en mêlée') + '.</small>'); fx(u.x, u.y, 'Beast', '#c9a0ff');
  return kind === 'dash' ? 1 : {hit:pick === 1 ? 1 : 0, inj:pick === 2 ? 1 : 0};
}
function courtItemSpecials(u){
  const o = [];
  if(u.vessel && !u.vesselUsed) o.push({key:'ex:it:vessel', n:'Break Vessel (Chthonic Vessel)', tip:'Une fois par partie : le modèle place 2 marqueurs de Péché sur lui-même.', used:false, coded:true});
  return o;
}
function courtItemRun(u, key){
  if(key === 'ex:it:vessel'){ u.vesselUsed = true; note(u, 'Break Vessel'); gainSin(u, 2, 'Break Vessel'); return true; }
  return false;
}

// ---------- Left-Hand Path (Hunter of the Left-Hand Path) ----------
// Goetic (2) : lancé quand le Hunter se déplace (Move, Charge, Retreat, Dash) au contact d'un décor. On interrompt le mouvement, le modèle quitte la table
// puis est redéployé au contact d'un autre décor, à plus de 1″ des ennemis (sauf en charge : plus près de la cible qu'avant) ; le mouvement reprend ensuite.
// Même tolérance de contact que les cases de redéploiement sur la grille.
const lhpTerrain = t => t.w > 0 && t.h > 0;
const lhpContact = (u, p, t) => lhpTerrain(t) && rectDist(p[0], p[1], t) <= u.r + CS;
function lhpCandidates(u, from, T, charging, target){
  const st = getStatic(u.r, u.fly, u.negDiff), out = [];
  const pieces = G.terrain.filter(t => t !== T && lhpTerrain(t));
  for(let k = 0; k < GN * GN; k++){
    if(st.blocked[k] || st.danger[k]) continue;
    const [cx, cy] = cellXY(k);
    if(!pieces.some(t => lhpContact(u, [cx, cy], t))) continue;   // au contact d'un autre décor
    if(Math.hypot(cx - from[0], cy - from[1]) > 24) continue;      // v1.1 : à 24″ au plus
    if(G.units.some(o => o !== u && o.placed && !o.dead && !o.escaped && Math.hypot(cx - o.x, cy - o.y) < u.r + o.r - 0.05)) continue;
    if(charging){ if(Math.hypot(cx - target.x, cy - target.y) >= Math.hypot(from[0] - target.x, from[1] - target.y)) continue; }   // en charge : plus près de la cible qu'avant
    else if(foes(u).some(e => Math.hypot(cx - e.x, cy - e.y) - u.r - e.r <= 1)) continue;                                         // sinon : à plus de 1″ de tout ennemi
    out.push(k);
  }
  return out;
}
const pathLen = p => { let d = 0; for(let i = 1; i < p.length; i++) d += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return d; };
const lhpPhaseProgress = (fx, now=Date.now()) => Math.max(0, Math.min(1, (now - fx.phaseStart) / fx.phaseDur));
async function lhpTransit(u, dx, dy){
  const fx = G.lhpFx = {uid:u.id, from:{x:u.x,y:u.y}, to:{x:dx,y:dy}, phase:'opening', phaseStart:Date.now(), phaseDur:300};
  const phase = async (name, duration) => { fx.phase = name; fx.phaseStart = Date.now(); fx.phaseDur = duration; await sleep(duration); };
  log(`<b>${ulabel(u)}</b> traverse un portail organique (Left-Hand Path).`);
  await phase('opening', 300);
  await phase('entering', 500);
  u.x = dx; u.y = dy;
  await phase('emerging', 500);
  await phase('closing', 320);
  G.lhpFx = null;
}
// Retourne true si le sort a pris en charge la fin du mouvement
async function courtLHP(u, path){
  if(u.lhpBusy || u.dead || !hasP(u, 'Left-Hand Path') || path.length < 2) return false;
  const mode = u._mm || 'move', charging = false, target = null;
  if(!/^(move|dash)/.test(mode)) return false;   // v1.1 : seulement pendant un Move ou un Dash (plus de Charge ni de Retreat)
  const costs = spellCosts(powerText('Left-Hand Path')) || [2]; if(!u.freeSpell && poolTotal(u) < costs[0]) return false;
  const touch = p => G.terrain.find(t => lhpContact(u, p, t));
  let i = -1, T = null;
  // v1.1 : plus besoin d'avoir touché un décor ; le sort interrompt le mouvement dès son début.
  i = 0; T = touch(path[0]) || null; void touch;
  const from = path[i], cells = lhpCandidates(u, from, T, charging, target); if(!cells.length) return false;
  let dest = null;
  if(isAI(u.side)){
    return false;   // l'IA n'utilise pas Left-Hand Path
    dest = cells.reduce((b, k) => { const [x, y] = cellXY(k), [bx, by] = cellXY(b); return Math.hypot(x - target.x, y - target.y) < Math.hypot(bx - target.x, by - target.y) ? k : b; }, cells[0]);
  } else {
    const c = await askFor(u.side,'Left-Hand Path ?', [{label:'Lancer Left-Hand Path', value:1}, {label:'Non', value:0}], `${u.name} touche un décor : interrompre le mouvement et se redéployer au contact d'un autre décor (${charging ? 'plus près de la cible' : 'à plus de 1″ des ennemis'}).<br><small>${powerText('Left-Hand Path').slice(0, 220)}</small>`);
    if(!c) return false;
    G.reachCells = cells; G.hint = 'Left-Hand Path : cliquez sur une case verte pour vous redéployer (clic droit : annuler).'; refresh();
    dest = await new Promise(res => { G.lhpChoice = {side:u.side,cells, resolve:res}; refresh(); });
    G.lhpChoice = null; G.reachCells = []; refresh();
    if(dest == null || dest < 0) return false;
  }
  const paid = await payGoetic(u, 'Left-Hand Path', costs, powerText('Left-Hand Path')); if(!paid) return false;
  // Utiliser le coût réel du trajet (terrain difficile compris), et tout le budget de l'action.
  const prefix = path.slice(0, i + 1);
  const st = getStatic(u.r, u.fly, u.negDiff);
  let spent = 0;
  for(let j = 1; j < prefix.length; j++) spent += Math.hypot(prefix[j][0] - prefix[j-1][0], prefix[j][1] - prefix[j-1][1]) * Math.max(st.mul[cellIdx(prefix[j-1][0], prefix[j-1][1])], st.mul[cellIdx(prefix[j][0], prefix[j][1])]);
  const remain = Math.max(0, (u._lhpBudget ?? pathLen(path)) - spent);
  await animatePath(u, path.slice(0, i + 1)); if(u.dead || u.down) return true;
  const [dx, dy] = cellXY(dest);
  await lhpTransit(u, dx, dy);
  if(charging){
    const R2 = reachOf(u, 99, 'charge', target); let best = -1, bd = Infinity;
    for(let k = 0; k < GN * GN; k++){
      if(!(R2.dist[k] < bd)) continue; if(R2.blockedCell(k) && k !== R2.s) continue;
      const [cx, cy] = cellXY(k), e = Math.hypot(cx - target.x, cy - target.y) - u.r - target.r; if(e > 1.0 || e < 0.02) continue;
      if(friends(u).some(f => Math.hypot(cx - f.x, cy - f.y) < u.r + f.r - 0.05)) continue;
      best = k; bd = R2.dist[k];
    }
    u.lhpBusy = true;
    try {
      if(best >= 0 && bd <= remain){ await execMove(u, pathTo(R2, best)); u._lhpDone = !u.dead && !u.down; }
      else { let k = best; while(k >= 0 && (R2.dist[k] > remain || friends(u).some(f => { const [cx, cy] = cellXY(k); return Math.hypot(cx - f.x, cy - f.y) < u.r + f.r - 0.05; }))) k = R2.prev[k]; await execMove(u, k >= 0 ? pathTo(R2, k) : [[u.x, u.y]]); }
    } finally { u.lhpBusy = false; }
  } else u.lhpRemain = remain;   // Le reste du déplacement peut être poursuivi.
  return true;
}
function courtLHPClick(x, y){
  const c = G.lhpChoice; if(!c) return; let best = -1, bd = 1.6;
  for(const k of c.cells){ const [cx, cy] = cellXY(k), d = Math.hypot(cx - x, cy - y); if(d < bd){ bd = d; best = k; } }
  if(best >= 0) c.resolve(best);
}
