'use strict';
// ===== Moteur de jeu Trench Crusade (vue de dessus) =====
let BW = 36, BH = 36; const SC = 22;      // plateau 36" x 36" (48" x 48" pour Armoured Train), 22 px / pouce
const $ = s => document.querySelector(s);
const d6 = () => 1 + Math.floor(Math.random() * 6);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const OWNER_COL = ['#d63a3a', '#3fb4c8', '#e2ad35', '#9b72d0', '#70bd69', '#dd70a6', '#51a8b5', '#b9b9b9'];
// Teintes des camps éclaircies : lisibles en texte sur fond sombre (OWNER_COL reste la couleur des socles et du plateau)
const HUD_COL = ['#ff8673', '#6fd0e6', '#f0c25a', '#c3a5ee', '#9ad993', '#f19cc6', '#86d0da', '#d5d5d5'];

let G = null;           // partie en cours
const SETUP = [
  {fid:'fc_newantioch', ai:false, name:'Joueur 1', roster:[], budget:700},
  {fid:'fc_cf_hereticnavalraiders', ai:true,  name:'Joueur 2 (IA)', roster:[], budget:700},
  {fid:'fc_cultoftheblackgrail', ai:true, name:'Joueur 3 (IA)', roster:[], budget:700},
];
let MULTIPLAYER = false;
let PLAYER_COUNT = 3;
let GLORY_LIMIT = 0;
let CAMPAIGN = false;   // v1.1 : les objets de gloire de campagne ne sont permis qu'en partie de campagne

// (constitution des bandes et création des modèles : voir roster.js)
const alive = s => G.units.filter(u => !u.dead && !u.reserve && !u.escaped && (s === undefined || u.side === s));
// Scénarios All Out War (3 joueurs et plus) : The Looters et Alliance & Betrayal (betrayal.js)
const betrayalActive = () => !!(G && G.scn && G.scn.id === 'betrayal' && G.betrayal);
const multiActive = () => !!(G && G.scn && ['looters', 'betrayal'].includes(G.scn.id));
const allyOf = s => betrayalActive() ? G.betrayal.ally[s] ?? null : null;              // bande dont s a écrit le nom ce tour-ci
const jointAllies = (a, b) => a !== b && allyOf(a) === b && allyOf(b) === a;            // alliance mutuelle
const mayAttack = (u, t) => u.side === t.side || allyOf(u.side) !== t.side;             // on ne vise jamais une bande avec laquelle on s'est allié, même sans réciproque
// hostiles : tout modèle ennemi (mouvement, contact, auras) ; foes : ceux que l'on a le droit de viser ; friends : sa bande, plus les alliés mutuels
const hostiles = u => alive().filter(f => f.side !== u.side && !jointAllies(u.side, f.side));
const foes = u => hostiles(u).filter(t => mayAttack(u, t));
const friends = u => alive().filter(f => f !== u && (f.side === u.side || jointAllies(u.side, f.side)));
// L'adversaire qui tranche quand une règle dit « votre adversaire » : à plus de deux joueurs, l'ennemi encore en jeu qui a la meilleure initiative
function rivalOf(s){
  if(SETUP.length < 3) return 1 - s;
  const order = (G.looterShownCards || []).map(x => x.side), all = SETUP.map((_, i) => i).sort((a, b) => order.indexOf(a) - order.indexOf(b));
  const others = all.filter(x => x !== s && alive(x).length);
  return others.find(x => !jointAllies(s, x)) ?? others[0] ?? (s + 1) % SETUP.length;
}
const edge = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) - a.r - b.r;
const engagedWith = u => hostiles(u).filter(e => edge(u, e) <= 1.0);
const armTotal = u => u.arm + u.aMod + u.sMod;
const ulabel = u => `<b style="color:${HUD_COL[u.side]}">${u.name}</b>`;
const isAI = side => SETUP[side].ai;
const modStr = n => (n > 0 ? '+' : '') + n + 'D';

// ================= TERRAIN =================
function rectDist(px, py, t){ const dx = Math.max(t.x - px, 0, px - (t.x+t.w)), dy = Math.max(t.y - py, 0, py - (t.y+t.h)); return Math.hypot(dx, dy); }
function inRect(px, py, t){ return px >= t.x && px <= t.x+t.w && py >= t.y && py <= t.y+t.h; }
function segRect(ax, ay, bx, by, t, inf = 0){
  let t0 = 0, t1 = 1; const dx = bx-ax, dy = by-ay;
  const p = [-dx, dx, -dy, dy], q = [ax-(t.x-inf), (t.x+t.w+inf)-ax, ay-(t.y-inf), (t.y+t.h+inf)-ay];
  for(let i = 0; i < 4; i++){
    if(p[i] === 0){ if(q[i] < 0) return false; }
    else { const r = q[i]/p[i]; if(p[i] < 0){ if(r > t1) return false; if(r > t0) t0 = r; } else { if(r < t0) return false; if(r < t1) t1 = r; } }
  }
  return true;
}
function rectsOverlap(a, b, m = 0){ return a.x < b.x+b.w+m && a.x+a.w+m > b.x && a.y < b.y+b.h+m && a.y+a.h+m > b.y; }

const LAYOUTS = {
  trenchlines:{name:'Trench Lines',txt:'Réseau de tranchées continu entre deux bords opposés. Au moins 2 angles en ruine, 2 terrains dangereux, 2 terrains difficiles et 2 monuments ; les pièces de plus de 8″ comptent double. Autres décors à 1″ des tranchées et 3″ les uns des autres.'},
  salient:{name:'Le Saillant (carte fixe)',txt:'Disposition dessinée à la main : un réseau de tranchées creusées découpe le champ de bataille en talus surélevés. Maisons et angles en ruine sur les hauteurs, sacs de sable, barbelés, cratères et monuments. Symétrique pour les deux camps.'},
  dedale:{name:'Le Dédale (carte fixe, sans ligne de vue)',txt:'Ville en ruine très dense, dessinée à la main : trois rideaux de façades aux brèches décalées, une cathédrale au centre, rues étroites, barbelés, cratères, murets et monuments. Aucune ligne de vue ne relie les deux zones de déploiement : il faut avancer pour tirer. Symétrique pour les deux camps.'},
  decimated:{name:'Ruines dévastées',txt:'Au moins 6 bâtiments en ruine et 2 pièces de chacun des autres types : angles en ruine, terrains difficiles, terrains dangereux et monuments. Ruines placées en premier, à 3–9″ d’une ruine déjà posée ; autres décors espacés de 3″.'},
  claimrandom:{name:'No Man’s Land aléatoire', txt:'16 pièces placées en priorité entre les zones de déploiement, plus 2 à 3 petits décors dans chaque zone : ruines, terrains difficiles et dangereux, murets et monuments. Espacement minimum de 3″. Barbelés parallèles aux zones de déploiement.', claimOnly:true},
  claimmap:{name:'Carte du scénario (fidèle à l\'illustration)', ruins:0, low:0, wire:0, crater:0, forest:0, txt:'Reproduit la carte du compendium : maisons en ruine, cimetière, lignes de sacs de sable.', claimOnly:true},
  nml:{name:'No Man\'s Land (mixte)', ruins:4, low:7, wire:3, crater:4, txt:'Ruines, murets, barbelés, cratères et forêts répartis au hasard.'},
};
const tr = r => Object.assign({}, r, {x:r.y, y:r.x, w:r.h, h:r.w});   // transposition (zones de déploiement gauche/droite)
function genTerrain(pre = [], layout = 'nml', transpose = false){
  const L = LAYOUTS[layout] || LAYOUTS.nml;
  let nextPieceId = pre.length;
  const T = pre.map((r,i) => ({...(transpose ? tr(r) : r),pieceId:i})); const free = (r, m = 1.5) => r.y > 7 && r.y+r.h < BH-7 && r.x > 1 && r.x+r.w < BW-1 && !T.some(o => rectsOverlap(o, r, m));
  const tryAdd = (mk, tries = 40) => { for(let i = 0; i < tries; i++){ const parts = mk(); if(parts.every(p => free(p, 0.2)) && !parts.some((p, i) => parts.some((q, j) => i !== j && false))){ T.push(...parts.map(p=>({...p,pieceId:nextPieceId})));nextPieceId++; return true; } } return false; };
  // ruines en L
  for(let i = 0; i < Math.round(L.ruins*1.25); i++) tryAdd(() => {
    const x = rnd(3, BW-8), y = rnd(8, BH-8), w = rnd(4, 6), h = rnd(4, 6), fx = Math.random() < .5 ? 1 : 0, fy = Math.random() < .5 ? 1 : 0;
    const hx = fx ? x : x, hy = fy ? y : y+h-0.5, vx = fx ? x : x+w-0.5;
    return [
      {k:'wall', x:hx, y:hy, w:w, h:0.5, block:true, cover:true},
      {k:'wall', x:vx, y:y, w:0.5, h:h, block:true, cover:true},
      {k:'rubble', x:fx ? x+0.5 : x+w-3.5, y:fy ? y+0.5 : y+h-3.5, w:3, h:3, diff:true, cover:true},
    ];
  });
  // murets / sacs de sable : couvert, franchissables
  for(let i = 0; i < Math.round(L.low*1.25); i++) tryAdd(() => { const horiz = Math.random() < .5, l = rnd(3, 5);
    return [{k:'low', x:rnd(2, BW-6), y:rnd(8, BH-8), w:horiz ? l : 0.7, h:horiz ? 0.7 : l, cover:true}]; });
  // barbelés : terrain dangereux
  for(let i = 0; i < Math.round(L.wire*1.25); i++) tryAdd(() => { const horiz = true;
    return [{k:'wire', x:rnd(2, BW-8), y:rnd(9, BH-9), w:horiz ? 6 : 1.6, h:horiz ? 1.6 : 6, danger:true}]; });
  // cratères : terrain difficile + couvert
  for(let i = 0; i < Math.round(L.crater*1.25); i++) tryAdd(() => {const size=[2,3,5][Math.floor(Math.random()*3)];return [{k:'crater',x:rnd(2,BW-7),y:rnd(8,BH-7),w:size,h:size,diff:true,cover:true}];});
  // forêts : terrain difficile + couvert, ne bloquent pas la vue
  for(let i = 0; i < (L.forest ?? 2); i++) tryAdd(() => { const [w, h] = forestSize(); return [{k:'forest', x:rnd(2, BW-w-2), y:rnd(8, BH-h-8), w, h, diff:true, cover:true, style:'forest'}]; });
  return transpose ? T.map(tr) : T;
}

const staticCache = {};
const CS = 0.5; let GN = BW / CS;
// Change la taille du plateau (Armoured Train : 48"). À appeler avant la génération du terrain.
function setBoardSize(n){
  if(BW === n && BH === n) return;
  BW = BH = n; GN = BW / CS; for(const k in staticCache) delete staticCache[k];
  if(typeof cv !== 'undefined' && cv){ cv.width = BW*SC; cv.height = BH*SC; }
  if(typeof resize3dBoard === 'function') resize3dBoard();
}
function getStatic(r, fly, nod){
  const key = r.toFixed(2) + (fly ? 'f' : '') + (nod ? 'd' : ''); if(staticCache[key]) return staticCache[key];
  const blocked = new Uint8Array(GN*GN), mul = new Float32Array(GN*GN).fill(1), danger = new Uint8Array(GN*GN);
  for(let j = 0; j < GN; j++) for(let i = 0; i < GN; i++){
    const cx = (i+.5)*CS, cy = (j+.5)*CS, k = j*GN+i;
    if(cx < r || cx > BW-r || cy < r || cy > BH-r){ blocked[k] = 1; continue; }
    for(const t of G.terrain){
      if(fly) continue;   // les modèles volants ignorent murs, terrain difficile et barbelés
      if(t.block){ if(rectDist(cx, cy, t) < r) { blocked[k] = 1; break; } }
      else { if(t.diff && !nod && inRect(cx, cy, t)) mul[k] = 2; if(t.open && inRect(cx, cy, t)) mul[k] = 1; if(t.danger && rectDist(cx, cy, t) < r*0.6) danger[k] = 1; }
    }
  }
  return staticCache[key] = {blocked, mul, danger};
}

