// Makes the whole soundtrack with maths only: public/sound.wav
import fs from 'node:fs';
import * as TL from '../src/timeline.js';
const R = 48000, N = TL.DURATION * R, L = new Float64Array(N), Rr = new Float64Array(N), TAU = Math.PI * 2;
const send = new Float64Array(N);                       // goes into the echo of a big room
let s = 5; const noise = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2147483648 - 1; };
const clamp = (x) => Math.min(1, Math.max(0, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
function play(start, length, pan, room, f) {
  const from = Math.max(0, Math.round(start * R));
  for (let i = from; i < Math.min(N, from + length * R); i++) { const v = f((i - from) / R); L[i] += v * (1 - pan * .5); Rr[i] += v * (1 + pan * .5); send[i] += v * room; }
}
// one heart sound: a falling sine with a short click, so phones can play it too
function thump(t, power, f0) {
  let ph = 0, lp = 0;
  play(t, .6, 0, .22, (x) => {
    ph += TAU * (f0 + f0 * 1.9 * Math.exp(-x * 34)) / R; lp += (noise() - lp) * .05;
    const env = (1 - Math.exp(-x * 700)) * Math.exp(-x * 11);
    return power * (Math.tanh(Math.sin(ph) * 2.6) * .62 * env + Math.sin(ph * 2) * .20 * Math.exp(-x * 20) + lp * 1.5 * Math.exp(-x * 60));
  });
}
const beat = (t, p) => { thump(t - .01, p, 52); thump(t + .26, p * .62, 66); };
beat(TL.FIRST_THUMP, .55); TL.BEATS.forEach((t, i) => beat(t, .85 + i * .025)); TL.NAME_BEATS.forEach((t, i) => beat(t, i < 2 ? .7 : .42));

// low chord under everything; changes from dark (A minor) to warm (F major) with the name
const pad = (notes, a, b, gain) => notes.forEach((f, k) => [-1, 1].forEach((side) => play(a, b - a, side * .8, .35, (x) => {
  const env = smooth(0, 1.6, x) * smooth(0, .5, b - a - x), v = f * (1 + side * .0022);
  return gain * env * (Math.sin(TAU * v * x + k) + .35 * Math.sin(TAU * 2 * v * x + .4 * Math.sin(x * .9 + k)) + .12 * Math.sin(TAU * 3 * v * x)) * (.8 + .2 * Math.sin(x * 1.3 + k * 2));
})));
pad([55, 110, 164.81, 220], 0, TL.IMPLODE + .35, .032);
pad([130.81, 164.81, 246.94], 4.6, TL.IMPLODE + .35, .020);
pad([87.31, 130.81, 174.61, 220, 329.63], TL.NAME_START + .2, TL.QUOTE_START + .6, .038);
pad([65.41, 130.81, 196, 329.63, 493.88], TL.QUOTE_START - .3, TL.PORTRAIT_START + .6, .036);
pad([87.31, 174.61, 261.63, 329.63, 440, 659.25], TL.PORTRAIT_START - .3, TL.DURATION, .036);

// falling letters: quiet glassy ticks, more of them while the heart is built
const scale = [880, 1046.5, 1174.66, 1318.5, 1760, 2093, 2637];
for (let i = 0; i < 420; i++) {
  const u = (noise() + 1) / 2, t = i < 30 ? u * 2 : i < 180 ? 2.2 + 3 * Math.sqrt(u) : i < 230 ? TL.NAME_START + .3 + u * 1.7 : i < 300 ? TL.QUOTE_START + u * 1.6 : TL.PORTRAIT_START + .2 + u * 2.6, f = scale[Math.floor((noise() + 1) * 3.49)];
  play(t, .5, noise(), .6, (x) => .016 * Math.sin(TAU * f * x + 1.4 * Math.sin(TAU * f * 2.01 * x) * Math.exp(-x * 30)) * Math.exp(-x * 13));
}
// rising wind: into the heart, and before the explosion
function wind(a, b, gain) { let lo = 0, band = 0; play(a, b - a, 0, .3, (x) => { const u = x / (b - a), c = 2 * Math.sin(Math.PI * (160 + 3200 * u * u) / R); lo += c * band; band += c * (noise() - lo - .5 * band); return gain * u ** 2.2 * smooth(0, .03, b - a - x) * band; }); }
wind(1.6, 5.2, .30); wind(9.1, TL.EXPLODE - .10, 1.0);
{ let ph = 0; const len = TL.EXPLODE - .1 - 9.6; play(9.6, len, 0, .4, (x) => { const u = x / len; ph += TAU * (110 * 2 ** (u * 2.5)) / R; return .13 * u * u * Math.tanh(2 * Math.sin(ph)) * smooth(0, .02, len - x); }); }
wind(TL.PORTRAIT_START - .2, TL.PORTRAIT_START + 2.2, .22);
// explosion
{ let ph = 0, lp = 0, hp = 0; play(TL.EXPLODE, 3.2, 0, .5, (x) => { ph += TAU * (30 + 95 * Math.exp(-x * 7)) / R; const n = noise(); lp += (n - lp) * (.02 + .5 * Math.exp(-x * 5)); hp += (n - hp) * .3;
  return 1.0 * Math.tanh(1.8 * Math.sin(ph)) * Math.exp(-x * 1.9) + .9 * lp * Math.exp(-x * 3.1) + .05 * (n - hp) * Math.exp(-x * 1.5); }); }
// the name arrives
[349.23, 523.25, 659.25, 880, 1318.5].forEach((f, k) => play(TL.NAME_BEATS[0] - .02 + k * .05, 2, (k - 2) * .35, .7, (x) => .055 * (Math.sin(TAU * f * x) + .4 * Math.sin(TAU * 2.002 * f * x) * Math.exp(-x * 4)) * (1 - Math.exp(-x * 200)) * Math.exp(-x * 2)));

// a slow little melody for the quote and the portrait
[[0, 659.25], [.9, 783.99], [1.8, 987.77], [3.0, 880], [4.6, 1046.5], [5.5, 880], [6.4, 1318.5], [7.9, 1174.66], [9.0, 1046.5]].forEach(([d, f], k) => play(TL.QUOTE_START + .5 + d, 2.4, k % 2 ? .4 : -.4, .8, (x) => .060 * (Math.sin(TAU * f * x + .6 * Math.sin(TAU * f * 2 * x) * Math.exp(-x * 9)) + .3 * Math.sin(TAU * f / 2 * x)) * (1 - Math.exp(-x * 160)) * Math.exp(-x * 1.9)));

// room echo (feedback delays + all-pass filters)
[[1557, 1617, 1491, 1422], [1580, 1640, 1514, 1445]].forEach((D, side) => {
  const wet = new Float64Array(N), out = side ? Rr : L;
  for (const d0 of D) { const d = Math.round(d0 * 1.9), b = new Float64Array(d); let f = 0; for (let i = 0; i < N; i++) { const y = b[i % d]; f = y * .65 + f * .35; b[i % d] = send[i] + f * .86; wet[i] += y * .25; } }
  for (const d of [225, 556, 441]) { const b = new Float64Array(d); for (let i = 0; i < N; i++) { const y = b[i % d], v = wet[i] + y * .5; b[i % d] = v; wet[i] = y - v * .5; } }
  for (let i = 0; i < N; i++) out[i] += wet[i] * .55;
});
const wav = Buffer.alloc(44 + N * 4); wav.write('RIFF', 0); wav.writeUInt32LE(36 + N * 4, 4); wav.write('WAVEfmt ', 8);
wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(2, 22); wav.writeUInt32LE(R, 24); wav.writeUInt32LE(R * 4, 28); wav.writeUInt16LE(4, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(N * 4, 40);
const quiet = (i) => smooth(TL.IMPLODE + .36, TL.IMPLODE + .44, i / R) * (i / R < TL.EXPLODE ? 1 : 0); // silence before the explosion
for (let i = 0; i < N; i++) { const g = .84 * (1 - .96 * quiet(i)) * smooth(0, .25, TL.DURATION - i / R); wav.writeInt16LE(Math.round(32000 * Math.tanh(L[i] * g)), 44 + i * 4); wav.writeInt16LE(Math.round(32000 * Math.tanh(Rr[i] * g)), 46 + i * 4); }
fs.writeFileSync(new URL('../public/sound.wav', import.meta.url), wav); console.log('public/sound.wav is ready');
