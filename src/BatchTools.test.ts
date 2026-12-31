// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import BatchTools from './BatchTools.vue'

it('混合選取時按一次全選，全部套框時按一次全關', async () => {
  const view = mount(BatchTools, { props: {
    total: 3, counts: { pickOn: 1, frameOn: 3, censorOn: 0, fitOn: 0 },
  } })
  expect(view.get('#bulk-pick').attributes('aria-checked')).toBe('mixed')
  expect(view.get('#pick-count').text()).toBe('1 / 3 張')
  await view.get('#bulk-pick').trigger('click')
  await view.get('#bulk-frame').trigger('click')
  expect(view.emitted('apply')).toEqual([['pickOn', true], ['frameOn', false]])
})

it('批次範圍包含未勾選的照片，點計數也能套用', async () => {
  const view = mount(BatchTools, { props: {
    total: 4, counts: { pickOn: 0, frameOn: 2, censorOn: 0, fitOn: 0 },
  } })
  expect(view.get('#bulk-title').text()).toContain('共 4 張可處理（含未勾選）')
  await view.get('#frame-count').trigger('click')
  expect(view.emitted('apply')).toEqual([['frameOn', true]])
  await view.setProps({ total: 0, counts: { pickOn: 0, frameOn: 0, censorOn: 0, fitOn: 0 } })
  expect(view.findAll('button:disabled')).toHaveLength(4)
})
