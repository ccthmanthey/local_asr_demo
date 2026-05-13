# Phase 2: Whisper Integration - Pattern Map

**Mapped:** 2026-05-13
**Files analyzed:** 5 (3 new, 2 modified)
**Analogs found:** 5 / 5

---

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|---|---|---|---|---|
| `client/src/workers/asr.worker.ts` | worker | event-driven | `client/src/views/HomeView.vue` (async event handler pattern) | partial — no existing worker; HomeView async handler is closest event-driven pattern |
| `client/src/views/HomeView.vue` | component (modified) | event-driven + request-response | `client/src/views/HomeView.vue` (self) | exact — extend the existing file |
| `client/vite.config.ts` | config (modified) | — | `client/vitest.config.ts` | role-match — both are Vite `defineConfig` wrappers |
| `client/src/views/HomeView.test.ts` | test (modified) | — | `client/src/views/HomeView.test.ts` (self) | exact — extend the existing file |
| `client/src/workers/asr.worker.test.ts` | test (new) | — | `client/src/components/LevelBars.test.ts` | role-match — same Vitest + @vue/test-utils conventions |

---

## Pattern Assignments

### `client/src/workers/asr.worker.ts` (worker, event-driven)

**Analog:** `client/src/views/HomeView.vue` — the async event handler and error-catching conventions are the closest in-project patterns. No existing Worker file exists; RESEARCH.md Pattern 1 is the canonical source.

**No existing worker analog** — this is the first worker file in the codebase. Use the RESEARCH.md pattern verbatim with the following project-specific rules applied:

**TypeScript strict mode convention** — mirror the `ref<T>()` explicit generic style used in HomeView. Apply the same `unknown` catch-parameter style:

```typescript
// HomeView.vue lines 80-88 — catch(err: unknown) with instanceof narrowing
} catch (err: unknown) {
  if (
    err instanceof DOMException &&
    (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')
  ) {
    micDenied.value = true
  } else {
    console.error('startRecording failed:', err)
  }
}
```

Apply the same `String(err)` serialization pattern when posting error messages to main thread.

**Core worker pattern** — from RESEARCH.md Pattern 1 (canonical, no in-project analog):

```typescript
// client/src/workers/asr.worker.ts — full file
import { pipeline, env } from '@huggingface/transformers'

env.allowLocalModels = false

type Transcriber = Awaited<ReturnType<typeof pipeline>>

class PipelineSingleton {
  static task = 'automatic-speech-recognition' as const
  static model = 'Xenova/whisper-base'
  static instance: Promise<Transcriber> | null = null

  static getInstance(progress_callback?: (x: unknown) => void): Promise<Transcriber> {
    if (this.instance === null) {
      this.instance = pipeline(this.task, this.model, {
        dtype: {
          encoder_model: 'fp32',
          decoder_model_merged: 'q4',
        },
        progress_callback,
      }) as Promise<Transcriber>
    }
    return this.instance
  }
}

// Message type definitions — explicit typed union (matches HomeView's TypeScript strict conventions)
type WorkerInMessage =
  | { type: 'load' }
  | { type: 'run'; audio: Float32Array }

type WorkerOutMessage =
  | { status: 'initiate'; file: string }
  | { status: 'progress'; progress: number }
  | { status: 'done' }
  | { status: 'ready' }
  | { status: 'complete'; text: string }
  | { status: 'error'; message: string }

self.addEventListener('message', async (event: MessageEvent<WorkerInMessage>) => {
  const { type } = event.data

  if (type === 'load') {
    await PipelineSingleton.getInstance((x) => {
      self.postMessage(x)  // progress updates
    })
    self.postMessage({ status: 'ready' } satisfies WorkerOutMessage)
    return
  }

  if (type === 'run') {
    const { audio } = event.data
    try {
      const transcriber = await PipelineSingleton.getInstance()
      const result = await transcriber(audio, { sampling_rate: 16000 }) as { text: string }
      self.postMessage({ status: 'complete', text: result.text } satisfies WorkerOutMessage)
    } catch (err: unknown) {
      self.postMessage({ status: 'error', message: String(err) } satisfies WorkerOutMessage)
    }
  }
})
```

---

### `client/src/views/HomeView.vue` (component, modified — event-driven + request-response)

**Analog:** `client/src/views/HomeView.vue` (self — extend, do not replace)

**Existing imports pattern** (lines 41-42) — extend with no new imports needed for the worker itself:

```typescript
// HomeView.vue lines 41-42
import { ref, computed } from 'vue'
import LevelBars from '../components/LevelBars.vue'
```

**Existing reactive state pattern** (lines 44-50) — follow same `ref<T>()` style for new state:

```typescript
// HomeView.vue lines 44-50 — existing state
const isRecording = ref<boolean>(false)
const micDenied = ref<boolean>(false)
const analyserNode = ref<AnalyserNode | null>(null)
let mediaRecorder: MediaRecorder | null = null   // non-reactive plain var for non-template objects
let mediaStream: MediaStream | null = null
let audioContext: AudioContext | null = null
let startInProgress = false                       // plain boolean guard
```

New state to add — same patterns applied:

```typescript
// ADD: reactive refs (template-bound)
const isTranscribing = ref<boolean>(false)
const transcript = ref<string>('')
const isTranscriptVisible = ref<boolean>(false)  // stays true after first transcription

// ADD: non-reactive plain vars (not template-bound — mirror existing pattern)
let asrWorker: Worker | null = null
let workerReady = false
```

**Existing status text pattern** (template line 10) — "Listening..." is the exact pattern to copy for "Transcribing...":

```html
<!-- HomeView.vue line 10 — existing "Listening..." pattern -->
<p v-if="isRecording" class="text-body-2 text-medium-emphasis">Listening...</p>

<!-- COPY pattern for "Transcribing..." — add directly below the above -->
<p v-if="isTranscribing" class="text-body-2 text-medium-emphasis">Transcribing...</p>
```

**Existing v-btn disabled pattern** (template lines 11-22) — `:disabled="micDenied"` shows the pattern; add `isTranscribing` to the disabled condition:

```html
<!-- HomeView.vue lines 11-22 — existing button pattern -->
<v-btn
  icon
  size="x-large"
  rounded="circle"
  color="primary"
  :variant="isRecording ? 'elevated' : 'tonal'"
  :disabled="micDenied"
  :aria-label="isRecording ? 'Stop recording' : 'Start recording'"
  @click="toggleRecording"
>
  <v-icon>{{ recordIcon }}</v-icon>
</v-btn>

<!-- MODIFY :disabled to also disable during transcription and model loading -->
:disabled="micDenied || isTranscribing || (!!asrWorker && !workerReady)"
```

**v-textarea addition** — insert within `v-card-text` after the button, before the closing tag (follows v-alert pattern at lines 23-30):

```html
<!-- RESEARCH.md verified pattern — insert inside v-card-text -->
<v-textarea
  v-if="isTranscriptVisible"
  :model-value="transcript"
  readonly
  auto-grow
  rows="3"
  variant="outlined"
  label="Transcription"
  class="mt-4"
/>
```

**Existing async function error pattern** (lines 80-91) — strict `catch (err: unknown)` with `instanceof` narrowing and `console.error` fallback. Apply same to `blobToFloat32Array` and worker message handler.

**stopRecording modification** — existing `stopRecording` (lines 94-105) must gain audio chunk assembly before stream teardown. The `ondataavailable` handler must be set during `startRecording`, not in `stopRecording`:

```typescript
// HomeView.vue lines 94-105 — existing stopRecording (read-only reference)
async function stopRecording() {
  mediaRecorder?.stop()
  mediaStream?.getTracks().forEach(t => t.stop())
  if (audioContext) {
    await audioContext.close()
  }
  analyserNode.value = null
  mediaRecorder = null
  mediaStream = null
  audioContext = null
  isRecording.value = false
}
```

Important: `mediaRecorder?.stop()` triggers the `onstop` event. `onstop` callback must be attached to the recorder instance (set during `startRecording`) so audio chunks are assembled after stop fires. The existing `audioContext` reference is reused for `decodeAudioData`.

**toggleRecording two-path pattern** — from RESEARCH.md Pattern 5, mirrors the existing `startInProgress` guard style:

```typescript
// HomeView.vue lines 107-113 — existing toggleRecording (extend this function)
async function toggleRecording() {
  if (isRecording.value) {
    await stopRecording()
  } else {
    startRecording()
  }
}

// REPLACE with two-path version:
async function toggleRecording() {
  if (isRecording.value) {
    await stopRecording()   // onstop fires → assembles blob → dispatches to worker
    return
  }

  if (!asrWorker) {
    // First click: lazy-init worker (D-05)
    asrWorker = new Worker(new URL('../workers/asr.worker.ts', import.meta.url), { type: 'module' })
    asrWorker.onmessage = handleWorkerMessage
    asrWorker.postMessage({ type: 'load' })
    // recording auto-starts when { status: 'ready' } arrives (D-06)
    return
  }

  // Subsequent clicks: worker already initialized (D-06)
  startRecording()
}
```

**Audio conversion function** — follows the `async function` style already used in `startRecording`/`stopRecording`. Placed at module scope, same level as existing functions:

```typescript
// RESEARCH.md Pattern 2 — add as module-scope async function
async function blobToFloat32Array(blob: Blob): Promise<Float32Array> {
  const arrayBuffer = await blob.arrayBuffer()
  const audioCtx = new AudioContext()
  const decoded = await audioCtx.decodeAudioData(arrayBuffer)
  await audioCtx.close()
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

---

### `client/vite.config.ts` (config, modified)

**Analog:** `client/vite.config.ts` (self — add `optimizeDeps` to existing config)

**Existing config** (lines 1-10 — full file, it's tiny):

```typescript
// vite.config.ts lines 1-10 — current state
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vuetify from 'vite-plugin-vuetify'

export default defineConfig({
  plugins: [
    vue(),
    vuetify(),
  ],
})
```

**Modified config** — add `optimizeDeps.exclude` only; do not change plugins:

```typescript
export default defineConfig({
  plugins: [
    vue(),
    vuetify(),
  ],
  optimizeDeps: {
    exclude: ['@huggingface/transformers'],
  },
})
```

---

### `client/src/views/HomeView.test.ts` (test, modified)

**Analog:** `client/src/views/HomeView.test.ts` (self — extend with new `describe` blocks)

**Existing test structure** (lines 1-92 — full file) establishes these conventions to copy exactly:

**Imports pattern** (lines 1-3):
```typescript
import { mount } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import HomeView from './HomeView.vue'
```

**Global mock setup pattern** (lines 5-12) — `beforeEach` with `Object.defineProperty` for browser APIs not in jsdom:
```typescript
beforeEach(() => {
  Object.defineProperty(navigator, 'mediaDevices', {
    writable: true,
    value: {
      getUserMedia: vi.fn(),
    },
  })
})
```

**Worker mock pattern** — mirrors existing `window.MediaRecorder = vi.fn(...)` and `window.AudioContext = vi.fn(...)` at lines 32-47. For Worker, apply the same `window.Worker = vi.fn(...)` pattern shown in RESEARCH.md:
```typescript
// Mirror lines 32-47 pattern for Worker
let fakeWorkerOnmessage: ((e: MessageEvent) => void) | null = null
const fakeWorker = {
  postMessage: vi.fn(),
  set onmessage(fn: (e: MessageEvent) => void) { fakeWorkerOnmessage = fn },
}
window.Worker = vi.fn(() => fakeWorker) as unknown as typeof Worker
```

**Reactive state assertion pattern** (lines 56-57, 70-71) — access via typed cast `(wrapper.vm as { stateName: Type }).stateName`:
```typescript
// Lines 56-57 — existing state assertion convention
expect((wrapper.vm as { isRecording: boolean }).isRecording).toBe(true)

