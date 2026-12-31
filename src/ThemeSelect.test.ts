// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import ThemeSelect from './ThemeSelect.vue'

it('跟隨系統、保留偏好，無儲存權限仍可切換', async () => {
  const system = Object.assign(new EventTarget(), { matches: false })
  vi.stubGlobal('matchMedia', () => system)
  const theme = () => document.documentElement.dataset.theme
  let view = mount(ThemeSelect)
  expect(theme()).toBe('light')
  system.matches = true
  system.dispatchEvent(new Event('change'))
  expect(theme()).toBe('dark')
  await view.get('select').setValue('light')
  view.unmount()
  view = mount(ThemeSelect)
  expect(theme()).toBe('light')
  await view.get('select').setValue('system')
  expect(theme()).toBe('dark')
  view.unmount()
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw Error() })
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw Error() })
  view = mount(ThemeSelect)
  await view.get('select').setValue('light')
  expect(theme()).toBe('light')
  view.unmount()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})
