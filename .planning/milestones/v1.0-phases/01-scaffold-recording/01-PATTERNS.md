# Phase 1: Scaffold & Recording - Pattern Map

**Mapped:** 2026-05-13
**Files analyzed:** 14 files to create
**Analogs found:** 0 / 14 — greenfield project, no existing application code

---

## Greenfield Notice

The repository contains only `CLAUDE.md` at the repo root. There is no existing application code to draw analogs from. This phase establishes all foundational patterns for the project.

**Authoritative design-time sources of truth** (in place of code analogs):

| Source | Role |
|--------|------|
| `.planning/phases/01-scaffold-recording/01-CONTEXT.md` | Locked decisions (D-01 through D-09) and Claude's Discretion items |
| `.planning/phases/01-scaffold-recording/01-RESEARCH.md` | Verified library versions, architecture patterns, code examples, anti-patterns |
| `.planning/phases/01-scaffold-recording/01-UI-SPEC.md` | Component contracts, props, copywriting, accessibility, interaction states |
| `.planning/REQUIREMENTS.md` | Requirement definitions for AUDIO-01, AUDIO-02, AUDIO-03 |

---

## File Classification

| File to Create | Role | Data Flow | Closest Analog | Match Quality |
|----------------|------|-----------|----------------|---------------|
| `package.json` (root) | config | — | None | no-analog |
| `client/package.json` | config | — | None | no-analog |
| `client/tsconfig.json` | config | — | None | no-analog |
| `client/tsconfig.app.json` | config | — | None | no-analog |
| `client/tsconfig.node.json` | config | — | None | no-analog |
| `client/vite.config.ts` | config | — | None | no-analog |
| `client/vitest.config.ts` | config | — | None | no-analog |
| `client/index.html` | config | — | None | no-analog |
| `client/src/main.ts` | provider | request-response | None | no-analog |
| `client/src/plugins/vuetify.ts` | config | — | None | no-analog |
| `client/src/App.vue` | component | request-response | None | no-analog |
| `client/src/views/HomeView.vue` | component | event-driven | None | no-analog |
| `client/src/components/LevelBars.vue` | component | event-driven | None | no-analog |
| `client/src/views/HomeView.test.ts` | test | — | None | no-analog |
| `client/src/components/LevelBars.test.ts` | test | — | None | no-analog |
| `server/package.json` | config | — | None | no-analog |
| `server/tsconfig.json` | config | — | None | no-analog |
| `server/src/index.ts` | utility | — | None | no-analog |

---

## Pattern Assignments

All patterns below are sourced from `01-RESEARCH.md` verified code examples and `01-UI-SPEC.md` component contracts. Line references point into those planning documents.

---

### `package.json` (root) — monorepo coordinator

**Decision:** CONTEXT.md D-08
**Pattern source:** RESEARCH.md §Code Examples "Root package.json Monorepo Script"

```json
{
  "name": "local-asr-poc",
  "private": true,
  "scripts": {
    "dev": "concurrently \"npm run dev --prefix client\" \"npm run dev --prefix server\""
  },
  "devDependencies": {
    "concurrently": "^9.2.1"
  }
}
```

---

### `client/vite.config.ts` — build tool config

**Decision:** RESEARCH.md §Architecture Patterns "Pattern 2: Vite Config with vite-plugin-vuetify"

```typescript
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vuetify from 'vite-plugin-vuetify'

export default defineConfig({
  plugins: [
    vue(),
    vuetify(),
  ],
})
```

**Critical:** `vite-plugin-vuetify` provides automatic tree-shaking — do NOT manually import all Vuetify components.

---

### `client/src/plugins/vuetify.ts` — Vuetify 4 plugin

**Decision:** CONTEXT.md D-04, D-05; RESEARCH.md §Architecture Patterns "Pattern 1"

```typescript
import { createVuetify } from 'vuetify'
import { aliases, mdi } from 'vuetify/iconsets/mdi'
import '@mdi/font/css/materialdesignicons.css'
import 'vuetify/styles'
import '@fontsource/roboto'

export default createVuetify({
  icons: {
    defaultSet: 'mdi',
    aliases,
    sets: { mdi },
  },
  theme: {
    defaultTheme: 'light',        // D-04: explicit light mode (Vuetify 4 default is 'system')
    themes: {
      light: {
        dark: false,
        colors: {
          primary: '#00c9ec',     // D-05: brand seed color
        },
      },
    },
  },
})
```

