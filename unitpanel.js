'use strict';
// ===== Fiche de figurine (colonne de droite) : armes cliquables, protections, objets, capacités, auras au survol =====

// Libellés courts des mots-clés d'arme (classe : a = attention, r = effet néfaste, g = bonus)
const KW_SHORT = {assault:['Assault', 'a'], heavy:['Heavy', 'a'], ignoreArmour:['Ignore Armour', 'r'], ignoreCover:['Ignore Cover', ''], ignoreLong:['Ignore Long', ''], fire:['Feu', 'r'], gas:['Gaz', 'r'], shrapnel:['Éclats', 'r'],
  scatter:['Dispersion', ''], critical:['Critique', 'g'], risky:['Risqué', 'a'], reload:['Reload', 'a'], block:['Parade', ''], cumbersome:['Encombrant', 'a'], shieldCombo:['Shield Combo', ''], infection:['Infection', 'r'],
  pistol:['Pistolet', ''], consumable:['Usage unique', 'a'], flamethrower:['Lance-flammes', 'r'], despatch:['Achever', ''], bayonet:['Baïonnette', '']};
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

// Rayon d'aura lisible dans un texte de règle : « within 3'' », « within 8” », « Range of 36” »
function auraRadius(text){
  const m = /within\s+(\d+(?:\.\d+)?)\s*(?:”|"|''|’’|″|′′|inch)/i.exec(text || '') || /Range of\s+(\d+(?:\.\d+)?)\s*(?:”|"|''|’’|″|′′|inch)/i.exec(text || '');
  return m ? +m[1] : 0;
}
// Survol d'un objet ou d'une capacité à aura : le cercle s'affiche sur le plateau (dessiné dans draw())
function auraShow(uid, r, label){ if(G) G.hoverAura = {uid, r, label: label || ''}; }
function auraHide(){ if(G) G.hoverAura = null; }
const auraAttrs = (u, r, label) => r ? ` onmouseover="auraShow(${u.id},${r},'${esc(label).replace(/'/g, '')}')" onmouseout="auraHide()"` : '';

// Catégorie d'un objet porté (retrouvée dans l'armurerie de la bande)
function itemCategory(u, name){
  const F = FACTIONS[SETUP[u.side].fid] || {arm:{}};
  for(const c of ['ranged', 'melee', 'gren', 'armour', 'shield', 'equip']) if(((F.arm || {})[c] || []).some(i => i.n === name)) return c;
  return 'equip';
}
// Pourquoi une arme n'est pas utilisable maintenant (chaîne vide = utilisable)
function meleeWhy(u){
  if(u.carry||u.carryingCrate) return 'Porte une caisse';
  if(u.noAtk) return 'Aucune arme';
  if(u.used.fight) return 'Déjà combattu';
  if(u.shotNonAssault) return 'Après un tir (non Assault)';
  if(!touching(u).length && !(typeof cacheTargets === 'function' && cacheTargets(u, 'melee').length)) return 'Aucun ennemi au contact';
  return '';
}
function rangedWhy(u, wid){
  if(u.carry||u.carryingCrate) return 'Porte une caisse';
  const why = rangedState(u, wid); if(why) return why;
  if(!validShootTargets(u, wid).length && !(typeof cacheTargets === 'function' && cacheTargets(u, 'ranged').length)){
    const w = WEAPONS[wid];   // Supply Raid : une caisse en vue mais hors d'atteinte pour cette arme (il faut Heavy ou la mêlée)
    if(typeof isSupply === 'function' && isSupply() && w && w.t === 'r' && !(w.kw || []).includes('heavy') && (G.caches || []).some(c => c.alive && edge(u, c) <= w.range && hasLOS(u, {x:c.x, y:c.y, r:c.r}))) return 'Les caisses exigent une arme Heavy ou un corps à corps';
    return 'Aucune cible en vue à portée';
  }
  return '';
}

