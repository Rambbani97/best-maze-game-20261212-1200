// INKBOUND ATLAS — keyboard and mouse input.
// One job: turn raw browser events into held directions, one-shot key
// presses and canvas clicks the game loop can consume.

const KEY_TO_DIRECTION = {
  ArrowUp: 'north', KeyW: 'north',
  ArrowRight: 'east', KeyD: 'east',
  ArrowDown: 'south', KeyS: 'south',
  ArrowLeft: 'west', KeyA: 'west',
};

export function createInput(canvas) {
  const heldDirections = [];
  const pressedCodes = [];
  const clicks = [];
  let shiftHeld = false;
  let anyGesture = false;

  function pressDirection(name) {
    const index = heldDirections.indexOf(name);
    if (index >= 0) heldDirections.splice(index, 1);
    heldDirections.push(name);
  }

  function releaseDirection(name) {
    const index = heldDirections.indexOf(name);
    if (index >= 0) heldDirections.splice(index, 1);
  }

  window.addEventListener('keydown', (event) => {
    anyGesture = true;
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') shiftHeld = true;
    const direction = KEY_TO_DIRECTION[event.code];
    if (direction) {
      pressDirection(direction);
      event.preventDefault();
    }
    if (!event.repeat) pressedCodes.push(event.code);
    if (event.code === 'Space') event.preventDefault();
  });

  window.addEventListener('keyup', (event) => {
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') shiftHeld = false;
    const direction = KEY_TO_DIRECTION[event.code];
    if (direction) releaseDirection(direction);
  });

  window.addEventListener('blur', () => {
    heldDirections.length = 0;
    shiftHeld = false;
  });

  canvas.addEventListener('mousedown', (event) => {
    anyGesture = true;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    clicks.push({
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    });
  });

  return {
    heldDirection() {
      return heldDirections.length > 0 ? heldDirections[heldDirections.length - 1] : null;
    },
    sprintHeld() {
      return shiftHeld;
    },
    consumePresses() {
      const taken = pressedCodes.slice();
      pressedCodes.length = 0;
      return taken;
    },
    consumeClicks() {
      const taken = clicks.slice();
      clicks.length = 0;
      return taken;
    },
    sawGesture() {
      return anyGesture;
    },
  };
}
