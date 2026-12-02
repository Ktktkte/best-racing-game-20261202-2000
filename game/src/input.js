// Keyboard + mouse input. Keys are tracked by code so WASD and arrows
// both work; mouse position and clicks drive the menu buttons.
export function createInput() {
  const keys = new Set();
  // Latched presses: a quick tap between frames must not be lost, so a
  // keydown latches a flag that pressed() consumes, independent of the
  // held-key set (which keyup clears).
  const pressedFlags = new Set();
  const state = {
    keys,
    mouseX: 0,
    mouseY: 0,
    clicked: false,
    clickX: 0,
    clickY: 0,
  };

  function onKeyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) pressedFlags.add(e.code);
    keys.add(e.code);
  }
  function onKeyUp(e) {
    keys.delete(e.code);
  }
  function onMouseMove(e) {
    const rect = e.target.getBoundingClientRect();
    state.mouseX = e.clientX - rect.left;
    state.mouseY = e.clientY - rect.top;
  }
  function onMouseDown(e) {
    const rect = e.target.getBoundingClientRect();
    state.clickX = e.clientX - rect.left;
    state.clickY = e.clientY - rect.top;
    state.clicked = true;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  return {
    state,
    attach(canvas) {
      canvas.addEventListener('mousemove', onMouseMove);
      canvas.addEventListener('mousedown', onMouseDown);
    },
    // True while held.
    down(...codes) {
      return codes.some((c) => keys.has(c));
    },
    // True once after a press; callers consume it.
    pressed(code) {
      if (pressedFlags.has(code)) {
        pressedFlags.delete(code);
        return true;
      }
      return false;
    },
    consumeClick() {
      if (!state.clicked) return null;
      state.clicked = false;
      return { x: state.clickX, y: state.clickY };
    },
  };
}
