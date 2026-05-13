# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Local ASR (Automatic Speech Recognition) proof-of-concept. A Vue 3 single-page application backed by a Node.js/TypeScript API server that runs speech-to-text locally (no cloud calls). The frontend uses Vuetify 3 (Material Design 3).

## Expected Structure

```
local_asr_poc/
├── client/          # Vue 3 + Vuetify 3 + TypeScript SPA
└── server/          # Node.js + TypeScript API
```

## Commands

### Client (Vue SPA)

```bash
cd client
npm install
npm run dev          # dev server with hot reload
npm run build        # production build to dist/
npm run type-check   # tsc --noEmit
npm run lint         # eslint
```

### Server (Node.js API)

```bash
cd server
npm install
npm run dev          # ts-node-dev or tsx watch
npm run build        # tsc → dist/
npm run start        # node dist/index.js
```

### Run both together (from root)

```bash
npm run dev          # if a root package.json with concurrently is set up
```

## Architecture

### Client (`client/`)

- **Framework**: Vue 3 with `<script setup>` and Composition API throughout
- **UI**: Vuetify 3 — import only what's used (tree-shakeable). Theme config lives in `client/src/plugins/vuetify.ts`.
- **State**: Pinia for global state (recording status, transcript history)
- **Router**: Vue Router (hash mode works without server config; history mode requires server fallback)
- **Audio capture**: `MediaRecorder` API → sends audio chunks or completed blobs to the server

### Server (`server/`)

- **Runtime**: Node.js with TypeScript (compiled or run with `tsx`)
- **Framework**: Express or Fastify
- **ASR**: Local transcription runs in-process or via a child process. Likely candidates:
  - `nodejs-whisper` — whisper.cpp Node bindings
  - `@xenova/transformers` — Whisper via ONNX/Transformers.js (no native deps)
- **API surface**: `POST /transcribe` accepts audio (multipart or binary), returns `{ text: string }`

### Data flow

```
Browser mic → MediaRecorder → Blob → POST /transcribe → ASR engine → transcript JSON → Vue reactive state → Vuetify UI
```

## Key Decisions

- **Local-only**: no OpenAI API calls; model files are bundled or downloaded on first run.
- **TypeScript everywhere**: both client and server share `tsconfig` conventions; use strict mode.
- **Vuetify 3 theming**: use `v-theme-provider` and MD3 color tokens rather than overriding CSS directly.

<!-- GSD:project-start source:PROJECT.md -->
## Project

**Local ASR Demo**

A Vue 3 single-page application (Vuetify 3 / Material Design 3) that demonstrates in-browser automatic speech recognition using the Whisper model — no cloud API calls, no data leaves the user's device. Built as a demonstrator to help a customer evaluate whether voice dictation belongs in their business application.

**Core Value:** Prove to the customer that production-quality voice-to-text input — in German and English — can run privately, directly in the browser, with no external dependencies.

### Constraints

- **In-browser inference**: Must use WebAssembly-compatible runtime; native Python/C++ binaries are out of scope for v1
- **TypeScript everywhere**: Strict mode for both client and any future server code
- **Vuetify 3 MD3**: Use MD3 color tokens and theming; no custom CSS overrides
- **No cloud calls**: Zero network requests to ASR APIs during transcription
<!-- GSD:project-end -->

<!-- GSD:stack-start source:STACK.md -->
## Technology Stack

Technology stack not yet documented. Will populate after codebase mapping or first phase.
<!-- GSD:stack-end -->

<!-- GSD:conventions-start source:CONVENTIONS.md -->
## Conventions

Conventions not yet established. Will populate as patterns emerge during development.
<!-- GSD:conventions-end -->

<!-- GSD:architecture-start source:ARCHITECTURE.md -->
## Architecture

Architecture not yet mapped. Follow existing patterns found in the codebase.
<!-- GSD:architecture-end -->

<!-- GSD:skills-start source:skills/ -->
## Project Skills

No project skills found. Add skills to any of: `.claude/skills/`, `.agents/skills/`, `.cursor/skills/`, `.github/skills/`, or `.codex/skills/` with a `SKILL.md` index file.
<!-- GSD:skills-end -->

<!-- GSD:workflow-start source:GSD defaults -->
## GSD Workflow Enforcement

Before using Edit, Write, or other file-changing tools, start work through a GSD command so planning artifacts and execution context stay in sync.

Use these entry points:
- `/gsd-quick` for small fixes, doc updates, and ad-hoc tasks
- `/gsd-debug` for investigation and bug fixing
- `/gsd-execute-phase` for planned phase work

Do not make direct repo edits outside a GSD workflow unless the user explicitly asks to bypass it.
<!-- GSD:workflow-end -->

<!-- GSD:profile-start -->
## Developer Profile

> Profile not yet configured. Run `/gsd-profile-user` to generate your developer profile.
> This section is managed by `generate-claude-profile` -- do not edit manually.
<!-- GSD:profile-end -->
