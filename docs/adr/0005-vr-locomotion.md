# ADR-0005 — VR locomotion moves the room; input read from session events

- Status: accepted · Date: 2026-11-21

## Context

The first VR version moved the user with offset reference spaces and listened to three.js
controller objects. The IWER tests showed two real bugs: one stick at rest re-armed the other
(double turns), and after a snap turn three.js stopped delivering `selectstart` to its controller
slots when the runtime replaced the input source.

## Decision

The user stays at the local-floor origin; teleport and snap turn move and rotate the room group.
Pointers are tracked per handedness from `frame.getPose(targetRaySpace)`, and select/squeeze come
from the session's own events. Snap-turn hysteresis is kept per hand.

## Consequences

Behaviour is the same on any runtime (Quest browser, IWER, Android VR); controller poses are never
re-based. Tests cover turn, teleport after a turn and grab.
