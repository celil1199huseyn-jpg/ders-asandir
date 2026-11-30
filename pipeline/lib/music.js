// Background music for the Shorts.
// 1) If the repo has tracks in music/ (e.g. free tracks from the YouTube Audio Library, safe for monetization),
//    one is picked at random.
// 2) Otherwise an ORIGINAL motivational track is synthesised here (pads + piano arpeggio + soft beat that
//    builds up) - no copyright claims possible, because nobody else owns it.
import { readdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { ffmpeg } from './ffmpeg.js';

const SR = 44100;
const NOTE = (n) => 440 * 2 ** ((n - 69) / 12); // midi -> Hz

function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32); }

// Am - F - C - G (and friends): the classic "rise up" progression; 4 beats per chord
const PROGRESSIONS = [
  [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]],
  [[48, 52, 55], [55, 59, 62], [57, 60, 64], [53, 57, 60]],
  [[50, 53, 57], [46, 50, 53], [48, 52, 55], [45, 48, 52]],
  [[53, 57, 60], [48, 52, 55], [55, 59, 62], [57, 60, 64]]
];

export function synthTrack(seconds, seed = Date.now()) {
  const r = rng(seed);
  const bpm = 84 + Math.floor(r() * 16);
  const beat = 60 / bpm; const bar = beat * 4;
  const prog = PROGRESSIONS[Math.floor(r() * PROGRESSIONS.length)];
  const n = Math.ceil(seconds * SR);
  const L = new Float32Array(n); const R = new Float32Array(n);
  const add = (i, v, pan = 0) => { if (i >= 0 && i < n) { L[i] += v * (1 - pan) ; R[i] += v * (1 + pan); } };
  const build = (t) => Math.min(1, t / Math.max(6, seconds * 0.35)); // the track grows in energy

  for (let t0 = 0, b = 0; t0 < seconds; t0 += bar, b++) {
    const chord = prog[b % prog.length];
    // warm pad: detuned sines with slow attack
    for (const m of chord) for (const det of [-0.12, 0.12]) {
      const f = NOTE(m - 12 + det);
      const s0 = Math.floor(t0 * SR), len = Math.floor(bar * SR);
      for (let k = 0; k < len; k++) {
        const t = k / SR; const env = Math.min(1, t / 0.8) * Math.min(1, (bar - t) / 0.6);
        const v = Math.sin(2 * Math.PI * f * t) * 0.6 + Math.sin(4 * Math.PI * f * t) * 0.12;
        add(s0 + k, v * env * 0.045, det > 0 ? 0.25 : -0.25);
      }
    }
    // bass on beat 1 and 3
    for (const off of [0, 2]) {
      const f = NOTE(chord[0] - 24); const s0 = Math.floor((t0 + off * beat) * SR); const len = Math.floor(beat * 1.8 * SR);
      for (let k = 0; k < len; k++) { const t = k / SR; add(s0 + k, Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 2.2) * 0.16 * (0.5 + 0.5 * build(t0))); }
    }
    // piano-like arpeggio (eighth notes) once the intro is over
    if (t0 >= bar) for (let e = 0; e < 8; e++) {
      const m = chord[[0, 1, 2, 1, 0, 2, 1, 2][e]] + 12 + (e === 4 && r() > 0.5 ? 12 : 0);
      const f = NOTE(m); const s0 = Math.floor((t0 + e * beat / 2) * SR); const len = Math.floor(beat * 1.5 * SR);
      for (let k = 0; k < len; k++) {
        const t = k / SR; const env = Math.exp(-t * 3.5) * Math.min(1, t / 0.004);
        const v = Math.sin(2 * Math.PI * f * t) + 0.35 * Math.sin(4 * Math.PI * f * t) * Math.exp(-t * 6) + 0.12 * Math.sin(6 * Math.PI * f * t);
        add(s0 + k, v * env * 0.07 * (0.6 + 0.4 * build(t0)), (e % 2 ? 0.3 : -0.3));
      }
    }
    // soft kick + clap after the first two bars, building with the video
    if (t0 >= bar * 2) for (let q = 0; q < 4; q++) {
      const s0 = Math.floor((t0 + q * beat) * SR); const lvl = build(t0);
      for (let k = 0; k < SR * 0.25; k++) { const t = k / SR; const f = 50 + 90 * Math.exp(-t * 30); add(s0 + k, Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 9) * 0.32 * lvl); }
      if (q % 2) for (let k = 0; k < SR * 0.12; k++) { const t = k / SR; add(s0 + k, (r() * 2 - 1) * Math.exp(-t * 28) * 0.06 * lvl, 0.1); }
    }
  }
  // fade in/out, soft limit, 16-bit stereo wav
  const out = Buffer.alloc(44 + n * 4);
  const peak = Math.max(1e-6, ...Array.from({ length: 2000 }, (_, i) => Math.abs(L[Math.floor((i / 2000) * n)] || 0)));
  const gain = 0.7 / Math.max(peak, 0.35);
  for (let i = 0; i < n; i++) {
    const t = i / SR; const fade = Math.min(1, t / 1.2, (seconds - t) / 1.5);
    const sl = Math.tanh(L[i] * gain) * fade, sr = Math.tanh(R[i] * gain) * fade;
    out.writeInt16LE(Math.round(sl * 32000), 44 + i * 4); out.writeInt16LE(Math.round(sr * 32000), 46 + i * 4);
  }
  out.write('RIFF', 0); out.writeUInt32LE(36 + n * 4, 4); out.write('WAVE', 8); out.write('fmt ', 12); out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20); out.writeUInt16LE(2, 22); out.writeUInt32LE(SR, 24); out.writeUInt32LE(SR * 4, 28); out.writeUInt16LE(4, 32);
  out.writeUInt16LE(16, 34); out.write('data', 36); out.writeUInt32LE(n * 4, 40);
  return { wav: out, bpm };
}

// -> path of a music file exactly `seconds` long (with fades), and where it came from
export async function musicFor(seconds, work, dir = 'music') {
  const files = existsSync(dir) ? (await readdir(dir)).filter((f) => /\.(mp3|wav|m4a|ogg)$/i.test(f)) : [];
  const out = path.join(work, 'music.m4a');
  if (files.length) {
    const pick = files[Math.floor(Math.random() * files.length)];
    await ffmpeg(['-stream_loop', '-1', '-i', path.join(dir, pick), '-t', String(seconds),
      '-af', `afade=t=in:d=0.8,afade=t=out:st=${Math.max(0, seconds - 1.5)}:d=1.5,loudnorm=I=-16:TP=-1.5`, '-c:a', 'aac', '-b:a', '192k', out]);
    return { path: out, source: `music/${pick}` };
  }
  const { wav, bpm } = synthTrack(seconds);
  const w = path.join(work, 'music.wav'); await writeFile(w, wav);
  await ffmpeg(['-i', w, '-af', 'loudnorm=I=-16:TP=-1.5', '-c:a', 'aac', '-b:a', '192k', out]);
  return { path: out, source: `original (${bpm} bpm)` };
}
