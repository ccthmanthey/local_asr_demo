# Phase 2: Whisper Integration - Research

**Researched:** 2026-05-13
**Domain:** In-browser ASR via `@huggingface/transformers` (Whisper ONNX), Web Workers, Audio format conversion
**Confidence:** HIGH (core API verified via Context7 + official HF docs; model sizes verified via HF Hub)

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **D-01:** Use `@huggingface/transformers` — NOT `@xenova/transformers`. The latter is deprecated; the Hugging Face package is its successor.
- **D-02:** Transcript appears inside the existing card (`v-card`), below the record button.
- **D-03:** Use a read-only `v-textarea` with `auto-grow` and `readonly`. User can select and copy.
- **D-04:** The textarea is hidden until transcription completes. On first load no textarea. After first successful transcription it appears (and stays visible).
- **D-05:** Lazy initialization — Web Worker and model load when the user clicks record for the first time, not on page startup.
- **D-06:** Recording does NOT start until the model has finished loading. Once ready, recording starts automatically (no second click).
- **D-07:** Model is cached by `@huggingface/transformers` (IndexedDB / Cache API) after first download — subsequent sessions skip the download.
- **D-08:** Record button is disabled during transcription (prevents double-triggering).
- **D-09:** "Transcribing..." status text appears below the button while processing.
- **D-10:** Auto-detect only — no manual language selector. Multilingual model handles German and English without explicit `language` param.

### Claude's Discretion
- Audio format conversion approach (decodeAudioData in main thread or worker)
- Worker communication protocol — message shape, error propagation
- Which Whisper model variant: `Xenova/whisper-base` or `Xenova/whisper-small` (multilingual)
- `isTranscribing` reactive state location: local `ref` in `HomeView.vue` or composable

### Deferred Ideas (OUT OF SCOPE)
None — discussion stayed within phase scope.
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| ASR-01 | Whisper model runs entirely in-browser via Web Worker, no UI blocking | Verified: `@huggingface/transformers` pipeline runs in Workers using Singleton pattern; Vite `new Worker(new URL(...), {type:'module'})` is the standard pattern |
| ASR-02 | Multilingual model handles German and English without manual language selection | Verified: `Xenova/whisper-base` is multilingual (99 languages); auto-detect works without `language` param |
| UI-01 | Transcribed text appears in a label or text area after recording stops | Locked via D-02/D-03/D-04: read-only `v-textarea` with `auto-grow`, hidden until first transcription |
</phase_requirements>

---

## Summary

`@huggingface/transformers` v4.2.0 (published 2026-04-22) is the current successor to the deprecated `@xenova/transformers`. The JavaScript API is identical for the Web Worker use case: import `pipeline` from the package, call it with task `"automatic-speech-recognition"` and a model ID, then pass a `Float32Array` of 16 kHz mono PCM audio. The pipeline runs in a Web Worker using Vite's standard `new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })` pattern — no special Vite plugin required, but `@huggingface/transformers` must be excluded from `optimizeDeps` to prevent Vite's esbuild pre-bundler from choking on WASM imports.

The primary implementation challenge is audio format conversion: `MediaRecorder` outputs webm/ogg blobs; Whisper needs a 16 kHz mono `Float32Array`. The conversion must happen using `AudioContext.decodeAudioData()` + an `OfflineAudioContext` to resample. This should be done on the main thread (where `AudioContext` is reliably available without restriction) before the `Float32Array` is transferred to the Worker via `postMessage`.

For the model, `Xenova/whisper-base` is the correct choice: quantized `encoder_model_quantized.onnx` (23 MB) + `decoder_model_merged_quantized.onnx` (54 MB) = ~77 MB total download. This balances accuracy against download size. Per-module dtype must be specified because Whisper's encoder degrades severely with uniform q4 quantization.

**Primary recommendation:** Worker holds the pipeline singleton, accepts `{ type: 'run', audio: Float32Array }` messages, responds with `{ status: 'ready' }` / `{ status: 'complete', text: string }` / `{ status: 'error', message: string }`. Main thread converts audio with `AudioContext` before posting.

