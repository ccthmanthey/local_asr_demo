---
status: complete
phase: 04-architecture-cleanup
source: [04-01-SUMMARY.md, 04-02-SUMMARY.md]
started: 2026-05-13T19:00:00Z
updated: 2026-05-13T19:15:00Z
---

## Current Test

[testing complete]

## Tests

### 1. App Loads Without Errors
expected: Open the app in the browser. The page loads without console errors. The microphone button and model loading UI are visible.
result: pass

### 2. Model Initialization with Progress
expected: Click the button to load the ASR model. A progress indicator appears during download/initialization. Once complete, the model status shows ready.
result: issue
reported: "I do not see a model status after the download. Once the download completes, the recording starts immediately."
severity: minor

### 3. Record and Transcribe Audio
expected: After model is loaded, click Record. Speak a sentence. Click Stop. The transcript text appears on screen within a few seconds.
result: issue
reported: "yes for german. english seems not to be recognized."
severity: minor

### 4. Error State Recovery
expected: If transcription encounters an error (e.g., empty recording), the app shows an error message and remains usable — you can try recording again without reloading.
result: pass

### 5. BACKENDS.md Documentation
expected: A BACKENDS.md file exists at the project root documenting the AsrBackend interface, BrowserAsrBackend lifecycle, swap procedure, and env var reference.
result: pass

## Summary

total: 5
passed: 3
issues: 2
pending: 0
skipped: 0
blocked: 0

## Gaps

- truth: "Model status shows ready after initialization completes"
  status: failed
  reason: "User reported: I do not see a model status after the download. Once the download completes, the recording starts immediately."
  severity: minor
  test: 2
  root_cause: "Intentional design — Phase 03 UI Spec (03-UI-SPEC.md line 263) explicitly defines auto-start recording after init. HomeView.vue toggleRecording() (lines 224-237) transitions directly from init to startRecording() with no intermediate 'ready' state. The composable exposes isReady but HomeView uses it only as a control-flow guard, not a UI indicator."
  artifacts:
    - path: "client/src/views/HomeView.vue"
      issue: "toggleRecording() has no intermediate ready state between init and recording"
  missing:
    - "Add brief intermediate UI state showing model ready before auto-starting recording (design change, not bug fix)"
  debug_session: ".planning/debug/no-model-ready-indicator.md"

- truth: "Transcription works for both German and English"
  status: failed
  reason: "User reported: yes for german. english seems not to be recognized."
  severity: minor
  test: 3
  root_cause: "Language hardcoded to 'de' at two levels: BrowserAsrBackend.language property defaults to 'de' (browser-backend.ts:14), and worker fallback language ?? 'de' (asr.worker.ts:111). The model (onnx-community/whisper-small) is multilingual and supports English, but config forces German-only. No language parameter is exposed through useAsr() or the UI."
  artifacts:
    - path: "client/src/asr/browser-backend.ts"
      issue: "language: string = 'de' hardcoded on line 14"
    - path: "client/src/workers/asr.worker.ts"
      issue: "language ?? 'de' fallback on line 111"
    - path: "client/src/asr/useAsr.ts"
      issue: "No language parameter pass-through"
  missing:
    - "Thread language parameter through BrowserAsrBackend → worker"
    - "Expose language option in useAsr() composable"
    - "Add language selector UI or change default to auto-detect"
  debug_session: ".planning/debug/english-asr-not-recognized.md"
