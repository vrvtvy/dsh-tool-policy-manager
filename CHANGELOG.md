# Changelog

All notable changes to this project are documented in this file.

## [0.1.15] - 2026-12-31

### 新增 / Features

- **共享提示词段落工具摘要行过滤**：通过宿主 `system-prompt/assemble` waterfall 在每个 Agent 作用域挂载轻量监听器，动态识别任意共享系统提示词段落（如 `dsh-free-search` 的 `free-search:engines`）中以精确工具名开头的列表摘要行（`- name …` / `` - `name` … `` / `- **name** …` 等），当该工具处于按需未加载、本模式关闭或全局黑名单状态时自动摘除对应行、保留其余规则文本；工具经 `load_tools` 加载或恢复常驻后自动还原。人设及 `complete: true` 段落受保护不受影响。

## [0.1.14] - 2026-12-29

### 兼容性适配 / Compatibility

- 适配 **DSH `0.4.1-alpha.1`**（保留对 `0.4.0` 旧模型的运行时兼容，`engines.dsh` 维持 `^0.4.0-alpha.1`，同时放行 `0.4.0` 与 `0.4.1-alpha.1`）：
  - **CUA 按预设 `tool-cua` 挂载**：DSH 0.4.1 起原生 CUA 工具改由预设内的 `@deepseek-ai/dsh-tool-cua`（`ctx.cuaTools.mount(scope, exposedTool)`）挂到**预设层**。目录与策略池改为直接读取预设自身作用域层（own layer）实际挂载的 `cua` / `cua_run_code` 真实定义，不再依赖全局 `agentPreset` 配置猜测：预设未声明 `tool-cua`（如默认未加该行的自定义预设）时不误显示 CUA；声明了 `exposedTool: cua` / `cua_run_code` 或受提供方 `agentPreset: false` 覆盖时显示对应真实工具与实时 schema，并继续遵守原生 `allow` 白名单。
  - **CUA 支持完整策略管控**：0.4.1 预设层 CUA 对 Agent 属于继承工具，宿主 `tools.restrict()` 可正常折叠。新增 `cuaRestrictable` 运行时能力探测（检测 `cuaTools` 服务或 `dsh-tool-cua` 包）：开启后 `cua` 与 `cua_run_code` 支持「常驻 / 按需懒加载 / 本预设关闭 / 全局黑名单」，与 `tools:sdk` 声明、原生工具列表、程序内调用解析（`binding`）和 `guard` 同步生效；当某预设暴露的全部 CUA 工具当前被隐藏时，一并遮蔽其系统提示词段落 `computer-use:dsh-cua`，解锁后自动恢复。`foldExposureFromEvents` 支持持久解锁 CUA，不再在乐观窗口到期后反弹。旧 `0.4.0` 宿主自动保持 CUA 不可折叠的兼容行为。
  - 内置 `cua-raw-schemas.json` 按 DSH `0.4.1-alpha.1` 的 `dsh-cua` `requestSchema` 复核生成（与原内容一致）。
- 会话模式名称与文案对齐 DSH `0.4.1` 新会话模式体系：界面文案由旧「按预设配置 / 标准 / 创造」表述更新为「会话模式」描述；插件市场与清单简介（`locale/zh.json`、`locale/en.json`、`package.json` `description`）同步改为「按会话模式管理工具开放方式」表述；模式选择标签与标题按官方 `presetDisplayText` 规则显示名称——内置 `ptc` 显示「智能体模式」（英文 `Agent Mode`）、`standard` 显示「传统模式」(`Legacy mode`)、`chat` 显示「聊天模式」(`Chat mode`)、`minimal` 显示「极简模式」(`Minimal mode`)，自定义预设优先使用声明的 `name`（如「智能体精简模式」），并保留悬停与下方模式 ID 提示。

### 修复 / Fixes

- 修正 PTC 根预设（`ptc`、自定义 `ptc-clean` 等模型原生工具列表只有 `run_code` 的预设）下「当前常驻 / 合计 Token」估算口径错误的问题：
  - PTC 根下模型只收到 `run_code` 的 JSON schema，其余 `tools.*` 工具以 `tools:sdk` 系统提示词里的 TypeScript 声明文本常驻，此前统一按 JSON schema 长度（`name + description + parameters` ÷ 4）估算并不符实际。
  - 新增目录字段 `sdkTokens`：直接调用宿主 `@deepseek-ai/dsh-tool-registry-ptc` 的 `renderToolsSdk` 计算每个工具声明块在 `tools:sdk` 中的精确边际字符长度 ÷ 4（并按 `omitSandbox` 规则省略沙箱提权参数）。PTC 根预设的行徽标、统计卡与插件分组 Token 汇总统一使用 `sdkTokens` 并显示专属口径说明；普通原生根预设（`standard` / `cordis` 等）仍使用原生 JSON schema 估算（如 `cua_run_code` ≈ 1,163 tok）。
  - 典型校准结果：内置 `ptc` 预设里的 `cua` 参数为复杂 `oneOf`，被宿主 `jsonSchemaToTs` 回退为 `args: unknown`，其在 `tools:sdk` 中实际只占约 73 tok（不再是旧兜底的 178 或按未发送 JSON schema 算的约 4,870）；自定义 `ptc-clean`（ID ≠ `agentPreset` 默认 `'ptc'`）注入的是 `cua_run_code` 绑定，按其在 `tools:sdk` 的声明块长度估算。
  - 内置 `cua-raw-schemas.json`（宿主 `dsh-cua` zod `requestSchema` 生成的完整 `oneOf` 参数 schema）作为原始 `cua` 定义兜底并随包发布，替代旧 178 tok 的两字段简版假 schema；仍遵循「实时会话采集 > 本地缓存 > 内置真实 schema」优先级。

