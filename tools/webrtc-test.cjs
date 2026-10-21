'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const {TrenchPeer} = require('../webrtc.js');

test('connection diagnostics report candidate types without disclosing addresses or secrets', () => {
  const pc={connectionState:'failed',iceConnectionState:'failed',iceGatheringState:'complete',signalingState:'stable',
    localDescription:{sdp:'a=candidate:1 1 udp 123 192.168.1.77 50000 typ host\r\na=candidate:2 1 udp 123 203.0.113.77 60000 typ srflx\r\n'},
    remoteDescription:{sdp:'a=candidate:3 1 udp 123 198.51.100.77 3478 typ relay\r\n'}};
  let report;
  const peer=new TrenchPeer({rtcFactory:()=>pc,ondiagnostic:info=>report=info});
  peer.create([{urls:'stun:example.org'},{urls:'turn:example.org',username:'PRIVATE_USER',credential:'PRIVATE_PASSWORD'}]);
  pc.onicecandidateerror({url:'turn:example.org',errorCode:401});
  assert.equal(report.remoteReady,true);assert.equal(report.local.host,1);assert.equal(report.local.srflx,1);assert.equal(report.remote.relay,1);
  assert.deepEqual(report.errors,[{service:'TURN',code:401}]);
  assert.equal(report.turnConfigured,true);assert.equal(report.stunConfigured,true);
  assert.doesNotMatch(JSON.stringify(report),/192\.168|203\.0|198\.51|PRIVATE|example\.org/);
});