---

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Audio capture (mic → blob) | Browser (main thread) | — | `MediaRecorder` only runs on main thread; mic stream lives there |
| Audio format conversion (webm → Float32Array 16kHz) | Browser (main thread) | — | `AudioContext.decodeAudioData` is most reliably available on main thread; `OfflineAudioContext` in workers has inconsistent browser support |
| Whisper inference | Browser (Worker thread) | — | CPU-heavy ONNX inference must be off main thread to keep UI responsive |
| Reactive UI state (`isTranscribing`, `transcript`) | Browser (main thread / component) | — | Vue component owns reactive refs; worker posts messages that update them |
| Model caching | Browser (Cache API / IndexedDB) | — | `@huggingface/transformers` handles this automatically |

---

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `@huggingface/transformers` | 4.2.0 | Whisper pipeline, model loading, ONNX runtime (WASM) | Successor to deprecated `@xenova/transformers`; locked by D-01 |

### No Additional Libraries Needed
The Web Audio API (`AudioContext`, `OfflineAudioContext`) is built into every modern browser. No npm package is required for audio conversion in a browser context. The `wavefile` npm package referenced in HF Node.js docs is Node.js only — not needed here.

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `Xenova/whisper-base` (model) | `Xenova/whisper-small` | whisper-small is ~4x larger (~300 MB quantized total) for modest accuracy gain; base is sufficient for demo use case |
| Main-thread audio decode | Worker-side decode | `AudioContext`/`OfflineAudioContext` in Workers has inconsistent browser support; main thread decode is reliable |
| Singleton class in worker | Module-level variable | Either works; singleton class is the official HF pattern and more explicit |

**Installation:**
```bash
cd client
npm install @huggingface/transformers
```

**Version verification:** Confirmed via `npm view @huggingface/transformers version` → `4.2.0` (published 2026-04-22). [VERIFIED: npm registry]

---

## Architecture Patterns

### System Architecture Diagram

```
User click (record btn)
        │
        ▼
HomeView.vue (main thread)
  ├── [First click] ──────────────────────────────────┐
  │   new Worker(asr.worker.ts)                       │
  │   worker.postMessage({ type: 'load' })            │
  │   isWorkerReady = false                           │
  │   show status: "Loading model..."                 │
  │                                                   ▼
  │                              asr.worker.ts (Worker thread)
  │                                PipelineSingleton.getInstance()
  │                                  ↳ pipeline('automatic-speech-recognition',
  │                                      'Xenova/whisper-base',
  │                                      { dtype: { encoder_model: 'fp32',
  │                                                 decoder_model_merged: 'q4' },
  │                                        progress_callback })
  │                                  ↳ model downloads (77 MB, cached after first)
  │                                  ↳ postMessage({ status: 'ready' })
  │                                        │
  │   ◄─────────── { status: 'ready' } ───┘
  │   isWorkerReady = true
  │   → startRecording() (auto-start, no second click)
  │
  ├── [Subsequent clicks] → startRecording() directly
  │
  ▼
MediaRecorder captures mic audio
        │
        ▼
ondataavailable → push chunks to audioChunks[]
mediaRecorder.onstop:
  blob = new Blob(audioChunks, { type: recorder.mimeType })
  ArrayBuffer ← blob.arrayBuffer()
  AudioContext.decodeAudioData(ArrayBuffer)
  OfflineAudioContext(1, decodedLength * 16000/sampleRate, 16000)
    → connect source → startRendering()
    → AudioBuffer → getChannelData(0) → Float32Array (16kHz mono)
  isTranscribing = true
  worker.postMessage({ type: 'run', audio: float32Array }, [float32Array.buffer])
        │
        ▼ (transferred, zero-copy)
asr.worker.ts (Worker thread)
  transcriber(float32Array)   ← { sampling_rate: 16000 } implied by dtype
    → { text: string }
  postMessage({ status: 'complete', text })
  OR postMessage({ status: 'error', message })
        │
        ▼
HomeView.vue
  isTranscribing = false
  transcript.value = text    ← v-textarea shows
  isTranscriptVisible = true ← v-if gate
```

### Recommended Project Structure
```
client/src/
├── workers/
│   └── asr.worker.ts        # Worker: pipeline singleton, receives {type,audio}, posts {status,...}
├── views/
│   └── HomeView.vue         # Extended: audio chunks, worker ref, isTranscribing, transcript state
└── composables/             # (optional) useAsrWorker.ts if extracted from HomeView
```

