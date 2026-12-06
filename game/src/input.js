// KALA BELT — keyboard and mouse input. Keys are held state plus an edge
// set (`pressed`) the game consumes once per frame; a canvas click drops a
// navigation marker at the clicked screen point. Clicks are scaled into
// the canvas's own 1280x720 space, so the marker lands where the pilot
// pointed even when the page shows the game at another size.

export const VIEW_W = 1280;
export const VIEW_H = 720;

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    pressed: new Set(),
    mouse: { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 },
    get thrust() { return this.keys.has('KeyW') || this.keys.has('ArrowUp'); },
    get brake() { return this.keys.has('KeyS') || this.keys.has('ArrowDown'); },
    get left() { return this.keys.has('KeyA') || this.keys.has('ArrowLeft'); },
    get right() { return this.keys.has('KeyD') || this.keys.has('ArrowRight'); },
  };

  const GAME_KEYS = new Set([
    'KeyW', 'KeyA', 'KeyS', 'KeyD',
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
    'KeyE', 'KeyF', 'KeyR', 'KeyM', 'KeyX', 'Space', 'Enter',
  ]);

  function onKeyDown(e) {
    if (!GAME_KEYS.has(e.code)) return;
    e.preventDefault();
    if (!e.repeat) {
      input.keys.add(e.code);
      input.pressed.add(e.code);
    }
  }
  function onKeyUp(e) {
    input.keys.delete(e.code);
  }
  function onBlur() {
    input.keys.clear();
  }
  function onClick(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = VIEW_W / Math.max(1, rect.width);
    const scaleY = VIEW_H / Math.max(1, rect.height);
    input.mouse.x = (e.clientX - rect.left) * scaleX;
    input.mouse.y = (e.clientY - rect.top) * scaleY;
    input.mouse.clicked = true;
    input.mouse.clickX = input.mouse.x;
    input.mouse.clickY = input.mouse.y;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('click', onClick);

  input.wasPressed = function wasPressed(code) {
    return this.pressed.has(code);
  };
  input.endFrame = function endFrame() {
    this.pressed.clear();
    this.mouse.clicked = false;
  };
  return input;
}