// Ligne d'arme : surlignée et cliquable si utilisable, en noir et blanc (avec la raison) sinon
function weaponRow(u, wid, kind, inter){
  const w = WEAPONS[wid]; if(!w || (wid === 'unarmed' && u.melee.length > 1)) return '';
  const m = G && G.mode, why = inter ? (kind === 'm' ? meleeWhy(u) : rangedWhy(u, wid)) : '', ok = inter && !why;
  const dd = (kind === 'm' ? u.mD : u.rD) + (w.dice || 0), sel = inter && m && ((kind === 'm' && m.type === 'fight') || (kind !== 'm' && m.type === 'shoot' && m.wid === wid));
  const chips = [w.range ? `<span class="chip">${w.range}''</span>` : '', w.blast ? `<span class="chip">Ø ${w.blast}''</span>` : '', `<span class="chip g">${modStr(dd)}</span>`, w.injD ? `<span class="chip">${w.injD > 0 ? '+' : ''}${w.injD} bless.</span>` : ''].join('');
  const kws = (w.ammo ? '<span class="chip" title="Special Ammunition : avant le jet de blessure, choisissez +2 dés de blessure ou Ignore Armour.">+2 bless. ou Ign. armure</span>' : '') + (w.kw || []).map(k => { const s = KW_SHORT[k]; return s ? `<span class="chip ${s[1]}" title="${esc(KW_TEXT[k] || '')}">${s[0]}</span>` : ''; }).join('');
  const label = kind === 'm' ? 'Combattre' : (kind === 'g' ? 'Lancer' : 'Tirer');
  const hov = inter && kind !== 'm' ? ` onmouseover="weaponHover(${u.id},${esc(JSON.stringify(wid))})" onmouseout="weaponHoverEnd()"` : '';
  const click = ok ? `onclick="${kind === 'm' ? "UI.mode('fight')" : `UI.shoot(${esc(JSON.stringify(wid))})`}"` : '';
  const ico = kind === 'm' ? '⚔' : kind === 'g' ? '💣' : '🎯';
  return `<div class="wp ${kind === 'm' ? 'mel' : 'rng'}${ok ? ' on' : ''}${sel ? ' sel' : ''}${inter && !ok ? ' off' : ''}" ${click}${hov} title="${esc(why || (KW_TEXT[(w.kw || [])[0]] || ''))}">
    <div class="wic">${ico}</div><div class="wt"><div class="wn">${esc(w.n)} ${chips}</div><div class="wd">${inter && why ? esc(why) : kws || '&nbsp;'}</div></div>
    ${inter ? `<span class="go">${label}${ok ? ' ▸' : ''}</span>` : ''}</div>`;
}

