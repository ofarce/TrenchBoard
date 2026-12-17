'use strict';
// Disposition « Le Dédale » : carte fixe d'une ville en ruine, très dense, où AUCUNE ligne de vue
// ne relie les deux zones de déploiement (vérifié par tools/dedale-check.html, dans les deux orientations).
// Trois rideaux de façades (ouest, centre, est) dont les ouvertures sont décalées : toute ligne passant par
// une brèche d'un rideau bute sur un mur d'un autre. Les rues restent praticables (≥ 2,3″).
// Tracée pour des zones gauche/droite sur 36″ ; symétrie centrale autour de (18 ; 18,25), le centre exact
// des objectifs extérieurs de Claim No Man's Land, puis rognage au bord du plateau.
// ⚠ Déplacer un mur peut rouvrir une ligne de vue : relancer tools/dedale-check.html après toute retouche.
const DEDALE_HALF = [
  // Rideau ouest : façades alignées autour des objectifs, brèches à y≈3–5,8, 16,3–18,6 et 23–25,7
  {kind:'corner',   x:9.4,  y:0,    w:3.8, h:3,    turn:1},
  {kind:'building', x:8.9,  y:10.7, w:4.4, h:5.6,  turn:0},
  {kind:'corner',   x:9.2,  y:18.6, w:4.6, h:4.35, turn:2},
  {kind:'building', x:9,    y:30.6, w:4.4, h:5.9,  turn:3},
  // Rideau central (moitié nord) : brèches à y≈5,2–7,5 et 12–14,65, de part et d'autre de la cathédrale
  {kind:'corner',   x:16.5, y:0,    w:3,   h:5.2,  turn:1},
  {kind:'building', x:16.5, y:7.5,  w:3,   h:4.55, turn:3},
  // Zone de déploiement et glacis
  {kind:'corner',   x:.8,  y:14.2, w:3.4, h:3.4, turn:3},
  {kind:'linear',   variant:'sandbags', x:4.8, y:6,    w:.7, h:4},
  {kind:'linear',   variant:'wall',     x:4.8, y:25,   w:.7, h:4},
  {kind:'difficult', variant:'crater',  x:1.4, y:28.5, w:3,  h:3},
  {kind:'landmark', variant:'shrine',   x:2,   y:7,    w:1.5, h:1.5},
  {kind:'landmark', variant:'statue',   x:2.6, y:1.5,  w:1.5, h:1.5},
  {kind:'difficult', variant:'forest',  x:.6,  y:20,   w:3.8, h:4.2},
  {kind:'dangerous', x:6.6, y:11.2, w:1.6, h:4.6},
  {kind:'difficult', variant:'crater',  x:6.3, y:26.6, w:2.2, h:2.2},
  {kind:'linear',   variant:'wall',     x:6.6, y:31.6, w:.7, h:3.6},
  {kind:'difficult', variant:'rubble',  x:6.4, y:.8,   w:2.4, h:2.4},
  {kind:'landmark', variant:'altar',    x:6.9, y:16.7, w:1.5, h:1.5},
  // Rues
  {kind:'difficult', variant:'crater',  x:14,   y:1.6,  w:2, h:2},
  {kind:'linear',   variant:'sandbags', x:14.9, y:8.6,  w:.7, h:3},
  {kind:'difficult', variant:'rubble',  x:14.1, y:12.4, w:2, h:2},
];
// Ruines des objectifs de Claim, plus la cathédrale centrale (ses murs nord et est ferment les diagonales)
const DEDALE_RUINS = [
  {kind:'corner',   cx:12, cy:8.3,   w:4.4, h:5,   turn:2},
  {kind:'building', cx:24, cy:8.3,   w:4.4, h:5,   turn:3},
  {kind:'building', cx:18, cy:18.25, w:5,   h:7.2, turn:3, buildingType:'church'},
  {kind:'building', cx:12, cy:28.2,  w:4.4, h:5,   turn:1},
  {kind:'corner',   cx:24, cy:28.2,  w:4.4, h:5,   turn:0},
];
function dedaleMap(objs=[], vertical=true){
  const S = 36, CY = 18.25;
  const rot = p => ({...p, x:S-p.x-p.w, y:2*CY-p.y-p.h, ...(p.turn === undefined ? {} : {turn:(p.turn+2)%4})});
  const clip = p => { const y = Math.max(0, p.y); return {...p, y, h:Math.min(S, p.y+p.h)-y}; };
  let pieces = [...DEDALE_HALF, ...DEDALE_HALF.map(rot)].map(clip);
  pieces.push(...DEDALE_RUINS.map(({cx, cy, ...p}) => ({...p, x:cx-p.w/2, y:cy-p.h/2})));
  // Plateau 36″ par défaut ; mise à l'échelle si besoin
  const k = BW/S;
  pieces = pieces.map(p => ({...p, x:p.x*k, y:p.y*k, w:p.w*k, h:p.h*k}));
  // Zones haut/bas : transposition exacte (les angles 1 et 3 s'échangent pour que les murs suivent)
  if(!vertical) pieces = pieces.map(p => ({...p, x:p.y, y:p.x, w:p.h, h:p.w, ...(p.turn === undefined ? {} : {turn:[0, 3, 2, 1][p.turn]})}));
  return {objs, pieces, T:pieces.flatMap((p, i) => terrainPieceParts(p, i)), deco:[]};
}
