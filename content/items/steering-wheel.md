---
id: steering-wheel
type: project
title: Steering Wheel Game Controller
spineTitle: Steering Wheel
summary: "An Arduino board you tilt like a steering wheel to drive a Unity game."
year: "Fall 2026"
kicker: "Project · Embedded"
meta: ["Fall 2026", "Arduino", "C++", "C#", "Unity"]
tags: [Arduino, C++, C#, Unity, IMU, Complementary Filter, Serial Protocol, Resistor Ladder]
description: "A game controller you hold like a steering wheel. C++ firmware on an Arduino turns the board’s tilt into steering input, and a two-way serial link connects it to a racing game I built in Unity."
spineColor: navy
accentColor: ochre
photo: steering-wheel.jpg                  # TODO photo: drop steering-wheel.jpg into content/media/ (until then: the engraved illustration)
alt: "The steering wheel game controller"
motif: gear
order: 3
---

## Steering by tilt
The firmware fuses accelerometer and gyroscope data with a complementary filter, so tilting the board becomes smooth steering input. A 5-pose calibration finds the steering axis, however the board is held.

## Talking to the game
I designed a two-way serial protocol between the board and a C# Unity game, so the controller sends steering and button input and the game can talk back.

## Nine buttons, one pin
All nine buttons are read on a single analog pin through a resistor-ladder voltage divider: each button produces its own voltage, and the firmware tells them apart.
