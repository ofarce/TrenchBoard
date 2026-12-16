'use strict';
// ===== Iron Sultanate : Fida'i of Alamut, House of Wisdom, Defenders of the Iron Wall =====

const ART_NAMES = ['Hallucinogen Disguise', 'Thunderbolt of Alamut', 'Mirage of Time', 'Secret Paths'];
const SECRET_NAMES = ['Medicine', 'Cartography and Geography', 'Secrets of Takwin', 'Chemistry and Alchemy', 'Philosophy Poetry and Theology'];
const isFidai = fid => /fidaiofalamut/.test(fid || ''), isHoW = fid => /houseofwisdom/.test(fid || ''), isDefenders = fid => /defendersoftheironwall/.test(fid || '');

(function ironPatch(){
  const MEHTERAN = ['Mehterân', 'Dash : +1 dé supplémentaire à 4″ d’un Musical Instrument ami (total +2).'];
  for(const k in FACTIONS){
    const F = FACTIONS[k];
    // v1.1 : Mehterân remplace Counter-Charge (Janissaries, Dervishes, Fāris, Janissary Officers) ; Janissary Veteran (+5) pour le Yüzbaşı ; Living Battering Ram (Brazen Bull)
    if(/ironsultanate/.test(k)) (F.units || []).forEach(d => {
      if(d.abilList.some(a => /^Counter-Charge/i.test(a[0]))){ d.abilList = d.abilList.map(a => /^Counter-Charge/i.test(a[0]) ? MEHTERAN : a); d.txt = d.abilList.map(([n, t]) => n + ' — ' + t).join(' · '); }
      if(/^(Yüzbaşı Captain|Silahdar)$/.test(d.n) && !d.up.some(x => x.n === 'Janissary Veteran')) d.up.push({n:'Janissary Veteran', c:5, lim:0, kws:[], eqs:[], text:'Gagne Mehterân : +1 dé de Dash supplémentaire à 4″ d’un Musical Instrument ami.'});
      if(d.n === 'Brazen Bull' && !d.abilList.some(a => /Living Battering Ram/.test(a[0]))){ d.abilList.push(['Living Battering Ram', 'Après une charge réussie : jet de réussite par ennemi à 1″ (-1 dé si socle ≥ 40 mm) ; réussite = ennemi À terre.']); d.txt = d.abilList.map(([n, t]) => n + ' — ' + t).join(' · '); }
    });
    if(isFidai(k)){
      // Art of Assassination : réservé aux Sultanate Assassins et Master Assassins ; Dervishes : Ignore Off-hand Weapon (à la place de Strong)
      (F.units || []).forEach(d => { if(!/^(Master Assassin|Sultanate Assassin)$/.test(d.n)) d.up = (d.up || []).filter(x => !ART_NAMES.includes(x.n)); });
      (F.units || []).filter(d => d.n === 'Dervish').forEach(d => { if(!d.kw.includes('ignoreOffhandWeapon')) d.kw.push('ignoreOffhandWeapon'); d.kw = d.kw.filter(x => x !== 'strong'); });
    }
    if(isHoW(k)){
      ownArm(F);
      (F.units || []).forEach(d => { const seen = new Set(); d.up = (d.up || []).filter(x => !seen.has(x.n) && seen.add(x.n)); if(d.n !== 'Jabirean Alchemist') d.up = d.up.filter(x => !SECRET_NAMES.includes(x.n)); });
      const al = (F.units || []).find(d => d.n === 'Jabirean Alchemist'); if(al){ al.min = 1; al.max = 2; }   // Alchemists : 1-2
      // Weapon Collections : 1 objet de l'armurerie New Antioch et 1 de l'armurerie Trench Pilgrims
      [['fc_newantioch', 'NA'], ['fc_trenchpilgrim', 'TP']].forEach(([fk, tag]) => { const SRC = FACTIONS[fk]; if(!SRC) return;
        for(const c in SRC.arm) SRC.arm[c].forEach(i => { if(i.glory || (F.arm[c] || []).some(x => x.id === i.id)) return; (F.arm[c] = F.arm[c] || []).push(Object.assign({}, i, {corrupt:tag, tag:'Weapon Collections ' + tag})); }); });
    }
    if(isDefenders(k)){
      ownArm(F);
      // Entrée de déploiement : la batterie devient du terrain après sa pose.
      const sapper = F.units.find(d => d.n === 'Sultanate Sapper');
      if(sapper && !F.units.some(d => d.battery)) F.units.push(Object.assign({}, sapper, {
        id:'Sultanate Grand Cannon', n:'Sultanate Grand Cannon', cost:60, min:0, max:2,
        battery:true, move:0, base:50, fixed:{equip:[]}, up:[], kw:[], abil:new Set(), abilList:[],
        lock:['ranged','melee','armour','shield','gren','equip'],
        bk:'Batterie immobile : un servant à 1″ utilise son action de tir. Une fois par tour.'
      }));
      const add = (cat, name, who) => (F.arm[cat] || []).filter(i => i.n === name).forEach(i => { i.only = [...new Set([...(i.only || []), ...who])]; });
      add('ranged', 'Alaybozan', ['Silahdar']);   // le Silahdar peut avoir un Alaybozan (Battlekit des Sappers)
      (F.arm.equip || []).filter(i => /^(Anqa Guard|Explosive Charges)$/.test(i.n)).forEach(i => { i.only = ['Silahdar', 'Sultanate Sapper']; });
      (F.arm.ranged || []).filter(i => i.n === 'Sultanate Grand Cannon').forEach(i => { i.only = ['Brazen Bull']; });   // donné à un Brazen Bull (batterie d'artillerie non gérée)
    }
  }
})();

