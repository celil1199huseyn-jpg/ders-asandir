// School lesson videos (Riyaziyyat / Fizika / Kimya, 5-11-ci siniflər) in Azerbaijani.
//   node src/lesson.js <Riyaziyyat|Fizika|Kimya>
// Topic order: config/curriculum.json, progress: data/lessons-progress.json.
// Gemini writes the lesson as structured scenes; EVERY calculation is checked
// in code before anything is rendered (and the on-screen math in Remotion is
// computed by code, not by AI). Voice: Edge az-AZ neural. Video: Remotion.
import 'dotenv/config';
import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile, rm, mkdtemp, copyFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { completeJSON } from './lib/llm.js';
import { synthesize } from './lib/tts.js';
import { ffmpeg, probeDuration } from './lib/ffmpeg.js';
import { teacherVoice } from './lib/teacherVoice.js';

const SUBJECT = process.argv[2] || process.env.LESSON_SUBJECT || 'Riyaziyyat';
const REMOTION_DIR = process.env.REMOTION_DIR || path.resolve('..', '..', 'remotion-video');
const VOICE = process.env.LESSON_VOICE || 'az-AZ-BabekNeural';
const CUR_FILE = path.resolve(process.env.LESSON_CURRICULUM || path.join('config', 'curriculum.json'));
const PROG_FILE = path.resolve(process.env.LESSON_PROGRESS_FILE || path.join('data', 'lessons-progress.json'));
const OUT_DIR = path.resolve(process.env.LESSON_OUT_DIR || path.join('out', 'lessons'));
const OUT_REL = path.relative(process.cwd(), OUT_DIR).replaceAll('\\', '/');
const envNum = (v) => (v === undefined || v === '' ? undefined : Number(v));
const TYPES = ['title', 'explain', 'formula', 'steps', 'factor', 'gcdlcm', 'numberline', 'fraction', 'chart', 'summary', 'molar'];
const AR = { H: 1, He: 4, Li: 7, Be: 9, B: 11, C: 12, N: 14, O: 16, F: 19, Ne: 20, Na: 23, Mg: 24, Al: 27, Si: 28,
  P: 31, S: 32, Cl: 35.5, Ar: 40, K: 39, Ca: 40, Mn: 55, Fe: 56, Cu: 64, Zn: 65, Br: 80, Ag: 108, I: 127, Ba: 137, Pb: 207 };

const readJson = async (f, d) => (existsSync(f) ? JSON.parse(await readFile(f, 'utf8')) : d);

