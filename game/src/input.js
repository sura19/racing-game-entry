// The keyboard: arrows and WASD drive, Space spends boost, Enter starts,
// R restarts. The game reads this every fixed step; the browser test drives
// through the same keys, so a passing test means a human can play it.

const KEYS = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'boost',
  Enter: 'enter',
  KeyR: 'restart',
};

export function createInput() {
  const held = new Set();
  const pressed = new Set();
  const onKeyDown = (e) => {
    const name = KEYS[e.code];
    if (!name) return;
    e.preventDefault();
    if (!held.has(name)) pressed.add(name);
    held.add(name);
  };
  const onKeyUp = (e) => {
    const name = KEYS[e.code];
    if (!name) return;
    held.delete(name);
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  return {
    held,
    pressed,
    /** The drive command for this step: throttle, brake, steer, boost. */
    drive() {
      return {
        throttle: held.has('up') ? 1 : 0,
        brake: held.has('down') ? 1 : 0,
        steer: (held.has('left') ? -1 : 0) + (held.has('right') ? 1 : 0),
        boost: held.has('boost'),
      };
    },
    /** True once for a key pressed since the last frame. */
    consume(name) {
      if (pressed.has(name)) {
        pressed.delete(name);
        return true;
      }
      return false;
    },
    endFrame() {
      pressed.clear();
    },
  };
}
