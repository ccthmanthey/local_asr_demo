---
plan: 03-01
phase: 03-ux-polish
status: complete
completed: 2026-05-13
requirements_covered:
  - ASR-03
  - UI-03
tests_added: 5
tests_total: 35
---

## Summary

Progress bar with percentage feedback and a permanent privacy chip added to the voice recorder UI. Both features are always available from app load — the chip is unconditional; the progress bar appears during model download.

## What Was Built

**WorkerOutMessage type extended** (`client/src/workers/asr.worker.ts`):
- Added `progress_total`, `download`, `initiate` (with `name` field), `done` (with `name` field) union members matching all `@huggingface/transformers` library event shapes
- `self.postMessage(x)` passthrough unchanged — type extension only

**HomeView.vue changes**:
- `downloadProgress ref<number>(0)` — updated by `progress_total` worker events
- `ToastItem` interface + `toastQueue ref<ToastItem[]>([])` — scaffolded for plan 03-02 toast wiring
- `handleWorkerMessage` now distinguishes worker's `{ status: 'ready', device }` from library's `ready` events via `'device' in data` guard
- New `progress_total` handler sets `downloadProgress.value = Math.round(data.progress ?? 0)`
- Library events (`initiate`, `download`, `done`, library `ready`) return early with no action
- `toggleRecording` first-click path resets `downloadProgress.value = 0` before `new Worker(...)`
- Template: `<p v-if="isLoadingModel">` replaced with progress bar div containing percentage label and `<v-progress-linear>` bound to `downloadProgress`
- Template: `<v-chip>` privacy indicator added as last child of `v-card-text` — always rendered, no `v-if`
- Template: `<v-snackbar-queue>` added as sibling of `<v-main>` — wired to `toastQueue`, ready for plan 03-02

**test-setup.ts stubs added**:
- `VProgressLinear` — renders `div.v-progress-linear` with `:data-value="modelValue"`
- `VSnackbarQueue` — renders `div.v-snackbar-queue`; stubbed now so HomeView mounts cleanly
- `VChip` — renders `div.v-chip` wrapping slot

**HomeView.test.ts**:
- `describe('ASR-03: model download progress')` — 3 tests: progress bar visible when loading, `downloadProgress` updates on `progress_total`, `downloadProgress` resets on new worker
- `describe('UI-03: privacy indicator')` — 2 tests: v-chip exists in idle state, HTML contains "Private"
- Updated AUDIO-01, AUDIO-02, ASR-01 test fixtures to send `{ status: 'ready', device: 'wasm' }` (matching real worker output after `'device' in data` guard was added)

## Test Results

```
Tests  35 passed (35)
  - 5 new tests: ASR-03 (3), UI-03 (2) — all green
  - 30 prior tests: all green (AUDIO-01, AUDIO-02, ASR-01, UI-01, D-08/D-09, ASR-02)
```

## Self-Check: PASSED

- [x] All tasks executed
- [x] Each task committed individually
- [x] SUMMARY.md created
- [x] TypeScript type-check clean (`vue-tsc --noEmit` exits 0)
- [x] WorkerOutMessage covers all library event shapes
- [x] `downloadProgress` resets on new worker creation
- [x] `'device' in data` guard distinguishes worker vs library ready
- [x] v-chip always rendered (no v-if)
- [x] v-snackbar-queue placed outside v-main (not inside v-card)

## Key Files

```yaml
key-files:
  modified:
    - client/src/views/HomeView.vue
    - client/src/views/HomeView.test.ts
    - client/src/workers/asr.worker.ts
    - client/src/test-setup.ts
```

## Decisions Made

- `progress_total` only event used for the progress bar — individual `progress` events ignored (D-02: overall percentage only)
- `Math.round()` applied to progress value — prevents fractional percentages and handles `undefined` via `?? 0`
- Test fixtures updated to include `device: 'wasm'` in ready messages — matches real worker output, required by new guard
