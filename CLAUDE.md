# Heistle: project guide for Claude Code

Heistle is a daily logic puzzle web game. Each day, players place six heist crew members into rooms of a 3×3 floor plan so that every crew member's demands are met. It's built as **one self-contained static file, `index.html`**, with no build step, no framework and no dependencies beyond Google Fonts. All art is embedded in the file as base64 PNG data.

The owner draws the pixel art and makes the design decisions. Ask before changing game rules, difficulty or the look.

## Repository layout

```
index.html               The whole game: CSS, HTML, JavaScript and embedded art
.nojekyll                Tells GitHub Pages to serve files as-is
CLAUDE.md                This guide
README.md                Short public description
art/crew/                Crew sprites, 16×16 PNG, <Name>_happy.png / <Name>_sad.png
art/rooms/               Room backgrounds, 48×40 PNG, one per room
art/ui/                  alarm_base.png, alarm_ringing.png (16×16), bg_tile.png (32×32)
tests/puzzle-audit.mjs   Puzzle quality checks (run with Node 18+)
```

The PNGs in `art/` are the owner's source files. The game doesn't load them. It uses copies embedded in `index.html`, so a changed PNG must be re-embedded (see "Changing art").

## Hosting

- **GitHub Pages** serves `index.html` from the root of the `main` branch. There's no build, so pushing to `main` publishes.
- A copy also lives as a public page on claude.ai. Updates there are separate from this repo.
- A Netlify site named `heistle-game` was created but never deployed. Ignore it unless the owner brings it up.

## How the game works

- **Crew (6):** Pixel (Hacker), Tank (Muscle), Hawk (Lookout), Wheels (Driver), Pip (Rookie), Velvet (Grifter). These are defined in `CREW`.
- **Rooms (13 types):** Each heist uses 9 of them. The Vault and Server Room are always included, and 7 others are picked at random. Rooms are defined in `ROOMS`, each with tags:

| Tags | Rooms |
|---|---|
| Exit + Window | Lobby, Rooftop |
| Exit | Loading Dock |
| Tight + Exit | Laundry Chute |
| Window | Security Office, Gallery, Kitchen |
| Tight | Air Vents, Storage Closet, Elevator Shaft |
| None | Vault, Server Room, Boiler Room |

- **Board terms:** rows are floors (top, middle, ground) and columns are wings (west, center, east). "Next to" means sharing a wall: up, down, left or right, never diagonal.
- **Demand types** (the `k` field of each rule):
  - **About one crew member's own room** (`UNARY` in the solver): `inRoom` (Easy only), `notInRoom`, `tag`/`notTag` (Window, Exit, Tight), `adjRoom`/`notAdjRoom`, `row`/`notRow`, `col`/`notCol`, `corner`/`notCorner`, `seeRoom` (same floor or wing as a room, not in it), `adjTag` (a room with a given tag next door).
  - **About two crew members:** `adjCrew`, `notAdj`, `sameRow`, `notSameRow`, `above`, `westOf`, `farFrom` (different floor and different wing).
  - **About the whole board:** `lone` (no crew next door), `nbrs` (exactly n crew next door), `floorAlone` (no other crew on their floor), `emptyNext` (at least one empty room next door).
  - A new type needs four things:
    1. An `add(...)` call in `candidates()` with a true-for-the-answer test and wording.
    2. A weight in `W` for Easy, Medium and Hard.
    3. If it depends only on the owner's room, an entry in `UNARY`.
    4. If it depends on crew it doesn't name, a case in `ruleState()`, so instant mode shows ✓ or ✗ only once the result can't change.

    Then run the audit.
