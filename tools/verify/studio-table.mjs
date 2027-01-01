// 真實建置入口。透過瀏覽器指標與按鍵操作，不呼叫內部排序函式。
import { strict as assert } from 'node:assert'
import { Buffer } from 'node:buffer'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { guardStudio } from './studio-boundary.mjs'

const server = await preview({ base: '/money-sorry/', preview: { host: '127.0.0.1', port: 4173, strictPort: true } })
const base = server.resolvedUrls.local[0]
let browser
try {
  browser = await chromium.launch()
  for (const width of [320, 390, 768, 1366]) {
    const touch = width < 960
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, isMobile: touch, hasTouch: touch,
      serviceWorkers: 'block', reducedMotion: 'no-preference' })
    const guard = await guardStudio(ctx, base)
    const page = await ctx.newPage()
    page.setDefaultTimeout(10000)
    let errors = 0
    page.on('pageerror', () => errors++)
    await page.goto(base + 'studio.html')
    const buffer = Buffer.from(await page.evaluate(() => {
      const c = document.createElement('canvas')
      c.width = 100
      c.height = 75
      return c.toDataURL().split(',')[1]
    }), 'base64')
    const count = width === 320 ? 100 : 12
    const files = Array.from({ length: count }, (_, i) =>
      ({ name: i + '-合成商品'.repeat(14) + '.png', buffer, mimeType: 'image/png' }))
    await page.setInputFiles('#picker', files)
    await page.waitForFunction(n => document.querySelector('#pick-count').textContent.includes(n + ' / ' + n), count)
    await page.fill('#oname', '新品'.repeat(24))
    const rows = page.locator('#list li')
    const first = rows.first()
    const handle = first.locator('.grip')
    const order = () => page.locator('#list .name').allTextContents()
    const original = await order()
    const tap = locator => touch ? locator.tap() : locator.click()
    await tap(rows.nth(1).locator('.pick'))
    assert.equal(await rows.nth(1).locator('.ord').textContent(), '–')
    const current = () => page.locator('#list .sel .name').textContent()
    assert.equal(await current(), original[0])
    for (const theme of ['light', 'dark']) {
      await page.click('#theme')
      await page.click('#theme-menu button[value="' + theme + '"]')
      await rows.nth(6).evaluate(el => el.scrollIntoView({ block: 'center' }))
      assert(await page.evaluate(() => {
        const head = document.querySelector('.queue-head')
        const row = document.querySelector('#list li')
        const buttons = [...document.querySelectorAll('#list .chip,.tg,#modes button,.quick button')]
        const title = document.querySelector('#card-list > h2').getBoundingClientRect()
        return Math.abs(title.top) < 1 && Math.abs(head.getBoundingClientRect().top - title.bottom) < 1 &&
          getComputedStyle(head).gridTemplateColumns === getComputedStyle(row).gridTemplateColumns &&
          document.documentElement.scrollWidth <= innerWidth &&
          buttons.every(b => !b.querySelector('svg') && !/[✓✔☑]/.test(
            b.textContent + getComputedStyle(b, ':before').content + getComputedStyle(b, ':after').content))
      }))
    }
    await tap(handle)
    await tap(page.locator('#move-down'))
    await tap(page.locator('#move-up'))
    await tap(page.locator('#move-photo [type=submit]'))
    assert.deepEqual(await order(), original)
    await handle.press('ArrowDown')
    assert.equal((await order())[1], original[0])
    await page.keyboard.press('ArrowUp')
    assert.deepEqual(await order(), original)
    const session = await ctx.newCDPSession(page)
    for (const action of ['cancel', 'drop', 'reduce']) {
      const reduced = action === 'reduce'
      await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' })
      await first.evaluate(el => el.scrollIntoView({ block: 'center' }))
      await page.waitForTimeout(240)
      const a = await handle.boundingBox()
      const b = await rows.nth(1).locator('.grip').boundingBox()
      const x = a.x + a.width / 2
      const y = a.y + a.height / 2
      const to = b.y + b.height / 2 + 18
      const send = (type, y) => session.send('Input.dispatchTouchEvent',
        { type, touchPoints: type === 'touchEnd' || type === 'touchCancel' ? [] : [{ x, y }] })
      if (touch) {
        await send('touchStart', y)
        await send('touchMove', y + 20)
      } else {
        await page.mouse.move(x, y)
        await page.mouse.down()
        await page.mouse.move(x, y + 20)
      }
      await page.waitForSelector('#list .dragging')
      const during = page.evaluate(() => new Promise(resolve => {
        const active = document.querySelector('#list .dragging')
        function sample() {
          if (active.previousElementSibling) resolve({
            displaced: active.previousElementSibling.getAnimations().some(a => a instanceof Animation && a.effect.getKeyframes()[0].transform),
            outline: getComputedStyle(active).outlineWidth,
            ord: active.querySelector('.ord').textContent,
          })
          else requestAnimationFrame(sample)
        }
        sample()
        setTimeout(() => resolve(null), 3000)
      }))
      if (touch) await send('touchMove', to)
      else await page.mouse.move(x, to)
      const motion = await during
      assert(motion)
      assert.equal(motion.displaced, !reduced)
      assert.equal(motion.outline, '2px')
      assert.equal(motion.ord, '01')
      await page.waitForTimeout(170)
      const scale = await page.locator('#list .dragging').evaluate(el => getComputedStyle(el).scale)
      assert(reduced ? scale === 'none' : Number(scale) > 1)
      if (touch) await send(action === 'cancel' ? 'touchCancel' : 'touchEnd')
      else {
        if (action === 'cancel') await page.keyboard.press('Escape')
        await page.mouse.up()
      }
      await page.waitForTimeout(300)
      assert.equal(await page.locator('#list.sorting,#list .dragging,dialog[open]').count(), 0)
      assert(await rows.evaluateAll(els => els.every(el => !el.style.transform && !el.getAnimations().length)))
      assert.equal(await current(), original[0])
      if (action !== 'cancel') {
        assert.equal((await order())[1], original[0])
        await rows.nth(1).locator('.grip').press('ArrowUp')
      }
      assert.deepEqual(await order(), original)
    }
    assert.equal(errors, 0)
    guard.verify()
    await ctx.close()
    console.log('PASS', width, count, '長檔名、固定欄名、勾選、排序視窗、鍵盤、浮起、讓位、取消、落位、減少動態')
  }
} finally {
  await browser?.close()
  await server.close()
}
