import { llmsFullTxt } from '../../shared/seo/llms'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Content-Type', 'text/plain; charset=utf-8')
  setResponseHeader(event, 'Cache-Control', 'public, max-age=3600')
  return llmsFullTxt(await publicMwmSprint(event))
})
