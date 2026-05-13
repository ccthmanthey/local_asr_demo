---
phase: 04-architecture-cleanup
reviewed: 2026-05-13T12:00:00Z
depth: standard
files_reviewed: 12
files_reviewed_list:
  - client/src/asr/types.ts
  - client/src/asr/browser-backend.ts
  - client/src/asr/create-backend.ts
  - client/src/asr/browser-backend.test.ts
  - client/src/asr/create-backend.test.ts
  - client/.env.example
  - client/env.d.ts
  - client/src/asr/useAsr.ts
  - client/src/asr/useAsr.test.ts
  - BACKENDS.md
  - client/src/views/HomeView.vue
  - client/src/views/HomeView.test.ts
findings:
  critical: 3
  warning: 5
  info: 2
  total: 10
status: issues_found
---

# Phase 04: Code Review Report

**Reviewed:** 2026-05-13T12:00:00Z
**Depth:** standard
**Files Reviewed:** 12
**Status:** issues_found

## Summary

The architecture cleanup extracts ASR logic from the monolithic HomeView into a well-defined `AsrBackend` interface, a `BrowserAsrBackend` implementation, a factory function, and a `useAsr` composable. The interface design and factory pattern are clean. However, the review found three critical bugs -- a race condition causing premature AudioContext closure that will corrupt transcription, a resource leak where the backend is never disposed, and concurrent transcription requests corrupting results -- along with several warnings around missing error handling and a hardcoded language setting.

## Critical Issues

### CR-01: Race condition in stopRecording -- AudioContext closed before onstop fires

**File:** `client/src/views/HomeView.vue:169-201`
**Issue:** In `stopRecording()`, the code calls `recorder.stop()` on line 190, then immediately closes the `AudioContext` (line 193), nulls `mediaRecorder` (line 196), and sets `isRecording = false` (line 199). However, `recorder.onstop` (lines 176-187) fires asynchronously after `stop()` completes -- it is a callback, not synchronous. Inside `onstop`, it creates a `Blob` from `audioChunks` and calls `asr.transcribe(blob)`. The `BrowserAsrBackend.transcribe()` method calls `blobToFloat32Array()` which creates a **new** `AudioContext` to decode audio. While this new AudioContext is independent, the real problem is that `recorder.stop()` triggers a final `ondataavailable` event before `onstop` fires. By nulling `mediaRecorder` and clearing state synchronously after `recorder.stop()`, the code races: if the final `ondataavailable` chunk has not yet been pushed to `audioChunks` when `onstop` fires, the Blob will be incomplete or empty, producing silent/corrupt transcription.

Additionally, the `recorder.onstop` callback is set on line 176 **after** `stopRecording()` is called, but **before** `recorder.stop()` on line 190. While the ordering within `stopRecording()` is correct (onstop before stop), if `stopRecording()` is called while the recorder is in a "paused" state or if the browser fires onstop synchronously (which some implementations do), the audioChunks may be captured before the final ondataavailable fires.

**Fix:** Wait for the `onstop` event to complete before cleaning up resources. Wrap the stop logic in a Promise:

```typescript
async function stopRecording() {
  if (!mediaRecorder) return

  const recorder = mediaRecorder
  const mimeType = recorder.mimeType

  // Wait for recorder to fully stop and deliver final chunks
  await new Promise<void>((resolve) => {
    recorder.onstop = () => resolve()
    recorder.stop()
  })

  const blob = new Blob(audioChunks, { type: mimeType })

  // Clean up media resources
  mediaStream?.getTracks().forEach(t => t.stop())
  if (audioContext) {
    await audioContext.close()
  }
  analyserNode.value = null
  mediaRecorder = null
  mediaStream = null
  audioContext = null
  isRecording.value = false

  // Now transcribe with complete audio data
  pushToast('Transcribing...', 'info', 3000)
  try {
    await asr.transcribe(blob)
    isTranscriptVisible.value = true
    toastQueue.value = toastQueue.value.filter((t) => t.text !== 'Transcribing...')
    pushToast('Transcription complete', 'success', 3000)
  } catch {
    toastQueue.value = toastQueue.value.filter((t) => t.text !== 'Transcribing...')
    pushToast('Transcription failed', 'error', -1)
  }
  pushToast('Recording stopped', 'info', 3000)
}
```

### CR-02: Backend is never disposed -- Web Worker leaks on every page navigation

