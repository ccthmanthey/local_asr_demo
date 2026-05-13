# Phase 4: Architecture Cleanup - Context

**Gathered:** 2026-05-13
**Status:** Ready for planning

<domain>
## Phase Boundary

Decouple the ASR backend behind a clean TypeScript interface (`AsrBackend`) so a developer can swap in a local Node.js/whisper.cpp server with minimal changes. Refactor the existing in-browser Whisper implementation to conform to the new interface. Document the swap procedure in a dedicated BACKENDS.md file.

Requirements: ASR-04 (abstraction layer for backend swap)

</domain>

<decisions>
## Implementation Decisions

### Interface Shape
- **D-01:** Full lifecycle interface with `init(onProgress)`, `transcribe(audio)`, `dispose()`, and `isReady()`. The interface covers model initialization with progress reporting, transcription, cleanup, and readiness checking.
- **D-02:** Progress callback is a simple percentage: `onProgress(percent: number)` — just 0-100. The in-browser backend aggregates file-level progress internally (already does this with `progress_total`). Server backends skip progress or send 100 immediately.
- **D-03:** `transcribe()` returns `Promise<string>` — just the text. No result object wrapping.
- **D-04:** `isReady()` method on the interface returns a boolean. Replaces the current `workerReady` flag in HomeView. The UI can query backend state without side effects.

### Integration Pattern
- **D-05:** Vue composable `useAsr()` wraps the `AsrBackend` interface. Returns reactive refs (`isReady`, `isTranscribing`, `transcript`, `progress`, `error`, `backendInfo`) and methods (`init`, `transcribe`). HomeView consumes the composable instead of managing the worker directly.
- **D-06:** Audio conversion (`blobToFloat32Array`) moves into the backend implementation, not the composable. The composable passes a `Blob` to `transcribe()`. Each backend handles its own audio format — the in-browser backend converts to Float32Array internally, a server backend could POST the raw Blob.
- **D-07:** The composable exposes backend info (type: browser/server, device: webgpu/wasm). The privacy chip and potential future UI elements can show implementation-specific details like "Running locally via WebGPU".

### Server Scope
- **D-08:** Interface + docs only — no working server implementation in Phase 4. Define the `AsrBackend` interface, refactor the in-browser implementation to conform to it, and document the swap procedure. This matches the stated success criteria exactly.
- **D-09:** Swap documentation lives in a dedicated `BACKENDS.md` file at the project root. Contains the interface contract, step-by-step swap procedure, and an example of what a server implementation would look like.

### Backend Switching
- **D-10:** Build-time env var `VITE_ASR_BACKEND` controls which implementation is bundled. Values: `browser` (in-browser Whisper) or `server` (future server backend).
- **D-11:** Default to `browser` when the env var is not set. The app works exactly as before out of the box — no configuration needed for the current in-browser behavior.

### Claude's Discretion
- File organization: where to place the interface file, composable, and backend implementations within `client/src/` (e.g., `services/`, `backends/`, or `asr/`).
- Whether to keep the existing `WorkerInMessage`/`WorkerOutMessage` types internal to the browser backend or restructure them.
- How to wire the env var to the composable (dynamic import, conditional import, factory function).
- Whether `dispose()` terminates the Web Worker or just releases resources.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Project Requirements
- `.planning/REQUIREMENTS.md` — ASR-04 definition with acceptance criteria and traceability
- `.planning/PROJECT.md` — Core constraints (TypeScript strict, no cloud calls, Vuetify 3 MD3, in-browser inference), key decisions table, abstraction layer decision

### Roadmap
- `.planning/ROADMAP.md` §Phase 4 — Goal, success criteria, and phase boundary

### Prior Phase Context
- `.planning/phases/01-scaffold-recording/01-CONTEXT.md` — Established: centered card layout (D-03), light mode only (D-04), brand color #00c9ec (D-05), local reactive state pattern (no Pinia)
- `.planning/phases/02-whisper-integration/02-CONTEXT.md` — Established: @huggingface/transformers (D-01), lazy model load on first click (D-05-D-07), two-path toggleRecording, worker message protocol (WorkerInMessage/WorkerOutMessage), inline status text patterns
- `.planning/phases/03-ux-polish/03-CONTEXT.md` — Established: progress bar via progress_total aggregation (D-01-D-03), toast system via v-snackbar-queue (D-04-D-07), privacy chip (D-08-D-09)

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `client/src/workers/asr.worker.ts` — Contains `PipelineSingleton`, `handleMessage`, `WorkerInMessage`/`WorkerOutMessage` types, `aggregateProgress`. This becomes the internals of the `BrowserAsrBackend` implementation. The `PipelineSingleton` pattern and progress aggregation logic can be preserved.
- `client/src/views/HomeView.vue` — Contains `blobToFloat32Array` (lines 128-150) which moves into the browser backend. The `handleWorkerMessage` function (lines 154-200) logic moves into the backend/composable. Toast triggers and reactive state management stay in HomeView but delegate to `useAsr()`.
- `client/src/views/HomeView.vue:toggleRecording` (lines 288-318) — The two-path flow (first click: init worker + wait ready; subsequent: record directly) maps to the `init()` + `isReady()` pattern in the new interface.

### Established Patterns
- Vue 3 `<script setup>` with TypeScript strict mode — composable follows this convention.
- `ref<T>()` for reactive state — composable exposes refs, not raw values.
- Worker created via `new Worker(new URL(...), { type: 'module' })` — Vite native worker pattern, stays internal to browser backend.
- Status dispatch on `data.status` field — can be internalized in the browser backend.

### Integration Points
- `HomeView.vue` — Primary consumer. Replace direct worker management with `useAsr()` composable. Recording logic (start/stop/toggle) stays in HomeView; ASR lifecycle delegates to the composable.
- `client/src/workers/asr.worker.ts` — Becomes an internal implementation detail of `BrowserAsrBackend`. No longer imported or referenced directly by HomeView.
- `server/src/index.ts` — Currently empty stub. Phase 4 does NOT modify it (D-08). Future phases would add Express routes here.
- `.env` / `.env.example` — New `VITE_ASR_BACKEND` env var (D-10, D-11).

</code_context>

<specifics>
## Specific Ideas

- The composable accepts a `Blob` (not Float32Array) — this is the key design choice that makes the interface backend-agnostic. A server backend can POST the blob directly; the browser backend converts internally.
- Backend info exposure enables the UI to show "Running locally via WebGPU" or similar — useful for the customer demo to show which acceleration is active.
- The `isReady()` method replaces the current `workerReady` let-variable in HomeView, making readiness state queryable through the interface rather than tracked as a side-channel flag.

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>

---

*Phase: 4-Architecture Cleanup*
*Context gathered: 2026-05-13*
