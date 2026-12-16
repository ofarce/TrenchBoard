'use strict';
// ===== Effets des objets, lot 2 : objets de gloire, de la Cour et de l'enfer, actions spéciales =====

// Objets déjà gérés par le moteur : on ne les propose pas en plus comme « action manuelle »
(function itemsCoded(){
  if(typeof PIL_PASSIVE_EQ === 'undefined' || typeof EQ_INFO === 'undefined') return;
  const rx = /Trenchant Galero|Writ of Absolution|Ducal Winged Armour|Glorious Light|Laurels of the Supreme|Spoils of Lust|Horn of Luxuria|Petals of Blood Roses|Stolen Sentimentality|Shark Tooth|Al-inbiq|Fiendbound|Iron Maiden|Jaws of Iron|Lance of Asmoday|Naamahrite|Herodic|Queen.s Bones|Tawdry|Astr.galoi|Usurper|Iscariot|Brand of Moloch|Apollyon|Ruinous Pernach|Spear of Apollyon|Desidian|Lying Knife|Gluttonous Arsenal|Cloak of the Morningstar|40-Bore|Piece of Silver|Cup of Filth|Smokescreen|Red Banner|Great Banner|Tabot|Takwin Anq|Cruel Helmet|Jawed Bascinet|Lanx Ciborum|Shroud of Balak|Angelic Instrument|Grand Anchorite/i;
  Object.keys(EQ_INFO).forEach(n => { if(rx.test(n)) PIL_PASSIVE_EQ.add(n); });
  Object.assign(WEAPONS, {x_saw_wire:{n:'Usurper’s Saw Wire', t:'m', hands:1, kw:[]}, x_gattling_exc:null});
  const g = Object.values(WEAPONS).find(w => w && /Fiendbound Gattling/.test(w.n)); if(g) WEAPONS.x_gattling_exc = Object.assign({}, g, {n:g.n + ' (Excruciate)', auto:2, kw:[...g.kw, 'reload']}); else delete WEAPONS.x_gattling_exc;
})();

function itemsMakeUnit2(u, e){
  if(hasIt(u, /^Glorious Light$/)) u.gloriousLight = true;
  if(hasIt(u, /^Queen.s Bones$/)) u.queenBones = true;
  if(hasIt(u, /^Tawdry Finery$/)) u.tawdry = true;
  if(hasIt(u, /^Apollyon.s Ember$/)) u.ember = true;
  if(hasIt(u, /^Jawed Bascinet$/)) u.jawed = true;
  if(hasIt(u, /^Cloak of the Morningstar$/)) u.noForce = true;
  if(hasIt(u, /^Takwin Anq/)) u.anqa = true;
  if(hasIt(u, /^Cruel Helmet$/)){ u.cruel = true; u.down = true; u.neg.add('shrapnel'); }   // Gruesome Weight : déployé À terre ; NEGATE SHRAPNEL
  if(hasIt(u, /^Red Banner$/)) u.redBanner = true;
  if(hasIt(u, /^Great Banner of New Antioch$/)) u.greatBanner = true;
  if(hasIt(u, /^Trenchant Galero$/)){ u.galero = true; u.neg.add('fear'); u.neg.add('shrapnel'); u.kw.add('negateFear'); u.bless = Math.max(u.bless || 0, 1); }   // BLESSED (1), NEGATE FEAR, NEGATE SHRAPNEL
  if(hasIt(u, /^Tabot$/)) u.tabot = true;
  if(hasIt(u, /^Grand Anchorite$/)) u.grandAnchorite = true;
  if(hasIt(u, /^Shroud of Balak$/)) u.shroud = true;
  if(hasIt(u, /^Piece of Silver$/)) u.silver = 3;
  if(hasIt(u, /^Lanx Ciborum/)) u.lanx = true;
  if(hasIt(u, /^Spoils of Lust$/)) u.spoils = true;
  if(hasIt(u, /^Horn of Luxuria$/)) u.horn = true;
  if(hasIt(u, /^Angelic Instrument$/)) u.angelic = true;
  if(hasIt(u, /^Shark Tooth/)) u.shark = true;
  if(hasIt(u, /^Usurper.s Saw/)) u.wireAvail = true;
  if(hasIt(u, /^Iscariot.s Rope$/)) u.rope = true;
  if(hasIt(u, /^Astr.galoi$/)) u.astra = true;
  if(hasIt(u, /^Brand of Moloch$/)) u.brand = true;
  if(hasIt(u, /^Al-inbiq Kit$/)) u.alinbiq = true;
  if(hasIt(u, /^Spear of Apollyon$/)) u.spear = true;
  if(hasIt(u, /^Gluttonous Arsenal$/)) u.infMelee = true;                    // Putrid Spray : attaques de mêlée à infection
  if(hasIt(u, /^Smokescreen$/)) u.smokeHolder = true;
  if(hasIt(u, /^Cup of Filth$/)) u.cupHolder = true;
  itemsMakeUnit3(u, e);
}

