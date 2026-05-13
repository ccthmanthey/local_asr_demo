# Phase 3: UX Polish - Research

**Researched:** 2026-05-13
**Domain:** Vuetify 4 UI components (v-progress-linear, v-snackbar-queue, v-chip) + @huggingface/transformers progress callback internals
**Confidence:** HIGH — all claims verified against installed library source or Context7 official documentation

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Model Download Progress (ASR-03)**
- D-01: Inline `v-progress-linear` inside the existing card, positioned where the "Loading model..." text currently is. Replaces the plain text with a progress bar plus percentage label (e.g., "Loading model... 64%").
- D-02: Overall percentage only — do NOT show individual file names. Worker `progress` events are aggregated into a single percentage.
- D-03: Same progress bar for cached loads — on subsequent visits when the model loads from cache, the progress bar still appears but fills instantly.

**Toast Behavior (UI-02)**
- D-04: Toasts supplement inline status texts — they do NOT replace them.
- D-05: Toasts appear at bottom center — standard Material Design position using `v-snackbar` with default bottom placement.
- D-06: All five events trigger toasts: recording started, recording stopped, transcription in progress, transcription complete, and errors.
- D-07: Non-error toasts auto-dismiss after 3 seconds. Error toasts should persist until dismissed (Claude's discretion on exact error behavior).

**Privacy Indicator (UI-03)**
- D-08: A `v-chip` inside the card, positioned at the bottom of the card content area. Always visible from the moment the app loads.
- D-09: Chip text: "Private — no data leaves your device". Paired with a shield or lock icon (e.g., `mdi-shield-check` or `mdi-lock`).

### Claude's Discretion
- Toast icon and color per event type (success green for completion, info blue for status, error red for failures)
- Toast stacking behavior when multiple events fire quickly
- Privacy chip styling (outlined vs tonal, size, exact icon choice)
- Error toast dismiss behavior (require close button vs auto-dismiss with longer timeout)

### Deferred Ideas (OUT OF SCOPE)
None — discussion stayed within phase scope.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| ASR-03 | Model download progress shown on first load; model cached after download | Progress callback event structure documented in §Architecture Patterns; caching behavior documented in §Model Caching |
| UI-02 | Status toasts for recording start/stop, transcription start/complete, errors | `v-snackbar-queue` API documented with per-item color and timeout; queue push pattern in §Code Examples |
| UI-03 | Visible indicator confirms no audio sent externally | `v-chip` with `mdi-shield-check` icon documented in §Architecture Patterns |
</phase_requirements>

---

## Summary

Phase 3 adds three UX layers on top of the completed Phase 2 Whisper integration: a download progress bar, status toasts, and a privacy indicator chip. All three are purely additive changes to `HomeView.vue` — no new files are needed and no existing logic changes.

The `@huggingface/transformers` library (v4.2.0, installed) already emits a rich set of progress events through the `progress_callback` parameter. The worker already passes these through via `self.postMessage(x)`. Phase 3 only needs `HomeView.vue` to react to them. The critical finding is that the library also emits a `progress_total` synthetic event that aggregates across all files — this is the single number to bind to the progress bar, requiring no custom aggregation logic.

The installed Vuetify version is 4.0.7. `VSnackbarQueue` ships in Vuetify 4 core (verified in node_modules). It accepts either strings or objects as queue items, allowing per-item `color` and `timeout` values. This is the right component for D-06's five distinct toast types. `VProgressLinear` uses `model-value` (0–100 range with `max` defaulting to 100). `VChip` supports `variant="tonal"` with any icon placed inside using `<v-icon start>`.

**Primary recommendation:** Handle the `progress_total` event (status field value: `'progress_total'`) in `handleWorkerMessage` to update a `downloadProgress` ref (0–100). Use `v-snackbar-queue` bound to a reactive array for all toasts, pushing objects with per-item `color` and `timeout`. Add a static `v-chip` with `variant="tonal"` and `color="success"` at the bottom of `v-card-text`.

---

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Progress event aggregation | Web Worker | — | Worker is the source of `progress_total` events; aggregation already done by the library's `DefaultProgressCallback` |
| Progress bar display | Frontend (HomeView.vue) | — | Reactive ref bound to `v-progress-linear`; no server involvement |
| Toast queue management | Frontend (HomeView.vue) | — | Local reactive array; all triggers come from worker message handler and UI event handlers |
| Privacy chip | Frontend (HomeView.vue) | — | Static UI element, always visible |

---

## Standard Stack

### Core (already installed — Phase 3 adds zero new dependencies)

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| vuetify | 4.0.7 | UI components: v-progress-linear, v-snackbar-queue, v-chip | Already the project UI framework |
| @huggingface/transformers | 4.2.0 | Source of progress_callback events | Already the ASR engine |
| vue | 3.5.34 | Reactive refs, computed, v-if/v-show | Already the framework |

**No new npm installs required for Phase 3.**

---

## Architecture Patterns

### System Architecture Diagram

```
Worker progress_callback
  → self.postMessage(progressEvent)       [asr.worker.ts — already done]
    → handleWorkerMessage(event)          [HomeView.vue — Phase 3 adds cases]
      ├─ status='progress_total'  → downloadProgress.value = event.progress
      ├─ status='ready'           → (existing) + push toast "Model ready"  [optional, see note]
      ├─ status='initiate'        → (no-op, already fires before download)
      └─ status='done'            → (no-op, progress_total handles it)

Recording state changes (already in HomeView.vue)
  startRecording()  → isRecording=true   → push toast "Recording started"
  stopRecording()   → isRecording=false  → push toast "Recording stopped"
  worker 'complete' → transcript set     → push toast "Transcription complete"
  worker 'error'    → asrError set       → push toast(error, timeout=-1)
  worker 'run' sent → isTranscribing=true → push toast "Transcribing..."

Toast queue (reactive array in HomeView.vue)
  → <v-snackbar-queue v-model="toastQueue"> in template

Progress ref (downloadProgress: number 0–100)
  → <v-progress-linear :model-value="downloadProgress" v-if="isLoadingModel">

Privacy chip (static)
  → <v-chip variant="tonal" color="success"> always rendered
```

### Recommended Project Structure

No new files needed. All changes are in:
```
client/src/
├── views/
│   └── HomeView.vue      # All Phase 3 additions: state, template, handler cases
└── test-setup.ts         # Add VProgressLinear, VSnackbarQueue stubs if needed
```

### Pattern 1: `progress_total` Event Handling (ASR-03 key insight)

**What:** The library's `DefaultProgressCallback` wrapper emits a synthetic `progress_total` event that aggregates all per-file progress into a single overall percentage. The worker already posts these to the main thread via `self.postMessage(x)`.

**When to use:** This is the only event needed for D-02 (overall percentage, no file names).

The complete progress event type taxonomy emitted by `@huggingface/transformers` v4.2.0:

```typescript
// Source: node_modules/@huggingface/transformers/src/utils/core.js (verified)

// Fired once per file before download begins
{ status: 'initiate'; name: string; file: string }

// Fired once per file when download begins (separate from initiate)
{ status: 'download'; name: string; file: string }

// Fired repeatedly per file during download — per-file progress
{ status: 'progress'; name: string; file: string; progress: number; loaded: number; total: number }

// Fired repeatedly — AGGREGATE across all files (use this one)
{ status: 'progress_total'; name: string; progress: number; loaded: number; total: number; files: Record<string, { loaded: number; total: number }> }

// Fired once per file when complete
{ status: 'done'; name: string; file: string }

// Fired once by the library when pipeline is ready (NOT the worker's 'ready' — library-level)
{ status: 'ready'; task: string; model: string }
```

**Important naming conflict:** The library emits `{ status: 'ready', task, model }` during pipeline init. The worker also posts `{ status: 'ready', device }` after pipeline init completes. These are different events. The worker's `handleMessage` currently re-posts all progress events raw via `self.postMessage(x)`, so `HomeView.vue` will receive all of them. The handler must distinguish by checking for the presence of `device` field on the `ready` event to identify which is which, or filter by the `progress_total` status for the percentage update.

**Updated `WorkerOutMessage` type** (needs to be extended in `asr.worker.ts`):

```typescript
// Source: verified against node_modules/@huggingface/transformers/src/utils/core.js
export type WorkerOutMessage =
  | { status: 'initiate'; name: string; file: string }
  | { status: 'download'; name: string; file: string }
  | { status: 'progress'; name: string; file: string; progress: number; loaded: number; total: number }
  | { status: 'progress_total'; name: string; progress: number; loaded: number; total: number }
  | { status: 'done'; name: string; file: string }
  | { status: 'ready'; device: 'webgpu' | 'wasm' }      // worker's own ready signal
  | { status: 'complete'; text: string }
  | { status: 'error'; message: string }
```

**HomeView.vue handler addition:**

```typescript
// Source: derived from hub.js and core.js verified behavior
if (data.status === 'progress_total') {
  downloadProgress.value = Math.round((data as { status: 'progress_total'; progress: number }).progress)
  return
}
// initiate, download, done — no action needed
```

### Pattern 2: `v-snackbar-queue` Toast System (UI-02)

**What:** Vuetify 4.0.7 ships `VSnackbarQueue` in core (verified in node_modules). Queue items are pushed as objects; each item supports all `v-snackbar` props including `color` and `timeout`.

**Item object structure (verified against VSnackbarQueue.js in node_modules):**

```typescript
// Source: node_modules/vuetify/lib/components/VSnackbarQueue/VSnackbarQueue.js line 91-100
// Item can be a string (text only) or an object with snackbar props:
interface SnackbarQueueItem {
  text: string
  color?: string      // any Vuetify color token
  timeout?: number    // ms; -1 = no auto-dismiss
  // plus any other v-snackbar props
}
```

**Reactive state:**

```typescript
// Source: Context7 /vuetifyjs/vuetify snackbar patterns (verified)
import { ref } from 'vue'

interface ToastItem { text: string; color?: string; timeout?: number }
const toastQueue = ref<ToastItem[]>([])

function pushToast(text: string, color: string = 'info', timeout: number = 3000): void {
  toastQueue.value = [...toastQueue.value, { text, color, timeout }]
}
```

**Template:**

```html
<!-- Source: Context7 /vuetifyjs/vuetify VSnackbarQueue usage -->
<v-snackbar-queue
  v-model="toastQueue"
  location="bottom center"
  closable
/>
```

**Queue vs replace decision (Claude's discretion — D-06 subpoint):** Use `v-snackbar-queue` with default `displayStrategy="hold"` and `totalVisible="1"`. This shows one toast at a time and queues subsequent ones, preventing visual clutter when stop-recording and transcribing-in-progress fire within milliseconds. This is the correct choice for a customer demo.

**Toast event mapping (D-06 + Claude's discretion for colors/timeouts):**

| Event | Text | Color | Timeout |
|-------|------|-------|---------|
| Recording started | "Recording started" | `'info'` | 3000 |
| Recording stopped | "Recording stopped" | `'info'` | 3000 |
| Transcription in progress | "Transcribing..." | `'info'` | 3000 |
| Transcription complete | "Transcription complete" | `'success'` | 3000 |
| Error | error message string | `'error'` | `-1` (persistent, close button) |

Error toasts use `timeout: -1` (persistent until user dismisses). The `closable` prop on `v-snackbar-queue` adds a close button to all items.

### Pattern 3: `v-progress-linear` Determinate Progress Bar (ASR-03)

**What:** `VProgressLinear` with `model-value` prop accepts 0–100 (default `max` is 100, verified in VProgressLinear.js).

**Template pattern:**

```html
<!-- Source: verified against node_modules/vuetify/lib/components/VProgressLinear/VProgressLinear.js -->
<div v-if="isLoadingModel" class="w-100">
  <p class="text-body-2 text-medium-emphasis mb-1">
    Loading model{{ downloadProgress > 0 ? `... ${downloadProgress}%` : '...' }}
  </p>
  <v-progress-linear
    :model-value="downloadProgress"
    color="primary"
    bg-color="surface-variant"
    rounded
    height="6"
  />
</div>
```

**Reactive state needed:**

```typescript
const downloadProgress = ref<number>(0)
// Reset on each new load attempt:
// In toggleRecording() first-click path, before creating Worker:
//   downloadProgress.value = 0
```

**Cached load behavior (D-03):** On a cache hit, `@huggingface/transformers` still goes through the `readResponse` streaming path for non-Firefox browsers (verified in hub.js lines 366-415). The browser's Cache Storage returns a `Response` object that streams, so `progress` events still fire but very rapidly. `progress_total.progress` will jump from 0 to ~100 quickly. The progress bar appears and fills near-instantly — satisfying D-03's "consistent UX regardless of source" requirement with no special code needed.

**Firefox exception (verified in hub.js lines 367-383):** On Firefox + cache hit, the library skips streaming and fires a single final `progress` event at 100%. The `progress_total` wrapper will emit one `progress_total` at 100%. The progress bar will jump from 0 to 100 in one tick. Acceptable behavior.

### Pattern 4: `v-chip` Privacy Indicator (UI-03)

**What:** Static chip, always visible, no interactivity needed.

**Template:**

```html
<!-- Source: Context7 /vuetifyjs/vuetify VChip Slots (verified) -->
<v-chip
  color="success"
  variant="tonal"
  size="small"
  class="mt-2"
  prepend-icon="mdi-shield-check"
>
  Private — no data leaves your device
</v-chip>
```

**Styling rationale (Claude's discretion — D-08, D-09):**
- `variant="tonal"`: Soft background using lowered opacity of success color. More readable than `outlined` for ambient indicators.
- `color="success"`: Green reinforces the positive privacy message using MD3 token.
- `size="small"`: Fits naturally at the bottom of the card without competing with the main record button.
- `mdi-shield-check`: Shield with checkmark is the most semantically precise icon for "protected/private" messaging.

### Anti-Patterns to Avoid

- **Aggregating `progress` events manually:** Do not accumulate per-file `progress` events and compute an average. Use `progress_total` instead — the library does this correctly already, accounting for file sizes.
- **Setting `downloadProgress` on `initiate` or `download` events:** These carry no percentage. Only `progress` and `progress_total` carry the `progress` field.
- **Replacing `v-snackbar` individually:** Using a single `v-snackbar` with show/hide toggling causes rapid-fire events (stop-recording + transcribing) to race. Use `v-snackbar-queue` to serialize them.
- **Putting `v-snackbar-queue` inside `v-card`:** Snackbars render in the application overlay. Put `v-snackbar-queue` as a sibling of `v-main` in `App.vue` or directly in `HomeView.vue` at the template root alongside `v-main`. It will escape the card layout automatically.
- **Using `v-show` on `v-chip`:** The privacy chip is always visible (D-08). Do not conditionally hide it.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Multi-file progress aggregation | Custom accumulator computing weighted average across files | `progress_total` event from the library | Already computed correctly by `DefaultProgressCallback` with loaded/total bytes weighting |
| Toast queue sequencing | setTimeout-based replace pattern with single v-snackbar | `v-snackbar-queue` | Handles display timing, auto-dismiss, and queue ordering |
| Custom close button for error toasts | Extra template + boolean flag | `closable` prop on `v-snackbar-queue` | Built in, renders close button on all queue items |

**Key insight:** Both the progress aggregation and the toast queue are solved by installed libraries. Phase 3 is wiring work, not algorithm work.

---

## Model Caching Behavior

**Cache mechanism:** `@huggingface/transformers` in the browser uses the **Cache Storage API** (`caches.open(env.cacheKey)`). This is a persistent browser cache separate from HTTP cache. Default cache key is `'transformers-cache'` (from `env.cacheKey`). [VERIFIED: node_modules/@huggingface/transformers/src/utils/cache.js lines 47-59, env.js line 267]

**What is cached:** ONNX model files (encoder, decoder) are stored as `Response` objects in Cache Storage after first download. JSON config files are also cached.

**Subsequent loads:** The library checks Cache Storage on every load (`checkCachedResource`). On cache hit, `response` is a cached `Response` object. The `readResponse` streaming path is still used (non-Firefox), so `progress_total` events fire. They complete very quickly because memory reads are fast. [VERIFIED: hub.js lines 272-414]

**PipelineSingleton implication:** The worker's `PipelineSingleton.instance` is a module-level singleton. On a page reload, the singleton is null and `getInstance()` re-runs `init()`. The library checks Cache Storage and finds the files there. `progress_callback` fires during the cache read. The progress bar will appear and fill rapidly — consistent with D-03.

**No code changes needed in the worker** to support D-03. The behavior is automatic.

---

## Common Pitfalls

### Pitfall 1: `progress_total` Not Emitted When No Progress Callback Wrapper

**What goes wrong:** The `progress_total` event is emitted by `DefaultProgressCallback`, a wrapper class that the library applies around the user's callback. If the worker passes the raw callback directly to `pipeline()`, the wrapper is applied automatically inside the library. If something intercepts or replaces this wrapper, `progress_total` events disappear.

**Why it happens:** The current worker code passes `progress_callback` directly: `pipeline(..., { progress_callback })`. The library wraps it internally with `DefaultProgressCallback`. This is correct.

**How to avoid:** Do not pre-wrap the callback. Pass the raw callback to `pipeline()` options. The library wraps it.

**Warning signs:** `HomeView.vue` receives `progress` events (per-file) but never `progress_total`. Check whether `pipeline()` received the callback.

### Pitfall 2: TypeScript Type Gap on Progress Events

**What goes wrong:** The existing `WorkerOutMessage` type in `asr.worker.ts` does not include `progress_total`, `download`, or the library's `ready` variant. The worker passes raw progress objects via `self.postMessage(x)` — TypeScript does not type-check these against `WorkerOutMessage`. The `data` cast in `handleWorkerMessage` is `{ status: string; text?: string; message?: string }` — accessing `data.progress` on a `progress_total` event will be `undefined` unless the type is widened.

**How to avoid:** Extend `WorkerOutMessage` to include all event shapes. Widen the cast in `handleWorkerMessage` or use a type guard before accessing `progress`.

**Warning signs:** `downloadProgress` ref always stays at 0 even though events are firing. Console log the raw event data to verify the shape.

### Pitfall 3: `v-snackbar-queue` Must Not Be Inside `v-card`

**What goes wrong:** Placing `<v-snackbar-queue>` inside a `v-card-text` causes the snackbar to be constrained by the card's stacking context and `overflow: hidden`. It may not appear at the correct screen position or may be clipped.

**Why it happens:** Vuetify snackbars use fixed positioning relative to the viewport via a teleport/overlay mechanism. Placing them inside a bounded container can interfere with the overlay system.

**How to avoid:** Place `<v-snackbar-queue>` as a sibling of `<v-main>` in the `HomeView.vue` template root:

```html
<template>
  <v-main>...</v-main>
  <v-snackbar-queue v-model="toastQueue" ... />
</template>
```

**Warning signs:** Toasts appear inside the card, are clipped, or appear at wrong screen position.

### Pitfall 4: Model-Level `ready` vs Worker-Level `ready`

**What goes wrong:** The `@huggingface/transformers` library emits `{ status: 'ready', task, model }` during pipeline initialization (not after). The worker also posts `{ status: 'ready', device }` after the pipeline resolves. Both arrive via `handleWorkerMessage`. If `handleWorkerMessage` treats all `status === 'ready'` as the worker-ready signal, it will call `startRecording()` prematurely (before the model is actually ready).

**Why it happens:** The worker's `handleMessage` re-posts all progress events raw: `self.postMessage(x)`. This includes the library's own `{ status: 'ready' }` event.

**How to avoid:** Distinguish the two by checking the `device` field: `data.status === 'ready' && 'device' in data` identifies the worker's own ready signal. The library's `ready` event has `task` and `model` fields, not `device`. Add a guard in the `ready` handler:

```typescript
if (data.status === 'ready' && 'device' in data) {
  workerReady = true
  isLoadingModel.value = false
  void startRecording()
  return
}
// library's { status: 'ready', task, model } falls through to the
// progress_total / initiate / download / done no-op path
```

**Warning signs:** `startRecording()` is called before the model finishes loading; mic permission dialog appears before the progress bar completes.

### Pitfall 5: `downloadProgress` Not Reset Between Sessions

**What goes wrong:** If the user dismisses the app mid-load and re-opens (or if the page is reloaded), `downloadProgress` may start at a non-zero stale value. On cached loads that complete instantly, the bar may appear to "jump" from a previous value.

**How to avoid:** Reset `downloadProgress.value = 0` in the `toggleRecording()` first-click path before creating the Worker.

### Pitfall 6: VProgressLinear and VSnackbarQueue Need Stubs in Tests

**What goes wrong:** Vitest + jsdom does not support CSS variables or layout measurements. `VProgressLinear` uses `ResizeObserver` internally. `VSnackbarQueue` uses `IntersectionObserver` and portal/teleport mechanics. Mounting `HomeView.vue` without stubs for these will produce layout-related errors or warnings.

**How to avoid:** Add stubs to `test-setup.ts` following the existing pattern:

```typescript
VProgressLinear: {
  props: ['modelValue', 'color', 'indeterminate', 'rounded', 'height'],
  template: '<div class="v-progress-linear" :data-value="modelValue"></div>',
},
VSnackbarQueue: {
  props: ['modelValue'],
  emits: ['update:modelValue'],
  template: '<div class="v-snackbar-queue"></div>',
},
VChip: {
  props: ['color', 'variant', 'size', 'prependIcon'],
  template: '<div class="v-chip"><slot /></div>',
},
```

---

## Code Examples

### Complete `handleWorkerMessage` additions

```typescript
// Source: derived from verified @huggingface/transformers v4.2.0 event shapes (core.js, hub.js)
// Add these cases to the existing handleWorkerMessage function

function handleWorkerMessage(event: MessageEvent): void {
  const data = event.data as {
    status: string
    text?: string
    message?: string
    progress?: number
    device?: string
  }

  // Worker's own ready signal — has 'device' field (Phase 2 existing handler, updated guard)
  if (data.status === 'ready' && 'device' in data) {
    workerReady = true
    isLoadingModel.value = false
    pushToast('Recording started', 'info', 3000)  // fires after model loads + recording auto-starts
    void startRecording()
    return
  }

  // Library's aggregate progress event — use this for the progress bar
  if (data.status === 'progress_total') {
    downloadProgress.value = Math.round(data.progress ?? 0)
    return
  }

  // initiate, download, done, library-level ready — no action needed
  if (['initiate', 'download', 'done'].includes(data.status)) {
    return
  }
  if (data.status === 'ready' && !('device' in data)) {
    return  // library's { status: 'ready', task, model } — ignore
  }

  if (data.status === 'complete') {
    transcript.value = data.text ?? ''
    isTranscribing.value = false
    isTranscriptVisible.value = true
    asrError.value = ''
    pushToast('Transcription complete', 'success', 3000)
    return
  }

  if (data.status === 'error') {
    asrError.value = data.message ?? 'Unknown error'
    isTranscribing.value = false
    pushToast(data.message ?? 'An error occurred', 'error', -1)
    return
  }
}
```

### Toast triggers in recording functions

```typescript
// Source: Context7 /vuetifyjs/vuetify snackbar pattern + phase decisions D-06

// In startRecording(), after isRecording.value = true:
pushToast('Recording started', 'info', 3000)

// In stopRecording(), after isRecording.value = false (before onstop fires):
pushToast('Recording stopped', 'info', 3000)

// In stopRecording() onstop callback, after postMessage run:
pushToast('Transcribing...', 'info', 3000)
```

### New reactive state

```typescript
// Add to HomeView.vue <script setup>
const downloadProgress = ref<number>(0)

interface ToastItem { text: string; color?: string; timeout?: number }
const toastQueue = ref<ToastItem[]>([])

function pushToast(text: string, color: string = 'info', timeout: number = 3000): void {
  toastQueue.value = [...toastQueue.value, { text, color, timeout }]
}
```

### Reset download progress on first click

```typescript
// In toggleRecording(), in the !asrWorker branch, before new Worker(...):
downloadProgress.value = 0
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Manual per-file progress tracking | `progress_total` synthetic event (library-computed) | transformers.js v4.x | No custom aggregation logic needed |
| `VSnackbarQueue` in Labs | `VSnackbarQueue` in Vuetify 4 core | Vuetify 4 GA | Available without Labs import, no extra setup |
| Single `v-snackbar` with show/hide | `v-snackbar-queue` with array model | Vuetify 3.8+ / 4 | Clean queue semantics; no timeout race conditions |

---

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | The library's `progress_total` event fires for cache hits on non-Firefox browsers because cached `Response` objects are still streamed | Model Caching Behavior | If wrong, downloadProgress stays at 0 on cached loads; would need to set progress=100 on `done` event count reaching expected file count |
| A2 | `mdi-shield-check` is available in MDI icon set loaded by the project | Pattern 4 | Icon shows broken; swap to `mdi-lock` (also in standard MDI) |

---

## Open Questions

1. **Does `VSnackbarQueue` work in jsdom without full stubbing?**
   - What we know: `VProgressLinear` required no stub in Phase 2 tests since it was not used. `VSnackbarQueue` internally uses `ResizeObserver` and overlay mechanics.
   - What's unclear: Whether the existing `server.deps.inline: ['vuetify']` in vitest.config.ts is sufficient to run `VSnackbarQueue` in jsdom without crashing.
   - Recommendation: Stub `VSnackbarQueue` in `test-setup.ts` (see Pitfall 6). Test the reactive state (`toastQueue` array contents) directly rather than the rendered DOM output of snackbars.

2. **Do `progress_total` events fire on first worker load before any file downloads begin?**
   - What we know: `initiate` fires per file before download. `progress_total` is emitted inside `DefaultProgressCallback._call()` only when `status === 'progress'` arrives. Before any bytes are received, no `progress_total` fires.
   - What's unclear: This means `downloadProgress` stays at 0 until the first chunk of the first file arrives. The bar will appear at 0% briefly.
   - Recommendation: This is acceptable behavior and expected. The progress bar appearing at 0 then animating to 100 is correct. No code workaround needed.

---

## Environment Availability

Step 2.6: SKIPPED — Phase 3 is purely code/UI changes. No external tools, CLIs, runtimes, or services beyond what Phase 2 already verified.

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
| ASR-03 | `downloadProgress` updates when worker posts `progress_total` event | unit | `npx vitest run src/views/HomeView.test.ts -t "ASR-03"` | ❌ Wave 0 |
| ASR-03 | `v-progress-linear` is rendered when `isLoadingModel` is true | unit | `npx vitest run src/views/HomeView.test.ts -t "progress bar"` | ❌ Wave 0 |
| ASR-03 | `downloadProgress` resets to 0 on new worker creation | unit | `npx vitest run src/views/HomeView.test.ts -t "reset"` | ❌ Wave 0 |
| UI-02 | `toastQueue` receives item when recording starts | unit | `npx vitest run src/views/HomeView.test.ts -t "UI-02"` | ❌ Wave 0 |
| UI-02 | `toastQueue` receives item when recording stops | unit | `npx vitest run src/views/HomeView.test.ts -t "toast"` | ❌ Wave 0 |
| UI-02 | `toastQueue` receives item with `timeout=-1` when worker posts error | unit | `npx vitest run src/views/HomeView.test.ts -t "error toast"` | ❌ Wave 0 |
| UI-02 | `toastQueue` receives item when worker posts `complete` | unit | `npx vitest run src/views/HomeView.test.ts -t "complete toast"` | ❌ Wave 0 |
| UI-03 | `v-chip` element is rendered in initial state | unit | `npx vitest run src/views/HomeView.test.ts -t "UI-03"` | ❌ Wave 0 |
| UI-03 | `v-chip` text contains "Private" | unit | `npx vitest run src/views/HomeView.test.ts -t "privacy"` | ❌ Wave 0 |

### Sampling Rate

- **Per task commit:** `cd client && npx vitest run src/views/HomeView.test.ts`
- **Per wave merge:** `cd client && npx vitest run`
- **Phase gate:** Full suite green before `/gsd-verify-work`

### Wave 0 Gaps

All Phase 3 tests are new additions to the existing `HomeView.test.ts` file. No new test files need to be created.

- [ ] Add `ASR-03` describe block in `HomeView.test.ts` — covers progress bar rendering and `downloadProgress` ref updates
- [ ] Add `UI-02` describe block in `HomeView.test.ts` — covers `toastQueue` array contents after state transitions
- [ ] Add `UI-03` describe block in `HomeView.test.ts` — covers `v-chip` presence in rendered HTML
- [ ] Add `VProgressLinear`, `VSnackbarQueue`, `VChip` stubs in `test-setup.ts`

---

## Security Domain

Security enforcement: enabled (absent = enabled, per config).

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | No | No auth involved |
| V3 Session Management | No | No sessions |
| V4 Access Control | No | No access control decisions |
| V5 Input Validation | No | All data is worker-generated (no user text input added in Phase 3) |
| V6 Cryptography | No | No crypto operations |

### Known Threat Patterns for This Phase

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| XSS via error message toast | Tampering | Error message is sourced from `data.message` (worker string). Vuetify renders via Vue's text interpolation — not innerHTML. Auto-escaped. No mitigation needed. |

Phase 3 has no meaningful security surface. The privacy chip text is static. Toast text comes from controlled sources (worker messages and hardcoded strings). No new inputs, no network calls, no auth.

---

## Sources

### Primary (HIGH confidence)

- `node_modules/@huggingface/transformers/src/utils/core.js` — `DefaultProgressCallback`, `ProgressInfo` typedef, all event shapes with field names
- `node_modules/@huggingface/transformers/src/utils/hub.js` — `loadResourceFile()`, cache hit path, `dispatchCallback` calls, `status: 'initiate'`/`'download'`/`'done'` dispatch locations, Firefox cache exception
- `node_modules/@huggingface/transformers/src/utils/cache.js` — `getCache()`, `caches.open(env.cacheKey)`, Cache Storage API usage
- `node_modules/vuetify/lib/components/VSnackbarQueue/VSnackbarQueue.js` — `makeVSnackbarQueueProps`, item parsing (string vs object), `displayStrategy: 'hold'`, `totalVisible: 1`
- `node_modules/vuetify/lib/components/VSnackbar/VSnackbar.js` — `timeout: { default: 5000 }`, `location: 'bottom'`
- `node_modules/vuetify/lib/components/VProgressLinear/VProgressLinear.js` — `modelValue`, `max: { default: 100 }`, `height: { default: 4 }`
- `client/src/views/HomeView.vue` — current structure, `handleWorkerMessage` dispatch, existing refs
- `client/src/workers/asr.worker.ts` — `WorkerOutMessage` type, `self.postMessage(x)` raw passthrough

### Secondary (MEDIUM confidence)

- Context7 `/vuetifyjs/vuetify` — snackbar toast pattern with `reactive()`, VChip slots and icon usage with `<v-icon start>`, VProgressLinear usage with `model-value` and `color`
- Context7 `/jms301/vuetify-examples-md` — `v-snackbar-queue` with per-item color object items

### Tertiary (LOW confidence)

None.

---

## Metadata

**Confidence breakdown:**
- Progress callback event shapes: HIGH — verified in installed library source
- VSnackbarQueue item format and queue semantics: HIGH — verified in installed library source
- VProgressLinear props: HIGH — verified in installed library source
- Model caching behavior: HIGH — verified in hub.js source
- Test stub patterns: HIGH — matches established project pattern in test-setup.ts

**Research date:** 2026-05-13
**Valid until:** 2026-08-13 (stable libraries; transformers.js updates frequently but event shape is stable)
