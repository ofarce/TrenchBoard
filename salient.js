'use strict';
// Disposition « Le Saillant » : carte fixe dessinée à la main, inspirée des tables de tranchées
// en plateaux surélevés (boyaux creusés en grille, maisons et ruines sur les talus, sacs de sable, barbelés).
// Tracée pour des zones de déploiement gauche/droite sur 36″ ; symétrie centrale (rotation de 180°) pour l'équité.
// Les ruines des cinq objectifs de Claim No Man's Land occupent les emplacements réglementaires.
const SALIENT_HALF = [
  // Réseau de tranchées (largeur 2,2″) : anneau autour du talus central, boyaux vers les bords et sape en cul-de-sac
  {kind:'trench', x:7,    y:12,   w:22,  h:2.2},   // boyau transversal nord
  {kind:'trench', x:7,    y:12,   w:2.2, h:12},    // flanc ouest de l'anneau
  {kind:'trench', x:16.9, y:0,    w:2.2, h:12.5},  // boyau de communication vers le bord nord
  {kind:'trench', x:0,    y:15.5, w:7.5, h:2.2},   // accès couvert depuis la zone ouest
  {kind:'trench', x:27.5, y:3.5,  w:2.2, h:9.5},   // sape avancée
  // Talus : décors
  {kind:'difficult', variant:'crater', x:10, y:1.2, w:3, h:3},
  {kind:'linear', variant:'sandbags', x:22, y:3.4, w:4, h:.7},
  {kind:'corner', x:.6, y:1, w:3.6, h:3.6, turn:0},
  {kind:'linear', variant:'sandbags', x:4.6, y:9.5, w:.7, h:3.5},
  {kind:'landmark', variant:'shrine', x:32.6, y:6, w:1.5, h:1.5},
  {kind:'dangerous', x:6.6, y:1.5, w:1.6, h:5},
  {kind:'landmark', variant:'statue', x:10.8, y:15.6, w:1.5, h:1.5},
  {kind:'difficult', variant:'crater', x:11, y:18.8, w:2, h:2},
];
// Ruines centrées sur les objectifs de Claim (maison ou angle en ruine)
const SALIENT_RUINS = [
  {kind:'building', cx:12, cy:8.3,   w:4.6, h:4.4, turn:3},
  {kind:'corner',   cx:24, cy:8.3,   w:4.2, h:4.2, turn:2},
  {kind:'building', cx:18, cy:17.85, w:5,   h:4.4, turn:0},
  {kind:'corner',   cx:12, cy:28.2,  w:4.2, h:4.2, turn:0},
  {kind:'building', cx:24, cy:28.2,  w:4.6, h:4.4, turn:1},
];
function salientMap(objs=[], vertical=true){
  const S = 36, rot = p => ({...p, x:S-p.x-p.w, y:S-p.y-p.h, turn:((p.turn||0)+2)%4});
  let pieces = [...SALIENT_HALF.map(p => ({...p})), ...SALIENT_HALF.map(rot)];
  pieces.push(...SALIENT_RUINS.map(({cx, cy, ...p}) => ({...p, x:cx-p.w/2, y:cy-p.h/2})));
  // Plateau 36″ par défaut ; mise à l'échelle si besoin, transposition pour des zones haut/bas
  const k = BW/S;
  pieces = pieces.map(p => ({...p, x:p.x*k, y:p.y*k, w:p.w*k, h:p.h*k}));
  if(!vertical) pieces = pieces.map(p => ({...p, x:p.y, y:p.x, w:p.h, h:p.w}));
  // Les tranchées d'abord, pour que les décors des talus soient dessinés par-dessus
  pieces.sort((a, b) => (b.kind === 'trench') - (a.kind === 'trench'));
  return {objs, pieces, T:pieces.flatMap((p, i) => terrainPieceParts(p, i)), deco:[]};
}
