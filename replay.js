'use strict';
// Lecture visuelle des positions enregistrées à la fin de chaque activation.
const REPLAY_UNIT_FIELDS=['x','y','facing','placed','reserve','dead','down','escaped','standing','blood','inf','sin'];
const REPLAY_FLAGS=['placed','reserve','dead','down','escaped','standing'];
const REPLAY_STATE={active:false,playing:false,index:0,from:null,to:null,startedAt:0,duration:900,speed:1,progress:0,final:null,done:null};

function replayPose(u){return [u.id,u.x,u.y,u.facing,...REPLAY_FLAGS.map(k=>!!u[k]),u.blood||0,u.inf||0,u.sin||0];}
function replayFrame(label){
  return {turn:G.turn||0,label:String(label||''),poses:G.units.filter(u=>u.placed||!u.reserve).map(replayPose)};
}
function beginReplayRecording(){
  if(!G)return;
  if(!Array.isArray(G.replayFrames)||!G.replayFrames.length)G.replayFrames=[replayFrame('Déploiement terminé')];
}
function recordReplayFrame(label){
  if(!G||!Array.isArray(G.replayFrames))beginReplayRecording();
  const next=replayFrame(label),last=G.replayFrames[G.replayFrames.length-1];
  // Une image par tour : les déplacements des deux camps sont interpolés ensemble.
  if(last&&last.turn===next.turn){G.replayFrames[G.replayFrames.length-1]=next;return;}
  G.replayFrames.push(next);if(G.replayFrames.length>300)G.replayFrames.splice(1,G.replayFrames.length-300);
}
function replayApplyPose(frame){
  const poses=new Map((frame?.poses||[]).map(p=>[p[0],p]));
  for(const u of G.units){const p=poses.get(u.id);if(!p)continue;
    u.x=p[1];u.y=p[2];u.facing=p[3];
    REPLAY_FLAGS.forEach((k,i)=>u[k]=p[4+i]);u.blood=p[10];u.inf=p[11];u.sin=p[12];
  }
}
function replaySnapshotFinal(){
  return G.units.map(u=>[u.id,...REPLAY_UNIT_FIELDS.map(k=>u[k])]);
}
function replayRestoreFinal(){
  if(!G||!REPLAY_STATE.final)return;
  const byId=new Map(G.units.map(u=>[u.id,u]));
  for(const entry of REPLAY_STATE.final){const u=byId.get(entry[0]);if(!u)continue;REPLAY_UNIT_FIELDS.forEach((k,i)=>u[k]=entry[i+1]);}
}
function replayRefreshControls(){
  const play=document.getElementById('replayPlayBtn'),stop=document.getElementById('replayStopBtn'),speed=document.getElementById('replaySpeedBtn'),status=document.getElementById('replayStatus');
  if(play)play.style.display=REPLAY_STATE.active?'':'none';if(stop)stop.style.display=REPLAY_STATE.active?'':'none';if(speed)speed.style.display=REPLAY_STATE.active?'':'none';
  if(play)play.textContent=REPLAY_STATE.playing?'⏸ Pause':'▶ Lecture';
  if(speed)speed.textContent=`Vitesse ×${REPLAY_STATE.speed}`;
  if(status){status.style.display=REPLAY_STATE.active?'':'none';const frames=G?.replayFrames||[],total=frames.length;status.textContent=`${frames[REPLAY_STATE.index]?.label||''} · ${Math.min(REPLAY_STATE.index+1,total)} / ${total}`;}
}
function startGameReplay(){
  if(!G||G.phase!=='over'||!G.replayFrames||G.replayFrames.length<2)return;
  if(!REPLAY_STATE.active)REPLAY_STATE.final=replaySnapshotFinal();
  REPLAY_STATE.active=true;REPLAY_STATE.index=0;REPLAY_STATE.speed=1;REPLAY_STATE.progress=0;REPLAY_STATE.from=null;REPLAY_STATE.to=null;
  replayApplyPose(G.replayFrames[0]);REPLAY_STATE.playing=true;REPLAY_STATE.startedAt=performance.now();REPLAY_STATE.duration=900;replayRefreshControls();
}
function playGameReplay(){
  if(!REPLAY_STATE.active)startGameReplay();else{REPLAY_STATE.index=0;REPLAY_STATE.progress=0;REPLAY_STATE.from=null;REPLAY_STATE.to=null;replayApplyPose(G.replayFrames[0]);REPLAY_STATE.playing=true;REPLAY_STATE.startedAt=performance.now();replayRefreshControls();}
  return new Promise(resolve=>{REPLAY_STATE.done=resolve;});
}
function toggleGameReplay(){
  if(!REPLAY_STATE.active)return;
  if(REPLAY_STATE.playing){updateGameReplay(performance.now());REPLAY_STATE.playing=false;}
  else{
    if(REPLAY_STATE.index>=G.replayFrames.length-1){REPLAY_STATE.index=0;REPLAY_STATE.progress=0;REPLAY_STATE.from=null;replayApplyPose(G.replayFrames[0]);}
    REPLAY_STATE.playing=true;REPLAY_STATE.startedAt=performance.now()-REPLAY_STATE.progress*(REPLAY_STATE.duration/REPLAY_STATE.speed);
  }
  replayRefreshControls();
}
function stopGameReplay(){
  if(!REPLAY_STATE.active)return;
  replayRestoreFinal();REPLAY_STATE.active=false;REPLAY_STATE.playing=false;REPLAY_STATE.from=null;REPLAY_STATE.to=null;REPLAY_STATE.final=null;replayRefreshControls();
  const done=REPLAY_STATE.done;REPLAY_STATE.done=null;if(done)done();
}
function cycleGameReplaySpeed(){if(REPLAY_STATE.playing)updateGameReplay(performance.now());REPLAY_STATE.speed=REPLAY_STATE.speed===1?2:REPLAY_STATE.speed===2?4:1;if(REPLAY_STATE.active)REPLAY_STATE.startedAt=performance.now()-REPLAY_STATE.progress*(REPLAY_STATE.duration/REPLAY_STATE.speed);replayRefreshControls();}
function updateGameReplay(now){
  if(!REPLAY_STATE.active||!REPLAY_STATE.playing||!G)return;
  const frames=G.replayFrames||[];
  if(REPLAY_STATE.index>=frames.length-1){REPLAY_STATE.playing=false;replayRefreshControls();const done=REPLAY_STATE.done;REPLAY_STATE.done=null;if(done)done();return;}
  const from=frames[REPLAY_STATE.index],to=frames[REPLAY_STATE.index+1];
  if(REPLAY_STATE.from!==from){REPLAY_STATE.from=from;REPLAY_STATE.to=to;REPLAY_STATE.progress=0;REPLAY_STATE.startedAt=now;}
  const t=REPLAY_STATE.progress=Math.min(1,(now-REPLAY_STATE.startedAt)/(REPLAY_STATE.duration/REPLAY_STATE.speed));
  const start=new Map(from.poses.map(p=>[p[0],p])),end=new Map(to.poses.map(p=>[p[0],p]));
  for(const u of G.units){const a=start.get(u.id),b=end.get(u.id);if(!b)continue;
    if(a&&Number.isFinite(a[1])&&Number.isFinite(b[1]))u.x=a[1]+(b[1]-a[1])*t;else u.x=b[1];
    if(a&&Number.isFinite(a[2])&&Number.isFinite(b[2]))u.y=a[2]+(b[2]-a[2])*t;else u.y=b[2];
    if(t>=1){u.facing=b[3];REPLAY_FLAGS.forEach((k,i)=>u[k]=b[4+i]);u.blood=b[10];u.inf=b[11];u.sin=b[12];}
  }
  if(t>=1){REPLAY_STATE.index++;REPLAY_STATE.progress=0;REPLAY_STATE.from=null;replayRefreshControls();}
}
