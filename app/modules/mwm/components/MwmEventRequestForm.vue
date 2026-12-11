<script setup lang="ts">
/**
 * Anyone may ask to host a Make with Makey event: no sign-in. The same validator the
 * server runs (`shared/mwm/events.ts`) gives instant errors; the server stays the judge.
 */
import { computed, nextTick, reactive, ref } from 'vue'
import InterestField from '~/modules/interest/components/InterestField.vue'
import InterestSection from '~/modules/interest/components/InterestSection.vue'
import { EVENT_MAX, EVENT_TYPES, validateEventRequest } from '~~/shared/mwm/events'
import { KERALA_DISTRICTS } from '~~/shared/mwm/places'
import MwmMakey from './MwmMakey.vue'

const form = reactive({
  org_name: '', org_description: '', org_website: '',
  contact_name: '', contact_email: '', contact_phone: '',
  title: '', event_type: '', description: '',
  starts_local: '', ends_local: '', expected_attendees: '' as number | '',
  venue_name: '', address: '', district: '', maps_url: '',
  website: '',
})

// "Host an event here" on the community map passes ?district=.
const askedDistrict = useRoute().query.district
if (typeof askedDistrict === 'string' && (KERALA_DISTRICTS as readonly string[]).includes(askedDistrict)) form.district = askedDistrict

// Progress: a section counts as done once its required answers are in (the validator still judges them).
const filled = (...values: (string | number)[]) => values.every(v => String(v).trim() !== '')
const sections = computed(() => [
  { id: 'org', label: 'Organisation', done: filled(form.org_name, form.org_description) },
  { id: 'contact', label: 'Contact', done: filled(form.contact_name, form.contact_phone) && /\S@\S+\.\S/.test(form.contact_email) },
  { id: 'event', label: 'Event', done: filled(form.title, form.event_type, form.description, form.starts_local, form.ends_local, form.expected_attendees) },
  { id: 'venue', label: 'Venue', done: filled(form.venue_name, form.address, form.district) },
])
const doneCount = computed(() => sections.value.filter(s => s.done).length)
const done = computed(() => Object.fromEntries(sections.value.map(s => [s.id, s.done || undefined])))

const errors = ref<string[]>([])
const attempt = ref(0)
const tried = ref(false)
const formEl = ref<HTMLFormElement | null>(null)
const sending = ref(false)
const sent = ref(false)
const errorBox = ref<HTMLElement | null>(null)
const thanks = ref<HTMLElement | null>(null)

async function show(list: string[]) {
  errors.value = list
  attempt.value++
  await nextTick()
  errorBox.value?.focus()
}

/** Each field the browser also finds invalid shakes once (CSS, transform only, motion-gated). */
function shakeInvalid() {
  tried.value = true
  for (const control of formEl.value?.querySelectorAll(':invalid') ?? []) {
    const field = control.closest<HTMLElement>('.at-field, .mwm-fieldset')
    if (!field || field.classList.contains('req-shake')) continue
    field.classList.add('req-shake')
    field.addEventListener('animationend', () => field.classList.remove('req-shake'), { once: true })
    setTimeout(() => field.classList.remove('req-shake'), 600)
  }
}

async function onSubmit() {
  if (sending.value) return
  const body = { ...form, expected_attendees: form.expected_attendees === '' ? undefined : form.expected_attendees }
  const check = validateEventRequest(body)
  if (!check.ok) {
    shakeInvalid()
    return show(check.errors)
  }

  errors.value = []
  sending.value = true
  try {
    await $fetch('/api/mwm/events', { method: 'POST', body })
    sent.value = true
    await nextTick()
    thanks.value?.focus()
  } catch (err) {
    const e = err as { statusCode?: number, data?: { errors?: string[] } }
    if (e.statusCode === 400 && e.data?.errors?.length) await show(e.data.errors)
    else if (e.statusCode === 429) await show(['Too many requests from this connection. Wait a few minutes and try again.'])
    else if (e.statusCode === 403) await show(['This request was refused. Reload the page and try again.'])
    else await show(['Could not send your request. Check your connection and try again.'])
  } finally {
    sending.value = false
  }
}
</script>

