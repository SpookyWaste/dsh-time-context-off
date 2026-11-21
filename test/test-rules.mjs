// Behaviour of the reading rules: the three switches select whole segments and
// join them with one space; the zone needs the timestamp; an unreadable
// reading is refused (the caller leaves the message untouched).
import assert from 'node:assert/strict'
import { renderReading, parseReading } from '../lib/rules.js'

const SAMPLE = [
  'Time sampled while preparing turn 14, step 55: 2026-11-21T13:32:57+08:00[Asia/Shanghai]',
  'Browser time zone for this request: Asia/Shanghai. Interpret otherwise-unqualified dates and times in this zone.',
  'Elapsed since the preceding step context: 10m 1s.',
].join('\n')

const reading = parseReading(SAMPLE)
assert.deepEqual(reading, {
  turn: '14',
  step: '55',
  dateTime: '2026-11-21T13:32:57',
  zone: '+08:00[Asia/Shanghai]',
})

const all = { turnStep: true, dateTime: true, zone: true }
assert.equal(renderReading(reading, all), 'Turn 14, step 55, 2026-11-21T13:32:57+08:00[Asia/Shanghai]')
assert.equal(renderReading(reading, { turnStep: false, dateTime: true, zone: true }), '2026-11-21T13:32:57+08:00[Asia/Shanghai]')
assert.equal(renderReading(reading, { turnStep: false, dateTime: true, zone: false }), '2026-11-21T13:32:57')
assert.equal(renderReading(reading, { turnStep: true, dateTime: false, zone: false }), 'Turn 14, step 55,')
assert.equal(renderReading(reading, { turnStep: false, dateTime: false, zone: true }), '', 'zone alone injects nothing')
assert.equal(renderReading(reading, { turnStep: false, dateTime: false, zone: false }), '', 'all off injects blank content')

// A timestamp without a zone suffix still parses and renders as itself.
const noZone = parseReading('Time sampled while preparing turn 2, step 1: 2026-11-21T13:35:34')
assert.deepEqual(noZone, { turn: '2', step: '1', dateTime: '2026-11-21T13:35:34', zone: '' })
assert.equal(renderReading(noZone, all), 'Turn 2, step 1, 2026-11-21T13:35:34')

// Anything else is not a reading.
assert.equal(parseReading(''), undefined)
assert.equal(parseReading('Some other context snapshot'), undefined)
assert.equal(parseReading('Time sampled while preparing turn x, step 1: 2026-11-21T13:35:34'), undefined)

console.log('test-rules: ok')
