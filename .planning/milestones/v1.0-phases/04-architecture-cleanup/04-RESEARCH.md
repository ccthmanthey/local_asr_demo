# Phase 4: Architecture Cleanup - Research

**Researched:** 2026-05-13
**Domain:** TypeScript interface abstraction, Vue 3 composables, Vite build-time configuration
**Confidence:** HIGH

## Summary

Phase 4 refactors the existing ASR integration (currently tightly coupled in HomeView.vue and asr.worker.ts) behind a clean TypeScript `AsrBackend` interface, wraps it in a `useAsr()` composable, and documents the swap procedure. The codebase is small and well-understood -- 1 worker file (122 lines), 1 view file (319 lines), and 3 test files. The refactoring is primarily a code reorganization with no new external dependencies.

The key technical challenge is preserving the existing Web Worker lifecycle (lazy init, progress callbacks, singleton pipeline) while exposing it through a backend-agnostic interface that accepts `Blob` input (not `Float32Array`). The `blobToFloat32Array` conversion must move from HomeView into the browser backend implementation, and the `VITE_ASR_BACKEND` env var must control which backend is bundled at build time.

**Primary recommendation:** Define the `AsrBackend` interface in a dedicated `client/src/asr/types.ts` file, implement `BrowserAsrBackend` in `client/src/asr/browser-backend.ts` (encapsulating the worker), create `useAsr()` in `client/src/asr/useAsr.ts`, and use a factory function with Vite's `import.meta.env.VITE_ASR_BACKEND` to select the backend at build time.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **D-01:** Full lifecycle interface with `init(onProgress)`, `transcribe(audio)`, `dispose()`, and `isReady()`. The interface covers model initialization with progress reporting, transcription, cleanup, and readiness checking.
- **D-02:** Progress callback is a simple percentage: `onProgress(percent: number)` -- just 0-100. The in-browser backend aggregates file-level progress internally (already does this with `progress_total`). Server backends skip progress or send 100 immediately.
- **D-03:** `transcribe()` returns `Promise<string>` -- just the text. No result object wrapping.
- **D-04:** `isReady()` method on the interface returns a boolean. Replaces the current `workerReady` flag in HomeView. The UI can query backend state without side effects.
- **D-05:** Vue composable `useAsr()` wraps the `AsrBackend` interface. Returns reactive refs (`isReady`, `isTranscribing`, `transcript`, `progress`, `error`, `backendInfo`) and methods (`init`, `transcribe`). HomeView consumes the composable instead of managing the worker directly.
- **D-06:** Audio conversion (`blobToFloat32Array`) moves into the backend implementation, not the composable. The composable passes a `Blob` to `transcribe()`. Each backend handles its own audio format -- the in-browser backend converts to Float32Array internally, a server backend could POST the raw Blob.
- **D-07:** The composable exposes backend info (type: browser/server, device: webgpu/wasm). The privacy chip and potential future UI elements can show implementation-specific details like "Running locally via WebGPU".
- **D-08:** Interface + docs only -- no working server implementation in Phase 4. Define the `AsrBackend` interface, refactor the in-browser implementation to conform to it, and document the swap procedure.
- **D-09:** Swap documentation lives in a dedicated `BACKENDS.md` file at the project root. Contains the interface contract, step-by-step swap procedure, and an example of what a server implementation would look like.
- **D-10:** Build-time env var `VITE_ASR_BACKEND` controls which implementation is bundled. Values: `browser` (in-browser Whisper) or `server` (future server backend).
- **D-11:** Default to `browser` when the env var is not set. The app works exactly as before out of the box -- no configuration needed for the current in-browser behavior.

### Claude's Discretion
- File organization: where to place the interface file, composable, and backend implementations within `client/src/` (e.g., `services/`, `backends/`, or `asr/`).
- Whether to keep the existing `WorkerInMessage`/`WorkerOutMessage` types internal to the browser backend or restructure them.
- How to wire the env var to the composable (dynamic import, conditional import, factory function).
- Whether `dispose()` terminates the Web Worker or just releases resources.

