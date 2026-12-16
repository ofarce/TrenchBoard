'use strict';
// ===== Interface : composition, rendu, entrées =====
let cv, ctx;

let deedBannerTimer=null;
const deedText=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const portraitInitials=name=>String(name||'✝').trim().split(/\s+/).filter(Boolean).slice(0,2).map(part=>part[0]).join('').toUpperCase()||'✝';
function imageFallback(img){
  if(!img || !img.parentNode)return;
  const badge=document.createElement('span');badge.className=`${img.className||''} portrait-fallback`.trim();badge.textContent=img.dataset.initials||'✝';badge.setAttribute('role','img');badge.setAttribute('aria-label',img.alt||'Portrait indisponible');img.replaceWith(badge);
}
const GUIDE_STEPS=[
  ['Composer les bandes','Choisissez les factions, puis composez chaque roster. Le bouton de validation indique les erreurs de budget, d’équipement et de limites avant de continuer.'],
  ['Choisir le scénario','Sélectionnez un scénario et sa disposition. Le bouton « Prévisualiser le terrain » lance la préparation de la table.'],
  ['Préparer le terrain','Ajoutez, déplacez ou tournez les décors si la disposition le permet, puis cliquez sur « Commencer le déploiement ».'],
  ['Déployer les figurines','Cliquez sur le plateau pour placer la figurine indiquée. Le clic droit repose la figurine en main ; le déploiement automatique est aussi disponible.'],
  ['Jouer une activation','Les activations alternent entre les bandes. Sélectionnez un modèle sur le plateau ou dans la colonne de portraits, choisissez une action autour du pion, puis cliquez sur une case ou une cible valide. Tant que l’activation est en cours, « Annuler l’action » revient sur l’état qui précédait la dernière action.'],
  ['Suivre la partie','Le journal détaille les jets et les effets. Le bouton de vue bascule en 2D ou 3D ; « Règles / simplifications » rappelle le fonctionnement simulé.']
];
let guideIndex=0;
function startTutorial(){guideIndex=0;renderTutorial();}
function renderTutorial(){
  let modal=document.getElementById('tutorialModal');
  if(!modal){modal=document.createElement('div');modal.id='tutorialModal';modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');modal.setAttribute('aria-labelledby','tutorialTitle');document.body.append(modal);}
  const [title,body]=GUIDE_STEPS[guideIndex];
  modal.innerHTML=`<div class="box"><h3 id="tutorialTitle">Guide de prise en main</h3><h4>${title}</h4><p class="guide-step">${body}</p><div class="guide-count">Étape ${guideIndex+1} sur ${GUIDE_STEPS.length} · affiché uniquement à votre demande</div><div class="btns"><button onclick="guideIndex=Math.max(0,guideIndex-1);renderTutorial()" ${guideIndex===0?'disabled':''}>← Précédent</button><button onclick="guideIndex++;guideIndex>=GUIDE_STEPS.length?closeTutorial():renderTutorial()">${guideIndex===GUIDE_STEPS.length-1?'Terminer':'Suivant →'}</button><button onclick="closeTutorial()">Fermer</button></div></div>`;
  modal.querySelector('button:not(:disabled)')?.focus();
}
function closeTutorial(){document.getElementById('tutorialModal')?.remove();}
function updateNetworkStatus(){
  const label=$('#netStatus');if(!label)return;
  const online=navigator.onLine;
  label.textContent=online?'En ligne · portraits distants disponibles':'Hors ligne · les règles et le jeu restent disponibles';
  label.classList.toggle('offline',!online);
}
function resetDeedBanners(){
  clearTimeout(deedBannerTimer);deedBannerTimer=null;
  G.deedNotifications=[];G.deedBannerActive=false;
  const banner=$('#deedBanner');if(banner){banner.classList.add('hidden');banner.replaceChildren();}
  layoutActiveBanners();
}
function layoutActiveBanners(){
  const banners=['banner','deedBanner','moraleBanner'].map(id=>$('#'+id)).filter(el=>el&&!el.classList.contains('hidden'));
  for(const el of ['banner','deedBanner','moraleBanner'].map(id=>$('#'+id)).filter(Boolean)){el.style.top='';el.style.maxHeight='';el.style.overflowY='';el.style.boxSizing='';}
  if(banners.length<2)return;
  const gap=14,pad=12,available=Math.max(120,window.innerHeight-pad*2-gap*(banners.length-1));
  let heights=banners.map(el=>el.offsetHeight),total=heights.reduce((sum,h)=>sum+h,0);
  if(total>available){const maxHeight=Math.floor(available/banners.length);banners.forEach(el=>{el.style.boxSizing='border-box';el.style.maxHeight=maxHeight+'px';el.style.overflowY='auto';});heights=banners.map(el=>el.offsetHeight);total=heights.reduce((sum,h)=>sum+h,0);}
  let top=Math.max(pad,(window.innerHeight-total-gap*(banners.length-1))/2);
  banners.forEach((el,i)=>{el.style.top=(top+heights[i]/2)+'px';top+=heights[i]+gap;});
}
function queueDeedBanner(deed,side){
  G.deedNotifications=G.deedNotifications || [];G.deedNotifications.push({deed,side});
  if(!G.deedBannerActive)showNextDeedBanner();
}
function showNextDeedBanner(){
  const game=G,banner=$('#deedBanner'),entry=game.deedNotifications.shift();
  if(!banner || !entry){game.deedBannerActive=false;return;}
  game.deedBannerActive=true;
  const kicker=document.createElement('p'),title=document.createElement('h1'),description=document.createElement('p'),score=document.createElement('p');
  kicker.className='deed-kicker';kicker.textContent='★ Haut Fait accompli ★';title.textContent=entry.deed.name;
  description.textContent=entry.deed.description;score.textContent=SETUP[entry.side].name+' : +1 VP';score.style.color=OWNER_COL[entry.side];
  banner.replaceChildren(kicker,title,description,score);banner.classList.remove('hidden');banner.style.animation='none';void banner.offsetWidth;banner.style.animation='';
  layoutActiveBanners();
  deedBannerTimer=setTimeout(()=>{
    if(G!==game)return;
    banner.classList.add('hidden');layoutActiveBanners();
    if(game.deedNotifications.length)deedBannerTimer=setTimeout(()=>{if(G===game)showNextDeedBanner();},200);
    else game.deedBannerActive=false;
  },5000);
}
function claimDeedsHTML(open=false){
  const bet=betrayalActive(),loot=lootersActive(),sup=G.scn.id==='supply',trn=G.scn.id==='train',T=bet?BETRAYAL_DEEDS:loot?LOOTER_DEEDS:G.scn.id==='claim'?CLAIM_DEEDS:sup?SUPPLY_DEEDS:trn?TRAIN_DEEDS:G.scn.id==='trench'?TRENCH_DEEDS:G.scn.id==='breathe'?BREATHE_DEEDS:null,done=(k,s)=>bet?!!G.deeds[`betrayal:${s}:${k}`]:loot?!!G.deeds[`looters:${s}:${k}`]:G.scn.id==='breathe'?breatheDeedCompleted(k,s):G.scn.id==='trench'?!!G.deeds[`trench:${s}:${k}`]:sup?supplyDeedCompleted(k,s):trn?trainDeedCompleted(k,s):claimDeedCompleted(k,s);
  if(!T || G.phase==='terrain')return '';
  const keys=Object.keys(T),counts=SETUP.map((_,side)=>keys.filter(key=>done(key,side)).length);
  return `<details ${open?'open':''}><summary>★ Hauts Faits — ${counts.map((n,s)=>`${SETUP[s].name} ${n}`).join(' · ')}</summary><p><small>${multiActive()||['trench','breathe'].includes(G.scn.id)?'+1 VP en fin de partie':'+1 VP immédiatement'}. Chaque Haut Fait ne s’accomplit qu’une fois par partie, par la première bande qui le réalise.</small></p>${keys.map(key=>{
    const d=T[key],states=SETUP.map((S,side)=>`<span style="color:${HUD_COL[side]}">${deedText(S.name)} : ${done(key,side)?'✓ +1 VP':'—'}</span>`).join(' · ');
    const manual=bet && key==='above'?`<p>Les hauteurs ne sont pas simulées : déclarez-le à la main.</p>${SETUP.map((S,side)=>`<button onclick="btDeclareAbove(${side})" ${G.phase!=='play' || G.busy || btDeedTaken('above')?'disabled':''}>Déclarer pour ${deedText(S.name)}</button>`).join('')}`:G.scn.id==='breathe' && key==='deep'?`<p>Pour les déplacements résolus manuellement :</p>${[0,1].map(side=>`<button onclick="breatheDeclareDeep(${side})" ${G.phase!=='play' || G.busy || breatheDeedCompleted('deep',side)?'disabled':''}>Déclarer pour ${deedText(SETUP[side].name)}</button>`).join('')}`:d.manual?`<p>Déclaration manuelle : les hauteurs et chutes ne sont pas simulées.</p>${[0,1].map(side=>`<button onclick="recordClaimFall(${side})" ${G.phase!=='play' || G.busy || G.act && isAI(G.act.unit.side) || claimDeedCompleted(key,side)?'disabled':''}>Déclarer pour ${deedText(SETUP[side].name)}</button>`).join('')}`:'';
    return `<div class="deed-row" data-deed="${key}"><b>${d.name}</b><p>${d.description}</p><div class="deed-states">${states}</div>${manual}</div>`;
  }).join('')}</details>`;
}

// ---------- Composition des bandes ----------
function renderBuilder(){
  const keep = {top:window.scrollY};
  $('#builder').innerHTML = SETUP.map((_,s)=>sideHTML(s)).join('');
  const bad = SETUP.some((_,s) => validate(s).errs.length);
  for(const id of ['startBtn','startBtnTop']){const button=$('#'+id);button.disabled=bad;button.title=bad?'Corrigez les erreurs de composition':'';}
  window.scrollTo(0, keep.top);
}
// ---------- Rosters favoris (localStorage) ----------
const FAV_KEY = 'tc_favs';
const FAV_HIDDEN_KEY = 'tc_favs_hidden';   // favoris du dépôt masqués sur ce navigateur
const favHidden = () => { try { const l=JSON.parse(localStorage.getItem(FAV_HIDDEN_KEY)); return Array.isArray(l)?l:[]; } catch(e){ return []; } };
const favRepo = () => (Array.isArray(window.REPO_FAVORITES)?window.REPO_FAVORITES:[]).filter(f=>f && typeof f.id==='string' && typeof f.name==='string');
// Favoris = ceux du fichier favorites.js (dépôt Git) + ceux enregistrés dans ce navigateur (un favori local de même identifiant remplace celui du dépôt)
const favLoad = () => { let local=[]; try { const list=JSON.parse(localStorage.getItem(FAV_KEY)); local=Array.isArray(list)?list.filter(f=>f && typeof f.id==='string' && typeof f.name==='string'):[]; } catch(e){}
  const hidden=new Set(favHidden()), byId=new Map(); favRepo().forEach(f=>byId.set(f.id,Object.assign({},f,{repo:true}))); local.forEach(f=>byId.set(f.id,f));
  return [...byId.values()].filter(f=>!hidden.has(f.id)); };
const favSave = list => { try { localStorage.setItem(FAV_KEY,JSON.stringify(list.filter(f=>!f.repo)));return {ok:true}; }catch(error){return {ok:false,msg:'Impossible d’enregistrer les favoris : '+error.message};} };
const favOpts = (selected='') => { const list=favLoad();return `<option value="">— choisir un roster favori${list.length?'':' (aucun)'} —</option>`+list.map(f=>`<option value="${deedText(f.id)}" ${f.id===selected?'selected':''}>★ ${deedText(f.name)} — ${deedText(FACTIONS[f.fid]?FACTIONS[f.fid].name:f.fid)}</option>`).join(''); };
function saveRosterFavorite(side,name){
  const S=SETUP[side];name=String(name || '').trim();
  if(!name)return {ok:false,msg:'Donnez un nom au favori.'};
  if(!S.roster.length)return {ok:false,msg:'Le roster est vide.'};
  const list=favLoad(),existing=list.find(f=>f.name===name),id=existing?existing.id:'f'+Date.now()+'_'+Math.random().toString(36).slice(2,8);
  const item={id,name,fid:S.fid,budget:S.budget || BUDGET,roster:JSON.parse(JSON.stringify(S.roster)),warnings:(S.importWarnings || []).slice()};
  const result=favSave(existing?list.map(f=>f===existing?item:f):[...list,item]);
  if(!result.ok)return result;
  S.favoriteId=id;if(!['import','favorite'].includes(S.rosterSource))S.rosterSource='favorite';return {ok:true,id,msg:`Favori « ${name} » enregistré.`};
}
function favAdd(side){
  const S=SETUP[side];if(!S.roster.length)return {ok:false,msg:'Le roster est vide.'};
  const name=prompt('Nom du favori :',FACTIONS[S.fid].name+' — '+validate(side).total+' d.');
  return name===null?null:saveRosterFavorite(side,name);
}
function favApply(side,id){
  const previous=JSON.parse(JSON.stringify(SETUP[side]));
  try{
    const favorite=favLoad().find(f=>f.id===id);
    if(!favorite || !FACTIONS[favorite.fid] || !Array.isArray(favorite.roster) || !favorite.roster.length)throw Error('Favori introuvable ou roster vide/invalide.');
    const roster=favorite.roster.map(entry=>{
      if(!entry || !unitDef(favorite.fid,entry.t))throw Error('Modèle inconnu dans le favori : '+(entry && entry.t));
      const copy={...newEntry(entry.t),...JSON.parse(JSON.stringify(entry))};
      for(const field of ['eq','ups','gp'])if(!Array.isArray(copy[field]))throw Error('Équipement ou améliorations invalides dans le favori.');
      return copy;
    });
    const S=SETUP[side];S.fid=favorite.fid;S.roster=roster;S.budget=Math.max(100,Number(DUCAT_LIMIT)||BUDGET);
    S.rosterSource='favorite';S.favoriteId=id;S.importWarnings=Array.isArray(favorite.warnings)?favorite.warnings.slice():[];
    const v=validate(side);S.pickMessage=`Favori « ${favorite.name} » chargé : ${roster.length} modèles, ${v.total} ducats.`+(S.importWarnings.length?' À vérifier : '+S.importWarnings.join(' · '):'');S.pickMessageError=false;
    return true;
  }catch(error){SETUP[side]={...previous,pickMessage:'Chargement impossible : '+error.message,pickMessageError:true};return false;}
}
function favDel(id){
  if(favRepo().some(f=>f.id===id)){ try{ localStorage.setItem(FAV_HIDDEN_KEY,JSON.stringify([...new Set([...favHidden(),id])])); }catch(e){} }   // un favori du dépôt est seulement masqué ici (supprimez-le dans favorites.js pour tous)
  return favSave(favLoad().filter(f=>f.id!==id));
}
// Exporte tous les favoris au format du fichier favorites.js (à placer à la racine du projet puis commiter)
function favExport(){
  const list = favLoad().map(({repo, ...f}) => f);
  const text = '// Rosters favoris versionnés avec le projet (fusionnés avec ceux du navigateur au chargement).\n// Pour les mettre à jour : dans le jeu, bouton « ⬇ Exporter les favoris » → remplacer ce fichier → git commit / push.\nwindow.REPO_FAVORITES = ' + JSON.stringify(list, null, 1) + ';\n';
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type:'text/javascript'})); a.download = 'favorites.js'; document.body.appendChild(a); a.click(); a.remove();
  return list.length;
}
function rosterEdited(side){
  SETUP[side].rosterSource=null;SETUP[side].favoriteId=null;SETUP[side].importWarnings=[];SETUP[side].pickMessage='';SETUP[side].pickMessageError=false;
}
let rosterImportDialog=null;
function closeRosterImport(){
  if(!rosterImportDialog)return;
  const {side,onKey}=rosterImportDialog;document.removeEventListener('keydown',onKey);
  const modal=$('#modal');modal.classList.add('hidden');modal.replaceChildren();modal.onclick=null;rosterImportDialog=null;
  const trigger=document.querySelector(`[data-pimport="${side}"]`);if(trigger)trigger.focus();
}
function openRosterImport(side){
  if(rosterImportDialog)closeRosterImport();
  const modal=$('#modal');
  modal.innerHTML=`<div class="box wide roster-import" role="dialog" aria-modal="true" aria-labelledby="rosterImportTitle"><button class="close-dialog" type="button" onclick="closeRosterImport()" aria-label="Fermer l’import">✕</button><h3 id="rosterImportTitle">Importer le roster — Joueur ${side+1}</h3>
    <form id="rosterImportForm"><label for="rosterImportCode">Code d’import / export texte Trench Companion</label><textarea id="rosterImportCode" spellcheck="false" placeholder="Faction: …&#10;Nom du modèle - 97D&#10;Battlekit: …"></textarea><div class="btns"><button type="submit">Importer</button><button type="button" onclick="closeRosterImport()">Fermer</button></div></form>
    <div id="rosterImportResult" class="impmsg" role="status" aria-live="polite"></div>
    <form id="importFavoriteForm" class="hidden"><label for="importFavoriteName">Nom du favori</label><input id="importFavoriteName" type="text" maxlength="120"><div class="btns"><button type="submit">★ Ajouter aux favoris</button></div><div id="importFavoriteResult" class="impmsg" role="status" aria-live="polite"></div></form></div>`;
  const onKey=event=>{
    if(event.key==='Escape'){event.preventDefault();closeRosterImport();}
    if(event.key==='Tab'){
      const nodes=modal.querySelectorAll('button:not([disabled]),textarea,input'),visible=[...nodes].filter(n=>n.getClientRects().length),first=visible[0],last=visible[visible.length-1];
      if(event.shiftKey && document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey && document.activeElement===last){event.preventDefault();first.focus();}
    }
  };
  rosterImportDialog={side,onKey};document.addEventListener('keydown',onKey);modal.onclick=event=>{if(event.target===modal)closeRosterImport();};modal.classList.remove('hidden');
  $('#rosterImportForm').onsubmit=event=>{
    event.preventDefault();const result=importWarband($('#rosterImportCode').value,side),message=$('#rosterImportResult');
    message.textContent=result.msg;message.className='impmsg '+(!result.ok?'bad':(result.warnings || []).length || (result.errors || []).length?'warn':'okm');
    $('#importFavoriteForm').classList.toggle('hidden',!result.ok);$('#importFavoriteResult').textContent='';
    if(result.ok){$('#importFavoriteName').value=result.title || FACTIONS[SETUP[side].fid].name+' — '+validate(side).total+' d.';renderPick();}
  };
  $('#importFavoriteForm').onsubmit=event=>{
    event.preventDefault();const result=saveRosterFavorite(side,$('#importFavoriteName').value),message=$('#importFavoriteResult');
    message.textContent=result.msg;message.className='impmsg '+(result.ok?'okm':'bad');if(result.ok)renderPick();
  };
  $('#rosterImportCode').focus();
}
function opt(v, label, cur){ return `<option value="${v}" ${v === cur ? 'selected' : ''}>${label}</option>`; }
function sideHTML(s){
  const S = SETUP[s], F = FACTIONS[S.fid], v = validate(s);
  const rows = S.roster.map((e, i) => rowHTML(s, i, e)).join('');
  const bySec = {}; buildable(S.fid).forEach(d => (bySec[d.sec] = bySec[d.sec] || []).push(d));
  return `<div class="side" style="border-color:${HUD_COL[s]}">
    <h2 style="color:${HUD_COL[s]}">${S.name}</h2>
    ${(S.importWarnings || []).length?`<div class="warn"><b>Import à vérifier</b><ul>${S.importWarnings.map(w=>`<li>${deedText(w)}</li>`).join('')}</ul></div>`:''}
    <div class="line">
      <b class="fname">${F.name}</b> <small style="color:var(--mut)">${F.parent ? '(' + FACTIONS[F.parent].name + ')' : ''}</small>
      <label><input type="checkbox" data-s="${s}" data-f="ai" ${S.ai ? 'checked' : ''}> IA</label>
      <label class="ck">Budget <input type="number" data-s="${s}" data-f="budget" value="${S.budget || BUDGET}" step="50" min="100" style="width:70px"></label>
      <button data-act="preset" data-s="${s}">Composition type</button>
      <button data-act="clear" data-s="${s}">Vider</button>
      <button data-act="fav" data-s="${s}" title="Enregistre ce roster dans vos favoris">★ Mettre en favori</button>
      <select data-s="${s}" data-f="favload">${favOpts()}</select>
      <button onclick="alert(favExport()+' favori(s) exporté(s) : remplacez favorites.js à la racine du projet puis commitez.')" title="Télécharge tous vos favoris dans favorites.js (à mettre dans le dépôt Git)">⬇ Exporter les favoris</button>
    </div>
    <details class="imp"><summary>Importer une bande (export du constructeur Trench Companion)</summary>
      <textarea id="imp${s}" rows="5" placeholder="Collez ici l'export du warband builder (texte ou JSON)…"></textarea>
      <button data-act="import" data-s="${s}">Importer</button> <span class="impmsg" id="impmsg${s}"></span></details>
    <details class="frules"><summary>Règles de faction (${F.rules.length})</summary><ul>${F.rules.map(r => `<li>${r}</li>`).join('')}</ul></details>
    <div class="total ${v.errs.length ? 'bad' : ''}">${v.total} / ${effBudget(S)} ducats${isPapal(S.fid) ? ' (Specialist Force : -200)' : ''}${v.glory ? ' · ' + v.glory + ((Number(GLORY_LIMIT)||0)+(isPapal(S.fid)?GLORY_CAP_PAPAL:0)>0?'/'+((Number(GLORY_LIMIT)||0)+(isPapal(S.fid)?GLORY_CAP_PAPAL:0)):'') + ' G (mercenaires)' : ''} — ${S.roster.length} modèles</div>
    <div class="adds">${Object.keys(bySec).map(sec => bySec[sec].map(d => `<button data-act="add" data-s="${s}" data-t="${d.id}" title="${(d.txt || '').replace(/"/g, '&quot;')}">+ ${d.n} (${d.cost}${d.est ? '*' : ''})</button>`).join('')).join('')}</div>
    <div class="adds merc">${mercsOf(S.fid).map(d => `<button data-act="add" data-s="${s}" data-t="${d.id.replace(/"/g, '&quot;')}" title="${(d.txt || '').replace(/"/g, '&quot;')}">+ Mercenaire : ${d.n} (${d.glory} G)</button>`).join('')}</div>
    <div class="rows">${rows}</div>
    ${v.errs.length ? `<ul class="errs">${[...new Set(v.errs)].map(e => `<li>${e}</li>`).join('')}</ul>` : ''}
  </div>`;
}
function rowHTML(s, i, e){
  const S = SETUP[s], fkey = S.fid, F = FACTIONS[fkey], def = unitDef(fkey, e.t);
  if(!def) return '';
  const f = def.fixed || {}, lock = def.lock || [], A = F.arm,replaceArmour=typeof prideCanReplaceArmour==='function'&&prideCanReplaceArmour(fkey,def);
  const sel = (cat, cur, field, none, locked) => {
    const o = [opt('', none, cur || '')], seen = new Set();
    (A[cat] || []).forEach(it => { if(seen.has(it.id) || !itemAllowed(it, def, cat, fkey, e.ups)) return; seen.add(it.id);
      const w = (WEAPONS[it.id] || ARMOURS[it.id] || SHIELDS[it.id] || {n:it.n}); o.push(opt(it.id, `${it.n}${it.tag ? ' [' + it.tag + ']' : ''} (${it.c}${it.glory ? ' G' : ''}${it.est ? "*" : ""}${it.lim ? ', max ' + it.lim : ''})`, cur || '')); });
    if(cur && !seen.has(cur)) o.push(opt(cur, `${(WEAPONS[cur] || ARMOURS[cur] || SHIELDS[cur] || {n:cur}).n} (intégrée)`, cur));   // arme du profil, hors armurerie (ex. Catherine Wheel de l'Anchorite)
    return `<select data-s="${s}" data-i="${i}" data-f="${field}" ${locked ? 'disabled' : ''}>${o.join('')}</select>`;
  };
  const eqSel = (() => { const o = [`<option value="">+ équipement…</option>`]; const seen = new Set(); (A.equip || []).forEach(it => { if(seen.has(it.id) || e.eq.includes(it.id) || (f.equip || []).includes(it.id) || !itemAllowed(it, def, 'equip', fkey, e.ups)) return; seen.add(it.id); o.push(`<option value="${it.id}">${it.n}${it.tag ? ' [' + it.tag + ']' : ''} (${it.c}${it.glory ? ' G' : ''})${MANUAL_EFFECT_ITEMS.test(it.n) ? ' — effet manuel' : ''}</option>`); });
    return `<select data-s="${s}" data-i="${i}" data-f="eqadd" ${lock.includes('equip') ? 'disabled' : ''}>${o.join('')}</select>`; })();
  const eqName = id => { const n = ((A.equip || []).find(x => x.id === id) || {n:id}).n; return MANUAL_EFFECT_ITEMS.test(n) ? `${n} <small title="Effet non simulé : à appliquer à la main">(effet manuel)</small>` : n; };
  const chips = [...(f.equip || []).map(id => `<span class="chip fx">${eqName(id)}</span>`), ...e.eq.map(id => `<span class="chip">${eqName(id)} <button class="x" data-act="eqdel" data-s="${s}" data-i="${i}" data-id="${id}">✕</button></span>`)].join('');
  const mkUp = u => {
    if(/legionnaire/i.test(u.n)) return `<select data-s="${s}" data-i="${i}" data-f="leg">${opt('', 'Trooper', e.leg)}${opt('r', `${u.n} +1D Tir (+${u.c})`, e.leg)}${opt('m', `${u.n} +1D Mêlée (+${u.c})`, e.leg)}</select>`;
    return `<label class="ck" title="${u.text.replace(/"/g, '&quot;')}"><input type="checkbox" data-s="${s}" data-i="${i}" data-f="up" data-n="${u.n.replace(/"/g, '&quot;')}" ${e.ups.includes(u.n) ? 'checked' : ''}> ${u.n} (+${u.c})</label>`;
  };
  const ups = def.up.filter(u => !u.rule).map(mkUp).join(' ') + (def.up.some(u => u.rule) ? `<details class="ruleups"><summary>Règles de faction (${def.up.filter(u => u.rule).length})</summary>${def.up.filter(u => u.rule).map(mkUp).join(' ')}</details>` : '');
  const ftLimit = fireteamLimit(fkey, S.roster);
  const ft = ftLimit ? `<select data-s="${s}" data-i="${i}" data-f="ft">${opt('', 'Sans Fireteam', e.ft)}${[...FT_LETTERS].slice(0, ftLimit).map(k => opt(k, 'Fireteam ' + k + (isHoundTeam(fkey, S.roster, k) ? ' (Loyal Hound)' : ''), e.ft)).join('')}</select>` : '';
  const meleeLocked = lock.includes('melee');
  return `<div class="row">
    <div class="rn">${def.img ? `<img class="timg" src="${IMG_BASE}${def.img}" alt="" data-initials="${portraitInitials(def.n)}" loading="lazy" onerror="imageFallback(this)">` : ''}<b>${def.n}</b> <span class="c">${def.merc ? def.glory + ' G' : entryCost(fkey, e) + ' d.' + (def.glory ? ' + ' + def.glory + ' G' : '')}</span> <button class="x" data-act="del" data-s="${s}" data-i="${i}">✕</button></div>
    <div class="rs">
      ${sel('ranged', f.ranged || e.ranged, 'ranged', '— sans arme à distance —', !!f.ranged || lock.includes('ranged'))}
      ${(!f.ranged && !lock.includes('ranged') && oneHandRanged(e.ranged)) ? ranged2Sel(s, i, e, def, A) : ''}
      ${sel('melee', f.melee || e.melee1, 'melee1', f.melee0 ? '(Pelle)' : '— mains nues —', !!f.melee || meleeLocked)}
      ${!f.melee && !meleeLocked ? sel('melee', e.melee2, 'melee2', '— 2e arme de mêlée —', false) : f.melee2 ? sel('melee', f.melee2, 'melee2', '', true) : ''}
      ${!f.melee && !meleeLocked && /^Desecrated Saint/.test(def.n) ? sel('melee', e.melee3, 'melee3', '— 3e arme de mêlée —', false) : ''}
      ${sel('armour', f.armour && !replaceArmour ? '' : e.armour, 'armour', f.armour ? `(intégrée : ${(ARMOURS[f.armour] || {n:f.armour}).n})` : '— sans armure —', !replaceArmour && (!!f.armour || lock.includes('armour')))}
      ${sel('shield', e.shield === 'none' ? '' : e.shield, 'shield', '— sans bouclier —', lock.includes('shield'))}
      ${sel('gren', f.gren || e.gren, 'gren', '— sans grenade —', !!f.gren || lock.includes('gren'))}
      ${eqSel} ${ups} ${ft}
    </div>${gpHTML(s, i, e, def, fkey)}${chips ? `<div class="chips">${chips}</div>` : ''}</div>`;
}
function ranged2Sel(s, i, e, def, A){
  const o = [opt('', '— 2e arme à distance (1 main) —', e.ranged2 || '')], seen = new Set();
  (A.ranged || []).forEach(it => { if(seen.has(it.id) || !oneHandRanged(it.id) || !itemAllowed(it, def, 'ranged', SETUP[s].fid)) return; seen.add(it.id); o.push(opt(it.id, `${it.n}${it.tag ? ' [' + it.tag + ']' : ''} (${it.c}${it.glory ? ' G' : ''}${it.lim ? ', max ' + it.lim : ''})`, e.ranged2 || '')); });
  return `<select data-s="${s}" data-i="${i}" data-f="ranged2">${o.join('')}</select>`;
}
function gpHTML(s, i, e, def, fkey){
  const list = goeticFor(fkey, def), extra = (e.eq || []).some(id => /koraktor/.test(id)) ? 1 : 0, baseMax = (def.gmax || 0) + extra;
  const blackHeartSlot = !baseMax && !extra && list.some(p => pn(p.n) === pn('Black Heart'));
  const max = baseMax + (blackHeartSlot ? 1 : 0); if(!max && !list.length) return '';
  const all = blackHeartSlot ? list.filter(p => pn(p.n) === pn('Black Heart')) : extra ? (FACTIONS[fkey].goetic || []) : list; const seen = new Set();
  return `<div class="gp"><b>Pouvoirs goétiques (${(e.gp || []).length}/${max})</b> ${all.filter(p => !seen.has(p.n) && seen.add(p.n)).map(p => `<label title="${p.text.replace(/"/g, '&quot;')}"><input type="checkbox" data-s="${s}" data-i="${i}" data-f="gp" data-n="${p.n.replace(/"/g, '&quot;')}" ${(e.gp || []).includes(p.n) ? 'checked' : ''}> ${p.n}${p.spell ? ' ✦' + p.spell : ''} (+${p.c}${p.lim ? ', max ' + p.lim : ''})</label>`).join('')}</div>`;
}
function builderEvents(){
  const b = $('#builder');
  b.addEventListener('click', ev => {
    const t = ev.target.closest('button'); if(!t || !t.dataset.act) return; const s = +t.dataset.s, S = SETUP[s];
    if(t.dataset.act === 'add') S.roster.push(newEntry(t.dataset.t));
    if(t.dataset.act === 'del') S.roster.splice(+t.dataset.i, 1);
    if(t.dataset.act === 'eqdel'){ const e = S.roster[+t.dataset.i]; e.eq = e.eq.filter(x => x !== t.dataset.id); }
    if(t.dataset.act === 'preset') S.roster = presetRoster(S.fid);
    if(t.dataset.act === 'clear') S.roster = [];
    if(t.dataset.act === 'fav'){const result=favAdd(s);if(result && !result.ok)alert(result.msg);renderBuilder();return;}
    if(t.dataset.act === 'import'){ const r = importWarband($('#imp' + s).value, s); renderBuilder(); const m = $('#impmsg' + s); m.textContent = r.msg; m.className = 'impmsg ' + (!r.ok?'bad':(r.warnings || []).length || (r.errors || []).length?'warn':'okm'); return; }
    rosterEdited(s);renderBuilder();
  });
  b.addEventListener('change', ev => {
    const t = ev.target; const f = t.dataset.f; if(!f) return; const s = +t.dataset.s, S = SETUP[s];
    if(f === 'ai') S.ai = t.checked;
    else if(f === 'favload'){if(t.value && !favApply(s,t.value))alert(SETUP[s].pickMessage);}
    else if(f === 'budget') S.budget = Math.max(100, +t.value || BUDGET);
    else {
      rosterEdited(s);const e = S.roster[+t.dataset.i];
      if(f === 'gp'){ const n = t.dataset.n.replace(/&quot;/g, '"'); e.gp = (e.gp || []).filter(x => x !== n); if(t.checked) e.gp.push(n); }
      else if(f === 'up'){ const n = t.dataset.n.replace(/&quot;/g, '"'); e.ups = e.ups.filter(x => x !== n); if(t.checked) e.ups.push(n); }
      else if(f === 'eqadd'){ if(t.value) e.eq.push(t.value); }
      else if(f === 'leg'){ e.leg = t.value; }
      else { e[f] = t.value; if(f === 'ranged' && !oneHandRanged(t.value)) e.ranged2 = ''; }
    }
    renderBuilder();
  });
}

// ---------- Écran 1 : choix des factions (joueur à gauche, adversaire à droite) ----------
function factionGroups(){
  const groups = FACTION_ORDER.filter(k => !FACTIONS[k].parent);
  return groups.sort((a, b) => FACTIONS[a].name.localeCompare(FACTIONS[b].name));
}
// Factions vérifiées et déboguées ; les autres sont en cours
const VERIFIED = new Set(['fc_cultoftheblackgrail_fv_dirgeofthegreathegemon', 'fc_newantioch_fv_papalstatesinterventionforce', 'fc_hereticlegion_fv_knightsofavarice', 'fc_cf_processionofthesacredaffliction', 'fc_courtofthesevenheadedserpent_fv_fleshdivanoflust']);
const fmark = k => VERIFIED.has(k) ? ' (vérifiée)' : ' (en cours)';
const subsOf = g => FACTION_ORDER.filter(k => FACTIONS[k].parent === g);
function pickRostersLoaded(){return SETUP.every(S=>['import','favorite'].includes(S.rosterSource) && S.roster.length);}
function pickRostersReady(){return pickRostersLoaded() && SETUP.every((_,side)=>!validate(side).errs.length && !(SETUP[side].importWarnings || []).length);}
// Nom court et figure de proue de chaque faction de base (images hud/*.webp : rendus des modèles 3D du jeu)
const PICK_LOOK={fc_newantioch:['New Antioch','antioch'],fc_hereticlegion:['Heretic Legion','legion'],fc_cultoftheblackgrail:['Black Grail','grail'],fc_courtofthesevenheadedserpent:['Seven-Headed Serpent','court'],fc_ironsultanate:['Iron Sultanate','sultanate'],fc_trenchpilgrim:['Trench Pilgrims','pilgrims'],fc_cf_processionofthesacredaffliction:['Sacred Affliction','affliction'],fc_cf_hereticnavalraiders:['Naval Raiders','raiders']};
let PICK_SIDE=0;   // joueur dont le bandeau des factions change la bande
function renderPick(){
  if(PICK_SIDE>=SETUP.length)PICK_SIDE=0;
  const tint=side=>HUD_COL[side],groupOf=S=>FACTIONS[S.fid].parent || FACTIONS[S.fid].key;
  const col=side=>{
    const S=SETUP[side],F=FACTIONS[S.fid],group=groupOf(S),subs=subsOf(group),loaded=S.roster.length>0,look=PICK_LOOK[group]||[FACTIONS[group].name,''],title=F.parent?F.name:look[0];
    const sOpts=`<option value="${group}" ${S.fid===group?'selected':''}>Bande de base${fmark(group)}</option>`+subs.map(key=>`<option value="${key}" ${key===S.fid?'selected':''}>${deedText(FACTIONS[key].name)}${fmark(key)}</option>`).join('');
    const gallery=loaded?S.roster.map(entry=>({def:unitDef(S.fid,entry.t),cost:unitDef(S.fid,entry.t).merc?unitDef(S.fid,entry.t).glory:entryCost(S.fid,entry)})):F.units.filter(def=>!def.merc).map(def=>({def,cost:def.cost}));
    const units=gallery.map(({def,cost})=>{const tip=`${def.n}, ${cost}${def.est?'*':''} ${def.merc?'gloire':'ducats'}${!def.merc&&def.glory?` + ${def.glory} gloire`:''}`.replace(/"/g,'&quot;');return `<span class="pu" title="${tip}">${def.img?`<img src="${IMG_BASE}${def.img}" alt="${tip}" data-initials="${portraitInitials(def.n)}" loading="lazy" onerror="imageFallback(this)">`:`<span class="portrait-fallback">${portraitInitials(def.n)}</span>`}<small>${!def.merc&&!cost&&def.glory?def.glory:cost}${def.merc||(!cost&&def.glory)?' G':def.est?'*':''}</small></span>`;}).join('');
    const validation=loaded?validate(side):null,warns=(S.importWarnings || []).filter(w=>!(S.pickMessage || '').includes(w));
    return `<section class="pcol${side===PICK_SIDE?' active':''} ${side%2?'r':'l'}" style="--oc:${tint(side)}" aria-label="Joueur ${side+1}">
      ${look[1]?`<img class="plead" src="hud/${look[1]}.webp" alt="">`:''}
      <div class="phead"><div class="pwho"><button type="button" class="pside" data-pside="${side}" aria-pressed="${side===PICK_SIDE}" title="Le bandeau du bas change la faction de ce joueur">Joueur ${side+1}</button><label class="ck"><input type="checkbox" data-ps="${side}" data-pf="ai" ${S.ai?'checked':''}> Contrôlé par l’IA</label></div>
      <h2 style="--fs:${title.length>26?34:title.length>18?44:64}px">${deedText(title)}</h2><p>${F.parent?'Variante de '+deedText(FACTIONS[F.parent].name):F.name===title?'Bande de base':deedText(F.name)+', bande de base'}</p></div>
      <div class="pbody">
      <div class="pick-roster-summary">${loaded?`<b>${validation.total}</b> / ${effBudget(S)} ducats, ${S.roster.length} modèles <small>(${S.rosterSource==='favorite'?'favori chargé':S.rosterSource==='import'?'roster importé':'roster en cours'})</small>`:`${gallery.length} profils disponibles, coût en ducats`}</div>
      ${S.pickMessage?`<div class="pick-roster-message ${S.pickMessageError?'bad':(S.importWarnings || []).length?'warn':'okm'}" role="status">${deedText(S.pickMessage)}</div>`:''}
      ${warns.length?`<ul class="warn pick-roster-message">${warns.map(w=>`<li>${deedText(w)}</li>`).join('')}</ul>`:''}
      ${validation && validation.errs.length?`<ul class="errs">${validation.errs.map(error=>`<li>${deedText(error)}</li>`).join('')}</ul>`:''}
      <div class="punits">${units}</div>
      <div class="pick-actions"><label>Variante <select data-ps="${side}" data-pf="sub">${sOpts}</select></label>
        <label>Favoris <select data-ps="${side}" data-pf="fav">${favOpts(S.favoriteId)}</select></label>
        <button data-pimport="${side}">Importer</button>${loaded?`<button data-pfavadd="${side}">Ajouter aux favoris</button>`:''}
        <details class="pmore"><summary>Règles et favoris</summary><div><b>Règles de la bande (${F.rules.length})</b><ul class="prules">${F.rules.map(rule=>`<li>${rule}</li>`).join('')}</ul><button data-pdel="${side}" title="Supprimer le favori sélectionné">Supprimer le favori</button> <button onclick="alert(favExport()+' favori(s) exporté(s) : remplacez favorites.js à la racine du projet puis commitez.')" title="Télécharge tous vos favoris dans favorites.js (à mettre dans le dépôt Git)">Exporter les favoris</button></div></details></div></div></section>`;
  };
  $('#pickrail').innerHTML=`<span class="prlab" style="color:${tint(PICK_SIDE)}">Faction du<br><b>joueur ${PICK_SIDE+1}</b></span>`+Object.keys(PICK_LOOK).filter(k=>FACTIONS[k]).concat(factionGroups().filter(k=>!PICK_LOOK[k])).map(key=>{
    const owners=SETUP.map((S,side)=>groupOf(S)===key?side:-1).filter(side=>side>=0);
    return `<button type="button" data-prail="${key}" class="${owners.length?'on':''}" aria-pressed="${groupOf(SETUP[PICK_SIDE])===key}" style="--bar:${owners.length?`linear-gradient(90deg,${owners.map((o,i)=>`${tint(o)} ${i*100/owners.length}% ${(i+1)*100/owners.length}%`).join(',')})`:'linear-gradient(#4b585a,#4b585a)'}">${deedText((PICK_LOOK[key]||[FACTIONS[key].name])[0])}</button>`;}).join('');
  $('#pickgrid').className=SETUP.length===2?'duel':'many';
  $('#pickgrid').innerHTML=SETUP.map((_,side)=>col(side)).join('');
  const loaded=pickRostersLoaded(),ready=loaded && pickRostersReady(),button=$('#pickScenarioBtn');
  button.classList.toggle('hidden',!loaded);button.disabled=!ready;$('#pickBtn').classList.toggle('second',loaded);button.title=loaded && !ready?'Vérifiez les erreurs ou avertissements dans la composition des bandes.':'';
  $('#pickReadyMessage').textContent=loaded && !ready?'Vérifiez les erreurs ou avertissements dans la composition des bandes avant de passer au scénario.':'';
}
function pickEvents(){
  $('#pickrail').addEventListener('click',event=>{
    const key=event.target.closest('[data-prail]')?.dataset.prail;if(!key)return;
    const S=SETUP[PICK_SIDE];if((FACTIONS[S.fid].parent || S.fid)===key)return;
    S.fid=key;S.roster=[];rosterEdited(PICK_SIDE);renderPick();$('#pickrail').querySelector(`[data-prail="${key}"]`)?.focus();
  });
  $('#pickgrid').addEventListener('click',event=>{
    const button=event.target.closest('button');if(!button)return;
    if(button.dataset.pside!==undefined){PICK_SIDE=+button.dataset.pside;renderPick();return;}
    if(button.dataset.pimport!==undefined){openRosterImport(+button.dataset.pimport);return;}
    if(button.dataset.pfavadd!==undefined){const side=+button.dataset.pfavadd,result=favAdd(side);if(result){SETUP[side].pickMessage=result.msg;SETUP[side].pickMessageError=!result.ok;renderPick();}return;}
    if(button.dataset.pdel!==undefined){
      const side=+button.dataset.pdel,select=$('#pickgrid').querySelector(`select[data-ps="${side}"][data-pf="fav"]`);
      if(select.value && confirm('Supprimer ce favori ?')){const result=favDel(select.value);if(!result.ok){SETUP[side].pickMessage=result.msg;SETUP[side].pickMessageError=true;}renderPick();}
    }
  });
  $('#pickgrid').addEventListener('change',event=>{
    const t=event.target,side=+t.dataset.ps,field=t.dataset.pf;if(field===undefined)return;
    if(field==='fav'){if(t.value){favApply(side,t.value);renderPick();}return;}
    if(field==='ai'){SETUP[side].ai=t.checked;return;}
    if(field==='sub'){SETUP[side].fid=t.value;SETUP[side].roster=[];rosterEdited(side);renderPick();}
  });
}
function setPlayerNames(){SETUP.forEach((S,side)=>{S.name='Joueur '+(side+1)+(S.ai?' (IA)':'');});}
function pickContinue(){
  SETUP.forEach((S,side)=>{if(!S.roster.length)S.roster=presetRoster(S.fid);});setPlayerNames();
  $('#pick').classList.add('hidden');$('#setup').classList.remove('hidden');renderBuilder();window.scrollTo(0,0);
}
function pickToScenario(){
  if(!pickRostersReady()){renderPick();return;}
  setPlayerNames();$('#pick').classList.add('hidden');toScenario();
}
function backToPick(){$('#setup').classList.add('hidden');$('#pick').classList.remove('hidden');renderPick();}

function configurePlayers(){
  const toggle=$('#multiplayerToggle'),count=Number($('#playerCount').value||3),target=toggle.checked?count:2;
  MULTIPLAYER=toggle.checked;PLAYER_COUNT=count;DUCAT_LIMIT=Math.max(100,Number($('#ducatLimit').value)||700);
  const defaults=['fc_newantioch','fc_cf_hereticnavalraiders','fc_cultoftheblackgrail','fc_kingdomofalba','fc_newantioch','fc_hereticnavalraiders','fc_courtoftheSevenheadedserpent','fc_newantioch'];
  while(SETUP.length<target){const side=SETUP.length;const fid=FACTIONS[defaults[side]]?defaults[side]:FACTION_ORDER.find(k=>!FACTIONS[k].parent);SETUP.push({fid,ai:side>0,name:'',roster:[],budget:Number($('#ducatLimit').value)||700});}
  SETUP.length=target;SETUP.forEach(S=>S.budget=Math.max(100,Number($('#ducatLimit').value)||700));
  if(MULTIPLAYER){if(!multiScenarioFits(SCN_CFG.id))SCN_CFG.id='looters';SCN_CFG.layout=scenarioLayouts(SCN_CFG.id)[0];}else if(MULTI_SCN_LIST.includes(SCN_CFG.id)){SCN_CFG.id='claim';SCN_CFG.layout='claimrandom';}
  GLORY_LIMIT=Math.max(0,Number($('#gloryLimit').value)||0);
  $('#playerCountWrap').classList.toggle('hidden',!MULTIPLAYER);$('#playerCount').value=String(count);renderPick();
}
function setupPlayerSettings(){
  $('#multiplayerToggle').addEventListener('change',configurePlayers);$('#playerCount').addEventListener('change',configurePlayers);
  $('#ducatLimit').addEventListener('change',()=>{DUCAT_LIMIT=Math.max(100,Number($('#ducatLimit').value)||700);SETUP.forEach(S=>S.budget=DUCAT_LIMIT);renderPick();});
  $('#gloryLimit').addEventListener('change',()=>{GLORY_LIMIT=Math.max(0,Number($('#gloryLimit').value)||0);renderPick();});
  $('#campaignToggle').addEventListener('change',()=>{CAMPAIGN=$('#campaignToggle').checked;renderPick();});configurePlayers();
}

// ---------- Lancement ----------
function newGame(roles){
  $('#dice').innerHTML = '<p class="dice-empty">Les jets et leurs effets apparaîtront ici.</p>';
  $('#hover').hidden = true;
  closeRotationControls();
  setBoardSize(['train','breathe','looters','betrayal'].includes(SCN_CFG.id) ? 48 : 36);   // scénarios sur plateau de 48″
  for(const k in staticCache) delete staticCache[k];
  G = {units:[], terrain:[], turn:0, players:SETUP.map(()=>({shaken:false,since:0})), fx:[], act:null, mode:null, reach:null, reachCells:[], hover:null,preDeployDone:false,looterSetupDone:false,deploymentSaveReady:false,deploymentResume:false,deployPhase:0,deployNextSide:roles.attacker,
       fast:$('#fast').checked, ignoreTerrainSpacing:false, phase:'deploy', cur:null, busy:false, forced:null, init:0, hint:''};
  G.attacker = roles.attacker; G.defender = roles.defender;
  if(SCN_CFG.id==='looters')G.looterZones=lootersSpacedZones(SETUP.length);
  G.scn = {id:SCN_CFG.id, layout:SCN_CFG.layout};
  if(SCN_CFG.id==='betrayal')btInit();
  const claim = SCN_CFG.id === 'betrayal' || SCN_CFG.id === 'claim' || SCN_CFG.id === 'train', side2 = claim || SCN_CFG.id === 'supply', A = side2 ? 'l' : 't', B = side2 ? 'r' : 'b';   // claim : infiltrateurs en « déploiement normal » (zone + 6″, v1.1 p. 77) (Claim No Man's Land, Armoured Train)
  const selectedZone=roles.defenderZone || SCN_CFG.zone;
  const dz = selectedZone === 'top' ? A : selectedZone === 'bottom' ? B : (Math.random() < .5 ? A : B); G.zones = {[G.defender]:dz, [G.attacker]:dz === A ? B : A};
  G.vp = SETUP.map(()=>0); G.deeds = {}; G.maxTurns = G.scn.id==='looters'?4:G.scn.id==='betrayal'?5:(G.scn.id==='breathe'||G.scn.id==='trench')?6:G.scn.id === 'train' ? 5 : (G.scn.id === 'claim' || G.scn.id === 'supply') ? 4 : 6; G.caches = []; G.reinforce = false; G.markerPlace = null; G.shots = []; G.losUnit = null;G.multiplayer=MULTIPLAYER;G.moraleDone={};G.pendingFlee=null;
  resetDeedBanners();
  generateGameTerrain();
  let id = 0;
  SETUP.forEach((S,s) => {
    const tot = {}, seen = {}; S.roster.forEach(e => tot[e.t] = (tot[e.t]||0) + 1);
    S.roster.forEach(e => { seen[e.t] = (seen[e.t]||0) + 1; const u = makeUnit(s, e, id++, tot[e.t] > 1 ? seen[e.t] : 1); if(claim){ if(u.kw.has('infiltrator')) u.infNormal = true; u.flanking = false; } G.units.push(u); });
  });
  if(typeof itemsSpawnDogs === 'function') itemsSpawnDogs();
  if(G.scn.id==='breathe')for(const u of G.units)u.demoCharge=u.side===G.attacker && u.kw.has('elite') || (u.items||[]).some(i=>/Demo Charges?/i.test(i));   // Trench Dog Ownership
}
function generateGameTerrain(){
  for(const k in staticCache) delete staticCache[k];
  G.deco = []; G.layer = null; G.terrainPlacement = null; G.terrainPieces = []; G.manualTerrain = []; G.terrainNotice = ''; G.terrainSelected = null; G.terrainMoving = false;
  // Un style historique tiré une seule fois par génération et partagé par toutes les ruines.
  G.architectureStyle = pick([
    {id:'roman',name:'Roman (XIe–XIIe siècle)'},
    {id:'gothic',name:'Gothique (XIIe–XVe siècle)'},
    {id:'renaissance',name:'Renaissance (XVe–XVIIe siècle)'},
    {id:'baroque',name:'Baroque (XVIIe–XVIIIe siècle)'},
    {id:'neoclassical',name:'Néoclassique (XVIIIe–XIXe siècle)'}
  ]);
  if(G.scn.id==='train'){const m=trainTerrain();G.objectives=[];G.terrain=m.T;G.terrainPieces=m.pieces;trainSetup(m.wagons);}
  else if(G.scn.id==='breathe'){const m=breatheTerrain();G.objectives=[];G.scn.layout='nml';G.terrain=m.T;G.terrainPieces=m.pieces;}
  else if(G.scn.id==='trench'){G.objectives=[];G.scn.layout='nml';G.terrain=genTerrain(scenarioTrenches(G.defender,G.zones),'nml');trenchSetupMines();}
  else if(G.scn.id==='betrayal'){const m=btRuinsMap();G.objectives=[];G.terrain=m.T;G.terrainPieces=m.pieces;}
  else if(G.scn.layout==='trenchlines'){const m=trenchLinesMap(G.scn.id==='claim'?claimObjectives():[]);G.objectives=m.objs;G.terrain=m.T;G.terrainPieces=m.pieces;}
  else if(G.scn.layout==='decimated'){const m=decimatedRuinsMap(G.scn.id==='claim'?claimObjectives():[],['l','r'].includes(G.zones[G.defender]));G.objectives=m.objs;G.terrain=m.T;G.terrainPieces=m.pieces;}
  else if(G.scn.id==='looters'){const m=lootersDenseMap();G.scn.layout='claimrandom';G.objectives=[];G.terrain=m.T;G.deco=m.deco;G.terrainPieces=m.pieces;}
  else if(G.scn.id === 'claim'){ const m = claimRandomMap(); G.scn.layout = 'claimrandom'; G.objectives = m.objs; G.terrain = m.T; G.deco = m.deco; G.terrainPieces = m.pieces; }
  else if(G.scn.id === 'supply'){ G.objectives = []; G.terrain = genTerrain([], G.scn.layout === 'claimmap' || G.scn.layout === 'claimrandom' ? 'nml' : G.scn.layout, true); }
  else { G.objectives = []; G.terrain = genTerrain(G.scn.id === 'trench' ? scenarioTrenches(G.defender, G.zones) : [], (G.scn.layout === 'claimmap' || G.scn.layout === 'claimrandom') ? 'nml' : G.scn.layout); }
  if(!G.terrainPieces.length){
    const groups=new Map();
    for(const t of G.terrain){if(!groups.has(t.pieceId))groups.set(t.pieceId,[]);groups.get(t.pieceId).push(t);}
    for(const [id,parts] of groups){
      const x=Math.min(...parts.map(t=>t.x)),y=Math.min(...parts.map(t=>t.y));
      const kind=parts.some(t=>t.k==='wall')?'corner':({low:'linear',wire:'dangerous',crater:'difficult',rubble:'difficult',forest:'difficult',landmark:'landmark',trench:'trench'}[parts[0].k]);
      G.terrainPieces[id]={x,y,w:Math.max(...parts.map(t=>t.x+t.w))-x,h:Math.max(...parts.map(t=>t.y+t.h))-y,kind,trenchConnector:!!parts[0].trenchConnector,variant:parts[0].style || (kind==='difficult'?parts[0].k:undefined),turn:0};
    }
  }
  // L'époque est commune au champ de bataille, tandis que chaque ruine reçoit
  // une typologie distincte (maison, immeuble, église, entrepôt ou marché).
  const buildingTypes=['house','apartment','church','warehouse','market'];
  for(let i=buildingTypes.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[buildingTypes[i],buildingTypes[j]]=[buildingTypes[j],buildingTypes[i]];}
  let buildingIndex=0;
  for(const p of G.terrainPieces)if(p.kind==='building'&&!p.buildingType){
    p.buildingType=buildingTypes[buildingIndex++%buildingTypes.length];
    p.buildingFace=pick(['x','z']);
  }
  const originalCount=G.terrainPieces.length;
  G.terrainPieces=(G.scn.layout==='trenchlines'||['trench','breathe','looters','betrayal'].includes(G.scn.id))?G.terrainPieces:deploymentTerrainPieces(G.terrainPieces,lootersActive()?SETUP.map((_,s)=>zoneOf(s)):[zoneOf(0),zoneOf(1)],G.scn.layout!=='decimated');
  G.terrain.push(...G.terrainPieces.slice(originalCount).flatMap((p,i)=>terrainPieceParts(p,originalCount+i)));
}
function regenerateTerrain(){
  if(!G || G.phase !== 'terrain') return;
  generateGameTerrain();
  refresh();
}
function toggleTerrainSpacing(enabled){
  if(!G || G.phase!=='terrain')return;
  G.ignoreTerrainSpacing=enabled;G.terrainNotice='';refresh();
}
function selectTerrainPlacement(key){
  if(!G || G.phase !== 'terrain') return;
  G.terrainPlacement = TERRAIN_PALETTE[key] && terrainPaletteAllows(TERRAIN_PALETTE[key]) ? {key,turn:0} : null;
  G.terrainSelected = null; G.terrainMoving = false;
  G.terrainNotice = ''; refresh();
}
function rotateTerrainPlacement(){
  if(!G || G.phase !== 'terrain' || !G.terrainPlacement) return;
  if(G.terrainPlacement.key !== 'wire') G.terrainPlacement.turn = (G.terrainPlacement.turn+1)%4;
  refresh();
}
function placeTerrain(x,y){
  if(!G || G.phase !== 'terrain' || !G.terrainPlacement) return;
  const p = terrainPlacementPiece(x,y), error = terrainPlacementError(p);
  if(error){ G.terrainNotice = error; refresh(); return; }
  const pieceId = G.terrainPieces.length;
  if(p.kind==='building'){p.buildingType=pick(['house','apartment','church','warehouse','market']);p.buildingFace=pick(['x','z']);}
  G.terrainPieces.push(p); G.manualTerrain.push(pieceId);
  G.terrain = [...G.terrain, ...terrainPieceParts(p,pieceId)];
  if(typeof reconnectGameTrenches==='function')reconnectGameTrenches();
  for(const k in staticCache) delete staticCache[k];
  G.layer = null; G.terrainNotice = 'Élément placé. Cliquez pour en ajouter un autre.'; refresh();
}
function terrainChanged(){
  if(typeof reconnectGameTrenches==='function')reconnectGameTrenches();
  for(const k in staticCache) delete staticCache[k];
  G.terrain = G.terrain.slice(); G.layer=null; refresh();
}
function terrainPieceLabel(p){
  const buildingNames={house:'Maison',apartment:'Immeuble',church:'Église',warehouse:'Petit entrepôt',market:'Marché'};
  if(p.kind==='building'&&p.buildingType)return `${buildingNames[p.buildingType]||'Bâtiment'} en ruine`;
  return p.name || (p.kind==='landmark' ? {statue:'Statue',shrine:'Sanctuaire',altar:'Autel'}[p.variant] : p.variant==='crater' ? `Cratère (${p.w}″)` : p.variant==='forest' ? 'Forêt' : {building:'Bâtiment en ruine',corner:'Angle en ruine',linear:'Terrain linéaire',dangerous:'Barbelés',difficult:'Décombres',trench:'Tranchée',bunker:'Bunker intact'}[p.kind]) || 'Décor';
}
function selectTerrainAt(x,y){
  G.terrainSelected = G.terrainPieces.findIndex(p=>p.kind!=='train' && x>=p.x && x<=p.x+p.w && y>=p.y && y<=p.y+p.h);   // le train est fixe
  if(G.terrainSelected<0)G.terrainSelected=null;
  G.terrainMoving=false;G.terrainNotice='';refresh();
}
function startMovingTerrain(){
  if(!G || G.phase!=='terrain' || G.terrainSelected===null)return;
  G.terrainMoving=true;G.terrainNotice='Cliquez sur la nouvelle position du décor.';refresh();
}
function cancelTerrainEdit(){
  if(!G || G.phase!=='terrain')return;
  G.terrainMoving=false;G.terrainSelected=null;G.terrainNotice='';refresh();
}
function moveTerrain(x,y){
  if(!G || G.phase!=='terrain' || !G.terrainMoving || G.terrainSelected===null)return;
  const id=G.terrainSelected,old=G.terrainPieces[id],p={...old,x:x-old.w/2,y:y-old.h/2};
  const error=terrainPlacementError(p,id);
  if(error){G.terrainNotice=error;refresh();return;}
  const dx=p.x-old.x,dy=p.y-old.y;
  G.terrainPieces[id]=p;G.terrain=G.terrain.map(t=>t.pieceId===id?{...t,x:t.x+dx,y:t.y+dy}:t);
  G.terrainMoving=false;G.terrainNotice='Décor déplacé.';terrainChanged();
}
function rotateSelectedTerrain(){
  if(!G || G.phase!=='terrain' || G.terrainSelected===null)return;
  const id=G.terrainSelected,old=G.terrainPieces[id],steps=old.kind==='dangerous'?2:1;
  const cx=old.x+old.w/2,cy=old.y+old.h/2;
  const w=steps===1?old.h:old.w,h=steps===1?old.w:old.h;
  const p={...old,x:cx-w/2,y:cy-h/2,w,h,turn:((old.turn||0)+steps)%4};
  const error=terrainPlacementError(p,id);
  if(error){G.terrainNotice=error;refresh();return;}
  G.terrainPieces[id]=p;
  G.terrain=G.terrain.map(t=>{
    if(t.pieceId!==id)return t;
    let r={...t};for(let i=0;i<steps;i++)r={...r,x:cx-(r.y+r.h-cy),y:cy+(r.x-cx),w:r.h,h:r.w};
    return {...r,turn:((t.turn||0)+steps)%4};
  });
  G.terrainMoving=false;G.terrainNotice='Décor tourné.';terrainChanged();
}
function removeTerrainPiece(id){
  if(G.scn.layout==='trenchlines'){const error=trenchLinesError(G.terrainPieces.filter((p,i)=>i!==id));if(error){G.terrainNotice=error;refresh();return;}}
  if(G.terrainPieces[id]?.trenchConnector){G.terrainNotice='Les boyaux sont raccordés automatiquement aux sections.';refresh();return;}
  if(G.scn.id==='breathe' && (G.terrainPieces[id]?.requiredTrench || G.terrainPieces[id]?.bunkerSite)){G.terrainNotice='Cet élément fait partie de la disposition initiale.';refresh();return;}
  if(G.scn.layout==='decimated'){const error=decimatedTerrainError(G.terrainPieces.filter((p,i)=>i!==id));if(error){G.terrainNotice=error;refresh();return;}}
  G.terrainPieces.splice(id,1);
  G.terrain=G.terrain.filter(t=>t.pieceId!==id).map(t=>t.pieceId>id?{...t,pieceId:t.pieceId-1}:t);
  G.manualTerrain=G.manualTerrain.filter(i=>i!==id).map(i=>i>id?i-1:i);
  G.terrainSelected=null;G.terrainMoving=false;G.terrainNotice='Décor supprimé.';terrainChanged();
}
function deleteSelectedTerrain(){
  if(!G || G.phase!=='terrain' || G.terrainSelected===null)return;
  removeTerrainPiece(G.terrainSelected);
}
function undoTerrainPlacement(){
  if(!G || G.phase !== 'terrain' || !G.manualTerrain.length) return;
  removeTerrainPiece(G.manualTerrain[G.manualTerrain.length-1]);
}
function terrainSetupHTML(){
  const choice = G.terrainPlacement, selected=G.terrainSelected===null ? null : G.terrainPieces[G.terrainSelected];
  return `<div class="hint">Vérifiez le terrain avant de déployer vos bandes.${G.architectureStyle ? `<br>Style commun des ruines : <b>${G.architectureStyle.name}</b>` : ''}</div>
    <div class="btns"><button onclick="regenerateTerrain()">Régénérer le terrain</button><button onclick="beginDeployment()">Commencer le déploiement</button></div>
    ${['trench','breathe'].includes(G.scn.id)?`<p>${G.scn.id==='breathe'?'Disposition de repli : carte officielle absente. Les tranchées et bunkers initiaux sont fixes ; mines et tranchées supplémentaires sont modifiables.<br>':''}Défenseur : ajustez les tranchées et les mines avant le déploiement. Les quatre leurres seront choisis en secret.</p><div>${(G.trenchMines||[]).map(m=>`<label>Mine ${m.id} : X <input type="number" min="0.25" max="${BW-.25}" step="0.5" value="${m.x}" onchange="trenchMoveMine(${m.id},'x',this.value)" style="width:60px"> Y <input type="number" min="${G.scn.id==='breathe'?.25:trenchMineArea().y}" max="${G.scn.id==='breathe'?BH-.25:trenchMineArea().y+6}" step="0.5" value="${m.y}" onchange="trenchMoveMine(${m.id},'y',this.value)" style="width:60px"></label>`).join('<br>')}</div>`:''}
    <p>Cliquez sur un décor pour le modifier.</p>
    ${selected ? `<div class="card"><b>${terrainPieceLabel(selected)}</b><div class="btns"><button onclick="startMovingTerrain()">Déplacer</button><button onclick="rotateSelectedTerrain()">Tourner de ${selected.kind==='dangerous'?'180':'90'}°</button><button onclick="deleteSelectedTerrain()">Supprimer</button><button onclick="cancelTerrainEdit()">${G.terrainMoving?'Annuler le déplacement':'Désélectionner'}</button></div></div>` : ''}
    ${G.scn.layout==='trenchlines'?`<p>Trench Lines : tranchées connectées d’un bord à l’autre ; autres décors à <b>1″ des tranchées</b> et <b>3″ entre eux</b>. Au moins deux de chaque autre type ; les pièces de plus de 8″ comptent double.${G.terrainSetter!==undefined?'<br>Responsable du terrain : '+SETUP[G.terrainSetter].name:''}</p>`:''}
    <p>Ajouter un élément : choisissez son type puis cliquez sur le plateau. ${G.scn.layout==='trenchlines'?'Raccordement obligatoire des tranchées ; distances 1″ / 3″ pour les autres décors.':G.ignoreTerrainSpacing ? 'Espacement libre, sans chevauchement.' : 'Espace minimum : 3″.'}</p>
    ${G.scn.layout!=='trenchlines'?`<label class="ck"><input type="checkbox" id="ignoreTerrainSpacing" ${G.ignoreTerrainSpacing ? 'checked' : ''} onchange="toggleTerrainSpacing(this.checked)"> Ignorer l’espacement de 3″ pour les ajouts et modifications manuels (sans chevauchement)</label>`:''}
    <select aria-label="Élément de terrain" onchange="selectTerrainPlacement(this.value)"><option value="">— Choisir un élément —</option>${Object.entries(TERRAIN_PALETTE).filter(([key,p])=>terrainPaletteAllows(p)).map(([key,p]) => `<option value="${key}" ${choice && choice.key===key ? 'selected' : ''}>${p.name}</option>`).join('')}</select>
    <div class="btns"><button onclick="rotateTerrainPlacement()" ${!choice || choice.key==='wire' ? 'disabled' : ''}>Tourner de 90°</button><button onclick="selectTerrainPlacement('')" ${!choice ? 'disabled' : ''}>Terminer le placement</button><button onclick="undoTerrainPlacement()" ${!G.manualTerrain.length ? 'disabled' : ''}>Annuler le dernier ajout</button></div>
    ${choice && choice.key==='wire' ? '<p>Les barbelés restent parallèles aux zones de déploiement.</p>' : ''}
    <p role="status">${G.terrainNotice || (choice ? 'Aperçu vert : placement autorisé. Rouge : emplacement invalide.' : '')}</p>`;
}
async function beginDeployment(){
  if(!G || G.phase !== 'terrain') return;
  if(G.scn.layout==='trenchlines'){const error=trenchLinesError(G.terrainPieces,{minimum:true,complete:true});if(error){G.terrainNotice=error;refresh();return;}}
  if(G.scn.layout==='decimated'){const error=decimatedTerrainError(G.terrainPieces,true);if(error){G.terrainNotice=error;refresh();return;}}
  G.terrainPlacement = null; G.terrainSelected=null;G.terrainMoving=false;
  if(G.scn.id==='breathe'){const error=breatheMineError();if(error){G.terrainNotice=error;refresh();return;}await trenchChooseDuds();}
  if(G.scn.id==='trench'){if(trenchSections().filter(t=>Math.max(t.w,t.h)>=8).length<3){G.terrainNotice='Le défenseur doit conserver au moins trois tranchées de 8″.';refresh();return;}await trenchChooseDuds();}
  G.phase = 'deploy';
  log('Terrain validé. Déployez vos bandes.');
  refresh();
  await playGame();
}
async function startGame(){
  if(MULTIPLAYER?!multiScenarioFits(SCN_CFG.id):!SCN_LIST.includes(SCN_CFG.id)){toScenario();return;}
  if(typeof SFX !== 'undefined'){ SFX.ambient(true); if(typeof weatherSoundRefresh === 'function') weatherSoundRefresh(); }   // fond sonore de guerre lointaine (+ pluie / cendres de l'ambiance choisie)
  const roles = pickRoles();
  if((roles.tie && ['supply','breathe'].includes(SCN_CFG.id) || SCN_CFG.id==='trench') && (SCN_CFG.id==='breathe' || SCN_CFG.att === 'auto')){   // Supply Raid : à effectif égal, jet d'opposition et le vainqueur choisit son rôle
    let ra, rb; do { ra = d6(); rb = d6(); } while(ra === rb);
    const w = ra > rb ? 0 : 1; let att = isAI(w) ? (Math.random() < .5 ? w : 1 - w) : (await askFor(w,SCENARIOS[SCN_CFG.id].name+' : attaquant ou défenseur ?', [{label:'Attaquant', value:w}, {label:'Défenseur', value:1 - w}], `Jet d'opposition ${ra} – ${rb}, ${SETUP[w].name} choisit son rôle.`));
    roles.attacker = att; roles.defender = 1 - att;
  }
  if(SCN_CFG.id==='trench' && defenderCost(roles)>BUDGET/2){await askFor(roles.defender,'Budget du défenseur dépassé',[{label:'Revenir aux bandes',value:0}],`${SETUP[roles.defender].name} doit être limité à ${BUDGET/2} ducats. Choisissez explicitement les rôles puis réduisez cette bande.`);SCN_CFG.att=String(roles.attacker);backToRosters();return;}
  if(SCN_CFG.id==='breathe' && SCN_CFG.zone==='rand'){let a,b;do{a=d6();b=d6();}while(a===b);const winner=a>b?0:1,zone=isAI(winner)?pick(['top','bottom']):await askFor(winner,'Choisir la zone de déploiement',[{label:'En haut',value:'top'},{label:'En bas',value:'bottom'}],`${SETUP[winner].name} remporte le jet ${a}–${b} et choisit sa zone.`);roles.defenderZone=winner===roles.defender?zone:(zone==='top'?'bottom':'top');}
  newGame(roles); if(typeof R3 !== 'undefined' && R3){ R3.needFit = true; R3.userCam = false; }   // nouvelle partie : la caméra cadre toute la table
  G.phase = 'terrain';
  if(betrayalActive())G.terrainSetter=btTerrainDraw();
  if(G.scn.id==='breathe'||G.scn.layout==='trenchlines'){let a,b;do{a=d6();b=d6();}while(a===b);G.terrainSetter=a>b?0:1;}
  $('#scn').classList.add('hidden'); $('#game').classList.remove('hidden'); $('#restartBtn').style.display = '';   // bouton « Recommencer » visible pendant la partie
  $('#log').innerHTML = ''; log('<b>La guerre commence.</b> Scénario : ' + SCENARIOS[G.scn.id].name + ' — ' + (LAYOUTS[G.scn.layout] || LAYOUTS.nml).name + '.');
  if(betrayalActive())log(`Tirage du terrain : ${SETUP[G.terrainSetter].name} tire la meilleure carte et aménage le champ de bataille.`);
  if(G.scn.layout==='trenchlines')log(`Jet de terrain : ${SETUP[G.terrainSetter].name} aménage le réseau Trench Lines, puis les autres décors.`);
  if(G.scn.id==='breathe')log(`Jet de terrain : ${SETUP[G.terrainSetter].name} aménage le No Man’s Land ; le défenseur place ensuite ses fortifications et ses mines.`);
  refresh();
}

