// Emberfall Duels — match state, turn flow, combat and the Warden's brain.
// Pure logic: no DOM here. main.js renders the state and feeds it moves;
// every rule that decides who wins lives in this file.

import { SUITS, buildDeck } from './cards.js';

export const LANES = 3;
export const MAX_ENERGY = 6;
export const HAND_LIMIT = 7;

export function seededRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function duelist(name, deck, life) {
  return { name, deck, hand: [], lanes: [null, null, null], life, maxLife: life, energy: 0, fatigue: 0 };
}

export function createMatch({ seed = 1, difficulty = 'standard' } = {}) {
  const rng = seededRng(seed);
  const foeLife = difficulty === 'brutal' ? 24 : difficulty === 'casual' ? 16 : 20;
  const state = {
    rng, difficulty, round: 1, phase: 'player', // player | foe | over
    you: duelist('You', buildDeck(rng), 20),
    foe: duelist('The Warden', buildDeck(rng), foeLife),
    log: [], winner: null, lastEvents: [],
  };
  drawCards(state, state.you, 4);
  drawCards(state, state.foe, difficulty === 'brutal' ? 5 : 4);
  startTurn(state, state.you);
  note(state, `Round 1 — your move. Spend energy, fill lanes, then End Turn (Space).`);
  return state;
}

export function note(state, text) {
  state.log.unshift(text);
  if (state.log.length > 30) state.log.pop();
}

export function drawCards(state, who, count) {
  for (let i = 0; i < count; i++) {
    if (who.deck.length === 0) {
      who.fatigue += 1;
      who.life -= who.fatigue;
      note(state, `${who.name} is out of cards — fatigue burns for ${who.fatigue}.`);
      continue;
    }
    const card = who.deck.pop();
    if (who.hand.length < HAND_LIMIT) who.hand.push(card);
    else note(state, `${who.name}'s hand is full — ${card.name} burns away.`);
  }
}

function startTurn(state, who) {
  who.energy = Math.min(state.round, MAX_ENERGY);
  for (const card of who.lanes) if (card) card.justPlayed = false;
}

export function canPlay(state, who, card, lane) {
  return state.phase !== 'over' && who.lanes[lane] === null && card.cost <= who.energy;
}

// Play a hand card into a lane. Returns an event list for animation/sound.
export function playCard(state, who, foe, handIndex, lane) {
  const card = who.hand[handIndex];
  if (!card || !canPlay(state, who, card, lane)) return null;
  who.hand.splice(handIndex, 1);
  who.energy -= card.cost;
  card.justPlayed = true;
  who.lanes[lane] = card;
  const events = [{ type: 'play', side: who === state.you ? 'you' : 'foe', lane, card }];
  note(state, `${who.name} plays ${card.name} (${card.atkNow}/${card.hpNow}) in lane ${lane + 1}.`);
  if (card.ability === 'surge') {
    drawCards(state, who, 1);
    events.push({ type: 'surge', side: who === state.you ? 'you' : 'foe', lane });
    note(state, `${card.name} surges — ${who.name} draws a card.`);
  }
  if (card.ability === 'blast') {
    for (let i = 0; i < LANES; i++) {
      const target = foe.lanes[i];
      if (target) events.push(...dealDamage(state, foe, i, 1, card));
    }
    note(state, `${card.name} blasts every enemy card for 1.`);
  }
  checkWinner(state);
  return events;
}

// Damage one lane card; handles Guard, death and returns animation events.
export function dealDamage(state, owner, lane, amount, source) {
  const target = owner.lanes[lane];
  if (!target || amount <= 0) return [];
  const dealt = target.ability === 'guard' ? Math.max(0, amount - 1) : amount;
  target.hpNow -= dealt;
  const events = [{ type: 'hit', side: owner === state.you ? 'you' : 'foe', lane, amount: dealt, card: target }];
  if (target.hpNow <= 0) {
    owner.lanes[lane] = null;
    events.push({ type: 'death', side: owner === state.you ? 'you' : 'foe', lane, card: target });
    note(state, `${target.name} shatters.`);
  }
  return events;
}

function heroDamage(state, who, amount, sourceName) {
  if (amount <= 0) return [];
  who.life -= amount;
  note(state, `${sourceName} hits ${who.name} for ${amount}. (${Math.max(0, who.life)} life left)`);
  return [{ type: 'hero', side: who === state.you ? 'you' : 'foe', amount }];
}

