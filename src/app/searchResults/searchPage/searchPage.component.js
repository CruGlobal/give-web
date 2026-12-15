import angular from 'angular';
import includes from 'lodash/includes';

import commonModule from 'common/common.module';
import designationsService from 'common/services/api/designations.service';
import analyticsFactory from 'app/analytics/analytics.factory';
import designationGrid from '../designationGrid/designationGrid.component';
import searchTrust from '../searchTrust/searchTrust.component';
import featuredGroups from '../featuredGroups/featuredGroups.component';
import { ministryOrder } from '../ministryOrder/ministryOrder';

import template from './searchPage.tpl.html';

const componentName = 'searchPage';

// In the design's order. `type` is the value kept in the page address;
// All Giving Opportunities has none. `label` is the pill, and the rest are
// the header words for the tab: breadcrumb, title (h1), search box hint and
// results heading (h2).
export const TABS = [
  {
    type: undefined,
    label: 'All Giving Opportunities',
    crumb: 'Search Giving Opportunities',
    title: 'Search Giving Opportunities',
    hint: 'Search by missionary, ministry, or designation number',
    heading: 'All Giving Opportunities',
  },
  {
    type: 'people',
    label: 'Missionaries',
    crumb: 'Give to Missionaries',
    title: 'Give to Missionaries',
    hint: 'Search missionaries by first or last name',
    heading: 'Missionaries',
  },
  {
    type: 'ministries',
    label: 'Ministries',
    crumb: 'Give to Ministries',
    title: 'Give to Ministries',
    hint: 'Search ministries',
    heading: 'Ministries',
  },
  {
    type: 'featured',
    label: 'Featured',
    crumb: 'Featured Giving Opportunities',
    title: 'Give to Featured Opportunities',
    hint: 'Search featured giving opportunities',
    heading: 'Featured Giving Opportunities',
  },
];
const TYPES = ['people', 'ministries', 'featured'];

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
  constructor($scope, $location, $log, designationsService, analyticsFactory) {
    this.$scope = $scope;
    this.$location = $location;
    this.$log = $log;
    this.designationsService = designationsService;
    this.analyticsFactory = analyticsFactory;

    this.tabs = TABS;
    this.featuredGroupings = FEATURED_GROUPINGS;
    // Kept until the page reloads, across searches and tab changes, as today.
    this.featuredGroupBy = FEATURED_GROUPINGS[0].value;
    this.searchParams = {};
    this.term = '';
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
    this.cancelRequest();
  }

  setParams(params) {
    this.searchParams = params;
    // The header follows the tab.
    this.tab = TABS.find((tab) => tab.type === params.type) || TABS[0];
    // The box shows the term, or else the names from an old name link.
    this.term =
      params.keyword ||
      [params.first_name, params.last_name].filter(Boolean).join(' ');
  }

  isCurrent(tab) {
    return tab.type === this.searchParams.type;
  }

  hasQuery() {
    const { keyword, first_name, last_name } = this.searchParams;
    return Boolean(keyword || first_name || last_name);
  }

  // The results heading shows on every tab except Missionaries with no
  // query, where the intro text sits instead.
  showHeading() {
    return this.searchParams.type !== 'people' || this.hasQuery();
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

  cancelRequest() {
    if (this.request) {
      this.request.unsubscribe();
      this.request = null;
    }
  }

  runSearch() {
    // Drop any request still running, so its late answer can't replace
    // the results of this newer one.
    this.cancelRequest();
    this.searchError = false;
    this.results = null;
    // Total hits for the current search, for the count. Null when no search
    // has answered (ministries list, intro text, loading or error).
    this.found = null;
    this.loading = false;

    const type = this.searchParams.type;
    const pagePath = this.pagePath.replace(/\.html$/, '');
    const mayHaveMinistries = type === undefined || type === 'ministries';

    if (!this.hasQuery() && type === 'people') {
      // Missionaries with no search shows the intro text (random set is T18).
      return;
    }

    this.loading = true;

    if (!this.hasQuery() && mayHaveMinistries) {
      this.request = this.designationsService
        .ministriesList(pagePath)
        .subscribe(
          // All keeps the AEM order until T16 sets its own.
          (results) =>
            this.showResults(
              type === 'ministries' ? ministryOrder(results) : results,
            ),
          (error) => this.showError('Error loading ministries list', error),
        );
      return;
    }

    // The params this request was sent with, for the analytics call.
    const params = { ...this.searchParams };
    // All and Ministries can return ministry hits, which take their summary
    // and photo from this page's ministries list.
    const query = mayHaveMinistries ? { ...params, pagePath } : params;
    this.request = this.designationsService.productSearch(query).subscribe(
      (results) => {
        this.showResults(results.hits);
        this.found = results.found;
        this.analyticsFactory.search(params, results);
      },
      (error) => this.showError('Error loading search results', error),
    );

    if (type) {
      this.analyticsFactory.setEvent('search filter');
    }
  }

  showResults(results) {
    this.results = results;
    this.loading = false;
  }

  showError(message, error) {
    this.results = null;
    this.found = null;
    this.searchError = true;
    this.loading = false;
    this.$log.error(message, error);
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
  ])
  .component(componentName, {
    controller: SearchPageController,
    templateUrl: template,
  });
