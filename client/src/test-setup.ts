import { config } from '@vue/test-utils'
import { createVuetify } from 'vuetify'

const vuetify = createVuetify()

config.global.plugins = [vuetify]
config.global.stubs = {
  // VMain requires the Vuetify layout provider (VApp). When mounting HomeView
  // in isolation, no VApp wrapper is present, so we stub VMain to a plain div.
  VMain: { template: '<div class="v-main"><slot /></div>' },

  // VAlert's 'type' prop is consumed by Vue and not passed to the DOM element.
  // The HomeView tests use wrapper.find('[type="warning"]') to detect the alert,
  // which requires the type attribute on the DOM element. We stub VAlert to pass
  // the type prop through as an HTML attribute so the CSS selector works in tests.
  VAlert: {
    props: ['type', 'variant', 'prominent'],
    template: '<div class="v-alert" :type="type" role="alert"><slot /></div>',
  },
}

// Patch Reflect.construct so that vi.fn() mocks with arrow function implementations
// work correctly when called with `new`. Vitest 4 uses Reflect.construct(arrowFn, ...)
// which throws "is not a constructor" for arrow functions. This patch falls back to
// calling the arrow function directly and returning its result as the constructed object.
// This enables tests to write: window.MediaRecorder = vi.fn(() => ({ start: vi.fn() }))
// and have `new MediaRecorder(stream)` return { start: vi.fn() } as expected.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const originalReflectConstruct: (...args: any[]) => unknown = Reflect.construct.bind(Reflect)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
;(Reflect as any).construct = function(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  target: (...args: any[]) => unknown,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  args: any[],
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  newTarget?: any
): unknown {
  try {
    return originalReflectConstruct(target, args, newTarget)
  } catch (e) {
    if (e instanceof TypeError && (e.message.includes('is not a constructor'))) {
      // Arrow function factory fallback: call the factory and return its object result.
      // This handles vi.fn(() => ({...})) mocks called with `new`.
      const result = target(...args)
      if (result !== null && typeof result === 'object') return result
    }
    throw e
  }
}
