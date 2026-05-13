import type { AsrBackend } from './types'
import { BrowserAsrBackend } from './browser-backend'

/**
 * Factory function that reads VITE_ASR_BACKEND at build time and returns the
 * appropriate AsrBackend implementation (D-10, D-11).
 *
 * Defaults to BrowserAsrBackend when the env var is not set (D-11).
 * Throws for unimplemented or unknown backend values (T-04-01 mitigation).
 */
export function createBackend(): AsrBackend {
  const backendType = import.meta.env.VITE_ASR_BACKEND ?? 'browser'

  switch (backendType) {
    case 'browser':
      return new BrowserAsrBackend()
    case 'server':
      throw new Error(
        'Server backend not implemented. See BACKENDS.md for the swap procedure.'
      )
    default:
      throw new Error(`Unknown ASR backend: ${backendType}`)
  }
}