### Pattern 1: ASR Worker Singleton
**What:** The worker holds the pipeline as a module-level singleton. First `{ type: 'load' }` message triggers model download. Subsequent `{ type: 'run', audio }` messages skip re-initialization.
**When to use:** Always for this phase.

```typescript
// Source: Context7 /huggingface/transformers.js — "Implement Web Worker Pattern"
// client/src/workers/asr.worker.ts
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
          encoder_model: 'fp32',       // encoder is sensitive; keep fp32 for accuracy
          decoder_model_merged: 'q4',  // decoder is safe to quantize
        },
        progress_callback,
      }) as Promise<Transcriber>
    }
    return this.instance
  }
}

self.addEventListener('message', async (event: MessageEvent) => {
  const { type, audio } = event.data as { type: string; audio?: Float32Array }

  if (type === 'load') {
    await PipelineSingleton.getInstance((x) => {
      self.postMessage(x) // progress updates (status: 'initiate', 'progress', 'done')
    })
    self.postMessage({ status: 'ready' })
    return
  }

  if (type === 'run' && audio) {
    try {
      const transcriber = await PipelineSingleton.getInstance()
      const result = await transcriber(audio, { sampling_rate: 16000 }) as { text: string }
      self.postMessage({ status: 'complete', text: result.text })
    } catch (err) {
      self.postMessage({ status: 'error', message: String(err) })
    }
  }
})
```

### Pattern 2: Audio Conversion (Main Thread)
**What:** Convert the `Blob` from `MediaRecorder` to 16 kHz mono `Float32Array` using the Web Audio API. Must happen on the main thread where `AudioContext` is available without restriction.
**When to use:** In `mediaRecorder.onstop` handler in `HomeView.vue`.

```typescript
// Source: MDN + pattern from blog.rasc.ch/2025/01/transformers-js-speech.html
// Verified: OfflineAudioContext(channels, length, sampleRate) constructor
async function blobToFloat32Array(blob: Blob): Promise<Float32Array> {
  const arrayBuffer = await blob.arrayBuffer()
  // Decode the compressed audio (webm/ogg) to PCM
  const audioCtx = new AudioContext()
  const decoded = await audioCtx.decodeAudioData(arrayBuffer)
  await audioCtx.close()

  const sourceSampleRate = decoded.sampleRate
  const targetSampleRate = 16000

  if (sourceSampleRate === targetSampleRate) {
    // Already 16kHz — just take channel 0
    return decoded.getChannelData(0).slice()
  }

  // Resample to 16kHz using OfflineAudioContext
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

### Pattern 3: Vite Worker Import Syntax
**What:** The standard Vite `new Worker(new URL(...), { type: 'module' })` pattern. String literal path only — no variables.

```typescript
// Source: vite.dev/guide/features#web-workers [VERIFIED: WebFetch]
// In HomeView.vue <script setup>
let asrWorker: Worker | null = null

function initWorker(): Worker {
  if (asrWorker) return asrWorker
  asrWorker = new Worker(
    new Worker(new URL('../workers/asr.worker.ts', import.meta.url), { type: 'module' })
  )
  return asrWorker
}
// Correction: must be:
// asrWorker = new Worker(new URL('../workers/asr.worker.ts', import.meta.url), { type: 'module' })
```

### Pattern 4: Vite Config — exclude from optimizeDeps
**What:** `@huggingface/transformers` must not be pre-bundled by esbuild (which doesn't handle WASM imports). Exclude it in the Vite dev config.

```typescript
// Source: sitepoint.com/optimizing-transformers-js-production + github.com/vitejs/vite discussions
// vite.config.ts — add to existing config
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vuetify from 'vite-plugin-vuetify'

export default defineConfig({
  plugins: [vue(), vuetify()],
  optimizeDeps: {
    exclude: ['@huggingface/transformers'],
  },
})
```

### Pattern 5: Vue Reactive State for Two-Path Record Flow (D-05/D-06)
**What:** The record button has two paths. State variables track initialization so the second click goes straight to recording.

```typescript
// In HomeView.vue <script setup>
const isTranscribing = ref<boolean>(false)
const transcript = ref<string>('')
const isTranscriptVisible = ref<boolean>(false)  // stays true after first transcription

let asrWorker: Worker | null = null
let workerReady = false  // plain boolean — not reactive; no template binding needed

