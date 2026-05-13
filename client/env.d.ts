/// <reference types="vite/client" />

// Allow side-effect CSS imports from font packages without explicit type declarations.
declare module '@fontsource/roboto' {
  const _: unknown
  export default _
}
declare module '@fontsource/roboto/*' {
  const _: unknown
  export default _
}
