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

// EP-2237 Part 1, frozen test list A3, for a viewer west of UTC. jest.config.js
// sets the whole test run to US Eastern before any worker starts.

describe('featuredGroups for a viewer west of UTC', () => {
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

  // Fails unless the run is west of UTC (midnight UTC on Dec 1 is still
  // Nov 30 here), so the test can't pass by accident in UTC.
  const expectWestOfUtc = () => {
    const midnightUtc = new Date('2026-12-01T00:00:00Z');
    expect([midnightUtc.getMonth(), midnightUtc.getDate()]).toEqual([10, 30]);
  };

  it('A3: shows the month a startMonth names, whatever the time zone', () => {
    expectWestOfUtc();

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
    expectWestOfUtc();

    const root = render(prodCards(), 'date');

    expectGroups(root, PROD_BY_DATE, codeOf);
  });
});
