/**
 * The 3D passport of the landing, drawn on its own thread where the browser can (OffscreenCanvas), so building
 * and drawing it never holds up the page. Without that it is drawn on the page by the same code.
 */
import BookletWorker from './booklet.worker?worker'
import type { BookletMessage, Focus } from './drawBooklet'

export function openBooklet(host: HTMLElement, focus: Focus, onDrawn: () => void) {
  let send: (m: BookletMessage) => void = () => {}
  let last: BookletMessage = { focus, step: 0 }
  const size = () => ({ w: Math.max(1, host.clientWidth), h: Math.max(1, host.clientHeight), dpr: devicePixelRatio || 1 })
  const canvas = () => {
    const c = document.createElement('canvas')
    c.style.cssText = 'display:block;width:100%;height:100%'
    host.replaceChildren(c)
    return c
  }
  const set = (m: BookletMessage) => {
    last = { ...last, ...m }
    send(m)
  }

  async function onPage() {
    const c = canvas()
    const { drawBooklet } = await import('./drawBooklet')
    const draw = await drawBooklet(c, { ...last, size: size() }, onDrawn)
    send = draw
    draw(last)
  }

  if (typeof HTMLCanvasElement.prototype.transferControlToOffscreen === 'function' && window.Worker) {
    const worker = new BookletWorker()
    const off = canvas().transferControlToOffscreen()
    const fail = () => {
      worker.terminate()
      send = () => {}
      onPage().catch(() => {}) // no WebGL at all: the still picture of the booklet stays
    }
    worker.onmessage = e => e.data === 'fail' ? fail() : onDrawn()
    worker.onerror = fail
    worker.postMessage({ canvas: off, ...last, size: size() }, [off])
    send = m => worker.postMessage(m)
  }
  else onPage().catch(() => {})

  new ResizeObserver(() => set({ size: size() })).observe(host)
  return { set }
}
