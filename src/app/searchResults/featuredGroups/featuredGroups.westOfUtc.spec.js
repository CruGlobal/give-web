/**
 * @jest-environment <rootDir>/src/app/searchResults/featuredGroups/timeZone.environment.js
 * @time-zone America/Los_Angeles
 */
import angular from 'angular';
import 'angular-mocks';

import module from './featuredGroups.component';
import {
  card,
  codeOf,
  expectGroups,
  prodCards,
  PROD_BY_DATE,
} from './featuredGroups.fixture';

// EP-2237 Part 1, frozen test list A3, for a viewer west of UTC (Los Angeles). The
// zone is set by timeZone.environment.js from the docblock above.

describe('featuredGroups for a viewer west of UTC (Los Angeles)', () => {
  let $compile, $rootScope;

  beforeEach(angular.mock.module(module.name));

  beforeEach(inject((_$compile_, _$rootScope_) => {
    $compile = _$compile_;
    $rootScope = _$rootScope_;
  }));

  const render = (cards, groupBy) => {
    const scope = $rootScope.$new();
    scope.cards = cards;
    scope.groupBy = groupBy;
    const element = $compile(
      '<featured-groups cards="cards" group-by="groupBy"></featured-groups>',
    )(scope);
    scope.$digest();
    return element[0];
  };

  // Fails if the zone was not forced, so the test can't pass by accident in UTC.
  const expectZoneForced = () => {
    expect(new Date('2026-12-01T00:00:00Z').getDate()).toBe(30);
  };

  it('A3: shows the month a startMonth names, whatever the time zone', () => {
    expectZoneForced();

    const root = render(
      [
        card('Dec First', '7000001', '2026-12-01', '2026-12-01', 'Unto®'),
        card('Jan Next Year', '7000002', '2027-01-01', '2027-01-01', 'Unto®'),
        card('June First', '7000003', '2026-06-01', '2026-06-01', 'Unto®'),
        card('Dec Late', '7000004', '2026-12-31', '2026-12-01', 'Unto®'),
      ],
      'date',
    );

    expectGroups(root, [
      ['January', ['Jan Next Year']],
      ['December', ['Dec Late', 'Dec First']],
      ['June', ['June First']],
    ]);
  });

  it('A3 (with A16): groups the production list by date the same way', () => {
    expectZoneForced();

    const root = render(prodCards(), 'date');

    expectGroups(root, PROD_BY_DATE, codeOf);
  });
});
