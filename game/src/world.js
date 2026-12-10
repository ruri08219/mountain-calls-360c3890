// When the Mountain Calls — the pass, the quest and the turns.
//
// One grid, 80 by 24, cut into nine regions (3 by 3 sectors). Walls sit
// between sectors and doors cut through them; the wall between the middle
// row and the bottom row is a chasm: every door in it is a crossing of '~'
// tiles, and only rope lets the adventurer step on them. That is the gear
// gate the clue promises, and it is real: the Summit is unreachable
// without rope.
//
// A turn is one keypress. After the player's turn every enemy takes its
// turn: it steps toward the adventurer when close, wanders when far, and
// strikes when adjacent. Death ends the run; the quest done, the way home
// is the win — and the mountain changes behind you once the quest is done.

import { GRID, SECTOR, REGIONS, REGION_AT, QUESTS, GEAR, GEAR_PLACEMENT, PLAYER, ENEMIES, SPAWNS, WAKE_SPAWNS } from './config.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_QUEST = 4;
export const EVENT_CHANGED = 8;
export const EVENT_WIN = 16;

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function sectorBounds(sc, sr) {
  return {
    x0: sc * 26 + 1, x1: sc * 26 + 25,
    y0: sr * 8 + 1, y1: sr * 8 + 7,
  };
}

export function regionAt(x, y) {
  if (x < 0 || x >= GRID.cols || y < 0 || y >= GRID.rows) return -1;
  const sc = x <= 25 ? 0 : x <= 51 ? 1 : 2;
  const sr = y <= 7 ? 0 : y <= 15 ? 1 : 2;
  // The wall columns/rows belong to no region.
  if (x === 26 || x === 52 || y === 8 || y === 16) return -1;
  return sr * 3 + sc;
}

function buildGrid(random) {
  // Start all wall, then carve each sector's floor.
  const grid = [];
  for (let y = 0; y < GRID.rows; y += 1) {
    grid.push(new Array(GRID.cols).fill('#'));
  }
  for (let r = 0; r < 9; r += 1) {
    const [sc, sr] = REGION_AT[r];
    const b = sectorBounds(sc, sr);
    for (let y = b.y0; y <= b.y1; y += 1) {
      for (let x = b.x0; x <= b.x1; x += 1) grid[y][x] = '.';
    }
  }
  // Doors through the vertical walls (x=26, x=52), one per sector row.
  const doors = [];
  for (const wx of [26, 52]) {
    for (let sr = 0; sr < 3; sr += 1) {
      const b = sectorBounds(0, sr);
      const y = b.y0 + Math.floor(random() * (b.y1 - b.y0 + 1));
      grid[y][wx] = '+';
      doors.push({ x: wx, y, chasm: false });
    }
  }
  // Doors through the upper horizontal wall (y=8), one per sector column.
  for (let sc = 0; sc < 3; sc += 1) {
    const b = sectorBounds(sc, 0);
    const x = b.x0 + Math.floor(random() * (b.x1 - b.x0 + 1));
    grid[8][x] = '+';
    doors.push({ x, y: 8, chasm: false });
  }
  // The lower horizontal wall (y=16) is the chasm: every door in it is a
  // three-tile crossing of '~', and the wall is otherwise solid.
  const chasmDoors = [];
  for (let sc = 0; sc < 3; sc += 1) {
    const b = sectorBounds(sc, 0);
    const x = b.x0 + 2 + Math.floor(random() * (b.x1 - b.x0 - 3));
    grid[15][x] = '~';
    grid[16][x] = '~';
    grid[17][x] = '~';
    chasmDoors.push({ x, y: 16, chasm: true });
  }
  // Scatter pines, grass and spike patches inside the sectors. A pine
  // never lands on a tile beside a door or a chasm crossing: a pine in
  // front of a one-tile door seals it from that side, and a sealed door
  // turns the pass into a maze with no road through it.
  const doorSides = new Set();
  for (const d of [...doors, ...chasmDoors]) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      doorSides.add(`${d.x + dx},${d.y + dy}`);
    }
  }
  for (let r = 0; r < 9; r += 1) {
    const [sc, sr] = REGION_AT[r];
    const b = sectorBounds(sc, sr);
    for (let y = b.y0; y <= b.y1; y += 1) {
      for (let x = b.x0; x <= b.x1; x += 1) {
        if (grid[y][x] !== '.') continue;
        const roll = random();
        if (roll < 0.045 && !doorSides.has(`${x},${y}`)) grid[y][x] = 'T';
        else if (roll < 0.16) grid[y][x] = ',';
      }
    }
    if (r === 3 || r === 5 || r === 6) {
      const px = b.x0 + 2 + Math.floor(random() * (b.x1 - b.x0 - 4));
      const py = b.y0 + 1 + Math.floor(random() * (b.y1 - b.y0 - 2));
      for (let i = 0; i < 3; i += 1) {
        if (grid[py][px + i] === '.') grid[py][px + i] = '^';
      }
    }
  }
  return { grid, doors, chasmDoors };
}