// One side's combat step: every lane card attacks across, left to right.
// Kindled (+1 vs the suit it beats), Swift, Pierce, Drain and Thorns all
// resolve here so the player can predict a whole turn before ending it.
export function combatStep(state, attacker, defender) {
  const events = [];
  for (let lane = 0; lane < LANES; lane++) {
    const card = attacker.lanes[lane];
    if (!card || state.phase === 'over') continue;
    const target = defender.lanes[lane];
    events.push({ type: 'lunge', side: attacker === state.you ? 'you' : 'foe', lane, card });
    if (!target) {
      events.push(...heroDamage(state, defender, card.atkNow, card.name));
      if (card.ability === 'drain') attacker.life = Math.min(attacker.maxLife, attacker.life + card.atkNow);
    } else {
      const kindled = SUITS[card.suit].beats === target.suit;
      const raw = card.atkNow + (kindled ? 1 : 0);
      if (kindled) note(state, `${card.name} is kindled against ${target.name} (+1).`);
      const before = target.hpNow;
      events.push(...dealDamage(state, defender, lane, raw, card));
      const dealt = Math.max(0, before - Math.max(0, target.hpNow));
      if (card.ability === 'drain' && dealt > 0) {
        attacker.life = Math.min(attacker.maxLife, attacker.life + dealt);
        note(state, `${card.name} drains ${dealt} life back to ${attacker.name}.`);
      }
      if (card.ability === 'swift') events.push(...heroDamage(state, defender, 1, `${card.name} (Swift)`));
      if (card.ability === 'pierce' && target.hpNow <= 0 && raw > before) {
        events.push(...heroDamage(state, defender, raw - before, `${card.name} (Pierce)`));
      }
      if (target.ability === 'thorns') events.push(...dealDamage(state, attacker, lane, 1, target));
      // The defender strikes back if it survived.
      if (defender.lanes[lane] === target && attacker.lanes[lane] === card) {
        const backKindled = SUITS[target.suit].beats === card.suit;
        events.push(...dealDamage(state, attacker, lane, target.atkNow + (backKindled ? 1 : 0), target));
      }
    }
    checkWinner(state);
  }
  return events;
}

export function checkWinner(state) {
  if (state.phase === 'over') return;
  if (state.foe.life <= 0 && state.you.life <= 0) state.winner = 'draw';
  else if (state.foe.life <= 0) state.winner = 'you';
  else if (state.you.life <= 0) state.winner = 'foe';
  if (state.winner) {
    state.phase = 'over';
    note(state, state.winner === 'you' ? 'The Warden falls. The Emberfall is yours.'
      : state.winner === 'foe' ? 'Your light goes out.' : 'Both heroes fall together.');
  }
}

// What the Warden is telegraphing this round, readable before you commit.
export function foeIntent(state) {
  const hand = state.foe.hand;
  const emptyLanes = state.foe.lanes.filter((c) => !c).length;
  const affordable = hand.filter((c) => c.cost <= Math.min(state.round + 1, MAX_ENERGY));
  if (emptyLanes === 0) return { icon: '⚔', label: 'Warden intent: all lanes full — expect a hard swing.' };
  if (affordable.some((c) => c.ability === 'blast')) return { icon: '✸', label: 'Warden intent: gathering a Blast — spread your health.' };
  if (affordable.length >= 2) return { icon: '✦', label: 'Warden intent: filling lanes — block the open ones.' };
  if (affordable.length === 1) return { icon: '▲', label: 'Warden intent: one card coming — counter its suit.' };
  return { icon: '◌', label: 'Warden intent: holding back — strike now.' };
}

// The Warden's brain: score every (card, lane) it can afford — favouring
// kindled counters, lethal setups, blocking your open lanes and saving a
// Blast until it hits at least two of your cards — then play greedily.
function scorePlay(state, card, lane) {
  const yourCard = state.you.lanes[lane];
  let score = card.atkNow * 2 + card.hpNow + card.cost;
  if (yourCard) {
    if (SUITS[card.suit].beats === yourCard.suit) score += 4;
    if (card.atkNow >= yourCard.hpNow) score += 5;               // kills across
    if (yourCard.atkNow >= card.hpNow) score -= 3;               // dies for free
    if (card.ability === 'guard') score += 2;
  } else {
    score += card.atkNow * 2;                                    // open lane = hero damage
    if (state.you.life <= card.atkNow) score += 100;             // lethal
  }
  if (card.ability === 'blast') {
    const targets = state.you.lanes.filter(Boolean).length;
    score += targets >= 2 ? 6 : -6;                             // hold the Blast
  }
  if (card.ability === 'surge') score += 2;
  if (state.difficulty === 'casual') score += state.rng() * 8;   // sloppy on casual
  return score;
}

export function foePlayPhase(state) {
  const events = [];
  let guard = 0;
  while (guard++ < 8 && state.phase !== 'over') {
    let best = null;
    state.foe.hand.forEach((card, handIndex) => {
      for (let lane = 0; lane < LANES; lane++) {
        if (!canPlay(state, state.foe, card, lane)) continue;
        const score = scorePlay(state, card, lane);
        if (!best || score > best.score) best = { card, handIndex, lane, score };
      }
    });
    if (!best || best.score < 0) break;
    const played = playCard(state, state.foe, state.you, best.handIndex, best.lane);
    if (!played) break;
    events.push(...played);
  }
  return events;
}

// Full turn handover: your combat, then the Warden draws, plays and swings.
export function endPlayerTurn(state) {
  const events = [...combatStep(state, state.you, state.foe)];
  if (state.phase === 'over') return events;
  state.phase = 'foe';
  state.round += 1;
  drawCards(state, state.foe, 1);
  startTurn(state, state.foe);
  events.push(...foePlayPhase(state));
  if (state.phase !== 'over') events.push(...combatStep(state, state.foe, state.you));
  if (state.phase !== 'over') {
    state.phase = 'player';
    drawCards(state, state.you, 1);
    startTurn(state, state.you);
    note(state, `Round ${state.round} — your move (${state.you.energy} energy).`);
  }
  checkWinner(state);
  return events;
}

export function matchScore(state) {
  const lifeEdge = Math.max(0, state.you.life) * 10;
  const foeEdge = Math.max(0, state.foe.life) * 10;
  return Math.max(0, lifeEdge - foeEdge + (state.winner === 'you' ? 500 : 0) + state.round * 5);
}