// ---------- Validation ----------
function ironValidate(S, errs){
  const fid = S.fid;
  if(isFidai(fid)){
    if(S.roster.some(e => e.ft === 'B')) errs.push('Killing Squad : 1 seule Fireteam');
    S.roster.forEach(e => { const n = (e.ups || []).filter(u => ART_NAMES.includes(u)).length; if(n > 1) errs.push(`${e.t} : une seule Art of Assassination par modèle`); });
  }
  if(isHoW(fid)){
    const names = S.roster.map(e => e.t), al = names.filter(n => n === 'Jabirean Alchemist').length, tk = names.filter(n => n === 'Takwin Homunculus').length;
    if(tk > al) errs.push(`Takwin Homunculus : 1 par Jabirean Alchemist (${tk} Homunculus pour ${al} Alchemist)`);
    S.roster.forEach(e => { if(e.t !== 'Jabirean Alchemist') return; const n = (e.ups || []).filter(u => SECRET_NAMES.includes(u)).length; if(n > 1) errs.push('Jabirean Alchemist : un seul Secret of the House of Wisdom'); if((e.ups || []).includes('Medicine') && (e.eq || []).some(id => /medi/.test(id))) errs.push('Medicine : l’Alchemist ne peut pas avoir de Medi-Kit'); });
    const cnt = {NA:0, TP:0};
    S.roster.forEach(e => { [['ranged', e.ranged], ['ranged', e.ranged2], ['melee', e.melee1], ['melee', e.melee2], ['melee', e.melee3], ['gren', e.gren], ['armour', e.armour], ['shield', e.shield], ...(e.eq || []).map(id => ['equip', id])]
      .forEach(([c, id]) => { const it = id && findItem(fid, c, id); if(it && it.corrupt) cnt[it.corrupt]++; }); });
    if(cnt.NA > 1) errs.push('Weapon Collections : 1 seul objet de l’armurerie New Antioch');
    if(cnt.TP > 1) errs.push('Weapon Collections : 1 seul objet de l’armurerie Trench Pilgrims');
  }
}

// ---------- Effets sur le modèle ----------
function ironMakeUnit(u, e){
  const ups = e.ups || [], has = n => ups.includes(n);
  if(has('Mirage of Time')) u.mirage = true;
  if(has('Thunderbolt of Alamut')) u.thunder = true;
  if(has('Hallucinogen Disguise')) u.hallucinogen = true;
  if(has('Secret Paths')) u.secretPaths = true;
  if(has('Kavass')) u.mD += 1;   // Kavass : Mêlée -1D → +0D
  if(has('Philosophy Poetry and Theology')){ u.philosophy = true; u.kw.add('negateFear'); }
  if(has('Medicine')) u.school = true;
  if(has('Cartography and Geography')) u.cartography = true;
  if(has('Secrets of Takwin')) u.takwinSecret = true;
  if(has('Chemistry and Alchemy')) u.chemistry = true;
}

// Philosophy, Poetry and Theology : +1D au moral tant que l'Alchemist n'est ni à terre ni hors de combat
const philosophyOn = s => alive(s).some(u => u.philosophy && !u.down);
const ironMoraleBonus = s => philosophyOn(s) ? 1 : 0;

