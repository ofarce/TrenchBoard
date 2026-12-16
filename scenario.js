'use strict';
// ===== Scénario : Trench Warfare (compendium) =====
// Durée 4-5 tours, points de victoire de fin de tour (tranchées) + Glorious Deeds.
const SCN = {name:'Trench Warfare', trenchMin:6};

const SCN_CFG = {id:'claim', layout:'claimrandom', att:'auto', half:false, zone:'rand'};
const SCENARIOS_ALL = {
  betrayal:{name:'Alliance & Betrayal',turns:'5 tours',txt:'Multijoueur : 3 ou 4 bandes, une par coin (12″ × 12″) du plateau de 48″. À chaque tour, piochez des cartes de trahison, négociez puis écrivez en secret le nom d’un allié. Tenez le centre, tirez profit des alliances… et rompez-les au bon moment.'},
  looters:{name:'The Looters',turns:'4 tours',txt:'Multijoueur : 3 à 8 bandes, avant-garde et réserve, caisses de ravitaillement et initiative par cartes.'},
  breathe:{name:"Don't Breathe",turns:'5–6 tours',txt:'Plateau 48″ × 48″. Six tranchées, quatre bunkers, douze mines à gaz (quatre leurres). Déploiement 6 défenseurs / 6+D3 attaquants, renforts D3 par tour. Nuages explosifs, charges de démolition des Élites attaquantes. Score des tranchées chaque tour, +2 VP par bunker détruit ; en fin de partie +4 VP par bunker contrôlé et +1 VP par Haut Fait.'},
  supply:{name:'Supply Raid', turns:'4 tours', txt:'Scénario du compendium : 6 caisses de ravitaillement à détruire (attaquant) ou protéger (défenseur). Déploiement limité à 6 modèles (6+D3 pour l\'attaquant), le reste arrive en renforts à chaque tour. Fin de partie : attaquant 1 VP par caisse détruite, défenseur 2 VP par caisse intacte, 1 VP par ennemi hors de combat. Glorious Deeds (+1 VP chacun) : Daring Raid, Rampage, Hold Your Ground, Stop Them!, Save the Supplies. Anciennement non gérées pour l\'instant.'},
  train:{name:'Armoured Train', turns:'5 tours', txt:'Scénario du compendium : un train blindé déraillé (plateau 48″×48″, remblais, pont, 3 wagons). Déverrouillez les wagons, portez, détruisez ou pillez les caisses de ravitaillement ; 3 VP par caisse emportée hors du plateau, 2 par caisse détruite, 1 par caisse pillée, +1 par Haut Fait. Une batterie (Grand Cannon) trône sur le wagon central. Infiltrateurs : zone de déploiement + 6″.'},
  claim:{name:"Claim No Man's Land", turns:'4 tours', txt:'Scénario du compendium : 5 objectifs (ruines) sur un terrain de 36"×36", zones de déploiement de 6" sur les côtés gauche et droit. 2 VP par objectif contrôlé (plus de modèles sur ou dans la ruine que l\'adversaire) à chaque fin de tour. Infiltrateurs : zone de déploiement + 6″. Victoire immédiate si l\'adversaire n\'a plus de modèles ou fuit. Hauts Faits : +1 VP dès leur accomplissement.'},
  trench:{name:'Trench Warfare', turns:'5-6 tours', txt:'Scénario officiel du compendium. Trois tranchées de 8"+ devant le défenseur ; l\'attaquant (bande la plus nombreuse) doit les prendre. Points de victoire à chaque fin de tour (tranchées) + Glorious Deeds ; infiltrateurs autorisés. Fin aléatoire après le tour 5.'},
  skirmish:{name:'Escarmouche libre', turns:'6 tours', txt:'Sans objectif : victoire immédiate si la bande adverse est anéantie ou s\'enfuit, sinon la bande qui a mis hors de combat le plus de ducats ennemis gagne au bout de 6 tours.'},
};
const SCENARIOS = {looters:SCENARIOS_ALL.looters,betrayal:SCENARIOS_ALL.betrayal,breathe:SCENARIOS_ALL.breathe, train:SCENARIOS_ALL.train, supply:SCENARIOS_ALL.supply, claim:SCENARIOS_ALL.claim, skirmish:SCENARIOS_ALL.skirmish, trench:SCENARIOS_ALL.trench};
const MULTI_SCN_LIST = ['looters', 'betrayal'];   // scénarios All Out War
const multiScenarioFits = (id, n = SETUP.length) => MULTI_SCN_LIST.includes(id) && (id !== 'betrayal' || n <= 4);
const SCN_LIST = ['claim', 'supply', 'train', 'breathe', 'skirmish']; // Trench Warfare désactivé.
function pickRoles(){
  if(MULTIPLAYER)return {attacker:0,defender:1,tie:false};
  const size = s => SETUP[s].roster.filter(e => !unitDef(SETUP[s].fid, e.t).battery).length;
  const a = size(0), b = size(1); let att;
  if(SCN_CFG.id!=='breathe' && (SCN_CFG.att === '0' || SCN_CFG.att === '1')) att = +SCN_CFG.att;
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
// Chaque bâtiment (murs + décombres) constitue une seule pièce de terrain.
// La distance est mesurée entre les emprises complètes des pièces.
function claimRandomMap(multiplayer=false){
  // En multijoueur, répartir les ruines sur tout le plateau sans créer d’objectifs.
  const objs = claimObjectives().map(o=>multiplayer?{...o,x:o.cx*BW/36-2.5,y:o.cy*BH/36-2.5}:o), gap = (a, b) => Math.hypot(
    Math.max(0, a.x-b.x-b.w, b.x-a.x-a.w),
    Math.max(0, a.y-b.y-b.h, b.y-a.y-a.h));
  const kinds = ['difficult', 'dangerous', 'linear', 'landmark'];
  let pieces, best = [], bestScore = -Infinity;
  // Recommencer le placement plutôt que réduire les distances pour faire rentrer une pièce.
  for(let attempt = 0; attempt < 30; attempt++){
    const ruins = ['building', 'building', 'building', 'corner', 'corner'];
    for(let i = ruins.length-1; i > 0; i--){ const j = Math.floor(Math.random()*(i+1)); [ruins[i], ruins[j]] = [ruins[j], ruins[i]]; }
    pieces = objs.map((o, i) => {
      const w = rnd(ruins[i]==='building'?3.1:3.5, 5), h = rnd(ruins[i]==='building'?3.1:3.5, 5);
      return {x:o.x + rnd(0, o.w-w), y:o.y + rnd(0, o.h-h), w, h, kind:ruins[i]};
    });
    const pending = kinds.flatMap(kind => [kind, kind]);
    // 13 × 1,25, arrondi à 16 pièces au total.
    for(let i=0;i<3;i++) pending.push(kinds[Math.floor(Math.random()*kinds.length)]);
    for(let i = pending.length-1; i > 0; i--){ const j = Math.floor(Math.random()*(i+1)); [pending[i], pending[j]] = [pending[j], pending[i]]; }
    for(const kind of pending){
      const variant = kind === 'difficult' ? randomDifficultVariant() : kind === 'landmark' ? ['statue','shrine','altar'][Math.floor(Math.random()*3)] : kind === 'linear' ? (Math.random()<.5 ? 'sandbags' : 'wall') : null;
      for(let tries = 0; tries < 600; tries++){
        let w = kind === 'landmark' ? 1.5 : rnd(2.5, 4), h = kind === 'linear' ? .7 : kind === 'landmark' ? 1.5 : rnd(2, 3);
        if(variant === 'crater') w = h = [2,3,5][Math.floor(Math.random()*3)];
        else if(variant === 'forest') [w, h] = forestSize();
        else if(Math.random() < .5) [w, h] = [h, w];
        // Zones de déploiement gauche/droite : barbelés dans le sens vertical.
        if(kind === 'dangerous'){ w = 1.6; h = rnd(4, 6); }
        // Chercher d'abord dans les 24 pouces entre les zones de déploiement.
        const x = tries<450 ? rnd(6.3, BW-6-w-.3) : rnd(.3, BW-w-.3), y = multiplayer&&tries<450?rnd(6.3,BH-6-h-.3):rnd(.3, BH-h-.3);
        const p = {kind, variant, x, y, w, h, turn:Math.floor(Math.random()*4)};
        if(pieces.every(q => gap(p, q) >= 3)){ pieces.push(p); break; }
      }
    }
    const central = pieces.filter(p=>p.x>=6 && p.x+p.w<=BW-6).length;
    const score = pieces.length*1000+central;
    if(score>bestScore){best=pieces;bestScore=score;}
    if(pieces.length === objs.length + pending.length && central===pieces.length) break;
  }
  pieces = best;
  return {objs:multiplayer?[]:objs, T:pieces.flatMap((p, i) => terrainPieceParts(p, i)), deco:[], pieces};
}
// Variante dense sur 48″ : couverts répartis sur toute la table, sans objectifs.
function lootersDenseMap(){
  const zones=SETUP.map((_,side)=>lootersZone(side));
  const types=['building','corner','difficult','dangerous','linear','landmark'];
  let best=[],bestScore=-Infinity;
  for(let attempt=0;attempt<10;attempt++){
    const pieces=[];
    // Les tranchées sont posées d’abord, entièrement dans les zones autorisées.
    for(const z of zones){
      const vertical=z.x1-z.x0<z.y1-z.y0;
      pieces.push({kind:'trench',x:z.x0+2,y:z.y0+2,w:vertical?1.6:8,h:vertical?8:1.6,turn:0,deploymentDecor:true});
    }
    const add=kind=>{
      let candidate=null,score=-Infinity;
      for(let tries=0;tries<180;tries++){
        const variant=kind==='difficult'?randomDifficultVariant():kind==='linear'?(Math.random()<.5?'sandbags':'wall'):kind==='landmark'?pick(['statue','shrine','altar']):null;
        let w=kind==='landmark'?1.5:kind==='linear'?rnd(2.5,4):kind==='dangerous'?1.6:rnd(2.5,4.5);
        let h=kind==='landmark'?1.5:kind==='linear'?.7:kind==='dangerous'?rnd(3,5):rnd(2.5,4.5);
        if(variant==='crater')w=h=pick([2,3,5]);
        else if(variant==='forest')[w,h]=forestSize();
        if(Math.random()<.5)[w,h]=[h,w];
        const p={kind,variant,w,h,x:rnd(.4,BW-w-.4),y:rnd(.4,BH-h-.4),turn:Math.floor(Math.random()*4)};
        if(pieces.some(q=>terrainGap(p,q)<3))continue;
        // Préserver les zones pour le déploiement et leurs tranchées.
        if(zones.some(z=>rectsOverlap(p,{x:z.x0,y:z.y0,w:z.x1-z.x0,h:z.y1-z.y0})))continue;
        const cx=p.x+w/2,cy=p.y+h/2;
        const nearest=Math.min(...pieces.map(q=>Math.hypot(cx-q.x-q.w/2,cy-q.y-q.h/2)));
        if(nearest>score){candidate=p;score=nearest;}
      }
      if(candidate)pieces.push(candidate);
      return !!candidate;
    };
    // Deux exemplaires de chaque famille prise en charge avant de densifier.
    for(const kind of types)for(let n=0;n<2;n++)add(kind);
    for(let n=0;n<100&&pieces.length<44;n++)add(pick(types));
    const complete=types.every(kind=>pieces.filter(p=>p.kind===kind).length>=2);
    const score=(complete?100000:0)+pieces.length*100+pieces.reduce((a,p)=>a+p.w*p.h,0);
    if(score>bestScore){best=pieces;bestScore=score;}
  }
  return {objs:[],pieces:best,T:best.flatMap((p,i)=>terrainPieceParts(p,i)),deco:[]};
}
const terrainGap = (a,b) => Math.hypot(Math.max(0,a.x-b.x-b.w,b.x-a.x-a.w),Math.max(0,a.y-b.y-b.h,b.y-a.y-a.h));
const isTerrainRuin = p => p.kind==='building' || p.kind==='corner';
const DECIMATED_KINDS = ['building','corner','difficult','dangerous','landmark'];
function deploymentTerrainSites(zone){
  const vertical=zone.x1-zone.x0<zone.y1-zone.y0;
  return [1/6,1/2,5/6].map(f=>({
    x:vertical?(zone.x0===0?.3:BW-2.3):zone.x0+(zone.x1-zone.x0)*f-1,
    y:vertical?zone.y0+(zone.y1-zone.y0)*f-1:(zone.y0===0?.3:BH-2.3),w:2,h:2
  }));
}
function decimatedRuinsMap(objs=[], vertical=true){
  let best=[],bestScore=-Infinity;
  const reserved=[{x0:0,x1:6,y0:0,y1:BH},{x0:BW-6,x1:BW,y0:0,y1:BH}].flatMap(deploymentTerrainSites);
  // Les minima demandent 14 pièces ; +25 % donne une cible de 18.
  for(let attempt=0;attempt<60;attempt++){
    const pieces=objs.map(o=>{
      const w=rnd(3.2,5),h=rnd(3.2,5);
      return {kind:'building',x:o.x+rnd(0,o.w-w),y:o.y+rnd(0,o.h-h),w,h,turn:Math.floor(Math.random()*4)};
    });
    const order=[...Array(Math.max(0,6-pieces.length)).fill('building'),'corner','corner','difficult','difficult','dangerous','dangerous','landmark','landmark'];
    for(let i=0;i<4;i++)order.push(['difficult','dangerous','landmark'][Math.floor(Math.random()*3)]);
    for(const kind of order){
      const variant=kind==='difficult'?randomDifficultVariant():kind==='landmark'?['statue','shrine','altar'][Math.floor(Math.random()*3)]:null;
      for(let tries=0;tries<800;tries++){
        let w=isTerrainRuin({kind})?rnd(kind==='building'?3.1:3.3,kind==='building'?5.3:4.5):kind==='landmark'?1.5:kind==='dangerous'?1.6:rnd(2,3),h=w;
        if(kind==='dangerous')h=rnd(4,6);
        else if(variant==='crater')w=h=[2,3,5][Math.floor(Math.random()*3)];
        else if(variant==='forest')[w,h]=forestSize();
        else if(isTerrainRuin({kind}))h=rnd(kind==='building'?3.1:3.3,kind==='building'?5.3:4.5);
        const p={kind,variant,w,h,x:tries<600?rnd(6.3,BW-6-w-.3):rnd(.3,BW-w-.3),y:rnd(.3,BH-h-.3),turn:Math.floor(Math.random()*4)};
        if(pieces.some(q=>terrainGap(p,q)<3) || reserved.some(q=>terrainGap(p,q)<3))continue;
        if(isTerrainRuin(p) && pieces.some(isTerrainRuin) && !pieces.some(q=>isTerrainRuin(q)&&terrainGap(p,q)<=9))continue;
        pieces.push(p);break;
      }

    }
    const counts=Object.fromEntries(DECIMATED_KINDS.map(kind=>[kind,pieces.filter(p=>p.kind===kind).length]));
    if(counts.building<6 || counts.corner<2 || counts.difficult<2 || counts.dangerous<2 || counts.landmark<2)continue;
    const score=pieces.length*1000+pieces.filter(p=>p.x>=6&&p.x+p.w<=BW-6).length;
    if(score>bestScore){best=pieces;bestScore=score;}
    if(pieces.length===18 && pieces.every(p=>p.x>=6&&p.x+p.w<=BW-6))break;
  }
  // Repli déterministe : huit ruines reliées, puis six pièces espacées.
  if(!best.length){
    const sites=[[6.3,1],[13.6,1],[20.9,1],[6.3,8.3],[13.6,8.3],[20.9,8.3],[6.3,15.6],[13.6,15.6]];
    best=sites.map(([x,y],i)=>({kind:i<6?'building':'corner',x,y,w:4,h:4,turn:i%4}));
    for(const [i,kind] of ['difficult','difficult','dangerous','dangerous','landmark','landmark'].entries())best.push({kind,variant:kind==='difficult'?'rubble':kind==='landmark'?'statue':null,x:6.3+(i%3)*7.3,y:24+Math.floor(i/3)*7,w:kind==='dangerous'?1.6:2,h:kind==='dangerous'?4:2,turn:0});
  }
  const pieces=vertical?best:best.map(p=>({...p,x:p.y,y:p.x,w:p.h,h:p.w}));
  return {objs,pieces,T:pieces.flatMap((p,i)=>terrainPieceParts(p,i)),deco:[]};
}
function decimatedRuinsConnected(pieces){
  const ruins=pieces.filter(isTerrainRuin);if(!ruins.length)return true;
  const reached=new Set([ruins[0]]),pending=[ruins[0]];
  while(pending.length){const p=pending.pop();for(const q of ruins)if(!reached.has(q)&&terrainGap(p,q)<=9){reached.add(q);pending.push(q);}}
  return reached.size===ruins.length;
}
function decimatedTerrainError(pieces,checkMinimum=false){
  if(pieces.some(p=>!DECIMATED_KINDS.includes(p.kind)))return 'Ruines dévastées : seuls les ruines, terrains difficiles ou dangereux et monuments sont autorisés.';
  if(!decimatedRuinsConnected(pieces))return 'Chaque ruine doit rester à 9″ maximum d’une autre ruine, sans isoler le groupe.';
  if(checkMinimum){
    const counts=Object.fromEntries(DECIMATED_KINDS.map(kind=>[kind,pieces.filter(p=>p.kind===kind).reduce((n,p)=>n+(Math.max(p.w,p.h)>8?2:1),0)]));
    if(counts.building<6 || counts.corner<2 || counts.difficult<2 || counts.dangerous<2 || counts.landmark<2)return 'Ruines dévastées : conservez au moins 6 bâtiments et 2 angles, terrains difficiles, terrains dangereux et monuments (les pièces de plus de 8″ comptent double).';
  }
  return '';
}
// Petits couverts supplémentaires, entièrement dans chaque zone de déploiement.
function deploymentTerrainPieces(existing, zones, allowLinear=true){
  const pieces=existing.slice();
  for(const zone of zones){
    const target=Math.random()<.5?2:3, vertical=zone.x1-zone.x0<zone.y1-zone.y0;
    for(let count=0;count<target;count++){
      for(let tries=0;tries<800;tries++){
        const type=allowLinear?Math.floor(Math.random()*4):1+Math.floor(Math.random()*3);
        const p=type===0?{kind:'linear',variant:Math.random()<.5?'wall':'sandbags',w:2,h:.7}:type===1?{kind:'difficult',variant:'rubble',w:1.5,h:1.5}:type===2?{kind:'difficult',variant:'crater',w:2,h:2}:{kind:'landmark',variant:['statue','shrine','altar'][Math.floor(Math.random()*3)],w:1.5,h:1.5};
        if(p.kind==='linear' && vertical)[p.w,p.h]=[p.h,p.w];
        // Préférer le bord extérieur pour garder du recul avec les décors centraux.
        p.x=rnd(zone.x0+.3,zone.x1-p.w-.3);p.y=rnd(zone.y0+.3,zone.y1-p.h-.3);
        if(tries<600){
          if(vertical)p.x=zone.x0===0?rnd(.3,1.3):rnd(BW-p.w-1.3,BW-p.w-.3);
          else p.y=zone.y0===0?rnd(.3,1.3):rnd(BH-p.h-1.3,BH-p.h-.3);
        }
        if(tries===0){const site=deploymentTerrainSites(zone)[count];p.x=site.x+(site.w-p.w)/2;p.y=site.y+(site.h-p.h)/2;}
        p.turn=Math.floor(Math.random()*4);p.deploymentDecor=true;
        const gap=q=>Math.hypot(Math.max(0,p.x-q.x-q.w,q.x-p.x-p.w),Math.max(0,p.y-q.y-q.h,q.y-p.y-p.h));
        if(pieces.every(q=>gap(q)>=3)){pieces.push(p);break;}
      }
    }
  }
  return pieces;
}
function terrainPieceParts(p, pieceId){
  const T = [], {x, y, w, h, kind} = p;
  const add = (k, r, flags) => T.push({k, ...r, ...flags, pieceId, style:p.variant, turn:p.turn || 0});
  if(kind === 'building' || kind === 'corner'){
    const turn = p.turn === undefined ? Math.floor(Math.random()*4) : p.turn;
    p.turn=turn;
    const flipX = turn === 1 || turn === 2, flipY = turn >= 2;
    add('wall', {x, y:flipY ? y : y+h-.5, w, h:.5}, {block:true, cover:true});
    add('wall', {x:flipX ? x : x+w-.5, y, w:.5, h}, {block:true, cover:true});
    if(kind === 'building') add('wall', {x:flipX ? x+w-.5 : x, y:y+h*.3, w:.5, h:h*.4}, {block:true, cover:true});
    add('rubble', {x:x+.6, y:y+.6, w:w-1.2, h:h-1.2}, {diff:true, cover:true});
  } else {
    if(kind==='bunker'){
      // Casemate intacte : accès côté tranchée, trois façades de béton fermées.
      const entryTop=p.entrySide!=='b',entryY=entryTop?y:y+h-.4,frontY=entryTop?y+h-.4:y;
      add('wall',{x,y:frontY,w,h:.4},{block:true,cover:true});
      for(const xx of [x,x+w-.4])add('wall',{x:xx,y,w:.4,h},{block:true,cover:true});
      add('wall',{x,y:entryY,w:(w-2)/2,h:.4},{block:true,cover:true});
      add('wall',{x:x+(w+2)/2,y:entryY,w:(w-2)/2,h:.4},{block:true,cover:true});
      add('bunkerFloor',{x,y,w,h},{cover:true});return T;
    }
    if(kind==='trench'){add('trench',{x,y,w,h},{cover:true,sec:!p.trenchConnector,trenchConnector:!!p.trenchConnector,bunkerInterior:!!p.bunkerInterior,bunkerAccess:!!p.bunkerAccess});return T;}
    const k = {difficult:p.variant, dangerous:'wire', linear:'low', landmark:'landmark'}[kind];
    add(k, {x, y, w, h}, {cover:kind !== 'dangerous', diff:kind === 'difficult', danger:kind === 'dangerous', block:kind === 'landmark'});
  }
  return T;
}
const TERRAIN_PALETTE = {
  trench:{name:'Tranchée (8″)',kind:'trench',w:8,h:1.8},
  building:{name:'Bâtiment en ruine',kind:'building',w:5,h:5},
  corner:{name:'Angle en ruine',kind:'corner',w:4,h:4},
  rubble:{name:'Décombres',kind:'difficult',variant:'rubble',w:3,h:3},
  craterSmall:{name:'Cratère — petit (2″)',kind:'difficult',variant:'crater',w:2,h:2},
  crater:{name:'Cratère — moyen (3″)',kind:'difficult',variant:'crater',w:3,h:3},
  craterLarge:{name:'Cratère — gros (5″)',kind:'difficult',variant:'crater',w:5,h:5},
  forestSmall:{name:'Forêt — petite (4″)',kind:'difficult',variant:'forest',w:4,h:4},
  forest:{name:'Forêt — grande (6″ × 5″)',kind:'difficult',variant:'forest',w:6,h:5},
  wire:{name:'Barbelés',kind:'dangerous',w:1.6,h:5},
  sandbags:{name:'Sacs de sable',kind:'linear',variant:'sandbags',w:4,h:.7},
  wall:{name:'Muret de pierre',kind:'linear',variant:'wall',w:4,h:.7},
  statue:{name:'Monument : statue',kind:'landmark',variant:'statue',w:1.5,h:1.5},
  shrine:{name:'Monument : sanctuaire',kind:'landmark',variant:'shrine',w:1.5,h:1.5},
  altar:{name:'Monument : autel',kind:'landmark',variant:'altar',w:1.5,h:1.5}
};
// Terrain difficile tiré au hasard : décombres, cratère ou forêt (dimensions de la forêt : 3,5–5″ × 3–4,5″).
function randomDifficultVariant(){ const r = Math.random(); return r < .38 ? 'rubble' : r < .72 ? 'crater' : 'forest'; }
function forestSize(){ const w = rnd(3.5, 5), h = rnd(3, 4.5); return Math.random() < .5 ? [w, h] : [h, w]; }
// Forêt : terrain difficile qui donne du couvert sans bloquer la vue. Arbres tirés au sort de façon stable (mêmes positions en 2D et en 3D).
function forestTrees(t){
  const rr = mulberry(Math.round(t.x*211 + t.y*587 + t.w*97 + t.h*131) + 3), R = (a, b) => a + rr()*(b - a), trees = [];
  const want = Math.max(3, Math.round(t.w*t.h/4.2)), m = .55;
  for(let i = 0; i < 400 && trees.length < want; i++){
    const x = R(t.x + m, t.x + t.w - m), y = R(t.y + m, t.y + t.h - m);
    if(trees.some(q => Math.hypot(q.x - x, q.y - y) < 1.35)) continue;
    trees.push({x, y, h:R(3.4, 5.6), r:R(.75, 1.15), conifer:rr() < .45, tone:rr(), rot:R(0, 6.28)});
  }
  return trees;
}
function terrainPlacementPiece(x, y){
  const choice = G.terrainPlacement, preset = choice && TERRAIN_PALETTE[choice.key];
  if(!preset) return null;
  let {w,h} = preset;
  const sideZones = ['l','r'].includes(G.zones[G.defender]);
  if(preset.kind === 'dangerous'){ if(!sideZones) [w,h]=[h,w]; }
  else if(choice.turn%2) [w,h]=[h,w];
  return {...preset, x:x-w/2, y:y-h/2, w,h, turn:choice.turn};
}
function terrainPlacementError(p, ignoreId = null){
  if(!p) return 'Choisissez un élément.';
  if(G.scn.layout==='trenchlines')return trenchLinesError([...(G.terrainPieces||[]).filter((q,i)=>i!==ignoreId),p]);
  if(p.trenchConnector)return 'Les boyaux sont raccordés automatiquement aux sections.';
  if(p.x<0 || p.y<0 || p.x+p.w>BW || p.y+p.h>BH) return 'L’élément doit rester entièrement sur le plateau.';
  if(G.scn.id==='breathe'){const error=breatheTerrainError(p,ignoreId);if(error)return error;}
  if(G.scn.id==='trench' && [zoneOf(0),zoneOf(1)].some(z=>rectsOverlap(p,{x:z.x0,y:z.y0,w:z.x1-z.x0,h:z.y1-z.y0})))return 'Les zones de déploiement doivent rester sans terrain.';
  if(G.scn.id==='looters' && p.kind==='trench' && !SETUP.some((_,side)=>{const z=zoneOf(side);return p.x>=z.x0&&p.y>=z.y0&&p.x+p.w<=z.x1&&p.y+p.h<=z.y1;}))return 'Les tranchées doivent rester entièrement dans une zone de déploiement.';
  if(G.scn.id==='betrayal'){const error=btTerrainError(p);if(error)return error;}
  const existing = [...(G.terrainPieces || []).filter((q,i)=>i!==ignoreId), ...G.terrain.filter(t => t.pieceId === undefined)];
  if(G.scn.layout==='decimated'){const error=decimatedTerrainError([...existing,p]);if(error)return error;}
  if(G.ignoreTerrainSpacing){
    if(existing.some(q=>rectsOverlap(p,q)))return 'Les décors ne doivent pas se chevaucher.';
    return '';
  }
  if(existing.some(q => Math.hypot(Math.max(0,p.x-q.x-q.w,q.x-p.x-p.w),Math.max(0,p.y-q.y-q.h,q.y-p.y-p.h))<3)) return 'Gardez au moins 3″ entre les éléments.';
  return '';
}
// Décompte pour l'objectif o : modèles sur ou dans la ruine (socle qui touche son emprise), par camp
const onClaimRuin = (u, o, p = u) => inRect(p.x, p.y, {x:o.x - u.r, y:o.y - u.r, w:o.w + 2*u.r, h:o.h + 2*u.r});
function claimCounts(o){
  const on = s => alive(s).filter(u => onClaimRuin(u, o)).length;
  return {on:[on(0), on(1)]};
}
function claimControl(o){   // v1.1 (p. 79) : plus de modèles amis sur (ou dans) la pièce de terrain que d'ennemis ; égalité = personne
  const c = claimCounts(o), a = c.on[0], b = c.on[1];
  return a > b ? 0 : b > a ? 1 : -1;
}
// Relier les sections par un arbre de boyaux, sans créer de nouveaux objectifs.
function trenchConnections(sections,width=1.35){
  if(sections.length<2)return [];
  const reached=new Set([0]),out=[];
  const segment=(a,b)=>{if(Math.hypot(a.x-b.x,a.y-b.y)<.01)return;out.push({k:'trench',kind:'trench',x:Math.min(a.x,b.x)-width/2,y:Math.min(a.y,b.y)-width/2,w:Math.abs(a.x-b.x)+width,h:Math.abs(a.y-b.y)+width,cover:true,sec:false,trenchConnector:true});};
  while(reached.size<sections.length){
    let best=null;
    for(const i of reached)for(let j=0;j<sections.length;j++)if(!reached.has(j)){const distance=terrainGap(sections[i],sections[j]);if(!best || distance<best.distance)best={i,j,distance};}
    const a=sections[best.i],b=sections[best.j],pa={x:a.x+a.w/2,y:a.y+a.h/2},pb={x:b.x+b.w/2,y:b.y+b.h/2};
    if(Math.abs(pa.y-pb.y)<.01){
      // Les traverses protègent les longues lignes des tirs en enfilade.
      const rows=sections.map(t=>t.y+t.h/2),mid=(Math.min(...rows)+Math.max(...rows))/2;
      const rear=pa.y+(Math.abs(Math.max(...rows)-Math.min(...rows))>.1?(pa.y<=mid?2.8:-2.8):2.8);
      const left=pa.x<pb.x?a:b,right=pa.x<pb.x?b:a;
      const p={x:left.x+left.w-.85,y:pa.y},q={x:right.x+.85,y:pb.y};
      segment(p,{x:p.x,y:rear});segment({x:p.x,y:rear},{x:q.x,y:rear});segment({x:q.x,y:rear},q);
    }else {segment(pa,{x:pa.x,y:pb.y});segment({x:pa.x,y:pb.y},pb);}
    reached.add(best.j);
  }
  return out;
}
function scenarioTrenches(defSide,zones){
  const top=zones[defSide]==='t',y=top?8.5:BH-8.5-4;
  const sections=[[2,9],[13.5,9.5],[25.5,8.5]].map(([x,w])=>({k:'trench',x,y,w,h:4,cover:true,sec:true}));   // v1.1 : 4″ de large
  return [...sections,...trenchConnections(sections)];
}
const trenchSections=()=>G.terrain.filter(t=>t.sec);
const inTrench=u=>G.terrain.some(t=>t.k==='trench' && inRect(u.x,u.y,t));

const CLAIM_DEEDS = {
  lord:{name:'Lord of War',description:'Un même modèle met deux ennemis différents hors de combat avec des attaques de mêlée pendant un même tour.'},
  blood:{name:'Bloodletting',description:'Une attaque amie place le sixième marqueur de sang ou d’infection sur un ennemi.'},
  hold:{name:'Hold Your Ground',description:'Être la première bande de la partie à réussir un test de moral.',exclusive:true},
  bravery:{name:'Suicidal Bravery',description:'Un modèle réussit à charger deux ennemis avec le même mouvement de charge.'},
  resist:{name:'Resist and Bite',description:'Un modèle qui a commencé son activation à terre met un ennemi hors de combat durant cette activation.'}
};
// v1.1 (p. 78) : chaque Haut Fait ne s'accomplit qu'une fois par partie, par le premier joueur qui en remplit la condition
const deedTaken=(scn,key)=>!!(G && G.deeds && [0,1].some(s=>G.deeds[`${scn}:${s}:${key}`]));
const claimDeedKey=(key,side)=>`claim:${side}:${key}`;
function claimDeedCompleted(key,side){return !!(G.deeds && G.deeds[claimDeedKey(key,side)]);}
function completeClaimDeed(key,side){
  const deed=CLAIM_DEEDS[key];
  if(!G || G.scn.id!=='claim' || G.phase!=='play' || !deed || ![0,1].includes(side))return false;
  G.deeds=G.deeds || {};
  if(deedTaken('claim',key))return false;
  G.deeds[claimDeedKey(key,side)]={turn:G.turn};
  if(deed.exclusive)G.deeds['claim:holdWinner']=side;
  G.vp[side]++;
  log(`<b class="crit">★ Haut Fait — ${deed.name}</b> : ${SETUP[side].name} +1 VP. <small>${deed.description}</small>`);
  if(typeof queueDeedBanner==='function')queueDeedBanner(deed,side);
  refresh();return true;
}
function claimOnBlood(src,target,before,after){
  if(src && target.side!==src.side && !target.dead && before<6 && after===6 && G.attackContext && G.attackContext.attacker===src)completeClaimDeed('blood',src.side);
}
function claimOnCharge(u,targets){
  if(!u.dead && !u.down && new Set(targets.filter(t=>!t.dead && t.side!==u.side && edge(u,t)<=1.000001).map(t=>t.id)).size>=2)completeClaimDeed('bravery',u.side);
}
function award(key, side, text){
  if(G.scn.id==='claim'){return completeClaimDeed(key,side);}
  if(G.scn.id==='train'){return completeTrainDeed(key,side);}
  if(G.scn.id==='supply'){return completeSupplyDeed(key,side);}
  if(G.scn.id !== 'trench' || G.phase !== 'play' || deedTaken('trench',key)) return;
  G.deeds[`trench:${side}:${key}`] = {side, text}; if(key==='hold') G.deeds.trenchHold=side;
  log(`<b class="crit">★ Glorious Deed — ${text}</b> : +1 VP en fin de partie pour ${SETUP[side].name}`); fx(BW/2, BH/2, '★ ' + text, '#ffe14a');
}
function noteKill(att, t, w, o){
  if(G.scn.id==='looters'){lootersOnKill(att,t,w,o);return;}
  if(G.scn.id==='betrayal'){btOnKill(att,t,w,o);return;}
  if(G.scn.id==='breathe'){if(G.phase==='play')breatheOnKill(att,t,o);return;}
  if(G.scn.id==='train'){ if(typeof trainOnKill === 'function') trainOnKill(att, t, w); return; }
  if(G.scn.id==='supply'){ if(G.phase==='play' && att.side!==t.side && att.side===G.defender && inDefenderZone(t)) completeSupplyDeed('stop', att.side); return; }
  if(G.scn.id==='claim'){
    if(G.phase!=='play' || att.side===t.side)return;
    if(o.melee){
      G.claimMeleeKills=G.claimMeleeKills || {};
      const key=`${G.turn}:${att.id}`,kills=G.claimMeleeKills[key] || (G.claimMeleeKills[key]=new Set());
      kills.add(t.id);if(kills.size>=2)completeClaimDeed('lord',att.side);
    }
    if(G.act && G.act.set.includes(att) && G.act.beganDown && G.act.beganDown.has(att.id))completeClaimDeed('resist',att.side);
    return;
  }
  if(G.scn.id!=='trench' || G.phase!=='play' || att.side===t.side)return;
  if(!o.melee && ['r','g'].includes(w.t) && o.long) award('good', att.side, 'Good Hunting');
  if(o.melee && att.trenchChargeTargets?.includes(t.id) && inTrench(t)) award('trench', att.side, 'Into the Trenches');
  if(att.retreatedFrom && att.retreatedFrom.includes(t.id)) award('head', att.side, 'Headshot');
}
const casualtyValue = s => G.units.filter(u => u.side === 1 - s && u.dead && !u.freed).reduce((t, u) => t + u.cost, 0);
function scoreTurn(){
  if(G.scn.id==='betrayal'){btScoreTurn();return;}
  if(G.scn.id==='looters'){G.vp=lootersScore();log(`<b>The Looters — VP</b> : ${SETUP.map((S,s)=>`${S.name} ${G.vp[s]}`).join(' · ')}`);return;}
  if(G.scn.id==='breathe'){breatheScoreTurn();return;}
  if(G.scn.id === 'train'){ trainScoreTurn(); return; }
  if(G.scn.id === 'supply'){ G.vp = supplyVP(); log(`<b>Points de victoire (projection) — ${SETUP[0].name} ${G.vp[0]} : ${G.vp[1]} ${SETUP[1].name}</b> <small>(caisses détruites : ${(G.caches || []).filter(c => !c.alive).length}/6)</small>`); return; }
  if(G.scn.id === 'claim'){
    (G.objectives || []).forEach(o => { const c = claimControl(o); o.ctrl = c; if(c >= 0){ G.vp[c] += 2; log(`Objectif ${o.i + 1} contrôlé par ${SETUP[c].name} : +2 VP`); } });
    log(`<b>Points de victoire — ${SETUP[0].name} ${G.vp[0]} : ${G.vp[1]} ${SETUP[1].name}</b>`); return;
  }
  if(G.scn.id !== 'trench') return;
  const A = G.attacker, D = G.defender;
  trenchSections().forEach((t, i) => {
    if(Math.max(t.w,t.h) < SCN.trenchMin) return;
    const inA = alive(A).some(u => inRect(u.x, u.y, t)), inD = alive(D).some(u => inRect(u.x, u.y, t));
    if(inD){ const p = inA ? 1 : 2; G.vp[D] += p; log(`Tranchée ${i+1} : défenseur +${p} VP${inA ? '' : ' (aucun attaquant)'}`); }
    if(inA){ const p = inD ? 2 : 3; G.vp[A] += p; log(`Tranchée ${i+1} : attaquant +${p} VP${inD ? '' : ' (aucun défenseur)'}`); }
  });
  log(`<b>Points de victoire — ${SETUP[0].name} ${G.vp[0]} : ${G.vp[1]} ${SETUP[1].name}</b>`);
}

// Mines secrètes : seuls les marqueurs et leur numéro sont publics.
const trenchSecrets = new WeakMap();
function trenchMineArea(){
  // Bande devant les lignes existantes ; carte fournie sans illustration.
  return {x:1,y:G.zones[G.defender]==='t'?11:BH-17,w:BW-2,h:6};
}
function trenchSetupMines(){
  const a=trenchMineArea();
  G.trenchMines=Array.from({length:12},(_,i)=>({id:i+1,x:a.x+(i%6+.5)*a.w/6,y:a.y+(Math.floor(i/6)+.5)*a.h/2,removed:false,revealed:false}));
}
async function trenchChooseDuds(){
  const duds=new Set(), n=G.scn.id==='trench'?6:4;   // v1.1 : 6 leurres en Trench Warfare, 4 en Don't Breathe
  while(duds.size<n){
    const choices=G.trenchMines.filter(m=>!duds.has(m.id)).map(m=>({label:`Mine ${m.id}`,value:m.id}));
    const id=isAI(G.defender)?pick(choices).value:await askFor(G.defender,`Défenseur : leurre secret ${duds.size+1}/${n}`,choices,'L’attaquant doit détourner le regard. Les leurres restent secrets jusqu’au déclenchement.');
    duds.add(id);
  }
  G.trenchDuds=[...duds];trenchSecrets.set(G,duds);
}
async function trenchMineStep(u,final){
  if(G.scn.id!=='trench' || G.phase!=='play' || u.dead || u.neg?.has('mined'))return;
  for(const m of G.trenchMines || []){
    if(m.removed || m.revealed || u.fly && !final || Math.hypot(u.x-m.x,u.y-m.y)>u.r+(u.fly?.25:3))continue;
    m.revealed=true;
    if(trenchSecrets.get(G)?.has(m.id)){log(`Mine ${m.id} : leurre révélé.`);refresh();continue;}
    m.removed=true;log(`<b>Slaughter Mine ${m.id} : explosion !</b>`);fx(m.x,m.y,'💥','#fa4');
    // Une mine blesse uniquement le modèle déclencheur, avec Éclats.
    await injuryRoll(u,u,{n:'Slaughter Mine',t:'effect',kw:['shrapnel']});
    if(!u.dead){u.trenchMineSurvived=(u.trenchMineSurvived||0)+1;if(u.trenchMineSurvived>=2)award('survive',u.side,'Survive to Tell the Tale');}
    refresh();if(u.dead || u.down)return;
  }
}
function trenchFinalizeDeeds(){
  if(G.scn.id!=='trench' || G.trenchDeedsScored)return;
  G.trenchDeedsScored=true;
  for(const [key,deed] of Object.entries(G.deeds))if(key.startsWith('trench:'))G.vp[deed.side]++;
}

function trenchMoveMine(id,axis,value){
  if(!['trench','breathe'].includes(G.scn.id) || G.phase!=='terrain')return;
  if(G.scn.id==='breathe'){
    const m=G.trenchMines.find(m=>m.id===id),v=Number(value);if(!m || !Number.isFinite(v))return;
    const mines=G.trenchMines.map(n=>n===m?{...n,[axis]:v}:n),error=breatheMineError(mines);
    if(error)G.terrainNotice=error;else {m[axis]=v;G.terrainNotice='Mine déplacée.';}refresh();return;
  }
  const a=trenchMineArea(),m=G.trenchMines.find(m=>m.id===id),v=Number(value);
  if(m && Number.isFinite(v) && v>=a[axis] && v<=a[axis]+(axis==='x'?a.w:a.h))m[axis]=v;
  refresh();
}

const TRENCH_DEEDS = {
  survive:{name:'Survive to Tell the Tale',description:'Un modèle survit à deux jets de blessure de mines.'},
  trench:{name:'Into the Trenches',description:'Charger avec succès un ennemi dans une tranchée, puis le mettre hors de combat en mêlée.'},
  head:{name:'Headshot',description:'Mettre hors de combat un ennemi dont le modèle a battu en retraite pendant cette activation.'},
  good:{name:'Good Hunting',description:'Mettre hors de combat un ennemi avec un tir soumis au modificateur de longue portée.'},
  hold:{name:'Hold Your Ground',description:'Être la première bande à réussir un test de moral.'}
};
