/**
 * The item at an index, typed as possibly missing. Plain `arr[i]` is typed as always present, so
 * TypeScript can't see an out-of-range index; Array.prototype.at() is honest but counts negative
 * indexes from the end, which a computed index should not do.
 */
export function itemAt<T>(items: readonly T[], index: number): T | undefined {
  return items[index];
}
