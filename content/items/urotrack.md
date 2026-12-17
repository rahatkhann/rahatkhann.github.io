---
id: urotrack
type: project
title: "UroTrack: Automated Urine Output Monitor"
spineTitle: UroTrack
summary: "A reusable bedside monitor that weighs a urine drainage bag to track output automatically."
year: "Fall 2026 – Present"
kicker: "Project · Medical Device"
meta: ["Fall 2026 – Present", "ESP32", "KiCad", "Load Cell"]
tags: [ESP32, Wi-Fi, Load Cell, E-Paper Display, PCB Design, KiCad, Calibration]
description: "UroTrack is a reusable bedside monitor that clips to the bed frame and weighs a patient’s urine drainage bag, so clinicians get urine output tracked automatically. I’m leading all of its electrical design as part of USC MEDesign."
credit: "USC MEDesign · My role: lead electrical design"
spineColor: burgundy
accentColor: ochre
photo: urotrack.jpg                        # TODO photo: drop urotrack.jpg into content/media/ (until then: the engraved illustration)
alt: "The UroTrack bedside urine output monitor"
motif: waveform
order: 2
featured: true
---

## The problem
Clinicians track how much urine a patient produces, and doing it by hand is slow and easy to get wrong. UroTrack clips to the bed frame and weighs the drainage bag, so the output is tracked automatically.

## The design
The circuit is built around a Wi-Fi-enabled ESP32 microcontroller, a load cell for weighing, and a low-power e-paper display, with alarm and tare buttons. I’m designing a custom printed circuit board (PCB) schematic for it in KiCad.

## Making it accurate
I’m prototyping the system and building a calibrated test rig. The goal is a 0–2,000 mL range within 5 mL or 5% error, while handling the things that happen at a real bedside: patient movement, tubing tension, and the bag being emptied, so totals stay accurate.

## My role
I lead all electrical design for the device.

## Status
In progress (Fall 2026).
