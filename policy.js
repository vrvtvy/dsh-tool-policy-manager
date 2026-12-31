export const TOOL_LOADER_NAME = 'load_tools'
export const LEGACY_TOOL_LIST_NAME = 'tool_list'

export const CUA_PACKAGE_NAME = '@deepseek-ai/dsh-cua'
export const CUA_TOOL_PACKAGE_NAME = '@deepseek-ai/dsh-tool-cua'
export const CUA_RAW_TOOL_NAME = 'cua'
export const CUA_PROGRAM_TOOL_NAME = 'cua_run_code'

export const CUA_PROMPT_SECTION_NAME = 'computer-use:dsh-cua'

/**
 * Names that agent-scoped tools.restrict() cannot fold:
 * - run_code: reserved PTC program entry (restrict explicitly rejects it).
 * - cua / cua_run_code on DSH <= 0.4.0: legacy dsh-cua registered them into Agent own scope layer,
 *   which restrict() exempts. Since DSH 0.4.1 (dsh-tool-cua / cuaTools.mount) they are mounted on
 *   the PRESET layer as inherited tools, so restrict() folds them normally (cuaRestrictable = true).
 */
export const NON_RESTRICTABLE_TOOL_NAMES = new Set(['run_code', CUA_RAW_TOOL_NAME, CUA_PROGRAM_TOOL_NAME])
export const BASE_NON_RESTRICTABLE_TOOL_NAMES = new Set(['run_code'])
export const CUA_HOST_TOOL_NAMES = new Set([CUA_RAW_TOOL_NAME, CUA_PROGRAM_TOOL_NAME])

export function isRestrictableTool(name, cuaRestrictable = false) {
  if (!name || name === 'run_code') return false
  if (CUA_HOST_TOOL_NAMES.has(name)) return Boolean(cuaRestrictable)
  return true
}

/**
 * Extract per-preset `tool-cua` declaration ({ configured, exposedTool }) from preset plugin YAML
 * rows (DSH >= 0.4.1). Skips disabled rows; respects row-level `exposedTool` (default cua_run_code).
 */
export function extractToolCuaRow(plugins) {
  if (!Array.isArray(plugins)) return { configured: false, exposedTool: null }
  for (const row of plugins) {
    if (!row || typeof row !== 'object' || row.disabled === true || row.disabled === 'true') continue
    const modName = String(row.name ?? '')
    if (modName === CUA_TOOL_PACKAGE_NAME || modName.endsWith('/' + CUA_TOOL_PACKAGE_NAME)) {
      return {
        configured: true,
        exposedTool: row.config?.exposedTool === CUA_RAW_TOOL_NAME ? CUA_RAW_TOOL_NAME : CUA_PROGRAM_TOOL_NAME,
      }
    }
    if (Array.isArray(row.config)) {
      const nested = extractToolCuaRow(row.config)
      if (nested.configured) return nested
    }
    if (row.config && Array.isArray(row.config.plugins)) {
      const nested = extractToolCuaRow(row.config.plugins)
      if (nested.configured) return nested
    }
  }
  return { configured: false, exposedTool: null }
}

/**
 * Pure picker: find CUA definitions offered by a preset's OWN tool layer (registrations plus
 * direct inclusions on that layer). Does not consult parent/ancestor layers, so presets that
 * omit `tool-cua` never inherit a phantom CUA entry from a broader scope.
 */
export function pickOwnLayerCuaDefs(ownLayer, scopeKey = undefined) {
  const out = []
  if (!ownLayer || typeof ownLayer !== 'object') return out
  for (const name of [CUA_RAW_TOOL_NAME, CUA_PROGRAM_TOOL_NAME]) {
    let found = null
    if (typeof ownLayer.candidate === 'function') {
      try {
        const cand = ownLayer.candidate(name, scopeKey)
        if (cand && typeof cand.name === 'string' && !Array.isArray(cand.definitions)) found = cand
        else if (Array.isArray(cand?.definitions) && cand.definitions.length === 1) found = cand.definitions[0]
      } catch { found = null }
    }
    if (!found) {
      try {
        const direct = ownLayer.tools?.get?.(name)
        if (direct?.name === name) found = direct
      } catch { /* ignore */ }
    }
    if (!found) {
      try {
        const sources = ownLayer.includes?.values ? [...ownLayer.includes.values()] : []
        for (const source of sources) {
          const list = source?.getAll?.(scopeKey) || source?.getAll?.() || []
          const hit = list.find((d) => d?.name === name)
          if (hit) { found = hit; break }
        }
      } catch { /* ignore */ }
    }
    if (found) out.push(found)
  }
  return out
}

