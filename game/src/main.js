// Emberfall Duels — screens, input (mouse + keyboard) and turn animation.
// The engine resolves a whole turn instantly; here we replay its event list
// as lunges, flashes and damage numbers so every clash is readable.

import { createMatch, playCard, endPlayerTurn } from './engine.js';
import { cardById, instantiate } from './cards.js';
import { tableHtml, titleHtml, endHtml } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';

const app = document.getElementById('app');
const status = document.getElementById('status');
const ui = { screen: 'title', difficulty: 'standard', selected: null, muted: false, busy: false };
let state = null;
let seedCounter = Math.floor(Math.random() * 1e9);

function announce(text) { status.textContent = text; }

function render() {
  if (ui.screen === 'title') app.innerHTML = titleHtml(ui);
  else if (ui.screen === 'end') app.innerHTML = endHtml(state, ui);
  else app.innerHTML = tableHtml(state, ui);
  bindButtons();
}

function bindButtons() {
  const on = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener('click', fn); };
  on('btn-start', startDuel);
  on('btn-again', startDuel);
  on('btn-title', () => { ui.screen = 'title'; render(); });
  on('btn-quit', () => { ui.screen = 'title'; ui.selected = null; render(); });
  on('btn-end', endTurn);
  on('btn-mute', toggleMute);
  document.querySelectorAll('[data-diff]').forEach((el) =>
    el.addEventListener('click', () => { ui.difficulty = el.dataset.diff; sfx.select(); render(); }));
  document.querySelectorAll('#hand-row .card').forEach((el, i) =>
    el.addEventListener('click', () => selectCard(i)));
  document.querySelectorAll('.lane.targetable').forEach((el) =>
    el.addEventListener('click', () => playSelected(Number(el.dataset.lane))));
}

function startDuel() {
  seedCounter += 1;
  state = createMatch({ seed: seedCounter, difficulty: ui.difficulty });
  ui.screen = 'table';
  ui.selected = null;
  ui.busy = false;
  sfx.turn();
  announce('Duel started. Your move.');
  render();
}

function toggleMute() {
  ui.muted = !ui.muted;
  setMuted(ui.muted);
  render();
}

function selectCard(index) {
  if (!state || state.phase !== 'player' || ui.busy) return;
  const card = state.you.hand[index];
  if (!card) return;
  if (card.cost > state.you.energy) { announce(`${card.name} costs ${card.cost} energy — not enough.`); return; }
  ui.selected = ui.selected === index ? null : index;
  sfx.select();
  render();
}

