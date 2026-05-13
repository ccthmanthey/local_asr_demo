# ASR Backend Architecture

This app uses an `AsrBackend` interface to decouple speech recognition from the UI. The default implementation runs Whisper in-browser via a Web Worker. Swapping to a local server requires a new class and a one-line change in `create-backend.ts`.

---

## Interface Contract

Defined in `client/src/asr/types.ts`:

```typescript
export interface BackendInfo {
  type: 'browser' | 'server'
  device?: 'webgpu' | 'wasm'
}

export interface AsrBackend {
  /** Initialize the backend. Calls onProgress with 0–100 as the model loads. */
  init(onProgress: (percent: number) => void): Promise<void>

  /** Transcribe audio from a Blob. Each backend handles format conversion internally. */
  transcribe(audio: Blob): Promise<string>

  /** Release resources (terminate worker, close connections). */
  dispose(): void

  /** Returns true if the backend is initialized and ready to transcribe. */
  isReady(): boolean

  /** Backend metadata for UI display. */
  readonly info: BackendInfo
}
```

---

## Current Implementation: BrowserAsrBackend

`client/src/asr/browser-backend.ts` wraps a Web Worker running `@huggingface/transformers` (Whisper ONNX).

- `init(onProgress)` — Creates the worker, posts `{ type: 'load' }`, waits for `{ status: 'ready', device }`. Download progress is forwarded via `onProgress`. WebGPU is used when available with WASM fallback.
- `transcribe(blob)` — Converts the Blob to a 16 kHz Float32Array internally, then posts to the worker and awaits `{ status: 'complete', text }`.
- `dispose()` — Terminates the Web Worker.
- `isReady()` — Returns `true` after `init()` resolves.

---

## Swap Procedure

**Step 1** — Create `client/src/asr/server-backend.ts` implementing `AsrBackend`.

**Step 2** — `init()` should perform a health check: `GET /api/asr/health`.

**Step 3** — `transcribe(blob)` should POST the Blob: `POST /api/asr/transcribe` → `{ text: string }`.

**Step 4** — `dispose()` can be a no-op for stateless HTTP backends.

**Step 5** — In `client/src/asr/create-backend.ts`, replace the `'server'` throw with `return new ServerAsrBackend()` and add the import.

**Step 6** — Set `VITE_ASR_BACKEND=server` in `client/.env` and rebuild (`npm run build`).

---

## Server Backend Example

This is an **illustrative skeleton only** — not a working implementation (per D-08).

```typescript
// client/src/asr/server-backend.ts

import type { AsrBackend, BackendInfo } from './types'

const SERVER_URL = import.meta.env.VITE_ASR_SERVER_URL ?? 'http://localhost:3000'

export class ServerAsrBackend implements AsrBackend {
  private ready = false

  get info(): BackendInfo { return { type: 'server' } }

  async init(_onProgress: (percent: number) => void): Promise<void> {
    // Health check — verify server is reachable
    const res = await fetch(`${SERVER_URL}/api/asr/health`)
    if (!res.ok) throw new Error(`ASR server unavailable (${res.status})`)
    this.ready = true
    _onProgress(100)
  }

  async transcribe(audio: Blob): Promise<string> {
    if (!this.ready) throw new Error('Backend not initialized. Call init() first.')
    // POST raw Blob — server handles audio decoding
    const form = new FormData()
    form.append('audio', audio, 'recording.webm')
    const res = await fetch(`${SERVER_URL}/api/asr/transcribe`, { method: 'POST', body: form })
    if (!res.ok) throw new Error(`Transcription failed (${res.status})`)
    const data = await res.json() as { text: string }
    return data.text
  }

  isReady(): boolean { return this.ready }
  dispose(): void { this.ready = false }
}
```

The server must expose:
- `GET /api/asr/health` → `200 OK`
- `POST /api/asr/transcribe` (multipart, field `audio`) → `{ text: string }`

---

## Environment Variable

| Variable | Values | Default | Resolution |
|----------|--------|---------|------------|
| `VITE_ASR_BACKEND` | `browser`, `server` | `browser` | Build-time (Vite static replacement) |

Set in `client/.env`:

```bash
# VITE_ASR_BACKEND=browser   # default — no configuration needed
# VITE_ASR_BACKEND=server    # use local server backend
```

Switching backends requires a rebuild. Unused backend code is tree-shaken from the bundle.
