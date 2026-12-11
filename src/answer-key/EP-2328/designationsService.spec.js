// Answer-key tests for EP-2328 (T11, search service updates).
// Written from docs/superpowers/specs/2026-12-11-EP-2328-search-service-design.md
// before any app code. Each test names the acceptance criterion it proves.
// AC21 (ministry names) is in ministries.spec.js. AC22 to AC25 (callers) are
// in callers.spec.js.
//
// These tests drive designationsService and look only at the HTTP requests it
// makes and what its Observable emits.
import angular from 'angular';
import 'angular-mocks';

import module from 'common/services/api/designations.service';

const API = 'https://give-stage2.cru.org';
const SITE = 'https://give.cru.org';
const LIST_HOST = 'give-stage-cloud.cru.org';
const PAGE_PATH = '/content/give/us/en/search-results';
const LIST_FILE = '/jcr:content/content-parsys/designation_search_r.json';

// Every field of the Card in contracts section 2.
const CARD_FIELDS = [
  'key',
  'facet',
  'name',
  'designationNumber',
  'campaignPage',
  'replacementDesignationNumber',
  'path',
  'type',
  'orgId',
  'ministry',
  'startDate',
  'startMonth',
  'hasCoverPhoto',
  'summary',
  'photo',
];

const baseUrl = (url) => url.split('?')[0];
const isSearchUrl = (url) => baseUrl(url) === `${API}/search`;
const isRandomUrl = (url) => baseUrl(url) === `${API}/search/random`;
const isListUrl = (url) => baseUrl(url).endsWith(LIST_FILE);

// The query string as a plain object, whatever order $http wrote it in.
const paramsOf = (url) =>
  Object.fromEntries(new URLSearchParams(url.split('?')[1] || ''));

// Drops undefined values, so a field set to undefined is really missing.
const clean = (obj) =>
  Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined));

// Page addresses as AEM builds them: the first five digits become folders.
const folders = (number) => number.slice(0, 5).split('').join('/');
const designationUrl = (number) =>
  `${SITE}/content/give/us/en/designations/${folders(number)}/${number}.html`;
const campaignUrl = (number, campaign) =>
  `${SITE}/content/give/us/en/campaigns/${folders(number)}/${number}/${campaign}.html`;

// A different designation number for each hit in a batch, so no two hits in
// one answer share a key.
const numberFor = (i) => String(559800 + i).padStart(7, '0');

// The hit builders take overrides. A designation_number override also moves
// the hit's id and path to that number's page.
const personHit = (overrides = {}) => {
  const number = overrides.designation_number || '0559826';
  return clean({
    id: designationUrl(number),
    facet: 'person',
    designation_type: 'Staff',
    secure: '0',
    designation_number: number,
    description: 'John and Jane Doe',
    replacement_designation: '0559827',
    path: designationUrl(number),
    organization_id: '1-TG-6',
    customized: '1',
    title: 'John and Jane Doe',
    has_cover_photo: '1',
    ...overrides,
  });
};

const ministryHit = (overrides = {}) => {
  const number = overrides.designation_number || '0763355';
  return clean({
    id: designationUrl(number),
    facet: 'ministry',
    designation_type: 'Ministry',
    secure: '0',
    designation_number: number,
    path: designationUrl(number),
    organization_id: '1-TF-1',
    title: 'Cru Greatest Needs',
    ...overrides,
  });
};

// campaign null gives a featured hit on the designation's own page.
const featuredHit = (overrides = {}, campaign = 'xmas2026') => {
  const number = overrides.designation_number || '2843442';
  const url = campaign ? campaignUrl(number, campaign) : designationUrl(number);
  return clean({
    id: url,
    facet: 'featured',
    designation_type: 'Ministry',
    secure: '0',
    designation_number: number,
    default_campaign: '867EM1',
    path: url,
    start_date: '2026-11-03',
    title: 'Christmas Offering',
    ...overrides,
  });
};

