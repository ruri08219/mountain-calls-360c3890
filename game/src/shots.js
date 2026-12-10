// The screenshot scenes behind ?shot=start|play|return|end. Each one plays
// the real rules forward from a fresh world, steered by a simple autopilot,
// so every frame is what a short game really looks like and the same seed
// always gives the same frame.
//
// The autopilot's objective order is the game's own logic: pick up the gear
// the pass demands (torch, then rope, then sword), then the quest target,
// then home once the quest is done. When a foe stands next to it, it
// strikes; when it is hurt and nothing is close, it waits and rests.

import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
// All eight neighbours: a foe strikes when diagonally adjacent too, so the
// pilot must see it there — and strike back the same way.
const DIRS8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

function adjacentFoes(world) {
  const { state } = world;
  const p = state.player;
  const foes = [];
  for (const [dx, dy] of DIRS8) {
    const foe = world.enemyAt(p.x + dx, p.y + dy);
    if (foe && foe.hp > 0) foes.push([dx, dy, foe]);
  }
  return foes;
}

/** The nearest piece of `kind` still on the ground, by path length. */
function nearestGearOfKind(world, kind) {
  const { state } = world;
  const p = state.player;
  let best = null;
  let bestLen = Infinity;
  for (const item of state.items) {
    if (item.kind !== kind) continue;
    const path = world.findPath(p.x, p.y, item.x, item.y);
    if (path && path.length < bestLen) {
      best = item;
      bestLen = path.length;
    }
  }
  return best;
}

/** The tile the pilot is walking toward: the next gear the pass demands
 * (torch, then rope, then sword, then shield, then boots), the quest
 * target, or home once the quest is done. A target only counts when a
 * road to it exists: when no piece of gear can be reached at all (a
 * wandering foe is sitting in the only door), the nearest foe's side is
 * the target instead, so the pilot clears it rather than detouring. */
function pickTarget(world) {
  const { state } = world;
  const p = state.player;
  if (state.questDone) return [state.home.x, state.home.y];
  // Hurt: the herbs on the ground are worth a detour — +4 HP each, and
  // the run only carries three of them.
  if (p.hp <= 7) {
    const herbs = nearestGearOfKind(world, 'herbs');
    if (herbs) return [herbs.x, herbs.y];
  }
  for (const kind of ['torch', 'rope', 'sword', 'shield', 'boots']) {
    const gear = nearestGearOfKind(world, kind);
    if (gear) return [gear.x, gear.y];
  }
  if (state.target) {
    const road = world.findPath(p.x, p.y, state.target.x, state.target.y);
    if (road) return [state.target.x, state.target.y];
  }
  let bestTile = null;
  let bestLen = Infinity;
  for (const e of state.enemies) {
    if (e.hp <= 0) continue;
    for (const [dx, dy] of DIRS8) {
      const nx = e.x + dx;
      const ny = e.y + dy;
      if (!world.walkable(nx, ny, false)) continue;
      if (world.enemyAt(nx, ny)) continue;
      const path = world.findPath(p.x, p.y, nx, ny);
      if (path && path.length < bestLen) {
        bestLen = path.length;
        bestTile = [nx, ny];
      }
    }
  }
  return bestTile;
}

