# Phase 1: Scaffold & Recording - Research

**Researched:** 2026-05-13
**Domain:** Vue 3 + Vuetify 4 + Vite 8 scaffold; Web Audio API; MediaRecorder API
**Confidence:** HIGH

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Audio Level Indicator (AUDIO-03)**
- D-01: Use animated level bars — a group of 5–10 vertical CSS-animated columns driven by the Web Audio API `AnalyserNode`. Simple (no traffic-light gradient), clean MD3 look.
- D-02: No canvas waveform, no animated icon — level bars are the chosen approach.

**App Layout & Visual Chrome**
- D-03: Centered card layout — a single MD3 card centered on a neutral background page. No top app bar in Phase 1.
- D-04: Light mode only — no dark mode toggle in this phase.
- D-05: Custom brand color `#00c9ec` (cyan) as the MD3 palette seed. Configure via `createVuetify` with MD3 theme using this seed color.

**Mic Permission Denied UX (AUDIO-02)**
- D-06: On permission denial, show a persistent `v-alert` (outlined, warning severity) directly below the record button. Message is generic: "Microphone access was denied. Please allow mic access in your browser settings." No browser-specific instructions.
- D-07: When mic is denied, the record button is disabled and visually greyed out. It does NOT re-trigger the permission prompt on click.

**Scaffold Structure**
- D-08: Create both `client/` and `server/` directories from the start to establish the final monorepo layout. A root `package.json` with `concurrently` wires up `npm run dev` at the repo level.
- D-09: `server/` is a bare minimum stub: `package.json` + `tsconfig.json` + an empty `src/index.ts`. No routes, no logic in Phase 1.

### Claude's Discretion
- Recording button design (FAB vs standard button, icon choice) — Claude decides, consistent with MD3 conventions.
- Number of level bars (anywhere in the 5–10 range) — Claude decides based on what looks balanced in the card layout.
- Exact wording of mic permission request explanation — Claude writes copy consistent with the generic tone above.
- Pinia store setup — Claude may use local component state or set up a minimal Pinia store; preference is whatever is cleanest for Phase 1 scope.

### Deferred Ideas (OUT OF SCOPE)
None — discussion stayed within phase scope.
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| AUDIO-01 | User can start and stop audio recording with a single button click | `v-btn` toggle pattern with `MediaRecorder` start/stop; ref-based `isRecording` state |
| AUDIO-02 | App requests microphone permission and explains clearly if denied | `navigator.mediaDevices.getUserMedia()` promise rejection → `v-alert` with `type="warning"` and `variant="outlined"` |
| AUDIO-03 | A visual indicator shows the microphone is capturing audio while recording is active | `AudioContext` + `AnalyserNode` + `getByteFrequencyData()` sampled in `requestAnimationFrame` loop → CSS `scaleY` transforms |
</phase_requirements>

---

## Summary

Phase 1 is a greenfield Vue 3 + Vuetify 4 project scaffold. The app is entirely client-side for this phase: no server calls, no ASR. The three requirements map cleanly to three browser APIs — `MediaRecorder` for recording control (AUDIO-01), `navigator.mediaDevices.getUserMedia` for permission handling (AUDIO-02), and the Web Audio API `AnalyserNode` for level visualization (AUDIO-03).

The key version decision: Vuetify's `latest` tag on npm is now **4.0.7** (released in 2026), which is a stable successor to Vuetify 3 and maintains the same `createVuetify` API. The project's locked decisions (D-01 through D-09) and the UI-SPEC are fully compatible with Vuetify 4's API. One important behavioral difference from Vuetify 3: Vuetify 4's default theme changed from `"light"` to `"system"`. Because D-04 requires light-mode only, `defaultTheme: 'light'` must be set explicitly in `createVuetify`.

The server stub (D-09) is a minimal TypeScript file structure only — no logic, no packages beyond `typescript` and `tsx` for dev. The monorepo root `package.json` uses `concurrently` to launch both processes with a single `npm run dev`.