/**
 * Native root `allow` whitelist support for on-demand lazy loading.
 * - No rootAllow (native root without allow / PTC root bindings): load_tools is reachable -> supported.
 * - rootAllow present (e.g. chat `allow: [web_search, web_fetch]`): model only receives root entries in
 *   `allow`, so load_tools is callable by the model ONLY if `load_tools` itself is in `allow`.
 */
export function isOnDemandSupportedByRoot(rootAllow = null, loaderName = TOOL_LOADER_NAME) {
  if (!Array.isArray(rootAllow)) return true
  return rootAllow.includes(loaderName)
}

/**
 * Apply a preset's native root `allow` whitelist to normalized per-preset policy ({ ondemand, disabled }).
 * - ondemand/disabled entries outside rootAllow can never be exposed by the preset root -> dropped.
 * - Safety protection: when rootAllow excludes load_tools, on-demand folding is disabled entirely
 *   (returns ondemand: []) so tools are never folded behind an unreachable loader.
 */
export function filterPolicyByRootAllow(policy, rootAllow = null, loaderName = TOOL_LOADER_NAME, cuaRestrictable = false) {
  const rawOndemand = Array.isArray(policy?.ondemand) ? policy.ondemand.filter((n) => isRestrictableTool(n, cuaRestrictable)) : []
  const rawDisabled = Array.isArray(policy?.disabled) ? policy.disabled.filter((n) => isRestrictableTool(n, cuaRestrictable)) : []
  if (!Array.isArray(rootAllow)) {
    return { ondemand: [...new Set(rawOndemand)], disabled: [...new Set(rawDisabled)] }
  }
  const allowed = new Set(rootAllow)
  return {
    ondemand: isOnDemandSupportedByRoot(rootAllow, loaderName) ? rawOndemand.filter((n) => allowed.has(n)) : [],
    disabled: rawDisabled.filter((n) => allowed.has(n)),
  }
}

const CUA_PROGRAM_LEAD = 'Run a TypeScript program to observe and operate desktop applications. The global cua object is ready to use; retain application and window objects across calls. Call other session tools directly outside cua_run_code. Use inspect(...values) to display selected text and images.'
const CUA_PROGRAM_DIR_NOTE = " Each program starts in the Session's current directory. Running programs keep their initial directory."
const CUA_ESCALATION_GUIDANCE = ' A sandbox escalation approves this complete program and its nested tool calls for one execution only. Request wider access only after evidence of a denial. Earlier effects may already have completed: inspect them before explicitly retrying. Programs are never replayed automatically.'
const CUA_DESC_PARAM_TEXT = 'Clear, concise description of what this program does in active voice, 5-10 words (shown in the UI). Examples: "Count TODO markers across packages"; "Read failing test and its fixture"; "Rename config key in every cordis.yml".'

/**
 * Snapshot the plain runtime traits PtcToolRegistry uses to build cua_run_code's dynamic
 * description/parameters (matches host dsh-tool-registry-ptc getters).
 */
export function extractCuaRuntimeProfile(rt) {
  const obj = rt && typeof rt === 'object' ? rt : {}
  const timeout = obj.timeout && typeof obj.timeout === 'object' ? obj.timeout : {}
  return {
    executionInstructions: typeof obj.executionInstructions === 'string' ? obj.executionInstructions : '',
    programFormat: obj.programFormat === 'function-body' ? 'function-body' : 'statements',
    timeoutDefaultMs: Number.isFinite(timeout.defaultMs) ? timeout.defaultMs : 120000,
    timeoutMaxMs: Number.isFinite(timeout.maxMs) ? timeout.maxMs : 600000,
    sandboxMode: typeof obj.sandboxMode === 'string' && obj.sandboxMode ? obj.sandboxMode : null,
  }
}

