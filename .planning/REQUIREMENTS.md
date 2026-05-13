# Requirements: Local ASR Demo

**Defined:** 2026-05-13
**Core Value:** Prove that production-quality voice dictation (German + English) can run privately, entirely in the browser, with no external dependencies.

## v1 Requirements

Requirements for initial release. Each maps to a roadmap phase.

### Audio Capture

- [x] **AUDIO-01**: User can start and stop audio recording with a single button click
- [x] **AUDIO-02**: App requests microphone permission and explains clearly if denied
- [x] **AUDIO-03**: A visual indicator shows the microphone is capturing audio while recording is active

### ASR Engine

- [x] **ASR-01**: Whisper model runs entirely in-browser via `@xenova/transformers` (ONNX in a Web Worker, no UI blocking)
- [x] **ASR-02**: Multilingual model handles German and English without manual language selection
- [ ] **ASR-03**: Model download progress is shown to the user on first load; model is cached after download
- [x] **ASR-04**: ASR backend is accessed through an abstraction layer that allows swapping to a local Node.js/whisper.cpp server later

### UI / Display

- [x] **UI-01**: Transcribed text appears in a label or text area after recording stops
- [ ] **UI-02**: Status toasts notify the user of recording start/stop, transcription completion, and errors
- [ ] **UI-03**: A visible indicator (badge or label) confirms no audio or transcription data is sent to external servers

## v2 Requirements

Deferred to future release. Tracked but not in current roadmap.

### Streaming

- **STREAM-01**: Real-time streaming transcription (words appear while speaking)

### Persistence

- **PERSIST-01**: Transcript history across sessions

### Server Mode

- **SERVER-01**: Local Node.js + whisper.cpp server as drop-in ASR backend
- **SERVER-02**: Configuration toggle to switch between in-browser and server modes

## Out of Scope

| Feature | Reason |
|---------|--------|
| Cloud ASR (OpenAI, Google, Azure) | Defeats the local/privacy purpose |
| Authentication / user accounts | Unnecessary for a demo |
| Mobile native app | Browser-first only |
| Multiple simultaneous languages | Auto-detect covers the use case |
| Transcript editing | Demo context doesn't require it |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| AUDIO-01 | Phase 1 | Complete |
| AUDIO-02 | Phase 1 | Complete |
| AUDIO-03 | Phase 1 | Complete |
| ASR-01 | Phase 2 | Complete |
| ASR-02 | Phase 2 | Complete |
| UI-01 | Phase 2 | Complete |
| ASR-03 | Phase 3 | Pending |
| UI-02 | Phase 3 | Pending |
| UI-03 | Phase 3 | Pending |
| ASR-04 | Phase 4 | Complete |

**Coverage:**
- v1 requirements: 10 total
- Mapped to phases: 10
- Unmapped: 0 ✓

---
*Requirements defined: 2026-05-13*
*Last updated: 2026-05-13 after initial definition*
