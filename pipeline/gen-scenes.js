// Free-form scene author: for EVERY video the AI designs a unique visual story and writes the animation code of each scene itself
// (no fixed templates). Every scene is compiled and executed in a test before rendering; errors go back to the AI to fix.
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { completeJSON } from './lib/llm.js';
import { geminiRaw } from './lib/gemini.js';
import * as M from '../src/kitmath.js';

const KIT_DOC = `The scene is a React component in an SVG with viewBox 0 0 100 178 (x 0..100 left->right, y 0..178 top->bottom = the whole vertical phone screen; the TOP 0-58 is reserved for the heading + caption, keep it empty). Ground is around y 150.
It receives {t, K}: t = seconds since the scene started (it is called every frame - make EVERYTHING a function of t), K = the drawing kit:
  K.Figure({x,y,size,pose,t,color,dir})  stick figure, (x,y)=FEET, size 12-20 (auto-enlarged: 16 = about a third of the screen), pose stand|walk|run|climb|push|cheer|sad|think|sit, color 'gold'|'white'|'gray'|'red'|hex
  K.Coin({x,y,r,label,opacity})  gold coin (label like "$5")      K.Txt({x,y,size,color,opacity},children)  big glowing text that always fits (size 6-12)
  K.Line({x1,y1,x2,y2,color,w,p})  line drawn p (0..1) of the way     K.glow(color)  CSS filter string for style={{filter:K.glow('#ffc83d')}}
  K.prog(t,a,b) -> 0..1 progress between seconds a and b      K.ease(p) / K.easeOut(p) smooth curves      K.lerp(a,b,p)
  K.pathAt([[x,y],...],p) -> [x,y] along a polyline          K.fmt(n,'$') -> "$1,825"       K.wave(t,speed,amp) -> sin motion
  K.COLORS = {gold:'#ffc83d', white, gray, red, green, blue}
You may also use any plain SVG: <rect>, <circle>, <path>, <polygon>, <line>, <text>, <g transform>, <defs><linearGradient>. Use strokeWidth 0.5-1, glow with style={{filter:K.glow(color)}}.`;

const EXAMPLE = `export default function Scene({ t, K }) {
  // idea: a coin drops into a jar every second and the savings counter grows
  const n = Math.min(5, Math.floor(t));            // coins already inside
  const fall = t - Math.floor(t);                  // 0..1 progress of the coin in the air
  const level = (n / 5) * 46;
  return (<g>
    <line x1="0" y1="150" x2="100" y2="150" stroke="#f2f4f8" strokeWidth="0.6" style={{filter:K.glow('#f2f4f8')}} />
    <rect x="30" y={148 - level} width="40" height={level} fill="#ffc83d" opacity="0.9" />
    <path d="M30 100 V148 Q30 150 33 150 H67 Q70 150 70 148 V100" fill="none" stroke="#fff" strokeWidth="0.7" style={{filter:K.glow('#fff')}} />
    {n < 5 ? <K.Coin x={50} y={70 + K.ease(fall) * (78 - level - 70 + 70 - 70) } r={4.5} label="$5" /> : null}
    <K.Figure x={14} y={150} size={16} pose={n < 5 ? 'stand' : 'cheer'} t={t} />
    <K.Txt x={50} y={88} size={10} color="gold">{K.fmt(n * 365 / 5 * 5, '$')}</K.Txt>
  </g>);
}`;

export async function authorStory({ topic, research, brief, feedback }) {
  return completeJSON(`You are the creative director of "Finance Secrets", an English YouTube Shorts channel. Topic: "${topic}".
${research ? `Real facts to use (do not invent other numbers):\n${research}\n` : ''}${brief ? `Owner's notes: ${brief}\n` : ''}${feedback ? `Owner's feedback on the last version (MUST apply): ${feedback}\n` : ''}
Design a 25-40 second motivational video with one natural American-English narration line for every scene. Keep the moving pictures + short captions understandable with the sound off.
Plan 4-5 scenes that tell ONE story with ONE recurring gold stick-figure hero: hook (what is at stake) -> struggle / the smart habit shown as movement -> the result -> a memorable line.
Every scene gets its OWN unique visual metaphor for exactly this idea (invent it; do not fall back on the usual jar/stairs unless it truly fits). One cause-and-effect action per scene; the objects are big and fill the screen.
For each scene write "picture": a precise description of what is on screen and EXACTLY what moves when (with seconds), so a programmer can animate it.
Return JSON: {"seoTitle":"<=70 chars, curiosity, ends with #shorts","description":"2 sentences + 3 hashtags","tags":["..."],
 "scenes":[{"heading":"2-4 words, concrete","seconds":6,"narration":"Natural spoken English, 8-20 words; no unsupported fact or number","picture":"...","captions":[{"text":"1-6 words","from":0.3,"to":3},{"text":"...","from":3,"to":5.8}]}]}`,
  { maxTokens: 5000, temperature: 0.9, mock: () => ({ scenes: [] }) });
}