function buildCuaRunCodeDefinition(profile) {
  const codeDescription = profile.programFormat === 'function-body'
    ? 'The program: the body of an async TypeScript function.'
    : "The TypeScript program to execute, following this tool's execution instructions."
  const instructions = typeof profile.executionInstructions === 'string' ? profile.executionInstructions : ''
  const description = CUA_PROGRAM_LEAD
    + (instructions ? ` ${instructions}` : '')
    + CUA_PROGRAM_DIR_NOTE
    + (profile.sandboxMode !== null ? CUA_ESCALATION_GUIDANCE : '')
  const properties = {
    code: { type: 'string', description: codeDescription },
    description: { type: 'string', description: CUA_DESC_PARAM_TEXT },
    timeoutMs: {
      type: 'number',
      description: `Positive elapsed-time budget in milliseconds, including nested tool and approval waits. Default ${profile.timeoutDefaultMs}; capped at ${profile.timeoutMaxMs}. Zero does not disable the deadline.`,
    },
  }
  if (profile.sandboxMode !== null) {
    properties.sandbox_permissions = {
      type: 'string',
      description: 'Wider sandbox mode for this complete program execution; requires justification and approval.',
      enum: ['workspace-write', 'danger-full-access'],
    }
    properties.justification = {
      type: 'string',
      description: 'Reason this complete program needs wider access, shown to the user for approval.',
    }
  }
  return {
    name: CUA_PROGRAM_TOOL_NAME,
    description,
    parameters: { type: 'object', properties, required: ['code', 'description'] },
  }
}

/**
 * Static catalog definitions for dsh-cua when neither a live session nor a cached schema is available.
 * cua_run_code mirrors PtcToolRegistry's runtime-driven description and parameter schema so token
 * estimates match real sessions (~1.15k tok) instead of the old truncated 158-tok stub. Raw `cua`
 * uses rawCuaFallback (the bundled real zod-generated oneOf schema from dsh-cua, ~4.3k-4.9k tok)
 * when provided, and is still upgraded to live/cache schemas when observed.
 */
export function buildCuaToolDefinitions(runtimeProfile, rawCuaFallback = null) {
  const profile = runtimeProfile && typeof runtimeProfile === 'object'
    ? { ...extractCuaRuntimeProfile(null), ...runtimeProfile }
    : extractCuaRuntimeProfile(null)
  const hasBundledRaw = Boolean(
    rawCuaFallback && typeof rawCuaFallback === 'object'
    && typeof rawCuaFallback.description === 'string'
    && rawCuaFallback.parameters && typeof rawCuaFallback.parameters === 'object',
  )
  return [
    {
      name: CUA_RAW_TOOL_NAME,
      description: hasBundledRaw
        ? rawCuaFallback.description
        : 'Inspect desktop access, select an application and window, read accessibility state, capture screenshots or dispatch input. Use appHandle from getApp; verify actions by reading fresh state.',
      parameters: hasBundledRaw ? rawCuaFallback.parameters : {
        type: 'object',
        description: 'Computer-use request envelope dispatched to the desktop provider (method + params, or method-specific arguments).',
        properties: {
          method: {
            type: 'string',
            description: 'Operation to run on an app/window or desktop state, such as getCapabilities, getApp, findApps, getScreenshot, getAccessibilityTree, click, pressKey, typeText, scroll, drag.',
          },
          params: { type: 'object', description: 'Arguments specific to the selected computer-use method.' },
        },
      },
    },
    buildCuaRunCodeDefinition(profile),
  ]
}

/**
 * Extract plain, JSON-serializable snapshots of real CUA tool definitions from any source
 * iterable. Live PtcToolRegistry definitions expose description/parameters via getters;
 * snapshotting detaches them into stable plain data for caching and token estimation.
 */
export function extractCuaDefinitionSnapshots(defs) {
  const out = []
  for (const def of defs || []) {
    try {
      if (!def || (def.name !== CUA_RAW_TOOL_NAME && def.name !== CUA_PROGRAM_TOOL_NAME)) continue
      const name = def.name
      const description = def.description
      const parameters = def.parameters
      if (typeof description !== 'string' || !parameters || typeof parameters !== 'object') continue
      const snapshot = JSON.parse(JSON.stringify({ name, description, parameters }))
      if (snapshot.parameters && typeof snapshot.parameters === 'object') out.push(snapshot)
    } catch { /* skip throwing getter or non-serializable */ }
  }
  return out
}

/**
 * Canonical CUA definitions for catalog listing: live-harvested real schema > on-disk cached
 * schema (captured from a live session on a previous run) > runtime-derived static fallback.
 */
export function resolveCuaDefinitions(liveDefs = [], cachedDefs = [], runtimeProfile = null, rawCuaFallback = null) {
  const staticByName = new Map(buildCuaToolDefinitions(runtimeProfile, rawCuaFallback).map((d) => [d.name, d]))
  for (const def of extractCuaDefinitionSnapshots(cachedDefs)) {
    staticByName.set(def.name, def)
  }
  for (const def of extractCuaDefinitionSnapshots(liveDefs)) {
    staticByName.set(def.name, def)
  }
  return staticByName
}

/**
 * dsh-cua exposes raw `cua` on its configured agentPreset (default "ptc") and `cua_run_code` on other presets.
 * When agentPresetTarget === false, dsh-cua registers raw `cua` globally for every preset.
 */