// ================= GÉOMÉTRIE : LDV, COUVERT =================
// Centre et contour de la figurine : une seule ligne libre permet de la voir,
// mais toutes doivent être libres pour qu’elle soit entièrement visible.
function modelSightPoints(b){
  const points=[[b.x,b.y]],r=(b.r||0)*.85;
  for(let i=0;i<8;i++){const angle=i*Math.PI/4;points.push([b.x+Math.cos(angle)*r,b.y+Math.sin(angle)*r]);}
  return points;
}
function testModelSight(a,b,entire=false){
  const pts=modelSightPoints(b);
  const walls = G.terrain.filter(t => t.block && !t.nolos), wagons = G.terrain.filter(t => t.k === 'wagon'), embs = G.terrain.filter(t => t.k === 'embank');   // wagons et remblais : franchissables, mais ils masquent la vue depuis le sol (pas depuis le dessus)
  const onTop = (q, w) => q.x >= w.x && q.x <= w.x + w.w && q.y >= w.y && q.y <= w.y + w.h;
  const trn = G.scn && G.scn.id === 'train' && typeof trainLevel === 'function', lv = q => (trn && q.side !== undefined) ? trainLevel(q) : true, ua = lv(a), ub = lv(b), onRoof = q => (q.side === undefined || lv(q)) && wagons.some(w => onTop(q, w));   // depuis un toit de wagon, on voit par-dessus les autres wagons
  const visible=p => !walls.some(w => segRect(a.x, a.y, p[0], p[1], w)) && !(!onRoof(a) && !onRoof(b) && wagons.some(w => !(w.wid === 1 && !(ua && ub)) && segRect(a.x, a.y, p[0], p[1], w))) && !embs.some(e => !onTop(a, e) && !onTop(b, e) && segRect(a.x, a.y, p[0], p[1], e)) && insideTrench(p);   // wagon central : sur le pont, il ne masque pas la vue de dessous
  // Deux modèles dans le réseau de tranchées ne se voient que si la ligne reste dans la tranchée : les coudes et les parois coupent la vue.
  const trenches = G.terrain.filter(o => o.k === 'trench' && o.cover), inTr = q => trenches.some(o => inRect(q.x, q.y, o));
  const both = trenches.length && inTr(a) && inTr(b), ra = a.r || 0, rb = b.r || 0;
  function insideTrench(p){
    if(!both) return true;
    const dx = p[0]-a.x, dy = p[1]-a.y, n = Math.max(1, Math.ceil(Math.hypot(dx, dy)/0.2));
    for(let i = 1; i < n; i++){
      const x = a.x + dx*i/n, y = a.y + dy*i/n;
      if(Math.hypot(x-a.x, y-a.y) <= ra || Math.hypot(x-b.x, y-b.y) <= rb) continue;   // le socle qui déborde de la tranchée ne coupe pas sa propre vue
      if(!trenches.some(o => inRect(x, y, o))) return false;
    }
    return true;
  }
  return entire?pts.every(visible):pts.some(visible);
}
function hasLOS(a,b){return testModelSight(a,b);}
function hasFullLOS(a,b){return testModelSight(a,b,true);}
// Les cratères suivent leur contour visible, et non les coins de leur emprise carrée.
const inCrater = (u,c) => ((u.x-c.x-c.w/2)/(c.w/2))**2 + ((u.y-c.y-c.h/2)/(c.h/2))**2 <= 1;
function inCover(a, t){
  if(t.fort || t.dugIn || t.coverKw) return true;
  if(!hasFullLOS(a,t))return true;
  const points=modelSightPoints(t);
  const trenches=G.terrain.filter(o=>o.k==='trench' && o.cover);
  // Les sections et leurs boyaux constituent le même réseau de couvert.
  if(trenches.some(o=>inRect(t.x,t.y,o)) && !trenches.some(o=>inRect(a.x,a.y,o)))return true;
  for(const o of G.terrain){
    if(!o.cover || o.k==='trench') continue;
    if(o.k==='crater'){
      if(inCrater(t,o) && !inCrater(a,o))return true;
      continue;
    }
    if(!inRect(a.x,a.y,o) && points.some(p=>segRect(a.x,a.y,p[0],p[1],o)))return true;
  }
  return false;
}

// ================= DÉPLACEMENTS (Dijkstra sur grille de 0,5") =================
class Heap {
  constructor(){ this.a = []; }
  push(p, v){ const a = this.a; a.push([p, v]); let i = a.length-1; while(i > 0){ const q = (i-1)>>1; if(a[q][0] <= a[i][0]) break; [a[q], a[i]] = [a[i], a[q]]; i = q; } }
  pop(){ const a = this.a, top = a[0], last = a.pop(); if(a.length){ a[0] = last; let i = 0; for(;;){ let l = 2*i+1, r = l+1, m = i; if(l < a.length && a[l][0] < a[m][0]) m = l; if(r < a.length && a[r][0] < a[m][0]) m = r; if(m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m; } } return top; }
  get size(){ return this.a.length; }
}
function reachOf(u, budget, mode, target){
  const st = getStatic(u.r, u.fly, u.negDiff), N = GN*GN, dist = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1);
  const state = new Uint8Array(N); // 0 ? 1 ok 2 bloqué
  const enemies = hostiles(u), mates = betrayalActive() ? friends(u).filter(f => f.side !== u.side) : [];   // allié mutuel : on peut l'approcher à moins de 1″, pas traverser son socle
  const blockedCell = k => {
    if(state[k]) return state[k] === 2;
    let b = st.blocked[k] === 1; const cx = ((k%GN)+.5)*CS, cy = (Math.floor(k/GN)+.5)*CS;
    if(!b) for(const e of enemies){
      const d = Math.hypot(cx-e.x, cy-e.y) - u.r - e.r;
      if(d < 0.02){ b = true; break; }
      if(mode === 'move' && d <= 1.0){ b = true; break; }
      if(mode === 'charge' && !(target instanceof Set ? target.has(e) : e === target) && d <= 1.0){ b = true; break; }
    }
    if(!b && mates.some(f => Math.hypot(cx-f.x, cy-f.y) - u.r - f.r < 0.02)) b = true;
    state[k] = b ? 2 : 1; return b;
  };
  const s = clamp(Math.floor(u.y/CS), 0, GN-1)*GN + clamp(Math.floor(u.x/CS), 0, GN-1);
  dist[s] = 0; const h = new Heap(); h.push(0, s);
  const DX = [1,-1,0,0,1,1,-1,-1], DY = [0,0,1,-1,1,-1,1,-1];
  while(h.size){
    const [d, k] = h.pop(); if(d > dist[k]) continue; if(d > budget) break;
    const i = k%GN, j = (k/GN)|0;
    for(let n = 0; n < 8; n++){
      const ni = i+DX[n], nj = j+DY[n]; if(ni < 0 || nj < 0 || ni >= GN || nj >= GN) continue;
      const nk = nj*GN+ni; if(blockedCell(nk) && nk !== s) continue;
      if(n >= 4 && (blockedCell(j*GN+ni) || blockedCell(nj*GN+i))) continue;
      const len = n < 4 ? CS : CS*1.4142, nd = d + len*Math.max(st.mul[k], st.mul[nk]);
      if(nd < dist[nk]){ dist[nk] = nd; prev[nk] = k; h.push(nd, nk); }
    }
  }
  return {dist, prev, st, s, blockedCell};
}
function cellOK(u, R, k, budget, mode){
  if(!(R.dist[k] <= budget) || R.blockedCell(k) && k !== R.s) return false;
  const cx = ((k%GN)+.5)*CS, cy = (Math.floor(k/GN)+.5)*CS;
  for(const f of friends(u)) if(Math.hypot(cx-f.x, cy-f.y) < u.r+f.r-0.05) return false;
  if(mode === 'retreat'){ for(const e of hostiles(u)) if(Math.hypot(cx-e.x, cy-e.y)-u.r-e.r <= 1.0) return false; }
  return true;
}
function pathTo(R, k){ const p = []; while(k >= 0){ p.push([((k%GN)+.5)*CS, (Math.floor(k/GN)+.5)*CS]); k = R.prev[k]; } return p.reverse(); }
// Sandstorm (Banner of Desert Wind) : -1'' de mouvement à moins de 12'' d'un porteur ennemi debout
const sandstorm = u => hostiles(u).some(e => !e.down && (e.items || []).includes('Banner of Desert Wind') && edge(u, e) <= 12) ? 1 : 0;
const unitMove = u => (u.tripped ? .5 : 1) * (u.slowDash ? 3 : u.standing ? Math.max(0, u.move - sandstorm(u))/2 : Math.max(0, u.move - sandstorm(u) + (u.windBonus || 0)));   // tripped : Tripwires / Saboteur (Alliance & Betrayal)
// Mouvement restant : un Déplacement (ou un Dash) peut être fractionné en plusieurs trajets tant qu'il reste du mouvement
const moveBudget = (u, mode) => { const left = mode === 'dash' ? u.dashLeft : mode === 'move' ? u.moveLeft : null; return left != null ? Math.min(left, unitMove(u)) : unitMove(u); };

