import * as THREE from 'three';
import { clamp } from './core.js';
import { HALF, boxes, upBoxes } from './mapdata.js';


/* Kollision & Boden
   boxes   = Erdgeschoss + Aussenwelt (Spieler, Zombies, Autos)
   upBoxes = Obergeschosse (Geschossdecken, Treppen, Waende): nur wenn der Spieler hoeher als ~0,5 m steht
   b.walk  = Box mit y0 (z.B. Geschossdecke, Treppenstufe), auf der man stehen/laufen kann */
function pushOut(b, pos, r, feetY, stepH) {
  if (b.top <= feetY + stepH) return;
  if (b.y0 && feetY + 1.8 <= b.y0) return;
  const cx = clamp(pos.x, b.x0, b.x1), cz = clamp(pos.z, b.z0, b.z1);
  let dx = pos.x - cx, dz = pos.z - cz;
  const d2 = dx * dx + dz * dz;
  if (d2 >= r * r) return;
  if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (r - d) / d; pos.x += dx * k; pos.z += dz * k; }
  else { // Mittelpunkt im Kasten: auf kürzestem Weg hinaus
    const l = pos.x - b.x0, rgt = b.x1 - pos.x, f = pos.z - b.z0, bk = b.z1 - pos.z, m = Math.min(l, rgt, f, bk);
    if (m === l) pos.x = b.x0 - r; else if (m === rgt) pos.x = b.x1 + r; else if (m === f) pos.z = b.z0 - r; else pos.z = b.z1 + r;
  }
}
export function resolveCircle(pos, r, feetY, stepH) {
  for (const b of boxes) pushOut(b, pos, r, feetY, stepH);
  if (feetY > 0.5) for (const b of upBoxes) pushOut(b, pos, r, feetY, stepH);
  pos.x = clamp(pos.x, -HALF + r, HALF - r); pos.z = clamp(pos.z, -HALF + r, HALF - r);
}
export function supportY(x, z, feetY, r, stepH) {
  let y = 0;
  const test = (b) => {
    if ((b.y0 && !b.walk) || b.top > feetY + stepH || b.top <= y) return;
    if (x > b.x0 - r * 0.6 && x < b.x1 + r * 0.6 && z > b.z0 - r * 0.6 && z < b.z1 + r * 0.6) y = b.top;
  };
  for (const b of boxes) test(b);
  if (feetY > 2.5) for (const b of upBoxes) test(b);
  return y;
}
export const _o = new THREE.Vector3();
// Fensterloecher in Aussenwaenden (b.win, gesetzt in buildings.js): Strahlen (Schuesse, Auto-Zielen) gehen durch das Glas.
// Fassadenkachel 12 x 6,8 m, 2 Reihen a 4 Fenster (1,4 x 1,4 m): x = 0,8 + 3c, y = 0,9 / 4,3 -> gleiche Lage wie in facadeTexture
export function inWindow(b, x, y, z) {
  const w = b.win; if (!w) return false;
  const s = w.axis === 'x' ? (w.far ? b.x1 - x : x - b.x0) : (w.far ? b.z1 - z : z - b.z0);   // Abstand vom linken Rand der Aussenseite (wie die Textur-u-Richtung)
  const tx = ((s % 12) + 12) % 12, ty = ((((y - w.yb) + w.oy) % 6.8) + 6.8) % 6.8;
  const c = Math.floor((tx - 0.8) / 3), fx = tx - 0.8 - 3 * c;
  if (c < 0 || c > 3 || fx < 0.04 || fx > 1.36) return false;
  const f = ty > 0.94 && ty < 2.26 ? 0 : ty > 4.34 && ty < 5.66 ? 1 : -1;
  return f >= 0 && !!w.open[f * 4 + c];
}
export function rayBox(o, d, b, maxT) { // -> {t, nx, nz} | null
  let t0 = 0, t1 = maxT, nx = 0, nz = 0, ny = 0;
  const axes = [[o.x, d.x, b.x0, b.x1, 0], [o.y, d.y, b.y0 || 0, b.top, 1], [o.z, d.z, b.z0, b.z1, 2]];
  for (const [oo, dd, lo, hi, ax] of axes) {
    if (Math.abs(dd) < 1e-9) { if (oo < lo || oo > hi) return null; continue; }
    let ta = (lo - oo) / dd, tb = (hi - oo) / dd, sgn = -1;
    if (ta > tb) { const s = ta; ta = tb; tb = s; sgn = 1; }
    if (ta > t0) { t0 = ta; nx = ax === 0 ? sgn : 0; ny = ax === 1 ? sgn : 0; nz = ax === 2 ? sgn : 0; }
    t1 = Math.min(t1, tb);
    if (t0 > t1) return null;
  }
  if (b.win && t0 > 0 && inWindow(b, o.x + d.x * t0, o.y + d.y * t0, o.z + d.z * t0)) return null; // Treffer im Fensterglas -> Wand ignorieren
  return { t: t0, nx, ny, nz };
}
export function raySphere(o, d, c, r) {
  const ox = o.x - c.x, oy = o.y - c.y, oz = o.z - c.z;
  const b = ox * d.x + oy * d.y + oz * d.z, cc = ox * ox + oy * oy + oz * oz - r * r;
  const disc = b * b - cc; if (disc < 0) return Infinity;
  const t = -b - Math.sqrt(disc); return t >= 0 ? t : (-b + Math.sqrt(disc) >= 0 ? 0 : Infinity);
}

