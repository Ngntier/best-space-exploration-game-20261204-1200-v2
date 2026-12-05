// Keyboard and mouse: WASD/arrows thrust, Space brakes, E scans, P pauses,
// Enter/Space/click confirms. A mouse click on the map drops a nav beacon;
// a click on the SCAN button (drawn by the renderer) starts a scan.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SCAN = 4;

export function createInput(canvas, toWorld) {
  const keys = new Set();
  let actions = 0;
  let click = null;
  let mouse = { x: 0, y: 0 };

  function keyName(event) {
    return event.key.length === 1 ? event.key.toLowerCase() : event.key;
  }

  function onKeyDown(event) {
    const key = keyName(event);
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
    if (event.repeat) return;
    keys.add(key);
    if (key === ' ' || key === 'enter') actions |= ACTION_CONFIRM;
    if (key === 'p' || key === 'escape') actions |= ACTION_PAUSE;
    if (key === 'e') actions |= ACTION_SCAN;
  }

  function onKeyUp(event) {
    keys.delete(keyName(event));
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function onMouseDown(event) {
    const rect = canvas.getBoundingClientRect();
    const at = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    click = { ...at, world: toWorld(at.x, at.y) };
    mouse = at;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);

  function held(...names) {
    return names.some((name) => keys.has(name));
  }

  /** The held thrust/brake/scan state this frame. */
  function direction() {
    return {
      up: held('w', 'arrowup'),
      down: held('s', 'arrowdown'),
      left: held('a', 'arrowleft'),
      right: held('d', 'arrowright'),
      brake: held(' '),
      scan: held('e') || scanButtonHeld,
    };
  }

  /** Edge-triggered actions since the last call (confirm, pause, scan press). */
  function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  }

  /** The last mouse click since the last call, with its world position. */
  function takeClick() {
    const taken = click;
    click = null;
    return taken;
  }

  let scanButtonHeld = false;
  function setScanButtonHeld(value) {
    scanButtonHeld = value;
  }

  return { direction, takeActions, takeClick, setScanButtonHeld, mouse: () => mouse };
}