<template>
  <section class="at-shell req-sheet" aria-labelledby="req-title">
    <header class="field field-yellow at-hero req-hero">
      <div class="wrap at-hero-in">
        <div class="at-title-box">
          <NuxtLink to="/makewithmakey" class="req-back"><span aria-hidden="true">←</span> Make with Makey</NuxtLink>
          <h1 id="req-title" class="display at-title">Host an event</h1>
        </div>
        <p class="lede at-lede">
          Run a build day, workshop or meetup for Make with Makey. Organizers review every request before it is listed.
        </p>
      </div>
    </header>

    <div class="field field-paper at-body">
      <div class="wrap">
        <div v-if="sent" class="req-thanks">
          <div ref="thanks" class="field-blue at-thanks req-thanks-panel" role="status" tabindex="-1">
            <span class="req-stamp" aria-hidden="true">Received</span>
            <h2 class="thanks-title">Request received</h2>
            <p>We'll email you once an organizer reviews it.</p>
            <NuxtLink to="/makewithmakey#events" class="key">Back to Make with Makey</NuxtLink>
          </div>
          <MwmMakey scene="mwm-stamp" class="req-thanks-makey" />
        </div>

        <form v-else ref="formEl" novalidate data-clarity-mask="true" :class="{ 'req-tried': tried }" @submit.prevent="onSubmit">
          <!-- honeypot -->
          <div class="at-hp" aria-hidden="true">
            <label for="req-website">Website</label>
            <input id="req-website" v-model="form.website" type="text" name="website" tabindex="-1" autocomplete="off" />
          </div>

          <div class="req-rail">
            <p class="req-rail-count">{{ doneCount }} of {{ sections.length }} sections ready</p>
            <ol class="req-rail-list" role="list">
              <li v-for="(sec, i) in sections" :key="sec.id" class="req-rail-step" :class="{ 'is-done': sec.done }">
                <span class="req-rail-n" aria-hidden="true">{{ String(i + 1).padStart(2, '0') }}</span>
                <span class="req-rail-label">{{ sec.label }}<span class="visually-hidden">{{ sec.done ? ': ready' : ': to do' }}</span></span>
                <span class="req-rail-track" aria-hidden="true"><span class="req-rail-fill" /></span>
              </li>
            </ol>
          </div>

          <InterestSection title="1. Organisation" class="req-sec" :data-done="done.org">
            <InterestField label="Organisation name" required html-for="req-org">
              <input id="req-org" v-model="form.org_name" :maxlength="EVENT_MAX.orgName" class="at-input" type="text"
                autocomplete="organization" required />
            </InterestField>
            <InterestField label="About the organisation" hint="Who you are and what you make or teach." required html-for="req-org-about">
              <textarea id="req-org-about" v-model="form.org_description" :maxlength="EVENT_MAX.orgDescription"
                class="at-textarea" rows="4" required />
            </InterestField>
            <InterestField label="Website" hint="Optional. An https link." html-for="req-org-site">
              <input id="req-org-site" v-model="form.org_website" :maxlength="EVENT_MAX.url" class="at-input" type="url"
                inputmode="url" autocomplete="url" placeholder="https://" />
            </InterestField>
          </InterestSection>

          <InterestSection title="2. Contact" class="req-sec" :data-done="done.contact" subtitle="Only organizers see your contact details.">
            <InterestField label="Your name" required html-for="req-name">
              <input id="req-name" v-model="form.contact_name" :maxlength="EVENT_MAX.contactName" class="at-input" type="text"
                autocomplete="name" required />
            </InterestField>
            <InterestField label="Email" required html-for="req-email">
              <input id="req-email" v-model="form.contact_email" :maxlength="EVENT_MAX.email" class="at-input" type="email"
                autocomplete="email" required />
            </InterestField>
            <InterestField label="Phone" required html-for="req-phone">
              <input id="req-phone" v-model="form.contact_phone" maxlength="20" class="at-input" type="tel"
                autocomplete="tel" required />
            </InterestField>
          </InterestSection>

          <InterestSection title="3. Event" class="req-sec" :data-done="done.event">
            <InterestField label="Event title" required html-for="req-title-input">
              <input id="req-title-input" v-model="form.title" :maxlength="EVENT_MAX.title" class="at-input" type="text" required />
            </InterestField>
            <fieldset class="mwm-fieldset">
              <legend class="at-legend">Type<span class="at-req" aria-hidden="true">*</span></legend>
              <div class="at-choices">
                <label v-for="t in EVENT_TYPES" :key="t.value" class="at-choice">
                  <input v-model="form.event_type" type="radio" name="event_type" :value="t.value" required />
                  <span>{{ t.label }}</span>
                </label>
              </div>
            </fieldset>
            <InterestField label="What will people do?" required html-for="req-about">
              <textarea id="req-about" v-model="form.description" :maxlength="EVENT_MAX.description"
                class="at-textarea" rows="5" required />
            </InterestField>
            <InterestField label="Starts" hint="India time (IST)." required html-for="req-start">
              <input id="req-start" v-model="form.starts_local" class="at-input" type="datetime-local" required />
            </InterestField>
            <InterestField label="Ends" required html-for="req-end">
              <input id="req-end" v-model="form.ends_local" :min="form.starts_local || undefined" class="at-input"
                type="datetime-local" required />
            </InterestField>
            <InterestField label="Expected attendees" required html-for="req-count">
              <input id="req-count" v-model.number="form.expected_attendees" class="at-input req-count" type="number"
                inputmode="numeric" min="1" :max="EVENT_MAX.attendees" step="1" required />
            </InterestField>
          </InterestSection>

          <InterestSection title="4. Venue" class="req-sec" :data-done="done.venue">
            <InterestField label="Venue name" required html-for="req-venue">
              <input id="req-venue" v-model="form.venue_name" :maxlength="EVENT_MAX.venueName" class="at-input" type="text" required />
            </InterestField>
            <InterestField label="Address" required html-for="req-address">
              <textarea id="req-address" v-model="form.address" :maxlength="EVENT_MAX.address" class="at-textarea req-address"
                rows="3" autocomplete="street-address" required />
            </InterestField>
            <InterestField label="District" hint="Outside Kerala? Choose Elsewhere." required html-for="req-district">
              <select id="req-district" v-model="form.district" class="at-input" required>
                <option value="" disabled>Choose a district</option>
                <option v-for="d in KERALA_DISTRICTS" :key="d">{{ d }}</option>
              </select>
            </InterestField>
            <InterestField label="Google Maps link" hint="Optional. Open the place in Google Maps, Share, Copy link." html-for="req-maps">
              <input id="req-maps" v-model="form.maps_url" :maxlength="EVENT_MAX.url" class="at-input" type="url"
                inputmode="url" autocomplete="off" placeholder="https://maps.app.goo.gl/…" />
            </InterestField>
          </InterestSection>

          <div class="at-end">
            <div class="at-end-col">
              <div v-if="errors.length" :key="attempt" ref="errorBox" class="at-errors" role="alert" tabindex="-1">
                <p v-for="(err, i) in errors" :key="i">{{ err }}</p>
              </div>
              <button class="key key-red at-submit request-key" type="submit" :disabled="sending" :aria-busy="sending">
                Send request
              </button>
              <span class="visually-hidden" role="status">{{ sending ? 'Sending your request…' : '' }}</span>
            </div>
          </div>
        </form>
      </div>
    </div>
  </section>
