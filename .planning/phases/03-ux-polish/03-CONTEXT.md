# Phase 3: UX Polish - Context

**Gathered:** 2026-05-13
**Status:** Ready for planning

<domain>
## Phase Boundary

Professional demo-quality experience: model download progress with visual feedback, status toasts for all workflow events, and a persistent privacy indicator. The existing inline status texts ("Listening...", "Transcribing...") remain; toasts supplement them for transition events.

Requirements: ASR-03 (model download progress + caching), UI-02 (status toasts), UI-03 (privacy indicator)

</domain>

<decisions>
## Implementation Decisions

### Model Download Progress (ASR-03)
- **D-01:** Inline `v-progress-linear` inside the existing card, positioned where the "Loading model..." text currently is. Replaces the plain text with a progress bar plus percentage label (e.g., "Loading model... 64%").
- **D-02:** Overall percentage only — do NOT show individual file names (e.g., "encoder_model.onnx"). The worker's `progress` events are aggregated into a single percentage. File-level detail is too technical for a customer demo.
- **D-03:** Same progress bar for cached loads — on subsequent visits when the model loads from cache, the progress bar still appears but fills instantly. Consistent UX regardless of source.

### Toast Behavior (UI-02)
- **D-04:** Toasts supplement inline status texts — they do NOT replace them. Inline texts ("Listening...", "Loading model...", "Transcribing...") stay for showing ongoing state. Toasts announce transitions and events.
- **D-05:** Toasts appear at bottom center — standard Material Design position using `v-snackbar` with default bottom placement.
- **D-06:** All five events trigger toasts: recording started, recording stopped, transcription in progress, transcription complete, and errors. Full status trail as specified in UI-02.
- **D-07:** Non-error toasts auto-dismiss after 3 seconds. Error toasts should persist until dismissed (Claude's discretion on exact error behavior).

### Privacy Indicator (UI-03)
- **D-08:** A `v-chip` inside the card, positioned at the bottom of the card content area. Always visible from the moment the app loads — the privacy story is front-and-center before any interaction.
- **D-09:** Chip text: "Private — no data leaves your device". Paired with a shield or lock icon (e.g., `mdi-shield-check` or `mdi-lock`).

### Claude's Discretion
- Toast icon and color per event type (success green for completion, info blue for status, error red for failures) — Claude picks appropriate Vuetify color tokens.
- Toast stacking behavior when multiple events fire quickly (e.g., stop recording → transcribing) — Claude decides whether to queue or replace.
- Privacy chip styling (outlined vs tonal, size, exact icon choice) — Claude picks what looks best in the card layout.
- Error toast dismiss behavior (require close button vs auto-dismiss with longer timeout) — Claude decides.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Project Requirements
- `.planning/REQUIREMENTS.md` — ASR-03, UI-02, UI-03 definitions with acceptance criteria
- `.planning/PROJECT.md` — Core constraints (TypeScript strict, no cloud calls, Vuetify 3 MD3 color tokens, in-browser inference only), key decisions table

### Roadmap
- `.planning/ROADMAP.md` §Phase 3 — Goal, success criteria, and phase boundary

### Prior Phase Context
- `.planning/phases/01-scaffold-recording/01-CONTEXT.md` — Established: centered card layout (D-03), light mode only (D-04), brand color #00c9ec (D-05), local reactive state pattern
- `.planning/phases/02-whisper-integration/02-CONTEXT.md` — Established: @huggingface/transformers (D-01), transcript v-textarea in card (D-02–D-04), lazy model load on first click (D-05–D-07), inline status text patterns (D-08–D-09), worker sends progress events (initiate/progress/done)

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `client/src/views/HomeView.vue` — All recording logic and UI. Phase 3 extends this: add progress bar, wire up worker progress events in `handleWorkerMessage`, add toast triggers at state transitions, add privacy chip to the card template.
- `client/src/workers/asr.worker.ts` — Already emits `initiate`, `progress`, and `done` events during model load via the `progress_callback` parameter. HomeView currently ignores these (line 149: "no action needed for Phase 2"). Phase 3 consumes them.
- `client/src/plugins/vuetify.ts` — Vuetify plugin with brand color #00c9ec. Toasts use standard Vuetify snackbar, no plugin changes needed.

### Established Patterns
- Vue 3 `<script setup>` with TypeScript strict mode throughout.
- `ref<T>()` for reactive state; inline status texts use `v-if` on boolean refs.
- Worker message handler in `handleWorkerMessage` dispatches on `data.status` — Phase 3 adds cases for `initiate`, `progress`, `done` and toast triggers for existing status transitions.
- Vuetify MD3 color tokens — use theme colors (`primary`, `success`, `error`, `info`) not raw hex values.

### Integration Points
- `HomeView.vue:handleWorkerMessage()` — Add progress event handling: parse `progress` events to update a reactive `downloadProgress` ref; add toast triggers at state transitions (recording start/stop, transcription start/complete, errors).
- `HomeView.vue` template — Add `v-progress-linear` (bound to download progress), `v-snackbar` (bound to toast state), `v-chip` (privacy indicator) inside the existing `v-card-text`.
- Worker message types in `asr.worker.ts` — `WorkerOutMessage` already includes `progress` type with `progress: number` field. HomeView needs to handle this.

</code_context>

<specifics>
## Specific Ideas

- The customer demo context drives the "overall percentage only" decision — file-level download detail would confuse non-technical viewers.
- Privacy chip text "Private — no data leaves your device" was explicitly chosen over shorter "Local only" — the user wants the message to be unambiguous for the customer.
- Toasts supplement rather than replace inline texts because the inline texts show ongoing state (Listening, Transcribing) while toasts announce moment-in-time events (started, stopped, completed).

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>

---

*Phase: 3-UX Polish*
*Context gathered: 2026-05-13*
