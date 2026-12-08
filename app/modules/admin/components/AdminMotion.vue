<script setup lang="ts">
const props = withDefaults(defineProps<{
  as?: 'section' | 'svg' | 'tbody'
  motionKey: string
  active?: boolean
}>(), { as: 'section', active: true })

const root = ref<HTMLElement | SVGElement | null>(null)
const { state: motion } = useMotion()
const seen = useState('admin-motion-entrances', () => new Set<string>())
const key = `${useRoute().path}:${props.motionKey}`
let observer: IntersectionObserver | undefined
let timer: ReturnType<typeof setTimeout> | undefined
let animated: Element[] = []

function settle() {
  observer?.disconnect()
  observer = undefined
  clearTimeout(timer)
  for (const node of animated) node.removeAttribute('data-admin-intro')
  animated = []
}

function enter() {
  const node = root.value
  if (!node || !props.active || seen.value.has(key)) return
  settle()
  seen.value.add(key)
  if (motion.value !== 'running') return
  // Snapshot the first rows. Filter changes can mount rows without animating them.
  animated = props.as === 'tbody' ? Array.from(node.children).slice(0, 12) : [node]
  for (const item of animated) item.setAttribute('data-admin-intro', '')
  // Drop the marker after the longest chart entrance, including its stagger.
  timer = setTimeout(settle, 720)
}

function observe() {
  if (!root.value || !props.active || seen.value.has(key)) return
  if (motion.value !== 'running' || typeof IntersectionObserver === 'undefined') {
    seen.value.add(key)
    return
  }
  observer = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) enter()
  })
  observer.observe(root.value)
}

onMounted(observe)
watch(() => props.active, active => {
  if (active) observe()
  else settle()
}, { flush: 'post' })
watch(motion, value => {
  if (value === 'running') return
  seen.value.add(key)
  settle()
}, { flush: 'sync' })
onBeforeUnmount(settle)
</script>

<template>
  <component :is="as" ref="root"><slot /></component>
</template>
