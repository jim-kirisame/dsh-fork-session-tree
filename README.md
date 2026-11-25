# dsh-session-fork-tree

DeepSeek Harness 左侧会话列表里的**内联分支菜单**：fork 出来的会话挂回来源会话下面。

只复用**我们自己补丁**里的东西：`patch.mjs` 加的那几段 CSS（inline chip、分支行度量、
gutter 运行光环）和它们对应的行结构。上游插件的模块代码（`SessionForkLineage`、`SessionBranchList`、
`branchGroups`、`locales` 等）没有搬运，插件本体是一份自写的精简实现。

## 结构

- `sidebar.session.row.trailing`：一个 `display:none` 的空座位，只用来拿到原生行元素；
- `shell.overlay`：把折叠 chip 和分支菜单 portal 到原生行上。

## 行为

- 有分支的会话，行尾出现 `⌄ N` chip（`dsh-tree_chipSlot` + `dsh-tree_inlineChip`）；
- 展开：后代会话从原生位置隐藏，在来源行下方按层级渲染
  （`dsh-tree_row` / `dsh-tree_cell` / `dsh-tree_cellRail` / `dsh-tree_cellElbow` + 节点圆点 +
  `dsh-tree_select` + `dsh-tree_summary` + 行尾 `dsh-tree_rowToggle`）；
- 折叠：不隐藏任何行，子会话回到原生位置；
- 点击分支行打开会话；chip 与行尾折叠按钮不触发打开；
- 运行中的会话在节点处显示 12px 呼吸光环（`dsh-tree_gutterSpinner`）；
- **行尾时间**：每个分支行（以及「已折叠」源行）在标题右侧显示上次修改时间，
  分档与官方 `relativeTime` 完全一致（刚刚 / N分钟 / N小时 / N天 / N个月 / N年），
  字号 10px、行高 16px、tertiary 色，右侧留 1px 负边距对齐官方行；
  行尾有折叠 chip 的行把 `padding-inline-end` 从 8px 收到 4px（`dsh-tree_selectTrailing`），
  让「时间→chip」的间距与官方行一致（官方是 chip 容器 6px 减去时间 1px 负边距 = 5px）；
  文案取自 `ctx.locale` 的 `workspace` 字典（官方 `time.*`，随语言切换），
  字典缺失或 locale 服务未就绪时回退到中文措辞；目录没有 `updatedAt` 时不渲染。
  时间每 30s 重算一次，避免列表静止时「刚刚」永久不变；
- **分叉按钮**：悬停分支行时，行尾时间让位给一个「分叉会话」图标按钮（官方 `workspace.fork`
  的 branch 图标、24px 按钮盒 / 14px 图标 / tertiary 色，与官方行尾 action 同度量）；
  点击走官方语义 `ctx.sessions.fork({ sessionId, increaseTitle: true })`，成功后由插件补一条
  血缘边，新会话立刻挂到来源行下面（官方 fork 不带 `atSeq`，录制器看不到，所以这里显式记录）。
  触摸设备（`hover: none`）没有悬停，按钮常显、时间隐藏，和官方行的处理一致；
- **存档跟随**：已存档的会话在树里整枝隐藏（连同全部后代）。存档状态读自
  `ctx.workspaces.list`（`archivedSessionIds`），不写入任何存档状态；当原生列表的
  「显示已归档」筛选把该行重新挂载时，整枝也随之恢复。

## 样式来源（只取补丁）

| 片段 | 来源 |
|---|---|
| `dsh-tree_chipSlot` / `dsh-tree_inlineChip` | `patch.mjs` 的 `inline-branch-toggle` + `chip-gap` |
| `dsh-tree_row` 32px 行高、`dsh-tree_select` 横向布局、`dsh-tree_summary` 14px/20px、行尾 `dsh-tree_rowToggle` | `fold-on-the-right` + `official-row-metrics` + `tight-gap` |
| `dsh-tree_gutterSpinner` / `dsh-tree_spinner*` | `gutter-status` |
| `dsh-tree_time`（10px/16px、tertiary、`margin-inline-end:-1px`） | 官方 `ui-workspace` 的 `Rows.module.css` 里 `.time` / `.rowResting` 的度量 |
| `dsh-tree_forkButton`（24px 盒、14px 图标、tertiary） | 官方 `.iconButton` + `workspace.fork`（`IconBranchOutlineRegular`，取自应用图标 sprite） |
| `dsh-tree_menu` / 连接格 / 圆点 / 分支 chip | 补丁里保留的模块 CSS |

**本版修正**：菜单不再用 `padding-left:18px` 做缩进 —— 那会把行盒整体右移，导致子行的
hover/选中底色比父行窄一截。改为菜单 `padding-left:0` + 行内 `::before` 18px 占位，
缩进只发生在行内，底色始终占满整行宽度。

## 重命名标题

- 双击分支行标题（或「已折叠」源行标题）→ 行内输入框；
- `Enter` 提交、`Esc` 取消、失焦提交；
- 走官方接口：`ctx.sessions.retain(id)` → `await ready` → `binding.session.rename(title)` → `release()`，只追加一条标题事件，列表刷新后 `displayTitle` 自动更新；
- 单击行仍然是打开会话；为了区分双击，单击有 220ms 延迟。

## 数据

`parentId` 在 DSH 0.2.2 只对 subagent 子会话有值，所以 fork 血缘由插件在
`ctx.sessions.fork` 成功回调里记录（仅当调用带 `atSeq`，即真正的分支；clone 不记），
存本 origin 的 localStorage（`dsh-session-fork-tree/lineage/v1`）。不写会话日志。

会话目录本身不带存档字段，存档集合只存在于 Workspace 投影：插件用
`ctx.workspaces.list` 订阅 `archivedSessionIds`，据此决定哪些分支不画。

早期换用上游实现时记录在 `session-tree.forkLineage.v1` 的边会在启动时一次性导入。

## 诊断

```js
__dshSessionForkTree.build        // '0.13.0'，对比 package.json 判断是否已热更新
__dshSessionForkTree.forkWrapped()
__dshSessionForkTree.lineage()
__dshSessionForkTree.dom(sessionId) // 行盒/菜单的 x 与宽度，排查缩进或时间戳对齐
```
