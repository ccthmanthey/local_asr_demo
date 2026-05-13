# Local ASR Demo

## What This Is

A Vue 3 single-page application (Vuetify 3 / Material Design 3) that demonstrates in-browser automatic speech recognition using the Whisper model — no cloud API calls, no data leaves the user's device. Built as a demonstrator to help a customer evaluate whether voice dictation belongs in their business application.

## Core Value

Prove to the customer that production-quality voice-to-text input — in German and English — can run privately, directly in the browser, with no external dependencies.

## Requirements

### Validated

- ✓ App can later be configured to use a local Node.js/whisper.cpp server instead of in-browser inference — Phase 4 (AsrBackend interface, createBackend factory, BACKENDS.md swap docs)

### Active

- [ ] User can start and stop an audio recording with a single button click
- [ ] Transcribed text appears in a label after recording stops
- [ ] Whisper model loads in-browser (WebAssembly via @xenova/transformers) with visible download progress
- [ ] App works for German and English speech without manual language selection
- [ ] Status and progress information surface via toasts or similar non-intrusive widgets
- [ ] No audio or transcription data is sent to any external server

### Out of Scope

- Cloud ASR (OpenAI, Google, Azure) — defeats the "local" purpose
- Authentication or user accounts — unnecessary for a demo
- Transcript history / persistence — not needed for a one-session demo
- Mobile-native app — browser-first only
- Real-time streaming transcription — transcribe after recording stops, not word-by-word

## Context

- The customer runs a larger business application and is evaluating whether to add voice dictation as an input method (replacing typing in forms, notes, or search).
- Key customer concerns: accuracy (German + English), transcription latency, privacy (data stays local), and ease of use (one-click).
- Architecture: Vue 3 + Vite + Vuetify 3, TypeScript throughout. ASR runs via `@xenova/transformers` (Whisper ONNX in a Web Worker to avoid blocking the UI thread). A clean abstraction layer makes it possible to swap in a local Node.js + whisper.cpp server later.
- Model: Whisper multilingual (base or small) — balances accuracy against download size (~80–150 MB). Download progress is shown to the user; model is cached in IndexedDB/Cache API after first load.

## Constraints

- **In-browser inference**: Must use WebAssembly-compatible runtime; native Python/C++ binaries are out of scope for v1
- **TypeScript everywhere**: Strict mode for both client and any future server code
- **Vuetify 3 MD3**: Use MD3 color tokens and theming; no custom CSS overrides
- **No cloud calls**: Zero network requests to ASR APIs during transcription

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| @xenova/transformers over server-first | In-browser avoids backend setup friction for a demo; clear privacy story | — Pending |
| Whisper multilingual base/small | Handles German + English; small enough to download; better than tiny for accuracy | — Pending |
| Web Worker for inference | Keeps UI responsive during model load and transcription | — Pending |
| Abstraction layer for ASR backend | Allows future swap to local server without rewriting the UI | ✓ Shipped Phase 4 |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd-transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd-complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-05-13 after Phase 4*