## [0.1.13] - 2026-12-28

### 修复 / Fixes

- 修复 CUA 工具在不同预设下 Token 估算不一致（如同为 `cua_run_code` 在标准模式显示 `~158 tok`、在有存活会话的创造模式显示 `~1,163 tok`）的问题：
  - 旧静态兜底定义描述与参数过时（缺少 `PtcToolRegistry` 拼接的 PTC 执行规则长文及 `timeoutMs` / `sandbox_permissions` / `justification` 参数），且无存活会话的预设才会命中兜底。
  - `cua_run_code` 兜底改为按宿主 `ptcRuntime` 实时属性（`executionInstructions`、`programFormat`、`timeout`、`sandboxMode`）精确构造完整描述与参数 schema。
  - 原始 `cua`（PTC 预设使用，真实参数 `oneOf` schema 约数千 token）与 `cua_run_code` 统一支持从全部存活 Agent 采集真实定义并落盘缓存到 `~/.dsh/tool-policy-cua-schemas.json`，各预设列表统一使用真实/缓存模板，不再随「该预设当前有没有开着会话」而跳变。

## [0.1.12] - 2026-12-27

### 新增 / Features

- 记住「使用说明」卡片的展开/收起状态：点击「收起说明」或「展开使用说明」后，下次进入「工具策略」设置页保持收起/展开状态。
  - 状态写入 Host 本地文件 `~/.dsh/tool-policy-ui-prefs.json`（新增 `/api/tool-policy/ui-prefs` 读写接口，原子写入，与工具策略配置隔离），不受 DSH 重启后 GUI 端口变化导致的 `localStorage` 失效影响。
  - 前端先用 `localStorage` 同步初始化避免打开瞬间闪烁，再向 Host 拉取权威状态；Host 不可达时自动回退到 `localStorage`。

## [0.1.11] - 2026-12-26

### 修复 / Fixes

- 「回到顶部」按钮从相对整个窗口的 `position: fixed` 改为相对当前滚动容器的 `position: sticky`（底部 14px、右对齐于工具策略内容列）：在设置弹框内使用时按钮吸附在弹框内部右下角，不再跑到弹框外、遮挡会话窗口底部状态栏。
- 点击「回到顶部」优先查找并平滑滚动当前宿主滚动容器（设置弹框或页面面板）到顶部，仅在找不到滚动容器时才回退 `scrollIntoView`，不再调用 `window.scrollTo` 误滚弹框背后的聊天窗口。

## [0.1.10] - 2026-12-26

### 改进 / Improvements

- 插件分组头部的 Token 估算汇总（合计 / 当前常驻 / 按需折叠）改为独立一行展示，避免与插件名称、`N 个工具` 挤在同一行造成折行错位；单项文字设 `nowrap` 不再被从中间截断。

## [0.1.9] - 2026-12-26

### 新增 / Features

- 工具列表直接标注 Token 占用估算，方便判断折叠收益：
  - 每个工具名称旁新增 `~X tok` 徽标（完整 schema 估算值），悬停按当前模式说明实际占用（常驻每轮全量 / 按需平时仅占目录一行 / 关闭、黑名单、未启用不占上下文）。
  - 按插件分类的分组头在工具数后显示「合计 ~X tok」「当前常驻 ~Y tok」及「按需折叠 ~Z tok」（仅在有按需工具时显示），悬停展示完整分项明细与估算口径。

## [0.1.8] - 2026-12-26

### 修复 / Fixes

