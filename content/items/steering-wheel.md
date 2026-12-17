---
id: steering-wheel
type: project
title: Steering Wheel Game Controller
spineTitle: Steering Wheel
summary: "A demo board you turn and tilt like a steering wheel to play a Unity lane-runner game."
year: "Fall 2026"
kicker: "Project · Embedded · EE 105"
meta: ["Fall 2026", "Arduino", "C++", "C#", "Unity"]
tags: [Arduino Nano 33 BLE Sense, C++, C#, Unity, IMU, Complementary Filter, Serial Protocol, Resistor Ladder]
description: "Our EE 105 final project (Team 9). The course demo board becomes a steering wheel: turning it changes lanes and tilting it jumps or ducks in a lane-runner game we built in Unity, with the board’s buttons running the menus."
credit: "EE 105 · Team 9"
spineColor: navy
accentColor: ochre
photo: steering-wheel.jpg                  # TODO photo: drop steering-wheel.jpg into content/media/ (until then: the engraved illustration)
alt: "The steering wheel game controller"
motif: gear
primaryLink: { label: "View on GitHub", url: "https://github.com/rahatkhann/ee105-final-project" }
order: 4
---

## Steering by tilt
C++ firmware on the board’s Arduino Nano 33 BLE Sense reads the LSM9DS1 motion sensor and fuses its accelerometer and gyroscope data with a complementary filter. A 5-pose calibration when the game starts finds the steering axis, however the board is held. Each turn or tilt is one move: left, right, jump or duck.

## Talking to the game
A two-way serial protocol connects the board and the C# Unity game: the board sends moves and button presses, and the game sends back a signal that flashes the board’s LED on a crash.

## Nine buttons, one pin
The board’s nine buttons are read on a single analog pin through a resistor-ladder voltage divider. Each button produces its own voltage, and the firmware tells them apart.

## The game
An endless lane runner built entirely from code, with no imported assets: three levels (Forest, City and USC), three difficulties, and obstacle patterns you jump, duck or steer around.
