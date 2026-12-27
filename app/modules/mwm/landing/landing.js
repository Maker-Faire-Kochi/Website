/**
 * Everything that moves on /makewithmakey: paging, the index, the weekly sleeves, the passport and the entrances.
 * Plain DOM code on purpose. MwmLanding.vue renders the markup once and Vue never touches it again, and this
 * runs once per document: the landing is always a full page load (mwm-isolation.client.ts), so nothing is torn down.
 */
import { finalLabel, finalMinute, istDay, sprintSpan } from '~~/shared/mwm/schedule'
import makeyWide from '~/assets/img/mwm/hero/makey.webp'
import makeyPhone from '~/assets/img/mwm/hero/makey-phone.webp'
import sleeveOpen from '~/assets/img/mwm/drops/open-empty.webp'
import sleeveClosed from '~/assets/img/mwm/drops/closed.webp'
import stickerMakey from '~/assets/img/mwm/rewards/cut/sticker-makey.png'
import stickerThink from '~/assets/img/mwm/rewards/cut/sticker-think.png'
import stickerWave from '~/assets/img/mwm/rewards/cut/sticker-wave.png'
import { openBooklet } from './booklet'

const STICKERS = { makey: stickerMakey, think: stickerThink, wave: stickerWave }

/** `sprint`: the public schedule from D1 (useMwmSprint). An unopened week has no name or date until the feed
 * reveals it; `reload` then refreshes the page's own copy. */