// ---------- Armes : modifications de mots-clés au moment de l'attaque ----------
function itemsWeaponMods(att, tgt, w, melee, o){
  let kw = null; const add = k => { if(!w.kw.includes(k) && !(kw || []).includes(k)) (kw = kw || [...w.kw]).push(k); };
  if(melee){
    if(att.ember) add('fire');                                                          // Undying Fire
    if(w.n === 'Iron Maiden Flail' && att.crushed) add('ignoreArmour');                  // Crushed Inside
    if(w.n === 'Lying Knife'){                                                            // Mercurial Blade : emprunte un mot-clé à l'arme de la cible
      const ks = (tgt.melee || []).flatMap(id => (WEAPONS[id] && WEAPONS[id].kw) || []), best = ['ignoreArmour', 'critical', 'armourPiercing', 'despatch', 'fire'].find(k => ks.includes(k));
      if(best){ add(best); log(`<small>Lying Knife : l'attaque emprunte le mot-clé ${best} à l'arme de ${tgt.name}.</small>`); }
    }
    if(att.meleeSeq === undefined){ att.meleeSeq = 0; att.pernachFirst = (w.n === 'Ruinous Pernach'); att.pernachTgt = tgt.id; }
    else if(att.pernachFirst && att.pernachTgt === tgt.id) add('armourPiercing');         // Crushed Plate
  }
  return kw ? Object.assign({}, w, {kw}) : w;
}
// Naamahrite Scourge : la cible choisit d'ajouter Ignore Armour (Touche légère → Sans effet) ou le porteur gagne 1 Péché
async function itemsScourgeChoice(att, tgt){
  if(isAI(tgt.side)) return armTotal(tgt) >= 0;
  return !!await askFor(tgt.side,'Naamahrite Scourge', [{label:'Ajouter Ignore Armour (Touche légère = sans effet)', value:1}, {label:`Non : ${att.name} gagne 1 Péché`, value:0}], 'As the Tyrant Made Us : choisissez pour la blessure sur ' + tgt.name + '.');
}

// ---------- Tir : Gattling (Excruciate), 40-Bore Ring Gun, Parasite Grenades ----------
async function itemsShootWid(u, wid){
  const w = WEAPONS[wid];
  if(w && /Fiendbound Gattling/.test(w.n) && WEAPONS.x_gattling_exc && (u.kw.has('strong') || friends(u).some(f => edge(u, f) <= 1))){
    const go = isAI(u.side) ? true : await askFor(u.side,'Excruciate', [{label:'Excruciate (Automatic 2 + Reload)', value:1}, {label:'Tir normal', value:0}], 'Le modèle est Strong ou au contact d’un ami : le tir gagne AUTOMATIC 2 et RELOAD.');
    if(go){ log(`<small>${u.name} excruciate sa Gattling Gun : Automatic 2, Reload.</small>`); return 'x_gattling_exc'; }
  }
  return wid;
}
async function itemsAfterShot(u, wid, target, results){
  const w = WEAPONS[wid];
  if(w && /40-Bore/.test(w.n) && results.length === 2 && results.every(r => r === 'hit') && !u.dead){ gainBless(u); fx(u.x, u.y, '+✨', '#ffd'); log(`<small>Coin Song : ${u.name} reçoit une bénédiction.</small>`); }
  if(wid === 'parasite' && results[0] === 'hit' && target && !target.dead){   // Terrifying Hallucinations : la cible est déplacée de 3'' vers l'ami ennemi le plus proche de l'attaquant
    const src = friends(u).filter(f => f !== u).sort((a, b) => edge(target, a) - edge(target, b))[0] || u;
    const m = hungerStep(target, src, 3); log(`<small>Parasite Grenade : ${target.name} est déplacé de ${m.toFixed(1)}″ (hallucinations).</small>`);
  }
}

