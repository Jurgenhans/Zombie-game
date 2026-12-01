import * as THREE from 'three';
import { $, clamp } from './core.js';
import { emit } from './effects.js';
import { toast } from './hud.js';
import { cars, groundH } from './mapdata.js';
import { resolveCircle } from './physics.js';
import { player } from './state.js';
import { view } from './weapons.js';
import { damageZombie, zombies } from './zombies.js';

/* ---------------- Fahrzeuge: einsteigen, fahren, Zombies überfahren ----------------
   Auto = Gruppe aus props.js (Front = +x). Kollision: 3 Kreise entlang der Längsachse gegen die Kisten (resolveCircle).
   Beim Fahren wird die feste Kollisionskiste des Autos abgeschaltet (top = -1). */
const _p = new THREE.Vector3(), _hit = new THREE.Vector3(), _dir = new THREE.Vector3();
const MAXV = 17, REVV = 6, LEN = 4.5, WID = 1.9;
export function nearestCar() {
  let best = null, bd = 3.4;
  for (const c of cars) { if (c.burned) continue; const d = Math.hypot(c.g.position.x - player.pos.x, c.g.position.z - player.pos.z); if (d < bd) { bd = d; best = c; } }
  return best;
}
export function enterCar(c) {
  player.vehicle = c; c.v = 0; c.x = c.g.position.x; c.z = c.g.position.z; c.ry = c.g.rotation.y; c.box.top = -1;
  view.visible = false; player.vel.set(0, 0, 0); player.yaw = c.ry - Math.PI / 2; player.pitch = 0; player.reloading = false; toast('AUTO: Stick = Gas/Lenken');
}
export function exitVehicle(silent) {
  const c = player.vehicle; if (!c) return;
  const s = Math.sin(c.ry), co = Math.cos(c.ry), w = Math.abs(co) * LEN + Math.abs(s) * WID, d = Math.abs(s) * LEN + Math.abs(co) * WID;
  c.box.x0 = c.x - w / 2; c.box.x1 = c.x + w / 2; c.box.z0 = c.z - d / 2; c.box.z1 = c.z + d / 2; c.box.top = 1.5; c.v = 0;
  player.pos.set(c.x - s * 2.2, 0, c.z - co * 2.2); resolveCircle(player.pos, 0.45, 0, 0.3); player.pos.y = groundH(player.pos.x, player.pos.z);
  player.vehicle = null; view.visible = true;
  if (!silent) toast('AUSGESTIEGEN');
}
export function toggleCar() {
  if (player.dead) return;
  if (player.vehicle) return exitVehicle();
  const c = nearestCar(); if (c) enterCar(c);
}
export function updateVehicle(dt, mx, mz) {
  const c = player.vehicle, th = -mz; let v = c.v;
  if (th > 0.05) v += (v < 0 ? 16 : 9) * th * dt; else if (th < -0.05) v += (v > 0 ? -16 : -7) * -th * dt; else v -= Math.sign(v) * Math.min(Math.abs(v), 3 * dt);
  v = clamp(v * (1 - 0.12 * dt), -REVV, MAXV);
  const dry = -mx * 1.5 * clamp(v / 5, -1, 1) * (1 - Math.min(0.5, Math.abs(v) / 40));
  c.ry += dry * dt; player.yaw += dry * dt;
  let fx = Math.cos(c.ry), fz = -Math.sin(c.ry);
  c.x += fx * v * dt; c.z += fz * v * dt;
  let sx = 0, sz = 0, n = 0; // Kollision
  for (const o of [-1.3, 0, 1.3]) {
    _p.set(c.x + fx * o, 0, c.z + fz * o); const px = _p.x, pz = _p.z; resolveCircle(_p, 0.95, groundH(px, pz), 0.3);
    if (Math.abs(_p.x - px) + Math.abs(_p.z - pz) > 1e-4) { sx += _p.x - px; sz += _p.z - pz; n++; }
  }
  if (n) { sx /= n; sz /= n; c.x += sx; c.z += sz; const cm = Math.hypot(sx, sz); v *= clamp(1 - cm * 8, 0.2, 1); if (cm > 0.12 && Math.abs(v) > 6) player.shake = 1; }
  c.v = v;
  const gy = groundH(c.x, c.z); c.g.position.set(c.x, gy, c.z); c.g.rotation.y = c.ry;
  const lx = -Math.sin(c.ry), lz = -Math.cos(c.ry);
  player.pos.set(c.x + fx * 0.1 + lx * 0.4, gy - 0.45, c.z + fz * 0.1 + lz * 0.4); player.vel.set(0, 0, 0); player.bob = 0; player.onGround = true; player.vy = 0;
  // Überfahren
  if (Math.abs(v) > 1) for (const z of zombies) {
    if (z.state === 'dead' || z.state === 'dying') continue;
    const dx = z.pos.x - c.x, dz = z.pos.z - c.z, al = dx * fx + dz * fz, sd = dx * lx + dz * lz;
    if (Math.abs(al) > 2.5 || Math.abs(sd) > 1.25) continue;
    const kmh = Math.abs(v) * 3.6;
    if (kmh >= 10) { _hit.set(z.pos.x, z.pos.y + 1, z.pos.z); _dir.set(fx * Math.sign(v), 0.3, fz * Math.sign(v)); damageZombie(z, 9999, false, _dir, _hit, null); c.v *= 0.985; player.shake = Math.max(player.shake, 0.5); }
    else if (kmh >= 3) { if (z.downT <= 0) { _hit.set(z.pos.x, z.pos.y + 0.8, z.pos.z); emit(_hit, 6, 'blood', 2, 0.05, 9); z.state = z.state === 'wander' ? 'chase' : z.state; } z.downT = Math.max(z.downT, 2.5); } // 3–10 km/h: umgestoßen, steht danach wieder auf
  }
}
export function updateVehicleUI() {
  const b = $('btnCar'); if (!b) return;
  const near = player.vehicle || (!player.dead && nearestCar());
  b.classList.toggle('hidden', !near); b.textContent = player.vehicle ? 'AUSSTEIGEN' : 'EINSTEIGEN';
}