</template>

<style scoped src="../../interest/components/form-sheet.css"></style>
<style scoped>
.req-sheet { overflow-wrap: anywhere; }

.req-back {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  min-height: max(44px, 2.75rem);
  margin-bottom: 0.5rem;
  color: var(--field-blue);
  font-size: 0.875rem;
  text-underline-offset: 0.2em;
}

.req-back:focus-visible { outline: 0.125rem solid var(--focus-ring); outline-offset: 0.125rem; }

.req-count { max-width: 12rem; }
.req-address { min-height: 6rem; }
.at-errors:focus { outline: 0.125rem solid var(--focus-ring); outline-offset: 0.125rem; }

.req-thanks {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 12rem);
  align-items: center;
  gap: clamp(1rem, 3vw, 2.5rem);
  max-width: 64rem;
}

.req-thanks-panel { margin-top: 0; }
.req-thanks-panel:focus { outline: 0.125rem solid var(--focus-ring); outline-offset: 0.25rem; }
.req-thanks-panel p { margin: 1rem 0 1.5rem; }
.req-thanks-makey { align-self: end; width: 100%; border-bottom: 0.125rem solid var(--field-blue); }

.req-stamp {
  display: inline-block;
  margin-bottom: 1rem;
  padding: 0.25rem 0.55rem;
  border: 0.125rem solid currentColor;
  color: var(--field-yellow);
  font: 400 1rem / var(--lh-display) var(--font-panel);
  letter-spacing: 0.08em;
  text-transform: uppercase;
  transform: rotate(-6deg);
}

