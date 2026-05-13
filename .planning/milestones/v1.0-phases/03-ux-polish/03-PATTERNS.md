# Phase 3: UX Polish - Pattern Map

**Mapped:** 2026-05-13
**Files analyzed:** 4
**Analogs found:** 4 / 4

---

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `client/src/views/HomeView.vue` | component (view) | event-driven (worker messages + user actions) | `client/src/views/HomeView.vue` (self — additive extension) | exact |
| `client/src/workers/asr.worker.ts` | worker / service | event-driven (postMessage in/out) | `client/src/workers/asr.worker.ts` (self — type extension only) | exact |
| `client/src/test-setup.ts` | test config | — | `client/src/test-setup.ts` (self — additive stub entries) | exact |
| `client/src/views/__tests__/HomeView.test.ts` | test | — | `client/src/views/HomeView.test.ts` (same file — additive describe blocks) | exact |

> Note: All four targets are extensions of existing files. There are no net-new files in Phase 3. The "analog" in every case is the existing file itself, read below to extract the precise patterns each addition must conform to.

---

## Pattern Assignments

### `client/src/views/HomeView.vue` — additive changes

**Analog:** `client/src/views/HomeView.vue` (the file being modified)

**Imports pattern** (lines 62–63) — new imports must follow the same named-import style, no default imports from vue or component files:
```typescript
import { ref, computed } from 'vue'
import LevelBars from '../components/LevelBars.vue'
```
Phase 3 adds no new module imports; only new `ref` declarations in the existing `<script setup>` block.

**Reactive state pattern** (lines 66–73) — all reactive state uses `ref<T>()` with explicit generic type, grouped under the `// ── Reactive state ──` comment banner:
```typescript
const isRecording = ref<boolean>(false)
const isLoadingModel = ref<boolean>(false)
const transcript = ref<string>('')
const asrError = ref<string>('')
```
New refs for Phase 3 follow this exact style:
```typescript
const downloadProgress = ref<number>(0)

interface ToastItem { text: string; color?: string; timeout?: number }
const toastQueue = ref<ToastItem[]>([])
```

**Worker message handler dispatch pattern** (lines 125–150) — handler uses `if/return` guards (not switch), casts `event.data` once at the top, then dispatches on `data.status`:
```typescript
function handleWorkerMessage(event: MessageEvent): void {
  const data = event.data as { status: string; text?: string; message?: string }

  if (data.status === 'ready') { ... return }
  if (data.status === 'complete') { ... return }
  if (data.status === 'error') { ... return }
  // fall-through comment for ignored events
}
```
Phase 3 must widen the cast type and add new guards BEFORE the existing `complete` and `error` guards:
```typescript
// Updated cast — widen to include progress fields and device discriminant:
const data = event.data as {
  status: string
  text?: string
  message?: string
  progress?: number
  device?: string
}

// Guard for worker's own ready (has 'device') vs library's ready (has 'task'):
if (data.status === 'ready' && 'device' in data) {
  workerReady = true
  isLoadingModel.value = false
  void startRecording()
  return
}

// Aggregate progress — only event needed for the progress bar:
if (data.status === 'progress_total') {
  downloadProgress.value = Math.round(data.progress ?? 0)
  return
}

// Library-level events requiring no action:
if (['initiate', 'download', 'done'].includes(data.status)) { return }
if (data.status === 'ready' && !('device' in data)) { return }
```

**Error handling pattern** (lines 181–192 in `startRecording`) — errors caught with `err instanceof DOMException` for expected errors; unknown errors logged with `console.error`. ASR errors set a string ref, not thrown:
```typescript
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
Toast push on error follows the same ref-mutation style (no thrown errors):
```typescript
if (data.status === 'error') {
  asrError.value = data.message ?? 'Unknown error'
  isTranscribing.value = false
  pushToast(data.message ?? 'An error occurred', 'error', -1)
  return
}
```

**Toast helper function** — utility functions are defined in the script with plain `function` declarations (not const arrow functions), consistent with `blobToFloat32Array`, `handleWorkerMessage`, `startRecording`, `stopRecording`, `toggleRecording`:
```typescript
function pushToast(text: string, color: string = 'info', timeout: number = 3000): void {
  toastQueue.value = [...toastQueue.value, { text, color, timeout }]
}
```

**Toast triggers in recording functions** — calls inserted after the corresponding `ref.value` state mutation (mirrors how `isRecording.value = true` is set then the side-effect follows):
```typescript
// In startRecording(), after isRecording.value = true:
pushToast('Recording started', 'info', 3000)

// In stopRecording(), after isRecording.value = false (before onstop fires):
pushToast('Recording stopped', 'info', 3000)

