'use strict';
// ===== HUD « Plein cadre » : plateau bord à bord, actions en cercle autour du pion =====
// L'état et les règles restent dans engine.js / actions.js / ui.js : ce fichier ne fait qu'afficher et relayer vers UI.*, boardClick, etc.
// Chargé après ui.js et unitpanel.js, avant online.js (qui enveloppe refresh() à son tour).

const HUD_ICONS = {
  move:'M4 12h15M13 6l6 6-6 6', dash:'M13 2L5 13h6l-1 9 9-12h-6z', charge:'M3 12h11M9 7l5 5-5 5M19 4v16', retreat:'M20 18v-4a5 5 0 0 0-5-5H4M9 4L4 9l5 5',
  shoot:'M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM12 2v6M12 16v6M2 12h6M16 12h6', gren:'M12 8a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM12 8V4M9 4h7l3 4', melee:'M4 4l13 13M20 4L7 17M14 20l6-6M10 20l-6-6',
  star:'M12 3l2.700 6 6.300.6-4.800 4.300 1.400 6.300L12 17l-5.600 3.200 1.400-6.300L3 9.600 9.300 9z', eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  dice:'M4 4h16v16H4zM8.500 8.500v.01M15.500 8.500v.01M12 12v.01M8.500 15.500v.01M15.500 15.500v.01', list:'M4 6h16M4 12h10M4 18h13', menu:'M4 6h16M4 12h16M4 18h16', undo:'M8 5L3 10l5 5M3 10h11a6 6 0 0 1 0 12h-3'
};
const hudIcon = (n, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square" aria-hidden="true"><path d="${HUD_ICONS[n]}"/></svg>`;
const HUD = {drawer:false, menu:false, dice:false, specials:false, radialUnit:null, radialShown:false, stripHover:null, diceTimer:null};
const hudOnline = () => typeof onlineActive === 'function' && onlineActive();
const hudMine = () => !hudOnline() || onlineCanAct();   // en réseau : seul le joueur dont c'est le tour voit les actions
const hudHumanAct = () => !!(G && G.phase === 'play' && G.act && !G.act.done && G.cur && !isAI(G.cur.side) && hudMine());

function hudInit(){
  const make = (tag, id, html = '') => { const e = document.createElement(tag); e.id = id; e.innerHTML = html; return e; };
  const top = make('div', 'hudTop', `<div id="hudTitle"></div><div id="hudScore"></div><div id="hudTools">
    <button type="button" class="hb" id="hudLos" title="Ligne de vue de la figurine active (L : figurine sous le curseur)" aria-label="Ligne de vue">${hudIcon('eye')}</button>
    <button type="button" class="hb" id="hudDice" title="Derniers lancers de dés" aria-label="Derniers lancers de dés">${hudIcon('dice')}</button>
    <button type="button" class="hb" id="hudDrawer" title="Fiche complète, Hauts Faits et journal" aria-label="Fiche complète, Hauts Faits et journal">${hudIcon('list')}</button>
    <button type="button" class="hb" id="hudMenu" title="Menu" aria-label="Menu" aria-expanded="false">${hudIcon('menu')}</button></div>`);
  document.body.prepend(top);
  top.querySelector('#hudTools').prepend($('#undoActionBtn'));
  const game = $('#game'); game.append($('#hover'));   // fiche de survol au-dessus du cercle d'actions
  game.append(make('nav', 'hudStripL'), make('nav', 'hudStripR'), make('div', 'hudRadial'), make('section', 'hudBar'));
  $('#hudRadial').setAttribute('aria-label', 'Actions de la figurine active'); $('#hudBar').setAttribute('aria-label', 'Figurine active');
  const pv = make('div', 'hudPreview'); pv.append($('#acthelp')); game.append(pv);   // aperçu d'attaque : toujours visible au survol d'une cible
  const rp = make('div', 'hudReplay'); rp.append($('#replayStatus'), $('#replayPlayBtn'), $('#replaySpeedBtn'), $('#replayStopBtn')); game.append(rp);

  $('#hudLos').onclick = () => { if(G && G.cur){ toggleLOS(G.cur); refresh(); } };
  $('#hudDice').onclick = () => { HUD.dice = !HUD.dice; hudFlags(); };
  $('#hudDrawer').onclick = () => { HUD.drawer = !HUD.drawer; hudFlags(); };
  $('#hudMenu').onclick = e => { e.stopPropagation(); HUD.menu = !HUD.menu; hudFlags(); };
  document.addEventListener('click', e => { if(HUD.menu && !e.target.closest('header')){ HUD.menu = false; hudFlags(); } });
  document.querySelector('header').addEventListener('click', e => { if(e.target.closest('button') && !e.target.closest('#sfxbtn,#musbtn,#view3d')){ HUD.menu = false; hudFlags(); } });
  window.addEventListener('keydown', e => { if(e.key === 'Escape' && (HUD.menu || HUD.specials)){ HUD.menu = HUD.specials = false; hudFlags(); hudRadialRender(); } });

  for(const id of ['hudStripL', 'hudStripR']){
    const el = document.getElementById(id);
    el.addEventListener('click', e => { const b = e.target.closest('[data-uid]'); if(b) hudStripClick(+b.dataset.uid); });
    el.addEventListener('mouseover', e => { const b = e.target.closest('[data-uid]'); hudStripHover(b ? +b.dataset.uid : null); });
    el.addEventListener('mouseleave', () => hudStripHover(null));
  }
  // Chaque nouveau jet s'affiche quelques secondes, puis se range sous le bouton « dés »
  new MutationObserver(m => {
    if(!m.some(x => [...x.addedNodes].some(n => n.classList && n.classList.contains('dice-entry')))) return;
    const box = $('#dicebox'); box.classList.add('fresh'); clearTimeout(HUD.diceTimer);
    HUD.diceTimer = setTimeout(() => box.classList.remove('fresh'), 7000);
  }).observe($('#dice'), {childList:true});
  hudFlags(); requestAnimationFrame(hudFrame);
}
function hudFlags(){
  const b = document.body.classList; b.toggle('hud-drawer', HUD.drawer); b.toggle('hud-menu', HUD.menu); b.toggle('hud-dice', HUD.dice);
  const press = (id, on) => { const e = document.getElementById(id); if(e) e.setAttribute('aria-pressed', on ? 'true' : 'false'); };
  press('hudDice', HUD.dice); press('hudDrawer', HUD.drawer); press('hudLos', !!(G && G.losUnit));
  $('#hudMenu').setAttribute('aria-expanded', HUD.menu ? 'true' : 'false');
}

// ---------- Boucle : écran affiché, position et visibilité du cercle ----------
const HUD_SCREENS = {pick:'Choix des factions', setup:'Composition des bandes', scn:'Scénario et terrain'};
function hudFrame(){
  requestAnimationFrame(hudFrame);
  const open = ['pick', 'setup', 'scn', 'game'].find(id => !document.getElementById(id).classList.contains('hidden')) || 'pick';
  const phase = open === 'game' && G ? G.phase : open;
  if(document.body.dataset.phase !== phase){ document.body.dataset.phase = phase; document.body.classList.toggle('playing', open === 'game'); hudTopRender(); }
  const show = hudHumanAct() && !G.busy && !G.mode && !G.cmdLock && !G.lhpChoice && !G.prideMoveChoice && !G.markerPlace && $('#modal').classList.contains('hidden');
  const root = $('#hudRadial');
  if(show !== HUD.radialShown || (show && HUD.radialUnit !== G.cur)){ HUD.radialShown = show; HUD.specials = false; if(show) hudRadialRender(); root.classList.toggle('open', show); }
  if(show) hudRadialPlace(root);
  // la fiche de survol passe à droite quand la figurine visée est à gauche de l'écran
  if(G && open === 'game'){ const u = HUD.stripHover != null ? G.units.find(x => x.id === HUD.stripHover) : G.hover ? unitAt(G.hover.x, G.hover.y) : null, p = u && u.placed ? hudScreenPos(u) : null;
    $('#hover').classList.toggle('right', !!p && HUD.stripHover == null && p.x < 470 && !HUD.drawer); }
}
// Position à l'écran d'une figurine (vue 3D ou vue de dessus)
let hudVec = null;
function hudScreenPos(u){
  if(VIEW3D && R3){
    const g = R3.figs.get(u.id), r = R3.el.getBoundingClientRect(); hudVec = hudVec || new THREE.Vector3();
    hudVec.set(u.x, elevOf(u) + (g ? g.userData.H*0.5 : 0.8), u.y).project(R3.camera);
    return hudVec.z > 1 ? null : {x:r.left + (hudVec.x*0.5 + 0.5)*r.width, y:r.top + (0.5 - hudVec.y*0.5)*r.height};
  }
  const r = cv.getBoundingClientRect(); return {x:r.left + u.x/BW*r.width, y:r.top + u.y/BH*r.height};
}
function hudRadialPlace(root){
  const p = hudScreenPos(G.cur) || {x:innerWidth/2, y:innerHeight/2}, rx = (HUD.radialR || 132) + 225, ry = (HUD.radialRY || 132) + 34;
  const right = innerWidth - (HUD.drawer ? 400 : 60), mid = (lo, v, hi) => lo > hi ? (lo + hi)/2 : Math.max(lo, Math.min(hi, v));
  const x = mid(64 + rx, p.x, right - rx), y = mid(62 + ry, p.y, innerHeight - 104 - ry);   // le cercle entier reste à l'écran, quitte à s'écarter du pion
  root.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
  const dx = p.x - x, dy = p.y - y, off = Math.hypot(dx, dy), link = root.querySelector('.rlink'), pop = root.querySelector('.rpop');
  if(pop && innerWidth > 760){ const h = pop.offsetHeight/2; pop.style.top = Math.round(mid(64 + h, y, innerHeight - 104 - h) - y) + 'px'; }   // la liste reste entre les deux barres
  if(link){ link.style.display = off > 14 ? 'block' : 'none'; link.style.width = off.toFixed(0) + 'px'; link.style.transform = `rotate(${Math.atan2(dy, dx).toFixed(4)}rad)`; }
}

// ---------- Cercle d'actions ----------
function hudWeaponActions(u){
  const out = [], m = [...u.melee].filter((id, i, a) => id !== 'unarmed' || a.length === 1);
  const add = (wid, kind) => { const w = WEAPONS[wid]; if(!w) return; const why = rangedWhy(u, wid);
    out.push({icon:kind, label:w.n, sub:why || `${w.range || '—'}″, ${modStr(u.rD + (w.dice || 0))}`, off:!!why, tip:why, js:`UI.shoot(${JSON.stringify(wid)})`, hover:`weaponHover(${u.id},${JSON.stringify(wid)})`, out:'weaponHoverEnd()'}); };
  u.ranged.forEach(id => add(id, 'shoot')); u.gren.forEach(id => add(id, 'gren'));
  if(m.length){ const why = meleeWhy(u), names = m.map(id => (WEAPONS[id] || {n:id}).n).join(' + ');
    out.push({icon:'melee', label:names, sub:why || `Combattre, ${modStr(u.mD + ((WEAPONS[m[0]] || {}).dice || 0))}`, off:!!why, tip:why, js:"UI.mode('fight')"}); }
  return out;
}
function hudSpecialActions(u){
  const carrying = u.carry || u.carryingCrate;
  return specialsFor(u).map(x => ({icon:'star', label:x.n, sub:x.used ? 'Déjà utilisée' : x.coded ? 'Action spéciale' : 'Effet à appliquer à la main', off:x.used || !!(carrying && !/^ex:tr:/.test(x.key)), js:`UI.special(${JSON.stringify(x.key)})`, hover:`UI.tip(${JSON.stringify(x.key)},this)`, out:'UI.tipOut()'}));
}
function hudRadialRender(){
  const root = $('#hudRadial'); if(!root || !hudHumanAct()) return;
  const u = G.cur; HUD.radialUnit = u;
  const left = moveActionsFor(u), right = hudWeaponActions(u), sp = hudSpecialActions(u);
  const direct = sp.length && right.length + sp.length <= 4;
  if(direct) right.push(...sp);
  else if(sp.length) right.push({icon:'star', label:'Actions spéciales', sub:`${sp.filter(x => !x.off).length} sur ${sp.length}`, js:'hudToggleSpecials()', list:true});
  const n = Math.max(left.length, right.length), step = Math.min(32, 150/Math.max(1, n - 1)), R = Math.max(132, Math.ceil(34/Math.sin(step*Math.PI/360)));
  HUD.radialR = R; HUD.radialRY = Math.ceil(R*Math.sin(Math.min(90, step*(n - 1)/2)*Math.PI/180)) + 20;
  const side = (list, s) => list.map((a, i) => {
    const t = (i - (list.length - 1)/2)*step*Math.PI/180, x = s*R*Math.cos(t), y = R*Math.sin(t);
    const ev = (a.hover ? ` onmouseover="${esc(a.hover)}" onmouseout="${esc(a.out)}" onfocus="${esc(a.hover)}" onblur="${esc(a.out)}"` : '');
    return `<button type="button" class="rn2 ${s < 0 ? 'l' : 'r'}${a.off ? ' off' : ''}" style="left:${x.toFixed(0)}px;top:${y.toFixed(0)}px" ${a.off ? 'aria-disabled="true"' : `onclick="${esc(a.js)}"`}${a.list ? ` aria-expanded="${HUD.specials}"` : ''}${ev} ${a.hover && a.icon === 'star' ? '' : `title="${esc(a.tip || a.label)}"`}><i>${hudIcon(a.icon, 25)}</i><span><b>${esc(a.label)}</b><small>${esc(a.sub || '')}</small></span></button>`;
  }).join('');
  const pop = HUD.specials && !direct ? `<div class="rpop" style="left:${R + 40}px">${sp.map(a => `<button type="button" ${a.off ? 'aria-disabled="true" class="off"' : `onclick="${esc(a.js)}"`} onmouseover="${esc(a.hover)}" onmouseout="${esc(a.out)}"><b>${esc(a.label)}</b><small>${esc(a.sub)}</small></button>`).join('')}</div>` : '';
  root.innerHTML = `<div class="ring" style="width:${2*R}px;height:${2*R}px"></div><div class="rlink"></div>${side(left, -1)}${side(right, 1)}${pop}`;
}
function hudToggleSpecials(){ HUD.specials = !HUD.specials; hudRadialRender(); if(HUD.specials) $('#hudRadial .rpop button')?.focus(); }
function hudCancelMode(){ if(!G || G.busy || !G.mode) return; if(hudOnline()){ boardRightClick(); return; } G.mode = null; G.reachCells = []; refresh(); }

// ---------- Barre haute ----------
function hudTopRender(){
  const title = $('#hudTitle'), score = $('#hudScore'); if(!title) return;
  const playing = document.body.classList.contains('playing') && G;
  if(!playing){ const id = document.body.dataset.phase, step = ['pick', 'setup', 'scn'].indexOf(id);
    title.innerHTML = `<h1>${HUD_SCREENS[id] || 'Trench Crusade'}</h1><span class="segs" aria-label="Étape ${step + 1} sur 3">${[0, 1, 2].map(i => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</span>`; score.innerHTML = ''; return; }
  const label = {terrain:'Préparation du terrain', deploy:'Déploiement', over:'Partie terminée'}[G.phase];
  title.innerHTML = `<h1>${esc(SCENARIOS[G.scn.id].name)}</h1>${label ? `<span class="tlab">${label}</span>` : `<span class="segs">${Array.from({length:G.maxTurns}, (_, i) => `<i class="${i < G.turn ? 'on' : ''}"></i>`).join('')}</span><span class="tlab">tour ${G.turn} sur ${G.maxTurns}</span>`}`;
  const val = s => G.scn.id === 'skirmish' ? casualtyValue(s) : G.vp[s], unit = G.scn.id === 'skirmish' ? 'ducats ennemis hors de combat' : 'points de victoire';
  const num = s => `<b style="color:${HUD_COL[s]}" title="${esc(SETUP[s].name)} : ${val(s)} ${unit}${G.players[s].shaken ? ', bande ébranlée' : ''}" class="${G.players[s].shaken ? 'shaken' : ''}">${val(s)}</b>`;
  if(SETUP.length > 2) score.innerHTML = SETUP.map((_, s) => num(s)).join('');
  else { const pips = G.scn.id === 'claim' ? (G.objectives || []).map((o, i) => { const c = claimControl(o); return `<i class="pip" style="${c < 0 ? '' : `background:${HUD_COL[c]};border-color:${HUD_COL[c]}`}" title="Objectif ${i + 1} : ${c < 0 ? 'non contrôlé' : esc(SETUP[c].name)}"></i>`; }).join('') : `<small>${G.scn.id === 'skirmish' ? 'ducats' : 'VP'}</small>`;
    score.innerHTML = num(0) + `<span class="pips">${pips}</span>` + num(1); }
}

// ---------- Bandes sur les bords ----------
function hudPortrait(u){ return u.def.img ? `<img src="${IMG_BASE}${u.def.img}" alt="" data-initials="${portraitInitials(u.name)}" onerror="imageFallback(this)">` : `<span class="portrait-fallback">${portraitInitials(u.name)}</span>`; }
function hudStripHTML(side){
  const army = G.units.filter(u => u.side === side), w = G.waitSelect && G.waitSelect.side === side && hudMine();
  const state = u => u.dead ? 'hors de combat' : u.escaped ? 'en fuite' : u.reserve ? 'en réserve' : u.acted ? 'déjà activé' : 'à activer';
  return (G.phase === 'play' ? `<div class="scount" style="color:${HUD_COL[side]}">${ready(side).filter(u => !u.reserve).length} <small>à activer</small></div>` : '') + army.map(u => {
    const cls = [G.act && G.act.set.includes(u) ? 'cur' : '', u.dead || u.escaped ? 'dead' : u.acted || u.reserve ? 'done' : '', w && !u.acted && !u.dead && !u.reserve ? 'pick' : ''].join(' ');
    const marks = (u.down ? '<em class="dn">à terre</em>' : '') + (u.blood ? `<em class="bl">${u.blood}</em>` : '') + (u.bless ? `<em class="bs">${u.bless}</em>` : '');
    return `<button type="button" class="sp ${cls}" data-uid="${u.id}" style="--oc:${HUD_COL[side]}" aria-label="${esc(u.name)}, ${state(u)}">${hudPortrait(u)}${marks ? `<span class="marks">${marks}</span>` : ''}</button>`;
  }).join('');
}
function hudStripsRender(){
  const L = $('#hudStripL'), R = $('#hudStripR'), play = G.phase === 'play' || G.phase === 'over';
  const acting = G.waitSelect?.side ?? G.act?.unit.side ?? 0, first = SETUP.length > 2 ? acting : 0;
  const put = (el, html) => { if(el._h !== html){ const y = el.scrollTop; el.innerHTML = html; el._h = html; el.scrollTop = y; } };
  put(L, play ? hudStripHTML(first) : ''); put(R, play ? SETUP.map((_, s) => s).filter(s => s !== first).map(hudStripHTML).join('') : '');
  L.setAttribute('aria-label', SETUP[first].name); R.setAttribute('aria-label', 'Adversaires');
}
function hudStripClick(uid){
  const u = G && G.units.find(x => x.id === uid); if(!u || u.dead || u.escaped || !u.placed) return;
  if(G.waitSelect && G.waitSelect.side === u.side && !u.acted && !u.reserve && !G.busy && hudMine()){ boardClick(u.x, u.y); closeRotationControls(); }
  else if(typeof focusCamera === 'function') focusCamera(u);
}
function hudStripHover(uid){
  if(!G || HUD.stripHover === uid) return; HUD.stripHover = uid; G.hl = uid;
  const u = uid == null ? null : G.units.find(x => x.id === uid), h = $('#hover');
  if(u){ h.innerHTML = unitCard(u); G._hh = null; h.hidden = false; } else { h.hidden = true; G._hh = null; }
}

// ---------- Barre basse : figurine active, consigne, fin d'activation ----------
function hudBarRender(){
  const bar = $('#hudBar'); let html = '';
  const hint = t => `<p class="bhint" role="status">${t}</p>`, btn = (t, js, cls = '') => `<button type="button" class="${cls}" onclick="${js}">${t}</button>`;
  if(G.phase === 'play'){
    const u = G.cur;
    if(G.prideMoveChoice || G.markerPlace || G.lhpChoice) html = hint(G.hint || 'Cliquez sur le plateau.');
    else if(G.waitSelect) html = hint(isAI(G.waitSelect.side) || !hudMine() ? 'Tour de l’adversaire…' : `<b style="color:${HUD_COL[G.waitSelect.side]}">${esc(SETUP[G.waitSelect.side].name)}</b>, choisissez une figurine à activer`);
    else if(!G.act || !u) html = hint('Tour de l’adversaire…');
    else {
      const states = [['down', u.down && 'À terre'], ['blood', u.blood && `Sang ${u.blood}`], ['bless', u.bless && `Bénédiction ${u.bless}`], ['inf', u.inf && `Infection ${u.inf}`], ['sin', u.sin && `Péché ${u.sin}`], ['fort', u.fort && 'Retranché'], ['hidden', u.hidden && 'Caché'], ['aim', u.aim && `Visée +${u.aim}D`], ['crate', (u.carry || u.carryingCrate) && 'Caisse']].filter(x => x[1]).map(([k, t]) => `<button type="button" class="kw st" ${ruleHelpAttrs('state', k)}>${t}</button>`).join('');
      const kws = [...u.kw].filter(k => !['antioch', 'heretic'].includes(k)).map(k => `<button type="button" class="kw" ${ruleHelpAttrs('keyword', k)}>${esc(keywordLabel(k))}</button>`).join('');
      const stat = (n, v) => `<span class="bst">${n} <b>${v}</b></span>`, human = hudHumanAct();
      html = `<span class="bport" style="--oc:${HUD_COL[u.side]}" aria-hidden="true">${hudPortrait(u)}</span><h2 style="--oc:${HUD_COL[u.side]}">${esc(u.name)}</h2><div class="bstats">${stat('Mvt', unitMove(u) + '″')}${stat('Tir', modStr(u.rD))}${stat('Mêlée', modStr(u.mD))}${stat('Armure', armTotal(u))}</div>`
        + (human && G.mode ? hint(modeHint()) : !human ? hint(isAI(u.side) ? 'L’IA joue…' : 'Tour de l’adversaire…') : `<div class="bkw">${states}${kws}</div>`)
        + (human && G.act.set.length > 1 && !G.mode ? G.act.set.filter(x => x !== u && !x.dead).map(x => btn(`Passer à ${esc(x.name)}`, `boardClick(${x.x},${x.y})`)).join('') : '')
        + (human ? (G.cmdLock ? (G.cmdCancel ? btn('Terminer les commandes', 'cmdFinish()', 'main') : '') : (G.mode ? btn('Annuler', 'hudCancelMode()') : canCancel() ? btn('Changer de figurine', 'cancelActivation()') : '') + btn('Terminer l’activation', 'UI.end()', 'main')) : '');
    }
  }
  if(bar._h !== html){ bar.innerHTML = html; bar._h = html; } bar.hidden = !html;
  if(G.busy) bar.querySelectorAll('button').forEach(b => b.disabled = !b.classList.contains('kw')); else if(html) bar.querySelectorAll('button').forEach(b => b.disabled = false);
}
function hudRender(){
  if(!G || !$('#hudBar')) return;
  hudTopRender(); hudStripsRender(); hudBarRender(); hudFlags(); if(HUD.radialShown) hudRadialRender();
}
{ const base = refresh; refresh = () => { base(); hudRender(); }; }
window.addEventListener('DOMContentLoaded', hudInit);
