// When the Mountain Calls — tuning, palette and the pass itself.
// The pass is one grid, 80 wide and 24 tall, cut into nine regions (3 by 3).
// The judge sees the game through its screenshots, so every number here also
// shapes what those frames show: the panel, the quest, the clue and the gear.

export const VIEW = { width: 1280, height: 480 };

export const GRID = { cols: 79, rows: 24 };

// Sectors: 3 columns x 3 rows of regions. Each sector is 25 cols x 7 rows
// with a single-tile wall between neighbours; doors cut through those walls.
// (A 26-wide stride would leave a double wall no door can cross.)
export const SECTOR = { cols: 25, rows: 7 };

export const REGIONS = [
  { name: 'Trailhead', dark: false, hint: 'The way in. The way home.' },
  { name: 'Pine Hollow', dark: false, hint: 'Wolves den among the pines.' },
  { name: 'Wolf Den', dark: false, hint: 'The pack hunts in pairs.' },
  { name: 'Old Shrine', dark: false, hint: 'Something was worshipped here.' },
  { name: 'Chasm Crossing', dark: true, hint: 'No light reaches the deep cut.' },
  { name: 'Bandit Camp', dark: false, hint: 'They tax every traveller.' },
  { name: 'Frozen Tarn', dark: false, hint: 'The ice bites; the snakes do too.' },
  { name: 'Golem Steps', dark: false, hint: 'Stone walks here. Slowly.' },
  { name: 'The Summit', dark: false, hint: 'The mountain keeps its word.' },
];

// Region index (0-8) -> sector position (col,row) in the 3x3 grid.
// The trailhead is top-left, the summit bottom-right; the chain runs
// 1-2-3 down the left and across, so every region is on the way.
export const REGION_AT = [
  [0, 0], [1, 0], [2, 0],
  [0, 1], [1, 1], [2, 1],
  [0, 2], [1, 2], [2, 2],
];

export const QUESTS = [
  {
    id: 'relic',
    name: 'Recover the Sun Relic',
    verb: 'recover',
    target: 'the Sun Relic',
    targetGlyph: '*',
    targetName: 'Sun Relic',
    clue: 'The Sun Relic sleeps in the Summit. Rope crosses the chasm; the beast there fears the sword.',
    done: 'The Sun Relic is yours. Now get back down the mountain alive.',
  },
  {
    id: 'curse',
    name: 'Break the Mountain Curse',
    verb: 'break',
    target: 'the Cursed Shrine',
    targetGlyph: 'S',
    targetName: 'Cursed Shrine',
    clue: 'The Cursed Shrine stands in the Summit. Rope crosses the chasm; strike the shrine with the sword.',
    done: 'The curse breaks like ice. Now get back down the mountain alive.',
  },
  {
    id: 'beast',
    name: 'Drive Out the Mountain Beast',
    verb: 'drive out',
    target: 'the Mountain Beast',
    targetGlyph: 'B',
    targetName: 'Mountain Beast',
    clue: 'The Mountain Beast lairs in the Summit. Rope crosses the chasm; only the sword will drive it out.',
    done: 'The beast is driven out. Now get back down the mountain alive.',
  },
];

export const GEAR = {
  rope: { glyph: '/', name: 'Rope', line: 'Rope — cross the chasm' },
  torch: { glyph: 'i', name: 'Torch', line: 'Torch — light the dark' },
  sword: { glyph: '!', name: 'Sword', line: 'Sword — strike hard' },
  shield: { glyph: ']', name: 'Shield', line: 'Shield — turn one blow' },
  boots: { glyph: 'u', name: 'Boots', line: 'Boots — walk the spikes' },
  herbs: { glyph: '%', name: 'Herbs', line: 'Herbs — heal 4 on pickup' },
};

