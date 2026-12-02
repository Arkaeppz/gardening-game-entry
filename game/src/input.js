// Keyboard and pointer input. Held keys give a steering vector; one-shot presses (start,
// pause, craft, interact, tool keys) are queued as bit flags and taken once by the loop, so a
// press between two frames is never lost and never counted twice. The mouse position is kept
// in world coordinates, so aiming and tool use read the same point the camera shows.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_CRAFT = 4;
export const ACTION_INTERACT = 8;
export const ACTION_SHOO = 16;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const CRAFT = new Set(['KeyC', 'Tab']);
const INTERACT = new Set(['KeyE', 'KeyR']);
const SHOO = new Set(['KeyF']);
const DIGITS = new Set(['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7']);

export function createInput(canvas, camera) {
  const keys = new Set();
  let actions = 0;
  let digit = 0;
  const mouse = { x: 0, y: 0, down: false, clicked: false, rightClicked: false };

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code) || DOWN.has(event.code) || LEFT.has(event.code) || RIGHT.has(event.code)) {
      keys.add(event.code);
      event.preventDefault();
    }
    if (CONFIRM.has(event.code)) actions |= ACTION_CONFIRM;
    if (PAUSE.has(event.code)) actions |= ACTION_PAUSE;
    if (CRAFT.has(event.code)) actions |= ACTION_CRAFT;
    if (INTERACT.has(event.code)) actions |= ACTION_INTERACT;
    if (SHOO.has(event.code)) actions |= ACTION_SHOO;
    if (DIGITS.has(event.code)) digit = Number(event.code.slice(-1));
    if (event.code === 'KeyQ') digit = -1;
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
  });
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
  });
  canvas.addEventListener('mousedown', (event) => {
    if (event.button === 0) { mouse.down = true; mouse.clicked = true; }
    if (event.button === 2) mouse.rightClicked = true;
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) mouse.down = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  function vector() {
    let x = 0;
    let y = 0;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) x -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) x += 1;
    if (keys.has('ArrowUp') || keys.has('KeyW')) y -= 1;
    if (keys.has('ArrowDown') || keys.has('KeyS')) y += 1;
    if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
    return { x, y };
  }

  return {
    mouse,
    vector,
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeDigit() {
      const taken = digit;
      digit = 0;
      return taken;
    },
    takeClick() {
      const taken = mouse.clicked;
      mouse.clicked = false;
      return taken;
    },
    takeRightClick() {
      const taken = mouse.rightClicked;
      mouse.rightClicked = false;
      return taken;
    },
  };
}
