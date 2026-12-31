// 對兩種解析度各回傳同一個候選。紅色圖有框，藍色圖無框。
// 不把檔名、DOM、勾選狀態或預期計數餵給 fixture。
function installFixture() {
  window.ort = {
    env: { wasm: {} },
    Tensor: class {
      constructor(type, data, dims) { Object.assign(this, { type, data, dims }) }
    },
    InferenceSession: {
      async create() {
        return {
          outputNames: ['output'],
          async run({ images }) {
            const res = images.dims[2]
            if (![320, 640].includes(res)) throw new Error('非預期的輸入尺寸')
            const data = new Float32Array(22)
            data.set([res / 2, res / 2, res / 5, res / 5])
            data[4] = images.data[0] > images.data[2 * res * res] ? .95 : 0
            return { output: { dims: [1, 22, 1], data } }
          },
        }
      },
    },
  }
}

// 限同一個測試伺服器的模型與 runtime，其他請求仍由原測試處理。
export async function mockDetector(page, base) {
  await page.route(base + 'vendor/ort.wasm.min.js', route =>
    route.fulfill({ contentType: 'text/javascript', body: '(' + installFixture.toString() + ')()' }))
  for (const asset of ['vendor/ort-wasm-simd-threaded.wasm', 'models/320n.onnx']) {
    await page.route(base + asset, route => route.fulfill({ body: 'mock' }))
  }
}
