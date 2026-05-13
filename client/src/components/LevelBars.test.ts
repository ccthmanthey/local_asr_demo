import { mount } from '@vue/test-utils'
import { describe, it, expect } from 'vitest'
import LevelBars from './LevelBars.vue'

describe('AUDIO-03: LevelBars', () => {
  it('renders 8 bar elements', () => {
    const wrapper = mount(LevelBars, { props: { analyser: null, active: false } })
    expect(wrapper.findAll('.level-bar')).toHaveLength(8)
  })

  it('applies level-bar--idle class to all bars when active is false', () => {
    const wrapper = mount(LevelBars, { props: { analyser: null, active: false } })
    expect(wrapper.findAll('.level-bar--idle')).toHaveLength(8)
  })

  it('does not apply level-bar--idle class when active is true', () => {
    const wrapper = mount(LevelBars, { props: { analyser: null, active: true } })
    expect(wrapper.findAll('.level-bar--idle')).toHaveLength(0)
  })

  it('container has correct aria-label', () => {
    const wrapper = mount(LevelBars, { props: { analyser: null, active: false } })
    expect(wrapper.find('[aria-label="Microphone audio level indicator"]').exists()).toBe(true)
  })
})
