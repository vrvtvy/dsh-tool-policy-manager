window.__ModuleLoader__.load({
  id: 'dsh-tool-policy-manager',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const NS = 'toolPolicy'
    const ENTRY_NS = 'tool-policy'

    const ZH = {
      nav: '工具策略',
      title: '工具策略管理',
      versionTag: '0.1.14',
      subtitle: '按会话模式分别管理工具：常驻（直接给模型完整参数）、按需（平时只给一句话目录，模型用 load_tools 按需加载）、关闭（在当前会话模式禁用）、全局黑名单（所有会话模式硬封死）。所有修改先进入草稿，点「保存并应用」后立即生效并长期保存。',
      guideTitle: '30 秒看懂：常驻 / 按需 / 关闭 / 全局黑名单',
      guideCollapse: '收起说明',
      guideExpand: '展开使用说明',
      guideAlwaysTitle: '常驻（默认）',
      guideAlwaysText: '每轮对话都把工具的完整参数说明发给模型，模型直接可调用。适合高频、几乎每个任务都会用到的工具。',
      guideOndemandTitle: '按需（懒加载）',
      guideOndemandText: '平时只把「工具名 + 一句话功能」列在 load_tools 工具的目录里（省掉完整参数说明的 token）。模型需要时自己调用 load_tools 加载完整参数，随后就能直接调用该工具。',
      guideClosedTitle: '关闭',
      guideClosedText: '只在这个会话模式里彻底隐藏且禁止调用。适合某个会话模式永远用不到的工具。',
      guideGlobalTitle: '全局黑名单',
      guideGlobalText: '在所有会话模式、所有会话里硬封死，优先级最高（设为常驻或按需也不会放行）。适合任何会话模式都不用的插件工具。',
      guideWhyName: '为什么按需加载工具叫 load_tools：名字直译就是「加载工具进上下文」，模型一看就明白调用它会获得新工具，而不是只能看一眼列表。',
      guideStepsTitle: '三步上手（以网页工具为例）',
      guideStep1: '① 在下方「工具列表」把 web_search、web_fetch 右侧下拉改为「模式：按需」（也可以点 web 插件分类头上的「整包按需」）。',
      guideStep2: '② 点最上方吸顶栏右侧「保存并应用」。',
      guideStep3: '③ 到该会话模式的会话里提一个需要联网查资料的问题。模型会从按需目录认出 web_search，先调 load_tools({ names: ["web_search", "web_fetch"] }) 加载，下一步直接调用 web_search。已加载的工具在本会话内持续有效。',
      guideBlacklistTip: '全局黑名单在哪操作：在下方工具行点「拉黑」、或在分类头点「整包拉黑」即可加入；点上方「全局黑名单」统计卡（或下方「全局黑名单」标签）集中查看所有已拉黑工具，再用「移出黑名单 / 整包移出黑名单」恢复。全部统计卡点击后都会自动滚动到下方列表。',
      refreshCatalog: '刷新工具目录',
      refreshing: '刷新中…',
      discard: '放弃更改',
      save: '保存并应用',
      saving: '保存中…',
      dirtyBadge: '有未保存的更改',
      cleanBadge: '已保存',
      saveOk: '已保存并应用（立即生效，已写入配置长期保存）',
      saveFail: '保存失败：',
      globalTitle: '全局黑名单（所有会话模式统一封死）',
      globalHint: '优先级最高，对所有会话模式生效。点击某个标签可在下方工具列表中定位查看；点 × 把它移出黑名单。手动填的名字即使暂未加载也会在这里列出。',
      globalPlaceholder: '输入要全局封禁的工具名（如 dsh_feedback）',
      addBtn: '添加',
      fillDefault: '填入默认 4 项',
      viewInList: '在下方列表查看这 {n} 项 →',
      jumpToList: '跳转到下方列表',
      presetSelectTitle: '选择要配置的会话模式（各模式策略互相独立）：',
      clickToFilter: '点击卡片筛选下方列表（自动滚动到工具列表）',
      statAlways: '常驻工具',
      statOndemand: '按需工具',
      statClosed: '已关闭',
      statGlobal: '全局黑名单',
      statUnloaded: '工具未启用',
      statOndemandSub: '平时只给一句话目录，模型调 load_tools 加载',
      statAlwaysSub: '模型每轮可见完整参数',
      statClosedSub: '在本会话模式彻底隐藏并拦截调用',
      statGlobalSub: '所有会话模式统一封死',
      statUnloadedSub: '含插件未启用，以及插件已启用但工具未开启的工具',
      ondemandSummary: '当前会话模式按需列表：{n} 个工具（模型通过 load_tools 按需加载）',
      clearOndemand: '清空按需列表（全部恢复常驻）',
      catalogTitle: '工具列表（当前会话模式：{preset}）',
      searchPlaceholder: '搜索工具名、描述或包名…',
      viewPlugin: '按插件分类',
      viewFlat: '平铺展示',
      expandAll: '全部展开',
      collapseAll: '全部收起',
      tabAll: '全部',
      tabAlways: '常驻',
      tabOndemand: '按需',
      tabDisabled: '关闭',
      tabGlobal: '全局黑名单',
      tabUnloaded: '工具未启用',
      modeAlways: '常驻',
      modeOndemand: '按需',
      modeOff: '关闭',
      modeLabelPrefix: '模式：',
      statusGlobal: '全局黑名单',
      statusClosed: '本模式关闭',
      statusOndemand: '按需',
      statusAlways: '常驻',
      statusUnloaded: '插件未启用',
      statusPkgOff: '工具未启用',
      unlockedLiveTag: '有会话已加载',
      unblockGlobal: '移出黑名单',
      blacklistBtn: '拉黑',
      pkgClose: '整包关闭',
      pkgOndemand: '整包按需',
      pkgAlways: '整包恢复常驻',
      pkgBlacklist: '整包拉黑',
      pkgUnblacklist: '整包移出黑名单',
      runCodeTip: 'PTC 入口（保留）',
      hostBoundBadge: '不支持按需懒加载',
      hostBoundCuaLabelNative: '直接可用',
      hostBoundCuaLabelPtc: 'run_code 内 tools.cua 可用',
      hostBoundCuaNativeTip: '由电脑操作插件直接挂到每个会话自身的工具作用域（Agent 本层），不支持按需懒加载（也不支持关闭或全局拉黑），请直接按原有方式使用。',
      hostBoundCuaPtcTip: 'PTC 模式下模型直接函数入口只有 run_code，电脑操作在 run_code 程序内使用（tools.cua 或 bridge 连接的 cua）；它挂在会话本层，不支持按需懒加载（也不支持关闭或拉黑）。',
      ptcPresetNotice: '程序调用（PTC）会话模式说明：模型直接拿到的函数声明只有 run_code。下方其余工具（含 DSH 0.4.1+ 挂载在会话模式层的 cua / cua_run_code）是 run_code 程序内可调用的 tools.* 绑定——对它们设置「按需/关闭/拉黑」会从 tools.* 和 tools:sdk 提示词签名中隐藏并阻止程序内调用（按需工具在 run_code 里用 await tools.load_tools({ names: [...] }) 加载）。仅保留入口 run_code 不可折叠。',
      rootAllowBanner: '当前会话模式启用了原生工具白名单（allow 共 {n} 项）：列表仅显示白名单允许的工具，白名单外的工具在本模式无法通过策略开放（「工具未启用」候选池不混入白名单外工具）。',
      rootAllowNoLoaderBanner: '当前会话模式的 root 白名单（allow）未包含 load_tools，模型在本模式无法直接调用按需加载入口。为防止按需工具被折叠后无法加载，本模式已自动忽略「按需」设置（不折叠任何按需工具），并禁用「按需」选项。如需开启按需懒加载，请在该会话模式的 tool-registry-native 配置 allow 中加入 load_tools。',
      ondemandDisabledByRootTip: '当前会话模式的 root 白名单未包含 load_tools，不支持按需懒加载',
      emptyRows: '当前筛选条件下没有工具。',
      footerNote: '说明：「按需」工具一旦在某会话中被模型通过 load_tools 加载，就在该会话剩余时间内保持可用（重启/恢复会话也会根据会话记录自动恢复）。修改只影响对应会话模式的会话；所有配置优先级为：全局黑名单 > 本模式关闭 > 按需 > 常驻。',
      loadedToolsTip: '提示词说明段落也会随工具收起而自动隐藏、随加载恢复。',
      otherToolsPkg: '其他工具',
      allPackages: '全部插件包',
      clearSearch: '清空搜索词',
      clearPkgFilter: '清除插件筛选',
      resetFiltersAria: '重置筛选条件',
      resetFiltersTitle: '重置筛选条件：清空搜索词和插件包筛选，切回「全部」标签',
      loadingCatalog: '正在加载工具列表…',
      catalogLoadErr: '加载工具目录失败：',
      presetIdInfo: '当前会话模式 ID：{id} · 候选工具 {n} 个',
      toolCountUnit: '{n} 个工具',
      backTopTitle: '回到设置页顶部',
      backTopText: '↑ 回到顶部',
      pkgChipTip: '插件：{pkg}（点击按该插件筛选，再次点击取消）',
      blacklistBtnTip: '加入全局黑名单（所有会话模式封死），点顶部保存后生效',
      pkgOffTip: '插件已启用，但这个工具未向模型开放（可能是插件自身配置未开启该工具，或当前会话模式未包含）',
      pluginOffTip: '插件未启用（未在 Loader 中运行），该工具不会被模型使用',
      pkgHeaderOffTip: '该插件未启用（Loader 中未运行），这里的工具不会被模型使用',
      statusPluginOn: '插件已启用',
      bulkCloseTip: '把本分类工具设为关闭（在本会话模式彻底隐藏）',
      modeNameAgent: '智能体模式',
      modeNameStandard: '传统模式',
      modeNameChat: '聊天模式',
      modeNameMinimal: '极简模式',
      bulkOndemandTip: '把本分类工具设为按需（模型用 load_tools 按需加载）',
      bulkAlwaysTip: '把本分类工具恢复为常驻（自动跳过 run_code）',
      bulkBlacklistTip: '把本分类所有工具加入全局黑名单（自动跳过 run_code）',
      bulkUnblacklistTip: '把本分类工具从全局黑名单中移出（自动跳过 run_code）',
      bulkUnblacklistOk: '已把本分类 {n} 个工具移出全局黑名单草稿，点顶部「保存并应用」后生效。',
      bulkUnblacklistNone: '本分类工具当前不在全局黑名单中。',
      blacklistEmpty: '没有可加入黑名单的工具。',
      blacklistAlready: '这些工具已经都在全局黑名单里了。',
      blacklistOneOk: '已把 {name} 加入全局黑名单草稿，点顶部「保存并应用」后生效。',
      blacklistManyOk: '已把 {n} 个工具加入全局黑名单草稿，点顶部「保存并应用」后生效。',
      saveUnsupported: '当前环境不支持配置写入',
      saveRefused: '配置写入被拒绝（控制器返回失败），请重试',
      tokenTipAlways: '完整定义估算为 {tok}（当前为常驻：每轮对话都把完整参数发给模型）。\n估算口径：name + description + parameters 的 JSON 字符数 ÷ 4，不含接口外层包装字段。',
      tokenTipOndemand: '完整定义估算为 {tok}。\n当前为按需：平时只在 load_tools 目录中占一行工具名与摘要，模型调用 load_tools 加载后才把完整定义加入上下文。',
      tokenTipHidden: '完整定义估算为 {tok}。\n当前已对本模型隐藏/封禁，不占模型上下文 token。',
      tokenTipUnloaded: '完整定义估算为 {tok}。\n当前未向模型开放，不占模型上下文 token。',
      tokenTipPtc: 'PTC 声明块估算为 {tok}（当前：{state}）。\nPTC 模式下模型原生工具列表只有 run_code，其余工具常驻在系统提示词的 tools:sdk 代码声明段里。\n估算口径：用宿主 renderToolsSdk 实际生成的该工具声明块字符数 ÷ 4（非 JSON schema 长度，例如参数转 TS 类型失败的工具会显示为 args: unknown）。',
      pkgTokTipPtc: '基于当前列表中显示的 {n} 个工具估算（清空筛选看整包完整总量）：\n· 声明块合计：{total}（这些绑定全部声明在 tools:sdk 中时的体量）\n· 当前常驻绑定：{always}（当前实际保留在 tools:sdk 提示词段落中的绑定声明文本占用）\n· 按需折叠绑定完整声明：{ondemand}（折叠后从 tools:sdk 隐藏，平时只占 load_tools 目录一行摘要）\n· 关闭 / 全局黑名单 / 未启用：当前不占 token\n\n估算口径：PTC 下模型只收到 run_code 的 JSON schema，其余工具以宿主 renderToolsSdk 生成的 TypeScript 声明块常驻于 tools:sdk，故按实际声明块字符数 ÷ 4 估算。',
      pkgTokTotal: '合计 {tok}',
      pkgTokAlways: '当前常驻 {tok}',
      pkgTokOndemand: '按需折叠 {tok}',
      pkgTokTip: '基于当前列表中显示的 {n} 个工具估算（清空筛选可看整包完整总量）：\n· 完整定义合计：{total}（全部常驻时约占这么多）\n· 当前常驻部分：{always}（每轮全量发送给模型的部分）\n· 按需折叠部分完整定义：{ondemand}（平时只占目录摘要一行，此处标出其完整定义体量便于对比）\n· 关闭 / 全局黑名单 / 未启用工具：当前不占 token（其完整定义仍计入「合计」便于评估插件体量）\n\n估算口径：name + description + parameters 的 JSON 长度 ÷ 4。',
    }

    const EN = {
      nav: 'Tool Policy',
      title: 'Tool Policy',
      versionTag: '0.1.14',
      subtitle: 'Manage tools per session mode: Always-on (full schemas sent every turn), On-demand (only a one-line catalog until the model loads them via load_tools), Off (disabled in this session mode), and Global blacklist (hard-blocked in every session mode). Edits are kept as a draft until you click Save & Apply.',
      guideTitle: '30-second guide: Always-on / On-demand / Off / Global blacklist',
      guideCollapse: 'Hide guide',
      guideExpand: 'Show guide',
      guideAlwaysTitle: 'Always-on (default)',
      guideAlwaysText: 'Full parameter schemas are sent to the model every turn and can be called directly. Best for high-frequency tools used in almost every task.',
      guideOndemandTitle: 'On-demand (lazy-loaded)',
      guideOndemandText: 'Only "tool name + one-line summary" is listed in the load_tools catalog (saving schema tokens). When needed, the model calls load_tools to load full schemas and then calls the tool directly.',
      guideClosedTitle: 'Off',
      guideClosedText: 'Completely hidden and blocked in this session mode only. Best for tools a session mode never needs.',
      guideGlobalTitle: 'Global blacklist',
      guideGlobalText: 'Hard-blocked across all session modes and sessions with top priority (cannot be re-enabled as Always-on or On-demand). Best for plugin tools you never want to expose.',
      guideWhyName: 'Why the loader tool is named load_tools: the name literally says "load tools into context", making it obvious to the model that calling it unlocks tools rather than just listing them.',
      guideStepsTitle: 'Three steps to get started (web tools example)',
      guideStep1: '1. In the Tool List below, switch the dropdown on web_search and web_fetch to "Mode: On-demand" (or click "Set package on-demand" on the web plugin category header).',
      guideStep2: '2. Click "Save & Apply" in the sticky bar at the top.',
      guideStep3: '3. Ask a web-research question in a session using this session mode. The model recognizes web_search from the on-demand catalog, calls load_tools({ names: ["web_search", "web_fetch"] }) first, then calls web_search directly. Loaded tools stay available for the rest of that session.',
      guideBlacklistTip: 'Where to manage the global blacklist: click "Blacklist" on any tool row or on a category header; click the "Global blacklist" stat card above (or the filter tab below) to view all blacklisted tools and restore them with "Unblock / Unblock package". Every stat card scrolls to the list automatically.',
      refreshCatalog: 'Refresh tools',
      refreshing: 'Refreshing…',
      discard: 'Discard changes',
      save: 'Save & Apply',
      saving: 'Saving…',
      dirtyBadge: 'Unsaved changes',
      cleanBadge: 'Saved',
      saveOk: 'Saved & applied (takes effect immediately and persisted)',
      saveFail: 'Save failed: ',
      globalTitle: 'Global blacklist (all session modes)',
      globalHint: 'Highest priority across all session modes.',
      globalPlaceholder: 'Enter a tool name to ban globally',
      addBtn: 'Add',
      fillDefault: 'Fill defaults',
      viewInList: 'View {n} item(s) below →',
      jumpToList: 'Jump to list',
      presetSelectTitle: 'Choose a session mode to configure (each mode is independent):',
      clickToFilter: 'Click a card to filter the list below (auto-scrolls to tool list)',
      statAlways: 'Always-on',
      statOndemand: 'On-demand',
      statClosed: 'Off',
      statGlobal: 'Global blacklist',
      statUnloaded: 'Not enabled',
      statOndemandSub: 'One-line catalog only until model calls load_tools',
      statAlwaysSub: 'Full schemas visible to the model every turn',
      statClosedSub: 'Hidden and blocked in this session mode',
      statGlobalSub: 'Blocked uniformly in all session modes',
      statUnloadedSub: 'Tools from inactive plugins or not enabled by plugin settings / session mode',
      ondemandSummary: 'Current session mode on-demand list: {n} tools (model loads them via load_tools)',
      clearOndemand: 'Clear on-demand list (restore all to Always-on)',
      catalogTitle: 'Tool List (Session mode: {preset})',
      searchPlaceholder: 'Search tool name, description or plugin…',
      viewPlugin: 'By plugin',
      viewFlat: 'Flat view',
      expandAll: 'Expand all',
      collapseAll: 'Collapse all',
      tabAll: 'All',
      tabAlways: 'Always-on',
      tabOndemand: 'On-demand',
      tabDisabled: 'Off',
      tabGlobal: 'Blacklist',
      tabUnloaded: 'Not enabled',
      modeAlways: 'Always-on',
      modeOndemand: 'On-demand',
      modeOff: 'Off',
      modeLabelPrefix: 'Mode: ',
      statusGlobal: 'Global blacklist',
      statusClosed: 'Off in mode',
      statusOndemand: 'On-demand',
      statusAlways: 'Always-on',
      statusUnloaded: 'Plugin inactive',
      statusPkgOff: 'Tool not enabled',
      unlockedLiveTag: 'Loaded in session',
      unblockGlobal: 'Unblock',
      blacklistBtn: 'Blacklist',
      pkgClose: 'Set package Off',
      pkgOndemand: 'Set package on-demand',
      pkgAlways: 'Set package Always-on',
      pkgBlacklist: 'Blacklist package',
      pkgUnblacklist: 'Unblock package',
      runCodeTip: 'PTC entry (reserved)',
      hostBoundBadge: 'Lazy load not supported',
      hostBoundCuaLabelNative: 'Always available',
      hostBoundCuaLabelPtc: 'tools.cua inside run_code',
      hostBoundCuaNativeTip: 'Registered by the computer-use plugin into each Agent\'s own scope layer. On-demand lazy loading is not supported (nor Off or Global Blacklist); use it directly as before.',
      hostBoundCuaPtcTip: 'In PTC (Agent Mode / program tool calling) the only direct model entry is run_code; computer use runs inside run_code (tools.cua or bridge cua) and lives in the Agent\'s own layer, so on-demand lazy loading is not supported.',
      ptcPresetNotice: 'PTC (programmatic tool calling) session mode: the model\'s only direct function declaration is run_code. Other rows below (including cua / cua_run_code mounted on the session mode layer in DSH 0.4.1+) are tools.* bindings callable inside run_code — setting On-demand / Off / Blacklist hides them from tools.* and tools:sdk and blocks program calls (load on-demand tools via await tools.load_tools({ names: [...] })). Only the reserved run_code entry cannot be folded.',
      rootAllowBanner: 'This session mode has a native root allow whitelist ({n} entries): only whitelisted tools are listed and tools outside the whitelist cannot be enabled by policy here.',
      rootAllowNoLoaderBanner: 'This session mode\'s root allow list does not include load_tools, so the model cannot call the lazy loader here. To prevent tools from being hidden behind an unreachable loader, On-demand settings are ignored for this mode (no on-demand tools are hidden) and the On-demand option is disabled. Add load_tools to tool-registry-native allow to enable lazy loading.',
      ondemandDisabledByRootTip: 'On-demand lazy loading is disabled because load_tools is not in this session mode\'s root allow list',
      emptyRows: 'No tools match the current filters.',
      footerNote: 'Note: once an "On-demand" tool is loaded via load_tools in a session, it stays available for the rest of that session (also restored on restart/resume from the session log). Priority: Global blacklist > Off in mode > On-demand > Always-on.',
      loadedToolsTip: 'Prompt guidance sections are hidden when tools are folded and restored when loaded.',
      otherToolsPkg: 'Other tools',
      allPackages: 'All plugins',
      clearSearch: 'Clear search',
      clearPkgFilter: 'Clear plugin filter',
      resetFiltersAria: 'Reset filters',
      resetFiltersTitle: 'Reset filters: clear search and plugin filter and switch to "All"',
      loadingCatalog: 'Loading tools…',
      catalogLoadErr: 'Failed to load tool catalog: ',
      presetIdInfo: 'Session mode ID: {id} · {n} candidate tools',
      toolCountUnit: '{n} tools',
      backTopTitle: 'Back to top',
      backTopText: '↑ Top',
      pkgChipTip: 'Plugin: {pkg} (click to filter by this plugin, click again to clear)',
      blacklistBtnTip: 'Add to global blacklist (all session modes); click Save & Apply to take effect',
      pkgOffTip: 'Plugin is enabled, but this tool is not exposed to the model (may be off in plugin settings or not included by this session mode)',
      pluginOffTip: 'Plugin is not active (not running in loader); this tool is not available to the model',
      pkgHeaderOffTip: 'Plugin is not active (not running in loader); tools here are not used by the model',
      statusPluginOn: 'Plugin enabled',
      bulkCloseTip: 'Set tools in this category to Off (hidden in this session mode)',
      modeNameAgent: 'Agent Mode',
      modeNameStandard: 'Legacy mode',
      modeNameChat: 'Chat mode',
      modeNameMinimal: 'Minimal mode',
      bulkOndemandTip: 'Set tools in this category to On-demand (model loads via load_tools)',
      bulkAlwaysTip: 'Restore tools in this category to Always-on (skips run_code)',
      bulkBlacklistTip: 'Add all tools in this category to global blacklist (skips run_code)',
      bulkUnblacklistTip: 'Remove tools in this category from global blacklist (skips run_code)',
      bulkUnblacklistOk: 'Removed {n} tools in this category from global blacklist draft. Click Save & Apply to apply.',
      bulkUnblacklistNone: 'No tools in this category are currently on the global blacklist.',
      blacklistEmpty: 'No tools to add to the blacklist.',
      blacklistAlready: 'These tools are already on the global blacklist.',
      blacklistOneOk: 'Added {name} to global blacklist draft. Click Save & Apply to apply.',
      blacklistManyOk: 'Added {n} tools to global blacklist draft. Click Save & Apply to apply.',
      saveUnsupported: 'Settings write is not supported in this environment',
      saveRefused: 'Settings write was refused (controller returned failure), please retry',
      tokenTipAlways: 'Full schema estimate: {tok} (currently Always-on: full parameters are sent to the model every turn).\nFormula: JSON length of name + description + parameters ÷ 4, excluding outer API envelope fields.',
      tokenTipOndemand: 'Full schema estimate: {tok}.\nCurrently On-demand: only one summary line is listed in the load_tools catalog until the model calls load_tools, which then adds the full schema to context.',
      tokenTipHidden: 'Full schema estimate: {tok}.\nCurrently hidden/blocked from the model, costing 0 context tokens.',
      tokenTipUnloaded: 'Full schema estimate: {tok}.\nCurrently not exposed to the model, costing 0 context tokens.',
      tokenTipPtc: 'PTC declaration block estimate: {tok} (current: {state}).\nOn a PTC root only run_code is a native tool; other bindings live in the tools:sdk system prompt section.\nFormula: character length of this binding\'s block rendered by the host\'s renderToolsSdk ÷ 4 (not JSON schema length — e.g. parameters that fail TS projection render as args: unknown).',
      pkgTokTipPtc: 'Estimated over the {n} tool(s) shown (clear filters for whole-package totals):\n· Full declaration total: {total} (cost if all are declared in tools:sdk)\n· Currently Always-on bindings: {always} (declaration text currently present in tools:sdk)\n· Full declarations of On-demand tools: {ondemand} (hidden from tools:sdk while folded; only one summary line in load_tools remains)\n· Off / Blacklisted / Not-enabled: 0 current cost\n\nFormula: on a PTC root only run_code ships as JSON schema, other bindings ship as TypeScript declarations in tools:sdk rendered by host renderToolsSdk, so estimate block characters ÷ 4.',
      pkgTokTotal: 'Total {tok}',
      pkgTokAlways: 'Always-on {tok}',
      pkgTokOndemand: 'Folded {tok}',
      pkgTokTip: 'Estimated over the {n} tool(s) currently shown in this list (clear filters to see whole-plugin totals):\n· Full-schema total: {total} (approximate cost if all are Always-on)\n· Currently Always-on: {always} (full schemas sent every turn)\n· Full schemas of On-demand tools: {ondemand} (only one catalog line each is sent normally; shown here for comparison)\n· Off / Blacklisted / Not-enabled tools: 0 current cost (their full schemas still count toward Total to show plugin size)\n\nFormula: JSON length of name + description + parameters ÷ 4.',
    }

    const EMPTY_LOCALE_SNAP = Object.freeze({ active: '' })
    const EMPTY_CONTROLLER_SNAP = Object.freeze({ value: null, revision: 0 })
    const OTHER_PKG = '__other_tools__'
    const GUIDE_COLLAPSED_KEY = 'dsh-tool-policy:guide-collapsed'
    const NON_RESTRICTABLE_NAMES = new Set(['run_code', 'cua', 'cua_run_code'])
    // Matches host dsh-client-ui-agent-preset presetDisplayText(): built-in presets publish no
    // config.name, so their label comes from the dictionary (ptc -> 智能体模式 / Agent Mode, etc.).
    const BUILT_IN_MODE_NAME_KEYS = { ptc: 'modeNameAgent', standard: 'modeNameStandard', chat: 'modeNameChat', minimal: 'modeNameMinimal' }
    function presetDisplayName(p, t) {
      if (p && typeof p.name === 'string' && p.name.trim()) return p.name
      const key = p?.id ? BUILT_IN_MODE_NAME_KEYS[p.id] : undefined
      return key ? t(key) : (p?.id || '')
    }
    const cleanRestrictableNames = (value, nrSet = NON_RESTRICTABLE_NAMES) => normalizeStrings(value).filter((n) => !nrSet.has(n))
    const CJK_RE = /[\u3400-\u9fff]/
    const hasCJK = (s) => CJK_RE.test(String(s || ''))

    function pickChineseDesc(text) {
      const s = String(text || '').trim()
      if (!s || !hasCJK(s)) return ''
      const parts = s.split(/\s*[|·]\s*/).map((p) => p.trim()).filter(Boolean)
      const zhParts = parts.filter((p) => hasCJK(p))
      if (zhParts.length > 0 && zhParts.length < parts.length) return zhParts.join(' · ')
      return s
    }

    const styles = {
      page: { display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 1160, color: 'var(--dsw-alias-label-primary)' },
      stickyBar: { position: 'sticky', top: 0, zIndex: 30, background: 'transparent' },
      stickyInner: {
        background: 'var(--dsw-alias-bg-layer-1)',
        border: '1px solid var(--dsw-alias-border-l2)', borderRadius: 12,
        padding: '9px 14px', boxShadow: '0 6px 18px rgba(0, 0, 0, 0.22)',
        display: 'flex', flexDirection: 'column', gap: 6,
      },
      backTopBtn: {
        position: 'sticky', bottom: 14, alignSelf: 'flex-end', zIndex: 25,
        marginTop: -4, marginBottom: 4, marginRight: 4,
        padding: '7px 13px', borderRadius: 20,
        border: '1px solid var(--dsw-alias-brand-primary)',
        background: 'var(--dsw-alias-bg-layer-2)', color: 'var(--dsw-alias-label-primary)',
        fontSize: 12.5, fontWeight: 600, cursor: 'pointer', boxShadow: '0 4px 14px rgba(0,0,0,0.25)',
      },
      card: {
        border: '1px solid var(--dsw-alias-border-l2)', borderRadius: 12, padding: 14,
        background: 'var(--dsw-alias-bg-layer-1)', display: 'flex', flexDirection: 'column', gap: 10,
      },
      guideCard: {
        border: '1px solid var(--dsw-alias-border-l2)', borderRadius: 12, padding: '12px 14px',
        background: 'var(--dsw-alias-bg-layer-2)', display: 'flex', flexDirection: 'column', gap: 10,
      },
      subTitle: { margin: 0, fontSize: 14.5, fontWeight: 600 },
      hint: { margin: 0, fontSize: 12, lineHeight: 1.65, color: 'var(--dsw-alias-label-secondary)' },
      row: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
      btn: {
        padding: '6px 12px', borderRadius: 8, fontSize: 12.5, cursor: 'pointer',
        border: '1px solid var(--dsw-alias-border-l2)', background: 'var(--dsw-alias-bg-layer-2)', color: 'var(--dsw-alias-label-primary)',
      },
      primaryBtn: {
        padding: '6px 14px', borderRadius: 8, fontSize: 12.5, cursor: 'pointer', fontWeight: 600,
        border: '1px solid var(--dsw-alias-brand-primary)', background: 'var(--dsw-alias-bg-layer-2)', color: 'var(--dsw-alias-brand-primary)',
      },
      input: {
        padding: '6px 10px', borderRadius: 8, border: '1px solid var(--dsw-alias-border-l2)',
        background: 'var(--dsw-alias-bg-layer-2)', color: 'var(--dsw-alias-label-primary)', fontSize: 12.5,
      },
      select: {
        padding: '5px 10px', borderRadius: 8, border: '1px solid var(--dsw-alias-border-l2)',
        background: 'var(--dsw-alias-bg-layer-2)', color: 'var(--dsw-alias-label-primary)', fontSize: 12.5, cursor: 'pointer',
      },
      badge: {
        display: 'inline-flex', alignItems: 'center', padding: '2px 8px', borderRadius: 6, fontSize: 11.5,
        border: '1px solid var(--dsw-alias-border-l2)', background: 'var(--dsw-alias-bg-layer-2)', color: 'var(--dsw-alias-label-secondary)',
      },
      tab: {
        padding: '6px 12px', borderRadius: 8, fontSize: 12.5, cursor: 'pointer',
        border: '1px solid var(--dsw-alias-border-l2)', background: 'transparent', color: 'var(--dsw-alias-label-secondary)',
      },
      tabActive: { background: 'var(--dsw-alias-bg-layer-2)', color: 'var(--dsw-alias-label-primary)', border: '1px solid var(--dsw-alias-brand-primary)', fontWeight: 600 },
      statGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 10 },
      statCard: { border: '1px solid var(--dsw-alias-border-l2)', borderRadius: 10, padding: '10px 12px', background: 'var(--dsw-alias-bg-layer-2)', display: 'flex', flexDirection: 'column', gap: 4, color: 'var(--dsw-alias-label-primary)' },
      toolRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '10px 12px', borderBottom: '1px solid var(--dsw-alias-border-l1)', flexWrap: 'wrap' },
      toolMeta: { display: 'flex', flexDirection: 'column', gap: 5, minWidth: 220, flex: 1 },
      toolName: { fontFamily: 'ui-monospace, SFMono-Regular, Consolas, monospace', fontSize: 12.5, fontWeight: 600 },
      toolDesc: { fontSize: 12, color: 'var(--dsw-alias-label-secondary)', lineHeight: 1.5, wordBreak: 'break-word' },
      pkgGroupCard: { border: '1px solid var(--dsw-alias-border-l2)', borderRadius: 10, overflow: 'hidden' },
      pkgGroupHead: { display: 'flex', flexDirection: 'column', alignItems: 'stretch', justifyContent: 'flex-start', gap: 8, padding: '8px 12px', background: 'var(--dsw-alias-bg-layer-2)', borderBottom: '1px solid var(--dsw-alias-border-l2)' },
      mono: { fontFamily: 'ui-monospace, SFMono-Regular, Consolas, monospace', fontSize: 12, fontWeight: 600 },
    }

    const normalizeStrings = (value) => Array.isArray(value)
      ? [...new Set(value.map((item) => String(item ?? '').trim()).filter((item) => item && item !== 'run_code'))]
      : []

    function globMatch(name, pattern) {
      if (typeof pattern !== 'string' || !pattern) return false
      if (!pattern.includes('*') && !pattern.includes('?')) return name === pattern
      let out = '^'
      for (const ch of pattern) {
        if (ch === '*') out += '.*'
        else if (ch === '?') out += '.'
        else out += ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      }
      try { return new RegExp(out + '$').test(name) } catch { return false }
    }

    function matchesAny(name, patterns) {
      return Array.isArray(patterns) && patterns.some((p) => globMatch(name, p))
    }

    /**
     * Flat per-preset policy { ondemand, disabled } with legacy group migration.
     * poolNames (optional) expands legacy patterns so nothing configured is lost.
     */
    function normalizePresetClient(raw, poolNames = [], nrSet = NON_RESTRICTABLE_NAMES) {
      if (!raw || typeof raw !== 'object') return { ondemand: [], disabled: [] }
      const disabled = new Set(cleanRestrictableNames(raw.disabled, nrSet))
      const ondemand = new Set(cleanRestrictableNames(raw.ondemand, nrSet))
      if (Array.isArray(raw.groups)) {
        for (const g of raw.groups) {
          if (!g || typeof g !== 'object') continue
          const loading = g.loading === 'off' ? 'off' : (g.loading === 'always' ? 'always' : 'ondemand')
          const members = new Set(cleanRestrictableNames(g.tools, nrSet))
          if (Array.isArray(g.patterns) && poolNames.length > 0) {
            for (const n of poolNames) if (!nrSet.has(n) && matchesAny(n, g.patterns)) members.add(n)
          }
          for (const m of members) {
            if (nrSet.has(m)) continue
            if (loading === 'off') { disabled.add(m); ondemand.delete(m) }
            else if (loading === 'ondemand') { if (!disabled.has(m)) ondemand.add(m) }
            else ondemand.delete(m)
          }
          for (const m of cleanRestrictableNames(g.disabled, nrSet)) { disabled.add(m); ondemand.delete(m) }
        }
      }
      for (const n of nrSet) { disabled.delete(n); ondemand.delete(n) }
      for (const d of disabled) ondemand.delete(d)
      return { ondemand: [...ondemand].sort(), disabled: [...disabled].sort() }
    }

    function cleanPresetsForSave(presetsDraft, poolByPreset = {}, nrSet = NON_RESTRICTABLE_NAMES) {
      const out = {}
      for (const [pid, raw] of Object.entries(presetsDraft || {})) {
        if (!raw || typeof raw !== 'object') continue
        const n = normalizePresetClient(raw, poolByPreset[pid] || [], nrSet)
        if (n.ondemand.length === 0 && n.disabled.length === 0) continue
        const item = {}
        if (n.ondemand.length > 0) item.ondemand = n.ondemand
        if (n.disabled.length > 0) item.disabled = n.disabled
        out[pid] = item
      }
      return out
    }

    function stableServerSnapshot(value, poolByPreset = {}, nrSet = NON_RESTRICTABLE_NAMES) {
      return JSON.stringify({
        deny: cleanRestrictableNames(value?.deny, nrSet),
        presets: cleanPresetsForSave(value?.presets || {}, poolByPreset, nrSet),
      })
    }

    function apiEndpoint(name) {
      try { return new URL(`api/tool-policy/${name}`, document.baseURI).toString() } catch { return `/api/tool-policy/${name}` }
    }

    async function fetchCatalog(force) {
      const res = await fetch(apiEndpoint('catalog'), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ force: Boolean(force) }),
        signal: AbortSignal.timeout(20000),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok || !data?.ok) throw new Error(data?.error || `HTTP ${res.status}`)
      return data
    }

    function fmtTok(n) { return `~${Number(n || 0).toLocaleString()} tok` }
    function rowTokens(row, ptcRoot = false) {
      const n = Number(ptcRoot ? row?.sdkTokens : row?.tokens)
      if (Number.isFinite(n) && n > 0) return n
      const m = Number(row?.tokens)
      return Number.isFinite(m) && m > 0 ? m : 50
    }
    function sumRowTokens(rows, pred, ptcRoot = false) {
      let sum = 0
      for (const r of rows) if (!pred || pred(r)) sum += rowTokens(r, ptcRoot)
      return sum
    }

    function ToolPolicyPage(props) {
      const localeRt = props.localeRuntime || null
      const localeSnap = React.useSyncExternalStore(
        React.useCallback((cb) => (localeRt && typeof localeRt.subscribe === 'function' ? localeRt.subscribe(cb) : () => {}), [localeRt]),
        React.useCallback(() => (localeRt && typeof localeRt.getSnapshot === 'function' ? localeRt.getSnapshot() : EMPTY_LOCALE_SNAP), [localeRt]),
      )
      const activeLocale = String(localeSnap?.active || '')
      const isZh = activeLocale ? activeLocale.toLowerCase().startsWith('zh') : true
      const boundT = React.useMemo(() => (localeRt && typeof localeRt.bind === 'function' ? localeRt.bind(NS) : null), [localeRt])

      const t = (key, params) => {
        let s
        if (typeof props.t === 'function') {
          const v = props.t(key)
          if (typeof v === 'string' && v !== key) s = v
        }
        if (s === undefined && boundT) {
          const v = boundT(key)
          if (typeof v === 'string' && v !== key) s = v
        }
        if (s === undefined) s = (isZh ? ZH[key] : (EN[key] ?? ZH[key])) ?? key
        if (params) for (const [k, v] of Object.entries(params)) s = String(s).replaceAll(`{${k}}`, String(v))
        return s
      }

      const resolveLocalized = (obj) => {
        if (!obj) return ''
        if (typeof obj === 'string') return obj
        if (typeof obj !== 'object') return ''
        if (localeRt && typeof localeRt.resolveText === 'function') {
          try { return localeRt.resolveText(obj) || '' } catch { /* fallback */ }
        }
        const baseLang = activeLocale.split('-')[0]
        return obj[activeLocale] || obj[baseLang] || (isZh ? (obj.zh || obj.en) : (obj.en || obj.zh)) || ''
      }

      // fallbackController subscribes to the live config mirror store; prefer it over static props.form.state.
      const controller = props.fallbackController
      const controllerSnap = React.useSyncExternalStore(
        React.useCallback((cb) => (controller ? controller.subscribe(cb) : () => {}), [controller]),
        React.useCallback(() => (controller ? controller.getSnapshot() : EMPTY_CONTROLLER_SNAP), [controller]),
      )
      const snap = controllerSnap || (props.form?.state ? props.form.state : { value: {}, revision: 0 })
      const [savedOverride, setSavedOverride] = React.useState(null)
      const serverVal = savedOverride || snap?.value || {}

      const [catalog, setCatalog] = React.useState(null)
      const poolByPreset = React.useMemo(() => {
        const map = {}
        if (catalog?.presetTools) {
          for (const [pid, list] of Object.entries(catalog.presetTools)) map[pid] = (list || []).map((r) => r.name).filter(Boolean)
        }
        return map
      }, [catalog])

      const cuaRestrictable = catalog?.cuaRestrictable === true
      const nrSet = React.useMemo(() => (cuaRestrictable ? new Set(['run_code']) : NON_RESTRICTABLE_NAMES), [cuaRestrictable])
      const serverKey = stableServerSnapshot(serverVal, poolByPreset, nrSet)
      const [draftDeny, setDraftDeny] = React.useState(() => cleanRestrictableNames(serverVal.deny, nrSet))
      const [draftPresets, setDraftPresets] = React.useState(() => {
        const raw = serverVal.presets && typeof serverVal.presets === 'object' ? JSON.parse(JSON.stringify(serverVal.presets)) : {}
        return raw
      })
      const [saving, setSaving] = React.useState(false)
      const [notice, setNotice] = React.useState(null)
      const [showGuide, setShowGuide] = React.useState(() => {
        try { return window.localStorage?.getItem(GUIDE_COLLAPSED_KEY) !== '1' } catch { return true }
      })

      const [catalogLoading, setCatalogLoading] = React.useState(false)
      const [catalogErr, setCatalogErr] = React.useState('')
      const [activePresetId, setActivePresetId] = React.useState('')

      const [query, setQuery] = React.useState('')
      const [statusTab, setStatusTab] = React.useState('all')
      const [pkgFilter, setPkgFilter] = React.useState('all')
      const [viewMode, setViewMode] = React.useState('plugin')
      const [collapsedPkgs, setCollapsedPkgs] = React.useState({})
      const catalogSectionRef = React.useRef(null)
      const pageTopRef = React.useRef(null)
      const [stickyTop, setStickyTop] = React.useState(0)

      // Once mirror pushes a newer revision from Host, hand baseline back to live snapshot.
      React.useEffect(() => { if (savedOverride !== null) setSavedOverride(null) }, [snap?.revision])

      React.useEffect(() => {
        const computeOffset = () => {
          try {
            let scrollContainer = null
            let sc = pageTopRef.current?.parentElement || null
            while (sc && sc !== document.body && sc !== document.documentElement) {
              const ov = window.getComputedStyle ? window.getComputedStyle(sc).overflowY : ''
              if (ov === 'auto' || ov === 'scroll' || ov === 'overlay') { scrollContainer = sc; break }
              sc = sc.parentElement
            }
            const containerTop = scrollContainer ? (scrollContainer.getBoundingClientRect().top + (scrollContainer.clientTop || 0)) : 0
            const tabLeaf = [...document.querySelectorAll('button, a, [role="tab"], div, span')]
              .find((el) => el.childElementCount === 0 && (el.textContent || '').trim() === '插件市场')
            const setTopIfChanged = (next) => setStickyTop((prev) => (prev === next ? prev : next))
            if (tabLeaf) {
              let targetBottom = null
              let cur = tabLeaf.parentElement
              while (cur && cur !== document.body) {
                const st = window.getComputedStyle ? window.getComputedStyle(cur) : null
                if (st && (st.position === 'sticky' || st.position === 'fixed')) {
                  const rect = cur.getBoundingClientRect()
                  if (rect.height > 20 && rect.bottom > 20) { targetBottom = rect.bottom; break }
                }
                cur = cur.parentElement
              }
              if (targetBottom === null) {
                const rowEl = tabLeaf.closest('[class*="tabs"], [class*="tab"], nav') || tabLeaf.parentElement
                const rowRect = rowEl?.getBoundingClientRect?.()
                if (rowRect && rowRect.bottom > 20) targetBottom = rowRect.bottom
              }
              if (targetBottom !== null) {
                setTopIfChanged(Math.max(0, Math.round(targetBottom - containerTop)))
                return
              }
            }
            setTopIfChanged(0)
          } catch { setStickyTop(0) }
        }
        computeOffset()
        window.addEventListener('resize', computeOffset)
        window.addEventListener('scroll', computeOffset, true)
        return () => {
          window.removeEventListener('resize', computeOffset)
          window.removeEventListener('scroll', computeOffset, true)
        }
      }, [])

      React.useEffect(() => {
        const v = JSON.parse(serverKey)
        setDraftDeny(v.deny)
        setDraftPresets(v.presets)
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, [serverKey])

      const loadCatalog = React.useCallback(async (force = false) => {
        setCatalogLoading(true)
        try {
          const data = await fetchCatalog(force)
          setCatalog(data)
          setCatalogErr('')
          setActivePresetId((prev) => prev && data.presets.some((p) => p.id === prev) ? prev : (data.presets[0]?.id || ''))
        } catch (error) {
          setCatalogErr(String(error?.message || error))
        } finally {
          setCatalogLoading(false)
        }
      }, [])

      React.useEffect(() => { void loadCatalog(false) }, [loadCatalog])

      // Persist guide collapse state in Host storage (~/.dsh/tool-policy-ui-prefs.json) so it
      // survives DSH Host restarts where the GUI origin port changes (localStorage is port-scoped).
      React.useEffect(() => {
        let cancelled = false
        fetch(apiEndpoint('ui-prefs'), {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: '{}',
          signal: AbortSignal.timeout(10000),
        }).then((r) => r.json()).then((data) => {
          if (cancelled || !data?.ok || !data.prefs) return
          const collapsed = Boolean(data.prefs.guideCollapsed)
          setShowGuide(!collapsed)
          try { window.localStorage?.setItem(GUIDE_COLLAPSED_KEY, collapsed ? '1' : '0') } catch { /* ignore */ }
        }).catch(() => { /* keep localStorage fallback */ })
        return () => { cancelled = true }
      }, [])

      const setGuideOpen = (nextOpen) => {
        setShowGuide(nextOpen)
        try { window.localStorage?.setItem(GUIDE_COLLAPSED_KEY, nextOpen ? '0' : '1') } catch { /* ignore */ }
        fetch(apiEndpoint('ui-prefs'), {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ guideCollapsed: !nextOpen }),
          signal: AbortSignal.timeout(10000),
        }).catch(() => { /* already cached in localStorage */ })
      }

      const currentDraftKey = JSON.stringify({
        deny: cleanRestrictableNames(draftDeny, nrSet),
        presets: cleanPresetsForSave(draftPresets, poolByPreset, nrSet),
      })
      const isDirty = currentDraftKey !== serverKey

      const updatePresetDraft = (pid, updater) => {
        if (!pid) return
        setDraftPresets((prev) => {
          const cur = prev[pid] ? normalizePresetClient(prev[pid], poolByPreset[pid] || [], nrSet) : { ondemand: [], disabled: [] }
          return { ...prev, [pid]: updater(cur) }
        })
      }

      const onSave = async () => {
        setSaving(true)
        try {
          const cleanDeny = cleanRestrictableNames(draftDeny, nrSet)
          const cleanPresets = cleanPresetsForSave(draftPresets, poolByPreset, nrSet)
          const ops = [
            { op: 'set', path: ['deny'], value: cleanDeny },
            { op: 'set', path: ['presets'], value: cleanPresets },
          ]
          // Primary path: Host HTTP bridge -> settings.mutate with real error text surfaced.
          let savedViaBridge = false
          try {
            const res = await fetch(apiEndpoint('save'), {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ ops }),
              signal: AbortSignal.timeout(20000),
            })
            const data = await res.json().catch(() => null)
            if (res.ok && data) {
              if (!data.ok) throw new Error(data.error || `HTTP ${res.status}`)
              savedViaBridge = true
              setSavedOverride(data.value && typeof data.value === 'object' ? data.value : { deny: cleanDeny, presets: cleanPresets })
            } else if (res.status !== 404) {
              throw new Error(data?.error || `HTTP ${res.status}`)
            }
          } catch (err) {
            if (err?.name === 'AbortError' || /host refused|not volatile|已被|配置/i.test(String(err?.message || ''))) throw err
            // Network-level failure reaching bridge -> fall back to controller.mutate below.
            if (err && err.message && !/fetch|network|Failed/i.test(err.message) && !/HTTP/.test(err.message)) throw err
          }

          if (!savedViaBridge) {
            const mutator = props.form?.mutate
              ? (o) => props.form.mutate(o)
              : (typeof controller?.mutate === 'function' ? (o) => controller.mutate(o) : null)
            if (!mutator) throw new Error(t('saveUnsupported'))
            const ok = await mutator(ops)
            if (ok === false) throw new Error(t('saveRefused'))
            setSavedOverride({ deny: cleanDeny, presets: cleanPresets })
          }

          setNotice({ kind: 'ok', text: t('saveOk') })
          void loadCatalog(false)
        } catch (error) {
          setNotice({ kind: 'err', text: `${t('saveFail')}${String(error?.message || error)}` })
        } finally {
          setSaving(false)
        }
      }

      const presetsList = catalog?.presets || []
      const presetNames = React.useMemo(() => {
        const map = {}
        for (const p of presetsList) map[p.id] = presetDisplayName(p, t)
        return map
      }, [presetsList, isZh])
      const presetId = activePresetId || presetsList[0]?.id || ''
      const isPtcRoot = catalog?.presetRootKinds?.[presetId] === 'ptc'
      const rawRootAllow = catalog?.presetRootAllows?.[presetId]
      const rootAllow = Array.isArray(rawRootAllow) ? rawRootAllow : null
      const hasRootAllow = rootAllow !== null
      const onDemandSupported = !hasRootAllow || rootAllow.includes('load_tools')
      const presetRawTools = presetId && catalog?.presetTools?.[presetId] ? catalog.presetTools[presetId] : []
      const poolNames = React.useMemo(() => presetRawTools.map((r) => r.name), [presetRawTools])

      const policy = React.useMemo(
        () => normalizePresetClient(draftPresets[presetId], poolNames, nrSet),
        [draftPresets, presetId, poolNames, nrSet],
      )
      const presetContextLabel = presetNames[presetId] && presetNames[presetId] !== presetId
        ? `${presetNames[presetId]} (${presetId})`
        : (presetId || '—')

      const globalDenySet = React.useMemo(() => new Set(normalizeStrings(draftDeny)), [draftDeny])
      const effectivePolicy = React.useMemo(() => {
        if (!hasRootAllow) return policy
        const allowed = new Set(rawRootAllow)
        return {
          ondemand: onDemandSupported ? policy.ondemand.filter((n) => allowed.has(n)) : [],
          disabled: policy.disabled.filter((n) => allowed.has(n)),
        }
      }, [policy, hasRootAllow, onDemandSupported, rawRootAllow])
      const disabledSet = React.useMemo(() => new Set(effectivePolicy.disabled), [effectivePolicy.disabled])
      const ondemandSet = React.useMemo(() => new Set(effectivePolicy.ondemand), [effectivePolicy.ondemand])
      const liveUnlockedSet = useMemoLiveUnlocked(catalog, presetId)

      // FIXED candidate pool — never narrowed by statusTab/query/pkgFilter.
      const allRows = React.useMemo(() => {
        const byName = new Map()
        const presetNameSet = new Set()
        for (const r of presetRawTools) if (r?.name) byName.set(r.name, { ...r, inRuntime: true })
        for (const r of presetRawTools) if (r?.name) presetNameSet.add(r.name)
        if (!hasRootAllow && Array.isArray(catalog?.staticOnly)) {
          for (const s of catalog.staticOnly) {
            if (!s?.name) continue
            if (!byName.has(s.name)) byName.set(s.name, { ...s, inRuntime: false })
          }
        }
        const knownExtra = [...globalDenySet, ...disabledSet, ...ondemandSet]
        const fallbackDesc = new Map((catalog?.allTools || []).map((x) => [x.name, x]))
        for (const n of knownExtra) {
          if (!byName.has(n)) {
            const f = fallbackDesc.get(n)
            byName.set(n, {
              name: n,
              description: f?.description || '',
              tokens: f?.tokens || 50,
              sdkTokens: f?.sdkTokens || f?.tokens || 50,
              packages: f?.packages || [],
              inRuntime: presetNameSet.has(n),
            })
          }
        }
        return [...byName.values()].map((r) => ({ ...r, packages: Array.isArray(r.packages) ? r.packages : [] }))
      }, [presetRawTools, catalog, globalDenySet, disabledSet, ondemandSet, hasRootAllow])

      const allPackages = React.useMemo(() => {
        const s = new Set()
        for (const r of allRows) for (const p of r.packages) s.add(p)
        return [...s].sort()
      }, [allRows])

      const rowCats = (row) => {
        if (globalDenySet.has(row.name)) return 'global'
        if (disabledSet.has(row.name)) return 'disabled'
        if (ondemandSet.has(row.name)) return 'ondemand'
        if (!row.inRuntime) return 'unloaded'
        return 'always'
      }

      const tabCounts = React.useMemo(() => {
        const c = { all: allRows.length, always: 0, ondemand: 0, disabled: 0, global: 0, unloaded: 0 }
        for (const r of allRows) c[rowCats(r)] = (c[rowCats(r)] || 0) + 1
        return c
      }, [allRows, globalDenySet, disabledSet, ondemandSet])

      const alwaysTokens = React.useMemo(
        () => allRows.filter((r) => rowCats(r) === 'always').reduce((s, r) => s + rowTokens(r, isPtcRoot), 0),
        [allRows, globalDenySet, disabledSet, ondemandSet, isPtcRoot],
      )

      const visibleRows = React.useMemo(() => {
        const q = query.trim().toLowerCase()
        return allRows.filter((r) => {
          if (statusTab !== 'all' && rowCats(r) !== statusTab) return false
          if (pkgFilter === OTHER_PKG ? r.packages.length > 0 : (pkgFilter !== 'all' && !r.packages.includes(pkgFilter))) return false
          if (q) {
            const zhNames = r.packages.map((p) => catalog?.packageMeta?.[p]?.title?.zh || '').join(' ')
            const hay = `${r.name} ${r.description || ''} ${r.packages.join(' ')} ${zhNames}`.toLowerCase()
            if (!hay.includes(q)) return false
          }
          return true
        })
      }, [allRows, statusTab, pkgFilter, query, globalDenySet, disabledSet, ondemandSet, catalog])

      const setToolMode = (toolName, nextMode) => {
        if (!toolName || nrSet.has(toolName)) return
        updatePresetDraft(presetId, (p) => {
          const od = new Set(p.ondemand)
          const dis = new Set(p.disabled)
          od.delete(toolName)
          dis.delete(toolName)
          if (nextMode === 'ondemand') od.add(toolName)
          else if (nextMode === 'disabled') dis.add(toolName)
          return { ...p, ondemand: [...od].sort(), disabled: [...dis].sort() }
        })
      }

      const onPkgBulk = (rows, mode) => {
        const targets = mode === 'unblacklist'
          ? [...new Set(rows.map((r) => r.name).filter(Boolean))]
          : [...new Set(rows.map((r) => r.name).filter((n) => !nrSet.has(n)))]
        if (mode === 'blacklist') {
          addToGlobalDenyNames(targets)
          return
        }
        if (mode === 'unblacklist') {
          const tset = new Set(targets)
          const next = draftDeny.filter((n) => !tset.has(n))
          const removed = draftDeny.length - next.length
          setDraftDeny(next)
          setNotice({
            kind: 'ok',
            text: removed > 0
              ? t('bulkUnblacklistOk', { n: removed })
              : t('bulkUnblacklistNone'),
          })
          return
        }
        updatePresetDraft(presetId, (p) => {
          const od = new Set(p.ondemand)
          const dis = new Set(p.disabled)
          for (const n of targets) {
            od.delete(n)
            dis.delete(n)
            if (mode === 'disabled') dis.add(n)
            else if (mode === 'ondemand') od.add(n)
          }
          return { ...p, ondemand: [...od].sort(), disabled: [...dis].sort() }
        })
      }

      const removeFromGlobalDeny = (toolName) => setDraftDeny(draftDeny.filter((n) => n !== toolName))

      function addToGlobalDenyNames(names) {
        const clean = [...new Set((names || []).map((n) => String(n ?? '').trim()).filter((n) => n && !nrSet.has(n)))]
        const fresh = clean.filter((n) => !globalDenySet.has(n))
        if (fresh.length === 0) {
          setNotice({ kind: 'ok', text: clean.length === 0 ? t('blacklistEmpty') : t('blacklistAlready') })
          return
        }
        setDraftDeny([...new Set([...draftDeny, ...clean])])
        setNotice({
          kind: 'ok',
          text: fresh.length === 1
            ? t('blacklistOneOk', { name: fresh[0] })
            : t('blacklistManyOk', { n: fresh.length }),
        })
      }

      const scrollToCatalogSection = () => {
        if (catalogSectionRef.current && typeof catalogSectionRef.current.scrollIntoView === 'function') {
          try { catalogSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' }) } catch { catalogSectionRef.current.scrollIntoView() }
        }
      }

      const onBackToTop = () => {
        try {
          const startEl = pageTopRef.current
          let sc = startEl?.parentElement || null
          let scrollContainer = null
          while (sc && typeof document !== 'undefined' && sc !== document.body && sc !== document.documentElement) {
            const st = window.getComputedStyle ? window.getComputedStyle(sc) : null
            const oy = st?.overflowY || ''
            if ((oy === 'auto' || oy === 'scroll' || oy === 'overlay') && sc.scrollHeight > sc.clientHeight) { scrollContainer = sc; break }
            sc = sc.parentElement
          }
          if (scrollContainer) {
            // Scroll only the hosting container (Settings modal or page pane), never the background window.
            if (typeof scrollContainer.scrollTo === 'function') scrollContainer.scrollTo({ top: 0, left: 0, behavior: 'smooth' })
            else scrollContainer.scrollTop = 0
            return
          }
        } catch { /* fall back to scrollIntoView */ }
        try { pageTopRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }) } catch { try { pageTopRef.current?.scrollIntoView?.() } catch {} }
      }

      // A package is considered enabled in this preset when at least one of its known tools is live in runtime.
      const runtimePkgs = React.useMemo(() => {
        const s = new Set()
        for (const r of allRows) if (r.inRuntime) for (const p of r.packages) s.add(p)
        return s
      }, [allRows])

      // Ground-truth plugin enablement: active Loader entries + preset-declared enabled packages (+ runtime tools).
      const enabledPkgsForPreset = React.useMemo(() => {
        const s = new Set(Array.isArray(catalog?.activeLoaderPackages) ? catalog.activeLoaderPackages : [])
        for (const p of catalog?.presetEnabledPackages?.[presetId] || []) s.add(p)
        for (const p of runtimePkgs) s.add(p)
        return s
      }, [catalog, presetId, runtimePkgs])

      const isPkgEnabled = (row) => row.packages.some((p) => enabledPkgsForPreset.has(p))

      // Official locale/zh.json meta.title for Chinese mode
      const getPkgZhTitle = (pkgKey) => {
        if (!pkgKey || pkgKey === OTHER_PKG) return ''
        const tObj = catalog?.packageMeta?.[pkgKey]?.title
        if (!tObj || typeof tObj !== 'object') return ''
        const z = tObj.zh || tObj['zh-CN'] || tObj['zh-Hans'] || ''
        return hasCJK(z) ? String(z) : ''
      }

      const getPkgDescText = (pkgKey) => {
        if (!pkgKey || pkgKey === OTHER_PKG) return ''
        const m = catalog?.packageMeta?.[pkgKey]
        if (!m) return ''
        const d = m.description
        if (isZh) {
          return (d?.zh && String(d.zh)) || pickChineseDesc(m.rawDesc) || resolveLocalized(d) || m.rawDesc || ''
        }
        return resolveLocalized(d) || d?.en || m.rawDesc || ''
      }

      const displayToolDesc = (desc) => {
        const raw = String(desc || '')
        if (!raw) return ''
        if (isZh) return pickChineseDesc(raw) || raw
        return raw
      }

      const renderStatusBadge = (row) => {
        const cat = rowCats(row)
        if (cat === 'global') return h('span', { style: { ...styles.badge, color: 'var(--dsw-alias-label-primary)', border: '1px solid var(--dsw-alias-state-warn-primary, var(--dsw-alias-brand-primary))' } }, t('statusGlobal'))
        if (cat === 'disabled') return h('span', { style: styles.badge }, t('statusClosed'))
        if (cat === 'ondemand') {
          return h('span', { style: { ...styles.badge, color: 'var(--dsw-alias-brand-primary)', border: '1px solid var(--dsw-alias-brand-primary)' } }, t('statusOndemand'))
        }
        if (cat === 'unloaded') {
          return isPkgEnabled(row)
            ? h('span', { title: t('pkgOffTip'), style: styles.badge }, t('statusPkgOff'))
            : h('span', { title: t('pluginOffTip'), style: styles.badge }, t('statusUnloaded'))
        }
        return h('span', { style: { ...styles.badge, color: 'var(--dsw-alias-label-primary)' } }, t('statusAlways'))
      }

      const renderToolRow = (row) => {
        const isRunCode = row.name === 'run_code'
        const isHostBound = isRunCode || nrSet.has(row.name) || row.nonRestrictable === true
        const cat = rowCats(row)
        const isGlobal = cat === 'global'
        const modeValue = cat === 'disabled' ? 'disabled' : (cat === 'ondemand' ? 'ondemand' : 'always')
        const descText = displayToolDesc(row.description)
        const hostBoundTip = isPtcRoot ? t('hostBoundCuaPtcTip') : t('hostBoundCuaNativeTip')
        const hostBoundLabel = isRunCode ? t('runCodeTip') : (isPtcRoot ? t('hostBoundCuaLabelPtc') : t('hostBoundCuaLabelNative'))
        const fullTok = rowTokens(row, isPtcRoot)
        const ptcStateLabel = cat === 'always' ? t('statusAlways')
          : cat === 'ondemand' ? t('statusOndemand')
            : (cat === 'disabled' || cat === 'global') ? t('statusClosed')
              : t('statusPkgOff')
        const tokTip = isPtcRoot
          ? t('tokenTipPtc', { tok: fmtTok(fullTok), state: ptcStateLabel })
          : cat === 'always'
            ? t('tokenTipAlways', { tok: fmtTok(fullTok) })
            : cat === 'ondemand'
              ? t('tokenTipOndemand', { tok: fmtTok(fullTok) })
              : (cat === 'disabled' || cat === 'global')
                ? t('tokenTipHidden', { tok: fmtTok(fullTok) })
                : t('tokenTipUnloaded', { tok: fmtTok(fullTok) })
        return h('div', { key: row.name, style: styles.toolRow },
          h('div', { style: styles.toolMeta },
            h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' } },
              h('span', { style: styles.toolName }, row.name),
              isRunCode
                ? h('span', { style: styles.badge }, t('runCodeTip'))
                : isHostBound
                  ? h('span', { style: styles.badge, title: hostBoundTip, 'data-testid': `host-bound-badge-${row.name}` }, t('hostBoundBadge'))
                  : renderStatusBadge(row),
              !isHostBound && cat === 'ondemand' && liveUnlockedSet.has(row.name)
                ? h('span', { style: { ...styles.badge, color: 'var(--dsw-alias-brand-primary)' } }, t('unlockedLiveTag')) : null,
              h('span', {
                'data-testid': `tool-tokens-${row.name}`,
                title: tokTip,
                style: { ...styles.badge, fontFamily: 'ui-monospace, SFMono-Regular, Consolas, monospace', fontSize: 11, color: 'var(--dsw-alias-label-primary)', whiteSpace: 'nowrap' },
              }, fmtTok(fullTok)),
            ),
            descText ? h('div', { style: styles.toolDesc, title: row.description }, descText.length > 240 ? descText.slice(0, 240) + '…' : descText) : null,
            row.packages.length > 0 ? h('div', { style: styles.row },
              row.packages.map((p) => {
                const chipLabel = isZh ? (getPkgZhTitle(p) || p) : p
                return h('button', {
                  key: `pkg:${p}`,
                  type: 'button',
                  'data-pkg-chip': p,
                  style: { ...styles.badge, fontSize: 11, cursor: 'pointer', ...(pkgFilter === p ? { border: '1px solid var(--dsw-alias-brand-primary)' } : {}) },
                  title: t('pkgChipTip', { pkg: p }),
                  onClick: () => setPkgFilter((cur) => cur === p ? 'all' : p),
                }, chipLabel)
              }),
            ) : null,
          ),
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0, flexWrap: 'wrap' } },
            isHostBound
              ? h('span', { title: isRunCode ? undefined : hostBoundTip, 'data-testid': `host-bound-hint-${row.name}`, style: { fontSize: 11.5, color: 'var(--dsw-alias-label-secondary)' } }, hostBoundLabel)
              : isGlobal
                ? h('button', { type: 'button', 'data-testid': `unblock-btn-${row.name}`, style: { ...styles.btn, border: '1px solid var(--dsw-alias-brand-primary)' }, onClick: () => removeFromGlobalDeny(row.name) }, t('unblockGlobal'))
                : h('div', { style: { display: 'flex', alignItems: 'center', gap: 6 } },
                  h('select', {
                    className: 'tp-mode-select',
                    'data-tool': row.name,
                    style: styles.select,
                    value: modeValue,
                    title: !onDemandSupported ? t('ondemandDisabledByRootTip') : undefined,
                    onChange: (e) => setToolMode(row.name, e.target.value),
                  },
                    h('option', { value: 'always' }, t('modeLabelPrefix') + t('modeAlways')),
                    h('option', { value: 'ondemand', disabled: !onDemandSupported }, t('modeLabelPrefix') + t('modeOndemand')),
                    h('option', { value: 'disabled' }, t('modeLabelPrefix') + t('modeOff')),
                  ),
                  h('button', {
                    type: 'button',
                    'data-testid': `blacklist-btn-${row.name}`,
                    title: t('blacklistBtnTip'),
                    style: { ...styles.btn, padding: '5px 10px' },
                    onClick: () => addToGlobalDenyNames([row.name]),
                  }, t('blacklistBtn')),
                ),
          ),
        )
      }

      const statCards = [
        { tab: 'always', label: t('statAlways'), count: tabCounts.always, sub: `${t('statAlwaysSub')} · ${fmtTok(alwaysTokens)}` },
        { tab: 'ondemand', label: t('statOndemand'), count: tabCounts.ondemand, sub: t('statOndemandSub') },
        { tab: 'disabled', label: t('statClosed'), count: tabCounts.disabled, sub: t('statClosedSub') },
        { tab: 'global', label: t('statGlobal'), count: tabCounts.global, sub: t('statGlobalSub') },
        { tab: 'unloaded', label: t('statUnloaded'), count: tabCounts.unloaded, sub: t('statUnloadedSub') },
      ]

      const pkgEntries = (() => {
        const m = new Map()
        for (const r of visibleRows) {
          const key = r.packages[0] || OTHER_PKG
          if (!m.has(key)) m.set(key, [])
          m.get(key).push(r)
        }
        return [...m.entries()].sort((a, b) => {
          if (a[0] === OTHER_PKG) return 1
          if (b[0] === OTHER_PKG) return -1
          return a[0].localeCompare(b[0])
        })
      })()

      // Context-aware bulk buttons: never show an action that is a no-op for the current list view.
      // Fixed button set per tab -> layout never jumps while operating inside a tab.
      const pkgBulkButtonsForTab = () => {
        const canonical = [
          { mode: 'disabled', label: t('pkgClose'), title: t('bulkCloseTip') },
          { mode: 'ondemand', label: t('pkgOndemand'), title: t('bulkOndemandTip') },
          { mode: 'always', label: t('pkgAlways'), title: t('bulkAlwaysTip') },
          { mode: 'blacklist', label: t('pkgBlacklist'), title: t('bulkBlacklistTip') },
          { mode: 'unblacklist', label: t('pkgUnblacklist'), title: t('bulkUnblacklistTip') },
        ]
        const allowedByTab = {
          all: ['disabled', 'ondemand', 'always', 'blacklist', 'unblacklist'],
          always: ['disabled', 'ondemand', 'blacklist'],
          ondemand: ['disabled', 'always', 'blacklist'],
          disabled: ['ondemand', 'always', 'blacklist'],
          global: ['unblacklist'],
          unloaded: ['disabled', 'ondemand', 'blacklist'],
        }
        const allow = new Set(allowedByTab[statusTab] || allowedByTab.all)
        return canonical.filter((b) => allow.has(b.mode))
      }

      const canResetFilters = statusTab !== 'all' || query !== '' || pkgFilter !== 'all'
      const inlineClearStyle = (rightPx) => ({
        position: 'absolute', top: '50%', transform: 'translateY(-50%)', right: rightPx,
        border: 'none', background: 'transparent', color: 'var(--dsw-alias-label-secondary)',
        cursor: 'pointer', fontSize: 14, lineHeight: 1, padding: '2px 4px', zIndex: 2,
      })

      return h('div', { ref: pageTopRef, style: styles.page },
        // 1. Sticky save bar
        h('div', { style: { ...styles.stickyBar, top: stickyTop }, 'data-testid': 'sticky-save-bar' },
          h('div', { style: styles.stickyInner },
            h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' } },
              h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
                h('h2', { style: { margin: 0, fontSize: 15.5 } }, t('title')),
                h('span', { style: styles.badge }, `v${t('versionTag')}`),
                h('span', { style: { ...styles.badge, color: isDirty ? 'var(--dsw-alias-state-warn-primary)' : 'var(--dsw-alias-brand-primary)' } }, isDirty ? t('dirtyBadge') : t('cleanBadge')),
              ),
              h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'nowrap', flexShrink: 0 } },
                h('button', { type: 'button', style: styles.btn, disabled: catalogLoading, onClick: () => void loadCatalog(true) }, catalogLoading ? t('refreshing') : t('refreshCatalog')),
                h('button', {
                  type: 'button',
                  style: { ...styles.btn, ...(isDirty ? {} : { opacity: 0.5 }) },
                  onClick: () => { const v = JSON.parse(serverKey); setDraftDeny(v.deny); setDraftPresets(v.presets); setNotice(null) },
                }, t('discard')),
                h('button', {
                  type: 'button',
                  'data-testid': 'save-btn',
                  style: { ...styles.primaryBtn, ...(saving ? { opacity: 0.6 } : {}) },
                  disabled: saving,
                  onClick: () => void onSave(),
                }, saving ? t('saving') : t('save')),
              ),
            ),
            notice ? h('div', { 'data-testid': 'save-notice', style: { fontSize: 12.5, color: notice.kind === 'err' ? 'var(--dsw-alias-state-warn-primary)' : 'var(--dsw-alias-brand-primary)' } }, notice.text) : null,
            catalogErr ? h('div', { style: { fontSize: 12.5, color: 'var(--dsw-alias-state-warn-primary)' } }, `${t('catalogLoadErr')}${catalogErr}`) : null,
          ),
        ),
        h('p', { style: { ...styles.hint, padding: '0 4px', marginTop: -6 } }, t('subtitle')),

        // 2. Guide card
        h('div', { style: styles.guideCard },
          h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 } },
            h('strong', { style: { fontSize: 13.5 } }, t('guideTitle')),
            h('button', { type: 'button', 'data-testid': 'guide-toggle-btn', style: { ...styles.btn, padding: '4px 10px', fontSize: 12 }, onClick: () => setGuideOpen(!showGuide) }, showGuide ? t('guideCollapse') : t('guideExpand')),
          ),
          showGuide ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: 10 } },
            h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 8 } },
              h('div', { style: { padding: 10, borderRadius: 8, background: 'var(--dsw-alias-bg-layer-1)', border: '1px solid var(--dsw-alias-border-l2)', display: 'flex', flexDirection: 'column', gap: 4 } },
                h('strong', { style: { fontSize: 12.5 } }, t('guideAlwaysTitle')),
                h('span', { style: { fontSize: 12, lineHeight: 1.6, color: 'var(--dsw-alias-label-secondary)' } }, t('guideAlwaysText')),
              ),
              h('div', { style: { padding: 10, borderRadius: 8, background: 'var(--dsw-alias-bg-layer-1)', border: '1px solid var(--dsw-alias-border-l2)', display: 'flex', flexDirection: 'column', gap: 4 } },
                h('strong', { style: { fontSize: 12.5 } }, t('guideOndemandTitle')),
                h('span', { style: { fontSize: 12, lineHeight: 1.6, color: 'var(--dsw-alias-label-secondary)' } }, t('guideOndemandText')),
              ),
              h('div', { style: { padding: 10, borderRadius: 8, background: 'var(--dsw-alias-bg-layer-1)', border: '1px solid var(--dsw-alias-border-l2)', display: 'flex', flexDirection: 'column', gap: 4 } },
                h('strong', { style: { fontSize: 12.5 } }, t('guideClosedTitle')),
                h('span', { style: { fontSize: 12, lineHeight: 1.6, color: 'var(--dsw-alias-label-secondary)' } }, t('guideClosedText')),
              ),
              h('div', { style: { padding: 10, borderRadius: 8, background: 'var(--dsw-alias-bg-layer-1)', border: '1px solid var(--dsw-alias-border-l2)', display: 'flex', flexDirection: 'column', gap: 4 } },
                h('strong', { style: { fontSize: 12.5 } }, t('guideGlobalTitle')),
                h('span', { style: { fontSize: 12, lineHeight: 1.6, color: 'var(--dsw-alias-label-secondary)' } }, t('guideGlobalText')),
              ),
            ),
            h('p', { style: styles.hint }, t('guideWhyName')),
            h('div', { style: { fontSize: 12.5, fontWeight: 600 } }, t('guideStepsTitle')),
            h('div', { style: { fontSize: 12, lineHeight: 1.7, color: 'var(--dsw-alias-label-secondary)' } }, t('guideStep1')),
            h('div', { style: { fontSize: 12, lineHeight: 1.7, color: 'var(--dsw-alias-label-secondary)' } }, t('guideStep2')),
            h('div', { style: { fontSize: 12, lineHeight: 1.7, color: 'var(--dsw-alias-label-secondary)' } }, t('guideStep3')),
            h('p', { style: { ...styles.hint, marginTop: 2 } }, t('guideBlacklistTip')),
          ) : null,
        ),

        // 3. Preset selector + clickable stat cards
        h('div', { style: styles.card },
          h('div', { style: { fontWeight: 600, fontSize: 13.5 } }, t('presetSelectTitle')),
          h('div', { style: styles.row },
            presetsList.map((p) => {
              const isActive = p.id === presetId
              const rawC = draftPresets[p.id]
              const normC = rawC ? normalizePresetClient(rawC, poolByPreset[p.id] || [], nrSet) : null
              const custom = Boolean(normC && (normC.ondemand.length > 0 || normC.disabled.length > 0))
              return h('button', {
                key: p.id,
                type: 'button',
                'data-preset-id': p.id,
                title: `${presetDisplayName(p, t)} (${p.id})${p.description ? ` · ${p.description}` : ''}`,
                style: { ...styles.tab, padding: '7px 13px', fontSize: 12.5, ...(isActive ? styles.tabActive : null) },
                onClick: () => { setActivePresetId(p.id); setQuery(''); setPkgFilter('all'); setStatusTab('all') },
              }, `${presetDisplayName(p, t)}${custom ? ' ●' : ''}`)
            }),
          ),
          presetId ? h('div', { style: { fontSize: 11.5, color: 'var(--dsw-alias-label-secondary)' } }, t('presetIdInfo', { id: presetId, n: presetRawTools.length })) : null,
          h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
            h('span', { style: { fontSize: 11.5, color: 'var(--dsw-alias-label-secondary)' } }, t('clickToFilter')),
            h('span', { style: { fontSize: 11.5, color: 'var(--dsw-alias-label-secondary)' } }, t('ondemandSummary', { n: tabCounts.ondemand })),
          ),
          h('div', { style: styles.statGrid },
            statCards.map((sc) => {
              const active = statusTab === sc.tab
              return h('button', {
                key: `stat:${sc.tab}`,
                type: 'button',
                'data-stat-tab': sc.tab,
                style: {
                  ...styles.statCard, cursor: 'pointer', textAlign: 'left',
                  border: active ? '1px solid var(--dsw-alias-brand-primary)' : '1px solid var(--dsw-alias-border-l2)',
                },
                onClick: () => { setStatusTab(sc.tab); setPkgFilter('all'); setQuery(''); scrollToCatalogSection() },
              },
                h('span', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary)' } }, sc.label),
                h('span', { style: { fontSize: 22, fontWeight: 700, color: 'var(--dsw-alias-label-primary)' } }, String(sc.count)),
                h('span', { style: { fontSize: 11, color: 'var(--dsw-alias-label-secondary)' } }, sc.sub),
              )
            }),
          ),
        ),

        // 5. Tool catalog card
        h('div', { ref: catalogSectionRef, style: { ...styles.card, scrollMarginTop: stickyTop + 72 } },
          h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
            h('h3', { style: styles.subTitle }, t('catalogTitle', { preset: presetContextLabel })),
            h('div', { style: { display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' } },
              h('div', { style: { display: 'inline-flex', gap: 4 } },
                h('button', { type: 'button', 'data-testid': 'view-plugin-btn', style: { ...styles.tab, ...(viewMode === 'plugin' ? styles.tabActive : {}) }, onClick: () => setViewMode('plugin') }, t('viewPlugin')),
                h('button', { type: 'button', 'data-testid': 'view-flat-btn', style: { ...styles.tab, ...(viewMode === 'flat' ? styles.tabActive : {}) }, onClick: () => setViewMode('flat') }, t('viewFlat')),
              ),
              h('span', { style: { display: 'inline-flex', gap: 6, visibility: viewMode === 'plugin' ? 'visible' : 'hidden' } },
                h('button', { type: 'button', style: { ...styles.btn, padding: '4px 10px', fontSize: 12 }, onClick: () => setCollapsedPkgs({}) }, t('expandAll')),
                h('button', { type: 'button', style: { ...styles.btn, padding: '4px 10px', fontSize: 12 }, onClick: () => { const next = {}; for (const [k] of pkgEntries) next[k] = true; setCollapsedPkgs(next) } }, t('collapseAll')),
              ),
            ),
          ),

          isPtcRoot ? h('div', {
            'data-testid': 'ptc-preset-notice',
            style: {
              marginBottom: 10, padding: '8px 11px', borderRadius: 8,
              border: '1px solid var(--dsw-alias-border-l2)',
              background: 'var(--dsw-alias-bg-module, transparent)',
              fontSize: 12, lineHeight: 1.65, color: 'var(--dsw-alias-label-secondary)',
            },
          }, t('ptcPresetNotice')) : null,

          hasRootAllow ? h('div', {
            'data-testid': 'root-allow-notice',
            style: {
              marginBottom: 10, padding: '8px 11px', borderRadius: 8,
              border: onDemandSupported ? '1px solid var(--dsw-alias-border-l2)' : '1px solid var(--dsw-alias-state-warn-primary, var(--dsw-alias-border-l2))',
              background: 'var(--dsw-alias-bg-module, transparent)',
              fontSize: 12, lineHeight: 1.65, color: 'var(--dsw-alias-label-secondary)',
            },
          }, t(onDemandSupported ? 'rootAllowBanner' : 'rootAllowNoLoaderBanner', { n: rootAllow.length })) : null,

          h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'nowrap' } },
            h('div', { style: { position: 'relative', flex: '0 1 230px', minWidth: 120 } },
              h('input', {
                'data-testid': 'tool-search-input',
                style: { ...styles.input, width: '100%', boxSizing: 'border-box', paddingRight: query ? 26 : 10 },
                value: query,
                placeholder: t('searchPlaceholder'),
                onChange: (e) => setQuery(e.target.value),
              }),
              query ? h('button', { type: 'button', 'data-testid': 'clear-query', title: t('clearSearch'), style: inlineClearStyle(4), onClick: () => setQuery('') }, '×') : null,
            ),
            h('div', { style: { position: 'relative', flex: '1 1 auto', minWidth: 200 } },
              h('select', {
                'data-testid': 'pkg-filter-select',
                style: { ...styles.select, width: '100%', boxSizing: 'border-box', paddingRight: 40 },
                value: pkgFilter,
                onChange: (e) => setPkgFilter(e.target.value),
              },
                h('option', { value: 'all' }, t('allPackages')),
                allPackages.map((p) => h('option', { key: p, value: p }, isZh ? (getPkgZhTitle(p) || p) : p)),
                h('option', { value: OTHER_PKG, 'data-testid': 'pkg-filter-other' }, t('otherToolsPkg')),
              ),
              pkgFilter !== 'all' ? h('button', { type: 'button', 'data-testid': 'clear-pkg-filter', title: t('clearPkgFilter'), style: inlineClearStyle(18), onClick: () => setPkgFilter('all') }, '×') : null,
            ),
            h('button', {
              type: 'button',
              'data-testid': 'reset-filters',
              disabled: !canResetFilters,
              'aria-label': t('resetFiltersAria'),
              title: t('resetFiltersTitle'),
              style: {
                ...styles.btn, width: 32, height: 31, padding: 0, flexShrink: 0,
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 18, lineHeight: 1,
                ...(canResetFilters ? { color: 'var(--dsw-alias-label-primary)' } : { opacity: 0.45, cursor: 'default' }),
              },
              onClick: () => { setStatusTab('all'); setQuery(''); setPkgFilter('all') },
            }, '↺'),
          ),

          h('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap' } },
            [
              ['all', t('tabAll')], ['always', t('tabAlways')], ['ondemand', t('tabOndemand')],
              ['disabled', t('tabDisabled')], ['global', t('tabGlobal')], ['unloaded', t('tabUnloaded')],
            ].map(([id, label]) => h('button', {
              key: id,
              type: 'button',
              'data-filter-tab': id,
              style: { ...styles.tab, ...(statusTab === id ? styles.tabActive : null) },
              onClick: () => { setStatusTab(id); setQuery('') },
            }, `${label} (${tabCounts[id]})`)),
          ),

          !catalog && catalogLoading ? h('p', { style: styles.hint }, t('loadingCatalog')) : null,
          visibleRows.length === 0 ? h('p', { style: styles.hint }, t('emptyRows')) : null,

          viewMode === 'flat'
            ? h('div', { style: { border: '1px solid var(--dsw-alias-border-l2)', borderRadius: 10, overflow: 'hidden' } }, visibleRows.map(renderToolRow))
            : h('div', { style: { display: 'flex', flexDirection: 'column', gap: 10 } },
              pkgEntries.map(([pkgKey, rows]) => {
                const isCol = Boolean(collapsedPkgs[pkgKey])
                const zhTitle = isZh ? getPkgZhTitle(pkgKey) : ''
                const pkgDesc = getPkgDescText(pkgKey)
                const pkgTotalTok = sumRowTokens(rows, null, isPtcRoot)
                const pkgAlwaysTok = sumRowTokens(rows, (r) => rowCats(r) === 'always', isPtcRoot)
                const pkgOndemandTok = sumRowTokens(rows, (r) => rowCats(r) === 'ondemand', isPtcRoot)
                const pkgTokTitle = t(isPtcRoot ? 'pkgTokTipPtc' : 'pkgTokTip', {
                  n: rows.length,
                  total: fmtTok(pkgTotalTok),
                  always: fmtTok(pkgAlwaysTok),
                  ondemand: fmtTok(pkgOndemandTok),
                })
                return h('div', { key: `pkgcard:${pkgKey}`, style: styles.pkgGroupCard },
                  h('div', { style: styles.pkgGroupHead },
                    h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', cursor: 'pointer' }, onClick: () => setCollapsedPkgs((prev) => ({ ...prev, [pkgKey]: !prev[pkgKey] })) },
                      zhTitle
                        ? h('span', { style: { fontWeight: 600, fontSize: 13 } }, `${isCol ? '▸' : '▾'} ${zhTitle}`)
                        : h('span', { style: styles.mono }, `${isCol ? '▸' : '▾'} ${pkgKey === OTHER_PKG ? t('otherToolsPkg') : pkgKey}`),
                      zhTitle ? h('span', { style: { fontFamily: 'ui-monospace, SFMono-Regular, Consolas, monospace', fontSize: 11.5, color: 'var(--dsw-alias-label-secondary)' } }, pkgKey) : null,
                      pkgKey !== OTHER_PKG && !enabledPkgsForPreset.has(pkgKey) ? h('span', {
                        'data-testid': `pkg-disabled-badge-${pkgKey}`,
                        title: t('pkgHeaderOffTip'),
                        style: { ...styles.badge, fontSize: 11, color: 'var(--dsw-alias-label-primary)', border: '1px solid var(--dsw-alias-state-warn-primary, var(--dsw-alias-border-l2))', fontWeight: 600 },
                      }, t('statusUnloaded')) : null,
                      pkgKey !== OTHER_PKG && enabledPkgsForPreset.has(pkgKey) && !runtimePkgs.has(pkgKey) ? h('span', {
                        'data-testid': `pkg-enabled-badge-${pkgKey}`,
                        title: t('statusPluginOn'),
                        style: { ...styles.badge, fontSize: 11, color: 'var(--dsw-alias-label-secondary)', border: '1px solid var(--dsw-alias-border-l2)' },
                      }, t('statusPluginOn')) : null,
                      h('span', { style: { fontSize: 11.5, color: 'var(--dsw-alias-label-secondary)', flexShrink: 0 } }, t('toolCountUnit', { n: rows.length })),
                    ),
                    h('div', {
                      'data-testid': `pkg-tokens-row-${pkgKey}`,
                      style: { display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
                    },
                      h('span', {
                        title: pkgTokTitle,
                        'data-testid': `pkg-tokens-total-${pkgKey}`,
                        style: { fontSize: 12, color: 'var(--dsw-alias-label-primary)', fontWeight: 600, whiteSpace: 'nowrap' },
                      }, t('pkgTokTotal', { tok: fmtTok(pkgTotalTok) })),
                      h('span', {
                        title: pkgTokTitle,
                        'data-testid': `pkg-tokens-always-${pkgKey}`,
                        style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary)', whiteSpace: 'nowrap' },
                      }, t('pkgTokAlways', { tok: fmtTok(pkgAlwaysTok) })),
                      pkgOndemandTok > 0 ? h('span', {
                        title: pkgTokTitle,
                        'data-testid': `pkg-tokens-ondemand-${pkgKey}`,
                        style: { fontSize: 12, color: 'var(--dsw-alias-brand-primary)', whiteSpace: 'nowrap' },
                      }, t('pkgTokOndemand', { tok: fmtTok(pkgOndemandTok) })) : null,
                    ),
                    h('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap' } },
                      pkgBulkButtonsForTab().map((b) => h('button', {
                        key: `bulk:${b.mode}`,
                        type: 'button',
                        title: b.title,
                        'data-pkg-bulk': b.mode,
                        'data-pkg-key': pkgKey,
                        style: { ...styles.btn, padding: '4px 10px', fontSize: 12 },
                        onClick: () => onPkgBulk(rows, b.mode),
                      }, b.label)),
                    ),
                    pkgDesc ? h('div', {
                      'data-testid': `pkg-desc-${pkgKey}`,
                      style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary)', lineHeight: 1.65, whiteSpace: 'normal', wordBreak: 'break-word' },
                    }, pkgDesc) : null,
                  ),
                  isCol ? null : h('div', null, rows.map(renderToolRow)),
                )
              }),
            ),
          h('p', { style: styles.hint }, t('footerNote')),
        ),
        h('button', { type: 'button', 'data-testid': 'back-to-top', style: styles.backTopBtn, title: t('backTopTitle'), onClick: onBackToTop }, t('backTopText')),
      )
    }

    function useMemoLiveUnlocked(catalog, presetId) {
      return React.useMemo(() => new Set(
        (catalog?.live || []).filter((l) => l.presetId === presetId).flatMap((l) => l.unlocked || []),
      ), [catalog, presetId])
    }

    return {
      inject: ['slots', 'configForms', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh: ZH, en: EN }), 'tool-policy dictionaries')
        const fallbackController = ctx.configForms.get(ENTRY_NS)

        ctx.slots.inject('settings.section', () =>
          ctx.slots.register({
            name: 'settings.section',
            id: 'tool-policy',
            order: 30,
            label: () => ctx.locale.bind(NS)('nav'),
            locale: NS,
          }, (slotProps) => h(ToolPolicyPage, { ...slotProps, fallbackController, localeRuntime: ctx.locale })),
        )
        ctx.slots.inject('plugins.bundle.config', () =>
          ctx.slots.register({
            name: 'plugins.bundle.config',
            key: 'dsh-tool-policy-manager',
            locale: NS,
          }, (slotProps) => h(ToolPolicyPage, { ...slotProps, fallbackController, localeRuntime: ctx.locale })),
        )
        ctx.slots.inject('plugins.row.config', () =>
          ctx.slots.register({
            name: 'plugins.row.config',
            key: 'dsh-tool-policy-manager#tool-policy',
            locale: NS,
          }, (slotProps) => h(ToolPolicyPage, { ...slotProps, fallbackController, localeRuntime: ctx.locale })),
        )
      },
    }
  },
})