// ---------- Écran 3 : scénario et disposition du terrain ----------
// Recommencer : on mémorise bandes et scénario puis on recharge la page (c'est le moyen le plus sûr d'abandonner la partie en cours, quelle que soit l'action en attente) ; la partie redémarre toute seule
function restartGame(){
  if(document.getElementById('restartDlg')) return;
  const d = document.createElement('div'); d.id = 'restartDlg'; d.style = 'position:fixed;inset:0;z-index:100;background:#000a;display:flex;align-items:center;justify-content:center';
  d.innerHTML = '<div class="box" style="max-width:420px"><h3 style="margin:0 0 8px">Recommencer la partie ?</h3><p style="margin:0 0 14px">La partie en cours sera abandonnée. Mêmes bandes, même scénario, nouveau terrain.</p><div class="btns"><button id="rsYes">Recommencer</button> <button id="rsNo">Annuler</button></div></div>';
  document.body.append(d);
  d.querySelector('#rsNo').onclick = () => d.remove();
  d.querySelector('#rsYes').onclick = () => { try { sessionStorage.setItem('tc_restart', JSON.stringify({SETUP:JSON.parse(JSON.stringify(SETUP)), SCN:JSON.parse(JSON.stringify(SCN_CFG)), fast:!!(G && G.fast),multi:MULTIPLAYER,count:SETUP.length,glory:GLORY_LIMIT,campaign:CAMPAIGN,ducats:Number($('#ducatLimit').value)||700})); } catch(e) { d.remove(); alert('Impossible de mémoriser la partie pour la relancer.'); return; } location.reload(); };
}
window.addEventListener('load', async () => {   // reprise après « Recommencer »
  let r = null; try { r = sessionStorage.getItem('tc_restart'); sessionStorage.removeItem('tc_restart'); } catch(e) {} if(!r) return;
  try { const d = JSON.parse(r); if(d.multi){$('#multiplayerToggle').checked=true;$('#playerCount').value=String(d.count||d.SETUP.length);$('#ducatLimit').value=String(d.ducats||700);$('#gloryLimit').value=String(d.glory||0);configurePlayers();} if(d.campaign){CAMPAIGN=true;$('#campaignToggle').checked=true;} d.SETUP.forEach((s, i) => Object.assign(SETUP[i], s)); Object.assign(SCN_CFG, d.SCN); if(d.fast){ const f = document.getElementById('fast'); if(f) f.checked = true; } toScenario(); await startGame(); if(d.fast && G) G.fast = true; }
  catch(e) { console.warn('Reprise impossible', e); }
});
function toScenario(){ $('#setup').classList.add('hidden'); $('#scn').classList.remove('hidden'); renderScenario(); window.scrollTo(0, 0); }
function backToRosters(){ $('#scn').classList.add('hidden'); $('#setup').classList.remove('hidden'); }
function renderScenario(){
  if(MULTIPLAYER){if(!multiScenarioFits(SCN_CFG.id))SCN_CFG.id='looters';SCN_CFG.layout=scenarioLayouts(SCN_CFG.id)[0];}
  else if(!SCN_LIST.includes(SCN_CFG.id)){SCN_CFG.id='claim';SCN_CFG.layout='claimrandom';}
  if(!scenarioLayouts(SCN_CFG.id).includes(SCN_CFG.layout))SCN_CFG.layout=SCN_CFG.id==='claim'?'claimrandom':'nml';
  const c = SCN_CFG, trench = c.id === 'trench', roles = pickRoles_preview();
  const sc = (MULTIPLAYER?MULTI_SCN_LIST.filter(k=>multiScenarioFits(k)):SCN_LIST).map(k => `<label class="opt ${c.id === k ? 'sel' : ''}"><input type="radio" name="scn" value="${k}" ${c.id === k ? 'checked' : ''}> <b>${SCENARIOS[k].name}</b> <small>(${SCENARIOS[k].turns})</small><br><small>${SCENARIOS[k].txt}</small></label>`).join('');
  const lay = scenarioLayouts(c.id).map(k => `<label class="opt ${c.layout === k ? 'sel' : ''}"><input type="radio" name="lay" value="${k}" ${c.layout === k ? 'checked' : ''}> <b>${c.id==='looters'&&k==='claimrandom'?'No Man’s Land aléatoire — dense':LAYOUTS[k].name}</b><br><small>${c.id==='looters'&&k==='claimrandom'?'Décors répartis sur tout le plateau de 48″, espacés d’au moins 3″. Tranchées entièrement dans les zones de déploiement.':LAYOUTS[k].txt}${trench ? ' (+ 3 tranchées du scénario)' : ''}</small></label>`).join('');
  const dc = validate(roles.defender).total, half = BUDGET / 2, over = trench && dc > half;
  const bands=SETUP.map((S,s)=>`<div class="sumline" style="color:${HUD_COL[s]}">${S.name} — ${FACTIONS[S.fid].name} (${validate(s).total} d., ${S.roster.length} modèles)</div>`).join('');
  $('#scnbody').innerHTML = `<div class="scol"><h3>Scénario</h3>${sc}</div>
    <div class="scol"><h3>Disposition du terrain</h3>${lay}</div>
    <div class="scol"><h3>Options</h3>
      <div class="plab">Bandes</div>${bands}
      ${c.id==='breathe'?'<p>Attaquant : bande la plus nombreuse ; en cas d’égalité, jet d’opposition et choix du vainqueur. Budget identique pour les deux camps.</p>':''}
      ${trench ? `<div class="plab">Attaquant</div><select id="oatt"><option value="auto" ${c.att === 'auto' ? 'selected' : ''}>Jet d’opposition (partie isolée)</option><option value="0" ${c.att === '0' ? 'selected' : ''}>${SETUP[0].name}</option><option value="1" ${c.att === '1' ? 'selected' : ''}>${SETUP[1].name}</option></select>
      <p>Budget du défenseur obligatoire : ${half} d. (moitié du budget).</p>
      <div class="${over ? 'bad' : 'okm'}" style="font-size:12px">Défenseur actuel : ${SETUP[roles.defender].name} — ${dc} d. ${over ? '→ réduisez cette bande' : '→ conforme'}</div>` : ''}
      ${c.id==='betrayal'?`<label><input type="checkbox" id="oalign" ${c.alignment?'checked':''}> Alliances limitées au même alignement</label><p><small>Règle facultative : à cocher seulement si tous les joueurs sont d’accord. Fidèles et Hérétiques ne peuvent alors pas s’allier.</small></p>`:''}
      ${MULTIPLAYER?'<p><small>Les zones de déploiement sont choisies au début de la partie, dans l’ordre du tirage.</small></p>':`<div class="plab">${c.id === 'claim' || c.id === 'supply' || c.id === 'train' ? 'Zone de déploiement de ' + SETUP[roles.defender].name + (c.id === 'supply' ? ' (défenseur)' : '') : 'Zone du défenseur / premier joueur'}</div><select id="ozone"><option value="rand" ${c.zone === 'rand' ? 'selected' : ''}>Aléatoire</option><option value="top" ${c.zone === 'top' ? 'selected' : ''}>${c.id === 'claim' || c.id === 'supply' ? 'À gauche' : 'En haut'}</option><option value="bottom" ${c.zone === 'bottom' ? 'selected' : ''}>${c.id === 'claim' || c.id === 'supply' ? 'À droite' : 'En bas'}</option></select>`}
      ${c.id === 'supply' ? '<div class="okm" style="font-size:12px">Durée : 4 tours · Infiltrateurs : autorisés · L\'attaquant (bande la plus nombreuse) déploie en premier ; le défenseur place la 1re caisse.</div>' : ''}
      ${c.id === 'train' ? '<div class="okm" style="font-size:12px">Durée : 5 tours · Plateau 48″ × 48″ · Infiltrateurs : déploiement normal (zone + 6″) · Le plus gros effectif déploie en premier.</div>' : ''}
      ${c.id === 'claim' ? '<div class="okm" style="font-size:12px">Durée : 4 tours · Infiltrateurs : déploiement normal (zone + 6″) · Le plus gros effectif déploie en premier.</div>' : ''}
    </div>`;
  { const n = ['train', 'breathe', 'looters', 'betrayal'].includes(c.id) ? 48 : 36; $('#scnBoard').textContent = `Plateau ${n}″ × ${n}″`; }
  $('#scnStart').disabled = over;
  $('#scnStart').title = over ? 'Réduisez la bande du défenseur' : '';
}
function pickRoles_preview(){ const a = SETUP[0].roster.length, b = SETUP[1].roster.length; let att = SCN_CFG.att === '0' ? 0 : SCN_CFG.att === '1' ? 1 : (a >= b ? 0 : 1); return {attacker:att, defender:1 - att}; }
function scenarioEvents(){
  $('#scnbody').addEventListener('change', e => {
    const t = e.target;
    if(t.name === 'scn'){ SCN_CFG.id = t.value; SCN_CFG.layout=scenarioLayouts(t.value).includes(SCN_CFG.layout)?SCN_CFG.layout:(t.value==='claim'?'claimrandom':'nml'); } else if(t.name === 'lay') SCN_CFG.layout = t.value; else if(t.id === 'oatt') SCN_CFG.att = t.value; else if(t.id === 'ohalf') SCN_CFG.half = t.checked; else if(t.id === 'ozone') SCN_CFG.zone = t.value; else if(t.id === 'oalign') SCN_CFG.alignment = t.checked;
    if(['train','trench','breathe'].includes(SCN_CFG.id)) SCN_CFG.layout = 'nml';
    if(SCN_CFG.id === 'supply' && !['nml', 'decimated','trenchlines'].includes(SCN_CFG.layout)) SCN_CFG.layout = 'nml';   // Supply Raid : No Man's Land ou Decimated Ruins
    renderScenario();
  });
}

