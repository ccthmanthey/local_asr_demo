# Phase 5: Docker Deployment - Context

**Gathered:** 2026-05-13
**Status:** Ready for planning

<domain>
## Phase Boundary

Containerize the Vue SPA with Nginx as a static file server for production deployment on a Linux server. The container serves the built app AND the Whisper ONNX model files locally — no external network connections needed at runtime. Ships with `docker compose up -d` as a single-command deployment.

</domain>

<decisions>
## Implementation Decisions

### Router Mode
- **D-01:** Switch from `createWebHashHistory()` to `createWebHistory()` in `client/src/main.ts` for cleaner production URLs
- **D-02:** Vite base path stays at root `/` — no subpath configuration needed
- **D-03:** Nginx `try_files $uri $uri/ /index.html` handles SPA history-mode fallback
- **D-04:** No changes to Vite dev server config for history mode — Vite handles it natively

### Model File Serving
- **D-05:** Whisper ONNX model files are served locally from the Docker container — no HuggingFace CDN dependency at runtime
- **D-06:** Model files are downloaded from HuggingFace during the Docker build stage and baked into the image (~170 MB additional image size)
- **D-07:** Use latest model version (default branch) — no revision pinning
- **D-08:** Modify `client/src/workers/asr.worker.ts` to use a configurable model URL — local nginx in production, HuggingFace CDN in dev
- **D-09:** Nginx serves model files from a `/models/` path with correct MIME types for `.onnx` and `.wasm` files

### Deployment Configuration
- **D-10:** Docker Compose exposes port 8080 on the host
- **D-11:** Container uses `restart: unless-stopped` policy
- **D-12:** Multi-stage Dockerfile: Node build stage → model download stage → Nginx serve stage

### Security Headers
- **D-13:** Strict self-only CSP: `default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; connect-src 'self'` — no external connections permitted
- **D-14:** Standard hardened security headers: X-Frame-Options: DENY, X-Content-Type-Options: nosniff, Referrer-Policy: strict-origin-when-cross-origin, Permissions-Policy: microphone=self

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Project Context
- `.planning/PROJECT.md` — Project overview, core value, constraints, key decisions
- `.planning/REQUIREMENTS.md` — All 11 requirements (DOCK-01..03, ORCH-01..02, NGINX-01..05, DOCS-01) with acceptance criteria
- `.planning/ROADMAP.md` — Phase 5 goal, success criteria, requirement traceability

### Existing Code (must understand before modifying)
- `client/src/main.ts` — Router configuration (must change from hash to history mode)
- `client/src/workers/asr.worker.ts` — ASR worker with model loading (must add configurable model URL)
- `client/src/asr/browser-backend.ts` — Browser ASR backend (may need model URL passthrough)
- `client/vite.config.ts` — Vite build configuration (base path, optimizeDeps)
- `client/package.json` — Build scripts (`vue-tsc --build && vite build`)

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `client/dist/` — Pre-built production output (index.html + hashed assets in assets/)
- `client/vite.config.ts` — Build config with `optimizeDeps.exclude: ['@huggingface/transformers']`

### Established Patterns
- ASR runs via `@huggingface/transformers` pipeline in a Web Worker (`client/src/workers/asr.worker.ts`)
- Model ID `onnx-community/whisper-small` used throughout — WebGPU with fp16 encoder + q4 decoder (~126 MB) or WASM with fp32 encoder + q4 decoder (~173 MB)
- `AsrBackend` interface with `createBackend()` factory enables backend swap without UI rewrite

### Integration Points
- `client/src/main.ts` line 6 — `createWebHashHistory()` → must change to `createWebHistory()`
- `client/src/workers/asr.worker.ts` — model pipeline initialization where model URL must become configurable
- Root directory — Dockerfile, docker-compose.yml, nginx.conf will be created here (alongside client/)

</code_context>

<specifics>
## Specific Ideas

- True zero-external-connection deployment: CSP blocks all external requests, models served from container
- Privacy story is complete: no data leaves the device AND no data enters from external sources at runtime
- Port 8080 avoids root privilege requirement and conflicts with existing services

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 5-Docker Deployment*
*Context gathered: 2026-05-13*
