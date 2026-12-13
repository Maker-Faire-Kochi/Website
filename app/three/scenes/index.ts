import type { SceneFactory } from '../core/stage'

/**
 * Every scene is its own dynamic chunk, imported only when its slot nears the
 * viewport. Names are what <SceneSlot scene="..."> and /lab/<name> use.
 */
export const SCENES = {
  'kit': () => import('./kit-demo'),
  'balancer': () => import('../robots/balancer/lab'),
  'duck': () => import('../robots/duck/lab'),
  'hero': () => import('./hero'),
  'backwater': () => import('./backwater'),
  'workshop': () => import('./workshop'),
  'electronics': () => import('./electronics'),
  'noise': () => import('./noise'),
  'machines': () => import('./machines'),
  'people': () => import('../people/lab'),
  'dog': () => import('../robots/dog/lab'),
  'makey': () => import('../robots/makey/lab'),
  'makey404': () => import('./makey404'),
  'mwm-hero': () => import('./mwm/hero'),
  'mwm-timeline': () => import('./mwm/timeline'),
  'mwm-rules': () => import('./mwm/rules'),
  'mwm-rewards': () => import('./mwm/rewards'),
  'mwm-builddays': () => import('./mwm/builddays'),
  'mwm-guidelines': () => import('./mwm/guidelines'),
  'mwm-stamp': () => import('./mwm/stamp'),
  'mwm-buddy': () => import('./mwm/buddy'),
  'mwm-drop': () => import('./mwm/drop'),
  'mwm-drop-locked': () => import('./mwm/drop-locked'),
  'mwm-passport': () => import('./mwm/passport'),
  'mwm-passport-tall': () => import('./mwm/passport').then(m => ({ default: m.tall })),
} satisfies Record<string, () => Promise<{ default: SceneFactory }>>

export type SceneName = keyof typeof SCENES

export function isSceneName(name: string): name is SceneName {
  return name in SCENES
}
