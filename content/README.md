# Adding a tape (1 minute)

Everything on the site comes from this folder. No code changes needed.

## 1. Copy a tape
Duplicate the closest file in `items/` (e.g. `items/reflex-game.md` for a project) and rename it, e.g. `items/my-robot.md`. The `type` decides which shelf it goes on.

## 2. Edit the frontmatter
```yaml
id: my-robot                 # becomes the URL: /projects/my-robot (lowercase, digits, dashes)
type: project                # project | vlog | experience | me
title: My Robot              # the full name: detail page, shelf caption
spineTitle: Robot            # optional short version (1–2 words) for spines and covers, shown in caps. Default: title
summary: "One short line about it."        # under ~90 characters: shelf captions and list views
year: "2026"                 # or "Fall 2026 – Present"
kicker: "Project · Robotics" # tiny burgundy caps above the detail title
meta: ["2026", "Arduino", "C++", "Solo"]   # shown as 2026 / ARDUINO / C++ / SOLO
description: "Two or three sentences."     # the top of the detail page
credit: "Built with … · My role: …"        # optional italic line
spineColor: navy             # cream | ink | navy | burgundy | forest | ochre
accentColor: vermilion       # second print color of the cover art (any tape color, vermilion, or a #hex)
photo: my-robot.jpg          # optional, a normal photo in content/media/
alt: "What the photo shows"  # alt text for the cover art
motif: chip                  # used when there's no photo: chip antenna waveform horizon camera compass bust gear envelope document
primaryLink: { label: "View on GitHub", url: "https://github.com/…" }
secondaryLinks:
  - { label: "Demo", url: "https://…" }
order: 14                    # position on the shelf (lower = further left)
featured: false              # true = selected when the site loads (first featured wins)
```
Optional extras: `tags` (shown as "Tech used"), `learned` (list), `gallery` (list of `{ src, alt, caption }` with files in `media/`), `youtubeUrl` (vlogs), `placeholder: true` (a stand-in that hides itself once a real item of its type exists, like `coming-soon.md`).

**Three levels of text.** `summary` is the one-liner everywhere things are listed. `description` is the 2–3 sentences at the top of the detail page. The Markdown body (step 4) is the in-depth write-up.

## 3. Drop in a photo (optional)
Put a normal JPG/PNG in `content/media/` and set `photo:`. The build turns it into a two-color risograph print (ink + your `accentColor`) for the cover and the spine. No editing needed.