// ---------- Retraite : Takwin Anqā Bird ----------
async function itemsOnRetreat(u){
  for(const h of foes(u).filter(h => h.anqa && !h.dead && edge(h, u) <= 1)){
    const res = await successRoll(u, {risky:true, label:'Takwin Anqā Bird (retraite)'});
    if(res === 'fail'){ log(`<b>${ulabel(u)} ne peut pas battre en retraite (Takwin Anqā Bird).</b>`); return false; }
  }
  return true;
}

// ---------- Moral : Red Banner, Great Banner ----------
function itemsMoraleBonus(s){ return alive(s).some(u => u.redBanner && !u.down) ? 2 : 0; }

// ---------- Activation : Spoils of Lust, Lanx Ciborum, Horn of Luxuria ----------
async function itemsActivationStart2(x){
  if(foes(x).some(f => f.spoils && !f.dead && edge(f, x) <= 1)){ await giveBlood(null, x, 1); log(`<small>Distressing Presence : ${x.name} reçoit 1 marqueur de sang.</small>`); }
  if(x.standing && !x.down && !x.kw.has('artificial') && foes(x).some(f => f.horn && !f.dead && edge(f, x) <= 4)){   // Rapt In Pleasure
    const r = await successRoll(x, {label:'Rapt In Pleasure', noEnd:true});
    if(r === 'fail'){ x.down = true; x.standing = false; fx(x.x, x.y, 'À terre', '#fa4'); log(`<b>${ulabel(x)} reste prostré (Rapt In Pleasure).</b>`); }
  }
  if(x.lanx){   // Irresistible Delights : mouvement forcé de 3'' vers le porteur
    for(const m of alive().filter(m => m !== x && !m.kw.has('blackGrail') && !m.kw.has('demonic') && edge(m, x) <= 8)){ const d = hungerStep(m, x, 3); if(d > 0) log(`<small>Irresistible Delights : ${m.name} est attiré de ${d.toFixed(1)}″.</small>`); }
  }
}
function itemsRisky(u){   // Lanx : jets risqués pour les ennemis à 8'' (non Black Grail / Demonic)
  return !u.kw.has('blackGrail') && !u.kw.has('demonic') && foes(u).some(f => f.lanx && !f.dead && edge(f, u) <= 8);
}
// Tabot : bénédiction quand une action retire du sang / de l'infection d'un ami
function itemsOnRemoved(side){ alive(side).filter(f => f.tabot).forEach(f => { gainBless(f); fx(f.x, f.y, '+✨', '#ffd'); log(`<small>Virtuous Rewards : ${f.name} reçoit une bénédiction.</small>`); }); }

// ---------- Avant / après le déploiement : Cup of Filth, Iron Maiden Flail, Smokescreen ----------
async function itemsPreDeploy(){
  for(const s of SETUP.keys()){
    const cup = G.units.find(u => u.side === s && u.cupHolder && !u.dead);
    if(cup){
      let chosen = alive(s).filter(u => u.kw.has('elite')).slice(0, 1); if(!chosen.length) chosen = alive(s).filter(u => /Thrall|Bereaved/.test(u.def.n)).slice(0, 4);
      chosen.forEach(u => u.cup = true); if(chosen.length) log(`<b>Cup of Filth :</b> ${chosen.map(u => u.name).join(', ')} boi(vent) à la coupe (+1D au Dash).`);
    }
    for(const f of G.units.filter(u => u.side === s && hasIt(u, /^Iron Maiden Flail$/) && !u.dead)){
      const w = G.units.find(u => u.side === s && u.def.n === 'Wretched' && !u.dead && !u.freed); if(!w) continue;
      let go = true; if(!isAI(s)) go = !!await askFor(s,'Iron Maiden Flail', [{label:`Écraser ${w.name} dans le fléau`, value:1}, {label:'Non', value:0}], 'Crushed Inside : un Wretched est retiré de la bande ; les attaques du fléau ont Ignore Armour et rapportent du Péché.');
      if(go){ w.dead = true; w.freed = true; w.placed = false; f.crushed = true; log(`<b>Crushed Inside :</b> ${ulabel(w)} est écrasé dans le fléau de ${ulabel(f)}.`); }
    }
  }
}
async function itemsPostDeploy(){
  itemsPlaceDogs();   // Trench Dogs : déployés près de leur maître
  await itemsBlessings();
  const quarters = [{x:0, y:0, w:BW/2, h:BH/2, n:'haut-gauche'}, {x:BW/2, y:0, w:BW/2, h:BH/2, n:'haut-droite'}, {x:0, y:BH/2, w:BW/2, h:BH/2, n:'bas-gauche'}, {x:BW/2, y:BH/2, w:BW/2, h:BH/2, n:'bas-droite'}];
  for(const s of SETUP.keys()){
    if(!G.units.some(u => u.side === s && u.smokeHolder && !u.dead)) continue;
    const i = isAI(s) ? Math.floor(Math.random()*4) : await askFor(s,'Smokescreen', quarters.map((q, k) => ({label:q.n, value:k})), 'Swathed in Smoke : choisissez le quart du champ de bataille couvert de fumée (-1D aux tirs dont la ligne de vue le traverse).');
    G.smoke = {rect:quarters[i]}; log(`<b>Smokescreen :</b> le quart ${quarters[i].n} est couvert de fumée.`);
  }
}

