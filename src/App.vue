<script setup lang="ts">
import ThemeSelect from './ThemeSelect.vue'
import { computed, watch, onMounted, ref, shallowRef } from 'vue'
import { ChevronLeft, ChevronRight, ImagePlus, ListChecks, Scan } from 'lucide-vue-next'
import { Button } from './components/ui/button'
import BatchTools from './BatchTools.vue'
import DownloadButton from './DownloadButton.vue'
import type { Controller, Flag, Summary, Photo } from './studio'

const picker = ref<HTMLInputElement>()
const index = ref(-1)
const photos = shallowRef<Photo[]>([])
const active = computed(() => photos.value[index.value])
const original = ref(false)
const strip = ref<HTMLDivElement>()
watch(index, () => {
  const rail = strip.value
  const button = rail?.querySelector<HTMLButtonElement>('[aria-current=true]')
  if (rail && button) rail.scrollLeft = button.offsetLeft - (rail.clientWidth - button.offsetWidth) / 2
}, { flush: 'post' })
watch(() => active.value?.url, () => { original.value = false })
function toggle(tool: 'frame' | 'censor') {
  original.value = false
  controller.toggle(tool)
}
const local = location.protocol === 'file:'
const state = shallowRef<Summary>({
  total: 0, ready: 0, length: 0, masked: 0, busy: false, detecting: false, importing: false,
  counts: { pickOn: 0, frameOn: 0, censorOn: 0, fitOn: 0 },
})
let controller: Controller
onMounted(() => {
  controller = window.startStudio(summary => { state.value = summary }, (i, list) => {
    index.value = i
    photos.value = list
  })
})
function apply(key: Flag, on: boolean) {
  controller.bulkSet(key, on)
}
</script>

