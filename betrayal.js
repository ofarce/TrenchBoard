'use strict';
// ===== Alliance & Betrayal : scénario All Out War (règles 1.1, p. 14-22) =====
// Initiative, cartes retournées et activations : base commune avec The Looters (looters.js). Ici : le paquet de trahison,
// les alliances, les coups et les ruses, le score et les Hauts Faits. État de la partie : G.betrayal.
const BT_SUIT = {clubs:'♣', diamonds:'♦', hearts:'♥', spades:'♠'};
const BT_CENTRE = {x:24, y:24};
const BT_CORNERS = [{x0:0, x1:12, y0:0, y1:12, n:'haut-gauche'}, {x0:36, x1:48, y0:0, y1:12, n:'haut-droite'}, {x0:0, x1:12, y0:36, y1:48, n:'bas-gauche'}, {x0:36, x1:48, y0:36, y1:48, n:'bas-droite'}];
const BT_CARDS = {
  '2':{coup:['Counter', 'Votre modèle visé par une attaque de mêlée porte l’attaque à la place de l’ennemi.'], ruse:['Misdirection', 'Un tir change de cible : vous choisissez la nouvelle (jamais dans la bande du tireur).']},
  '3':{coup:['Power Play', 'Un joueur qui annonce une alliance doit vous choisir à la place.'], ruse:['Tripwires', 'Le Mouvement d’un modèle sur le point de bouger est divisé par deux.']},
  '4':{coup:['Coup de Grâce', 'Attaque de mêlée sur un modèle à terre avec 3 marqueurs de sang ou plus : il est hors de combat, sans jet.'], ruse:['Revenge', 'Après la perte d’un de vos modèles : +2D à vos attaques contre son tueur jusqu’à la fin du tour.']},
  '5':{coup:['Saboteur', 'Le Mouvement d’un ennemi sur le point de bouger est divisé par deux.'], ruse:['Bad Luck', '-1D à un jet de réussite.']},
  '6':{coup:['Oh No You Don’t', 'Une Retraite est annulée et l’activation du modèle prend fin.'], ruse:['Valuable Lives', 'Fin du tour : 10 ducats par modèle ami mis hors de combat ce tour-ci.']},
  '7':{coup:['Hesitation', 'Une Charge est annulée et l’activation du modèle prend fin.'], ruse:['Malediction', '+2 dés de blessure à votre jet contre un ennemi.']},
  '8':{coup:['Double-cross', 'Vous n’êtes plus allié avec la bande que vous avez nommée.'], ruse:['Bribe', 'Un autre joueur gagne 1 VP.']},
  '9':{coup:['Triple-cross', 'Vous rompez votre alliance, puis formez une alliance mutuelle avec un joueur sans allié.'], ruse:['Bribe', 'Un autre joueur gagne 1 VP.']},
  '10':{coup:['Con', 'Vous volez 1 VP à votre allié mutuel et l’alliance est rompue.'], ruse:['Large Bribe', 'Un autre joueur gagne 2 VP.']},
  'J':{coup:['Sure Thing', '+3D à un jet de réussite.'], ruse:['Good Luck', '+1D à un jet de réussite.']},
  'Q':{coup:['Flee!', 'Un test de moral est raté sans lancer les dés.'], ruse:['Hold On!', 'Une bande avec laquelle vous êtes allié relance son test de moral raté.']},
  'K':{coup:['Greedy Bastard', 'Fin du tour : 2 VP au lieu de 1 pour votre alliance mutuelle, et rien pour l’autre joueur.'], ruse:['Inglorious', 'Un modèle ennemi ne peut plus accomplir de Haut Fait de la partie.']}
};
const BETRAYAL_DEEDS = {
  backstabber:{name:'Backstabber', description:'Mettre hors de combat un ennemi dont la bande est alliée à la vôtre.'},
  capture:{name:'Capture', description:'Un modèle commence et finit un tour debout au centre du champ de bataille (socle sur le point central).'},
  above:{name:'Death From Above', description:'Mettre un ennemi hors de combat avec une attaque de mêlée en Charge plongeante.'},
  lord:{name:'Lord of War', description:'Un même modèle met deux ennemis hors de combat en mêlée pendant un tour.'},
  escape:{name:'No Escape', description:'Charger avec succès un ennemi hors de vue au début de la charge.'},
  reaper:{name:'Reaper', description:'Un même modèle met trois ennemis hors de combat.'},
  sniper:{name:'Sniper', description:'Mettre hors de combat une ÉLITE ennemie avec un tir à longue portée et à couvert.'},
  bravery:{name:'Suicidal Bravery', description:'Charger avec succès deux modèles avec le même mouvement.'},
  trickster:{name:'Trickster', description:'Mettre un ennemi hors de combat avec une attaque influencée par une carte de trahison.'}
};

