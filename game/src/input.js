// Keyboard + mouse input. Keys are read live each frame; clicks are delivered as
// {x, y} points the title screen turns into a car choice. Nothing here reaches
// beyond the page: no network, no storage.
export function createInput(canvas) {
  const keys = new Set();
  const clicks = [];
  // Edge-triggered presses: a quick tap can fall between two fixed steps, so
  // keydown records it in a queue the game drains once, instead of polling.
  const presses = [];
  const state = {
    keys,
    clicks,
    /** Drain the queued presses (each press is consumed once). */
    takePresses() {
      return presses.splice(0, presses.length);
    },
    /** Drive input for this frame: throttle, brake, steer (-1 left .. 1 right). */
    drive() {
      const up = keys.has('ArrowUp') || keys.has('KeyW');
      const down = keys.has('ArrowDown') || keys.has('KeyS');
      const left = keys.has('ArrowLeft') || keys.has('KeyA');
      const right = keys.has('ArrowRight') || keys.has('KeyD');
      return {
        throttle: up ? 1 : 0,
        brake: down ? 1 : 0,
        steer: (left ? 1 : 0) - (right ? 1 : 0),
      };
    },
    pressed(code) {
      return keys.has(code);
    },
  };
  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) presses.push(event.code);
    keys.add(event.code);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    clicks.push({
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    });
  });
  return state;
}

/** Drain queued clicks (each click is consumed once, by the screen that owns it). */
export function takeClicks(input) {
  return input.clicks.splice(0, input.clicks.length);
}
