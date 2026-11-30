# Thoroughbred Ascot: the whole game (6 Nov 2026)

The quick game, the living Newmarket map and the 3D race view, joined into one game. Owner: graphic designer, little
coding. Explain things plainly, in plain British English.

**Live:** https://claude.ai/artifact/DzPTVLUDZwPXjXp9xix512 (the old Ascot game and the living map stay up as they were).

**Branch:** `claude/thoroughbred-game` (from `claude/ascot-game-engine`). The old pieces (`ascot-game/`, `newmarket-live/`)
are untouched and still work on their own; the race view (`race-view/final-furlong.html`) is shared, with its new
game-mode dress (below).

## How it plays

The Newmarket board is home and the map of the season. Each step is a place on it: the next one is lit gold, with a
"Next" tag, a beacon and the spark running round its outline; places not open yet are greyed (their card says when they
open); places finished with get a tick. A guide in the corner always says what to do next ("Show me" opens that place's
card), and the bar's five steps (The Stud, The Sales, Training, Royal Ascot, The Result) can be clicked to find a place.

| Chapter (`phase()` in `js/ui.js`) | Season | Place | What you do |
|---|---|---|---|
| draw | Winter | The Jockey Club | The ten races are dealt onto the Jockey Club's table |
| breed | Spring | National Stud | The mares sale and the matings (`S.step` 1) |
| sales | Autumn | Tattersalls | The live auction (`S.step` 2; once you leave the stud there's no going back) |
| gallops | (later version) | Warren Hill | Training; not used for now |
| entries | May | The Jockey Club | Entries (`S.step` 3), then To the Races |
| week | June | Royal Ascot | Race week: watch each race in 3D or sim it (`S.step` 4) |
| standings | June | Royal Ascot | The final standings (`S.step` 5) |
| home | Summer | Palace House | Your title, every week you've played, the roll of honour; a new season |

Your Stables (your string and the race planner) and Palace House are open all season; the race planner is also a tab at
the Jockey Club, the Stud and Tattersalls.

**Between the steps the story moves on** (`story()` in `js/ui.js`): the sheet closes, a chapter card comes down
("Autumn · Step 2 of 5 · The Yearling Sales"), the journey is inked across the board along the roads from the place just
finished to the next (`trail()` in `src/board.src.js`, routes in `TRAILS`), a little horse trots along it, and when the 3D
life is running a procession goes by on the roads: the yearlings led from the Stud to Tattersalls, your string in your
colours walking out to Warren Hill, the horseboxes away up Fordham Road. Then the next place's card opens.

**The films** (`film()` in `js/ui.js`, files in `video/`):
- `newmarket-arrive.mp4`: the owner's map clip played backwards, from the treetops down onto the board. Its last frame is
  the board itself, so it is laid exactly over the live board as it lands and fades into it (checked: within half a
  pixel). Played on the first arrival of a visit and on the way home from Ascot.
- `ascot-arrive.mp4`: the owner's race clip with "Royal Ascot" over it (with its own sound when Sound is on).
- `cover.mp4`: the cover's loop (the Ascot game's cover video).
- All four share one grade (`tools/grade_map_clip.py` matched the map clip to the board's colours channel by channel;
  `tools/storybook_grade.py` is the "storybook" grade on the Ascot clips: softer colour, greens towards the board's
  olive, a parchment cast, a little grain, a soft vignette). Every film can be skipped.

**Race week** is at Ascot (the board is put away; the sheet sits over a still of the race clip). "Watch in 3D" opens the
race view; "Sim" gives the same result straight away. Entries can still be changed before the first race (the Jockey
Club's entries in an Ascot sheet: "Declarations").

## Horse names (30 Nov 2026)

Owner, 29 Nov: "I want the names in the game to be a lot better / realistic / varied ... in the long game you should
have the chance to auto name or create your own. In the daily challenge it is auto name only ... using the names in the
bloodlines to inform auto names"; then cities, countries, landmarks and famous people, "especially for big horses of big
stables". The owner checked the themes and the samples on the Sheet "Thoroughbred naming themes"
(https://claude.ai/artifact/5XMTGzD9LuTFUe2LU1cM5i): "happy with all of those", "put live".

- **The name maker** is `js/names.js` (`window.TBNAMES`), one file for both games, built by `tools/build_names.js` from
  `src/names/`: `engine.js` (the maker), `banks.js` (word banks for 29 themes), `parents.json` (each stallion's and
  mare's themes and words, from the owner's sheet), `famous.js` (140 historical people, none living; 61 landmarks; 98
  cities, countries and regions; the big stables' six styles and which stable has which) and `block.js` (about 450
  famous horses never given, and rude words). Edit those, never `js/names.js`.
- **How a name is made**: from the sire's and dam's themes and words (a word from each, a parent's word with a theme
  word, a theme from each, one word, a saying, "Pride of ...", "Siren's Lure" and so on), at most 18 characters, filly
  and colt words to match the sex, no near-repeats, never a parent's name, a famous horse or one already taken.
  `make({ sire, dam, sex, rnd, used, grand, style })`, `ideas(o, k)`, `check(name, used, sex)`, `styleFor(silkId)`.
  The same seed always gives the same names.
- **Big stables**: a runner of a tier 1 or 2 stable in a Group race mostly takes its stable's style (Old Masters for the
  Ballydoyle colours, Desert for Godolphin, Shadwell, the Aga Khan, Wantan 2 and Watnan, Grand Tour for Qatar, Doha and
  King Power, Royal, Legends for Juddmonte, Pioneers for Cheveley Park; any other stable has one of the six by its id).
- **The quick game** (`js/rules.js`): `nameField` names each race's rivals on a stream of its own (`seed:names:race`),
  after the card is drawn, so the card's ratings, colours and the rest are exactly as before (checked: same seed, same
  card but for the names); `SILK_IDS` gives each set of colours its id. Foals: `newName(a, b, sire, dam, sex)`, from the
  same two numbers the old namer drew, so the rest of a foal is as before. Auto names only: the foal card shows the name
  (`.fc-nm`) where it had a box to type in (that box comes back only if `js/names.js` isn't loaded).
- **The career** (`js/career/`): `rules.js` `name(sire, dam, sex)` for every horse kept in the stud book, `rname(o)`
  for one-off rivals and the season's stars (a star's colours and sex are drawn first now, so its name fits its stable);
  `core.js` `newSireName` for rivals' horses new to stud; `ui.js` `family()` for a dam's produce in the catalogue.
  **Naming your own**: until a horse first runs, and while it isn't entered, `rename(S, id, name)` changes its name
  (`nameIdeas`, `nameCheck`, `keepName`); `h.nm = 1` once chosen or kept. The horse page shows "Name her/him" (then a
  small "Change name"); the sheet has four ideas from the pedigree, More ideas, your own (checked as you type) and Keep;
  the to-do list says "Name your yearling" (`toName`).
- Checked: robots (`tools/career_test.js`, which now loads `js/names.js`) with and without the race engine, no errors;
  the quick game's card and foals in Chrome; the career naming sheet in Chrome (a famous name refused, your own taken).

## The board's morning (14 Nov 2026, branch `claude/newmarket-morning`)

Owner, 14 Nov: "leave it to early morning/sunrise and daytime without showing the actual time"; "these people standing
on horses?"; "there shouldn't really be any still horses?"; "some of the vans are still hitting buildings, horses or
each other"; "increase the horses on the gallops once it's brightened up a tad at sunrise".

- **The light** (`src/board.src.js`, "the morning"): one cycle of 250 seconds. It opens before sunrise (lamps lit, mist
  on the heath), the sun comes up over the first third, the day holds its fresh light, and the last 8% eases back round
  to the next sunrise. No dusk, no night, and no clock in the bar. Inside, time is still an hour (5.6 to 11.6) that the
  horses and horseboxes go by; `BOARD.setHour(h)` takes an hour of the morning, and the chapters' hours in `js/ui.js`
  (`CHAPTERS`) are all mornings now.
- **No painted horses left on the game's board.** `python3 newmarket-live/tools/clean_board.py --game` paints the 32
  still horses out of the paddocks and yards (a clean patch of the same grass or sand laid over each) and takes them out
  of the game's copy of the hide-behind map (`assets/newmarket/occlusion.png`). The old living map's own board is not
  touched. The arrival film (`video/newmarket-arrive.mp4`) still ends on the old painting, so its horses fade away as
  the live board takes over.
- **Moving ones in their place** (`src/life.src.js`): `ROUNDS` (ovals in the paddocks, the Tattersalls yard and lawn,
  the stable yard: loose, ridden or led), the three paddock lines turned into rounds (`loopOf`), a second horse on the
  ring. Nothing pauses any more.
- **The lads** walk at the horse's shoulder on the side nearer the viewer (`place()`): on the far side the board's
  projection drew them standing on its back. The riders themselves were always seated.
- **The gallops**: the lots come in over the board's left edge, gallop up the Gallops, wheel at the top and come back
  out along the hedge (`GALLOPS` is one round). A first lot is out from first light; from hour 6.4 (`BRIGHT`) there are
  four lots of five on the Gallops and four of four up Warren Hill (a phone: three of four, three of three). The first
  string now walks out along the Avenue instead of across the Gallops.
- **The roads are one way** (`tools/snap_van_routes.py` writes `VAN_ROUTES`): in by Old Station Road, Newmarket Road and
  Bury Road; out up Fordham Road, or down the High Street and Station Road to the Avenue. It is the way the strings
  already walked each road, so nothing meets head on. Everything goes round the roundabout's island (`roundabout()`),
  not over the monument.
- **Right of way** (`rightOfWay()`, `meets()`): a horsebox looks three seconds down its route and at where every horse,
  lad and horsebox on the roads (`ROADIES`, the processions too) will be by then, eases off and waits, or falls in
  behind a string; one horsebox on the roundabout at a time (`ZONE`); a string halts together behind a standing
  horsebox (`holdGroups`).
- **Checked** by running the board on a made-up clock without drawing (`LIFE.noDraw`, `LIFE.__state()`): over a whole
  morning, and through each procession, no horsebox came within 2 pixels of a horse or 27 of another horsebox.
  The scripts were in the session's scratch folder (worth keeping as a repo test one day).
- **Not checked on a real phone or the Mac.** About 65 to 78 horses are in sight at once on a computer (about 50 to 62
  on a phone, where each horse's animation is worked out every other frame); it was about 35 to 55 before.

## Two ways to play: today's card and the random game (13 Nov 2026, branch `claude/daily-card`)

Owner, 13 Nov: "having the daily mix or just a play a random game option is best". The cover's buttons (`paintMenu()` in
`js/ui.js`) are now **Play today's card** and **Play a random game**; once a random game is under way, **Random game**
(continue) and **New random game**.

- **Today's card** is one race card a day (the same ten races, going and fields for everyone), changing at midnight UK time (`ukDay()`). Its season number
  is made from the date and the season (`dailySeed(day)` in `js/rules.js`; Royal Ascot and Newmarket each have their own),
  kept above 1,000,000 so it can never be a random game's number (those are 1 to 1,000,000).
- **One go.** A day's card can't be restarted, and the first time it is finished its result is written to
  `tb-<season>-daily-log` (`noteDaily()`) and never overwritten. After that the cover's button shows the result and
  opens the final standings. An unfinished card from an earlier day is put away when today's is started.
- **Two saved games a season**, so starting one never loses the other: the random game in `tb-game-<season>` (as before,
  so players' saves carry over) and the daily card in `tb-game-<season>-daily` (`slotKey()`, `load(mode)`); the one last
  played is in `tb-<season>-mode`. `S.mode` is "daily" or "random", `S.day` the card's day.
- **Two numbers make a game** (`js/rules.js`). The season's number (`S.seed`) is the race card: the ten races, the
  going, the fields. That is what today's card shares. The game's own luck (`S.luck`, drawn afresh for every game and
  every player) is the breeding and buying: the mares a pile turns over, a foal, the Tattersalls catalogue, how far
  each rival will go for a lot, what an unproven stallion is really worth. Owner, 13 Nov: "the mares and foals etc
  shouldn't be pre fixed. it should work fresh for each player". Each roll comes from `luck(key)` (the game's luck plus
  what is being rolled for), not `Math.random`, so within one game a roll can't be taken again by reloading. Still
  left to the moment: how long a rival hesitates before a bid, and the board's moving life.
- The screens call a season by `seasonName()`: "Daily card, Fri 13 Nov" or "Season 123456".
- **Not built yet:** the leaderboard (stable names, scores kept on Cloudflare) and score checking. `noteDaily()` is where a
  finished daily card would be sent from.

### The race mix (14 Nov 2026)
Owner: "min 3 grp1s, 3 handicaps and then mix inbetween. also a mix of gender races ... distances being a bit less
controlled ... dont however give people trainer cards for specific races of which there are none", and "reset todays
races to align".
- `drawRaces` (js/rules.js) now keeps drawing two races a day until the card has at least 3 Group 1s, 3 handicaps
  (the Queen Alexandra, a Conditions race, doesn't count as one), 2 races in between (Group 2, Group 3 or Listed),
  2 fillies' races and 1 colts' race, and no more than 5 single-sex races. Distances are left to chance. The numbers
  are `MIX`; a meeting file can change them with `mix: { ... }`. About 1 random draw in 11 passes at Ascot and 1 in 900
  at Newmarket (it has only three handicaps, one each at the July, Cambridgeshire and Future Champions meetings, so
  every Newmarket card now has all three).
- New cards carry `S.mix = 2` (`CARD_MIX`); a saved game without it keeps the old draw, so its races never change.
- The daily seed now includes the mix, so today's card was re-dealt. A daily card saved or finished under the old mix
  no longer matches the day's seed (`dailyCurrent`) and is put aside: the menu offers the new card. No daily scores
  had been posted to the leaderboard when this went in.
- Later the same day (owner: "let's go 2"): Newmarket needs only 2 handicaps (`mix: { handicaps: 2 }`, `cardMix: 3` in
  js/meetings/newmarket.js). Its day's card was re-dealt again; Royal Ascot's was not. In 300 test cards, 95% have two
  handicaps and 5% all three. Saved Newmarket games on mix 2 keep their races.
- `cardFits` (js/team.js) now covers trainers too: a trip trainer needs a race at his trips, the Juvenile Specialist a
  2-year-old race, the Slow Burner a race open to 4-year-olds; otherwise the card isn't in the deck.

## Your colours: every player makes their own (13 Nov 2026, branch `claude/own-colours`)

Owner, 13 Nov: "let's make all new players make their own colours.. and let's also remember their colours? no selection
from the initial suite". The cover no longer offers the 54 ready-made silks to choose from (they are the opposition's).

- **The maker** (`js/colours.js`, `openColours()`): three tabs (Jacket, Sleeves, Cap), each with a colour, a second colour
  and a pattern; a big picture with its description in racing's words; "Surprise me". A player with no colours yet is
  brought to it before their first game (`needColours()` on the cover's play buttons), then carries on into the game.
- **The templates and the palette** are in `race-view/silks-paint.js` (staged to the site's top folder and loaded by both
  the game and the race view): the owner's 25 jackets, 12 sleeves and 10 caps, then the extra patterns (sash, halved,
  inverted chevron, panel, three spots; cuffs; halved, four spots, peak), and twelve colours read from his 54 silks
  graphics (the ten most used, plus green and orange). Its pattern rules are `tools/silks/make_silks.py`'s line for line
  (checked: all 56 patterns give identical masks), so **a pattern changed in one must be changed in the other**.
- **Remembered** in the browser under `tb-colours` (one set for every game and both seasons): `setColours()`, `MY`,
  `hasColours()` in `js/rules.js`. `mySilkN()` is `MINE` (-1) once a player has colours; `silkImg(MINE)` is their picture.
  `SilksPaint.encode()` gives a short text for a set (e.g. `j5.1.4-s6.0.5-c6.4.1`), kept with a finished daily card for
  the leaderboard to show.
- **The menu picture** is drawn in the owner's diagram layout (`SilksPaint.icon()`: the strip on the left the sleeves,
  the half circle at the top the cap, the rest the body), so it sits beside the 54 in the racecards and results.