// ---------- safe arithmetic checker ----------
const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
const lcm = (a, b) => Math.abs(a * b) / gcd(a, b);
function evalExpr(expr) {
  const e = String(expr).replace(/×|·/g, '*').replace(/÷|:/g, '/').replace(/\^/g, '**').replace(/\s+/g, '');
  if (!/^[0-9+\-*/().,%a-z]*$/i.test(e)) throw new Error(`invalid characters in "${expr}"`);
  if (e.includes(',') && !/(gcd|lcm|pow)\(/.test(e)) throw new Error(`use a dot for decimals in "${expr}"`);
  const words = e.match(/[a-z]+/gi) || [];
  for (const w of words) if (!['gcd', 'lcm', 'sqrt', 'abs', 'pow', 'round'].includes(w)) throw new Error(`unknown name "${w}" in "${expr}"`);
  // eslint-disable-next-line no-new-func
  return Function('gcd', 'lcm', 'sqrt', 'abs', 'pow', 'round', `"use strict"; return (${e});`)(gcd, lcm, Math.sqrt, Math.abs, Math.pow, Math.round);
}
function formulaParts(f) {
  const stack = [{}]; let i = 0;
  const add = (o, el, n) => { o[el] = (o[el] || 0) + n; };
  while (i < f.length) {
    if (f[i] === '(') { stack.push({}); i++; continue; }
    if (f[i] === ')') {
      const m = f.slice(i + 1).match(/^\d*/)[0]; const k = m ? Number(m) : 1;
      const top = stack.pop(); for (const [el, n] of Object.entries(top)) add(stack[stack.length - 1], el, n * k);
      i += 1 + m.length; continue;
    }
    const m = f.slice(i).match(/^([A-Z][a-z]?)(\d*)/);
    if (!m) throw new Error(`bad formula ${f}`);
    add(stack[stack.length - 1], m[1], m[2] ? Number(m[2]) : 1); i += m[0].length;
  }
  return stack[0];
}

function validate(lesson, minScenes = 12) {
  const errors = [];
  const scenes = lesson.scenes;
  // a title card only needs to be read out: give it a narration if the model left it short
  for (const s of scenes || []) {
    if (s?.type === 'title' && (!s.narration || s.narration.split(/\s+/).length < 5)) s.narration = [s.title, s.subtitle].filter(Boolean).join('. ') + '.';
  }
  if (!Array.isArray(scenes) || scenes.length < minScenes) errors.push(`need at least ${minScenes} scenes`);
  (scenes || []).forEach((s, i) => {
    const at = `scene ${i} (${s.type})`;
    if (!TYPES.includes(s.type)) errors.push(`${at}: unknown type`);
    if (s.type !== 'title' && (!s.narration || s.narration.split(/\s+/).length < 5)) errors.push(`${at}: narration missing/too short`);
    const int = (v, lo, hi) => Number.isInteger(Number(v)) && Number(v) >= lo && Number(v) <= hi;
    if (s.type === 'gcdlcm' && !(int(s.a, 2, 1000) && int(s.b, 2, 1000))) errors.push(`${at}: a,b must be integers 2..1000`);
    if (s.type === 'factor' && !int(s.n, 2, 100000)) errors.push(`${at}: n must be an integer 2..100000`);
    if (s.type === 'fraction' && !(int(s.num, 0, 24) && int(s.den, 1, 24))) errors.push(`${at}: num 0..24, den 1..24 integers`);
    if (s.type === 'molar') {
      try { const p = formulaParts(String(s.formula)); for (const el of Object.keys(p)) if (!(el in AR)) errors.push(`${at}: element ${el} not in table`); }
      catch (e) { errors.push(`${at}: ${e.message}`); }
    }
    if (s.type === 'chart' && !((s.values || []).every((v) => Number.isFinite(Number(v))))) errors.push(`${at}: values must be numbers`);
    for (const c of s.checks || []) {
      try {
        const got = evalExpr(c.expr);
        if (!(Math.abs(got - Number(c.equals)) < 1e-9 * Math.max(1, Math.abs(got)))) errors.push(`${at}: ${c.expr} = ${got}, not ${c.equals}`);
      } catch (e) { errors.push(`${at}: ${e.message}`); }
    }
    if (s.type === 'steps' && !(s.checks || []).length) errors.push(`${at}: steps scene needs "checks" for every calculation`);
  });
  return errors;
}

// Last resort: drop only the scenes that fail a check (a wrong number never reaches the screen).
function repair(lesson, minScenes) {
  if (!Array.isArray(lesson?.scenes)) return false;
  const kept = lesson.scenes.filter((sc) => !validate({ scenes: [sc] }, 0).length);
  if (kept.length < minScenes || kept.length === lesson.scenes.length) return false;
  console.warn(`   [check] removed ${lesson.scenes.length - kept.length} scene(s) with errors`);
  lesson.scenes = kept;
  return !validate(lesson, minScenes).length;
}

const SCHEMA = `Scene types (use the fields exactly; every scene ALSO has "narration" = what the teacher says, in Azerbaijani):
- {"type":"title","title":"...","subtitle":"..."}  (second scene only, right after the hook)
- {"type":"explain","heading":"...","bullets":["short line", ...max 4]}
- {"type":"formula","heading":"...","formula":"v = s / t","note":"what each letter means"}
- {"type":"steps","heading":"Nümunə","problem":"...","steps":["...", "..."],"answer":"...","checks":[{"expr":"36/4","equals":9}, ...]}
    checks: EVERY number you compute in steps/answer, as a plain arithmetic expression (decimals with a dot, e.g. 2.5) (+ - * / ^ ( ), gcd(a,b), lcm(a,b), sqrt(x)) and its exact value.
- {"type":"factor","n":360}                     (code draws the prime factor tree)
- {"type":"gcdlcm","a":12,"b":18}               (code computes ƏBOB/ƏKOB on screen - only for those topics)
- {"type":"numberline","heading":"...","from":0,"to":10,"step":1,"highlight":[3,7],"note":"..."}
- {"type":"fraction","heading":"...","num":3,"den":8,"note":"..."}  (code draws the pie)
- {"type":"chart","heading":"...","labels":["..."],"values":[3,5,2]}
- {"type":"molar","formula":"H2SO4"}            (chemistry: code computes Mr with school atomic masses)
- {"type":"summary","heading":"Yadda saxla","points":["...", ...max 4]}`;

async function topicList(cur, subject, grade) {
  const list = cur[subject].grades[String(grade)];
  if (list && list.length) return list;
  // generated lists are cached per subject+grade (parallel cloud runs never edit the same file)
  const cache = path.join(path.dirname(PROG_FILE), `topics-${subject}-${grade}.json`);
  if (existsSync(cache)) return JSON.parse(await readFile(cache, 'utf8'));
  console.log(`   -> generating ${grade}-ci sinif ${subject} topic list`);
  const out = await completeJSON(`List, in teaching order, the lesson topics of the Azerbaijani state school curriculum (Azərbaycan Respublikası ümumi təhsil kurikulumu) for ${subject}, ${grade}-ci sinif, as in the current official textbook. 20-40 topics, Azerbaijani names, no numbering.
Return JSON: {"topics": ["...", ...]}`, { maxTokens: 1500, temperature: 0.2, mock: () => ({ topics: ['Mövzu 1'] }) });
  const topics = (out.topics || []).filter(Boolean);
  if (!topics.length) throw new Error(`no topics for ${subject} ${grade}`);
  await mkdir(path.dirname(cache), { recursive: true });
  await writeFile(cache, JSON.stringify(topics, null, 1));
  return topics;
}

function run(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { shell: process.platform === 'win32', ...opts });
    let out = '';
    p.stdout?.on('data', (d) => { out += d; });
    p.stderr?.on('data', (d) => { out += d; });
    p.on('error', reject);
    p.on('close', (code) => (code === 0 ? resolve(out) : reject(new Error(`${cmd} exited ${code}: ${out.slice(-1500)}`))));
  });
}

