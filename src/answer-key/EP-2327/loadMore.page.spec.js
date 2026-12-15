// Answer-key tests for EP-2327 (T26): the search page pages its lists with a
// Load more button. Written from the EP-2327 spec before any app code. Each
// describe names the acceptance criterion it proves.
//
// The search service is mocked and the real search page is rendered at an
// address. The tests look at what a visitor or a screen reader gets: cards
// (each grid item carries data-card-key, which the spec fixes), the button and
// its text, live regions, focus, and the requests the page makes. They don't
// depend on class names or on how the code is split.
//
// AC16 (look) can't be measured here. The checker verifies it in a real
// browser at 320, 390, 768, 1024 and 1280 wide.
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
const ministries = (count) =>
  Array.from({ length: count }, (_, i) => ministry(i + 1));

const LIMIT = 10000;
// What productSearch answers for a list of `total` people, as the service
// does it: `next` is the start of the next batch, or null at the end.
const batch = (total, start, size) => {
  const end = Math.min(start + size, total, LIMIT);
  return {
    hits: people(start + 1, Math.max(0, end - start)),
    found: total,
    start,
    next: end < Math.min(total, LIMIT) ? end : null,
  };
};

const norm = (text) => (text || '').replace(/\s+/g, ' ').trim();

const LOAD_MORE = 'Load more';
const RETRY = 'Retry';
const FAILED = "We couldn't load more results.";
const CAP = 'Showing the first 10,000 results. Try a more exact search.';
const SEARCH_ERROR =
  'An error occurred while processing your search query. Please try again.';
const PEOPLE_URL = '/search-results.html?type=people&q=smith';

// Search lists on every tab, for the click tests.
const SEARCH_TABS = [
  [
    'Missionaries',
    '/search-results.html?type=people&q=smith',
    'people',
    'smith',
  ],
  [
    'Ministries',
    '/search-results.html?type=ministries&q=cru',
    'ministries',
    'cru',
  ],
  [
    'Featured',
    '/search-results.html?type=featured&q=easter',
    'featured',
    'easter',
  ],
  ['All', '/search-results.html?q=smith', undefined, 'smith'],
];

