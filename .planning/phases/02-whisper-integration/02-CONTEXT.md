# Phase 2: Whisper Integration - Context

**Gathered:** 2026-05-13
**Status:** Ready for planning

<domain>
## Phase Boundary

Full end-to-end ASR flow: user presses stop → audio blob is sent to a Web Worker running `@huggingface/transformers` Whisper → transcribed text (German or English) appears in a read-only textarea inside the existing card. The UI remains responsive throughout (inference is off the main thread).

Requirements: ASR-01 (in-browser Whisper via Web Worker), ASR-02 (multilingual auto-detect), UI-01 (transcript label)

</domain>

<decisions>
## Implementation Decisions

### Library
- **D-01:** Use `@huggingface/transformers` — NOT `@xenova/transformers`. The latter is deprecated; the Hugging Face package is its successor and the correct choice going forward.

### Transcript Display (UI-01)
- **D-02:** Transcript appears inside the existing card (`v-card`), below the record button — same card as the level bars and recording controls.
- **D-03:** Use a read-only `v-textarea` with `auto-grow` and `readonly` attributes. User can select and copy the text.
- **D-04:** The textarea is hidden until transcription completes. On first load the card shows no transcript area. After the first successful transcription it appears (and stays visible for subsequent recordings).

### Model Load Timing (ASR-01)
- **D-05:** Lazy initialization — the Web Worker and model load when the user clicks the record button for the first time, not on page startup.
- **D-06:** Recording does NOT start until the model has finished loading. Once the model is ready, recording starts automatically (no second click required from the user).
- **D-07:** Model is cached by `@huggingface/transformers` (IndexedDB / Cache API) after first download — subsequent sessions skip the download.

### Transcription In-Progress State (Phase 2 baseline)
- **D-08:** Record button is disabled during transcription (prevents double-triggering).
- **D-09:** A short status text ("Transcribing...") appears below the button while processing — same pattern as the existing "Listening..." text used during recording. Phase 3 will replace/supplement this with full toast notifications.

### Language Detection (ASR-02)
- **D-10:** Auto-detect only — no manual language selector. `@huggingface/transformers` Whisper multilingual model handles German and English without explicit `language` param.

### Claude's Discretion
- Audio format conversion: MediaRecorder outputs webm/ogg; Whisper expects 16kHz mono PCM float32. The conversion approach (decodeAudioData in the worker) is a technical implementation detail — Claude decides.
- Worker communication protocol: Vite-native worker (`new Worker(new URL('./worker.ts', import.meta.url))`), message shape, error propagation — Claude decides.
- Which Whisper model variant: `Xenova/whisper-base` or `Xenova/whisper-small` (multilingual) — Claude picks based on size vs accuracy tradeoff; PROJECT.md notes base or small are acceptable.
- `isTranscribing` reactive state location: local `ref` in `HomeView.vue` or composable — Claude decides based on what's cleanest.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Project Requirements
- `.planning/REQUIREMENTS.md` — ASR-01, ASR-02, UI-01 definitions with acceptance criteria
- `.planning/PROJECT.md` — Core constraints (TypeScript strict, no cloud calls, Vuetify 3 MD3 color tokens, in-browser inference only), key decisions table

### Roadmap
- `.planning/ROADMAP.md` §Phase 2 — Goal, success criteria, and phase boundary

### Phase 1 Context (prior decisions that constrain Phase 2)
- `.planning/phases/01-scaffold-recording/01-CONTEXT.md` — Established: centered card layout (D-03), local reactive state (no Pinia), brand color, light mode only, existing HomeView.vue structure

### Library
- `@huggingface/transformers` npm package — successor to deprecated `@xenova/transformers`. Researcher should check current Hugging Face docs for the correct Whisper pipeline API and Web Worker usage patterns.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `client/src/views/HomeView.vue` — Contains all recording logic (`startRecording`, `stopRecording`, `toggleRecording`). Phase 2 extends this file: add `ondataavailable` audio chunk collection, worker dispatch, `isTranscribing` state, and transcript display.
- `client/src/components/LevelBars.vue` — Existing animated level bar component. No changes needed in Phase 2.
- "Listening..." `<p>` pattern in HomeView — The `v-if="isRecording"` status text pattern. Phase 2 follows the same pattern for "Transcribing..." text (`v-if="isTranscribing"`).

### Established Patterns
- Vue 3 `<script setup>` with TypeScript — strict mode throughout.
- `ref<T>()` for reactive state; `computed<T>()` for derived values.
- `AudioContext` created inside click handler (Chrome autoplay policy) — Phase 2 worker init follows similar lazy instantiation.
- `mediaRecorder.stop()` releases the stream via `getTracks().forEach(t => t.stop())` — audio collection hook (`ondataavailable`) must be set before `stop()` is called.

### Integration Points
- `HomeView.vue:stopRecording()` — This is where the audio blob is assembled and dispatched to the worker. Phase 2 adds the `ondataavailable` handler and `mediaRecorder.onstop` callback here.
- `HomeView.vue` template — Transcript `v-textarea` and "Transcribing..." status text slot in below the record button, within the existing `v-card-text`.
- `client/src/` — Web Worker file lives here (e.g., `client/src/workers/asr.worker.ts`), referenced via Vite's worker import syntax.

</code_context>

<specifics>
## Specific Ideas

- User flagged that `@xenova/transformers` is deprecated — `@huggingface/transformers` is the correct package going forward. This must be used in all plans and implementation.
- The "model loads on first click, then recording auto-starts" flow means the record button's click handler has two paths: (1) first time → init worker + wait for ready signal + start recording; (2) subsequent times → start recording immediately.

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>

---

*Phase: 2-Whisper Integration*
*Context gathered: 2026-05-13*
