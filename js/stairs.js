/* ---------------- Treppenhaus (reine Geometrie, ohne three.js -> auch in Node testbar) ----------------
   Raum-lokale Koordinaten: u = quer (0 = Raummitte), v = Abstand von der Tuerwand (Flur-Seite) in den Raum hinein.
   Drei Bahnen nebeneinander:  A (links) | C (Mitte, Gehweg von/zur Tuer) | B (rechts).
   Treppe f verbindet Etage f mit Etage f+1:
     f gerade   -> Bahn A, Stufe 1 an der Tuerwand, oben am Raumende (Podest)
     f ungerade -> Bahn B, Stufe 1 am Podest, oben an der Tuerwand
   So sieht jede Etage gleich aus: Tuer -> Bahn C -> Treppe hoch, oben wieder Tuer/Bahn C. */
export const ST = {
  H: 3.4,        // Etagenhoehe
  NST: 10,       // Stufen pro Treppe (die 11. Hoehe ist der Boden der naechsten Etage)
  RUN: 0.25,     // Tritttiefe
  VS: 0.7,       // Abstand der ersten Stufe zur Tuerwand (Spielerkreis r=0,4 muss zwischen Wand und Stufe 2 passen)
  LW: 1.1,       // Breite einer Treppenbahn
  CW: 1.3,       // Breite des Gehwegs (= Tuerbreite)
  HM: 0.05,      // Rand des Deckenlochs um die Treppe
  SLAB: 0.2,     // Dicke der Geschossdecke
  RAIL: 1.0,     // Gelaenderhoehe
  RT: 0.06,      // Gelaenderdicke
};
ST.RISE = ST.H / (ST.NST + 1);   // Stufenhoehe (< 0.35 = Steighoehe des Spielers)
ST.LEN = ST.NST * ST.RUN;        // Laenge einer Treppe

// g = { sx, sz, xm, zn }: Ecke des Treppenraums, Raummitte (x), Innenkante der Tuerwand (z)
// -> { steps[], holes[f] (Loch in der Decke von Etage f), rails[] }
export function stairLayout(g, nFloors) {
  const { H, NST, RUN, VS, LW, CW, HM, RISE, LEN, RAIL, RT } = ST, { sz, xm, zn } = g;
  const rect = (u0, u1, v0, v1) => {
    const za = zn + sz * v0, zb = zn + sz * v1;
    return { x0: xm + u0, x1: xm + u1, z0: Math.min(za, zb), z1: Math.max(za, zb) };
  };
  const steps = [], holes = [], rails = [];
  for (let f = 0; f < nFloors - 1; f++) {
    const even = f % 2 === 0, u0 = even ? -CW / 2 - LW : CW / 2, u1 = even ? -CW / 2 : CW / 2 + LW;
    for (let i = 1; i <= NST; i++) {
      const v0 = even ? VS + (i - 1) * RUN : VS + (NST - i) * RUN;
      steps.push({ f, i, ...rect(u0, u1, v0, v0 + RUN), y0: f * H, top: f * H + i * RISE });
    }
    const hu0 = u0 - HM, hu1 = u1 + HM;
    holes[f + 1] = rect(hu0, hu1, VS, VS + LEN);
    // Gelaender auf Etage f+1: Seite zum Gehweg + Aussenseite (Podest-Seite bleibt offen)
    const cSide = even ? [hu1, hu1 + RT] : [hu0 - RT, hu0], oSide = even ? [hu0 - RT, hu0] : [hu1, hu1 + RT];
    for (const [a, b] of [cSide, oSide]) rails.push({ f: f + 1, ...rect(a, b, VS, VS + LEN), y0: (f + 1) * H, top: (f + 1) * H + RAIL });
  }
  return { steps, holes, rails, doorX: xm };
}

// Deckenplatte (Rechteck i) mit optionalem Loch -> bis zu 4 Teilplatten
export function slabPieces(i, hole) {
  if (!hole) return [i];
  return [
    { x0: i.x0, x1: hole.x0, z0: i.z0, z1: i.z1 }, { x0: hole.x1, x1: i.x1, z0: i.z0, z1: i.z1 },
    { x0: hole.x0, x1: hole.x1, z0: i.z0, z1: hole.z0 }, { x0: hole.x0, x1: hole.x1, z0: hole.z1, z1: i.z1 },
  ].filter((p) => p.x1 - p.x0 > 0.001 && p.z1 - p.z0 > 0.001);
}
