---
phase: 3
slug: ux-polish
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-05-13
---

# Phase 3 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest |
| **Config file** | `client/vitest.config.ts` |
| **Quick run command** | `cd client && npx vitest run --reporter=verbose` |
| **Full suite command** | `cd client && npx vitest run --reporter=verbose` |
| **Estimated runtime** | ~5 seconds |

---

## Sampling Rate

- **After every task commit:** Run `cd client && npx vitest run --reporter=verbose`
- **After every plan wave:** Run `cd client && npx vitest run --reporter=verbose`
- **Before `/gsd-verify-work`:** Full suite must be green
- **Max feedback latency:** 5 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| TBD | TBD | TBD | ASR-03 | — | N/A | unit | `cd client && npx vitest run` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | UI-02 | — | N/A | unit | `cd client && npx vitest run` | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | UI-03 | — | N/A | unit | `cd client && npx vitest run` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `client/src/views/__tests__/HomeView.test.ts` — extend with stubs for ASR-03, UI-02, UI-03
- [ ] Test setup stubs for VProgressLinear, VSnackbarQueue, VChip in `client/src/test-setup.ts`

*Existing vitest infrastructure covers framework installation.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Progress bar visible during model download | ASR-03 | Requires real network download | Clear browser cache, load app, observe progress bar during first model load |
| Toast notifications appear at correct positions | UI-02 | Visual positioning verification | Record audio, observe toasts at bottom center for each status transition |
| Privacy chip visible on load | UI-03 | Visual check | Load app, confirm chip text and icon visible in card |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 5s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
