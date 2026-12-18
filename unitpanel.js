'use strict';
// ===== Fiche de figurine (colonne de droite) : armes cliquables, protections, objets, capacités, auras au survol =====

// Libellés courts des mots-clés d'arme (classe : a = attention, r = effet néfaste, g = bonus)
const KW_SHORT = {assault:['Assault', 'a'], heavy:['Heavy', 'a'], ignoreArmour:['Ignore Armour', 'r'], ignoreCover:['Ignore Cover', ''], ignoreLong:['Ignore Long', ''], fire:['Feu', 'r'], gas:['Gaz', 'r'], shrapnel:['Éclats', 'r'],
  scatter:['Dispersion', ''], critical:['Critique', 'g'], risky:['Risqué', 'a'], reload:['Reload', 'a'], block:['Parade', ''], cumbersome:['Encombrant', 'a'], shieldCombo:['Shield Combo', ''], infection:['Infection', 'r'],
  pistol:['Pistolet', ''], consumable:['Usage unique', 'a'], flamethrower:['Lance-flammes', 'r'], despatch:['Achever', ''], bayonet:['Baïonnette', '']};
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
function keywordLabel(key){return (UNIT_RULE_HELP[key]||[])[0]||(KW_SHORT[key]||[])[0]||key.replace(/([A-Z])/g,' $1').replace(/^./,c=>c.toUpperCase());}

