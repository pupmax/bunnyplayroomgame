# Present Catch - Bunny & Puppy's Christmas Game

Plain HTML5 canvas, no build step, no dependencies. Open `index.html` through any static web server (audio and fonts need http, not file://).

    cd present-catch && python3 -m http.server 8000     # then open http://localhost:8000

## How to play
Puppy on the roof throws presents. Drag (or tap) left and right to move Bunny under them.
- Present +10, golden present +20 (double), coffee cup +50 with a sip pose and a "SIP! +BONUS" sticker.
- Bunny is never hit by anything. A dropped present is a miss; three misses end the game. A dropped coffee is harmless.
- **v2 complications** (Bunny is still never hit; only 3 missed presents end the game; fall speed is unchanged from v1):
  - **Coffee energy meter, from 20 s:** a steaming-cup bar drains full to empty in 30 s. Below 30% Bunny is sleepy (droopy ears, zZz, slow floaty movement). Catching a coffee refills it. Tired Bunny gets coffee dropped more often.
  - **Sneaky Puppy, from 35 s:** he runs along the roof between throws and does FAKE! throws (nothing is thrown). From 50 s he also throws two presents in a row (x2), from 70 s three (x3), spread far apart.
  - **Ice patches, from 50 s (a second one from 85 s):** on ice Bunny can't brake; she slides 86-140 px past where you meant to stop (WHEE!). The patches move to a new spot about every 15 s.
  - Debug: add `?skip=60` to the URL to start a round at 60 s of difficulty, `&energy=0.25` to set the starting energy.
- The fall speed and throw rate rise gently over time. Best score is saved in localStorage (`presentcatch.best.v1`). Music on/off saved in `presentcatch.music.v1`.

## Deploying (same pattern as the other Bunny Playroom games)
The existing games live in the GitHub Pages repo `pupmax/bunnyplayroomgame`, each in its own subfolder (`tail/`, `linye/`, `ruby/`, `test/`). Add this game as a NEW subfolder, touching nothing else:

    git clone https://github.com/pupmax/bunnyplayroomgame.git
    cp -r present-catch bunnyplayroomgame/present-catch   # copy this folder as-is (do not copy tests/ or art_raw/)
    cd bunnyplayroomgame && git add present-catch && git commit -m "Add Present Catch" && git push

It would then be live at https://pupmax.github.io/bunnyplayroomgame/present-catch/ (about a minute after the push). Paths are all relative, so the subfolder name does not matter.

## Files
- `index.html`, `game.js` - the whole game (logical size 720x1280, canvas 1080x1920, 60 fps, ~0.2 ms CPU per frame)
- `img/` sprites + background (v2 adds bunny_sleepy.png), `audio/` SFX and music loop, `fonts/` woff2 fonts
- `../tests/fullround.py` - Playwright round test (title, play, catch, golden, coffee sip, dropped coffee, 3 misses, game over, music toggle, play again, best-after-reload, fps)
- `../cut_sprites.py` - chroma-key cutter for the generated sprite sheets (`../art_raw/`)