// ---------- État ----------
const btName = s => `<b style="color:${HUD_COL[s]}">${esc(SETUP[s].name)}</b>`;
const btSides = () => SETUP.map((_, s) => s);
const btLive = s => !G.betrayal.fled[s] && G.units.some(u => u.side === s && !u.dead && !u.escaped);
const btOrder = () => (G.betrayal.order.length ? G.betrayal.order : btSides()).filter(btLive);   // ordre d'initiative du tour
const btHumans = () => btOrder().filter(s => !isAI(s));
const btHand = s => G.betrayal.hands[s];
const btKind = (s, c) => c.suit === G.betrayal.suits[s] ? 'coup' : 'ruse';
const btIs = (rank, kind) => (c, s) => c.rank === rank && btKind(s, c) === kind;
const btCard = c => `${c.rank}${BT_SUIT[c.suit]}`;
const btTitle = (s, c) => `${btCard(c)} ${BT_CARDS[c.rank][btKind(s, c)][0]}`;
const btPartner = s => { const a = allyOf(s); return a !== null && jointAllies(s, a) ? a : null; };
const btHeretic = s => !/ironsultanate|newantioch|trenchpilgrim|processionofthesacred/i.test(SETUP[s].fid);
const btCanAlly = (a, b) => a !== b && btLive(b) && (!G.betrayal.alignment || btHeretic(a) === btHeretic(b));
function btInit(){
  const n = SETUP.length, each = f => Array.from({length:n}, f), suits = lootersShuffle([...LOOTER_SUITS]);   // les quatre As : la couleur de chaque joueur
  G.cardDeck = lootersCardDeck(); G.cardDiscard = [];
  G.betrayal = {suits:suits.slice(0, n), revealed:each(() => false), zones:each(() => null), deck:lootersCardDeck().filter(c => c.rank !== 'A'), discard:[], hands:each(() => []),
    ally:each(() => null), fled:each(() => false), order:[], deployOrder:null, alignment:!!SCN_CFG.alignment, turn:0, window:null, greedy:{}, mute:{}, asked:{}, pledge:{}, proposed:{}, favour:{},
    centreStart:[], aliveStart:[], kills:[], ducats:each(() => 0), seq:null, seqN:0, influence:null, final:false};
}
function btDrawCards(s, n){
  const B = G.betrayal; let got = 0;
  for(; got < n; got++){
    if(!B.deck.length) B.deck = lootersShuffle(B.discard.splice(0));
    if(!B.deck.length) break;
    B.hands[s].push(B.deck.pop());
  }
  return got;
}
function btToast(html){
  const wrap = $('#boardwrap'); if(!wrap) return;
  let el = $('#btToast'); if(!el){ el = document.createElement('div'); el.id = 'btToast'; el.setAttribute('role', 'status'); wrap.append(el); }
  el.innerHTML = html; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
}
function btPlay(s, c, what = ''){
  const B = G.betrayal, h = B.hands[s], k = btKind(s, c), i = h.indexOf(c); if(i >= 0) h.splice(i, 1);
  B.discard.push(c); B.noUndo = true;   // une carte jouée pendant une action ne s'annule pas
  const t = `${btName(s)} joue <b>${btCard(c)}</b> — ${k === 'coup' ? 'Coup' : 'Ruse'} : <b>${BT_CARDS[c.rank][k][0]}</b>`;
  log(`🂠 ${t}. <small>${what || BT_CARDS[c.rank][k][1]}</small>`); btToast(t); btPanel();
}
function btVP(s, n, why){ G.vp[s] = Math.max(0, G.vp[s] + n); log(`${btName(s)} : ${n > 0 ? '+' : ''}${n} VP <small>(${why})</small>`); }

// ---------- Questions : écran partagé entre plusieurs humains ----------
async function btGate(s){ if(btHumans().length > 1) await askFor(s, `Passez l’écran à ${esc(SETUP[s].name)}`, [{label:'C’est moi, continuer', value:1}], 'La suite est secrète : les autres joueurs détournent le regard.'); }
// Propose une carte aux joueurs qui en ont une utilisable maintenant. test(carte, camp) ; ai(camp, carte) → l'IA la joue-t-elle ? Rend {side, card} pour le premier qui joue.
async function btReact(sides, test, text, ai, o = {}){
  for(const s of sides){
    const cards = btHand(s).filter(c => test(c, s)); if(!cards.length) continue;
    if(isAI(s)){ const c = cards.find(x => ai(s, x)); if(c) return {side:s, card:c}; continue; }
    if(o.mutable && G.betrayal.mute[s] === G.turn) continue;
    const mute = o.mutable ? [{label:'Ne plus demander ce tour-ci', value:'mute'}] : [];
    let v = null;
    if(btHumans().length > 1) v = await askFor(s, `${esc(SETUP[s].name)} peut réagir`, [{label:'Passer', value:'no'}, {label:'Voir mes cartes jouables', value:'see'}, ...mute], text);
    if(v === null || v === 'see') v = await askFor(s, `${esc(SETUP[s].name)} : jouer une carte ?`, [...cards.map(c => ({label:btTitle(s, c), value:c})), {label:'Passer', value:'no'}, ...(v === null ? mute : [])], `${text}<br><small>${cards.map(c => `<b>${btTitle(s, c)}</b> : ${BT_CARDS[c.rank][btKind(s, c)][1]}`).join('<br>')}</small>`);
    if(v === 'mute') G.betrayal.mute[s] = G.turn;
    else if(typeof v === 'object') return {side:s, card:v};
  }
  return null;
}
const btEnemies = u => btOrder().filter(s => s !== u.side && !jointAllies(s, u.side));
const btStop = u => { if(G.act && G.act.set.includes(u)) endAct(); };