**Critical:** `defaultTheme: 'light'` must be set explicitly. Vuetify 4 changed the default from `'light'` to `'system'`. Omitting it violates D-04 (light mode only).

---

### `client/src/main.ts` — app bootstrap

**Pattern:** Standard Vue 3 + Vuetify + Router bootstrap. No analog, use this pattern:

```typescript
import { createApp } from 'vue'
import { createRouter, createWebHashHistory } from 'vue-router'
import vuetify from './plugins/vuetify'
import App from './App.vue'
import HomeView from './views/HomeView.vue'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [{ path: '/', component: HomeView }],
})

createApp(App)
  .use(vuetify)
  .use(router)
  .mount('#app')
```

---

### `client/src/App.vue` — root component

**Pattern:** Thin shell — delegates to `<router-view>` wrapped in `<v-app>`.

```vue
<template>
  <v-app theme="light">
    <router-view />
  </v-app>
</template>

<script setup lang="ts">
</script>
```

---

### `client/src/views/HomeView.vue` — main recording UI (AUDIO-01, AUDIO-02, AUDIO-03)

**Requirements:** AUDIO-01 (record toggle), AUDIO-02 (permission denial UX), AUDIO-03 (level bars)
**Decision sources:** CONTEXT.md D-01, D-03, D-06, D-07; UI-SPEC.md §Component Inventory, §Interaction States, §Copywriting Contract

**Layout pattern** (UI-SPEC.md §Layout Contract + RESEARCH.md Pattern 5):

```html
<v-main>
  <v-container class="fill-height d-flex align-center flex-wrap">
    <v-row justify="center" align="center" class="w-100">
      <v-col cols="12" sm="10" md="7" lg="6">
        <v-card max-width="480" elevation="4" rounded="lg" class="pa-8 mx-auto">
          <v-card-title class="text-h6 text-center pb-2">Voice Recorder</v-card-title>
          <v-card-text>
            <!-- LevelBars, record button, permission alert -->
          </v-card-text>
        </v-card>
      </v-col>
    </v-row>
  </v-container>
</v-main>
```

**Critical:** Vuetify 4 requires `d-flex align-center flex-wrap` on `fill-height` containers. Without these classes the card appears at the top of the page.

**Record button pattern** (UI-SPEC.md §Component Inventory + RESEARCH.md §Code Examples):

```html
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
```

Icon logic (UI-SPEC.md §Interaction States):
- `micDenied === true` → `mdi-microphone-off`
- `isRecording === true` → `mdi-stop`
- default → `mdi-microphone`

**Permission alert pattern** (CONTEXT.md D-06, D-07; UI-SPEC.md §Copywriting Contract):

```html
<!-- Use v-if, NOT v-show — v-show leaves phantom layout space (RESEARCH.md Anti-Patterns) -->
<v-alert
  v-if="micDenied"
  type="warning"
  variant="outlined"
  prominent
  class="mt-4"
>
  Microphone access was denied. Please allow mic access in your browser settings to use this app.
</v-alert>
```

**getUserMedia + AudioContext setup pattern** (RESEARCH.md Pattern 4):

```typescript
const isRecording = ref(false)
const micDenied = ref(false)
const analyserNode = ref<AnalyserNode | null>(null)
let mediaRecorder: MediaRecorder | null = null
let mediaStream: MediaStream | null = null
let audioContext: AudioContext | null = null
let rafId: number | null = null

async function startRecording() {
  if (!navigator.mediaDevices?.getUserMedia) {
    micDenied.value = true
    return
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })

    // AudioContext must be created inside user gesture handler (Chrome autoplay policy)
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
  } catch {
    micDenied.value = true
  }
}

function stopRecording() {
  mediaRecorder?.stop()
  // Must stop all tracks individually — mediaRecorder.stop() alone leaves mic indicator active
  mediaStream?.getTracks().forEach(t => t.stop())
  audioContext?.close()
  analyserNode.value = null
  isRecording.value = false
}

function toggleRecording() {
  if (isRecording.value) {
    stopRecording()
  } else {
    startRecording()
  }
}
```

