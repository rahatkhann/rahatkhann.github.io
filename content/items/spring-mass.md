---
id: spring-mass
type: project
title: Spring-Mass Simulation
spineTitle: Spring-Mass
summary: "A 3D VPython simulation of a mass bouncing on a spring, with a live position graph."
year: "Spring 2026"
kicker: "Project · Physics"
meta: ["Spring 2026", "Python", "VPython"]
tags: [Python, VPython, Hooke’s Law, Numerical Integration]
description: "A 3D VPython simulation of a ball hanging on a spring. You enter the spring constant and the mass, and it animates the motion while plotting the ball’s position over time."
spineColor: navy
accentColor: vermilion
alt: "Engraved illustration of a waveform"
motif: waveform
primaryLink: { label: "View on GitHub", url: "https://github.com/rahatkhann/VPython-Spring-Mass-Simulation" }
order: 9
---

## The physics
Each step applies Hooke’s law and gravity to get the net force, updates the ball’s momentum, then its position (100 steps a second), and stretches the 3D spring to follow the ball.
