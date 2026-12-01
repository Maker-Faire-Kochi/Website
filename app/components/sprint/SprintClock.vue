<script setup lang="ts">
import { hoverLabel as machinesLabel } from '~/three/scenes/machines/label'
import { useCountdown } from '~/composables/useCountdown'
import { machinesTarget } from '~/three/core/signal'
import { SPRINT_DEADLINE_ISO, SPRINT_DEADLINE_LABEL, SPRINT_WEEKS } from '~~/shared/sprint/constants'

const now = Date.now()
const nextRelease = SPRINT_WEEKS.find(w => new Date(w.releaseIso).getTime() > now)

const targetLabel = computed(() =>
  nextRelease
    ? `Next drop: ${nextRelease.label} (${nextRelease.releaseDateLabel})`
    : `Final submission deadline: ${SPRINT_DEADLINE_LABEL}`,
)

const targetStart = new Date(nextRelease ? nextRelease.releaseIso : SPRINT_DEADLINE_ISO)
const targetEnd = new Date(SPRINT_DEADLINE_ISO)

const { units, phase } = useCountdown(targetStart, targetEnd)

onMounted(() => {
  machinesTarget.startMs = targetStart.getTime()
  machinesTarget.endMs = targetEnd.getTime()
})

onUnmounted(() => {
  machinesTarget.startMs = null
  machinesTarget.endMs = null
})
</script>

<template>
  <section id="clock" class="field field-blue chapter-field" aria-labelledby="clock-title">
    <ThreeSceneChapter
      scene="machines"
      :hover-label="machinesLabel"
      focus="0.44 1 0 1"
      phone-focus="0 1 0 1"
      poster-version="phone-story-1"
      side="left"
      style="--chapter-ground: var(--field-blue)"
      caption="The split-flap countdown to the next challenge drop and final submission deadline."
    >
      <div class="chapter-panel field-yellow">
        <p class="label clock-eyebrow">08 · The Clock</p>
        <h2 id="clock-title" class="display-2">
          {{ nextRelease ? `${nextRelease.label} drops soon.` : 'Build to the deadline.' }}
        </h2>
        <p class="clock-target">{{ targetLabel }}</p>

        <template v-if="phase === 'upcoming'">
          <div class="visually-hidden" role="group" :aria-label="`Time remaining until ${targetLabel}`">
            <span v-for="u in units" :key="u.key">{{ u.value }} {{ u.label }} </span>
          </div>
        </template>
        <p v-else-if="phase === 'live'" class="lede clock-live">
          Submissions are open until {{ SPRINT_DEADLINE_LABEL }}.
        </p>
        <p v-else class="lede clock-live">
          The submission window for Make with Makey has closed.
        </p>
      </div>

      <div class="chapter-panel field-ink">
        <dl class="clock-fields">
          <div>
            <dt class="label">Week 0 Kickoff</dt>
            <dd>14 December 2026</dd>
          </div>
          <div>
            <dt class="label">Sprint Window</dt>
            <dd>21 December 2026 – 20 January 2027</dd>
          </div>
          <div>
            <dt class="label">Final Deadline</dt>
            <dd>{{ SPRINT_DEADLINE_LABEL }}</dd>
          </div>
        </dl>
      </div>
    </ThreeSceneChapter>
  </section>
</template>

<style scoped>
.clock-eyebrow {
  color: var(--field-blue);
  margin-bottom: 0.5rem;
}

.clock-target {
  margin-top: 1.25rem;
  font-weight: 600;
  font-size: 1.05rem;
  color: var(--pn-ink);
}

.clock-live {
  margin-top: 1.25rem;
  color: var(--color-red-cta);
}

.clock-fields {
  display: grid;
  gap: 1.4rem;
  margin: 0;
}

.clock-fields dt {
  color: var(--on-blue-label);
}

.clock-fields dd {
  margin: 0.3rem 0 0;
  font-family: var(--font-panel);
  font-size: clamp(1.15rem, 1.9vw, 1.45rem);
  line-height: 1.25;
  color: var(--field-yellow);
}
</style>
