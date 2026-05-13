---
phase: 04-architecture-cleanup
fixed_at: 2026-05-13T21:03:00Z
review_path: .planning/phases/04-architecture-cleanup/04-REVIEW.md
iteration: 1
findings_in_scope: 8
fixed: 8
skipped: 0
status: all_fixed
---

# Phase 04: Code Review Fix Report

**Fixed at:** 2026-05-13T21:03:00Z
**Source review:** .planning/phases/04-architecture-cleanup/04-REVIEW.md
**Iteration:** 1

**Summary:**
- Findings in scope: 8 (3 Critical, 5 Warning)
- Fixed: 8
- Skipped: 0

## Fixed Issues

### CR-01: Race condition in stopRecording -- AudioContext closed before onstop fires

**Files modified:** `client/src/views/HomeView.vue`, `client/src/views/HomeView.test.ts`
**Commit:** cec7a90
**Applied fix:** Restructured `stopRecording()` to await a Promise that resolves when `recorder.onstop` fires, then perform cleanup and transcription sequentially. This ensures the final `ondataavailable` chunk is captured before the Blob is created. Updated MediaRecorder mocks in tests to call `onstop` synchronously from `stop()` to match browser behavior.

### CR-02: Backend is never disposed -- Web Worker leaks on every page navigation

**Files modified:** `client/src/asr/useAsr.ts`, `client/src/asr/useAsr.test.ts`, `client/src/views/HomeView.vue`, `client/src/views/HomeView.test.ts`
**Commit:** a11e68d
**Applied fix:** Added `dispose()` function to `useAsr` composable that calls `backend.dispose()` and resets `isReady`. Added `onBeforeUnmount` lifecycle hook in `HomeView.vue` to call `asr.dispose()` and clean up media resources. Also added `backend?.dispose()` at the start of `init()` to prevent orphaned workers when `init()` is called multiple times. Added two new tests to verify dispose behavior.

### CR-03: Concurrent transcribe calls corrupt results

**Files modified:** `client/src/asr/browser-backend.ts`, `client/src/asr/browser-backend.test.ts`
**Commit:** 0238090
**Applied fix:** Added a `transcribing` flag to `BrowserAsrBackend` that rejects overlapping `transcribe()` calls with a clear error. Wrapped the transcription logic in a `try/finally` to reset the flag. Also added a null-check for `this.worker` after the async `blobToFloat32Array` call (addresses WR-03). Added two tests: one for concurrent call rejection and one for disposal during audio conversion.

### WR-01: Hardcoded German language in worker

**Files modified:** `client/src/workers/asr.worker.ts`, `client/src/workers/asr.worker.test.ts`, `client/src/asr/browser-backend.ts`, `client/src/asr/browser-backend.test.ts`
**Commit:** 988ef0a
**Applied fix:** Added optional `language` field to the worker's `WorkerInMessage` type, defaulting to `'de'` when not provided. Added a `language` property to `BrowserAsrBackend` that is included in the `postMessage` payload to the worker. Added a test verifying custom language is passed through.

### WR-02: init() has no timeout

**Files modified:** `client/src/asr/browser-backend.ts`, `client/src/asr/browser-backend.test.ts`
**Commit:** 7f07360
**Applied fix:** Wrapped the `Worker` constructor in try/catch to reject synchronous failures cleanly. Added a 120-second timeout that rejects the init Promise with `'Model loading timed out after 120s'`. The timeout is cleared on successful ready, error, or onerror events. Added a test using `vi.useFakeTimers()` to verify timeout behavior.

### WR-03: Non-null assertion on potentially-null worker after await

**Files modified:** `client/src/asr/browser-backend.ts`, `client/src/asr/browser-backend.test.ts`
**Commit:** 0238090 (included in CR-03 commit)
**Applied fix:** Added `if (!this.worker) throw new Error('Backend was disposed during audio conversion.')` after the `await this.blobToFloat32Array(audio)` call, before using `this.worker!` with non-null assertions. This was applied as part of the CR-03 fix since both changes affected the same method.

### WR-04: useAsr composable error ref stores stringified Error objects

**Files modified:** `client/src/asr/useAsr.ts`
**Commit:** 4163ca2
**Applied fix:** Changed both `error.value = String(err)` calls (in `init()` and `transcribe()`) to `error.value = err instanceof Error ? err.message : String(err)`. This avoids the `"Error: ..."` prefix in user-facing error messages while handling non-Error thrown values gracefully.

### WR-05: useAsr.transcribe swallows errors silently

**Files modified:** `client/src/asr/useAsr.ts`, `client/src/asr/useAsr.test.ts`
**Commit:** 3f3abbb
**Applied fix:** Added `throw err` after setting `error.value` in the transcribe catch block so callers (e.g., HomeView's stopRecording) can react to failures. Updated the corresponding test to use `rejects.toThrow()` instead of just checking the error ref.

---

_Fixed: 2026-05-13T21:03:00Z_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
