'use strict';
// ===== Construction des factions à partir du compendium (COMP_TXT, généré par build.js) =====
// Format texte : F|clé|nom  R|règle  AD|id … AE (armurerie) ou AR|id  A|cat|nom|coût|limite|restriction
//                U|section|nom|coût|dispo|mvt|tir|mêlée|armure|base|mots-clés|image|capacités|kit|améliorations
//                M|nom|mvt|tir|mêlée|armure|base|mots-clés|image  (glossaire des modèles)
const FACTIONS = {}, FACTION_ORDER = [], GLOSS = {}, ACTION_DESC = {}, ABILITY_FULL = {}, EQ_INFO = {}, GMAX = {};
const CAT_MAP = {Mel:'melee', Ran:'ranged', Gre:'gren', Arm:'armour', Shi:'shield', Equ:'equip'};
const num = s => { const m = /-?\d+/.exec(s || ''); return m ? +m[0] : 0; };
const camel = s => s.replace(/[^A-Za-z0-9 ]/g, '').trim().split(/\s+/).filter(Boolean).map((w, i) => i ? w[0].toUpperCase() + w.slice(1) : w[0].toLowerCase() + w.slice(1)).join('');
const singular = s => s.replace(/s$/, '');
const looksLike = (map, name) => { const n = normName(name); return map[n] !== undefined ? map[n] : map[singular(n)]; };

const KWMAP = {assault:'assault', heavy:'heavy', ignoreArmour:'ignoreArmour', ignoreCover:'ignoreCover', fire:'fire', gas:'gas', shrapnel:'shrapnel', scatter:'scatter', critical:'critical',
  cumbersome:'cumbersome', block:'block', shieldCombo:'shieldCombo', armourPiercing:'armourPiercing', flamethrower:'flamethrower', reload:'reload', risky:'risky', deadly:'deadly', pistol:'pistol', bayonetLug:'lug', infectionMarker:'infection', infectionMarkers:'infection',
  shotgun:'shotgun', held:'held', impervious:'impervious', deployable:'deployable', cover:'cover', fumble:'fumble', skirmisher:'skirmisher', consumable:'consumable'};
// Modificateurs chiffrés écrits dans les mots-clés d'une ligne d'armurerie ou de kit, sous la forme « Nom:valeur » :
//   Dice:1  Injury Dice:1  Injury Dice:-1  Injury Modifier:2  Cleave:2  Automatic:3  Blast:2   (exemple : Heavy+Critical+Injury Dice:1)
//   Sans signe « + » : il sépare les mots-clés.
// Ils ne s'appliquent qu'aux armes sans profil dans data.js / weapons2.js ; pour les autres, corriger le profil dans ces fichiers.
const WEAPON_MOD_FIELDS = {'dice':'dice', 'injury dice':'injD', 'injury modifier':'injM', 'cleave':'cleave', 'automatic':'auto', 'blast':'blast'};
function weaponMod(token){
  const m = /^\s*([A-Za-z ]+?)\s*:\s*([+-]?\d+)\s*"?\s*$/.exec(token || ''), field = m && WEAPON_MOD_FIELDS[m[1].toLowerCase()];
  return field ? [field, +m[2]] : null;
}
function ensureWeapon(name, cat, info){
  const id = 'x_' + normName(name).replace(/ /g, '_');
  if(!WEAPONS[id]){
    const raw = (info && info.kws) || [], kw = [], o = {};
    raw.forEach(t => { const mod = weaponMod(t); if(mod) o[mod[0]] = mod[1]; });
    const kws = raw.filter(t => !weaponMod(t)).map(camel);
    kws.forEach(k => { if(KWMAP[k]){ if(KWMAP[k] === 'lug') o.lug = true; else kw.push(KWMAP[k]); } if(k === 'blast' && o.blast === undefined) o.blast = 3; if(k === 'automatic' && o.auto === undefined) o.auto = 2; if(k === 'ignoreLongRange') kw.push('ignoreLong'); });
    const range = info && info.range ? +info.range : 0, hands = info && info.hands ? +info.hands : 0;
    WEAPONS[id] = cat === 'ranged' ? Object.assign({n:name, t:'r', range:range || 18, hands:hands || 2, kw, generic:true}, o)
      : cat === 'gren' ? Object.assign({n:name, t:'g', range:range || 8, blast:o.blast || 0, kw:['ignoreCover', 'ignoreLong', 'assault', ...kw.filter(k => !['assault', 'ignoreCover'].includes(k))], generic:true}, o)
      : Object.assign({n:name, t:'m', hands:hands === 0 ? 1 : hands, kw, generic:true}, o);
  }
  return id;
}
function ensureArmour(name){ const id = 'xa_' + normName(name).replace(/ /g, '_'); if(!ARMOURS[id]) ARMOURS[id] = {n:name, mod:-1, generic:true}; return id; }
function ensureShield(name){ const id = 'xs_' + normName(name).replace(/ /g, '_'); if(!SHIELDS[id]) SHIELDS[id] = {n:name, mod:-1, generic:true}; return id; }

