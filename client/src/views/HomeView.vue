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
                  Loading model{{ asr.loadProgress.value
                    ? ` (${asr.loadProgress.value.filesLoaded} of ${asr.loadProgress.value.filesTotal} files)`
                    : '...' }}
                </p>
                <p v-if="asr.loadProgress.value?.currentFile" class="text-caption text-disabled mb-1" style="word-break: break-all">
                  {{ asr.loadProgress.value.currentFile }}
                </p>
                <v-progress-linear
                  :model-value="asr.loadProgress.value?.currentPct ?? 0"
                  color="primary"
                  bg-color="surface-variant"
                  rounded
                  height="6"
                />
              </div>
              <p v-if="asr.isTranscribing.value" class="text-body-2 text-medium-emphasis" aria-busy="true">Transcribing...</p>
              <v-btn
                icon
                size="x-large"
                rounded="circle"
                color="primary"
                :variant="isRecording ? 'elevated' : 'tonal'"
                :disabled="micDenied || asr.isTranscribing.value || isLoadingModel"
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
                v-if="asr.error.value"
                type="error"
                variant="outlined"
                prominent
                class="mt-4"
              >
                {{ asr.error.value }}
              </v-alert>
              <v-textarea
                v-show="isTranscriptVisible"
                :model-value="asr.transcript.value"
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
import { ref, computed, onBeforeUnmount } from 'vue'
import LevelBars from '../components/LevelBars.vue'
import { useAsr } from '../asr/useAsr'

// ── ASR composable ──────────────────────────────────────────────────────────
const asr = useAsr()

// ── Cleanup on unmount ─────────────────────────────────────────────────────
onBeforeUnmount(() => {
  asr.dispose()
  mediaStream?.getTracks().forEach(t => t.stop())
  if (audioContext) void audioContext.close()
})

// ── Reactive state ──────────────────────────────────────────────────────────
const isRecording = ref<boolean>(false)
const micDenied = ref<boolean>(false)
const analyserNode = ref<AnalyserNode | null>(null)
const isLoadingModel = ref<boolean>(false)
const isTranscriptVisible = ref<boolean>(false)

interface ToastItem { text: string; color?: string; timeout?: number }
const toastQueue = ref<ToastItem[]>([])

// ── Non-reactive variables ──────────────────────────────────────────────────
let mediaRecorder: MediaRecorder | null = null
let mediaStream: MediaStream | null = null
let audioContext: AudioContext | null = null
let startInProgress = false
let audioChunks: Blob[] = []

// ── Computed ────────────────────────────────────────────────────────────────
const recordIcon = computed<string>(() => {
  if (micDenied.value) return 'mdi-microphone-off'
  if (isLoadingModel.value) return 'mdi-loading'
  if (isRecording.value) return 'mdi-stop'
  return 'mdi-microphone'
})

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

  // Wait for recorder to fully stop and deliver final chunks
  await new Promise<void>((resolve) => {
    recorder.onstop = () => resolve()
    recorder.stop()
  })

  const blob = new Blob(audioChunks, { type: mimeType })

  // Clean up media resources
  mediaStream?.getTracks().forEach(t => t.stop())
  if (audioContext) {
    await audioContext.close()
  }
  analyserNode.value = null
  mediaRecorder = null
  mediaStream = null
  audioContext = null
  isRecording.value = false

  // Now transcribe with complete audio data
  pushToast('Transcribing...', 'info', 3000)
  try {
    await asr.transcribe(blob)
    isTranscriptVisible.value = true
    toastQueue.value = toastQueue.value.filter((t) => t.text !== 'Transcribing...')
    pushToast('Transcription complete', 'success', 3000)
  } catch {
    toastQueue.value = toastQueue.value.filter((t) => t.text !== 'Transcribing...')
    pushToast('Transcription failed', 'error', -1)
  }
  pushToast('Recording stopped', 'info', 3000)
}

async function toggleRecording() {
  // Guard: prevent double-trigger during model load or transcription
  if (isLoadingModel.value || asr.isTranscribing.value) return

  if (isRecording.value) {
    await stopRecording()
    return
  }

  if (!asr.isReady.value) {
    // First click: lazy-init backend and start model loading (D-05)
    isLoadingModel.value = true
    try {
      await asr.init()
      isLoadingModel.value = false
    } catch (err: unknown) {
      isLoadingModel.value = false
      pushToast(String(err), 'error', -1)
      return
    }
    // Auto-start recording after model is ready (D-06, Pitfall 2)
    void startRecording()
    return
  }

  // Subsequent clicks: backend already initialized and ready
  void startRecording()
}
</script>
