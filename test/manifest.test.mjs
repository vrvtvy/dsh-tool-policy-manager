import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join, dirname } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const clientSrc = readFileSync(join(root, 'client.js'), 'utf8')
const indexSrc = readFileSync(join(root, 'index.js'), 'utf8')
const patchSrc = readFileSync(join(root, 'cordis.patch.yml'), 'utf8')

test('package.json is a publishable DSH bundle manifest', () => {
  assert.equal(pkg.name, 'dsh-tool-policy-manager')
  assert.notEqual(pkg.private, true)
  assert.equal(pkg.license, 'MIT')
  assert.equal(pkg.type, 'module')
  assert.equal(pkg.publishConfig.registry, 'https://registry.npmjs.org/')
  assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml')
  assert.equal(pkg.dsh.client.platform, 'web')
  assert.ok(!pkg.dependencies || Object.keys(pkg.dependencies).length === 0, 'no runtime dependencies expected')
  assert.ok(!pkg.peerDependencies || Object.keys(pkg.peerDependencies).length === 0, 'no peer dependencies required')
  assert.ok(pkg.repository.url.includes('github.com/vrvtvy/dsh-tool-policy-manager'))
  assert.ok(pkg.keywords.includes('dsh-plugin'))
  assert.equal(typeof pkg.engines.dsh, 'string')
  assert.ok(pkg.engines.dsh.length > 0)
})

test('package name is consistent across patch, host, client loader and slots', () => {
  assert.ok(patchSrc.includes(`name: '${pkg.name}'`) || patchSrc.includes(`name: "${pkg.name}"`) || patchSrc.includes(`name: ${pkg.name}`))
  assert.ok(indexSrc.includes(`const SELF_PACKAGE = '${pkg.name}'`))
  assert.ok(clientSrc.includes(`id: '${pkg.name}'`))
  assert.ok(clientSrc.includes(`key: '${pkg.name}'`))
  assert.ok(clientSrc.includes(`key: '${pkg.name}#tool-policy'`))
  for (const src of [indexSrc, clientSrc, patchSrc, JSON.stringify(pkg)]) {
    assert.ok(!src.includes('@local/dsh-tool-policy'), 'no legacy @local package name remains')
  }
})

test('all runtime and manifest exports/files exist on disk', () => {
  for (const f of ['index.js', 'policy.js', 'client.js', 'cordis.patch.yml', 'icon.svg', 'README.md', 'README.en.md', 'CHANGELOG.md', 'LICENSE', 'locale/zh.json', 'locale/en.json']) {
    assert.ok(existsSync(join(root, f)), `missing file: ${f}`)
  }
  for (const [k, v] of Object.entries(pkg.exports)) {
    if (!k.includes('*')) assert.ok(existsSync(join(root, v)), `export target missing for ${k}: ${v}`)
  }
  const iconSize = statSync(join(root, 'icon.svg')).size
  assert.ok(iconSize < 256 * 1024, 'icon.svg must be under 256 KiB')
  const iconText = readFileSync(join(root, 'icon.svg'), 'utf8')
  for (const bad of ['<text', '<script', '<style', 'foreignObject', '<image']) {
    assert.ok(!iconText.includes(bad), `icon.svg must not contain ${bad}`)
  }
})

test('versionTag in client.js matches package.json version and CHANGELOG entry', () => {
  const matches = [...clientSrc.matchAll(/versionTag:\s*'([^']+)'/g)].map((m) => m[1])
  assert.ok(matches.length >= 2, 'expected zh and en versionTag entries')
  for (const v of matches) assert.equal(v, pkg.version)
  const changelog = readFileSync(join(root, 'CHANGELOG.md'), 'utf8')
  assert.ok(changelog.includes(`## [${pkg.version}]`), `CHANGELOG missing entry for ${pkg.version}`)
})

test('locale metadata has plain localized titles and descriptions', () => {
  const zh = JSON.parse(readFileSync(join(root, 'locale/zh.json'), 'utf8')).meta
  const en = JSON.parse(readFileSync(join(root, 'locale/en.json'), 'utf8')).meta
  assert.ok(zh.title && /[一-鿿]/.test(zh.title) && zh.description)
  assert.ok(en.title && en.description && !/[一-鿿]/.test(en.title))
  for (const m of [zh, en]) {
    for (const field of [m.title, m.description]) {
      assert.ok(!/[<>]/.test(field) && !field.includes('http://') && !field.includes('https://'), 'meta fields must be plain text')
    }
  }
})
