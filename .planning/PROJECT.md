# Local ASR Demo

## What This Is

A Vue 3 single-page application (Vuetify 4 / Material Design 3) that demonstrates in-browser automatic speech recognition using the Whisper model — no cloud API calls, no data leaves the user's device. Built as a demonstrator to help a customer evaluate whether voice dictation belongs in their business application. Ships with mic recording, real-time level bars, German + English transcription, model download progress, toast notifications, and a privacy indicator.

## Core Value

Prove to the customer that production-quality voice-to-text input — in German and English — can run privately, directly in the browser, with no external dependencies.

## Requirements

### Validated

- ✓ User can start and stop an audio recording with a single button click — v1.0
- ✓ App requests microphone permission and explains clearly if denied — v1.0
- ✓ Visual indicator shows the microphone is capturing audio while recording — v1.0 (8-bar animated level bars)
- ✓ Whisper model runs entirely in-browser via @huggingface/transformers in a Web Worker — v1.0 (WebGPU + WASM fallback)
- ✓ Multilingual model handles German and English without manual language selection — v1.0
- ✓ Transcribed text appears in a text area after recording stops — v1.0
- ✓ Model download progress is shown to the user on first load; cached after download — v1.0
- ✓ Status toasts notify the user of recording start/stop, transcription completion, and errors — v1.0
- ✓ Visible indicator confirms no audio or transcription data is sent externally — v1.0 (privacy chip)
- ✓ ASR backend accessed through abstraction layer for future server swap — v1.0 (AsrBackend interface, createBackend factory, BACKENDS.md)

### Active

<!-- Current scope: v1.1 Docker Deployment -->

- [ ] Docker-Compose-Stack für Produktionsdeployment auf Linux-Server
- [ ] Multi-stage Dockerfile (Vite Build + Nginx)
- [ ] Nginx-Konfiguration für SPA-Routing
- [ ] Deployment-Dokumentation

### Out of Scope

- Cloud ASR (OpenAI, Google, Azure) — defeats the "local" purpose
- Authentication or user accounts — unnecessary for a demo
- Transcript history / persistence — not needed for a one-session demo
- Mobile-native app — browser-first only
- Real-time streaming transcription — transcribe after recording stops, not word-by-word
- Offline mode — model download requires initial network access

## Current Milestone: v1.1 Docker Deployment

**Goal:** Die bestehende Vue-App als Docker-Compose-Stack bereitstellen, sodass beliebige Clients sie über das Internet erreichen und nutzen können.

**Target features:**
- Multi-stage Dockerfile (Vite Build + Nginx)
- docker-compose.yml für den Stack
- Nginx-Konfiguration für SPA-Routing (History-Mode-Fallback)
- Produktions-Build-Optimierung
- Deployment-Dokumentation für Linux-Server

## Context

Shipped v1.0 with 2,066 LOC TypeScript/Vue across 17 source files.

Tech stack: Vue 3, Vite 8, Vuetify 4, TypeScript 6, @huggingface/transformers 4.2.

Architecture: ASR runs via `@huggingface/transformers` (Whisper ONNX in a Web Worker). WebGPU acceleration with fp16 encoder + q4 decoder (~126 MB); WASM fallback with fp32 encoder + q4 decoder (~173 MB). Model cached after first download. AsrBackend interface enables future swap to local Node.js + whisper.cpp server.

Testing: 63 automated tests (Vitest + jsdom), stub-first TDD. Type-check clean (vue-tsc --noEmit).

Known issues from v1.0: language defaults to German in two places with no UI override; model readiness indicator missing before first recording.

## Constraints

- **In-browser inference**: Must use WebAssembly-compatible runtime; native Python/C++ binaries are out of scope for v1
- **TypeScript everywhere**: Strict mode for both client and any future server code
- **Vuetify 4 MD3**: Use MD3 color tokens and theming; no custom CSS overrides. Theme colors require `rgb(var(--v-theme-*))` wrapper.
- **No cloud calls**: Zero network requests to ASR APIs during transcription

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| @huggingface/transformers over server-first | In-browser avoids backend setup friction for a demo; clear privacy story | ✓ Good — v1.0 shipped, works well |
| onnx-community/whisper-small over base/tiny | Better accuracy for German; q4 quantization keeps download manageable | ✓ Good — accurate German transcription confirmed |
| Web Worker for inference | Keeps UI responsive during model load and transcription | ✓ Good — no UI blocking observed |
| Abstraction layer for ASR backend | Allows future swap to local server without rewriting the UI | ✓ Good — shipped Phase 4 |
| WebGPU with WASM fallback | Faster inference on supported hardware; graceful degradation | ✓ Good — both paths verified |
| Stub-first TDD (Wave 0 pattern) | Test files created before implementation to establish failing-test baseline | ✓ Good — caught real bugs early |
| Vuetify 4 defaultTheme: light | Vuetify 4 changed default from light to system; explicit setting preserves demo consistency | ✓ Good |
| language: 'de' forced | whisper-small generation_config.json lacks is_multilingual; forcing German + is_multilingual: true prevents English-only mode | ⚠️ Revisit — limits English support |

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
*Last updated: 2026-05-13 after v1.1 milestone start*
