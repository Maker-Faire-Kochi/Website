<script setup lang="ts">
import MwmPage from '~/modules/mwm/components/MwmPage.vue'
import { SPRINT_PATH } from '~~/shared/site-pages'
import { SPRINT_DATES } from '~~/shared/mwm/schedule'
import { communityPartners, FAIRE_ID, faqPage, organization, SPRINT_ID, sprintEvent, sprintHowTo, webPage, website } from '~~/shared/seo/jsonld'
import { SPRINT_FAQ } from '~~/shared/seo/faq'

definePageMeta({ layout: 'form' })
useHead({ meta: [{ name: 'referrer', content: 'strict-origin' }] })

const title = 'Make with Makey — Online Build Sprint | Maker Faire Kochi'
const description = `Make with Makey is a free online build sprint, ${SPRINT_DATES}: one real-world challenge a week, with swag for each accepted build.`

useSiteSeo(title, description)
// The sprint as an online Event with its weeks as sub-events, How it works as a HowTo, and the Sprint FAQ.
useJsonLd('sprint-schema', [
  organization(),
  website(),
  webPage(SPRINT_PATH, 'Make with Makey', description, { about: { '@id': SPRINT_ID }, mentions: [{ '@id': FAIRE_ID }, ...communityPartners()] }),
  sprintEvent(description),
  sprintHowTo(),
  faqPage(SPRINT_FAQ, SPRINT_PATH),
])
useBreadcrumbs([{ name: 'Make with Makey', path: SPRINT_PATH }])
</script>

<template>
  <MwmPage />
</template>
