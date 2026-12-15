import { pageOf } from './pageOf';

// A list of cards 1..count. Plain numbers are enough: pageOf only slices.
const list = (count) => Array.from({ length: count }, (_, i) => i + 1);

// Follows `next` from the first batch the way <load-more> does, and returns
// each batch's hits.
const walk = (all, size) => {
  const batches = [];
  let cursor = null;
  do {
    const page = pageOf(all, cursor, size);
    batches.push(page.hits);
    cursor = page.next;
  } while (cursor !== null && batches.length < 100);
  return batches;
};

describe('pageOf', () => {
  it('gives the first batch when cursor is null', () => {
    expect(pageOf(list(7), null, 3)).toEqual({
      hits: [1, 2, 3],
      found: 7,
      next: 3,
    });
  });

  it('treats cursor 0 the same as null', () => {
    expect(pageOf(list(7), 0, 3)).toEqual(pageOf(list(7), null, 3));
  });

  it('gives a middle batch starting at the cursor, with next as the index of the card after it', () => {
    expect(pageOf(list(7), 3, 3)).toEqual({
      hits: [4, 5, 6],
      found: 7,
      next: 6,
    });
  });

  it('gives the last, short batch with next null', () => {
    expect(pageOf(list(7), 6, 3)).toEqual({
      hits: [7],
      found: 7,
      next: null,
    });
  });

  it('ends on the last full batch, with next null, when the list is an exact number of batches', () => {
    expect(pageOf(list(6), 3, 3)).toEqual({
      hits: [4, 5, 6],
      found: 6,
      next: null,
    });
  });

  it.each([
    ['a short last batch', 7, [[1, 2, 3], [4, 5, 6], [7]]],
    [
      'an exact number of batches',
      6,
      [
        [1, 2, 3],
        [4, 5, 6],
      ],
    ],
    ['one batch that fits', 3, [[1, 2, 3]]],
  ])(
    'hands out every card once, and never an empty extra batch, for %s',
    (_, count, batches) => {
      expect(walk(list(count), 3)).toEqual(batches);
    },
  );

  it.each([
    ['an empty list', []],
    ['a null list', null],
    ['an undefined list', undefined],
  ])('gives no hits, found 0 and next null for %s', (_, all) => {
    expect(pageOf(all, null, 48)).toEqual({ hits: [], found: 0, next: null });
  });
});