// ---------- Terrain et déploiement ----------
function btZone(side){
  const z = G.betrayal.zones; if(z[side] != null) return BT_CORNERS[z[side]];
  const free = BT_CORNERS.filter((_, i) => !z.includes(i)), waiting = btSides().filter(s => z[s] == null);
  return free[waiting.indexOf(side)] || BT_CORNERS[side];
}
function btTerrainDraw(){
  const d = btSides().map(side => ({side, card:lootersDraw()})).sort((a, b) => b.card.value - a.card.value);
  G.cardDiscard.push(...d.map(x => x.card)); return d[0].side;
}
const btBlocking = p => isTerrainRuin(p) || p.kind === 'landmark';
function btTerrainError(p){ return btBlocking(p) && rectDist(BT_CENTRE.x, BT_CENTRE.y, p) < 6 ? 'Aucun terrain infranchissable à moins de 6″ du centre du champ de bataille.' : ''; }
// Ruines dévastées sur 48″ : ruines chaînées à 9″ au plus, 3″ entre les pièces, coins de déploiement libres
function btRuinsMap(){
  let best = [], bestScore = -1;
  for(let attempt = 0; attempt < 12; attempt++){
    const pieces = [], order = [...Array(9).fill('building'), ...Array(4).fill('corner'), ...Array(4).fill('difficult'), ...Array(3).fill('dangerous'), ...Array(3).fill('landmark'), ...Array.from({length:7}, () => pick(['difficult', 'dangerous', 'landmark']))];
    for(const kind of order){
      const ruin = isTerrainRuin({kind}), variant = kind === 'difficult' ? randomDifficultVariant() : kind === 'landmark' ? pick(['statue', 'shrine', 'altar']) : null;
      let found = null, score = -Infinity;
      for(let i = 0, ok = 0; i < 400 && ok < 12; i++){
        let w = ruin ? rnd(3.3, 5.3) : kind === 'landmark' ? 1.5 : kind === 'dangerous' ? 1.6 : rnd(2, 3.5), h = ruin ? rnd(3.3, 5.3) : kind === 'dangerous' ? rnd(4, 6) : kind === 'landmark' ? 1.5 : rnd(2, 3.5);
        if(variant === 'crater') w = h = pick([2, 3, 5]);
        else if(variant === 'forest') [w, h] = forestSize();
        const p = {kind, variant, w, h, x:rnd(.4, BW - w - .4), y:rnd(.4, BH - h - .4), turn:Math.floor(Math.random()*4)};
        if(btTerrainError(p) || pieces.some(q => terrainGap(p, q) < 3) || BT_CORNERS.some(z => rectsOverlap(p, {x:z.x0, y:z.y0, w:12, h:12}))) continue;
        const ruins = pieces.filter(isTerrainRuin);
        if(ruin && ruins.length && !ruins.some(q => terrainGap(p, q) <= 9)) continue;
        ok++;
        const near = pieces.length ? Math.min(...pieces.map(q => terrainGap(p, q))) : 0;
        if(near > score){ score = near; found = p; }
      }
      if(found) pieces.push(found);
    }
    const valid = !decimatedTerrainError(pieces, true), total = (valid ? 1000 : 0) + pieces.length;
    if(total > bestScore){ best = pieces; bestScore = total; }
    if(valid && pieces.length === order.length) break;
  }
  return {pieces:best, T:best.flatMap((p, i) => terrainPieceParts(p, i))};
}
async function btDeployment(){
  const B = G.betrayal;
  if(!B.deployOrder){
    const d = btSides().map(side => ({side, card:lootersDraw()})).sort((a, b) => b.card.value - a.card.value);
    G.cardDiscard.push(...d.map(x => x.card)); B.deployOrder = d.map(x => x.side); G.attacker = B.deployOrder[0];
    G.looterCardStage = 'deployment'; G.looterShownCards = d; G.looterCardsDown = new Set(); G.looterActiveSide = null;
    log(`<b>Tirage de déploiement :</b> ${d.map(x => `${esc(SETUP[x.side].name)} ${lootersCardName(x.card)}`).join(' · ')}`); refresh();
  }
  for(const s of B.deployOrder){
    if(B.zones[s] == null){
      const free = BT_CORNERS.map((z, i) => ({label:`Coin ${z.n}`, value:i})).filter(z => !B.zones.includes(z.value));
      const far = i => Math.min(99, ...B.zones.filter(z => z != null).map(z => Math.hypot(BT_CORNERS[z].x0 - BT_CORNERS[i].x0, BT_CORNERS[z].y0 - BT_CORNERS[i].y0)));
      const z = isAI(s) ? free.sort((a, b) => far(b.value) - far(a.value))[0].value : await askFor(s, `${esc(SETUP[s].name)} : choisir une zone`, free, 'Zone de déploiement de 12″ × 12″. Toute la bande s’y déploie, Infiltrateurs compris.');
      B.zones[s] = z; B.revealed[s] = true;
      log(`${btName(s)} choisit le coin ${BT_CORNERS[z].n} et révèle son As : <b>${BT_SUIT[B.suits[s]]}</b>.`);
    }
    G.looterActiveSide = s;
    for(;;){
      const left = G.units.filter(u => u.side === s && !u.reserve && !u.placed && !u.dead); if(!left.length) break;
      if(isAI(s)){ if(!left.map(u => lootersAutoPlace(u)).some(Boolean)) break; }
      else {
        G.deploy = {side:s, queue:[left[0]], rest:left.slice(1)}; G.hint = `Déploiement — ${esc(SETUP[s].name)} : coin ${btZone(s).n}`; refresh();
        await new Promise(r => { G.deploy.done = r; }); G.deploy = null;
        if(G.units.filter(u => left.includes(u) && !u.placed).length === left.length){ log(`<small>Plus de place légale pour ${left.map(u => esc(u.name)).join(', ')}.</small>`); break; }
      }
      refresh();
    }
    for(const u of G.units.filter(u => u.side === s && !u.reserve && !u.placed && !u.dead)){ u.dead = true; u.freed = true; log(`${ulabel(u)} n’a pas trouvé de place et ne participe pas à la bataille.`); }
  }
  G.looterActiveSide = null; refresh();
}

