---
id: medesign
type: experience
title: USC MEDesign
spineTitle: MEDesign
summary: "Lead electrical engineer on a team building medical devices from real clinician needs."
org: "USC MEDesign"
role: "Design Team Engineer"
start: "Fall 2026"
end: ""                                    # empty = Present
year: "Fall 2026 – Present"
kicker: "Experience · Design Team Engineer"
meta: ["Fall 2026 – Present", "USC MEDesign", "Design Team Engineer"]
description: "I’m the lead electrical engineer on a seven-person USC MEDesign team. After about 40 interviews, we’re building UroTrack: a reusable device that clips to a hospital bed, weighs the urine drainage bag and records the output automatically, so nurses chart less and care teams see readings sooner."
spineColor: burgundy
accentColor: ochre
alt: "Concept render of UroTrack clipped to a bed rail, reading 350 mL above a urine drainage bag"
motif: document
order: 2
---

## What we heard
Doctors told us they often wait for urine output to be recorded, that manual checks compete with everything else a nurse has to do, and that a pull on the tubing can throw off a weight reading. That became our goal: measure and record output automatically, with less work for nurses and faster access for clinicians.

## What we’re building
[UroTrack](/projects/urotrack) hangs the drainage bag from a reusable clip-on device. A load cell weighs the bag to estimate volume, a bedside screen shows the total and when it last updated, and readings go to a dashboard for the care team.

## My work
I lead the electrical design: an ESP32-C5 microcontroller, a load cell with an HX711 amplifier, an e-paper display, a buzzer and a custom PCB. The main electronics come to $51.68 per prototype.

## What’s next
Bench testing with known amounts of water, aiming for an error within 5 mL or 5% from 0 to 2,000 mL. Then we’ll check readings while the bag is moved, pulled and emptied, and ask nurses how easy it is to use.
