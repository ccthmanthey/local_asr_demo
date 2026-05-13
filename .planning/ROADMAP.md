# Roadmap: Local ASR Demo

**Milestone:** v1.0 — Working in-browser ASR demonstrator
**Mode:** Vertical MVP — each phase delivers a runnable end-to-end slice
**Requirements:** 10 v1 requirements across 4 phases

---

## Phase Overview

| # | Phase | Goal | Requirements | Success Criteria |
|---|-------|------|--------------|------------------|
| 1 | Scaffold & Recording | 2/4 | In Progress |  |
| 2 | Whisper Integration | 3/3 | Complete | ✓ |
| 3 | UX Polish | Model download progress, toasts, privacy badge | ASR-03, UI-02, UI-03 | 3 |
| 4 | Architecture Cleanup | 2/2 | Complete | ✓ |

---

## Phase Details

### Phase 1: Scaffold & Recording

**Goal:** A working Vue 3 + Vuetify 4 app with microphone recording that compiles, runs, and lets the user record audio — no ASR yet.
**Mode:** mvp
**Requirements:** AUDIO-01, AUDIO-02, AUDIO-03
**Plans:** 3/4 plans executed

Plans:
- [x] 01-01-PLAN.md — Wave 0 test stubs: vitest config, HomeView.test.ts (AUDIO-01, AUDIO-02), LevelBars.test.ts (AUDIO-03)
- [x] 01-02-PLAN.md — Monorepo scaffold: root package.json, client/ + server/ config files, all dependencies installed
- [x] 01-03-PLAN.md — Implementation: Vuetify plugin, App bootstrap, LevelBars component, HomeView recording UI (all 9 tests pass)
- [ ] 01-04-PLAN.md — Human verify: visual check, mic recording, level bar animation, permission denial flow

**Success Criteria:**
1. `npm run dev` starts the app and it renders a Material Design 3 interface with a record button and 8 animated level bars
2. Clicking the button requests microphone permission; if denied, the app displays a warning alert explaining why mic access is needed
3. While recording is active, the 8 level bars animate with voice amplitude confirming the mic is picking up audio

---

### Phase 2: Whisper Integration

**Goal:** Full end-to-end flow: user presses stop, and a real transcription (German or English) appears in the label.
**Mode:** mvp
**Requirements:** ASR-01, ASR-02, UI-01
**Plans:** 3/3 plans executed

Plans:
**Wave 1**
- [x] 02-01-PLAN.md — Install @huggingface/transformers, configure Vite optimizeDeps, create ASR worker with PipelineSingleton and tests

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 02-02-PLAN.md — Integrate worker into HomeView: audio conversion, worker lifecycle, transcript v-textarea, all UI states and tests

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 02-03-PLAN.md — Human verify: German transcription confirmed; WebGPU acceleration added (fp16 encoder + q4 decoder with WASM fallback)

**Success Criteria:**
1. After recording stops, the Whisper model (running in a Web Worker via `@huggingface/transformers`) processes the audio and returns a transcription
2. Transcribed text appears in the label/text area — German speech produces correct German text, English speech produces correct English text
3. The UI remains responsive during transcription (no freezing — inference runs off the main thread)

---

### Phase 3: UX Polish

**Goal:** Professional demo-quality experience: model loads with progress feedback, status is communicated clearly, and privacy story is visible.
**Mode:** mvp
**Requirements:** ASR-03, UI-02, UI-03
**Plans:** 2 plans

Plans:
**Wave 1**
- [ ] 03-01-PLAN.md — Progress bar + privacy chip: test stubs, WorkerOutMessage type extension, progress_total handler, v-progress-linear, v-chip, ASR-03 + UI-03 tests

**Wave 2** *(blocked on Wave 1 completion)*
- [ ] 03-02-PLAN.md — Toast system + human verify: pushToast helper, 5 toast triggers, UI-02 tests, visual verification of all Phase 3 features

**Success Criteria:**
1. On first load, the model download shows a progress indicator (toast or progress bar) with a percentage or file size; on subsequent loads the model is served from cache with no download
2. The user receives toast notifications for: recording started, recording stopped, transcription in progress, transcription complete, and any errors
3. A visible badge, chip, or label in the UI confirms that audio processing is local — no data sent externally

---

### Phase 4: Architecture Cleanup

**Goal:** The ASR backend is hidden behind a clean interface, documented so a developer can swap in a local Node.js/whisper.cpp server with minimal changes.
**Mode:** mvp
**Requirements:** ASR-04
**Plans:** 2/2 plans executed

Plans:
**Wave 1**
- [x] 04-01-PLAN.md — AsrBackend interface, BrowserAsrBackend, createBackend factory, env.d.ts, .env.example, unit tests

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 04-02-PLAN.md — useAsr composable, HomeView refactor, test migration, BACKENDS.md documentation, human verification

**Success Criteria:**
1. A defined TypeScript interface (e.g., `AsrBackend`) decouples the UI from the `@huggingface/transformers` implementation — a different backend can be plugged in by implementing the interface
2. A short README section documents the swap procedure (what interface to implement, how to configure the endpoint)

---

## Requirement Traceability

| Requirement | Phase | Description |
|-------------|-------|-------------|
| AUDIO-01 | Phase 1 | Start/stop recording button |
| AUDIO-02 | Phase 1 | Mic permission handling |
| AUDIO-03 | Phase 1 | Audio level visual indicator |
| ASR-01 | Phase 2 | In-browser Whisper via @xenova/transformers + Web Worker |
| ASR-02 | Phase 2 | Multilingual (German + English), auto-detect |
| UI-01 | Phase 2 | Transcript label |
| ASR-03 | Phase 3 | Model download progress + caching |
| UI-02 | Phase 3 | Status toasts |
| UI-03 | Phase 3 | Privacy indicator |
| ASR-04 | Phase 4 | Abstraction layer for backend swap |

**Coverage:**
- v1 requirements: 10 total
- Mapped to phases: 10
- Unmapped: 0 ✓

---
*Roadmap created: 2026-05-13*
*Updated: 2026-05-13 — Phase 1 plans added*
*Updated: 2026-05-13 — Phase 2 plans added*
*Updated: 2026-05-13 — Phase 2 complete (human verification approved, WebGPU acceleration added)*
*Updated: 2026-05-13 — Phase 3 plans added*
*Updated: 2026-05-13 — Phase 4 plans added*
*Updated: 2026-05-13 — Phase 4 complete (useAsr composable, HomeView refactor, BACKENDS.md, human verification approved)*