/** One autopilot turn. Returns true when the run ended (won or dead). */
function autopilotTurn(world) {
  const { state } = world;
  const p = state.player;
  if (state.dead || state.won) return true;
  const beforeX = p.x;
  const beforeY = p.y;
  const beforeKills = state.kills;
  // Hurt and safe: wait and rest. Resting is how a run recovers the HP a
  // fight costs, so the pilot rests whenever it can afford the turns.
  if (p.hp <= 7) {
    const near = state.enemies.some(
      (e) => e.hp > 0 && Math.max(Math.abs(e.x - p.x), Math.abs(e.y - p.y)) <= 6,
    );
    if (!near) {
      world.wait();
      return state.dead || state.won;
    }
  }
  // The objective first: the flee below steers toward it, so a retreat
  // runs for the rope or the door, not deeper into the wolf den.
  const target = pickTarget(world);
  // A foe next to us: strike it when the fight is worth it. A fight costs
  // HP a run cannot spare, so the pilot only stands its ground when the
  // foe falls cheaply or when it has the sword — otherwise it steps around
  // and lets the foe keep its ground. Two foes at once is never worth it:
  // every adjacent foe strikes each turn, so a standing fight is a death
  // spiral. Poisoned, never trade blows with a snake: its venom is what
  // kills you, not its bite. Otherwise step away: a foe only strikes when
  // adjacent at the start of its own turn, so a moving adventurer is not
  // hit.
  const foes = adjacentFoes(world);
  if (foes.length > 0) {
    // Strike the weakest foe beside us first: it falls soonest, and a
    // one-blow kill is always worth taking.
    const [dx, dy, enemy] = [...foes].sort((a, b) => a[2].hp - b[2].hp)[0];
    const damage = p.gear.has('sword') ? 3 : 1;
    const poisonedSnake = p.poison > 0 && foes.some(([, , f]) => f.kind === 'snake');
    const roundsToKill = Math.ceil(enemy.hp / damage);
    const cost = roundsToKill * enemy.damage;
    // A foe that falls to one blow always dies before it can strike back,
    // so it is worth killing even outnumbered — a wounded wolf that stays
    // diagonally behind a fleeing adventurer hits every turn, and fleeing
    // from it is a slower death than finishing it.
    const cheap = cost <= 2;
    const worthIt = enemy.hp <= damage
      || (p.gear.has('sword') && (p.hp > 4 || foes.length === 1))
      || (foes.length === 1 && !poisonedSnake && cheap && p.hp > cost + 3);
    if (worthIt) {
      world.step(dx, dy);
      return state.dead || state.won;
    }
    // Flee: the open tile farthest from the nearest foe, and among those
    // the one closest to the objective — a retreat that runs toward the
    // rope or the door, not deeper into the den.
    let bestStep = null;
    let bestScore = -Infinity;
    for (const [mx, my] of DIRS) {
      const nx = p.x + mx;
      const ny = p.y + my;
      if (!world.walkable(nx, ny, false)) continue;
      if (world.enemyAt(nx, ny)) continue;
      let nearest = Infinity;
      for (const [, , f] of foes) {
        nearest = Math.min(nearest, Math.max(Math.abs(nx - f.x), Math.abs(ny - f.y)));
      }
      const toTarget = target
        ? Math.max(Math.abs(nx - target[0]), Math.abs(ny - target[1]))
        : 0;
      const score = nearest * 10 - toTarget;
      if (score > bestScore) {
        bestScore = score;
        bestStep = [mx, my];
      }
    }
    if (bestStep) {
      world.step(bestStep[0], bestStep[1]);
      return state.dead || state.won;
    }
    world.wait();
    return state.dead || state.won;
  }
  if (!target) {
    world.wait();
    return state.dead || state.won;
  }
  const path = world.findPath(p.x, p.y, target[0], target[1]);
  if (!path || path.length === 0) {
    // No road: step toward the objective and let the world answer.
    const dx = Math.sign(target[0] - p.x);
    const dy = Math.sign(target[1] - p.y);
    world.step(Math.abs(target[0] - p.x) >= Math.abs(target[1] - p.y) ? dx : 0,
      Math.abs(target[0] - p.x) >= Math.abs(target[1] - p.y) ? 0 : dy);
  } else {
    const [nx, ny] = path[0];
    world.step(nx - p.x, ny - p.y);
  }
  // Stuck (a blocked step passes no turn, so nothing changed and nothing
  // was struck): try any open direction once, so the pilot never spins
  // in place against the same wall. The order rotates with the turn count,
  // so the same seed still stages the same frame every time.
  if (p.x === beforeX && p.y === beforeY && state.kills === beforeKills) {
    const start = state.turns % DIRS.length;
    for (let i = 0; i < DIRS.length; i += 1) {
      const [dx, dy] = DIRS[(start + i) % DIRS.length];
      world.step(dx, dy);
      if (p.x !== beforeX || p.y !== beforeY) break;
    }
  }
  return state.dead || state.won;
}

/**
 * Set `world` to the named scene and return the screen to draw over it
 * and the best score to show. Any name other than play/return/end is the
 * title scene.
 */
export function stageShot(name, world) {
  const { state } = world;
  if (name !== 'play' && name !== 'return' && name !== 'end') {
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    // Play until an ordinary encounter is on screen: a foe beside the
    // adventurer, with gear already in the panel.
    for (let turn = 0; turn < 120; turn += 1) {
      if (autopilotTurn(world)) break;
      if (state.turns >= 10 && adjacentFoes(world).length > 0) break;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'return') {
    // Finish the quest, then walk a dozen turns back through the pass
    // the mountain has changed.
    for (let turn = 0; turn < 600 && !state.questDone && !state.dead; turn += 1) {
      autopilotTurn(world);
    }
    for (let turn = 0; turn < 12 && !state.dead && !state.won; turn += 1) {
      autopilotTurn(world);
    }
    return { screen: state.dead || state.won ? SCREEN_OVER : SCREEN_PLAY, best: 0 };
  }
  // end: play the run out, to the mountain or home. If the pilot cannot
  // finish the run in the cap, show the game as it stands — never an
  // outcome the run did not reach.
  for (let turn = 0; turn < 3000 && !state.dead && !state.won; turn += 1) {
    autopilotTurn(world);
  }
  if (!state.dead && !state.won) return { screen: SCREEN_PLAY, best: 0 };
  return { screen: SCREEN_OVER, best: state.won ? state.turns : 0 };
}
