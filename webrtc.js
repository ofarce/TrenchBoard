'use strict';
// Transport only: no game state, DOM, or rules. Signaling is exchanged manually.
class TrenchPeer {
  static VERSION = 1;
  static MAX_BYTES = 8 * 1024 * 1024;
  constructor({onmessage = () => {}, onstatus = () => {}, ondiagnostic = () => {}, rtcFactory = config => new RTCPeerConnection(config)} = {}) {
    this.onmessage = onmessage; this.onstatus = onstatus; this.ondiagnostic=ondiagnostic; this.rtcFactory = rtcFactory;
    this.pc = null; this.channel = null; this.generation = 0; this.incoming = null; this.sending = Promise.resolve();
    this.iceErrors=[];this.iceServers=[];
  }
  static candidateCounts(sdp='') {
    const counts={host:0,srflx:0,relay:0,prflx:0};
    for(const match of sdp.matchAll(/^a=candidate:.*\btyp (host|srflx|relay|prflx)\b/gm))counts[match[1]]++;
    return counts;
  }
  diagnostic() {
    const pc=this.pc;
    // Share counts and error codes only, never SDP, IPs, credentials, or invitation tokens.
    return {connection:pc?.connectionState||'closed',ice:pc?.iceConnectionState||'new',
      gathering:pc?.iceGatheringState||'new',signaling:pc?.signalingState||'closed',
      localReady:!!pc?.localDescription,remoteReady:!!pc?.remoteDescription,
      local:TrenchPeer.candidateCounts(pc?.localDescription?.sdp),remote:TrenchPeer.candidateCounts(pc?.remoteDescription?.sdp),
      stunConfigured:this.iceServers.some(server=>[].concat(server.urls||[]).some(url=>/^stun:/.test(url))),
      turnConfigured:this.iceServers.some(server=>[].concat(server.urls||[]).some(url=>/^turns?:/.test(url))),
      errors:this.iceErrors.slice()};
  }
  reportDiagnostic(){this.ondiagnostic(this.diagnostic());}
  get connected() { return this.channel?.readyState === 'open'; }
  close() {
    const wasActive=!!this.pc||!!this.channel;
    this.generation++; this.channel?.close(); this.pc?.close();
    this.channel = null; this.pc = null; this.incoming = null;
    if(wasActive)this.onstatus('closed');
  }
  create(iceServers) {
    this.close();
    this.iceServers=iceServers;this.iceErrors=[];
    const pc = this.pc = this.rtcFactory({iceServers});
    pc.onconnectionstatechange = () => { if (this.pc === pc) {this.reportDiagnostic();this.onstatus(pc.connectionState);} };
    pc.oniceconnectionstatechange=()=>{if(this.pc===pc)this.reportDiagnostic();};
    pc.onicegatheringstatechange=()=>{if(this.pc===pc)this.reportDiagnostic();};
    pc.onsignalingstatechange=()=>{if(this.pc===pc)this.reportDiagnostic();};
    pc.onicecandidateerror=event=>{
      if(this.pc!==pc)return;
      const service=/^turns?:/.test(event.url||'')?'TURN':'STUN';
      if(!this.iceErrors.some(error=>error.service===service&&error.code===event.errorCode))this.iceErrors.push({service,code:event.errorCode});
      this.reportDiagnostic();
    };
    pc.ondatachannel = event => { if (this.pc === pc) this.attach(event.channel); };
    this.onstatus('connecting');
    return pc;
  }
  attach(channel) {
    if (this.channel && this.channel !== channel) { channel.close(); return; }
    this.channel = channel;
    channel.bufferedAmountLowThreshold = 64 * 1024;
    channel.onopen = () => { if (this.channel === channel) this.onstatus('open'); };
    channel.onclose = () => { if (this.channel === channel) this.onstatus('closed'); };
    channel.onerror = () => { if (this.channel === channel) this.onstatus('failed'); };
    channel.onmessage = event => {
      if (this.channel !== channel) return;
      try { this.receive(event.data); }
      catch (error) { this.incoming = null; this.onstatus('invalid-message', error.message); channel.close(); }
    };
  }
  receive(raw) {
    if (typeof raw !== 'string' || raw.length > 24000) throw new Error('Trame réseau invalide.');
    const frame = JSON.parse(raw);
    if (frame.t === 'begin') {
      if (this.incoming || !Number.isInteger(frame.size) || frame.size < 0 || frame.size > TrenchPeer.MAX_BYTES) throw new Error('Message trop volumineux.');
      this.incoming = {size: frame.size, text: ''};
    } else if (frame.t === 'part') {
      if (!this.incoming || typeof frame.text !== 'string') throw new Error('Fragment inattendu.');
      this.incoming.text += frame.text;
      if (this.incoming.text.length > this.incoming.size) throw new Error('Fragments trop volumineux.');
    } else if (frame.t === 'end') {
      const message = this.incoming; this.incoming = null;
      if (!message || message.text.length !== message.size) throw new Error('Message incomplet.');
      this.onmessage(JSON.parse(message.text));
    } else throw new Error('Trame inconnue.');
  }
  send(message) {
    const text = JSON.stringify(message), channel = this.channel, generation = this.generation;
    if (text.length > TrenchPeer.MAX_BYTES) return Promise.reject(new Error('Message trop volumineux.'));
    const send = async () => {
      const frame = async value => {
        if (!this.connected || this.channel !== channel || this.generation !== generation) throw new Error('Connexion interrompue.');
        if (channel.bufferedAmount > 256 * 1024) await new Promise((resolve, reject) => {
          const timer = setTimeout(() => finish(new Error('Délai d’envoi dépassé.')), 10000);
          const low = () => finish(), closed = () => finish(new Error('Connexion interrompue.'));
          function finish(error) { clearTimeout(timer); channel.removeEventListener('bufferedamountlow', low); channel.removeEventListener('close', closed); error ? reject(error) : resolve(); }
          channel.addEventListener('bufferedamountlow', low, {once:true}); channel.addEventListener('close', closed, {once:true});
        });
        if (this.generation !== generation || channel.readyState !== 'open') throw new Error('Connexion interrompue.');
        channel.send(JSON.stringify(value));
      };
      await frame({t:'begin', size:text.length});
      for (let offset = 0; offset < text.length; offset += 3000) await frame({t:'part', text:text.slice(offset, offset + 3000)});
      await frame({t:'end'});
    };
    const result = this.sending.catch(() => {}).then(send); this.sending = result; return result;
  }
  async gather(pc) {
    if (pc.iceGatheringState === 'complete') return;
    await new Promise((resolve, reject) => {
      const check = () => { if (pc.iceGatheringState === 'complete') finish(); };
      const timer = setTimeout(() => finish(new Error('Collecte réseau trop longue. Réessayez ou changez les serveurs ICE.')), 20000);
      function finish(error) { clearTimeout(timer); pc.removeEventListener('icegatheringstatechange', check); error ? reject(error) : resolve(); }
      pc.addEventListener('icegatheringstatechange', check); check();
    });
    if (pc !== this.pc) throw new Error('Invitation remplacée.');
  }
  static parseSignal(text, expected) {
    if (typeof text !== 'string' || text.length > 100000) throw new Error('Invitation trop volumineuse.');
    const signal = JSON.parse(text);
    if (signal.app !== 'trench-webrtc' || signal.version !== TrenchPeer.VERSION || signal.description?.type !== expected || typeof signal.description.sdp !== 'string' || !/^[a-f0-9]{32}$/.test(signal.session || '') || !/^[a-f0-9]{64}$/.test(signal.token || '')) throw new Error('Invitation incompatible ou invalide.');
    return signal;
  }
  static signal(description, identity) {
    return JSON.stringify({app:'trench-webrtc', version:TrenchPeer.VERSION, ...identity, description:{type:description.type, sdp:description.sdp}});
  }
  static async compactSignal(description, identity) {
    // Native deflate keeps the full SDP: no ICE candidate or security data is removed.
    if (typeof CompressionStream === 'undefined') return TrenchPeer.signal(description, identity);
    const packed=JSON.stringify([TrenchPeer.VERSION,description.type,identity.session,identity.token,description.sdp]);
    const stream=new Blob([packed]).stream().pipeThrough(new CompressionStream('deflate'));
    const bytes=new Uint8Array(await new Response(stream).arrayBuffer());
    let binary='';for(const byte of bytes)binary+=String.fromCharCode(byte);
    return 'TC1.'+btoa(binary).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  }
  static async readSignal(text, expected) {
    if(typeof text!=='string'||text.length>100000)throw new Error('Invitation trop volumineuse.');
    const trimmed=text.trim();
    if(!trimmed.startsWith('TC1.'))return TrenchPeer.parseSignal(trimmed,expected);
    if(typeof DecompressionStream==='undefined')throw new Error('Ce code compact nécessite un navigateur récent.');
    // Accept line breaks introduced by messaging apps, without altering legacy JSON.
    const code=trimmed.slice(4).replace(/\s/g,'');
    if(!/^[A-Za-z0-9_-]+$/.test(code)||code.length%4===1)throw new Error('Code compact invalide ou incomplet.');
    let packed;
    try{
      const binary=atob(code.replace(/-/g,'+').replace(/_/g,'/'));
      const bytes=Uint8Array.from(binary,char=>char.charCodeAt(0));
      const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
      const chunks=[];let size=0;
      try{
        for(;;){const {value,done}=await reader.read();if(done)break;size+=value.length;
          if(size>100000){await reader.cancel();throw new Error('Code trop volumineux.');}chunks.push(value);
        }
      }finally{reader.releaseLock();}
      const decoded=new Uint8Array(size);let offset=0;
      for(const chunk of chunks){decoded.set(chunk,offset);offset+=chunk.length;}
      packed=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(decoded));
    }catch(error){throw new Error('Code compact invalide, incomplet ou trop volumineux.');}
    if(!Array.isArray(packed)||packed.length!==5)throw new Error('Code compact incompatible.');
    const [version,type,session,token,sdp]=packed;
    return TrenchPeer.parseSignal(JSON.stringify({app:'trench-webrtc',version,session,token,description:{type,sdp}}),expected);
  }
  async offer(identity, iceServers = []) {
    const pc = this.create(iceServers); this.attach(pc.createDataChannel('trench-game', {ordered:true}));
    await pc.setLocalDescription(await pc.createOffer()); await this.gather(pc);this.reportDiagnostic();
    return TrenchPeer.compactSignal(pc.localDescription, identity);
  }
  async answer(signal, iceServers = []) {
    const pc = this.create(iceServers);
    await pc.setRemoteDescription(signal.description); await pc.setLocalDescription(await pc.createAnswer()); await this.gather(pc);this.reportDiagnostic();
    return TrenchPeer.compactSignal(pc.localDescription, {session:signal.session, token:signal.token});
  }
  async accept(signal) {
    if (!this.pc || this.pc.signalingState !== 'have-local-offer') throw new Error('Créez une invitation avant de coller la réponse.');
    await this.pc.setRemoteDescription(signal.description);this.reportDiagnostic();
  }
}
if (typeof module !== 'undefined') module.exports = {TrenchPeer};