const PERSON_CARD = {
  key: '0559826',
  facet: 'person',
  name: 'John and Jane Doe',
  designationNumber: '0559826',
  campaignPage: null,
  replacementDesignationNumber: '0559827',
  path: `${SITE}/content/give/us/en/designations/0/5/5/9/8/0559826.html`,
  type: 'Staff',
  orgId: '1-TG-6',
  ministry: 'JESUS Film Project',
  startDate: null,
  startMonth: null,
  hasCoverPhoto: true,
  summary: null,
  photo: null,
};

const MINISTRY_CARD = {
  key: '0763355',
  facet: 'ministry',
  name: 'Cru Greatest Needs',
  designationNumber: '0763355',
  campaignPage: null,
  replacementDesignationNumber: null,
  path: `${SITE}/content/give/us/en/designations/0/7/6/3/3/0763355.html`,
  type: 'Ministry',
  orgId: '1-TF-1',
  ministry: 'Cru',
  startDate: null,
  startMonth: null,
  hasCoverPhoto: null,
  summary: null,
  photo: null,
};

const FEATURED_CARD = {
  key: '2843442|xmas2026',
  facet: 'featured',
  name: 'Christmas Offering',
  designationNumber: '2843442',
  campaignPage: 'xmas2026',
  replacementDesignationNumber: null,
  path: `${SITE}/content/give/us/en/campaigns/2/8/4/3/4/2843442/xmas2026.html`,
  type: 'Ministry',
  orgId: 'cru',
  ministry: null,
  startDate: '2026-11-03',
  startMonth: '2026-11-01',
  hasCoverPhoto: null,
  summary: null,
  photo: null,
};

// Items in the page's AEM ministries list. AEM stores each one as a JSON string.
const GREATEST_NEEDS_ITEM = {
  name: 'Greatest Needs (list name)',
  designationNumber: '0763355',
  path: '/greatest-needs',
  summary: 'Where the need is greatest',
  photo: '/content/dam/give/greatest-needs.jpg',
};
const AIA_ITEM = {
  name: 'Athletes In Action',
  designationNumber: '0123459',
  path: '/aia',
};
// Matches no hit. Listed first so a join by position, not number, goes wrong.
const DECOY_ITEM = {
  name: 'Decoy Ministry',
  designationNumber: '0123460',
  path: '/decoy',
  summary: 'Decoy summary',
  photo: '/content/dam/give/decoy.jpg',
};

const searchAnswer = (hits, found = hits.length, start = 0) => ({
  start,
  found,
  hits,
});
const listAnswer = (items) => ({
  ministries: items.map((item) => JSON.stringify(item)),
});