function unitCard(u, inter){
  const col = OWNER_COL[u.side], F = FACTIONS[SETUP[u.side].fid] || {arm:{}};
  const kws = [...u.kw].filter(k => !['antioch', 'heretic'].includes(k)).map(k => ({elite:'Élite', leader:'Chef', tough:'Résistant', strong:'Fort', fear:'Peur', negateFear:'Anti-peur', infiltrator:'Infiltrateur', fireteam:'Fireteam', artificial:'Artificiel', blackGrail:'Black Grail', demonic:'Démoniaque', negateGas:'Anti-gaz', negateDifficult:'Anti-terrain difficile', flying:'Volant'}[k] || k));
  const tags = (u.down ? '<span class="tag dn">À TERRE</span>' : '') + (u.blood ? `<span class="tag bl">🩸 ${u.blood}</span>` : '') + (u.bless ? `<span class="tag bs">✨ ${u.bless}</span>` : '') + (u.inf ? '<span class="tag" style="background:#4a6b1f">🦠 ' + u.inf + '</span>' : '') + (u.sin ? '<span class="tag" style="background:#4a2a7a">☠ Péché ' + u.sin + '</span>' : '')
    + (u.fort ? '<span class="tag">Retranché</span>' : '') + (u.hidden ? '<span class="tag">Caché</span>' : '') + (u.sac ? '<span class="tag">Sacrement : ' + ({guided:'+1D tir', wrath:'Blast 2 + Éclats', word:'+1 dé blessure'}[u.sac.k]) + '</span>' : '') + (u.aim ? `<span class="tag">Visée +${u.aim}D</span>` : '') + (u.carry||u.carryingCrate ? '<span class="tag">📦 caisse</span>' : '');
  // armes
  const weapons = u.ranged.map(id => weaponRow(u, id, 'r', inter)).join('') + u.gren.map(id => weaponRow(u, id, 'g', inter)).join('') + u.melee.map(id => weaponRow(u, id, 'm', inter)).join('');
  // protections et objets
  const weaponNames = new Set([...u.ranged, ...u.gren, ...u.melee].map(id => (WEAPONS[id] || {}).n));
  const armourItem = (u.armourId && ARMOURS[u.armourId] && u.armourId !== 'none') ? ARMOURS[u.armourId] : null;
  const prot = [], objs = [];
  (u.items || []).forEach(name => {
    const cat = itemCategory(u, name); if(['ranged', 'melee', 'gren'].includes(cat) || weaponNames.has(name)) return;
    const info = EQ_INFO[name], desc = info ? (info.abs.map(a => a.n + ' : ' + a.desc).join(' — ') || info.desc || '') : '', r = auraRadius(desc);
    if(cat === 'armour' || cat === 'shield') prot.push({name, cat, desc, r}); else objs.push({name, desc, r});
  });
  const protHTML = prot.map(p => `<div class="irow"${auraAttrs(u, p.r, p.name)}><div class="iic p">${p.cat === 'armour' ? '🛡' : '🔰'}</div><div><div class="it"><span>${esc(p.name)}</span>${p.cat === 'armour' ? `<span class="chip">Armure ${armTotal(u)}</span>` : ''}${p.r ? `<span class="chip a">◎ ${p.r}''</span>` : ''}</div>${p.desc ? `<div class="id">${esc(p.desc)}</div>` : ''}</div></div>`).join('');
  const objHTML = objs.map(o => `<div class="irow"${auraAttrs(u, o.r, o.name)}><div class="iic o">✦</div><div><div class="it"><span>${esc(o.name)}</span>${o.r ? `<span class="chip a">◎ ${o.r}''</span>` : ''}</div>${o.desc ? `<div class="id">${esc(o.desc)}</div>` : ''}</div></div>`).join('');
  // capacités (règles du modèle) et pouvoirs goétiques
  const abil = (u.def.abilList || []).filter(([n]) => n).map(([n, d]) => { const r = auraRadius(d); return `<div class="irow"${auraAttrs(u, r, n)}><div class="iic a">${r ? '◎' : '•'}</div><div><div class="it"><span>${esc(n)}</span>${r ? `<span class="chip a">◎ ${r}''</span>` : ''}</div><div class="id">${esc(d)}</div></div></div>`; }).join('');
  const pow = [...(u.powers || [])].map(p => { const t = typeof powerText === 'function' ? powerText(p) : '', r = auraRadius(t); return `<div class="irow"${auraAttrs(u, r, displayPower(p))}><div class="iic a">✧</div><div><div class="it"><span>${esc(displayPower(p))}</span><span class="chip">goétique</span>${r ? `<span class="chip a">◎ ${r}''</span>` : ''}</div><div class="id">${esc(t.slice(0, 220))}</div></div></div>`; }).join('');
  const nCap = (u.def.abilList || []).filter(([n]) => n).length + (u.powers ? u.powers.size : 0);
  return `<div class="fiche" style="border-left-color:${col}">
    <div class="fch"><div style="flex:1;min-width:0"><div class="fnm" style="color:${col}">${esc(u.name)} <small>· ${u.cost} d.</small></div><div class="fst">Mvt ${unitMove(u)}'' · Tir ${modStr(u.rD)} · Mêlée ${modStr(u.mD)} · Armure ${armTotal(u)}</div></div>
      ${u.def.img ? `<img class="cimg" src="${IMG_BASE}${u.def.img}" alt="${esc(u.name)}" data-initials="${portraitInitials(u.name)}" onerror="imageFallback(this)">` : `<span class="cimg portrait-fallback">${portraitInitials(u.name)}</span>`}</div>
    ${tags ? `<div class="mk">${tags}</div>` : ''}
    <div>${kws.map(k => `<span class="kwp">${esc(k)}</span>`).join('')}</div>
    ${weapons ? `<div class="fsec">ARMES${inter ? ' · cliquez pour agir' : ''}</div>${weapons}` : ''}
    ${protHTML ? `<div class="fsec">PROTECTION</div>${protHTML}` : ''}
    ${objHTML ? `<div class="fsec">OBJETS</div>${objHTML}` : ''}
    ${nCap ? `<details class="fcap"><summary>Capacités (${nCap})</summary>${abil}${pow}</details>` : ''}
  </div>`;
}

