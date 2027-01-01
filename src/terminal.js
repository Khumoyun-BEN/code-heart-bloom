// The code panel at the bottom. It types the real source of this project:
// each scene shows the lines that are drawing it at that moment.
import { DURATION } from './timeline.js';
import scene from './scene.js?raw';
import timeline from './timeline.js?raw';
import shader from './letters.glsl.js?raw';
import heart from '../scripts/build-heart.js?raw';

export const PANEL = 560;                 // height of the panel in pixels
const W = 1080, COLS = 66, ROW = 33, SIZE = 23.5, LEFT = 104, ROWS = 11, SPEED = 95; // letters per second
const FILES = { 'src/scene.js': scene, 'src/timeline.js': timeline, 'src/letters.glsl.js': shader, 'scripts/build-heart.js': heart };

// second, file, first line to type (found by its text), what is happening
const SCENES = [
  [0.0, 'src/letters.glsl.js', '// 1. cloud:', 'letters drift'],
  [1.9, 'src/letters.glsl.js', '// the cloud winds up', 'spiral streams'],
  [3.5, 'scripts/build-heart.js', 'function petal(', 'growing petals'],
  [5.3, 'src/letters.glsl.js', '// 2. the heart and its beat', 'heartbeat'],
  [7.7, 'scripts/build-heart.js', 'function flower(', 'flowers open'],
  [9.9, 'src/letters.glsl.js', 'float im=ease(', 'holding breath'],
  [11.0, 'src/letters.glsl.js', '// 3. explosion', 'explosion'],
  [12.3, 'src/scene.js', 'function namePoints()', 'writing the name'],
  [15.3, 'src/scene.js', 'function quotePoints()', 'first love'],
  [17.5, 'src/timeline.js', 'export const NAME =', 'first love'],
  [19.7, 'src/scene.js', 'async function portraitPoints(', 'forming portrait'],
  [23.4, 'src/letters.glsl.js', '// 5. the quote', 'digits settle'],
];

const COLORS = { comment: '#7f8a86', string: '#f2b27a', number: '#8fd0ff', word: '#ff7f93', call: '#ffd7a8', plain: '#e9dfe1' };
const TOKENS = /(\/\/.*$)|('[^']*'|`[^`]*`)|\b(\d*\.?\d+)\b|\b(const|let|for|if|else|return|function|async|await|export|import|from|new|float|vec2|vec3|vec4|bool|int|continue|break)\b|([A-Za-z_]\w*)(?=\()/g;
function colorize(line) {                 // one colour for every letter of the line
  const out = Array(line.length).fill('plain');
  for (const m of line.matchAll(TOKENS)) out.fill(m[1] ? 'comment' : m[2] ? 'string' : m[3] ? 'number' : m[4] ? 'word' : 'call', m.index, m.index + m[0].length);
  return out;
}
const parts = SCENES.map(([start, file, mark, label], i) => {
  const lines = FILES[file].split('\n'), at = lines.findIndex((l) => l.trimStart().startsWith(mark));
  if (at < 0) throw new Error(`terminal.js: "${mark}" is not in ${file}`);
  const rows = []; let first = 0;         // long lines continue on the next row, like in a real terminal
  for (let n = Math.max(0, at - 6); n < Math.min(lines.length, at + 30); n++) {
    if (n === at) first = rows.length;
    const text = lines[n].replace(/\t/g, '  '), kinds = colorize(text); let from = 0;
    do {
      let to = Math.min(text.length, from + COLS);
      if (to < text.length) { const space = text.lastIndexOf(' ', to); if (space > from + COLS * .6) to = space + 1; }
      rows.push({ number: from ? '' : String(n + 1), text: text.slice(from, to), kinds: kinds.slice(from, to) }); from = to;
    } while (from < text.length);
  }
  const before = rows.slice(0, first).reduce((s, r) => s + r.text.length + 1, 0);
  return { start, end: SCENES[i + 1]?.[0] ?? DURATION, file, label, rows, before };
});

