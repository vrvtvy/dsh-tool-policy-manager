import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join, dirname } from 'node:path'
import {
  CUA_PACKAGE_NAME,
  CUA_TOOL_PACKAGE_NAME,
  buildCuaToolDefinitions,
  computePolicyState,
  estimateToolTokens,
  estimatePtcBindingTokens,
  extractCuaDefinitionSnapshots,
  extractCuaRuntimeProfile,
  extractToolCuaRow,
  filterPolicyByRootAllow,
  foldExposureFromEvents,
  isRestrictableTool,
  normalizePresetPolicy,
  pickOwnLayerCuaDefs,
  resolveCuaDefinitions,
  resolveCuaPresetToolName,
  resolvePresetCuaToolName,
} from '../policy.js'

test('run_code and Agent-own-layer CUA tools are marked non-restrictable', () => {
  for (const n of ['run_code', 'cua', 'cua_run_code']) assert.equal(isRestrictableTool(n), false, n)
  assert.equal(isRestrictableTool('run_code', true), false, 'run_code stays reserved even in 0.4.1 mode')
  assert.equal(isRestrictableTool('cua', true), true, 'preset-layer cua is restrictable in 0.4.1 mode')
  assert.equal(isRestrictableTool('cua_run_code', true), true, 'preset-layer cua_run_code is restrictable in 0.4.1 mode')
  for (const n of ['pwsh', 'read', 'web_search', 'schedule_create', 'mcp__srv__x']) assert.equal(isRestrictableTool(n), true, n)
})

test('extractToolCuaRow reads per-preset tool-cua exposedTool and skips disabled/nested properly', () => {
  assert.deepEqual(extractToolCuaRow(null), { configured: false, exposedTool: null })
  assert.deepEqual(extractToolCuaRow([
    { name: '@deepseek-ai/dsh-tool-cua', disabled: true, config: { exposedTool: 'cua' } },
    { name: '@deepseek-ai/dsh-tool-fs' },
  ]), { configured: false, exposedTool: null })
  assert.deepEqual(extractToolCuaRow([
    { name: CUA_TOOL_PACKAGE_NAME, config: { exposedTool: 'cua' } },
  ]), { configured: true, exposedTool: 'cua' })
  assert.deepEqual(extractToolCuaRow([
    { name: CUA_TOOL_PACKAGE_NAME },
  ]), { configured: true, exposedTool: 'cua_run_code' })
  assert.deepEqual(extractToolCuaRow([
    { name: 'cordis:group', config: { plugins: [{ name: CUA_TOOL_PACKAGE_NAME, config: { exposedTool: 'cua' } }] } },
  ]), { configured: true, exposedTool: 'cua' })
})

test('policy normalization, filterPolicyByRootAllow and computePolicyState support 0.4.1 CUA folding', () => {
  const raw = { disabled: ['cua', 'run_code'], ondemand: ['cua_run_code', 'cua'] }
  assert.deepEqual(normalizePresetPolicy(raw, [], true), { ondemand: ['cua_run_code'], disabled: ['cua'] })
  assert.deepEqual(normalizePresetPolicy(raw, []), { ondemand: [], disabled: [] })

  const legacyGroup = { groups: [{ loading: 'off', patterns: ['cua*'] }] }
  assert.deepEqual(normalizePresetPolicy(legacyGroup, ['cua', 'cua_run_code'], true), { ondemand: [], disabled: ['cua', 'cua_run_code'] })

  const rootAllowed = filterPolicyByRootAllow({ ondemand: ['cua'], disabled: ['cua_run_code'] }, ['load_tools', 'cua'], 'load_tools', true)
  assert.deepEqual(rootAllowed, { ondemand: ['cua'], disabled: [] })

  const cs = computePolicyState({
    globalDeny: ['cua_run_code'],
    policy: { ondemand: ['cua'], disabled: [] },
    unlockedTools: new Set(),
    cuaRestrictable: true,
  })
  assert.ok(cs.hiddenList.includes('cua') && cs.hiddenList.includes('cua_run_code'))
  assert.equal(cs.reasonMap.get('cua')?.kind, 'ondemandFolded')

  const unlockedCs = computePolicyState({
    globalDeny: [],
    policy: { ondemand: ['cua'], disabled: [] },
    unlockedTools: new Set(['cua']),
    cuaRestrictable: true,
  })
  assert.ok(!unlockedCs.hiddenList.includes('cua'))
})