<template>
  <div class="wrap" :class="{ loaded: state.length }">
    <header class="flex items-center gap-3">
      <h1>STUDIO <span aria-hidden="true">/</span> <strong>遮罩＋套框</strong></h1>
      <button id="switch-version" type="button" data-target="legacy">切換舊版</button>
      <ThemeSelect />
    </header>
  <div id="protocol-gate">
    <strong>這個頁面沒辦法用雙擊開啟</strong>
    <p>偵測模型有 12MB，瀏覽器在 <code>file://</code> 下會把每個本機檔案當成獨立來源，擋掉模型與外框的載入。請改用本機 server：</p>
    <p>在專案資料夾執行 <code>serve.cmd</code>，或手動跑 <code>npx serve .</code>，然後開 <code>http://localhost:3000/studio.html</code>。</p>
    <p style="color:var(--muted)">只想套框而且不想開 server 的話，<code>index.html</code> 仍然可以直接雙擊使用。</p>
  </div>

  <div id="model-bar" role="status">
    <span class="dot"></span>
    <span id="model-msg">正在載入偵測模型…</span>
    <span id="model-progress"><i></i></span>
    <span id="model-pct"></span>
  </div>

  <main class="grid">

    <!-- 左欄一張卡＝一個功能群組。原本五個群組擠在同一張大卡裡，分隔線
         時有時無，看起來是混在一起的一片 -->
    <div id="main">

      <div class="panel">
        <h2>選擇照片</h2>
        <button type="button" id="drop" :disabled="local" @click="picker?.click()">
          <ImagePlus aria-hidden="true" :size="30" />
          <strong>{{ state.length ? '追加照片' : '選擇檔案或拖曳照片到這裡' }}</strong>
          <small>可多選 · JPG、PNG、WebP</small>
        </button>
        <input ref="picker" id="picker" type="file" accept="image/*" multiple aria-label="選擇照片">
      </div>
      <!-- 匯入不是另一條入列路徑：拿到的圖片包成 File 之後走的是跟選檔
           完全相同的 accept()，所以一鍵套框、一鍵遮罩、排序、命名、序號
           全部原樣適用，不需要為網路來源多開任何分支 -->
      <div class="panel" id="import">
        <h2>從 JANコード 匯入 amiami 商品</h2>
        <div class="improw">
          <input id="jan" type="text" inputmode="numeric" placeholder="例如 4570232591424"
                 autocomplete="off" spellcheck="false" aria-label="JANコード" aria-describedby="jan-network">
          <!-- 進度長在按鈕上：按鈕的位置與尺寸本來就固定，忙不忙都不會推到
               任何東西。獨立的進度條不管藏得多好，出現的那一刻都會把下面頂開 -->
          <button type="button" id="imp-go" aria-describedby="jan-network" class="btn-amber">
            <span class="spin" aria-hidden="true"></span>
            <span class="t">匯入</span>
            <i class="ip" aria-hidden="true"></i>
          </button>
        </div>
        <!-- 這一行本來就預留了高度，寫什麼都不位移 -->
        <div id="imp-status" aria-live="polite">
          <div id="imp-msg"></div>
          <p id="jan-network">對外查詢僅傳送 JAN、商品編號與公開網址。</p>
        </div>
        <div id="imp-picks" hidden></div>
      </div>

      <!-- 匯入到的商品名稱放在這裡而不是匯入區：「用這個命名」寫的就是正
           下方那個 #oname，因果因此在畫面上看得見 -->
      <div class="panel" id="card-output" hidden>
        <h2>輸出設定</h2>
        <div id="imp-name" hidden>
          <div class="k">匯入的商品名稱</div>
          <div class="r">
            <span class="t"></span>
            <button type="button" id="use-name" class="btn-amber">用這個命名</button>
          </div>
        </div>
        <div id="naming">
          <label for="oname">輸出命名（留白就沿用原檔名）</label>
          <input id="oname" type="text" placeholder="例如：新品" autocomplete="off" spellcheck="false">
        </div>
      </div>

      <div class="panel" id="card-list" tabindex="-1" hidden>
        <h2>
          <span>照片清單</span>
          <small class="selection">{{ state.counts.pickOn }} / {{ state.total }}</small>
          <span id="summary">預覽第 {{ index + 1 }} 張</span>
          <a id="mini" href="#side">看預覽 ↓</a>
        </h2>

        <BatchTools :counts="state.counts" :total="state.total" @apply="apply" />

        <div class="queue-actions">
          <span id="hint">勾選才編號 · 點圖預覽 · 點把手可上移或下移</span>
          <button type="button" id="clear" disabled>
            <svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            <span id="clear-text">清空</span>
          </button>
          <button type="button" id="clear-cancel" hidden>取消</button>
        </div>
        <div class="queue-head" aria-hidden="true">
          <span class="download-label">下載</span><span class="order-label">序號</span>
          <span>照片</span><span>檔案資訊</span>
          <span class="tool-labels"><span>套框</span><span>遮罩</span><span>完整</span></span>
          <span>排序</span>
        </div>
        <span id="order-result" class="sr-only" role="status"></span>
        <dialog id="move-photo" aria-labelledby="move-title">
          <h2 id="move-title">調整順序</h2>
          <p id="move-name"></p>
          <p id="move-position" role="status"></p>
          <form method="dialog">
            <button type="button" id="move-up">↑ 上移</button>
            <button type="button" id="move-down">↓ 下移</button>
            <button type="submit">完成</button>
          </form>
        </dialog>
        <!-- 每列包含可獨立操作的按鈕，保留群組內的控制項語意。 -->
        <ul id="list" aria-label="照片清單"></ul>
      </div>

    </div>

    <!-- id 是給 sticky 用的：整個右欄要在左邊長清單捲動時留在視野裡 -->
    <div id="side" tabindex="-1">
      <div class="panel">
        <div v-if="photos.length > 1" ref="strip" class="strip" role="group" aria-label="快速選圖">
          <button v-for="(photo, i) in photos" :key="photo.url" type="button"
            :aria-current="i === index" :aria-label="'預覽 ' + photo.name"
            @click="controller.step(i - index)">
            <img :src="photo.url" alt="" loading="lazy">
            <span>{{ i === index ? '▶ ' : '' }}{{ i + 1 }}</span>
          </button>
        </div>
        <h2>預覽與調整
          <span class="fill"></span>
          <!-- 到達首尾時保留鍵盤焦點，事件本身也必須拒絕越界。 -->
          <template v-if="state.length">
            <Button size="icon" variant="ghost" aria-label="上一張" :aria-disabled="index <= 0" @click="index > 0 && controller.step(-1)"><ChevronLeft /></Button>
            <span class="tabular-nums text-sm" aria-live="polite">{{ index + 1 }} / {{ state.length }}</span>
            <Button size="icon" variant="ghost" aria-label="下一張" :aria-disabled="index + 1 >= state.length" @click="index + 1 < state.length && controller.step(1)"><ChevronRight /></Button>
          </template>
        </h2>

        <div id="modes" v-show="!original">
          <button type="button" id="mode-censor" aria-pressed="true">編輯遮罩</button>
          <button type="button" id="mode-frame" aria-pressed="false">調整構圖</button>
        </div>

        <!-- 縮放列保留在舞台內，視覺上排在圖下方，避免遮住品牌外框。 -->
        <figure id="fig" :class="{ comparing: original }">
          <img v-if="original && active" class="original" :src="active.url" :alt="active.name + ' 未加工原圖'">
          <div id="stage" :inert="original" role="group" aria-label="照片預覽，方向鍵移動構圖或遮罩，Enter 切換遮罩，Shift 加方向鍵調整遮罩大小">
            <div id="pview">
              <!-- 初始給 1x1 透明 GIF：空 src 會讓瀏覽器嘗試載入頁面自身 -->
              <img id="pphoto" alt="商品照" draggable="false" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7">
              <canvas id="pboxes"></canvas>
              <img id="pframe" alt="外框" draggable="false" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7">
              <div id="cropline"></div>
            </div>
            <div class="hint" v-show="state.length" role="status"></div>
            <div v-if="!state.length" class="empty">
              <svg width="156" height="120" viewBox="0 0 156 120" fill="none" aria-hidden="true">
                <g stroke="#58351d" stroke-width="2.5" stroke-linejoin="round">
                  <rect x="19" y="23" width="91" height="76" rx="7" transform="rotate(-12 19 23)" fill="#ffbf37"/>
                  <g transform="rotate(7 90 65)">
                    <rect x="41" y="24" width="96" height="82" rx="7" fill="white"/>
                    <path fill="#ffedbf" d="M51 34h76v55H51z"/>
                    <circle cx="107" cy="49" r="7" fill="#ffbd30"/>
                    <path fill="#f8b62a" d="M51 75l21-23 20 21 11-10 24 21v5H51z"/>
                    <path d="M80 98h18" stroke-linecap="round"/>
                  </g>
                </g>
              </svg>
              <strong>尚未選擇照片</strong>
              <span>加入照片後，在這裡調整構圖與遮罩</span>
            </div>
            <span id="offtag" hidden>不下載</span>
            <div id="zoombar">
              <button type="button" class="zb" id="zout" title="縮小照片" aria-label="縮小照片"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" x2="16.65" y1="21" y2="16.65"/><line x1="8" x2="14" y1="11" y2="11"/></svg></button>
              <button type="button" class="zb lvl" id="zlevel" title="回到自動裁切" aria-label="回到自動裁切">100%</button>
              <button type="button" class="zb" id="zin" title="放大照片" aria-label="放大照片"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" x2="16.65" y1="21" y2="16.65"/><line x1="11" x2="11" y1="8" y2="14"/><line x1="8" x2="14" y1="11" y2="11"/></svg></button>
            </div>
          </div>
          <figcaption id="pname" v-show="!original"></figcaption>
          <span v-if="original" class="original-label" role="status">原圖 · 未套框及遮罩，下載設定不變</span>
        </figure>

        <!-- 中性讀數（幾個遮罩、遮蓋多少）留在 #detail；需要人動手的警示
             另外走 #alert，兩者用不同強度說話 -->
        <div v-if="active?.ready" class="quick" role="group" aria-label="目前照片">
          <Button id="compare" variant="outline" :aria-pressed="original" @click="original = !original">{{ original ? '回到預覽' : '查看原圖' }}</Button>
          <Button id="quick-frame" variant="outline" :aria-pressed="active.frame" @click="toggle('frame')">套框</Button>
          <Button id="quick-censor" variant="outline" :aria-pressed="active.censor" @click="toggle('censor')">遮罩</Button>
        </div>
        <div id="mask-tools" v-show="!original" hidden>
          <button id="add-mask" type="button">新增遮罩</button>
          <button id="remove-mask" type="button" disabled>刪除選取的遮罩</button>
        </div>
        <div id="detail" aria-live="polite"></div>
        <div role="alert" id="alert" hidden></div>

        <DownloadButton :length="state.length" :total="state.total" :masked="state.masked"
          :ready="state.ready" :busy="state.busy" :detecting="state.detecting" :importing="state.importing" @click="controller.save()" />
        <!-- aria-live：漏遮警告、失敗訊息與復原提示都走這裡，不能只有視覺 -->
        <div id="statusbar" aria-live="polite">
          <span id="status"></span>
          <button type="button" id="undo" hidden>復原</button>
        </div>
      </div>

      <!-- 匯入來的規格，唯一的落點：看得到、複製得走。不進 ZIP -->
      <div class="panel" id="expanel" hidden>
        <div class="exphead">
          <button type="button" id="exp-copy">複製全部</button>
        </div>
        <div id="exp-body"></div>
      </div>
    </div>

  </main>

    <div class="jump" v-if="state.length">
      <a href="#card-list"><ListChecks :size="18"/>照片清單</a>
      <a href="#side"><Scan :size="18"/>預覽與下載</a>
    </div>
  </div>
</template>
