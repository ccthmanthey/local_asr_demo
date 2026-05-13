/**
 * Backend metadata exposed to the UI layer.
 * Allows components to display implementation-specific details
 * (e.g., "Running locally via WebGPU").
 */
export interface BackendInfo {
  type: 'browser' | 'server'
  device?: 'webgpu' | 'wasm'
}

/**
 * Contract for any ASR (Automatic Speech Recognition) backend.
 * All backends must implement this interface so the UI layer
 * can swap implementations without changes.
 */
export interface AsrBackend {
  /**
   * Initialize the backend (download model, connect to server, etc.).
   * Calls onProgress with values 0-100 as the model loads.
   * Resolves when the backend is ready to transcribe.
   */
  init(onProgress: (percent: number) => void): Promise<void>

  /**
   * Transcribe audio from a Blob. Returns the transcribed text.
   * Each backend handles its own audio format conversion internally.
   */
  transcribe(audio: Blob): Promise<string>

  /**
   * Release resources (terminate worker, close connections, etc.).
   * After dispose(), the backend is no longer usable.
   */
  dispose(): void

  /**
   * Returns true if the backend is initialized and ready to transcribe.
   */
  isReady(): boolean

  /**
   * Backend metadata for UI display (type, device, etc.).
   */
  readonly info: BackendInfo
}