// ---------- Cartes d'unité ----------
// ---------- Panneau ----------
function refresh(){
  if(!G) return;
  if(!(typeof onlineGuest==='function'&&onlineGuest()) && typeof prideCheckLaurels==='function' && G.phase==='play')for(const u of G.act?.set||[])prideCheckLaurels(u);
  if(G.rotationUnit && (G.rotationUnit.dead || !G.units.includes(G.rotationUnit)))closeRotationControls();
  if(G.scn && G.scn.id === 'supply' && G.phase !== 'deploy' && G.phase !== 'terrain') G.vp = supplyVP();
  if(G.scn && G.scn.id === 'train' && G.train && G.phase !== 'terrain') G.vp = trainVP();
  const st = $('#status');
  const ps = SETUP.map((S,s) => {
    const army=G.units.filter(u=>u.side===s);
    const count=multiActive()?`${army.filter(u=>u.placed&&!u.reserve&&!u.dead&&!u.escaped).length} sur table · ${army.filter(u=>u.reserve&&!u.dead&&!u.escaped).length} en réserve`:`${alive(s).length}/${army.length}`;
    return `<span style="color:${HUD_COL[s]}">${S.name}</span> : ${count} ${G.players[s].shaken ? '<b class="fail">Ébranlée</b>' : ''}`;
  }).join(' &nbsp;|&nbsp; ');
  const vps=multiActive()?`<span class="vp">VP : ${SETUP.map((S,s)=>`<b style="color:${HUD_COL[s]}">${S.name} ${G.vp[s]}</b>`).join(' · ')}</span>`:G.scn.id !== 'skirmish' ? `<span class="vp">VP : <b style="color:${HUD_COL[0]}">${G.vp[0]}</b> – <b style="color:${HUD_COL[1]}">${G.vp[1]}</b></span> <small>(Att. : ${SETUP[G.attacker].name} · Déf. : ${SETUP[G.defender].name})</small>` : `<small>Ducats ennemis hors de combat : ${casualtyValue(0)} – ${casualtyValue(1)}</small>`;
  st.innerHTML = `<b>${G.phase === 'terrain' ? 'Préparation du terrain' : G.phase === 'deploy' ? 'Déploiement' : G.phase === 'over' ? 'Partie terminée' : 'Tour ' + G.turn + '/' + G.maxTurns}</b> <small>· ${SCENARIOS[G.scn.id].name}</small><br>${ps}<br>${vps}`;
  const undoButton=$('#undoActionBtn');if(undoButton)undoButton.style.display=G.act&&!G.act.done&&!isAI(G.act.unit.side)&&GAME_UNDO.length?'':'none';
  for(const id of ['exportGameBtn','importGameBtn']){const button=$('#'+id);if(button)button.style.display='';}
  if(typeof replayRefreshControls==='function')replayRefreshControls();
  $('#panel').innerHTML = panelHTML();
  deployBarRender();
  G.hoverAura = null; G.hoverWeapon = null; if(typeof SFX !== 'undefined' && typeof warTension === 'function') SFX.tension(warTension()); if(typeof hideTip === 'function') hideTip();   // le survol n'a plus de sens une fois le panneau reconstruit
  const deeds=$('#deeds');if(deeds){const open=!!deeds.querySelector('details:not(.vpd)[open]'),vpOpen=!!deeds.querySelector('details.vpd[open]');deeds.innerHTML=scenarioVPHTML(vpOpen)+claimDeedsHTML(open)+(typeof breatheRemoteHTML==='function'?breatheRemoteHTML():'');}
  if(G.hover) updateHover();
  renderHist();
  lootersRenderCards();
  if(typeof scheduleGameSave==='function')scheduleGameSave();
}
function renderHist(){
  const el = $('#hist'); if(!el || !G.hist) return;
  el.innerHTML = G.hist.slice(0, 14).map(h => `<div class="hrow" data-uid="${h.uid}"><span class="ht">T${h.turn}</span> <b style="color:${HUD_COL[h.side]}">${h.name}</b> <small>${h.notes.length ? h.notes.join(' · ') : (G.act && G.hist[0] === h ? 'en cours…' : 'sans action')}</small></div>`).join('');
}
// Actions de mouvement d'une figurine et leurs conditions : source unique du cercle d'actions (hud.js) et de la fiche complète
function moveActionsFor(u){
  const m = G.mode, eng = touching(u), carrying = u.carry || u.carryingCrate, left = v => v >= 0.5 ? `${v.toFixed(1)}″ restants` : '';
  const act = (icon, label, js, off, sub, tip) => { const lock = carrying && !['move', 'retreat'].includes(icon); return {icon, label, js, off:!!(off || lock), sub:lock ? 'Porte une caisse' : sub, tip:lock ? 'Porte une caisse' : (tip || sub), on:!!m && m.type === (icon === 'dash' ? 'dashmove' : icon)}; };
  return [
    act('move', 'Déplacer', "UI.mode('move')", (u.used.move && !(u.moveLeft >= 0.5)) || eng.length || u.hevShot, eng.length ? 'Au contact' : u.hevShot ? 'Après un tir lourd' : left(u.moveLeft) || (u.used.move ? 'Fait' : `${unitMove(u)}″`), eng.length ? 'Au contact : Retraite ou Combat' : ''),
    act('dash', 'Dash', 'UI.dash()', (u.used.dash && !(u.dashLeft >= 0.5)) || u.hevShot, u.hevShot ? 'Après un tir lourd' : left(u.dashLeft) || (u.used.dash ? 'Fait' : 'Jet risqué'), 'Jet risqué puis déplacement supplémentaire'),
    act('charge', 'Charger', "UI.mode('charge')", !canCharge(u) || !chargeCandidates(u).length, canCharge(u) ? (chargeCandidates(u).length ? 'Jusqu’à 12″' : 'Aucune cible') : 'Indisponible'),
    act('retreat', 'Retraite', "UI.mode('retreat')", !eng.length || u.used.move || !canRetreat(u), !eng.length ? 'Pas au contact' : u.used.move ? 'Déjà déplacé' : 'Frappes adverses d’abord', 'Les ennemis au contact vous frappent avant que vous bougiez')
  ];
}
function panelHTML(){
  if(G.prideMoveChoice)return `<div class="hint">${G.hint}</div>`;
  if(G.phase === 'terrain') return terrainSetupHTML();
  if(G.markerPlace?.looter)return `<div class="hint">${G.hint}</div><p>La caisse doit être placée dans le cercle central de 12″, à plus de 1″ des autres caisses et du terrain infranchissable.</p>`;
  if(G.phase === 'deploy' && G.deploy){
    const u = G.deploy.queue[0];
    return `<div class="hint">${G.hint}</div>${u ? unitCard(u) + `<p>Placez <b>${u.name}</b> en cliquant sur le plateau (clic droit : la reposer). ${betrayalActive() ? 'Toute la figurine doit tenir dans votre zone de déploiement de 12″ × 12″.' : u.infNormal ? 'Infiltrateur (déploiement normal) : dans votre zone ou jusqu\'à 6″ en dehors.' : u.kw.has('infiltrator') ? 'Infiltrateur : hors vue des ennemis et à plus de 8\'\'.' : 'Dans votre zone de déploiement ('+(G.scn.id==='breathe'?12:6)+'″).'}</p>` : '<p>Aucune figurine en main : cliquez un portrait dans la galerie, en bas de l\'écran.</p>'}<button onclick="deployAuto()">Déployer automatiquement le reste</button>`;
  }
  if(G.waitSelect) return `<div class="hint">${G.hint}</div><small>Activations alternées. ${ready(G.waitSelect.side).length} modèle(s) restant(s).</small>`;
  if(!G.act) return G.phase === 'play' ? `<div class="hint">Tour de l'adversaire…</div>` : '';
  const u = G.cur; if(!u) return '';
  if(isAI(u.side)) return `<div class="hint">L'IA active ${u.name}…</div>${unitCard(u)}`;
  if(G.cmdLock) return `${unitCard(u)}<div class="hint">${modeHint()}</div>${G.cmdCancel ? '<div class="actions"><button class="end" onclick="cmdFinish()">Terminer les commandes</button></div>' : ''}`;   // Hegemon's Will en cours : seules les actions de la séquence sont proposées
  const m = G.mode, eng = touching(u), carryOK = js => !(u.carry||u.carryingCrate) || /UI\.mode\('(move|retreat)'\)|UI\.end|cancelActivation|toggleLOS/.test(js), btn = (cls, label, js, dis, tip) => `<button class="${cls}" ${dis || !carryOK(js) ? 'disabled' : ''} onclick="${js}" title="${tip || ''}">${label}</button>`;
  // Colonne de droite : MOUVEMENT puis SPÉCIAL au-dessus de la fiche ; Combat et Tir se lancent en cliquant l'arme dans la fiche
  const ICO = {move:'🥾', dash:'⚡', charge:'➤', retreat:'↩'}, EX = {move:'exA', charge:'exA exB', retreat:'exA'};
  let b = `<div class="lab"><span>MOUVEMENT</span><button class="mini${G.losUnit === u ? ' on' : ''}" onclick="toggleLOS(G.cur);refresh()" title="Affiche la ligne de vue du modèle (touche L sur un pion)">👁 Ligne de vue</button></div><div class="mvg">`
    + moveActionsFor(u).map(a => `<button class="mvb ${a.on ? 'on ' : ''}${EX[a.icon] || ''}" ${a.off ? 'disabled' : ''} onclick="${a.js}" title="${a.tip || ''}"><b>${ICO[a.icon]}</b>${a.label}</button>`).join('') + '</div>';
  const sp = specialsFor(u);
  if(sp.length) b += '<div class="lab" style="margin-top:7px"><span>SPÉCIAL</span><span>' + sp.length + '</span></div><div class="spg">' + sp.map(x => `<button class="${(m && m.type === x.key ? 'on ' : '') + (x.coded ? '' : 'man')}" ${x.used || ((u.carry||u.carryingCrate) && !/^ex:tr:/.test(x.key)) ? 'disabled' : ''} onclick="UI.special('${x.key.replace(/'/g, "\\'")}')" onmouseover="UI.tip('${x.key.replace(/'/g, "\\'")}', this)" onmouseout="UI.tipOut()">${x.n}${x.coded ? '' : ' ✎'}</button>`).join('') + '</div>';
  const fin = `<div class="fin">${btn('end', 'Terminer l\'activation', 'UI.end()', false)}${canCancel() ? btn('', 'Annuler la sélection', 'cancelActivation()', false, 'Disponible tant que le modèle n\'a rien fait (ou cliquez de nouveau sur le pion)') : ''}</div>`;
  const legend = `<div class="exleg">Exclusives : <i style="background:#e8892b"></i>Déplacer / Charger / Retraite <i style="background:#4aa3e8"></i>Charger / Combat / Tir sans Assault · armes en gris : indisponibles</div>`;
  const set = G.act.set.length > 1 ? `<div class="hint">Fireteam : cliquez sur l'un des deux modèles pour changer de sélection.</div>` : '';
  return `${set}<div class="hint">${modeHint()}</div><div class="actp">${b}</div>${unitCard(u, true)}${fin}${legend}`;
}
function modeHint(){
  const m = G.mode; if(!m) return 'Choisissez une action.';
  return {move:'Cliquez sur une case verte pour vous déplacer.', dashmove:'Dash réussi : cliquez sur une case verte.', retreat:'Cliquez sur une case verte (à plus de 1\'\' des ennemis).',
    sacrament:'Cliquez sur l\'allié à 1\'\' qui reçoit le sacrement.', spell:'Cliquez sur la cible du sort.', gaze:'Cliquez sur l\'ennemi visé (24\'\', en vue).', vengeful:'Cliquez sur l\'ennemi visé (18\'\', en vue).', portal:'Cliquez sur l\'emplacement de redéploiement (6\'\' max).', charge:'Cliquez sur l\'ennemi à charger (portée 12\'\').', shoot:(m.type === 'shoot' && m.targets && !m.targets.length && !m.clouds?.length) ? 'Aucune cible en vue dans la portée de cette arme (' + WEAPONS[m.wid].range + "''). Rapprochez-vous ou choisissez une autre arme." : 'Cliquez sur la cible (portée et ligne de vue requises).', fight:'Cliquez sur l\'ennemi au contact.',
    god:'Cliquez sur un allié à 6\'\' (ou le modèle lui-même).', treat:'Cliquez sur un allié à 1\'\' (ou le modèle lui-même).', puppet1:'Cliquez sur le modèle à manipuler (12\'\', en vue).',
    puppet2:'Cliquez pour indiquer la direction du déplacement (D6\'\').', holdFire:'Cliquez sur l\'ennemi qui devra être activé ensuite.', pick:m.hint || '', cmdmove:m.hint || ''}[m.type] || '';
}

