# Requirements: Local ASR Demo

**Defined:** 2026-05-13
**Core Value:** Prove that production-quality voice dictation (German + English) can run privately, entirely in the browser, with no external dependencies.

## v1.1 Requirements

Requirements for Docker Deployment milestone. Each maps to roadmap phases.

### Container Build

- [x] **DOCK-01**: Multi-stage Dockerfile baut die Vue-App mit Node und serviert den Output mit Nginx
- [x] **DOCK-02**: .dockerignore schließt node_modules, .git, und Build-Artefakte vom Context aus
- [x] **DOCK-03**: Build-Args erlauben umgebungsspezifische Konfiguration (z.B. Base-URL)

### Orchestrierung

- [x] **ORCH-01**: docker-compose.yml startet den Stack mit einem Befehl
- [x] **ORCH-02**: Health-Check prüft die Erreichbarkeit des Nginx-Servers

### Web-Server

- [x] **NGINX-01**: Nginx leitet alle Routen auf index.html um (SPA History-Mode-Fallback)
- [x] **NGINX-02**: MIME-Types für WASM- und ONNX-Dateien sind korrekt konfiguriert
- [x] **NGINX-03**: Security Headers sind gesetzt (CSP, X-Frame-Options, X-Content-Type-Options)
- [x] **NGINX-04**: Gehashte statische Assets werden mit langem Cache-Control ausgeliefert
- [x] **NGINX-05**: Gzip-Kompression ist für Text-basierte Assets aktiviert

### Dokumentation

- [ ] **DOCS-01**: README oder DEPLOYMENT.md enthält Build- und Run-Anleitung für den Docker-Stack

## Future Requirements

Deferred to future releases.

- **DOCK-04**: Docker image wird in eine Container-Registry gepusht (CI/CD)
- **NGINX-06**: Brotli-Kompression für noch kleinere Transfers
- **ORCH-03**: Resource-Limits (CPU/Memory) im Compose-File

## Out of Scope

| Feature | Reason |
|---------|--------|
| Server-seitige ASR (whisper.cpp im Container) | ASR bleibt im Browser — Container dient nur als Web-Server |
| TLS/Let's Encrypt im Stack | TLS wird extern terminiert |
| CI/CD-Pipeline | Deployment ist zunächst manuell |
| Kubernetes/Helm | Docker Compose reicht für den Demo-Server |
| Node.js-Backend im Container | Rein statische Auslieferung |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| DOCK-01 | Phase 5 | Complete |
| DOCK-02 | Phase 5 | Complete |
| DOCK-03 | Phase 5 | Complete |
| ORCH-01 | Phase 5 | Complete |
| ORCH-02 | Phase 5 | Complete |
| NGINX-01 | Phase 5 | Complete |
| NGINX-02 | Phase 5 | Complete |
| NGINX-03 | Phase 5 | Complete |
| NGINX-04 | Phase 5 | Complete |
| NGINX-05 | Phase 5 | Complete |
| DOCS-01 | Phase 5 | Pending |

**Coverage:**
- v1.1 requirements: 11 total
- Mapped to phases: 11
- Unmapped: 0 ✓

---
*Requirements defined: 2026-05-13*
*Last updated: 2026-05-13 after initial definition*
