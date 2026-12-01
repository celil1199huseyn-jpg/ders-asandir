import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { readdir, mkdir, stat, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const output = path.resolve(process.env.MOTION_OUTPUT_DIR || path.join(root, 'output'));
const ffprobe = (file) => new Promise((resolve) => {
  const proc = spawn(process.env.FFPROBE_PATH || 'ffprobe', [
    '-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', file,
  ], { stdio: 'ignore' });
  proc.on('error', () => resolve(false));
  proc.on('close', (code) => resolve(code === 0));
});
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
const server = spawn(process.execPath, [path.join(root, 'node_modules/vite/bin/vite.js'), '--config', 'vite.config.ts'], {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, VITE_FINANCE_PLAN:process.env.MOTION_FINANCE_PLAN||'', VITE_LESSON_PLAN:process.env.MOTION_LESSON_PLAN||'', VITE_MOTION_STORY: process.env.MOTION_CANVAS_STORY || process.env.VITE_MOTION_STORY || 'decimal' },
});
let browser;
try {
  let ready = false;
  for (let i = 0; i < 90; i++) {
    try { const r = await fetch('http://127.0.0.1:9000'); if (r.ok) { ready = true; break; } } catch {}
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  if (!ready) throw new Error('Motion Canvas Vite server did not start');
  browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const pageErrors = [];
  page.on('pageerror', (e) => { pageErrors.push(e.message); console.error(`[motion-page] ${e.message}`); });
  page.on('console', (m) => { if (m.type() === 'error') console.error(`[motion-console] ${m.text().slice(0, 500)}`); });
  await page.goto('http://127.0.0.1:9000/', { waitUntil: 'networkidle', timeout: 120000 });
  await page.screenshot({ path: path.join(root, 'editor-start.png') });
  const width = Number(process.env.MOTION_WIDTH) || 1920;
  const height = Number(process.env.MOTION_HEIGHT) || 1080;
  const selects = page.locator('select');
  const fps = Number(process.env.MOTION_FPS) || 60;
  const fpsOption = fps >= 60 ? '1' : '0';
  await selects.nth(0).selectOption(fpsOption);
  await selects.nth(2).selectOption(fpsOption); // native sampling; no frame interpolation
  await selects.nth(5).selectOption('1'); // Motion Canvas FFmpeg video exporter
  const dimensions = page.locator('input[type="number"]');
  await dimensions.nth(2).fill(String(width));
  await dimensions.nth(3).fill(String(height));
  await page.waitForTimeout(1500);
  console.log(`Motion Canvas configured: ${width}x${height} at native ${fps} FPS`);
  // The Motion Canvas UI exposes this as a button inside a shadow component;
  // getByText() cannot traverse that component, but its accessible role can.
  const render = page.getByRole('button', { name: 'RENDER' }).first();
  await render.waitFor({ state: 'visible', timeout: 60000 });
  if (pageErrors.length) throw new Error(`Motion Canvas scene failed before render: ${pageErrors.join('; ')}`);
  await render.click();
  const deadline = Date.now() + Number(process.env.MOTION_RENDER_TIMEOUT_MS||420000);
  let nextReport = Date.now() + 30000;
  let mp4;
  let lastSize = 0;
  let stableSamples = 0;
  while (Date.now() < deadline) {
    if (pageErrors.length) throw new Error(`Motion Canvas runtime failed: ${pageErrors.join('; ')}`);
    const files = await readdir(output, { recursive: true });
    const relative = files.find((file) => String(file).toLowerCase().endsWith('.mp4'));
    if (relative) {
      const candidate = path.join(output, relative);
      const currentSize = (await stat(candidate)).size;
      if (currentSize > 100000) {
        stableSamples = currentSize === lastSize ? stableSamples + 1 : 0;
        lastSize = currentSize;
        if (stableSamples >= 2 && await ffprobe(candidate)) { mp4 = candidate; break; }
      }
    }
    if (Date.now() >= nextReport) {
      const body = await page.locator('body').innerText().catch(() => '');
      const state = body.split('\n').filter((line) => /render|export|progress|error|cancel|%/i.test(line)).slice(-8).join(' | ');
      console.log(`[motion-progress] ${state || 'export active; waiting for video file'}`);
      nextReport = Date.now() + 30000;
    }
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }
  if (!mp4) throw new Error('Motion Canvas exporter did not produce an MP4 within 7 minutes');
  console.log(`MOTION_CANVAS_OUTPUT=${mp4}`);
} finally {
  await browser?.close().catch(() => {});
  server.kill('SIGTERM');
}