// ---------- Survol d'une arme de tir : portée et ce que le modèle voit dans cette portée (dessiné dans draw()) ----------
function weaponHover(uid, wid){ if(G) G.hoverWeapon = {uid, wid}; }
function weaponHoverEnd(){ if(G) G.hoverWeapon = null; }

// ---------- Conditions de gain de VP du scénario (rappel au-dessus des Hauts Faits) ----------
const SCN_VP = {
  looters:['<b>1 VP</b> par caisse pillée, <b>2 VP</b> par caisse détruite, <b>3 VP</b> par caisse emportée dans sa zone', '<b>+1 VP</b> par Haut Fait accompli à la fin de la partie', 'Quatre tours · victoire immédiate si toutes les autres bandes fuient'],
  claim:['<b>2 VP</b> par objectif contrôlé à chaque fin de tour', '<b>+1 VP</b> par Haut Fait accompli', 'Victoire immédiate si l\'adversaire n\'a plus de modèle ou fuit'],
  supply:['<b>Attaquant</b> : 1 VP par caisse détruite', '<b>Défenseur</b> : 2 VP par caisse intacte', '<b>1 VP</b> par ennemi hors de combat, <b>+1 VP</b> par Haut Fait'],
  train:['<b>3 VP</b> par caisse emportée hors du plateau', '<b>2 VP</b> par caisse détruite, <b>1 VP</b> par caisse pillée', '<b>+1 VP</b> par Haut Fait accompli'],
  breathe:['Tranchées : défenseur 1/2 VP (8″+), attaquant 2/3 VP (6″+), à chaque tour', '+2 VP par bunker détruit par une Demo Charge', 'Fin de partie : +4 VP par bunker contrôlé, +1 VP par Haut Fait'],
  trench:['Chaque fin de tour, par tranchée tenue : <b>défenseur 1 VP</b> (2 s\'il est seul), <b>attaquant 2 VP</b> (3 s\'il est seul)', '<b>+1 VP</b> par Haut Fait accompli'],
  skirmish:['Pas de VP : le plus de ducats ennemis hors de combat l\'emporte', 'Victoire immédiate si la bande adverse est anéantie ou fuit'],
};
function scenarioVPHTML(open){   // replié par défaut, comme les Hauts Faits
  const l = G && G.scn && SCN_VP[G.scn.id]; if(!l) return '';
  return `<details class="vpd" ${open ? 'open' : ''}><summary>Gagner des VP</summary><ul class="vprules">${l.map(x => `<li>${x}</li>`).join('')}</ul></details>`;
}