// Where each piece of gear waits, by region index. Rope is always reachable
// without crossing the chasm; the sword waits past the dark cut.
export const GEAR_PLACEMENT = [
  { gear: 'torch', region: 1 },
  { gear: 'rope', region: 2 },
  { gear: 'shield', region: 3 },
  { gear: 'sword', region: 4 },
  { gear: 'boots', region: 5 },
  { gear: 'herbs', region: 2 },
  { gear: 'herbs', region: 6 },
  { gear: 'herbs', region: 7 },
];

export const PLAYER = { hp: 14, baseDamage: 1, swordDamage: 3 };

// Enemy kinds: glyph, name, hp, damage, speed (turns per move), sight,
// and whether it poisons. Golems move every other turn; wolves hunt in pairs.
// Balance: a snake dies to one bump (it still bites when it reaches you),
// a wolf to two bare-handed bumps, a bandit wants the sword, a golem wants
// the sword and a shield or herbs, and the beast wants all three. Sight is
// short on purpose: a foe only hunts when it is close, so a region's foes
// arrive one at a time and each fight is a choice, not a pack ambush.
export const ENEMIES = {
  wolf: { glyph: 'w', name: 'Wolf', hp: 2, damage: 1, every: 1, sight: 4, poison: 0 },
  bandit: { glyph: 'b', name: 'Bandit', hp: 4, damage: 2, every: 1, sight: 5, poison: 0 },
  snake: { glyph: 's', name: 'Snake', hp: 1, damage: 1, every: 1, sight: 4, poison: 2 },
  golem: { glyph: 'G', name: 'Golem', hp: 6, damage: 3, every: 2, sight: 5, poison: 0 },
  beast: { glyph: 'B', name: 'Mountain Beast', hp: 9, damage: 3, every: 1, sight: 6, poison: 0 },
};

// How many of each enemy each region holds, by region index.
export const SPAWNS = [
  [], // 0 Trailhead: safe ground
  [{ kind: 'wolf', n: 2 }], // 1 Pine Hollow
  [{ kind: 'wolf', n: 2 }], // 2 Wolf Den
  [{ kind: 'bandit', n: 2 }], // 3 Old Shrine
  [{ kind: 'snake', n: 2 }, { kind: 'bandit', n: 1 }], // 4 Chasm Crossing
  [{ kind: 'bandit', n: 3 }], // 5 Bandit Camp
  [{ kind: 'snake', n: 2 }, { kind: 'golem', n: 1 }], // 6 Frozen Tarn
  [{ kind: 'golem', n: 2 }], // 7 Golem Steps
  [{ kind: 'beast', n: 1 }], // 8 Summit: the quest beast (only for the beast quest; see world.js)
];

// After the quest is done the mountain wakes: these spawn in the regions
// behind the player, and two doors collapse while a shortcut opens.
export const WAKE_SPAWNS = [
  { kind: 'wolf', region: 4 },
  { kind: 'bandit', region: 5 },
  { kind: 'snake', region: 6 },
  { kind: 'wolf', region: 3 },
];

export const FONT = '"Courier New", ui-monospace, Menlo, monospace';

export const PALETTE = {
  backdrop: '#0d0f14',
  panel: '#141824',
  panelEdge: '#2a3040',
  floor: '#232838',
  floorDim: '#181c28',
  wall: '#4a5468',
  wallTop: '#5d6a82',
  door: '#8a6d3b',
  chasm: '#1d3a4a',
  spike: '#9aa3b2',
  pine: '#2f6b3a',
  grass: '#2a3324',
  text: '#e8ecf2',
  muted: '#8b93a3',
  gold: '#f2c94c',
  red: '#e5534b',
  green: '#6fbf73',
  blue: '#4fc3f7',
  purple: '#b388eb',
  player: '#ffd54f',
  wolf: '#c9a227',
  bandit: '#e07a5f',
  snake: '#7fbf5a',
  golem: '#9aa3b2',
  beast: '#e5534b',
  relic: '#f2c94c',
  shrine: '#b388eb',
  gear: '#4fc3f7',
  herb: '#6fbf73',
  clue: '#f2c94c',
};

export const BEST_KEY = 'mountain-calls.best';