function itemFrom(cat, name, cost, lim, restrict, range, hands, kws){
  const it = {n:name, c:+String(cost).replace('~', ''), lim:+lim || 0, r:restrict || '', est:/^~/.test(String(cost)), kw:(kws || '').split('+').filter(t => t && !weaponMod(t)).map(camel)};   // mots-clés de la ligne (HELD, LEADER, IMPERVIOUS…)
  const R = restrict || '';
  it.elite = /elite/i.test(R);
  const neg = /^not (.*?) only/i.exec(R); if(neg) it.not = neg[1].split(',').map(s => s.trim());
  const names = R.replace(/only/gi, '').replace(/bayonet lug/i, '').split(/[,;]/).map(s => s.trim()).filter(s => s && !/^elite$/i.test(s) && !/^not /i.test(s));
  if(names.length) it.only = names;
  if(/bayonet lug/i.test(R)) it.lug = true;
  if(cat === 'melee' || cat === 'ranged' || cat === 'gren') it.id = looksLike(NAME2ID, name) || ensureWeapon(name, cat, {range, hands, kws:(kws || '').split('+').filter(Boolean)});
  else if(cat === 'armour') it.id = looksLike(ARM_NAME2ID, name) || ensureArmour(name);
  else if(cat === 'shield') it.id = looksLike(SHIELD_NAME2ID, name) || ensureShield(name);
  else it.id = normName(name);
  return it;
}

const ABIL_CODE = {'aim':'aim', 'absolute faith':'absFaith', 'onward christian soldiers':'cleric', 'god is with us':'godWith', 'fortify':'fortify', 'puppet master':'puppet',
  'unholy hymns':'hymns', 'stealth generator':'stealth', 'mist shrouded':'stealth', 'hold your fire':'holdFire', 'ammunition sacrement':'sacrament', 'the ammunition sacrement':'sacrament', 'the ammunition sacrament':'sacrament', 'ammunition sacrament':'sacrament', 'hide':'hide', 'shock charge':'shockCharge', 'levitate':'levitate',
  'goetic portal':'portal', 'goetic gaze':'gaze', 'necrotic gaze':'gaze', 'vengeful scripture':'vengeful'};
