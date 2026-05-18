---
gsd_state_version: 1.0
milestone: v1.1
milestone_name: Docker Deployment
status: complete
stopped_at: 05-03 executed and operator-verified — Phase 5 complete
last_updated: "2026-05-18T09:55:00.000Z"
last_activity: 2026-05-18 -- Phase 5 complete (all 3 plans executed + operator verified)
progress:
  total_phases: 1
  completed_phases: 1
  total_plans: 3
  completed_plans: 3
  percent: 100
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-05-13)

**Core value:** Prove that production-quality voice dictation (German + English) can run privately, entirely in the browser, with no external dependencies.
**Current focus:** All milestones complete — v1.0 MVP and v1.1 Docker Deployment shipped.

## Phase Progress

| Phase | Name | Status | Plans |
|-------|------|--------|-------|
| 5 | Docker Deployment | ✅ Complete | 3/3 complete |

## Decisions

- Wave 0 stub-first TDD: test files created before implementation files exist to establish a failing-test baseline (AUDIO-01, AUDIO-02, AUDIO-03)
- navigator.mediaDevices mocked via Object.defineProperty with writable: true (jsdom read-only restriction)
- LevelBars tests use analyser: null prop so no AudioContext mock needed for idle-state checks
- MediaRecorder and AudioContext mocked as window properties in isRecording test to prevent "not a constructor" errors in jsdom
- skipLibCheck: true required for Vuetify 4 + vue-tsc 3 GlobalComponents type compatibility
- ignoreDeprecations: "6.0" required for TypeScript 6.0 baseUrl deprecation in tsconfig.app.json
- tsconfig.node.json uses target ESNext + lib ESNext + types: ["node"] for Vite/Vitest node type resolution
- tsconfig.json uses files: [] + references-only to prevent TS6305 errors from Wave 0 test stubs
- Test files excluded from tsconfig.app.json so Wave 0 stubs do not block type-check
- Vuetify plugin: defaultTheme explicitly set to light — Vuetify 4 changed default from light to system (D-04)
- Local script-setup reactive state used in HomeView — no Pinia store for Phase 1 scope
- AudioContext created inside startRecording() click handler to satisfy Chrome autoplay policy (T-03-03)
- stopRecording calls getTracks().forEach(t => t.stop()) to release mic indicator (T-03-04)
- VMain and VAlert stubbed in test-setup.ts — VMain needs layout provider, VAlert type prop not a DOM attribute
- Reflect.construct patched in test-setup.ts — Vitest 4 changed behavior for vi.fn(arrowFn) with new operator (arrow fns cannot be constructors via Reflect.construct); patch falls back to calling arrow fn directly
- getByteFrequencyData existence guard added to LevelBars.vue for mock-resilient rAF loop
- handleMessage exported alongside self.addEventListener to enable direct test imports without a real Worker environment (02-01)
- env.allowLocalModels=false set at module scope in asr.worker.ts to prevent filesystem access in browser worker (T-02-02) (02-01)
- No language parameter in transcriber call — auto-detect handles German and English (D-10/ASR-02) (02-01)
- Load errors (pipeline init failures) caught and posted as { status: error, message } to prevent silent worker crashes (02-01)
- Regular function (not arrow fn) used in vi.fn Worker constructor mock for Vitest 4 Reflect.construct compatibility (02-02)
- Two-path toggleRecording: first click lazy-inits Worker + waits for ready, subsequent clicks start recording directly (D-05/D-06) (02-02)
- AUDIO-01/AUDIO-02 tests updated to reflect new two-path flow — getUserMedia only called after worker { status: ready } (02-02)
- VTextarea stubbed in test-setup.ts to forward readonly prop as DOM attribute for test assertions (02-02)
- AsrBackend.transcribe() accepts Blob per D-06; audio conversion (blobToFloat32Array) is backend-internal in BrowserAsrBackend (04-01)
- addEventListener used instead of onmessage= to allow concurrent init/transcribe handlers on same worker (RESEARCH Pitfall 3) (04-01)
- VITE_ASR_BACKEND ?? 'browser' default; createBackend factory throws for server/unknown values (T-04-01 mitigation) (04-01)
- vi.stubEnv('VITE_ASR_BACKEND', '') stubs to empty string not undefined; factory test for "unset" must omit stub entirely so ?? kicks in (04-01)
- isLoadingModel stays as local ref in HomeView — controls loading UI around asr.init(), not coupled to backend lifecycle (04-02)
- isTranscriptVisible stays as local ref in HomeView — set to true after asr.transcribe() resolves (04-02)
- HomeView tests mock vi.mock('../asr/useAsr') boundary returning plain writable refs (not readonly()) for direct test control (04-02)
- transcribe() in useAsr.ts does not re-throw — sets error.value; HomeView stopRecording onstop handles toast feedback (04-02)
- createWebHistory() replaces createWebHashHistory() in main.ts — enables nginx SPA fallback (try_files) for Docker deployment (D-01) (05-01)
- VITE_LOCAL_MODELS conditional at module scope in asr.worker.ts — Vite replaces as string literal at build time; true=nginx local models, unset=HuggingFace CDN (D-08) (05-01)
- vi.doMock + vi.resetModules + dynamic import pattern for per-test module re-evaluation with different env stubs in Vitest (05-01)
- nginx add_header_inherit on does not propagate server-level headers in nginx 1.29.8; use expires directive (not add_header Cache-Control) in location blocks so server-level add_header directives are inherited (05-02+05-03)
- onnxruntime-web 1.26.0-dev overwrites wasmPaths to jsdelivr CDN when crossOriginIsolated=true (COOP+COEP); fix: copy ORT WASM files to dist/wasm/ in Dockerfile and set env.backends.onnx.wasm.wasmPaths='/wasm/' in asr.worker.ts (05-03)
- Docker healthcheck uses http://127.0.0.1/ (not localhost) — Alpine resolves localhost→::1 (IPv6) first; nginx must also listen [::]:80 for dual-stack (05-02)
- CSP requires style-src 'unsafe-inline' and font-src data: for Vuetify 4 — Vuetify injects inline <style> for MD3 CSS custom properties and embeds Material Design Icons as data:font/woff2 URIs (05-02+05-03)

