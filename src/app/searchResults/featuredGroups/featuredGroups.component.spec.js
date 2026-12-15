import angular from 'angular';
import 'angular-mocks';

import module from './featuredGroups.component';
import {
  OUT,
  card,
  codeOf,
  expectGroups,
  groupHeadings,
  prodCards,
  PROD_BY_DATE,
  PROD_BY_MINISTRY,
} from './featuredGroups.fixture';

// EP-2237 Part 1, Group A of the frozen test list. Cases are numbered as in
// the list. A3 (time zones) runs in featuredGroups.westOfUtc.spec.js; the zone
// for every run is set in jest.config.js.

const all = (root, selector) => Array.from(root.querySelectorAll(selector));
const headingTexts = (root) =>
  groupHeadings(root).map((h) => h.textContent.replace(/\s+/g, ' ').trim());

// A full Card shaped like a production hit (A14).
const fullCard = (
  name,
  designationNumber,
  campaignPage,
  startDate,
  startMonth,
  ministry,
  orgId,
) => ({
  key: `${designationNumber}|${campaignPage}`,
  facet: 'featured',
  name,
  designationNumber,
  campaignPage,
  replacementDesignationNumber: null,
  path: `https://give.cru.org/${campaignPage}`,
  type: 'Campaign',
  orgId,
  ministry,
  startDate,
  startMonth,
  hasCoverPhoto: null,
  summary: null,
  photo: null,
});