// compile + run the scene at several times; return a list of problems (empty = ok)
export async function testScene(code, extra = {}) {
  const problems = [];
  if (!/export\s+default/.test(code)) return ['the file must contain `export default function Scene({ t, K }) {...}`'];
  let out;
  try {
    const { transform } = await import('esbuild');
    out = (await transform(code, { loader: 'jsx', format: 'cjs', jsx: 'transform', jsxFactory: 'React.createElement', jsxFragment: 'React.Fragment' })).code;
  } catch (e) { return [`syntax error: ${String(e.message).split('\n').slice(0, 3).join(' ')}`]; }
  let Scene;
  try { const mod = { exports: {} }; new Function('module', 'exports', 'React', 'require', out)(mod, mod.exports, React, () => ({})); Scene = mod.exports.default; }
  catch (e) { return [`could not load: ${e.message}`]; }
  const stub = () => null;
  const K = { ...M, Figure: stub, Coin: stub, Txt: stub, Line: stub, Apple: stub, Orange: stub, Ball: stub, Cube: stub, Book: stub, glow: () => 'none', glowOf: () => 'none' };
  let nonEmpty = 0;
  const T = extra.T || 8; const times = [0, 0.4, T * 0.2, T * 0.45, T * 0.7, T * 0.95];
  for (const t of times) {
    try { const html = renderToStaticMarkup(React.createElement('svg', null, React.createElement(Scene, { t, K, beats: extra.beats || [0.3, 3, 6], T, W: extra.W || 100, H: extra.H || 178 }))); if (html.length > 40) nonEmpty++; }
    catch (e) { problems.push(`runtime error at t=${t}: ${String(e.message).slice(0, 160)}`); break; }
  }
  if (!problems.length && !nonEmpty) problems.push('the scene draws nothing');
  return problems;
}

export async function writeSceneCode(sc, story, idx, prevProblems = '', critique = '') {
  let problems = prevProblems; let code = '';
  for (let a = 0; a < 3; a++) {
    const r = await completeJSON(`Write the animation of ONE scene of a Short as a React component (JSX).
Video: "${story.topic}". Scene ${idx + 1} of ${story.scenes.length}: heading "${sc.heading}", length ${sc.seconds} s.
WHAT MUST BE SEEN (exactly this, with this timing): ${sc.picture}
Captions (drawn by the system, do not draw them): ${JSON.stringify(sc.captions)}
${KIT_DOC}
Rules: everything animates continuously from t=0 to t=${sc.seconds} (smooth, purposeful motion: objects travel, grow, fall, draw themselves; numbers count with K.fmt); big shapes (use the whole width 4-96 and a tall area 60-160); the gold hero figure (size 15-18) is the focus; nothing important in y<58; NO imports, NO external data, only the props t and K; a number on screen must equal the number in the captions.
${problems ? `YOUR PREVIOUS CODE FAILED: ${problems}\nPrevious code:\n${code}\n` : ''}${critique ? `A reviewer watched the rendered scene and said: ${critique}\nFix exactly this.\n` : ''}
Example of the required file shape (a different idea; copy the style of code, not the content):
${EXAMPLE}
Return JSON: {"code":"<the complete file text>"}`, { maxTokens: 4500, temperature: 0.6, mock: () => ({ code: '' }) });
    code = String(r.code || '').replace(/^```[a-z]*\n?|```$/g, '').trim();
    const p = await testScene(code);
    if (!p.length) return code;
    problems = p.join(' | ');
  }
  return null;
}

// write the generated scenes where Remotion bundles them from
export async function installScenes(remotionDir, codes) {
  const dir = path.join(remotionDir, 'src', 'gen'); await mkdir(dir, { recursive: true });
  await Promise.all(codes.map((c, i) => writeFile(path.join(dir, `s${i}.jsx`), `import React from 'react';\n${c}`)));
  await writeFile(path.join(dir, 'index.js'), `${codes.map((_, i) => `import S${i} from './s${i}.jsx';`).join('\n')}\nexport default [${codes.map((_, i) => `S${i}`).join(', ')}];\n`);
}


