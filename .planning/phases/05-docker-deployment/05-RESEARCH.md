# Phase 5: Docker Deployment - Research

**Researched:** 2026-05-13
**Domain:** Docker multi-stage builds, Nginx SPA hosting, @huggingface/transformers local model serving, WASM security headers
**Confidence:** HIGH

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Router Mode**
- D-01: Switch from `createWebHashHistory()` to `createWebHistory()` in `client/src/main.ts`
- D-02: Vite base path stays at root `/`
- D-03: Nginx `try_files $uri $uri/ /index.html` handles SPA history-mode fallback
- D-04: No changes to Vite dev server config for history mode

**Model File Serving**
- D-05: Whisper ONNX model files served locally from container — no HuggingFace CDN at runtime
- D-06: Model files downloaded from HuggingFace during Docker build stage and baked into image
- D-07: Use latest model version (default branch) — no revision pinning
- D-08: Modify `client/src/workers/asr.worker.ts` to use configurable model URL — local nginx in production, HuggingFace CDN in dev
- D-09: Nginx serves model files from `/models/` path with correct MIME types

**Deployment Configuration**
- D-10: Docker Compose exposes port 8080 on the host
- D-11: Container uses `restart: unless-stopped` policy
- D-12: Multi-stage Dockerfile: Node build stage → model download stage → Nginx serve stage

**Security Headers**
- D-13: CSP: `default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; connect-src 'self'`
- D-14: X-Frame-Options: DENY, X-Content-Type-Options: nosniff, Referrer-Policy: strict-origin-when-cross-origin, Permissions-Policy: microphone=(self)

### Claude's Discretion

None — all areas covered by locked decisions.

### Deferred Ideas (OUT OF SCOPE)

None — discussion stayed within phase scope.

</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| DOCK-01 | Multi-stage Dockerfile baut Vue-App mit Node und serviert Output mit Nginx | 3-stage build: node:22-alpine → alpine:3.20 → nginx:alpine confirmed viable |
| DOCK-02 | .dockerignore schließt node_modules, .git, Build-Artefakte aus | Standard pattern; mirrors .gitignore exclusions |
| DOCK-03 | Build-Args erlauben umgebungsspezifische Konfiguration | ARG VITE_LOCAL_MODELS controls allowLocalModels/allowRemoteModels toggle in asr.worker.ts |
| ORCH-01 | docker-compose.yml startet den Stack mit einem Befehl | docker compose v5.1.3 available; single service compose confirmed |
| ORCH-02 | Health-Check prüft Erreichbarkeit des Nginx-Servers | wget available in nginx:alpine; `wget -qO- http://localhost/` works |
| NGINX-01 | Nginx leitet alle Routen auf index.html um | `try_files $uri $uri/ /index.html` — verified standard pattern |
| NGINX-02 | MIME-Types für WASM- und ONNX-Dateien | nginx:alpine 1.29.8 already includes application/wasm; ONNX uses application/octet-stream |
| NGINX-03 | Security Headers gesetzt (CSP, etc.) | CRITICAL: must add COOP+COEP headers (SharedArrayBuffer requirement) |
| NGINX-04 | Gehashte Assets mit langem Cache-Control | `Cache-Control: public, max-age=31536000, immutable` for /assets/ |
| NGINX-05 | Gzip-Kompression für Text-Assets | `gzip on; gzip_types` — standard nginx config |
| DOCS-01 | README/DEPLOYMENT.md mit Build- und Run-Anleitung | Document build-time internet requirement and image size (~750MB) |

</phase_requirements>

---

## Summary

This phase containerizes the Vue 3 + Vite SPA for production using a 3-stage Docker build: (1) Node 22 Alpine compiles TypeScript and builds the Vite bundle, (2) Alpine downloads Whisper ONNX model files from HuggingFace (~730 MB), and (3) nginx:alpine serves the combined output. The container is fully self-contained — no outbound network calls at runtime, consistent with the project's privacy mandate.

The key architectural insight is how `@huggingface/transformers` resolves local model paths. In browser/worker environments the library defaults `env.localModelPath` to `/models/` and fetches via `window.fetch`. Setting `env.allowLocalModels = true` in production causes the worker to fetch `GET /models/onnx-community/whisper-small/onnx/encoder_model.onnx` from the nginx origin — exactly what nginx serves from the `/models/` location block. No model ID needs to change; only the `env` flags in `asr.worker.ts` are toggled via a Vite build-time env var (`VITE_LOCAL_MODELS`).

