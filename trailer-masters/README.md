# Thoroughbred trailer: full-size masters (24 Nov 2026)

Pushed from the original trailer chat's workspace (`/home/claude/mkt`), so the HD master can be finished in another
chat. This is the cut as it stood on 22 Nov at 01:00 ("cut 26": the third score cut to the marks, the whole narration
re-recorded, the race commentary, the auctioneer). Nothing here was re-made except the no-subtitle scenes.

Fetch just this branch: `git fetch origin trailer-masters` then `git checkout trailer-masters` (it has its own history,
separate from `main`, so it doesn't pull in the game).

## 1. The full-size film: `film/`
- `final.mp4` is 1080x1920, 30 fps, H.264 (about 6.7 Mbps) with AAC sound, 2:12.7. At 114.5 MB it is over the 90 MB
  limit, so it is **split losslessly in two**: join with
  `cat film/final.mp4.part00 film/final.mp4.part01 > final.mp4` (Windows: `copy /b final.mp4.part00+final.mp4.part01 final.mp4`)
  and check it against `film/final.mp4.sha256`.

## 2. The scene files: `scenes/`
- `s00.mp4` … `s23.mp4`: every scene, 1080x1920, 30 fps, H.264 crf 18, subtitles burnt in (as in the film).
- `scenes.txt`: the order, each scene's name, start time, length and frame count, and what it shows.
- The scenes join end to end with no gaps; any crossfade is already inside the earlier file.

## 3. The same scenes without subtitles: `scenes_nosub/`
- Re-rendered on 24 Nov with exactly the same code and settings, only the subtitles switched off
  (`NOSUB=1 python3 v26.py render …`). Same names, sizes, lengths and frame counts as `scenes/`.
- The big words (BREED, BUY, TRAIN, NOW / THE NEXT GENERATION…, TO THE RACES, the gold title, the result card)
  are part of the pictures and are still there; only the narration subtitles are gone.

## 4. The sound: `sound/`
`sound/stems/` holds each part on its own. Every file starts at 0:00 and runs the full length of the film (132.733 s).
- `score_alone.wav`: the music as it sits in the film (already turned down under the voices).
- `narration_alone.wav`: the narrator (Jase), every line in place.
- `commentary_alone.wav`: the commentary: the two distant calls over the paintings, the two distant fragments over the
  courses, the final-race commentator and the auctioneer in the room.
- `game_sounds_and_effects_alone.wav`: the game's crowd, hooves, stalls and finish roar (stepping back under the
  voices, as in the film) plus the edit's own effects (whooshes, hits, card flips, gavel, taps, heartbeat, shutter).
- `final_mix.wav`: the whole film's sound (16-bit).

The four stems are 32-bit float WAVs. Each is already scaled by the final mix's one fixed gain (+2.36 dB), so together
they add up to `final_mix.wav`, apart from its last true-peak limiting. Because nothing is clipped, the narration
peaks at about 1.1 and the game sounds at about 1.24 of full scale: turn them down a little before saving as 16-bit.

`sound/originals/` holds the original recordings:
- `music/score_b3.mp3`: the score as Runway made it (131 s). `music/score_b3_cut.wav`: the same cut to the film's
  marks (score_cut3.py), before any ducking.
- `voices/`: `full22.mp3` (the whole narration in one take; `full22_segs.json` gives each line's start and end in it,
  in the order of `vo_lines.json` key "full22"), `titleA.mp3` ("And home, to the Thoroughbred."), `comfin22.mp3` (final-race
  commentator), `comdist22.mp3` (distant fragments), `auct22.mp3` (auctioneer), `calls2.mp3` (the two gallery calls).
- `game_sounds/`: `off`, `finish`, `crowd-murmur`, `crowd-excited`, `gallop`, `middle` (.mp3) and the game's
  `sounds.json`.

## 5. The scripts: `scripts/`
`v26.py` (the cut), `mix26.py` (the sound), `score_cut3.py` (the score's edit), `film_clips.py` (filming the race
clips), `card2.py`, `beds.py`, `rain.py`, and everything they import (v15–v25, opening13, paint_races, trailer*, mock_*,
story, look, layouts, hub, kit, confetti…), plus `coded.py`, `profile_sheet.py`, `script_pdf.py`, `split_vo.py`,
`pw_common.py`, `film_epsom2.py`, the fonts (`fonts/`, `fonts.css`) and their small data files:
- `data/audio/*_segs*.json`: where each line sits in each recording (v26 reads these at start-up).
- `data/paint/p1, p2, p5, p6.png`: the four gallery paintings. `data/src/my_silks.png`.
- `data/tmp_site/…` and `data/tmp_site2/…`: the game's art the scenes read (the Newmarket board and banners, the horse
  portraits, the sale ring, the card base). In the original workspace these lived in `/tmp/site` and `/tmp/site2`.

The scripts expect to live in `/home/claude/mkt/` with sound in `/home/claude/mkt/audio/`. To re-render a scene they also
need the filmed frames, which are **not** included here (about 3 GB). The folders `v26.py` actually reads, found by
tracing every scene: `frames/aa` (28 MB), `arrive48` (37), `clips` (236, included in `clips/`), `course_ascot` (6),
`off` (29), `reveal_gold_full` (472), `u11_hub` (153), `u12_day` (212), `u13_avenue` (239), `u13_day` (212),
`u13_warren` (123), `u3_stud` (189), `u4_auction` (562), `u4_stables` (131), `u5_dawn` (224), `u8_dark` (122),
`u_mares` (73). Ask the original chat for any of them.

Commands (in the original workspace): `python3 v26.py render 3,5` renders scenes 3 and 5 (commas, no spaces);
`python3 mix26.py` joins the scenes and mixes the sound; `STEMS=1 python3 mix26.py` also writes the stems;
`NOSUB=1 python3 v26.py render …` writes scenes without subtitles to `out26/nosub`.

## 6. The filmed race clips: `clips/`
Every clip in `frames/clips`, as filmed: 720x1280 JPEGs, one per frame (the edit enlarges them to 1080x1920).
`clips/camera_settings.txt` gives each clip's course, camera, start point, frame count, time step and camera
position, read from `film_clips.py`. The clips were filmed from the game's 3D race view staged locally with a filming
hook (see `claude/marketing-handover.md` in the project).
