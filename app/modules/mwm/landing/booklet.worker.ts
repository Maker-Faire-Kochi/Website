import type { BookletMessage } from './drawBooklet'

// The few page things the scene touches: a canvas to paint on, and colours (it falls back to its own).
Object.assign(self, {
  document: { createElement: () => new OffscreenCanvas(1, 1), documentElement: null },
  getComputedStyle: () => ({ getPropertyValue: () => '' }),
})

let update: ((m: BookletMessage) => void) | undefined
let waiting: BookletMessage = {}

self.onmessage = async ({ data }: MessageEvent<BookletMessage & { canvas?: OffscreenCanvas }>) => {
  if (!data.canvas) {
    if (update) update(data)
    else waiting = { ...waiting, ...data } // still building
    return
  }
  try {
    const { drawBooklet } = await import('./drawBooklet')
    update = await drawBooklet(data.canvas, data, () => self.postMessage('drawn'))
    update(waiting)
  }
  catch (e) {
    console.warn('passport worker', e)
    self.postMessage('fail')
  }
}
