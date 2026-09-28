export class LakeAudio {
  constructor() {
    this.ctx = null;
    this.volume = 0.35;
  }
  async start() {
    try {
      if (!this.ctx) {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.volume;
        this.master.connect(this.ctx.destination);
        const b = this.ctx.createBuffer(
            1,
            this.ctx.sampleRate * 3,
            this.ctx.sampleRate,
          ),
          d = b.getChannelData(0);
        let n = 0;
        for (let i = 0; i < d.length; i++) {
          n = (n + (Math.random() * 2 - 1) * 0.03) / 1.03;
          d[i] = n;
        }
        const src = this.ctx.createBufferSource();
        src.buffer = b;
        src.loop = true;
        const filter = this.ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = 550;
        const gain = this.ctx.createGain();
        gain.gain.value = 0.55;
        src.connect(filter).connect(gain).connect(this.master);
        src.start();
      }
      await this.ctx.resume();
    } catch {}
  }
  setVolume(v) {
    this.volume = v;
    if (this.master) this.master.gain.value = v;
  }
  tone(freq = 700, duration = 0.15, type = "sine", gain = 0.16) {
    if (!this.ctx || this.ctx.state !== "running") return;
    const t = this.ctx.currentTime,
      o = this.ctx.createOscillator(),
      g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(freq * 0.65, t + duration);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + duration);
  }
  splash() {
    this.tone(95, 0.5, "triangle", 0.32);
    this.tone(240, 0.18, "sine", 0.12);
  }
}
