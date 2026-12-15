import angular from 'angular';
import { Observable } from 'rxjs/Observable';
import 'rxjs/add/observable/defer';
import 'rxjs/add/observable/from';

import commonModule from 'common/common.module';

import template from './loadMore.tpl.html';

const componentName = 'loadMore';

// One batch, unless the tab sets page-size (Joanna's Dec 10 design, EP-2295).
const PAGE_SIZE = 48;

// A card with no key can't be matched to another, or found in the grid.
const hasKey = (card) => card?.key !== null && card?.key !== undefined;

// Every list on the search page shows one batch of cards, then a Load more
// button that adds the next batch (EP-2327, contracts.md section 4). This
// does the paging: it asks the tab's loadPage for each batch, keeps the list
// with repeats dropped, and reports every change through onChange. The tab
// draws the cards; this draws only the button, its messages and a live
// region.
class LoadMoreController {
  /* @ngInject */
  constructor($scope, $element, $timeout, $window) {
    this.$scope = $scope;
    this.$element = $element;
    this.$timeout = $timeout;
    this.$window = $window;

    // Bumped on every start over (and on destroy), so an answer for an old
    // list is dropped even if it was already on its way.
    this.gen = 0;
    // Gives each "N more results loaded" line its own id, so the same words
    // twice in a row still reach screen readers.
    this.noteId = 0;
  }

  $onInit() {
    this.start();
  }

  $onChanges(changes) {
    if (changes.resetKey && !changes.resetKey.isFirstChange()) {
      this.start();
    }
  }

