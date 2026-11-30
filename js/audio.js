/**
 * Web Audio API engine for WaveLab 3D
 * Supports single sine tone, two-frequency beats, and Fourier harmonic synthesis.
 */
export class WaveAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.enabled = false;
    this.oscs = [];
    this.gains = [];
  }

  toggle() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    this.enabled = !this.enabled;
    const target = this.enabled ? 0.14 : 0;
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.04);
    return this.enabled;
  }

  _ensureOscCount(count) {
    if (!this.ctx) return;
    while (this.oscs.length < count) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      g.gain.value = 0;
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start();
      this.oscs.push(osc);
      this.gains.push(g);
    }
    // Silence extra oscillators
    for (let i = count; i < this.oscs.length; i++) {
      this.gains[i].gain.setTargetAtTime(0, this.ctx.currentTime, 0.03);
    }
  }

  /** Map simulation frequency (e.g. 0.5-5 Hz) to audible pitch (e.g. 160-660 Hz) */
  setSingleWave(simFreqHz) {
    if (!this.ctx || !this.enabled) return;
    this._ensureOscCount(1);
    const audible = Math.max(110, Math.min(880, 140 + simFreqHz * 110));
    this.oscs[0].frequency.setTargetAtTime(audible, this.ctx.currentTime, 0.03);
    this.gains[0].gain.setTargetAtTime(0.8, this.ctx.currentTime, 0.03);
  }

  /** Play two close frequencies to demonstrate acoustic beats */
  setBeats(f1Sim, f2Sim) {
    if (!this.ctx || !this.enabled) return;
    this._ensureOscCount(2);
    const base = 260;
    const f1 = base + f1Sim * 40;
    const f2 = base + f2Sim * 40;
    this.oscs[0].frequency.setTargetAtTime(f1, this.ctx.currentTime, 0.03);
    this.oscs[1].frequency.setTargetAtTime(f2, this.ctx.currentTime, 0.03);
    this.gains[0].gain.setTargetAtTime(0.5, this.ctx.currentTime, 0.03);
    this.gains[1].gain.setTargetAtTime(0.5, this.ctx.currentTime, 0.03);
  }

  /** Play Fourier harmonics H1..Hn */
  setHarmonics(baseHz, amps) {
    if (!this.ctx || !this.enabled) return;
    const n = amps.length;
    this._ensureOscCount(n);
    let total = amps.reduce((s, a) => s + Math.abs(a), 0) || 1;
    for (let i = 0; i < n; i++) {
      const freq = Math.min(3500, baseHz * (i + 1));
      this.oscs[i].frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.03);
      this.gains[i].gain.setTargetAtTime(Math.abs(amps[i]) / total, this.ctx.currentTime, 0.03);
    }
  }

  silence() {
    if (!this.ctx) return;
    for (let i = 0; i < this.gains.length; i++) {
      this.gains[i].gain.setTargetAtTime(0, this.ctx.currentTime, 0.03);
    }
  }
}
