# Independent reviews (protocol §9)

Three read-only reviews ran on 2026-11-21 against `2b8c5c4`, each by a separate agent that saw the
code, not the author's conclusions. Every finding has a resolution in the per-review file; the
fixes landed in one commit, followed by green `make ci`, `make e2e` and `make eval`.

| Review                                   | Verdict                             | Findings                    | Fixed | Accepted / needs-miguel                          |
| ---------------------------------------- | ----------------------------------- | --------------------------- | ----- | ------------------------------------------------ |
| [Code](code.md)                          | 3 high, 7 medium, 6 low             | 16                          | 15    | CR-11 partly (no real-device check)              |
| [Security](security.md)                  | nothing critical or high            | 7 (2 medium, 3 low, 2 info) | 5     | SR-5 accepted (Python tools, no Dependabot)      |
| [Architecture and spec](architecture.md) | product conforming, closure pending | 14                          | 11    | AR-13, AR-14 accepted; real devices needs-miguel |

UI/UX audit, 2026-11-21 (v1.0.1): [ux-audit-2026-11-21.md](ux-audit-2026-11-21.md): 1 high, 3 medium,
4 low; 5 fixed, 3 low left with reasons.

The code review found what emulated tests cannot: a session request made after an `await` loses
the user activation on real phones, and the AR photo read a buffer the session never fills. Both
are fixed and the second is now tested (non-transparent pixels in the photo).
