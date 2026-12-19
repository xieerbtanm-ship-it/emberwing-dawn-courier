// Keyboard and mouse, folded into three gentle numbers each frame:
// pitch, roll and throttle change. The mouse steers by where it rests
// relative to the middle of the sky; keys always win while held.

export class PilotInput {
  constructor(canvas) {
    this.keys = new Set();
    this.mouseX = 0.5;
    this.mouseY = 0.5;
    this.mouseSeen = false;
    this.clicked = null;
    this.pressed = new Set();

    window.addEventListener("keydown", (e) => {
      const k = e.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
      if (!e.repeat) this.pressed.add(k);
      this.keys.add(k);
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener("blur", () => this.keys.clear());

    canvas.addEventListener("pointermove", (e) => {
      const rect = canvas.getBoundingClientRect();
      this.mouseX = (e.clientX - rect.left) / rect.width;
      this.mouseY = (e.clientY - rect.top) / rect.height;
      this.mouseSeen = true;
    });
    canvas.addEventListener("pointerdown", (e) => {
      const rect = canvas.getBoundingClientRect();
      this.clicked = {
        x: ((e.clientX - rect.left) / rect.width) * canvas.width,
        y: ((e.clientY - rect.top) / rect.height) * canvas.height,
      };
    });
  }

  takePress(key) {
    if (!this.pressed.has(key)) return false;
    this.pressed.delete(key);
    return true;
  }

  takeClick() {
    const click = this.clicked;
    this.clicked = null;
    return click;
  }

  controls() {
    const k = this.keys;
    let pitch = 0, roll = 0, throttleDelta = 0;
    if (k.has("w") || k.has("arrowup")) pitch += 1;
    if (k.has("s") || k.has("arrowdown")) pitch -= 1;
    if (k.has("a") || k.has("arrowleft")) roll -= 1;
    if (k.has("d") || k.has("arrowright")) roll += 1;
    if (k.has("shift") || k.has("=") || k.has("+")) throttleDelta += 1;
    if (k.has("control") || k.has("-") || k.has("_")) throttleDelta -= 1;
    if (pitch === 0 && roll === 0 && this.mouseSeen) {
      const dx = this.mouseX - 0.5, dy = this.mouseY - 0.5;
      if (Math.abs(dx) > 0.06) roll = Math.max(-1, Math.min(1, dx * 2.6));
      if (Math.abs(dy) > 0.07) pitch = Math.max(-1, Math.min(1, -dy * 2.4));
    }
    return { pitch, roll, throttleDelta };
  }
}