const UNIT_RULE_HELP = {
  elite:['Élite','Cette figurine est une unité d’élite. Son mot-clé peut être vérifié dans les règles de bande et de scénario ; il ne donne pas à lui seul un bonus universel.'],
  leader:['Chef','Tant qu’elle est debout, la bande a +1D à ses tests de moral.'],
  tough:['Résistant','Le premier résultat Hors de combat de la partie devient À terre. Consultez aussi les marqueurs de sang affichés sur sa fiche.'],
  strong:['Fort','Ignore les effets de Lourd, et peut manier une arme de mêlée à 2 mains comme une arme à 1 main (sauf Encombrant).'],
  fear:['Peur','Les ennemis sans Peur ni Anti-peur ont -1D à leurs attaques de mêlée contre cette figurine. Elle ignore aussi la Peur.'],
  negateFear:['Anti-peur','Cette figurine ignore les effets de Peur.'],
  infiltrator:['Infiltrateur','Règle de déploiement spéciale : les conditions de visibilité et de distance ennemie s’appliquent au placement initial. Certains scénarios interdisent l’infiltration.'],
  fireteam:['Fireteam','Membre d’une équipe de tir. Les règles New Antioch peuvent permettre de coordonner les attaques des figurines portant ce mot-clé.'],
  artificial:['Artificiel','Mot-clé de modèle artificiel ; certaines règles et capacités le ciblent explicitement.'],
  blackGrail:['Black Grail','Mot-clé de faction utilisé par les règles du Black Grail.'],
  demonic:['Démoniaque','Cette figurine suit les règles qui ciblent les modèles démoniaques, notamment certains pouvoirs et effets.'],
  negateGas:['Anti-gaz','Cette figurine ignore les effets du gaz qui affectent normalement les modèles.'],
  negateDifficult:['Anti-terrain difficile','Le terrain difficile n’impose pas son coût de déplacement supplémentaire à cette figurine.'],
  flying:['Volant','Cette figurine suit les règles de déplacement et d’interaction réservées aux modèles volants.'],
  negateFire:['Negate Fire','Cette figurine ignore les effets du mot-clé Feu.'],
};
const STATE_RULE_HELP = {
  down:['À terre','-1D à ses jets ; +1 dé de blessure aux attaques de mêlée contre elle ; son activation s’arrête aussitôt. Elle se relève au début de sa prochaine activation avec la moitié de son mouvement (et de son bonus de charge).'],
  blood:['Marqueurs de sang','6 au maximum. À chaque jet de réussite de cette figurine, l’adversaire peut en dépenser (-1D chacun) ; sur un jet de blessure contre elle, +1 dé de blessure chacun, ou un Bloodbath.'],
  bless:['Bénédictions','6 au maximum. Chacune dépensée donne +1D à un jet de réussite ou -1 dé de blessure à un jet de blessure contre elle.'],
  inf:['Infection','Marqueurs d’infection. Ils représentent l’effet persistant des armes ou capacités infectieuses et sont résolus par les règles correspondantes.'],
  sin:['Péché','Marqueurs de Péché utilisés par la Court of the Seven-Headed Serpent, notamment pour payer certains pouvoirs goétiques.'],
  fort:['Retranché','La figurine a été fortifiée. Le marqueur indique qu’un effet de Fortify ou équivalent est actif.'],
  hidden:['Caché','La figurine bénéficie d’un effet de dissimulation. Les conditions de visibilité dépendent de la règle qui l’a cachée.'],
  sacrament:['Sacrement','Sacrement actif : le libellé indique son effet (Guidance, Wrath ou Word).'],
  aim:['Visée','Dés bonus de visée actuellement accordés au prochain tir concerné.'],
  crate:['Caisse','La figurine transporte une caisse. Le transport peut limiter ses actions et permet de l’emporter ou de la déposer selon le scénario.'],
};
function openRuleHelp(kind,key){
  let title='',body='';
  if(kind==='weapon'){
    const w=WEAPONS[key];if(!w)return;title=w.n;
    const lines=[];if(w.t==='r'||w.t==='g')lines.push(`Portée : ${w.range||'—'}″`);if(w.blast)lines.push(`Blast : ${w.blast}″`);if(w.auto)lines.push(`Automatic : ${w.auto}`);if(w.dice)lines.push(`Dés d’attaque supplémentaires : ${w.dice>0?'+':''}${w.dice}`);if(w.injD)lines.push(`Dés de blessure : ${w.injD>0?'+':''}${w.injD}`);if(w.injM)lines.push(`Modificateur de blessure en mêlée : ${w.injM>0?'+':''}${w.injM}`);if(w.cleave)lines.push(`Cleave : ${w.cleave}`);
    (w.kw||[]).forEach(k=>lines.push(`${keywordLabel(k)} : ${KW_TEXT[k]||'Mot-clé d’arme ; son effet dépend des règles correspondantes.'}`));if(w.ammo)lines.push('Special Ammunition : avant le jet de blessure, choisissez +2 dés de blessure ou Ignore Armour.');
    body=lines.join('\n');
  }else{
    const item=(kind==='keyword'?UNIT_RULE_HELP:STATE_RULE_HELP)[key]||(kind==='keyword'?[keywordLabel(key),KW_TEXT[key]||'Mot-clé indiqué sur le profil. Son effet s’applique lorsqu’une règle, une arme ou une capacité le cite.']:null);
    if(!item)return;[title,body]=item;
  }
  const panel=document.getElementById('ruleHelpPanel');if(!panel)return;
  panel.querySelector('h3').textContent=title;panel.querySelector('.rule-help-detail').textContent=body;
  panel.hidden=false;panel.querySelector('button').focus();
}
function closeRuleHelp(){const panel=document.getElementById('ruleHelpPanel');if(panel)panel.hidden=true;}
function ruleHelpAttrs(kind,key){return `onmouseenter="showRuleHelpTip(this,'${kind}','${key}')" onmouseleave="hideTip()" onclick="openRuleHelp('${kind}','${key}')" onfocus="showRuleHelpTip(this,'${kind}','${key}')" onblur="hideTip()"`}
function showRuleHelpTip(el,kind,key){
  const item=(kind==='keyword'?UNIT_RULE_HELP:STATE_RULE_HELP)[key]||(kind==='keyword'?[keywordLabel(key),KW_TEXT[key]||'Mot-clé du profil. Cliquez pour consulter le détail disponible.']:null);
  if(item)showTip(el,`<b>${esc(item[0])}</b><div>${esc(item[1])}</div><small>Cliquez pour le détail</small>`);
}
function showWeaponRuleTip(el,wid){
  const w=WEAPONS[wid];if(!w)return;const lines=[];
  if(w.t==='r'||w.t==='g')lines.push(`Portée ${w.range||'—'}″`);if(w.blast)lines.push(`Blast ${w.blast}″`);if(w.auto)lines.push(`Automatic ${w.auto}`);
  if(w.kw&&w.kw.length)lines.push(w.kw.map(k=>keywordLabel(k)).join(' · '));
  showTip(el,`<b>${esc(w.n)}</b><div>${esc(lines.join(' · ')||'Arme de mêlée')}</div><small>Cliquez pour les caractéristiques et règles</small>`);
}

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
  if(!fightable(u).length && !(typeof cacheTargets === 'function' && cacheTargets(u, 'melee').length)) return touching(u).length ? 'Bande alliée : attaque interdite' : 'Aucun ennemi au contact';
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

