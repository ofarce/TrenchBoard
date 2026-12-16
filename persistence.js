'use strict';
// Sauvegarde de reprise et points d’annulation de l’activation courante.
const GAME_SAVE_KEY='tc_match_autosave_v1';
const NAMED_GAME_SAVES_KEY='tc_match_named_saves_v1';
const GAME_UNDO=[];
let gameSaveTimer=0;
let lastSavedAt=Date.now();
const SAFE_LOG_TAGS=new Set(['B','I','EM','SMALL','SPAN','HR','BR','H3','H4']);
const SAFE_LOG_CLASSES=new Set(['success','fail','crit','none','minor','down','ooa','warn','ht']);
function safeLogNodes(nodes){
  return [...nodes].map(node=>{
    if(node.nodeType===Node.TEXT_NODE)return document.createTextNode(node.nodeValue||'');
    if(node.nodeType!==Node.ELEMENT_NODE)return null;
    if(!SAFE_LOG_TAGS.has(node.tagName))return document.createTextNode(node.textContent||'');
    const copy=document.createElement(node.tagName.toLowerCase());
    if(node.tagName==='SPAN'){const classes=[...node.classList].filter(name=>SAFE_LOG_CLASSES.has(name));if(classes.length)copy.className=classes.join(' ');}
    copy.append(...safeLogNodes(node.childNodes));return copy;
  }).filter(Boolean);
}
function safeGameLog(html){const doc=new DOMParser().parseFromString(String(html||''),'text/html');return safeLogNodes(doc.body.childNodes);}

