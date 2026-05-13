# Phase 5: Docker Deployment - Pattern Map

**Mapped:** 2026-05-13
**Files analyzed:** 7 new/modified files
**Analogs found:** 3 / 7 (4 are greenfield infrastructure with no codebase analog)

---

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|---|---|---|---|---|
| `client/src/main.ts` | config | request-response | `client/src/main.ts` (self — one-line change) | exact |
| `client/src/workers/asr.worker.ts` | worker/utility | event-driven | `client/src/workers/asr.worker.ts` (self — conditional block insertion) | exact |
| `client/src/workers/asr.worker.test.ts` | test | — | `client/src/workers/asr.worker.test.ts` (existing test file — add cases) | exact |
| `Dockerfile` | config | batch | none — no Dockerfile exists in repo | no analog |
| `docker-compose.yml` | config | request-response | none — no compose file exists in repo | no analog |
| `.dockerignore` | config | — | none — no dockerignore exists in repo | no analog |
| `nginx.conf` | config | request-response | none — no nginx config exists in repo | no analog |
| `DEPLOYMENT.md` | docs | — | none — no deployment docs exist in repo | no analog |

---

## Pattern Assignments

### `client/src/main.ts` (config, one-line router mode change)

**Analog:** `client/src/main.ts` (self — surgical replacement only)

**Current state** (`client/src/main.ts` lines 1-15):
```typescript
import { createApp } from 'vue'
import { createRouter, createWebHashHistory } from 'vue-router'
import vuetify from './plugins/vuetify'
import App from './App.vue'
import HomeView from './views/HomeView.vue'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [{ path: '/', component: HomeView }],
})

createApp(App)
  .use(vuetify)
  .use(router)
  .mount('#app')
```

**Change required (D-01):** Replace line 2 and line 8 only:
- Line 2: `createWebHashHistory` → `createWebHistory`
- Line 8: `createWebHashHistory()` → `createWebHistory()`

No other changes to this file. The import name changes from `createWebHashHistory` to `createWebHistory`; both are named exports from `vue-router`.

---

### `client/src/workers/asr.worker.ts` (worker, event-driven — conditional block insertion)

**Analog:** `client/src/workers/asr.worker.ts` (self — existing file, lines 1-3 replaced)

**Current state at modification point** (`client/src/workers/asr.worker.ts` lines 1-3):
```typescript
import { pipeline, env } from '@huggingface/transformers'

env.allowLocalModels = false
```

**Change required (D-08):** Remove line 3 (`env.allowLocalModels = false`) and insert the conditional block after line 1. The replacement block reads the Vite build-time env var and branches accordingly:

```typescript
import { pipeline, env } from '@huggingface/transformers'

// Production: VITE_LOCAL_MODELS=true baked in at docker build time via ARG/ENV.
// Dev:        VITE_LOCAL_MODELS unset → allowLocalModels stays false → HuggingFace CDN.
if (import.meta.env.VITE_LOCAL_MODELS === 'true') {
  env.allowLocalModels = true
  env.allowRemoteModels = false
  // env.localModelPath remains '/models/' (library default in browser context).
  // Worker fetches: GET /models/onnx-community/whisper-small/onnx/encoder_model.onnx
} else {
  env.allowLocalModels = false
  // env.allowRemoteModels = true (library default)
  // Worker fetches: https://huggingface.co/onnx-community/whisper-small/resolve/main/...
}
```

Everything from line 4 onward in the existing file (`type Transcriber`, `WorkerInMessage`, `WorkerOutMessage`, `PipelineSingleton`, etc.) remains unchanged.

**Key constraint:** `import.meta.env.VITE_*` values are replaced as string literals at `vite build` time (RESEARCH.md Pitfall 5). This is a build-time toggle, not a runtime env var.

---

### `client/src/workers/asr.worker.test.ts` (test — add 2 test cases to existing describe block)

**Analog:** `client/src/workers/asr.worker.test.ts` (existing file — extend, not rewrite)

**Existing test structure** (lines 1-13):
```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest'

const mockTranscriber = vi.fn().mockResolvedValue({ text: 'mock transcription' })
const mockPipeline = vi.fn().mockResolvedValue(mockTranscriber)

vi.mock('@huggingface/transformers', () => ({
  pipeline: mockPipeline,
  env: { allowLocalModels: true },
}))

const workerModule = await import('./asr.worker')
```

**Existing mock pattern for env** (line 9): The mock returns `env: { allowLocalModels: true }`. New tests need to check that the worker module sets `env.allowLocalModels` and `env.allowRemoteModels` based on `import.meta.env.VITE_LOCAL_MODELS`.

**Test cases to add** — follow the existing `it(...)` style in the `describe('ASR-02: worker message routing', ...)` block:

```typescript
it('sets env.allowLocalModels=true and env.allowRemoteModels=false when VITE_LOCAL_MODELS is "true"', async () => {
  // Vite replaces import.meta.env.VITE_LOCAL_MODELS at build time.
  // In tests, stub it via vi.stubGlobal or import.meta.env assignment before module import.
  // Pattern: assert on the mock env object's properties after module initialization.
  const mockEnv = { allowLocalModels: false, allowRemoteModels: true }
  vi.doMock('@huggingface/transformers', () => ({ pipeline: mockPipeline, env: mockEnv }))
  // Re-import with VITE_LOCAL_MODELS='true' in import.meta.env
  // assert: mockEnv.allowLocalModels === true, mockEnv.allowRemoteModels === false
})

it('sets env.allowLocalModels=false when VITE_LOCAL_MODELS is unset', async () => {
  // assert: env.allowLocalModels === false (HuggingFace CDN path used in dev)
})
```

**Vitest import.meta.env stub pattern** — follow existing `vi.stubGlobal` usage (lines 26-30 in existing tests):
```typescript
// Existing pattern used in this file for globals:
vi.stubGlobal('self', {
  postMessage: postMessageSpy,
  addEventListener: vi.fn(),
})
// Apply same approach: vi.stubGlobal('import', { meta: { env: { VITE_LOCAL_MODELS: 'true' } } })
// OR use define in vitest.config.ts if stubGlobal does not reach import.meta.env
```

---

### `Dockerfile` (config, batch — no analog in codebase)

**No analog found.** The repo has no existing Dockerfile. Use RESEARCH.md Pattern 1 (lines 193-245) as the authoritative template.

**Key implementation facts from research:**
- 3-stage build: `node:22-alpine AS build` → `alpine:3.20 AS models` → `nginx:alpine`
- Stage 1 runs `npm ci` then `npm run build` (confirmed build script: `vue-tsc --build && vite build` from `client/package.json` line 7)
- `ARG VITE_LOCAL_MODELS=true` must be declared before the `ENV` assignment and before `RUN npm run build` (Vite reads it via `import.meta.env` at build time)
- Stage 2: Alpine does NOT have wget by default — must `RUN apk add --no-cache wget` before downloads (RESEARCH.md Assumption A1 is wrong; add the apk command)
- Stage 2 downloads 3 ONNX files + 9 JSON files into `/models/onnx-community/whisper-small/`
- Stage 3: `COPY nginx.conf /etc/nginx/conf.d/default.conf`, `COPY --from=build /app/client/dist /usr/share/nginx/html`, `COPY --from=models /models /usr/share/nginx/html/models`
- `EXPOSE 80` (container internal port is 80; host mapping to 8080 is in docker-compose.yml per D-10)

---

### `docker-compose.yml` (config, request-response — no analog in codebase)

**No analog found.** Use RESEARCH.md Pattern 4 (lines 338-354) as the authoritative template.

**Key implementation facts from research:**
- Single service named `app`
- `build.context: .` with `args.VITE_LOCAL_MODELS: "true"` (build-time arg, not runtime env)
- `ports: ["8080:80"]` (D-10: host 8080 → container 80)
- `restart: unless-stopped` (D-11)
- Healthcheck: `wget -qO- http://localhost/ > /dev/null || exit 1` (NOT curl — not available in nginx:alpine)
- `interval: 30s`, `timeout: 10s`, `retries: 3`, `start_period: 5s`

---

### `.dockerignore` (config — no analog in codebase)

**No analog found.** Standard pattern: mirror .gitignore exclusions relevant to Docker context.

**Entries to include:**
```
node_modules
client/node_modules
client/dist
.git
.planning
*.md
server/
```

Rationale: `client/node_modules` is large (~500 MB); excluding it forces the build stage to run `npm ci` cleanly inside the container. `client/dist` prevents stale local builds from being copied instead of the fresh in-container build. `server/` is excluded because the container serves only the SPA.

---

### `nginx.conf` (config, request-response — no analog in codebase)

**No analog found.** Use RESEARCH.md Pattern 2 (lines 252-306) as the authoritative template.

**Critical implementation facts from research:**

1. **`add_header_inherit on;` is required** in `/assets/` and `/models/` location blocks. Without it, nginx silently drops all security headers from the `server {}` block for any response served from those locations (RESEARCH.md Pitfall 1).

2. **COOP + COEP headers are required for SharedArrayBuffer** (functional requirement, not optional hardening). The built bundle contains 6 uses of `SharedArrayBuffer` — without these headers the threaded WASM backend fails silently (RESEARCH.md Pitfall 2 + Security Domain section):
   ```
   Cross-Origin-Opener-Policy: same-origin
   Cross-Origin-Embedder-Policy: require-corp
   ```

