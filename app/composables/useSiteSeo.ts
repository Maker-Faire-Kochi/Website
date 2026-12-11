import { toValue, type MaybeRefOrGetter } from 'vue'
import { EVENT, FAIRE_SOCIAL_IMAGE, SITE_ORIGIN, SPRINT_SOCIAL_IMAGE } from '~~/shared/faire'
import { SPRINT_PATH } from '~~/shared/site-pages'

export function useSiteSeo(
  title: MaybeRefOrGetter<string | undefined>,
  description: MaybeRefOrGetter<string | undefined>,
  canonicalPath?: MaybeRefOrGetter<string | undefined>,
) {
  const route = useRoute()
  const path = computed(() => toValue(canonicalPath) ?? (route.path.replace(/\/+$/, '') || '/'))
  // Setting the pathname keeps the canonical origin fixed even on preview hosts.
  const url = computed(() => {
    const canonical = new URL(SITE_ORIGIN)
    canonical.pathname = path.value
    return canonical.href
  })
  const isSprint = computed(() => path.value === SPRINT_PATH || path.value.startsWith(SPRINT_PATH + '/'))

  const image = computed(() => SITE_ORIGIN + (isSprint.value ? SPRINT_SOCIAL_IMAGE : FAIRE_SOCIAL_IMAGE))
  const imageAlt = computed(() => isSprint.value
    ? 'Makey the red robot at his workbench, next to the Make with Makey title'
    : 'Maker Faire Kochi 2027 event details next to the Faire’s robot mascots')

  useHead({
    link: [{ rel: 'canonical', href: url }],
    // Local SEO: the Faire's pages describe a place (the venue's real coordinates, from EVENT).
    // The online sprint's pages do not.
    meta: computed(() => isSprint.value ? [] : [
      { name: 'geo.region', content: 'IN-KL' },
      { name: 'geo.placename', content: EVENT.placeLocality },
      { name: 'geo.position', content: `${EVENT.latitude};${EVENT.longitude}` },
      { name: 'ICBM', content: `${EVENT.latitude}, ${EVENT.longitude}` },
    ]),
  })
  useSeoMeta({
    title,
    description,
    ogTitle: title,
    ogDescription: description,
    ogUrl: url,
    ogImage: image,
    ogImageWidth: 1200,
    ogImageHeight: 630,
    ogImageAlt: imageAlt,
    twitterTitle: title,
    twitterDescription: description,
    twitterImage: image,
    twitterImageAlt: imageAlt,
  })
}
