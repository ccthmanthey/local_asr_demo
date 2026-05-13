# Phase 4: Architecture Cleanup - Pattern Map

**Mapped:** 2026-05-13
**Files analyzed:** 10 (5 new, 5 modified)
**Analogs found:** 10 / 10

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `client/src/asr/types.ts` (NEW) | model (type defs) | request-response | `client/src/workers/asr.worker.ts` lines 5-21 | role-match |
| `client/src/asr/browser-backend.ts` (NEW) | service | request-response | `client/src/views/HomeView.vue` lines 97-200 + `client/src/workers/asr.worker.ts` | exact |
| `client/src/asr/create-backend.ts` (NEW) | utility (factory) | transform | `client/src/main.ts` (factory/wiring pattern) | partial |
| `client/src/asr/useAsr.ts` (NEW) | hook (composable) | request-response | `client/src/views/HomeView.vue` lines 86-119 (reactive state block) | role-match |
| `client/src/asr/browser-backend.test.ts` (NEW) | test | request-response | `client/src/workers/asr.worker.test.ts` | exact |
| `client/src/asr/useAsr.test.ts` (NEW) | test | request-response | `client/src/views/HomeView.test.ts` lines 1-63 | role-match |
| `client/src/asr/create-backend.test.ts` (NEW) | test | transform | `client/src/workers/asr.worker.test.ts` lines 1-13 (module mock pattern) | role-match |
| `client/src/views/HomeView.vue` (MODIFY) | component | request-response | Self (current state) | exact |
| `client/src/views/HomeView.test.ts` (MODIFY) | test | request-response | Self (current state) | exact |
| `client/env.d.ts` (MODIFY) | config (type defs) | N/A | Self (current state) | exact |
| `client/.env.example` (NEW) | config | N/A | N/A (trivial file) | N/A |
| `BACKENDS.md` (NEW) | documentation | N/A | N/A | N/A |

## Pattern Assignments

### `client/src/asr/types.ts` (model, request-response)

**Analog:** `client/src/workers/asr.worker.ts` lines 5-21

This file defines the `AsrBackend` interface and `BackendInfo` type. The analog shows the project's existing approach to discriminated union types and type exports.

**Type export pattern** (asr.worker.ts lines 5-21):
```typescript
type Transcriber = (audio: Float32Array, options?: Record<string, unknown>) => Promise<{ text: string }>

// Main -> Worker message types
export type WorkerInMessage =
  | { type: 'load' }
  | { type: 'run'; audio: Float32Array }

// Worker -> Main message types
export type WorkerOutMessage =
  | { status: 'initiate'; name: string; file: string }
  | { status: 'download'; name: string; file: string }
  | { status: 'progress'; name: string; file: string; progress: number; loaded: number; total: number }
  | { status: 'progress_total'; name: string; progress: number; loaded: number; total: number }
  | { status: 'done'; name: string; file: string }
  | { status: 'ready'; device: 'webgpu' | 'wasm' }
  | { status: 'complete'; text: string }
  | { status: 'error'; message: string }
```

**Key conventions to follow:**
- Export types with `export type` or `export interface`
- Use literal union types for constrained string values (e.g., `'browser' | 'server'`, `'webgpu' | 'wasm'`)
- JSDoc comments on interface methods (established in RESEARCH.md pattern)
- `satisfies` keyword for type narrowing (used in asr.worker.ts lines 84, 97, 99, 112, 114)

---

### `client/src/asr/browser-backend.ts` (service, request-response)

**Analog:** `client/src/views/HomeView.vue` lines 97-200 (worker management) + `client/src/workers/asr.worker.ts` (worker internals)

This file wraps the existing worker lifecycle code from HomeView into a class implementing `AsrBackend`. The code being moved is concentrated in three HomeView sections.

**Worker creation pattern** (HomeView.vue lines 297-312):
```typescript
// First click: lazy-init worker and start model loading (D-05)
downloadProgress.value = 0
asrWorker = new Worker(new URL('../workers/asr.worker.ts', import.meta.url), { type: 'module' })
asrWorker.onmessage = handleWorkerMessage
asrWorker.onerror = (event: ErrorEvent) => {
  isLoadingModel.value = false
  asrError.value = `Worker failed to load: ${event.message}`
  asrWorker = null
  pushToast('Worker initialization failed', 'error', -1)
}
asrWorker.postMessage({ type: 'load' })
isLoadingModel.value = true
```