describe('featuredGroups', () => {
  let $compile, $rootScope, scope, element;

  beforeEach(angular.mock.module(module.name));

  beforeEach(inject((_$compile_, _$rootScope_) => {
    $compile = _$compile_;
    $rootScope = _$rootScope_;
  }));

  // groupBy is 'date' or 'ministry'.
  const render = (cards, groupBy) => {
    scope = $rootScope.$new();
    scope.cards = cards;
    scope.groupBy = groupBy;
    element = $compile(
      '<featured-groups cards="cards" group-by="groupBy"></featured-groups>',
    )(scope);
    scope.$digest();
    return element[0];
  };
  const regroup = (groupBy) => {
    scope.groupBy = groupBy;
    scope.$digest();
  };

  it('A1: by date makes one group per month, newest first, with the month name only', () => {
    const root = render(
      [
        card('Spring Drive', '1000004', '2026-03-15', '2026-03-01', 'Unto®'),
        card(
          'Winter Appeal',
          '1000001',
          '2026-12-08',
          '2026-12-01',
          'Campus Ministry',
        ),
        card('Fall Push', '1000003', '2026-10-02', '2026-10-01', 'FamilyLife'),
        card('Year End', '1000002', '2026-12-01', '2026-12-01', 'FamilyLife'),
      ],
      'date',
    );

    expectGroups(root, [
      ['December', ['Winter Appeal', 'Year End']],
      ['October', ['Fall Push']],
      ['March', ['Spring Drive']],
    ]);
    headingTexts(root).forEach((text) => expect(text).not.toContain('2026'));
    expect(headingTexts(root)).not.toContain('Other');
  });

  it('A2: by date names every month right', () => {
    const months = [
      '07',
      '01',
      '12',
      '03',
      '10',
      '05',
      '08',
      '02',
      '11',
      '04',
      '09',
      '06',
    ];
    const root = render(
      months.map((mm) =>
        card(
          `Month ${mm}`,
          `61000${mm}`,
          `2026-${mm}-15`,
          `2026-${mm}-01`,
          'Campus Ministry',
        ),
      ),
      'date',
    );

    expectGroups(root, [
      ['December', ['Month 12']],
      ['November', ['Month 11']],
      ['October', ['Month 10']],
      ['September', ['Month 09']],
      ['August', ['Month 08']],
      ['July', ['Month 07']],
      ['June', ['Month 06']],
      ['May', ['Month 05']],
      ['April', ['Month 04']],
      ['March', ['Month 03']],
      ['February', ['Month 02']],
      ['January', ['Month 01']],
    ]);
  });

  it('A4: by date puts the newest startDate first in a month and keeps search order on the same date', () => {
    const lift = (name, number, startDate) =>
      card(name, number, startDate, '2026-09-01', 'Campus Ministry');
    const root = render(
      [
        lift('Mid Lift', '2000005', '2026-09-10'),
        lift('Omega Lift', '2000006', '2026-09-01'),
        lift('Alpha Lift', '2000002', '2026-09-30'),
        lift('Zeta Lift', '2000009', '2026-09-10'),
        lift('Beta Lift', '2000001', '2026-09-01'),
        lift('Kappa Lift', '2000003', '2026-09-10'),
        lift('Rho Lift', '2000004', '2026-09-01'),
      ],
      'date',
    );

    expectGroups(root, [
      [
        'September',
        [
          'Alpha Lift',
          'Mid Lift',
          'Zeta Lift',
          'Kappa Lift',
          'Omega Lift',
          'Beta Lift',
          'Rho Lift',
        ],
      ],
    ]);
  });

  it('A5: by date puts cards with no startMonth in a last group headed "Other"', () => {
    const root = render(
      [
        card('No Date One', '8000005', null, null, 'Unto®'),
        card('Dated Nov', '8000002', '2026-11-03', '2026-11-01', 'Unto®'),
        card('No Date Two', '8000001', null, null, null),
        card(
          'Dated Jan',
          '8000004',
          '2026-01-20',
          '2026-01-01',
          'Campus Ministry',
        ),
        card('No Date Three', '8000003', OUT, OUT, 'Unto®'),
      ],
      'date',
    );

    expectGroups(root, [
      ['November', ['Dated Nov']],
      ['January', ['Dated Jan']],
      ['Other', ['No Date One', 'No Date Two', 'No Date Three']],
    ]);
  });

  it('A6: by date shows only "Other" when no card has a date', () => {
    const root = render(
      [
        card('Undated Zed', '8100002', null, null, 'Unto®'),
        card('Undated Amy', '8100001', null, null, null),
      ],
      'date',
    );

    expectGroups(root, [['Other', ['Undated Zed', 'Undated Amy']]]);
  });

  it('A7: by date keeps the same month in two years as two groups, newest first', () => {
    const campus = (name, number, startDate, startMonth) =>
      card(name, number, startDate, startMonth, 'Campus Ministry');
    const root = render(
      [
        campus('June Old', '9000001', '2026-06-12', '2026-06-01'),
        campus('June New', '9000002', '2027-06-03', '2027-06-01'),
        campus('Dec Mid', '9000003', '2026-12-05', '2026-12-01'),
        campus('June Old Two', '9000004', '2026-06-20', '2026-06-01'),
        campus('Jan Next', '9000005', '2027-01-10', '2027-01-01'),
      ],
      'date',
    );

    expectGroups(root, [
      ['June', ['June New']],
      ['January', ['Jan Next']],
      ['December', ['Dec Mid']],
      ['June', ['June Old Two', 'June Old']],
    ]);
  });

  it('A8: by ministry makes one group per ministry, A to Z, with "Other" last', () => {
    const root = render(
      [
        card('Card Unto', '1100001', '2026-08-01', '2026-08-01', 'Unto®'),
        card(
          'Card Campus',
          '1100002',
          '2026-07-01',
          '2026-07-01',
          'Campus Ministry',
        ),
        card('Card None', '1100003', '2026-12-01', '2026-12-01', null),
        card(
          'Card Women',
          '1100004',
          '2026-05-01',
          '2026-05-01',
          "Women's Ministry",
        ),
        card(
          'Card Athletes',
          '1100005',
          '2026-06-01',
          '2026-06-01',
          'Athletes In Action',
        ),
        card(
          'Card Campus Two',
          '1100006',
          '2026-09-01',
          '2026-09-01',
          'Campus Ministry',
        ),
        card(
          'Card Family',
          '1100007',
          '2026-04-01',
          '2026-04-01',
          'FamilyLife',
        ),
        card('Card Missing', '1100008', '2026-03-01', '2026-03-01', OUT),
      ],
      'ministry',
    );

    expectGroups(root, [
      ['Athletes In Action', ['Card Athletes']],
      ['Campus Ministry', ['Card Campus Two', 'Card Campus']],
      ['FamilyLife', ['Card Family']],
      ['Unto®', ['Card Unto']],
      ["Women's Ministry", ['Card Women']],
      ['Other', ['Card None', 'Card Missing']],
    ]);
  });

  it('A9: by ministry ignores upper and lower case', () => {
    const oct = (name, number, ministry) =>
      card(name, number, '2026-10-01', '2026-10-01', ministry);
    const root = render(
      [
        oct('Card ISP', '1200001', 'ISP'),
        oct('Card High', '1200002', 'High School'),
        oct('Card Inner', '1200003', 'Inner City'),
        oct('Card Bible', '1200004', 'her.BIBLE'),
      ],
      'ministry',
    );

    expectGroups(root, [
      ['her.BIBLE', ['Card Bible']],
      ['High School', ['Card High']],
      ['Inner City', ['Card Inner']],
      ['ISP', ['Card ISP']],
    ]);
  });

  it('A10: by ministry ignores outer spaces and ®', () => {
    const oct = (name, number, ministry) =>
      card(name, number, '2026-10-01', '2026-10-01', ministry);
    const root = render(
      [
        oct('Card Untold', '1300001', 'Untold'),
        oct('Card Unto', '1300002', 'Unto®'),
        oct('Card Sight', '1300003', ' Sightline'),
        oct('Card Life Line', '1300004', 'Life®Line'),
        oct('Card Lifeboat', '1300005', 'Lifeboat'),
        oct('Card Athletes', '1300006', 'Athletes In Action '),
        oct('Card Campus', '1300007', 'Campus Ministry'),
      ],
      'ministry',
    );

    expectGroups(root, [
      ['Athletes In Action', ['Card Athletes']],
      ['Campus Ministry', ['Card Campus']],
      ['Lifeboat', ['Card Lifeboat']],
      ['Life®Line', ['Card Life Line']],
      ['Sightline', ['Card Sight']],
      ['Unto®', ['Card Unto']],
      ['Untold', ['Card Untold']],
    ]);
  });

  it('A11: by ministry puts the newest date first, then cards with no date, and keeps search order on ties', () => {
    const root = render(
      [
        card('Quiet Start', '3000004', null, null, 'Unto®'),
        card('Reveal Hope', '3000005', '2026-08-17', '2026-08-01', 'Unto®'),
        card('Zed Tie', '3000009', '2026-10-12', '2026-10-01', 'Unto®'),
        card('Other Old', '3000010', '2026-11-01', '2026-11-01', null),
        card('Gift Catalog', '3000002', '2026-12-08', '2026-12-01', 'Unto®'),
        card('Bare Card', '3000003', null, null, 'Unto®'),
        card('Other None', '3000011', null, null, null),
        card('Ace Tie', '3000001', '2026-10-12', '2026-10-01', 'Unto®'),
        card('Kind Gift', '3000006', OUT, OUT, 'Unto®'),
        card('Mid Tie', '3000007', '2026-10-12', '2026-10-01', 'Unto®'),
        card('Other New', '3000012', '2026-12-01', '2026-12-01', null),
      ],
      'ministry',
    );

    expectGroups(root, [
      [
        'Unto®',
        [
          'Gift Catalog',
          'Zed Tie',
          'Ace Tie',
          'Mid Tie',
          'Reveal Hope',
          'Quiet Start',
          'Bare Card',
          'Kind Gift',
        ],
      ],
      ['Other', ['Other New', 'Other Old', 'Other None']],
    ]);
  });

  it('A12: by ministry shows only "Other" when no card has a ministry', () => {
    const root = render(
      [
        card('Lone A', '1400002', '2026-05-01', '2026-05-01', null),
        card('Lone B', '1400001', '2026-07-01', '2026-07-01', OUT),
      ],
      'ministry',
    );

    expectGroups(root, [['Other', ['Lone B', 'Lone A']]]);
  });

  it.each([
    ['date', 'September'],
    ['ministry', 'U.S. Ministries'],
  ])(
    'A13: by %s does not break same-date ties by name or number',
    (groupBy, heading) => {
      const seeker = (name, number) =>
        card(name, number, '2026-09-10', '2026-09-01', 'U.S. Ministries');
      const root = render(
        [
          seeker('Seeker Bravo', '2856116'),
          seeker('Seeker Alpha', '2856119'),
          seeker('Seeker Delta', '2856114'),
          seeker('Seeker Charlie', '2856117'),
        ],
        groupBy,
      );

      expectGroups(root, [
        [
          heading,
          ['Seeker Bravo', 'Seeker Alpha', 'Seeker Delta', 'Seeker Charlie'],
        ],
      ]);
    },
  );

  it('A14: shows every card exactly once and leaves the card objects unchanged', () => {
    const cards = [
      fullCard(
        'UNTO: MATCHING GIFT to Bring Help and Hope',
        '0901952',
        '202612-helpandhope',
        '2026-12-03',
        '2026-12-01',
        'Unto®',
        '1-TH-9',
      ),
      fullCard(
        'Be a Lifeline to Closed-Nation Seekers!',
        '2856114',
        '202608-lifeline2',
        '2026-09-10',
        '2026-09-01',
        'U.S. Ministries',
        '1-103-1',
      ),
      fullCard(
        'Be a Lifeline to Closed-Nation Seekers!',
        '2856114',
        '202608-lifeline1',
        '2026-09-10',
        '2026-09-01',
        'U.S. Ministries',
        '1-103-1',
      ),
      fullCard(
        '$550,000 Gospel Expansion Matching Challenge',
        '0785095',
        '202612-gospelexpansion',
        '2026-12-01',
        '2026-12-01',
        null,
        'cru',
      ),
      fullCard(
        'DOUBLE Impact: Deadline 9/30/26',
        '2287428',
        '202609-freshmensept',
        '2026-09-01',
        '2026-09-01',
        'Campus Ministry',
        '1-TH-1',
      ),
      fullCard(
        'Undated Campaign',
        '9990001',
        'undated-test',
        null,
        null,
        'Campus Ministry',
        '1-TH-1',
      ),
      fullCard(
        'Help Send Film Teams',
        '2571179',
        '202608-sendfilm',
        '2026-08-04',
        '2026-08-01',
        'JESUS Film Project',
        '1-TG-6',
      ),
      fullCard(
        'Venezuela Earthquake Relief',
        '1288510',
        '202606-vzrelief',
        '2026-06-27',
        '2026-06-01',
        'Unto®',
        '1-TH-9',
      ),
    ];
    const copies = cards.map((c) => ({ ...c }));
    const order = [...cards];
    const codes = cards.map((c) => c.campaignPage);

    const BY_DATE = [
      ['December', ['202612-helpandhope', '202612-gospelexpansion']],
      [
        'September',
        ['202608-lifeline2', '202608-lifeline1', '202609-freshmensept'],
      ],
      ['August', ['202608-sendfilm']],
      ['June', ['202606-vzrelief']],
      ['Other', ['undated-test']],
    ];
    const BY_MINISTRY = [
      ['Campus Ministry', ['202609-freshmensept', 'undated-test']],
      ['JESUS Film Project', ['202608-sendfilm']],
      ['U.S. Ministries', ['202608-lifeline2', '202608-lifeline1']],
      ['Unto®', ['202612-helpandhope', '202606-vzrelief']],
      ['Other', ['202612-gospelexpansion']],
    ];

    const expectState = (root, expected) => {
      expectGroups(root, expected, codeOf);
      const shown = all(root, 'designation-card');
      expect(shown).toHaveLength(8);
      expect(shown.map(codeOf).sort()).toEqual([...codes].sort());
      // Each card component holds one of the given objects, each exactly once.
      const bound = shown.map(
        (el) => angular.element(el).isolateScope().$ctrl.card,
      );
      bound.forEach((c) => expect(cards).toContain(c));
      expect(new Set(bound).size).toEqual(8);
      // Unchanged: no field added (such as $$hashKey), removed or changed.
      cards.forEach((c, i) => expect(c).toEqual(copies[i]));
      expect(cards).toHaveLength(8);
      order.forEach((c, i) => expect(cards[i]).toBe(c));
    };

    const root = render(cards, 'date');
    expectState(root, BY_DATE);

    regroup('ministry');
    expectState(root, BY_MINISTRY);

    regroup('date');
    expectState(root, BY_DATE);
  });

  it('A15: makes no groups for an empty list', () => {
    const root = render([], 'date');

    expect(groupHeadings(root)).toEqual([]);
    expect(all(root, 'designation-grid')).toHaveLength(0);
    expect(root.textContent).not.toContain('Other');
  });

  describe('A16: the production list of 34 live campaigns', () => {
    it('groups by date', () => {
      const root = render(prodCards(), 'date');

      expectGroups(root, PROD_BY_DATE, codeOf);
      expect(
        PROD_BY_DATE.map(([heading, codes]) => [heading, codes.length]),
      ).toEqual([
        ['December', 3],
        ['November', 2],
        ['October', 4],
        ['September', 9],
        ['August', 7],
        ['July', 5],
        ['June', 4],
      ]);
      expect(all(root, 'designation-card')).toHaveLength(34);
    });

    it('groups by ministry', () => {
      const root = render(prodCards(), 'ministry');

      expectGroups(root, PROD_BY_MINISTRY, codeOf);
      expect(
        PROD_BY_MINISTRY.map(([heading, codes]) => [heading, codes.length]),
      ).toEqual([
        ['Campus Ministry', 5],
        ['Cru Inner City', 1],
        ['JESUS Film Project', 5],
        ['U.S. Ministries', 6],
        ['Unto®', 15],
        ['Other', 2],
      ]);
      expect(all(root, 'designation-card')).toHaveLength(34);
    });
  });
});
