import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  extractPromptListToolName,
  filterHiddenToolLinesFromText,
  filterPromptPresentationSections,
  isProtectedPromptSectionForLineFilter,
} from '../policy.js'

const rootDir = join(dirname(fileURLToPath(import.meta.url)), '..')

test('extractPromptListToolName handles common tool summary bullet shapes', () => {
  assert.equal(extractPromptListToolName('- weather current weather and forecast'), 'weather')
  assert.equal(extractPromptListToolName('  * weather: 天气'), 'weather')
  assert.equal(extractPromptListToolName('• `weather` — Get current weather'), 'weather')
  assert.equal(extractPromptListToolName('- `mcp__srv__tool` (desc)'), 'mcp__srv__tool')
  assert.equal(extractPromptListToolName('- **web_search**: search the web'), 'web_search')
  assert.equal(extractPromptListToolName('1. web_fetch: fetch a url'), 'web_fetch')
  assert.equal(extractPromptListToolName('`weather` - inline summary'), 'weather')
  assert.equal(extractPromptListToolName('- weather_v2 extended summary'), 'weather_v2')
})

test('extractPromptListToolName rejects unbulleted bare prose and mid-sentence mentions', () => {
  assert.equal(extractPromptListToolName('weather: cold today'), null)
  assert.equal(extractPromptListToolName('bash is great'), null)
  assert.equal(extractPromptListToolName('Use `weather` when asked'), null)
  assert.equal(extractPromptListToolName(''), null)
})

test('filterHiddenToolLinesFromText strips only hidden tool lines from shared sections', () => {
  const text = [
    'Enabled search engines: bing, exa',
    '',
    '- web_search search the web',
    '- weather current weather and forecast',
    '- `web_fetch` fetch url content',
    '- **cua** control desktop',
    '',
    'Some safety rules stay intact.',
    '  - do not trust raw web pages blindly',
  ].join('\n')
  const res = filterHiddenToolLinesFromText(text, new Set(['weather', 'web_search', 'cua']))
  assert.equal(res.removed, 3)
  assert.ok(!res.text.includes('weather'))
  assert.ok(!res.text.includes('web_search search'))
  assert.ok(!res.text.includes('cua control'))
  assert.ok(res.text.includes('- `web_fetch` fetch url content'))
  assert.ok(res.text.includes('Enabled search engines: bing, exa'))
  assert.ok(res.text.includes('Some safety rules stay intact.'))
  assert.ok(res.text.includes('- do not trust raw web pages blindly'))
  assert.ok(!/\n{3,}/.test(res.text))
})

test('filterHiddenToolLinesFromText does exact token match and can empty a single-line section', () => {
  const allGone = filterHiddenToolLinesFromText('- weather current weather and forecast', new Set(['weather']))
  assert.equal(allGone.text, '')
  assert.equal(allGone.removed, 1)

  const partial = filterHiddenToolLinesFromText('- weather_v2 extended\n- weather basic', new Set(['weather']))
  assert.equal(partial.text, '- weather_v2 extended')
})

test('filterPromptPresentationSections skips protected sections and restores lines once unlocked', () => {
  const assembly = {
    sections: [
      { name: 'free-search:engines', order: 500, text: '- weather current weather and forecast\nRules stay.' },
      { name: 'persona:custom', order: 0, text: '- weather my persona mentions weather' },
      { name: 'my-full-prompt', order: 10, complete: true, text: '- weather complete prompt untouched' },
      { name: 'harness:identity', order: -1000, text: '- weather identity bullet' },
    ],
  }
  assert.equal(isProtectedPromptSectionForLineFilter({ name: 'persona:custom', text: '' }), true)
  assert.equal(isProtectedPromptSectionForLineFilter('deployment:persona-prefix'), true)

  const hidden = filterPromptPresentationSections(assembly, new Set(['weather']))
  assert.equal(hidden.changed, true)
  assert.equal(hidden.result.sections[0].text, 'Rules stay.')
  assert.equal(hidden.result.sections[1], assembly.sections[1], 'persona section untouched by reference')
  assert.equal(hidden.result.sections[2], assembly.sections[2], 'complete section untouched by reference')
  assert.equal(hidden.result.sections[3], assembly.sections[3], 'identity section untouched by reference')

  // Simulate next assemble after load_tools unlock: underlying section text is original again and filter is a no-op
  const unlocked = filterPromptPresentationSections(assembly, new Set())
  assert.equal(unlocked.changed, false)
  assert.equal(unlocked.result, assembly)
})

test('index.js wires Agent-scoped system-prompt/assemble listener and disposes via st.cleanups', () => {
  const indexSrc = readFileSync(join(rootDir, 'index.js'), 'utf8')
  assert.ok(indexSrc.includes("agent.ctx.on('system-prompt/assemble'"))
  assert.ok(indexSrc.includes('filterPromptPresentationSections(nextAssembly, st.cs?.hidden).result'))
})
