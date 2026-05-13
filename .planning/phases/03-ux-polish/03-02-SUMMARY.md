---
plan: 03-02
phase: 03-ux-polish
status: complete
completed: 2026-05-13
requirements_covered:
  - UI-02
tests_added: 6
tests_total: 41
human_verified: true
---

## Summary

Toast notification system wired to all 5 workflow transition events. Human verification revealed a timing issue when transcription completes before the queued "Transcribing..." toast displays — fixed by filtering the queue at completion time.

## What Was Built

**HomeView.vue — pushToast helper and 5 triggers:**

- `pushToast(text, color, timeout)` helper — immutable array update via spread so Vue detects the change
- "Recording started" — fires in `startRecording()` after `isRecording.value = true`
- "Recording stopped" — fires in `stopRecording()` after `isRecording.value = false`
- "Transcribing..." — fires in `stopRecording()` onstop callback after `asrWorker.postMessage({ type: 'run' })`
- "Transcription complete" (success, 3s) — fires in `handleWorkerMessage` complete branch
- Error message (error, -1 timeout = persistent) — fires in `handleWorkerMessage` error branch

**Inline texts preserved** — "Listening...", "Transcribing...", "Loading model..." remain in template per D-04.

**Fast-completion fix (human verify finding):** When transcription finishes before the queued "Transcribing..." toast displays, `toastQueue.value.filter(t => t.text !== 'Transcribing...')` runs at both `complete` and `error` events. This prevents stale state appearing after the transcript text is already visible. Same filter applied in the error branch for consistency.

**HomeView.test.ts — UI-02 describe block (6 tests):**
- Recording started toast after ready + getUserMedia
- Recording stopped toast after stop button click
- "Transcription complete" with `color: 'success'` after worker complete event
- Error toast with `color: 'error'` and `timeout: -1` after worker error event
- Inline "Listening..." present alongside toasts (D-04)
- Inline "Transcribing..." present alongside toasts (D-04)

## Test Results

```
Tests  41 passed (41)
  - 6 new UI-02 tests — all green
  - 35 prior tests — all green
```

## Human Verification

**Issue found:** When transcription finishes very fast (cached model), "Transcribing..." and "Transcription complete" toasts appeared after the transcript text was already visible in the card.

**Fix:** Filter "Transcribing..." from `toastQueue` before pushing "Transcription complete" (or error). Fast completions show only the terminal result toast; slow completions show all toasts in order as normal.

**Approved:** Verified features:
- Privacy chip visible at bottom of card on app load (UI-03) ✓
- Progress bar with percentage during model download (ASR-03) ✓
- Toast notifications at 5 workflow events at bottom center (UI-02) ✓
- Inline status texts remain alongside toasts (D-04) ✓
- Fast-completion timing issue resolved ✓

## Self-Check: PASSED

- [x] All tasks executed
- [x] Each task committed individually
- [x] SUMMARY.md created
- [x] pushToast helper wired at all 5 event points
- [x] Error toasts persistent (timeout: -1)
- [x] "Transcribing..." filtered on fast completion
- [x] Inline status texts preserved (D-04)
- [x] All 41 tests pass

## Key Files

```yaml
key-files:
  modified:
    - client/src/views/HomeView.vue
    - client/src/views/HomeView.test.ts
```
