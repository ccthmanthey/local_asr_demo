---
phase: 03-ux-polish
reviewed: 2026-05-13T19:45:00Z
depth: standard
files_reviewed: 2
files_reviewed_list:
  - client/src/views/HomeView.vue
  - client/src/views/HomeView.test.ts
findings:
  critical: 0
  warning: 0
  info: 1
  total: 1
status: fixes_applied
fixes_applied:
  - CR-01
  - WR-01
  - WR-02
  - WR-03
fixes_applied_at: 2026-05-13T19:40:00Z
---

# Phase 3: Code Review Report

**Reviewed:** 2026-05-13T19:45:00Z
**Depth:** standard
**Files Reviewed:** 2
**Status:** issues_found

## Summary

Reviewed `HomeView.vue` (UX polish additions: progress bar, toasts, privacy chip, dynamic error text) and the corresponding test file. The progress bar feature has a critical data-flow bug: the worker never emits `progress_total` messages, so `downloadProgress` will always remain 0 and the progress bar will never fill. Three additional warnings cover missing worker error handling, residual debug logging, and a no-op test.

## Critical Issues

### CR-01: Download progress bar never updates -- `progress_total` event is never emitted

**File:** `client/src/views/HomeView.vue:173-175`
**Issue:** The `handleWorkerMessage` handler listens for `data.status === 'progress_total'` to update `downloadProgress`, but the worker (`asr.worker.ts`) never posts a message with that status. The worker's progress callback (line 71 of `asr.worker.ts`) simply forwards the raw library events via `self.postMessage(x)`, which emit `initiate`, `progress`, and `done` -- never `progress_total`. The `WorkerOutMessage` type definition includes `progress_total` but it is dead code; no `postMessage` call produces it.

As a result, `downloadProgress` stays at 0 for the entire model download. The progress bar renders but never advances, and the text always shows "Loading model..." without a percentage (because the condition `downloadProgress > 0` on template line 13 is never true).

**Fix:** Either aggregate individual `progress` events in the worker and emit `progress_total`, or handle the raw `progress` events directly in `handleWorkerMessage`. The simplest fix is to handle `status === 'progress'` in the UI:

```typescript
// In handleWorkerMessage:
if (data.status === 'progress') {
  downloadProgress.value = Math.round(data.progress ?? 0)
  return
}
```

Alternatively, add aggregation logic in the worker to compute total progress across multiple file downloads and emit `progress_total`. If choosing that route, add an actual `self.postMessage({ status: 'progress_total', ... })` call in the worker's progress callback.

## Warnings

### WR-01: No `onerror` handler on Web Worker -- unrecoverable loading state

**File:** `client/src/views/HomeView.vue:299-300`
**Issue:** When the worker is created, only `onmessage` is set -- there is no `onerror` handler. If the worker script fails to load (network error, syntax error, bundler misconfiguration), the `onerror` event fires but is unhandled. The UI stays stuck with `isLoadingModel = true` and `isTranscribing = false`, the button remains disabled, and the user has no feedback or recovery path.

**Fix:**
```typescript
asrWorker.onerror = (event: ErrorEvent) => {
  isLoadingModel.value = false
  asrError.value = `Worker failed to load: ${event.message}`
  asrWorker = null
  pushToast('Worker initialization failed', 'error', -1)
}
```

### WR-02: `console.error` calls in production code

**File:** `client/src/views/HomeView.vue:245,269`
**Issue:** Two `console.error` calls remain in `startRecording` (line 245: "startRecording failed") and `stopRecording`'s `onstop` callback (line 269: "blobToFloat32Array failed"). These leak internal error details to the browser console in production. The CLAUDE.md project guidelines use strict TypeScript and the project is a customer-facing demonstrator.

**Fix:** Remove or replace with proper error handling that surfaces the issue to the user via `asrError` and/or `pushToast`. The `blobToFloat32Array` failure on line 269-270 already sets `asrError`, so the `console.error` is redundant. For line 245, the non-permission error path silently swallows the error after logging -- it should set `asrError` or show a toast:

```typescript
} else {
  asrError.value = 'Failed to start recording. Please try again.'
  pushToast('Recording failed to start', 'error', -1)
}
```

### WR-03: Test 3 is a tautological no-op -- sets state then asserts same state

**File:** `client/src/views/HomeView.test.ts:224-232`
**Issue:** "Test 3: isTranscribing is set to true when worker is processing audio" manually sets `isTranscribing = true` on the component VM and then asserts it equals `true`. This tests Vue's reactivity system, not the application logic. It does not verify that worker message handling or audio submission actually sets `isTranscribing`. The test name implies it verifies worker-driven state transitions, but it bypasses them entirely.

**Fix:** Rewrite the test to simulate the actual flow: trigger recording, simulate worker ready, stop recording with audio data, and verify `isTranscribing` transitions to `true` when `postMessage({ type: 'run' })` is called. Or at minimum, invoke `stopRecording` with a mocked recorder and verify the state change occurs through the `onstop` callback path.

## Info

### IN-01: `asrError` inline alert has no user-dismissible mechanism

**File:** `client/src/views/HomeView.vue:45-53`
**Issue:** The `v-alert` for `asrError` has no `closable` prop, so the user cannot dismiss it. It only clears when a new successful transcription completes (line 185). If the user encounters an error and doesn't record again, the error alert persists permanently alongside the error toast (which also persists with `timeout: -1`). The user sees the same error twice with no way to clear either.

**Fix:** Add `closable` and a dismiss handler to the alert:
```html
<v-alert
  v-if="asrError"
  type="error"
  variant="outlined"
  prominent
  closable
  class="mt-4"
  @click:close="asrError = ''"
>
```

---

_Reviewed: 2026-05-13T19:45:00Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
