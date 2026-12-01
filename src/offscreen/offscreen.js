// Offscreen helper: plays the alarm and parses the services page HTML.

// Each sound schedules one cycle of notes on `out` starting at time `t`, and
// returns the cycle length in seconds. The cycle repeats until stopped.
function note(ctx, out, { type = "sine", freq, to, start, dur, peak = 1 }) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, start + dur);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peak, start + 0.02);
  gain.gain.setValueAtTime(peak, start + Math.max(0.03, dur - 0.08));
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(gain).connect(out);
  osc.start(start);
  osc.stop(start + dur + 0.02);
}

const SOUNDS = {
  siren(ctx, out, t) {
    note(ctx, out, { type: "sawtooth", freq: 520, to: 1350, start: t, dur: 0.55, peak: 0.5 });
    note(ctx, out, { type: "sawtooth", freq: 1350, to: 520, start: t + 0.55, dur: 0.55, peak: 0.5 });
    return 1.25;
  },
  beeps(ctx, out, t) {
    note(ctx, out, { type: "square", freq: 880, start: t, dur: 0.22, peak: 0.45 });
    note(ctx, out, { type: "square", freq: 660, start: t + 0.3, dur: 0.22, peak: 0.45 });
    return 0.8;
  },
  chime(ctx, out, t) {
    [1047, 1319, 1568, 2093].forEach((f, i) =>
      note(ctx, out, { type: "sine", freq: f, start: t + i * 0.16, dur: 0.9, peak: 0.6 }));
    return 1.8;
  },
  klaxon(ctx, out, t) {
    for (let i = 0; i < 3; i++) {
      note(ctx, out, { type: "sawtooth", freq: 330, start: t + i * 0.32, dur: 0.24, peak: 0.45 });
      note(ctx, out, { type: "sawtooth", freq: 415, start: t + i * 0.32, dur: 0.24, peak: 0.3 });
    }
    return 1.3;
  }
};

const alarm = {
  ctx: null,
  master: null,
  until: 0,
  timer: null,
  sound: "siren",

  start({ minutes = 10, sound = "siren", volume = 0.8 }) {
    this.until = Date.now() + minutes * 60000;
    this.sound = SOUNDS[sound] ? sound : "siren";
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
    }
    this.master.gain.value = Math.min(1, Math.max(0.05, Number(volume) || 0.8));
    if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
    if (!this.timer) this.cycle();
    return { ok: true, sound: this.sound, volume: this.master.gain.value };
  },

  cycle() {
    if (Date.now() > this.until) return this.stop();
    const seconds = SOUNDS[this.sound](this.ctx, this.master, this.ctx.currentTime + 0.02);
    this.timer = setTimeout(() => { this.timer = null; this.cycle(); }, seconds * 1000);
  },

  stop() {
    this.until = 0;
    clearTimeout(this.timer);
    this.timer = null;
  }
};

chrome.runtime.onMessage.addListener((message, _sender, reply) => {
  if (!message || message.target !== "offscreen") return false;
  if (message.type === "parse") {
    const doc = new DOMParser().parseFromString(message.html, "text/html");
    reply({ loggedIn: SRRows.loggedIn(doc), rows: SRRows.read(doc, message.base) });
  } else if (message.type === "siren-start") {
    reply(alarm.start(message));
  } else if (message.type === "siren-stop") {
    alarm.stop();
    reply({ ok: true });
  }
  return false;
});
