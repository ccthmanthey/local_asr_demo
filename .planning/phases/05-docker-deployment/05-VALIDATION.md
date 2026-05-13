---
phase: 5
slug: docker-deployment
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-05-13
---

# Phase 5 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Shell scripts + curl + docker compose |
| **Config file** | none — Wave 0 creates test scripts |
| **Quick run command** | `docker compose up -d && curl -sf http://localhost:8080/ > /dev/null` |
| **Full suite command** | `bash tests/test-docker-deployment.sh` |
| **Estimated runtime** | ~30 seconds (container startup + HTTP checks) |

---

## Sampling Rate

- **After every task commit:** Run quick run command (container up + curl)
- **After every plan wave:** Run full suite command
- **Before `/gsd-verify-work`:** Full suite must be green
- **Max feedback latency:** 30 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 05-01-01 | 01 | 1 | DOCK-01 | — | N/A | integration | `docker build -t local-asr .` | ❌ W0 | ⬜ pending |
| 05-01-02 | 01 | 1 | DOCK-02 | — | N/A | lint | `test -f .dockerignore` | ❌ W0 | ⬜ pending |
| 05-01-03 | 01 | 1 | DOCK-03 | — | N/A | integration | `docker build --build-arg NODE_VERSION=22 .` | ❌ W0 | ⬜ pending |
| 05-01-04 | 01 | 1 | ORCH-01 | — | N/A | integration | `docker compose config --quiet` | ❌ W0 | ⬜ pending |
| 05-01-05 | 01 | 1 | ORCH-02 | — | N/A | integration | `docker inspect --format='{{.State.Health.Status}}' local-asr` | ❌ W0 | ⬜ pending |
| 05-02-01 | 02 | 1 | NGINX-01 | — | SPA fallback returns 200 | integration | `curl -sf http://localhost:8080/nonexistent-route` | ❌ W0 | ⬜ pending |
| 05-02-02 | 02 | 1 | NGINX-02 | — | Correct MIME for WASM/ONNX | integration | `curl -sI http://localhost:8080/assets/test.wasm \| grep content-type` | ❌ W0 | ⬜ pending |
| 05-02-03 | 02 | 1 | NGINX-03 | T-05-01 | CSP + security headers present | integration | `curl -sI http://localhost:8080/ \| grep -i x-frame-options` | ❌ W0 | ⬜ pending |
| 05-02-04 | 02 | 1 | NGINX-04 | — | Cache-Control on hashed assets | integration | `curl -sI http://localhost:8080/assets/index-*.js \| grep cache-control` | ❌ W0 | ⬜ pending |
| 05-02-05 | 02 | 1 | NGINX-05 | — | Gzip on text resources | integration | `curl -sI -H 'Accept-Encoding: gzip' http://localhost:8080/ \| grep content-encoding` | ❌ W0 | ⬜ pending |
| 05-03-01 | 03 | 2 | DOCS-01 | — | N/A | lint | `test -f DEPLOYMENT.md` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `tests/test-docker-deployment.sh` — integration test script with all curl checks
- [ ] Docker must be available on the host machine

*If Docker is not available, all integration tests are manual-only.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Model files load in browser | D-05, D-06 | Requires browser with WebGPU/WASM | Open http://localhost:8080, record audio, verify transcription works |
| COOP/COEP headers enable SharedArrayBuffer | Research finding | Browser console check | Open DevTools → Console → `typeof SharedArrayBuffer !== 'undefined'` |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 30s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
