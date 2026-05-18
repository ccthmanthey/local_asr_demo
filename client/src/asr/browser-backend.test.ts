import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// ── Worker mock ──────────────────────────────────────────────────────────────

// Keep track of the most-recently created fake worker instance
let fakeWorker: {
  postMessage: ReturnType<typeof vi.fn>
  addEventListener: ReturnType<typeof vi.fn>
  removeEventListener: ReturnType<typeof vi.fn>
  terminate: ReturnType<typeof vi.fn>
  onerror: ((e: ErrorEvent) => void) | null
  // listeners registered via addEventListener('message', handler)
  _messageListeners: Array<(e: MessageEvent) => void>
}

// Use a regular function (not arrow fn) for constructor mock — Vitest 4 requirement
vi.stubGlobal('Worker', vi.fn(function () {
  fakeWorker = {
    postMessage: vi.fn(),
    addEventListener: vi.fn((event: string, handler: (e: MessageEvent) => void) => {
      if (event === 'message') {
        fakeWorker._messageListeners.push(handler)
      }
    }),
    removeEventListener: vi.fn((event: string, handler: (e: MessageEvent) => void) => {
      if (event === 'message') {
        fakeWorker._messageListeners = fakeWorker._messageListeners.filter(h => h !== handler)
      }
    }),
    terminate: vi.fn(),
    onerror: null,
    _messageListeners: [],
  }
  return fakeWorker
}))

/** Helper: dispatch a fake message event to all registered listeners */
function dispatchWorkerMessage(data: object) {
  const event = new MessageEvent('message', { data })
  for (const handler of fakeWorker._messageListeners) {
    handler(event)
  }
}

// ── AudioContext mocks ───────────────────────────────────────────────────────

const fakeChannelData = new Float32Array([0.1, 0.2, 0.3])
const fakeAudioBuffer = {
  sampleRate: 16000,
  length: 3,
  getChannelData: vi.fn(() => fakeChannelData),
}
const fakeRenderedBuffer = {
  sampleRate: 16000,
  length: 3,
  getChannelData: vi.fn(() => fakeChannelData),
}

vi.stubGlobal('AudioContext', vi.fn(function () {
  return {
    decodeAudioData: vi.fn().mockResolvedValue(fakeAudioBuffer),
    close: vi.fn().mockResolvedValue(undefined),
  }
}))

vi.stubGlobal('OfflineAudioContext', vi.fn(function () {
  return {
    createBufferSource: vi.fn(() => ({
      buffer: null,
      connect: vi.fn(),
      start: vi.fn(),
    })),
    destination: {},
    startRendering: vi.fn().mockResolvedValue(fakeRenderedBuffer),
  }
}))

// ── Import the module under test AFTER mocks ─────────────────────────────────

const { BrowserAsrBackend } = await import('./browser-backend')

// ── Tests ────────────────────────────────────────────────────────────────────

