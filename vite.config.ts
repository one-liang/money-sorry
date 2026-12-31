import { cpSync, mkdirSync } from 'node:fs'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  publicDir: false,
  plugins: [vue(), tailwindcss(), {
    name: 'studio-static',
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        if (ctx.path !== '/studio.html') return html
        return html.replace('<link rel="stylesheet" href="./studio-ui/studio.css">', '')
          .replace('<script src="./studio-ui/studio.js"></script>', '<script type="module" src="/src/main.ts"></script>')
      },
    },
    writeBundle() {
      // Pages 仍直接服務根目錄，只同步兩個編譯檔。發行目錄只收公開資源。
      mkdirSync('studio-ui', { recursive: true })
      for (const ext of ['css', 'js']) {
        const file = 'studio-ui/studio.' + ext
        cpSync('dist/' + file, file)
      }
      for (const path of ['.nojekyll', 'studio.html', 'studio-legacy.html', 'index.html', 'censor.html', 'lib', 'assets', 'models', 'vendor'])
        cpSync(path, 'dist/' + path, { recursive: true })
    },
  }],
  define: { 'process.env.NODE_ENV': JSON.stringify(process.env.NODE_ENV || 'production') },
  build: {
    lib: { entry: 'src/main.ts', name: 'Studio', formats: ['iife'], fileName: () => 'studio-ui/studio.js', cssFileName: 'studio-ui/studio' },
  },
})