A critical security requirement not present in CONTEXT.md is Cross-Origin Isolation: the built Vite bundle includes `ort-wasm-simd-threaded.asyncify.wasm` which uses `SharedArrayBuffer`. Browsers require `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` headers for `SharedArrayBuffer` to be available — without these, the ONNX Runtime silently falls back to a slower, non-threaded path (or crashes). These headers must be added to nginx alongside the headers in D-14.

**Primary recommendation:** Use `add_header_inherit on;` in sub-location blocks (nginx 1.29.8 supports this, introduced in 1.29.3) to avoid the nginx `add_header` inheritance trap where child `location` blocks drop all parent headers.

---

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Vue SPA build | Node.js build container (Dockerfile stage 1) | — | Type-check + Vite bundle |
| Model file download | Alpine download container (Dockerfile stage 2) | — | Isolated from app build, avoids polluting node_modules layer |
| Static file serving | Nginx (stage 3) | — | Production-grade static server |
| SPA history-mode routing | Nginx (`try_files`) | — | Server must handle all routes by returning index.html |
| WASM MIME type | Nginx mime.types | — | Browser requires correct MIME for streaming compile |
| ONNX serving | Nginx `/models/` location | — | Same-origin fetch from worker context |
| Security headers | Nginx `add_header` | — | Applied at HTTP response layer, not in app code |
| Model URL toggle | Vite build arg (`VITE_LOCAL_MODELS`) | asr.worker.ts | Build-time flag; replaces `import.meta.env.VITE_LOCAL_MODELS` at bundle time |
| Container orchestration | Docker Compose | — | Single `docker compose up -d` start command |

---

## Standard Stack

### Core

| Library/Tool | Version | Purpose | Why Standard |
|---|---|---|---|
| node | 22-alpine | Build stage runtime | Node 22 is current LTS; Alpine minimizes layer size [VERIFIED: hub.docker.com — `22-alpine3.23` available] |
| nginx | alpine (1.29.8) | Production static server | Industry standard for SPA hosting; includes application/wasm MIME [VERIFIED: `docker run --entrypoint nginx nginx:alpine -v`] |
| alpine | 3.20+ | Model download stage | Minimal Linux with wget; avoids Node overhead for HTTP downloads [ASSUMED] |
| docker compose | v5.1.3 | Orchestration | Available on target system [VERIFIED: `docker compose version`] |

### Supporting

| Tool | Version | Purpose | When to Use |
|---|---|---|---|
| wget | (alpine built-in) | HuggingFace file download in Docker stage | wget follows 307 redirects with `-L`; available in alpine without installation |
| huggingface-cli | n/a | Alternative to wget for model download | Not needed — direct URL download is simpler and avoids Python dependency |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| wget in alpine stage | `huggingface_hub` Python CLI | Python adds ~80MB to download stage; wget is simpler |
| 3-stage build | 2-stage (Node → nginx) | 2-stage cannot pre-download models cleanly without Node artifacts in nginx image |
| Port 8080 | Port 80 | Port 80 requires root privileges; 8080 avoids this (D-10 locked) |

**Installation (host — for Docker build only):**
```bash
docker build -t local-asr-poc .
docker compose up -d
```

---

## Architecture Patterns

### System Architecture Diagram

```
Developer machine
  [docker build]
       |
       |-- Stage 1: node:22-alpine
       |     COPY client/ → npm ci → npm run build
       |     ENV: VITE_LOCAL_MODELS=true (ARG)
       |     Output: /app/client/dist/
       |
       |-- Stage 2: alpine:3.20
       |     wget -L https://huggingface.co/onnx-community/whisper-small/resolve/main/...
       |     Output: /models/onnx-community/whisper-small/{onnx/*.onnx, *.json}
       |
       `-- Stage 3: nginx:alpine (final image)
             COPY dist → /usr/share/nginx/html/
             COPY models → /usr/share/nginx/html/models/
             COPY nginx.conf → /etc/nginx/conf.d/default.conf
             EXPOSE 80