// ---------- Actions humaines ----------
function setReach(u, type, bm){
  const mode = type === 'retreat' ? 'retreat' : 'move', mv = type === 'retreat' ? unitMove(u) : moveBudget(u, bm || 'move');
  G.reach = reachOf(u, mv, mode); G.reachCells = [];
  for(let k = 0; k < GN*GN; k++) if(k !== G.reach.s && cellOK(u, G.reach, k, mv, mode)) G.reachCells.push(k);
}
const UI = {
  mode(type){
    if(G.busy || !G.act) return; const u = G.cur; G.reachCells = []; G.mode = {type};
    if(type === 'move' || type === 'retreat') setReach(u, type);
    if(type === 'charge') G.mode.targets = chargeCandidates(u);
    if(type === 'fight'){ G.mode.targets = fightable(u); if(G.mode.targets.length === 1 && !(typeof cacheTargets === 'function' && cacheTargets(u, 'melee').length)){ this.run(async () => { await doFight(u, G.mode.targets[0]); G.mode = null; }); return; } }
    refresh();
  },
  shoot(wid){ if(G.busy) return; const u = G.cur; G.losUnit = u; G.reachCells = []; G.mode = {type:'shoot', wid, targets:validShootTargets(u, wid)}; if(G.scn.id==='breathe')G.mode.clouds=breatheCloudTargets(u,wid); if(!G.mode.targets.length && !G.mode.clouds?.length) log('<small>Aucune cible en vue et à portée.</small>'); refresh(); },
  async dash(){ if(G.busy) return; const u = G.cur; await this.run(async () => { if(u.used.dash && u.dashLeft >= 0.5){ G.mode = {type:'dashmove'}; setReach(u, 'move', 'dash'); return; } if(await doDashRoll(u)){ G.mode = {type:'dashmove'}; setReach(u, 'move', 'dash'); } }); },
  async special(key){
    if(G.busy) return; const u = G.cur; G.reachCells = [];
    await this.run(async () => {
      if(key.startsWith('breathe:'))return breatheSpecial(u,key);
      if(key.startsWith('cast:')) return castSpell(u, key.slice(5));
      if(key === 'gaze' || key === 'vengeful'){ if(key === 'vengeful' && u.used.shoot){ log('<small>Déjà tiré pendant cette activation.</small>'); return; } const R = key === 'gaze' ? 24 : 18, targets = foes(u).filter(t => edge(u, t) <= R && hasLOS(u, t) && !isHidden(t)); if(!targets.length){ log('<small>Aucune cible en vue et à portée.</small>'); return; } u.used[key] = true; G.mode = {type:key, targets}; return; }
      if(key === 'portal'){ if(await specialRoll(u, key, 1)) G.mode = {type:'portal', targets:[]}; return; }
      if(key.startsWith('man:')) return runManual(u, key);
      if(key.startsWith('pl:')) return pilRun(u, key);
      if(key.startsWith('ex:')) return exRun(u, key);
      if(key === 'aim' || key === 'fortify' || key === 'hide') return runSpecial(u, key);
      if(key === 'sacrament'){ const c = await askFor(u.side,'Ammunition Sacrament', [{label:'Guided Path (+1D tir)', value:'guided'}, {label:'His Wrath (Blast 2\'\' + Éclats)', value:'wrath'}, {label:'His Word (+1 dé de blessure)', value:'word'}], 'Choisissez le sacrement, puis l\'allié bénéficiaire.'); if(await specialRoll(u, key)) G.mode = {type:'sacrament', sac:c, targets:friends(u).filter(f => edge(u, f) <= 1 && hasLOS(u, f))}; return; }
      if(key === 'holdFire'){ G.mode = {type:'holdFire', targets:foes(u).filter(t => !t.acted && hasLOS(u, t))}; u.used.holdFire = true; return; }
      if(key === 'godWith'){ if(await specialRoll(u, key)) G.mode = {type:'god', targets:[u, ...friends(u).filter(f => edge(u, f) <= 6)]}; return; }
      if(key === 'treat'){ if(await specialRoll(u, key, u.abil.has('treat') ? 2 : 0)) G.mode = {type:'treat', targets:[u, ...friends(u).filter(f => edge(u, f) <= 1)]}; return; }
      if(key === 'puppet'){ if(await specialRoll(u, key)) G.mode = {type:'puppet1', targets:alive().filter(t => t !== u && edge(u, t) <= 12 && hasLOS(u, t))}; return; }
    });
  },
  end(){ if(G.busy) return; endAct(); },
  tip(key, el){ const x = specialsFor(G.cur).find(y => y.key === key); if(x){ $('#acthelp').innerHTML = `<div class="pv"><b>${x.n}</b><div>${x.tip}</div></div>`; if(el && typeof showTip === 'function') showTip(el, `<b>${x.n}</b><div>${x.tip}</div>`); } G._ah = null; G.hoverKey = key; if(key === 'pl:loud' && G.cur) G.hoverAura = {uid:G.cur.id, r:8, label:'Loudspeakers · aura d’action'}; },
  tipOut(){ G.hoverKey = null; G.hoverAura = null; if(typeof hideTip === 'function') hideTip(); updateHover(); },
  async run(fn){ const undoBefore=typeof captureUndoPoint==='function'?captureUndoPoint():null;G.busy = true; try{ await fn(); if(typeof breatheFlushDetonation==='function')await breatheFlushDetonation(); } finally { G.busy = false;if(typeof storeUndoPoint==='function')storeUndoPoint(undoBefore);refresh(); } },
};
function unitAt(x, y, side){
  let best = null, bd = Infinity;
  for(const u of alive()){ if(side !== undefined && u.side !== side) continue; const d = Math.hypot(x-u.x, y-u.y); if(d <= u.r+0.35 && d < bd){ best = u; bd = d; } }
  return best;
}
// Clic droit : annule l'action en cours puis désélectionne le modèle (s'il n'a encore rien fait)
function boardRightClick(){
  if(G && G.lhpChoice){ G.lhpChoice.resolve(null); return; }   // Left-Hand Path : annuler le sort
  if(G && G.phase === 'deploy' && G.deploy && (typeof onlineActive==='function'&&onlineActive()?onlineInternal('deployCancel'):deployCancelHand())) return;   // clic droit pendant le déploiement : la figurine en main est reposée
  if(!G || !G.act || G.busy || G.cmdLock || isAI(G.act.unit.side)) return;
  G.mode = null; G.reachCells = []; G.losUnit = null; G.hoverWeapon = null;
  if(canCancel()){if(typeof onlineActive==='function'&&onlineActive())onlineInternal('cancelActivation');else cancelActivation();}else refresh();
}
// Galerie de déploiement : portraits des figurines restant à poser ; un clic prend la figurine en main, un clic droit la repose
function deployPick(id){
  const D = G && G.deploy; if(!D) return; const v = D.rest.find(x => x.id === id); if(!v) return;
  if(D.queue.length) D.rest.unshift(D.queue[0]);
  D.rest.splice(D.rest.indexOf(v), 1); D.queue = [v]; refresh();
}
function deployCancelHand(){
  const D = G.deploy; if(!D || !D.queue.length) return false;
  D.rest.unshift(D.queue[0]); D.queue = []; refresh(); return true;
}
function deployBarRender(){
  let bar = document.getElementById('deployBar');
  const D = G && G.phase === 'deploy' && G.deploy && !G.markerPlace ? G.deploy : null;
  if(!D){ if(bar) bar.style.display = 'none'; return; }
  if(!bar){ bar = document.createElement('div'); bar.id = 'deployBar'; document.body.append(bar); bar.addEventListener('contextmenu', e => { e.preventDefault(); deployCancelHand(); }); }
  const hand = D.queue[0], list = [...D.queue, ...D.rest].sort((a, b) => G.units.indexOf(a) - G.units.indexOf(b));
  bar.style.display = 'flex';
  bar.innerHTML = `<span class="dbl">À déployer<br><small>${list.length}</small></span>` + list.map(u => `<button class="dport${u === hand ? ' hand' : ''}" style="--oc:${OWNER_COL[u.side]}" ${u === hand ? '' : `onclick="deployPick(${u.id})"`} title="${esc(u.name)} — ${u.cost || 0} d.${u === hand ? ' (en main)' : ''}"><i>${esc(u.name)}</i><span class="dimg">${u.def.img ? `<img src="${IMG_BASE}${u.def.img}" alt="" data-initials="${portraitInitials(u.name)}" onerror="imageFallback(this)">` : `<span class="portrait-fallback">${portraitInitials(u.name)}</span>`}</span></button>`).join('');
}
function toggleLOS(u){ G.losUnit = G.losUnit === u ? null : u; }
// Orientation visuelle indépendante des actions et de la sélection de cible.
function rotationControls(u){
  let box=document.getElementById('unitRotation');
  if(!box){box=document.createElement('div');box.id='unitRotation';document.body.append(box);}
  G.rotationUnit=u;
  box.innerHTML=`<b>${deedText(u.name)}</b> · Orientation <button onclick="rotateSelected(-45)" title="Tourner de 45° à gauche">↶ 45°</button> <button onclick="rotateSelected(45)" title="Tourner de 45° à droite">↷ 45°</button> <button onclick="G.rotatingUnit=G.rotationUnit;this.textContent='Cliquez vers où regarder…'">Orienter vers…</button> <button onclick="G.rotationUnit.facing=null;G.rotatingUnit=null;rotationControls(G.rotationUnit)">Auto</button> <button onclick="closeRotationControls()" aria-label="Fermer l’orientation">×</button>`;
}
function closeRotationControls(){
  if(G){G.rotationUnit=null;G.rotatingUnit=null;}
  document.getElementById('unitRotation')?.remove();
}
function rotateSelected(degrees){
  const u=G.rotationUnit;if(!u || u.dead || !u.placed)return closeRotationControls();
  let angle=u.facing;
  if(!Number.isFinite(angle)){
    const target=hostiles(u).filter(e=>e.placed).sort((a,b)=>Math.hypot(a.x-u.x,a.y-u.y)-Math.hypot(b.x-u.x,b.y-u.y))[0];
    angle=target?Math.atan2(target.x-u.x,target.y-u.y):0;
  }
  u.facing=angle+degrees*Math.PI/180;
}
async function boardClick(x, y){
  if(G?.lhpChoice){ courtLHPClick(x, y); return; }   // Left-Hand Path : choix du point de redéploiement
  if(G?.prideMoveChoice){pridePetalsClick(x,y);return;}
  if(!G || G.busy) return;
  if(G.rotatingUnit){
    const u=G.rotatingUnit;
    if(!u.dead && u.placed && Math.hypot(x-u.x,y-u.y)>.01)u.facing=Math.atan2(x-u.x,y-u.y);
    G.rotatingUnit=null;rotationControls(u);return;
  }
  if(G.phase === 'terrain'){
    if(G.terrainPlacement)placeTerrain(x,y);else if(G.terrainMoving)moveTerrain(x,y);else selectTerrainAt(x,y);
    return;
  }
  if(G.markerPlace?.looter){const {side,n,done}=G.markerPlace;if(!validLooterCrate(x,y,side,n)){G.hint='Position invalide : gardez la caisse dans le cercle central, espacée des autres caisses et des obstacles.';refresh();return;}done({x,y});return;}
  if(lootersActive()&&G.act&&!isAI(G.act.unit.side)&&!G.cur.used.looterCrate&&!G.cur.carryingCrate){const crate=lootersCrateAt(x,y);if(crate&&Math.hypot(G.cur.x-crate.x,G.cur.y-crate.y)-G.cur.r<=1){const choice=await askFor(G.cur.side,'Ouvrir une caisse',[{label:'Porter la caisse',value:'carry'},{label:'Détruire (jet de réussite, +2 VP)',value:'destroy'},{label:'Piller les fournitures (jet de réussite, +1 VP)',value:'supplies'},{label:'Annuler',value:'cancel'}],'Un modèle à 1″ ou moins peut ouvrir une caisse.');if(choice!=='cancel')await UI.run(()=>lootersOpenCrate(G.cur,crate,choice));return;}}
  const hit = unitAt(x, y);
  if(hit && hit.placed && !(typeof onlineActive==='function'&&onlineActive()))rotationControls(hit);
  if(G.phase === 'deploy'){ if(hit){ toggleLOS(hit); return; } deployClick(x, y); return; }
  if(G.waitSelect){ const u = unitAt(x, y, G.waitSelect.side); if(u && !u.acted){ const r = G.waitSelect.res; G.waitSelect = null; G.losUnit = null; r(u); } else if(hit) toggleLOS(hit); return; }
  if(!G.act || isAI(G.act.unit.side)) return;
  const u = G.cur, m = G.mode;
  if(!m){ const p = unitAt(x, y); if(p && G.act.set.includes(p) && canCancel()){ if(typeof onlineActive==='function'&&onlineActive())onlineInternal('cancelActivation');else cancelActivation(); return; } if(p && G.act.set.includes(p)){ G.cur = p; refresh(); } if(p) toggleLOS(p); return; }
  const t = unitAt(x, y), ok = t && m.targets && m.targets.includes(t);
  if(m.type==='shoot' && G.scn.id==='breathe'){const c=breatheCloudTargets(u,m.wid).find(c=>Math.hypot(x-c.x,y-c.y)<=.65);if(c){await UI.run(async()=>{G.mode=null;await breatheAttackCloud(u,m.wid,c);});return;}}
  if(!t && (m.type === 'fight' || m.type === 'shoot') && typeof cacheAt === 'function'){ const c = cacheAt(x, y); if(c && cacheTargets(u, m.type === 'fight' ? 'melee' : 'ranged').includes(c)){ await UI.run(async () => { G.mode = null; await doCacheAttack(u, m.type === 'fight' ? u.melee[0] : (u.ranged.find(id => WEAPONS[id].kw.includes('heavy') && id === m.wid) || m.wid), c, m.type === 'fight'); }); return; } }
  if(!t && m.type === 'spell' && typeof cacheAt === 'function'){ const c = cacheAt(x, y); if(c && m.targets.includes(c)){ await UI.run(async () => { G.mode = null; await CAST[m.key].run(u, m.c, c); }); return; } }   // Burning Inferno sur une caisse de ravitaillement
  await UI.run(async () => {
    switch(m.type){
      case 'move': case 'retreat': case 'dashmove': {
        const k = cellIdx(x, y); if(await doMoveTo(u, k, G.reach, m.type === 'dashmove' ? 'dash' : m.type)){ G.mode = null; G.reachCells = []; }
        break; }
      case 'charge': if(ok){ G.mode = null; if(await doCharge(u, t) && !u.dead && !u.down && !G.act.done) await chainFight(u); } break;
      case 'shoot': if(ok){
        const melee = friends(u).filter(f => f.side === u.side && edge(f, t) <= 1.0);
        if(melee.length){
          const go = await askFor(u.side,'Tir dans une mêlée', [{label:'Tirer quand même', value:true}, {label:'Annuler', value:false}], `${t.name} est au corps à corps avec ${melee.map(f => f.name).join(', ')}. Lancez D6 : sur 1-3, vous devez viser un allié engagé (4-6 : la cible ennemie reste valide).`);
          if(!go) break;
        }
        G.mode = null; if(m.battery) await trainBatteryShoot(u, t); else await doShoot(u, m.wid, t); } break;
      case 'fight': if(ok){ G.mode = null; await doFight(u, t); } break;
      case 'spell': if(ok){ G.mode = null; await CAST[m.key].run(u, m.c, t); } break;
      case 'gaze': if(ok){ G.mode = null; await doGaze(u, t); } break;
      case 'vengeful': if(ok){ G.mode = null; await doVengeful(u, t); } break;
      case 'portal': if(await doPortal(u, x, y)) G.mode = null; break;   // point invalide : on peut en choisir un autre
      case 'sacrament': if(ok){ G.mode = null; await applySacrament(u, t, m.sac); } break;
      case 'god': if(ok){ G.mode = null; await applyGod(u, t); } break;
      case 'treat': if(ok){ G.mode = null; await applyTreat(u, t); } break;
      case 'pick': if(ok){ G.mode = null; await m.cb(t); } break;
      case 'cmdmove': { const k = cellIdx(x, y); if(await doMoveTo(m.unit, k, G.reach, 'move')){ G.mode = null; G.reachCells = []; m.done(); } break; }
      case 'holdFire': if(ok){ G.mode = null; G.forced = t; timedFx('holdfire', t.x, t.y); log(`${ulabel(u)} : Hold Your Fire ! ${ulabel(t)} devra être activé.`); endAct(); } break;
      case 'puppet1': if(ok) G.mode = {type:'puppet2', t}; break;
      case 'puppet2': G.mode = null; await applyPuppet(u, m.t, x, y); break;
      case 'rendpoint': G.mode = null; await itemsRendAt(u, x, y); break;
      case 'vomitpoint': G.mode = null; await itemsVomitAt(u, x, y); break;
    }
  });
}

