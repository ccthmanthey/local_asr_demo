# Roadmap: Local ASR Demo

## Milestones

- ✅ **v1.0 MVP** — Phases 1-4 (shipped 2026-05-13)
- ✅ **v1.1 Docker Deployment** — Phase 5 (shipped 2026-05-18)

## Phases

<details>
<summary>✅ v1.0 MVP (Phases 1-4) — SHIPPED 2026-05-13</summary>

- [x] Phase 1: Scaffold & Recording (4/4 plans) — completed 2026-05-13
- [x] Phase 2: Whisper Integration (3/3 plans) — completed 2026-05-13
- [x] Phase 3: UX Polish (2/2 plans) — completed 2026-05-13
- [x] Phase 4: Architecture Cleanup (2/2 plans) — completed 2026-05-13

</details>

### v1.1 Docker Deployment

- [x] Phase 5: Docker Deployment — Containerize Vue app with Nginx for production deployment

## Phase 5: Docker Deployment

**Goal:** Die Vue-App in einem Docker-Container mit Nginx fur Produktion bereitstellen, sodass der Stack mit einem Befehl auf einem Linux-Server gestartet werden kann.

**Requirements:** DOCK-01, DOCK-02, DOCK-03, ORCH-01, ORCH-02, NGINX-01, NGINX-02, NGINX-03, NGINX-04, NGINX-05, DOCS-01

**Plans:** 2/3 plans executed

Plans:
- [x] 05-01-PLAN.md — Source code changes: router history mode + VITE_LOCAL_MODELS toggle + tests
- [x] 05-02-PLAN.md — Docker infrastructure: Dockerfile, .dockerignore, nginx.conf, docker-compose.yml
- [x] 05-03-PLAN.md — Deployment documentation + end-to-end verification checkpoint

**Success Criteria:**
1. `docker compose up -d` startet den Stack und die App ist im Browser erreichbar
2. Nginx leitet alle SPA-Routen korrekt auf index.html um (kein 404 bei Reload)
3. WASM- und ONNX-Dateien werden mit korrekten MIME-Types ausgeliefert
4. Security Headers (CSP, X-Frame-Options, X-Content-Type-Options) sind in der Response sichtbar
5. Gehashte statische Assets werden mit langem Cache-Control-Header ausgeliefert

## Progress

| Phase | Milestone | Plans Complete | Status | Completed |
|-------|-----------|----------------|--------|-----------|
| 1. Scaffold & Recording | v1.0 | 4/4 | Complete | 2026-05-13 |
| 2. Whisper Integration | v1.0 | 3/3 | Complete | 2026-05-13 |
| 3. UX Polish | v1.0 | 2/2 | Complete | 2026-05-13 |
| 4. Architecture Cleanup | v1.0 | 2/2 | Complete | 2026-05-13 |
| 5. Docker Deployment | v1.1 | 3/3 | Complete | 2026-05-18 |

## Requirement Traceability

| Requirement | Phase | Description | Status |
|-------------|-------|-------------|--------|
| AUDIO-01 | Phase 1 | Start/stop recording button | Complete |
| AUDIO-02 | Phase 1 | Mic permission handling | Complete |
| AUDIO-03 | Phase 1 | Audio level visual indicator | Complete |
| ASR-01 | Phase 2 | In-browser Whisper via @huggingface/transformers + Web Worker | Complete |
| ASR-02 | Phase 2 | Multilingual (German + English), auto-detect | Complete |
| UI-01 | Phase 2 | Transcript label | Complete |
| ASR-03 | Phase 3 | Model download progress + caching | Complete |
| UI-02 | Phase 3 | Status toasts | Complete |
| UI-03 | Phase 3 | Privacy indicator | Complete |
| ASR-04 | Phase 4 | Abstraction layer for backend swap | Complete |
| DOCK-01 | Phase 5 | Multi-stage Dockerfile (Node Build + Nginx Serve) | Complete |
| DOCK-02 | Phase 5 | .dockerignore | Complete |
| DOCK-03 | Phase 5 | Build-Arg Konfiguration | Complete |
| ORCH-01 | Phase 5 | docker-compose.yml | Complete |
| ORCH-02 | Phase 5 | Health-Check | Complete |
| NGINX-01 | Phase 5 | SPA History-Mode-Fallback | Complete |
| NGINX-02 | Phase 5 | MIME-Types fur WASM/ONNX | Complete |
| NGINX-03 | Phase 5 | Security Headers | Complete |
| NGINX-04 | Phase 5 | Cache-Control fur gehashte Assets | Complete |
| NGINX-05 | Phase 5 | Gzip-Kompression | Complete |
| DOCS-01 | Phase 5 | Deployment-Dokumentation | Complete |

**Coverage:** 10/10 v1.0 requirements complete | 11/11 v1.1 requirements complete

---
*Roadmap created: 2026-05-13*
*v1.0 MVP shipped: 2026-05-13*
*v1.1 phases added: 2026-05-13*
*v1.1 Docker Deployment shipped: 2026-05-18*
