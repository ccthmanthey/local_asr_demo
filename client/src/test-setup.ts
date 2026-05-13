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

  // VTextarea's 'readonly' prop is not automatically forwarded to the DOM textarea
  // element by Vuetify. We stub VTextarea to render a native textarea that inherits
  // the readonly attribute so tests can verify it via wrapper.find('[readonly]') or
  // wrapper.html().includes('readonly').
  VTextarea: {
    props: ['modelValue', 'readonly', 'autoGrow', 'rows', 'variant', 'label'],
    template: '<textarea class="v-textarea" :value="modelValue" :readonly="readonly || undefined" :aria-label="label"></textarea>',
  },

  // VProgressLinear: data-value attribute exposes the bound progress value so tests
  // can assert on the percentage without measuring DOM geometry.
  VProgressLinear: {
    props: ['modelValue', 'color', 'bgColor', 'indeterminate', 'rounded', 'height'],
    template: '<div class="v-progress-linear" :data-value="modelValue"></div>',
  },

  // VSnackbarQueue: stubbed now so HomeView mounts cleanly once the template
  // gains the snackbar queue element (Plan 03-01). Toast assertions in Plan 03-02
  // inspect the toastQueue ref directly rather than the rendered DOM.
  VSnackbarQueue: {
    props: ['modelValue'],
    emits: ['update:modelValue'],
    template: '<div class="v-snackbar-queue"></div>',
  },

  // VChip: slot-based stub so test can assert wrapper.find('.v-chip').exists()
  // and wrapper.html().toContain('Private').
  VChip: {
    props: ['color', 'variant', 'size', 'prependIcon'],
    template: '<div class="v-chip"><slot /></div>',
  },
}

