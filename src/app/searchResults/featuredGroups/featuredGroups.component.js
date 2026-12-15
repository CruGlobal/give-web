import angular from 'angular';
import moment from 'moment';

import designationGrid from '../designationGrid/designationGrid.component';
import { compareNames } from '../ministryOrder/ministryOrder';

import template from './featuredGroups.tpl.html';

const componentName = 'featuredGroups';
const OTHER = 'other';

// Newest start date first, cards with no date last. Array sort is stable, so
// ties keep the search's order.
function newestFirst(a, b) {
  if (a.startDate === b.startDate) {
    return 0;
  }
  if (!a.startDate || !b.startDate) {
    return a.startDate ? -1 : 1;
  }
  return a.startDate < b.startDate ? 1 : -1;
}

// What each grouping groups on, how it labels a group, and the group order.
// "Other" (no value) always goes last.
const GROUPINGS = {
  date: {
    value: (card) => card.startMonth,
    // UTC, so 2026-12-01 reads December everywhere.
    label: (month) => moment.utc(month).format('MMMM'),
    compare: (a, b) => (a < b ? 1 : -1),
  },
  ministry: {
    value: (card) => card.ministry,
    label: (ministry) => ministry,
    compare: compareNames,
  },
};

// The Featured tab's groups (EP-2237): by month, newest first, or by ministry
// A to Z, with "Other" last and the newest campaign first in each group.
// label is null for "Other". The cards are the same objects, each once.
export function featuredGroups(cards, groupBy) {
  const grouping = GROUPINGS[groupBy] || GROUPINGS.date;
  const groups = new Map();
  (cards || []).forEach((card) => {
    const key = grouping.value(card) || OTHER;
    if (!groups.has(key)) {
      groups.set(key, []);
    }
    groups.get(key).push(card);
  });
  return [...groups.keys()]
    .sort((a, b) =>
      a === OTHER || b === OTHER
        ? Number(a === OTHER) - Number(b === OTHER)
        : grouping.compare(a, b),
    )
    .map((key) => ({
      key,
      label: key === OTHER ? null : grouping.label(key),
      cards: groups.get(key).sort(newestFirst),
    }));
}

class FeaturedGroupsController {
  $onChanges() {
    this.groups = featuredGroups(this.cards, this.groupBy);
  }
}

export default angular
  .module(componentName, [designationGrid.name])
  .component(componentName, {
    controller: FeaturedGroupsController,
    templateUrl: template,
    bindings: {
      cards: '<',
      groupBy: '<',
    },
  });