### Deferred Ideas (OUT OF SCOPE)
None -- discussion stayed within phase scope.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| ASR-04 | ASR backend is accessed through an abstraction layer that allows swapping to a local Node.js/whisper.cpp server later | Interface design (D-01 through D-04), composable pattern (D-05 through D-07), env var switching (D-10, D-11), documentation (D-09) |
</phase_requirements>

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| AsrBackend interface definition | Client (TypeScript types) | -- | Pure type contract; no runtime tier needed |
| BrowserAsrBackend implementation | Browser (Web Worker) | -- | Wraps existing worker-based Whisper inference |
| Audio format conversion (Blob to Float32) | Browser (BrowserAsrBackend) | -- | D-06: each backend handles its own audio format |
| useAsr() composable | Client (Vue layer) | -- | Reactive wrapper over backend; consumed by components |
| Backend selection (env var) | Build system (Vite) | -- | VITE_ASR_BACKEND is resolved at build time |
| Swap documentation | Documentation | -- | BACKENDS.md at project root |
| HomeView refactoring | Client (Vue component) | -- | Replace direct worker management with useAsr() |

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Vue 3 | 3.5.34 | Composition API, reactive refs | Already installed; composable pattern is native Vue 3 [VERIFIED: client/package.json] |
| TypeScript | 6.0.3 | Interface definition, strict types | Already installed; strict mode enforced [VERIFIED: tsconfig.app.json] |
| Vite | 8.0.12 | Build-time env var resolution (VITE_ASR_BACKEND) | Already installed; `import.meta.env` is standard Vite feature [VERIFIED: Context7 /vitejs/vite] |
| Vitest | 4.1.6 | Unit tests for composable and backend | Already installed; existing test infrastructure [VERIFIED: vitest.config.ts] |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| @vue/test-utils | 2.4.10 | Component mounting for HomeView tests | Testing HomeView after refactoring [VERIFIED: client/package.json] |
| @huggingface/transformers | ^4.2.0 | Whisper inference in BrowserAsrBackend | Already installed; internal to browser backend [VERIFIED: client/package.json] |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Build-time env var (VITE_ASR_BACKEND) | Runtime config / localStorage toggle | Build-time tree-shakes unused backend; runtime allows switching without rebuild but increases bundle size |
| Factory function for backend creation | Dynamic import.meta.glob | Factory is simpler, more explicit, and sufficient for 2 backends |
| Separate `client/src/asr/` directory | `client/src/services/` or `client/src/composables/` | `asr/` groups all ASR-related code (interface, backends, composable) in one domain folder -- clearer than scattering across generic directories |

**Installation:**
```bash
# No new dependencies required -- all libraries are already installed
```

## Architecture Patterns

### System Architecture Diagram

```
User Click (toggleRecording)
    |
    v
HomeView.vue
    |  uses
    v
useAsr() composable
    |  reactive refs: isReady, isTranscribing, transcript, progress, error, backendInfo
    |  methods: init(), transcribe(blob)
    |
    v
createBackend() factory  <-- reads import.meta.env.VITE_ASR_BACKEND
    |
    +-- VITE_ASR_BACKEND="browser" (default)
    |       |
    |       v
    |   BrowserAsrBackend
    |       |  init(onProgress) --> creates Worker --> posts { type: 'load' }
    |       |  transcribe(blob) --> blobToFloat32Array --> posts { type: 'run', audio }
    |       |  dispose() --> terminates Worker
    |       |  isReady() --> boolean
    |       |
    |       v
    |   asr.worker.ts (unchanged internals)
    |       |
    |       v
    |   @huggingface/transformers (Whisper ONNX)
    |
    +-- VITE_ASR_BACKEND="server" (future)
            |
            v
        ServerAsrBackend (stub in BACKENDS.md only)
            |  init() --> health check endpoint
            |  transcribe(blob) --> POST /transcribe
```

### Recommended Project Structure
```
client/src/
├── asr/
│   ├── types.ts              # AsrBackend interface, BackendInfo type
│   ├── browser-backend.ts    # BrowserAsrBackend class (wraps worker)
│   ├── create-backend.ts     # Factory: reads VITE_ASR_BACKEND, returns AsrBackend
│   └── useAsr.ts             # Vue composable wrapping AsrBackend
├── workers/
│   └── asr.worker.ts         # Existing worker (unchanged, internal to BrowserAsrBackend)
├── views/
│   └── HomeView.vue          # Refactored to use useAsr()
├── components/
│   └── LevelBars.vue         # Unchanged
└── ...
```

