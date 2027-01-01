// Saves the animation as video: output/code-heart-bloom.mp4 (needs Google Chrome and ffmpeg)
// Options: --blur=4 (motion blur quality)  --workers=1 (browsers at once)  --step=1 (5 = quick draft)
import { createServer } from 'vite';
import { chromium } from 'playwright-core';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { DURATION } from '../src/timeline.js';
const opt = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')));
const blur = +(opt.blur ?? 4), workers = +(opt.workers ?? 1), step = +(opt.step ?? 1), FPS = 30, total = DURATION * FPS;
const dir = step > 1 ? 'output/draft' : 'output/frames'; fs.mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 5310 }, logLevel: 'error' }); await server.listen();
const url = server.resolvedUrls.local[0] + '?export';
const todo = []; for (let f = 0; f < total; f += step) { const file = `${dir}/${String(f / step).padStart(4, '0')}.jpg`; if (!fs.existsSync(file)) todo.push([f, file]); } // continues after a stop
let done = 0; const t0 = Date.now();
await Promise.all([...Array(workers)].map(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage(); page.on('pageerror', (e) => console.error(e.message));
  await page.goto(url); await page.waitForSelector('[data-ready]', { timeout: 120000 });
  for (let job; (job = todo.shift());) {
    const data = await page.evaluate(([t, b]) => { window.drawFrame(t, b); return document.querySelector('canvas').toDataURL('image/jpeg', .97); }, [job[0] / FPS, blur]);
    fs.writeFileSync(job[1] + '.part', Buffer.from(data.split(',')[1], 'base64')); fs.renameSync(job[1] + '.part', job[1]);
    if (++done % 15 === 0) console.log(`${done} frames, ${todo.length} left, ${Math.round((Date.now() - t0) / 1000)} s`);
  }
  await browser.close();
}));
await server.close();
const out = step > 1 ? 'output/draft.mp4' : 'output/code-heart-bloom.mp4';
spawnSync('ffmpeg', ['-y', '-v', 'error', '-framerate', String(FPS / step), '-i', `${dir}/%04d.jpg`, '-i', 'public/sound.wav', '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-maxrate', '6800k', '-bufsize', '14M', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '256k', '-t', String(DURATION), '-movflags', '+faststart', out], { stdio: 'inherit' });
console.log(out, 'is ready'); process.exit(0);
