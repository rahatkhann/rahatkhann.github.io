# Adding a tape (1 minute)

Everything on the site comes from this folder. No code changes needed.

## 1. Copy a tape
Duplicate the closest file in `items/` (e.g. `items/artemis.md` for a project) and rename it, e.g. `items/my-robot.md`.

## 2. Edit the frontmatter
```yaml
id: my-robot                 # becomes the URL: /projects/my-robot (lowercase, digits, dashes)
type: project                # project | vlog | experience | me
title: My Robot              # title case; spines and covers show it in caps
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

## Site-wide settings
- `site.json`: name, `nameAlt` (optional second-script name shown above the logotype), subtitle line, tagline, bio, location, "currently" line, SEO description.
- `links.json`: GitHub, email (`mailto:`), LinkedIn, X, Google Calendar booking URL, resume PDF path.
- Resume PDF: replace `public/resume.pdf`.

## The ME tapes
- `about.md` (layout: about): bio comes from `site.json`; `interests` and `lookingFor` from the file.
- `resume.md` (layout: resume): edit `timeline:` (newest first). The button downloads `links.json → resumePdf`.
- `contact.md` (layout: contact): links come from `links.json`; the big button is the booking link.