### Pattern 1: AsrBackend Interface
**What:** TypeScript interface defining the contract for any ASR backend
**When to use:** Every backend implementation must conform to this interface
**Example:**
```typescript
// Source: D-01 through D-04 from CONTEXT.md

export interface BackendInfo {
  type: 'browser' | 'server'
  device?: 'webgpu' | 'wasm'
}

export interface AsrBackend {
  /** Initialize the backend (download model, connect to server, etc.) */
  init(onProgress: (percent: number) => void): Promise<void>

  /** Transcribe audio from a Blob. Backend handles format conversion. */
  transcribe(audio: Blob): Promise<string>

  /** Release resources (terminate worker, close connections) */
  dispose(): void

  /** Whether the backend is initialized and ready to transcribe */
  isReady(): boolean

  /** Backend metadata for UI display */
  readonly info: BackendInfo
}
```

### Pattern 2: BrowserAsrBackend Class
**What:** Concrete implementation wrapping the existing Web Worker
**When to use:** Default backend for in-browser Whisper inference
**Example:**
```typescript
// Source: existing asr.worker.ts + D-06 (audio conversion moves here)

export class BrowserAsrBackend implements AsrBackend {
  private worker: Worker | null = null
  private ready = false
  private device: 'webgpu' | 'wasm' = 'wasm'

  get info(): BackendInfo {
    return { type: 'browser', device: this.device }
  }

  async init(onProgress: (percent: number) => void): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      this.worker = new Worker(
        new URL('../workers/asr.worker.ts', import.meta.url),
        { type: 'module' }
      )
      this.worker.onmessage = (event: MessageEvent) => {
        const data = event.data
        if (data.status === 'progress_total') {
          onProgress(Math.round(data.progress ?? 0))
        }
        if (data.status === 'ready' && 'device' in data) {
          this.ready = true
          this.device = data.device
          resolve()
        }
        if (data.status === 'error') {
          reject(new Error(data.message))
        }
      }
      this.worker.onerror = (e) => reject(new Error(e.message))
      this.worker.postMessage({ type: 'load' })
    })
  }

  async transcribe(audio: Blob): Promise<string> {
    const float32 = await blobToFloat32Array(audio)  // moved from HomeView
    return new Promise<string>((resolve, reject) => {
      if (!this.worker) throw new Error('Backend not initialized')
      const handler = (event: MessageEvent) => {
        if (event.data.status === 'complete') {
          this.worker!.removeEventListener('message', handler)
          resolve(event.data.text)
        }
        if (event.data.status === 'error') {
          this.worker!.removeEventListener('message', handler)
          reject(new Error(event.data.message))
        }
      }
      this.worker.addEventListener('message', handler)
      this.worker.postMessage({ type: 'run', audio: float32 }, [float32.buffer])
    })
  }

  isReady(): boolean { return this.ready }

  dispose(): void {
    this.worker?.terminate()
    this.worker = null
    this.ready = false
  }
}
```

### Pattern 3: useAsr() Composable
**What:** Vue composable wrapping `AsrBackend` with reactive refs
**When to use:** In any Vue component that needs ASR functionality
**Example:**
```typescript
// Source: D-05 through D-07, Vue 3 composable conventions
// [CITED: vuejs.org/guide/reusability/composables]

import { ref, readonly, type Ref } from 'vue'
import type { AsrBackend, BackendInfo } from './types'
import { createBackend } from './create-backend'

export function useAsr() {
  const isReady = ref(false)
  const isTranscribing = ref(false)
  const transcript = ref('')
  const progress = ref(0)
  const error = ref('')
  const backendInfo = ref<BackendInfo>({ type: 'browser' })

  let backend: AsrBackend | null = null

  async function init(): Promise<void> {
    backend = createBackend()
    progress.value = 0
    error.value = ''
    try {
      await backend.init((pct) => { progress.value = pct })
      isReady.value = true
      backendInfo.value = backend.info
    } catch (err: unknown) {
      error.value = String(err)
      throw err
    }
  }

  async function transcribe(audio: Blob): Promise<void> {
    if (!backend || !backend.isReady()) {
      error.value = 'Backend not initialized'
      return
    }
    isTranscribing.value = true
    error.value = ''
    try {
      transcript.value = await backend.transcribe(audio)
    } catch (err: unknown) {
      error.value = String(err)
    } finally {
      isTranscribing.value = false
    }
  }

  return {
    isReady: readonly(isReady),
    isTranscribing: readonly(isTranscribing),
    transcript: readonly(transcript),
    progress: readonly(progress),
    error: readonly(error),
    backendInfo: readonly(backendInfo),
    init,
    transcribe,
  }
}
```

