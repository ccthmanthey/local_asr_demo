---
phase: 01-scaffold-recording
plan: 01
subsystem: testing
tags: [vitest, vue-test-utils, jsdom, wave-0-stubs]

# Dependency graph
requires: []
provides:
  - "client/vitest.config.ts — Vitest configuration with jsdom environment and globals enabled"
  - "client/src/views/HomeView.test.ts — Failing test stubs for AUDIO-01 and AUDIO-02"
  - "client/src/components/LevelBars.test.ts — Failing test stubs for AUDIO-03"
affects:
  - "01-02 (monorepo scaffold — must install vitest dependencies)"
  - "01-03 (implementation — must make these tests pass)"

# Tech tracking
tech-stack:
  added:
    - "vitest (config file created; packages installed by Plan 02)"
    - "@vue/test-utils (imported in test stubs; installed by Plan 02)"
    - "jsdom (referenced as environment; installed by Plan 02)"
  patterns:
    - "Wave 0 test-stub-first: test files written before implementation files exist"
    - "navigator.mediaDevices mocked with Object.defineProperty + vi.fn() in beforeEach"
    - "AudioContext and MediaRecorder mocked globally as window properties in tests"
    - "LevelBars idle-state tested with analyser: null prop (no real AudioContext needed)"

key-files:
  created:
    - "client/vitest.config.ts"
    - "client/src/views/HomeView.test.ts"
    - "client/src/components/LevelBars.test.ts"
  modified: []

key-decisions:
  - "Wave 0 stub approach: test files created before HomeView.vue and LevelBars.vue exist; import failures are the expected failing baseline"
  - "navigator.mediaDevices.getUserMedia mocked via Object.defineProperty with writable: true to avoid jsdom read-only restriction"
  - "LevelBars tests use analyser: null prop so no AudioContext mock is needed for idle-state rendering checks"
  - "MediaRecorder and AudioContext mocked globally on window in AUDIO-01 test for isRecording state assertion"

patterns-established:
  - "Pattern: Wave 0 stub-first TDD — create test files with failing stubs before any implementation"
  - "Pattern: jsdom browser API mocking — use vi.fn() and window property assignment for unavailable browser APIs"
  - "Pattern: Vitest config with vue() + vuetify() plugins and jsdom environment for Vue component tests"

requirements-completed:
  - AUDIO-01
  - AUDIO-02
  - AUDIO-03

# Metrics
duration: 1min
completed: 2026-05-13
---

# Phase 01 Plan 01: Wave 0 Test Stubs Summary

**Vitest config with jsdom environment and three Wave-0 failing test stubs covering AUDIO-01 (record toggle), AUDIO-02 (mic denial UX), and AUDIO-03 (level bar rendering)**

## Performance

- **Duration:** 1 min
- **Started:** 2026-05-13T09:41:22Z
- **Completed:** 2026-05-13T09:42:44Z
- **Tasks:** 2
- **Files modified:** 3

## Accomplishments
- Created Vitest configuration file with jsdom environment and globals enabled, wired with Vue and Vuetify plugins for component testing
- Created HomeView.test.ts with five test cases covering AUDIO-01 (getUserMedia called on click, isRecording set true) and AUDIO-02 (micDenied true on rejection, v-alert shown, button disabled)
- Created LevelBars.test.ts with four test cases covering AUDIO-03 (renders 8 bars, idle class applied/removed by active prop, correct aria-label)
- Established Wave 0 TDD baseline: all tests fail at import until Plan 02 installs packages and Plan 03 creates the component files

## Task Commits

Each task was committed atomically:

1. **Task 1: Vitest config and HomeView test stubs (AUDIO-01, AUDIO-02)** - `c8b14f3` (test)
2. **Task 2: LevelBars test stub (AUDIO-03)** - `655741e` (test)

**Plan metadata:** (docs commit follows this summary)

## Files Created/Modified
- `client/vitest.config.ts` - Vitest config: jsdom environment, globals true, vue() + vuetify() plugins
- `client/src/views/HomeView.test.ts` - AUDIO-01 and AUDIO-02 stub tests with getUserMedia mocking
- `client/src/components/LevelBars.test.ts` - AUDIO-03 stub tests using analyser: null prop for idle state

## Decisions Made
- Wave 0 stub approach chosen: test files written before implementation files exist so that executor has a failing-test baseline
- navigator.mediaDevices mocked via Object.defineProperty with writable: true because jsdom makes it read-only by default
- LevelBars tests pass analyser: null to avoid needing AudioContext mock in jsdom for idle state checks
- MediaRecorder and AudioContext mocked as window properties in the isRecording test to prevent "not a constructor" errors

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
None.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Wave 0 contract satisfied: every requirement (AUDIO-01, AUDIO-02, AUDIO-03) has a test stub
- Plan 02 must install test dependencies (`npm install --save-dev vitest @vue/test-utils jsdom`) and create the monorepo scaffold before tests can run
- Plan 03 must implement HomeView.vue and LevelBars.vue to make these tests green

---
*Phase: 01-scaffold-recording*
*Completed: 2026-05-13*
