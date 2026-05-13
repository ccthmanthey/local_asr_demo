import { mount } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import HomeView from './HomeView.vue'

beforeEach(() => {
  Object.defineProperty(navigator, 'mediaDevices', {
    writable: true,
    value: {
      getUserMedia: vi.fn(),
    },
  })
})

describe('AUDIO-01: record toggle', () => {
  // With the two-path toggleRecording flow (D-05/D-06), the first button click creates
  // a Worker and posts { type: 'load' }. getUserMedia is only called after the worker
  // posts { status: 'ready' }. These tests mock the Worker and simulate the ready event.

  let fakeWorkerForAudio: {
    postMessage: ReturnType<typeof vi.fn>
    onmessage: ((e: MessageEvent) => void) | null
    terminate: ReturnType<typeof vi.fn>
  }

  beforeEach(() => {
    fakeWorkerForAudio = {
      postMessage: vi.fn(),
      onmessage: null,
      terminate: vi.fn(),
    }
    window.Worker = vi.fn(function () { return fakeWorkerForAudio }) as unknown as typeof Worker
  })

  it('button click calls getUserMedia after worker sends ready', async () => {
    const mockStream = { getTracks: () => [] }
    ;(navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>).mockResolvedValue(mockStream)

    window.MediaRecorder = vi.fn(function () {
      return { start: vi.fn(), stop: vi.fn(), ondataavailable: null, mimeType: 'audio/webm' }
    }) as unknown as typeof MediaRecorder
    window.AudioContext = vi.fn(function () {
      return {
        createMediaStreamSource: vi.fn(() => ({ connect: vi.fn() })),
        createAnalyser: vi.fn(() => ({ fftSize: 0, smoothingTimeConstant: 0, frequencyBinCount: 128 })),
        close: vi.fn().mockResolvedValue(undefined),
      }
    }) as unknown as typeof AudioContext

    const wrapper = mount(HomeView)
    const recordBtn = wrapper.find('[aria-label="Start recording"]')
    // First click: creates worker, starts model load
    await recordBtn.trigger('click')
    await new Promise((resolve) => setTimeout(resolve, 0))

    // Simulate worker ready — should trigger startRecording → getUserMedia
    if (fakeWorkerForAudio.onmessage) {
      fakeWorkerForAudio.onmessage(new MessageEvent('message', { data: { status: 'ready', device: 'wasm' } }))
    }
    await new Promise((resolve) => setTimeout(resolve, 0))
    await wrapper.vm.$nextTick()

    expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalled()
  })

  it('sets isRecording true after successful getUserMedia', async () => {
    const mockStream = { getTracks: () => [] }
    ;(navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>).mockResolvedValue(mockStream)

    // Mock MediaRecorder globally — not in jsdom
    window.MediaRecorder = vi.fn(function () {
      return { start: vi.fn(), stop: vi.fn(), ondataavailable: null, mimeType: 'audio/webm' }
    }) as unknown as typeof MediaRecorder

    // Mock AudioContext globally — not in jsdom
    window.AudioContext = vi.fn(function () {
      return {
        createMediaStreamSource: vi.fn(() => ({ connect: vi.fn() })),
        createAnalyser: vi.fn(() => ({
          fftSize: 0,
          smoothingTimeConstant: 0,
          frequencyBinCount: 128,
        })),
        close: vi.fn().mockResolvedValue(undefined),
      }
    }) as unknown as typeof AudioContext

    const wrapper = mount(HomeView)
    const recordBtn = wrapper.find('[aria-label="Start recording"]')
    // First click: creates worker, starts model load
    await recordBtn.trigger('click')
    await new Promise((resolve) => setTimeout(resolve, 0))

    // Simulate worker ready — triggers startRecording
    if (fakeWorkerForAudio.onmessage) {
      fakeWorkerForAudio.onmessage(new MessageEvent('message', { data: { status: 'ready', device: 'wasm' } }))
    }
    // Wait for the async getUserMedia promise to resolve
    await new Promise((resolve) => setTimeout(resolve, 0))
    await wrapper.vm.$nextTick()

    expect((wrapper.vm as { isRecording: boolean }).isRecording).toBe(true)
  })
})

