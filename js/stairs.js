/* ---------------- Treppenhaus im Flurarm (reine Geometrie, ohne three.js -> auch in Node testbar) ----------------
   Einer der beiden Flurarme (Nord oder Ssued) wird zum Treppenhaus, sein Aussen-Eingang ist zugemauert.
   Arm-lokale Koordinaten: u = quer (-RD..RD, Armbreite 2,6 m), v = Laenge ab dem Kreuzflur (0) bis zur Aussenwand (L).
   Zwei Bahnen: A (u<0) und B (u>0). Pro Etage ein "Wendel-Lauf" (Halbpodest bei halber Hoehe):
     Bahn A: 4 Stufen vom Kreuzflur nach aussen  -> Podest (5. Stufenhoehe)
     Podest quer ueber beide Bahnen
     Bahn B: 5 Stufen zurueck zum Kreuzflur       -> naechste Etage (11. Stufenhoehe)
   Jede Etage endet/beginnt also direkt am Kreuzflur und sieht gleich aus.
   Stufen/Podeste sind duenne Platten (Unterseite = Oberkante - TH), damit der Lauf der naechsten Etage darueber Kopffreiheit laesst. */
export const ST = {
  H: 3.4,       // Etagenhoehe
  NA: 4,        // Stufen Bahn A
  NB: 5,        // Stufen Bahn B
  RUN: 0.25,    // Tritttiefe
  VS: 0.3,      // Abstand der ersten Stufe zum Kreuzflur
  TH: 0.5,      // Plattendicke Stufen/Podeste
  LAND: 1.1,    // Tiefe des Podests auf Bahn B
  VH: 0.55,     // Decken-Loch Bahn A beginnt hier (Kopffreiheit ueber dem Podest)
  HM: 0.05,     // Rand des Lochs Bahn B
  SLAB: 0.2,    // Dicke der Geschossdecke
  RAIL: 1.0,    // Gelaenderhoehe (nur oberste Etage)
  RT: 0.06,
};
ST.R = ST.H / (ST.NA + ST.NB + 2);  // Stufenhoehe 0,309 m (< 0,35 = Steighoehe des Spielers)

// p = { cx, cz, az (-1 Nord / +1 Sued), ux (+-1 spiegelt A/B), RD, L (Armlaenge), nF (Etagen) }
export function stairGeom({ cx, cz, az, ux, RD, L, nF }) {
  const { H, NA, NB, RUN, VS, TH, LAND, VH, HM, RAIL, RT, R } = ST;
  const rect = (u0, u1, v0, v1) => {
    const xa = cx + ux * u0, xb = cx + ux * u1, za = cz + az * (RD + v0), zb = cz + az * (RD + v1);
    return { x0: Math.min(xa, xb), x1: Math.max(xa, xb), z0: Math.min(za, zb), z1: Math.max(za, zb) };
  };
  const P = L - LAND, vA = VS + NA * RUN, vB = P - NB * RUN;
  const solids = [], holes = [], rails = [];
  for (let f = 0; f < nF - 1; f++) {
    const y = f * H;
    const add = (r, top, kind) => solids.push({ ...r, f, kind, top, y0: Math.max(y, top - TH), walk: true });
    for (let i = 1; i <= NA; i++) add(rect(-RD, 0, VS + (i - 1) * RUN, VS + i * RUN), y + i * R, 'step');
    add(rect(-RD, 0, vA, L), y + (NA + 1) * R, 'land');
    add(rect(0, RD, P, L), y + (NA + 1) * R, 'land');
    for (let j = 1; j <= NB; j++) add(rect(0, RD, P - j * RUN, P - (j - 1) * RUN), y + (NA + 1 + j) * R, 'step');
    holes[f + 1] = [rect(-RD, 0, VH, L), rect(0, RD, vB - HM, L)];
  }
  // oberste Etage: Lauf endet, Loch ueber Bahn A bleibt -> Gelaender
  const yT = (nF - 1) * H;
  for (const r of [rect(-RD, 0, VH - ST.RT, VH), rect(-RT, 0, VH, vB - HM)]) rails.push({ ...r, f: nF - 1, y0: yT, top: yT + RAIL });
  // Wegpunkte fuer Zombies (Bahnmitten u = +-0,65), gelten fuer jede Etage gleich
  const pt = (u, v) => ({ x: cx + ux * u, z: cz + az * (RD + v) });
  const nav = {
    up: [pt(-0.65, -0.2), pt(-0.65, 2.0), pt(-0.65, P + 0.5), pt(0.65, P + 0.5), pt(0.65, P - 0.5), pt(0.65, P - 1.1), pt(0.65, vB - 0.5), pt(0.65, 0.6)],
    down: [pt(0.65, 0.6), pt(0.65, vB - 0.3), pt(0.65, P - 1.1), pt(0.65, P - 0.5), pt(0.65, P + 0.5), pt(-0.65, P + 0.5), pt(-0.65, 2.0), pt(-0.65, 1.0), pt(-0.65, -0.2), pt(0, -0.8)],
  };
  return { solids, holes, rails, P, vA, vB, nav, arm: rect(-RD - 0.2, RD + 0.2, -0.6, L) };
}

// Deckenplatte (Rechteck i) minus Loecher -> Teilplatten (Gitterzellen)
export function slabPieces(i, holes) {
  if (!holes || !holes.length) return [i];
  const xs = [...new Set([i.x0, i.x1, ...holes.flatMap((h) => [h.x0, h.x1]).filter((v) => v > i.x0 && v < i.x1)])].sort((a, b) => a - b);
  const zs = [...new Set([i.z0, i.z1, ...holes.flatMap((h) => [h.z0, h.z1]).filter((v) => v > i.z0 && v < i.z1)])].sort((a, b) => a - b);
  const out = [];
  for (let a = 0; a < xs.length - 1; a++) for (let b = 0; b < zs.length - 1; b++) {
    const mx = (xs[a] + xs[a + 1]) / 2, mz = (zs[b] + zs[b + 1]) / 2;
    if (holes.some((h) => mx > h.x0 && mx < h.x1 && mz > h.z0 && mz < h.z1)) continue;
    out.push({ x0: xs[a], x1: xs[a + 1], z0: zs[b], z1: zs[b + 1] });
  }
  return out;
}
