// Finance Secrets Short: original stickman animation with natural American-English narration.
//   node pipeline/finance.js            (env: FIN_TOPIC, VIDEO_BRIEF, FEEDBACK, PARENT_JOB)
// Writes out/lessons/<stamp>-fin-short.mp4 (+ .json, -thumb-A.jpg) - the bot picks it up like a lesson.
import 'dotenv/config';
import { mkdtemp, writeFile, mkdir, copyFile, readFile, readdir, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { completeJSON } from './lib/llm.js';
import { ffmpeg, probeDuration, probeMedia } from './lib/ffmpeg.js';
import { geminiRaw } from './lib/gemini.js';
import { musicFor } from './lib/music.js';
import { teacherVoice } from './lib/teacherVoice.js';
import { synthesize } from './lib/tts.js';
import { authorStory, writeSceneCode, installScenes } from './gen-scenes.js';

const REMOTION_DIR = path.resolve(process.env.REMOTION_DIR || path.join('..', '..', 'remotion-video'));
const OUT_DIR = path.resolve(process.env.LESSON_OUT_DIR || path.join('out', 'lessons'));
const HISTORY = path.resolve(process.env.FIN_HISTORY || path.join('data', 'finance-history.json'));

async function financeVoice(texts, work) {
  try { return await teacherVoice(texts, work, 'finance-voice'); }
  catch (error) {
    const voice = process.env.FIN_EDGE_VOICE || 'en-US-AndrewMultilingualNeural';
    console.warn(`   [voice] Gemini finance voice unavailable (${String(error.message).slice(0, 120)}) - using Edge (${voice})`);
    const wavs = [];
    for (const [i, text] of texts.entries()) {
      const mp3 = path.join(work, `finance-voice-edge-${i}.mp3`);
      await synthesize(text, mp3, { voice, rate: '-5%' });
      const wav = path.join(work, `finance-voice-edge-${i}.wav`);
      await ffmpeg(['-i', mp3, '-ar', '24000', '-ac', '1', wav]);
      wavs.push(wav);
    }
    return { wavs, model: `Edge (${voice})` };
  }
}

// The model does NOT draw: it picks ready-made RECIPES (clear, big, proven layouts) and fills in the words and numbers.
const STYLE = `STYLE: wordless visual storytelling, ONE recurring gold stick-figure protagonist, natural American-English narration.
The story must be fully understandable with sound off to a viewer who cannot read. Do not put ANY words, letters, numbers, captions, subtitles, headings, labels, symbols that require reading, or UI on screen. Do not depend on color alone: make each cause and result explicit through recognizable objects, acting, gaze, gesture, physical consequences, and continuity between scenes.
Use unmistakable real-life objects and clear cause-and-effect. The viewer must understand what happened, what choice the character made, and what changed by watching the animation alone. Each scene continues the same character and story; no disconnected chart montage.`;

const CFPB_SOURCE = 'https://www.consumerfinance.gov/an-essential-guide-to-building-an-emergency-fund/';
const OFFLINE_FINANCE = (topic) => ({
  topic,
  seoTitle: 'One Surprise Bill Can Change Everything #shorts',
  description: `A small emergency cushion can help a surprise expense stay a one-time problem. Based on CFPB consumer guidance; general education, not personal financial advice. ${CFPB_SOURCE}\n#personalfinance #saving #shorts`,
  tags: ['emergency fund', 'personal finance', 'saving', 'money habits', 'financial education', 'shorts'],
  sources: [CFPB_SOURCE],
  scenes: [
    { seconds: 4, narration: 'Payday arrives. Bills leave the wallet empty.', picture: 'The hero receives pay, pays rent and buys groceries; coins drain away. A car tire bursts. The hero checks an empty wallet and slumps beside the stranded car.' },
    { seconds: 4, narration: 'Borrowing fixes the tire, then weighs the hero down.', picture: 'A lender hands the hero a blank unmarked card. A mechanic fixes the same car. A heavy chain appears from the card and pulls coins from the hero while their shoulders sag.' },
    { seconds: 4, narration: 'Small savings grow, one payday coin at a time.', picture: 'On repeated paydays, the hero places a coin in a transparent bank. Sun and moon cycles; the visible reserve grows. The hero shields it from tempting purchases and stands taller.' },
    { seconds: 4, narration: 'Next tire blows; savings pay. The hero rebuilds.', picture: 'Repeat the same flat-tire framing. The hero opens the glass bank, pays the mechanic with some coins, and the tire is repaired. No lender or chain appears. The hero drives away, then places the next payday coin back into the bank.' }
  ]
});

const OFFLINE_SCENE_CODES = [
`export default function Scene({ t, K }) {
 const p = K.ease(Math.min(1, t / 4.2)); const coins = Math.max(0, 4-Math.floor(t*1.1));
 return <g>
  <rect y="42" width="100" height="136" fill="#10151a"/><circle cx="78" cy="55" r="12" fill="#e5b96c" opacity=".45"/><path d="M0 150 H100" stroke="#667078" strokeWidth="1"/>
  <rect x="7" y="91" width="18" height="50" rx="2" fill="#25262a" stroke="#9b8a6b"/><path d="M10 99 H22 M10 108 H22 M10 117 H22" stroke="#cfb983" strokeWidth="1"/>
  <g opacity={Math.max(0,1-t*.27)}>{Array.from({length:4},(_,i)=><circle key={i} cx={35+i*5} cy={138-i*3} r="2.6" fill="#ffc83d" />)}</g>
  <path d="M73 139 H96 L93 126 H78 Z" fill="#263b4c" stroke="#8caabd" strokeWidth="1"/><circle cx="79" cy="140" r="3" fill="#111" stroke="#aeb8bf"/><circle cx="92" cy="140" r="3" fill="#111" stroke="#aeb8bf"/>
  <circle cx="92" cy="139" r={2+Math.max(0,t-3)*2} fill="none" stroke="#ff5968" strokeWidth="1" opacity={Math.min(.9,Math.max(0,t-3)*.7)}/>
  <K.Figure x={35+p*3} y={150} size={18} pose={t<1?'cheer':t<3?'stand':'sad'} t={t} color="#ffc83d"/>
  {coins>0&&<g transform="translate(38 119)"><rect x="-5" y="-7" width="10" height="15" rx="2" fill="#121419" stroke="#e5c26c"/><circle cx="0" cy={3-coins*2} r="1.2" fill="#ffc83d"/></g>}
 </g>;
}`,
`export default function Scene({ t, K }) {
 const drop=K.ease(Math.min(1,t/2));
 return <g><rect y="45" width="100" height="133" fill="#100e13"/><path d="M0 150 H100" stroke="#635963" strokeWidth="1"/>
  <path d="M68 139 H97 L94 124 H75 Z" fill="#25272c" stroke="#89949d" strokeWidth="1"/><circle cx="75" cy="140" r="3.4" fill="#090a0c" stroke="#b4bec4"/><circle cx="92" cy="140" r="3.4" fill="#090a0c" stroke="#b4bec4"/><path d="M89 136 l5 7 M94 136 l-5 7" stroke="#f45b68" strokeWidth="1.2"/>
  <g transform={"translate("+(22+drop*27)+" "+(68+Math.sin(t*3)*2)+")"}><rect x="-6" y="-8" width="12" height="16" rx="2" fill="#152438" stroke="#7fcaff" strokeWidth="1.3"/><rect x="-3" y="-4" width="6" height="3" fill="#55baff"/></g>
  <K.Figure x={22+drop*18} y={150} size={18} pose={t<1.5?'run':'sad'} t={t} color="#ffc83d"/>
  <path d={"M"+(38+drop*16)+" 128 Q"+(44+drop*15)+" 119 "+(51+drop*15)+" 126 T"+(67+drop*14)+" 127"} fill="none" stroke="#ff5d6c" strokeWidth="1.3"/>
  {Array.from({length:7},(_,i)=><ellipse key={i} cx={50+i*3.1} cy={126+Math.sin(t*5+i)*.8} rx="1.8" ry="1" transform={"rotate(-20 "+(50+i*3.1)+" "+(126+Math.sin(t*5+i)*.8)+")"} fill="none" stroke="#ff6473" strokeWidth=".7"/>)}
  <g opacity={Math.min(.95,t/2)}>{Array.from({length:4},(_,i)=><circle key={i} cx={82+i*2} cy={100+i*5} r="1.7" fill="#ffc83d"/>)}</g>
 </g>;
}`,
`export default function Scene({ t, K }) {
 const saved=Math.min(14,Math.floor(t*2.1)); const shift=Math.floor(t/2);
 return <g><defs><radialGradient id="safe"><stop stopColor="#14352a"/><stop offset="1" stopColor="#070b10"/></radialGradient></defs><rect y="38" width="100" height="140" fill="url(#safe)"/>
  <path d="M0 150 H100" stroke="#6b857e" strokeWidth="1"/><circle cx={80} cy="55" r="10" fill="#ffd77d" opacity={.35+.2*Math.sin(t*2)}/>
  <path d="M80 42 V36 M69 47 L65 43 M91 47 L95 43 M69 62 L65 66 M91 62 L95 66" stroke="#ffe0a0" strokeWidth="1" opacity=".6"/>
  <rect x="55" y="96" width="31" height="44" rx="7" fill="#b9d6dd" fillOpacity=".1" stroke="#aeeaff" strokeWidth="1.3" style={{filter:K.glow('#67dcff')}}/><rect x="60" y="90" width="21" height="8" rx="2" fill="#aeeaff" fillOpacity=".3" stroke="#aeeaff" strokeWidth="1"/>
  {Array.from({length:saved},(_,i)=><circle key={i} cx={61+(i%5)*5.5} cy={134-Math.floor(i/5)*5} r="1.9" fill="#ffc83d" style={{filter:K.glow('#ffc83d')}}/>)}
  <g transform={"translate("+(12+shift%2*74)+" 150)"}><path d="M0 -4 Q-5 -11 0 -17 M0 -11 L-4 -17 M0 -9 L4 -15" fill="none" stroke="#9fe4b5" strokeWidth="1.2"/></g>
  <K.Figure x={30+4*Math.sin(t*.6)} y={150} size={18} pose={t<2?'walk':t<5?'think':'cheer'} t={t} color="#ffc83d"/>
  <g transform={"translate("+(45+(t%1)*12)+" "+(130-K.ease((t%1))*26)+")"}><circle r="2.2" fill="#ffc83d" style={{filter:K.glow('#ffc83d')}}/></g>
  <path d="M15 75 Q22 70 29 75 M71 78 Q78 72 85 78" fill="none" stroke="#d1fff0" strokeWidth=".6" opacity={.3+.3*Math.sin(t*2)}/>
 </g>;
}`,
`export default function Scene({ t, K }) {
 const moved=K.ease(Math.min(1,t/2));
 return <g><rect y="38" width="100" height="140" fill="#11151b"/><path d="M0 150 H100" stroke="#7c858d" strokeWidth="1"/>
  <rect x="11" y="90" width="22" height="50" rx="2" fill="#26343e" stroke="#a8bdc8"/><path d="M17 103 H27 M17 111 H27" stroke="#a8bdc8" strokeWidth="1"/><path d="M20 95 L16 103 H22 L18 111" fill="none" stroke="#f2c96d" strokeWidth="1.4"/>
  <path d="M64 139 H94 L91 124 H70 Z" fill="#263b4c" stroke="#9db6c5" strokeWidth="1"/><circle cx="71" cy="140" r="3.5" fill="#090a0c" stroke="#bbc5cb"/><circle cx="89" cy="140" r="3.5" fill="#090a0c" stroke="#bbc5cb"/>
  <g opacity={Math.max(0,1-moved)}>{Array.from({length:6},(_,i)=><circle key={i} cx={48+i*3} cy={132+Math.sin(t*8+i)*4} r="1.7" fill="#ffc83d"/>)}</g>
  <g opacity={moved}><path d="M62 132 Q67 124 72 132" fill="none" stroke="#6ef0b1" strokeWidth="1.6"/><circle cx="68" cy="127" r="1.5" fill="#ffc83d"/></g>
  <K.Figure x={35+Math.sin(t*2)*1.2} y={150} size={18} pose={t<2?'think':'cheer'} t={t} color="#ffc83d"/>
  <g transform={"translate("+(48+moved*9)+" "+(111-moved*9)+")"}><rect x="-5" y="-7" width="10" height="14" rx="2" fill="#152438" stroke="#8bd7ff" strokeWidth="1"/><path d="M-3 -2 H3" stroke="#8bd7ff" strokeWidth=".6"/></g>
  <path d="M72 121 Q84 111 91 122" fill="none" stroke="#8edaff" strokeWidth=".7" opacity={.7}/>
 </g>;
}`,
`export default function Scene({ t, K }) {
 const step=Math.min(1,t/1.5), refill=Math.min(1,t/4); const coins=4+Math.floor(t*1.3);
 return <g><defs><radialGradient id="dawn2"><stop stopColor="#153328"/><stop offset="1" stopColor="#091017"/></radialGradient></defs><rect y="35" width="100" height="143" fill="url(#dawn2)"/><path d="M0 150 H100" stroke="#8da79b" strokeWidth="1"/>
  <circle cx="79" cy="54" r="11" fill="#f4ce78" opacity=".62"/><path d="M12 134 Q12 101 32 101 Q51 101 51 134" fill="#17222b" stroke="#667680" strokeWidth="1"/><rect x="18" y="117" width="27" height="25" rx="3" fill="#17222b" stroke="#667680"/>
  <g transform={"translate("+(24+step*13)+" "+(150-step)+")"}><path d="M0 -8 V-17 M0 -14 L-5 -20 M0 -14 L5 -20 M0 -5 L-5 0 M0 -5 L5 0" stroke="#f4c96c" strokeWidth="2" strokeLinecap="round"/><circle cy="-21" r="3.2" fill="#ffc83d"/><path d="M-5 -20 L0 -16 L5 -20" fill="none" stroke="#ffc83d" strokeWidth="2"/></g>
  <g transform="translate(64 117)"><rect x="-10" y="-23" width="20" height="36" rx="5" fill="#b9d6dd" fillOpacity=".12" stroke="#aeeaff" strokeWidth="1.3" style={{filter:K.glow('#67dcff')}}/><rect x="-7" y="-28" width="14" height="6" rx="1.5" fill="#aeeaff" fillOpacity=".28" stroke="#aeeaff" strokeWidth="1"/>{Array.from({length:coins},(_,i)=><circle key={i} cx={-6+(i%4)*4} cy={9-Math.floor(i/4)*4} r="1.6" fill="#ffc83d" style={{filter:K.glow('#ffc83d')}}/>)}</g>
  <K.Figure x={31} y={150} size={18} pose={t<2?'walk':'cheer'} t={t} color="#ffc83d"/>
  <path d="M82 144 q5 -10 10 0" fill="none" stroke="#8be7ad" strokeWidth="1.2" opacity={refill}/>
 </g>;
}`
];

const run = (cmd, args, opts = {}) => new Promise((resolve, reject) => {
  const p = spawn(cmd, args, { stdio: 'inherit', shell: process.platform === 'win32', ...opts });
  p.on('error', reject); p.on('close', (c) => (c === 0 ? resolve() : reject(new Error(`${cmd} exited ${c}`))));
});
const readJson = async (f, d) => { try { return JSON.parse(await readFile(f, 'utf8')); } catch { return d; } };

async function main() {
  const history = await readJson(HISTORY, []);
  let topic = (process.env.FIN_TOPIC || '').trim();
  if (!topic) {
    const pick = process.env.FIN_OFFLINE === '1' ? { topic: 'How an emergency fund can soften a surprise bill' } : await completeJSON(`You run "Finance Secrets", an English YouTube Shorts channel about money mindset, saving, investing, side hustles and wealth habits (US/UK audience).
Pick ONE fresh, high-retention Short topic: a single money IDEA that can be shown as one visual metaphor with a stick figure (e.g. 'Why a $5 coffee costs you $50,000', 'The 24-hour rule before buying', 'Pay yourself first'). NOT a list ('5 ideas', 'top 10'), NO years, no news, no celebrities, no sports.
Already made (do not repeat or rephrase): ${history.slice(-60).map((h) => h.topic).join(' | ') || 'none'}
${process.env.VIDEO_BRIEF ? `Owner's notes: ${process.env.VIDEO_BRIEF}` : ''}
Return JSON: {"topic":"..."}`, { maxTokens: 300, temperature: 0.9, mock: () => ({ topic: 'One bad day is not a bad life' }) });
    topic = pick.topic || 'Small steps build wealth';
  }
  console.log(`[1/5] topic: ${topic}`);
  // research the story with Google Search, so the facts and numbers are real
  let research = '';
  if (process.env.FIN_OFFLINE === '1') {
    research = 'CFPB consumer guidance: emergency savings can help avoid relying on credit or loans for unexpected expenses; interest and fees can increase the cost. Source: ' + CFPB_SOURCE;
  } else try {
    const r = await geminiRaw({ contents: [{ role: 'user', parts: [{ text: `Research for a 30-second motivational money YouTube Short about: "${topic}".
Find 3-5 striking, TRUE facts, numbers or a short real story (with the year/source) that make the point hit hard. Plain text, max 120 words.` }] }],
      tools: [{ google_search: {} }], generationConfig: { maxOutputTokens: 600, temperature: 0.4 } });
    research = (r.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('').trim().slice(0, 1500);
  } catch (e) { console.warn(`   [research] skipped: ${e.message.slice(0, 120)}`); }
  if (research) console.log(`   -> research: ${research.slice(0, 200).replace(/\s+/g, ' ')}...`);

  console.log('[2/5] designing a unique animation for every scene (free-form)...');
  let free = null;
  if (process.env.FIN_OFFLINE === '1') {
    const story = OFFLINE_FINANCE(topic);
    free = { story, codes: OFFLINE_SCENE_CODES };
    console.log(`   -> ${story.scenes.length} original authored stickman scenes; AI provider usage disabled for this run`);
  } else if (process.env.FIN_TEMPLATES !== '1') {
    try {
      const story = await authorStory({ topic, research, brief: process.env.VIDEO_BRIEF, feedback: process.env.FEEDBACK });
      const sc = (story.scenes || []).filter((x) => x && x.picture && typeof x.narration === 'string');
      if (sc.length >= 3 && sc.length <= 6) {
        story.topic = topic; story.scenes = sc;
        const codes = [];
        for (let i = 0; i < sc.length; i++) {
          sc[i].seconds = Math.min(10, Math.max(4, Number(sc[i].seconds) || 6));
          let code = await writeSceneCode(sc[i], story, i);
          if (!code) { console.warn(`   scene ${i + 1}: generated scene failed checks; using its authored wordless scene partner`); code = OFFLINE_SCENE_CODES[i % OFFLINE_SCENE_CODES.length]; }
          codes.push(code); console.log(`   scene ${i + 1}/${sc.length}: wordless visual scene ready`);
        }
        free = { story, codes };
      } else console.warn(`   [free-form] storyboard had ${sc.length} usable scenes, using wordless story`);
    } catch (e) { console.warn(`   [free-form] failed (${String(e.message).slice(0, 160)}), using wordless story`); }
  }

  // Wordless story fallback is mandatory: never silently fall back to a text-led recipe montage.
  if (!free) {
    const story = OFFLINE_FINANCE(topic);
    free = { story, codes: OFFLINE_SCENE_CODES };
    console.warn('   [wordless-story] using the authored cause-and-effect sequence');
  }

  console.log('[2/5] using the authored wordless visual story...');
  const v = free.story;
  const scenes = v.scenes;

  const narrationLines = scenes.map((scene) => scene.narration?.trim() || '');

  const work = await mkdtemp(path.join(tmpdir(), 'fin-'));
  try {
    // Silent preview is the default; speech/music need explicit opt-in.
    let total = scenes.reduce((a, sc) => a + sc.seconds, 0);
    const silentPreview = process.env.FIN_SILENT !== '0';
    let voicePack = { wavs: [], model: 'silent preview (no speech)' };
    let music = null;
    if (silentPreview) {
      console.log('[3/5] silent preview: speech and music disabled');
    } else {
      voicePack = await financeVoice(narrationLines, work);
      const voiceLengths = await Promise.all(voicePack.wavs.map((p) => probeDuration(p)));
      for (let i = 0; i < scenes.length; i++) if (voiceLengths[i] > scenes[i].seconds - 0.25) scenes[i].seconds = Number((voiceLengths[i] + 0.55).toFixed(2));
      total = scenes.reduce((a, sc) => a + sc.seconds, 0);
      if (total > 58) throw new Error(`Narration exceeds the Short duration limit (${total.toFixed(1)} seconds)`);
      if (process.env.FIN_MUSIC === '1') music = await musicFor(total, work, 'finance-music');
    }
    console.log(`   -> ${voicePack.model}${music ? ` + ${music.source}` : ''}, ${total.toFixed(1)} s`);
    const motionCanvasPreview = silentPreview && process.env.FIN_ENGINE === 'motion-canvas';
    console.log(motionCanvasPreview ? '[4/5] Motion Canvas cinematic native-frame render (60 fps)...' : '[4/5] animating (Remotion)...');
    const props = path.join(work, 'fin-props.json');
    const silent = path.join(work, 'fin-silent.mp4');
    let comp = 'LessonShort';
    if (motionCanvasPreview) {
      await run(process.execPath, ['motion/render-headless.js'], {
        cwd: REMOTION_DIR,
        env: { ...process.env, MOTION_CANVAS_STORY: 'finance', MOTION_WIDTH: '1080', MOTION_HEIGHT: '1920' },
      });
      const motionFiles = await readdir(path.join(REMOTION_DIR, 'motion', 'output'), { recursive: true });
      const motionMp4 = motionFiles.map((f) => path.join(REMOTION_DIR, 'motion', 'output', f)).find((f) => f.toLowerCase().endsWith('.mp4'));
      if (!motionMp4) throw new Error('Motion Canvas did not export a Finance MP4');
      await copyFile(motionMp4, silent);
    } else if (free) {
      await installScenes(REMOTION_DIR, free.codes); comp = 'GenShort';
      await writeFile(props, JSON.stringify({ items: scenes.map((x, i) => ({ seconds: x.seconds, index: i })) }));
    } else await writeFile(props, JSON.stringify({ subject: 'Finance', grade: 0, title: topic, scenes }));
    const q = (x) => (process.platform === 'win32' ? `"${x}"` : x);
    if (!motionCanvasPreview) {
      await run('npx', ['remotion', 'render', 'src/index.jsx', comp, q(silent), `--props=${q(props)}`,
        `--concurrency=${process.env.REMOTION_CONCURRENCY || 2}`, '--log=error'], { cwd: REMOTION_DIR });
    } else {
      console.log('   -> Motion Canvas video is the visual master; Remotion still renders the designed thumbnail variants.');
    }
    const final = path.join(work, 'fin-final.mp4');
    const audioInputs = voicePack.wavs.flatMap((audio) => ['-i', audio]);
    if (music) audioInputs.push('-i', music.path);
    if (!audioInputs.length) {
      await ffmpeg(['-i', silent, '-c:v', 'copy', '-an', '-movflags', '+faststart', final]);
    } else {
      const audioFilters = voicePack.wavs.map((_, i) => {
        const delay = Math.round((scenes.slice(0, i).reduce((n, scene) => n + scene.seconds, 0) + 0.18) * 1000);
        return `[${i + 1}:a]adelay=${delay}|${delay},volume=1[voice${i}]`;
      });
      if (music) audioFilters.push(`[${voicePack.wavs.length + 1}:a]volume=0.12[bed]`);
      const beds = music ? '[bed]' : '';
      audioFilters.push(`${voicePack.wavs.map((_, i) => `[voice${i}]`).join('')}${beds}amix=inputs=${voicePack.wavs.length + Number(!!music)}:duration=longest:normalize=0:dropout_transition=0,alimiter=limit=0.95,atrim=0:${total}[aout]`);
      await ffmpeg(['-i', silent, ...audioInputs, '-filter_complex', audioFilters.join(';'), '-map', '0:v', '-map', '[aout]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-t', String(total), '-movflags', '+faststart', final]);
    }
    const media = await probeMedia(final);
    const video = media.streams?.find((stream) => stream.codec_type === 'video');
    const audio = media.streams?.find((stream) => stream.codec_type === 'audio');
    if (!String(media.format?.format_name || '').split(',').includes('mp4') || video?.width !== 1080 || video?.height !== 1920 || (!silentPreview && !audio)) throw new Error('Finance quality gate failed: MP4, 1080x1920 video, and audio are all required.');
    const [fpsN, fpsD] = String(video.avg_frame_rate || video.r_frame_rate || '0/1').split('/').map(Number);
    if (!fpsD || Math.abs(fpsN / fpsD - 60) > 0.01) throw new Error(`Finance quality gate failed: expected 60 fps, got ${fpsN}/${fpsD}.`);
    const renderedDuration = Number(video.duration || media.format.duration);
    if (process.env.FIN_OFFLINE === '1' && (renderedDuration < 15 || renderedDuration > 20)) throw new Error(`Finance test gate failed: expected a 15-20 second test, got ${renderedDuration.toFixed(2)} seconds.`);
    await ffmpeg(['-i', final, '-f', 'null', '-']);
    console.log(`   [quality] MP4 decode OK · 1080x1920 · 60 fps · ${renderedDuration.toFixed(1)} s · ${audio ? 'audio stream present' : 'silent, no audio stream'}`);

    console.log('[5/5] saving...');
    await mkdir(OUT_DIR, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const base = path.join(OUT_DIR, `${stamp}-fin-short`);
    await copyFile(final, `${base}.mp4`);
    const qq = (x) => (process.platform === 'win32' ? `"${x}"` : x);
    const thumbnailCandidates = [];
    for (let variant = 0; variant < 3; variant++) {
      const props = path.join(work, `finance-thumb-${variant}.json`);
      const png = path.join(work, `finance-thumb-${variant}.png`);
      const jpg = `${base}-thumb-candidate-${String.fromCharCode(65 + variant)}.jpg`;
      await writeFile(props, JSON.stringify({ variant, title: topic }));
      await run('npx', ['remotion', 'still', 'src/index.jsx', 'FinanceThumbnail', qq(png), `--props=${qq(props)}`, '--log=error'], { cwd: REMOTION_DIR });
      await ffmpeg(['-i', png, '-q:v', '2', jpg]);
      thumbnailCandidates.push(jpg);
    }
    await copyFile(thumbnailCandidates[0], `${base}-thumb-A.jpg`);
    const seo = { title: (v.seoTitle || topic).slice(0, 95), description: v.description || '', tags: Array.isArray(v.tags) ? v.tags.slice(0, 15) : [], hashtags: [], commentCta: '' };
    await writeFile(`${base}.json`, JSON.stringify({ topicInfo: { kind: 'finance', topic, voice: voicePack.model, parent: process.env.PARENT_JOB || null }, sources: v.sources || (research ? [CFPB_SOURCE] : []), seo,
      thumbnailReview: { status: 'manual visual review required before selection', candidates: thumbnailCandidates.map((file) => path.basename(file)), selected: path.basename(thumbnailCandidates[0]) },
      script: { scenes, narration: silentPreview ? [] : narrationLines } }, null, 2));
    history.push({ topic, at: new Date().toISOString() });
    await mkdir(path.dirname(HISTORY), { recursive: true });
    await writeFile(HISTORY, JSON.stringify(history.slice(-300), null, 1));
    console.log(`   -> short saved to ${path.relative(process.cwd(), base).replaceAll('\\', '/')}.mp4`);
  } finally {
    await rm(work, { recursive: true, force: true }).catch(() => {});
  }
}

main().catch((e) => { console.error(`[pipeline] FAILED: ${e.message}`); process.exit(1); });
