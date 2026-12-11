/**
 * Kerala's districts as simple SVG polygons (viewBox 0 0 278 580), shared by the maker map and the
 * event dot map, plus a seeded "random spot inside a district" for the event map. A dot's place comes
 * only from its seed and district, so it never moves between visits and never reveals an address.
 */
import type { KeralaDistrict } from './places'

// Coast at left, Western Ghats at right. Adjacent polygons share their border points.
export const DISTRICT_SHAPES = [
  { name: 'Kasaragod', points: '24,20 47,27 56,48 67,57 61,71 41,79 32,57', anchor: [54, 48], y: 35 },
  { name: 'Kannur', points: '41,79 61,71 67,57 92,72 103,96 113,108 95,122 77,115 59,131 47,105', anchor: [80, 96], y: 74 },
  { name: 'Wayanad', points: '95,122 113,108 103,96 128,101 153,124 149,150 121,160 105,147', anchor: [133, 126], y: 116 },
  { name: 'Kozhikode', points: '59,131 77,115 95,122 105,147 121,160 105,173 84,175 77,188 66,163', anchor: [90, 149], y: 151 },
  { name: 'Malappuram', points: '77,188 84,175 105,173 121,160 149,150 155,174 181,192 175,206 137,207 125,229 93,232', anchor: [133, 190], y: 186 },
  { name: 'Palakkad', points: '125,229 137,207 175,206 181,192 211,207 235,201 243,228 228,244 206,241 207,262 169,269 150,249 130,253', anchor: [201, 227], y: 226 },
  { name: 'Thrissur', points: '93,232 125,229 130,253 150,249 169,269 207,262 201,280 172,294 146,285 116,299 108,269', anchor: [151, 271], y: 264 },
  { name: 'Ernakulam', points: '116,299 146,285 172,294 201,280 196,312 210,327 185,344 161,337 144,353 132,345 127,322', anchor: [162, 318], y: 303 },
  { name: 'Idukki', points: '196,312 201,280 230,290 246,319 245,355 259,370 243,394 215,392 194,408 188,372 185,344 210,327', anchor: [231, 345], y: 342 },
  { name: 'Kottayam', points: '144,353 161,337 185,344 188,372 194,408 170,419 156,395 161,379', anchor: [175, 377], y: 379 },
  { name: 'Alappuzha', points: '132,345 144,353 161,379 156,395 170,419 160,441 151,447 143,420 138,389', anchor: [149, 418], y: 417 },
  { name: 'Pathanamthitta', points: '151,447 160,441 170,419 194,408 215,392 243,394 231,421 246,432 218,449 192,453 165,473', anchor: [202, 430], y: 455 },
  { name: 'Kollam', points: '165,473 192,453 218,449 246,432 258,449 250,481 224,491 209,511 184,512 173,489', anchor: [223, 476], y: 495 },
  { name: 'Thiruvananthapuram', points: '184,512 209,511 224,491 250,481 241,512 241,537 221,567 208,549 198,529', anchor: [222, 529], y: 538 },
] as const

export type Point = [number, number]

export function parsePoints(points: string): Point[] {
  return points.trim().split(/\s+/).map((pair) => {
    const [x, y] = pair.split(',').map(Number)
    return [x!, y!]
  })
}

/** Ray casting: count edge crossings of a ray running right from (x, y). */
export function pointInPolygon(x: number, y: number, poly: readonly Point[]): boolean {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]!
    const [xj, yj] = poly[j]!
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

