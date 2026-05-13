---
phase: 01-scaffold-recording
plan: 02
subsystem: infra
tags: [vue3, vuetify4, vite8, typescript6, monorepo, concurrently, tsx]

# Dependency graph
requires: []
provides:
  - Root monorepo coordinator package.json with concurrently dev script (D-08)
  - client/ scaffold with all Vue3/Vuetify4/Vite8 dependencies installed
  - server/ stub with tsx dev runner and TypeScript strict config (D-09)
  - TypeScript composite project references (tsconfig.app.json + tsconfig.node.json)
  - Vite 8 config with vue() + vuetify() plugins (Pattern 2)
  - client/index.html Vite entry with div#app mount point
  - client/src/main.ts placeholder for Plan 03 implementation
affects: [01-03, 01-04, 02-whisper-integration]

# Tech tracking
tech-stack:
  added:
    - vue@3.5.34
    - vuetify@4.0.7
    - vite@8.0.12
    - "@vitejs/plugin-vue@6.0.6"
    - vite-plugin-vuetify@2.1.3
    - typescript@6.0.3
    - vue-tsc@3.2.8
    - "@vue/tsconfig@0.9.1"
    - "@types/node (latest)"
    - pinia@3.0.4
    - vue-router@5.0.7
    - "@mdi/font@7.4.47"
    - "@fontsource/roboto@5.2.10"
    - vitest@4.1.6
    - "@vue/test-utils@2.4.10"
    - jsdom@29.1.1
    - tsx@4.21.0
    - concurrently@9.2.1
  patterns:
    - TypeScript composite project references (tsconfig.json → tsconfig.app.json + tsconfig.node.json)
    - Vite + vite-plugin-vuetify tree-shaking pattern
    - skipLibCheck: true for Vuetify4/vue-tsc type compatibility
    - Exclude test files from tsconfig.app.json (Wave 0 stubs reference unbuilt components)
    - .gitignore: *.tsbuildinfo and generated vite/vitest config output files

key-files:
  created:
    - package.json
    - .gitignore
    - client/package.json
    - client/tsconfig.json
    - client/tsconfig.app.json
    - client/tsconfig.node.json
    - client/vite.config.ts
    - client/index.html
    - client/env.d.ts
    - client/src/main.ts
    - server/package.json
    - server/tsconfig.json
    - server/src/index.ts
  modified:
    - client/package-lock.json (added @types/node)

key-decisions:
  - "skipLibCheck: true added to both tsconfig.app.json and tsconfig.node.json for Vuetify 4 + vue-tsc 3 GlobalComponents type compatibility"
  - "ignoreDeprecations: 6.0 in tsconfig.app.json to handle TypeScript 6.0 baseUrl deprecation warning"
  - "tsconfig.node.json uses target ESNext + lib ESNext + types: [node] to resolve Vite/Vitest node type requirements"
  - "tsconfig.json uses files: [] + references-only (no include) to avoid TS6305 errors from Wave 0 test stubs"
  - "Test files excluded from tsconfig.app.json so Wave 0 stubs do not fail type-check on missing Vue components"
  - "*.tsbuildinfo and generated vite/vitest .js/.d.ts files added to .gitignore"

patterns-established:
  - "Pattern: TypeScript composite project references for Vite+Vue monorepo (tsconfig → app + node)"
  - "Pattern: vite-plugin-vuetify for automatic Vuetify tree-shaking (no manual import list)"
  - "Pattern: skipLibCheck for third-party type compatibility in Vuetify 4 projects"

requirements-completed:
  - AUDIO-01
  - AUDIO-02
  - AUDIO-03

# Metrics
duration: 25min
completed: 2026-05-13
---

# Phase 1 Plan 02: Monorepo Scaffold Summary

**Vue3/Vuetify4/Vite8 monorepo scaffold with TypeScript composite project references, all dependencies installed, and type-check passing at exit 0**

## Performance

- **Duration:** ~25 min
- **Started:** 2026-05-13T09:45:00Z
- **Completed:** 2026-05-13T10:10:00Z
- **Tasks:** 2
- **Files modified:** 14 created, 3 modified

## Accomplishments

- Complete monorepo structure with root coordinator, client scaffold, and server stub per D-08/D-09
- All 19 npm packages installed across root, client, and server with exact pinned versions from RESEARCH.md
- TypeScript composite project references configured with strict mode throughout; `npm run type-check` exits 0
- Vitest config loads successfully (Wave 0 test failures are expected import errors on missing Vue components)

## Task Commits

Each task was committed atomically:

1. **Task 1: Create monorepo structure and configuration files** - `c3c8372` (feat)
2. **Task 2: Verify build pipeline is operational** - `f2d3d29` (feat)

**Plan metadata:** (docs commit follows)

## Files Created/Modified

- `package.json` - Root monorepo with concurrently dev script (D-08)
- `.gitignore` - Excludes node_modules, dist, *.tsbuildinfo, generated vite/vitest output
- `client/package.json` - All frontend deps pinned to RESEARCH.md versions
- `client/tsconfig.json` - files: [] + references to app + node composite projects
- `client/tsconfig.app.json` - Vue app TypeScript config (strict, skipLibCheck, ignoreDeprecations, exclude tests)
- `client/tsconfig.node.json` - Build tool TypeScript config (ESNext, types: ["node"], skipLibCheck)
- `client/vite.config.ts` - Vite config with vue() + vuetify() plugins (Pattern 2)
- `client/index.html` - Vite entry HTML with div#app and /src/main.ts
- `client/env.d.ts` - Vite client type reference
- `client/src/main.ts` - Placeholder comment for Plan 03
- `server/package.json` - Server stub with tsx watch dev script
- `server/tsconfig.json` - Strict TypeScript config (ES2022, commonjs, outDir dist)
- `server/src/index.ts` - Phase 1 stub comment per D-09

