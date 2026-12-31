<script setup lang="ts">
import ThemeSelect from './ThemeSelect.vue'
import { computed, watch, onMounted, ref, shallowRef } from 'vue'
import { ChevronLeft, ChevronRight, ImagePlus, ListChecks, Scan, ShieldCheck, Aperture } from 'lucide-vue-next'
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
      <Aperture class="brand" aria-hidden="true" />
      <h1>錢錢抱歉<span>STUDIO / 遮罩＋套框</span></h1>
      <span class="privacy ml-auto flex items-center gap-2"><ShieldCheck :size="18"/>照片只在本機處理</span>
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
                 autocomplete="off" spellcheck="false" aria-label="JANコード">
          <!-- 進度長在按鈕上：按鈕的位置與尺寸本來就固定，忙不忙都不會推到
               任何東西。獨立的進度條不管藏得多好，出現的那一刻都會把下面頂開 -->
          <button type="button" id="imp-go" class="btn-amber">
            <span class="spin" aria-hidden="true"></span>
            <span class="t">匯入</span>
            <i class="ip" aria-hidden="true"></i>
          </button>
        </div>
        <!-- 這一行本來就預留了高度，寫什麼都不位移 -->
        <div id="imp-status" aria-live="polite">
          <div id="imp-msg"></div>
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
          <input id="oname" type="text" placeholder="例如：錢錢抱歉" autocomplete="off" spellcheck="false">
        </div>
      </div>

      <!-- 清空歸在這張卡的標題列：它清掉的就是這張卡的內容 -->
      <div class="panel" id="card-list" tabindex="-1" hidden>
        <h2><span>照片清單</span><small class="selection">{{ state.counts.pickOn }} / {{ state.total }}</small><span class="fill"></span>
          <button type="button" id="clear" disabled>
            <svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            <span id="clear-text">清空</span>
          </button>
          <button type="button" id="clear-cancel" hidden>取消</button>
        </h2>

        <BatchTools :counts="state.counts" :total="state.total" @apply="apply" />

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
            <span>{{ i === index ? '✓ ' : '' }}{{ i + 1 }}</span>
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

  <details class="notes">
    <summary>使用說明與注意事項</summary>

    <ul>
      <li>每張照片有<b>套框</b>與<b>遮罩</b>兩個開關，可以逐張決定。四種組合的輸出：</li>
    </ul>
    <table>
      <thead><tr><th>套框</th><th>遮罩</th><th>輸出</th></tr></thead>
      <tbody>
      <tr><td>關</td><td>關</td><td>原始檔案原樣轉存，副檔名跟著原圖（不重新編碼）</td></tr>
      <tr><td>關</td><td>開</td><td>原尺寸 ＋ 黑色遮罩</td></tr>
      <tr><td>開</td><td>關</td><td>1000×1000 ＋ 外框</td></tr>
      <tr><td>開</td><td>開</td><td>1000×1000 ＋ 黑色遮罩 ＋ 外框</td></tr>
      </tbody>
    </table>

    <ul>
      <li>兩個都開時，預覽有<b>兩個模式</b>：「編輯遮罩」看完整原圖，「調整構圖」看實際輸出。遮罩一定要在<b>完整原圖</b>下確認——只在裁切後的畫面裡看過就把構圖拉遠，原本在畫面外沒遮到的部位會跑進輸出。</li>
      <li><b>編輯遮罩</b>模式：可按「新增遮罩」或在圖上<b>拖曳</b>新增遮罩。預覽聚焦時用 Enter 切換遮罩、方向鍵移動，按住 Shift 搭配方向鍵調整大小 · <b>點方塊</b>選取後可拖動 · <b>拉邊角的白點</b>調整大小 · 選取後按 <kbd>Delete</kbd> 刪除。虛線黃框是<b>推算</b>的遮罩，位置不對就刪掉。畫面外的暗區<b>會被套框裁掉</b>，但落在那裡的部位仍要遮——構圖隨時可能再拉遠。</li>
      <li><b>調整構圖</b>模式：<b>外框固定不動</b>，拖曳框裡的照片調位置 · <b>滾輪／捏合</b>縮放 · <b>雙擊</b>回到自動裁切。這個模式看到的就是輸出，而遮罩在這裡是<b>唯讀</b>的，要改請切回「編輯遮罩」。</li>
      <li>一鍵區的<b>計數就是目前狀態</b>：全部開時開關為開啟、全部關時為關閉、混合時圓鈕停在中間。按下去一律是「全部開啟」，只有在已經全部開啟時才會變成「全部關閉」。「含遮罩」只算<b>真的會畫上遮罩</b>的——開了開關卻一個部位都沒抓到的那張不算，該列會標上紅色的<b>「未偵測」</b>，預覽區也會出示警示。</li>
      <li>要留意<b>「全部遮罩」的關閉</b>——它一次撤掉整批的遮罩。按下後狀態列會出現<b>「復原」</b>，復原只是把開關寫回去，已偵測的框都還在，不會重跑偵測。<b>下載按鈕也一直寫著含遮罩的張數</b>，按下之前請看一眼。</li>
      <li><b>輸出命名</b>留白就沿用原檔名；填了之後 ZIP、資料夾與每個檔案都用這個名字，檔案依清單順序編號。ZIP 一律開一層資料夾。</li>
      <li>每一列最左邊的<b>核取方塊</b>決定這張要不要下載，預設全部都要。取消的那些會淡化、序號變成「–」，也<b>不佔序號</b>——其餘的會連號重排。選到一張沒勾的，預覽區的照片會整張淡化並掛上「不下載」。一鍵區的「全部下載」可以一次全選或全不選。</li>
      <li>一鍵區的<b>分母固定是「所有能處理的照片」</b>，不會跟著勾選縮。所以你可以先把套框、遮罩整批調好，再回頭決定這次要帶哪幾張；<b>下載按鈕上的張數</b>才是實際會輸出的數量。</li>
      <li>核取方塊右邊的<b>六點把手</b>可以上下拖曳排序，把手聚焦後按 <kbd>↑</kbd><kbd>↓</kbd> 也能移動；再右邊的<b>數字就是輸出順序</b>，會即時跟著跳。</li>
      <li>再次選檔是<b>加在後面</b>，不會清掉已經調好的東西。要重來請用右上角的「清空」——它會先要你確認，不會自己逾時，按 <kbd>Esc</kbd> 或「取消」都能退出。</li>
      <li>本工具遮的是<b>解剖部位</b>，不判斷「這張圖違不違規」，也不保證通過任何平台的審核。</li>
      <li>胸部偵測相當穩定，<b>私處是最弱的一環</b>（實測召回約一半），請務必逐張確認。</li>
      <li>左邊可以貼 <b>JANコード</b> 從 amiami 匯入商品圖與說明。匯入會經過 <code>r.jina.ai</code>、<code>images.weserv.nl</code> 與本站的查詢服務（Cloudflare）——<b>送出的只有這個 JAN 與 amiami 的公開網址，你自己的照片不會被送出</b>。amiami 的圖片不發 CORS 標頭也擋一般請求，不經代理就拿不到位元組，畫到畫布上還會讓輸出直接失敗。</li>
      <li><b>預設查 amiami.jp，取不到或查無時依序改試 amiami.com 英文站、中文站</b>（商品代碼三站共用；只在 amiami.com 上架的商品也找得到）。就算是在備援站搜到的，擷取商品頁時仍會先回 amiami.jp 拿日文原文規格。規格只能從備援站取得時（英文），以<b>內建用語對照表</b>逐行轉成 amiami.jp 的寫法並標明來源；<b>對不上的行保留英文、以底色標出</b>，不做機器翻譯——錯的日文貼上架比英文更糟。英文原文可展開對照。</li>
      <li><b>失敗訊息會寫明是哪一站、哪一步</b>。遇到 amiami 的 Cloudflare 驗證頁會短暫重抓一次，仍不行就換站；三站都不行時會逐站列出原因。代理服務本身限流時直接停止、不換站——換站也是打同一個代理。</li>
      <li>查 amiami.com 的次數有上限，太頻繁或當天用完時會<b>寫明多久後再試</b>；若訊息請你通知網站管理者，把整句話傳過去就好。</li>
      <li>匯入到的<b>商品說明</b>會顯示在右欄，只取商品頁的<b>製品仕様</b>那一段（解説不取），可以「複製全部」。來自 amiami.jp 的文字是<b>原樣日文</b>，不改動；它只出現在畫面上，<b>不會被打包進 ZIP</b>。</li>
      <li>照片全程在瀏覽器內處理，<b>你的照片不會上傳到任何地方</b>；只有 JAN 匯入會對外發出請求，而且送出的不含任何照片。完全不用匯入的話，全程不會有任何對外連線。</li>
      <li>iPhone 的 HEIC 檔請用 <b>Safari</b> 開啟本頁，Chrome 無法解碼。</li>
    </ul>
  </details>

    <div class="jump" v-if="state.length">
      <a href="#card-list"><ListChecks :size="18"/>照片清單</a>
      <a href="#side"><Scan :size="18"/>預覽與下載</a>
    </div>
  </div>
</template>
