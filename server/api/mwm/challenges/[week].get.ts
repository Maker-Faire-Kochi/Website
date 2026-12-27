import { isRevealed, sprintWindows } from '../../../../shared/mwm/schedule'
import { mwmChallenge, setMwmReleaseCache } from '../../../utils/mwmChallenge'

export default defineEventHandler(async (event) => {
  await limitMwmRead(event)
  const now = new Date()
  const db = useD1(event)
  const [sprint, briefs] = await Promise.all([readMwmSprint(db), readMwmBriefs(db, now)])
  const week = findMwmWeek(sprint, now, getRouterParam(event, 'week'))
  if (!week) throw mwmNotFound()

  setMwmReleaseCache(event, now, !isRevealed(week, now), now < sprint.deadline ? sprint.deadline : undefined)
  setResponseHeader(event, 'X-Mwm-Submission-Phase', sprintWindows(now, sprint).submissions)
  return mwmChallenge(week, now, briefs.get(week.id))
})