// ---------- Actions spéciales ----------
function itemsSpecials2(u){
  const o = [], enemyNear = foes(u).some(e => edge(u, e) <= 1);
  if(u.def.n === 'Gregori Gula' && (u.ups || []).includes('Unholy Gut') && !u.used.shoot && !u.used['ex:it:vomit'] && !enemyNear) o.push({key:'ex:it:vomit', n:'Vomitus (Torrent of Bile)', tip:'Pas de jet de réussite : ligne de 8″, une blessure par modèle touché (amis compris). Vile Ferment : 2 infections = +1 modificateur.', used:false, coded:true});
  if(u.shark && !u.sharkUsed) o.push({key:'ex:it:frenzy', n:'Blood Frenzy (Shark Tooth)', tip:'Une fois par partie : si un modèle à 1″ a du sang, +1D à vos attaques de mêlée jusqu’à la fin de l’activation.', used:false, coded:true});
  if(u.wireAvail && !u.wireUsed && !u.used.fight && enemyNear) o.push({key:'ex:it:wire', n:'De-Coronate (Saw Wire)', tip:'Une fois par partie, à la place d’un Combat : +2 dés de blessure contre un Élite ou une base ≥ à la vôtre ; 2 Péchés si la cible est hors de combat.', used:false, coded:true});
  if(u.rope && !u.ropeUsed) o.push({key:'ex:it:rope', n:'Unsummon (Iscariot’s Rope)', tip:'Le modèle se met lui-même hors de combat.', used:false, coded:true});
  if(u.astra && !u.astraUsed && foes(u).some(e => edge(u, e) <= 6)) o.push({key:'ex:it:fate', n:'Tempt Fate (Astrágaloi)', tip:'Une fois par partie : un ennemi à 6″ parie (<7, 7, >7) ; 2D6 décident des marqueurs de Péché / bénédiction.', used:false, coded:true});
  if(u.brand && friends(u).some(f => f.def.n === 'Wretched' && edge(u, f) <= 1) && !u.used['ex:it:brand']) o.push({key:'ex:it:brand', n:'Infanticide (Brand of Moloch)', tip:'Met un Wretched ami à 1″ hors de combat : le prochain sort lancé ne coûte rien (coût maximum si variable).', used:false, coded:true});
  if(u.alinbiq && !enemyNear && !u.used['ex:it:alin']) o.push({key:'ex:it:alin', n:"'Ilm al-Mizan (Al-inbiq Kit)", tip:'Jet risqué. Réussite : un ami Artificial à 6″ en vue se relève gratuitement et perd D3 marqueurs de sang/infection.', used:false, coded:true});
  if(u.spear && !u.used.fight && !u.used['ex:it:rend']) o.push({key:'ex:it:rend', n:'Rend the World (Spear of Apollyon)', tip:'À la place d’un Combat : retire du Péché ami, lance autant de D6 et place leurs résultats en marqueurs de sang sur les modèles touchés par la ligne de 12″ (l’attaquant inclus).', used:false, coded:true});
  if(typeof courtItemSpecials === 'function') o.push(...courtItemSpecials(u));
  return o;
}
async function itemsRun2(u, key){
  if(typeof courtItemRun === 'function' && courtItemRun(u, key)) return;
  if(key === 'ex:it:frenzy'){ u.sharkUsed = true; note(u, 'Blood Frenzy');
    if(alive().some(m => m !== u && edge(u, m) <= 1 && m.blood >= 1)){ u.frenzy = true; log(`${ulabel(u)} entre en Blood Frenzy : +1D à ses attaques de mêlée.`); fx(u.x, u.y, 'Frenzy', '#f66'); } else log('<small>Blood Frenzy : aucun modèle à 1″ avec du sang, sans effet.</small>');
    return; }
  if(key === 'ex:it:vomit'){ u.used[key] = true; u.used.shoot = true; u.shotNonAssault = true; note(u, 'Vomitus');
    if(isAI(u.side)){ const en = foes(u).sort((a, b) => edge(u, a) - edge(u, b))[0]; if(en) await itemsVomitAt(u, en.x, en.y); return; }
    G.mode = {type:'vomitpoint'}; G.hint = 'Cliquez sur le point visé (ligne de 8″).'; return; }
  if(key === 'ex:it:rope'){ u.ropeUsed = true; note(u, 'Unsummon'); u.dead = true; fx(u.x, u.y, '☠ Unsummon', '#c9a0ff'); log(`<b>${ulabel(u)} se pend à la corde d'Iscariot (Unsummon).</b>`); endAct(); return; }
  if(key === 'ex:it:brand'){ const w = friends(u).filter(f => f.def.n === 'Wretched' && edge(u, f) <= 1); if(!w.length) return; u.used[key] = true; note(u, 'Infanticide');
    const go = t => { t.dead = true; fx(t.x, t.y, '☠', '#f44'); u.freeSpell = true; log(`<b>Infanticide :</b> ${ulabel(u)} sacrifie ${ulabel(t)} : son prochain sort est gratuit.`); };
    if(isAI(u.side) || w.length === 1) return go(w[0]); G.mode = {type:'pick', hint:'Cliquez sur le Wretched à sacrifier (1″).', targets:w, cb:async t => go(t)}; return; }
  if(key === 'ex:it:wire'){ const tg = foes(u).filter(e => edge(u, e) <= 1 && !isHidden(e)); if(!tg.length) return;
    const go = async t => { u.wireUsed = true; u.used.fight = true; u.fought = true; u.fort = false; note(u, 'De-Coronate : ' + t.name); log(`${ulabel(u)} utilise le fil de scie sur ${ulabel(t)} (De-Coronate).`);
      await resolveAttack(u, t, 'x_saw_wire', {melee:true, sawWire:true}); if(t.dead && !u.dead) gainSin(u, 2, 'Bitterly Unsatisfying'); };
    if(isAI(u.side) || tg.length === 1) return go(tg[0]); G.mode = {type:'pick', hint:'Cliquez sur l’ennemi à étrangler (1″).', targets:tg, cb:go}; return; }
  if(key === 'ex:it:fate'){ const tg = foes(u).filter(e => edge(u, e) <= 6); if(!tg.length) return; u.astraUsed = true; note(u, 'Tempt Fate');
    const go = async t => {
      const bet = isAI(t.side) ? pick(['<', '=', '>']) : await askFor(t.side,'Tempt Fate', [{label:'Moins de 7', value:'<'}, {label:'Exactement 7', value:'='}, {label:'Plus de 7', value:'>'}], `${SETUP[t.side].name} : pariez sur le résultat de 2D6 (cible : ${t.name}).`);
      const a = d6(), b = d6(), s = a + b, ok = bet === '<' ? s < 7 : bet === '>' ? s > 7 : s === 7;
      log(`<b>Tempt Fate :</b> pari « ${bet === '<' ? 'moins de 7' : bet === '>' ? 'plus de 7' : '7'} », 2D6 = ${a}+${b} = ${s} → ${ok ? 'gagné' : 'perdu'}.`);
      if(bet === '='){ if(ok){ gainBless(t); fx(t.x, t.y, '+✨', '#ffd'); } else { gainSin(u, 3, 'Tempt Fate'); t.down = true; fx(t.x, t.y, 'À terre', '#fa4'); } }
      else { gainSin(u, 1, 'Tempt Fate'); if(!ok){ t.down = true; fx(t.x, t.y, 'À terre', '#fa4'); } } };
    if(isAI(u.side)) return go(tg.sort((a, b) => b.cost - a.cost)[0]); G.mode = {type:'pick', hint:'Cliquez sur l’ennemi visé (6″).', targets:tg, cb:go}; return; }
  if(key === 'ex:it:alin'){ u.used[key] = true; note(u, "Ilm al-Mizan"); const res = await successRoll(u, {risky:true, label:"'Ilm al-Mizan"}); if(res === 'fail') return;
    const tg = friends(u).filter(f => f.kw.has('artificial') && edge(u, f) <= 6 && hasLOS(u, f)); if(!tg.length){ log('<small>Aucun ami Artificial à 6″.</small>'); return; }
    const go = async t => { const n = d3(); if(t.down){ t.down = false; fx(t.x, t.y, 'Debout', '#8f8'); } let left = n; while(left > 0 && (t.blood > 0 || t.inf > 0)){ if(t.blood > 0) t.blood--; else t.inf--; left--; } log(`${ulabel(u)} soigne ${ulabel(t)} (${n - left} marqueur(s) retirés, relevé).`); if(typeof itemsOnRemoved === 'function') itemsOnRemoved(u.side); };
    if(isAI(u.side) || tg.length === 1) return go(tg[0]); G.mode = {type:'pick', hint:'Cliquez sur l’ami Artificial à soigner (6″).', targets:tg, cb:go}; return; }
  if(key === 'ex:it:rend'){ u.used[key] = true; u.used.fight = true; u.fought = true; note(u, 'Rend the World');
    if(isAI(u.side)){ const en = foes(u).sort((a, b) => edge(u, a) - edge(u, b))[0]; if(en) await itemsRendAt(u, en.x, en.y); return; }
    G.mode = {type:'rendpoint'}; G.hint = 'Cliquez sur le point visé (ligne de 12″).'; return; }
}
// Spear of Apollyon : ligne de 12'' ; le Péché ami retiré donne des D6 convertis en marqueurs de sang
async function itemsRendAt(u, px, py){
  const dx = px - u.x, dy = py - u.y, len = Math.hypot(dx, dy) || 1, L = Math.min(12, len), ex = u.x + dx/len*L, ey = u.y + dy/len*L;
  const near = m => { const t = clamp(((m.x - u.x)*(ex - u.x) + (m.y - u.y)*(ey - u.y))/(L*L), 0, 1); return Math.hypot(m.x - (u.x + (ex - u.x)*t), m.y - (u.y + (ey - u.y)*t)) <= m.r; };
  const touched = [u, ...alive().filter(m => m !== u && near(m))];
  const sinMods = friends(u).concat([u]).filter((m, i, a) => a.indexOf(m) === i && (m.sin || 0) > 0), pool = sinMods.reduce((s, m) => s + m.sin, 0);
  if(!pool){ log('<small>Rend the World : aucun marqueur de Péché ami à retirer.</small>'); return; }
  const n = isAI(u.side) ? Math.min(pool, Math.max(1, touched.length)) : await askFor(u.side,'Rend the World', spendButtons(Math.min(pool, 6)), 'Combien de marqueurs de Péché retirer (un D6 par marqueur) ?');
  if(!n){ log('<small>Rend the World : aucun dé lancé.</small>'); return; }
  let left = n; sinMods.forEach(m => { const k = Math.min(m.sin, left); m.sin -= k; left -= k; });
  const dice = Array.from({length:n}, d6).sort((a, b) => b - a); log(`<b>Rend the World :</b> ${ulabel(u)} retire ${n} Péché → D6 : ${dice.join(', ')}.`);
  const others = touched.filter(m => m !== u).sort((a, b) => (b.side !== u.side) - (a.side !== u.side) || b.cost - a.cost);
  const pairs = []; const take = dice.slice();
  if(take.length) pairs.push([u, take.pop()]);            // au moins un dé doit être attribué à l'attaquant (le plus faible)
  others.forEach(m => { if(take.length) pairs.push([m, take.shift()]); });
  for(const [m, v] of pairs){ await giveBlood(u, m, v); }
}

