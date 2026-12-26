import test from 'node:test'
import assert from 'node:assert/strict'
import {
  CUA_PACKAGE_NAME,
  buildCuaToolDefinitions,
  computePolicyState,
  estimateToolTokens,
  isRestrictableTool,
  normalizePresetPolicy,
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
