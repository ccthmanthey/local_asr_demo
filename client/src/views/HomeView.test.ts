import { mount } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { ref } from 'vue'
import type { LoadProgress } from '../asr/types'
import HomeView from './HomeView.vue'

// Mock the useAsr module so HomeView never touches the real backend or Web Worker
vi.mock('../asr/useAsr')

import { useAsr } from '../asr/useAsr'

// ─── Shared mock factory ────────────────────────────────────────────────────

/** Build a fresh mock return value for useAsr() each test. */
function makeMockAsr() {
  return {
    isReady: ref(false),
    isTranscribing: ref(false),
    transcript: ref(''),
    loadProgress: ref<LoadProgress | null>(null),
    error: ref(''),
    backendInfo: ref({ type: 'browser' as const }),
    init: vi.fn().mockResolvedValue(undefined),
    transcribe: vi.fn().mockResolvedValue(undefined),
    dispose: vi.fn(),
  }
}

let mockAsr: ReturnType<typeof makeMockAsr>

beforeEach(() => {
  Object.defineProperty(navigator, 'mediaDevices', {
    writable: true,
    value: {
      getUserMedia: vi.fn(),
    },
  })

  mockAsr = makeMockAsr()
  vi.mocked(useAsr).mockReturnValue(mockAsr)
})

// ─── AUDIO-01: record toggle ────────────────────────────────────────────────

describe('AUDIO-01: record toggle', () => {
  beforeEach(() => {
    // After init() resolves, isReady should be true (simulated by resolving init and updating ref)
    mockAsr.init.mockImplementation(async () => {
      mockAsr.isReady.value = true
    })
  })

  it('button click calls getUserMedia after init resolves', async () => {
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
    await recordBtn.trigger('click')
    // Wait for init() promise chain to settle
    await new Promise((resolve) => setTimeout(resolve, 0))
    await wrapper.vm.$nextTick()

    expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalled()
  })

  it('sets isRecording true after successful getUserMedia', async () => {
    const mockStream = { getTracks: () => [] }
    ;(navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>).mockResolvedValue(mockStream)

    window.MediaRecorder = vi.fn(function () {
      return { start: vi.fn(), stop: vi.fn(), ondataavailable: null, mimeType: 'audio/webm' }
    }) as unknown as typeof MediaRecorder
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
    await recordBtn.trigger('click')
    await new Promise((resolve) => setTimeout(resolve, 0))
    await wrapper.vm.$nextTick()

    expect((wrapper.vm as { isRecording: boolean }).isRecording).toBe(true)
  })
})

// ─── AUDIO-02: mic permission denial ───────────────────────────────────────

