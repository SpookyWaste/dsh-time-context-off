// Smoke test for the browser artifact: the module-loader envelope, the slot
// registration key, and the two views the Plugins page asks for. The Host's
// real slot renderer is not simulated; only this module's own contract is.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

let loaded
globalThis.window = {
  __ModuleLoader__: {
    load(entry) { loaded = entry },
  },
}
new Function(readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8'))()

assert.equal(loaded?.id, 'dsh-time-context-off', 'the factory id must be the package name')

const React = {
  createElement: (type, props, ...children) => ({ type, props, children }),
  useState: (initial) => [initial, () => {}],
}

const registrations = []
const ctx = {
  effect: (callback) => { callback(); return () => {} },
  locale: {
    register(namespace, dictionaries) {
      assert.equal(namespace, 'settings.timeContextOff')
      assert.equal(typeof dictionaries.zh.summary, 'string')
      assert.equal(typeof dictionaries.en.summary, 'string')
      return () => {}
    },
    bind: () => (key) => key,
  },
  slots: {
    inject: (name, callback) => callback(),
    register(options, component) { registrations.push({ options, component }); return () => {} },
  },
}

const module = loaded.factory((name) => {
  assert.equal(name, 'react', 'the artifact requires only the react seed')
  return React
})
assert.deepEqual(module.inject, ['slots', 'locale'])
module.apply(ctx)

assert.equal(registrations.length, 1)
assert.equal(registrations[0].options.name, 'plugins.row.config')
assert.equal(registrations[0].options.key, 'dsh-time-context-off#time-context-off', 'the key is <package>#<row id>')

const Card = registrations[0].component
assert.equal(Card({ view: 'summary' }), 'summary')

const form = {
  state: { value: { turnStep: false, dateTime: true, zone: true }, writable: true, revision: 1 },
  async mutate() { return true },
}
const tree = Card({ view: 'page', form })
const text = JSON.stringify(tree)
assert.ok(text.includes('2026-11-21T13:32:57+08:00[Asia/Shanghai]'), 'the preview shows the selected shape')
assert.equal(tree.type, 'div')

// Turning date+time off drops the zone from the preview as well.
const dateOff = {
  state: { value: { turnStep: true, dateTime: false, zone: true }, writable: true, revision: 2 },
  async mutate() { return true },
}
const offTree = JSON.stringify(Card({ view: 'page', form: dateOff }))
assert.ok(offTree.includes('Turn 14, step 55,'))
assert.ok(!offTree.includes('2026-11-21T13:32:57'), 'zone-only keeps no timestamp in the preview')

// Nothing selected reports that the reading is not injected at all.
const allOff = {
  state: { value: { turnStep: false, dateTime: false, zone: true }, writable: true, revision: 3 },
  async mutate() { return true },
}
const allOffTree = JSON.stringify(Card({ view: 'page', form: allOff }))
assert.ok(allOffTree.includes('none'), 'all-off preview reports that nothing is injected')

console.log('test-client: ok')
