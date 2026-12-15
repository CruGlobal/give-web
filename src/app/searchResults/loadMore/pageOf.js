// One batch of a list that comes in one piece, in the shape <load-more>'s
// load-page returns (contracts.md section 4). `cursor` is null for the first
// batch, then the `next` of the batch before: the index of the next card.
export function pageOf(list, cursor, size) {
  const all = list || [];
  const start = cursor || 0;
  const end = start + size;
  return {
    hits: all.slice(start, end),
    found: all.length,
    next: end < all.length ? end : null,
  };
}
