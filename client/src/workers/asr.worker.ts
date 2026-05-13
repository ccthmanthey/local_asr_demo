import { pipeline, env } from '@huggingface/transformers'

env.allowLocalModels = false

type Transcriber = Awaited<ReturnType<typeof pipeline>>

// Main -> Worker message types
export type WorkerInMessage =
  | { type: 'load' }
  | { type: 'run'; audio: Float32Array }

// Worker -> Main message types
export type WorkerOutMessage =
  | { status: 'initiate'; file: string }
  | { status: 'progress'; progress: number }
  | { status: 'done' }
  | { status: 'ready' }
  | { status: 'complete'; text: string }
  | { status: 'error'; message: string }

export class PipelineSingleton {
  static task = 'automatic-speech-recognition' as const
  static model = 'Xenova/whisper-small'
  static instance: Promise<Transcriber> | null = null

  static getInstance(progress_callback?: (x: unknown) => void): Promise<Transcriber> {
    if (this.instance === null) {
      this.instance = pipeline(this.task, this.model, {
        dtype: {
          encoder_model: 'q8',  // Xenova/whisper-small ships encoder_model_quantized.onnx (q8, ~24 MB)
          decoder_model_merged: 'q8',  // decoder_model_merged_quantized.onnx (q8, ~82 MB)
        },
        progress_callback,
      }) as Promise<Transcriber>
    }
    return this.instance
  }
}

export async function handleMessage(event: MessageEvent<WorkerInMessage>): Promise<void> {
  const { type } = event.data

  if (type === 'load') {
    try {
      await PipelineSingleton.getInstance((x) => {
        self.postMessage(x) // progress updates (status: 'initiate', 'progress', 'done')
      })
      self.postMessage({ status: 'ready' } satisfies WorkerOutMessage)
    } catch (err: unknown) {
      self.postMessage({ status: 'error', message: String(err) } satisfies WorkerOutMessage)
    }
    return
  }

  if (type === 'run') {
    const { audio } = event.data
    try {
      const transcriber = await PipelineSingleton.getInstance()
      const result = await transcriber(audio, { sampling_rate: 16000, task: 'transcribe', language: 'de' }) as { text: string }
      self.postMessage({ status: 'complete', text: result.text } satisfies WorkerOutMessage)
    } catch (err: unknown) {
      self.postMessage({ status: 'error', message: String(err) } satisfies WorkerOutMessage)
    }
  }
}

self.addEventListener('message', (event: MessageEvent) => {
  void handleMessage(event as MessageEvent<WorkerInMessage>)
})
