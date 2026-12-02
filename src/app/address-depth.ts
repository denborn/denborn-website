/**
 * What in an address's query is a view of its page, one step further in each:
 * what a player has open in a session (`open`), and whose it is when it is a
 * teammate's (`of`).
 */
const VIEWS = ['open', 'of'] as const

/**
 * How far in an address is: one for each part of its path, and one more for
 * each view its query names. The frame moves its screens the way of going
 * further in or of coming back by it, when a move is not one back through the
 * visit's history.
 */
export function addressDepth(pathname: string, search: string): number {
  const query = new URLSearchParams(search)
  return pathname.split('/').filter(Boolean).length + VIEWS.filter((view) => (query.get(view) ?? '') !== '').length
}