  // Fetch early: when the button comes within about one screen of the
  // viewport, ask for the next batch in the background. Browsers with no
  // IntersectionObserver just wait for the click.
  $postLink() {
    const Observer = this.$window.IntersectionObserver;
    if (!Observer) {
      return;
    }
    this.observer = new Observer(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          this.fetchEarly();
        }
      },
      { rootMargin: '100% 0px' },
    );
    this.observer.observe(this.$element[0]);
  }

  $onDestroy() {
    this.gen += 1;
    this.cancel();
    if (this.observer) {
      this.observer.disconnect();
    }
    this.$timeout.cancel(this.focusTimer);
  }

  // Drops the list and loads the first batch again.
  start() {
    this.gen += 1;
    this.cancel();
    this.cards = [];
    this.seen = new Set();
    this.found = null;
    this.next = null;
    this.done = false;
    this.loading = false;
    this.failed = false;
    // True once a batch of this list said there is more. Until then there is
    // nothing to draw, not even the live region.
    this.paged = false;
    this.notes = [];
    this.fetch(null, false);
  }

  cancel() {
    if (this.request) {
      this.request.unsubscribe();
      this.request = null;
    }
    if (this.early) {
      this.early.sub.unsubscribe();
      this.early = null;
    }
  }

  size() {
    return Number(this.pageSize) || PAGE_SIZE;
  }

  // One batch from the tab. Observable.from takes an Observable or a Promise.
  // defer turns a throw, or anything else loadPage returns, into a failed
  // batch, so the list never stays loading.
  load(cursor) {
    return Observable.defer(() =>
      Observable.from(this.loadPage({ cursor, size: this.size() })),
    );
  }

  // Wraps an answer handler: run it in a digest (a Promise answers outside
  // one), and only if the list hasn't started over since the request went out.
  whenCurrent(handler) {
    const gen = this.gen;
    return (value) =>
      this.$scope.$evalAsync(() => {
        if (gen === this.gen) {
          handler(value);
        }
      });
  }

  // A batch the visitor waits for: the first one, or one after a click.
  fetch(cursor, fromClick) {
    this.loading = true;
    this.failed = false;
    this.emit();
    this.request = this.load(cursor).subscribe(
      this.whenCurrent((answer) => this.show(answer, fromClick)),
      this.whenCurrent(() => this.fail()),
    );
  }

  // Adds a batch's new cards to the list.
  show(answer, fromClick) {
    const { hits, found, next } = answer || {};
    const fresh = [];
    (hits || []).forEach((card) => {
      // A card with no key is never a repeat.
      if (!hasKey(card)) {
        fresh.push(card);
      } else if (!this.seen.has(card.key)) {
        this.seen.add(card.key);
        fresh.push(card);
      }
    });

    this.cards = this.cards.concat(fresh);
    this.found = found ?? null;
    this.next = next ?? null;
    this.done = this.next === null;
    this.paged = this.paged || !this.done;
    this.loading = false;
    this.failed = false;
    this.request = null;
    if (fromClick) {
      if (fresh.length) {
        this.notes = [{ id: ++this.noteId, count: fresh.length }];
      }
      this.focusAfterClick(fresh);
    }
    this.emit();
    this.watchAgain();
  }

  fail() {
    this.loading = false;
    this.failed = true;
    this.request = null;
    this.emit();
  }

  // The button. A Retry after a failure is the same click.
  more() {
    if (this.loading || this.done || !this.cards.length) {
      return;
    }
    this.notes = [];

    const early = this.early;
    if (!early) {
      this.fetch(this.next, true);
      return;
    }
    if (early.answer) {
      this.early = null;
      this.show(early.answer, true);
    } else if (early.failed) {
      // The early fetch failed: ask once more before showing a failure.
      this.early = null;
      this.fetch(this.next, true);
    } else {
      // Still out: wait for it, with skeletons, and take it when it lands.
      early.waiting = true;
      this.loading = true;
      this.failed = false;
      this.emit();
    }
  }

  // Fetches the next batch in the background, once per batch. It shows
  // nothing until the click: no skeletons, no focus, no announcement.
  fetchEarly() {
    if (!this.showButton() || this.loading || this.failed || this.early) {
      return;
    }
    const early = { answer: null, failed: false, waiting: false };
    this.early = early;
    early.sub = this.load(this.next).subscribe(
      this.whenCurrent((answer) => {
        early.answer = answer;
        if (early.waiting) {
          this.early = null;
          this.show(answer, true);
        }
      }),
      this.whenCurrent(() => {
        early.failed = true;
        if (early.waiting) {
          this.early = null;
          this.fetch(this.next, true);
        }
      }),
    );
  }

  // Watch the button again once a batch is shown, so the next batch can be
  // fetched early too. observe() reports at once if it is already close.
  watchAgain() {
    if (this.observer && !this.done) {
      this.observer.unobserve(this.$element[0]);
      this.observer.observe(this.$element[0]);
    }
  }

  // After a click, focus goes to the first new card with a key (one with no
  // key can't be found in the grid). With none, it stays on the button,
  // unless the button is going away: then the last card takes it, so it
  // doesn't fall to the page.
  focusAfterClick(fresh) {
    let target = fresh.find(hasKey);
    if (!target && this.done) {
      target = this.cards.slice().reverse().find(hasKey);
    }
    if (target) {
      this.focus(target.key);
    }
  }

  // Moves focus to the first new card's name link once it is drawn. The
  // cards are in the tab's grids next to this element, each grid item marked
  // with data-card-key.
  focus(key) {
    this.$timeout.cancel(this.focusTimer);
    this.focusTimer = this.$timeout(
      () => {
        const container = this.$element[0].parentElement;
        const items = container
          ? Array.from(container.querySelectorAll('[data-card-key]'))
          : [];
        const item = items.find((el) => el.dataset.cardKey === String(key));
        item?.querySelector('a[href]')?.focus();
      },
      0,
      false,
    );
  }

  emit() {
    this.onChange({
      cards: this.cards.slice(),
      found: this.found,
      done: this.done,
      loading: this.loading,
      failed: this.failed,
    });
  }

  showButton() {
    return this.cards.length > 0 && !this.done;
  }

  showFailure() {
    return this.failed && this.cards.length > 0;
  }

  showCap() {
    return this.done && this.found > 10000;
  }

  // Only adds space around itself when something shows.
  hasParts() {
    return this.showButton() || this.showFailure() || this.showCap();
  }
}

export default angular
  .module(componentName, [commonModule.name])
  .component(componentName, {
    controller: LoadMoreController,
    templateUrl: template,
    bindings: {
      loadPage: '&',
      resetKey: '<',
      pageSize: '<',
      onChange: '&',
    },
  });
