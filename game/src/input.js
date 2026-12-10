// Keyboard and touch input. A move is one turn: held keys queue a single
// step per press, so a key held down does not burn turns; one-shot presses
// (start, restart, pause, wait) are queued as bit flags and taken once by
// the loop, so a press between two frames is never lost or counted twice.
//
// Touch: the page shows a D-pad and a WAIT button (see index.html). They
// feed the same queue the keyboard does, so the game plays on a phone.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
// Diagonals, vi-style: Q up-left, E up-right, Z down-left, C down-right.
// A foe strikes when diagonally adjacent too, so the adventurer must be
// able to strike back the same way.
const UP_LEFT = new Set(['KeyQ']);
const UP_RIGHT = new Set(['KeyE']);
const DOWN_LEFT = new Set(['KeyZ']);
const DOWN_RIGHT = new Set(['KeyC']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const WAIT = new Set(['Period', 'KeyX']);

export function createInput(target) {
  let actions = 0;
  // The next move, as [dx, dy]; null when no move is queued.
  let queuedMove = null;
  let queuedWait = false;

  function queueMove(dx, dy) {
    if (!queuedMove) queuedMove = [dx, dy];
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (UP.has(event.code)) queueMove(0, -1);
    else if (DOWN.has(event.code)) queueMove(0, 1);
    else if (LEFT.has(event.code)) queueMove(-1, 0);
    else if (RIGHT.has(event.code)) queueMove(1, 0);
    else if (UP_LEFT.has(event.code)) queueMove(-1, -1);
    else if (UP_RIGHT.has(event.code)) queueMove(1, -1);
    else if (DOWN_LEFT.has(event.code)) queueMove(-1, 1);
    else if (DOWN_RIGHT.has(event.code)) queueMove(1, 1);
    else if (CONFIRM.has(event.code)) actions |= ACTION_CONFIRM;
    else if (PAUSE.has(event.code)) actions |= ACTION_PAUSE;
    else if (WAIT.has(event.code)) queuedWait = true;
    else return;
    event.preventDefault();
  });
  // A key released while the tab is hidden never sends keyup: there is no
  // held state to clear, because moves are queued one at a time.
  window.addEventListener('blur', () => {
    queuedMove = null;
    queuedWait = false;
  });

  // Touch controls: buttons with data-move="x,y" or data-wait, in index.html.
  const buttons = document.querySelectorAll('[data-move],[data-wait],[data-confirm]');
  for (const button of buttons) {
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      if (button.dataset.move) {
        const [dx, dy] = button.dataset.move.split(',').map(Number);
        queueMove(dx, dy);
      } else if (button.dataset.wait !== undefined) {
        queuedWait = true;
      } else if (button.dataset.confirm !== undefined) {
        actions |= ACTION_CONFIRM;
      }
    });
  }
  // A tap anywhere on the canvas also starts the game from a title screen.
  target.addEventListener('pointerdown', () => {
    actions |= ACTION_CONFIRM;
  });

  return {
    /** The next queued move, or null. */
    takeMove() {
      const move = queuedMove;
      queuedMove = null;
      return move;
    },
    /** Whether a wait was queued since the last call. */
    takeWait() {
      const waited = queuedWait;
      queuedWait = false;
      return waited;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