// ---------- Rendu ----------
function frame(){ requestAnimationFrame(frame); if(G){ if(typeof updateGameReplay==='function')updateGameReplay(performance.now()); if(typeof trainSyncLevels === 'function') trainSyncLevels(); draw(); if(typeof render3d === 'function') render3d(); } }
const px = v => v*SC;
// Polygone de ligne de vue : lancer de rayons contre les murs
function losPolygon(u, maxRange = 70){
  const walls = G.terrain.filter(t => t.block), pts = [];
  for(let a = 0; a < 720; a++){
    const ang = a/720*Math.PI*2, dx = Math.cos(ang), dy = Math.sin(ang); let best = maxRange;
    for(const w of walls){
      let t0 = 0, t1 = 1e9, ok = true;
      for(const [o, d, lo, hi] of [[u.x, dx, w.x, w.x+w.w], [u.y, dy, w.y, w.y+w.h]]){
        if(Math.abs(d) < 1e-9){ if(o < lo || o > hi){ ok = false; break; } }
        else { let a1 = (lo-o)/d, a2 = (hi-o)/d; if(a1 > a2) [a1, a2] = [a2, a1]; t0 = Math.max(t0, a1); t1 = Math.min(t1, a2); if(t0 > t1){ ok = false; break; } }
      }
      if(ok && t0 > 0 && t0 < best) best = t0;
    }
    pts.push([u.x + dx*best, u.y + dy*best]);
  }
  return pts;
}
const imgCache = {};
const IMG_BASE = 'https://synod.trench-companion.com/wp-content/uploads/';
function tokenImg(u){
  const p = u.def.img; if(!p || !navigator.onLine) return null; const url = IMG_BASE + p;
  let e = imgCache[url]; if(!e){ e = imgCache[url] = {img:new Image(), ok:false, bad:false}; e.img.onload = () => e.ok = true; e.img.onerror = () => e.bad = true; e.img.src = url; }
  return e.ok ? e.img : null;
}
// Voie vue de dessus (2D) : traverses puis deux rails à ± 2,45″ de l'axe
function trainTrack2d(g, x, y, w, h){
  const k = w / 12, cx = x + w/2;
  for(let yy = y + 0.25*k; yy < y + h; yy += 0.95*k){ g.fillStyle = '#3a2c1d'; g.fillRect(cx - 2.6*k, yy, 5.2*k, 0.46*k); }
  [-1, 1].forEach(sg => { const rx = cx + sg*1.7*k; g.fillStyle = '#2b2d31'; g.fillRect(rx - .19*k, y, .38*k, h); g.fillStyle = '#8b8e95'; g.fillRect(rx - .05*k, y, .1*k, h); });
}
const ITEM_AURA_RULES = [
  {names:['Urn of Bitter Ashes'],r:[3],color:[157,166,168],style:'ash'},
  {names:['Banner of Desert Wind'],r:[24],color:[218,174,99],style:'sand'},
  {names:['Musical Instrument','Carnyx'],r:[4],color:[136,203,239],style:'sound'},
  {names:['Bagpipes'],r:[8,4],color:[151,205,255],style:'ward'},
  {names:['Angelic Instrument'],r:[8],color:[255,225,147],style:'sound'},
  {names:['Bells of Warding'],r:[4],color:[255,215,119],style:'sound'},
  {names:['Standard of Mammon'],r:[1],color:[197,69,73],style:'dominion'},
  {names:['Golden Calf Altar'],r:[3],color:[255,205,86],style:'gold'},
  {names:['Wrathful Cherub Face'],r:[1],color:[240,226,193],style:'halo'},
  {names:['Broken Crown'],r:[1],color:[119,201,102],style:'spores'},
  {names:['Crown of Hellfire'],r:[1],color:[255,93,46],style:'embers'},
  {names:['Butcher Bayonet'],r:[3],color:[220,121,105],style:'steel'},
  {names:['Minenhelm'],r:[1],color:[185,199,207],style:'steel'},
  {names:['Petals of Blood Roses'],r:[3],color:[222,80,122],style:'petals'},
  {names:["Queen's Bones"],r:[1],color:[235,224,190],style:'bones'},
  {names:['Horn of Luxuria'],r:[4],color:[217,126,215],style:'lure'},
  {names:['Spoils of Lust'],r:[1],color:[238,94,126],style:'heartbeat'},
  {names:['Jawed Bascinet'],r:[1],color:[148,190,104],style:'plague'},
  {names:['Lanx Ciborum Exquisitorum'],r:[8],color:[213,156,93],style:'lure'},
  {names:['Tawdry Finery'],r:[3],color:[223,169,228],style:'shimmer'},
];
function drawEquipmentAuras(){
  const now=Date.now()/1000;
  alive().filter(u=>u.placed&&u.items&&u.items.length).forEach(u=>{
    const held=u.items.map(n=>String(n).replace(/[’‘]/g,"'").toLowerCase());
    for(const aura of ITEM_AURA_RULES){
      if(!aura.names.some(n=>held.includes(n.toLowerCase())))continue;
      if(aura.style==='sand'&&u.down)continue; // Sandstorm ends while its bearer is Down.
      const [red,green,blue]=aura.color,pulse=Math.sin(now*1.35+u.id*.37),cx=px(u.x),cy=px(u.y);
      ctx.save();ctx.globalAlpha=.72;ctx.fillStyle=`rgba(${red},${green},${blue},.018)`;ctx.strokeStyle=`rgba(${red},${green},${blue},.2)`;ctx.lineWidth=1.4;ctx.shadowColor=`rgba(${red},${green},${blue},.36)`;ctx.shadowBlur=7;
      if(aura.style==='sound')ctx.setLineDash([px(.32),px(.22)]);
      else if(aura.style==='sand'||aura.style==='ash'||aura.style==='spores')ctx.setLineDash([px(.12),px(.32)]);
      else if(aura.style==='shimmer')ctx.setLineDash([px(.45),px(.16),px(.08),px(.16)]);
      aura.r.forEach((radius,i)=>{
        const R=px(radius + pulse*(i===0?.07:.035));
        ctx.beginPath();ctx.arc(cx,cy,R,0,Math.PI*2);ctx.fill();ctx.stroke();
        if(aura.style==='sand'||aura.style==='lure'||aura.style==='petals'){
          ctx.globalAlpha=.32;ctx.beginPath();ctx.arc(cx,cy,R*.72,now*(aura.style==='sand'?.035:.12),now*(aura.style==='sand'?.035:.12)+Math.PI*(aura.style==='petals'?.72:.48));ctx.stroke();ctx.globalAlpha=.72;
        }
      });
      ctx.setLineDash([]);ctx.shadowBlur=0;ctx.globalAlpha=.28+.08*pulse;ctx.fillStyle=`rgba(${red},${green},${blue},.7)`;ctx.beginPath();ctx.arc(cx,cy,px(u.r+.12),0,Math.PI*2);ctx.fill();ctx.restore();
    }
  });
}
let reachOutlineCache = { cells: null, path: null, gn: 0, cs: 0, scale: 0 };
function reachOutline(cells){
  if(reachOutlineCache.cells === cells && reachOutlineCache.gn === GN && reachOutlineCache.cs === CS && reachOutlineCache.scale === SC) return reachOutlineCache.path;
  const occupied = new Set(cells), edges = [], outgoing = new Map();
  const addEdge = (x1, y1, x2, y2, dir) => {
    const edge = {x1, y1, x2, y2, dir, used:false}, key = `${x1},${y1}`;
    if(!outgoing.has(key)) outgoing.set(key, []);
    outgoing.get(key).push(edge); edges.push(edge);
  };
  for(const k of cells){
    const x = k % GN, y = Math.floor(k / GN);
    if(!occupied.has(k-GN)) addEdge(x, y, x+1, y, 0);
    if(x+1 >= GN || !occupied.has(k+1)) addEdge(x+1, y, x+1, y+1, 1);
    if(y+1 >= GN || !occupied.has(k+GN)) addEdge(x+1, y+1, x, y+1, 2);
    if(x === 0 || !occupied.has(k-1)) addEdge(x, y+1, x, y, 3);
  }
  const loops = [];
  for(const first of edges){
    if(first.used) continue;
    const points = [[first.x1, first.y1]], start = `${first.x1},${first.y1}`;
    let edge = first, guard = 0;
    while(edge && !edge.used && guard++ <= edges.length){
      edge.used = true; points.push([edge.x2, edge.y2]);
      const key = `${edge.x2},${edge.y2}`;
      if(key === start) break;
      const candidates = (outgoing.get(key) || []).filter(e => !e.used);
      candidates.sort((a,b) => ([1,0,3,2].indexOf((a.dir-edge.dir+4)%4) - [1,0,3,2].indexOf((b.dir-edge.dir+4)%4)));
      edge = candidates[0];
    }
    if(points.length > 3 && points.at(-1)[0] === points[0][0] && points.at(-1)[1] === points[0][1]){
      points.pop();
      let smooth = points;
      for(let pass=0; pass<2; pass++){
        const next = [];
        for(let i=0; i<smooth.length; i++){
          const a=smooth[i], b=smooth[(i+1)%smooth.length];
          next.push([a[0]*.75+b[0]*.25,a[1]*.75+b[1]*.25],[a[0]*.25+b[0]*.75,a[1]*.25+b[1]*.75]);
        }
        smooth=next;
      }
      loops.push(smooth);
    }
  }
  const path = new Path2D();
  for(const loop of loops){
    loop.forEach(([x,y],i) => { if(i===0) path.moveTo(px(x*CS),px(y*CS)); else path.lineTo(px(x*CS),px(y*CS)); });
    path.closePath();
  }
  reachOutlineCache = {cells, path, gn:GN, cs:CS, scale:SC};
  return path;
}
function draw(){
  const V3 = typeof VIEW3D !== 'undefined' && VIEW3D && !!R3;   // en 3D, ce canvas ne sert que de surcouche transparente posée sur le sol
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
  if(!V3){ ctx.fillStyle = '#39342a'; ctx.fillRect(0, 0, cv.width, cv.height); drawTerrain(); }
  ctx.strokeStyle = 'rgba(255,255,255,.05)'; ctx.lineWidth = 1;
  if(!V3) for(let i = 0; i <= BW; i += 6){ ctx.beginPath(); ctx.moveTo(px(i), 0); ctx.lineTo(px(i), cv.height); ctx.moveTo(0, px(i)); ctx.lineTo(cv.width, px(i)); ctx.stroke(); }
  if(G.phase === 'deploy' || G.phase === 'terrain'){ SETUP.forEach((_,s) => { if(betrayalActive() && G.betrayal.zones[s] == null) return; const z = zoneOf(s); ctx.fillStyle = OWNER_COL[s] + '22'; ctx.fillRect(px(z.x0), px(z.y0), px(z.x1 - z.x0), px(z.y1 - z.y0)); }); }
  for(const m of G.trenchMines||[]){if(m.removed)continue;ctx.save();ctx.fillStyle=m.revealed?'#aaa':'#ffce63';ctx.beginPath();ctx.arc(px(m.x),px(m.y),px(.25),0,7);ctx.fill();ctx.font='bold 12px sans-serif';ctx.textAlign='center';ctx.fillText(String(m.id),px(m.x),px(m.y)-10);ctx.restore();}
  if(typeof breatheDraw==='function')breatheDraw();
  if(typeof pridePetalsDraw==='function')pridePetalsDraw();
  if(lootersActive())lootersDrawPlacement();
  if(betrayalActive())btDraw();
  if(lootersActive()&&!V3)(G.crates||[]).forEach(c=>{if(c.state==='carried'){const u=G.units.find(v=>v.id===c.carrier);if(u){c.x=u.x;c.y=u.y;}}if(!['ground','carried'].includes(c.state))return;ctx.save();ctx.fillStyle='rgba(255,211,77,.25)';ctx.strokeStyle='#ffd34d';ctx.lineWidth=3;ctx.beginPath();ctx.arc(px(c.x),px(c.y),px(1),0,Math.PI*2);ctx.fill();ctx.stroke();ctx.font='bold 13px sans-serif';ctx.textAlign='center';const label=`Caisse ${c.id+1}${c.state==='carried'?' · portée':''}`,labelW=ctx.measureText(label).width+12;ctx.fillStyle='#241b08';ctx.fillRect(px(c.x)-labelW/2,px(c.y)-px(1)-21,labelW,19);ctx.fillStyle='#ffe795';ctx.fillText(label,px(c.x),px(c.y)-px(1)-7);ctx.fillStyle=c.state==='carried'?'#ffe59b':'#b8792e';ctx.strokeStyle='#f3cc72';ctx.lineWidth=2;ctx.fillRect(px(c.x-.45),px(c.y-.35),px(.9),px(.7));ctx.strokeRect(px(c.x-.45),px(c.y-.35),px(.9),px(.7));ctx.fillStyle='#44484b';[-.3,.24].forEach(dx=>ctx.fillRect(px(c.x+dx),px(c.y-.35),px(.06),px(.7)));ctx.strokeStyle='#e2bd75';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(px(c.x-.4),px(c.y-.28));ctx.lineTo(px(c.x+.4),px(c.y+.28));ctx.stroke();ctx.restore();});
  if(G.markerPlace&&!G.markerPlace.looter && typeof drawMarkerZones === 'function') drawMarkerZones();
  (G.caches || []).forEach(c => { if(!c.alive){ ctx.fillStyle = 'rgba(70,45,20,.6)'; ctx.fillRect(px(c.x - .5), px(c.y - .3), px(1), px(.6)); return; } const s = px(c.r); ctx.save(); ctx.translate(px(c.x), px(c.y)); ctx.fillStyle = 'rgba(255,200,60,.2)'; ctx.beginPath(); ctx.arc(0, 0, s*2.1, 0, 7); ctx.fill(); ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, s*2.1, 0, 7); ctx.stroke(); ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(-s + 3, -s + 4, 2*s, 2*s); ctx.fillStyle = '#9a7040'; ctx.fillRect(-s, -s, 2*s, 2*s); ctx.strokeStyle = '#3d2a14'; ctx.lineWidth = 2; ctx.strokeRect(-s, -s, 2*s, 2*s); ctx.beginPath(); ctx.moveTo(-s, -s); ctx.lineTo(s, s); ctx.moveTo(s, -s); ctx.lineTo(-s, s); ctx.stroke(); ctx.fillStyle = '#c9a15a'; ctx.fillRect(-s, -2, 2*s, 4); ctx.restore();
    if(G.cur && G.mode && (G.mode.type === 'fight' || G.mode.type === 'shoot') && cacheTargets(G.cur, G.mode.type === 'fight' ? 'melee' : 'ranged').includes(c)){ ctx.strokeStyle = '#ff5544'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(px(c.x), px(c.y), s + 6, 0, 7); ctx.stroke(); } });
  (G.objectives || []).forEach(o => { const c = claimControl(o), col = c < 0 ? '#e8d27a' : OWNER_COL[c]; ctx.save(); ctx.strokeStyle = col; ctx.fillStyle = col + '22'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]); ctx.fillRect(px(o.x), px(o.y), px(o.w), px(o.h)); ctx.strokeRect(px(o.x), px(o.y), px(o.w), px(o.h)); ctx.setLineDash([]); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(px(o.cx - 0.6), px(o.cy - 0.6)); ctx.lineTo(px(o.cx + 0.6), px(o.cy + 0.6)); ctx.moveTo(px(o.cx + 0.6), px(o.cy - 0.6)); ctx.lineTo(px(o.cx - 0.6), px(o.cy + 0.6)); ctx.stroke(); const cc = claimCounts(o); ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.shadowColor = '#000'; ctx.shadowBlur = 4; [0, 1].forEach(sd => { ctx.fillStyle = OWNER_COL[sd]; ctx.fillText(cc.on[sd] + ' sur la ruine', px(o.cx), px(o.cy) + px(1.7) + sd * 15); }); ctx.restore(); });   // décompte des deux camps (v1.1 : seuls les modèles sur la ruine comptent)
  if(typeof drawPermanentAuras === 'function') drawPermanentAuras();   // auras permanentes (instruments, chants, bannières…), sous les zones de déplacement
  if(G.reachCells.length){ ctx.fillStyle = G.mode && G.mode.type === 'retreat' ? 'rgba(240,180,60,.28)' : 'rgba(90,220,130,.28)'; ctx.fill(reachOutline(G.reachCells), 'evenodd'); }
  if(G.phase==='terrain'){
    const selected=G.terrainSelected===null?null:G.terrainPieces[G.terrainSelected];
    if(selected){ctx.save();ctx.strokeStyle='#ffe17a';ctx.lineWidth=3;ctx.strokeRect(px(selected.x),px(selected.y),px(selected.w),px(selected.h));ctx.restore();}
    if((G.terrainPlacement || G.terrainMoving && selected) && G.hover){
      const p=G.terrainMoving?{...selected,x:G.hover.x-selected.w/2,y:G.hover.y-selected.h/2}:terrainPlacementPiece(G.hover.x,G.hover.y);
      const error=terrainPlacementError(p,G.terrainMoving?G.terrainSelected:null);
      ctx.save();ctx.fillStyle=error?'rgba(255,70,60,.25)':'rgba(100,230,150,.25)';ctx.strokeStyle=error?'#ff5544':'#7dff9b';ctx.lineWidth=2;ctx.setLineDash([5,3]);
      ctx.fillRect(px(p.x),px(p.y),px(p.w),px(p.h));ctx.strokeRect(px(p.x),px(p.y),px(p.w),px(p.h));ctx.restore();
    }
  }
  if(G.mode && G.mode.type === 'portal' && G.cur){ ctx.save(); ctx.strokeStyle = '#bd75ff'; ctx.fillStyle = 'rgba(167,77,255,.10)'; ctx.lineWidth = 2; ctx.setLineDash([9, 6]); ctx.beginPath(); ctx.arc(px(G.cur.x), px(G.cur.y), px(6), 0, 7); ctx.fill(); ctx.stroke(); ctx.restore(); }   // Goetic Portal : zone de redéploiement
  if(G.hoverAura){   // survol d'un objet ou d'une capacité à aura : cercle de portée autour du porteur
    const au = G.hoverAura, ao = G.units.find(x => x.id === au.uid);
    if(ao && !ao.dead && ao.placed){ const R = px(au.r + ao.r); ctx.save(); ctx.fillStyle = 'rgba(217,180,74,.13)'; ctx.strokeStyle = 'rgba(240,205,100,.95)'; ctx.lineWidth = 2.5; ctx.setLineDash([9, 6]); ctx.beginPath(); ctx.arc(px(ao.x), px(ao.y), R, 0, 7); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center'; ctx.shadowColor = '#000'; ctx.shadowBlur = 4; ctx.fillText((au.label ? au.label + ' · ' : '') + au.r + '″', px(ao.x), px(ao.y) - R - 6);
      ctx.restore();
      alive().filter(f => f !== ao && edge(ao, f) <= au.r).forEach(f => { ctx.strokeStyle = f.side === ao.side ? 'rgba(120,230,150,.9)' : 'rgba(255,120,100,.9)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(px(f.x), px(f.y), px(f.r + 0.4), 0, 7); ctx.stroke(); }); }   // modèles inclus : vert pour les alliés, rouge pour les ennemis
  }
  if(G.hoverKey === 'ex:cmd' && G.cur && !G.mode && !isAI(G.cur.side) && typeof cmdCandidates === 'function'){   // survol de Hegemon's Will : zone de 18'' et Bereaved candidats
    const hu = G.cur; ctx.save(); ctx.fillStyle = 'rgba(120,210,255,.08)'; ctx.strokeStyle = 'rgba(120,210,255,.7)'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]); ctx.beginPath(); ctx.arc(px(hu.x), px(hu.y), px(18 + hu.r), 0, 7); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = '#5fe08a'; ctx.lineWidth = 3.5; cmdCandidates(hu).forEach(b => { ctx.beginPath(); ctx.arc(px(b.x), px(b.y), px(b.r + 0.45), 0, 7); ctx.stroke(); }); ctx.restore();
  }
  const cu = G.cur, m = G.mode;
  if(m && cu && !isAI(cu.side)){
    if(m.type === 'shoot'){ ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.setLineDash([6, 6]); const w = WEAPONS[m.wid], O = (m.battery && G.train) ? G.train.battery : cu; ctx.beginPath(); ctx.arc(px(O.x), px(O.y), px(w.range), 0, 7); ctx.stroke(); ctx.beginPath(); ctx.arc(px(O.x), px(O.y), px(w.range/2), 0, 7); ctx.stroke(); ctx.setLineDash([]); }
    if(m.type === 'charge'){ ctx.strokeStyle = 'rgba(255,200,100,.35)'; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.arc(px(cu.x), px(cu.y), px(12+cu.r), 0, 7); ctx.stroke(); ctx.setLineDash([]); }
    if(m.rangeR){ ctx.save(); ctx.fillStyle = 'rgba(120,210,255,.08)'; ctx.strokeStyle = 'rgba(120,210,255,.7)'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]); ctx.beginPath(); ctx.arc(px(cu.x), px(cu.y), px(m.rangeR + cu.r), 0, 7); ctx.fill(); ctx.stroke(); ctx.restore(); }
    (m.targets || []).forEach(t => { ctx.strokeStyle = m.friendly ? '#5fe08a' : '#ff5544'; ctx.lineWidth = m.friendly ? 3.5 : 2.5; ctx.beginPath(); ctx.arc(px(t.x), px(t.y), px(t.r+0.35), 0, 7); ctx.stroke(); });
    if(G.hover && m.targets && m.type === 'shoot'){
      const t = unitAt(G.hover.x, G.hover.y); if(t && m.targets.includes(t)){ ctx.strokeStyle = '#ff8'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(px(cu.x), px(cu.y)); ctx.lineTo(px(t.x), px(t.y)); ctx.stroke(); }
    }
  }
  // lien Fireteam
  alive().forEach(u => { if(u.ft){ const p = alive(u.side).find(f => f.ft === u.ft && f.id > u.id); if(p){ ctx.strokeStyle = OWNER_COL[u.side] + '88'; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.moveTo(px(u.x), px(u.y)); ctx.lineTo(px(p.x), px(p.y)); ctx.stroke(); ctx.setLineDash([]); } } });
  G.units.filter(u => u.dead && u.placed).forEach(u => { ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.arc(px(u.x), px(u.y), px(u.r*0.8), 0, 7); ctx.fill(); ctx.fillStyle = '#999'; ctx.font = `${px(0.9)}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('✝', px(u.x), px(u.y)+px(0.3)); });
  if(G.hoverWeapon){   // survol d'une arme de tir (même indisponible) : sa portée et ce que le modèle voit dedans
    const hw = G.hoverWeapon, HL = G.units.find(x => x.id === hw.uid), hwp = WEAPONS[hw.wid];
    if(HL && !HL.dead && HL.placed && hwp && hwp.range){
      const poly = losPolygon(HL, hwp.range); ctx.save(); ctx.beginPath(); poly.forEach((p, i) => i ? ctx.lineTo(px(p[0]), px(p[1])) : ctx.moveTo(px(p[0]), px(p[1]))); ctx.closePath(); ctx.fillStyle = 'rgba(120,200,255,.14)'; ctx.fill(); ctx.strokeStyle = 'rgba(120,200,255,.55)'; ctx.lineWidth = 1; ctx.stroke();
      ctx.strokeStyle = 'rgba(150,215,255,.9)'; ctx.lineWidth = 2; ctx.setLineDash([9, 6]); ctx.beginPath(); ctx.arc(px(HL.x), px(HL.y), px(hwp.range + HL.r), 0, 7); ctx.stroke(); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(px(HL.x), px(HL.y), px(hwp.range / 2 + HL.r), 0, 7); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#cfeaff'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center'; ctx.shadowColor = '#000'; ctx.shadowBlur = 4; ctx.fillText(hwp.n + ' · portée ' + hwp.range + '″', px(HL.x), px(HL.y) - px(hwp.range + HL.r) - 6); ctx.restore();
      alive().forEach(o => { if(o === HL || edge(HL, o) > hwp.range) return; const seen = hasLOS(HL, o) && !isHidden(o);
        ctx.strokeStyle = seen ? (o.side === HL.side ? '#7dff9b' : '#ff6a5a') : '#888'; ctx.lineWidth = seen ? 3 : 1.2; ctx.setLineDash(seen ? [] : [3, 3]); ctx.beginPath(); ctx.arc(px(o.x), px(o.y), px(o.r * 1.2) + 4, 0, 7); ctx.stroke(); ctx.setLineDash([]); });
    }
  }
  let LOSU = G.losUnit;   // pendant le déploiement : ligne de vue de la figurine qu'on place, sous le curseur (elle disparaît une fois posée)
  if(G.phase === 'deploy' && G.deploy && G.deploy.queue.length && G.hover && !G.deploy.queue[0].placed) LOSU = Object.assign({}, G.deploy.queue[0], {x:G.hover.x, y:G.hover.y});
  if(LOSU && !LOSU.dead){
    const L = LOSU, range = m && m.type === 'shoot' && L === cu ? WEAPONS[m.wid].range : undefined, poly = losPolygon(L, range);
    ctx.beginPath(); poly.forEach((p, i) => i ? ctx.lineTo(px(p[0]), px(p[1])) : ctx.moveTo(px(p[0]), px(p[1]))); ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,160,.13)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,160,.5)'; ctx.lineWidth = 1; ctx.stroke();
    alive().forEach(o => { if(o === L) return; const v = hasLOS(L, o) && (range === undefined || edge(L, o) <= range); ctx.strokeStyle = v ? '#7dff9b' : '#777'; ctx.lineWidth = v ? 2.5 : 1; ctx.setLineDash(v ? [] : [3, 3]); ctx.beginPath(); ctx.arc(px(o.x), px(o.y), px(o.r*1.2)+4, 0, 7); ctx.stroke(); ctx.setLineDash([]); });
  }
  if(!V3 && typeof drawTrain === 'function') drawTrain();   // en 3D, portes, canon et caisses sont des modèles : pas de dessin au sol
  if(!V3) alive().filter(u => u.placed).forEach(drawUnit);
  drawEquipmentAuras();
  if(!V3) drawLhpPortals2d();
  G.shots = G.shots.filter(s => (s.t += 0.02) < 1.5);
  G.shots.forEach(s => { if(s.pellets) drawPellets(s); else drawBullet(s); });   // une balle par attaque ; gerbe de plombs pour les fusils à pompe
  if(G.deploy && G.deploy.queue.length && G.hover){ const u = G.deploy.queue[0]; const ok = validPlace(u, G.hover.x, G.hover.y);
    if(!V3){ ctx.globalAlpha = .6; ctx.fillStyle = ok ? OWNER_COL[u.side] : '#f33'; ctx.beginPath(); ctx.arc(px(G.hover.x), px(G.hover.y), px(u.r), 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
    else if(!ok){ ctx.strokeStyle = '#f33'; ctx.lineWidth = 2; ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.arc(px(G.hover.x), px(G.hover.y), px(u.r), 0, 7); ctx.stroke(); ctx.setLineDash([]); }   // en 3D la figurine elle-même suit le curseur ; seul un liseré rouge signale une position invalide
  }
  if(G.blastFx){ const b = G.blastFx; b.t += 0.03; if(b.t > 1) G.blastFx = null; else { const g = Math.min(1, 0.3 + b.t*2.4), a = 1 - b.t; ctx.fillStyle = `rgba(255,140,40,${0.55*a})`; ctx.beginPath(); ctx.arc(px(b.x), px(b.y), px(b.r*g), 0, 7); ctx.fill(); ctx.fillStyle = `rgba(255,240,170,${0.9*a})`; ctx.beginPath(); ctx.arc(px(b.x), px(b.y), px(b.r*g*0.45), 0, 7); ctx.fill(); ctx.strokeStyle = `rgba(255,90,20,${a})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(px(b.x), px(b.y), px(b.r*g), 0, 7); ctx.stroke(); } }
  G.slashes = (G.slashes || []).filter(s => (s.t += 0.035) < 1);
  G.slashes.forEach(s => { const k = s.t, R = s.r + 0.9; ctx.save(); ctx.translate(px(s.x), px(s.y)); ctx.rotate(s.ang + Math.PI/2); ctx.lineCap = 'round'; ctx.shadowColor = '#fff'; ctx.shadowBlur = 8;
    [[-0.45, 0], [0, 0.12], [0.45, 0.24]].forEach(([ox, dl]) => { const p = Math.min(1, Math.max(0, (k - dl)/0.5)); if(p <= 0) return; const a = (1 - k) ; ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = 3.2*(1 - k*0.5); ctx.beginPath(); ctx.moveTo(px(ox*R - R*0.9), px(-R*0.9 + 0.0)); ctx.lineTo(px(ox*R - R*0.9 + 1.8*R*p), px(-R*0.9 + 1.8*R*p)); ctx.stroke(); }); ctx.restore(); });
  (G.lobs || []).forEach(L => { const k = L.t, x = L.ax + (L.bx - L.ax)*k, y = L.ay + (L.by - L.ay)*k, h = Math.sin(Math.PI*k), r = 0.28 + 0.22*h;
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(px(x), px(y), px(r), px(r*0.7), 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#0a0a0a'; ctx.strokeStyle = '#6a6a6a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(px(x), px(y) - px(h*1.6), px(r), 0, 7); ctx.fill(); ctx.stroke(); });
  if(!V3 && typeof AbilityFx !== 'undefined') AbilityFx.draw2d();   // effets des capacités, vus de dessus
  if(!V3) drawRollTags();
  // Pulsation discrète quand une aura passive affecte réellement un adversaire.
  alive().filter(a=>!a.down&&(a.abil.has('hymns')||a.abil.has('dread')||a.abil.has('cleric'))).forEach(a=>{
    const active=(a.abil.has('hymns')&&foes(a).some(e=>edge(a,e)<=hymnRange(a)))||(a.abil.has('dread')&&foes(a).some(e=>edge(a,e)<=8))||(a.abil.has('cleric')&&alive(a.side).some(f=>edge(a,f)<=8&&foes(f).some(e=>e.kw.has('fear')&&edge(f,e)<=1)));
    if(!active)return;const pulse=.75+.12*Math.sin(Date.now()/170),col=a.abil.has('dread')?'#d17aff':a.abil.has('hymns')?'#f05b76':'#ffe18a';
    ctx.save();ctx.globalAlpha=.7;ctx.strokeStyle=col;ctx.shadowColor=col;ctx.shadowBlur=10;ctx.lineWidth=2.4;ctx.beginPath();ctx.arc(px(a.x),px(a.y),px(a.r+pulse),0,Math.PI*2);ctx.stroke();ctx.restore();
  });
  G.fx = G.fx.filter(f => (f.t = ['samael','crucifix','portal','puppet','sacrament','fortify','blessing','heal','conceal','holdfire','ability','deathBurst'].includes(f.kind) ? (Date.now()-f.started)/f.duration : f.t+(f.spd || 0.012)) < 1);
  G.fx.forEach(f => {
    if(f.kind === 'deathBurst'){
      const p=f.t, fade=1-p, x=px(f.x), y=px(f.y), radius=px((f.r||.35)*(.7+2.8*p));
      ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=fade;ctx.lineCap='round';ctx.shadowColor='#ff5a24';ctx.shadowBlur=18;
      const grad=ctx.createRadialGradient(x,y,0,x,y,Math.max(1,radius*.72));grad.addColorStop(0,'rgba(255,255,220,.95)');grad.addColorStop(.28,'rgba(255,188,62,.85)');grad.addColorStop(1,'rgba(255,48,20,0)');
      ctx.fillStyle=grad;ctx.beginPath();ctx.arc(x,y,Math.max(1,radius*.72),0,Math.PI*2);ctx.fill();
      ctx.strokeStyle='#ffb33f';ctx.lineWidth=3;ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.stroke();
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6+(i%2)*.12, inner=radius*(.35+(i%3)*.07), outer=radius*(.85+(i%4)*.11);
        ctx.strokeStyle=i%3===0?'#fff1b0':i%2?'#ff542b':'#ffd05c';ctx.lineWidth=i%3===0?2.5:1.7;
        ctx.beginPath();ctx.moveTo(x+Math.cos(a)*inner,y+Math.sin(a)*inner);ctx.lineTo(x+Math.cos(a)*outer,y+Math.sin(a)*outer);ctx.stroke();
        const shardP=Math.min(1,p*1.4), sx=x+Math.cos(a)*outer*shardP, sy=y+Math.sin(a)*outer*shardP;
        ctx.fillStyle=i%2?'#ff6b30':'#ffe18a';ctx.beginPath();ctx.arc(sx,sy,Math.max(1,px(.035)*(1-p)),0,Math.PI*2);ctx.fill();
      }
      ctx.restore();return;
    }
    if(f.kind === 'ability'){
      const p=f.t, fade=Math.sin(Math.PI*p), x=px(f.x), y=px(f.y), tx=px(f.tx), ty=px(f.ty), radius=px(.35+1.05*p), name=f.ability||'';
      const palette={aim:'#ffe66d',loud:'#65d8ff',heal:'#8fff9d',wrath:'#ff713d',orthodoxy:'#ffe58a',whip:'#e6d2a0',judgement:'#fff1a0',voice:'#74dfff',gas:'#a6c77a',infection:'#9bdf64',transfer:'#8dce62',craving:'#b9ed65',grasp:'#a960c9',devour:'#d95b58',aura:'#c56bdb',gaze:'#ee657e',scripture:'#ffd67b',swap:'#bd8aff',pain:'#e879dc',blood:'#d7354e',shadow:'#9d93bd',moon:'#a7bdff',beast:'#d7b47e',portal:'#bd75ff',secret:'#63c7b0',obstacle:'#ff9b52',wail:'#bd88ff',fade:'#a7c9d9',dog:'#edc28b',blessing:'#ffe58a',greed:'#e4bd58',psalm:'#fff0ad',push:'#f3c1ff'};
      const col=palette[name]||'#d8c9ff';
      ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=Math.max(.08,fade);ctx.strokeStyle=col;ctx.fillStyle=col;ctx.shadowColor=col;ctx.shadowBlur=14;ctx.lineWidth=2.6;
      if(f.tx !== f.x || f.ty !== f.y){
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(tx,ty);ctx.stroke();
        ctx.beginPath();ctx.arc(tx,ty,Math.max(px(.18),px(f.tr||.25)+radius*.35),0,Math.PI*2);ctx.stroke();
      }
      if(['gaze','scripture','judgement','voice','transfer','pain','blood','psalm','push'].includes(name)){
        const cx=(x+tx)/2, cy=(y+ty)/2;ctx.beginPath();ctx.arc(cx,cy,radius*.55,0,Math.PI*2);ctx.stroke();
      }else if(name==='aim'){
        const q=radius*.6;ctx.beginPath();ctx.arc(x,y,q,0,Math.PI*2);ctx.moveTo(x-q*1.4,y);ctx.lineTo(x-q*.75,y);ctx.moveTo(x+q*.75,y);ctx.lineTo(x+q*1.4,y);ctx.moveTo(x,y-q*1.4);ctx.lineTo(x,y-q*.75);ctx.moveTo(x,y+q*.75);ctx.lineTo(x,y+q*1.4);ctx.stroke();
      }else if(name==='whip'||name==='grasp'||name==='dog'){
        ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo((x+tx)/2+Math.sin(p*10)*px(.35),(y+ty)/2-px(.5),tx,ty);ctx.stroke();
      }else if(name==='gas'||name==='infection'||name==='aura'||name==='moon'||name==='obstacle'){
        for(let i=0;i<5;i++){const a=i*1.256+p*2,rr=radius*(.55+(i%2)*.18);ctx.beginPath();ctx.arc(x+Math.cos(a)*rr,y+Math.sin(a)*rr,px(.12+.04*Math.sin(p*8+i)),0,Math.PI*2);ctx.fill();}
        ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.stroke();
      }else if(name==='fade'||name==='shadow'||name==='portal'||name==='swap'||name==='secret'){
        ctx.beginPath();ctx.ellipse(x,y,radius,radius*.42,p*2,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.ellipse(x,y,radius*.72,radius*.3,-p*2,0,Math.PI*2);ctx.stroke();
      }else{
        ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.arc(x,y,radius*.55,0,Math.PI*2);ctx.stroke();
      }
      ctx.restore();return;
    }
    if(f.kind === 'portal'){
      const p=f.t, alpha=Math.sin(Math.PI*p), x=px(f.x), y=px(f.y), radius=px(.25+1.25*p);
      ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=alpha;ctx.translate(x,y);ctx.rotate(p*2.4);
      for(let i=0;i<3;i++){ctx.beginPath();ctx.ellipse(0,0,radius*(1-i*.19),radius*(.34+i*.1),0,0,Math.PI*2);ctx.strokeStyle=i===1?'#e7baff':'#a74dff';ctx.lineWidth=3-i*.5;ctx.shadowColor='#bc70ff';ctx.shadowBlur=14;ctx.stroke();}
      ctx.restore();return;
    }
    if(f.kind === 'sacrament'){
      const p=f.t, alpha=Math.min(1,p/.18)*Math.min(1,(1-p)/.28), x=px(f.x), y=px(f.y)-px(.6*p), h=px(.42), w=px(.13);
      ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=alpha;ctx.shadowColor='#ffd44d';ctx.shadowBlur=18;
      ctx.strokeStyle='#fff0a0';ctx.lineWidth=3;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x,y-h);ctx.lineTo(x,y+h);ctx.moveTo(x-w,y-h*.28);ctx.lineTo(x+w,y-h*.28);ctx.stroke();
      ctx.strokeStyle='#ffbf28';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(x,y-h);ctx.lineTo(x,y+h);ctx.moveTo(x-w,y-h*.28);ctx.lineTo(x+w,y-h*.28);ctx.stroke();ctx.restore();return;
    }
    if(f.kind === 'puppet'){
      const target=G.units.find(u=>u.id===f.uid);if(!target)return;
      const p=f.t, alpha=Math.max(0,1-p), ax=px(f.x), ay=px(f.y), bx=px(target.x), by=px(target.y);
      ctx.save();ctx.globalAlpha=alpha;ctx.shadowColor='#c17aff';ctx.shadowBlur=12;ctx.lineWidth=2.2;ctx.lineCap='round';
      for(let i=0;i<3;i++){const offset=(i-1)*px(.12), wave=Math.sin(p*16+i*2)*px(.18);ctx.strokeStyle=['#e9c7ff','#b96cff','#f3dcff'][i];ctx.beginPath();ctx.moveTo(ax+offset,ay);ctx.quadraticCurveTo((ax+bx)/2+wave,(ay+by)/2+offset,bx+offset,by);ctx.stroke();}
      ctx.restore();return;
    }
    if(f.kind === 'fortify' || f.kind === 'blessing' || f.kind === 'heal' || f.kind === 'conceal' || f.kind === 'holdfire'){
      const p=f.t, fade=1-p, x=px(f.x), y=px(f.y), radius=px(.35+1.15*p);
      ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=fade;
      if(f.kind === 'fortify'){
        ctx.strokeStyle='#8ed8ff';ctx.shadowColor='#55baff';ctx.shadowBlur=15;ctx.lineWidth=3;
        ctx.beginPath();ctx.arc(x,y,radius,Math.PI*1.1,Math.PI*1.9);ctx.lineTo(x+radius*.7,y+radius*.45);ctx.lineTo(x,y+radius*.68);ctx.lineTo(x-radius*.7,y+radius*.45);ctx.closePath();ctx.stroke();
      }else if(f.kind === 'blessing'){
        const yy=y-px(.7*p);ctx.strokeStyle='#ffe88a';ctx.shadowColor='#ffd347';ctx.shadowBlur=18;ctx.lineWidth=3;
        ctx.beginPath();ctx.ellipse(x,yy,px(.48+.45*p),px(.16+.1*p),0,0,Math.PI*2);ctx.stroke();
        for(let i=0;i<4;i++){const a=p*4+i*Math.PI/2;ctx.beginPath();ctx.arc(x+Math.cos(a)*px(.42),yy+Math.sin(a)*px(.3),2.5,0,Math.PI*2);ctx.fillStyle='#fff2a8';ctx.fill();}
      }else if(f.kind === 'heal'){
        ctx.strokeStyle='#8fff9d';ctx.shadowColor='#45f06a';ctx.shadowBlur=15;ctx.lineWidth=3;
        ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.stroke();ctx.font='bold 20px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#b8ffc0';ctx.fillText('+',x,y-px(.4+p*.65));
      }else if(f.kind === 'conceal'){
        ctx.shadowColor='#9adfff';ctx.shadowBlur=12;
        for(let i=0;i<6;i++){const a=i*Math.PI/3+p*1.5, rr=px(.25+.75*p);ctx.beginPath();ctx.arc(x+Math.cos(a)*rr,y+Math.sin(a)*rr-px(.25*p),px(.12+.08*p),0,Math.PI*2);ctx.fillStyle='rgba(160,220,255,.45)';ctx.fill();}
      }else{
        const yy=y-px(.7+p*.25);ctx.globalAlpha=Math.min(1,p/.15)*fade;ctx.strokeStyle='#ff4d55';ctx.shadowColor='#ff2838';ctx.shadowBlur=14;ctx.lineWidth=3;
        ctx.beginPath();ctx.arc(x,yy,px(.23),0,Math.PI*2);ctx.moveTo(x-px(.16),yy+px(.16));ctx.lineTo(x+px(.16),yy-px(.16));ctx.stroke();
      }
      ctx.restore();return;
    }
    if(f.kind === 'crucifix'){
      const rise=Math.min(1,f.t/.22), fade=Math.min(1,(1-f.t)/.32), alpha=rise*fade;
      const x=px(f.x), y=px(f.y)-px(.55*rise), h=px(.48), w=px(.14);
      ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=alpha;
      ctx.shadowColor='#ffd44d';ctx.shadowBlur=22;
      ctx.strokeStyle='#fff1a3';ctx.lineWidth=Math.max(2,px(.12));ctx.lineCap='round';
      ctx.beginPath();ctx.moveTo(x,y-h);ctx.lineTo(x,y+h);ctx.moveTo(x-w,y-h*.3);ctx.lineTo(x+w,y-h*.3);ctx.stroke();
      ctx.shadowBlur=8;ctx.strokeStyle='#ffbf28';ctx.lineWidth=Math.max(1.5,px(.045));
      ctx.beginPath();ctx.moveTo(x,y-h);ctx.lineTo(x,y+h);ctx.moveTo(x-w,y-h*.3);ctx.lineTo(x+w,y-h*.3);ctx.stroke();
      ctx.restore();return;
    }
    if(V3) return;
    if(f.kind === 'samael'){
      const rise = Math.min(1,f.t/.4), smooth = rise*rise*(3-2*rise), fade = Math.min(1,(1-f.t)/.3);
      const x=px(f.x), y=px(f.y), radius=px(f.r*(.35+.65*smooth)), height=px(12*smooth);
      ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.globalAlpha=smooth*fade;
      const beam=ctx.createLinearGradient(x-radius,y,x+radius,y);
      beam.addColorStop(0,'rgba(255,205,100,0)');beam.addColorStop(.35,'rgba(255,220,140,.25)');beam.addColorStop(.5,'rgba(255,255,235,.85)');beam.addColorStop(.65,'rgba(255,220,140,.25)');beam.addColorStop(1,'rgba(255,205,100,0)');
      ctx.fillStyle=beam;ctx.fillRect(x-radius,y-height,radius*2,height);
      const halo=ctx.createRadialGradient(x,y,0,x,y,radius*2);halo.addColorStop(0,'rgba(255,255,220,.8)');halo.addColorStop(1,'rgba(255,210,100,0)');ctx.fillStyle=halo;ctx.beginPath();ctx.ellipse(x,y,radius*2,radius,0,0,Math.PI*2);ctx.fill();ctx.restore();return;
    }
 ctx.globalAlpha = Math.min(1, 2*(1 - f.t)); ctx.fillStyle = f.col; ctx.font = 'bold 15px sans-serif'; ctx.textAlign = 'center'; ctx.strokeStyle = '#000'; ctx.lineWidth = 3; ctx.strokeText(f.text, px(f.x), px(f.y - 1 - f.t*2 + (f.dy || 0))); ctx.fillText(f.text, px(f.x), px(f.y - 1 - f.t*2 + (f.dy || 0))); ctx.globalAlpha = 1; });
}
// Jets d'une attaque affichés sous la figurine ciblée (vue de dessus ; la vue 3D les place en DOM)
const TAG_COL = {success:'#8f8', crit:'#ffe14a', fail:'#f88', none:'#bbb', minor:'#ffd24a', down:'#ff9a3c', ooa:'#ff4a4a'};
function drawRollTags(){
  (G.rollTags || []).forEach(tag => { const u = G.units.find(x => x.id === tag.uid), age = (Date.now() - tag.t0)/1000; if(!u || age > 6) return;
    ctx.save(); ctx.globalAlpha = age > 5 ? 6 - age : 1; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
    tag.lines.forEach((l, i) => { const x = px(u.x), y = px(u.y + u.r) + 18 + i*15; ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.strokeText(l.txt, x, y); ctx.fillStyle = TAG_COL[l.cls] || '#fff'; ctx.fillText(l.txt, x, y); });
    ctx.restore(); });
}
// ---------- Rendu détaillé du terrain (couche statique mise en cache) ----------
function mulberry(a){ return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// Le tapis reste stable lorsque l’on déplace un décor. Calculé une seule fois par résolution.
let battlefieldMatCache;
function battlefieldMat(W,H){
  if(battlefieldMatCache && battlefieldMatCache.width===W && battlefieldMatCache.height===H) return battlefieldMatCache;
  const c=document.createElement('canvas'); c.width=W; c.height=H;
  const g=c.getContext('2d'), random=mulberry(17491), R=(a,b)=>a+random()*(b-a);
  const fields=[7,17,39,83,193].map(n=>({n,data:Float32Array.from({length:(n+1)*(n+1)},()=>random())}));
  const noise=(field,x,y)=>{
    const n=field.n, fx=x/W*n, fy=y/H*n, ix=Math.floor(fx), iy=Math.floor(fy);
    const sx=fx-ix, sy=fy-iy, u=sx*sx*(3-2*sx), v=sy*sy*(3-2*sy), k=iy*(n+1)+ix, d=field.data;
    return (d[k]*(1-u)+d[k+1]*u)*(1-v)+(d[k+n+1]*(1-u)+d[k+n+2]*u)*v;
  };
  const pixels=g.createImageData(W,H);
  const relief=document.createElement('canvas');relief.width=W;relief.height=H;
  const reliefContext=relief.getContext('2d'), heights=reliefContext.createImageData(W,H);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const a=noise(fields[0],x,y), b=noise(fields[1],x,y), fine=noise(fields[3],x,y), grit=random()-.5;
    const grass=Math.max(0,Math.min(1,(a*.65+b*.35-.49)*2.5));
    const mud=Math.max(0,(noise(fields[2],x,y)-.39)*1.8);
    const light=(a-.5)*17+(b-.5)*13+(fine-.5)*12+(noise(fields[4],x,y)-.5)*9+grit*13;
    const k=(y*W+x)*4;
    pixels.data[k]=78+light-grass*14-mud*25;
    pixels.data[k+1]=68+light-grass*2-mud*25;
    pixels.data[k+2]=50+light-grass*12-mud*19;
    pixels.data[k+3]=255;
    const height=126+(fine-.5)*38+(noise(fields[4],x,y)-.5)*22-mud*24;
    heights.data[k]=heights.data[k+1]=heights.data[k+2]=height;heights.data[k+3]=255;
  }
  g.putImageData(pixels,0,0);reliefContext.putImageData(heights,0,0);c.relief=relief;
  // Ornières irrégulières, avec une lèvre sèche et un fond sombre.
  g.save(); g.lineCap='round';
  for(let i=0;i<11;i++){
    const x=R(-60,W),y=R(0,H),length=R(65,180),angle=R(-.8,.8),bend=R(-18,18);
    g.save();g.translate(x,y);g.rotate(angle);
    for(const offset of [-5,5]){
      for(const [dy,width,color] of [[1,3,'rgba(179,155,111,.13)'],[0,1.5,'rgba(26,22,16,.27)']]){
        g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(0,offset+dy);g.bezierCurveTo(length*.3,offset+bend+dy,length*.7,offset-bend+dy,length,offset+dy);g.stroke();
      }
    }
    g.restore();
  }
  // Herbe sèche en petites colonies, gravillons et débris minéraux.
  for(let i=0;i<W*H/95;i++){
    const x=R(0,W),y=R(0,H),vegetation=noise(fields[0],x,y)*.65+noise(fields[1],x,y)*.35;
    if(vegetation>.55 && random()<.7){
      g.strokeStyle=random()<.5?'rgba(152,143,88,.32)':'rgba(39,47,24,.38)';g.lineWidth=.65;
      g.beginPath();for(let j=0;j<3;j++){const dx=R(-2,2);g.moveTo(x+dx,y);g.lineTo(x+dx+R(-2,2),y-R(1.5,4));}g.stroke();
    }else{
      const r=R(.35,1.3);g.fillStyle='rgba(22,20,15,.24)';g.beginPath();g.ellipse(x+.6,y+.7,r*1.2,r*.7,0,0,7);g.fill();
      g.fillStyle=random()<.5?'rgba(177,162,130,.35)':'rgba(112,104,84,.4)';g.beginPath();g.ellipse(x,y,r,r*.65,R(0,3),0,7);g.fill();
    }
  }
  g.restore(); battlefieldMatCache=c;return c;
}
function buildTerrainLayer(skipTrain){   // skipTrain : sol 3D sans le dessin 2D du train (remblais, pont, wagons : ce sont des modèles 3D)
  const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const g = c.getContext('2d');
  let seed = 7; G.terrain.forEach(t => { seed = (seed * 31 + Math.round(t.x * 10) + Math.round(t.y * 17)) | 0; }); const rnd = mulberry(seed), R = (a, b) => a + rnd() * (b - a);
  const W = cv.width, H = cv.height;
  g.drawImage(battlefieldMat(W,H),0,0);
  // Conserver la séquence aléatoire des textures des décors existants.
  for(let i=0;i<220;i++)for(let j=0;j<7;j++)rnd();
  for(let i=0;i<620;i++){rnd();rnd();if(rnd()<.5){rnd();rnd();rnd();}else{rnd();rnd();rnd();rnd();}}
  for(let i=0;i<9;i++)for(let j=0;j<6;j++)rnd();
  const shadow = (x, y, w, h) => { g.fillStyle = 'rgba(0,0,0,.33)'; g.fillRect(x + 3, y + 4, w, h); };
  for(const t of G.terrain){
    if(skipTrain && !t.warbandBattery && (t.k === 'embank' || t.k === 'slope' || t.k === 'bridge' || t.k === 'wagon' || t.k === 'battery' || t.k === 'wire')) continue;
    const x = px(t.x), y = px(t.y), w = px(t.w), h = px(t.h), horiz = w >= h;
    if(t.k === 'battery' && t.warbandBattery){
      g.fillStyle = '#343735'; g.strokeStyle = '#b89a5c'; g.lineWidth = 2;
      g.beginPath(); g.arc(x+w/2, y+h/2, w/2, 0, Math.PI*2); g.fill(); g.stroke();
      g.fillStyle = '#737a72'; g.fillRect(x+w*.35, y+h*.4, w*.65, h*.2);
    } else if(t.k === 'wall'){
      shadow(x, y, w, h);
      const gr = g.createLinearGradient(x, y, horiz ? x : x + w, horiz ? y + h : y); gr.addColorStop(0, '#8c8a80'); gr.addColorStop(1, '#6a685f'); g.fillStyle = gr; g.fillRect(x, y, w, h);
      g.strokeStyle = 'rgba(30,28,24,.55)'; g.lineWidth = 1;
      if(horiz){ const bh = h/2; g.beginPath(); g.moveTo(x, y + bh); g.lineTo(x + w, y + bh); for(let i = 0, bx = x; bx < x + w; bx += R(9, 14), i++){ g.moveTo(bx, i % 2 ? y : y + bh); g.lineTo(bx, i % 2 ? y + bh : y + h); } g.stroke(); }
      else { const bw = w/2; g.beginPath(); g.moveTo(x + bw, y); g.lineTo(x + bw, y + h); for(let i = 0, by = y; by < y + h; by += R(9, 14), i++){ g.moveTo(i % 2 ? x : x + bw, by); g.lineTo(i % 2 ? x + bw : x + w, by); } g.stroke(); }
      g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x, y, w, 1.5);
      for(let i = 0; i < Math.max(w, h)/22; i++){ g.fillStyle = 'rgba(30,26,20,.8)'; g.fillRect(horiz ? x + R(0, w) : x + R(-1, w - 2), horiz ? y + R(-1, h - 2) : y + R(0, h), R(2, 4.5), R(2, 4.5)); }
      g.strokeStyle = '#2a2925'; g.lineWidth = 1.6; g.strokeRect(x, y, w, h);
      const grain = mulberry(Math.round(t.x*541+t.y*919));
      g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
      for(let i = 0; i < w*h/5; i++){
        g.fillStyle = grain()<.5 ? 'rgba(30,26,20,.28)' : 'rgba(224,213,185,.25)';
        g.fillRect(x+grain()*w, y+grain()*h, 1+grain()*2, 1+grain());
      }
      g.strokeStyle = 'rgba(35,29,23,.7)'; g.lineWidth = 1;
      for(let i = 0; i < Math.max(w,h)/30; i++){
        const cx = x+grain()*w, cy = y+grain()*h;
        g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx+3, cy+4); g.lineTo(cx+1, cy+8); g.stroke();
      }
      const piece = G.terrainPieces && G.terrainPieces[t.pieceId];
      if(piece && piece.kind === 'corner'){
        for(let i = 0; i < Math.max(w,h)/7; i++){
          const cx = x+grain()*w, cy = y+grain()*h;
          g.fillStyle = i%2 ? 'rgba(199,179,140,.5)' : 'rgba(42,33,25,.65)';
          g.beginPath(); g.moveTo(cx-3, cy); g.lineTo(cx, cy-3); g.lineTo(cx+5, cy+1); g.lineTo(cx+1, cy+4); g.closePath(); g.fill();
          g.strokeStyle = '#393128'; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx+4, cy+4); g.lineTo(cx+2, cy+9); g.stroke();
        }
      }
      g.restore();
    } else if(t.k === 'rubble'){
      const debrisRandom = mulberry(Math.round(t.x*331+t.y*733)), D = (a, b) => a+debrisRandom()*(b-a);
      g.save(); g.beginPath();
      // Bord irrégulier contenu dans l'emprise de terrain difficile.
      for(let side = 0; side < 4; side++) for(let j = 0; j <= 12; j++){
        const along = j/12, inset = 1+debrisRandom()*3;
        const bx = side===0 ? x+along*w : side===1 ? x+w-inset : side===2 ? x+(1-along)*w : x+inset;
        const by = side===0 ? y+inset : side===1 ? y+along*h : side===2 ? y+h-inset : y+(1-along)*h;
        g[side===0 && j===0 ? 'moveTo' : 'lineTo'](bx, by);
      }
      g.closePath(); g.clip();
      g.fillStyle = '#5b5143'; g.fillRect(x, y, w, h);
      for(let i = 0; i < 18; i++){ g.fillStyle = `rgba(${R(30, 60)|0},${R(25, 45)|0},${R(15, 30)|0},.35)`; g.beginPath(); g.ellipse(x + R(0, w), y + R(0, h), R(6, 16), R(4, 11), R(0, 3), 0, 7); g.fill(); }
      for(let i = 0; i < w*h/110; i++){ const sx = x + R(0, w - 4), sy = y + R(0, h - 4), s = R(2.5, 7), tone = R(95, 150) | 0; g.fillStyle = `rgb(${tone},${tone - 12 | 0},${tone - 30 | 0})`; g.beginPath(); g.moveTo(sx, sy + s*.4); g.lineTo(sx + s*.5, sy); g.lineTo(sx + s, sy + s*.35); g.lineTo(sx + s*.8, sy + s*.9); g.lineTo(sx + s*.2, sy + s); g.closePath(); g.fill(); g.strokeStyle = 'rgba(20,15,10,.5)'; g.lineWidth = .7; g.stroke(); }
      for(let i = 0; i < 4; i++){ g.save(); g.translate(x + R(4, w - 4), y + R(4, h - 4)); g.rotate(R(0, 3.14)); g.fillStyle = '#6e5636'; g.fillRect(-R(6, 12), -1.5, R(12, 24), 3); g.strokeStyle = '#2d2113'; g.lineWidth = .8; g.strokeRect(-6, -1.5, 12, 3); g.restore(); }
      // Poussière, petits éclats et briques cassées mêlés aux pierres.
      for(let i = 0; i < w*h/4; i++){
        g.fillStyle = debrisRandom()<.5 ? 'rgba(20,16,12,.32)' : 'rgba(170,150,117,.35)';
        g.fillRect(D(x,x+w), D(y,y+h), D(.5,2), D(.5,1.5));
      }
      for(let i = 0; i < w*h/200; i++){
        g.save(); g.translate(D(x,x+w), D(y,y+h)); g.rotate(D(0,Math.PI));
        g.fillStyle = ['#79614b','#8b7560','#62594b'][i%3]; g.fillRect(-3,-1.7,6,3.4);
        g.strokeStyle = '#b29b79'; g.lineWidth = .6; g.beginPath(); g.moveTo(-3,1.2); g.lineTo(-3,-1.7); g.lineTo(3,-1.7); g.stroke();
        g.restore();
      }
      g.restore();
    } else if(t.k === 'low'){
      shadow(x, y, w, h);
      const bw = 11, bh = 7, rows = Math.max(1, Math.round((horiz ? h : w) / bh)); g.fillStyle = '#7e6b46'; g.fillRect(x, y, w, h);
      if(horiz){ for(let r = 0; r < rows; r++) for(let bx = x + (r % 2 ? -bw/2 : 0); bx < x + w; bx += bw){ g.fillStyle = `rgb(${R(150, 175)|0},${R(130, 150)|0},${R(88, 108)|0})`; g.beginPath(); g.roundRect ? g.roundRect(Math.max(x, bx) + .5, y + r*bh + .5, Math.min(bw, x + w - bx) - 1, bh - 1, 3) : g.rect(bx, y + r*bh, bw - 1, bh - 1); g.fill(); g.strokeStyle = '#4b3f28'; g.lineWidth = .8; g.stroke(); } }
      else { for(let r = 0; r < rows; r++) for(let by = y + (r % 2 ? -bw/2 : 0); by < y + h; by += bw){ g.fillStyle = `rgb(${R(150, 175)|0},${R(130, 150)|0},${R(88, 108)|0})`; g.beginPath(); g.roundRect ? g.roundRect(x + r*bh + .5, Math.max(y, by) + .5, bh - 1, Math.min(bw, y + h - by) - 1, 3) : g.rect(x + r*bh, by, bh - 1, bw - 1); g.fill(); g.strokeStyle = '#4b3f28'; g.lineWidth = .8; g.stroke(); } }
      const fabric=mulberry(Math.round(t.x*311+t.y*811));
      g.save();g.beginPath();g.rect(x,y,w,h);g.clip();
      if(t.style==='wall'){
        g.fillStyle='#777368';g.fillRect(x,y,w,h);g.strokeStyle='#3e3a32';g.lineWidth=1;
        for(let i=0;i<Math.max(w,h);i+=12){g.beginPath();if(horiz){g.moveTo(x+i,y);g.lineTo(x+i,y+h);}else{g.moveTo(x,y+i);g.lineTo(x+w,y+i);}g.stroke();}
      }
      for(let i=0;i<w*h/3;i++){
        g.fillStyle=fabric()<.5?'rgba(30,24,15,.25)':'rgba(235,219,176,.3)';
        g.fillRect(x+fabric()*w,y+fabric()*h,1,1);
      }
      g.setLineDash([2,2]);g.strokeStyle='rgba(50,39,23,.55)';g.lineWidth=.7;
      g.strokeRect(x+2,y+2,w-4,h-4);g.restore();
    } else if(t.k === 'wire'){
      const random = mulberry(Math.round(t.x*307+t.y*631)), D = (a,b) => a+random()*(b-a);
      const len = horiz ? w : h, width = horiz ? h : w;
      g.save(); g.beginPath(); g.rect(x,y,w,h); g.clip();
      g.translate(x,y); if(!horiz){ g.translate(w,0); g.rotate(Math.PI/2); }
      const mud = g.createLinearGradient(0,0,0,width);
      mud.addColorStop(0,'rgba(47,35,23,.15)');mud.addColorStop(.3,'rgba(41,30,20,.7)');mud.addColorStop(.7,'rgba(53,37,24,.75)');mud.addColorStop(1,'rgba(47,35,23,.15)');
      g.fillStyle = mud; g.fillRect(0,0,len,width);
      for(let i=0;i<len*width/5;i++){
        g.fillStyle = random()<.5 ? 'rgba(16,12,8,.35)' : 'rgba(143,118,77,.35)';
        g.fillRect(D(0,len),D(0,width),D(.5,2.5),D(.5,2));
      }
      // Boucles de fil rouillé et reflets d'acier, dessinés dans l'emprise.
      for(const offset of [.35,.65]){
        for(let i=5;i<len-3;i+=8){
          g.beginPath();g.ellipse(i,width*offset,6,width*.27,-.2,0,Math.PI*2);
          g.strokeStyle='#5e3926';g.lineWidth=2.3;g.stroke();g.strokeStyle='#aaa596';g.lineWidth=.8;g.stroke();
        }
        g.beginPath();g.moveTo(0,width*offset);g.lineTo(len,width*offset);g.strokeStyle='#8d8677';g.lineWidth=1;g.stroke();
        for(let i=6;i<len;i+=12){
          const cy=width*offset;
          g.strokeStyle='#d0c8b5';g.lineWidth=.9;g.beginPath();g.moveTo(i-2,cy-3);g.lineTo(i+2,cy+3);g.moveTo(i-2,cy+3);g.lineTo(i+2,cy-3);g.stroke();
        }
      }
      for(let i=3;i<len;i+=26){
        g.fillStyle='rgba(0,0,0,.4)';g.fillRect(i+2,width*.18+2,4,width*.64);
        g.fillStyle='#534332';g.fillRect(i,width*.18,3,width*.64);
        g.fillStyle='#a48b64';g.fillRect(i,width*.18,1,width*.64);
      }
      g.restore();
      // Préserver le hasard des décors qui suivent ce terrain.
      for(let i=0;i<Math.max(w,h);i+=9) rnd();
    } else if(t.k === 'forest'){
      // Aléatoire local : sous-bois (mousse, feuilles mortes, racines) dans un contour irrégulier ; frondaisons dessinées seulement en vue 2D.
      const fr = mulberry(Math.round(t.x*419 + t.y*271 + t.w*53)), F = (a, b) => a + fr()*(b - a), ppi = w / t.w;
      g.save(); g.beginPath();
      for(let side = 0; side < 4; side++) for(let j = 0; j <= 14; j++){
        const along = j/14, corner = Math.min(along, 1 - along) < .12 ? 7 : 0, inset = 1 + fr()*4 + corner;
        const bx = side===0 ? x+along*w : side===1 ? x+w-inset : side===2 ? x+(1-along)*w : x+inset;
        const by = side===0 ? y+inset : side===1 ? y+along*h : side===2 ? y+h-inset : y+(1-along)*h;
        g[side===0 && j===0 ? 'moveTo' : 'lineTo'](bx, by);
      }
      g.closePath(); g.fillStyle = '#2f3a22'; g.fill(); g.clip();
      for(let i = 0; i < w*h/60; i++){ const c = fr() < .5 ? `rgba(${F(70,110)|0},${F(80,110)|0},${F(30,50)|0},.45)` : `rgba(${F(90,140)|0},${F(60,85)|0},${F(25,40)|0},.5)`; g.fillStyle = c; g.beginPath(); g.ellipse(x + F(0, w), y + F(0, h), F(1.5, 5), F(1, 3), F(0, 3), 0, 7); g.fill(); }   // mousse et feuilles mortes
      g.strokeStyle = 'rgba(52,38,24,.85)'; g.lineCap = 'round';
      for(const tr of forestTrees(t)){ const cx = px(tr.x), cy = px(tr.y); for(let k = 0; k < 4; k++){ const a = tr.rot + k*1.6 + F(-.3, .3), L = F(.35, .7)*ppi; g.lineWidth = F(1.2, 2.4); g.beginPath(); g.moveTo(cx, cy); g.quadraticCurveTo(cx + Math.cos(a)*L*.5 + F(-2, 2), cy + Math.sin(a)*L*.5 + F(-2, 2), cx + Math.cos(a)*L, cy + Math.sin(a)*L); g.stroke(); } }   // racines
      for(let i = 0; i < Math.max(1, t.w*t.h/12); i++){ g.save(); g.translate(x + F(.15, .85)*w, y + F(.15, .85)*h); g.rotate(F(0, 3.14)); g.fillStyle = '#4a3624'; g.fillRect(-F(.6, 1)*ppi, -2, F(1.2, 2)*ppi, 4); g.restore(); }   // bois mort
      if(!skipTrain) for(const tr of forestTrees(t)){   // vue de dessus : frondaisons translucides pour laisser voir les figurines
        const cx = px(tr.x), cy = px(tr.y), r = tr.r*ppi;
        g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.arc(cx + 4, cy + 5, r, 0, 7); g.fill();
        const base = tr.conifer ? [34, 62, 40] : [58, 84, 36], k = .85 + tr.tone*.3, gr = g.createRadialGradient(cx - r*.3, cy - r*.3, r*.1, cx, cy, r);
        gr.addColorStop(0, `rgba(${base[0]*k*1.6|0},${base[1]*k*1.5|0},${base[2]*k*1.4|0},.8)`); gr.addColorStop(1, `rgba(${base[0]*k|0},${base[1]*k|0},${base[2]*k|0},.75)`);
        g.fillStyle = gr; g.beginPath();
        for(let k2 = 0; k2 <= 18; k2++){ const a = k2/18*6.283, rr = r*(tr.conifer ? (k2%2 ? .78 : 1) : .88 + .12*Math.sin(k2*2.7 + tr.rot)); g[k2 ? 'lineTo' : 'moveTo'](cx + Math.cos(a + tr.rot)*rr, cy + Math.sin(a + tr.rot)*rr); }
        g.closePath(); g.fill(); g.fillStyle = 'rgba(40,28,18,.9)'; g.beginPath(); g.arc(cx, cy, Math.max(1.5, r*.12), 0, 7); g.fill();
      }
      g.restore();
    } else if(t.k === 'crater'){
      // Aléatoire local : améliorer un cratère ne modifie pas les motifs du tapis.
      const cr = mulberry(Math.round(t.x*173 + t.y*977 + t.w*619 + t.h*317)), C = (a, b) => a+cr()*(b-a);
      const outline = Array.from({length:64}, (_, i) => .93 + .035*Math.sin(i*1.7) + .025*Math.cos(i*2.3));
      g.save(); g.translate(x+w/2, y+h/2); g.scale(Math.min(w,h)/2, Math.min(w,h)/2);
      g.beginPath(); outline.forEach((r, i) => { const a = i/64*Math.PI*2; g[i ? 'lineTo' : 'moveTo'](Math.cos(a)*r, Math.sin(a)*r); }); g.closePath(); g.clip();
      const gr = g.createRadialGradient(-.12, -.14, .05, 0, 0, 1);
      gr.addColorStop(0, '#171613'); gr.addColorStop(.38, '#25221b'); gr.addColorStop(.62, '#4b3b2b');
      gr.addColorStop(.78, '#8a7454'); gr.addColorStop(.87, '#6a583e'); gr.addColorStop(1, '#494132');
      g.fillStyle = gr; g.fillRect(-1, -1, 2, 2);
      // Stries d'érosion sur les parois et fissures dans la terre éjectée.
      for(let i = 0; i < 48; i++){
        const a = C(0, Math.PI*2), r = C(.37, .64);
        g.strokeStyle = i%3 ? 'rgba(20,14,9,.32)' : 'rgba(197,169,115,.28)'; g.lineWidth = C(.008, .022);
        g.beginPath(); g.moveTo(Math.cos(a)*r, Math.sin(a)*r);
        g.lineTo(Math.cos(a+.035)*.75, Math.sin(a+.035)*.75); g.lineTo(Math.cos(a-.02)*C(.85, 1), Math.sin(a-.02)*.94); g.stroke();
      }
      // Grain de terre et fragments, confinés à l'emprise du cratère.
      for(let i = 0; i < 650; i++){
        const a = C(0, Math.PI*2), r = Math.sqrt(cr()), sx = Math.cos(a)*r, sy = Math.sin(a)*r, size = C(.005, .025);
        g.fillStyle = cr()<.5 ? 'rgba(16,12,8,.35)' : 'rgba(178,155,112,.3)';
        g.beginPath(); g.ellipse(sx, sy, size, size*.65, a, 0, Math.PI*2); g.fill();
      }
      for(let i = 0; i < 32; i++){
        const a = C(0, Math.PI*2), r = C(.7, .97), sx = Math.cos(a)*r, sy = Math.sin(a)*r, size = C(.025, .065);
        g.fillStyle = '#30291f'; g.beginPath(); g.ellipse(sx+.015, sy+.02, size, size*.65, a, 0, Math.PI*2); g.fill();
        g.fillStyle = ['#74664d', '#938267', '#5f5646'][i%3];
        g.beginPath(); g.moveTo(sx-size, sy); g.lineTo(sx-size*.3, sy-size*.65); g.lineTo(sx+size, sy-size*.2); g.lineTo(sx+size*.5, sy+size*.5); g.closePath(); g.fill();
      }
      // Boue humide au fond, avec un reflet discret.
      const mud = g.createRadialGradient(-.1, -.08, 0, 0, 0, .32);
      mud.addColorStop(0, 'rgba(83,79,61,.65)'); mud.addColorStop(1, 'rgba(23,23,19,0)');
      g.fillStyle = mud; g.beginPath(); g.ellipse(-.03, .04, .34, .25, -.25, 0, Math.PI*2); g.fill();
      g.restore();
      // Garder la séquence utilisée par l’ancien dessin pour les autres décors.
      for(let i = 0; i < 86; i++) rnd();
    } else if(t.k === 'hill'){
      const cx = x+w/2, cy = y+h/2;
      const gr = g.createRadialGradient(cx-w*.12, cy-h*.12, 0, cx, cy, Math.max(w, h)/2);
      gr.addColorStop(0, '#827952'); gr.addColorStop(1, '#484333');
      g.fillStyle = gr; g.beginPath(); g.ellipse(cx, cy, w/2, h/2, 0, 0, Math.PI*2); g.fill();
      g.strokeStyle = 'rgba(180,163,110,.35)'; g.lineWidth = 1;
      for(const r of [.65, .85]){ g.beginPath(); g.ellipse(cx, cy, w/2*r, h/2*r, 0, 0, Math.PI*2); g.stroke(); }
    } else if(t.k === 'landmark'){
      shadow(x,y,w,h); const style=t.style || 'statue', random=mulberry(Math.round(t.x*637+t.y*347));
      g.save();g.beginPath();g.rect(x,y,w,h);g.clip();
      g.translate(x+w/2,y+h/2);g.rotate(-(t.turn || 0)*Math.PI/2);g.translate(-x-w/2,-y-h/2);
      g.fillStyle='#777264';g.fillRect(x,y,w,h);g.strokeStyle='#343027';g.lineWidth=2;g.strokeRect(x+1,y+1,w-2,h-2);
      for(let i=0;i<w*h/3;i++){g.fillStyle=random()<.5?'rgba(20,17,12,.3)':'rgba(220,207,175,.3)';g.fillRect(x+random()*w,y+random()*h,1,1);}
      g.strokeStyle='#40382a';g.lineWidth=1;g.beginPath();g.moveTo(x+w*.1,y);g.lineTo(x+w*.3,y+h*.3);g.lineTo(x+w*.2,y+h*.5);g.stroke();
      if(style==='altar'){
        g.fillStyle='#3b3227';g.fillRect(x+w*.15,y+h*.3,w*.75,h*.45);
        g.fillStyle='#b2a78b';g.fillRect(x+w*.1,y+h*.23,w*.8,h*.4);
        g.fillStyle='#dbc592';g.fillRect(x+w*.2,y+h*.29,2,3);g.fillRect(x+w*.7,y+h*.29,2,3);
      } else if(style==='shrine'){
        g.fillStyle='#a49a80';g.fillRect(x+w*.15,y+h*.12,w*.7,h*.7);
        g.fillStyle='#29251e';g.fillRect(x+w*.3,y+h*.3,w*.4,h*.5);
        g.fillStyle='#b6a67c';g.fillRect(x+w*.47,y+h*.4,w*.08,h*.3);g.fillRect(x+w*.38,y+h*.48,w*.26,h*.07);
        g.fillStyle='#b2a78b';g.beginPath();g.moveTo(x+w*.08,y+h*.3);g.lineTo(x+w*.5,y+h*.03);g.lineTo(x+w*.92,y+h*.3);g.closePath();g.fill();
      } else {
        g.fillStyle='#4c473b';g.fillRect(x+w*.25,y+h*.22,w*.5,h*.6);
        g.fillStyle='#b8ad90';g.beginPath();g.ellipse(x+w*.5,y+h*.49,w*.16,h*.28,0,0,Math.PI*2);g.fill();
        g.fillStyle='#d0c3a1';g.beginPath();g.arc(x+w*.5,y+h*.31,w*.12,0,Math.PI*2);g.fill();
      }
      g.restore();
    } else if(t.k === 'slope'){   // talus du remblai : sombre au pied, clair en haut, courbes de niveau
      const gr = g.createLinearGradient(x, y, x + w, y), lo = '#3f3524', hi = '#6a5b3c'; gr.addColorStop(0, t.dir < 0 ? lo : hi); gr.addColorStop(1, t.dir < 0 ? hi : lo); g.fillStyle = gr; g.fillRect(x, y, w, h);
      for(let i = 0; i < 70; i++){ g.fillStyle = 'rgba(20,16,10,.22)'; g.fillRect(x + R(0, w), y + R(0, h), 2, 2); }
      g.strokeStyle = 'rgba(25,20,12,.4)'; g.lineWidth = 1; g.setLineDash([4, 4]); for(let i = 1; i < 5; i++){ const xx = x + w * i / 5; g.beginPath(); g.moveTo(xx, y); g.lineTo(xx, y + h); g.stroke(); } g.setLineDash([]);
    } else if(t.k === 'embank'){   // remblai du train
      g.fillStyle = '#6a5b3c'; g.fillRect(x, y, w, h);
      for(let i = 0; i < 90; i++){ g.fillStyle = 'rgba(20,16,10,.25)'; g.fillRect(x + R(0, w), y + R(0, h), 2, 2); }
      trainTrack2d(g, x, y, w, h);
      g.strokeStyle = 'rgba(25,20,12,.8)'; g.lineWidth = 3; g.strokeRect(x + 1, y + 1, w - 2, h - 2);
    } else if(t.k === 'bridge'){
      g.fillStyle = '#6f6a5a'; g.fillRect(x, y, w, h); g.strokeStyle = 'rgba(30,28,22,.6)'; g.lineWidth = 1; for(let i = 0; i < h; i += 9){ g.beginPath(); g.moveTo(x, y + i); g.lineTo(x + w, y + i); g.stroke(); }
      trainTrack2d(g, x, y, w, h); g.strokeStyle = '#3a362b'; g.lineWidth = 3; g.strokeRect(x + 1, y + 1, w - 2, h - 2);
    } else if(t.k === 'wagon'){
      shadow(x, y, w, h); g.fillStyle = '#3b3f45'; g.fillRect(x, y, w, h); g.strokeStyle = '#1b1d20'; g.lineWidth = 3; g.strokeRect(x + 1, y + 1, w - 2, h - 2);
      g.fillStyle = '#4c5158'; for(let i = 6; i < h - 6; i += 22) g.fillRect(x + 5, y + i, w - 10, 16);
      g.fillStyle = '#8a8f96'; for(let i = 4; i < h; i += 14){ g.fillRect(x + 3, y + i, 2, 2); g.fillRect(x + w - 5, y + i, 2, 2); }
    } else if(t.k === 'trench'){ /* rendu du réseau après les décors */
    }
  }
  if(typeof drawTrenchNetwork2d==='function' && !skipTrain){drawTrenchNetwork2d(g);if(typeof drawIntactBunkers2d==='function')drawIntactBunkers2d(g);}
  // --- décors (sans effet de jeu) : croix, arbres morts, tonneaux, débris
  const items = (G.deco || []).slice();
  for(let i = 0, tries = 0; i < (G.scn && G.scn.id === 'claim' ? 0 : 16) && tries < 200; tries++){ const d = {k:['cross', 'cross', 'tree', 'barrel', 'debris', 'debris'][(rnd() * 6) | 0], x:R(1, BW - 1), y:R(1, BH - 1)}; if(G.terrain.some(t => d.x > t.x - 1 && d.x < t.x + t.w + 1 && d.y > t.y - 1 && d.y < t.y + t.h + 1) || (G.objectives || []).some(o => d.x > o.x - 1 && d.x < o.x + o.w + 1 && d.y > o.y - 1 && d.y < o.y + o.h + 1)) continue; items.push(d); i++; }
  for(const d of items){
    const x = px(d.x), y = px(d.y);
    if(d.k === 'cross'){ g.fillStyle = 'rgba(60,45,25,.55)'; g.beginPath(); g.ellipse(x, y + 6, 7, 3.5, 0, 0, 7); g.fill(); g.save(); g.translate(x, y); g.rotate(R(-.35, .35)); g.fillStyle = '#8b6b3d'; g.fillRect(-1.7, -10, 3.4, 16); g.fillRect(-6, -6, 12, 3); g.strokeStyle = '#2d2010'; g.lineWidth = .8; g.strokeRect(-1.7, -10, 3.4, 16); g.strokeRect(-6, -6, 12, 3); g.restore(); }
    else if(d.k === 'tree'){ g.strokeStyle = '#2a2018'; g.lineCap = 'round'; const br = (bx, by, a, len, wd, dep) => { const ex = bx + Math.cos(a) * len, ey = by + Math.sin(a) * len; g.lineWidth = wd; g.beginPath(); g.moveTo(bx, by); g.lineTo(ex, ey); g.stroke(); if(dep > 0){ br(ex, ey, a - R(.3, .7), len * .68, wd * .65, dep - 1); br(ex, ey, a + R(.3, .7), len * .68, wd * .65, dep - 1); } }; g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(x, y, 14, 9, 0, 0, 7); g.fill(); for(let k = 0; k < 4; k++) br(x, y, R(0, 6.28), 11, 3, 2); g.lineCap = 'butt'; }
    else if(d.k === 'barrel'){ g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(x + 2, y + 3, 8, 6, 0, 0, 7); g.fill(); g.fillStyle = '#6b4a2b'; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); g.strokeStyle = '#2a1b0e'; g.lineWidth = 1.2; g.stroke(); g.beginPath(); g.arc(x, y, 4.2, 0, 7); g.stroke(); g.fillStyle = '#3a3a3a'; g.beginPath(); g.arc(x, y, 1.4, 0, 7); g.fill(); }
    else { for(let k = 0; k < 6; k++){ g.save(); g.translate(x + R(-9, 9), y + R(-6, 6)); g.rotate(R(0, 3.14)); g.fillStyle = k % 2 ? '#6e5636' : '#7b7a72'; g.fillRect(-R(2, 6), -1.2, R(5, 11), 2.4); g.restore(); } }
  }
  return {c, w:cv.width, h:cv.height, items};
}
function drawTerrain(){
  if(!G.layer || G.layer.w !== cv.width || G.layer.src !== G.terrain){ G.layer = buildTerrainLayer(); G.layer.src = G.terrain; }
  ctx.drawImage(G.layer.c, 0, 0);
}
function drawLhpPortals2d(){
  const f=G.lhpFx;if(!f)return;
  const t=lhpPhaseProgress(f),closing=f.phase==='closing'?1-t:1;
  for(const [i,p] of [f.from,f.to].entries()){
    const opening=f.phase==='opening'?(i===0?t:0):f.phase==='entering'?(i===0?1:t):1;
    if(opening<=.01||closing<=.01)continue;
    ctx.save();ctx.translate(px(p.x),px(p.y));ctx.globalCompositeOperation='screen';ctx.globalAlpha=Math.max(0,closing)*Math.max(.15,opening);
    const pulse=.92+.08*Math.sin(Date.now()/80),rx=px(.48*opening*pulse),ry=px(.95*opening*pulse);
    const glow=ctx.createRadialGradient(0,0,0,0,0,Math.max(rx,ry)*1.8);glow.addColorStop(0,'rgba(216,58,210,.48)');glow.addColorStop(.55,'rgba(133,35,143,.2)');glow.addColorStop(1,'rgba(30,0,45,0)');
    ctx.fillStyle=glow;ctx.beginPath();ctx.ellipse(0,0,rx*1.8,ry*1.45,0,0,Math.PI*2);ctx.fill();
    ctx.beginPath();for(let i=0;i<=48;i++){const a=i*Math.PI/24,r=1+.075*Math.sin(5*a+Date.now()/170)+.035*Math.sin(9*a-Date.now()/230),x=Math.cos(a)*rx*r,y=Math.sin(a)*ry*r;i?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.closePath();
    ctx.fillStyle='rgba(62,8,75,.78)';ctx.fill();ctx.strokeStyle='#e47de5';ctx.lineWidth=px(.085);ctx.shadowColor='#e13ee8';ctx.shadowBlur=px(.35);ctx.stroke();
    ctx.shadowBlur=0;ctx.beginPath();ctx.ellipse(0,0,rx*.66,ry*.78,0,0,Math.PI*2);ctx.fillStyle='rgba(12,3,22,.86)';ctx.fill();
    ctx.strokeStyle='rgba(255,151,229,.78)';ctx.lineWidth=px(.035);for(let i=0;i<7;i++){const a=Date.now()/400+i*Math.PI*2/7;ctx.beginPath();ctx.moveTo(Math.cos(a)*rx*.82,Math.sin(a)*ry*.82);ctx.quadraticCurveTo(Math.cos(a+1)*rx*.22,Math.sin(a+1)*ry*.22,Math.cos(a+2)*rx*.7,Math.sin(a+2)*ry*.62);ctx.stroke();}
    ctx.restore();
  }
}
function drawUnit(u){
  const x = px(u.x), y = px(u.y), r = px(u.r);
  const transit=G.lhpFx&&G.lhpFx.uid===u.id?G.lhpFx:null;
  ctx.save();
  if(transit&&(transit.phase==='entering'||transit.phase==='emerging')){const t=lhpPhaseProgress(transit),scale=transit.phase==='entering'?1-t:t;ctx.translate(x,y);ctx.scale(Math.max(.015,scale),Math.max(.015,scale));ctx.translate(-x,-y);}
  ctx.save(); ctx.globalAlpha = u.acted && G.phase === 'play' ? 0.8 : 1;
  if(u.down){ ctx.translate(x, y); ctx.rotate(0.6); ctx.scale(1.35, 0.8); ctx.translate(-x, -y); }
  const vr = r*1.25, img = tokenImg(u);
  ctx.fillStyle = OWNER_COL[u.side] + 'cc'; ctx.beginPath(); ctx.arc(x, y, vr, 0, 7); ctx.fill();
  if(img){ ctx.save(); ctx.beginPath(); ctx.arc(x, y, vr-1.5, 0, 7); ctx.clip(); const s0 = Math.min(img.width, img.height); ctx.drawImage(img, (img.width-s0)/2, (img.height-s0)*0.25, s0, s0, x-vr, y-vr, vr*2, vr*2); ctx.restore(); }
  ctx.beginPath(); ctx.arc(x, y, vr, 0, 7);
  ctx.lineWidth = u.kw.has('leader') ? 3 : u.kw.has('elite') ? 2.5 : 1.5; ctx.strokeStyle = u.kw.has('leader') ? '#fff' : u.kw.has('elite') ? '#fff7c0' : '#111'; ctx.stroke();
  ctx.restore();
  if(Number.isFinite(u.facing)){ctx.save();ctx.translate(x,y);ctx.rotate(-u.facing);ctx.fillStyle='#f0dfab';ctx.strokeStyle='#27231a';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,vr+7);ctx.lineTo(-4,vr+1);ctx.lineTo(4,vr+1);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();}
  if(G.phase === 'play'){ ctx.strokeStyle = u.acted ? '#ff9f1a' : '#4cd964'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, vr + 3.5, 0, 7); ctx.stroke(); }
  if(G.hl === u.id){ const k = 0.5 + 0.5*Math.sin(Date.now()/160); ctx.strokeStyle = `rgba(255,235,80,${0.55 + 0.45*k})`; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(x, y, vr + 9 + k*3, 0, 7); ctx.stroke(); }
  if(!img){ ctx.fillStyle = '#111'; ctx.font = `bold ${Math.max(10, r*0.95)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(u.def.n.split(' ').map(w => w[0]).join('').slice(0, 2), x, y); }
  if(G.cur === u && G.act){ ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, r+4, 0, 7); ctx.stroke(); }
  if(G.act && G.act.set.includes(u) && G.cur !== u){ ctx.strokeStyle = '#fffa'; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.arc(x, y, r+4, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
  for(let i = 0; i < u.blood; i++){ ctx.fillStyle = '#e03030'; ctx.beginPath(); ctx.arc(x - r + i*9, y + vr + 8, 4.6, 0, 7); ctx.fill(); ctx.strokeStyle = '#300'; ctx.lineWidth = 1; ctx.stroke(); }
  for(let i = 0; i < (u.inf || 0); i++){ ctx.fillStyle = '#8fc43a'; ctx.beginPath(); ctx.arc(x - r + i*9, y + vr + 33, 4.6, 0, 7); ctx.fill(); ctx.strokeStyle = '#243a08'; ctx.lineWidth = 1; ctx.stroke(); }
  for(let i = 0; i < (u.sin || 0); i++){ ctx.fillStyle = '#8a3df0'; ctx.beginPath(); ctx.moveTo(x - r + i*9, y + vr + 13); ctx.lineTo(x - r + i*9 + 4.6, y + vr + 19); ctx.lineTo(x - r + i*9, y + vr + 25); ctx.lineTo(x - r + i*9 - 4.6, y + vr + 19); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#d9c0ff'; ctx.lineWidth = 1; ctx.stroke(); }
  if(u.ft){ ctx.save(); ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.9)'; ctx.strokeText(`Fireteam ${u.ft}`, x, y + vr + 42); ctx.fillStyle = '#fff'; ctx.fillText(`Fireteam ${u.ft}`, x, y + vr + 42); ctx.restore(); }
  for(let i = 0; i < u.bless; i++){ ctx.fillStyle = '#ffd34a'; ctx.beginPath(); ctx.arc(x - r + i*9, y - vr - 8, 4.6, 0, 7); ctx.fill(); ctx.strokeStyle = '#630'; ctx.lineWidth = 1; ctx.stroke(); }
  if(u.fort){ ctx.strokeStyle = '#9cf'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, r+2, 0, 7); ctx.stroke(); }
  if(G.shownRange === u){ }
  ctx.restore();
}
function evtPos(e){ const r = cv.getBoundingClientRect(); return {x:(e.clientX - r.left)/r.width*BW, y:(e.clientY - r.top)/r.height*BH}; }

function updateHover(){
  const u = G.hover ? unitAt(G.hover.x, G.hover.y) : null, m = G.mode, cu = G.cur;
  let h = '', ah = '';
  if(u && m && cu && G.act && !isAI(cu.side) && m.targets && m.targets.includes(u)){
    if(m.type === 'shoot') ah = attackPreview(cu, u, m.wid, {});
    else if(m.type === 'fight') ah = attackPreview(cu, u, cu.melee[0], {melee:true}) + (cu.melee[1] ? '<small>2e arme : -1D (main faible)</small>' : '');
    else if(m.type === 'charge') ah = `<div class="pv">Charge sur <b>${u.name}</b> : distance ${edge(cu, u).toFixed(1)}'' (portée 12'').</div>`;
  }
  if(u) h = unitCard(u);
  if(h !== G._hh){ $('#hover').innerHTML = h; G._hh = h; }
  $('#hover').hidden = !u;
  if(ah !== G._ah){ $('#acthelp').innerHTML = ah; G._ah = ah; }
}
function showHelp(){
  $('#modal').classList.remove('hidden');
  $('#modal').innerHTML = `<div class="box wide"><h3>Règles implémentées</h3><div class="helptxt">
  <b>Tour</b> : Initiative (la bande la moins nombreuse, sinon D6) → activations alternées (une par modèle) → Moral.<br>
  <b>Jet de réussite</b> : 2D6, +/- dés (on garde les 2 meilleurs, ou les 2 pires si dés négatifs). 2-6 échec, 7-11 réussite, 12 critique (+1 dé de blessure). Un jet <i>risqué</i> raté termine l'activation.<br>
  <b>Actions</b> (une fois chacune) : Déplacer / Charger (D6 + Mvt, 12\'\' max, cible visible) / Retraite (les ennemis au contact frappent d'abord) ; Dash (jet risqué, déplacement en plus) ; Tirer ; Combattre ; actions spéciales du modèle. Les chemins contournent murs et modèles ; un terrain difficile coûte double ; on ne s'approche pas à 1\'\' d'un ennemi sans Charge.<br>
  <b>Tir</b> : LdV, portée, longue portée (&gt; moitié) -1D, couvert -1D, tir dans une mêlée (D6 : 1-3 = un allié au contact de la cible, en vue et à portée, doit être visé ; sinon raté), Automatic X (chaque tir peut changer de cible à 6'' de la première), Blast (tous les modèles du rayon, amis compris) / Scatter (direction choisie par l'adversaire), Lance-flammes auto, Assault, Heavy, Reload, Risky, Critical, Ignore Armour, Armour Piercing, Feu/Gaz/Éclats (+1 sang).<br>
  <b>Mêlée</b> : 1\'\', 2e arme -1D, Cleave (chaque attaque peut viser un autre ennemi au contact), frappe gratuite quand un ennemi quitte le contact (arme au choix, Cleave compris), Peur -1D, Parade (Block), couvert, cible à terre +1 dé de blessure.<br>
  <b>Blessure</b> : 2D6 + dés de blessure + modificateurs (malus total plafonné à -3, après tous les +/-) : ≤1 rien, 2-6 touche légère (+1 sang), 7-8 À terre, 9+ Hors de combat. Sang du modèle dépensable par l'adversaire à chaque jet (-1D au jet de réussite, +1 dé de blessure), sans plafond ; bénédictions (max 6 par modèle, +1D ou -1 dé de blessure chacune), Bloodbath (6 sang, 3 si à terre, minimum 2 : 3D6 additionnés, 4D6 avec Deadly, dés et modificateurs de blessure appliqués), Tough, À terre (se relève à l'activation suivante, mvt/2).<br>
  <b>Moral</b> : si la moitié (arrondie au-dessus) de la bande est à terre/HdC → jet (+1D si Chef debout). Échec = Ébranlée (nouveau test au tour suivant) ou, au choix, sonner la retraite (fuite et défaite) ; échec au test suivant = fuite et défaite. Initiative : la bande qui a le moins de modèles debout.<br>
  <b>Terrain</b> : ruines (murs infranchissables, bloquent la vue), décombres/cratères (difficiles, couvert), forêts (difficiles, couvert, ne bloquent pas la vue), murets (couvert), barbelés (dangereux : jet risqué en y entrant ou en y étant activé ; échec = jet de blessure et fin d'activation), tranchée (couvert).<br>
  <b>Factions</b> : Heretic Naval Raiders (Infiltrateurs, Fast as Lightning, Puppet Master, Unholy Hymns, Stealth…) et New Antioch (Fireteams + Concentrated Attack, Aim, God is With Us!, Hold Your Fire!, Treat, Fortify, Shock Charge…).<hr>
  <b>Court of the Seven-Headed Serpent</b> : marqueurs de Péché (☠ violets), Mortal Suffering / règles de chaque Péché, pouvoirs goétiques achetables dans la composition, sorts payés en marqueurs de sang (modèles non Démoniaques) ou de Péché (fenêtre de paiement), actions Goetic Gaze / Portal / Vengeful Scripture, sorts de réaction (Blood Magic, Serpent Moon, Oracle Beast Cloak, Shadow Walker, Too Proud to Fall, Black Heart). Les sorts et capacités non automatisés sont payés puis affichés en texte (✎).<hr>
  <b>Procession of the Sacred Affliction / Trench Pilgrims</b> : Punishing Millstones (+1 dé de blessure en mêlée sur cible à terre), Wrath of God (jamais de sang), Memento Mori, Loudspeakers, Laying On Hands / Gift of the Sacrament, Day of His Wrath, Enforced Orthodoxy, Whip of God (bouton « fouetter un allié » → dés de moral), Pilgrim Bodyguard (le Communicant à 1'' peut encaisser), Martyrdom Device (action « Trigger »), Sacrificial Lamb, Martyrdom Pills, Blessed Icon (talisman), Broken on the Wheel (choix avant le déploiement), Favour of the Lord, Guidance, Sacred Code, Knightly Code, mercenaires (Observer, Witchburner, Monk…).<hr>
  <b>Alliance & Betrayal</b> (3-4 bandes) : après l’initiative, chaque bande pioche 1 à 3 cartes de trahison, négocie 3 minutes, puis écrit en secret le nom d’un allié. Vous ne pouvez pas viser la bande que vous avez nommée, même si elle ne vous a pas nommé. Une carte de votre couleur est un coup, les autres sont des ruses. « Mes cartes », sous les cartes d’initiative, permet de jouer, d’échanger ou de soudoyer.<hr>
  <b>Simplifications</b> : pas de hauteurs/escalade/chutes ; Blast vise toujours un modèle (pas un point vide) ; pas de frappe gratuite sur les déplacements forcés ; pas de campagne. Victoire selon le scénario choisi, ou par la fuite de l'adversaire.
  </div><div class="btns"><button onclick="$('#modal').classList.add('hidden')">Fermer</button></div></div>`;
}

function bindBoardCanvas(c){
  c.addEventListener('click', e => { const p = evtPos(e); boardClick(p.x, p.y); });
  c.addEventListener('contextmenu', e => { e.preventDefault(); boardRightClick(); });
  c.addEventListener('mousemove', e => { if(!G) return; G.hover = evtPos(e); updateHover(); });
  c.addEventListener('mouseleave', () => { if(G){ G.hover = null; updateHover(); } });
}
// En 2D, les portraits viennent de trench-companion.com (sans CORS) : le canvas devient « contaminé » et WebGL refuse ensuite
// de s'en servir comme calque au sol en 3D (auras, objectifs, zones de déplacement invisibles). Le marquage étant définitif,
// on repart d'un canvas neuf au passage en 3D, où les portraits ne sont pas dessinés sur ce canvas.
function untaintBoardCanvas(){
  if(!cv) return; try { ctx.getImageData(0, 0, 1, 1); return; } catch(e){}
  const n = cv.cloneNode(false); n.width = cv.width; n.height = cv.height; cv.replaceWith(n);
  cv = n; ctx = cv.getContext('2d'); bindBoardCanvas(cv);
  if(typeof R3 !== 'undefined' && R3 && R3.tex){ R3.tex.image = cv; R3.tex.needsUpdate = true; }
}
window.addEventListener('DOMContentLoaded', () => {
  cv = $('#cv'); ctx = cv.getContext('2d'); cv.width = BW*SC; cv.height = BH*SC;
  updateNetworkStatus();window.addEventListener('online',updateNetworkStatus);window.addEventListener('offline',updateNetworkStatus);window.addEventListener('resize',layoutActiveBanners);
  setupPlayerSettings();builderEvents(); pickEvents(); scenarioEvents(); renderPick(); frame();
  bindBoardCanvas(cv);
  $('#hist').addEventListener('mouseover', e => { const r = e.target.closest('.hrow'); G && (G.hl = r ? +r.dataset.uid : null); });
  $('#hist').addEventListener('mouseleave', () => { if(G) G.hl = null; });
  $('#fast').addEventListener('change', () => { if(G) G.fast = $('#fast').checked; });
  window.addEventListener('keydown', e => { if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&G&&G.act&&!G.busy){e.preventDefault();undoGameAction();return;} if(e.key==='Escape'&&document.getElementById('tutorialModal')){closeTutorial();return;} if((e.key === 'l' || e.key === 'L') && G && G.hover){ const u = unitAt(G.hover.x, G.hover.y); if(u) toggleLOS(u); } if(e.key === 'Escape' && G && typeof onlineActive==='function'&&onlineActive()){boardRightClick();return;} if(e.key === 'Escape' && G){closeRotationControls();} if(e.key === 'Escape' && G && G.mode && !G.busy){ G.mode = null; G.reachCells = []; refresh(); } });
});
