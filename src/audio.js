/** Gesture-unlocked procedural audio; no downloads, samples or model loading. */
export class LakeAudio {
  constructor() {
    this.ctx = null;
    this.volume = 0.55;
    this.levels = { ambience: 0.35, sfx: 0.7, ui: 0.35 };
    this.voices = 0;
    this.lastReel = 0;
    this.lastBird = 0;
    this.lastLapping = 0;
    this.lastWarning = 0;
    this.lastRun = 0;
    this.failed = false;
  }
  async start() {
    if (this.failed) return false;
    try {
      if (!this.ctx) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) {
          this.failed = true;
          return false;
        }
        this.ctx = new Audio();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.volume;
        const limiter = this.ctx.createDynamicsCompressor();
        limiter.threshold.value = -12;
        limiter.knee.value = 16;
        limiter.ratio.value = 5;
        this.master.connect(limiter).connect(this.ctx.destination);
        this.buses = {};
        for (const [name, v] of Object.entries(this.levels)) {
          const g = this.ctx.createGain();
          g.gain.value = v;
          g.connect(this.master);
          this.buses[name] = g;
        }
        this.noise = this.ctx.createBuffer(
          1,
          this.ctx.sampleRate * 3,
          this.ctx.sampleRate,
        );
        const d = this.noise.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        this.wind = this.loop("lowpass", 360, 0.018);
        this.rain = this.loop("highpass", 1500, 0);
      }
      if (this.ctx.state !== "running") await this.ctx.resume();
      return this.ctx.state === "running";
    } catch {
      this.failed = true;
      return false;
    }
  }
  loop(type, freq, gain) {
    const src = this.ctx.createBufferSource(),
      filter = this.ctx.createBiquadFilter(),
      g = this.ctx.createGain();
    src.buffer = this.noise;
    src.loop = true;
    filter.type = type;
    filter.frequency.value = freq;
    g.gain.value = gain;
    src.connect(filter).connect(g).connect(this.buses.ambience);
    src.start();
    return { gain: g.gain, filter };
  }
  setVolume(v) {
    this.volume = v;
    if (this.master)
      this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.04);
  }
  setMix(save) {
    for (const name of ["ambience", "sfx", "ui"]) {
      const v = save[name + "Volume"] ?? this.levels[name];
      this.levels[name] = v;
      if (this.buses)
        this.buses[name].gain.setTargetAtTime(v, this.ctx.currentTime, 0.04);
    }
  }
  voice({
    freq = 440,
    end = freq,
    duration = 0.15,
    gain = 0.1,
    type = "sine",
    bus = "sfx",
    noise = false,
    delay = 0,
    filter = "bandpass",
    q = 0.6,
  }) {
    if (!this.ctx || this.ctx.state !== "running" || this.voices >= 24) return;
    const t = this.ctx.currentTime + delay,
      g = this.ctx.createGain(),
      src = noise ? this.ctx.createBufferSource() : this.ctx.createOscillator();
    let shape;
    if (noise) {
      src.buffer = this.noise;
      shape = this.ctx.createBiquadFilter();
      shape.type = filter;
      shape.Q.value = q;
      shape.frequency.setValueAtTime(freq, t);
      shape.frequency.exponentialRampToValueAtTime(
        Math.max(30, end),
        t + duration,
      );
      src.connect(shape).connect(g);
    } else {
      src.type = type;
      src.frequency.setValueAtTime(freq, t);
      src.frequency.exponentialRampToValueAtTime(
        Math.max(20, end),
        t + duration,
      );
      src.connect(g);
    }
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    g.connect(this.buses[bus]);
    this.voices++;
    src.onended = () => {
      this.voices--;
      src.disconnect();
      shape?.disconnect();
      g.disconnect();
    };
    src.start(t);
    src.stop(t + duration + 0.02);
  }
  tone(freq = 700, duration = 0.15, type = "sine", gain = 0.1) {
    this.voice({ freq, end: freq * 0.7, duration, type, gain });
  }
  splash(size = 1) {
    this.voice({
      noise: true,
      freq: 1600,
      end: 180,
      duration: 0.5,
      gain: 0.32 * size,
      filter: "lowpass",
    });
    this.voice({ freq: 170, end: 55, duration: 0.25, gain: 0.18 * size });
    for (let i = 0; i < 3; i++)
      this.voice({
        noise: true,
        freq: 2800 + i * 180,
        end: 900,
        duration: 0.17,
        gain: 0.07 * size,
        delay: 0.12 + i * 0.065,
      });
  }
  play(name) {
    if (name === "ui")
      this.voice({
        freq: 850,
        end: 650,
        duration: 0.035,
        gain: 0.1,
        bus: "ui",
        type: "triangle",
      });
    if (name === "cast") {
      this.voice({
        noise: true,
        freq: 350,
        end: 2800,
        duration: 0.18,
        gain: 0.22,
      });
      this.voice({
        noise: true,
        freq: 2100,
        end: 250,
        duration: 0.36,
        gain: 0.12,
        delay: 0.16,
      });
    }
    if (name === "hook") {
      this.voice({
        noise: true,
        freq: 3200,
        end: 700,
        duration: 0.09,
        gain: 0.16,
      });
      this.voice({ freq: 220, end: 90, duration: 0.13, gain: 0.12 });
    }
    if (name === "bite") {
      this.splash(0.25);
      this.voice({ freq: 1040, end: 1280, duration: 0.09, gain: 0.16 });
      this.voice({
        freq: 1280,
        end: 1560,
        duration: 0.12,
        gain: 0.14,
        delay: 0.13,
      });
    }
    if (name === "catch") {
      this.splash(0.7);
      [523, 659, 784, 1046].forEach((freq, i) =>
        this.voice({
          freq,
          end: freq,
          duration: 0.32,
          gain: 0.08,
          delay: i * 0.11,
          type: "triangle",
        }),
      );
    }
    if (name === "sell" || name === "upgrade")
      [990, 1320, 1760].forEach((freq, i) =>
        this.voice({
          freq,
          end: freq * 0.95,
          duration: 0.14,
          gain: 0.065,
          delay: i * 0.055,
          type: "triangle",
        }),
      );
    if (name === "snap") {
      this.voice({
        noise: true,
        freq: 4500,
        end: 1700,
        duration: 0.055,
        gain: 0.26,
      });
      this.voice({
        freq: 130,
        end: 40,
        duration: 0.5,
        gain: 0.1,
        type: "triangle",
      });
    }
    if (name === "miss" || name === "escaped")
      this.voice({
        freq: 380,
        end: 190,
        duration: 0.3,
        gain: 0.08,
        type: "triangle",
      });
  }
  update(game, save, paused = false) {
    if (!this.ctx || this.ctx.state !== "running") return;
    const t = this.ctx.currentTime,
      wet = ["rain", "storm"].includes(save.weather);
    this.rain.gain.setTargetAtTime(
      wet ? (save.weather === "storm" ? 0.15 : 0.075) : 0,
      t,
      0.7,
    );
    this.wind.gain.setTargetAtTime(
      save.weather === "storm" ? 0.08 : 0.025,
      t,
      0.7,
    );
    if (t - this.lastLapping > 4 + Math.random() * 3) {
      this.lastLapping = t;
      this.voice({
        noise: true,
        freq: 620,
        end: 160,
        duration: 1.9,
        gain: 0.055,
        bus: "ambience",
        filter: "lowpass",
      });
    }
    if (!wet && save.hour >= 6 && save.hour < 20 && t - this.lastBird > 13) {
      this.lastBird = t;
      for (let i = 0; i < 3; i++)
        this.voice({
          freq: 1800 + Math.random() * 700,
          end: 3100,
          duration: 0.075,
          gain: 0.017,
          bus: "ambience",
          delay: i * 0.15,
        });
    }
    if (paused || game.state !== "fight") return;
    if (
      (game.reeling || (save.autoReel && game.tension < 0.66)) &&
      t - this.lastReel > 0.08
    ) {
      this.lastReel = t;
      this.voice({
        noise: true,
        freq: 1700 + Math.random() * 600,
        end: 600,
        duration: 0.027,
        gain: 0.09,
      });
      this.voice({
        freq: 110,
        end: 85,
        duration: 0.05,
        gain: 0.045,
        type: "triangle",
      });
    }
    if (game.surge && t - this.lastRun > 0.32) {
      this.lastRun = t;
      this.voice({
        noise: true,
        freq: 3600,
        end: 1800,
        duration: 0.18,
        gain: 0.055,
      });
    }
    if (game.tension > 0.8 && t - this.lastWarning > 0.7) {
      this.lastWarning = t;
      this.voice({
        freq: 260,
        end: 330,
        duration: 0.18,
        gain: 0.06,
        type: "triangle",
      });
    }
  }
}
