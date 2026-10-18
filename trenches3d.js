'use strict';
// Géométrie commune : union des emprises, ouvertures aux carrefours et vrai sol creusé.
const TRENCH_DEPTH=.95;
let trenchTopologyCache=null;
function trenchTopology(){
  if(trenchTopologyCache?.source===G.terrain)return trenchTopologyCache;
  const rects=G.terrain.filter(t=>t.k==='trench');
  const xs=[...new Set([0,BW,...rects.flatMap(t=>[Math.max(0,t.x),Math.min(BW,t.x+t.w)])])].sort((a,b)=>a-b);
  const ys=[...new Set([0,BH,...rects.flatMap(t=>[Math.max(0,t.y),Math.min(BH,t.y+t.h)])])].sort((a,b)=>a-b);
  const nx=xs.length-1,ny=ys.length-1,cells=new Uint8Array(nx*ny),edges=[];
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)cells[j*nx+i]=rects.some(t=>inRect((xs[i]+xs[i+1])/2,(ys[j]+ys[j+1])/2,t))?1:0;
  const occupied=(i,j)=>i>=0&&j>=0&&i<nx&&j<ny&&cells[j*nx+i];
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)if(occupied(i,j)){
    if(!occupied(i,j-1))edges.push({axis:'x',fixed:ys[j],a:xs[i],b:xs[i+1],normal:-1});
    if(!occupied(i,j+1))edges.push({axis:'x',fixed:ys[j+1],a:xs[i],b:xs[i+1],normal:1});
    if(!occupied(i-1,j))edges.push({axis:'y',fixed:xs[i],a:ys[j],b:ys[j+1],normal:-1});
    if(!occupied(i+1,j))edges.push({axis:'y',fixed:xs[i+1],a:ys[j],b:ys[j+1],normal:1});
  }
  const groups=new Map();for(const e of edges){const key=e.axis+':'+e.fixed+':'+e.normal;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(e);}
  const boundary=[];for(const group of groups.values()){
    group.sort((a,b)=>a.a-b.a);let current=null;
    for(const e of group){if(current && Math.abs(e.a-current.b)<1e-6)current.b=e.b;else {current={...e};boundary.push(current);}}
  }
  return trenchTopologyCache={source:G.terrain,rects,xs,ys,nx,ny,cells,boundary};
}
function trenchSurfaceGeometry(inside=false,height=0){
  const t=trenchTopology(),positions=[],uv=[];
  for(let j=0;j<t.ny;j++)for(let i=0;i<t.nx;i++)if(!!t.cells[j*t.nx+i]===inside){
    const x=t.xs[i],xx=t.xs[i+1],z=t.ys[j],zz=t.ys[j+1];
    for(const [px,pz] of [[x,z],[x,zz],[xx,z],[xx,z],[x,zz],[xx,zz]]){positions.push(px,height,pz);uv.push(px/BW,1-pz/BH);}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g;
}
function trenchElevation(x,y){return G.terrain.some(t=>t.k==='trench' && inRect(x,y,t))?-TRENCH_DEPTH+.12:0;}
function drawTrenchNetwork2d(g){
  const t=trenchTopology();if(!t.rects.length)return;
  g.save();
  // Ombres et boue au fond du réseau entier, sans bordures internes aux jonctions.
  for(const r of t.rects){g.fillStyle='#211b13';g.fillRect(px(r.x),px(r.y),px(r.w),px(r.h));}
  for(const r of t.rects){const horizontal=r.w>=r.h,len=horizontal?r.w:r.h;
    for(let a=.12;a<len;a+=.36){const x=horizontal?r.x+a:r.x+.2,y=horizontal?r.y+.2:r.y+a;
      g.fillStyle=Math.floor(a/.36)%3?'#58452e':'#6b5438';g.fillRect(px(x),px(y),px(horizontal?.22:r.w-.4),px(horizontal?r.h-.4:.22));}
  }
  for(const e of t.boundary){
    if(trenchBunkerBoundary(e)||trenchOpenEdge(e))continue;const horizontal=e.axis==='x',x=horizontal?e.a:e.fixed,y=horizontal?e.fixed:e.a;
    g.strokeStyle='#130f0b';g.lineWidth=px(.2);g.beginPath();g.moveTo(px(x),px(y));g.lineTo(px(horizontal?e.b:x),px(horizontal?y:e.b));g.stroke();
    for(let a=e.a+.18;a<e.b;a+=.5){const xx=horizontal?a:e.fixed+e.normal*.12,yy=horizontal?e.fixed+e.normal*.12:a;
      g.fillStyle=Math.floor(a*7)%2?'#96815a':'#7d704e';g.beginPath();g.ellipse(px(xx),px(yy),px(horizontal?.25:.13),px(horizontal?.13:.25),0,0,Math.PI*2);g.fill();g.strokeStyle='#463c29';g.lineWidth=1;g.stroke();}
  }
  g.restore();
}
function buildTrenchNetwork3d(addMesh){
  const created=[],add=(...args)=>{const mesh=addMesh(...args);created.push(mesh);return mesh;};
  const topology=trenchTopology();if(!topology.rects.length)return;
  const earth=mat3(0x493321,.99),earthDark=mat3(0x322418,.98),wood=[mat3(0x5b422b,.96),mat3(0x705236,.97),mat3(0x463523,.98)],bags=[mat3(0x8e8059,.98),mat3(0xa29265,.98),mat3(0x756c4e,.99)],iron=mat3(0x49433a,.65);
  const floor=add(trenchSurfaceGeometry(true,-TRENCH_DEPTH),earthDark,0,0,0,false);floor.name='trench-excavated-floor';
  const box=(sx,sy,sz,m,x,y,z,name)=>{const mesh=add(new THREE.BoxGeometry(sx,sy,sz),m,x,y,z);mesh.name=name;const t=topology.rects.find(t=>inRect(x,z,t));if(t?.pieceId!==undefined)mesh.userData.terrainPieceId=t.pieceId;return mesh;};
  // Matériaux et géométries partagés pour garder un coût raisonnable sur le plateau 48″.
  const bagGeometry=new THREE.SphereGeometry(1,7,5),boltGeometry=new THREE.SphereGeometry(.035,5,3);
  for(const e of topology.boundary){
    if(trenchBunkerBoundary(e)||trenchOpenEdge(e))continue;
    const horizontal=e.axis==='x',length=e.b-e.a,mid=(e.a+e.b)/2;
    const point=(a,offset=0)=>horizontal?[a,e.fixed+offset]:[e.fixed+offset,a];
    let [x,z]=point(mid,e.normal*.1);
    box(horizontal?length:.2,TRENCH_DEPTH,horizontal?.2:length,earth,x,-TRENCH_DEPTH/2,z,'trench-earth-cut');
    // Revêtement en planches horizontales, soutenu par des étais verticaux.
    for(let row=0;row<5;row++){
      [x,z]=point(mid,e.normal*.015);
      box(horizontal?length:.065,.145,horizontal?.065:length,wood[row%3],x,-.14-row*.17,z,'trench-revetment');
    }
    for(let a=e.a+.18;a<e.b;a+=.95){
      [x,z]=point(a,-e.normal*.07);
      box(.13,.97,.13,wood[2],x,-.44,z,'trench-upright');
      for(const yy of [-.18,-.65]){const bolt=add(boltGeometry,iron,x,yy,z);bolt.name='trench-iron-fastening';}
    }
    // Parapet irrégulier + deux rangs décalés de sacs de sable, à l'extérieur du passage.
    const count=Math.max(1,Math.ceil(length/.58));
    for(let i=0;i<count;i++){
      const a=e.a+(i+.5)*length/count;[x,z]=point(a,e.normal*.33);
      const mound=add(bagGeometry,earth,x,.035,z);mound.scale.set(horizontal?.43:.36,.15,horizontal?.36:.43);mound.name='trench-spoil';
      for(let row=0;row<2;row++){
        const along=e.a+(i+.5+(row?.23:0))*length/count;if(along>e.b-.08)continue;
        [x,z]=point(along,e.normal*(row?.23:.3));
        const bag=add(bagGeometry,bags[(i+row)%bags.length],x,.12+row*.18,z);bag.scale.set(horizontal?.32:.19,.115,horizontal?.19:.32);bag.rotation.y=Math.sin(i*4.1+row)*.09;bag.name='trench-sandbag';
      }
    }
  }
  for(let ri=0;ri<topology.rects.length;ri++){
    const r=topology.rects[ri];if(r.bunkerInterior)continue;const horizontal=r.w>=r.h,len=horizontal?r.w:r.h,width=horizontal?r.h:r.w;
    for(let a=.18;a<len-.1;a+=.36){
      const x=horizontal?r.x+a:r.x+r.w/2,z=horizontal?r.y+r.h/2:r.y+a;
      if(topology.rects.slice(0,ri).some(q=>inRect(x,z,q)))continue;
      const plank=box(horizontal?.25:Math.max(.4,width-.35),.07,horizontal?Math.max(.4,width-.35):.25,wood[Math.floor(a*5)%3],x,-TRENCH_DEPTH+.09,z,'trench-duckboard');plank.rotation.y=Math.sin(a*12)*.014;
    }
    // Rails longitudinaux sous le caillebotis, et flaques au fond.
    for(const sign of [-1,1])box(horizontal?len:.08,.07,horizontal?.08:len,wood[2],r.x+r.w/2+(horizontal?0:sign*width*.27),-TRENCH_DEPTH+.035,r.y+r.h/2+(horizontal?sign*width*.27:0),'trench-floor-runner');
  }
  // Fusionner les éléments statiques par matériau et section : quelques dizaines
  // de dessins GPU plutôt que plusieurs milliers de planches et sacs indépendants.
  const groups=new Map(),geometries=new Set();
  for(const mesh of created){const key=mesh.material.uuid+':'+mesh.userData.terrainPieceId;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(mesh);}
  for(const meshes of groups.values()){
    const positions=[],normals=[],uvs=[],normalMatrix=new THREE.Matrix3(),v=new THREE.Vector3(),n=new THREE.Vector3();
    for(const mesh of meshes){
      mesh.updateMatrix();normalMatrix.getNormalMatrix(mesh.matrix);
      const geo=mesh.geometry,p=geo.attributes.position,norm=geo.attributes.normal,uv=geo.attributes.uv,index=geo.index,count=index?index.count:p.count;
      for(let i=0;i<count;i++){
        const k=index?index.getX(i):i;v.fromBufferAttribute(p,k).applyMatrix4(mesh.matrix);positions.push(v.x,v.y,v.z);
        if(norm){n.fromBufferAttribute(norm,k).applyMatrix3(normalMatrix).normalize();normals.push(n.x,n.y,n.z);}else normals.push(0,1,0);
        uvs.push(uv?uv.getX(k):0,uv?uv.getY(k):0);
      }
      geometries.add(geo);if(mesh.parent)mesh.parent.remove(mesh);
    }
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
    const merged=addMesh(geo,meshes[0].material,0,0,0);merged.name='trench-network-batch';merged.userData.trenchParts=[...new Set(meshes.map(m=>m.name))];merged.userData.terrainPieceId=meshes[0].userData.terrainPieceId;
  }
  for(const geo of geometries)geo.dispose();
}
// Les raccords suivent les sections lorsque le terrain est édité.
function reconnectGameTrenches(){
  if(G.scn.layout==='trenchlines')return;
  if(!G.terrainPieces || !G.terrain.some(t=>t.k==='trench'))return;
  const remap=new Map(),pieces=[];
  G.terrainPieces.forEach((p,i)=>{if(p && !p.trenchConnector){remap.set(i,pieces.length);pieces.push(p);}});
  G.terrain=G.terrain.filter(t=>!t.trenchConnector).map(t=>t.pieceId===undefined?t:{...t,pieceId:remap.get(t.pieceId)});
  for(const b of G.bunkers||[])b.pieceId=remap.get(b.pieceId);
  G.manualTerrain=(G.manualTerrain||[]).filter(id=>remap.has(id)).map(id=>remap.get(id));
  if(G.terrainSelected!==null)G.terrainSelected=remap.get(G.terrainSelected)??null;
  G.terrainPieces=pieces;
  const connections=trenchConnections(G.terrain.filter(t=>t.k==='trench'));
  if(G.scn.id==='breathe')connections.push(...breatheBunkerConnections(G.terrainPieces));
  for(const p of connections){const id=G.terrainPieces.length;G.terrainPieces.push(p);G.terrain.push(...terrainPieceParts(p,id));}
}

function trenchBunkerBoundary(e){
  const x=e.axis==='x'?(e.a+e.b)/2:e.fixed,y=e.axis==='x'?e.fixed:(e.a+e.b)/2;
  return (G.terrainPieces||[]).some(p=>p.kind==='bunker' && x>=p.x-.001 && x<=p.x+p.w+.001 && y>=p.y-.001 && y<=p.y+p.h+.001);
}
// Casemates en béton de 1914–1918 : dalle épaisse et embrasures en retrait.
function bunkerConcreteMaterial(){
  const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');
  let seed=1917;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  g.fillStyle='#77766b';g.fillRect(0,0,256,256);
  for(let i=0;i<13000;i++){const grey=Math.floor(65+random()*110);g.fillStyle=`rgba(${grey},${grey},${Math.max(0,grey-9)},${.06+random()*.15})`;g.fillRect(random()*256,random()*256,.5+random()*2.5,.5+random()*2);}
  // Traces régulières laissées par les planches du coffrage.
  for(let y=0;y<256;y+=28){g.fillStyle='rgba(33,34,27,.22)';g.fillRect(0,y,256,1);g.fillStyle='rgba(186,183,161,.13)';g.fillRect(0,y+1,256,2);for(let i=0;i<14;i++){g.fillStyle='rgba(36,38,29,.12)';g.fillRect(random()*256,y+random()*24,8+random()*40,.7);}}
  for(let i=0;i<100;i++){g.fillStyle='rgba(24,29,23,.28)';g.beginPath();g.arc(random()*256,random()*256,.5+random()*.9,0,Math.PI*2);g.fill();}
  const texture=new THREE.CanvasTexture(c);texture.encoding=THREE.sRGBEncoding;texture.anisotropy=4;
  return new THREE.MeshStandardMaterial({map:texture,bumpMap:texture,bumpScale:.025,color:0xc1c1b4,roughness:.98,metalness:0});
}
function buildIntactBunker3d(p,add){
  const bottom=trenchElevation(p.x+p.w/2,p.y+p.h/2),wallHeight=1.65,top=bottom+wallHeight,entryTop=p.entrySide!=='b',roofs=[];
  const concrete=bunkerConcreteMaterial(),foundation=mat3(0x55584c,.99),steel=mat3(0x3b4239,.8),dark=mat3(0x121812,1),earth=mat3(0x4d442f,1);
  const box=(w,h,d,m,x,y,z,name)=>{const mesh=add(new THREE.BoxGeometry(w,h,d),m,x,y,z);mesh.name=name;return mesh;};
  const cx=p.x+p.w/2,cz=p.y+p.h/2,front=entryTop?p.y+p.h-.2:p.y+.2,entry=entryTop?p.y+.2:p.y+p.h-.2;
  box(p.w-.12,.13,p.h-.12,foundation,cx,bottom-.065,cz,'intact-bunker-floor');
  function embrasureWall(t,centres){
    const horizontal=t.w>=t.h,length=horizontal?t.w:t.h,thickness=horizontal?t.h:t.w,start=horizontal?t.x:t.y;
    const bandBottom=1.04,slitHeight=.16,slitWidth=horizontal?1.02:.76;
    const segment=(a,len,lo,height,name)=>{if(len<=.001)return;box(horizontal?len:thickness,height,horizontal?thickness:len,concrete,horizontal?start+a+len/2:t.x+t.w/2,bottom+lo+height/2,horizontal?t.y+t.h/2:start+a+len/2,name);};
    segment(0,length,0,bandBottom,'intact-bunker-wall');segment(0,length,bandBottom+slitHeight,wallHeight-bandBottom-slitHeight,'intact-bunker-wall');
    let cursor=0;
    for(const centre of centres){
      segment(cursor,centre-slitWidth/2-cursor,bandBottom,slitHeight,'intact-bunker-embrasure-cheek');
      const x=horizontal?start+centre:t.x+t.w/2,z=horizontal?t.y+t.h/2:start+centre;
      box(horizontal?slitWidth:.025,slitHeight,horizontal?.025:slitWidth,dark,x,bottom+bandBottom+slitHeight/2,z,'intact-bunker-embrasure');cursor=centre+slitWidth/2;
    }
    segment(cursor,length-cursor,bandBottom,slitHeight,'intact-bunker-embrasure-cheek');
  }
  for(const t of terrainPieceParts(p,0).filter(t=>t.k==='wall')){
    const isSide=t.h>t.w,isFront=!isSide && Math.abs(t.y+t.h/2-front)<.01;
    if(isFront)embrasureWall(t,[p.w*.27,p.w*.73]);
    else if(isSide)embrasureWall(t,[p.h*.54]);
    else box(t.w,wallHeight,t.h,concrete,t.x+t.w/2,bottom+wallHeight/2,t.y+t.h/2,'intact-bunker-wall');
    box(t.w,.22,t.h+.025,foundation,t.x+t.w/2,bottom+.11,t.y+t.h/2,'intact-bunker-foundation');
  }
  // Unique accès protégé depuis le boyau ; aucune avancée dans son axe de circulation.
  const doorway=1.42;
  box(2,wallHeight-doorway,.4,concrete,cx,bottom+doorway+(wallHeight-doorway)/2,entry,'intact-bunker-lintel');
  for(const sign of [-1,1])box(.1,doorway,.11,steel,cx+sign*1.02,bottom+doorway/2,entry,'intact-bunker-door-frame');
  box(.075,1.32,.83,steel,cx-1.06,bottom+.66,entry+(entryTop?.55:-.55),'intact-bunker-open-steel-door');
  // Épaisse dalle de couverture à léger débord, sans charpente ni pignon.
  roofs.push(box(p.w+.2,.44,p.h+.2,concrete,cx,top+.22,cz,'intact-bunker-roof'));
  roofs.push(box(p.w+.08,.09,p.h+.08,foundation,cx,top-.025,cz,'intact-bunker-roof-underlip'));
  const bagGeometry=new THREE.SphereGeometry(1,7,5),bagMat=mat3(0x777055,.98);
  // Quelques sacs et une mince couche de terre amortissent la silhouette de la dalle.
  roofs.push(box(p.w-.22,.055,p.h-.22,earth,cx,top+.467,cz,'intact-bunker-roof-earth'));
  for(let x=p.x+.26;x<p.x+p.w-.18;x+=.56){const bag=add(bagGeometry,bagMat,x,top+.57,front);bag.scale.set(.31,.12,.19);bag.name='intact-bunker-roof-sandbag';roofs.push(bag);}
  // Remblai au pied des flancs, contenu dans l'emprise des bâtiments.
  for(const x of [p.x+.12,p.x+p.w-.12])for(let z=p.y+.7;z<p.y+p.h-.4;z+=.6){const bank=add(bagGeometry,earth,x,-.03,z);bank.scale.set(.18,.2,.47);bank.name='intact-bunker-earth-bank';}
  return roofs;
}
function drawIntactBunkers2d(g){
  g.save();
  for(const p of G.terrainPieces||[]){if(p.kind!=='bunker')continue;
    g.fillStyle='#62675a';g.fillRect(px(p.x),px(p.y),px(p.w),px(p.h));
    g.strokeStyle='#97998a';g.lineWidth=px(.19);g.strokeRect(px(p.x+.1),px(p.y+.1),px(p.w-.2),px(p.h-.2));
    const front=p.entrySide==='b'?p.y:p.y+p.h,entry=p.entrySide==='b'?p.y+p.h:p.y;
    g.fillStyle='#161d17';for(const f of [.27,.73])g.fillRect(px(p.x+p.w*f-.51),px(front-.1),px(1.02),px(.2));
    g.strokeStyle='#222b24';g.lineWidth=px(.12);g.beginPath();g.moveTo(px(p.x+p.w/2-1),px(entry));g.lineTo(px(p.x+p.w/2+1),px(entry));g.stroke();
    g.fillStyle='#7f7859';for(let x=p.x+.25;x<p.x+p.w-.2;x+=.55){g.beginPath();g.ellipse(px(x),px(front),px(.27),px(.12),0,0,Math.PI*2);g.fill();}
  }
  g.restore();
}

function trenchOpenEdge(e){return e.axis==='x'?Math.abs(e.fixed)<1e-6 || Math.abs(e.fixed-BH)<1e-6:Math.abs(e.fixed)<1e-6 || Math.abs(e.fixed-BW)<1e-6;}
