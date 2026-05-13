# Phase 3: UX Polish - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-05-13
**Phase:** 03-ux-polish
**Areas discussed:** Download Progress, Toast Behavior, Privacy Indicator

---

## Download Progress

### Q1: How should model download progress be displayed?

| Option | Description | Selected |
|--------|-------------|----------|
| Inline progress bar | v-progress-linear inside the card, replacing "Loading model..." text. Shows percentage and file info. | ✓ |
| Toast with progress | v-snackbar at the bottom with embedded progress bar. Keeps card clean. | |
| You decide | Let Claude pick based on existing layout. | |

**User's choice:** Inline progress bar
**Notes:** User selected the preview showing the progress bar inside the card with percentage.

### Q2: What should happen on subsequent loads when the model is cached?

| Option | Description | Selected |
|--------|-------------|----------|
| Brief "Loading model..." text | Just the existing text, no progress bar for fast cached loads. | |
| Same progress bar (fast) | Show the same progress bar but it fills instantly. Consistent UX. | ✓ |
| You decide | Claude picks based on what looks best. | |

**User's choice:** Same progress bar (fast)

### Q3: Should progress show individual file names or just overall percentage?

| Option | Description | Selected |
|--------|-------------|----------|
| Overall percentage only | Clean "Loading model... 64%" with single bar. Less technical. | ✓ |
| File names + percentage | Shows each file being downloaded. More informative but technical. | |
| You decide | Claude picks the right detail level. | |

**User's choice:** Overall percentage only

---

## Toast Behavior

### Q1: Should toasts replace or supplement existing inline status texts?

| Option | Description | Selected |
|--------|-------------|----------|
| Replace inline texts | Remove "Listening...", "Transcribing..." paragraphs. All via toasts. | |
| Supplement | Keep inline texts for active states, add toasts for transitions/events. | ✓ |
| You decide | Claude picks based on UX best practices. | |

**User's choice:** Supplement

### Q2: Where should toasts appear on screen?

| Option | Description | Selected |
|--------|-------------|----------|
| Bottom center | Standard Material Design position. Non-intrusive. | ✓ |
| Top center | More noticeable, above the card. | |
| Bottom right | Desktop-app style, out of the way. | |

**User's choice:** Bottom center

### Q3: Which events should trigger a toast?

| Option | Description | Selected |
|--------|-------------|----------|
| All five events | Recording started, stopped, transcribing, complete, errors. Full trail. | ✓ |
| Transitions + errors only | Skip recording started and transcribing (already inline). | |
| You decide | Claude picks the balance. | |

**User's choice:** All five events

### Q4: How long should non-error toasts stay visible?

| Option | Description | Selected |
|--------|-------------|----------|
| 3 seconds | Short and snappy. | ✓ |
| 5 seconds | More time to read but may stack. | |
| You decide | Claude picks a duration. | |

**User's choice:** 3 seconds

---

## Privacy Indicator

### Q1: What form should the privacy indicator take?

| Option | Description | Selected |
|--------|-------------|----------|
| Chip inside the card | v-chip with lock/shield icon at the bottom of the card. Always visible. | ✓ |
| Footer bar below the card | Subtle text below the card boundary. | |
| Badge on the card title | Small chip next to "Voice Recorder" header. | |

**User's choice:** Chip inside the card

### Q2: What text should the privacy chip display?

| Option | Description | Selected |
|--------|-------------|----------|
| "Local only" | Short and clear with tooltip for details. | |
| "Private — no data leaves your device" | More explicit, no ambiguity. | ✓ |
| You decide | Claude picks concise demo-appropriate copy. | |

**User's choice:** "Private — no data leaves your device"

### Q3: Should the privacy chip always be visible or appear after first transcription?

| Option | Description | Selected |
|--------|-------------|----------|
| Always visible | Shows from app load. Important for first impressions in demos. | ✓ |
| After first transcription | Appears once app is used. Keeps initial UI minimal. | |

**User's choice:** Always visible

---

## Claude's Discretion

- Toast icon and color per event type
- Toast stacking behavior when multiple events fire quickly
- Privacy chip styling (outlined vs tonal, size, exact icon)
- Error toast dismiss behavior

## Deferred Ideas

None — discussion stayed within phase scope.