// Secrets of Takwin : l'attaque touche le Homunculus à 1'' à la place de l'Alchemist
async function ironRedirect(att, v, w){
  if(!v.takwinSecret || v.dead) return v;
  const h = alive(v.side).find(x => x.def.n === 'Takwin Homunculus' && !x.dead && edge(v, x) <= 1); if(!h) return v;
  let go = true; if(!isAI(v.side)) go = !!await askFor(v.side,'Secrets of Takwin', [{label:'Reporter sur le Homunculus', value:1}, {label:'Non', value:0}], `${v.name} est touché à 1″ de son Takwin Homunculus : appliquer la touche au Homunculus ?`);
  if(go){ log(`<b>Secrets of Takwin :</b> la touche est reportée sur ${ulabel(h)}.`); return h; }
  return v;
}

// ---------- Actions : School of Medicine ----------
function ironSpecials(u){
  const o = [];
  ironReadyBatteries(u).forEach(b => o.push({key:'ex:ir:battery:' + b.id, n:'Tirer avec le Grand Canon', tip:'Servant à 1″, immobile pendant cette activation. Une utilisation par canon et par tour.', used:false, coded:true}));
  if(u.school) o.push({key:'ex:ir:school', n:'School of Medicine', tip:'Jet de réussite +1D. Réussite : retire 2 marqueurs de sang ou 1 d’infection de l’Alchemist ou d’un ami à 1″, ou relève un ami à terre à 1″.', used:!!u.used['ex:ir:school'], coded:true});
  return o;
}
async function ironRun(u, key){
  if(key.startsWith('ex:ir:battery:')){
    const b = ironReadyBatteries(u).find(b => String(b.id) === key.split(':').pop());
    if(!b) return;
    G.mode = {type:'pick', hint:'Choisissez la cible du Grand Canon.', targets:ironBatteryTargets(u, b), cb:async t => { G.mode = null; await ironBatteryShoot(u, b, t); }};
    return;
  }
  if(key === 'ex:ir:school'){
    u.used[key] = true; note(u, 'School of Medicine');
    const res = await successRoll(u, {mod:1, label:'School of Medicine'}); if(res === 'fail') return;
    const tg = [u, ...friends(u).filter(f => edge(u, f) <= 1)].filter(f => f.blood > 0 || f.inf > 0 || f.down);
    if(!tg.length){ log('<small>School of Medicine : rien à soigner.</small>'); return; }
    const go = async t => {
      const opts = []; if(t.blood >= 1 || t.inf >= 1) opts.push({label:'Retirer 2 sang / 1 infection', value:'heal'}); if(t.down && t !== u || t.down) opts.push({label:'Relever', value:'up'});
      const c = isAI(u.side) ? opts[opts.length - 1].value : (opts.length > 1 ? await askFor(u.side,'School of Medicine', opts, t.name) : opts[0].value);
      if(c === 'up'){ t.down = false; fx(t.x, t.y, 'Debout', '#8f8'); log(`${ulabel(u)} relève ${ulabel(t)} (School of Medicine).`); }
      else if(t.inf > 0 && t.blood < 2){ t.inf--; fx(t.x, t.y, '-🦠', '#8f8'); log(`${ulabel(u)} retire 1 infection de ${ulabel(t)}.`); }
      else { const n = Math.min(2, t.blood); t.blood -= n; fx(t.x, t.y, '-🩸', '#8f8'); log(`${ulabel(u)} retire ${n} marqueur(s) de sang de ${ulabel(t)}.`); }
      if(typeof itemsOnRemoved === 'function') itemsOnRemoved(u.side);
    };
    if(isAI(u.side)) return go(tg.sort((a, b) => (b.down - a.down) || (b.blood - a.blood))[0]);
    G.mode = {type:'pick', hint:'Cliquez sur le modèle à soigner (1″).', targets:tg, cb:go};
  }
}

