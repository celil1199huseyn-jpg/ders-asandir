import { mkdir, readdir, copyFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ffmpeg, probeMedia } from './lib/ffmpeg.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.resolve(process.env.LESSON_OUT_DIR || 'out/lessons');
const status = (percent, label) => console.log(`\n${percent}% tamamland\u0131 \u00b7 ${100 - percent}% qal\u0131b \u00b7 ${label}`);
const run = (command, args, opts = {}) => new Promise((resolve, reject) => {
  const proc = spawn(command, args, { cwd: root, stdio: 'inherit', ...opts });
  proc.on('error', reject);
  proc.on('close', (code) => code === 0 ? resolve() : reject(new Error(`${command} exited with ${code}`)));
});
async function findVideo(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const file = path.join(entry.parentPath || dir, entry.name);
    if (entry.isDirectory()) { const found = await findVideo(file); if (found) return found; }
    else if (/\.mp4$/i.test(entry.name)) return file;
  }
  return null;
}

async function renderLessonDemo() {
  await mkdir(out, { recursive: true });
  status(8, 'Manim Community Edition render started');
  const manimDir = path.join(out, 'manim-decimal');
  await run(process.env.PYTHON || 'python', ['-m', 'manim', '-qm', '-r', '1920,1080', '--fps', '60', '--disable_caching', '--media_dir', manimDir,
    'manim/decimal_story.py', 'DecimalStory']);
  const manim = await findVideo(manimDir);
  if (!manim) throw new Error('Manim did not produce the decimal visualization MP4');
  status(34, 'Manim MP4 rendered and located');

  status(40, 'Motion Canvas render started: coordinated character, object and camera animation');
  await run(process.execPath, ['motion/render-headless.js']);
  const motion = await findVideo(path.join(root, 'motion', 'output'));
  if (!motion) throw new Error('Motion Canvas did not export an MP4');
  status(70, 'Motion Canvas native 60 FPS MP4 rendered');

  status(74, 'Remotion compositing started: integrating Manim into Motion Canvas scene');
  const final = path.join(out, 'ders-asandir-decimal-wordless-test.mp4');
  // Manim's black backdrop is removed; its ten-unit grouping visual is composited into the live MC scene.
  await ffmpeg(['-i', motion, '-i', manim, '-filter_complex',
    '[1:v]scale=760:-1,colorkey=0x060A11:0.12:0.10,format=rgba,colorchannelmixer=aa=0.94[manim];' +
    '[0:v][manim]overlay=x=(W-w)/2:y=(H-h)/2:enable=\'between(t,5,11)\'[v]',
    '-map', '[v]', '-an', '-t', '19', '-r', '60', '-fps_mode', 'passthrough', '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', final]);
  const media = await probeMedia(final);
  const video = media.streams?.find((s) => s.codec_type === 'video');
  const audio = media.streams?.some((s) => s.codec_type === 'audio') || false;
  const duration = Number(video?.duration || media.format?.duration || 0);
  const [fpsN, fpsD] = String(video?.avg_frame_rate || '0/1').split('/').map(Number);
  if (!video || audio || video.width !== 1920 || video.height !== 1080 || Math.abs(fpsN / fpsD - 60) > 0.01 || duration < 15 || duration > 20) {
    throw new Error(`Lesson engine demo failed video gate: ${video?.width}x${video?.height} @ ${fpsN}/${fpsD}, ${duration.toFixed(2)} seconds, audio=${audio}`);
  }
  status(91, 'MP4 dimensions, 60 FPS, duration gates passed; silent output verified');
  await ffmpeg(['-i', final, '-f', 'null', '-']);
  const thumb = path.join(out, 'ders-asandir-decimal-wordless-test-thumbnail.jpg');
  await ffmpeg(['-ss', '8', '-i', final, '-frames:v', '1', '-q:v', '2', thumb]);
  status(100, 'Manim + Motion Canvas MP4 and thumbnail ready; FFmpeg decode passed');
  console.log(`LESSON_TEST_MP4=${final}`);
  console.log(`LESSON_TEST_THUMBNAIL=${thumb}`);
}

renderLessonDemo().catch((error) => { console.error(`[engine-test] FAILED: ${error.message}`); process.exit(1); });
