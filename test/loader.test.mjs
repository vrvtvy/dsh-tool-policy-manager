import test from 'node:test'
import assert from 'node:assert/strict'
import { reconcileLoadTools } from '../policy.js'

function makeHarness() {
  const layerTools = new Map()
  const warnings = []
  let registerCalls = 0
  let foreignCount = 0

  const slot = { disposer: null, def: null, odKey: '', warned: false }
  const run = (enabled, odKey = 'a,b') => reconcileLoadTools(slot, {
    enabled,
    odKey,
    isLive: (def) => layerTools.get('load_tools') === def,
    register: (def) => {
      registerCalls++
      if (foreignCount > 0 || layerTools.has(def.name)) {
        throw new Error(`tool "${def.name}" is already registered in this scope`)
      }
      layerTools.set(def.name, def)
      return () => { if (layerTools.get(def.name) === def) layerTools.delete(def.name) }
    },
    buildDef: () => ({ name: 'load_tools', odKey, marker: Symbol() }),
    onError: (err) => warnings.push(String(err.message || err)),
  })

  return {
    slot, run, layerTools, warnings,
    get registerCalls() { return registerCalls },
    setForeign: (n) => {
      if (n > 0) {
        if (foreignCount === 0) layerTools.set('load_tools', { name: 'load_tools', foreign: true })
        foreignCount = n
      } else {
        foreignCount = 0
        if (layerTools.get('load_tools')?.foreign) layerTools.delete('load_tools')
      }
    },
  }
}

test('healthy load_tools is registered once and kept stable across repeated syncs', () => {
  const h = makeHarness()
  assert.equal(h.run(true), 'present')
  const firstDef = h.slot.def
  assert.equal(h.run(true), 'present')
  assert.equal(h.run(true), 'present')
  assert.equal(h.registerCalls, 1)
  assert.equal(h.slot.def, firstDef)
  assert.equal(h.layerTools.get('load_tools'), firstDef)
})

test('transient foreign name holder failure self-heals after foreign tool vanishes without warning spam', () => {
  const h = makeHarness()
  h.setForeign(2)
  assert.equal(h.run(true), 'failed')
  assert.equal(h.slot.disposer, null)
  assert.equal(h.warnings.length, 1)

  assert.equal(h.run(true), 'failed')
  assert.equal(h.warnings.length, 1, 'same failure streak warns only once')
  assert.equal(h.registerCalls, 2)

  h.setForeign(0)
  assert.equal(h.run(true), 'present')
  assert.ok(h.layerTools.get('load_tools') && !h.layerTools.get('load_tools').foreign)
  assert.equal(h.warnings.length, 1)
  assert.equal(h.slot.warned, false)
})

test('external removal of our load_tools registration is detected via isLive and re-registered', () => {
  const h = makeHarness()
  h.run(true)
  const firstDef = h.slot.def
  h.layerTools.clear()
  assert.equal(h.run(true), 'present')
  assert.notEqual(h.slot.def, firstDef)
  assert.equal(h.layerTools.get('load_tools'), h.slot.def)
  assert.equal(h.registerCalls, 2)
})

test('changed on-demand catalog rebuilds load_tools and disposes the old handle', () => {
  const h = makeHarness()
  h.run(true, 'a,b')
  const firstDef = h.slot.def
  h.run(true, 'a,b,c')
  assert.notEqual(h.slot.def, firstDef)
  assert.equal(h.layerTools.get('load_tools'), h.slot.def)
  assert.equal(h.layerTools.size, 1, 'old registration must not remain as a duplicate')
  assert.equal(h.slot.odKey, 'a,b,c')
})

test('disables and removes load_tools when no on-demand tools remain, then restores when needed again', () => {
  const h = makeHarness()
  h.run(true)
  assert.equal(h.run(false), 'removed')
  assert.equal(h.slot.disposer, null)
  assert.equal(h.layerTools.size, 0)
  assert.equal(h.run(false), 'removed')
  assert.equal(h.run(true), 'present')
  assert.ok(h.layerTools.has('load_tools'))
})