// ---------- Infobulle : effet d'une capacité spéciale au survol (placée à gauche du bouton) ----------
function showTip(el, html){
  let t = document.getElementById('tiplayer'); if(!t){ t = document.createElement('div'); t.id = 'tiplayer'; document.body.append(t); }
  t.innerHTML = html; t.style.display = 'block'; const w = Math.min(320, innerWidth - 16); t.style.width = w + 'px';
  const r = el.getBoundingClientRect(); let left = r.left - w - 8, top = r.top;
  if(left < 8){ left = Math.max(8, Math.min(innerWidth - w - 8, r.left)); top = r.bottom + 6; }   // pas de place à gauche (écran étroit) : sous le bouton
  top = Math.max(8, Math.min(top, innerHeight - t.offsetHeight - 8)); t.style.left = left + 'px'; t.style.top = top + 'px';
}
function hideTip(){ const t = document.getElementById('tiplayer'); if(t) t.style.display = 'none'; }

// ---------- Description des actions : encart repliable (soufflet) ----------
function toggleActHelp(force){
  const el = document.getElementById('acthelp'), b = document.getElementById('acttoggle'); if(!el || !b) return;
  const open = force !== undefined ? force : el.classList.contains('hidden-help');
  el.classList.toggle('hidden-help', !open); b.textContent = (open ? '▾' : '▸') + ' Description des actions';
  try { localStorage.setItem('tc_acthelp', open ? '1' : '0'); } catch(e) {}
}
window.addEventListener('load', () => { try { if(localStorage.getItem('tc_acthelp') === '1') toggleActHelp(true); } catch(e) {} });