// ---------- Avant le déploiement : Cartography and Geography, Secret Paths ----------
async function ironPreDeploy(){
  for(const s of SETUP.keys()){
    const carto = G.units.find(u => u.side === s && u.cartography && !u.dead);
    if(carto){
      const cands = () => G.units.filter(u => u.side === s && !u.dead && !u.reserve && u.r*2*25.4 <= 32.5 && !u.kw.has('infiltrator'));
      for(let i = 0; i < 2; i++){
        const c = cands(); if(!c.length) break; let pickU;
        if(isAI(s)) pickU = c.sort((a, b) => b.cost - a.cost)[0];
        else { const v = await askFor(s,`Cartography and Geography (${i + 1}/2)`, [...c.slice(0, 10).map((u, j) => ({label:u.name, value:j})), {label:'Terminer', value:-1}], 'Choisissez un modèle (base 32 mm ou moins) qui devient Infiltrator pour cette partie.'); if(v < 0) break; pickU = c[v]; }
        pickU.kw.add('infiltrator'); log(`<b>Cartography and Geography :</b> ${ulabel(pickU)} devient Infiltrator.`);
      }
    }
    for(const u of G.units.filter(u => u.side === s && u.secretPaths && !u.dead)){
      let go = true; if(!isAI(s)) go = !!await askFor(s,'Secret Paths', [{label:`Utiliser Secret Paths (${u.name})`, value:1}, {label:'Non', value:0}], 'L’Assassin n’est pas déployé et ne peut pas être activé au tour 1 ; à partir du tour 2 il entre en contact avec un bord, à plus de 8″ des ennemis.');
      if(go){ u.reserve = true; u.spPending = true; u.placed = false; log(`<b>Secret Paths :</b> ${ulabel(u)} entrera en jeu au tour 2.`); }
    }
  }
}
function validSecret(u, x, y){
  if(!deploymentTerrainClear(u, x, y)) return false;
  if(x < u.r || x > BW - u.r || y < u.r || y > BH - u.r || getStatic(u.r).blocked[cellIdx(x, y)]) return false;
  if(G.units.some(o => o !== u && o.placed && !o.reserve && !o.dead && Math.hypot(x - o.x, y - o.y) < u.r + o.r + 0.1)) return false;
  if(!(x - u.r <= 0.6 || BW - x - u.r <= 0.6 || y - u.r <= 0.6 || BH - y - u.r <= 0.6)) return false;
  return !foes(u).some(e => Math.hypot(x - e.x, y - e.y) - u.r - e.r <= 8);
}

// ---------- Début de tour : Secret Paths (tour 2), Chemistry and Alchemy (tour 1) ----------
async function ironTurnStart(){
  if(G.turn === 1){
    for(const s of SETUP.keys()){
      const al = G.units.find(u => u.side === s && u.chemistry && !u.dead); if(!al) continue;
      const kw = isAI(s) ? pick(['fire', 'gas', 'shrapnel']) : await askFor(s,'Elemental Obstacle', [{label:'Fire', value:'fire'}, {label:'Gas', value:'gas'}, {label:'Shrapnel', value:'shrapnel'}], 'Chemistry and Alchemy : choisissez le mot-clé de Dangerous Terrain (x) de l’obstacle (2″ × 6″, placé au plus près du centre).');
      const horiz = isAI(s) ? Math.random() < .5 : !!await askFor(s,'Orientation', [{label:'Horizontal (6″ × 2″)', value:1}, {label:'Vertical (2″ × 6″)', value:0}], 'Orientation de l’Elemental Obstacle.');
      const w = horiz ? 6 : 2, h = horiz ? 2 : 6; let best = null;
      for(let x = 1; x <= BW - w - 1; x += 1) for(let y = 1; y <= BH - h - 1; y += 1){
        const rect = {x, y, w, h};
        if(alive().some(m => rectDist(m.x, m.y, rect) - m.r <= 6)) continue;
        if(G.terrain.some(t => terrainGap(rect, t) <= 1)) continue;
        const d = Math.hypot(x + w/2 - BW/2, y + h/2 - BH/2); if(!best || d < best.d) best = {x, y, d};
      }
      if(!best){ log('<small>Chemistry and Alchemy : aucun emplacement valide pour l’Elemental Obstacle.</small>'); continue; }
      G.terrain = [...G.terrain, {k:'wire', x:best.x, y:best.y, w, h, danger:true, diff:true, elemental:kw}];
      abilityFx('obstacle',al,{x:best.x+w/2,y:best.y+h/2,r:Math.max(w,h)/2},{duration:1500});
      Object.keys(staticCache).forEach(k => delete staticCache[k]);
      log(`<b>Elemental Obstacle :</b> ${SETUP[s].name} place un obstacle (${kw}) — terrain difficile et dangereux.`);
    }
  }
  if(G.turn === 2){
    for(const u of G.units.filter(u => u.spPending && !u.dead)){
      u.spPending = false;
      if(isAI(u.side)){
        let ok = false; for(let i = 0; i < 1200 && !ok; i++){ const e = Math.floor(Math.random()*4), a = Math.random(); const x = e === 0 ? u.r + .3 : e === 1 ? BW - u.r - .3 : a*(BW - 2*u.r) + u.r, y = e === 2 ? u.r + .3 : e === 3 ? BH - u.r - .3 : a*(BH - 2*u.r) + u.r;
          if(validSecret(u, x, y)){ u.x = x; u.y = y; u.placed = true; u.reserve = false; ok = true; } }
        if(ok){ abilityFx('secret',u,u); log(`${ulabel(u)} surgit d'un passage secret (Secret Paths).`); } else { u.reserve = false; u.placed = false; log(`<small>${u.name} : aucune place pour Secret Paths.</small>`); }
      } else {
        G.secretPaths = true; G.phase = 'deploy'; G.deploy = {side:u.side, queue:[u], rest:[]}; G.hint = `Secret Paths — ${SETUP[u.side].name} : placez ${u.name} au contact d'un bord, à plus de 8″ des ennemis`; refresh();
        await new Promise(r => { G.deploy.done = r; }); G.deploy = null; G.secretPaths = false; G.phase = 'play'; u.reserve = false; abilityFx('secret',u,u); refresh();
      }
    }
  }
}