// =====================================================================================
// Lot 3 : Lance of Asmoday / Desidian Matchlock (armes à distance), Beelzebub's Embrace,
//         Blessings of Beelzebub, Vomitus, Rocket-Propelled Grenade, Trench Dogs (Ownership)
// =====================================================================================
(function itemsLot3(){
  ['x_lance_of_asmoday', 'x_desidian_matchlock'].forEach(id => { const w = WEAPONS[id]; if(w && w.t === 'm'){ w.t = 'r'; w.range = id === 'x_lance_of_asmoday' ? 18 : 12; } });   // armes à distance rangées par erreur avec la mêlée
  WEAPONS.x_fly_limbs = {n:'Many-Legged Form', t:'m', hands:1, kw:[], cleave:4, generic:true};
  WEAPONS.x_rocket = {n:'Rocket-Propelled Grenade', t:'r', range:36, hands:1, injD:1, kw:['consumable','ignoreArmour','reload'], generic:true};   // profil v1.1 (Digital Rulebook p. 73) : 36'', +1 dé de blessure, Ignore Armour, Reload ; un seul tir
  WEAPONS.x_vomitus = {n:'Vomitus', t:'r', range:8, hands:1, injM:1, kw:['assault', 'infection'], generic:true};
})();

function itemsMakeUnit3(u, e){
  if(hasIt(u, /^Beelzebub.s Embrace$/)){ u.embrace = true; u.ranged = []; u.gren = []; u.melee = ['x_fly_limbs']; u.sMod = 0; }   // Many-Legged Form
  if(hasIt(u, /^Rocket-Propelled Grenade$/) && !u.ranged.includes('x_rocket')) u.ranged.push('x_rocket');
  if(hasIt(u, /^Blessings of Beelzebub$/)) u.blessingsB = true;
}
function itemsValidate(S, errs){
  S.roster.forEach(e => { if((e.eq || []).some(id => /beelzebubs? embrace/.test(id)) && (e.ranged || e.ranged2 || e.melee1 || e.melee2 || e.melee3 || e.gren || (e.shield && e.shield !== 'none'))) errs.push(`${e.t} : Beelzebub’s Embrace exclut armes, grenades et boucliers`); });
}

