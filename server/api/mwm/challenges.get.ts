import { WEEKS, weekIsOpen } from '../../../shared/mwm/schedule'
import { mwmChallenge } from '../../utils/mwmChallenge'

export default defineEventHandler(async (event) => {
  await limitMwmRead(event)
  const now = new Date()
  setResponseHeader(event, 'Cache-Control', 'public, max-age=60')
  setResponseHeader(event, 'X-Mwm-Open-Weeks', WEEKS.filter((week) => weekIsOpen(week, now)).map(({ id }) => id).join(','))
  return WEEKS.map((week) => mwmChallenge(week, now))
})
