// À injecter en fin d'index.html pour exercer les vrais tours, jets et combats.
// Seuls affichage, animation et dialogues sont automatisés ; aucune décision tactique ni aucun dé n'est simulé.
frame=()=>{};refresh=()=>{};showDice=()=>{};rollTag=()=>{};
turnBanner=async()=>{};focusCamera=()=>{};focusBoth=async()=>{};
log=()=>{};fx=()=>{};queueDeedBanner=()=>{};
animatePath=async(u,path)=>{for(const [x,y] of path){u.x=x;u.y=y;if(isTrain())trainLevel(u);}};
ask=async(title,choices)=>choices[0].value;
moraleTestBanner=async(side,summary,net,resolveEffect,forced)=>{const roll=roll2(net),success=forced?forced==='success':roll.total>=7;return {success,roll,effect:resolveEffect(success)};};
if(typeof SFX!=='undefined')for(const k of Object.keys(SFX))if(typeof SFX[k]==='function')SFX[k]=()=>{};
let smokeOutcome=null;
endGame=async(loser,reason)=>{G.phase='over';smokeOutcome={loser,reason};};
window.addEventListener('load',async()=>{
 const out=document.createElement('pre');out.id='scenario-smoke';document.body.prepend(out);out.textContent='RUNNING';
 const results=[];let seed=1701;
 Math.random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
 try {
  for(const [scenario,left,right] of [
   ['claim','fc_newantioch','fc_cf_hereticnavalraiders'],
   ['supply','fc_newantioch','fc_hereticlegion'],
   ['train','fc_trenchpilgrim_fv_warpilgimageofsaintmethodius','fc_cf_hereticnavalraiders']
  ]){
   const began=performance.now();smokeOutcome=null;
   [left,right].forEach((fid,side)=>Object.assign(SETUP[side],{fid,ai:true,roster:presetRoster(fid),budget:700}));
   Object.assign(SCN_CFG,{id:scenario,layout:'nml',zone:'top',att:'0'});$('#fast').checked=true;
   newGame({attacker:0,defender:1});G.fast=true;
   await playGame();
   if(!smokeOutcome)throw Error('La partie ne s’est pas terminée : '+scenario);
   if(G.units.some(u=>!Number.isFinite(u.x)||!Number.isFinite(u.y)))throw Error('Position non numérique : '+scenario);
   if(scenario==='claim' && G.vp[0]+G.vp[1]===0)throw Error('Aucun objectif marqué');
   if(scenario==='train' && [...G.train.drawn,...G.train.destroyed,...G.train.escaped].every(n=>n===0))throw Error('Aucune caisse traitée en cinq tours');
   results.push({scenario,turn:Math.min(G.turn,G.maxTurns),vp:G.vp,outcome:smokeOutcome,ms:Math.round(performance.now()-began),crates:scenario==='train'?{destroyed:G.train.destroyed,escaped:G.train.escaped}:undefined});
   out.textContent=JSON.stringify(results,null,2);
  }
  out.textContent='ALL PASS\n'+JSON.stringify(results,null,2);
 }catch(e){out.textContent='FAIL\n'+JSON.stringify(results,null,2)+'\n'+e.stack;}
});
