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
              <v-btn
                icon
                size="x-large"
                rounded="circle"
                color="primary"
                :variant="isRecording ? 'elevated' : 'tonal'"
                :disabled="micDenied"
                :aria-label="isRecording ? 'Stop recording' : 'Start recording'"
                @click="toggleRecording"
              >
                <v-icon>{{ recordIcon }}</v-icon>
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
            </v-card-text>
          </v-card>
        </v-col>
      </v-row>
    </v-container>
  </v-main>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import LevelBars from '../components/LevelBars.vue'

const isRecording = ref<boolean>(false)
const micDenied = ref<boolean>(false)
const analyserNode = ref<AnalyserNode | null>(null)
let mediaRecorder: MediaRecorder | null = null
let mediaStream: MediaStream | null = null
let audioContext: AudioContext | null = null
let startInProgress = false

const recordIcon = computed<string>(() => {
  if (micDenied.value) return 'mdi-microphone-off'
  if (isRecording.value) return 'mdi-stop'
  return 'mdi-microphone'
})

async function startRecording() {
  if (startInProgress || isRecording.value) return
  startInProgress = true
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
    recorder.start()
    mediaRecorder = recorder
    isRecording.value = true
  } catch (err: unknown) {
    if (
      err instanceof DOMException &&
      (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')
    ) {
      micDenied.value = true
    } else {
      console.error('startRecording failed:', err)
    }
  } finally {
    startInProgress = false
  }
}

async function stopRecording() {
  mediaRecorder?.stop()
  mediaStream?.getTracks().forEach(t => t.stop())
  if (audioContext) {
    await audioContext.close()
  }
  analyserNode.value = null
  mediaRecorder = null
  mediaStream = null
  audioContext = null
  isRecording.value = false
}

async function toggleRecording() {
  if (isRecording.value) {
    await stopRecording()
  } else {
    startRecording()
  }
}
</script>
