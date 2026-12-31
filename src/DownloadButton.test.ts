// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import DownloadButton from './DownloadButton.vue'

const state = { total: 3, ready: 2, length: 3, masked: 1, busy: false, importing: false, detecting: false }
it('只計入勾選且實際有遮罩的項目', async () => {
  const view = mount(DownloadButton, { props: state })
  expect(view.text()).toBe('打包下載 2 張（1 張含遮罩）')
  await view.setProps({ ready: 1, masked: 0 })
  expect(view.text()).toBe('下載 1 張')
})
it('區分取消勾選、讀取失敗與正在偵測', async () => {
  const view = mount(DownloadButton, { props: { ...state, ready: 0 } })
  expect(view.text()).toBe('未勾選任何照片')
  await view.setProps({ total: 0 })
  expect(view.text()).toBe('沒有可輸出的照片')
  await view.setProps({ ...state, detecting: true })
  expect(view.text()).toBe('偵測中…')
  expect(view.get('button').element.disabled).toBe(true)
})
