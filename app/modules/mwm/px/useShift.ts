/** Is the opening still covering the page? A layout keeps its hero Makey out while it is: the opening brings him in. */
export const shifting = () => import.meta.client && document.documentElement.classList.contains('px-shift')
const plays = ref(0)
export const useShiftPlays = () => plays
export function endShift() {
  const el = document.documentElement
  if (!el.classList.contains('px-shift')) return
  el.classList.remove('px-shift'); delete el.dataset.shift
  try { sessionStorage.setItem('mwm-shift', '1') } catch { /* private window */ }
  dispatchEvent(new Event('px-landed'))
}
/** The footer's "Replay the intro". */
export function replayShift() {
  scrollTo(0, 0)
  document.documentElement.classList.add('px-shift')
  plays.value++
}
/** Runs before the first paint: play it once a visit, not on a deep link, not for people who asked for less motion. */
export const SHIFT_BOOT = `(function(){var d=document.documentElement,q,p;d.classList.add('js');try{q=new URLSearchParams(location.search).get('intro');p=q==='1'||(q!=='0'&&!location.hash&&!sessionStorage.getItem('mwm-shift'));if(p&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&localStorage.getItem('mfk-motion-paused')!=='1'){d.classList.add('px-shift');setTimeout(function(){if(!d.dataset.shift)d.classList.remove('px-shift')},8000)}}catch(e){}})()`
