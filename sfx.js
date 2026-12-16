'use strict';
// ===== Bruitages synthétisés (Web Audio, aucun fichier audio) =====
// SFX.step / gun / flesh / clang / whoosh / spell / ooa / boom ; bouton 🔊 dans l'en-tête pour couper le son.

const SFX = (() => {
  let analyser = null, ctx = null, master = null, noiseBuf = null, muted = false, lastSpell = 0;
  try { muted = localStorage.getItem('tc_mute') === '1'; } catch(e) {}

  const ensure = () => {
    if(muted || document.hidden) return null;   // aucun son quand l'onglet est masqué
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
      [[0, 1], [0.13 + Math.random() * 0.05, 0.85], [0.3 + Math.random() * 0.06, 0.7]].forEach(([dt, v]) => {
        const t0 = t + dt, g = ctx.createGain(); env(g, t0, 1.0 * v, 0.002, 0.09);
        out(chain(noise(t0, 0.1), filt('bandpass', 1500 + Math.random() * 700, 1.6), g));                                         // claquement sec de griffe sur la pierre
        const g1 = ctx.createGain(); env(g1, t0, 0.9 * v, 0.003, 0.12); out(chain(noise(t0, 0.14), filt('lowpass', 650), g1));     // corps du pas
        const o = osc('triangle', 95 + Math.random() * 20, t0, 0.14), g2 = ctx.createGain(); env(g2, t0, 0.9 * v, 0.003, 0.12); o.frequency.exponentialRampToValueAtTime(42, t0 + 0.11); out(chain(o, g2));   // poids du sabot
      });
      const t1 = t + 0.05, gs = ctx.createGain(); env(gs, t1, 0.5, 0.06, 0.4);
      const fs = filt('bandpass', 800, 1.8); fs.frequency.exponentialRampToValueAtTime(280, t1 + 0.38); out(chain(noise(t1, 0.4), fs, gs));   // traînement humide
    },
    // tir Black Grail : crépitement acide, sifflement et petites décharges rapides, une par projectile de la salve
    gunG(){
      const t = ctx.currentTime, g = ctx.createGain(); env(g, t, 0.9, 0.003, 0.5);
      const f = filt('bandpass', 3200, 1.5); f.frequency.exponentialRampToValueAtTime(700, t + 0.5); out(chain(noise(t, 0.55), f, g));      // jet acide qui siffle
      for(let i = 0; i < 2; i++){ const t0 = t + i * 0.045 + Math.random() * 0.02, gz = ctx.createGain(); env(gz, t0, 0.55, 0.001, 0.07); out(chain(noise(t0, 0.08), filt('bandpass', 2400 + Math.random() * 2600, 3), gz));   // grésillement
        const o = osc('sawtooth', 700 + Math.random() * 500, t0, 0.07), g2 = ctx.createGain(); env(g2, t0, 0.18, 0.001, 0.06); o.frequency.exponentialRampToValueAtTime(180, t0 + 0.06); out(chain(o, g2)); }
      const gb = ctx.createGain(); env(gb, t, 0.9, 0.004, 0.35); out(chain(noise(t, 0.4), filt('lowpass', 500), gb));                          // détonation sourde
      const od = osc('sine', 120, t, 0.3), gd = ctx.createGain(); env(gd, t, 0.8, 0.004, 0.3); od.frequency.exponentialRampToValueAtTime(40, t + 0.28); out(chain(od, gd));
    },
    // tir démoniaque : souffle infernal grave, cri qui plonge et grondement saturé
    gunD(){
      const t = ctx.currentTime, g = ctx.createGain(); env(g, t, 1, 0.004, 0.7);
      const f = filt('lowpass', 1700); f.frequency.exponentialRampToValueAtTime(200, t + 0.65); out(chain(noise(t, 0.75), f, g));
      const v = ctx.createGain(); env(v, t, 0.9, 0.01, 0.75);
      [[420, 'sawtooth'], [447, 'square'], [210, 'sawtooth']].forEach(([fr, ty]) => { const o = osc(ty, fr, t, 0.75); o.frequency.exponentialRampToValueAtTime(fr * 0.18, t + 0.7); const gg = ctx.createGain(); gg.gain.value = 0.22; o.connect(gg); gg.connect(v); });
      grit(v, 33, 0.4, t, 0.75); const tame = ctx.createGain(); tame.gain.value = 0.5; out(chain(v, shaper(4), filt('lowpass', 1800), tame));
      const od = osc('sine', 95, t, 0.5), gd = ctx.createGain(); env(gd, t, 1, 0.004, 0.5); od.frequency.exponentialRampToValueAtTime(28, t + 0.45); out(chain(od, gd));
      const gc = ctx.createGain(); env(gc, t + 0.02, 0.5, 0.002, 0.08); out(chain(noise(t + 0.02, 0.1), filt('highpass', 3000), gc));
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
    // dés qui roulent : une volée de petits claquements secs qui s'espacent
    dice(){
      const t = ctx.currentTime;
      [0, 0.09, 0.19, 0.32, 0.48, 0.68].forEach((dt, k) => {
        const g = ctx.createGain(); env(g, t + dt, 0.3 * (1 - k * 0.13), 0.004, 0.09);
        out(chain(noise(t + dt, 0.1), filt('lowpass', 520 + Math.random() * 160, 0.7), g));   // choc amorti, sans claquement
        const o = osc('sine', 110 + Math.random() * 40, t + dt, 0.08), go = ctx.createGain(); env(go, t + dt, 0.22, 0.004, 0.08); o.frequency.exponentialRampToValueAtTime(70, t + dt + 0.08); out(chain(o, go));   // « poum » sourd du tapis
      });
    },
    // socle reposé sur la table : « toc » creux du bois, clic sec de la pierre, succion sourde de la boue
    baseWood(){ const t = ctx.currentTime, g = ctx.createGain(); env(g, t, 0.55, 0.002, 0.07); out(chain(noise(t, 0.08), filt('bandpass', 1100 + Math.random()*200, 3), g));
      const o = osc('triangle', 380 + Math.random()*40, t, 0.09), g2 = ctx.createGain(); env(g2, t, 0.35, 0.002, 0.08); o.frequency.exponentialRampToValueAtTime(260, t + 0.08); out(chain(o, g2)); },
    baseStone(){ const t = ctx.currentTime, g = ctx.createGain(); env(g, t, 0.5, 0.001, 0.04); out(chain(noise(t, 0.05), filt('bandpass', 2800 + Math.random()*500, 2.2), g));
      const o = osc('sine', 900 + Math.random()*120, t, 0.05), g2 = ctx.createGain(); env(g2, t, 0.18, 0.001, 0.04); out(chain(o, g2));
      const g3 = ctx.createGain(); env(g3, t + 0.03, 0.12, 0.001, 0.03); out(chain(noise(t + 0.03, 0.04), filt('highpass', 3500), g3)); },   // gravier qui crisse
    baseMud(){ const t = ctx.currentTime, g = ctx.createGain(); env(g, t, 0.6, 0.004, 0.12); out(chain(noise(t, 0.13), filt('lowpass', 380, 0.9), g));
      const o = osc('sine', 85, t, 0.12), g2 = ctx.createGain(); env(g2, t, 0.45, 0.004, 0.1); o.frequency.exponentialRampToValueAtTime(48, t + 0.1); out(chain(o, g2));
      const f = filt('bandpass', 700, 2.5); f.frequency.exponentialRampToValueAtTime(260, t + 0.16); const g3 = ctx.createGain(); env(g3, t + 0.02, 0.22, 0.02, 0.17); out(chain(noise(t + 0.02, 0.18), f, g3)); },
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

  // ---- Fusils à pompe et variantes : détonation réaliste (transitoire très sec, corps grave qui plonge, réverbération de la salle par convolution, rechargement à pompe) ----
  let reverb = null;
  const getReverb = () => {   // réponse impulsionnelle synthétique : bruit stéréo qui s'éteint, plus sombre avec le temps
    if(reverb) return reverb; const len = Math.floor(ctx.sampleRate * 1.8), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for(let c = 0; c < 2; c++){ const d = ir.getChannelData(c); let lp = 0; for(let i = 0; i < len; i++){ const t = i / ctx.sampleRate, k = Math.min(1, 0.9 - t * 0.45 + 0.1); lp += (Math.random() * 2 - 1 - lp) * Math.max(0.08, k * 0.6); d[i] = lp * Math.exp(-t * 3.4) * (i < 80 ? i / 80 : 1); } }
    reverb = ctx.createConvolver(); reverb.buffer = ir; const rg = ctx.createGain(); rg.gain.value = 0.9; reverb.connect(rg); rg.connect(master); return reverb;
  };
  const clipper = amt => { const w = ctx.createWaveShaper(), c = new Float32Array(512); for(let i = 0; i < 512; i++){ const x = i / 256 - 1; c[i] = Math.tanh(x * amt) / Math.tanh(amt); } w.curve = c; w.oversample = '2x'; return w; };
  const shotgunCore = (t, o) => {
    const bus = ctx.createGain(), comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 6; comp.ratio.value = 8; comp.attack.value = 0.001; comp.release.value = 0.16;
    const send = ctx.createGain(); send.gain.value = o.rev; const mk = ctx.createGain(); mk.gain.value = 2.6; bus.connect(comp); comp.connect(mk); mk.connect(master); mk.connect(send); send.connect(getReverb());   // gain de compensation après le compresseur
    const to = n => n.connect(bus), L = o.len, jit = () => 1 + (Math.random() - 0.5) * 0.06;
    // 1) transitoire : claquement ultra bref, large bande, saturé
    const gc = ctx.createGain(); env(gc, t, 1.0, 0.0004, 0.045); to(chain(noise(t, 0.06), filt('highpass', 700), clipper(3), gc));
    const gc2 = ctx.createGain(); env(gc2, t, 0.8, 0.0005, 0.03); to(chain(noise(t, 0.04), filt('bandpass', 3200 * jit(), 0.7), gc2));
    // 2) aboiement médium : gueule du canon
    const gb = ctx.createGain(); env(gb, t, 1.0, 0.001, 0.14 * L); const fb = filt('bandpass', 900 * jit(), 0.8); fb.frequency.exponentialRampToValueAtTime(260, t + 0.14 * L); to(chain(noise(t, 0.2 * L), fb, gb));
    // 3) corps de la détonation : bruit qui s'assombrit rapidement
    const gk = ctx.createGain(); env(gk, t, 1.0, 0.0015, 0.34 * L); const fk = filt('lowpass', o.lp * 1.6); fk.frequency.exponentialRampToValueAtTime(Math.max(120, o.lp * 0.12), t + 0.3 * L); to(chain(noise(t, 0.4 * L), fk, gk));
    // 4) coup de poing grave : sinus qui plonge + harmonique triangle
    const th = osc('sine', o.f0 * 1.9, t, 0.4 * L), gt = ctx.createGain(); env(gt, t, o.thump, 0.002, 0.22 * L); th.frequency.exponentialRampToValueAtTime(o.f0 * 0.36, t + 0.2 * L); to(chain(th, gt));
    const t2 = osc('triangle', o.f0 * 3.2, t, 0.15), g2 = ctx.createGain(); env(g2, t, o.thump * 0.5, 0.002, 0.08); t2.frequency.exponentialRampToValueAtTime(o.f0 * 0.8, t + 0.1); to(chain(t2, g2));
    // 5) échos de la pièce (rebonds proches) puis longue queue grâce à la réverbération
    [[0.085, 0.28], [0.19, 0.16]].forEach(([dt, v]) => { const ge = ctx.createGain(); env(ge, t + dt, v * L, 0.004, 0.2 * L); to(chain(noise(t + dt, 0.25 * L), filt('lowpass', o.lp * 0.6), ge)); });
    if(o.hiss){ const gh = ctx.createGain(); env(gh, t + 0.04, 0.2, 0.04, 0.55); to(chain(noise(t + 0.04, 0.6), filt('highpass', 2800), gh)); }   // nuage de poudre
    // 6) pompe : coulisse (frottement), claquement métallique, douille qui tinte
    if(o.pump){
      const tp = t + 0.5, gf = ctx.createGain(); env(gf, tp, 0.3, 0.02, 0.16); to(chain(noise(tp, 0.2), filt('bandpass', 1400, 1.2), gf));
      [[tp + 0.1, 1], [tp + 0.21, 1.25]].forEach(([tc, v]) => { const gk2 = ctx.createGain(); env(gk2, tc, 0.5, 0.0008, 0.05); to(chain(noise(tc, 0.06), filt('bandpass', 2300 * v, 3), gk2));
        [[1750, 0.2], [2900, 0.13], [4300, 0.08]].forEach(([f, vv]) => { const r = osc('sine', f * v * jit(), tc, 0.09), gr = ctx.createGain(); env(gr, tc, vv, 0.0007, 0.08); to(chain(r, gr)); }); });
      const te = tp + 0.15; [[0, 1], [0.11, 0.5], [0.19, 0.25]].forEach(([dt, v]) => { const r = osc('sine', 4400 + Math.random() * 500, te + dt, 0.08), gr = ctx.createGain(); env(gr, te + dt, 0.12 * v, 0.0005, 0.06); to(chain(r, gr)); });   // douille qui rebondit
    }
  };
  const SHOTGUNS = {pump:{len:1, lp:2600, f0:115, thump:1.0, rev:0.55, pump:true}, hpump:{len:1.3, lp:2100, f0:88, thump:1.2, rev:0.65, pump:true}, auto:{len:0.85, lp:2800, f0:125, thump:0.9, rev:0.5},
    blunder:{len:1.6, lp:1700, f0:80, thump:1.2, rev:0.7, hiss:true}, punt:{len:2.2, lp:1300, f0:58, thump:1.5, rev:0.8, hiss:true}};
  Object.keys(SHOTGUNS).forEach(k => { sounds['sg_' + k] = () => shotgunCore(ctx.currentTime, SHOTGUNS[k]); });

  // ---- Fond sonore : guerre lointaine (grondement continu, canons et fusillades étouffés) ----
  let amb = null;
  const ambBoom = () => { const t = ctx.currentTime + 0.05, v = 0.10 + Math.random()*0.16;
    if(samples.distant){ const s = samples.distant, p = playSample(s, ambOut, 0.05); p.g.gain.value = s.gain * v * 2.5; return; }   // explosion lointaine enregistrée
    const g = ctx.createGain(); env(g, t, v, 0.04, 1.8 + Math.random()); out2(chain(noise(t, 2.2), filt('lowpass', 160 + Math.random()*120), g));
    const o = osc('sine', 62 + Math.random()*20, t, 1.4), go = ctx.createGain(); env(go, t, v*1.2, 0.03, 1.2); o.frequency.exponentialRampToValueAtTime(30, t + 1.1); out2(chain(o, go)); };
  const ambCrackle = () => { const n = 3 + Math.floor(Math.random()*10); let t = ctx.currentTime + 0.05;
    for(let i = 0; i < n; i++){ t += 0.05 + Math.random()*0.22; const g = ctx.createGain(); env(g, t, 0.015 + Math.random()*0.03, 0.002, 0.18); out2(chain(noise(t, 0.2), filt('bandpass', 900 + Math.random()*500, 0.7), filt('lowpass', 1600), g)); } };
  let ambOut = null; const out2 = n => n.connect(ambOut);
  const ambTick = () => { if(!amb || muted || document.hidden){ if(amb) amb.timer = setTimeout(ambTick, 2500); return; } try { if(Math.random() < .45) ambBoom(); if(Math.random() < .75) ambCrackle(); } catch(e) {} amb.timer = setTimeout(ambTick, 1800 + Math.random()*5200); };
  const ambient = (on, now) => {
    if(!on){ musicStop(now); weatherSound('none'); if(amb){ clearTimeout(amb.timer); const fade = now ? 0 : 1.5; try { amb.gain.gain.cancelScheduledValues(ctx.currentTime); amb.gain.gain.setValueAtTime(amb.gain.gain.value, ctx.currentTime); amb.gain.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + Math.max(0.02, fade)); amb.srcs.forEach(s => s.stop(ctx.currentTime + Math.max(0.03, fade) + 0.05)); } catch(e) {} amb = null; } return; }
    if(amb || muted || !ensure()) return;
    ambOut = ctx.createGain(); ambOut.gain.setValueAtTime(0.0001, ctx.currentTime); ambOut.gain.linearRampToValueAtTime(0.55, ctx.currentTime + 4); ambOut.connect(master);
    const srcs = [], mk = (f, q, v, type) => { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.start(0, Math.random()); const fl = filt(type, f, q), g = ctx.createGain(); g.gain.value = v; s.connect(fl); fl.connect(g); g.connect(ambOut); srcs.push(s); return g; };
    const rum = mk(90, 0.7, 0.45, 'lowpass');     // grondement lointain
    mk(380, 0.5, 0.035, 'bandpass');               // souffle
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.09; const lg = ctx.createGain(); lg.gain.value = 0.18; lfo.connect(lg); lg.connect(rum.gain); lfo.start(); srcs.push(lfo);
    if(samples.ambience) srcs.push(playSample(Object.assign({}, samples.ambience, {loop:true, pitch:0}), ambOut).src);   // bruit de front enregistré, par-dessus le grondement
    amb = {gain:ambOut, srcs, timer:setTimeout(ambTick, 1500)}; musicStart();
  };
  // ---- Voix : cris de blessure et de mort par faction (synthèse formantique : dent de scie + filtres de voyelle) ----
  const VOICES = {
    human:{loud:1.9, f0:150, v:[[800, 1], [1250, 0.7], [2650, 0.35]], rough:0.15},
    sultan:{loud:1.8, f0:175, v:[[720, 1], [1150, 0.8], [2550, 0.4]], rough:0.2},
    pilgrim:{loud:1.8, f0:135, v:[[600, 1], [1000, 0.8], [2450, 0.4]], rough:0.18},
    heretic:{f0:115, v:[[650, 1], [980, 0.9], [2350, 0.5]], rough:0.65},
    undead:{f0:78, v:[[420, 1], [750, 0.9], [2250, 0.3]], rough:0.4, moan:true},
    demon:{f0:62, v:[[500, 1], [820, 0.9], [2100, 0.6]], rough:0.9},
  };
  const voice = (t0, vc, o) => {
    const dur = o.dur, g = ctx.createGain(), f0 = vc.f0 * (o.pitch || 1) * (0.93 + Math.random() * 0.14); env(g, t0, o.gain, o.att || 0.03, dur);
    const sw = osc('sawtooth', f0 * (o.from || 1), t0, dur); sw.frequency.linearRampToValueAtTime(f0 * (o.to || 0.7), t0 + dur);
    const vib = ctx.createOscillator(); vib.frequency.value = vc.moan ? 4.2 : 6.5; const vg = ctx.createGain(); vg.gain.value = f0 * (vc.moan ? 0.05 : 0.025); vib.connect(vg); vg.connect(sw.frequency); vib.start(t0); vib.stop(t0 + dur + 0.05);   // vibrato
    const mix = ctx.createGain(); mix.gain.value = 1; const bank = ctx.createGain(); bank.gain.value = 1;
    vc.v.forEach(([fr, a]) => { const f = filt('bandpass', fr * (o.shift || 1), 9), ga = ctx.createGain(); ga.gain.value = a * 1.6; sw.connect(f); f.connect(ga); ga.connect(bank); });
    const br = ctx.createGain(); br.gain.value = vc.rough * 0.9; chain(noise(t0, dur), filt('bandpass', 1800, 0.8), br).connect(bank);   // souffle / rugosité
    bank.connect(mix); out(chain(mix, shaper(1 + vc.rough * 5), filt('lowpass', 4200), g));
  };
  Object.keys(VOICES).forEach(k => {
    sounds['pain_' + k] = () => { const t = ctx.currentTime, vc = VOICES[k]; voice(t, vc, {dur:0.32 + Math.random() * 0.12, gain:0.55 * (vc.loud || 1), from:1.25, to:0.85, pitch:1}); };
    sounds['death_' + k] = () => { const t = ctx.currentTime + 0.05, vc = VOICES[k]; voice(t, vc, {dur:0.95 + Math.random() * 0.25, gain:0.7 * (vc.loud || 1), att:0.06, from:1.3, to:0.45, shift:vc.moan ? 0.85 : 1}); if(!vc.moan) voice(t + 0.1, vc, {dur:0.6, gain:0.3, from:1.05, to:0.5, pitch:0.5}); };
  });
  let lastVoice = 0;
  const speak = (kind, type) => { const n = Date.now(); if(n - lastVoice < 260) return; lastVoice = n; play(kind + '_' + (VOICES[type] ? type : 'human')); };

  // ---- Tonnerre et pluie (ambiance météo) ----
  sounds.thunder = () => {
    const t = ctx.currentTime + 0.2 + Math.random() * 0.4, g = ctx.createGain(); env(g, t, 0.9, 0.08, 3.2); const f = filt('lowpass', 700); f.frequency.exponentialRampToValueAtTime(90, t + 3); out(chain(noise(t, 3.3), f, g));
    const o = osc('sine', 48, t, 2.6), go = ctx.createGain(); env(go, t, 0.8, 0.1, 2.6); o.frequency.exponentialRampToValueAtTime(28, t + 2.4); out(chain(o, go));
    const cr = ctx.createGain(); env(cr, t - 0.15, 0.7, 0.002, 0.25); out(chain(noise(t - 0.15, 0.3), filt('highpass', 1500), cr));   // craquement
  };
  let wx = null;
  const weatherSound = kind => {
    if(wx){ try { wx.gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.4); wx.srcs.forEach(x => x.stop(ctx.currentTime + 1.5)); } catch(e) {} wx = null; }
    if(!kind || kind === 'none' || muted || !ensure()) return;
    const gn = ctx.createGain(); gn.gain.value = 0.0001; gn.gain.setTargetAtTime(kind === 'rain' || kind === 'storm' ? (kind === 'storm' ? 0.26 : 0.17) : 0.05, ctx.currentTime, 1.2); gn.connect(master);
    const smp = samples[kind] || (kind === 'storm' && samples.rain);   // boucle enregistrée si le manifeste en fournit une
    if(smp){ wx = {gain:gn, srcs:[playSample(Object.assign({}, smp, {loop:true, pitch:0}), gn).src], kind}; return; }
    const s1 = ctx.createBufferSource(); s1.buffer = noiseBuf; s1.loop = true; s1.start(0, Math.random()); const f = filt(kind === 'ash' ? 'lowpass' : 'bandpass', kind === 'ash' ? 500 : 3400, 0.6); s1.connect(f); f.connect(gn);
    wx = {gain:gn, srcs:[s1], kind};
  };

  // ---- Musique adaptative : nappe grave, tambours, cordes dissonantes qui montent avec la tension (pertes, avancée de la partie) ----
  let mus = null, tension = 0.12, tensionTarget = 0.12, musicOff = false; try { musicOff = localStorage.getItem('tc_music_off') === '1'; } catch(e) {}
  const CHORDS = [[55, 82.4, 110, 130.8], [43.65, 65.4, 87.3, 130.8], [36.7, 55, 73.4, 110], [41.2, 61.7, 82.4, 123.5]];   // La mineur, Fa, Ré mineur, Mi
  const NOTES = [220, 261.6, 329.6, 392, 440, 523.3];
  const musicOn = () => mus && !muted && !musicOff && !document.hidden;
  const drumHit = (vol, big) => { const t = ctx.currentTime + 0.02, g = ctx.createGain(); env(g, t, vol, 0.004, big ? 0.7 : 0.45); const o = osc('sine', big ? 75 : 95, t, 0.6); o.frequency.exponentialRampToValueAtTime(34, t + 0.35); mus.out2(chain(o, g));
    const gn = ctx.createGain(); env(gn, t, vol * 0.55, 0.003, 0.18); mus.out2(chain(noise(t, 0.2), filt('lowpass', 420), gn)); };
  const musicStart = () => {
    if(mus || muted || musicOff || !ensure()) return;
    const mOut = ctx.createGain(); mOut.gain.setValueAtTime(0.0001, ctx.currentTime); mOut.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 5); mOut.connect(master);
    const pad = ctx.createGain(); pad.gain.value = 0.4; const lp = filt('lowpass', 420, 1.2); lp.connect(pad); pad.connect(mOut);
    const oscs = CHORDS[0].map((f, i) => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = (i % 2 ? 5 : -5); const g = ctx.createGain(); g.gain.value = 0.18; o.connect(g); g.connect(lp); o.start(); return o; });
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07; const lg = ctx.createGain(); lg.gain.value = 180; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
    const str = ctx.createGain(); str.gain.value = 0; const sb = filt('bandpass', 1500, 1.4); sb.connect(str); str.connect(mOut);
    const strOsc = [].map((f, i) => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = i * 7; const g = ctx.createGain(); g.gain.value = 0.2; o.connect(g); g.connect(sb); o.start(); return o; });
    const trem = {stop(){}};
    mus = {out:mOut, pad, str, oscs, strOsc, lfo, trem, chord:0, out2:n => n.connect(mOut), timers:[]};
    const every = (fn, ms) => { const tick = () => { if(!mus) return; try { fn(); } catch(e) {} mus.timers.push(setTimeout(tick, typeof ms === 'function' ? ms() : ms)); }; mus.timers.push(setTimeout(tick, typeof ms === 'function' ? ms() : ms)); };
    every(() => { if(!musicOn()) return; mus.chord = (mus.chord + 1) % CHORDS.length; CHORDS[mus.chord].forEach((f, i) => mus.oscs[i].frequency.setTargetAtTime(f, ctx.currentTime, 2.5)); }, 14000);   // la nappe change d'accord
    every(() => { if(!musicOn()) return; tension += (tensionTarget - tension) * 0.25; mus.pad.gain.setTargetAtTime(0.32 + 0.35 * tension, ctx.currentTime, 1); mus.str.gain.setTargetAtTime(Math.max(0, (tension - 0.45) * 0.55), ctx.currentTime, 1.2); mus.strOsc.forEach((o, i) => o.frequency.setTargetAtTime([440, 466.2, 329.6][i] * (1 + 0.03 * tension), ctx.currentTime, 2)); }, 500);
    every(() => { if(!musicOn() || tension < 0.22) return; const v = 0.14 + 0.5 * tension; drumHit(v, tension > 0.55); if(tension > 0.4) setTimeout(() => { if(musicOn()) drumHit(v * 0.6, false); }, 210); }, () => 60000 / (46 + 96 * tension));   // le pouls des tambours accélère
    every(() => { if(!musicOn() || tension > 0.55) return; const f = NOTES[Math.floor(Math.random() * NOTES.length)] / 2, t = ctx.currentTime, g = ctx.createGain(); env(g, t, 0.1 * (1 - tension), 0.02, 3); mus.out2(chain(osc('sine', f, t, 3), g)); }, () => 3500 + Math.random() * 3500);   // notes isolées quand c'est calme
  };
  const musicStop = now => {
    if(!mus) return; const m = mus; mus = null; m.timers.forEach(clearTimeout);
    try { m.out.gain.cancelScheduledValues(ctx.currentTime); m.out.gain.setValueAtTime(m.out.gain.value, ctx.currentTime); m.out.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + (now ? 0.02 : 2.5)); const end = ctx.currentTime + (now ? 0.1 : 2.7); [...m.oscs, ...m.strOsc, m.lfo, m.trem].forEach(o => o.stop(end)); } catch(e) {}
  };
  // ---- Échantillons réels (CC0) : sounds/manifest.json associe un nom de son à une ou plusieurs variantes ----
  // { "gun": ["gun_1.ogg", "gun_2.ogg"], "pain_human": [...], "rain": {"files": ["rain.ogg"], "loop": true, "gain": 0.5} }
  // Un son présent dans le manifeste remplace la synthèse ; sinon on garde la version synthétisée.
  // Le jeu s'ouvre en file:// où fetch() est interdit : manifeste et fichiers sont regroupés dans sounds/sounds.js
  // (tools/build-sounds.py), chargé par une balise <script> au premier geste.
  const samples = {}; let bankReq = null;
  const b64buf = s => { const bin = atob(s), u = new Uint8Array(bin.length); for(let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; };
  const decodeBank = bank => {
    const decoded = {}, dec = f => decoded[f] || (decoded[f] = bank.data[f] ? new Promise(res => ctx.decodeAudioData(b64buf(bank.data[f]), res, () => res(null))) : Promise.resolve(null));   // un fichier partagé n'est décodé qu'une fois
    return Promise.all(Object.keys(bank.manifest).map(k => {
      const e = Array.isArray(bank.manifest[k]) ? {files:bank.manifest[k]} : bank.manifest[k];
      return Promise.all((e.files || []).map(dec)).then(bufs => { bufs = bufs.filter(Boolean); if(bufs.length) samples[k] = {bufs, gain:e.gain == null ? 1 : e.gain, loop:!!e.loop, rate:e.rate || 1, pitch:e.pitch == null ? 0.06 : e.pitch, last:-1}; });
    })).then(() => { delete window.SFX_BANK; if(wx && wx.kind && (samples[wx.kind] || (wx.kind === 'storm' && samples.rain))) weatherSound(wx.kind); });   // la pluie déjà lancée passe à l'enregistrement
  };
  const loadSamples = () => {
    if(bankReq || !ctx) return;
    bankReq = new Promise(res => { if(window.SFX_BANK) return res(window.SFX_BANK); const sc = document.createElement('script'); sc.src = 'sounds/sounds.js'; sc.onload = () => res(window.SFX_BANK); sc.onerror = () => res(null); document.head.appendChild(sc); })
      .then(bank => bank && decodeBank(bank)).catch(e => console.warn('SFX banque', e));
  };
  const sampleFor = name => samples[name] || (name.includes('_') && /^(pain|death)_/.test(name) ? samples[name.split('_')[0]] : null);
  const playSample = (s, dest = master, when = 0) => {
    let i = Math.floor(Math.random() * s.bufs.length); if(s.bufs.length > 1 && i === s.last) i = (i + 1) % s.bufs.length; s.last = i;   // pas deux fois la même variante d'affilée
    const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = s.bufs[i]; src.loop = s.loop; src.playbackRate.value = s.rate * (1 + (Math.random() - 0.5) * 2 * s.pitch); g.gain.value = s.gain;
    src.connect(g); g.connect(dest); src.start(ctx.currentTime + when, s.loop ? Math.random() * s.bufs[i].duration : 0); return {src, g};
  };
  const play = name => { try { if(!ensure()) return; loadSamples(); const s = sampleFor(name); if(s && !s.loop) playSample(s); else sounds[name](); } catch(e) { if(name !== '__noop') console.warn('SFX', name, e); } };
  const api = {
    play,
    step: d => play(d ? 'stepD' : 'step'), base: k => play(k === 'wood' ? 'baseWood' : k === 'stone' ? 'baseStone' : 'baseMud'), end: () => play('end'), bell: () => play('bell'), dice: () => play('dice'), gun: k => play(k === 'red' ? 'gunD' : k === 'green' ? 'gunG' : (k && SHOTGUNS[k]) ? 'sg_' + k : 'gun'), flesh: d => play(d ? 'fleshD' : 'flesh'), clang: () => play('clang'), whoosh: () => play('whoosh'), ooa: (d, vt) => { play(d ? 'ooaD' : 'ooa'); if(!d && vt) setTimeout(() => speak('death', vt), 120); },   // cri de mort selon la faction
    pain: (vt) => speak('pain', vt), thunder: () => play('thunder'), weather: weatherSound, tension: v => { tensionTarget = Math.max(0, Math.min(1, v)); },
    music(on){ musicOff = !on; try { localStorage.setItem('tc_music_off', musicOff ? '1' : '0'); } catch(e) {} if(musicOff) musicStop(); else if(amb) musicStart(); return !musicOff; }, get musicOn(){ return !musicOff; }, boom: () => play('boom'),
    spell(){ const n = Date.now(); if(n - lastSpell < 700) return; lastSpell = n; play('spell'); },   // une seule incantation même si plusieurs fonctions s'enchaînent
    ambient,
    level(){ if(!analyser) return 0; const d = new Float32Array(analyser.fftSize); analyser.getFloatTimeDomainData(d); return Math.sqrt(d.reduce((a, v) => a + v*v, 0)/d.length); },
    get muted(){ return muted; },
    toggle(){ muted = !muted; try { localStorage.setItem('tc_mute', muted ? '1' : '0'); } catch(e) {} const b = document.getElementById('sfxbtn'); if(b) b.textContent = muted ? '🔇' : '🔊'; if(master) master.gain.cancelScheduledValues(0), master.gain.setValueAtTime(muted ? 0 : 0.55, ctx.currentTime);   // coupure franche : plus aucun son, queues comprises
    if(muted) ambient(false, true); else { play('clang'); if(typeof G !== 'undefined' && G && G.phase && G.phase !== 'over') ambient(true); } return muted; },
  };
  document.addEventListener('visibilitychange', () => { if(!ctx) return; if(document.hidden) ctx.suspend(); else if(!muted) ctx.resume(); });   // onglet masqué : le moteur audio est suspendu (fond sonore compris)
  return api;
})();