**State management decision** (CONTEXT.md Claude's Discretion + RESEARCH.md Open Questions #2): Use local `<script setup>` reactive state in `HomeView.vue`. Three refs (`isRecording`, `micDenied`, `analyserNode`) cover the full Phase 1 scope. No Pinia store needed.

---

### `client/src/components/LevelBars.vue` — audio level visualization (AUDIO-03)

**Decision sources:** CONTEXT.md D-01, D-02; UI-SPEC.md §Level Bar Specification; RESEARCH.md Pattern 3

**Props pattern** (RESEARCH.md Pattern 3):

```typescript
const props = defineProps<{
  analyser: AnalyserNode | null
  active: boolean
}>()
```

**Core animation loop** (RESEARCH.md Pattern 3 + UI-SPEC.md §Level Bar Specification):

```typescript
const BAR_COUNT = 8  // UI-SPEC: midpoint of 5–10 range
const bars = ref<number[]>(new Array(BAR_COUNT).fill(0))
let rafId: number | null = null

function readLevels() {
  if (!props.analyser) return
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
```

**CSS pattern** (RESEARCH.md §Code Examples "LevelBars CSS" + UI-SPEC.md §Level Bar Specification):

```css
.level-bars {
  display: flex;
  align-items: flex-end;
  gap: 8px;                        /* UI-SPEC: sm token (8px) */
  height: 64px;                    /* UI-SPEC: max bar height */
}
.level-bar {
  width: 12px;                     /* UI-SPEC */
  min-height: 4px;                 /* UI-SPEC */
  background-color: var(--v-theme-primary);    /* #00c9ec when active */
  transform-origin: bottom;
  transition: transform 100ms ease-out;        /* UI-SPEC: 100ms ease-out */
}
.level-bar--idle {
  background-color: var(--v-theme-surface-variant);   /* muted when inactive */
}
```

**Template pattern** (UI-SPEC.md §Accessibility Contract):

```html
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
```

**Never-hidden rule** (UI-SPEC.md §Level Bar Specification): Bars always occupy space in the card. Do not conditionally hide the component — this prevents layout shift when recording starts.

---

### `client/src/views/HomeView.test.ts` — tests for AUDIO-01, AUDIO-02

**Framework:** Vitest 4.1.6 + `@vue/test-utils` 2.4.10 + jsdom 29.1.1
**Pattern source:** RESEARCH.md §Validation Architecture

**Mocking requirement:** `AudioContext` and `MediaRecorder` are not implemented in jsdom. Use `vi.fn()` to mock `navigator.mediaDevices.getUserMedia`.

```typescript
import { mount } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import HomeView from './HomeView.vue'

beforeEach(() => {
  Object.defineProperty(navigator, 'mediaDevices', {
    writable: true,
    value: {
      getUserMedia: vi.fn(),
    },
  })
})

describe('AUDIO-01: record toggle', () => {
  it('sets isRecording true after successful getUserMedia', async () => { /* ... */ })
  it('stops recording on second button click', async () => { /* ... */ })
})

describe('AUDIO-02: mic permission denial', () => {
  it('sets micDenied true when getUserMedia rejects', async () => { /* ... */ })
  it('shows v-alert when micDenied is true', async () => { /* ... */ })
  it('disables record button when micDenied is true', async () => { /* ... */ })
})
```

---

### `client/src/components/LevelBars.test.ts` — tests for AUDIO-03

**Pattern source:** RESEARCH.md §Validation Architecture

**Key insight:** LevelBars idle state (null analyser, active=false) can be tested without a real `AudioContext`.

```typescript
import { mount } from '@vue/test-utils'
import { describe, it, expect } from 'vitest'
import LevelBars from './LevelBars.vue'

describe('AUDIO-03: LevelBars', () => {
  it('renders 8 bar elements', () => {
    const wrapper = mount(LevelBars, { props: { analyser: null, active: false } })
    expect(wrapper.findAll('.level-bar')).toHaveLength(8)
  })
  it('applies idle class when active is false', () => {
    const wrapper = mount(LevelBars, { props: { analyser: null, active: false } })
    expect(wrapper.find('.level-bar').classes()).toContain('level-bar--idle')
  })
})
```

---

### `client/vitest.config.ts` — test framework config

**Pattern source:** RESEARCH.md §Validation Architecture

```typescript
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import vuetify from 'vite-plugin-vuetify'

export default defineConfig({
  plugins: [vue(), vuetify()],
  test: {
    environment: 'jsdom',
    globals: true,
  },
})
```

---

### `server/src/index.ts` — empty stub

**Decision:** CONTEXT.md D-09

```typescript
// Phase 1 stub — no routes, no logic
// Phase 4 (Architecture Cleanup) will add Express routes and ASR forwarding here
```

---

### `server/tsconfig.json` — server TypeScript config

**Constraint:** CLAUDE.md — TypeScript strict mode everywhere

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "commonjs",
    "strict": true,
    "esModuleInterop": true,
    "outDir": "dist",
    "rootDir": "src"
  },
  "include": ["src"]
}
```

---

## Shared Patterns

### TypeScript Strict Mode
**Source:** CLAUDE.md, RESEARCH.md §Project Constraints
**Apply to:** All `.ts` and `.vue` files in both `client/` and `server/`

```json
{
  "compilerOptions": {
    "strict": true
  }
}
```

### Vue 3 Script Setup Convention
**Source:** CLAUDE.md — "Vue 3 with `<script setup>` and Composition API throughout"
**Apply to:** All `.vue` files

```vue
<script setup lang="ts">
// All component logic here — no Options API
</script>
```

### MD3 Color Token Usage
**Source:** CLAUDE.md — "use `v-theme-provider` and MD3 color tokens rather than overriding CSS directly"; UI-SPEC.md §Color
**Apply to:** All Vue components using color

```css
/* Use MD3 token CSS variables from Vuetify, never hardcode hex values */
background-color: var(--v-theme-primary);
background-color: var(--v-theme-surface-variant);
```

### Vuetify Spacing Utilities
**Source:** RESEARCH.md §Don't Hand-Roll; UI-SPEC.md §Spacing Scale
**Apply to:** All Vue component templates

```html
<!-- Use Vuetify 4px-grid utilities, never custom CSS spacing -->
<div class="pa-8 mt-4 mb-6">...</div>
```

### requestAnimationFrame Cleanup
**Source:** RESEARCH.md §Anti-Patterns; Pattern 3
**Apply to:** `LevelBars.vue` — any component running rAF loops

Always cancel the loop on both state change and component unmount:
```typescript
onUnmounted(() => {
  if (rafId !== null) cancelAnimationFrame(rafId)
})
```

### MediaStream Cleanup
**Source:** RESEARCH.md §Anti-Patterns, Pitfall 5
**Apply to:** `HomeView.vue` stopRecording function

```typescript
mediaRecorder?.stop()
mediaStream?.getTracks().forEach(t => t.stop())  // Required — releases mic indicator
audioContext?.close()
```

---

## No Analog Found

All files in this phase have no analog — the repository is greenfield. The planning documents listed below serve as the authoritative source of truth for every file:

| File | Role | Data Flow | Authoritative Source |
|------|------|-----------|---------------------|
| All 18 files listed above | various | various | CONTEXT.md + RESEARCH.md + UI-SPEC.md |

Planner must use RESEARCH.md code examples and UI-SPEC.md component contracts as the design-time specification in place of code analogs.

---

## Critical Anti-Patterns (Do Not Do)

Sourced from RESEARCH.md §Anti-Patterns — flag these to the executor:

| Anti-Pattern | Consequence | Rule |
|--------------|-------------|------|
| `defaultTheme` omitted in `createVuetify` | App uses OS dark mode — violates D-04 | Always set `defaultTheme: 'light'` |
| `v-container class="fill-height"` without `d-flex align-center flex-wrap` | Card appears at top, not centered | Vuetify 4 changed fill-height behavior |
| Create `AudioContext` outside click handler | Starts suspended (Chrome autoplay policy); level bars never move | Create inside `startRecording()` |
| `v-show` on permission alert | Leaves phantom layout space below record button | Use `v-if` |
| `mediaRecorder.stop()` without stopping stream tracks | Browser mic indicator stays active | Always call `stream.getTracks().forEach(t => t.stop())` |
| Global Vuetify component import (`import * as components`) | Defeats tree-shaking, large bundle | Use `vite-plugin-vuetify` |

---

## Metadata

**Analog search scope:** `/Users/thma/repos/local_asr_poc/` — full repository
**Files scanned:** 1 (CLAUDE.md — only file present)
**Pattern extraction date:** 2026-05-13
**Pattern sources:** 01-CONTEXT.md, 01-RESEARCH.md, 01-UI-SPEC.md, REQUIREMENTS.md (all planning artifacts)
