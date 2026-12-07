// The app's 8×8 Bayer matrix (web/src/lib/dx/dither.ts), for README art.
const BAYER = (() => { let m = [[0]]; for (let n = 1; n < 8; n *= 2) { const x = Array.from({length: n*2}, () => Array(n*2).fill(0)); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const v = m[i][j]*4; x[i][j] = v; x[i][j+n] = v+2; x[i+n][j] = v+3; x[i+n][j+n] = v+1; } m = x; } return m.flat(); })();
const thr = (x, y) => (BAYER[(y & 7) * 8 + (x & 7)] + 0.5) / 64;
/** Fill (px,py,w,h) with dots of `pitch` where density(u,v) > threshold; colour by u along `colors`. */
function dither(g, px, py, w, h, pitch, density, colors) {
  const cols = Math.ceil(w / pitch), rows = Math.ceil(h / pitch);
  const off = document.createElement('canvas'); off.width = w; off.height = h;
  const o = off.getContext('2d'); o.fillStyle = '#fff';
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const d = density((x + .5) / cols, (y + .5) / rows);
    if (d > thr(x, y)) o.fillRect(x * pitch, y * pitch, pitch - (pitch > 3 ? 1 : 0), pitch - (pitch > 3 ? 1 : 0));
  }
  o.globalCompositeOperation = 'source-in';
  const grad = o.createLinearGradient(0, 0, w, 0);
  colors.forEach((c, i) => grad.addColorStop(colors.length === 1 ? 0 : i / (colors.length - 1), c));
  o.fillStyle = grad; o.fillRect(0, 0, w, h);
  g.drawImage(off, px, py);
}
