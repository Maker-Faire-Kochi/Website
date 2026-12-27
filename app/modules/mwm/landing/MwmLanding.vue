<script setup lang="ts">
/**
 * /makewithmakey: one screen per section, with its own top bar and index instead of the site's.
 * The markup is static; landing.js moves it. Dates come from the schedule.
 */
import { finalLabel, sprintSpan } from '~~/shared/mwm/schedule'
import makeyWide from '~/assets/img/mwm/hero/makey.webp'
import makeyPhone from '~/assets/img/mwm/hero/makey-phone.webp'
import libreFranklin from '~/assets/fonts/mwm/a582c3cf9b00b009.woff2?url'
import { startLanding } from './landing.js'
import landingCss from './landing.css?inline'

const sprint = useMwmSprint()
const weeks = useMwmWeeks()
const { load } = useMwmSprintLoader()
const DEADLINE = finalLabel(sprint.value).replace(/(\d) /g, '$1\u00A0')

useHead({
  // Before the first paint, so nothing is drawn open and then folded.
  script: [{ innerHTML: "document.documentElement.classList.add('js')", tagPriority: 'critical' }],
  link: [
    { rel: 'preload', as: 'font', type: 'font/woff2', href: libreFranklin, crossorigin: '' },
    { rel: 'preload', as: 'image', type: 'image/webp', href: makeyWide, media: '(min-width: 441px)', fetchpriority: 'high' },
    { rel: 'preload', as: 'image', type: 'image/webp', href: makeyPhone, media: '(max-width: 440px)', fetchpriority: 'high' },
  ],
})

// Written into this page's HTML by the server, never a plain import: NuxtLink prefetches the landing from the other
// sprint pages, and that would apply its CSS to them.
if (import.meta.server) useHead({ style: [{ innerHTML: landingCss }] })

onMounted(() => startLanding(sprint.value, load))
</script>

