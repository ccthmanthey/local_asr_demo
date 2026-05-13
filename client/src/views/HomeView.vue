<template>
  <v-main>
    <v-container class="fill-height d-flex align-center flex-wrap">
      <v-row justify="center" align="center" class="w-100">
        <v-col cols="12" sm="10" md="7" lg="6">
          <v-card max-width="480" elevation="4" rounded="lg" class="pa-8 mx-auto">
            <v-card-title class="text-h6 text-center pb-2">Voice Recorder</v-card-title>
            <v-card-text class="d-flex flex-column align-center gap-6">
              <LevelBars :analyser="analyserNode" :active="isRecording" />
              <p v-if="isRecording" class="text-body-2 text-medium-emphasis">Listening...</p>
              <div v-if="isLoadingModel" class="w-100">
                <p class="text-body-2 text-medium-emphasis mb-1">
                  Loading model{{ downloadProgress > 0 ? `... ${downloadProgress}%` : '...' }}
                </p>
                <v-progress-linear
                  :model-value="downloadProgress"
                  color="primary"
                  bg-color="surface-variant"
                  rounded
                  height="6"
                />
              </div>
              <p v-if="isTranscribing" class="text-body-2 text-medium-emphasis" aria-busy="true">Transcribing...</p>
              <v-btn
                icon
                size="x-large"
                rounded="circle"
                color="primary"
                :variant="isRecording ? 'elevated' : 'tonal'"
                :disabled="micDenied || isTranscribing || isLoadingModel"
                :aria-label="isRecording ? 'Stop recording' : 'Start recording'"
                @click="toggleRecording"
              >
                <v-icon :class="{ 'mdi-spin': isLoadingModel }">{{ recordIcon }}</v-icon>
              </v-btn>
              <v-alert
                v-if="micDenied"
                type="warning"
                variant="outlined"
                prominent
                class="mt-4"
              >
                Microphone access was denied. Please allow mic access in your browser settings to use this app.
              </v-alert>
              <v-alert
                v-if="asrError"
                type="error"
                variant="outlined"
                prominent
                class="mt-4"
              >
                {{ asrError }}
              </v-alert>
              <v-textarea
                v-show="isTranscriptVisible"
                :model-value="transcript"
                readonly
                auto-grow
                rows="3"
                variant="outlined"
                label="Transcript"
                class="mt-4"
              />
              <v-chip
                color="success"
                variant="tonal"
                size="small"
                class="mt-2"
                prepend-icon="mdi-shield-check"
              >
                Private — no data leaves your device
              </v-chip>
            </v-card-text>
          </v-card>
        </v-col>
      </v-row>
    </v-container>
  </v-main>
  <v-snackbar-queue
    v-model="toastQueue"
    location="bottom center"
    closable
  />
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import LevelBars from '../components/LevelBars.vue'

// ── Reactive state ──────────────────────────────────────────────────────────
const isRecording = ref<boolean>(false)
const micDenied = ref<boolean>(false)
const analyserNode = ref<AnalyserNode | null>(null)
const isTranscribing = ref<boolean>(false)
const isLoadingModel = ref<boolean>(false)
const transcript = ref<string>('')
const isTranscriptVisible = ref<boolean>(false)
const asrError = ref<string>('')
const downloadProgress = ref<number>(0)

interface ToastItem { text: string; color?: string; timeout?: number }
const toastQueue = ref<ToastItem[]>([])

// ── Non-reactive variables ──────────────────────────────────────────────────
let mediaRecorder: MediaRecorder | null = null
let mediaStream: MediaStream | null = null
let audioContext: AudioContext | null = null
let startInProgress = false
let asrWorker: Worker | null = null
let workerReady = false
let audioChunks: Blob[] = []

// ── Computed ────────────────────────────────────────────────────────────────
const recordIcon = computed<string>(() => {
  if (micDenied.value) return 'mdi-microphone-off'
  if (isLoadingModel.value) return 'mdi-loading'
  if (isRecording.value) return 'mdi-stop'
  return 'mdi-microphone'
})

// ── Audio conversion ────────────────────────────────────────────────────────

/**
 * Convert a recorded audio Blob to a 16 kHz mono Float32Array suitable for
 * Whisper. Creates its own AudioContext so the stream AudioContext can be
 * closed independently. Resamples via OfflineAudioContext if needed.
 */