// ---------------- lessons: the animation of every scene is written AFTER the voice is recorded, so it knows when each sentence starts ----------------
const LESSON_KIT = (vertical) => `The scene is a React component in an SVG whose viewBox is ${vertical ? '0 0 100 178 (x 0..100, y 0..178, a vertical phone screen; ground at y~150; the heading is drawn by the system at the very top, keep y<48 free)' : '0 0 178 100 (x 0..178, y 0..100, a wide 16:9 screen; ground at y~85; the heading is drawn by the system at the top, keep y<20 free)'}.
It receives {t, K, beats, T, W, H}: t = seconds since the scene started (called EVERY frame: make everything a function of t), beats = array with the SECOND at which the teacher starts saying sentence 0, 1, 2 ..., T = scene length in seconds, W,H = canvas size, K = the drawing kit:
  K.Figure({x,y,size,pose,t,color,dir})  stick person, (x,y)=FEET, size ${vertical ? '12-18' : '10-14'} (auto-enlarged), pose stand|walk|run|climb|push|cheer|sad|think|sit, dir 1 or -1 (facing), color 'gold'|'white'|'gray'|'red'|'blue'|hex
  K.Apple({x,y,r,opacity}) K.Orange({x,y,r,opacity}) K.Ball({x,y,r,color,opacity}) K.Cube({x,y,s,color,label,opacity}) K.Book({x,y,w,h,color,opacity})   real-looking objects ((x,y)=centre, Cube/Book: bottom centre)
  K.Coin({x,y,r,label,opacity})   K.Txt({x,y,size,color,opacity},children)  glowing text that always fits    K.Line({x1,y1,x2,y2,color,w,p})
  K.appear(t,a,d) -> 0..1 smooth fade/pop-in that STARTS at second a      K.prog(t,a,b) -> 0..1 between seconds a and b      K.ease(p) K.easeOut(p) K.lerp(a,b,p)
  K.pathAt([[x,y],...],p) -> [x,y] along a polyline      K.fmt(n,'$')      K.wave(t,speed,amp)      K.COLORS {gold,white,gray,red,green,blue}   K.glow(color) -> CSS filter
Plain SVG is allowed too (<rect> <circle> <path> <polygon> <line> <text> <g transform> <defs>): houses, shops, tables, trees, arrows, number lines, graphs, molecules. Use correct real-world colours (apples red, leaves green, sky/ground muted). Text must be Azerbaijani (ə ı ö ü ğ ş ç) and short.`;

const LESSON_EXAMPLE = `export default function Scene({ t, K, beats: b }) {
  // sentences: 0 "Məhəmmədin 5 alması var."  1 "O, 3 alma yedi."  2 "İndi 2 alma qalıb."
  const eat = K.prog(t, b[1], b[1] + 1.6);          // the 3 eaten apples fly to his mouth and vanish while sentence 1 is spoken
  const mouthX = 24, mouthY = 118;
  const shown = t < b[1] ? '5' : t < b[2] ? '5 − 3' : '2';
  return (<g>
    <line x1="0" y1="150" x2="100" y2="150" stroke="#8b93a3" strokeWidth="0.6" />
    <K.Figure x={22} y={150} size={16} pose={t > b[1] && t < b[1] + 1.6 ? 'cheer' : 'stand'} t={t} />
    {[0, 1, 2, 3, 4].map((i) => {
      const a = K.appear(t, b[0] + i * 0.3, 0.4);   // apple i pops in one by one while sentence 0 is spoken (exactly 5 apples)
      const gone = i < 3 ? K.ease(eat) : 0;
      return <K.Apple key={i} x={K.lerp(46 + i * 11, mouthX, gone)} y={K.lerp(142, mouthY, gone)} r={5 * (1 - 0.85 * gone)} opacity={a * (1 - 0.3 * gone)} />;
    })}
    <K.Txt x={60} y={100} size={12} color="gold" opacity={K.appear(t, b[0] + 1, 0.4)}>{shown}</K.Txt>
  </g>);
}`;

