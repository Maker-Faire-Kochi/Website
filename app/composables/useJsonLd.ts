import { toValue, type MaybeRefOrGetter } from 'vue'
import { breadcrumbList, graph, jsonLd, type Crumb } from '~~/shared/seo/jsonld'

/** One JSON-LD `<script>` per key; `nodes` may be reactive (it re-renders when data arrives). */
export function useJsonLd(key: string, nodes: MaybeRefOrGetter<Record<string, unknown>[]>) {
  useHead({
    script: [{ key, type: 'application/ld+json', innerHTML: computed(() => jsonLd(graph(...toValue(nodes)))) }],
  })
}

/** BreadcrumbList for a sub-page; Home is added first. Pass the trail after Home, ending at this page. */
export function useBreadcrumbs(items: MaybeRefOrGetter<readonly Crumb[]>) {
  useJsonLd('breadcrumbs', () => [breadcrumbList(toValue(items))])
}