**Worker message dispatch pattern** (HomeView.vue lines 154-200):
```typescript
function handleWorkerMessage(event: MessageEvent): void {
  const data = event.data as {
    status: string
    text?: string
    message?: string
    progress?: number
    device?: string
  }

  // Worker's own ready signal has 'device' field; library's ready events do not
  if (data.status === 'ready' && 'device' in data) {
    workerReady = true
    isLoadingModel.value = false
    // Auto-start recording after model is ready (D-06)
    void startRecording()
    return
  }

  // Aggregate download progress -- single percentage for the progress bar (D-02)
  if (data.status === 'progress_total') {
    downloadProgress.value = Math.round(data.progress ?? 0)
    return
  }

  // Library-level events requiring no action in the UI
  if (['initiate', 'download', 'done'].includes(data.status)) { return }
  if (data.status === 'ready' && !('device' in data)) { return }

  if (data.status === 'complete') {
    transcript.value = data.text ?? ''
    isTranscribing.value = false
    isTranscriptVisible.value = true
    asrError.value = ''
    // Drop any pending "Transcribing..." toast so it doesn't appear after text is visible
    toastQueue.value = toastQueue.value.filter((t) => t.text !== 'Transcribing...')
    pushToast('Transcription complete', 'success', 3000)
    return
  }

  if (data.status === 'error') {
    asrError.value = data.message ?? 'Unknown error'
    isTranscribing.value = false
    toastQueue.value = toastQueue.value.filter((t) => t.text !== 'Transcribing...')
    pushToast(data.message ?? 'An error occurred', 'error', -1)
    return
  }
}
```

**Audio conversion function to move** (HomeView.vue lines 128-150):
```typescript
async function blobToFloat32Array(blob: Blob): Promise<Float32Array> {
  const arrayBuffer = await blob.arrayBuffer()
  const audioCtx = new AudioContext()
  let decoded: AudioBuffer
  try {
    decoded = await audioCtx.decodeAudioData(arrayBuffer)
  } finally {
    await audioCtx.close()
  }
  const sourceSampleRate = decoded.sampleRate
  const targetSampleRate = 16000
  if (sourceSampleRate === targetSampleRate) {
    return decoded.getChannelData(0).slice()
  }
  const targetLength = Math.round(decoded.length * targetSampleRate / sourceSampleRate)
  const offlineCtx = new OfflineAudioContext(1, targetLength, targetSampleRate)
  const source = offlineCtx.createBufferSource()
  source.buffer = decoded
  source.connect(offlineCtx.destination)
  source.start()
  const resampled = await offlineCtx.startRendering()
  return resampled.getChannelData(0).slice()
}
```

**Audio submission to worker** (HomeView.vue lines 260-273):
```typescript
recorder.onstop = async () => {
  const blob = new Blob(audioChunks, { type: mimeType })
  try {
    const float32Array = await blobToFloat32Array(blob)
    if (asrWorker) {
      asrWorker.postMessage({ type: 'run', audio: float32Array }, [float32Array.buffer])
      isTranscribing.value = true
      pushToast('Transcribing...', 'info', 3000)
    }
  } catch (err: unknown) {
    asrError.value = 'Audio conversion failed. Please try again.'
    pushToast('Audio conversion failed', 'error', -1)
  }
}
```

**Key conventions to follow:**
- Worker URL pattern: `new URL('../workers/asr.worker.ts', import.meta.url)` with `{ type: 'module' }` (Vite native worker)
- Error handling: `catch (err: unknown)` then `String(err)` for error messages
- Transferable pattern: `postMessage({ type: 'run', audio }, [audio.buffer])` for zero-copy transfer
- Progress discrimination: `data.status === 'ready' && 'device' in data` to distinguish worker ready from library ready events

---

### `client/src/asr/create-backend.ts` (utility/factory, transform)

**Analog:** `client/src/main.ts` (wiring/factory pattern)

Small factory file. The closest structural analog is `main.ts` which wires together app dependencies.

**Wiring/import pattern** (main.ts lines 1-6):
```typescript
import { createApp } from 'vue'
import { createRouter, createWebHashHistory } from 'vue-router'
import vuetify from './plugins/vuetify'
import App from './App.vue'
import HomeView from './views/HomeView.vue'
```

**Key conventions to follow:**
- `import type` for type-only imports (TypeScript strict)
- `import.meta.env.VITE_*` for env var access (Vite convention)
- `switch` with explicit `default` case that throws (defensive)
- `?? 'browser'` for fallback when env var is unset (D-11)

---

### `client/src/asr/useAsr.ts` (hook/composable, request-response)