export let voiceUsed = '';
async function renderScenes(scenes, composition, work, tag, title, grade) {
  let parts = [];
  try {
    const v = await teacherVoice(scenes, work, tag);
    parts = v.wavs;
    voiceUsed = `Gemini (${v.model})`;
  } catch (e) {
    console.warn(`   [voice] Gemini teacher voice unavailable (${e.message.slice(0, 200)}) - using Edge`);
    for (const [i, sc] of scenes.entries()) {
      const mp3 = path.join(work, `${tag}-vo-${i}.mp3`);
      const provider = await synthesize(sc.narration, mp3, { voice: VOICE, rate: '-8%' });
      const wav = path.join(work, `${tag}-vo-${i}.wav`);
      await ffmpeg(['-i', mp3, '-af', 'apad=pad_dur=0.6', '-ar', '24000', '-ac', '1', wav]);
      parts.push(wav);
      voiceUsed = provider === 'edge' ? 'Edge (Babək)' : provider;
    }
  }
  console.log(`   -> voice: ${voiceUsed}`);
  for (const [i, sc] of scenes.entries()) sc.seconds = await probeDuration(parts[i]);
  const list = path.join(work, `${tag}-vo.txt`);
  await writeFile(list, parts.map((x) => `file '${x.replaceAll('\\', '/')}'`).join('\n'));
  const voice = path.join(work, `${tag}-voice.m4a`);
  await ffmpeg(['-f', 'concat', '-safe', '0', '-i', list, '-c:a', 'aac', '-b:a', '160k', voice]);
  const props = path.join(work, `${tag}-props.json`);
  await writeFile(props, JSON.stringify({ subject: SUBJECT, grade, title, scenes }));
  const silent = path.join(work, `${tag}-silent.mp4`);
  const q = (x) => (process.platform === 'win32' ? `"${x}"` : x); // cmd.exe needs quotes, a direct spawn must not get them
  await run('npx', ['remotion', 'render', 'src/index.jsx', composition, q(silent), `--props=${q(props)}`,
    `--concurrency=${process.env.REMOTION_CONCURRENCY || 2}`, '--log=error'], { cwd: REMOTION_DIR });
  const final = path.join(work, `${tag}-final.mp4`);
  await ffmpeg(['-i', silent, '-i', voice, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-shortest', '-movflags', '+faststart', final]);
  return final;
}

async function writeShort(lesson, topic, grade) {
  let short; let errors = ['not generated']; let fix = '';
  for (let attempt = 0; attempt < 3 && errors.length; attempt++) {
    short = await completeJSON(`Bu dərsdən 45-55 saniyəlik şaquli YouTube Shorts hazırla (Azərbaycan dilində).
Dərs: ${SUBJECT}, ${grade}-ci sinif, "${topic}".
Dərsin səhnələri: ${JSON.stringify(lesson.scenes.map(({ seconds, ...x }) => x)).slice(0, 9000)}
Tələblər: 6-8 səhnə, ümumi danışıq 110-140 söz. 1-ci səhnə ilk 2 saniyədə tutan hook: qısa (8-15 söz) təəccüblü sual/çağırış, salamsız (title tipli deyil, explain və ya formula). Dərsin ən maraqlı 1 fikri və 1 qısa nümunəsi. Son səhnə (summary): "Tam dərs kanalımızda" çağırışı.
Rəqəmlər SƏHVSİZ olsun, hər hesablamanı checks-də yaz.
${SCHEMA}
${fix}
Return JSON: {"seoTitle":"Shorts başlığı (<= 80 simvol)","scenes":[...]}`, { maxTokens: 4000, temperature: 0.6, mock: () => ({ scenes: [] }) });
    errors = validate(short, 5);
    if (errors.length) fix = `ƏVVƏLKİ CƏHDDƏ SƏHVLƏR: ${errors.slice(0, 10).join('; ')}`;
  }
  if (errors.length && repair(short, 5)) errors = [];
  if (errors.length) throw new Error(`Short failed verification: ${errors.slice(0, 3).join(' | ')}`);
  return short;
}

async function main() {
  const cur = await readJson(CUR_FILE, null);
  if (!cur?.[SUBJECT]) throw new Error(`curriculum has no subject ${SUBJECT}`);
  const prog = await readJson(PROG_FILE, {});
  const p = prog[SUBJECT] || { grade: cur[SUBJECT].startGrade, index: 0 };
  const fixed = envNum(process.env.LESSON_INDEX) !== undefined;
  let grade = envNum(process.env.LESSON_GRADE) ?? p.grade;
  let index = envNum(process.env.LESSON_INDEX) ?? p.index;
  let topics = await topicList(cur, SUBJECT, grade);
  if (index >= topics.length) { grade += 1; index = 0; if (grade > 11) throw new Error(`${SUBJECT}: bütün siniflər bitib`); topics = await topicList(cur, SUBJECT, grade); }
  const topic = topics[index];
  const prev = topics.slice(Math.max(0, index - 3), index);
  console.log('[1/8] topic...');
  console.log(`   -> ${SUBJECT} ${grade}-ci sinif, ${index + 1}/${topics.length}: ${topic}`);

  console.log('[2/8] writing lesson...');
  let lesson; let errors = ['not generated'];
  let fix = '';
  for (let attempt = 0; attempt < 3 && errors.length; attempt++) {
    lesson = await completeJSON(`Sən Azərbaycanda ${grade}-ci sinif şagirdləri üçün ${SUBJECT} müəllimisən. Animasiyalı video-dərs ssenarisi yaz.
Mövzu: "${topic}" (${grade}-ci sinif, Azərbaycan məktəb proqramı). Əvvəlki dərslər: ${prev.join(', ') || 'yoxdur'}.
${process.env.FEEDBACK ? `Sahibin əvvəlki versiya haqqında qeydi (mütləq tətbiq et): ${process.env.FEEDBACK}\n` : ''}
Tələblər:
- Bütün mətn ədəbi Azərbaycan dilində, sadə və aydın, şagirdə "sən" deyə müraciət.
- 1-ci SƏHNƏ = GÜCLÜ HOOK (ilk 5-8 saniyə, type "explain" və ya "formula"): şagirdi dayandıran təəccüblü sual, paradoks, gündəlik həyatdan maraqlı fakt və ya çağırış ("Bunu 5 saniyədə hesablaya bilərsən?", "Niyə ...?"). Narration 12-25 söz, "Salam", "bu gün mövzumuz" kimi darıxdırıcı girişlə BAŞLAMA. Sonda maraq yarat: "Videonun sonunda bunu sən də bacaracaqsan."
- 2-ci səhnə title (mövzu adı), sonra: anlayış/qayda -> addım-addım həll olunmuş nümunələr -> tipik səhv -> "Özün yoxla" -> xülasə. Hook-dakı sualın cavabını dərsin içində ver.
- 16-24 səhnə, ümumi danışıq 750-1050 söz (5-8 dəqiqə). HƏR səhnənin (steps daxil) "narration" sahəsi MÜTLƏQ olsun: 30-70 söz, müəllimin dediyi tam cümlələr.
- 3-4 addım-addım həll olunmuş nümunə (asandan çətinə), sonda şagird üçün 1 sual ("Özün yoxla") və onun həlli.
- Rəqəmlərdə SƏHV OLMAMALIDIR: hər hesablamanı checks-də yaz. Kiçik, rahat rəqəmlər seç.
- Ekran mətni qısa olsun (sətirdə 8 sözə qədər); narration ekrandakını izah etsin.
- Dərslikdən mətn köçürmə, öz izahını və öz nümunələrini yaz.
${SCHEMA}
${fix}
Return JSON: {"title":"dərsin başlığı","seoTitle":"YouTube başlığı (<= 90 simvol)","description":"2-3 cümləlik YouTube təsviri","scenes":[...]}`,
    { maxTokens: 10000, temperature: 0.5, mock: () => ({ title: topic, scenes: [] }) });
    errors = validate(lesson);
    if (errors.length) {
      console.warn(`   [check] attempt ${attempt + 1}: ${errors.slice(0, 6).join(' | ')}`);
      fix = `ƏVVƏLKİ CƏHDDƏ BU SƏHVLƏR TAPILDI, DÜZƏLT: ${errors.slice(0, 12).join('; ')}`;
    }
  }
  if (errors.length && repair(lesson, 10)) errors = [];
  if (errors.length) throw new Error(`Lesson failed verification: ${errors.slice(0, 5).join(' | ')}`);
  console.log(`   -> ${lesson.scenes.length} scenes, all calculations verified`);

  const work = await mkdtemp(path.join(tmpdir(), 'lesson-'));
  try {
    if (!existsSync(path.join(REMOTION_DIR, 'node_modules', 'remotion'))) throw new Error(`Remotion is not installed in ${REMOTION_DIR} - run DERS_QUR.bat`);
    console.log('[4/8] recording voice...');
    console.log('[5/8] animating lesson (Remotion)...');
    const final = await renderScenes(lesson.scenes, 'Lesson', work, 'long', lesson.title, grade);
    const longVoice = voiceUsed;
    console.log('[6/8] making the Shorts version...');
    let shortFinal = null; let short = null;
    try {
      short = await writeShort(lesson, topic, grade);
      shortFinal = await renderScenes(short.scenes, 'LessonShort', work, 'short', lesson.title, grade);
    } catch (e) { console.warn(`   [short] skipped: ${e.message.slice(0, 300)}`); }
    console.log('[7/8] saving...');
    const outDir = OUT_DIR;
    await mkdir(outDir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const base = path.join(outDir, `${stamp}-long`);
    await copyFile(final, `${base}.mp4`);
    await ffmpeg(['-ss', '1.5', '-i', final, '-frames:v', '1', '-q:v', '3', `${base}-thumb-A.jpg`]);
    const seo = {
      title: (lesson.seoTitle || `${SUBJECT} ${grade}-ci sinif: ${topic}`).slice(0, 95),
      description: `${lesson.description || ''}\n\n${SUBJECT} · ${grade}-ci sinif · Mövzu ${index + 1}: ${topic}\n\n#${SUBJECT.toLowerCase()} #${grade}cisinif #dərs`,
      tags: [SUBJECT, `${grade}-ci sinif`, topic, 'dərs', 'izah'], hashtags: [], commentCta: 'Sualın varsa, şərhdə yaz!'
    };
    await writeFile(`${base}.json`, JSON.stringify({ topicInfo: { topic, subject: SUBJECT, grade, index, voice: longVoice, parent: process.env.PARENT_JOB || null }, seo, script: { scenes: lesson.scenes } }, null, 2));
    if (shortFinal) {
      const sb = path.join(outDir, `${stamp}-short`);
      await copyFile(shortFinal, `${sb}.mp4`);
      await ffmpeg(['-ss', '1', '-i', shortFinal, '-frames:v', '1', '-q:v', '3', `${sb}-thumb-A.jpg`]);
      const sseo = { title: (short.seoTitle || `${topic} — 1 dəqiqədə`).slice(0, 95), description: `${SUBJECT} · ${grade}-ci sinif: ${topic}\nTam dərs kanalımızda!\n\n#shorts #${SUBJECT.toLowerCase()} #dərs`,
        tags: [SUBJECT, topic, 'shorts', 'dərs'], hashtags: [], commentCta: '' };
      await writeFile(`${sb}.json`, JSON.stringify({ topicInfo: { topic, subject: SUBJECT, grade, index, isShort: true, voice: voiceUsed, parent: process.env.PARENT_JOB || null }, seo: sseo, script: { scenes: short.scenes } }, null, 2));
      console.log(`   -> short saved to ${OUT_REL}/${stamp}-short.mp4`);
    }
    if (!fixed) {
      prog[SUBJECT] = { grade, index: index + 1 };
      await mkdir(path.dirname(PROG_FILE), { recursive: true });
      await writeFile(PROG_FILE, JSON.stringify(prog, null, 2));
    }
    console.log(`[8/8] ${SUBJECT} ${grade}: ${topic}`);
    console.log(`   -> saved to ${OUT_REL}/${stamp}-long.mp4`);
  } finally {
    await rm(work, { recursive: true, force: true }).catch(() => {});
  }
}

main().catch((e) => { console.error('[pipeline] FAILED:', e.message); process.exit(1); });