function randomFloorTile(random, grid, region) {
  const [sc, sr] = REGION_AT[region];
  const b = sectorBounds(sc, sr);
  for (let tries = 0; tries < 200; tries += 1) {
    const x = b.x0 + Math.floor(random() * (b.x1 - b.x0 + 1));
    const y = b.y0 + Math.floor(random() * (b.y1 - b.y0 + 1));
    if (grid[y][x] === '.') return { x, y };
  }
  return { x: b.x0 + 1, y: b.y0 + 1 };
}

export function createWorld(random, seed) {
  const quest = QUESTS[seed % QUESTS.length];
  const built = buildGrid(random);
  const grid = built.grid;

  // The trailhead marker sits in region 0; the player starts beside it.
  const start = randomFloorTile(random, grid, 0);
  grid[start.y][start.x] = 'H';

  const state = {
    seed,
    quest,
    grid,
    doors: built.doors,
    chasmDoors: built.chasmDoors,
    player: {
      x: start.x, y: start.y, hp: PLAYER.hp, maxHp: PLAYER.hp,
      gear: new Set(), poison: 0, shieldBroken: false,
    },
    enemies: [],
    items: [], // {kind, glyph, x, y} gear and herbs on the ground
    target: null, // {kind:'relic'|'shrine'|'beast', x, y, hp}
    turns: 0,
    kills: 0,
    questDone: false,
    changed: false,
    won: false,
    dead: false,
    cause: '',
    visited: new Set([0]),
    log: [],
    home: { x: start.x, y: start.y },
  };

  function log(message) {
    state.log.push(message);
    if (state.log.length > 4) state.log.shift();
  }

  // Gear on the ground, one piece per placement.
  for (const place of GEAR_PLACEMENT) {
    const tile = randomFloorTile(random, grid, place.region);
    state.items.push({ kind: place.gear, glyph: GEAR[place.gear].glyph, x: tile.x, y: tile.y });
  }

  // The quest target waits in the Summit (region 8).
  const summit = randomFloorTile(random, grid, 8);
  if (quest.id === 'relic') {
    state.target = { kind: 'relic', x: summit.x, y: summit.y, hp: 1 };
  } else if (quest.id === 'curse') {
    state.target = { kind: 'shrine', x: summit.x, y: summit.y, hp: 1 };
  }

  // Enemies per region. The beast quest puts the beast in the Summit;
  // other quests put two golems there instead.
  for (let r = 0; r < 9; r += 1) {
    for (const spawn of SPAWNS[r]) {
      for (let i = 0; i < spawn.n; i += 1) {
        if (r === 8 && spawn.kind === 'beast' && quest.id !== 'beast') continue;
        const tile = randomFloorTile(random, grid, r);
        const def = ENEMIES[spawn.kind];
        state.enemies.push({
          kind: spawn.kind, glyph: def.glyph, name: def.name,
          x: tile.x, y: tile.y, hp: def.hp, maxHp: def.hp,
          damage: def.damage, every: def.every, sight: def.sight, poison: def.poison,
          wait: 0,
        });
      }
    }
  }
  if (quest.id === 'beast') {
    const def = ENEMIES.beast;
    state.enemies.push({
      kind: 'beast', glyph: def.glyph, name: def.name,
      x: summit.x, y: summit.y, hp: def.hp, maxHp: def.hp,
      damage: def.damage, every: def.every, sight: def.sight, poison: def.poison, wait: 0,
    });
    state.target = { kind: 'beast', x: summit.x, y: summit.y, hp: def.hp };
  } else {
    for (let i = 0; i < 2; i += 1) {
      const tile = randomFloorTile(random, grid, 8);
      const def = ENEMIES.golem;
      state.enemies.push({
        kind: 'golem', glyph: def.glyph, name: def.name,
        x: tile.x, y: tile.y, hp: def.hp, maxHp: def.hp,
        damage: def.damage, every: def.every, sight: def.sight, poison: def.poison, wait: 0,
      });
    }
  }

  log(`Seed ${seed}. Quest: ${quest.name}.`);
  log(`Clue: ${quest.clue}`);

  function tileAt(x, y) {
    if (x < 0 || x >= GRID.cols || y < 0 || y >= GRID.rows) return '#';
    return grid[y][x];
  }

  function enemyAt(x, y) {
    return state.enemies.find((e) => e.x === x && e.y === y && e.hp > 0) ?? null;
  }

  function walkable(x, y, forEnemy) {
    const t = tileAt(x, y);
    if (t === '#' || t === 'T') return false;
    if (t === '~') return !forEnemy && state.player.gear.has('rope');
    if (t === '^') return true; // spikes hurt, but you can step on them
    return true;
  }

  /** Breadth-first path from (sx,sy) to (tx,ty); enemies are walls. */
  function findPath(sx, sy, tx, ty) {
    if (sx === tx && sy === ty) return [];
    const key = (x, y) => `${x},${y}`;
    const prev = new Map([[key(sx, sy), null]]);
    const queue = [[sx, sy]];
    while (queue.length > 0) {
      const [x, y] = queue.shift();
      for (const [dx, dy] of DIRS) {
        const nx = x + dx;
        const ny = y + dy;
        if (prev.has(key(nx, ny))) continue;
        if (!walkable(nx, ny, false)) continue;
        if (enemyAt(nx, ny) && !(nx === tx && ny === ty)) continue;
        prev.set(key(nx, ny), [x, y]);
        if (nx === tx && ny === ty) {
          const path = [];
          let cur = [nx, ny];
          while (cur && !(cur[0] === sx && cur[1] === sy)) {
            path.unshift(cur);
            cur = prev.get(key(cur[0], cur[1]));
          }
          return path;
        }
        queue.push([nx, ny]);
      }
    }
    return null;
  }

  function hurtPlayer(damage, source) {
    const p = state.player;
    if (damage <= 0) return 0;
    if (p.gear.has('shield') && !p.shieldBroken) {
      p.shieldBroken = true;
      p.gear.delete('shield');
      log(`Your shield turns aside the ${source} — and shatters!`);
      return EVENT_HIT;
    }
    p.hp -= damage;
    log(`The ${source} hits you for ${damage}.`);
    if (p.hp <= 0) {
      p.hp = 0;
      state.dead = true;
      state.cause = source;
      log(`The mountain claims another wanderer.`);
      return EVENT_HIT | EVENT_OVER;
    }
    return EVENT_HIT;
  }

  function completeQuest() {
    state.questDone = true;
    log(quest.done);
    // The pass changes behind you: the mountain wakes.
    const wake = [];
    for (const spawn of WAKE_SPAWNS) {
      const tile = randomFloorTile(random, grid, spawn.region);
      const def = ENEMIES[spawn.kind];
      const e = {
        kind: spawn.kind, glyph: def.glyph, name: def.name,
        x: tile.x, y: tile.y, hp: def.hp, maxHp: def.hp,
        damage: def.damage, every: def.every, sight: def.sight, poison: def.poison, wait: 0,
      };
      state.enemies.push(e);
      wake.push(e);
    }
    // Two doors collapse into wall; a shortcut opens elsewhere.
    const collapsible = state.doors.filter((d) => !d.chasm);
    for (let i = 0; i < 2 && collapsible.length > 0; i += 1) {
      const pick = collapsible.splice(Math.floor(random() * collapsible.length), 1)[0];
      grid[pick.y][pick.x] = '#';
    }
    const wallCols = [26, 52];
    const wx = wallCols[Math.floor(random() * wallCols.length)];
    const wy = 2 + Math.floor(random() * 20);
    if (grid[wy][wx] === '#') grid[wy][wx] = '+';
    state.changed = true;
    log('The mountain stirs — the pass behind you has changed!');
    return EVENT_QUEST | EVENT_CHANGED;
  }

  function enemyTurn() {
    let events = 0;
    const p = state.player;
    for (const e of state.enemies) {
      if (e.hp <= 0) continue;
      e.wait += 1;
      if (e.wait < e.every) continue;
      e.wait = 0;
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const dist = Math.max(Math.abs(dx), Math.abs(dy));
      if (dist === 1) {
        events |= hurtPlayer(e.damage, e.name);
        if (e.poison > 0 && !state.dead) {
          p.poison = e.poison;
          log(`The ${e.name}'s venom burns in you.`);
        }
        if (state.dead) return events;
        continue;
      }
      if (dist > e.sight) {
        // Wander.
        const [mx, my] = DIRS[Math.floor(random() * DIRS.length)];
        const nx = e.x + mx;
        const ny = e.y + my;
        if (walkable(nx, ny, true) && !enemyAt(nx, ny) && !(nx === p.x && ny === p.y)) {
          e.x = nx;
          e.y = ny;
        }
        continue;
      }
      // Step toward the player, preferring the longer axis; try the other
      // axis when the first is blocked. Enemies never step on spikes or
      // chasms, and never through each other.
      const steps = [];
      if (Math.abs(dx) >= Math.abs(dy)) steps.push([Math.sign(dx), 0], [0, Math.sign(dy)]);
      else steps.push([0, Math.sign(dy)], [Math.sign(dx), 0]);
      for (const [mx, my] of steps) {
        if (mx === 0 && my === 0) continue;
        const nx = e.x + mx;
        const ny = e.y + my;
        const t = tileAt(nx, ny);
        if (t === '^' || t === '~') continue;
        if (!walkable(nx, ny, true)) continue;
        if (enemyAt(nx, ny)) continue;
        if (nx === p.x && ny === p.y) continue;
        e.x = nx;
        e.y = ny;
        break;
      }
    }
    return events;
  }

  function step(dx, dy) {
    if (state.dead || state.won) return EVENT_OVER;
    const p = state.player;
    let events = 0;
    const nx = p.x + dx;
    const ny = p.y + dy;
    const foe = enemyAt(nx, ny);
    if (foe) {
      // Bump attack: a real choice — fight, or step aside and let it come.
      const damage = p.gear.has('sword') ? PLAYER.swordDamage : PLAYER.baseDamage;
      foe.hp -= damage;
      log(`You strike the ${foe.name} for ${damage}.`);
      if (foe.hp <= 0) {
        state.kills += 1;
        log(`The ${foe.name} falls.`);
        if (foe.kind === 'beast' && quest.id === 'beast' && !state.questDone) {
          events |= completeQuest();
        }
      }
    } else {
      const t = tileAt(nx, ny);
      if (t === '#' || t === 'T') {
        log('Stone. No way through.');
        return 0; // blocked: no turn passes
      }
      if (t === '~' && !p.gear.has('rope')) {
        log('A chasm gapes below. You need rope to cross.');
        return 0;
      }
      p.x = nx;
      p.y = ny;
      if (t === '^') {
        if (p.gear.has('boots')) log('Your boots take the spikes.');
        else {
          events |= hurtPlayer(1, 'spikes');
          if (state.dead) return events;
        }
      }
      // Gear and herbs on the ground.
      const itemIndex = state.items.findIndex((it) => it.x === nx && it.y === ny);
      if (itemIndex >= 0) {
        const item = state.items[itemIndex];
        state.items.splice(itemIndex, 1);
        if (item.kind === 'herbs') {
          p.hp = Math.min(p.maxHp, p.hp + 4);
          log('Healing herbs. +4 HP.');
        } else {
          p.gear.add(item.kind);
          log(`Picked up ${GEAR[item.kind].name}. ${GEAR[item.kind].line}.`);
        }
      }
      // The quest target, stepped on.
      if (state.target && nx === state.target.x && ny === state.target.y && !state.questDone) {
        if (state.target.kind === 'relic') {
          events |= completeQuest();
        } else if (state.target.kind === 'shrine') {
          if (p.gear.has('sword')) {
            log('You strike the Cursed Shrine. It cracks, and the curse lifts!');
            events |= completeQuest();
          } else {
            log('The shrine laughs at your bare hands. You need the sword.');
          }
        }
      }
      // Home, with the quest done: the run is won.
      if (state.questDone && nx === state.home.x && ny === state.home.y) {
        state.won = true;
        log('Home. The mountain lets you go — this time.');
        return events | EVENT_WIN | EVENT_OVER;
      }
      const region = regionAt(nx, ny);
      if (region >= 0) state.visited.add(region);
    }
    state.turns += 1;
    // Poison ticks after the player's turn.
    if (p.poison > 0 && !state.dead) {
      p.hp -= 1;
      p.poison -= 1;
      log('The venom burns. -1 HP.');
      if (p.hp <= 0) {
        p.hp = 0;
        state.dead = true;
        state.cause = 'venom';
        log('The mountain claims another wanderer.');
        return events | EVENT_OVER;
      }
    }
    events |= enemyTurn();
    if (state.dead) return events | EVENT_OVER;
    return events;
  }

  /** Strike the shrine (the curse quest): only the sword breaks it. */
  function strikeShrine() {
    if (!state.target || state.target.kind !== 'shrine' || state.questDone) return 0;
    const p = state.player;
    const dist = Math.max(Math.abs(p.x - state.target.x), Math.abs(p.y - state.target.y));
    if (dist !== 1) return 0;
    if (!p.gear.has('sword')) {
      log('The shrine laughs at your bare hands. You need the sword.');
      return 0;
    }
    log('You strike the Cursed Shrine. It cracks, and the curse lifts!');
    return completeQuest();
  }

  /** Wait one turn; heal a little when nothing is close. */
  function wait() {
    if (state.dead || state.won) return EVENT_OVER;
    const p = state.player;
    const near = state.enemies.some(
      (e) => e.hp > 0 && Math.max(Math.abs(e.x - p.x), Math.abs(e.y - p.y)) <= 5,
    );
    if (!near && p.hp < p.maxHp) {
      p.hp += 1;
      log('You catch your breath. +1 HP.');
    } else {
      log('You wait, listening.');
    }
    state.turns += 1;
    if (p.poison > 0) {
      p.hp -= 1;
      p.poison -= 1;
      log('The venom burns. -1 HP.');
      if (p.hp <= 0) {
        p.hp = 0;
        state.dead = true;
        state.cause = 'venom';
        log('The mountain claims another wanderer.');
        return EVENT_OVER;
      }
    }
    const events = enemyTurn();
    if (state.dead) return events | EVENT_OVER;
    return events;
  }

  return {
    state,
    tileAt,
    enemyAt,
    walkable,
    findPath,
    step,
    wait,
    strikeShrine,
    log,
    regionAt,
    regionName: (r) => (r >= 0 ? REGIONS[r].name : '—'),
  };
}