- **In 3D**: the race view is sent the colours' description (`silkSpec` on your runner) and `race-view/horse-v2.js`
  paints the jockey's texture from it (`SilksPaint.texture(spec, 1024, "v2")`); the board's string of horses
  (`js/life.js`, the v1 layout) and your banner on the road to the races (`flyOwn()` in `src/board.src.js`) take them too.

## The leaderboard: the standings and your position on the home screen (14 Nov 2026)

Owner, 14 Nov: "the game should now show the leaderboard on the home screen and your position". Name only, no password.

- **The server** is `server/worker.js`, a small Cloudflare Worker in the same project as the game (`wrangler.jsonc`:
  `main`, and the D1 database `thoroughbred-leaderboard` bound as `DB`; its tables are `server/schema.sql`, already made).
  It answers only `/api/...`; every other address is one of the game's files, as before.
  `POST /api/player` registers a stable name (one stable per name, 3 to 20 letters, a short list of rude words refused),
  `POST /api/score` posts a finished game, `GET /api/board?season=&view=today|yesterday|best&id=` gives the standings
  and where this player is. Order: most prize money, then most wins, then whoever finished first.
- **Who you are** (`js/leaderboard.js`, `tb-player` in the browser): an id and a secret the browser makes up, and the
  stable's name. The server keeps only a hash of the secret, so nobody else can post under a name. The name is asked
  for with the colours (the maker, `js/colours.js`); a player who made colours before the leaderboard came is asked on
  the home screen's panel.
- **What is sent:** today's card when it is first finished (`noteDaily()` in `js/rules.js`; the server keeps the first
  finish for a day and accepts only today's or yesterday's date), and every finished random game (`addWeek()`), which
  counts for the best-ever board. A game that can't be sent waits in `tb-outbox` and goes the next time the game opens.
- **The boards**, one set per season: Today, Yesterday, Best ever (every stable's best game, daily or random). The
  home screen's panel (`#menuBoard`, `lbPaint()`) shows the top five and your own row, with "Show all"; the final
  standings have a line saying where you finished (`#lbLine`, `lbResult()`).
- **Where the server can't be reached** (no signal, or the game opened somewhere without it, such as the claude.ai
  preview) the game plays as before and the panel says the leaderboard can't be reached.
- **Testing it:** `python3 game/tools/stage.py dist`, `npx wrangler d1 execute thoroughbred-leaderboard --local --file
  server/schema.sql`, then `npx wrangler dev --local` runs the game and the server together with a scratch database.
- **Honest limits:** the game runs in the player's browser, so a score is what the browser says it is; the server
  checks only that it is sensible. Clearing the browser's storage makes a new player (the old name stays taken). A
  name can't yet be carried to a second device.

## How to play: the steps off the cover, onto their own page (14 Nov 2026)

Owner, 14 Nov: the cover's four steps were out of date ("you now have more steps"); "sack off the steps thing here ..
and move that to the next page as more of an instructions piece integrating the team cards etc as well".

