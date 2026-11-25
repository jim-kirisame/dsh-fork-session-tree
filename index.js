/**
 * Host half of dsh-session-tree-lite.
 *
 * The panel is presentation-only: the browser half reads the Client session
 * catalog (`ctx.sessions.list`, shipped by the web app) and opens sessions
 * through the official navigation services. Nothing here touches a session
 * log, a model surface, or a tool registry — this row exists so the bundle has
 * a host entry and so the Web profile discovers the package's `./client` chunk.
 */

/** Plugin identity used by the loader and by error messages. */
export const name = 'dsh-session-tree-lite'

/**
 * Mount the plugin.
 *
 * Intentionally empty: the whole feature lives in the browser half. Kept as a
 * function so a later host-side need (for example a cold-log title read for
 * branch labels) has an obvious insertion point.
 */
export function apply() {}
