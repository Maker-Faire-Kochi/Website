import { publicSitemapUrls, sitemapXml, staticSitemapUrls } from '../../shared/seo/sitemap'

/**
 * Static pages (lastmod = this build) plus published builds and their makers' public passports from D1.
 * Without D1 (plain `node .output`) or on a read error it still answers, with the static pages only.
 */
export default defineEventHandler(async (event) => {
  await limitMwmRead(event)
  const urls = staticSitemapUrls(useRuntimeConfig(event).siteBuiltAt)
  try {
    urls.push(...publicSitemapUrls(await loadMwmEntries(useD1(event), { accepted: true })))
  }
  catch (error) {
    console.error('[sitemap] published builds skipped:', error instanceof Error ? error.message : error)
  }
  setResponseHeader(event, 'Content-Type', 'application/xml; charset=utf-8')
  setResponseHeader(event, 'Cache-Control', 'public, max-age=3600')
  return sitemapXml(urls)
})