/** FNV-1a 32-bit hash of a string. */
function fnv1a(text: string): number {
  let h = 0x811C9DC5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/** mulberry32: a tiny seeded PRNG returning floats in [0, 1). */
export function seededRandom(seed: string): () => number {
  let a = fnv1a(seed)
  return () => {
    a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** How far (viewBox units) a dot's centre keeps inside its district's border. */
const MARGIN = 2
const OFFSETS: Point[] = [[0, 0], [MARGIN, 0], [-MARGIN, 0], [0, MARGIN], [0, -MARGIN]]

const SHAPES = new Map(DISTRICT_SHAPES.map(({ name, points, anchor }) => {
  const poly = parsePoints(points)
  const xs = poly.map(p => p[0])
  const ys = poly.map(p => p[1])
  return [name as KeralaDistrict, {
    poly,
    anchor: anchor as readonly number[] as Point,
    box: { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) },
  }]
}))

/**
 * A deterministic spot for `seed` inside `district`, at least MARGIN units from its border
 * (rejection sampling in the bounding box). Null for 'Elsewhere', which has no shape.
 */
export function dotInDistrict(district: KeralaDistrict, seed: string): { x: number, y: number } | null {
  const shape = SHAPES.get(district)
  if (!shape) return null
  const { poly, anchor, box } = shape
  const random = seededRandom(`${district}:${seed}`)
  for (let i = 0; i < 200; i++) {
    const x = box.x0 + random() * (box.x1 - box.x0)
    const y = box.y0 + random() * (box.y1 - box.y0)
    if (OFFSETS.every(([dx, dy]) => pointInPolygon(x + dx, y + dy, poly))) {
      return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 }
    }
  }
  return { x: anchor[0], y: anchor[1] }
}

// ---------------------------------------------------------------------------------------------
// Base map hairlines (2026-12-12). Schematic, in the same viewBox: drawn under the dots, never
// used for placing anything. The coast runs along the districts' western vertices.
// ---------------------------------------------------------------------------------------------

/** Kasaragod to Parassala along the western vertices of the district shapes. */
export const COASTLINE = 'M24,20 L32,57 41,79 47,105 59,131 66,163 77,188 93,232 108,269 116,299 127,322 132,345 138,389 143,420 151,447 165,473 173,489 184,512 198,529 208,549 221,567'

/** Major rivers, Ghats to sea (approximate courses). */
export const RIVERS = [
  { name: 'Chaliyar', d: 'M140,152 C128,160 112,166 98,168 C88,169 78,172 70,176' },
  { name: 'Bharathapuzha', d: 'M232,214 C214,222 196,214 178,222 C158,230 136,226 118,232 C108,235 100,238 96,242' },
  { name: 'Periyar', d: 'M238,388 C232,366 236,350 222,338 C206,324 196,316 182,308 C166,300 146,304 124,312' },
  { name: 'Pamba', d: 'M232,418 C216,420 204,428 190,422 C176,416 166,410 156,404' },
  { name: 'Kallada', d: 'M240,456 C226,462 212,470 200,476 C192,480 184,484 178,488' },
] as const

/** Backwaters and lakes as closed hairline shapes. */
export const LAKES = [
  { name: 'Vembanad', d: 'M141,338 C146,348 149,360 151,374 C153,388 155,398 153,406 C149,401 146,390 144,377 C142,363 139,349 141,338 Z' },
  { name: 'Kayamkulam', d: 'M150,428 C153,432 155,438 153,443 C150,439 149,433 150,428 Z' },
  { name: 'Ashtamudi', d: 'M170,478 C176,474 184,476 186,482 C182,486 176,490 172,488 C168,486 168,482 170,478 Z' },
  { name: 'Sasthamkotta', d: 'M190,470 C193,468 196,470 195,473 C193,475 190,474 190,470 Z' },
] as const

// ---------------------------------------------------------------------------------------------
// "Near me": a latitude/longitude (kept in the browser) to a district. Uses the real geography
// (a rough state outline and each district's headquarters), not the schematic shapes.
// ---------------------------------------------------------------------------------------------

/** District headquarters, [lat, lon]. */
export const DISTRICT_HQ: Record<Exclude<KeralaDistrict, 'Elsewhere'>, readonly [number, number]> = {
  Kasaragod: [12.50, 74.99],
  Kannur: [11.87, 75.37],
  Wayanad: [11.61, 76.08],
  Kozhikode: [11.25, 75.78],
  Malappuram: [11.07, 76.07],
  Palakkad: [10.78, 76.65],
  Thrissur: [10.53, 76.21],
  Ernakulam: [10.00, 76.35],
  Idukki: [9.85, 76.97],
  Kottayam: [9.59, 76.52],
  Alappuzha: [9.50, 76.34],
  Pathanamthitta: [9.26, 76.79],
  Kollam: [8.89, 76.61],
  Thiruvananthapuram: [8.52, 76.94],
}

/** Kerala's outline, roughly, as [lon, lat]: the coast north to south, then the Ghats border back up. */
const KERALA_OUTLINE: Point[] = [
  [74.86, 12.79], [75.35, 11.87], [75.77, 11.25], [75.92, 10.77], [76.24, 9.95], [76.32, 9.49], [76.58, 8.88],
  [76.92, 8.48], [77.17, 8.29], [77.2, 8.75], [77.3, 9.3], [77.25, 9.6], [77.25, 10.3], [76.85, 10.6],
  [76.85, 10.8], [76.75, 11.15], [76.45, 11.5], [76.0, 11.85], [75.8, 12.1], [75.45, 12.4],
]

function segmentDistance(px: number, py: number, [ax, ay]: Point, [bx, by]: Point) {
  const dx = bx - ax
  const dy = by - ay
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy))
}

