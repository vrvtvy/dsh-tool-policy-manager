import test from 'node:test'
import assert from 'node:assert/strict'
import {
  TOOL_LOADER_NAME,
  summarizeToolDescription,
  normalizePresetPolicy,
  computePolicyState,
  foldExposureFromEvents,
} from '../policy.js'

test('policy.js exports expected loader tool name', () => {
  assert.equal(TOOL_LOADER_NAME, 'load_tools')
})

test('normalizePresetPolicy produces mutually exclusive flat lists and never touches run_code', () => {
  const p = normalizePresetPolicy({
    ondemand: ['web_search', 'dup', 'dup', 'run_code', ' shared '],
    disabled: ['bash', 'shared', 'run_code'],
  })
  assert.deepEqual(p.ondemand, ['dup', 'web_search'])
  assert.deepEqual(p.disabled, ['bash', 'shared'])
  assert.ok(!('groups' in p) && !('keepAfterCompaction' in p))
})

test('normalizePresetPolicy migrates legacy groups and expands patterns from pool', () => {
  const p = normalizePresetPolicy({
    disabled: ['explicit_off'],
    keepAfterCompaction: 2,
    groups: [
      { name: 'web group', loading: 'ondemand', tools: ['w_extra'], patterns: ['web_*'], disabled: ['web_blocked'] },
      { name: 'off group', loading: 'off', tools: ['g_off'] },
      { name: 'always group', loading: 'always', tools: ['w_force_always'] },
    ],
  }, ['web_search', 'web_fetch', 'web_blocked', 'w_force_always'])

  assert.ok(p.ondemand.includes('w_extra'))
  assert.ok(p.ondemand.includes('web_search') && p.ondemand.includes('web_fetch'))
  assert.ok(!p.ondemand.includes('web_blocked') && p.disabled.includes('web_blocked'))
  assert.ok(!p.ondemand.includes('g_off') && p.disabled.includes('g_off'))
  assert.ok(!p.ondemand.includes('w_force_always'))
  assert.ok(p.disabled.includes('explicit_off'))
  assert.ok(!p.ondemand.includes('explicit_off'))
})

test('computePolicyState respects global > presetDisabled > folded ondemand > always priority', () => {
  const policy = normalizePresetPolicy({ ondemand: ['t1', 't2', 'g1'], disabled: ['d1', 'o1'] })
  const cs = computePolicyState({
    globalDeny: ['g1', 'both'],
    policy,
    presetToolNames: ['t1', 't2', 'd1', 'a1'],
    unlockedTools: new Set(['t2', 'g1']),
  })

  assert.deepEqual(cs.hiddenList, ['both', 'd1', 'g1', 'o1', 't1'].sort())
  assert.equal(cs.reasonMap.get('g1').kind, 'global') // global wins over ondemand even though unlocked
  assert.equal(cs.reasonMap.get('o1').kind, 'presetDisabled')
  assert.equal(cs.reasonMap.get('t1').kind, 'ondemandFolded')
  assert.ok(!cs.hidden.has('t2')) // unlocked ondemand becomes visible
  assert.ok(!cs.hidden.has('a1')) // default always stays visible
  assert.deepEqual(cs.ondemandList, ['t1', 't2']) // g1 excluded because globally denied
})

test('computePolicyState excludes run_code from hidden and global deny', () => {
  const cs = computePolicyState({ globalDeny: ['run_code'], policy: { ondemand: ['run_code'], disabled: ['run_code'] } })
  assert.equal(cs.hidden.has('run_code'), false)
  assert.deepEqual(cs.hiddenList, [])
})

test('foldExposureFromEvents unlocks only successful load_tools results and survives compaction', () => {
  const events = [
    { seq: 1, type: 'tool/call', data: { name: 'load_tools', callId: 'c1', arguments: JSON.stringify({ names: ['t1', 'run_code'] }) } },
    { seq: 2, type: 'tool/result', sourceEventSeqs: [1], data: { message: { content: [{ type: 'text', text: 'ok' }] } } },
    { seq: 3, type: 'tool/call', data: { name: 'load_tools', callId: 'c2', arguments: { names: ['t_err'] } } },
    { seq: 4, type: 'tool/result', sourceEventSeqs: [3], data: { message: { isError: true, content: [{ type: 'text', text: 'failed' }] } } },
    { seq: 5, type: 'tool/call', data: { name: 'load_tools', callId: 'c3', arguments: { names: ['t_prefix_err'] } } },
    { seq: 6, type: 'tool/result', data: { message: { callId: 'c3', content: [{ type: 'text', text: 'Error: denied' }] } } },
    { seq: 7, type: 'tool/call', data: { name: 'load_tools', callId: 'c4', arguments: { names: ['never_committed'] } } },
    { seq: 8, type: 'compaction/end', data: {} },
  ]
  const folded = foldExposureFromEvents(events)
  assert.deepEqual([...folded.unlocked], ['t1'])
})

test('summarizeToolDescription keeps complete sentence intact', () => {
  const raw = 'Fetch the content of a specific HTTP(S) URL and return it decoded to text.'
  assert.equal(summarizeToolDescription(raw), raw)
})

test('summarizeToolDescription truncates long sentence at word boundary, never mid-word', () => {
  const raw = 'Execute a shell command and return its standard output and standard error along with detailed exit code diagnostics for inspection by the caller.'
  const s = summarizeToolDescription(raw)
  const body = s.slice(0, -1).trim()
  assert.ok(s.endsWith('…'))
  assert.ok(s.length <= 110)
  assert.ok(raw.includes(body + ' '))
})

test('summarizeToolDescription does not split on e.g. or URLs', () => {
  const raw = 'Fetch a URL (e.g. https://example.com/a.b) and return text. Supports gzip compression when the server sends it.'
  assert.equal(summarizeToolDescription(raw), 'Fetch a URL (e.g. https://example.com/a.b) and return text.')
})

test('summarizeToolDescription enriches short first sentence with second sentence', () => {
  const raw = 'Run a command. Supports working directory override, environment variables and timeout control.'
  assert.equal(summarizeToolDescription(raw), raw)
})

test('summarizeToolDescription handles tiny vs medium-short first sentences and CJK comma cut', () => {
  const tinyRaw = 'List files. Returns an array of directory entries with metadata for every file and subdirectory inside the target path recursively.'
  const s1 = summarizeToolDescription(tinyRaw)
  assert.ok(s1.endsWith('…') && tinyRaw.includes(s1.slice(0, -1).trim() + ' ') && s1.startsWith('List files.'))

  const midRaw = 'Search files now. Searches file contents recursively using ripgrep with full regular expression syntax and glob filtering support for very large codebases.'
  assert.equal(summarizeToolDescription(midRaw), 'Search files now.')

  const cn = '支持从本地文件系统读取文本文件并返回带行号的完整内容用于后续分析处理，能够自动识别编码格式和换行符风格并处理超大文件的流式分块读取避免内存溢出风险'
  const cnOut = summarizeToolDescription(cn, 60)
  assert.ok(cnOut.endsWith('…') && cnOut.length <= 60 && cn.includes(cnOut.slice(0, -1)))
})

test('summarizeToolDescription handles empty and multiline text', () => {
  assert.equal(summarizeToolDescription(''), '')
  assert.equal(summarizeToolDescription('  \n\n '), '')
  assert.ok(summarizeToolDescription('Use persistent terminals only for interactive work.\nPrefer shell for one-shot commands.').startsWith('Use persistent terminals'))
})