export function resolveCuaPresetToolName(presetId, agentPresetTarget = 'ptc') {
  if (agentPresetTarget === false) return CUA_RAW_TOOL_NAME
  if (typeof agentPresetTarget === 'string' && agentPresetTarget && presetId === agentPresetTarget) return CUA_RAW_TOOL_NAME
  return CUA_PROGRAM_TOOL_NAME
}

/**
 * Which CUA tool (if any) a preset actually exposes for catalog listing and pool bookkeeping.
 * Respects a native root `allow` whitelist (e.g. chat preset `allow: [web_search, web_fetch]`):
 * dsh-cua still registers cua_run_code on the Agent own layer for every preset, but the native
 * root filters it out so the model never sees it and it must not appear in the preset list.
 */
export function resolvePresetCuaToolName(presetId, { agentPresetTarget = 'ptc', rootAllow = null, enabled = true } = {}) {
  if (!enabled) return null
  const name = resolveCuaPresetToolName(presetId, agentPresetTarget)
  if (Array.isArray(rootAllow) && !rootAllow.includes(name)) return null
  return name
}

/**
 * Reconcile one agent's load_tools registration slot ({ disposer, def, odKey, warned }).
 * Pure orchestration (host register / isLive injected) so node:test can cover it without host modules.
 *
 * Guarantees:
 * - A healthy live registration with an unchanged catalog is kept untouched (no KV-cache churn).
 * - If registration threw once or a foreign load_tools temporarily occupied the name and later vanished,
 *   later calls retry instead of latching into a permanently missing loader.
 * - If the tool vanishes from its scope (isLive false) or odKey changed, it is re-registered cleanly.
 * - Errors notify onError only once per consecutive failure streak (slot.warned), never spamming.
 */
export function reconcileLoadTools(slot, { enabled, odKey, isLive, register, buildDef, onError }) {
  if (!enabled) {
    if (slot.disposer) { try { slot.disposer() } catch { /* ignore */ } }
    slot.disposer = null
    slot.def = null
    slot.odKey = ''
    slot.warned = false
    return 'removed'
  }

  if (slot.disposer && slot.odKey === odKey && isLive(slot.def)) {
    slot.warned = false
    return 'present'
  }

  if (slot.disposer) { try { slot.disposer() } catch { /* ignore */ } }
  slot.disposer = null
  slot.def = null
  slot.odKey = ''

  try {
    const def = buildDef()
    const disposer = register(def)
    if (typeof disposer !== 'function') throw new Error('register() did not return a disposer function')
    slot.disposer = disposer
    slot.def = def
    slot.odKey = odKey
    slot.warned = false
    return 'present'
  } catch (error) {
    slot.disposer = null
    slot.def = null
    slot.odKey = ''
    if (!slot.warned) {
      slot.warned = true
      onError?.(error)
    }
    return 'failed'
  }
}

/**
 * Build a registry-ready tool definition without depending on dsh-tools' defineTool helper.
 * Converts parameter property specs into a standard JSON Schema object so registration works
 * synchronously at any startup phase even if the ESM dsh-tools module is still initializing.
 */
export function buildPlainToolDefinition(spec) {
  const props = spec?.parameters && typeof spec.parameters === 'object' ? spec.parameters : {}
  const required = Object.keys(props)
  return {
    name: spec.name,
    description: spec.description,
    ...(spec.host ? { host: spec.host } : {}),
    parameters: {
      type: 'object',
      properties: props,
      ...(required.length > 0 ? { required } : {}),
    },
    output: {
      schema: spec.output.schema,
      render: spec.output.render,
    },
    execute: spec.execute,
  }
}

export function uniqueStrings(value) {
  if (!Array.isArray(value)) return []
  return [...new Set(value.map((item) => String(item ?? '').trim()).filter((item) => item !== ''))]
}

export function globToRegExp(pattern) {
  const text = String(pattern ?? '')
  let out = '^'
  for (const ch of text) {
    if (ch === '*') out += '.*'
    else if (ch === '?') out += '.'
    else out += ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  }
  return new RegExp(out + '$')
}

export function matchesPattern(name, pattern) {
  if (typeof pattern !== 'string' || !pattern) return false
  if (!pattern.includes('*') && !pattern.includes('?')) return name === pattern
  try {
    return globToRegExp(pattern).test(name)
  } catch {
    return false
  }
}

export function matchesAnyPattern(name, patterns) {
  if (!Array.isArray(patterns) || patterns.length === 0) return false
  return patterns.some((p) => matchesPattern(name, p))
}

