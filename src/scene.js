// Loads the heart, gives every letter its data, draws one frame for a given time.
import * as THREE from 'three';
import * as TL from './timeline.js';
import { vertex, letterFragment, tileFragment } from './letters.glsl.js';
import { Post } from './post.js';
import { createTerminal, PANEL } from './terminal.js';
// The heart is made of the text of these files: the code draws itself.
import code1 from './scene.js?raw';
import code2 from './timeline.js?raw';
import code3 from './letters.glsl.js?raw';
import code4 from '../scripts/build-heart.js?raw';

const W = 1080, H = 1920, DUST = 9000, LEVELS = [0.1, 0.3, 0.8, 2.0];
const TEXT = [code1, code4, code2, code3].join(' ').replace(/\/\/.*$/gm, '').replace(/\s+/g, ' ').replace(/[^\x20-\x7e]/g, '');
const charAt = (i) => TEXT.charCodeAt(i % TEXT.length) - 32;

let seed = 11;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

// every letter, in 5 steps from sharp to completely out of focus
function makeAtlas() {
  const C = 96, S = C * 10, data = new Uint8Array(S * S * 5);
  [0, ...LEVELS].forEach((r, level) => {
    const cv = new OffscreenCanvas(S, S), x = cv.getContext('2d', { willReadFrequently: true }), size = C / (1.3 + 2 * r);
    x.fillStyle = '#000'; x.fillRect(0, 0, S, S); x.globalCompositeOperation = 'lighter';
    x.font = `${size}px CodeFont`; x.textAlign = 'center'; x.textBaseline = 'middle';
    const n = [1, 40, 60, 110, 240][level]; const acc = new Float32Array(S * S);
    for (let k = 0; k < n; k++) {              // a round lens blur = many shifted copies
      const rr = n > 1 ? Math.sqrt((k + .5) / n) * r * size : 0, a = k * 2.39996;
      x.globalCompositeOperation = 'source-over'; x.fillStyle = '#000'; x.fillRect(0, 0, S, S); x.fillStyle = '#fff';
      for (let i = 0; i < 95; i++) x.fillText(String.fromCharCode(32 + i), (i % 10 + .5) * C + rr * Math.cos(a), (Math.floor(i / 10) + .54) * C + rr * Math.sin(a));
      const d = x.getImageData(0, 0, S, S).data; for (let i = 0; i < acc.length; i++) acc[i] += d[i * 4] / n;
    }
    for (let i = 0; i < acc.length; i++) data[level * S * S + i] = acc[i];
  });
  const tex = new THREE.DataArrayTexture(data, S, S, 5);
  tex.format = THREE.RedFormat; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true; tex.anisotropy = 8; tex.unpackAlignment = 1; tex.needsUpdate = true; return tex;
}

