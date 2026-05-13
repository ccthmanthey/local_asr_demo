import { mount } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach } from 'vitest'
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
  it('button click calls getUserMedia', async () => {
    const mockStream = { getTracks: () => [] }
    ;(navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>).mockResolvedValue(mockStream)

    const wrapper = mount(HomeView)
    const recordBtn = wrapper.find('[aria-label="Start recording"]')
    await recordBtn.trigger('click')
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalled()
  })

  it('sets isRecording true after successful getUserMedia', async () => {
    const mockStream = { getTracks: () => [] }
    ;(navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>).mockResolvedValue(mockStream)

    // Mock MediaRecorder globally — not in jsdom
    window.MediaRecorder = vi.fn(function () {
      return { start: vi.fn(), stop: vi.fn() }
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
    await recordBtn.trigger('click')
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

    const wrapper = mount(HomeView)
    const recordBtn = wrapper.find('[aria-label="Start recording"]')
    await recordBtn.trigger('click')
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