**Primary recommendation:** Scaffold manually (not `npm create vuetify`) to maintain full control over the monorepo structure. Use Vite 8 + `@vitejs/plugin-vue` + `vite-plugin-vuetify` for tree-shaking. Use Vitest + `@vue/test-utils` with `jsdom` environment for automated testing.

---

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Recording start/stop (AUDIO-01) | Browser / Client | — | `MediaRecorder` is a browser API; no server needed in Phase 1 |
| Mic permission request & denial UX (AUDIO-02) | Browser / Client | — | `getUserMedia` permission is entirely browser-side; no backend involved |
| Audio level visualization (AUDIO-03) | Browser / Client | — | Web Audio API `AnalyserNode` runs in browser; `requestAnimationFrame` drives UI |
| Vuetify theme / MD3 styling | Browser / Client | — | `createVuetify` is a frontend-only concern |
| Server stub | API / Backend | — | Bare `src/index.ts` only; no routes, no logic |
| Monorepo coordination | Build / Tooling | — | Root `package.json` with `concurrently` |

---

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| vue | 3.5.34 | Reactivity, component model, `<script setup>` | Project constraint — Vue 3 throughout |
| vuetify | 4.0.7 | MD3 component library, theming, icons | Project constraint — Vuetify 3/4 MD3 |
| vite | 8.0.12 | Dev server, bundler, HMR | Standard for Vue 3 projects; fastest toolchain |
| @vitejs/plugin-vue | 6.0.6 | Vue SFC transformation in Vite | Required Vite plugin for `.vue` files |
| vite-plugin-vuetify | 2.1.3 | Automatic Vuetify tree-shaking | Required to avoid importing all of Vuetify |
| typescript | 6.0.3 | Type safety | Project constraint — strict mode everywhere |
| vue-tsc | 3.2.8 | TypeScript type-checking for `.vue` files | Required for `tsc --noEmit` on SFCs |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| @mdi/font | 7.4.47 | Material Design Icons CSS font | Required by Vuetify for `mdi-*` icon names |
| @fontsource/roboto | 5.2.10 | Roboto font (self-hosted) | Vuetify default font; avoids Google Fonts CDN call |
| pinia | 3.0.4 | Global state management | Claude's discretion — local state is fine for Phase 1 scope |
| vue-router | 5.0.7 | Client-side routing | Included in scaffold; not actively used in Phase 1 |
| concurrently | 9.2.1 | Run client + server `npm run dev` in parallel | Root package.json monorepo script (D-08) |
| tsx | 4.21.0 | TypeScript runner for server stub | `npm run dev` in `server/` |
| vitest | 4.1.6 | Unit and component testing | nyquist_validation enabled in config |
| @vue/test-utils | 2.4.10 | Vue component mounting in tests | Standard for Vitest + Vue |
| jsdom | 29.1.1 | DOM environment for Vitest | Needed for component tests; better Web API compatibility than happy-dom |
| @vue/tsconfig | 0.9.1 | Base tsconfig for Vue + Vite projects | Official Vue tsconfig base |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Manual scaffold | `npm create vuetify@latest` | Scaffolder generates single-package layout; D-08 needs monorepo with separate client/ and server/ — manual gives full control |
| `vite-plugin-vuetify` tree-shaking | Manual imports from `vuetify/components` | Plugin approach is less brittle; manual imports require keeping a list synchronized with usage |
| `jsdom` | `happy-dom` | happy-dom is faster but has weaker Web API compatibility; jsdom safer for AudioContext/MediaRecorder mocking |
| `@fontsource/roboto` | Google Fonts CDN | Self-hosted avoids external network call; consistent with "no cloud calls" ethos |

**Installation (client):**
```bash
cd client
npm install vue vuetify @mdi/font @fontsource/roboto pinia vue-router
npm install --save-dev vite @vitejs/plugin-vue vite-plugin-vuetify typescript vue-tsc @vue/tsconfig vitest @vue/test-utils jsdom
```

**Installation (server):**
```bash
cd server
npm install --save-dev typescript tsx @types/node
```

**Installation (root):**
```bash
npm install --save-dev concurrently
```

**Version verification:** All versions confirmed via `npm view <package> version` on 2026-05-13.