// Icônes gravées de la fiche (trait, couleur héritée)
const FI = (d) => `<svg class="fi" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${d}</g></svg>`;
const FICON = {
  r: FI('<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.2"/><path d="M12 1v5M12 18v5M1 12h5M18 12h5"/>'),
  m: FI('<path d="M4 4l11 11M20 4L9 15M6 15l3 3M18 15l-3 3M3 21l3-3M21 21l-3-3"/>'),
  g: FI('<circle cx="11" cy="14" r="7"/><path d="M14 7.5l2-3h3M17.5 4.5l1.5-2"/>'),
  armour: FI('<path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z"/><path d="M12 7v10M8 11h8"/>'),
  shield: FI('<path d="M5 3h14v8c0 5-3 8-7 10-4-2-7-5-7-10z"/><path d="M5 9h14"/>'),
  item: FI('<path d="M12 2l2.2 6.8H21l-5.5 4 2.1 6.7L12 15.4l-5.6 4.1 2.1-6.7L3 8.8h6.8z"/>'),
  ab: FI('<path d="M12 3v18M6 8h12"/>'),
  aura: FI('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>'),
  pow: FI('<path d="M12 2v6M12 16v6M2 12h6M16 12h6M5 5l4 4M15 15l4 4M19 5l-4 4M9 15l-4 4"/>'),
};

// Ligne d'arme : surlignée et cliquable si utilisable, en noir et blanc (avec la raison) sinon
function weaponRow(u, wid, kind, inter){
  const w = WEAPONS[wid]; if(!w || (wid === 'unarmed' && u.melee.length > 1)) return '';
  const m = G && G.mode, why = inter ? (kind === 'm' ? meleeWhy(u) : rangedWhy(u, wid)) : '', ok = inter && !why;
  const dd = (kind === 'm' ? u.mD : u.rD) + (w.dice || 0), sel = inter && m && ((kind === 'm' && m.type === 'fight') || (kind !== 'm' && m.type === 'shoot' && m.wid === wid));
  const vals = [w.range ? `${w.range}″` : (kind === 'm' ? 'mêlée' : ''), w.blast ? `Ø ${w.blast}″` : '', `<em>${modStr(dd)}</em>`, w.injD ? `${w.injD > 0 ? '+' : ''}${w.injD} bless.` : ''].filter(Boolean).join(' · ');
  const kws = [(w.ammo ? `<button class="wkw r rule-chip" onclick="event.stopPropagation();openRuleHelp('weapon',${esc(JSON.stringify(wid))})" title="Voir les règles de cette arme">+2 bless. ou Ign. armure</button>` : ''), ...(w.kw || []).map(k => { const s = KW_SHORT[k]||['','']; return `<button class="wkw ${s[1]} rule-chip" onclick="event.stopPropagation();openRuleHelp('keyword','${k}')" onmouseenter="showRuleHelpTip(this,'keyword','${k}')" onmouseleave="hideTip()" title="${esc(KW_TEXT[k] || '')}">${esc(keywordLabel(k))}</button>`; })].filter(Boolean).join('<span class="wsep">, </span>');
  const label = kind === 'm' ? 'Combattre' : (kind === 'g' ? 'Lancer' : 'Tirer');
  const hov = inter && kind !== 'm' ? ` onmouseover="weaponHover(${u.id},${esc(JSON.stringify(wid))})" onmouseout="weaponHoverEnd()"` : '';
  const click = ok ? `onclick="${kind === 'm' ? "UI.mode('fight')" : `UI.shoot(${esc(JSON.stringify(wid))})`}"` : '';
  const ico = kind === 'm' ? '⚔' : kind === 'g' ? '💣' : '🎯';
  return `<div class="wp ${kind === 'm' ? 'mel' : 'rng'}${ok ? ' on' : ''}${sel ? ' sel' : ''}${inter && !ok ? ' off' : ''}" ${click}${hov} title="${esc(why || (KW_TEXT[(w.kw || [])[0]] || ''))}">
    <span class="wic">${FICON[kind] || FICON.r}</span><div class="wt"><div class="wn"><span class="wname"><button class="weapon-info" onclick="event.stopPropagation();openRuleHelp('weapon',${esc(JSON.stringify(wid))})" onmouseenter="showWeaponRuleTip(this,${esc(JSON.stringify(wid))})" onmouseleave="hideTip()" title="Détails de l’arme">ⓘ</button> ${esc(w.n)}</span><span class="wv">${vals}</span></div>${(inter && why) || kws ? `<div class="wd">${inter && why ? esc(why) : kws}</div>` : ''}</div>
    ${inter ? `<span class="go">${label}${ok ? ' ▸' : ''}</span>` : ''}</div>`;
}

