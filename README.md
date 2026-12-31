# 工具策略管理（dsh-tool-policy-manager）

让 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（DSH）按会话模式管理工具，给模型按需加载工具、节省上下文 token。每个工具有四个状态：常驻、按需懒加载、关闭、全局黑名单；把低频工具设为按需懒加载工具后，模型通过 `load_tools` 按需加载工具，需要时才读取完整参数。黑名单可用来封禁插件设置中无法关闭的注入工具。

对于某些流氓插件注入的工具（插件本身挺好用，但会注入一些无关工具，还没法通过插件设置页关闭的），可以直接拉进全局黑名单，让它在所有会话模式中都永世不得注入。

- 包名：`dsh-tool-policy-manager`
- 英文说明：[README.en.md](README.en.md)
- 许可证：[MIT](LICENSE)

[![awesome · DSH plugin](https://awesome-dsh-plugin.com/badge.svg)](https://awesome-dsh-plugin.com) [![](https://img.shields.io/badge/powered_by-dsh-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)

## 功能简介

按会话模式分别管理每个工具的四种状态，各模式互不影响：

| 状态 | 对模型呈现什么 | 适合场景 |
| --- | --- | --- |
| **常驻**（默认） | 每轮都提供完整工具描述和参数 schema，直接可调用 | 高频、几乎每个任务都会用到的工具 |
| **按需**（懒加载） | 平时不在工具列表里；`load_tools` 工具的描述中按插件列出「工具名：功能简介」，模型需要时调用 `load_tools({ names: [...] })` 加载完整参数后即可直接调用 | 偶尔才用、参数说明占空间较大的工具 |
| **关闭** | 只在该会话模式中隐藏并拦截调用 | 该会话模式永远用不到的工具 |
| **全局黑名单** | 跨所有会话模式、所有会话封死，优先级最高 | 任何会话模式都不希望模型调用的工具 |

优先级固定为：**全局黑名单 > 本模式关闭 > 按需 > 常驻**。`run_code`（PTC 入口）作为框架保留项不会被策略拉黑或隐藏。在 DSH 0.4.1+ 上，`cua` / `cua_run_code` 挂载在各会话模式作用域层，与其他 `tools.*` 绑定一样支持全部四种状态（在 0.4.0 旧机制下 CUA 位于 Agent 私有层时自动按不可折叠处理）。

### 按需加载（`load_tools`）的工作方式

1. 配置保存后，被设为「按需」的工具默认不在会话工具列表中出现，只把名称和简短功能简介写进 `load_tools` 工具的描述里（按插件包归类，简介自动取完整首句、超长时在词边界截断、过短首句自动补第二句）。
2. 模型判断任务需要某项能力时，调用 `load_tools({ names: ["工具名"] })`：
   - 返回结果直接附上被加载工具的完整描述和参数 JSON Schema；
   - 同时解除这些工具在本会话中的隐藏与拦截，从下一个模型步骤起就能在原生工具列表里直接按原名调用。
3. **防呆引导**：模型如果直接调用尚未加载的按需工具，执行守卫会拦截并提示它先调用 `load_tools` 加载；若误传了常驻工具或重复加载已加载工具，会明确告知直接调用即可。
4. **会话内持续有效**：一旦加载成功，在本次会话剩余时间内保持可用；重启恢复、fork 会话、上下文压缩后都会根据会话日志自动恢复已加载记录（纯读取既有 `tool/call`、`tool/result` 事件，不写入自定义会话事件）。
5. **提示词段落同步收起/恢复**：某工具被关闭或按需收起时，对应的 `tool:*` / `mcp:*` 提示词说明段落一并局部隐藏（只在该 Agent 作用域覆盖，不改全局原型），工具恢复或加载后自动还原。
6. **共享提示词段落的工具摘要行同步过滤**：像 `dsh-free-search` 的 `free-search:engines` 这类把多个工具汇总成 `- 工具名 一句话` 列表写进同一个系统提示词段落的插件，其段落不受上述专属段落规则约束。本插件通过宿主官方 `system-prompt/assemble` 组装瀑布（Agent 作用域）实时过滤：凡行首匹配到当前被策略隐藏（按需未加载 / 关闭 / 全局黑名单）的精确工具名的列表行会被摘除，非工具行（标题、引擎规则、说明文字）原样保留；`load_tools` 加载或恢复为常驻后该行自动还原。人设段落（`persona*` / `deployment:persona*` / `harness:identity`）与 `complete: true` 的整段提示词不做行过滤。

## 界面预览

- **顶部吸顶保存栏与使用引导**：展示当前版本徽标与「按会话模式」四态策略说明、三步上手示例。

  ![顶部吸顶保存栏与引导说明](docs/assets/01-overview-guide.png)

- **会话模式切换与统计筛选卡**：标签直接显示「智能体模式」「聊天模式」「传统模式」等会话模式名称（下方标注具体模式 ID），点击统计卡即可筛选并滚动到对应工具列表。

  ![会话模式切换与统计筛选卡](docs/assets/02-preset-stats.png)

- **按插件分类的工具列表**：标题显示当前会话模式名称与 ID（如 `智能体模式 (ptc)`），附 PTC / CUA 折叠说明；中文插件名与描述、单工具与整包 Token 估算、包级状态标识和整包批量操作集中呈现。

  ![按插件分类的工具列表](docs/assets/03-plugin-categories.png)

## 安装

### 从 npm 安装（推荐）

```sh
dsh plugin add dsh-tool-policy-manager
```

刚发布 24 小时内的版本可能被 pnpm 的最小发布时间策略跳过，此时请显式指定版本号：

```sh
dsh plugin add dsh-tool-policy-manager@0.1.15
```

### 从 GitHub Release 安装

下载对应版本 Release 页面附件中的 `dsh-tool-policy-manager-<version>.tgz`，在插件管理界面添加本地包或通过 `dsh plugin add <tgz路径>` 安装。

也可以在 DSH 设置的 **插件市场 / 插件** 页面添加本仓库地址或本地目录安装。

## 使用说明

1. 安装启用后，打开 **设置 → 工具策略**（或在 **插件 → 插件详情 → 配置** 中打开「工具策略管理」）。
2. 顶部有简洁的使用引导卡（可收起；收起/展开状态会自动记住，重启 DSH 后再次进入设置页也保持上次状态）。在「选择要配置的会话模式」里点击模式标签（如「智能体模式」`ptc`、「传统模式」`standard`、「聊天模式」`chat`、`ptc-clean` 等自定义模式；标签下方会标注具体会话模式 ID）。内置预设与官方显示名对齐：DSH 0.4.1+ 中 `ptc` 显示为「智能体模式」（英文 `Agent Mode`）、`standard` 显示为「传统模式」（原标准模式，`Legacy mode`）、`chat` 显示为「聊天模式」、`minimal` 显示为「极简模式」（官方默认 `availability: hidden` 隐藏，本插件仍列出以便给已有会话配置策略）；内置创造模式 `cordis` 已被官方移除（仅作 `standard` 别名）。
3. 点击上方统计卡（常驻 / 按需 / 已关闭 / 全局黑名单 / 工具未启用）可快速筛选并自动滚动到下方工具列表。
4. 在工具行右侧下拉框中切换 **常驻 / 按需 / 关闭**，点击 **拉黑** 加入全局黑名单；每个插件分类头提供整包批量操作按钮（按当前列表自动隐藏无意义的按钮，例如按需列表里不再显示「整包按需」）。
5. 支持 **按插件分类 / 平铺展示** 两种视图、按插件筛选、关键词搜索（也支持中文插件名搜索），以及 `↺` 一键重置筛选。
6. 改完点右上角吸顶栏 **「保存并应用」**：立即对当前会话和后续会话生效，并持久化到 profile 配置（`cordis.patch.yml`），无需重启 DSH。
7. 顶部「有未保存的更改 / 已保存」标签仅反映本地草稿与本地已保存配置的一致性，不涉及任何远程同步。

## 界面与语言

- 界面语言跟随 DSH **通用设置 → 语言**：中文显示完整中文界面，英文显示英文界面，其他语言按 DSH 官方回退链显示英文。
- 中文界面下优先展示插件包自带的中文名称与中文描述（来自各插件 `locale/zh.json` 的 `meta` 信息及描述中的中文段落）。

## 实现要点

- **无原型补丁、无配置拦截**：不修改 `ToolsService.prototype`，不拦截 `system-prompt/assemble`，不创建探针会话。
- **Agent 作用域隔离**：通过 `agent.ctx.tools.restrict`、`agent.ctx.tools.guard` 与 `agent.ctx.systemPrompt.section` 只作用于对应 Agent。
- **无外部运行时依赖**：不需要安装第三方 npm 依赖，也不触发任何构建脚本（`allowBuilds`）。

## 开发与测试

```sh
npm test            # 运行 Node 内置 node:test 单元测试（无需安装依赖）
npm pack --dry-run  # 检查 npm 打包文件清单
```

发版流程见 [RELEASING.md](RELEASING.md)，历史变更见 [CHANGELOG.md](CHANGELOG.md)。

## License

[MIT](LICENSE) © vrvtvy
