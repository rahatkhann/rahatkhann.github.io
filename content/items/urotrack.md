---
id: urotrack
type: project
title: "UroTrack: Automated Urine Output Monitor"
spineTitle: UroTrack
summary: "A reusable clip-on monitor that weighs a urine drainage bag and records the output automatically."
year: "Fall 2026 – Present"
kicker: "Project · Medical Device"
meta: ["Fall 2026 – Present", "ESP32-C5", "KiCad", "Load Cell"]
tags: [ESP32-C5, Wi-Fi, Load Cell, HX711, E-Paper Display, PCB Design, KiCad, Calibration]
description: "UroTrack is a reusable monitor that clips to a hospital bed, weighs the patient’s urine drainage bag and records the output automatically. It’s designed so nurses chart less and care teams see readings sooner. I lead its electrical design as part of USC MEDesign."
credit: "USC MEDesign · My role: lead electrical design"
spineColor: burgundy
accentColor: ochre
photo: urotrack.jpg                        # TODO photo: drop urotrack.jpg into content/media/ (until then: the engraved illustration)
alt: "Close-up concept render of UroTrack on a bed rail, its screen reading 350 mL"
motif: waveform
order: 2
featured: true
---

## The problem
Urine output is still often measured and written down by hand, alongside everything else a nurse has to do. Our team’s research turned up studies of intensive care units where 1 in 3 measurements were more than two hours late. After about 40 interviews, we set out to make it automatic.

## How it works
The drainage bag hangs from a reusable device clamped to the bed frame. A load cell weighs the bag to estimate the volume, a bedside screen shows the total and when it last updated, and readings go to a dashboard for the care team.

## The electronics
I lead all of the electrical design. An ESP32-C5 microcontroller reads the load cell through an HX711 amplifier and drives an e-paper display and a buzzer, with buttons to zero the scale and silence the alarm. I’m drawing the custom circuit board in KiCad. The main electronics come to $51.68 per prototype.

## What we’re aiming for
- **Accurate:** within 5 mL or 5%, whichever is greater, from 0 to 2,000 mL
- **Current:** the screen and dashboard update within 60 seconds while connected
- **Reliable:** the running total survives the bag being emptied
- **Sturdy:** the mount holds 3 kg for an hour without slipping

## Status
In progress. Next is bench testing with known amounts of water, then checking readings while the bag is moved, pulled and emptied, and getting feedback from nurses.
