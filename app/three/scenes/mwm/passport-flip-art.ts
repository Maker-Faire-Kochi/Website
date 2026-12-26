import * as THREE from 'three'
import { stamps } from '~/assets/img/mwm/booklet/art.json'

/** The booklet's materials, from the pictures scripts/mwm-booklet/paint.ts painted (`npm run bake:mwm-booklet`). */
const files = import.meta.glob<string>('~/assets/img/mwm/booklet/*.webp', { eager: true, query: '?url', import: 'default' })
const urls = Object.fromEntries(Object.entries(files).map(([path, url]) => [path.split('/').pop()!.replace('.webp', ''), url]))

export interface Page { material: THREE.Material, redraw: (s: number) => void, stamp?: { done: boolean } }

const get = async (name: string) => {
  const blob = await (await fetch(new URL(urls[name]!, location.origin))).blob()
  return createImageBitmap(blob, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' })
}

export async function loadPassportArt() {
  const names = ['cover', 'cover-normal', 'cover-rough', 'endpaper', 'blank', 'data', ...[0, 1, 2, 3, 4].flatMap(i => [`week${i}`, `plate${i}`, `stamp${i}`])]
  const pics = await Promise.all(names.map(get))
  const pic = Object.fromEntries(names.map((n, i) => [n, pics[i]!]))
  const all: { dispose(): void }[] = []
  const tex = (image: ImageBitmap | OffscreenCanvas | HTMLCanvasElement, color = true) => {
    const t = new THREE.Texture(image as any)
    t.flipY = false; t.anisotropy = 8; t.needsUpdate = true
    if (color) t.colorSpace = THREE.SRGBColorSpace
    all.push(t)
    return t
  }
  const paper = (n: string) => { const m = new THREE.MeshLambertMaterial({ map: tex(pic[n]!), alphaTest: 0.5, vertexColors: true }); all.push(m); return m }
  const rm = tex(pic['cover-rough']!, false)
  const cover = new THREE.MeshStandardMaterial({ map: tex(pic.cover!), alphaTest: 0.5, vertexColors: true, normalMap: tex(pic['cover-normal']!, false), normalScale: new THREE.Vector2(0.8, 0.8), roughnessMap: rm, metalnessMap: rm, roughness: 1, metalness: 1 })
  const board = new THREE.MeshStandardMaterial({ color: 0x20307A, roughness: 0.9 })
  all.push(cover, board)
  const weeks: Page[] = [0, 1, 2, 3, 4].map((i) => {
    const material = paper(`week${i}`), page = pic[`week${i}`]!, stamp = { done: false }, [x, y, turn] = stamps[i]!
    let g: CanvasRenderingContext2D | undefined
    // s: 0 = just struck .. 1 = settled, as in the scene. The pictures are upside down, as the graphics chip wants them.
    const redraw = (s: number) => {
      if (!g) {
        const c = document.createElement('canvas'); c.width = page.width; c.height = page.height; g = c.getContext('2d')!
        material.map!.dispose(); material.map = tex(c)
      }
      const e = 1 - (1 - s) ** 3, k = 1.22 - 0.22 * e
      g.clearRect(0, 0, page.width, page.height); g.drawImage(page, 0, 0)
      if (stamp.done) {
        g.save(); g.translate(x, page.height - y); g.rotate(-turn); g.scale(k, k)
        g.globalAlpha = 0.45 + 0.45 * e; g.globalCompositeOperation = 'multiply'; g.drawImage(pic[`stamp${i}`]!, -300, -300); g.restore()
      }
      material.map!.needsUpdate = true
    }
    return { material, redraw, stamp }
  })
  return { all, cover, board, endpaper: paper('endpaper'), blank: paper('blank'), data: { material: paper('data'), redraw() {} } as Page, weeks, plates: [0, 1, 2, 3, 4].map(i => paper(`plate${i}`)) }
}