// Lance of Asmoday : Yours to Take (forced move vers le tireur) et New Sensations (critique : Down dans les 2'')
async function itemsLanceEffect(att, tgt, res){
  if(res === 'fail') return;
  const m = hungerStep(tgt, att, d6()); log(`<b>Yours to Take :</b> ${ulabel(tgt)} est attiré de ${m.toFixed(1)}″ vers ${ulabel(att)}.`);
  if(res === 'crit') foes(att).filter(e => e === tgt || edge(e, tgt) <= 2).forEach(e => { e.down = true; e.fort = false; fx(e.x, e.y, 'À terre', '#fa4'); });
}
// Rocket-Propelled Grenade : si la cible survit, elle est projetée de D6'' en ligne droite à l'opposé du tireur
async function itemsRocketPush(att, tgt){
  if(tgt.dead) return; const away = {x:tgt.x + (tgt.x - att.x)*10, y:tgt.y + (tgt.y - att.y)*10, r:0};
  const m = hungerStep(tgt, away, d6()); log(`<b>Disposable Rocket :</b> ${ulabel(tgt)} est projeté de ${m.toFixed(1)}″.`);
}
// Vomitus (Gregori Gula) : ligne de 8'', une blessure par modèle touché (amis compris), Vile Ferment = 2 infections pour +1 modificateur
async function itemsVomitAt(u, px, py){
  const dx = px - u.x, dy = py - u.y, len = Math.hypot(dx, dy) || 1, L = Math.min(8, len), ex = u.x + dx/len*L, ey = u.y + dy/len*L;
  const touched = alive().filter(m => { if(m === u) return false; const t = clamp(((m.x - u.x)*(ex - u.x) + (m.y - u.y)*(ey - u.y))/(L*L), 0, 1); return Math.hypot(m.x - (u.x + (ex - u.x)*t), m.y - (u.y + (ey - u.y)*t)) <= m.r; });
  G.shots.push({ax:u.x, ay:u.y, bx:ex, by:ey, t:0, line:true}); await sleep(G.fast ? 0 : 400);
  let bonus = 0; if((u.inf || 0) >= 2){ const go = isAI(u.side) ? true : await askFor(u.side,'Vile Ferment', [{label:'Retirer 2 infections (+1 modificateur de blessure)', value:1}, {label:'Non', value:0}], 'Torrent of Bile : renforcer le jet de bile.'); if(go){ u.inf -= 2; bonus = 1; } }
  log(`<b>Torrent of Bile :</b> ${ulabel(u)} vomit sur ${touched.length} modèle(s)${bonus ? ' (Vile Ferment +1)' : ''}.`);
  for(const m of touched){ if(m.dead) continue; await injuryRoll(u, m, {n:'Vomitus', t:'r', kw:['assault', 'infection'], injD:0, injM:1 + bonus}, {}); }
}
// Blessings of Beelzebub : choisir une Strain ; les modèles qui l'ont gagnent l'effet Favoured (seul Hellfly Host existe dans cette version)
async function itemsBlessings(){
  for(const s of SETUP.keys()){
    if(!G.units.some(u => u.side === s && u.blessingsB && !u.dead)) continue;
    const names = (typeof STRAINS !== 'undefined' ? STRAINS : []).map(x => x.n);
    const k = isAI(s) || !names.length ? 'Hellfly Host' : await askFor(s,'Blessings of Beelzebub', names.map(n => ({label:n, value:n})), 'Favoured Strain : les modèles qui ont cette Strain gagnent son effet Favoured (Hellfly Host : Undead Fortitude).');
    log(`<b>Blessings of Beelzebub :</b> ${SETUP[s].name} favorise la Strain « ${k} ».`);
    if(k === 'Hellfly Host') G.units.filter(u => u.side === s && u.noUF).forEach(u => { u.noUF = false; });
  }
}

