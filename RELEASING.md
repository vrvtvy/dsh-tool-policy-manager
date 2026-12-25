# 发布流程 / Releasing

本仓库用 **GitHub Release 触发**自动发布到 npm，走 **Trusted Publishing（OIDC）**：workflow 不保存任何 npm token，靠 GitHub Actions 的短期身份证明向 npm 换取一次性发布凭证，并自动附带 provenance。

This repository publishes to npm from a **GitHub Release** through **Trusted Publishing (OIDC)** with provenance attestation and no stored npm token.

## 一次性配置 / One-time setup

要让后续版本通过 GitHub Release 全自动发布到 npm，需要给包绑定本仓库的 `release.yml`（只需配置一次）：

在 npm 包页面 <https://www.npmjs.com/package/dsh-tool-policy-manager/access> 的 **Trusted Publisher → GitHub Actions** 填写：

| 字段 | 值 |
| --- | --- |
| Organization or user | `vrvtvy` |
| Repository | `dsh-tool-policy-manager` |
| Workflow filename | `release.yml` |
| Environment name | 留空 / leave empty |

勾选 **Allow publish** 并保存。或用 CLI（需要浏览器/2FA 完成一次性验证）：

```sh
npm trust github dsh-tool-policy-manager \
  --repo vrvtvy/dsh-tool-policy-manager \
  --file release.yml --allow-publish \
  --registry=https://registry.npmjs.org/
```

## 每次发版 / Every release

```sh
# 1. 提升版本号（同步 package.json 与 client.js 的 versionTag，manifest 测试会校验）
npm version patch --no-git-tag-version   # 或 minor / major
# 记得把 client.js 中 ZH 与 EN 的 versionTag 改成相同的新版本号

# 2. 在 CHANGELOG.md 添加新版本条目

# 3. 跑测试并提交推送
npm test
git add -A && git commit -m "chore: release vX.Y.Z" && git push

# 4. 打标签并推送
git tag -a vX.Y.Z -m "dsh-tool-policy-manager X.Y.Z" && git push origin vX.Y.Z

# 5. 建 GitHub Release（published 事件触发 release.yml）
gh release create vX.Y.Z --title "vX.Y.Z" --generate-notes
```

`release.yml` 会依次执行：`npm test` → `npm pack` → 语义门禁 → 幂等 `npm publish`（若该版本已在 npm 上则跳过发布步骤直接核验）→ 回查 registry 确认版本可获取 → 把 `.tgz` 和 `SHA256SUMS.txt` 上传到 GitHub Release 附件。

## 语义门禁与幂等 / Gates & idempotency

1. **标签匹配**：Release tag 必须等于 `v${package.json.version}`。
2. **预发布状态一致**：版本含 `-` 后缀时 Release 必须为 prerelease；反之亦然。
3. **dist-tag 路由**：预发布只发 `next`，稳定版才发 `latest`。
4. **latest 不回退**：仅在需要真正执行 `npm publish` 时校验（避免重复跑同一版本 workflow 误报失败）；已存在的版本走幂等确认分支。
5. **打包内容门禁**：CI（`ci.yml`）在每次 push / PR 时跑 `npm test` 与 `npm pack --dry-run`。

## 预发布 / Prereleases

版本带后缀（如 `0.2.0-beta.1`）时 `gh release create` 加 `--prerelease`，包发到 `next` 标签：

```sh
gh release create v0.2.0-beta.1 --prerelease --title "v0.2.0-beta.1" --generate-notes
npm install dsh-tool-policy-manager@next
```

## 失败恢复 / Recovery

- **门禁失败**：修正后删除错误 Release 重建（若 tag 推错也一并修正远端 tag），或用 `gh workflow run release.yml -f tag=vX.Y.Z` 手动补跑（`workflow_dispatch` 同样支持）。
- **npm 上已存在该版本**：不能覆盖同版本 tarball；升补丁号发新版本（幂等分支只用于跳过同一版本重复发布，不代表能改内容）。
- **workflow 没跑**：确认 GitHub Release 是 **published**（draft 不触发），再手动 `gh workflow run release.yml -f tag=vX.Y.Z`。

## 为什么不用 npm token / Why not a token

npm classic token 已停用，granular token 写权限强制 2FA。Trusted Publishing 用每次构建临时签发的 OIDC 凭证替代长期密钥，并自动附带 provenance，证明包由本仓库对应 commit 的 workflow 构建。
