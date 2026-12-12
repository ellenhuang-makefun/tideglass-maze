// Keyboard and mouse input for Tideglass Maze.
// WASD or arrow keys walk, Shift dashes, Space fires the tide pulse,
// and a mouse click drops a chalk waypoint the keeper walks to.
export function createInput(canvas, onClick, onAction) {
  const keys = new Set();
  const state = { x: 0, y: 0, dash: false, pulse: false };

  function refresh() {
    state.x = (keys.has('d') || keys.has('arrowright') ? 1 : 0)
      - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
    state.y = (keys.has('s') || keys.has('arrowdown') ? 1 : 0)
      - (keys.has('w') || keys.has('arrowup') ? 1 : 0);
    state.dash = keys.has('shift');
  }

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
    if (key === ' ' && !event.repeat) state.pulse = true;
    if (!event.repeat) onAction(key);
    keys.add(key);
    refresh();
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.key.toLowerCase());
    refresh();
  });
  canvas.addEventListener('click', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    onClick(x, y);
  });
  return state;
}

export function consumePulse(input) {
  const was = input.pulse;
  input.pulse = false;
  return was;
}
