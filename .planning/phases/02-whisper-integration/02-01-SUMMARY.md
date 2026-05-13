---
phase: 02-whisper-integration
plan: 01
subsystem: client/workers
tags: [asr, web-worker, tdd, @huggingface/transformers, vite]
dependency_graph:
  requires: []
  provides: [client/src/workers/asr.worker.ts, client/src/workers/asr.worker.test.ts]
  affects: [client/vite.config.ts, client/package.json]
tech_stack:
  added: ["@huggingface/transformers@^4.2.0"]
  patterns:
    - "PipelineSingleton class for Web Worker pipeline caching"
    - "Exported handleMessage function for testability alongside self.addEventListener glue"
    - "Per-module dtype { encoder_model: fp32, decoder_model_merged: q4 } for Whisper accuracy"
    - "vi.mock('@huggingface/transformers') with dynamic import for worker unit testing"
key_files:
  created:
    - client/src/workers/asr.worker.ts
    - client/src/workers/asr.worker.test.ts
  modified:
    - client/package.json
    - client/package-lock.json
    - client/vite.config.ts
decisions:
  - "handleMessage exported alongside self.addEventListener to enable direct test imports without a real Worker environment"
  - "env.allowLocalModels = false set at module scope to prevent filesystem access in browser worker (T-02-02)"
  - "No language parameter in transcriber call — auto-detect handles German and English (D-10/ASR-02)"
  - "Load errors (pipeline init failures) caught and posted as { status: error, message } rather than crashing the worker"
metrics:
  duration: "2m 0s"
  completed: "2026-05-13T12:32:32Z"
  tasks_completed: 2
  files_created: 2
  files_modified: 3
---

# Phase 02 Plan 01: ASR Worker Infrastructure Summary

**One-liner:** ASR Web Worker with PipelineSingleton pattern using @huggingface/transformers, per-module Whisper dtype, and 6 passing unit tests.

## What Was Built

Installed `@huggingface/transformers@^4.2.0` (successor to deprecated `@xenova/transformers`) and configured Vite to exclude it from `optimizeDeps` to prevent esbuild WASM parse errors. Created `client/src/workers/asr.worker.ts` implementing the PipelineSingleton class that caches the `Xenova/whisper-base` pipeline with per-module dtype (`encoder_model: fp32`, `decoder_model_merged: q4`). The worker exports `PipelineSingleton` and `handleMessage` for testability — `self.addEventListener('message', ...)` at the file bottom wires the handler in the real browser context.

Created `client/src/workers/asr.worker.test.ts` with 6 unit tests covering all required behaviors: pipeline initialization, per-module dtype verification, no-language-param constraint (ASR-02/D-10), audio dispatch, error handling, and singleton behavior.

## Task Commits

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | Install @huggingface/transformers and configure Vite | 9048d47 | client/package.json, client/package-lock.json, client/vite.config.ts |
| 2 (RED) | Add failing tests for ASR worker | 68a2b6e | client/src/workers/asr.worker.test.ts |
| 2 (GREEN) | Implement ASR worker with PipelineSingleton | e790397 | client/src/workers/asr.worker.ts |

## TDD Gate Compliance

- RED gate: Commit `68a2b6e` — `test(02-01): add failing tests for ASR worker message routing` (6 tests failed with import error before implementation existed)
- GREEN gate: Commit `e790397` — `feat(02-01): implement ASR worker with PipelineSingleton and message handler` (all 6 tests pass)
- REFACTOR gate: Not needed — implementation was clean on first pass

## Verification

All plan verification criteria passed:

1. Full test suite: 15/15 tests pass (3 test files)
2. `@huggingface/transformers` in `client/package.json`
3. `optimizeDeps.exclude` in `client/vite.config.ts`
4. `encoder_model: fp32` per-module dtype in `asr.worker.ts`

## Deviations from Plan

### Auto-added error handling in load path

**Rule 2 - Missing critical functionality**
- **Found during:** Task 2 GREEN phase
- **Issue:** The plan's RESEARCH.md Pattern 1 only wraps the `run` handler in try/catch, but the `load` handler (pipeline initialization) can also throw (e.g., network timeout downloading model files)
- **Fix:** Wrapped the `load` handler body in try/catch to post `{ status: 'error', message }` if `PipelineSingleton.getInstance()` throws during model download
- **Files modified:** client/src/workers/asr.worker.ts
- **Commit:** e790397

## Known Stubs

None — the worker module is fully implemented with real pipeline calls (mocked only in tests).

## Threat Flags

No new threat surface beyond what the plan's threat model covers. `env.allowLocalModels = false` is set as specified by T-02-02.
