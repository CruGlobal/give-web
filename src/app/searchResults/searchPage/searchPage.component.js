import angular from 'angular';
import includes from 'lodash/includes';
import 'rxjs/add/operator/map';
import 'rxjs/add/operator/do';

import commonModule from 'common/common.module';
import designationsService from 'common/services/api/designations.service';
import analyticsFactory from 'app/analytics/analytics.factory';
import designationGrid from '../designationGrid/designationGrid.component';
import searchTrust from '../searchTrust/searchTrust.component';
import featuredGroups from '../featuredGroups/featuredGroups.component';
import loadMore from '../loadMore/loadMore.component';
import { pageOf } from '../loadMore/pageOf';
import { ministryOrder } from '../ministryOrder/ministryOrder';

import template from './searchPage.tpl.html';

const componentName = 'searchPage';

// In the design's order. `type` is the value kept in the page address;
// All Giving Opportunities has none. `label` is the pill, and the rest are
// the header words for the tab: breadcrumb, title (h1), search box hint and
// results heading (h2). `none`, `tip` and `browse` are the tab's No results
// screen: its heading, the tip after "No results for “term.”" and the Browse
// button (Joanna's Dec 10 design, EP-2323).
export const TABS = [
  {
    type: undefined,
    label: 'All Giving Opportunities',
    crumb: 'Search Giving Opportunities',
    title: 'Search Giving Opportunities',
    hint: 'Search by missionary, ministry, or designation number',
    heading: 'All Giving Opportunities',
    none: 'No giving opportunities found',
    tip: 'Check the spelling or try a different name or designation number.',
    browse: 'Browse giving opportunities',
  },
  {
    type: 'people',
    label: 'Missionaries',
    crumb: 'Give to Missionaries',
    title: 'Give to Missionaries',
    hint: 'Search missionaries by first or last name',
    heading: 'Missionaries',
    none: 'No missionaries found',
    tip: 'Check the spelling or try searching by first or last name only.',
    browse: 'Browse missionaries',
  },
  {
    type: 'ministries',
    label: 'Ministries',
    crumb: 'Give to Ministries',
    title: 'Give to Ministries',
    hint: 'Search ministries',
    heading: 'Ministries',
    none: 'No ministries found',
    tip: 'Check the spelling or try a shorter ministry name.',
    browse: 'Browse ministries',
  },
  {
    type: 'featured',
    label: 'Featured',
    crumb: 'Featured Giving Opportunities',
    title: 'Give to Featured Opportunities',
    hint: 'Search featured giving opportunities',
    heading: 'Featured Giving Opportunities',
    none: 'No featured opportunities found',
    tip: 'Check the spelling or try a different search term.',
    browse: 'Browse featured opportunities',
  },
];
const TYPES = ['people', 'ministries', 'featured'];
// Skeleton cards while the first batch of a list loads: two rows on the
// widest grid (EP-2323).
const FIRST_SKELETONS = 8;
// Skeleton cards at the end of the grid while a Load more batch loads: one
// row on the widest grid.
const MORE_SKELETONS = 4;

// The Featured tab's switch (EP-2237), By date first.
export const FEATURED_GROUPINGS = [
  { value: 'date', label: 'By date' },
  { value: 'ministry', label: 'By ministry' },
];

// A query value as a trimmed string, or undefined. Repeated params
// (?q=a&q=b) use the first one; bare params (?q) count as empty.
function cleanParam(value) {
  const first = Array.isArray(value) ? value[0] : value;
  if (typeof first !== 'string') {
    return undefined;
  }
  return first.trim() || undefined;
}

// What the page should show for a given address.
export function paramsFromLocation(search) {
  const firstName = cleanParam(search.fName);
  const lastName = cleanParam(search.lName);
  const type = cleanParam(search.type);
  return {
    keyword: cleanParam(search.q),
    first_name: firstName,
    last_name: lastName,
    // Old name-search links always meant Missionaries, even without a type.
    type:
      firstName || lastName
        ? 'people'
        : includes(TYPES, type)
          ? type
          : undefined,
  };
}

function sameParams(a, b) {
  return (
    a.keyword === b.keyword &&
    a.first_name === b.first_name &&
    a.last_name === b.last_name &&
    a.type === b.type
  );
}