### Photos waiting for a file
`portrait.jpg` is in (the homepage portrait, the photo in About Rahat's bio and its cover). These slots are already set too. Drop a file with exactly this name into `content/media/` and run `npm run dev` (or `npm run build`). Until then each one shows its engraved illustration, and the build prints a "not found" note.

| File | Where it shows |
|---|---|
| `artemis.jpg` | ARTEMIS |
| `urotrack.jpg` | UroTrack: Automated Urine Output Monitor |
| `steering-wheel.jpg` | Steering Wheel Game Controller |
| `sufra.jpg` | Sufra (a screenshot of the app works well) |
| `traffic-light.jpg` | Arduino Traffic Light Controller |
| `reflex-game.jpg` | Arduino Reflex LED Game |

Each project photo automatically becomes the cover (on the shelf and at the top of the detail page), the spine art, and the link-preview (Open Graph) image. Landscape 3:2 photos crop best. Once a photo is in, the `# TODO photo` note on its `photo:` line can go.

### Framing a photo (`photoCrop`)
When the subject is small in the frame, set the crop by hand, as fractions of the photo: `[left, top, width, height]`, each 0–1. It's used for the cover and (in `site.json`) the homepage portrait and the About photo. For a portrait, keep it 4:5 (width × photo width : height × photo height = 4 : 5) with the eyes about a third of the way down.
```yaml
photoCrop: [0.263, 0.337, 0.533, 0.5]   # portrait.jpg: face and shoulders, centred on the face
```

For **vlogs**, just set `youtubeUrl:`. If there's no `photo`, the YouTube thumbnail becomes the cover, and the detail page embeds the video. The embed only loads YouTube after the visitor clicks play.

**Vlogs are switched off (2026-12-16).** There's no Vlogs shelf, homepage section or widget any more. To bring them back, add the `vlog` shelf to `site.json → shelves` and put vlog files back in `items/`; the homepage section would need re-adding in `src/home/render.ts`.

## 4. Write the long version (optional)
Everything below the closing `---` is Markdown. It appears below the fold on the detail page. Each `## Heading` becomes its own section, with the heading in the left column (the editorial layout); text before the first heading goes under "Notes". Links to other pages work: `[UroTrack](/projects/urotrack)`.

## 5. Preview
```powershell
npm run dev        # http://localhost:5173
npm run todo       # lists every remaining TODO in content/
```

## The homepage ("/")
One page: the intro (portrait, headline, bio, the small facts table), then the bookcase as a full-screen section, then a small footer. The nav links scroll down to a shelf (Projects, Experience) or open a page (Resume, Contact). Old `/shelf/<name>` links land on the homepage at that shelf.

**`site.json`** (the `//` notes are only for this example: JSON files cannot contain comments)
```json
"photo": "portrait.jpg",                 // a portrait in content/media/ (missing or "" = the engraved placeholder)
"photoAlt": "Portrait of Rahat Khan",
"headline": "Hello, friend. I’m Rahat.",  // the big line at the top
"bio": [                                  // 2–3 short paragraphs
  "I study ECE at [USC](https://www.usc.edu) and build [little machines](/shelf/projects).",
  "…"
],
"info": [                                 // the small table under the bio
  { "label": "Studying",    "value": "Electrical & Computer Engineering, USC" },
  { "label": "Elsewhere",   "value": "[GitHub](links:github) · [LinkedIn](links:linkedin)" }
],
"sayHi": "Always happy to talk about …"   // the Get in Touch page
```
Text fields allow inline links: `[text](https://…)`, `[text](/projects/my-robot)` for a page on the site, or `[text](links:github)` for any key in `links.json`. `*word*` makes italics.

`featured: true` on a project picks which book is selected first on the Projects shelf.

## The room (retired)

**Not on the site any more (2026-12-16).** The homepage leads to the bookshelf instead. The room's code (`src/room/`, `src/welcome/`) and `room.json` are kept so it can come back, but nothing loads them and `/room` lands on the homepage. The notes below describe how it worked.

`room.json` sets what is in the room. `objects` turns any object on or off (`"on": false`), sets its hover tag (`"label"`, 1–2 words) and its one-sentence Room guide line (`"note"`). The objects are:

- **Wall:** `pendant` (main light), `flag` (my crew, under the pendant), `window` (weather), `curtain`, `clock`, `pennant` (USC), `calendar` (today's date; books a meeting once `links.json → booking` is set), `corkboard` (pin a note), `jersey`, `bdflag` (Bangladesh, beside the jersey).
- **Desk:** `lamp`, `iron`, `rpi` (Raspberry Pi), `laptop` (terminal), `envelope` (email me), `mug` (chai), `scope`, `drawer` (resume), `chair`.
- **Bookcase:** `shelf-me`, `shelf-project`, `shelf-experience`, `shelf-vlog`, plus `frame` (about), `photos` (the three family photo frames), `radio`.
- **Media cabinet:** `tv`, `turntable`.
- **Floor:** `plant` (on its wall shelf), `ball`, `rug`, `backpack` (opens the Experience shelf), `kitten`.

Other blocks:
- `album`: the family photos in the frames on the bookcase (up to three, one each on PROJECTS, EXPERIENCE and VLOGS). Each is `{ "file", "caption", "alt" }`; `file` is a path inside `content/media/`.
  ```json
  "album": [
    { "file": "room/family-1.jpg", "caption": "Family", "alt": "What the photo shows, for screen readers" }
  ]
  ```
  The build prints a small duotone copy (ink, ochre and cream, with grain) for each frame, and a web-sized full-colour copy that only loads when someone opens the album. Clicking a frame opens the album page: the original photo, the `caption` handwritten underneath, arrows (or swipe) between photos. Replace a file and rebuild to change a photo; edit `caption`/`alt` to change the words. `"photos": { "on": false }` takes the frames away (the shelves get their old fillers back).
- `jersey`: `body` and `trim` colours, `name` and `number` on the back.
- `window`: default `weather` (or `live`), `scenery`, and the coordinates for live weather.
- `tv.channels`: which TV channels are on.
- `music.embed`: optional music embed.
- `kitten`: the kitten's `name` and `color`. Colours: `smoky` (soft warm grey, darker ears, tail tip and paws), `orange` (a tabby), `black`, `grey`, `calico`, `cream`.
  ```json
  "kitten": { "name": "Happy", "color": "smoky" }
  ```
  The name is its hover tag, the lettering on its bowl, and what the terminal's `cat`, `pet` and `feed` call it. While the name is `TODO` (or empty), the tag just says KITTEN.

## Site-wide settings
- `site.json`: name, `nameAlt` (optional second-script name, shown above the logotype and under the homepage portrait), subtitle line, the homepage fields above (bio, photo, info, currently, sayHi), location, SEO description.
- `links.json`: GitHub, email (`mailto:`), LinkedIn, Instagram, Google Calendar booking URL, resume PDF path.
  - **`booking` empty** (`""`) hides every BOOK link: the footer's BOOK, the homepage calendar icon, the terminal's `book` command, the contact page's "Book a meeting" button and the wall calendar's booking action (the calendar stays on the wall, showing today's date). Paste a Google Calendar booking URL and they all come back.
- Resume PDF: replace `public/resume.pdf`.

## The ME tapes
- `about.md` (layout: about): the bio comes from `site.json`; `interests` ("What I'm into") and `lookingFor` from the file.
- `resume.md` (layout: resume): edit `timeline:` (newest first). Give entries a `group` (Education, Experience, Projects) and each group gets its own section. `skills:` is a list of `{ label, items: [...] }`. The button downloads `links.json → resumePdf`.
- `contact.md` (layout: contact): links come from `links.json`. The big button emails you; LinkedIn, GitHub and Instagram sit under it, and "Book a meeting" appears when `booking` is set.
