// 僅在 Playwright 攔截 ORT，不載入模型。測試推論之後的實際 UI、合成與下載。
import { strict as assert } from 'node:assert'
import { Buffer } from 'node:buffer'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { argv } from 'node:process'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { mockDetector } from './ort-fixture.mjs'

// 可傳入舊版工作樹做對照，預設使用完整建置。
const server = await preview({
  base: '/money-sorry/',
  build: { outDir: resolve(argv[2] || 'dist') },
  preview: { host: '127.0.0.1', port: 4141, strictPort: true },
})
const base = server.resolvedUrls.local[0]
let browser
const errors = []
async function scenario(file, hits) {
  const page = await browser.newPage()
  page.setDefaultTimeout(10000)
  page.on('pageerror', e => errors.push(e.message))
  await page.route('**/*', route => {
    const url = route.request().url()
    if (url.startsWith(base)) return route.continue()
    if (/^(data:|blob:)/.test(url)) return route.continue()
    errors.push('非預期外部請求 ' + url)
    return route.abort()
  })
  await mockDetector(page, base)
  await page.goto(base + file)
  if (file === 'censor.html') await page.waitForSelector('#model-bar.ready')
  const images = await page.evaluate(hits => hits.map(hit => {
    const c = document.createElement('canvas')
    c.width = c.height = 400
    const ctx = c.getContext('2d')
    ctx.fillStyle = hit ? '#d64c43' : '#305189'
    ctx.fillRect(0, 0, 400, 400)
    return c.toDataURL().split(',')[1]
  }), hits)
  await page.setInputFiles('#picker', images.map((image, i) => ({
    name: '幾何圖' + i + '.png', mimeType: 'image/png', buffer: Buffer.from(image, 'base64'),
  })))
  if (file === 'studio.html') {
    await page.waitForFunction(n => document.querySelector('#pick-count').innerText.includes(n + ' / ' + n), hits.length)
    await page.click('#bulk-censor')
  }
  await page.waitForFunction(() => document.querySelector('#status').textContent.includes('偵測完成'))
  return page
}
async function download(page) {
  const pending = page.waitForEvent('download')
  await page.click('#go')
  const file = await pending
  const bytes = readFileSync(await file.path())
  assert.ok(bytes.length > 100)
  return bytes
}
try {
  console.log('受控 ORT 輸出，未執行 ONNX')
  browser = await chromium.launch()
  const mixed = await scenario('studio.html', [false, true])
  const misses = () => mixed.locator('#list li').filter({ hasText: '未偵測' }).count()
  assert.equal(await misses(), 1)
  assert.match(await mixed.innerText('#list li:first-child'), /未偵測/)
  assert.match(await mixed.innerText('#go'), /打包下載 2 張（1 張含遮罩）/)
  assert.equal((await download(mixed)).subarray(0, 2).toString(), 'PK')
  assert.equal(await misses(), 1)
  assert.match(await mixed.innerText('#alert'), /未偵測/)
  console.log('✓ 6c 三項：一張零命中、僅一張含遮罩、ZIP 下載後標示仍在')
  await mixed.close()

  const all = await scenario('studio.html', [true, true, true])
  await all.click('#mode-frame')
  assert.match(await all.innerText('#go'), /3 張含遮罩/)
  console.log('✓ 8 一項：三張均有框，構圖模式仍顯示三張含遮罩')
  await all.close()

  const single = await scenario('studio.html', [true])
  assert.match(await single.innerText('#detail'), /1 個遮罩/)
  await single.click('.pick')
  assert.equal(await single.isDisabled('#go'), true)
  assert.equal(await single.innerText('#detail'), '')
  await single.click('.pick')
  assert.match(await single.innerText('#go'), /下載 1 張（1 張含遮罩）/)
  assert.match(await single.innerText('#detail'), /1 個遮罩/)
  console.log('✓ 11d 兩項：選取前有框，取消再選保留遮罩與張數')
  await single.click('#bulk-frame')
  const studio = await download(single)
  const censor = await scenario('censor.html', [true])
  assert.equal(await censor.locator('#list .badge').filter({ hasText: '1 個遮罩' }).count(), 1)
  assert.deepEqual(studio, await download(censor))
  const pixels = await single.evaluate(async bytes => {
    const img = await createImageBitmap(new Blob([new Uint8Array(bytes)]))
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 400
    const ctx = canvas.getContext('2d')
    ctx.drawImage(img, 0, 0)
    return [ctx.getImageData(200, 200, 1, 1).data[0], ctx.getImageData(10, 10, 1, 1).data[0]]
  }, [...studio])
  assert.ok(pixels[0] <= 5 && pixels[1] > 180, String(pixels))
  assert.deepEqual(errors, [])
  console.log('✓ censor 一項：正命中徽章。另驗兩頁輸出逐位元相同、中央黑色且框外保留底色')
} finally {
  await browser?.close()
  await server.close()
}