export async function writeLessonScene(sc, { vertical, subject, grade, topic, beats, T, critique = '', prevCode = '' }) {
  const lines = sc.say.map((text, k) => `  sentence ${k} starts at ${Number(beats[k]).toFixed(2)} s: "${text}"`).join('\n');
  const orig = JSON.stringify({ type: sc.type, heading: sc.heading, shapes: sc.shapes, lines: sc.lines, bullets: sc.bullets, formula: sc.formula, items: sc.items }).slice(0, 2500);
  let problems = ''; let code = prevCode;
  for (let a = 0; a < 3; a++) {
    const r = await completeJSON(`Sən "Dərs Asandır" kanalının animasiya rejissorusan. ${subject}, ${grade}-ci sinif, mövzu: "${topic}". Aşağıdakı səhnənin müəllim izahı artıq səsləndirilib. Bu izahın HƏR cümləsinə tam uyğun hərəkətli animasiya yaz (React/JSX kodu).
Səhnənin uzunluğu ${T.toFixed(1)} s. Müəllimin cümlələri və başlama saniyələri:
${lines}
${orig !== '{}' ? `Məlumat üçün (düzgün rəqəmlər/düsturlar bunlardır, dəyişmə): ${orig}\n` : ''}
${LESSON_KIT(vertical)}
QAYDALAR (şagirdin göz yaddaşı üçün):
1. Müəllim nə deyirsə, ekranda MƏHZ O görünsün, MƏHZ o saniyədə: cümlə k başlayanda (beats[k]) onun obyektləri K.appear(t, beats[k], ...) ilə peyda olsun və hərəkət etsin. Şəkil danışıqdan nə qabağa getsin, nə geri qalsın.
2. Say dəqiq olsun: "5 alma" deyilirsə, ekranda dəqiq 5 real görünüşlü alma (qırmızı, yarpaqlı) çəkilsin; "3-ü yedi" deyilirsə, o 3 alma həqiqətən hərəkət edib yoxa çıxsın, 2 qalsın; "dükana getdi" deyilirsə, personaj dükana (binaya) doğru yeriyib getsin. Boş-boş hərəkət edən personaj yasaq.
3. Danışılan rəqəm ekranda eyni rəqəmlə yazılsın (K.Txt, qısa), hesablama addım-addım dəyişsin (5 → 5 − 3 → 2).
4. Heç vaxt boş və ya qara ekran olmasın: fon elementləri (yer, səma, otaq, masa) t=0-dan çəkilsin; hər saniyədə nəsə hərəkət etsin (obyekt gəlir, böyüyür, parlayır, yol gedir). Qeyri-real/mənasız fiqurlar çəkmə.
5. Böyük çək: əsas obyektlər kadrın çox hissəsini tutsun, kiçik küncə sıxışmasın. Sadəcə yazı yazma, ŞƏKİL və HƏRƏKƏT olsun.
6. Yalnız t, K, beats, T, W, H istifadə et; import yoxdur.
${critique ? `REVIZOR SƏHNƏNİ İZLƏDİ VƏ DEDİ (mütləq düzəlt): ${critique}\nƏvvəlki kod:\n${prevCode}\n` : ''}${problems ? `ƏVVƏLKİ KODUN XƏTALARI: ${problems}\nƏvvəlki kod:\n${code}\n` : ''}
Faylın forması (başqa mövzu, üslubu götür, məzmunu yox):
${LESSON_EXAMPLE}
JSON qaytar: {"code":"<faylın tam mətni>"}`, { maxTokens: 5000, temperature: 0.6, mock: () => ({ code: '' }) });
    code = String(r.code || '').replace(/^```[a-z]*\n?|```$/g, '').trim();
    const p = await testScene(code, { beats, T, W: vertical ? 100 : 178, H: vertical ? 178 : 100 });
    if (!p.length) return code;
    problems = p.join(' | ');
  }
  return null;
}