---

## Architecture Patterns

### System Architecture Diagram

```
User clicks button
       │
       ▼
[HomeView.vue / App.vue]
  isRecording: ref<boolean>
  micDenied: ref<boolean>
  analyserNode: ref<AnalyserNode | null>
       │
       ├─── Start recording ──────────────────────────────────────────────┐
       │    navigator.mediaDevices.getUserMedia({ audio: true })           │
       │           │                                                        │
       │    ┌──────┴──────┐                                                │
       │  success       denied                                             │
       │    │              │                                                │
       │    │           micDenied = true                                   │
       │    │           v-alert (warning, outlined) renders                │
       │    │                                                               │
       │    ▼                                                               │
       │  MediaStream ──► AudioContext.createMediaStreamSource()           │
       │                          │                                         │
       │                  AnalyserNode (fftSize=256)                        │
       │                          │                                         │
       │                  MediaRecorder.start()                             │
       │                  isRecording = true                                │
       │                          │                                         │
       │                  requestAnimationFrame loop ──► [LevelBars.vue]   │
       │                  getByteFrequencyData() → bar heights              │
       │                                                                    │
       └─── Stop recording ◄────────────────────────────────────────────── ┘
            MediaRecorder.stop()
            AudioContext.close() / stream tracks stop
            isRecording = false
            rAF loop cancels
```

### Recommended Project Structure

```
local_asr_poc/
├── package.json              # root: { scripts: { dev: "concurrently ..." } }
├── client/
│   ├── package.json
│   ├── tsconfig.json         # extends @vue/tsconfig, strict: true
│   ├── tsconfig.app.json     # app source files
│   ├── tsconfig.node.json    # vite.config.ts
│   ├── vite.config.ts        # vue() + vuetify()
│   ├── index.html
│   └── src/
│       ├── main.ts           # createApp, use(vuetify), use(router), mount
│       ├── App.vue           # root component (<router-view> or direct content)
│       ├── plugins/
│       │   └── vuetify.ts    # createVuetify config
│       ├── views/
│       │   └── HomeView.vue  # main recording UI (AUDIO-01, AUDIO-02, AUDIO-03)
│       └── components/
│           └── LevelBars.vue # animated level bar component (AUDIO-03)
└── server/
    ├── package.json          # stub only
    ├── tsconfig.json         # strict: true, target ES2022
    └── src/
        └── index.ts          # empty stub (Phase 1: no logic)
```

### Pattern 1: Vuetify 4 Plugin Configuration (createVuetify)

**What:** Bootstrap Vuetify with MD3 theme, custom primary color, MDI icons, explicit light mode.
**When to use:** `client/src/plugins/vuetify.ts` — imported once in `main.ts`.

```typescript
// Source: https://github.com/vuetifyjs/vuetify/blob/master/packages/docs/src/pages/en/features/theme.md
// Source: https://github.com/vuetifyjs/vuetify/blob/master/packages/docs/src/pages/en/features/icon-fonts.md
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

**Critical note:** Vuetify 4 changed `defaultTheme` from `'light'` (v3) to `'system'` (v4). Omitting `defaultTheme: 'light'` will cause the app to follow the OS dark/light preference, violating D-04. [VERIFIED: npm registry — Vuetify 4.0.7 release notes; WebSearch]

### Pattern 2: Vite Config with vite-plugin-vuetify Tree-Shaking

**What:** Configure Vite to use Vue SFC transformer and automatic Vuetify component tree-shaking.
**When to use:** `client/vite.config.ts`.

```typescript
// Source: https://github.com/vuetifyjs/vuetify/blob/master/packages/docs/src/pages/en/features/treeshaking.md
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vuetify from 'vite-plugin-vuetify'

export default defineConfig({
  plugins: [
    vue(),
    vuetify(),       // auto-imports used Vuetify components — no manual import list needed
  ],
})
```

### Pattern 3: Web Audio API Level Visualization (LevelBars.vue)

**What:** Accept an `AnalyserNode` prop, read frequency data in a `requestAnimationFrame` loop, drive CSS `scaleY` transforms on bar elements.
**When to use:** `client/src/components/LevelBars.vue` — AUDIO-03 implementation.

```typescript
// Source: https://webaudio.github.io/web-audio-api/index (AnalyserNode interface)
// Pattern verified against official Web Audio API specification
import { ref, watch, onUnmounted } from 'vue'