// In stopRecording() onstop callback, after asrWorker.postMessage({ type: 'run', ... }):
pushToast('Transcribing...', 'info', 3000)
```

**downloadProgress reset** — in `toggleRecording()`, the `!asrWorker` branch (lines 237–244) resets progress before creating the Worker, following the same pattern as `isLoadingModel.value = true`:
```typescript
// toggleRecording(), !asrWorker branch:
downloadProgress.value = 0          // reset before new Worker
asrWorker = new Worker(...)
asrWorker.onmessage = handleWorkerMessage
asrWorker.postMessage({ type: 'load' })
isLoadingModel.value = true
```

**Template — `v-progress-linear`** — replaces the plain `<p v-if="isLoadingModel">` text (line 11). Positioned in `v-card-text` in the same slot where loading text currently lives. Follows the surrounding `v-if`/`v-show` pattern used on lines 10–12:
```html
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
Color tokens (`primary`, `surface-variant`) match the project convention in `LevelBars.vue` (lines 65, 69) which uses `rgb(var(--v-theme-primary))` and `rgb(var(--v-theme-surface-variant))`.

**Template — `v-chip` privacy indicator** — placed as the last child of `v-card-text` (after `v-textarea`), always rendered (no `v-if`/`v-show`), following the "always visible from app load" requirement (D-08):
```html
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

**Template — `v-snackbar-queue`** — placed as a sibling of `<v-main>` at the template root (NOT inside `v-card`), matching the existing template structure where `<v-main>` is the only root child (line 2). The queue must be outside `v-main` to avoid overlay clipping:
```html
<template>
  <v-main>
    ...
  </v-main>
  <v-snackbar-queue
    v-model="toastQueue"
    location="bottom center"
    closable
  />
</template>
```

---

### `client/src/workers/asr.worker.ts` — type extension only

**Analog:** `client/src/workers/asr.worker.ts` (the file being modified)

**`WorkerOutMessage` union type pattern** (lines 13–19) — each variant is a discriminated union member on `status`, one per line, with inline field types:
```typescript
export type WorkerOutMessage =
  | { status: 'initiate'; file: string }
  | { status: 'progress'; progress: number }
  | { status: 'done' }
  | { status: 'ready'; device: 'webgpu' | 'wasm' }
  | { status: 'complete'; text: string }
  | { status: 'error'; message: string }
```
Phase 3 extends this union to match all event shapes the library actually emits. New members follow the same style:
```typescript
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
The worker's `self.postMessage(x)` passthrough (line 69) remains unchanged — it already passes the raw library event objects. No logic changes needed.

---

### `client/src/test-setup.ts` — additive stub entries

**Analog:** `client/src/test-setup.ts` (the file being modified)

**Stub pattern** (lines 7–29) — each stub is an object under `config.global.stubs` with a `props` array, optional `emits` array, and a `template` string that renders a semantic class and data attributes for test querying. Comments explain WHY the stub is needed:
```typescript
config.global.stubs = {
  VMain: { template: '<div class="v-main"><slot /></div>' },

  VAlert: {
    props: ['type', 'variant', 'prominent'],
    template: '<div class="v-alert" :type="type" role="alert"><slot /></div>',
  },

  VTextarea: {
    props: ['modelValue', 'readonly', 'autoGrow', 'rows', 'variant', 'label'],
    template: '<textarea class="v-textarea" :value="modelValue" :readonly="readonly || undefined" :aria-label="label"></textarea>',
  },
}
```
Phase 3 adds three new stubs following the identical pattern. The `data-value` attribute on `VProgressLinear` allows test assertions on the bound value without DOM measurement:
```typescript
VProgressLinear: {
  props: ['modelValue', 'color', 'bgColor', 'indeterminate', 'rounded', 'height'],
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

### `client/src/views/HomeView.test.ts` — additive describe blocks

**Analog:** `client/src/views/HomeView.test.ts` (the file being modified)

**Describe block structure** (lines 14–277) — each block follows:
1. Named with the requirement ID (e.g., `'AUDIO-01: record toggle'`)
2. `beforeEach` sets up fakes (Worker mock, stream mock) using `vi.fn(function() { return fake })`
3. `afterEach(() => { vi.restoreAllMocks() })` — present in blocks that stub globals
4. Individual `it` tests use `(wrapper.vm as { ref: type }).ref` to access internal state
5. `await wrapper.vm.$nextTick()` after any state mutation
6. `await new Promise((resolve) => setTimeout(resolve, 0))` after async operations that must complete before assertion

**Worker mock pattern** (lines 19–32 and 160–172) — reused across all describe blocks:
```typescript
type FakeWorker = {
  postMessage: ReturnType<typeof vi.fn>
  onmessage: ((e: MessageEvent) => void) | null
  terminate: ReturnType<typeof vi.fn>
}

