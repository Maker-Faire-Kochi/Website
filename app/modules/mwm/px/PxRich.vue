<script setup lang="ts">
/** Reads the small markup of content.ts: **bold**, *one word in colour* and [link](href). Text only, no HTML. */
const props = defineProps<{ text: string }>()
const parts = computed(() => props.text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/).filter(Boolean).map((s) => {
  const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(s)
  if (link) return { kind: 'a', text: link[1]!, href: link[2]! }
  if (s.startsWith('**')) return { kind: 'b', text: s.slice(2, -2), href: '' }
  if (s.startsWith('*')) return { kind: 'em', text: s.slice(1, -1), href: '' }
  return { kind: 't', text: s, href: '' }
}))
</script>

<template>
  <template v-for="(p, i) in parts" :key="i"><a v-if="p.kind === 'a'" :href="p.href" :rel="p.href.startsWith('http') ? 'noopener' : undefined">{{ p.text }}</a><b v-else-if="p.kind === 'b'">{{ p.text }}</b><em v-else-if="p.kind === 'em'">{{ p.text }}</em><template v-else>{{ p.text }}</template></template>
</template>