const props = defineProps<{
  analyser: AnalyserNode | null
  active: boolean
}>()

const BAR_COUNT = 8   // D-01: midpoint of 5–10 range (UI-SPEC: 8 bars)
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

### Pattern 4: getUserMedia + AudioContext Setup (AUDIO-01 + AUDIO-03)

**What:** Request mic permission, create AudioContext, wire MediaStream to AnalyserNode, start MediaRecorder.
**When to use:** Inside the record button click handler in `HomeView.vue`.

```typescript
// Source: https://webaudio.github.io/web-audio-api/index
// getUserMedia: MDN Web Docs (browser standard API)
async function startRecording() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    
    // AudioContext must be created/resumed after a user gesture (autoplay policy)
    const audioCtx = new AudioContext()
    const source = audioCtx.createMediaStreamSource(stream)
    const analyser = audioCtx.createAnalyser()
    analyser.fftSize = 256        // frequencyBinCount = 128; sufficient for 8 bars
    analyser.smoothingTimeConstant = 0.8
    source.connect(analyser)
    
    analyserNode.value = analyser
    mediaStream.value = stream
    audioContext.value = audioCtx
    
    const recorder = new MediaRecorder(stream)
    recorder.start()
    mediaRecorder.value = recorder
    isRecording.value = true
  } catch (err) {
    // NotAllowedError = permission denied; NotFoundError = no mic
    micDenied.value = true
  }
}
```

### Pattern 5: Vuetify 4 Centered Card Layout

**What:** Full-height page with centered card using Vuetify grid + fill-height.
**When to use:** `HomeView.vue` or `App.vue` template.

```html
<!-- Source: https://github.com/vuetifyjs/vuetify/blob/master/packages/docs/src/pages/en/getting-started/upgrade-guide.md -->
<!-- NOTE: Vuetify 4 upgrade guide requires d-flex + align-center + flex-wrap on fill-height containers -->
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

### Anti-Patterns to Avoid

- **Creating AudioContext outside a user gesture handler:** Chrome's autoplay policy suspends AudioContexts created before user interaction. Always create (or `.resume()`) inside the click handler. [ASSUMED — browser policy, verified conceptually]
- **Not cancelling the `requestAnimationFrame` loop on stop:** The rAF loop will run indefinitely and read from a closed analyser, causing errors. Cancel in the `watch(() => props.active)` watcher and in `onUnmounted`.
- **Using `v-show` for the permission alert:** The UI-SPEC requires `v-if` — `v-show` leaves a hidden element that causes phantom layout space below the record button.
- **Importing all Vuetify components globally:** `import * as components from 'vuetify/components'` defeats tree-shaking and bloats the bundle. Use `vite-plugin-vuetify` instead.
- **Omitting `defaultTheme: 'light'` in Vuetify 4:** Vuetify 4 defaults to `'system'`, which respects OS dark mode preference and violates D-04.
- **Not stopping all MediaStream tracks on recording stop:** Calling `mediaRecorder.stop()` alone leaves the browser mic indicator active. Also call `stream.getTracks().forEach(t => t.stop())`.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| CSS utility classes (spacing, flex) | Custom CSS spacing variables | Vuetify 3/4 `ma-N`/`pa-N` utility classes | Vuetify provides 4px-grid spacing aligned to MD3 spec |
| Icon rendering | Custom SVG icon components | `v-icon` + `@mdi/font` CSS | MDI font includes all icons referenced in UI-SPEC; no extra packages |
| Component tree-shaking | Manual import list in `vuetify.ts` | `vite-plugin-vuetify` | Plugin handles auto-import; manual list drifts out of sync |
| MD3 color palette generation | Manually compute tonal palette from `#00c9ec` | Vuetify `colors: { primary: '#00c9ec' }` | Vuetify auto-generates all MD3 tonal roles (on-primary, primary-container, etc.) |
| Warning alert component | Custom `<div>` with border styling | `v-alert type="warning" variant="outlined"` | `v-alert` provides `role="alert"` for accessibility, correct MD3 styling, and icon |