/**
 * The district a point (degrees) falls in, or null outside Kerala. Inside means inside the rough outline
 * or within ~6 km of it (a beach or a border town); the district is the one with the nearest headquarters.
 */
export function districtNear(lat: number, lon: number): Exclude<KeralaDistrict, 'Elsewhere'> | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null
  const inside = pointInPolygon(lon, lat, KERALA_OUTLINE)
    || KERALA_OUTLINE.some((p, i) => segmentDistance(lon, lat, p, KERALA_OUTLINE[(i + 1) % KERALA_OUTLINE.length]!) < 0.055)
  if (!inside) return null
  const cos = Math.cos(lat * Math.PI / 180)
  let best: Exclude<KeralaDistrict, 'Elsewhere'> | null = null
  let bestD = Infinity
  for (const [name, [la, lo]] of Object.entries(DISTRICT_HQ)) {
    const d = Math.hypot((lo - lon) * cos, la - lat)
    if (d < bestD) {
      bestD = d
      best = name as Exclude<KeralaDistrict, 'Elsewhere'>
    }
  }
  return best
}

// ---------------------------------------------------------------------------------------------
// Clustering: a world-space grid, so clusters depend only on the zoom step (never on panning).
// ---------------------------------------------------------------------------------------------

export interface ClusterInput { key: string, x: number, y: number }
export interface Cluster<T extends ClusterInput> { key: string, x: number, y: number, members: T[] }

/**
 * Groups points into `cell`-sized squares of the map (world units). Groups with fewer than `min`
 * points come back as single-member clusters (drawn as plain dots). A cluster sits at its members'
 * mean, and its key is stable for the same cell and the same members' first key.
 */
export function clusterGrid<T extends ClusterInput>(points: readonly T[], cell: number, min = 2): Cluster<T>[] {
  if (!(cell > 0)) return points.map(p => ({ key: p.key, x: p.x, y: p.y, members: [p] }))
  const cells = new Map<string, T[]>()
  for (const p of points) {
    const id = `${Math.floor(p.x / cell)}:${Math.floor(p.y / cell)}`
    const list = cells.get(id)
    if (list) list.push(p)
    else cells.set(id, [p])
  }
  const out: Cluster<T>[] = []
  for (const [id, members] of cells) {
    if (members.length < min) {
      for (const p of members) out.push({ key: p.key, x: p.x, y: p.y, members: [p] })
      continue
    }
    let sx = 0
    let sy = 0
    for (const p of members) {
      sx += p.x
      sy += p.y
    }
    out.push({ key: `c${cell.toFixed(3)}:${id}`, x: sx / members.length, y: sy / members.length, members })
  }
  return out
}
