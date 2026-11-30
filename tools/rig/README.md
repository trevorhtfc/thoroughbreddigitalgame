# The stills and film rig (30 Nov 2026)

How the race view is checked without a graphics card: headless Chrome drawing in software (SwiftShader), the page
served from this repo, and the CDN's copy of three.js answered from an npm copy. Slow (a second or more a frame) but
exact, and the pictures are the game's own.

Set up once: `pip install playwright` (Chrome at /usr/bin/google-chrome), and in this folder
`npm i three@0.170.0 es-module-shims@1.10.0`.

- `shot.py out.png "<page>?still=1&..."`: one still. `--js "..."` runs something in the page first and prints the answer.
- `sheet.py out.jpg COLS WxH "label|url" ...`: many stills on one contact sheet (four at a time). A url may end
  `@@t,eff` (horse studio: `window.__set(t, eff)`) or `@@<javascript>`.
- `film.py out.mp4 "final-furlong.html?still=1&t=..." --frames 90 [--strip 8]`: a film of stepped stills
  (`window.__advance`), and with `--strip` a row of its frames to look at. `RV_PORT=...` to run two at once;
  `RV_ROOT=<a frozen copy>/race-view` to film one version while editing another (`git worktree add`).
- `play.py "final-furlong.html?..." 20`: plays the page live for 20 seconds and prints any errors.

Useful addresses: `horse-studio.html?still=1&horse=v2&view=side|front34|back34|hhead|hface|cloth|low|jside...&coat=0..4
&seed=N&eff=0..3&v=<m/s>&tire=0..1&mud=0..1&salute=1&flip=0|1&life=0&lifeoff=mane,tail,...` and
`final-furlong.html?still=1&quality=high&race=1m4f&runners=12&seed=3&going=Heavy&t=<seconds>&near=<runner>,<ahead>,<side>,<height>,<fov>`.