**Key insight:** Vuetify's component library handles the MD3 specification details (color roles, state layers, focus rings, ripple). Hand-rolling these accurately is complex and brittle.

---

## Common Pitfalls

### Pitfall 1: Vuetify 4 Default Theme Is "system", Not "light"
**What goes wrong:** App respects OS dark mode preference, showing dark UI when D-04 requires light-only.
**Why it happens:** Vuetify 4.0 changed the `defaultTheme` from `'light'` to `'system'`. If you copy Vuetify 3 scaffolding examples that omit `defaultTheme`, the default behavior changed.
**How to avoid:** Explicitly set `theme: { defaultTheme: 'light' }` in `createVuetify`.
**Warning signs:** App renders dark theme on systems with dark mode enabled.
[VERIFIED: WebSearch — Vuetify 4 release notes]

### Pitfall 2: fill-height on v-container Requires Extra Classes in Vuetify 4
**What goes wrong:** `<v-container class="fill-height">` does not vertically center content in Vuetify 4.
**Why it happens:** Vuetify 4 changed `fill-height` behavior; vertical centering no longer happens automatically.
**How to avoid:** Use `class="fill-height d-flex align-center flex-wrap"` on `v-container`.
**Warning signs:** Card appears at the top of the page, not centered.
[VERIFIED: Context7 — Vuetify upgrade guide source]

### Pitfall 3: AudioContext Autoplay Policy (Chrome)
**What goes wrong:** `AudioContext` created at module load time (or before user interaction) starts in `suspended` state and `getByteFrequencyData()` returns all zeros.
**Why it happens:** Chrome's autoplay policy blocks audio processing before a user gesture.
**How to avoid:** Create `AudioContext` inside the click handler; or call `audioCtx.resume()` inside the handler if created earlier.
**Warning signs:** Level bars never move even when speaking; all bar heights are 0.
[ASSUMED — Chrome autoplay policy, widely documented browser behavior]

### Pitfall 4: getUserMedia Fails Outside HTTPS / localhost
**What goes wrong:** `navigator.mediaDevices.getUserMedia` throws `TypeError` or is `undefined` on insecure HTTP origins.
**Why it happens:** Browser security model: MediaDevices API requires a secure context (`https://` or `http://localhost`).
**How to avoid:** Vite dev server runs on `localhost` — safe during development. Deployment to production must use HTTPS.
**Warning signs:** `navigator.mediaDevices` is `undefined`; `TypeError: Cannot read properties of undefined`.
[ASSUMED — browser secure context requirement, widely documented]

### Pitfall 5: MediaRecorder Not Stopped Cleanly — Mic Indicator Stays On
**What goes wrong:** Stopping recording leaves the browser's mic indicator (red dot in tab) active.
**Why it happens:** `mediaRecorder.stop()` does not automatically release the `MediaStream`. Each track must be stopped individually.
**How to avoid:**
```typescript
mediaRecorder.stop()
mediaStream.getTracks().forEach(track => track.stop())
audioContext.close()
```
**Warning signs:** Browser mic indicator remains active after clicking Stop.
[ASSUMED — MediaRecorder API behavior, well-known pattern]

### Pitfall 6: TypeScript Strict Mode — navigator.mediaDevices Possibly Undefined
**What goes wrong:** TypeScript strict mode flags `navigator.mediaDevices` as potentially `undefined` in some type definitions.
**Why it happens:** `lib.dom.d.ts` types `mediaDevices` as `MediaDevices` (not optional) in modern TS, but runtime behavior on non-secure origins can make it undefined.
**How to avoid:** Add a runtime guard:
```typescript
if (!navigator.mediaDevices?.getUserMedia) {
  micDenied.value = true
  return
}
```
**Warning signs:** TypeScript error `Object is possibly undefined` or runtime crash in non-HTTPS context.
[ASSUMED — TypeScript strict mode behavior]