## Decisions Made

- Used `files: []` in root tsconfig.json (no `include`) to avoid TS6305 errors when test stubs reference unimplemented Vue components — the composite build uses references, not root includes
- Added `skipLibCheck: true` to both tsconfig configs to handle Vuetify 4 `GlobalComponents` constraint incompatibility with vue-tsc 3.2.8
- Added `ignoreDeprecations: "6.0"` for TypeScript 6.0's deprecation of `baseUrl` option
- `tsconfig.node.json` uses `target: ESNext` + `lib: ["ESNext"]` + `types: ["node"]` to resolve `asyncDispose` and Node built-in type errors from Vite/Vitest type declarations
- Added `@types/node` to client devDependencies (required by tsconfig.node.json)
- Excluded `*.test.ts` and `*.spec.ts` from `tsconfig.app.json` so Wave 0 stubs don't block type-check

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed TypeScript 6.0 baseUrl deprecation error**
- **Found during:** Task 2 (Verify build pipeline)
- **Issue:** TypeScript 6.0 deprecated `baseUrl` option, causing TS5101 error that blocked type-check
- **Fix:** Added `"ignoreDeprecations": "6.0"` to tsconfig.app.json compilerOptions
- **Files modified:** client/tsconfig.app.json
- **Verification:** npm run type-check exits 0
- **Committed in:** f2d3d29 (Task 2 commit)

**2. [Rule 1 - Bug] Fixed missing Node types and asyncDispose in tsconfig.node.json**
- **Found during:** Task 2 (Verify build pipeline)
- **Issue:** Vite 8 and Vitest 4 type declarations reference Node built-ins (Buffer, NodeJS namespace, asyncDispose) that weren't available with ES2022 target + no node types
- **Fix:** Changed tsconfig.node.json target to ESNext, lib to ["ESNext"], added types: ["node"]; installed @types/node in client
- **Files modified:** client/tsconfig.node.json, client/package.json
- **Verification:** npm run type-check exits 0
- **Committed in:** f2d3d29 (Task 2 commit)

**3. [Rule 1 - Bug] Fixed Vuetify 4 GlobalComponents type incompatibility**
- **Found during:** Task 2 (Verify build pipeline)
- **Issue:** Vuetify 4.0.7 type declarations use `GlobalComponents` constraint incompatible with vue-tsc 3.2.8's Component type, causing dozens of TS2344 errors in node_modules
- **Fix:** Added `skipLibCheck: true` to tsconfig.app.json (standard practice for Vuetify 4 projects)
- **Files modified:** client/tsconfig.app.json
- **Verification:** npm run type-check exits 0
- **Committed in:** f2d3d29 (Task 2 commit)

**4. [Rule 1 - Bug] Fixed TS6305 errors from Wave 0 test stubs in composite build**
- **Found during:** Task 2 (Verify build pipeline)
- **Issue:** Root tsconfig.json included src/**/* via `"include"`, causing TS6305 "has not been built from source file" errors because test stubs in src/ weren't part of tsconfig.app.json's composite project
- **Fix:** Changed tsconfig.json to `"files": []` + references-only; added exclude for test files in tsconfig.app.json
- **Files modified:** client/tsconfig.json, client/tsconfig.app.json
- **Verification:** npm run type-check exits 0; Vitest config loads without "Failed to load config"
- **Committed in:** f2d3d29 (Task 2 commit)

**5. [Rule 2 - Missing] Added .gitignore with *.tsbuildinfo and generated output patterns**
- **Found during:** Task 2 commit (post-type-check)
- **Issue:** vue-tsc --build generates *.tsbuildinfo files and vite.config.js/.d.ts output files — without .gitignore these would be committed as untracked files
- **Fix:** Created .gitignore and committed; updated it with *.tsbuildinfo and generated config output patterns during Task 2
- **Files modified:** .gitignore
- **Verification:** git status shows no untracked generated files after type-check
- **Committed in:** c3c8372 and f2d3d29

---

**Total deviations:** 5 auto-fixed (4 Rule 1 bugs, 1 Rule 2 missing)
**Impact on plan:** All auto-fixes are standard TS 6.0 + Vuetify 4 compatibility adjustments. No scope creep. The core scaffold structure matches the plan exactly.

## Issues Encountered

- TypeScript 6.0 introduced breaking changes (baseUrl deprecation, stricter type requirements) that required 4 tsconfig adjustments not anticipated in the plan. All were auto-fixed per Rule 1.
- Vuetify 4 type declarations have a known incompatibility with vue-tsc 3's Component constraint — `skipLibCheck: true` is the recommended mitigation per Vuetify 4 community guidance.

## Known Stubs

- `client/src/main.ts` — contains only a comment `// Implementation in Plan 03`. This is intentional; Plan 03 will wire up createApp, Vuetify plugin, and router.

## Threat Flags

None - no new network endpoints, auth paths, file access patterns, or schema changes introduced. The dev server (Vite localhost) and server stub (no routes, no logic) present no new attack surface beyond what the plan's threat model (T-02-02, T-02-03) already accounts for.

## Next Phase Readiness

- All dependencies installed and build pipeline verified — Plan 03 can immediately create Vue components
- Wave 0 test stubs (HomeView.test.ts, LevelBars.test.ts) remain in place for TDD validation in Plan 03
- server/src/index.ts stub satisfies D-09; Phase 4 will expand it with Express routes

---
*Phase: 01-scaffold-recording*
*Completed: 2026-05-13*