async function blobToFloat32Array(blob: Blob): Promise<Float32Array> {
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

// ── Worker message handler ──────────────────────────────────────────────────

function handleWorkerMessage(event: MessageEvent): void {
  const data = event.data as {
    status: string
    text?: string
    message?: string
    progress?: number
    device?: string
  }

  // Worker's own ready signal has 'device' field; library's ready events do not
  if (data.status === 'ready' && 'device' in data) {
    workerReady = true
    isLoadingModel.value = false
    // Auto-start recording after model is ready (D-06)
    void startRecording()
    return
  }

  // Aggregate download progress — single percentage for the progress bar (D-02)
  if (data.status === 'progress_total') {
    downloadProgress.value = Math.round(data.progress ?? 0)
    return
  }

  // Library-level events requiring no action in the UI
  if (['initiate', 'download', 'done'].includes(data.status)) { return }
  if (data.status === 'ready' && !('device' in data)) { return }

  if (data.status === 'complete') {
    transcript.value = data.text ?? ''
    isTranscribing.value = false
    isTranscriptVisible.value = true
    asrError.value = ''
    // Drop any pending "Transcribing..." toast so it doesn't appear after text is visible
    toastQueue.value = toastQueue.value.filter((t) => t.text !== 'Transcribing...')
    pushToast('Transcription complete', 'success', 3000)
    return
  }

  if (data.status === 'error') {
    asrError.value = data.message ?? 'Unknown error'
    isTranscribing.value = false
    toastQueue.value = toastQueue.value.filter((t) => t.text !== 'Transcribing...')
    pushToast(data.message ?? 'An error occurred', 'error', -1)
    return
  }
}

// ── Toast helper ────────────────────────────────────────────────────────────

function pushToast(text: string, color: string = 'info', timeout: number = 3000): void {
  toastQueue.value = [...toastQueue.value, { text, color, timeout }]
}

// ── Recording functions ─────────────────────────────────────────────────────

async function startRecording() {
  if (startInProgress || isRecording.value) return
  startInProgress = true
  audioChunks = []
  try {
    if (!navigator.mediaDevices?.getUserMedia) {
      micDenied.value = true
      return
    }
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    const audioCtx = new AudioContext()
    const source = audioCtx.createMediaStreamSource(stream)
    const analyser = audioCtx.createAnalyser()
    analyser.fftSize = 256
    analyser.smoothingTimeConstant = 0.8
    source.connect(analyser)
    analyserNode.value = analyser
    mediaStream = stream
    audioContext = audioCtx
    const recorder = new MediaRecorder(stream)
    // CRITICAL: set ondataavailable BEFORE calling start() (RESEARCH.md Pitfall 6)
    recorder.ondataavailable = (e: BlobEvent) => {
      if (e.data.size > 0) audioChunks.push(e.data)
    }
    recorder.start()
    mediaRecorder = recorder
    isRecording.value = true
    pushToast('Recording started', 'info', 3000)
  } catch (err: unknown) {
    if (
      err instanceof DOMException &&
      (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')
    ) {
      micDenied.value = true
    } else {
      asrError.value = 'Failed to start recording. Please try again.'
      pushToast('Recording failed to start', 'error', -1)
    }
  } finally {
    startInProgress = false
  }
}

async function stopRecording() {
  if (!mediaRecorder) return

  const recorder = mediaRecorder
  const mimeType = recorder.mimeType

  // Attach onstop BEFORE calling stop() so we capture the final chunk
  recorder.onstop = async () => {
    const blob = new Blob(audioChunks, { type: mimeType })
    try {
      const float32Array = await blobToFloat32Array(blob)
      if (asrWorker) {
        asrWorker.postMessage({ type: 'run', audio: float32Array }, [float32Array.buffer])
        isTranscribing.value = true
        pushToast('Transcribing...', 'info', 3000)
      }
    } catch (err: unknown) {
      asrError.value = 'Audio conversion failed. Please try again.'
      pushToast('Audio conversion failed', 'error', -1)
    }
  }

  recorder.stop()
  mediaStream?.getTracks().forEach(t => t.stop())
  if (audioContext) {
    await audioContext.close()
  }
  analyserNode.value = null
  mediaRecorder = null
  mediaStream = null
  audioContext = null
  isRecording.value = false
  pushToast('Recording stopped', 'info', 3000)
}

async function toggleRecording() {
  // Guard: prevent double-trigger during model load or transcription
  if (isLoadingModel.value || isTranscribing.value) return

  if (isRecording.value) {
    await stopRecording()
    return
  }

  if (!asrWorker) {
    // First click: lazy-init worker and start model loading (D-05)
    downloadProgress.value = 0
    asrWorker = new Worker(new URL('../workers/asr.worker.ts', import.meta.url), { type: 'module' })
    asrWorker.onmessage = handleWorkerMessage
    asrWorker.onerror = (event: ErrorEvent) => {
      isLoadingModel.value = false
      asrError.value = `Worker failed to load: ${event.message}`
      asrWorker = null
      pushToast('Worker initialization failed', 'error', -1)
    }
    asrWorker.postMessage({ type: 'load' })
    isLoadingModel.value = true
    // Recording auto-starts when { status: 'ready' } arrives (D-06)
    return
  }

  // Subsequent clicks: worker already initialized and ready
  if (workerReady) {
    void startRecording()
  }
}
</script>
