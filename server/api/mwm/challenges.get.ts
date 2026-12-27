import { isRevealed, REGISTRATION_OPENS, sprintWindows, weekIsOpen } from '../../../shared/mwm/schedule'
import { mwmChallenge, setMwmReleaseCache } from '../../utils/mwmChallenge'

export default defineEventHandler(async (event) => {
  await limitMwmRead(event)
  const now = new Date()
  const db = useD1(event)
  const [sprint, briefs] = await Promise.all([readMwmSprint(db), readMwmBriefs(db, now)])
  const { weeks, deadline } = sprint
  const phases = sprintWindows(now, sprint)
  setMwmReleaseCache(event, now, weeks.some(week => !isRevealed(week, now)), [REGISTRATION_OPENS, deadline].find(at => at > now))
  setResponseHeader(event, 'X-Mwm-Registration-Phase', phases.registration)
  setResponseHeader(event, 'X-Mwm-Submission-Phase', phases.submissions)
  setResponseHeader(event, 'X-Mwm-Open-Weeks', weeks.filter((week) => weekIsOpen(week, now, deadline)).map(({ id }) => id).join(','))
  return weeks.map((week) => mwmChallenge(week, now, briefs.get(week.id)))
})
