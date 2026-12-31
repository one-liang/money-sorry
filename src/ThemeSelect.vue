<script setup lang="ts">
import { onUnmounted, ref, watch } from 'vue'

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
</script>

<template>
  <select id="theme" v-model="preference" aria-label="顯示模式">
    <option value="system">跟隨系統</option>
    <option value="light">淺色</option>
    <option value="dark">暗色</option>
  </select>
</template>