// ---------- Trench Dog Ownership : le chien est un modèle de la bande (hors moral), déployé près de son maître ----------
const DOG_ITEMS = [[/^Trench Dog \(Guard Dog\) Ownership$/, 'Guard Dog', 'Guard Dog'], [/^Trench Dog \(Mercy Dog\) Ownership$/, 'Mercy Dog', 'Mercy Dog'], [/^Trench Dog \(Martyrdom Dog\) Ownership$/, 'Trench Dog', 'Martyrdom Dog'],
  [/^Trench Dog \(Hellhound\) Ownership$/, 'Attack Dog', 'Hellhound'], [/^Trench Dog Ownership$/, 'Trench Dog', 'Trench Dog']];
function itemsSpawnDogs(){
  const RB = FACTIONS['fc_newantioch_fv_redbrigade']; if(!RB) return;
  let nid = Math.max(-1, ...G.units.map(u => u.id)) + 1;
  for(const owner of G.units.filter(u => (u.items || []).some(i => /Trench Dog.*Ownership/.test(i)))){
    for(const it of owner.items.filter(i => /Trench Dog.*Ownership/.test(i))){
      const rule = DOG_ITEMS.find(([rx]) => rx.test(it)); if(!rule) continue;
      const src = RB.units.find(d => d.n === rule[1]); if(!src) continue;
      const def = Object.assign({}, src, {id:'__dog_' + rule[2], n:rule[2], merc:false, min:0, max:0, cost:0, glory:0});
      if(rule[2] === 'Hellhound'){ def.neg = [...(def.neg || []), 'fire']; }
      const F = FACTIONS[SETUP[owner.side].fid]; F.units.push(def);
      let dog; try { dog = makeUnit(owner.side, Object.assign(newEntry(def.id), {}), nid++, 1); } finally { F.units.pop(); }
      ['antioch', 'heretic', 'pilgrim', 'sultanate', 'blackGrail'].forEach(k => { if(owner.kw.has(k)) dog.kw.add(k); });   // Pack Loyalty
      dog.reserve = true; dog.owner = owner.id; dog.noMorale = true; dog.cost = 0; G.units.push(dog);
    }
  }
}
function itemsPlaceDogs(){
  for(const dog of G.units.filter(u => u.owner !== undefined && u.reserve && !u.dead)){
    const o = G.units.find(u => u.id === dog.owner); if(!o || o.dead || !o.placed){ dog.dead = true; dog.reserve = false; continue; }
    let ok = false;
    for(let r = 1; r <= 4 && !ok; r += 0.5) for(let a = 0; a < 16 && !ok; a++){
      const x = o.x + Math.cos(a/16*Math.PI*2)*(o.r + dog.r + r*0.3), y = o.y + Math.sin(a/16*Math.PI*2)*(o.r + dog.r + r*0.3);
      if(x < dog.r || y < dog.r || x > BW - dog.r || y > BH - dog.r || getStatic(dog.r).blocked[cellIdx(x, y)]) continue;
      if(G.units.some(m => m !== dog && m.placed && !m.reserve && !m.dead && Math.hypot(x - m.x, y - m.y) < dog.r + m.r + 0.1)) continue;
      dog.x = x; dog.y = y; dog.placed = true; dog.reserve = false; ok = true; log(`${ulabel(dog)} rejoint ${ulabel(o)} (Trench Dog).`);
    }
    if(!ok){ dog.reserve = false; dog.dead = true; log(`<small>${dog.name} : aucune place près de son maître.</small>`); }
  }
}
