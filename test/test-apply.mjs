// End-to-end behaviour of the Host half against a stand-in Cordis context:
// the wrapper must be attached from `agent/created`, must be prepended, and must
// replace the injected reading before the loop sees it.
import assert from 'node:assert/strict'
import { apply } from '../lib/index.js'

const SAMPLE = [
  'Time sampled while preparing turn 14, step 55: 2026-11-21T13:32:57+08:00[Asia/Shanghai]',
  'Browser time zone for this request: Asia/Shanghai. Interpret otherwise-unqualified dates and times in this zone.',
  'Elapsed since the preceding step context: 10m 1s.',
].join('\n')

/** One message shaped like the time-context plugin's append. */
function reading(text = SAMPLE) {
  return {
    content: [{ type: 'text', text }],
    source: { kind: 'time-context', form: 'snapshot', sections: [{ name: 'time-context', text }] },
  }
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
  const step = async (messages) => agentListeners[0].listener({}, async () => ({ kind: 'enter', messages }))
  return { step, warnings }
}

// All segments: the fullest documented form.
const all = harness({ turnStep: true, dateTime: true, zone: true })
const full = await all.step([reading()])
assert.equal(full.messages[0].content[0].text, 'Turn 14, step 55, 2026-11-21T13:32:57+08:00[Asia/Shanghai]')
assert.deepEqual(full.messages[0].source.sections, [{
  name: 'time-context',
  text: 'Turn 14, step 55, 2026-11-21T13:32:57+08:00[Asia/Shanghai]',
}], 'the UI card reads sections, so they must match the content')

// Defaults: date and time only.
const defaults = harness({ turnStep: false, dateTime: true, zone: true })
const slim = await defaults.step([reading()])
assert.equal(slim.messages[0].content[0].text, '2026-11-21T13:32:57+08:00[Asia/Shanghai]')

// Zone alone is inert; everything off injects blank content.
const zoneOnly = harness({ turnStep: false, dateTime: false, zone: true })
assert.equal((await zoneOnly.step([reading()])).messages[0].content[0].text, '')
const none = harness({ turnStep: false, dateTime: false, zone: false })
const blank = await none.step([reading()])
assert.equal(blank.messages[0].content[0].text, '')
assert.deepEqual(blank.messages[0].source.sections, [{ name: 'time-context', text: '' }])

// Other messages and unreadable readings pass through untouched.
const other = { content: [{ type: 'text', text: 'hello' }], source: { kind: 'user' } }
const passed = await none.step([other, reading('Some other snapshot')])
assert.equal(passed.messages[0], other)
assert.equal(passed.messages[1].content[0].text, 'Some other snapshot')
assert.equal(none.warnings.length, 1, 'an unreadable reading warns once')

// A rejected step is returned unchanged.
const rejected = await none.step([reading()])
assert.equal(rejected.kind, 'enter')
const rejectHarness = harness({ turnStep: true, dateTime: true, zone: true })
const rejectedStep = await rejectHarness.step([])
assert.equal(rejectedStep.kind, 'enter')

console.log('test-apply: ok')
