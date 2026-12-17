---
id: reflex-game
type: project
title: Arduino Reflex LED Game
spineTitle: Reflex
summary: "A reaction game: stop a sweeping light on the center LED with one press."
year: "Spring 2026"
kicker: "Project · Game"
meta: ["Spring 2026", "Arduino", "C++"]
tags: [Arduino, C++, Debouncing, Game Logic]
description: "A reaction-timing game on a five-LED array. A light sweeps back and forth, and you have to stop it on the center LED with a single button press before it passes."
spineColor: ink
accentColor: ochre
photo: reflex-game.jpg                     # TODO photo: drop reflex-game.jpg into content/media/ (until then: the engraved illustration)
alt: "The Arduino reflex LED game"
motif: gear
order: 6
---

## How it plays
You get multiple lives and earn points for every successful stop. After each successful round, the sweep speeds up.

## Under the hood
The game logic is written in C++, including button debouncing so every press registers reliably, a multi-life scoring system, and the difficulty that ramps up each round.