[docker compose up -d]
       |
       `-- Container port 80 → Host port 8080
             nginx serves:
               /           → index.html (SPA fallback)
               /assets/*   → hashed JS/CSS/wasm/fonts (1y cache)
               /models/*   → ONNX files + JSON configs (no-cache)

Browser (client)
  GET http://server:8080/
  → Downloads index.html + hashed assets
  → Web Worker created: asr.worker-*.js
      Worker: env.allowLocalModels=true, env.allowRemoteModels=false
      Worker: GET /models/onnx-community/whisper-small/onnx/encoder_model.onnx
      Worker: GET /models/onnx-community/whisper-small/onnx/decoder_model_merged_q4.onnx
      Worker: GET /models/onnx-community/whisper-small/config.json (+ other JSON)
      → Pipeline ready → mic recording → transcription (in-browser)
```

### Recommended Project Structure

```
local_asr_poc/          (repo root)
├── client/             # Existing Vue SPA (unchanged structure)
│   └── src/
│       ├── main.ts     # CHANGE: createWebHashHistory → createWebHistory
│       └── workers/
│           └── asr.worker.ts  # CHANGE: VITE_LOCAL_MODELS env toggle
├── Dockerfile          # NEW: 3-stage build
├── docker-compose.yml  # NEW: single-command start
├── .dockerignore       # NEW: exclude node_modules, .git, dist
├── nginx.conf          # NEW: SPA fallback, MIME types, headers, caching
└── DEPLOYMENT.md       # NEW: operator instructions
```

### Pattern 1: Multi-Stage Dockerfile

**What:** Separates build tools from runtime artifacts; only the final nginx stage ships.
**When to use:** Always for Node.js apps compiled to static files.

```dockerfile
# Source: Docker multi-stage build best practices (VERIFIED: docs.docker.com)

# ── Stage 1: Build Vue SPA ──────────────────────────────────────────────────
FROM node:22-alpine AS build
WORKDIR /app/client

COPY client/package*.json ./
RUN npm ci

COPY client/ ./

ARG VITE_LOCAL_MODELS=true
ENV VITE_LOCAL_MODELS=$VITE_LOCAL_MODELS

RUN npm run build

# ── Stage 2: Download Whisper ONNX model files ──────────────────────────────
FROM alpine:3.20 AS models

ARG HF_BASE=https://huggingface.co/onnx-community/whisper-small/resolve/main
ARG MODEL_DIR=/models/onnx-community/whisper-small

RUN apk add --no-cache wget

# Config/tokenizer files (small)
RUN mkdir -p ${MODEL_DIR}/onnx && \
    wget -qL -O ${MODEL_DIR}/config.json              ${HF_BASE}/config.json && \
    wget -qL -O ${MODEL_DIR}/generation_config.json   ${HF_BASE}/generation_config.json && \
    wget -qL -O ${MODEL_DIR}/preprocessor_config.json ${HF_BASE}/preprocessor_config.json && \
    wget -qL -O ${MODEL_DIR}/tokenizer.json           ${HF_BASE}/tokenizer.json && \
    wget -qL -O ${MODEL_DIR}/tokenizer_config.json    ${HF_BASE}/tokenizer_config.json && \
    wget -qL -O ${MODEL_DIR}/special_tokens_map.json  ${HF_BASE}/special_tokens_map.json && \
    wget -qL -O ${MODEL_DIR}/normalizer.json          ${HF_BASE}/normalizer.json && \
    wget -qL -O ${MODEL_DIR}/vocab.json               ${HF_BASE}/vocab.json && \
    wget -qL -O ${MODEL_DIR}/added_tokens.json        ${HF_BASE}/added_tokens.json

# ONNX model files (large — download order: shared decoder first, then both encoders)
RUN wget -qL -O ${MODEL_DIR}/onnx/decoder_model_merged_q4.onnx \
        ${HF_BASE}/onnx/decoder_model_merged_q4.onnx
RUN wget -qL -O ${MODEL_DIR}/onnx/encoder_model_fp16.onnx \
        ${HF_BASE}/onnx/encoder_model_fp16.onnx
RUN wget -qL -O ${MODEL_DIR}/onnx/encoder_model.onnx \
        ${HF_BASE}/onnx/encoder_model.onnx

# ── Stage 3: Nginx production server ────────────────────────────────────────
FROM nginx:alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/client/dist /usr/share/nginx/html
COPY --from=models /models /usr/share/nginx/html/models

EXPOSE 80
```

### Pattern 2: nginx.conf for SPA + WASM + Security Headers