### Pitfall 7: vite-plugin-vuetify Requires vuetify Version Pinning
**What goes wrong:** `vite-plugin-vuetify` peer dependency requires `vuetify >= 3`, but version mismatches can cause silent style failures or component registration errors.
**Why it happens:** `vite-plugin-vuetify` 2.1.3 supports both Vuetify 3 and 4, but must be installed alongside the correct major version.
**How to avoid:** Install `vuetify@4.0.7` and `vite-plugin-vuetify@2.1.3` together; verify peer dependency satisfaction after install.
[VERIFIED: npm registry — vite-plugin-vuetify peer deps: vuetify >= 3]

---

## Code Examples

Verified patterns from official sources:

### Vuetify 4 MDI Icon Configuration
```typescript
// Source: https://github.com/vuetifyjs/vuetify/blob/master/packages/docs/src/pages/en/features/icon-fonts.md
import { aliases, mdi } from 'vuetify/iconsets/mdi'

createVuetify({
  icons: {
    defaultSet: 'mdi',
    aliases,
    sets: { mdi },
  },
})
```

### v-btn Toggle Pattern for Record Button
```html
<!-- Source: https://context7.com/vuetifyjs/vuetify/llms.txt -->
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

### v-alert for Permission Denial (AUDIO-02)
```html
<!-- Source: https://github.com/vuetifyjs/vuetify/blob/master/packages/docs/src/pages/en/components/alerts.md -->
<!-- Use v-if, NOT v-show — avoids phantom layout space (UI-SPEC requirement) -->
<v-alert
  v-if="micDenied"
  type="warning"
  variant="outlined"
  prominent
  class="mt-4"
>
  <strong>Microphone access denied.</strong>
  Please allow mic access in your browser settings to use this app.
</v-alert>
```

### AnalyserNode Interface (Web Audio API)
```typescript
// Source: https://webaudio.github.io/web-audio-api/index (W3C specification)
const analyser = audioCtx.createAnalyser()
analyser.fftSize = 256              // Must be power of 2; frequencyBinCount = 128
analyser.smoothingTimeConstant = 0.8

const data = new Uint8Array(analyser.frequencyBinCount)  // 128 bins
analyser.getByteFrequencyData(data)  // Values 0–255 per bin
```

### Root package.json Monorepo Script (D-08)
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

### LevelBars CSS (scaleY animation)
```css
/* Source: CSS specification — transform: scaleY() (no library needed) */
.level-bar {
  width: 12px;
  min-height: 4px;
  max-height: 64px;
  background-color: var(--v-theme-primary);       /* #00c9ec when active */
  transform-origin: bottom;
  transition: transform 100ms ease-out;           /* UI-SPEC: 100ms ease-out */
}
.level-bar--idle {
  background-color: var(--v-theme-surface-variant);
}
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Vuetify 3 `defaultTheme: 'light'` as default | Vuetify 4 `defaultTheme: 'system'` | Vuetify 4.0.0 (2026) | Must set explicitly for D-04 compliance |
| `v-container fill-height` auto-centers | Requires `d-flex align-center flex-wrap` | Vuetify 4.0.0 (2026) | Layout code change needed |
| Vuetify 3 elevation scale 0–24 | Vuetify 4 simplified to 0–5 | Vuetify 4.0.0 (2026) | UI-SPEC `elevation="4"` maps to scale level 4 — valid in both |
| Vite 5/6 as standard for Vue 3 | Vite 8.0.12 (latest stable) | 2026-05-11 | Requires Node >= 20.19 or >= 22.12 |

**Deprecated/outdated:**
- Vuetify 3 `v3-stable` tag: Last stable is `3.12.6`; use `4.0.7` (latest) for new projects.
- `ts-node-dev`: Superseded by `tsx` for running TypeScript directly in Node.js; tsx has better ESM support.