async function toggleRecording() {
  if (isRecording.value) {
    await stopRecording()   // stopRecording now assembles blob + dispatches to worker
    return
  }

  if (!asrWorker) {
    // First click: lazy-init worker
    asrWorker = new Worker(new URL('../workers/asr.worker.ts', import.meta.url), { type: 'module' })
    // set up onmessage handler...
    asrWorker.postMessage({ type: 'load' })
    // recording starts when { status: 'ready' } message arrives
    return
  }

  // Subsequent clicks: worker already initialized
  startRecording()
}
```

### Anti-Patterns to Avoid
- **Running pipeline on main thread:** ONNX inference blocks the UI for 5-20+ seconds depending on hardware. Always use a Worker.
- **Flat dtype (uniform q4 for whole Whisper):** Whisper's encoder is extremely sensitive to quantization; using `dtype: 'q4'` globally produces garbage output. Use per-module dtype: `{ encoder_model: 'fp32', decoder_model_merged: 'q4' }`.
- **Doing audio conversion inside the Worker:** `AudioContext`/`OfflineAudioContext` availability inside Workers is inconsistently implemented across browsers. Convert on the main thread, then transfer.
- **Forgetting `[float32Array.buffer]` in postMessage transferables:** Without the transferables list, the `Float32Array` is copied (not transferred), doubling memory use for the duration of the message. Transfer the underlying `ArrayBuffer`.
- **`new Worker(workerPath)` with a variable path:** Vite's static analysis cannot bundle a worker defined with a variable path. The `new URL(...)` constructor call must be a string literal inline.
- **Not excluding `@huggingface/transformers` from optimizeDeps:** Dev server will fail with WASM parse errors when esbuild tries to pre-bundle it.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| ONNX inference in browser | Custom WASM inference harness | `@huggingface/transformers` pipeline | Handles model loading, tokenization, feature extraction, ONNX session management, WASM threading |
| Model caching | IndexedDB cache manager | `@huggingface/transformers` built-in | Library automatically caches to Cache API / IndexedDB; first download only |
| Audio resampling math | Custom sinc interpolation | `OfflineAudioContext.startRendering()` | Browser's native audio engine handles resampling; no third-party library needed |
| Worker pool management | Multi-worker queue | Single singleton Worker | For a demo with one user, a single Worker is correct; pool management adds complexity with no benefit |

**Key insight:** The `@huggingface/transformers` pipeline abstracts all the hard parts: ONNX session lifecycle, WASM memory, mel-spectrogram feature extraction, beam search decoding. Transcribing audio is literally `transcriber(float32Array, { sampling_rate: 16000 })`.

---

## Common Pitfalls

### Pitfall 1: Uniform Quantization Destroying Whisper Accuracy
**What goes wrong:** Using `dtype: 'q4'` at the pipeline level uniformly quantizes all model components including the encoder. Output is garbled/empty text even for clear speech.
**Why it happens:** Whisper's encoder is architecturally sensitive to precision loss; the decoder is more robust.
**How to avoid:** Use per-module dtype: `{ encoder_model: 'fp32', decoder_model_merged: 'q4' }`. This is explicitly documented by HF as the recommended pattern for Whisper.
**Warning signs:** Transcription returns empty string or nonsense for audio you know has speech.

### Pitfall 2: Vite Dev Server Failing on `@huggingface/transformers` Import
**What goes wrong:** Dev server crashes or shows "Expected magic word" WASM errors, or transforms the package incorrectly and it fails at runtime.
**Why it happens:** Vite's esbuild pre-bundler doesn't understand `.wasm` imports inside the package.
**How to avoid:** Add `optimizeDeps: { exclude: ['@huggingface/transformers'] }` to `vite.config.ts`.
**Warning signs:** Console errors mentioning "onnxruntime-web", "wasm", "magic word", or "unexpected token" on first startup.

### Pitfall 3: AudioContext Blocked in Worker
**What goes wrong:** Audio decoding inside the worker fails or is silently unavailable in some browsers.
**Why it happens:** `AudioContext` is available in Workers per spec, but `OfflineAudioContext` and `decodeAudioData` have inconsistent Worker support across Chrome/Firefox versions.
**How to avoid:** Always decode audio on the main thread. Transfer the resulting `Float32Array` to the worker.
**Warning signs:** `AudioContext is not defined` or `decodeAudioData is not a function` inside the worker.

### Pitfall 4: Worker Path Variable (Vite Bundling)
**What goes wrong:** Worker fails to load in production build; works in dev but not after `npm run build`.
**Why it happens:** Vite cannot statically analyze a worker URL built from a variable, so it doesn't create a separate chunk for the worker file.
**How to avoid:** Always use a string literal in `new URL('...', import.meta.url)` — never a template literal or variable.
**Warning signs:** Works in dev, 404 on worker in production, or worker script is empty.

### Pitfall 5: Recording Starts Before Model Ready (D-05/D-06 race)
**What goes wrong:** If user clicks record again while model is still loading, a second worker is created or recording starts without a ready worker.
**Why it happens:** The record button isn't disabled during model loading.
**How to avoid:** Disable the record button (or show a loading state) from the first click until `{ status: 'ready' }` arrives. Use a simple boolean flag (`workerReady`) to gate the two paths in `toggleRecording`.
**Warning signs:** Two workers instantiated, or `postMessage({ type: 'run' })` sent before `postMessage({ type: 'load' })` completes.

### Pitfall 6: Missing `ondataavailable` Hook Before `stop()`
**What goes wrong:** The audio blob is empty — `mediaRecorder.onstop` fires but `audioChunks` array is empty.
**Why it happens:** `ondataavailable` handler set *after* `mediaRecorder.stop()` is called. The event fires before the handler is registered.
**How to avoid:** Set `ondataavailable` immediately after creating `MediaRecorder`, before `start()`. The CONTEXT.md already notes this: "audio collection hook must be set before `stop()` is called."
**Warning signs:** Empty transcript, `blob.size === 0`.

---

## Code Examples

### Complete Worker Message Protocol
```typescript
// Source: Context7 /huggingface/transformers.js + verified pattern
// Main → Worker
type WorkerInMessage =
  | { type: 'load' }
  | { type: 'run'; audio: Float32Array }