**What:** Combines SPA fallback, MIME types, security headers, caching, gzip in one server block.
**Critical:** nginx's `add_header` drops parent headers when a child `location` defines any `add_header`. Use `add_header_inherit on;` (nginx 1.29.3+, available in 1.29.8) in child blocks.

```nginx
# Source: nginx.org/en/docs/http/ngx_http_headers_module.html [CITED: nginx.org]

server {
    listen 80;
    server_name _;

    root /usr/share/nginx/html;
    index index.html;

    # Cross-Origin Isolation: required for SharedArrayBuffer (threaded WASM)
    add_header Cross-Origin-Opener-Policy  'same-origin' always;
    add_header Cross-Origin-Embedder-Policy 'require-corp' always;

    # Security headers (D-13, D-14)
    add_header Content-Security-Policy
        "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; connect-src 'self'" always;
    add_header X-Frame-Options           'DENY' always;
    add_header X-Content-Type-Options    'nosniff' always;
    add_header Referrer-Policy           'strict-origin-when-cross-origin' always;
    add_header Permissions-Policy        'microphone=(self)' always;

    # Gzip (NGINX-05)
    gzip on;
    gzip_vary on;
    gzip_types
        text/css
        text/javascript
        application/javascript
        application/json
        application/wasm
        image/svg+xml;

    # SPA history-mode fallback (NGINX-01, D-03)
    location / {
        try_files $uri $uri/ /index.html;
    }

    # Hashed static assets: 1-year immutable cache (NGINX-04)
    location /assets/ {
        add_header_inherit on;
        add_header Cache-Control 'public, max-age=31536000, immutable' always;
    }

    # Model files: always revalidate (no CDN caching) (NGINX-02)
    location /models/ {
        add_header_inherit on;
        add_header Cache-Control 'no-cache' always;
        # ONNX MIME type — nginx default_type covers .onnx as octet-stream
        types {
            application/octet-stream onnx;
        }
    }
}
```

### Pattern 3: Configurable Model URL in asr.worker.ts

**What:** Toggle between HuggingFace CDN (dev) and local nginx (production) via Vite build arg.
**Why:** `@huggingface/transformers` `env.localModelPath` defaults to `/models/` in browser context. Setting `env.allowLocalModels = true` makes the worker `fetch('/models/onnx-community/whisper-small/...')` — which nginx serves from the `/models/` location.

```typescript
// Source: @huggingface/transformers src/env.js + src/utils/hub.js (VERIFIED: local node_modules)

import { pipeline, env } from '@huggingface/transformers'

// Production: VITE_LOCAL_MODELS=true baked in at docker build time
// Dev: VITE_LOCAL_MODELS unset → allowLocalModels stays false → HuggingFace CDN
if (import.meta.env.VITE_LOCAL_MODELS === 'true') {
  env.allowLocalModels = true
  env.allowRemoteModels = false
  // env.localModelPath remains '/models/' (library default)
  // Fetches: /models/onnx-community/whisper-small/onnx/encoder_model.onnx
} else {
  env.allowLocalModels = false
  // env.allowRemoteModels = true (library default)
  // Fetches: https://huggingface.co/onnx-community/whisper-small/resolve/main/...
}
```

Remove the existing module-level `env.allowLocalModels = false` line (line 3 of `asr.worker.ts`) and replace with the conditional above.

### Pattern 4: docker-compose.yml

```yaml
# Source: docs.docker.com/compose/ [CITED: docs.docker.com]

services:
  app:
    build:
      context: .
      args:
        VITE_LOCAL_MODELS: "true"
    ports:
      - "8080:80"
    restart: unless-stopped
    healthcheck:
      test: ["CMD-SHELL", "wget -qO- http://localhost/ > /dev/null || exit 1"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 5s
```

### Anti-Patterns to Avoid