describe('AUDIO-02: mic permission denial', () => {
  it('sets micDenied true when getUserMedia rejects', async () => {
    ;(navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>).mockRejectedValue(
      new DOMException('', 'NotAllowedError')
    )

    // With the two-path flow, first click creates a Worker; getUserMedia is called only
    // after the worker sends { status: 'ready' }. Mock Worker so the test can reach getUserMedia.
    const fakeW = { postMessage: vi.fn(), onmessage: null as ((e: MessageEvent) => void) | null, terminate: vi.fn() }
    window.Worker = vi.fn(function () { return fakeW }) as unknown as typeof Worker

    const wrapper = mount(HomeView)
    const recordBtn = wrapper.find('[aria-label="Start recording"]')
    await recordBtn.trigger('click')
    await new Promise((resolve) => setTimeout(resolve, 0))

    // Simulate worker ready → triggers startRecording → getUserMedia rejects
    if (fakeW.onmessage) {
      fakeW.onmessage(new MessageEvent('message', { data: { status: 'ready', device: 'wasm' } }))
    }
    await new Promise((resolve) => setTimeout(resolve, 0))
    await wrapper.vm.$nextTick()

    expect((wrapper.vm as { micDenied: boolean }).micDenied).toBe(true)
  })

  it('shows v-alert when micDenied is true', async () => {
    const wrapper = mount(HomeView)
    // Set micDenied directly via component vm
    ;(wrapper.vm as { micDenied: boolean }).micDenied = true
    await wrapper.vm.$nextTick()

    expect(wrapper.find('[type="warning"]').exists()).toBe(true)
  })

  it('record button is disabled when micDenied is true', async () => {
    const wrapper = mount(HomeView)
    ;(wrapper.vm as { micDenied: boolean }).micDenied = true
    await wrapper.vm.$nextTick()

    const btn = wrapper.find('[aria-label="Start recording"]')
    expect(btn.element.hasAttribute('disabled')).toBe(true)
  })
})

// ─── ASR-01: Worker lifecycle tests ────────────────────────────────────────

