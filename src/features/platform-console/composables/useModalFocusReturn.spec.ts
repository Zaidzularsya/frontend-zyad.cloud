/* eslint-disable vue/one-component-per-file -- komponen tiruan untuk uji composable */
import { afterEach, describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'

import { useModalFocusReturn } from './useModalFocusReturn'

// Modal tiruan: role="dialog" supaya pembuka modal berikutnya terdeteksi berada di dalam dialog.
const Fake = defineComponent({
  props: { open: Boolean },
  setup(props, { slots, expose }) {
    const { skipNextRefocus } = useModalFocusReturn(() => props.open)
    expose({ skip: skipNextRefocus })
    return () => (props.open ? h('div', { role: 'dialog' }, slots.default?.()) : null)
  },
})

let cleanup: Array<() => void> = []
afterEach(() => {
  cleanup.forEach((f) => f())
  cleanup = []
})

describe('useModalFocusReturn', () => {
  it('modal handoff: focus returns to the original opener, not body', async () => {
    const opener = document.createElement('button')
    document.body.appendChild(opener)
    cleanup.push(() => opener.remove())
    opener.focus()

    const first = ref(true)
    const second = ref(false)
    const r1 = ref<InstanceType<typeof Fake> | null>(null)
    const Host = defineComponent({
      setup() {
        return () => [
          h(Fake, { open: first.value, ref: r1 }, () => h('button', { id: 'in-first' }, 'x')),
          h(Fake, { open: second.value }, () => h('button', { id: 'in-second' }, 'y')),
        ]
      },
    })
    const w = mount(Host, { attachTo: document.body })
    cleanup.push(() => w.unmount())
    await flushPromises()

    // Fokus pindah ke dalam modal pertama, lalu modal kedua dibuka dari sana.
    document.getElementById('in-first')!.focus()
    ;(r1.value as unknown as { skip: () => void }).skip()
    first.value = false
    second.value = true
    await flushPromises()
    // Modal pertama sudah dicopot dari DOM; modal kedua kini punya fokus di dalam dialog.
    document.getElementById('in-second')!.focus()
    second.value = false
    await flushPromises()

    expect(document.activeElement).toBe(opener)
  })
})
