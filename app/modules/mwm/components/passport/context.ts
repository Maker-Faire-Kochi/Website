import type { ComputedRef, InjectionKey, Ref } from 'vue'
import type { Week, WeekId } from '~~/shared/mwm/schedule'
import type { EntryStatus, PassportStamp } from '~~/shared/mwm/types'

/** The booklet's pages, in order. On wide screens they pair into spreads. */
export type PageName = 'data' | 'visas' | 'endorse' | 'notes'
export const SPREADS: [PageName, PageName][] = [['data', 'visas'], ['endorse', 'notes']]
export const FOLIO: Record<PageName, number> = { data: 2, visas: 3, endorse: 4, notes: 5 }

export interface PassportWeek extends Week {
  stamp?: PassportStamp
  state?: EntryStatus
}

/** What MakerPassportBook shares with each page (pages are also drawn as clones on a turning leaf). */
export interface PassportContext {
  book: ComputedRef<{
    name: string
    handle: string
    passportNumber: string
    location?: string
    designation?: string | null
    place?: string | null
    issued?: string | null
    published: boolean
    disqualified: boolean
    finisher: boolean
    milestone: number
    photoUrl: string | null
    photoEditable: boolean
  }>
  weeks: ComputedRef<PassportWeek[]>
  pressing: Ref<Set<string>>
  pressDelay: Ref<Map<string, string>>
  newIds: Ref<Set<string>>
  addPhoto: () => void
  pressed: (entryId: string) => void
  visasEl: Ref<HTMLElement | null>
}
export const PASSPORT: InjectionKey<PassportContext> = Symbol('passport')

export type { WeekId }
