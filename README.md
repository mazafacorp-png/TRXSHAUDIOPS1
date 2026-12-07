# TRXSH PS1 ENGINE

Lehký modulární 3D engine ve stylu PS1 (nízké rozlišení, vertex wobble, Bayer dithering, audio reaktivita a import `.glb` modelů).

## Spuštění
1. Dvakrát klikni na `START_ENGINE.bat` (spustí lokální Python server na `http://127.0.0.1:8080/` a otevře prohlížeč).
2. Klikni do okna pro uzamčení myši a start zvuku.

## Ovládání
- `W A S D` — pohyb
- `Myš` — rozhlížení
- `Shift` — sprint
- `Space` — skok
- `F` — baterka ON/OFF
- `E` — interakce (např. monolit uprostřed haly)
- `Tab` — otevřít / zavřít **PS1 ENGINE PANEL** (rozlišení, jitter, bity, dithering, scanlines, audio gain, import `.glb` a `.mp3`/`.wav`)
- **Drag & Drop** — přetáhni `.glb` model nebo vlastní track rovnou do okna prohlížeče.

## Struktura projektu
- `index.html` — HUD, pravý PS1 panel a načtení Three.js (`0.170.0`).
- `main.js` — propojení enginu, hráče, zvuku, drag & drop a hlavní smyčky.
- `engine/Engine.js` — WebGL renderer, low-res render target (`240p`/`360p`/`480p`) a post-process shader (Bayer dithering, kvantizace barev, scanlines, grain).
- `engine/PS1Material.js` — procedurální pixelové textury (`concrete`, `tiles`, `rust`, `carpet`, `toxic`, `void`) a PS1 vertex snapping shader.
- `engine/Input.js` — klávesnice, Pointer Lock a myš.
- `engine/Player.js` — first-person kamera, fyzika, kolize se stěnami (AABB) a baterka.
- `engine/AudioSystem.js` — Web Audio FFT analýza basů + vestavěný dark drone synth + přehrávání vlastních tracků.
- `engine/ModelLoader.js` — načítání `.glb` modelů před hráče s převodem textur na pixelové a PS1 jitterem.
- `scenes/LiminalDemo.js` — startovní liminální demo mapa; tady můžeš přidávat další místnosti pomocí `addBox(...)`.
- `server.py` / `START_ENGINE.bat` — nulová instalace, běží na Pythonu 3.