// ---------- Début du tour : cartes, négociation, alliances ----------
async function btAlliancePhase(){
  const B = G.betrayal;
  if(B.turn !== G.turn){
    B.turn = G.turn; B.ally.fill(null); B.greedy = {}; B.asked = {}; B.pledge = {}; B.proposed = {}; B.deadline = 0;
    B.order = G.initiativeCards.map(x => x.side);
    B.aliveStart = alive().map(u => u.id); B.centreStart = alive().filter(btAtCentre).map(u => u.id);
    const live = btOrder();
    for(const s of live){
      const o = live.filter(x => x !== s).map(x => G.vp[x]), n = o.every(v => G.vp[s] > v) ? 1 : o.every(v => G.vp[s] < v) ? 3 : 2;
      btDrawCards(s, n); log(`${btName(s)} pioche ${n} carte(s) de trahison.`);
    }
  }
  B.window = 'alliance'; refresh();
  if(btHumans().length){
    if(!(B.deadline > Date.now())) B.deadline = Date.now() + 180000;   // trois minutes pour négocier
    await btTable('Période d’alliance', () => `Discutez, promettez, marchandez : rien ne vous oblige à tenir parole. Temps restant : <b id="btTimer">${btClock()}</b>.`, 'Passer au vote secret');
  }
  B.window = null;
  // vote secret, puis révélation simultanée
  const votes = {};
  for(const s of btOrder()) if(isAI(s)) votes[s] = btAIVote(s);
  for(const s of btHumans()){
    const t = btOrder().filter(x => btCanAlly(s, x)); if(!t.length){ votes[s] = null; continue; }
    await btGate(s);
    votes[s] = await askFor(s, `${esc(SETUP[s].name)} : écrire un nom`, [...t.map(x => ({label:`${esc(SETUP[x].name)} ${BT_SUIT[B.suits[x]]}`, value:x})), {label:'Aucune alliance', value:null}], 'Vous ne pourrez pas viser les modèles de cette bande ce tour-ci, même si elle ne vous nomme pas en retour.');
  }
  for(const s of btOrder()) B.ally[s] = votes[s] ?? null;
  log(`<b>Alliances :</b> ${btAllianceText()}`); refresh();
  // Power Play : détourner une alliance annoncée
  for(;;){
    const targets = s => btOrder().filter(x => x !== s && B.ally[x] !== null && B.ally[x] !== s && btCanAlly(x, s));
    const r = await btReact(btOrder(), (c, s) => btIs('3', 'coup')(c, s) && targets(s).length, `Alliances annoncées : ${btAllianceText()}.`, () => Math.random() < .7);
    if(!r) break;
    const l = targets(r.side), t = isAI(r.side) ? l.sort((a, b) => G.vp[b] - G.vp[a])[0] : await askFor(r.side, 'Power Play', l.map(x => ({label:esc(SETUP[x].name), value:x})), 'Qui doit s’allier à vous ?');
    btPlay(r.side, r.card, `${esc(SETUP[t].name)} doit s’allier à ${esc(SETUP[r.side].name)}.`); B.ally[t] = r.side; refresh();
  }
  for(const s of btOrder()) if(B.ally[s] === null && !B.ally.includes(s)){ btDrawCards(s, 1); log(`${btName(s)} n’est lié à personne : 1 carte de trahison de plus.`); }
  refresh();
  if(btHumans().length) await askFor(btHumans()[0], 'Alliances révélées', [{label:'Commencer les activations', value:1}], btAllianceText('<br>'));
}
function btAllianceText(sep = ' · '){
  const out = [];
  for(const s of btOrder()){ const a = allyOf(s);
    if(a === null) out.push(`${btName(s)} reste seul`);
    else if(!jointAllies(s, a)) out.push(`${btName(s)} s’allie à ${btName(a)}, sans réciproque`);
    else if(s < a) out.push(`${btName(s)} et ${btName(a)} : alliance mutuelle`); }
  return out.join(sep);
}
const btClock = () => { const s = Math.max(0, Math.ceil((G.betrayal.deadline - Date.now())/1000)); return `${Math.floor(s/60)}:${String(s%60).padStart(2, '0')}`; };
// Table de négociation (début de tour) ou dernières manigances (fin de tour) : chaque humain peut ouvrir sa main
async function btTable(title, sub, done){
  const timed = G.betrayal.window === 'alliance', game = G;
  const tick = timed && setInterval(() => {
    const el = $('#modal:not(.hidden) #btTimer'); if(!el || G !== game) return;
    el.textContent = btClock(); if(game.betrayal.deadline <= Date.now()) [...document.querySelectorAll('#modal button')].pop()?.click();
  }, 500);
  try {
    for(;;){
      if(timed && G.betrayal.deadline <= Date.now()) return;
      const h = btHumans(); if(!h.length) return;
      const v = await askFor(h[0], title, [...h.map(s => ({label:`Cartes de ${esc(SETUP[s].name)} (${btHand(s).length})`, value:s})), {label:done, value:'done'}], `${sub()}<br>${btOrder().map(s => `${btName(s)} ${BT_SUIT[G.betrayal.suits[s]]} : ${G.vp[s]} VP, ${btHand(s).length} carte(s)`).join('<br>')}`);
      if(v === 'done') return;
      await btMenu(v);
    }
  } finally { if(tick) clearInterval(tick); }
}

