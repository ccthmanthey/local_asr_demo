# Phase 4: Architecture Cleanup - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-05-13
**Phase:** 4-Architecture Cleanup
**Areas discussed:** Interface shape, Integration pattern, Server scope, Backend switching

---

## Interface Shape

### Abstraction level

| Option | Description | Selected |
|--------|-------------|----------|
| Transcribe-only | Just transcribe(audio): Promise<string>. Model loading, progress, lifecycle hidden. | |
| Init + transcribe | init() and transcribe(). Caller knows readiness but no progress. | |
| Full lifecycle | init(onProgress), transcribe(audio), dispose(). Progress callback for UI. | ✓ |

**User's choice:** Full lifecycle
**Notes:** Preserves progress bar UX for in-browser while keeping interface clean for server backends.

### Progress callback type

| Option | Description | Selected |
|--------|-------------|----------|
| Simple percentage | onProgress(percent: number) — just 0-100. | ✓ |
| Structured events | onProgress({ percent, loaded, total, status }) — richer data. | |

**User's choice:** Simple percentage
**Notes:** In-browser backend aggregates internally (already does this with progress_total).

### Return type

| Option | Description | Selected |
|--------|-------------|----------|
| Just string | transcribe(audio): Promise<string> — simplest possible. | ✓ |
| Result object | transcribe(audio): Promise<{ text: string }> — extensible. | |

**User's choice:** Just string

### Status getter

| Option | Description | Selected |
|--------|-------------|----------|
| No status getter | init() is idempotent. UI tracks readiness itself. | |
| Add isReady() | Boolean isReady() method. Cleaner than separate flag. | ✓ |

**User's choice:** Add isReady()

---

## Integration Pattern

### Abstraction location

| Option | Description | Selected |
|--------|-------------|----------|
| Vue composable | useAsr() composable returning reactive refs and methods. Idiomatic Vue 3. | ✓ |
| Plain service class | Non-reactive AsrService class. HomeView manages own reactive state. | |
| You decide | Claude picks cleanest approach. | |

**User's choice:** Vue composable

### Audio conversion placement

| Option | Description | Selected |
|--------|-------------|----------|
| Move to backend | Each backend handles own format. Composable passes Blob. | ✓ |
| Keep in composable | Composable converts to Float32Array. All backends get same format. | |
| You decide | Claude picks. | |

**User's choice:** Move to backend
**Notes:** Server backend could POST raw Blob; browser backend converts internally.

### Backend info visibility

| Option | Description | Selected |
|--------|-------------|----------|
| Expose backend info | Composable exposes reactive backendInfo (type, device). | ✓ |
| Hide it | Only expose isReady, progress, transcript, error. | |

**User's choice:** Expose backend info
**Notes:** Privacy chip and future UI can show "Running locally via WebGPU".

---

## Server Scope

### Server implementation

| Option | Description | Selected |
|--------|-------------|----------|
| Interface + docs only | Define interface, refactor in-browser, document swap. Matches success criteria. | ✓ |
| Add a skeleton server | Also create ServerAsrBackend + minimal Express route. | |
| Full server backend | Complete Express server with whisper.cpp bindings. | |

**User's choice:** Interface + docs only

### Documentation location

| Option | Description | Selected |
|--------|-------------|----------|
| Root README.md | Add section to project README. | |
| Separate BACKENDS.md | Dedicated file with interface contract and swap procedure. | ✓ |
| Inline JSDoc | Document in TypeScript file with JSDoc. | |

**User's choice:** Separate BACKENDS.md

---

## Backend Switching

### Selection mechanism

| Option | Description | Selected |
|--------|-------------|----------|
| Build-time env var | VITE_ASR_BACKEND=browser\|server in .env. Requires rebuild to switch. | ✓ |
| Runtime config | Config object or URL parameter. Switch without rebuilding. | |
| Code swap (manual) | Developer changes import. Simplest for PoC. | |

**User's choice:** Build-time env var

### Default behavior

| Option | Description | Selected |
|--------|-------------|----------|
| Default to browser | Works as before out of the box. Developer only sets var for server. | ✓ |
| Require explicit set | Fails with error if missing. Forces conscious choice. | |

**User's choice:** Default to browser

---

## Claude's Discretion

- File organization within client/src/ (services/, backends/, asr/)
- Internal restructuring of WorkerInMessage/WorkerOutMessage types
- Env var wiring mechanism (dynamic import, conditional import, factory function)
- dispose() behavior (terminate Worker vs release resources)

## Deferred Ideas

None — discussion stayed within phase scope.
