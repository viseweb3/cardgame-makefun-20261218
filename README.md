# Emberfall Duels — Make the best card game

[![make.fun](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/viseweb3/cardgame-makefun-20261218/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/viseweb3/cardgame-makefun-20261218/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000)

A complete, original three-lane card duel against the Warden, played offline
in a desktop browser with keyboard and mouse. Static files under `game/`,
no build step, no network requests, no libraries.

## How to play

- Spend energy (it grows every round, up to 6) to place cards in your 3 lanes.
- End your turn and every card attacks across its lane; an empty enemy lane
  means the card hits the Warden directly. Then the Warden plays and swings.
- Four suits, each a colour **and** a shape: ▲ Ember beats ◆ Thorn beats
  ϟ Storm beats ● Tide beats ▲ Ember. A card attacking the suit it beats is
  *kindled* and deals +1 damage — counter-picking lanes is the whole game.
- Seven abilities combine across lanes: Guard, Swift, Drain, Surge, Blast,
  Thorns and Pierce. The Warden telegraphs its intent each round, holds its
  Blast until it hits two cards, and goes for lethal when it can.
- Bring the Warden from ♥20 to zero before your own light goes out.
  Three difficulties (Casual / Standard / Brutal), win and loss screens,
  score, synthesized sound effects, confetti when you win.

Controls: click a card then a glowing lane, or keys `1`–`7` to select,
`Q`/`W`/`E` for lanes, `Space` to end turn, `Esc` to cancel, `M` to mute,
`Enter` to start / rematch.

## Layout

- `game/index.html` — the page; `game/src/cards.js` — card pool, suits, decks;
  `game/src/engine.js` — match state, combat, the Warden's brain;
  `game/src/render.js` — DOM rendering of heroes, lanes, hands, screens;
  `game/src/audio.js` — WebAudio sound effects; `game/src/main.js` — input
  and turn animation; `game/src/style.css` — felt table and card art.
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to `/output`
  and writes `dossier.json` via the kit's `vendor/makefun-game.ts`.
- `screenshots/` — title, mid-duel table, victory and defeat screens,
  real renders of the game (`?shot=title|table|win|loss` seeded states).

## Run

Serve `game/` with any static server and open `index.html`, or:

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
