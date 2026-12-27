import { publicSprint } from '../../../shared/mwm/schedule'

/**
 * The public schedule: opened weeks with their build day, and the deadline. An unopened week is only "To be revealed".
 * `?fresh=1` skips the cache: an open page asks for it once, when the challenge feed has just revealed a week.
 */
export default defineEventHandler(async (event) => {
  if (getQuery(event).fresh) {
    await limitMwmRead(event)
    setResponseHeader(event, 'Cache-Control', 'no-store')
    return publicSprint(await freshPublicSprint(useD1(event)), new Date())
  }
  setResponseHeader(event, 'Cache-Control', 'public, max-age=30')
  return publicSprint(await publicMwmSprint(event), new Date())
})
