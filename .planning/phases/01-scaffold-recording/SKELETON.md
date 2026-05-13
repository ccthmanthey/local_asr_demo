---
phase: 01-scaffold-recording
created: 2026-05-13
skeleton_for: local-asr-poc
---

# Walking Skeleton: Local ASR Demo

## Capability Proven

**A user can open the app, click Record, speak into the microphone, and see the 8 audio level bars animate in response to their voice — the complete Phase 1 recording flow works end-to-end in the browser.**

No data is sent to any server. No transcription happens yet. This skeleton proves:
- The Vue 3 + Vuetify 4 + Vite build pipeline compiles and runs
- The browser's MediaDevices API is accessible and permission-gated correctly
- The Web Audio API AnalyserNode reads microphone amplitude data in real time
- The reactive UI responds to audio state changes without any backend

---

## Architectural Decisions

These decisions are established in Phase 1 and bind all subsequent phases. They are NOT up for renegotiation without explicit user approval.

| Concern | Decision | Binding Constraint | Source |
|---------|----------|--------------------|--------|
| Frontend framework | Vue 3 with `<script setup>` Composition API throughout | All `.vue` files use script setup lang="ts" — no Options API | CLAUDE.md |
| UI component library | Vuetify 4 (MD3, not shadcn, not Tailwind) | All UI uses Vuetify tags; no custom CSS overrides | CONTEXT.md D-05, CLAUDE.md |
| Build tool | Vite 8 with @vitejs/plugin-vue and vite-plugin-vuetify | Tree-shaking via plugin — do NOT manually import all components | RESEARCH.md |
| TypeScript | Strict mode everywhere (client + server) | `"strict": true` in all tsconfig files; no `any` escape hatches | CLAUDE.md |
| Theme | Light mode only, primary color #00c9ec | `defaultTheme: 'light'` set explicitly in createVuetify (Vuetify 4 changed default to 'system') | CONTEXT.md D-04, D-05 |
| Icons | Material Design Icons via @mdi/font CSS | All icons use mdi-* names via v-icon; no SVG icon components | RESEARCH.md |
| Font | Roboto via @fontsource/roboto (self-hosted) | No Google Fonts CDN call — consistent with "no external calls" ethos | RESEARCH.md |
| Routing | Vue Router 5 with hash history | createWebHashHistory — works without server config; no nginx fallback needed | RESEARCH.md |
| State management | Local component state in Phase 1 (Pinia available but unused) | Phase 2 may introduce Pinia if cross-component state is needed | CONTEXT.md Claude's Discretion |
| Testing | Vitest 4 + @vue/test-utils + jsdom | jsdom over happy-dom for better Web API compatibility; globals: true | RESEARCH.md, VALIDATION.md |
| Audio capture | Web Audio API (AnalyserNode) + MediaRecorder API | Browser-native; no audio libraries | CONTEXT.md D-01 |
| AudioContext lifecycle | Created inside click handler | Chrome autoplay policy: AudioContext created before user gesture starts suspended | RESEARCH.md Pitfall 3 |
| MediaStream cleanup | All tracks stopped individually on recording stop | `stream.getTracks().forEach(t => t.stop())` — required to clear browser mic indicator | RESEARCH.md Pitfall 5 |
| Monorepo layout | client/ and server/ with root coordinator package.json | concurrently wires `npm run dev` at root; each workspace has its own package.json | CONTEXT.md D-08 |
| Server stub | Minimal server/src/index.ts — no logic in Phase 1 | Phase 4 adds Express routes here; interface is established | CONTEXT.md D-09 |
| Audio processing location | Browser only — no server calls in Phase 1-3 | All ASR inference runs in-browser via @xenova/transformers (Phase 2) | PROJECT.md |

---

## Stack Touched in Phase 1

- [x] Vue 3 component model (script setup, ref, computed, watch, onUnmounted)
- [x] Vuetify 4 plugin (createVuetify, theme, icons)
- [x] Vite 8 build pipeline (vite.config.ts, vite-plugin-vuetify)
- [x] TypeScript strict mode (client and server tsconfigs)
- [x] Web Audio API (AudioContext, AnalyserNode, getByteFrequencyData)
- [x] MediaDevices API (getUserMedia, permission flow)
- [x] MediaRecorder API (start, stop, stream lifecycle)
- [x] Vue Router 5 (hash history, single route)
- [x] Vitest 4 + @vue/test-utils (jsdom, globals, vi.fn mocking)
- [x] requestAnimationFrame loop (LevelBars animation driver)
- [x] Monorepo root coordinator (concurrently, npm workspaces via prefix)

