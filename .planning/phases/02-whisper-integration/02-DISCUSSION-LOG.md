# Phase 2: Whisper Integration - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-05-13
**Phase:** 2-Whisper Integration
**Areas discussed:** Library selection (user-initiated), Transcript display, Model load timing, Processing state UX

---

## Library Selection (user-initiated)

| Option | Description | Selected |
|--------|-------------|----------|
| @xenova/transformers | Original package used in project docs | |
| @huggingface/transformers | Successor package — @xenova is deprecated | ✓ |

**User's choice:** `@huggingface/transformers`
**Notes:** User proactively flagged that `@xenova/transformers` is deprecated and should be replaced by `@huggingface/transformers`. This was not a presented gray area — the user added it as freeform input when selecting discussion areas.

---

## Transcript Display

### Q1: Where should the transcript live?

| Option | Description | Selected |
|--------|-------------|----------|
| Inside the card, below the button | v-textarea or `<p>` in the existing card after transcription | ✓ |
| Separate section below the card | Second card or row below the recording card | |
| You decide | Claude picks what looks best | |

**User's choice:** Inside the card, below the button

---

### Q2: Format of the transcript text

| Option | Description | Selected |
|--------|-------------|----------|
| Read-only v-textarea | auto-grow, readonly — user can select and copy | ✓ |
| Plain `<p>` text element | Simpler, no copy affordance | |
| Editable v-textarea | User can correct the transcript | |

**User's choice:** Read-only v-textarea (auto-grow, readonly)

---

### Q3: Visibility before first recording

| Option | Description | Selected |
|--------|-------------|----------|
| Appears only after transcription | Textarea fades in when text is available | ✓ |
| Always visible, empty initially | Placeholder text shown from first load | |

**User's choice:** Appears only after transcription completes

---

## Model Load Timing

### Q1: When does the model initialize?

| Option | Description | Selected |
|--------|-------------|----------|
| Eagerly on app startup | Worker initializes as soon as page loads | |
| Lazily — on first stop-recording | Worker spins up when user stops their first recording | |
| Lazily — on first record-click | Worker starts when user clicks record button | ✓ |

**User's choice:** Lazily on first record-click
**Notes:** With the constraint that recording must NOT start until the model has finished loading.

---

### Q2: What happens after model finishes loading?

| Option | Description | Selected |
|--------|-------------|----------|
| Recording starts automatically | Click record → model loads → recording starts without another click | ✓ |
| User must click record again | Click record → model loads → user clicks again to start | |

**User's choice:** Recording starts automatically after model is ready

---

## Processing State UX

### Q1: Record button behavior during transcription

| Option | Description | Selected |
|--------|-------------|----------|
| Disable the button | Record button disabled during transcription | ✓ |
| Hide the button | Button disappears during transcription | |
| Button stays enabled | User can trigger another recording | |

**User's choice:** Disable the button

---

### Q2: Text feedback during transcription

| Option | Description | Selected |
|--------|-------------|----------|
| Simple status text in the card | "Transcribing..." text below the button | ✓ |
| Disabled button only — no text | Button greys out, nothing else | |
| You decide | Claude picks | |

**User's choice:** Simple "Transcribing..." status text (same pattern as "Listening..." during recording)

---

## Claude's Discretion

- Audio format conversion (webm/ogg → 16kHz mono PCM float32 for Whisper) — implementation detail
- Vite-native worker import pattern and message protocol shape
- Whisper model variant (base or small multilingual) — both acceptable per PROJECT.md
- `isTranscribing` reactive state location (local ref vs composable)

## Deferred Ideas

None — discussion stayed within phase scope.
