// Tiny promise wrappers around the bundled ffmpeg/ffprobe binaries.
// ffmpeg-static's build ships libass + freetype, so subtitle burning
// works without any apt-get step in CI.
import { spawn } from 'child_process';
import { existsSync } from 'node:fs';
import ffmpegStatic from 'ffmpeg-static';
import ffprobeStatic from 'ffprobe-static';

// Prefer explicit paths, then bundled binaries, then an existing system install.
const systemFirst = process.platform === 'win32';
export const FFMPEG = process.env.FFMPEG_PATH || (systemFirst ? 'ffmpeg.exe' : (ffmpegStatic && existsSync(ffmpegStatic) ? ffmpegStatic : 'ffmpeg'));
export const FFPROBE = process.env.FFPROBE_PATH || (systemFirst ? 'ffprobe.exe' : (ffprobeStatic.path && existsSync(ffprobeStatic.path) ? ffprobeStatic.path : 'ffprobe'));

function run(bin, args, { quiet = true } = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(bin, args);
    let stdout = '';
    let stderr = '';
    p.stdout.on('data', (d) => { stdout += d; });
    p.stderr.on('data', (d) => { stderr += d; if (!quiet) process.stderr.write(d); });
    p.on('error', reject);
    p.on('close', (code) => code === 0
      ? resolve(stdout)
      : reject(new Error(`${bin.split('/').pop()} exited ${code}: ${stderr.slice(-1500)}`)));
  });
}

export const ffmpeg = (args) => run(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', ...args]);

export async function probeDuration(file) {
  const out = await run(FFPROBE, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]);
  const d = Number(out.trim());
  if (!Number.isFinite(d) || d <= 0) throw new Error(`could not read duration of ${file}`);
  return d;
}

export async function probeMedia(file) {
  const out = await run(FFPROBE, ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file]);
  try { return JSON.parse(out); } catch { throw new Error('ffprobe returned invalid media metadata.'); }
}
