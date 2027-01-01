// 直接測建置頁面，預設使用本機模型。另可指定離線預覽的本機 URL。
import { strict as assert } from 'node:assert'
import { Buffer } from 'node:buffer'
import { readFileSync } from 'node:fs'
import { argv } from 'node:process'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { guardStudio } from './studio-boundary.mjs'
import { mockDetector } from './ort-fixture.mjs'

const offline = argv.includes('--offline')
const server = offline ? null : await preview({ base: '/money-sorry/', preview: {
  host: '127.0.0.1', port: 4168, strictPort: true,
} })
const base = server?.resolvedUrls.local[0] || 'http://127.0.0.1:4169/'
const modern = 'studio.html'
const legacy = 'studio-legacy.html'
let browser
try {
  browser = await chromium.launch()
  for (const width of [320, 390, 768, 1366]) {
    const touch = width < 960
    const context = await browser.newContext({ serviceWorkers: 'block', hasTouch: touch, isMobile: touch,
      viewport: { width, height: 920 }, reducedMotion: 'reduce' })
    const guard = await guardStudio(context, base, ['sample-blue'])
    const page = await context.newPage()
    page.setDefaultTimeout(15000)
    let errors = 0
    page.on('pageerror', () => errors++)
    const session = touch ? await context.newCDPSession(page) : null
    const action = selector => touch ? page.tap(selector) : page.press(selector, 'Enter')
    const swap = () => action('#switch-version')
    const at = async file => {
      await page.waitForURL(base + file)
      await page.waitForSelector('#switch-version')
      assert.equal(await page.innerText('#switch-version'), file === modern ? '切換舊版' : '切換新版')
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      if (offline) assert(await page.isDisabled('#imp-go'))
    }
    await page.goto(base + modern)
    await at(modern)
    const checkDark = async () => {
      assert.equal(await page.getAttribute('#theme', 'value'), 'dark')
      assert.equal(await page.getAttribute('html', 'data-theme'), 'dark')
      assert(await page.isVisible('#theme .lucide-moon'))
    }
    await action('#theme')
    await action('#theme-menu button[value=dark]')
    await page.reload()
    await at(modern)
    await checkDark()
    await swap()
    await at(legacy)
    await page.reload()
    await at(legacy)
    await page.goBack()
    await at(modern)
    await checkDark()
    await page.goForward()
    await at(legacy)
    await swap()
    await at(modern)
    await checkDark()
    assert(!guard.loaded('models/320n.onnx'))
    const image = await page.evaluate(() => {
      const c = document.createElement('canvas')
      c.width = c.height = 600
      const ctx = c.getContext('2d')
      ctx.fillStyle = '#336ab4'
      ctx.fillRect(0, 0, 600, 600)
      return c.toDataURL().split(',')[1]
    })
    const real = width === 1366
    if (!real) await mockDetector(page, base)
    for (const file of [modern, legacy]) {
      await at(file)
      if (!offline) {
        await page.fill('#jan', '0000000000000')
        await swap()
        await page.waitForSelector('#version-dialog[open]')
        assert(await page.evaluate(() => document.activeElement.textContent === '取消'))
        // dialog 移除 open 屬性時，close 事件及焦點復原可能還在等下一個畫格。
        await page.evaluate(() => {
          const dialog = document.querySelector('#version-dialog')
          dialog.addEventListener('close', () => { dialog.dataset.focusAfterClose = document.activeElement.id }, { once: true })
        })
        await page.keyboard.press('Escape')
        await page.waitForSelector('#version-dialog', { state: 'hidden' })
        await page.waitForSelector('#version-dialog[data-focus-after-close]', { state: 'attached' })
        assert.equal(await page.getAttribute('#version-dialog', 'data-focus-after-close'), 'switch-version')
        assert.equal(await page.inputValue('#jan'), '0000000000000')
        await page.fill('#jan', '')
      }
      const chooser = page.waitForEvent('filechooser')
      await action('#drop')
      await (await chooser).setFiles({ name: 'sample-blue.png', mimeType: 'image/png', buffer: Buffer.from(image, 'base64') })
      await page.waitForSelector('#stage.has')
      await page.waitForSelector('#go:enabled')
      await action('#zin')
      await swap()
      await action('#version-dialog button:first-child')
      assert.equal(await page.innerText('#zlevel'), '125%')
      await page.waitForFunction(() => document.activeElement.id === 'switch-version')
      await page.fill('#oname', 'sample-blue')
      await action('#list .censor')
      await page.waitForSelector('#stage.censoring')
      await page.waitForSelector('#model-bar.ready', { state: 'attached', timeout: 90000 })
      await page.waitForSelector('#go:enabled', { timeout: 90000 })
      await page.locator('#stage').evaluate(el => el.scrollIntoView({ block: 'center' }))
      const rect = await page.locator('#stage').boundingBox()
      const xy = r => [rect.x + rect.width * r, rect.y + rect.height * r]
      if (touch) {
        for (const [type, r] of [['touchStart', .4], ['touchMove', .5], ['touchMove', .59], ['touchMove', .6], ['touchEnd', 0]]) {
          const [x, y] = xy(r)
          await session.send('Input.dispatchTouchEvent', { type, touchPoints: r ? [{ x, y }] : [] })
          await page.waitForTimeout(100) // 手指停穩再離開，避免合成事件被 Chromium 判定為高速甩動
        }
      } else {
        await page.mouse.move(...xy(.4))
        await page.mouse.down()
        await page.mouse.move(...xy(.6), { steps: 5 })
        await page.mouse.up()
      }
      await page.waitForFunction(() => document.querySelector('#go').innerText.includes('含遮罩'))
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.waitForFunction(() => window.scrollY === 0)
      if (file === modern) {
        await action('#theme')
        await page.keyboard.press('Delete')
        await page.keyboard.press('Escape')
        assert(await page.evaluate(() => document.activeElement.id === 'theme'))
        assert.match(await page.innerText('#go'), /含遮罩/)
      }
      await swap()
      await page.waitForSelector('#version-dialog[open]')
      await page.keyboard.press('Delete')
      await action('#version-dialog button:first-child')
      assert.equal(await page.inputValue('#oname'), 'sample-blue')
      assert.match(await page.innerText('#go'), /含遮罩/)
      await action('#mode-frame')
      const [download] = await Promise.all([page.waitForEvent('download'), action('#go')])
      const pixel = await page.evaluate(async bytes => {
        const bmp = await createImageBitmap(new Blob([new Uint8Array(bytes)]))
        const ctx = document.createElement('canvas').getContext('2d')
        ctx.drawImage(bmp, -500, -500)
        return [bmp.width, bmp.height, ...ctx.getImageData(0, 0, 1, 1).data]
      }, [...readFileSync(await download.path())])
      assert.deepEqual(pixel, [1000, 1000, 0, 0, 0, 255])
      await swap()
      await action('#version-dialog .leave')
      await at(file === modern ? legacy : modern)
      assert.equal(await page.locator('#list li').count(), 0)
      assert.equal(await page.inputValue('#oname'), '')
      assert.equal(await page.inputValue('#jan'), '')
      console.log('✓', width, file, real ? '本機 ONNX' : '受控 ORT', '雙向切換、取消、構圖、手動畫框、下載中心像素與確認離開')
    }
    assert.equal(errors, 0)
    assert.equal(guard.loaded('models/320n.onnx'), real)
    guard.verify()
    await context.close()
  }
} finally {
  await browser?.close()
  await server?.close()
}
