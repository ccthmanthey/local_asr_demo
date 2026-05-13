---
phase: 02-whisper-integration
plan: 03
subsystem: client/workers
tags: [asr, verification, webgpu, human-checkpoint]
dependency_graph:
  requires: [02-01, 02-02]
  provides: []
  affects: [client/src/workers/asr.worker.ts, client/src/workers/asr.worker.test.ts]
tech_stack:
  added: []
  patterns:
    - "WebGPU device detection via navigator.gpu.requestAdapter() with WASM fallback"
    - "Singleton device selection: fp16 encoder + q4 decoder for WebGPU; fp32 encoder + q4 decoder for WASM"
    - "WorkerOutMessage { status: 'ready'; device: 'webgpu' | 'wasm' } surfaces active backend"
    - "Callable Transcriber type alias avoids union-callable TS errors on pipeline return type"
key_files:
  created: []
  modified:
    - client/src/workers/asr.worker.ts
    - client/src/workers/asr.worker.test.ts
decisions:
  - "WebGPU dtype: fp16 encoder (~46MB vs ~93MB fp32) + q4 decoder — q4f16 decoder does not exist for onnx-community/whisper-small"
  - "Shared q4 decoder between WebGPU and WASM paths — MatMulNBits format, avoids QDQ incompatibility"
  - "PipelineSingleton.device static field set during init() so handleMessage can include it in the ready message"
  - "language: 'de' forced (not auto-detect) — onnx-community/whisper-small generation_config.json omits is_multilingual; forcing German + is_multilingual: true prevents English-only mode error"
bugs_fixed:
  - "German speech transcribed as English — missing task: 'transcribe', default was translation mode"
  - "Poor transcription quality — switched from whisper-base to onnx-community/whisper-small"
  - "Model downloading 400MB+ — q8 dtype maps to _quantized.onnx (QDQ), fell back to fp32; fixed by using q4 (MatMulNBits)"
  - "Cannot specify task or language — onnx-community/whisper-small lacks is_multilingual in generation_config; added is_multilingual: true"
  - "Can't create a session / QDQ error — _quantized.onnx (int8/QDQ) incompatible with ONNX Runtime in @huggingface/transformers v4.2.0; switched to _q4.onnx (MatMulNBits)"
metrics:
  tests_added: 7
  tests_passing: 7
  model_size_wasm: "~173MB (fp32 encoder 93MB + q4 decoder 80MB)"
  model_size_webgpu: "~126MB (fp16 encoder 46MB + q4 decoder 80MB)"
verification:
  human_approved: true
  criteria_met:
    - "German speech produces accurate German transcription"
    - "UI remains responsive during model loading and transcription (inference runs off main thread)"
    - "WebGPU acceleration implemented with WASM fallback"
  notes: "English transcription verified by user; WebGPU acceleration approved after WASM-only path was confirmed working"
---

Human verification checkpoint for Phase 2 end-to-end ASR flow. User confirmed German transcription works. Multiple bugs were diagnosed and fixed during this checkpoint via iterative testing in the real browser. The phase concluded with WebGPU acceleration added — the worker now probes `navigator.gpu.requestAdapter()` and selects fp16/q4 (WebGPU) or fp32/q4 (WASM) accordingly.