### Pattern 4: Build-Time Backend Factory
**What:** Factory function using `import.meta.env.VITE_ASR_BACKEND` to select backend
**When to use:** Called by the composable during `init()`
**Example:**
```typescript
// Source: D-10, D-11, Vite env var docs [CITED: Context7 /vitejs/vite]

import type { AsrBackend } from './types'
import { BrowserAsrBackend } from './browser-backend'

export function createBackend(): AsrBackend {
  const backendType = import.meta.env.VITE_ASR_BACKEND ?? 'browser'

  switch (backendType) {
    case 'browser':
      return new BrowserAsrBackend()
    case 'server':
      throw new Error(
        'Server backend not implemented. See BACKENDS.md for the swap procedure.'
      )
    default:
      throw new Error(`Unknown ASR backend: ${backendType}`)
  }
}
```

### Anti-Patterns to Avoid
- **Leaking worker details through the interface:** The `AsrBackend` interface must not expose `Worker`, `postMessage`, or `MessageEvent`. These are internal to `BrowserAsrBackend`.
- **Passing Float32Array through the composable:** The composable passes `Blob` (D-06). Format conversion is backend-internal.
- **Runtime backend switching:** D-10 specifies build-time env var. Do not implement runtime toggling.
- **Importing asr.worker.ts directly from HomeView:** After refactoring, HomeView should only import `useAsr()`. The worker import is internal to `BrowserAsrBackend`.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Reactive state management | Custom event emitter for state | Vue `ref()` + `readonly()` in composable | Vue's reactivity system handles subscriptions, template unwrapping, and devtools integration automatically [CITED: vuejs.org/guide/reusability/composables] |
| Audio resampling to 16kHz | Custom sample rate converter | `OfflineAudioContext` (already used in `blobToFloat32Array`) | Browser API handles interpolation correctly; custom resampling introduces artifacts [VERIFIED: existing HomeView.vue lines 128-150] |
| Build-time configuration | Custom config loader | Vite `import.meta.env.VITE_*` | Vite statically replaces env vars at build time, enabling tree-shaking of unused backends [CITED: Context7 /vitejs/vite] |

**Key insight:** This phase is a refactoring -- no new capabilities are being added. Every piece of runtime behavior already exists in the codebase. The work is reorganizing code behind cleaner abstractions.

## Common Pitfalls

### Pitfall 1: Breaking the Worker's Singleton Pipeline During Refactoring
**What goes wrong:** Moving worker management into `BrowserAsrBackend` but accidentally creating multiple worker instances or losing the `PipelineSingleton` guarantee.
**Why it happens:** The current worker is created once in `toggleRecording()` and stored in a module-scoped `let asrWorker`. Moving this to a class instance could lead to multiple instantiations if the class is recreated.
**How to avoid:** The `useAsr()` composable must create the backend once (in `init()`) and cache it in a closure variable. The composable itself is called once per component instance.
**Warning signs:** Multiple `{ type: 'load' }` messages posted; model downloaded twice.

### Pitfall 2: Losing the Auto-Start Recording Flow
**What goes wrong:** The current flow is: first click -> create worker -> worker sends `ready` -> auto-call `startRecording()`. If the `init()` method is now `await`-based (returns a Promise that resolves on ready), the auto-start behavior must be preserved in HomeView's `toggleRecording`.
**Why it happens:** The callback-based `onmessage` pattern is replaced with Promise-based `init()`. The caller must chain recording after the promise resolves.
**How to avoid:** In HomeView, after `await asr.init()`, immediately call `startRecording()`. The flow becomes: first click -> `await init()` -> `startRecording()`. This is actually simpler than the current callback approach.
**Warning signs:** First click initializes the model but recording never starts.

### Pitfall 3: Message Handler Conflicts in BrowserAsrBackend
**What goes wrong:** `init()` and `transcribe()` both set up `onmessage` handlers on the same worker. If `transcribe()` overwrites the handler, progress events from a late-loading model file could be lost.
**Why it happens:** A worker has only one `onmessage` handler. Setting it in `transcribe()` overwrites the `init()` handler.
**How to avoid:** Use `addEventListener('message', handler)` instead of `onmessage =`. Add handlers per operation and remove them when done. Or use a single persistent handler that dispatches to the appropriate promise resolver based on message status.
**Warning signs:** Progress callbacks stop working; transcription promise never resolves.

### Pitfall 4: Forgetting to Update env.d.ts for VITE_ASR_BACKEND
**What goes wrong:** TypeScript reports `import.meta.env.VITE_ASR_BACKEND` as `string | undefined` with no narrowing. IDE autocompletion is missing.
**Why it happens:** Vite's `ImportMetaEnv` interface must be extended to include custom env vars.
**How to avoid:** Add `VITE_ASR_BACKEND` to the `ImportMetaEnv` interface in `client/env.d.ts`.
**Warning signs:** TypeScript errors or `any` type on env var access.

