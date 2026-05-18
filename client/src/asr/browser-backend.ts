import type { AsrBackend, BackendInfo, LoadProgress } from './types'

/**
 * In-browser ASR backend that wraps the existing Web Worker running
 * @huggingface/transformers (Whisper ONNX). Audio conversion is handled
 * internally — callers pass a Blob (D-06).
 */
export class BrowserAsrBackend implements AsrBackend {
  private worker: Worker | null = null
  private ready = false
  private transcribing = false
  private device: 'webgpu' | 'wasm' = 'wasm'
  /** Language code for transcription (e.g., 'de', 'en'). Defaults to 'de'. */
  language: string = 'de'

  get info(): BackendInfo {
    return { type: 'browser', device: this.device }
  }

  /**
   * Create the Web Worker, post { type: 'load' }, and wait until the worker
   * reports { status: 'ready', device }. Forwards aggregate download progress
   * via onProgress. Uses addEventListener (not onmessage=) to avoid handler
   * conflicts (RESEARCH.md Pitfall 3).
   */
  init(onProgress: (p: LoadProgress) => void): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      try {
        this.worker = new Worker(
          new URL('../workers/asr.worker.ts', import.meta.url),
          { type: 'module' }
        )
      } catch (err) {
        reject(err)
        return
      }

      const timeout = setTimeout(() => {
        this.worker?.removeEventListener('message', handler)
        reject(new Error('Model loading timed out after 120s'))
      }, 120_000)

      let filesTotal = 0
      let filesLoaded = 0
      let currentFile = ''
      let currentPct = 0

      const handler = (event: MessageEvent) => {
        const data = event.data as {
          status: string
          file?: string
          progress?: number
          device?: 'webgpu' | 'wasm'
          message?: string
        }

        if (data.status === 'initiate' && data.file) {
          filesTotal++
          onProgress({ filesLoaded, filesTotal, currentFile, currentPct })
          return
        }

        if (data.status === 'progress' && data.file && data.progress != null) {
          currentFile = data.file.split('/').pop() ?? data.file
          currentPct = Math.round(data.progress)
          onProgress({ filesLoaded, filesTotal, currentFile, currentPct })
          return
        }

        if (data.status === 'done') {
          filesLoaded++
          onProgress({ filesLoaded, filesTotal, currentFile, currentPct })
          return
        }

        // Worker's own ready signal includes 'device'; library ready events do not
        if (data.status === 'ready' && 'device' in data) {
          clearTimeout(timeout)
          this.ready = true
          this.device = data.device ?? 'wasm'
          this.worker?.removeEventListener('message', handler)
          resolve()
          return
        }

        if (data.status === 'download') { return }
        if (data.status === 'ready' && !('device' in data)) { return }

        if (data.status === 'error') {
          clearTimeout(timeout)
          this.worker?.removeEventListener('message', handler)
          reject(new Error(data.message ?? 'Unknown error'))
        }
      }

      this.worker.addEventListener('message', handler)
      this.worker.onerror = (e: ErrorEvent) => {
        clearTimeout(timeout)
        reject(new Error(e.message))
      }
      this.worker.postMessage({ type: 'load' })
    })
  }

  /**
   * Convert the audio Blob to a 16 kHz mono Float32Array, then post it to
   * the worker. Returns a Promise resolving with the transcribed text.
   */
  async transcribe(audio: Blob): Promise<string> {
    if (!this.worker) {
      throw new Error('Backend not initialized. Call init() first.')
    }
    if (this.transcribing) {
      throw new Error('Transcription already in progress.')
    }
    this.transcribing = true
    try {
      const float32 = await this.blobToFloat32Array(audio)

      if (!this.worker) {
        throw new Error('Backend was disposed during audio conversion.')
      }

      return await new Promise<string>((resolve, reject) => {
        const handler = (event: MessageEvent) => {
          const data = event.data as { status: string; text?: string; message?: string }
          if (data.status === 'complete') {
            this.worker?.removeEventListener('message', handler)
            resolve(data.text ?? '')
          } else if (data.status === 'error') {
            this.worker?.removeEventListener('message', handler)
            reject(new Error(data.message ?? 'Transcription error'))
          }
        }

        this.worker!.addEventListener('message', handler)
        this.worker!.postMessage({ type: 'run', audio: float32, language: this.language }, [float32.buffer])
      })
    } finally {
      this.transcribing = false
    }
  }

  /** Returns true if the backend has successfully initialized. */
  isReady(): boolean {
    return this.ready
  }

  /** Terminate the Web Worker and reset state. */
  dispose(): void {
    this.worker?.terminate()
    this.worker = null
    this.ready = false
  }

  /**
   * Convert a recorded audio Blob to a 16 kHz mono Float32Array suitable for
   * Whisper. Creates its own AudioContext so the stream AudioContext can be
   * closed independently. Resamples via OfflineAudioContext if needed.
   *
   * Moved from HomeView.vue (lines 128-150) per D-06.
   */
  private async blobToFloat32Array(blob: Blob): Promise<Float32Array> {
    const arrayBuffer = await blob.arrayBuffer()
    const audioCtx = new AudioContext()
    let decoded: AudioBuffer
    try {
      decoded = await audioCtx.decodeAudioData(arrayBuffer)
    } finally {
      await audioCtx.close()
    }
    const sourceSampleRate = decoded.sampleRate
    const targetSampleRate = 16000
    if (sourceSampleRate === targetSampleRate) {
      return decoded.getChannelData(0).slice()
    }
    const targetLength = Math.round(decoded.length * targetSampleRate / sourceSampleRate)
    const offlineCtx = new OfflineAudioContext(1, targetLength, targetSampleRate)
    const source = offlineCtx.createBufferSource()
    source.buffer = decoded
    source.connect(offlineCtx.destination)
    source.start()
    const resampled = await offlineCtx.startRendering()
    return resampled.getChannelData(0).slice()
  }
}