function unitCard(u, inter){
  const col = OWNER_COL[u.side], F = FACTIONS[SETUP[u.side].fid] || {arm:{}};
  const kws = [...u.kw].filter(k => !['antioch', 'heretic'].includes(k)).map(k => ({key:k,label:keywordLabel(k)}));
  const stateTag=(key,label,cls='')=>`<button class="tag rule-chip ${cls}" ${ruleHelpAttrs('state',key)}>${label}</button>`;
  const tags = (u.down ? stateTag('down','À TERRE','dn') : '') + (u.blood ? stateTag('blood',`🩸 ${u.blood}`,'bl') : '') + (u.bless ? stateTag('bless',`✨ ${u.bless}`,'bs') : '') + (u.inf ? stateTag('inf',`🦠 ${u.inf}`) : '') + (u.sin ? stateTag('sin',`☠ Péché ${u.sin}`) : '')
    + (u.fort ? stateTag('fort','Retranché') : '') + (u.hidden ? stateTag('hidden','Caché') : '') + (u.sac ? stateTag('sacrament','Sacrement : ' + ({guided:'+1D tir', wrath:'Blast 2 + Éclats', word:'+1 dé blessure'}[u.sac.k])) : '') + (u.aim ? stateTag('aim',`Visée +${u.aim}D`) : '') + (u.carry||u.carryingCrate ? stateTag('crate','📦 caisse') : '');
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
  const protHTML = prot.map(p => `<div class="irow"${auraAttrs(u, p.r, p.name)}><span class="iic p">${FICON[p.cat] || FICON.armour}</span><div><div class="it"><span>${esc(p.name)}</span>${p.cat === 'armour' ? `<span class="iv">Armure ${armTotal(u)}</span>` : ''}${p.r ? `<span class="iv a">◎ ${p.r}″</span>` : ''}</div>${p.desc ? `<div class="id">${esc(p.desc)}</div>` : ''}</div></div>`).join('');
  const objHTML = objs.map(o => `<div class="irow"${auraAttrs(u, o.r, o.name)}><span class="iic o">${FICON.item}</span><div><div class="it"><span>${esc(o.name)}</span>${o.r ? `<span class="iv a">◎ ${o.r}″</span>` : ''}</div>${o.desc ? `<div class="id">${esc(o.desc)}</div>` : ''}</div></div>`).join('');
  // capacités (règles du modèle) et pouvoirs goétiques
  const abil = (u.def.abilList || []).filter(([n]) => n).map(([n, d]) => { const r = auraRadius(d); return `<div class="irow"${auraAttrs(u, r, n)}><span class="iic a">${r ? FICON.aura : FICON.ab}</span><div><div class="it"><span>${esc(n)}</span>${r ? `<span class="iv a">◎ ${r}″</span>` : ''}</div><div class="id">${esc(d)}</div></div></div>`; }).join('');
  const pow = [...(u.powers || [])].map(p => { const t = typeof powerText === 'function' ? powerText(p) : '', r = auraRadius(t); return `<div class="irow"${auraAttrs(u, r, displayPower(p))}><span class="iic a">${FICON.pow}</span><div><div class="it"><span>${esc(displayPower(p))}</span><span class="iv">goétique</span>${r ? `<span class="iv a">◎ ${r}″</span>` : ''}</div><div class="id">${esc(t.slice(0, 220))}</div></div></div>`; }).join('');
  const nCap = (u.def.abilList || []).filter(([n]) => n).length + (u.powers ? u.powers.size : 0);
  const st = (k, v) => `<div><small>${k}</small><b>${v}</b></div>`;
  return `<div class="fiche" style="--side:${col}">
    <div class="fch"><div class="fhd"><div class="fnm">${esc(u.name)}</div><div class="fcost">${u.cost} ducats</div></div>
      ${u.def.img ? `<img class="cimg" src="${IMG_BASE}${u.def.img}" alt="${esc(u.name)}" data-initials="${portraitInitials(u.name)}" onerror="imageFallback(this)">` : `<span class="cimg portrait-fallback">${portraitInitials(u.name)}</span>`}</div>
    ${kws.length ? `<div class="fkw">${kws.map(k => `<button class="kwp rule-chip" ${ruleHelpAttrs('keyword',k.key)}>${esc(k.label)}</button>`).join('')}</div>` : ''}
    <div class="fst">${st('Mvt', unitMove(u) + '″')}${st('Tir', modStr(u.rD))}${st('Mêlée', modStr(u.mD))}${st('Armure', armTotal(u))}</div>
    ${tags ? `<div class="mk">${tags}</div>` : ''}
    ${weapons ? `<div class="fsec">Armes${inter ? '<small> · cliquez pour agir</small>' : ''}</div>${weapons}` : ''}
    ${protHTML ? `<div class="fsec">Protection</div>${protHTML}` : ''}
    ${objHTML ? `<div class="fsec">Objets</div>${objHTML}` : ''}
    ${nCap ? `<details class="fcap" open><summary>Capacités (${nCap})</summary>${abil}${pow}</details>` : ''}
  </div>`;
}

