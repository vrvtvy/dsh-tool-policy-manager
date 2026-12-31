import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import {
  CUA_HOST_TOOL_NAMES,
  CUA_PACKAGE_NAME,
  CUA_PROMPT_SECTION_NAME,
  CUA_RAW_TOOL_NAME,
  CUA_PROGRAM_TOOL_NAME,
  CUA_TOOL_PACKAGE_NAME,
  TOOL_LOADER_NAME,
  buildPlainToolDefinition,
  buildCuaToolDefinitions,
  computePolicyState,
  estimateToolTokens,
  estimatePtcBindingTokens,
  extractCuaDefinitionSnapshots,
  extractCuaRuntimeProfile,
  filterPromptPresentationSections,
  filterPolicyByRootAllow,
  foldExposureFromEvents,
  isRestrictableTool,
  normalizePresetPolicy,
  normalizeUiPrefs,
  pickOwnLayerCuaDefs,
  readSessionEvents,
  reconcileLoadTools,
  resolvePresetCuaToolName,
  resolveCuaDefinitions,
  summarizeToolDescription,
  uniqueStrings,
} from './policy.js'

export const name = 'tool-policy'
export const inject = ['tools']

const DEFAULT_DENY = ['dsh_feedback', 'dsh_workspace', 'session_cleanup', 'extension_present']
const BRIDGE_PREFIX = '/api/tool-policy'
const SELF_PACKAGE = 'dsh-tool-policy-manager'
const EXCLUDED_POOL_NAMES = new Set([TOOL_LOADER_NAME, 'tool_list'])

function hostModuleAnchors() {
  const anchors = [
    process.env.DSH_INSTALL_DIR ? `${process.env.DSH_INSTALL_DIR}/package.json` : null,
    process.resourcesPath ? join(process.resourcesPath, 'app.asar', 'dsh', 'package.json') : null,
    join(process.execPath, '..', 'resources', 'app.asar', 'dsh', 'package.json'),
    import.meta.url,
  ].filter(Boolean)
  return anchors
}

// Synchronous loader for CommonJS-only packages (.cjs / type: commonjs). Never use require() on ESM.
function loadHostModule(pkg) {
  for (const anchor of hostModuleAnchors()) {
    try {
      const req = createRequire(anchor)
      req.resolve(pkg)
      return req(pkg)
    } catch { /* try next anchor */ }
  }
  return null
}

/**
 * Race-free loader for ESM host packages. During startup DSH itself is concurrently import()-ing
 * ESM packages; calling require() on an in-flight ESM graph throws ERR_REQUIRE_ESM_RACE_CONDITION.
 * Pure path resolution via require.resolve never evaluates modules, and dynamic import() joins
 * the in-flight module Promise cleanly. Runs before plugin apply() via top-level await.
 */
async function loadHostEsmModule(pkg) {
  for (const anchor of hostModuleAnchors()) {
    try {
      const resolved = createRequire(anchor).resolve(pkg)
      return await import(pathToFileURL(resolved).href)
    } catch { /* try next anchor */ }
  }
  return null
}

const scopeModulePromise = loadHostEsmModule('@deepseek-ai/dsh-scope')
const pipelineModulePromise = loadHostEsmModule('@deepseek-ai/dsh-tools/pipeline')
const dshToolsModulePromise = loadHostEsmModule('@deepseek-ai/dsh-tools')
const ptcRegistryModulePromise = loadHostEsmModule('@deepseek-ai/dsh-tool-registry-ptc')

const [scopeModule, pipelineModule, dshToolsModule, ptcRegistryModule] = await Promise.all([
  scopeModulePromise,
  pipelineModulePromise,
  dshToolsModulePromise,
  ptcRegistryModulePromise,
])

const ptcRenderSdk = typeof ptcRegistryModule?.renderToolsSdk === 'function' ? ptcRegistryModule.renderToolsSdk : null

function readPtcSdkOptions(ctx) {
  try {
    const rt = ctx?.get?.('ptcRuntime')
    return {
      programFormat: rt?.programFormat || 'statements',
      omitSandbox: rt ? rt.sandboxMode !== undefined : true,
    }
  } catch { return { programFormat: 'statements', omitSandbox: true } }
}

const schemasteryModule = loadHostModule('@deepseek-ai/schemastery')
if (!schemasteryModule) {
  throw new Error('tool-policy: cannot locate @deepseek-ai/schemastery from known Host anchors')
}
const z = schemasteryModule.default || schemasteryModule
const defineTool = dshToolsModule?.defineTool
const scopeApiModule = scopeModule?.scopeOf ? scopeModule : (scopeModule?.default?.scopeOf ? scopeModule.default : null)

export const Config = z.object({
  deny: z.array(z.string()).default(DEFAULT_DENY).volatile(),
  presets: z.dict(z.any()).default({}).volatile(),
})

function unwrapVolatile(value) {
  if (value !== null && typeof value === 'object' && typeof value.get === 'function') {
    try { return value.get() } catch { return undefined }
  }
  return value
}

function readJsonSafe(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    return null
  }
}

export function findProfileDir() {
  const profilesRoot = join(homedir(), '.dsh', 'profiles')
  let names = []
  try { names = readdirSync(profilesRoot) } catch { return null }
  for (const dirName of names) {
    const dir = join(profilesRoot, dirName)
    if (!existsSync(join(dir, 'cordis.patch.yml'))) continue
    const pkg = readJsonSafe(join(dir, 'package.json'))
    if (!pkg) continue
    const inBundles = Array.isArray(pkg.dsh?.profile?.bundles) && pkg.dsh.profile.bundles.includes(SELF_PACKAGE)
    const inDeps = Boolean(pkg.dependencies?.[SELF_PACKAGE])
    if (inBundles || inDeps) return dir
  }
  return null
}

function officialScopesRoot() {
  const candidates = [
    process.resourcesPath ? join(process.resourcesPath, 'app.asar', 'dsh', 'node_modules', '@deepseek-ai') : null,
    process.env.DSH_INSTALL_DIR ? join(process.env.DSH_INSTALL_DIR, '..') : null,
    join(process.execPath, '..', 'resources', 'app.asar', 'dsh', 'node_modules', '@deepseek-ai'),
  ].filter(Boolean)
  for (const dir of candidates) {
    if (existsSync(dir)) return dir
  }
  return null
}

function listPackageSourceTexts(pkgDir, maxFiles = 400) {
  const files = []
  const visit = (dir, depth) => {
    if (files.length >= maxFiles || depth > 4) return
    let entries = []
    try { entries = readdirSync(dir, { withFileTypes: true }) } catch { return }
    for (const e of entries) {
      if (files.length >= maxFiles) break
      if (e.isDirectory()) {
        if (['node_modules', '.git', 'test', 'tests', '__tests__', 'skills', 'assets', 'docs'].includes(e.name)) continue
        visit(join(dir, e.name), depth + 1)
        continue
      }
      if (!e.isFile()) continue
      if (!/\.(m?js|cjs)$/.test(e.name)) continue
      if (/client|\.map$|test|spec|typert/i.test(e.name)) continue
      const full = join(dir, e.name)
      try {
        if (statSync(full).size > 2_500_000) continue
        files.push(full)
      } catch { /* unreadable */ }
    }
  }
  visit(pkgDir, 0)
  const out = []
  for (const file of files) {
    try { out.push(readFileSync(file, 'utf8')) } catch { /* skip */ }
  }
  return out
}