describe('EP-2328 answer key: designationsService', () => {
  let designationsService, $httpBackend;
  let requests, routes;

  beforeEach(angular.mock.module(module.name));

  beforeEach(inject((_designationsService_, _$httpBackend_, $location) => {
    designationsService = _designationsService_;
    $httpBackend = _$httpBackend_;

    // ministriesList builds its address from the current page.
    jest.spyOn($location, 'protocol').mockReturnValue('https');
    jest.spyOn($location, 'host').mockReturnValue(LIST_HOST);

    // One route table per test. Every GET is recorded, then answered from it.
    requests = [];
    routes = {
      search: [200, searchAnswer([])],
      random: [200, { seed: '83920174', found: 0, next: null, hits: [] }],
      list: [200, listAnswer([])],
    };
    $httpBackend
      .whenGET(() => true)
      .respond((method, url) => {
        requests.push(url);
        if (isRandomUrl(url)) return routes.random;
        if (isSearchUrl(url)) return routes.search;
        if (isListUrl(url)) return routes.list;
        return [404, 'Unexpected request in answer key'];
      });
  }));

  afterEach(() => {
    $httpBackend.verifyNoOutstandingRequest();
  });

  const searchRequests = () => requests.filter(isSearchUrl);
  const randomRequests = () => requests.filter(isRandomUrl);
  const listRequests = () => requests.filter(isListUrl);

  // Answers every waiting request, including ones made after an earlier
  // answer arrives (the ministries list is read after the search answer).
  const flushAll = () => {
    for (let i = 0; i < 5; i += 1) {
      try {
        $httpBackend.flush();
      } catch (e) {
        if (/No pending request to flush/.test(e.message)) return;
        throw e;
      }
    }
  };

  const watch = (observable) => {
    const seen = { values: [], error: undefined, completed: false };
    observable.subscribe(
      (value) => seen.values.push(value),
      (error) => {
        seen.error = error || new Error('errored with no value');
      },
      () => {
        seen.completed = true;
      },
    );
    return seen;
  };

  const search = (params) => {
    const seen = watch(designationsService.productSearch(params));
    flushAll();
    return seen;
  };

  const random = (...args) => {
    // Fails with a clear message while the method does not exist yet.
    expect(typeof designationsService.randomMissionaries).toEqual('function');
    const seen = watch(designationsService.randomMissionaries(...args));
    flushAll();
    return seen;
  };

  const list = (pagePath) => {
    const seen = watch(designationsService.ministriesList(pagePath));
    flushAll();
    return seen;
  };

  // The one value the Observable emitted, with no error.
  const onlyValue = (seen) => {
    expect(seen.error).toBeUndefined();
    expect(seen.values).toHaveLength(1);
    return seen.values[0];
  };

  // The Card list of a { hits, ... } answer.
  const cardsOf = (answer) => {
    expect(answer).toEqual(
      expect.objectContaining({ hits: expect.any(Array) }),
    );
    return answer.hits;
  };

  const searchCards = (hits, params = { keyword: 'x' }) => {
    routes.search = [200, searchAnswer(hits)];
    return cardsOf(onlyValue(search(params)));
  };

  describe('productSearch request', () => {
    it('AC1: productSearch({ keyword: "smith" }) asks /search with keyword=smith, start=0, size=24', () => {
      search({ keyword: 'smith' });

      expect(searchRequests()).toHaveLength(1);
      expect(paramsOf(searchRequests()[0])).toEqual({
        keyword: 'smith',
        start: '0',
        size: '24',
      });
    });

    it('AC2: productSearch passes through a given start and size', () => {
      search({ keyword: 'smith', start: 48, size: 12 });

      expect(paramsOf(searchRequests()[0])).toEqual({
        keyword: 'smith',
        start: '48',
        size: '12',
      });
    });

    it('AC2: a given start alone keeps the default size, and a given size alone starts at 0', () => {
      search({ keyword: 'smith', start: 24 });
      search({ keyword: 'smith', size: 100 });

      expect(searchRequests().map(paramsOf)).toEqual([
        { keyword: 'smith', start: '24', size: '24' },
        { keyword: 'smith', start: '0', size: '100' },
      ]);
    });

    it('AC3: start 9990 with size 24 asks for size=10, so it never passes 10,000', () => {
      search({ keyword: 'smith', start: 9990, size: 24 });
      search({ keyword: 'smith', start: 9995 });

      expect(searchRequests().map(paramsOf)).toEqual([
        { keyword: 'smith', start: '9990', size: '10' },
        { keyword: 'smith', start: '9995', size: '5' },
      ]);
    });

    it('AC3: a batch that ends exactly at 10,000 keeps its size', () => {
      search({ keyword: 'smith', start: 9976, size: 24 });

      expect(paramsOf(searchRequests()[0])).toEqual({
        keyword: 'smith',
        start: '9976',
        size: '24',
      });
    });

    it.each([undefined, 'ministries', 'featured'])(
      'AC4: drops first_name and last_name when type is %p',
      (type) => {
        search({
          keyword: 'smith',
          type,
          first_name: 'John',
          last_name: 'Doe',
        });

        const sent = paramsOf(searchRequests()[0]);
        expect(sent).not.toHaveProperty('first_name');
        expect(sent).not.toHaveProperty('last_name');
      },
    );

    it("AC4: keeps first_name and last_name when type is 'people'", () => {
      search({ type: 'people', first_name: 'John', last_name: 'Doe' });

      expect(paramsOf(searchRequests()[0])).toEqual(
        expect.objectContaining({
          type: 'people',
          first_name: 'John',
          last_name: 'Doe',
        }),
      );
    });

    it.each([undefined, 'people', 'ministries', 'featured'])(
      'AC4: never sends pagePath to the gateway (type %p)',
      (type) => {
        search({ keyword: 'smith', type, pagePath: PAGE_PATH });

        expect(searchRequests()).toHaveLength(1);
        expect(paramsOf(searchRequests()[0])).not.toHaveProperty('pagePath');
        expect(searchRequests()[0]).not.toContain('search-results');
      },
    );

    it("AC4: leaves the caller's params object as it was, so later batches keep pagePath", () => {
      const params = {
        keyword: 'smith',
        type: 'ministries',
        first_name: 'John',
        last_name: 'Doe',
        start: 24,
        pagePath: PAGE_PATH,
      };
      const before = { ...params };

      search(params);

      expect(params).toEqual(before);
    });

    it('Item 1 (kept from today): productSearch still uses the $http cache', () => {
      search({ keyword: 'smith' });
      search({ keyword: 'smith' });

      expect(searchRequests()).toHaveLength(1);
    });
  });

  describe('productSearch answer', () => {
    it('AC5: resolves to { hits, found, start, next } with found from the answer', () => {
      routes.search = [200, searchAnswer([personHit()], 1032, 0)];

      const answer = onlyValue(search({ keyword: 'smith' }));

      expect(answer).toEqual({
        hits: [expect.any(Object)],
        found: 1032,
        start: 0,
        next: 24,
      });
    });

    it('AC5: start is the start that was asked for', () => {
      routes.search = [200, { found: 1032, hits: [personHit()] }];

      const answer = onlyValue(search({ keyword: 'smith', start: 48 }));

      expect(answer).toEqual({
        hits: [expect.any(Object)],
        found: 1032,
        start: 48,
        next: 72,
      });
    });

    it.each([
      { found: 1032, start: 0, size: 24, next: 24 },
      { found: 1032, start: 1000, size: 24, next: 1024 },
      { found: 49, start: 24, size: 24, next: 48 },
      { found: 40, start: 24, size: 24, next: null },
      { found: 48, start: 24, size: 24, next: null },
      { found: 30, start: 0, size: 100, next: null },
      { found: 0, start: 0, size: 24, next: null },
      { found: 20000, start: 9952, size: 24, next: 9976 },
      { found: 20000, start: 9976, size: 24, next: null },
      { found: 20000, start: 9990, size: 24, next: null },
    ])(
      'AC6: found $found, start $start, size $size gives next $next',
      ({ found, start, size, next }) => {
        routes.search = [200, searchAnswer([], found, start)];

        const answer = onlyValue(search({ keyword: 'smith', start, size }));

        expect(answer).toEqual(expect.objectContaining({ next }));
      },
    );
  });

  describe('Card building for search hits', () => {
    it('AC7: a person hit becomes a full Card', () => {
      expect(searchCards([personHit()])).toEqual([PERSON_CARD]);
    });

    it('AC7: a ministry hit becomes a full Card, with summary and photo null', () => {
      expect(searchCards([ministryHit()])).toEqual([MINISTRY_CARD]);
    });

    it('AC7: a featured campaign hit becomes a full Card', () => {
      expect(searchCards([featuredHit()])).toEqual([FEATURED_CARD]);
    });

    it('AC7: a hit with no fields still has every Card field, set to null (orgId cru)', () => {
      const [card] = searchCards([{}]);

      expect(Object.keys(card)).toEqual(expect.arrayContaining(CARD_FIELDS));
      expect(card).toEqual(
        expect.objectContaining({
          facet: null,
          name: null,
          designationNumber: null,
          replacementDesignationNumber: null,
          path: null,
          type: null,
          orgId: 'cru',
          ministry: null,
          startDate: null,
          startMonth: null,
          hasCoverPhoto: null,
          summary: null,
          photo: null,
        }),
      );
    });

    it('AC7: name is the title, or the description when there is no title', () => {
      const cards = searchCards([
        personHit({
          designation_number: numberFor(1),
          title: 'Title Wins',
          description: 'Not This',
        }),
        personHit({
          designation_number: numberFor(2),
          title: undefined,
          description: 'Description Only',
        }),
      ]);

      expect(cards.map((c) => c.name)).toEqual([
        'Title Wins',
        'Description Only',
      ]);
    });

    it('AC8: key is the designation number, or number|campaignPage for a campaign hit', () => {
      const cards = searchCards([
        personHit(),
        featuredHit(),
        featuredHit({}, 'easter2027'),
        featuredHit({}, null),
      ]);

      expect(cards.map((c) => c.key)).toEqual([
        '0559826',
        '2843442|xmas2026',
        '2843442|easter2027',
        '2843442',
      ]);
      expect(new Set(cards.map((c) => c.key)).size).toEqual(4);
    });

    it('AC9: replacementDesignationNumber comes from replacement_designation', () => {
      const cards = searchCards([
        personHit({
          designation_number: numberFor(1),
          replacement_designation: '0559827',
        }),
        personHit({
          designation_number: numberFor(2),
          replacement_designation: undefined,
        }),
      ]);

      expect(cards.map((c) => c.replacementDesignationNumber)).toEqual([
        '0559827',
        null,
      ]);
    });

    it('AC10: ministry is the display name for a known organization_id, null for unknown or missing', () => {
      const orgIds = ['1-TG-6', '1-TG-7', '1-XX-99', undefined];
      const cards = searchCards(
        orgIds.map((orgId, i) =>
          personHit({
            designation_number: numberFor(i),
            organization_id: orgId,
          }),
        ),
      );

      expect(cards.map((c) => c.ministry)).toEqual([
        'JESUS Film Project',
        'Josh McDowell Ministry',
        null,
        null,
      ]);
      expect(cards.map((c) => c.orgId)).toEqual([
        '1-TG-6',
        '1-TG-7',
        '1-XX-99',
        'cru',
      ]);
    });

    it("AC11: hasCoverPhoto is true for 1 and '1', false for 0 and '0', null when missing or anything else", () => {
      const values = [1, '1', 0, '0', undefined, null, '', 'yes', 2];
      const cards = searchCards(
        values.map((value, i) =>
          personHit({
            designation_number: numberFor(i),
            has_cover_photo: value,
          }),
        ),
      );

      expect(cards.map((c) => c.hasCoverPhoto)).toEqual([
        true,
        true,
        false,
        false,
        null,
        null,
        null,
        null,
        null,
      ]);
    });

    it('AC12: startDate is the full date for a featured hit with start_date, null for other hits', () => {
      const cards = searchCards([
        featuredHit({ start_date: '2026-11-03' }),
        featuredHit({ start_date: undefined }, 'easter2027'),
        personHit({ start_date: '2026-11-03' }),
        ministryHit(),
      ]);

      expect(cards.map((c) => c.startDate)).toEqual([
        '2026-11-03',
        null,
        null,
        null,
      ]);
    });
  });

  describe('ministry details on search hits', () => {
    it.each([undefined, 'ministries'])(
      'AC13: with pagePath, a ministry hit gets summary and photo from the list, matched by number (type %p)',
      (type) => {
        routes.search = [
          200,
          searchAnswer([
            personHit(),
            ministryHit(),
            ministryHit({ designation_number: '0999999', title: 'Not Listed' }),
            // Same number as the listed ministry, but not a ministry hit.
            featuredHit({ designation_number: '0763355' }),
          ]),
        ];
        routes.list = [
          200,
          listAnswer([DECOY_ITEM, AIA_ITEM, GREATEST_NEEDS_ITEM]),
        ];

        const cards = cardsOf(
          onlyValue(search({ keyword: 'cru', type, pagePath: PAGE_PATH })),
        );

        expect(listRequests()).toHaveLength(1);
        expect(listRequests()[0]).toContain(PAGE_PATH + LIST_FILE);
        expect(cards[0]).toEqual(PERSON_CARD);
        expect(cards[1]).toEqual({
          ...MINISTRY_CARD,
          summary: 'Where the need is greatest',
          photo: '/content/dam/give/greatest-needs.jpg',
        });
        expect(cards[2]).toEqual(
          expect.objectContaining({
            designationNumber: '0999999',
            summary: null,
            photo: null,
          }),
        );
        expect(cards[3]).toEqual(
          expect.objectContaining({
            facet: 'featured',
            designationNumber: '0763355',
            summary: null,
            photo: null,
          }),
        );
      },
    );

    it('AC13: later batches and an earlier ministriesList call for the same page reuse one list request', () => {
      routes.list = [200, listAnswer([GREATEST_NEEDS_ITEM])];
      routes.search = [200, searchAnswer([ministryHit()], 48, 0)];

      onlyValue(list(PAGE_PATH));
      const first = cardsOf(
        onlyValue(search({ keyword: 'cru', pagePath: PAGE_PATH })),
      );
      routes.search = [200, searchAnswer([ministryHit()], 48, 24)];
      const second = cardsOf(
        onlyValue(search({ keyword: 'cru', start: 24, pagePath: PAGE_PATH })),
      );

      expect(searchRequests()).toHaveLength(2);
      expect(listRequests()).toHaveLength(1);
      [first, second].forEach((cards) =>
        expect(cards[0]).toEqual(
          expect.objectContaining({
            summary: 'Where the need is greatest',
            photo: '/content/dam/give/greatest-needs.jpg',
          }),
        ),
      );
    });

    it('AC14: without pagePath, no ministries list request is made', () => {
      routes.search = [200, searchAnswer([ministryHit()])];
      routes.list = [200, listAnswer([GREATEST_NEEDS_ITEM])];

      const cards = cardsOf(onlyValue(search({ keyword: 'cru' })));

      expect(listRequests()).toHaveLength(0);
      expect(cards).toEqual([MINISTRY_CARD]);
    });

    it.each([
      ['person and featured hits only', [personHit(), featuredHit()]],
      ['no hits', []],
    ])(
      'AC14: with pagePath but %s, no ministries list request is made',
      (_, hits) => {
        routes.search = [200, searchAnswer(hits)];
        routes.list = [200, listAnswer([GREATEST_NEEDS_ITEM])];

        const cards = cardsOf(
          onlyValue(search({ keyword: 'cru', pagePath: PAGE_PATH })),
        );

        expect(listRequests()).toHaveLength(0);
        expect(cards).toHaveLength(hits.length);
      },
    );

    it.each([
      ['a server error', 500, { error: { msg: 'boom', code: 500 } }],
      [
        'an HTML 404',
        404,
        '<!DOCTYPE html><html><body>Not found</body></html>',
      ],
      ['an answer with no ministries key', 200, {}],
    ])(
      'AC15: if the ministries list fails (%s), productSearch still resolves with summary and photo null',
      (_, status, body) => {
        routes.search = [200, searchAnswer([personHit(), ministryHit()], 2)];
        routes.list = [status, body];

        const seen = search({ keyword: 'cru', pagePath: PAGE_PATH });

        expect(listRequests()).toHaveLength(1);
        const answer = onlyValue(seen);
        expect(answer).toEqual({
          hits: [PERSON_CARD, MINISTRY_CARD],
          found: 2,
          start: 0,
          next: null,
        });
      },
    );
  });

  describe('randomMissionaries', () => {
    it('AC16: randomMissionaries() asks /search/random with size=24 and no seed or after', () => {
      random();

      expect(randomRequests()).toHaveLength(1);
      expect(paramsOf(randomRequests()[0])).toEqual({ size: '24' });
      expect(searchRequests()).toHaveLength(0);
    });

    it('AC16: a size alone is sent without seed or after', () => {
      random({ size: 12 });

      expect(paramsOf(randomRequests()[0])).toEqual({ size: '12' });
    });

    it('AC17: sends seed, after and size, and resolves to { hits: Card[], found, seed, next } with seed and next unchanged', () => {
      routes.random = [
        200,
        {
          seed: '00012345',
          found: 4820,
          next: '0a1b2c3d4e5f6789:0559826',
          hits: [personHit()],
        },
      ];

      const answer = onlyValue(
        random({
          seed: '00012345',
          after: '9f2c41e07ab3d518:0123456',
          size: 12,
        }),
      );

      expect(paramsOf(randomRequests()[0])).toEqual({
        seed: '00012345',
        after: '9f2c41e07ab3d518:0123456',
        size: '12',
      });
      expect(answer).toEqual({
        hits: [PERSON_CARD],
        found: 4820,
        seed: '00012345',
        next: '0a1b2c3d4e5f6789:0559826',
      });
    });

    it("AC17: the first call returns the server's seed and next as given", () => {
      routes.random = [
        200,
        {
          seed: '83920174',
          found: 4820,
          next: '9f2c41e07ab3d518:0123456',
          hits: [personHit(), featuredHit()],
        },
      ];

      const answer = onlyValue(random());

      expect(answer).toEqual({
        hits: [PERSON_CARD, FEATURED_CARD],
        found: 4820,
        seed: '83920174',
        next: '9f2c41e07ab3d518:0123456',
      });
    });

    it('AC17: the end of the pool (next null) and an empty pool (found 0) pass through', () => {
      routes.random = [
        200,
        { seed: '83920174', found: 0, next: null, hits: [] },
      ];

      const answer = onlyValue(random({ seed: '83920174' }));

      expect(answer).toEqual({
        hits: [],
        found: 0,
        seed: '83920174',
        next: null,
      });
    });

    it.each([
      [
        'an HTML page with status 200',
        200,
        '<!DOCTYPE html><html><body>Page</body></html>',
      ],
      ['an empty body', 200, ''],
      ['JSON with no hits array', 200, { seed: '1', found: 0, next: null }],
      ['JSON whose hits is not an array', 200, { found: 1, hits: 'nope' }],
      [
        'an HTML 404',
        404,
        '<!DOCTYPE html><html><body>Not found</body></html>',
      ],
      ['a server error', 500, { error: { msg: 'boom', code: 500 } }],
    ])('AC18: errors on %s', (_, status, body) => {
      routes.random = [status, body];

      const seen = random();

      expect(randomRequests()).toHaveLength(1);
      expect(seen.values).toEqual([]);
      expect(seen.error).toBeDefined();
    });

    it('AC19: does not use the $http cache, so two identical calls make two requests', () => {
      routes.random = [
        200,
        { seed: '83920174', found: 1, next: null, hits: [personHit()] },
      ];
      const args = { seed: '83920174', after: '9f2c41e07ab3d518:0123456' };

      onlyValue(random({ ...args }));
      onlyValue(random({ ...args }));

      expect(randomRequests()).toHaveLength(2);
      expect(randomRequests()[0]).toEqual(randomRequests()[1]);
    });
  });

  describe('ministriesList', () => {
    it("AC20: returns Cards in list order with facet 'ministry', summary and photo (null when missing)", () => {
      routes.list = [200, listAnswer([GREATEST_NEEDS_ITEM, AIA_ITEM])];

      const cards = onlyValue(list('page'));

      expect(listRequests()).toEqual([`https://${LIST_HOST}/page${LIST_FILE}`]);
      const empty = {
        campaignPage: null,
        replacementDesignationNumber: null,
        type: null,
        orgId: 'cru',
        ministry: null,
        startDate: null,
        startMonth: null,
        hasCoverPhoto: null,
      };
      expect(cards).toEqual([
        {
          ...empty,
          key: '0763355',
          facet: 'ministry',
          name: 'Greatest Needs (list name)',
          designationNumber: '0763355',
          path: '/greatest-needs',
          summary: 'Where the need is greatest',
          photo: '/content/dam/give/greatest-needs.jpg',
        },
        {
          ...empty,
          key: '0123459',
          facet: 'ministry',
          name: 'Athletes In Action',
          designationNumber: '0123459',
          path: '/aia',
          summary: null,
          photo: null,
        },
      ]);
    });

    it('Item 5: ministriesList is cached, so a second call for the same page makes no new request', () => {
      routes.list = [200, listAnswer([GREATEST_NEEDS_ITEM])];

      const first = list('page');
      const second = list('page');

      expect(listRequests()).toHaveLength(1);
      expect(onlyValue(second)).toEqual(onlyValue(first));
    });
  });
});