// Déplacement affiché le long du vrai chemin (raccourci en segments droits là où rien ne bloque), figurine légèrement soulevée (u.hop),
// à 6″ par seconde (4x plus vite en mode rapide). Jadis tracé en ligne droite du départ à l'arrivée : la figurine traversait murs et
// bâtiments que le chemin contournait, et disparaissait dedans. Les règles (mines, détonations) restent vérifiées case par case.
function smoothPath(u, path){
  const st = typeof getStatic === 'function' ? getStatic(u.r, u.fly, u.negDiff) : null; if(!st || path.length < 3) return path;
  const s0 = Math.floor(path[0][1]/CS)*GN + Math.floor(path[0][0]/CS);
  const ok = (i, j) => { if(i < 0 || j < 0 || i >= GN || j >= GN) return false; const k = j*GN + i; return k === s0 || st.blocked[k] !== 1; };
  const clear = (a, b) => {   // toutes les cases touchées par le segment (parcours de grille exact ; au ras d'un coin, les deux voisines comptent)
    let i = Math.floor(a[0]/CS), j = Math.floor(a[1]/CS); const ie = Math.floor(b[0]/CS), je = Math.floor(b[1]/CS), dx = b[0] - a[0], dy = b[1] - a[1];
    const sx = Math.sign(dx), sy = Math.sign(dy), tdx = sx ? CS/Math.abs(dx) : Infinity, tdy = sy ? CS/Math.abs(dy) : Infinity;
    let tx = sx ? ((sx > 0 ? (i + 1)*CS : i*CS) - a[0])/dx : Infinity, ty = sy ? ((sy > 0 ? (j + 1)*CS : j*CS) - a[1])/dy : Infinity;
    for(let guard = 0; guard < 4*GN && (i !== ie || j !== je); guard++){
      if(Math.abs(tx - ty) < 1e-9){ if(!ok(i + sx, j) || !ok(i, j + sy)) return false; i += sx; j += sy; tx += tdx; ty += tdy; }
      else if(tx < ty){ i += sx; tx += tdx; } else { j += sy; ty += tdy; }
      if(!ok(i, j)) return false;
    }
    return true; };
  const out = [path[0]]; let i = 0;
  while(i < path.length - 1){ let j = i + 1; while(j + 1 < path.length && clear(path[i], path[j + 1])) j++; out.push(path[j]); i = j; }
  return out;
}
async function animatePath(u, path){
  if(path.length < 2) return;
  const n = path.length - 1, [ex, ey] = path[n];
  const cumOf = p => { const c = [0]; for(let i = 1; i < p.length; i++) c.push(c[i-1] + Math.hypot(p[i][0] - p[i-1][0], p[i][1] - p[i-1][1])); return c; };
  const cum = cumOf(path), total = cum[n] || 1e-6;   // chemin réel : sert au rythme des vérifications case par case
  const view = smoothPath(u, path), vc = cumOf(view), vlen = vc[vc.length - 1] || 1e-6;   // chemin affiché
  const dur = vlen/6*1000*(G.fast ? .22 : 1), hop = Math.min(0.6, 0.2 + vlen*0.03), t0 = performance.now();
  let seg = 1;
  // position recalculée à chaque image le long du chemin affiché ; penchée vers l'avant, redressée avant de toucher la table
  const at = t => { const d = vlen*Math.min(1, Math.max(0, t)); while(seg < view.length - 1 && vc[seg] < d) seg++;
    const a = view[seg-1], b = view[seg], L = vc[seg] - vc[seg-1] || 1e-6, k = (d - vc[seg-1])/L;
    u.x = a[0] + (b[0] - a[0])*k; u.y = a[1] + (b[1] - a[1])*k; u.hopDir = [(b[0] - a[0])/L, (b[1] - a[1])/L];
    u.hop = hop*Math.sin(Math.PI*t); u.lean = .2*Math.sin(Math.PI*Math.min(1, t*1.15)); };
  const frame = () => new Promise(r => { const id = setTimeout(r, 50); requestAnimationFrame(() => { clearTimeout(id); r(); }); });   // image suivante (repli si l'onglet est en arrière-plan)
  try{
    for(let i = 1; i <= n; i++){
      const ti = cum[i]/total, last = i === n;
      for(let f; (f = (performance.now() - t0)/dur) < ti; ){ at(f); await frame(); }
      u.x = path[i][0]; u.y = path[i][1];
      if(typeof breatheFlushDetonation==='function')await breatheFlushDetonation(); await trenchMineStep(u, last); if(typeof breatheMineStep==='function')await breatheMineStep(u, last); if(u.dead || u.down)return;
      if(last) break;
      at(ti);
    }
  } finally { delete u.hop; delete u.lean; delete u.hopDir; }
  u.x = ex; u.y = ey; if(typeof SFX !== 'undefined') SFX.base(typeof baseSurface === 'function' ? baseSurface(u) : 'mud');   // « toc » du socle reposé : bois, pierre ou boue
}

