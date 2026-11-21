# ADR-0008 — XR sessions tested with IWER and a synthetic floor

- Status: accepted · Date: 2026-11-21

## Context

L54 §7 asks for automated AR and VR sessions. Real devices (ARCore phone, Quest) are not in the
laptop; Firefox cannot start on it (Windows blocks the Playwright build of `firefox.exe`).

## Decision

Playwright injects a test-only bundle (`tests/e2e/iwer/`) that installs IWER 2.8 as an emulated
Quest 3 (`forceInstall`, since Chromium ships its own `navigator.xr`) and a minimal synthetic
environment: a floor at y = 0 answering hit-test rays. Specs drive the trigger, thumbstick and aim
and read the component's `inspect()` state. Chromium and the Pixel 7 profile run in `make e2e`;
WebKit and iPhone 14 run with `E2E_ENGINES=all`; Firefox runs on the engine runner.

## Consequences

AR place, two-finger scale and rotate, photo and exit; VR teleport, snap turn, grab with a controller and select with a hand pinch are regression-tested. fps on real hardware
and a real-device pass are `needs-miguel`; the README says "VR tested on an emulator" until then.