// ---------- Main d'un joueur : cartes « à tout moment », échanges, pots-de-vin ----------
const btOthers = s => btOrder().filter(x => x !== s);
function btLosses(s){ return G.units.filter(u => u.side === s && u.dead && !u.freed && G.betrayal.aliveStart.includes(u.id)).length; }
function btPlayable(s, c){   // jouable depuis la main, hors réaction à un événement
  const B = G.betrayal, k = btKind(s, c), end = B.window === 'end', a = allyOf(s), p = btPartner(s);
  if(k === 'coup') return c.rank === '8' ? a !== null : c.rank === '9' ? a !== null && btOthers(s).some(x => x !== a && allyOf(x) === null && btCanAlly(s, x)) : c.rank === '10' ? p !== null && G.vp[p] >= 1 : c.rank === 'K' ? end && p !== null && !B.greedy[p] && !B.greedy[s] : false;
  return ['8', '9', '10'].includes(c.rank) ? btOthers(s).length > 0 : c.rank === '6' ? end && btLosses(s) > 0 : c.rank === 'K' ? alive().some(u => u.side !== s && !u.inglorious) : false;
}
async function btChooseSide(s, title, list, sub = ''){ return list.length === 1 ? list[0] : askFor(s, title, list.map(x => ({label:esc(SETUP[x].name), value:x})), sub); }
async function btUse(s, c){
  const B = G.betrayal, k = btKind(s, c), a = allyOf(s);
  if(k === 'coup' && c.rank === '8'){ btPlay(s, c, `${esc(SETUP[s].name)} rompt avec ${esc(SETUP[a].name)}.`); B.ally[s] = null; }
  else if(k === 'coup' && c.rank === '9'){
    const l = btOthers(s).filter(x => x !== a && allyOf(x) === null && btCanAlly(s, x)), t = isAI(s) ? pick(l) : await btChooseSide(s, 'Triple-cross : nouvel allié', l);
    btPlay(s, c, `${esc(SETUP[s].name)} quitte ${esc(SETUP[a].name)} pour une alliance mutuelle avec ${esc(SETUP[t].name)}.`); B.ally[s] = t; B.ally[t] = s;
  }
  else if(k === 'coup' && c.rank === '10'){ btPlay(s, c, `1 VP volé à ${esc(SETUP[a].name)}, alliance rompue.`); G.vp[a]--; G.vp[s]++; B.ally[s] = null; B.ally[a] = null; }
  else if(k === 'coup' && c.rank === 'K'){ btPlay(s, c); B.greedy[s] = true; }
  else if(['8', '9', '10'].includes(c.rank)){
    const n = c.rank === '10' ? 2 : 1, t = await askFor(s, `Offrir ${n} VP`, [...btOthers(s).map(x => ({label:esc(SETUP[x].name), value:x})), {label:'Annuler', value:null}], 'Ces points viennent de la carte, pas de votre score.');
    if(t === null) return false;
    btPlay(s, c); btVP(t, n, BT_CARDS[c.rank].ruse[0]); btFavour(t, s, n);
  }
  else if(c.rank === '6'){ const n = btLosses(s) * 10; btPlay(s, c, `${n} ducats pour ${esc(SETUP[s].name)}.`); B.ducats[s] += n; }
  else if(c.rank === 'K'){
    const l = alive().filter(u => u.side !== s && !u.inglorious).sort((x, y) => x.side - y.side || y.cost - x.cost);
    const u = isAI(s) ? l.sort((x, y) => y.cost - x.cost)[0] : await askFor(s, 'Inglorious : choisir un ennemi', [...l.map(x => ({label:`${esc(x.name)} (${esc(SETUP[x.side].name)})`, value:x})), {label:'Annuler', value:null}], 'Ce modèle n’accomplira plus aucun Haut Fait.');
    if(!u) return false;
    btPlay(s, c, `${esc(u.name)} n’accomplira plus aucun Haut Fait.`); u.inglorious = true;
  }
  return true;
}
const btFavour = (ai, from, n) => { const F = G.betrayal.favour; F[`${ai}:${from}`] = (F[`${ai}:${from}`] || 0) + n; };   // l'IA se souvient des cadeaux
async function btTrade(s){
  const pickCard = (who, title, extra, sub) => askFor(who, title, [...btHand(who).map(c => ({label:btTitle(who, c), value:c})), ...extra], sub);
  const t = await btChooseSide(s, 'Avec qui ?', btOthers(s)), mine = await pickCard(s, 'Quelle carte donnez-vous ?', [{label:'Annuler', value:null}], `Pour ${esc(SETUP[t].name)}. Sa couleur est ${BT_SUIT[G.betrayal.suits[t]]} : la même carte peut y devenir un coup.`);
  if(!mine) return;
  const swap = btHand(t).length ? await askFor(s, 'Don ou échange ?', [{label:'Donner la carte', value:false}, {label:'Demander une carte en retour', value:true}], '') : false;
  const give = (from, to, c) => { btHand(from).splice(btHand(from).indexOf(c), 1); btHand(to).push(c); };
  if(!swap){ give(s, t, mine); btFavour(t, s, 1); log(`${btName(s)} donne une carte de trahison à ${btName(t)}.`); return; }
  let back;
  if(isAI(t)) back = btHand(t).find(c => !btPlayable(t, c)) || btHand(t)[0];
  else { await btGate(t); back = await pickCard(t, `${esc(SETUP[s].name)} propose un échange`, [{label:'Refuser', value:null}], `Vous recevriez <b>${btTitle(t, mine)}</b> : ${BT_CARDS[mine.rank][btKind(t, mine)][1]}<br>Choisissez la carte à donner en retour.`); await btGate(s); }
  if(!back){ log(`${btName(t)} refuse l’échange de ${btName(s)}.`); return; }
  give(s, t, mine); give(t, s, back); log(`${btName(s)} et ${btName(t)} échangent une carte de trahison.`);
}
async function btMenu(s){
  await btGate(s);
  for(;;){
    const B = G.betrayal, h = btHand(s), play = h.filter(c => btPlayable(s, c)), talk = B.window === 'alliance' ? btOthers(s).filter(x => isAI(x) && btCanAlly(s, x) && !B.proposed[`${s}:${x}`]) : [];
    const v = await askFor(s, `Cartes de ${esc(SETUP[s].name)}`, [...play.map(c => ({label:`Jouer ${btTitle(s, c)}`, value:{c}})), ...talk.map(x => ({label:`Proposer une alliance à ${esc(SETUP[x].name)}`, value:{ask:x}})),
      ...(h.length && btOthers(s).length ? [{label:'Céder ou échanger une carte', value:'trade'}] : []), ...(G.vp[s] > 0 && btOthers(s).length ? [{label:'Offrir des VP', value:'vp'}] : []), {label:'Fermer', value:'close'}],
      `Votre couleur : <b>${BT_SUIT[B.suits[s]]}</b> · ${G.vp[s]} VP${allyOf(s) !== null ? ` · allié à ${btName(allyOf(s))}` : ''}<ul class="bt-hand">${h.map(c => `<li class="${btKind(s, c)}"><b>${btCard(c)}</b><span><b>${btKind(s, c) === 'coup' ? 'Coup' : 'Ruse'} · ${BT_CARDS[c.rank][btKind(s, c)][0]}</b><br>${BT_CARDS[c.rank][btKind(s, c)][1]}</span></li>`).join('') || '<li>Aucune carte en main.</li>'}</ul><small>Les cartes liées à un événement (attaque, jet, mouvement, moral) vous sont proposées au bon moment.</small>`);
    if(v === 'close') return;
    if(v === 'trade') await btTrade(s);
    else if(v === 'vp'){
      const t = await btChooseSide(s, 'Offrir des VP à', btOthers(s)), n = await askFor(s, `Combien de VP pour ${esc(SETUP[t].name)} ?`, spendButtons(Math.min(9, G.vp[s])), 'Ces points quittent votre score pour de bon, même si la promesse n’est pas tenue.');
      if(n){ G.vp[s] -= n; G.vp[t] += n; btFavour(t, s, n*2); log(`${btName(s)} offre ${n} VP à ${btName(t)}.`); }
    }
    else if(v.ask !== undefined){
      const t = v.ask, yes = B.pledge[t] === undefined && Math.random() < .55 + .15*(B.favour[`${t}:${s}`] || 0) - .08*(G.vp[s] - G.vp[t]); B.proposed[`${s}:${t}`] = true;
      if(yes) B.pledge[t] = s;
      log(`${btName(t)} ${yes ? 'accepte' : 'décline'} l’alliance proposée par ${btName(s)}. <small>${yes ? 'Reste à voir si la parole sera tenue.' : ''}</small>`);
      await askFor(s, esc(SETUP[t].name), [{label:'Bien', value:1}], yes ? '« Marché conclu. Écrivez notre nom, nous écrirons le vôtre. »' : '« Pas cette fois. »');
    }
    else await btUse(s, v.c);
    if(G.act){ G.mode = null; G.reachCells = []; }
    if(typeof GAME_UNDO !== 'undefined') GAME_UNDO.length = 0;   // un marché conclu ne s'annule pas
    refresh();
  }
}
// Bouton « Mes cartes » : seulement quand le jeu attend un humain
const btCanOpen = () => betrayalActive() && G.phase === 'play' && !G.busy && !G.cmdLock && !!(G.waitSelect || G.act && !G.act.done && !isAI(G.act.unit.side));
async function btOpenMenu(s){ if(!btCanOpen() || isAI(s) || !btLive(s)) return; G.busy = true; refresh(); try { await btMenu(s); } finally { G.busy = false; refresh(); } }

