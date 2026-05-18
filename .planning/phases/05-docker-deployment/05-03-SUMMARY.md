---
phase: 05-docker-deployment
plan: "03"
subsystem: docs+ops
tags: [deployment, docs, verification, ort-wasm, csp, coep, nginx]

requires:
  - phase: 05-docker-deployment-01
    provides: "asr.worker.ts VITE_LOCAL_MODELS conditional, COEP wasmPaths override"
  - phase: 05-docker-deployment-02
    provides: "Dockerfile, nginx.conf, docker-compose.yml"

provides:
  - "DEPLOYMENT.md: operator-facing German documentation for Docker stack"
  - "Operator-verified end-to-end deployment: UI loads, mic button works, transcription succeeds"
  - "Three post-deployment bug fixes discovered and resolved during operator verification"

affects:
  - deployment-operations
  - phase-05-completion

tech-stack:
  patterns:
    - "nginx expires directive instead of add_header Cache-Control: avoids silent loss of server-level security headers in location blocks (add_header inheritance only applies when location has no add_header directives of its own)"
    - "ORT WASM files copied from node_modules to dist/wasm/ during Docker build: serves ort-wasm-simd-threaded.asyncify.{wasm,mjs} locally instead of fetching from jsdelivr CDN"
    - "env.backends.onnx.wasm.wasmPaths = '/wasm/': overrides onnxruntime-web CDN path set when crossOriginIsolated=true"

fixes-applied:
  - id: FIX-01
    symptom: "Docker healthcheck stuck 'unhealthy'"
    root-cause: "Alpine /etc/hosts resolves localhost → ::1 (IPv6); nginx only listened on IPv4; wget http://localhost/ failed connection refused"
    fix: "docker-compose.yml healthcheck URL changed to http://127.0.0.1/; nginx.conf added listen [::]:80 for IPv6 dual-stack"

  - id: FIX-02
    symptom: "Vuetify buttons and labels rendered black; 'error' and 'dismiss' toast on mic click"
    root-cause: "CSP default-src 'self' blocked two Vuetify runtime requirements: (1) inline <style> tags injecting MD3 CSS custom properties (needs style-src 'unsafe-inline'); (2) data:font/woff2 embedded Material Design Icons (needs font-src data:)"
    fix: "nginx.conf CSP updated: added style-src 'self' 'unsafe-inline' and font-src 'self' data: directives"

  - id: FIX-03
    symptom: "Error toast on mic button click; console shows 'Connecting to https://cdn.jsdelivr.net/...ort-wasm-simd-threaded.asyncify.wasm violates connect-src self'"
    root-cause: "When crossOriginIsolated=true (COOP+COEP active), onnxruntime-web 1.26.0-dev overwrites wasmPaths to a CDN URL for both the WASM binary and the .mjs thread-worker factory. These fetches are blocked by connect-src 'self' CSP."
    attempted: "env.backends.onnx.wasm.numThreads = 1 did not prevent the CDN fetches — onnxruntime pre-loads both files regardless of numThreads"
    fix: |
      Three-part fix:
      1. Dockerfile: after npm run build, copy ort-wasm-simd-threaded.{asyncify.,}{wasm,mjs} from node_modules/onnxruntime-web/dist/ to dist/wasm/
      2. asr.worker.ts: env.backends.onnx.wasm.wasmPaths = '/wasm/' overrides the CDN path
      3. nginx.conf: /wasm/ location block with expires 1y and explicit types {application/wasm wasm; application/javascript mjs;} — no add_header so COEP/COOP inherited from server block

  - id: FIX-04
    symptom: "Worker JS (asr.worker-*.js) served without COEP headers; Firefox blocked it as unisolated embedded resource"
    root-cause: "add_header_inherit on directive in /assets/ location block was not propagating server-level COEP/COOP headers to asset responses"
    fix: "Replaced add_header Cache-Control in /assets/ and /models/ location blocks with expires directive; nginx inherits server-level add_header directives in location blocks only when no add_header directive appears in that location block"

outcomes:
  - "DEPLOYMENT.md created with complete build/run/verify/troubleshoot instructions in German"
  - "Docker stack fully operational: app loads, security headers correct, model files served locally"
  - "Mic button works: audio recorded, Whisper model loaded from container, transcription returned"
  - "All 71 unit tests pass throughout all fixes"

operator-verification: approved