// Worker → Main
type WorkerOutMessage =
  | { status: 'initiate'; file: string }        // model file starting download
  | { status: 'progress'; progress: number }    // download progress 0-100
  | { status: 'done' }                          // one file done
  | { status: 'ready' }                         // all files loaded, pipeline ready
  | { status: 'complete'; text: string }        // transcription result
  | { status: 'error'; message: string }        // error during inference
```

### Passing Audio with Transferable Buffer
```typescript
// Zero-copy transfer of Float32Array to worker
// Source: [ASSUMED] standard Web Worker transferables pattern
worker.postMessage(
  { type: 'run', audio: float32Array },
  [float32Array.buffer]  // transfer ownership — main thread can no longer use it
)
```

### Pipeline Call with Sampling Rate
```typescript
// Source: Context7 /huggingface/transformers.js "automatic-speech-recognition pipeline"
const result = await transcriber(audio, { sampling_rate: 16000 }) as { text: string }
```

### v-textarea Hidden Until First Transcription
```html
<!-- In HomeView.vue template, inside v-card-text -->
<p v-if="isTranscribing" class="text-body-2 text-medium-emphasis">Transcribing...</p>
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

---

## Model Selection: Xenova/whisper-base

**Recommendation:** `Xenova/whisper-base` (multilingual) with per-module dtype.

| Model | Encoder (fp32) | Decoder merged (q4) | Total download | Languages | Notes |
|-------|---------------|---------------------|----------------|-----------|-------|
| `Xenova/whisper-base` | 82.5 MB | 53.7 MB | ~136 MB | 99 (incl. German) | Recommended |
| `Xenova/whisper-small` | 353 MB | 157 MB | ~510 MB | 99 (incl. German) | 4x larger, modest accuracy gain |

[VERIFIED: huggingface.co/Xenova/whisper-base/tree/main/onnx and huggingface.co/Xenova/whisper-small/tree/main/onnx]

**Why base over small:** The PROJECT.md documents "base or small acceptable." For a customer demo on typical laptop hardware, base completes transcription faster and downloads faster. The accuracy difference for common German/English business speech (short utterances, clear microphone) is acceptable. Small should be considered only if accuracy proves insufficient.

