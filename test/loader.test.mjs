import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join, dirname } from 'node:path'
import { buildPlainToolDefinition, normalizeUiPrefs, reconcileLoadTools } from '../policy.js'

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

test('buildPlainToolDefinition produces a valid JSON Schema tool definition without defineTool', async () => {
  const execute = async (args) => `loaded:${(args?.names || []).join(',')}`
  const def = buildPlainToolDefinition({
    name: 'load_tools',
    host: 'independent',
    description: 'Load on-demand tools',
    parameters: { names: { type: 'array', items: { type: 'string' }, description: 'Tool names' } },
    output: { schema: { type: 'string' }, render: (_args, value) => [{ type: 'text', text: String(value) }] },
    execute,
  })
  assert.equal(def.name, 'load_tools')
  assert.equal(def.parameters.type, 'object')
  assert.deepEqual(def.parameters.required, ['names'])
  assert.deepEqual(def.parameters.properties.names.items, { type: 'string' })
  assert.equal(typeof def.output.render, 'function')
  assert.deepEqual(def.output.render({}, 'ok'), [{ type: 'text', text: 'ok' }])
  assert.equal(await def.execute({ names: ['a', 'b'] }), 'loaded:a,b')
})

test('host ESM packages are never loaded via synchronous require() (startup ERR_REQUIRE_ESM_RACE_CONDITION guard)', () => {
  const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'index.js'), 'utf8')
  for (const esmPkg of ['@deepseek-ai/dsh-tools', '@deepseek-ai/dsh-tools/pipeline', '@deepseek-ai/dsh-tool-registry-ptc', '@deepseek-ai/dsh-scope']) {
    assert.ok(!src.includes(`loadHostModule('${esmPkg}')`), `must not load ESM package ${esmPkg} via synchronous require()`)
  }
  assert.ok(src.includes('loadHostEsmModule'), 'ESM loader helper must be used')
})

test('normalizeUiPrefs defaults to expanded and only persists strict boolean guideCollapsed', () => {
  assert.deepEqual(normalizeUiPrefs(undefined), { guideCollapsed: false })
  assert.deepEqual(normalizeUiPrefs(null), { guideCollapsed: false })
  assert.deepEqual(normalizeUiPrefs('broken'), { guideCollapsed: false })
  assert.deepEqual(normalizeUiPrefs([]), { guideCollapsed: false })
  assert.deepEqual(normalizeUiPrefs({ guideCollapsed: 'yes' }), { guideCollapsed: false })
  assert.deepEqual(normalizeUiPrefs({ guideCollapsed: true }), { guideCollapsed: true })
  assert.deepEqual(normalizeUiPrefs({ guideCollapsed: false }), { guideCollapsed: false })
})

test('guide collapse persistence is wired end-to-end in host bridge and client', () => {
  const rootDir = join(dirname(fileURLToPath(import.meta.url)), '..')
  const indexSrc = readFileSync(join(rootDir, 'index.js'), 'utf8')
  const clientSrc = readFileSync(join(rootDir, 'client.js'), 'utf8')
  assert.ok(indexSrc.includes('`${BRIDGE_PREFIX}/ui-prefs`'), 'host must register /ui-prefs bridge route')
  assert.ok(indexSrc.includes('writeUiPrefs(next)'), 'host must persist guideCollapsed')
  assert.ok(clientSrc.includes("apiEndpoint('ui-prefs')"), 'client must call ui-prefs endpoint')
  assert.ok(clientSrc.includes('setGuideOpen(!showGuide)'), 'guide toggle button must persist state')
})
