/**
 * Chimes generated with Web Audio, so there are no sound files to ship.
 * Browsers only allow sound after a tap: call `unlockSound()` from a click handler first.
 */
let ctx: AudioContext | undefined;

export function unlockSound() {
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
}

export const soundReady = () => ctx?.state === 'running';

function tone(freq: number, start: number, dur: number, gain = 0.25, type: OscillatorType = 'sine') {
  if (!ctx) return;
  const t = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

export const chime = {
  /** New order: a bright three-note rise, played twice so it cuts through kitchen noise. */
  order() {
    for (const rep of [0, 0.75]) {
      tone(784, rep, 0.35, 0.3, 'triangle');
      tone(988, rep + 0.14, 0.35, 0.3, 'triangle');
      tone(1319, rep + 0.28, 0.55, 0.3, 'triangle');
    }
  },
  /** Waiter call: a bell-like ding-dong. */
  call() {
    tone(1047, 0, 0.9, 0.3);
    tone(2094, 0, 0.5, 0.08);
    tone(784, 0.35, 1.1, 0.3);
    tone(1568, 0.35, 0.6, 0.08);
  },
  /** Food ready to serve: two soft knocks. */
  ready() {
    tone(660, 0, 0.25, 0.28, 'square');
    tone(880, 0.18, 0.4, 0.22, 'square');
  },
};