test('foldExposureFromEvents unlocks cua on 0.4.1 and ignores it on legacy hosts', () => {
  const events = [
    { seq: 1, type: 'tool/call', data: { callId: 'c1', name: 'load_tools', arguments: '{"names":["cua","cua_run_code"]}' } },
    { seq: 2, type: 'tool/result', data: { callId: 'c1', content: [{ type: 'text', text: 'ok' }] } },
  ]
  assert.deepEqual([...foldExposureFromEvents(events, true).unlocked].sort(), ['cua', 'cua_run_code'])
  assert.equal(foldExposureFromEvents(events).unlocked.size, 0)
})

test('pickOwnLayerCuaDefs reads own-layer registrations and PtcToolRegistry inclusions without ancestor leakage', () => {
  const rawCua = { name: 'cua', description: 'raw', parameters: { type: 'object' } }
  const progEntry = { name: 'cua_run_code', description: 'prog', parameters: { type: 'object' } }
  const fakeProgramRegistry = { get: (n) => (n === 'cua_run_code' ? progEntry : undefined), getAll: () => [progEntry] }

  // Preset with exposedTool: cua_run_code (registered on preset layer via inclusion)
  const incLayer = {
    tools: new Map(),
    includes: new Map([['prog', fakeProgramRegistry]]),
    candidate: (name) => (name === 'cua_run_code' ? progEntry : undefined),
  }
  assert.deepEqual(pickOwnLayerCuaDefs(incLayer, 'preset-1'), [progEntry])

  // Preset with exposedTool: cua (registered directly on preset layer tools)
  const regLayer = { tools: new Map([['cua', rawCua]]), includes: new Map() }
  assert.deepEqual(pickOwnLayerCuaDefs(regLayer, 'preset-2'), [rawCua])

  // Preset without tool-cua -> no CUA even if a hypothetical outer caller had cua
  const emptyLayer = { tools: new Map(), includes: new Map(), candidate: () => undefined }
  assert.deepEqual(pickOwnLayerCuaDefs(emptyLayer, 'preset-3'), [])
})

test('normalizePresetPolicy strips non-restrictable names from flat lists and legacy groups/patterns', () => {
  const raw = {
    ondemand: ['cua', 'cua_run_code', 'run_code', 'schedule_create'],
    disabled: ['cua', 'run_code', 'dsh_feedback'],
    groups: [
      { loading: 'ondemand', patterns: ['cua*', 'web_*'], tools: ['cua', 'run_code'] },
      { loading: 'off', patterns: ['cua*'], tools: [] },
    ],
  }
  const norm = normalizePresetPolicy(raw, ['cua', 'cua_run_code', 'run_code', 'web_search', 'web_fetch'])
  assert.deepEqual(norm.ondemand, ['schedule_create', 'web_fetch', 'web_search'])
  assert.deepEqual(norm.disabled, ['dsh_feedback'])
})

test('computePolicyState never puts non-restrictable names into hiddenList, reasonMap or ondemandList', () => {
  const cs = computePolicyState({
    globalDeny: ['cua', 'run_code', 'dsh_feedback'],
    policy: { ondemand: ['cua_run_code', 'schedule_create'], disabled: ['cua'] },
  })
  assert.deepEqual(cs.hiddenList, ['dsh_feedback', 'schedule_create'])
  assert.deepEqual(cs.ondemandList, ['schedule_create'])
  assert.equal(cs.reasonMap.has('cua'), false)
  assert.equal(cs.reasonMap.has('cua_run_code'), false)
  assert.equal(cs.reasonMap.has('run_code'), false)
})