describe('ASR-04: BrowserAsrBackend', () => {
  let backend: InstanceType<typeof BrowserAsrBackend>

  beforeEach(() => {
    vi.clearAllMocks()
    // Reset listener arrays for each test
    backend = new BrowserAsrBackend()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('init() registers a message listener and posts { type: "load" } to the worker', async () => {
    const initPromise = backend.init(vi.fn())

    // Resolve by simulating the ready event
    dispatchWorkerMessage({ status: 'ready', device: 'wasm' })
    await initPromise

    expect(fakeWorker.addEventListener).toHaveBeenCalledWith('message', expect.any(Function))
    expect(fakeWorker.postMessage).toHaveBeenCalledWith({ type: 'load' })
  })

  it('init() resolves and isReady() returns true when worker posts { status: "ready", device }', async () => {
    const initPromise = backend.init(vi.fn())

    dispatchWorkerMessage({ status: 'ready', device: 'wasm' })
    await initPromise

    expect(backend.isReady()).toBe(true)
  })

  it('init() calls onProgress with LoadProgress on initiate, progress, and done events', async () => {
    const onProgress = vi.fn()
    const initPromise = backend.init(onProgress)

    dispatchWorkerMessage({ status: 'initiate', name: 'model', file: 'onnx-community/whisper-small/onnx/encoder_model.fp32.onnx' })
    dispatchWorkerMessage({ status: 'progress', name: 'model', file: 'onnx-community/whisper-small/onnx/encoder_model.fp32.onnx', progress: 64.7, loaded: 0, total: 0 })
    dispatchWorkerMessage({ status: 'done', name: 'model', file: 'onnx-community/whisper-small/onnx/encoder_model.fp32.onnx' })
    dispatchWorkerMessage({ status: 'ready', device: 'wasm' })
    await initPromise

    // initiate: filesTotal increments
    expect(onProgress).toHaveBeenNthCalledWith(1, { filesLoaded: 0, filesTotal: 1, currentFile: '', currentPct: 0 })
    // progress: currentFile becomes basename, currentPct rounded
    expect(onProgress).toHaveBeenNthCalledWith(2, { filesLoaded: 0, filesTotal: 1, currentFile: 'encoder_model.fp32.onnx', currentPct: 65 })
    // done: filesLoaded increments
    expect(onProgress).toHaveBeenNthCalledWith(3, { filesLoaded: 1, filesTotal: 1, currentFile: 'encoder_model.fp32.onnx', currentPct: 65 })
  })

  it('init() rejects with an Error when worker posts { status: "error", message }', async () => {
    const initPromise = backend.init(vi.fn())

    dispatchWorkerMessage({ status: 'error', message: 'fail' })

    await expect(initPromise).rejects.toThrow('fail')
  })

  it('init() rejects with timeout error after 120s if worker never becomes ready', async () => {
    vi.useFakeTimers()
    const initPromise = backend.init(vi.fn())

    // Fast-forward 120 seconds
    vi.advanceTimersByTime(120_000)

    await expect(initPromise).rejects.toThrow('Model loading timed out after 120s')
    vi.useRealTimers()
  })

  it('transcribe(blob) resolves with the text from the worker complete event', async () => {
    // Init first
    const initPromise = backend.init(vi.fn())
    dispatchWorkerMessage({ status: 'ready', device: 'wasm' })
    await initPromise

    const blob = new Blob(['audio'], { type: 'audio/webm' })
    const transcribePromise = backend.transcribe(blob)

    // Allow blobToFloat32Array to resolve (next microtask tick)
    await new Promise((resolve) => setTimeout(resolve, 0))

    dispatchWorkerMessage({ status: 'complete', text: 'hello' })
    const result = await transcribePromise

    expect(result).toBe('hello')
  })

  it('transcribe(blob) posts a Float32Array (not the Blob) to the worker', async () => {
    const initPromise = backend.init(vi.fn())
    dispatchWorkerMessage({ status: 'ready', device: 'wasm' })
    await initPromise

    const blob = new Blob(['audio'], { type: 'audio/webm' })
    const transcribePromise = backend.transcribe(blob)

    await new Promise((resolve) => setTimeout(resolve, 0))
    dispatchWorkerMessage({ status: 'complete', text: 'hello' })
    await transcribePromise

    expect(fakeWorker.postMessage).toHaveBeenCalledWith(
      { type: 'run', audio: expect.any(Float32Array), language: 'de' },
      expect.any(Array)
    )
  })

  it('dispose() terminates the worker and sets isReady() to false', async () => {
    const initPromise = backend.init(vi.fn())
    dispatchWorkerMessage({ status: 'ready', device: 'wasm' })
    await initPromise

    expect(backend.isReady()).toBe(true)

    backend.dispose()

    expect(fakeWorker.terminate).toHaveBeenCalled()
    expect(backend.isReady()).toBe(false)
  })

  it('info returns { type: "browser" }', () => {
    expect(backend.info.type).toBe('browser')
  })

  it('info returns the device reported by the worker after init()', async () => {
    const initPromise = backend.init(vi.fn())
    dispatchWorkerMessage({ status: 'ready', device: 'webgpu' })
    await initPromise

    expect(backend.info).toEqual({ type: 'browser', device: 'webgpu' })
  })

  it('transcribe() rejects concurrent calls with an error', async () => {
    const initPromise = backend.init(vi.fn())
    dispatchWorkerMessage({ status: 'ready', device: 'wasm' })
    await initPromise

    const blob = new Blob(['audio'], { type: 'audio/webm' })
    // Start first transcription (will hang waiting for worker response)
    const first = backend.transcribe(blob)

    // Allow blobToFloat32Array to resolve
    await new Promise((resolve) => setTimeout(resolve, 0))

    // Second call should be rejected immediately
    await expect(backend.transcribe(blob)).rejects.toThrow('Transcription already in progress.')

    // Complete the first transcription
    dispatchWorkerMessage({ status: 'complete', text: 'hello' })
    const result = await first
    expect(result).toBe('hello')

    // Third call should work after first completes
    const third = backend.transcribe(blob)
    await new Promise((resolve) => setTimeout(resolve, 0))
    dispatchWorkerMessage({ status: 'complete', text: 'world' })
    expect(await third).toBe('world')
  })

  it('transcribe() throws if backend is disposed during audio conversion', async () => {
    const initPromise = backend.init(vi.fn())
    dispatchWorkerMessage({ status: 'ready', device: 'wasm' })
    await initPromise

    const blob = new Blob(['audio'], { type: 'audio/webm' })
    const transcribePromise = backend.transcribe(blob)

    // Dispose while blobToFloat32Array is running
    backend.dispose()

    await expect(transcribePromise).rejects.toThrow('Backend was disposed during audio conversion.')
  })
})
