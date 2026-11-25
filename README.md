# dsh-session-tree-lite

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
- 运行中的会话在节点处显示 12px 呼吸光环（`dsh-tree_gutterSpinner`）。

## 样式来源（只取补丁）

| 片段 | 来源 |
|---|---|
| `dsh-tree_chipSlot` / `dsh-tree_inlineChip` | `patch.mjs` 的 `inline-branch-toggle` + `chip-gap` |
| `dsh-tree_row` 32px 行高、`dsh-tree_select` 横向布局、`dsh-tree_summary` 14px/20px、行尾 `dsh-tree_rowToggle` | `fold-on-the-right` + `official-row-metrics` + `tight-gap` |
| `dsh-tree_gutterSpinner` / `dsh-tree_spinner*` | `gutter-status` |
| `dsh-tree_menu` / 连接格 / 圆点 / 分支 chip | 补丁里保留的模块 CSS |

**本版修正**：菜单不再用 `padding-left:18px` 做缩进 —— 那会把行盒整体右移，导致子行的
hover/选中底色比父行窄一截。改为菜单 `padding-left:0` + 行内 `::before` 18px 占位，
缩进只发生在行内，底色始终占满整行宽度。

## 重命名标题

- 双击分支行标题（或「已折叠」源行标题）→ 打开重命名弹窗；
- 弹窗按官方对话框度量实现：输入框 44px 高、`.5px` 边框、`--dsw-radius-lg` 圆角、14px/22px 字号，按钮与遮罩都用 `--dsw-alias-*` 令牌；
- `Enter` 提交、`Esc` / 点遮罩取消；
- 提交走官方接口：`ctx.sessions.retain(id)` → `await ready` → `binding.session.rename(title)` → `release()`，只追加一条标题事件，列表刷新后 `displayTitle` 自动更新；
- 单击行仍然是打开会话；为了区分双击，单击有 220ms 延迟。

## 数据

`parentId` 在 DSH 0.2.2 只对 subagent 子会话有值，所以 fork 血缘由插件在
`ctx.sessions.fork` 成功回调里记录（仅当调用带 `atSeq`，即真正的分支；clone 不记），
存本 origin 的 localStorage（`dsh-session-tree-lite/lineage/v1`）。不写会话日志。

早期换用上游实现时记录在 `session-tree.forkLineage.v1` 的边会在启动时一次性导入。

## 诊断

```js
__dshSessionTreeLite.forkWrapped()
__dshSessionTreeLite.lineage()
```
