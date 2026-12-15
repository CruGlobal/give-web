// Cru Greatest Needs, found by number since names can change.
export const GREATEST_NEEDS = '0763355';

// The name as it sorts: marks like ® and outer spaces don't count.
function sortName(card) {
  return (card.name || '').replace(/\p{S}/gu, '').trim();
}

// 0 sorts first, 2 last.
function rank(card) {
  if (card.designationNumber === GREATEST_NEEDS) {
    return 0;
  }
  return sortName(card) ? 1 : 2;
}

// The Ministries tab's order (EP-2236): Cru Greatest Needs first, then A to
// Z, ignoring case and accents, then any with no name. Ties keep the AEM
// list's order. Returns a new array of the same card objects.
export function ministryOrder(cards) {
  return [...(cards || [])].sort(
    (a, b) =>
      rank(a) - rank(b) ||
      (rank(a) === 1
        ? sortName(a).localeCompare(sortName(b), 'en', {
            sensitivity: 'base',
          })
        : 0),
  );
}
