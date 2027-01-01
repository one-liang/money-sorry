<script setup lang="ts">
import { Monitor, Moon, Sun } from 'lucide-vue-next'
import { computed, nextTick, onUnmounted, ref, watch } from 'vue'

type Theme = 'system' | 'light' | 'dark'
const key = 'money-sorry:studio:theme'
const system = window.matchMedia('(prefers-color-scheme: dark)')
const preference = ref<Theme>('system')
try {
  const saved = localStorage.getItem(key)
  if (saved === 'light' || saved === 'dark') preference.value = saved
} catch { /* 無儲存權限時仍可在本頁切換 */ }

function apply() {
  document.documentElement.dataset.theme = preference.value === 'system'
    ? (system.matches ? 'dark' : 'light') : preference.value
}
apply()
system.addEventListener('change', apply)
onUnmounted(() => system.removeEventListener('change', apply))
watch(preference, value => {
  apply()
  try { localStorage.setItem(key, value) } catch { /* 私密瀏覽 */ }
})

const options = [
  { id: 'light', label: '淺色', icon: Sun },
  { id: 'dark', label: '暗色', icon: Moon },
  { id: 'system', label: '跟隨系統', icon: Monitor },
] as const
const current = computed(() => options.find(item => item.id === preference.value)!)
const label = computed(() => '切換顯示模式，目前為' + current.value.label)
const root = ref<HTMLElement>()
const trigger = ref<HTMLButtonElement>()
const expanded = ref(false)

async function open() {
  expanded.value = true
  await nextTick()
  root.value?.querySelector<HTMLButtonElement>('[aria-checked=true]')?.focus()
}

function dismiss() {
  expanded.value = false
  trigger.value?.focus()
}

function outside(event: Event) {
  if (!root.value?.contains(event.target as Node)) expanded.value = false
}
watch(expanded, (visible, _, cleanup) => {
  if (!visible) return
  document.addEventListener('pointerdown', outside, true)
  document.addEventListener('focusin', outside, true)
  cleanup(() => {
    document.removeEventListener('pointerdown', outside, true)
    document.removeEventListener('focusin', outside, true)
  })
})

function navigate(event: KeyboardEvent, index: number) {
  if (event.key === 'Tab' && event.shiftKey) {
    event.preventDefault()
    dismiss()
    return
  }
  const n = options.length
  const target = new Map([
    ['ArrowDown', (index + 1) % n], ['ArrowUp', (index + n - 1) % n],
    ['Home', 0], ['End', n - 1],
  ]).get(event.key)
  if (target === undefined) return
  event.preventDefault()
  root.value?.querySelectorAll<HTMLButtonElement>('[role=menuitemradio]')[target]?.focus()
}
</script>

<template>
  <div ref="root" class="theme-picker" @keydown.delete.stop @keydown.esc.stop="dismiss">
    <button id="theme" ref="trigger" type="button" :value="preference"
      aria-haspopup="menu" aria-controls="theme-menu" :aria-expanded="expanded"
      :aria-label="label" :title="label" @click="expanded ? dismiss() : open()"
      @keydown.down.prevent="open" @keydown.up.prevent="open">
      <component :is="current.icon" :size="21" aria-hidden="true" />
    </button>
    <div v-show="expanded" id="theme-menu" role="menu" aria-label="顯示模式">
      <button v-for="(item, index) in options" :key="item.id" type="button" :value="item.id"
        role="menuitemradio" :aria-checked="item.id === preference" tabindex="-1"
        @keydown="navigate($event, index)" @click="preference = item.id; dismiss()">
        <component :is="item.icon" :size="18" aria-hidden="true" />
        {{ item.label }}
      </button>
    </div>
  </div>
</template>
