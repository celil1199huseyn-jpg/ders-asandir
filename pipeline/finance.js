// Finance Secrets Short: motivational animated story - NO voice: animation + short on-screen text + background music.
//   node pipeline/finance.js            (env: FIN_TOPIC, VIDEO_BRIEF, FEEDBACK, PARENT_JOB)
// Writes out/lessons/<stamp>-fin-short.mp4 (+ .json, -thumb-A.jpg) - the bot picks it up like a lesson.
import 'dotenv/config';
import { mkdtemp, writeFile, mkdir, copyFile, readFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { completeJSON } from './lib/llm.js';
import { ffmpeg, probeDuration } from './lib/ffmpeg.js';
import { geminiRaw } from './lib/gemini.js';
import { musicFor } from './lib/music.js';

const REMOTION_DIR = path.resolve(process.env.REMOTION_DIR || path.join('..', '..', 'remotion-video'));
const OUT_DIR = path.resolve(process.env.LESSON_OUT_DIR || path.join('out', 'lessons'));
const HISTORY = path.resolve(process.env.FIN_HISTORY || path.join('data', 'finance-history.json'));
const KINDS = ['figure', 'trend', 'ladder', 'stairs', 'bar', 'coin', 'pile', 'ball', 'ground', 'platform', 'terrain', 'counter', 'text',
  'line', 'arrow', 'circle', 'rect', 'polygon', 'point', 'graph'];

const STYLE = `STYLE (a guide, not a template - pick whatever simple animation tells THIS story best): pure black background, minimal glowing stick figures, GOLD (#ffc83d, "yellow") for the hero / the smart choice,
white/gray for the other person or the bad choice, glowing stock-chart lines (red when falling, gold when rising), gold coin piles, dark rock terrain.
There is NO voice-over: the story is told only by animation + short on-screen text (like WIN / LOSE, "+$5 per day", "Year 10", "Day 1 vs Day 365").
One strong visual METAPHOR per scene (e.g. one bad day = a red drop inside a rising gold chart; making excuses vs finding a way = two ladders with a $ scale;
hard now/easy later = pushing a heavy cart uphill vs coasting down; what people see vs what they don't = a figure on a cliff top vs the spiky climb below).
Split-screen comparisons work great: left half (x 0-50) vs right half (x 50-100) with a short label above each.
Something must ALWAYS move: walking/climbing figures (path), charts drawing, counters ticking ($0 -> $4,950), coins dropping, piles growing.`;

const SCHEMA = `Canvas: x 0..100 (left->right), y 0..178 (top->bottom) = the whole vertical phone screen. Keep the top 0-35 free for the heading/captions.
Ground lines around y 120-150. Figures: (x,y) = FEET, size 10-16.
Scene = {"type":"board","full":true,"heading":"2-5 words, white (optional)",
  "lines":[{"text":"caption for step 0","step":0},{"text":"caption for step 1","step":1}, ...],   (1-7 words each, gold, appear one by one)
  "holds":[2.2, 2.8, ...],   (seconds each step stays on screen before the next; 1.6-4 s, longer when there is more to read/see)
  "shapes":[...]}
Big words INSIDE the picture are text shapes: {"kind":"text","x":50,"y":90,"text":"WIN","size":9,"italic":false,"color":"green"}.
Shapes (each may have "step": k = appears when step k starts; "color": "yellow" (gold) | "white" | "gray" | "red" | "green"):
  figure{x,y,size,pose,path:[[x,y],...],seconds,endPose,label}  pose: stand|walk|run|climb|push|cheer|sad|think|sit
  trend{x,y,w,h,series:[numbers...12-25 points],seconds,rider:{at:index,pose:"sad"|"cheer",color}}  (stock chart drawing itself)
  ladder{x,y,w,h,rungs} | stairs{x,y,w,h,steps} | terrain{points:[[x,y],...]} (hill/cliff/valley top edge, filled below)
  pile{x,y,w,count} (gold coins) | coin{x,y} (drops in) | bar{x,y,w,h,value,label,fill} (grows up from y)
  counter{x,y,from,to,prefix:"$",suffix,decimals,seconds,size} (live number) | text{x,y,text,size,italic:false}
  ball{x,x2,y,r,r2,seconds} (snowball rolling and growing = compounding) | ground{y} | line/arrow{x1,y1,x2,y2}
Any number may be keyframes that glide over the scene, e.g. "x":[20,60] or "h":[10,90].`;

const run = (cmd, args, opts = {}) => new Promise((resolve, reject) => {
  const p = spawn(cmd, args, { stdio: 'inherit', shell: process.platform === 'win32', ...opts });
  p.on('error', reject); p.on('close', (c) => (c === 0 ? resolve() : reject(new Error(`${cmd} exited ${c}`))));
});
const readJson = async (f, d) => { try { return JSON.parse(await readFile(f, 'utf8')); } catch { return d; } };

function validate(v) {
  const errors = [];
  const scenes = Array.isArray(v?.scenes) ? v.scenes : [];
  if (scenes.length < 4 || scenes.length > 8) errors.push(`need 4-8 scenes, got ${scenes.length}`);
  let total = 0;
  scenes.forEach((sc, i) => {
    sc.type = 'board'; sc.full = true;
    sc.shapes = (Array.isArray(sc.shapes) ? sc.shapes : []).filter((x) => x && typeof x === 'object' && KINDS.includes(x.kind));
    sc.lines = (Array.isArray(sc.lines) ? sc.lines : []).filter((x) => x && typeof x.text === 'string' && x.text.trim());
    if (!sc.shapes.length) errors.push(`scene ${i}: needs shapes (figure, trend, ladder...)`);
    for (const l of sc.lines) if (l.text.split(/\s+/).length > 9) errors.push(`scene ${i}: caption "${l.text}" is too long (max 7 words)`);
    const steps = 1 + Math.max(0, ...[...sc.shapes, ...sc.lines].map((x) => Number(x.step) || 0));
    // how long each step stays: the model's "holds", else reading time of that step's caption
    sc.beats = []; let t = 0.15;
    for (let k = 0; k < steps; k++) {
      sc.beats.push(Number(t.toFixed(2)));
      const words = sc.lines.filter((l) => (Number(l.step) || 0) === k).reduce((a, l) => a + l.text.split(/\s+/).length, 0);
      const h = Number(Array.isArray(sc.holds) ? sc.holds[k] : NaN);
      t += Number.isFinite(h) ? Math.min(4.5, Math.max(1.4, h)) : Math.min(4, 1.6 + words * 0.32);
    }
    sc.seconds = Number((t + 0.5).toFixed(2));
    total += sc.seconds;
  });
  if (total < 15 || total > 58) errors.push(`video must be 20-50 seconds long, got ${Math.round(total)} s - change the number of steps/holds`);
  return errors;
}

async function main() {
  const history = await readJson(HISTORY, []);
  let topic = (process.env.FIN_TOPIC || '').trim();
  if (!topic) {
    const pick = await completeJSON(`You run "Finance Secrets", an English YouTube Shorts channel about money mindset, saving, investing, side hustles and wealth habits (US/UK audience).
Pick ONE fresh, high-retention Short topic that fits a minimalist stick-figure metaphor animation. Evergreen, no news, no celebrities, no sports.
Already made (do not repeat or rephrase): ${history.slice(-60).map((h) => h.topic).join(' | ') || 'none'}
${process.env.VIDEO_BRIEF ? `Owner's notes: ${process.env.VIDEO_BRIEF}` : ''}
Return JSON: {"topic":"..."}`, { maxTokens: 300, temperature: 0.9, mock: () => ({ topic: 'One bad day is not a bad life' }) });
    topic = pick.topic || 'Small steps build wealth';
  }
  console.log(`[1/5] topic: ${topic}`);
  // research the story with Google Search, so the facts and numbers are real
  let research = '';
  try {
    const r = await geminiRaw({ contents: [{ role: 'user', parts: [{ text: `Research for a 30-second motivational money YouTube Short about: "${topic}".
Find 3-5 striking, TRUE facts, numbers or a short real story (with the year/source) that make the point hit hard. Plain text, max 120 words.` }] }],
      tools: [{ google_search: {} }], generationConfig: { maxOutputTokens: 600, temperature: 0.4 } });
    research = (r.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('').trim().slice(0, 1500);
  } catch (e) { console.warn(`   [research] skipped: ${e.message.slice(0, 120)}`); }
  if (research) console.log(`   -> research: ${research.slice(0, 200).replace(/\s+/g, ' ')}...`);

  console.log('[2/5] writing the short...');
  let v; let errors = ['not generated']; let fix = '';
  for (let a = 0; a < 3 && errors.length; a++) {
    v = await completeJSON(`Create a 20-45 second MOTIVATIONAL YouTube Short for "Finance Secrets": "${topic}".
${research ? `Research (use these real facts/numbers, do not invent others):\n${research}\n` : ''}
${process.env.VIDEO_BRIEF ? `Owner's notes (follow them): ${process.env.VIDEO_BRIEF}\n` : ''}${process.env.FEEDBACK ? `Owner's feedback on the previous version (MUST apply): ${process.env.FEEDBACK}\n` : ''}
NO voice-over, only background music: the idea must be understood from the animation + short English captions.
Tell it as a small STORY with a turn: problem -> struggle -> the smart choice -> the result (motivating, hopeful).
The first scene must hook in under 2 seconds (a striking picture + a bold 2-5 word caption). The last scene = a short memorable line.
Use punchy on-screen words where they help: WIN / LOSE, "+$5 per day", "Day 1", "Year 10", "$0 -> $100,000".
4-7 scenes, each with 2-5 steps.
${STYLE}
${SCHEMA}
${fix}
Return JSON: {"seoTitle":"YouTube title <= 70 chars, curiosity, ends with #shorts","description":"2 sentences + 3 hashtags","tags":["..."],"scenes":[...]}`,
      { maxTokens: 7000, temperature: 0.7, mock: () => ({ scenes: [] }) });
    errors = validate(v);
    if (errors.length) { console.warn(`   [check] attempt ${a + 1}: ${errors.slice(0, 5).join(' | ')}`); fix = `FIX THESE PROBLEMS FROM YOUR LAST TRY: ${errors.join('; ')}`; }
  }
  if (errors.length) throw new Error(`short failed checks: ${errors.slice(0, 3).join(' | ')}`);
  const scenes = v.scenes;

  const work = await mkdtemp(path.join(tmpdir(), 'fin-'));
  try {
    // no voice; music only if FIN_MUSIC=1 (normally the owner adds music himself and sends the video back to the bot)
    const total = scenes.reduce((a, sc) => a + sc.seconds, 0);
    let voice; let voiceUsed;
    if (process.env.FIN_MUSIC === '1') {
      console.log('[3/5] music...');
      const music = await musicFor(total, work, 'music'); voice = music.path; voiceUsed = `musiqi: ${music.source}`;
    } else {
      console.log('[3/5] silent track (music is added by the owner)...');
      voice = path.join(work, 'silence.m4a');
      await ffmpeg(['-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo', '-t', String(total), '-c:a', 'aac', '-b:a', '64k', voice]);
      voiceUsed = 'musiqisiz (musiqini sən əlavə edəcəksən)';
    }
    console.log(`   -> ${voiceUsed}, ${total.toFixed(1)} s`);
    console.log('[4/5] animating (Remotion)...');
    const props = path.join(work, 'fin-props.json');
    await writeFile(props, JSON.stringify({ subject: 'Finance', grade: 0, title: topic, scenes }));
    const silent = path.join(work, 'fin-silent.mp4');
    const q = (x) => (process.platform === 'win32' ? `"${x}"` : x);
    await run('npx', ['remotion', 'render', 'src/index.jsx', 'LessonShort', q(silent), `--props=${q(props)}`,
      `--concurrency=${process.env.REMOTION_CONCURRENCY || 2}`, '--log=error'], { cwd: REMOTION_DIR });
    const final = path.join(work, 'fin-final.mp4');
    await ffmpeg(['-i', silent, '-i', voice, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-shortest', '-movflags', '+faststart', final]);

    console.log('[5/5] saving...');
    await mkdir(OUT_DIR, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const base = path.join(OUT_DIR, `${stamp}-fin-short`);
    await copyFile(final, `${base}.mp4`);
    await ffmpeg(['-ss', '1.5', '-i', final, '-frames:v', '1', '-q:v', '3', `${base}-thumb-A.jpg`]);
    const seo = { title: (v.seoTitle || topic).slice(0, 95), description: v.description || '', tags: Array.isArray(v.tags) ? v.tags.slice(0, 15) : [], hashtags: [], commentCta: '' };
    await writeFile(`${base}.json`, JSON.stringify({ topicInfo: { kind: 'finance', topic, voice: voiceUsed, parent: process.env.PARENT_JOB || null }, seo, script: { scenes } }, null, 2));
    history.push({ topic, at: new Date().toISOString() });
    await mkdir(path.dirname(HISTORY), { recursive: true });
    await writeFile(HISTORY, JSON.stringify(history.slice(-300), null, 1));
    console.log(`   -> short saved to ${path.relative(process.cwd(), base).replaceAll('\\', '/')}.mp4`);
  } finally {
    await rm(work, { recursive: true, force: true }).catch(() => {});
  }
}

main().catch((e) => { console.error(`[pipeline] FAILED: ${e.message}`); process.exit(1); });
