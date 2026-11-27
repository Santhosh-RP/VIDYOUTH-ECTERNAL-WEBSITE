/**
 * Ambient sound for the cinematic site, synthesised with Web Audio (no files):
 * a soft drone (detuned oscillators through a slowly breathing low-pass),
 * faint wind, a whoosh that swells while the particle swarm transforms, and a
 * gentle tick on chapter changes. Off by default; starts only after the
 * visitor chooses sound (a user gesture, as browsers require).
 */
export class Ambient {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private whooshGain: GainNode | null = null;
  private whooshFilter: BiquadFilterNode | null = null;
  private nodes: AudioScheduledSourceNode[] = [];
  on = false;

  private noiseBuffer(ctx: AudioContext) {
    const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  start() {
    if (this.on) return;
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx ?? new AC();
    this.ctx = ctx;
    if (ctx.state === "suspended") void ctx.resume();
    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    master.gain.linearRampToValueAtTime(0.32, ctx.currentTime + 2.5);
    this.master = master;

    // Drone: three detuned voices through a breathing low-pass
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 380;
    lp.Q.value = 0.7;
    lp.connect(master);
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.06;
    lfoGain.gain.value = 160;
    lfo.connect(lfoGain).connect(lp.frequency);
    lfo.start();
    this.nodes.push(lfo);
    ([[55, "sine", 0.32], [82.41, "sine", 0.18], [110.3, "sawtooth", 0.035]] as [number, OscillatorType, number][]).forEach(([f, type, g]) => {
      const o = ctx.createOscillator();
      const gain = ctx.createGain();
      o.type = type;
      o.frequency.value = f;
      o.detune.value = (Math.random() - 0.5) * 8;
      gain.gain.value = g;
      o.connect(gain).connect(lp);
      o.start();
      this.nodes.push(o);
    });

    // Wind + whoosh share one noise source
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer(ctx);
    noise.loop = true;
    const wind = ctx.createBiquadFilter();
    wind.type = "bandpass";
    wind.frequency.value = 520;
    wind.Q.value = 0.6;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.035;
    noise.connect(wind).connect(windGain).connect(master);
    const wf = ctx.createBiquadFilter();
    wf.type = "bandpass";
    wf.frequency.value = 300;
    wf.Q.value = 1.1;
    const wg = ctx.createGain();
    wg.gain.value = 0;
    noise.connect(wf).connect(wg).connect(master);
    noise.start();
    this.nodes.push(noise);
    this.whooshFilter = wf;
    this.whooshGain = wg;
    this.on = true;
  }

  stop() {
    if (!this.on || !this.ctx || !this.master) return;
    const ctx = this.ctx, master = this.master, nodes = this.nodes;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
    master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.6);
    setTimeout(() => { nodes.forEach((n) => { try { n.stop(); } catch { /* already stopped */ } }); master.disconnect(); }, 700);
    this.nodes = [];
    this.master = null;
    this.on = false;
  }

  /** 0..1 — how much the swarm is in flight right now. */
  morph(level: number) {
    if (!this.on || !this.ctx || !this.whooshGain || !this.whooshFilter) return;
    const t = this.ctx.currentTime;
    this.whooshGain.gain.setTargetAtTime(level * 0.16, t, 0.12);
    this.whooshFilter.frequency.setTargetAtTime(300 + level * 1700, t, 0.15);
  }

  tick() {
    if (!this.on || !this.ctx || !this.master) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(1320, t);
    o.frequency.exponentialRampToValueAtTime(660, t + 0.12);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.09, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + 0.2);
  }

  /** Silence while the tab is hidden; resume when it comes back. */
  setPaused(paused: boolean) {
    if (!this.on || !this.ctx) return;
    void (paused ? this.ctx.suspend() : this.ctx.resume());
  }

  dispose() {
    this.stop();
    setTimeout(() => { void this.ctx?.close(); this.ctx = null; }, 800);
  }
}
