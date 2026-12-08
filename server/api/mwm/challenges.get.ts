import { FINAL_DEADLINE, REGISTRATION_OPENS, WEEKS, sprintWindows, weekIsOpen } from '../../../shared/mwm/schedule'
import { mwmChallenge, setMwmReleaseCache } from '../../utils/mwmChallenge'

const boundaries = [REGISTRATION_OPENS, ...WEEKS.map(week => week.opens), FINAL_DEADLINE]

export default defineEventHandler(async (event) => {
  await limitMwmRead(event)
  const now = new Date()
  const phases = sprintWindows(now)
  setMwmReleaseCache(event, now, boundaries.find(boundary => boundary > now))
  setResponseHeader(event, 'X-Mwm-Registration-Phase', phases.registration)
  setResponseHeader(event, 'X-Mwm-Submission-Phase', phases.submissions)
  setResponseHeader(event, 'X-Mwm-Open-Weeks', WEEKS.filter((week) => weekIsOpen(week, now)).map(({ id }) => id).join(','))
  return WEEKS.map((week) => mwmChallenge(week, now))
})
