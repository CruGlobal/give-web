import angular from 'angular';
import includes from 'lodash/includes';

import commonModule from 'common/common.module';
import designationsService from 'common/services/api/designations.service';
import productConfigComponent from 'app/productConfig/productConfig.component';
import analyticsFactory from 'app/analytics/analytics.factory';

import template from './searchPage.tpl.html';

const componentName = 'searchPage';

// In the design's order. `type` is the value kept in the page address;
// All Giving Opportunities has none.
export const TABS = [
  { type: undefined, label: 'All Giving Opportunities' },
  { type: 'people', label: 'Missionaries' },
  { type: 'ministries', label: 'Ministries' },
  { type: 'featured', label: 'Featured' },
];
const TYPES = ['people', 'ministries', 'featured'];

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
    this.term = params.keyword || '';
  }

  isCurrent(tab) {
    return tab.type === this.searchParams.type;
  }

  hasQuery() {
    const { keyword, first_name, last_name } = this.searchParams;
    return Boolean(keyword || first_name || last_name);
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
    this.loading = false;

    const type = this.searchParams.type;

    if (!this.hasQuery() && type === 'people') {
      // Missionaries with no search shows the intro text (random set is T18).
      return;
    }

    this.loading = true;

    if (!this.hasQuery() && (type === undefined || type === 'ministries')) {
      this.request = this.designationsService
        .ministriesList(this.pagePath.replace(/\.html$/, ''))
        .subscribe(
          (results) => this.showResults(results),
          (error) => this.showError('Error loading ministries list', error),
        );
      return;
    }

    // The params this request was sent with, for the analytics call.
    const params = { ...this.searchParams };
    this.request = this.designationsService.productSearch(params).subscribe(
      (results) => {
        this.showResults(results);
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
    this.searchError = true;
    this.loading = false;
    this.$log.error(message, error);
  }

  productViewDetailsAnalyticsEvent(product) {
    this.analyticsFactory.productViewDetailsEvent(product);
  }

  /**
   * Go from a full url such as https://give-stage2.cru.org/designations/0/1/2/3/4/0123456.html
   * to a vanity url of the pattern https://give-stage2.cru.org/0123456
   * @param originalPath the full url
   * @returns {string} the vanity url
   */
  buildVanity(originalPath) {
    const pattern = /\/designations\/(\d\/){5}(\d{7})\.html/g;
    return (originalPath || '').replace(pattern, '/$2');
  }
}

export default angular
  .module(componentName, [
    commonModule.name,
    'environment',
    designationsService.name,
    productConfigComponent.name,
    analyticsFactory.name,
  ])
  .component(componentName, {
    controller: SearchPageController,
    templateUrl: template,
  });
