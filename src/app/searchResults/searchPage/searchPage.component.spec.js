import angular from 'angular';
import 'angular-mocks';
import { Observable } from 'rxjs/Observable';
import { Subject } from 'rxjs/Subject';
import 'rxjs/add/observable/of';
import 'rxjs/add/observable/throw';

import module, { TABS, paramsFromLocation } from './searchPage.component';
import {
  card,
  expectGroups,
  groupHeadings,
  groupsIn,
  nameOf,
} from '../featuredGroups/featuredGroups.fixture';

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
// productSearch answers with the hits and paging info, not a bare array.
const answer = (hits) => ({ hits, found: hits.length, start: 0, next: null });

const noQuery = (type) => ({
  keyword: undefined,
  first_name: undefined,
  last_name: undefined,
  type,
});

// Tests that mount the controller without its template have no <load-more>
// to ask for batches (EP-2327). This does what it does for the first batch:
// ask loadPage, then report the list through onList.
const loadFirstBatch = (ctrl) => {
  if (!ctrl.listMode) {
    return;
  }
  ctrl.loadPage(null, 48).subscribe(
    (results) => ctrl.onList(results.hits, results.found, false, false),
    () => ctrl.onList([], null, false, true),
  );
};

describe('searchPage', () => {
  describe('TABS', () => {
    it('lists the four tabs in the design order with their address type, header words and No results words', () => {
      expect(TABS).toEqual([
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
      host,
      $location,
      $rootScope,
      $log,
      $timeout,
      $verifyNoPendingTasks,
      designationsService,
      analyticsFactory;

    beforeEach(angular.mock.module(module.name));

    beforeEach(inject((
      _$componentController_,
      _$location_,
      _$rootScope_,
      _$log_,
      _$timeout_,
      _$verifyNoPendingTasks_,
      _designationsService_,
      _analyticsFactory_,
    ) => {
      $location = _$location_;
      $rootScope = _$rootScope_;
      $log = _$log_;
      $timeout = _$timeout_;
      $verifyNoPendingTasks = _$verifyNoPendingTasks_;
      designationsService = _designationsService_;
      analyticsFactory = _analyticsFactory_;

      jest
        .spyOn(designationsService, 'ministriesList')
        .mockReturnValue(Observable.of(MINISTRIES));
      jest
        .spyOn(designationsService, 'productSearch')
        .mockReturnValue(Observable.of(answer(PEOPLE)));
      ['pageLoaded', 'search', 'setEvent', 'productViewDetailsEvent'].forEach(
        (m) => jest.spyOn(analyticsFactory, m).mockImplementation(() => {}),
      );

      $location.url('/search-results.html');
      $rootScope.$digest();

      host = document.createElement('div');
      document.body.appendChild(host);
      $ctrl = _$componentController_(module.name, {
        $scope: $rootScope.$new(),
        $element: angular.element(host),
      });
    }));

    const goTo = (url) => {
      $location.url(url);
      $rootScope.$digest();
    };

    // The controller has no template here, so focus tests put the element
    // it looks for in its own element (EP-2323).
    const inPage = (el) => host.appendChild(el);
    // The same id or class elsewhere on the AEM page, before the search page.
    const elsewhere = [];
    const outsidePage = (el) => {
      document.body.insertBefore(el, host);
      elsewhere.push(el);
      return el;
    };
    afterEach(() => {
      host.remove();
      elsewhere.splice(0).forEach((el) => el.remove());
    });
    const searchBox = () => {
      const box = document.createElement('input');
      box.id = 'give-search-term';
      return inPage(box);
    };
    const resultsHeading = () => {
      const heading = document.createElement('h2');
      heading.className = 'give-search__heading';
      heading.tabIndex = -1;
      return inPage(heading);
    };

    it('starts with no search', () => {
      expect($ctrl.tabs).toBe(TABS);
      expect($ctrl.searchParams).toEqual({});
      expect($ctrl.term).toEqual('');
    });

    describe('$onInit', () => {
      it('reads the address, starts the search list and fires page load once', () => {
        goTo('/search-results.html?type=ministries&q=city');
        $ctrl.$onInit();

        expect($ctrl.searchParams).toEqual({
          ...noQuery('ministries'),
          keyword: 'city',
        });
        expect($ctrl.term).toEqual('city');
        expect($ctrl.listMode).toEqual('search');
        expect($ctrl.resetKey).toEqual(1);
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

      it('joins first and last name with one space in the box', () => {
        $ctrl.setParams({
          first_name: 'John',
          last_name: 'Smith',
          type: 'people',
        });
        expect($ctrl.term).toEqual('John Smith');
        $ctrl.setParams({ last_name: 'Smith', type: 'people' });
        expect($ctrl.term).toEqual('Smith');
      });

      it('fills the box with a first name alone', () => {
        $ctrl.setParams({ ...noQuery('people'), first_name: 'John' });

        expect($ctrl.term).toEqual('John');
      });

      it('fills the box with the keyword, not the names, when it has both', () => {
        $ctrl.setParams({
          keyword: 'jane',
          first_name: 'John',
          last_name: 'Smith',
          type: 'people',
        });

        expect($ctrl.term).toEqual('jane');
      });

      it.each(TABS.map((tab) => [tab.label, tab]))(
        'points the header at the %s tab',
        (_, tab) => {
          $ctrl.setParams(noQuery(tab.type));

          expect($ctrl.tab).toBe(tab);
        },
      );

      it('falls back to the All header for a type it does not know', () => {
        $ctrl.setParams(noQuery('featured'));
        $ctrl.setParams(noQuery('bogus'));

        expect($ctrl.tab).toBe(TABS[0]);
      });
    });

    // The term the No results line names (EP-2323): what was searched, not
    // what is in the box now.
    describe('searchedTerm', () => {
      it('starts empty', () => {
        expect($ctrl.searchedTerm).toEqual('');
      });

      it('is the keyword the list was searched with', () => {
        $ctrl.setParams({ ...noQuery('people'), keyword: 'jane' });

        expect($ctrl.searchedTerm).toEqual('jane');
      });

      it("is an old link's first and last name joined by a space", () => {
        $ctrl.setParams({
          ...noQuery('people'),
          first_name: 'John',
          last_name: 'Smith',
        });

        expect($ctrl.searchedTerm).toEqual('John Smith');
      });

      it('stays put while the visitor types in the box', () => {
        $ctrl.setParams({ ...noQuery('people'), keyword: 'zzz' });
        $ctrl.term = 'something else';

        expect($ctrl.searchedTerm).toEqual('zzz');
      });

      it('follows the next search from the box, trimmed', () => {
        jest.spyOn($ctrl, 'runSearch').mockImplementation(() => {});
        $ctrl.setParams({ ...noQuery('people'), keyword: 'zzz' });
        $ctrl.term = '  jane ';
        $ctrl.submitSearch();

        expect($ctrl.searchedTerm).toEqual('jane');
      });

      it('empties on a tab click', () => {
        jest.spyOn($ctrl, 'runSearch').mockImplementation(() => {});
        $ctrl.setParams({ ...noQuery('people'), keyword: 'zzz' });
        $ctrl.selectTab('ministries');

        expect($ctrl.searchedTerm).toEqual('');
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

    describe('showHeading', () => {
      it.each([
        ['All', undefined],
        ['Ministries', 'ministries'],
        ['Featured', 'featured'],
      ])('is true on %s with no query', (_, type) => {
        $ctrl.setParams(noQuery(type));
        expect($ctrl.showHeading()).toBe(true);
      });

      it('is false on Missionaries with no query', () => {
        $ctrl.setParams(noQuery('people'));
        expect($ctrl.showHeading()).toBe(false);
      });

      it.each([
        ['keyword', { keyword: 'smith' }],
        ['first name', { first_name: 'John' }],
        ['last name', { last_name: 'Smith' }],
      ])('is true on Missionaries with a %s', (_, params) => {
        $ctrl.setParams({ ...noQuery('people'), ...params });
        expect($ctrl.showHeading()).toBe(true);
      });

      // EP-2323: the No results and error screens bring their own heading.
      const searches = [
        ['an All search', { keyword: 'zzz' }],
        ['a Missionaries search', { keyword: 'zzz', type: 'people' }],
        ['an old name link', { last_name: 'Zzz', type: 'people' }],
        ['a Ministries search', { keyword: 'zzz', type: 'ministries' }],
        ['a Featured search', { keyword: 'zzz', type: 'featured' }],
        ['All with no search', {}],
        ['Ministries with no search', { type: 'ministries' }],
        ['Featured with no search', { type: 'featured' }],
      ];

      it.each(searches)(
        'is false when %s answers with no cards',
        (_, params) => {
          $ctrl.setParams({ ...noQuery(undefined), ...params });
          $ctrl.loading = false;
          $ctrl.searchError = false;
          $ctrl.results = [];

          expect($ctrl.showHeading()).toBe(false);
        },
      );

      it.each(searches)('is false when %s fails', (_, params) => {
        $ctrl.setParams({ ...noQuery(undefined), ...params });
        $ctrl.loading = false;
        $ctrl.searchError = true;
        $ctrl.results = null;

        expect($ctrl.showHeading()).toBe(false);
      });

      it.each(searches)(
        'is true while the first batch of %s loads, and once it has cards',
        (_, params) => {
          $ctrl.setParams({ ...noQuery(undefined), ...params });
          $ctrl.loading = true;
          $ctrl.searchError = false;
          $ctrl.results = null;
          expect($ctrl.showHeading()).toBe(true);

          $ctrl.loading = false;
          $ctrl.results = PEOPLE;
          expect($ctrl.showHeading()).toBe(true);
        },
      );
    });

    describe('isEmpty', () => {
      // The state once a list has answered: not loading, no error.
      const answered = (results) => {
        $ctrl.loading = false;
        $ctrl.searchError = false;
        $ctrl.results = results;
      };

      it('is true once a list answers with no cards', () => {
        answered([]);
        expect($ctrl.isEmpty()).toBe(true);
      });

      it('is false once a list answers with cards', () => {
        answered(PEOPLE);
        expect($ctrl.isEmpty()).toBe(false);
      });

      it.each([
        [
          'before any answer',
          () => {
            $ctrl.results = null;
          },
        ],
        [
          'while a list loads',
          () => {
            $ctrl.loading = true;
          },
        ],
        [
          'after an error',
          () => {
            $ctrl.searchError = true;
          },
        ],
      ])('is false %s', (_, change) => {
        answered([]);
        change();
        expect($ctrl.isEmpty()).toBe(false);
      });

      it('is true after a search finds nothing, and false on the Missionaries intro', () => {
        designationsService.productSearch.mockReturnValue(
          Observable.of(answer([])),
        );
        $ctrl.setParams({ ...noQuery('people'), keyword: 'zzz' });
        $ctrl.runSearch();
        loadFirstBatch($ctrl);
        expect($ctrl.isEmpty()).toBe(true);

        $ctrl.setParams(noQuery('people'));
        $ctrl.runSearch();
        expect($ctrl.isEmpty()).toBe(false);
      });
    });

    describe('showScreen', () => {
      const answered = (results, searchError = false) => {
        $ctrl.loading = false;
        $ctrl.searchError = searchError;
        $ctrl.results = results;
      };

      it('is true on the No results screen', () => {
        answered([]);
        expect($ctrl.showScreen()).toBe(true);
      });

      it('is true on the error screen', () => {
        answered(null, true);
        expect($ctrl.showScreen()).toBe(true);
      });

      it.each([
        ['before any answer', () => answered(null)],
        ['with cards', () => answered(PEOPLE)],
        [
          'while a list loads',
          () => {
            answered(null);
            $ctrl.loading = true;
          },
        ],
      ])('is false %s', (_, setUp) => {
        setUp();
        expect($ctrl.showScreen()).toBe(false);
      });
    });

    describe('showCount', () => {
      // The state once a request has answered: not loading, no error.
      const answered = (params, found) => {
        $ctrl.setParams({ ...noQuery(undefined), ...params });
        $ctrl.loading = false;
        $ctrl.searchError = false;
        $ctrl.found = found;
      };

      it.each([
        ['All', { keyword: 'smith' }],
        ['Missionaries', { keyword: 'smith', type: 'people' }],
        ['Ministries', { keyword: 'city', type: 'ministries' }],
        ['a name link', { first_name: 'John', type: 'people' }],
      ])('is true after a search on %s that found many', (_, params) => {
        answered(params, 1032);
        expect($ctrl.showCount()).toBe(true);
      });

      it('is true when a search found exactly one', () => {
        answered({ keyword: 'smith' }, 1);
        expect($ctrl.showCount()).toBe(true);
      });

      it.each([
        ['All', undefined],
        ['Missionaries', 'people'],
        ['Ministries', 'ministries'],
        ['Featured', 'featured'],
      ])(
        'is false on %s with no query, even with a found left over',
        (_, type) => {
          answered({ type }, 1032);
          expect($ctrl.showCount()).toBe(false);
        },
      );

      it('is false on Featured, even after a search that found many', () => {
        answered({ keyword: 'easter', type: 'featured' }, 1032);
        expect($ctrl.showCount()).toBe(false);
      });

      it('is false while a search is loading', () => {
        answered({ keyword: 'smith' }, 1032);
        $ctrl.loading = true;
        expect($ctrl.showCount()).toBe(false);
      });

      it('is false after a search fails', () => {
        answered({ keyword: 'smith' }, 1032);
        $ctrl.searchError = true;
        expect($ctrl.showCount()).toBe(false);
      });

      it.each([
        ['0', 0],
        ['null', null],
        ['not set', undefined],
      ])('is false when found is %s', (_, found) => {
        answered({ keyword: 'smith' }, found);
        expect($ctrl.showCount()).toBe(false);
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

    // The No results screen's Browse button (EP-2323).
    describe('browse', () => {
      it.each([
        ['All', '/search-results.html?q=zzz', undefined, {}, 'ministries'],
        [
          'Ministries',
          '/search-results.html?type=ministries&q=zzz',
          'ministries',
          { type: 'ministries' },
          'ministries',
        ],
        [
          'Featured',
          '/search-results.html?type=featured&q=zzz',
          'featured',
          { type: 'featured' },
          'search',
        ],
        [
          'Missionaries',
          '/search-results.html?type=people&q=zzz',
          'people',
          { type: 'people' },
          null,
        ],
      ])(
        'on %s clears the search, keeps the tab, drops q and starts the normal list once',
        (_, url, type, address, mode) => {
          goTo(url);
          $ctrl.$onInit();
          const key = $ctrl.resetKey;

          $ctrl.browse();
          $rootScope.$digest();

          expect($ctrl.searchParams).toEqual(noQuery(type));
          expect($ctrl.tab).toBe(TABS.find((tab) => tab.type === type));
          expect($ctrl.term).toEqual('');
          expect($ctrl.searchedTerm).toEqual('');
          expect($location.search()).toEqual(address);
          expect($ctrl.listMode).toEqual(mode);
          expect($ctrl.loading).toBe(mode !== null);
          expect($ctrl.resetKey).toEqual(key + 1);
        },
      );

      it('drops an old name link and shows the Missionaries intro', () => {
        goTo('/search-results.html?fName=John&lName=Smith');
        $ctrl.$onInit();

        $ctrl.browse();
        $rootScope.$digest();

        expect($location.search()).toEqual({ type: 'people' });
        expect($ctrl.searchParams).toEqual(noQuery('people'));
        expect($ctrl.listMode).toBeNull();
        expect($ctrl.loading).toBe(false);
      });

      it('moves focus to the search box once the page is drawn', () => {
        const box = searchBox();
        goTo('/search-results.html?type=people&q=zzz');
        $ctrl.$onInit();

        $ctrl.browse();
        $rootScope.$digest();
        expect(document.activeElement).not.toBe(box);

        $timeout.flush();
        expect(document.activeElement).toBe(box);
      });

      it('looks for the search box only inside the search page', () => {
        outsidePage(document.createElement('input')).id = 'give-search-term';
        const box = searchBox();
        goTo('/search-results.html?type=people&q=zzz');
        $ctrl.$onInit();

        $ctrl.browse();
        $timeout.flush();

        expect(document.activeElement).toBe(box);
      });
    });

    // The error screen's Retry button (EP-2323).
    describe('retry', () => {
      // Loads the page at the address with a first batch that fails.
      const failFirst = (url, service = 'productSearch') => {
        designationsService[service].mockReturnValue(
          Observable.throw(new Error('boom')),
        );
        goTo(url);
        $ctrl.$onInit();
        loadFirstBatch($ctrl);
        expect($ctrl.searchError).toBe(true);
        designationsService[service].mockReturnValue(new Subject());
      };

      it('asks for the same search again, with the same params and address, and shows loading', () => {
        failFirst('/search-results.html?type=people&q=smith');
        const key = $ctrl.resetKey;
        // Typing in the box does not change what Retry asks for.
        $ctrl.term = 'typed later';

        $ctrl.retry();
        $rootScope.$digest();
        loadFirstBatch($ctrl);

        const calls = designationsService.productSearch.mock.calls;
        expect(calls).toHaveLength(2);
        expect(calls[1]).toEqual(calls[0]);
        expect(calls[1][0].keyword).toEqual('smith');
        expect($ctrl.resetKey).toEqual(key + 1);
        expect($ctrl.searchError).toBe(false);
        expect($ctrl.results).toBeNull();
        expect($ctrl.loading).toBe(true);
        expect($ctrl.searchedTerm).toEqual('smith');
        expect($location.url()).toEqual(
          '/search-results.html?type=people&q=smith',
        );
      });

      it('asks for the ministries list again after it fails', () => {
        failFirst('/search-results.html?type=ministries', 'ministriesList');

        $ctrl.retry();
        loadFirstBatch($ctrl);

        const calls = designationsService.ministriesList.mock.calls;
        expect(calls).toHaveLength(2);
        expect(calls[1]).toEqual(calls[0]);
        expect(designationsService.productSearch).not.toHaveBeenCalled();
        expect($ctrl.listMode).toEqual('ministries');
        expect($ctrl.loading).toBe(true);
      });

      it('sends no second search filter event', () => {
        failFirst('/search-results.html?type=people&q=smith');
        expect(analyticsFactory.setEvent).toHaveBeenCalledTimes(1);

        $ctrl.retry();
        loadFirstBatch($ctrl);

        expect(analyticsFactory.setEvent).toHaveBeenCalledTimes(1);
      });

      it('moves focus to the results heading once the page is drawn', () => {
        const heading = resultsHeading();
        failFirst('/search-results.html?type=people&q=smith');

        $ctrl.retry();
        $rootScope.$digest();
        expect(document.activeElement).not.toBe(heading);

        $timeout.flush();
        expect(document.activeElement).toBe(heading);
      });

      it('drops an earlier focus move that has not run yet', () => {
        const focused = [];
        searchBox().addEventListener('focus', () => focused.push('box'));
        resultsHeading().addEventListener('focus', () =>
          focused.push('heading'),
        );
        failFirst('/search-results.html?type=people&q=smith');

        $ctrl.browse();
        $ctrl.retry();
        $timeout.flush();

        expect(focused).toEqual(['heading']);
      });

      it('looks for the results heading only inside the search page', () => {
        const other = outsidePage(document.createElement('h2'));
        other.className = 'give-search__heading';
        other.tabIndex = -1;
        const heading = resultsHeading();
        failFirst('/search-results.html?type=people&q=smith');

        $ctrl.retry();
        $timeout.flush();

        expect(document.activeElement).toBe(heading);
      });
    });

    describe('refocusRetry', () => {
      it('looks for the Retry button only inside the search page', () => {
        outsidePage(document.createElement('button')).className =
          'give-search__state-button';
        const retryButton = inPage(document.createElement('button'));
        retryButton.className = 'give-search__state-button';
        document.activeElement.blur();

        $ctrl.refocusRetry();
        $timeout.flush();

        expect(document.activeElement).toBe(retryButton);
      });
    });

    // runSearch is a new search; startList only starts the list over, as
    // Retry does (EP-2323).
    describe('startList', () => {
      it('starts the list over without a search filter event', () => {
        $ctrl.setParams({ ...noQuery('people'), keyword: 'jane' });
        $ctrl.searchError = true;
        $ctrl.results = PEOPLE;

        $ctrl.startList();

        expect($ctrl.listMode).toEqual('search');
        expect($ctrl.loading).toBe(true);
        expect($ctrl.searchError).toBe(false);
        expect($ctrl.results).toBeNull();
        expect($ctrl.resetKey).toEqual(1);
        expect(analyticsFactory.setEvent).not.toHaveBeenCalled();
      });

      it('is started once by runSearch, which adds one search filter event', () => {
        $ctrl.setParams({ ...noQuery('people'), keyword: 'jane' });

        $ctrl.runSearch();

        expect($ctrl.resetKey).toEqual(1);
        expect(analyticsFactory.setEvent).toHaveBeenCalledTimes(1);
        expect(analyticsFactory.setEvent).toHaveBeenCalledWith('search filter');
      });
    });

    describe('$onDestroy', () => {
      it('cancels a focus move that has not run yet', () => {
        const box = searchBox();
        goTo('/search-results.html?type=people&q=zzz');
        $ctrl.$onInit();
        $ctrl.browse();

        $ctrl.$onDestroy();

        expect(() => $verifyNoPendingTasks('$timeout')).not.toThrow();
        expect(document.activeElement).not.toBe(box);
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
          loadFirstBatch($ctrl);

          expect($ctrl.listMode).toEqual('ministries');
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
        loadFirstBatch($ctrl);

        const sent = designationsService.productSearch.mock.calls[0][0];
        expect(sent).toEqual({
          ...params,
          pagePath: '/search-results',
          start: 0,
          size: 48,
        });
        expect(sent).not.toBe($ctrl.searchParams);
        expect(analyticsFactory.search).toHaveBeenCalledWith(
          params,
          answer(PEOPLE),
        );
        expect($ctrl.results).toEqual(PEOPLE);
        expect($ctrl.loading).toBe(false);
      });

      it('runs a featured search with no keyword', () => {
        $ctrl.setParams(noQuery('featured'));
        $ctrl.runSearch();
        loadFirstBatch($ctrl);

        expect(designationsService.productSearch).toHaveBeenCalledWith({
          ...noQuery('featured'),
          start: 0,
          size: 48,
        });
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

      it('gives <load-more> a new reset key, so it drops the old list and its late answers', () => {
        $ctrl.setParams({ ...noQuery(undefined), keyword: 'smith' });
        $ctrl.runSearch();
        const first = $ctrl.resetKey;
        $ctrl.setParams({ ...noQuery(undefined), keyword: 'cru' });
        $ctrl.runSearch();

        expect($ctrl.resetKey).not.toEqual(first);
        expect(designationsService.productSearch).not.toHaveBeenCalled();
      });

      it('shows the error state when the search fails, with no search event', () => {
        designationsService.productSearch.mockReturnValue(
          Observable.throw(new Error('boom')),
        );
        $ctrl.setParams({ ...noQuery(undefined), keyword: 'smith' });
        $ctrl.runSearch();
        loadFirstBatch($ctrl);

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
        loadFirstBatch($ctrl);

        expect($ctrl.searchError).toBe(true);
        expect($log.error.logs[0][0]).toEqual('Error loading ministries list');
      });
    });

    describe('onList', () => {
      it('clears results, stops loading and flags the error when the first batch fails', () => {
        $ctrl.results = PEOPLE;
        $ctrl.loading = true;
        $ctrl.onList([], null, false, true);

        expect($ctrl.results).toBeNull();
        expect($ctrl.loading).toBe(false);
        expect($ctrl.searchError).toBe(true);
      });

      it('drops the old cards and shows the first-load skeletons while a new list loads', () => {
        $ctrl.results = PEOPLE;
        $ctrl.loading = false;
        $ctrl.onList([], null, true, false);

        expect($ctrl.results).toBeNull();
        expect($ctrl.loading).toBe(true);
      });

      it('shows 4 skeleton cards while a later batch loads, then none', () => {
        $ctrl.listMode = 'search';
        $ctrl.onList(PEOPLE, 120, true, false);

        expect($ctrl.moreSkeletons).toEqual(4);
        expect($ctrl.results).toEqual(PEOPLE);
        // The page's own loading line is for the first batch only.
        expect($ctrl.loading).toBe(false);

        $ctrl.onList(PEOPLE.concat(MINISTRIES), 120, false, false);
        expect($ctrl.moreSkeletons).toEqual(0);
      });

      it('keeps the cards and shows no page error when a later batch fails', () => {
        $ctrl.listMode = 'search';
        $ctrl.onList(PEOPLE, 120, false, true);

        expect($ctrl.results).toEqual(PEOPLE);
        expect($ctrl.found).toEqual(120);
        expect($ctrl.searchError).toBe(false);
        expect($ctrl.moreSkeletons).toEqual(0);
      });

      it('keeps the count for searches only', () => {
        $ctrl.listMode = 'ministries';
        $ctrl.onList(MINISTRIES, 60, false, false);
        expect($ctrl.found).toBeNull();

        $ctrl.listMode = 'search';
        $ctrl.onList(PEOPLE, 120, false, false);
        expect($ctrl.found).toEqual(120);
      });
    });

    describe('listMode', () => {
      it.each([
        ['the Missionaries intro', noQuery('people'), null],
        [
          'a Missionaries search',
          { ...noQuery('people'), keyword: 'smith' },
          'search',
        ],
        [
          'an old name link',
          { ...noQuery('people'), last_name: 'Smith' },
          'search',
        ],
        ['All with no search', noQuery(undefined), 'ministries'],
        ['Ministries with no search', noQuery('ministries'), 'ministries'],
        [
          'a Ministries search',
          { ...noQuery('ministries'), keyword: 'cru' },
          'search',
        ],
        ['Featured with no search', noQuery('featured'), 'search'],
        [
          'an All search',
          { ...noQuery(undefined), keyword: 'smith' },
          'search',
        ],
      ])('is right for %s', (_, params, mode) => {
        $ctrl.setParams(params);
        $ctrl.runSearch();

        expect($ctrl.listMode).toEqual(mode);
        expect($ctrl.loading).toBe(mode !== null);
      });
    });

    describe('loadPage', () => {
      const take = (observable) => {
        let value;
        observable.subscribe((v) => (value = v));
        return value;
      };

      it('hands the ministries list out one batch at a time', () => {
        const list = [1, 2, 3, 4, 5].map((n) => ({ ...MINISTRIES[0], key: n }));
        designationsService.ministriesList.mockReturnValue(Observable.of(list));
        $ctrl.setParams(noQuery('ministries'));
        $ctrl.runSearch();

        expect(take($ctrl.loadPage(null, 2))).toEqual({
          hits: list.slice(0, 2),
          found: 5,
          next: 2,
        });
        expect(take($ctrl.loadPage(2, 2))).toEqual({
          hits: list.slice(2, 4),
          found: 5,
          next: 4,
        });
        expect(take($ctrl.loadPage(4, 2))).toEqual({
          hits: list.slice(4),
          found: 5,
          next: null,
        });
        expect(designationsService.ministriesList).toHaveBeenCalledWith(
          '/search-results',
        );
        expect(designationsService.productSearch).not.toHaveBeenCalled();
      });

      it('asks productSearch from the cursor, with the batch size', () => {
        $ctrl.setParams({ ...noQuery('people'), keyword: 'smith' });
        $ctrl.runSearch();
        take($ctrl.loadPage(96, 48));

        expect(designationsService.productSearch).toHaveBeenCalledWith({
          ...noQuery('people'),
          keyword: 'smith',
          start: 96,
          size: 48,
        });
      });

      it('sends the page path for ministry hits on Ministries searches', () => {
        $ctrl.setParams({ ...noQuery('ministries'), keyword: 'cru' });
        $ctrl.runSearch();
        take($ctrl.loadPage(48, 48));

        expect(designationsService.productSearch).toHaveBeenCalledWith({
          ...noQuery('ministries'),
          keyword: 'cru',
          pagePath: '/search-results',
          start: 48,
          size: 48,
        });
      });

      it('sends the search event for the first batch only', () => {
        const params = { ...noQuery('people'), keyword: 'smith' };
        $ctrl.setParams(params);
        $ctrl.runSearch();
        take($ctrl.loadPage(null, 48));
        take($ctrl.loadPage(48, 48));

        expect(analyticsFactory.search).toHaveBeenCalledTimes(1);
        expect(analyticsFactory.search).toHaveBeenCalledWith(
          params,
          answer(PEOPLE),
        );
      });

      it('logs a later batch that fails and leaves the page error alone', () => {
        designationsService.productSearch.mockReturnValue(
          Observable.throw(new Error('boom')),
        );
        $ctrl.setParams({ ...noQuery('people'), keyword: 'smith' });
        $ctrl.runSearch();
        $ctrl.loadPage(48, 48).subscribe(
          () => {},
          () => {},
        );

        expect($log.error.logs[0][0]).toEqual('Error loading search results');
        expect($ctrl.searchError).toBe(false);
      });
    });

    describe('requests', () => {
      it('sends none itself: <load-more> sends and cancels them', () => {
        $ctrl.setParams({ ...noQuery(undefined), keyword: 'smith' });
        $ctrl.runSearch();

        expect(designationsService.productSearch).not.toHaveBeenCalled();
        expect(designationsService.ministriesList).not.toHaveBeenCalled();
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
        .mockReturnValue(Observable.of(answer(PEOPLE)));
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

    it('keeps the result grid inside a busy-marked area', () => {
      render('/search-results.html?q=smith');

      const busy = Array.from(element[0].querySelectorAll('[aria-busy]'));
      expect(busy.length).toBeGreaterThan(0);
      expect(busy.some((el) => el.querySelector('designation-grid'))).toBe(
        true,
      );
    });

    it('announces loading, then no results (EP-2323)', () => {
      const pending = new Subject();
      designationsService.productSearch.mockReturnValue(pending);
      render('/search-results.html?q=zzzz');

      expect(liveRegions()).toHaveLength(1);
      expect(liveText()).toEqual('Loading results…');
      // Read, not shown: the skeleton cards show it.
      const loading = liveRegions()[0].querySelector('p');
      expect(loading.classList.contains('sr-only')).toBe(true);

      $rootScope.$apply(() => pending.next(answer([])));

      expect(liveRegions()).toHaveLength(1);
      expect(liveText()).toEqual(
        'No giving opportunities found No results for “zzzz.” Check the spelling or try a different name or designation number.',
      );
      expect(liveRegions()[0].querySelector('a, button')).toBeNull();
      expect(element[0].textContent).not.toContain(
        'Your search did not find any results.',
      );
      expect(element[0].textContent).not.toContain('1-888-278-7233');
    });

    it('announces a failed search (EP-2323 stand-in words)', () => {
      designationsService.productSearch.mockReturnValue(
        Observable.throw(new Error('boom')),
      );
      render('/search-results.html?q=smith');

      expect(liveRegions()).toHaveLength(1);
      expect(liveText()).toEqual("We couldn't load results Please try again.");
      expect(liveRegions()[0].querySelector('a, button')).toBeNull();
      expect(element[0].textContent).not.toContain(
        'An error occurred while processing your search query.',
      );
    });

    it('has no <load-more> and asks for nothing on the Missionaries intro', () => {
      render('/search-results.html?type=people');

      expect(element[0].querySelector('load-more')).toBeNull();
      expect(designationsService.productSearch).not.toHaveBeenCalled();
      expect(designationsService.ministriesList).not.toHaveBeenCalled();
    });
  });

  describe('shared header', () => {
    const INTRO = 'Your giving has helped us become the largest mission agency';
    // Any "N result(s)" text in the page, hidden or not.
    const COUNT_TEXT = /\d[\d,]*\s*results?\b/;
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
        .mockReturnValue(Observable.of(answer(PEOPLE)));
      ['pageLoaded', 'search', 'setEvent', 'productViewDetailsEvent'].forEach(
        (m) => jest.spyOn(analyticsFactory, m).mockImplementation(() => {}),
      );
    }));

    const norm = (text) => (text || '').replace(/\s+/g, ' ').trim();
    const render = (url) => {
      $location.url(url);
      $rootScope.$digest();
      element = $compile('<search-page></search-page>')($rootScope.$new());
      $rootScope.$digest();
    };
    const all = (selector) => Array.from(element[0].querySelectorAll(selector));
    const one = (selector) => element[0].querySelector(selector);
    // The results heading, not the trust section's h2s (EP-2322).
    const resultsHeadings = () =>
      all('h2')
        .filter((h) => !h.closest('search-trust'))
        .map((h) => norm(h.textContent));
    // The count: the element whose own text is just "N result(s)".
    const countNode = () =>
      all('*').find((el) => /^\d[\d,]* results?$/.test(norm(el.textContent)));
    const searchAnswer = (found) => ({
      hits: PEOPLE,
      found,
      start: 0,
      next: null,
    });

    it.each([
      [
        '/search-results.html',
        'Search Giving Opportunities',
        'Search Giving Opportunities',
        'Search by missionary, ministry, or designation number',
      ],
      [
        '/search-results.html?type=people',
        'Give to Missionaries',
        'Give to Missionaries',
        'Search missionaries by first or last name',
      ],
      [
        '/search-results.html?type=ministries',
        'Give to Ministries',
        'Give to Ministries',
        'Search ministries',
      ],
      [
        '/search-results.html?type=featured',
        'Featured Giving Opportunities',
        'Give to Featured Opportunities',
        'Search featured giving opportunities',
      ],
    ])(
      'at %s shows the tab breadcrumb, one h1, the hint and its label',
      (url, crumb, title, hint) => {
        render(url);

        const navs = all('nav').filter(
          (nav) => nav.getAttribute('aria-label') === 'Breadcrumb',
        );
        expect(navs).toHaveLength(1);
        const home = navs[0].querySelector('a');
        expect(norm(home && home.textContent)).toEqual('Give Home');
        expect(home.getAttribute('href')).toEqual('/');
        const current = navs[0].querySelector('[aria-current="page"]');
        expect(norm(current && current.textContent)).toEqual(crumb);

        expect(all('h1').map((h) => norm(h.textContent))).toEqual([title]);

        const input = one('form input');
        expect(input.getAttribute('placeholder')).toEqual(hint);
        expect(input.id).toBeTruthy();
        const label = one(`label[for="${input.id}"]`);
        expect(norm(label && label.textContent)).toEqual(hint);
        expect(label.classList.contains('sr-only')).toBe(true);
      },
    );

    it('has a Search button that shows no text', () => {
      render('/search-results.html');

      const button = one('form button[type="submit"]');
      expect(button.getAttribute('aria-label')).toEqual('Search');
      expect(norm(button.textContent)).toEqual('');
    });

    it('names the pill group with the visible "Search in:" text', () => {
      render('/search-results.html');

      const group = one('[role="group"]');
      const ids = (group.getAttribute('aria-labelledby') || '')
        .split(/\s+/)
        .filter(Boolean);
      const labels = ids.map((id) => one(`[id="${id}"]`)).filter(Boolean);
      expect(labels.map((el) => norm(el.textContent)).join(' ')).toEqual(
        'Search in:',
      );
      expect(labels.some((el) => el.closest('.sr-only'))).toBe(false);
      expect(group.querySelectorAll('button')).toHaveLength(4);
    });

    it.each([
      [1, '1 result'],
      [1032, '1,032 results'],
    ])('shows found %s as "%s" beside the h2, not inside it', (found, text) => {
      designationsService.productSearch.mockReturnValue(
        Observable.of(searchAnswer(found)),
      );
      render('/search-results.html?q=smith');

      const count = countNode();
      const heading = one('h2');
      expect(norm(count && count.textContent)).toEqual(text);
      expect(norm(heading.textContent)).toEqual('All Giving Opportunities');
      expect(count.parentElement).toBe(heading.parentElement);
    });

    it('leaves the count out of the page on Featured after a search', () => {
      designationsService.productSearch.mockReturnValue(
        Observable.of(searchAnswer(1032)),
      );
      render('/search-results.html?type=featured&q=easter');

      expect(designationsService.productSearch).toHaveBeenCalled();
      expect(resultsHeadings()).toEqual(['Featured Giving Opportunities']);
      expect(element[0].textContent).not.toMatch(COUNT_TEXT);
    });

    it('drops an earlier count from the page while a new search is loading', () => {
      designationsService.productSearch.mockReturnValue(
        Observable.of(searchAnswer(1032)),
      );
      render('/search-results.html?q=smith');
      expect(norm(countNode() && countNode().textContent)).toEqual(
        '1,032 results',
      );

      // A request that never answers, like Observable.never().
      designationsService.productSearch.mockReturnValue(new Subject());
      $location.url('/search-results.html?q=jones');
      $rootScope.$digest();

      expect(designationsService.productSearch).toHaveBeenLastCalledWith(
        expect.objectContaining({ keyword: 'jones' }),
      );
      expect(resultsHeadings()).toEqual(['All Giving Opportunities']);
      expect(element[0].textContent).not.toMatch(COUNT_TEXT);
    });

    it('shows no results heading and keeps the intro on Missionaries with no query', () => {
      render('/search-results.html?type=people');

      expect(resultsHeadings()).toEqual([]);
      expect(norm(element[0].textContent)).toContain(INTRO);
    });
  });

  // EP-2322. The answer keys are deleted before merge, so this keeps the
  // bottom section's place on the page under test.
  describe('trust section and Need Help', () => {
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
        .mockReturnValue(Observable.of(answer(PEOPLE)));
      ['pageLoaded', 'search', 'setEvent', 'productViewDetailsEvent'].forEach(
        (m) => jest.spyOn(analyticsFactory, m).mockImplementation(() => {}),
      );
    }));

    const norm = (text) => (text || '').replace(/\s+/g, ' ').trim();
    const render = (url) => {
      $location.url(url);
      $rootScope.$digest();
      element = $compile('<search-page></search-page>')($rootScope.$new());
      $rootScope.$digest();
    };
    const headingsNamed = (name) =>
      Array.from(element[0].querySelectorAll('h2')).filter(
        (h) => norm(h.textContent) === name,
      );
    const isBefore = (a, b) =>
      Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

    it.each([
      ['All, browsing', '/search-results.html', null],
      ['All, after a search', '/search-results.html?q=smith', null],
      [
        'Featured, after a search',
        '/search-results.html?type=featured&q=x',
        null,
      ],
      ['Missionaries with no search', '/search-results.html?type=people', null],
      ['loading', '/search-results.html?q=smith', () => new Subject()],
      [
        'search failed',
        '/search-results.html?q=smith',
        () => Observable.throw(new Error('boom')),
      ],
      [
        'nothing found',
        '/search-results.html?q=zzzz',
        () => Observable.of(answer([])),
      ],
    ])(
      '%s: shows each heading once, below the results and outside the live and busy areas',
      (_label, url, result) => {
        if (result) {
          designationsService.productSearch.mockReturnValue(result());
        }
        render(url);

        const trust = headingsNamed('Give with confidence');
        const help = headingsNamed('Need Help?');
        expect([trust.length, help.length]).toEqual([1, 1]);
        expect(isBefore(trust[0], help[0])).toBe(true);
        const busy = element[0].querySelector('[aria-busy]');
        expect(busy).not.toBeNull();
        [trust[0], help[0]].forEach((h) => {
          expect(h.closest('[aria-live], [aria-busy]')).toBeNull();
          expect(isBefore(busy, h)).toBe(true);
        });
      },
    );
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
        .mockReturnValue(Observable.of(answer(PEOPLE)));
      ['pageLoaded', 'search', 'setEvent', 'productViewDetailsEvent'].forEach(
        (m) => jest.spyOn(analyticsFactory, m).mockImplementation(() => {}),
      );

      // Mounts the page at the given address, as a fresh page load would.
      mount = (url) => {
        $location.url(url);
        $rootScope.$digest();
        const ctrl = _$componentController_(module.name, {
          $scope: $rootScope.$new(),
          $element: angular.element('<div></div>'),
        });
        ctrl.$onInit();
        loadFirstBatch(ctrl);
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
      loadFirstBatch(ctrl);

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

  describe('C11 results in the card grid', () => {
    const TWO_PEOPLE = [
      PEOPLE[0],
      {
        name: 'Ann Lee',
        designationNumber: '0999999',
        path: '/designations/0/9/9/9/9/0999999.html',
        facet: 'person',
      },
    ];
    let $compile,
      $rootScope,
      $location,
      designationsService,
      analyticsFactory,
      element;

    beforeEach(angular.mock.module(module.name));

    beforeEach(inject((
      _$compile_,
      _$rootScope_,
      _$location_,
      _designationsService_,
      _analyticsFactory_,
    ) => {
      $compile = _$compile_;
      $rootScope = _$rootScope_;
      $location = _$location_;
      designationsService = _designationsService_;
      analyticsFactory = _analyticsFactory_;

      jest
        .spyOn(designationsService, 'ministriesList')
        .mockReturnValue(Observable.of(MINISTRIES));
      jest
        .spyOn(designationsService, 'productSearch')
        .mockReturnValue(Observable.of(answer(TWO_PEOPLE)));
      ['pageLoaded', 'search', 'setEvent', 'productViewDetailsEvent'].forEach(
        (m) => jest.spyOn(analyticsFactory, m).mockImplementation(() => {}),
      );
    }));

    const norm = (text) => (text || '').replace(/\s+/g, ' ').trim();
    const all = (selector, root = element[0]) =>
      Array.from(root.querySelectorAll(selector));
    const render = (url) => {
      $location.url(url);
      $rootScope.$digest();
      element = $compile('<search-page></search-page>')($rootScope.$new());
      $rootScope.$digest();
    };
    const goTo = (url) => {
      $location.url(url);
      $rootScope.$digest();
    };
    const labels = (word) =>
      all('*').filter(
        (el) =>
          norm(el.textContent) === word &&
          !Array.from(el.children).some((c) => norm(c.textContent) === word),
      );
    const cardNames = () =>
      all('designation-grid li designation-card').map((card) =>
        norm(
          card.querySelector('h1 a, h2 a, h3 a, h4 a, h5 a, h6 a').textContent,
        ),
      );
    const learnMore = (root) =>
      all('a', root).find((a) => norm(a.textContent) === 'Learn more');
    const liveText = () =>
      norm(element[0].querySelector('[aria-live]').textContent);

    it('C11.1 shows the results as cards in the grid, in order', () => {
      render('/search-results.html?q=smith');

      expect(all('designation-grid')).toHaveLength(1);
      expect(all('designation-grid li designation-card')).toHaveLength(2);
      expect(cardNames()).toEqual(['John and Jane Smith', 'Ann Lee']);
    });

    it('C11.2 leaves no copy of the old list', () => {
      render('/search-results.html?q=smith');

      all('product-config').forEach((el) =>
        expect(el.closest('designation-card')).not.toBeNull(),
      );
      ['John and Jane Smith', 'Ann Lee'].forEach((name) => {
        const links = all('a').filter((a) => norm(a.textContent) === name);
        expect(links).toHaveLength(1);
        expect(links[0].closest('designation-card')).not.toBeNull();
      });
    });

    it('C11.3 labels missionaries on the All tab', () => {
      render('/search-results.html?q=smith');

      expect(labels('Missionary')).toHaveLength(2);
    });

    it('C11.4 labels ministries on the All tab with no search', () => {
      render('/search-results.html');

      expect(labels('Ministry')).toHaveLength(1);
    });

    it.each([
      '/search-results.html?type=people&q=smith',
      '/search-results.html?fName=John&lName=Smith',
    ])('C11.5 shows no labels on Missionaries at %s', (url) => {
      render(url);

      expect(all('designation-card')).toHaveLength(2);
      expect(labels('Missionary')).toHaveLength(0);
    });

    it('C11.6 shows no labels on Ministries', () => {
      render('/search-results.html?type=ministries');

      expect(all('designation-card')).toHaveLength(1);
      expect(labels('Ministry')).toHaveLength(0);
    });

    it('C11.7 shows no labels on Featured', () => {
      designationsService.productSearch.mockReturnValue(
        Observable.of(answer(PEOPLE)),
      );
      render('/search-results.html?type=featured');

      expect(all('designation-card')).toHaveLength(1);
      expect(labels('Missionary')).toHaveLength(0);
      expect(labels('Ministry')).toHaveLength(0);
    });

    it('C11.8 turns labels off and on as the tab changes', () => {
      render('/search-results.html?q=smith');
      expect(labels('Missionary')).toHaveLength(2);

      goTo('/search-results.html?type=ministries&q=smith');
      expect(all('designation-card')).toHaveLength(2);
      expect(labels('Missionary')).toHaveLength(0);

      goTo('/search-results.html?q=smith');
      expect(labels('Missionary')).toHaveLength(2);
    });

    it('C11.9 keeps the grid in the busy area and out of the live region', () => {
      render('/search-results.html?q=smith');

      const grid = element[0].querySelector('designation-grid');
      expect(grid.closest('[aria-busy]')).not.toBeNull();
      expect(grid.closest('[aria-live]')).toBeNull();
      expect(all('[aria-live]')).toHaveLength(1);
      expect(
        element[0]
          .querySelector('[aria-live]')
          .querySelector('a, button, product-config, designation-card'),
      ).toBeNull();
    });

    it('C11.10 reads the loading text and shows 8 hidden skeleton cards and no real cards while loading (EP-2323)', () => {
      designationsService.productSearch.mockReturnValue(new Subject());
      render('/search-results.html?q=smith');

      expect(liveText()).toEqual('Loading results…');
      expect(all('designation-card')).toHaveLength(0);
      const skeletons = all('designation-grid li');
      expect(skeletons).toHaveLength(8);
      skeletons.forEach((li) =>
        expect(li.getAttribute('aria-hidden')).toEqual('true'),
      );
    });

    it('C11.11 shows the No results screen and no cards (EP-2323)', () => {
      designationsService.productSearch.mockReturnValue(
        Observable.of(answer([])),
      );
      render('/search-results.html?q=zzzz');

      expect(liveText()).toEqual(
        'No giving opportunities found No results for “zzzz.” Check the spelling or try a different name or designation number.',
      );
      expect(all('designation-card')).toHaveLength(0);
      expect(all('designation-grid li')).toHaveLength(0);
    });

    it('C11.12 shows the Missionaries intro with no cards and no requests', () => {
      render('/search-results.html?type=people');

      expect(norm(element[0].textContent)).toContain(
        'You can search our staff by first or last name.',
      );
      expect(all('designation-card')).toHaveLength(0);
      expect(designationsService.productSearch).not.toHaveBeenCalled();
      expect(designationsService.ministriesList).not.toHaveBeenCalled();
    });

    it('C11.13 shows the error screen and no cards (EP-2323)', () => {
      designationsService.productSearch.mockReturnValue(
        Observable.throw(new Error('boom')),
      );
      render('/search-results.html?q=smith');

      expect(liveText()).toEqual("We couldn't load results Please try again.");
      expect(all('designation-card')).toHaveLength(0);
      expect(all('designation-grid li')).toHaveLength(0);
    });

    it('C11.14 sends exactly one details event per Learn more click', () => {
      render('/search-results.html?q=smith');

      const root = element[0];
      const stop = (event) => event.preventDefault();
      root.addEventListener('click', stop, true);
      learnMore(all('designation-card')[0]).dispatchEvent(
        new MouseEvent('click', { bubbles: true, cancelable: true }),
      );
      root.removeEventListener('click', stop, true);

      expect(analyticsFactory.productViewDetailsEvent).toHaveBeenCalledTimes(1);
      expect(analyticsFactory.productViewDetailsEvent).toHaveBeenCalledWith(
        TWO_PEOPLE[0],
      );
    });

    it('C11.15 links an AEM path the same way the old page did', () => {
      render('/search-results.html?q=smith');

      const card = all('designation-card')[0];
      const name = all('a', card).find(
        (a) => norm(a.textContent) === 'John and Jane Smith',
      );
      expect(name.getAttribute('href')).toEqual('/content/give/us/en/0123456');
      expect(learnMore(card).getAttribute('href')).toEqual(
        '/content/give/us/en/0123456',
      );
    });

    it("C11.16 points every card's buttons at its own name", () => {
      render('/search-results.html?q=smith');

      const cards = all('designation-card');
      expect(cards).toHaveLength(2);
      const ids = cards.map((card) => {
        const name = norm(
          card.querySelector('h1 a, h2 a, h3 a, h4 a, h5 a, h6 a').textContent,
        );
        const give = card.querySelector('product-config');
        const refs = [
          give.getAttribute('described-by'),
          learnMore(card).getAttribute('aria-describedby'),
        ];
        const button = give.querySelector('button');
        if (button) {
          refs.push(button.getAttribute('aria-describedby'));
        }
        refs.forEach((id) => {
          expect(id).toBeTruthy();
          const targets = all(`[id="${id}"]`);
          expect(targets).toHaveLength(1);
          expect(norm(targets[0].textContent)).toEqual(name);
        });
        return refs[0];
      });
      expect(new Set(ids).size).toEqual(cards.length);
    });
  });

  // EP-2323: the first-load skeletons, the No results and error screens,
  // and where Browse and Retry put focus.
  describe('loading, no results and error states', () => {
    let $compile,
      $rootScope,
      $location,
      $timeout,
      designationsService,
      analyticsFactory,
      scope,
      element;

    beforeEach(angular.mock.module(module.name));

    beforeEach(inject((
      _$compile_,
      _$rootScope_,
      _$location_,
      _$timeout_,
      _designationsService_,
      _analyticsFactory_,
    ) => {
      $compile = _$compile_;
      $rootScope = _$rootScope_;
      $location = _$location_;
      $timeout = _$timeout_;
      designationsService = _designationsService_;
      analyticsFactory = _analyticsFactory_;

      jest
        .spyOn(designationsService, 'ministriesList')
        .mockReturnValue(Observable.of(MINISTRIES));
      jest
        .spyOn(designationsService, 'productSearch')
        .mockReturnValue(Observable.of(answer([])));
      ['pageLoaded', 'search', 'setEvent', 'productViewDetailsEvent'].forEach(
        (m) => jest.spyOn(analyticsFactory, m).mockImplementation(() => {}),
      );
    }));

    afterEach(() => {
      scope.$destroy();
      element.remove();
    });

    const norm = (text) => (text || '').replace(/\s+/g, ' ').trim();
    const all = (selector) => Array.from(element[0].querySelectorAll(selector));
    const one = (selector) => element[0].querySelector(selector);
    // In the document, so focus works.
    const render = (url) => {
      $location.url(url);
      $rootScope.$digest();
      scope = $rootScope.$new();
      element = $compile('<search-page></search-page>')(scope);
      document.body.appendChild(element[0]);
      $rootScope.$digest();
    };
    const live = () => one('[aria-live]');
    const liveText = () => norm(live().textContent);
    const resultsHeadings = () =>
      all('h2')
        .filter((h) => !h.closest('search-trust'))
        .map((h) => norm(h.textContent));
    const buttonNamed = (name) =>
      all('button').find((b) => norm(b.textContent) === name);
    const skeletons = () =>
      all('designation-grid li').filter(
        (li) => !li.querySelector('designation-card'),
      );
    const filterEvents = () =>
      analyticsFactory.setEvent.mock.calls.filter(
        ([name]) => name === 'search filter',
      ).length;

    describe('first load', () => {
      it.each([
        ['an All search', '/search-results.html?q=smith', 'search'],
        ['the Ministries list', '/search-results.html?type=ministries', 'list'],
        ['the Featured list', '/search-results.html?type=featured', 'search'],
      ])(
        'shows 8 skeleton cards for %s, hidden from screen readers, in the busy area, under the heading line',
        (_, url, source) => {
          const service =
            source === 'list'
              ? designationsService.ministriesList
              : designationsService.productSearch;
          service.mockReturnValue(new Subject());
          render(url);

          expect(skeletons()).toHaveLength(8);
          expect(all('designation-card')).toHaveLength(0);
          skeletons().forEach((li) => {
            expect(li.getAttribute('aria-hidden')).toEqual('true');
            expect(li.closest('[aria-live]')).toBeNull();
          });
          expect(
            skeletons()[0].closest('[aria-busy]').getAttribute('aria-busy'),
          ).toEqual('true');
          expect(resultsHeadings()).toHaveLength(1);
          expect(liveText()).toEqual('Loading results…');
        },
      );

      it('removes the skeletons once the first batch arrives', () => {
        const pending = new Subject();
        designationsService.productSearch.mockReturnValue(pending);
        render('/search-results.html?q=smith');
        expect(skeletons()).toHaveLength(8);

        $rootScope.$apply(() => {
          pending.next(answer(PEOPLE));
          pending.complete();
        });

        expect(skeletons()).toHaveLength(0);
        expect(all('designation-card')).toHaveLength(1);
        expect(liveText()).toEqual('');
        expect(one('[aria-busy]').getAttribute('aria-busy')).toEqual('false');
      });
    });

    describe('No results', () => {
      it('shows the badge, hidden and outside the live region, with the heading and line in it and Browse outside it', () => {
        render('/search-results.html?type=ministries&q=zzz');

        expect(resultsHeadings()).toEqual(['No ministries found']);
        expect(liveText()).toEqual(
          'No ministries found No results for “zzz.” Check the spelling or try a shorter ministry name.',
        );
        const badge = one('svg.give-search__badge');
        expect(badge.getAttribute('aria-hidden')).toEqual('true');
        expect(badge.closest('[aria-live]')).toBeNull();
        const browse = buttonNamed('Browse ministries');
        expect(browse.getAttribute('type')).toEqual('button');
        expect(browse.closest('[aria-live]')).toBeNull();
        expect(all('[aria-live]')).toHaveLength(1);
      });

      it('keeps the searched term in the line while the visitor types in the box', () => {
        render('/search-results.html?type=people&q=zzz');

        const input = one('#give-search-term');
        input.value = 'something else';
        angular.element(input).triggerHandler('input');

        expect(liveText()).toEqual(
          'No missionaries found No results for “zzz.” Check the spelling or try searching by first or last name only.',
        );
      });

      it("names an old link's first and last name", () => {
        render('/search-results.html?fName=John&lName=Smith');

        expect(liveText()).toContain('No results for “John Smith.”');
      });

      it.each([
        ['All', '/search-results.html', 'No giving opportunities found'],
        [
          'Ministries',
          '/search-results.html?type=ministries',
          'No ministries found',
        ],
      ])(
        'shows only the heading for the %s list with no search',
        (_, url, heading) => {
          designationsService.ministriesList.mockReturnValue(Observable.of([]));
          render(url);

          expect(resultsHeadings()).toEqual([heading]);
          expect(liveText()).toEqual(heading);
          expect(one('svg.give-search__badge')).not.toBeNull();
          expect(
            all('button').filter((b) => /^browse/i.test(norm(b.textContent))),
          ).toHaveLength(0);
        },
      );

      it('Browse moves focus to the search box once the page is drawn', () => {
        render('/search-results.html?type=ministries&q=zzz');

        buttonNamed('Browse ministries').click();
        const box = one('#give-search-term');
        expect(document.activeElement).not.toBe(box);

        $timeout.flush();

        expect(document.activeElement).toBe(box);
        expect(box.value).toEqual('');
        expect($location.search()).toEqual({ type: 'ministries' });
        expect(resultsHeadings()).toEqual(['Ministries']);
        expect(all('designation-card')).toHaveLength(MINISTRIES.length);
      });
    });

    describe('space around the screens', () => {
      const screenOn = () =>
        one('.give-search').classList.contains('give-search--screen');

      it('drops the space around the No results screen', () => {
        render('/search-results.html?type=people&q=zzz');
        expect(screenOn()).toBe(true);
      });

      it('drops the space around the error screen', () => {
        designationsService.productSearch.mockReturnValue(
          Observable.throw(new Error('boom')),
        );
        render('/search-results.html?type=people&q=smith');
        expect(screenOn()).toBe(true);
      });

      it('keeps it while loading, with cards and on the Missionaries intro', () => {
        const pending = new Subject();
        designationsService.productSearch.mockReturnValue(pending);
        render('/search-results.html?type=people&q=smith');
        expect(screenOn()).toBe(false);

        $rootScope.$apply(() => {
          pending.next(answer(PEOPLE));
          pending.complete();
        });
        expect(screenOn()).toBe(false);

        buttonNamed('Missionaries').click();
        expect(screenOn()).toBe(false);
      });
    });

    describe('error', () => {
      it('shows the stand-in error screen with Retry outside the live region and no heading line', () => {
        designationsService.ministriesList.mockReturnValue(
          Observable.throw(new Error('boom')),
        );
        render('/search-results.html?type=ministries');

        expect(resultsHeadings()).toEqual(["We couldn't load results"]);
        expect(liveText()).toEqual(
          "We couldn't load results Please try again.",
        );
        const retry = buttonNamed('Retry');
        expect(retry.getAttribute('type')).toEqual('button');
        expect(retry.closest('[aria-live]')).toBeNull();
        expect(
          one('svg.give-search__badge').getAttribute('aria-hidden'),
        ).toEqual('true');
        expect(all('designation-grid li')).toHaveLength(0);
      });

      it('Retry asks once more, shows the skeletons and moves focus to the results heading, with no second filter event', () => {
        const pending = new Subject();
        designationsService.productSearch
          .mockReturnValueOnce(Observable.throw(new Error('boom')))
          .mockReturnValueOnce(pending);
        render('/search-results.html?type=people&q=smith');
        expect(filterEvents()).toEqual(1);
        const address = $location.url();

        buttonNamed('Retry').click();
        const heading = one('h2.give-search__heading');
        expect(norm(heading.textContent)).toEqual('Missionaries');
        expect(document.activeElement).not.toBe(heading);

        $timeout.flush();

        expect(document.activeElement).toBe(heading);
        expect(designationsService.productSearch).toHaveBeenCalledTimes(2);
        expect(skeletons()).toHaveLength(8);
        expect(buttonNamed('Retry')).toBeUndefined();
        expect($location.url()).toEqual(address);
        expect(filterEvents()).toEqual(1);

        $rootScope.$apply(() => {
          pending.next(answer(PEOPLE));
          pending.complete();
        });

        expect(skeletons()).toHaveLength(0);
        expect(all('designation-card')).toHaveLength(1);
      });

      it('gives focus back to Retry when the retried list fails too', () => {
        const pending = new Subject();
        designationsService.productSearch
          .mockReturnValueOnce(Observable.throw(new Error('boom')))
          .mockReturnValueOnce(pending);
        render('/search-results.html?type=people&q=smith');

        buttonNamed('Retry').click();
        $timeout.flush();
        expect(document.activeElement).toBe(one('h2.give-search__heading'));

        $rootScope.$apply(() => pending.error(new Error('again')));
        $timeout.flush();

        expect(resultsHeadings()).toEqual(["We couldn't load results"]);
        expect(document.activeElement).toBe(buttonNamed('Retry'));
      });

      it('gives focus back to Retry when the retried list fails at once, in the same digest', () => {
        designationsService.productSearch.mockReturnValue(
          Observable.throw(new Error('boom')),
        );
        render('/search-results.html?type=people&q=smith');
        const retry = buttonNamed('Retry');
        retry.focus();

        retry.click();
        $timeout.flush();

        expect(designationsService.productSearch).toHaveBeenCalledTimes(2);
        expect(resultsHeadings()).toEqual(["We couldn't load results"]);
        expect(buttonNamed('Retry')).toBeTruthy();
        expect(document.activeElement).toBe(buttonNamed('Retry'));
      });

      it('leaves focus alone when the visitor moved it before the retried list failed', () => {
        const pending = new Subject();
        designationsService.productSearch
          .mockReturnValueOnce(Observable.throw(new Error('boom')))
          .mockReturnValueOnce(pending);
        render('/search-results.html?type=people&q=smith');

        buttonNamed('Retry').click();
        $timeout.flush();
        const box = one('#give-search-term');
        box.focus();

        $rootScope.$apply(() => pending.error(new Error('again')));
        // flush(0) runs any focus move without needing one to exist.
        $timeout.flush(0);

        expect(document.activeElement).toBe(box);
      });

      it('gives focus back to Retry only for the list Retry asked for', () => {
        designationsService.productSearch
          .mockReturnValueOnce(Observable.throw(new Error('boom')))
          .mockReturnValueOnce(new Subject());
        designationsService.ministriesList.mockReturnValue(
          Observable.throw(new Error('boom')),
        );
        render('/search-results.html?type=people&q=smith');

        buttonNamed('Retry').click();
        $timeout.flush();
        // A tab click before the retried list answers starts a new list,
        // and that one fails.
        all('button[aria-pressed]')
          .find((b) => norm(b.textContent) === 'Ministries')
          .click();
        $timeout.flush(0);

        expect(resultsHeadings()).toEqual(["We couldn't load results"]);
        expect(document.activeElement).not.toBe(buttonNamed('Retry'));
      });
    });
  });

  describe('search answer', () => {
    const ANSWER = { hits: PEOPLE, found: 1032, start: 0, next: 24 };
    let mount, designationsService, analyticsFactory;

    beforeEach(angular.mock.module(module.name));

    beforeEach(inject((
      _$componentController_,
      $location,
      $rootScope,
      _designationsService_,
      _analyticsFactory_,
    ) => {
      designationsService = _designationsService_;
      analyticsFactory = _analyticsFactory_;

      jest
        .spyOn(designationsService, 'ministriesList')
        .mockReturnValue(Observable.of(MINISTRIES));
      jest
        .spyOn(designationsService, 'productSearch')
        .mockReturnValue(Observable.of(ANSWER));
      ['pageLoaded', 'search', 'setEvent', 'productViewDetailsEvent'].forEach(
        (m) => jest.spyOn(analyticsFactory, m).mockImplementation(() => {}),
      );

      // Mounts the page at the given address, as a fresh page load would.
      mount = (url) => {
        $location.url(url);
        $rootScope.$digest();
        const ctrl = _$componentController_(module.name, {
          $scope: $rootScope.$new(),
          $element: angular.element('<div></div>'),
        });
        ctrl.$onInit();
        loadFirstBatch(ctrl);
        $rootScope.$digest();
        return ctrl;
      };
    }));

    // The params of the last productSearch call
    const sent = () => designationsService.productSearch.mock.lastCall[0];

    it('shows the hits, keeps found, and hands the whole answer to analytics', () => {
      const ctrl = mount('/search-results.html?q=smith');

      expect(ctrl.results).toEqual(PEOPLE);
      expect(ctrl.found).toEqual(1032);
      expect(analyticsFactory.search).toHaveBeenCalledWith(
        { ...noQuery(undefined), keyword: 'smith' },
        ANSWER,
      );
    });

    it('clears found while a new search loads', () => {
      const ctrl = mount('/search-results.html?q=smith');
      designationsService.productSearch.mockReturnValue(new Subject());

      ctrl.setParams({ ...noQuery(undefined), keyword: 'cru' });
      ctrl.runSearch();

      expect(ctrl.loading).toBe(true);
      expect(ctrl.found).toBeNull();
    });

    it.each([
      ['the ministries list', noQuery(undefined)],
      ['the Missionaries intro', noQuery('people')],
    ])('has no found for %s', (_, params) => {
      const ctrl = mount('/search-results.html?q=smith');

      ctrl.setParams(params);
      ctrl.runSearch();

      expect(ctrl.found).toBeNull();
    });

    it('clears found when it shows an error', () => {
      const ctrl = mount('/search-results.html?q=smith');

      ctrl.onList([], null, false, true);

      expect(ctrl.found).toBeNull();
    });

    it.each([
      ['All', '/search-results.html?q=city', '/search-results'],
      [
        'Ministries',
        '/search-results.html?q=city&type=ministries',
        '/search-results',
      ],
      [
        'a custom page',
        '/give/find-a-missionary.html?q=city',
        '/give/find-a-missionary',
      ],
      [
        'a path with no .html',
        '/search-results?q=city&type=ministries',
        '/search-results',
      ],
    ])('passes pagePath on %s', (_, url, pagePath) => {
      mount(url);

      expect(sent().pagePath).toEqual(pagePath);
    });

    it.each([
      ['Missionaries', '/search-results.html?q=jane&type=people'],
      ['an old name link', '/search-results.html?fName=John&lName=Smith'],
      ['Featured', '/search-results.html?q=easter&type=featured'],
    ])('passes no pagePath on %s', (_, url) => {
      mount(url);

      expect(sent()).not.toHaveProperty('pagePath');
    });

    it('keeps pagePath out of the page params and the analytics params', () => {
      const ctrl = mount('/search-results.html?q=city');

      expect(sent().pagePath).toEqual('/search-results');
      expect(ctrl.searchParams).not.toHaveProperty('pagePath');
      expect(analyticsFactory.search.mock.calls[0][0]).not.toHaveProperty(
        'pagePath',
      );
    });
  });

  // EP-2236 Part 1, Group B of the frozen test list. Cases are numbered as in
  // the list. Cru Greatest Needs is found by number, written here as a literal.
  describe('ministries order', () => {
    const ministry = (name, designationNumber) => ({
      name,
      designationNumber,
      facet: 'ministry',
    });
    const cgn = () => ministry('Cru Greatest Needs', '0763355');
    const names = (cards) => cards.map((c) => c.name);
    const numbers = (cards) => cards.map((c) => c.designationNumber);

    // L1 in the list, in AEM order.
    const makeL1 = () => [
      ministry(' Unto®', '0901952'),
      ministry('her.BIBLE', '0967201'),
      cgn(),
      ministry('Athletes in Action', '2863856'),
      ministry('Global Ministries Greatest Needs', '0703618'),
      ministry(' Jesus Film Project', '2592320'),
    ];
    const L1_NAMES = [
      ' Unto®',
      'her.BIBLE',
      'Cru Greatest Needs',
      'Athletes in Action',
      'Global Ministries Greatest Needs',
      ' Jesus Film Project',
    ];
    // L1 as the Ministries tab shows it.
    const L1_SORTED = [
      'Cru Greatest Needs',
      'Athletes in Action',
      'Global Ministries Greatest Needs',
      'her.BIBLE',
      ' Jesus Film Project',
      ' Unto®',
    ];

    let $ctrl, $location, $rootScope, designationsService, analyticsFactory;

    beforeEach(angular.mock.module(module.name));

    beforeEach(inject((
      _$componentController_,
      _$location_,
      _$rootScope_,
      _designationsService_,
      _analyticsFactory_,
    ) => {
      $location = _$location_;
      $rootScope = _$rootScope_;
      designationsService = _designationsService_;
      analyticsFactory = _analyticsFactory_;

      jest
        .spyOn(designationsService, 'ministriesList')
        .mockReturnValue(Observable.of(MINISTRIES));
      jest
        .spyOn(designationsService, 'productSearch')
        .mockReturnValue(Observable.of(answer(PEOPLE)));
      ['pageLoaded', 'search', 'setEvent', 'productViewDetailsEvent'].forEach(
        (m) => jest.spyOn(analyticsFactory, m).mockImplementation(() => {}),
      );

      $location.url('/search-results.html');
      $rootScope.$digest();

      $ctrl = _$componentController_(module.name, {
        $scope: $rootScope.$new(),
        $element: angular.element('<div></div>'),
      });
    }));

    const goTo = (url) => {
      $location.url(url);
      $rootScope.$digest();
    };

    it('B1: shows Cru Greatest Needs first and the rest A to Z on Ministries with no search', () => {
      const list = makeL1();
      designationsService.ministriesList.mockReturnValue(Observable.of(list));

      $ctrl.setParams(noQuery('ministries'));
      $ctrl.runSearch();
      loadFirstBatch($ctrl);

      expect(names($ctrl.results)).toEqual(L1_SORTED);
      expect($ctrl.results).toHaveLength(6);
      $ctrl.results.forEach((card) => expect(list).toContain(card));
      expect(designationsService.ministriesList).toHaveBeenCalledTimes(1);
      expect(designationsService.ministriesList).toHaveBeenCalledWith(
        '/search-results',
      );
      expect(designationsService.productSearch).not.toHaveBeenCalled();
      expect($ctrl.loading).toBe(false);
      expect($ctrl.searchError).toBe(false);
      expect($ctrl.found).toBeNull();
    });

    it.each([
      [
        'page load',
        () => {
          goTo('/search-results.html?type=ministries');
          $ctrl.$onInit();
        },
      ],
      [
        'a tab click from All',
        () => {
          $ctrl.$onInit();
          $ctrl.selectTab('ministries');
        },
      ],
      [
        'the back button after a search',
        () => {
          goTo('/search-results.html?type=ministries&q=cru');
          $ctrl.$onInit();
          goTo('/search-results.html?type=ministries');
        },
      ],
    ])('B2: keeps the order when Ministries is reached by %s', (_, reach) => {
      designationsService.ministriesList.mockReturnValue(
        Observable.of(makeL1()),
      );

      reach();
      loadFirstBatch($ctrl);

      expect(names($ctrl.results)).toEqual(L1_SORTED);
    });

    it('B3: shows every ministry in order when there are more than 48, 48 at a time', () => {
      // '50' down to '01'
      const twoDigits = Array.from({ length: 50 }, (_, i) =>
        String(50 - i).padStart(2, '0'),
      );
      const list = [
        ...twoDigits.map((n) => ministry(`Ministry ${n}`, `50000${n}`)),
        cgn(),
      ];
      designationsService.ministriesList.mockReturnValue(Observable.of(list));

      $ctrl.setParams(noQuery('ministries'));
      $ctrl.runSearch();
      loadFirstBatch($ctrl);

      const sorted = [
        'Cru Greatest Needs',
        ...[...twoDigits].reverse().map((n) => `Ministry ${n}`),
      ];
      // Load more hands the sorted list out 48 at a time (EP-2327).
      expect(names($ctrl.results)).toEqual(sorted.slice(0, 48));

      let second;
      $ctrl.loadPage(48, 48).subscribe((batch) => {
        second = batch;
      });
      expect(names(second.hits)).toEqual(sorted.slice(48));
      expect(second.found).toBe(51);
      expect(second.next).toBeNull();
    });

    it('B4: sorts A to Z with no 0763355 and puts a ministry with no name last', () => {
      designationsService.ministriesList.mockReturnValue(
        Observable.of([
          ministry('Sightline', '2579585'),
          ministry(null, '3000001'),
          ministry(' Unto®', '0901952'),
          ministry('Athletes in Action', '2863856'),
        ]),
      );

      $ctrl.setParams(noQuery('ministries'));
      $ctrl.runSearch();
      loadFirstBatch($ctrl);

      expect(numbers($ctrl.results)).toEqual([
        '2863856',
        '2579585',
        '0901952',
        '3000001',
      ]);
    });

    it.each([
      [
        'a search on the tab',
        () => {
          $ctrl.setParams({ ...noQuery('ministries'), keyword: 'cru' });
          $ctrl.runSearch();
          loadFirstBatch($ctrl);
          loadFirstBatch($ctrl);
        },
      ],
      [
        'page load',
        () => {
          goTo('/search-results.html?type=ministries&q=cru');
          $ctrl.$onInit();
          loadFirstBatch($ctrl);
        },
      ],
    ])(
      'B5: keeps the search order on Ministries with a search, reached by %s',
      (_, reach) => {
        const hits = [
          ministry(' Unto®', '0901952'),
          ministry('Athletes in Action', '2863856'),
          cgn(),
          ministry('her.BIBLE', '0967201'),
        ];
        designationsService.productSearch.mockReturnValue(
          Observable.of(answer(hits)),
        );

        reach();

        expect(names($ctrl.results)).toEqual([
          ' Unto®',
          'Athletes in Action',
          'Cru Greatest Needs',
          'her.BIBLE',
        ]);
        hits.forEach((hit, i) => expect($ctrl.results[i]).toBe(hit));
        expect($ctrl.found).toEqual(4);
        expect(designationsService.ministriesList).not.toHaveBeenCalled();
      },
    );

    it('B6: keeps AEM order on All with no search', () => {
      designationsService.ministriesList.mockReturnValue(
        Observable.of(makeL1()),
      );

      $ctrl.setParams(noQuery(undefined));
      $ctrl.runSearch();
      loadFirstBatch($ctrl);

      expect(names($ctrl.results)).toEqual(L1_NAMES);
    });

    it('B7: keeps AEM order on All after Ministries, with the same list object', () => {
      const list = makeL1();
      const saved = [...list];
      designationsService.ministriesList.mockReturnValue(Observable.of(list));

      $ctrl.setParams(noQuery('ministries'));
      $ctrl.runSearch();
      loadFirstBatch($ctrl);
      expect(names($ctrl.results)).toEqual(L1_SORTED);

      $ctrl.selectTab(undefined);
      loadFirstBatch($ctrl);
      expect(names($ctrl.results)).toEqual(L1_NAMES);

      expect(list).toHaveLength(saved.length);
      saved.forEach((card, i) => expect(list[i]).toBe(card));
    });

    it('B8: keeps the search order on All with a search', () => {
      designationsService.productSearch.mockReturnValue(
        Observable.of(
          answer([
            ministry(' Jesus Film Project', '2592320'),
            {
              name: 'John and Jane Smith',
              designationNumber: '0123456',
              facet: 'person',
            },
            cgn(),
            ministry('Athletes in Action', '2863856'),
          ]),
        ),
      );

      $ctrl.setParams({ ...noQuery(undefined), keyword: 'cru' });
      $ctrl.runSearch();
      loadFirstBatch($ctrl);

      expect(names($ctrl.results)).toEqual([
        ' Jesus Film Project',
        'John and Jane Smith',
        'Cru Greatest Needs',
        'Athletes in Action',
      ]);
    });
  });

  // EP-2237 Part 1, Group B of the frozen test list. Cases are numbered as in
  // the list. The grouping rules themselves are Group A, in featuredGroups.
  describe('featured groups', () => {
    // SET_F: Featured with no search.
    const SET_F = () => [
      card('Winter Bibles', '4000001', '2026-12-03', '2026-12-01', 'Unto®'),
      card(
        'Fall Freshmen',
        '4000002',
        '2026-09-01',
        '2026-09-01',
        'Campus Ministry',
      ),
      card('Year End Match', '4000003', '2026-12-10', '2026-12-01', null),
      card(
        'Film Teams',
        '4000004',
        '2026-09-20',
        '2026-09-01',
        'JESUS Film Project',
      ),
      card('Summer Aid', '4000005', '2026-06-15', '2026-06-01', 'Unto®'),
    ];
    const F_BY_DATE = [
      ['December', ['Year End Match', 'Winter Bibles']],
      ['September', ['Film Teams', 'Fall Freshmen']],
      ['June', ['Summer Aid']],
    ];
    const F_BY_MINISTRY = [
      ['Campus Ministry', ['Fall Freshmen']],
      ['JESUS Film Project', ['Film Teams']],
      ['Unto®', ['Winter Bibles', 'Summer Aid']],
      ['Other', ['Year End Match']],
    ];
    // SET_G: a Featured search for "easter".
    const SET_G = () => [
      card(
        'Easter Outreach',
        '5000001',
        '2027-03-20',
        '2027-03-01',
        'FamilyLife',
      ),
      card(
        'Easter Bibles',
        '5000002',
        '2027-03-25',
        '2027-03-01',
        'Athletes In Action',
      ),
      card('Easter Meals', '5000003', '2027-04-02', '2027-04-01', 'FamilyLife'),
    ];
    const G_BY_DATE = [
      ['April', ['Easter Meals']],
      ['March', ['Easter Bibles', 'Easter Outreach']],
    ];
    const G_BY_MINISTRY = [
      ['Athletes In Action', ['Easter Bibles']],
      ['FamilyLife', ['Easter Meals', 'Easter Outreach']],
    ];
    const person = (...args) => ({ ...card(...args), facet: 'person' });

    const norm = (text) => (text || '').replace(/\s+/g, ' ').trim();
    const all = (root, selector) => Array.from(root.querySelectorAll(selector));
    // Elements whose own text is exactly `text`, not wrappers around one.
    const own = (root, text) =>
      all(root, '*').filter(
        (el) =>
          norm(el.textContent) === text &&
          !Array.from(el.children).some((c) => norm(c.textContent) === text),
      );
    // The one switch button with this text.
    const switchButton = (root, text) => {
      const found = all(root, 'button').filter(
        (b) => norm(b.textContent) === text,
      );
      expect(found).toHaveLength(1);
      return found[0];
    };
    const expectPressed = (root, on, off) => {
      expect(switchButton(root, on).getAttribute('aria-pressed')).toEqual(
        'true',
      );
      expect(switchButton(root, off).getAttribute('aria-pressed')).toEqual(
        'false',
      );
    };
    const expectNoSwitch = (root) => {
      expect(own(root, 'By date')).toEqual([]);
      expect(own(root, 'By ministry')).toEqual([]);
    };
    const pill = (root, label) =>
      all(root, '[role="group"] button').find(
        (b) => norm(b.textContent) === label,
      );
    const cardNames = (root) => all(root, 'designation-card').map(nameOf);
    const resultsHeadings = (root) =>
      all(root, 'h2')
        .filter((h) => !h.closest('search-trust'))
        .map((h) => norm(h.textContent));
    const liveText = (root) =>
      norm(root.querySelector('[aria-live]').textContent);
    // Types a term in the search box and submits it.
    const searchFor = (root, term) => {
      const input = root.querySelector('form input');
      input.value = term;
      angular.element(input).triggerHandler('input');
      angular.element(root.querySelector('form')).triggerHandler('submit');
    };

    // Mounts <search-page> with the given module config. Each test gets a
    // fresh injector, the same as a page reload.
    const featuredPage = (config = angular.noop) => {
      const ctx = {};

      beforeEach(angular.mock.module(module.name, config));

      beforeEach(inject((
        $compile,
        $rootScope,
        $location,
        designationsService,
        analyticsFactory,
      ) => {
        Object.assign(ctx, {
          $compile,
          $rootScope,
          $location,
          designationsService,
        });
        jest
          .spyOn(designationsService, 'ministriesList')
          .mockReturnValue(Observable.of(MINISTRIES));
        jest
          .spyOn(designationsService, 'productSearch')
          .mockReturnValue(Observable.of(answer(SET_F())));
        ['pageLoaded', 'search', 'setEvent', 'productViewDetailsEvent'].forEach(
          (m) => jest.spyOn(analyticsFactory, m).mockImplementation(() => {}),
        );
      }));

      ctx.render = (url) => {
        ctx.$location.url(url);
        ctx.$rootScope.$digest();
        const element = ctx.$compile('<search-page></search-page>')(
          ctx.$rootScope.$new(),
        );
        ctx.$rootScope.$digest();
        return element[0];
      };
      ctx.goTo = (url) => {
        ctx.$location.url(url);
        ctx.$rootScope.$digest();
      };
      ctx.answerWith = (hits) =>
        ctx.designationsService.productSearch.mockReturnValue(
          Observable.of(answer(hits)),
        );
      ctx.search = () => ctx.designationsService.productSearch;
      return ctx;
    };

    describe('on the page', () => {
      const page = featuredPage();

      it('B1: shows the switch on Featured with results, with "By date" pressed, in the heading row', () => {
        const root = page.render('/search-results.html?type=featured');

        expect(page.search()).toHaveBeenCalledTimes(1);
        expect(page.search().mock.calls[0][0].type).toEqual('featured');
        const byDate = switchButton(root, 'By date');
        const byMinistry = switchButton(root, 'By ministry');
        [byDate, byMinistry].forEach((button) => {
          expect(button.tagName).toEqual('BUTTON');
          expect(button.getAttribute('type')).toEqual('button');
          expect(button.disabled).toBe(false);
          expect(button.getAttribute('tabindex')).not.toEqual('-1');
        });
        expectPressed(root, 'By date', 'By ministry');
        // The smallest element holding the h2 and both buttons is the
        // heading row: no grid and no group heading in it.
        let row = all(root, 'h2').find(
          (h) => norm(h.textContent) === 'Featured Giving Opportunities',
        );
        while (row && !(row.contains(byDate) && row.contains(byMinistry))) {
          row = row.parentElement;
        }
        expect(row).toBeTruthy();
        expect(row.querySelector('designation-grid')).toBeNull();
        expect(groupHeadings(row)).toEqual([]);
        expectGroups(root, F_BY_DATE);
      });

      it.each([
        ['/search-results.html', null, null],
        [
          '/search-results.html?type=people&q=smith',
          [
            person('Jane Smith', '0123456', null, null, 'Campus Ministry'),
            person('John Smith', '0123457', null, null, 'Unto®'),
          ],
          ['Jane Smith', 'John Smith'],
        ],
        ['/search-results.html?type=people', null, null],
        ['/search-results.html?type=ministries', null, null],
        ['/search-results.html?type=ministries&q=cru', MINISTRIES, null],
      ])('B2: shows no switch and no groups at %s', (url, hits, names) => {
        if (hits) {
          page.answerWith(hits);
        }
        const root = page.render(url);

        expectNoSwitch(root);
        expect(groupHeadings(root)).toEqual([]);
        expect(all(root, 'designation-grid').length).toBeLessThanOrEqual(1);
        if (names) {
          expect(all(root, 'designation-grid')).toHaveLength(1);
          expect(cardNames(root)).toEqual(names);
        }
      });

      it.each([
        [
          '/search-results.html?type=featured',
          // A list with no search: the heading alone (EP-2323).
          'No featured opportunities found',
        ],
        [
          '/search-results.html?type=featured&q=zzz',
          'No featured opportunities found No results for “zzz.” Check the spelling or try a different search term.',
        ],
      ])(
        'B3: shows no switch on Featured with no results at %s',
        (url, read) => {
          page.answerWith([]);
          const root = page.render(url);

          expectNoSwitch(root);
          expect(groupHeadings(root)).toEqual([]);
          expect(all(root, 'designation-grid')).toHaveLength(0);
          // The No results screen's heading replaces the results heading line.
          expect(resultsHeadings(root)).toEqual([
            'No featured opportunities found',
          ]);
          expect(liveText(root)).toEqual(read);
        },
      );

      it('B4: shows no switch while Featured is loading', () => {
        page.search().mockReturnValue(new Subject());
        const root = page.render('/search-results.html?type=featured');

        expectNoSwitch(root);
        expect(groupHeadings(root)).toEqual([]);
        expect(liveText(root)).toContain('Loading results…');
      });

      it('B4: shows no switch after Featured fails to load', () => {
        page.search().mockReturnValue(Observable.throw(new Error('boom')));
        const root = page.render('/search-results.html?type=featured');

        expectNoSwitch(root);
        expect(groupHeadings(root)).toEqual([]);
        // The error screen's heading replaces the results heading line.
        expect(resultsHeadings(root)).toEqual(["We couldn't load results"]);
        expect(liveText(root)).toEqual(
          "We couldn't load results Please try again.",
        );
      });

      it('B5: regroups on a click with no new request, and "By date" goes back', () => {
        const root = page.render('/search-results.html?type=featured');

        switchButton(root, 'By ministry').click();
        expect(page.search()).toHaveBeenCalledTimes(1);
        expect(page.designationsService.ministriesList).not.toHaveBeenCalled();
        expectPressed(root, 'By ministry', 'By date');
        expectGroups(root, F_BY_MINISTRY);

        switchButton(root, 'By ministry').click();
        expect(page.search()).toHaveBeenCalledTimes(1);
        expect(page.designationsService.ministriesList).not.toHaveBeenCalled();
        expectPressed(root, 'By ministry', 'By date');
        expectGroups(root, F_BY_MINISTRY);

        switchButton(root, 'By date').click();
        expect(page.search()).toHaveBeenCalledTimes(1);
        expectPressed(root, 'By date', 'By ministry');
        expectGroups(root, F_BY_DATE);
      });

      it.each([
        ['/search-results.html?type=featured', SET_F],
        ['/search-results.html?type=featured&q=easter', SET_G],
      ])('B6: leaves the address %s as it is', (url, set) => {
        page.answerWith(set());
        const root = page.render(url);

        switchButton(root, 'By ministry').click();
        expect(page.$location.url()).toEqual(url);

        switchButton(root, 'By date').click();
        expect(page.$location.url()).toEqual(url);
      });

      it('B7: keeps the choice after a new search from the search box', () => {
        const root = page.render('/search-results.html?type=featured');
        switchButton(root, 'By ministry').click();
        page.answerWith(SET_G());

        searchFor(root, 'easter');

        expect(page.search().mock.lastCall[0]).toEqual(
          expect.objectContaining({ keyword: 'easter', type: 'featured' }),
        );
        expectPressed(root, 'By ministry', 'By date');
        expectGroups(root, G_BY_MINISTRY);
      });

      it('B8: keeps the choice after back or forward to another Featured address', () => {
        page.answerWith(SET_G());
        const root = page.render('/search-results.html?type=featured&q=easter');
        switchButton(root, 'By ministry').click();
        page.answerWith(SET_F());

        page.goTo('/search-results.html?type=featured');

        expect(page.search()).toHaveBeenCalledTimes(2);
        expect(page.search().mock.lastCall[0].type).toEqual('featured');
        expect(page.search().mock.lastCall[0].keyword).toBeUndefined();
        expectPressed(root, 'By ministry', 'By date');
        expectGroups(root, F_BY_MINISTRY);
      });

      it('B9: keeps the choice across a search with no results', () => {
        const root = page.render('/search-results.html?type=featured');
        switchButton(root, 'By ministry').click();

        page.answerWith([]);
        searchFor(root, 'zzz');
        expectNoSwitch(root);

        page.answerWith(SET_G());
        searchFor(root, 'easter');
        expectPressed(root, 'By ministry', 'By date');
        expectGroups(root, G_BY_MINISTRY);
      });

      it.each(['Ministries', 'All Giving Opportunities', 'Missionaries'])(
        'B10: keeps the choice after going to %s and back',
        (label) => {
          const root = page.render('/search-results.html?type=featured');
          switchButton(root, 'By ministry').click();

          pill(root, label).click();
          expectNoSwitch(root);
          expect(groupHeadings(root)).toEqual([]);

          pill(root, 'Featured').click();
          expect(page.search()).toHaveBeenCalledTimes(2);
          expect(page.search().mock.lastCall[0].type).toEqual('featured');
          expect(page.search().mock.lastCall[0].keyword).toBeUndefined();
          expectPressed(root, 'By ministry', 'By date');
          expectGroups(root, F_BY_MINISTRY);
        },
      );

      it('B11: groups a Featured search from the address', () => {
        page.answerWith(SET_G());
        const root = page.render('/search-results.html?type=featured&q=easter');

        expect(page.search().mock.lastCall[0]).toEqual(
          expect.objectContaining({ keyword: 'easter', type: 'featured' }),
        );
        expectPressed(root, 'By date', 'By ministry');
        expectGroups(root, G_BY_DATE);

        switchButton(root, 'By ministry').click();
        expectGroups(root, G_BY_MINISTRY);
      });

      it('B11: groups a Featured search from the search box', () => {
        const root = page.render('/search-results.html?type=featured');
        page.answerWith(SET_G());

        searchFor(root, 'easter');

        expectPressed(root, 'By date', 'By ministry');
        expectGroups(root, G_BY_DATE);
      });

      it('B12: shows featured cards ungrouped on the All tab', () => {
        page.answerWith([
          person('Jane Easter', '0123456', null, null, 'Campus Ministry'),
          card(
            'Easter Bibles',
            '5000002',
            '2027-03-25',
            '2027-03-01',
            'Athletes In Action',
          ),
          {
            ...card('Cru Greatest Needs', '0763355', null, null, null),
            facet: 'ministry',
          },
          card(
            'Easter Meals',
            '5000003',
            '2027-04-02',
            '2027-04-01',
            'FamilyLife',
          ),
          card('Easter No Date', '5000004', null, null, null),
        ]);
        const root = page.render('/search-results.html?q=easter');

        expect(all(root, 'designation-grid')).toHaveLength(1);
        expect(cardNames(root)).toEqual([
          'Jane Easter',
          'Easter Bibles',
          'Cru Greatest Needs',
          'Easter Meals',
          'Easter No Date',
        ]);
        expect(groupHeadings(root)).toEqual([]);
        expectNoSwitch(root);
      });

      it('B14: a page where "By ministry" was chosen', () => {
        const root = page.render('/search-results.html?type=featured');

        switchButton(root, 'By ministry').click();

        expectPressed(root, 'By ministry', 'By date');
      });

      it('B14: starts the next page load at "By date"', () => {
        page.answerWith(SET_G());
        const root = page.render('/search-results.html?type=featured&q=easter');

        expectPressed(root, 'By date', 'By ministry');
        expectGroups(root, G_BY_DATE);
      });
    });

    describe('translation', () => {
      const asked = [];
      // Each string angular-translate is asked for, shown with a marker as a
      // stand-in language would be.
      const page = featuredPage(($provide, $translateProvider) => {
        $provide.factory('fakeLanguage', () => (id) => {
          asked.push(id);
          return `[xx] ${id}`;
        });
        $translateProvider.useMissingTranslationHandler('fakeLanguage');
      });

      afterEach(() => {
        asked.length = 0;
      });

      it('B13: sends the switch and "Other" wording through translate', () => {
        page.answerWith([
          ...SET_F(),
          card('Loose End', '4000006', null, null, null),
        ]);
        const root = page.render('/search-results.html?type=featured');
        const lastGroup = () => groupsIn(root).slice(-1)[0];

        switchButton(root, '[xx] By date');
        switchButton(root, '[xx] By ministry');
        expect(lastGroup()).toEqual(['[xx] Other', ['Loose End']]);

        switchButton(root, '[xx] By ministry').click();
        expect(lastGroup()).toEqual([
          '[xx] Other',
          ['Year End Match', 'Loose End'],
        ]);
        expect(asked).toEqual(
          expect.arrayContaining(['By date', 'By ministry', 'Other']),
        );
      });
    });
  });
});
