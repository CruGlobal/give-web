// Answer-key tests for EP-2323 (T19): the search page's loading, error and
// no-results states. Written from the EP-2323 spec before any app code. Each
// test name starts with the acceptance criterion it proves.
//
// The search service is mocked and the real search page is rendered at an
// address, attached to the document so focus works. The tests look at what a
// visitor or a screen reader gets: visible text, headings, buttons and their
// labels, aria-hidden and live regions, the screen-reader-only class
// (`sr-only`), focus, the address, and the requests the page makes. Facts the
// spec fixes and these tests lean on: the search box is #give-search-term,
// real cards are <designation-card> elements, the first-load skeletons are the
// card grid's own placeholders (list items in <designation-grid> with no card,
// hidden from screen readers), and the "search filter" event is
// analyticsFactory.setEvent('search filter').
//
// The look (scope item 8: sizes, colors, fonts, spacing, 320px) can't be
// measured in jsdom. Check it in a real browser.
import angular from 'angular';
import 'angular-mocks';
import { Observable } from 'rxjs/Observable';
import { Subject } from 'rxjs/Subject';
import 'rxjs/add/observable/of';
import 'rxjs/add/observable/throw';

import searchPageModule from 'app/searchResults/searchPage/searchPage.component';

const pad = (n) => String(n).padStart(7, '0');
const person = (n) => ({
  key: pad(n),
  facet: 'person',
  name: `Missionary ${n}`,
  designationNumber: pad(n),
  campaignPage: null,
  replacementDesignationNumber: null,
  path: `/designations/${pad(n)}.html`,
  type: 'Staff',
  orgId: 'cru',
  ministry: 'Campus Ministry',
  startDate: null,
  startMonth: null,
  hasCoverPhoto: true,
  summary: null,
  photo: null,
});
const ministry = (n) => ({
  ...person(n),
  facet: 'ministry',
  name: `Ministry ${String(n).padStart(2, '0')}`,
  type: null,
  ministry: null,
  hasCoverPhoto: null,
});
const people = (from, count) =>
  Array.from({ length: count }, (_, i) => person(from + i));
const MINISTRIES = [ministry(1), ministry(2), ministry(3)];

// What productSearch answers: the hits plus paging info.
const answer = (hits, found = hits.length, next = null) => ({
  hits,
  found,
  start: 0,
  next,
});
const NONE = answer([]);

const norm = (text) => (text || '').replace(/\s+/g, ' ').trim();

// The spec's words (EP-2323, scope items 2, 3 and 5).
const TAB_WORDS = {
  all: {
    label: 'All Giving Opportunities',
    heading: 'All Giving Opportunities',
    none: 'No giving opportunities found',
    tip: 'Check the spelling or try a different name or designation number.',
    browse: 'Browse giving opportunities',
  },
  people: {
    label: 'Missionaries',
    heading: 'Missionaries',
    none: 'No missionaries found',
    tip: 'Check the spelling or try searching by first or last name only.',
    browse: 'Browse missionaries',
  },
  ministries: {
    label: 'Ministries',
    heading: 'Ministries',
    none: 'No ministries found',
    tip: 'Check the spelling or try a shorter ministry name.',
    browse: 'Browse ministries',
  },
  featured: {
    label: 'Featured',
    heading: 'Featured Giving Opportunities',
    none: 'No featured opportunities found',
    tip: 'Check the spelling or try a different search term.',
    browse: 'Browse featured opportunities',
  },
};
// The No results line, with curly quotes and the period inside them.
const noResultsLine = (term, tip) => `No results for “${term}.” ${tip}`;

const LOADING = 'Loading results…';
const ERROR_HEADING = "We couldn't load results";
const ERROR_LINE = 'Please try again.';
const RETRY = 'Retry';
const LOAD_MORE = 'Load more';
const MORE_FAILED = "We couldn't load more results.";
const INTRO = 'Your giving has helped us become the largest mission agency';
const OLD_NONE = 'Your search did not find any results. Please try again.';
const OLD_PHONE_LINE = 'If you are uncertain of the exact spelling';
const OLD_PHONE = '1-888-278-7233';
const OLD_ERROR =
  'An error occurred while processing your search query. Please try again.';
