<script setup lang="ts">
import { tools, type Batch, type Flag } from './studio'
defineProps<Batch>()
defineEmits<{ apply: [key: Flag, on: boolean] }>()
</script>

<template>
  <div id="bulk" role="group" aria-labelledby="bulk-title" aria-live="polite">
    <div class="bulkhead" id="bulk-title">整批套用<span>共 {{ total }} 張可處理{{ counts.pickOn < total ? '（含未勾選）' : '' }}</span></div>
    <button v-for="[id, key, label] in tools" :key="key" type="button" class="tg"
      :id="'bulk-' + id" role="checkbox"
      :aria-checked="!counts[key] ? false : counts[key] === total ? true : 'mixed'"
      :aria-labelledby="'lbl-' + id" :aria-describedby="id + '-count'"
      :disabled="!total" @click="$emit('apply', key, counts[key] !== total)">
      <i aria-hidden="true" />
      <span class="btxt">
        <span class="lbl" :id="'lbl-' + id">{{ label }}</span>
        <span class="count" :id="id + '-count'">
          <template v-if="total"><b>{{ counts[key] }}</b> / {{ total }} 張</template>
          <template v-else>—</template>
        </span>
      </span>
    </button>
  </div>
</template>