function cleanToolNames(value, cuaRestrictable = false) {
  return uniqueStrings(value).filter((n) => isRestrictableTool(n, cuaRestrictable))
}

/**
 * Normalize per-preset policy to the flat two-list model: { ondemand, disabled }.
 * Anything in neither list (and not globally denied) is 常驻 (always).
 * Migrates legacy `groups` / `keepAfterCompaction` configs transparently so nothing the
 * user previously configured is silently lost.
 */
export function normalizePresetPolicy(raw, candidateNames = [], cuaRestrictable = false) {
  if (!raw || typeof raw !== 'object') return { ondemand: [], disabled: [] }
  let disabled = new Set(cleanToolNames(raw.disabled, cuaRestrictable))
  let ondemand = new Set(cleanToolNames(raw.ondemand, cuaRestrictable))

  if (Array.isArray(raw.groups)) {
    for (const g of raw.groups) {
      if (!g || typeof g !== 'object') continue
      const loading = g.loading === 'off' ? 'off' : (g.loading === 'always' ? 'always' : 'ondemand')
      const members = new Set(cleanToolNames(g.tools, cuaRestrictable))
      if (Array.isArray(g.patterns) && candidateNames.length > 0) {
        for (const n of candidateNames) {
          if (matchesAnyPattern(n, g.patterns) && isRestrictableTool(n, cuaRestrictable)) members.add(n)
        }
      }
      for (const m of members) {
        if (loading === 'off') {
          disabled.add(m)
          ondemand.delete(m)
        } else if (loading === 'ondemand') {
          if (!disabled.has(m)) ondemand.add(m)
        } else {
          ondemand.delete(m)
        }
      }
      if (Array.isArray(g.disabled)) {
        for (const m of cleanToolNames(g.disabled, cuaRestrictable)) {
          disabled.add(m)
          ondemand.delete(m)
        }
      }
    }
  }

  // Mutual exclusion: disabled always wins over ondemand.
  for (const m of disabled) ondemand.delete(m)
  return { ondemand: [...ondemand].sort(), disabled: [...disabled].sort() }
}

/**
 * Compute effective hidden tool names and per-tool visibility reasons for one Agent.
 * Priority (highest first): global deny > preset disabled > ondemand (until loaded in session) > always.
 */
export function computePolicyState({ globalDeny = [], policy, presetToolNames = [], unlockedTools = new Set(), candidateNames = [], cuaRestrictable = false }) {
  const policyNorm = policy && Array.isArray(policy.ondemand) && Array.isArray(policy.disabled)
    ? { ondemand: cleanToolNames(policy.ondemand, cuaRestrictable), disabled: cleanToolNames(policy.disabled, cuaRestrictable) }
    : normalizePresetPolicy(policy, candidateNames, cuaRestrictable)
  const globalSet = new Set(cleanToolNames(globalDeny, cuaRestrictable))
  const presetDisabled = new Set(policyNorm.disabled)
  const unlockedSet = new Set(unlockedTools ? [...unlockedTools].map(String) : [])

  const ondemandList = policyNorm.ondemand.filter((n) => !globalSet.has(n) && !presetDisabled.has(n))
  const ondemandSet = new Set(ondemandList)

  const hidden = new Set()
  const reasonMap = new Map()
  for (const n of globalSet) { hidden.add(n); reasonMap.set(n, { kind: 'global' }) }
  for (const n of presetDisabled) {
    if (!hidden.has(n)) hidden.add(n)
    if (reasonMap.get(n)?.kind !== 'global') reasonMap.set(n, { kind: 'presetDisabled' })
  }
  for (const n of ondemandList) {
    if (!unlockedSet.has(n)) {
      hidden.add(n)
      if (!reasonMap.has(n)) reasonMap.set(n, { kind: 'ondemandFolded' })
    }
  }

  const hiddenList = [...hidden].filter((n) => isRestrictableTool(n, cuaRestrictable)).sort()
  return { hidden, hiddenList, reasonMap, ondemandList, ondemandSet, presetDisabled, globalSet, unlockedSet }
}

function resultMatchesCall(event, callsBySeq, callsById) {
  const seqs = Array.isArray(event?.sourceEventSeqs) ? event.sourceEventSeqs : []
  for (const seq of seqs) {
    if (callsBySeq.has(seq)) return callsBySeq.get(seq)
  }
  const msg = event?.data?.message
  const callId = msg?.callId ?? msg?.toolCallId ?? event?.data?.callId
  if (callId !== undefined && callsById.has(callId)) return callsById.get(callId)
  return null
}