function kitItems(namesCsv){
  // équipement obligatoire : « catégorie:Nom~portée~mains~mots-clés » (base du site)
  const fixed = {equip:[]}, lock = new Set(), melees = [];
  (namesCsv || '').split(',').map(s => s.trim()).filter(Boolean).forEach(tok => {
    let cat = '', nm = tok, info = {};
    const c = /^([a-z]+):(.*)$/.exec(tok); if(c){ cat = c[1]; const parts = c[2].split('~'); nm = parts[0]; info = {range:parts[1], hands:parts[2], kws:(parts[3] || '').split('+').filter(Boolean)}; }
    const n = normName(nm);
    let w = looksLike(NAME2ID, nm), a = looksLike(ARM_NAME2ID, nm), sh = looksLike(SHIELD_NAME2ID, nm); const e = EQUIP_NAME2ID[n];
    if(!w && !a && !sh && !e){
      if(cat === 'ranged' || cat === 'melee' || cat === 'grenade') w = ensureWeapon(nm, cat === 'grenade' ? 'gren' : cat, info);
      else if(cat === 'armour') a = ensureArmour(nm); else if(cat === 'shield') sh = ensureShield(nm);
    }
    if(a){ if(!fixed.armour){ fixed.armour = a; lock.add('armour'); } }
    else if(sh){ fixed.shield = sh; }
    else if(w){ const W = WEAPONS[w]; if(W.t === 'r'){ if(!fixed.ranged){ fixed.ranged = w; lock.add('ranged'); } } else if(W.t === 'g'){ fixed.gren = w; } else if(w === 'shovel'){ fixed.equip.push('shovel'); fixed.melee0 = 'shovel'; } else melees.push(w); }
    else if(e){ fixed.equip.push(e); }
    else fixed.equip.push(n.replace(/ /g, '_'));          // équipement sans effet modélisé (ex. Infernal Brand)
  });
  if(melees.length){ fixed.melee = melees[0]; if(melees[1]) fixed.melee2 = melees[1]; lock.add('melee'); }
  return {fixed, lock};
}
function lockFromText(bk){
  const lock = new Set(), t = bk || '';
  if(/cannot have (any )?battlekit/i.test(t)) ['ranged', 'melee', 'armour', 'shield', 'gren', 'equip'].forEach(s => lock.add(s));
  else if(/cannot have any other battlekit/i.test(t)) ['melee', 'armour', 'shield', 'gren', 'equip'].forEach(s => lock.add(s));
  if(/cannot have shields or any other/i.test(t)) ['ranged', 'melee', 'shield', 'gren'].forEach(s => lock.add(s));
  return lock;
}
function parseUpgrades(list){
  return list.map(t => {
    const kws = []; let eqs = [];
    t = t.replace(/\[kw:([^\]]*)\]/g, (_, k) => { kws.push(...k.split(',').map(s => camel(s.trim())).filter(Boolean)); return ''; }).replace(/\[eq:([^\]]*)\]/g, (_, k) => { eqs = k.split(',').map(s => s.trim()); return ''; });
    const m = /^(.*?)\s*-\s*(\d+)\s*(.*)$/.exec(t); if(!m) return null;
    const lim = /Limit:\s*(\d+)/i.exec(m[3]);
    return {n:m[1].trim(), c:+m[2], lim:lim ? +lim[1] : 0, text:m[3].replace(/^Limit:\s*\d+\s*/i, ''), kws, eqs};
  }).filter(Boolean);
}
const catKey = c => ({ranged:'ranged', melee:'melee', grenade:'gren', armour:'armour', shield:'shield', equipment:'equip'}[c] || c);
function parseRestr(s){
  const m = {}; (s || '').split(',').map(x => x.trim()).filter(Boolean).forEach(x => { const i = x.indexOf(':'); const c = catKey(x.slice(0, i)), nm = x.slice(i + 1); (m[c] = m[c] || new Set()).add(normName(nm)); });
  return m;
}
function buildUnit(f, a){
  // a = [sec, name, cost, avail, mv, r, m, arm, base, kw, img, abil, bk, up, fix, allow, ban]
  const [sec, name, costS, avail, mv, r, m, arm, base, kws, img, abil, bk, up, fix, allow, ban] = a;
  const est = /^~/.test(costS), glory = /G$/.test(String(costS).trim()) ? num(costS) : 0, cost = glory ? 0 : num(costS), [mn, mx] = (() => { const t = (avail || '').trim(); if(/^unlimited/i.test(t)) return [0, 99]; let q = /^(\d+)\s*-\s*(\d+)/.exec(t); if(q) return [+q[1], +q[2]]; q = /^(\d+)/.exec(t); return q ? [+q[1], +q[1]] : [0, 99]; })();
  const kw = [], neg = [];
  (kws || '').split(',').map(s => s.trim()).filter(Boolean).forEach(k => {
    if(/injury|dice/i.test(k)) return; const c = camel(k.replace(/\d+/g, '').trim());
    if(/^negate/.test(c)) neg.push(c.slice(6).toLowerCase()); kw.push(c === 'newAntioch' ? 'antioch' : c);
    const rg = /^regenerate\s*(\d+)/i.exec(k); if(rg) kw.push('regen' + rg[1]);
  });
  const abilList = (abil || '').split(';;').filter(Boolean).map(x => { const i = x.indexOf('::'); return [x.slice(0, i), x.slice(i+2)]; });
  const code = new Set(); abilList.forEach(([n]) => { const c = ABIL_CODE[normName(n).replace(/s$/, '')] || ABIL_CODE[normName(n)]; if(c) code.add(c); });
  if(/^Combat Medic$/.test(name)) code.add('treat');
  const kit = kitItems(fix), lock = new Set([...kit.lock, ...lockFromText(bk)]);
  const def = {id:name, n:name, sec, cost, glory, est, min:mn, max:mx, merc:/Mercenar/i.test(sec), move:num(mv) || 6, fly:/Fly/i.test(mv), r:num(r), m:num(m), arm:num(arm),
    base:num(base) || 25, kw, neg, abil:code, abilList, bk:bk || '', up:parseUpgrades((up || '').split(';;').filter(Boolean)), img:img || '', fixed:kit.fixed, lock:[...lock]};
  def.txt = abilList.map(([n, d]) => n + (d ? ' — ' + d : '')).join(' · ');
  const al = parseRestr(allow), bn = parseRestr(ban); if(Object.keys(al).length) def.allowCat = al; if(Object.keys(bn).length) def.banCat = bn;
  if(def.merc) ['ranged', 'melee', 'armour', 'shield', 'gren', 'equip'].forEach(k => { if(!def.lock.includes(k)) def.lock.push(k); });
  if(/Lion of Jabir/.test(name)) def.lock.push('ranged', 'melee', 'shield', 'gren');
  return def;
}