// Bouton son dans l'en-tête
window.addEventListener('DOMContentLoaded', () => {
  const h = document.querySelector('header'); if(!h) return;
  const b = document.createElement('button'); b.id = 'sfxbtn'; b.title = 'Activer / couper les bruitages'; b.textContent = SFX.muted ? '🔇' : '🔊'; b.onclick = () => SFX.toggle();
  const mb = document.createElement('button'); mb.id = 'musbtn'; mb.title = 'Activer / couper la musique d\'ambiance (adaptative)'; mb.textContent = SFX.musicOn ? '🎵' : '🎵̸'; mb.style.opacity = SFX.musicOn ? 1 : 0.45; mb.onclick = () => { const on = SFX.music(!SFX.musicOn); mb.style.opacity = on ? 1 : 0.45; }; (document.getElementById('fast') && document.getElementById('fast').parentElement ? document.getElementById('fast').parentElement : h).before(mb);
  const fast = document.getElementById('fast'); (fast && fast.parentElement ? fast.parentElement : h).before(b);
});
// Le navigateur exige un geste de l'utilisateur avant de lancer l'audio
['pointerdown', 'keydown'].forEach(ev => window.addEventListener(ev, () => SFX.play('__noop'), {once:true, capture:true}));

// Capacités spéciales : on enveloppe les fonctions d'actions (elles sont déclarées dans d'autres scripts, chargés avant celui-ci)
['specialRoll', 'runManual', 'castSpell', 'doGaze', 'doVengeful', 'doPortal', 'applyGod', 'applyPuppet', 'applySacrament', 'pilRun', 'exRun'].forEach(name => {
  const f = window[name]; if(typeof f !== 'function') return;
  window[name] = function(...a){ SFX.spell(); return f.apply(this, a); };
});
