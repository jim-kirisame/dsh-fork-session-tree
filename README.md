# dsh-session-fork-tree

DeepSeek Harness 左侧会话列表里的内联分支树：fork 出来的会话挂回来源会话下面，展开即可查看整棵分支。

插件是纯客户端实现，只读取会话目录和 Workspace 投影，不改写会话日志，也不注册工具或命令。

## 功能

- **内联分支**：有分支的会话在行尾显示 `⌄ N` chip；展开后，后代会话从原生位置隐藏，
  按层级渲染在来源行下方；折叠后所有行回到原生位置。
- **打开会话**：点击分支行打开对应会话；点击 chip 或行尾折叠按钮只切换展开状态，不触发打开。
- **节点状态标记**：分支行节点处按以下优先级显示标记：
  - 等待审批、回答或计划评审 → 10px warning 圆点；
  - 本会话正在运行 → 12px 旋转光环；
  - 本会话空闲、仅子智能体在运行 → 12px 呼吸计数徽标，显示运行中的直接子会话数
    （超过 9 显示 `9+`），hover 文案为「N 个子智能体运行中」；
  - 有未读完成 → 10px success 圆点；
  - 空闲时不显示标记。
  等待交互时，行尾时间让位给紧凑状态文案（待审批 / 计划待审 / 待回答），规则与原生行一致。
- **行尾时间**：每个分支行以及「已折叠」源行在标题右侧显示上次修改时间，格式分档为
  刚刚 / N分钟 / N小时 / N天 / N个月 / N年，字号 10px、行高 16px、tertiary 色。
  目录缺少 `updatedAt` 时不渲染，时间每 30s 重算一次。
- **分叉按钮**：悬停分支行时，行尾时间让位给「分叉会话」图标按钮；点击调用
  `ctx.sessions.fork({ sessionId, increaseTitle: true })`，成功后记录一条血缘边，
  新会话立刻挂到来源行下面。触摸设备没有悬停，按钮常显、时间隐藏。
- **存档跟随**：已存档的会话在树里整枝隐藏（连同全部后代），状态读自
  `ctx.workspaces.list` 的 `archivedSessionIds`；当「显示已归档」筛选把该行重新挂载时，
  整枝也随之恢复。插件不写入任何存档状态。
- **重命名标题**：双击分支行标题（或「已折叠」源行标题）进入行内输入框；
  `Enter` 提交、`Esc` 取消、失焦提交。通过 `ctx.sessions.retain(id)` →
  `binding.session.rename(title)` → `release()` 只追加一条标题事件；
  单击行仍然打开会话，为区分双击，单击有 220ms 延迟。
- **多语言**：文案取自 `ctx.locale` 的 `workspace` 字典，缺失或 locale 服务未就绪时回退中文。

## 结构

- `sidebar.session.row.trailing`：一个 `display:none` 的空座位，用来定位原生行元素；
- `shell.overlay`：把折叠 chip 和分支菜单 portal 到原生行上。

样式使用 `dsh-tree_` 前缀：

- 行容器 `dsh-tree_row`（32px 行高）、标题 `dsh-tree_summary`、行尾折叠按钮 `dsh-tree_rowToggle`；
- chip `dsh-tree_inlineChip`、连接格 `dsh-tree_cell` / `dsh-tree_cellRail` / `dsh-tree_cellElbow`；
- 状态标记 `dsh-tree_statusDot`、`dsh-tree_gutterSpinner`、`dsh-tree_subagentBadge`；
- 时间 `dsh-tree_time`、分叉按钮 `dsh-tree_forkButton`、重命名输入框 `dsh-tree_renameInput`。

菜单自身不加左内边距，行的缩进由行内 `::before` 占位完成，hover / 选中底色始终占满整行宽度。

## 数据

普通 fork 在会话头里没有 `parentId`（只有 subagent 子会话有），所以插件在
`ctx.sessions.fork` 成功时记录血缘边，仅当调用带 `atSeq`（真正的分支；clone 不记录），
存到当前 origin 的 localStorage，键为 `dsh-session-fork-tree/lineage/v1`。不写会话日志。

插件启动时会一次性导入旧键中的血缘数据：`session-tree.forkLineage.v1` 与
`dsh-session-tree-lite/lineage/v1`，已有记录不覆盖。

存档集合只存在于 Workspace 投影中，插件订阅 `archivedSessionIds` 决定哪些分支不画。

## 诊断

```js
__dshSessionForkTree.build                    // 当前构建标记，如 '0.14.0'
__dshSessionForkTree.lineage()                // 当前记录的血缘 map
__dshSessionForkTree.revision()               // 血缘修订号
__dshSessionForkTree.forkWrapped()            // 原生 fork 是否已被包装
__dshSessionForkTree.patched()                // fork 包装是否生效
__dshSessionForkTree.frozen()                 // ctx.sessions 是否被冻结
__dshSessionForkTree.subagents(sessionId)     // 目录口径的运行中直接子智能体数
__dshSessionForkTree.dom(sessionId)           // 行盒 / 菜单的 x 与宽度，排查对齐问题
```
