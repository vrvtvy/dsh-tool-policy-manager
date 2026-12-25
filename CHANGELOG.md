# Changelog

All notable changes to this project are documented in this file.

## [0.1.1-alpha.1] - 2026-12-25

- OIDC trusted-publishing validation prerelease only: published to the `next` npm dist-tag via GitHub Actions OIDC to validate the Trusted Publisher configuration; `latest` and stable `main` remain on `0.1.0`. No functional changes.

## [0.1.0] - 2026-12-25

首个公开发布版本 / Initial public release.

### 功能 / Features

- 按预设独立管理工具的四种状态：常驻（Always-on）、按需懒加载（On-demand）、关闭（Off）、全局黑名单（Global blacklist），优先级为全局黑名单 > 本预设关闭 > 按需 > 常驻。
- 专用懒加载工具 `load_tools`：内置按插件归类的功能简介目录，加载时返回完整描述与紧凑参数 JSON Schema 并立即解除隐藏；支持守卫拦截未加载工具调用并引导先加载。
- 已加载记录纯由会话日志（`tool/call`、`tool/result`）折叠恢复，重启、fork、上下文压缩后保持可用，不写自定义会话事件。
- Agent 作用域局部覆盖隐藏工具的 `tool:*` / `mcp:*` 提示词段落，恢复后自动还原，无原型补丁、无全局 assemble 拦截、无探针会话。
- 工具目录涵盖运行中工具、`AgentToolRegistry` 按 Agent 门控的工具与源码静态扫描候选，并标注插件启用状态（区分「插件未启用」与「工具未启用」）和 `load_tools` 按需列表。
- 完整 Web 管理界面（`设置 → 工具策略` 及插件详情配置页）：吸顶保存栏、可收起引导卡、统计卡点击筛选并滚动、按插件分类 / 平铺视图、整包批量操作、关键词与插件筛选、回到顶部按钮。
- 界面多语言（中/英字典，其他语种走 DSH 回退链），跟随 DSH 通用设置语言实时切换；中文模式优先展示插件官方中文名称与中文描述。
- 自动兼容迁移旧版分组（`groups`）配置到扁平按需 / 关闭列表；零外部运行时依赖、无安装构建脚本。
