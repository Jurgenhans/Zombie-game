# DEAD CITY – 3D Zombie Shooter (Android)

Ego-Shooter in Three.js, per Capacitor als Android-APK verpackt (GitHub Actions: *Projekt3D APK bauen* → Artifact `Projekt3D-APK`).

- Zwei Maps zur Auswahl beim Start: Kleine Map (120 × 120 m) und Große Map (250 × 250 m), verlassene Stadt (Straßen, Häuser, Autos, Barrieren, Park), frei begehbar, Kollision, auf Autos/Kisten springen
- Touch: Joystick links (weit ziehen = Sprint), rechts wischen = Umsehen, Buttons: Feuer (ziehen = zielen), Nachladen, Sprung, Sprint, Waffenwechsel
- 4 Waffen (Pistole, MP, Sturmgewehr, Schrotflinte) mit Schaden, Magazin/Reserve, Nachladen, Rückstoß, Mündungsfeuer, Tracer, Einschussspuren, Blut, Kopfschuss ×2,5
- Zombies: Leben, KI (Wandern, Hören/Sehen, Verfolgen, Hindernis-Ausweichen, Nahkampf), Sterbeanimation
- HUD: Welle, verbleibende Zombies, Leben, Munition/Waffe, Kills · Game-Over mit Neustart
- Pickups: Munition, Medipacks
- PC-Test: WASD, Maus, Leertaste, Shift, R, 1–4

## Wellen & Zombie-Modelle (später)
In `game.js` → `CONFIG.wavesEnabled = true` aktiviert das fertige Wellensystem. Bis dahin stehen `trainingZombies` als Übungsziele auf der Map (`0` = keine).
Zombies kommen aus dem eingebauten Generator 2 (`zombiegen.js`, 300 Varianten, zur Laufzeit erzeugt). Kopf, Arme und Beine lassen sich abschießen (`js/gore.js`: fliegende Teile, Blut, Lachen). Fallbacks: `assets/models/zombie.glb`, dann prozedurales Modell.

## Code-Struktur

`game.js` ist nur der Einstieg (lädt Modelle, startet die Schleife). Der Rest liegt in `js/`:

| Datei | Inhalt |
|---|---|
| `config.js` | CONFIG, WEAPONS, Einstellungen (settings) |
| `core.js` | Renderer, Szene, Kamera, Zufall, Hilfsfunktionen |
| `state.js` | `player` und geteilter Spielzustand `S` |
| `mapdata.js`, `world.js` | Karten, Boden, Bordstein, Stadt aufbauen |
| `buildings.js`, `stairs.js`, `stairnav.js` | Fassaden, begehbare Häuser mit Etagen, Neon-Vordächer; Treppenhaus-Geometrie |
| `props.js`, `lamps.js`, `backdrop.js` | Autos, Kisten, Fässer, Bäume, Laternen, Randkulisse |
| `physics.js` | Kollision (Erdgeschoss `boxes`, Obergeschosse `upBoxes`) und Strahlen |
| `audio.js`, `effects.js` | Sounds, Partikel, Einschusslöcher |
| `models.js` | Humanoid/Zombie-Modelle laden |
| `weapons.js` | Waffenmodelle, Schießen, Nachladen |
| `zombies.js`, `pickups.js` | Zombie-Logik, Wellen, Aufsammelobjekte |
| `input.js`, `hud.js`, `options.js` | Steuerung, Anzeige, Optionen-Menü |
| `environment.js`, `shader.js` | Himmel/Tag-Nacht, Shader |
| `flow.js` | Spielablauf (Start, Update, Hauptschleife) |

Außerdem im Hauptordner: `zombiegen.js` (Zombie-Generator), `trash.js` (Müll).

## Minigun, Gold & Munitionsautomat
- Jeder besiegte Zombie gibt 5 Gold. Am gelben Automaten (nahe Start, Taste E oder Button KAUFEN) gibt es 50 Schuss für 50 Gold für die aktuelle Waffe.
- Zu Beginn von Welle 5 fällt die Minigun (200 Schuss, gelber Lichtstrahl) in der Nähe vom Spieler ab.

## Zombie-LOD
Ab 10 m werden Zombies mit 50 % der Dreiecke gezeichnet, ab 20 m mit 10 % (`js/lod.js`).

## Absperrgitter
Vor etwa jedem dritten Eingang der begehbaren Häuser stehen Festival-Absperrgitter (3 Module à 2,2 m, `js/fences.js`, mit Kollision).

## Treppenhaus & Etagen
Jedes begehbare Haus behält seinen Grundriss (Kreuzflur + vier Räume, Gebäudegröße unverändert). Einer der beiden Flurarme (Nord oder Süd) ist das Treppenhaus; sein Außeneingang ist zugemauert, die anderen drei Eingänge bleiben. Die Treppe ist ein Wendellauf mit Halbpodest: 4 Stufen nach außen, Podest, 5 Stufen zurück zum Kreuzflur (Stufenhöhe 0,31 m, der Spieler steigt bis 0,35 m automatisch). So beginnt und endet jede Etage direkt am Kreuzflur. Darüber liegen echte, begehbare Etagen (3–8, je nach Hausgröße) mit gleichem Grundriss, Putz- und Parkett-Texturen wie im Erdgeschoss; auf der obersten Etage sichert ein Geländer das Treppenloch. Zombies im Haus folgen dem Spieler die Treppe hoch und runter (Wegpunkte in `js/stairnav.js`, auf der Treppe langsamer, Kriecher steigen nicht); Zombies draußen laufen durch einen offenen Eingang hinein, wenn der Spieler oben ist. Die Obergeschoss-Kollision liegt in `upBoxes` (nur Spieler und Schüsse prüfen sie), die Innenräume sind pro Haus zu wenigen Meshes verschmolzen. Geometrie: `js/stairs.js`.

## Fenster
Nur bei begehbaren Häusern sind die Fenster durchsichtig: Man sieht von außen hinein und von drinnen hinaus (Glas ist per Alpha-Maske ausgeschnitten, `facadeAlpha`/`facadeMatSee` in `buildings.js`; Innenseite der Wand ist gespiegelt, damit die Löcher innen und außen deckungsgleich sind). Fensterkreuz und Rahmen bleiben, vernagelte und mit Rollo verdeckte Fenster sowie das nachts beleuchtete Fenster bleiben zu. Alle anderen Häuser behalten ihre aufgemalten Fenster. Durch das Glas kann man schießen (rein und raus, auch Auto-Zielen und Zombies dahinter treffen); `physics.inWindow` nutzt dieselbe Fensterlage wie die Textur. Vernagelte, Rollo- und das nachts beleuchtete Fenster blocken Schüsse. Die Wand selbst bleibt fest: Man kann nicht durch ein Fenster laufen.

## Respawns
Alle 5 Wellen gibt es +1 Respawn (Welle 5 = 1, Welle 10 = 2 …). Bei Tod geht es mit vollen Leben am Start weiter (3 s unverwundbar).

## Fahrzeuge
Autos (außer Wracks) sind fahrbar: Button EINSTEIGEN / Taste F. Stick = Gas/Lenken (W/A/S/D). Ab 3 km/h fallen Zombies um und stehen wieder auf, ab 10 km/h werden sie überfahren (`js/vehicle.js`).
