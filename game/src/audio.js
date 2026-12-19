// Sound, all synthesised in the browser: a puttering engine whose pitch
// follows the throttle, a chime for each ring, a thump for a rough arrival.
// Nothing is loaded; the first key press or click wakes the audio up.

export class CourierAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
  }

  wake() {
    if (this.ctx || typeof AudioContext === "undefined") return;
    try {
      this.ctx = new AudioContext();
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = "sawtooth";
      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 420;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(filter).connect(this.engineGain).connect(this.ctx.destination);
      this.engineOsc.start();
    } catch { this.ctx = null; }
  }

  engine(throttle, flying) {
    if (!this.ctx || !this.engineOsc) return;
    const t = this.ctx.currentTime;
    this.engineOsc.frequency.setTargetAtTime(52 + throttle * 88, t, 0.08);
    this.engineGain.gain.setTargetAtTime(this.muted || !flying ? 0 : 0.028 + throttle * 0.03, t, 0.12);
  }

  tone(freq, when, dur, gain = 0.07, type = "sine") {
    if (!this.ctx || this.muted) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const start = this.ctx.currentTime + when;
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, start);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  ring() { this.tone(880, 0, 0.35); this.tone(1318, 0.09, 0.45); }
  touchdown() { this.tone(96, 0, 0.28, 0.11, "triangle"); this.tone(659, 0.12, 0.4); this.tone(988, 0.24, 0.55); }
  thump() { this.tone(64, 0, 0.4, 0.14, "triangle"); }
  stallWarn() { this.tone(1175, 0, 0.12, 0.035, "square"); }
  toggleMute() { this.muted = !this.muted; return this.muted; }
}
