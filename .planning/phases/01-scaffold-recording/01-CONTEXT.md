# Phase 1: Scaffold & Recording - Context

**Gathered:** 2026-05-13
**Status:** Ready for planning

<domain>
## Phase Boundary

A working Vue 3 + Vuetify 3 project scaffold with microphone recording. Deliverables: (1) the app compiles and runs with a Material Design 3 UI, (2) a single toggle button starts and stops audio recording with mic permission handling, (3) an animated level-bar indicator confirms the mic is capturing audio while recording is active. No ASR — no transcription in this phase.

Requirements: AUDIO-01 (start/stop button), AUDIO-02 (mic permission handling), AUDIO-03 (audio level indicator)

</domain>

<decisions>
## Implementation Decisions

### Audio Level Indicator (AUDIO-03)
- **D-01:** Use animated level bars — a group of 5–10 vertical CSS-animated columns driven by the Web Audio API `AnalyserNode`. Simple (no traffic-light gradient), clean MD3 look.
- **D-02:** No canvas waveform, no animated icon — level bars are the chosen approach.

### App Layout & Visual Chrome
- **D-03:** Centered card layout — a single MD3 card centered on a neutral background page. No top app bar in Phase 1.
- **D-04:** Light mode only — no dark mode toggle in this phase.
- **D-05:** Custom brand color `#00c9ec` (cyan) as the MD3 palette seed. Configure via `createVuetify` with `md3` theme using this seed color.

### Mic Permission Denied UX (AUDIO-02)
- **D-06:** On permission denial, show a persistent `v-alert` (outlined, warning severity) directly below the record button. Message is generic: "Microphone access was denied. Please allow mic access in your browser settings." No browser-specific instructions.
- **D-07:** When mic is denied, the record button is disabled and visually greyed out. It does NOT re-trigger the permission prompt on click.

### Scaffold Structure
- **D-08:** Create both `client/` and `server/` directories from the start to establish the final monorepo layout. A root `package.json` with `concurrently` wires up `npm run dev` at the repo level.
- **D-09:** `server/` is a bare minimum stub: `package.json` + `tsconfig.json` + an empty `src/index.ts`. No routes, no logic in Phase 1.

### Claude's Discretion
- Recording button design (FAB vs standard button, icon choice) — Claude decides, consistent with MD3 conventions.
- Number of level bars (anywhere in the 5–10 range) — Claude decides based on what looks balanced in the card layout.
- Exact wording of mic permission request explanation — Claude writes copy consistent with the generic tone above.
- Pinia store setup — Claude may use local component state or set up a minimal Pinia store; preference is whatever is cleanest for Phase 1 scope.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Project Requirements
- `.planning/REQUIREMENTS.md` — Full requirement definitions for AUDIO-01, AUDIO-02, AUDIO-03 with traceability
- `.planning/PROJECT.md` — Constraints (TypeScript strict mode, Vuetify 3 MD3 color tokens only, no cloud calls), key decisions table

### Roadmap
- `.planning/ROADMAP.md` §Phase 1 — Goal, success criteria, and phase boundary

### Technology
- No external spec files yet — stack choices (Vue 3 + Vite, Vuetify 3, `@xenova/transformers`, TypeScript strict) are documented in `.planning/PROJECT.md` and `CLAUDE.md`

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- None — greenfield project. No existing components or utilities.

### Established Patterns
- None yet — Phase 1 establishes the patterns.

### Integration Points
- Phase 1 creates the `client/src/` structure that Phase 2 (Whisper Integration) will extend with a Web Worker and ASR logic.
- The `server/src/index.ts` stub created here is the integration point Phase 4 (Architecture Cleanup) will expand.

</code_context>

<specifics>
## Specific Ideas

- Brand color `#00c9ec` was provided by the user — this exact value must be used as the Vuetify MD3 seed color.
- The customer demo context was emphasized — the centered card layout was chosen specifically because it's easy to screenshot and show to stakeholders.

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>

---

*Phase: 1-Scaffold & Recording*
*Context gathered: 2026-05-13*
