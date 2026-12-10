import angular from 'angular';
import 'angular-mocks';
import { Observable } from 'rxjs/Observable';
import { Subject } from 'rxjs/Subject';
import 'rxjs/add/observable/of';
import 'rxjs/add/observable/throw';

import module, { TABS, paramsFromLocation } from './searchPage.component';

const PEOPLE = [
  {
    name: 'John and Jane Smith',
    designationNumber: '0123456',
    path: '/content/give/us/en/designations/0/1/2/3/4/0123456.html',
    facet: 'person',
  },
];
const MINISTRIES = [
  {
    name: 'Cru Greatest Needs',
    designationNumber: '0763355',
    path: '/content/give/us/en/designations/0/7/6/3/3/0763355.html',
    facet: 'ministry',
  },
];

const noQuery = (type) => ({
  keyword: undefined,
  first_name: undefined,
  last_name: undefined,
  type,
});

describe('searchPage', () => {
  describe('TABS', () => {
    it('lists the four tabs in the design order with their address type', () => {
      expect(TABS).toEqual([
        { type: undefined, label: 'All Giving Opportunities' },
        { type: 'people', label: 'Missionaries' },
        { type: 'ministries', label: 'Ministries' },
        { type: 'featured', label: 'Featured' },
      ]);
    });
  });

  describe('paramsFromLocation', () => {
    it('reads an empty query as All with no search', () => {
      expect(paramsFromLocation({})).toEqual(noQuery(undefined));
    });

    it('trims q and keeps a known type', () => {
      expect(paramsFromLocation({ q: '  city ', type: 'ministries' })).toEqual({
        ...noQuery('ministries'),
        keyword: 'city',
      });
    });

    it.each(['people', 'ministries', 'featured'])('keeps type %s', (type) => {
      expect(paramsFromLocation({ type }).type).toEqual(type);
    });

    it('treats an unknown type as All', () => {
      expect(paramsFromLocation({ type: 'bogus' }).type).toBeUndefined();
    });

    it('treats blank and bare params as empty', () => {
      expect(paramsFromLocation({ q: '   ', type: true })).toEqual(
        noQuery(undefined),
      );
    });

    it('uses the first value of a repeated param', () => {
      expect(paramsFromLocation({ q: ['first', 'second'] }).keyword).toEqual(
        'first',
      );
    });

    it('opens Missionaries for a name link whatever type says, and keeps q', () => {
      expect(
        paramsFromLocation({
          fName: ' John ',
          lName: 'Smith',
          type: 'ministries',
          q: 'x',
        }),
      ).toEqual({
        keyword: 'x',
        first_name: 'John',
        last_name: 'Smith',
        type: 'people',
      });
    });

    it('opens Missionaries for a last name alone', () => {
      expect(paramsFromLocation({ lName: 'Smith' }).type).toEqual('people');
    });
  });

  describe('controller', () => {
    let $ctrl,
      $location,
      $rootScope,
      $log,
      designationsService,
      analyticsFactory;

    beforeEach(angular.mock.module(module.name));

    beforeEach(inject((
      _$componentController_,
      _$location_,
      _$rootScope_,
      _$log_,
      _designationsService_,
      _analyticsFactory_,
    ) => {
      $location = _$location_;
      $rootScope = _$rootScope_;
      $log = _$log_;
      designationsService = _designationsService_;
      analyticsFactory = _analyticsFactory_;

      jest
        .spyOn(designationsService, 'ministriesList')
        .mockReturnValue(Observable.of(MINISTRIES));
      jest
        .spyOn(designationsService, 'productSearch')
        .mockReturnValue(Observable.of(PEOPLE));
      ['pageLoaded', 'search', 'setEvent', 'productViewDetailsEvent'].forEach(
        (m) => jest.spyOn(analyticsFactory, m).mockImplementation(() => {}),
      );

      $location.url('/search-results.html');
      $rootScope.$digest();

      $ctrl = _$componentController_(module.name, {
        $scope: $rootScope.$new(),
      });
    }));

    const goTo = (url) => {
      $location.url(url);
      $rootScope.$digest();
    };

    it('starts with no search', () => {
      expect($ctrl.tabs).toBe(TABS);
      expect($ctrl.searchParams).toEqual({});
      expect($ctrl.term).toEqual('');
    });

    describe('$onInit', () => {
      it('reads the address, runs the search and fires page load once', () => {
        goTo('/search-results.html?type=ministries&q=city');
        $ctrl.$onInit();

        expect($ctrl.searchParams).toEqual({
          ...noQuery('ministries'),
          keyword: 'city',
        });
        expect($ctrl.term).toEqual('city');
        expect(designationsService.productSearch).toHaveBeenCalledTimes(1);
        expect(analyticsFactory.pageLoaded).toHaveBeenCalledTimes(1);
      });

      it('never rewrites the address', () => {
        goTo('/search-results.html?fName=John&lName=Smith&type=bogus');
        $ctrl.$onInit();
        $rootScope.$digest();

        expect($location.url()).toEqual(
          '/search-results.html?fName=John&lName=Smith&type=bogus',
        );
      });

      it('syncs from the address on every location change', () => {
        $ctrl.$onInit();
        jest.spyOn($ctrl, 'syncFromLocation');

        goTo('/search-results.html?type=featured');

        expect($ctrl.syncFromLocation).toHaveBeenCalled();
      });
    });

    describe('setParams', () => {
      it('applies the params and fills the box with the keyword', () => {
        $ctrl.setParams({ ...noQuery('people'), keyword: 'jane' });

        expect($ctrl.searchParams).toEqual({
          ...noQuery('people'),
          keyword: 'jane',
        });
        expect($ctrl.term).toEqual('jane');
      });

      it('empties the box when there is no keyword', () => {
        $ctrl.term = 'typed';
        $ctrl.setParams(noQuery('people'));

        expect($ctrl.term).toEqual('');
      });
    });

    describe('isCurrent', () => {
      it('matches the tab with the current type, All included', () => {
        $ctrl.setParams(noQuery(undefined));
        expect(TABS.filter((t) => $ctrl.isCurrent(t))).toEqual([TABS[0]]);

        $ctrl.setParams(noQuery('featured'));
        expect(TABS.filter((t) => $ctrl.isCurrent(t))).toEqual([TABS[3]]);
      });
    });

    describe('hasQuery', () => {
      it.each([
        ['keyword', { keyword: 'x' }],
        ['first name', { first_name: 'John' }],
        ['last name', { last_name: 'Smith' }],
      ])('is true with a %s', (_, params) => {
        $ctrl.setParams({ ...noQuery('people'), ...params });
        expect($ctrl.hasQuery()).toBe(true);
      });

      it('is false with no keyword or name', () => {
        $ctrl.setParams(noQuery('people'));
        expect($ctrl.hasQuery()).toBe(false);
      });
    });

    describe('submitSearch', () => {
      beforeEach(() => {
        jest.spyOn($ctrl, 'runSearch');
        jest.spyOn($ctrl, 'updateLocation');
      });

      it('searches the trimmed term on the current tab and drops the names', () => {
        $ctrl.setParams({
          keyword: undefined,
          first_name: 'John',
          last_name: 'Smith',
          type: 'people',
        });
        $ctrl.term = '  jane  ';
        $ctrl.submitSearch();

        expect($ctrl.searchParams).toEqual({
          ...noQuery('people'),
          keyword: 'jane',
        });
        expect($ctrl.term).toEqual('jane');
        expect($ctrl.updateLocation).toHaveBeenCalledTimes(1);
        expect($ctrl.runSearch).toHaveBeenCalledTimes(1);
      });

      it('clears the keyword for a blank box', () => {
        $ctrl.setParams({ ...noQuery('ministries'), keyword: 'city' });
        $ctrl.term = '   ';
        $ctrl.submitSearch();

        expect($ctrl.searchParams).toEqual(noQuery('ministries'));
      });
    });

    describe('selectTab', () => {
      beforeEach(() => {
        jest.spyOn($ctrl, 'runSearch');
        jest.spyOn($ctrl, 'updateLocation');
      });

      it('switches tab and clears the search', () => {
        $ctrl.setParams({
          keyword: 'city',
          first_name: 'John',
          last_name: 'Smith',
          type: 'ministries',
        });
        $ctrl.selectTab('featured');

        expect($ctrl.searchParams).toEqual(noQuery('featured'));
        expect($ctrl.term).toEqual('');
        expect($ctrl.updateLocation).toHaveBeenCalledTimes(1);
        expect($ctrl.runSearch).toHaveBeenCalledTimes(1);
      });

      it('clears the search when the open tab is clicked during a search', () => {
        $ctrl.setParams({ ...noQuery('ministries'), keyword: 'city' });
        $ctrl.selectTab('ministries');

        expect($ctrl.searchParams).toEqual(noQuery('ministries'));
        expect($ctrl.runSearch).toHaveBeenCalledTimes(1);
      });

      it('does nothing for the open tab with no search', () => {
        $ctrl.setParams(noQuery(undefined));
        $ctrl.selectTab(undefined);

        expect($ctrl.updateLocation).not.toHaveBeenCalled();
        expect($ctrl.runSearch).not.toHaveBeenCalled();
      });
    });

    describe('updateLocation', () => {
      it('writes type and q and removes fName and lName', () => {
        goTo('/search-results.html?fName=John&lName=Smith&type=people');
        $ctrl.setParams({ ...noQuery('people'), keyword: 'jane' });
        $ctrl.updateLocation();

        expect($location.search()).toEqual({ type: 'people', q: 'jane' });
      });

      it('leaves type out on All and q out with no keyword', () => {
        goTo('/search-results.html?type=featured&q=easter');
        $ctrl.setParams(noQuery(undefined));
        $ctrl.updateLocation();

        expect($location.search()).toEqual({});
      });
    });

    describe('syncFromLocation', () => {
      beforeEach(() => {
        jest.spyOn($ctrl, 'runSearch').mockImplementation(() => {});
      });

      it('does nothing when the address matches the current search', () => {
        goTo('/search-results.html?q=city&type=ministries');
        $ctrl.setParams({ ...noQuery('ministries'), keyword: 'city' });
        $ctrl.syncFromLocation();

        expect($ctrl.runSearch).not.toHaveBeenCalled();
      });

      it('shows and searches what a changed address says', () => {
        $ctrl.setParams({ ...noQuery('ministries'), keyword: 'city' });
        goTo('/search-results.html?type=featured');
        $ctrl.syncFromLocation();

        expect($ctrl.searchParams).toEqual(noQuery('featured'));
        expect($ctrl.term).toEqual('');
        expect($ctrl.runSearch).toHaveBeenCalledTimes(1);
      });

      it.each([
        ['the tab', '/search-results.html?q=city&type=featured'],
        ['the term', '/search-results.html?q=town&type=ministries'],
        ['a first name', '/search-results.html?q=city&fName=John'],
        ['a last name', '/search-results.html?q=city&lName=Smith'],
      ])('searches again when only %s changes', (_, url) => {
        $ctrl.setParams({
          ...noQuery(url.includes('Name') ? 'people' : 'ministries'),
          keyword: 'city',
        });
        goTo(url);
        $ctrl.syncFromLocation();

        expect($ctrl.runSearch).toHaveBeenCalledTimes(1);
      });

      it('ignores an address on another page and keeps the state', () => {
        $ctrl.setParams({ ...noQuery('ministries'), keyword: 'city' });
        goTo('/cart.html?type=featured');
        $ctrl.syncFromLocation();

        expect($ctrl.searchParams).toEqual({
          ...noQuery('ministries'),
          keyword: 'city',
        });
        expect($ctrl.runSearch).not.toHaveBeenCalled();
      });
    });

    describe('runSearch', () => {
      it.each([undefined, 'ministries'])(
        'loads the ministries list for tab %s with no search',
        (type) => {
          $ctrl.setParams(noQuery(type));
          $ctrl.runSearch();

          expect(designationsService.ministriesList).toHaveBeenCalledWith(
            '/search-results',
          );
          expect(designationsService.productSearch).not.toHaveBeenCalled();
          expect(analyticsFactory.setEvent).not.toHaveBeenCalled();
          expect($ctrl.results).toEqual(MINISTRIES);
          expect($ctrl.loading).toBe(false);
        },
      );

      it('shows the Missionaries intro with no request', () => {
        $ctrl.results = PEOPLE;
        $ctrl.loading = true;
        $ctrl.setParams(noQuery('people'));
        $ctrl.runSearch();

        expect(designationsService.ministriesList).not.toHaveBeenCalled();
        expect(designationsService.productSearch).not.toHaveBeenCalled();
        expect($ctrl.results).toBeNull();
        expect($ctrl.loading).toBe(false);
      });

      it('sends a copy of the params to productSearch and fires the search event', () => {
        const params = { ...noQuery(undefined), keyword: 'smith' };
        $ctrl.setParams(params);
        $ctrl.runSearch();

        const sent = designationsService.productSearch.mock.calls[0][0];
        expect(sent).toEqual(params);
        expect(sent).not.toBe($ctrl.searchParams);
        expect(analyticsFactory.search).toHaveBeenCalledWith(sent, PEOPLE);
        expect($ctrl.results).toEqual(PEOPLE);
        expect($ctrl.loading).toBe(false);
      });

      it('runs a featured search with no keyword', () => {
        $ctrl.setParams(noQuery('featured'));
        $ctrl.runSearch();

        expect(designationsService.productSearch).toHaveBeenCalledWith(
          noQuery('featured'),
        );
      });

      it('fires the search filter event for a server search on a tab', () => {
        $ctrl.setParams({ ...noQuery('people'), keyword: 'jane' });
        $ctrl.runSearch();

        expect(analyticsFactory.setEvent).toHaveBeenCalledWith('search filter');
      });

      it('does not fire the search filter event on All', () => {
        $ctrl.setParams({ ...noQuery(undefined), keyword: 'smith' });
        $ctrl.runSearch();

        expect(analyticsFactory.setEvent).not.toHaveBeenCalled();
      });

      it('shows loading while the request runs', () => {
        designationsService.productSearch.mockReturnValue(new Subject());
        $ctrl.setParams({ ...noQuery(undefined), keyword: 'smith' });
        $ctrl.runSearch();

        expect($ctrl.loading).toBe(true);
        expect($ctrl.results).toBeNull();
      });

      it('clears an earlier error and results before a new request', () => {
        designationsService.productSearch.mockReturnValue(new Subject());
        $ctrl.searchError = true;
        $ctrl.results = PEOPLE;
        $ctrl.setParams({ ...noQuery(undefined), keyword: 'smith' });
        $ctrl.runSearch();

        expect($ctrl.searchError).toBe(false);
        expect($ctrl.results).toBeNull();
      });

      it('cancels the previous request so its late answer is dropped', () => {
        const older = new Subject();
        designationsService.productSearch
          .mockReturnValueOnce(older)
          .mockReturnValueOnce(Observable.of(MINISTRIES));
        $ctrl.setParams({ ...noQuery(undefined), keyword: 'smith' });
        $ctrl.runSearch();
        $ctrl.setParams({ ...noQuery(undefined), keyword: 'cru' });
        $ctrl.runSearch();

        expect(older.observers).toHaveLength(0);
        older.next(PEOPLE);
        expect($ctrl.results).toEqual(MINISTRIES);
        expect(analyticsFactory.search).toHaveBeenCalledTimes(1);
      });

      it('shows the error state when the search fails, with no search event', () => {
        designationsService.productSearch.mockReturnValue(
          Observable.throw(new Error('boom')),
        );
        $ctrl.setParams({ ...noQuery(undefined), keyword: 'smith' });
        $ctrl.runSearch();

        expect($ctrl.searchError).toBe(true);
        expect($ctrl.results).toBeNull();
        expect($ctrl.loading).toBe(false);
        expect(analyticsFactory.search).not.toHaveBeenCalled();
        expect($log.error.logs[0][0]).toEqual('Error loading search results');
      });

      it('shows the error state when the ministries list fails', () => {
        designationsService.ministriesList.mockReturnValue(
          Observable.throw(new Error('boom')),
        );
        $ctrl.setParams(noQuery(undefined));
        $ctrl.runSearch();

        expect($ctrl.searchError).toBe(true);
        expect($log.error.logs[0][0]).toEqual('Error loading ministries list');
      });
    });

    describe('showError', () => {
      it('clears results, stops loading, flags the error and logs it', () => {
        const error = new Error('boom');
        $ctrl.results = PEOPLE;
        $ctrl.loading = true;
        $ctrl.showError('Something failed', error);

        expect($ctrl.results).toBeNull();
        expect($ctrl.loading).toBe(false);
        expect($ctrl.searchError).toBe(true);
        expect($log.error.logs).toEqual([['Something failed', error]]);
      });
    });

    describe('$onDestroy', () => {
      it('cancels a running request', () => {
        const pending = new Subject();
        designationsService.productSearch.mockReturnValue(pending);
        $ctrl.setParams({ ...noQuery(undefined), keyword: 'smith' });
        $ctrl.runSearch();

        $ctrl.$onDestroy();

        expect(pending.observers).toHaveLength(0);
        expect($ctrl.request).toBeNull();
      });

      it('is safe with no request', () => {
        expect(() => $ctrl.$onDestroy()).not.toThrow();
      });
    });

    describe('productViewDetailsAnalyticsEvent', () => {
      it('fires the details event for the result', () => {
        $ctrl.productViewDetailsAnalyticsEvent(PEOPLE[0]);

        expect(analyticsFactory.productViewDetailsEvent).toHaveBeenCalledWith(
          PEOPLE[0],
        );
      });
    });

    describe('buildVanity', () => {
      it('should replace a full url with a proper vanity', () => {
        expect(
          $ctrl.buildVanity(
            'https://localhost.cru.org/designations/0/1/2/3/4/0123456.html',
          ),
        ).toEqual('https://localhost.cru.org/0123456');
      });

      it('should not break an already-vanity url', () => {
        const fullUrl = 'https://localhost.cru.org/0123456';
        expect($ctrl.buildVanity(fullUrl)).toEqual(fullUrl);
      });

      it('should not break a non-staff page url', () => {
        const fullUrl = 'https://localhost.cru.org/give-all-money-now';
        expect($ctrl.buildVanity(fullUrl)).toEqual(fullUrl);
      });

      it('returns an empty string for a missing path', () => {
        expect($ctrl.buildVanity(null)).toEqual('');
      });
    });
  });

  describe('live region', () => {
    let $compile, $rootScope, $location, designationsService, element;

    beforeEach(angular.mock.module(module.name));

    beforeEach(inject((
      _$compile_,
      _$rootScope_,
      _$location_,
      _designationsService_,
      analyticsFactory,
    ) => {
      $compile = _$compile_;
      $rootScope = _$rootScope_;
      $location = _$location_;
      designationsService = _designationsService_;

      jest
        .spyOn(designationsService, 'ministriesList')
        .mockReturnValue(Observable.of(MINISTRIES));
      jest
        .spyOn(designationsService, 'productSearch')
        .mockReturnValue(Observable.of(PEOPLE));
      ['pageLoaded', 'search', 'setEvent', 'productViewDetailsEvent'].forEach(
        (m) => jest.spyOn(analyticsFactory, m).mockImplementation(() => {}),
      );
    }));

    const render = (url) => {
      $location.url(url);
      $rootScope.$digest();
      element = $compile('<search-page></search-page>')($rootScope.$new());
      $rootScope.$digest();
    };
    const liveRegions = () => element[0].querySelectorAll('[aria-live]');
    const liveText = () =>
      liveRegions()[0].textContent.replace(/\s+/g, ' ').trim();

    it('has one live region, and it holds none of the results', () => {
      render('/search-results.html?q=smith');

      expect(element[0].textContent).toContain('John and Jane Smith');
      expect(liveRegions()).toHaveLength(1);
      expect(liveText()).not.toContain('John and Jane Smith');
      expect(
        liveRegions()[0].querySelector('a, button, product-config'),
      ).toBeNull();
    });

    it('keeps the result list inside a busy-marked area', () => {
      render('/search-results.html?q=smith');

      const busy = Array.from(element[0].querySelectorAll('[aria-busy]'));
      expect(busy.length).toBeGreaterThan(0);
      expect(busy.some((el) => el.querySelector('.give-search__list'))).toBe(
        true,
      );
    });

    it('announces loading, then no results', () => {
      const pending = new Subject();
      designationsService.productSearch.mockReturnValue(pending);
      render('/search-results.html?q=zzzz');

      expect(liveRegions()).toHaveLength(1);
      expect(liveText()).toMatch(/loading/i);

      $rootScope.$apply(() => pending.next([]));

      expect(liveText()).toContain(
        'Your search did not find any results. Please try again.',
      );
    });

    it('announces a failed search', () => {
      designationsService.productSearch.mockReturnValue(
        Observable.throw(new Error('boom')),
      );
      render('/search-results.html?q=smith');

      expect(liveRegions()).toHaveLength(1);
      expect(liveText()).toContain(
        'An error occurred while processing your search query. Please try again.',
      );
    });
  });

  describe('page path', () => {
    let mount, $location, $rootScope, designationsService;

    beforeEach(angular.mock.module(module.name));

    beforeEach(inject((
      _$componentController_,
      _$location_,
      _$rootScope_,
      _designationsService_,
      analyticsFactory,
    ) => {
      $location = _$location_;
      $rootScope = _$rootScope_;
      designationsService = _designationsService_;

      jest
        .spyOn(designationsService, 'ministriesList')
        .mockReturnValue(Observable.of(MINISTRIES));
      jest
        .spyOn(designationsService, 'productSearch')
        .mockReturnValue(Observable.of(PEOPLE));
      ['pageLoaded', 'search', 'setEvent', 'productViewDetailsEvent'].forEach(
        (m) => jest.spyOn(analyticsFactory, m).mockImplementation(() => {}),
      );

      // Mounts the page at the given address, as a fresh page load would.
      mount = (url) => {
        $location.url(url);
        $rootScope.$digest();
        const ctrl = _$componentController_(module.name, {
          $scope: $rootScope.$new(),
        });
        ctrl.$onInit();
        $rootScope.$digest();
        return ctrl;
      };
    }));

    const goTo = (url) => {
      $location.url(url);
      $rootScope.$digest();
    };
    const clearCalls = () => {
      designationsService.ministriesList.mockClear();
      designationsService.productSearch.mockClear();
    };

    it('re-syncs on an address change that stays on a custom page path', () => {
      const ctrl = mount('/give/find-a-missionary.html');
      clearCalls();

      goTo('/give/find-a-missionary.html?q=smith');

      expect(ctrl.searchParams).toEqual({
        ...noQuery(undefined),
        keyword: 'smith',
      });
      expect(ctrl.term).toEqual('smith');
      expect(designationsService.productSearch).toHaveBeenCalledTimes(1);
      expect(designationsService.productSearch).toHaveBeenCalledWith(
        expect.objectContaining({ keyword: 'smith' }),
      );
      expect(designationsService.ministriesList).not.toHaveBeenCalled();
    });

    it('does not search when the address moves to another path', () => {
      const ctrl = mount('/give/find-a-missionary.html');
      clearCalls();

      goTo('/cart.html?q=smith');

      expect(designationsService.productSearch).not.toHaveBeenCalled();
      expect(designationsService.ministriesList).not.toHaveBeenCalled();
      expect(ctrl.searchParams).toEqual(noQuery(undefined));
    });

    it('loads the ministries list for a path with no .html', () => {
      mount('/search-results');

      expect(designationsService.ministriesList).toHaveBeenCalledWith(
        '/search-results',
      );
    });

    it('loads the ministries list for a custom page, without .html', () => {
      mount('/give/find-a-missionary.html');

      expect(designationsService.ministriesList).toHaveBeenCalledWith(
        '/give/find-a-missionary',
      );
    });
  });
});