class SearchPageController {
  /* @ngInject */
  constructor(
    $scope,
    $location,
    $log,
    $document,
    $timeout,
    designationsService,
    analyticsFactory,
  ) {
    this.$scope = $scope;
    this.$location = $location;
    this.$log = $log;
    this.$document = $document;
    this.$timeout = $timeout;
    this.designationsService = designationsService;
    this.analyticsFactory = analyticsFactory;

    this.tabs = TABS;
    this.featuredGroupings = FEATURED_GROUPINGS;
    // Kept until the page reloads, across searches and tab changes, as today.
    this.featuredGroupBy = FEATURED_GROUPINGS[0].value;
    this.searchParams = {};
    this.term = '';
    // The term the current list was searched with. `term` follows the box as
    // the visitor types; this one changes only with a new search.
    this.searchedTerm = '';
    // The first load's skeleton grid has no cards, only placeholders.
    this.noCards = [];
    this.firstSkeletons = FIRST_SKELETONS;
    // The page this is mounted on. Back and forward only apply while the
    // address stays on it, and the ministries list is read for it.
    this.pagePath = $location.path();
  }

  $onInit() {
    // Read the address as given. Never rewrite it on load, so old links stay
    // exactly as they were shared.
    this.setParams(paramsFromLocation(this.$location.search()));
    this.runSearch();

    // In-place searches change the address without reloading, so $onInit runs
    // only once. Back and forward come through here.
    this.$scope.$on('$locationChangeSuccess', () => this.syncFromLocation());
    this.analyticsFactory.pageLoaded();
  }

  $onDestroy() {
    this.$timeout.cancel(this.focusTimer);
  }

  setParams(params) {
    this.searchParams = params;
    // The header follows the tab.
    this.tab = TABS.find((tab) => tab.type === params.type) || TABS[0];
    // The box shows the term, or else the names from an old name link.
    this.term =
      params.keyword ||
      [params.first_name, params.last_name].filter(Boolean).join(' ');
    this.searchedTerm = this.term;
  }

  isCurrent(tab) {
    return tab.type === this.searchParams.type;
  }

  hasQuery() {
    const { keyword, first_name, last_name } = this.searchParams;
    return Boolean(keyword || first_name || last_name);
  }

  // The results heading shows on every tab except Missionaries with no
  // query, where the intro text sits instead. The No results and error
  // screens bring their own heading, so it hides behind them.
  showHeading() {
    if (this.showScreen()) {
      return false;
    }
    return this.searchParams.type !== 'people' || this.hasQuery();
  }

  // The No results or error screen is up (EP-2323). It takes the place of
  // the heading and the cards, and the page drops the space around it so it
  // sits right between the header band and the trust band, as in the design.
  showScreen() {
    return this.isEmpty() || Boolean(this.searchError);
  }

  // The list answered with no cards: the No results screen (EP-2323).
  isEmpty() {
    return (
      !this.loading &&
      !this.searchError &&
      Array.isArray(this.results) &&
      this.results.length === 0
    );
  }

  // "N results" shows only once a search has answered with hits. Never while
  // browsing, loading or after an error, and never on Featured.
  showCount() {
    if (!this.hasQuery() || this.searchParams.type === 'featured') {
      return false;
    }
    return !this.loading && !this.searchError && this.found >= 1;
  }

  // The Featured tab groups its cards, so it shows the switch and the groups
  // in place of the single grid.
  isFeatured() {
    return this.searchParams.type === 'featured';
  }

  // Regroups what is already loaded. No new request.
  setFeaturedGroupBy(value) {
    this.featuredGroupBy = value;
  }

  // Search box submit: search the typed term on the current tab.
  submitSearch() {
    this.setParams({
      keyword: (this.term || '').trim() || undefined,
      first_name: undefined,
      last_name: undefined,
      type: this.searchParams.type,
    });
    this.updateLocation();
    this.runSearch();
  }

  // Tab click: clear the term and show that tab's normal list.
  selectTab(type) {
    if (type === this.searchParams.type && !this.hasQuery()) {
      return;
    }
    this.setParams({
      keyword: undefined,
      first_name: undefined,
      last_name: undefined,
      type,
    });
    this.updateLocation();
    this.runSearch();
  }

  // The No results screen's Browse button: clear the search and show this
  // tab's normal list, as a tab click does, then put the visitor back in the
  // search box to try again (Joanna's prototype).
  browse() {
    this.selectTab(this.searchParams.type);
    this.focusLater(() => this.$document[0].getElementById('give-search-term'));
  }

  // The error screen's Retry button: ask for the same list again. Focus goes
  // to the results heading, since the button goes away while it loads.
  retry() {
    this.startList();
    this.retrying = true;
    this.focusLater(() =>
      this.$document[0].querySelector('.give-search__heading'),
    );
  }

  // The retried list failed again, so the heading that took focus is gone.
  // Give focus back to Retry, unless the visitor has moved it elsewhere.
  refocusRetry() {
    this.focusLater(() => {
      const page = this.$document[0];
      const active = page.activeElement;
      return !active || active === page.body
        ? page.querySelector('.give-search__state-button')
        : null;
    });
  }

