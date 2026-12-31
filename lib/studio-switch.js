// 兩版只共用導覽。不複製 File、遮罩、JAN 或命名，不在網址附帶工作內容。
document.addEventListener("DOMContentLoaded", () => {
  const button = document.getElementById('switch-version')
  if (!button) return
  const legacy = button.dataset.target === 'legacy'
  const target = legacy ? './studio-legacy.html' : './studio.html'
  const label = legacy ? '切換舊版' : '切換新版'
  const hasWork = () => Boolean(
    document.querySelector('#list li, #imp-go.busy, #imp-picks:not([hidden]), #imp-name:not([hidden]), #expanel:not([hidden])') ||
    document.getElementById('jan').value || document.getElementById('oname').value
  )

  let confirmed = false
  window.addEventListener('beforeunload', event => {
    if (confirmed || !hasWork()) return
    event.preventDefault()
    event.returnValue = true
  })
  window.addEventListener('pageshow', () => { confirmed = false })

  const dialog = document.createElement('dialog')
  dialog.id = 'version-dialog'
  dialog.setAttribute('aria-labelledby', 'version-heading')
  dialog.setAttribute('aria-describedby', 'version-warning')
  dialog.innerHTML = `
    <h2 id="version-heading">要離開目前的工作台嗎？</h2>
    <p id="version-warning">切換會清除目前的照片、構圖、遮罩、JAN 與輸出命名。未下載的編輯成果將無法復原。要保留成果，請先取消並下載。</p>
    <div><button type="button" autofocus>取消</button>
    <button type="button" class="leave">清除並${label}</button></div>`
  document.body.append(dialog)
  // 不讓對話框中的 Delete、Backspace、Esc 修改背景的遮罩或清空確認狀態。
  dialog.addEventListener('keydown', event => event.stopPropagation())
  dialog.querySelector('button').onclick = () => dialog.close()
  dialog.addEventListener('close', () => button.focus({ preventScroll: true }))
  dialog.querySelector('.leave').onclick = () => {
    confirmed = true
    dialog.close()
    location.assign(target)
  }
  button.onclick = () => {
    if (hasWork()) dialog.showModal()
    else location.assign(target)
  }
}, { once: true })
