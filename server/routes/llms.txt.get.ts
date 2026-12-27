import { llmsTxt } from '../../shared/seo/llms'

/** The llms.txt convention: a Markdown summary of the site for language models (shared/seo/llms.ts). */
export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Content-Type', 'text/plain; charset=utf-8')
  setResponseHeader(event, 'Cache-Control', 'public, max-age=3600')
  return llmsTxt(await publicMwmSprint(event))
})
