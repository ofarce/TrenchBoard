'use strict';
// ===== Scénario : Trench Warfare (compendium) =====
// Durée 4-5 tours, points de victoire de fin de tour (tranchées) + Glorious Deeds.
const SCN = {name:'Trench Warfare', trenchMin:6};

const SCN_CFG = {id:'claim', layout:'claimmap', att:'auto', half:false, zone:'rand'};
const SCENARIOS_ALL = {
  supply:{name:'Supply Raid', turns:'4 tours', txt:'Scénario du compendium : 6 caisses de ravitaillement à détruire (attaquant) ou protéger (défenseur). Déploiement limité à 6 modèles (6+D3 pour l\'attaquant), le reste arrive en renforts à chaque tour. Fin de partie : attaquant 1 VP par caisse détruite, défenseur 2 VP par caisse intacte, 1 VP par ennemi hors de combat. Glorious Deeds : non gérées pour l\'instant.'},
  claim:{name:"Claim No Man's Land", turns:'4 tours', txt:'Scénario du compendium : 5 objectifs (ruines) sur un terrain de 36"×36", zones de déploiement de 6" sur les côtés gauche et droit. 2 VP par objectif contrôlé à chaque fin de tour. Infiltrateurs interdits. Victoire immédiate si l\'adversaire n\'a plus de modèles ou fuit. Glorious Deeds : non gérées pour l\'instant.'},
  trench:{name:'Trench Warfare', turns:'4-5 tours', txt:'Scénario officiel du compendium. Trois tranchées de 8"+ devant le défenseur ; l\'attaquant (bande la plus nombreuse) doit les prendre. Points de victoire à chaque fin de tour (tranchées) + Glorious Deeds ; infiltrateurs autorisés. Fin aléatoire après le tour 4.'},
  skirmish:{name:'Escarmouche libre', turns:'6 tours', txt:'Sans objectif : victoire immédiate si la bande adverse est anéantie ou s\'enfuit, sinon la bande qui a mis hors de combat le plus de ducats ennemis gagne au bout de 6 tours.'},
};
const SCENARIOS = {supply:SCENARIOS_ALL.supply, claim:SCENARIOS_ALL.claim, skirmish:SCENARIOS_ALL.skirmish, trench:SCENARIOS_ALL.trench};   // trench conservé pour le code, non proposé
const SCN_LIST = ['claim', 'supply', 'skirmish'];
function pickRoles(){
  const a = SETUP[0].roster.length, b = SETUP[1].roster.length; let att;
  if(SCN_CFG.att === '0' || SCN_CFG.att === '1') att = +SCN_CFG.att;
  else if(a !== b) att = a > b ? 0 : 1; else att = Math.random() < .5 ? 0 : 1;
  return {attacker:att, defender:1-att, tie:a === b};
}
function defenderCost(roles){ return validate(roles.defender).total; }