// Les batteries sont déployées avec la bande, puis deviennent du terrain de 50 mm.
function ironDeployBatteries(){
  G.ironBatteries = G.units.filter(u => u.def.battery).map(u => ({id:u.id, side:u.side, x:u.x, y:u.y, r:25/25.4, turn:-1}));
  G.units = G.units.filter(u => !u.def.battery);
  for(const b of G.ironBatteries) G.terrain.push({k:'battery', warbandBattery:true, x:b.x-b.r, y:b.y-b.r, w:2*b.r, h:2*b.r, block:true, nolos:true, hIn:.5});
  if(G.ironBatteries.length){ G.terrain = G.terrain.slice(); for(const k in staticCache) delete staticCache[k]; G.layer = null; }
}
WEAPONS.ironbattery = Object.assign({}, WEAPONS.grandcannon, {battery:true});
const ironBatteryTargets = (u, b) => foes(u).filter(t => edge(b, t) <= WEAPONS.grandcannon.range && hasLOS(b, t) && !isHidden(t));
function ironReadyBatteries(u){
  if(u.dead || u.down || u.used.move || u.used.dash || u.charged || u.used.shoot || u.hevShot) return [];
  if(touching(u).length) return [];
  return (G.ironBatteries || []).filter(b => b.side === u.side && b.turn !== G.turn && edge(u, b) <= 1 && !foes(u).some(t => edge(b, t) <= 1) && ironBatteryTargets(u, b).length);
}
async function ironBatteryShoot(u, b, t){
  if(!ironReadyBatteries(u).includes(b) || !ironBatteryTargets(u, b).includes(t)) return;
  b.turn = G.turn;
  const origin = {x:u.x, y:u.y, r:u.r};
  u.x = b.x; u.y = b.y; u.r = b.r;
  try { await doShoot(u, 'ironbattery', t); }
  finally { Object.assign(u, origin); }
  // Le servant ne peut plus se déplacer après avoir utilisé la batterie.
  u.hevShot = true;
}
async function ironAIBattery(u){
  const b = ironReadyBatteries(u)[0];
  if(b) await ironBatteryShoot(u, b, ironBatteryTargets(u, b).sort((a, c) => c.cost-a.cost)[0]);
}

// Living Battering Ram (Brazen Bull, v1.1) : après une charge réussie, chaque ennemi à 1″ est mis À terre sur un jet réussi (-1 dé si socle ≥ 40 mm)
async function ironAfterCharge(u){
  if(!hasAb(u, 'Living Battering Ram')) return;
  for(const e of foes(u).filter(e => !e.down && !e.dead && edge(u, e) <= 1)){
    const big = e.r * 2 * 25.4 >= 39.5, res = await successRoll(u, {mod:big ? -1 : 0, label:'Living Battering Ram'});
    if(res !== 'fail' && !e.down){ e.down = true; e.fort = false; fx(e.x, e.y, 'À terre', '#fa4'); log(`${ulabel(u)} renverse ${ulabel(e)} (Living Battering Ram).`); }
  }
}
