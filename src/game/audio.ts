// Fully synthesised audio (Web Audio API). Original, licence-free, zero download size.
export interface Emitter {
  panner: PannerNode; gain: GainNode; nodes: AudioNode[]; stop(): void;
  setPos(x: number, y: number, z: number): void;
}

const MUSIC_BOX = [0, 4, 7, 12, 11, 7, 4, 7, 5, 9, 12, 9, 7, 4, 2, 4]; // an original lullaby phrase (semitones above root)

export class AudioEngine {
  ctx!: AudioContext;
  master!: GainNode; sfx!: GainNode; music!: GainNode; amb!: GainNode;
  private noiseBuf!: AudioBuffer;
  private pinkBuf!: AudioBuffer;
  ready = false;
  private vol = { master: 0.9, music: 0.8, sfx: 1 };
  private windGain!: GainNode; private rainGain!: GainNode; private droneGain!: GainNode;
  private tensionGain!: GainNode; private chaseGain!: GainNode; private lpIndoor!: BiquadFilterNode;
  private chaseOsc: OscillatorNode[] = [];
  private hbTimer = 0; private hbRate = 0;
  private phoneTimer: number | null = null;
  private convolver!: ConvolverNode; private reverbSend!: GainNode;
  private indoor = 0;

  init() {
    if (this.ready) { this.ctx.resume(); return; }
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    this.ctx = new AC();
    const c = this.ctx;
    this.master = c.createGain(); this.master.connect(c.destination);
    this.lpIndoor = c.createBiquadFilter(); this.lpIndoor.type = 'lowpass'; this.lpIndoor.frequency.value = 18000;
    this.sfx = c.createGain(); this.music = c.createGain(); this.amb = c.createGain();
    this.sfx.connect(this.master); this.music.connect(this.master);
    this.amb.connect(this.lpIndoor); this.lpIndoor.connect(this.master);
    // buffers
    const len = c.sampleRate * 3;
    this.noiseBuf = c.createBuffer(1, len, c.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.pinkBuf = c.createBuffer(1, len, c.sampleRate);
    const p = this.pinkBuf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913;
      p[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2;
    }
    // reverb (generated impulse)
    this.convolver = c.createConvolver();
    const irLen = c.sampleRate * 2.2;
    const ir = c.createBuffer(2, irLen, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      for (let i = 0; i < irLen; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / irLen, 2.6);
    }
    this.convolver.buffer = ir;
    this.reverbSend = c.createGain(); this.reverbSend.gain.value = 0.25;
    this.reverbSend.connect(this.convolver); this.convolver.connect(this.sfx);
    this.buildAmbience();
    this.ready = true;
    this.setVolumes(this.vol.master, this.vol.music, this.vol.sfx);
  }

  setVolumes(master: number, music: number, sfx: number) {
    this.vol = { master, music, sfx };
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(master, t, 0.05);
    this.music.gain.setTargetAtTime(music, t, 0.05);
    this.sfx.gain.setTargetAtTime(sfx, t, 0.05);
    this.amb.gain.setTargetAtTime(sfx * 0.9, t, 0.05);
  }

  suspend() { if (this.ready) this.ctx.suspend(); }
  resume() { if (this.ready) this.ctx.resume(); }

  private noiseSrc(pink = false, loop = true) {
    const s = this.ctx.createBufferSource(); s.buffer = pink ? this.pinkBuf : this.noiseBuf; s.loop = loop;
    s.loopStart = Math.random() * 1.5; return s;
  }

  private buildAmbience() {
    const c = this.ctx;
    // wind
    const w = this.noiseSrc(true); const wf = c.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 420; wf.Q.value = 0.6;
    this.windGain = c.createGain(); this.windGain.gain.value = 0.35;
    const lfo = c.createOscillator(); lfo.frequency.value = 0.11; const lg = c.createGain(); lg.gain.value = 0.18;
    lfo.connect(lg); lg.connect(this.windGain.gain); lfo.start();
    const lfo2 = c.createOscillator(); lfo2.frequency.value = 0.07; const lg2 = c.createGain(); lg2.gain.value = 220;
    lfo2.connect(lg2); lg2.connect(wf.frequency); lfo2.start();
    w.connect(wf); wf.connect(this.windGain); this.windGain.connect(this.amb); w.start();
    // rain
    const r = this.noiseSrc(false); const rf = c.createBiquadFilter(); rf.type = 'highpass'; rf.frequency.value = 2400;
    const rf2 = c.createBiquadFilter(); rf2.type = 'lowpass'; rf2.frequency.value = 9000;
    this.rainGain = c.createGain(); this.rainGain.gain.value = 0.07;
    r.connect(rf); rf.connect(rf2); rf2.connect(this.rainGain); this.rainGain.connect(this.amb); r.start();
    // drone (two detuned saws, very low)
    this.droneGain = c.createGain(); this.droneGain.gain.value = 0.05;
    const df = c.createBiquadFilter(); df.type = 'lowpass'; df.frequency.value = 180;
    for (const f of [48.9, 49.6, 73.4]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(df); o.start(); }
    df.connect(this.droneGain); this.droneGain.connect(this.music);
    // tension layer: dissonant high sines, volume driven by tension
    this.tensionGain = c.createGain(); this.tensionGain.gain.value = 0;
    for (const f of [466.2, 493.9, 932.3]) {
      const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f;
      const m = c.createOscillator(); m.frequency.value = 0.2 + Math.random() * 0.3; const mg = c.createGain(); mg.gain.value = 3; m.connect(mg); mg.connect(o.frequency); m.start();
      o.connect(this.tensionGain); o.start();
    }
    this.tensionGain.connect(this.music);
    // chase layer
    this.chaseGain = c.createGain(); this.chaseGain.gain.value = 0;
    const cf = c.createBiquadFilter(); cf.type = 'lowpass'; cf.frequency.value = 900;
    for (const f of [55, 58.3, 110.8]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(cf); o.start(); this.chaseOsc.push(o); }
    const pulse = c.createGain(); pulse.gain.value = 0.5;
    const pl = c.createOscillator(); pl.type = 'square'; pl.frequency.value = 2.4; const plg = c.createGain(); plg.gain.value = 0.5; pl.connect(plg); plg.connect(pulse.gain); pl.start();
    cf.connect(pulse); pulse.connect(this.chaseGain); this.chaseGain.connect(this.music);
  }

  // ---- state-driven layers
  setIndoor(f: number) {
    this.indoor = f;
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.lpIndoor.frequency.setTargetAtTime(18000 - f * 15500, t, 0.3);
    this.rainGain.gain.setTargetAtTime(0.07 * (1 - f * 0.7), t, 0.3);
    this.reverbSend.gain.setTargetAtTime(0.18 + f * 0.35, t, 0.3);
  }
  setTension(v: number) { if (this.ready) this.tensionGain.gain.setTargetAtTime(0.02 * v, this.ctx.currentTime, 0.4); }
  setChase(on: boolean) {
    if (!this.ready) return;
    this.chaseGain.gain.setTargetAtTime(on ? 0.16 : 0, this.ctx.currentTime, on ? 0.2 : 1.2);
    this.droneGain.gain.setTargetAtTime(on ? 0.02 : 0.05, this.ctx.currentTime, 0.4);
  }
  setSilence(on: boolean) { // "sudden silence"
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.amb.gain.setTargetAtTime(on ? 0.02 : this.vol.sfx * 0.9, t, on ? 0.05 : 1.5);
    this.droneGain.gain.setTargetAtTime(on ? 0 : 0.05, t, on ? 0.05 : 2);
  }
  setHeartbeat(rate: number) { this.hbRate = rate; }

  update(dt: number) {
    if (!this.ready) return;
    if (this.hbRate > 0.05) {
      this.hbTimer -= dt;
      if (this.hbTimer <= 0) {
        this.hbTimer = 1.1 - this.hbRate * 0.55;
        this.thump(0.12 + this.hbRate * 0.4, 55);
        setTimeout(() => this.thump(0.08 + this.hbRate * 0.3, 48), 160);
      }
    }
  }

  setListener(x: number, y: number, z: number, yaw: number) {
    if (!this.ready) return;
    const l = this.ctx.listener;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    if (l.positionX) {
      const t = this.ctx.currentTime;
      l.positionX.setValueAtTime(x, t); l.positionY.setValueAtTime(y, t); l.positionZ.setValueAtTime(z, t);
      l.forwardX.setValueAtTime(fx, t); l.forwardY.setValueAtTime(0, t); l.forwardZ.setValueAtTime(fz, t);
      l.upX.setValueAtTime(0, t); l.upY.setValueAtTime(1, t); l.upZ.setValueAtTime(0, t);
    } else {
      (l as any).setPosition(x, y, z); (l as any).setOrientation(fx, 0, fz, 0, 1, 0);
    }
  }

  // ---- primitives
  private panner(x: number, y: number, z: number, ref = 3, max = 60): PannerNode {
    const p = this.ctx.createPanner();
    p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = ref; p.maxDistance = max; p.rolloffFactor = 1.4;
    if (p.positionX) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; } else (p as any).setPosition(x, y, z);
    return p;
  }
  private out(pos?: [number, number, number], ref?: number): { dest: AudioNode; cleanup: () => void } {
    if (!pos) return { dest: this.sfx, cleanup: () => { } };
    const p = this.panner(pos[0], pos[1], pos[2], ref);
    p.connect(this.sfx); p.connect(this.reverbSend);
    return { dest: p, cleanup: () => { try { p.disconnect(); } catch { /* */ } } };
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, dest: AudioNode, t0 = 0, endFreq?: number) {
    const c = this.ctx; const t = c.currentTime + t0;
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.02, dur / 4)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
  }
  private burst(dur: number, ftype: BiquadFilterType, freq: number, q: number, vol: number, dest: AudioNode, t0 = 0, endFreq?: number, attack = 0.005) {
    const c = this.ctx; const t = c.currentTime + t0;
    const s = this.noiseSrc(false, true);
    const f = c.createBiquadFilter(); f.type = ftype; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (endFreq) f.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest); s.start(t); s.stop(t + dur + 0.05);
  }
  private after(sec: number, fn: () => void) { setTimeout(fn, sec * 1000 + 50); }

  // ---- gameplay sounds
  footstep(kind: 'dirt' | 'wood' | 'tile' | 'road', vol = 0.5, pos?: [number, number, number], heavy = false) {
    if (!this.ready) return;
    const { dest, cleanup } = this.out(pos, 2);
    const v = vol * (0.7 + Math.random() * 0.5);
    if (kind === 'wood') {
      this.burst(0.09, 'bandpass', 260 + Math.random() * 80, 2.5, v * 0.9, dest);
      this.tone(90 + Math.random() * 20, 0.12, 'sine', v * 0.5, dest);
      if (Math.random() < 0.3) this.tone(180 + Math.random() * 40, 0.4, 'sawtooth', v * 0.06, dest, 0.02, 120);
    } else if (kind === 'tile') {
      this.burst(0.06, 'highpass', 1800, 1, v * 0.5, dest); this.tone(110, 0.08, 'sine', v * 0.4, dest);
    } else if (kind === 'road') {
      this.burst(0.1, 'bandpass', 700, 1.2, v * 0.6, dest); this.tone(80, 0.1, 'sine', v * 0.35, dest);
    } else {
      this.burst(0.14, 'lowpass', 600, 0.8, v * 0.8, dest); this.burst(0.06, 'highpass', 3500, 1, v * 0.12, dest);
    }
    if (heavy) { this.tone(52, 0.25, 'sine', vol * 0.9, dest); this.burst(0.2, 'lowpass', 220, 1, vol * 0.7, dest); }
    this.after(0.8, cleanup);
  }

  doorCreak(pos: [number, number, number], slow = true) {
    if (!this.ready) return;
    const { dest, cleanup } = this.out(pos, 3);
    const d = slow ? 1.5 : 0.7;
    this.tone(150 + Math.random() * 40, d, 'sawtooth', 0.07, dest, 0, 340 + Math.random() * 80);
    this.burst(d, 'bandpass', 500, 12, 0.12, dest, 0, 1100, 0.05);
    this.after(d + 0.2, cleanup);
  }
  doorThud(pos: [number, number, number], slam = false) {
    if (!this.ready) return;
    const { dest, cleanup } = this.out(pos, 3);
    this.tone(slam ? 70 : 100, 0.3, 'sine', slam ? 0.95 : 0.45, dest, 0, 40);
    this.burst(slam ? 0.4 : 0.15, 'lowpass', 900, 1, slam ? 0.8 : 0.3, dest);
    if (slam) this.after(0.1, () => { this.reverbBoom(); });
    this.after(0.7, cleanup);
  }
  rattle(pos: [number, number, number]) {
    if (!this.ready) return;
    const { dest, cleanup } = this.out(pos, 3);
    for (let i = 0; i < 4; i++) this.burst(0.05, 'bandpass', 1400 + Math.random() * 600, 4, 0.3, dest, i * 0.07);
    this.after(0.6, cleanup);
  }
  pickup() { if (!this.ready) return; this.burst(0.08, 'highpass', 4000, 1, 0.18, this.sfx); this.tone(880, 0.18, 'triangle', 0.08, this.sfx, 0.02, 1320); }
  paper() { if (!this.ready) return; this.burst(0.25, 'bandpass', 3200, 0.8, 0.22, this.sfx, 0, 1800, 0.04); }
  click(on = true) { if (!this.ready) return; this.burst(0.03, 'highpass', 2500, 2, 0.35, this.sfx); this.tone(on ? 1400 : 900, 0.04, 'square', 0.05, this.sfx); }
  uiTick() { if (!this.ready) return; this.tone(520, 0.05, 'triangle', 0.05, this.sfx); }
  keypad(good: boolean | null) {
    if (!this.ready) return;
    if (good === null) this.tone(700 + Math.random() * 60, 0.07, 'square', 0.05, this.sfx);
    else if (good) { this.tone(660, 0.12, 'square', 0.07, this.sfx); this.tone(990, 0.3, 'square', 0.07, this.sfx, 0.12); }
    else { this.tone(180, 0.4, 'sawtooth', 0.09, this.sfx); }
  }
  powerOn() {
    if (!this.ready) return;
    this.tone(60, 1.8, 'sawtooth', 0.35, this.sfx, 0, 220); this.burst(1.2, 'lowpass', 400, 2, 0.4, this.sfx, 0, 2200);
    this.thump(0.6, 40);
  }
  metalDoor(pos: [number, number, number]) {
    if (!this.ready) return;
    const { dest, cleanup } = this.out(pos, 4);
    this.burst(2.6, 'bandpass', 160, 8, 0.5, dest, 0, 340, 0.2); this.tone(55, 2.6, 'sawtooth', 0.14, dest, 0, 80);
    this.after(2.8, cleanup);
  }
  breath(pos?: [number, number, number], vol = 0.2) {
    if (!this.ready) return;
    const { dest, cleanup } = this.out(pos, 2);
    this.burst(1.4, 'bandpass', 700, 1.6, vol, dest, 0, 380, 0.5);
    this.after(1.6, cleanup);
  }
  thump(vol = 0.5, f = 55) { if (!this.ready) return; this.tone(f, 0.22, 'sine', vol, this.sfx, 0, f * 0.55); }
  private reverbBoom() { this.burst(1.6, 'lowpass', 300, 1, 0.3, this.reverbSend, 0, 80, 0.01); }

  fall(pos: [number, number, number]) {
    if (!this.ready) return;
    const { dest, cleanup } = this.out(pos, 3);
    this.tone(120, 0.15, 'sine', 0.8, dest, 0, 60); this.burst(0.25, 'bandpass', 900, 0.7, 0.7, dest);
    for (let i = 1; i < 5; i++) this.burst(0.06, 'bandpass', 1200 + Math.random() * 1500, 3, 0.25 / i, dest, 0.08 + i * 0.09);
    this.after(1, cleanup);
  }

  whisper(pos?: [number, number, number], vol = 0.12) {
    if (!this.ready) return;
    const { dest, cleanup } = this.out(pos, 2);
    const syl = 6 + Math.floor(Math.random() * 6);
    let t = 0;
    for (let i = 0; i < syl; i++) {
      const d = 0.1 + Math.random() * 0.18;
      this.burst(d, 'bandpass', 1200 + Math.random() * 2500, 6 + Math.random() * 6, vol, dest, t, undefined, 0.02);
      t += d + Math.random() * 0.1;
    }
    this.after(t + 0.2, cleanup);
  }

  /** Garbled radio / phone voice — audio identity of Mara's transmissions. */
  garbledVoice(dur: number, pos?: [number, number, number]) {
    if (!this.ready) return;
    const { dest, cleanup } = this.out(pos, 2);
    let t = 0;
    while (t < dur) {
      const d = 0.08 + Math.random() * 0.14;
      const f0 = 150 + Math.random() * 90;
      const o = this.ctx.createOscillator(); o.type = 'sawtooth';
      const st = this.ctx.currentTime + t;
      o.frequency.setValueAtTime(f0, st); o.frequency.linearRampToValueAtTime(f0 * (0.85 + Math.random() * 0.3), st + d);
      const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 500 + Math.random() * 1700; f.Q.value = 4;
      const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, st); g.gain.exponentialRampToValueAtTime(0.18, st + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, st + d);
      o.connect(f); f.connect(g); g.connect(dest); o.start(st); o.stop(st + d + 0.05);
      t += d + (Math.random() < 0.2 ? 0.15 : 0.02);
    }
    this.burst(dur, 'bandpass', 2600, 0.5, 0.05, dest, 0, undefined, 0.2); // static bed
    this.after(dur + 0.3, cleanup);
  }
  radioStatic(pos: [number, number, number], dur = 6): Emitter {
    const c = this.ctx;
    const s = this.noiseSrc(); const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2000; f.Q.value = 0.7;
    const g = c.createGain(); g.gain.value = 0.0001; g.gain.exponentialRampToValueAtTime(0.15, c.currentTime + 0.3);
    const lf = c.createOscillator(); lf.frequency.value = 7; const lg = c.createGain(); lg.gain.value = 0.07; lf.connect(lg); lg.connect(g.gain); lf.start();
    const p = this.panner(pos[0], pos[1], pos[2], 3); s.connect(f); f.connect(g); g.connect(p); p.connect(this.sfx);
    s.start();
    const e = this.makeEmitter(p, g, [s, lf]);
    setTimeout(() => e.stop(), dur * 1000);
    return e;
  }
  private makeEmitter(p: PannerNode, g: GainNode, nodes: AudioNode[]): Emitter {
    return {
      panner: p, gain: g, nodes,
      stop: () => {
        try { g.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.2); } catch { /* */ }
        setTimeout(() => { nodes.forEach(n => { try { (n as any).stop?.(); n.disconnect(); } catch { /* */ } }); try { p.disconnect(); g.disconnect(); } catch { /* */ } }, 700);
      },
      setPos: (x, y, z) => { if (p.positionX) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; } else (p as any).setPosition(x, y, z); },
    };
  }

  /** Music-box lullaby: audio identity of the Lost Child. */
  musicBox(pos?: [number, number, number], notes = 10, detune = 0, vol = 0.12) {
    if (!this.ready) return;
    const { dest, cleanup } = this.out(pos, 2.5);
    const root = 523.25; let t = 0;
    const start = Math.floor(Math.random() * 4) * 2;
    for (let i = 0; i < notes; i++) {
      const semi = MUSIC_BOX[(start + i) % MUSIC_BOX.length] + (Math.random() < detune ? -1 : 0);
      const f = root * Math.pow(2, semi / 12);
      this.tone(f, 1.3, 'sine', vol, dest, t); this.tone(f * 2.76, 0.4, 'sine', vol * 0.18, dest, t);
      t += 0.32 + (Math.random() < detune ? Math.random() * 0.15 : 0);
    }
    this.after(t + 1.4, cleanup);
  }
  giggle(pos?: [number, number, number]) {
    if (!this.ready) return;
    const { dest, cleanup } = this.out(pos, 2.5);
    for (let i = 0; i < 4; i++) {
      this.tone(620 + Math.random() * 120, 0.13, 'triangle', 0.1, dest, i * 0.16, 900 + Math.random() * 200);
      this.burst(0.1, 'bandpass', 2400, 3, 0.04, dest, i * 0.16);
    }
    this.after(1, cleanup);
  }
  cry(pos?: [number, number, number]) {
    if (!this.ready) return;
    const { dest, cleanup } = this.out(pos, 3);
    this.tone(480, 2.2, 'triangle', 0.1, dest, 0, 380);
    const o = this.ctx.createOscillator(); o.frequency.value = 6; const g = this.ctx.createGain(); g.gain.value = 20; o.connect(g); o.start(); setTimeout(() => o.stop(), 2400);
    this.after(2.4, cleanup);
  }

  stinger(intensity = 1) {
    if (!this.ready) return;
    const v = 0.5 * intensity;
    for (const f of [233, 247, 349, 466, 740]) this.tone(f, 1.6 * intensity + 0.4, 'sawtooth', v * 0.12, this.sfx, 0, f * 0.97);
    this.burst(0.9, 'bandpass', 1800, 0.6, v * 0.8, this.sfx, 0, 300, 0.01);
    this.thump(v, 70);
  }
  scream(pos?: [number, number, number], dur = 1.4) {
    if (!this.ready) return;
    const { dest, cleanup } = this.out(pos, 3);
    for (let i = 0; i < 3; i++) this.tone(700 + i * 90, dur, 'sawtooth', 0.09, dest, 0, 1400 + i * 120);
    this.burst(dur, 'bandpass', 2300, 1.2, 0.18, dest, 0, 1500, 0.05);
    this.after(dur + 0.2, cleanup);
  }
  growl(pos?: [number, number, number], vol = 0.5) {
    if (!this.ready) return;
    const { dest, cleanup } = this.out(pos, 3);
    const c = this.ctx; const t = c.currentTime;
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(48, t); o.frequency.linearRampToValueAtTime(34, t + 1.6);
    const am = c.createOscillator(); am.frequency.value = 28; const ag = c.createGain(); ag.gain.value = 0.5;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 320; f.Q.value = 6;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.7);
    am.connect(ag); ag.connect(g.gain);
    o.connect(f); f.connect(g); g.connect(dest); o.start(t); am.start(t); o.stop(t + 1.8); am.stop(t + 1.8);
    this.after(1.9, cleanup);
  }
  /** Looping presence for an enemy (breath + tonal layer). Returns an emitter to move & stop. */
  presenceLoop(pos: [number, number, number], base = 90, vol = 0.2): Emitter {
    const c = this.ctx;
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = base;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 220;
    const lfo = c.createOscillator(); lfo.frequency.value = 0.35; const lg = c.createGain(); lg.gain.value = vol * 0.6;
    const g = c.createGain(); g.gain.value = vol;
    lfo.connect(lg); lg.connect(g.gain);
    const n = this.noiseSrc(true); const nf = c.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 600; nf.Q.value = 1.2;
    const ng = c.createGain(); ng.gain.value = vol * 0.5; n.connect(nf); nf.connect(ng); ng.connect(g);
    o.connect(f); f.connect(g);
    const p = this.panner(pos[0], pos[1], pos[2], 3, 40); g.connect(p); p.connect(this.sfx); p.connect(this.reverbSend);
    o.start(); lfo.start(); n.start();
    return this.makeEmitter(p, g, [o, lfo, n]);
  }

  phoneRing(pos: [number, number, number]) {
    if (!this.ready) return;
    this.stopPhone();
    const ring = () => {
      const { dest, cleanup } = this.out(pos, 4);
      for (let i = 0; i < 8; i++) { this.tone(1380, 0.04, 'square', 0.12, dest, i * 0.065); this.tone(1500, 0.04, 'square', 0.1, dest, i * 0.065 + 0.033); }
      this.after(1, cleanup);
    };
    ring(); this.phoneTimer = window.setInterval(ring, 2200);
  }
  stopPhone() { if (this.phoneTimer !== null) { clearInterval(this.phoneTimer); this.phoneTimer = null; } }

  ding() { if (!this.ready) return; this.tone(660, 1.2, 'sine', 0.08, this.sfx); this.tone(990, 1.6, 'sine', 0.05, this.sfx, 0.05); }
  drip(pos: [number, number, number]) {
    if (!this.ready) return;
    const { dest, cleanup } = this.out(pos, 2);
    this.tone(1800 + Math.random() * 600, 0.12, 'sine', 0.1, dest, 0, 700); this.after(0.5, cleanup);
  }
  electrical(pos?: [number, number, number]) {
    if (!this.ready) return;
    const { dest, cleanup } = this.out(pos, 3);
    for (let i = 0; i < 6; i++) this.burst(0.05, 'highpass', 2000 + Math.random() * 3000, 2, 0.2, dest, i * 0.05 + Math.random() * 0.03);
    this.tone(120, 0.3, 'sawtooth', 0.06, dest);
    this.after(0.7, cleanup);
  }
}

export const audio = new AudioEngine();
