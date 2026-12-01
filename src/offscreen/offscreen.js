// Offscreen helper: plays the siren and parses the services page HTML.

const siren = {
  ctx: null,
  until: 0,
  timer: null,

  start(minutes) {
    this.until = Date.now() + minutes * 60000;
    if (this.timer) return;
    this.ctx = this.ctx || new AudioContext();
    if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
    this.sweep();
  },

  // One rising-and-falling whoop, repeated: hard to sleep through.
  sweep() {
    if (Date.now() > this.until) return this.stop();
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(1350, t + 0.55);
    osc.frequency.exponentialRampToValueAtTime(520, t + 1.1);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.4, t + 0.05);
    gain.gain.setValueAtTime(0.4, t + 1.0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.15);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 1.2);
    this.timer = setTimeout(() => { this.timer = null; this.sweep(); }, 1250);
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
    siren.start(message.minutes || 10);
    reply({ ok: true });
  } else if (message.type === "siren-stop") {
    siren.stop();
    reply({ ok: true });
  }
  return false;
});
