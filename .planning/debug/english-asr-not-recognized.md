---
status: diagnosed
trigger: "English speech is not being recognized in local ASR app, while German works fine. App uses @xenova/transformers with Whisper model in-browser via Web Worker."
created: 2026-05-13T00:00:00Z
updated: 2026-05-13T00:00:00Z
---

## Current Focus

hypothesis: CONFIRMED — Language defaults to 'de' in two places with no UI to change it
test: Searched all source files for language configuration
expecting: No language selector in UI, defaults hardcoded to 'de'
next_action: Return root cause diagnosis

## Symptoms

expected: Both English and German speech should be transcribed
actual: German transcription works, English does not
errors: (none reported yet)
reproduction: Speak English into the app — no/wrong transcription
started: After Phase 04 refactor or possibly always

## Eliminated

## Evidence

- timestamp: 2026-05-13T00:01:00Z
  checked: client/src/workers/asr.worker.ts line 111
  found: "language: language ?? 'de'" — worker defaults to German when no language is provided
  implication: Even if the caller passes nothing, German is used

- timestamp: 2026-05-13T00:01:00Z
  checked: client/src/asr/browser-backend.ts line 14
  found: "language: string = 'de'" — BrowserAsrBackend property defaults to 'de'
  implication: The backend always sends 'de' to the worker unless someone changes this property

- timestamp: 2026-05-13T00:01:00Z
  checked: client/src/asr/browser-backend.ts line 119
  found: worker.postMessage sends { language: this.language } — always 'de' since property is never changed
  implication: The language property is set at construction and never modified

- timestamp: 2026-05-13T00:01:00Z
  checked: client/src/asr/useAsr.ts (entire file)
  found: No language parameter exposed — useAsr() composable never sets backend.language
  implication: Even though BrowserAsrBackend has a language property, it's inaccessible through the composable API

- timestamp: 2026-05-13T00:01:00Z
  checked: client/src/views/HomeView.vue (entire file)
  found: No language selector in UI — no way for user to choose language
  implication: User cannot switch to English even if the plumbing supported it

- timestamp: 2026-05-13T00:01:00Z
  checked: All .ts and .vue files outside core ASR (grep for "language")
  found: Zero references to language configuration
  implication: No config file, env var, or other mechanism sets language

## Resolution

root_cause: Language is hardcoded to German ('de') throughout the entire pipeline with no mechanism to change it. BrowserAsrBackend.language defaults to 'de' (line 14), this value flows to the worker via postMessage (line 119), and the worker itself also defaults to 'de' (line 111). The useAsr() composable does not expose a language parameter, and HomeView.vue has no language selector UI. The model itself (onnx-community/whisper-small) IS multilingual and CAN handle English — the problem is purely configuration.
fix:
verification:
files_changed: []
