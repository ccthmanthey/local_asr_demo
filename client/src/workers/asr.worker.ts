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
  static model = 'onnx-community/whisper-small'
  static instance: Promise<Transcriber> | null = null

  static getInstance(progress_callback?: (x: unknown) => void): Promise<Transcriber> {
    if (this.instance === null) {
      this.instance = pipeline(this.task, this.model, {
        dtype: {
          encoder_model: 'fp32',  // encoder_model.onnx — q8/int8 QDQ format incompatible with this ONNX Runtime
          decoder_model_merged: 'q4',  // decoder_model_merged_q4.onnx — MatMulNBits, avoids QDQ issue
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
      // is_multilingual must be explicit: Xenova/whisper-small generation_config.json
      // omits it, causing the library to treat it as English-only and throw when
      // language or task is specified.
      const result = await transcriber(audio, { task: 'transcribe', language: 'de', is_multilingual: true }) as { text: string }
      self.postMessage({ status: 'complete', text: result.text } satisfies WorkerOutMessage)
    } catch (err: unknown) {
      self.postMessage({ status: 'error', message: String(err) } satisfies WorkerOutMessage)
    }
  }
}

self.addEventListener('message', (event: MessageEvent) => {
  void handleMessage(event as MessageEvent<WorkerInMessage>)
})