- The cover's numbered steps (`.menu-how`) are gone; in their place a **How to play** button (`#menuHow`).
- **The page** is `js/howto.js` (`openHowTo()`), styles `.ht-*` at the end of `css/game.css`: eight steps (the draw,
  draft your team, the National Stud, Tattersalls, Warren Hill, entries, the races, the prize money), each with its window
  onto the board (`BOARD.paintPic`, the place's own `pic`, a little wider) or the racecourse still, its place and time of
  year from `CHAPTERS`, and a note of which team card comes into play there (owner at the stud and sales, trainer on
  Warren Hill, jockeys at entries). The team step shows a fan of an owner, a trainer and a jockey card in their Gold,
  Silver and Bronze frames. Then a word on today's card and the random game.
- Its numbers come from the rules (`START_BUDGET`, `OFFER_SIZE`, `TEAM_POINTS`, `TITLES`, each season's words), so a
  change there shows here too. Words written into it by hand (what each card kind does) need updating by hand.
- **When it shows:** by itself the first time a player presses Play today's card or Play a random game (before making
  their colours; `needHowTo()`, remembered as `tb-howto-seen`), and any time from the cover's button or Palace House
  (where it replaces the old "How the season goes" list, which had gone out of date).

## The money tumbling out of your budget (14 Nov 2026)

Owner, 14 Nov: "a more visible tumbling of the budget. The money should graphically drop from the budget to put into
perspective for the players how much they are spending".

- `js/tumble.js`, called from `ledger()` in `js/accounts.js`, so every payment and refund shows (mares, stud fees,
  yearlings, a Private Sale, a mare sent back, a vet's report). Styles `.tb-*`, `.t-meter` at the end of `css/game.css`.
- Every budget figure on screen is marked `data-budget` (the top bar's money, a sheet footer's "… left", the auction's
  "Budget"). The one the player can see (nothing in front of it) counts down to the new figure; the amount drops out of
  it as a price tag saying what share of the starting budget it was; sovereigns, and banknotes for a spend of 4% or
  more, tumble out and fall away, more for a bigger spend; and a slice of the gold budget meter under the top bar's
  money, the size of the spend, breaks off and drops. A refund counts up and its green tag rises into the figure.
- If no budget figure can be seen (the foal's card, a film), the tumble waits until one can: a stud fee falls as the
  foal's card closes. Payments made together fall as one. "Reduce motion" gets just the figure and the tag.

## One look

`css/game.css` on top of the house style (`css/components.css`, the Ascot game's styles). Taken from the board: its
parchment (with a whisper of paper grain), bottle and sage greens, gold for what's lit, chosen or next, ink for the trails,
Crimson Pro (an engraved serif, like the board's own lettering) for titles, Jost in spaced capitals for labels, Nunito
for reading. A place's screens open as a cream sheet over the dimmed board, headed by a window onto that place on the
board, its medal and its name. The cover, the films, the sheets, the race view's panels and its finish all use the same
colours and type.

## The race view's glow-up (game mode only; `race-view/final-furlong.html`)

The race itself (the engine, the timeline, the cameras, the models) is unchanged.
- **The storybook finish**: the clips' grade as a CSS filter on the 3D picture (`saturate(1.15) sepia(.25) hue-rotate(-12deg)
  brightness(.96) contrast(.935)`, fitted in the browser to `storybook_grade.py`), and a soft vignette. Costs almost
  nothing (the browser does it as the picture goes on screen). Controls → Finish: Storybook or Plain 3D (remembered).
  On its own the page is unchanged; `?finish=story` shows the storybook finish there too.
- **The racecard** before the off (race, day, grade, trip, conditions, going, runners, prize; your runner, stall and
  running style) and **the result** after the line (the first four with their silks and margins, your horse's place and
  prize, Watch the replay / Back to the racecard / Next race). In the game the show ends on the set piece after the race,
  with the result up, instead of going round again.
- **Weather and ground by the going** (14 Nov): the day's going sets the race's weather (Heavy grey and flat, through
  to Quick as a summer's day), how much turf the field throws up (heavy clods on soft ground, a little dust on quick)
  and how the turf wears where they have run. Details: `claude/weather-and-ground-handover.md` in the project.
- **Panels in the game's dress** (Crimson Pro, gold hairlines); the controls start tucked away for a clean TV picture
  (the Controls button brings them back); the v1/v2 horse switch is hidden.
- **The course by name**: the view reads `assets/course/<course>.json`, `-view.json`, `-stalls.json`, `-standards.json`
  for the course the game names (its meeting's), `?course=` on its own, Ascot by default.

## Built for more meetings and courses

- **A meeting is data**: `js/meetings/royal-ascot.js` (its course, days, races a day, the race pool with grades, distances,
  ages and sexes, the grades' rating bands and prizes, field sizes, the goings to draw from, which race in the course's
  view file each trip uses, the titles). Another meeting is another file of the same shape; set `window.MEETING_ID`
  before `js/rules.js` loads to play it. The saves are kept per meeting (`tb-game-<meeting>`, `tb-<meeting>-history` …).
- **The rules have no screens in them**: `js/rules.js` (breeding, the mares sale, the Tattersalls catalogue and the rival
  buyers, the card drawn from a seed, eligibility and race-day ratings, fields for the race engine, race running and
  results, save and load). Checked identical to the Ascot game's for ten seeds (cards and foals). The long game or
  another engine can take it as it is.
- **The opposition is random** and drawn in one place (`makeCard` → each race's `opp`, `fieldFor`): real horses from real
  races can be slotted in there later.
- **Still Ascot-specific**: the race view's scenery (the stand, the dressing, the bake) is Ascot's and is loaded by name in
  `final-furlong.html`; a new course needs its scenery listed in its view file, its course files built by
  `tools/course/`, and its stand assembled from the stand kit.

## Prices (owner, 6 Nov: apply the proposed change)

Blue-blooded mares £50,000 → **£95,000**; the rivals' heat for Book 1 1.45 → **1.3**, Book 2 1.15 → **1.1** (`PILES`,
`BOOK_HEAT` in `js/rules.js`). Average cost by peak rating (60 cards, `tools/cost-by-rating.js`):

| Peak rating | Bred, before → now | Bought, before → now |
|---|---|---|
| 100–109 | £140k → £151k | £207k → £192k |
| 110–119 | £186k → £217k | £307k → £281k |
| 120+ | £213k → £256k | £418k → £367k |

Strategy harness (30 seeded seasons each, `tools/harness.js`), average prize money, before → now: Breeder £239k → £210k;
Buyer £25k → £50k; Balanced £148k → £141k; Cheap and wide £39k → £55k; All-in on quality £165k → £183k; Card-aware planner
£259k → £294k. Breeding is still the cheaper way to a top horse, but buying is now a real option.

## Owner's polish round (6 Nov, after a full play on phone and Mac)

- **The map is calm.** It always fills the window (full bleed) and never pulls back past its edges. Picking a place
  glides it a little towards it with the slightest zoom (`cameraFor()`, `ZOOM` in `src/board.src.js`); moving on eases
  back to the whole board, glides towards the next place and gives it a gentle pulse. No tilt. Only the next place
  moves (its glow and ring, slowly); the others sit still. The inked footsteps and the little horse are gone.
- **One box at a time.** No separate chapter box (its words are on the guide and on the place's card); the guide
  steps aside while a card is open; cards and sheets fade in rather than grow.
- **No training step for now.** Warren Hill shows "Coming in a later version" (`CHAPTERS.gallops` and the gallops
  sheet are kept for then). After Tattersalls you go straight to entries at the Jockey Club; 2-year-olds are developed
  at the foal reveal or on the entries screen. The bar's step 3 is "Entries".
- **The race film leads into race day.** "Go to Royal Ascot" plays the Ascot film at once (in the same tap, so it has
  its sound), straight into race week. The film of the board leaving is gone.
- **The race view's dock** (game mode): every runner in the owner's own graphic silks (`img/silks`), with its price
  and its race-day colour card as a band along the foot of its chip (black, red, yellow, blue, as in the board game;
  `marketFor()` in `js/rules.js`: the figure is rating, less 5 a step off its trip, plus or minus the going; a horse 5
  better is about twice as likely; a bookmaker's margin; the usual ladder of odds). Your price and card on the
  racecard too. The racecard sits above the controls when they're showing.
- **Lighter on a Mac:** a fourth quality level, Lightest, that Auto can drop to, and Auto judges every 1.25 s.
- **Phones ("lite", set in the page's head on touch screens):** no blurred glows; the board at 30 frames a second and
  off under a sheet; the foal card without its SVG filters; the board's horses on 512-pixel textures.
- Still to do: the crowd and the race graphics (owner wants another pass), the race view's smoothness on the owner's Mac.

## Checked by a second pair of eyes (6 Nov)

An independent read of the shell found no runtime errors and eight flow bugs, all fixed and re-tested:
- a fresh season from the cover now closes whatever was open (it used to leave race week open on the new season);
- leaving the page while changing entries at Ascot brings you back to race week, not to Newmarket;
- no developing horses once you're at Ascot;
- an auction win is yours (and saved) the moment the hammer falls; leave the page mid-auction and that lot has gone
  through the ring without you;
- the draw can't run twice; the stud's confirm is off while a mare or foal is waiting;
- you can always leave Tattersalls, even with no horse (no dead end);
- the race view's "didn't load" note goes if the view turns up late.

## Files

| File | What it is |
|---|---|
| `index.html` | The page (built from `src/index.src.html`). |
| `js/meetings/royal-ascot.js` | The meeting, as data. |
| `js/rules.js` | The rules and the state (no screens). |
| `js/board.js` | The Newmarket board (built from `src/board.src.js`: places, cards, states, trails, the day, mist, smoke, lamps, clouds, banners with your own colours on the last one, the sounds). `window.BOARD`. |
| `js/life.js` | The 3D life on the board (built from `src/life.src.js`; three.js). `window.LIFE.procession(kind)`. `?nolife=1` leaves it out. |
| `js/ui-parts.js` | The screens' pieces, from the Ascot game: stallion and mare cards, mares sale, sale ring and live auction, horse cards, planner, entries, race week, final standings, the animated horse card, the race view's frame. |
| `js/ui.js` | The shell: chapters, place states and cards, the guide, sheets, the story, films, the cover, clicks, start-up. |
| `css/components.css`, `css/game.css` | The house style and components; the game's look and the shell. |
| `card.html` | The animated horse card (from the Ascot game). |
| `img/` | Portraits, silks, card base, the sale ring, the cover still, the Ascot still. |
| `video/` | The four films. |
| `assets/newmarket/` | The board and what the board needs (occlusion, chimneys and windows, banners, silks for the banners). |
| `src/` | Sources for the built files, plus `sites.json` (the places' outlines), `icons.json` (game-icons.net, CC BY 3.0) and the horse mark. |
| `tools/build.py` | Builds `index.html`, `js/board.js` and `js/life.js` from `src/`. Run after changing anything in `src/`. |
| `tools/build_names.js` | Builds `js/names.js` (the horse name maker) from `src/names/`. Run it, then `tools/build.py` and `tools/build_career.py`. |
| `tools/stage.py` | Gathers everything the published game needs (250 files, about 35 MB) into one folder, escaping non-ASCII characters. |
| `tools/grade_map_clip.py`, `tools/storybook_grade.py` | The films' grades. |
| `tools/harness.js`, `tools/cost-by-rating.js` | Balance checks (load into the page). |

## Publishing

`python3 game/tools/stage.py <dir>`, then publish `<dir>/index.html` as the artifact with every other file in the folder
as its `files` (one publish takes 255 files and 64 MB; this is 241 files and 35 MB). To update, republish to the same URL.

## Checking

Serve the staged folder (`python3 -m http.server`) and play it in a browser. On a machine without a graphics chip, add
`?nolife=1` (the 3D life on the board is very slow in software rendering, though fine on a real graphics chip). In the
console: `__setHour(6)` sets the time of the morning on the board (5.6 before sunrise to 11); `LIFE.__advance(10)` moves a procession on 10 seconds.

## 7 Nov 2026: the new look and a faster race view in the game (version 7)

**Branch now `claude/race-look-options`** (it sits on top of `claude/thoroughbred-game`; nothing to merge back the other
way). Published as version 7 of the live game.

- **The race view carries the finish study's look**: the dressed terraced stand (pastel doors and balusters, striped
  awnings, flags), the skittle crowd with about half the gents in black tops and tails, crisp mown lanes, beige ground
  beside the track, the Ascot rail, soft warm light. The leafy trees stay (owner preferred them to the clay ones).
- **The finish camera holds on the winning line** once the winner is past the post, so the placings are seen crossing.
- **No time of year** on the labels (the chapters' seasons are no longer shown).
- **Garbled text fixed at the source**: the published scripts carry no charset, so a Mac read "·" and "⚥" as
  "Â·" and "âš¥". `tools/stage.py` now writes every non-ASCII character as an escape.
- **Faster on every machine** (details: `claude/race-view-performance.md`): the storybook grade is drawn in the shaders
  instead of a CSS filter (same colours); while a race plays the game hides everything under it and the board's loop
  rests (`body.watching`); ground and sky painted once; no multisampling on Low and Lightest; Auto remembers its level
  per browser and drops under 40 fps; a light horse for horses small on screen; shaders compiled before the off.
- **Diagnostics**: press **D** during a race (or open the game as `…#debug`): frame rate, draw calls, triangles,
  pixel ratio, picture size, edges, shadows, script time by part, memory, the graphics chip's name.
- `tools/stage.py` now gathers 250 files, 35 MB (adds `looks.js`, `stand-styles.js`, the skittle crowd, the turf grain
  and the light horse; leaves out the clay trees).

## 7 Nov 2026 (afternoon): the owner's phone playtest

**Branch `claude/playtest-fixes`**, from `main`; merged into `main` for the live site (Cloudflare).

- **Phones**: the game page had no doctype, charset or viewport, so on the live site a phone drew the desktop layout
  shrunk down, in quirks mode (the programme in five tiny columns, the draw's deck over the cards, the toast over the
  stud's footer). `src/index.src.html` now starts with them. The draw's deck has its own space at the foot of the table;
  the toast sits above an open sheet's footer (`--foot-h`, measured in `ui.js`).
- **The board holds still behind a sheet** (programme, stud, sales...): no ticking map underneath (`board.src.js`,
  `life.src.js`).
- **The race view's Look and Stand menus are out of the game** (switching reloaded the view and stuck on the loading
  screen; the game also re-sends the race whenever the view says it's ready). They live on the style review page.
- **The crowd's hats**: far-off figures no longer simplified into black cones.
- **The 2m4f (Gold Cup) starts on the straight course**, 1334 m out, runs past the stand and once round
  (`tools/course/place_stalls.py` `onStraight`; the engine meets no bend until the post; the view's `railAt`).
- **Cameras**: tracking shots frame the horses within about 8 lengths of the leader (less on a phone held upright),
  so a strung-out field no longer pulls them wide on the bends; a new **drone** camera over the turf down the round
  mile's chute (its tracking car was in the hedge) and just past the post (the look-back camera had the field behind
  the carnival's terraces); the grandstand camera only from 600 m out on the round course (before that the carnival
  hides the home bend); a gentle steady zoom out over the last 220 m.
- **Before the off**: a low drone glides along the stand while each runner is announced (number, colours, name, price),
  with Skip; then the racecard. **Commentary**: a line at a time, written from the engine's events and the timeline.
- **Course**: a paler cut strip across the track at the winning line, fainter ones at each furlong of the straight;
  the far (carnival) rail at the finish filled with crowd.
- **Style review page** (`race-view/styles.html`, live at `/styles.html`): every look, stand and tree style side by
  side with pictures (`race-view/assets/styles/`), each opening the real race in that style, plus mix and match. The
  owner picks one of each; then the game is set to those and the others removed.

### 7 Nov (later): the owner's choices and second round of notes

**Branch `claude/playtest-fixes-2`**, merged into `main`.

- **Chosen style:** today's leafy trees and today's stand, with a **fresher light** between the storybook grade and
  the "model maker" look: the grade is now saturate 1.02, sepia .07, hue -5, brightness 1.04, contrast .95 (was 1.15,
  .25, -12, .96, .935), the sun less orange, the sky's horizon less peach (`FRESH` in the race view; `?grade=`,
  `?suncol=`, `?skyh=` try others). The style review page is no longer published (still in the repo).
- **Smooth clay stand**: the baked light maps (stand, site pieces, finish) smoothed island by island and their gutters
  filled (`tools/course/smooth_lightmaps.py`, untouched bakes in `race-view/assets/baked/raw/`): no grain, blotches,
  brick-like banding or flicker.
- **Trees**: the belts get an understorey (each belt tree's light crown squashed low under it), so no sky between the
  hedge and the crowns.
- **Home bend**: the carnival path no longer runs across the turf in the baked ground (`tools/course/fix_ground_path.py`).
- **Finish camera on a phone held upright**: zoom ranges open up on narrow screens and the grandstand camera keeps just
  the leaders, so the winner is seen crossing the line.
- **Before the off**: one card of the whole field (stall, colours, name, price; your runner picked out) over a still
  aerial from behind the carnival across the track to the stand, with "To the start" (it goes by itself after 7 s plus
  0.6 s a runner). The race view's own races get names and prices too.

## 7 Nov 2026 (evening): the owner's run-through list

**Branch `claude/run-through-fixes`**, from `main`; merged into `main` for the live site.

- **The opening film wobbled.** The map clip (`video/newmarket-arrive.mp4`) had an uneven cadence: every few frames the
  zoom jumped further than the frames either side (measured frame to frame), so the descent juddered. It's now steadied
  (each frame re-warped onto a smoothed camera path, `tools/steady_film.py`, run on the original clip) and
  interpolated to 48 frames a second; its last frame is untouched, so it still lands exactly on the board. In `film()`
  the film's framing now moves only when a new frame of the film is shown (`requestVideoFrameCallback`, with a
  transform), so the picture and its frame move together.
- **The strip at the top on a phone.** On a tall screen the clip's last frame doesn't reach the board's top and bottom
  edges (about 24 px each), and the film covered the top bar, which then appeared as a dark band that "loaded later".
  A film that lands on the board now plays under the top bar (`.cine.under-bar`), the board shows through wherever the
  film doesn't reach (instead of the dark backing), and the drifting clouds along the top fade in after the film
  (`body.filming #wisps`) rather than popping in.
- **Horseboxes off the roads.** The vans' routes came from hand-placed road lines that ran up to ~15 px off the painted
  roads (onto verges, a front garden, the grass by the Stud's lawn), and keeping left pushed them further. Now
  `tools/snap_van_routes.py` finds the painted road surface on the board and slides each main road's line onto its
  middle (writes `VAN_ROUTES` into `src/life.src.js`; run `tools/build.py` after). The lane from the stables past the
  Jockey Club is a faint track and stays as drawn. Bury Road's end now follows the road off the top of the board.
  Vans keep left by 4 px (was 6). Walkers and the strings still use the hand-placed lines.
- **The crowd** in the race view is calmed right down (owner: keep it minimal so the figures draw less attention): no
  hopping on the toes, a barely-there sway, a slow lean in as the leaders pass, and only a few hats lifted, slowly.
- **Coming from the back**: see `race-engine/README.md` (7 Nov): held-up horses wait longer and finish stronger, and
  leaders who kick for home can empty before the post.
- **Prices against the colour cards** (owner: reds shouldn't be 20/1). The card comes from the race-day figure against
  the race's bands (rating, less 5 a step off its trip, plus or minus the going, so the ground does count); the price
  came from the horse's chance in the whole field, so a red in a strong field could be 20/1. `marketFor()` in
  `js/rules.js` now keeps every price inside its card's range (`CARD_ODDS`): black about evens to 4/1 (odds-on only
  for a strong favourite), red 5/1 to 10/1, yellow 11/1 to 20/1, blue 25/1 and longer. The horses on one card are
  spread across its range in the order of their chances.
- **The v2 horse and jockey are now the race view's horse** (owner: the boots matched the horse and the shoulder patch
  was back; "I thought we developed a better horse/jockey model"). The game had still been showing v1, whose colours
  were painted through a texture mask that leaks. v2 (`race-view/horse-v2.js`) has black boots and no leaks;
  `?horse=v1` brings back the old one. `tools/stage.py` now ships `assets/model-v2/` and `assets/silks-3d-v2/`
  (about 5.4 MB more). On Low and Lightest more of the field uses v2's light horse.
- **Trackside boards** stand 0.8 m higher on longer legs, so "Thoroughbred" reads over the rail; the understorey
  behind them (the fill between the hedge and the trees) is no longer one flat green but a mix of dark greens round the
  hedge's own colour.

## The Race Lab (9 Nov 2026): `lab.html`

A bench for testing and fine-tuning the race engine, linked from the foot of the cover ("Race Lab · test the race
engine") and at `/lab.html`. It runs the game's own engine (`assets/engine/engine.js`) on the game's Ascot course files.

- **Set up**: any mix of the 11 Ascot courses and distances and the 5 goings; level races or handicaps (marks); a list of
  horses with every racecard field (rating, mark, running style, flexibility, temperament, best trip, goings it likes,
  jockey level, riding instruction, colours), filled up with random opponents to a field size and rating range if wanted;
  random draw or as listed. "Horses from my game" brings in the stable from the saved game on that device.
- **Compare**: the starred horses run every riding instruction, running style, temperament, flexibility, jockey level or a
  range of ratings. Race r of every combination uses the same seed, opponents and draw, so settings are compared on
  identical races.
- **Engine numbers**: about 20 of `settings.json`'s numbers in plain words (ground, trip, form, pace levels and what makes
  them, run-of-the-race boost, final sprint, kick point, missing the break, slipstream, traffic). Tuned for the lab only;
  each test keeps its numbers and a short "rules version" code (a fingerprint of the settings it ran with).
- **Results**: headline figures (top-rated wins, lowest-rated wins, pace mix, margins, time against par, missed breaks,
  traffic), a break-down table (any two of 20 ways to split: horse, compared setting, course & distance, going, pace,
  style, ridden as, ground points, trip steps, draw third, rating rank, form on the day …; win %, wins against a fair share,
  top 3 %, average place, lengths behind, traffic), and every race with its full result and events or **Watch in 3D**.
- **Records**: every test kept in the browser (IndexedDB `tb-race-lab`), side-by-side comparison, and spreadsheets (CSV,
  one row per runner per race with every figure; or of every test at once). "Copy summary" gives a text summary to paste.

Files: `lab.html`, `css/lab.css`, `js/lab.js` (the page), `js/lab-worker.js` (runs the races in the background, several at
once). Races are rebuilt from the test's seed when needed, so only the figures are stored. The race view takes two new
optional fields from whoever opens it: `handicap` and `settings` (the lab's tuned numbers), so a lab race watched in 3D is
exactly the race tested (checked: the view's order matched the lab's for level and handicap races, tuned and not).

## Two seasons: Royal Ascot or Newmarket (10 Nov 2026)

The cover now offers two seasons (owner, 10 Nov). Both are 10 races and share everything before the racing (the draw,
the National Stud, Tattersalls, entries at the Jockey Club, the 3D race view):

| | Royal Ascot (`js/meetings/royal-ascot.js`) | Newmarket (`js/meetings/newmarket.js`) |
|---|---|---|
| Races | 2 a day over 5 days, from the Royal Ascot programme | 2 at each of 5 meetings: Craven (Apr), Guineas (May), July Festival (Jul), Cambridgeshire (Sep), Future Champions (Oct), from the 36-race Newmarket list |
| Courses | Ascot | Rowley Mile and July Course (each race names its course) |
| Runs per horse | Once | Once per meeting, at every meeting it qualifies for (`runsPerMeeting: 1`) |
| Going | One per day | One per meeting |
| Titles | Royal Ascot Champion … Paying Guest | Newmarket Champion, Leading Owner, Classic Force, Newmarket Winner, Heath Walker |
| To the races | The Ascot film | No film: the racecourse is on the board; race days sit over a Rowley Mile still (`img/newmarket-still.jpg`) |

- **Choosing**: the switch at the top of the cover; the choice is remembered (`localStorage` `tb-season`) and
  `?season=newmarket` or `?season=royal-ascot` opens one. Switching reloads the page into the other season.
- **Each season is its own game**: its own save (`tb-game-<id>`), history, best week/season, roll of honour and titles,
  so the leaderboard (still to come, with Firebase) will be one table per season.
- **The words** each season uses on screen are in its meeting file (`words`); the rules read courses per race
  (`courseOf`, `courseFile`, `viewKey`, `onStraight` in `js/rules.js`) and the clash rule (`clashes`, `clashFor`). The page
  loads the engine data for every course the season races on (`ENGINE.courses`).
- **Checked**: Royal Ascot plays exactly as before (same cards, results and wording); Newmarket seasons played through by
  the strategy harness and in the browser (a horse runs at up to every meeting, never twice at one; the 3D view's result
  matches the sim on the Rowley Mile).
- `js/meetings/newmarket-season.js` is the 8 Nov draft (all 36 races over the whole season), kept for the long game.
- The Race Lab now tests all three courses (Ascot, Rowley Mile, July Course).

## Your team: owner, trainer and jockey cards (10 Nov 2026, first go, branch `claude/team-draft`)

Owner, 10 Nov: "integrate owner, jockey and trainers into your team, which you draft at the start ... a draft from
bronze, silver, gold decks of each type, 6 points (gold is 3, bronze is 1); they have different skills that give you
advantages." The cards are the board game's 60 (the Thoroughbred site's CMS collection `TeamCards`), turned into the
digital game's terms where the board's rules can't work as they are.

**The draft** (at the Jockey Club, straight after the ten races are dealt; `phase()` "team"): pick a deck (Owner,
Trainer or Jockey; Gold, Silver or Bronze), three of its cards are turned over and you keep one, as at the mares sale.
Exactly 6 points (Gold 3, Silver 2, Bronze 1), at least one card of each kind (the board's rule). A deck is greyed out
when it would leave too few points for a kind you haven't got. Race-distance trainer cards only turn up if one of the
ten races is at their trips (the board's "take another card"). Then "To the National Stud".

| Kind | Bronze | Silver | Gold | Where it works |
|---|---|---|---|---|
| Powerhouse | +£150k budget | +£300k | +£450k | at once |
| Elite Mares | see 3 mares a draw at the mares sale (everyone else 2) | 4 | 5 | the stud |
| Stallion Owner | three 3★ stallions drawn, keep one: 2 free nominations | 4★ | 5★ | the stud |
| Pedigree Expert | the true stars of 2 unproven stallions you ask about | 4 | all | the stud and the sales |
| Sales Scout (was Trade Terms) | brief him for 2 of your races: lots marked by how well they suit them, the rest greyed; 1 bargain of his own (Book 2 or 3, its yearling good enough to win one of them if possible) | 3 races, 2 bargains | 4 races, 4 bargains | Tattersalls |
| Bloodstock Agent | each lot's projected peak, a 30-point range with the truth inside | 20 points | 10 points | Tattersalls |
| Vet's Report | send a yearling back once you've seen it: once, 80% back | twice, 90% | three times, 100% | Tattersalls |
| Private Sale | one Book 3 lot before the ring, at the middle of its guide | Books 2–3 | any Book | Tattersalls |
| Trainer (see "Trainers at Warren Hill" below) | 2 jobs | 3 jobs | 4 jobs | Warren Hill, and race week |
| Champion Jockey | +2 in every race he rides | +3 | +4 | 3 / 4 / 5 races |
| Tempo Setter | more energy left when ridden in front or prominent | more | more | 3 / 4 / 5 races |
| Late Closer | stronger finish when ridden midfield or held up | stronger | stronger | 3 / 4 / 5 races |
| Sprint (5f, 6f) / Mile (7f–1m1f) / Staying (1m2f+) Jockey | +3 at their trips | +4 | +6 | 3 / 4 / 5 races |
| Big-Race Jockey | +3 in Group races | +4 | +6 | 3 / 4 / 5 races |
| Mud Lark | +5 on Softer or Heavy going | +6 | +8 | 3 / 4 / 5 races |

Where the digital game differs from the board, and why:
- **Trainer cards reach more horses** (2 / 3 / 3, Stable Form 2 / 4 / all) because the board's one horse for three
  races becomes ten races here, where a horse runs once (at Ascot). Stable Form III is +2 on every horse, not +3: at +3
  it was worth about twice any other card (see below).
- **Owner cards, second round (owner, 10 Nov)**: each pushes you to breeding or the sales, and none pays income ("too
  computer sim luck based"): Stud Master and Auction Insider are gone. The mares sale turns over 2 mares for everyone.
  Each lot's yearling is settled (seeded) when the catalogue is made (`fs` on the lot), so the agent's projection is of
  the real yearling.
- **Jockey cards** become riding skills in the race engine (new optional runner fields in `race-engine/engine.js`:
  `formBest`, `noFlop`, `paceTank`, `lateKick`, `reader`; a runner without them races exactly as before, checked
  440 of 440 races identical, `race-engine/check/team-same.mjs`). A booked jockey also has skill 3 / 4 / 5 (the
  engine's 1–5; your yard's own jockey is random, as before). What each is worth, measured against rating points
  (`race-engine/check/team-jockeys.mjs`, a horse 2 below the best in 14, 500 races each): +1 rating ≈ 15→19% wins,
  +3 ≈ 27%, +5 ≈ 41%; Champion II ≈ +2, III ≈ +3; Tempo Setter ≈ +1.5 / +2.5 / +3.5 for a front-runner or prominent
  horse; Late Closer ≈ +1.5 / +2.5 / +3.5 for a midfield or hold-up horse; Race Reader ≈ +1 / +1.5 / +2.5 for any.
  Jockey skill alone (1 to 5) barely matters (14.6% → 16.4%), so the skills carry the cards.

Files: `js/team.js` (rules, numbers at the top), `js/ui-team.js` (the draft and the cards at each place), styles at
the end of `css/game.css`. Save version 7 (`migrate7`: a season already past the draw goes on without a team).
`tools/team-harness.js`: whole seasons with a team, played as a sensible player would use the cards (load
`harness.html`-style: the rules, team.js, ui-team.js and the engine, without the board).

### What the team is worth (team harness, 10 Nov)

Whole Royal Ascot weeks with the real breeding, sale, rival buyers and race engine, cards used as a sensible player
would (`tools/team-harness.js`). Prize money per week against the same seasons with no team; ± is the standard error.

**Full six-point teams** (20 seasons each). Planner (the best of the old strategies) averages £310k without a team:

| Team | Planner | Breeder | Buyer |
|---|---|---|---|
| Stud Master III, Stable Form II, Champion I | **+£238k** | +£206k | +£115k |
| Auction Insider III, Stable Form II, Race Reader I | +£215k | +£170k | **+£168k** |
| Elite Mares II, Black Type I, Master Trainer II, Champion I | +£190k | +£129k | +£46k |
| Powerhouse I, Stable Form III, Champion II | +£173k | +£76k | +£39k |
| Powerhouse II, Stable Form II, Champion II (all silver) | +£174k | +£82k | +£51k |
| Two jockeys (Powerhouse II, Stable Form I, Champion II, Late Closer I) | +£170k | +£59k | +£43k |
| All bronze (six Bronze cards) | +£167k | +£122k | +£65k |
| Powerhouse III, Stable Form II, Champion I | +£165k | +£87k | +£43k |
| Powerhouse I, Stable Form I, Champion III, Race Reader I | +£162k | +£87k | +£37k |
| Elite Mares III, Master Trainer II, Tempo Setter I | +£151k | +£132k | +£29k |
| Bloodstock Agent I, Miler Specialist III, Tempo Setter II | +£124k | +£54k | +£14k |
| Auction Insider II, Miler Specialist II, Late Closer II | +£115k | +£83k | +£128k |

**Single cards** on the Planner (12 seasons each, about ±£10–35k): Auction Insider III +£155k, Stud Master III +£146k,
Tempo Setter II/III +£93k, Stable Form II/III +£83k, Black Type III +£79k, Race Reader III +£79k, Master Trainer III
+£77k, Champion III +£74k; most trainer specialists +£20–95k depending on how many races suit them; Powerhouse only
+£13k / +£31k / +£29k; Staying Specialist +£8–25k; Bloodstock Agent about −£5k (handing a yearling back rarely pays).

### Owner cards, second round, and the starting budget (10 Nov)

Single owner cards on the Planner and Breeder strategies (12 seasons each, ± about £20–50k, so rough), and the same
seasons with no card, at three starting budgets. The simulated players now put spare money into bidding harder.

| Starting budget | No team (Planner) | Gold Powerhouse | Gold Stallion Owner |
|---|---|---|---|
| £1.0m | £146k, about 6 horses | +£153k | +£85–104k |
| £1.25m | £224k, 7–8 horses | +£86–97k | +£48–53k |
| £1.5m | £276k, 8–9 horses | +£31–57k (Bronze +£15k, Silver +£36k) | +£7–26k (Silver +£43k) |
| £1.75m (now) | £308k, 10–12 horses | +£8–63k | about nothing |

At £1.5m: Private Sale III +£35k, Bloodstock Agent III +£26k, Elite Mares III +£13k, Pedigree Expert III +£10k (about
+£130k for a breeder at £1.75m, where it steers him to stallions better than their stars), Trade Terms III and Vet's
Report III about nothing. Money only matters when it is short: at £1.75m any card that gives or saves money adds little.

### Owner cards at £1.25m, the Sales Scout and your accounts (11 Nov)

Owner, 11 Nov: keep the budget and the prize money as separate pots, but make the money tighter so every decision is
weighed up; the other auction card should be about "refining the books" (the races you still need horses for, what
won't be useful, special lots primed for your races); keep the Vet's Report as cash back for a dud; track where the
money goes, with thresholds.

- **Starting budget £1.25m** (`START_BUDGET`, was £1.75m): about 7–11 horses instead of 10–12.
- **Sales Scout** replaces Trade Terms (`O{t}-trade` in an old save reads as the scout). Brief him for 2 / 3 / 4 races
  (the race chips say which you already have a runner for). Each lot then shows the races it suits: the share of the
  yearlings its pedigree could give (sampled with the breeding engine, by the stars the catalogue shows) that would
  reach the race's third band (a fair chance of a place) at an age the race allows; 50%+ "Suits", 25–50% "(maybe)",
  none "Not for your races" (greyed). The Books put his finds first, then the best-suited lots. Briefing him adds 1 /
  2 / 4 **bargains**: Book 2 or 3 pedigrees that suit one of the races, whose yearling (seeded, like every lot) is good
  enough to win it (its second band) if one can be found, else to place.
- **Your accounts** (`js/accounts.js`): the money in the top bar or the footer opens what has gone on mares, stud fees
  and yearlings (and come back from the vet), and a list of what the rest still buys: 5★ / 4★ / 3★ nominations, a
  Blue-blooded or Useful mare, the cheapest lot in each Book. A payment that takes you under one of those says so
  ("Down to £50,000: a 3★ nomination, a Blue-blooded mare and a Book 1 yearling are out of reach now"); at the sales
  only the Books count.

Single owner cards at £1.25m, 40 seasons for each of four strategies (160 per card, about ±£7–13k), against the same
seasons with no card (Planner £219k, Breeder £170k, Balanced £171k, Buyer £57k):

| Card | Bronze | Silver | Gold | Who it helps most |
|---|---|---|---|---|
| Stallion Owner | +£40k | +£45k | +£72k | breeders (Gold +£115k) |
| Powerhouse | +£35k | +£49k | +£67k | the Planner (Gold +£122k) |
| Sales Scout | +£6k | +£37k | +£45k | buyers (Gold +£128k) |
| Private Sale | −£6k | +£2k | +£39k | buyers (Gold +£64k) |
| Pedigree Expert | +£35k | +£37k | +£36k | breeders (+£120k at every tier) |
| Bloodstock Agent | +£24k | +£24k | +£22k | buyers (+£60–70k) |
| Elite Mares | +£5k | +£13k | +£10k | breeders (+£30–50k) |
| Vet's Report | −£2k | −£3k | −£3k | nobody |

The Vet's Report sends back about one yearling per use (only those with next to no chance in any race), but the
money comes back when the best lots have gone, so there is nothing better to spend it on: it needs another shape
(see the handover notes). Pedigree Expert is the same at every tier and Bloodstock Agent hardly better on Gold: both
want their tiers spreading. Private Sale I and II and Elite Mares I are weak.

## The race view's sound: the crowd and the horses (12 Nov 2026)

Owner: "add commentary or at least crowd effects"; crowd effects first, spoken commentary later (the text commentary
is already there). `race-view/race-sound.js` plays it; `race-view/assets/sound/sounds.json` holds the files and every
level; `tools/sound/make_race_sounds.py` made the files from scratch (no recordings, so nothing to license: the
crowd's chatter and shouts are hundreds of eSpeak voices at once, the roar is built from vowel shapes, the applause from
hand claps, the hooves are four-beat gallops with the horses' breathing). Any file can be swapped for a real recording
(same name; for a loop keep half a second of the loop either side and give its length in `sounds.json`).

- **The crowd** chatters before the off and hushes a little while they load; cheers as they jump; builds from about
  5½f out; roars them home (louder when the first two are within 2½ lengths); holds the roar at the line, then settles
  and applauds. A long race lifts the crowd as it passes the stands. Heard fully when the camera is near the crowd,
  quieter and muffled from a distant start.
- **The horses**: the stalls clang open; the field's gallop is as loud as the shot looks close (a long lens on far
  horses sounds near, as on TV), panned to their side, quicker or slower with them, slowed right down in the replay.
- **On and off**: the speaker on the race view's plate. In the game it follows the game's Sound button (and changing it
  in the race changes the game's). The board's own sounds rest while a race is on (`BOARD.Sound.hush`), and the race
  view borrows the game's sound (`BOARD.Sound.ctx()`), so phones that only allow sound after a tap still play it; if a
  browser holds it back, the speaker pulses and the first tap lets it out. On the race view's own page: remembered.
- Checking aid: `window.__sound()` gives what it's doing (excitement, how near the crowd and horses are, each level).

### 13 Nov 2026: the owner's recordings

Owner, after hearing the made sounds: "you can't hear the crowd; the gates are a pop rather than a crash". He sent
recordings (`tools/sound/sources/`, with a note on their licences); `tools/sound/mix_real_sounds.py` cuts and mixes
them. **The off:** the Cheltenham roar, timed so its "they're off" comes just as the stalls crash open (the real latches
and doors from a stalls recording on a heavy clang of steel doors), at full strength wherever the start is. **The crowd**
waits (real crowds, softened and distant), stirs (Aintree) and roars (the Japan Cup with the Grand National finish), then
surges at the line into applause. **The gallop** is the recording doubled up into a field, under the crowd now. **The
course commentary** comes over the loudspeakers from across the course, calm then the finish: a made voice (eSpeak, the
only one available) through horn speakers and echo, so the rise and fall comes through but not the words; a real
commentary recording can replace it (see the script). A whole-race listening preview can be rendered offline the same
way the race view mixes it.

### 13 Nov 2026 (later): the sound in sections

Owner: the off as one sound (his recipe: the stalls opening, 1–2.5 s of the stalls recording, laid into the Cheltenham
roar, "and they're off" brought out); then "a flexible looping middle section … from the off till the 3f stage or so:
a slightly more muted crowd, galloping and background PA announcer"; then "the finish sound effect where the crowd get
much more animated as does the background PA, leading to the cheer as they cross the line". So: `middle.mp3` (a loop)
fades in just after the off; `finish.mp3` (one sound, 51 s) is started so its line (37 s in) comes as the leader
crosses it, about 3f out, the middle fading out under it; it is kept in step with the race clock (a slow computer draws
the race slower than real time). The crowd waiting comes back after the race; a long race passing the stands lifts the
crowd; the gallop loop adds the horses up close and in the replay. The excitement-driven crowd layers and the separate
commentary loops are gone.

### 13 Nov 2026 (evening): the real commentators

Owner: "the commentary isn't great [the made voice]. Some of these clips have crowd and commentary which I'm happy for
you to overlay to get the sound." The made voice is gone: the middle is now the Cheltenham commentator after the roar
and the Aintree clip with its announcer, muted, with the gallop; the finish brings in the Grand National finish (crowd
and commentary) from about 3f out, opening up and rising to the line over the Japan Cup's roar. Each clip's voices are
brought forward a little out of its crowd (`lift_voice` in `tools/sound/mix_real_sounds.py`).

### 14 Nov 2026: the three finishes lined up

Owner gave where each crowd's horses cross the line: the Grand National finish at 22 s, Aintree at 21 s, the Japan Cup at
38 s. The finish now lays all three so their lines land on ours (`LINES` in `tools/sound/mix_real_sounds.py`), their own
build-ups making the crescendo (about 8 dB over the last 20 s, the Japan Cup's surge right on the line), the Grand
National's cheering and commentary carrying on after it into applause. The middle uses Aintree only before its finish
builds, then the Japan Cup crowd early in its race as a breather between the commentators.

Owner, 14 Nov: "I can't really hear any PA announcer … the applause is too prominent, it doesn't sound like a big crowd".
The commentators are now brought forward harder (`TALK_LIFT_DB` 11) and the middle's talk sits above the gallop and the
crowd (the only clearly spoken commentary in the clips is the Cheltenham commentator's few seconds after the roar, and
Aintree's announcer); the applause is some 1,400 pairs of hands, mostly far off down the stands, and much quieter.

### Trainers at Warren Hill, and the new jockeys (14 Nov)

Owner, 14 Nov: "let's throw those trainers in there [the yard jobs from the 11 Nov brainstorm]. And then let's add the
jockeys: boosts to riding styles, and boosts to distances, maybe some others; champion jockey is just an all-over boost."

**Warren Hill** is now a step of the season, between Tattersalls and entries (`phase()` "gallops" while
`!S.galloped`; it stays open through entries). Developing horses is there too. Each trainer card gives jobs (`TRAINER_JOBS`
1 / 2 / 3), shown as tokens; tap a horse's job buttons:

| Job | What it does | Notes |
|---|---|---|
| Trip work | its best trip a step longer or shorter, at every age, for the season | two steps towards a trip specialist's trips, or with a sire-line card |
| Settle | a keen horse becomes calm (the engine: keen 8% wins vs 14% calm, about 2–3 points) | |
| Ground work | it also likes the next going on the side you pick | two goings with a sire-line card |
| Tune-up | +3 on the day in one race you name (`TUNE_UP`) | +5 with a matching speciality (`TUNE_SPECIAL`), +4 anywhere with the Master Trainer; the Juvenile Specialist's first in a 2-year-old race is free |
| Trainer's eye | shows its rating and best trip at the next age before you develop it | free on every horse with the Slow Burner |

Jobs change the horse itself (what it was is kept, so a job can be undone until race week). Jobs not spent can be used in
race week, once the going is declared: ground work or a tune-up, on the race-week screen (`weekJobs`). Stable Form places
no jobs: +1 / +2 / +2 on every horse, Gold with 1 job too. The trainer's notes on each horse point out what's worth doing.

**Jockeys** are booked race by race at entries, as before (3 / 4 / 5 rides). A rating boost on the day where they fit
(`jockeyBoost`: shown in the race-day rating and given to the race engine), or the two riding-style skills in the engine.
A trip jockey with a trainer of the same trips adds +1 more in those races (`PARTNER_BOOST`). A trip or Big-Race jockey is
only offered in the draft when the ten races include his kind of race. The Race Reader is gone.

Rules in `js/team.js` (numbers at the top), screens in `js/ui-team.js` (`trainerPanel`, `jobStrip`, `weekJobs`),
measurements in `race-engine/check/trainer-levers.mjs`; the team harness spends the jobs where they add most and books
jockeys where they fit.

**What they're worth** (team harness, 15 seasons × four strategies = 60 per card, ±£6–12k; at £1.25m; against the
same seasons with no card: Planner £198k, Balanced £187k, Breeder £132k, Buyer £92k). The first try (2 / 3 / 4 jobs;
Champion +1 / +2 / +3, specialists +2 / +3 / +4) had trainers at +£55–120k a week, well above the owner cards
(+£35k / +£45k / +£70k), and jockeys at +£5–30k, so the jobs came down by one and the jockeys went up:

| Card | Bronze | Silver | Gold |
|---|---|---|---|
| Trainers (trip specialists, sire lines, Slow Burner) | +£28–38k | +£50–63k | +£77–94k |
| Juvenile Specialist (first 2YO tune-up free) | +£38k | +£65k | +£94k |
| Master Trainer (tune-ups +4 anywhere) | +£30k | +£50k | +£80k |
| Stable Form | +£29k | +£55k | +£76k |
| Champion Jockey | +£19k | +£38k | +£62k |
| Big-Race Jockey | +£23k | +£34k | +£55k |
| Tempo Setter / Late Closer | +£16k | +£29–35k | +£42–47k |
| Sprint / Mile / Staying Jockey | +£12–18k | +£22–24k | +£33–39k |
| Mud Lark | +£12k | +£28k | +£31k |

(The trip jockeys' figures include seasons with few races at their trips; in the draft they only turn up when the card
has some.) The Juvenile Specialist first gave free settling of 2-year-olds, but every horse is a 2-year-old at Warren
Hill, so it was a free job on anyone (+£79k on Bronze): now its first tune-up in a 2-year-old race is free. The
Middle-Distance Jockey was merged into the Staying Jockey (1m2f and further): on their own neither had enough races.

Owner, 14 Nov: "I don't feel the excitement evolving". The three real finishes are now made into one crowd, its own ups
and downs evened out, then shaped (`BUILD`, `BRIGHT`): it starts at the middle's level, far off and muffled, and climbs
slowly then faster and faster to the line (about 13 dB louder, 19 dB brighter), the gallop coming up with it; the middle
is quieter so the build has somewhere to go.

## Your mares hand (14 Nov 2026, branch `claude/mare-hand`)

Owner, 14 Nov: "I did wonder whether buying mares was quite right ... a deal would be better? ... an opportunity to buy
an extra one with a choice, at the current price, and then we cut the budget down ... Elite mares would change to be
able to upgrade your hand". He chose 2 of each grade over 3-2-1, "as most of this game is big races ... we are mainly
using Blue-blooded, especially for Group 1s".

- The stud opens with six mares dealt from the piles: 2 Blue-blooded, 2 Useful, 2 Moderate (`HAND`, `dealHand` in
  `js/rules.js`; the hand is this game's luck, so the daily card deals everyone the same).
- **One more mare** (`EXTRA_MARES`): pick a pile, pay its price, see two, keep one.
- **Send back** any mare you haven't bred for half her pile's price (`SEND_BACK`; £47,500 / £12,500 / £5,000), booked as
  "Sent back" in your accounts. That keeps the Buyer's way open: all six back is £130,000 more for Tattersalls.
- **Elite Mares** now upgrades mares a grade, Moderate → Useful or Useful → Blue-blooded, turning two over from the grade
  above to keep one in her place: 1 / 2 / 4 upgrades (`ELITE_UP` in `js/team.js`).
- **Budget £1,000,000** (was £1.25m; the hand is worth £260k at the mares sale's prices). `S.start` keeps each game's
  own starting budget; save v8 (`migrate8`): a game already buying mares, or past the stud, keeps the old mares sale
  and its £1.25m (`S.mh.legacy`).

Team harness: `TEAMH.legacy` plays the old sale; with the hand, each strategy keeps the grades it wants and sends the
rest back (Breeder keeps all and buys a Blue-blooded extra; Planner keeps Blue-blooded and Useful and buys a
Blue-blooded extra; Balanced keeps only Blue-blooded; Buyer sends all back).

| 40 seasons each, average prize | Breeder | Planner | Balanced | Buyer |
|---|---|---|---|---|
| Old mares sale, £1.25m | £162k | £159k | £130k | £41k |
| Dealt hand, £1.0m | £174k | £192k | £128k | £43k |
| Dealt hand, £1.1m | £178k | £215k | £130k | £39k |

(± about £20k.) At £1m the four ways of playing come out as before, with planning a little better rewarded.

Card tests at £1m (40 paired seasons, so ± £10–30k): **Elite Mares** as upgrades +£15–35k / +£30–45k by tier for
Breeder and Planner (it was +£5–13k when it only showed more mares); Gold with 3 upgrades +£40k, with 4 +£25k, both
within the noise of Silver, so Gold has 4 (lift every Useful and Moderate mare a grade). **Powerhouse** (£150k / £300k /
£450k more) Planner +£27k / +£31k / +£58k, Breeder +£11–19k, Balanced +£3–18k: not stronger for the smaller budget.
Owner, 14 Nov: "a weird step at 36-37 secs … it needs blending; can we turn the PA up more … even if it means looping what
you have … PA up at the start as well". The step was the middle loop's stitched pieces (the bright Japan Cup crowd into
the Cheltenham roar's tail). The middle's crowd is now the long seamless crowd loops, muted, and the commentary is its
own layer: the clearest commentary in the clips (Cheltenham's commentator after the roar, Aintree's announcer) lifted
out of its crowd (`isolate`), put through a loudspeaker sound (`tannoy`) and looped on top through the middle (evenly
spaced) and the finish (louder and a shade quicker and higher towards the line: `PA_BUILD`).

Owner, 14 Nov: "the crowd has got a bit jittery … jumpy rather than a smooth crescendo". Measured: the jumpiness was the
gallop (one recording's uneven hoofbeats, raised 9 dB towards the line) and the finish's quick automatic level control.
The gallop is now five copies blended into a rolling field, softened, rising only 5 dB; the finish's level is shaped
slowly (over ~5 s); the commentary phrases are cleaner and eased in and out, and the crowd dips gently in the voice's
range while he speaks (`duck_under`) so the overall level stays even. The crowd and gallop's wobble halved (1.5 → 0.7 dB).

**Drawn like the board (14 Nov, owner: "it would be good if this felt like proper drawing of the cards from the board
game").** The hand isn't dealt in one go: the stud shows the board's three Weatherbys mares decks (blue card backs,
"WEATHERBYS / MARES / 4&5 Stars", as on the Thoroughbred site's Step 03 page). Tap a deck and its top mare turns over
and joins your stud, two from each (`drawHandMare`; "Draw the rest for me" deals what's left). You can't close the stud
until all six are drawn. The extra mare is drawn from the same decks (two turned over, keep one).

## Jockeys and the draft, 14 Nov evening (playtest)

Owner: "she took a silver trainer but then was only able to get bronze owner and jockey ... also the jockeys are maybe
a bit under used as they can be specific races and maybe you don't have enough races in the schedule to use them".

- **The draft:** the points rule was right (after a Silver trainer every Owner and Jockey deck is open). A double tap,
  or a second trainer, leaves only 2 points. Now a second tap within 1.2s is ignored; the card you've just drawn has
  "Tapped the wrong deck? Put it back" (`putBack`; the deck order is fixed for the game, so you can't fish for a better
  card); and a line under the points says what's left ("4 points left for an owner and a jockey: Gold + Bronze, or Silver
  + Silver"). "a owner" → "an owner".
- **Jockeys:** on 200 cards a Sprint Jockey had 2.7 sprints at Ascot (1.9 at Newmarket) and the Staying Jockey 1.4 at
  Newmarket, for 3 / 4 / 5 rides. Now the trip specialists and the Mud Lark are +1 in any race outside their speciality
  (`ANYWHERE_BOOST`), so no ride is wasted (not the Big-Race Jockey: most races are Group races, and with it he beat the
  Champion); specialists are only dealt when the card has at least 2 of their races (`SPECIALIST_MIN`); and entries has
  **Book my jockeys** (`autoBook`: each ride where his lift × the race's prize is biggest; the harness uses it too).
- Tests (30 paired seasons, ± about £17–24k), Silver specialists +£22–36k against the Champion's +£32–36k; Gold Mile
  Jockey +£49–81k.
- Also: the page's source (`src/index.src.html`) had fallen behind the built page again (the money tumble and How to
  play were added to `index.html` only); they're in the source now. **Edit the source, then run tools/build.py.**

**No sending mares back (14 Nov, 22:19).** Owner: "the mares are still showing that you can return your mares" → he
chose to remove it. The Send back buttons and their wording are gone (stud, How to play); `sendBack` stays in the code
switched off (`SEND_BACK_ON = false`). The list under your mares now only appears for Elite Mares' upgrades. (The £1m
budget was set with the Buyer able to send the hand back for up to £130k; without that the Buyer's way is a little
harder.)

**Jockeys you forget to book (14 Nov, 22:22).** Owner: "jockey cards need to be more clear you have to play them. I
forgot and just wasted them". Now: the entries footer says how many rides aren't booked ("7 jockey rides not booked:
we'll book them where they help most when you go"); leaving entries for the races (and going back to racing from a
change of runners) books any rides left (`bookForgotten` → `autoBook`; ones you booked yourself are kept); the jockey
cards say "book him for them at entries" and their tag reads "Entries" (was "Race day").
Owner, 14 Nov (evening): "the sound through the middle of the race is frankly haunting … horrible little pauses
constantly". The commentary had been short phrases stripped out of their crowds (a thin, ghostly voice), through
loudspeaker echoes, with gaps between and the crowd dipping under each; the crowd under it heavily muffled and
swelling. Now the middle is a natural crowd (Aintree and the Japan Cup mid-race, matched and joined smoothly) with the
commentary running on unbroken over it: the real recordings with their own crowd, joined end to end, the voice brought
forward and nothing else. The finish's commentary is the same unbroken run, louder and a shade quicker to the line; the
crowd before the off is the natural crowd too. Measured: the middle's drop-outs 18% of the time → none.

**The draft as a table (14 Nov, 22:30).** Owner: "the ui on the team draw is really unpleasant. It puts stuff in random
places, it's really not clear". Now nothing on the page moves: your team sits at the top (points, what's left in words,
and an Owner / Trainer / Jockey slot that each card drops into; it stays pinned as you scroll), with the nine decks below
in three columns (Owners, Trainers, Jockeys; Gold, Silver, Bronze). A drawn card turns over in front of everything
(`showReveal`): "Add to my team", or "Wrong deck? Put it back". Decks you can't take say why in two or three words.


## Simple and Plus (15 Nov 2026)

Owner, 15 Nov: "introduce a simple mode vs a plus mode (just removes the team element)".

- **The cover** has a second switch under the seasons: **Simple** ("Breed, buy and race") or **Plus** ("With your team
  of cards"). It is remembered on the device (`tb-play`). Someone new starts on Simple; anyone with a saved game or
  history starts on Plus.
- **Every game keeps the way it was started** (`S.play`; saves from before are Plus). A game can still switch until its
  team is drafted or its first horse is in the stable (`playOpen`, `setPlay` in `js/rules.js`). After that the cover
  says "Your game under way is Plus: it stays that way. Your next new game will be Simple."
- **Simple** is a game with the team skipped (`noTeam()`: the same state old saves get in `migrate7`). There's no draft
  at the Jockey Club, no team button, no trainer jobs or jockey bookings. Warren Hill is still where horses are
  developed. How to play leaves out the team step and the team cards.
- **Leaderboards:** each way to play has its own boards. Scores go to `boardFor(S.play)`: `royal-ascot` / `newmarket`
  for Plus (where every score so far sits) and `royal-ascot-simple` / `newmarket-simple` for Simple
  (`server/worker.js` SEASONS). The cover's board follows the switch ("Leaderboard Ascot · Simple").
- **Today's card** is still one go a day, in whichever way you play it.


## The new race planner and every horse's options (15 Nov 2026, `js/plan.js`)

Owner, 15 Nov: the ages and races were "a bit tricky to get your head around". Designed with him on a canvas
(https://claude.ai/artifact/5MTLPb3ZUq6wvm9SCzNnKT), then "push this through ... ensure all the ui is coordinated nicely".
Keep the old as a backup: **`?planner=old`** brings back the old planner and foal pop-up (remembered on the device);
**`?planner=new`** undoes it.

- **A new foal** (bred, or knocked down at Tattersalls) keeps the card and its facts. Underneath, in order:
  - **its outlook**: three discs (2YO, 3YO, 4YO) in the card's tiers, Improves / Holds / Goes back between them, the
    peak marked in gold, and a one-line summary written from the card's numbers (`pnSummary`);
  - **its options**: every race on the card it could run, age by age (race at 2, develop to 3, develop to 4). Each race
    has stars for its chance, a trainer's line and a Flag;
  - **Flag the trainer's picks**;
  - a develop button at the foot of each age, and **Decide later** (save it as a 2-year-old).
- **A flag is a race target** (`S.targets`, one horse per race), so entries' "Fill empty races" uses them. Keeping a
  foal turns its flags into targets.
- **Then the planner opens** at the stud or the sales, with **Back to the stud / Back to the sale ring** in the footer.
  The same planner is the Race planner tab everywhere.
  - **Your string:** faces ringed gold / silver / bronze / plain by peak rating, with flagged or "Needs a race" or "Fits
    nothing" under each. It folds away (`tb-string`).
  - **Flag the trainer's picks** (`pnPicksAll`): the best horse for each race not flagged yet. Each horse runs once at
    Ascot; at Newmarket, once a meeting and at one age.
  - **On a phone:** races grouped by age (Ascot) or meeting (Newmarket). Each folds to one line with its flagged horse in
    full and its stars. Open, up to two horses, one per line, each with:
    - ✓ Ready / Develop to N (Newmarket: "for the season") / Trainer: trip work (Plus, with jobs left);
    - where else it fits;
    - its Flag.
  - **On a computer** (1000px and wider): the grid, every horse against every race. Tap a square to flag it; a small
    number is the age it would race at.
- **Tap any horse** (a face, a name, a grid header) for its card: the outlook, then its options from its age now, with
  the develop buttons.
- **Stars:** 3 = top on ratings in that field, 2 = 2nd or 3rd, 1 = further down; a trainer face = trip work gets it in;
  a cross = can't run (said why in a few words). "Best idea" = the most prize money × chance.
- Developing a horse past a flagged race's age takes that flag off (with a toast).

- **Clear at each step (15 Nov, evening; owner: integrate the step-by-step clarity of the phone and iPad review):**
  - The foal pop-up's buttons sit in a bar pinned to the foot of the screen: the flag count, **Decide later** (save as
    a 2-year-old) and **Develop to N, the best path**.
  - The horse card has the same bar: the flag count and **Back to the planner**.
  - In the planner at the stud and the sales, the likely next step is the main button: **Back to the stud · 4 mares to
    breed** / **Back to the sale ring · N lots left**. "Close the stud" / "Leave the sales" become secondary.
  - The planner gets its own key points the first time it opens in a season (the same pop-up as each step's), and a
    **How this works** link brings them back.
  - The steps' key points (`HEADLINES`) now speak of the foal's options, the planner, Develop to 3 and flags at entries.
  - The horse rows' planned-race tag is a flag (⚑).

## The going (16 Nov 2026)

Owner: "at Ascot heavy is very very rare, quicker–quick is most likely, then good, softer is rare-ish … you can't go from
heavy on the Tuesday to quicker on the Wednesday: we should only ever dry out by one step per day, we could get softer by
2 per day max. In Newmarket this is across a year so we can be more varied: the first and last meetings a little higher
chance of heavy and softer but still typically quicker or good; the July Cup the same chance as Ascot."

- Each meeting file has `goingOdds` (chances of Heavy, Softer, Good, Quicker, Quick; one set, or one per day) and, for a
  meeting on consecutive days, `goingRun` (`js/meetings/royal-ascot.js`: dries at most one step a day, softens at most
  two; most often stays as it was). `drawGoing()` in `js/rules.js` draws it from its own stream of the season's number,
  so the races and fields are exactly as before.
- Royal Ascot: Tuesday Heavy 2%, Softer 9%, Good 25%, Quicker 33%, Quick 31%, drifting a little drier through the week
  (Saturday Heavy 0.5%, Softer 5.5%); Heavy at some point in about 3% of weeks; about one change of going a week.
- Newmarket, each meeting drawn afresh (Heavy / Softer / Good / Quicker / Quick): Craven and Future Champions
  15 / 17 / 30 / 26 / 12; Guineas and Cambridgeshire 10 / 12 / 28 / 31 / 19 (owner, later on 16 Nov: Heavy up to 15% and
  10%); the July Festival as Royal Ascot.
- Games started before this keep their old going (`S.ground` unset); the daily card uses the new going from 17 Nov, so
  everyone on 16 Nov's card has the same ground.

## Beginner fixes: the stud, the planner's way on, entries back (18 Nov 2026, branch `claude/beginner-fixes`)
Owner, 18 Nov, from testers of Beginner: the mares page confusing (decks, no draw, a "to the stallions" button and then
the mares appear); 5 mares, not 6, in Beginner; the race planner can't be reached or pressed from many pages, stuck at
the Jockey Club and the auction; By horse not working. "All the buttons HAVE to work."
- **Entries were broken for everyone since 16 Nov**: the York commit rebuilt `index.html` from a stale
  `src/index.src.html`, which dropped `js/entries.js` (and the cover's Beginner switch). With it gone the Jockey Club's
  Plan and enter view threw (`enBody is not defined`), so the Jockey Club drew nothing after the sales and By horse at
  entries did nothing. Both are back in `src/index.src.html` and `index.html`; **`stage.py` now stops the build if a
  published game script isn't loaded by the page, or the page loads one that isn't published.**
- **A first game chosen as Beginner opened as Simple** (ten races, the full budget): `playRandom` returned early on the
  random game a first visit opens on. It now takes the way to play just chosen.
- **The stud** (`studView`, `deckStrip`, `flipWrap` in ui-parts.js): the hand is dealt from three small Weatherbys decks
  straight into Your mares, flying in and turning over (after the key points close); each mare card is the button, with
  **Breed her ›** on it. No "To the stallions" step (`UI.mareShow`, `dealView` and `data-mdone` are gone). The footer
  says "Tap a mare to breed her"; leaving for the sales is the quiet button until every mare is covered ("On to
  Tattersalls" then). Tattersalls' "Leave the sales" is the quiet button while you have fewer horses than races.
- **Beginner's hand is 5 mares** (`HAND_BEGINNER` 2 Blue-blooded, 2 Useful, 1 Moderate; `handSize()`), and no extra
  mare to buy. Simple and Plus keep 2-2-2 and the extra mare.
- **Tabs out of the scroller**: the first tab bar in a sheet (The stud | Race planner, The sale ring | Race planner,
  The programme | Race planner, Your string | Race planner) is moved by `paintSheet` into `#shTabs`, fixed between the
  header and the scrolling page, so nothing scrolls under it and it is never a sticky bar inside a scroller (iPhone hit
  tests sticky bars in scrollers badly).
- **Every sheet has a way on** (`wayOn` in ui.js): a sheet with no footer of its own (the Jockey Club's planner during
  the stud or the sales, Your Stables, Palace House mid-season) shows "Step N of 5 · …" and **On to <the place you're
  at>** (`data-goplace`).
- **No dead buttons**: a "Scroll down to read on" button now scrolls the panel on when tapped (it was disabled); the new
  foal's pop-up has **Skip to his/her options** while the card is revealed, a tap anywhere but the name skips too, and
  the hidden options can't be hit before they show.
- **Fill empty races** develops horses where a race needs an older one (only horses not entered anywhere, your flagged
  horse first, best rating next), so it works when every horse is still a 2-year-old.
- **Race cards on iPhone showed their back through their face** (owner's screenshot: "NEWMARKET / Group 3" mirrored over
  each card in the draw). Safari doesn't reliably hide the back of a card whose back has layered pieces, so each side
  is now switched off outright halfway through the turn (`.dc-back` / `.dc-face` visibility, end of game.css). The
  mares' cards keep their backs hidden except while turning, and drop them once face up.
- Words: the stud's card on the map, the key points and How to play no longer talk about buying mares at the mares sale;
  the entries line only mentions training, the Grid and jockeys where they exist.
- Checked headless (Chrome, phone 390×844 with touch, iPad 820×1180, 1280×800): Beginner at Royal Ascot from the cover
  to Palace House by taps (draw, deal, breed, foal, planner and back, sales, an auction, entries By race and By horse,
  Fill, race week, sim, standings, home); Newmarket Beginner and Royal Ascot Simple studs. Every control on each screen
  checked as pressable (nothing on top of it). Not checked on a real iPhone.

### The sweep of the other ways to play (19 Nov 2026)
Owner, 19 Nov: "sweep through the other versions and ensure any smaller mistakes are sorted out". Played by taps on a
phone (390×844) from the cover to Palace House: Royal Ascot Simple and Plus, Newmarket Simple and Plus, York Simple,
Plus and Beginner (with the team draft in Plus, an auction, entries By race, By horse and Jockeys, Fill, race week, the
standings). No page errors and no control covered on any screen. Fixed:
- Plus: the draw's button said "To the National Stud" but the team is drafted next at the Jockey Club: it says **Draft
  your team** there, and the draw's summary says so.
- Races for 3-year-olds and up that are for fillies (the Yorkshire Oaks, the Sun Chariot) said "Fillies": a 4-year-old
  filly is a mare, so any fillies' race open to 4-year-olds now says **F & M** / Fillies & mares (`r.ages[1] >= 4`).
- Stable Form I and II (no trainer jobs, a flat boost) showed "0 of 0 jobs left · All his jobs are spent" at entries: now
  "No jobs to give: every horse in your stable runs +N better on the day", and no Warren Hill line.
- The planner's "<horse> is in your planner" banner from the last foal came back when the planner was opened by hand,
  even at Tattersalls: it's cleared by the stud / sale ring tabs and on leaving the stud.
- Watching a race on a phone: the race view's name plate ran under the game's Racecard button and hid the terraces
  button. In the game, on phones, the plate stops short of it (race-view/final-furlong.html, the end of its style).

### The race cards' backs, again (20 Nov 2026)
Owner, 20 Nov, iPhone screenshot of the draw: the backs' "ROYAL ASCOT / Group 2" still mirrored over the faces after the
18 Nov fix (which only hid the back with `visibility`; iPhone still drew the back's lettering). Now a card that has
turned over keeps no back at all: `turnUp` (ui.js) takes the back out of the page as the card is edge-on, halfway
through its turn, and once it has landed the card goes flat (`.dc.done`: no 3D transform left). A card dealt at once
(reopening the Jockey Club, Skip, reduced motion) never keeps its back. The horse card (card.html) hides its back once
face up too. Chrome and WebKitGTK never showed the fault, so it can't be watched here: the fix doesn't depend on how a
browser draws 3D.
- **Version marks**: `stage.py` now asks for every style and script with `?v=<fingerprint of its contents>` in the
  published pages (index.html, final-furlong.html, card.html, lab.html), so a phone can't keep an old copy after an
  update.

### Beginner deals 3 mares (20 Nov 2026)
Owner, 20 Nov: "We also said 3 mares drawn not 6 in beginner mode" (18 Nov had said 5). `HAND_BEGINNER` is now one from
each deck (Blue-blooded, Useful, Moderate). A Beginner game already dealt a bigger hand puts the extra mares still waiting
back when the game opens and when the stud opens (`fitHand`, rules.js), keeping the first dealt from each deck; mares
already bred count towards the three and stay bred (owner, 20 Nov: "I opened a previous game and still have 5 mares"). How to play and the key
points say three.

### The planner before any horse, and Beginner's extra mare (20 Nov 2026)
Owner, 20 Nov: "the race planner doesn't work until you breed.. so we can't see what races" and "we used to be able to
buy an extra mare?.. with a choice of 2?.. what happened to that?"
- With no horses yet, the race planner shows **your races** day by day (`pnPlanner` → `pnRaceList`), each opening to what
  it needs ("No horses yet. It's for 4YO+ over Middle distance, rated 90+"), under a line saying every horse you breed or
  buy drops in under each race it could run. It was a blank "No horses yet" page.
- **Beginner has the extra mare again** (pay a deck's price, see two, keep one), as Simple and Plus: it had been taken
  out of Beginner on 18 Nov. `fitHand` runs once per game (`mh().fitted`), only on a hand dealt bigger than three, and
  never on a game that has bought its extra mare, so a bought mare is never put back.

### The new horse's card is big (20 Nov 2026)
Owner, 20 Nov (iPhone screenshot of a foal's reveal): "This needs to be bigger for the reveal including all versions of
the game. The card should be full screen with just name and sex for the reveal before collapsing a bit for the other
bits.. the card should always be big though".
- **The reveal** (`.foal.pn-foal:not(.compact)`, every way to play, bred or bought): the card fills the screen, with only
  the sex and the name under it. No kicker, no Skip button (a tap anywhere but the name still skips), and the outlook,
  options and buttons are left out until it's done. On a computer the same, with the card filling the height.
- **After it** (`.compact`): on phones and iPads in portrait (to 1000px) the card stays big (54% of the screen high)
  with everything under it; the old 112×164 thumbnail beside the name is gone. A horse's card from the planner opens the
  same way. On a computer, the card sits big on the left with everything beside it.
- card.html draws the card at 92% of its box (was 84%).

## Three things from a Beginner race at Ascot (21 Nov 2026)

- **2m6f** starts on the straight mile, and runs up it and once round, as the real race does. It had started on the round course.
- **Wide on the first bend**: horses no longer fan out 5 or 6 wide going into the first turn. See race-engine/README.md.
- **Camera**: The director no longer opens out to the whole field every 15 seconds. The zoom opens out more slowly. On a phone held upright, a moving camera stays within 58 degrees and no more than 30 m ahead of the leader: the back runners drop out of the picture rather than the camera zooming out. The tracking car stays within 52 m, the straight-course drone flies 9 m up (was 15) and the bend camera 10 m (was 14).

## Ascot's straight camera, hedges, and York's surroundings (21 Nov 2026, evening)

Owner, 21 Nov (phone screenshots of Ascot and York): "the camera tracking down the straight is still up in the air.. it
should be as if filmed from a van moving alongside the track.. it's also revealing the empty space behind the trees";
"the hedges are not aligning brightness to trees when in the foreground"; York: "trees and bushes being odd.. the course
icon on the bottom should move with the race and has a strange dot: the festival zones seem to be all over the place and
are not correctly disguising the edges. The advert boards are overlapping and flashing."

- **Ascot's straight course camera** (`courses/ascot-view.json` and its copy in `race-view/assets/course/`): the TV
  director's straight-course camera is the tracking car (`raceDirector.straight.camera: track_straight`, 3 m up, 5 m
  outside the stand-side rail, looking across at the far boards and trees) instead of the 9 m drone. Its climb over the
  crowd now starts at x 230 (about 200 yards out, where the crowd reaches the rail), not x 720, so it no longer rises
  for the last stretch before the stand camera takes over at 3f. The drone is still in the Controls menu.
- **The hedge** (`race-view/uplift.js`, `dressHedge`): its heart was a fixed dark green, never graded or hazed like the
  trees. It is now shaded as tree foliage (a neutral grey the trees' grading turns into the same greens as the foot of
  the crowns behind it), so hedge and trees match near and far.
- **The course map** (`final-furlong.html`, the dock): the runners' dots are drawn inside the map's turned group. York's
  map is turned round (`mapTurn` 180), and the dots were outside it, so they sat off the course and didn't follow the race.
- **York's boards** (`tools/course/york/perimeter.py`): 8.4 m wide boards had been set every 6 m, overlapping in the same
  plane, so they flickered. Now every 8.8 m (`BOARD_STEP`), and a last pass leaves out any board closer than a board's
  width to another. 330 boards, 316 overlapping pairs, became 262 with none.
- **York's festival car parks**: set out along the course like a street of tents (boards 20 m beyond the outer rail,
  trodden ground behind them, a row of marquees and kiosks facing the course edge to edge with flags and picnic tables
  in the gaps, the big top, viewing tower and balloon pods in a row behind), with a deep belt of trees behind and round
  both ends. They were a broad tan patch with pieces at random angles and a loose line of trees with haze behind.
- **York's trees and bushes**: the field and OSM hedges were rows of little trees on stalks; they are now hedges (kind
  `hedge`, belt 2: the soft look draws them as a run of the trees' own foliage). The farmland is a greener stubble
  (`#b9c587`, was a beige that read as sand under the haze). The 7f chute has boards and a belt along its inside and a
  deep belt across its far end, so the tracking car's look back at the field ends in trees, not open farmland.
- Rebuild York with `python3 tools/course/york/to_race_view.py` (needs numpy and shapely).
- **Every course (22 Nov, owner: "ensure these typical changes are also implemented in all courses"):** the race view
  leaves out any board that overlaps another, on any course (it found three crossing pairs on Ascot's far bend); the
  Rowley Mile's camera car stays 3 m up until the crowd at the rail about 1.2f out (its climb began at x 720, about 3.5f
  out, as Ascot's did; `tools/course/newmarket/to_race_view.py` and `newmarket-view.json`); Newmarket's clipped hedges
  (boxes) take the green of the foot of the trees' crowns, not the dark heart. The July Course's climb already began only
  at the stand camera's cut, and York's car has none. The map dots and the hedge shading were already shared by all.

### The same fixes on every course on this branch (22 Nov 2026, branch `claude/all-courses-fixes`)
This branch is `claude/generic-courses` (all the courses: Ascot, York, both Newmarkets, Goodwood, Doncaster, Newbury,
Epsom, Sandown, Chester and the 20 generic layouts) with the live game merged in, so it carries tonight's shared fixes
(hedges shaded as trees, map dots, the board guard in the view). On top:
- **Boards**: every course but Ascot, Newmarket and York had 8.4 m boards every 6 m (Doncaster 740 overlapping pairs,
  Newbury 925, the generic courses about 1,000 each). The scripts now space them 8.8 m apart (`real/perimeter.py`
  `BOARD_GAP`, Epsom's and Goodwood's perimeter scripts), and `tools/course/space_boards.py` re-spaced the built scenery
  files along the same lines, edge to edge, without rebuilding anything else: none overlap on any course now.
- **Cameras**: every course already uses the tracking car 3 m up all the way (path.tracking), with no early climb.
- Left for the owner: Goodwood's early views run out to an open horizon over the downs; at Epsom the camera car passes
  through the crowd on the hill about 5f out.


## Better horses in the quick game (21 Nov 2026)

Owner: "you get a lot of shit horses that can't do much … raise the lower threshold a bit … the top end should make up
a little as well: we get loads of 90-100 rated and it's tricky to get much higher". `breedFoal` (js/rules.js) adds
`ratingLift(peak)` to every age's rating: `RATING_LIFT.all` (3) for every foal, plus `RATING_LIFT.share` (0.4) of the gap
when its peak would be under `RATING_LIFT.under` (96). The board game's `breedPure` is untouched. Peak ratings, 5th /
median / 95th percentile, before → after: Blue-blooded mare × 4–5★ 105/115/125 → 108/118/128 (120+ 24% → 41%); Useful ×
3–4★ 95/103/114 → 98/106/117 (110+ 15% → 29%); Moderate × 1–3★ 81/91/102 → 91/97/105 (under 85: 15% → 0%); Tattersalls
Book 3 79/87/94 → 89/94/98 (under 85: 30% → 0%). Seasons started before keep their horses as they were (`S.lift` unset);
the daily card uses it from 22 Nov.

## Beginner counts trips in furlongs (22 Nov 2026)

Owner: "the sprint mile middle stater logic isn't quite making sense.. a horse may be a miler but in reality is lower rated for 7f". Agreed: plain furlongs, with the kinds kept as tags.

- Every trip in Beginner is a plain count of furlongs: 5f 6f 7f 8f 9f 10f 12f 14f 16f+ (`FURLONGS`, `furText` in rules.js). A race reads "Mile · 7f" on cards and labels, and "7f (Mile)" in sentences (`distShow`, `distSay`). A horse's best trip is "8–9f (Mile)" (`tripText`). A stallion or mare is "Mile · 8f, can run 6–10f" (`hcTrip`). The stallion filters are "Sprint 5–6f", "Mile 7–9f", "Middle 10–12f" and "Staying 14f+".
- The horse card (card.html) keeps the Sprint / Mile / Middle / Staying blocks behind the bars, now named at the top of each block, and puts the furlongs back under the bars.
- Wherever a horse meets a race (the planner, entries, the horse list, the picker), Beginner says what the trip costs in words: "1f shorter than his best of 8–9f: −5" (`tripCost`). The cost is still 5 a step on the ladder, so 9f to 12f is 3f but two steps, −10.
- The race view's racecard shows the Beginner trip the same way. Simple and Plus are unchanged (1m, 1m1f and so on).
- Owner, 00:32, with a phone screenshot of the draw: "Doesn't look live to me" (only the card's capitalised top line had changed, as "MILE · 8F"). The race cards' ladder now numbers every step in furlongs (5 6 7 8 9 10 12 14 16+), the race's own bold and green, the kinds named under the numbers; the top line keeps a small f ("Mile · 8f"). 00:40: "Add f on the bars and furlongs at the top of the cards": the bars read 5f 6f … 16f+ (the tightest cards drop the f except on the race's own); the top line says "8 furlongs" (the kind is named under the ladder just below), "8f" on a card under 270 px wide (a container query on `.rcd`).

## Glorious Goodwood and the Grand Tour (22 Nov 2026)

Owner, 22 Nov: "Can you add the glorious goodwood meeting please to the game. For the other courses.. I wonder about just
creating now a mix? Exclude generic courses for now. Use all courses and races through the year such that we do end up
playing all the courses a bit to help design them?"

- **All the courses on one line first.** The courses branch had been cut from Goodwood before its stands went in (17 Nov):
  Goodwood had no grandstand, the Trundle or the owner's 18 Nov notes. `claude/goodwood`, `claude/epsom` (the owner's 18 Nov
  19:24 notes), `claude/sandown` (stands set into the ground) and `claude/chester` (the city behind the walls, the festival
  to just past the post) are now merged in; each built scenery file is the course's own latest, its boards re-spaced
  (`tools/course/space_boards.py`). Every course branch is now part of main.
- **Glorious Goodwood** (`js/meetings/goodwood.js`): the fourth season. Ten races, two on each of the festival's five days
  (Goodwood Cup Day, Sussex Stakes Day, Nassau Day, King George Day, Stewards' Cup Day), from the real 2025 programme: the
  three Group 1s, the Group 2s and 3s and the big handicaps. At least two Group 1s and three handicaps on a card; usually
  quick ground; Goodwood's stalls take 22.
- **The Grand Tour** (`js/meetings/tour.js`): the fifth. Ten races through the Flat season on all ten real courses (Ascot,
  the Rowley Mile, the July Course, York, Goodwood, Doncaster, Newbury, Epsom, Sandown, Chester; no generic courses), two at
  each of five stages of the year (Spring, Early Summer, High Summer, Late Summer, Autumn), 62 real races to draw from
  (the Lincoln and the Guineas to the St Leger and Champions Day). Every card has at least 8 different courses and never
  two races at one course in a stage (`mix.courses`, `mix.dayCourses` in `mixOK`). A horse may run once at each stage, as
  at Newmarket. In 300 dealt cards: 8.4 courses on average, every course came up (Chester least, about 1 card in 1.5).
- **Rules** (`js/rules.js`): a race may name its own race in the view file (`view`: the Portland's 5f140y at Doncaster);
  `round` picks a course's round-course race on multi-course seasons too ("8r": Ascot's and Doncaster's round mile); a
  course's `max` caps the field at its stalls (Epsom 20). Screens say "week" or "season" from the season's own `bestWord`.
- **Cover**: five season buttons, three then two on a phone (`.menu-where`). Pictures: `img/goodwood-cover.jpg` and
  `-still.jpg` (Goodwood's racecard view), `img/tour-cover.jpg` (Chester's) and `-still.jpg` (Epsom's).
- **Build and server**: `game/tools/stage.py` packs the six new courses, their stands and Goodwood's long-view file and its
  pictures; `server/worker.js` takes scores for goodwood and tour (Plus, Simple and Beginner boards).
- **Checked**: every one of the 80 races (Goodwood's 20, the tour's 60 more) run by the race engine on its own course,
  with sensible times (the Derby 2:34, the Sussex 1:37, the Stewards' Cup 1:10); both seasons open with no errors and the
  engine loads all ten courses; the race view runs on each new course from the built game. Not checked on a real phone.

## Five races for everyone; Simple goes (22 Nov 2026)

Owner, 10:02: "5 races is actually enough for all versions of the game so I'd say we can get rid of all 10 race versions now and amend rules to suit this means we don't need simple mode probs now just beginner and plus". Asked: Plus money and mares the same as Beginner; Plus keeps racing distances (1m, 1m1f); fresh leaderboards for the five-race Plus.

- **Every new game** (Beginner or Plus, every season, the daily card too) has five races, one a day, £625,000 and three mares (one from each Weatherbys deck) plus the extra mare to buy (`S.five`, `isFive()` in rules.js; the race mix is Beginner's: at least one Group 1 and one handicap). The Grand Tour's five races are each at a different course.
- **Plus** is Beginner with the team cards, and racing distances. The team numbers that count races or money have a five-race size (`byFive` in team.js): Powerhouse £75,000 / £150,000 / £225,000 (half); a jockey rides 1 / 2 / 3 of your races (was 3 / 4 / 5 of ten); the Sales Scout takes 1 / 2 / 3 races (was 2 / 3 / 4); a trip or Big-Race Jockey needs one race of his kind on the card (was two). Trainer jobs, the draft (6 points) and the other owner cards are unchanged.
- **Simple** is gone from the cover and the "How do you want to play?" choice. Whoever had chosen Simple gets Beginner (the other way to play without a team); someone new starts on Beginner.
- **Games already under way** finish as they were started: a ten-race Plus or Simple game keeps its ten races, budget and six mares, its words say ten (`bw` turns the meetings' five-race words back), and it posts to the old board. Titles go by half the prize money in a five-race game.
- **Leaderboards**: five-race Plus posts to new boards (`royal-ascot-plus`, `newmarket-plus`, `york-plus`, `goodwood-plus`, `tour-plus`; server/worker.js); the cover shows those. Beginner's boards were always five races and carry on. The old ten-race Plus and Simple boards stay for the games started before.
- The meetings' words (draw, lede, how to play) now say five races, one a day.

## Goodwood: cambers, run-in boards, distant woods and the "overlapping planes" (22 Nov 2026, evening)

Owner, 22 Nov (phone screenshots of Glorious Goodwood): "the cambers are too intense in areas the final straight is wild
in its slope across the track? The advert boards on that high straight are still wrong and hidden in the trees ...
Bushes in the far distance are showing bluer than other stuff.. And there is also some strange geometry of plains
overlapping on some portions of the track."

- **Cambers** (`tools/course/goodwood/calm_camber.py`): the turf lay on the real ground (a height every 20 m), so the
  slope across the track was the hillside's: 6-7% on average, 16% on the run-in, 25% past the post. The ground grid is now
  10 m and, across the track, keeps a quarter of the real slope and never more than 3% (the run-in: 1.5% on average, 3%
  at most); the middle of the track stays at each route's own height, so the race and every rise and fall along the
  course are unchanged; it eases back into the real hillside over 35 m beyond the rails. The crowd moves with the
  ground; the stands moved under 0.3 m.
- **Run-in hoardings** (`tools/course/goodwood/run_in_boards.py`): the 22 big boards in angled pairs 13-17 m out on the
  wooded slope (92 trees within 18 m of them) are now 24 in one even row 11 m beyond the far rail, 12 m wide with 8 m
  gaps, each turned halfway towards the stand camera (at most 30 degrees), standing in front of the slope's trees.
- **"Overlapping planes" and the bluish band**: the ground layers each skipped spots on screen that an earlier layer had
  claimed (a stencil). From Goodwood's crest the turf 400 m off, behind the hill, was drawn first, so the hillside in
  front was skipped and the far turf and the trunks and dark undergrowth of the trees in the valley showed through it, as
  dark plates and a slate band. On a course with real ground (`drapeTurf`: Goodwood, Epsom, Sandown, Chester, Doncaster,
  Newbury) the ground and turf are now drawn by depth (`RELIEF` in final-furlong.html; the flat far ground still only
  fills where no ground is). The turf there is the track's one outline cut into 5 m pieces on the ground, not six route
  strips over one another (`?turf=routes` brings the strips back for checking).
- **Distant woods**: Goodwood's woodland canopies were lit as plain surfaces, so far off they stayed darker and fuller
  than the trees beside them; they now take the trees' own shading (graded up their height, paler and flatter far off).
- **Everywhere**: the tree patches, flats (roads, paving, fields), line strips and the field's shadows are drawn a fixed
  step in front of the ground (`polygonOffsetFactor` 0, was -1 or -2: that part grew with how edge-on they were seen);
  each tree's patch lies on the slope under it. Ascot, York and the Rowley Mile render identically before and after.
- Goodwood's build (`to_race_view.py`) runs both new steps after writing its files (`after_build`).
- **Course maps the right way up (22 Nov, owner: "Newbury course diagram is upside down")**: Newbury, Doncaster and Chester,
  and the 11 left-handed generic courses, had the stands above the straight on the dock's map; `mapTurn` 180 now (in
  `tools/course/real/<id>.json` -> view, and `tools/course/generic/dressing.py` for the generic ones), so every course's
  map has its home straight along the bottom and the stands below it, as Ascot's, York's and Epsom's. The July Course and
  Sandown are left as they are: their stands are on the same side as the rest of the course.
- **No more missed breaks (22 Nov, owner: "sack off missing the break it's pointless and annoying")**: `MISS_P_KEEN` and
  `MISS_P_CALM` are 0 in `race-engine/settings.json` (and its copy in `race-view/assets/engine/`, and the bench's): no
  horse misses the break (it was 5.5% of keen horses and 0.4% of calm ones, 0.5 to 1 s slow away). Checked: 2,000 races
  on five courses, none. The rule is still in the engine, so the Race Lab can turn it back on for a test.
- **Sandown and Doncaster tidied (22 Nov, owner's screenshots)**:
  - *The rails' shape* (Sandown: "all bent and wobbly and not realistic"; Doncaster: "some odd shape where the course
    meets the straight"): OpenStreetMap's outline had the rails turning the wrong way for 50 to 100 m at a time (a 16
    degree S in Sandown's back straight, a kink just before Doncaster's home bend). `tools/course/real/fair_rails.py`
    (switched on by `view.fairRails` in the course's source) makes each route turn one way only, keeps every point its
    distance from the post, and works the heights and bends out again. Doncaster's straight mile is now dead straight and
    the world turned 1.2 degrees onto it, so the stands, the walk and the lawn line up with it. Par times recalibrated.
  - *Furlong poles* (Doncaster: "scattered in the middle of the track"): they stood a fixed 27 m off the x axis. Every
    course's poles are now k furlongs round its own rail, just past the outer edge of the turf, turned along it, with the
    painted line across the track from there (`line`). Newbury, Chester and the generic courses mended without a rebuild
    (`tools/course/fix_poles.py`): Chester's had stood up to 400 m out in the fields.
  - *Nothing on the turf*: paving and trodden ground cut back off the track, and no festival piece, person or tree on it.
  - *Doncaster's boards* ("massive"): the run-in hoardings are the size of every other board (were 2.4 times, 14 m
    wide), every 20 m, 5 m behind the far rail.
  - *Doncaster's festival* ("all over the place … facing the wrong way and barely any crowd"): the big pieces in rows
    along the rail, every one square to the track (`rows`, `faceTrack`), three times the crowd, most of it round the
    pieces and facing the racing, a deeper crowd on the rail.
  - *Sandown's cameras* ("on the wrong side on the round course"): the tracking car runs outside the course, 7 m off the
    rail, all the way round; the finish is from the stand side like every other course (it had been in the infield,
    among the balloon pods); the first time past the stands is the head-on from the west bend. The infield car is still
    in the code, out of the running order.
  - *Sandown's surroundings* ("trees and hoardings needlessly far from the track"; "trees in the middle … individual
    floating"): boards 12 m off the turf (were 20), the belt of trees 17 to 47 m (were 25 to 55); boards along the
    inside rail round the far side, which the tracking car now looks across at; the golf course's trees in copses of 5
    to 11. Boards and trees in the fixed cameras' sight lines to the track are cleared (backs of boards had stood in
    front of the field).

## Stayers (22 Nov 2026)

Owner: "goal distances are coming in typically lower than the parents' average … it's almost impossible to get a
staying horse let alone a good one … very few opportunities to get them at auction, and they are typically not good
enough for the Group 1 races". Measured over every legal mating (40 foals each): parents averaging 1m–1m2f gave foals
0.3–0.9 of a trip-step shorter than themselves (the board game's SPEED_PULL 0.6 leans to the faster parent); from 1m2f
parents only 1 foal in 10 reached 1m6f+, 3–4% were 1m6f+ and rated 115+; the Gold Cup's field came from the same bands as
any Group 1 (its winners rated 125 median). `STAY` in js/rules.js, for seasons from now (`S.stay`; daily card from
23 Nov): `speedPull` 0.5 (the foal's best trip lands in the true middle of its parents' when neither is a sprinter; a
sprint parent still often wins out), the stayer's boost 1m6f +5 / 2m+ +8 (was +3 / +5), pattern and conditions races at
1m6f+ draw their fields 5 points lower (`bandDrop`; their colour bands with them; handicaps unchanged), and two staying
pedigrees guaranteed in each Tattersalls Book (was one). After: middle-distance parents' foals −0.4 to +0.5 steps of
them; 1m2f+ parents 1m6f+ 53% (was 19%); 1m6f+ and 115+ from 1m4f+ parents 16–27% (was 11–16%); the best staying
matings (Sea The Stars or Nathaniel on a 4–5★ staying mare) 85–93%; Gold Cup winners' race-day rating median 125 → 120;
staying lots (both parents 1m4f+) at a sale 7 → 10.

Then (owner: "the match means more towards them … don't always give me a staying mare, but we do need to ensure that
there are mares or lots that have staying pedigrees"): when both parents' best trips are 1m4f or more the foal goes a
step shorter than their middle only 12% of the time and a step longer 45% (`STAY.leanShort` / `leanLong`; a third each
before): 1m4f+ parents now 1m6f+ 90% and 2m+ 62% of the time (1m6f+ and 115+: 28%). The dealt hand stays the luck of the
draw (a 1m4f+ mare in it about 3 hands in 4); when the card has a race at 1m6f or further, the extra mare you may buy is
always offered with a stayer among the two turned over, whichever deck (`STAY.offerStayer`; was about 2 in 3), and each
Tattersalls Book holds about 2.5 staying lots (both parents 1m4f+; was about 2).

## A horse's options, age by age (25 Nov 2026)

Owner: "the sort of development age recommendations etc need to be slightly tidier there is a lot of info on there I'd just do it by age rather than having main recommendation and then the ages?"

- The Best fit / Big purse block at the top of a horse's (and a new foal's) options is gone: the options are age by age only ("His options, age by age"), the best age still marked Best path and its best race still tagged Best fit (or Big purse) in place.
- Each race says only its rating there, what the trip costs and where that ranks ("Rated 101 (2f shorter than his best of 9–10f: −10), 4th of 15 on ratings."), in plain type, not the italic paragraph; the stars give the class. A trainer's tune-up still gets its line.
- The races a horse can't run at an age fold into one line ("+ 2 races he can't run at 3") that opens to the list.
- "Perfect fit" only for a race at the horse's best trip; off it, the best race is the "Best fit".
- The "Nothing flagged yet" line under the options went (the bar at the foot already says it); a foal keeps its "Not sure yet? Save him as a 2-year-old…" note.

## Three seasons on the cover, clearer rules and guides (25 Nov 2026, evening)

Owner, 23:15–23:19: "leave only ascot, Newmarket and grand tour to the pick your course options ... The other courses can be accessed via the race lab but should be in the grand tour"; "the map unveil thing does a weird skip on the mobile games"; "make sure it's clear ascot is one horse per race… other courses are mixed"; (iPad screenshot) "the race cards in the planner should be consistent"; "ensure in the jockey club races unveiling there is a pop up with clear descriptions of what the races mean what horses qualify etc"; "we need to explain mares.. and stallions and what the cards mean".

- **Cover**: Royal Ascot, Newmarket and the Grand Tour only. York and Goodwood stay in the Grand Tour and the race lab; a remembered York or Goodwood opens Royal Ascot (`?season=york` / `?season=goodwood` still open one).
- **The arrival film on a phone** (cover to the map): the board is wider than a phone held upright, and the film used to land where the board happened to sit, then the board jumped across to the Jockey Club. The board now slides to the place the guide shows next before the film (`BOARD.panTo(id, true)`), so the film lands where the board stays.
- **Runs per horse**: Royal Ascot "One horse per race, and each horse runs only once at Royal Ascot"; Newmarket and the Grand Tour "One horse per race, but a horse can run more than once: at every meeting / stage of the year it qualifies for, once at each". In bold on the programme, in the entries, the how-to and the guide; the cover's buttons say "each horse runs once" / "a horse can run again".
- **The planner's race cards**: every card the same: the name and grade, then the trip and the rating it needs, then age, who can run and the prize, all under the name (they wrapped differently by width on an iPad).
- **What the races mean** (js/ui-flow.js `showGuide("races")`): a sample race card, then the grade, the trip, the age, who can run, the rating it needs, the prize and the runs rule. Comes up once by itself as the draw's cards land; a "What the races mean" button beside the draw's Next and on the programme opens it again.
- **Mares, stallions and their cards** (`showGuide("stud")`): the stud's key points, a real mare's and stallion's card, then what each part means (stars and the three Weatherbys decks, trip, peaks, line and family with the outcross numbers, going, fee, unproven) and who can go to whom. In place of the stud's key points the first time; "How mares and stallions work" by the mares and by the stallions opens it again.

## The season off the address (25 Nov 2026, late)

Owner: "Is there a way I can change the website name? To remove the Royal ascot bit?" … "https://thoroughbreddigitalgame.trevorastevenson.workers.dev/?season=royal-ascot is the webpage I have". The page still reads `?season=` (and remembers it on the device as before), then takes it off the address bar with `history.replaceState`, so the address reads plain https://thoroughbreddigitalgame.trevorastevenson.workers.dev/. Links with `?season=` still open that season; other bits of the address are kept. `window.SEASON_IN_URL` tells the cover the page was opened on a season (it opens on the Daily Challenge, as before).

## The board's sounds: no more hiss (25 Nov 2026, late)

Owner, with a film of Royal Ascot's race week on an iPad: "what on earth is this sound? This needs removing", then "some gentle countryside town sounds and galloping would be a good background to the map and menus".
- The sound was the "crowd": filtered white noise wobbling up and down (`murmur`), loudest in race week, under the sale ring, the Jockey Club, the stables and Palace House too. It's gone from every place (src/board.src.js `runScene`); the places keep their own sounds (hooves, whinnies, the auctioneer and gavel, the clock, the bells).
- Race week: the horn once as it opens (it came round every 12 seconds), and a field galloping past, far off, every 10 to 16 seconds.
- Under everything, on the map and the menus (`runBed`): a softer breeze and the birdsong as before, and every 12 to 26 seconds one far-off thing: a string cantering past, the church clock, a horse calling from a yard, or the rooks.
- A win and the season's result (`Sound.cheer`): the horn and the bells, not a burst of noise.

## A guided first game; the Daily Challenge first (26 Nov 2026)

Owner, 09:09: "please make sure all the instructions are pop ups and super clear ... particularly in beginner mode"; 09:16: "its about being as intuitive as possible and taking people to different points etc.. not over infoing them.. doing little bits automatically as examples .. its about guiding them through not just saying a load of text"; 10:15: "on the main home screen can you put the daily challenge to the top please so its obvious that people should click on that on first visit".

- **The guided first game** (js/ui-flow.js, `TOUR`): a Beginner's first game on a device. A gold ring round the real thing to tap and a bubble beside it, one line at a time; it waits for the tap (or Next). Steps: the map to the Jockey Club; the race cards; on to the stud; tap a mare; **the guide picks a stallion for the first mare** (one she can go to, no more than a fifth of the budget, another sire line if there is one, the most stars for the money, a trip near hers) so the Breed button is ready; the foal's rating, trip and going; flag a race; keep or develop it; the race planner and back to the stud; breed the others yourself; on to the sales; the Books; bring a lot into the ring; Bid; on to entries; Fill empty races; off to the races; Watch or Sim. "Skip the guide" on every bubble; finished or skipped, it doesn't come back (`localStorage tb-tour`). A step waits until the screen has settled (four ticks of 0.4 s).
- While it runs, the steps' key-point pop-ups and the planner's tips stay away; the stud's mares are dealt without waiting for them (and, if the stud is painted again mid-deal, into the new table rather than left in their decks).
- **Less text everywhere else**: a step's pop-up is its few key points, with the longer explanation behind **Tell me more**. "What the races mean" and "How mares and stallions work" no longer pop up by themselves; they're on their buttons. The guides for the sales, entries, race week and the result are written (behind Tell me more).
- **The front page**: the Daily Challenge first, in a gold frame, with **Start here** until a game has been played on the device; Career second.

## Instructions: bubble after bubble, with Next; on or off (27 Nov 2026)

Owner: "Still not sure the instructions are as ui friendly as id hoped for.. it should be pop pop pop pop all the way through with a next button or a turn off instructions at the top or first page or something"; "A beginner should basically have everything explained in bitesize chunks".

- **On or off** for the device (`localStorage tb-instr`, js/ui-flow.js `instrOn`/`setInstr`): an Instructions On / Off switch on the Daily Challenge page under Beginner and Plus; a **?** Help button at the top of the game, beside Sound; "Turn off instructions" on every bubble and on each step's pop-up. On by default.
- **Beginner, on**: 45 short bubbles, each pointing at the one thing it's about, each with **Next** and a count ("2 of 7"): the draw (each part of a race card: the grade, the distance bar, the age, who can run, the prize), the stud (the mares, stars, trip, peaks; the guide picks the first mare and her stallion as an example; his fee; Breed), the foal (its facts, its card's bars, its races, a flag, keeping it), the race planner, breeding the rest, the sales (the Books, a lot's sire and dam, the match, reserve and guide, into the ring), the auction (the price, Bid, the clock, bid for me, leave), entries (Fill empty races, each runner's rating and rank, off to the races), race week (the going, the pace, Watch or Sim) and the season's result, which asks whether to keep the instructions on for the next game.
- **Next** does the tap for you where a bubble asks for one (the first time, as an example: open the Jockey Club, tap a mare, Breed, flag a race, keep the foal, bring a lot into the ring, fill the races), except where it can't be undone (leaving the stud or the sales, going to the races): there Next only moves on and the bubble says what to tap.
- **Plus, on**: each step's short key points (with Tell me more). **Off**: nothing pops up; the **i** on each page still explains it.
- Fixed on the way: the guide's `.gd` style had been laying out the race week's going days (`.gd` there too); the guide's lists are now `dl.gdl`.

## The guide shows how to choose, not what to choose (28 Nov 2026)

Owner: "For the guide I wouldn't sort of push people towards a specific match, just offer the process". The guide no longer picks a stallion for the first mare. Its stud bubbles now go: choose her a stallion (the distance filters), which ones she can go to (greyed out ones she can't; better stars cost more), how well each matches her (outcross best, same line or same family worse), his fee (keep some back for the sales), tap the one you want (Next only moves on; the choice is the player's), then Breed. Flagging a race for the foal is also left to the player (Next doesn't flag one).

### Stud and planner tightened (29 Nov)
- The stud shows your three mares plus a fourth "+ One more mare" tile in the same row. Tapping it opens a small
  pop-up to choose the deck (Blue-blooded, Useful or Moderate); the two mares turned over then appear just under
  your hand. The old separate "One more mare" section with its big decks has gone. The tile fades in after the deal.
- Race planner, By race: on a laptop the days now sit three across, on an iPad held upright two across (was two
  wide columns, or one on an upright iPad). Phones are unchanged.