@media (max-width: 640px) {
  .req-thanks { grid-template-columns: minmax(0, 1fr) minmax(0, min(20%, 5rem)); gap: 0.75rem; }
}

/* ── Progress rail: one segment per section, filled when its required answers are in ── */
.req-rail {
  container-type: inline-size;
  display: grid;
  gap: 0.75rem;
  padding-block: 0.5rem 2rem;
}

.req-rail-count {
  margin: 0;
  font-size: 0.875rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--pn-label);
}

.req-rail-list {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.5rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.req-rail-step {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: baseline;
  gap: 0.35rem 0.5rem;
  min-width: 0;
  color: var(--pn-label);
}

.req-rail-n {
  font-family: var(--font-panel);
  font-size: 1rem;
  line-height: 1;
  color: var(--field-blue);
}

.req-rail-label {
  min-width: 0;
  overflow-wrap: anywhere;
  font-size: 0.875rem;
  font-weight: 600;
}

.req-rail-step.is-done { color: var(--pn-ink); }

.req-rail-track {
  grid-column: 1 / -1;
  display: block;
  height: 0.375rem;
  overflow: hidden;
  border: 0.0625rem solid var(--pn-ink);
  background: var(--color-white);
}

.req-rail-fill {
  display: block;
  height: 100%;
  background: var(--field-blue);
  transform: scaleX(0);
  transform-origin: 0 50%;
}

.req-rail-step.is-done .req-rail-fill { transform: scaleX(1); }

/* Narrow: the numbers carry the rail, the count line says the rest. */
@container (max-width: 30rem) {
  .req-rail-label { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
}

.req-sec { scroll-margin-top: calc(var(--sheet-bar-h, 4rem) + 1rem); }

/* After a refused send, the fields the browser also finds wrong carry the red frame. */
.req-tried :is(.at-input, .at-textarea):invalid { border-color: var(--color-red-cta); }
.req-tried .mwm-fieldset:has(input:invalid) .at-choice { border-color: var(--color-red-cta); }
</style>

<style>
/* ── Unscoped: these reach into InterestSection / InterestField, and gate on the root motion state ── */

/* A finished section gets a "Done" stamp beside its big figure. The head is sticky (so already
   positioned) beside the fields; stacked, it is static, so it is positioned for the stamp. */
@media (max-width: 900px), (max-height: 520px) {
  .req-sheet .req-sec .at-section-head { position: relative; top: auto; }
}
.req-sheet .req-sec[data-done] .at-section-head::after {
  position: absolute;
  top: 0.35rem;
  left: calc(clamp(2.5rem, 4vw, 3.5rem) * 1.5);
  padding: 0.2rem 0.45rem;
  border: 0.125rem solid var(--field-blue);
  color: var(--field-blue);
  font: 400 0.8125rem / 1 var(--font-panel);
  letter-spacing: 0.08em;
  text-transform: uppercase;
  rotate: -8deg;
  content: '✓ Done' / '';
}

/* The field being filled in: a yellow marker swipes under its label. */
.req-sheet .at-field > .at-label,
.req-sheet .mwm-fieldset > .at-legend {
  position: relative;
  isolation: isolate;
  align-self: flex-start;
}
.req-sheet .at-field > .at-label::before,
.req-sheet .mwm-fieldset > .at-legend::before {
  position: absolute;
  inset: 0.05em -0.3em;
  z-index: -1;
  background: var(--field-yellow);
  transform: scaleX(0);
  transform-origin: 0 50%;
  content: '';
}
.req-sheet .at-field:focus-within > .at-label::before,
.req-sheet .mwm-fieldset:focus-within > .at-legend::before { transform: scaleX(1); }

html:not([data-motion='running']) .req-sheet .key:is(:active, .is-down) { transform: none; }

@media (prefers-reduced-motion: no-preference) {
  html[data-motion='running'] .req-sheet .req-rail-fill { transition: transform 420ms var(--ease-out); }
  html[data-motion='running'] .req-sheet .req-rail-step.is-done .req-rail-n { animation: req-tick 360ms var(--ease-out); }

  html[data-motion='running'] .req-sheet .req-sec[data-done] .at-section-head::after {
    animation: req-done-press 420ms var(--ease-out) backwards;
  }

  html[data-motion='running'] .req-sheet :is(.at-field > .at-label, .mwm-fieldset > .at-legend)::before {
    transition: transform 220ms var(--ease-out);
  }

  html[data-motion='running'] .req-sheet .req-shake { animation: req-shake 420ms var(--ease-out); }

  html[data-motion='running'] .req-sheet .at-errors { animation: req-slip-in 280ms var(--ease-out) backwards; }
  html[data-motion='running'] .req-sheet .at-errors p { animation: req-slip-in 280ms var(--ease-out) backwards; }
  html[data-motion='running'] .req-sheet .at-errors p:nth-child(2) { animation-delay: 40ms; }
  html[data-motion='running'] .req-sheet .at-errors p:nth-child(3) { animation-delay: 80ms; }
  html[data-motion='running'] .req-sheet .at-errors p:nth-child(n + 4) { animation-delay: 120ms; }

  /* Sending: the key stays pressed in until the answer comes back. */
  html[data-motion='running'] .req-sheet .at-submit[aria-busy='true'] { transform: translateY(0.125rem); }

  /* Received: the slip feeds out, then the RECEIVED stamp comes down on it. */
  html[data-motion='running'] .req-sheet .req-thanks-panel {
    animation: req-receipt-in 460ms var(--ease-out) backwards, req-jolt 260ms var(--ease-out) 700ms;
  }
  html[data-motion='running'] .req-sheet .req-stamp {
    animation: req-stamp-press 520ms var(--ease-out) 420ms backwards;
  }
}

@keyframes req-tick {
  0% { transform: scale(1); }
  40% { transform: scale(1.3); }
  100% { transform: scale(1); }
}

@keyframes req-done-press {
  0% { opacity: 0; scale: 1.7; }
  55% { opacity: 1; scale: 0.94; }
  100% { opacity: 1; scale: 1; }
}

@keyframes req-shake {
  0%, 100% { transform: translateX(0); }
  20% { transform: translateX(-0.375rem); }
  40% { transform: translateX(0.3rem); }
  60% { transform: translateX(-0.2rem); }
  80% { transform: translateX(0.1rem); }
}

@keyframes req-slip-in {
  from { opacity: 0; transform: translateY(-0.5rem); }
  to { opacity: 1; transform: translateY(0); }
}

@keyframes req-receipt-in {
  from { opacity: 0; transform: translateY(1.5rem) rotate(0.75deg); }
  to { opacity: 1; transform: translateY(0) rotate(0deg); }
}

@keyframes req-jolt {
  0% { translate: 0 0; }
  30% { translate: 0 0.1875rem; }
  100% { translate: 0 0; }
}

/* Like the passport stamps: held above the paper, slammed down, the ink settles. */
@keyframes req-stamp-press {
  0% { opacity: 0; scale: 1.8; translate: 0 -0.5rem; }
  40% { opacity: 0.3; scale: 1.55; translate: 0 -0.35rem; }
  60% { opacity: 1; scale: 0.94; translate: 0 0; }
  100% { opacity: 1; scale: 1; translate: 0 0; }
}
</style>