// ---------- IA ----------
function btAIVote(s){
  const B = G.betrayal, l = btOrder().filter(x => btCanAlly(s, x)); if(!l.length) return null;
  if(B.pledge[s] === undefined){ const mate = l.find(x => isAI(x) && B.pledge[x] === undefined); if(mate !== undefined && Math.random() < .5){ B.pledge[s] = mate; B.pledge[mate] = s; } }
  if(B.pledge[s] !== undefined && btCanAlly(s, B.pledge[s])) return Math.random() < .8 ? B.pledge[s] : null;   // une parole sur cinq n'est pas tenue
  return Math.random() < .35 ? l.sort((a, b) => (B.favour[`${s}:${b}`] || 0) - (B.favour[`${s}:${a}`] || 0) || G.vp[a] - G.vp[b])[0] : null;
}
async function btAIAnytime(s){
  for(const c of [...btHand(s)]){
    if(!btPlayable(s, c)) continue;
    const k = btKind(s, c), alone = allyOf(s) !== null && btPartner(s) === null;
    const go = c.rank === 'K' || c.rank === '6' || k === 'coup' && (['8', '9'].includes(c.rank) ? alone : c.rank === '10' && G.betrayal.window === 'end' && !G.betrayal.greedy[s]);
    if(go) await btUse(s, c);
  }
}
const btGoal = () => ({cx:BT_CENTRE.x, cy:BT_CENTRE.y, x:BT_CENTRE.x - 3, y:BT_CENTRE.y - 3, w:6, h:6});

// ---------- Réactions : jets, blessures, moral (appelées par engine.js et actions.js) ----------
async function btLuck(u, o){
  const out = {mod:0, notes:[]}; if(G.phase !== 'play') return out;
  const B = G.betrayal, what = esc(o.label || 'Jet de réussite');
  for(const s of btOrder()){
    const own = s === u.side || jointAllies(s, u.side);
    for(;;){
      const r = await btReact([s], (c, x) => own ? c.rank === 'J' : btIs('5', 'ruse')(c, x), `${ulabel(u)} va lancer les dés : <b>${what}</b>${o.opp ? ` contre ${ulabel(o.opp)}` : ''}.`,
        () => own ? (o.attack ? Math.random() < .5 : o.risky && Math.random() < .15) : o.attack && o.opp && o.opp.side === s && Math.random() < .6, {mutable:true});
      if(!r) break;
      const n = own ? (btKind(s, r.card) === 'coup' ? 3 : 1) : -1, name = BT_CARDS[r.card.rank][btKind(s, r.card)][0];
      btPlay(s, r.card, `${modStr(n)} au jet de ${esc(u.name)}.`); out.mod += n; out.notes.push(`${name} ${modStr(n)}`); if(o.attack) B.influence = u.id;
      if(isAI(s)) break;
    }
  }
  return out;
}
function btNatural(u, r){ if(G.phase === 'play' && btLive(u.side) && (r.total === 2 || r.total === 12) && btDrawCards(u.side, 1)){ log(`${btName(u.side)} : ${r.total} naturel, 1 carte de trahison.`); btPanel(); } }
async function btMalediction(att, t){
  if(!att || G.phase !== 'play' || att.side === t.side || !btLive(att.side)) return false;
  const r = await btReact([att.side], btIs('7', 'ruse'), `${ulabel(att)} va lancer le jet de blessure contre ${ulabel(t)}.`, () => true); if(!r) return false;
  btPlay(r.side, r.card, `+2 dés de blessure contre ${esc(t.name)}.`); G.betrayal.influence = att.id; return true;
}
const btIsAttack = w => !['terrain', 'effect'].includes(w.t);
async function btRevenge(att, t, w){
  if(G.phase !== 'play' || att.dead || !btIsAttack(w) || !btLive(t.side)) return;
  const r = await btReact([t.side], btIs('4', 'ruse'), `${ulabel(att)} vient de mettre ${ulabel(t)} hors de combat.`, () => true); if(!r) return;
  btPlay(r.side, r.card, `+2D contre ${esc(att.name)} jusqu’à la fin du tour.`); (att.btRevenge = att.btRevenge || {})[r.side] = G.turn;
}
async function btFlee(s){
  const r = await btReact(btOrder().filter(x => x !== s), btIs('Q', 'coup'), `${btName(s)} va passer un test de moral.`, x => !jointAllies(x, s)); if(!r) return false;
  btPlay(r.side, r.card, `Le test de moral de ${esc(SETUP[s].name)} est raté.`); return true;
}
async function btHoldOn(s){
  const r = await btReact(btOrder().filter(x => allyOf(x) === s), btIs('Q', 'ruse'), `${btName(s)}, votre allié, vient de rater son test de moral.`, x => jointAllies(x, s)); if(!r) return false;
  btPlay(r.side, r.card, `${esc(SETUP[s].name)} relance son test de moral.`); return true;
}
function btFled(s){ const B = G.betrayal; B.fled[s] = true; B.ally[s] = null; B.ally.forEach((a, i) => { if(a === s) B.ally[i] = null; }); B.discard.push(...B.hands[s].splice(0)); }
function btEndActivation(set){ set.forEach(u => { u.tripped = false; }); G.betrayal.influence = null; }

