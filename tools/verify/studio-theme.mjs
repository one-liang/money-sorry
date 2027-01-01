// 以建置後 DOM 取實際顏色，另檢查系統偏好、原圖對照和目前照片的工具。
import { strict as assert } from 'node:assert'
import { Buffer } from 'node:buffer'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { guardStudio } from './studio-boundary.mjs'

function luminance(rgb) {
  const [r, g, b] = rgb.match(/\d+/g).map(n => {
    const c = Number(n) / 255
    return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4
  })
  return .2126 * r + .7152 * g + .0722 * b
}
const server = await preview({ base: '/money-sorry/', preview: { host: '127.0.0.1', port: 4155, strictPort: true } })
const base = server.resolvedUrls.local[0]
let browser
try {
  browser = await chromium.launch()
  for (const width of [320, 390, 768, 1366]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: 'light',
      isMobile: width < 960, hasTouch: width < 960, reducedMotion: 'reduce', serviceWorkers: 'block' })
    const guard = await guardStudio(context, base)
    const page = await context.newPage()
    page.setDefaultTimeout(10000)
    let errors = 0
    page.on('pageerror', () => errors++)
    await page.goto(base + 'studio.html')
    await page.waitForSelector('html[data-theme=light]')
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.waitForSelector('html[data-theme=dark]')
    const trigger = page.locator('#theme')
    const menu = page.getByRole('menu', { name: '顯示模式' })
    const act = target => width < 960 ? target.tap() : target.click()
    const focused = () => page.evaluate(() => document.activeElement.value)
    const checkTheme = async (name, icon) => {
      assert.equal(await trigger.innerText(), '')
      assert.equal(await trigger.getAttribute('aria-expanded'), 'false')
      assert.equal(await trigger.getAttribute('title'), '切換顯示模式，目前為' + name)
      assert.equal(await trigger.getAttribute('aria-label'), await trigger.getAttribute('title'))
      assert(await trigger.locator('svg.lucide-' + icon).isVisible())
      assert(await trigger.evaluate(el => el.offsetWidth === 44 && el.offsetHeight === 44))
    }
    await checkTheme('跟隨系統', 'monitor')
    await act(trigger)
    assert.deepEqual(await menu.getByRole('menuitemradio').allInnerTexts(), ['淺色', '暗色', '跟隨系統'])
    assert.equal(await focused(), 'system')
    await act(trigger)
    assert(!(await menu.isVisible()))
    await act(trigger)
    await act(page.locator('h1'))
    assert(!(await menu.isVisible()))
    await trigger.press('Enter')
    for (const [key, value] of [['ArrowDown', 'light'], ['ArrowUp', 'system'], ['Home', 'light'], ['End', 'system']]) {
      await page.keyboard.press(key)
      assert.equal(await focused(), value)
    }
    assert(await page.evaluate(() => getComputedStyle(document.activeElement).outlineWidth === '3px'))
    await page.keyboard.press('Escape')
    assert(await trigger.evaluate(el => el === document.activeElement))
    for (const key of ['Enter', 'Space']) {
      for (const mode of ['light', 'dark', 'system']) {
        await trigger.press(key)
        await page.keyboard.press('ArrowDown')
        assert.equal(await focused(), mode)
        await page.keyboard.press(key)
        assert.equal(await trigger.getAttribute('value'), mode)
        assert(await trigger.evaluate(el => el === document.activeElement))
      }
    }
    await trigger.press('Space')
    await page.keyboard.press('Shift+Tab')
    assert(!(await menu.isVisible()))
    assert(await trigger.evaluate(el => el === document.activeElement))
    await trigger.press('ArrowDown')
    await page.keyboard.press('Home')
    await page.keyboard.press('Space')
    await checkTheme('淺色', 'sun')
    await page.reload()
    await page.waitForSelector('html[data-theme=light]')
    assert.equal(await page.getAttribute('#theme', 'value'), 'light')
    const data = await page.evaluate(() => {
      const canvas = document.createElement('canvas')
      canvas.width = 500
      canvas.height = 600
      canvas.getContext('2d').fillRect(15, 40, 470, 520)
      return canvas.toDataURL().split(',')[1]
    })
    await page.setInputFiles('#picker', [1, 2].map(n => ({ name: '合成圖' + n + '.png',
      buffer: Buffer.from(data, 'base64'), mimeType: 'image/png' })))
    await page.waitForSelector('#stage.has')
    await page.waitForSelector('#go:enabled')
    const click = s => width < 960 ? page.tap(s) : page.click(s)
    if (width < 960) {
      await click('.strip button:nth-child(2)')
      await page.waitForSelector('#list li:nth-child(2)[aria-current=true]')
      await click('.strip button:first-child')
    }
    await click('#zin')
    await click('#compare')
    await page.waitForSelector('#stage[inert]', { state: 'attached' })
    assert(!(await page.isVisible('#stage')))
    assert(await page.isVisible('.original'))
    for (const scheme of ['light', 'dark']) {
      await act(trigger)
      await act(menu.locator('button[value=' + scheme + ']'))
      await checkTheme(...(scheme === 'light' ? ['淺色', 'sun'] : ['暗色', 'moon']))
      await trigger.press('Enter')
      assert.equal(await focused(), scheme)
      assert.equal(await menu.getByRole('menuitemradio', { checked: true }).count(), 1)
      const colors = await menu.evaluate(el => {
        const options = [...el.querySelectorAll('button')]
        const trigger = document.querySelector('#theme')
        const bg = getComputedStyle(el).backgroundColor
        if (options.some(o => o.offsetHeight < 44 || !o.querySelector('svg')) ||
            el.getBoundingClientRect().right > innerWidth || el.getBoundingClientRect().left < 0) throw Error('選單尺寸')
        return [trigger, ...options].map(item => {
          const css = getComputedStyle(item)
          return [css.color, css.backgroundColor === 'rgba(0, 0, 0, 0)' ? bg : css.backgroundColor]
        })
      })
      for (const [i, pair] of colors.entries()) {
        const [a, b] = pair.map(luminance)
        const ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05)
        console.log(width, scheme, '模式控制', i, ratio.toFixed(2))
        assert(ratio >= (i ? 4.5 : 3))
      }
      await page.keyboard.press('Tab')
      assert(!(await menu.isVisible()))
      assert.equal(await page.evaluate(() => document.activeElement.id), 'drop')
      await page.waitForSelector('html[data-theme=' + scheme + ']')
      const heading = page.getByRole('heading', { level: 1 })
      assert.equal(await heading.count(), 1)
      assert.equal(await page.getByRole('heading', { level: 1, name: 'STUDIO 遮罩＋套框', exact: true }).count(), 1)
      assert.equal(await page.title(), 'STUDIO / 遮罩＋套框')
      assert.doesNotMatch(await page.locator('#app').innerHTML(), /錢錢抱歉/)
      assert(await heading.locator('strong').isVisible())
      assert(await page.evaluate(() => {
        const box = selector => document.querySelector(selector).getBoundingClientRect()
        return box('h1 strong').right <= box('#switch-version').left &&
          box('#switch-version').right <= box('#theme').left && box('h1').height <= box('header').height
      }))
      assert.equal(await page.locator('details.notes, .privacy, a[href="#notes"]').count(), 0)
      assert.doesNotMatch(await page.locator('body').innerText(), /使用說明|照片只?在本機處理|照片全程在瀏覽器內處理|照片不會上傳/)
      assert(await page.evaluate(() => {
        const header = document.querySelector('header').getBoundingClientRect()
        const theme = document.querySelector('#theme').getBoundingClientRect()
        return Math.abs(header.right - theme.right) < 2
      }))
      await page.press('#compare', 'Enter')
      assert.equal(await page.innerText('#zlevel'), '125%')
      assert(!(await page.isVisible('.original')))
      await click('#quick-frame')
      assert.equal(await page.getAttribute('#list .frame', 'aria-pressed'), 'false')
      await click('#quick-frame')
      await click('#imp-go')
      await page.waitForSelector('#imp-msg.err')
      await page.press('#theme', 'Tab')
      assert(await page.evaluate(() => document.activeElement.id === 'drop' &&
        getComputedStyle(document.activeElement).outlineWidth === '3px'))
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      const pairs = await page.evaluate(() => {
        const color = (selector, prop = 'color') => getComputedStyle(document.querySelector(selector))[prop]
        const label = selector => innerWidth === 320 ? selector + ' span' : selector
        const surface = color('.panel', 'backgroundColor')
        const bg = selector => color(selector, 'backgroundColor')
        return [
          ['批次計數', color('.tg .count'), bg('.tg')],
          ['提示', color('#hint'), surface],
          ['排序', color('#list .sel .grip .ic'), bg('#list .sel'), 3],
          ['預覽位置', color('#summary'), surface],
          ['批次標籤', color('.tg .lbl'), bg('.tg')],
          ['逐張開啟', color('#list .chip.on'), bg(label('#list .chip.on'))],
          ['逐張關閉', color('#list .chip:not(.on)'), bg(label('#list .chip:not(.on)'))],
          ['工具標題', color('h1'), bg('body')],
          ['JAN 提示', color('#jan-network'), surface],
          ['正文', color('.panel h2'), surface],
          ['次要', color('#list .sel .file'), bg('#list .sel')],
          ['工具', color('#quick-frame'), bg('#quick-frame')],
          ['下載', color('#go'), bg('#go')],
          ['錯誤', color('#imp-msg'), surface],
          ['勾選圖示', color('#list .pick.on .box'), bg('#list .pick.on .box'), 3],
          ['輸入框', color('#jan', 'borderTopColor'), surface, 3],
          ['焦點', color('#drop', 'outlineColor'), surface, 3],
          ['目前列', color('#list .sel', 'borderLeftColor'), bg('#list .sel'), 3],
          ['核取方塊', color('.tg[aria-checked=false]', 'borderTopColor'), bg('#bulk'), 3],
          ...(innerWidth < 960 ? [['跳轉連結', color('.jump a'), bg('.jump')]] : []),
        ]
      })
      for (const [label, fg, bg, min = 4.5] of pairs) {
        const a = luminance(fg), b = luminance(bg)
        const ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05)
        console.log(width, scheme, label, fg, bg, ratio.toFixed(2), min)
        assert(ratio >= min)
      }
      // 在實際點擊座標取樣，包含按鈕外的透明命中區。相鄰控制不能互相遮住。
      const dimensions = await page.evaluate(() => {
        const row = document.querySelector('#list li')
        row.scrollIntoView({ block: 'center', behavior: 'instant' })
        const thumb = row.querySelector('img.thumb')
        const misses = []
        const ord = row.querySelector('.ord').getBoundingClientRect()
        if (document.elementFromPoint(ord.left + ord.width / 2, ord.top + ord.height / 2).closest('button')) {
          misses.push('控制項擋住序號')
        }
        for (const control of row.querySelectorAll('button')) {
          const r = control.getBoundingClientRect()
          for (const dx of [-21, 0, 21]) for (const dy of [-21, 0, 21]) {
            const hit = document.elementFromPoint(r.x + r.width / 2 + dx, r.y + r.height / 2 + dy)
            if (!control.contains(hit)) misses.push([control.className, dx, dy])
          }
        }
        return {
          misses, fit: getComputedStyle(thumb).objectFit, size: thumb.width,
          batch: document.querySelector('#bulk').offsetHeight,
          geometry: [row.clientWidth, row.getBoundingClientRect().height, row.querySelector('.chip').offsetHeight,
            row.querySelector('.box').offsetWidth, row.querySelector('.grip').offsetWidth],
          tracks: getComputedStyle(row).gridTemplateColumns.split(' ').map(parseFloat),
          controls: [...document.querySelectorAll('#bulk button')].map(el => el.offsetHeight),
        }
      })
      assert.deepEqual(dimensions.misses, [])
      assert.equal(dimensions.fit, 'contain')
      assert.equal(dimensions.size, width === 320 ? 60 : width === 390 ? 64 : 72)
      // Studio-Queue-V2 的 C 欄寬及節奏。320 的操作區仍須通過上方九點命中檢查。
      const mobileList = width <= 390
      const expected = {
        320: [44, 62, 128, 44], 390: [44, 68, 168, 44],
        768: [44, 32, 80, 282, 144, 44], 1366: [44, 32, 80, 171, 144, 44],
      }[width]
      assert.deepEqual(dimensions.tracks, expected)
      assert.deepEqual(dimensions.geometry, [expected.reduce((a, b) => a + b),
        mobileList ? 92.5 : 81, mobileList ? 28 : 26, 21, 44])
      assert.equal(await page.isVisible('#mini'), width < 960)
      assert.equal(await page.innerText('#summary'), '預覽第 1 張')
      assert(dimensions.batch <= (width <= 390 ? 132 : 84))
      assert(dimensions.controls.length === 4 && dimensions.controls.every(h => h >= 44))
      await click('#list li:nth-child(2) .pick')
      assert.equal(await page.getAttribute('#bulk-pick', 'aria-checked'), 'mixed')
      assert.match(await page.innerText('#bulk-title'), /含未勾選/)
      await click('#frame-count')
      assert.equal(await page.locator('#list .frame.on').count(), 0)
      await page.press('#bulk-frame', 'Space')
      assert.equal(await page.locator('#list .frame.on').count(), 2)
      assert.equal(await page.getAttribute('#list li:nth-child(2) .pick', 'aria-checked'), 'false')
      assert.equal(await page.getAttribute('#list li:first-child', 'aria-current'), 'true')
      await click('#bulk-pick')
      assert.equal(await page.locator('#list .pick.on').count(), 2)
      await click('#compare')
    }
    await click('#compare')
    await act(trigger)
    await act(menu.locator('button[value=system]'))
    await checkTheme('跟隨系統', 'monitor')
    await page.emulateMedia({ colorScheme: 'light' })
    await page.waitForSelector('html[data-theme=light]')
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.waitForSelector('html[data-theme=dark]')
    await checkTheme('跟隨系統', 'monitor')
    assert.equal(errors, 0)
    guard.verify()
    await context.close()
    console.log('✓', width)
  }
} finally {
  await browser?.close()
  await server.close()
}
