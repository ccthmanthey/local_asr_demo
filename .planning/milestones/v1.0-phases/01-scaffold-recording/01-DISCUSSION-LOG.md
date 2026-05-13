# Phase 1: Scaffold & Recording - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-05-13
**Phase:** 1-Scaffold & Recording
**Areas discussed:** Audio level indicator, App layout & visual chrome, Mic permission denied UX, Scaffold scope

---

## Audio Level Indicator

| Option | Description | Selected |
|--------|-------------|----------|
| Animated level bars | CSS-animated columns driven by Web Audio API AnalyserNode — professional, readable | ✓ |
| Canvas waveform | Real-time oscilloscope on canvas — impressive but more complex | |
| Animated icon | CSS pulse/scale animation — simplest but no real audio data | |

**User's choice:** Animated level bars

| Option | Description | Selected |
|--------|-------------|----------|
| Simple column group — 5–10 vertical bars | Clean MD3 look, tight cluster | ✓ |
| Traffic-light color gradient | Green → yellow → red as level rises | |

**User's choice:** Simple column group — 5–10 vertical bars
**Notes:** No follow-up; decision was quick and clear.

---

## App layout & visual chrome

| Option | Description | Selected |
|--------|-------------|----------|
| Centered card on neutral background | Single MD3 card centered — clean, easy to screenshot for demos | ✓ |
| Full-width with top app bar | Standard app shell — more chrome | |
| Minimal — no chrome | Ultra-minimal, may feel underdesigned | |

**User's choice:** Centered card on neutral background
**Notes:** Customer demo context drove the choice — easy to screenshot and show to stakeholders.

| Option | Description | Selected |
|--------|-------------|----------|
| Vuetify MD3 defaults | Auto-generated palette | |
| Custom brand colors | Specific seed hex color | ✓ |
| Light + dark mode toggle | Both themes from day one | |

**User's choice:** Custom brand colors — seed hex `#00c9ec` (bright cyan), provided via freeform input.

| Option | Description | Selected |
|--------|-------------|----------|
| Light mode only | Simpler for Phase 1 | ✓ |
| Light + dark mode toggle | Add toggle from day one | |

**User's choice:** Light mode only

---

## Mic permission denied UX

| Option | Description | Selected |
|--------|-------------|----------|
| Inline alert below the record button | Persistent v-alert with generic message | ✓ |
| Snackbar toast + disabled button | Temporary snackbar, auto-dismisses | |
| Modal/dialog with instructions | Pop-up with step-by-step re-enable guide | |

**User's choice:** Inline alert below the record button

| Option | Description | Selected |
|--------|-------------|----------|
| Disabled + greyed out | Button visually disabled when denied | ✓ |
| Normal appearance — clicking re-triggers prompt | Button stays active | |

**User's choice:** Disabled + greyed out

| Option | Description | Selected |
|--------|-------------|----------|
| Generic message only | One message works across all browsers | ✓ |
| Browser-specific instructions | Detect browser, show tailored steps | |

**User's choice:** Generic message only

---

## Scaffold scope

| Option | Description | Selected |
|--------|-------------|----------|
| Client only for now | Create client/ only — server is Phase 4's concern | |
| Client + minimal server/ stub | Both directories from day one — final monorepo layout | ✓ |

**User's choice:** Client + minimal server/ stub

| Option | Description | Selected |
|--------|-------------|----------|
| Bare minimum: package.json + tsconfig + empty index.ts | No routes or logic | ✓ |
| Include a placeholder /transcribe endpoint | Stubbed Express/Fastify POST route | |

**User's choice:** Bare minimum stub — no routes in Phase 1.

---

## Claude's Discretion

- Recording button design (FAB vs standard button, icon choice) — Claude decides, consistent with MD3
- Number of level bars (5–10 range) — Claude decides based on card layout
- Exact mic permission request copy — consistent with generic, clear-explanation tone
- Pinia store setup — Claude may use local or Pinia state, whichever is cleanest for Phase 1 scope

## Deferred Ideas

None — discussion stayed within phase scope.
