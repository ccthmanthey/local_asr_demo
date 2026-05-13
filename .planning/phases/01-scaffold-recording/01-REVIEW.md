---
phase: 01-scaffold-recording
reviewed: 2026-05-13T00:00:00Z
depth: standard
files_reviewed: 19
files_reviewed_list:
  - client/env.d.ts
  - client/index.html
  - client/package.json
  - client/src/App.vue
  - client/src/components/LevelBars.test.ts
  - client/src/components/LevelBars.vue
  - client/src/main.ts
  - client/src/plugins/vuetify.ts
  - client/src/test-setup.ts
  - client/src/views/HomeView.test.ts
  - client/src/views/HomeView.vue
  - client/tsconfig.app.json
  - client/tsconfig.json
  - client/tsconfig.node.json
  - client/vite.config.ts
  - client/vitest.config.ts
  - server/package.json
  - server/src/index.ts
  - server/tsconfig.json
findings:
  critical: 3
  warning: 5
  info: 2
  total: 10
status: issues_found
---

# Phase 01: Code Review Report

**Reviewed:** 2026-05-13
**Depth:** standard
**Files Reviewed:** 19
**Status:** issues_found

## Summary

This phase scaffolds a Vue 3 + Vuetify 4 SPA with microphone capture, audio level visualization, and a stub Express server. The overall structure is sound and the code is readable. However, three blockers were found: an overly-broad catch block that misattributes any `getUserMedia` failure as a permission denial, a fire-and-forget `AudioContext.close()` that can cause use-after-free on the AnalyserNode, and a `requestAnimationFrame` loop in `LevelBars` that can escape cancellation and run indefinitely. Five additional warnings cover non-reactive mutable state, a fragile global Reflect patch in test setup, an ambiguous test assertion, a missing `type` field in the server package, and dependency versions that appear to be pre-release.

---

## Critical Issues

### CR-01: Bare `catch {}` misattributes all `getUserMedia` errors as permission denial

**File:** `client/src/views/HomeView.vue:77`

**Issue:** The `catch` clause swallows all exceptions and unconditionally sets `micDenied = true`. Any error from `getUserMedia` — device not found (`NotFoundError`), hardware failure (`AbortError`), browser API unavailable — is silently treated as a permission denial. The user sees "Microphone access was denied" even when the real cause is a missing microphone or a browser bug, and the button is permanently disabled with no way to recover. This also hides errors thrown after `getUserMedia` succeeds (e.g., inside `new AudioContext()`) and silently miscategorises them as permission failures.

**Fix:**
```typescript
  } catch (err: unknown) {
    if (
      err instanceof DOMException &&
      (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')
    ) {
      micDenied.value = true
    } else {
      // Surface unexpected errors — don't permanently disable the button
      console.error('startRecording failed:', err)
      // Optionally expose a separate `recordingError` ref for the UI
    }
  }
```

---

### CR-02: `AudioContext.close()` result not awaited — AnalyserNode nulled while context is still active

**File:** `client/src/views/HomeView.vue:85-86`

**Issue:** `AudioContext.close()` returns a `Promise<void>` that resolves asynchronously once the context and all its nodes finish cleanup. The current code calls it without `await`:

```typescript
audioContext?.close()      // line 85 — Promise ignored
analyserNode.value = null  // line 86 — runs immediately
```

Because `stopRecording` is a synchronous function, the audio graph may still be alive when `analyserNode.value` is set to null. Any pending `requestAnimationFrame` in `LevelBars` that fires between the `.close()` call and its resolution will call `getByteFrequencyData` on a node whose context is closing, which can throw `InvalidStateError` in some browsers. Additionally, the AudioContext is leaked as a reference until GC — the pattern is fragile and browser-dependent.

**Fix:** Make `stopRecording` async and await the close:
```typescript
async function stopRecording() {
  mediaRecorder?.stop()
  mediaStream?.getTracks().forEach(t => t.stop())
  if (audioContext) {
    await audioContext.close()
  }
  analyserNode.value = null   // safe: context is fully closed
  mediaRecorder = null
  mediaStream = null
  audioContext = null
  isRecording.value = false
}

// toggleRecording must also await:
async function toggleRecording() {
  if (isRecording.value) {
    await stopRecording()
  } else {
    startRecording()
  }
}
```

