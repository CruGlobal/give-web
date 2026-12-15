import angular from 'angular';
import 'angular-mocks';
import { Subject } from 'rxjs/Subject';

import module from './loadMore.component';

// Cards shaped like docs/search-redesign/contracts.md section 2, cut to what
// <load-more> and the test grid read.
const card = (n, group = 'a') => ({
  key: `K${n}`,
  facet: 'person',
  name: `Person ${n}`,
  designationNumber: String(n),
  path: `/p/${n}.html`,
  group,
});
const cards = (from, count) =>
  Array.from({ length: count }, (_, i) => card(from + i));
const batch = (from, count, found, next) => ({
  hits: cards(from, count),
  found,
  next,
});
const norm = (text) => (text || '').replace(/\s+/g, ' ').trim();

// The search page's grid, cut down: one item per card, marked with
// data-card-key, with the name link first.
const ONE_GRID = `
  <ul>
    <li ng-repeat="c in list.cards track by $index" data-card-key="{{ c.key }}">
      <a ng-href="{{ c.path }}">{{ c.name }}</a>
    </li>
  </ul>`;
// Two grids, the way Featured groups its cards (T15).
const TWO_GRIDS = `
  <ul ng-repeat="group in ['a', 'b']">
    <li
      ng-repeat="c in list.cards | filter: { group: group } track by $index"
      data-card-key="{{ c.key }}"
    >
      <a ng-href="{{ c.path }}">{{ c.name }}</a>
    </li>
  </ul>`;