**File:** `client/src/asr/useAsr.ts:1-75` and `client/src/views/HomeView.vue:86-231`
**Issue:** The `useAsr` composable creates a `backend` via `createBackend()` in `init()`, but never calls `backend.dispose()`. The composable does not expose a `dispose` method, and `HomeView.vue` has no `onUnmounted` or `onBeforeUnmount` hook. When the user navigates away from the page (in a router-based SPA), the Web Worker stays alive in the background, consuming memory and potentially holding GPU/WASM resources. Each return to the page creates a new worker without terminating the old one.

Furthermore, calling `init()` multiple times on the same composable instance creates a new backend each time (line 28: `backend = createBackend()`), orphaning the previous backend without terminating its worker.

**Fix:** Add a `dispose` function to the composable and call it on unmount:

In `useAsr.ts`:
```typescript
function dispose(): void {
  backend?.dispose()
  backend = null
  isReady.value = false
}

// return { ..., dispose }
```

In `HomeView.vue`:
```typescript
import { onBeforeUnmount } from 'vue'

onBeforeUnmount(() => {
  asr.dispose()
  // Also clean up media resources
  mediaStream?.getTracks().forEach(t => t.stop())
  if (audioContext) void audioContext.close()
})
```

In `useAsr.init()`, dispose the previous backend before creating a new one:
```typescript
async function init(): Promise<void> {
  backend?.dispose()  // clean up any previous backend
  backend = createBackend()
  // ...
}
```

### CR-03: Concurrent transcribe calls produce interleaved/corrupted results

**File:** `client/src/asr/browser-backend.ts:75-96`
**Issue:** `BrowserAsrBackend.transcribe()` registers a message listener on the worker for each call. If two calls to `transcribe()` overlap (e.g., user rapidly stops and starts recordings), both listeners are active simultaneously. When the worker posts `{ status: 'complete' }`, **both** listeners receive the event -- the first one resolves correctly, but the second listener also resolves with the same text (from the first transcription), or the second transcription's result resolves the first promise depending on timing. There is no correlation ID or sequencing to match requests to responses.

While `HomeView` guards against this with `isTranscribing`, the guard is on the composable level, not the backend level. The backend's `transcribe()` method is the contract boundary and should be safe to call concurrently or at minimum reject concurrent calls.

**Fix:** Add a guard in `BrowserAsrBackend.transcribe()`:

```typescript
private transcribing = false

async transcribe(audio: Blob): Promise<string> {
  if (!this.worker) {
    throw new Error('Backend not initialized. Call init() first.')
  }
  if (this.transcribing) {
    throw new Error('Transcription already in progress.')
  }
  this.transcribing = true
  try {
    const float32 = await this.blobToFloat32Array(audio)
    return await new Promise<string>((resolve, reject) => {
      // ... existing handler logic
    })
  } finally {
    this.transcribing = false
  }
}
```

## Warnings

### WR-01: Hardcoded German language in worker -- no language selection exposed

**File:** `client/src/workers/asr.worker.ts:111`
**Issue:** The transcription call hardcodes `language: 'de'` (German). The project requirement states "German and English" support. There is no way for the UI or backend to specify the target language. Users speaking English will get incorrect or degraded transcription because Whisper is forced to decode as German.

**Fix:** Accept a `language` parameter in the worker message and pass it through:

```typescript
// In the worker:
| { type: 'run'; audio: Float32Array; language?: string }

const result = await transcriber(audio, {
  task: 'transcribe',
  language: event.data.language ?? 'de',
  is_multilingual: true,
})
```

And propagate through the `AsrBackend.transcribe()` signature or add a `setLanguage()` method to the interface.

### WR-02: init() Promise never rejects on worker creation failure or timeout

**File:** `client/src/asr/browser-backend.ts:24-68`
**Issue:** If the Web Worker fails to load (e.g., the worker file does not exist, network error loading the module), the `onerror` handler on line 64 calls `reject()`. However, the `onerror` handler is set **after** `postMessage` (line 67). If worker creation itself throws synchronously (e.g., invalid URL), the error propagates out of `init()` as an unhandled exception rather than a rejected Promise.

More critically, there is **no timeout**. If the worker loads but the model download stalls (e.g., browser offline with no cached model), the init Promise hangs forever. The UI shows "Loading model..." indefinitely with no way to cancel or retry.

**Fix:** Add a timeout and wrap the Worker constructor in try/catch:

