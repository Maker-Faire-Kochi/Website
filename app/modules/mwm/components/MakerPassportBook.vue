<script setup lang="ts">
import { WEEKS, type WeekId } from '~~/shared/mwm/schedule'
import type { EntryStatus, PassportStamp } from '~~/shared/mwm/types'

const props = defineProps<{
  name: string
  handle: string
  passportNumber: string
  stamps: PassportStamp[]
  milestone: number
  finisher: boolean
  helloMaker: boolean
  states?: { week: WeekId, status: EntryStatus }[]
  disqualified?: boolean
  published?: boolean
}>()
const statuses: Record<EntryStatus, string> = {
  pending_review: 'Pending review', requires_action: 'Requires action', rejected: 'Rejected', accepted: 'Accepted',
}
const weeks = computed(() => WEEKS.map(week => ({
  ...week, stamp: props.stamps.find(stamp => stamp.week === week.id),
  state: props.states?.find(state => state.week === week.id)?.status,
})))
const date = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' })
const seen = useState('mwm-stamps-pressed', () => new Set<string>())
const pressing = ref(new Set<string>())
const { state: motion } = useMotion()
onMounted(() => watchEffect(() => {
  if (motion.value !== 'running') {
    pressing.value.clear()
    return
  }
  const now = Date.now()
  for (const { entry_id, stamped_at } of props.stamps) {
    const age = now - Date.parse(stamped_at ?? '')
    if (age >= 0 && age <= 7 * 86_400_000 && !seen.value.has(entry_id)) {
      seen.value.add(entry_id)
      pressing.value.add(entry_id)
    }
  }
}))
</script>

<template>
  <section class="passport-book" aria-label="Maker passport">
    <div class="book-cover">
      <p class="label">Maker passport</p>
      <h2 class="display-2">{{ name }}</h2>
      <p>@{{ handle }} · {{ passportNumber }}</p>
      <p v-if="disqualified">Rewards are withheld while your account is disqualified.</p>
      <template v-else>
        <p>Starter badge<span v-if="helloMaker"> · Hello Maker</span></p>
        <p>{{ milestone }} of 4 challenge builds accepted<span v-if="finisher"> · Finisher</span>
          <span v-else-if="milestone >= 2"> · Sticker pack</span><span v-else-if="milestone === 1"> · Badge level up</span></p>
      </template>
    </div>
    <ol class="stamp-list">
      <li v-for="{ id, title, stamp, state } in weeks" :key="id" :class="{ stamped: stamp }">
        <span class="label" :class="{ press: stamp && pressing.has(stamp.entry_id) }"
          @animationend="stamp && pressing.delete(stamp.entry_id)">Week {{ id }} · {{ stamp ? 'Stamped' : state ? statuses[state] : 'Unstamped' }}</span>
        <div>
          <NuxtLink v-if="stamp && published" :to="`/makewithmakey/entry/${stamp.entry_id}`">{{ title }}</NuxtLink>
          <strong v-else>{{ title }}</strong>
          <p v-if="stamp?.stamped_at || stamp?.on_time" class="stamp-detail">
            <time v-if="stamp.stamped_at" :datetime="stamp.stamped_at">{{ date.format(new Date(stamp.stamped_at)) }}</time>
            <span v-if="stamp.on_time">{{ stamp.stamped_at ? ' · ' : '' }}On-time sticker</span>
          </p>
        </div>
      </li>
    </ol>
  </section>
</template>

<style scoped>
.passport-book { border: 0.125rem solid var(--pn-ink); overflow-wrap: anywhere; }
.book-cover { container-type: inline-size; background: var(--field-blue); color: var(--on-blue); padding: clamp(1rem, 3vw, 2rem); }
.book-cover .display-2 { color: var(--on-blue-display); font-size: min(var(--pn-d2), 10cqi); margin-top: 0.5rem; }
.book-cover p:last-child { margin-bottom: 0; }
.stamp-list { list-style: none; margin: 0; padding: 0; }
.stamp-list li {
  display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr); align-items: baseline;
  gap: 0.5rem; padding: 0.8rem 1rem; border-top: 0.0625rem solid var(--pn-ink);
}
.stamped { background: var(--field-yellow); }
.stamp-list a { color: var(--field-blue); }
.stamp-detail { margin: 0.25rem 0 0; font-size: 0.875rem; }
@media (prefers-reduced-motion: no-preference) {
  .press { animation: stamp-press 320ms ease-out; transform-origin: left center; }
}
@keyframes stamp-press {
  0% { opacity: 0.45; transform: scale(1.16) rotate(-3deg); }
  55% { transform: scale(0.97); }
  100% { opacity: 1; transform: scale(1); }
}
</style>