const TOOL_NAME_PATTERNS = [
  /defineTool\(\s*\{[\s\S]{0,400}?\bname\s*:\s*['"`]([a-zA-Z_$][\w$-]*)['"`]/g,
  /\w*tools\.register\(\s*\{[\s\S]{0,400}?\bname\s*:\s*['"`]([a-zA-Z_$][\w$-]*)['"`][\s\S]{0,1200}?\bdescription\s*:/gi,
]
const SECTION_PATTERNS = [
  /\bsection\s*:\s*['"`]((?:tool|mcp):[a-zA-Z0-9_.-]+)['"`]/g,
  /\bname\s*:\s*['"`](tool:[a-zA-Z0-9_.-]+)['"`]/g,
]

/**
 * Scan plugin/official package sources for tool literals (including disabled plugins) AND
 * static prompt section -> tool-family attribution (from section names declared in the same
 * package). No runtime wrapping or prototype patching required.
 */
export function collectSourcePackageMap(options = {}) {
  const profileDir = options.profileDir || findProfileDir()
  const byName = new Map()
  const sectionTools = new Map() // sectionName -> Set(toolName)
  const pkgDirs = new Map() // pkgName -> absolute package root dir
  let scannedPackages = 0

  const addSectionOwner = (section, toolName) => {
    let set = sectionTools.get(section)
    if (!set) { set = new Set(); sectionTools.set(section, set) }
    set.add(toolName)
  }

  const absorbPackage = (pkgName, pkgDir) => {
    if (!pkgDir || !existsSync(pkgDir)) return
    pkgDirs.set(pkgName, pkgDir)
    const texts = listPackageSourceTexts(pkgDir)
    if (texts.length === 0) return
    scannedPackages++
    const pkgTools = new Set()
    const pkgSections = new Set()

    for (const text of texts) {
      for (const re of TOOL_NAME_PATTERNS) {
        re.lastIndex = 0
        let m
        while ((m = re.exec(text)) !== null) {
          const toolName = m[1]
          if (!toolName || toolName === 'run_code' || EXCLUDED_POOL_NAMES.has(toolName)) continue
          const windowText = text.slice(m.index, m.index + 2200)
          // Stop before parameters/inputSchema so we never grab a parameter named "description" instead of the tool description.
          const paramIdx = windowText.search(/\bparameters\s*:|\binputSchema\s*:|\boutput\s*:/)
          const headText = paramIdx !== -1 ? windowText.slice(0, paramIdx) : windowText
          if (!/\bdescription\s*:/.test(headText)) continue
          const descMatch = /description\s*:\s*['"`]([^'"`\n]{4,1500})['"`]/.exec(headText)
          const desc = descMatch ? descMatch[1].trim() : ''
          let entry = byName.get(toolName)
          if (!entry) {
            entry = { description: desc, packages: new Set() }
            byName.set(toolName, entry)
          } else if (desc.length > entry.description.length) {
            entry.description = desc
          }
          entry.packages.add(pkgName)
          pkgTools.add(toolName)
        }
      }
      for (const re of SECTION_PATTERNS) {
        re.lastIndex = 0
        let m
        while ((m = re.exec(text)) !== null) pkgSections.add(m[1])
      }
    }

    for (const toolName of pkgTools) addSectionOwner(`tool:${toolName}`, toolName)
    for (const sec of pkgSections) {
      if (sec.startsWith('tool:')) {
        const suffix = sec.slice(5)
        if (pkgTools.has(suffix)) {
          addSectionOwner(sec, suffix)
          continue
        }
      }
      if (pkgTools.size > 0) for (const toolName of pkgTools) addSectionOwner(sec, toolName)
    }
  }

  if (profileDir) {
    const profilePkg = readJsonSafe(join(profileDir, 'package.json'))
    for (const dep of Object.keys(profilePkg?.dependencies ?? {})) {
      if (dep === SELF_PACKAGE) continue
      absorbPackage(dep, join(profileDir, 'node_modules', ...dep.split('/')))
    }
  }

  const officialRoot = officialScopesRoot()
  if (officialRoot && existsSync(officialRoot)) {
    let dirs = []
    try { dirs = readdirSync(officialRoot) } catch { dirs = [] }
    for (const dir of dirs) {
      if (!/^dsh-(cua|tool|web|bash|pwsh|skill|goal|jobs|present|schedule|subagent|session|agent)/.test(dir)) continue
      const pkgDir = join(officialRoot, dir)
      try { if (!statSync(pkgDir).isDirectory()) continue } catch { continue }
      absorbPackage(`@deepseek-ai/${dir}`, pkgDir)
    }
  }

  // dsh-cua registers plain object literals via installCuaTools / new PtcToolRegistry rather than
  // defineTool / tools.register, so attribute its two model/program entry names explicitly.
  const cuaPkgDir = officialRoot
    ? join(officialRoot, 'dsh-cua')
    : (profileDir ? join(profileDir, 'node_modules', ...CUA_PACKAGE_NAME.split('/')) : null)
  if (cuaPkgDir && existsSync(cuaPkgDir)) {
    pkgDirs.set(CUA_PACKAGE_NAME, cuaPkgDir)
    for (const def of buildCuaToolDefinitions()) {
      byName.set(def.name, { description: def.description, packages: new Set([CUA_PACKAGE_NAME]) })
    }
    // Attribution only: CUA lives in the Agent's own layer and cannot be hidden via restrict,
    // and its section name is not tool:/mcp:, so resolveTargetSections never blanks it.
    sectionTools.set('computer-use:dsh-cua', new Set(buildCuaToolDefinitions().map((d) => d.name)))
  }

  // Known family sections for official packages whose sections live in a shared file.
  const familyFallbacks = {
    'tool:goal': 'dsh-tool-goal',
    'tool:jobs': 'dsh-tool-jobs',
    'tool:schedule': 'dsh-tool-schedule',
    'tool:session-query': 'dsh-tool-session-query',
    'tool:pty': 'dsh-tool-terminal',
    'tool:bash': 'dsh-tool-bash',
    'tool:pwsh': 'dsh-tool-pwsh',
  }
  for (const [sec, pkg] of Object.entries(familyFallbacks)) {
    const members = [...byName.entries()]
      .filter(([, e]) => e.packages.has(`@deepseek-ai/${pkg}`))
      .map(([n]) => n)
    if (members.length > 0) {
      sectionTools.set(sec, new Set(members))
    }
  }

  return { byName, sectionTools, scannedPackages, profileDir, pkgDirs }
}

const CJK_RE = /[\u3400-\u9fff]/

/** Pick Chinese segments from a bilingual string like "English | 中文" or "中文 · English"; returns '' when pure non-Chinese. */
export function extractChineseText(text) {
  const s = String(text || '').trim()
  if (!s || !CJK_RE.test(s)) return ''
  const parts = s.split(/\s*[|·]\s*/).map((p) => p.trim()).filter(Boolean)
  const zhParts = parts.filter((p) => CJK_RE.test(p))
  if (zhParts.length > 0 && zhParts.length < parts.length) return zhParts.join(' · ')
  return s
}

/** Pick non-Chinese segments from a bilingual string when cleanly separated by | or ·; otherwise original text. */
export function extractNonChineseText(text) {
  const s = String(text || '').trim()
  if (!s) return ''
  if (!CJK_RE.test(s)) return s
  const parts = s.split(/\s*[|·]\s*/).map((p) => p.trim()).filter(Boolean)
  const enParts = parts.filter((p) => p && !CJK_RE.test(p))
  if (enParts.length > 0 && enParts.length < parts.length) return enParts.join(' · ')
  return s
}

/**
 * Collect official localized plugin metadata (locale/<lang>.json `meta.title` & `meta.description`,
 * the exact convention DSH plugin manager resolves via locale.resolveText) plus package.json fallbacks.
 */
export function readPackageMeta(pkgDirs) {
  const out = {}
  if (!pkgDirs || typeof pkgDirs.entries !== 'function') return out
  for (const [pkgName, dir] of pkgDirs.entries()) {
    try {
      const title = {}
      const description = {}
      for (const baseDir of [join(dir, 'locale'), join(dir, 'lib', 'locale')]) {
        let files = []
        try { files = readdirSync(baseDir).filter((f) => f.endsWith('.json')) } catch { continue }
        for (const f of files) {
          const lang = f.slice(0, -5)
          if (!/^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8})?$/.test(lang)) continue
          const j = readJsonSafe(join(baseDir, f))
          const m = j?.meta
          if (m && typeof m === 'object') {
            if (typeof m.title === 'string' && m.title.trim()) title[lang] = m.title.trim()
            if (typeof m.description === 'string' && m.description.trim()) description[lang] = m.description.trim()
          }
        }
      }
      const pkgJson = readJsonSafe(join(dir, 'package.json'))
      const rawDesc = typeof pkgJson?.description === 'string' ? pkgJson.description.trim() : ''
      if (!description.zh) {
        const zh = extractChineseText(rawDesc)
        if (zh) description.zh = zh
      }
      if (!description.en && rawDesc) {
        const en = extractNonChineseText(rawDesc)
        if (en) description.en = en
      }
      const entry = {}
      if (Object.keys(title).length > 0) entry.title = title
      if (Object.keys(description).length > 0) entry.description = description
      if (rawDesc) entry.rawDesc = rawDesc
      if (Object.keys(entry).length > 0) out[pkgName] = entry
    } catch { /* skip unreadable package */ }
  }
  return out
}

function safeGetAll(toolsService, scope, passScope) {
  try {
    const list = passScope ? toolsService.getAll(scope) : toolsService.getAll()
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

function toCatalogItem(def, sourceMap, cuaRestrictable = false, sdkOpts = undefined) {
  const desc = typeof def?.description === 'string' ? def.description : ''
  const src = sourceMap?.byName?.get(def.name)
  const pkgs = new Set(src ? [...src.packages] : [])
  if (CUA_HOST_TOOL_NAMES.has(def.name)) pkgs.add(CUA_PACKAGE_NAME)
  return {
    name: def.name,
    description: desc || src?.description || '',
    tokens: estimateToolTokens(def),
    sdkTokens: estimatePtcBindingTokens(def, ptcRenderSdk, sdkOpts),
    packages: [...pkgs].sort(),
    inRuntime: true,
    nonRestrictable: !isRestrictableTool(def.name, cuaRestrictable),
    hostAgentInjected: CUA_HOST_TOOL_NAMES.has(def.name) && !cuaRestrictable,
  }
}

// Canonical CUA schema cache: dsh-cua registers cua / cua_run_code only on live Agent own scopes,
// so preset-scope reads cannot see them without a live session on that preset. Harvest from ALL
// live agents and persist observed real schemas to ~/.dsh/tool-policy-cua-schemas.json so presets
// without a live session (and restarts before any session starts) still get accurate schemas/tokens.
const observedLiveCuaByName = new Map()
let lastWrittenCuaCacheJson = ''

function cuaSchemaCachePath() {
  return join(homedir(), '.dsh', 'tool-policy-cua-schemas.json')
}

let toolCuaPkgDirExistsCache

/**
 * DSH >= 0.4.1 CUA capability probe: presets mount `@deepseek-ai/dsh-tool-cua` which calls
 * `ctx.cuaTools.mount(scope, exposedTool)` on the preset scope. CUA tools then live on an
 * inherited (preset) layer and are fully supported by `tools.restrict()`. On DSH <= 0.4.0
 * CUA was registered on each Agent's own layer where restrict() cannot fold it.
 */
function isCuaRestrictableHost(ctx) {
  try { if (ctx?.get?.('cuaTools')) return true } catch { /* ignore */ }
  if (toolCuaPkgDirExistsCache === undefined) {
    const officialRoot = officialScopesRoot()
    toolCuaPkgDirExistsCache = Boolean(officialRoot && existsSync(join(officialRoot, CUA_TOOL_PACKAGE_NAME.split('/')[1], 'package.json')))
  }
  return toolCuaPkgDirExistsCache
}

/**
 * Read CUA definitions actually mounted on a preset's OWN layer (`lease.key`):
 * - `exposedTool: cua` registers `cua` via layer.tools
 * - `exposedTool: cua_run_code` includes the program PtcToolRegistry via layer.includes
 * - provider `agentPreset: false` override registers raw `cua` regardless of requested exposedTool
 * Reading the own layer avoids picking up unrelated ancestor/global CUA contributions and
 * naturally returns nothing for presets that omit `tool-cua`.
 */
function collectOwnLayerCuaDefs(toolsService, scopeKey) {
  const empty = []
  if (!toolsService || !scopeKey) return empty
  let ownLayer = null
  try { ownLayer = toolsService.layers?.peek?.(scopeKey) ?? null } catch { ownLayer = null }
  if (!ownLayer) {
    try {
      const chain = toolsService.layers?.chainLayers?.(scopeKey) ?? []
      ownLayer = chain[chain.length - 1] ?? null
    } catch { ownLayer = null }
  }
  return pickOwnLayerCuaDefs(ownLayer, scopeKey)
}

/** Persist live-observed CUA definitions (snapshotted) into the shared canonical map + disk cache. */
function observeLiveCuaDefs(defs) {
  const snaps = extractCuaDefinitionSnapshots(defs)
  if (snaps.length === 0) return
  for (const snap of snaps) observedLiveCuaByName.set(snap.name, snap)
  try {
    const mergedMap = new Map()
    for (const c of readCachedCuaSchemas()) mergedMap.set(c.name, c)
    for (const [name, liveSnap] of observedLiveCuaByName) mergedMap.set(name, liveSnap)
    const payload = JSON.stringify({ version: 1, schemas: [...mergedMap.values()] }, null, 2)
    if (payload !== lastWrittenCuaCacheJson) {
      const file = cuaSchemaCachePath()
      mkdirSync(dirname(file), { recursive: true })
      const tmp = `${file}.tmp-${process.pid}-${Date.now()}`
      writeFileSync(tmp, payload, 'utf8')
      renameSync(tmp, file)
      lastWrittenCuaCacheJson = payload
    }
  } catch { /* best-effort cache */ }
}

function readCachedCuaSchemas() {
  try {
    if (!existsSync(cuaSchemaCachePath())) return []
    const parsed = JSON.parse(readFileSync(cuaSchemaCachePath(), 'utf8'))
    const list = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.schemas) ? parsed.schemas : [])
    return extractCuaDefinitionSnapshots(list)
  } catch { return [] }
}

function collectCanonicalCuaDefs(ctx, toolsService, scopeApi = scopeApiModule) {
  const rawCandidates = []
  try { rawCandidates.push(...safeGetAll(toolsService, undefined, false)) } catch { /* ignore */ }
  let liveAgents = []
  try { liveAgents = ctx.get('agents')?.list?.() ?? [] } catch { liveAgents = [] }
  for (const ag of liveAgents) {
    try {
      let key = ag
      try { const k = scopeApi?.scopeOf?.(ag?.ctx); if (k !== undefined) key = k } catch { /* use ag */ }
      rawCandidates.push(...safeGetAll(toolsService, key, true))
    } catch { /* skip one agent */ }
  }
  for (const snap of extractCuaDefinitionSnapshots(rawCandidates)) {
    observedLiveCuaByName.set(snap.name, snap)
  }

  // Merge cached-by-name with live-by-name (live wins per name, neither erases the other tool).
  const mergedMap = new Map()
  for (const c of readCachedCuaSchemas()) mergedMap.set(c.name, c)
  let diskChanged = false
  for (const [name, liveSnap] of observedLiveCuaByName) {
    const prev = mergedMap.get(name)
    if (!prev || JSON.stringify(prev) !== JSON.stringify(liveSnap)) {
      mergedMap.set(name, liveSnap)
      diskChanged = true
    }
  }
  if (diskChanged) {
    try {
      const payload = JSON.stringify({ version: 1, schemas: [...mergedMap.values()] }, null, 2)
      if (payload !== lastWrittenCuaCacheJson) {
        const file = cuaSchemaCachePath()
        mkdirSync(dirname(file), { recursive: true })
        const tmp = `${file}.tmp-${process.pid}-${Date.now()}`
        writeFileSync(tmp, payload, 'utf8')
        renameSync(tmp, file)
        lastWrittenCuaCacheJson = payload
      }
    } catch { /* cache write is best-effort */ }
  }

  let runtimeProfile = null
  try { runtimeProfile = extractCuaRuntimeProfile(ctx.get('ptcRuntime')) } catch { runtimeProfile = extractCuaRuntimeProfile(null) }
  return resolveCuaDefinitions([...observedLiveCuaByName.values()], [...mergedMap.values()], runtimeProfile, readBundledCuaRawFallback())
}

let bundledCuaRawFallbackCache
function readBundledCuaRawFallback() {
  if (bundledCuaRawFallbackCache !== undefined) return bundledCuaRawFallbackCache
  bundledCuaRawFallbackCache = null
  try {
    const file = fileURLToPath(new URL('./cua-raw-schemas.json', import.meta.url))
    const parsed = JSON.parse(readFileSync(file, 'utf8'))
    bundledCuaRawFallbackCache = (process.platform === 'win32' ? parsed?.systemInput : parsed?.portable) || parsed?.portable || parsed?.systemInput || null
  } catch { bundledCuaRawFallbackCache = null }
  return bundledCuaRawFallbackCache
}

const AgentToolRegistryClass = pipelineModule?.AgentToolRegistry
const yamlModule = loadHostModule('yaml')
const yamlParse = yamlModule?.parse || yamlModule?.default?.parse

/** Extract native root `allow` list from a preset's declared plugin YAML (official readDocument). */
function extractNativeAllowFromPlugins(plugins) {
  if (!Array.isArray(plugins)) return null
  for (const row of plugins) {
    if (!row || typeof row !== 'object') continue
    if (row.disabled === true) continue
    const modName = String(row.name ?? '')
    if (modName.includes('tool-registry-native') && row.config && Array.isArray(row.config.allow)) {
      return row.config.allow.map((x) => String(x).trim()).filter(Boolean)
    }
    if (Array.isArray(row.config)) {
      const nested = extractNativeAllowFromPlugins(row.config)
      if (nested) return nested
    }
    if (row.config && Array.isArray(row.config.plugins)) {
      const nested = extractNativeAllowFromPlugins(row.config.plugins)
      if (nested) return nested
    }
  }
  return null
}

function collectDeclaredPackageNames(plugins, out = new Set()) {
  if (!Array.isArray(plugins)) return out
  for (const row of plugins) {
    if (!row || typeof row !== 'object' || row.disabled === true) continue
    if (typeof row.name === 'string' && row.name.trim()) out.add(row.name.trim())
    if (Array.isArray(row.config)) collectDeclaredPackageNames(row.config, out)
    if (row.config && Array.isArray(row.config.plugins)) collectDeclaredPackageNames(row.config.plugins, out)
  }
  return out
}

async function readPresetMeta(presetsService, presetId) {
  if (!presetsService || typeof presetsService.readDocument !== 'function' || !yamlParse) return { rootAllow: null, declaredPackages: null }
  try {
    const doc = await presetsService.readDocument(presetId)
    const plugins = yamlParse(doc?.content || '[]')
    return { rootAllow: extractNativeAllowFromPlugins(plugins), declaredPackages: collectDeclaredPackageNames(plugins) }
  } catch {
    return { rootAllow: null, declaredPackages: null }
  }
}

function pkgMatchesDeclared(packages, declaredPackages) {
  if (!declaredPackages || declaredPackages.size === 0) return true
  const list = packages instanceof Set ? [...packages] : (Array.isArray(packages) ? packages : (packages ? [packages] : []))
  if (list.length === 0) return false
  for (const pkg of list) {
    if (declaredPackages.has(pkg)) return true
    for (const d of declaredPackages) if (d.endsWith('/' + pkg) || pkg.endsWith('/' + d)) return true
  }
  return false
}

/** Normalize a loader entry module specifier to its npm package name (strips subpaths like /tools). */
export function packageNameFromModuleSpec(spec) {
  const s = String(spec || '').trim()
  if (!s || s.startsWith('cordis:') || s.startsWith('.') || s.startsWith('/') || s.startsWith('file:') || s.startsWith('node:')) return null
  if (s.startsWith('@')) {
    const parts = s.split('/')
    return parts.length >= 2 && parts[1] ? `${parts[0]}/${parts[1]}` : null
  }
  return s.split('/')[0] || null
}

/** Official loader idiom (dsh-typert-loader): entries with fiber created and not disabled are active plugins. */
function readActiveLoaderPackages(ctx) {
  const set = new Set()
  try {
    const loader = (typeof ctx.get === 'function' ? ctx.get('loader') : null) || ctx.loader
    for (const entry of loader?.entries?.() ?? []) {
      if (!entry || entry.fiber === undefined || entry.disabled) continue
      const pkg = packageNameFromModuleSpec(entry.options?.name)
      if (pkg) set.add(pkg)
    }
  } catch { /* ignore */ }
  return [...set].sort()
}

/** Resolve effective dsh-cua `agentPreset` config from active Loader entries (schema default is 'ptc'). */
function readCuaAgentPresetTarget(ctx) {
  try {
    const loader = (typeof ctx.get === 'function' ? ctx.get('loader') : null) || ctx.loader
    for (const entry of loader?.entries?.() ?? []) {
      if (!entry || entry.fiber === undefined || entry.disabled) continue
      if (packageNameFromModuleSpec(entry.options?.name) !== CUA_PACKAGE_NAME) continue
      const target = entry.options?.config?.agentPreset
      if (target === false) return false
      if (typeof target === 'string' && target.trim()) return target.trim()
      return 'ptc'
    }
  } catch { /* fall through */ }
  return 'ptc'
}

/** 'ptc' when the selected root is PtcToolRegistry (model entry is run_code only); else 'native' / 'unknown'. */
function detectPresetRootKind(toolsService, scopeKey) {
  try {
    if (typeof toolsService?.selectRoot === 'function') {
      const root = toolsService.selectRoot(scopeKey)
      if (root && root.constructor?.name === 'PtcToolRegistry') return 'ptc'
    }
  } catch { /* fall through */ }
  try {
    const all = toolsService.getAll(scopeKey)
    if (Array.isArray(all) && all.length === 1 && all[0]?.name === 'run_code') return 'ptc'
    return 'native'
  } catch { return 'unknown' }
}

function safeLayerValues(namedEntries) {
  try {
    if (namedEntries && typeof namedEntries.values === 'function') return [...namedEntries.values()]
  } catch { /* ignore */ }
  return []
}

/**
 * Preset candidate tool pool for catalog listing & pattern matching on a non-Agent preset scope.
 *
 * Why `tools.getAll(presetScopeKey)` alone is insufficient: tools like `web_search` / `web_fetch`
 * are wrapped by `addWhenRouteReady` in an `AgentToolRegistry` and attached via `ctx.tools.include(...)`.
 * AgentToolRegistry gates `getAll(agent)` on per-Agent async provider readiness, so on a preset
 * (non-Agent) ScopeKey it returns `[]` even though every session on that preset can offer them.
 * Official `AgentToolRegistry` contract: calling `source.getAll()` WITHOUT a scope argument returns
 * the full candidate list for catalogs/restrictions/tool-order.
 */
export function collectPresetCandidatePool(toolsService, scopeKey, rootAllow = null, declaredPackages = null, sourceMap = null) {
  if (!toolsService) return []
  const byName = new Map()
  let ownLayer = null
  let layers = []
  try {
    layers = toolsService.layers?.chainLayers?.(scopeKey) ?? []
    ownLayer = typeof toolsService.layers?.peek === 'function' ? toolsService.layers.peek(scopeKey) : (layers[layers.length - 1] ?? null)
  } catch { layers = [] }

  const ordered = [toolsService.layers?.global, ...layers].filter(Boolean)
  const layerAdmits = (layer, name, isOwn) => {
    if (isOwn) return true
    try { return typeof layer.admits === 'function' ? layer.admits(name) : true } catch { return true }
  }

  for (const layer of ordered) {
    const isOwn = ownLayer ? layer === ownLayer : layer === layers[layers.length - 1]
    for (const def of safeLayerValues(layer?.tools)) {
      if (def?.name && !EXCLUDED_POOL_NAMES.has(def.name) && layerAdmits(layer, def.name, isOwn)) byName.set(def.name, def)
    }
    let sources = []
    try { sources = layer?.includes && typeof layer.includes.values === 'function' ? [...layer.includes.values()] : [] } catch { sources = [] }
    for (const source of sources) {
      // Only AgentToolRegistry has per-Agent readiness gating that hides candidates on a preset
      // ScopeKey; its unscoped getAll() is the official catalog/restriction candidate view.
      // Other inclusions are already resolved per-scope by the root's getAll(scopeKey) below.
      const isAgentToolRegistry = source && (typeof AgentToolRegistryClass === 'function'
        ? source instanceof AgentToolRegistryClass
        : source?.constructor?.name === 'AgentToolRegistry')
      if (!isAgentToolRegistry) continue
      let candidates = []
      try { candidates = source.getAll() || [] } catch { candidates = [] } // NO scope arg = unscoped candidate view
      for (const def of candidates) {
        if (!def?.name || EXCLUDED_POOL_NAMES.has(def.name) || !layerAdmits(layer, def.name, isOwn)) continue
        // Only admit per-Agent gated candidates from plugin packages this preset explicitly declares
        // (avoids pulling global-chain AgentToolRegistry extras like team_task_* into minimal presets).
        if (declaredPackages && sourceMap?.byName) {
          const pkgs = sourceMap.byName.get(def.name)?.packages
          if (!pkgMatchesDeclared(pkgs, declaredPackages)) continue
        }
        byName.set(def.name, def)
      }
    }
  }

  // Root's own resolved view (honors preset root inclusion and native root registrations).
  for (const def of safeGetAll(toolsService, scopeKey, true)) {
    if (def?.name && !EXCLUDED_POOL_NAMES.has(def.name)) byName.set(def.name, def)
  }

  if (rootAllow) {
    const allowed = new Set(rootAllow)
    return [...byName.values()].filter((d) => allowed.has(d.name))
  }
  return [...byName.values()]
}

/**
 * Robust non-throwing preset tool resolver for runtime pool snapshots.
 */
export function readPresetToolsDetailed(toolsService, scopeKey, rootAllow = null) {
  const defs = collectPresetCandidatePool(toolsService, scopeKey, rootAllow)
  return { defs, diag: { via: 'candidate-pool', count: defs.length } }
}

/**
 * Read-only catalog per Preset via acquireScope (works for presets with 0 live sessions),
 * plus static tool definitions of unactivated plugins (for pre-closing unknown/unloaded tools).
 */
export async function collectToolCatalog(ctx, options = {}) {
  const sourceMap = options.sourceMap || collectSourcePackageMap(options)
  const toolsService = ctx.get('tools')
  const presetsService = ctx.get('agentPresets')
  const presets = []
  const presetNames = {}
  const presetTools = {}
  const presetDiagnostics = {}
  const presetEnabledPackages = {}
  const presetRootKinds = {}
  const presetRootAllows = {}
  const activeLoaderPackages = readActiveLoaderPackages(ctx)
  const cuaEnabled = activeLoaderPackages.includes(CUA_PACKAGE_NAME)
  const cuaAgentPreset = readCuaAgentPresetTarget(ctx)
  const cuaRestrictable = isCuaRestrictableHost(ctx)
  const sdkOpts = readPtcSdkOptions(ctx)
  const cuaDefsByName = collectCanonicalCuaDefs(ctx, toolsService, scopeApiModule)
  let scannedScopePresets = 0
  const liveAgents = ctx.get('agents')?.list?.() ?? []

  const agentScopeKey = (ag) => {
    try {
      const k = scopeApiModule?.scopeOf?.(ag.ctx)
      return k !== undefined ? k : ag
    } catch { return ag }
  }

  if (presetsService && typeof presetsService.list === 'function') {
    let declared = []
    try { declared = await presetsService.list() } catch { declared = [] }
    for (const p of declared) {
      if (!p?.id) continue
      presets.push({ id: p.id, name: p.name || '', description: p.description || '', broken: Boolean(p.broken) })
      presetNames[p.id] = p.name || ''
      presetEnabledPackages[p.id] = []
    }
  }

  if (toolsService) {
    for (const preset of presets) {
      if (!presetsService || typeof presetsService.acquireScope !== 'function') {
        const fallbackDefs = safeGetAll(toolsService, undefined, false)
          .filter((d) => d?.name && !EXCLUDED_POOL_NAMES.has(d.name))
          .map((d) => toCatalogItem(d, sourceMap, cuaRestrictable, sdkOpts))
        presetTools[preset.id] = fallbackDefs
        presetRootKinds[preset.id] = detectPresetRootKind(toolsService, undefined)
        presetRootAllows[preset.id] = null
        presetDiagnostics[preset.id] = { via: 'unscoped-no-acquire', count: fallbackDefs.length }
        continue
      }
      const presetMeta = await readPresetMeta(presetsService, preset.id)
      if (presetMeta.declaredPackages) {
        const pkgs = new Set()
        for (const d of presetMeta.declaredPackages) { const p = packageNameFromModuleSpec(d); if (p) pkgs.add(p) }
        presetEnabledPackages[preset.id] = [...pkgs].sort()
      }
      const rootAllow = presetMeta.rootAllow
      presetRootAllows[preset.id] = rootAllow
      let lease
      try {
        lease = await presetsService.acquireScope(preset.id)
      } catch (error) {
        const msg = String(error?.message || error)
        presetTools[preset.id] = []
        presetRootKinds[preset.id] = 'unknown'
        presetDiagnostics[preset.id] = { via: 'acquire-failed', count: 0, acquireError: msg, broken: preset.broken }
        continue
      }
      try {
        presetRootKinds[preset.id] = detectPresetRootKind(toolsService, lease.key)
        const map = new Map()
        for (const def of collectPresetCandidatePool(toolsService, lease.key, rootAllow, presetMeta.declaredPackages, sourceMap)) {
          if (def?.name && !EXCLUDED_POOL_NAMES.has(def.name)) map.set(def.name, toCatalogItem(def, sourceMap, cuaRestrictable, sdkOpts))
        }
        // Merge live sessions on this preset (their async per-Agent web tools are already active there).
        for (const ag of liveAgents) {
          let agPreset = null
          try { agPreset = presetsService.composedPreset?.(ag.ctx) ?? null } catch { agPreset = null }
          if (agPreset !== preset.id) continue
          for (const def of safeGetAll(toolsService, agentScopeKey(ag), true)) {
            if (def?.name && !EXCLUDED_POOL_NAMES.has(def.name) && !map.has(def.name)) map.set(def.name, toCatalogItem(def, sourceMap, cuaRestrictable, sdkOpts))
          }
        }
        // DSH >= 0.4.1: CUA tools are mounted on the preset's own layer by `tool-cua` (or legacy
        // provider agentPreset:false). Read that exact layer so presets without `tool-cua` get
        // no CUA row and presets with it show the real exposed tool and live schema.
        // Legacy DSH <= 0.4.0: CUA lived on each Agent's own layer, inject heuristic canonical entry.
        let mountedCuaNames = []
        if (cuaRestrictable) {
          const ownCuaDefs = collectOwnLayerCuaDefs(toolsService, lease.key)
          observeLiveCuaDefs(ownCuaDefs)
          for (const cuaDef of ownCuaDefs) {
            if (!cuaDef?.name) continue
            if (Array.isArray(rootAllow) && !rootAllow.includes(cuaDef.name)) continue
            map.set(cuaDef.name, toCatalogItem(cuaDef, sourceMap, true, sdkOpts))
            mountedCuaNames.push(cuaDef.name)
          }
        } else {
          const cuaToolName = resolvePresetCuaToolName(preset.id, {
            agentPresetTarget: cuaAgentPreset,
            rootAllow,
            enabled: cuaEnabled,
          })
          const cuaDef = cuaDefsByName.get(cuaToolName)
          if (cuaDef) { map.set(cuaToolName, toCatalogItem(cuaDef, sourceMap, false, sdkOpts)); mountedCuaNames = [cuaToolName] }
        }
        presetTools[preset.id] = [...map.values()].sort((a, b) => a.name.localeCompare(b.name))
        presetDiagnostics[preset.id] = {
          count: presetTools[preset.id].length,
          rootAllow: rootAllow ? rootAllow.length : null,
          cuaTools: mountedCuaNames,
        }
        scannedScopePresets++
      } finally {
        try { await lease[Symbol.asyncDispose]?.() } catch { /* already disposed */ }
      }
    }

    // Union across presets + unscoped root, enriched with static definitions from unactivated plugins.
    const unionMap = new Map()
    for (const def of safeGetAll(toolsService, undefined, false)) {
      if (!def?.name || EXCLUDED_POOL_NAMES.has(def.name)) continue
      if (!unionMap.has(def.name)) unionMap.set(def.name, toCatalogItem(def, sourceMap, cuaRestrictable, sdkOpts))
    }
    for (const list of Object.values(presetTools)) {
      for (const item of list) if (!unionMap.has(item.name)) unionMap.set(item.name, item)
    }
    if (cuaRestrictable) {
      for (const [name, snap] of cuaDefsByName) {
        if (!unionMap.has(name) && Object.values(presetTools).some((list) => list.some((r) => r.name === name))) {
          unionMap.set(name, toCatalogItem(snap, sourceMap, true, sdkOpts))
        }
      }
    }
    const allTools = [...unionMap.values()]
    const seen = new Set(allTools.map((t) => t.name))
    const staticOnly = []
    for (const [toolName, src] of sourceMap.byName) {
      if (seen.has(toolName)) continue
      if (cuaRestrictable && CUA_HOST_TOOL_NAMES.has(toolName)) continue
      staticOnly.push({
        name: toolName,
        description: src.description,
        tokens: Math.max(1, Math.ceil((toolName.length + src.description.length) / 4)),
        packages: [...src.packages].sort(),
        inRuntime: false,
      })
    }
    staticOnly.sort((a, b) => a.name.localeCompare(b.name))

    return {
      ok: true,
      presets,
      presetNames,
      presetTools,
      presetDiagnostics,
      presetRootKinds,
      presetRootAllows,
      cuaAgentPreset,
      cuaRestrictable,
      allTools,
      staticOnly,
      packageMeta: options.packageMeta || readPackageMeta(sourceMap.pkgDirs),
      activeLoaderPackages,
      presetEnabledPackages,
      agentCount: ctx.get('agents')?.list?.().length ?? 0,
      presetCount: presets.length,
      scannedScopePresets,
      scannedPackages: sourceMap.scannedPackages,
      sectionOwnerCount: sourceMap.sectionTools.size,
      fetchedAt: Date.now(),
    }
  }

  return {
    ok: true, presets, presetNames, presetTools, presetRootKinds, presetRootAllows, cuaAgentPreset, cuaRestrictable, allTools: [], staticOnly: [], packageMeta: options.packageMeta || readPackageMeta(sourceMap.pkgDirs), activeLoaderPackages, presetEnabledPackages,
    agentCount: 0, presetCount: presets.length, scannedScopePresets: 0,
    scannedPackages: sourceMap.scannedPackages, sectionOwnerCount: sourceMap.sectionTools.size, fetchedAt: Date.now(),
  }
}

/** Read visible section definitions (name -> order) for a scope from systemPrompt layers (read-only). */
function readVisibleSections(systemPrompt, scopeKey) {
  const map = new Map()
  try {
    const merged = systemPrompt?.layers?.merge?.(scopeKey, (layer) => layer.sections)
    if (merged && typeof merged.forEach === 'function') {
      merged.forEach((regs, name) => {
        if (!Array.isArray(regs)) return
        for (let i = regs.length - 1; i >= 0; i--) {
          const reg = regs[i]
          if (reg && reg.disposedAt === undefined && reg.definition) {
            const order = Number(reg.definition.order)
            map.set(name, Number.isFinite(order) ? order : 0)
            break
          }
        }
      })
      return map
    }
  } catch {
    // fallback below
  }
  try {
    const globalSections = systemPrompt?.layers?.global?.sections
    if (globalSections && typeof globalSections.forEach === 'function') {
      globalSections.forEach((regs, name) => {
        if (!Array.isArray(regs)) return
        for (let i = regs.length - 1; i >= 0; i--) {
          const reg = regs[i]
          if (reg && reg.disposedAt === undefined && reg.definition) {
            const order = Number(reg.definition.order)
            map.set(name, Number.isFinite(order) ? order : 0)
            break
          }
        }
      })
    }
  } catch { /* ignore */ }
  return map
}

/** Guard-side check blocks direct calls to folded on-demand tools and points to load_tools. */
function guardDenialReason(toolName, cs) {
  if (!toolName || toolName === 'run_code' || EXCLUDED_POOL_NAMES.has(toolName)) return undefined
  const info = cs.reasonMap.get(toolName)
  if (info) {
    if (info.kind === 'global' || info.kind === 'presetDisabled') {
      return `工具 ${toolName} 已被当前工具策略关闭，请勿尝试调用或反复重试。`
    }
    if (info.kind === 'ondemandFolded') {
      return `工具 ${toolName} 是按需（懒加载）工具，当前会话尚未加载其完整参数说明。请先调用 ${TOOL_LOADER_NAME}({ names: [${JSON.stringify(toolName)}] })（若还需要其他按需工具可一并放入 names 数组），从下一个步骤起即可直接调用 ${toolName}。`
    }
  }
  return undefined
}

function authRejection(request, connection) {
  if (!connection) return 503
  if (typeof connection.admit === 'function') {
    try {
      const admission = connection.admit(request)
      if (admission && typeof admission === 'object' && 'rejection' in admission) return admission.rejection ?? undefined
      if (admission && typeof admission === 'object' && 'peer' in admission) return undefined
      return 503
    } catch {
      return 503
    }
  }
  if (typeof connection.requestRejection === 'function') {
    try { return connection.requestRejection(request) ?? undefined } catch { return 503 }
  }
  return 503
}

function writeJson(res, status, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  })
  res.end(body)
}

export function createPolicyEngine(ctx, options = {}) {
  const scopeApi = options.scopeApi || scopeApiModule
  let sourceMap = options.sourceMap || collectSourcePackageMap(options)
  const toolsService = ctx.get('tools')
  const cuaRestrictable = isCuaRestrictableHost(ctx)
  const systemPrompt = ctx.get('systemPrompt')
  const presetsService = ctx.get('agentPresets')
  let disposed = false
  const states = new Map() // agent -> AgentState
  const poolNamesByPreset = new Map() // presetId -> Set(toolName)
  const poolDefsByPreset = new Map() // presetId -> Map(toolName, def)
  const presetRootAllowByPreset = new Map() // presetId -> string[] | null
  const runtimeNameSet = new Set()
  for (const def of safeGetAll(toolsService, undefined, false)) if (def?.name) runtimeNameSet.add(def.name)

  const readConfig = () => {
    const cfg = options.config ?? {}
    const denyRaw = unwrapVolatile(cfg.deny)
    const deny = Array.isArray(denyRaw)
      ? [...new Set(denyRaw.map((x) => String(x ?? '').trim()).filter((x) => isRestrictableTool(x, cuaRestrictable)))]
      : DEFAULT_DENY
    const presetsRaw = unwrapVolatile(cfg.presets)
    const presets = presetsRaw && typeof presetsRaw === 'object' && !Array.isArray(presetsRaw) ? presetsRaw : {}
    return { deny, presets }
  }

  const getAgentPresetId = (agent) => {
    try {
      const p = presetsService?.composedPreset?.(agent.ctx)
      if (typeof p === 'string' && p) return p
    } catch { /* fallback */ }
    try {
      const events = readSessionEvents(agent.session)
      for (let i = events.length - 1; i >= 0; i--) {
        if (events[i]?.type === 'agent-preset/selected' && events[i]?.data?.agentPreset) {
          return String(events[i].data.agentPreset)
        }
      }
    } catch { /* ignore */ }
    try {
      const metaPreset = agent.session?.header?.agentPreset ?? agent.session?.meta?.agentPreset
      if (typeof metaPreset === 'string' && metaPreset) return metaPreset
    } catch { /* ignore */ }
    return ''
  }

  const refreshPoolForPreset = async (presetId) => {
    if (!presetId || !toolsService) return
    if (presetsService && typeof presetsService.acquireScope === 'function') {
      let lease
      try { lease = await presetsService.acquireScope(presetId) } catch { lease = null }
      if (lease) {
        try {
          const presetMeta = await readPresetMeta(presetsService, presetId)
          presetRootAllowByPreset.set(presetId, presetMeta.rootAllow ?? null)
          const defs = collectPresetCandidatePool(toolsService, lease.key, presetMeta.rootAllow, presetMeta.declaredPackages, sourceMap)
          const defMap = new Map()
          for (const d of defs) if (d?.name) defMap.set(d.name, d)
          if (cuaRestrictable) {
            const ownCuaDefs = collectOwnLayerCuaDefs(toolsService, lease.key)
            observeLiveCuaDefs(ownCuaDefs)
            for (const cuaDef of ownCuaDefs) {
              if (!cuaDef?.name) continue
              if (Array.isArray(presetMeta.rootAllow) && !presetMeta.rootAllow.includes(cuaDef.name)) continue
              defMap.set(cuaDef.name, cuaDef)
            }
          } else {
            const cuaToolName = resolvePresetCuaToolName(presetId, {
              agentPresetTarget: readCuaAgentPresetTarget(ctx),
              rootAllow: presetMeta.rootAllow,
              enabled: readActiveLoaderPackages(ctx).includes(CUA_PACKAGE_NAME),
            })
            const cuaDef = collectCanonicalCuaDefs(ctx, toolsService, scopeApi).get(cuaToolName)
            if (cuaDef) defMap.set(cuaToolName, cuaDef)
          }
          poolDefsByPreset.set(presetId, defMap)
          poolNamesByPreset.set(presetId, new Set(defMap.keys()))
          for (const n of defMap.keys()) runtimeNameSet.add(n)
          return
        } finally {
          try { await lease[Symbol.asyncDispose]?.() } catch { /* ignore */ }
        }
      }
    }
  }

  const refreshAllPools = async () => {
    for (const n of safeGetAll(toolsService, undefined, false).map((d) => d?.name).filter(Boolean)) runtimeNameSet.add(n)
    if (presetsService && typeof presetsService.list === 'function') {
      let list = []
      try { list = await presetsService.list() } catch { list = [] }
      for (const p of list) if (p?.id) await refreshPoolForPreset(p.id)
    }
  }

  const scopeKeyOf = (agent) => {
    try {
      const k = scopeApi?.scopeOf && agent?.ctx ? scopeApi.scopeOf(agent.ctx) : undefined
      return k !== undefined ? k : agent
    } catch {
      return agent
    }
  }

  const resolveTargetSections = (st, cs, presetPoolSet) => {
    if (!systemPrompt) return []
    const visible = readVisibleSections(systemPrompt, st.scopeKey)
    const target = []
    for (const [secName, order] of visible) {
      if (secName === CUA_PROMPT_SECTION_NAME) {
        // Blank CUA prompt guidance/skill-hint section only when every CUA tool exposed by this
        // preset is currently hidden (off / blacklisted / folded on-demand).
        const cuaOwners = [...CUA_HOST_TOOL_NAMES].filter((t) => (presetPoolSet.size > 0 ? presetPoolSet.has(t) : runtimeNameSet.has(t)))
        if (cuaOwners.length > 0 && cuaOwners.every((t) => cs.hidden.has(t))) {
          target.push({ name: secName, order })
        }
        continue
      }
      if (!secName.startsWith('tool:') && !secName.startsWith('mcp:')) continue
      let owners = []
      if (secName.startsWith('tool:')) {
        const mapped = sourceMap.sectionTools.get(secName)
        if (mapped) owners = [...mapped]
        else {
          const suffix = secName.slice(5)
          if (runtimeNameSet.has(suffix) || presetPoolSet.has(suffix)) owners = [suffix]
        }
      } else {
        const server = secName.slice(4)
        if (!server) continue
        const prefix = `mcp__${server}__`
        for (const t of runtimeNameSet) if (t.startsWith(prefix)) owners.push(t)
        for (const t of presetPoolSet) if (t.startsWith(prefix)) owners.push(t)
        owners = [...new Set(owners)]
      }
      const considered = owners.filter((t) => presetPoolSet.size > 0 ? presetPoolSet.has(t) : runtimeNameSet.has(t))
      if (considered.length > 0 && considered.every((t) => cs.hidden.has(t))) {
        target.push({ name: secName, order })
      }
    }
    return target.sort((a, b) => a.name.localeCompare(b.name))
  }

  const disposeDisposers = (st, includeLoader = true) => {
    const d = st.disposers
    for (const fn of d.sections) { try { fn() } catch { /* ignore */ } }
    if (includeLoader && st.toolLoaderSlot?.disposer) { try { st.toolLoaderSlot.disposer() } catch { /* ignore */ } }
    if (includeLoader) st.toolLoaderSlot = { disposer: null, def: null, odKey: '', warned: false }
    if (d.guard) { try { d.guard() } catch { /* ignore */ } }
    if (d.restrict) { try { d.restrict() } catch { /* ignore */ } }
    st.disposers = { restrict: null, guard: null, sections: [] }
  }

  /** True only when our exact registered load_tools definition is still resolvable in this agent's scope chain. */
  const isOurLoaderLive = (st, def) => {
    if (!st.toolLoaderSlot?.disposer || !def) return false
    try {
      if (typeof toolsService?.getRegistration === 'function') {
        return toolsService.getRegistration(TOOL_LOADER_NAME, st.scopeKey) === def
      }
      return safeGetAll(toolsService, st.agent, true).includes(def)
    } catch {
      // Transient composition/read failure: keep the disposer we already hold rather than thrashing.
      return true
    }
  }

  const pkgShortLabel = (pkg) => String(pkg || '').replace(/^@deepseek-ai\//, '') || '其他工具'

  const lookupToolDef = (st, name) => {
    const fromPool = st.presetId ? poolDefsByPreset.get(st.presetId)?.get(name) : undefined
    if (fromPool) return fromPool
    const fromLive = st.liveDefs?.get(name)
    if (fromLive) return fromLive
    try {
      const layers = toolsService?.layers?.chainLayers?.(st.scopeKey) ?? []
      for (const layer of [...layers].reverse()) {
        for (const v of safeLayerValues(layer?.tools)) {
          const def = v?.definition ?? v
          if (def?.name === name) return def
        }
        let sources = []
        try { sources = layer?.includes && typeof layer.includes.values === 'function' ? [...layer.includes.values()] : [] } catch { sources = [] }
        for (const source of sources) {
          try {
            for (const def of source?.getAll?.() || []) if (def?.name === name) return def
          } catch { /* ignore */ }
        }
      }
    } catch { /* ignore */ }
    return null
  }

  const toolDescRaw = (st, toolName) => {
    const def = lookupToolDef(st, toolName)
    return def?.description || st.descriptions.get(toolName) || sourceMap.byName.get(toolName)?.description || ''
  }

  const oneLineSummary = (st, toolName) => {
    return summarizeToolDescription(toolDescRaw(st, toolName))
  }

  /**
   * Stable description (independent of per-session unlock state, so unlocking never
   * churns the load_tools schema or invalidates KV cache).
   * Lists exact tool names + short one-line capability summary grouped by plugin package.
   */
  const buildLoadToolsDescription = (st, ondemandList, ptcMode = false) => {
    const byPkg = new Map()
    for (const name of [...ondemandList].sort()) {
      const pkgs = sourceMap.byName.get(name)?.packages
      const pkgArr = pkgs instanceof Set ? [...pkgs].sort() : (Array.isArray(pkgs) ? [...pkgs].sort() : [])
      const label = pkgArr.length > 0 ? pkgShortLabel(pkgArr[0]) : '其他工具'
      if (!byPkg.has(label)) byPkg.set(label, [])
      byPkg.get(label).push(name)
    }
    const lines = [
      '加载按需（懒加载）工具。当前预设把一部分工具设为按需加载：它们的功能完整可用，但完整参数 schema 平时收起以节省上下文，因此暂时不在你的工具列表中。',
      '使用规则：',
      `1. 下方【按需工具目录】按插件列出了全部按需工具（格式：工具名：功能简介，摘自工具描述）。当你判断任务需要其中某项能力、而该工具又不在你当前的工具列表中时，先用本工具加载，不要凭印象猜它的参数。`,
      ptcMode
        ? `2. 当前为 PTC 模式：请在 run_code 程序里用 await tools.${TOOL_LOADER_NAME}({ names: ["工具名1", "工具名2"] }) 调用本工具，并用 inspect(...) 查看它返回的完整描述与参数 JSON Schema。names 填目录中的精确工具名；一次只加载你接下来真正要用的，不要整批盲载。`
        : `2. 调用格式：${TOOL_LOADER_NAME}({ names: ["工具名1", "工具名2"] })。names 填目录中的精确工具名；一次可以传入多个本次任务需要的工具，但只加载你接下来真正要用的，不要整批盲载。`,
      ptcMode
        ? '3. 加载成功后：从下一个模型步骤起，这些工具加入 run_code 中可调用的 tools.* 列表（PTC 下模型直接函数声明仍只有 run_code，不新增独立函数声明）。本会话内已加载的工具持续有效（上下文压缩后也保持），切勿重复加载。'
        : '3. 加载成功后：本工具的返回结果会直接给出完整描述与参数 JSON Schema；同时这些工具从下一个模型步骤起加入你的工具列表，可按原名直接调用。本会话内已加载的工具持续有效（上下文压缩后也保持），切勿重复加载。',
      '',
      ptcMode
        ? `【按需工具目录】（共 ${ondemandList.length} 个；已在 run_code 的 tools.* 列表中出现的说明已加载，直接调用即可）`
        : `【按需工具目录】（共 ${ondemandList.length} 个；已在你的工具列表中出现的工具说明已加载，直接调用即可）`,
    ]
    for (const [label, names] of [...byPkg.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
      lines.push(`▪ ${label}`)
      for (const n of names) {
        const sd = oneLineSummary(st, n)
        lines.push(`  - ${n}${sd ? `：${sd}` : ''}`)
      }
    }
    return lines.join('\n')
  }

  const applyAgent = (st) => {
    if (disposed) return
    const cfg = readConfig()
    if (!st.presetResolved || st.presetId === '') st.presetId = getAgentPresetId(st.agent)
    st.presetResolved = true
    const rawPolicy = st.presetId ? cfg.presets[st.presetId] : undefined
    const presetPoolArr = [...(poolNamesByPreset.get(st.presetId) ?? [])]
    if (st.presetId && !presetRootAllowByPreset.has(st.presetId) && !st.rootAllowFetching) {
      st.rootAllowFetching = true
      void Promise.resolve(refreshPoolForPreset(st.presetId)).finally(() => { st.rootAllowFetching = false })
    }
    const rootAllow = presetRootAllowByPreset.get(st.presetId) ?? null
    st.policyRootAllow = rootAllow
    const policyNorm = filterPolicyByRootAllow(normalizePresetPolicy(rawPolicy, presetPoolArr, cuaRestrictable), rootAllow, TOOL_LOADER_NAME, cuaRestrictable)

    const events = readSessionEvents(st.agent.session)
    const foldSig = `${events.length}:${events[events.length - 1]?.seq ?? 0}:${JSON.stringify(policyNorm)}`
    if (st.foldSig !== foldSig) {
      st.foldCache = foldExposureFromEvents(events, cuaRestrictable)
      st.foldSig = foldSig
      // Expire optimistic entries once committed in log or older than 60s.
      const now = Date.now()
      for (const [name, ts] of st.optimisticUnlocked) {
        if (st.foldCache.unlocked.has(name) || now - ts > 60_000) st.optimisticUnlocked.delete(name)
      }
    }

    const effectiveUnlocked = new Set([...(st.foldCache?.unlocked ?? []), ...st.optimisticUnlocked.keys()])
    const cs = computePolicyState({
      globalDeny: cfg.deny,
      policy: policyNorm,
      presetToolNames: presetPoolArr,
      unlockedTools: effectiveUnlocked,
      cuaRestrictable,
    })
    const presetPoolSet = new Set(presetPoolArr)
    const targetSections = cs.hiddenList.length > 0
      ? resolveTargetSections(st, cs, presetPoolSet)
      : []

    st.cs = cs
    st.policyNorm = policyNorm
    const ptcMode = detectPresetRootKind(toolsService, st.scopeKey) === 'ptc'

    const sig = JSON.stringify({
      p: st.presetId,
      h: cs.hiddenList,
      od: cs.ondemandList,
      secs: targetSections.map((s) => s.name),
      ptc: ptcMode,
    })
    const agentTools = st.agent.ctx?.tools
    const agentSp = st.agent.ctx?.systemPrompt

    // Restrict/guard/section masks rebuild only when their own inputs change.
    if (!st.initialized || st.sig !== sig) {
      st.sig = sig
      st.initialized = true
      disposeDisposers(st, false)

      if (cs.hiddenList.length > 0 && agentTools?.restrict) {
        try {
          st.disposers.restrict = agentTools.restrict({ deny: cs.hiddenList })
        } catch (error) {
          ctx.logger?.warn?.(`tool-policy: restrict failed for ${st.agent?.id}: ${String(error?.message || error)}`)
        }
      }

      if (agentTools?.guard) {
        try {
          st.disposers.guard = agentTools.guard((exec) => guardDenialReason(exec?.name, st.cs ?? cs))
        } catch (error) {
          ctx.logger?.warn?.(`tool-policy: guard failed for ${st.agent?.id}: ${String(error?.message || error)}`)
        }
      }

      if (agentSp?.section && targetSections.length > 0) {
        for (const item of targetSections) {
          try {
            st.disposers.sections.push(agentSp.section({
              name: item.name,
              order: item.order,
              text: '',
              interpolate: false,
            }))
          } catch (error) {
            ctx.logger?.warn?.(`tool-policy: section override failed for ${item.name}: ${String(error?.message || error)}`)
          }
        }
      }
    }

    // Self-healing loader lifecycle: never treat a failed or missing registration as cached-complete.
    reconcileLoadTools(st.toolLoaderSlot, {
      enabled: Boolean(cs.ondemandList.length > 0 && agentTools?.register),
      odKey: cs.ondemandList.join('\u0000') + '\u0001' + (ptcMode ? 'ptc' : 'native'),
      isLive: (def) => isOurLoaderLive(st, def),
      register: (def) => agentTools.register(def),
      onError: (error) => {
        ctx.logger?.warn?.(`tool-policy: failed to register ${TOOL_LOADER_NAME} for ${st.agent?.id} (will retry on next update): ${String(error?.message || error)}`)
      },
      buildDef: () => {
        const description = buildLoadToolsDescription(st, cs.ondemandList, ptcMode)
        const spec = {
            name: TOOL_LOADER_NAME,
            host: 'independent',
            description,
            parameters: {
              names: {
                type: 'array',
                items: { type: 'string' },
                description: `要从【按需工具目录】加载的工具名数组（精确名称），例如 ["web_search", "web_fetch"]。一次可传多个，只传本次需要的。`,
              },
            },
            output: {
              schema: { type: 'string' },
              render: (_args, value) => [{ type: 'text', text: String(value) }],
            },
            execute: async (args) => {
              if (disposed) return '工具策略插件已停用。'
              const curCs = st.cs ?? cs
              const requested = uniqueStrings(args?.names)
              if (requested.length === 0) {
                const pending = curCs.ondemandList.filter((n) => !curCs.unlockedSet.has(n))
                const lines = pending.slice(0, 60).map((n) => `- ${n}：${oneLineSummary(st, n)}`).join('\n')
                return pending.length === 0
                  ? '当前所有按需工具均已在会话中加载，直接按工具名调用即可。'
                  : `当前有 ${pending.length} 个未加载的按需工具。请传 names 指定要加载的工具名（一次可传多个）：\n${lines}`
              }
              const wasUnlocked = curCs.unlockedSet
              const ondemandSet = curCs.ondemandSet
              const runtimeVisible = new Set(safeGetAll(toolsService, st.agent, true).map((d) => d?.name).filter(Boolean))
              const loadedNow = []
              const alreadyLoaded = []
              const alreadyAlways = []
              const deniedList = []
              const hostBoundList = []
              const whitelistBlockedList = []
              const notFound = []
              const rootAllow = st.policyRootAllow ?? null

              for (const n of requested) {
                if (!isRestrictableTool(n, cuaRestrictable)) { hostBoundList.push(n); continue }
                if (Array.isArray(rootAllow) && !rootAllow.includes(n)) { whitelistBlockedList.push(n); continue }
                if (curCs.globalSet.has(n) || curCs.presetDisabled.has(n)) { deniedList.push(n); continue }
                if (ondemandSet.has(n)) {
                  if (wasUnlocked.has(n)) alreadyLoaded.push(n)
                  else { st.optimisticUnlocked.set(n, Date.now()); loadedNow.push(n) }
                  continue
                }
                if (runtimeVisible.has(n)) alreadyAlways.push(n)
                else notFound.push(n)
              }

              if (loadedNow.length > 0) applyAgent(st)

              const out = []
              if (loadedNow.length > 0) {
                out.push(`✅ 已加载 ${loadedNow.length} 个按需工具：${loadedNow.join(', ')}。`)
                out.push(ptcMode
                  ? '从下一个模型步骤起，可在 run_code 程序里用 await tools.<工具名>(args) 调用它们（PTC 下直接函数声明仍只有 run_code；本会话持续有效，无需再次 load_tools）。以下参数 JSON Schema 可直接用于构造参数：'
                  : '从下一个模型步骤起它们已在你的工具列表中，可直接按原名调用（本会话持续有效，无需再次 load_tools）。以下参数 JSON Schema 也可直接用于构造调用：')
                for (const n of loadedNow) {
                  const def = lookupToolDef(st, n)
                  const desc = String(def?.description || sourceMap.byName.get(n)?.description || '').trim()
                  let paramsJson = '{}'
                  try { paramsJson = JSON.stringify(def?.parameters ?? {}) || '{}' } catch { paramsJson = '{}' }
                  out.push(`\n### ${n}`)
                  if (desc) out.push(`描述：${desc}`)
                  out.push(`参数 JSON Schema：${paramsJson}`)
                }
              }
              if (alreadyLoaded.length > 0) out.push(ptcMode
                ? `\n已处于加载状态，可直接在 run_code 中用 tools.工具名(...) 调用（无需重复加载）：${alreadyLoaded.join(', ')}`
                : `\n已处于加载状态、直接调用即可（无需重复加载）：${alreadyLoaded.join(', ')}`)
              if (alreadyAlways.length > 0) out.push(ptcMode
                ? `\n以下是常驻工具，可直接在 run_code 中用 tools.工具名(...) 调用、无需加载：${alreadyAlways.join(', ')}`
                : `\n以下是常驻工具，已在你的工具列表中，无需加载、请直接按原名调用：${alreadyAlways.join(', ')}`)
              if (deniedList.length > 0) out.push(`\n已被策略关闭或全局黑名单封禁、无法加载：${deniedList.join(', ')}`)
              if (hostBoundList.length > 0) out.push(`\n以下工具为框架保留入口（如 PTC 的 run_code），不支持按需懒加载：${hostBoundList.join(', ')}`)
              if (whitelistBlockedList.length > 0) out.push(`\n以下工具不在本预设的 root 白名单中，本预设无法通过策略开放（需调整预设 tool-registry-native 的 allow 配置）：${whitelistBlockedList.join(', ')}`)
              if (notFound.length > 0) {
                const sample = curCs.ondemandList.slice(0, 20).join(', ')
                out.push(`\n未找到名为按需工具：${notFound.join(', ')}。names 必须填写【按需工具目录】中的精确工具名。可选示例：${sample}`)
              }
              return out.join('\n')
            },
          }
        return typeof defineTool === 'function' ? defineTool(spec) : buildPlainToolDefinition(spec)
      },
    })
  }

  const disposeState = (agent) => {
    const st = states.get(agent)
    if (!st) return
    states.delete(agent)
    disposeDisposers(st)
    for (const fn of st.cleanups) { try { fn() } catch { /* ignore */ } }
  }

  const ensureAgent = (agent, presetIdHint) => {
    if (disposed || !agent?.ctx) return null
    let st = states.get(agent)
    if (!st) {
      st = {
        agent,
        scopeKey: scopeKeyOf(agent),
        presetId: presetIdHint || getAgentPresetId(agent),
        presetResolved: Boolean(presetIdHint),
        unlocked: new Set(),
        optimisticUnlocked: new Map(),
        foldSig: '',
        foldCache: null,
        descriptions: new Map(),
        liveDefs: new Map(),
        disposers: { restrict: null, guard: null, sections: [] },
        toolLoaderSlot: { disposer: null, def: null, odKey: '', warned: false },
        cleanups: [],
        initialized: false,
        sig: '',
      }
      for (const def of safeGetAll(toolsService, agent, true)) {
        if (def?.name) {
          st.descriptions.set(def.name, typeof def.description === 'string' ? def.description : '')
          st.liveDefs.set(def.name, def)
        }
      }
      states.set(agent, st)
      try {
        const offSession = agent.ctx.on('session/event', (session, event) => {
          if (agent.session && session !== agent.session) return
          if (!event) return
          // Tool results commit to session.log BEFORE observers run (verified in dsh-session-store).
          applyAgent(st)
        })
        if (typeof offSession === 'function') st.cleanups.push(offSession)
      } catch { /* session listener optional */ }
      try {
        // Filter hidden tool summary lines out of shared prompt sections (e.g. free-search:engines)
        // via the host's official system-prompt/assemble waterfall. Reads st.cs live so load_tools
        // unlocks (or policy changes) restore/refresh lines on the very next model step.
        const offPromptFilter = agent.ctx.on('system-prompt/assemble', async (_assembly, _context, next) => {
          const nextAssembly = await next()
          try {
            return filterPromptPresentationSections(nextAssembly, st.cs?.hidden).result
          } catch {
            return nextAssembly
          }
        })
        if (typeof offPromptFilter === 'function') st.cleanups.push(offPromptFilter)
      } catch { /* prompt waterfall listener optional */ }
      applyAgent(st)
      if (st.presetId) {
        void refreshPoolForPreset(st.presetId).then(() => { if (states.has(agent)) applyAgent(st) })
      }
    } else {
      if (presetIdHint && presetIdHint !== st.presetId) {
        st.presetId = presetIdHint
        void refreshPoolForPreset(st.presetId).then(() => { if (states.has(agent)) applyAgent(st) })
      } else {
        applyAgent(st)
      }
    }
    return st
  }

  const applyAll = () => {
    for (const agent of ctx.get('agents')?.list?.() ?? []) ensureAgent(agent)
    for (const st of states.values()) applyAgent(st)
  }

  // Initial attach
  for (const agent of ctx.get('agents')?.list?.() ?? []) ensureAgent(agent)
  void refreshAllPools().then(() => { if (!disposed) applyAll() })

  const offCreated = ctx.on('agent/created', ({ agent } = {}) => {
    if (agent) ensureAgent(agent)
    return undefined
  }, { global: true })
  const offDisposed = ctx.on('agent/disposed', ({ agent } = {}) => {
    if (agent) disposeState(agent)
  }, { global: true })
  const offPreset = ctx.on('agent-preset/selected', (sessionId, presetId) => {
    for (const st of states.values()) {
      if (!sessionId || st.agent?.session?.id === sessionId || st.agent?.id === sessionId) {
        st.presetId = typeof presetId === 'string' && presetId ? presetId : getAgentPresetId(st.agent)
        st.presetResolved = Boolean(st.presetId)
        if (st.presetId) void refreshPoolForPreset(st.presetId).then(() => { if (states.has(st.agent)) applyAgent(st) })
        applyAgent(st)
      }
    }
  })
  const offVolatile = ctx.on('loader/volatile-update', () => {
    setTimeout(() => {
      if (disposed) return
      for (const st of states.values()) st.presetResolved = false
      applyAll()
    }, 0)
  })
  let toolsChangeTimer = null
  const offToolsChange = ctx.on('tools/change', () => {
    if (toolsChangeTimer || disposed) return
    toolsChangeTimer = setTimeout(() => {
      toolsChangeTimer = null
      if (disposed) return
      for (const st of states.values()) {
        for (const def of safeGetAll(toolsService, st.agent, true)) {
          if (def?.name) {
            st.liveDefs.set(def.name, def)
            if (!st.descriptions.has(def.name)) st.descriptions.set(def.name, typeof def.description === 'string' ? def.description : '')
            runtimeNameSet.add(def.name)
          }
        }
      }
      void refreshAllPools().then(() => { if (!disposed) applyAll() })
    }, 400)
  })

  // Dispose event registrations when plugin unloads.
  ctx.effect(() => () => {
    if (toolsChangeTimer) clearTimeout(toolsChangeTimer)
    for (const fn of [offCreated, offDisposed, offPreset, offVolatile, offToolsChange]) {
      if (typeof fn === 'function') { try { fn() } catch { /* ignore */ } }
    }
  }, 'tool-policy event listeners')

  return {
    ensureAgent,
    applyAll,
    disposeAll() {
      disposed = true
      for (const agent of [...states.keys()]) disposeState(agent)
    },
    getStates() { return [...states.values()] },
    getSourceMap() { return sourceMap },
  }
}

export function apply(ctx, config) {
  const engine = createPolicyEngine(ctx, { config })
  let cachedCatalog = null
  let cachedAt = 0
  let inflightCatalog = null

  const getCatalog = (force = false) => {
    if (!force && cachedCatalog && Date.now() - cachedAt < 15_000) return Promise.resolve(cachedCatalog)
    if (inflightCatalog) return inflightCatalog
    inflightCatalog = collectToolCatalog(ctx, { sourceMap: force ? collectSourcePackageMap() : engine.getSourceMap() })
      .then((data) => { cachedCatalog = data; cachedAt = Date.now(); inflightCatalog = null; return data })
      .catch((err) => { inflightCatalog = null; throw err })
    return inflightCatalog
  }

  ctx.effect(() => () => engine.disposeAll(), 'tool-policy engine lifetime')

  const uiPrefsPath = () => join(homedir(), '.dsh', 'tool-policy-ui-prefs.json')
  const readUiPrefs = () => {
    try {
      if (!existsSync(uiPrefsPath())) return normalizeUiPrefs(null)
      return normalizeUiPrefs(JSON.parse(readFileSync(uiPrefsPath(), 'utf8')))
    } catch { return normalizeUiPrefs(null) }
  }
  const writeUiPrefs = (next) => {
    const file = uiPrefsPath()
    mkdirSync(dirname(file), { recursive: true })
    const tmp = `${file}.tmp-${process.pid}-${Date.now()}`
    writeFileSync(tmp, JSON.stringify(normalizeUiPrefs(next)) + '\n', 'utf8')
    renameSync(tmp, file)
  }

  ctx.inject(['webServer'], (sctx) => {
    let authContext = sctx
    if (typeof sctx.inject === 'function') {
      sctx.inject(['connection:authentication'], (actx) => { authContext = actx })
      sctx.inject(['connection.authentication'], (actx) => {
        if (!authContext || authContext === sctx) authContext = actx
      })
    }
    const guardedPost = (fn) => async (req, res) => {
      let connection
      try { connection = authContext.get('connection') } catch { connection = undefined }
      const rejection = authRejection(req, connection)
      if (rejection !== undefined) { writeJson(res, rejection, { ok: false, error: 'host authentication required' }); return }
      if (req.method !== 'POST') { writeJson(res, 405, { ok: false, error: 'method not allowed' }); return }
      try {
        const chunks = []
        for await (const chunk of req) chunks.push(Buffer.from(chunk))
        let body = {}
        try { body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {} } catch { body = {} }
        writeJson(res, 200, await fn(body))
      } catch (error) {
        writeJson(res, 500, { ok: false, error: String(error?.message || error) })
      }
    }

    sctx.effect(() => sctx.get('webServer').register({
      kind: 'exact',
      path: `${BRIDGE_PREFIX}/catalog`,
      handler: guardedPost(async (body) => {
        const data = await getCatalog(body?.force === true)
        return {
          ...data,
          live: engine.getStates().map((st) => ({
            id: st.agent?.id,
            presetId: st.presetId,
            unlocked: st.cs?.ondemandList?.filter((n) => st.cs.unlockedSet.has(n)) ?? [],
            folded: st.cs?.ondemandList?.filter((n) => !st.cs.unlockedSet.has(n)) ?? [],
            hiddenCount: st.cs?.hiddenList?.length ?? 0,
          })),
        }
      }),
    }), 'tool-policy catalog bridge')

    sctx.effect(() => sctx.get('webServer').register({
      kind: 'exact',
      path: `${BRIDGE_PREFIX}/save`,
      handler: guardedPost(async (body) => {
        const ops = Array.isArray(body?.ops) ? body.ops : null
        if (!ops || ops.length === 0) return { ok: false, error: '保存内容为空' }
        const allowedRoots = new Set(['deny', 'presets'])
        for (const op of ops) {
          const root = Array.isArray(op?.path) ? op.path[0] : undefined
          if (!root || !allowedRoots.has(root) || (op.op !== 'set' && op.op !== 'unset')) {
            return { ok: false, error: `不允许写入的配置字段：${String(root)}` }
          }
        }
        const settings = ctx.get('settings')
        if (!settings || typeof settings.mutate !== 'function') {
          return { ok: false, error: 'settings 服务不可用' }
        }
        try {
          await settings.mutate('tool-policy', ops, undefined)
          let value = null
          try {
            const desc = settings.describe({ redactSecrets: true }).find((d) => d.ns === 'tool-policy')
            value = desc?.value ?? null
          } catch { /* non-fatal */ }
          cachedCatalog = null
          cachedAt = 0
          engine.applyAll()
          return { ok: true, value }
        } catch (error) {
          return { ok: false, error: String(error?.message || error) }
        }
      }),
    }), 'tool-policy save bridge')

    sctx.effect(() => sctx.get('webServer').register({
      kind: 'exact',
      path: `${BRIDGE_PREFIX}/ui-prefs`,
      handler: guardedPost(async (body) => {
        if (typeof body?.guideCollapsed !== 'boolean') {
          return { ok: true, prefs: readUiPrefs() }
        }
        const next = normalizeUiPrefs({ guideCollapsed: body.guideCollapsed })
        try {
          writeUiPrefs(next)
          return { ok: true, prefs: next }
        } catch (error) {
          return { ok: false, error: String(error?.message || error) }
        }
      }),
    }), 'tool-policy ui-prefs bridge')
  })
}