// A reviewer (Gemini vision) looks at frames of the rendered scene and checks them against what the teacher says.
export async function reviewScene({ sentences, frames, subject, grade }) {
  const parts = [{ text: `Sən ${subject} (${grade}-ci sinif) video dərsinin ciddi rejissor-nəzarətçisisən. Aşağıda bir səhnənin kadrları var (hər kadr müəllimin müvafiq cümləsinin başladığı andan ~1 saniyə sonradır).
${sentences.map((x, i) => `Kadr ${i + 1} - müəllim deyir: "${x}"`).join('\n')}
Yoxla (hər biri üçün sərt ol):
1. Kadrda müəllimin dediyi şey (obyektlər, personaj, rəqəm) görünür? Say dəqiqdir (5 alma deyilirsə 5 alma)? Obyektlər real tanınır (alma almaya, dükan dükana oxşayır), yoxsa mənasız dairə/xətt?
2. Boş və ya qara sahə çoxdur? Əsas obyektlər kiçikdir? Yazılar kəsilib və ya üst-üstə düşüb?
3. Rəqəm və yazı müəllimin dediyi ilə eynidir?
JSON qaytar: {"ok":true/false,"problems":"nə səhvdir, konkret: hansı kadr, nə çəkilməlidir (qısa, Azərbaycanca)"}. Hər şey yaxşıdırsa ok:true.` }];
  for (const f of frames) parts.push({ inline_data: { mime_type: 'image/jpeg', data: (await readFile(f)).toString('base64') } });
  const r = await geminiRaw({ contents: [{ role: 'user', parts }], generationConfig: { responseMimeType: 'application/json', maxOutputTokens: 700, temperature: 0.2 } });
  const text = (r.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
  const m = text.match(/\{[\s\S]*\}/);
  const j = JSON.parse(m ? m[0] : '{"ok":true}');
  return { ok: j.ok !== false, problems: String(j.problems || '') };
}

export async function reviewScenes({ items, subject, grade }) {
  if (!items.length) throw new Error('Visual review received no rendered frames.');
  const parts = [{ text: `Sən ${subject} (${grade}-ci sinif) dərs videosunun kadrlarına baxan sərt keyfiyyət nəzarətçisisən. Hər şəkil faktiki render olunmuş videodan çıxarılıb. Hər kadr üçün yalnız aydın qüsurları bildir: müəllim cümləsinə uyğun olmayan vizual, səhv rəqəm, kəsilmiş/yoxa çıxmış yazı, obyektlərin üst-üstə düşməsi, boş/qara kadr və ya oxunmayan Azərbaycan hərfi. Zövq fərqini qüsur sayma. Kadrdakı yazı ilə deyilən rəqəmləri dəqiq müqayisə et.
${items.map((item, i) => `Kadr ${i + 1} (səhnə ${item.scene + 1}, ${item.heading || 'başlıq yoxdur'}): müəllim deyir: "${item.sentence}"`).join('\n')}
JSON qaytar: {"items":[{"index":1,"ok":true|false,"problems":"konkret qüsur"}, ...]}. Hər kadr üçün bir nəticə ver; sübut yoxdursa ok:true yaz.` }];
  for (const item of items) parts.push({ inline_data: { mime_type: 'image/jpeg', data: (await readFile(item.frame)).toString('base64') } });
  const response = await geminiRaw({ contents: [{ role: 'user', parts }], generationConfig: { responseMimeType: 'application/json', maxOutputTokens: 1200, temperature: 0.1 } });
  const text = (response.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('Visual reviewer returned no valid JSON.');
  const result = JSON.parse(match[0]);
  if (!Array.isArray(result.items)) throw new Error('Visual reviewer omitted its frame results.');
  const byIndex = new Map(result.items.map((item) => [Number(item.index) - 1, item]));
  return items.map((item, index) => {
    const verdict = byIndex.get(index);
    if (!verdict || typeof verdict.ok !== 'boolean') return { ...item, ok: false, problems: 'Reviewer did not assess this frame.' };
    return { ...item, ok: verdict.ok, problems: String(verdict.problems || '') };
  });
}

export async function selectThumbnail({ paths, subject, grade, title }) {
  if (paths.length !== 3) throw new Error('Thumbnail review requires exactly three rendered candidates.');
  const parts = [{ text: `Sən YouTube thumbnail art-direktorusan. Müqayisə et bu 3 real 1280×720 namizədi: ${subject}, ${grade}-ci sinif, mövzu "${title}".
Hər birini mobil ekranda oxunaqlılıq, kontrast, kompozisiya, vizual iyerarxiya və dərs mövzusuna uyğunluğa görə 1-5 bal qiymətləndir. Mətnin kəsilməsi və ya yanlış Azərbaycan hərfi varsa, namizədi zəif qiymətləndir. Aldadıcı başlıq/qrafika seçmə.
JSON qaytar: {"scores":[{"index":0,"score":1-5,"reason":"..."},{"index":1,"score":1-5,"reason":"..."},{"index":2,"score":1-5,"reason":"..."}],"winner":0|1|2}. Hər üç variantı qiymətləndir; bərabər olduqda index 0 seç.` }];
  for (const file of paths) parts.push({ inline_data: { mime_type: 'image/jpeg', data: (await readFile(file)).toString('base64') } });
  const response = await geminiRaw({ contents: [{ role: 'user', parts }], generationConfig: { responseMimeType: 'application/json', maxOutputTokens: 500, temperature: 0.1 } });
  const text = (response.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('Thumbnail reviewer returned no valid JSON.');
  const result = JSON.parse(match[0]);
  if (!Array.isArray(result.scores) || result.scores.length !== 3 || ![0, 1, 2].includes(Number(result.winner))) throw new Error('Thumbnail reviewer did not assess all candidates.');
  return { winner: Number(result.winner), scores: result.scores };
}