function pair() {
  const a = new TrenchPeer(), b = new TrenchPeer(), received = [];
  b.onmessage = message => received.push(message);
  a.attach({readyState:'open',bufferedAmount:0,send:frame=>b.receive(frame),close(){this.readyState='closed';}});
  return {a,b,received};
}
test('fragmentation preserves large Unicode/escaped payloads and message order', async () => {
  const {a,received} = pair();
  const message = {text:'\"\\\n🩸'.repeat(40000),units:Array.from({length:300},(_,id)=>({id,x:id/3}))};
  await Promise.all([a.send(message),a.send({end:true})]);
  assert.deepEqual(received,[message,{end:true}]);
});
test('malformed, oversized, truncated and interleaved frames are refused', () => {
  const peer = new TrenchPeer();
  assert.throws(()=>peer.receive(JSON.stringify({t:'part',text:'bad'})));
  assert.throws(()=>peer.receive(JSON.stringify({t:'begin',size:TrenchPeer.MAX_BYTES+1})));
  peer.receive(JSON.stringify({t:'begin',size:10}));
  assert.throws(()=>peer.receive(JSON.stringify({t:'begin',size:1})));
  assert.throws(()=>peer.receive(JSON.stringify({t:'end'})));
});
test('signaling rejects wrong protocol, role, and unbounded invitations', () => {
  const identity={session:'a'.repeat(32),token:'b'.repeat(64)};
  const offer=TrenchPeer.signal({type:'offer',sdp:'test'},identity);
  assert.equal(TrenchPeer.parseSignal(offer,'offer').session,identity.session);
  assert.throws(()=>TrenchPeer.parseSignal(offer,'answer'));
  assert.throws(()=>TrenchPeer.parseSignal(offer.replace('trench-webrtc','other'),'offer'));
  assert.throws(()=>TrenchPeer.parseSignal('x'.repeat(100001),'offer'));
});
test('compact codes preserve the entire SDP and accept wrapped text and legacy JSON', async () => {
  const identity={session:'a'.repeat(32),token:'b'.repeat(64)};
  const description={type:'offer',sdp:'v=0\r\na=ice-ufrag:abcd\r\na=ice-pwd:secret\r\na=fingerprint:sha-256 AA:BB\r\n'+
    'a=candidate:1 1 udp 2122260223 computer.local 54321 typ host\r\n'.repeat(15)+'a=test:🩸 é\r\n'};
  const legacy=TrenchPeer.signal(description,identity),compact=await TrenchPeer.compactSignal(description,identity);
  assert.ok(compact.startsWith('TC1.'));assert.ok(compact.length<legacy.length);
  const wrapped=' \n'+compact.match(/.{1,55}/g).join('\n')+'\n ';
  assert.deepEqual(await TrenchPeer.readSignal(wrapped,'offer'),JSON.parse(legacy));
  assert.deepEqual(await TrenchPeer.readSignal(legacy,'offer'),JSON.parse(legacy));
  await assert.rejects(TrenchPeer.readSignal(compact,'answer'));
});
test('compact codes reject corrupt data and bound decompression', async () => {
  const identity={session:'a'.repeat(32),token:'b'.repeat(64)};
  const code=await TrenchPeer.compactSignal({type:'answer',sdp:'x'.repeat(110000)},identity);
  await assert.rejects(TrenchPeer.readSignal(code,'answer'),/volumineux/);
  await assert.rejects(TrenchPeer.readSignal('TC1.bad%code','offer'),/invalide/);
  const valid=await TrenchPeer.compactSignal({type:'answer',sdp:'v=0\r\n'},identity);
  await assert.rejects(TrenchPeer.readSignal(valid.slice(0,-3),'answer'));
});
test('a queued send cannot leak onto a replacement connection', async () => {
  const {a,received}=pair();
  const pending=a.send({secret:true});a.close();
  await assert.rejects(pending,/interrompue/);assert.equal(received.length,0);
});
function graphContext() {
  const context=vm.createContext({console,Date,setTimeout,clearTimeout,window:{addEventListener(){}}});
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../persistence.js'),'utf8'),context);
  return context;
}
test('snapshot codec preserves shared units, cycles, Set/Map and nonfinite distances', () => {
  const context=graphContext();
  assert.equal(vm.runInContext(`(()=>{
    const unit={id:1,kw:new Set(['heavy'])};const state={units:[unit],cur:unit,lookup:new Map([[unit,Infinity]])};state.self=state;
    const restored=decodeGameGraph(encodeGameGraph(state));
    return restored.cur===restored.units[0]&&restored.self===restored&&restored.cur.kw.has('heavy')&&restored.lookup.get(restored.cur)===Infinity;
  })()`,context),true);
});
test('snapshot codec rejects prototype keys and invalid references', () => {
  const context=graphContext();
  for(const graph of [
    {root:{$ref:2},nodes:[]},
    {root:{$ref:0},nodes:[{t:'object',v:[['__proto__',{$ref:0}]]}]},
    {root:{$ref:0},nodes:[{t:'invalid',v:[]}]},
  ]){context.serialized=JSON.stringify(graph);assert.throws(()=>vm.runInContext('decodeGameGraph(serialized)',context));}
});
function authorityContext() {
  const context=vm.createContext({console,crypto:require('node:crypto').webcrypto,setTimeout,clearTimeout,sessionStorage:{getItem(){return null;}},window:{addEventListener(){}}});
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../online.js'),'utf8'),context);
  vm.runInContext(`
    var G={phase:'play',busy:false,act:{unit:{side:1}}};
    onlinePublish=()=>{};onlineUpdateStatus=()=>{};onlineRenderDecision=()=>{};
    ONLINE.role='host';ONLINE.authenticated=true;ONLINE.revision=5;
    ONLINE.peer={connected:true,send:async()=>{}};
    var executed=0;ONLINE_COMMANDS.test=()=>executed++;
    var command={id:'a'.repeat(32),revision:5,action:'test',args:[]};
  `,context);
  return context;
}
test('host refuses another player, stale revision, and unknown commands', async () => {
  const context=authorityContext();
  await vm.runInContext('onlineExecute(command,0)',context);
  assert.equal(vm.runInContext('executed',context),0);
  await vm.runInContext("onlineExecute({...command,id:'b'.repeat(32),revision:4},1)",context);
  await vm.runInContext("onlineExecute({...command,id:'c'.repeat(32),action:'constructor'},1)",context);
  assert.equal(vm.runInContext('executed',context),0);
});
test('accepted command executes exactly once when retransmitted', async () => {
  const context=authorityContext();
  await vm.runInContext('onlineExecute(command,1)',context);
  await vm.runInContext('onlineExecute(command,1)',context);
  assert.equal(vm.runInContext('executed',context),1);
});
test('a reaction belongs to its recipient and resolves the original host value once', async () => {
  const context=authorityContext();
  vm.runInContext(`var selected=null,original={id:17};ONLINE.pending={id:'choice',side:0,buttons:[{value:original}],resolve:value=>selected=value};`,context);
  await vm.runInContext("onlineExecute({...command,action:'answer',args:['choice',0]},1)",context);
  assert.equal(vm.runInContext('selected',context),null);
  await vm.runInContext("onlineExecute({...command,id:'b'.repeat(32),action:'answer',args:['choice',0]},0)",context);
  assert.equal(vm.runInContext('selected===original&&ONLINE.pending===null',context),true);
});
function guestContext(){
  const context=authorityContext();
  vm.runInContext(`
    var savedIdentity=null,closed=0,reset=0;
    sessionStorage.setItem=(key,value)=>savedIdentity=JSON.parse(value);
    onlineResetGuestView=()=>reset++;
    ONLINE.role='guest';ONLINE.session='a'.repeat(32);ONLINE.token='b'.repeat(64);
    ONLINE.peer={close:()=>closed++};ONLINE.pending={id:'old-choice'};
    ONLINE.checkpoint='old-save';ONLINE.diceApplied=99;ONLINE.awaiting='old-command';
    var invitation={session:'c'.repeat(32),token:'d'.repeat(64)};
  `,context);
  return context;
}
test('switching an invited session requires confirmation and clears stale state',()=>{
  const context=guestContext();
  assert.equal(vm.runInContext('onlinePrepareGuest(invitation,()=>false)',context),false);
  assert.equal(vm.runInContext("closed===0&&G!==null&&ONLINE.session==='a'.repeat(32)&&ONLINE.pending.id==='old-choice'",context),true);
  assert.equal(vm.runInContext('onlinePrepareGuest(invitation,()=>true)',context),true);
  assert.equal(vm.runInContext('closed===1&&reset===1&&G===null&&ONLINE.pending===null&&ONLINE.awaiting===null&&ONLINE.checkpoint===null&&ONLINE.diceApplied===0&&ONLINE.applied===-1&&savedIdentity.session===invitation.session',context),true);
});
test('reconnecting the same invitation retains state and rejects an altered secret',()=>{
  const context=guestContext();
  assert.equal(vm.runInContext("onlinePrepareGuest({session:ONLINE.session,token:ONLINE.token},()=>{throw Error('unexpected confirmation')})",context),true);
  assert.equal(vm.runInContext('closed===0&&G!==null&&ONLINE.pending.id===\'old-choice\'&&ONLINE.diceApplied===99',context),true);
  assert.throws(()=>vm.runInContext("onlinePrepareGuest({session:ONLINE.session,token:'e'.repeat(64)},()=>true)",context),/secret/);
  assert.equal(vm.runInContext('closed',context),0);
});