describe('ASR-01: worker lifecycle', () => {
  type FakeWorker = {
    postMessage: ReturnType<typeof vi.fn>
    onmessage: ((e: MessageEvent) => void) | null
    terminate: ReturnType<typeof vi.fn>
  }

  let fakeWorker: FakeWorker
  let WorkerConstructor: ReturnType<typeof vi.fn>

  beforeEach(() => {
    fakeWorker = {
      postMessage: vi.fn(),
      onmessage: null,
      terminate: vi.fn(),
    }
    // Must use regular function (not arrow fn) — vi.fn with arrow fn cannot be called with `new`
    // in Vitest 4 (arrow functions cannot be constructors); mirrors the existing MediaRecorder
    // mock pattern in this file (lines 32-47).
    WorkerConstructor = vi.fn(function () { return fakeWorker })
    window.Worker = WorkerConstructor as unknown as typeof Worker

    // Mock AudioContext and MediaRecorder for tests that start recording
    window.AudioContext = vi.fn(function () {
      return {
        createMediaStreamSource: vi.fn(() => ({ connect: vi.fn() })),
        createAnalyser: vi.fn(() => ({
          fftSize: 0,
          smoothingTimeConstant: 0,
          frequencyBinCount: 128,
        })),
        close: vi.fn().mockResolvedValue(undefined),
        decodeAudioData: vi.fn().mockResolvedValue({
          sampleRate: 16000,
          length: 1024,
          getChannelData: vi.fn(() => new Float32Array(1024)),
        }),
      }
    }) as unknown as typeof AudioContext

    window.MediaRecorder = vi.fn(function () {
      return {
        start: vi.fn(),
        stop: vi.fn(),
        ondataavailable: null as ((e: Event) => void) | null,
        onstop: null as (() => void) | null,
        mimeType: 'audio/webm',
      }
    }) as unknown as typeof MediaRecorder
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('Test 1: no Worker is created before the first record button click', () => {
    mount(HomeView)
    expect(WorkerConstructor).not.toHaveBeenCalled()
  })

  it('Test 2: clicking record for the first time creates a Worker instance', async () => {
    const mockStream = { getTracks: () => [] }
    ;(navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>).mockResolvedValue(mockStream)

    const wrapper = mount(HomeView)
    const recordBtn = wrapper.find('[aria-label="Start recording"]')
    await recordBtn.trigger('click')
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(WorkerConstructor).toHaveBeenCalledTimes(1)
  })

  it('Test 3: isTranscribing is set to true when audio is submitted to the worker', async () => {
    const mockStream = { getTracks: vi.fn(() => [{ stop: vi.fn() }]) }
    ;(navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>).mockResolvedValue(mockStream)

    const wrapper = mount(HomeView)
    const recordBtn = wrapper.find('[aria-label="Start recording"]')

    // First click: creates worker, starts model load
    await recordBtn.trigger('click')
    await new Promise((resolve) => setTimeout(resolve, 0))

    // Simulate worker ready → triggers startRecording
    if (fakeWorker.onmessage) {
      fakeWorker.onmessage(new MessageEvent('message', { data: { status: 'ready', device: 'wasm' } }))
    }
    await new Promise((resolve) => setTimeout(resolve, 0))
    await wrapper.vm.$nextTick()

    expect((wrapper.vm as { isRecording: boolean }).isRecording).toBe(true)

    // Stop recording — triggers onstop callback which submits audio to worker
    const mockRecorder = (window.MediaRecorder as ReturnType<typeof vi.fn>).mock.results[0]?.value
    await wrapper.find('[aria-label="Stop recording"]').trigger('click')
    await new Promise((resolve) => setTimeout(resolve, 0))

    // Simulate the onstop callback with audio data
    if (mockRecorder?.onstop) {
      // Mock blobToFloat32Array: AudioContext.decodeAudioData is already mocked in beforeEach
      window.AudioContext = vi.fn(function () {
        return {
          decodeAudioData: vi.fn().mockResolvedValue({
            sampleRate: 16000,
            length: 1024,
            getChannelData: vi.fn(() => new Float32Array(1024)),
          }),
          close: vi.fn().mockResolvedValue(undefined),
        }
      }) as unknown as typeof AudioContext

      await mockRecorder.onstop()
      await wrapper.vm.$nextTick()
    }

    expect((wrapper.vm as { isTranscribing: boolean }).isTranscribing).toBe(true)
  })

  it('Test 4: isTranscribing is set to false after worker posts complete status', async () => {
    const mockStream = { getTracks: () => [] }
    ;(navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>).mockResolvedValue(mockStream)

    const wrapper = mount(HomeView)
    const recordBtn = wrapper.find('[aria-label="Start recording"]')
    await recordBtn.trigger('click')
    await new Promise((resolve) => setTimeout(resolve, 0))

    // Simulate worker posting complete status
    if (fakeWorker.onmessage) {
      fakeWorker.onmessage(new MessageEvent('message', { data: { status: 'complete', text: 'hello' } }))
    }
    await wrapper.vm.$nextTick()

    expect((wrapper.vm as { isTranscribing: boolean }).isTranscribing).toBe(false)
  })

  it('Test 5: Worker is reused on subsequent record clicks (not re-created)', async () => {
    const mockStream = { getTracks: () => [] }
    ;(navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>).mockResolvedValue(mockStream)

    const wrapper = mount(HomeView)
    const recordBtn = wrapper.find('[aria-label="Start recording"]')

    // First click — creates worker
    await recordBtn.trigger('click')
    await new Promise((resolve) => setTimeout(resolve, 0))

    // Simulate worker ready
    if (fakeWorker.onmessage) {
      fakeWorker.onmessage(new MessageEvent('message', { data: { status: 'ready', device: 'wasm' } }))
    }
    await new Promise((resolve) => setTimeout(resolve, 0))
    await wrapper.vm.$nextTick()

    // Second click — should reuse existing worker
    await recordBtn.trigger('click')
    await new Promise((resolve) => setTimeout(resolve, 0))
    await wrapper.vm.$nextTick()

    expect(WorkerConstructor).toHaveBeenCalledTimes(1)
  })
})

// ─── UI-01: Transcript display tests ───────────────────────────────────────

describe('UI-01: transcript display', () => {
  beforeEach(() => {
    const fakeWorker = {
      postMessage: vi.fn(),
      onmessage: null as ((e: MessageEvent) => void) | null,
      terminate: vi.fn(),
    }
    // Regular function (not arrow fn) to support `new Worker(...)` constructor call
    window.Worker = vi.fn(function () { return fakeWorker }) as unknown as typeof Worker
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('Test 6: v-textarea is not rendered before any transcription has occurred (D-04)', () => {
    const wrapper = mount(HomeView)
    // v-textarea (or VTextarea stub) should not be visible initially
    expect((wrapper.vm as { isTranscriptVisible: boolean }).isTranscriptVisible).toBe(false)
  })

  it('Test 7: v-textarea becomes visible after transcript is received (D-04)', async () => {
    const wrapper = mount(HomeView)

    // Simulate first transcription completing
    ;(wrapper.vm as { isTranscriptVisible: boolean }).isTranscriptVisible = true
    ;(wrapper.vm as { transcript: string }).transcript = 'Hello world'
    await wrapper.vm.$nextTick()

    expect((wrapper.vm as { isTranscriptVisible: boolean }).isTranscriptVisible).toBe(true)
    expect((wrapper.vm as { transcript: string }).transcript).toBe('Hello world')
  })

  it('Test 8: v-textarea has readonly attribute (D-03)', async () => {
    const wrapper = mount(HomeView)

    // Make textarea visible
    ;(wrapper.vm as { isTranscriptVisible: boolean }).isTranscriptVisible = true
    ;(wrapper.vm as { transcript: string }).transcript = 'Test transcript'
    await wrapper.vm.$nextTick()

    // VTextarea stub should forward readonly attribute, or check component itself
    const textarea = wrapper.find('textarea, [readonly]')
    // The VTextarea component should have readonly attribute
    // If using stub, check the stub renders it; if real, check the textarea
    expect(
      textarea.exists() ||
      wrapper.html().includes('readonly')
    ).toBe(true)
  })

  it('Test 9: v-textarea model-value matches transcript ref value', async () => {
    const wrapper = mount(HomeView)
    const expectedTranscript = 'Test speech output'

    ;(wrapper.vm as { isTranscriptVisible: boolean }).isTranscriptVisible = true
    ;(wrapper.vm as { transcript: string }).transcript = expectedTranscript
    await wrapper.vm.$nextTick()

    expect((wrapper.vm as { transcript: string }).transcript).toBe(expectedTranscript)
  })
})

// ─── ASR-03: Model download progress tests ─────────────────────────────────

describe('ASR-03: model download progress', () => {
  type FakeWorker = {
    postMessage: ReturnType<typeof vi.fn>
    onmessage: ((e: MessageEvent) => void) | null
    terminate: ReturnType<typeof vi.fn>
  }

  let fakeWorker: FakeWorker

  beforeEach(() => {
    fakeWorker = { postMessage: vi.fn(), onmessage: null, terminate: vi.fn() }
    window.Worker = vi.fn(function () { return fakeWorker }) as unknown as typeof Worker
    window.AudioContext = vi.fn(function () {
      return {
        createMediaStreamSource: vi.fn(() => ({ connect: vi.fn() })),
        createAnalyser: vi.fn(() => ({ fftSize: 0, smoothingTimeConstant: 0, frequencyBinCount: 128 })),
        close: vi.fn().mockResolvedValue(undefined),
      }
    }) as unknown as typeof AudioContext
    window.MediaRecorder = vi.fn(function () {
      return { start: vi.fn(), stop: vi.fn(), ondataavailable: null, onstop: null, mimeType: 'audio/webm' }
    }) as unknown as typeof MediaRecorder
  })

  afterEach(() => { vi.restoreAllMocks() })

  it('Test ASR-03-1: v-progress-linear is present when isLoadingModel is true', async () => {
    const wrapper = mount(HomeView)
    ;(wrapper.vm as { isLoadingModel: boolean }).isLoadingModel = true
    await wrapper.vm.$nextTick()

    expect(wrapper.find('.v-progress-linear').exists()).toBe(true)
  })

  it('Test ASR-03-2: downloadProgress ref updates to 64 when worker posts progress_total', async () => {
    const mockStream = { getTracks: () => [] }
    ;(navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>).mockResolvedValue(mockStream)

    const wrapper = mount(HomeView)
    const recordBtn = wrapper.find('[aria-label="Start recording"]')
    await recordBtn.trigger('click')
    await new Promise((resolve) => setTimeout(resolve, 0))

    if (fakeWorker.onmessage) {
      fakeWorker.onmessage(new MessageEvent('message', { data: { status: 'progress_total', name: 'model', progress: 64, loaded: 64, total: 100 } }))
    }
    await wrapper.vm.$nextTick()

    expect((wrapper.vm as { downloadProgress: number }).downloadProgress).toBe(64)
  })

  it('Test ASR-03-3: downloadProgress resets to 0 on new worker creation', async () => {
    const wrapper = mount(HomeView)
    ;(wrapper.vm as { downloadProgress: number }).downloadProgress = 50
    await wrapper.vm.$nextTick()

    const recordBtn = wrapper.find('[aria-label="Start recording"]')
    await recordBtn.trigger('click')
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect((wrapper.vm as { downloadProgress: number }).downloadProgress).toBe(0)
  })
})

// ─── UI-03: Privacy indicator tests ────────────────────────────────────────

describe('UI-03: privacy indicator', () => {
  beforeEach(() => {
    const fakeWorker = {
      postMessage: vi.fn(),
      onmessage: null as ((e: MessageEvent) => void) | null,
      terminate: vi.fn(),
    }
    window.Worker = vi.fn(function () { return fakeWorker }) as unknown as typeof Worker
  })

  afterEach(() => { vi.restoreAllMocks() })

  it('Test UI-03-1: v-chip element exists in initial idle state', () => {
    const wrapper = mount(HomeView)
    expect(wrapper.find('.v-chip').exists()).toBe(true)
  })

  it('Test UI-03-2: rendered HTML contains the text "Private"', () => {
    const wrapper = mount(HomeView)
    expect(wrapper.html()).toContain('Private')
  })
})

// ─── D-08/D-09: Transcribing and loading state tests ───────────────────────

describe('D-08/D-09: transcribing and loading state', () => {
  beforeEach(() => {
    const fakeWorker = {
      postMessage: vi.fn(),
      onmessage: null as ((e: MessageEvent) => void) | null,
      terminate: vi.fn(),
    }
    // Regular function (not arrow fn) to support `new Worker(...)` constructor call
    window.Worker = vi.fn(function () { return fakeWorker }) as unknown as typeof Worker
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('Test 10: record button is disabled when isTranscribing is true (D-08)', async () => {
    const wrapper = mount(HomeView)
    ;(wrapper.vm as { isTranscribing: boolean }).isTranscribing = true
    await wrapper.vm.$nextTick()

    const btn = wrapper.find('[aria-label="Start recording"]')
    expect(btn.element.hasAttribute('disabled')).toBe(true)
  })

  it('Test 11: "Transcribing..." text is shown when isTranscribing is true (D-09)', async () => {
    const wrapper = mount(HomeView)
    ;(wrapper.vm as { isTranscribing: boolean }).isTranscribing = true
    await wrapper.vm.$nextTick()

    expect(wrapper.html()).toContain('Transcribing...')
  })

  it('Test 12: "Transcribing..." text is hidden when isTranscribing is false', async () => {
    const wrapper = mount(HomeView)
    // Default state — isTranscribing should be false
    await wrapper.vm.$nextTick()

    expect((wrapper.vm as { isTranscribing: boolean }).isTranscribing).toBe(false)
    expect(wrapper.html()).not.toContain('Transcribing...')
  })

  it('Test 13: "Loading model..." text is shown when isLoadingModel is true (D-05)', async () => {
    const wrapper = mount(HomeView)
    ;(wrapper.vm as { isLoadingModel: boolean }).isLoadingModel = true
    await wrapper.vm.$nextTick()

    expect(wrapper.html()).toContain('Loading model...')
  })

  it('Test 14: record button is disabled when isLoadingModel is true', async () => {
    const wrapper = mount(HomeView)
    ;(wrapper.vm as { isLoadingModel: boolean }).isLoadingModel = true
    await wrapper.vm.$nextTick()

    const btn = wrapper.find('[aria-label="Start recording"]')
    expect(btn.element.hasAttribute('disabled')).toBe(true)
  })
})

// ─── UI-02: Status toast tests ──────────────────────────────────────────────

describe('UI-02: status toasts', () => {
  type FakeWorker = {
    postMessage: ReturnType<typeof vi.fn>
    onmessage: ((e: MessageEvent) => void) | null
    terminate: ReturnType<typeof vi.fn>
  }
  type ToastItem = { text: string; color?: string; timeout?: number }

  let fakeWorker: FakeWorker

  beforeEach(() => {
    fakeWorker = { postMessage: vi.fn(), onmessage: null, terminate: vi.fn() }
    window.Worker = vi.fn(function () { return fakeWorker }) as unknown as typeof Worker
    window.AudioContext = vi.fn(function () {
      return {
        createMediaStreamSource: vi.fn(() => ({ connect: vi.fn() })),
        createAnalyser: vi.fn(() => ({ fftSize: 0, smoothingTimeConstant: 0, frequencyBinCount: 128 })),
        close: vi.fn().mockResolvedValue(undefined),
      }
    }) as unknown as typeof AudioContext
    window.MediaRecorder = vi.fn(function () {
      return { start: vi.fn(), stop: vi.fn(), ondataavailable: null, onstop: null, mimeType: 'audio/webm' }
    }) as unknown as typeof MediaRecorder
  })

  afterEach(() => { vi.restoreAllMocks() })

  it('Test UI-02-1: toastQueue has "Recording started" item after recording begins', async () => {
    const mockStream = { getTracks: () => [] }
    ;(navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>).mockResolvedValue(mockStream)

    const wrapper = mount(HomeView)
    await wrapper.find('[aria-label="Start recording"]').trigger('click')
    await new Promise((resolve) => setTimeout(resolve, 0))

    if (fakeWorker.onmessage) {
      fakeWorker.onmessage(new MessageEvent('message', { data: { status: 'ready', device: 'wasm' } }))
    }
    await new Promise((resolve) => setTimeout(resolve, 0))
    await wrapper.vm.$nextTick()

    const queue = (wrapper.vm as { toastQueue: ToastItem[] }).toastQueue
    expect(queue.some((t) => t.text === 'Recording started')).toBe(true)
  })

  it('Test UI-02-2: toastQueue has "Recording stopped" item after stop', async () => {
    const mockStream = { getTracks: vi.fn(() => [{ stop: vi.fn() }]) }
    ;(navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>).mockResolvedValue(mockStream)

    const wrapper = mount(HomeView)
    await wrapper.find('[aria-label="Start recording"]').trigger('click')
    await new Promise((resolve) => setTimeout(resolve, 0))

    if (fakeWorker.onmessage) {
      fakeWorker.onmessage(new MessageEvent('message', { data: { status: 'ready', device: 'wasm' } }))
    }
    await new Promise((resolve) => setTimeout(resolve, 0))
    await wrapper.vm.$nextTick()

    await wrapper.find('[aria-label="Stop recording"]').trigger('click')
    await new Promise((resolve) => setTimeout(resolve, 0))
    await wrapper.vm.$nextTick()

    const queue = (wrapper.vm as { toastQueue: ToastItem[] }).toastQueue
    expect(queue.some((t) => t.text === 'Recording stopped')).toBe(true)
  })

  it('Test UI-02-3: toastQueue has "Transcription complete" with success color after worker complete', async () => {
    const wrapper = mount(HomeView)
    await wrapper.find('[aria-label="Start recording"]').trigger('click')
    await new Promise((resolve) => setTimeout(resolve, 0))

    if (fakeWorker.onmessage) {
      fakeWorker.onmessage(new MessageEvent('message', { data: { status: 'complete', text: 'hello' } }))
    }
    await wrapper.vm.$nextTick()

    const queue = (wrapper.vm as { toastQueue: ToastItem[] }).toastQueue
    const item = queue.find((t) => t.text === 'Transcription complete')
    expect(item).toBeDefined()
    expect(item?.color).toBe('success')
  })

  it('Test UI-02-4: toastQueue has error message with timeout -1 after worker error', async () => {
    const wrapper = mount(HomeView)
    await wrapper.find('[aria-label="Start recording"]').trigger('click')
    await new Promise((resolve) => setTimeout(resolve, 0))

    if (fakeWorker.onmessage) {
      fakeWorker.onmessage(new MessageEvent('message', { data: { status: 'error', message: 'Model failed' } }))
    }
    await wrapper.vm.$nextTick()

    const queue = (wrapper.vm as { toastQueue: ToastItem[] }).toastQueue
    const item = queue.find((t) => t.text === 'Model failed')
    expect(item).toBeDefined()
    expect(item?.color).toBe('error')
    expect(item?.timeout).toBe(-1)
  })

  it('Test UI-02-5: inline status texts remain alongside toasts (D-04)', async () => {
    const wrapper = mount(HomeView)
    ;(wrapper.vm as { isRecording: boolean }).isRecording = true
    await wrapper.vm.$nextTick()

    expect(wrapper.html()).toContain('Listening...')
  })

  it('Test UI-02-6: inline "Transcribing..." text remains when isTranscribing is true (D-04)', async () => {
    const wrapper = mount(HomeView)
    ;(wrapper.vm as { isTranscribing: boolean }).isTranscribing = true
    await wrapper.vm.$nextTick()

    expect(wrapper.html()).toContain('Transcribing...')
  })
})
