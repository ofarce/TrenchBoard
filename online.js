'use strict';
// Host-authoritative, two-player WebRTC adapter. The local game remains the default.
const ONLINE = {
  protocol:'trench-duel-1', role:null, session:null, token:null, peer:null, authenticated:false,
  revision:0, applied:-1, lastSnapshot:'', pending:null, command:0, awaiting:null, dice:[], diceApplied:0,
  seen:new Map(), timer:null, status:'Mode local', error:'', publishing:false, checkpoint:null,
};
const onlineActive = () => !!ONLINE.role;
const onlineGuest = () => ONLINE.role === 'guest';
const onlineLocalSide = () => onlineGuest() ? 1 : 0;
// A guest can reload without ever resuming the host's engine as a local game.
try {
  const saved=JSON.parse(sessionStorage.getItem('tc_network_guest_v1')||'null');
  if(saved&&/^[a-f0-9]{32}$/.test(saved.session)&&/^[a-f0-9]{64}$/.test(saved.token)){
    ONLINE.role='guest';ONLINE.session=saved.session;ONLINE.token=saved.token;ONLINE.status='Session à reconnecter : demandez une nouvelle invitation à l’hôte.';
    const checkpoint=JSON.parse(localStorage.getItem('tc_network_checkpoint_v1')||'null');
    if(checkpoint?.session===saved.session)ONLINE.checkpoint=checkpoint.serialized;
  }
}catch(error){console.warn('Identité réseau non restaurée',error);}
function onlineRandom(bytes) { return [...crypto.getRandomValues(new Uint8Array(bytes))].map(x=>x.toString(16).padStart(2,'0')).join(''); }
function onlineError(error) { ONLINE.error = error.message || String(error); onlineUpdateStatus(); }
function onlineSend(message) {
  if (!ONLINE.peer?.connected) return;
  return ONLINE.peer.send(message).catch(onlineError);
}
function onlineStatus(status) {
  const labels = {connecting:'Connexion en cours…',open:'Vérification des versions…',connected:'Connexion établie',disconnected:'Connexion interrompue — négociez une nouvelle invitation',closed:'Connexion fermée — négociez une nouvelle invitation',failed:'Connexion impossible. Vérifiez ICE ; certains réseaux nécessitent TURN.', 'invalid-message':'Message réseau refusé'};
  ONLINE.status = labels[status] || status;
  if (['closed','disconnected','failed','invalid-message'].includes(status)) { ONLINE.authenticated=false; ONLINE.awaiting=null; }
  if (status === 'open' && onlineGuest()) onlineSend({type:'HELLO', protocol:ONLINE.protocol, rules:RULES_VERSION.id, session:ONLINE.session, token:ONLINE.token});
  onlineUpdateStatus();
}
function onlineUpdateStatus() {
  const badge=document.getElementById('onlineStatus');
  if (badge) badge.textContent=onlineActive()?`${onlineGuest()?'Invité · Joueur 2':'Hôte · Joueur 1'} — ${ONLINE.status}`:'Mode local';
  const status=document.getElementById('onlineDialogStatus');
  if (status) status.textContent=ONLINE.error || ONLINE.status;
  const diagnostic=document.getElementById('onlineDiagnostic');
  if(diagnostic)diagnostic.textContent=onlineDiagnosticText(ONLINE.peer?.diagnostic());
  if (G && onlineActive()) onlineLockControls();
}
function onlineDiagnosticText(info){
  if(!info)return 'Créez ou importez une invitation pour afficher le diagnostic.';
  const counts=c=>`${c.host} locale(s), ${c.srflx} publique(s), ${c.relay} relais`;
  const lines=[`Connexion : ${info.connection} · réseau ICE : ${info.ice} · collecte : ${info.gathering}`,
    `Invitation locale : ${info.localReady?'prête':'en attente'} · code de l’autre joueur : ${info.remoteReady?'importé':'pas encore importé'}`,
    `Adresses de votre navigateur : ${counts(info.local)}`,`Adresses reçues : ${counts(info.remote)}`];
  if(!info.remoteReady)lines.push('Hôte : collez la réponse de votre ami puis cliquez sur « Valider la réponse ».');
  if(info.gathering==='complete'&&info.localReady&&!Object.values(info.local).some(Boolean))lines.push('Votre navigateur n’a fourni aucune adresse de connexion. Essayez un navigateur récent et vérifiez les restrictions WebRTC du navigateur.');
  if(info.errors.length)lines.push('Erreurs des services : '+info.errors.map(error=>`${error.service} (${error.code})`).join(', ')+'. Une erreur d’un service ne prouve pas à elle seule la cause de l’échec.');
  if(['failed','disconnected'].includes(info.connection)){
    lines.push('Même Wi-Fi : recréez un seul échange invitation/réponse en gardant l’onglet hôte ouvert. Un Wi-Fi invité ou l’isolation des appareils peut empêcher la liaison locale.');
    if(info.turnConfigured&&!info.local.relay)lines.push('TURN est configuré mais aucune adresse de relais n’a été obtenue : vérifiez le service et ses identifiants.');
    else if(!info.turnConfigured)lines.push('Réseaux différents : si la liaison directe est bloquée, il faut un service TURN fonctionnel.');
  }
  return lines.join('\n');
}
function onlineCreatePeer() {
  ONLINE.peer?.close(); ONLINE.authenticated=false; ONLINE.lastSnapshot='';
  ONLINE.peer=new TrenchPeer({onmessage:onlineReceive,onstatus:onlineStatus,ondiagnostic:()=>onlineUpdateStatus()});
  return ONLINE.peer;
}
function onlineICE() {
  const servers=JSON.parse(document.getElementById('onlineICE').value || '[]');
  if (!Array.isArray(servers) || servers.length>8) throw new Error('ICE : fournissez une liste JSON de serveurs STUN/TURN.');
  for (const server of servers) {
    const urls=Array.isArray(server.urls)?server.urls:[server.urls];
    if (!urls.length || urls.some(url=>typeof url!=='string'||!/^turns?:|^stun:/.test(url))) throw new Error('Adresse STUN/TURN invalide.');
  }
  return servers;
}
function onlineSetOutput(value){
  $('#onlineOutput').value=value;
  $('#onlineOutputInfo').textContent=value?`${value.startsWith('TC1.')?'Code compact':'Format compatible'} · ${value.length.toLocaleString('fr-FR')} caractères. ${onlineGuest()?'Envoyez cette réponse à l’hôte ; il doit la coller puis cliquer sur « Valider la réponse ».':'Envoyez cette invitation à votre ami, puis attendez le code de réponse qu’il vous renverra.'}`:'En attente de génération…';
}
function onlinePrepareGuest(signal,confirmSwitch=message=>confirm(message)){
  if(ONLINE.role==='host')throw new Error('Quittez la session hôte avant de rejoindre.');
  if(!onlineGuest()&&G)throw new Error('Terminez ou exportez votre partie locale puis rechargez la page avant de rejoindre.');
  if(onlineGuest()&&ONLINE.session===signal.session&&ONLINE.token!==signal.token)throw new Error('Le secret de cette invitation ne correspond pas à la place enregistrée.');
  if(onlineGuest()&&ONLINE.session!==signal.session){
    if(!confirmSwitch('Cette invitation ouvre une nouvelle session, par exemple après un redémarrage de l’hôte. Quitter l’ancienne connexion et rejoindre cette partie ? Si vous souhaitez conserver votre point de reprise actuel, annulez et exportez-le d’abord.'))return false;
    ONLINE.peer?.close();ONLINE.peer=null;ONLINE.authenticated=false;ONLINE.awaiting=null;
    ONLINE.pending=null;ONLINE.checkpoint=null;ONLINE.dice=[];ONLINE.diceApplied=0;
    ONLINE.lastSnapshot='';ONLINE.revision=0;ONLINE.applied=-1;ONLINE.seen.clear();G=null;
    onlineResetGuestView();
  }
  ONLINE.role='guest';ONLINE.session=signal.session;ONLINE.token=signal.token;ONLINE.applied=-1;
  try{sessionStorage.setItem('tc_network_guest_v1',JSON.stringify({session:ONLINE.session,token:ONLINE.token}));}catch(error){console.warn('Identité de reconnexion non enregistrée',error);}
  return true;
}
function onlineResetGuestView(){
  for(const id of ['game','pick','setup','scn'])$('#'+id).classList.add('hidden');
  for(const id of ['deployBar','unitRotation'])document.getElementById(id)?.remove();
  $('#modal').classList.add('hidden');delete $('#modal').dataset.onlineDecision;
  $('#dice').replaceChildren();$('#log').replaceChildren();
  for(const key in staticCache)delete staticCache[key];
}
function onlineDialog() {
  let dialog=document.getElementById('onlineDialog');
  if (!dialog) {
    dialog=document.createElement('dialog'); dialog.id='onlineDialog';
    dialog.innerHTML=`<h2>Partie Internet · WebRTC</h2>
      <p>Version expérimentale : duel humain, scénarios Escarmouche et Claim the Battlefield. L’hôte prépare les deux bandes et le terrain. Gardez son onglet ouvert.</p>
      <p>L’hôte est celui qui crée la partie. L’invité est son ami. Échangez les codes par votre messagerie habituelle :</p>
      <ol>
        <li><b>Hôte → ami :</b> cliquez sur « Créer l’invitation », puis sur « Copier le code à envoyer ». Envoyez ce code à votre ami.</li>
        <li><b>Ami → hôte :</b> l’ami colle le code reçu dans le premier champ, clique sur « Créer la réponse », puis copie et renvoie son propre code à l’hôte.</li>
        <li><b>Hôte :</b> collez le code de réponse reçu dans le premier champ, puis cliquez sur « Valider la réponse ». Attendez la confirmation de connexion.</li>
      </ol>
      <p>Invitation privée : elle donne accès à la place du Joueur 2. Après une coupure, échangez une nouvelle invitation dans les mêmes onglets.</p>
      <label>Configuration ICE (STUN/TURN, JSON)<textarea id="onlineICE" rows="2" spellcheck="false">[{"urls":"stun:stun.l.google.com:19302"}]</textarea></label>
      <p class="online-note">Le STUN configuré est contacté lors de la connexion. Sans relais TURN, certains réseaux Internet ne peuvent pas se connecter. Vous pouvez remplacer la configuration ou utiliser [] pour une liaison locale.</p>
      <p class="online-note">Une fois l’invitation envoyée, l’hôte doit attendre la réponse : recréer une invitation coupe la tentative précédente.</p>
      <label><b>Code reçu de l’autre joueur — collez-le ici</b><textarea id="onlineInput" rows="4" spellcheck="false" placeholder="Collez le code TC1.… envoyé par l’autre joueur (ou son ancienne invitation JSON)"></textarea></label>
      <div class="btns"><button id="onlineHost">1. Hôte : créer l’invitation</button><button id="onlineJoin">2. Invité : créer la réponse</button><button id="onlineAccept">3. Hôte : valider la réponse</button></div>
      <label><b>Votre code à envoyer à l’autre joueur</b><textarea id="onlineOutput" rows="4" readonly spellcheck="false"></textarea></label>
      <p id="onlineOutputInfo" class="online-note">Le code contient les informations de connexion compressées. Copiez-le en entier.</p>
      <div class="btns"><button id="onlineCopy">Copier le code à envoyer</button><button id="onlineCheckpoint">Exporter le point de reprise reçu</button><button id="onlineLeave">Quitter le mode réseau</button><button id="onlineClose">Fermer</button></div>
      <p id="onlineDialogStatus" role="status" aria-live="polite"></p>`;
    const diagnostics=document.createElement('details'),summary=document.createElement('summary'),report=document.createElement('pre'),copy=document.createElement('button');
    summary.textContent='Diagnostic de connexion';report.id='onlineDiagnostic';report.style='white-space:pre-wrap;overflow-wrap:anywhere';
    copy.textContent='Copier le diagnostic';copy.id='onlineCopyDiagnostic';copy.onclick=async()=>{
      if(!navigator.clipboard?.writeText){onlineError(new Error('Sélectionnez et copiez le texte du diagnostic.'));return;}
      try{await navigator.clipboard.writeText(report.textContent);}catch(error){onlineError(error);}
    };
    diagnostics.append(summary,report,copy);dialog.append(diagnostics);
    document.body.append(dialog);
    const run=fn=>async event=>{const button=event.currentTarget;button.disabled=true;ONLINE.error='';try{await fn();}catch(error){onlineError(error);}finally{button.disabled=false;onlineUpdateStatus();}};
    dialog.querySelector('#onlineHost').onclick=run(async()=>{
      if (onlineGuest()) throw new Error('Quittez la session invitée avant de devenir hôte.');
      if (G && !['claim','skirmish'].includes(G.scn.id)) throw new Error('Cette première version réseau accepte Escarmouche et Claim the Battlefield.');
      if (!onlineActive()&&G?.busy) throw new Error('Attendez la fin de l’action locale avant d’héberger.');
      const ice=onlineICE();
      if (!ONLINE.session) { ONLINE.session=onlineRandom(16); ONLINE.token=onlineRandom(32); ONLINE.revision=0; ONLINE.seen.clear(); }
      ONLINE.role='host';
      // Existing local games with an AI cannot be safely converted mid-activation.
      if (G && SETUP.some(side=>side.ai)) { ONLINE.role=null; throw new Error('Pour héberger une sauvegarde, ses deux joueurs doivent être humains.'); }
      if (!G) { SETUP.length=2; SETUP.forEach(side=>side.ai=false); MULTIPLAYER=false; $('#multiplayerToggle').checked=false; renderPick(); }
      onlineSetOutput('');
      onlineSetOutput(await onlineCreatePeer().offer({session:ONLINE.session,token:ONLINE.token},ice));
    });
    dialog.querySelector('#onlineJoin').onclick=run(async()=>{
      const signal=await TrenchPeer.readSignal($('#onlineInput').value,'offer'),ice=onlineICE();
      if(!onlinePrepareGuest(signal))return;
      onlineSetOutput('');
      onlineSetOutput(await onlineCreatePeer().answer(signal,ice));
    });
    dialog.querySelector('#onlineAccept').onclick=run(async()=>{
      const signal=await TrenchPeer.readSignal($('#onlineInput').value,'answer');
      if (ONLINE.role!=='host'||signal.session!==ONLINE.session||signal.token!==ONLINE.token) throw new Error('Cette réponse ne correspond pas à votre invitation.');
      await ONLINE.peer.accept(signal);
    });
    dialog.querySelector('#onlineCopy').onclick=run(async()=>{
      const output=$('#onlineOutput');output.select();
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(output.value);
      else ONLINE.status='Texte sélectionné : utilisez Ctrl+C.';
    });
    dialog.querySelector('#onlineCheckpoint').onclick=()=>{
      if(!ONLINE.checkpoint){onlineError(new Error('Aucun point de reprise stable reçu pour cette session.'));return;}
      const url=URL.createObjectURL(new Blob([ONLINE.checkpoint],{type:'application/json'})),link=document.createElement('a');
      link.href=url;link.download='TrenchBoard-reprise-reseau.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    };
    dialog.querySelector('#onlineLeave').onclick=()=>{
      if (!confirm('Quitter interrompt la connexion. Exportez une sauvegarde chez l’hôte avant de fermer sa page. Continuer ?'))return;
      // A guest must never resume the host’s snapshot as a live local game.
      ONLINE.peer?.close();try{sessionStorage.removeItem('tc_network_guest_v1');}catch(error){}location.reload();
    };
    dialog.querySelector('#onlineClose').onclick=()=>dialog.close();
  }
  onlineUpdateStatus();dialog.showModal();
}
function onlineSide() {
  if (ONLINE.pending) return ONLINE.pending.side;
  if (G?.lhpChoice) return G.lhpChoice.side ?? G.act?.unit.side;
  if (G?.prideMoveChoice) return G.prideMoveChoice.unit.side;
  return G?.markerPlace?.side ?? G?.deploy?.side ?? G?.waitSelect?.side ?? G?.act?.unit.side ?? 0;
}
function onlineCanAct() { return onlineActive() && ONLINE.authenticated && ONLINE.peer?.connected && onlineSide()===onlineLocalSide(); }
function onlineSnapshot() {
  if (!G) return null;
  const state=gameSessionState();
  // Preserve graph references for units/modes; omit browser objects and resolver functions.
  state.G={...state.G,busy:G.busy,waitSelect:G.waitSelect?{side:G.waitSelect.side}:null,
    lhpChoice:G.lhpChoice?{side:G.lhpChoice.side,cells:G.lhpChoice.cells}:null,
    fx:[],shots:[],slashes:[],layer:null,hover:null,hoverAura:null,hoverWeapon:null,rotationUnit:null,rotatingUnit:null,
    _hh:null,_ah:null,hl:null,cmdCancel:!!G.cmdCancel};
  state.savedAt=0;
  return encodeGameGraph(state);
}
function onlinePublish(force=false) {
  if (ONLINE.role!=='host'||!ONLINE.authenticated||!ONLINE.peer?.connected||ONLINE.publishing) return;
  ONLINE.publishing=true;let sending=false;
  try {
    const serialized=onlineSnapshot(),decision=ONLINE.pending?onlineDecisionPublic(ONLINE.pending):null;
    const fingerprint=JSON.stringify([serialized,decision,ONLINE.dice]);
    if (!force&&fingerprint===ONLINE.lastSnapshot)return;
    ONLINE.lastSnapshot=fingerprint;ONLINE.revision++;
    sending=true;
    const checkpoint=G&&isSafeGameSavePoint()?serializeGameSession():null;
    ONLINE.peer.send({type:'STATE',session:ONLINE.session,revision:ONLINE.revision,serialized,decision,dice:ONLINE.dice,checkpoint})
      .catch(onlineError).finally(()=>{ONLINE.publishing=false;});
  } catch(error) { onlineError(error); } finally { if(!sending)ONLINE.publishing=false; }
}
function onlineSchedulePublish() {
  if (ONLINE.role!=='host')return;
  clearTimeout(ONLINE.timer);ONLINE.timer=setTimeout(()=>onlinePublish(),60);
}
function onlineApplyState(message) {
  if (!Number.isInteger(message.revision)||message.revision<=ONLINE.applied)return;
  ONLINE.applied=message.revision;ONLINE.revision=message.revision;
  if (message.serialized) {
    const state=decodeGameGraph(message.serialized);
    if (!state?.G || state.SETUP?.length!==2 || !['claim','skirmish'].includes(state.G.scn?.id)) throw new Error('État réseau incompatible.');
    const previous=G, terrainKey=JSON.stringify(state.G.terrain),oldTerrainKey=previous?JSON.stringify(previous.terrain):null;
    G=state.G;SETUP.splice(0,SETUP.length,...state.SETUP);Object.assign(SCN_CFG,state.SCN_CFG);
    MULTIPLAYER=false;PLAYER_COUNT=2;GLORY_LIMIT=state.GLORY_LIMIT;DUCAT_LIMIT=state.DUCAT_LIMIT;
    if (previous&&terrainKey===oldTerrainKey)G.layer=previous.layer;
    else for(const key in staticCache)delete staticCache[key];
    setBoardSize(36);
    for(const id of ['pick','setup','scn'])$('#'+id).classList.add('hidden');
    $('#game').classList.remove('hidden');
    const logs=$('#log');logs.replaceChildren(...(G.logEntries||[]).map(entry=>{const row=document.createElement('div');row.className=String(entry.cls||'').replace(/[^a-zA-Z0-9 _-]/g,'');row.append(...safeGameLog(entry.html));return row;}));
    if (!previous&&typeof R3!=='undefined'&&R3)R3.needFit=true;
    refresh();
  }
  ONLINE.pending=message.decision;
  if(message.checkpoint){
    ONLINE.checkpoint=message.checkpoint;
    try{localStorage.setItem('tc_network_checkpoint_v1',JSON.stringify({session:ONLINE.session,serialized:message.checkpoint}));}catch(error){console.warn('Copie réseau non enregistrée',error);}
  }
  for(const event of message.dice||[])if(event.id>ONLINE.diceApplied){showDice(...event.args);ONLINE.diceApplied=event.id;}
  onlineRenderDecision();onlineUpdateStatus();
}
function onlineDecisionPublic(pending) {
  return {id:pending.id,side:pending.side,title:pending.title,sub:pending.sub,labels:pending.buttons.map(b=>b.label)};
}
function onlineRenderDecision() {
  const pending=ONLINE.pending,m=$('#modal');
  if (!pending) { if(m.dataset.onlineDecision){m.classList.add('hidden');delete m.dataset.onlineDecision;} return; }
  m.dataset.onlineDecision=pending.id;m.classList.remove('hidden');m.replaceChildren();
  const box=document.createElement('div');box.className='box';
  const heading=document.createElement('h3');heading.textContent=pending.title;box.append(heading);
  const text=document.createElement('p');text.append(...safeGameLog(pending.sub||''));box.append(text);
  if (pending.side!==onlineLocalSide()) {const waiting=document.createElement('p');waiting.textContent=`En attente du Joueur ${pending.side+1}…`;box.append(waiting);}
  else {
    const buttons=document.createElement('div');buttons.className='btns';
    (pending.labels||pending.buttons.map(b=>b.label)).forEach((label,index)=>{
      const button=document.createElement('button');button.append(...safeGameLog(label));button.disabled=!ONLINE.authenticated||!!ONLINE.awaiting;
      button.onclick=()=>onlineSubmit('answer',[pending.id,index]);buttons.append(button);
    });box.append(buttons);
  }
  const connection=document.createElement('button');connection.className='online-reconnect';connection.textContent='Connexion / reconnecter';connection.onclick=onlineDialog;box.append(connection);
  m.append(box);
}
function onlineAsk(side,title,buttons,sub='') {
  if (ONLINE.role!=='host')throw new Error('Seul l’hôte résout les décisions.');
  if (![0,1].includes(side))throw new Error('Décision sans joueur destinataire.');
  if (ONLINE.pending)throw new Error('Deux décisions concurrentes ne sont pas prises en charge.');
  return new Promise(resolve=>{
    ONLINE.pending={id:onlineRandom(16),side,title,buttons,sub,resolve};
    onlineRenderDecision();onlinePublish(true);
  });
}
async function onlineAllocation(caster,cost,title) {
  const pool=goeticPool(caster),take=pool.map(()=>0);let remaining=cost;
  while(remaining>0){
    const choices=pool.flatMap((entry,index)=>entry.n>take[index]?[{label:`${entry.u.name} : ${entry.kind} (${entry.n-take[index]})`,value:index}]:[]);
    choices.push({label:'Annuler le paiement',value:-1});
    const index=await askFor(caster.side,title,choices,`Choisissez ${remaining} marqueur(s) supplémentaire(s). Aucun marqueur n’est retiré avant validation complète.`);
    if(index===-1)return null;take[index]++;remaining--;
  }
  return pool.map((entry,index)=>({...entry,n:take[index]})).filter(entry=>entry.n>0);
}
async function onlineMorale(side,summary,net,resolveEffect,forced) {
  await askFor(side,'Test de moral',[{label:'Lancer le test',value:true}],summary);
  const roll=roll2(net),success=forced?forced==='success':roll.total>=7,effect=resolveEffect(success);
  G.moraleDone=G.moraleDone||{};G.moraleDone[side]=true;
  showDice(`Test de moral — ${SETUP[side].name}`,roll,success?'Réussite':'Échec',success?'success':'fail',{notes:[summary],net,threshold:7,effect});
  log(`Test de moral — ${SETUP[side].name} : ${diceHTML(roll)} = ${roll.total} → ${success?'Réussite':'Échec'}.`);refresh();
  return {success,effect,roll};
}
function onlineLockControls() {
  const blocked=!onlineCanAct()||!!ONLINE.pending||!!G?.busy;
  for(const root of ['panel','deployBar','deeds'])document.getElementById(root)?.querySelectorAll('button').forEach(button=>{if(blocked)button.disabled=true;});
  // Save/import/undo/restart can invalidate a running host coroutine.
  for(const id of ['undoActionBtn','importGameBtn','restartBtn','replayPlayBtn','replaySpeedBtn','replayStopBtn']){const button=$('#'+id);if(button)button.style.display='none';}
  $('#exportGameBtn').style.display=ONLINE.role==='host'?'':'none';
}
const ONLINE_COMMANDS = Object.create(null);
function onlineSubmit(action,args=[]) {
  if (!onlineActive())return;
  if (!ONLINE.authenticated||!ONLINE.peer?.connected) {onlineError(new Error('Connexion interrompue : reconnectez le second joueur.'));return;}
  if (ONLINE.awaiting)return;
  if(!onlineCanAct())return;
  const command={type:'COMMAND',session:ONLINE.session,id:onlineRandom(16),revision:ONLINE.revision,action,args};
  if (onlineGuest()) {ONLINE.awaiting=command.id;onlineSend(command);onlineRenderDecision();onlineUpdateStatus();}
  else onlineExecute(command,0);
}
async function onlineExecute(command,side) {
  const reply=error=>{
    if(side===1)onlineSend({type:'ACK',id:command.id,error:error||null});
    else if(error)onlineError(new Error(error));
  };
  if (ONLINE.seen.has(command.id)) {reply(ONLINE.seen.get(command.id));return;}
  if (typeof command.id!=='string'||!/^[a-f0-9]{32}$/.test(command.id) || !Array.isArray(command.args)||command.args.length>3) {reply('Commande invalide.');return;}
  let error=null;
  try {
    if(!ONLINE.authenticated||!ONLINE.peer?.connected)throw new Error('Connexion interrompue.');
    if(command.revision!==ONLINE.revision)throw new Error('La partie a changé ; réessayez sur le nouvel état.');
    if(command.action==='answer') {
      const [id,index]=command.args,p=ONLINE.pending;
      if(!p||p.side!==side||p.id!==id||!Number.isInteger(index)||!p.buttons[index])throw new Error('Réponse non autorisée.');
      ONLINE.seen.set(command.id,null);ONLINE.pending=null;onlineRenderDecision();p.resolve(p.buttons[index].value);
    } else {
      if(ONLINE.pending||onlineSide()!==side)throw new Error('Ce joueur ne peut pas agir maintenant.');
      const handler=ONLINE_COMMANDS[command.action];
      if(!handler||!G)throw new Error('Action réseau inconnue.');
      if(G.phase==='terrain'&&side!==0)throw new Error('L’hôte prépare le terrain.');
      if(G.busy&&!G.lhpChoice&&!G.prideMoveChoice)throw new Error('Une action est en cours.');
      if((G.lhpChoice||G.prideMoveChoice)&&!['board','cancel'].includes(command.action))throw new Error('Terminez le placement demandé.');
      if((G.cmdLock||G.mode?.cb||G.mode?.done)&&!['board','cancel','cmdFinish'].includes(command.action))throw new Error('Terminez le choix demandé.');
      ONLINE.seen.set(command.id,null);
      // Never hold a global network lock across an await: an action may need a remote response.
      const result=handler(...command.args);
      onlinePublish();
      if(result?.then)result.catch(onlineError).finally(()=>{onlinePublish();onlineUpdateStatus();});
    }
  } catch(e) {error=e.message;}
  ONLINE.seen.set(command.id,error);if(ONLINE.seen.size>2000)ONLINE.seen.delete(ONLINE.seen.keys().next().value);
  onlinePublish();reply(error);onlineUpdateStatus();
}
// Les deux joueurs doivent charger exactement les mêmes données de règles (profils, coûts, armureries).
function onlineRulesMismatch(other){return `Versions de règles différentes : ${RULES_VERSION.id} ici, ${other||'inconnue (version plus ancienne de TrenchBoard)'} chez l’autre joueur. Mettez TrenchBoard à jour des deux côtés.`;}
function onlineReceive(message) {
  if(message&&message.type==='RULES_MISMATCH'&&onlineGuest()&&message.session===ONLINE.session){onlineError(new Error(onlineRulesMismatch(message.rules)));return;}
  try {
    if (!message||typeof message!=='object')throw new Error('Message invalide.');
    if (message.type==='HELLO'&&ONLINE.role==='host') {
      if(message.session!==ONLINE.session||message.token!==ONLINE.token||message.protocol!==ONLINE.protocol)throw new Error('Session ou version incompatible.');
      if(message.rules!==RULES_VERSION.id){onlineSend({type:'RULES_MISMATCH',session:ONLINE.session,rules:RULES_VERSION.id});throw new Error(onlineRulesMismatch(message.rules));}
      ONLINE.authenticated=true;ONLINE.error='';ONLINE.status='Connecté · Joueur 2 présent';
      onlineSend({type:'WELCOME',session:ONLINE.session,protocol:ONLINE.protocol,rules:RULES_VERSION.id});if(G)refresh();onlinePublish(true);onlineRenderDecision();onlineUpdateStatus();return;
    }
    if(message.type==='WELCOME'&&onlineGuest()) {
      if(message.session!==ONLINE.session||message.protocol!==ONLINE.protocol)throw new Error('Version incompatible.');
      if(message.rules!==RULES_VERSION.id)throw new Error(onlineRulesMismatch(message.rules));
      ONLINE.authenticated=true;ONLINE.error='';ONLINE.status='Connecté · en attente de l’hôte';onlineUpdateStatus();return;
    }
    if(!ONLINE.authenticated)throw new Error('Connexion non authentifiée.');
    if(message.type==='COMMAND'&&ONLINE.role==='host'&&message.session===ONLINE.session) {
      const now=Date.now();if(!ONLINE.commandWindow||now-ONLINE.commandWindow>1000){ONLINE.commandWindow=now;ONLINE.commandCount=0;}
      if(++ONLINE.commandCount>60)throw new Error('Trop de commandes reçues.');
      onlineExecute(message,1);return;
    }
    if(message.type==='STATE'&&onlineGuest()&&message.session===ONLINE.session) {onlineApplyState(message);return;}
    if(message.type==='ACK'&&onlineGuest()&&message.id===ONLINE.awaiting) {
      ONLINE.awaiting=null;if(message.error)onlineError(new Error(message.error));onlineRenderDecision();if(G)refresh();return;
    }
    if(message.type==='RESYNC'&&ONLINE.role==='host') {onlinePublish(true);return;}
  } catch(error) {onlineError(error);ONLINE.authenticated=false;ONLINE.peer?.close();onlineUpdateStatus();}
}
function onlineInstall() {
  const bind=(action,fn,valid=()=>true)=>{
    ONLINE_COMMANDS[action]=(...args)=>{if(!valid(...args))throw new Error('Paramètres d’action invalides.');return fn(...args);};
    return (...args)=>onlineActive()?onlineSubmit(action,args):fn(...args);
  };
  const text=x=>typeof x==='string'&&x.length<160;
  const board=boardClick;
  boardClick=bind('board',board,(x,y)=>Number.isFinite(x)&&Number.isFinite(y)&&x>=0&&y>=0&&x<=BW&&y<=BH);
  boardRightClick=bind('cancel',boardRightClick);
  deployPick=bind('deployPick',deployPick,id=>Number.isInteger(id)&&G?.deploy?.rest.some(u=>u.id===id));
  deployCancelHand=bind('deployCancel',deployCancelHand);
  deployAuto=bind('deployAuto',deployAuto);
  cancelActivation=bind('cancelActivation',cancelActivation);
  cmdFinish=bind('cmdFinish',cmdFinish,()=>!!G?.cmdCancel);
  recordClaimFall=bind('claimFall',recordClaimFall,side=>side===onlineSide());
  for(const key of ['mode','shoot','dash','special','end']){
    const fn=UI[key].bind(UI);
    const active=()=>G?.phase==='play'&&G.act&&!G.act.done&&G.cur&&G.act.set.includes(G.cur);
    const valid=key==='mode'?type=>{
      if(!active())return false;const u=G.cur;
      if((u.carry||u.carryingCrate)&&!['move','retreat'].includes(type))return false;
      return type==='move'?!(u.used.move&&!(u.moveLeft>=.5))&&!touching(u).length&&!u.hevShot:type==='retreat'?!!touching(u).length&&!u.used.move&&canRetreat(u):type==='charge'?canCharge(u)&&!!chargeCandidates(u).length:type==='fight'?!meleeWhy(u):false;
    }:key==='shoot'?wid=>active()&&text(wid)&&allWeapons(G.cur).includes(wid)&&!rangedWhy(G.cur,wid)&&!G.cur.carry&&!G.cur.carryingCrate:key==='special'?key=>active()&&text(key)&&specialsFor(G.cur).some(s=>s.key===key&&!s.used)&&(!(G.cur.carry||G.cur.carryingCrate)||/^ex:tr:/.test(key)):key==='dash'?()=>active()&&!(G.cur.used.dash&&!(G.cur.dashLeft>=.5))&&!G.cur.hevShot&&!G.cur.carry&&!G.cur.carryingCrate:active;
    UI[key]=bind('ui:'+key,fn,valid);
  }
  // Engine-internal calls must bypass UI wrappers; see onlineInternal below.
  const oldStart=startGame;
  startGame=async()=>{
    if(onlineGuest())return;
    if(onlineActive()){
      if(!ONLINE.authenticated) {onlineError(new Error('Connectez le second joueur avant de lancer la partie.'));return;}
      if(SETUP.length!==2||MULTIPLAYER||SETUP.some(s=>s.ai)||!['claim','skirmish'].includes(SCN_CFG.id)){alert('WebRTC : choisissez deux humains, Escarmouche ou Claim the Battlefield.');return;}
    }
    await oldStart();onlinePublish(true);
  };
  const oldRefresh=refresh;
  refresh=()=>{oldRefresh();if(onlineActive()){onlineLockControls();onlineSchedulePublish();}};
  const oldBegin=beginDeployment;
  beginDeployment=()=>{
    if(onlineActive()&&(onlineGuest()||!ONLINE.authenticated))return;
    return oldBegin();
  };
  const oldUndo=undoGameAction;undoGameAction=()=>{if(!onlineActive())oldUndo();};
  const oldApply=applyGameSession;applyGameSession=(...args)=>{if(onlineActive())throw new Error('Quittez le mode réseau avant de charger une partie.');return oldApply(...args);};
  const oldSave=saveGameSession;saveGameSession=()=>{if(!onlineGuest())oldSave();};
  const oldCapture=captureUndoPoint;captureUndoPoint=()=>onlineActive()?null:oldCapture();
  const oldSafe=isSafeGameSavePoint;isSafeGameSavePoint=()=>!onlineGuest()&&(!ONLINE.pending||G?.phase==='over')&&oldSafe();
  const oldExport=exportGameSave;exportGameSave=()=>{
    if(onlineActive()&&!isSafeGameSavePoint()){alert('Attendez un point de reprise stable chez l’hôte pour exporter.');return;}
    oldExport();
  };
  const oldDice=showDice;showDice=(...args)=>{
    const result=oldDice(...args);
    if(ONLINE.role==='host'){
      const [label,roll,outcome,cls,detail={}]=args,person=u=>u?{id:u.id,name:u.name,side:u.side}:undefined;
      ONLINE.dice.push({id:++ONLINE.command,args:[label,roll,outcome,cls,{...detail,actor:person(detail.actor),target:person(detail.target)}]});
      if(ONLINE.dice.length>30)ONLINE.dice.shift();onlineSchedulePublish();
    }
    return result;
  };
  const oldAsk=ask;ask=(title,buttons,sub='')=>onlineActive()?onlineAsk(0,title,buttons,sub):oldAsk(title,buttons,sub);
  const header=document.querySelector('header'),button=document.createElement('button'),status=document.createElement('span');
  button.id='onlineButton';button.textContent='Jouer en ligne';button.onclick=onlineDialog;status.id='onlineStatus';status.setAttribute('role','status');status.textContent='Mode local';
  header.querySelector('h1').after(button,status);
  setInterval(()=>{if(ONLINE.role==='host'){onlinePublish();onlineLockControls();}},500);
  if(onlineGuest())onlineDialog();
}
// Use an original entry point from engine continuations, never resubmit a network command.
function onlineInternal(action,...args) { return ONLINE_COMMANDS[action](...args); }
window.addEventListener('DOMContentLoaded',onlineInstall);
