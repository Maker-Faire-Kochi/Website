/**
 * sitemap.xml, served by `server/routes/sitemap.xml.get.ts`: the static pages (lastmod = build time) plus
 * the D1 pages that are already public. Dynamic URLs go through `isEntryPublic()`, the same gate the entry
 * page and API use (the One publication rule), so the sitemap can never list a page that answers 404.
 */
import { FAIRE_SOCIAL_IMAGE, SITE_ORIGIN, SPRINT_SOCIAL_IMAGE } from '../faire'
import { SITEMAP_PATHS, SPRINT_PATH } from '../site-pages'
import { isEntryPublic } from '../mwm/publish'
import type { EntryMemberRow, EntryRow, ParticipantRow } from '../mwm/types'

/** `images` are site paths (the 1200x630 share images), listed as image-sitemap entries. */
export interface SitemapUrl { path: string, lastmod?: string, images?: readonly string[] }

const IMAGES: Record<string, readonly string[]> = {
  '/': [FAIRE_SOCIAL_IMAGE],
  [SPRINT_PATH]: [SPRINT_SOCIAL_IMAGE],
}

export function staticSitemapUrls(lastmod: string): SitemapUrl[] {
  return SITEMAP_PATHS.map(path => ({ path, lastmod, ...(IMAGES[path] ? { images: IMAGES[path] } : {}) }))
}

type Member = Pick<EntryMemberRow, 'entry_id' | 'participant_id' | 'state'>
  & Pick<ParticipantRow, 'handle' | 'under18' | 'public_listing_consent'> & { disqualified: boolean | 0 | 1 }
type Group = { entry: Pick<EntryRow, 'id' | 'lead_id' | 'status' | 'public_listing_consent' | 'reviewed_at' | 'updated_at'>, members: readonly Member[] }

const later = (a: string | undefined, b: string) => (!a || b > a ? b : a)

/**
 * Published entry pages, and the public passports of their confirmed makers. A passport is listed only
 * when it shows at least one published build; `isEntryPublic()` already requires every confirmed member
 * to pass `isParticipantPublic()`, the passport page's own gate.
 */
export function publicSitemapUrls(groups: readonly Group[]): SitemapUrl[] {
  const entries: SitemapUrl[] = []
  const passports = new Map<string, string | undefined>()
  for (const { entry, members } of groups) {
    if (!isEntryPublic(entry, members)) continue
    const lastmod = later(entry.reviewed_at ?? undefined, entry.updated_at)
    entries.push({ path: `${SPRINT_PATH}/entry/${encodeURIComponent(entry.id)}`, lastmod })
    for (const member of members) {
      if (member.entry_id === entry.id && member.state === 'confirmed') passports.set(member.handle, later(passports.get(member.handle), lastmod))
    }
  }
  const passportUrls = [...passports].sort(([a], [b]) => a.localeCompare(b))
    .map(([handle, lastmod]) => ({ path: `${SPRINT_PATH}/passport/${encodeURIComponent(handle)}`, lastmod }))
  return [...entries, ...passportUrls]
}

const escapeXml = (text: string) => text.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)

export function sitemapXml(urls: readonly SitemapUrl[]): string {
  const body = urls.map(({ path, lastmod, images }) => [
    '  <url>',
    `    <loc>${escapeXml(SITE_ORIGIN + path)}</loc>`,
    ...(lastmod ? [`    <lastmod>${escapeXml(lastmod)}</lastmod>`] : []),
    ...(images ?? []).flatMap(image => [
      '    <image:image>',
      `      <image:loc>${escapeXml(SITE_ORIGIN + image)}</image:loc>`,
      '    </image:image>',
    ]),
    '  </url>',
  ].join('\n'))
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
    ...body,
    '</urlset>',
    '',
  ].join('\n')
}
