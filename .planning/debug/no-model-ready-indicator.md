---
status: diagnosed
trigger: "No 'model ready' status indicator after ASR model finishes downloading/initializing"
created: 2026-05-13T00:00:00Z
updated: 2026-05-13T00:00:00Z
---

## Current Focus

hypothesis: "After asr.init() resolves, HomeView immediately calls startRecording() without showing a 'model ready' state — isLoadingModel transitions directly from true to false and recording starts in the same function call, so there is never a visible 'ready' moment in the UI."
test: Read toggleRecording() logic in HomeView.vue and template conditions
expecting: No UI element displays a "model ready" state between init completion and recording start
next_action: Confirm by tracing the exact flow in toggleRecording() and the template

## Symptoms

expected: After model download/init completes, the UI should show a "model ready" status indicator before recording begins
actual: After model downloads, the app immediately starts recording — no "model ready" state is shown
errors: none
reproduction: Click the microphone button for the first time; observe that after model loading completes, recording starts immediately
started: Phase 04 refactor introduced useAsr() composable

## Eliminated

## Evidence

- timestamp: 2026-05-13T00:01:00Z
  checked: HomeView.vue toggleRecording() lines 215-242
  found: |
    When !asr.isReady.value (first click):
    1. isLoadingModel.value = true (shows loading UI)
    2. await asr.init() (model downloads, progress shown)
    3. isLoadingModel.value = false (loading UI hidden)
    4. void startRecording() (immediately starts recording)
    There is NO intermediate state between step 3 and step 4.
    No "model ready" UI is ever displayed.
  implication: This is by design — the UX deliberately auto-starts recording after model load. But there is no visual confirmation that the model is ready.

- timestamp: 2026-05-13T00:02:00Z
  checked: HomeView.vue template lines 1-84
  found: |
    Template has these conditional states:
    - v-if="isRecording" → "Listening..."
    - v-if="isLoadingModel" → Loading model progress bar
    - v-if="asr.isTranscribing.value" → "Transcribing..."
    - v-if="micDenied" → mic denied alert
    - v-if="asr.error.value" → error alert
    There is NO v-if="asr.isReady.value" indicator.
    The asr.isReady ref is only used as a guard condition in toggleRecording() (line 224).
  implication: isReady is consumed as a control-flow flag, never surfaced to the user

- timestamp: 2026-05-13T00:03:00Z
  checked: useAsr.ts init() lines 37-52
  found: |
    init() sets isReady.value = true at line 46 after backend.init() resolves.
    The isReady ref is exposed as readonly at line 78.
    The composable correctly tracks readiness.
  implication: The composable does its job — the issue is that HomeView never renders the ready state

- timestamp: 2026-05-13T00:04:00Z
  checked: toggleRecording() button disabled state (line 30)
  found: |
    Button is :disabled="micDenied || asr.isTranscribing.value || isLoadingModel"
    It does NOT include !asr.isReady.value in disabled.
    However, the if(!asr.isReady.value) branch in toggleRecording() handles the not-ready case.
  implication: Button behavior is correct but there's no visual indicator of readiness

- timestamp: 2026-05-13T00:05:00Z
  checked: Phase 03 UI Spec (03-UI-SPEC.md) Progress Bar Lifecycle, line 263
  found: |
    The UI spec explicitly states: "Worker emits ready -> isLoadingModel = false,
    progress bar disappears, recording auto-starts"
    No "model ready" indicator is specified anywhere in the UI spec.
  implication: The auto-start-without-ready-indicator is the INTENDED design, per spec

- timestamp: 2026-05-13T00:06:00Z
  checked: Phase 04 Research (04-RESEARCH.md) Pitfall 2, lines 362-366
  found: |
    Pitfall 2 explicitly documents preserving the auto-start flow:
    "In HomeView, after await asr.init(), immediately call startRecording()."
    "The flow becomes: first click -> await init() -> startRecording()."
  implication: The Phase 04 refactor intentionally preserved the auto-start behavior from Phase 03

## Resolution

root_cause: |
  INTENTIONAL DESIGN, not a bug. The auto-start-after-init behavior is explicitly specified
  in the Phase 03 UI Spec (03-UI-SPEC.md line 263) and deliberately preserved in the
  Phase 04 refactor (04-RESEARCH.md Pitfall 2, lines 362-366).

  The UX flow is: first click -> model loads (progress bar shown) -> model ready ->
  recording auto-starts. There is no "model ready" pause by design.

  Code locations:
  1. useAsr.ts line 46: sets isReady = true after init (correctly)
  2. useAsr.ts line 78: exposes isReady as readonly ref (correctly)
  3. HomeView.vue line 224: uses isReady ONLY as a control-flow guard, never in template
  4. HomeView.vue lines 229-237: transitions directly from isLoadingModel=false to startRecording()
  5. HomeView.vue template: has NO v-if element for asr.isReady state

  If a "model ready" indicator is desired, it would be a NEW FEATURE requiring:
  - A brief delay or UI state between init completion and recording start
  - A new template element (e.g., v-if="isModelReady && !isRecording")
  - A decision on whether to keep auto-start or require a second click

fix:
verification:
files_changed: []
