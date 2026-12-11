/**
 * robots.txt, served by `server/routes/robots.txt.get.ts`.
 *
 * AI crawlers are ALLOWED on purpose (owner, 2026-12-12: we want ChatGPT, Claude, Perplexity and Google's
 * AI answers to quote the Faire correctly). They are listed by name so the intent is explicit. A crawler that
 * matches a named group ignores the `*` group, so every group carries the same Disallow lines.
 */
import { SITE_ORIGIN } from '../faire'

export const DISALLOW = [
  '/admin', // organizer dashboard
  '/lab', // dev-only scene lab
  '/api/', // JSON endpoints; pages already server-render their data
  '/makewithmakey/passport$', // the PRIVATE passport; /makewithmakey/passport/<handle> stays crawlable
  '/makewithmakey/review', // old organizer review URL (redirects to /admin)
  '/__', // framework internals
] as const

/** Search, answer-engine and AI-training crawlers we welcome by name. */
export const AI_CRAWLERS = [
  'GPTBot', 'OAI-SearchBot', 'ChatGPT-User',
  'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'anthropic-ai',
  'PerplexityBot', 'Perplexity-User',
  'Google-Extended', 'Applebot-Extended',
  'Meta-ExternalAgent', 'Amazonbot', 'DuckAssistBot', 'MistralAI-User', 'CCBot',
] as const

export function robotsTxt(): string {
  const rules = ['Allow: /', ...DISALLOW.map(path => `Disallow: ${path}`)]
  return [
    '# Maker Faire Kochi: search engines and AI assistants are welcome.',
    `# A plain-text summary for language models: ${SITE_ORIGIN}/llms.txt`,
    '',
    'User-agent: *',
    ...rules,
    '',
    '# AI and answer-engine crawlers: explicitly allowed, same rules.',
    ...AI_CRAWLERS.map(bot => `User-agent: ${bot}`),
    ...rules,
    '',
    `Sitemap: ${SITE_ORIGIN}/sitemap.xml`,
    '',
  ].join('\n')
}
