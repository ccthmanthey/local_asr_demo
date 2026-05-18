import { pipeline, env } from '@huggingface/transformers'

// Build-time toggle baked in by Vite (not a runtime env var).
// Production (Docker): VITE_LOCAL_MODELS=true is passed as a build ARG → models served from /models/.
// Dev: VITE_LOCAL_MODELS is unset → models fetched from HuggingFace CDN.
if (import.meta.env.VITE_LOCAL_MODELS === 'true') {
  env.allowLocalModels = true
  env.allowRemoteModels = false
  // env.localModelPath remains '/models/' (library default in browser context).
  // Worker fetches: GET /models/onnx-community/whisper-small/onnx/encoder_model.onnx
} else {
  env.allowLocalModels = false
  // env.allowRemoteModels = true (library default)
  // Worker fetches: https://huggingface.co/onnx-community/whisper-small/resolve/main/...
}

// Redirect onnxruntime-web WASM loader to our locally served files.
// When crossOriginIsolated=true (COOP+COEP), onnxruntime-web overwrites wasmPaths
// to a jsdelivr CDN URL for ort-wasm-simd-threaded.asyncify.{wasm,mjs} — both
// blocked by connect-src/script-src 'self' CSP. /wasm/ is populated during
// Docker build by copying files from node_modules/onnxruntime-web/dist/.
if (env.backends?.onnx?.wasm) {
  env.backends.onnx.wasm.wasmPaths = '/wasm/'
}

type Transcriber = (audio: Float32Array, options?: Record<string, unknown>) => Promise<{ text: string }>

// Main -> Worker message types
export type WorkerInMessage =
  | { type: 'load' }
  | { type: 'run'; audio: Float32Array; language?: string }

// Worker -> Main message types
export type WorkerOutMessage =
  | { status: 'initiate'; name: string; file: string }
  | { status: 'download'; name: string; file: string }
  | { status: 'progress'; name: string; file: string; progress: number; loaded: number; total: number }
  | { status: 'progress_total'; name: string; progress: number; loaded: number; total: number }
  | { status: 'done'; name: string; file: string }
  | { status: 'ready'; device: 'webgpu' | 'wasm' }
  | { status: 'complete'; text: string }
  | { status: 'error'; message: string }

export class PipelineSingleton {
  static task = 'automatic-speech-recognition' as const
  static model = 'onnx-community/whisper-small'
  static instance: Promise<Transcriber> | null = null
  static device: 'webgpu' | 'wasm' = 'wasm'

  private static async selectDevice(): Promise<'webgpu' | 'wasm'> {
    try {
      const nav = self.navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }
      const adapter = await nav?.gpu?.requestAdapter()
      if (adapter) return 'webgpu'
    } catch {
      // WebGPU unavailable or access denied
    }
    return 'wasm'
  }

  private static async init(progress_callback?: (x: unknown) => void): Promise<Transcriber> {
    const device = await PipelineSingleton.selectDevice()
    PipelineSingleton.device = device

    // WebGPU: fp16 encoder (~46MB) runs on GPU; WASM: fp32 encoder (~93MB) runs on CPU.
    // Both use q4 decoder (MatMulNBits) — the only variant that avoids QDQ incompatibility.
    const dtype = device === 'webgpu'
      ? { encoder_model: 'fp16' as const, decoder_model_merged: 'q4' as const }
      : { encoder_model: 'fp32' as const, decoder_model_merged: 'q4' as const }

    return (await pipeline(PipelineSingleton.task, PipelineSingleton.model, {
      device,
      dtype,
      progress_callback,
    })) as unknown as Transcriber
  }

  static getInstance(progress_callback?: (x: unknown) => void): Promise<Transcriber> {
    if (this.instance === null) {
      this.instance = PipelineSingleton.init(progress_callback)
    }
    return this.instance
  }
}

const fileProgress = new Map<string, { loaded: number; total: number }>()
let lastReportedPct = 0

function aggregateProgress(x: { status: string; file?: string; loaded?: number; total?: number }): void {
  self.postMessage(x)
  if (x.status === 'progress' && x.file && x.loaded != null && x.total != null) {
    fileProgress.set(x.file, { loaded: x.loaded, total: x.total })
    let totalLoaded = 0
    let totalSize = 0
    for (const entry of fileProgress.values()) {
      totalLoaded += entry.loaded
      totalSize += entry.total
    }
    const rawPct = totalSize > 0 ? (totalLoaded / totalSize) * 100 : 0
    const pct = Math.max(lastReportedPct, rawPct)
    lastReportedPct = pct
    self.postMessage({
      status: 'progress_total',
      name: 'model',
      progress: pct,
      loaded: totalLoaded,
      total: totalSize,
    } satisfies WorkerOutMessage)
  }
}

export async function handleMessage(event: MessageEvent<WorkerInMessage>): Promise<void> {
  const { type } = event.data

  if (type === 'load') {
    fileProgress.clear()
    lastReportedPct = 0
    try {
      await PipelineSingleton.getInstance((x) => {
        aggregateProgress(x as { status: string; file?: string; loaded?: number; total?: number })
      })
      self.postMessage({ status: 'ready', device: PipelineSingleton.device } satisfies WorkerOutMessage)
    } catch (err: unknown) {
      self.postMessage({ status: 'error', message: String(err) } satisfies WorkerOutMessage)
    }
    return
  }

  if (type === 'run') {
    const { audio, language } = event.data
    try {
      const transcriber = await PipelineSingleton.getInstance()
      // is_multilingual must be explicit: Xenova/whisper-small generation_config.json
      // omits it, causing the library to treat it as English-only and throw when
      // language or task is specified.
      const result = await transcriber(audio, { task: 'transcribe', language: language ?? 'de', is_multilingual: true })
      self.postMessage({ status: 'complete', text: result.text } satisfies WorkerOutMessage)
    } catch (err: unknown) {
      self.postMessage({ status: 'error', message: String(err) } satisfies WorkerOutMessage)
    }
  }
}

self.addEventListener('message', (event: MessageEvent) => {
  void handleMessage(event as MessageEvent<WorkerInMessage>)
})