let fakeWorker: FakeWorker
beforeEach(() => {
  fakeWorker = { postMessage: vi.fn(), onmessage: null, terminate: vi.fn() }
  window.Worker = vi.fn(function () { return fakeWorker }) as unknown as typeof Worker
})
```

**Simulating worker messages** (lines 56–59, 94–96, 244–247) — dispatch via `fakeWorker.onmessage(new MessageEvent(...))`:
```typescript
if (fakeWorker.onmessage) {
  fakeWorker.onmessage(new MessageEvent('message', { data: { status: 'progress_total', progress: 64 } }))
}
await wrapper.vm.$nextTick()
```

**Reactive ref assertion pattern** (lines 101, 128) — typecast to access internal refs from test:
```typescript
expect((wrapper.vm as { downloadProgress: number }).downloadProgress).toBe(64)
expect((wrapper.vm as { toastQueue: unknown[] }).toastQueue).toHaveLength(1)
```

**HTML presence assertions** (lines 375, 393) — used for template elements; prefer `wrapper.html().toContain(...)` for text content, `wrapper.find('.class').exists()` for element presence:
```typescript
expect(wrapper.html()).toContain('Private')
expect(wrapper.find('.v-chip').exists()).toBe(true)
expect(wrapper.find('.v-progress-linear').exists()).toBe(true)
```

**New describe blocks for Phase 3** follow this naming convention:
- `'ASR-03: model download progress'`
- `'UI-02: status toasts'`
- `'UI-03: privacy indicator'`

---

## Shared Patterns

### MD3 Color Token Usage
**Source:** `client/src/components/LevelBars.vue` lines 65, 69; `client/src/views/HomeView.vue` lines 18, 25–40
**Apply to:** All new Vuetify component props in Phase 3 (`v-progress-linear`, `v-chip`, toast `color` fields)

Use Vuetify MD3 semantic color tokens as string values, not raw hex:
```typescript
color="primary"        // brand #00c9ec, defined in vuetify.ts
color="success"        // green — for privacy chip and completion toasts
color="error"          // red — for error toasts
color="info"           // blue — for status toasts (recording start/stop, transcribing)
bg-color="surface-variant"  // muted background for progress bar track
```
Never use `#00c9ec` or other hex values directly in component props.

### TypeScript Strict Mode Cast Pattern
**Source:** `client/src/views/HomeView.vue` line 126; `client/src/workers/asr.worker.test.ts` line 33
**Apply to:** All event data casts in `handleWorkerMessage` and all `wrapper.vm` accesses in tests

Cast with `as` rather than type guards when the shape is known from context. Use `??` for optional fields:
```typescript
const data = event.data as { status: string; text?: string; message?: string; progress?: number; device?: string }
// Access with null-coalescing:
downloadProgress.value = Math.round(data.progress ?? 0)
```

### `v-if` Conditional Rendering Pattern
**Source:** `client/src/views/HomeView.vue` lines 10–12, 25–33, 35–41, 43–52
**Apply to:** `v-progress-linear` wrapper div

All conditional elements use `v-if` on boolean refs (not `v-show` except for `v-textarea` which uses `v-show` to preserve layout). The progress bar wrapper uses `v-if="isLoadingModel"` consistent with the existing `v-if="isRecording"` / `v-if="isLoadingModel"` / `v-if="isTranscribing"` inline text pattern.

---

## No Analog Found

All Phase 3 files have exact analogs (themselves). No files require falling back to RESEARCH.md patterns alone — however the RESEARCH.md pattern excerpts for `v-progress-linear`, `v-snackbar-queue`, and `v-chip` are high-confidence verified patterns and should be used as-is for the new template blocks, since no prior usage of these three Vuetify components exists in the codebase yet.

| File | Role | Data Flow | Reason |
|------|------|-----------|--------|
| — | — | — | All files have exact analogs |

The three Vuetify components being added (`VProgressLinear`, `VSnackbarQueue`, `VChip`) have no existing usage in the project. Use the verified patterns from RESEARCH.md §Architecture Patterns directly.

---

## Metadata

**Analog search scope:** `client/src/` — all `.vue`, `.ts` files
**Files scanned:** 10 (App.vue, HomeView.vue, HomeView.test.ts, LevelBars.vue, LevelBars.test.ts, asr.worker.ts, asr.worker.test.ts, test-setup.ts, main.ts, plugins/vuetify.ts)
**Pattern extraction date:** 2026-05-13