// Any "N result(s)" count.
const COUNT_TEXT = /\d[\d,]*\s*results?\b/;
// Anything a screen reader treats as a live region.
const LIVE =
  '[aria-live]:not([aria-live="off"]), [role="status"], [role="alert"], [role="log"], [role="marquee"], [role="timer"]';

describe('EP-2323 answer key: loading, error and no-results states', () => {
  let $compile, $rootScope, $location, $timeout;
  let designationsService, analytics;
  let root, scope;

  beforeEach(angular.mock.module(searchPageModule.name));

  beforeEach(inject((
    _$compile_,
    _$rootScope_,
    _$location_,
    _$timeout_,
    _designationsService_,
    analyticsFactory,
  ) => {
    $compile = _$compile_;
    $rootScope = _$rootScope_;
    $location = _$location_;
    $timeout = _$timeout_;
    designationsService = _designationsService_;
    analytics = analyticsFactory;

    ['pageLoaded', 'search', 'setEvent', 'productViewDetailsEvent'].forEach(
      (method) =>
        jest.spyOn(analyticsFactory, method).mockImplementation(() => {}),
    );
    jest
      .spyOn(designationsService, 'ministriesList')
      .mockReturnValue(Observable.of(MINISTRIES));
    // A search with a keyword or name finds nothing; a list with no search
    // (Featured) finds three cards.
    jest
      .spyOn(designationsService, 'productSearch')
      .mockImplementation((params) =>
        params.keyword || params.first_name || params.last_name
          ? Observable.of(NONE)
          : Observable.of(answer(people(1, 3))),
      );
  }));

  afterEach(() => {
    if (scope) {
      scope.$destroy();
    }
    if (root && root.parentNode) {
      root.parentNode.removeChild(root);
    }
    root = null;
    scope = null;
  });

  const nextFrame = () =>
    new Promise((resolve) =>
      window.requestAnimationFrame
        ? window.requestAnimationFrame(() => resolve())
        : setTimeout(resolve, 16),
    );

  // Let Angular, short timeouts, promises and one animation frame finish,
  // however the page waits. Timeouts longer than a quarter second are left
  // waiting: the visitor shouldn't wait that long for focus.
  const settle = async () => {
    for (let i = 0; i < 3; i++) {
      $rootScope.$digest();
      try {
        $timeout.flush(250);
      } catch (e) {
        if (!/No deferred tasks/.test(e.message)) {
          throw e;
        }
      }
      await new Promise((resolve) => setTimeout(resolve, 0));
      await nextFrame();
    }
    $rootScope.$digest();
  };

  // Renders the page at the address, attached to the document.
  const render = async (url) => {
    $location.url(url);
    $rootScope.$digest();
    scope = $rootScope.$new();
    const element = $compile('<search-page></search-page>')(scope);
    root = element[0];
    document.body.appendChild(root);
    await settle();
    return root;
  };

  const reply = async (subject, value) => {
    subject.next(value);
    subject.complete();
    await settle();
  };

  const click = async (el) => {
    el.click();
    await settle();
  };

  // Types into the search box without submitting.
  const typeInBox = async (text) => {
    const box = searchBox();
    box.value = text;
    box.dispatchEvent(new Event('input', { bubbles: true }));
    box.dispatchEvent(new Event('change', { bubbles: true }));
    await settle();
  };

  // Types into the search box and presses the Search button.
  const searchFor = async (text) => {
    await typeInBox(text);
    const submit = all('form[role="search"] button[type="submit"]')[0];
    await click(submit);
  };

  const all = (selector, within = root) =>
    Array.from(within.querySelectorAll(selector));
  // The page minus the trust section below the results (EP-2322).
  const outsideTrust = (el) => !el.closest('search-trust');
  const searchBox = () => root.querySelector('#give-search-term');
  const h2s = () => all('h2').filter(outsideTrust);
  const h2Texts = () => h2s().map((h) => norm(h.textContent));
  const h2Named = (text) => h2s().find((h) => norm(h.textContent) === text);
  // The smallest element whose whole text is `text`.
  const elementWithText = (text) =>
    all('*')
      .filter(outsideTrust)
      .find(
        (el) =>
          norm(el.textContent) === text &&
          !Array.from(el.children).some((c) => norm(c.textContent) === text),
      );
  const buttons = () => all('button').filter(outsideTrust);
  const buttonNamed = (label) =>
    buttons().find((b) => norm(b.textContent) === label);
  const buttonsNamed = (label) =>
    buttons().filter((b) => norm(b.textContent) === label);
  const browseButtons = () =>
    buttons().filter((b) => /^browse\b/i.test(norm(b.textContent)));
  // The tab pills: buttons with aria-pressed named for a tab.
  const tabLabels = Object.values(TAB_WORDS).map((t) => t.label);
  const pressedTabs = () =>
    buttons()
      .filter(
        (b) =>
          tabLabels.includes(norm(b.textContent)) &&
          b.hasAttribute('aria-pressed'),
      )
      .filter((b) => b.getAttribute('aria-pressed') === 'true')
      .map((b) => norm(b.textContent));
  const realCards = () => all('designation-card');
  // The grid's placeholder cards: grid items with no real card in them.
  const placeholders = () =>
    all('designation-grid li').filter(
      (li) => !li.querySelector('designation-card'),
    );
  const hiddenFromScreenReaders = (el) =>
    Boolean(el.closest('[aria-hidden="true"]'));
  const inLiveRegion = (el) => Boolean(el.closest(LIVE));
  const politeRegions = () =>
    all('[aria-live="polite"], [role="status"]').filter(outsideTrust);
  const pageText = () => norm(root.textContent);
  const textOutsideTrust = () => {
    const copy = root.cloneNode(true);
    copy.querySelectorAll('search-trust').forEach((n) => n.remove());
    return norm(copy.textContent);
  };
  // Text nodes in the page that hold `text`.
  const textNodesWith = (text) => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const found = [];
    while (walker.nextNode()) {
      if (norm(walker.currentNode.textContent).includes(text)) {
        found.push(walker.currentNode);
      }
    }
    return found;
  };
  // The smallest element holding both `a` and `b`.
  const commonBlock = (a, b) => {
    let block = a;
    while (block && !block.contains(b)) {
      block = block.parentElement;
    }
    return block;
  };
  const filterEvents = () =>
    analytics.setEvent.mock.calls.filter(([name]) => name === 'search filter')
      .length;
  const searchCalls = () => designationsService.productSearch.mock.calls;
  const listCalls = () => designationsService.ministriesList.mock.calls;
  const searchWaits = () => {
    const pending = new Subject();
    designationsService.productSearch.mockImplementation(() => pending);
    return pending;
  };
  const listWaits = () => {
    const pending = new Subject();
    designationsService.ministriesList.mockImplementation(() => pending);
    return pending;
  };

  // A search on each tab, for the first-load and no-results tests.
  const SEARCHES = [
    ['All', '/search-results.html?q=zzz', TAB_WORDS.all],
    [
      'Missionaries',
      '/search-results.html?type=people&q=zzz',
      TAB_WORDS.people,
    ],
    [
      'Ministries',
      '/search-results.html?type=ministries&q=zzz',
      TAB_WORDS.ministries,
    ],
    [
      'Featured',
      '/search-results.html?type=featured&q=zzz',
      TAB_WORDS.featured,
    ],
  ];

  describe('first load', () => {
    it.each(SEARCHES)(
      'AC1 %s search: shows 8 skeleton cards, no real cards, every skeleton hidden from screen readers',
      async (_tab, url) => {
        searchWaits();
        await render(url);

        expect(searchCalls()).toHaveLength(1);
        expect(placeholders()).toHaveLength(8);
        expect(realCards()).toHaveLength(0);
        placeholders().forEach((item) =>
          expect(hiddenFromScreenReaders(item)).toBe(true),
        );
      },
    );

    it('AC2 puts "Loading results…" in the one polite live region, visually hidden, with no visible loading line', async () => {
      searchWaits();
      await render('/search-results.html?type=people&q=smith');

      const regions = politeRegions();
      expect(regions).toHaveLength(1);
      expect(norm(regions[0].textContent)).toContain(LOADING);

      // Every copy of the words is screen-reader-only, so none shows.
      const copies = textNodesWith('Loading results');
      expect(copies.length).toBeGreaterThan(0);
      copies.forEach((node) => {
        expect(node.parentElement.closest('.sr-only')).not.toBeNull();
      });
      expect(copies.some((node) => regions[0].contains(node))).toBe(true);
    });

    it.each([
      ['All list', '/search-results.html', 'list'],
      ['Ministries list', '/search-results.html?type=ministries', 'list'],
      ['Featured list', '/search-results.html?type=featured', 'search'],
    ])(
      'AC3 %s with no search: shows 8 skeleton cards while the first batch loads',
      async (_name, url, source) => {
        if (source === 'list') {
          listWaits();
        } else {
          searchWaits();
        }
        await render(url);

        expect(placeholders()).toHaveLength(8);
        expect(realCards()).toHaveLength(0);
        placeholders().forEach((item) =>
          expect(hiddenFromScreenReaders(item)).toBe(true),
        );
      },
    );

    it('AC4 Missionaries with no search shows the intro text and no skeleton cards', async () => {
      await render('/search-results.html?type=people');

      expect(pageText()).toContain(INTRO);
      expect(placeholders()).toHaveLength(0);
      expect(realCards()).toHaveLength(0);
      expect(searchCalls()).toHaveLength(0);
      expect(listCalls()).toHaveLength(0);
    });

    it.each([
      [
        'a Missionaries search',
        '/search-results.html?type=people&q=smith',
        'search',
        answer(people(1, 3)),
        3,
      ],
      [
        'a search with more to load',
        '/search-results.html?q=smith',
        'search',
        answer(people(1, 48), 120, 48),
        48,
      ],
      [
        'the Featured list',
        '/search-results.html?type=featured',
        'search',
        answer(people(1, 3)),
        3,
      ],
      [
        'the Ministries list',
        '/search-results.html?type=ministries',
        'list',
        MINISTRIES,
        3,
      ],
    ])(
      'AC5 %s: once the first batch arrives, the skeletons are gone and the cards show',
      async (_name, url, source, value, cardCount) => {
        const pending = source === 'list' ? listWaits() : searchWaits();
        await render(url);
        expect(placeholders()).toHaveLength(8);

        await reply(pending, value);

        expect(placeholders()).toHaveLength(0);
        expect(realCards()).toHaveLength(cardCount);
      },
    );
  });

  describe('no results', () => {
    it.each(SEARCHES)(
      'AC6 %s: shows the tab heading, the "No results for" line and the Browse button',
      async (_tab, url, words) => {
        await render(url);

        expect(h2Texts()).toContain(words.none);
        expect(elementWithText(noResultsLine('zzz', words.tip))).toBeTruthy();
        const browse = buttonNamed(words.browse);
        expect(browse).toBeTruthy();
        expect(browse.tagName).toBe('BUTTON');
      },
    );

    it("AC7 uses the searched keyword as typed, apostrophe and all (O'Brien from the address)", async () => {
      await render("/search-results.html?type=people&q=O'Brien");

      expect(searchCalls()[0][0]).toEqual(
        expect.objectContaining({ keyword: "O'Brien", type: 'people' }),
      );
      expect(
        elementWithText(noResultsLine("O'Brien", TAB_WORDS.people.tip)),
      ).toBeTruthy();
    });

    it("AC7 uses the searched keyword for a search from the box (O'Brien on All)", async () => {
      await render('/search-results.html');
      await searchFor("O'Brien");

      expect(searchCalls()[searchCalls().length - 1][0]).toEqual(
        expect.objectContaining({ keyword: "O'Brien" }),
      );
      expect(
        elementWithText(noResultsLine("O'Brien", TAB_WORDS.all.tip)),
      ).toBeTruthy();
    });

    it('AC7 shows a term with & and angle brackets as plain text', async () => {
      await render(
        '/search-results.html?type=ministries&q=Smith%20%26%20%3CJones%3E',
      );

      expect(
        elementWithText(
          noResultsLine('Smith & <Jones>', TAB_WORDS.ministries.tip),
        ),
      ).toBeTruthy();
    });

    it("AC7 uses the old link's first and last name joined by a space", async () => {
      await render('/search-results.html?fName=John&lName=Smith');

      expect(
        elementWithText(noResultsLine('John Smith', TAB_WORDS.people.tip)),
      ).toBeTruthy();
    });

    it('AC7 keeps the searched term when the visitor types in the box afterwards', async () => {
      await render('/search-results.html?type=people&q=zzz');
      await typeInBox('something else');

      expect(searchBox().value).toBe('something else');
      expect(
        elementWithText(noResultsLine('zzz', TAB_WORDS.people.tip)),
      ).toBeTruthy();
      expect(pageText()).not.toContain('No results for “something else');
    });

    it.each(SEARCHES)(
      'AC8 %s: hides the results heading, the count and the group switch, and shows no cards',
      async (_tab, url, words) => {
        await render(url);

        expect(h2Texts()).not.toContain(words.heading);
        expect(textOutsideTrust()).not.toMatch(COUNT_TEXT);
        expect(buttonNamed('By date')).toBeUndefined();
        expect(buttonNamed('By ministry')).toBeUndefined();
        expect(realCards()).toHaveLength(0);
        expect(placeholders()).toHaveLength(0);
      },
    );

    it.each([
      [
        'a search with no results',
        async () => render('/search-results.html?type=people&q=zzz'),
      ],
      [
        'an empty list',
        async () => {
          designationsService.ministriesList.mockReturnValue(Observable.of([]));
          return render('/search-results.html?type=ministries');
        },
      ],
      [
        'a failed search',
        async () => {
          designationsService.productSearch.mockReturnValue(
            Observable.throw(new Error('boom')),
          );
          return render('/search-results.html?q=smith');
        },
      ],
      [
        'a failed list',
        async () => {
          designationsService.ministriesList.mockReturnValue(
            Observable.throw(new Error('boom')),
          );
          return render('/search-results.html');
        },
      ],
      [
        'a first load',
        async () => {
          searchWaits();
          return render('/search-results.html?q=smith');
        },
      ],
    ])(
      'AC9 %s: never shows the old no-results text, phone line or error sentence',
      async (_state, setup) => {
        await setup();

        expect(pageText()).not.toContain(OLD_NONE);
        expect(pageText()).not.toContain(OLD_PHONE_LINE);
        expect(pageText()).not.toContain(OLD_PHONE);
        expect(pageText()).not.toContain(OLD_ERROR);
        // The Need Help block below still has the phone number.
        expect(
          root.querySelector('search-trust a[href^="tel:"]'),
        ).not.toBeNull();
      },
    );

    it.each([
      [
        'Missionaries',
        '/search-results.html?type=people&q=zzz',
        TAB_WORDS.people,
      ],
      [
        'Featured',
        '/search-results.html?type=featured&q=zzz',
        TAB_WORDS.featured,
      ],
    ])(
      'AC10 %s: the heading and line are in the one polite live region; Browse and the badge are outside every live region; the badge is hidden',
      async (_tab, url, words) => {
        await render(url);

        const regions = politeRegions();
        expect(regions).toHaveLength(1);
        const region = regions[0];
        expect(region.querySelector('a, button')).toBeNull();

        const heading = h2Named(words.none);
        const line = elementWithText(noResultsLine('zzz', words.tip));
        expect(heading).toBeTruthy();
        expect(line).toBeTruthy();
        expect(region.contains(heading)).toBe(true);
        expect(region.contains(line)).toBe(true);

        const browse = buttonNamed(words.browse);
        expect(browse).toBeTruthy();
        expect(inLiveRegion(browse)).toBe(false);

        // The badge: the screen-reader-hidden part of the No results block
        // (the block holds the heading and Browse), outside the button.
        const block = commonBlock(heading, browse);
        const hidden = all('[aria-hidden="true"]', block).filter(
          (el) =>
            !browse.contains(el) &&
            !(
              el.parentElement &&
              el.parentElement.closest('[aria-hidden="true"]') &&
              block.contains(el.parentElement.closest('[aria-hidden="true"]'))
            ),
        );
        expect(hidden.length).toBeGreaterThan(0);
        hidden.forEach((badge) => expect(inLiveRegion(badge)).toBe(false));
        // Any drawn magnifier in the block is hidden from screen readers.
        all('svg, img', block)
          .filter((el) => !browse.contains(el))
          .forEach((el) => expect(hiddenFromScreenReaders(el)).toBe(true));
      },
    );
  });

  describe('Browse', () => {
    it.each([
      ['All', '/search-results.html?q=zzz', TAB_WORDS.all, undefined, 'list'],
      [
        'Missionaries',
        '/search-results.html?type=people&q=zzz',
        TAB_WORDS.people,
        'people',
        'intro',
      ],
      [
        'Ministries',
        '/search-results.html?type=ministries&q=zzz',
        TAB_WORDS.ministries,
        'ministries',
        'list',
      ],
      [
        'Featured',
        '/search-results.html?type=featured&q=zzz',
        TAB_WORDS.featured,
        'featured',
        'featured',
      ],
    ])(
      'AC11 %s: empties the box, keeps the tab, keeps type and drops q, starts the normal list and focuses the box',
      async (_tab, url, words, type, normal) => {
        await render(url);
        const browse = buttonNamed(words.browse);
        expect(browse).toBeTruthy();
        const searchesBefore = searchCalls().length;
        const listsBefore = listCalls().length;

        await click(browse);

        expect(searchBox().value).toBe('');
        expect(pressedTabs()).toEqual([words.label]);
        const address = $location.search();
        expect(address).not.toHaveProperty('q');
        if (type) {
          expect(address.type).toBe(type);
        } else {
          expect(address).not.toHaveProperty('type');
        }

        if (normal === 'list') {
          expect(listCalls()).toHaveLength(listsBefore + 1);
          expect(searchCalls()).toHaveLength(searchesBefore);
          expect(realCards()).toHaveLength(MINISTRIES.length);
        } else if (normal === 'featured') {
          expect(searchCalls()).toHaveLength(searchesBefore + 1);
          const params = searchCalls()[searchCalls().length - 1][0];
          expect(params.type).toBe('featured');
          expect(params.keyword).toBeUndefined();
          expect(realCards()).toHaveLength(3);
        } else {
          expect(pageText()).toContain(INTRO);
          expect(searchCalls()).toHaveLength(searchesBefore);
          expect(listCalls()).toHaveLength(listsBefore);
        }
        expect(browseButtons()).toHaveLength(0);
        expect(pageText()).not.toContain('No results for');

        expect(document.activeElement).toBe(searchBox());
      },
    );

    it('AC12 from an old name link with no results, shows Missionaries with no search and drops fName and lName', async () => {
      await render('/search-results.html?fName=John&lName=Smith');
      expect(searchCalls()[0][0]).toEqual(
        expect.objectContaining({ first_name: 'John', last_name: 'Smith' }),
      );
      const browse = buttonNamed(TAB_WORDS.people.browse);
      expect(browse).toBeTruthy();

      await click(browse);

      const address = $location.search();
      expect(address).not.toHaveProperty('fName');
      expect(address).not.toHaveProperty('lName');
      expect(address).not.toHaveProperty('q');
      expect(address.type).toBe('people');
      expect(pressedTabs()).toEqual([TAB_WORDS.people.label]);
      expect(searchBox().value).toBe('');
      expect(pageText()).toContain(INTRO);
      expect(searchCalls()).toHaveLength(1);
      expect(document.activeElement).toBe(searchBox());
    });
  });

  describe('empty list with no search', () => {
    const EMPTY_LISTS = [
      ['All', '/search-results.html', TAB_WORDS.all, 'list'],
      [
        'Ministries',
        '/search-results.html?type=ministries',
        TAB_WORDS.ministries,
        'list',
      ],
      [
        'Featured',
        '/search-results.html?type=featured',
        TAB_WORDS.featured,
        'search',
      ],
    ];
    const answerEmpty = (source) => {
      if (source === 'list') {
        designationsService.ministriesList.mockReturnValue(Observable.of([]));
      } else {
        designationsService.productSearch.mockReturnValue(Observable.of(NONE));
      }
    };

    it.each(EMPTY_LISTS)(
      'AC13 %s: shows the tab heading, with no "No results for" line and no Browse button',
      async (_tab, url, words, source) => {
        answerEmpty(source);
        await render(url);

        expect(h2Texts()).toContain(words.none);
        expect(pageText()).not.toContain('No results for');
        expect(browseButtons()).toHaveLength(0);
        expect(realCards()).toHaveLength(0);
      },
    );

    it.each(EMPTY_LISTS)(
      'AC13 %s: the empty-list heading is read from the one polite live region (scope 7)',
      async (_tab, url, words, source) => {
        answerEmpty(source);
        await render(url);

        const regions = politeRegions();
        expect(regions).toHaveLength(1);
        const heading = h2Named(words.none);
        expect(heading).toBeTruthy();
        expect(regions[0].contains(heading)).toBe(true);
      },
    );
  });

  describe('error', () => {
    const FAILURES = [
      [
        'a search on All',
        '/search-results.html?q=smith',
        'search',
        TAB_WORDS.all,
      ],
      [
        'a search on Missionaries',
        '/search-results.html?type=people&q=smith',
        'search',
        TAB_WORDS.people,
      ],
      [
        'a search on Featured',
        '/search-results.html?type=featured&q=easter',
        'search',
        TAB_WORDS.featured,
      ],
      [
        'the Featured list',
        '/search-results.html?type=featured',
        'search',
        TAB_WORDS.featured,
      ],
      [
        'the All ministries list',
        '/search-results.html',
        'list',
        TAB_WORDS.all,
      ],
      [
        'the Ministries list',
        '/search-results.html?type=ministries',
        'list',
        TAB_WORDS.ministries,
      ],
    ];
    const fail = (source) => {
      const service =
        source === 'list'
          ? designationsService.ministriesList
          : designationsService.productSearch;
      service.mockReturnValue(Observable.throw(new Error('boom')));
    };

    it.each(FAILURES)(
      'AC14 %s fails: shows the error heading, the line and a Retry button, with no cards, results heading or count',
      async (_name, url, source, words) => {
        fail(source);
        await render(url);

        expect(h2Texts()).toContain(ERROR_HEADING);
        expect(elementWithText(ERROR_LINE)).toBeTruthy();
        const retry = buttonNamed(RETRY);
        expect(retry).toBeTruthy();
        expect(retry.tagName).toBe('BUTTON');

        expect(realCards()).toHaveLength(0);
        expect(placeholders()).toHaveLength(0);
        expect(h2Texts()).not.toContain(words.heading);
        expect(textOutsideTrust()).not.toMatch(COUNT_TEXT);
        expect(pageText()).not.toContain(OLD_ERROR);
      },
    );

    it('AC15 Retry on a failed Missionaries search: asks again with the same params, shows 8 skeletons, keeps the address, focuses the results heading, no second "search filter" event', async () => {
      const pending = new Subject();
      designationsService.productSearch
        .mockReturnValueOnce(Observable.throw(new Error('boom')))
        .mockReturnValueOnce(pending);
      await render('/search-results.html?type=people&q=smith');
      const retry = buttonNamed(RETRY);
      expect(retry).toBeTruthy();
      const addressBefore = $location.url();
      const eventsBefore = filterEvents();
      expect(eventsBefore).toBe(1);
      expect(searchCalls()).toHaveLength(1);

      await click(retry);

      expect(searchCalls()).toHaveLength(2);
      expect(searchCalls()[1]).toEqual(searchCalls()[0]);
      expect(placeholders()).toHaveLength(8);
      expect(realCards()).toHaveLength(0);
      expect(h2Texts()).not.toContain(ERROR_HEADING);
      expect(buttonNamed(RETRY)).toBeUndefined();
      expect($location.url()).toBe(addressBefore);
      expect(document.activeElement).toBe(h2Named(TAB_WORDS.people.heading));
      expect(filterEvents()).toBe(eventsBefore);

      await reply(pending, answer(people(1, 3)));

      expect(placeholders()).toHaveLength(0);
      expect(realCards()).toHaveLength(3);
      expect(filterEvents()).toBe(eventsBefore);
    });

    it('AC15 Retry on a failed Ministries list: asks for the list again with the same params, shows 8 skeletons, keeps the address, focuses the results heading', async () => {
      const pending = new Subject();
      designationsService.ministriesList
        .mockReturnValueOnce(Observable.throw(new Error('boom')))
        .mockReturnValueOnce(pending);
      await render('/search-results.html?type=ministries');
      const retry = buttonNamed(RETRY);
      expect(retry).toBeTruthy();
      const addressBefore = $location.url();
      const eventsBefore = filterEvents();
      expect(listCalls()).toHaveLength(1);

      await click(retry);

      expect(listCalls()).toHaveLength(2);
      expect(listCalls()[1]).toEqual(listCalls()[0]);
      expect(searchCalls()).toHaveLength(0);
      expect(placeholders()).toHaveLength(8);
      expect(buttonNamed(RETRY)).toBeUndefined();
      expect($location.url()).toBe(addressBefore);
      expect(document.activeElement).toBe(
        h2Named(TAB_WORDS.ministries.heading),
      );
      expect(filterEvents()).toBe(eventsBefore);

      await reply(pending, MINISTRIES);

      expect(realCards()).toHaveLength(MINISTRIES.length);
    });

    it.each([
      ['a failed search', '/search-results.html?type=people&q=smith', 'search'],
      ['a failed list', '/search-results.html?type=ministries', 'list'],
    ])(
      'AC16 %s: the error heading and line are in the one polite live region; Retry is outside every live region',
      async (_name, url, source) => {
        fail(source);
        await render(url);

        const regions = politeRegions();
        expect(regions).toHaveLength(1);
        const region = regions[0];
        expect(region.querySelector('a, button')).toBeNull();
        const heading = h2Named(ERROR_HEADING);
        const line = elementWithText(ERROR_LINE);
        expect(heading).toBeTruthy();
        expect(line).toBeTruthy();
        expect(region.contains(heading)).toBe(true);
        expect(region.contains(line)).toBe(true);

        const retry = buttonNamed(RETRY);
        expect(retry).toBeTruthy();
        expect(inLiveRegion(retry)).toBe(false);
      },
    );

    it("AC17 a later batch that fails after Load more keeps the cards and shows T26's message, not the error screen", async () => {
      designationsService.productSearch
        .mockReturnValueOnce(Observable.of(answer(people(1, 48), 120, 48)))
        .mockReturnValueOnce(Observable.throw(new Error('boom')));
      await render('/search-results.html?type=people&q=smith');
      expect(realCards()).toHaveLength(48);

      await click(buttonNamed(LOAD_MORE));

      expect(searchCalls()).toHaveLength(2);
      expect(realCards()).toHaveLength(48);
      expect(pageText()).toContain(MORE_FAILED);
      expect(h2Texts()).not.toContain(ERROR_HEADING);
      expect(elementWithText(ERROR_LINE)).toBeUndefined();
      // Only T26's own button, if any, reads Retry.
      expect(buttonsNamed(RETRY).length).toBeLessThanOrEqual(1);
      expect(h2Texts()).toContain(TAB_WORDS.people.heading);
    });
  });

  describe('labels', () => {
    it.each(SEARCHES)(
      'AC18 %s: the Browse label is sentence case in the page text',
      async (_tab, url, words) => {
        await render(url);

        const browse = buttonNamed(words.browse);
        expect(browse).toBeTruthy();
        expect(norm(browse.textContent)).toBe(words.browse);
        expect(norm(browse.textContent)).not.toBe(words.browse.toUpperCase());
      },
    );

    it('AC18 the Retry label is sentence case in the page text', async () => {
      designationsService.productSearch.mockReturnValue(
        Observable.throw(new Error('boom')),
      );
      await render('/search-results.html?q=smith');

      const retry = buttonNamed(RETRY);
      expect(retry).toBeTruthy();
      expect(norm(retry.textContent)).toBe('Retry');
    });
  });
});
