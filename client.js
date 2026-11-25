/**
 * Browser half of dsh-session-tree-lite: the inline branch menu in the left
 * Session list, and nothing else.
 *
 * The visual language is the previous @robiteame/dsh-client-ui-session-tree
 * inline menu (MIT): the stylesheet below is copied verbatim from its published
 * bundle, and the row markup mirrors it, so the menu looks identical in place.
 *
 * Branch lineage: DSH 0.2.2 records only subagent parents in a Session header,
 * so ordinary fork edges are captured here when ctx.sessions.fork resolves and
 * kept in this origin's localStorage. No session log is ever written.
 */

window.__ModuleLoader__.load({
  id: 'dsh-session-tree-lite',
  factory(require) {
    const React = require('react')
    const { createPortal } = require('react-dom')
    const { useMemo, useSyncExternalStore } = React
    const h = React.createElement

    /** localStorage key holding the recorded fork edges. */
    const LINEAGE_KEY = 'dsh-session-tree-lite/lineage/v1'
    /** Idempotence stash for the wrapped native fork. */
    const FORK_STASH = Symbol.for('dsh-session-tree-lite/original-fork')
    const PROTO_STASH = Symbol.for('dsh-session-tree-lite/prototype-fork')
    /** Non-zero while this plugin itself is calling fork (never recorded). */
    let ownForkInFlight = 0
    /** Stylesheet identity in the document head. */
    const STYLE_ID = '@dsh-session-tree-lite/inline-menu.css'

    /** Class names of the upstream inline menu. */
    const CLS = {
      menu: 'dsh-tree_menu',
      row: 'dsh-tree_row',
      rowCurrent: 'dsh-tree_rowCurrent',
      cell: 'dsh-tree_cell',
      cellRail: 'dsh-tree_cellRail',
      cellElbow: 'dsh-tree_cellElbow',
      cellElbowLast: 'dsh-tree_cellElbowLast',
      select: 'dsh-tree_select',
      branchChip: 'dsh-tree_branchChip',
      summary: 'dsh-tree_summary',
    }

    /** Upstream stylesheet, copied verbatim. */
    const CSS = "/* Inline /fork menus portal immediately after their native Session row. The\n   host is layout-transparent so the menu participates directly in the native\n   session-list flow instead of creating a separate dock. */\n.dsh-tree_host {\n  display: contents;\n}\n\n.dsh-tree_menu {\n  margin: 0;\n  padding: 2px 3px 6px 18px;\n  list-style: none;\n}\n\n/* One branch row: connector cells carry both the tree rails and the depth\n   indentation, so indentation never exists without its connector line. */\n.dsh-tree_row {\n  display: flex;\n  align-items: stretch;\n  width: 100%;\n  min-width: 0;\n  min-height: 36px;\n  margin: 0;\n  border-radius: 7px;\n  color: inherit;\n  list-style: none;\n}\n.dsh-tree_row:hover { background: var(--dsw-alias-interactive-bg-hover); }\n.dsh-tree_rowCurrent {\n  background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 12%, transparent);\n  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--dsw-alias-state-business-primary) 34%, transparent);\n}\n\n.dsh-tree_cell {\n  position: relative;\n  flex: none;\n  width: 14px;\n}\n/* Vertical rail segment: an ancestor level whose siblings continue below. */\n.dsh-tree_cellRail::before {\n  content: '';\n  position: absolute;\n  top: 0;\n  bottom: 0;\n  left: 6px;\n  border-left: 1px solid var(--dsw-alias-border-l3, var(--dsw-alias-border-l2));\n}\n/* Elbow into this row: drops from the parent above, then turns to the node.\n   The last child stops the rail at the turn; older siblings rail on. */\n.dsh-tree_cellElbow::before {\n  content: '';\n  position: absolute;\n  top: 0;\n  bottom: 50%;\n  left: 6px;\n  border-left: 1px solid var(--dsw-alias-border-l3, var(--dsw-alias-border-l2));\n}\n.dsh-tree_cellElbow:not(.dsh-tree_cellElbowLast)::before { bottom: 0; }\n.dsh-tree_cellElbow::after {\n  content: '';\n  position: absolute;\n  top: 50%;\n  left: 6px;\n  width: 8px;\n  border-top: 1px solid var(--dsw-alias-border-l3, var(--dsw-alias-border-l2));\n}\n.dsh-tree_expander,\n.dsh-tree_expanderPlaceholder {\n  align-self: center;\n  flex: none;\n  width: 18px;\n  height: 18px;\n  padding: 0;\n  border: 0;\n  border-radius: 5px;\n  background: transparent;\n  color: var(--dsw-alias-label-secondary);\n}\n.dsh-tree_expander {\n  display: grid;\n  place-items: center;\n  cursor: pointer;\n}\n.dsh-tree_expander svg {\n  width: 10px;\n  height: 10px;\n  transition: transform .16s ease;\n}\n.dsh-tree_expander[aria-expanded='true'] svg { transform: rotate(90deg); }\n.dsh-tree_expander:hover { background: var(--dsw-alias-interactive-bg-hover); }\n.dsh-tree_expander:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: -2px; }\n\n.dsh-tree_select {\n  display: flex;\n  flex: 1;\n  flex-direction: column;\n  justify-content: center;\n  gap: 1px;\n  min-width: 0;\n  padding: 4px;\n  border: 0;\n  background: transparent;\n  color: inherit;\n  font: inherit;\n  text-align: left;\n  cursor: pointer;\n}\n.dsh-tree_select:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: -2px; }\n.dsh-tree_select:disabled { cursor: wait; opacity: .6; }\n\n.dsh-tree_forkBadge {\n  flex: none;\n  color: var(--dsw-alias-state-business-primary);\n  font-size: 10px;\n  line-height: 14px;\n}\n.dsh-tree_branchChip {\n  flex: none;\n  overflow: hidden;\n  max-width: 96px;\n  padding: 0 4px;\n  border-radius: 3px;\n  font-size: 10px;\n  line-height: 14px;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n.dsh-tree_branchChip {\n  background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 14%, transparent);\n  color: var(--dsw-alias-state-business-primary);\n}\n.dsh-tree_runningDot {\n  flex: none;\n  width: 6px;\n  height: 6px;\n  border-radius: 50%;\n  background: var(--dsw-alias-state-business-primary);\n  animation: branch-menu-pulse 1.4s ease-in-out infinite;\n}\n@keyframes branch-menu-pulse {\n  0%, 100% { opacity: .35; }\n  50% { opacity: 1; }\n}\n.dsh-tree_summary {\n  display: block;\n  overflow: hidden;\n  min-width: 0;\n  width: 100%;\n  color: var(--dsw-alias-label-primary);\n  font-size: 12px;\n  line-height: 17px;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n\n@media (prefers-reduced-motion: reduce) {\n  .dsh-tree_expander svg { transition: none; }\n  .dsh-tree_runningDot { animation: none; }\n}\n\n.dsh-tree_chipSlot{display:inline-flex;align-items:center;flex:none;margin-inline-start:auto;padding-inline-start:6px}\n.dsh-tree_inlineChip{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;gap:4px;flex:none;padding:1px 6px;border-radius:999px;font:inherit;font-size:11px;line-height:16px;color:var(--dsw-alias-label-secondary,#8a8a8a);background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.12));cursor:pointer;-webkit-user-select:none;user-select:none}\n.dsh-tree_inlineChip:hover{color:var(--dsw-alias-label-primary,#3c3c3c)}\n.dsh-tree_inlineChip svg{width:10px;height:10px;transition:transform .12s ease}\n.dsh-tree_inlineChip[aria-expanded=\"true\"] svg{transform:rotate(90deg)}\n.dsh-tree_row{min-height:32px;border-radius:var(--dsw-radius-md)}\n.dsh-tree_row .dsh-tree_select{flex-direction:row;align-items:center;justify-content:flex-start;gap:0;height:32px;padding:0 8px 0 4px}\n.dsh-tree_row .dsh-tree_rowToggle{align-self:center;margin-inline:2px 8px}\n.dsh-tree_gutterSpinner{position:absolute;top:50%;left:0;transform:translateY(-50%);color:var(--dsw-alias-label-tertiary)}\n.dsh-tree_row .dsh-tree_summary{flex:1 1 auto;width:auto;min-width:0;margin:0 4px 0 4px;font-size:14px;line-height:20px;color:var(--dsw-alias-label-primary)}\n.dsh-tree_rowCurrent{background:var(--dsw-alias-interactive-bg-hover);box-shadow:none}\n.dsh-tree_row .dsh-tree_branchChip{flex:none;margin-inline-start:6px;font-size:10px;line-height:16px}\n.dsh-tree_spinnerMotion{transform-origin:center;animation:dsh-tree-state-spin 1.5s linear infinite}\n.dsh-tree_spinnerTrack,.dsh-tree_spinnerArc{fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round}\n.dsh-tree_spinnerTrack{opacity:.25}\n.dsh-tree_spinnerArc{stroke-dasharray:12 150;animation:dsh-tree-state-dash 1.5s ease-in-out infinite}\n@keyframes dsh-tree-state-spin{to{transform:rotate(360deg)}}\n@keyframes dsh-tree-state-dash{0%{stroke-dasharray:12 150;stroke-dashoffset:0}50%{stroke-dasharray:24 150;stroke-dashoffset:-6}100%{stroke-dasharray:12 150;stroke-dashoffset:0}}\n@media (prefers-reduced-motion:reduce){.dsh-tree_spinnerMotion,.dsh-tree_spinnerArc{animation:none}.dsh-tree_spinnerArc{stroke-dasharray:18 150;stroke-dashoffset:-3}}\n/* Layout: the menu adds no padding; rows copy the native pill geometry (a\n   transparent inline border + background-clip: padding-box) so the fill lines\n   up with a native row without measuring anything. */\n.dsh-tree_menu{padding:0;margin:0;--dsh-tree-row-gap:4px}\n.dsh-tree_menu > .dsh-tree_row{box-sizing:border-box !important;border-inline:var(--dsh-sidebar-paint-inset,3px) solid transparent !important;background-clip:padding-box !important;margin-inline:0 !important}\n.dsh-tree_row::before{content:'';flex:none;width:15px}\n.dsh-tree_menu .dsh-tree_row{margin-block:var(--dsh-tree-row-gap)}\n.dsh-tree_cellRail::before{top:calc(-1 * var(--dsh-tree-row-gap));bottom:0}\n.dsh-tree_cellElbow::before{top:calc(-1 * var(--dsh-tree-row-gap));bottom:50%}\n.dsh-tree_cellElbow:not(.dsh-tree_cellElbowLast)::before{bottom:0}\n.dsh-tree_liteSeat{display:none}\n.dsh-tree_foldHint{margin-inline-start:6px;padding:0 4px;border-radius:3px;font-size:10px;line-height:14px;color:var(--dsw-alias-label-tertiary);background:var(--dsw-alias-interactive-bg-hover)}\n.dsh-tree_rowDetached .dsh-tree_summary{color:var(--dsw-alias-label-secondary)}\n/* Rename dialog, matching the workspace dialog metrics (44px field, .5px border,\n   lg radius) and the app surface tokens. */\n.dsh-tree_dialogBackdrop{position:fixed;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;padding:24px;background:rgb(0 0 0 / 32%)}\n.dsh-tree_dialog{box-sizing:border-box;width:min(420px,100%);padding:20px 20px 16px;border-radius:var(--dsw-radius-lg);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);box-shadow:var(--dsw-elevation-panel)}\n.dsh-tree_dialogTitle{margin:0 0 12px;font-size:14px;line-height:20px;font-weight:500;color:var(--dsw-alias-label-primary)}\n.dsh-tree_dialogInput{box-sizing:border-box;width:100%;height:44px;padding:7px 14px;border:.5px solid var(--dsw-alias-border-l4);border-radius:var(--dsw-radius-lg);background:transparent;color:var(--dsw-alias-label-primary);font-size:14px;line-height:22px;outline:none}\n.dsh-tree_dialogInput:focus{border-color:var(--dsw-alias-state-business-primary)}\n.dsh-tree_dialogActions{display:flex;justify-content:flex-end;gap:8px;margin-top:16px}\n.dsh-tree_dialogButton{min-height:30px;padding:5px 12px;border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md);background:transparent;color:inherit;font:inherit;font-size:13px;cursor:pointer}\n.dsh-tree_dialogButton:hover{background:var(--dsw-alias-interactive-bg-hover)}\n.dsh-tree_dialogButton:disabled{opacity:.5;cursor:not-allowed}\n.dsh-tree_dialogPrimary{border-color:transparent;background:var(--dsw-alias-state-business-primary);color:#fff}";

    /** Copy for the interactive labels. */
    const COPY = {
      fold: '收起分支',
      unfold: '展开分支',
      open: '打开会话',
      menuLabel: ' 的分支',
    }

    /** Stable empty child list. */
    const NO_CHILDREN = []
    /** One-shot geometry report, so a mismatch can be diagnosed from the console. */
    let geometryLogged = false
    /** Store fallbacks for a missing injected store. */
    const NOOP_SUBSCRIBE = () => () => {}
    const EMPTY_LIST_STATE = { ids: [], byId: {}, projectionsBySession: {} }
    const EMPTY_STATE_SNAPSHOT = () => EMPTY_LIST_STATE

    /** Install the upstream stylesheet once per document. */
    function installStyles() {
      if (typeof document === 'undefined') return
      if (document.querySelector('style[data-dsh-session-tree-lite-css="' + STYLE_ID + '"]') !== null) return
      const tag = document.createElement('style')
      tag.dataset.dshSessionTreeLiteCss = STYLE_ID
      tag.textContent = CSS
      document.head.appendChild(tag)
    }

    // ---------------------------------------------------------------------
    // Lineage (client-local; no session-log writes)
    // ---------------------------------------------------------------------

    let lineageCache = null
    let lineageRevision = 0
    const lineageListeners = new Set()

    /** Read (and lazily load) the recorded fork edges. */
    function readLineage() {
      if (lineageCache !== null) return lineageCache
      const loaded = new Map()
      try {
        const raw = window.localStorage.getItem(LINEAGE_KEY)
        const parsed = raw === null ? null : JSON.parse(raw)
        if (parsed !== null && typeof parsed === 'object') {
          for (const [childId, value] of Object.entries(parsed)) {
            if (typeof value?.parentId !== 'string' || value.parentId === '') continue
            loaded.set(childId, {
              parentId: value.parentId,
              atSeq: typeof value.atSeq === 'number' ? value.atSeq : undefined,
              at: typeof value.at === 'number' ? value.at : 0,
              branch: typeof value.branch === 'string' ? value.branch : undefined,
            })
          }
        }
      } catch {}
      lineageCache = loaded
      return loaded
    }

    /** Publish one change. */
    function bumpLineage() {
      lineageRevision += 1
      for (const listener of lineageListeners) listener()
    }

    /** Persist one fork edge. */
    function recordLineage(childId, parentId, atSeq) {
      const edges = readLineage()
      // A new fork must land as a tree node immediately: unfold its source group.
      collapsedIds.delete(parentId)
      edges.set(childId, {
        parentId,
        atSeq: typeof atSeq === 'number' ? atSeq : undefined,
        at: Date.now(),
      })
      try {
        const plain = {}
        for (const [key, value] of edges) plain[key] = value
        window.localStorage.setItem(LINEAGE_KEY, JSON.stringify(plain))
      } catch {}
      bumpLineage()
    }

    /** Subscribe to lineage revisions. */
    function subscribeLineage(listener) {
      lineageListeners.add(listener)
      return () => {
        lineageListeners.delete(listener)
      }
    }

    /** Current lineage revision. */
    function lineageSnapshot() {
      return lineageRevision
    }

    /**
     * Re-read the persisted lineage when another tab or window writes it. Without
     * this, a fork made in one tab leaves every other open tab showing the flat
     * native list until a reload.
     */
    function installLineageSync() {
      const reload = () => {
        lineageCache = null
        bumpLineage()
      }
      const onStorage = (event) => {
        if (event.key !== null && event.key !== LINEAGE_KEY) return
        reload()
      }
      const onVisibility = () => {
        if (typeof document !== 'undefined' && document.visibilityState === 'visible') reload()
      }
      window.addEventListener('storage', onStorage)
      window.addEventListener('focus', reload)
      document.addEventListener('visibilitychange', onVisibility)
      return () => {
        window.removeEventListener('storage', onStorage)
        window.removeEventListener('focus', reload)
        document.removeEventListener('visibilitychange', onVisibility)
      }
    }

    /**
     * Record the edge of every fork the UI performs through the official API.
     * The native chat branch button calls ctx.sessions.fork directly, so this
     * wrapper is the only seam that sees it.
     */
    function installForkRecorder(ctx) {
      const sessions = ctx.sessions
      if (sessions === undefined) return () => {}
      const record = (options, childId) => {
        try {
          if (ownForkInFlight !== 0) return
          if (typeof options !== 'object' || options === null) return
          if (typeof options.atSeq !== 'number') return
          if (typeof childId !== 'string' || typeof options.sessionId !== 'string') return
          recordLineage(childId, options.sessionId, options.atSeq)
        } catch {}
      }
      const wrap = (original) => (options) => Promise.resolve(original(options)).then((childId) => {
        record(options, childId)
        return childId
      })
      try {
        // The service object may be frozen; patch the instance when possible and
        // fall back to the prototype so the chat UI's own call site sees it.
        const native = sessions[FORK_STASH] ?? sessions.fork.bind(sessions)
        try {
          Object.defineProperty(sessions, FORK_STASH, { value: native, configurable: true })
        } catch {}
        const patched = wrap(native)
        try {
          sessions.fork = patched
        } catch {}
        if (sessions.fork !== patched) {
          const proto = Object.getPrototypeOf(sessions)
          if (proto !== null && typeof proto.fork === 'function') {
            const hadProto = Object.prototype.hasOwnProperty.call(proto, PROTO_STASH)
            if (!hadProto) {
              const protoNative = proto.fork
              Object.defineProperty(proto, PROTO_STASH, { value: true, configurable: true })
              proto.fork = function fork(options) {
                return Promise.resolve(protoNative.call(this, options)).then((childId) => {
                  record(options, childId)
                  return childId
                })
              }
            }
          }
        }
        return () => {}
      } catch {
        return () => {}
      }
    }

    // ---------------------------------------------------------------------
    // Native row registry (discovered through the seat we own)
    // ---------------------------------------------------------------------

    const rowElements = new Map()
    let rowRevision = 0
    const rowListeners = new Set()

    /** Publish one live row element. */
    function registerRowElement(sessionId, element) {
      if (rowElements.get(sessionId) === element) return
      rowElements.set(sessionId, element)
      rowRevision += 1
      for (const listener of rowListeners) listener()
    }

    /** Withdraw a row element only while it is still the published one. */
    function unregisterRowElement(sessionId, element) {
      if (rowElements.get(sessionId) !== element) return
      rowElements.delete(sessionId)
      rowRevision += 1
      for (const listener of rowListeners) listener()
    }

    /** Force a row-geometry re-read (new rows mounted, rows removed). */
    function bumpRows() {
      rowRevision += 1
      for (const listener of rowListeners) listener()
    }

    /** Subscribe to row-element revisions. */
    function subscribeRowElements(listener) {
      rowListeners.add(listener)
      return () => {
        rowListeners.delete(listener)
      }
    }

    /** Current row-element revision. */
    function rowElementSnapshot() {
      return rowRevision
    }

    // ---------------------------------------------------------------------
    // Fold state
    // ---------------------------------------------------------------------

    const collapsedIds = new Set()
    let collapsedRevision = 0
    const collapsedListeners = new Set()

    /** Toggle one fold. */
    function toggleCollapsed(sessionId) {
      if (collapsedIds.has(sessionId)) collapsedIds.delete(sessionId)
      else collapsedIds.add(sessionId)
      collapsedRevision += 1
      for (const listener of collapsedListeners) listener()
    }

    /** Subscribe to fold revisions. */
    function subscribeCollapsed(listener) {
      collapsedListeners.add(listener)
      return () => {
        collapsedListeners.delete(listener)
      }
    }

    /** Current fold revision. */
    function collapsedSnapshot() {
      return collapsedRevision
    }

    // ---------------------------------------------------------------------
    // Catalog -> forest
    // ---------------------------------------------------------------------

    /** Normalize one catalog row. */
    function rowOf(summary) {
      const title = typeof summary?.displayTitle === 'string' && summary.displayTitle !== ''
        ? summary.displayTitle
        : typeof summary?.title === 'string' && summary.title !== ''
          ? summary.title
          : String(summary?.id ?? '')
      return {
        id: String(summary?.id ?? ''),
        title,
        parentId: typeof summary?.parentId === 'string' && summary.parentId !== '' ? summary.parentId : undefined,
        running: summary?.running === true,
        updatedAt: typeof summary?.updatedAt === 'number' && Number.isFinite(summary.updatedAt) ? summary.updatedAt : 0,
      }
    }

    /** Build roots/children/rows from the catalog plus the recorded lineage. */
    function buildForest(state, lineage) {
      const byId = state?.byId ?? {}
      const ids = Array.isArray(state?.ids) && state.ids.length > 0 ? state.ids : Object.keys(byId)
      const rows = new Map()
      for (const id of ids) {
        const summary = byId[id]
        if (summary === undefined || summary === null) continue
        if (summary.origin === 'subagent') continue
        const row = rowOf(summary)
        if (row.id === '') continue
        rows.set(row.id, row)
      }
      const children = new Map()
      const roots = []
      for (const row of rows.values()) {
        const recorded = row.parentId === undefined ? lineage.get(row.id) : undefined
        const candidate = row.parentId ?? recorded?.parentId
        const parentId = candidate !== undefined && candidate !== row.id && rows.has(candidate) ? candidate : undefined
        if (parentId === undefined) {
          roots.push(row)
          continue
        }
        const siblings = children.get(parentId)
        if (siblings === undefined) children.set(parentId, [row])
        else siblings.push(row)
      }
      const newestFirst = (left, right) => right.updatedAt - left.updatedAt || left.id.localeCompare(right.id)
      roots.sort(newestFirst)
      for (const siblings of children.values()) siblings.sort(newestFirst)
      return { roots, children, rows, size: rows.size }
    }

    /** The Session the layout currently shows. */
    function currentSessionId(state) {
      const byId = state?.byId ?? {}
      const ids = Array.isArray(state?.ids) ? state.ids : []
      for (const id of ids) {
        const row = byId[id]
        if (row !== undefined && (row?.retainedBy?.mainView ?? 0) > 0) return id
      }
      return undefined
    }

    // ---------------------------------------------------------------------
    // Components
    // ---------------------------------------------------------------------

    /** Chevron shared by both disclosure controls. */
    function Chevron() {
      return h('svg', {
        viewBox: '0 0 12 12',
        'aria-hidden': 'true',
        children: h('path', {
          d: 'M4 2l4 4-4 4',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: '1.5',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        }),
      })
    }

    /** Running marker drawn on the row's tree node, as upstream draws it. */
    function GutterSpinner() {
      return h('svg', {
        className: 'dsh-tree_gutterSpinner',
        'data-state': 'ongoing',
        width: 12,
        height: 12,
        viewBox: '0 0 24 24',
        'aria-hidden': 'true',
        children: h('g', { className: 'dsh-tree_spinnerMotion' },
          h('circle', { className: 'dsh-tree_spinnerTrack', cx: 12, cy: 12, r: 9.5 }),
          h('circle', { className: 'dsh-tree_spinnerArc', cx: 12, cy: 12, r: 9.5 })),
      })
    }

    /** Seat in the native row's trailing icon list: publishes the row element. */
    function SessionRowSeat(props) {
      const ref = React.useRef(null)
      const sessionId = typeof props.sessionId === 'string' ? props.sessionId : undefined
      React.useLayoutEffect(() => {
        const node = ref.current
        if (sessionId === undefined || node === null) return undefined
        const row = node.closest('[role="treeitem"]')
        if (row === null) return undefined
        registerRowElement(sessionId, row)
        return () => unregisterRowElement(sessionId, row)
      }, [sessionId])
      return h('span', { ref, className: 'dsh-tree_liteSeat', 'data-session-tree-lite-seat': sessionId ?? '' })
    }

    /** Fold chip that sits on the source Session's own native row. */
    function BranchToggle(props) {
      const { group, expanded, onToggle } = props
      const label = expanded ? COPY.fold : COPY.unfold
      return h('button', {
        type: 'button',
        className: 'dsh-tree_inlineChip',
        'data-session-tree-branch-toggle': group.id,
        'aria-expanded': expanded,
        'aria-label': label + ' - ' + group.title,
        title: label + ' - ' + group.title,
        draggable: false,
        onClick: (event) => {
          event.preventDefault()
          event.stopPropagation()
          onToggle(group.id)
        },
        onPointerDown: (event) => {
          event.stopPropagation()
        },
        onDoubleClick: (event) => {
          event.preventDefault()
          event.stopPropagation()
        },
      },
        h(Chevron),
        h('span', null, String(group.childCount)))
    }

    /** The source Session drawn inline when its own native row is not mounted. */
    function DetachedHeader(props) {
      const { root, onOpen, onBeginRename } = props
      return h('li', {
        className: [CLS.row, 'dsh-tree_rowDetached'].join(' '),
        'data-branch-session-id': root.id,
        'data-branch-detached': 'true',
      },
        h('span', {
          className: [CLS.cell, CLS.cellElbow, CLS.cellElbowLast].filter(Boolean).join(' '),
          'aria-hidden': 'true',
        }),
        h('button', {
          type: 'button',
          className: CLS.select,
          title: root.title,
          onClick: () => onOpen(root.id),
          onDoubleClick: (event) => {
            event.preventDefault()
            event.stopPropagation()
            onBeginRename?.(root.id, root.title)
          },
        },
          h('span', { className: CLS.summary }, root.title),
          h('span', { className: 'dsh-tree_foldHint' }, '已折叠')))
    }

    /** One branch row: upstream markup, upstream classes, native-style rename dialog. */
    function BranchRow(props) {
      const { row, isLast, railContinues, childCount, current, expanded, onToggle, onOpen, onBeginRename } = props
      const clickTimer = React.useRef(null)
      React.useEffect(() => () => window.clearTimeout(clickTimer.current), [])
      const label = expanded ? COPY.fold : COPY.unfold
      return h('li', {
        className: [CLS.row, current ? CLS.rowCurrent : undefined].filter(Boolean).join(' '),
        'data-branch-session-id': row.id,
        'data-branch-depth': props.depth,
      },
        railContinues.map((continues, level) => h('span', {
          key: 'rail-' + level,
          className: [CLS.cell, continues ? CLS.cellRail : undefined].filter(Boolean).join(' '),
          'aria-hidden': 'true',
        })),
        h('span', {
          className: [CLS.cell, CLS.cellElbow, isLast ? CLS.cellElbowLast : undefined].filter(Boolean).join(' '),
          'aria-hidden': 'true',
        }, row.running ? h(GutterSpinner) : null),
        h('button', {
          type: 'button',
          className: CLS.select,
          'aria-label': COPY.open + ' - ' + row.title,
          'aria-current': current ? 'true' : undefined,
          title: row.title,
          onClick: () => {
            // A short delay separates a navigation click from the first half of a
            // double-click that opens the rename dialog.
            window.clearTimeout(clickTimer.current)
            clickTimer.current = window.setTimeout(() => onOpen(row.id), 220)
          },
          onDoubleClick: (event) => {
            event.preventDefault()
            event.stopPropagation()
            window.clearTimeout(clickTimer.current)
            onBeginRename?.(row.id, row.title)
          },
        },
          h('span', { className: CLS.summary }, row.title),
          row.branch === undefined ? null : h('span', { className: CLS.branchChip }, row.branch)),
        childCount > 0 ? h('button', {
          type: 'button',
          className: 'dsh-tree_inlineChip dsh-tree_rowToggle',
          'aria-expanded': expanded,
          'aria-label': label + ' - ' + row.title,
          title: label,
          onClick: (event) => {
            event.preventDefault()
            event.stopPropagation()
            onToggle(row.id)
          },
        }, h(Chevron), h('span', null, String(childCount))) : null)
    }

    /** Rows of one menu, recursively, with rail state for each depth. */
    function branchRows(parentId, forest, railContinues, depth, props) {
      const children = forest.children.get(parentId) ?? NO_CHILDREN
      const out = []
      children.forEach((row, index) => {
        const isLast = index === children.length - 1
        const kids = forest.children.get(row.id) ?? NO_CHILDREN
        out.push(h(BranchRow, {
          key: row.id,
          row,
          depth,
          isLast,
          railContinues,
          childCount: kids.length,
          current: row.id === props.currentId,
          expanded: !collapsedIds.has(row.id),
          onToggle: props.onToggle,
          onOpen: props.onOpen,
          onBeginRename: props.onBeginRename,
          branch: props.lineage.get(row.id)?.branch,
        }))
        if (kids.length > 0 && !collapsedIds.has(row.id)) {
          out.push(...branchRows(row.id, forest, [...railContinues, !isLast], depth + 1, props))
        }
      })
      return out
    }

    /**
     * The elements the list actually lays out for one row. Each row is rendered
     * inside a per-row wrapper (the animated-rows span); the menu has to be a
     * sibling of that wrapper, not a child of it, or the wrapper clips it and the
     * row's own box stops being the layout reference.
     */
    function rowWrapper(row) {
      let node = row
      let parent = node.parentElement
      while (parent !== null) {
        if (parent.getAttribute('role') === 'tree') break
        // Climb out of inline wrappers: a block menu inside an inline box collapses
        // to zero width and clips its rows.
        let inline = parent.tagName === 'SPAN'
        if (!inline) {
          try {
            const display = window.getComputedStyle(parent).display
            inline = display === 'inline' || display === 'contents'
          } catch {}
        }
        if (!inline) break
        node = parent
        parent = parent.parentElement
      }
      return node
    }

    /** Guards the fold so only one batch is revealed per tick. */
    let expandingHidden = false
    /** Bounds the reveal so a missing source never unfolds the whole list. */
    let expansionBudget = 40

    /**
     * The native list folds older Sessions behind a "expand the remaining N"
     * button and reveals them five at a time. A fork of an older Session has no
     * mounted source row, so advance that fold one batch at a time inside the
     * branch's own group, and stop as soon as the source row mounts: only what is
     * needed gets revealed.
     * @returns whether a batch was requested.
     */
    function expandHiddenSessions(nearRow) {
      if (expandingHidden || expansionBudget <= 0) return false
      let scope = nearRow ?? null
      let button = null
      for (let depth = 0; depth < 8 && scope !== null && button === null; depth += 1) {
        const candidates = [...scope.querySelectorAll('button')]
        button = candidates.find((candidate) => /^(展开其余|展开|Expand|Show)/u.test((candidate.textContent ?? '').trim())) ?? null
        scope = scope.parentElement
      }
      if (button === null) return false
      expandingHidden = true
      expansionBudget -= 1
      try {
        button.click()
      } catch {}
      window.setTimeout(() => {
        expandingHidden = false
      }, 260)
      return true
    }

    /** Rename dialog styled after the workspace's own modal dialog. */
    function RenameDialog(props) {
      const [draft, setDraft] = React.useState(props.title ?? '')
      const [busy, setBusy] = React.useState(false)
      const submit = async () => {
        const next = draft.trim()
        if (next === '' || busy) return
        setBusy(true)
        try {
          await props.onSubmit(next)
        } finally {
          setBusy(false)
        }
      }
      return h('div', {
        className: 'dsh-tree_dialogBackdrop',
        onMouseDown: (event) => {
          if (event.target === event.currentTarget) props.onCancel()
        },
      },
        h('div', {
          className: 'dsh-tree_dialog',
          role: 'dialog',
          'aria-modal': 'true',
          'aria-label': '重命名会话',
        },
          h('div', { className: 'dsh-tree_dialogTitle' }, '重命名会话'),
          h('input', {
            className: 'dsh-tree_dialogInput',
            value: draft,
            autoFocus: true,
            spellCheck: false,
            'aria-label': '会话标题',
            onChange: (event) => setDraft(event.target.value),
            onKeyDown: (event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                void submit()
              } else if (event.key === 'Escape') {
                event.preventDefault()
                props.onCancel()
              }
            },
          }),
          h('div', { className: 'dsh-tree_dialogActions' },
            h('button', {
              type: 'button',
              className: 'dsh-tree_dialogButton',
              onClick: () => props.onCancel(),
            }, '取消'),
            h('button', {
              type: 'button',
              className: 'dsh-tree_dialogButton dsh-tree_dialogPrimary',
              disabled: draft.trim() === '' || busy,
              onClick: () => {
                void submit()
              },
            }, '重命名'))))
    }

    /**
     * Inline branch menus in the left list.
     *
     * The native list is a flat, recency-ordered row list with no seat that can
     * reorder it, so the tree is built the way the previous plugin built it:
     * hide the native child rows and portal the menu directly after the source
     * row, restoring them when folded. Any subtree whose source row cannot be
     * found stays untouched rather than disappearing.
     */
    function BranchOverlay(props) {
      const store = props.store
      const subscribe = typeof store?.subscribe === 'function' ? store.subscribe : NOOP_SUBSCRIBE
      const getSnapshot = typeof store?.getSnapshot === 'function' ? store.getSnapshot : EMPTY_STATE_SNAPSHOT
      const state = useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
      const lineageRev = useSyncExternalStore(subscribeLineage, lineageSnapshot, lineageSnapshot)
      const rowRev = useSyncExternalStore(subscribeRowElements, rowElementSnapshot, rowElementSnapshot)
      const collapsedRev = useSyncExternalStore(subscribeCollapsed, collapsedSnapshot, collapsedSnapshot)
      const forest = useMemo(() => buildForest(state, readLineage()), [state, lineageRev])
      const currentId = useMemo(() => currentSessionId(state), [state])
      const [renaming, setRenaming] = React.useState(null)
      const menus = React.useRef(new Map())
      const detachedRoots = React.useRef(new Set())
      const chips = React.useRef(new Map())
      const hidden = React.useRef(new Map())
      const [, setTick] = React.useState(0)

      React.useEffect(() => {
        const keep = new Set()
        const wanted = new Set()
        detachedRoots.current = new Set()

        for (const root of forest.roots) {
          const children = forest.children.get(root.id) ?? NO_CHILDREN
          if (children.length === 0) continue
          const rootRow = rowElements.get(root.id)
          const source = rootRow !== undefined && rootRow.isConnected ? rootRow : null
          const near = source ?? children.map((child) => rowElements.get(child.id)).find((element) => element !== undefined) ?? null
          if (near === null) continue
          const detached = source === null
          // The source Session sits behind the list's fold. Reveal one more batch and
          // retry next pass; continue only when nothing can be revealed, and then
          // draw a detached header instead.
          if (detached && expandHiddenSessions(near)) continue

          // The chip lives on the source Session's own native row.
          let chip = chips.current.get(root.id)
          if (detached) {
            const stale = chips.current.get(root.id)
            if (stale !== undefined) {
              stale.remove()
              chips.current.delete(root.id)
            }
          }
          if (chip === undefined || !chip.isConnected) {
            chip = document.createElement('span')
            chip.className = 'dsh-tree_chipSlot'
            chip.dataset.sessionTreeBranchHost = 'chip'
            chip.dataset.sessionTreeBranchChip = root.id
            chips.current.set(root.id, chip)
          }
          if (!detached && (chip.parentElement !== rootRow || rootRow.lastElementChild !== chip)) rootRow.appendChild(chip)

          // Descendants stay hidden whether the group is open or folded: folding
          // collapses the branch in place, it must not eject its children back into
          // the outer list as siblings.
          const stack = [...children]
          while (stack.length > 0) {
            const row = stack.pop()
            wanted.add(row.id)
            stack.push(...(forest.children.get(row.id) ?? NO_CHILDREN))
          }

          if (collapsedIds.has(root.id)) {
            const folded = menus.current.get(root.id)
            if (folded !== undefined) {
              folded.remove()
              menus.current.delete(root.id)
            }
            continue
          }

          keep.add(root.id)

          let host = menus.current.get(root.id)
          if (host === undefined || !host.isConnected) {
            host = document.createElement('div')
            host.className = 'dsh-tree_host'
            host.dataset.sessionTreeBranchHost = 'mounted'
            host.dataset.sessionTreeBranchMenu = root.id
            menus.current.set(root.id, host)
          }
          const anchor = rowWrapper(near)
          if (anchor.nextSibling !== host) anchor.parentElement?.insertBefore(host, anchor.nextSibling)
        }

        for (const [rootId, host] of menus.current) {
          if (keep.has(rootId)) continue
          host.remove()
          menus.current.delete(rootId)
        }
        for (const [rootId, chip] of chips.current) {
          const children = forest.children.get(rootId) ?? NO_CHILDREN
          if (children.length > 0 && rowElements.get(rootId)?.isConnected === true) continue
          chip.remove()
          chips.current.delete(rootId)
        }

        const elements = new Set()
        for (const id of wanted) {
          const element = rowElements.get(id)
          if (element !== undefined) elements.add(rowWrapper(element))
        }
        for (const element of elements) {
          if (hidden.current.has(element)) continue
          hidden.current.set(element, element.style.display)
          element.style.display = 'none'
        }
        for (const [element, previous] of hidden.current) {
          if (elements.has(element)) continue
          element.style.display = previous
          hidden.current.delete(element)
        }
        if (!geometryLogged) {
          for (const root of forest.roots) {
            const row = rowElements.get(root.id)
            const host = menus.current.get(root.id)
            if (row === undefined || host === undefined) continue
            geometryLogged = true
            const sample = () => {
              try {
                const boxOf = (element) => {
                  if (element === null || element === undefined) return null
                  const box = element.getBoundingClientRect()
                  return { x: Math.round(box.left), w: Math.round(box.width) }
                }
                const menu = host.firstElementChild
                const firstRow = menu?.firstElementChild ?? null
                const wrapper = rowWrapper(row)
                const parent = menu?.parentElement ?? null
                console.info('[session-tree-lite] geometry', {
                  row: boxOf(row),
                  wrapper: boxOf(wrapper),
                  menu: boxOf(menu),
                  firstRow: boxOf(firstRow),
                  parent: parent === null ? null : {
                    tag: parent.tagName,
                    cls: String(parent.className || '').slice(0, 60),
                    pad: window.getComputedStyle(parent).paddingInline,
                    mar: window.getComputedStyle(parent).marginInline,
                  },
                })
              } catch {}
            }
            if (typeof requestAnimationFrame === 'function') requestAnimationFrame(sample)
            else sample()
            break
          }
        }
        setTick((tick) => tick + 1)
      }, [forest, rowRev, collapsedRev])

      React.useEffect(() => () => {
        for (const [element, previous] of hidden.current) element.style.display = previous
        hidden.current.clear()
        for (const host of menus.current.values()) host.remove()
        menus.current.clear()
        for (const chip of chips.current.values()) chip.remove()
        chips.current.clear()
      }, [])

      // The list mounts a new row asynchronously after a fork; the row seat that
      // publishes it may register after this effect ran. Watch the list itself and
      // re-read once the DOM settles, so a new child nests on the next frame
      // instead of waiting for an unrelated re-render.
      React.useEffect(() => {
        const tree = document.querySelector('[role="tree"]')
        if (tree === null || typeof MutationObserver !== 'function') return undefined
        let scheduled = false
        const observer = new MutationObserver(() => {
          if (scheduled) return
          scheduled = true
          const run = () => {
            scheduled = false
            bumpRows()
          }
          if (typeof requestAnimationFrame === 'function') requestAnimationFrame(run)
          else window.setTimeout(run, 16)
        })
        observer.observe(tree, { childList: true, subtree: true })
        return () => observer.disconnect()
      }, [])

      const portals = []
      for (const [rootId, chip] of chips.current) {
        const group = forest.rows.get(rootId)
        const children = forest.children.get(rootId) ?? NO_CHILDREN
        if (group === undefined || children.length === 0) continue
        portals.push(createPortal(h(BranchToggle, {
          group: { id: group.id, title: group.title, childCount: children.length },
          expanded: !collapsedIds.has(rootId),
          onToggle: toggleCollapsed,
        }), chip, 'chip:' + rootId))
      }
      for (const [rootId, host] of menus.current) {
        const root = forest.rows.get(rootId)
        if (root === undefined || collapsedIds.has(rootId)) continue
        const detached = detachedRoots.current.has(rootId)
        const header = detached
          ? h(DetachedHeader, {
            key: 'source',
            root,
            onOpen: props.openSession,
            onBeginRename: (id, title) => setRenaming({ id, title }),
          })
          : null
        portals.push(createPortal(h('ul', {
          className: CLS.menu,
          'data-session-tree-branch-menu': rootId,
          'aria-label': root.title + COPY.menuLabel,
        }, header, branchRows(rootId, forest, [], 0, {
          currentId,
          onToggle: toggleCollapsed,
          onOpen: props.openSession,
          onBeginRename: (id, title) => setRenaming({ id, title }),
          lineage: readLineage(),
        })), host, 'rows:' + rootId))
      }
      const dialog = renaming === null ? null : h(RenameDialog, {
        key: 'rename-dialog',
        title: renaming.title,
        onCancel: () => setRenaming(null),
        onSubmit: async (next) => {
          const target = renaming.id
          setRenaming(null)
          await props.onRename?.(target, next)
        },
      })
      if (portals.length === 0 && dialog === null) return null
      return h(React.Fragment, null, portals, dialog)
    }

    // ---------------------------------------------------------------------
    // Plugin
    // ---------------------------------------------------------------------

    return {
      inject: ['slots', 'sessions'],
      apply(ctx) {
        installStyles()

        const openSession = (sessionId) => {
          const workspace = ctx.get('uiWorkspace')
          if (workspace !== undefined && typeof workspace.openSession === 'function') {
            workspace.openSession(sessionId)
            return
          }
          ctx.sessions.open(sessionId)
        }

        const rawList = ctx.sessions.list
        const store = {
          subscribe: rawList.subscribe.bind(rawList),
          getSnapshot: rawList.getSnapshot.bind(rawList),
        }
        const renameSession = async (sessionId, title) => {
          const next = String(title ?? '').trim()
          if (next === '') return false
          let reference
          try {
            reference = ctx.sessions.retain(sessionId, { source: 'sessionTreeLiteRename' })
            await reference.ready
            const result = await reference.binding.session.rename(next)
            return result?.ok === true
          } catch (error) {
            console.warn('[session-tree-lite] rename failed', error)
            return false
          } finally {
            try {
              reference?.release()
            } catch {}
          }
        }
        const injected = () => ({ store, openSession, onRename: renameSession })

        // Tabs recorded by earlier builds of this plugin can survive in the saved
        // layout after the panel was removed. Close them so the right sidebar no
        // longer shows a dead "session tree" tab.
        const sidebar = ctx.get('sidebarRight')
        if (sidebar !== undefined) {
          ctx.effect(() => {
            const closeStale = () => {
              try {
                for (const tab of sidebar.openTabs.getSnapshot()) {
                  if (tab.kind === 'session-tree-lite') sidebar.close(tab.tabId)
                }
              } catch {}
            }
            const first = window.setTimeout(closeStale, 700)
            const second = window.setTimeout(closeStale, 2400)
            return () => {
              window.clearTimeout(first)
              window.clearTimeout(second)
            }
          }, 'session-tree-lite: close stale tree tabs')
        }

        // One-time import of edges recorded by the vendored 0.5.x build, whose
        // store lived under the upstream key.
        try {
          const raw = window.localStorage.getItem('session-tree.forkLineage.v1')
          if (raw !== null) {
            const parsed = JSON.parse(raw)
            const entries = Array.isArray(parsed?.entries) ? parsed.entries : []
            for (const entry of entries) {
              if (typeof entry?.childId !== 'string' || typeof entry?.parentId !== 'string') continue
              if (readLineage().has(entry.childId)) continue
              recordLineage(entry.childId, entry.parentId, undefined)
            }
          }
        } catch {}

        ctx.effect(() => installLineageSync(), 'session-tree-lite: lineage sync')
        ctx.effect(() => installForkRecorder(ctx), 'session-tree-lite: fork recorder')
        try {
          window.__dshSessionTreeLite = {
            lineage: () => Object.fromEntries(readLineage()),
            revision: () => lineageRevision,
            forkWrapped: () => Object.prototype.hasOwnProperty.call(ctx.sessions, FORK_STASH),
            frozen: () => Object.isFrozen(ctx.sessions),
            patched: () => Object.prototype.hasOwnProperty.call(ctx.sessions, FORK_STASH) && ctx.sessions.fork !== undefined,
            dom: (sessionId) => {
              const row = rowElements.get(sessionId)
              if (row === undefined) return 'row not found'
              const chain = []
              let node = row
              while (node !== null && chain.length < 8) {
                const box = node.getBoundingClientRect()
                const style = window.getComputedStyle(node)
                chain.push({
                  tag: node.tagName.toLowerCase(),
                  role: node.getAttribute('role'),
                  cls: String(node.className || '').slice(0, 48),
                  x: Math.round(box.left),
                  w: Math.round(box.width),
                  padL: style.paddingLeft,
                  padR: style.paddingRight,
                  marL: style.marginLeft,
                  marR: style.marginRight,
                  borL: style.borderLeftWidth,
                })
                node = node.parentElement
              }
              const host = document.querySelector('[data-session-tree-branch-menu="' + sessionId + '"]')
              const hostBox = host?.getBoundingClientRect?.()
              return { chain, host: hostBox ? { x: Math.round(hostBox.left), w: Math.round(hostBox.width) } : null }
            },
          }
        } catch {}

        ctx.slots.inject('sidebar.session.row.trailing', () => ctx.slots.register({
          name: 'sidebar.session.row.trailing',
          id: 'dsh-session-tree-lite',
          order: 50,
          inject: injected,
        }, SessionRowSeat))

        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'dsh-session-tree-lite-branches',
          order: 12,
          inject: injected,
        }, BranchOverlay))
      },
    }
  },
})
