---
phase: 1
slug: scaffold-recording
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-05-13
---

# Phase 1 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 4.1.6 |
| **Config file** | `client/vitest.config.ts` — Wave 0 creates this |
| **Quick run command** | `cd client && npx vitest run` |
| **Full suite command** | `cd client && npx vitest run --coverage` |
| **Estimated runtime** | ~5 seconds |

---

## Sampling Rate

- **After every task commit:** Run `cd client && npx vitest run`
- **After every plan wave:** Run `cd client && npx vitest run --coverage`
- **Before `/gsd-verify-work`:** Full suite must be green
- **Max feedback latency:** 10 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 1-01-01 | 01 | 0 | AUDIO-01 | — | N/A | unit | `cd client && npx vitest run src/views/HomeView.test.ts` | ❌ W0 | ⬜ pending |
| 1-01-02 | 01 | 0 | AUDIO-02 | — | `getUserMedia` rejection sets `micDenied=true`; button disabled | unit (mocked) | `cd client && npx vitest run src/views/HomeView.test.ts` | ❌ W0 | ⬜ pending |
| 1-01-03 | 01 | 0 | AUDIO-03 | — | N/A | unit | `cd client && npx vitest run src/components/LevelBars.test.ts` | ❌ W0 | ⬜ pending |
| 1-01-04 | 01 | 1 | AUDIO-01 | — | N/A | unit | `cd client && npx vitest run src/views/HomeView.test.ts` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `client/vitest.config.ts` — configure jsdom environment, `globals: true`
- [ ] `client/src/views/HomeView.test.ts` — stubs for AUDIO-01 (toggle isRecording), AUDIO-02 (getUserMedia rejection + v-alert render)
- [ ] `client/src/components/LevelBars.test.ts` — stubs for AUDIO-03 (renders 8 bars, idle state)
- [ ] Framework install: `cd client && npm install --save-dev vitest @vue/test-utils jsdom`

**Browser API mocking note:** `AudioContext` and `MediaRecorder` are not in jsdom. Tests must mock `navigator.mediaDevices.getUserMedia` with `vi.fn()`. `LevelBars` tests use `analyser: null` prop to verify idle-state rendering without a real `AudioContext`.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Mic level bars visually animate while speaking | AUDIO-03 | Real microphone input required; cannot mock audio signal in jsdom | 1. Start dev server. 2. Click Record. 3. Speak. 4. Verify bars animate up/down with voice amplitude. |
| Mic permission dialog appears in browser | AUDIO-02 | Browser permission UI is not testable in jsdom | 1. Open in browser (fresh origin or incognito). 2. Click Record. 3. Verify browser permission prompt appears. |
| Permission denial shows v-alert and disables button | AUDIO-02 | Requires real browser permission flow | 1. Block mic in browser settings. 2. Click Record. 3. Verify v-alert appears and button is greyed/disabled. |
| App renders MD3 card with correct brand color #00c9ec | CONTEXT D-05 | Visual/color verification; CSS computed values not in jsdom | 1. Open in browser. 2. Inspect record button. 3. Verify primary color is #00c9ec tonal background. |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 10s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