// ---- Claim No Man's Land : 5 objectifs, zones gauche/droite ----
const CLAIM_OBJ = [[12, 8.3], [24, 8.3], [18, 17.85], [12, 28.2], [24, 28.2]];
function claimObjectives(){ return CLAIM_OBJ.map(([cx, cy], i) => ({i, cx, cy, x:cx - 2.5, y:cy - 2.5, w:5, h:5})); }
function claimTerrain(objs){   // une ruine par objectif ; toute la ruine est l'objectif
  const T = [];
  objs.forEach(o => { const fx = o.i % 2, fy = (o.i >> 1) % 2, {x, y, w, h} = o;
    T.push({k:'wall', x, y:fy ? y : y + h - 0.5, w, h:0.5, block:true, cover:true}, {k:'wall', x:fx ? x : x + w - 0.5, y, w:0.5, h, block:true, cover:true}, {k:'rubble', x:fx ? x + 0.5 : x + w - 3.5, y:fy ? y + 0.5 : y + h - 3.5, w:3, h:3, diff:true, cover:true}); });
  return T;
}
// Disposition fidèle à l'illustration du compendium (plateau 36"×36", bande centrale de 24" entre les zones de déploiement)
function claimMap(){
  const W = (x, y, w, h) => ({k:'wall', x, y, w, h, block:true, cover:true}), R = (x, y, w, h) => ({k:'rubble', x, y, w, h, diff:true, cover:true}), L = (x, y, w, h) => ({k:'low', x, y, w, h, cover:true});
  const objs = [
    {i:0, cx:12, cy:8.3, x:9.5, y:5.8, w:5, h:5},        // haut-gauche : arbres morts et décombres
    {i:1, cx:24, cy:8.3, x:23, y:3.8, w:6.5, h:5.5},     // haut-droite : grande maison en ruine
    {i:2, cx:18, cy:17.85, x:15.5, y:15.3, w:5, h:5},    // centre : cimetière
    {i:3, cx:12, cy:28.2, x:9, y:22.8, w:7.5, h:6.5},    // bas-gauche : maison en ruine
    {i:4, cx:24, cy:28.2, x:21.5, y:25.7, w:5, h:5},     // bas-droite : barricades
  ];
  const T = [
    R(10.4, 5.9, 3, 1.9), L(9.6, 10.1, 2.4, 0.7),
    W(23, 3.8, 6.5, 0.5), W(29, 3.8, 0.5, 5.5), W(23, 3.8, 0.5, 3), W(26.5, 8.8, 3, 0.5), R(25, 5, 3, 2.5),
    L(16.2, 16.2, 1.4, 0.7), L(19.2, 18.6, 1.4, 0.7), L(16.6, 19.2, 0.7, 1.2),
    W(9.5, 22.8, 7, 0.5), W(9.5, 22.8, 0.5, 5), W(16, 22.8, 0.5, 6.4), W(13.5, 28.9, 3, 0.5), R(11, 24.2, 3.5, 3.2),
    L(22, 26.4, 3.5, 0.7), L(23, 29.6, 3, 0.7), L(26.2, 26, 0.7, 3),
    // lignes de sacs de sable (tranchées)
    L(10.7, 11.4, 0.7, 8), L(13.4, 11.4, 0.7, 6.2), L(24.9, 10.8, 0.7, 14), L(27.8, 16.9, 0.7, 7),
    // barricades
    L(20.6, 15.2, 3, 0.7), L(28, 12.3, 1.8, 0.7), L(28.3, 22.5, 1.7, 0.7), L(21.6, 24.6, 1.8, 0.7),
  ];
  const deco = [{k:'tree', x:10.1, y:6.9}, {k:'tree', x:14.2, y:6.2}, {k:'tree', x:11.2, y:10.6}, {k:'tree', x:8.2, y:26.4}, {k:'tree', x:17.6, y:25}, {k:'cross', x:16.5, y:17.2}, {k:'cross', x:17.7, y:16.5}, {k:'cross', x:19.9, y:17.4}, {k:'cross', x:18.9, y:19.5}, {k:'cross', x:17, y:19}, {k:'cross', x:29, y:19.5}, {k:'cross', x:28.6, y:27}, {k:'barrel', x:22.5, y:20.5}, {k:'debris', x:14, y:13.5}, {k:'debris', x:20, y:12}];
  return {objs, T, deco};
}
function claimControl(o){   // modèles sur la ruine, sinon sur / à 1" de la ruine
  const on = s => alive(s).filter(u => inRect(u.x, u.y, o)).length, near = s => alive(s).filter(u => inRect(u.x, u.y, {x:o.x - 1 - u.r, y:o.y - 1 - u.r, w:o.w + 2 + 2*u.r, h:o.h + 2 + 2*u.r})).length;
  const a = on(0), b = on(1);
  if(a && !b) return 0; if(b && !a) return 1;
  const na = near(0), nb = near(1); return na > nb ? 0 : nb > na ? 1 : -1;
}
function scenarioTrenches(defSide, zones){
  const top = zones[defSide] === 't', y = top ? 8.5 : BH - 8.5 - 1.8;
  return [[2, 9], [13.5, 9.5], [25.5, 8.5]].map(([x, w]) => ({k:'trench', x, y, w, h:1.8, cover:true, sec:true}));
}
const trenchSections = () => G.terrain.filter(t => t.sec);
const inTrench = u => trenchSections().some(t => inRect(u.x, u.y, t));

function award(key, side, text){
  if(G.scn.id !== 'trench' || G.deeds[key]) return; G.deeds[key] = {side, text}; G.vp[side] += 1;
  log(`<b class="crit">★ Glorious Deed — ${text}</b> : +1 VP pour ${SETUP[side].name}`); fx(BW/2, BH/2, '★ ' + text, '#ffe14a');
}
function noteKill(att, t, w, o){
  if(!o.melee && o.long) award('good', att.side, 'Good Hunting');
  if(o.melee && att.charged && inTrench(t)) award('trench', att.side, 'Into the Trenches');
  if(att.retreatedFrom && att.retreatedFrom.includes(t.id)) award('head', att.side, 'Headshot');
}
const casualtyValue = s => G.units.filter(u => u.side === 1 - s && u.dead && !u.freed).reduce((t, u) => t + u.cost, 0);
function scoreTurn(){
  if(G.scn.id === 'supply'){ G.vp = supplyVP(); log(`<b>Points de victoire (projection) — ${SETUP[0].name} ${G.vp[0]} : ${G.vp[1]} ${SETUP[1].name}</b> <small>(caisses détruites : ${(G.caches || []).filter(c => !c.alive).length}/6)</small>`); return; }
  if(G.scn.id === 'claim'){
    (G.objectives || []).forEach(o => { const c = claimControl(o); o.ctrl = c; if(c >= 0){ G.vp[c] += 2; log(`Objectif ${o.i + 1} contrôlé par ${SETUP[c].name} : +2 VP`); } });
    log(`<b>Points de victoire — ${SETUP[0].name} ${G.vp[0]} : ${G.vp[1]} ${SETUP[1].name}</b>`); return;
  }
  if(G.scn.id !== 'trench') return;
  const A = G.attacker, D = G.defender;
  trenchSections().forEach((t, i) => {
    if(t.w < SCN.trenchMin) return;
    const inA = alive(A).some(u => inRect(u.x, u.y, t)), inD = alive(D).some(u => inRect(u.x, u.y, t));
    if(inD){ const p = inA ? 1 : 2; G.vp[D] += p; log(`Tranchée ${i+1} : défenseur +${p} VP${inA ? '' : ' (aucun attaquant)'}`); }
    if(inA){ const p = inD ? 2 : 3; G.vp[A] += p; log(`Tranchée ${i+1} : attaquant +${p} VP${inD ? '' : ' (aucun défenseur)'}`); }
  });
  log(`<b>Points de victoire — ${SETUP[0].name} ${G.vp[0]} : ${G.vp[1]} ${SETUP[1].name}</b>`);
}
