// Synthesised sound: every tone is made with WebAudio oscillators, no audio files.
// The context starts on the first user gesture, so the page stays silent until played.

export class Sound {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.thrustGain = null;
    this.thrustOsc = null;
    this.enabled = true;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.35;
      this.master.connect(this.ctx.destination);
      // A low thrust hum that follows the throttle.
      this.thrustOsc = this.ctx.createOscillator();
      this.thrustOsc.type = 'sawtooth';
      this.thrustOsc.frequency.value = 52;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 240;
      this.thrustGain = this.ctx.createGain();
      this.thrustGain.gain.value = 0;
      this.thrustOsc.connect(filter);
      filter.connect(this.thrustGain);
      this.thrustGain.connect(this.master);
      this.thrustOsc.start();
    } catch {
      this.ctx = null;
    }
  }

  setThrust(amount) {
    if (!this.ctx || !this.thrustGain) return;
    const target = this.enabled ? amount * 0.12 : 0;
    this.thrustGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
    this.thrustOsc.frequency.setTargetAtTime(52 + amount * 38, this.ctx.currentTime, 0.1);
  }

  blip(freq, dur, type, vol, when = 0) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(vol || 0.25, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  scanPing() {
    this.blip(880, 0.5, 'sine', 0.2);
    this.blip(1318, 0.4, 'sine', 0.12, 0.07);
  }

  discoveryChime() {
    this.blip(523, 0.35, 'triangle', 0.25);
    this.blip(659, 0.35, 'triangle', 0.25, 0.09);
    this.blip(784, 0.6, 'triangle', 0.28, 0.18);
  }

  dockClunk() {
    this.blip(140, 0.18, 'square', 0.18);
    this.blip(98, 0.3, 'sine', 0.22, 0.1);
  }

  alarm() {
    this.blip(660, 0.16, 'square', 0.12);
    this.blip(660, 0.16, 'square', 0.12, 0.2);
  }

  thud() {
    this.blip(70, 0.2, 'sine', 0.3);
  }
}
