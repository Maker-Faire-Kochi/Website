import { finalLabel, istDay, type WeekId } from '~~/shared/mwm/schedule'

export interface WeekCard {
  id: WeekId
  /** "To be revealed" until the server opens it. */
  title: string
  short: string
  open: boolean
  /** "Mon 21 Dec", or "sealed". */
  day: string
  href: string
  /** The brief's last sentence ("Build …"), once the feed has answered. */
  summary: string
}
interface Brief { id: number, label: string, short?: string, dropsAt: string | null, summary?: string }

/**
 * The five weeks as the public may see them. The server decides what is open: a sealed week has no name or date here, and
 * its art must not hint at one. The feed is asked again when the server says so, and when a sleeping phone wakes up.
 * `now` is false until the page is mounted, so the server's HTML and the first client render agree about the deadline.
 */
export function useWeeks() {
  const sprint = useMwmSprint()
  const { load } = useMwmSprintLoader()
  const briefs = useState<Record<number, Brief>>('px-briefs', () => ({}))
  const over = ref(false)
  const weeks = computed<WeekCard[]>(() => sprint.value.weeks.map((w) => {
    const b = briefs.value[w.id], opens = w.opens ?? (b?.dropsAt ? new Date(b.dropsAt) : null)
    return {
      id: w.id, open: opens !== null, title: w.opens ? w.title : opens ? b!.label : w.title, short: w.opens ? w.short : opens ? b!.short ?? b!.label : w.short,
      day: opens ? istDay(opens) : 'sealed', href: `/makewithmakey/challenges/${w.id}`, summary: opens ? b?.summary?.split('. ').at(-1) ?? '' : '',
    }
  }))
  const latest = computed(() => weeks.value.findLast(w => w.open) ?? weeks.value[0]!)
  const nextSealed = computed(() => weeks.value.find(w => !w.open) ?? null)
  /** The hero's line about now. */
  const now = computed(() => over.value
    ? { lead: 'The sprint has closed.', text: 'See the builds in Kochi, 5–6 Feb', href: '#faire' }
    : { lead: `Week ${latest.value.id} is open now:`, text: latest.value.title, href: latest.value.href })
  const briefCta = computed(() => ({ label: latest.value.id === 0 ? 'Read the warm-up brief' : 'Read this week’s brief', href: latest.value.href }))
  /** What comes next, in two parts: plain, then strong. */
  const next = computed(() => nextSealed.value ? [`Week ${nextSealed.value.id} · `, 'to be revealed'] : ['All five briefs are out · last call ', finalLabel(sprint.value)])

  let timer: ReturnType<typeof setTimeout> | undefined
  async function read() {
    clearTimeout(timer)
    let wait = 60_000
    try {
      const r = await fetch('/api/mwm/challenges')
      if (!r.ok) throw new Error(String(r.status))
      const refresh = Number(r.headers.get('X-Mwm-Refresh-In'))
      wait = refresh > 0 ? Math.min(Math.max(refresh, 5000), 2 ** 31 - 1) : 0
      const list = await r.json() as Brief[]
      const revealed = list.some(b => b.dropsAt && !sprint.value.weeks.find(w => w.id === b.id)?.opens)
      briefs.value = Object.fromEntries(list.map(b => [b.id, b]))
      if (revealed) void load()
    } catch { /* the cards still link to their briefs */ } finally {
      if (wait) timer = setTimeout(read, wait)
    }
  }
  onMounted(() => {
    const check = () => { over.value = Date.now() >= sprint.value.deadline.getTime() }
    const wake = () => { if (!document.hidden && nextSealed.value) void read() }
    check(); void read()
    const every = setInterval(check, 30_000)
    document.addEventListener('visibilitychange', wake)
    onUnmounted(() => { clearInterval(every); clearTimeout(timer); document.removeEventListener('visibilitychange', wake) })
  })
  return { weeks, latest, nextSealed, now, briefCta, next, over }
}