### Pitfall 5: Test Setup Drift After Removing Worker Mocks from HomeView Tests
**What goes wrong:** Existing HomeView tests mock `window.Worker` directly and simulate `onmessage` events. After refactoring, HomeView no longer creates workers -- the composable does. Tests that still mock `Worker` at the HomeView level will pass but test nothing.
**Why it happens:** The mocking boundary shifts from HomeView to `useAsr()` or `BrowserAsrBackend`.
**How to avoid:** Mock `createBackend()` in HomeView tests (return a fake `AsrBackend`). Test `BrowserAsrBackend` separately with worker mocks. Test `useAsr()` with a mock backend.
**Warning signs:** Tests pass but don't actually exercise the composable/backend integration.

### Pitfall 6: Readonly Refs Blocking Internal Composable Updates
**What goes wrong:** Using `readonly()` on the returned refs is correct for the public API, but the composable's internal functions need to write to the original `ref()`. Using `readonly` on the internal variable would block writes.
**Why it happens:** Confusing the internal mutable ref with the publicly exposed readonly wrapper.
**How to avoid:** Keep internal refs as plain `ref()`. Return `readonly(internalRef)` in the composable's return object. The composable's functions write to the internal ref; consumers see a readonly ref.
**Warning signs:** TypeScript error "Cannot assign to 'value' because it is a read-only property."

## Code Examples

### Vite Environment Variable Type Declaration
```typescript
// Source: Vite env.d.ts pattern [CITED: Context7 /vitejs/vite]
// File: client/env.d.ts (extend existing file)

/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_ASR_BACKEND?: 'browser' | 'server'
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
```

### HomeView After Refactoring (Key Differences)
```typescript
// Source: D-05 integration pattern from CONTEXT.md

// BEFORE (current):
let asrWorker: Worker | null = null
let workerReady = false
// ... 50+ lines of worker management, message handling, audio conversion

// AFTER:
import { useAsr } from '../asr/useAsr'

const asr = useAsr()
// asr.isReady, asr.isTranscribing, asr.transcript, asr.progress, asr.error, asr.backendInfo
// asr.init(), asr.transcribe(blob)

// toggleRecording simplifies to:
async function toggleRecording() {
  if (asr.isTranscribing.value) return
  if (isRecording.value) {
    await stopRecording()
    return
  }
  if (!asr.isReady.value) {
    isLoadingModel.value = true
    downloadProgress.value = 0   // or use asr.progress directly
    try {
      await asr.init()
      isLoadingModel.value = false
    } catch {
      isLoadingModel.value = false
      return
    }
  }
  void startRecording()
}
```

