<template>
  <div
    class="level-bars"
    aria-label="Microphone audio level indicator"
  >
    <div
      v-for="(level, i) in bars"
      :key="i"
      class="level-bar"
      :class="{ 'level-bar--idle': !active }"
      :style="{ transform: `scaleY(${active ? Math.max(level, 0.06) : 1})` }"
      aria-hidden="true"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, watch, onUnmounted } from 'vue'

const props = defineProps<{
  analyser: AnalyserNode | null
  active: boolean
}>()

const BAR_COUNT = 8
const bars = ref<number[]>(new Array(BAR_COUNT).fill(0))
let rafId: number | null = null

function readLevels() {
  if (!props.active) return  // stop if deactivated between frames
  if (!props.analyser || typeof props.analyser.getByteFrequencyData !== 'function') return
  const data = new Uint8Array(props.analyser.frequencyBinCount)
  props.analyser.getByteFrequencyData(data)
  const step = Math.floor(data.length / BAR_COUNT)
  bars.value = Array.from({ length: BAR_COUNT }, (_, i) => data[i * step] / 255)
  rafId = requestAnimationFrame(readLevels)
}

watch(() => props.active, (active) => {
  if (active) {
    readLevels()
  } else {
    if (rafId !== null) cancelAnimationFrame(rafId)
    bars.value = new Array(BAR_COUNT).fill(0)
  }
})

onUnmounted(() => {
  if (rafId !== null) cancelAnimationFrame(rafId)
})
</script>

<style scoped>
.level-bars {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  height: 64px;
}
.level-bar {
  width: 12px;
  height: 100%;
  min-height: 4px;
  background-color: rgb(var(--v-theme-primary));
  transform-origin: bottom;
  transition: transform 100ms ease-out;
}
.level-bar--idle {
  background-color: rgb(var(--v-theme-surface-variant));
}
</style>
