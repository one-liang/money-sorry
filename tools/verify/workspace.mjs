// 執行 npm run build 後，以實際 Pages 子路徑驗證。所有照片都在瀏覽器內現畫。
import { chromium } from 'playwright'
import { argv } from 'node:process'
import { mockDetector } from './ort-fixture.mjs'
import { preview } from 'vite'
import { strict as assert } from 'node:assert'
import { mkdirSync, readFileSync } from 'node:fs'

const server = await preview({ base: '/money-sorry/', preview: { host: '127.0.0.1', port: 4137, strictPort: true } })
const base = server.resolvedUrls.local[0]
const controlled = argv.includes('--controlled')
console.log(controlled ? '受控 ORT 輸出，未執行 ONNX' : '本機 ONNX 模型')
const out = controlled ? 'tools/verify/out/controlled' : 'tools/verify/out'
mkdirSync(out, { recursive: true })
const errors = []
let browser
try {
  browser = await chromium.launch()
  for (const width of [1366, 768, 390, 320]) {
    const mobile = width < 960
    const page = await browser.newPage({
      hasTouch: mobile, isMobile: mobile, viewport: { width, height: mobile ? 844 : 900 },
      reducedMotion: 'reduce',
    })
    page.setDefaultTimeout(12000)
    page.on('pageerror', e => errors.push(e.message))
    await page.route('**/*', route => {
      const url = route.request().url()
      if (url.startsWith(base) || /^(blob:|data:)/.test(url)) return route.continue()
      errors.push('非預期連線 ' + url)
      return route.abort()
    })
    const checkWidth = async () => assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
    const act = locator => mobile ? locator.tap() : locator.click()
    const el = s => page.locator(s)
    if (controlled) await mockDetector(page, base)
    await page.goto(base + 'studio.html')
    await el('#drop').waitFor()
    await checkWidth()
    assert.equal(await el('#card-list').isVisible(), false)
    await page.screenshot({ path: out + '/empty-' + width + '.png' })
    const buffer = Buffer.from(await page.evaluate(() => {
      const c = document.createElement('canvas')
      c.width = 800
      c.height = 1000
      const ctx = c.getContext('2d')
      const fill = ctx.createLinearGradient(0, 0, 800, 1000)
      fill.addColorStop(0, '#bdddf5')
      fill.addColorStop(1, '#ffe2b4')
      ctx.fillStyle = fill
      ctx.fillRect(0, 0, 800, 1000)
      ctx.fillStyle = '#305189'
      ctx.beginPath()
      ctx.roundRect(180, 250, 440, 500, 50)
      ctx.fill()
      ctx.fillStyle = 'white'
      ctx.font = '130px sans-serif'
      ctx.fillText('01', 325, 540)
      return c.toDataURL().split(',')[1]
    }), 'base64')
    const chooser = page.waitForEvent('filechooser')
    if (mobile) await el('#drop').tap()
    else await el('#drop').press('Enter')
    await (await chooser).setFiles(['第一張.png', '第二張.png'].map(name => ({ name, buffer, mimeType: 'image/png' })))
    await el('#stage.has').waitFor()
    await el('#go:enabled').waitFor()
    await checkWidth()
    if (mobile) {
      await act(el('#mini'))
      assert.equal(await page.evaluate(() => document.activeElement.id), 'side')
      await act(el('.jump a[href="#card-list"]'))
    }
    if (mobile) {
      await act(el('.jump a[href="#side"]'))
      assert.equal(await page.evaluate(() => location.hash), '#side')
    }
    const next = page.getByRole('button', { name: '下一張' })
    if (mobile) await act(next)
    else {
      await next.press('Enter')
      assert.equal(await next.evaluate(button => document.activeElement === button), true)
      assert.equal(await next.isDisabled(), true)
      await page.keyboard.press('Enter')
    }
    await el('#pname').getByText('第二張.png').waitFor()
    await act(el('#zin'))
    assert.equal(await el('#zlevel').innerText(), '125%')
    await act(page.getByRole('button', { name: '上一張' }))
    if (mobile) await act(el('a[href="#card-list"]'))
    await act(el('#list li').nth(1).locator('.pick'))
    assert.equal(await el('#bulk-pick').getAttribute('aria-checked'), 'mixed')
    await act(el('#list li').first().locator('.censor'))
    await el('#add-mask').waitFor({ timeout: 60000 })
    if (mobile) {
      await act(el('.jump a[href="#side"]'))
      assert.equal(await page.evaluate(() => location.hash), '#side')
    }
    if (mobile) {
      // 使用真正的觸控事件走指標編輯流程，檢查是否被頁面捲動攔截。
      const cdp = await page.context().newCDPSession(page)
      const box = await el('#stage').boundingBox()
      const touch = (type, ratio) => cdp.send('Input.dispatchTouchEvent', {
        type, touchPoints: ratio ? [{ x: box.x + box.width * ratio, y: box.y + box.height * ratio }] : [],
      })
      await touch('touchStart', .4)
      await touch('touchMove', .6)
      await touch('touchEnd')
      await el('#remove-mask:enabled').waitFor()
    } else {
      await act(el('#add-mask'))
    }
    const size = await el('#detail').innerText()
    await el('#stage').press('ArrowRight')
    await el('#stage').press('Shift+ArrowDown')
    assert.notEqual(await el('#detail').innerText(), size)
    assert.match(await el('#go').innerText(), /下載 1 張（1 張含遮罩）/)
    await act(el('#remove-mask'))
    if (!mobile) assert.equal(await page.evaluate(() => document.activeElement.id), 'stage')
    assert.doesNotMatch(await el('#go').innerText(), /含遮罩/)
    await act(el('#add-mask'))
    await act(el('#mode-frame'))
    await checkWidth()
    await page.waitForFunction(() => !document.querySelector('#model-bar').classList.contains('show'))
    await page.waitForTimeout(250)
    await page.screenshot({ path: out + '/edit-' + width + '.png' })
    const download = page.waitForEvent('download')
    await act(el('#go'))
    const file = await download
    assert.match(file.suggestedFilename(), /money-sorry.jpg$/)
    const bytes = readFileSync(await file.path())
    const pixel = await page.evaluate(async data => {
      const img = await createImageBitmap(new Blob([new Uint8Array(data)]))
      const ctx = document.createElement('canvas').getContext('2d')
      ctx.drawImage(img, -500, -500)
      return [img.width, img.height, ...ctx.getImageData(0, 0, 1, 1).data]
    }, [...bytes])
    assert.deepEqual(pixel, [1000, 1000, 0, 0, 0, 255])
    await act(el('#clear'))
    await act(el('#clear-cancel'))
    assert.equal(await page.evaluate(() => document.activeElement.id), 'clear')
    await act(el('#clear'))
    await act(el('#clear'))
    await el('#card-list').waitFor({ state: 'hidden' })
    assert.equal(await page.evaluate(() => document.activeElement.id), 'drop')
    await el('#picker').setInputFiles({ name: '壞檔.png', buffer: Buffer.from('bad'), mimeType: 'image/png' })
    await el('#list .bad').first().waitFor()
    assert.equal(await el('#go').isDisabled(), true)
    await checkWidth()
    await page.close()
    console.log('✓', width, mobile ? '觸控' : '桌面鍵盤', '選檔、切換、縮放、取消勾選、手動遮罩、下載像素、清空與解碼失敗')
  }
  const page = await browser.newPage()
  if (controlled) await mockDetector(page, base)
  for (const file of ['index.html', 'censor.html']) {
    const response = await page.goto(base + file)
    assert.equal(response.status(), 200)
    await page.locator('#drop').waitFor()
    if (file === 'censor.html') await page.locator('#model-bar.ready').waitFor()
    console.log('✓', file)
  }
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  await server.close()
}
