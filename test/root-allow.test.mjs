import test from 'node:test'
import assert from 'node:assert/strict'
import { filterPolicyByRootAllow, isOnDemandSupportedByRoot } from '../policy.js'

test('isOnDemandSupportedByRoot requires load_tools in native root allow list', () => {
  assert.equal(isOnDemandSupportedByRoot(null), true)
  assert.equal(isOnDemandSupportedByRoot(['web_search', 'load_tools']), true)
  assert.equal(isOnDemandSupportedByRoot(['web_search', 'web_fetch']), false)
  assert.equal(isOnDemandSupportedByRoot([]), false)
})

test('filterPolicyByRootAllow keeps only whitelisted entries when load_tools is allowed', () => {
  const rootAllow = ['web_search', 'web_fetch', 'load_tools']
  const out = filterPolicyByRootAllow({ ondemand: ['web_search', 'pwsh', 'run_code'], disabled: ['web_fetch', 'bash'] }, rootAllow)
  assert.deepEqual(out.ondemand, ['web_search'])
  assert.deepEqual(out.disabled, ['web_fetch'])
})

test('filterPolicyByRootAllow auto-protects on-demand when rootAllow excludes load_tools', () => {
  const rootAllow = ['web_search', 'web_fetch']
  const out = filterPolicyByRootAllow({ ondemand: ['web_search', 'web_fetch'], disabled: ['web_search', 'pwsh'] }, rootAllow)
  assert.deepEqual(out.ondemand, [])
  assert.deepEqual(out.disabled, ['web_search'])
})

test('filterPolicyByRootAllow leaves policy unchanged (minus non-restrictable) when no rootAllow', () => {
  const policy = { ondemand: ['schedule_create', 'cua'], disabled: ['pwsh'] }
  assert.deepEqual(filterPolicyByRootAllow(policy, null), { ondemand: ['schedule_create'], disabled: ['pwsh'] })
})
