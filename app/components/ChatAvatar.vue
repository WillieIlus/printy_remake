<script setup lang="ts">
// `online` is left undefined when the API does not say. No dot is shown then.
const props = defineProps<{ name?: string; src?: string; online?: boolean; size?: number }>()
const broken = ref(false)
watch(() => props.src, () => { broken.value = false })
const TINTS = ['#8fd0f5', '#ffc46b', '#a6dcae', '#f5a3bd', '#c4a5f7', '#c9ced9']
const tint = computed(() => TINTS[[...(props.name || '')].reduce((n, c) => n + c.charCodeAt(0), 0) % TINTS.length])
</script>
<template>
  <span class="chat-avatar" :style="{ width: `${size || 44}px`, height: `${size || 44}px`, fontSize: `${(size || 44) / 3}px`, background: tint }">
    <img v-if="src && !broken" :src="fileUrl(src)" alt="" @error="broken = true">
    <template v-else>{{ initials(name) }}</template>
    <span v-if="online" class="chat-online" title="Online"><span class="sr-only">Online</span></span>
  </span>
</template>