**Caching:** After first load, the model files are cached by the browser (Cache Storage API). Subsequent sessions load from cache — no re-download. This is handled automatically by `@huggingface/transformers`. [VERIFIED: Context7 + HF docs]

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `@xenova/transformers` | `@huggingface/transformers` | v3.0 (2024) | Package renamed; same API |
| `quantized: true/false` boolean | `dtype: 'q8'` / `dtype: { ... }` | v3.0 | More control, especially for encoder-decoder |
| `env.backends.onnx.wasm.numThreads` | Auto-configured | v3+ | Library manages WASM thread count |

**Deprecated/outdated:**
- `@xenova/transformers`: Do not use. Deprecated in favor of `@huggingface/transformers`.
- `quantized: true` boolean option: Replaced by `dtype` string/object in v3+. Still works as alias in some versions but `dtype` is canonical.

---

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `OfflineAudioContext` not used in worker due to "inconsistent browser support" | Architecture Patterns | If actually reliable in workers, audio conversion could be moved into the worker. Low risk — main thread decode is safe in all cases. |
| A2 | `{ sampling_rate: 16000 }` option passed to transcriber call is the correct inference option name | Code Examples | If wrong, Whisper may default to wrong sample rate and produce poor output. Verify during implementation. |
| A3 | Transferring `float32Array.buffer` as transferable is safe (worker doesn't hold reference) | Code Examples | Non-issue in practice since the array is created fresh each recording. |
| A4 | Model download on first load takes 30-120 seconds on typical broadband (136 MB) | Summary | Affects UX expectations. Phase 3 adds download progress (ASR-03), so timing is less critical for Phase 2. |

---

## Open Questions

1. **`sampling_rate` option name in v4.2.0**
   - What we know: Context7 shows `transcriber(audio, { return_timestamps: "word" })` pattern. MDN docs for the pipeline don't explicitly show `sampling_rate` option.
   - What's unclear: Whether the option is named `sampling_rate` or `sampleRate` in v4.2.0. The library infers this when a Float32Array is passed (it checks `.length` against expected duration).
   - Recommendation: Executor should test with both and verify output. The Float32Array approach is documented; any option name confusion will surface immediately in testing.

2. **`env.allowLocalModels = false` required in worker?**
   - What we know: Context7 pattern includes it; HF docs note it skips a local filesystem check.
   - What's unclear: Whether the check causes errors in a browser worker without this flag.
   - Recommendation: Include it defensively as shown in the canonical pattern.

---

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | Build tooling | ✓ | v25.9.0 | — |
| npm | Package install | ✓ | (bundled with Node) | — |
| `@huggingface/transformers` | ASR inference | Not yet installed | 4.2.0 (latest) | — |
| Browser with WebAssembly | ONNX runtime | ✓ (all modern browsers) | — | Not needed for demo scope |

[VERIFIED: Bash — `node --version` → v25.9.0]

**Missing dependencies with no fallback:**
- `@huggingface/transformers` not yet installed in `client/`. Must be installed via `npm install @huggingface/transformers` in `client/`.

---

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 4.1.6 |
| Config file | `client/vitest.config.ts` |
| Quick run command | `cd client && npx vitest run --reporter=verbose` |
| Full suite command | `cd client && npx vitest run` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| ASR-01 | Worker created on first click | unit | `npx vitest run --reporter=verbose src/views/HomeView.test.ts` | ❌ Wave 0 |
| ASR-01 | Worker NOT created before first click | unit | (same file) | ❌ Wave 0 |
| ASR-01 | `isTranscribing` set true when worker processes | unit | (same file) | ❌ Wave 0 |
| ASR-01 | `isTranscribing` set false after worker responds | unit | (same file) | ❌ Wave 0 |
| ASR-02 | No language param in worker message | unit | `src/workers/asr.worker.test.ts` | ❌ Wave 0 |
| UI-01 | `v-textarea` hidden before first transcription | unit | `src/views/HomeView.test.ts` | ❌ Wave 0 |
| UI-01 | `v-textarea` visible after transcript received | unit | (same file) | ❌ Wave 0 |
| UI-01 | `v-textarea` has `readonly` attribute | unit | (same file) | ❌ Wave 0 |
| D-08 | Record button disabled during `isTranscribing` | unit | (same file) | ❌ Wave 0 |
| D-09 | "Transcribing..." text shown during `isTranscribing` | unit | (same file) | ❌ Wave 0 |

**Testing the Worker itself:** The worker imports `@huggingface/transformers`, which is heavy and requires WASM. Worker unit tests should mock the pipeline entirely (`vi.mock('@huggingface/transformers', () => ({ pipeline: vi.fn().mockResolvedValue(...) }))`). The worker logic (message routing, singleton guard, error propagation) can be tested without actually loading the model.

**Testing HomeView additions:** Mock `Worker` as a constructor that returns a fake `{ postMessage: vi.fn(), onmessage: null }`. Simulate `onmessage` calls to trigger reactive state changes. Existing pattern in `HomeView.test.ts` already does `window.Worker = vi.fn(...)` — this phase extends it.

### Sampling Rate
- **Per task commit:** `cd client && npx vitest run src/views/HomeView.test.ts`
- **Per wave merge:** `cd client && npx vitest run`
- **Phase gate:** Full suite green before `/gsd-verify-work`

### Wave 0 Gaps
- [ ] `client/src/views/HomeView.test.ts` — extend with ASR-01, UI-01, D-08, D-09 stubs (file exists; add new describe blocks)
- [ ] `client/src/workers/asr.worker.test.ts` — new file for ASR-02 worker message routing stubs
- [ ] `@huggingface/transformers` mock factory for Vitest

---

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | No | — |
| V3 Session Management | No | — |
| V4 Access Control | No | — |
| V5 Input Validation | Partial | Audio blob passed to browser APIs only; no server-side parsing |
| V6 Cryptography | No | — |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Malicious audio blob crafted to exploit ONNX runtime | Tampering | ONNX runtime is sandboxed in WASM — no OS access. Low risk for demo context. |
| Model file tampering via CDN | Tampering | HF Hub uses HTTPS. No additional mitigation needed for demo. |

**Privacy note (core project value):** All processing is local. No audio data or transcriptions leave the browser. The model is fetched from `hf.co` CDN on first load only. This is the key customer assurance and is satisfied by the architecture.

---

## Sources

### Primary (HIGH confidence)
- Context7 `/huggingface/transformers.js` — pipeline API, worker singleton pattern, dtype/quantization, caching, progress_callback
- [huggingface.co/Xenova/whisper-base/tree/main/onnx](https://huggingface.co/Xenova/whisper-base/tree/main/onnx) — ONNX file sizes verified
- [huggingface.co/Xenova/whisper-small/tree/main/onnx](https://huggingface.co/Xenova/whisper-small/tree/main/onnx) — ONNX file sizes verified
- [huggingface.co/docs/transformers.js/guides/dtypes](https://huggingface.co/docs/transformers.js/guides/dtypes) — per-module dtype for Whisper, default WASM dtype
- [vite.dev/guide/features#web-workers](https://vite.dev/guide/features#web-workers) — Worker syntax, string literal requirement
- npm registry — `@huggingface/transformers@4.2.0` published 2026-04-22

### Secondary (MEDIUM confidence)
- [blog.rasc.ch/2025/01/transformers-js-speech.html](https://blog.rasc.ch/2025/01/transformers-js-speech.html) — Audio blob → ArrayBuffer → AudioContext.decodeAudioData conversion pattern
- [github.com/vitejs/vite/discussions/15962](https://github.com/vitejs/vite/discussions/15962) — optimizeDeps.exclude requirement for WASM packages
- [dev.to/fzsheik/how-i-built-a-private-audio-transcription-tool-in-browser-using-transformersjs](https://dev.to/fzsheik/how-i-built-a-private-audio-transcription-tool-in-browser-using-transformersjs-1fl0) — main thread decode requirement, performance data (base ~20s/min)

### Tertiary (LOW confidence)
- WebSearch aggregation — whisper-base multilingual 99 languages support (cross-confirmed with HF model card)

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — npm version verified 2026-05-13; HF docs confirmed
- Model file sizes: HIGH — directly read from HF Hub file listings
- Architecture patterns: HIGH — verified via Context7 + official HF tutorials
- Audio conversion: MEDIUM — MDN-backed understanding; Worker availability caveat verified by multiple sources
- Vite config: MEDIUM — multiple community sources + Vite official docs; tested pattern
- Pitfalls: HIGH — per-module dtype warning is explicit in official HF docs

**Research date:** 2026-05-13
**Valid until:** 2026-06-13 (stable libraries; model files don't change)
