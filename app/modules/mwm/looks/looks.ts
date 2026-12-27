import { defineAsyncComponent } from 'vue'

export const LOOKS = {
  walk: defineAsyncComponent(() => import('./walk/WalkLook.vue')),
  map: defineAsyncComponent(() => import('./map/MapLook.vue')),
  console: defineAsyncComponent(() => import('./console/ConsoleLook.vue')),
  os: defineAsyncComponent(() => import('./os/OsLook.vue')),
}
export type Look = keyof typeof LOOKS
export const isLook = (v: unknown): v is Look => typeof v === 'string' && v in LOOKS
