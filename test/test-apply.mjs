// End-to-end behaviour of the Host half against a stand-in Cordis context:
// the wrapper must be attached from `agent/created`, must be prepended, and must
// replace the injected reading before the loop sees it. The reading is parsed
// from `source.sections` when present, and the replacement keeps the reminder
// frame around the content while filing the unframed text under sections.
import assert from 'node:assert/strict'
import { apply } from '../lib/index.js'

const SAMPLE = [
  'Time sampled while preparing turn 14, step 55: 2026-11-21T13:32:57+08:00[Asia/Shanghai]',
  'Browser time zone for this request: Asia/Shanghai. Interpret otherwise-unqualified dates and times in this zone.',
  'Elapsed since the preceding step context: 10m 1s.',
].join('\n')

const FULL = 'Turn 14, step 55, 2026-11-21T13:32:57+08:00[Asia/Shanghai]'

/** One message shaped like the current append: framed content, unframed section. */
function reading(text = SAMPLE) {
  return {
    content: [{ type: 'text', text: `<system-reminder>\n${text}\n</system-reminder>` }],
    source: { kind: 'time-context', form: 'snapshot', sections: [{ name: 'time-context', text }] },
  }
}

/** A record written before the frame and the sections field existed. */
function legacyReading(text = SAMPLE) {
  return { content: [{ type: 'text', text }], source: { kind: 'time-context' } }
}

/** A box the way schemastery exposes a volatile field. */
const box = (value) => ({ get: () => value })

function harness(flags) {
  const root = new Map()
  const agentListeners = []
  const warnings = []
  const agent = {
    ctx: {
      on(name, listener, options) {
        agentListeners.push({ name, listener, options })
        return () => true
      },
    },
  }
  const ctx = {
    agents: { list: () => [] },
    logger: { warn: (message) => warnings.push(message) },
    effect: (callback) => callback(),
    on(name, listener) {
      root.set(name, listener)
      return () => true
    },
  }
  apply(ctx, { turnStep: box(flags.turnStep), dateTime: box(flags.dateTime), zone: box(flags.zone) })
  root.get('agent/created')({ agent })
  assert.equal(agentListeners.length, 1, 'one wrapper per Agent')
  assert.equal(agentListeners[0].name, 'agent/pre-step')
  assert.deepEqual(agentListeners[0].options, { prepend: true }, 'the wrapper must run outside the preset listener')
  const run = async (next) => agentListeners[0].listener({}, next)
  const step = async (messages) => run(async () => ({ kind: 'enter', messages }))
  return { step, run, warnings }
}

// All segments: the fullest documented form, still framed for the model.
const all = harness({ turnStep: true, dateTime: true, zone: true })
const full = await all.step([reading()])
assert.equal(full.messages[0].content[0].text, `<system-reminder>\n${FULL}\n</system-reminder>`)
assert.deepEqual(full.messages[0].source.sections, [{ name: 'time-context', text: FULL }],
  'the unframed text is what consumers read from sections')
assert.equal(full.messages[0].source.form, 'snapshot', 'the source fields survive the rewrite')

// Defaults: date and time only.
const defaults = harness({ turnStep: false, dateTime: true, zone: true })
const slim = await defaults.step([reading()])
assert.equal(slim.messages[0].content[0].text, '<system-reminder>\n2026-11-21T13:32:57+08:00[Asia/Shanghai]\n</system-reminder>')

// A record without the frame or sections still rewrites, and gains both.
const legacy = await all.step([legacyReading()])
assert.equal(legacy.messages[0].content[0].text, `<system-reminder>\n${FULL}\n</system-reminder>`)
assert.deepEqual(legacy.messages[0].source.sections, [{ name: 'time-context', text: FULL }])

// `sections` is the reading; it wins over a content block that does not parse.
const split = {
  content: [{ type: 'text', text: 'Some other snapshot' }],
  source: { kind: 'time-context', sections: [{ name: 'time-context', text: SAMPLE }] },
}
const fromSection = await all.step([split])
assert.equal(fromSection.messages[0].content[0].text, `<system-reminder>\n${FULL}\n</system-reminder>`)

// Zone alone is inert; everything off injects blank content with no frame.
const zoneOnly = harness({ turnStep: false, dateTime: false, zone: true })
assert.equal((await zoneOnly.step([reading()])).messages[0].content[0].text, '')
const none = harness({ turnStep: false, dateTime: false, zone: false })
const blank = await none.step([reading()])
assert.equal(blank.messages[0].content[0].text, '', 'an all-off injection costs no tokens')
assert.deepEqual(blank.messages[0].source.sections, [{ name: 'time-context', text: '' }])

// Other messages and unreadable readings pass through untouched.
const other = { content: [{ type: 'text', text: 'hello' }], source: { kind: 'user' } }
const unreadable = reading('Some other snapshot')
const passed = await none.step([other, unreadable])
assert.equal(passed.messages[0], other)
assert.equal(passed.messages[1], unreadable)
assert.equal(none.warnings.length, 1, 'an unreadable reading warns once')

// A rejected step is returned unchanged.
const rejectHarness = harness({ turnStep: true, dateTime: true, zone: true })
const rejected = await rejectHarness.run(async () => ({ kind: 'reject' }))
assert.deepEqual(rejected, { kind: 'reject' })

console.log('test-apply: ok')
