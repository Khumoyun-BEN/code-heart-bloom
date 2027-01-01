// All timing lives here. Change a number, refresh the page, see the result.
export const NAME = ['Emma', 'Watson'];          // one word per line
export const QUOTE = ['First love', 'never ends.', 'It only learns', 'to beat quietly.'];
export const DURATION = 27;
export const GATHER = 2.0;      // letters start building the heart
export const BEATS = [5.35, 6.3, 7.22, 8.08, 8.84, 9.5, 10.06]; // the heart speeds up
export const IMPLODE = 10.5;    // the heart pulls itself in
export const EXPLODE = 11.0;
export const NAME_START = 11.45;
export const QUOTE_START = 15.3;
export const PORTRAIT_START = 19.7;
export const NAME_BEATS = [13.35, 14.2, 16.9, 18.3, 22.7, 24.3]; // quiet beats after the explosion
export const PORTRAIT_X = 0.34;   // at the end the camera moves towards the eyes
export const NAME_Y = -0.12;
export const FIRST_THUMP = 0.45;

// camera: time, distance, angle around (deg), height angle (deg), look-at y, focus distance
const CAMERA = [
  [0.0, 9.2, -24, 4, 0.30, 4.6],
  [1.6, 8.2, -34, 3, 0.30, 6.2],
  [3.2, 7.7, -46, 7, 0.22, 7.6],
  [5.1, 7.7, -14, 4, 0.20, 7.2],
  [6.5, 7.4, 6, 3, 0.18, 6.9],
  [7.7, 3.9, 20, 0, 0.06, 3.35],
  [8.9, 5.2, 2, 5, 0.16, 4.7],
  [10.3, 7.5, -18, 3, 0.20, 7.0],
  [11.0, 7.5, -14, 3, 0.20, 7.1],
  [12.0, 8.6, -6, 8, 0.36, 8.2],
  [13.2, 8.9, -2, 9, 0.40, 8.9],
  [14.9, 8.6, 2, 8, 0.40, 8.6],
  [16.8, 8.4, -2, 1, 0.34, 8.4],
  [19.4, 8.0, 3, 1, 0.34, 8.0],
  [21.4, 8.4, -7, 0, 0.30, 8.4],
  [24.0, 6.8, 4, 0, 0.44, 6.8],
  [27.0, 4.5, 6, 0, 0.62, 4.45],
];

export function cameraAt(t) {
  const K = CAMERA; let i = 0;
  while (i < K.length - 2 && t > K[i + 1][0]) i++;
  const a = K[i], b = K[i + 1], h = b[0] - a[0], x = Math.min(1, Math.max(0, (t - a[0]) / h));
  const before = K[i - 1] ?? a, after = K[i + 2] ?? b;
  return [1, 2, 3, 4, 5].map((j) => {
    const m0 = (b[j] - before[j]) / (b[0] - before[0]) * h, m1 = (after[j] - a[j]) / (after[0] - a[0]) * h;
    const x2 = x * x, x3 = x2 * x;
    return (2 * x3 - 3 * x2 + 1) * a[j] + (x3 - 2 * x2 + x) * m0 + (-2 * x3 + 3 * x2) * b[j] + (x3 - x2) * m1;
  });
}
