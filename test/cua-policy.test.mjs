import test from 'node:test'
import assert from 'node:assert/strict'
import {
  CUA_PACKAGE_NAME,
  buildCuaToolDefinitions,
  computePolicyState,
  estimateToolTokens,
  extractCuaDefinitionSnapshots,
  extractCuaRuntimeProfile,
  isRestrictableTool,
  normalizePresetPolicy,
  resolveCuaDefinitions,
  resolveCuaPresetToolName,
  resolvePresetCuaToolName,
} from '../policy.js'

test('run_code and Agent-own-layer CUA tools are marked non-restrictable', () => {
  for (const n of ['run_code', 'cua', 'cua_run_code']) assert.equal(isRestrictableTool(n), false, n)
  for (const n of ['pwsh', 'read', 'web_search', 'schedule_create', 'mcp__srv__x']) assert.equal(isRestrictableTool(n), true, n)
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
