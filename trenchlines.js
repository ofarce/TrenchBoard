'use strict';
// Archetype Trench Lines : réseau bord à bord, puis décors à 1″ / 3″.
const TRENCH_LINES_KINDS=['trench','corner','dangerous','difficult','landmark'];
const trenchLinesWeight=p=>Math.max(p.w,p.h)>8?2:1;
function trenchLinesCounts(pieces){return Object.fromEntries(TRENCH_LINES_KINDS.filter(k=>k!=='trench').map(k=>[k,pieces.filter(p=>p.kind===k).reduce((n,p)=>n+trenchLinesWeight(p),0)]));}
function trenchLinesJoin(a,b){
  const x=Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x),y=Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y);
  return x>=-1e-6 && y>=-1e-6 && Math.max(x,y)>=1 && (x>.01 || y>.01);
}
function trenchLinesConnected(trenches){
  if(!trenches.length)return false;
  const reached=new Set([trenches[0]]),pending=[trenches[0]];
  while(pending.length){const a=pending.pop();for(const b of trenches)if(!reached.has(b)&&trenchLinesJoin(a,b)){reached.add(b);pending.push(b);}}
  return reached.size===trenches.length;
}
// Vérifier un vrai passage pour un socle de 1″, et non un simple contact des coins.
let trenchLinesSpanCache={key:null,value:false};
function trenchLinesSpans(trenches){
  if(!trenches.length)return false;
  const key=BW+':'+BH+':'+trenches.map(p=>[p.x,p.y,p.w,p.h].join(',')).join(';');
  if(trenchLinesSpanCache.key===key)return trenchLinesSpanCache.value;
  const step=.5,nx=Math.round(BW/step)-1,ny=Math.round(BH/step)-1,cells=new Uint8Array(nx*ny),radius=.45;
  const inside=(x,y)=>trenches.some(t=>inRect(x,y,t));
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    const x=(i+1)*step,y=(j+1)*step;
    cells[j*nx+i]=[-radius,0,radius].every(dx=>[-radius,0,radius].every(dy=>inside(x+dx,y+dy)))?1:0;
  }
  function crosses(vertical){
    const seen=new Uint8Array(cells.length),queue=[];
    for(let k=0;k<cells.length;k++)if(cells[k]&&(vertical?Math.floor(k/nx)===0:k%nx===0)){queue.push(k);seen[k]=1;}
    for(let head=0;head<queue.length;head++){
      const k=queue[head],x=k%nx,y=Math.floor(k/nx);
      if(vertical?y===ny-1:x===nx-1)return true;
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const xx=x+dx,yy=y+dy,n=yy*nx+xx;if(xx<0||yy<0||xx>=nx||yy>=ny||seen[n]||!cells[n])continue;seen[n]=1;queue.push(n);}
    }
    return false;
  }
  const value=crosses(true)||crosses(false);trenchLinesSpanCache={key,value};return value;
}
function trenchLinesError(pieces,{minimum=false,complete=false}={}){
  if(pieces.some(p=>!TRENCH_LINES_KINDS.includes(p.kind)))return 'Trench Lines : seuls les tranchées, angles en ruine, terrains dangereux, terrains difficiles et monuments sont autorisés.';
  if(pieces.some(p=>p.w<=0||p.h<=0||p.x<0||p.y<0||p.x+p.w>BW+1e-6||p.y+p.h>BH+1e-6))return 'Les décors doivent rester entièrement sur le plateau.';
  const trenches=pieces.filter(p=>p.kind==='trench'),others=pieces.filter(p=>p.kind!=='trench');
  if(trenches.length && !trenchLinesConnected(trenches))return 'Chaque tranchée doit être reliée au réseau existant par un passage.';
  if(trenches.length && !trenches.some(p=>p.x<=1e-6||p.y<=1e-6||p.x+p.w>=BW-1e-6||p.y+p.h>=BH-1e-6))return 'La première tranchée doit rejoindre un bord du plateau.';
  if(others.some(p=>trenches.some(t=>terrainGap(p,t)<1-1e-6)))return 'Gardez au moins 1″ entre les tranchées et les autres décors.';
  if(others.some((p,i)=>others.some((q,j)=>j>i && terrainGap(p,q)<3-1e-6)))return 'Gardez au moins 3″ entre les autres décors.';
  if((complete || others.length) && !trenchLinesSpans(trenches))return 'Les tranchées doivent former un passage continu entre deux bords opposés avant de placer les autres décors.';
  if(minimum && Object.values(trenchLinesCounts(pieces)).some(n=>n<2))return 'Conservez au moins 2 angles en ruine, 2 terrains dangereux, 2 terrains difficiles et 2 monuments. Une pièce de plus de 8″ compte pour deux.';
  return '';
}
function trenchLinesMap(objs=[]){
  // Nouveau tracé à chaque génération, y compris avec les objectifs fixes de Claim.
  const constrained=objs.length>0,width=rnd(2.05,2.3),network=[];
  const upper=constrained?BH*.375+rnd(-.3,.3):BH*rnd(.29,.4),lower=constrained?BH*.625+rnd(-.3,.3):BH*rnd(.6,.71);
  const lanes=constrained?[{outer:BW*.2+rnd(-.35,.35),inner:BW*.28+rnd(-.35,.35)},{outer:BW*.8+rnd(-.35,.35),inner:BW*.72+rnd(-.35,.35)}]:[{outer:BW*rnd(.14,.23),inner:BW*rnd(.28,.37)},{outer:BW*rnd(.77,.86),inner:BW*rnd(.63,.72)}];
  const segment=(a,b)=>{
    const x=Math.max(0,Math.min(a.x,b.x)-width/2),y=Math.max(0,Math.min(a.y,b.y)-width/2);
    network.push({kind:'trench',x,y,w:Math.min(BW,Math.max(a.x,b.x)+width/2)-x,h:Math.min(BH,Math.max(a.y,b.y)+width/2)-y});
  };
  for(const {outer,inner} of lanes){
    const path=[{x:outer,y:0},{x:outer,y:upper},{x:inner,y:upper},{x:inner,y:lower},{x:outer,y:lower},{x:outer,y:BH}];
    for(let i=1;i<path.length;i++)segment(path[i-1],path[i]);
  }
  for(const y of [upper,lower])segment({x:lanes[0].inner,y},{x:lanes[1].inner,y});
  // Chaque section, dans l'ordre de pose, se raccorde à une section déjà posée.
  const ordered=[network.shift()];
  while(network.length){const i=network.findIndex(p=>ordered.some(q=>trenchLinesJoin(p,q)));ordered.push(network.splice(i,1)[0]);}
  if(!objs.length && Math.random()<.5)for(const p of ordered){[p.x,p.y]=[p.y,p.x];[p.w,p.h]=[p.h,p.w];}
  for(let attempt=0;attempt<30;attempt++){
    const pieces=ordered.map(p=>({...p}));
    for(const o of objs)pieces.push({kind:'corner',x:o.cx-1.7,y:o.cy-1.7,w:3.4,h:3.4,turn:Math.floor(Math.random()*4)});
    const missing=['corner','dangerous','difficult','landmark'].flatMap(kind=>Array(Math.max(0,2-pieces.filter(p=>p.kind===kind).length)).fill(kind));
    for(const kind of missing){
      const variant=kind==='difficult'?randomDifficultVariant():kind==='landmark'?pick(['statue','shrine','altar']):undefined;
      const w=kind==='corner'?3.2:kind==='dangerous'?1.2:kind==='landmark'?1.5:variant==='forest'?3.2:2.5,h=kind==='dangerous'?4:w;
      let placed=false;
      for(let tries=0;tries<1800;tries++){
        let x,y;
        if(tries<700){x=rnd(.3,BW-w-.3);y=rnd(.3,BH-h-.3);}else {const n=tries-700,cols=Math.floor((BW-w-.6)/.75)+1;x=.3+(n%cols)*.75;y=.3+Math.floor(n/cols)*.75;if(y+h>BH-.3)break;}
        const p={kind,variant,x,y,w,h,turn:Math.floor(Math.random()*4)};
        if(pieces.every(q=>terrainGap(p,q)>=(q.kind==='trench'?1:3))){pieces.push(p);placed=true;break;}
      }
      if(!placed)break;
    }
    if(!trenchLinesError(pieces,{minimum:true,complete:true}))return {objs,pieces,T:pieces.flatMap((p,i)=>terrainPieceParts(p,i)),deco:[]};
  }
  throw new Error('Impossible de générer une disposition Trench Lines conforme.');
}
function terrainPaletteAllows(p){
  return G.scn.layout==='trenchlines'?TRENCH_LINES_KINDS.includes(p.kind):G.scn.layout!=='decimated'||DECIMATED_KINDS.includes(p.kind);
}
function scenarioLayouts(id){
  if(id==='looters')return ['claimrandom'];
  if(id==='betrayal')return ['decimated'];
  if(['train','trench','breathe'].includes(id))return ['nml'];
  if(id==='claim')return ['claimrandom','decimated','trenchlines','salient','dedale'];
  if(id==='supply')return ['nml','decimated','trenchlines','salient','dedale'];
  return Object.keys(LAYOUTS).filter(k=>!LAYOUTS[k].claimOnly);
}