// draws text on a hidden canvas and returns a test: is this point inside a letter?
function textMask(lines, font, lineHeight, width) { // width in world units, lines are centered
  const S = 1800, H2 = Math.ceil(lines.length * lineHeight * 1000 + 300), cv = new OffscreenCanvas(S, H2), x = cv.getContext('2d'); let size = 300;
  x.font = `${size}px ${font}`; size *= 1600 / Math.max(...lines.map((l) => x.measureText(l).width)); x.font = `${size}px ${font}`;
  const scale = width / 1600, step = lineHeight * size; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff';
  lines.forEach((l, i) => x.fillText(l, S / 2, H2 / 2 + (i - (lines.length - 1) / 2) * step));
  const d = x.getImageData(0, 0, S, H2).data;
  return { w: S / 2 * scale, h: H2 / 2 * scale, line: step * scale, inside: (a, b) => { const i = Math.round(a / scale + S / 2), j = Math.round(H2 / 2 - b / scale); return i >= 0 && j >= 0 && i < S && j < H2 && d[(j * S + i) * 4 + 3] > 128; } };
}
function namePoints() {
  const m = textMask(TL.NAME, 'NameFont', .92, 1.72), pts = [], dx = .0112, dy = .0142;
  for (let layer = 0; layer < 5; layer++) for (let b = m.h; b > -m.h; b -= dy) for (let a = -m.w; a < m.w; a += dx) {
    if (!m.inside(a, b)) continue;
    const edge = !(m.inside(a - dx * 1.5, b) && m.inside(a + dx * 1.5, b) && m.inside(a, b - dy * 1.3) && m.inside(a, b + dy * 1.3));
    if (layer < 4 && !edge) continue;
    pts.push([a, TL.NAME_Y + b, -.06 + layer * .032]);
  }
  return pts;
}
function quotePoints() {
  const m = textMask(TL.QUOTE, 'QuoteFont', 1.22, 1.66), pts = [], d = .0066;
  for (let b = m.h; b > -m.h; b -= d) for (let a = -m.w; a < m.w; a += d) if (m.inside(a, b)) pts.push([a, b - .25, b > (TL.QUOTE.length / 2 - 1) * m.line ? 2 : 1]);
  return pts;
}
// portrait: public/portrait.jpg. Until there is one, a drawn rose stands in for it.
function drawRose() {
  const S = 800, cv = new OffscreenCanvas(S, S), x = cv.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 34; i++) { const k = 1 - i / 34, r = 30 + 300 * k ** .8, a = i * 2.4, cx = 400 + Math.cos(a) * r * .32, cy = 400 + Math.sin(a) * r * .32, rr = r * .78;
    const g = x.createRadialGradient(cx - Math.cos(a) * rr * .5, cy - Math.sin(a) * rr * .5, rr * .1, cx, cy, rr); g.addColorStop(0, '#111'); g.addColorStop(.75, '#888'); g.addColorStop(.96, '#eee'); g.addColorStop(1, '#333');
    x.fillStyle = g; x.beginPath(); x.ellipse(cx, cy, rr, rr * .86, a, 0, 7); x.fill(); }
  return cv;
}
async function portraitPoints(count) {
  let image = drawRose(); const r = await fetch(`${import.meta.env.BASE_URL}portrait.jpg`);
  if (r.ok && r.headers.get('content-type')?.startsWith('image')) image = await createImageBitmap(await r.blob());
  const box = [2.0, 2.9], k = Math.min(box[0] / image.width, box[1] / image.height), w = image.width * k, h = image.height * k;
  const W2 = 1000, H2 = Math.round(W2 * h / w), cv = new OffscreenCanvas(W2, H2), x = cv.getContext('2d'); x.drawImage(image, 0, 0, W2, H2);
  const d = x.getImageData(0, 0, W2, H2).data, light = new Float32Array(W2 * H2); for (let i = 0; i < light.length; i++) light[i] = (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) / 255;
  const sorted = Float32Array.from(light).sort(), lo = sorted[Math.floor(sorted.length * .02)], hi = sorted[Math.floor(sorted.length * .985)];
  const sample = (step) => { const pts = []; for (let b = h / 2 - step / 2, j = 0; b > -h / 2; b -= step * 1.15, j++) for (let a = -w / 2 + step * (.5 + (j % 2) * .5); a < w / 2; a += step) {
    const i = Math.min(H2 - 1, Math.floor((h / 2 - b) / h * H2)) * W2 + Math.min(W2 - 1, Math.floor((a + w / 2) / w * W2));
    const edge = Math.min(1, Math.min(w / 2 - Math.abs(a), h / 2 - Math.abs(b)) / .28), v = Math.min(1, Math.max(0, (light[i] - lo) / (hi - lo))) * edge * edge * (3 - 2 * edge); // edges melt into the dark
    if (v > .045) pts.push([a + (rnd() - .5) * step * .3, b + .32 + (rnd() - .5) * step * .3, (v - .5) * .16, v]); } return pts; };
  const finest = .0052; // smaller digits would be impossible to read
  let step = .012, pts = sample(step); for (let i = 0; i < 6; i++) { step = Math.max(finest, step * Math.sqrt(pts.length / (count * .97))); pts = sample(step); } // as fine as the number of letters allows
  return [pts.slice(0, count), step];
}