**Analog:** `client/src/views/HomeView.vue` lines 86-119 (reactive state declarations)

This is the project's first composable. The reactive state pattern is extracted from HomeView's `<script setup>` block.

**Reactive state declaration pattern** (HomeView.vue lines 86-102):
```typescript
import { ref, computed } from 'vue'

// -- Reactive state --
const isRecording = ref<boolean>(false)
const micDenied = ref<boolean>(false)
const analyserNode = ref<AnalyserNode | null>(null)
const isTranscribing = ref<boolean>(false)
const isLoadingModel = ref<boolean>(false)
const transcript = ref<string>('')
const isTranscriptVisible = ref<boolean>(false)
const asrError = ref<string>('')
const downloadProgress = ref<number>(0)

interface ToastItem { text: string; color?: string; timeout?: number }
const toastQueue = ref<ToastItem[]>([])
```

**Non-reactive variable pattern** (HomeView.vue lines 104-111):
```typescript
// -- Non-reactive variables --
let mediaRecorder: MediaRecorder | null = null
let mediaStream: MediaStream | null = null
let audioContext: AudioContext | null = null
let startInProgress = false
let asrWorker: Worker | null = null
let workerReady = false
let audioChunks: Blob[] = []
```

**Key conventions to follow:**
- `ref<T>()` with explicit type parameter and initial value
- `let variable: Type | null = null` for non-reactive mutable state
- `readonly()` wrapper on returned refs (from RESEARCH.md, standard Vue composable convention)
- Error handling: `catch (err: unknown)` then `String(err)`
- Composable returns object with refs and methods (no destructuring required)

---

### `client/src/asr/browser-backend.test.ts` (test, request-response)

**Analog:** `client/src/workers/asr.worker.test.ts`

The worker test file shows how to mock `@huggingface/transformers` and test async message-based code.

**Module mock + import pattern** (asr.worker.test.ts lines 1-13):
```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock @huggingface/transformers before importing the worker module
const mockTranscriber = vi.fn().mockResolvedValue({ text: 'mock transcription' })
const mockPipeline = vi.fn().mockResolvedValue(mockTranscriber)

vi.mock('@huggingface/transformers', () => ({
  pipeline: mockPipeline,
  env: { allowLocalModels: true },
}))

// Import after mocking
const workerModule = await import('./asr.worker')
```

**Test structure with beforeEach/spy pattern** (asr.worker.test.ts lines 15-30):
```typescript
describe('ASR-02: worker message routing', () => {
  let postMessageSpy: ReturnType<typeof vi.fn>

  beforeEach(() => {
    // Reset singleton between tests
    workerModule.PipelineSingleton.instance = null
    mockTranscriber.mockResolvedValue({ text: 'mock transcription' })
    mockPipeline.mockResolvedValue(mockTranscriber)

    // Spy on self.postMessage
    postMessageSpy = vi.fn()
    vi.stubGlobal('self', {
      postMessage: postMessageSpy,
      addEventListener: vi.fn(),
    })
  })
```

**Async assertion pattern** (asr.worker.test.ts lines 94-103):
```typescript
it('calls transcriber with the Float32Array audio when run message is received', async () => {
  const audio = new Float32Array([0.1, 0.2, 0.3])
  await workerModule.handleMessage({ data: { type: 'load' } } as MessageEvent)
  await workerModule.handleMessage({ data: { type: 'run', audio } } as MessageEvent)

  expect(mockTranscriber).toHaveBeenCalledWith(audio, expect.anything())
  expect(postMessageSpy).toHaveBeenCalledWith(
    expect.objectContaining({ status: 'complete', text: 'mock transcription' })
  )
})
```

**Key conventions to follow:**
- `vi.mock()` at module level, before imports
- `await import()` for dynamic import after mock registration
- `vi.fn().mockResolvedValue()` for async mocks
- `vi.stubGlobal()` for globals like `self` and `Worker`
- `expect.objectContaining()` for partial assertions
- `beforeEach` resets mocks/singletons between tests
- Test names: descriptive sentences, prefixed with requirement ID when applicable

---

### `client/src/asr/useAsr.test.ts` (test, request-response)

**Analog:** `client/src/views/HomeView.test.ts` lines 1-63

**Vue component mount + test utils pattern** (HomeView.test.ts lines 1-3, 49):
```typescript
import { mount } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import HomeView from './HomeView.vue'
```

