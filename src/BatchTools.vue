<script setup lang="ts">
import { tools, type Batch, type Flag } from './studio'
defineProps<Batch>()
defineEmits<{ apply: [key: Flag, on: boolean] }>()
</script>

<template>
  <div id="bulk" aria-live="polite">
    <div class="bulkhead">整批套用</div>
    <div v-for="[id, key, label] in tools" :key="key" class="brow">
      <button type="button" class="tg" :id="'bulk-' + id" role="checkbox"
        :aria-checked="!counts[key] ? false : counts[key] === total ? true : 'mixed'"
        :aria-labelledby="'lbl-' + id" :aria-describedby="id + '-count'"
        :disabled="!total" @click="$emit('apply', key, counts[key] !== total)"><i /></button>
      <span class="btxt">
        <label class="lbl" :id="'lbl-' + id" :for="'bulk-' + id">{{ label }}</label>
        <span class="count" :id="id + '-count'">
          <template v-if="total"><b>{{ counts[key] }}</b> / {{ total }} 張</template>
          <template v-else>—</template>
        </span>
      </span>
    </div>
  </div>
</template>