// ---------- Réactions : mouvements ----------
const btTripTest = (c, s) => btIs('3', 'ruse')(c, s) || btIs('5', 'coup')(c, s);
const btTripKey = (u, kind) => `${u.id}:${kind}`;
const btTripPending = (u, kind) => G.phase === 'play' && !u.tripped && !G.betrayal.asked[btTripKey(u, kind)] && btEnemies(u).some(s => btHand(s).some(c => btTripTest(c, s)));
async function btTrip(u, kind){   // Tripwires, Saboteur : une seule question par mouvement
  if(!btTripPending(u, kind)) return; G.betrayal.asked[btTripKey(u, kind)] = true;
  const r = await btReact(btEnemies(u), btTripTest, `${ulabel(u)} est sur le point de bouger (${{move:'Déplacement', dash:'Dash', charge:'Charge', retreat:'Retraite'}[kind]}, Mouvement ${unitMove(u)}″).`, () => Math.random() < (kind === 'charge' ? .7 : .4));
  if(r){ btPlay(r.side, r.card, `Le Mouvement de ${esc(u.name)} est divisé par deux.`); u.tripped = true; }
}
{
  const move = doMoveTo, charge = doCharge, dash = doDashRoll, attack = resolveAttack, aiGo = aiMove, aiAct = aiRun, cards = lootersRenderCards, uiMode = UI.mode;
  doMoveTo = async function(u, k, R, mode){
    if(!betrayalActive()) return move(u, k, R, mode);
    if(mode === 'retreat' && canRetreat(u) && cellOK(u, R, k, moveBudget(u, mode), 'retreat')){
      const r = await btReact(btEnemies(u), btIs('6', 'coup'), `${ulabel(u)} va battre en retraite.`, s => engagedWith(u).some(e => e.side === s));
      if(r){ btPlay(r.side, r.card, `La Retraite de ${esc(u.name)} est annulée et son activation prend fin.`); u.used.move = true; u.tripped = false; btStop(u); return true; }
    }
    const ok = await move(u, k, R, mode); if(ok) u.tripped = false; return ok;
  };
  doCharge = async function(u, t){
    if(!betrayalActive()) return charge(u, t);
    const r = await btReact(btEnemies(u), btIs('7', 'coup'), `${ulabel(u)} charge ${ulabel(t)}.`, s => s === t.side || Math.random() < .2);
    if(r){ btPlay(r.side, r.card, `La Charge de ${esc(u.name)} est annulée et son activation prend fin.`); u.used.move = true; btStop(u); return false; }
    await btTrip(u, 'charge');
    u.btBlind = foes(u).filter(e => !hasLOS(u, e)).map(e => e.id);   // No Escape
    try { return await charge(u, t); } finally { u.tripped = false; }
  };
  doDashRoll = async function(u){ const ok = await dash(u); if(ok && betrayalActive()) await btTrip(u, 'dash'); return ok; };
  aiMove = async function(u, d){ if(betrayalActive() && !d) await btTrip(u, 'move'); return aiGo(u, d); };
  aiRun = async function(set){ if(betrayalActive()) await btAIAnytime(set[0].side); return aiAct(set); };
  UI.mode = function(type){   // le joueur doit connaître son Mouvement avant de choisir sa case
    const u = G && G.cur;
    if(betrayalActive() && !G.busy && G.act && u && ['move', 'retreat'].includes(type) && btTripPending(u, type)) return this.run(() => btTrip(u, type)).then(() => uiMode.call(this, type));
    return uiMode.call(this, type);
  };
  lootersRenderCards = function(){ cards(); if(betrayalActive()) btPanel(); };
  // ---------- Réactions : attaques ----------
  resolveAttack = async function(att, tgt, wid, o = {}){
    if(!betrayalActive() || G.phase !== 'play') return attack(att, tgt, wid, o);
    const B = G.betrayal, before = {seq:B.seq, influence:B.influence}; B.seq = ++B.seqN; B.influence = o.btPlayed ? att.id : null;   // seq : 1 VP par attaque, même si un Blast fait plusieurs morts
    try {
      if(!o.btPlayed){
        if(o.melee){
          if(tgt.down && bTot(tgt) >= 3 && tgt.side !== att.side){
            const r = await btReact(btOrder().filter(s => s !== tgt.side), btIs('4', 'coup'), `${ulabel(att)} attaque ${ulabel(tgt)}, à terre avec ${bTot(tgt)} marqueurs de sang.`, s => !jointAllies(s, tgt.side));
            if(r){
              btPlay(r.side, r.card, `${esc(tgt.name)} est hors de combat, sans jet.`); B.influence = att.id; tgt.toughUsed = true; slashFx(att, tgt);
              await applyInjury(tgt, 'ooa', att);
              if(tgt.dead){ noteKill(att, tgt, WEAPONS[wid], {melee:true}); await btRevenge(att, tgt, WEAPONS[wid]); if(typeof courtOnKill === 'function') courtOnKill(att, tgt); }
              return 'hit';
            }
          }
          if(tgt.side !== att.side && !tgt.noAtk && tgt.melee && tgt.melee.length && btLive(tgt.side)){
            const r = await btReact([tgt.side], btIs('2', 'coup'), `${ulabel(att)} attaque ${ulabel(tgt)} en mêlée.`, () => true);
            if(r){
              btPlay(r.side, r.card, `${esc(tgt.name)} frappe à la place de ${esc(att.name)}.`);
              const w = tgt.melee.length < 2 ? tgt.melee[0] : isAI(tgt.side) ? [...tgt.melee].sort((a, b) => meleeScore(b) - meleeScore(a))[0] : await askFor(tgt.side, `Arme de ${esc(tgt.name)}`, tgt.melee.map(id => ({label:WEAPONS[id].n, value:id})), 'Counter : une attaque.');
              await resolveAttack(tgt, att, w, {melee:true, btPlayed:true}); return 'miss';
            }
          }
        } else if(tgt.side !== att.side){
          const reach = o.pistolMelee ? 1 : WEAPONS[wid].range, l = alive().filter(t => t !== tgt && t.side !== att.side && edge(att, t) <= reach + 1e-6 && hasLOS(att, t) && !isHidden(t));
          const test = (c, s) => btIs('2', 'ruse')(c, s) && l.length && (s !== att.side || l.some(t => !mayAttack(att, t)));   // le tireur n'a intérêt à la jouer que pour viser un allié
          const r = await btReact(btOrder(), test, `${ulabel(att)} tire sur ${ulabel(tgt)}.`, s => s === tgt.side && l.some(t => t.side !== s));
          if(r){
            const t = isAI(r.side) ? l.filter(x => x.side !== r.side).sort((a, b) => b.cost - a.cost)[0] : await askFor(r.side, 'Misdirection : nouvelle cible', l.map(x => ({label:`${esc(x.name)} (${esc(SETUP[x.side].name)})`, value:x})), 'Modèles à portée et en vue du tireur.');
            btPlay(r.side, r.card, `Le tir de ${esc(att.name)} vise désormais ${esc(t.name)}.`); B.influence = att.id; tgt = t;
          }
        }
      }
      if(tgt.btRevenge && tgt.btRevenge[att.side] === G.turn) B.influence = att.id;
      return await attack(att, tgt, wid, o);
    } finally { B.seq = before.seq; B.influence = before.influence; }
  };
}