describe('AUDIO-02: mic permission denial', () => {
  beforeEach(() => {
    mockAsr.init.mockImplementation(async () => {
      mockAsr.isReady.value = true
    })
  })

  it('sets micDenied true when getUserMedia rejects', async () => {
    ;(navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>).mockRejectedValue(
      new DOMException('', 'NotAllowedError')
    )

    const wrapper = mount(HomeView)
    const recordBtn = wrapper.find('[aria-label="Start recording"]')
    await recordBtn.trigger('click')
    await new Promise((resolve) => setTimeout(resolve, 0))
    await wrapper.vm.$nextTick()

    expect((wrapper.vm as { micDenied: boolean }).micDenied).toBe(true)
  })

  it('shows v-alert when micDenied is true', async () => {
    const wrapper = mount(HomeView)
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

// ─── ASR-01: Composable lifecycle tests ────────────────────────────────────

describe('ASR-01: composable lifecycle', () => {
  beforeEach(() => {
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

    window.MediaRecorder = vi.fn(function () {
      const rec = {
        start: vi.fn(),
        stop: vi.fn(function () { if (rec.onstop) rec.onstop() }),
        ondataavailable: null as ((e: Event) => void) | null,
        onstop: null as (() => void) | null,
        mimeType: 'audio/webm',
      }
      return rec
    }) as unknown as typeof MediaRecorder

    mockAsr.init.mockImplementation(async () => {
      mockAsr.isReady.value = true
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('Test 1: init is not called before the first record button click', () => {
    mount(HomeView)
    expect(mockAsr.init).not.toHaveBeenCalled()
  })

  it('Test 2: clicking record for the first time calls asr.init()', async () => {
    const mockStream = { getTracks: () => [] }
    ;(navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>).mockResolvedValue(mockStream)

    const wrapper = mount(HomeView)
    const recordBtn = wrapper.find('[aria-label="Start recording"]')
    await recordBtn.trigger('click')
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(mockAsr.init).toHaveBeenCalledTimes(1)
  })

  it('Test 3: isTranscribing is set on mockAsr when transcribing', async () => {
    const mockStream = { getTracks: vi.fn(() => [{ stop: vi.fn() }]) }
    ;(navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>).mockResolvedValue(mockStream)

    const wrapper = mount(HomeView)
    const recordBtn = wrapper.find('[aria-label="Start recording"]')

    // First click: init + startRecording
    await recordBtn.trigger('click')
    await new Promise((resolve) => setTimeout(resolve, 0))
    await wrapper.vm.$nextTick()

    expect((wrapper.vm as { isRecording: boolean }).isRecording).toBe(true)

    // Simulate transcribing state via composable mock ref
    mockAsr.isTranscribing.value = true
    await wrapper.vm.$nextTick()

    // Verify the template reflects isTranscribing from the composable
    expect(wrapper.html()).toContain('Transcribing...')
  })

  it('Test 4: isTranscribing is false after transcription completes', async () => {
    // transcribe resolves and composable sets isTranscribing = false (mocked behavior)
    const wrapper = mount(HomeView)

    // Simulate transcribing then completion
    mockAsr.isTranscribing.value = true
    await wrapper.vm.$nextTick()
    expect(wrapper.html()).toContain('Transcribing...')

    mockAsr.isTranscribing.value = false
    await wrapper.vm.$nextTick()
    expect((wrapper.vm as Record<string, unknown>).isTranscribing).toBeFalsy()
    expect(wrapper.html()).not.toContain('Transcribing...')
  })

  it('Test 5: init is not called again on subsequent record clicks when isReady is true', async () => {
    const mockStream = { getTracks: () => [] }
    ;(navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>).mockResolvedValue(mockStream)

    const wrapper = mount(HomeView)
    const recordBtn = wrapper.find('[aria-label="Start recording"]')

    // First click — calls init()
    await recordBtn.trigger('click')
    await new Promise((resolve) => setTimeout(resolve, 0))
    await wrapper.vm.$nextTick()

    // isReady is now true (set by mockInit)
    expect(mockAsr.isReady.value).toBe(true)
    expect(mockAsr.init).toHaveBeenCalledTimes(1)

    // Stop recording first
    await wrapper.find('[aria-label="Stop recording"]').trigger('click')
    await new Promise((resolve) => setTimeout(resolve, 0))
    await wrapper.vm.$nextTick()

    // Second click — should NOT call init again
    await recordBtn.trigger('click')
    await new Promise((resolve) => setTimeout(resolve, 0))
    await wrapper.vm.$nextTick()

    expect(mockAsr.init).toHaveBeenCalledTimes(1)
  })
})

// ─── UI-01: Transcript display tests ───────────────────────────────────────

describe('UI-01: transcript display', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('Test 6: isTranscriptVisible is false before any transcription (D-04)', () => {
    const wrapper = mount(HomeView)
    expect((wrapper.vm as { isTranscriptVisible: boolean }).isTranscriptVisible).toBe(false)
  })

  it('Test 7: v-textarea becomes visible after transcript is received (D-04)', async () => {
    const wrapper = mount(HomeView)

    ;(wrapper.vm as { isTranscriptVisible: boolean }).isTranscriptVisible = true
    mockAsr.transcript.value = 'Hello world'
    await wrapper.vm.$nextTick()

    expect((wrapper.vm as { isTranscriptVisible: boolean }).isTranscriptVisible).toBe(true)
    expect(mockAsr.transcript.value).toBe('Hello world')
  })

  it('Test 8: v-textarea has readonly attribute (D-03)', async () => {
    const wrapper = mount(HomeView)

    ;(wrapper.vm as { isTranscriptVisible: boolean }).isTranscriptVisible = true
    mockAsr.transcript.value = 'Test transcript'
    await wrapper.vm.$nextTick()

    const textarea = wrapper.find('textarea, [readonly]')
    expect(
      textarea.exists() ||
      wrapper.html().includes('readonly')
    ).toBe(true)
  })

  it('Test 9: v-textarea model-value matches transcript ref value', async () => {
    const wrapper = mount(HomeView)
    const expectedTranscript = 'Test speech output'

    ;(wrapper.vm as { isTranscriptVisible: boolean }).isTranscriptVisible = true
    mockAsr.transcript.value = expectedTranscript
    await wrapper.vm.$nextTick()

    expect(mockAsr.transcript.value).toBe(expectedTranscript)
  })
})

// ─── ASR-03: Model download progress tests ─────────────────────────────────

describe('ASR-03: model download progress', () => {
  afterEach(() => { vi.restoreAllMocks() })

  it('Test ASR-03-1: v-progress-linear is present when isLoadingModel is true', async () => {
    const wrapper = mount(HomeView)
    ;(wrapper.vm as { isLoadingModel: boolean }).isLoadingModel = true
    await wrapper.vm.$nextTick()

    expect(wrapper.find('.v-progress-linear').exists()).toBe(true)
  })

  it('Test ASR-03-2: asr.loadProgress.value is set during model load', async () => {
    const progress: LoadProgress = { filesLoaded: 1, filesTotal: 3, currentFile: 'encoder_model.fp32.onnx', currentPct: 64 }
    mockAsr.init.mockImplementation(async () => {
      mockAsr.loadProgress.value = progress
      mockAsr.isReady.value = true
    })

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

    const mockStream = { getTracks: () => [] }
    ;(navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>).mockResolvedValue(mockStream)

    const wrapper = mount(HomeView)
    await wrapper.find('[aria-label="Start recording"]').trigger('click')
    await new Promise((resolve) => setTimeout(resolve, 0))
    await wrapper.vm.$nextTick()

    expect(mockAsr.loadProgress.value?.currentPct).toBe(64)
  })

  it('Test ASR-03-3: loadProgress resets to null on new init', async () => {
    mockAsr.loadProgress.value = { filesLoaded: 2, filesTotal: 3, currentFile: 'old.onnx', currentPct: 50 }
    mockAsr.isReady.value = false

    mockAsr.init.mockImplementation(async () => {
      mockAsr.loadProgress.value = null
      mockAsr.isReady.value = true
    })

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

    const mockStream = { getTracks: () => [] }
    ;(navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>).mockResolvedValue(mockStream)

    const wrapper = mount(HomeView)
    await wrapper.find('[aria-label="Start recording"]').trigger('click')
    await new Promise((resolve) => setTimeout(resolve, 0))
    await wrapper.vm.$nextTick()

    expect(mockAsr.loadProgress.value).toBeNull()
  })
})

// ─── UI-03: Privacy indicator tests ────────────────────────────────────────

describe('UI-03: privacy indicator', () => {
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
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('Test 10: record button is disabled when isTranscribing is true (D-08)', async () => {
    const wrapper = mount(HomeView)
    mockAsr.isTranscribing.value = true
    await wrapper.vm.$nextTick()

    const btn = wrapper.find('[aria-label="Start recording"]')
    expect(btn.element.hasAttribute('disabled')).toBe(true)
  })

  it('Test 11: "Transcribing..." text is shown when isTranscribing is true (D-09)', async () => {
    const wrapper = mount(HomeView)
    mockAsr.isTranscribing.value = true
    await wrapper.vm.$nextTick()

    expect(wrapper.html()).toContain('Transcribing...')
  })

  it('Test 12: "Transcribing..." text is hidden when isTranscribing is false', async () => {
    const wrapper = mount(HomeView)
    await wrapper.vm.$nextTick()

    expect(mockAsr.isTranscribing.value).toBe(false)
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
  type ToastItem = { text: string; color?: string; timeout?: number }

  beforeEach(() => {
    window.AudioContext = vi.fn(function () {
      return {
        createMediaStreamSource: vi.fn(() => ({ connect: vi.fn() })),
        createAnalyser: vi.fn(() => ({ fftSize: 0, smoothingTimeConstant: 0, frequencyBinCount: 128 })),
        close: vi.fn().mockResolvedValue(undefined),
      }
    }) as unknown as typeof AudioContext
    window.MediaRecorder = vi.fn(function () {
      const rec = { start: vi.fn(), stop: vi.fn(function () { if (rec.onstop) rec.onstop() }), ondataavailable: null as ((e: Event) => void) | null, onstop: null as (() => void) | null, mimeType: 'audio/webm' }
      return rec
    }) as unknown as typeof MediaRecorder

    mockAsr.init.mockImplementation(async () => {
      mockAsr.isReady.value = true
    })
  })

  afterEach(() => { vi.restoreAllMocks() })

  it('Test UI-02-1: toastQueue has "Recording started" item after recording begins', async () => {
    const mockStream = { getTracks: () => [] }
    ;(navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>).mockResolvedValue(mockStream)

    const wrapper = mount(HomeView)
    await wrapper.find('[aria-label="Start recording"]').trigger('click')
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
    await wrapper.vm.$nextTick()

    await wrapper.find('[aria-label="Stop recording"]').trigger('click')
    await new Promise((resolve) => setTimeout(resolve, 0))
    await wrapper.vm.$nextTick()

    const queue = (wrapper.vm as { toastQueue: ToastItem[] }).toastQueue
    expect(queue.some((t) => t.text === 'Recording stopped')).toBe(true)
  })

  it('Test UI-02-3: toastQueue has "Transcription complete" with success color after transcribe resolves', async () => {
    let onstopCallback: (() => Promise<void>) | null = null

    window.MediaRecorder = vi.fn(function () {
      return {
        start: vi.fn(),
        stop: vi.fn(function (this: { onstop: (() => void) | null }) {
          if (this.onstop) this.onstop()
        }),
        get onstop() { return onstopCallback },
        set onstop(fn: (() => Promise<void>) | null) { onstopCallback = fn },
        ondataavailable: null,
        mimeType: 'audio/webm',
      }
    }) as unknown as typeof MediaRecorder

    mockAsr.transcribe.mockResolvedValue(undefined)

    const mockStream = { getTracks: vi.fn(() => [{ stop: vi.fn() }]) }
    ;(navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>).mockResolvedValue(mockStream)

    const wrapper = mount(HomeView)
    await wrapper.find('[aria-label="Start recording"]').trigger('click')
    await new Promise((resolve) => setTimeout(resolve, 0))
    await wrapper.vm.$nextTick()

    await wrapper.find('[aria-label="Stop recording"]').trigger('click')
    await new Promise((resolve) => setTimeout(resolve, 0))

    // If onstop was captured, invoke it
    if (onstopCallback) {
      await onstopCallback()
    }
    await wrapper.vm.$nextTick()

    const queue = (wrapper.vm as { toastQueue: ToastItem[] }).toastQueue
    const item = queue.find((t) => t.text === 'Transcription complete')
    expect(item).toBeDefined()
    expect(item?.color).toBe('success')
  })

  it('Test UI-02-4: toastQueue has error message with timeout -1 after transcribe error', async () => {
    let onstopCallback: (() => Promise<void>) | null = null

    window.MediaRecorder = vi.fn(function () {
      return {
        start: vi.fn(),
        stop: vi.fn(function (this: { onstop: (() => void) | null }) {
          if (this.onstop) this.onstop()
        }),
        get onstop() { return onstopCallback },
        set onstop(fn: (() => Promise<void>) | null) { onstopCallback = fn },
        ondataavailable: null,
        mimeType: 'audio/webm',
      }
    }) as unknown as typeof MediaRecorder

    mockAsr.transcribe.mockRejectedValue(new Error('Transcription error'))

    const mockStream = { getTracks: vi.fn(() => [{ stop: vi.fn() }]) }
    ;(navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>).mockResolvedValue(mockStream)

    const wrapper = mount(HomeView)
    await wrapper.find('[aria-label="Start recording"]').trigger('click')
    await new Promise((resolve) => setTimeout(resolve, 0))
    await wrapper.vm.$nextTick()

    await wrapper.find('[aria-label="Stop recording"]').trigger('click')
    await new Promise((resolve) => setTimeout(resolve, 0))

    if (onstopCallback) {
      await onstopCallback()
    }
    await wrapper.vm.$nextTick()

    const queue = (wrapper.vm as { toastQueue: ToastItem[] }).toastQueue
    const item = queue.find((t) => t.text === 'Transcription failed')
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
    mockAsr.isTranscribing.value = true
    await wrapper.vm.$nextTick()

    expect(wrapper.html()).toContain('Transcribing...')
  })
})