export function createTerminal() {
  const canvas = new OffscreenCanvas(W, PANEL + 120), x = canvas.getContext('2d'), top = 120; // 120 px of soft shadow above
  function draw(t, letters) {
    const p = parts.findLast((q) => t >= q.start) ?? parts[0], frame = Math.min(DURATION * 30, Math.floor(t * 30 + .001) + 1), total = DURATION * 30;
    x.clearRect(0, 0, W, PANEL + top); x.globalAlpha = 1;
    const g = x.createLinearGradient(0, 0, 0, top + 30); g.addColorStop(0, 'rgba(7,4,8,0)'); g.addColorStop(1, 'rgba(7,4,8,.95)'); x.fillStyle = g; x.fillRect(0, 0, W, PANEL + top);
    x.textBaseline = 'middle'; x.font = `${SIZE}px PanelFont`; const cw = x.measureText('0').width;
    // title bar
    const y0 = top + 26; x.fillStyle = '#ffffff1c'; x.fillRect(0, top, W, 1.5); x.fillRect(0, top + 52, W, 1.5);
    ['#ff5f6d', '#ffc371', '#7ad7a0'].forEach((c, i) => { x.fillStyle = c; x.beginPath(); x.arc(40 + i * 26, y0, 7, 0, 7); x.fill(); });
    x.textAlign = 'left'; x.fillStyle = '#e9dfe1'; x.fillText(p.file, 130, y0);
    x.textAlign = 'right'; x.fillStyle = '#ff9fae'; x.fillText(p.label, W - 40, y0);
    x.globalAlpha = .45 + .55 * Math.abs(Math.sin(t * 4)); x.beginPath(); x.arc(W - 58 - p.label.length * cw, y0, 6, 0, 7); x.fill(); x.globalAlpha = 1;
    // typed text
    let left = p.before + Math.floor((t - p.start) * SPEED), row = 0;
    while (row < p.rows.length - 1 && left > p.rows[row].text.length) left -= p.rows[row++].text.length + 1;
    const col = Math.min(left, p.rows[row].text.length), firstRow = Math.max(0, row - (ROWS - 3));
    x.save(); x.beginPath(); x.rect(0, top + 54, W, ROWS * ROW + 8); x.clip();
    for (let r = firstRow; r <= row; r++) {
      const line = p.rows[r], y = top + 76 + (r - firstRow) * ROW, age = row - r;
      if (r === row) { x.fillStyle = '#ff7f9318'; x.fillRect(0, y - ROW / 2, W, ROW); x.fillStyle = '#ff7f93'; x.fillRect(0, y - ROW / 2, 4, ROW); }
      x.globalAlpha = Math.max(.38, 1 - age * .085);
      x.textAlign = 'right'; x.fillStyle = r === row ? '#ffb3bf' : '#6b5d63'; x.fillText(line.number, LEFT - 26, y); x.textAlign = 'left';
      const n = r === row ? col : line.text.length;
      for (let a = 0; a < n;) { let b = a + 1; while (b < n && line.kinds[b] === line.kinds[a]) b++; x.fillStyle = COLORS[line.kinds[a]]; x.fillText(line.text.slice(a, b), LEFT + a * cw, y); a = b; }
      x.globalAlpha = 1; if (r === row) { x.fillStyle = '#ffd9de'; x.fillRect(LEFT + n * cw + 1, y - 13, cw - 1, 26); }
    }
    x.restore();
    // progress
    const y1 = top + 66 + ROWS * ROW + 22, bar = 28, done = Math.round(frame / total * bar); x.textAlign = 'left'; x.font = `${SIZE - 3}px PanelFont`; const c2 = x.measureText('0').width;
    x.fillStyle = '#9c8c92'; x.fillText(`frame ${String(frame).padStart(3, '0')}/${total}`, 40, y1);
    x.fillStyle = '#ff7f93'; x.fillText('█'.repeat(done), 40 + 16 * c2, y1); x.fillStyle = '#4a3a41'; x.fillText('░'.repeat(bar - done), 40 + (16 + done) * c2, y1);
    x.textAlign = 'right'; x.fillStyle = '#9c8c92'; x.fillText(`${letters.toLocaleString('en-US')} letters`, W - 40, y1);
  }
  return { canvas, draw };
}
