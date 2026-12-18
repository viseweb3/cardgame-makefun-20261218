// Emberfall Duels — DOM rendering: heroes, lanes, hands, cards and screens.
// Cards are pure CSS art: suit colour + shape glyph, big cost/attack/health
// numbers, an ability badge — readable at thumbnail size by design.

import { SUITS, ABILITIES } from './cards.js';
import { foeIntent, matchScore } from './engine.js';

export function esc(text) {
  return String(text).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function cardHtml(card, opts = {}) {
  const suit = SUITS[card.suit];
  const ability = ABILITIES[card.ability];
  const hurt = card.hpNow < card.hp;
  const classes = ['card', `suit-${card.suit}`];
  if (opts.selected) classes.push('selected');
  if (opts.affordable === false) classes.push('unaffordable');
  if (opts.inHand) classes.push('in-hand');
  if (card.justPlayed) classes.push('just-played');
  const keyHint = opts.keyHint ? `<span class="key-hint">${opts.keyHint}</span>` : '';
  return `<div class="${classes.join(' ')}" data-uid="${card.uid}"
      style="--suit:${suit.color};--deep:${suit.deep}"
      title="${esc(card.name)} — ${esc(ability.name)}: ${esc(ability.text)}">
    <div class="card-top">
      <span class="cost" title="Energy cost">${card.cost}</span>
      <span class="suit-glyph" title="${suit.name}">${suit.glyph}</span>
    </div>
    <div class="card-art"><span class="art-glyph">${suit.glyph}</span></div>
    <div class="card-name">${esc(card.name)}</div>
    <div class="card-ability">${ability.icon} ${ability.name}</div>
    <div class="card-stats">
      <span class="atk" title="Attack">⚔ ${card.atkNow}</span>
      <span class="hp ${hurt ? 'hurt' : ''}" title="Health">♥ ${card.hpNow}</span>
    </div>
    ${keyHint}
  </div>`;
}

function cardBackHtml() {
  return `<div class="card card-back"><span class="back-glyph">✦</span></div>`;
}

function heroHtml(state, side) {
  const who = side === 'you' ? state.you : state.foe;
  const pct = Math.max(0, Math.min(100, (who.life / who.maxLife) * 100));
  const pips = Array.from({ length: 6 }, (_, i) =>
    `<span class="pip ${i < who.energy ? 'full' : ''}"></span>`).join('');
  const portrait = side === 'you' ? '🧙' : '👁';
  const title = side === 'you' ? 'You — Ember Duelist' : 'The Warden';
  return `<div class="hero hero-${side}" id="hero-${side}">
    <div class="portrait">${portrait}</div>
    <div class="hero-main">
      <div class="hero-name">${title}</div>
      <div class="life-bar"><div class="life-fill" style="width:${pct}%"></div>
        <span class="life-text">♥ ${Math.max(0, who.life)} / ${who.maxLife}</span></div>
      <div class="hero-sub"><span class="energy" title="Energy">${pips}</span>
        <span class="deck-count">🂠 ${who.deck.length} in deck</span>
        <span class="hand-count">✋ ${who.hand.length}</span></div>
    </div>
  </div>`;
}

function laneRowHtml(state, side, ui) {
  const who = side === 'you' ? state.you : state.foe;
  const cells = who.lanes.map((card, lane) => {
    const targetable = side === 'you' && ui.selected !== null && !card && state.phase === 'player';
    const inner = card ? cardHtml(card) : `<div class="lane-empty">${side === 'you' ? 'empty lane' : 'open!'}</div>`;
    return `<div class="lane ${targetable ? 'targetable' : ''}" data-side="${side}" data-lane="${lane}">
      <span class="lane-key">${side === 'you' ? 'QWE'[lane] : ''}</span>${inner}</div>`;
  }).join('');
  return `<div class="lane-row lane-row-${side}">${cells}</div>`;
}

export function tableHtml(state, ui) {
  const intent = foeIntent(state);
  const foeHand = state.foe.hand.map(() => cardBackHtml()).join('');
  const yourHand = state.you.hand.map((card, i) => cardHtml(card, {
    inHand: true,
    selected: ui.selected === i,
    affordable: card.cost <= state.you.energy,
    keyHint: String(i + 1),
  })).join('');
  const log = state.log.slice(0, 3).map((line) => `<div class="log-line">${esc(line)}</div>`).join('');
  const selected = ui.selected !== null ? state.you.hand[ui.selected] : null;
  const hint = state.phase === 'over' ? ''
    : selected ? `Playing ${esc(selected.name)} — click a glowing lane (or press Q / W / E). Esc cancels.`
    : 'Click a card (or press 1–7), then a lane. Space ends your turn.';
  return `
  <div class="table">
    <div class="top-bar">
      <span class="round-badge">ROUND ${state.round}</span>
      <span class="intent">${intent.icon} ${esc(intent.label)}</span>
      <span class="score-badge">SCORE ${matchScore(state)}</span>
    </div>
    <div class="foe-zone">
      ${heroHtml(state, 'foe')}
      <div class="foe-hand">${foeHand}</div>
    </div>
    ${laneRowHtml(state, 'foe', ui)}
    <div class="midline"><span>▲ Ember beats ◆ Thorn beats ϟ Storm beats ● Tide beats ▲ Ember · kindled = +1 damage</span></div>
    ${laneRowHtml(state, 'you', ui)}
    <div class="you-zone">
      ${heroHtml(state, 'you')}
      <div class="controls">
        <button id="btn-end" class="btn btn-end" ${state.phase !== 'player' ? 'disabled' : ''}>⚔ END TURN<br><small>Space</small></button>
        <button id="btn-mute" class="btn btn-small">${ui.muted ? '🔇 Sound off' : '🔊 Sound on'}</button>
        <button id="btn-quit" class="btn btn-small">↩ Title</button>
      </div>
    </div>
    <div class="hand-row" id="hand-row">${yourHand || '<div class="hand-empty">No cards in hand — End Turn to draw.</div>'}</div>
    <div class="hint">${hint}</div>
    <div class="log">${log}</div>
  </div>`;
}

export function titleHtml(ui) {
  const diff = (id, label, sub) =>
    `<button class="btn btn-diff ${ui.difficulty === id ? 'chosen' : ''}" data-diff="${id}">${label}<small>${sub}</small></button>`;
  return `<div class="screen title-screen">
    <div class="title-suits"><span class="ts ember">▲</span><span class="ts thorn">◆</span><span class="ts storm">ϟ</span><span class="ts tide">●</span></div>
    <h1 class="game-title">EMBERFALL<br>DUELS</h1>
    <p class="tagline">A three-lane card duel against the Warden of the falling ember.</p>
    <div class="howto">
      <div><b>1 · Play</b> Spend energy to place cards in your 3 lanes. Energy grows every round.</div>
      <div><b>2 · Clash</b> End your turn and every card attacks across its lane. Empty lane? It hits the hero.</div>
      <div><b>3 · Kindle</b> ▲ Ember &gt; ◆ Thorn &gt; ϟ Storm &gt; ● Tide &gt; ▲ Ember — kindled cards deal +1.</div>
      <div><b>4 · Win</b> Bring the Warden from ♥20 to zero before your own light goes out. Read its intent!</div>
    </div>
    <div class="diff-row">${diff('casual', '🌱 Casual', 'Warden ♥16, sloppy')}${diff('standard', '⚔ Standard', 'Warden ♥20')}${diff('brutal', '🔥 Brutal', 'Warden ♥24, sharp')}</div>
    <button id="btn-start" class="btn btn-start">▶ &nbsp;START DUEL&nbsp; <small>(Enter)</small></button>
    <p class="keys-line">Mouse: click card → click lane &nbsp;·&nbsp; Keyboard: 1–7 select · Q W E lane · Space end turn · M mute</p>
  </div>`;
}

export function endHtml(state, ui) {
  const won = state.winner === 'you';
  const draw = state.winner === 'draw';
  const heading = draw ? '🤝 MUTUAL FALL' : won ? '🏆 VICTORY!' : '💀 DEFEAT';
  const line = draw ? 'Both heroes fall together — the ember goes dark.'
    : won ? 'The Warden shatters. The Emberfall is yours, duelist.'
    : 'Your light goes out. The Warden keeps the ember… this time.';
  return `<div class="screen end-screen ${won ? 'won' : 'lost'}">
    <div class="end-emblem">${won ? '✦ ▲ ✦' : draw ? '◆ ●' : '☾ ϟ ☾'}</div>
    <h1 class="end-title">${heading}</h1>
    <p class="tagline">${line}</p>
    <div class="end-stats">
      <div><span>Your life</span><b>♥ ${Math.max(0, state.you.life)}</b></div>
      <div><span>Warden life</span><b>♥ ${Math.max(0, state.foe.life)}</b></div>
      <div><span>Rounds</span><b>${state.round}</b></div>
      <div><span>Final score</span><b>${matchScore(state)}</b></div>
    </div>
    <button id="btn-again" class="btn btn-start">↻ &nbsp;DUEL AGAIN&nbsp; <small>(Enter)</small></button>
    <button id="btn-title" class="btn btn-small">↩ Back to title</button>
  </div>`;
}
