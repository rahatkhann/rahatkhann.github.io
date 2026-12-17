---
id: sufra
type: project
title: "Sufra: Halal Food Through Your Friends"
spineTitle: Sufra
summary: "A halal-only restaurant app: see where your friends eat, what they rated, and how each place is halal."
year: "Fall 2026"
kicker: "Project · App · Team build"
meta: ["Fall 2026", "TypeScript", "Expo", "React Native"]
tags: [TypeScript, Expo, React Native, Expo Router, Next.js, Tailwind, Supabase]
description: "Sufra is a halal-only restaurant app built by Muslim Tech Collaborative @ USC for its build round, shown at Demo Day. You see where your friends eat, what they rated, and exactly how each place is halal."
credit: "Muslim Tech Collaborative @ USC · build-round team"
spineColor: forest
accentColor: ochre
photo: sufra.jpg                           # TODO photo: drop sufra.jpg into content/media/ (until then: the engraved illustration)
alt: "The Sufra app"
motif: horizon
primaryLink: { label: "View on GitHub", url: "https://github.com/rahatkhann/sufra" }
order: 3
---

## The idea
Finding halal food usually means trusting a stranger’s review. Sufra starts from your friends: a feed of who rated what, their notes and dishes, and the halal details that matter to you.

## What’s in it
- **Friends feed** with ratings, notes, likes, comments and “want to try” bookmarks
- **Explore**: search by dish and filter by zabiha, slaughter method, alcohol, pork or certification
- **Restaurant pages** with a “How it’s halal” panel: who says so, when it was checked, and the source
- **Group dinner**: combines everyone’s halal standard (the strictest wins) and starts a vote
- **Community checks** that fade as they age, and dish-level halal for partly halal places

## How it’s built
An Expo + Expo Router app in TypeScript that runs local-first on the phone, so the demo works with no backend. A Supabase schema with row-level security is ready to switch on, and a Next.js + Tailwind web version shares the same data and design system.
