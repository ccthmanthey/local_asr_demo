import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// Mock BrowserAsrBackend to avoid Worker instantiation in factory tests
vi.mock('./browser-backend', () => ({
  BrowserAsrBackend: vi.fn(function () { return { _isFakeBrowserBackend: true } }),
}))

// Import after mocking
const { createBackend } = await import('./create-backend')
const { BrowserAsrBackend } = await import('./browser-backend')

describe('ASR-04: createBackend factory', () => {
  beforeEach(() => {
    vi.mocked(BrowserAsrBackend).mockClear()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('returns a BrowserAsrBackend instance when VITE_ASR_BACKEND is unset (default)', () => {
    // Do not stub env — let it be undefined so ?? 'browser' kicks in
    createBackend()
    expect(BrowserAsrBackend).toHaveBeenCalledTimes(1)
  })

  it('returns a BrowserAsrBackend instance when VITE_ASR_BACKEND is "browser"', () => {
    vi.stubEnv('VITE_ASR_BACKEND', 'browser')
    createBackend()
    expect(BrowserAsrBackend).toHaveBeenCalledTimes(1)
  })

  it('throws an error containing "Server backend not implemented" when VITE_ASR_BACKEND is "server"', () => {
    vi.stubEnv('VITE_ASR_BACKEND', 'server')
    expect(() => createBackend()).toThrow('Server backend not implemented')
  })

  it('throws an error containing "Unknown ASR backend" for unrecognized values', () => {
    vi.stubEnv('VITE_ASR_BACKEND', 'invalid')
    expect(() => createBackend()).toThrow('Unknown ASR backend')
  })
})
