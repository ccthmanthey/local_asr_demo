# Project Retrospective

*A living document updated after each milestone. Lessons feed forward into future planning.*

## Milestone: v1.0 — MVP

**Shipped:** 2026-05-13
**Phases:** 4 | **Plans:** 11 | **Commits:** 81

### What Was Built
- Vue 3 + Vuetify 4 SPA with mic recording toggle, permission handling, and 8-bar animated level indicator
- In-browser Whisper ASR via Web Worker with WebGPU acceleration (fp16/q4) and WASM fallback — German + English
- Model download progress bar, 5 toast notifications, permanent privacy chip
- AsrBackend interface + useAsr composable for clean backend abstraction, documented swap procedure
- 63 automated tests (Vitest + jsdom), TypeScript strict mode throughout

### What Worked
- Stub-first TDD (Wave 0 pattern): creating failing tests before implementation caught real bugs early and maintained confidence throughout
- Human verification checkpoints at end of Phase 1 and Phase 2 caught CSS/runtime bugs invisible to jsdom (Vuetify 4 theme variable format, model configuration issues)
- Vertical MVP slicing: each phase delivered a runnable end-to-end slice, making demos possible from Phase 1 onward
- Code review after execution phases caught real issues (concurrent transcription guard, error re-throw, cleanup on unmount)

### What Was Inefficient
- REQUIREMENTS.md traceability table was not kept in sync after Phase 3 — 3 requirements showed as Pending despite being delivered
- ROADMAP.md Phase Overview table had stale status for Phase 1 (showed "In Progress 2/4" when 4/4 were complete)
- Phase 2 summary one-liners were not well-extracted — structured frontmatter was present but the summary extraction missed them
- Two debug sessions (english-asr-not-recognized, no-model-ready-indicator) were diagnosed but not resolved before milestone close

### Patterns Established
- Vuetify 4 CSS variables: always use `rgb(var(--v-theme-*))` — raw variable resolves to RGB triplet, not a CSS color
- Web Worker testability: export `handleMessage` alongside `self.addEventListener` for direct test imports
- `vi.fn` constructor mocks: use regular functions, not arrow functions, for Vitest 4 Reflect.construct compatibility
- `'device' in data` guard to distinguish worker-own messages from library passthrough events

### Key Lessons
1. jsdom cannot verify CSS custom property resolution — Vuetify 4 color bugs are only detectable in a real browser; always include a human verification step for visual components
2. @huggingface/transformers model configs vary: whisper-small lacks `is_multilingual` in `generation_config.json`, requiring explicit override — check model-specific configs, don't assume standard behavior
3. Quantization format matters: `_quantized.onnx` (QDQ/int8) vs `_q4.onnx` (MatMulNBits) — the wrong format causes silent fallback to fp32, inflating download size from ~80MB to 400MB+
4. Keep traceability tables updated at phase boundaries, not just at milestone close — stale status wastes audit time

### Cost Observations
- Sessions: all work completed in a single day (09:51–21:24 CEST)
- Notable: 4 phases, 11 plans, 63 tests, 2,066 LOC delivered in ~11.5 hours wall time

---

## Cross-Milestone Trends

### Process Evolution

| Milestone | Commits | Phases | Key Change |
|-----------|---------|--------|------------|
| v1.0 | 81 | 4 | Initial process: stub-first TDD + human verification checkpoints |

### Cumulative Quality

| Milestone | Tests | Source Files | LOC |
|-----------|-------|-------------|-----|
| v1.0 | 63 | 17 | 2,066 |

### Top Lessons (Verified Across Milestones)

1. Human browser verification catches bugs that automated tests cannot — essential for visual/runtime behavior
2. Stub-first TDD provides a reliable safety net for iterative development in unfamiliar frameworks