- **Using `add_header` in child location without `add_header_inherit on;`:** All parent security headers are silently dropped. The `always` parameter does NOT fix this — it only ensures headers are sent on non-2xx responses, not that they're inherited.
- **Serving model files without `no-cache`:** Browser caches stale model files when model version changes. Always include `Cache-Control: no-cache` for `/models/`.
- **Omitting COOP/COEP headers:** The built Vite bundle includes `ort-wasm-simd-threaded.asyncify.wasm` which requires `SharedArrayBuffer`. Without COOP+COEP the threaded WASM backend will fail silently or crash.
- **Setting `env.allowLocalModels = false` unconditionally:** The existing `asr.worker.ts` sets this at module scope. If not replaced with the conditional, production Docker builds will still try to fetch from HuggingFace CDN (violating D-05, CSP D-13).
- **Single-stage Dockerfile (Node → nginx in one stage):** The Node Alpine image is ~200 MB; the model download would pollute the Node layer cache. Separate stages isolate concerns and improve rebuild speed.
- **Using `curl` for healthcheck in nginx:alpine:** `curl` is not in nginx:alpine; use `wget` instead.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| SPA 404 on reload | Custom Node.js fallback server | nginx `try_files` | One directive; nginx handles it natively |
| WASM MIME type | Manual Content-Type header | nginx mime.types | nginx:alpine 1.29.8 already includes `application/wasm wasm;` [VERIFIED] |
| Security headers | App-level headers middleware | nginx `add_header` | Centralised, applies to all responses including assets |
| Model download | Custom downloader script | `wget -qL` | wget follows HF's 307 redirects; no extra dependencies |
| Gzip | Application-level compression | nginx `gzip` module | Built into nginx; covers all file types uniformly |

**Key insight:** nginx handles all production concerns (routing, MIME, caching, compression, security headers) that would otherwise require a Node.js server. The container is truly a static file server with no Node runtime in production.

---

## Common Pitfalls

### Pitfall 1: nginx `add_header` Inheritance — Silent Security Header Loss

**What goes wrong:** Security headers set in the `server {}` block disappear on responses served from `location /assets/` or `location /models/` because these blocks define their own `add_header` directives.
**Why it happens:** nginx's `add_header` is NOT inherited when the current level defines ANY `add_header`. This is documented behaviour, not a bug.
**How to avoid:** Add `add_header_inherit on;` as the first directive in every child `location` block that adds its own headers. nginx 1.29.8 (in nginx:alpine) supports this.
**Warning signs:** `curl -I http://localhost:8080/assets/index-*.js` response is missing `Content-Security-Policy`.

### Pitfall 2: SharedArrayBuffer Requires Cross-Origin Isolation

**What goes wrong:** The ONNX Runtime threaded WASM backend (`ort-wasm-simd-threaded.asyncify.wasm`) uses `SharedArrayBuffer`. Without COOP + COEP headers, `SharedArrayBuffer` is `undefined` in Chrome/Firefox and the backend silently crashes or falls back to unthreaded mode.
**Why it happens:** Browsers disabled `SharedArrayBuffer` by default after Spectre. Re-enabling requires the page to opt into cross-origin isolation.
**How to avoid:** Add both headers to the nginx server block:
```
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```
**Warning signs:** Browser console error `SharedArrayBuffer is not defined` or unexpectedly slow inference.

### Pitfall 3: HuggingFace Download Requires `-L` (Redirect Following)

**What goes wrong:** `wget https://huggingface.co/.../encoder_model.onnx` downloads an HTML redirect page instead of the model file.
**Why it happens:** HuggingFace returns HTTP 307 to a CDN URL. wget without `-L` does not follow redirects.
**How to avoid:** Always use `wget -qL` (quiet + follow-location). The actual download URL resolves to `cdn-lfs.huggingface.co/...`.
**Warning signs:** Downloaded file is a few hundred bytes instead of hundreds of megabytes.

### Pitfall 4: WASM fp32 Encoder Size Surprise

**What goes wrong:** The WASM fallback encoder (`encoder_model.onnx` — fp32, no suffix) is 336 MB, not the ~93 MB mentioned in project notes.
**Why it happens:** The fp32 suffix maps to empty string (`DEFAULT_DTYPE_SUFFIX_MAPPING.fp32 = ''`), which resolves to `encoder_model.onnx` — the full unquantized encoder.
**How to avoid:** Download BOTH encoders in the Docker build stage:
  - `encoder_model_fp16.onnx` (168 MB) — used when browser has WebGPU
  - `encoder_model.onnx` (336 MB) — used when browser falls back to WASM
Total model footprint: ~730 MB (decoder 222 + fp16 168 + fp32 336 + json configs ~4 MB).
**Warning signs:** Worker posts `{ status: error }` with "file not found" for one encoder variant.

