---
id: artemis
type: project
title: "ARTEMIS: Aim-Assist Bow"
spineTitle: ARTEMIS
summary: "An aim-assist bow that tells the archer exactly how to correct each shot."
year: "Fall 2026 – Present"
kicker: "Project · Hardware"
meta: ["Fall 2026 – Present", "Python", "Raspberry Pi", "Sensors"]
tags: [Python, Raspberry Pi, IMU, Sensor Fusion, Ballistics Modeling, Numerical Integration]
description: "ARTEMIS is an aim-assist bow I’m building with a hardware design team. It senses draw length, bow orientation, and target distance, then shows the archer pitch and yaw corrections on a bow-mounted screen in real time."
credit: "Built with a hardware design team · My focus: ballistics modeling and sensor integration"
spineColor: navy
accentColor: vermilion
photo: artemis.jpg                         # TODO photo: drop artemis.jpg into content/media/ (until then: the engraved illustration)
alt: "The ARTEMIS aim-assist bow"
motif: compass
order: 1
featured: true
gallery:
  - src: artemis-bow.webp
    alt: "A hand holding the ARTEMIS bow, with a Raspberry Pi, camera and jumper wires mounted above the grip"
    caption: "The bow, with its Raspberry Pi and camera"
---

## The idea
Aiming a bow well takes a lot of practice because so much affects the arrow’s path: how far you draw, how the bow is tilted, how far away the target is, and the wind. ARTEMIS measures those things and gives the archer clear, real-time corrections instead of guesswork.

## How it works
An IMU tracks the bow’s orientation, a draw-length sensor measures how far the string is pulled, and a camera and rangefinder measure the target distance. A Raspberry Pi combines all of that sensor data, computes the aim correction, and updates a screen mounted on the bow with pitch and yaw adjustments.

## The physics
I’m building a Python ballistics model that converts the bow’s measured force-draw curve into launch speed, then simulates the arrow’s flight with numerical integration, accounting for gravity, drag, and crosswind.

## Status
In progress (Fall 2026).