3. **Full header set for `server {}` block** (D-13, D-14, plus COOP/COEP):
   ```
   Cross-Origin-Opener-Policy: same-origin always
   Cross-Origin-Embedder-Policy: require-corp always
   Content-Security-Policy: "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; connect-src 'self'" always
   X-Frame-Options: DENY always
   X-Content-Type-Options: nosniff always
   Referrer-Policy: strict-origin-when-cross-origin always
   Permissions-Policy: microphone=(self) always
   ```

4. **ONNX MIME type**: `.onnx` files must be served as `application/octet-stream`. nginx:alpine 1.29.8 does NOT include `.onnx` in mime.types — add a `types { application/octet-stream onnx; }` block inside `location /models/`. `.wasm` is already in nginx:alpine mime.types as `application/wasm wasm;` — no manual entry needed.

5. **Location block structure**:
   - `location /` → `try_files $uri $uri/ /index.html` (D-03, SPA history-mode fallback)
   - `location /assets/` → `add_header_inherit on;` + `Cache-Control: public, max-age=31536000, immutable always` (NGINX-04)
   - `location /models/` → `add_header_inherit on;` + `Cache-Control: no-cache always` + `types { application/octet-stream onnx; }` (NGINX-02)

6. **Gzip** (NGINX-05): `gzip on; gzip_vary on; gzip_types text/css text/javascript application/javascript application/json application/wasm image/svg+xml;`

---

### `DEPLOYMENT.md` (docs — no analog in codebase)

**No analog found.** Operator-facing documentation. Required content per DOCS-01:

- Build command: `docker build -t local-asr-poc .`
- Run command: `docker compose up -d`
- Port: host 8080
- Build-time internet requirement: ~730 MB downloaded from HuggingFace during `docker build`
- Image size: ~750 MB total
- VITE_LOCAL_MODELS is a build-time ARG (not overridable at runtime via `docker compose environment:`)
- Port override: set `HOST_PORT` in a `.env` file if 8080 is occupied (compose override)
- Health check verification: `docker inspect --format='{{.State.Health.Status}}' <container>`

---

## Shared Patterns

### Vitest Mock Pattern (apply to `asr.worker.test.ts` new cases)

**Source:** `client/src/workers/asr.worker.test.ts` lines 4-13
```typescript
vi.mock('@huggingface/transformers', () => ({
  pipeline: mockPipeline,
  env: { allowLocalModels: true },
}))

const workerModule = await import('./asr.worker')
```
The mock intercepts the `env` object that `asr.worker.ts` mutates. New test cases must use `vi.doMock` + dynamic re-import (instead of top-level `vi.mock`) to test different `import.meta.env.VITE_LOCAL_MODELS` values per test, since top-level `vi.mock` runs once before all tests.

### `vi.stubGlobal` Pattern (apply to new env tests)

**Source:** `client/src/workers/asr.worker.test.ts` lines 26-30
```typescript
vi.stubGlobal('self', {
  postMessage: postMessageSpy,
  addEventListener: vi.fn(),
})
```
Apply same `vi.stubGlobal` technique for `import.meta.env` if Vitest does not auto-replace it during test execution. Alternatively, configure `define` in `vitest.config.ts` — check existing config first (`client/vitest.config.ts` lines 1-17 shows no `define` block, so it must be added if needed).

### `beforeEach` Reset Pattern (apply to new test cases)

**Source:** `client/src/workers/asr.worker.test.ts` lines 18-30
```typescript
beforeEach(() => {
  workerModule.PipelineSingleton.instance = null
  mockTranscriber.mockResolvedValue({ text: 'mock transcription' })
  mockPipeline.mockResolvedValue(mockTranscriber)
  postMessageSpy = vi.fn()
  vi.stubGlobal('self', { ... })
})
```
New test cases that test the env flag conditional must also reset `PipelineSingleton.instance = null` between runs so the singleton does not carry state from previous tests.

---

## No Analog Found

| File | Role | Data Flow | Reason |
|------|------|-----------|--------|
| `Dockerfile` | config | batch | No Dockerfile exists anywhere in the repo |
| `docker-compose.yml` | config | request-response | No compose file exists anywhere in the repo |
| `.dockerignore` | config | — | No dockerignore exists anywhere in the repo |
| `nginx.conf` | config | request-response | No nginx config exists anywhere in the repo |
| `DEPLOYMENT.md` | docs | — | No deployment documentation exists in the repo |

For all 5 greenfield files, RESEARCH.md Patterns 1–4 (lines 192–354) are the authoritative templates. They are verified against live Docker/nginx versions and the local node_modules source.

---

## Metadata

**Analog search scope:** `/Users/thma/repos/local_asr_poc/` (entire repo)
**Files scanned:** `client/src/main.ts`, `client/src/workers/asr.worker.ts`, `client/src/workers/asr.worker.test.ts`, `client/src/asr/browser-backend.ts`, `client/src/test-setup.ts`, `client/vitest.config.ts`, `client/vite.config.ts`, `client/package.json`
**Pattern extraction date:** 2026-05-13
