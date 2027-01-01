// ---------- Music: every note is made in code, so there are no sound files ----------
// chords: one per bar, as [bass note, chord notes] in MIDI numbers. lead: 16 steps per bar, 0 = silent.
const TRACKS = {
  explore: {
    bpm: 104, gain: 0.8,
    chords: [[45, [57, 60, 64, 67]], [41, [53, 57, 60, 64]], [48, [55, 60, 64, 67]], [43, [55, 59, 62, 67]],
             [45, [57, 60, 64, 71]], [41, [53, 57, 60, 67]], [38, [53, 57, 62, 65]], [40, [52, 56, 59, 64]]],
    bass: 'x..x..x...x.x...', kick: 'x.......x.x.....', snare: '....x.......x...', hat: '..x...x...x...x.',
    arp: [0, 1, 2, 3, 2, 1, 2, 3],
    // plays on every second pass, so the loop has a quiet half and a full half
    lead: ['76......74..72..', '72......69......', '67....69..72....', '74..........71..', '72......76..79..', '77....76..72....', '74....72..69....', '71......68......'],
  },
  planet: { // part 2
    bpm: 96, gain: 0.8,
    chords: [[38, [57, 62, 65, 69]], [46, [58, 62, 65, 70]], [41, [57, 60, 65, 69]], [36, [55, 60, 64, 67]],
             [38, [57, 62, 65, 72]], [43, [58, 62, 67, 70]], [46, [58, 62, 65, 69]], [45, [57, 61, 64, 69]]],
    bass: 'x.....x...x.....', kick: 'x.....x...x.....', snare: '........x.......', hat: 'x.x.x.xxx.x.x.xx',
    arp: [3, 1, 2, 0, 3, 2, 1, 2],
    lead: ['69..........74..', '77......74......', '72..........69..', '67......64......', '69......74..77..', '79....77....74..', '74..........77..', '76......73......'],
  },
  boss: {
    bpm: 152, gain: 0.85,
    chords: [[40, [52, 55, 59, 64]], [40, [52, 55, 59, 64]], [41, [53, 57, 60, 65]], [40, [52, 55, 59, 64]],
             [43, [55, 59, 62, 67]], [41, [53, 57, 60, 65]], [38, [50, 53, 57, 62]], [47, [51, 54, 59, 63]]],
    bass: 'x.xxx.xxx.xxx.xx', kick: 'x...x...x...x.x.', snare: '....x.......x..x', hat: 'x.x.x.x.x.x.x.x.',
    arp: [0, 2, 1, 3, 0, 2, 3, 1],
    lead: ['76..79..83....81', '79..76..........', '77..81..84....83', '79..76....74....', '79..83..86....84', '81..77....81....', '77..74..77..81..', '83....81..78....'],
  },
  win: {
    bpm: 112, gain: 0.8,
    chords: [[48, [60, 64, 67, 72]], [43, [59, 62, 67, 71]], [45, [57, 60, 64, 69]], [41, [57, 60, 65, 69]]],
    bass: 'x...x...x...x...', kick: 'x.......x.......', snare: '................', hat: '..x...x...x...x.',
    arp: [0, 1, 2, 3, 2, 3, 2, 1],
    lead: ['79......76..79..', '83......79......', '84....83..81....', '81..79..77......'],
  },
};

