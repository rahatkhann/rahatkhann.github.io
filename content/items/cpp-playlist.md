---
id: cpp-playlist
type: project
title: C++ Audio Playlist
spineTitle: Playlist
summary: "A playlist of songs and podcasts built on a small class hierarchy in C++."
year: "Spring 2026"
kicker: "Project · Software · CSCI 30"
meta: ["Spring 2026", "C++"]
tags: [C++, Inheritance, Polymorphism, Exceptions]
description: "A C++ playlist for songs and podcasts, built for CSCI 30. Songs and podcasts share an audio-stream base class, and the playlist can show, play and reorder them."
spineColor: burgundy
accentColor: ochre
alt: "Engraved illustration of an antenna"
motif: antenna
primaryLink: { label: "View on GitHub", url: "https://github.com/rahatkhann/CSCI30-Playlist" }
order: 8
---

## How it’s built
Songs and podcasts both inherit from an audio-stream class with a title, artist, duration and audio buffer, so the playlist works with either through one interface. Swapping two entries checks the indices and throws an error when they’re out of range.