function playSelected(lane) {
  if (ui.selected === null || ui.busy || !state || state.phase !== 'player') return;
  const events = playCard(state, state.you, state.foe, ui.selected, lane);
  ui.selected = null;
  if (events) { sfx.play(); announce(state.log[0] || ''); }
  render();
  maybeFinish();
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function floaterNear(el, text, bad) {
  if (!el) return;
  const rect = el.getBoundingClientRect();
  const span = document.createElement('span');
  span.className = `floater${bad ? ' bad' : ''}`;
  span.textContent = text;
  span.style.left = `${rect.left + rect.width / 2 - 16}px`;
  span.style.top = `${rect.top + 24}px`;
  span.style.position = 'fixed';
  document.body.appendChild(span);
  setTimeout(() => span.remove(), 1050);
}

// Replay the engine's events over the already-rendered final table: lunges
// and flashes are cosmetic, the numbers tell the story of the clash.
async function animateEvents(events) {
  for (const ev of events) {
    const laneEl = document.querySelector(`.lane[data-side="${ev.side}"][data-lane="${ev.lane}"]`);
    const cardEl = laneEl ? laneEl.querySelector('.card') : null;
    if (ev.type === 'lunge' && cardEl) {
      cardEl.style.setProperty('--lunge', ev.side === 'you' ? '-30px' : '30px');
      cardEl.classList.add('lunging');
      setTimeout(() => cardEl.classList.remove('lunging'), 470);
      await sleep(210);
    } else if (ev.type === 'hit') {
      if (cardEl) { cardEl.classList.add('hit-flash'); setTimeout(() => cardEl.classList.remove('hit-flash'), 470); }
      floaterNear(laneEl, `-${ev.amount}`, ev.side === 'you');
      sfx.hit();
      await sleep(240);
    } else if (ev.type === 'hero') {
      const heroEl = document.getElementById(`hero-${ev.side}`);
      if (heroEl) { heroEl.classList.add('struck'); setTimeout(() => heroEl.classList.remove('struck'), 430); }
      floaterNear(heroEl, `-${ev.amount} ♥`, ev.side === 'you');
      sfx.hero();
      await sleep(320);
    } else if (ev.type === 'death') {
      floaterNear(laneEl, '✸', ev.side === 'you');
      sfx.death();
      await sleep(200);
    } else if (ev.type === 'play') {
      sfx.play();
      await sleep(260);
    } else if (ev.type === 'surge') {
      sfx.surge();
      await sleep(160);
    }
  }
}

async function endTurn() {
  if (!state || state.phase !== 'player' || ui.busy) return;
  ui.busy = true;
  ui.selected = null;
  sfx.turn();
  const events = endPlayerTurn(state);
  render();
  await animateEvents(events);
  ui.busy = false;
  announce(state.log[0] || '');
  render();
  maybeFinish();
}

function confettiRain() {
  const colours = ['#ff7a2f', '#57c84e', '#b07dff', '#3fa9f5', '#ffd75e'];
  for (let i = 0; i < 90; i++) {
    const piece = document.createElement('div');
    piece.className = 'confetti';
    piece.style.left = `${Math.random() * 100}vw`;
    piece.style.background = colours[i % colours.length];
    piece.style.animationDuration = `${2.2 + Math.random() * 1.8}s`;
    piece.style.animationDelay = `${Math.random() * 0.7}s`;
    document.body.appendChild(piece);
    setTimeout(() => piece.remove(), 5200);
  }
}

function maybeFinish() {
  if (!state || state.phase !== 'over' || ui.screen === 'end') return;
  ui.screen = 'end';
  if (state.winner === 'you') { sfx.win(); confettiRain(); }
  else sfx.lose();
  announce(state.log[0] || 'Duel over.');
  render();
}

document.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'm') { toggleMute(); return; }
  if (ui.screen === 'title' || ui.screen === 'end') {
    if (key === 'enter' || key === ' ') { event.preventDefault(); startDuel(); }
    return;
  }
  if (ui.busy || !state || state.phase !== 'player') return;
  if (/^[1-7]$/.test(key)) selectCard(Number(key) - 1);
  else if (key === 'q') playSelected(0);
  else if (key === 'w') playSelected(1);
  else if (key === 'e') playSelected(2);
  else if (key === ' ') { event.preventDefault(); endTurn(); }
  else if (key === 'escape') { ui.selected = null; render(); }
});

// ---- screenshot / demo states (?shot=title|table|win|loss) ----
// Real renders of the game's own code in a seeded, hand-arranged position,
// used for the entry screenshots. Normal play never passes ?shot.
function demoMatch(kind) {
  state = createMatch({ seed: 20261218, difficulty: 'standard' });
  const put = (who, lane, id, hpNow) => {
    const card = instantiate(cardById(id));
    if (hpNow) card.hpNow = hpNow;
    who.lanes[lane] = card;
  };
  put(state.foe, 0, 'hedge-knight', 3);
  put(state.foe, 1, 'thunder-ram');
  put(state.you, 0, 'pyre-hound');
  put(state.you, 2, 'cloud-dancer', 2);
  state.you.hand = ['magma-brute', 'mist-medic', 'gale-dart', 'elder-oak', 'foam-rider']
    .map((id) => instantiate(cardById(id)));
  state.foe.hand = ['sky-warden', 'venom-vine', 'puddle-pup'].map((id) => instantiate(cardById(id)));
  state.round = 5;
  state.you.life = 14; state.foe.life = 11;
  state.you.energy = 5; state.foe.energy = 4;
  state.log = [
    'Round 5 — your move (5 energy). Pyre Hound is kindled against Hedge Knight!',
    'The Warden plays Thunder Ram (5/3) in lane 2.',
    'Cloud Dancer (Swift) hits The Warden for 1. (11 life left)',
    'Hedge Knight shatters under the kindled blow.',
  ];
  ui.selected = 0;
  if (kind === 'win') { state.foe.life = 0; state.you.life = 9; state.round = 8; state.winner = 'you'; state.phase = 'over'; ui.screen = 'end'; }
  else if (kind === 'loss') { state.you.life = 0; state.foe.life = 6; state.round = 9; state.winner = 'foe'; state.phase = 'over'; ui.screen = 'end'; }
  else ui.screen = 'table';
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot === 'title') ui.screen = 'title';
else if (shot === 'table' || shot === 'win' || shot === 'loss') demoMatch(shot);
render();
