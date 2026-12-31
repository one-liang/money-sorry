// 完整建置、真實本機 ORT。僅用合成圖片，額外測試故意違規的請求確實遭攔截。
import { chromium } from 'playwright'
import { preview } from 'vite'
import { strict as assert } from 'node:assert'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { guardStudio } from './studio-boundary.mjs'

const server = await preview({ base: '/money-sorry/', preview: { host: '127.0.0.1', port: 4152, strictPort: true } })
const base = server.resolvedUrls.local[0]
let browser
let phase = '啟動'
try {
  browser = await chromium.launch()
  const token = randomUUID()
  const context = await browser.newContext({ serviceWorkers: 'block' })
  const guard = await guardStudio(context, base, [token])
  const page = await context.newPage()
  page.setDefaultTimeout(15000)
  let errors = 0
  page.on('pageerror', () => errors++)
  await page.goto(base + 'studio.html')
  phase = '本機選圖'
  const image = await page.evaluate(token => {
    const c = document.createElement('canvas')
    c.width = 540
    c.height = 670
    const ctx = c.getContext('2d')
    ctx.fillStyle = '#7799dd'
    ctx.fillRect(0, 0, c.width, c.height)
    ctx.fillStyle = 'black'
    ctx.fillText(token, 20, 40)
    return c.toDataURL().split(',')[1]
  }, token)
  await page.setInputFiles('#picker', [1, 2, 3].map(i => ({
    name: token + '-' + i + '.png', mimeType: 'image/png', buffer: Buffer.from(image, 'base64'),
  })))
  await page.waitForFunction(() => document.querySelector('#pick-count').textContent.includes('3 / 3'))
  await page.fill('#oname', token)
  await page.locator('.pick').last().click()
  await page.click('#zin')
  await page.click('#compare')
  await page.waitForSelector('.original')
  await page.click('#compare')
  assert.equal(await page.innerText('#zlevel'), '125%')
  assert(!guard.loaded('models/320n.onnx'))
  phase = '模型、手動遮罩和構圖'
  await page.click('#quick-censor')
  await page.waitForSelector('#add-mask', { timeout: 90000 })
  assert(guard.loaded('models/320n.onnx') && guard.loaded('vendor/ort-wasm-simd-threaded.wasm'))
  await page.click('#add-mask')
  await page.press('#stage', 'ArrowLeft')
  await page.click('#mode-frame')
  await page.press('#stage', 'ArrowDown')
  phase = 'ZIP 下載'
  const [file] = await Promise.all([page.waitForEvent('download'), page.click('#go')])
  phase = 'ZIP 檔名'
  assert(file.suggestedFilename() === token + '.zip')
  phase = 'ZIP 內容'
  const bytes = readFileSync(await file.path())
  assert(bytes.readUInt32LE(0) === 0x04034b50 && bytes.includes(token))
  assert.equal(bytes.readUInt16LE(bytes.length - 12), 2)
  phase = '重新載入'
  await page.reload()
  await page.waitForSelector('#drop')
  phase = '頁面例外'
  assert.equal(errors, 0)
  phase = '非預期連線'
  guard.verify()
  console.log('✓ 合成檔案及自訂 ZIP 名稱、裁切、真實模型載入、手動遮罩、兩張打包，只有指定靜態 GET 和模型大小 HEAD')
  phase = '攔截器反向驗證'
  await page.evaluate(async token => {
    await Promise.all([
      fetch('./studio.html?' + token),
      fetch('./studio.html', { method: 'POST', body: token }),
      fetch('./studio.html', { headers: { 'X-Test': token } }),
      fetch('./unexpected'),
    ].map(request => request.catch(() => null)))
    await new Promise(resolve => {
      const ws = new WebSocket('ws://' + location.host + '/probe')
      ws.onclose = resolve
    })
  }, token)
  guard.verify(['request', 'request', 'request', 'request', 'socket'])
  console.log('✓ 已阻擋查詢字串、POST、非預期標頭、額外路徑及 WebSocket')
} catch {
  console.error('✗ ' + phase + '（診斷內容已隱藏）')
  process.exitCode = 1
} finally {
  await browser?.close()
  await server.close()
}