function isSuccessfulResult(event) {
  const data = event?.data
  if (!data) return false
  if (data.error) return false
  const msg = data.message
  if (msg?.isError === true) return false
  const content = Array.isArray(msg?.content) ? msg.content : []
  for (const block of content) {
    if (block && typeof block.text === 'string' && block.text.trimStart().startsWith('Error:')) return false
  }
  return true
}

export function parseToolCallArgs(raw) {
  if (!raw) return {}
  if (typeof raw === 'string') {
    try { const v = JSON.parse(raw); return v && typeof v === 'object' ? v : {} } catch { return {} }
  }
  return typeof raw === 'object' ? raw : {}
}

/**
 * Pure fold of session log into unlocked on-demand tool names (no custom session events).
 * A load_tools call unlocks its `names` once its tool/result commits successfully.
 * Unlocked tools stay unlocked for the rest of this session (including across compaction).
 */
export function foldExposureFromEvents(events, cuaRestrictable = false) {
  const unlocked = new Set()
  const callsBySeq = new Map()
  const callsById = new Map()

  for (const event of Array.isArray(events) ? events : []) {
    if (!event || typeof event !== 'object') continue
    const seq = typeof event.seq === 'number' ? event.seq : 0
    if (event.type === 'tool/call') {
      const name = String(event.data?.name ?? '')
      if (name === TOOL_LOADER_NAME) {
        const rawNames = parseToolCallArgs(event.data?.arguments ?? event.data?.args ?? event.data?.input).names
        const names = cleanToolNames(rawNames, cuaRestrictable)
        const info = { names, callId: event.data?.callId, seq }
        callsBySeq.set(seq, info)
        if (info.callId !== undefined) callsById.set(info.callId, info)
      }
    } else if (event.type === 'tool/result') {
      const call = resultMatchesCall(event, callsBySeq, callsById)
      if (!call || !isSuccessfulResult(event)) continue
      for (const n of call.names) unlocked.add(n)
    }
  }
  return { unlocked }
}

/** Read committed session events from a Session instance without writing custom events. */
export function readSessionEvents(session) {
  try {
    if (Array.isArray(session?.log)) return session.log
    if (Array.isArray(session?.data?.events)) return session.data.events
  } catch {
    // ignore
  }
  return []
}

/** Token estimate using the 4-chars-per-token heuristic on the wire schema fields. */
export function estimateToolTokens(def) {
  try {
    const text = JSON.stringify({ name: def?.name ?? '', description: def?.description ?? '', parameters: def?.parameters ?? {} })
    return Math.max(1, Math.ceil(text.length / 4))
  } catch {
    return 50
  }
}

const SDK_TOKEN_CACHE = new Map()

/**
 * Estimate how many tokens a tool actually costs as an always-on entry under a PTC root.
 * On a PTC root (PtcToolRegistry), the model's native tool list only contains `run_code`;
 * every other binding lives in the system prompt's `tools:sdk` section as a TypeScript
 * declaration block rendered by the host's renderToolsSdk. This computes the exact marginal
 * character length added by that binding to renderToolsSdk's output (divided by 4), applying
 * the same sandbox-escalation parameter omission as PtcToolRegistry.renderSdk when confined.
 */
export function estimatePtcBindingTokens(def, renderSdk, { programFormat = 'statements', omitSandbox = true } = {}) {
  if (typeof renderSdk !== 'function') return estimateToolTokens(def)
  try {
    const rawParams = def?.parameters && typeof def.parameters === 'object' ? def.parameters : { type: 'object', properties: {} }
    let parameters = rawParams
    if (omitSandbox && rawParams.type === 'object' && rawParams.properties
      && rawParams.properties.sandbox_permissions && rawParams.properties.justification) {
      const nextProps = { ...rawParams.properties }
      delete nextProps.sandbox_permissions
      delete nextProps.justification
      parameters = { ...rawParams, properties: nextProps }
      if (Array.isArray(rawParams.required)) {
        const nextReq = rawParams.required.filter((k) => k !== 'sandbox_permissions' && k !== 'justification')
        if (nextReq.length) parameters.required = nextReq
        else delete parameters.required
      }
    }
    const projected = {
      name: def?.name || '',
      description: typeof def?.description === 'string' ? def.description : '',
      parameters,
      output: def?.output?.schema || def?.outputSchema || {},
    }
    const key = JSON.stringify([programFormat, omitSandbox, projected.name, projected.description, projected.parameters, projected.output])
    const hit = SDK_TOKEN_CACHE.get(key)
    if (hit !== undefined) return hit
    const fullLen = String(renderSdk([projected], programFormat)).length
    const emptyLen = String(renderSdk([], programFormat)).length
    const marginal = Math.max(0, fullLen - emptyLen)
    const tokens = marginal > 0 ? Math.max(1, Math.ceil(marginal / 4)) : estimateToolTokens(def)
    if (SDK_TOKEN_CACHE.size > 3000) {
      let n = 0
      for (const k of SDK_TOKEN_CACHE.keys()) { SDK_TOKEN_CACHE.delete(k); if (++n >= 500) break }
    }
    SDK_TOKEN_CACHE.set(key, tokens)
    return tokens
  } catch {
    return estimateToolTokens(def)
  }
}

