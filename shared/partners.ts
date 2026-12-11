/**
 * Community partners, confirmed by the owner on 2026-12-12. Name ONLY these: add one here when the owner
 * confirms it, never from a guess. Used by the homepage and Make with Makey "Community partners" lines,
 * the JSON-LD (`contributor` on the Faire, `mentions` on the sprint page) and llms.txt. Their exact roles
 * are not published, so never render them as sponsor or funder. URLs checked 2026-12-12.
 */
export const COMMUNITY_PARTNERS = [
  { name: 'TinkerHub', url: 'https://tinkerhub.org/' },
  { name: 'TinkerSpace', url: 'https://tinkerhub.org/tinkerspace' },
  { name: 'MakerGram', url: 'https://makergram.com/' },
  { name: 'Kerala Startup Mission', alternateName: 'KSUM', url: 'https://startupmission.kerala.gov.in/' },
  { name: 'Fab Lab Kerala', url: 'https://fablabkerala.in/' },
] as const