## Last Session

- **Timestamp:** 2026-05-18T09:55:00Z
- **Stopped at:** Phase 5 complete — all plans executed, operator verified transcription works
- **Resume:** N/A — milestone complete

## Deferred Items

Items acknowledged and deferred at milestone close on 2026-05-13:

| Category | Item | Status |
|----------|------|--------|
| debug | english-asr-not-recognized | diagnosed |
| debug | no-model-ready-indicator | diagnosed |

---
*Initialized: 2026-05-13*
*Phase 1 planned: 2026-05-13*
*01-01 executed: 2026-05-13*
*01-02 executed: 2026-05-13*
*01-03 executed: 2026-05-13*
*02-01 executed: 2026-05-13*
*02-02 executed: 2026-05-13*
*04-01 executed: 2026-05-13*
*04-02 executed: 2026-05-13*
*05-01 executed: 2026-05-18*
*05-02 executed: 2026-05-18*
*05-03 executed: 2026-05-18*
*Phase 5 complete: 2026-05-18*
*v1.1 Docker Deployment shipped: 2026-05-18*

## Current Position

Phase 5 complete. Milestone v1.1 shipped.

All planned requirements delivered:
- DOCK-01/02/03: Multi-stage Dockerfile, .dockerignore, VITE_LOCAL_MODELS build ARG
- ORCH-01/02: docker-compose.yml with healthcheck and restart policy
- NGINX-01–05: SPA fallback, MIME types, security headers, cache control, gzip
- DOCS-01: DEPLOYMENT.md in German with full operator instructions
