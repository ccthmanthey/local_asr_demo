import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock @huggingface/transformers before importing the worker module
const mockTranscriber = vi.fn().mockResolvedValue({ text: 'mock transcription' })
const mockPipeline = vi.fn().mockResolvedValue(mockTranscriber)

vi.mock('@huggingface/transformers', () => ({
  pipeline: mockPipeline,
  env: { allowLocalModels: true },
}))

// Import after mocking
const workerModule = await import('./asr.worker')

describe('ASR-02: worker message routing', () => {
  let postMessageSpy: ReturnType<typeof vi.fn>

  beforeEach(() => {
    // Reset singleton between tests
    workerModule.PipelineSingleton.instance = null
    mockTranscriber.mockResolvedValue({ text: 'mock transcription' })
    mockPipeline.mockResolvedValue(mockTranscriber)

    // Spy on self.postMessage
    postMessageSpy = vi.fn()
    vi.stubGlobal('self', {
      postMessage: postMessageSpy,
      addEventListener: vi.fn(),
    })
  })

  it('calls pipeline with task automatic-speech-recognition and model onnx-community/whisper-small on load', async () => {
    await workerModule.handleMessage({ data: { type: 'load' } } as MessageEvent)

    expect(mockPipeline).toHaveBeenCalledWith(
      'automatic-speech-recognition',
      'onnx-community/whisper-small',
      expect.anything()
    )
  })

  it('calls pipeline with device wasm and dtype { encoder_model: fp32, decoder_model_merged: q4 } when no WebGPU', async () => {
    await workerModule.handleMessage({ data: { type: 'load' } } as MessageEvent)

    expect(mockPipeline).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      expect.objectContaining({
        device: 'wasm',
        dtype: {
          encoder_model: 'fp32',
          decoder_model_merged: 'q4',
        },
      })
    )
  })

  it('calls pipeline with device webgpu and dtype { encoder_model: fp16, decoder_model_merged: q4f16 } when WebGPU is available', async () => {
    vi.stubGlobal('self', {
      postMessage: postMessageSpy,
      addEventListener: vi.fn(),
      navigator: { gpu: { requestAdapter: vi.fn().mockResolvedValue({}) } },
    })

    await workerModule.handleMessage({ data: { type: 'load' } } as MessageEvent)

    expect(mockPipeline).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      expect.objectContaining({
        device: 'webgpu',
        dtype: {
          encoder_model: 'fp16',
          decoder_model_merged: 'q4',
        },
      })
    )
  })

  it('calls transcriber with task, language: de, and is_multilingual: true', async () => {
    const audio = new Float32Array([0.1, 0.2, 0.3])
    await workerModule.handleMessage({ data: { type: 'load' } } as MessageEvent)
    await workerModule.handleMessage({ data: { type: 'run', audio } } as MessageEvent)

    // is_multilingual must be explicit: Xenova/whisper-small generation_config.json omits
    // it, so the library falls to the English-only branch and throws when language/task
    // are specified without it.
    expect(mockTranscriber).toHaveBeenCalledWith(
      audio,
      expect.objectContaining({ task: 'transcribe', language: 'de', is_multilingual: true })
    )
  })

  it('calls transcriber with a custom language when provided in the run message', async () => {
    const audio = new Float32Array([0.1, 0.2, 0.3])
    await workerModule.handleMessage({ data: { type: 'load' } } as MessageEvent)
    await workerModule.handleMessage({ data: { type: 'run', audio, language: 'en' } } as MessageEvent)

    expect(mockTranscriber).toHaveBeenCalledWith(
      audio,
      expect.objectContaining({ task: 'transcribe', language: 'en', is_multilingual: true })
    )
  })

  it('calls transcriber with the Float32Array audio when run message is received', async () => {
    const audio = new Float32Array([0.1, 0.2, 0.3])
    await workerModule.handleMessage({ data: { type: 'load' } } as MessageEvent)
    await workerModule.handleMessage({ data: { type: 'run', audio } } as MessageEvent)

    expect(mockTranscriber).toHaveBeenCalledWith(audio, expect.anything())
    expect(postMessageSpy).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'complete', text: 'mock transcription' })
    )
  })

  it('posts { status: error, message } when pipeline throws', async () => {
    const errorMsg = 'pipeline failed'
    mockPipeline.mockRejectedValueOnce(new Error(errorMsg))

    await workerModule.handleMessage({ data: { type: 'load' } } as MessageEvent)

    expect(postMessageSpy).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'error', message: expect.stringContaining(errorMsg) })
    )
  })

  it('PipelineSingleton.getInstance returns the same promise on subsequent calls', async () => {
    const promise1 = workerModule.PipelineSingleton.getInstance()
    const promise2 = workerModule.PipelineSingleton.getInstance()

    expect(promise1).toBe(promise2)
  })
})