```typescript
init(onProgress: (percent: number) => void): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    try {
      this.worker = new Worker(/* ... */)
    } catch (err) {
      reject(err)
      return
    }

    const timeout = setTimeout(() => {
      this.worker?.removeEventListener('message', handler)
      reject(new Error('Model loading timed out after 120s'))
    }, 120_000)

    const handler = (event: MessageEvent) => {
      // ... on ready:
      clearTimeout(timeout)
      resolve()
      // ... on error:
      clearTimeout(timeout)
      reject(...)
    }
    // ...
  })
}
```

### WR-03: transcribe() uses non-null assertion on potentially-null worker

**File:** `client/src/asr/browser-backend.ts:94-95`
**Issue:** Lines 94-95 use `this.worker!.addEventListener` and `this.worker!.postMessage` with non-null assertions. Although there is a null check on line 76, `dispose()` could be called from another part of the code between the `await this.blobToFloat32Array(audio)` call on line 80 and the Promise construction on line 82. After `dispose()`, `this.worker` is null, and the non-null assertion would throw a runtime TypeError.

**Fix:** Re-check after the await:

```typescript
async transcribe(audio: Blob): Promise<string> {
  if (!this.worker) {
    throw new Error('Backend not initialized. Call init() first.')
  }

  const float32 = await this.blobToFloat32Array(audio)

  if (!this.worker) {
    throw new Error('Backend was disposed during audio conversion.')
  }

  return new Promise<string>((resolve, reject) => {
    const handler = (event: MessageEvent) => { /* ... */ }
    this.worker!.addEventListener('message', handler)
    this.worker!.postMessage({ type: 'run', audio: float32 }, [float32.buffer])
  })
}
```

### WR-04: useAsr composable error ref stores stringified Error objects

**File:** `client/src/asr/useAsr.ts:38`
**Issue:** `error.value = String(err)` converts Error objects to strings, resulting in messages like `"Error: model download failed"` (with the "Error: " prefix). The UI displays this directly in a `v-alert`. This is cosmetically poor but also makes error comparison brittle -- the test on line 63 of `useAsr.test.ts` uses `toContain` rather than exact matching, which masks this.

**Fix:** Extract the message properly:

```typescript
error.value = err instanceof Error ? err.message : String(err)
```

### WR-05: stopRecording onstop callback swallows transcription errors silently in some paths

**File:** `client/src/views/HomeView.vue:176-187`
**Issue:** The `onstop` callback catches transcription errors and pushes a toast, but `asr.transcribe()` in `useAsr` also catches errors internally and sets `error.value`. The result is that when transcription fails: (1) `useAsr.transcribe` catches the error and sets `error.value`, (2) the error does NOT re-throw from `useAsr.transcribe` (it's caught internally), (3) so the `catch` block in `onstop` (line 184) never executes, (4) the "Transcribing..." toast is never removed.

Specifically, `useAsr.transcribe()` (lines 48-62) catches the error and returns normally (no re-throw). This means the `try` block in the `onstop` handler always succeeds, the "Transcription complete" toast is shown even on failure, and the error is only visible in the `v-alert`.

**Fix:** Either have `useAsr.transcribe()` re-throw after setting the error ref, or check `asr.error.value` after the call:

```typescript
// In useAsr.ts transcribe():
} catch (err: unknown) {
  error.value = err instanceof Error ? err.message : String(err)
  throw err  // re-throw so callers can react
}
```

## Info

### IN-01: Test file uses `isTranscribing` on wrapper.vm which is not a direct property

**File:** `client/src/views/HomeView.test.ts:231`
**Issue:** Line 231 checks `(wrapper.vm as Record<string, unknown>).isTranscribing` which does not exist as a component property -- the `isTranscribing` state lives inside the `useAsr()` composable return value, not on the component instance. This test assertion may silently pass because accessing an undefined property is falsy, not because the value is actually false.

**Fix:** Check the mock directly: `expect(mockAsr.isTranscribing.value).toBe(false)` instead of accessing `wrapper.vm.isTranscribing`.

### IN-02: Test mock for useAsr.init() does not match composable signature

**File:** `client/src/views/HomeView.test.ts:328`
**Issue:** The mock implementation `mockAsr.init.mockImplementation(async (onProgress?: (pct: number) => void) => { ... })` accepts `onProgress` as a parameter, but `useAsr().init()` takes no parameters -- it passes its own internal callback to `backend.init()`. The `void onProgress` on line 331 is dead code. This is not a bug in production code but indicates the test author may have misunderstood the composable's API, reducing test reliability.

**Fix:** Remove the unused parameter from the mock: `mockAsr.init.mockImplementation(async () => { ... })`.

---

_Reviewed: 2026-05-13T12:00:00Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