test('resolveCuaPresetToolName maps raw cua to the configured CUA preset and program cua_run_code elsewhere', () => {
  assert.equal(resolveCuaPresetToolName('ptc', 'ptc'), 'cua')
  assert.equal(resolveCuaPresetToolName('standard', 'ptc'), 'cua_run_code')
  assert.equal(resolveCuaPresetToolName('cordis', 'ptc'), 'cua_run_code')
  assert.equal(resolveCuaPresetToolName('custom-cua', 'custom-cua'), 'cua')
  assert.equal(resolveCuaPresetToolName('anything', false), 'cua')
})

test('resolvePresetCuaToolName respects native root allow whitelist (chat preset)', () => {
  const chatOpts = { agentPresetTarget: 'ptc', rootAllow: ['web_search', 'web_fetch'], enabled: true }
  assert.equal(resolvePresetCuaToolName('chat', chatOpts), null)
  assert.equal(resolvePresetCuaToolName('standard', { agentPresetTarget: 'ptc', rootAllow: ['web_search', 'cua_run_code'], enabled: true }), 'cua_run_code')
  assert.equal(resolvePresetCuaToolName('chat', { agentPresetTarget: 'ptc', rootAllow: [], enabled: true }), null)
  assert.equal(resolvePresetCuaToolName('ptc', { agentPresetTarget: 'ptc', rootAllow: null, enabled: true }), 'cua')
  assert.equal(resolvePresetCuaToolName('standard', { agentPresetTarget: 'ptc', rootAllow: null, enabled: false }), null)
})

test('buildCuaToolDefinitions provides attributed names with descriptions and token estimates', () => {
  const defs = buildCuaToolDefinitions()
  assert.deepEqual(defs.map((d) => d.name), ['cua', 'cua_run_code'])
  for (const def of defs) {
    assert.ok(def.description.length > 40)
    assert.ok(estimateToolTokens(def) > 20)
  }
  assert.equal(CUA_PACKAGE_NAME, '@deepseek-ai/dsh-cua')
})

test('extractCuaRuntimeProfile and buildCuaToolDefinitions mirror real PtcToolRegistry schema', () => {
  const profile = extractCuaRuntimeProfile({
    executionInstructions: 'The program contains TypeScript REPL statements; top-level await is supported.',
    programFormat: 'statements',
    timeout: { defaultMs: 120000, maxMs: 600000 },
    sandboxMode: 'danger-full-access',
  })
  const defs = buildCuaToolDefinitions(profile)
  const runCode = defs.find((d) => d.name === 'cua_run_code')
  assert.deepEqual(runCode.parameters.required, ['code', 'description'])
  assert.deepEqual(Object.keys(runCode.parameters.properties), ['code', 'description', 'timeoutMs', 'sandbox_permissions', 'justification'])
  assert.ok(runCode.description.includes('The program contains TypeScript REPL statements'))
  assert.ok(runCode.description.includes("Running programs keep their initial directory."))
  assert.ok(runCode.description.includes('A sandbox escalation approves this complete program'))
  assert.ok(runCode.parameters.properties.timeoutMs.description.includes('Default 120000; capped at 600000'))
  assert.ok(estimateToolTokens(runCode) > 400, 'static fallback must no longer be the 158-tok truncated stub')

  // No sandbox / no timeout capability -> omit those fields and guidance
  const bare = buildCuaToolDefinitions({ ...profile, sandboxMode: null })[1]
  assert.deepEqual(Object.keys(bare.parameters.properties), ['code', 'description', 'timeoutMs'])
  assert.equal(bare.description.includes('A sandbox escalation approves'), false)

  const fnBody = buildCuaToolDefinitions({ ...profile, programFormat: 'function-body' })[1]
  assert.equal(fnBody.parameters.properties.code.description, 'The program: the body of an async TypeScript function.')
})