---

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | AudioContext created before user gesture starts in `suspended` state in Chrome | Pitfall 3, Pattern 4 | Level bars work without the gesture guard — low risk, defensive guard doesn't hurt |
| A2 | `getUserMedia` is undefined/throws on insecure HTTP non-localhost origins | Pitfall 4 | Dev server (localhost) is always safe; only affects production deployment |
| A3 | Stopping `MediaRecorder` does not release stream tracks automatically | Pitfall 5, Pattern 4 | If wrong, mic indicator would clear without explicit track stop — behavior still correct |
| A4 | TypeScript strict mode may flag `navigator.mediaDevices` as potentially undefined | Pitfall 6 | Depends on TS version's `lib.dom.d.ts` — a runtime guard is always correct practice |

---

## Open Questions (RESOLVED)

1. **Vuetify 4 elevation scale change (0–5 vs 0–24)**
   - What we know: UI-SPEC specifies `elevation="4"` on `v-card`. Vuetify 4 simplified to 6 levels (0–5).
   - What's unclear: Does `elevation="4"` in Vuetify 4 use the simplified scale and render correctly, or is it clamped?
   - Recommendation: Test visually during Wave 0 verification; adjust to `elevation="3"` or `elevation="5"` if visual result is wrong. Both are valid MD3 elevations.
   - **RESOLVED:** Proceed with `elevation="4"` as specified in UI-SPEC. Plan 01-04 (human verify, Step 2) confirms card elevation visually. Fallback to `elevation="3"` if rendering looks wrong.

2. **Pinia vs local component state for Phase 1**
   - What we know: CONTEXT.md marks this as Claude's discretion. Phase 1 has a single view with 3 reactive properties (`isRecording`, `micDenied`, `analyserNode`).
   - What's unclear: Whether the executor prefers future-proofing with Pinia now or cleaner local state.
   - Recommendation: Use local `<script setup>` state in `HomeView.vue`. Phase 2 can introduce Pinia when cross-component state is needed.
   - **RESOLVED:** Local `<script setup>` reactive state used per CONTEXT.md Discretion and this recommendation. No Pinia in Phase 1.

---

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | Vite dev server, server stub | ✓ | v25.9.0 | — |
| npm | Package installation | ✓ | 11.12.1 | — |
| git | Version control | ✓ | 2.50.7 | — |
| Browser with Web Audio API | AUDIO-03 (AnalyserNode) | ✓ (all modern browsers) | — | — |
| HTTPS / localhost | getUserMedia security requirement | ✓ (Vite localhost) | — | Production must use HTTPS |

**Missing dependencies with no fallback:** None.

**Missing dependencies with fallback:** None for Phase 1 scope.

---

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | Vitest 4.1.6 |
| Config file | `client/vitest.config.ts` — Wave 0 creates this |
| Quick run command | `cd client && npx vitest run` |
| Full suite command | `cd client && npx vitest run --coverage` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| AUDIO-01 | Button click toggles `isRecording` state | unit | `cd client && npx vitest run src/views/HomeView.test.ts` | ❌ Wave 0 |
| AUDIO-02 | `getUserMedia` rejection sets `micDenied = true` | unit (mocked) | `cd client && npx vitest run src/views/HomeView.test.ts` | ❌ Wave 0 |
| AUDIO-03 | `LevelBars` renders 8 bar elements, applies scaleY | unit | `cd client && npx vitest run src/components/LevelBars.test.ts` | ❌ Wave 0 |
| AUDIO-02 | `v-alert` renders when `micDenied = true` | component | `cd client && npx vitest run src/views/HomeView.test.ts` | ❌ Wave 0 |

**Note on browser API mocking:** `AudioContext` and `MediaRecorder` are not implemented in jsdom. Tests for AUDIO-01 and AUDIO-02 must mock `navigator.mediaDevices.getUserMedia` with `vi.fn()`. Tests for AUDIO-03 must mock `AnalyserNode`. The `LevelBars` test can verify rendering with a null analyser prop (idle state) without needing a real `AudioContext`.

### Sampling Rate
- **Per task commit:** `cd client && npx vitest run`
- **Per wave merge:** `cd client && npx vitest run --coverage`
- **Phase gate:** Full suite green before `/gsd-verify-work`

### Wave 0 Gaps

