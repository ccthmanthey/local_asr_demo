/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_ASR_BACKEND?: 'browser' | 'server'
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

// Allow side-effect CSS imports from font packages without explicit type declarations.
declare module '@fontsource/roboto' {
  const _: unknown
  export default _
}
declare module '@fontsource/roboto/*' {
  const _: unknown
  export default _
}
