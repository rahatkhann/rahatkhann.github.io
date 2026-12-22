# Progress

> **Resume here (2026-12-21).** The site is the photo-globe gallery in `src/gallery` (live at https://rahatkhann.github.io, deployed on every push to main). The intro (`flight.ts`) is a ship flight: blast, light speed, then the globe; replay it with `/?intro=1`. **Next:** real photos for the 12 blog posts (`src/gallery/images/<post id>.webp`). Tests: `node scripts/qa/gallery.mjs` against `npm run preview`.
>
> **Earlier (2026-11-19), before the redesign.** All briefs so far are done and committed; nothing pushed, no remote yet. The real content is in: `npm run todo` lists only the four project photo slots (the portrait is in). **Next:** the user drops the project photos into `content/media/` (see content/README "Photos waiting for a file"), optionally sets `links.json → booking` and the corkboard notes key (`content/NOTES-SETUP.md`), then deploys (see "Deploy"). Dev: `npm run dev`. QA (against `npm run build` + `npx vite preview --port 4173`): `node scripts/qa/content.mjs http://localhost:4173` (every page at 1440/390 + text audit), `terminal.mjs` (Room guide + terminal transcript), `room.mjs` (room at 1440/1920/390 + overlaps), `album.mjs` (photo frames + album + kitten nooks), `final.mjs` and `flow.mjs` (navigation). In Git Bash, pass route filters with `MSYS_NO_PATHCONV=1` (otherwise `/projects/x` becomes a Windows path).

## Done: "Family photo frames on the bookcase" (brief received 2026-11-19)
Commit when done; never push.
- **Removed:** the globe (EXPERIENCE) and the multimeter (PROJECTS). This covers their art, interactions (desk.ts), the drag CSS, room.json entries, Room guide entries and the README.
- **Album data.** `room.json → album`: up to three `{ file, caption, alt }` (files in `content/media/room/`). The defaults are "Family", "The cousins" and "A night to remember", with descriptive alt text.
- **Build** (`scripts/content/album.ts`, cached by content hash). For each photo:
  - a 240×180 duotone "print": greyscale, contrast reduced to 10–90%, mapped ink → ochre → paper, with deterministic grain, ~10KB webp;
  - full-colour originals at 960 and 1600w (60–360KB), which load only when the album opens.
  - These live in `public/generated/room/`, and `content.room.album` carries their URLs.
- **Frames** (`photoFrame()` in `art/bookcase.ts`, `data-obj="photo-1..3"`).
  - A 52×39 opening (4:3), each frame different: thin brass (−2.5°), dark wood with a bevel (+2.2°), cream with a burgundy mat (−1.8°).
  - Each has an easel strut under the frame, a contact shadow and a glass glint.
  - A paper knockout sits under each frame, because the `.c` colour layer multiplies and the back-panel hatching would otherwise print through the photo. The glint uses an inline style, because `.k` would ink it dark.
  - Placement zigzags down the bookcase: PROJECTS right, EXPERIENCE left, VLOGS right (ME's portrait frame is left). Each has a few spines between it and the centred items, so it stays clear of the label plates, which grow on phones (`--plate-k` 1.37 at 390).
  - With `"photos": { "on": false }`, the shelves get their old fillers back.
- **Happy.**
  - Empty nooks beside the two lower frames (`NOOKS`; 60 on EXPERIENCE, 66 on VLOGS; the kitten is ≤ 64 wide at the bookcase depth) become waypoints `shelfV` / `shelfE` (surface `shelf`).
  - Jumps: rug ↔ shelfV ↔ shelfE.
  - A `shelf` behaviour (weight 0.55) sits or loafs there for 8–18s, then comes down. The way down is planned from the shelf.
- **Interaction** (`features/photos.ts`).
  - Each frame is a room object: lift + burgundy outline + the PHOTO tag. A click or Enter opens the album at that photo.
  - The Room guide shows one entry ("Photo · Family photos. Click to flip through the album."). Objects can name their room.json entry (`config: 'photos'`), so it isn't listed again under "Also in the room".
- **Album** (`src/room/album/`, a lazy 4KB chunk + CSS).
  - A cream album page with a binding shadow, black photo corners, the original photo, a handwritten caption (`Caveat Album`, its own full subset; only the open album downloads it; the homepage's lowercase Caveat stays 14KB) and an "n / 3" counter.
  - Navigation: ←/→ buttons and keys (wraps), touch swipe. Esc, CLOSE or a click outside closes it, and focus returns to the frame.
  - role=dialog + aria-modal, focus trap, alt text. Reduced motion: no slide or scale.
- **QA** (`scripts/qa/album.mjs`, 26 checks; all pass on the production build):
  - no original before opening;
  - the hover tag and lift;
  - opens on the clicked photo; arrows, keys and wrap;
  - focus trap; Esc returns focus to the frame; click outside;
  - the guide entry; globe and multimeter gone;
  - frames clear of the label plates at 1440, 1920 and 390;
  - at 390: guide → album, swipe both ways, the page fits, CLOSE;
  - the kitten in both nooks, covering no frame.
  - `room.mjs`: no overlaps or console errors at 1440, 1920 and 390.
  - Shots: `.cache/qa/album-final/`, `.cache/qa/photos/room-final-*.png`, `room-final-390-bookcase.png`.

## Done: the portrait (2026-11-19)
- `content/media/portrait.jpg` (1536×2048, full length in a colonnade) is framed by `photoCrop: [0.263, 0.337, 0.533, 0.5]`: a 4:5 crop centred on the face, from just above the hair to mid-chest. The same crop is in `site.json` (homepage) and `about.md` (cover).
- `croppedPhoto()` (scripts/content/riso.ts) applies a crop for the cover pipeline (then a centre fit, not `attention`), the homepage portrait, and row previews/thumbs (cut once into `.cache/crops`).
- The About page shows the real photo above the bio (`.about-photo`, framed like the homepage print). `site.portrait` in content.json is a build output. The cover stays the two-colour riso print of the same crop.

## Done: "Real content + final room placement" (brief received 2026-11-19)
Use only the facts given; no phone number; no El Camino; focus on USC. Commit after each step; never push.

| Step | Status |
|---|---|
| 1. Content: 4 projects, 3 experience, About / Resume / Get in Touch, Coming Soon vlog, links, site text; schema (`summary`, `spineTitle`, `placeholder`, resume groups + skills, `links.instagram`, `headline`, `sayHiHeading`, room `note`); real resume PDF; content/README | done (b906c0e) |
| 2. UI: Instagram everywhere X was; BOOK hidden while `booking` is empty; summaries in rows / captions / lists / TV; editorial `##` sections; vlogs empty state | done (3451867) |
| 3. Room guide notes in Rahat's voice + decor list; 1–2 word hover tags; terminal with the real content | done (a2824fc) |
| 4. Room placement (pirate flag, Bangladesh flag, backpack) | done (2569281) |
| 5. QA on the production build | done (this commit) |

**Content model.**
- Three levels of text per item:
  - `summary`: one line under ~90 chars, for homepage rows, shelf captions (clamped to two lines), list views, the index and the TV caption;
  - `description`: the top of the detail page;
  - the Markdown body: each `## Heading` becomes its own editorial section (label left, prose right).
- `subtitle` is legacy: it defaults to `summary`.
- `spineTitle` is the short text on spines, covers and the room bookcase (ARTEMIS, DRAIN MONITOR, TRAFFIC CONTROL, REFLEX, MEDESIGN, MAKERS, CODE NINJAS). `title` is the full name.
- `placeholder: true` (`coming-soon.md`): the build drops it as soon as any other item of its type exists.
- The TV only makes channels for vlogs with a `youtubeUrl`; until then it shows static and the test pattern.
- Resume: `timeline[].group` gives one section per group (Education, Experience, Projects); `skills: [{ label, items }]`.
- Links: `instagram` is new. An empty `booking` hides the footer's BOOK, the homepage calendar icon, the contact page's "Book a meeting", the terminal's `book` (it doesn't exist at all) and the wall calendar's action (the calendar is decor and still shows the date). The build also treats a `TODO` booking URL as empty.
- Photos: `photo: <name>.jpg` is already set on About and the four projects, and `site.json → photo` is `portrait.jpg`. A missing file falls back to the engraved art with a build warning. Dropping the file in makes it the cover, spine art, hover preview / phone thumb and OG image.

**UI details.**
- The corkboard's photo card is now an INSTAGRAM polaroid (`data-ctl="corkboard-instagram"`).
- The homepage icon row is Email, LinkedIn, GitHub, Instagram. The Instagram icon is drawn in the same 1.4 stroke line style.
- Detail titles and meta keep hyphenated words whole (`.nobr`). `split.ts` now restores the title's HTML, not plain text.
- Next tape follows the bookcase order (shelf by shelf).
- Shelf caption height is 98 (desktop) / 92 (phone). Phone shelf descriptions wrap to two lines instead of an ellipsis.
- OG cards wrap the summary to two lines.
- Fixes found in QA: the phone homepage was 5px too wide (the last icon's hidden tooltip; tooltips are now off on touch); the homepage "When" column no longer wraps date ranges.
- `notes.json`: the placeholder key and sample note are cleared. The board says notes aren't set up yet and offers email.

**Room guide + tags.**
- `room.json` objects carry a `note` (one sentence in Rahat's voice). Code-only controls (knobs, TV power and channel, the LinkedIn and Instagram cards, the calendar with a booking link) pass `note` to `registerObject`.
- The guide lists tag + note, then "Also in the room" for unregistered decor (chair, radio, rug, and the calendar while there's no booking link).
- Hover tags are 1–2 words: the clock shows the time (a click shows the date), "Light: on", "Lamp: on", "Weather: Live", "View: Skyline", "TV: off", "Power on", "Next channel", "Watch vlog", "Now playing", "Resume" / "Open resume", "Jersey" / "Flip back", "Scope: sine".

**Terminal.**
- `about`, `projects`, `experience` and `vlogs` print the real info before opening the page.
- `contact`: email, LinkedIn, GitHub, Instagram (+ meeting with a booking link).
- New `instagram` (aliases `ig`, `insta`); `email` / `mail` are aliases of `contact`.
- `whoami` (you + me), and `neofetch` with Degree, Into, Seeking and "Fuel: chai".

**Placement (scene units, measured with `scripts/qa/measure.mjs`).**
- Pirate flag: x 86.1, the shade's centre (the cord is at 88). 96 above (shade bottom 263 → flag 359) and 96.1 below (flag 446.4 → desk-lamp head 542.5).
- Bangladesh flag: x 1418.4, with 36.2 to the jersey and 36.1 to the TV body (the antenna is above the TV). The cloth's centre is 507.6, equal to the shirt's.
- Backpack: x 1274 (gap 1176–1370, centre 1273), base on the floor line 840, 85 units clear of the bowl. Happy's `pack` spot and the ball collision follow `toScene`.

**QA (2026-11-19, production build).**
- `content.mjs`, at 1440 and 390, on the homepage, 4 shelves and 11 detail pages: no TODO, X, phone number, El Camino or BOOK; no horizontal scroll; no console errors.
- `terminal.mjs`: transcript checked.
- `room.mjs`, at 1440, 1920 and 390: no overlaps, no console errors, the bookcase on the name.
- `final.mjs` and `flow.mjs` pass. Both were updated for the empty vlogs and for return-to-origin: Esc on a detail opened from home goes home.
- Every homepage link resolves, and `/resume.pdf` returns 200.
- Not done: no request was made to GitHub, LinkedIn or Instagram themselves (the hrefs match links.json).
- Screenshots: `.cache/qa/final-content/` (`home-1440.png`, `home-390.png`, `projects-*-1440/390.png`, …), `.cache/qa/r3/room-final-*.png`, `.cache/qa/final-terminal/`.

## Done: "Small room tweaks" (brief received 2026-11-18)
Keep everything else as is; commit when done; never push.
- **Happy.** `room.json → kitten` is now `{ "name": "Happy", "color": "smoky" }`.
  - `smoky` is a new coat in `art/kitten.ts`: a soft warm grey body (#8E8A86 toned 10% into the paper); `points` (ears, tail tip, paws) 32% towards ink; soft `h45` hatching under the body; no stripes.
  - The hover tag is HAPPY.
  - Terminal: `help` says "say hi to Happy / pet Happy / feed Happy"; `cat` → "Happy says mrrp."; `pet` → "Happy is purring. ♥"; `feed` → "Happy trots over to eat."
  - In the Room guide the entry reads "Pet Happy", or "Happy is asleep: pet to wake".
  - The bowl is lettered "happy" (Caveat is subset to lowercase).
- **Pirate flag.** Far left, centred under the pendant (x 88, scale 0.76). There's about 34 units between the shade and the flag, and 40 to the curtain.
- **Bangladesh flag.** On the right wall beside the jersey, at its height (scale 1.15, x 1452, 446–539). It stays clear of the antenna, the corkboard and the pennant.
- **Left wall rebalanced.** The clock is back over the window (scale 1). The pennant moved up into the corner the clock left (y 225–285).
- **Rug.** `rug(cx, half, yb, yf)` now draws it to size in the floor's true one-point perspective; the side edges run to the vanishing point. It's ~28% wider (back edge 416 vs 323) and a little deeper (860–952), centred under the bookcase. Its bottom is 868px at 1440 against the footer at 873.
- **Backpack** (`backpack()` in `art/decor.ts`; placed at x 1252 on the floor between the bookcase and the TV cabinet).
  - The art: burgundy canvas with stipple and a shaded side, an ochre front pocket with a zipper and pull, leather straps and buckles, a shoulder strap, a carry loop, an "RK" patch and an LED pin.
  - Hover tag BACKPACK. A click flips the flap up and the notebook and calculator rise out of the bag (`.pack-items`), then the Experience shelf opens. The flap is down again when the room comes back. Reduced motion: shown open, then the shelf.
  - It's a ball obstacle and in the Room guide (`room.json` `backpack`).
  - Happy has a new spot, `pack`, beside it (sleep, groom and loaf can pick it).
- **Bowl.** Moved in front of the TV cabinet (x 1424), clear of the backpack.
- **QA.** `room.mjs` at 1440, 1920 and 390: no overlaps, no console errors, the bookcase centred on the name, and the rug above the footer. Checked: the backpack hover tag, its open state, and the click landing on `/shelf/experience`.

## Done: "Room refinement, part 2" (brief received 2026-11-18)
The user picked layout **C**. Lock it in (A/B/C switch removed), then the changes below. Keep the art style, palette, fonts and every feature unless the brief says otherwise. Main session only; commit after each step; never push.

| Step | Status |
|---|---|
| 1. Layout on C: bookcase centred under the name; scene ≤ 94vw / 1760px; flags as a matched pair; plant moved; envelope 1.5×; chai mug (+ terminal `chai`); pendant cord clear of the header; rug above the footer; leftover step-7 items | done (a307ca9) |
| 2. Cursor: 10px burgundy dot at the pointer + small OPEN pill offset below-right (flips at edges); ring stays 24px | done (06f3a23) |
| 3. Soccer ball: 2D floor physics (kick from the clicked side, flick by drag, rolling = distance / radius, friction, bounces, perspective scale, collisions, idle return, 120Hz fixed step + interpolation) | done (9187e04) |
| 4. Kitten (room.json colour + name; behaviour state machine; pet / wake; terminal cat, pet, feed; food bowl) | done (90ebef3) |
| 5. QA: 1440 / 1920 / 390 screenshots, recorded ball kick + kitten behaviours, cursor never covers, no overlaps | done (b741141 + this commit) |

**Step 5 notes (QA, 2026-11-18).** The brief is complete.
- **Room, against the production build** (`npm run build`, `npx vite preview --port 4173`), with `scripts/qa/room.mjs`:
  - at 1440×900, 1920×1080 and 390×844: no overlaps and no console errors;
  - the bookcase centre matches the name's centre (721 vs 720 at 1440; 961 vs 960 at 1920);
  - the pendant cord starts below the subtitle;
  - the rug sits above the footer strip.
  - Screenshots: `.cache/qa/r2/room-final-{1440,1920,390}.png`.
- **Fix during QA.** The soldering iron moved 2 units right; its art touched the lamp shade by 1px.
- **Cursor** (`scripts/qa/cursor.mjs`, against the build). All 34 registered objects hovered: the state is `open`, the 10px dot is on the pointer (within 0.75px), the OPEN pill never covers the pointer, and the pill stays inside the viewport. 0 problems.
- **Recordings** (run against the dev server, the same code):
  - `scripts/qa/ball.mjs` → `.cache/qa/video/ball.webm`: a kick from the left goes right, a flick goes the flick's way, and the ball rolls home after idling. Frame dt 16.7 (p50) and 16.8 (p99) at 60Hz.
  - `scripts/qa/kitten.mjs` → `.cache/qa/video/kitten.webm` plus stills in `.cache/qa/kitten/`: every behaviour, petting, feed through the terminal, the desk click-through and reduced motion. Frame dt 16.7 (p50); the only long frames are while the terminal panel opens.
- **Not done:** re-recording the ball and kitten videos against the production build.

**Step 4 notes (kitten).**
- **Art** (`src/room/art/kitten.ts`).
  - An original fluffy kitten in the room's style: scalloped fur outlines, ink, flat spot colours, stipple, tabby stripes.
  - Five poses: stand, sit, loaf, sleep (curled) and stretch (a yawn with the mouth open).
  - Every animated part (`data-k`) carries its own `.c` colour group plus ink, so it moves as one piece.
  - Five coats from `room.json → kitten.color`: `orange` (default; ochre with ink stripes), `black`, `grey`, `calico`, `cream`.
  - `foodBowl()` draws the bowl at `layout.bowl`, lettered "kitty", with `.bowl-food` kibble.
- **Behaviour** (`src/room/features/kitten.ts`).
  - **Waypoints:** floor (L, chair front, middle, rug, right, bowl, TV front), chair seat, desk (L, keyboard, R), sill (and its left end), the cabinet top and the TV top. Edges are walks or jumps (a projectile arc through a peak); BFS finds the route.
  - **Behaviours,** weighted random, never the same twice in a row, each 5–40s:
    - sleep (rug, chair or TV, then a stretch);
    - groom (lick a paw with the tongue, wash the face);
    - stretch + yawn;
    - sill watch (chin up, tail flicks; with rain or storm the head follows the drops);
    - curtain bat (paw swipes; `curtain:bat` makes that panel swing in `window.ts`);
    - ball (trots after it, then paws it with `ballApi().push`);
    - desk walk (stands on the keyboard while the laptop screen types random letters, then hops down);
    - loaf + slow blink;
    - wander.
  - Sleep weighs 3× at night (22:00–07:00 on the visitor's clock) and 3× with the main light off.
- **Look and motion.**
  - The walk cycle moves diagonal leg pairs, with a body bob, tail sway and blinks.
  - Size follows perspective by depth (base 1.42).
  - Depth order is live against the ball and the bowl. The kitten sits under the night overlay (it dims at night) while its effects stay on top.
- **Petting.** Click or tap: purr lines, a heart, and a soft purr (low-passed noise, AM at 24Hz) when sound is on. A sleeper wakes and stretches. A walker stops, sits, then carries on.
  - The hover tag is the name, or KITTEN while the name is `TODO` or empty.
  - Only its painted body takes clicks. On the desk (and mid-jump) it takes none, so the laptop, mug and lamp stay clickable (checked: clicking it while it types opens the terminal).
- **Terminal.** `cat` (ASCII cat + "… says mrrp."), `pet`, `feed` (the `kitten:feed` bus event: the bowl refills, it goes to eat with its head in the bowl, and the kibble goes down). Aliases: `kitten`, `kitty`.
- **Reduced motion:** asleep and still on the rug; petting shows a still heart.
- **Performance.** Transforms only, on one `ambient.tick`, so it pauses with a hidden tab or the room off stage. Frame dt at 1440 is 16.7 at p50.
- **QA.** `node scripts/qa/kitten.mjs <base> .cache/qa [names]` loads `/room?kittendebug` (a hook that forces a behaviour and reads its state). It records `video/kitten.webm`, saves stills in `.cache/qa/kitten/`, and checks petting, feed, the desk click-through and reduced motion.
- The app chunk is now 98KB gz (was 84): the ball and the kitten.

**Step 3 notes (ball).** `src/room/features/ball.ts` replaces the old kick in `desk.ts`.
- **State.** The floor plane is (x, y) in scene units, where y is the screen y of the contact point. The ball also has a hop height h and a spin angle a.
- **Kick and flick.**
  - Click kicks away from the side you clicked. Power is 260–900 units/s and grows towards the rim. Depth moves are ×0.26, because the floor is foreshortened. A kick past 55% of the radius also hops.
  - Press, drag and release flicks it with the gesture's velocity over its last 90ms (capped at 1150). The click that follows a flick is ignored.
  - The ball has `touch-action: none`.
  - Keyboard, guide and terminal kicks come from a random side.
- **Motion.**
  - Rolling friction: proportional (0.85/s) plus constant (34 u/s²).
  - Hops: gravity 1900, restitution 0.42, with a soft click on each landing when sound is on.
  - The angle follows the distance (Δa = distance / r·k).
  - Only `.ball-spin` (the pattern) rotates. `.ball-roll` translates and scales (perspective k = f(y)/f(home), f = (y − 420)/420), so the shading keeps its light. The paper knockout and the shadow move with it, and the shadow shrinks and fades as it hops.
- **Collisions.** It bounces off the room bounds (x 24–1736, y 850–968; the front edge only damps) and off footprints at restitution 0.55: desk pedestal and leg, chair, bookcase base, TV cabinet, and the kitten's bowl.
- **Loop.** A fixed 120Hz step with an accumulator; frames draw the state interpolated between the last two steps. It runs on `ambient.tick` only while moving, so it pauses with a hidden tab or the room off stage.
- **Idle.** 6s after it stops, it steers home at up to 95 u/s and arrives gently.
- **Reduced motion:** a 3-unit nudge and a small turn in place, then back.
- **Kitten hook:** `ballApi()` → `pos()`, `push(vx, vy, hop)`, `home`.
- **QA.** `node scripts/qa/ball.mjs <base> .cache/qa` records `video/ball.webm` and logs directions plus per-frame steps. At 1440 (60Hz) the frame dt is 16.7 at p50 and 16.8 at p99, with no jumps (the max step of 10px matches the top speed).

**Step 2 notes (cursor).** `src/frame/cursor.ts` + `cursor.css`.
- The OPEN disc is gone. In the `open` state the ring fades out, the 4px dot grows to a 10px burgundy dot, and the follow lag is switched off, so the dot sits exactly on the pointer (checked: dot centre = pointer).
- `.cursor__pill` is 18px tall: 9px tracked caps, cream on burgundy. It sits 14px below-right of the pointer, and flips left or up when it would cross the right or bottom edge (`--px`/`--py`). Nothing opaque covers the hovered object.
- Labels from `cursor:state` still work, and the pill re-measures when the label changes.
- The default ring stays 24px with a transparent centre.

**Step 1 notes.**
- **One layout.** `src/room/layout.ts` holds the single layout (C, rebalanced). The scene is now **1760 × 1000** (`SCENE_W`), and the bookcase (580 wide) is centred on 880. The page centres the scene, so the bookcase sits under the name (checked: centres match within 1px at 1440 and 1920).
- **Size.** The scene is at most `min(94vw, 1760px)` wide, and still clears the header (the topmost art, `artTop` = 70, stays 28px under the subtitle). At 1440×900 it's 1354px wide (scale 0.77); at 1920×1080, 1723px (0.98).
- **Left of the bookcase:**
  - the window (0.72), with the Bangladesh and pirate flags above it as a matched pair, tops aligned;
  - the pendant to its left;
  - the plant on a small new wall shelf (`wallShelf` in `art/right.ts`) right of the window. There's no room for a floor plant beside a desk this long.
  - The desk is 570 wide. Left to right: lamp 0.9, iron 0.85, Pi 0.9, laptop 1.7 (under the window, chair under it), envelope 1.5, chai mug 1.25, scope 0.9.
- **Right of the bookcase:**
  - calendar, corkboard, clock and pennant on the wall;
  - the jersey under the calendar;
  - the TV (1.4) + turntable cabinet against the right edge;
  - the ball on the floor.
- **Ceiling.** A slim crown moulding (`ceiling()` in `art/base.ts`). `room/index.ts` moves it to 10px under the header's bottom edge on every resize. The pendant's cord and its new ceiling rose start there, so the cord never crosses the header text at any size. The pendant swings from the rose.
- **Rug.** Lifted to y 958 (scale 0.86), so it's fully above the footer strip.
- **Chai.** "chai" is hand-lettered (Caveat) on the mug. Label CHAI; aria "Chai mug: Refill chai". The terminal has a hidden `chai` (alias `tea`): an ASCII cup, then "brewing... ☕ chai ready".
- **Phones.** ← HOME is an icon-sized ← button under the RK mark, not a row of its own.
- **QA script.** `scripts/qa/room.mjs`. Overlaps compare each object's visible art, not its tap target.

## Done (superseded by part 2): "Room + homepage refinement" (brief received 2026-11-18)
Keep the art style, palette, fonts and every feature unless the brief says otherwise. Main session only; commit after each step; never push.

| Step | Status |
|---|---|
| 1. Remove X everywhere (links.json, footers, homepage icons, corkboard card, terminal `x`, contact page, twitter meta, README) | done (05ddabb) |
| 2. Smaller cursor (24px ring + 4px dot, 1px stroke; OPEN disc 48px; tighter follow) | done (e35bda0) |
| 3. Homepage: Projects → Experience → Vlogs (sections + nav); previews pop up in the side gutter next to the list (no cursor follow) | done (d818044) |
| 4. Return to where you came from: navigation origin in history state (room object / shelf / homepage + scroll) | done (a540a94) |
| 5. Motion tokens + smoother animations (camera = one wrapper transform, time-based ambient loops, eased hovers, profiling) | done (529915f); one open item below |
| 6. Room layout: 3 options (screenshots at 1440 and 390), pick one, **show the user before finalizing** | options built (this commit); **waiting for the user to confirm the pick (B)** |
| 7. Room layout final + fixes (scene outline, pirate flag vs antenna, stray strokes under the corkboard, header clearance, HOME/RK alignment, Raspberry Pi, Bangladesh flag, USC pennant) | — |
| 8. QA: room 1440/390, homepage hovered row, recorded room → drawer → resume → close | — |

**Order note.** Steps 2–5 don't depend on the room layout, so they come before the layout checkpoint (step 6). That way the user's review of the layouts is the only pause.

**Room layouts (step 6).**
- `src/room/layout.ts` places every object: its original bottom-centre goes to a target point, with an optional scale. `scene.ts` wraps each object and keeps the pen: stroke widths are divided by the scale, and hatch fills switch to pattern copies pinned at 1/s.
- The bookcase (x, w) and the desk (x0, w) are drawn to size.
- `?layout=A|B|C` switches layouts at runtime. The default is **B**.
- Shared across all three:
  - bookcase 572–580 wide (about 36% of the scene); laptop 1.7×; TV 1.4×;
  - clock 0.85, plant 0.78, ball 0.8, rug 0.8;
  - the pirate flag hangs from a rod (the two hook strokes under the corkboard are gone);
  - new art: the Raspberry Pi (replaces the Arduino; click → boot blink plus an "rpi online" tag), the Bangladesh flag on a rod (10:6, disc at 9/20), the USC pennant (cardinal and gold felt, plain serif "USC");
  - the focus ring is measured in scene space; the night overlay's window and lamp holes follow the layout; the header clears `layout.artTop` by 28px; phones centre on `layout.focusX`.
- Screenshots: `.cache/qa/layout-{A,B,C}-{1440,390}.png` and `.cache/qa/layout-compare.png`.
- **Pick: B.** The desk and the 1.7× laptop sit centre under the window, the TV is right, everything breathes, and the window is kept.
  - A: the clock above the full-size window shrinks the scene; the flag column is cramped; the laptop is pushed to the end of the desk.
  - C: clean, but the bookcase still owns the centre.
- **To do in step 7:**
  - the pendant cord still crosses the header: add a slim ceiling moulding just under the header and start the cord there;
  - HOME/RK alignment (and an icon-size ← on phones next to RK);
  - remove A and C once the pick is confirmed;
  - Room guide and README object list.

**Motion (step 5).**
- **Tokens.** In `src/theme/tokens.ts` → `motion`, also emitted as CSS vars:
  - durations: `--dur-fast` 160, `--dur-base` 280, `--dur-slow` 600, `--dur-zoom` 750;
  - easings: `--ease-out-quint` for entrances, `--ease-in-out-cubic` for camera moves;
  - `motion.spring` for physics.
  - Every CSS transition in the app now uses them. Hand-tuned curves stay: the knob's overshoot and the turntable arm.
- **Camera** (`src/room/camera.ts`).
  - One wrapper, transform only (translate3d + scale), run as a WAAPI compositor animation instead of per-frame GSAP.
  - It starts from what's on screen, so an interrupted move continues from where it is.
  - The end frame is committed in the same frame the animation ends, so there's no jump at either end.
  - `will-change` is set only while moving or zoomed in.
  - All camera moves use `--dur-zoom` with ease-in-out-cubic. The room → shelf crossfade moved into the last 40% of the move, where the in-out curve has the rows aligned.
- **Ambient loops.** These were already time-based (GSAP timelines, and `ambient.tick(dt)` on rAF), so nothing was frame-count driven. The multimeter's `steps(7)` is a deliberate digital readout.
- **Hovers.** Room objects' ink outlines now ease to burgundy (`stroke` transition). Lifts use `--dur-base` with ease-out-quint, both ways.
- **Profiling** (`scripts/qa/perf.mjs` and `zoom.mjs`). Headless Chromium on the real GPU (ANGLE/D3D11, RTX 5070 Ti); software raster alone caps the room at about 24fps.
  - **Room, steady state, at 1440:** 60.4fps in clear, rain, storm, snow and fog. 0 frames over 17ms; 0 long animation frames.
  - **Shelf → room:** about 55fps (worst frame 83ms).
  - **Room → object page:** one main-thread frame of about 280ms while the detail page mounts.
  - **Open item.** The first room → shelf zoom in each browser launch has one long GPU raster flush, about 1.2–1.8s, around 2.5s after the click. Later zooms in the same session run at 33–67ms frames. It was already there before this pass (1.75s on the previous commit).
    - It needs both the room and the shelf on the page: hiding either removes it.
    - What I ruled out: the shelf's images (pre-decoding, hiding), blend modes, shadows and filters, `will-change`, the zoom depth (capping it at 5×), and a warm shader cache.
    - Removing the shelf's background textures (worst frame about 580ms) or its 3D (about 480ms) shrinks it but changes the look.
    - Next: confirm it in desktop Chrome's Performance panel (headless GPU memory limits may exaggerate it), then try rasterising the bookcase ahead of time while the room is idle.

**Return to origin (step 4).**
- Every detail history entry carries `{ origin, depth }` (`NavState` in `src/router.ts`). A shelf opened from the homepage carries `{ origin: "home" }`. When the room is left, its entry is stamped with `{ obj }`, the last object used (from `room:act`).
- Close, Esc and the browser Back all do the same thing: Close and Esc call `history.go(-depth)`. Deep links have no origin: they close to their shelf as before.
- **Room → detail:** the camera moves in on the object (`room.focusObject`, `--dur-zoom` with ease-in-out-cubic) and the page fades in over the last half of the move.
- **Detail → room:** the room comes up framed on that object, the page fades out, and the camera eases back to the whole room.
- **Homepage → detail → close:** back to the homepage at the same scroll position.
- **Shelf opened from the homepage:** its back button reads "← Back to home", and Esc goes home (the `nav:back` event).
- `shelf:changed` and canonical-path `replaceState` calls keep the entry state.
- QA: `node scripts/qa/origin.mjs .cache/qa` records `video/origin-drawer.webm`.

**Homepage (step 3).**
- Sections are now Projects, then Experience, then Vlogs. The nav already had that order.
- The side preview (`src/home/preview.ts`):
  - On screens 1180px and wider with a mouse, each table is 400px narrower, leaving a lane on its right. The preview (300–360px wide, aspect kept, height up to 340) appears there, centred on the hovered row and clamped to the viewport.
  - Narrower: it sits beside the row title, on the roomier side.
  - Moving between rows slides it with transform only (`--dur-base`, `--ease-out-quint`) and crossfades the image. It reveals in 160ms and hides in 120ms.
  - Keyboard focus-visible shows it the same way; reduced motion only fades; touch keeps the thumbnails.
  - One batched read, then one write per placement.
- Motion tokens arrived early with this step: `motion.fastMs/baseMs/slowMs/zoomMs`, `easeOutQuint`, `easeInOutCubic`, `spring`, plus the `--dur-*` and `--ease-*` CSS vars. Step 5 applies them across the site.

**X removal.** Removed: `links.x` (and `Links.x` in types), the room footer link, the homepage icon, the contact page link, the noscript link, `sameAs`, all `twitter:*` meta tags (Open Graph tags still cover link previews), the terminal `x` command and its `contact` line, the README mention. The corkboard's "ON X" card is now a plain pinned note (decor, not a link).

## Done: "New homepage" (brief received 2026-11-18)
The site opens on a readable portfolio homepage at "/". The illustrated room moves to "/room" and is entered from the homepage through the door. Same theme: cream paper, burgundy, ink, the same fonts, grain, engraved riso art, RK monogram. All room, shelf and detail features are kept. Main session only, no subagents. Commit after each step; never push.

| Step | Status |
|---|---|
| 0. Commit the leftover room QA fixes | done (a719a1a) |
| 1. Plan + wireframe | done (user: "continue") |
| 2. Routes + homepage | done (08a1a19) |
| 3. Hover preview component (Experience / More projects / Vlogs rows) + content/README | done (4814452) |
| 4. Room entry transition polish (door continuity from the card, timing, reduced motion) | done (d9fcb04) |
| 5. QA: screenshots at 1440 and 390, recorded row hover, homepage → room → shelf → detail → back; fixes | done (this commit) |

**How it fits together**
- **Two bundles.**
  - `src/main.ts` is the entry. It loads the homepage (`src/home/*`, about 10KB gz of JS and 6KB of CSS) and `home.json`, and nothing else.
  - The app (`src/app.ts`: room, shelf, detail, router, door) is a dynamic import (`src/app-loader.ts`). It is prefetched on hover or focus of the enter buttons, rows and section links.
  - Deep links (`/room`, `/shelf/*`, items) load the app directly.
- **Homepage markup.** `src/home/render.ts` is pure string functions. The prerender writes it into `dist/index.html`, setting `data-view="home"` and removing `hidden` from `#home`. The client renders the same markup if it isn't there (dev, or coming home after a deep link). `src/home/index.ts` only adds the behaviour.
- **Router views.** home (`/`), room (`/room`), shelf, detail.
  - Home → room plays `playDoor()` (`src/welcome/index.ts`), and the room prints in.
  - Room/shelf/detail → home fades the app shell out.
  - The RK logo and the name go home. The room header has "← Home". Esc on a shelf still goes to the room.
  - A direct landing on `/room` plays the print-in with no door.
- **App shell while home shows.** It stays `visibility:hidden` (so it keeps measuring correctly), the page scrolls normally, and the custom cursor is off.
- **Content.**
  - `site.json` has new fields: `bio[]` (inline Markdown links, including `links:github`), `photo`, `photoAlt`, `info[]`, `sayHi`.
  - Items have new fields: `preview`, `org`, `role`, `start`, `end`, `context`. `featured` now also means "homepage featured project" (max 3).
  - `scripts/content/home.ts` builds `src/generated/home.json`, previews and thumbnails (`public/generated/home`), the door-ajar SVG and the placeholder bust.
  - `src/generated/room-defaults.json` lets the shared `roomState` avoid loading `content.json`.
- **Shared bits.**
  - The sound toggle is `src/audio/toggle.ts`, used by both headers.
  - The RK mark is `src/frame/rk.ts` and `rk.css`.
  - The "Last played" record drives the room's music engine (`roomState.musicPlaying` and `track`; `track` is now remembered).
- **Budget.** The homepage moves 228KB before images: HTML 4.7, JS 10, CSS 6, fonts 207. Caveat is subset to lowercase letters (14KB).

**Hover preview** (`src/home/preview.ts` + `preview.css`): one floating printed-photo card for every `[data-previews]` table. Lerp follow with ±3° tilt from speed, flips left at the viewport edge, 150ms clip+scale reveal and 120ms hide, crossfades between rows, preloads images on pointerenter of a table. Focus-visible pins it above the row at its right edge; reduced motion pins it too. Touch shows thumbnails (CSS). QA: `node scripts/qa/hover.mjs .cache/qa` records `.cache/qa/video/hover.webm` and stills.

**Door** (`src/welcome/index.ts` `playDoor`): clicking the card stores the rect of its little door (`src/door-origin.ts`). The overlay door starts laid over it (doorways mapped onto each other), already ajar, and grows to centre as the paper comes up. Then it swings open, the camera moves through, and the room prints in. Total about 2.5s. The header button uses the plain version (the door rises in). Reduced motion is a crossfade. QA: `node scripts/qa/door.mjs .cache/qa` builds frame-by-frame contact sheets.

**QA (step 5, 2026-11-18)**, run against `npm run build` and `npx vite preview --port 4173`:
- **Scripts.** `scripts/qa/shots.mjs` (full-page shots plus transfer sizes), `flow.mjs` and `final.mjs` (navigation, phone menu, record, List all, Room guide, reduced motion, skip link), `hover.mjs` (video and stills of the preview), `door.mjs` (door frames).
- **Paths that pass, with no console errors.**
  - Homepage → room by the card (door from the card) and by the header button (plain door).
  - Room → shelf (zoom) → detail → back, back, back to home → forward to the room through the door again.
  - Rows → detail; RK logo / name / ← Home → homepage.
  - List all opens over the homepage; Room guide enters the room, then opens the guide.
  - Phone: menu → anchor (the menu closes) → row → detail.
  - Reduced motion: crossfade into the room.
  - The first Tab is the skip link (to #home-main).
  - Unknown paths → /.
- **Budget.** 230KB before images (HTML 4.7, JS 11.7, CSS 6.2, fonts 207). The app chunk (84KB gz) only loads on intent or navigation.
- **Contrast (WCAG).** Ink 15.6, muted 6.6 (5.8 with the grain), and burgundy 9.7 on paper; muted on the hovered-row tint is 6.1.
- **Fixes during QA.**
  - The "give it a spin" arrow now curls back to the record.
  - Phone detail pages hide the header subtitle, which ran into CLOSE.
  - A deep link served the homepage document now hides #home before the app starts.

**Open / later**
- Real content: done 2026-11-19 (only the photo slots are left).
- `vite preview` answers `/room` with the homepage document (no directory index without a trailing slash). GitHub Pages serves `room/index.html`, and the boot handles both.
- On phones the room header gains a row for "← Home" (about 50px less room). The RK logo also goes home, so the button could move into the name row later.
- Font budget: pinning Newsreader's `opsz` axis (backlog below) would take the homepage to about 160KB.

To resume after a cut-off: read this file and `git log --oneline -10`, run `npm run build && npx vite preview --port 4173`, open http://localhost:4173. QA scripts (with the preview server running): `node scripts/qa/<shots|flow|final|hover|door>.mjs .cache/qa`.

## Done: "Room interactivity" update (brief received 2026-11-17)
This brief replaced steps 5–7 of the "My room" section below. It covered:
- a welcome screen with the door;
- the shelf zoom fix and readability;
- art cleanup and wall decor;
- interactive objects;
- performance, accessibility and mobile.

| Step | Status |
|---|---|
| 1. Plan (user said "go") | done |
| 2. Art cleanup + wall decor (lamp, back panel, fuller shelves, plates, jersey, flag, radio, clock, drawer, console + turntable) | done (4d4e728) |
| 3. Shared core: `src/room/{state,objects,camera,panel,ambient,ctx}.ts`, `src/audio/index.ts`, room.json schema, bus events | done (a7b5775) |
| 4. Four agents (Sonnet, each on its own worktree), merged one at a time | done (C f84483e, A 673dfe2, B 0eb3012, D e7865ef) |
| 5. Final QA: screenshots, mouse/keyboard/touch, reduced motion | known-issue fixes done (a719a1a); the rest folds into the homepage QA (step 5 above) |

**Agent split.** Each agent owns its own files, and shared files only get small additive changes, which the agent must report. Each agent's branch lives under `.claude/worktrees/`.
- **A. Welcome + navigation**
  - Code: `src/welcome/*`, `features/nav.ts`, `room/intro.ts`, router/routes/main, `frame/*`, `shelf/*`, detail css.
  - Work: welcome door, real shelf zoom, back to room, readability, Room guide, the print-in intro, book slide-out, mobile layout.
- **B. Window + lights**
  - Code: `features/window.ts`, `art/base.ts`, `art/sky.ts`.
  - Work: curtains, weather + scenery knobs, live LA weather, sky, pendant + desk lamp, night palette.
- **C. Media**
  - Code: `features/media.ts`, `art/media.ts`, `src/audio/*`.
  - Work: TV on/off + channels, VCR clock, turntable + player panel, Web Audio loop, the `#frame-sound` toggle.
- **D. Desk + board**
  - Code: `features/desk.ts`, `src/room/terminal/*`, `src/room/notes/*`, `art/desk.ts`, `art/right.ts`, `art/wall.ts`.
  - Work: the terminal, corkboard notes, and all the small interactions plus desk ambient (steam, smoke, LED, trace, code scroll, clock, sway).

**Next step at the time (superseded by the homepage brief).** Final QA. Fix these known issues:
- the player panel disc is cropped;
- the phone footer strip covers the bottom of the floor and ball;
- the hover tag lingers after a camera zoom;
- the TV knob tap targets on phones are small.

Then take screenshots, run the build size check (under 1.2MB for the room), update this file and commit. The agent worktrees can be removed after QA (`git worktree remove`), keeping their branches.

## In progress: "My room" opening screen (started 2026-11-17)
Spec: the user's "Big update: illustrated my room" brief (header fixes, routes, room art, interactions, room→shelf zoom, ambient animations, QA).

| Step | Status |
|---|---|
| 1. Header fixes (RK monogram + favicon, tabs top-right, no ABOUT/tagline, header fade, dot cursor) | done |
| 2. Routes (`/` room, `/shelf/<name>`, close → its shelf, Esc on shelf → room) | done |
| 3. Static room illustration (3 passes, screenshots) | done (3 passes) |
| 4. Wait for the user's "go" after the static room | **waiting for "go"** |
| 5. Interactions + room → shelf zoom | — |
| 6. Ambient animations + intro | — |
| 7. Final QA | — |

**Next step (after the user says "go"):** interactions + room → shelf zoom.
- Art lives in `src/room/art/` (kit.ts helpers, defs.ts patterns, base/desk/bookcase/right.ts objects); `src/room/scene.ts` composes it. Every object is a `<g class="obj" data-obj="…">` with a `.c` colour layer and an `.i` ink layer; shelves are `data-obj="shelf-<type>"` with `.books` groups (`data-x`/`data-w` = where the real items sit, for aligning the zoom).
- `src/room/index.ts` has the final `RoomAPI` (setStage / zoomIn / zoomOut, currently crossfades) and the desktop layout (scene scaled so the cornice clears the header).
- Interactions to add: hover lift + burgundy outline + tag label + OPEN cursor; shelves → zoom; TV → vlogs; laptop → GitHub; envelope → mailto; calendar → booking; corkboard → LinkedIn/X popover; jersey → ME shelf (About). Then ambient animations + intro.

To resume after a cut-off: read this file and `git log --oneline -10`, run `npm run dev`, open http://localhost:5173.

## Status (2026-11-17): base skeleton complete

Everything is merged into `main`. The agent worktrees and branches have been removed. Nothing has been pushed and there is no remote yet.

`npm run build` passes: theme, fonts, content, typecheck, Vite build, then prerender of 14 pages plus `404.html`, `sitemap.xml` and `robots.txt`.

### What works
- **Bookcase (2026-11-17 update)**
  - One shelf level per category (order and start shelf in `site.json → shelves / startShelf`).
  - The bookcase glides vertically between shelves, and each shelf remembers its selection and its Shelf/List mode.
  - Objects per shelf: VHS tapes, quarter-bound hardcovers (projects), clothbound field journals (experience), and on ME a mix of hardcover, folio and postcard box.
  - List mode per shelf opens with the same transition from the row thumbnail.
  - A "List all" index is linked from the footer.
- **Shelf**
  - 3D objects; a shelf loops infinitely only when its items overfill the width.
  - Selection moves with ←/→ keys, buttons, wheel, drag, swipe or a click on a spine.
  - Neighbouring spines wobble on a spring.
  - Shelf tabs (ME / PROJECTS / EXPERIENCE / VLOGS) and a per-shelf list view.
  - Keyboard and screen-reader support.
- **Covers**
  - Covers are generated at build time from `/content` in a two-colour risograph style.
  - Items without a photo get engraved placeholder illustrations.
  - Worn textures, an original badge, and per-item Open Graph images.
- **Open transition:** the cover flips, the card scales to fill the screen, the cover is revealed through a torn-paper edge, and the text staggers in. The URL updates.
- **Close:** Esc, CLOSE or browser back reverses the transition.
- **Routes:** `/projects/:id`, `/vlogs/:id`, `/experience/:id` and `/me/:id`. Deep links open directly with the shelf behind.
- **Detail layouts:** default, vlog (lite YouTube embed), about, resume (timeline) and contact (booking button).
- **Frame:** header and footer, a custom cursor (OPEN disc and pin), self-hosted subset fonts, per-route meta and OG tags, and the GitHub Pages workflow.
- **Mobile:** works at 390px, with a stacked detail page and no custom cursor.

### QA pass
Done at 1440px and 390px with no console errors. These were fixed during the pass:
- The torn-reveal layering.
- The edge-on shading of shelf slivers.
- Stains on the cover wear.
- CLOSE missing on deep links.
- Text running under the header when scrolling.

## Polish backlog (later)
- **Fonts:** 326 KB in total, about 192 KB preloaded. Pinning Newsreader's `opsz` axis in `scripts/fonts.ts` would bring this under 200 KB.
- **Photos:** the photo path (`photo: x.jpg`) hasn't been tried with a real image yet. Tune `LOOK.photo` in `scripts/content/riso.ts` once real photos are in.
- **Tab order:** the shelf stage comes before the filter bar.
- **Mobile detail:** the cover sits tight under the header.
- **Torn reveal:** frame rate hasn't been measured. It's two filtered layers.
- **Side-by-side review:** compare the recorded transition with the reference frames frame by frame (timing, easing, tilt).

## Deploy (when ready)
1. Create the GitHub repo `rahatkhann.github.io`.
2. `git remote add origin https://github.com/rahatkhann/rahatkhann.github.io.git`
3. `git push -u origin main`
4. In the repo, go to **Settings → Pages → Source: GitHub Actions**. The workflow in `.github/workflows/deploy.yml` builds and deploys on every push to `main`.

## Adding real content
See `content/README.md`. Run `npm run todo` to list every placeholder that's left.