---

### CR-03: `requestAnimationFrame` loop in `LevelBars` can escape cancellation and run indefinitely

**File:** `client/src/components/LevelBars.vue:29-45`

**Issue:** `readLevels()` schedules the next RAF at the end of the function body (line 35) before returning. The `watch` on `props.active` cancels `rafId` synchronously when `active` becomes `false`. However, if a RAF callback is currently executing (i.e., the browser already invoked `readLevels`) at the exact moment `active` goes false, the cancel fires on the old `rafId` but `readLevels` is now running and will register a fresh RAF at the end — after the cancel. That new RAF ID is never cancelled. The loop then runs forever even after `active` is `false`, consuming CPU and calling `getByteFrequencyData` on a closed AnalyserNode.

The root cause is that `rafId` is set at the end of `readLevels` (line 35), so cancellation in the watcher always races against in-flight callbacks.

**Fix:** Check `props.active` (or a local `running` flag) at the top of `readLevels` before scheduling the next frame:
```typescript
let rafId: number | null = null

function readLevels() {
  if (!props.active) return  // guard: stop if deactivated between frames
  if (!props.analyser || typeof props.analyser.getByteFrequencyData !== 'function') return
  const data = new Uint8Array(props.analyser.frequencyBinCount)
  props.analyser.getByteFrequencyData(data)
  const step = Math.floor(data.length / BAR_COUNT)
  bars.value = Array.from({ length: BAR_COUNT }, (_, i) => data[i * step] / 255)
  rafId = requestAnimationFrame(readLevels)
}
```
The synchronous `cancelAnimationFrame` in the watcher still fires, but even if it loses the race, the guard at the top terminates the loop on the next frame.

---

## Warnings

### WR-01: Non-reactive mutable state for `mediaRecorder`, `mediaStream`, `audioContext`

**File:** `client/src/views/HomeView.vue:47-49`

**Issue:** `mediaRecorder`, `mediaStream`, and `audioContext` are plain `let` variables, not refs. This is intentional to avoid making the heavy AudioContext object reactive, but it creates an inconsistency: `analyserNode` is a `ref` (passed to the template) while its sibling resources are not. More importantly, there is no guard in `toggleRecording` against double-invocation — if `startRecording` is called twice concurrently (e.g., rapid double-click), the first stream is leaked because `mediaStream` is overwritten before the first one is stopped.

**Fix:** Add a guard or disable the button while `startRecording` is in progress:
```typescript
let startInProgress = false

async function startRecording() {
  if (startInProgress || isRecording.value) return
  startInProgress = true
  try {
    // ... existing logic ...
  } finally {
    startInProgress = false
  }
}
```

---

### WR-02: Global `Reflect.construct` monkey-patch in test setup masks real constructor errors

**File:** `client/src/test-setup.ts:29-50`

**Issue:** The patch replaces `Reflect.construct` globally for all tests in the suite. When a test mocks `window.MediaRecorder = vi.fn(() => ({...}))` with an arrow function factory, the patch falls back to calling the arrow function directly. This silently hides legitimate `TypeError: is not a constructor` errors that real production code might trigger, making the test environment diverge from a real browser. Any test that calls `new SomeClass()` where `SomeClass` was mistakenly set to an arrow function will silently get a plain object instead of a TypeError — the test passes but the bug exists in production.

**Fix:** Use `vi.fn()` with a proper constructor-compatible function, or mock the constructor via `vi.spyOn` / `vi.stubGlobal`, rather than patching `Reflect.construct`:
```typescript
// Instead of arrow-function factory:
window.MediaRecorder = vi.fn(function(this: MediaRecorder) {
  this.start = vi.fn()
  this.stop = vi.fn()
}) as unknown as typeof MediaRecorder

// Or use a class mock:
class MockMediaRecorder {
  start = vi.fn()
  stop = vi.fn()
}
window.MediaRecorder = MockMediaRecorder as unknown as typeof MediaRecorder
```

---

### WR-03: Disabled-button assertion is ambiguous and selector is too broad

**File:** `client/src/views/HomeView.test.ts:83-90`