// ---------- Survol d'une arme de tir : portée et ce que le modèle voit dans cette portée (dessiné dans draw()) ----------
function weaponHover(uid, wid){ if(G) G.hoverWeapon = {uid, wid}; }
function weaponHoverEnd(){ if(G) G.hoverWeapon = null; }

// ---------- Conditions de gain de VP du scénario (rappel au-dessus des Hauts Faits) ----------
const SCN_VP = {
  betrayal:['Chaque fin de tour : <b>1 VP</b> en alliance mutuelle, <b>1 VP</b> par attaque qui met un ennemi hors de combat', '<b>2 VP</b> avec un modèle à 6″ du centre, <b>+3 VP</b> avec plus de modèles que quiconque à 3″ du centre', '<b>+1 VP</b> par Haut Fait à la fin de la partie', 'Cinq tours · victoire immédiate si toutes les autres bandes ont fui'],
  looters:['<b>1 VP</b> par caisse pillée, <b>2 VP</b> par caisse détruite, <b>3 VP</b> par caisse emportée dans sa zone', '<b>+1 VP</b> par Haut Fait accompli à la fin de la partie', 'Quatre tours · victoire immédiate si toutes les autres bandes fuient'],
  claim:['<b>2 VP</b> par objectif contrôlé à chaque fin de tour', '<b>+1 VP</b> par Haut Fait accompli', 'Victoire immédiate si l\'adversaire n\'a plus de modèle ou fuit'],
  supply:['<b>Attaquant</b> : 1 VP par caisse détruite', '<b>Défenseur</b> : 2 VP par caisse intacte', '<b>1 VP</b> par ennemi hors de combat, <b>+1 VP</b> par Haut Fait'],
  train:['<b>3 VP</b> par caisse emportée hors du plateau', '<b>2 VP</b> par caisse détruite, <b>1 VP</b> par caisse pillée', '<b>+1 VP</b> par Haut Fait accompli'],
  breathe:['Tranchées de 6″+ : défenseur 1/2 VP, attaquant 2/3 VP, à chaque tour', '+2 VP par bunker détruit par une Demo Charge', 'Fin de partie : +4 VP par bunker contrôlé, +1 VP par Haut Fait'],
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
// Planches rendues dans Blender (tools/fx/shotgun.py → models3d/shotgun_fx.js), vues de dessus, chargées à la demande.
// Tant qu'elles ne sont pas là (ou hors serveur sans le fichier), la gerbe garde le dessin à la main (drawPelletsFlat).
const ShotgunFx = (() => {
  const img = {}; let asked = false;
  function load(){
    if(asked) return; asked = true;
    const take = () => Object.entries(window.FX_SHEETS || {}).forEach(([k, m]) => { if(!/^shotgun_/.test(k) || img[k]) return; const im = new Image(); im.onload = () => { img[k] = {im, m}; }; im.src = m.src; });
    if(window.FX_SHEETS && window.FX_SHEETS.shotgun_muzzle) return take();
    const sc = document.createElement('script'); sc.src = 'models3d/shotgun_fx.js'; sc.onload = take; document.head.appendChild(sc);
  }
  // Image i de la planche k, la bouche (ax) posée en (x, y) pouces, tournée de ang, à l'échelle sc
  function put(k, i, x, y, ang, sc, alpha){
    const e = img[k]; if(!e || alpha <= 0) return; const m = e.m; i = Math.max(0, Math.min(m.n - 1, i | 0));
    const c = i % m.cols, r = (i / m.cols) | 0, w = px(m.wi * sc), h = px(m.hi * sc);
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(px(x), px(y)); ctx.rotate(ang); ctx.drawImage(e.im, c * m.fw, r * m.fh, m.fw, m.fh, -m.ax * w, -h / 2, w, h); ctx.restore();
  }
  // Instant t (s) d'une planche animée : image courante, et la suivante en fondu par-dessus pour adoucir le pas des images
  function play(k, t, x, y, ang, sc, alpha = 1){
    const e = img[k]; if(!e || t < 0) return; const m = e.m, u = t / m.dur * m.n; if(u >= m.n) return;
    const i = Math.floor(u), fr = u - i, fade = alpha * Math.min(1, (m.n - u) / 1.5);   // les dernières images s'effacent
    put(k, i, x, y, ang, sc, fade); if(i + 1 < m.n) put(k, i + 1, x, y, ang, sc, fade * fr);
  }
  window.addEventListener('load', () => setTimeout(load, 2500));
  return {load, put, play, ready: k => { load(); return !!img[k]; }};
})();
const SHOT_TINT = {red:'hue-rotate(-28deg) saturate(1.7)', green:'hue-rotate(95deg) saturate(1.5)'};   // flamme démoniaque, salve du Graal
function drawPellets(s){
  if(!ShotgunFx.ready('shotgun_muzzle') || !ShotgunFx.ready('shotgun_pellet') || !ShotgunFx.ready('shotgun_hit')) return drawPelletsFlat(s);
  const punt = s.sv === 'punt' && ShotgunFx.ready('shotgun_punt'), big = {punt:punt ? 1 : 1.7, blunder:1.45, hpump:1.3, auto:1.1}[s.sv] || 1.2;
  const dx = s.bx - s.ax, dy = s.by - s.ay, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, nx = -uy, ny = ux, TR = 0.3, q = Math.min(1, s.t / TR);
  const mx = s.ax + ux * 0.9, my = s.ay + uy * 0.9, ang = Math.atan2(dy, dx), pb = s.sv === 'punt' ? 1.35 : s.sv === 'blunder' ? 1.15 : 1;
  ctx.save(); if(SHOT_TINT[s.kind]) ctx.filter = SHOT_TINT[s.kind];
  s.pellets.forEach((p, i) => {   // tous les plombs partent en même temps ; à l'arrivée, chacun soulève sa motte de terre
    const off = s.W * (p.f + p.j), ex = s.bx + nx * off, ey = s.by + ny * off, pa = Math.atan2(ey - my, ex - mx), d = Math.hypot(ex - mx, ey - my);
    if(q < 1){ const hx = mx + (ex - mx) * q, hy = my + (ey - my) * q; ShotgunFx.put('shotgun_pellet', 0, hx, hy, pa, pb * Math.min(1, d * q / 1.3 + .25), 1); }
    else ShotgunFx.play('shotgun_hit', s.t - TR - (i % 4) * 0.015, ex, ey, pa + p.j * 4, pb * (1.6 + (i % 3) * 0.2));
  });
  ShotgunFx.play(punt ? 'shotgun_punt' : 'shotgun_muzzle', s.t, mx, my, ang, big);   // flamme et fumée par-dessus les plombs qui partent
  ctx.restore();
}
function drawPelletsFlat(s){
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
