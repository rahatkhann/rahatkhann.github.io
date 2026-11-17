# Progress — paused 2026-11-17

Base skeleton of "The Rahat Khan Collection". Work is paused mid-build. Nothing has been pushed and there is no remote.

## State at a glance

| Part | Branch | Status | Merged into `main`? |
|---|---|---|---|
| Scaffold: tokens, types, bus, routes, seed content, pipeline | `main` | Done | — |
| Frame + polish: header, footer, cursor, fonts, prerender, deploy workflow, resume.pdf | `worktree-agent-a7fa358f217c7f016` | Done | Yes |
| Shelf: 3D tape boxes, pos model, wobble, inputs, filters, list view | `worktree-agent-aeb787ce69d6cb1c4` | Done | Yes |
| Detail: router, open/close transition, torn reveal, detail layouts | `worktree-agent-a5256c931090d6fec` | Done | Yes |
| **Covers**: riso pipeline, motifs, textures, OG images, tape faces | `worktree-agent-ae640fb7d97fe8ba0` (commit `611e67f`, WIP) | **Half-done** | **No** |

`main` typechecks. It still uses the **stub** tape faces and image pipeline (`src/tape/*`, `scripts/content/images.ts`), so spines and covers render as flat color blocks until the covers branch is merged.

All four worktrees still exist under `.claude/worktrees/` (gitignored). Don't delete them until the covers branch is merged.

## What the Covers agent was in the middle of

Done on its branch:
- `scripts/content/images.ts`: `processItemImages` + `generateSiteAssets`, with a hash cache in `.cache/covers.json`.
- `riso.ts`: two-color halftone. Tunables are in `LOOK` at the top of the file.
- `motifs.ts`: 10 engraved placeholder illustrations.
- `textures.ts`, `og.ts`, `otfonts.ts`: opentype.js text-to-path for the OG images.
- `src/tape/` faces (`index.ts`, `tape.css`, `titleFit.ts`) and a dev-only preview at `/src/tape/preview.html`.
- One additive hook in `scripts/content/build.ts`: `await generateSiteAssets(items, site)`.
- `npm run content` works, about 3 s when cached. Typecheck passes. `vite build` was **not** run yet.

Half-done, the spine/cover **wear texture** in `scripts/content/textures.ts`, function `wearLayer`:
- Bug: `dCorner` is inverted, so every interior pixel gets corner wear.
- Bug: the smudge branch blends toward a pale color, which makes big pale blotches on spines.
- Fix:
  - Set `const dCorner = Math.hypot(dx, dy);`.
  - Make the smudge dark-only: if `sm > a`, set rgb to (40,28,20) and alpha to `min(0.2, sm)`.
  - Set edge widths to about 5 (spine) and 4 (cover), and corner radius to about 22 and 20.
- Then delete `public/generated/textures/` and re-run `npm run content`. Keep each texture under 40 KB.

Not yet checked visually:
- Covers at 250 px and 420 px.
- `paper-grain.webp`, which may be too subtle.
- `og/artemis.png` and `og/site.png` after the last layout fix.
- The photo path with a real JPG; `LOOK.photo` tone curves are untuned.

## Integration notes (for the merge)

- **Tape measurement:** the shelf's `getSelectedFace()` returns `.sh-face--front`. The transition (`src/transition/card.ts → selectedRect`) un-rotates the −3.5° tilt from its bounding box. Verify the flip card lands exactly on the tape.
- **Cursor:** the shelf emits `cursor:state` (`open`/`hover`), and the transition emits `cursor:pin`. Neither has been exercised end-to-end with the real cursor yet.
- **ABOUT/CLOSE:** the button swaps on `tape:open` → `detail:closed`. It hasn't been tested with the real detail module.
- **Fonts:** 326 KB in total, about 192 KB preloaded, which is over the 200 KB target. Newsreader's optical-size axis is the heavy part. Pinning `opsz` in `scripts/fonts.ts` would cut it a lot.
- **Shelf a11y:** the shelf stage comes before the filters in the DOM's Tab order. Consider moving the filters first.
- The shelf worktree has an untracked scratch screenshot `g.png`. It's not progress and was intentionally left uncommitted.

## Resume (PowerShell, from the project root)

```powershell
# 1. Finish the covers branch in its worktree
cd .claude\worktrees\agent-ae640fb7d97fe8ba0
# apply the wearLayer fix above in scripts\content\textures.ts
Remove-Item -Recurse -Force public\generated\textures
npm run content
npx vite --port 5199          # check /src/tape/preview.html (?only=spines|covers|detail)
npm run typecheck; npx vite build
git add -A; git commit -m "Covers: fix wear texture, finish pipeline"
cd ..\..\..

# 2. Merge into main and verify
git merge --no-ff worktree-agent-ae640fb7d97fe8ba0
npm run build                 # theme → fonts → content → typecheck → vite build → prerender
npm run dev                   # http://localhost:5173

# 3. Integration QA (one quick screenshot pass)
#    - open/close transition: card lands on the tape, torn reveal, text stagger, Esc/CLOSE/back
#    - cursor OPEN disc over the selected tape; ABOUT opens the About tape
#    - screenshots: shelf + one detail page at 1440 px and 390 px

# 4. Clean up once everything is merged
git worktree remove .claude\worktrees\agent-a7fa358f217c7f016
git worktree remove .claude\worktrees\agent-aeb787ce69d6cb1c4 --force   # has untracked g.png
git worktree remove .claude\worktrees\agent-a5256c931090d6fec
git worktree remove .claude\worktrees\agent-ae640fb7d97fe8ba0
git branch -d worktree-agent-a7fa358f217c7f016 worktree-agent-aeb787ce69d6cb1c4 worktree-agent-a5256c931090d6fec worktree-agent-ae640fb7d97fe8ba0
```

## Adding real content
See `content/README.md`. Run `npm run todo` to list every remaining placeholder.
