# Adding a tape (1 minute)

Everything on the site comes from this folder. No code changes needed.

## 1. Copy a tape
Duplicate the closest file in `items/` (e.g. `items/project-01.md` for a project) and rename it, e.g. `items/my-robot.md`. The `type` decides which shelf it goes on.

## 2. Edit the frontmatter
```yaml
id: my-robot                 # becomes the URL: /projects/my-robot (lowercase, digits, dashes)
type: project                # project | vlog | experience | me
title: My Robot              # title case; spines and covers show it in caps. Keep it short (1–2 words fit a spine best)
subtitle: Line-following bot # short tag under the selected tape
year: "2026"
kicker: "Project · Robotics" # tiny burgundy caps above the detail title
meta: ["2026", "Arduino", "C++", "Solo"]   # shown as 2026 / ARDUINO / C++ / SOLO
description: "Two to four lines about it."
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
Optional extras: `tags` (shown as "Tech used"), `learned` (list), `gallery` (list of `{ src, alt, caption }` with files in `media/`), `youtubeUrl` (vlogs).

## 3. Drop in a photo (optional)
Put a normal JPG/PNG in `content/media/` and set `photo:`. The build turns it into a two-color risograph print (ink + your `accentColor`) for the cover and the spine. No editing needed.

For **vlogs**, just set `youtubeUrl:`. If there's no `photo`, the YouTube thumbnail becomes the cover, and the detail page embeds the video. The embed only loads YouTube after the visitor clicks play.

## 4. Write the long version (optional)
Everything below the closing `---` is Markdown. It appears below the fold on the detail page.

## 5. Preview
```powershell
npm run dev        # http://localhost:5173
npm run todo       # lists every remaining TODO in content/
```

## The homepage ("/")
The site opens on a plain portfolio page. The illustrated room is at `/room`, entered through the door. Everything on the homepage comes from this folder.

**`site.json`** (the `//` notes are only for this example: JSON files cannot contain comments)
```json
"photo": "me.jpg",                       // a portrait in content/media/ ("" = the engraved placeholder)
"photoAlt": "Rahat at the lab bench",
"bio": [                                  // 2–3 short paragraphs
  "I study ECE at [USC](https://www.usc.edu) and build [little machines](/shelf/projects).",
  "…"
],
"info": [                                 // the small table under the bio
  { "label": "Studying",    "value": "Electrical & Computer Engineering, USC" },
  { "label": "Elsewhere",   "value": "[GitHub](links:github) · [LinkedIn](links:linkedin)" }
],
"currently": "Building a …",              // the CURRENTLY widget
"sayHi": "Always happy to talk about …"   // the footer sentence
```
Text fields allow inline links: `[text](https://…)`, `[text](/projects/my-robot)` for a page on the site, or `[text](links:github)` for any key in `links.json`. `*word*` makes italics.

**Item fields used by the homepage**
- **Experience** (`Where I've worked` table): `org`, `role`, `start` and `end` (empty `end` means "Present"). For example `org: "Tesla"`, `role: "Firmware intern"`, `start: "Jun 2025"`, `end: "Aug 2025"`.
- **Projects**:
  - `featured: true` puts a project in the big "Things I've built" list (max 3, by `order`). The rest go under "More projects": `title`, `subtitle` (the one-liner), and `context` + `year` on the right (e.g. `context: "Course project"`).
  - Featured projects show their cover, `subtitle`, `tags` and links (`primaryLink`, `secondaryLinks`).
  - `featured` also picks which tape is selected first on the shelf.
- **Vlogs**: `title`, `subtitle` and `year`. The newest vlog (highest year) fills the LATEST VLOG widget.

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
`room.json` sets what is in the room. `objects` turns any object on or off (`"on": false`) and sets its hover tag (`"label"`). The objects are:

- **Wall:** `pendant` (main light), `flag` (my crew, under the pendant), `window` (weather), `curtain`, `clock`, `pennant` (USC), `calendar` (book a meeting), `corkboard` (pin a note), `jersey`, `bdflag` (Bangladesh, beside the jersey).
- **Desk:** `lamp`, `iron`, `rpi` (Raspberry Pi), `laptop` (terminal), `envelope` (email me), `mug` (chai), `scope`, `drawer` (resume), `chair`.
- **Bookcase:** `shelf-me`, `shelf-project`, `shelf-experience`, `shelf-vlog`, plus `frame` (about), `globe`, `multimeter`, `radio`.
- **Media cabinet:** `tv`, `turntable`.
- **Floor:** `plant` (on its wall shelf), `ball`, `rug`, `backpack` (opens the Experience shelf), `kitten`.

Other blocks:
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
- `links.json`: GitHub, email (`mailto:`), LinkedIn, Google Calendar booking URL, resume PDF path.
- Resume PDF: replace `public/resume.pdf`.

## The ME tapes
- `about.md` (layout: about): bio comes from `site.json`; `interests` and `lookingFor` from the file.
- `resume.md` (layout: resume): edit `timeline:` (newest first). The button downloads `links.json → resumePdf`.
- `contact.md` (layout: contact): links come from `links.json`; the big button is the booking link.
