// ================= Déclencheurs des effets de capacités =================
// Ce fichier observe la partie sans en changer les règles : chaque fonction de règle est enveloppée, son résultat est rendu tel quel,
// et une erreur d'effet n'interrompt jamais une action. Le dessin est dans abilityfx.js.
// Les capacités que le jeu ne calcule pas (effet à appliquer par les joueurs) jouent leur effet quand leur condition est remplie.
const AbilityTriggers = (() => {
'use strict';
const nn = AbilityFx.norm, used = new Set();
// nom vérifié à l'écriture : sert aussi au contrôle de couverture (AbilityTriggers.missing())
const N = (...l) => { l.forEach(n => { if(!AbilityFx.has(n)) console.warn('[effets] nom inconnu : ' + n); used.add(nn(n)); }); return l.length > 1 ? l : l[0]; };
const owned = u => u._fxOwn || Object.defineProperty(u, '_fxOwn', {value:new Set([...(u.def.abilList || []).map(a => a[0]), ...(u.ups || []), ...(u.powers || []), ...(u.items || [])].map(nn)), configurable:true, enumerable:false})._fxOwn;
const own = (u, n) => !!(u && u.def && owned(u).has(nn(n)));
const here = u => u && u.placed && !u.dead && !u.reserve && !u.escaped;
const near = (u, list) => list.filter(x => x && x !== u).sort((a, b) => edge(u, a) - edge(u, b))[0] || null;
const foe = u => near(u, foes(u)), pal = u => near(u, friends(u));
const play = (n, a, b, o) => AbilityFx.play(n, a, b, o);

// Effets passifs : au plus un par figurine et par événement, le moins récemment vu d'abord, et jamais deux fois le même dans une activation
let tick = 0; const seen = new WeakMap();
function passive(u, names, b, o = {}){
  if(!u || !u.def) return null;
  const mem = seen.get(u) || seen.set(u, new Map()).get(u), act = (G.act || G.turn);
  const l = names.filter(n => own(u, n) && !(mem.get(n) && mem.get(n).act === act)).sort((p, q) => (mem.get(p) ? mem.get(p).t : 0) - (mem.get(q) ? mem.get(q).t : 0));
  if(!l.length) return null;
  const r = play(l[0], u, b, {low:true, ...o}); if(r) mem.set(l[0], {t:++tick, act}); return r;
}
const safe = (f, a, r) => { try { return f(a, r); } catch(e){ console.warn('[effets]', e); } };
// Enveloppe une fonction globale. before(args) peut rendre un contexte ; after(args, résultat, contexte)
function wrap(name, before, after){
  const f = window[name]; if(typeof f !== 'function'){ console.warn('[effets] fonction absente : ' + name); return; }
  window[name] = function(...a){
    let c; if(G && before) c = safe(before, a);
    const r = f.apply(this, a); if(!after || !G) return r;
    const end = v => { try { after(a, v, c); } catch(e){ console.warn('[effets]', e); } return v; };
    return r && typeof r.then === 'function' ? r.then(end) : end(r);
  };
}

// ---------- Déplacements ----------
const DASH = N('Agile', 'Thunderbolt of Alamut', 'Startling Speed', 'Rapid Assault', 'Mad Dash', 'Loping Dash', 'Four Paws', 'Frightening Speed', 'Blind Rage');
const CHARGE = N('Shock Charge', 'Charge of Hatred', 'Temporal Assassin', 'Hateful', 'Papillal Hide', 'Automaton Destrier');
const ANYMOVE = N('Wings', 'Levitate', 'Hellfly Host', 'Leviathan Bell');
const SLOW = N('Slow'), UNSTOP = N('Unstoppable'), MEHT = N('Mehterân'), FRENZF = N('Frenzied Followers'), DAEM = N('Daemonium Meridianum');
wrap('execMove', ([u, path]) => {
  const mode = u._mm, o = {path, low:false}, t = mode === 'charge' ? (u._mt || foe(u)) : null; let done = null;
  if(path.length < 2) return;
  if(foes(u).some(e => edge(u, e) <= 1)) done = passive(u, [UNSTOP], foe(u), o);
  if(!done && mode === 'dash'){
    if(typeof mehteranDash === 'function' && mehteranDash(u)){ const m = alive(u.side).find(f => (f.items || []).includes('Musical Instrument') && (f === u || edge(u, f) <= 4)); if(m) done = play(MEHT, m, u === m ? pal(u) : u, {}); }
    const hag = !done && friends(u).find(f => own(f, FRENZF) && edge(u, f) <= 8); if(hag) play(FRENZF, hag, u, {low:true});
    done = passive(u, [SLOW, ...DASH], null, o) || done;
  }
  if(!done && mode === 'charge') done = passive(u, [SLOW, ...CHARGE], t, o);
  if(!done) done = passive(u, ANYMOVE, null, o);
  const d = foes(u).find(e => own(e, DAEM) && edge(u, e) <= 6); if(d) passive(d, [DAEM], u, {radius:6});
}, ([u]) => defuse(u));
// Défense contre les charges
const SKIRM = N('Skirmisher');
wrap('skirmishDodge', ([t]) => ({x:t.x, y:t.y}), ([t, u], r, c) => { if(c && Math.hypot(t.x - c.x, t.y - c.y) > .2) play(SKIRM, t, u, {}); });
const RAM = N('Living Battering Ram');

// ---------- Retraites ----------
const LEECH = N('Leech Grip'), LOCK = N('Lockjaw Bite'), SHAME = N('Burning Shame'), BARB = N('Barbed Embrace'), PIN = N('Pin');
wrap('hungerOnRetreat', ([u]) => { foes(u).filter(h => edge(h, u) <= 1).forEach(h => { if(h.leech) play(LEECH, h, u); if(h.lockjaw) play(LOCK, h, u); }); });
const bless = () => new Map(G.units.map(u => [u, u.bless || 0])), gained = m => G.units.find(u => (u.bless || 0) > (m.get(u) || 0));
wrap('prideBurningShame', bless, ([u], r, m) => { const t = m && gained(m); if(t) play(SHAME, u, t); });

// ---------- Attaques ----------
const DEF_M = N('Hypnotic Eyes', 'Terrifying Appearance', 'Fierce and Brave', 'Temporal Fuge', 'Mirage of Time');
const DEF_R = N('Mirage of Time', 'Temporal Fuge', 'Mist-Shrouded', 'Stealth Generator', 'Tapeworm Throng', 'Abyssal Armour');
const AIM = N('Absolute Faith', 'Hawk Eyes'), SLIP = N('Time Slip');
const HIT_M = N('Teeth and Claws', 'Martial Prowess', 'Whirling Dervish', 'Pummelling Blows', 'Ferocious Claws', 'Inhuman Strength', 'Additional Arm', 'Iron Fists', 'Lightning Speed', 'Assault Drill', 'Reiver Legacy', 'Strength Through Pain', 'Berserker', 'Chewa', 'Zealot Strength', 'Blood of the Lamb', 'Assault Beast', 'Iron Clawed Hands', 'Poison Stingers', 'Annihilator', 'Infernal Challenge', "Beelzebub's Touch", 'Crushing Blows', 'Overwhelming Horde', 'Infected Proboscis', 'Gnashing and Tearing', 'Pestilent', 'Gluttonous Horde', 'Infested Carcasses', 'Rotten Cutters', 'Parasite Host', 'Symphony of Slaughter', 'Finish the Fallen', 'Knight of Twin Cleavers', 'Feeble Flailing', 'Minenhelm Slam', 'Trample');
const IF_HIT = {   // conditions des règles
  'Strength Through Pain':(a) => a.blood > 0, 'Infernal Challenge':(a, t) => t.kw.has('tough'), 'Finish the Fallen':(a, t) => t.down, 'Trample':(a, t) => t.down,
  'Chewa':(a, t) => friends(a).some(f => edge(f, t) <= 1), 'Overwhelming Horde':a => friends(a).some(f => edge(a, f) <= 3), 'Gluttonous Horde':a => friends(a).some(f => edge(a, f) <= 3),
  'Knight of Twin Cleavers':(a, t, c) => !!c.offhand, 'Minenhelm Slam':a => (a.items || []).includes('Minenhelm'), 'Feeble Flailing':a => !(a.items || []).includes('Minenhelm'),
};
const CHOIR = N('Wretched Chorus'), WIRE = N("Usurper's Saw Wire"), FLAIL = N('Iron Maiden Flail'), TORT = N('Torturer');
const DEF_I = N('Artificial Life', 'Undead Fortitude', 'Corpulent', 'Plague-Ridden Flesh', 'Body of Gold', 'More Worm than Man'), GAS = N('Abiotic Life'), ELEM = N('Elemental Resistance'), WRATH = N('Wrath of God');
const MEAT = N('Meat Shield'), CADRE = N('Cadre of Flesh');
let atk = null;   // attaque en cours (arme, options) : le projectile et la blessure s'y réfèrent
wrap('resolveAttack', ([a, t, wid, o = {}]) => {
  const prev = atk; atk = {a, t, w:WEAPONS[wid] || {}, wid, o, melee:!!o.melee, offhand:!!o.offhand};
  if(!atk.melee) passive(a, AIM, t);
  if(a.side !== t.side) passive(t, (atk.melee ? DEF_M : DEF_R).filter(n => n !== 'Fierce and Brave' && n !== 'Terrifying Appearance' || t.kw.has('fear') && !a.kw.has('fear')), a);
  return prev;
}, ([a, t], r, prev) => { atk = prev || null; if(r === 'miss' && a.side !== t.side) passive(t, [SLIP], null); });

// Projectiles : l'effet part avec le tir (balle) ou la grenade (souffle)
const SHOT = [[/Lance of Asmoday/i, N('Lance of Asmoday')], [/Rocket-Propelled/i, N('Rocket-Propelled Grenade')], [/Fiendbound Gattling/i, N('Fiendbound Gattling Gun')], [/Parasite Grenade/i, N('Parasite Grenade')], [/Grand Cannon|Grand Canon/i, N('Grand Cannon')], [/Burning Inferno/i, N('Burning Inferno')]];
const DEMO = N('Battlefield Demolition'), MINEI = N('Infernal Mine'), BOMB = N('Bombardment Horde'), GUNS = N('Gunslinger');
function shot(a, t){
  if(!a || !a.def || !atk) return; const n = atk.w.n || '', m = SHOT.find(s => s[0].test(n) || (atk.wid === 'parasite' && s[1] === 'Parasite Grenade') || (/cannon$/.test(atk.wid) && /grandcannon|ironbattery/.test(atk.wid) && s[1] === 'Grand Cannon'));
  if(m) return play(m[1], atk.w.battery ? {x:a.x, y:a.y, r:a.r} : a, t);
  if(atk.wid === 'satchel' && own(a, DEMO)) return play(DEMO, a, t);
  if(a.bombardment || own(a, BOMB)) return play(BOMB, a, t);
  if(own(a, MINEI) && atk.w.blast) return play(MINEI, a, t);
  if(a.gunslinger && a._gs) return play(GUNS, a, t);
}
wrap('makeShot', ([a, t]) => { shot(a, t); });
wrap('lobBlast', ([a, p]) => { if(atk) shot(a, p); });
wrap('infernoOnCache', ([u, cr, w]) => { atk = {a:u, t:cr, w, wid:'x_burning_inferno', o:{}}; }, () => { atk = null; });

// Blessures : la touche est acquise quand le jet commence
const PRIZE = N('Prize Specimens'), VIVI = N('Battlefield Vivisection'), EATER = N('Eater of the Flesh'), BELLY = N('Belly of the Beast'), WOUND = N('Wounded Pride'), DORM = N('Dormant Hunger'), ALMO = N('Plague Almoner'), MINE = N('Detonating Mines');
const weapon = w => w && ['r', 'g', 'm'].includes(w.t);
const tot = u => (u.blood || 0) + (u.inf || 0);
wrap('injuryRoll', ([a, t, w, o = {}]) => {
  const c = {dead:t.dead, tot:tot(t), tb:t.blood, ab:a ? a.blood : 0, wheel:t.wheel, tough:t.toughUsed};
  if(/^(Slaughter|Choking) Mine$/.test(w.n)) play(MINE, {x:t.x - .8, y:t.y, r:.5}, {x:t.x, y:t.y, r:t.r});
  if(!a || a === t || !weapon(w)) return c;
  const x = atk && atk.a === a ? atk : {o, offhand:false};
  if(o.sawWire) play(WIRE, a, t);
  else if(w.n === 'Iron Maiden Flail') play(FLAIL, a, t);
  else if(o.melee){
    const ch = a.def.n === 'Choir Wretched' && friends(a).find(f => own(f, 'Leviathan Bell') || /Choris?ter$/.test(f.def.n) && edge(a, f) <= 8);
    if(!passive(a, HIT_M.filter(n => !IF_HIT[n] || IF_HIT[n](a, t, x)), t) && ch) play(CHOIR, ch, a, {low:true, radius:8});
  }
  const fx2 = {delay:260};
  if(w.kw && w.kw.includes('gas') && own(t, GAS)) passive(t, [GAS], null, fx2);
  else if(w.kw && (w.kw.includes('fire') || w.kw.includes('gas')) && own(t, ELEM)) passive(t, [ELEM], null, fx2);
  else if(t.wrath) passive(t, [WRATH], null, fx2);
  else passive(t, DEF_I.filter(n => !(n === 'Undead Fortitude' && (t.noUF || w.kw.includes('fire')))), a, fx2);
  const sh = own(t, MEAT) && friends(t).find(f => /Wretched/.test(f.def.n) && edge(t, f) <= 1); if(sh) passive(t, [MEAT], sh);
  const cd = /Ravenous/.test(t.def.n) && friends(t).find(f => own(f, CADRE) && edge(t, f) <= 3); if(cd) passive(cd, [CADRE], a);
  return c;
}, ([a, t, w, o = {}], out, c) => {
  if(!c || !a || a === t) return;
  const placed = tot(t) - c.tot;
  if(!c.dead && t.dead && a.side !== t.side){ if(own(a, PRIZE) && (t.kw.has('demonic') || t.kw.has('blackGrail'))) play(PRIZE, a, t); else if(own(a, VIVI)) play(VIVI, a, t); }
  if(own(t, DORM) && (t.dead || t.toughUsed && !c.tough)) passive(t, [DORM], null);
  if(o.melee && own(a, EATER) && a.blood < c.ab) play(EATER, a, t);
  if(placed > 0 && own(t, BELLY) && o.melee) play(BELLY, t, a);
  if(t.blood > c.tb && own(t, WOUND) && !a.kw.has('elite')) play(WOUND, t, a);
});
wrap('showDice', ([label, r, outcome, cls, d = {}]) => { if((d.notes || []).some(n => /^BLOODBATH/.test(n)) && d.actor && d.actor.almoner) play(ALMO, d.actor, d.target); });
// Gardes du corps : le coup est détourné
const PILB = N('Pilgrim Bodyguard'), BGB = N('Black Grail Bodyguard'), TAK = N('Secrets of Takwin');
wrap('pilRedirect', null, ([a, v], r) => { if(r && r !== v) play(own(r, BGB) && v.kw.has('blackGrail') ? BGB : PILB, a, r); });
wrap('ironRedirect', null, ([a, v], r) => { if(r && r !== v) play(TAK, v, r); });
// Pertes
const DARK = N('Dark Blessing'), LAW = N('Law of Hell'), ABSORB = N('Absorb');
wrap('wretchedOOA', bless, ([t], r, m) => { const g = m && gained(m); if(g) play(DARK, t, g); });
wrap('courtOnKill', ([a]) => a.dead, ([a], r, was) => { if(!was && a.dead && a.freed) play(LAW, a, null); });
wrap('applyInjury', ([t]) => ({dead:t.dead}), ([t], r, c) => { if(c && !c.dead && t.dead) alive().filter(a => a.amalgam && a !== t && edge(a, t) <= 1).forEach(a => play(ABSORB, a, t)); });

// ---------- Jets et protections ----------
const EYE = N('Eye of God'), ICON = N('Blessed Icon, Unholy Trinket'), MEM = N('Memento Mori');
wrap('pilReroll', null, ([u], r) => { if(r) play(EYE, u, null); });
wrap('pilTalisman', null, ([u], r) => { if(r) play(ICON, u, null); });
wrap('pilPostInjury', ([t]) => t.mementoUsed, ([t], r, was) => { if(!was && t.mementoUsed) play(MEM, t, null); });

// ---------- Activations ----------
const SELF = N('Corpse Candles', 'Demonic Aura', 'Morphean Mind');
const WATCH = [[N('Guard Dog'), 8], [N('Maddening Buzzing'), 8], [N('Aura of Lust'), 4]];   // capacités qui guettent l'ennemi activé à portée
const CARRIER = N('Disease Carrier'), GUID = N('Guidance'), FOLLOW = N('Faithful Followers'), STIG = N('Blessed Stigmata'), REGEN = N('Regenerative Tissue');
wrap('exActivationStart', ([x]) => {
  passive(x, SELF, foe(x));
  if(x.noGuide) play(GUID, x, near(x, friends(x).filter(f => /^Lazarist Castigator/.test(f.def.n))));
  const en = foes(x), c = en.find(h => own(h, CARRIER) && edge(h, x) <= 1); if(c) play(CARRIER, c, x);
  const b = en.find(h => own(h, BARB) && edge(h, x) <= 1); if(b) passive(b, [BARB], x);
  const p = G.act && G.act.beganDown && G.act.beganDown.has(x.id) && en.find(h => own(h, PIN) && edge(h, x) <= 1); if(p && x.r*50.8 <= 40.5) passive(p, [PIN], x);
  for(const [n, r] of WATCH){ const h = en.find(h => own(h, n) && !h.down && edge(h, x) <= r); if(h && passive(h, [n], x, n === 'Maddening Buzzing' ? {radius:r} : {})) break; }
});
wrap('pilFollowers', ([u, set]) => set.length, ([u, set], r, n) => { if(set.length > n) play(FOLLOW, u, set[set.length-1]); });
wrap('pilRegen', ([u]) => { if(own(u, STIG)) play(STIG, u, null); else if(own(u, REGEN)) play(REGEN, u, null); });
const BRILL = N('Oppressive Brilliance'), APRIDE = N('Aura of Pride');
wrap('courtActivationEnd', ([u]) => { if(here(u) && (own(u, BRILL) || own(u, APRIDE))){ const e = near(u, foes(u).filter(e => edge(u, e) <= 8)); if(e) play(own(u, BRILL) ? BRILL : APRIDE, u, e, {radius:8}); } });
// Marqueurs de Péché : la raison donne la capacité
const SIN = {'Beacon of Corruption':N('Beacon of Corruption'), 'Totemic':N('Totemic'), 'Superior':N('Superior'), 'Non Pavebo':N('Non Pavebo'), 'Break Vessel':N('Cthonic Vessel'), 'Torture':TORT};
wrap('gainSin', ([u, n, why]) => {
  const k = SIN[why]; if(!k || !here(u)) return; let a = u, b = null;
  if(why === 'Totemic'){ a = near(u, friends(u).filter(s => /^Desecrated Saint/.test(s.def.n))) || u; b = u; }
  if(why === 'Superior') b = near(u, alive().filter(w => /^Wretched/.test(w.def.n)));
  if(why === 'Torture') b = near(u, friends(u).filter(f => edge(u, f) <= 1));
  play(k, a, b);
});

// ---------- Sorts goétiques ----------
const GOE = N("Fool's Reward", 'Call of the Flesh', 'Uncaring Gluttony', "Entropy's Arrow", 'Undo Creation', 'Black Heart', 'Too Proud to Fall', 'Charm of Acedia'), SLAVE = N('Slavemaster');
const onSelf = new Set(['Black Heart', 'Too Proud to Fall', 'Charm of Acedia'].map(nn));
wrap('payGoetic', null, ([u, name], r) => {
  if(!r) return; const k = GOE.find(g => nn(g) === nn(name)); if(!k) return;
  if(onSelf.has(nn(k))) return play(k, u, null);
  if(k === 'Undo Creation'){ const t = G.terrain.filter(t => t.w > 0 && t.h > 0 && (t.block || t.cover)).map(t => ({x:t.x + t.w/2, y:t.y + t.h/2, r:Math.min(1.2, Math.max(t.w, t.h)/2)})).sort((p, q) => Math.hypot(p.x - u.x, p.y - u.y) - Math.hypot(q.x - u.x, q.y - u.y))[0]; return play(k, u, t || foe(u)); }
  play(k, u, near(u, foes(u).filter(e => hasLOS(u, e))) || foe(u));   // cible laissée aux joueurs par le jeu : l'ennemi visible le plus proche
});
if(typeof CAST !== 'undefined' && CAST.slavemaster){ const run = CAST.slavemaster.run; CAST.slavemaster.run = function(u, c, t){ safe(() => play(SLAVE, u, t)); return run.call(this, u, c, t); }; }
const GAZE = N('Necrotic Gaze'), VENG = N('Vengeful Scripture'), PORT = N('Goetic Portal');
wrap('doGaze', ([u, t]) => { play(GAZE, u, t); });
wrap('doVengeful', ([u, t]) => { play(VENG, u, t); });
wrap('doPortal', ([u]) => ({x:u.x, y:u.y, r:u.r}), ([u], r, c) => { if(r && c) play(PORT, c, null); });

// ---------- Actions propres aux bandes ----------
const MART = N('Martyrdom Device'), WRIT = N('Writ of Absolution'), AWAIT = N('Awaited'), CENS = N('Gas Censer'), SARC = N('Sarcophagus Mine'), BOLG = N('Bolgias Gut'), GUT = N('Unholy Gut'), SPEAR = N('Spear of Apollyon'), PIST = N('Piston Legs');
wrap('pilMartyrdom', ([u, remote]) => { const w = remote && near(u, friends(u).filter(f => (f.items || []).includes('Writ of Absolution'))); if(w) play(WRIT, w, u); else play(MART, u, null, {radius:3}); }, ([u]) => { if(u.dead && u.freed) play(AWAIT, u, null, {delay:500}); });
wrap('pilCenser', ([u]) => { if(!touching(u).length) play(CENS, u, pal(u) && null, {radius:6}); });
wrap('pilGrind', ([u]) => { const t = touching(u).find(t => t.down && t.r*50.8 <= 32.5); if(t) play(PIST, u, t); });
wrap('mineDetonate', ([m]) => { play(SARC, {x:m.x - .8, y:m.y, r:.5}, m); });
wrap('bolgiasBurst', ([m]) => { play(BOLG, m, null, {radius:3}); });
const point = (u, x, y, max) => { const d = Math.hypot(x - u.x, y - u.y) || 1, L = Math.min(max, d); return {x:u.x + (x - u.x)/d*L, y:u.y + (y - u.y)/d*L, r:.5}; };
wrap('itemsVomitAt', ([u, x, y]) => { play(GUT, u, point(u, x, y, 8)); });
wrap('itemsRendAt', ([u, x, y]) => { play(SPEAR, u, point(u, x, y, 12)); });
const COIN = N('40-Bore Ring Gun');
wrap('itemsAfterShot', ([u]) => u.bless || 0, ([u, wid], r, b) => { if((u.bless || 0) > b && /40-Bore/.test((WEAPONS[wid] || {}).n)) play(COIN, u, null); });
const WIND = N('Wind Amulet'), SHARK = N('Shark Tooth Talisman'), ROPE = N('Iscariot’s Rope'), FATE = N('Astrágaloi');
wrap('itemsRun', ([u, key]) => {
  if(key === 'ex:it:wind') play(WIND, u, null);
  if(key === 'ex:it:frenzy' && alive().some(m => m !== u && edge(u, m) <= 1 && m.blood >= 1)) play(SHARK, u, null);
  if(key === 'ex:it:rope') play(ROPE, {x:u.x - .6, y:u.y, r:.5}, u);
  if(key === 'ex:it:fate') play(FATE, u, near(u, foes(u).filter(e => edge(u, e) <= 6)));
});
let cmd = null; const HEG = N("Hegemon's Will"); wrap('exCommand', ([u]) => { cmd = u; });

// Actions dont la cible n'est connue que dans le journal : les figurines y sont nommées dans l'ordre source, cible
const MED = N('Medicine'), BRAND = N('Brand of Moloch'), ALIN = N('Al-inbiq Kit'), FAV = N('Favour of the Lord');
const LOG = [
  [/reçoit la commande/, l => cmd && l[0] && play(HEG, cmd, l[0])],
  [/School of Medicine\)|retire 1 infection de|retire \d+ marqueur\(s\) de sang de/, l => l[0] && l[0].school && play(MED, l[0], l[1] || null)],
  [/Infanticide :<\/b>.*sacrifie/, l => l[1] && play(BRAND, l[0], l[1])],
  [/ soigne .*\(\d+ marqueur/, l => l[0] && own(l[0], ALIN) && play(ALIN, l[0], l[1])],
  [/Favour of the Lord :/, l => l[0] && play(FAV, l[0], null)],
  [/\(Living Battering Ram\)/, l => l[1] && play(RAM, l[0], l[1])],
];
const named = html => G.units.map(u => [html.indexOf('>' + u.name + '</b>'), u]).filter(x => x[0] >= 0).sort((a, b) => a[0] - b[0]).map(x => x[1]);
wrap('log', ([html]) => { if(typeof html !== 'string') return; const r = LOG.find(r => r[0].test(html)); if(r) r[1](named(html)); });

// ---------- Actions manuelles : le jeu lance le jet, les joueurs appliquent l'effet ----------
const ahead = (u, d = 1.1) => { const t = G.terrain.filter(t => t.w > 0 && t.h > 0).map(t => ({x:Math.max(t.x, Math.min(t.x + t.w, u.x)), y:Math.max(t.y, Math.min(t.y + t.h, u.y))})).map(p => ({...p, d:Math.hypot(p.x - u.x, p.y - u.y)})).filter(p => p.d > .05 && p.d <= u.r + 1.2).sort((p, q) => p.d - q.d)[0]; if(t) return {x:t.x, y:t.y, r:.42}; const f = foe(u), a = f ? Math.atan2(f.y - u.y, f.x - u.x) : 0; return {x:u.x + Math.cos(a)*d, y:u.y + Math.sin(a)*d, r:.42}; };
const DEF = N('Defuse Mine');
const MAN = {
  [N('Set Mine')]:ahead, [DEF]:ahead, [N('Elemental Change')]:() => null, [N('Fade')]:() => null,
  [N('Arise and be Healed!')]:u => near(u, friends(u).filter(f => f.down)) || pal(u), [N('Away Serpents!')]:foe, [N('Blessed Psalm')]:pal,
  [N('The Price of Greed')]:u => near(u, foes(u).filter(e => hasLOS(u, e))) || foe(u), [N('Devour the Guilty')]:u => near(u, alive().filter(m => m !== u)),
  [N("Mother's Call")]:u => near(u, friends(u).filter(f => f.inf > 0)) || pal(u), 'Trample':u => near(u, foes(u).filter(e => e.down)) || foe(u),
};
// Le texte de cette action est tronqué dans le compendium : sans lui, le jeu ne proposait pas l'action à l'Alchimiste
if(ACTION_DESC['Elemental Change'] === undefined) ACTION_DESC['Elemental Change'] = 'Risky Success Roll ACTION. Texte incomplet dans le compendium : appliquez l\'effet de la fiche du Jabirean Alchemist.';
let man = null;
wrap('runManual', ([u, key]) => { const n = key.slice(4), k = Object.keys(MAN).find(k => nn(k) === nn(n)); man = null; if(!k) return; const go = () => play(k, u, MAN[k](u)); if(/Success Roll/i.test(ACTION_DESC[n] || '') || /Risky Success/i.test(ACTION_DESC[n] || '')) man = {u, go}; else go(); }, () => { man = null; });
wrap('successRoll', null, ([u], r) => { if(man && man.u === u && r !== 'fail'){ const m = man; man = null; m.go(); } });
// Désamorçage : un modèle immunisé aux mines qui finit son mouvement près d'un marqueur
const defused = new WeakSet();
function defuse(u){ if(!own(u, DEF)) return; const m = (G.trenchMines || []).find(m => !m.removed && !m.revealed && !defused.has(m) && Math.hypot(u.x - m.x, u.y - m.y) <= u.r + 3); if(m){ defused.add(m); play(DEF, u, {x:m.x, y:m.y, r:.42}); } }

// ---------- Déploiement, début de partie, moral ----------
const ENTER = N('Infiltrator', 'Trench Mole', 'Forward Positions', 'Flanking', 'Fianna', 'Hallucinogen Disguise', 'Mastery of the Elements', 'Seal of Solomon');
const entered = new WeakSet(), enter = u => { if(here(u) && !entered.has(u)){ entered.add(u); passive(u, ENTER.filter(n => n !== 'Flanking' || u.flanking), foe(u) || null); } };
wrap('autoPlace', null, ([u], ok) => { if(ok) enter(u); });
wrap('deployClick', () => G.deploy && G.deploy.queue[0], (a, r, u) => { if(u) enter(u); });
const WHEEL = N('Broken on the Wheel'), PLEAS = N('Forbidden Pleasures'), GREED = N('Greedy Hearts'), CARTO = N('Cartography and Geography'), MUB = N('Mubarizun'), SWORN = N('Sworn Bretheren');
wrap('pilGameStart', () => new Map(G.units.map(u => [u, u.dead])), (a, r, m) => { G.units.filter(s => s.wheel).forEach(s => { const v = G.units.find(u => u.side === s.side && u.freed && u.dead && !m.get(u)); play(WHEEL, s, v || null); }); });
wrap('courtGameStart', () => ({b:bless(), s:new Map(G.units.map(u => [u, u.blood]))}), (a, r, c) => {
  let i = 0; alive().forEach(u => { if(own(u, GREED) && (u.bless || 0) > c.b.get(u)) play(GREED, u, near(u, foes(u).filter(e => e.cost >= 150)) || foe(u), {delay:i++*350}); if(own(u, PLEAS)){ const t = friends(u).find(f => f.blood > c.s.get(f)); if(t) play(PLEAS, u, t, {delay:i++*350}); } });
});
wrap('exGameStart', null, () => { let i = 0; for(const u of alive()){
  if(own(u, MUB)) play(MUB, u, foes(u).sort((a, b) => b.cost - a.cost)[0], {delay:i++*350, low:true});
  if(own(u, SWORN)){ const f = near(u, friends(u).filter(f => own(f, SWORN) && f.id > u.id)); if(f) play(SWORN, u, f, {delay:i++*350, low:true}); }
  if(u.cartography){ const f = near(u, friends(u).filter(f => f.kw.has('infiltrator'))); play(CARTO, u, f, {delay:i++*350, low:true}); }
} });
const PHIL = N('Philosophy Poetry and Theology'), DEFI = N('Proud Defiance');
wrap('moraleTestBanner', ([s]) => { const u = alive(s).find(u => u.philosophy && !u.down); if(u) play(PHIL, u, pal(u)); });
wrap('moralePhase', () => { SETUP.forEach((_, s) => { const u = alive(s).find(u => own(u, DEFI)), all = G.units.filter(x => x.side === s && !x.freed); if(u && all.filter(x => x.dead || x.down).length >= Math.ceil(all.length/2)) play(DEFI, u, null); }); });

return {own, used, missing:() => AbilityFx.names().filter(n => !used.has(nn(n)))};
})();
