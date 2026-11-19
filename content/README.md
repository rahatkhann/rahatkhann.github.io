# Adding a tape (1 minute)

Everything on the site comes from this folder. No code changes needed.

## 1. Copy a tape
Duplicate the closest file in `items/` (e.g. `items/reflex-game.md` for a project) and rename it, e.g. `items/my-robot.md`. The `type` decides which shelf it goes on.

## 2. Edit the frontmatter
```yaml
id: my-robot                 # becomes the URL: /projects/my-robot (lowercase, digits, dashes)
type: project                # project | vlog | experience | me
title: My Robot              # the full name: detail page, homepage, shelf caption
spineTitle: Robot            # optional short version (1–2 words) for spines and covers, shown in caps. Default: title
summary: "One short line about it."        # under ~90 characters: homepage rows, shelf captions, list views, TV caption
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
| `drain-monitor.jpg` | Postoperative Drain-Output Monitor |
| `traffic-light.jpg` | Arduino Traffic Light Controller |
| `reflex-game.jpg` | Arduino Reflex LED Game |

Each project photo automatically becomes the cover (on the shelf, the homepage feature card and the top of the detail page), the spine art, the homepage hover preview and phone thumbnail (unless the item sets its own `preview:`), and the link-preview (Open Graph) image. Landscape 3:2 photos crop best. Once a photo is in, the `# TODO photo` note on its `photo:` line can go.

### Framing a photo (`photoCrop`)
When the subject is small in the frame, set the crop by hand, as fractions of the photo: `[left, top, width, height]`, each 0–1. It's used for the cover, the hover preview and thumbnail, and (in `site.json`) the homepage portrait and the About photo. For a portrait, keep it 4:5 (width × photo width : height × photo height = 4 : 5) with the eyes about a third of the way down.
```yaml
photoCrop: [0.263, 0.337, 0.533, 0.5]   # portrait.jpg: face and shoulders, centred on the face
```

For **vlogs**, just set `youtubeUrl:`. If there's no `photo`, the YouTube thumbnail becomes the cover, and the detail page embeds the video. The embed only loads YouTube after the visitor clicks play.

**The first vlog.** `coming-soon.md` is a `placeholder`: it stands on the shelf (and the homepage says "First vlogs coming soon. Stay tuned.") until any other vlog file exists, then it hides itself. The TV shows only static and the test pattern until a vlog has a `youtubeUrl`; each such vlog becomes a channel.

## 4. Write the long version (optional)
Everything below the closing `---` is Markdown. It appears below the fold on the detail page. Each `## Heading` becomes its own section, with the heading in the left column (the editorial layout); text before the first heading goes under "Notes". Links to other pages work: `[the drain monitor](/projects/drain-monitor)`.

## 5. Preview
```powershell
npm run dev        # http://localhost:5173
npm run todo       # lists every remaining TODO in content/
```

## The homepage ("/")
The site opens on a plain portfolio page. The illustrated room is at `/room`, entered through the door. Everything on the homepage comes from this folder.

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
"currently": "Building a …",              // the CURRENTLY widget (and the terminal's neofetch)
"sayHiHeading": "Say hi",                 // the footer heading
"sayHi": "Always happy to talk about …"   // the footer sentence (also the Get in Touch page)
```
Text fields allow inline links: `[text](https://…)`, `[text](/projects/my-robot)` for a page on the site, or `[text](links:github)` for any key in `links.json`. `*word*` makes italics.

**Item fields used by the homepage**
- **Experience** (`Where I've worked` table): `org`, `role`, `start` and `end` (empty `end` means "Present"). For example `org: "Tesla"`, `role: "Firmware intern"`, `start: "Jun 2025"`, `end: "Aug 2025"`.
- **Projects**:
  - `featured: true` puts a project in the big "Things I've built" list (max 3, by `order`). The rest go under "More projects": `title`, `summary` (the one-liner), and `context` + `year` on the right (e.g. `context: "Course project"`).
  - Featured projects show their cover, `summary`, `tags` and links (`primaryLink`, `secondaryLinks`).
  - `featured` also picks which tape is selected first on the shelf.
- **Vlogs**: `title`, `summary` and `year`. The newest vlog (highest year) fills the LATEST VLOG widget. While only the `coming-soon.md` placeholder exists, the section shows "First vlogs coming soon. Stay tuned." and the widget says "Coming soon".

## Hover previews (homepage rows)
On a computer, hovering a row in Experience, More projects or Vlogs floats a small "printed photo" next to the cursor. To choose what it shows, add `preview:` to the item:

```yaml
preview: robot-demo.gif        # or robot.jpg / robot.png / robot.webp / robot-loop.mp4 / robot-loop.webm
```
1. Put the file in `content/media/`.
2. Set `preview:` to its file name.
3. Run `npm run dev` (or `npm run content`).

- **Images and GIFs** are resized to 560px wide (sharp enough for a 280px preview on retina). GIFs stay animated and are re-encoded as a much smaller animated WebP.
- **Videos (MP4/WebM)** are copied as-is and play muted, looping, only while hovered. Keep them short (2–6 s) and small (under ~2 MB): export at about 560px wide, no audio track. The preview takes the video's own aspect ratio.
- **No `preview`?** The row falls back to the item's `photo`, then the YouTube thumbnail (vlogs with a `youtubeUrl`), then its engraved cover. To show no preview at all, there's nothing to set: every item has a cover.
- **Shape:** about 240×160, never wider than 280px or taller than 200px. Landscape images (3:2 or 16:9) look best.
- **Phones and tablets** show a small square thumbnail at the start of each row instead, cropped from the same image.

## The bookcase (shelves)
In `site.json`, `shelves` lists the shelf levels top to bottom, and `startShelf` is the one shown first (default `project`):
```json
"startShelf": "project",
"shelves": [
  { "type": "me",         "label": "Me",         "format": "mixed",     "description": "One short line." },
  { "type": "project",    "label": "Projects",   "format": "hardcover", "description": "One short line." },
  { "type": "experience", "label": "Experience", "format": "journal",   "description": "One short line." },
  { "type": "vlog",       "label": "Vlogs",      "format": "vhs",       "description": "One short line." }
]
```
Reorder the list to reorder the bookcase. `format` is the physical object every item on that shelf becomes: `vhs`, `hardcover`, `journal`, or `mixed`. On a `mixed` shelf each item picks its own with `format:` in its frontmatter (`hardcover`, `folio`, `postcard`, `journal` or `vhs`; default `hardcover`). Books get slightly different heights and thicknesses automatically, so a row reads as real books.

A shelf loops infinitely only when it has enough items to fill the screen; otherwise its items sit once, centered.

## The room ("/room")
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
