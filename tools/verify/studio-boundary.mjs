// 先安裝於 BrowserContext。JAN 測試另用 page.route 攔截 fixture，未命中的請求仍在此阻擋。
// 失敗只報類別及次數，避免網址、標頭、照片名稱或內容出現在記錄。
import { strict as assert } from 'node:assert'

const assets = [
  'studio-legacy.html', 'lib/studio-switch.js', 'lib/studio-switch.css',
  'studio.html', 'studio-ui/studio.js', 'studio-ui/studio.css', 'assets/frame.png',
  'lib/zip.js', 'lib/spec-ja.js', 'lib/amiami.js', 'vendor/ort.wasm.min.js',
  'vendor/ort-wasm-simd-threaded.mjs', 'vendor/ort-wasm-simd-threaded.wasm', 'models/320n.onnx',
]
export async function guardStudio(context, base, markers = []) {
  const allowed = new Set(assets.map(path => new URL(path, base).href))
  const loaded = new Set()
  const blocked = []
  const containsMarker = value => markers.some(marker => value.includes(marker) || value.includes(encodeURIComponent(marker)))
  await context.routeWebSocket(/.*/, socket => {
    blocked.push('socket')
    return socket.close()
  })
  await context.route('**/*', async route => {
    const req = route.request()
    const headers = await req.allHeaders()
    const sizeCheck = req.method() === 'HEAD' && (req.url().endsWith('.wasm') || req.url().endsWith('.onnx'))
    if ((req.method() !== 'GET' && !sizeCheck) || !allowed.has(req.url()) || req.postDataBuffer() ||
        containsMarker(JSON.stringify(headers)) || headers.authorization || headers.cookie ||
        Object.keys(headers).some(name => name.startsWith('x-'))) {
      blocked.push('request')
      return route.abort('blockedbyclient')
    }
    if (!sizeCheck) loaded.add(req.url())
    return route.continue()
  })
  return {
    loaded: path => loaded.has(new URL(path, base).href),
    verify(expected = []) { assert.deepEqual(blocked.toSorted(), expected.toSorted(), 'Studio 連線邊界異常（內容已隱藏）') },
  }
}