const SENT_END_RE = /[.!?。！？]/

/**
 * Split a single cleaned line into complete sentences without breaking on
 * decimals / URLs / common abbreviations (only split after CJK terminal marks,
 * or ASCII .!? at end of text or followed by whitespace + uppercase/quote/digit).
 */
function splitSentences(cleanLine) {
  const s = cleanLine.trim()
  if (!s) return []
  const out = []
  let start = 0
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]
    if (!SENT_END_RE.test(ch)) continue
    if (ch === '.' || ch === '!' || ch === '?') {
      // Group repeated terminal marks like "..."
      let end = i
      while (end + 1 < s.length && SENT_END_RE.test(s[end + 1])) end++
      if (end + 1 >= s.length) {
        out.push(s.slice(start, end + 1).trim())
        start = end + 1
        i = end
        continue
      }
      if (!/\s/.test(s[end + 1])) { i = end; continue } // decimal / URL dot: not a sentence break
      let j = end + 1
      while (j < s.length && /\s/.test(s[j])) j++
      const next = s[j] || ''
      if (j < s.length && /[A-Z0-9"'“‘(（\[]/.test(next)) {
        out.push(s.slice(start, end + 1).trim())
        start = j
        i = j - 1
      } else {
        i = end // e.g. "e.g. example" stays in one sentence
      }
      continue
    }
    // CJK sentence-ending punctuation always breaks
    out.push(s.slice(start, i + 1).trim())
    start = i + 1
  }
  if (start < s.length) {
    const tail = s.slice(start).trim()
    if (tail) out.push(tail)
  }
  return out.filter(Boolean)
}

/** Truncate over-long text at a clean word or CJK clause boundary — never mid-word if avoidable. */
function truncateAtBoundary(text, maxLen) {
  const s = text.trim()
  if (s.length <= maxLen) return s
  const slice = s.slice(0, maxLen)
  const minPos = Math.floor(maxLen * 0.4)
  // Prefer CJK clause boundaries (，、；：) for Chinese text without spaces
  let cjkCut = -1
  for (const mark of ['，', '；', '、', '：']) {
    const idx = slice.lastIndexOf(mark)
    if (idx > cjkCut) cjkCut = idx
  }
  if (cjkCut >= minPos) return slice.slice(0, cjkCut).trim() + '…'
  const spaceIdx = slice.lastIndexOf(' ')
  if (spaceIdx >= minPos) return slice.slice(0, spaceIdx).replace(/[,;:\s]+$/, '') + '…'
  return slice.trimEnd() + '…'
}

/**
 * Pure general-purpose one-line tool summary (Direction A):
 * - Start with the first complete sentence (ends at sentence punctuation).
 * - If the first sentence is over maxLen, cut at a word / clause boundary (never mid-word).
 * - If the first sentence is too short (< minLen, low information), append following
 *   sentence(s) while the combined length fits within maxLen.
 */
export function summarizeToolDescription(rawText, maxLen = 110, minLen = 28) {
  const clean = String(rawText || '').replace(/\s+/g, ' ').trim()
  if (!clean) return ''
  const sentences = splitSentences(clean)
  if (sentences.length === 0) return truncateAtBoundary(clean, maxLen)
  const first = sentences[0]
  if (first.length > maxLen) return truncateAtBoundary(first, maxLen)

  let combined = first
  for (let k = 1; k < sentences.length; k++) {
    if (combined.length >= minLen) break
    const next = sentences[k]
    const sep = /[。！？]$/.test(combined) ? '' : ' '
    const candidate = combined + sep + next
    if (candidate.length <= maxLen) {
      combined = candidate
    } else {
      // Only fall back to truncating the combined string when first sentence was tiny
      if (combined.length < 14) return truncateAtBoundary(candidate, maxLen)
      break
    }
  }
  return combined
}