// Apply same pattern for new state:
expect((wrapper.vm as { isTranscribing: boolean }).isTranscribing).toBe(true)
expect((wrapper.vm as { isTranscriptVisible: boolean }).isTranscriptVisible).toBe(true)
```

**DOM assertion pattern** (lines 75-78) — `wrapper.find('[aria-label="..."]')` or `wrapper.find('.class')`:
```typescript
// Lines 75-78 — existing DOM assertion
const wrapper = mount(HomeView)
;(wrapper.vm as { micDenied: boolean }).micDenied = true
await wrapper.vm.$nextTick()
expect(wrapper.find('[type="warning"]').exists()).toBe(true)
```

**Async settlement pattern** (lines 52-54) — always `await new Promise(r => setTimeout(r, 0))` then `await wrapper.vm.$nextTick()`:
```typescript
await new Promise((resolve) => setTimeout(resolve, 0))
await wrapper.vm.$nextTick()
```

New `describe` blocks to add at end of file:
- `describe('ASR-01: worker lifecycle', () => { ... })`
- `describe('UI-01: transcript display', () => { ... })`
- `describe('D-08/D-09: transcribing state', () => { ... })`

---

### `client/src/workers/asr.worker.test.ts` (test, new)

**Analog:** `client/src/components/LevelBars.test.ts` — structural conventions (no `mount`, pure logic test)

**Imports pattern** (LevelBars.test.ts lines 1-3) — minimal: only vitest primitives when no component mounting needed:
```typescript
// LevelBars.test.ts lines 1-3 — pure logic test imports (no @vue/test-utils needed for worker test)
import { describe, it, expect } from 'vitest'
// For worker tests, add:
import { describe, it, expect, vi, beforeEach } from 'vitest'
```

**Mock pattern for `@huggingface/transformers`** — per RESEARCH.md Validation Architecture and existing `vi.fn()` patterns in HomeView.test.ts:
```typescript
vi.mock('@huggingface/transformers', () => ({
  pipeline: vi.fn().mockResolvedValue(
    vi.fn().mockResolvedValue({ text: 'mock transcription' })
  ),
  env: { allowLocalModels: true },
}))
```

**Worker test approach** — import the worker module directly (not via `new Worker()`); vitest runs it in the same process. Test the message-handling logic by importing and calling it, or by testing the `PipelineSingleton` class directly.

**Describe block structure** (mirrors LevelBars.test.ts line 5 pattern):
```typescript
describe('ASR-02: worker message routing', () => {
  it('loads pipeline on { type: "load" } message', async () => { ... })
  it('does not pass language param to transcriber call', async () => { ... })
  it('posts { status: "ready" } after pipeline loads', async () => { ... })
  it('posts { status: "complete", text } after transcription', async () => { ... })
  it('posts { status: "error", message } when pipeline throws', async () => { ... })
})
```

---

## Shared Patterns

### TypeScript Strict Mode — Reactive State Typing
**Source:** `client/src/views/HomeView.vue` lines 44-50
**Apply to:** `asr.worker.ts` (type annotations), `HomeView.vue` additions
```typescript
// Always use explicit generic on ref<T>() — never ref() without type
const isTranscribing = ref<boolean>(false)
const transcript = ref<string>('')
// Non-template objects: plain let, not ref
let asrWorker: Worker | null = null
let workerReady = false
```

### Error Handling — catch(err: unknown) with instanceof
**Source:** `client/src/views/HomeView.vue` lines 80-88
**Apply to:** `blobToFloat32Array()` in HomeView, `asr.worker.ts` run handler
```typescript
} catch (err: unknown) {
  if (err instanceof DOMException && ...) {
    // specific handling
  } else {
    console.error('context message:', err)
    // or in worker: self.postMessage({ status: 'error', message: String(err) })
  }
}
```

### Async Guard with plain boolean flag
**Source:** `client/src/views/HomeView.vue` lines 59, 50 (`startInProgress`)
**Apply to:** `toggleRecording` two-path logic (`workerReady` boolean)
```typescript
// Plain boolean, not reactive — no template binding needed
let startInProgress = false
// ...
if (startInProgress || isRecording.value) return
startInProgress = true
// ... async work ...
startInProgress = false  // in finally
```

### Vuetify MD3 Status Text
**Source:** `client/src/views/HomeView.vue` line 10
**Apply to:** "Transcribing..." text below record button
```html
<p v-if="isRecording" class="text-body-2 text-medium-emphasis">Listening...</p>
<!-- Pattern to copy: same classes, same v-if pattern -->
<p v-if="isTranscribing" class="text-body-2 text-medium-emphasis">Transcribing...</p>
```

### Test — Browser API Mocking
**Source:** `client/src/views/HomeView.test.ts` lines 32-47
**Apply to:** HomeView.test.ts new describe blocks (mock `Worker`), asr.worker.test.ts
```typescript
window.SomeAPI = vi.fn(function () {
  return { method: vi.fn(), property: vi.fn().mockResolvedValue(undefined) }
}) as unknown as typeof SomeAPI
```

### Test — Vue Reactive State Assertion
**Source:** `client/src/views/HomeView.test.ts` lines 56-57
**Apply to:** All new HomeView.test.ts assertions on `isTranscribing`, `isTranscriptVisible`, `transcript`
```typescript
expect((wrapper.vm as { isTranscribing: boolean }).isTranscribing).toBe(false)
```

### Vuetify Component Prop Style
**Source:** `client/src/views/HomeView.vue` lines 11-22 (v-btn)
**Apply to:** `v-textarea` addition — use kebab-case boolean props without `= "true"`, use `:model-value` not `v-model` for readonly
```html
<!-- Boolean props: no value needed (present = true) -->
readonly
auto-grow
<!-- Dynamic value: :model-value binding (not v-model since readonly) -->
:model-value="transcript"
variant="outlined"
```

---

## No Analog Found

No files in this phase are completely without analog — all patterns have at least a partial in-project match. The closest gap:

| File | Role | Data Flow | Reason |
|---|---|---|---|
| `client/src/workers/asr.worker.ts` | worker | event-driven | No existing Web Worker files in the codebase. Use RESEARCH.md Pattern 1 as canonical source; apply project TypeScript and error-handling conventions from HomeView.vue. |

---

## Metadata

**Analog search scope:** `client/src/` (all subdirectories), `client/vite.config.ts`, `client/vitest.config.ts`
**Files scanned:** 8 source files + 2 config files
**Pattern extraction date:** 2026-05-13