function encodeGameGraph(root){
  const seen=new WeakMap(),nodes=[];
  const pack=value=>{
    if(value===undefined)return {$:'undefined'};
    if(typeof value==='function'||typeof value==='symbol')return {$:'undefined'};
    if(typeof value==='number'&&!Number.isFinite(value))return {$:'number',v:String(value)};
    if(value===null||typeof value!=='object')return value;
    if(seen.has(value))return {$ref:seen.get(value)};
    const id=nodes.length;seen.set(value,id);nodes.push(null);
    if(Array.isArray(value))nodes[id]={t:'array',v:value.map(pack)};
    else if(value instanceof Set)nodes[id]={t:'set',v:[...value].map(pack)};
    else if(value instanceof Map)nodes[id]={t:'map',v:[...value].map(([k,v])=>[pack(k),pack(v)])};
    else if(value instanceof Date)nodes[id]={t:'date',v:value.toISOString()};
    else nodes[id]={t:'object',v:Object.keys(value).map(k=>[k,pack(value[k])])};
    return {$ref:id};
  };
  return JSON.stringify({root:pack(root),nodes});
}
function decodeGameGraph(serialized){
  const data=JSON.parse(serialized);
  if(!data||!Array.isArray(data.nodes)||data.nodes.length>100000)throw new Error('Graphe de sauvegarde invalide.');
  for(const node of data.nodes){
    if(!node||!['array','set','map','date','object'].includes(node.t)||node.t!=='date'&&!Array.isArray(node.v))throw new Error('Nœud de sauvegarde invalide.');
    if(node.t==='object'||node.t==='map')for(const entry of node.v){
      if(!Array.isArray(entry)||entry.length!==2)throw new Error('Entrée de sauvegarde invalide.');
      if(node.t==='object'&&(typeof entry[0]!=='string'||['__proto__','prototype','constructor'].includes(entry[0])))throw new Error('Clé de sauvegarde interdite.');
    }
  }
  const objects=data.nodes.map(n=>n.t==='array'?[]:n.t==='set'?new Set():n.t==='map'?new Map():n.t==='date'?new Date(n.v):{});
  const unpack=value=>{
    if(!value||typeof value!=='object')return value;
    if(Object.prototype.hasOwnProperty.call(value,'$ref')){if(!Number.isInteger(value.$ref)||value.$ref<0||value.$ref>=objects.length)throw new Error('Référence de sauvegarde invalide.');return objects[value.$ref];}
    if(value.$==='undefined')return undefined;
    if(value.$==='number')return Number(value.v);
    throw new Error('Valeur de sauvegarde invalide.');
  };
  data.nodes.forEach((node,i)=>{
    const target=objects[i];
    if(node.t==='array')node.v.forEach((v,j)=>target[j]=unpack(v));
    else if(node.t==='set')node.v.forEach(v=>target.add(unpack(v)));
    else if(node.t==='map')node.v.forEach(([k,v])=>target.set(unpack(k),unpack(v)));
    else if(node.t==='object')node.v.forEach(([k,v])=>target[k]=unpack(v));
  });
  return unpack(data.root);
}
function gameSessionState(){
  const game=G?{...G,layer:null,waitSelect:null,hover:null,hoverAura:null,hoverWeapon:null,lhpChoice:null,busy:false}:null;
  return {version:1,rules:RULES_VERSION.id,rulesEdition:RULES_VERSION.edition,G:game,SETUP,SCN_CFG,MULTIPLAYER,PLAYER_COUNT,GLORY_LIMIT,CAMPAIGN,DUCAT_LIMIT,fast:!!(G&&G.fast),savedAt:lastSavedAt};
}
// Une sauvegarde sans version de règles date d'avant leur suivi : elle a été faite avec les règles 1.0.
function saveRulesEdition(state){return (state&&state.rulesEdition)||'1.0';}
function saveRulesWarning(state){
  const edition=saveRulesEdition(state);if(edition===RULES_VERSION.edition)return '';
  return `Cette partie a été sauvegardée avec les règles ${edition}. TrenchBoard utilise maintenant les règles ${RULES_VERSION.edition} : les profils d’armes et les effets à jour s’appliqueront à la suite de la partie.`;
}
function confirmSaveRules(state){const warning=saveRulesWarning(state);return !warning||confirm(warning+'\n\nContinuer ?');}
function serializeGameSession(){return encodeGameGraph(gameSessionState());}
function scheduleGameSave(){
  if(!G||G.busy)return;
  clearTimeout(gameSaveTimer);
  gameSaveTimer=setTimeout(saveGameSession,450);
}
function saveGameSession(){
  if(!isSafeGameSavePoint())return;
  try{lastSavedAt=Date.now();localStorage.setItem(GAME_SAVE_KEY,serializeGameSession());}
  catch(error){console.warn('Sauvegarde de partie impossible',error);}
}
function isSafeGameSavePoint(){
  if(!G||G.busy||G.phase==='deploy'&&(!G.deploymentSaveReady||G.reinforce))return false;
  if(G.phase==='play'&&!['activation','end','score','finishCheck','nextTurn'].includes(G.resumeStage)&&!(G.resumeStage==='alliance'&&G.betrayal&&G.betrayal.window==='alliance'))return false;
  if(G.phase==='play'&&G.act&&isAI(G.act.unit.side))return false;
  return true;
}
function readNamedGameSaves(){
  try{const list=JSON.parse(localStorage.getItem(NAMED_GAME_SAVES_KEY)||'[]');return Array.isArray(list)?list.filter(s=>s&&typeof s.id==='string'&&typeof s.name==='string'&&typeof s.serialized==='string'):[];}
  catch(error){console.warn('Bibliothèque de sauvegardes illisible',error);return [];}
}
function writeNamedGameSaves(list){localStorage.setItem(NAMED_GAME_SAVES_KEY,JSON.stringify(list));}
function namedSaveMetadata(state){
  const game=state.G,scenario=SCENARIOS[game.scn.id]||{};
  return {scenario:scenario.name||game.scn.id,warbands:state.SETUP.map((side,i)=>`${side.name||`Bande ${i+1}`} — ${(FACTIONS[side.fid]||{}).name||side.fid}`),turn:game.turn||0,date:Date.now()};
}
function openNamedGameSaves(){
  let dialog=document.getElementById('namedSavesDialog');
  if(!dialog){dialog=document.createElement('div');dialog.id='namedSavesDialog';dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.innerHTML='<div class="box wide named-saves-box"><button class="close-dialog" aria-label="Fermer" onclick="closeNamedGameSaves()">Fermer</button><h3>Parties sauvegardées</h3><p class="named-save-note">Sauvegardes stockées localement dans ce navigateur. L’autosauvegarde reste indépendante.</p><div class="btns"><button id="createNamedSaveBtn" onclick="createNamedGameSave()">Enregistrer la partie sous…</button></div><div id="namedSaveList"></div></div>';document.body.append(dialog);dialog.addEventListener('click',e=>{if(e.target===dialog)closeNamedGameSaves();});}
  renderNamedGameSaves();dialog.hidden=false;
}
function closeNamedGameSaves(){const dialog=document.getElementById('namedSavesDialog');if(dialog)dialog.hidden=true;}
function renderNamedGameSaves(){
  const listEl=document.getElementById('namedSaveList');if(!listEl)return;
  const saves=readNamedGameSaves();listEl.replaceChildren();
  if(!saves.length){const empty=document.createElement('p');empty.textContent='Aucune sauvegarde nommée.';listEl.append(empty);return;}
  saves.sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0)).forEach(save=>{
    const meta=save.metadata||{},row=document.createElement('article');row.className='named-save-row';
    const info=document.createElement('div'),title=document.createElement('strong'),details=document.createElement('small'),actions=document.createElement('div');
    title.textContent=save.name;details.textContent=`${meta.scenario||'Scénario inconnu'} · ${(meta.warbands||[]).join(' / ')||'Bandes inconnues'} · Tour ${meta.turn||0} · ${new Date(save.updatedAt||meta.date||Date.now()).toLocaleString('fr-FR')}`;
    info.append(title,details);actions.className='btns';
    [['Charger',()=>loadNamedGameSave(save.id)],['Remplacer',()=>replaceNamedGameSave(save.id)],['Renommer',()=>renameNamedGameSave(save.id)],['Supprimer',()=>deleteNamedGameSave(save.id)]].forEach(([label,action])=>{const button=document.createElement('button');button.textContent=label;button.onclick=action;actions.append(button);});
    row.append(info,actions);listEl.append(row);
  });
}
function createNamedGameSave(){
  if(!isSafeGameSavePoint()){alert('La sauvegarde sera disponible à la fin de l’action en cours et une fois le déploiement prêt.');return;}
  const name=prompt('Nom de cette partie :','Partie du '+new Date().toLocaleDateString('fr-FR'));if(name===null)return;
  const clean=name.trim();if(!clean){alert('Saisissez un nom pour la sauvegarde.');return;}
  try{const serialized=serializeGameSession(),state=decodeGameGraph(serialized),now=Date.now(),saves=readNamedGameSaves();saves.push({id:`${now}-${Math.random().toString(36).slice(2,8)}`,name:clean,createdAt:now,updatedAt:now,metadata:namedSaveMetadata(state),serialized});writeNamedGameSaves(saves);renderNamedGameSaves();}
  catch(error){alert('Enregistrement impossible : '+error.message);}
}
function replaceNamedGameSave(id){
  if(!isSafeGameSavePoint()){alert('Le remplacement sera disponible à la fin de l’action en cours et une fois le déploiement prêt.');return;}
  const saves=readNamedGameSaves(),save=saves.find(s=>s.id===id);if(!save||!confirm(`Remplacer « ${save.name} » par l’état actuel de la partie ?`))return;
  try{const serialized=serializeGameSession(),state=decodeGameGraph(serialized);save.serialized=serialized;save.updatedAt=Date.now();save.metadata=namedSaveMetadata(state);writeNamedGameSaves(saves);renderNamedGameSaves();}
  catch(error){alert('Remplacement impossible : '+error.message);}
}
function renameNamedGameSave(id){const saves=readNamedGameSaves(),save=saves.find(s=>s.id===id);if(!save)return;const name=prompt('Nouveau nom :',save.name);if(name===null)return;if(!name.trim()){alert('Saisissez un nom pour la sauvegarde.');return;}save.name=name.trim();save.updatedAt=Date.now();try{writeNamedGameSaves(saves);renderNamedGameSaves();}catch(error){alert('Renommage impossible : '+error.message);}}
function deleteNamedGameSave(id){const saves=readNamedGameSaves(),save=saves.find(s=>s.id===id);if(!save||!confirm(`Supprimer définitivement « ${save.name} » ?`))return;try{writeNamedGameSaves(saves.filter(s=>s.id!==id));renderNamedGameSaves();}catch(error){alert('Suppression impossible : '+error.message);}}
function loadNamedGameSave(id){
  const save=readNamedGameSaves().find(s=>s.id===id);if(!save)return;
  if(G&&!confirm(`Charger « ${save.name} » remplacera la partie affichée. Continuer ?`))return;
  try{if(!confirmSaveRules(decodeGameGraph(save.serialized)))return;applyGameSession(save.serialized);closeNamedGameSaves();}catch(error){alert('Chargement impossible : '+error.message);}
}
function clearGameSave(){clearTimeout(gameSaveTimer);try{localStorage.removeItem(GAME_SAVE_KEY);}catch(error){}}
function exportGameSave(){
  if(!G||G.busy){alert('Attendez la fin de l’action en cours avant d’exporter la partie.');return;}
  if(G.phase==='deploy'&&(!G.deploymentSaveReady||G.reinforce)){alert('L’export sera disponible une fois la préparation des bandes terminée.');return;}
  try{
    const blob=new Blob([serializeGameSession()],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');
    link.href=url;link.download=`TrenchBoard-partie-${new Date().toISOString().slice(0,10)}.json`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch(error){alert('Export impossible : '+error.message);}
}
async function importGameFile(input){
  const file=input.files&&input.files[0];input.value='';if(!file)return;
  if(G&&!confirm('Importer cette partie remplacera la partie affichée. Continuer ?'))return;
  try{
    const serialized=await file.text(),state=decodeGameGraph(serialized);
    if(!state||state.version!==1||!state.G||!Array.isArray(state.SETUP))throw new Error('Ce fichier n’est pas une sauvegarde TrenchBoard reconnue.');
    if(!confirmSaveRules(state))return;
    applyGameSession(serialized);
  }catch(error){alert('Import impossible : '+error.message);}
}
function captureUndoPoint(){
  if(!G||G.phase!=='play'||!G.act||G.act.done||isAI(G.act.unit.side)||G.busy)return null;
  if(G.betrayal)G.betrayal.noUndo=false;
  try{return serializeGameSession();}catch(error){console.warn('Annulation indisponible',error);return null;}
}
function storeUndoPoint(before){
  if(!before||!G||G.phase!=='play'||!G.act||G.act.done||isAI(G.act.unit.side))return;
  if(G&&G.betrayal&&G.betrayal.noUndo){GAME_UNDO.length=0;return;}
  try{if(before===serializeGameSession())return;GAME_UNDO.push(before);if(GAME_UNDO.length>8)GAME_UNDO.shift();}catch(error){console.warn('Annulation indisponible',error);}
}
function applyGameSession(serialized,{resume=true,clearUndo=true}={}){
  const state=decodeGameGraph(serialized);
  if(!state||!state.G||!Array.isArray(state.SETUP))throw new Error('Sauvegarde de partie invalide.');
  SETUP.splice(0,SETUP.length,...state.SETUP);Object.assign(SCN_CFG,state.SCN_CFG||{});
  MULTIPLAYER=!!state.MULTIPLAYER;PLAYER_COUNT=state.PLAYER_COUNT||SETUP.length;GLORY_LIMIT=state.GLORY_LIMIT||0;CAMPAIGN=!!state.CAMPAIGN;{const c=document.getElementById('campaignToggle');if(c)c.checked=CAMPAIGN;}DUCAT_LIMIT=state.DUCAT_LIMIT||700;
  lastSavedAt=state.savedAt||Date.now();
  G=state.G;G.busy=false;G.waitSelect=null;G.hover=null;G.reachCells=G.reachCells||[];
  if(G.scn.id==='trench'&&typeof trenchSecrets!=='undefined')trenchSecrets.set(G,new Set(G.trenchDuds||[]));
  setBoardSize(['train','breathe','looters','betrayal'].includes(G.scn.id)?48:36);for(const key in staticCache)delete staticCache[key];
  const fast=$('#fast');if(fast)fast.checked=!!G.fast;
  $('#pick').classList.add('hidden');$('#setup').classList.add('hidden');$('#scn').classList.add('hidden');$('#game').classList.remove('hidden');$('#restartBtn').style.display='';
  const logElement=$('#log');if(logElement)logElement.replaceChildren(...(G.logEntries||[]).map(entry=>{const row=document.createElement('div');row.className=String(entry.cls||'').replace(/[^a-zA-Z0-9 _-]/g,'');row.append(...safeGameLog(entry.html));return row;}));
  if(typeof R3!=='undefined'&&R3)R3.needFit=true;
  if(clearUndo)GAME_UNDO.length=0;refresh();draw();scheduleGameSave();
  if(resume&&G.phase==='play')resumePlayAfterReload().catch(error=>console.error('Reprise de partie interrompue',error));
  else if(resume&&G.phase==='deploy'&&G.deploymentSaveReady)resumeDeploymentAfterReload().catch(error=>console.error('Reprise du déploiement interrompue',error));
}
function undoGameAction(){
  if(!G||!G.act||G.act.done||G.busy||!GAME_UNDO.length)return;
  const resolver=G.act.resolve,previous=GAME_UNDO.pop();
  try{
    applyGameSession(previous,{resume:false,clearUndo:false});
    if(G.act)G.act.resolve=resolver;
    refresh();scheduleGameSave();
  }catch(error){console.error('Annulation impossible',error);alert('Impossible d’annuler cette action : '+error.message);}
}
function offerGameRestore(){
  if(typeof onlineGuest==='function'&&onlineGuest())return;
  let serialized=null;try{serialized=localStorage.getItem(GAME_SAVE_KEY);}catch(error){return;}
  if(!serialized)return;
  try{
    const state=decodeGameGraph(serialized);if(!state||state.version!==1||!state.G)return;
    let restarting=false;try{restarting=!!sessionStorage.getItem('tc_restart');}catch(error){}if(restarting)return;
    const modal=document.createElement('div');modal.id='gameRestoreModal';modal.style='position:fixed;inset:0;z-index:120;background:#000b;display:flex;align-items:center;justify-content:center;padding:16px';
    const when=new Date(state.savedAt||Date.now()).toLocaleString('fr-FR');
    modal.innerHTML=`<div class="box"><h3>Reprendre la partie ?</h3><p>Une sauvegarde locale existe (${when}). Vous pouvez continuer ou l’effacer.</p>${saveRulesWarning(state)?`<p class="warn">${saveRulesWarning(state)}</p>`:''}<div class="btns"><button id="restoreGameBtn">Reprendre</button><button id="discardGameBtn">Effacer la sauvegarde</button><button id="laterGameBtn">Plus tard</button></div></div>`;
    document.body.append(modal);
    modal.querySelector('#restoreGameBtn').onclick=()=>{modal.remove();try{applyGameSession(serialized);}catch(error){alert('Reprise impossible : '+error.message);}};
    modal.querySelector('#discardGameBtn').onclick=()=>{clearGameSave();modal.remove();};
    modal.querySelector('#laterGameBtn').onclick=()=>modal.remove();
    modal.querySelector('#restoreGameBtn').focus();
  }catch(error){console.warn('Sauvegarde de partie illisible',error);clearGameSave();}
}
window.addEventListener('DOMContentLoaded',offerGameRestore);