/**
 * Normalize UI-only preferences (e.g. whether the usage guide card is collapsed).
 * Never throws on missing/corrupted JSON; defaults guideCollapsed to false.
 */
export function normalizeUiPrefs(raw) {
  const obj = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  return { guideCollapsed: obj.guideCollapsed === true }
}

// ---------------------------------------------------------------------------
// Shared prompt-section tool bullet filtering (system-prompt/assemble waterfall)
// ---------------------------------------------------------------------------

const BULLET_LINE_PREFIX_RE = /^\s*(?:[-*•]|\d{1,2}[.)])\s+/
const TOOL_TOKEN_PREFIX_RE = /^(?:`([^`\n]+)`|\*\*([^*\n]+)\*\*|([A-Za-z_][A-Za-z0-9_-]{1,63}))(?=[\s:：（(]|$)/

/**
 * Sections that must never be line-filtered: full-prompt replacement sections and identity/persona.
 */
export function isProtectedPromptSectionForLineFilter(sectionOrName) {
  if (sectionOrName && typeof sectionOrName === 'object') {
    if (sectionOrName.complete === true) return true
    return isProtectedPromptSectionForLineFilter(sectionOrName.name)
  }
  const raw = String(sectionOrName || '')
  if (!raw) return true
  const lower = raw.toLowerCase()
  return lower === 'harness:identity'
    || lower.startsWith('persona')
    || lower.startsWith('deployment:persona')
}

/**
 * Extract a leading tool identifier from a list/summary line, or null when not a tool entry line.
 * Accepted shapes:
 * - `- weather ...`, `* weather: ...`, `1. weather ...`
 * - `` - `weather` ... ``, `- **weather** ...`
 * - `` `weather` ... `` (unbulleted ONLY when explicitly backticked)
 */
export function extractPromptListToolName(line) {
  if (typeof line !== 'string' || !line) return null
  const hasBullet = BULLET_LINE_PREFIX_RE.test(line)
  const candidate = hasBullet ? line.replace(BULLET_LINE_PREFIX_RE, '') : line
  const m = TOOL_TOKEN_PREFIX_RE.exec(candidate)
  if (!m) return null
  if (!hasBullet && m[1] === undefined) return null
  const name = String(m[1] ?? m[2] ?? m[3] ?? '').trim()
  return name || null
}

/**
 * Remove bullet/summary lines whose leading tool name is currently policy-hidden.
 * Non-tool lines are kept verbatim; leftover 3+ blank lines are collapsed only when a line was removed.
 */
export function filterHiddenToolLinesFromText(text, hiddenSet) {
  const hidden = hiddenSet instanceof Set ? hiddenSet : new Set(Array.isArray(hiddenSet) ? hiddenSet : [])
  if (typeof text !== 'string' || !text || hidden.size === 0) return { text, removed: 0 }
  const lines = text.split(/\r?\n/)
  const kept = []
  let removed = 0
  for (const line of lines) {
    const toolName = extractPromptListToolName(line)
    if (toolName && hidden.has(toolName)) { removed++; continue }
    kept.push(line)
  }
  if (removed === 0) return { text, removed: 0 }
  const nextText = kept.join('\n').replace(/\n{3,}/g, '\n\n').trim()
  return { text: nextText, removed }
}

/**
 * Filter an assembled system-prompt presentation ({ sections: [...] }) from host
 * `system/assemble` / `system-prompt/assemble` waterfall, removing bullet lines of
 * hidden tools from shared sections without touching persona/complete sections.
 * Returns original references when unchanged.
 */
export function filterPromptPresentationSections(assembly, hiddenOrList) {
  const empty = { result: assembly, changed: false, removed: 0 }
  if (!assembly || typeof assembly !== 'object' || !Array.isArray(assembly.sections)) return empty
  const hidden = hiddenOrList instanceof Set ? hiddenOrList : new Set(Array.isArray(hiddenOrList) ? hiddenOrList : [])
  if (hidden.size === 0) return empty
  let removedTotal = 0
  let anyChanged = false
  const nextSections = assembly.sections.map((section) => {
    if (!section || typeof section.text !== 'string' || isProtectedPromptSectionForLineFilter(section)) return section
    const res = filterHiddenToolLinesFromText(section.text, hidden)
    if (res.removed === 0 || res.text === section.text) return section
    anyChanged = true
    removedTotal += res.removed
    return { ...section, text: res.text }
  })
  if (!anyChanged) return empty
  return { result: { ...assembly, sections: nextSections }, changed: true, removed: removedTotal }
}