- **Placing crew:** one crew member per room, so three rooms stay empty. Players can tap a crew member in the tray or the dossier and then tap a room, drag on a touch screen, or use mouse drag and drop on desktop.
- **Two play modes, set by difficulty (`S.live = d < 2`):**
  - **Easy and Medium (instant reactions, like Is This Seat Taken?).**
    - Every demand shows ✓ (met), ✗ (broken) or · (not decided yet, because someone it mentions isn't placed). `ruleState()` decides this.
    - A crew member with a broken demand gets a sad face and a red room right away.
    - The heist wins the moment everyone is placed and every demand is met. There's no Go button and no alarms.
    - The score is the number of moves (`S.moves`), shown in the header.
  - **Hard (hidden check).** No reactions until the player presses Go.
    - Any arrangement that meets every demand wins.
    - Otherwise, each crew member out of place compared with the nearest valid answer gets a red room and a sad face, the ✓/✗ marks appear, and one alarm goes off.
    - After 3 alarms the player is busted and the answer is shown.
- **Share card:**
  - Easy and Medium: one square per move (🟥 if anyone was unhappy after it, else 🟩), 10 to a row, last 30 moves only, then "Clean getaway in N moves".
  - Hard: one row of 🟩/🟥 per attempt, one square per crew member.
  - Both add the hint count and end with the game's link (`SITE`).
  - Never put rooms or crew positions on the card. It would spoil the daily heist.
- **Sound:** short square-wave blips made with the Web Audio API, with no audio files. The sounds are pick up, place, happy, sad, alarm and win (`SFX`, `sfx()`). A speaker button in the header mutes them, and the choice is saved in localStorage as `heistle-sound`.
- **Bar under the map (`#status`):** while a crew member is picked up or dragged, it lists their demands (`wants()`). After a move, one crew member reacts in character (`LINES`, `reaction()`). Reaction lines are about mood only, so they never reveal a demand or answer. In Hard, only neutral lines show until Go.
- **Demand wording:** each crew member has their own voice in `VOICE`, for example Hawk's "Needs a window to keep watch." The text never changes what a demand means. Every line has to name its condition plainly (window, exit, tight space, corner, next to someone, and so on). Changing the wording doesn't change any puzzle.
- **Daily heist:**
  - The seed is `heistle-${year}-${month}-${day}` from the player's local date.
  - The heist number counts from #1 on 2026-12-14.
  - Difficulty by weekday is set in `DOW = [2,0,0,1,1,1,2]` (Sun..Sat): Easy on Monday and Tuesday, Medium Wednesday to Friday, Hard on Saturday and Sunday.
- **Practice heists** use a random seed and a difficulty the player chooses.
- **Warm-ups:** three hand-made tutorial puzzles (`WARMUPS`, inside the GEN markers) with 2 to 4 crew on 1 or 2 floors. First-time visitors start there and can skip. The "Warm-ups" button replays them. The audit checks that each has exactly one answer.
- **There's no saved progress.** Reloading starts the day's heist fresh. The only things saved are the sound setting and whether the warm-ups were seen (`heistle-warmup`).

## Code map (inside `index.html`)

The script at the end of the file has two parts.

**1. The puzzle engine, between `// GEN-START` and `// GEN-END`.** It's pure JavaScript with no DOM access, so `tests/puzzle-audit.mjs` can load it directly. Keep those markers.

| Name | What it does |
|---|---|
| `rngFrom(str)` | Seeded random number generator. Puzzles must stay deterministic. |
| `CREW`, `ROOMS`, `TARGETS` | Crew, room types and heist target names |
| `PERMS` | All 60,480 ways to put 6 crew into 9 rooms |
| `W` | Weights for each demand type at Easy, Medium and Hard |
| `candidates(sol, rooms)` | Every demand that is true for a given answer, with its dossier text |
| `generate(seed, d)` | Picks the rooms and the answer, adds demands until only one arrangement works, then removes any demand that isn't needed |
| `solvePath(P)` | Human-style step-by-step solver. It produces the hint steps and is also used to measure difficulty. |
| `LEVEL`, `generateLevel(seed, d)` | Generates puzzles until the solving path fits the level (details below). This is what the game calls. |

Difficulty targets used by `generateLevel`:
- **Easy:** no "imagine if" steps (`kind: 'try'`), at most 2 steps linking two crew members (`kind: 'rule'`).
- **Medium:** no "imagine if" steps, at most 5 linking steps.
- **Hard:** at least one "imagine if" step, or 6 or more linking steps.
- **Every level:** no crew member gets more than 4 demands or the same kind of demand 3 times.

**2. The UI, after `// GEN-END`.**

| Name | What it does |
|---|---|
| `S` | Game state: placement, selection, alarms, log, hint position |
| `start()` | Generates a heist and resets the state |
| `draw()` | Re-renders the board, tray, dossier, status bar and hints |
| `move()` | Places or removes a crew member, swapping if the room is taken. Counts moves and calls `react()` in instant mode. |
| `ruleState()`, `react()` | Instant mode: met, broken or not decided yet for each demand; sad faces; automatic win |
| `go()` | Hard only: checks the placement, sets the red rooms, checkmarks and alarms, ends the game |
| `shareText()` | Builds the share card text |
| `sprite(c, mood)` | Crew image tag. Moods: `'h'` happy, `'u'` sad, `'c'` celebrating (happy face plus a hop animation). |
| `ART`, `ROOM_ART`, `ALARM_BASE`, `ALARM_RING` | Embedded art as base64 data URIs |

**Important:** any change to the puzzle engine, including the order of random draws, changes every daily heist, today's included. Tell the owner before shipping a change like that.

## Look and pixel-art rules

- **Fonts:** Silkscreen for headings and the Go button, Rubik for body text, both loaded from Google Fonts.
- **Colors:**

| Use | Color |
|---|---|
| Page background | `#0f2d52` |
| Panels and header | `#0a1f3a` |
| Lines and room borders | `#7fb8ff` |
| Gold accents | `#ffc94a` |
| Alarm red | `#ff5a5a` |
| Sprite outline | `#bfdcff` |

- **Integer scaling only.** The CSS variable `--s` is 4 on desktop, 3 at 1180 px wide or less, and 2 at 520 px or less. Crew, rooms, alarms and the background tile are all sized as multiples of it with `image-rendering: pixelated`. Never let art scale by a non-whole number.
- **Rooms:** the art is 48×40, drawn at the bottom of each room. CSS adds a solid `#0a1f3a` strip 6 art pixels tall above it for the room name and tags.
- **Room art style:**
  - Wall: `#0a1f3a` at 60% opacity, so the grid shows through.
  - Floor: `#122c4c` from row 33 down.
  - Teal `#69bbbf` frames mean Window or Exit.
  - Yellow-black hazard stripes mean Tight.
  - Keep the bottom center clear, because that's where the crew member stands.
- **Crew:** 16×16 sprites. The embedded copies have a 1-pixel `#bfdcff` outline baked in, including diagonals, which makes them 18×18.
- **Phones (520 px wide or less):**
  - A fixed bottom bar holds the status message, Hint, Clear and Go.
  - The floor plan pins to the top on screens at least 600 px tall.
  - Tag chips are hidden on rooms that have art. Rooms without art always show their chips.
- **Missing art:** the Laundry Chute has no room art yet, so it shows its "Tight" and "Exit" chips.

## Changing art

1. Put the new PNG in `art/` at the right size: 48×40 for a room, 16×16 for a crew sprite.
2. Base64-encode it and replace the matching entry:
   - Rooms go in `ROOM_ART`, keyed by the exact room name, such as `'Laundry Chute'`.
   - Crew go in `ART[name].h` or `ART[name].u`. Add the 1-pixel `#bfdcff` outline first. Pillow works well for this: make an 18×18 canvas and color any transparent pixel that touches an opaque one, including diagonally.
3. Check the board at all three scales (4×, 3×, 2×) and in the red alarm state.

## Checks before every push

1. Run `node tests/puzzle-audit.mjs`. It must print "All checks passed." To test more heists, pass counts: `node tests/puzzle-audit.mjs 365 100` checks 365 days and 100 practice heists per level.
2. Open `index.html` in a browser and play an Easy or Medium heist through to a win. Also play a Hard practice heist, trip one alarm and open a hint.
3. If the layout changed, check phone sizes 390×760, 360×640 and 375×560 and a desktop width.
4. Keep everything in the one self-contained `index.html`. Don't add a build step, frameworks or other outside requests.
