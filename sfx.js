'use strict';
// ===== Bruitages synthétisés (Web Audio, aucun fichier audio) =====
// SFX.step / gun / flesh / clang / whoosh / spell / ooa / boom ; bouton 🔊 dans l'en-tête pour couper le son.

const SFX = (() => {
  let analyser = null, ctx = null, master = null, noiseBuf = null, muted = false, lastSpell = 0;
  try { muted = localStorage.getItem('tc_mute') === '1'; } catch(e) {}

  const ensure = () => {
    if(muted) return null;
    if(!ctx){
      const AC = window.AudioContext || window.webkitAudioContext; if(!AC) return null;
      ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.55; master.connect(ctx.destination); analyser = ctx.createAnalyser(); analyser.fftSize = 512; master.connect(analyser);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate*1.5, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0); for(let i = 0; i < d.length; i++) d[i] = Math.random()*2 - 1;
    }
    if(ctx.state === 'suspended') ctx.resume();
    return ctx;
  };
  const noise = (t0, dur) => { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.start(t0, Math.random()); s.stop(t0 + dur + 0.05); return s; };
  // enveloppe : attaque courte puis décroissance exponentielle
  const env = (g, t0, peak, att, dur) => { g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(peak, t0 + att); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur); };
  const filt = (type, f, q = 1) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  const osc = (type, f, t0, dur) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t0); o.start(t0); o.stop(t0 + dur + 0.05); return o; };
  const chain = (...n) => { for(let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); return n[n.length - 1]; };
  const out = n => n.connect(master);
  // saturation : rend les graves râpeux et « inhumains »
  const shaper = amt => { const w = ctx.createWaveShaper(), c = new Float32Array(256); for(let i = 0; i < 256; i++){ const x = i / 128 - 1; c[i] = Math.tanh(x * amt); } w.curve = c; return w; };
  // modulation d'amplitude rapide (trémolo râpeux) appliquée à un gain
  const grit = (g, f, depth, t0, dur) => { const l = ctx.createOscillator(); l.frequency.value = f; const lg = ctx.createGain(); lg.gain.value = depth; l.connect(lg); lg.connect(g.gain); l.start(t0); l.stop(t0 + dur + 0.05); };

  const sounds = {
    // pas : deux appuis sourds et graveleux
    step(){
      const t = ctx.currentTime;
      [0, 0.17].forEach((dt, i) => {
        const t0 = t + dt, g = ctx.createGain(); env(g, t0, 0.5, 0.004, 0.11);
        out(chain(noise(t0, 0.12), filt('lowpass', 500 + Math.random()*250, 0.8), g));
        const o = osc('sine', 95 - i*10, t0, 0.1), g2 = ctx.createGain(); env(g2, t0, 0.5, 0.004, 0.09); o.frequency.exponentialRampToValueAtTime(45, t0 + 0.09); out(chain(o, g2));
      });
    },
    // pas démoniaques : sabots / griffes qui claquent de façon irrégulière, avec un traînement visqueux
    stepD(){
      const t = ctx.currentTime;
      [[0, 1], [0.13 + Math.random() * 0.05, 0.8], [0.3 + Math.random() * 0.06, 0.6]].forEach(([dt, v], i) => {
        const t0 = t + dt, g = ctx.createGain(); env(g, t0, 0.55 * v, 0.002, 0.07);
        out(chain(noise(t0, 0.08), filt('bandpass', 2300 + Math.random() * 900, 7), g));                                          // claquement sec de griffe sur la pierre
        const o = osc('triangle', 70 + Math.random() * 15, t0, 0.12), g2 = ctx.createGain(); env(g2, t0, 0.5 * v, 0.003, 0.1); o.frequency.exponentialRampToValueAtTime(38, t0 + 0.1); out(chain(o, g2));   // poids du sabot
      });
      const t1 = t + 0.05, gs = ctx.createGain(); env(gs, t1, 0.28, 0.08, 0.4);
      const fs = filt('bandpass', 700, 2.5); fs.frequency.exponentialRampToValueAtTime(260, t1 + 0.38); out(chain(noise(t1, 0.4), fs, gs));   // traînement humide
    },
    // coup de feu : claquement + grondement
    gun(){
      const t = ctx.currentTime, g = ctx.createGain(); env(g, t, 1, 0.002, 0.42);
      out(chain(noise(t, 0.45), filt('bandpass', 1900, 0.5), g));
      const g1 = ctx.createGain(); env(g1, t, 0.8, 0.002, 0.7); out(chain(noise(t, 0.7), filt('lowpass', 420), g1));
      const o = osc('sine', 140, t, 0.35), g2 = ctx.createGain(); env(g2, t, 0.9, 0.003, 0.3); o.frequency.exponentialRampToValueAtTime(38, t + 0.3); out(chain(o, g2));
      // écho lointain
      const g3 = ctx.createGain(); env(g3, t + 0.16, 0.18, 0.01, 0.5); out(chain(noise(t + 0.16, 0.5), filt('lowpass', 700), g3));
    },
    // lame dans la chair : frottement humide + choc sourd
    flesh(){
      const t = ctx.currentTime, g = ctx.createGain(); env(g, t, 0.8, 0.01, 0.28);
      const f = filt('bandpass', 2200, 1.2); f.frequency.exponentialRampToValueAtTime(380, t + 0.25);
      out(chain(noise(t, 0.3), f, g));
      const o = osc('triangle', 130, t + 0.02, 0.2), g2 = ctx.createGain(); env(g2, t + 0.02, 0.7, 0.005, 0.2); o.frequency.exponentialRampToValueAtTime(55, t + 0.2); out(chain(o, g2));
      const g3 = ctx.createGain(); env(g3, t + 0.05, 0.35, 0.01, 0.16); out(chain(noise(t + 0.05, 0.2), filt('highpass', 3500), g3));   // jaillissement
    },
    // chair démoniaque déchirée : déchirement visqueux, craquement d'os et grondement dissonant
    fleshD(){
      const t = ctx.currentTime, g = ctx.createGain(); env(g, t, 0.85, 0.02, 0.4);
      const f = filt('bandpass', 1500, 2.5); f.frequency.exponentialRampToValueAtTime(240, t + 0.38); grit(g, 38, 0.4, t, 0.4);
      out(chain(noise(t, 0.42), f, g));                                                                                           // déchirement haché
      const gr = ctx.createGain(); env(gr, t + 0.03, 0.5, 0.06, 0.55);
      [58, 61.7, 87].forEach(fr => { const o = osc('sawtooth', fr, t + 0.03, 0.55); o.frequency.exponentialRampToValueAtTime(fr * 0.7, t + 0.55); o.connect(gr); });
      grit(gr, 24, 0.35, t + 0.03, 0.55); const tame = ctx.createGain(); tame.gain.value = 0.35; out(chain(gr, shaper(4), filt('lowpass', 520), tame));                                      // grondement dissonant saturé
      const gb = ctx.createGain(); env(gb, t + 0.08, 0.4, 0.004, 0.07); out(chain(noise(t + 0.08, 0.1), filt('highpass', 3000), gb));   // os
      const gs = ctx.createGain(); env(gs, t + 0.1, 0.25, 0.01, 0.3); const fh = filt('bandpass', 5200, 4); fh.frequency.exponentialRampToValueAtTime(900, t + 0.35); out(chain(noise(t + 0.1, 0.3), fh, gs));   // sifflement acide
    },
    // épée contre épée : choc métallique
    clang(){
      const t = ctx.currentTime;
      [[1210, 0.5], [1865, 0.4], [2790, 0.3], [3720, 0.22], [5200, 0.12]].forEach(([f, v], i) => {
        const o = osc(i % 2 ? 'sine' : 'square', f*(1 + (Math.random() - .5)*0.01), t, 0.5), g = ctx.createGain(); env(g, t, v*0.4, 0.001, 0.35 + (4 - i)*0.05); out(chain(o, filt('bandpass', f, 8), g));
      });
      const g = ctx.createGain(); env(g, t, 0.6, 0.001, 0.05); out(chain(noise(t, 0.06), filt('highpass', 4000), g));
    },
    // lame dans le vent
    whoosh(){
      const t = ctx.currentTime, g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.6, t + 0.1); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
      const f = filt('bandpass', 500, 1.5); f.frequency.exponentialRampToValueAtTime(2600, t + 0.14); f.frequency.exponentialRampToValueAtTime(700, t + 0.34);
      out(chain(noise(t, 0.35), f, g));
    },
    // incantation : voix de gorge mystique, tremolo et brillance qui monte
    spell(){
      const t = ctx.currentTime, dur = 1.25, mg = ctx.createGain(); env(mg, t, 0.5, 0.25, dur);
      const lp = filt('lowpass', 500, 4); lp.frequency.exponentialRampToValueAtTime(2400, t + dur*0.7);
      [[196, 'sawtooth'], [293.7, 'triangle'], [392.6, 'sine'], [98, 'sine']].forEach(([f, type], i) => {
        const o = osc(type, f, t, dur); o.frequency.linearRampToValueAtTime(f*(i === 3 ? 1 : 1.12), t + dur);
        const v = ctx.createOscillator(); v.frequency.value = 5.5 + i; const vg = ctx.createGain(); vg.gain.value = f*0.012; v.connect(vg); vg.connect(o.frequency); v.start(t); v.stop(t + dur + 0.05);
        const g = ctx.createGain(); g.gain.value = i === 3 ? 0.55 : 0.28; o.connect(g); g.connect(lp);
      });
      const sh = ctx.createGain(); env(sh, t + 0.35, 0.18, 0.4, dur - 0.2); out(chain(noise(t + 0.35, dur), filt('bandpass', 5200, 3), sh));
      out(chain(lp, mg));
    },
    // hors de combat : impact lourd, craquement et plainte qui s'éteint
    ooa(){
      const t = ctx.currentTime;
      const o = osc('sine', 85, t, 0.7), g = ctx.createGain(); env(g, t, 1, 0.004, 0.7); o.frequency.exponentialRampToValueAtTime(28, t + 0.6); out(chain(o, g));
      const g1 = ctx.createGain(); env(g1, t, 0.9, 0.003, 0.35); out(chain(noise(t, 0.4), filt('lowpass', 900), g1));
      const g2 = ctx.createGain(); env(g2, t + 0.04, 0.5, 0.004, 0.09); out(chain(noise(t + 0.04, 0.1), filt('highpass', 2500), g2));   // os
      const w = osc('sawtooth', 340, t + 0.1, 0.9), g3 = ctx.createGain(); env(g3, t + 0.1, 0.32, 0.05, 0.9); w.frequency.exponentialRampToValueAtTime(70, t + 0.95);
      const lp = filt('lowpass', 1100, 2); lp.frequency.exponentialRampToValueAtTime(200, t + 0.95); out(chain(w, lp, g3));
    },
    // mort démoniaque : cri à plusieurs voix désaccordées qui se brise, souffle inversé et chute abyssale
    ooaD(){
      const t = ctx.currentTime, dur = 1.3, mg = ctx.createGain(); env(mg, t, 0.85, 0.03, dur);
      const voices = ctx.createGain();
      [[150, 1], [158.5, 0.9], [224, 0.7], [91, 0.9]].forEach(([f, v], i) => {
        const o = osc(i % 2 ? 'sawtooth' : 'square', f * 1.6, t, dur); o.frequency.exponentialRampToValueAtTime(f * 0.45, t + dur * 0.95);   // chute de hauteur inhumaine
        const vib = ctx.createOscillator(); vib.frequency.value = 9 + i * 3.1; const vg = ctx.createGain(); vg.gain.value = f * 0.06; vib.connect(vg); vg.connect(o.frequency); vib.start(t); vib.stop(t + dur + 0.05);
        const g = ctx.createGain(); g.gain.value = 0.2 * v; o.connect(g); g.connect(voices);
      });
      grit(voices, 31, 0.5, t, dur);
      const fm = filt('bandpass', 900, 4); fm.frequency.exponentialRampToValueAtTime(260, t + dur); out(chain(voices, shaper(5), fm, mg));
      const gr = ctx.createGain(); gr.gain.setValueAtTime(0.0001, t); gr.gain.exponentialRampToValueAtTime(0.5, t + 0.28); gr.gain.exponentialRampToValueAtTime(0.0001, t + 0.31);
      const fr = filt('bandpass', 1400, 1.5); out(chain(noise(t, 0.35), fr, gr));                                                  // souffle « à l'envers » qui enfle puis se coupe
      const dr = osc('sine', 62, t + 0.3, 0.9), gd = ctx.createGain(); env(gd, t + 0.3, 1, 0.01, 0.9); dr.frequency.exponentialRampToValueAtTime(20, t + 1.1); out(chain(dr, gd));   // chute abyssale
      const g2 = ctx.createGain(); env(g2, t + 0.3, 0.45, 0.004, 0.25); out(chain(noise(t + 0.3, 0.3), filt('lowpass', 700), g2));
    },
    // cloche grave (début de tour) : partiels inharmoniques à longue résonance, frappe sourde
    bell(){
      const t = ctx.currentTime, f0 = 98;
      [[1, 1, 4.2], [2.0, 0.55, 3.4], [2.76, 0.45, 2.6], [4.07, 0.3, 1.8], [5.4, 0.2, 1.3], [6.8, 0.12, 0.9]].forEach(([r, v, d]) => {
        const o = osc('sine', f0*r*(1 + (Math.random() - .5)*0.002), t, d), g = ctx.createGain(); env(g, t, v*0.55, 0.004, d); out(chain(o, g));
      });
      const hum = osc('sine', f0/2, t, 3.2), gh = ctx.createGain(); env(gh, t, 0.3, 0.05, 3.2); out(chain(hum, gh));   // fondamentale grave
      const g = ctx.createGain(); env(g, t, 0.5, 0.002, 0.12); out(chain(noise(t, 0.15), filt('bandpass', 700, 1.2), g));   // frappe du battant
    },
    // fin de partie : deux coups de cloche descendants et un accord mineur qui s'éteint
    end(){
      const t = ctx.currentTime;
      [[110, 0], [82.4, 0.9]].forEach(([f, dt]) => {
        [[1, 1, 2.4], [2.0, 0.5, 1.8], [2.76, 0.35, 1.3], [4.07, 0.2, 0.9]].forEach(([r, v, d]) => { const o = osc('sine', f*r, t + dt, d), g = ctx.createGain(); env(g, t + dt, v*0.45, 0.004, d); out(chain(o, g)); });
        const g = ctx.createGain(); env(g, t + dt, 0.4, 0.002, 0.1); out(chain(noise(t + dt, 0.12), filt('bandpass', 700, 1.2), g));
      });
      [[220, 'triangle'], [261.6, 'triangle'], [329.6, 'sine']].forEach(([f, type]) => { const o = osc(type, f, t + 1.5, 2.6), g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t + 1.5); g.gain.linearRampToValueAtTime(0.09, t + 2.0); g.gain.exponentialRampToValueAtTime(0.0001, t + 4.1); out(chain(o, filt('lowpass', 900), g)); });
    },
    // explosion (tirs Blast)
    boom(){
      const t = ctx.currentTime, g = ctx.createGain(); env(g, t, 1, 0.004, 1.0);
      const f = filt('lowpass', 1800); f.frequency.exponentialRampToValueAtTime(120, t + 0.9); out(chain(noise(t, 1.0), f, g));
      const o = osc('sine', 100, t, 0.8), g2 = ctx.createGain(); env(g2, t, 1, 0.004, 0.8); o.frequency.exponentialRampToValueAtTime(30, t + 0.7); out(chain(o, g2));
    },
  };

  // ---- Fond sonore : guerre lointaine (grondement continu, canons et fusillades étouffés) ----
  let amb = null;
  const ambBoom = () => { const t = ctx.currentTime + 0.05, v = 0.10 + Math.random()*0.16;
    const g = ctx.createGain(); env(g, t, v, 0.04, 1.8 + Math.random()); out2(chain(noise(t, 2.2), filt('lowpass', 160 + Math.random()*120), g));
    const o = osc('sine', 62 + Math.random()*20, t, 1.4), go = ctx.createGain(); env(go, t, v*1.2, 0.03, 1.2); o.frequency.exponentialRampToValueAtTime(30, t + 1.1); out2(chain(o, go)); };
  const ambCrackle = () => { const n = 3 + Math.floor(Math.random()*10); let t = ctx.currentTime + 0.05;
    for(let i = 0; i < n; i++){ t += 0.05 + Math.random()*0.22; const g = ctx.createGain(); env(g, t, 0.015 + Math.random()*0.03, 0.002, 0.18); out2(chain(noise(t, 0.2), filt('bandpass', 900 + Math.random()*500, 0.7), filt('lowpass', 1600), g)); } };
  let ambOut = null; const out2 = n => n.connect(ambOut);
  const ambTick = () => { if(!amb || muted) return; try { if(Math.random() < .45) ambBoom(); if(Math.random() < .75) ambCrackle(); } catch(e) {} amb.timer = setTimeout(ambTick, 1800 + Math.random()*5200); };
  const ambient = (on, now) => {
    if(!on){ if(amb){ clearTimeout(amb.timer); const fade = now ? 0 : 1.5; try { amb.gain.gain.cancelScheduledValues(ctx.currentTime); amb.gain.gain.setValueAtTime(amb.gain.gain.value, ctx.currentTime); amb.gain.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + Math.max(0.02, fade)); amb.srcs.forEach(s => s.stop(ctx.currentTime + Math.max(0.03, fade) + 0.05)); } catch(e) {} amb = null; } return; }
    if(amb || muted || !ensure()) return;
    ambOut = ctx.createGain(); ambOut.gain.setValueAtTime(0.0001, ctx.currentTime); ambOut.gain.linearRampToValueAtTime(0.55, ctx.currentTime + 4); ambOut.connect(master);
    const srcs = [], mk = (f, q, v, type) => { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.start(0, Math.random()); const fl = filt(type, f, q), g = ctx.createGain(); g.gain.value = v; s.connect(fl); fl.connect(g); g.connect(ambOut); srcs.push(s); return g; };
    const rum = mk(90, 0.7, 0.45, 'lowpass');     // grondement lointain
    mk(380, 0.5, 0.035, 'bandpass');               // souffle
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.09; const lg = ctx.createGain(); lg.gain.value = 0.18; lfo.connect(lg); lg.connect(rum.gain); lfo.start(); srcs.push(lfo);
    amb = {gain:ambOut, srcs, timer:setTimeout(ambTick, 1500)};
  };
  const play = name => { try { if(!ensure()) return; sounds[name](); } catch(e) { if(name !== '__noop') console.warn('SFX', name, e); } };
  const api = {
    play,
    step: d => play(d ? 'stepD' : 'step'), end: () => play('end'), bell: () => play('bell'), gun: () => play('gun'), flesh: d => play(d ? 'fleshD' : 'flesh'), clang: () => play('clang'), whoosh: () => play('whoosh'), ooa: d => play(d ? 'ooaD' : 'ooa'), boom: () => play('boom'),
    spell(){ const n = Date.now(); if(n - lastSpell < 700) return; lastSpell = n; play('spell'); },   // une seule incantation même si plusieurs fonctions s'enchaînent
    ambient,
    level(){ if(!analyser) return 0; const d = new Float32Array(analyser.fftSize); analyser.getFloatTimeDomainData(d); return Math.sqrt(d.reduce((a, v) => a + v*v, 0)/d.length); },
    get muted(){ return muted; },
    toggle(){ muted = !muted; try { localStorage.setItem('tc_mute', muted ? '1' : '0'); } catch(e) {} const b = document.getElementById('sfxbtn'); if(b) b.textContent = muted ? '🔇' : '🔊'; if(master) master.gain.cancelScheduledValues(0), master.gain.setValueAtTime(muted ? 0 : 0.55, ctx.currentTime);   // coupure franche : plus aucun son, queues comprises
    if(muted) ambient(false, true); else { play('clang'); if(typeof G !== 'undefined' && G && G.phase && G.phase !== 'over') ambient(true); } return muted; },
  };
  return api;
})();

// Bouton son dans l'en-tête
window.addEventListener('DOMContentLoaded', () => {
  const h = document.querySelector('header'); if(!h) return;
  const b = document.createElement('button'); b.id = 'sfxbtn'; b.title = 'Activer / couper les bruitages'; b.textContent = SFX.muted ? '🔇' : '🔊'; b.onclick = () => SFX.toggle();
  const fast = document.getElementById('fast'); (fast && fast.parentElement ? fast.parentElement : h).before(b);
});
// Le navigateur exige un geste de l'utilisateur avant de lancer l'audio
['pointerdown', 'keydown'].forEach(ev => window.addEventListener(ev, () => SFX.play('__noop'), {once:true, capture:true}));

// Capacités spéciales : on enveloppe les fonctions d'actions (elles sont déclarées dans d'autres scripts, chargés avant celui-ci)
['specialRoll', 'runManual', 'castSpell', 'doGaze', 'doVengeful', 'doPortal', 'applyGod', 'applyPuppet', 'applySacrament', 'pilRun', 'exRun'].forEach(name => {
  const f = window[name]; if(typeof f !== 'function') return;
  window[name] = function(...a){ SFX.spell(); return f.apply(this, a); };
});
