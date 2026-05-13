---
phase: 02-whisper-integration
plan: 02
subsystem: client/views
tags: [asr, homeview, tdd, web-worker, transcript-ui, vuetify]
dependency_graph:
  requires: [client/src/workers/asr.worker.ts]
  provides: [client/src/views/HomeView.vue, client/src/views/HomeView.test.ts]
  affects: [client/src/test-setup.ts]
tech_stack:
  added: []
  patterns:
    - "Two-path toggleRecording: first click lazy-inits Worker + waits for ready, subsequent clicks start immediately"
    - "blobToFloat32Array: decodeAudioData with OfflineAudioContext resampling to 16kHz mono"
    - "handleWorkerMessage dispatch table on status field"
    - "ondataavailable set before recorder.start() to capture all audio chunks"
    - "v-show for transcript v-textarea (stays in DOM after first render)"
    - "VTextarea stub in test-setup.ts to forward readonly as DOM attribute"
    - "Regular function (not arrow fn) for vi.fn Worker constructor mock (Vitest 4 compatibility)"
key_files:
  created: []
  modified:
    - client/src/views/HomeView.vue
    - client/src/views/HomeView.test.ts
    - client/src/test-setup.ts
decisions:
  - "Regular function used in vi.fn Worker mock (not arrow fn) to support `new Worker()` constructor call in Vitest 4 — arrow functions cannot be constructors via Reflect.construct"
  - "AUDIO-01/AUDIO-02 tests updated to reflect two-path flow: first click creates Worker, getUserMedia only after worker posts { status: ready }"
  - "blobToFloat32Array creates its own AudioContext for decoding so the stream AudioContext can be closed independently (T-02-07)"
  - "workerReady non-reactive boolean used as guard so subsequent clicks start recording directly without re-initializing (D-06)"
metrics:
  duration: "3m 47s"
  completed: "2026-05-13T12:39:00Z"
  tasks_completed: 2
  files_created: 0
  files_modified: 3
---

# Phase 02 Plan 02: ASR Integration in HomeView Summary

**One-liner:** Full end-to-end ASR integration in HomeView.vue with two-path record flow, audio resampling to 16kHz mono, and transcript display in a read-only v-textarea; 29 tests all green.

## What Was Built

Wired the ASR worker (built in Plan 01) into `HomeView.vue` to complete the vertical slice: speak -> record -> transcribe -> display. Added five reactive refs (`isTranscribing`, `isLoadingModel`, `transcript`, `isTranscriptVisible`, `asrError`) and three non-reactive vars (`asrWorker`, `workerReady`, `audioChunks`).

`toggleRecording` implements a two-path flow per D-05/D-06: the first click lazily creates the Web Worker and posts `{ type: 'load' }` (setting `isLoadingModel = true`); when the worker responds `{ status: 'ready' }`, recording starts automatically without a second user click. Subsequent clicks go directly to `startRecording()` using the cached worker.

`blobToFloat32Array` converts the recorded Blob to a 16kHz mono `Float32Array` using `AudioContext.decodeAudioData` + `OfflineAudioContext` resampling. The decoded audio is transferred (not copied) to the worker via `postMessage(..., [float32Array.buffer])`.

The template was extended with "Loading model..." and "Transcribing..." status paragraphs (matching the existing "Listening..." pattern), a `v-textarea` with `v-show="isTranscriptVisible"` for the transcript (hidden until first transcription, then stays visible per D-04), and a `v-alert` for ASR errors. The record button's `:disabled` binding was extended to include `isTranscribing` and `isLoadingModel`.

A `VTextarea` stub was added to `test-setup.ts` to forward the `readonly` prop as a DOM attribute, enabling test assertions. The AUDIO-01/AUDIO-02 existing tests were updated to account for the new two-path flow.

## Task Commits

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 (RED) | Add failing tests for ASR-01, UI-01, D-08, D-09 | 2b2f77c | client/src/views/HomeView.test.ts |
| 2 (GREEN) | Implement full ASR integration in HomeView | a970842 | client/src/views/HomeView.vue, client/src/test-setup.ts, client/src/views/HomeView.test.ts |

## TDD Gate Compliance

- RED gate: Commit `2b2f77c` — `test(02-02): add failing tests for ASR-01, UI-01, D-08, D-09 in HomeView` (10 tests failed, 9 existing passed)
- GREEN gate: Commit `a970842` — `feat(02-02): implement full ASR integration in HomeView with worker lifecycle and transcript UI` (all 29 tests pass)
- REFACTOR gate: Not needed — implementation was clean on first pass

## Verification

All plan verification criteria passed:

1. Full test suite: 29/29 tests pass (3 test files)
2. `isTranscribing` reactive ref present in HomeView.vue
3. `v-textarea` with `v-show="isTranscriptVisible"` in template
4. `asr.worker` imported via `new Worker(new URL(...))` pattern
5. `blobToFloat32Array` function present and resamples to 16kHz
6. `Loading model...` paragraph with `v-if="isLoadingModel"` present
7. `vue-tsc --noEmit` exits 0 (no type errors)

## Deviations from Plan

### Auto-fixed: Existing AUDIO-01/AUDIO-02 tests broken by new toggleRecording flow

**Rule 1 - Bug** (existing tests broken by implementation change)
- **Found during:** Task 2 GREEN phase
- **Issue:** The new two-path `toggleRecording` means first button click no longer immediately calls `getUserMedia` — it creates a Worker and waits for `{ status: 'ready' }`. This broke 3 existing AUDIO-01/AUDIO-02 tests that clicked the button and expected `getUserMedia` to be called immediately.
- **Fix:** Updated AUDIO-01 tests to mock Worker and simulate `{ status: 'ready' }` event before asserting `getUserMedia` was called. Updated AUDIO-02 "sets micDenied" test similarly.
- **Files modified:** `client/src/views/HomeView.test.ts`
- **Commit:** a970842

### Auto-fixed: Arrow function vi.fn() cannot be constructor in Vitest 4

**Rule 3 - Blocking issue** (arrow function mocks fail with `new Worker(...)`)
- **Found during:** Task 2 GREEN phase, first test run
- **Issue:** The plan template used `vi.fn(() => fakeWorker)` for the Worker constructor mock. Vitest 4 uses `Reflect.construct` to call mocked constructors, which throws `TypeError: () => fakeWorker is not a constructor` for arrow functions.
- **Fix:** Changed all Worker mocks to use `vi.fn(function () { return fakeWorker })` — regular function expression matching the existing `window.MediaRecorder = vi.fn(function () { ... })` pattern already in the test file.
- **Files modified:** `client/src/views/HomeView.test.ts`
- **Commit:** a970842

## Known Stubs

None — the implementation is fully wired. The `blobToFloat32Array` function and worker communication are real code (mocked only in tests). The transcript textarea displays real worker output.

## Threat Flags

No new threat surface beyond what the plan's threat model covers. The implementation satisfies all four mitigations from the plan's STRIDE register:
- T-02-04: `audioChunks` reset on each new recording (`audioChunks = []` at start of `startRecording`); `Float32Array.buffer` transferred (neutered) to worker
- T-02-05: Worker is same-origin; message data typed via `WorkerOutMessage` union
- T-02-06: No recording limit (accepted for demo)
- T-02-07: `blobToFloat32Array` wraps `decodeAudioData` in try/finally to close AudioContext and posts error to UI if it throws

## Self-Check

Checking files exist and commits are in history.
