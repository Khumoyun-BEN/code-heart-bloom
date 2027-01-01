import { createScene } from './scene.js';
import { DURATION } from './timeline.js';
const canvas = document.querySelector('canvas'), button = document.querySelector('button'), sound = document.querySelector('audio');
const exporting = new URLSearchParams(location.search).has('export');
const phone = matchMedia('(pointer: coarse)').matches;     // phones skip edge smoothing to stay fast
const draw = await createScene(canvas, exporting || phone ? 0 : 4);
window.drawFrame = draw;                                   // used by scripts/render.js
if (exporting) { button.remove(); document.body.dataset.ready = '1'; }
else {
  button.textContent = '▶'; draw(8.12);
  button.onclick = async () => { button.hidden = true; sound.currentTime = 0; await sound.play().catch(() => {}); const t0 = performance.now();
    (function loop() { const t = sound.paused ? ((performance.now() - t0) / 1000) % DURATION : sound.currentTime; draw(Math.min(t, DURATION - .01)); requestAnimationFrame(loop); })(); };
}
