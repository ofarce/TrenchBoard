'use strict';
// Run against a local static HTTP server; see docs/WEBRTC.md.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_BIN||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
 const errors=[];const host=await browser.newPage(),guest=await browser.newPage();
 try {
 for(const [name,page]of [['host',host],['guest',guest]]){page.on('pageerror',e=>errors.push(name+': '+e.stack));await page.route(/^https:\/\//,r=>r.abort());await page.goto(process.env.TEST_URL||'http://127.0.0.1:8765');await page.waitForSelector('#onlineButton');await page.evaluate(()=>setView(false));}
 await host.click('#onlineButton');await host.fill('#onlineICE','[]');await host.click('#onlineHost');await host.waitForFunction(()=>document.querySelector('#onlineOutput').value.length>0);
 const offer=await host.inputValue('#onlineOutput');
 assert.ok(offer.startsWith('TC1.'));
 const originalLength=await host.evaluate(async code=>JSON.stringify(await TrenchPeer.readSignal(code,'offer')).length,offer);
 assert.ok(offer.length<originalLength);console.log(`PASS compact invitation: ${offer.length} / ${originalLength} characters`);
 await guest.click('#onlineButton');await guest.fill('#onlineICE','[]');await guest.fill('#onlineInput',offer);await guest.click('#onlineJoin');await guest.waitForFunction(()=>document.querySelector('#onlineOutput').value.length>0);
 const answer=await guest.inputValue('#onlineOutput');assert.ok(answer.startsWith('TC1.'));
 await host.fill('#onlineInput',answer);await host.click('#onlineAccept');
 await Promise.all([host.waitForFunction(()=>ONLINE.authenticated),guest.waitForFunction(()=>ONLINE.authenticated)]);
 for(const page of [host,guest]){
   const diagnostic=await page.evaluate(()=>ONLINE.peer.diagnostic());assert.equal(diagnostic.remoteReady,true);assert.ok(diagnostic.local.host>0);
   assert.match(await page.locator('#onlineDiagnostic').textContent(),/code de l’autre joueur : importé/);
 }
 await host.click('#onlineClose');await guest.click('#onlineClose');console.log('PASS WebRTC handshake');
 await host.evaluate(async()=>{SETUP.forEach((s,i)=>Object.assign(s,{fid:'fc_newantioch',ai:false,roster:presetRoster('fc_newantioch').slice(0,2)}));Object.assign(SCN_CFG,{id:'skirmish',layout:'nml',att:'0',zone:'top'});await startGame();G.fast=true;});
 await guest.waitForFunction(()=>G?.phase==='terrain');console.log('PASS initial snapshot');
 await host.evaluate(()=>{window.gameRun=beginDeployment();window.gameRun.catch(e=>window.testError=e.stack);});
 for(let step=0;step<30;step++){
  await host.waitForFunction(()=>!!ONLINE.pending||!!G?.deploy||G?.phase==='play'||!!window.testError);
  const state=await host.evaluate(()=>({error:window.testError,phase:G.phase,deploy:G.deploy?.side,pending:ONLINE.pending?{side:ONLINE.pending.side,id:ONLINE.pending.id}:null}));if(state.error)throw Error(state.error);if(state.phase==='play')break;
  const p=state.pending?state.pending.side:state.deploy,page=p===0?host:guest;
  await page.waitForFunction(s=>ONLINE.authenticated&&!ONLINE.awaiting&&onlineSide()===s,p);
  if(state.pending)await page.evaluate(id=>onlineSubmit('answer',[id,0]),state.pending.id);else await page.evaluate(()=>deployAuto());
  await new Promise(r=>setTimeout(r,180));
 }
 await guest.waitForFunction(()=>G?.phase==='play');console.log('PASS alternating deployment');
 for(let step=0;step<20;step++){
  const state=await host.evaluate(()=>({pending:ONLINE.pending?{side:ONLINE.pending.side,id:ONLINE.pending.id}:null,wait:G.waitSelect?.side,act:G.act?.unit.side}));
  if(state.wait!==undefined)break;
  if(state.pending){const page=state.pending.side===0?host:guest;await page.waitForFunction(id=>ONLINE.pending?.id===id&&!ONLINE.awaiting,state.pending.id);await page.evaluate(id=>onlineSubmit('answer',[id,0]),state.pending.id);}
  await new Promise(r=>setTimeout(r,200));
 }
 await host.waitForFunction(()=>!!G?.waitSelect);await guest.waitForFunction(()=>!!G?.waitSelect);console.log('PASS initiative decision');
 const side=await host.evaluate(()=>G.waitSelect.side),active=side===0?host:guest;
 await active.evaluate(()=>{const u=G.units.find(u=>u.side===G.waitSelect.side&&!u.dead&&!u.acted);boardClick(u.x,u.y);});
 await host.waitForFunction(()=>!!G?.act?.resolve);await guest.waitForFunction(()=>!!G?.act);
 console.log('PASS select unit',side);
 await active.waitForFunction(()=>!ONLINE.awaiting);await active.evaluate(()=>UI.mode('move'));
 await host.waitForFunction(()=>G?.mode?.type==='move');await guest.waitForFunction(()=>G?.mode?.type==='move');
 await active.waitForFunction(()=>!ONLINE.awaiting);const position=await host.evaluate(()=>({x:G.cur.x,y:G.cur.y}));
 await active.evaluate(()=>{const k=G.reachCells.find(k=>{const[x,y]=cellXY(k);return G.reach.dist[k]>.7&&G.reach.dist[k]<2&&!G.terrain.some(t=>t.danger&&rectDist(x,y,t)<2)});if(k===undefined)throw Error('No move target');const[x,y]=cellXY(k);boardClick(x,y);});
 await host.waitForFunction(p=>!G.busy&&(Math.abs(G.cur.x-p.x)>.1||Math.abs(G.cur.y-p.y)>.1),position);
 await guest.waitForFunction(p=>!G.busy&&(Math.abs(G.cur.x-p.x)>.1||Math.abs(G.cur.y-p.y)>.1),position);console.log('PASS authoritative movement');
 await active.waitForFunction(()=>!ONLINE.awaiting);await active.evaluate(()=>UI.end());
 await host.waitForFunction(()=>!!G?.waitSelect);console.log('PASS end activation');
 await guest.waitForFunction(()=>!!G?.waitSelect);
 await host.evaluate(()=>{window.reactionValue=null;window.reactionRun=askFor(1,'Protection de la cible',[{label:'Protéger',value:17},{label:'Non',value:0}],'Choix du défenseur').then(value=>window.reactionValue=value);});
 await guest.waitForFunction(()=>ONLINE.pending?.title==='Protection de la cible');
 const decisionId=await guest.evaluate(()=>ONLINE.pending.id);
 await host.evaluate(()=>ONLINE.peer.close());
 await guest.waitForFunction(()=>!ONLINE.authenticated);
 await guest.reload();await guest.waitForSelector('#onlineDialog[open]');await guest.fill('#onlineICE','[]');
 assert.equal(await guest.evaluate(()=>onlineGuest()&&G===null),true);
 await host.click('#modal .online-reconnect');await host.click('#onlineHost');await host.waitForFunction(()=>!!document.querySelector('#onlineOutput').value);
 const reconnectOffer=await host.inputValue('#onlineOutput');
 await guest.fill('#onlineInput',reconnectOffer);await guest.click('#onlineJoin');await guest.waitForFunction(()=>!!document.querySelector('#onlineOutput').value);
 await host.fill('#onlineInput',await guest.inputValue('#onlineOutput'));await host.click('#onlineAccept');
 await Promise.all([host.waitForFunction(()=>ONLINE.authenticated),guest.waitForFunction(()=>ONLINE.authenticated)]);
 await host.click('#onlineClose');await guest.click('#onlineClose');
 await guest.waitForFunction(id=>ONLINE.pending?.id===id,decisionId);
 await guest.evaluate(id=>onlineSubmit('answer',[id,0]),decisionId);
 await host.waitForFunction(()=>window.reactionValue===17);
 await guest.waitForFunction(()=>!ONLINE.pending&&!ONLINE.awaiting);
 assert.ok(await guest.evaluate(()=>!!ONLINE.checkpoint));
 console.log('PASS guest reload and reconnect preserve opponent reaction and checkpoint');
 // Deterministic combat geometry; dice and rule resolution remain real.
 await host.evaluate(()=>{G.terrain=[];G.layer=null;for(const key in staticCache)delete staticCache[key];G.units.forEach((u,i)=>{u.x=u.side?16:10;u.y=10+(i%2)*3;u.bless=0;u.blood=0;});onlinePublish(true);});
 await guest.waitForFunction(()=>G.terrain.length===0);
 const combatSide=await host.evaluate(()=>G.waitSelect.side),combatPage=combatSide===0?host:guest;
 await combatPage.evaluate(()=>{const u=G.units.find(u=>u.side===G.waitSelect.side&&!u.acted&&!u.dead&&u.ranged.length);if(!u)throw Error('No shooter');boardClick(u.x,u.y);});
 await host.waitForFunction(()=>!!G.act?.resolve);await guest.waitForFunction(()=>!!G.act);
 await combatPage.waitForFunction(()=>!ONLINE.awaiting);
 await combatPage.evaluate(()=>UI.shoot(G.cur.ranged[0]));
 await host.waitForFunction(()=>G.mode?.type==='shoot');await guest.waitForFunction(()=>G.mode?.type==='shoot');
 await combatPage.waitForFunction(()=>!ONLINE.awaiting);
 const diceBefore=await host.evaluate(()=>ONLINE.dice.length);
 await combatPage.evaluate(()=>{const t=G.mode.targets[0];if(!t)throw Error('No target');boardClick(t.x,t.y);});
 for(let step=0;step<25;step++){
  await new Promise(r=>setTimeout(r,100));
  const state=await host.evaluate(()=>({busy:G.busy,pending:ONLINE.pending?{id:ONLINE.pending.id,side:ONLINE.pending.side}:null}));
  if(state.pending){const page=state.pending.side===0?host:guest;await page.waitForFunction(id=>ONLINE.pending?.id===id&&!ONLINE.awaiting,state.pending.id);await page.evaluate(id=>onlineSubmit('answer',[id,0]),state.pending.id);}
  else if(!state.busy)break;
 }
 await host.waitForFunction(n=>!G.busy&&ONLINE.dice.length>n,diceBefore);
 await guest.waitForFunction(()=>ONLINE.diceApplied>0);
 assert.ok(await combatPage.evaluate(()=>G.cur.used.shoot||G.cur.used.throw));
 console.log('PASS real shooting rules and shared dice');
 // Finish a full human-controlled match through the same command adapter.
 for(let step=0;step<120;step++){
  const state=await host.evaluate(()=>({phase:G.phase,busy:G.busy,pending:ONLINE.pending?{id:ONLINE.pending.id,side:ONLINE.pending.side,title:ONLINE.pending.title}:null,side:onlineSide(),select:!!G.waitSelect,act:!!G.act?.resolve}));
  if(state.phase==='over')break;
  const page=state.side===0?host:guest;
  if(state.pending){await page.waitForFunction(id=>ONLINE.pending?.id===id&&!ONLINE.awaiting,state.pending.id);await page.evaluate(id=>onlineSubmit('answer',[id,0]),state.pending.id);}
  else if(state.select){await page.waitForFunction(()=>!!G.waitSelect&&!ONLINE.awaiting);await page.evaluate(()=>{const u=G.units.find(u=>u.side===G.waitSelect.side&&!u.acted&&!u.dead&&!u.reserve&&!u.escaped);boardClick(u.x,u.y);});}
  else if(state.act&&!state.busy){await page.waitForFunction(()=>!!G.act&&!ONLINE.awaiting);await page.evaluate(()=>UI.end());}
  await new Promise(r=>setTimeout(r,120));
 }
 await host.waitForFunction(()=>G.phase==='over');await guest.waitForFunction(()=>G.phase==='over');console.log('PASS complete human match');
 // A restarted/new host must not leave the guest stuck on its stored session.
 const nextHost=await browser.newPage();nextHost.on('pageerror',e=>errors.push('next-host: '+e.stack));
 await nextHost.route(/^https:\/\//,r=>r.abort());await nextHost.goto(process.env.TEST_URL||'http://127.0.0.1:8765');
 await nextHost.waitForSelector('#onlineButton');await nextHost.evaluate(()=>setView(false));
 await nextHost.click('#onlineButton');await nextHost.fill('#onlineICE','[]');await nextHost.click('#onlineHost');
 await nextHost.waitForFunction(()=>!!document.querySelector('#onlineOutput').value);
 await guest.click('#modal .online-reconnect');await guest.fill('#onlineInput',await nextHost.inputValue('#onlineOutput'));
 const oldSession=await guest.evaluate(()=>ONLINE.session);
 guest.once('dialog',dialog=>dialog.dismiss());await guest.click('#onlineJoin');await guest.waitForFunction(()=>!document.querySelector('#onlineJoin').disabled);
 assert.equal(await guest.evaluate(()=>ONLINE.session),oldSession);
 guest.once('dialog',dialog=>dialog.accept());await guest.click('#onlineJoin');
 await guest.waitForFunction(()=>!!document.querySelector('#onlineOutput').value&&!document.querySelector('#onlineJoin').disabled);
 assert.equal(await guest.evaluate(()=>G===null&&ONLINE.pending===null),true);
 await nextHost.fill('#onlineInput',await guest.inputValue('#onlineOutput'));await nextHost.click('#onlineAccept');
 await Promise.all([nextHost.waitForFunction(()=>ONLINE.authenticated),guest.waitForFunction(()=>ONLINE.authenticated)]);
 assert.notEqual(await guest.evaluate(()=>ONLINE.session),oldSession);await nextHost.close();
 console.log('PASS confirmed session replacement after a new host invitation');


 console.log('state',await host.evaluate(()=>({phase:G.phase,side:onlineSide(),error:ONLINE.error,testError:window.testError})),await guest.evaluate(()=>({phase:G?.phase,side:onlineSide(),error:ONLINE.error})));assert.deepEqual(errors,[]);
 }catch(e){console.log('DEBUG',await host.evaluate(()=>({busy:G?.busy,mode:G?.mode?.type,cur:G?.cur?{x:G.cur.x,y:G.cur.y}:null,side:onlineSide(),error:ONLINE.error,pending:ONLINE.pending?.title,testError:window.testError})),await guest.evaluate(()=>({busy:G?.busy,mode:G?.mode?.type,error:ONLINE.error,awaiting:ONLINE.awaiting})),errors);throw e;}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
