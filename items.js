'use strict';
// ===== Effets des objets (équipements) : tout ce qui n'était pas pris en compte quand l'objet était équipé =====

const hasIt = (u, rx) => (u.items || []).some(i => rx.test(i));
const cntIt = (u, rx) => (u.items || []).filter(i => rx.test(i)).length;

function itemsMakeUnit(u, e){
  if(hasIt(u, /^Hashashin Leaf$/)){ u.kw.add('strong'); u.strong = true; u.heavy = false; }              // Enhanced Strength (consommée au déploiement)
  if(hasIt(u, /^Elix[ie]r of Al-Khidr$/) && !u.kw.has('artificial')) u.kw.add('tough');                    // Fountain of Life
  if(hasIt(u, /^Anfarro/)) u.mD += 1;                                                                        // Token of Honour : +1D en mêlée
  if(hasIt(u, /^Holy Smoke$/)){ u.kw.add('negateFear'); u.holySmoke = true; }                               // Chemical Incense
  if(hasIt(u, /^Wind Amulet$/)) u.wind = true;
  if(hasIt(u, /^Alchemical Fire$/)) u.alchFire = true;
  if(hasIt(u, /^Broken Crown$/)) u.crown = true;
  if(hasIt(u, /^Standard of Mammon$/)) u.standardMammon = true;
  if(hasIt(u, /^Hellbound Soul Contract$/)) u.soulContract = true;
  if(hasIt(u, /^Binoculars$/)) u.binoc = true;
  if(hasIt(u, /^Cloak of Alamut$/)) u.cloak = true;
  if(hasIt(u, /^Urn of Bitter Ashes$/)) u.urn = true;
  if(hasIt(u, /^Compound Eyes Helmet$/)) u.cEyes = true;
  u.devotees = cntIt(u, /^Grail Devotee$/);
  if(typeof itemsMakeUnit2 === 'function') itemsMakeUnit2(u, e);
  if(typeof courtItemsMakeUnit === 'function') courtItemsMakeUnit(u, e);
}

// Standard of Mammon : un ennemi à terre à 1'' ne peut pas se relever
const standBlocked = x => foes(x).some(f => f.standardMammon && !f.dead && edge(f, x) <= 1);
// Standard of Mammon : après une charge terminée à 1'' d'un porteur, jet de réussite ou le chargeur tombe
async function itemsAfterCharge(u){
  if(!foes(u).some(f => f.standardMammon && !f.dead && edge(f, u) <= 1)) return;
  log(`<small>Standard of Mammon : ${u.name} termine sa charge près de l'étendard.</small>`);
  const res = await successRoll(u, {label:'Kneel Before Me', noEnd:true});
  if(res === 'fail'){ u.down = true; u.fort = false; fx(u.x, u.y, 'À terre', '#fa4'); log(`<b>${ulabel(u)} s'agenouille devant l'étendard : à terre.</b>`); if(G.act && G.act.set.includes(u)) endAct(); }
}
// Hellbound Soul Contract : à la mort, +1 marqueur de sang sur chaque ennemi à 1'' (sauf Negate Fire)
async function itemsOnDeath(t){
  if(!t.soulContract) return;
  for(const e of foes(t).filter(e => edge(t, e) <= 1 && !e.neg.has('fire'))){ await giveBlood(t, e, 1); }
  log(`<small>Fiery Exodus : ${t.name} projette des flammes infernales sur les ennemis à 1''.</small>`);
}
// Broken Crown : à l'activation, +1 infection sur chaque ennemi à 1''
function itemsActivationStart(x){
  if(!x.crown) return;
  foes(x).filter(e => edge(x, e) <= 1).forEach(e => { e.inf = Math.min(6, (e.inf || 0) + 1); fx(e.x, e.y, '+🦠', '#9c4'); log(`<small>Locus of Despair : ${e.name} reçoit 1 marqueur d'infection.</small>`); });
}
// Found Guilty (v1.1) : +1 marqueur de sang après le jet de blessure du Gavel of Justice ou de Divine Judgement, même sans effet, si la cible appartient à une bande Fallen
const isFallenSide = s => /hereticlegion|hereticnaval|courtofthesevenheadedserpent|cultoftheblackgrail/.test((SETUP[s] || {}).fid || '');
async function itemsAfterWeaponInjury(att, t, w){
  if(w && /^(Gavel of Justice|Divine Judgement)$/.test(w.n) && !t.dead && isFallenSide(t.side)){ await giveBlood(att, t, 1); log(`<small>Found Guilty : +1 marqueur de sang sur ${t.name}.</small>`); }
}

// Wind Amulet : une fois par partie, +3'' de mouvement pour l'activation
function itemsSpecials(u){
  const o = [];
  if(u.wind && !u.windUsed) o.push({key:'ex:it:wind', n:'Wind Amulet (+3″)', tip:'Une fois par partie : +3″ au Mouvement jusqu’à la fin de l’activation.', used:false, coded:true});
  return o;
}
async function itemsRun(u, key){
  if(key !== 'ex:it:wind') return itemsRun2(u, key);
  if(key === 'ex:it:wind'){ u.windUsed = true; u.windBonus = 3; note(u, 'Wind Amulet'); log(`${ulabel(u)} utilise son Wind Amulet : +3″ de mouvement.`); fx(u.x, u.y, '+3″', '#9cf'); if(G.mode && G.mode.type === 'move') setReach(u, 'move'); }
}