<template>
  <div class="mwm-landing">
  <a href="#hero" class="chrome-logo" aria-label="Maker Faire Kochi home">
    <img src="~/assets/img/mwm/logo.png" alt="Maker Faire Kochi" />
  </a>

  <div class="chrome-bar" id="chromeBar"></div>
  <div class="chrome-right">
    <a class="submit-btn" href="/makewithmakey/submit" aria-label="Submit a build">Submit<span class="more"> a build</span></a>
    <button type="button" class="index-btn" id="indexBtn" aria-haspopup="dialog" aria-controls="indexMenu">Index</button>
  </div>

  <dialog class="index-menu" id="indexMenu" aria-label="Index">
    <nav class="ix">
      <ol class="ix-list">
        <li><a href="#hero" style="--c: var(--yellow)"><b>Make with Makey</b><span><i>Start here</i></span></a></li>
        <li><a href="#rewards" style="--c: #11684d; --t: #fff"><b>Real swag</b><span><i>One piece per accepted build</i></span></a></li>
        <li><a href="#challenges" style="--c: #d8d6d0"><b>Weekly drops</b><span><i id="ixWeek">A new brief every Monday</i></span></a></li>
        <li><a href="#how" style="--c: var(--yellow)"><b>How it works</b><span><i>From sign-up to swag</i></span></a></li>
        <li><a href="#where" style="--c: var(--red); --t: #fff"><b>Where to build</b><span><i>At home or at a build day</i></span></a></li>
        <li><a href="#passport" style="--c: #26306b; --t: #fff"><b>Maker passport</b><span><i>A stamp for every week</i></span></a></li>
        <li><a href="#faire" style="--c: var(--cyan)"><b>Maker Faire Kochi</b><span><i>5–6 Feb 2027</i></span></a></li>
        <li><a href="#faq" style="--c: var(--studio)"><b>Before you ask</b><span><i>Eight quick answers</i></span></a></li>
      </ol>
      <div class="ix-do">
        <button type="button" class="ix-shut" id="indexShut">Close</button>
        <ul>
          <li><a href="/makewithmakey/submit">Submit a build</a></li>
          <li><a href="/makewithmakey/passport">Your passport</a></li>
          <li><a href="/makewithmakey/events">Find an event</a></li>
          <li><a href="/makewithmakey/events/request">Host an event</a></li>
          <li><a href="/makewithmakey/guide">Sprint guide</a></li>
        </ul>
        <a class="ix-reg" href="/makewithmakey/register">Register free<small>Alone or with a friend</small></a>
      </div>
    </nav>
  </dialog>

  <main id="main">
  <!-- Hero -->
  <section id="hero" aria-labelledby="hr-title">
    <div class="stage">
      <h1 id="hr-title" aria-label="Make with Makey"><span class="l1" aria-hidden="true"><span class="a">MAKE</span> <span class="b">WITH</span></span><span class="l2" aria-hidden="true">MAKE</span><span class="slot" aria-hidden="true">Y</span></h1>
      <div class="crew"><span class="y" aria-hidden="true">Y</span><button type="button" class="mk" aria-label="Makey, holding up the last letter. Press to push it in again."></button></div>
      <div class="say">
        <p><b>A free four-week build sprint.</b> A real problem drops every Monday. Build an answer, alone or with a friend. Earn swag and collect it at Maker Faire Kochi.</p>
        <a class="cta" href="/makewithmakey/register">Register free</a>
      </div>
      <a class="now" id="hrNow" href="/makewithmakey/challenges/1"><b>{{ sprintSpan(sprint) }}</b></a>
    </div>
  </section>

  <!-- Rewards -->
  <section id="rewards" aria-labelledby="rw-title">
    <div class="rw-copy">
      <h2 class="rw-title" id="rw-title">Every accepted build earns <em>real&nbsp;swag.</em></h2>
      <div class="rw-actions">
        <a href="/makewithmakey/register" class="rw-cta">Register free</a>
      </div>
    </div>

    <figure class="rw-board">
      <span class="rw-fx">
        <img loading="lazy" src="~/assets/img/mwm/rewards/cut/pico-breadboard.webp" alt="A Raspberry Pi Pico on a breadboard, powered by a red USB cable that runs off the page" draggable="false" />
        <i class="rw-cable" aria-hidden="true"></i>
      </span>
    </figure>
    <p class="rw-pico-note"><small>For the top projects</small>Win a Raspberry Pi&nbsp;Pico.</p>

    <div class="rw-row">
    <figure class="rw-item rw-pile-item" id="stickerPile" role="button" tabindex="0" aria-expanded="false" aria-label="Sticker pile, 1 accepted build. Press to spread the stickers out." style="--ar:1.389; --rot:0deg; --i:1">
      <span class="rw-fx"><span class="rw-pile"><span class="rw-stk" style="--box:1.0000; --l:26.4; --t:6.8; --w:36; --r:8deg; --z:1; --k:0; --er:-4deg; --dx:-22.4; --dy:-70.8; --ds:1.222; --mx:-4.4; --my:-154.8; --ms:1.944"><img loading="lazy" class="rw-art" src="~/assets/img/mwm/rewards/art/0.webp" alt="" aria-hidden="true" draggable="false" style="left:-19.099%;top:-18.623%;width:138.9%;height:138.9%"></span><span class="rw-stk" style="--box:1.0000; --l:15.8; --t:17.2; --w:32; --r:-10deg; --z:2; --k:4; --er:-3deg; --dx:182.2; --dy:-79.2; --ds:1.375; --mx:168.2; --my:-163.2; --ms:2.188"><img loading="lazy" class="rw-art" src="~/assets/img/mwm/rewards/art/1.webp" alt="" aria-hidden="true" draggable="false" style="left:-21.088%;top:-22.204%;width:144.339%;height:144.339%"></span><span class="rw-stk" style="--box:1.2002; --l:18.3; --t:34.6; --w:34; --r:5deg; --z:4; --k:2; --er:-2deg; --dx:82.7; --dy:-94.7; --ds:1.294; --mx:4.7; --my:-98.7; --ms:2.059"><img loading="lazy" class="rw-art" src="~/assets/img/mwm/rewards/art/2.webp" alt="" aria-hidden="true" draggable="false" style="left:-20.201%;top:-24.324%;width:141.475%;height:149.619%"></span><span class="rw-stk" style="--box:0.8381; --l:48.3; --t:8.2; --w:30; --r:9deg; --z:3; --k:1; --er:3deg; --dx:6.7; --dy:-72.1; --ds:1.333; --mx:56.7; --my:-156.1; --ms:2.0"><img loading="lazy" class="rw-art" src="~/assets/img/mwm/rewards/art/3.webp" alt="Die-cut Makey waving sticker" draggable="false" style="left:-22.917%;top:-18.666%;width:146.032%;height:139.68%"></span><span class="rw-stk" style="--box:3.2611; --l:35.3; --t:46.7; --w:42; --r:4deg; --z:7; --k:5; --er:2deg; --dx:209.7; --dy:-99.1; --ds:1.286; --mx:143.7; --my:-103.1; --ms:1.81"><img loading="lazy" class="rw-art" src="~/assets/img/mwm/rewards/art/4.webp" alt="" aria-hidden="true" draggable="false" style="left:-16.014%;top:-54.997%;width:133.782%;height:210.745%"></span><span class="rw-stk" style="--box:1.0654; --l:30.0; --t:17.8; --w:40; --r:-3deg; --z:6; --k:3; --er:3deg; --dx:116.0; --dy:-82.5; --ds:1.1; --mx:70.0; --my:-86.5; --ms:1.75"><img loading="lazy" class="rw-art" src="~/assets/img/mwm/rewards/art/5.webp" alt="Die-cut Make with Makey sticker: Makey cheering with star eyes" draggable="false" style="left:-16.667%;top:-17.994%;width:134.524%;height:136.98%"></span></span></span>
      <span class="rw-num" aria-hidden="true">1</span>
      <figcaption><span class="rw-name">Sticker</span><span class="rw-count">1 build <i class="rw-tap"></i></span></figcaption>
    </figure>

    <figure class="rw-item" style="--ar:1; --rot:8deg; --i:2">
      <span class="rw-fx"><img loading="lazy" class="rw-art" src="~/assets/img/mwm/rewards/art/6.webp" alt="" aria-hidden="true" draggable="false" style="left:-9.467%;top:-9.797%;width:119.719%;height:119.719%"></span>
      <span class="rw-num" aria-hidden="true">2</span>
      <figcaption><span class="rw-name">Button badge</span><span class="rw-count">2 builds</span></figcaption>
    </figure>

    <figure class="rw-item" style="--ar:1.111; --rot:-5deg; --i:3">
      <span class="rw-fx"><img loading="lazy" class="rw-art" src="~/assets/img/mwm/rewards/art/7.webp" alt="" aria-hidden="true" draggable="false" style="left:-8.409%;top:-9.797%;width:117.284%;height:119.719%"></span>
      <span class="rw-num" aria-hidden="true">3</span>
      <figcaption><span class="rw-name">PCB badge</span><span class="rw-count">3 builds</span></figcaption>
    </figure>

    <figure class="rw-item" style="--ar:1.077; --rot:5deg; --i:4">
      <span class="rw-fx"><img loading="lazy" class="rw-art" src="~/assets/img/mwm/rewards/art/8.webp" alt="" aria-hidden="true" draggable="false" style="left:-8.771%;top:-9.797%;width:117.916%;height:119.719%"></span>
      <span class="rw-num" aria-hidden="true">4</span>
      <figcaption><span class="rw-name">Finisher T&#8209;shirt</span><span class="rw-count">4 builds</span></figcaption>
    </figure>
    </div>

    <p class="rw-claim">Claimed in person at Maker Faire Kochi in the Make with Makey zone. Under-18s need parent or guardian permission.</p>
  </section>

  <!-- Weekly drops: landing.js fills in the sleeves -->
  <section id="challenges" aria-labelledby="dr-title">
    <div class="dr-copy">
      <h2 id="dr-title">A new problem every Monday.</h2>
      <p class="dr-lead">Each brief stays sealed until its Monday, then stays open till {{ DEADLINE }}. Start with any week.</p>
      <div class="dr-actions">
        <a class="dr-cta" id="drCta" href="#">Read this week’s brief</a>
        <span class="dr-next" id="drNext"></span>
      </div>
    </div>
    <figure class="dr-focus" id="drFocus" aria-live="polite"></figure>
    <ol class="dr-shelf" id="drShelf" aria-label="All five weeks"></ol>
  </section>

  <!-- How it works -->
  <section id="how" aria-labelledby="how-title">
    <div class="stage"><div class="sheet shade" aria-hidden="true">
      <div class="cast" aria-hidden="true"><i></i><img loading="lazy" class="run" src="~/assets/img/mwm/how/run.webp" alt=""><img loading="lazy" class="think" src="~/assets/img/mwm/how/think.webp" alt=""><img loading="lazy" class="jump" src="~/assets/img/mwm/how/starjump.webp" alt=""></div></div><div class="sheet">
      <div class="row a">
        <div class="pn cover"><div class="face"><svg class="way" viewBox="0 0 424 388" aria-hidden="true"><path style="--k:0" d="M318.0 262.0L322.5 261.9L326.9 261.6"/><path style="--k:1" d="M333.9 260.6L339.2 259.4L343.1 258.4"/><path style="--k:2" d="M350.4 255.7L355.0 253.6L358.3 251.8"/><path style="--k:3" d="M365.8 247.2L369.8 244.3L372.7 242.0"/><path style="--k:4" d="M378.3 237.1L381.9 233.7L385.4 230.1"/><path style="--k:5" d="M390.6 224.6L393.9 220.8L396.3 218.0"/><path style="--k:6" d="M401.2 212.2L404.3 208.3L407.5 204.5"/><path style="--k:7" d="M412.3 198.8L415.5 195.0L418.7 191.4"/><path style="--k:8" d="M423.7 186.1L427.0 182.8L430.5 179.6"/><path style="--k:9" d="M436.8 174.4L440.5 171.7L444.4 169.2"/><path style="--k:10" d="M451.5 165.5L455.7 163.8L459.1 162.7"/><path style="--k:11" d="M467.2 160.8L472.2 160.2L476.0 160.0"/><path style="--k:12" d="M484.0 160.2L489.2 160.5L492.9 160.8"/></svg>
          <h2 id="how-title"><span>How it works</span><svg class="cut" viewBox="0 0 424 388" aria-hidden="true"><g><path transform="translate(26 28) rotate(-2) scale(0.98)" d="M4,6 36,0 38,42 62,40 60,2 96,6 92,118 60,120 62,76 38,78 40,116 2,120z"/></g><g><path transform="translate(129.0 33) rotate(2) scale(0.98)" d="M20,4 78,0 100,34 96,92 70,120 24,116 0,84 4,28zM40,40 62,38 66,78 42,82z"/></g><g><path transform="translate(236.0 26) rotate(1) scale(0.98)" d="M0,4 32,0 42,66 56,22 82,20 92,68 102,0 134,6 112,120 78,118 68,74 56,120 22,118z"/></g><g><path transform="translate(30 157) rotate(3) scale(0.8)" d="M4,2 42,6 38,118 0,114z"/></g><g><path transform="translate(71.6 160) rotate(-3) scale(0.8)" d="M0,6 96,0 98,34 66,36 62,120 30,116 34,38 2,42z"/></g><g><path transform="translate(24 262) rotate(1) scale(0.66)" d="M0,0 34,6 40,62 58,28 78,26 90,64 98,4 130,0 114,116 82,120 66,82 52,116 18,120z"/></g><g><path transform="translate(115.8 265) rotate(-2) scale(0.66)" d="M30,0 84,8 98,48 86,104 46,120 8,98 0,40zM42,36 64,44 60,80 38,74z"/></g><g><path transform="translate(187.8 260) rotate(2) scale(0.66)" d="M4,4 66,0 92,24 88,56 68,70 98,114 62,120 42,80 38,80 40,118 2,116zM38,30 58,28 58,48 38,50z"/></g><g><path transform="translate(258.5 264) rotate(-1) scale(0.66)" d="M4,0 38,4 36,44 66,2 100,10 66,56 100,112 62,120 38,78 36,120 0,114z"/></g><g><path transform="translate(330.5 259) rotate(3) scale(0.66)" d="M22,4 88,0 94,34 48,36 46,44 82,48 98,74 90,108 64,120 6,116 2,82 58,84 60,76 20,74 2,50 4,20z"/></g></svg></h2>
          <img loading="lazy" class="wave" src="~/assets/img/mwm/how/wave.webp" alt="Makey waving">
          <p>Four steps, from brief to goody.</p>
        </div>
        <div class="pn p1"><div class="face"><svg class="way" viewBox="424 0 424 388" aria-hidden="true"><path style="--k:3" d="M365.8 247.2L369.8 244.3L372.7 242.0"/><path style="--k:4" d="M378.3 237.1L381.9 233.7L385.4 230.1"/><path style="--k:5" d="M390.6 224.6L393.9 220.8L396.3 218.0"/><path style="--k:6" d="M401.2 212.2L404.3 208.3L407.5 204.5"/><path style="--k:7" d="M412.3 198.8L415.5 195.0L418.7 191.4"/><path style="--k:8" d="M423.7 186.1L427.0 182.8L430.5 179.6"/><path style="--k:9" d="M436.8 174.4L440.5 171.7L444.4 169.2"/><path style="--k:10" d="M451.5 165.5L455.7 163.8L459.1 162.7"/><path style="--k:11" d="M467.2 160.8L472.2 160.2L476.0 160.0"/><path style="--k:12" d="M484.0 160.2L489.2 160.5L492.9 160.8"/><path style="--k:13" d="M501.3 161.9L505.8 162.7L510.2 163.5"/><path style="--k:14" d="M517.4 165.2L522.3 166.6L526.1 167.7"/><path style="--k:15" d="M534.0 170.3L538.2 171.8L542.1 173.3"/><path style="--k:16" d="M550.2 176.5L554.3 178.0L558.2 179.4"/><path style="--k:17" d="M566.0 181.7L571.0 182.6L575.2 182.7"/><path style="--k:18" d="M582.7 180.9L586.5 178.8L590.3 175.6"/><path style="--k:19" d="M595.6 169.5L598.0 166.0L600.2 162.3"/><path style="--k:20" d="M603.4 154.7L604.4 150.2L604.6 146.0"/><path style="--k:21" d="M602.9 138.2L600.5 134.3L597.5 131.1"/><path style="--k:22" d="M590.5 126.9L586.0 125.6L581.7 125.1"/><path style="--k:23" d="M574.1 125.7L569.8 127.0L565.7 129.0"/><path style="--k:24" d="M559.5 133.9L556.6 137.3L554.1 141.3"/><path style="--k:25" d="M551.2 148.8L550.7 153.7L551.3 157.7"/><path style="--k:26" d="M554.7 164.9L557.8 168.6L560.9 171.6"/><path style="--k:27" d="M567.0 176.1L570.5 178.3L574.4 180.4"/><path style="--k:28" d="M581.8 183.9L586.4 185.8L590.1 187.2"/><path style="--k:29" d="M597.9 189.8L601.9 191.0L606.2 192.1"/><path style="--k:30" d="M613.5 193.9L618.1 195.0L622.8 195.9"/><path style="--k:31" d="M630.8 197.4L635.8 198.2L639.2 198.7"/><path style="--k:32" d="M647.8 199.8L653.2 200.4L656.8 200.8"/><path style="--k:33" d="M664.1 201.4L669.7 201.9L673.4 202.1"/><path style="--k:34" d="M681.0 202.4L686.8 202.6L690.8 202.7"/><path style="--k:35" d="M698.6 202.8L702.6 202.8L706.6 202.8"/><path style="--k:36" d="M714.7 202.6L720.9 202.3L725.0 202.1"/><path style="--k:37" d="M733.2 201.7L737.4 201.3L741.5 201.0"/><path style="--k:38" d="M749.9 200.2L754.1 199.8L758.2 199.3"/><path style="--k:39" d="M766.0 198.1L771.5 197.1L775.1 196.4"/><path style="--k:40" d="M783.5 194.5L788.3 193.2L791.4 192.4"/><path style="--k:41" d="M799.9 189.5L803.9 188.1L807.7 186.5"/><path style="--k:42" d="M814.8 183.4L819.1 181.2L823.2 179.0"/><path style="--k:43" d="M830.5 174.7L834.6 172.1L837.7 170.0"/><path style="--k:44" d="M844.6 165.2L848.4 162.6L851.9 160.3"/><path style="--k:45" d="M859.0 156.8L863.8 155.7L868.1 155.8"/><path style="--k:46" d="M875.3 158.2L879.2 160.5L882.7 163.1"/><path style="--k:47" d="M889.0 168.6L892.4 171.9L895.1 174.7"/><path style="--k:48" d="M900.0 180.0L903.9 184.4L906.7 187.7"/><path style="--k:49" d="M911.7 194.0L914.8 198.1L916.9 201.1"/></svg>
          <svg class="no" viewBox="-4 -4 112 130" role="img" aria-label="1"><g><path transform="translate(0 0) rotate(-2) scale(1)" d="M10,20 44,0 60,2 58,120 24,118 26,44 8,48z"/></g></svg>
          <img loading="lazy" class="run" src="~/assets/img/mwm/how/run.webp" alt="Makey running"><img loading="lazy" class="pass" src="~/assets/img/mwm/how/passport.webp" alt="a Maker Passport">
          <div class="txt"><h3>Register</h3><p>It’s free, and you do it once. You get a Maker Passport that covers every week. Come alone or bring one teammate.</p></div>
        </div><div class="back"></div>
        <div class="pn p2"><div class="face"><svg class="way" viewBox="848 0 424 388" aria-hidden="true"><path style="--k:40" d="M783.5 194.5L788.3 193.2L791.4 192.4"/><path style="--k:41" d="M799.9 189.5L803.9 188.1L807.7 186.5"/><path style="--k:42" d="M814.8 183.4L819.1 181.2L823.2 179.0"/><path style="--k:43" d="M830.5 174.7L834.6 172.1L837.7 170.0"/><path style="--k:44" d="M844.6 165.2L848.4 162.6L851.9 160.3"/><path style="--k:45" d="M859.0 156.8L863.8 155.7L868.1 155.8"/><path style="--k:46" d="M875.3 158.2L879.2 160.5L882.7 163.1"/><path style="--k:47" d="M889.0 168.6L892.4 171.9L895.1 174.7"/><path style="--k:48" d="M900.0 180.0L903.9 184.4L906.7 187.7"/><path style="--k:49" d="M911.7 194.0L914.8 198.1L916.9 201.1"/><path style="--k:50" d="M921.5 207.8L923.9 211.5L926.0 215.2"/><path style="--k:51" d="M930.0 222.1L932.2 226.3L934.2 230.4"/><path style="--k:52" d="M937.6 237.4L939.8 241.9L941.5 245.6"/><path style="--k:53" d="M945.1 252.6L947.3 256.6L949.7 260.6"/><path style="--k:54" d="M954.1 267.0L957.2 270.7L960.0 273.8"/><path style="--k:55" d="M965.8 279.2L969.4 282.2L972.6 284.6"/><path style="--k:56" d="M979.7 289.3L983.7 291.7L986.8 293.4"/><path style="--k:57" d="M994.9 297.6L997.4 298.8L1000.0 300.0"/><path style="--k:58" d="M1210.0 350.0L1213.8 348.3L1217.2 346.4"/><path style="--k:59" d="M1224.1 341.0L1227.5 337.5L1229.9 334.4"/><path style="--k:60" d="M1234.3 327.8L1236.7 323.3L1238.5 319.5"/><path style="--k:61" d="M1241.3 312.7L1242.8 308.7L1244.3 304.6"/><path style="--k:62" d="M1247.0 296.3L1248.4 292.1L1249.7 287.9"/><path style="--k:63" d="M1252.1 280.7L1253.9 275.7L1255.4 271.8"/><path style="--k:64" d="M1258.7 264.2L1260.9 259.8L1262.9 256.4"/><path style="--k:65" d="M1267.3 250.2L1270.5 246.8L1273.9 243.7"/><path style="--k:66" d="M1281.1 239.3L1285.6 237.5L1289.6 236.4"/><path style="--k:67" d="M1297.3 235.4L1302.1 235.3L1305.9 235.6"/></svg>
          <svg class="no" viewBox="-4 -4 112 130" role="img" aria-label="2"><g><path transform="translate(0 0) rotate(2) scale(1)" d="M4,30 30,2 74,0 96,28 90,56 54,86 98,84 96,120 2,118 4,88 56,44 52,34 36,36 34,48 6,50z"/></g></svg>
          <div class="txt"><h3>Pick a brief</h3><p>A new one opens every Monday. Start with any open one. <b>Each week’s build can earn you the next goody.</b></p></div>
          <div class="slv"><img loading="lazy" src="~/assets/img/mwm/drops/open-empty.webp" alt=""><img loading="lazy" class="peek" src="~/assets/img/mwm/how/peek-up.webp" alt="Makey popping out of a kraft sleeve with this week’s brief"><div class="card"><small>WEEK 01</small>Capture the conversation</div><img loading="lazy" class="fr" src="~/assets/img/mwm/drops/open-empty.webp" alt=""></div>
        </div><div class="back"></div></div></div></div>
      </div>
      <div class="row b">
        <div class="pn p3"><div class="face"><svg class="way" viewBox="0 388 424 388" aria-hidden="true"><path style="--k:68" d="M-50.0 530.0L-45.5 528.6L-42.2 527.7"/><path style="--k:69" d="M-34.5 525.9L-29.1 525.0L-24.8 524.5"/><path style="--k:70" d="M-17.5 524.2L-12.4 524.3L-8.3 524.6"/><path style="--k:71" d="M-0.4 525.8L4.4 527.0L8.1 528.2"/><path style="--k:72" d="M15.4 531.3L19.8 533.6L23.2 535.7"/><path style="--k:73" d="M29.8 540.7L33.7 544.2L36.8 547.3"/><path style="--k:74" d="M41.9 553.2L44.6 556.9L46.6 559.9"/><path style="--k:75" d="M51.1 567.2L53.5 571.8L55.2 575.4"/><path style="--k:76" d="M58.4 582.9L60.0 586.9L61.4 591.0"/><path style="--k:77" d="M63.7 598.2L65.0 602.7L66.2 607.3"/><path style="--k:78" d="M68.0 615.3L69.0 620.4L69.6 623.8"/><path style="--k:79" d="M70.8 630.8L71.5 636.3L72.0 640.0"/></svg>
          <svg class="no" viewBox="-4 -4 112 130" role="img" aria-label="3"><g><path transform="translate(0 0) rotate(-3) scale(1)" d="M6,4 88,0 94,30 70,52 96,72 88,108 58,120 8,116 4,84 52,86 56,76 28,72 30,44 52,40 54,32 8,36z"/></g></svg>
          <div class="txt"><h3>Build it</h3><p>Hardware, software or both. Finish it, so someone else can use it. <b>As you go,</b> photograph the insides and note what each part cost.</p></div>
          <img loading="lazy" class="board" src="~/assets/img/mwm/rewards/cut/pico-breadboard.webp" alt="A circuit on a breadboard; its red cable runs over the fold into the repo"><img loading="lazy" class="think" src="~/assets/img/mwm/how/think.webp" alt="Makey working it out">
        </div><div class="back"></div>
        <div class="pn p4"><div class="face"><img loading="lazy" class="board" src="~/assets/img/mwm/rewards/cut/pico-breadboard.webp" alt="">
          <svg class="no" viewBox="-4 -4 112 130" role="img" aria-label="4"><g><path transform="translate(0 0) rotate(2) scale(1)" d="M50,2 84,0 82,66 100,68 98,96 82,96 84,120 48,118 50,98 2,100 0,70zM50,42 50,70 32,70z"/></g></svg>
          <div class="txt"><h3>Submit the repo</h3><p>Put it all in a public GitHub repo and send us the link. <b>Used AI tools? Say which ones, and what for.</b></p></div>
          <div class="repo"><b>your-name / your-build</b><ul>
            <li>README.md <span>how to rebuild it</span></li><li>/software, /hardware <span>code, wiring, 3D files</span></li><li>/media <span>at least 3 photos</span></li><li>bom.csv <span>parts and cost in ₹</span></li><li>LICENSE <span>an open licence</span></li><li>+ video link <span>60–120 seconds</span></li></ul></div>
        </div><div class="back"></div>
        <div class="pn end"><div class="face">
          <h3>We reply within<br>48 hours.</h3>
          <p>Accepted? Get a stamp and the next goody:</p>
          <ol class="goods"><li><img loading="lazy" src="~/assets/img/mwm/rewards/cut/sticker-makey.png" alt="">Sticker</li><li><img loading="lazy" src="~/assets/img/mwm/rewards/cut/button.webp" alt="">Button badge</li><li><img loading="lazy" src="~/assets/img/mwm/rewards/cut/pcb.webp" alt="">PCB badge</li><li><img loading="lazy" src="~/assets/img/mwm/rewards/cut/tshirt.webp" alt="">T&#8209;shirt</li></ol>
          <div class="fin"><p>Top projects also win a <b>Raspberry&nbsp;Pi&nbsp;Pico.</b></p>
          <p>Not yet? Resubmit by {{ DEADLINE }}.</p>
          <div class="lnk"><a href="/makewithmakey/register">Register free</a><a href="/makewithmakey/guide#document">README template</a></div></div>
          <img loading="lazy" class="jump" src="~/assets/img/mwm/how/starjump.webp" alt="Makey star-jumping">
        </div><div class="back"></div></div></div></div>
      </div>
    </div></div>
  </section>

  <!-- Maker passport -->
  <section id="where" aria-labelledby="where-title">
    <div class="r home"><h2 id="where-title">Where can you build?</h2><p class="w"><img loading="lazy" src="~/assets/img/mwm/where/w-home.webp" srcset="~/assets/img/mwm/where/w-home-s.webp 1236w, ~/assets/img/mwm/where/w-home.webp 2472w" sizes="100vw" alt="Home"></p>
      <p class="t">Your own table, any day, submitted online. Hardware, software or both.<br><a href="/makewithmakey/register">Start at home</a></p></div>
    <div class="r kochi"><img loading="lazy" class="ml" src="~/assets/img/mwm/where/ml-tinkerspace.webp" alt="TinkerSpace, in Malayalam"><p class="w"><img loading="lazy" src="~/assets/img/mwm/where/w-kochi.webp" srcset="~/assets/img/mwm/where/w-kochi-s.webp 1236w, ~/assets/img/mwm/where/w-kochi.webp 2209w" sizes="100vw" alt="Kochi"></p><img loading="lazy" class="b" src="~/assets/img/mwm/where/kochi.webp" alt="The TinkerSpace Kochi building">
      <div class="t">Build beside other people. Saturdays planned, dates to be announced.<span class="day">Saturday<i></i></span></div></div>
    <div class="r calicut"><p class="w"><img loading="lazy" src="~/assets/img/mwm/where/w-calicut.webp" srcset="~/assets/img/mwm/where/w-calicut-s.webp 1236w, ~/assets/img/mwm/where/w-calicut.webp 2438w" sizes="100vw" alt="Calicut"></p><img loading="lazy" class="b" src="~/assets/img/mwm/where/calicut.webp" alt="The tiled-roof TinkerSpace Calicut building"><img loading="lazy" class="ml" src="~/assets/img/mwm/where/ml-calicut.webp" alt="Calicut, in Malayalam">
      <div class="t">TinkerSpace, too.<span class="day">Saturday<i></i></span><a class="go" href="/makewithmakey/events">Find an event</a></div></div>
    <div class="r town"><p class="w"><img loading="lazy" src="~/assets/img/mwm/where/w-town.webp" srcset="~/assets/img/mwm/where/w-town-s.webp 1236w, ~/assets/img/mwm/where/w-town.webp 1851w" sizes="100vw" alt="Your town?"></p><p class="t"><b>Nothing near you? You’re the venue now.</b><br>Bring friends, tools and chai.<a class="go" href="/makewithmakey/events/request">Host an event</a></p><img loading="lazy" class="chai" src="~/assets/img/mwm/where/chai.webp" alt="A glass of chai, seen from above"></div>
  </section>
  <section id="passport" aria-labelledby="pp-title">
    <i class="pp-snap" style="top:calc(100svh * 0)"></i><i class="pp-snap" style="top:calc(100svh * 1)"></i><i class="pp-snap" style="top:calc(100svh * 2)"></i><i class="pp-snap" style="top:calc(100svh * 3)"></i><i class="pp-snap" style="top:calc(100svh * 4)"></i><i class="pp-snap" style="top:calc(100svh * 5)"></i><i class="pp-snap" style="top:calc(100svh * 6)"></i>
    <div class="pp-stage">
      <!-- the 3D booklet (booklet.ts) puts its canvas here; until it has drawn, the picture stands in -->
      <div id="ppBook" class="pp-book" role="img" aria-label="Sample Maker Passport: Makey’s. Scroll to turn its pages."></div>
      <img loading="lazy" class="pp-still" id="ppStill" src="~/assets/img/mwm/booklet/still.webp" alt="" />
      <h2 id="pp-title">One passport. Five stamps.</h2>
      <div class="pp-foot">
        <ol class="pp-caps" id="ppCaps" aria-live="polite">
          <li class="on">Register once and get a numbered <b>Maker Passport</b>.</li>
          <li><b>MWM-27-00001.</b> Your passport shows your maker handle, which a teammate needs to add you. Build solo or as a pair.</li>
          <li><b>Week 0 · {{ weeks[0]!.title }}.</b> The warm-up, and your first stamp.</li>
          <li><b>Week 1 · {{ weeks[1]!.title }}.</b> Submit a build; a reviewer answers within 48&nbsp;hours.</li>
          <li><b>Week 2 · {{ weeks[2]!.title }}.</b> Every accepted build gets its week’s stamp.</li>
          <li><b>Week 3 · {{ weeks[3]!.title }}.</b> Start with any open week. Submit by {{ DEADLINE }}.</li>
          <li><b>Week 4 · {{ weeks[4]!.title }}.</b> Bring your passport to Maker Faire Kochi, 5–6&nbsp;Feb.</li>
        </ol>
        <div class="pp-row">
          <a class="pp-cta" href="/makewithmakey/register">Get your passport</a>
          <span class="pp-leaf"><button type="button" id="ppPrev" aria-label="Previous page">←</button><span class="pp-count" id="ppCount">cover</span><button type="button" id="ppNext" aria-label="Next page">→</button></span>
        </div>
      </div>
    </div>
  </section>


  <!-- Maker Faire -->
  <section id="faire" aria-labelledby="fa-title">
    <p class="fa-when">5–6 Feb</p>
    <h2 id="fa-title">Then bring it to Kochi.</h2>
    <div class="fa-info">
      <p><b>Maker Faire Kochi 2027. Free entry.</b><br>The Grounds @ Chakola Mill,<br>North Kalamassery</p>
      <a class="fa-go" href="/#visit">Plan your visit</a>
    </div>
    <div class="fa-table">
      <img loading="lazy" class="fa-on fa-monitor fa-lay" style="--i:0;--from:-40% 0" src="~/assets/img/mwm/faire/monitor.webp" alt="An orange 3D-printed desk display reading 42">
      <div class="fa-on fa-spot"><span class="fa-card fa-lay" style="--i:2;--from:0 -60px">Your&nbsp;build here?</span></div>
      <img loading="lazy" class="fa-on fa-recorder fa-lay" style="--i:1;--from:40% 0" src="~/assets/img/mwm/faire/recorder.webp" alt="A wooden pocket voice recorder with a big red button">
      <p class="fa-who"><b>Finishers and award winners show their builds here.</b>Everyone else: come and collect the swag you earned, in the Make with Makey zone.</p>
      <p class="fa-by">Community partners: <a href="https://tinkerhub.org/" rel="noopener">TinkerHub</a>, <a href="https://tinkerhub.org/tinkerspace" rel="noopener">TinkerSpace</a>, <a href="https://makergram.com/" rel="noopener">MakerGram</a>, <a href="https://startupmission.kerala.gov.in/" rel="noopener">Kerala Startup Mission</a> and <a href="https://fablabkerala.in/" rel="noopener">Fab Lab Kerala</a>.</p>
    </div>
  </section>

  <!-- FAQ -->
  <section id="faq" aria-labelledby="fq-title">
    <div class="fq-in">
      <div>
        <h2 id="fq-title">Before <br>you <br>ask.</h2>
        <p class="fq-guide">Rules, checklists and the README template are in the <a href="/makewithmakey/guide">sprint guide</a>. Still stuck? <a href="mailto:makerfairekochi@gmail.com">Email us</a>.</p>
      </div>
      <div>
        <details open><summary>Is it free, and can I join alone?</summary><p>Yes to both. Build on your own or with one registered teammate.</p></details>
        <details><summary>I’ve never built anything. Can I join?</summary><p>Yes. Start with <a href="/makewithmakey/challenges/0">the warm-up brief</a>: something tiny, like a blinking LED or one sensor reading.</p></details>
        <details><summary>Do I have to finish all four weeks?</summary><p>No. Start with any open brief. Each accepted build from Weeks 1 to 4 earns the next goody, and all of them stay open until {{ DEADLINE }}.</p></details>
        <details><summary>Do I need to live in Kochi?</summary><p>No. Build and submit from anywhere. Swag is only handed out in person, at Maker Faire Kochi.</p></details>
        <details><summary>Can I use AI tools?</summary><p>Yes. Name them in your write-up and say what you used them for.</p></details>
        <details><summary>How are builds judged?</summary><p>On whether it works and meets the brief (25%), whether it’s finished enough for someone else to use (25%), how well it’s documented (20%), how useful it is locally (20%) and creativity (10%). <a href="/makewithmakey/guide#judging">Judging and awards</a></p></details>
        <details><summary>I’m under 18. Can I enter?</summary><p>Yes, with permission from a parent or guardian, both to enter and to claim your swag.</p></details>
        <details><summary>Can I write it up in Malayalam?</summary><p>Yes. English or Malayalam, whichever you prefer.</p></details>
      </div>
    </div>
  </section>
  </main>
  <footer id="end">
    <h2 class="en-top"><span class="en-till" style="display:block">Open until {{ DEADLINE }}.</span><a class="en-big" href="/makewithmakey/register">Register free</a></h2>
    <div class="en-links">
      <div><b>Your build</b><a href="/makewithmakey/submit">Submit a build</a><a href="/makewithmakey/passport">Your passport</a><a href="/makewithmakey/guide">Sprint guide</a></div>
      <div><b>Events</b><a href="/makewithmakey/events">Find an event</a><a href="/makewithmakey/events/request">Host an event</a><a href="/#visit">Visit the Faire</a></div>
      <div><b>Say hello</b><a href="mailto:makerfairekochi@gmail.com">Email</a><a href="https://instagram.com/makerfairekochi" rel="noopener">Instagram</a></div>
      <div class="en-who"><b>Maker Faire Kochi</b><a href="/">Main site</a><a href="/volunteer">Volunteer</a><a href="/interestform">Partner with us</a></div>
    </div>
    <p class="en-legal">© 2027 Maker Faire Kochi. Maker Faire is a registered trademark of <a href="https://make.co/">Make Community LLC</a>. Maker Faire Kochi is independently organized and operated under license from Make Community LLC.</p>
  </footer>
  </div>
</template>
