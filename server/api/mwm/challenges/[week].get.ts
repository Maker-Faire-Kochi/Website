import { FINAL_DEADLINE, WEEKS, sprintWindows } from '../../../../shared/mwm/schedule'
import { mwmChallenge, setMwmReleaseCache } from '../../../utils/mwmChallenge'

export default defineEventHandler(async (event) => {
  await limitMwmRead(event)
  const param = getRouterParam(event, 'week')
  const week = WEEKS.find((item) => String(item.id) === param || item.slug === param)
  if (!week) throw mwmNotFound()

  const now = new Date()
  const next = now < week.opens ? week.opens : now < FINAL_DEADLINE ? FINAL_DEADLINE : undefined
  setMwmReleaseCache(event, now, next)
  setResponseHeader(event, 'X-Mwm-Submission-Phase', sprintWindows(now).submissions)
  return mwmChallenge(week, now)
})
