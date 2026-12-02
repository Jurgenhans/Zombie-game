/* ---------------- Zombie-Navigation zur/auf der Treppe (reine Logik, ohne three.js -> in Node testbar) ----------------
   houses[] kommt aus mapdata.stairHouses: { cx, cz, hw, hd, arm: {x0,x1,z0,z1}, nav: { up[], down[] }, entries: [[aussen, innen, mitte], ...] }
   Ein Zombie im selben Haus wie der Spieler, aber auf anderer Etage, laeuft die Wegpunkte der Wendeltreppe ab (up/down).
   Ein Zombie draussen, waehrend der Spieler oben im Haus ist, laeuft erst durch den naechsten offenen Eingang in die Mitte (enter). */
export function houseAt(houses, x, z, m = 0.5) {
  for (const h of houses) if (Math.abs(x - h.cx) < h.hw + m && Math.abs(z - h.cz) < h.hd + m) return h;
  return null;
}
const inRect = (r, x, z) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1;

// -> Wegpunkt {x,z} oder null (dann normal direkt zum Spieler). z.route haelt den Zustand.
export function stairNav(houses, z, pp) {
  const hp = houseAt(houses, pp.x, pp.z);
  if (!hp) { z.route = null; return null; }
  const hz = houseAt(houses, z.pos.x, z.pos.z), dy = pp.y - z.pos.y;
  let dir = null, inArm = false;
  if (z.route && z.route.dir === 'enter' && z.route.h === hp && z.route.i < z.route.list.length - 1) dir = 'enter'; // Eingangsweg zu Ende gehen (nicht schon am Randstreifen auf Treppenweg wechseln)
  else if (hz === hp) {
    inArm = inRect(hp.arm, z.pos.x, z.pos.z);
    const ady = Math.abs(dy);
    if (ady > 0.9 || (inArm && ady > 0.4)) dir = dy > 0 ? 'up' : 'down';  // in der Treppe weiterlaufen, bis die Hoehe fast gleich ist
  } else if (!hz && pp.y > 1.5 && Math.hypot(pp.x - z.pos.x, pp.z - z.pos.z) < 45) dir = 'enter';
  if (!dir) { z.route = null; return null; }
  let r = z.route;
  if (!r || r.h !== hp || r.dir !== dir) {
    let list, i = 0;
    if (dir === 'enter') {
      let best = 1e9; list = hp.entries[0];
      for (const e of hp.entries) { const d = Math.hypot(e[0].x - z.pos.x, e[0].z - z.pos.z); if (d < best) { best = d; list = e; } }
    } else {
      list = hp.nav[dir];
      if (inArm) { let best = 1e9; list.forEach((w, k) => { const d = Math.hypot(w.x - z.pos.x, w.z - z.pos.z); if (d < best) { best = d; i = k; } }); }
    }
    r = z.route = { h: hp, dir, list, i };
  }
  const w = r.list[r.i];
  if (Math.hypot(w.x - z.pos.x, w.z - z.pos.z) < 0.5) {
    if (dir === 'enter') r.i = Math.min(r.list.length - 1, r.i + 1); else r.i = (r.i + 1) % r.list.length; // Treppe: naechster Lauf beginnt wieder am ersten Punkt
  }
  return r.list[r.i];
}
