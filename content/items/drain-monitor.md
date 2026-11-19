---
id: drain-monitor
type: project
title: Postoperative Drain-Output Monitor
spineTitle: Drain Monitor
summary: "A reusable monitor that weighs surgical drain bags to track patient fluid output."
year: "Fall 2026 – Present"
kicker: "Project · Medical Device"
meta: ["Fall 2026 – Present", "ESP32", "Load Cell", "E-Paper"]
tags: [ESP32, Wi-Fi, Load Cell, Amplifier, E-Paper Display, Circuit Design, Calibration]
description: "A reusable device that attaches to standard surgical drain bags and weighs them to automatically track a patient's fluid output for clinicians. I'm leading all of its electrical design as part of USC MEDesign."
credit: "USC MEDesign · My role: lead electrical design"
spineColor: burgundy
accentColor: ochre
photo: drain-monitor.jpg                   # TODO photo: drop drain-monitor.jpg into content/media/ (until then: the engraved illustration)
alt: "The postoperative drain-output monitor"
motif: waveform
order: 2
featured: true
---

## The problem
After surgery, clinicians track how much fluid drains from a patient. This device automates that tracking by weighing standard drain bags.

## The design
The circuit is built around a Wi-Fi-enabled ESP32 microcontroller, a load cell and amplifier for weighing, and a low-power e-paper display. A buzzer handles alerts, and buttons let a user zero the scale and silence alarms.

## Making it accurate
I'm prototyping the system on a breadboard and building a calibrated test rig to measure weighing accuracy. Real hospital use adds challenges, so the design addresses patient movement, tubing tension, and bags being emptied, so cumulative totals stay correct.

## My role
I lead all electrical design for the device.

## Status
In progress (Fall 2026).