test('extractCuaDefinitionSnapshots detaches live getters into plain JSON', () => {
  let descReads = 0
  const live = {
    name: 'cua',
    get description() { descReads += 1; return 'live cua desc' },
    get parameters() { return { type: 'object', properties: { method: { type: 'string' } } } },
  }
  const snaps = extractCuaDefinitionSnapshots([live, { name: 'web_search', description: 'x', parameters: {} }])
  assert.equal(snaps.length, 1)
  const before = JSON.stringify(snaps[0])
  assert.equal(descReads, 1)
  assert.equal(JSON.stringify(snaps[0]), before)
  assert.deepEqual(Object.keys(snaps[0]).sort(), ['description', 'name', 'parameters'])
})

test('resolveCuaDefinitions prioritizes live over cached over static per tool without cross-tool loss', () => {
  const cachedCua = { name: 'cua', description: 'cached raw cua schema desc '.repeat(30), parameters: { type: 'object', oneOf: [{ properties: { method: { enum: ['getApp'] } } }] } }
  const liveRunCode = { name: 'cua_run_code', description: 'live program desc', parameters: { type: 'object', properties: { code: { type: 'string' } } } }

  const merged = resolveCuaDefinitions([liveRunCode], [cachedCua], extractCuaRuntimeProfile(null))
  assert.equal(merged.get('cua_run_code').description, 'live program desc')
  // cached raw `cua` must survive even when live harvest only saw `cua_run_code`
  assert.equal(merged.get('cua').description, cachedCua.description)
  assert.ok(estimateToolTokens(merged.get('cua')) > 100)

  // Without live or cached for a tool, static fallback applies
  const onlyStaticCua = resolveCuaDefinitions([], [], extractCuaRuntimeProfile(null))
  assert.equal(onlyStaticCua.get('cua_run_code').name, 'cua_run_code')
})

test('bundled cua-raw-schemas.json provides real oneOf parameters and replaces the 178-tok stub', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..')
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  assert.ok(pkg.files.includes('cua-raw-schemas.json'), 'cua-raw-schemas.json must ship in npm tarball')

  const raw = JSON.parse(readFileSync(join(root, 'cua-raw-schemas.json'), 'utf8'))
  for (const variant of [raw.portable, raw.systemInput]) {
    assert.equal(variant.name, 'cua')
    assert.ok(Array.isArray(variant.parameters.oneOf) && variant.parameters.oneOf.length > 10)
    assert.ok(estimateToolTokens(variant) > 4000, 'bundled raw cua schema must reflect multi-kilobyte real schema')
  }
  assert.ok(estimateToolTokens(raw.systemInput) > 4800, `win32 systemInput schema expected >4800 tok, got ${estimateToolTokens(raw.systemInput)}`)

  const merged = resolveCuaDefinitions([], [], extractCuaRuntimeProfile(null), raw.systemInput)
  assert.equal(estimateToolTokens(merged.get('cua')), estimateToolTokens(raw.systemInput))

  // Live / cached definitions still win over bundled static schema
  const liveCua = { name: 'cua', description: 'live override desc', parameters: { type: 'object', properties: { method: { type: 'string' } } } }
  assert.equal(resolveCuaDefinitions([liveCua], [], null, raw.systemInput).get('cua').description, 'live override desc')
})

test('estimatePtcBindingTokens measures marginal renderToolsSdk block length and omits sandbox params', () => {
  const base = 'HEADER\n'
  const fakeRender = (defs) => base + defs.map((d) => `\n\nAvailable run_code tool ${d.name}: (args: ${d.parameters.properties?.sandbox_permissions ? 'with-sandbox' : 'stripped'})`).join('')
  const def = {
    name: 'cua_run_code',
    description: 'x'.repeat(400),
    parameters: {
      type: 'object',
      properties: {
        code: { type: 'string', description: 'y'.repeat(200) },
        sandbox_permissions: { type: 'string' },
        justification: { type: 'string' },
      },
      required: ['code', 'justification'],
    },
  }
  const kept = estimatePtcBindingTokens(def, fakeRender, { omitSandbox: false })
  const stripped = estimatePtcBindingTokens(def, fakeRender, { omitSandbox: true })
  assert.ok(stripped < kept, `omitSandbox must reduce block size (${stripped} vs ${kept})`)
  assert.equal(estimatePtcBindingTokens(def, null), estimateToolTokens(def))
})
