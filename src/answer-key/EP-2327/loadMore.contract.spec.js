// Answer-key tests for EP-2327 (T26): the <load-more> contract that Lane 3's
// tabs and the random set (T18) build on. The spec fixes the element name, its
// folder and its bindings, so these tests use them. Everything else is
// checked through what the component does: the calls it makes to load-page and
// on-change, and the button and text it draws.
import angular from 'angular';
import 'angular-mocks';
import { Observable } from 'rxjs/Observable';
import { Subject } from 'rxjs/Subject';
import 'rxjs/add/observable/of';
import 'rxjs/add/observable/throw';

import loadMoreModule from 'app/searchResults/loadMore/loadMore.component';

const card = (n) => ({
  key: `K${n}`,
  facet: 'person',
  name: `Person ${n}`,
  designationNumber: String(n),
  path: `/p/${n}.html`,
});
const cards = (from, count) =>
  Array.from({ length: count }, (_, i) => card(from + i));
const norm = (text) => (text || '').replace(/\s+/g, ' ').trim();

describe('EP-2327 answer key: the <load-more> contract', () => {
  let $compile, $rootScope, $timeout;
  let scope, root, savedObserver;

  beforeEach(angular.mock.module(loadMoreModule.name));

  beforeEach(inject((_$compile_, _$rootScope_, _$timeout_) => {
    $compile = _$compile_;
    $rootScope = _$rootScope_;
    $timeout = _$timeout_;
  }));

  beforeEach(() => {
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
      await new Promise((resolve) =>
        window.requestAnimationFrame
          ? window.requestAnimationFrame(() => resolve())
          : setTimeout(resolve, 16),
      );
    }
    $rootScope.$digest();
  };

  // Mounts <load-more> with a parent scope that records every on-change.
  const mount = async (loadPage, attrs = 'page-size="48"') => {
    scope = $rootScope.$new();
    scope.key = 'first';
    scope.changes = [];
    scope.loadPage = jest.fn(loadPage);
    scope.onList = (list) => scope.changes.push(list);
    const element = $compile(
      `<div><load-more load-page="loadPage(cursor, size)" reset-key="key" ${attrs}
        on-change="onList({ cards: cards, found: found, done: done, loading: loading, failed: failed })"></load-more></div>`,
    )(scope);
    root = element[0];
    document.body.appendChild(root);
    await settle();
  };
  const last = () => scope.changes[scope.changes.length - 1];
  const button = () =>
    [...root.querySelectorAll('button')].find((b) =>
      ['Load more', 'Retry'].includes(norm(b.textContent)),
    );

  it('asks for the first batch with a null cursor and the page size', async () => {
    await mount(() =>
      Observable.of({ hits: cards(1, 48), found: 100, next: 48 }),
    );

    expect(scope.loadPage).toHaveBeenCalledTimes(1);
    expect(scope.loadPage).toHaveBeenCalledWith(null, 48);
  });

  it('defaults the page size to 48', async () => {
    await mount(
      () => Observable.of({ hits: cards(1, 48), found: 100, next: 48 }),
      '',
    );

    expect(scope.loadPage).toHaveBeenCalledWith(null, 48);
  });

  it('reports loading, then the cards, total and whether it is done', async () => {
    const answer = new Subject();
    await mount(() => answer);

    expect(last()).toEqual(
      expect.objectContaining({ loading: true, failed: false, done: false }),
    );
    expect(last().cards).toEqual([]);
    expect(last().found).toBeNull();

    answer.next({ hits: cards(1, 48), found: 100, next: 48 });
    answer.complete();
    await settle();

    expect(last()).toEqual(
      expect.objectContaining({
        found: 100,
        done: false,
        loading: false,
        failed: false,
      }),
    );
    expect(last().cards.map((c) => c.key)).toEqual(
      cards(1, 48).map((c) => c.key),
    );
  });

  it('passes the last next back as the cursor, untouched', async () => {
    const pages = {
      null: { hits: cards(1, 2), found: 4, next: 'abc:123' },
      'abc:123': { hits: cards(3, 2), found: 4, next: null },
    };
    await mount((cursor) => Observable.of(pages[String(cursor)]));

    button().click();
    await settle();

    expect(scope.loadPage).toHaveBeenLastCalledWith('abc:123', 48);
    expect(last().cards.map((c) => c.key)).toEqual(['K1', 'K2', 'K3', 'K4']);
    expect(last().done).toBe(true);
    expect(button()).toBeUndefined();
  });

  it('accepts a Promise from load-page', async () => {
    await mount((cursor) =>
      Promise.resolve(
        cursor === null
          ? { hits: cards(1, 48), found: 60, next: 48 }
          : { hits: cards(49, 12), found: 60, next: null },
      ),
    );
    expect(last().cards).toHaveLength(48);

    button().click();
    await settle();

    expect(last().cards).toHaveLength(60);
    expect(last().done).toBe(true);
  });

  it('drops repeats by key', async () => {
    await mount((cursor) =>
      Observable.of(
        cursor === null
          ? { hits: cards(1, 3), found: 6, next: 3 }
          : { hits: [card(2), card(3), card(4)], found: 6, next: null },
      ),
    );
    button().click();
    await settle();

    expect(last().cards.map((c) => c.key)).toEqual(['K1', 'K2', 'K3', 'K4']);
  });

  it('reports a failed first batch with no button', async () => {
    await mount(() => Observable.throw(new Error('down')));

    expect(last()).toEqual(
      expect.objectContaining({ failed: true, loading: false }),
    );
    expect(last().cards).toEqual([]);
    expect(button()).toBeUndefined();
  });

  it('starts over when reset-key changes and ignores the old answer', async () => {
    const answers = [];
    await mount(() => {
      const s = new Subject();
      answers.push(s);
      return s;
    });
    answers[0].next({ hits: cards(1, 48), found: 100, next: 48 });
    answers[0].complete();
    await settle();

    button().click();
    await settle();
    expect(answers).toHaveLength(2);

    scope.key = 'second';
    await settle();

    expect(scope.loadPage).toHaveBeenLastCalledWith(null, 48);
    expect(last()).toEqual(
      expect.objectContaining({
        found: null,
        loading: true,
        failed: false,
        done: false,
      }),
    );
    expect(last().cards).toEqual([]);
    expect(answers).toHaveLength(3);
    answers[2].next({ hits: cards(500, 2), found: 2, next: null });
    answers[2].complete();
    await settle();

    answers[1].next({ hits: cards(49, 48), found: 100, next: 96 });
    await settle();

    expect(last().cards.map((c) => c.key)).toEqual(['K500', 'K501']);
    expect(last().done).toBe(true);
  });
});