// ================= DÉS ET JETS =================
// keep : nombre de dés additionnés (2 ; true = 3 pour Deadly ; ou un nombre, ex. 4 pour un Bloodbath Deadly)
function roll2(net, keep = false){
  const k = keep === true ? 3 : (+keep || 2), cnt = k + Math.abs(net), dice = Array.from({length:cnt}, d6), sorted = [...dice].sort((a, b) => a-b);
  const kept = net >= 0 ? sorted.slice(-k) : sorted.slice(0, k);
  return {dice, kept, total:kept.reduce((s, v) => s+v, 0)};
}
function diceHTML(r){
  const kept = [...r.kept]; return r.dice.map(v => { const i = kept.indexOf(v); if(i >= 0){ kept.splice(i, 1); return `<span class="die k">${v}</span>`; } return `<span class="die">${v}</span>`; }).join('');
}
function log(html, cls = ''){ if(G){G.logEntries=G.logEntries||[];G.logEntries.unshift({html:String(html),cls:String(cls)});if(G.logEntries.length>120)G.logEntries.pop();} const el = $('#log'); const d = document.createElement('div'); d.className = cls; d.innerHTML = html; el.prepend(d); while(el.children.length > 120) el.lastChild.remove(); }
// Résumé des jets d'une attaque affiché sous la figurine ciblée (toucher puis blessure), quelques secondes
const diceTxt = r => { const kept = [...r.kept]; return r.dice.map(v => { const i = kept.indexOf(v); if(i >= 0){ kept.splice(i, 1); return '[' + v + ']'; } return String(v); }).join(' '); };
function rollTag(t, txt, cls, reset){
  const now = Date.now(); const tags = (G.rollTags = (G.rollTags || []).filter(x => now - x.t0 < 7000));
  let tag = tags.find(x => x.uid === t.id); if(!tag){ tag = {uid:t.id, lines:[], t0:now}; tags.push(tag); }
  if(reset) tag.lines = []; tag.t0 = now; tag.lines.push({txt, cls}); if(tag.lines.length > 4) tag.lines.shift(); tag.rev = (tag.rev || 0) + 1;
}
function fx(x, y, text, col = '#fff', o = {}){ G.fx.push(Object.assign({x, y, text, col, t:0}, o)); }
function timedFx(kind, x, y, o = {}, duration = 900){ G.fx.push(Object.assign({kind, x, y, t:0, started:Date.now(), duration}, o)); }
function abilityFx(kind, source, target = source, extra = {}){
  if(!source || !target) return;
  timedFx('ability', source.x, source.y, {ability:kind, tx:target.x, ty:target.y, tr:target.r || 0, uid:target.id, ...extra}, extra.duration || 1100);
}
function slashFx(att, tgt){ (G.slashes = G.slashes || []).push({x:tgt.x, y:tgt.y, r:tgt.r, ang:Math.atan2(tgt.y - att.y, tgt.x - att.x), t:0}); }
// Dés 3D (cubes CSS) : chaque dé roule puis s'immobilise sur sa face ; les dés retenus sont clairs, les autres sombres
const PIPS = {1:[4], 2:[0,8], 3:[0,4,8], 4:[0,2,6,8], 5:[0,2,4,6,8], 6:[0,2,3,5,6,8]};
const DIE_ROT = {1:[0,0], 2:[-90,0], 3:[0,-90], 4:[0,90], 5:[90,0], 6:[0,180]};   // rotation du cube qui amène la face v devant
const DIE_FACES = [[1,'rotateY(0deg)'], [6,'rotateY(180deg)'], [3,'rotateY(90deg)'], [4,'rotateY(-90deg)'], [2,'rotateX(90deg)'], [5,'rotateX(-90deg)']];
function dice3dHTML(r){
  const kept = [...r.kept];
  return '<div class="dice3d">' + r.dice.map((v, n) => {
    const i = kept.indexOf(v), k = i >= 0; if(k) kept.splice(i, 1);
    const [rx, ry] = DIE_ROT[v] || [0, 0];
    const faces = DIE_FACES.map(([f, tr]) => '<i style="transform:' + tr + ' translateZ(var(--hd))">' + Array.from({length:9}, (_, c) => '<b' + (PIPS[f].includes(c) ? ' class="p"' : '') + '></b>').join('') + '</i>').join('');
    const sx = (Math.random() < .5 ? -1 : 1) * (360 + Math.floor(Math.random() * 2) * 360), sy = (Math.random() < .5 ? -1 : 1) * (360 + Math.floor(Math.random() * 2) * 360);
    return '<span class="die3 ' + (k ? 'k' : '') + '" style="--rx:' + rx + 'deg;--ry:' + ry + 'deg;--sx:' + sx + 'deg;--sy:' + sy + 'deg;animation-delay:' + (n * 70) + 'ms"><span class="cube" style="animation-delay:' + (n * 70) + 'ms">' + faces + '</span></span>';
  }).join('') + '</div>';
}
function showDice(label, r, outcome, cls, detail = {}){
  const el = $('#dice');
  el.querySelector('.dice-empty')?.remove();
  const card = document.createElement('article'); card.className = 'dice-entry';
  const participant = u => u ? `${esc(u.name)} <small>(${esc((SETUP[u.side] || {}).name || '')})</small>` : '';
  const modifier = detail.modifier || 0, total = detail.total ?? (r.total + modifier);
  card.innerHTML = `<div class="dice-context"><h4>${esc(label)}</h4>${detail.actor ? `<div class="dice-participants"><b>${participant(detail.actor)}</b>${detail.target ? ` → <b>${participant(detail.target)}</b>` : ''}</div>` : ''}<div class="dice-effect">${esc(detail.effect || '')}</div></div>
    <div class="dice-resolution"><div class="dl">${r.dice.length ? `${r.dice.length}D${detail.sides || 6} · ${r.kept.length} dés retenus` : 'Sans jet'}${detail.net != null ? ` · net ${esc(modStr(detail.net))} (${detail.net >= 0 ? 'meilleurs' : 'plus faibles'})` : ''}</div>
    <div class="dice-results" aria-label="Tous les dés lancés">${diceHTML(r)}</div><div class="dtot">${detail.calculation ? esc(detail.calculation) : `${r.total}${modifier ? ` ${modifier > 0 ? '+' : '−'} ${Math.abs(modifier)}` : ''} = <b>${total}</b>${detail.threshold ? ` <small>/ ${detail.threshold} requis</small>` : ''}`}</div>
    <div class="dout ${cls||''}">${esc(outcome)}</div></div>
    <div class="dice-modifiers">${detail.notes?.length ? `<ul class="dice-mods">${detail.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : '<span class="dl">Aucun modificateur</span>'}</div>`;
  el.prepend(card); el.scrollTop = 0;
  while(el.children.length > 30) el.lastChild.remove();
  if(typeof SFX !== 'undefined' && SFX.dice) SFX.dice();
  if(typeof DiceTray !== 'undefined' && !detail.noTray) DiceTray.roll(label, r, outcome, cls, detail);   // dés qui roulent dans la piste en bas à droite
  return card;
}

// Bannière « l'IA agit » : qui fait quoi, et sur qui (ex. « Praetor lance Light of Samael sur Trench Cleric »)
// Une seule annonce par intention : le jet qui suit (même figurine, peu après) ne la répète pas.
let aiBannerTimer = null;
async function aiAnnounce(u, verb, what = '', t = null){
  if(!G || !u || !isAI(u.side) || G.phase === 'deploy' || G.phase === 'terrain') return;
  const now = Date.now(), last = G.aiAnnounced;
  if(last && last.uid === u.id && now - last.t < 2500) return;
  G.aiAnnounced = {uid:u.id, t:now};
  let el = document.getElementById('aiBanner');
  if(!el){ el = document.createElement('div'); el.id = 'aiBanner'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); document.body.appendChild(el); }
  const tgt = t && t !== u && t.name ? ` <span class="aib-on">sur</span> <b style="color:${t.side != null ? HUD_COL[t.side] : 'inherit'}">${esc(t.name)}</b>` : '';
  el.style.setProperty('--oc', HUD_COL[u.side]);
  el.innerHTML = `<small>${esc(SETUP[u.side].name)}</small><div><b style="color:${HUD_COL[u.side]}">${esc(u.name)}</b> ${esc(verb)}${what ? ` <em>${esc(what)}</em>` : ''}${tgt}</div>`;
  el.classList.remove('hidden', 'show'); void el.offsetWidth; el.classList.add('show');
  clearTimeout(aiBannerTimer); aiBannerTimer = setTimeout(() => el.classList.remove('show'), G.fast ? 1200 : 2600);
  if(!G.fast) await sleep(550);   // le temps de lire avant que les dés ne roulent
}
const AI_GENERIC_ROLL = /^(Attaque|Dash|Terrain dangereux|Piller|Détruire|Jet de réussite|Unlock Wagon)/;

function ask(title, buttons, sub = ''){
  return new Promise(res => {
    const m = $('#modal'); m.classList.remove('hidden');
    m.innerHTML = `<div class="box ask" role="dialog" aria-modal="true"><h3>${title}</h3>${sub ? `<p>${sub}</p>` : ''}<div class="btns">${buttons.map((b, i) => `<button data-i="${i}">${String(b.label).replace(/\s*\((\d+)\)$/, ' <span class="acost">$1</span>')}</button>`).join('')}</div></div>`;
    m.querySelectorAll('button').forEach(btn => btn.onclick = () => { m.classList.add('hidden'); res(buttons[+btn.dataset.i].value); });
  });
}
const spendButtons = n => Array.from({length:n+1}, (_, i) => ({label:String(i), value:i}));
// Explicit decision owner, also usable by the standalone local test pages.
function askFor(side,title,buttons,sub=''){
  return typeof onlineActive==='function'&&onlineActive()?onlineAsk(side,title,buttons,sub):ask(title,buttons,sub);
}

// Malus permanents d'un jet de réussite pour ce modèle (à terre, chants impies…). v1.1 : une bande Ébranlée n'a pas de malus, elle refait seulement un test de moral au tour suivant.
// Mounting Madness : +4'' à la portée des Unholy Hymns d'un Drowned Chorister à 8'' d'un autre Drowned Chorister / Leviathal Chorus ami
const hymnRange = e => 8 + (e.def.n === 'Drowned Chorister' && alive(e.side).some(f => f !== e && /^(Drowned Chorister|Leviathal Chorus Chorister)$/.test(f.def.n) && edge(e, f) <= 8) ? 4 : 0);
function rollPenalties(u){
  let v = 0, risky = false; const notes = [];
  if(u.down){ v -= 1; notes.push('à terre -1D'); }
  if(hostiles(u).some(e => e.abil.has('hymns') && !e.down && edge(u, e) <= hymnRange(e))){ v -= 1; notes.push('Unholy Hymns -1D'); }
  if(hostiles(u).some(e => e.abil.has('dread') && !e.down && edge(u, e) <= 8)){ risky = true; notes.push('Dread Harmony → jet risqué'); }
  if(typeof itemsRisky === 'function' && itemsRisky(u)){ risky = true; notes.push('Lanx Ciborum → jet risqué'); }
  return {v, risky, notes};
}
// Jet de réussite. opts: mod, risky, attack, opp(unité adverse : dépense de sang), label, noBless
async function successRoll(u, o = {}){
  let mod = (o.mod || 0), notes = o.notes ? [...o.notes] : [`Profil / action : ${modStr(o.mod || 0)}`];
  const pen = rollPenalties(u); mod += pen.v; notes.push(...pen.notes);
  if(u.autoSuccess){ u.autoSuccess = false; log(`${ulabel(u)} ${o.label || 'jet'} : <b class="success">réussite automatique</b> (Charm of Acedia)`); return 'success'; }
  if(typeof courtPreRoll === 'function'){ const cr = await courtPreRoll(u, o); mod += cr.mod; notes.push(...cr.notes); if(cr.risky) o = Object.assign({}, o, {risky:true}); }
  if(typeof pilPreRoll === 'function'){ const pr = pilPreRoll(u); if(pr.risky) o = Object.assign({}, o, {risky:true}); notes.push(...pr.notes); }
  if(betrayalActive()){ const br = await btLuck(u, o); mod += br.mod; notes.push(...br.notes); }   // Sure Thing / Good Luck / Bad Luck
  let risky = !!o.risky || pen.risky;
  const crucifixProtects = risky && noRiskyEnd(u);
  if(crucifixProtects){ risky = false; notes.push('Crucifix : jet non risqué'); }
  // sang : à chaque jet de réussite, l'adversaire du modèle peut dépenser autant de ses marqueurs qu'il veut (-1D chacun, v1.1)
  const spendable = (o.melee && G.hunger && G.hunger[u.side] === 'ruinous' && (u.inf || 0) >= 2) ? u.blood : bTot(u);   // Ruinous Masticating : infections non dépensables
  if(spendable > 0 && !o.noBlood){
    let n = 0; const oppSide = o.opp ? o.opp.side : rivalOf(u.side);
    if(isAI(oppSide)) n = o.attack ? (spendable >= 4 ? 1 : 0) : ((risky && spendable >= 3) ? 1 : 0);   // l'IA garde son sang pour les blessures et le Bloodbath
    else n = await askFor(oppSide,`Dépenser du sang de ${esc(u.name)} ?`, spendButtons(Math.min(spendable, (typeof hasP === 'function' && hasP(u, 'Morphean Mind')) ? 1 : 6)), `${o.opp ? `<b>${esc(u.name)} → ${esc(o.opp.name)}</b> — ${esc(o.label || 'Attaque')}<br>` : ''}${esc(u.name)} porte ${u.blood} marqueur(s) de sang${u.inf ? ' et ' + u.inf + ' d\'infection' : ''} : chacun dépensé donne -1D à son jet.`);
    if(n){ bPay(u, n); mod -= n; notes.push(`sang -${n}D`); }
  }
  if(u.bless > 0){
    let n = 0;
    if(isAI(u.side)) n = o.attack ? 1 : 0;
    else n = await askFor(u.side,`Dépenser des bénédictions ?`, spendButtons(u.bless), `${u.name} : chaque bénédiction dépensée donne +1D à ce jet (${o.label || 'jet de réussite'}).`);
    if(n){ u.bless -= n; mod += n; notes.push(`bénédiction +${n}D`); }
  }
  if(o.label && !AI_GENERIC_ROLL.test(o.label)) await aiAnnounce(u, 'utilise', o.label, o.opp);
  let r = roll2(mod); G.lastRoll = r.total;
  if(betrayalActive()) btNatural(u, r);   // 2 ou 12 avant relance : une carte de trahison
  const holder = alive(u.side).find(f => f.silver > 0);   // porteur de la Piece of Silver : la réserve de 3 dés sert à toute la bande tant qu'il est en jeu
  if(holder && r.total < 7){   // Piece of Silver : Luck of the Devil (un dé devient un 6)
    const use = isAI(u.side) ? true : await askFor(u.side,'Piece of Silver', [{label:`Utiliser un dé de chance (${holder.silver} restant${holder.silver > 1 ? 's' : ''})`, value:1}, {label:'Non', value:0}], 'Luck of the Devil : un des dés du jet est remplacé par un 6.');
    if(use){ const lo = Math.min(...r.kept), ki = r.kept.indexOf(lo); r.kept[ki] = 6; const di = r.dice.indexOf(lo); if(di >= 0) r.dice[di] = 6; r.total = r.kept.reduce((a, b) => a + b, 0); G.lastRoll = r.total; holder.silver--; notes.push('Piece of Silver : un dé remplacé par un 6'); log(`<small>Piece of Silver : un dé devient un 6 (${holder.silver} restant${holder.silver > 1 ? 's' : ''}).</small>`); }
  }
  const criticalThreshold=typeof prideCriticalThreshold==='function'?prideCriticalThreshold(u,o):12;
  let res = r.total >= criticalThreshold ? 'crit' : r.total >= 7 ? 'success' : 'fail', fell = false;
  let trayShown = false;   // la piste a déjà roulé ces dés (carte « avant relance ») : ne pas les relancer à l'identique
  if(res === 'fail' && typeof pilReroll === 'function' && hasAb(u, 'Eye of God') && !o.noReroll){ const initialCard = showDice(`${u.name} — ${o.label || 'Jet de réussite'} [${modStr(mod)}]`, r, 'Échec — avant relance éventuelle', 'fail', {actor:u, target:o.opp, notes, net:mod, threshold:7}); const rr = await pilReroll(u, mod, o, r, res); if(rr){ notes.push('Relance de pèlerin'); r = rr.r; res = rr.res; G.lastRoll = r.total; fell = !!rr.fell; } else { initialCard?.remove(); trayShown = true; } }
  if(res==='success' && r.total>=criticalThreshold)res='crit';
  if(criticalThreshold !== 12) notes.push(`Seuil critique : ${criticalThreshold}+`);
  const txt = res === 'crit' ? 'RÉUSSITE CRITIQUE' : res === 'success' ? 'Réussite' : 'Échec';
  showDice(`${u.name} — ${o.label || 'Jet de réussite'}${risky ? ' (risqué)' : ''} [${modStr(mod)}]`, r, txt, res, {actor:u, target:o.opp, notes, net:mod, threshold:7, noTray:trayShown, effect:o.attack ? (res === 'fail' ? 'Attaque ratée' : `Touche${res === 'crit' ? ' critique' : ''} : résolution de la blessure`) : (risky && res === 'fail' && o.endOnFail !== false && !o.noEnd ? 'Échec risqué : fin d’activation (sauf protection).' : txt)});
  G.lastRollInfo = {r, res, txt, mod};
  log(`${ulabel(u)} ${o.label || 'jet'} ${modStr(mod)}${notes.length ? ' ('+notes.join(', ')+')' : ''} : ${diceHTML(r)} = ${r.total} → <b class="${res}">${res === 'fail' ? '✘' : '✔'} ${txt}</b>`);
  if(crucifixProtects && res === 'fail') G.fx.push({kind:'crucifix', x:u.x, y:u.y-u.r-1.2, t:0, started:Date.now(), duration:1500});
  if(fell && G.act){ endAct(); return res; }
  if(risky && res === 'fail' && o.endOnFail !== false && G.act && !o.noEnd){ if(typeof pilTalisman === 'function' && await pilTalisman(u)) return res; log(`<i>Jet risqué raté : l'activation de ${u.name} prend fin.</i>`); endAct(); }
  return res;
}
const noRiskyEnd = u => (u.items || []).some(i => /Pontiff[\s'’]*s Crucifix/i.test(i));
// Bénédictions : 6 au maximum par modèle (v1.1). Retourne le nombre réellement gagné.
function gainBless(u, n = 1){ const b = u.bless || 0; u.bless = Math.min(6, b + n); return u.bless - b; }
const bTot = u => u.blood + (u.inf || 0);   // marqueurs de sang + d'infection (utilisables de la même façon)
function bPay(u, n){ const a = Math.min(u.blood, n); u.blood -= a; u.inf = (u.inf || 0) - (n - a); }
function endAct(){ if(G.act && !G.act.done){ G.act.done = true; if(G.act.resolve) G.act.resolve(); } }

// Place des marqueurs de sang sur t (règles du Court : Mortal Suffering, Perversion of God's Laws…). Retourne le nombre réellement placé.
async function giveBlood(src, t, n = 1){
  if(t.noBlood && !G.infPlace) return 0;   // Berserker
  if(typeof courtBloodIntercept === 'function' && src) n = await courtBloodIntercept(src, t, n);
  if(typeof pilBlood === 'function') n = await pilBlood(src, t, n);
  if(!G.infPlace && G.attackContext && G.attackContext.deadlyLight && G.attackContext.attacker === src) n *= 2;
  if(G.infPlace){ const b = t.inf || 0; t.inf = Math.min(6, b + n); const pl = t.inf - b; if(pl > 0){ fx(t.x, t.y, '+🦠', '#9c4'); if(typeof claimOnBlood==='function') claimOnBlood(src, t, b, t.inf); } return pl; }   // Bloodletting : 6e marqueur de sang OU d'infection
  const b = t.blood; t.blood = Math.min(6, t.blood + n); const placed = t.blood - b; if(placed > 0) fx(t.x, t.y, '+🩸', '#e55');
  if(placed>0 && typeof claimOnBlood==='function')claimOnBlood(src,t,b,t.blood);
  return placed;
}
// ================= BLESSURES =================
function injuryTable(t){ return t <= 1 ? 'none' : t <= 6 ? 'minor' : t <= 8 ? 'down' : 'ooa'; }
async function injuryRoll(att, t, w, o = {}){
  const game=G, previousAttack=game.attackContext;
  if(['r','g','m'].includes(w.t) || o.attack)game.attackContext={attacker:att};
  try {
    let injD = (w.injD || 0), notes = [];
    if(betrayalActive() && await btMalediction(att, t)){ injD += 2; notes.push('Malediction +2'); }
    if(o.crit){ const a = (w.kw.includes('critical') || (o.melee && att.critMelee)) ? 2 : 1; injD += a; notes.push(`critique +${a}`); }
    if(o.melee && t.down){ injD += 1; notes.push('cible à terre +1'); }
    if(o.extraInj){ injD += o.extraInj; notes.push(`Capacité / sacrement : ${modStr(o.extraInj)} de blessure`); }
    if(w.injD) notes.push(`arme ${w.injD > 0 ? '+' : ''}${w.injD}`);
    if(typeof hasAb === 'function' && hasAb(t, 'Undead Fortitude') && !t.noUF && !w.kw.includes('fire')){ injD -= 1; notes.push('Undead Fortitude -1'); }
    if(t.amalgam){ injD -= 2; notes.push('Corpulent -2'); }
    if(w.n === 'Holy Grenade' && (t.kw.has('blackGrail') || t.kw.has('demonic'))){ injD += 1; notes.push('Spirit of Vengeance +1'); }
    if(t.galero && w.blast){ injD -= 1; notes.push('Trenchant Galero -1'); }
    if(t.galero && w.kw.includes('shrapnel') && typeof gainBless === 'function'){ gainBless(t, 1); notes.push('Trenchant Galero : +1 bénédiction'); }
    if(att && att.whipSoft && att.side === t.side){ injD -= 1; notes.push('Whip of God -1'); }
    if(t.holySmoke){ injD -= 1; notes.push('Holy Smoke -1'); }
    if(t.abil.has('levitate') && w.kw.includes('gas')){ injD -= 1; notes.push('Abiotic Life -1'); }
    if(typeof hasP === 'function'){
      if(hasP(t, 'Lesser Mark of Cain')){ injD -= 1; notes.push('Mark of Cain -1'); }
      if(o.melee && hasP(att, 'Infernal Challenge') && t.kw.has('tough')){ injD += 1; notes.push('Infernal Challenge +1'); }
    }
    if(w.t === 'r' && !o.melee && att !== t && w.range){
      const long = edge(att, t) > w.range/2;
      if(long && w.kw.includes('shotgun') && !w.kw.includes('ignoreLong')){ injD -= 1; notes.push('Shotgun longue portée -1'); }
      if(!long && w.tungsten){ injD += 1; notes.push('Tungsten Shot +1 (courte portée)'); }
    }
    // armure
    let am = 0;
    const critPierce = o.crit && w.critIgnoreArmour;   // Bull's Eye (Sniper Rifle), Liquid Fire (Incendiary, Molotov) : un critique ignore l'armure
    if(critPierce) notes.push(`${w.critIgnoreArmour} : critique, armure ignorée`);
    const ignore = w.kw.includes('ignoreArmour') || (w.kw.includes('despatch') && t.down) || critPierce;
    if(ignore && t.impervious){ am = t.impervious; notes.push(`Impervious : ${t.impervious} conservé`); }   // IMPERVIOUS : ce malus n'est pas annulé par Ignore Armour
    if(!ignore){ am = armTotal(t); if(w.kw.includes('armourPiercing') || (att.apBullets && w.t === 'r')) am = Math.min(0, am+1); }   // Armour Piercing réduit le malus d'armure total de 1
    let injM = (w.injM || 0) + am;
    notes.push(ignore ? 'Armure ignorée' + (t.impervious ? ' (sauf Impervious)' : '') : `Armure${w.kw.includes('armourPiercing') || (att.apBullets && w.t === 'r') ? ' (pénétration comprise)' : ''} : ${am}`);
    if(w.injM) notes.push(`Arme : ${w.injM > 0 ? '+' : ''}${w.injM} au total`);
    if(w.kw.includes('deadly')) notes.push('Deadly : conserve 3 dés');
    if(w.n === 'Desidian Matchlock' && t.acted){ injM += 1; notes.push('Half-Cocked +1'); }
    if(w.n === 'Herodic Hammer' && o.melee && (t.cost || 0) < (att.cost || 0)){ injD += 1; notes.push('Beneath Me +1D'); }
    if(o.sawWire && (t.kw.has('elite') || t.r >= att.r)){ injD += 2; notes.push('De-Coronate +2D'); }
    if(o.melee && att.beastInj){ injD += 1; notes.push('Spirit of the Beast +1'); att.beastInj = false; }
    if(o.melee && att.devotees){ injM += att.devotees; notes.push(`Grail Devotee +${att.devotees}`); }
    if(w.ambush && !t.acted){ injM += 2; notes.push('Ambush +2'); }
    if(typeof courtPreInjury === 'function'){ const cm = await courtPreInjury(t); injM += cm; if(cm) notes.push(`Protection goétique : ${cm > 0 ? '+' : ''}${cm} au total`); }
    if(typeof pilInjD === 'function') injD += pilInjD(att, t, w, o, notes);
    if(typeof exInjD === 'function') injD += exInjD(att, t, w, o, notes);
    // sang dépensé par l'attaquant
    let bloodbath = false, spent = 0;
    const bbCost = Math.max(2, (o.bbCost || (t.down ? 3 : 6)) - (att && att.almoner ? 1 : 0) - (t.pills ? 1 : 0));   // Martyrdom Pills : Risky Dose   // Plague Almoner : Bloodbath moins cher de 1 ; jamais moins de 2 (v1.1)
    const bbDice = w.kw.includes('deadly') ? 4 : 3;   // Bloodbath : 3D6 additionnés, 4D6 avec Deadly
    if(bTot(t) > 0 && !o.noBlood){   // noBlood : blessure sans attaquant (terrain dangereux)
      if(isAI(att.side)){
        if(bTot(t) >= bbCost) bloodbath = true; else spent = Math.min(bTot(t), bTot(t) >= 2 ? 3 : 0);
        if(bloodbath) spent = bbCost;
      } else {
        const btn = spendButtons(Math.min(bTot(t), 6)).slice(0, Math.min(bTot(t), 6)+1);
        if(bTot(t) >= bbCost) btn.push({label:`Bloodbath (-${bbCost} sang, ${bbDice}D6 additionnés)`, value:-1});
        const n = await askFor(att.side,`Blessure sur ${esc(t.name)}`, btn, `<b>${esc(att.name)} → ${esc(t.name)}</b> — ${esc(w.n)}<br>Dépenser des marqueurs de sang de la cible : +1 dé de blessure chacun. Blessure ${w.n}, modif. ${injM}.`);
        if(n === -1){ bloodbath = true; spent = bbCost; } else spent = n;
      }
      bPay(t, spent); if(spent && !bloodbath) { injD += spent; notes.push(`sang +${spent}`); }
    }
    if(t.bless > 0){
      let n = 0;
      if(isAI(t.side)) n = Math.min(t.bless, 2);
      else n = await askFor(t.side,`Protéger ${t.name} ?`, spendButtons(t.bless), `Chaque bénédiction dépensée donne -1 dé de blessure.`);
      if(n){ t.bless -= n; injD -= n; notes.push(`bénédiction -${n}`); }
    }
    if(injM < -3){ notes.push(`Plafond : modificateur total ${injM} ramené à −3`); injM = -3; }   // v1.1 : le malus total, après tous les +/-, ne dépasse pas -3
    let r;
    if(bloodbath){ r = roll2(injD, bbDice); notes.push(`BLOODBATH : ${spent} marqueurs dépensés, somme de ${bbDice}D6${injD ? ` (${modStr(injD)} dé${Math.abs(injD) > 1 ? 's' : ''} de blessure)` : ''}, modificateurs appliqués`); }
    else if(w.torture){ const cnt = 1 + Math.abs(injD), dice = Array.from({length:cnt}, d6), sd = [...dice].sort((a, b) => a - b), kp = injD >= 0 ? sd.slice(-1) : sd.slice(0, 1); r = {dice, kept:kp, total:kp[0]}; notes.push('1D6 (Torture Instrument)'); }
    else r = roll2(injD, w.kw.includes('deadly'));
    const total = r.total + injM;
    let out = injuryTable(total);
    if(o.minorNone && out === 'minor'){ out = 'none'; notes.push('Naamahrite : Touche légère → sans effet'); }
    const _raw = out;
    if(typeof courtPostInjury === 'function') out = await courtPostInjury(t, out);
    if(typeof pilPostInjury === 'function') out = await pilPostInjury(t, out);
    if(typeof exPostInjury === 'function') out = exPostInjury(t, out);
    if(out !== _raw) notes.push(`Protection : ${_raw} → ${out}`);
    const injuryCard = showDice(`Blessure — ${w.n}`, r, {none:'Sans effet', minor:'Touche légère', down:'À TERRE', ooa:'HORS DE COMBAT', minorDown:'Touche légère et à terre'}[out] || out, out, {actor:att, target:t, notes, net:injD, modifier:injM, total, effect:'Résolution des effets…'});
    if(!G.fast) await sleep(1000);   // les dés de blessure roulent avant que le résultat ne s'applique
    log(`↳ Blessure ${ulabel(t)}${bloodbath ? ' (Bloodbath)' : ''} : ${diceHTML(r)} ${injM ? (injM > 0 ? '+' : '')+injM : ''} = <b>${total}</b> → <b class="${out}">${out === 'none' ? '✘' : '✔'} ${{none:'Sans effet', minor:'Touche légère', down:'À terre', ooa:'Hors de combat'}[out]}</b>${notes.length ? ' <small>('+notes.join(', ')+')</small>' : ''}`);
    if((out === 'minor' || out === 'down') && typeof SFX !== 'undefined' && Math.random() < (out === 'down' ? 0.85 : 0.5)) setTimeout(() => SFX.pain(voiceOf(t)), 140);   // cri de blessure
    if(o.melee && typeof SFX !== 'undefined'){ if(out === 'none') SFX.clang(); else SFX.flesh(t.kw.has('demonic') || !!(att && att.kw && att.kw.has('demonic'))); }   // acier contre acier / lame dans la chair
    rollTag(t, `🩸 ${bloodbath ? 'Bloodbath' : 'Blessure'} ${diceTxt(r)}${!injM ? '' : (injM > 0 ? ' +' : ' ') + injM} = ${total} → ${{none:'Sans effet', minor:'Touche légère', down:'À terre', ooa:'Hors de combat'}[out]}`, out);
    { const lab = {none:['Sans effet', '#bbb'], minor:['Touche légère', '#ffd24a'], down:['À TERRE', '#ff9a3c'], ooa:['HORS DE COMBAT', '#ff4a4a']}[out]; if(out !== 'ooa') fx(t.x, t.y - t.r - 1.1, `${total} · ${lab[0]}`, lab[1], {dy:-1.3, spd:0.006}); }
    const b0 = bTot(t),bloodBefore=t.blood, wasDead=t.dead, wasDown=t.down, toughBefore=t.toughUsed;
    G.infPlace = !!(w.kw.includes('infection') || (o.melee && att.infMelee));
    try { await applyInjury(t, out, att); } finally { G.infPlace = false; }
    if(typeof itemsAfterWeaponInjury === 'function') await itemsAfterWeaponInjury(att, t, w);
    let placed = Math.max(0, bTot(t) - b0);
    if(w.torture && placed > 0 && !t.dead){ placed += await giveBlood(att, t, placed); }
    if(!wasDead && t.dead && att.side !== t.side && o.melee && att.def.n === 'Anointed Heretic Raiders' && /leviathanshoal/.test(SETUP[att.side].fid) && !(G.chosenSons && G.chosenSons[att.side])){ (G.chosenSons = G.chosenSons || {})[att.side] = true; att.kw.add('tough'); log(`<b>Chosen Sons :</b> ${ulabel(att)} gagne le mot-clé Tough pour le reste de la partie.`); }
    if(!wasDead && t.dead && att.side !== t.side){ noteKill(att, t, w, o); if(betrayalActive()) await btRevenge(att, t, w); if(typeof courtOnKill === 'function') courtOnKill(att, t); }
    if(typeof pilAfterInjury === 'function') await pilAfterInjury(att, t, placed, out, w, o);
    if(typeof exAfterInjury === 'function') await exAfterInjury(att, t, placed, out, w, o);
    // Feu / Gaz / Éclats : +1 marqueur de sang même sans effet
    if(!t.dead){
      for(const k of ['fire','gas','shrapnel']){
        if(w.kw.includes(k) && (!t.neg.has(k) || (k === 'fire' && att.alchFire && w.t === 'r'))){ await giveBlood(att, t, 1); log(`<small>${k === 'fire' ? 'Feu' : k === 'gas' ? 'Gaz' : 'Éclats'} : +1 marqueur de sang sur ${t.name}</small>`); break; }
      }
    }
    if(typeof courtAfterBlood==='function')await courtAfterBlood(att,t,Math.max(0,bTot(t)-b0),out,w,{...o,bloodPlaced:Math.max(0,t.blood-bloodBefore)});
    const effects = [];
    const bloodDelta = t.blood - bloodBefore, infDelta = bTot(t) - t.blood - (b0 - bloodBefore);
    if(bloodDelta) effects.push(`${bloodDelta > 0 ? '+' : ''}${bloodDelta} marqueur(s) de sang`);
    if(infDelta) effects.push(`${infDelta > 0 ? '+' : ''}${infDelta} marqueur(s) d’infection`);
    if(t.dead && !wasDead) effects.push('Hors de combat');
    else if(t.down && !wasDown) effects.push('Mis à terre');
    else if(t.down) effects.push('Reste à terre');
    if(t.toughUsed && !toughBefore) effects.push('Tough : hors de combat remplacé par à terre');
    if(!t.down && out === 'down') effects.push('Protection : reste debout');
    if(injuryCard) injuryCard.querySelector('.dice-effect').textContent = effects.join(' · ') || 'Aucun changement d’état';
    return out;
  } finally {game.attackContext=previousAttack;if(typeof breatheFlushDetonation==='function')await breatheFlushDetonation();}
}
async function applyInjury(t, out, att){
  if(lootersActive()&&(out==='down'||out==='ooa'||out==='minorDown'))lootersDropCarrier(t);
  if((out === 'down' || out === 'ooa' || out === 'minorDown') && t.carry && typeof trainDrop === 'function') trainDrop(t);   // Armoured Train : le porteur lâche sa caisse
  if(out === 'ooa' && G.judgeDown){ out = 'down'; log(`<small>Divine Judgement : le Hors de combat de ${t.name} devient À terre.</small>`); }
  if(out === 'minor'){ await giveBlood(att, t, 1); }
  else if(out === 'down' || (out === 'ooa' && t.kw.has('tough') && !t.toughUsed)){
    if(out === 'ooa'){ t.toughUsed = true; log(`<small>${t.name} est Tough : le premier Hors de combat devient À terre.</small>`); }
    const wasDown = t.down; await giveBlood(att, t, wasDown ? 2 : 1);
    if(!wasDown && typeof courtOnDown === 'function' && await courtOnDown(t)){ log(`<small>${t.name} reste debout (Too Proud to Fall).</small>`); }
    else { t.down = true; t.fort = false; fx(t.x, t.y, 'À terre', '#fa4'); if(G.act && G.act.set.includes(t)) endAct(); }
  } else if(out === 'ooa'){
    if(typeof SFX !== 'undefined'){ const dm = t.kw.has('demonic'); setTimeout(() => SFX.ooa(dm, voiceOf(t)), 220); }
    if(typeof itemsOnDeath === 'function') await itemsOnDeath(t);
    if(typeof burstModel3d==='function')burstModel3d(t);
    t.dead = true; timedFx('deathBurst',t.x,t.y,{r:t.r},G.fast?450:850); if(typeof wretchedOOA === 'function') wretchedOOA(t); fx(t.x, t.y, '☠ HORS DE COMBAT', '#f44'); log(`<b class="ooa">☠ ${t.name} est hors de combat !</b>`);
    if(G.act && G.act.set.includes(t)) endAct();
    // Absorb (Amalgam) : -1 sang quand un modèle à 1″ est mis Hors de combat ; TOUGH rechargé si la victime avait un socle de 40 mm ou plus
    for(const a of alive().filter(a => a.amalgam && a !== t && edge(a, t) <= 1)){ if(a.blood > 0){ a.blood--; log(`<small>Absorb : ${a.name} retire 1 marqueur de sang.</small>`); } if(t.r * 2 * 25.4 >= 39.5 && a.toughUsed){ a.toughUsed = false; log(`<small>Absorb : ${a.name} pourra de nouveau utiliser TOUGH.</small>`); } }
    await sleep(G.fast ? 0 : 150);
  }
}

// ================= ATTAQUES =================
function attackMods(att, tgt, w, melee, o = {}){
  const m = []; let v = 0;
  const add = (n, s) => { v += n; m.push(`${s} ${n > 0 ? '+' : ''}${n}D`); };
  if(w.dice && !(w.unwieldy && o.offhand)) add(w.dice, 'arme'); else if(w.dice) m.push('Unwieldy : bonus de l\'arme perdu en main faible');
  if(!melee && w.n==='Lightbringer Rifle' && !tgt.down && typeof prideHeight==='function' && prideHeight(tgt)-prideHeight(att)>=2)add(3,'Pride Comes Before the Fall');
  if(betrayalActive() && tgt.btRevenge && tgt.btRevenge[att.side] === G.turn) add(2, 'Revenge');
  if(tgt.mirage) add(-1, 'Mirage of Time');
  if(tgt.gloriousLight) add(-1, 'Glorious Light');
  if(att.queenBones || alive(att.side).some(f => f.queenBones && edge(f, att) <= 1)){ if((tgt.cost || 0) >= weregild()) add(1, 'Queen’s Bones'); }
  if(!melee){
    if(alive(tgt.side).some(f => f.tawdry && (f === tgt || edge(f, tgt) <= 3))) add(-1, 'Tawdry Finery');
    if(G.smoke && segRect(att.x, att.y, tgt.x, tgt.y, G.smoke.rect)) add(-1, 'Smokescreen');
  }
  if(!melee && w.n === 'Siege Jezzail' && /defendersoftheironwall/.test(SETUP[att.side].fid) && friends(att).some(f => edge(att, f) <= 1)) add(1, 'Siege Jezzail Teams');
  if(typeof pilAttackMod === 'function'){ const pm = pilAttackMod(att, tgt, w, melee); if(pm.v){ v += pm.v; m.push(...pm.m); } }
  if(melee){
    if(att.fought && false) {}
    if(tgt.kw.has('fear') && !att.kw.has('fear') && !att.kw.has('negateFear') && !auraNegFear(att)) add(-1, 'Peur');
    if(inCover(att, tgt)) add(-1, 'couvert');
    if(att.frenzy) add(1, 'Blood Frenzy');
    if(att.jawsTarget === tgt.id) add(1, 'Jaws of Iron');
    if((att.ups || []).includes('Chewa')){ const n = Math.min(2, alive(att.side).filter(f => f !== att && edge(f, tgt) <= 1).length); if(n) add(n, 'Chewa'); }
    if(/leviathanshoal/.test(SETUP[att.side].fid)){ const n = Math.min(3, alive().filter(o => o !== att && o.blood >= 1 && edge(att, o) <= 1).length); if(n) add(n, 'Feeding Frenzy'); }
    if(att.def.n === 'Choir Wretched' && alive(att.side).some(c => /^(Drowned Chorister|Leviathal Chorus Chorister)$/.test(c.def.n) && edge(att, c) <= 8)) add(1, 'A Wretched Chorus');
    if(w.kw.includes('block')) {}
    // Glory Lost (Yoke Fiend, v1.1) : +1 dé en mêlée si les Yoke Fiends amis portent au moins 3 Péchés au total
    if(/^Yoke Fiend/.test(att.def.n) && alive(att.side).filter(f => /^Yoke Fiend/.test(f.def.n)).reduce((a, f) => a + (f.sin || 0), 0) >= 3) add(1, 'Glory Lost');
    // Overwhelming Horde (Grail Thralls) / Gluttonous Horde (Ravenous) : +1 dé par autre ami à 3″ de l'attaquant
    if(att.def.abilList.some(a => /^(Overwhelming|Gluttonous) Horde/i.test(a[0]))){ const n = friends(att).filter(f => !f.down && edge(att, f) <= 3).length; if(n) add(n, 'Horde'); }
    if(att.charged && (tgt.kw.has('block') || tgt.blockItem || [...tgt.melee, ...tgt.ranged].some(id => (WEAPONS[id]?.kw || []).includes('block')))) add(-1, 'Parade');
  } else {
    const iv = w.invert ? -1 : 1;
    if(inCover(att, tgt) && !w.kw.includes('ignoreCover')){ add(-1*iv, 'couvert'); if(tgt.cloak) add(-1*iv, 'Cloak of Alamut'); }
    if(att.cEyes) add(1, 'Compound Eyes Helmet');
    if(alive(tgt.side).some(f => f.urn && (f === tgt || edge(f, tgt) <= 3))) add(-1, 'Urn of Bitter Ashes');
    if(edge(att, tgt) > w.range/2 && !w.kw.includes('ignoreLong')){ if(w.kw.includes('shotgun')) m.push('longue portée : -1 dé de blessure (Shotgun)'); else add(-1*iv, 'longue portée'); }
    if(tgt.abil.has('stealth')) add(-1, 'Stealth');
    if(tgt.tapeworm && edge(att, tgt) <= w.range/2) add(-1, 'Tapeworm Throng');
    if(att.aim) add(att.aim, 'visée');
    if(/expeditionaryforc/.test(SETUP[att.side].fid) && /^(Lieutenant|Yeoman|Survivor Yeoman)$/.test(att.def.n) && w.t === 'r' && !w.kw.includes('heavy') && edge(att, tgt) <= w.range/2) add(1, 'Short-Range Marksmanship');
    if(G.hunger && G.hunger[tgt.side] === 'spasmodic' && (tgt.inf || 0) >= 2) add(-1, 'Spasmodic Wretching');
  }
  return {v, m};
}
const auraNegFear = u => alive(u.side).some(c => (c.abil.has('cleric') && !c.down && edge(c, u) <= 8) || ((c.items || []).includes('Bagpipes') && !c.down && edge(c, u) <= 8));   // Cleric (Onward Christian Soldiers) et Bagpipes

// Modificateurs de dés d'une attaque (hors malus permanents gérés par rollPenalties)
function attackProfile(att, tgt, wid, o = {}){
  const w = WEAPONS[wid], melee = !!o.melee;
  const stat = melee ? att.mD : att.rD;
  const {v, m} = attackMods(att, tgt, w, melee, o);
  let mod = stat + v; const notes = [`profil ${modStr(stat)}`, ...m];
  if(o.offhand && !att.kw.has('ignoreOffhandWeapon')){ mod -= 1; notes.push('main faible -1D'); }
  if(o.bonus){ mod += o.bonus; notes.push(`bonus +${o.bonus}D`); }
  if(!melee && att.items && att.items.includes('Restraining Muzzle')){ mod += 1; notes.push('Restraining Muzzle +1D'); }
  return {mod, notes, risky:w.kw.includes('risky'), auto:w.kw.includes('flamethrower')};
}
// Probabilités exactes d'un jet 2D6 avec `net` dés supplémentaires (plafonné à ±4)
const _pc = {};
function dist2(net, keep3 = false){
  net = clamp(net, -4, 4); const key = net + (keep3 ? 'k' : ''); if(_pc[key]) return _pc[key];
  const cnt = (keep3 ? 3 : 2) + Math.abs(net), k = keep3 ? 3 : 2, tot = {}; let n = 0;
  const dice = Array(cnt).fill(1);
  for(;;){
    const s = [...dice].sort((a, b) => a-b), kept = net >= 0 ? s.slice(-k) : s.slice(0, k), t = kept.reduce((a, b) => a+b, 0);
    tot[t] = (tot[t]||0) + 1; n++;
    let i = 0; while(i < cnt){ if(++dice[i] <= 6) break; dice[i] = 1; i++; } if(i === cnt) break;
  }
  for(const t in tot) tot[t] /= n; return _pc[key] = tot;
}
function probSuccess(net,criticalThreshold=12){ const d = dist2(net); let f = 0, s = 0, c = 0; for(const t in d){ if(t >= criticalThreshold) c += d[t]; else if(t >= 7) s += d[t]; else f += d[t]; } return {fail:f, success:s, crit:c}; }
function probInjury(net, mod, keep3){ const d = dist2(net, keep3); let n = 0, dn = 0, o = 0; for(const t in d){ const r = +t + mod; if(r >= 9) o += d[t]; else if(r >= 7) dn += d[t]; else n += d[t]; } return {low:n, down:dn, ooa:o}; }
// Texte d'aperçu pour le survol d'une cible
function attackPreview(att, tgt, wid, o = {}){
  const w = WEAPONS[wid], melee = !!o.melee, prof = attackProfile(att, tgt, wid, o), pen = rollPenalties(att);
  const net = prof.mod + pen.v, notes = [...prof.notes, ...pen.notes];
  const dist = edge(att, tgt);
  let h = `<div class="pv"><b>${w.n}</b> → ${tgt.name} <small>(${dist.toFixed(1)}'')</small><ul>`;
  notes.forEach(n => h += `<li>${n}</li>`);
  h += '</ul>';
  const risky = (prof.risky || pen.risky) && !noRiskyEnd(att);
  if(prof.auto) h += '<div>Réussite automatique (lance-flammes).</div>';
  else {
    const p = probSuccess(net,typeof prideCriticalThreshold==='function'?prideCriticalThreshold(att,{attack:true}):12), cnt = 2 + Math.abs(clamp(net, -4, 4));
    h += `<div class="dice-final">Dés lancés : <b>${cnt}</b> (garde les 2 ${net >= 0 ? 'meilleurs' : 'plus faibles'}) — net <b>${modStr(net)}</b>${risky ? ' <span class="fail">risqué</span>' : ''}</div>`;
    h += `<div>Réussite <b>${Math.round((p.success + p.crit)*100)}%</b> · Critique ${Math.round(p.crit*100)}%${risky ? ` · fin d'activation si échec ${Math.round(p.fail*100)}%` : ''}</div>`;
  }
  // blessure
  let injD = w.injD || 0; const ign = w.kw.includes('ignoreArmour') || (w.kw.includes('despatch') && tgt.down);
  let am = ign ? 0 : Math.max(-3, armTotal(tgt)); if(!ign && w.kw.includes('armourPiercing')) am = Math.min(0, am+1);
  if(melee && tgt.down) injD += 1;
  const injuryNotes=[];
  if(typeof exInjD === 'function')injD += exInjD(att,tgt,w,o,injuryNotes);
  const injM = (w.injM || 0) + am;
  const pi = probInjury(injD, injM, w.kw.includes('deadly'));
  h += `<div>Blessure : <b>${modStr(injD)}</b>, modif. <b>${injM}</b> (armure ${armTotal(tgt)}${ign ? ', ignorée' : ''}) → à terre+ ${Math.round((pi.down + pi.ooa)*100)}% · HdC ${Math.round(pi.ooa*100)}%</div>`;
  if(injuryNotes.length)h += `<div><small>${injuryNotes.join(' · ')}</small></div>`;
  if(w.auto) h += `<div>${w.auto} attaques (Automatic ${w.auto})</div>`;
  if(w.blast) h += `<div>Explosion ${w.blast}''</div>`;
  return h + '</div>';
}
// Fusils à pompe et variantes : 'pump', 'hpump' (lourd), 'auto', 'blunder' (tromblon, Alaybozan), 'punt' (Punt Gun), sinon null
function shotgunVariant(w){
  if(!w || w.t !== 'r' || w.blast || w.n === 'Tormentor Chain') return null;
  if(/punt gun/i.test(w.n)) return 'punt';
  if(/blunderbuss|alaybozan/i.test(w.n)) return 'blunder';
  if(/fusil à pompe|shotgun/i.test(w.n)) return w.kw.includes('assault') ? 'auto' : (w.kw.includes('heavy') ? 'hpump' : 'pump');
  return null;
}
// Trait de tir. Black Grail : salve verte ; démons : salve rouge (plusieurs projectiles étalés) ; les autres gardent le trait unique
// Voix d'un modèle (cris de blessure et de mort) : démons, morts-vivants du Graal, hérétiques, Sultanat, pèlerins, humains
function voiceOf(u){
  const fid = (SETUP[u.side] || {}).fid || '';
  if(u.kw.has('demonic')) return 'demon'; if(u.kw.has('blackGrail')) return 'undead';
  if(/hereticlegion|hereticnaval|fc_cf_/.test(fid)) return 'heretic'; if(/ironsultanate/.test(fid)) return 'sultan'; if(/trenchpilgrim|pilgrim/.test(fid)) return 'pilgrim'; return 'human';
}
function makeShot(a, b, w){   // une balle par attaque (les armes à plusieurs tirs enchaînent plusieurs attaques) ; gerbe de plombs pour les fusils à pompe
  const s = {ax:a.x, ay:a.y, bx:b.x, by:b.y, t:0}, kind = a.kw && a.kw.has('demonic') ? 'red' : (a.kw && a.kw.has('blackGrail') ? 'green' : null);
  if(kind) s.kind = kind;
  const sv = shotgunVariant(w);
  if(sv){ const n = {pump:9, hpump:11, auto:8, blunder:12, punt:16}[sv]; s.sv = sv; s.W = {pump:2.6, hpump:3.0, auto:2.4, blunder:3.6, punt:4.2}[sv]; s.pellets = Array.from({length:n}, (_, i) => ({f:-1 + 2 * i / (n - 1), j:(Math.random() - 0.5) * 0.12})); }   // plombs répartis en éventail, partis ensemble
  return s;
}
// Projectile de tir Blast : une boule noire vole vers la cible (l'explosion est déclenchée à l'arrivée)
// SCATTER (v1.1) : l'adversaire choisit la direction de la déviation ; sans ligne de vue entre le nouveau point et la cible initiale, l'attaque est ratée
const SCATTER_DIRS = [['nord', 0, -1], ['nord-est', 1, -1], ['est', 1, 0], ['sud-est', 1, 1], ['sud', 0, 1], ['sud-ouest', -1, 1], ['ouest', -1, 0], ['nord-ouest', -1, -1]];
async function scatterPoint(att, tgt, w, dist){
  const opts = SCATTER_DIRS.map(([label, dx, dy]) => { const k = dist / Math.hypot(dx, dy); return {label, x:clamp(tgt.x + dx * k, 0, BW), y:clamp(tgt.y + dy * k, 0, BH)}; })
    .filter(p => hasLOS({x:p.x, y:p.y, r:0}, {x:tgt.x, y:tgt.y, r:0}));
  if(!opts.length) return null;
  const chooser = tgt.side !== att.side ? tgt.side : rivalOf(att.side);
  if(isAI(chooser)){   // l'IA dévie vers les modèles du tireur et loin des siens
    const score = p => alive().reduce((s, u) => s + (Math.hypot(u.x - p.x, u.y - p.y) - u.r <= (w.blast || 0) ? (u.side === chooser ? -2 : 1) : 0), 0);
    return opts.sort((a, b) => score(b) - score(a))[0];
  }
  return askFor(chooser, `Dispersion de ${dist}''`, opts.map(p => ({label:p.label, value:p})), `${esc(att.name)} rate son ${esc(w.n)} : choisissez la direction de la dispersion.`);
}
async function lobBlast(att, target){
  const L = {ax:att.x, ay:att.y, bx:target.x, by:target.y, t:0}; (G.lobs = G.lobs || []).push(L);
  const t0 = Date.now(), dur = G.fast ? 1 : 600;
  while(L.t < 1){ await sleep(16); L.t = Math.min(1, (Date.now() - t0)/dur); }
  G.lobs = G.lobs.filter(x => x !== L);
}
// Grenade War-Cross : en 3D, la figurine arme son bras et la croix part en cloche (warcross3d.js) ; en 2D, une croix dessinée vole
// puis un petit éclat doré. Rend la main à l'impact ; un lancer raté retombe à côté de la cible.
async function lobCross(att, tgt, miss){
  if(typeof WarCross3D !== 'undefined' && await WarCross3D.lob(att, tgt, miss)) return;
  if(typeof SFX !== 'undefined') SFX.whoosh();
  const off = miss ? (tgt.r || .5) + 1 : 0, L = {ax:att.x, ay:att.y, bx:tgt.x + off, by:tgt.y + off*.3, t:0, cross:true}; (G.lobs = G.lobs || []).push(L);
  const t0 = Date.now(); while(L.t < 1){ await sleep(16); L.t = Math.min(1, (Date.now() - t0)/650); }
  G.lobs = G.lobs.filter(x => x !== L);
  if(typeof SFX !== 'undefined') SFX.boom();
  G.blastFx = {x:L.bx, y:L.by, r:miss ? .8 : 1.1, t:0};
}
// Résout une attaque complète. opts: melee, offhand, tgt. Retourne 'miss'|'hit'
async function resolveAttack(att, tgt, wid, o = {}){
  const game=G, previousAttack=game.attackContext;game.attackContext={attacker:att};
  try {
    const melee = !!o.melee; let w = WEAPONS[wid];
    if(att.sac && !melee && att.sac.k === 'wrath' && !w.blast && !w.kw.includes('flamethrower')) w = Object.assign({}, w, {blast:2, kw:[...w.kw, 'shrapnel']});
    if(att.sac && !melee && att.sac.k === 'guided') w = Object.assign({}, w, {kw:[...new Set([...w.kw, 'ignoreCover', 'ignoreLong'])]});   // v1.1 : Bullet of the Guided Path
    if(typeof itemsWeaponMods === 'function') w = itemsWeaponMods(att, tgt, w, melee, o);   // Ember, Pernach, Lying Knife, Iron Maiden Flail…
    if(!melee && w.t === 'r' && !w.blast && !w.kw.includes('fire') && typeof hasIt === 'function' && hasIt(att, /^Incendiary Ammunition$/)){   // Incendiary Ammunition (Ammunition Fire) : actif pendant toute la partie ; « Consumable » ne joue qu'en campagne (l'objet est perdu après)
      w = Object.assign({}, w, {kw:[...w.kw, 'fire']});
    }
    // Dum-Dum Bullets : AMMUNITION (CRITICAL) — appliqué à toutes les armes à distance compatibles (pas BLAST, FIRE, GAS ni SHRAPNEL)
    if(!melee && w.t === 'r' && !w.blast && !['fire','gas','shrapnel','critical'].some(k => w.kw.includes(k)) && typeof hasIt === 'function' && hasIt(att, /^Dum-Dum Bullets$/i)) w = Object.assign({}, w, {kw:[...w.kw, 'critical']});
    const prof = attackProfile(att, tgt, wid, o), notes = prof.notes; let mod = prof.mod;
    if(melee && typeof courtBeast === 'function'){ const bb = await courtBeast(att, 'melee'); if(bb.hit){ mod += 1; notes.push('Spirit of the Beast +1D'); } if(bb.inj) att.beastInj = true; }
    let res;
    if(!melee && typeof focusBoth === 'function'){ focusBoth(att, tgt); await sleep(G.fast ? 0 : 700); }   // avant le tir : un seul cadrage qui montre le tireur et la cible
    const verb = melee ? 'attaque' : (w.t === 'g' ? 'lance' : 'tire sur');
    log(`${ulabel(att)} ${verb} ${ulabel(tgt)} — ${w.n} <small>(${notes.join(', ')})</small>`);
    if(w.kw.includes('flamethrower')){ res = 'success'; if(typeof Tabletop3D !== 'undefined') Tabletop3D.flame(att, tgt); log('<small>Lance-flammes : touche automatiquement.</small>'); }
    else { G.lastRollInfo = null; res = await successRoll(att, {mod, risky:w.kw.includes('risky') || (melee && tgt.anqa), attack:true, melee, opp:tgt, notes, label:`Attaque (${w.n})`, noBlood:att.abil.has('absFaith') && !melee, noEnd:!(G.act && G.act.set.includes(att))}); }
    if(!G.fast && !w.kw.includes('flamethrower')) await sleep(1000);   // d'abord les dés : on les laisse rouler et s'arrêter
    { const li = G.lastRollInfo; rollTag(tgt, li ? `🎯 Toucher ${diceTxt(li.r)} = ${li.r.total} → ${res === 'fail' ? '✘' : '✔'} ${li.txt}` : '🎯 Touche automatique', res === 'fail' ? 'fail' : res, true); }
    const shotKind = att.kw.has('demonic') ? 'red' : att.kw.has('blackGrail') ? 'green' : shotgunVariant(w); let shotHeard = false;
    const crossLob = !melee && !w.blast && wid === 'warcross' && !G.fast;   // War-Cross : croix lancée en cloche, puis explosion (warcross3d.js en 3D)
    if(crossLob) await lobCross(att, tgt, res === 'fail');
    else if(!melee && !w.blast){ G.shots.push(makeShot(att, tgt, w)); if(shotKind && w.t !== 'g' && typeof SFX !== 'undefined'){ SFX.gun(shotKind); shotHeard = true; }   // salve / gerbe : le bruit part avec les projectiles
      await sleep(G.fast ? 0 : (shotgunVariant(w) ? 450 : 350)); }
    else if(!melee){ await sleep(G.fast ? 0 : 150); }
    else { slashFx(att, tgt); await sleep(G.fast ? 0 : 300); }
    if(typeof SFX !== 'undefined' && !crossLob){ if(!melee && w.t === 'g') SFX.whoosh(); else if(!melee && !shotHeard) SFX.gun(shotKind); }
    if(w.n === 'Jaws of Iron' && res !== 'fail') att.jawsTarget = tgt.id;       // Snap Shut
    // FUMBLE (v1.1) : un jet d'attaque de 2 ou moins touche l'attaquant lui-même
    if(w.kw.includes('fumble') && res === 'fail' && G.lastRollInfo && G.lastRollInfo.r.total <= 2){ log(`<b class="fail">Fumble :</b> ${ulabel(att)} se touche avec ${w.n} !`); fx(att.x, att.y, 'Fumble !', '#fa4'); tgt = att; res = 'success'; }
    const target = {x:tgt.x, y:tgt.y},petalsSeen=new Set();let petalsMiss=false;
    if(w.blast && !melee && res!=='fail' && typeof pridePetals==='function'){const move=await pridePetals(tgt,petalsSeen);if(move==='moved'){target.x=tgt.x;target.y=tgt.y;}if(move==='impossible'){petalsMiss=true;res='fail';}}
    if(res === 'fail' && !petalsMiss){
      if(w.blast && w.kw.includes('scatter')){
        const dist = Math.max(1, 7 - (G.lastRoll || 4));
        const p = await scatterPoint(att, tgt, w, dist);
        if(!p){ await lobBlast(att, tgt); fx(tgt.x, tgt.y, 'Raté', '#aaa'); log(`<small>Dispersion de ${dist}'' : aucune ligne de vue vers la cible, l'attaque est ratée.</small>`); return 'miss'; }
        target.x = p.x; target.y = p.y;
        log(`<small>Dispersion de ${dist}'' vers ${p.label} (choix de l'adversaire).</small>`);
      } else { if(w.blast) await lobBlast(att, tgt); if(melee && typeof SFX !== 'undefined') SFX.whoosh(); fx(tgt.x, tgt.y, 'Raté', '#aaa'); return 'miss'; }
    }
    let minorNone = false;
    if(w.n === 'Naamahrite Scourge' && typeof itemsScourgeChoice === 'function'){ if(await itemsScourgeChoice(att, tgt)){ w = Object.assign({}, w, {kw:[...w.kw, 'ignoreArmour']}); minorNone = true; } else gainSin(att, 1, 'As the Tyrant Made Us'); }
    if(w.ammo){   // Bow of Lethe — Special Ammunition : +2 INJURY DICE ou IGNORE ARMOUR, choisi avant le jet de blessure
      const am0 = Math.max(-3, armTotal(tgt));
      const ign = isAI(att.side) ? am0 <= -2 : !!await askFor(att.side,'Bow of Lethe — Special Ammunition', [{label:'+2 dés de blessure', value:0}, {label:'Ignore Armour', value:1}], `${tgt.name} : armure ${am0 < 0 ? am0 : 'nulle'}. Choisissez la munition avant le jet de blessure.`);
      w = Object.assign({}, w, ign ? {kw:[...w.kw, 'ignoreArmour']} : {injD:(w.injD || 0) + 2}); log(`<small>Special Ammunition : ${ign ? 'Ignore Armour' : '+2 dés de blessure'}.</small>`);
    }
    if(w.n === 'Iron Maiden Flail' && att.crushed && res !== 'fail') gainSin(att, 1, 'Iron Maiden Flail');
    if(melee && tgt.carry && typeof trainDrop === 'function') trainDrop(tgt);   // le porteur lâche la caisse quand on l'attaque en mêlée
    if(w.n === 'Lance of Asmoday' && typeof itemsLanceEffect === 'function') await itemsLanceEffect(att, tgt, res);
    const crit = res === 'crit';
    if(w.dangerous && melee && res !== 'fail' && !att.dead){ await giveBlood(att, att, 1); log(`<small>Dangerous : ${att.name} reçoit 1 marqueur de sang.</small>`); }   // Anti-Tank Hammer
    let victims = [tgt];
    if(w.blast){
      await lobBlast(att, target); if(typeof SFX !== 'undefined') SFX.boom();
      G.blastFx = {x:target.x, y:target.y, r:w.blast, t:0}; await sleep(G.fast ? 0 : 250);
      const ghost = {x:target.x, y:target.y, r:0};
      // v1.1 : tout modèle dans le rayon et en vue du point d'impact est touché, amis compris ; en plus, les amis du tireur à 1″ d'un ennemi touché
      const inBlast = alive().filter(u => Math.hypot(u.x-target.x, u.y-target.y) - u.r <= w.blast && (u === tgt || w.deadlyLight || hasLOS(ghost, u)));
      if(w.deadlyLight) game.attackContext.deadlyLight = true;   // Deadly Light : le sang placé par ces jets de blessure est doublé
      const enemiesHit = inBlast.filter(u => u.side !== att.side);
      const friendsNear = alive(att.side).filter(u => !inBlast.includes(u) && enemiesHit.some(e => edge(e, u) <= 1));
      victims = [...new Set([...(res!=='fail'?[tgt]:[]), ...inBlast, ...friendsNear])];
      if(petalsMiss)victims=victims.filter(v=>v!==tgt);
    }
    if(w.blast && typeof breatheBlastAt==='function')await breatheBlastAt(att,target,w.blast);
    const bm = (typeof courtPreAttack === 'function') ? await courtPreAttack(att) : 0;
    for(const v of victims){
      if(v.dead) continue;
      if(w.blast && !melee && !petalsSeen.has(v.id) && typeof pridePetals==='function'){const move=await pridePetals(v,petalsSeen);if(move==='impossible' || move==='moved' && Math.hypot(v.x-target.x,v.y-target.y)-v.r>w.blast)continue;}
      if(w.chain){   // Tormentor Chain : pas de blessure, 2 marqueurs de sang puis la cible est tirée de 12'' vers l'attaquant
        await giveBlood(att, v, v.neg.has('shrapnel') ? 1 : 2);   // Dragged Forwards : touche légère, plus 1 pour SHRAPNEL sauf NEGATE SHRAPNEL
        if(v.r * 2 * 25.4 > 40.5){ log(`<small>${v.name} : socle de plus de 40 mm, il n'est pas tiré.</small>`); continue; }
        if(v.noForce){ log(`<small>${v.name} ne peut pas être déplacé de force (Cloak of the Morningstar).</small>`); continue; } const ang = Math.atan2(att.y - v.y, att.x - v.x), st0 = getStatic(v.r);
        for(let s2 = 0.25; s2 <= 12; s2 += 0.25){ const nx = v.x + Math.cos(ang)*0.25, ny = v.y + Math.sin(ang)*0.25; if(Math.hypot(nx - att.x, ny - att.y) < att.r + v.r + 0.05 || st0.blocked[cellIdx(nx, ny)] || alive().some(o => o !== v && o !== att && Math.hypot(nx - o.x, ny - o.y) < v.r + o.r)) break; v.x = nx; v.y = ny; }
        log(`${ulabel(v)} est tiré par la chaîne vers ${ulabel(att)}.`); continue;
      }
      if(o.instaKill && v === tgt){ log(`<b>Many-Legged Form :</b> la quatrième attaque met ${ulabel(v)} hors de combat sans jet de blessure.`); v.toughUsed = true; await applyInjury(v, 'ooa', att); continue; }
      let vv = (!w.blast && att.side !== v.side && typeof pilRedirect === 'function') ? await pilRedirect(att, v, w) : v;
      if(vv === v && !w.blast && att.side !== v.side && typeof ironRedirect === 'function') vv = await ironRedirect(att, v, w);
      let wv = w; if(w.infernoIA){ const ia = res !== 'fail' ? (v === tgt && tgt.side !== att.side) : Math.hypot(v.x - target.x, v.y - target.y) <= v.r; wv = ia ? Object.assign({}, w, {kw:[...w.kw, 'ignoreArmour']}) : w; }   // Burning Inferno
      const out = await injuryRoll(att, vv, wv, {crit:crit && v === tgt, melee, long:!prof.auto && prof.notes.some(n=>n.startsWith('longue portée ')), cover:!prof.auto && prof.notes.some(n=>n.startsWith('couvert ')), extraInj:(att.sac && !melee && att.sac.k === 'word' ? 1 : 0) + bm, bbCost:fireteamBB(att, v), sawWire:o.sawWire, minorNone});
      if(att.ft && out !== undefined) G.act && (G.act.hits[v.id] = att.id);
      if(w.kw.includes('consumable')) { }
    }
    if(w.n === 'Rocket-Propelled Grenade' && typeof itemsRocketPush === 'function') await itemsRocketPush(att, tgt);
    if(w.battery && typeof trainPush === 'function') await trainPush(att, tgt);   // Gun Battery : Unstoppable Object
    return 'hit';
  } finally {game.attackContext=previousAttack;if(typeof breatheFlushDetonation==='function')await breatheFlushDetonation();}
}
// Concentrated Attack : touche d'un coéquipier déjà blessé par le partenaire → Bloodbath à 3 marqueurs
function fireteamBB(att, tgt){
  if(att.ft && G.act && G.act.hits[tgt.id] && G.act.hits[tgt.id] !== att.id && /newantioch/.test(SETUP[att.side].fid)) return 3;
  return 0;
}