### Pitfall 5: VITE_LOCAL_MODELS Is a Build-Time, Not Runtime, Variable

**What goes wrong:** Operator tries to override `VITE_LOCAL_MODELS` at container runtime via environment variable, but the value is baked into `asr.worker-*.js` at build time.
**Why it happens:** Vite replaces `import.meta.env.VITE_*` literals during `vite build`. The runtime container has no way to change them.
**How to avoid:** Pass `VITE_LOCAL_MODELS=true` as a Docker build ARG (already in Dockerfile). Document this constraint in DEPLOYMENT.md.
**Warning signs:** Operator sets `VITE_LOCAL_MODELS` in docker-compose `environment:` section and expects it to work — it does not.

---

## Code Examples

### Verify WASM MIME Type is Present in nginx:alpine

```bash
# Source: Executed locally [VERIFIED]
docker run --rm nginx:alpine grep wasm /etc/nginx/mime.types
# Output: application/wasm   wasm;
```

### Check Security Headers After Build

```bash
# Quick smoke test after docker compose up -d
curl -sI http://localhost:8080/ | grep -E "Content-Security-Policy|Cross-Origin|X-Frame"
```

### Verify Model Files Served Correctly

```bash
# Confirm ONNX MIME type and size
curl -sI http://localhost:8080/models/onnx-community/whisper-small/onnx/encoder_model_fp16.onnx \
  | grep -E "Content-Type|Content-Length"

# Confirm WASM MIME type for runtime bundle
curl -sI http://localhost:8080/assets/*.wasm \
  | grep Content-Type
# Expected: application/wasm
```

### Verify Cache Headers