Not touched yet (established in later phases):
- [ ] @xenova/transformers (Phase 2: Whisper inference)
- [ ] Web Worker (Phase 2: off-main-thread inference)
- [ ] Pinia store (Phase 2 if needed for cross-component state)
- [ ] Express server routes (Phase 4: Architecture Cleanup)
- [ ] IndexedDB / Cache API (Phase 3: model caching)

---

## Directory Layout

Established by Phase 1 and must not be restructured without explicit decision:

```
local_asr_poc/
├── package.json              # root: concurrently dev script
├── client/
│   ├── package.json          # all frontend dependencies
│   ├── tsconfig.json         # project references root
│   ├── tsconfig.app.json     # src/ files, strict: true
│   ├── tsconfig.node.json    # vite.config.ts
│   ├── vite.config.ts        # vue() + vuetify() plugins
│   ├── vitest.config.ts      # jsdom environment, globals: true
│   ├── index.html            # Vite entry HTML
│   └── src/
│       ├── main.ts           # createApp + vuetify + router + mount
│       ├── App.vue           # root: <v-app><router-view /></v-app>
│       ├── plugins/
│       │   └── vuetify.ts    # createVuetify config (theme, icons)
│       ├── views/
│       │   └── HomeView.vue  # AUDIO-01, AUDIO-02, AUDIO-03 implementation
│       └── components/
│           └── LevelBars.vue # animated level bar component
└── server/
    ├── package.json          # typescript + tsx stub
    ├── tsconfig.json         # ES2022, commonjs, strict
    └── src/
        └── index.ts          # Phase 1 stub only (no logic)
```

Phase 2 additions go into:
- `client/src/workers/` — Web Worker for Whisper inference
- `client/src/composables/` — useAsr() composable (if needed)

Phase 4 additions go into:
- `server/src/routes/` — Express routes for ASR backend
- `server/src/types/` — AsrBackend interface

---

## Out of Scope / Deferred

| Feature | Deferred To | Reason |
|---------|-------------|--------|
| Whisper transcription | Phase 2 | Requires @xenova/transformers + Web Worker; Phase 1 proves recording pipeline first |
| Model download progress | Phase 3 | Depends on Phase 2 Worker message protocol |
| Toast notifications | Phase 3 | No ASR status events exist until Phase 2 |
| Privacy badge | Phase 3 | UI polish after core functionality proven |
| AsrBackend abstraction layer | Phase 4 | Interface design requires knowing Phase 2-3 implementation shape |
| Dark mode | Deferred (D-04) | User decision: light mode only for this demo |
| Canvas waveform | Deferred (D-02) | User decision: level bars chosen over canvas waveform |
| Pinia store | Not yet needed | Local component state sufficient for Phase 1; introduce in Phase 2 if needed |
| Real-time streaming transcription | v2 backlog | STREAM-01 — deferred to future release |
| Transcript history | v2 backlog | PERSIST-01 — not needed for one-session demo |

---

## How Subsequent Phases Build on This Skeleton

### Phase 2 — Whisper Integration

Extends HomeView.vue's `stopRecording()` function. After `mediaRecorder.stop()`, the recorded audio Blob (collected via MediaRecorder `ondataavailable`) is passed to a Web Worker that runs `@xenova/transformers` Whisper inference. The Worker posts a transcript string back to the main thread; HomeView displays it in a new transcript area.

The `analyserNode` architecture is already wired in Phase 1 and does not change. The LevelBars component is not modified in Phase 2.

### Phase 3 — UX Polish

Adds Vuetify toasts (v-snackbar) for recording start/stop events and transcription progress. Adds a model download progress indicator driven by Worker postMessage events. Adds a privacy badge chip to the card. No structural changes to HomeView — all additions are new child components or v-snackbar calls.

### Phase 4 — Architecture Cleanup

Adds an `AsrBackend` TypeScript interface in `client/src/types/asr.ts`. The `@xenova/transformers` Worker becomes one implementation of this interface. `server/src/index.ts` (established as a stub in Phase 1) gains Express routes implementing the same interface contract, allowing the UI to switch backends via config.

---

*Walking Skeleton created: 2026-05-13*
*Phase: 01-scaffold-recording*
*Skeleton decision: browser-only full stack (Web Audio API = data layer; no DB, no server in Phase 1)*