// Les armureries du compendium contiennent souvent une seconde liste, plus récente, qui répète une partie des lignes.
// Deux lignes sont le même objet si elles ont le même identifiant et la même restriction : la seconde remplace la première,
// à la place de la première. Des restrictions différentes (ex. grenades réservées aux chiens) restent deux offres distinctes.
const ARMOURY_MERGES = [];
const restrictionKey = it => JSON.stringify([it.only || [], it.not || [], !!it.elite, !!it.lug]);
function dedupeArmoury(arm, armId){
  for(const c in arm){
    const at = new Map(), out = [];
    arm[c].forEach(it => {
      const key = it.id + '|' + restrictionKey(it);
      if(!at.has(key)){ at.set(key, out.length); out.push(it); return; }
      const i = at.get(key), old = out[i];
      ARMOURY_MERGES.push({arm:armId, cat:c, n:it.n, from:{c:old.c, lim:old.lim, glory:!!old.glory}, to:{c:it.c, lim:it.lim, glory:!!it.glory}});
      out[i] = it;
    });
    arm[c] = out;
  }
}

function ownArm(F){ if(F._own) return; const o = {}; for(const c in F.arm) o[c] = F.arm[c].map(i => Object.assign({}, i)); F.arm = o; F._own = true; }
function parseCompendium(txt){
  const arms = {}; let cur = null, armLines = null, armId = '';
  for(const raw of txt.split('\n')){
    if(!raw) continue; const p = raw.split('|'), t = p[0];
    if(t === 'F'){ cur = {key:p[1], name:p[2], parent:p[3] || '', rules:[], units:[], arm:null, group:p[3] || p[1]}; FACTIONS[cur.key] = cur; FACTION_ORDER.push(cur.key); }
    else if(t === 'R'){ cur.rules.push(p.slice(1).join('|')); }
    else if(t === 'AD'){ armId = p[1]; armLines = arms[p[1]] = {melee:[], ranged:[], gren:[], armour:[], shield:[], equip:[]}; cur.arm = armLines; }
    else if(t === 'AR'){ cur.arm = arms[p[1]]; }
    else if(t === 'A'){ const c = CAT_MAP[p[1]]; if(c && armLines) armLines[c].push(itemFrom(c, p[2], p[3], p[4], p[5], p[6], p[7], p[8])); }
    else if(t === 'AE'){ if(armLines) dedupeArmoury(armLines, armId); armLines = null; }
    else if(t === 'U'){ cur.units.push(buildUnit(cur, p.slice(1))); }
    else if(t === 'MU'){ p[1].split(';').forEach(k => { const F = FACTIONS[k]; if(F && !F.units.some(u => u.id === p[3])) F.units.push(buildUnit(null, p.slice(2))); }); }
    else if(t === 'AG'){   // objets payés en gloire (exploration, butin)
      const c = CAT_MAP[p[2]]; if(!c) continue;
      p[1].split(';').forEach(k => { const F = FACTIONS[k]; if(!F) return; ownArm(F);
        const isG = /G$/.test(String(p[4])), ex = (F.arm[c] || []).find(i => i.n === p[3]);
        if(!ex || !isG){ const it = itemFrom(c, p[3], String(p[4]).replace(/G$/, ''), p[5], p[6], p[7], p[8], p[9]); it.glory = isG; if(ex && !isG){ ex.c = it.c; ex.lim = it.lim; ex.only = it.only; ex.elite = it.elite; ex.glory = false; } else if(!ex) F.arm[c].push(it); } });
    }
    else if(t === 'RU'){   // améliorations de règle de faction
      p[2] && p[1].split(';').forEach(k => { const F = FACTIONS[k]; if(!F) return; (F.ruleUps = F.ruleUps || []);
        if(!F.ruleUps.some(u => u.n === p[2])) F.ruleUps.push({n:p[2], c:+p[3] || 0, lim:+p[4] || 0, kws:(p[5] || '').split(',').map(x => camel(x.trim())).filter(Boolean), text:p[6] || '', eqs:[], rule:true}); });
    }
    else if(t === 'AB'){ ACTION_DESC[p[1]] = p.slice(3).join('|'); }
    else if(t === 'ABF'){ ABILITY_FULL[p[1]] = p.slice(3).join('|'); if(p[2] === '1') ACTION_DESC[p[1]] = ABILITY_FULL[p[1]]; }
    else if(t === 'GM'){ GMAX[p[1]] = +p[2]; }
    else if(t === 'GU'){ const F = FACTIONS[p[1]]; if(F){ (F.goetic = F.goetic || []).push({n:p[2], c:+p[3] || 0, lim:+p[4] || 0, apply:p[5].split(';'), spell:p[6], cast:p[7] === '1', kind:p[8], text:p.slice(9).join('|')}); } }
    else if(t === 'EQ'){ EQ_INFO[p[1]] = {cat:p[2], desc:p[3], abs:(p.slice(4).join('|') || '').split(';;').filter(Boolean).map(x => { const q = x.split('::'); return {n:q[0], kind:q[1], desc:q.slice(2).join('::')}; })}; }
    else if(t === 'M'){ GLOSS[p[1]] = {mv:p[2], r:p[3], m:p[4], a:p[5], base:p[6], kw:p[7], img:(GLOSS[p[1]] || {}).img || p[8] || ''}; }   // portrait : la première image connue (officielle) l'emporte sur les variantes ajoutées ensuite (photos de joueurs, entrées sans image)
  }
  for(const k of FACTION_ORDER){ const F = FACTIONS[k]; (F.ruleUps || []).forEach(ru => F.units.forEach(u => { if(!u.merc && !u.up.some(x => x.n === ru.n)) u.up.push(Object.assign({}, ru)); })); }
  for(const k of FACTION_ORDER){ FACTIONS[k].units.forEach(u => { u.gmax = GMAX[u.n] || 0; if(ABILITY_FULL[u.n] === undefined && false) {} }); }
  for(const k of FACTION_ORDER){ const F = FACTIONS[k]; if(!F.arm) F.arm = {melee:[], ranged:[], gren:[], armour:[], shield:[], equip:[]}; F.units.forEach(u => { if(!u.img && GLOSS[u.n]) u.img = GLOSS[u.n].img; }); }
}
const hasRule = (fkey, re) => FACTIONS[fkey].rules.some(r => re.test(r));
function fireteamBaseLimit(fkey){
  if(!hasRule(fkey, /fireteam/i)) return 0;
  const rules = FACTIONS[fkey].rules.join(' ');
  const declared = [...rules.matchAll(/(?:up to|include)\s+(\d+)\s+Fireteams?/ig)].map(m => +m[1]);
  if(declared.length) return Math.max(...declared);
  return /fidaiofalamut/.test(fkey) ? 1 : 2;
}
const isMamlukFaris = (fkey, entry) => /mamluk faris/i.test((FACTIONS[fkey].units.find(u => u.id === entry.t) || {}).n || '');
// Fireteams ordinaires (règle de faction, + Mamluk Faris)
function fireteamRegularLimit(fkey, roster=[]){
  const base = fireteamBaseLimit(fkey);
  const hasFaris = roster.some(e => isMamlukFaris(fkey, e));
  if(!base) return hasFaris ? 1 : 0;
  return Math.min(3, base + (hasFaris ? 1 : 0));
}
// Red Brigade, Loyal Hound (v1.1) : 2 Fireteams « chien + non-chien » en plus des Fireteams de New Antioch
const houndTeams = fkey => fkey === 'fc_newantioch_fv_redbrigade' ? 2 : 0;
const FT_LETTERS = 'ABCDE';
function fireteamLimit(fkey, roster=[]){ return fireteamRegularLimit(fkey, roster) + houndTeams(fkey); }
const isHoundTeam = (fkey, roster, ft) => !!ft && houndTeams(fkey) > 0 && FT_LETTERS.indexOf(ft) >= fireteamRegularLimit(fkey, roster);
const isDogEntry = e => /Dog$/.test(e.t || '');

// Actions spéciales d'un modèle : {n, desc} pour chaque capacité de type « Action » du compendium
function actionAbilities(def){
  return (def.abilList || []).map(([n]) => n.replace(/:$/, '').trim()).filter(n => ACTION_DESC[n] !== undefined).map(n => ({n, desc:ACTION_DESC[n], code:ABIL_CODE[normName(n).replace(/s$/, '')] || ABIL_CODE[normName(n)] || ''}));
}
