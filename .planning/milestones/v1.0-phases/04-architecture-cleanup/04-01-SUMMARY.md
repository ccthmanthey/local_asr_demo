---
phase: 04-architecture-cleanup
plan: 01
subsystem: asr
tags: [typescript, vitest, web-worker, vite, whisper]

requires: []
provides:
  - AsrBackend TypeScript interface with init, transcribe, dispose, isReady, info
  - BrowserAsrBackend class wrapping existing Web Worker (implements AsrBackend)
  - createBackend factory reading VITE_ASR_BACKEND env var with browser default
  - VITE_ASR_BACKEND type declaration in env.d.ts
  - Unit tests covering all backend lifecycle methods and factory branching
affects:
  - 04-02 (composable and HomeView refactoring will consume AsrBackend interface)
  - future server backend implementation (BACKENDS.md swap procedure)

tech-stack:
  added: []
  patterns:
    - "AsrBackend interface: TypeScript interface contract for backend-agnostic ASR"
    - "BrowserAsrBackend: class wrapping Web Worker with internal blobToFloat32Array"
    - "createBackend factory: build-time VITE_ASR_BACKEND env var selection"
    - "addEventListener vs onmessage: multiple listener pattern to avoid handler conflicts"
    - "Worker mock via vi.fn(function() { ... }): Vitest 4 constructor mock pattern"

key-files:
  created:
    - client/src/asr/types.ts
    - client/src/asr/browser-backend.ts
    - client/src/asr/create-backend.ts
    - client/src/asr/browser-backend.test.ts
    - client/src/asr/create-backend.test.ts
    - client/.env.example
  modified:
    - client/env.d.ts

key-decisions:
  - "AsrBackend.transcribe() accepts Blob (not Float32Array) per D-06; conversion is backend-internal"
  - "addEventListener used instead of onmessage= to allow multiple concurrent operation handlers (RESEARCH Pitfall 3)"
  - "createBackend throws for server and unknown env var values — validates allowed set (T-04-01 mitigation)"
  - "VITE_ASR_BACKEND ?? 'browser' default — no configuration needed for in-browser behavior (D-11)"
  - "vi.mocked(BrowserAsrBackend) call count assertion used in factory tests (not instanceof) since mock returns plain object"

patterns-established:
  - "Worker listener pattern: use addEventListener with _messageListeners tracking array in tests"
  - "Factory env var test: vi.stubEnv for explicit values; omit stub for undefined/default case (not '' empty string)"

requirements-completed: [ASR-04]

duration: 2min
completed: 2026-05-13
---

# Phase 04 Plan 01: AsrBackend Abstraction Layer Summary

**AsrBackend TypeScript interface, BrowserAsrBackend worker wrapper with internal blobToFloat32Array, and createBackend factory with VITE_ASR_BACKEND build-time selection — 13 unit tests passing**

## Performance

- **Duration:** 2 min
- **Started:** 2026-05-13T18:26:22Z
- **Completed:** 2026-05-13T18:28:50Z
- **Tasks:** 2
- **Files modified:** 7

## Accomplishments

- Created `client/src/asr/` module with 3 source files establishing the backend-agnostic ASR contract (D-01 through D-11)
- Moved `blobToFloat32Array` from HomeView into `BrowserAsrBackend` as a private method (D-06)
- 13 tests pass across both test files covering init, transcribe, dispose, isReady, info, and all factory env var branches

## Task Commits

1. **Task 1: Create AsrBackend interface, BrowserAsrBackend, createBackend factory, and env config** - `96474ee` (feat)
2. **Task 2: Unit tests for BrowserAsrBackend and createBackend factory** - `16a70f6` (test)

## Files Created/Modified

- `client/src/asr/types.ts` - AsrBackend interface and BackendInfo type
- `client/src/asr/browser-backend.ts` - BrowserAsrBackend implementing AsrBackend; encapsulates Web Worker + blobToFloat32Array
- `client/src/asr/create-backend.ts` - Factory reading VITE_ASR_BACKEND with browser default; throws for server/unknown
- `client/src/asr/browser-backend.test.ts` - 9 unit tests (init, progress, error, transcribe, dispose, isReady, info)
- `client/src/asr/create-backend.test.ts` - 4 unit tests (default, browser, server, invalid env var)
- `client/env.d.ts` - Added ImportMetaEnv with VITE_ASR_BACKEND typed as 'browser' | 'server' | undefined
- `client/.env.example` - Documented VITE_ASR_BACKEND env var

## Decisions Made

- Used `addEventListener('message', handler)` instead of `onmessage =` assignment to allow both `init()` and `transcribe()` handlers to coexist on the same worker without overwriting each other (RESEARCH.md Pitfall 3)
- `blobToFloat32Array` moved from HomeView (lines 128-150) into BrowserAsrBackend as a private method per D-06 — the caller passes Blob, the backend handles format conversion
- Factory uses `?? 'browser'` nullish coalescing so the env var being unset (`undefined`) defaults to browser; empty string would fall through to unknown error (important test insight)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed create-backend test "unset" case to not use empty string**
- **Found during:** Task 2 (create-backend.test.ts initial run)
- **Issue:** `vi.stubEnv('VITE_ASR_BACKEND', '')` stubs to empty string `''`, which hits the default throw case (not 'browser'). `??` only catches `null`/`undefined`, not `''`.
- **Fix:** Changed test to not stub the env var for the "unset" case (keeps it `undefined`), and used `vi.mocked(BrowserAsrBackend).toHaveBeenCalledTimes(1)` instead of `instanceof` (since mock returns plain object `{}`).
- **Files modified:** `client/src/asr/create-backend.test.ts`
- **Verification:** All 4 create-backend tests pass
- **Committed in:** 16a70f6 (Task 2 commit)

---

**Total deviations:** 1 auto-fixed (1 bug in test logic)
**Impact on plan:** Test adjustment required for correct env var behavior assertion. No scope creep. All 13 tests pass.

## Issues Encountered

- Vitest's `vi.stubEnv` with `''` (empty string) behaves differently from `undefined` with nullish coalescing — identified and fixed during Task 2 verification.

## User Setup Required

None - no external service configuration required. The `client/.env.example` documents `VITE_ASR_BACKEND` for future reference.

## Next Phase Readiness

- AsrBackend interface and BrowserAsrBackend are ready for Plan 02 (useAsr composable + HomeView refactoring)
- All 54 tests in the full suite pass (no regressions in HomeView or worker tests)
- Type check clean (`vue-tsc --noEmit` exits 0)
- blobToFloat32Array still exists in HomeView (will be removed in Plan 02 when HomeView switches to composable)

---
*Phase: 04-architecture-cleanup*
*Completed: 2026-05-13*
