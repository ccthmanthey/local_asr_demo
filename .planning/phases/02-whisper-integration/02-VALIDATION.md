---
phase: 2
slug: whisper-integration
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-05-13
---

# Phase 2 — Validation Strategy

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
- **Max feedback latency:** 10 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 02-01-01 | 01 | 0 | ASR-01 | — | N/A | unit | `cd client && npx vitest run` | ❌ W0 | ⬜ pending |
| 02-01-02 | 01 | 0 | ASR-02 | — | N/A | unit | `cd client && npx vitest run` | ❌ W0 | ⬜ pending |
| 02-01-03 | 01 | 0 | UI-01 | — | N/A | unit | `cd client && npx vitest run` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `client/src/__tests__/asr-worker.test.ts` — stubs for ASR-01 (worker pipeline init, inference call)
- [ ] `client/src/__tests__/HomeView-transcription.test.ts` — stubs for ASR-02 (multilingual), UI-01 (transcript display)

*If none: "Existing infrastructure covers all phase requirements."*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| German speech transcription accuracy | ASR-02 | Requires real audio input + subjective quality | Record German sentence, verify transcription is semantically correct |
| English speech transcription accuracy | ASR-02 | Requires real audio input + subjective quality | Record English sentence, verify transcription is semantically correct |
| UI responsiveness during transcription | ASR-01 | Cannot verify thread-blocking in unit test | Start transcription, scroll/click during processing — UI must not freeze |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 10s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
