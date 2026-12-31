<script setup lang="ts">
import { computed } from 'vue'
import { Download } from 'lucide-vue-next'
import { Button } from './components/ui/button'
import type { Summary } from './studio'
const props = defineProps<Omit<Summary, 'counts'>>()
const label = computed(() => {
  if (!props.length) return '選擇照片'
  if (props.importing) return '匯入中…'
  if (props.detecting) return '偵測中…'
  if (props.busy) return '輸出中…'
  if (!props.ready) return props.total ? '未勾選任何照片' : '沒有可輸出的照片'
  const action = props.ready > 1 ? '打包下載' : '下載'
  const tail = props.masked ? `（${props.masked} 張含遮罩）` : ''
  return `${action} ${props.ready} 張${tail}`
})
</script>

<template>
  <Button id="go" type="button" :disabled="busy || detecting || importing || !ready">
    <Download aria-hidden="true" />{{ label }}
  </Button>
</template>