  // Moves focus once the change is drawn. `find` runs then, so it sees the
  // new page.
  focusLater(find) {
    this.$timeout.cancel(this.focusTimer);
    this.focusTimer = this.$timeout(() => find()?.focus(), 0, false);
  }

  // Keep the tab and term in the address, so back, forward and shared links
  // work. Null values are dropped, which also clears old fName and lName.
  updateLocation() {
    this.$location.search({
      type: this.searchParams.type || null,
      q: this.searchParams.keyword || null,
    });
  }

  // Back and forward: show what the address says, if it changed.
  syncFromLocation() {
    // Leaving the page fires this before the scope is destroyed. Ignore it so
    // we don't wipe the state or send a stray request.
    if (this.$location.path() !== this.pagePath) {
      return;
    }
    const params = paramsFromLocation(this.$location.search());
    if (sameParams(params, this.searchParams)) {
      return;
    }
    this.setParams(params);
    this.runSearch();
  }

  // A new search, tab or address: start the list over, and count a search
  // on a tab as a filter.
  runSearch() {
    this.startList();
    if (this.listMode === 'search' && this.searchParams.type) {
      this.analyticsFactory.setEvent('search filter');
    }
  }

  // Starts the list over for the current params. <load-more> then asks for
  // its batches through loadPage and reports them through onList, and it
  // drops any answer for the old list (EP-2327).
  startList() {
    this.searchError = false;
    // Set by Retry for its own list only.
    this.retrying = false;
    this.results = null;
    // Total hits for the current search, for the count. Null when no search
    // has answered (ministries list, intro text, loading or error).
    this.found = null;
    this.moreSkeletons = 0;

    const type = this.searchParams.type;
    if (!this.hasQuery() && type === 'people') {
      // Missionaries with no search shows the intro text (random set is T18).
      this.listMode = null;
    } else if (!this.hasQuery() && this.mayHaveMinistries()) {
      this.listMode = 'ministries';
    } else {
      this.listMode = 'search';
    }
    this.loading = this.listMode !== null;
    // A new key tells <load-more> to start over.
    this.resetKey = (this.resetKey || 0) + 1;
  }

  // All and Ministries can show ministries, which take their summary and
  // photo from this page's ministries list.
  mayHaveMinistries() {
    const type = this.searchParams.type;
    return type === undefined || type === 'ministries';
  }

  // One batch of the current list, for <load-more>. `cursor` is null for the
  // first batch, then the `next` of the batch before.
  loadPage(cursor, size) {
    const start = cursor || 0;
    const pagePath = this.pagePath.replace(/\.html$/, '');

    if (this.listMode === 'ministries') {
      // The list comes in one piece, so sort it, then hand it out a batch at
      // a time. All keeps the AEM order until T16 sets its own (EP-2236).
      const sort = this.searchParams.type === 'ministries';
      return this.designationsService
        .ministriesList(pagePath)
        .map((results) =>
          pageOf(sort ? ministryOrder(results) : results, cursor, size),
        )
        .do(null, (error) =>
          this.$log.error('Error loading ministries list', error),
        );
    }

    // The params this request was sent with, for the analytics call.
    const params = { ...this.searchParams };
    const query = this.mayHaveMinistries() ? { ...params, pagePath } : params;
    return this.designationsService.productSearch({ ...query, start, size }).do(
      (results) => {
        // One search event per search, after its first batch.
        if (cursor === null) {
          this.analyticsFactory.search(params, results);
        }
      },
      (error) => this.$log.error('Error loading search results', error),
    );
  }

  // What <load-more> reports: every card so far, the total, and whether a
  // batch is out or failed. The first batch shows the skeleton grid while it
  // loads and the error screen if it fails (EP-2323); a later one shows a
  // row of skeletons, and its failure is handled by <load-more>.
  onList(cards, found, loading, failed) {
    if (!cards.length && loading) {
      this.results = null;
      this.loading = true;
      return;
    }
    if (!cards.length && failed) {
      this.results = null;
      this.found = null;
      this.searchError = true;
      this.loading = false;
      if (this.retrying) {
        this.retrying = false;
        this.refocusRetry();
      }
      return;
    }
    this.retrying = false;
    this.results = cards;
    // The count is only for searches, as before.
    this.found = this.listMode === 'search' ? found : null;
    this.searchError = false;
    this.loading = false;
    this.moreSkeletons = loading ? MORE_SKELETONS : 0;
  }
}

export default angular
  .module(componentName, [
    commonModule.name,
    'environment',
    designationsService.name,
    analyticsFactory.name,
    designationGrid.name,
    featuredGroups.name,
    searchTrust.name,
    loadMore.name,
  ])
  .component(componentName, {
    controller: SearchPageController,
    templateUrl: template,
  });