// ---------- Hauts Faits et score ----------
const btAtCentre = u => !u.down && !u.dead && Math.hypot(u.x - BT_CENTRE.x, u.y - BT_CENTRE.y) <= u.r;
const btDeedTaken = key => btSides().some(s => G.deeds[`betrayal:${s}:${key}`]);   // v1.1 (p. 78) : une fois par partie, pour la première bande
function btDeed(key, side, u){
  const d = BETRAYAL_DEEDS[key]; if(!d || G.phase !== 'play' || btDeedTaken(key)) return false;
  if(u && u.inglorious){ log(`<small>${esc(u.name)} est marqué par Inglorious : pas de Haut Fait ${d.name}.</small>`); return false; }
  G.deeds[`betrayal:${side}:${key}`] = {turn:G.turn};
  log(`<b class="crit">★ Haut Fait — ${d.name}</b> : ${btName(side)}, +1 VP en fin de partie.`);
  if(typeof queueDeedBanner === 'function') queueDeedBanner(d, side); return true;
}
async function btDeclareAbove(side){ if(G.phase !== 'play' || G.busy || btDeedTaken('above')) return; btDeed('above', side); refresh(); }
function btOnCharge(u, targets){
  if(u.dead || u.down) return; const l = targets.filter(t => !t.dead && t.side !== u.side && edge(u, t) <= 1.000001);
  if(new Set(l.map(t => t.id)).size >= 2) btDeed('bravery', u.side, u);
  if(l.some(t => (u.btBlind || []).includes(t.id))) btDeed('escape', u.side, u);
}
function btOnKill(att, t, w, o){
  if(G.phase !== 'play' || att.side === t.side || !btIsAttack(w)) return;
  const B = G.betrayal; B.kills.push({side:att.side, att:att.id, melee:!!o.melee, seq:B.seq ?? `k${++B.seqN}`});
  att.btKills = (att.btKills || 0) + 1;
  if(allyOf(t.side) === att.side) btDeed('backstabber', att.side, att);
  if(B.influence === att.id) btDeed('trickster', att.side, att);
  if(att.btKills >= 3) btDeed('reaper', att.side, att);
  if(o.melee && B.kills.filter(k => k.att === att.id && k.melee).length >= 2) btDeed('lord', att.side, att);
  if(!o.melee && ['r', 'g'].includes(w.t) && t.kw.has('elite') && o.long && o.cover) btDeed('sniper', att.side, att);
}
async function btEndTurn(){
  const B = G.betrayal; B.window = 'end'; refresh();
  for(const s of btOrder()) if(isAI(s)) await btAIAnytime(s);
  if(btHumans().some(s => btHand(s).some(c => btPlayable(s, c)))) await btTable(`Fin du tour ${G.turn}`, () => 'Dernières manigances avant de compter les points.', 'Compter les points');
  B.window = null;
}
function btScoreTurn(){
  const B = G.betrayal, near = (s, d) => alive(s).filter(u => Math.hypot(u.x - BT_CENTRE.x, u.y - BT_CENTRE.y) - u.r <= d).length, hold = btSides().map(s => near(s, 3));
  for(const u of alive()) if(B.centreStart.includes(u.id) && btAtCentre(u)) btDeed('capture', u.side, u);
  const joint = btSides().map(btPartner);
  for(const s of btOrder()){
    if(joint[s] !== null && !B.greedy[joint[s]]) btVP(s, B.greedy[s] ? 2 : 1, B.greedy[s] ? 'Greedy Bastard' : 'alliance mutuelle');
    const k = new Set(B.kills.filter(x => x.side === s).map(x => x.seq)).size; if(k) btVP(s, k, `${k} attaque(s) mettant un ennemi hors de combat`);
    if(near(s, 6)) btVP(s, 2, 'présence à 6″ du centre');
    if(hold[s] && hold.every((n, x) => x === s || n < hold[s])) btVP(s, 3, 'plus de modèles à 3″ du centre');
  }
  log(`<b>Alliance & Betrayal — VP</b> : ${btSides().map(s => `${esc(SETUP[s].name)} ${G.vp[s]}`).join(' · ')}`);
  B.kills = []; B.ally.fill(null); B.greedy = {};   // les alliances ne durent qu'un tour
}
function btFinalScore(){
  const B = G.betrayal; if(B.final) return; B.final = true;
  for(const s of btSides()){ const n = Object.keys(BETRAYAL_DEEDS).filter(k => G.deeds[`betrayal:${s}:${k}`]).length; if(n) btVP(s, n, 'Hauts Faits'); if(B.ducats[s]) log(`${btName(s)} : ${B.ducats[s]} ducats gagnés (Valuable Lives).`); }
}

// ---------- Affichage ----------
function btPanel(){   // sous les cartes d'initiative : couleur, main et alliance de chaque bande
  const panel = $('#looter-initiative'); if(!panel || !betrayalActive()) return;
  let el = $('#btPanel'); if(!el){ el = document.createElement('div'); el.id = 'btPanel'; }
  const B = G.betrayal, open = btCanOpen();
  const html = btSides().map(s => { const a = allyOf(s), suit = B.revealed[s] ? BT_SUIT[B.suits[s]] : '?';
    const link = B.fled[s] ? 'en fuite' : a === null ? 'sans allié' : `${jointAllies(s, a) ? '⇄' : '→'} ${esc(SETUP[a].name)}`;
    return `<div class="bt-row"><b class="bt-suit ${/[♥♦]/.test(suit) ? 'red' : ''}">${suit}</b><span style="color:${HUD_COL[s]}">${esc(SETUP[s].name)}<small>${btHand(s).length} carte(s) · ${link}</small></span>${isAI(s) || B.fled[s] || G.phase !== 'play' ? '' : `<button type="button" onclick="btOpenMenu(${s})" ${open ? '' : 'disabled'} aria-label="Cartes de ${esc(SETUP[s].name)}">Mes cartes</button>`}</div>`; }).join('');
  if(el._h !== html){ el.innerHTML = html; el._h = html; }
  if(el.parentNode !== panel) panel.append(el);
}
function btDraw(){   // plateau 2D et sol de la vue 3D
  const c = [px(BT_CENTRE.x), px(BT_CENTRE.y)]; ctx.save();
  for(const [r, col] of [[6, 'rgba(232,210,122,.75)'], [3, 'rgba(255,120,90,.9)']]){ ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.setLineDash([9, 6]); ctx.beginPath(); ctx.arc(...c, px(r), 0, 7); ctx.stroke(); }
  ctx.setLineDash([]); ctx.lineWidth = 3; ctx.strokeStyle = '#ffe9a8'; ctx.beginPath(); for(const [dx, dy] of [[.6, 0], [0, .6]]){ ctx.moveTo(c[0] - px(dx), c[1] - px(dy)); ctx.lineTo(c[0] + px(dx), c[1] + px(dy)); } ctx.stroke();
  if(G.phase === 'terrain' || G.phase === 'deploy'){ ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,.45)'; for(const z of BT_CORNERS) ctx.strokeRect(px(z.x0), px(z.y0), px(12), px(12)); }
  ctx.restore();
}
