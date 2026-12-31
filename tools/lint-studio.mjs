// 同時檢查 Studio 留在 HTML 內、由靜態伺服器直接送出的 classic script。
import { readFileSync } from 'node:fs'
import { ESLint } from 'eslint'

const eslint = new ESLint()
const html = readFileSync('studio.html', 'utf8')
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
if (!scripts.length) throw new Error('找不到 Studio 程式')
for (const { index, 1: source } of scripts) {
  const prefix = '\n'.repeat(html.slice(0, index).split('\n').length - 1)
  const results = await eslint.lintText(prefix + source, { filePath: 'studio.js' })
  if (results.some(result => result.errorCount)) process.exitCode = 1
  console.log((await eslint.loadFormatter()).format(results))
}
