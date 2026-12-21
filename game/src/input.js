// Keyboard and mouse controls. Mouse position steers while the button is
// held (or after pressing T to latch mouse steering); keys always work.
export function createInput(canvas, hooks) {
  const keys = new Set();
  const input = {
    throttleUp: false, throttleDown: false, rollLeft: false, rollRight: false,
    pitchUp: false, pitchDown: false, rudderLeft: false, rudderRight: false,
    mouseSteer: false, mouseX: 0, mouseY: 0, mouseLatched: false,
  };
  const refresh = () => {
    input.throttleUp = keys.has("KeyW") || keys.has("ShiftLeft") || keys.has("ShiftRight");
    input.throttleDown = keys.has("KeyS") || keys.has("ControlLeft") || keys.has("ControlRight");
    input.rollLeft = keys.has("ArrowLeft") || keys.has("KeyA");
    input.rollRight = keys.has("ArrowRight") || keys.has("KeyD");
    input.pitchUp = keys.has("ArrowUp");
    input.pitchDown = keys.has("ArrowDown");
    input.rudderLeft = keys.has("KeyQ");
    input.rudderRight = keys.has("KeyE");
    input.brake = keys.has("KeyB") || keys.has("Space");
  };
  window.addEventListener("keydown", (event) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) hooks.onKey(event.code);
    keys.add(event.code);
    refresh();
  });
  window.addEventListener("keyup", (event) => { keys.delete(event.code); refresh(); });
  window.addEventListener("blur", () => { keys.clear(); refresh(); input.mouseSteer = input.mouseLatched; });
  const trackMouse = (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    input.mouseY = ((event.clientY - rect.top) / rect.height) * 2 - 1;
  };
  canvas.addEventListener("pointermove", trackMouse);
  canvas.addEventListener("pointerdown", (event) => {
    trackMouse(event);
    input.mouseSteer = true;
    hooks.onPointer(event, input);
  });
  window.addEventListener("pointerup", () => { input.mouseSteer = input.mouseLatched; });
  canvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    hooks.onWheel(event.deltaY < 0 ? 1 : -1);
  }, { passive: false });
  input.toggleMouseLatch = () => {
    input.mouseLatched = !input.mouseLatched;
    input.mouseSteer = input.mouseLatched;
    return input.mouseLatched;
  };
  return input;
}
export const CONTROL_LINES = [
  "W / S or wheel — throttle        ↑ ↓ — pitch (climb / dive)",
  "← → or A / D — bank & turn       Q / E — rudder",
  "Hold mouse — steer with pointer   T — latch mouse steering",
  "G gear · F flaps · X drop parcel · L lights · C camera",
  "B / Space brake · P pause · M mute · R restart · 1–6 mission · Enter fly",
];
