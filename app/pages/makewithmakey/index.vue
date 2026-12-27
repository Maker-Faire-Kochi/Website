<script setup lang="ts">
import MwmEightBit from '~/modules/mwm/looks/MwmEightBit.vue'
import { isLook } from '~/modules/mwm/looks/looks'
import { SPRINT_PATH } from '~~/shared/site-pages'
import { sprintDates } from '~~/shared/mwm/schedule'
import { communityPartners, FAIRE_ID, faqPage, organization, SPRINT_ID, sprintEvent, sprintHowTo, webPage, website } from '~~/shared/seo/jsonld'
import { sprintFaq } from '~~/shared/seo/faq'

definePageMeta({ layout: false })
useHead({ meta: [{ name: 'referrer', content: 'strict-origin' }] })

// While the four 8-bit layouts wait for a choice: ?look=walk|map|console|os, and ?look=print is the page as it was.
const asked = useRoute().query.look
const print = asked === 'print'
const look = isLook(asked) ? asked : 'walk'
const MwmLanding = defineAsyncComponent(() => import('~/modules/mwm/landing/MwmLanding.vue'))

const sprint = useMwmSprint()
const title = 'Make with Makey — Online Build Sprint | Maker Faire Kochi'
const description = `Make with Makey is a free online build sprint, ${sprintDates(sprint.value)}: one real-world challenge a week, with swag for each accepted build.`

useSiteSeo(title, description)
// The sprint as an online Event with its weeks as sub-events, How it works as a HowTo, and the Sprint FAQ.
useJsonLd('sprint-schema', [
  organization(),
  website(),
  webPage(SPRINT_PATH, 'Make with Makey', description, { about: { '@id': SPRINT_ID }, mentions: [{ '@id': FAIRE_ID }, ...communityPartners()] }),
  sprintEvent(description, sprint.value),
  sprintHowTo(),
  faqPage(sprintFaq(sprint.value), SPRINT_PATH),
])
useBreadcrumbs([{ name: 'Make with Makey', path: SPRINT_PATH }])

// Anchors of the earlier landing, still linked from posts and mails.
const MOVED: Record<string, string> = {
  '#swag': '#rewards', '#timeline': '#challenges', '#build-days': '#where', '#sprint-faq': '#faq',
  '#events': '/makewithmakey/events', '#register': '/makewithmakey/register', '#submit': '/makewithmakey/submit',
  '#document': '/makewithmakey/guide#document', '#rules': '/makewithmakey/guide#rules', '#guidelines': '/makewithmakey/guide#guidelines',
  '#judging': '/makewithmakey/guide#judging', '#rubric-title': '/makewithmakey/guide#judging', '#hf-title': '/makewithmakey/guide#hacktoberfest',
}
onMounted(() => {
  const to = MOVED[window.location.hash]
  if (to) window.location.replace(to)
})
</script>

<template>
  <MwmLanding v-if="print" />
  <MwmEightBit v-else :look="look" />
</template>
