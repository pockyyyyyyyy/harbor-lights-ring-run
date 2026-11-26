// Keyboard and mouse, one place: arrows or WASD on the stick, Shift/Ctrl
// (or W/S) on the throttle, Space or a click to confirm, P to pause, R to
// fly again. The mouse steers too — hold the button and point where the
// Skylark should go.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let mouseSteer = null; // {x, y} in -1..1 while the button is held
  let mouseDown = false;

  function keyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    keys.add(event.key.toLowerCase());
    if (event.key === ' ' || event.key === 'Enter') actions |= ACTION_CONFIRM;
    if (event.key === 'p' || event.key === 'P' || event.key === 'Escape') actions |= ACTION_PAUSE;
    if (event.key === 'r' || event.key === 'R') actions |= ACTION_RESTART;
  }

  function keyUp(event) {
    keys.delete(event.key.toLowerCase());
  }

  function mouseMove(event) {
    if (!mouseDown) return;
    const rect = canvas.getBoundingClientRect();
    mouseSteer = {
      x: ((event.clientX - rect.left) / rect.width) * 2 - 1,
      y: ((event.clientY - rect.top) / rect.height) * 2 - 1,
    };
  }

  function mouseDownHandler(event) {
    mouseDown = true;
    mouseMove(event);
    actions |= ACTION_CONFIRM;
  }

  function mouseUpHandler() {
    mouseDown = false;
    mouseSteer = null;
  }

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  canvas.addEventListener('mousemove', mouseMove);
  canvas.addEventListener('mousedown', mouseDownHandler);
  window.addEventListener('mouseup', mouseUpHandler);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  /** The stick this frame: pitch and bank in -1..1, throttle in 0..1. */
  function control(currentThrottle) {
    let pitch = 0;
    let bank = 0;
    if (keys.has('arrowup')) pitch += 1;
    if (keys.has('arrowdown')) pitch -= 1;
    if (keys.has('arrowleft')) bank -= 1;
    if (keys.has('arrowright')) bank += 1;
    if (mouseSteer) {
      // Pointing above the centre climbs, below it dives; the plane banks
      // toward the pointer, harder the further out it sits.
      pitch += clamp(-mouseSteer.y * 1.4, -1, 1);
      bank += clamp(mouseSteer.x * 1.4, -1, 1);
    }
    let throttle = currentThrottle;
    if (keys.has('shift')) throttle = Math.min(1, throttle + 0.008);
    if (keys.has('control')) throttle = Math.max(0, throttle - 0.008);
    if (keys.has('w')) throttle = Math.min(1, throttle + 0.012);
    if (keys.has('s')) throttle = Math.max(0, throttle - 0.012);
    return {
      pitch: clamp(pitch, -1, 1),
      bank: clamp(bank, -1, 1),
      throttle,
    };
  }

  function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  }

  return { control, takeActions };
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