describe('loadMore', () => {
  let $compile, $rootScope, $timeout, $translate;
  let scope, root, requests, observers, savedObserver;

  beforeEach(angular.mock.module(module.name));

  beforeEach(inject((_$compile_, _$rootScope_, _$timeout_, _$translate_) => {
    $compile = _$compile_;
    $rootScope = _$rootScope_;
    $timeout = _$timeout_;
    $translate = _$translate_;
  }));

  beforeEach(() => {
    // jsdom has no IntersectionObserver. Tests that need one add the fake below.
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

  // Acts like the browser's IntersectionObserver: it reports once soon after
  // it starts watching an element (deliver), and again whenever the test says
  // the element moved (nearScreen).
  const installObserver = (near = false) => {
    observers = [];
    window.IntersectionObserver = class {
      constructor(callback, options) {
        this.callback = callback;
        this.options = options;
        this.targets = [];
        this.queued = [];
        this.disconnected = false;
        observers.push(this);
      }
      observe(target) {
        this.targets.push(target);
        this.queued.push(target);
      }
      unobserve(target) {
        this.targets = this.targets.filter((t) => t !== target);
        this.queued = this.queued.filter((t) => t !== target);
      }
      disconnect() {
        this.targets = [];
        this.queued = [];
        this.disconnected = true;
      }
      report(targets, isIntersecting) {
        if (targets.length) {
          this.callback(
            targets.map((target) => ({ target, isIntersecting })),
            this,
          );
        }
      }
    };
    return {
      deliver: () => {
        observers.forEach((o) => {
          const queued = o.queued;
          o.queued = [];
          o.report(queued, near);
        });
        $rootScope.$digest();
      },
    };
  };
  const nearScreen = (isIntersecting = true) => {
    observers.forEach((o) => o.report(o.targets, isIntersecting));
    $rootScope.$digest();
  };

  // Mounts <load-more> next to a grid that draws what it reports. Every batch
  // it asks for waits until the test answers it, unless the test passes its
  // own loadPage.
  const mount = ({
    attrs = 'page-size="48"',
    grid = ONE_GRID,
    loadPage,
  } = {}) => {
    requests = [];
    scope = $rootScope.$new();
    scope.resetKey = 1;
    scope.changes = [];
    scope.loadPage = jest.fn(
      loadPage ||
        ((cursor, size) => {
          const answer = new Subject();
          requests.push({ cursor, size, answer });
          return answer;
        }),
    );
    scope.onList = (list, found, done, loading, failed) => {
      scope.list = { cards: list, found, done, loading, failed };
      scope.changes.push(scope.list);
    };
    const element = $compile(
      `<div>${grid}
        <load-more
          load-page="loadPage(cursor, size)"
          reset-key="resetKey"
          ${attrs}
          on-change="onList(cards, found, done, loading, failed)"
        ></load-more>
      </div>`,
    )(scope);
    root = element[0];
    document.body.appendChild(root);
    $rootScope.$digest();
  };

  const answer = (i, value) => {
    requests[i].answer.next(value);
    requests[i].answer.complete();
    $rootScope.$digest();
  };
  const fail = (i) => {
    requests[i].answer.error(new Error('down'));
    $rootScope.$digest();
  };
  const loadMore = () => root.querySelector('load-more');
  const button = () => root.querySelector('load-more button');
  const click = () => button().click();
  const live = () => root.querySelector('load-more [aria-live="polite"]');
  const keys = () => scope.list.cards.map((c) => c.key);
  const link = (key) => root.querySelector(`[data-card-key="${key}"] a[href]`);
  // Runs the focus move, if one is waiting.
  const flushFocus = () => {
    try {
      $timeout.flush();
    } catch (e) {
      if (!/No deferred tasks/.test(e.message)) {
        throw e;
      }
    }
  };

  describe('batches', () => {
    it('asks for each batch with the page-size it is given', () => {
      mount({ attrs: 'page-size="12"' });
      expect(requests[0]).toEqual(
        expect.objectContaining({ cursor: null, size: 12 }),
      );

      answer(0, batch(1, 12, 30, 12));
      click();

      expect(requests[1]).toEqual(
        expect.objectContaining({ cursor: 12, size: 12 }),
      );
    });

    it.each([
      ['missing', ''],
      ['0', 'page-size="0"'],
      ['not a number', `page-size="'abc'"`],
    ])('asks for 48 per batch when page-size is %s', (_, attrs) => {
      mount({ attrs });
      expect(requests[0]).toEqual(
        expect.objectContaining({ cursor: null, size: 48 }),
      );

      answer(0, batch(1, 48, 100, 48));
      click();

      expect(requests[1]).toEqual(
        expect.objectContaining({ cursor: 48, size: 48 }),
      );
    });

    it('loads once on start, not again for the first reset-key', () => {
      mount();
      $rootScope.$digest();

      expect(requests).toHaveLength(1);
    });

    it('reports found as null until the first batch answers', () => {
      mount();

      expect(scope.changes[0]).toEqual({
        cards: [],
        found: null,
        done: false,
        loading: true,
        failed: false,
      });
    });

    it('keeps a card with no key, since it cannot be matched to another', () => {
      mount();
      const loose = { name: 'No key 1' };
      const looser = { name: 'No key 2' };
      answer(0, { hits: [card(1), loose], found: 4, next: 2 });
      click();
      answer(1, { hits: [looser, card(1)], found: 4, next: null });

      expect(scope.list.cards).toEqual([card(1), loose, looser]);
    });

    it('drops a repeat inside one batch too', () => {
      mount();
      answer(0, { hits: [card(1), card(2), card(1)], found: 3, next: null });

      expect(keys()).toEqual(['K1', 'K2']);
    });
  });

  describe('what it draws', () => {
    it('draws nothing, not even its live region, when the first batch is everything', () => {
      mount();
      answer(0, batch(1, 20, 20, null));

      expect(live()).toBeNull();
      expect(button()).toBeNull();
      expect(norm(loadMore().textContent)).toEqual('');
    });

    it('draws an empty live region as soon as a batch says there is more', () => {
      mount();
      answer(0, batch(1, 48, 100, 48));

      expect(live()).not.toBeNull();
      expect(norm(live().textContent)).toEqual('');
    });

    it('adds its spacing only while the button, the failure line or the 10,000 line shows', () => {
      const spaced = () =>
        Boolean(root.querySelector('load-more .give-search__more--active'));

      mount();
      answer(0, batch(1, 48, 60, 48));
      expect(spaced()).toBe(true);

      click();
      answer(1, batch(49, 12, 60, null));
      expect(button()).toBeNull();
      expect(live()).not.toBeNull();
      expect(spaced()).toBe(false);

      scope.resetKey = 2;
      $rootScope.$digest();
      answer(2, batch(1, 48, 20000, 48));
      click();
      answer(3, batch(49, 48, 20000, null));
      expect(norm(loadMore().textContent)).toContain(
        'Showing the first 10,000 results. Try a more exact search.',
      );
      expect(spaced()).toBe(true);
    });

    it('is a plain button that never submits a form', () => {
      mount();
      answer(0, batch(1, 48, 100, 48));

      expect(button().type).toEqual('button');
    });
  });

  describe('announcements and failures', () => {
    it('announces an early batch with a new line, even when the count is the same as last time', () => {
      const observer = installObserver();
      mount();
      observer.deliver();
      answer(0, batch(1, 48, 200, 48));
      observer.deliver();

      nearScreen();
      answer(1, batch(49, 48, 200, 96));
      click();
      const firstLine = live().querySelector('span');
      expect(norm(firstLine.textContent)).toEqual('48 more results loaded');

      observer.deliver();
      nearScreen();
      answer(2, batch(97, 48, 200, 144));
      click();
      const secondLine = live().querySelector('span');

      expect(requests).toHaveLength(3);
      expect(norm(live().textContent)).toEqual('48 more results loaded');
      expect(secondLine).not.toBe(firstLine);
    });

    it('translates the line for one card too', () => {
      mount();
      $translate.use('es');
      answer(0, batch(1, 48, 49, 48));
      click();
      answer(1, batch(49, 1, 49, null));

      expect(norm(live().textContent)).toEqual('Se cargó 1 resultado más');
    });

    it('translates the Retry label too', () => {
      mount();
      $translate.use('es');
      answer(0, batch(1, 48, 100, 48));
      click();
      fail(1);

      expect(norm(button().textContent)).toEqual('Procesar de nuevo');
    });

    it('clears the failure while a Retry is out, so a second failure is announced again', () => {
      const failure = () =>
        [...live().querySelectorAll('p')].find(
          (p) => norm(p.textContent) === "We couldn't load more results.",
        );
      mount();
      answer(0, batch(1, 48, 100, 48));
      click();
      fail(1);
      const firstFailure = failure();
      expect(firstFailure).toBeTruthy();
      expect(norm(button().textContent)).toEqual('Retry');

      click();
      expect(failure()).toBeUndefined();
      expect(norm(button().textContent)).toEqual('Load more');
      expect(button().getAttribute('aria-disabled')).toEqual('true');

      fail(2);
      expect(requests[2].cursor).toEqual(48);
      expect(failure()).toBeTruthy();
      expect(failure()).not.toBe(firstFailure);
      expect(norm(button().textContent)).toEqual('Retry');
    });

    it('fails the first batch, like any failed request, when load-page returns neither an Observable nor a Promise', () => {
      mount({ loadPage: () => undefined });

      expect(scope.list).toEqual({
        cards: [],
        found: null,
        done: false,
        loading: false,
        failed: true,
      });
      expect(norm(loadMore().textContent)).toEqual('');
    });

    it('fails a later batch, with Retry for the same cursor, when load-page throws', () => {
      mount();
      answer(0, batch(1, 48, 100, 48));
      scope.loadPage.mockImplementationOnce(() => {
        throw new Error('down');
      });
      click();

      expect(scope.list.loading).toBe(false);
      expect(scope.list.failed).toBe(true);
      expect(norm(live().textContent)).toEqual(
        "We couldn't load more results.",
      );
      expect(norm(button().textContent)).toEqual('Retry');

      click();
      expect(requests[1].cursor).toEqual(48);
    });
  });

  describe('fetching early', () => {
    it('watches its own element, out to about one screen', () => {
      installObserver();
      mount();

      expect(observers).toHaveLength(1);
      expect(observers[0].targets).toEqual([loadMore()]);
      expect(observers[0].options).toEqual({ rootMargin: '100% 0px' });
    });

    it('does not fetch early while the first batch is out or once the list is done', () => {
      installObserver();
      mount();
      nearScreen();
      expect(requests).toHaveLength(1);

      answer(0, batch(1, 20, 20, null));
      nearScreen();

      expect(requests).toHaveLength(1);
    });

    it('does not fetch early after a failed batch, only on Retry', () => {
      installObserver();
      mount();
      answer(0, batch(1, 48, 100, 48));
      click();
      fail(1);

      nearScreen();
      expect(requests).toHaveLength(2);

      click();
      expect(requests).toHaveLength(3);
      expect(requests[2].cursor).toEqual(48);
    });

    it('watches again after each batch, so the next one is fetched early while the button stays near', () => {
      const observer = installObserver(true);
      mount();
      observer.deliver();
      expect(requests).toHaveLength(1);

      answer(0, batch(1, 48, 200, 48));
      observer.deliver();
      expect(requests).toHaveLength(2);
      expect(requests[1].cursor).toEqual(48);

      answer(1, batch(49, 48, 200, 96));
      click();
      observer.deliver();

      expect(requests).toHaveLength(3);
      expect(requests[2].cursor).toEqual(96);
    });

    it('asks again for the same cursor when an early batch fails after the click', () => {
      installObserver();
      mount();
      answer(0, batch(1, 48, 100, 48));
      nearScreen();
      click();
      expect(requests).toHaveLength(2);
      expect(button().getAttribute('aria-disabled')).toEqual('true');

      fail(1);
      expect(requests).toHaveLength(3);
      expect(requests[2].cursor).toEqual(48);
      expect(scope.list.loading).toBe(true);
      expect(scope.list.failed).toBe(false);

      answer(2, batch(49, 48, 100, 96));
      $timeout.flush();
      expect(keys()).toHaveLength(96);
      expect(document.activeElement).toBe(link('K49'));
    });
  });

  describe('focus', () => {
    it('moves to the first new card in whichever grid it lands in', () => {
      mount({ grid: TWO_GRIDS });
      answer(0, {
        hits: [card(1, 'a'), card(2, 'a'), card(3, 'b')],
        found: 5,
        next: 3,
      });
      button().focus();
      click();
      // The first new card joins the first group, away from <load-more>.
      answer(1, { hits: [card(4, 'a'), card(5, 'b')], found: 5, next: null });
      $timeout.flush();

      expect(document.activeElement).toBe(link('K4'));
      expect(link('K4').closest('ul')).toBe(root.querySelector('ul'));
    });

    it('moves to the last card when the last batch adds nothing new, since the button goes away', () => {
      mount();
      answer(0, batch(1, 48, 100, 48));
      button().focus();
      click();
      answer(1, batch(1, 48, 100, null));
      flushFocus();

      expect(button()).toBeNull();
      expect(document.activeElement).toBe(link('K48'));
      expect(norm(live().textContent)).toEqual('');
    });

    it('skips a new card with no key and moves to the first new card that has one', () => {
      mount();
      answer(0, batch(1, 48, 100, 48));
      button().focus();
      click();
      answer(1, { hits: [{ name: 'No key' }, card(49)], found: 100, next: 96 });
      flushFocus();

      expect(document.activeElement).toBe(link('K49'));
    });

    it('moves to the last card with a key when the last batch adds only cards with none', () => {
      mount();
      answer(0, batch(1, 48, 50, 48));
      button().focus();
      click();
      answer(1, {
        hits: [{ name: 'No key 1' }, { name: 'No key 2' }],
        found: 50,
        next: null,
      });
      flushFocus();

      expect(button()).toBeNull();
      expect(document.activeElement).toBe(link('K48'));
    });
  });

  describe('$onDestroy', () => {
    it('stops everything: requests, the observer, late answers and focus', () => {
      installObserver();
      mount();
      answer(0, batch(1, 48, 200, 48));
      button().focus();
      click();
      answer(1, batch(49, 48, 200, 96));
      nearScreen();
      expect(requests).toHaveLength(3);
      const changes = scope.changes.length;

      scope.$destroy();
      expect(requests[2].answer.observers).toHaveLength(0);
      requests[2].answer.next(batch(97, 48, 200, 144));
      $rootScope.$digest();
      try {
        $timeout.flush();
      } catch (e) {
        if (!/No deferred tasks/.test(e.message)) {
          throw e;
        }
      }

      expect(observers[0].disconnected).toBe(true);
      expect(document.activeElement).not.toBe(link('K49'));
      expect(scope.changes).toHaveLength(changes);
    });

    it('drops an answer that landed just before it was removed', () => {
      mount();
      answer(0, batch(1, 48, 200, 48));
      click();
      const changes = scope.changes.length;

      // The answer is in, but Angular hasn't applied it yet.
      requests[1].answer.next(batch(49, 48, 200, 96));
      scope.$destroy();
      $rootScope.$digest();

      expect(scope.changes).toHaveLength(changes);
      expect(keys()).toHaveLength(48);
    });
  });
});
