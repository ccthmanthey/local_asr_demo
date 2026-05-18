import { ref, readonly } from 'vue'
import type { AsrBackend, BackendInfo, LoadProgress } from './types'
import { createBackend } from './create-backend'

/**
 * Vue composable wrapping the AsrBackend interface with reactive refs (D-05, D-07).
 * Returns readonly refs for all ASR state and async methods for init and transcribe.
 * HomeView imports this composable instead of managing the Web Worker directly.
 */
export function useAsr() {
  // Mutable internal refs — composable functions write to these
  const isReady = ref<boolean>(false)
  const isTranscribing = ref<boolean>(false)
  const transcript = ref<string>('')
  const loadProgress = ref<LoadProgress | null>(null)
  const error = ref<string>('')
  const backendInfo = ref<BackendInfo>({ type: 'browser' })

  // Private backend instance — created once by init()
  let backend: AsrBackend | null = null

  /**
   * Initialize the ASR backend. Creates the backend via createBackend(), resets progress
   * and error, awaits backend.init() with progress callback, then sets isReady and backendInfo.
   * Throws on failure after setting the error ref.
   */
  /**
   * Dispose the current backend (terminate worker, release resources).
   * Resets isReady so the composable can be re-initialized.
   */
  function dispose(): void {
    backend?.dispose()
    backend = null
    isReady.value = false
  }

  async function init(): Promise<void> {
    backend?.dispose() // clean up any previous backend before re-init
    backend = createBackend()
    loadProgress.value = null
    error.value = ''
    try {
      await backend.init((p) => {
        loadProgress.value = p
      })
      isReady.value = true
      backendInfo.value = backend.info
    } catch (err: unknown) {
      error.value = err instanceof Error ? err.message : String(err)
      throw err
    }
  }

  /**
   * Transcribe audio from a Blob. Guards on backend readiness.
   * Sets isTranscribing during the operation. Sets transcript on success,
   * sets error on failure. Always clears isTranscribing in finally.
   */
  async function transcribe(audio: Blob): Promise<void> {
    if (!backend || !backend.isReady()) {
      error.value = 'Backend not initialized. Call init() first.'
      return
    }
    isTranscribing.value = true
    error.value = ''
    try {
      transcript.value = await backend.transcribe(audio)
    } catch (err: unknown) {
      error.value = err instanceof Error ? err.message : String(err)
      throw err // re-throw so callers (e.g., HomeView) can react
    } finally {
      isTranscribing.value = false
    }
  }

  // Return readonly wrappers so consumers cannot accidentally mutate ASR state (T-04-07)
  return {
    isReady: readonly(isReady),
    isTranscribing: readonly(isTranscribing),
    transcript: readonly(transcript),
    loadProgress: readonly(loadProgress),
    error: readonly(error),
    backendInfo: readonly(backendInfo),
    init,
    transcribe,
    dispose,
  }
}
