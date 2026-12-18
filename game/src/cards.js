// Emberfall Duels — card pool, suits and deck building.
// Four suits, each with its own colour AND shape so a card reads at a glance:
//   Ember (orange triangle) beats Thorn, Thorn (green diamond) beats Storm,
//   Storm (violet bolt) beats Tide, Tide (blue droplet) beats Ember.
// A card attacking the suit it beats deals +1 damage ("kindled").

export const SUITS = {
  ember: { name: 'Ember', glyph: '▲', color: '#ff7a2f', deep: '#7a2d08', beats: 'thorn' },
  thorn: { name: 'Thorn', glyph: '◆', color: '#57c84e', deep: '#1d4d18', beats: 'storm' },
  storm: { name: 'Storm', glyph: 'ϟ', color: '#b07dff', deep: '#3d1d75', beats: 'tide' },
  tide:  { name: 'Tide',  glyph: '●', color: '#3fa9f5', deep: '#123f63', beats: 'ember' },
};

export const ABILITIES = {
  guard:  { name: 'Guard',  icon: '🛡', text: 'Takes 1 less damage from every hit.' },
  swift:  { name: 'Swift',  icon: '»',  text: 'Strikes the hero for 1 even when blocked.' },
  drain:  { name: 'Drain',  icon: '✚',  text: 'Heals your hero for the damage it deals.' },
  surge:  { name: 'Surge',  icon: '✦',  text: 'Draw a card when played.' },
  blast:  { name: 'Blast',  icon: '✸',  text: 'Deals 1 damage to every enemy card when played.' },
  thorns: { name: 'Thorns', icon: '✜',  text: 'Reflects 1 damage back at its attacker.' },
  pierce: { name: 'Pierce', icon: '➹',  text: 'Excess damage spills onto the enemy hero.' },
};

// id, name, suit, cost, attack, health, ability, flavour line
const ROWS = [
  ['cinder-imp',   'Cinder Imp',    'ember', 1, 2, 1, 'swift',  'Small spark, big hurry.'],
  ['ash-squire',   'Ash Squire',    'ember', 2, 2, 3, 'guard',  'Holds the line, coughing.'],
  ['pyre-hound',   'Pyre Hound',    'ember', 3, 4, 2, 'pierce', 'It smells fear and kindling.'],
  ['magma-brute',  'Magma Brute',   'ember', 5, 6, 5, 'blast',  'The mountain shrugs.'],
  ['coal-seer',    'Coal Seer',     'ember', 2, 1, 3, 'surge',  'Reads tomorrow in the embers.'],
  ['briar-cub',    'Briar Cub',     'thorn', 1, 1, 3, 'thorns', 'Hug at your own risk.'],
  ['hedge-knight', 'Hedge Knight',  'thorn', 3, 3, 4, 'guard',  'Sworn to the garden wall.'],
  ['venom-vine',   'Venom Vine',    'thorn', 2, 3, 2, 'drain',  'It drinks deep and grows.'],
  ['elder-oak',    'Elder Oak',     'thorn', 5, 4, 8, 'thorns', 'Older than the duel itself.'],
  ['spore-sprite', 'Spore Sprite',  'thorn', 2, 2, 2, 'surge',  'Every sneeze is a prophecy.'],
  ['gale-dart',    'Gale Dart',     'storm', 1, 2, 1, 'pierce', 'Faster than its own shadow.'],
  ['thunder-ram',  'Thunder Ram',   'storm', 4, 5, 3, 'blast',  'The sky butts in.'],
  ['cloud-dancer', 'Cloud Dancer',  'storm', 3, 3, 3, 'swift',  'Never where the lightning lands.'],
  ['static-fox',   'Static Fox',    'storm', 2, 2, 2, 'drain',  'Steals warmth from your coat.'],
  ['sky-warden',   'Sky Warden',    'storm', 5, 5, 6, 'guard',  'The storm keeps its own gate.'],
  ['puddle-pup',   'Puddle Pup',    'tide',  1, 1, 2, 'surge',  'Splashes first, asks later.'],
  ['reef-lancer',  'Reef Lancer',   'tide',  3, 4, 3, 'pierce', 'The tide always finds a gap.'],
  ['mist-medic',   'Mist Medic',    'tide',  2, 1, 4, 'drain',  'Cool hands, colder water.'],
  ['deep-leviathan','Deep Leviathan','tide', 6, 7, 7, 'blast',  'The table was not built for this.'],
  ['foam-rider',   'Foam Rider',    'tide',  2, 3, 2, 'swift',  'Rides the crest, waves at rocks.'],
];

export const CARD_POOL = ROWS.map(([id, name, suit, cost, atk, hp, ability, flavour]) =>
  ({ id, name, suit, cost, atk, hp, ability, flavour }));

export function cardById(id) {
  return CARD_POOL.find((c) => c.id === id);
}

let uidCounter = 0;
// A live card instance on the table or in a hand.
export function instantiate(template) {
  uidCounter += 1;
  return { ...template, uid: uidCounter, hpNow: template.hp, atkNow: template.atk, justPlayed: false };
}

// Both duelists draw from the same 30-card pool (each card x1, cheap cards x2),
// shuffled with the match's seeded random source.
export function buildDeck(rng) {
  const deck = [];
  for (const card of CARD_POOL) {
    deck.push(instantiate(card));
    if (card.cost <= 2) deck.push(instantiate(card));
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