export async function createScene(canvas, samples = 4) {
  await Promise.all([['CodeFont', 'JetBrainsMono-Bold.ttf'], ['PanelFont', 'JetBrainsMono-Regular.ttf'], ['NameFont', 'InterDisplay-Black.ttf'], ['QuoteFont', 'PlayfairDisplay-SemiBoldItalic.woff2']].map(async ([n, f]) => {
    const face = await new FontFace(n, `url(${import.meta.env.BASE_URL}fonts/${f})`).load(); document.fonts.add(face);
  }));
  const heart = new Float32Array(await (await fetch(`${import.meta.env.BASE_URL}heart.bin`)).arrayBuffer());
  const count = heart.length / 20, total = count + DUST;
  const A = { aHeart: 3, aNormal: 3, aFlow: 3, aTarget: 3, aInfo: 4, aMore: 4, aRole: 1, aCenter: 3, aLook: 2, aQuote: 3, aPhoto: 4 }, arr = {};
  for (const k in A) arr[k] = new Float32Array(total * A[k]);

  const name = namePoints(), quote = quotePoints(), [photo, pixel] = await portraitPoints(count), order = [...Array(count).keys()];
  for (let i = count - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  // floor: rings of text around the name
  const floor = []; for (let r = .42; r < 2.7; r += .052) { const n = Math.floor(2 * Math.PI * r / .027); for (let i = 0; i < n; i++) floor.push([r, i / n * 2 * Math.PI]); }
  for (let i = photo.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [photo[i], photo[j]] = [photo[j], photo[i]]; }
  for (let i = quote.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [quote[i], quote[j]] = [quote[j], quote[i]]; }
  arr.aPhoto.fill(-1); window.letterCounts = { count, name: name.length, floor: floor.length, quote: quote.length, photo: photo.length, pixel };
  const role = new Map(); order.forEach((id, i) => role.set(id, i));
  for (let i = 0; i < total; i++) {
    const isHeart = i < count, o = i * 20; let c, kind = -1, ves = 0, cor = 0, end = 1, ao = 1, ord = 0;
    if (isHeart) {
      arr.aHeart.set(heart.subarray(o, o + 3), i * 3); arr.aNormal.set(heart.subarray(o + 3, o + 6), i * 3); arr.aFlow.set(heart.subarray(o + 6, o + 9), i * 3);
      [c, kind, ves, cor, end, ao] = [charAt(heart[o + 9]), heart[o + 10], heart[o + 11], heart[o + 12], heart[o + 13], heart[o + 14]];
      if (c === 0 && (cor > .3 || heart[o + 19])) c = 11 + i % 7;
      arr.aCenter.set(heart.subarray(o + 15, o + 18), i * 3); arr.aLook.set(heart.subarray(o + 18, o + 20), i * 2);
      ord = Math.min(1, Math.max(0, (heart[o + 16] + .9) / 2.2)) ** .85;
      const j = role.get(i);
      if (j < quote.length) arr.aQuote.set(quote[j], i * 3);
      if (j < photo.length) arr.aPhoto.set(photo[j], i * 4);
      if (j < name.length) { arr.aTarget.set(name[j], i * 3); arr.aRole[i] = 1; if (c === 0) c = 3; }
      else if (j - name.length < floor.length) { const [r, a] = floor[j - name.length]; arr.aTarget.set([r * Math.cos(a), TL.NAME_Y - .62, r * Math.sin(a)], i * 3); arr.aRole[i] = 2; }
      else arr.aRole[i] = 3; // the rest become a small heart above the name
    } else { c = 1 + Math.floor(rnd() * 94); arr.aHeart.set([0, 0, 0], i * 3); arr.aLook[i * 2] = 1; arr.aNormal.set([0, 0, 1], i * 3); arr.aFlow.set([1, 0, 0], i * 3); }
    arr.aInfo.set([c, kind, ves, cor], i * 4); arr.aMore.set([end, ao, ord, rnd()], i * 4);
  }
  const geo = new THREE.InstancedBufferGeometry(); geo.instanceCount = total;
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0]), 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
  for (const k in A) geo.setAttribute(k, new THREE.InstancedBufferAttribute(arr[k], A[k]));

  const uniforms = {
    uTime: { value: 0 }, uFocus: { value: 7 }, uBeats: { value: TL.BEATS }, uNameBeats: { value: TL.NAME_BEATS }, uGather: { value: TL.GATHER },
    uImplode: { value: TL.IMPLODE }, uExplode: { value: TL.EXPLODE }, uName: { value: TL.NAME_START }, uThump: { value: TL.FIRST_THUMP }, uQuote: { value: TL.QUOTE_START }, uPortrait: { value: TL.PORTRAIT_START }, uPixel: { value: pixel },
    uNameY: { value: TL.NAME_Y }, uAperture: { value: .55 }, uAtlas: { value: makeAtlas() }, uLevels: { value: new THREE.Vector4(...LEVELS) },
  };
  const mat = (fragmentShader, tile, extra) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vertex, fragmentShader, side: THREE.DoubleSide, uniforms: { ...uniforms, uTile: { value: tile } }, ...extra });
  const tiles = new THREE.Mesh(geo, mat(tileFragment, 1, {}));
  const letters = new THREE.Mesh(geo, mat(letterFragment, 0, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true, depthWrite: false }));
  tiles.frustumCulled = letters.frustumCulled = false; letters.renderOrder = 1;
  const scene = new THREE.Scene(); scene.add(tiles, letters);

  const renderer = new THREE.WebGLRenderer({ canvas, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.setClearColor(0, 1);
  const post = new Post(renderer, W, H, samples), camera = new THREE.PerspectiveCamera(30, W / H, .1, 60);

  const terminal = createTerminal(), panel = new THREE.CanvasTexture(terminal.canvas);
  panel.premultiplyAlpha = true; panel.generateMipmaps = false; panel.minFilter = THREE.LinearFilter;
  post.final.uniforms.uPanel.value = panel; post.final.uniforms.uPanelH.value = terminal.canvas.height / H;

  const pulse = (x) => (x < 0 ? 0 : (1 - Math.exp(-x * 30)) * Math.exp(-x * 5));
  function place(t) {
    let [dist, az, el, y, focus] = TL.cameraAt(t);
    const beat = TL.BEATS.reduce((s, b) => s + pulse(t - b), 0), boom = pulse((t - TL.EXPLODE) * .7);
    dist *= 1 - .018 * beat + .05 * boom; az += Math.sin(t * 61) * boom * 1.3; y += Math.sin(t * 73) * boom * .04;
    az *= Math.PI / 180; el *= Math.PI / 180;
    const k = Math.min(1, Math.max(0, (t - TL.PORTRAIT_START - 2) / 5.3)), side = TL.PORTRAIT_X * k * k * (3 - 2 * k);
    camera.position.set(dist * Math.sin(az) * Math.cos(el) + .05 + side, y + dist * Math.sin(el), dist * Math.cos(az) * Math.cos(el));
    camera.lookAt(.05 * (t < TL.EXPLODE ? 1 : 0) + side, y, 0); camera.updateMatrixWorld();
    uniforms.uAperture.value = t < TL.EXPLODE ? .55 - .21 * Math.min(1, Math.max(0, t - 4)) : .45;
    uniforms.uTime.value = t; uniforms.uFocus.value = focus;
  }
  // blur = number of in-between moments mixed into one frame (motion blur)
  return function draw(t, blur = 1, shutter = .5 / 30) {
    for (let i = 0; i < blur; i++) {
      place(t + (blur > 1 ? (i / blur) * shutter * (t > TL.EXPLODE - .05 && t < TL.EXPLODE + .8 ? 2 : 1) : 0));
      const j = blur > 1 ? 1 : 0; // the picture is moved up, because the panel covers the bottom
      camera.setViewOffset(W, H, j * ((i * .618) % 1 - .5), PANEL / 2 + j * ((i * .382) % 1 - .5), W, H);
      renderer.setRenderTarget(post.scene); renderer.autoClear = true; renderer.render(scene, camera); post.accumulate(i, blur);
    }
    const f = post.final.uniforms, c = new THREE.Vector3(.03, t < TL.NAME_START ? .16 : .75, 0).project(camera), x = t - TL.EXPLODE;
    f.uC.value.set(c.x * .5 + .5, c.y * .5 + .5); f.uTime.value = t;
    f.uGlow.value = TL.BEATS.reduce((s, b) => s + pulse(t - b), 0) + Math.max(0, Math.min(1, (t - 4) / 1.5)) * .5 + TL.NAME_BEATS.reduce((s, b) => s + pulse(t - b), 0);
    const im = Math.max(0, Math.min(1, (t - TL.IMPLODE) / (TL.EXPLODE - TL.IMPLODE)));
    f.uFlash.value = x >= 0 ? 1.5 * Math.exp(-x * 10) : .22 * im ** 4;
    f.uFade.value = Math.min(1, t * 2 + .6) * Math.min(1, (TL.DURATION - t) * 4 + .1);
    terminal.draw(t, total); panel.needsUpdate = true;
    post.finish();
  };
}
