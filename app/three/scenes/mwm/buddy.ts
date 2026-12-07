import { mwmSignal } from '../../core/signal'
import type { SceneFactory } from '../../core/stage'
import { MakeyActs, actDuration, type MakeyAct } from '../../robots/makey/acts'
import { actor, blocking, cycle, hopPose, studio, TAU } from './shared'

const POSTER_T = 0.4
const PERIOD = 5.6
const MOOD_ACT = {
  idle: 'idle',
  wave: 'wave',
  typing: 'nod',
  celebrate: 'cheer',
  oops: 'oops',
} satisfies Record<typeof mwmSignal.mood, MakeyAct>

const create: SceneFactory = (ctx) => {
  const { scene, camera, resize } = studio(ctx, 0.53)
  const bot = actor(scene, ctx)
  const stand = blocking(166)
  const player = new MakeyActs()
  let version = 0, tick = 0, age = 0
  function sample(dt: number) {
    stand(bot.cur, 0, 0, 0.32, TAU * cycle(POSTER_T + tick * dt, PERIOD) / PERIOD)
    // A hop is a gait layer. The player's cheer only owns the upper body.
    if (player.active === 'cheer') hopPose(age, bot.cur)
    player.step(dt, bot.cur)
  }
  sample(0)
  bot.reset()
  return {
    scene, camera, resize, frame: bot.frame,
    step(dt) {
      if (ctx.posterMode) return
      bot.advance()
      tick++
      if (version !== mwmSignal.version) {
        version = mwmSignal.version
        const act = MOOD_ACT[mwmSignal.mood]
        age = act === 'oops' ? 2.95 : 0
        player.play(act, age)
        if (act === 'wave' || act === 'cheer' || act === 'oops') player.queue('idle')
      }
      else if (age < actDuration(player.active)) age += dt
      sample(dt)
    },
    dispose: bot.dispose,
  }
}
export default create