export function startLanding(sprint, reload) {
  // iPhones only show a pressed state (:active) on a page that listens for touches
  document.addEventListener('touchstart', () => {}, { passive: true })
  const idxMenu = document.getElementById('indexMenu'),
    idxLinks = [...idxMenu.querySelectorAll('.ix-list a')]
  document.getElementById('indexBtn').addEventListener('click', () => {
    const here = idxLinks.findLast((a) => document.querySelector(a.hash).getBoundingClientRect().top < innerHeight / 2)
    idxLinks.forEach((a) => (a === here ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')))
    idxMenu.showModal()
    here?.focus({ focusVisible: false })
  })
  document.getElementById('indexShut').addEventListener('click', () => idxMenu.close())
  // the page is already at the chosen section when the index lifts away
  idxMenu.addEventListener('click', (e) => {
    const a = e.target.closest('a')
    if (!a) return
    if (a.hash) {
      e.preventDefault()
      history.replaceState(history.state, '', a.hash)
      document.querySelector(a.hash).scrollIntoView({ behavior: 'instant' })
    }
    idxMenu.close()
  })

  // Passport: scroll opens it and turns its pages. Step = screens scrolled into the section, 0 (shut) .. 6 (Week 4).
  const ppBook = document.getElementById('ppBook'),
    ppSec = document.getElementById('passport')
  const ppCaps = [...document.querySelectorAll('#ppCaps li')],
    ppCount = document.getElementById('ppCount')
  const ppNames = ['cover', 'data page', 'week 0', 'week 1', 'week 2', 'week 3', 'week 4']
  const ppTall = matchMedia('(max-aspect-ratio: 1/1)'),
    ppLow = matchMedia('(max-height: 520px)')
  const ppFocus = () =>
    ppTall.matches ? [0.02, 0.98, 0.09, 0.76] : ppLow.matches ? [0.46, 0.98, 0.15, 0.98] : [0.28, 0.92, 0.03, 0.98]
  let ppBooklet
  ppTall.addEventListener('change', () => ppBooklet?.set({ focus: ppFocus() })) // turned on its side: the book sits elsewhere
  const ppLoad = () => {
    if (ppBooklet) return
    ppBooklet = openBooklet(ppBook, ppFocus(), () => document.getElementById('ppStill')?.remove())
    ppSent = -1
    ppSync()
  }
  // Starting the 3D scene can freeze the page for a moment, so it starts one section early, after 1.5s with no scrolling or
  // animation. Until then a picture stands in. Where a worker draws it (booklet.ts), arriving early starts it at once.
  let ppQuiet,
    ppHere = false
  const ppApart = 'transferControlToOffscreen' in HTMLCanvasElement.prototype
  const ppEarly = () => {
    if (ppBooklet || ppHere) return removeEventListener('scroll', ppEarly)
    clearTimeout(ppQuiet)
    const r = ppSec.getBoundingClientRect()
    ppHere = r.top < innerHeight && r.bottom > 0
    if (r.top > innerHeight * 1.5) return // any earlier and it makes the first swipes and entrances stutter
    if (ppApart && ppHere) return ppLoad()
    ppQuiet = ppHere
      ? setTimeout(ppLoad, 800)
      : setTimeout(
          () =>
            document.readyState !== 'complete' ||
            document.getAnimations().some((a) => a.playState === 'running' && a.effect.getComputedTiming().endTime !== Infinity)
              ? ppEarly()
              : ppLoad(),
          1500,
        )
  }
  // Scrolling turns the pages once, on the way down. After that the section is one screen, so going back up is one scroll, not seven.
  let ppFolded = false,
    ppRead = false,
    ppAt = 0,
    ppTurn = 0
  const ppPrev = document.getElementById('ppPrev'),
    ppNext = document.getElementById('ppNext')
  const ppScrolled = () => Math.min(6, Math.max(0, (scrollY - ppSec.offsetTop) / (ppSec.offsetHeight / 7))) // a seventh of the section, not innerHeight: that grows when a phone hides its address bar
  const ppFold = (on, at) => {
    const below = ppSec.nextElementSibling,
      inside = ppSec.getBoundingClientRect().bottom > 2,
      was = below.getBoundingClientRect().top
    ppFolded = on
    ppAt = at
    ppSec.classList.toggle('is-folded', on)
    // same frame, so nothing on screen moves
    if (on) scrollTo({ top: inside ? ppSec.offsetTop : scrollY + below.getBoundingClientRect().top - was, behavior: 'instant' })
    ppSync()
  }
  const ppRest = () => {
    const r = ppSec.getBoundingClientRect()
    if (r.top <= 2 && r.bottom >= innerHeight - 2 && (ppFolded ? ppAt : ppScrolled()) > 4.5) ppRead = true // stopped near the end; jumping past from the index does not count
    if (!ppFolded && r.bottom <= 2) {
      ppFold(true, ppRead ? 6 : 1)
      return true
    } // passed it. true: the page has just moved, so the next section's entrance waits for the rest that follows
    else if (ppFolded && !ppRead && r.top >= innerHeight - 2) ppFold(false, 0) // left before the end: it starts over next time
  }
  onRest(ppRest)
  // turning back halfway through: leave from the page you are on
  const ppLeave = () => {
    const r = ppSec.getBoundingClientRect()
    if (!ppFolded && r.top < -2 && r.bottom >= innerHeight - 2) ppFold(true, Math.round(ppScrolled()))
  }
  addEventListener('keydown', (e) => {
    if (pagedView.matches && (e.key === 'ArrowUp' || e.key === 'PageUp' || (e.key === ' ' && e.shiftKey)) && !idxMenu.open)
      ppLeave()
  })
  const ppLeafTo = (to) => {
    const from = ppAt,
      t0 = performance.now(),
      turn = ++ppTurn
    to = Math.min(6, Math.max(0, to))
    const go = (now) => {
      if (turn !== ppTurn || !ppFolded) return
      const t = Math.min(1, (now - t0) / (matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 700))
      ppAt = from + (to - from) * t * t * (3 - 2 * t)
      ppSync()
      if (t < 1) requestAnimationFrame(go)
    }
    requestAnimationFrame(go)
  }
  let ppGoal = 0
  const ppStepBy = (d) => {
    if (Math.abs(ppAt - Math.round(ppAt)) < 0.001) ppGoal = Math.round(ppAt)
    ppGoal = Math.min(6, Math.max(0, ppGoal + d))
    ppLeafTo(ppGoal)
  }
  ppPrev.onclick = () => ppStepBy(-1)
  ppNext.onclick = () => ppStepBy(1)
  let ppShown = -1,
    ppSent = -1,
    ppRaf = 0
  function ppSync() {
    ppRaf = 0
    const step = ppFolded ? ppAt : ppScrolled()
    // only when it changed: every message draws a whole 3D frame, seen or not
    if (step !== ppSent) ppBooklet?.set({ step })
    ppSent = step
    ppSec.classList.toggle('is-open', step > 0.08)
    const k = Math.round(step)
    if (k !== ppShown) {
      ppShown = k
      ppCaps.forEach((li, i) => li.classList.toggle('on', i === k))
      ppCount.textContent = ppNames[k]
      ppPrev.disabled = k === 0
      ppNext.disabled = k === 6
    }
  }
  addEventListener(
    'scroll',
    () => {
      ppRaf ||= requestAnimationFrame(ppSync)
    },
    { passive: true },
  )
  // last: on a page opened at #passport this draws at once, and needs everything above
  addEventListener('scroll', ppEarly, { passive: true })
  ppEarly()

  // sections taller than the screen (phones, tablets held upright) scroll freely; the rest are one screen each
  const howStacked = matchMedia('(max-width: 760px), (max-aspect-ratio: 1/1), (max-height: 520px)')
  // desktop: one wheel turn or trackpad swipe = one page. CSS snapping alone sends a small turn back to where it started.
  // This picks the page, glides there and ignores the rest of the same gesture (a trackpad keeps coasting after the fingers lift).
  // Touch, keys and the scrollbar are left to CSS.
  const pagedView = matchMedia('(min-width: 761px) and (min-aspect-ratio: 1/1) and (min-height: 560px)')
  const pageStops = () => {
    const end = document.documentElement.scrollHeight - innerHeight,
      y = (e) => e.getBoundingClientRect().top + scrollY
    const all = [...document.querySelectorAll('section, #end, .pp-snap')]
      .map(y)
      .concat([...document.querySelectorAll('section, #end')].map((e) => y(e) + e.offsetHeight - innerHeight))
    return all
      .map((v) => Math.min(Math.round(v), end))
      .sort((a, b) => a - b)
      .filter((v, i, a) => !i || v - a[i - 1] > 2)
  }
  let gliding = 0,
    next = 0,
    spent = false,
    pull = 0,
    wheelAt = 0,
    wheelWas = 0,
    low = 0,
    rise = 0
  // our own glide: browsers do not let a page set its smooth-scroll speed. Snapping is off meanwhile, or it pulls against every frame.
  const GLIDE = 700 // ms
  const glide = (to) => {
    const root = document.documentElement,
      from = scrollY
    let t = 0,
      was = performance.now(),
      at = from
    const stop = (done) => {
      const n = next,
        snap = () => {
          if (!gliding) root.style.scrollSnapType = ''
        }
      gliding = next = 0
      if (done) {
        snap()
        if (n) turn(n)
        requestAnimationFrame(() => dispatchEvent(new Event('scrollend')))
      } // said here too: the last step can be too small for the browser to count as a scroll
      else {
        addEventListener('scrollend', snap, { once: true })
        setTimeout(snap, 1500)
      } // left halfway: snap again once that scroll is over
    }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return scrollTo({ top: to, behavior: 'instant' })
    gliding = performance.now()
    root.style.scrollSnapType = 'none'
    requestAnimationFrame(function step(now) {
      if (!gliding || Math.abs(scrollY - at) > 2) return stop() // a key, the scrollbar or a link took over
      t = Math.min(1, t + Math.min(34, Math.max(0, now - was)) / GLIDE)
      was = now
      scrollTo({ top: from + (to - from) * (t < 1 ? t * t * (3 - 2 * t) : 1), behavior: 'instant' })
      at = scrollY
      t < 1 ? requestAnimationFrame(step) : stop(true)
    })
  }
  addEventListener('keydown', () => {
    gliding = 0
  })
  const turn = (way) => {
    if (way < 0) ppLeave()
    const stops = pageStops(),
      to = way > 0 ? stops.find((v) => v > scrollY + 4) : stops.findLast((v) => v < scrollY - 4)
    if (to !== undefined) glide(to)
  }
  // Not in WebKit (only it has GestureEvent): its own snapping already turns one page per swipe or wheel click, and fights this one.
  if (!('GestureEvent' in window))
    addEventListener(
      'wheel',
      (e) => {
        if (!pagedView.matches || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
        if (idxMenu.open) {
          if (idxMenu.scrollHeight <= idxMenu.clientHeight) e.preventDefault()
          return
        }
        e.preventDefault()
        const d = e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? innerHeight : 1),
          size = Math.abs(d),
          now = e.timeStamp,
          seen = performance.now()
        // coasting only slows down, so three events in a row well above its slowest are a new swipe; one alone can be several rolled together
        if (gliding && seen - gliding < 250) {
          low = size
          rise = 0
        } else {
          low = Math.min(low, size)
          rise = size > low * 1.5 + 4 ? rise + 1 : 0
        }
        const fresh =
          now - wheelAt > 600 || (seen - now < 60 && (now - wheelAt > 160 || rise > 2 || (size >= 50 && size === wheelWas))) // a pause, a new swipe, or a clicky wheel still turning; never an event held up by a freeze
        if (now - wheelAt > 160 || d * pull < 0) pull = 0
        const gap = wheelAt
        wheelAt = now
        wheelWas = size
        if (gliding) {
          if (seen - gliding > 250 && seen - now < 60 && (rise > 2 || now - gap > 160)) {
            next = Math.sign(d)
            spent = true
            rise = 0
            low = size
          }
          return
        } // swiped again before the glide was over: that page comes next
        if (fresh) spent = false
        if (spent || Math.abs((pull += d)) < 10) return
        pull = 0
        spent = true
        turn(Math.sign(d))
      },
      { passive: false },
    )
  // fn() each time the page comes to rest, in the order they were added; one that moves the page again returns true and the others wait for the next rest.
  // Our own glide moves it frame by frame, and each of those steps "ends" too: only its landing counts.
  function onRest(fn) {
    ;(onRest.all ??= []).push(fn)
  }
  const rested = () => {
    if (!gliding) onRest.all.some((fn) => fn())
  }
  addEventListener('scrollend', rested)
  // and a pause in scrolling, should that signal never come (Safari before 26.2 has none): without it a section would stay blank
  let restLate
  addEventListener(
    'scroll',
    () => {
      clearTimeout(restLate)
      restLate = setTimeout(rested, 'onscrollend' in window ? 500 : 160)
    },
    { passive: true },
  )
  // run() when the page comes to rest on el. Starting while it still moves makes both stutter, and passing by at speed doesn't count.
  // Returns the check, to call when something else becomes ready.
  function onArrive(el, run) {
    const check = () => {
      if (gliding) return
      const r = el.getBoundingClientRect(),
        seen = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0)
      if (seen > innerHeight * (howStacked.matches ? 1 / 3 : 0.75)) requestAnimationFrame(() => requestAnimationFrame(run)) // two frames on: the landing is drawn first
    }
    onRest(check)
    return check
  }
  const picturesReady = (el, ...more) =>
    Promise.race([
      Promise.all([...more, ...[...el.querySelectorAll('img')].map((i) => i.decode().catch(() => {}))]),
      new Promise((r) => setTimeout(r, 4000)),
    ])
  // an entrance that plays once, starting as it scrolls in: waiting for the scroll to stop left the reader looking at an empty page
  function arriveOnScroll(el) {
    // none in Safari's engine: its first drawing of the pieces stutters the swipe. They are in place long before the reader gets there.
    if ('GestureEvent' in window) return el.classList.add('in')
    const seen = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          seen.disconnect()
          picturesReady(el).then(() => el.classList.add('in'))
        }
      },
      { threshold: 0.15 },
    )
    seen.observe(el)
  }
  // reset() once the reader is two or more sections away: coming back from a neighbour finds el as they left it
  function whenFar(el, reset) {
    const near = new Set(),
      io = new IntersectionObserver(
        (es) => {
          es.forEach((e) => near[e.isIntersecting ? 'add' : 'delete'](e.target))
          if (!near.size) reset()
        },
        { rootMargin: '-1px 0px' },
      )
    ;[el.previousElementSibling, el, el.nextElementSibling].forEach((s) => io.observe(s))
  }

  // Rewards: the swag drops in once; the sticker pile spreads and restacks on click
  const rwEl = document.getElementById('rewards')
  arriveOnScroll(rwEl)
  const pile = document.getElementById('stickerPile')
  const setPile = (open) => {
    pile.classList.toggle('is-open', open)
    pile.setAttribute('aria-expanded', String(open))
    pile.setAttribute(
      'aria-label',
      open
        ? 'Sticker pile, spread out. Press to stack them again.'
        : 'Sticker pile, 1 accepted build. Press to spread the stickers out.',
    )
  }
  pile.addEventListener('click', () => setPile(!pile.classList.contains('is-open')))
  pile.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      setPile(!pile.classList.contains('is-open'))
    }
  })
  document.addEventListener('click', (e) => {
    if (pile.classList.contains('is-open') && !pile.contains(e.target)) setPile(false)
  })
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') setPile(false)
  })

  // Weekly drops. Dates and titles come from the schedule. A brief's one-line summary comes from the
  // challenge feed, which holds it back until the week opens: never write a future one here.
  const LOOKS = [
    /* week 0 */ {
      rot: -1.4,
      lr: -2,
      stk: [
        ['img', 'wave', 69, 36, 9],
        ['tag', '1 hour', 49, 42, -4],
        ['dot', 'MWM<small>’27</small>', 52, 76, 0],
      ],
      note: 'stamps your passport',
    },
    /* week 1 */ {
      rot: 0.5,
      lr: -1.5,
      stk: [
        ['img', 'makey', 70, 38, -7],
        ['tag', 'solo or duo', 48, 42, 3],
        ['dot', 'MWM<small>’27</small>', 53, 77, 0],
      ],
    },
    /* week 2 */ {
      rot: 1.3,
      lr: 1.2,
      stk: [
        ['img', 'wave', 69, 30, -6],
        ['tag', 'EN or ML', 49, 40, 4],
      ],
    },
    /* week 3 */ {
      rot: -0.7,
      lr: -1,
      stk: [
        ['img', 'think', 70, 31, 6],
        ['tag', 'open source', 47, 41, -3],
        ['dot', 'MWM<small>’27</small>', 53, 79, 0],
      ],
    },
    /* week 4 */ {
      rot: 0.9,
      lr: 1.8,
      stk: [
        ['img', 'makey', 71, 30, 8],
        ['tag', 'last drop', 48, 40, -2],
      ],
    },
  ]
  const DROPS = sprint.weeks.map((w, i) => ({ ...w, ...LOOKS[i], at: w.opens, day: w.opensLabel }))
  const nowAt = () => new Date()
  // The server only dates a week once it has opened, so a wrong device clock cannot seal it again.
  const isOpen = (w) => w.at !== null
  const two = (n) => String(n).padStart(2, '0')
  const esc = (t) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
  const briefUrl = (w) => `/makewithmakey/challenges/${w.id}`

  const OUTLINE = {
    open: '652,22 964,22 1006,28 1035,196 1040,232 1039,478 1038,808 1031,815 26,815 20,766 21,688 22,556 23,388 24,208 38,136 52,46 57,28 652,22',
    closed:
      '85,20 983,20 999,50 1012,128 1029,218 1029,812 1023,820 43,820 38,608 39,536 39,422 38,362 39,278 38,218 56,128 76,32 85,20',
  }
  const BARCODE =
    '<svg viewBox="0 0 120 24" preserveAspectRatio="none"><path fill="currentColor" d="M0 0h3v24h-3zM4 0h1v24h-1zM10 0h2v24h-2zM13 0h1v24h-1zM15 0h2v24h-2zM19 0h1v24h-1zM26 0h3v24h-3zM30 0h1v24h-1zM32 0h1v24h-1zM36 0h4v24h-4zM42 0h2v24h-2zM46 0h1v24h-1zM48 0h2v24h-2zM55 0h2v24h-2zM58 0h1v24h-1zM60 0h3v24h-3zM67 0h1v24h-1zM73 0h3v24h-3zM79 0h2v24h-2zM88 0h3v24h-3zM92 0h1v24h-1zM94 0h3v24h-3zM99 0h1v24h-1zM101 0h2v24h-2zM104 0h4v24h-4zM114 0h2v24h-2zM118 0h2v24h-2z"/></svg>'
  function sleeve(w, big) {
    const open = isOpen(w),
      later = heroArt.complete ? '' : ' loading="lazy"' // Makey's picture first (heroArt)
    const img = open ? sleeveOpen : sleeveClosed
    const card = open
      ? '<div class="sl-pocket">' +
        `<div class="sl-card"${big ? '' : ' aria-hidden="true"'}>
      <span class="c-wk">Week ${two(w.id)} · ${w.id === 0 ? 'warm-up' : 'open now'}</span>
      <h3>${esc(w.title)}</h3>
      ${big && w.sum ? `<p>${esc(w.sum)}</p>` : ''}
      ${big ? `<a href="${briefUrl(w)}">Read the brief →</a>` : ''}
    </div></div><img class="sl-img sl-front"${later} src="${img}" alt="" draggable="false">`
      : ''
    const st = (w.stk || [])
      .map(([k, v, x, y, r]) =>
        k === 'img'
          ? `<img class="sl-sticker"${later} src="${STICKERS[v]}" alt="" style="--sx:${x}%;--sy:${y}%;--sr:${r}deg">`
          : `<span class="sl-${k}" style="--sx:${x}%;--sy:${y}%;--sr:${r}deg">${v}</span>`,
      )
      .join('')
    const ink = open
      ? `<span class="sl-ink sl-side l">Make with Makey · four-week build sprint</span><span class="sl-ink sl-side r">${sprintSpan(sprint, true)} · Kerala</span>
       <span class="sl-ink sl-check"></span><span class="sl-ink sl-url">makerfaire.in/makewithmakey</span>`
      : `<span class="sl-ink sl-bar">${BARCODE}</span><span class="sl-ink sl-open"><i>↑</i>OPEN</span><span class="sl-ink sl-top">Make with Makey · Week ${two(w.id)}</span>
       <span class="sl-ink sl-arrows">${'<svg viewBox="0 0 20 24"><path d="M10 1 19 11h-5v12H6V11H1z"/></svg>'.repeat(3)}</span><span class="sl-ink sl-url">makerfaire.in/makewithmakey</span>`
    const stamp = open ? '' : `<span class="sl-stamp">sealed<small>${w.at ? w.day : 'soon'}</small></span>`
    const label = (part, dup) =>
      `<div class="sl-label ${part}"${dup ? ' aria-hidden="true"' : ''}><b><small>WEEK</small>${two(w.id)}</b><span class="sl-l-title">${esc(w.short)}</span><span class="sl-l-date">${open ? w.note || 'open till ' + istDay(finalMinute(sprint)).replace(/^\S+ /, '') : w.at ? 'opens ' + w.day : 'sealed'}</span></div>`
    return `<div class="sl ${open ? 'is-open' : 'is-sealed'}" style="--rot:${w.rot}deg;--lr:${w.lr}deg">
    <img class="sl-img"${later} src="${img}" alt="" draggable="false">${card}
    ${open ? `<div class="sl-lw">${label('a')}${label('b', true)}${label('c', true)}</div>` : label('')}
    ${ink}${st}${stamp}
  </div>`
  }

  const drEl = document.getElementById('challenges')
  const drFocus = document.getElementById('drFocus')
  const drShelf = document.getElementById('drShelf')
  const latestOpen = () => DROPS.findLast(isOpen) || DROPS[0]
  let selected = latestOpen().id

  function renderFocus() {
    const w = DROPS[selected],
      open = isOpen(w)
    drFocus.innerHTML =
      sleeve(w, true) +
      (open
        ? ''
        : `<figcaption class="dr-note">Week ${w.id} is sealed. Its name and brief appear here when it opens.</figcaption>`)
    drShelf.querySelectorAll('.dr-mini').forEach((m) => {
      const on = Number(m.dataset.id) === selected
      m.classList.toggle('is-picked', on)
      m.setAttribute('aria-pressed', String(on))
    })
  }
  function renderDrops() {
    // every week, always in order: a sleeve never changes place or state in the row
    drShelf.innerHTML = DROPS.map(
      (d) => `<li><button type="button" class="dr-mini" data-id="${d.id}"
      aria-label="Show week ${d.id}, ${esc(d.title)}, ${isOpen(d) ? 'open' : 'sealed'}" style="--mr:${d.rot}deg"><span class="dr-mark" aria-hidden="true"><svg viewBox="0 0 1106 890"><polygon points="${OUTLINE[isOpen(d) ? 'open' : 'closed']}"/></svg></span>${sleeve(d, false)}
      <span class="dr-cap"><span class="wk">W${d.id} · ${isOpen(d) ? 'open' : 'sealed'}</span><span class="nm">${esc(d.short)}</span></span></button></li>`,
    ).join('')
    renderFocus()
  }

  // a sleeve's real box: its centre (rotation keeps it) and its size before rotation, also while it is still flying
  const box = (el) => {
    const r = el.getBoundingClientRect(),
      s = Number.parseFloat(getComputedStyle(el).scale) || 1
    return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: el.offsetWidth * s, h: el.offsetHeight * s }
  }
  const FLY = { duration: 640, easing: 'cubic-bezier(.22, 1, .36, 1)' }
  const miniOf = (id) => drShelf.querySelector(`.dr-mini[data-id="${id}"]`)

  function pick(id) {
    if (id === selected) return
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const outSl = drFocus.querySelector('.sl'),
      outMini = miniOf(selected),
      inMini = miniOf(id)
    // the picked sleeve flies back to its place in the row
    if (!still) {
      const fr = box(outSl),
        to = box(outMini.querySelector('.sl'))
      const ghost = outSl.cloneNode(true)
      ghost.classList.remove('nudge')
      ghost.classList.add('dr-ghost')
      ghost.dataset.id = selected
      Object.assign(ghost.style, {
        left: fr.cx - fr.w / 2 + 'px',
        top: fr.cy - fr.h / 2 + 'px',
        width: fr.w + 'px',
        rotate: getComputedStyle(outSl).rotate,
      })
      ghost.style.setProperty('--cy', getComputedStyle(outSl).getPropertyValue('--cy'))
      drEl.appendChild(ghost)
      requestAnimationFrame(() => ghost.style.setProperty('--cy', '6'))
      outMini.classList.add('is-landing')
      ghost
        .animate(
          [
            { translate: '0 0', scale: 1 },
            {
              translate: `${to.cx - fr.cx}px ${to.cy - fr.cy}px`,
              scale: to.w / fr.w,
              rotate: getComputedStyle(outMini.querySelector('.sl')).rotate,
            },
          ],
          FLY,
        )
        .finished.then(() => {
          ghost.remove()
          outMini.classList.remove('is-landing')
        })
    }
    selected = id
    if (!still) drFocus.classList.add('landing')
    renderFocus()
    if (still) return
    // the new one flies up from the row, or from mid-air if it was still on its way back
    const inSl = drFocus.querySelector('.sl'),
      back = drEl.querySelector(`.dr-ghost[data-id="${id}"]`),
      fr = box(back || inMini.querySelector('.sl')),
      to = box(inSl)
    back?.remove()
    inSl.animate(
      [
        { translate: `${fr.cx - to.cx}px ${fr.cy - to.cy}px`, scale: fr.w / to.w },
        { translate: '0 0', scale: 1 },
      ],
      FLY,
    )
    drFocus.animate([{ zIndex: 4 }, { zIndex: 4 }], FLY) // in flight it passes over the row, not under it
    setTimeout(() => drFocus.classList.remove('landing'), 380)
  }
  // Hero: which week is open, then Makey's entrance on one timeline: walks in (0-2080ms), squats (2300), pushes (2950).
  // Pressing him replays the push.
  const heroNow = document.getElementById('hrNow')
  const heroLine = () => {
    const w = latestOpen()
    if (nowAt() >= sprint.deadline) {
      heroNow.href = '#faire'
      heroNow.innerHTML = '<b>The sprint has closed.</b><u>See the builds in Kochi, 5–6 Feb</u>'
      return
    }
    heroNow.href = briefUrl(w)
    heroNow.innerHTML = `<b>${sprintSpan(sprint)}</b>Week ${w.id} is open now:<br><u>${esc(w.title)}</u>`
    document.getElementById('ixWeek').textContent = `Week ${w.id} is open`
  }
  heroLine()
  const heroSec = document.getElementById('hero'),
    heroMk = heroSec.querySelector('.mk')
  const heroIn = () => {
    heroSec.classList.add('go')
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const T = 4000,
      at = (ms) => ms / T,
      u = heroMk.offsetWidth / 339,
      q = (s) => heroSec.querySelector(s),
      run = (el, frames) => el.animate(frames, { duration: T })
    const pose = [...Array(16)]
      .map((_, i) => [i * 130, i % 8])
      .concat([
        [2080, 9],
        [2300, 8],
        [2950, 9],
        [T, 9],
      ])
    const off = innerWidth - heroMk.getBoundingClientRect().left + 20 * u
    const bob = [...Array(8)].flatMap((_, i) => [
      [i * 260, 0, i % 2 ? -1.5 : 2],
      [i * 260 + 130, -5, 0],
    ])
    const all = [
      run(q('.crew'), [{ translate: off + 'px 0' }, { translate: '0 0', offset: at(2080) }, { translate: '0 0' }]),
      run(
        heroMk,
        pose.map(([t, f]) => ({ backgroundPositionX: f * 10 + '%', offset: at(t), easing: 'step-end' })),
      ),
      run(
        q('.y'),
        [
          ...bob,
          [2080, 0, 1],
          [2300, 0, 0],
          [2480, 24, 0],
          [2700, 21, -1],
          [2950, 26, 0],
          [3050, -20, 0],
          [3220, 5, 0],
          [3360, 0, 0],
          [T, 0, 0],
        ].map(([t, y, r]) => ({ translate: `0 ${y * u}px`, rotate: r + 'deg', offset: at(t), easing: 'ease-in-out' })),
      ),
      run(
        q('.l2'),
        [
          [0, 0, 0],
          [3040, 0, 0],
          [3130, -13, -5],
          [3300, 4, 0],
          [3440, 0, 0],
          [T, 0, 0],
        ].map(([t, x, y]) => ({ translate: `${x * u}px ${y * u}px`, offset: at(t), easing: 'ease-out' })),
      ),
      run(
        q('.l1'),
        [
          [0, 0],
          [3060, 0],
          [3160, -11],
          [3350, 2],
          [3480, 0],
          [T, 0],
        ].map(([t, y]) => ({ translate: `0 ${y * u}px`, offset: at(t), easing: 'ease-out' })),
      ),
      run(q('.slot'), [{ opacity: 1 }, { opacity: 1, offset: at(2950) }, { opacity: 0, offset: at(3090) }, { opacity: 0 }]),
    ]
    const rest = () => heroSec.classList.add('idle')
    all[0].finished.then(rest)
    heroMk.onclick = () => {
      heroSec.classList.remove('idle')
      all.forEach((a) => {
        a.play()
        a.currentTime = 2080
      })
      all[0].finished.then(rest)
    }
  }
  const heroArt = new Image()
  heroArt.src = matchMedia('(max-width: 440px)').matches ? makeyPhone : makeyWide
  // the other pictures load after his, or on a slow phone he walks in before he has loaded
  heroArt
    .decode()
    .catch(() => {})
    .then(() =>
      document.querySelectorAll('img[loading=lazy]').forEach((i) => {
        i.loading = 'eager'
      }),
    )
  Promise.race([
    Promise.all([document.fonts.load('900 100px "Libre Franklin"'), heroArt.decode()]).catch(() => {}),
    new Promise((r) => setTimeout(r, 3000)),
  ]).then(() => setTimeout(heroIn, 350))

  drShelf.addEventListener('click', (e) => {
    const b = e.target.closest('.dr-mini')
    if (b) pick(Number(b.dataset.id))
  })
  drFocus.addEventListener('click', (e) => {
    const s = e.target.closest('.sl.is-sealed')
    if (!s) return
    s.classList.remove('nudge')
    void s.offsetWidth
    s.classList.add('nudge')
  })

  let newest = latestOpen().id
  let again
  function tickDrops() {
    const lo = latestOpen()
    // a new week started while the page was open
    if (lo.id !== newest) {
      if (selected === newest) selected = lo.id
      newest = lo.id
      heroLine()
      renderDrops()
    }
    const cta = document.getElementById('drCta')
    cta.href = briefUrl(lo)
    cta.textContent = lo.id === 0 ? 'Read the warm-up brief' : 'Read this week’s brief'
    const next = DROPS.find((d) => !isOpen(d))
    const el = document.getElementById('drNext')
    if (!next) {
      el.innerHTML = 'All five briefs are out · last call <b>' + finalLabel(sprint) + '</b>'
      return
    }
    el.innerHTML = `Week ${next.id} · <b>to be revealed</b>`
  }
  const loadBriefs = () => {
    let wait = 60000 // a failed try: again in a minute
    clearTimeout(again)
    return fetch('/api/mwm/challenges')
      .then((r) => {
        // While a week is sealed the server says "in a minute", every time: never when.
        if (!r.ok) throw new Error(String(r.status))
        const next = Number(r.headers.get('X-Mwm-Refresh-In'))
        wait = next > 0 ? Math.min(Math.max(next, 5000), 2 ** 31 - 1) : 0
        return r.json()
      })
      .then((briefs) => {
        let revealed = false
        briefs.forEach((b) => {
          const w = DROPS.find((d) => d.id === b.id)
          if (!w) return
          w.sum = b.summary?.split('. ').at(-1) // its last sentence: "Build …"
          if (!b.dropsAt || w.at) return
          revealed = true
          w.at = new Date(b.dropsAt)
          w.day = istDay(w.at)
          w.title = b.label
          w.short = b.short ?? b.label
        })
        if (revealed) {
          renderDrops()
          tickDrops()
          reload()
        } else renderFocus()
      })
      .catch(() => {}) // the card still links to the brief
      .finally(() => {
        clearTimeout(again)
        if (wait) again = setTimeout(loadBriefs, wait)
      })
  }
  // A phone that slept through a reveal catches up when it is looked at again.
  addEventListener('visibilitychange', () => {
    if (!document.hidden && DROPS.some((w) => !isOpen(w))) loadBriefs()
  })
  renderDrops()
  tickDrops()
  setInterval(tickDrops, 30000)
  loadBriefs()
  arriveOnScroll(drEl)
  arriveOnScroll(document.getElementById('faire'))

  // several answers can stay open, but the FAQ never outgrows its screen: when a new one no longer fits, the oldest closes
  const faqEl = document.getElementById('faq'),
    faqAll = [...faqEl.querySelectorAll('details')]
  let faqOpen = faqAll.filter((d) => d.open)
  const faqFit = () => {
    while (faqOpen.length > 1 && faqEl.offsetHeight > innerHeight + 1) faqOpen.shift().open = false
  }
  const faqNote = (d) => {
    faqOpen = faqOpen.filter((x) => x !== d && x.open)
    if (d.open) {
      faqOpen.push(d)
      faqFit()
    }
  }
  faqAll.forEach((d) => {
    // open and close in the same frame, so the page never flashes taller; 'toggle' also catches the browser's find-in-page
    d.querySelector('summary').addEventListener('click', (e) => {
      e.preventDefault()
      d.open = !d.open
      faqNote(d)
    })
    d.addEventListener('toggle', () => {
      if (d.open !== faqOpen.includes(d)) faqNote(d)
    })
  })
  addEventListener('resize', faqFit)

  // the strip behind the logo and buttons
  const bar = document.getElementById('chromeBar'),
    grounds = [...document.querySelectorAll('section:not(#hero, #passport), .town, .fa-table, #end')]
  let barRaf = 0
  const barSync = () => {
    barRaf = 0
    const on = grounds.findLast((g) => {
      const r = g.getBoundingClientRect()
      return r.top <= 32 && r.bottom > 32
    })
    const box = on?.closest('section, #end')
    const under = box && box.offsetHeight > innerHeight + 8 && box.getBoundingClientRect().top < -4
    bar.style.visibility = under ? 'visible' : 'hidden'
    if (under)
      bar.style.background =
        getComputedStyle(on).backgroundColor === 'rgba(0, 0, 0, 0)' ? '#fff' : getComputedStyle(on).backgroundColor
  }
  addEventListener(
    'scroll',
    () => {
      barRaf ||= requestAnimationFrame(barSync)
    },
    { passive: true },
  )
  addEventListener('resize', barSync)

  // How it works: the sheet opens and plays through once when it is properly on screen; stacked (phones), each panel plays as it arrives
  const howEl = document.getElementById('how')
  const howParts = [...howEl.querySelectorAll('.face, .cast')]
  let howRest
  const howPlay = () => {
    howEl.classList.remove('snap')
    howEl.classList.add('in')
    howParts.forEach((f) => f.classList.add('go'))
    howEl.getAnimations({ subtree: true }).forEach((a) => {
      if (a.animationName && a.animationName !== 'how-shade') a.playbackRate = 1.35
    })
  }
  const howFold = (snap) => {
    clearTimeout(howRest)
    howEl.classList.toggle('snap', snap)
    howEl.classList.remove('in')
    howParts.forEach((f) => f.classList.remove('go'))
  }
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    // it stays folded until its pictures are ready and the page has stopped on it
    let howReady = false
    const howArrive = onArrive(howEl, () => {
      if (howReady && !howStacked.matches && !howEl.classList.contains('in')) howPlay()
    })
    picturesReady(
      howEl,
      document.fonts.ready,
      document.readyState === 'complete' || new Promise((r) => addEventListener('load', r)),
    ).then(() => {
      howReady = true
      howArrive()
    })
    const each = new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          if (e.isIntersecting && howStacked.matches) {
            howEl.classList.add('in')
            e.target.classList.add('go')
          }
        }),
      { threshold: 0.45 },
    )
    howParts.forEach((f) => each.observe(f))
    howStacked.addEventListener('change', () => {
      if (!howStacked.matches && howEl.classList.contains('in')) howPlay()
    })
    whenFar(howEl, () => howFold(true))
    // the hero's looping animations rest while it is off screen
    const hero = document.querySelector('section')
    new IntersectionObserver(([e]) => hero.classList.toggle('rest', !e.isIntersecting), { rootMargin: '-1px 0px' }).observe(hero)
  } else {
    howPlay()
  }
  // press the cover to fold it up and watch it open again
  howEl.querySelector('.cover > .face').addEventListener('click', () => {
    if (howStacked.matches || !howEl.classList.contains('in')) return
    howFold(false)
    howRest = setTimeout(howPlay, 1500)
  })
  // point at a panel and its Makey does his move again
  const howMoves = {
    wave: [900, { rotate: ['0deg', '-8deg', '7deg', '-5deg', '0deg'] }],
    run: [520, { translate: ['0 0', '0 -7%', '0 0', '0 -5%', '0 0'], rotate: ['0deg', '5deg', '-4deg', '3deg', '0deg'] }],
    peek: [620, { translate: ['0 0', '0 46%', '0 -6%', '0 0'] }],
    think: [700, { rotate: ['0deg', '-6deg', '5deg', '0deg'] }],
    jump: [640, { translate: ['0 0', '0 0', '0 -22%', '0 0', '0 0'], scale: ['1 1', '1.08 .9', '.96 1.06', '1.06 .92', '1 1'] }],
  }
  if (matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) {
    for (const [name, [duration, frames]] of Object.entries(howMoves)) {
      const all = [...howEl.querySelectorAll('.' + name)],
        face = howEl.querySelector('.face .' + name).closest('.face')
      face.addEventListener('pointerenter', () => {
        if (!face.classList.contains('go') || all.some((m) => m.getAnimations().length)) return
        all.forEach((m) => m.animate(frames, { duration, easing: 'ease-in-out' }))
      })
    }
  }
  // Where to build: plays on arrival; stacked, row by row
  const whereEl = document.getElementById('where'),
    whereRows = [...whereEl.querySelectorAll('.r')]
  let whereReady = false
  const wherePlay = (rows) => {
    rows.forEach((r) => r.classList.add('in'))
  }
  if ('IntersectionObserver' in window) {
    const whereArrive = onArrive(whereEl, () => {
      if (whereReady && !howStacked.matches && !whereRows[1].classList.contains('in')) wherePlay(whereRows)
    })
    const row = new IntersectionObserver(
      (es) => {
        if (howStacked.matches) wherePlay(es.filter((e) => e.isIntersecting).map((e) => e.target))
      },
      { threshold: 0.35 },
    )
    picturesReady(whereEl, document.fonts.ready).then(() => {
      whereReady = true
      whereArrive()
      whereRows.forEach((r) => row.observe(r))
    })
    howStacked.addEventListener('change', () => {
      if (!howStacked.matches && whereRows.some((r) => r.classList.contains('in'))) wherePlay(whereRows)
    })
    whenFar(whereEl, () => whereRows.forEach((r) => r.classList.remove('in')))
  } else {
    wherePlay(whereRows)
  }
}