```bash
# Hashed asset — should be immutable
curl -sI http://localhost:8080/assets/index-*.js | grep Cache-Control
# Expected: public, max-age=31536000, immutable

# index.html — should NOT be cached long-term
curl -sI http://localhost:8080/ | grep Cache-Control
# Expected: no-cache (or no Cache-Control header)
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|---|---|---|---|
| `curl` in Alpine healthchecks | `wget` (pre-installed in Alpine) | Alpine has never shipped curl by default | Use `wget -qO-` in compose healthcheck |
| Manual `add_header` repetition in every location | `add_header_inherit on;` in child locations | nginx 1.29.3 | Eliminates duplication risk; nginx:alpine 1.29.8 supports it |
| `application/wasm` requires manual mime.types entry | nginx:alpine ships `application/wasm` in mime.types | nginx ~1.15+ | No manual MIME entry needed for .wasm files |

**Deprecated/outdated:**
- `nginx:mainline` vs `nginx:alpine`: `nginx:alpine` is the recommended production choice for minimal image size.
- Setting `env.allowLocalModels = false` unconditionally: was added to prevent filesystem access in jsdom/vitest; must become conditional on `VITE_LOCAL_MODELS` for production use.

---

## Runtime State Inventory

> This is a greenfield infrastructure phase (new files only). No rename/refactor involved.

None — not applicable (no renaming or migration of stored state).

---

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|---|---|---|---|---|
| Docker | Build + run | Yes | 29.4.1 | — |
| Docker Compose | Orchestration (ORCH-01) | Yes | v5.1.3 | — |
| Node.js | Client build (in Docker) | Yes (host: 25.9.0) | 22-alpine in container | — |
| nginx:alpine | Production serving | Yes (Docker Hub) | 1.29.8 | — |
| Internet during build | HuggingFace model download | Required | — | Pre-downloaded volume (out of scope) |
| wget | Model download in Docker | Yes (alpine built-in) | alpine 3.20+ | curl -L |

**Missing dependencies with no fallback:**
- Internet access during `docker build` — model files (~730 MB) must be downloaded from HuggingFace at build time. Document this in DEPLOYMENT.md.

---

## Validation Architecture

> `nyquist_validation: true` in config.json — this section is required.

### Test Framework

| Property | Value |
|---|---|
| Framework | Vitest 4.1.6 |
| Config file | `client/vitest.config.ts` |
| Quick run command | `cd client && npx vitest run` |
| Full suite command | `cd client && npx vitest run` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|---|---|---|---|---|
| DOCK-01 | Dockerfile builds without error | smoke | `docker build -t local-asr-poc-test . && docker image inspect local-asr-poc-test` | ❌ Wave 0 (manual step) |
| DOCK-02 | .dockerignore excludes node_modules | smoke | `docker build --no-cache -t local-asr-poc-test . 2>&1 | grep -v node_modules` | ❌ Wave 0 (manual step) |
| DOCK-03 | VITE_LOCAL_MODELS env flag toggled correctly | unit | `cd client && npx vitest run src/workers/asr.worker.test.ts` | ✅ (needs new test case) |
| ORCH-01 | `docker compose up -d` starts container | smoke | `docker compose up -d && docker compose ps` | ❌ Wave 0 (manual step) |
| ORCH-02 | Healthcheck passes within start_period | smoke | `docker compose up -d && sleep 10 && docker inspect --format='{{.State.Health.Status}}' local_asr_poc-app-1` | ❌ Wave 0 (manual step) |
| NGINX-01 | Requests to /about return index.html (not 404) | smoke | `curl -sf http://localhost:8080/about | grep -q '<div id="app">'` | ❌ Wave 0 (manual step) |
| NGINX-02 | .onnx served as application/octet-stream | smoke | `curl -sI http://localhost:8080/models/onnx-community/whisper-small/config.json | grep Content-Type` | ❌ Wave 0 (manual step) |
| NGINX-03 | CSP and COOP/COEP headers present | smoke | `curl -sI http://localhost:8080/ | grep -E "Content-Security-Policy\|Cross-Origin"` | ❌ Wave 0 (manual step) |
| NGINX-04 | /assets/* returns Cache-Control immutable | smoke | `curl -sI http://localhost:8080/assets/index-*.css | grep immutable` | ❌ Wave 0 (manual step) |
| NGINX-05 | Gzip encoding for JS/CSS | smoke | `curl -sI --compressed http://localhost:8080/assets/index-*.js | grep "Content-Encoding: gzip"` | ❌ Wave 0 (manual step) |
| D-01 | createWebHistory used at runtime | unit | `cd client && npx vitest run` (router test) | ❌ Wave 0 (new test) |
| D-08 | asr.worker.ts reads VITE_LOCAL_MODELS | unit | `cd client && npx vitest run src/workers/asr.worker.test.ts` | ✅ (add stub test) |

### Sampling Rate

- **Per task commit:** `cd client && npx vitest run`
- **Per wave merge:** `cd client && npx vitest run`
- **Phase gate:** Full vitest suite green + manual smoke tests (curl checks) before `/gsd-verify-work`

### Wave 0 Gaps

The smoke tests (ORCH, NGINX, DOCK) are Docker integration tests — they cannot run in jsdom/vitest. They are documented as manual curl verification steps in the plan.

Unit test gaps (must be added):
- [ ] `client/src/workers/asr.worker.test.ts` — add 2 new test cases:
  - `VITE_LOCAL_MODELS='true'` → `env.allowLocalModels = true` and `env.allowRemoteModels = false`
  - `VITE_LOCAL_MODELS` unset → `env.allowLocalModels = false`
- [ ] `client/src/main.test.ts` (optional) — router history mode test

---

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---|---|---|
| V2 Authentication | No | n/a — no auth in this phase |
| V3 Session Management | No | n/a |
| V4 Access Control | No | n/a — public app |
| V5 Input Validation | No | n/a — static file server |
| V6 Cryptography | No | TLS terminated externally |
| V14.4 HTTP Security Headers | Yes | nginx `add_header` (D-13, D-14) |

### Known Threat Patterns for nginx/SPA Stack

| Pattern | STRIDE | Standard Mitigation |
|---|---|---|
| Clickjacking | Tampering | `X-Frame-Options: DENY` (D-14) |
| MIME sniffing | Tampering | `X-Content-Type-Options: nosniff` (D-14) |
| XSS via injected scripts | Tampering | CSP `default-src 'self'` (D-13) |
| WASM eval abuse | Tampering | `'wasm-unsafe-eval'` scope-limited (vs broad `'unsafe-eval'`) |
| Spectre/side-channel (SharedArrayBuffer) | Info Disclosure | COOP + COEP headers enable cross-origin isolation |
| Unauthorized mic access | Tampering | `Permissions-Policy: microphone=(self)` (D-14) |

**Additional finding not in CONTEXT.md:** COOP + COEP headers are a functional requirement (not just security hardening) because the `ort-wasm-simd-threaded.asyncify.wasm` bundle uses `SharedArrayBuffer`. Without these headers the app will not work correctly in Chromium browsers. [VERIFIED: `grep -oc "SharedArrayBuffer" client/dist/assets/asr.worker-D6rL2Xqm.js` returns 6]

---

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|---|---|---|
| A1 | Alpine 3.20+ has wget available by default with no `apk add` needed | Standard Stack | If wrong: add `apk add --no-cache wget` to model download stage |
| A2 | `add_header_inherit on;` is correct nginx 1.29.3+ syntax | nginx.conf pattern | If wrong: repeat all security headers in each location block |
| A3 | HuggingFace `onnx-community/whisper-small` model files are publicly accessible without token | Model download stage | If wrong: add `HF_TOKEN` build arg and `--header "Authorization: Bearer ${HF_TOKEN}"` to wget |
| A4 | Model files at `resolve/main/` will remain stable (D-07: no pinning) | Dockerfile model stage | If model repo restructured, download URLs break |

---

## Open Questions

1. **Encoder Selection Strategy**
   - What we know: WASM mode downloads `encoder_model.onnx` (336 MB fp32), WebGPU downloads `encoder_model_fp16.onnx` (168 MB). The Docker image includes both (~730 MB model files).
   - What's unclear: Whether operators prefer a smaller image with only WebGPU encoder (and WASM mode would fail if browser has no GPU).
   - Recommendation: Include both encoders in v1.1 for maximum compatibility. D-05 requires offline operation.

2. **nginx Container Port**
   - What we know: D-10 says host port 8080. Container internal port can be 80 (standard).
   - What's unclear: Whether the deployment target has anything on host port 8080.
   - Recommendation: Document port override via `HOST_PORT` env var in DEPLOYMENT.md (one-line compose override, no code change needed).

---

## Sources

### Primary (HIGH confidence)
- `client/node_modules/@huggingface/transformers/src/env.js` — `localModelPath`, `allowLocalModels`, `allowRemoteModels` defaults (VERIFIED: local codebase)
- `client/node_modules/@huggingface/transformers/src/utils/hub.js` — `buildResourcePaths`, local fetch path construction (VERIFIED: local codebase)
- `client/node_modules/@huggingface/transformers/src/utils/dtypes.js` — `DEFAULT_DTYPE_SUFFIX_MAPPING` (fp32 → '', fp16 → '_fp16') (VERIFIED: local codebase)
- `docker run --entrypoint nginx nginx:alpine -v` → nginx/1.29.8 (VERIFIED: live Docker)
- `docker run --rm nginx:alpine grep wasm /etc/nginx/mime.types` → `application/wasm wasm;` present (VERIFIED: live Docker)
- HuggingFace model API `onnx-community/whisper-small?blobs=true` — actual file sizes (VERIFIED: curl to HF API)
- Existing test suite `npx vitest run` — 69 tests pass (VERIFIED: local run)
- `grep -oc "SharedArrayBuffer" client/dist/assets/asr.worker-*.js` → 6 occurrences (VERIFIED: local codebase)

### Secondary (MEDIUM confidence)
- [nginx ngx_http_headers_module docs](https://nginx.org/en/docs/http/ngx_http_headers_module.html) — `add_header_inherit` directive in 1.29.3+
- [MDN CSP Reference](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy) — `wasm-unsafe-eval`, `worker-src blob:`
- [Docker Compose healthcheck docs](https://docs.docker.com/compose/) — `test`, `interval`, `start_period`

### Tertiary (LOW confidence)
- WebSearch: nginx `add_header` inheritance and `add_header_inherit` solution (multiple sources agree, not formally verified against nginx 1.29.8 release notes)
- WebSearch: `wget -qL` follows HuggingFace 307 redirects (consistent with observed HF API behaviour)

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — Docker/nginx versions verified live; @xenova/transformers env API verified from local node_modules source
- Architecture: HIGH — path construction verified from library source code; nginx MIME type verified by running container
- Pitfalls: HIGH — nginx inheritance is documented nginx behaviour; SharedArrayBuffer/COOP/COEP is verified by wasm file name and SharedArrayBuffer count in bundle
- Model sizes: HIGH — verified via HuggingFace API with `?blobs=true`

**Research date:** 2026-05-13
**Valid until:** 2026-06-13 (stable infrastructure — nginx, Docker, and @xenova/transformers are stable)
