// Natural Azerbaijani teacher voice with Gemini TTS (supports North Azerbaijani).
// To save free quota, several scenes are spoken in ONE request with a long pause
// between them; the audio is then cut back into scenes at the longest silences.
// Returns one wav per scene, or throws (caller falls back to Edge per scene).
import { spawn } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { ffmpeg, FFMPEG, probeDuration } from './ffmpeg.js';

const MODELS = (process.env.LESSON_TTS_MODELS || 'gemini-3.8-flash-tts,gemini-3.1-flash-tts-preview,gemini-2.5-flash-preview-tts')
  .split(',').map((s) => s.trim()).filter(Boolean);
const VOICE = process.env.LESSON_TTS_VOICE || 'Charon';
const STYLE = process.env.LESSON_TTS_STYLE ||
  'A warm, friendly Azerbaijani school teacher from Baku explaining a lesson to a student. Natural Baku Azerbaijani pronunciation (clear ə, ğ, x, ı, ş, ç), lively teacher intonation, calm medium pace, never robotic.';
const PAUSE = ' <long pause> <long pause> ';
const dead = new Set();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function request(model, text, newShape) {
  const part = newShape ? { text, speech_metadata: { style: STYLE } } : { text: `${STYLE}\nRead this Azerbaijani text exactly, with a clear pause where it says long pause:\n${text}` };
  const speechConfig = newShape ? { voiceConfig: { voice: VOICE } } : { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE } } };
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify({ contents: [{ role: 'user', parts: [part] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig } }),
    signal: AbortSignal.timeout(300_000)
  });
  if (!res.ok) {
    const err = new Error(`${model} ${res.status}: ${(await res.text().catch(() => '')).slice(0, 200)}`);
    err.status = res.status;
    throw err;
  }
  const data = await res.json();
  const p = data.candidates?.[0]?.content?.parts?.find((x) => x.inlineData);
  if (!p) throw new Error(`${model}: no audio`);
  const rate = Number(/rate=(\d+)/.exec(p.inlineData.mimeType || '')?.[1] || 24000);
  return { pcm: Buffer.from(p.inlineData.data, 'base64'), rate };
}

async function speak(text) {
  let last;
  for (const model of MODELS) {
    if (dead.has(model)) continue;
    for (const newShape of [true, false]) {
      for (let attempt = 0; attempt < 2; attempt++) {
        try { return { ...(await request(model, text, newShape)), model }; } catch (e) {
          last = e;
          if (e.status === 404 || (e.status === 400 && !newShape)) { if (e.status === 404) dead.add(model); break; }
          if (e.status === 400) break; // try the other request shape
          if (e.status === 429) { await sleep(25_000 * (attempt + 1)); continue; }
          await sleep(4000);
        }
      }
      if (dead.has(model)) break;
    }
  }
  throw last || new Error('no TTS model available');
}

function silences(wav) {
  return new Promise((resolve, reject) => {
    const p = spawn(FFMPEG, ['-hide_banner', '-i', wav, '-af', 'silencedetect=noise=-38dB:d=0.3', '-f', 'null', '-']);
    let err = '';
    p.stderr.on('data', (d) => { err += d; });
    p.on('error', reject);
    p.on('close', () => {
      const out = []; let start = null;
      for (const line of err.split('\n')) {
        const s = /silence_start: ([\d.]+)/.exec(line); if (s) start = Number(s[1]);
        const e = /silence_end: ([\d.]+)/.exec(line);
        if (e && start !== null) { out.push({ start, end: Number(e[1]), len: Number(e[1]) - start }); start = null; }
      }
      resolve(out);
    });
  });
}

// scenes: [{narration}] -> wav paths (one per scene, 0.6 s tail pad), plus the model used
export async function teacherVoice(scenes, work, tag) {
  if (!process.env.GEMINI_API_KEY || process.env.LESSON_TTS === 'edge') throw new Error('gemini voice disabled');
  const groups = [];
  let cur = [];
  let words = 0;
  for (const [i, sc] of scenes.entries()) {
    const w = sc.narration.split(/\s+/).length;
    if (cur.length && (cur.length >= 6 || words + w > 330)) { groups.push(cur); cur = []; words = 0; }
    cur.push(i); words += w;
  }
  if (cur.length) groups.push(cur);

  const wavs = new Array(scenes.length);
  let used = '';
  for (const [g, idx] of groups.entries()) {
    const text = idx.map((i) => scenes[i].narration.trim()).join(PAUSE);
    const { pcm, rate, model } = await speak(text);
    used = model;
    const raw = path.join(work, `${tag}-g${g}.pcm`);
    const full = path.join(work, `${tag}-g${g}.wav`);
    await writeFile(raw, pcm);
    await ffmpeg(['-f', 's16le', '-ar', String(rate), '-ac', '1', '-i', raw, '-ar', '24000', full]);
    const total = await probeDuration(full);
    // cut points = midpoints of the (n-1) longest inner silences, in time order
    const inner = (await silences(full)).filter((s) => s.start > 0.8 && s.end < total - 0.8);
    if (inner.length < idx.length - 1) throw new Error(`voice split: found ${inner.length} pauses, need ${idx.length - 1}`);
    const cuts = inner.sort((a, b) => b.len - a.len).slice(0, idx.length - 1).sort((a, b) => a.start - b.start)
      .map((s) => (s.start + s.end) / 2);
    const bounds = [0, ...cuts, total];
    for (const [k, i] of idx.entries()) {
      const wav = path.join(work, `${tag}-vo-${i}.wav`);
      // trim the pause around the cut, then add the usual 0.6 s breath at the end
      await ffmpeg(['-i', full, '-ss', String(bounds[k]), '-to', String(bounds[k + 1]),
        '-af', 'silenceremove=start_periods=1:start_threshold=-40dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-40dB:start_silence=0.1,areverse,apad=pad_dur=0.6',
        '-ar', '24000', '-ac', '1', wav]);
      wavs[i] = wav;
    }
  }
  return { wavs, model: used };
}
