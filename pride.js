'use strict';
// Audit High Cathedra of Pride : règles fournies par le joueur.
const PRIDE_FID='fc_courtofthesevenheadedserpent_fv_cathedraofpride';
const isPride=side=>SETUP[side].fid===PRIDE_FID;
const prideCanReplaceArmour=(fid,def)=>fid===PRIDE_FID && (def.kw.includes('elite') || /^Desecrated Saint/.test(def.n));
const prideCloakChoice=(fid,def,e)=>prideCanReplaceArmour(fid,def) && e.armour==='xa_cloak_of_the_morningstar';
(function(){
  const F=FACTIONS[PRIDE_FID];ownArm(F);
  Object.assign(ARMOURS.xa_cloak_of_the_morningstar,{mod:-3,innate:true,replacesInnate:true});
  EQUIP['laurels of the supreme']={...(EQUIP['laurels of the supreme']||{}),n:'Laurels of the Supreme',neg:'shrapnel',headgear:true};
  for(const d of F.units){
    if(/^(Praetor|Sorcerer)$/.test(d.n) && !d.abilList.some(a=>a[0]==='Superior'))d.abilList.push(['Superior','À l’activation, +1 Péché si un Wretched ami ou ennemi est à 18″ et voit ce modèle.']);
    if(/^Desecrated Saint/.test(d.n)){d.abilList=d.abilList.filter(a=>!/Aura of Sin|Aura of Pride/.test(a[0]));d.abilList.push(['Oppressive Brilliance','Fin d’activation : +1 Sang à chaque ennemi à 8″.']);}
    d.txt=d.abilList.map(([n,t])=>n+' — '+t).join(' · ');
  }
  const samael=F.goetic.find(p=>p.n==='Light of Samael');samael.text=samael.text.replace('32mm','40mm');
  if(ABILITY_FULL['Light of Samael'])ABILITY_FULL['Light of Samael']=ABILITY_FULL['Light of Samael'].replace('32mm','40mm');
})();
function prideAllowsItem(it,def,cat,fid){
  if(fid!==PRIDE_FID)return null;
  if(def.n==='Sorcerer' && ['ranged','gren'].includes(cat))return false;
  if(cat==='armour' && def.fixed?.armour && prideCanReplaceArmour(fid,def))return it.id==='xa_cloak_of_the_morningstar';
  if(it.n==='Torture Instrument')return def.kw.includes('demonic');
  return null;
}
function prideValidate(S,errs){
  if(S.fid!==PRIDE_FID)return;
  const flag=S.roster.filter(e=>eff(S.fid,e).equip.has('troop flag'));
  if(flag.length!==1)errs.push('Superior Arms : exactement un Troop Flag doit être porté par un Élite ou un Desecrated Saint.');
  const helmets=new Set(['combat helmet','laurels of the supreme']);
  for(const e of S.roster){const def=unitDef(S.fid,e.t);if(!def)continue;
    if(e.armour && def.fixed?.armour && !prideCloakChoice(S.fid,def,e))errs.push(`${def.n} : seule la Cloak of the Morningstar peut remplacer l’armure intégrée.`);
    if((e.eq||[]).filter(id=>helmets.has(id)).length>1)errs.push(`${def.n} : un seul Headgear.`);
  }
}
function prideMakeUnit(u){
  if(!isPride(u.side))return;
  if(u.def.n==='Yoke Fiend' && !hasIt(u,/^Restraining Muzzle$/)){u.kw.add('negateFear');u.prideful=true;}
  if(hasIt(u,/^Laurels of the Supreme$/)){u.prideLaurels=true;u.neg.add('shrapnel');}
}
function prideCriticalThreshold(u,o={}){return o.attack && isPride(u.side) && alive(u.side).some(f=>!f.down && hasIt(f,/^Troop Flag$/))?11:12;}
function prideHeight(u){
  if(Number.isFinite(u.elevation))return u.elevation;
  return (typeof trainElev==='function'?trainElev(u.x,u.y,typeof trainLevel==='function'?trainLevel(u):false):0)+(typeof trenchElevation==='function'?trenchElevation(u.x,u.y):0);
}
function prideCheckLaurels(u){
  if(!u || u.dead || !u.prideLaurels || u.prideLaurelsUsed || !G.act?.set.includes(u))return;
  if(foes(u).some(e=>prideHeight(u)-prideHeight(e)>=2 && hasLOS(u,e))){u.prideLaurelsUsed=true;gainBless(u);log(`<small>All Are Beneath Me : ${u.name} reçoit 1 bénédiction.</small>`);}
}
function prideOpenTerrain(u){
  if(G.terrain.some(t=>(t.diff||t.danger||t.k==='trench'||t.k==='bunkerFloor') && (t.k==='crater'?inCrater(u,t):inRect(u.x,u.y,t))))return false;
  return !G.terrain.some(t=>{
    if(!t.cover || rectDist(u.x,u.y,t)>u.r+.05)return false;
    // h est une dimension au sol ; utiliser une hauteur réelle du décor.
    const height=t.height??({wall:1.3,low:.75,landmark:1.8,wagon:2,embank:1.4,battery:1}[t.k]||0);
    return height>=.5 && Math.max(t.w,t.h)>=2*u.r;
  });
}
function prideActivationStart(u){
  u.prideLaurelsUsed=false;
  if(isPride(u.side)){
    if(/^(Praetor|Sorcerer)$/.test(u.def.n) && alive().some(w=>/^Wretched(?: of the Court)?$/.test(w.def.n) && edge(u,w)<=18 && hasLOS(w,u)))gainSin(u,1,'Superior');
    if(u.kw.has('elite') && prideOpenTerrain(u))gainSin(u,2,'Non Pavebo');
  }
  prideCheckLaurels(u);
}
async function prideBurningShame(u){
  if(!isPride(u.side))return;
  const opp=rivalOf(u.side),candidates=alive(opp);if(!candidates.length)return;
  const target=isAI(opp)?candidates.slice().sort((a,b)=>b.cost-a.cost)[0]:await askFor(opp,'Burning Shame',[...candidates.map(t=>({label:t.name,value:t})),{label:'Ne pas placer de bénédiction',value:null}],'Choisissez le modèle de votre bande qui reçoit 1 bénédiction après cette retraite.');
  if(target){gainBless(target);log(`<small>Burning Shame : ${target.name} reçoit 1 bénédiction.</small>`);}
}
async function prideForcedAway(target,source,distance){
  if(target.noForce || target.dead)return 0;
  abilityFx('push',source,target);
  const origin={x:target.x,y:target.y},angle=Math.atan2(target.y-source.y,target.x-source.x),st=getStatic(target.r,false);let moved=0;
  for(let s=.1;s<=distance+1e-6;s+=.1){
    const x=origin.x+Math.cos(angle)*s,y=origin.y+Math.sin(angle)*s;
    if(x<target.r||y<target.r||x>BW-target.r||y>BH-target.r||st.blocked[cellIdx(x,y)]||G.terrain.some(t=>t.k==='low'&&rectDist(x,y,t)<target.r)||alive().some(t=>t!==target&&Math.hypot(x-t.x,y-t.y)<target.r+t.r))break;
    target.x=x;target.y=y;moved=s;
    if(typeof breatheMineStep==='function')await breatheMineStep(target,false,source);
    if(typeof trenchMineStep==='function')await trenchMineStep(target,false);
    if(target.dead)break;
  }
  if(typeof breatheMineStep==='function')await breatheMineStep(target,true,source);
  if(typeof trenchMineStep==='function')await trenchMineStep(target,true);
  log(`<small>${target.name} est repoussé de ${moved.toFixed(1)}″.</small>`);return moved;
}
// Petals : déplacement exactement égal au D6, choisi par le contrôleur de la cible.
function pridePetalsPoint(u,origin,distance,x,y){
  const angle=Math.atan2(y-origin.y,x-origin.x),point={x:origin.x+Math.cos(angle)*distance,y:origin.y+Math.sin(angle)*distance,r:u.r};
  if(point.x<u.r||point.y<u.r||point.x>BW-u.r||point.y>BH-u.r||!hasLOS(origin,point))return null;
  return point;
}
async function pridePetals(u,seen){
  if(!u.kw.has('demonic') || seen.has(u.id) || !alive(u.side).some(f=>hasIt(f,/^Petals of Blood Roses$/)&&edge(f,u)<=3))return 'none';
  seen.add(u.id);const distance=d6(),origin={x:u.x,y:u.y,r:u.r},points=[];
  for(let i=0;i<720;i++){const a=i*Math.PI/360,p=pridePetalsPoint(u,origin,distance,origin.x+Math.cos(a),origin.y+Math.sin(a));if(p)points.push(p);}
  if(!points.length){log(`<small>Glorious Advance : déplacement de ${distance}″ impossible, touche ignorée.</small>`);return 'impossible';}
  let point;
  if(isAI(u.side))point=points.sort((a,b)=>{const risk=p=>foes(u).reduce((n,e)=>n+Math.max(0,12-Math.hypot(p.x-e.x,p.y-e.y)),0);return risk(a)-risk(b);})[0];
  else {
    point=await new Promise(done=>{G.prideMoveChoice={unit:u,origin,distance,done};G.hint=`Glorious Advance — ${u.name} : cliquez dans la direction d’un déplacement de ${distance}″. Le point d’arrivée doit être en vue.`;refresh();});
    G.prideMoveChoice=null;
  }
  abilityFx('swap',u,{x:point.x,y:point.y,r:u.r});u.x=point.x;u.y=point.y;if(typeof trainLevel==='function')trainLevel(u);
  log(`<small>Glorious Advance : ${u.name} se déplace de ${distance}″.</small>`);return 'moved';
}
function pridePetalsClick(x,y){
  const c=G.prideMoveChoice;if(!c)return false;
  const point=pridePetalsPoint(c.unit,c.origin,c.distance,x,y);
  if(!point){G.hint='Glorious Advance : choisissez une direction dont l’arrivée est sur le plateau et en ligne de vue.';refresh();return true;}
  c.done(point);G.prideMoveChoice=null;return true;
}
function pridePetalsDraw(){
  const c=G.prideMoveChoice;if(!c)return;
  ctx.save();ctx.strokeStyle='#d7c5e5';ctx.lineWidth=3;ctx.beginPath();ctx.arc(px(c.origin.x),px(c.origin.y),px(c.distance),0,Math.PI*2);ctx.stroke();ctx.restore();
}