// ---------- Tirs : une balle par attaque ; fusil à pompe = gerbe de plombs en cône, tous partis ensemble ----------
const SHOT_COL = {red:[255, 74, 60], green:[93, 255, 138], def:[255, 210, 122]};
function drawBullet(s){
  const c = SHOT_COL[s.kind] || SHOT_COL.def, rgb = a => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  if(s.line){ const a = Math.max(0, 1 - s.t / 1.5); ctx.strokeStyle = `rgba(255,40,30,${a})`; ctx.lineWidth = 3; ctx.shadowColor = '#f00'; ctx.shadowBlur = 8; ctx.beginPath(); ctx.moveTo(px(s.ax), px(s.ay)); ctx.lineTo(px(s.bx), px(s.by)); ctx.stroke(); ctx.shadowBlur = 0; return; }   // jets continus (Vomitus…)
  const dx = s.bx - s.ax, dy = s.by - s.ay, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, TR = 0.2, q = Math.min(1, s.t / TR);
  ctx.save(); ctx.lineCap = 'round'; ctx.shadowColor = rgb(1); ctx.shadowBlur = 10;
  if(s.t < 0.07){ const k = 1 - s.t / 0.07, r = px(0.45 + 0.35 * k); ctx.fillStyle = rgb(0.85 * k); ctx.beginPath(); ctx.arc(px(s.ax + ux * 0.8), px(s.ay + uy * 0.8), r, 0, 7); ctx.fill(); }   // flamme à la bouche
  if(q < 1){
    const tail = Math.min(q, 1.8 / L), hx = s.ax + dx * q, hy = s.ay + dy * q, tx = s.ax + dx * (q - tail), ty = s.ay + dy * (q - tail), g = ctx.createLinearGradient(px(tx), px(ty), px(hx), px(hy)); g.addColorStop(0, rgb(0)); g.addColorStop(1, rgb(0.95));
    ctx.strokeStyle = g; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(px(tx), px(ty)); ctx.lineTo(px(hx), px(hy)); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px(hx), px(hy), 3.2, 0, 7); ctx.fill();   // la balle
  } else { const k = (s.t - TR) / 0.3; if(k < 1){ ctx.strokeStyle = rgb(1 - k); ctx.lineWidth = 2; ctx.fillStyle = rgb(0.35 * (1 - k)); ctx.beginPath(); ctx.arc(px(s.bx), px(s.by), 4 + k * 16, 0, 7); ctx.fill(); ctx.stroke(); } }   // impact
  ctx.restore();
}
function drawPellets(s){
  const c = SHOT_COL[s.kind] || SHOT_COL.def, rgb = a => `rgba(${c[0]},${c[1]},${c[2]},${a})`, big = s.sv === 'punt' ? 1.5 : s.sv === 'blunder' ? 1.25 : 1;
  const dx = s.bx - s.ax, dy = s.by - s.ay, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, nx = -uy, ny = ux, TR = 0.3, q = Math.min(1, s.t / TR);
  const mx = s.ax + ux * 0.9, my = s.ay + uy * 0.9;
  ctx.save(); ctx.lineCap = 'round';
  if(s.t < 0.14){ const k = 1 - s.t / 0.14, r = px(0.9 + k * 0.9) * big, g = ctx.createRadialGradient(px(mx), px(my), 0, px(mx), px(my), r); g.addColorStop(0, `rgba(255,250,210,${k})`); g.addColorStop(0.35, rgb(0.8 * k)); g.addColorStop(1, rgb(0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px(mx), px(my), r, 0, 7); ctx.fill(); }   // flamme
  if(s.t < 1.1){ const k = s.t / 1.1; ctx.fillStyle = `rgba(170,165,155,${0.4 * (1 - k)})`; ctx.beginPath(); ctx.arc(px(mx + ux * k * 2), px(my + uy * k * 2), px((0.5 + k * 1.6) * big), 0, 7); ctx.fill(); }   // fumée
  s.pellets.forEach((p, i) => {   // tous les plombs partent en même temps, chacun sur sa propre trajectoire en éventail
    const off = s.W * (p.f + p.j), ex = s.bx + nx * off, ey = s.by + ny * off;
    const fade = Math.max(0, 1 - Math.max(0, s.t - TR) / 0.45); if(fade <= 0) return;
    if(q < 1){
      const hx = mx + (ex - mx) * q, hy = my + (ey - my) * q, q0 = Math.max(0, q - 0.16), tx = mx + (ex - mx) * q0, ty = my + (ey - my) * q0;
      ctx.shadowColor = rgb(1); ctx.shadowBlur = 6; ctx.strokeStyle = rgb(0.9); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px(tx), px(ty)); ctx.lineTo(px(hx), px(hy)); ctx.stroke();
      ctx.fillStyle = i % 2 ? '#fff' : rgb(1); ctx.beginPath(); ctx.arc(px(hx), px(hy), 3.8, 0, 7); ctx.fill();
    } else { ctx.shadowBlur = 0; ctx.fillStyle = rgb(0.55 * fade); ctx.beginPath(); ctx.arc(px(ex), px(ey), 2 + (1 - fade) * 8, 0, 7); ctx.fill(); ctx.strokeStyle = `rgba(255,255,255,${0.8 * fade})`; ctx.lineWidth = 1.2; ctx.stroke(); }   // éclat individuel à l'impact
  });
  ctx.restore();
}

// Tension de la partie (0 à 1) pour la musique adaptative : proportion de pertes, avancée du scénario, bande ébranlée
function warTension(){
  if(!G || !G.units || !G.units.length || !G.maxTurns) return 0.12;
  const dead = G.units.filter(x => x.dead).length / G.units.length, prog = Math.min(1, Math.max(0, (G.turn || 0) / G.maxTurns)), shaken = (G.players || []).some(p => p.shaken) ? 0.12 : 0;
  return Math.min(1, 0.12 + 1.05 * dead + 0.25 * prog + shaken);
}

// Mot-clé Deadly (Malebranche Sword, grenade à aura démoniaque…) : affiché sur la fiche avec son effet
KW_SHORT.deadly = ['Deadly', 'r']; KW_TEXT.deadly = 'Deadly : le jet de blessure se fait avec 3D6 au lieu de 2D6 (les dés de blessure en plus ou en moins s\'ajoutent aux 3 dés, on garde les 3 meilleurs ou les 3 pires).';