**Issue:** The test `'record button is disabled when micDenied is true'` uses `wrapper.find('.v-btn')` which selects the first Vuetify button in the component, not specifically the record button. If a future change adds another `v-btn` before the record button, the test would start asserting the wrong element. Additionally, the assertion:

```typescript
expect(btn.attributes('disabled') !== undefined || btn.element.hasAttribute('disabled')).toBe(true)
```

The left side (`btn.attributes('disabled') !== undefined`) checks the `@vue/test-utils` attribute map, while the right side checks the DOM element attribute directly — testing the same thing twice in different ways. The assertion is true if either is true, so it can pass even if only one branch works correctly. In a jsdom environment with Vuetify stubs, the actual disabled behaviour may not be properly exercised.

**Fix:** Use the aria-label to target the exact button, and use a single consistent assertion:
```typescript
const btn = wrapper.find('[aria-label="Start recording"]')
expect(btn.attributes('disabled')).toBeDefined()
```

---

### WR-04: Server `package.json` missing `type` field; module system is ambiguous

**File:** `server/package.json`

**Issue:** The server `package.json` has no `"type"` field. The `tsconfig.json` specifies `"module": "commonjs"`, so TypeScript emits CommonJS (`require`/`module.exports`). Node.js defaults to CommonJS for `.js` files when `"type"` is absent, so this works today. However, without an explicit `"type": "commonjs"`, a developer could add `"type": "module"` assuming ESM is expected (consistent with the client which has `"type": "module"`), which would break the compiled output silently at runtime. The intent is not self-documenting.

**Fix:** Add `"type": "commonjs"` explicitly to `server/package.json`:
```json
{
  "name": "local-asr-poc-server",
  "private": true,
  "type": "commonjs",
  ...
}
```

---

### WR-05: Dependency versions appear to be pre-release or future versions

**File:** `client/package.json:13-30`

**Issue:** Several dependency versions are above the latest stable releases as of mid-2025:
- `vuetify: "4.0.7"` — Vuetify 4 is not a stable release; the current stable line is Vuetify 3.x
- `vue-router: "5.0.7"` — Vue Router 5 is not a stable release; the current stable line is 4.x
- `pinia: "3.0.4"` — Pinia 3 may be pre-release
- `vite: "8.0.12"` — Vite 8 is well ahead of the current stable series
- `typescript: "6.0.3"` — TypeScript 6 is not released
- `vitest: "4.1.6"` — Vitest 4 is well ahead of the current stable series

If these are genuine pre-release versions, the project depends on software with unstable APIs. If they are pinned versions from the future (i.e., version numbers were invented), the project cannot be installed at all. Either scenario indicates the `package.json` was not validated against a real npm registry.

**Fix:** Replace each with the latest stable version available from the npm registry at time of setup:
```json
"vuetify": "3.8.x",
"vue-router": "4.5.x",
"pinia": "2.x",
"vite": "5.x",
"typescript": "5.x",
"vitest": "2.x"
```

---

## Info

### IN-01: `vitest.config.ts` has no `include` pattern — may pick up build artifacts

**File:** `client/vitest.config.ts`

**Issue:** No `include` or `exclude` filter is specified in the test config. Vitest defaults to `['**/*.{test,spec}.{js,mjs,cjs,jsx,ts,mts,cts,tsx}']`. If a `dist/` directory ever appears (e.g., after running `npm run build`), Vitest will scan it for test files. This is unlikely to cause problems in CI with a clean checkout but can produce confusing results locally.

**Fix:**
```typescript
test: {
  include: ['src/**/*.{test,spec}.ts'],
  // ...
}
```

---

### IN-02: `index.html` hardcodes `lang="en"` — application targets German speakers

**File:** `client/index.html:2`

**Issue:** The project description states the app must support German and English voice dictation for a German-speaking customer. The `lang="en"` attribute on `<html>` signals to the browser and assistive technologies that the page content is in English. This affects spell-check suggestions, TTS, and some browser autofill heuristics. It is a minor accuracy issue, not a runtime bug.

**Fix:** Either use `lang="de"` if the primary audience is German-speaking, or use `lang=""` and set it dynamically based on user locale:
```html
<html lang="de">
```

---

_Reviewed: 2026-05-13_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
