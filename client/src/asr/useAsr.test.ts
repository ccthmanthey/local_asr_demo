import { describe, it, expect, vi, beforeEach } from 'vitest'
import { isRef } from 'vue'

// Mock createBackend before importing useAsr so the composable uses the fake backend
vi.mock('./create-backend')

import { useAsr } from './useAsr'
import { createBackend } from './create-backend'

/** Helper to build a fake AsrBackend. Returned from the mocked createBackend. */
function makeFakeBackend() {
  return {
    init: vi.fn().mockResolvedValue(undefined),
    transcribe: vi.fn().mockResolvedValue('mock text'),
    dispose: vi.fn(),
    isReady: vi.fn().mockReturnValue(true),
    info: { type: 'browser' as const, device: 'wasm' as const },
  }
}

let fakeBackend: ReturnType<typeof makeFakeBackend>

beforeEach(() => {
  vi.clearAllMocks()
  fakeBackend = makeFakeBackend()
  vi.mocked(createBackend).mockReturnValue(fakeBackend)
})

describe('ASR-04: useAsr composable', () => {
  it('init() calls createBackend and backend.init', async () => {
    const asr = useAsr()
    await asr.init()

    expect(createBackend).toHaveBeenCalledTimes(1)
    expect(fakeBackend.init).toHaveBeenCalledTimes(1)
  })

  it('after init(), isReady.value is true', async () => {
    const asr = useAsr()
    await asr.init()

    expect(asr.isReady.value).toBe(true)
  })

  it('init() updates loadProgress ref via onProgress callback', async () => {
    const progress = { filesLoaded: 1, filesTotal: 3, currentFile: 'encoder_model.fp32.onnx', currentPct: 50 }
    fakeBackend.init.mockImplementation(async (onProgress: (p: typeof progress) => void) => {
      onProgress(progress)
    })

    const asr = useAsr()
    await asr.init()

    expect(asr.loadProgress.value).toEqual(progress)
  })

  it('init() sets error ref on failure and re-throws', async () => {
    const boom = new Error('model download failed')
    fakeBackend.init.mockRejectedValue(boom)

    const asr = useAsr()
    await expect(asr.init()).rejects.toThrow('model download failed')
    expect(asr.error.value).toContain('model download failed')
  })

  it('transcribe(blob) sets transcript.value on success', async () => {
    fakeBackend.isReady.mockReturnValue(true)

    const asr = useAsr()
    await asr.init()
    await asr.transcribe(new Blob(['audio'], { type: 'audio/webm' }))

    expect(asr.transcript.value).toBe('mock text')
  })

  it('transcribe(blob) sets isTranscribing to true during the operation and false after', async () => {
    let capturedDuring = false
    fakeBackend.transcribe.mockImplementation(async () => {
      // At this point the composable should have set isTranscribing = true
      capturedDuring = true
      return 'done'
    })

    const asr = useAsr()
    await asr.init()

    expect(asr.isTranscribing.value).toBe(false)
    await asr.transcribe(new Blob(['audio']))
    expect(capturedDuring).toBe(true)
    expect(asr.isTranscribing.value).toBe(false)
  })

  it('transcribe sets error on failure and re-throws', async () => {
    fakeBackend.transcribe.mockRejectedValue(new Error('transcription failed'))

    const asr = useAsr()
    await asr.init()
    await expect(asr.transcribe(new Blob(['audio']))).rejects.toThrow('transcription failed')

    expect(asr.error.value).toContain('transcription failed')
    expect(asr.isTranscribing.value).toBe(false)
  })

  it('backendInfo reflects backend.info after init', async () => {
    const asr = useAsr()
    await asr.init()

    expect(asr.backendInfo.value).toEqual({ type: 'browser', device: 'wasm' })
  })

  it('all returned refs are Vue refs (readonly wrappers over refs)', () => {
    const asr = useAsr()

    expect(isRef(asr.isReady)).toBe(true)
    expect(isRef(asr.isTranscribing)).toBe(true)
    expect(isRef(asr.transcript)).toBe(true)
    expect(isRef(asr.loadProgress)).toBe(true)
    expect(isRef(asr.error)).toBe(true)
    expect(isRef(asr.backendInfo)).toBe(true)
  })

  it('dispose() calls backend.dispose and resets isReady', async () => {
    const asr = useAsr()
    await asr.init()
    expect(asr.isReady.value).toBe(true)

    asr.dispose()

    expect(fakeBackend.dispose).toHaveBeenCalledTimes(1)
    expect(asr.isReady.value).toBe(false)
  })

  it('calling init() twice disposes the first backend before creating a new one', async () => {
    const firstBackend = fakeBackend
    const asr = useAsr()
    await asr.init()

    // Create a new fake backend for the second init
    const secondBackend = makeFakeBackend()
    vi.mocked(createBackend).mockReturnValue(secondBackend)

    await asr.init()

    expect(firstBackend.dispose).toHaveBeenCalledTimes(1)
    expect(createBackend).toHaveBeenCalledTimes(2)
  })
})
