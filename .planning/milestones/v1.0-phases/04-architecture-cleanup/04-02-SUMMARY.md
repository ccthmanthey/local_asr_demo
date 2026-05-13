---
phase: 04-architecture-cleanup
plan: 02
subsystem: asr
tags: [typescript, vitest, vue-composable, vuetify, whisper]

requires:
  - 04-01 (AsrBackend interface, BrowserAsrBackend, createBackend factory)
provides:
  - useAsr() Vue composable with reactive refs wrapping AsrBackend
  - HomeView refactored to use useAsr() exclusively (no direct worker references)
  - HomeView.test.ts updated with composable mock boundary
  - BACKENDS.md swap documentation at project root
affects:
  - future server backend implementation (BACKENDS.md swap procedure)

tech-stack:
  added: []
  patterns:
    - "useAsr() composable: Vue 3 composable pattern with readonly() ref wrappers (D-05, D-07)"
    - "vi.mock('../asr/useAsr') boundary: mock composable module in HomeView tests instead of window.Worker"
    - "makeMockAsr() factory: returns writable refs for test control of composable state"
    - "transcribe() finally block: always clears isTranscribing even on error"

key-files:
  created:
    - client/src/asr/useAsr.ts
    - client/src/asr/useAsr.test.ts
    - BACKENDS.md
  modified:
    - client/src/views/HomeView.vue
    - client/src/views/HomeView.test.ts

key-decisions:
  - "isLoadingModel remains a local ref in HomeView (not in composable) — HomeView manages its own loading UI state and sets it true/false around asr.init()"
  - "isTranscriptVisible remains a local ref in HomeView — HomeView sets it true after transcribe() resolves"
  - "vi.mock('../asr/useAsr') in HomeView tests returns plain writable refs, not readonly() — enables direct test control via mockAsr.isTranscribing.value = true"
  - "transcribe() in useAsr catches errors and sets error.value but does NOT re-throw — HomeView's catch block in stopRecording handles UI feedback"

requirements-completed: [ASR-04]

duration: 11min
completed: 2026-05-13
---

# Phase 04 Plan 02: useAsr Composable and HomeView Refactoring Summary

**useAsr() composable with reactive readonly refs wrapping AsrBackend, HomeView refactored to eliminate direct worker management, 63 tests passing, and BACKENDS.md documenting the swap procedure**

## Performance

- **Duration:** 11 min
- **Started:** 2026-05-13T18:31:59Z
- **Completed:** 2026-05-13T18:43:00Z
- **Tasks:** 3 (Task 4 is a checkpoint — paused for human verification)
- **Files modified:** 5

## Accomplishments

- Created `useAsr()` composable (D-05, D-07): wraps `AsrBackend` with 6 reactive readonly refs (`isReady`, `isTranscribing`, `transcript`, `progress`, `error`, `backendInfo`) and 2 async methods (`init`, `transcribe`)
- Refactored `HomeView.vue`: removed `asrWorker`, `workerReady`, `blobToFloat32Array`, `handleWorkerMessage` and all direct Worker references; replaced with `const asr = useAsr()`
- Updated `HomeView.test.ts`: mock boundary shifted from `window.Worker` to `vi.mock('../asr/useAsr')`; all 41 original test behaviors preserved with same observable outcomes
- Added 9 new `useAsr.test.ts` tests covering init, progress callback, error handling, transcribe, backendInfo, and readonly refs
- Created `BACKENDS.md` (123 lines) documenting the interface contract, BrowserAsrBackend lifecycle, 6-step swap procedure, ServerAsrBackend skeleton, and env var reference
- Total test suite: 63 tests across 6 files, all passing; `vue-tsc --noEmit` exits 0

## Task Commits

1. **Task 1: Create useAsr composable with reactive state and unit tests** - `e835b35` (feat)
2. **Task 2: Refactor HomeView to use useAsr composable and update all tests** - `fd68de6` (feat)
3. **Task 3: Create BACKENDS.md swap documentation** - `b9ff273` (docs)

## Files Created/Modified

- `client/src/asr/useAsr.ts` - Vue composable returning readonly refs and async init/transcribe methods
- `client/src/asr/useAsr.test.ts` - 9 unit tests covering all composable behaviors
- `client/src/views/HomeView.vue` - Refactored; imports useAsr(); no direct worker code remains
- `client/src/views/HomeView.test.ts` - Mock boundary updated to vi.mock('../asr/useAsr')
- `BACKENDS.md` - AsrBackend interface, BrowserAsrBackend description, swap procedure, ServerAsrBackend skeleton, env var docs

## Decisions Made

- `isLoadingModel` stays as a local ref in HomeView (not in the composable). HomeView controls when "loading" UI is shown — it sets `isLoadingModel = true` before `asr.init()` and `false` after. This keeps the composable API minimal per D-05 and avoids coupling loading state to backend lifecycle.
- `isTranscriptVisible` stays as a local ref in HomeView. HomeView sets it to `true` after `asr.transcribe()` resolves successfully.
- The mock in HomeView tests returns plain writable `ref()` values (not `readonly()`) so tests can directly set `mockAsr.isTranscribing.value = true` to simulate composable state without triggering the real backend logic.
- `transcribe()` in `useAsr.ts` does not re-throw caught errors — it sets `error.value` and returns. HomeView's `stopRecording.onstop` handles `asr.transcribe()` in a try/catch to show appropriate toast messages.

## Deviations from Plan

None — plan executed exactly as written. Test count in plan said "41 existing behaviors" — final count is 41 HomeView tests plus 9 new useAsr tests = 50 total in those two files (63 total across all 6 test files). All original test observable outcomes are preserved.

## Known Stubs

None. All composable refs are wired to real backend calls. HomeView template bindings are connected to live reactive refs.

## Threat Flags

No new security surface introduced. The composable passes `Blob` objects to the backend (T-04-05 boundary maintained). HomeView template binds to readonly refs preventing direct mutation (T-04-07 mitigation active). BACKENDS.md is documentation only (T-04-06 accepted).

## Self-Check: PASSED

| Check | Result |
|-------|--------|
| client/src/asr/useAsr.ts exists | FOUND |
| client/src/asr/useAsr.test.ts exists | FOUND |
| client/src/views/HomeView.vue exists | FOUND |
| client/src/views/HomeView.test.ts exists | FOUND |
| BACKENDS.md exists | FOUND |
| Commit e835b35 (Task 1) exists | FOUND |
| Commit fd68de6 (Task 2) exists | FOUND |
| Commit b9ff273 (Task 3) exists | FOUND |
| 63 tests passing | PASSED |
| vue-tsc --noEmit exits 0 | PASSED |
