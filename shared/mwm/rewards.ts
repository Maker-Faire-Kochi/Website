import { REWARDS } from './schedule'
import type { EntryRow } from './types'

type RewardEntry = Pick<EntryRow, 'week' | 'status'>
const [hello, sticker, round, pcb, finish] = REWARDS

/** Pass the registered participant's entries, scoped to their confirmed membership. */
export function rewardsFor(entries: readonly RewardEntry[], disqualified = false) {
  const eligible = disqualified ? [] : entries
  const helloMaker = eligible.some((entry) => entry.week === 0)
  const builds = eligible.filter((entry) => entry.week !== 0 && entry.status === 'accepted')
  const stickerWeeks = [...new Set(builds.map((entry) => entry.week))].sort()
  const acceptedBuilds = stickerWeeks.length
  const finisher = acceptedBuilds === 4

  return {
    helloMaker, acceptedBuilds, stickerWeeks, finisher,
    rewards: [
      ...(helloMaker ? [hello] : []),
      ...stickerWeeks.map((week) => ({ ...sticker, week })),
      ...(acceptedBuilds >= 2 ? [round] : []),
      ...(acceptedBuilds >= 3 ? [pcb] : []),
      ...(finisher ? [finish] : []),
    ],
  }
}
