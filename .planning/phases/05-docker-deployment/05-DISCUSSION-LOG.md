# Phase 5: Docker Deployment - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-05-13
**Phase:** 5-Docker Deployment
**Areas discussed:** Router mode, Model file serving, Deployment target, Security headers scope

---

## Router Mode

| Option | Description | Selected |
|--------|-------------|----------|
| Keep hash mode | Hash mode works without server config. Nginx fallback becomes a safety net. URLs stay as /#/. | |
| Switch to history mode | Cleaner URLs. Requires changing createWebHashHistory → createWebHistory and nginx try_files. | ✓ |
| You decide | Let Claude pick. | |

**User's choice:** Switch to history mode
**Notes:** None

| Option | Description | Selected |
|--------|-------------|----------|
| Root path (/) | Standard for a standalone demo. base: '/' in Vite config. | ✓ |
| Configurable via build arg | Pass BASE_URL as Docker build arg for deployment behind reverse proxies. | |

**User's choice:** Root path (/)
**Notes:** None

| Option | Description | Selected |
|--------|-------------|----------|
| Nginx only | Vite dev server already handles SPA fallback by default. | ✓ |
| You decide | Let Claude check Vite config needs. | |

**User's choice:** Nginx only
**Notes:** None

---

## Model File Serving

| Option | Description | Selected |
|--------|-------------|----------|
| CDN only, precautionary MIME config | Keep HuggingFace CDN. Add MIME types as precaution. No model files in container. | |
| Serve models locally from container | Bundle model files so no external requests needed. True privacy. ~170 MB image growth. | ✓ |
| You decide | Let Claude pick based on project constraints. | |

**User's choice:** Serve models locally from container
**Notes:** None

| Option | Description | Selected |
|--------|-------------|----------|
| Download during Docker build | Build stage downloads from HuggingFace, bakes into image. Self-contained. Build requires internet. | ✓ |
| Volume mount at runtime | Models on host, mounted into container. Smaller image but requires pre-download. | |
| You decide | Let Claude pick. | |

**User's choice:** Download during Docker build
**Notes:** None

| Option | Description | Selected |
|--------|-------------|----------|
| Yes, modify worker code | Update asr.worker.ts to use configurable model URL (local nginx in prod, HuggingFace in dev). | ✓ |
| Proxy through nginx | Nginx proxies /models/ to HuggingFace CDN. No code change but not truly local. | |
| You decide | Let Claude research best approach. | |

**User's choice:** Yes, modify worker code
**Notes:** None

---

## Deployment Target

| Option | Description | Selected |
|--------|-------------|----------|
| Port 80 | Standard HTTP. No port in URL. May conflict with other services. | |
| Port 8080 | Non-privileged. URL: http://server-ip:8080/. No conflicts, no root needed. | ✓ |
| Configurable via .env | Default 8080, override via HOST_PORT. Most flexible. | |

**User's choice:** Port 8080
**Notes:** None

| Option | Description | Selected |
|--------|-------------|----------|
| restart: unless-stopped | Auto-restart after crashes or reboot unless explicitly stopped. | ✓ |
| No restart policy | Manual restart required after crashes. | |
| You decide | Let Claude pick. | |

**User's choice:** restart: unless-stopped
**Notes:** None

| Option | Description | Selected |
|--------|-------------|----------|
| Pin specific revision | Lock to known-good HuggingFace revision hash. Reproducible builds. | |
| Use latest (default branch) | Always fetch current model version. Simpler. | ✓ |
| You decide | Let Claude pick. | |

**User's choice:** Use latest (default branch)
**Notes:** None

---

## Security Headers Scope

| Option | Description | Selected |
|--------|-------------|----------|
| Strict self-only CSP | default-src 'self'; no external connections. Maximum privacy. | ✓ |
| Allow HuggingFace as fallback | Strict + connect-src to huggingface.co fallback. | |
| You decide | Let Claude determine CSP. | |

**User's choice:** Strict self-only CSP
**Notes:** Coherent with local model serving decision — no external connections needed.

| Option | Description | Selected |
|--------|-------------|----------|
| Standard hardened set | X-Frame-Options: DENY, X-Content-Type-Options: nosniff, Referrer-Policy, Permissions-Policy. | ✓ |
| Minimal | Only what NGINX-03 requires. | |
| You decide | Let Claude pick. | |

**User's choice:** Standard hardened set
**Notes:** None

---

## Claude's Discretion

No areas deferred to Claude's discretion.

## Deferred Ideas

None — discussion stayed within phase scope.
