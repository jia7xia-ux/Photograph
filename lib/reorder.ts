/**
 * Moves `id` next to `targetId`: just before it, or just after it when
 * `after` is true. Returns a new array; unknown ids leave the order unchanged.
 */
export function moveId(order: string[], id: string, targetId: string, after: boolean): string[] {
  if (id === targetId || !order.includes(id) || !order.includes(targetId)) return order;
  const rest = order.filter((x) => x !== id);
  const at = rest.indexOf(targetId) + (after ? 1 : 0);
  return [...rest.slice(0, at), id, ...rest.slice(at)];
}

/** Moves `id` one place earlier (-1) or later (+1). */
export function stepId(order: string[], id: string, dir: -1 | 1): string[] {
  const i = order.indexOf(id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= order.length) return order;
  const next = [...order];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

/** The display_order values that actually change when saving `ids` in this order. */
export function orderChanges(ids: string[], current: Map<string, number>, step = 10): { id: string; order: number }[] {
  return ids
    .map((id, i) => ({ id, order: i * step }))
    .filter((c) => current.has(c.id) && current.get(c.id) !== c.order);
}