describe('EP-2327 answer key: Load more on the search page', () => {
  let $compile, $rootScope, $location, $timeout, $translate;
  let designationsService, analytics;
  let root;
  let savedObserver;

  beforeEach(angular.mock.module(searchPageModule.name));

  beforeEach(inject((
    _$compile_,
    _$rootScope_,
    _$location_,
    _$timeout_,
    _$translate_,
    _designationsService_,
    analyticsFactory,
  ) => {
    $compile = _$compile_;
    $rootScope = _$rootScope_;
    $location = _$location_;
    $timeout = _$timeout_;
    $translate = _$translate_;
    designationsService = _designationsService_;
    analytics = analyticsFactory;

    ['pageLoaded', 'search', 'setEvent', 'productViewDetailsEvent'].forEach(
      (method) =>
        jest.spyOn(analyticsFactory, method).mockImplementation(() => {}),
    );
    jest
      .spyOn(designationsService, 'ministriesList')
      .mockReturnValue(Observable.of([ministry(1), ministry(2)]));
  }));

  beforeEach(() => {
    // No IntersectionObserver unless a test adds one (jsdom has none).
    savedObserver = window.IntersectionObserver;
    delete window.IntersectionObserver;
  });

  afterEach(() => {
    if (root && root.parentNode) {
      root.parentNode.removeChild(root);
    }
    root = null;
    if (savedObserver) {
      window.IntersectionObserver = savedObserver;
    } else {
      delete window.IntersectionObserver;
    }
  });

  // Search answers for a list of `total` people, at once.
  const searchFinds = (total) =>
    jest
      .spyOn(designationsService, 'productSearch')
      .mockImplementation((params) =>
        Observable.of(batch(total, params.start || 0, params.size || 48)),
      );

  // Search answers only when the test says so. `answers` holds one Subject per
  // request, in order.
  const searchWaits = () => {
    const answers = [];
    jest.spyOn(designationsService, 'productSearch').mockImplementation(() => {
      const subject = new Subject();
      answers.push(subject);
      return subject;
    });
    return answers;
  };
  const reply = (subject, value) => {
    subject.next(value);
    subject.complete();
  };

  const nextFrame = () =>
    new Promise((resolve) =>
      window.requestAnimationFrame
        ? window.requestAnimationFrame(() => resolve())
        : setTimeout(resolve, 16),
    );

  // Let Angular, short timeouts, promises and one animation frame finish,
  // however the page waits. Timeouts longer than a quarter second are left
  // waiting: the visitor shouldn't wait that long for focus or a batch.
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

  // Renders the page at the address, attached to the document so focus works.
  const render = async (url) => {
    $location.url(url);
    $rootScope.$digest();
    const element = $compile('<search-page></search-page>')($rootScope.$new());
    root = element[0];
    document.body.appendChild(root);
    await settle();
    return root;
  };

  const keys = () =>
    [...root.querySelectorAll('[data-card-key]')].map(
      (el) => el.dataset.cardKey,
    );
  const button = () =>
    [...root.querySelectorAll('button')].find((b) =>
      [LOAD_MORE, RETRY].includes(norm(b.textContent)),
    );
  const loadMore = () =>
    [...root.querySelectorAll('button')].find(
      (b) => norm(b.textContent) === LOAD_MORE,
    );
  const text = () => norm(root.textContent);
  const liveRegions = () => [
    ...root.querySelectorAll('[aria-live="polite"], [role="status"]'),
  ];
  const liveText = () =>
    liveRegions()
      .map((el) => norm(el.textContent))
      .join(' | ');
  // Hidden items after the last card, in the same list as the cards.
  const skeletons = () => {
    const cards = root.querySelectorAll('[data-card-key]');
    const out = [];
    let item = cards.length ? cards[cards.length - 1].nextElementSibling : null;
    while (item) {
      if (item.getAttribute('aria-hidden') === 'true') {
        out.push(item);
      }
      item = item.nextElementSibling;
    }
    return out;
  };
  const searchCalls = () =>
    designationsService.productSearch.mock.calls.map(([params]) => params);
  const lastCall = () => searchCalls()[searchCalls().length - 1];
  const click = async (el) => {
    el.click();
    await settle();
  };
  const focusedName = () => norm(document.activeElement.textContent);
  const pill = (label) =>
    [...root.querySelectorAll('button')].find(
      (b) => norm(b.textContent) === label,
    );

  describe('AC1: first batch', () => {
    it('asks search for 48 from the start and shows them', async () => {
      searchFinds(120);
      await render(PEOPLE_URL);

      expect(searchCalls()).toHaveLength(1);
      expect(searchCalls()[0]).toEqual(
        expect.objectContaining({ keyword: 'smith', type: 'people', size: 48 }),
      );
      expect(searchCalls()[0].start || 0).toBe(0);
      expect(keys()).toEqual(people(1, 48).map((c) => c.key));
    });

    it('still shows the total found as the count', async () => {
      searchFinds(120);
      await render(PEOPLE_URL);

      expect(text()).toMatch(/\b120 results\b/);
    });

    it('asks for 48 on Featured browsing too, with no count', async () => {
      searchFinds(60);
      await render('/search-results.html?type=featured');

      expect(searchCalls()[0]).toEqual(
        expect.objectContaining({ type: 'featured', size: 48 }),
      );
      expect(keys()).toHaveLength(48);
      expect(text()).not.toMatch(/\b60 results?\b/);
    });
  });

  describe('AC2: the button shows when there is more', () => {
    it('is a real button reading "Load more"', async () => {
      searchFinds(120);
      await render(PEOPLE_URL);

      const b = loadMore();
      expect(b).toBeTruthy();
      expect(b.tagName).toBe('BUTTON');
      expect(norm(b.textContent)).toBe(LOAD_MORE);
    });

    it('comes after the cards in page order', async () => {
      searchFinds(120);
      await render(PEOPLE_URL);

      const cards = root.querySelectorAll('[data-card-key]');
      const last = cards[cards.length - 1];
      expect(
        last.compareDocumentPosition(loadMore()) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });
  });

  describe('AC3: a click adds the next batch', () => {
    it.each(SEARCH_TABS)(
      '%s: asks from the last next and adds the cards after the ones shown',
      async (_label, url, type, keyword) => {
        searchFinds(150);
        await render(url);

        await click(loadMore());
        expect(searchCalls()[1]).toEqual(
          expect.objectContaining({ keyword, start: 48, size: 48 }),
        );
        expect(searchCalls()[1].type).toBe(type);
        expect(keys()).toEqual(people(1, 96).map((c) => c.key));

        await click(loadMore());
        expect(searchCalls()[2]).toEqual(
          expect.objectContaining({ keyword, start: 96, size: 48 }),
        );
        expect(keys()).toEqual(people(1, 144).map((c) => c.key));
      },
    );

    it('keeps the count at the total found', async () => {
      searchFinds(150);
      await render(PEOPLE_URL);
      await click(loadMore());

      expect(text()).toMatch(/\b150 results\b/);
    });
  });

  describe('AC4: no repeats', () => {
    it('does not show a card again when a later batch repeats it', async () => {
      const first = { hits: people(1, 48), found: 150, start: 0, next: 48 };
      // The second batch starts with two cards already on the page.
      const second = {
        hits: [person(47), person(48)].concat(people(49, 46)),
        found: 150,
        start: 48,
        next: 96,
      };
      jest
        .spyOn(designationsService, 'productSearch')
        .mockReturnValueOnce(Observable.of(first))
        .mockReturnValueOnce(Observable.of(second))
        .mockImplementation((params) =>
          Observable.of(batch(150, params.start || 0, params.size || 48)),
        );
      await render(PEOPLE_URL);
      await click(loadMore());

      const shown = keys();
      expect(new Set(shown).size).toBe(shown.length);
      expect(shown).toEqual(people(1, 94).map((c) => c.key));

      // The next batch still starts where search said, not at the card count.
      await click(loadMore());
      expect(searchCalls()[2]).toEqual(
        expect.objectContaining({ start: 96, size: 48 }),
      );
    });
  });

  describe('AC5: end of the list', () => {
    it('removes the button once a batch returns next: null', async () => {
      searchFinds(120);
      await render(PEOPLE_URL);
      await click(loadMore());
      expect(loadMore()).toBeTruthy();

      await click(loadMore());
      expect(keys()).toHaveLength(120);
      expect(button()).toBeUndefined();
    });

    it('never shows the button when the first batch is everything', async () => {
      searchFinds(30);
      await render(PEOPLE_URL);

      expect(keys()).toHaveLength(30);
      expect(button()).toBeUndefined();
    });

    it('never shows the button for exactly 48', async () => {
      searchFinds(48);
      await render(PEOPLE_URL);

      expect(keys()).toHaveLength(48);
      expect(button()).toBeUndefined();
    });
  });

  describe('AC6: the 10,000 cap', () => {
    const endsAt = (found) => {
      jest
        .spyOn(designationsService, 'productSearch')
        .mockReturnValueOnce(
          Observable.of({ hits: people(1, 48), found, start: 0, next: 48 }),
        )
        .mockReturnValueOnce(
          Observable.of({ hits: people(49, 48), found, start: 48, next: null }),
        );
    };

    it('shows the cap line when the list ends and found is over 10,000', async () => {
      endsAt(12000);
      await render(PEOPLE_URL);
      expect(text()).not.toContain(CAP);

      await click(loadMore());
      expect(text()).toContain(CAP);
      expect(button()).toBeUndefined();
    });

    it('does not show it when found is 10,000 or less', async () => {
      endsAt(10000);
      await render(PEOPLE_URL);
      await click(loadMore());

      expect(text()).not.toContain(CAP);
    });
  });

  describe('AC7: while a batch loads', () => {
    it('shows 4 skeletons and keeps the button in place and focused', async () => {
      const answers = searchWaits();
      await render(PEOPLE_URL);
      reply(answers[0], batch(120, 0, 48));
      await settle();
      expect(skeletons()).toHaveLength(0);

      const b = loadMore();
      b.focus();
      await click(b);

      expect(skeletons()).toHaveLength(4);
      expect(root.contains(b)).toBe(true);
      expect(b.getAttribute('aria-disabled')).toBe('true');
      expect(b.disabled).toBe(false);
      expect(document.activeElement).toBe(b);

      reply(answers[1], batch(120, 48, 48));
      await settle();
      expect(skeletons()).toHaveLength(0);
      expect(loadMore().getAttribute('aria-disabled')).not.toBe('true');
    });

    it('sends only one request when clicked twice', async () => {
      const answers = searchWaits();
      await render(PEOPLE_URL);
      reply(answers[0], batch(120, 0, 48));
      await settle();

      const b = loadMore();
      await click(b);
      await click(b);

      expect(searchCalls()).toHaveLength(2);
      reply(answers[1], batch(120, 48, 48));
      await settle();
      expect(keys()).toHaveLength(96);
    });

    it('keeps the skeletons out of the cards and away from screen readers', async () => {
      const answers = searchWaits();
      await render(PEOPLE_URL);
      reply(answers[0], batch(120, 0, 48));
      await settle();
      await click(loadMore());

      expect(keys()).toHaveLength(48);
      expect(skeletons()).toHaveLength(4);
      skeletons().forEach((s) => {
        expect(s.getAttribute('aria-hidden')).toBe('true');
        expect(s.querySelector('a, button')).toBeNull();
      });
    });
  });

  describe('AC8: focus', () => {
    it('moves to the first new card name link after a click', async () => {
      searchFinds(120);
      await render(PEOPLE_URL);
      const b = loadMore();
      b.focus();
      await click(b);

      const active = document.activeElement;
      expect(active.tagName).toBe('A');
      expect(norm(active.textContent)).toBe('Missionary 49');
      expect(active.closest('[data-card-key]').dataset.cardKey).toBe(pad(49));
    });

    it('does not move focus on the first batch', async () => {
      searchFinds(120);
      await render(PEOPLE_URL);

      expect(root.contains(document.activeElement)).toBe(false);
    });

    it('stays on the button when a batch adds no new cards', async () => {
      jest
        .spyOn(designationsService, 'productSearch')
        .mockReturnValueOnce(
          Observable.of({
            hits: people(1, 48),
            found: 150,
            start: 0,
            next: 48,
          }),
        )
        .mockReturnValueOnce(
          Observable.of({
            hits: people(1, 48),
            found: 150,
            start: 48,
            next: 96,
          }),
        );
      await render(PEOPLE_URL);
      const b = loadMore();
      b.focus();
      await click(b);

      expect(keys()).toHaveLength(48);
      expect(document.activeElement).toBe(b);
      expect(liveText()).not.toMatch(/more results? loaded/);
    });
  });

  describe('AC9: announced', () => {
    it('says how many came in after a click, in a region there before', async () => {
      searchFinds(120);
      await render(PEOPLE_URL);
      expect(liveText()).not.toMatch(/more results? loaded/);
      const before = new Set(liveRegions());

      await click(loadMore());
      const region = liveRegions().find((r) =>
        norm(r.textContent).includes('48 more results loaded'),
      );
      expect(region).toBeTruthy();
      expect(before.has(region)).toBe(true);

      await click(loadMore());
      expect(liveText()).toContain('24 more results loaded');
    });

    it('uses the singular for one card', async () => {
      searchFinds(49);
      await render(PEOPLE_URL);
      await click(loadMore());

      expect(liveText()).toContain('1 more result loaded');
      expect(liveText()).not.toContain('1 more results loaded');
    });

    it('counts only the cards actually added, and focuses the first of them', async () => {
      jest
        .spyOn(designationsService, 'productSearch')
        .mockReturnValueOnce(
          Observable.of({
            hits: people(1, 48),
            found: 100,
            start: 0,
            next: 48,
          }),
        )
        .mockReturnValueOnce(
          Observable.of({
            hits: [person(48)].concat(people(49, 10)),
            found: 100,
            start: 48,
            next: 96,
          }),
        );
      await render(PEOPLE_URL);
      await click(loadMore());

      expect(liveText()).toContain('10 more results loaded');
      expect(focusedName()).toBe('Missionary 49');
    });
  });

  describe('AC10: a later batch fails', () => {
    const failSecond = () =>
      jest
        .spyOn(designationsService, 'productSearch')
        .mockReturnValueOnce(Observable.of(batch(120, 0, 48)))
        .mockReturnValueOnce(Observable.throw(new Error('gateway down')))
        .mockImplementation((params) =>
          Observable.of(batch(120, params.start || 0, params.size || 48)),
        );

    it('keeps the cards and the count, says so, and offers Retry', async () => {
      failSecond();
      await render(PEOPLE_URL);
      await click(loadMore());

      expect(keys()).toEqual(people(1, 48).map((c) => c.key));
      expect(text()).toMatch(/\b120 results\b/);
      expect(text()).toContain(FAILED);
      expect(liveText()).toContain(FAILED);
      expect(norm(button().textContent)).toBe(RETRY);
      expect(button().tagName).toBe('BUTTON');
      expect(button().getAttribute('aria-disabled')).not.toBe('true');
      expect(skeletons()).toHaveLength(0);
      expect(text()).not.toContain(SEARCH_ERROR);
    });

    it('keeps focus on the button when it had it', async () => {
      failSecond();
      await render(PEOPLE_URL);
      const b = loadMore();
      b.focus();
      await click(b);

      expect(document.activeElement).toBe(button());
      expect(norm(document.activeElement.textContent)).toBe(RETRY);
    });

    it('asks for the same batch again on Retry, then focuses the new cards', async () => {
      failSecond();
      await render(PEOPLE_URL);
      await click(loadMore());
      await click(button());

      expect(searchCalls()[2]).toEqual(
        expect.objectContaining({ start: 48, size: 48 }),
      );
      expect(keys()).toEqual(people(1, 96).map((c) => c.key));
      expect(text()).not.toContain(FAILED);
      expect(norm(button().textContent)).toBe(LOAD_MORE);
      expect(focusedName()).toBe('Missionary 49');
    });
  });

  describe('AC11: the first batch fails', () => {
    it("shows today's error and none of the Load more parts", async () => {
      jest
        .spyOn(designationsService, 'productSearch')
        .mockReturnValue(Observable.throw(new Error('gateway down')));
      await render(PEOPLE_URL);

      expect(text()).toContain(SEARCH_ERROR);
      expect(button()).toBeUndefined();
      expect(text()).not.toContain(FAILED);
      expect(keys()).toHaveLength(0);
    });
  });

  describe('AC12: start over', () => {
    it('starts again at 48 after a pill click', async () => {
      searchFinds(150);
      await render(PEOPLE_URL);
      await click(loadMore());
      expect(keys()).toHaveLength(96);

      await click(pill('Featured'));

      expect(lastCall()).toEqual(
        expect.objectContaining({ type: 'featured', size: 48 }),
      );
      expect(lastCall().start || 0).toBe(0);
      expect(keys()).toEqual(people(1, 48).map((c) => c.key));
      expect(loadMore()).toBeTruthy();
    });

    it('starts again after Back to another search', async () => {
      searchFinds(150);
      await render(PEOPLE_URL);
      await click(loadMore());

      $location.url('/search-results.html?type=people&q=jones');
      await settle();

      expect(lastCall()).toEqual(expect.objectContaining({ keyword: 'jones' }));
      expect(lastCall().start || 0).toBe(0);
      expect(keys()).toHaveLength(48);
    });

    it('clears a failed batch when the list starts over', async () => {
      jest
        .spyOn(designationsService, 'productSearch')
        .mockReturnValueOnce(Observable.of(batch(150, 0, 48)))
        .mockReturnValueOnce(Observable.throw(new Error('gateway down')))
        .mockImplementation((params) =>
          Observable.of(batch(150, params.start || 0, params.size || 48)),
        );
      await render(PEOPLE_URL);
      await click(loadMore());
      expect(text()).toContain(FAILED);

      await click(pill('Featured'));

      expect(text()).not.toContain(FAILED);
      expect(norm(button().textContent)).toBe(LOAD_MORE);
    });

    it('brings the button back after the old list had ended', async () => {
      searchFinds(60);
      await render(PEOPLE_URL);
      await click(loadMore());
      expect(button()).toBeUndefined();

      await click(pill('Featured'));

      expect(keys()).toHaveLength(48);
      expect(loadMore()).toBeTruthy();
    });

    it('never shows a late answer from the old list', async () => {
      const answers = searchWaits();
      await render(PEOPLE_URL);
      reply(answers[0], batch(150, 0, 48));
      await settle();
      await click(loadMore());

      await click(pill('Featured'));
      const featured = answers[answers.length - 1];

      // The old list's second batch answers before the new first batch.
      answers[1].next(batch(150, 48, 48));
      await settle();
      expect(keys()).not.toContain(pad(49));

      reply(featured, { hits: [person(900)], found: 1, start: 0, next: null });
      await settle();

      expect(keys()).toEqual([pad(900)]);
      expect(button()).toBeUndefined();
      expect(liveText()).not.toMatch(/more results? loaded/);
    });
  });

  describe('AC13: fetch early', () => {
    let observers;
    const installObserver = () => {
      observers = [];
      window.IntersectionObserver = class {
        constructor(callback, options) {
          this.callback = callback;
          this.options = options;
          this.targets = [];
          observers.push(this);
        }
        observe(target) {
          this.targets.push(target);
        }
        unobserve(target) {
          this.targets = this.targets.filter((t) => t !== target);
        }
        disconnect() {
          this.targets = [];
        }
        takeRecords() {
          return [];
        }
      };
    };
    // Tell every observer watching something on the page (the button, or a
    // marker next to it) whether it is near the screen.
    const nearScreen = async (isIntersecting = true) => {
      observers
        .filter((o) => o.targets.some((t) => root.contains(t)))
        .forEach((o) =>
          o.callback(
            o.targets.map((target) => ({
              target,
              isIntersecting,
              intersectionRatio: isIntersecting ? 1 : 0,
            })),
            o,
          ),
        );
      await settle();
    };

    it('fetches the next batch once when the button nears the screen', async () => {
      installObserver();
      searchFinds(150);
      await render(PEOPLE_URL);
      expect(searchCalls()).toHaveLength(1);

      await nearScreen(false);
      expect(searchCalls()).toHaveLength(1);

      await nearScreen();
      await nearScreen();

      expect(searchCalls()).toHaveLength(2);
      expect(searchCalls()[1]).toEqual(
        expect.objectContaining({ start: 48, size: 48 }),
      );
      // Nothing shows until the click.
      expect(keys()).toHaveLength(48);
      expect(skeletons()).toHaveLength(0);
      expect(liveText()).not.toMatch(/more results? loaded/);
      expect(root.contains(document.activeElement)).toBe(false);
    });

    it('adds the early batch on click with no new request, then fetches the next one early', async () => {
      installObserver();
      searchFinds(150);
      await render(PEOPLE_URL);
      await nearScreen();

      await click(loadMore());

      expect(searchCalls()).toHaveLength(2);
      expect(keys()).toEqual(people(1, 96).map((c) => c.key));
      expect(liveText()).toContain('48 more results loaded');
      expect(focusedName()).toBe('Missionary 49');

      await nearScreen();
      expect(searchCalls()).toHaveLength(3);
      expect(searchCalls()[2]).toEqual(
        expect.objectContaining({ start: 96, size: 48 }),
      );
    });

    it('waits for an early batch still out, with skeletons', async () => {
      installObserver();
      const answers = searchWaits();
      await render(PEOPLE_URL);
      reply(answers[0], batch(150, 0, 48));
      await settle();
      await nearScreen();
      expect(answers).toHaveLength(2);

      await click(loadMore());
      expect(answers).toHaveLength(2);
      expect(skeletons()).toHaveLength(4);

      reply(answers[1], batch(150, 48, 48));
      await settle();
      expect(keys()).toHaveLength(96);
      expect(skeletons()).toHaveLength(0);
    });

    it('asks again on click when the early fetch failed', async () => {
      installObserver();
      jest
        .spyOn(designationsService, 'productSearch')
        .mockReturnValueOnce(Observable.of(batch(150, 0, 48)))
        .mockReturnValueOnce(Observable.throw(new Error('blip')))
        .mockImplementation((params) =>
          Observable.of(batch(150, params.start || 0, params.size || 48)),
        );
      await render(PEOPLE_URL);
      await nearScreen();
      expect(text()).not.toContain(FAILED);

      await click(loadMore());

      expect(searchCalls()).toHaveLength(3);
      expect(searchCalls()[2]).toEqual(expect.objectContaining({ start: 48 }));
      expect(keys()).toHaveLength(96);
      expect(text()).not.toContain(FAILED);
    });

    it('drops an early batch when the list starts over', async () => {
      installObserver();
      searchFinds(150);
      await render(PEOPLE_URL);
      await nearScreen();
      expect(searchCalls()).toHaveLength(2);

      await click(pill('Featured'));
      await click(loadMore());

      expect(lastCall()).toEqual(
        expect.objectContaining({ type: 'featured', start: 48, size: 48 }),
      );
    });

    it('fetches nothing early without IntersectionObserver', async () => {
      searchFinds(150);
      await render(PEOPLE_URL);
      await settle();

      expect(searchCalls()).toHaveLength(1);
    });
  });

  describe('AC14: lists that come in one piece', () => {
    it.each([
      ['Ministries', '/search-results.html?type=ministries'],
      ['All', '/search-results.html'],
    ])(
      '%s browsing hands out 48 at a time and adds the rest on click',
      async (_label, url) => {
        searchFinds(0);
        designationsService.ministriesList.mockReturnValue(
          Observable.of(ministries(60)),
        );
        await render(url);

        expect(keys()).toEqual(ministries(48).map((c) => c.key));
        await click(loadMore());
        expect(keys()).toEqual(ministries(60).map((c) => c.key));
        expect(button()).toBeUndefined();
        expect(designationsService.productSearch).not.toHaveBeenCalled();
      },
    );

    it('never shows the button for a short list', async () => {
      designationsService.ministriesList.mockReturnValue(
        Observable.of(ministries(21)),
      );
      await render('/search-results.html');

      expect(keys()).toHaveLength(21);
      expect(button()).toBeUndefined();
    });
  });

  describe('AC15: analytics unchanged', () => {
    it('sends one search event after the first batch, not on Load more', async () => {
      searchFinds(150);
      await render(PEOPLE_URL);

      expect(analytics.search).toHaveBeenCalledTimes(1);
      const [params, results] = analytics.search.mock.calls[0];
      expect(params).toEqual(
        expect.objectContaining({ keyword: 'smith', type: 'people' }),
      );
      expect(results).toEqual(expect.objectContaining({ found: 150 }));
      expect(results.hits).toHaveLength(48);

      await click(loadMore());
      expect(analytics.search).toHaveBeenCalledTimes(1);
    });
  });

  describe('AC17: translatable', () => {
    it('reads the count line from MORE_RESULTS_LOADED with the number as a value', async () => {
      searchFinds(120);
      await render(PEOPLE_URL);
      $translate.use('es');
      await settle();

      await click(loadMore());

      expect(liveText()).toContain('Se cargaron 48 resultados más');
      expect(liveText()).not.toContain('48 more results loaded');
    });
  });
});
