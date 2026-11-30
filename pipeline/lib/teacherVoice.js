// Natural Azerbaijani teacher voice with Gemini TTS (supports North Azerbaijani).
// To save free quota, several scenes are spoken in ONE request with a long pause
// between them; the audio is then cut back into scenes at the longest silences.
// Returns one wav per scene, or throws (caller falls back to Edge per scene).
import { spawn } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { ffmpeg, FFMPEG, probeDuration } from './ffmpeg.js';
import { fetchGemini, geminiConfigured, geminiKeysExhausted } from './gemini-keys.js';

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
  const res = await fetchGemini(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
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
          if (e.status === 404 || (e.status === 400 && !newShape) || geminiKeysExhausted()) { if (e.status === 404 || geminiKeysExhausted()) dead.add(model); break; }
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

// texts: one sentence each -> one wav per sentence (silence trimmed), plus the model used.
// Several sentences are spoken in one request with a long pause between them; the cut points are the
// pauses closest to where each sentence SHOULD end (by its share of the characters) - not just the longest.
export async function teacherVoice(texts, work, tag) {
  if (!geminiConfigured() || process.env.LESSON_TTS === 'edge') throw new Error('gemini voice disabled');
  const groups = [];
  let cur = []; let words = 0;
  for (const [i, t] of texts.entries()) {
    const w = t.split(/\s+/).length;
    if (cur.length && (cur.length >= 10 || words + w > 260)) { groups.push(cur); cur = []; words = 0; }
    cur.push(i); words += w;
  }
  if (cur.length) groups.push(cur);

  const wavs = new Array(texts.length);
  let used = '';
  for (const [g, idx] of groups.entries()) {
    const text = idx.map((i) => texts[i].trim()).join(PAUSE);
    const { pcm, rate, model } = await speak(text);
    used = model;
    const raw = path.join(work, `${tag}-g${g}.pcm`);
    const full = path.join(work, `${tag}-g${g}.wav`);
    await writeFile(raw, pcm);
    await ffmpeg(['-f', 's16le', '-ar', String(rate), '-ac', '1', '-i', raw, '-ar', '24000', full]);
    const total = await probeDuration(full);
    let cuts = [];
    if (idx.length > 1) {
      const inner = (await silences(full)).filter((x) => x.start > 0.4 && x.end < total - 0.4 && x.len >= 0.22);
      if (inner.length < idx.length - 1) throw new Error(`voice split: found ${inner.length} pauses, need ${idx.length - 1}`);
      // expected end of sentence k (in seconds) from its share of characters
      const chars = idx.map((i) => texts[i].length + 12); const sum = chars.reduce((a, b) => a + b, 0);
      let acc = 0; const expect = chars.slice(0, -1).map((c) => (acc += c, (acc / sum) * total));
      let from = 0;
      for (const [k, e] of expect.entries()) {
        const left = idx.length - 1 - k; // pauses still needed after this one
        const pool = inner.slice(from, inner.length - (left - 1));
        let best = 0; let bestScore = Infinity;
        pool.forEach((x, j) => { const mid = (x.start + x.end) / 2; const score = Math.abs(mid - e) - x.len * 1.5; if (score < bestScore) { bestScore = score; best = j; } });
        const chosen = pool[best]; cuts.push((chosen.start + chosen.end) / 2); from += best + 1;
      }
    }
    const bounds = [0, ...cuts, total];
    for (const [k, i] of idx.entries()) {
      const wav = path.join(work, `${tag}-s${i}.wav`);
      await ffmpeg(['-ss', String(bounds[k]), '-to', String(bounds[k + 1]), '-i', full, // input seek: the trim filters must see the cut piece
        '-af', 'silenceremove=start_periods=1:start_threshold=-40dB:start_silence=0.03,areverse,silenceremove=start_periods=1:start_threshold=-40dB:start_silence=0.05,areverse',
        '-ar', '24000', '-ac', '1', wav]);
      wavs[i] = wav;
    }
  }
  return { wavs, model: used };
}
