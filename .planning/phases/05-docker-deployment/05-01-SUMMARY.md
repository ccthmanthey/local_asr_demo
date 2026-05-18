---
phase: 05-docker-deployment
plan: 01
subsystem: infra
tags: [vue-router, vite, vitest, transformers-js, docker, env]

# Dependency graph
requires:
  - phase: 04-asr-integration
    provides: asr.worker.ts with env.allowLocalModels baseline, HomeView wired to useAsr
provides:
  - History-mode router for clean production URLs without hash (#) fragments
  - Build-time VITE_LOCAL_MODELS toggle in asr.worker.ts (true=local nginx, unset=HuggingFace CDN)
  - Unit tests covering both branches of the VITE_LOCAL_MODELS conditional
affects: [05-docker-deployment]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "vi.doMock + vi.resetModules + dynamic import for per-test module re-evaluation with different env stubs"
    - "vi.stubEnv('VITE_*', value) to simulate Vite build-time env injection in Vitest"

key-files:
  created: []
  modified:
    - client/src/main.ts
    - client/src/workers/asr.worker.ts
    - client/src/workers/asr.worker.test.ts

key-decisions:
  - "createWebHistory() replaces createWebHashHistory() in main.ts — enables nginx SPA fallback (try_files) for Docker deployment (D-01)"
  - "VITE_LOCAL_MODELS conditional uses import.meta.env at module scope so Vite replaces it as a string literal at build time (D-08)"
  - "vi.doMock used instead of vi.mock for VITE_LOCAL_MODELS tests — top-level vi.mock runs once, doMock allows per-test module re-evaluation"
  - "vi.stubEnv patches import.meta.env in Vitest test context — no vitest.config.ts define block needed"

patterns-established:
  - "Per-test module re-evaluation: vi.resetModules() in beforeEach + vi.doMock + dynamic await import('./module')"
  - "Build-time env toggle pattern: import.meta.env.VITE_X === 'true' conditional at module scope"

requirements-completed: [DOCK-03]

# Metrics
duration: 5min
completed: 2026-05-18
---

# Phase 5 Plan 01: Source Code Prep for Docker Deployment Summary

**Vue Router switched to history mode and ASR worker gains build-time VITE_LOCAL_MODELS toggle (true=nginx local models, unset=HuggingFace CDN) with 2 new Vitest unit tests covering both branches**

## Performance

- **Duration:** ~5 min
- **Started:** 2026-05-18T06:12:00Z
- **Completed:** 2026-05-18T06:13:55Z
- **Tasks:** 2
- **Files modified:** 3

## Accomplishments

- Switched `createWebHashHistory()` to `createWebHistory()` in `client/src/main.ts` — removes `#` from URLs, required for nginx `try_files` SPA fallback in the Docker container
- Replaced standalone `env.allowLocalModels = false` in `asr.worker.ts` with an `if/else` block reading `import.meta.env.VITE_LOCAL_MODELS` — baked in at `vite build` time via Docker ARG, invisible at runtime
- Added 2 new Vitest tests in a dedicated `describe('VITE_LOCAL_MODELS env toggle', ...)` block using `vi.doMock` + `vi.resetModules` + dynamic import for isolated per-test module evaluations
- Full test suite: 71 tests pass (69 original + 2 new)

## Task Commits

Each task was committed atomically:

1. **Task 1: Switch router to history mode and add VITE_LOCAL_MODELS toggle** - `0f25044` (feat)
2. **Task 2: Add unit tests for VITE_LOCAL_MODELS env toggle** - `659f78e` (feat)

## Files Created/Modified

- `client/src/main.ts` — `createWebHashHistory` → `createWebHistory` in import and createRouter call
- `client/src/workers/asr.worker.ts` — module-scope env toggle block reading `import.meta.env.VITE_LOCAL_MODELS`
- `client/src/workers/asr.worker.test.ts` — new `describe('VITE_LOCAL_MODELS env toggle')` block with 2 test cases

## Decisions Made

- `createWebHistory()` is a named export from `vue-router` — same import line, just renamed. No Vite config changes needed (D-02/D-04 confirmed in plan).
- `import.meta.env.VITE_LOCAL_MODELS` at module scope: Vite replaces this as a string literal at `vite build` time. The bundled JS contains the literal value, not a runtime lookup — no `.env` file interaction at container runtime.
- `vi.doMock` chosen over top-level `vi.mock` because top-level mocks run once before all tests. The new tests need different `env` object instances per test to observe module-scope mutations independently.
- `vi.stubEnv` correctly patches `import.meta.env` in the Vitest jsdom environment without needing a `define` block in `vitest.config.ts`.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- `client/src/main.ts` and `client/src/workers/asr.worker.ts` are ready for the Dockerfile (05-02) which will pass `VITE_LOCAL_MODELS=true` as a Docker build ARG
- nginx.conf (05-02) needs `try_files $uri $uri/ /index.html` to support history mode — this plan's router change is the prerequisite
- 71 tests green; no regressions introduced

---
*Phase: 05-docker-deployment*
*Completed: 2026-05-18*