**Fake Worker constructor pattern** (HomeView.test.ts lines 19-32):
```typescript
let fakeWorkerForAudio: {
  postMessage: ReturnType<typeof vi.fn>
  onmessage: ((e: MessageEvent) => void) | null
  terminate: ReturnType<typeof vi.fn>
}

beforeEach(() => {
  fakeWorkerForAudio = {
    postMessage: vi.fn(),
    onmessage: null,
    terminate: vi.fn(),
  }
  window.Worker = vi.fn(function () { return fakeWorkerForAudio }) as unknown as typeof Worker
})
```

**Key conventions to follow:**
- For composable tests: mock `createBackend()` module to return a fake `AsrBackend`
- Use `vi.fn(function () { ... })` (not arrow fn) for constructor mocks (Vitest 4 requirement, noted in HomeView.test.ts lines 169-171)
- `await new Promise((resolve) => setTimeout(resolve, 0))` for async tick settling
- `afterEach(() => { vi.restoreAllMocks() })` for cleanup

---

### `client/src/asr/create-backend.test.ts` (test, transform)

**Analog:** `client/src/workers/asr.worker.test.ts` lines 1-13

**Module mock pattern for env vars** (adapted from asr.worker.test.ts):
```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock approach for env var testing:
// Use vi.stubGlobal or vi.mock to control import.meta.env.VITE_ASR_BACKEND
```

**Key conventions to follow:**
- Same test structure as other test files
- Mock `import.meta.env.VITE_ASR_BACKEND` via `vi.stubEnv()` or manual stubbing
- Test the default case (env var unset returns BrowserAsrBackend)
- Test the `'server'` case throws with helpful message
- Test unknown values throw

---

### `client/src/views/HomeView.vue` (MODIFY - component, request-response)

**Self-analog.** The modification removes ~100 lines (worker management, audio conversion, message handling) and replaces them with ~15 lines of composable usage.

**Lines to REMOVE:**
- Lines 104-111: Non-reactive worker variables (`asrWorker`, `workerReady`)
- Lines 122-150: `blobToFloat32Array()` function (moves to browser-backend.ts)
- Lines 152-200: `handleWorkerMessage()` function (internalized in browser-backend.ts)
- Lines 260-273: Worker postMessage in `stopRecording.onstop` (replaced with `asr.transcribe(blob)`)
- Lines 296-312: Worker creation in `toggleRecording` (replaced with `asr.init()`)

**Lines to ADD (at top of script setup):**
```typescript
import { useAsr } from '../asr/useAsr'

const asr = useAsr()
```

**Lines to KEEP (recording/mic/toast logic):**
- Lines 86-102: Reactive state for recording, mic, toast (keep `isRecording`, `micDenied`, `analyserNode`, `toastQueue`; remove `isTranscribing`, `isLoadingModel`, `transcript`, `isTranscriptVisible`, `asrError`, `downloadProgress` -- these come from composable)
- Lines 113-119: `recordIcon` computed (adapt to use `asr.isReady` refs)
- Lines 202-206: `pushToast()` helper (stays in HomeView)
- Lines 210-251: `startRecording()` (stays, no worker code)
- Lines 253-286: `stopRecording()` (modify: replace worker postMessage with `asr.transcribe(blob)`)
- Lines 288-318: `toggleRecording()` (simplify: `asr.init()` + `asr.isReady`)

**Template adaptations:**
- Replace `isLoadingModel` with local derived state or `!asr.isReady.value && asr.progress.value > 0`
- Replace `isTranscribing` with `asr.isTranscribing.value`
- Replace `transcript` with `asr.transcript.value`
- Replace `downloadProgress` with `asr.progress.value`
- Replace `asrError` with `asr.error.value`

---

### `client/src/views/HomeView.test.ts` (MODIFY - test, request-response)

**Self-analog.** The mock boundary shifts from `window.Worker` to `createBackend()`/`useAsr()`.

**Current Worker mock pattern to REPLACE** (HomeView.test.ts lines 19-32):
```typescript
// BEFORE: mock Worker at window level
let fakeWorkerForAudio: {
  postMessage: ReturnType<typeof vi.fn>
  onmessage: ((e: MessageEvent) => void) | null
  terminate: ReturnType<typeof vi.fn>
}

beforeEach(() => {
  fakeWorkerForAudio = { ... }
  window.Worker = vi.fn(function () { return fakeWorkerForAudio }) as unknown as typeof Worker
})
```

