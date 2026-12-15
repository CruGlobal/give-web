// Cru Greatest Needs, found by number since names can change.
export const GREATEST_NEEDS = '0763355';

// A name as it sorts: marks like ® and outer spaces don't count.
function sortKey(name) {
  return (name || '').replace(/\p{S}/gu, '').trim();
}

function sortName(card) {
  return sortKey(card.name);
}

// A to Z for ministry names, ignoring case, accents, outer spaces and marks
// like ®. Shared with the Featured tab's ministry groups (EP-2237).
export function compareNames(a, b) {
  return sortKey(a).localeCompare(sortKey(b), 'en', { sensitivity: 'base' });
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
      rank(a) - rank(b) || (rank(a) === 1 ? compareNames(a.name, b.name) : 0),
  );
}