const Music = {
  ctx: null, out: null, track: null, step: 0, next: 0, muted: false,

  // Browsers only allow sound after a key press, so this is called from one
  start() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.out = this.output(this.ctx);
    this.out.master.gain.value = this.muted ? 0 : this.volume;
    setInterval(() => this.tick(), 40);
  },
  volume: 0.5,

  play(name) {
    if (this.track === name) return;
    this.track = name; this.step = 0;
    if (this.ctx) this.next = Math.max(this.next, this.ctx.currentTime + 0.05);
  },
  setMuted(m) {
    this.muted = m;
    if (this.ctx) this.out.master.gain.setTargetAtTime(m ? 0 : this.volume, this.ctx.currentTime, 0.03);
  },
  pause(on) { if (this.ctx) on ? this.ctx.suspend() : this.ctx.resume(); },

  // Queues notes slightly ahead of time, which keeps the beat steady if the game stutters
  tick() {
    if (!this.track || this.ctx.state !== 'running') return;
    if (this.next < this.ctx.currentTime) this.next = this.ctx.currentTime + 0.05;
    while (this.next < this.ctx.currentTime + 0.2) {
      this.playStep(this.ctx, this.out, TRACKS[this.track], this.step++, this.next);
      this.next += 15 / TRACKS[this.track].bpm;
    }
  },

  output(ctx) {
    const master = ctx.createGain(), comp = ctx.createDynamicsCompressor();
    master.connect(comp).connect(ctx.destination);
    const echoIn = ctx.createGain(), delay = ctx.createDelay(1), feedback = ctx.createGain();
    echoIn.gain.value = 0.35; delay.delayTime.value = 0.32; feedback.gain.value = 0.35;
    echoIn.connect(delay).connect(master); delay.connect(feedback).connect(delay);
    const noise = ctx.createBuffer(1, ctx.sampleRate * 0.3, ctx.sampleRate), d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return { master, echoIn, noise };
  },

  playStep(ctx, out, t, step, at) {
    const s = step % 16, bar = Math.floor(step / 16) % t.chords.length, pass = Math.floor(step / 16 / t.chords.length);
    const [root, chord] = t.chords[bar], len = 15 / t.bpm, g = t.gain;
    const tone = (type, note, dur, vol, cutoff, echo, attack = 0.005, detune = 0) => {
      const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), a = ctx.createGain();
      o.type = type; o.frequency.value = 440 * 2 ** ((note - 69) / 12); o.detune.value = detune;
      f.type = 'lowpass'; f.frequency.value = cutoff;
      a.gain.setValueAtTime(0, at);
      a.gain.linearRampToValueAtTime(vol * g, at + attack);
      a.gain.setTargetAtTime(0, at + dur * 0.6, dur * 0.2);
      o.connect(f).connect(a).connect(out.master);
      if (echo) a.connect(out.echoIn);
      o.start(at); o.stop(at + dur * 1.8);
    };
    const hiss = (type, freq, dur, vol) => {
      const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), a = ctx.createGain();
      n.buffer = out.noise; f.type = type; f.frequency.value = freq;
      a.gain.setValueAtTime(vol * g, at); a.gain.exponentialRampToValueAtTime(0.001, at + dur);
      n.connect(f).connect(a).connect(out.master); n.start(at); n.stop(at + dur);
    };

    if (s === 0) chord.slice(0, 3).forEach((n, i) => tone('sawtooth', n, len * 15, 0.045, 700, false, 0.25, i * 6 - 6)); // pad
    if (t.bass[s] === 'x') tone('sawtooth', root - 12 + (s === 10 ? 12 : 0), len * 1.6, 0.26, 420);
    if (s % 2 === 0) tone('square', chord[t.arp[s / 2]] + 12, len * 1.4, 0.045, 2200, true);
    const lead = parseInt(t.lead[bar].slice(s, s + 2), 10);
    if (lead && s % 2 === 0 && pass % 2 === 1 || lead && s % 2 === 0 && t !== TRACKS.explore && t !== TRACKS.planet) tone('triangle', lead, len * 4, 0.16, 3000, true, 0.02);
    if (t.kick[s] === 'x') {
      const o = ctx.createOscillator(), a = ctx.createGain();
      o.frequency.setValueAtTime(130, at); o.frequency.exponentialRampToValueAtTime(42, at + 0.12);
      a.gain.setValueAtTime(0.5 * g, at); a.gain.exponentialRampToValueAtTime(0.001, at + 0.2);
      o.connect(a).connect(out.master); o.start(at); o.stop(at + 0.2);
    }
    if (t.snare[s] === 'x') hiss('bandpass', 1800, 0.16, 0.3);
    if (t.hat[s] === 'x') hiss('highpass', 7000, 0.05, 0.09);
  },
};
document.addEventListener('visibilitychange', () => Music.pause(document.hidden || Music.held));
