---
id: traffic-light
type: project
title: Arduino Traffic Light Controller
spineTitle: Traffic Control
summary: "A smart two-intersection traffic controller that only changes when cars are waiting."
year: "Spring 2026"
kicker: "Project · Embedded"
meta: ["Spring 2026", "Arduino", "Simulink", "Stateflow"]
tags: [Arduino, Simulink, Stateflow, Finite State Machines, Ultrasonic Sensor, Code Generation]
description: "A real-time controller for a two-intersection traffic system. I modeled the light sequences as a finite state machine in Simulink/Stateflow, auto-generated the code for an Arduino, and added a sensor so the secondary intersection only triggers when it’s actually needed."
spineColor: forest
accentColor: vermilion
photo: traffic-light.jpg                   # TODO photo: drop traffic-light.jpg into content/media/ (until then: the engraved illustration)
alt: "The Arduino traffic light controller"
motif: chip
order: 5
featured: true
---

## The model
The light sequences for both intersections are modeled as a finite state machine in Simulink/Stateflow, and the Arduino code is auto-generated from that model.

## Making it smart
An ultrasonic sensor detects cars waiting at the secondary intersection, making the system event-driven: the secondary light only cycles when a car is there, which reduces idle time compared to a fixed timer.
