import type { WeekId } from '../../shared/mwm/schedule'
import type { MwmBrief } from '../../shared/mwm/types'

/** The challenge API releases each brief after its drop time. */
export const MWM_BRIEFS: Record<WeekId, MwmBrief> = {
  0: {
    summary:
      'A one-hour task at the kick-off build-a-thon, also open online. Build something tiny, such as a blinking LED or a single sensor reading, document it with the template and submit it.',
    mustHave: [
      'Something tiny that works: a blinking LED, one sensor reading, a button that does a thing.',
      'Documented with the template and submitted through the same flow as the real challenges.',
    ],
    stretch: [],
    startingPoints: 'Any board you have. The kick-off covers ESP32 and sensors, open-source contributions, how to document a build, and how to get started with hardware and makerspaces.',
    whyHere:
      'Everyone learns the submission flow before the real challenges start. Submitting the warm-up stamps your passport. Each accepted challenge build then earns the next reward: a sticker, a button badge, a PCB badge and the Finisher T-shirt.',
  },
  1: {
    summary:
      'Talks, meetups and late-night discussions happen around us every day, and almost none of it is recorded. Build a cheap, easy way to capture a discussion and turn it into something people can read later.',
    mustHave: [
      'Records a real discussion of 2 minutes or more with several speakers and produces a readable record (transcript or timestamped summary).',
      'A finished, usable tool: a packaged device or an app someone else can install, not a loose script.',
      'An organiser who is not technical can set it up in under 5 minutes.',
      'Everyone being recorded can see it is on and has agreed to it.',
    ],
    stretch: [
      'Speaker labels',
      'Works offline',
      'Handles Malayalam and Manglish',
      'A visible "recording" light for consent',
      'Publishes notes automatically',
    ],
    startingPoints:
      'Hardware or software-only entries both count: an ESP32 with an I2S microphone, a Raspberry Pi running Whisper, or a phone or laptop app.',
    whyHere:
      'Off-the-shelf tools still struggle with mixed Malayalam and English speech. This is a real local problem, not a toy one.',
  },
  2: {
    summary:
      'Air quality is a growing concern across India, and Kochi is no exception. Build a complete, low-cost air quality monitor that can be installed at a home, school or street corner and left running, with readings people can trust and act on.',
    mustHave: [
      'A finished unit ready to install. A perforated board or a custom PCB can both be used in the finished unit.',
      'Measures at least one of PM2.5, PM10, nitrogen dioxide, sulphur dioxide, carbon monoxide, ground-level ozone, ammonia or lead, plus temperature and humidity. Use a sensor designed for the pollutant you measure.',
      'An enclosure suited to where it is mounted (weatherproof if outdoors) and its own power supply.',
      'Publishes readings online to a dashboard or map.',
    ],
    stretch: [
      'A sanity check against the nearest public monitoring station',
      'Solar power',
      'Gas sensors such as CO₂ or NO₂',
      'Uploads to an open map',
      'Alerts when the air is bad',
      'An installation guide others can follow',
    ],
    startingPoints: 'An ESP32 with a PMS5003 or SDS011 sensor, plus a BME280 for temperature and humidity.',
    whyHere:
      'The strongest designs could be deployed around Kochi with civic partners such as the Kochi Corporation.',
  },
  3: {
    summary:
      'Desk buddies, small companion gadgets that live on your desk, are trending. Build one that makes your workday more useful or more fun.',
    mustHave: [
      'A physical object with at least one input (button, sensor, touch, voice) and one output (screen, light, sound, motion).',
      'A finished enclosure: 3D print, wood, acrylic or cardboard all count.',
      'It does one thing well: a focus timer, notifications, a posture or water reminder, a mood companion.',
    ],
    stretch: [
      'A personality: expressions, animations',
      'Connects to your calendar or an API',
      'Runs a small local AI model',
      'A printable open enclosure others can copy',
    ],
    startingPoints: 'An ESP32 or Raspberry Pi Pico with a small OLED screen, a servo, or an LED matrix.',
    whyHere: 'A desk buddy that shows your indoor air quality is a remix of two challenges, and earns the remix bonus.',
  },
  4: {
    summary:
      'Our grandparents could look at a plant or a bird and name it, and tell you what it was good for. Most of us cannot. Build something that helps people learn the species around them, ideally as a game, something like Pokémon Go for nature.',
    mustHave: [
      'Identifies or teaches at least 10 plants or birds found in Kerala, and works outdoors (on a phone or a device).',
      "Shows each species' common name, Malayalam name and scientific name with one useful fact.",
      'Includes a game element: a collection, points or quests.',
      'A finished app or device that someone else can install and use.',
    ],
    stretch: [
      'Bird-song recognition',
      'AR overlays',
      'Works offline',
    ],
    startingPoints:
      'Existing identification models or APIs are allowed, as long as the entry adds its own layer (local species data, the game, the hardware). Software-only entries are welcome.',
    whyHere: 'Help people recognise local plants and birds and learn what makes each species distinctive.',
  },
}