**New mock pattern to USE:**
```typescript
// AFTER: mock createBackend to return fake AsrBackend
vi.mock('../asr/useAsr', () => ({
  useAsr: vi.fn(() => ({
    isReady: ref(false),
    isTranscribing: ref(false),
    transcript: ref(''),
    progress: ref(0),
    error: ref(''),
    backendInfo: ref({ type: 'browser' }),
    init: vi.fn(),
    transcribe: vi.fn(),
  }))
}))
```

**Test behaviors that MUST be preserved (same assertions, different mock boundary):**
- AUDIO-01: button click calls getUserMedia (now after `asr.init()` resolves)
- AUDIO-02: mic permission denial sets micDenied
- ASR-01: worker lifecycle (now composable lifecycle -- init called once, reused)
- UI-01: transcript display (now reads `asr.transcript`)
- UI-02: toast queue behavior
- UI-03: privacy chip
- ASR-03: download progress (now reads `asr.progress`)
- D-08/D-09: transcribing and loading state

---

### `client/env.d.ts` (MODIFY - config)

**Self-analog.** Extend existing file.

**Current content** (env.d.ts lines 1-11):
```typescript
/// <reference types="vite/client" />

// Allow side-effect CSS imports from font packages without explicit type declarations.
declare module '@fontsource/roboto' {
  const _: unknown
  export default _
}
declare module '@fontsource/roboto/*' {
  const _: unknown
  export default _
}
```

**Addition to insert (after line 1):**
```typescript
interface ImportMetaEnv {
  readonly VITE_ASR_BACKEND?: 'browser' | 'server'
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
```

---

## Shared Patterns

### Reactive State with `ref<T>()`
**Source:** `client/src/views/HomeView.vue` lines 91-99
**Apply to:** `useAsr.ts` composable
```typescript
const isRecording = ref<boolean>(false)
const isTranscribing = ref<boolean>(false)
const transcript = ref<string>('')
const asrError = ref<string>('')
const downloadProgress = ref<number>(0)
```
Convention: explicit type parameter, explicit initial value.

### Error Handling
**Source:** `client/src/workers/asr.worker.ts` lines 98-100, `client/src/views/HomeView.vue` lines 238-247
**Apply to:** `browser-backend.ts`, `useAsr.ts`, `create-backend.ts`
```typescript
// Worker pattern:
catch (err: unknown) {
  self.postMessage({ status: 'error', message: String(err) } satisfies WorkerOutMessage)
}

// HomeView pattern:
catch (err: unknown) {
  if (
    err instanceof DOMException &&
    (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')
  ) {
    micDenied.value = true
  } else {
    asrError.value = 'Failed to start recording. Please try again.'
  }
}
```
Convention: always `catch (err: unknown)`, use `String(err)` for generic messages, `instanceof` for specific error types.

### Test File Structure
**Source:** `client/src/workers/asr.worker.test.ts` lines 1-2, `client/src/views/HomeView.test.ts` lines 1-2
**Apply to:** All new test files
```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest'
```
Convention: import vitest functions explicitly (globals enabled but imports still used). Describe blocks named with requirement IDs (e.g., `'ASR-04: ...'`).

### Vitest Configuration
**Source:** `client/vitest.config.ts`
**Apply to:** All test files
```typescript
// Tests run in jsdom environment
// Setup file: src/test-setup.ts (provides Vuetify plugin + component stubs)
// Vuetify inlined via server.deps.inline
```
Convention: tests use `src/test-setup.ts` for global Vuetify setup. Component stubs defined there for VMain, VAlert, VTextarea, VProgressLinear, VSnackbarQueue, VChip.

### Worker URL Pattern (Vite)
**Source:** `client/src/views/HomeView.vue` line 300
**Apply to:** `browser-backend.ts`
```typescript
new Worker(new URL('../workers/asr.worker.ts', import.meta.url), { type: 'module' })
```
Convention: Vite native worker pattern with `new URL()` + `import.meta.url`. Must be exactly this form for Vite to bundle the worker correctly.

## No Analog Found

| File | Role | Data Flow | Reason |
|------|------|-----------|--------|
| `client/.env.example` | config | N/A | No existing .env files in the project. Trivial file -- just a commented-out `VITE_ASR_BACKEND=browser` |
| `BACKENDS.md` | documentation | N/A | No existing backend swap documentation. Content is defined in RESEARCH.md and CONTEXT.md D-09 |

Both files are straightforward and do not need analog patterns.

## Metadata

**Analog search scope:** `client/src/` (all TypeScript and Vue files)
**Files scanned:** 10 source files + 3 config files
**Pattern extraction date:** 2026-05-13
