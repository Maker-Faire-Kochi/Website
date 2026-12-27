<script setup lang="ts">
/**
 * One window of Makey OS: the kit's (white, navy stepped edge, red title bar). It comes to the front when used, and with a
 * mouse on a wide screen it can be dragged by its bar, in whole cells. The button folds it to its bar and really works.
 * The slot `top` stands on the title bar (Makey does), so it moves with the window.
 */
import { usePxSound } from '../../px/sound'
import { front } from './desk'

const props = defineProps<{ title: string, blue?: boolean, fixed?: boolean }>()
const root = ref<HTMLElement>(), z = ref(0), shut = ref(false), x = ref(0), y = ref(0), dragging = ref(false)
const { play } = usePxSound()
const lift = () => { z.value = front.value === z.value && z.value ? z.value : ++front.value }
function grab(e: PointerEvent) {
  if (props.fixed || e.button !== 0 || e.pointerType !== 'mouse' || innerWidth < 1000 || (e.target as Element).closest('button')) return
  e.preventDefault()
  const bar = e.currentTarget as HTMLElement, r = root.value!.getBoundingClientRect(), u = parseFloat(getComputedStyle(bar).getPropertyValue('--u')) || 4
  const at = { px: e.clientX, py: e.clientY + scrollY, x: x.value, y: y.value }, room = [120 - r.right, innerWidth - 120 - r.left] as const
  const snap = (v: number) => Math.round(v / u) * u
  bar.setPointerCapture(e.pointerId); dragging.value = true
  const move = (m: PointerEvent) => { x.value = at.x + snap(Math.max(room[0], Math.min(room[1], m.clientX - at.px))); y.value = at.y + snap(m.clientY + scrollY - at.py) }
  const drop = () => { dragging.value = false; bar.removeEventListener('pointermove', move); play('drop') }
  bar.addEventListener('pointermove', move)
  bar.addEventListener('lostpointercapture', drop, { once: true })
}
defineExpose({ lift })
function fold() { shut.value = !shut.value; play(shut.value ? 'drop' : 'select') }
// going to a section opens its windows and puts them back in their places
const reopen = (e: Event) => { if (root.value?.closest('section')?.id === (e as CustomEvent<string>).detail) { shut.value = false; x.value = 0; y.value = 0 } }
onMounted(() => { addEventListener('os-goto', reopen); onUnmounted(() => removeEventListener('os-goto', reopen)) })
</script>

<template>
  <div ref="root" class="os-win" :class="{ 'is-shut': shut, 'is-held': dragging, 'is-blue': blue }" :style="{ zIndex: z || undefined, transform: x || y ? `translate(${x}px, ${y}px)` : undefined }" @pointerdown="lift" @focusin="lift">
    <div v-if="$slots.top" class="os-top"><slot name="top" /></div>
    <div class="os-bar" :class="{ 'can-drag': !fixed }" @pointerdown="grab">
      <p>{{ title }}</p>
      <button type="button" class="os-fold" :aria-expanded="!shut" :aria-label="(shut ? 'Open ' : 'Minimise ') + title" @click="fold"><i /></button>
    </div>
    <div v-show="!shut" class="os-body"><slot /></div>
  </div>
</template>