- [ ] `client/vitest.config.ts` — configure jsdom environment, globals: true
- [ ] `client/src/views/HomeView.test.ts` — covers AUDIO-01, AUDIO-02 (mocked getUserMedia)
- [ ] `client/src/components/LevelBars.test.ts` — covers AUDIO-03 (idle state rendering)
- [ ] Framework install: `cd client && npm install --save-dev vitest @vue/test-utils jsdom`

---

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | No | No auth in Phase 1 |
| V3 Session Management | No | No session in Phase 1 |
| V4 Access Control | No | No authorization in Phase 1 |
| V5 Input Validation | Partial | Audio MIME type not validated in Phase 1 (no server calls) |
| V6 Cryptography | No | No cryptography in Phase 1 |
| V12 Files and Resources | Partial | MediaRecorder blobs stay in memory; not persisted in Phase 1 |

### Known Threat Patterns for This Stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| getUserMedia permission bypass | Elevation of Privilege | Browser enforces permission model; no application code needed |
| AudioContext data leakage | Information Disclosure | Audio stays in browser memory in Phase 1; no server transmission |
| Insecure context (HTTP) | Tampering | Vite localhost is secure; production deployment must use HTTPS |

**Phase 1 security assessment:** Very low risk. No server calls, no data persistence, no authentication. The primary security controls are browser-enforced (permission model for getUserMedia, secure context requirement). No ASVS controls need explicit implementation in Phase 1 code.

---

## Project Constraints (from CLAUDE.md)

| Directive | Category | Impact on Phase 1 |
|-----------|----------|-------------------|
| Vue 3 `<script setup>` + Composition API throughout | Coding convention | All `.vue` files use `<script setup lang="ts">` |
| Vuetify 3/4 tree-shakeable imports | Architecture | Use `vite-plugin-vuetify`; do not import `* as components` |
| Theme config lives in `client/src/plugins/vuetify.ts` | File structure | Vuetify plugin file location is prescribed |
| TypeScript strict mode everywhere | Quality | `tsconfig.json` must have `"strict": true` for both client and server |
| No OpenAI API calls / no cloud calls | Constraint | Not applicable to Phase 1 (no network calls at all) |
| `MediaRecorder` API → sends audio chunks/blobs to server | Architecture | Phase 1 records only; server transmission is Phase 2+ |
| GSD workflow enforcement | Process | All changes go through GSD execute workflow |

---

## Sources

### Primary (HIGH confidence)
- Context7 `/vuetifyjs/vuetify` — `createVuetify` theme config, `v-btn` props, `v-alert` props, icon setup, tree-shaking, fill-height upgrade note, installation
- Context7 `/websites/webaudio_github_io_web-audio-api` — `AnalyserNode` interface, `getByteFrequencyData`, `fftSize`, `smoothingTimeConstant`
- Context7 `/vitest-dev/vitest` — jsdom configuration, Vue component testing setup
- npm registry (verified 2026-05-13) — all package versions via `npm view`

### Secondary (MEDIUM confidence)
- WebSearch "Vuetify 4.0 release notes" — confirmed `defaultTheme: 'system'` change, elevation 0–5 simplification, fill-height behavior change [multiple sources]
- Context7 `/vitejs/vite` — Vue TypeScript template scaffold structure, `vite.config.ts` patterns
- Context7 `/microsoft/typescript` — `strict` and `lib: ["dom"]` configuration

### Tertiary (LOW confidence)
- AudioContext autoplay policy behavior [ASSUMED] — browser behavior documented widely but not verified via official source in this session
- MediaRecorder track stopping behavior [ASSUMED] — common pattern, widely documented but not verified via spec in this session

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all versions confirmed via npm registry 2026-05-13
- Architecture: HIGH — patterns from official Vuetify and Web Audio API docs
- Pitfalls: MEDIUM — Vuetify 4 pitfalls verified; browser API pitfalls assumed from training knowledge
- Test framework: HIGH — Vitest + @vue/test-utils is the verified standard for Vite+Vue projects

**Research date:** 2026-05-13
**Valid until:** 2026-06-13 (30 days — Vuetify 4 is stable; browser APIs are stable)
