// Pilot's hands: keyboard axes with gentle centring, mouse-drag pitch and bank,
// wheel throttle, and one-shot toggles (flaps, gear, camera, pause, sack drop).
export function createInput(canvas, onAction) {
  const keys = new Set();
  const mouse = { dragging: false, pitch: 0, roll: 0, lastX: 0, lastY: 0 };
  let wheelThrottle = 0;

  const toggleKeys = {
    KeyF: 'flaps', KeyG: 'gear', KeyC: 'camera', KeyP: 'pause',
    KeyR: 'restart', Enter: 'confirm', Space: 'sack', KeyM: 'mute',
    Digit1: 'mission-0', Digit2: 'mission-1', Digit3: 'mission-2',
  };

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys.add(event.code);
    const action = toggleKeys[event.code];
    if (action) {
      event.preventDefault();
      onAction(action);
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointerdown', (event) => {
    mouse.dragging = true;
    mouse.lastX = event.clientX;
    mouse.lastY = event.clientY;
    canvas.setPointerCapture(event.pointerId);
    onAction('pointer-confirm');
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!mouse.dragging) return;
    mouse.roll = Math.max(-1, Math.min(1, mouse.roll + (event.clientX - mouse.lastX) / 130));
    mouse.pitch = Math.max(-1, Math.min(1, mouse.pitch - (event.clientY - mouse.lastY) / 130));
    mouse.lastX = event.clientX;
    mouse.lastY = event.clientY;
  });
  const release = () => { mouse.dragging = false; };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    wheelThrottle += event.deltaY < 0 ? 0.09 : -0.09;
  }, { passive: false });

  // Axes for this frame. Keyboard wins; the mouse stick eases back to centre so a
  // drag is a nudge you hold, not a trim you forget about.
  function read(dt) {
    const axis = (neg, pos) => (keys.has(pos) ? 1 : 0) - (keys.has(neg) ? 1 : 0);
    const pitchKeys = axis('ArrowDown', 'ArrowUp');
    const rollKeys = axis('KeyA', 'KeyD') || axis('ArrowLeft', 'ArrowRight');
    if (!mouse.dragging) {
      mouse.pitch *= Math.max(0, 1 - dt * 2.2);
      mouse.roll *= Math.max(0, 1 - dt * 2.2);
    }
    const throttleKeys = axis('KeyS', 'KeyW') || axis('ControlLeft', 'ShiftLeft');
    const throttle = throttleKeys + wheelThrottle;
    wheelThrottle = 0;
    return {
      pitch: pitchKeys !== 0 ? pitchKeys : mouse.pitch,
      roll: rollKeys !== 0 ? rollKeys : mouse.roll,
      yaw: axis('KeyQ', 'KeyE'),
      throttle,
      brake: keys.has('KeyB'),
    };
  }

  return { read };
}