### .env.example File
```bash
# ASR backend selection (build-time)
# Values: browser (default), server
# VITE_ASR_BACKEND=browser
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Options API mixins for shared logic | Composition API composables | Vue 3.0 (2020) | Composables provide full TypeScript inference and explicit dependency tracking [VERIFIED: vuejs.org] |
| `process.env` for client env vars | `import.meta.env.VITE_*` | Vite 1.0 (2021) | Static replacement at build time; tree-shakeable [VERIFIED: Context7 /vitejs/vite] |
| Worker `onmessage =` single handler | `addEventListener('message')` for multiple listeners | Web API (long-standing) | Allows multiple concurrent operation handlers on same worker [ASSUMED] |

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `addEventListener('message')` supports multiple concurrent handlers on the same Web Worker | Common Pitfalls, Pitfall 3 | LOW -- this is standard Web API behavior; if wrong, a single dispatcher handler pattern works as fallback |
| A2 | `dispose()` should terminate the Web Worker (not just release resources) | Architecture Patterns, Pattern 2 | LOW -- termination is the most complete cleanup; if resources are needed later, a new backend instance is created via `init()` |

## Open Questions

1. **Should `useAsr()` expose `isLoadingModel` and `downloadProgress` separately, or should the composable's `progress` ref serve both purposes?**
   - What we know: D-05 lists `progress` as a returned ref. The current HomeView has separate `isLoadingModel` and `downloadProgress` refs.
   - What's unclear: Whether `progress > 0 && !isReady` is sufficient to infer "loading model" state, or if an explicit loading flag is needed.
   - Recommendation: The composable's `isReady` ref (false during init, true after) combined with `progress` (0-100 during init) covers the loading state. HomeView can derive `isLoadingModel` locally as `!asr.isReady.value && asr.progress.value >= 0` after `init()` is called. Keep the composable API minimal per D-05.

2. **Should existing HomeView tests be rewritten or adapted?**
   - What we know: 30+ existing tests mock `window.Worker` directly. After refactoring, the worker is internal to `BrowserAsrBackend`.
   - What's unclear: Whether to keep existing test assertions and change only the mock boundary, or rewrite tests from scratch.
   - Recommendation: Rewrite HomeView tests to mock `createBackend()` (or the module it imports from). Add new test files for `useAsr()` and `BrowserAsrBackend` separately. The existing test behaviors (AUDIO-01, AUDIO-02, ASR-01, UI-01, UI-02, UI-03, ASR-03) must all still pass with the same observable outcomes.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 4.1.6 |
| Config file | `client/vitest.config.ts` |
| Quick run command | `cd client && npx vitest run --reporter=verbose` |
| Full suite command | `cd client && npx vitest run --reporter=verbose` |

### Phase Requirements to Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| ASR-04 | AsrBackend interface is implemented by BrowserAsrBackend | unit | `cd client && npx vitest run src/asr/browser-backend.test.ts -x` | Wave 0 |
| ASR-04 | useAsr() composable returns correct reactive state | unit | `cd client && npx vitest run src/asr/useAsr.test.ts -x` | Wave 0 |
| ASR-04 | createBackend() returns BrowserAsrBackend when VITE_ASR_BACKEND is unset | unit | `cd client && npx vitest run src/asr/create-backend.test.ts -x` | Wave 0 |
| ASR-04 | HomeView uses useAsr() composable (no direct worker refs) | unit | `cd client && npx vitest run src/views/HomeView.test.ts -x` | Exists (needs update) |
| ASR-04 | All existing test behaviors (AUDIO-01, AUDIO-02, ASR-01, UI-01) still pass | regression | `cd client && npx vitest run --reporter=verbose` | Exists (needs update) |

### Sampling Rate
- **Per task commit:** `cd client && npx vitest run --reporter=verbose`
- **Per wave merge:** `cd client && npx vitest run --reporter=verbose`
- **Phase gate:** Full suite green before `/gsd-verify-work`

### Wave 0 Gaps
- [ ] `client/src/asr/browser-backend.test.ts` -- covers BrowserAsrBackend init/transcribe/dispose/isReady
- [ ] `client/src/asr/useAsr.test.ts` -- covers composable reactive state and method delegation
- [ ] `client/src/asr/create-backend.test.ts` -- covers factory function with env var mocking

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | -- |
| V3 Session Management | no | -- |
| V4 Access Control | no | -- |
| V5 Input Validation | yes (minimally) | Validate `VITE_ASR_BACKEND` env var is one of allowed values in factory; validate audio Blob is non-empty before transcription |
| V6 Cryptography | no | -- |

### Known Threat Patterns for This Stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Env var injection via malicious .env file | Tampering | VITE_ASR_BACKEND is build-time only; validated in factory switch statement with explicit allowed values |
| Worker origin spoofing | Spoofing | Worker loaded from same-origin URL via `new URL(...)` pattern; Vite bundles worker inline |

## Sources

### Primary (HIGH confidence)
- Context7 `/vitejs/vite` -- Environment variables, `import.meta.env`, `.env` file loading, `ImportMetaEnv` type declaration
- Context7 `/vuejs/vue` -- Composition API patterns (ref, reactive, computed, watchEffect)
- [Vue.js Composables Guide](https://vuejs.org/guide/reusability/composables) -- Composable naming conventions, return patterns, `readonly()`, lifecycle hooks
- Codebase files: `client/src/workers/asr.worker.ts`, `client/src/views/HomeView.vue`, `client/src/views/HomeView.test.ts`, `client/src/workers/asr.worker.test.ts`

### Secondary (MEDIUM confidence)
- CONTEXT.md decisions D-01 through D-11 -- Locked interface shape and integration patterns

### Tertiary (LOW confidence)
- A1, A2 in Assumptions Log -- Web Worker addEventListener behavior, dispose semantics

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH -- no new dependencies; all libraries already installed and verified in package.json
- Architecture: HIGH -- interface shape is locked by user decisions; composable pattern well-documented by Vue.js
- Pitfalls: HIGH -- derived from direct codebase analysis of existing worker lifecycle and test infrastructure

**Research date:** 2026-05-13
**Valid until:** 2026-06-13 (stable domain; no fast-moving dependencies)