- 修复**应用重启后新建会话没有 `load_tools`** 的启动竞态问题：插件此前在模块顶层用 `createRequire().require()` 同步加载 ESM 包 `@deepseek-ai/dsh-tools` 和 `@deepseek-ai/dsh-tools/pipeline`，在 DSH 自身并发 `import()` 这些 ESM 模块时会触发 Node `ERR_REQUIRE_ESM_RACE_CONDITION`，加载结果 `null` 被缓存，导致 `load_tools` 启用条件静默不满足且不打任何日志（手动重载插件时 ESM 已就绪所以又恢复）。
  - 所有宿主 ESM 包（`dsh-tools`、`dsh-tools/pipeline`、`dsh-scope`）统一改为 `require.resolve` 纯路径解析 + `await import()` 加载（顶层 await，与并发 `import()` 共用同一模块 Promise，彻底消除竞态）；只有纯 CJS 包（`schemastery`、`yaml`）走同步 `require()`。
  - `load_tools` 注册不再硬依赖 `defineTool` 是否存在：新增 `buildPlainToolDefinition` 纯 JSON Schema 兜底，且启用门槛不再检查 `typeof defineTool === 'function'`；同时给 `loadHostModule` 保留同步 CJS 加载注释约束并补源码守卫测试。

## [0.1.7] - 2026-12-26

### 改进 / Improvements

- 将预设原生 root `allow` 白名单约束通用化（目录新增 `presetRootAllows` 字段，前后端与运行时共用同一规则）：
  - 有白名单的预设，设置页列表只显示白名单允许的工具，不再混入 `staticOnly`（「工具未启用」候选池），修复 `knownExtra` 用跨预设并集把白名单外工具误标为 `inRuntime: true` 的问题（全局黑名单项仍可在「全局黑名单」页查看并解除）。
  - 运行时 `ondemand`/`disabled` 与 `rootAllow` 求交集后才进入 `computePolicyState` 和 `restrict`；`load_tools` 对不在 `rootAllow` 中的请求明确返回「不在本预设的 root 白名单中」，不再报假「已加载」。
  - **防藏死保护**：当预设 `rootAllow` 不包含 `load_tools`（如 `chat` 预设 `allow: [web_search, web_fetch]`）时，模型本就无法调用按需加载入口——该预设自动忽略「按需」设置（不折叠任何按需工具、不注册多余的 `load_tools`），并在预设顶部显示明确说明、禁用下拉框中的「按需」选项。

## [0.1.6] - 2026-12-26

### 修复 / Fixes

- 修复补全 CUA 目录条目时未检查预设原生 root `allow` 白名单的问题：对 `chat` 等显式声明 `tool-registry-native` 白名单（如 `allow: [web_search, web_fetch]`）的预设，`cua_run_code` / `cua` 虽被电脑操作插件注册到会话作用域，但已被 root 白名单过滤、模型实际不可见，现在目录与运行时预设池都会遵循该白名单，不再把不可用的 CUA 工具显示为常驻。

## [0.1.5] - 2026-12-26

### 改进 / Improvements

- 统一电脑操作等宿主注入工具的文案术语：将「不可折叠 / 不支持折叠」改为界面既有的「不支持按需懒加载」（徽标直接显示「不支持按需懒加载」，右侧提示为「直接可用」），悬停说明同步注明不支持关闭与拉黑；`load_tools` 返回提示同步改为「不支持按需懒加载」。

## [0.1.4] - 2026-12-26

### 修复 / Fixes

- 插件包筛选下拉框补上「其他工具」选项（位于所有具名插件包之后），选中时筛选 `packages` 为空的无归属工具，与「按插件分类」视图里的「其他工具」兜底卡片保持一致（此前 `allPackages` 只收集非空包名导致该选项永远缺失）。

## [0.1.3] - 2026-12-26

### 改进 / Improvements

- 补全电脑操作（`@deepseek-ai/dsh-cua`）工具在目录中的收录与官方插件归属（官方中文名「自动电脑操作服务」）：PTC 预设稳定列出原生 `cua`，其他预设稳定列出 `cua_run_code`，不再因缺少活跃会话或 PTC root 只返回 `run_code` 而漏显或数量抖动；同时收录归属 `computer-use:dsh-cua` 段落。
- 明确标识并保护宿主注入、不可被 `restrict` 折叠的工具（`run_code`、`cua`、`cua_run_code`）：配置归一化、运行时隐藏计算和界面统一忽略其按需/关闭/拉黑项，界面显示「宿主注入·不可折叠」徽标、具体原因与调用方式，批量操作也自动跳过它们，杜绝「设置后假生效」。
- 识别预设 root 类型并新增 `presetRootKinds` 目录字段：PTC 预设顶部展示模式说明（直接函数入口只有 `run_code`，其余工具为程序内 `tools.*` 绑定）。
- `load_tools` 在 PTC 作用域自动改用程序内调用说明（`await tools.load_tools(...)`，加载后在 `run_code` 中通过 `tools.<name>` 调用），不再提示模型直接调用不存在的独立 `load_tools` 函数。

## [0.1.2] - 2026-12-26

### 修复 / Fixes

- 修复 `load_tools` 在启动、预设切换或配置热更新窗口内一次注册失败（或被临时同名工具占位跳过）后因策略签名缓存而永久不再补注册的问题；`load_tools` 现在每次状态重算都会校验自身实例是否真实在册，缺失或被外部移除时自动恢复，且重试不影响已生效的工具隐藏规则，同一轮连续失败只记录一次警告。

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
