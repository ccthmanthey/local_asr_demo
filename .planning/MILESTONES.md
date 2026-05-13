# Milestones

## v1.0 MVP (Shipped: 2026-05-13)

**Phases completed:** 4 phases, 11 plans, 12 tasks

**Key accomplishments:**

1. Vue 3 + Vuetify 4 scaffold with mic recording toggle, permission handling, and 8-bar animated level indicator — browser-verified
2. In-browser Whisper ASR via Web Worker with WebGPU acceleration (fp16 encoder + q4 decoder) and WASM fallback — German and English transcription confirmed
3. Model download progress bar with percentage, 5 toast notifications for workflow events, and permanent privacy chip
4. AsrBackend TypeScript interface with createBackend factory and useAsr composable — clean abstraction for backend swap, documented in BACKENDS.md
5. 63 automated tests (Vitest + jsdom), stub-first TDD throughout, TypeScript strict mode

**Stats:** 81 commits, 17 source files, 2,066 LOC TypeScript/Vue, completed in 1 day

**Known deferred items at close:** 2 (see STATE.md Deferred Items)

---
