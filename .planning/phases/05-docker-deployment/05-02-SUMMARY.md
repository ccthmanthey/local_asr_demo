---
phase: 05-docker-deployment
plan: "02"
subsystem: infra
tags: [docker, nginx, multi-stage-build, onnx, wasm, security-headers, csp, coop, coep]

requires:
  - phase: 05-docker-deployment-01
    provides: "asr.worker.ts VITE_LOCAL_MODELS conditional and createWebHistory router (plan 01 scope)"

provides:
  - "3-stage Dockerfile: node:22-alpine build → alpine:3.20 model download → nginx:alpine serve"
  - "nginx.conf with SPA fallback, 7 security headers, add_header_inherit, gzip, ONNX MIME type"
  - "docker-compose.yml: single-command deployment on port 8080 with wget healthcheck"
  - ".dockerignore: excludes node_modules, .git, .planning, server/, client/dist"

affects:
  - deployment-operations
  - phase-05-verification

tech-stack:
  added:
    - "Docker multi-stage build (node:22-alpine, alpine:3.20, nginx:alpine)"
    - "docker compose v5.1.3"
    - "nginx:alpine 1.29.8"
  patterns:
    - "Multi-stage Dockerfile: build/download/serve stages for minimal final image"
    - "add_header_inherit on: prevents silent security header loss in nginx child location blocks"
    - "Separate RUN layers per large ONNX file for granular Docker layer cache"

key-files:
  created:
    - Dockerfile
    - .dockerignore
    - nginx.conf
    - docker-compose.yml

key-decisions:
  - "Separate RUN layers for each ONNX model file (~200-336 MB each) to maximize Docker layer cache reuse on rebuild"
  - "add_header_inherit on in /assets/ and /models/ location blocks prevents silent CSP/COOP/COEP drop (nginx Pitfall 1)"
  - "wget -qL for HuggingFace downloads: -q quiet, -L follows 307 redirects to CDN"
  - "nginx:alpine healthcheck uses wget (not curl) — curl is absent from nginx:alpine"
  - "COOP + COEP headers are a functional requirement (not just hardening): SharedArrayBuffer used 6x in WASM bundle"

patterns-established:
  - "Pattern: Multi-stage Dockerfile with dedicated model download stage isolates large binary downloads from app build"
  - "Pattern: add_header_inherit on in child nginx location blocks to inherit server-level security headers"

requirements-completed:
  - DOCK-01
  - DOCK-02
  - DOCK-03
  - ORCH-01
  - ORCH-02
  - NGINX-01
  - NGINX-02
  - NGINX-03
  - NGINX-04
  - NGINX-05

duration: 8min
completed: 2026-05-18
---

# Phase 05 Plan 02: Docker Infrastructure Summary

**3-stage Dockerfile baking Whisper ONNX models into nginx:alpine container with full security header suite (CSP+COOP+COEP+X-Frame+Permissions) and single-command `docker compose up -d` deployment**

## Performance

- **Duration:** 8 min
- **Started:** 2026-05-18T00:00:00Z
- **Completed:** 2026-05-18T00:08:00Z
- **Tasks:** 2
- **Files modified:** 4

## Accomplishments

- 3-stage Dockerfile: Node 22 Alpine compiles Vue SPA, Alpine 3.20 downloads ~730 MB of Whisper ONNX model files from HuggingFace, nginx:alpine serves everything from a single self-contained image
- nginx.conf with SPA history-mode fallback (`try_files`), 7 security headers including COOP+COEP required for SharedArrayBuffer, `add_header_inherit on` in child locations preventing silent header loss, gzip, ONNX MIME type, 1-year immutable cache for hashed assets
- docker-compose.yml exposes port 8080 with `restart: unless-stopped`, wget-based healthcheck (curl absent from nginx:alpine)
- .dockerignore excludes all build artifacts, node_modules, .git, .planning, and server/ to keep Docker context lean

## Task Commits

1. **Task 1: Create Dockerfile and .dockerignore** - `61e2bc9` (feat)
2. **Task 2: Create nginx.conf and docker-compose.yml** - `d19f469` (feat)

**Plan metadata:** see final docs commit

## Files Created/Modified

- `Dockerfile` - 3-stage multi-stage build: node:22-alpine (build) → alpine:3.20 (model download) → nginx:alpine (serve)
- `.dockerignore` - Excludes node_modules, .git, .planning, server/, client/dist, *.md
- `nginx.conf` - SPA fallback, 7 security headers, add_header_inherit, gzip, ONNX MIME type, cache policies
- `docker-compose.yml` - Single service, port 8080, restart unless-stopped, wget healthcheck

## Decisions Made

- Separate RUN layer per ONNX file (decoder ~222 MB, fp16 encoder ~168 MB, fp32 encoder ~336 MB) to maximize Docker layer cache on partial rebuilds
- `add_header_inherit on` in `/assets/` and `/models/` child location blocks: without this, nginx silently drops all server-level security headers (CSP, COOP, COEP, etc.) for any response from those locations
- COOP (`same-origin`) and COEP (`require-corp`) headers treated as functional requirements: the Vite-built asr.worker bundle has 6 uses of `SharedArrayBuffer`; without these headers the threaded ONNX Runtime WASM backend fails silently in Chromium
- healthcheck uses `wget -qO-` not `curl`: curl is not installed in nginx:alpine

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required. The container downloads models at `docker build` time and requires internet access only during the build.

## Next Phase Readiness

All four Docker infrastructure files are in place at repo root. The app can now be containerized with:

```bash
docker compose up -d
```

The container serves the Vue SPA and Whisper ONNX model files from port 8080. All security headers (CSP, COOP, COEP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy) are configured. A build-time internet connection (~730 MB from HuggingFace) is required.

---
*Phase: 05-docker-deployment*
*Completed: 2026-05-18*
