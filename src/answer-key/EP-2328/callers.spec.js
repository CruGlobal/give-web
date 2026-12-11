// Answer-key tests for EP-2328 (T11), AC22 to AC25: the callers of
// productSearch. Written from
// docs/superpowers/specs/2026-12-11-EP-2328-search-service-design.md before
// any app code. Each test names the acceptance criterion it proves.
//
// productSearch is mocked to return the new answer shape
// ({ hits: Card[], found, start, next }). The tests look at what the user sees
// (the rendered page or picker), the params sent to productSearch, and
// window.digitalData.
import angular from 'angular';
import 'angular-mocks';
import { Observable } from 'rxjs/Observable';
import 'rxjs/add/observable/of';
import { TestScheduler } from 'rxjs/testing/TestScheduler';

import searchPageModule from 'app/searchResults/searchPage/searchPage.component';
import giftSearchViewModule from 'common/components/giftViews/giftSearchView/giftSearchView.component';
import analyticsModule from 'app/analytics/analytics.factory';

const card = (overrides) => ({
  key: overrides.designationNumber,
  facet: 'person',
  name: null,
  designationNumber: null,
  campaignPage: null,
  replacementDesignationNumber: null,
  path: null,
  type: 'Staff',
  orgId: 'cru',
  ministry: null,
  startDate: null,
  startMonth: null,
  hasCoverPhoto: null,
  summary: null,
  photo: null,
  ...overrides,
});

const SMITH = card({
  name: 'John and Jane Smith',
  designationNumber: '0123456',
  path: '/content/give/us/en/designations/0/1/2/3/4/0123456.html',
});
const JONES = card({
  name: 'Bob and Ann Jones',
  designationNumber: '0654321',
  path: '/content/give/us/en/designations/0/6/5/4/3/0654321.html',
});
const GREATEST_NEEDS = card({
  facet: 'ministry',
  name: 'Cru Greatest Needs',
  designationNumber: '0763355',
  path: '/greatest-needs',
  type: null,
});

// A first batch of a bigger search: 2 hits shown, 1032 found in all.
const ANSWER = { hits: [SMITH, JONES], found: 1032, start: 0, next: 24 };
const EMPTY_ANSWER = { hits: [], found: 0, start: 0, next: null };

const PAGE_NO_RESULTS =
  'Your search did not find any results. Please try again.';

const stubAnalytics = (analyticsFactory, methods) =>
  methods.forEach((m) =>
    jest.spyOn(analyticsFactory, m).mockImplementation(() => {}),
  );

const textOf = (element) => element[0].textContent.replace(/\s+/g, ' ');

describe('EP-2328 answer key: callers', () => {
  describe('search page', () => {
    let $compile, $rootScope, $location, $componentController;
    let designationsService;

    beforeEach(angular.mock.module(searchPageModule.name));

    beforeEach(inject((
      _$compile_,
      _$rootScope_,
      _$location_,
      _$componentController_,
      _designationsService_,
      analyticsFactory,
    ) => {
      $compile = _$compile_;
      $rootScope = _$rootScope_;
      $location = _$location_;
      $componentController = _$componentController_;
      designationsService = _designationsService_;

      jest
        .spyOn(designationsService, 'productSearch')
        .mockReturnValue(Observable.of(ANSWER));
      jest
        .spyOn(designationsService, 'ministriesList')
        .mockReturnValue(Observable.of([GREATEST_NEEDS]));
      stubAnalytics(analyticsFactory, [
        'pageLoaded',
        'search',
        'setEvent',
        'productViewDetailsEvent',
      ]);
    }));

    // Renders the page at the address, as a fresh page load would.
    const render = (url) => {
      $location.url(url);
      $rootScope.$digest();
      const element = $compile('<search-page></search-page>')(
        $rootScope.$new(),
      );
      $rootScope.$digest();
      return element;
    };

    // Starts the page controller at the address.
    const mount = (url) => {
      $location.url(url);
      $rootScope.$digest();
      const ctrl = $componentController(searchPageModule.name, {
        $scope: $rootScope.$new(),
      });
      ctrl.$onInit();
      $rootScope.$digest();
      return ctrl;
    };

    const sentParams = () => {
      expect(designationsService.productSearch).toHaveBeenCalledTimes(1);
      return designationsService.productSearch.mock.calls[0][0];
    };

    it('AC22: a search shows the hits of the answer and keeps found on the controller', () => {
      const element = render('/search-results.html?q=smith');

      const text = textOf(element);
      expect(text).toContain('John and Jane Smith');
      expect(text).toContain('#0123456');
      expect(text).toContain('Bob and Ann Jones');
      expect(text).toContain('#0654321');
      expect(text).not.toContain(PAGE_NO_RESULTS);
      expect(element.isolateScope().$ctrl.found).toEqual(1032);
    });

    it('AC22: an answer with no hits shows the no-results message and found 0', () => {
      designationsService.productSearch.mockReturnValue(
        Observable.of(EMPTY_ANSWER),
      );

      const element = render('/search-results.html?q=zzzz');

      expect(textOf(element)).toContain(PAGE_NO_RESULTS);
      expect(element.isolateScope().$ctrl.found).toEqual(0);
    });

    it('AC22: the ministries list (All, no search) still shows its cards', () => {
      const element = render('/search-results.html');

      expect(designationsService.productSearch).not.toHaveBeenCalled();
      expect(textOf(element)).toContain('Cru Greatest Needs');
      expect(textOf(element)).not.toContain(PAGE_NO_RESULTS);
    });

    it.each([
      ['All', '/search-results.html?q=city'],
      ['Ministries', '/search-results.html?q=city&type=ministries'],
    ])(
      'AC23: a search on %s passes pagePath, the page path without .html',
      (_, url) => {
        mount(url);

        expect(sentParams()).toEqual(
          expect.objectContaining({
            keyword: 'city',
            pagePath: '/search-results',
          }),
        );
      },
    );

    it('AC23: pagePath follows a custom page path', () => {
      mount('/give/find-a-missionary.html?q=city&type=ministries');

      expect(sentParams()).toEqual(
        expect.objectContaining({ pagePath: '/give/find-a-missionary' }),
      );
    });

    it.each([
      ['Missionaries', '/search-results.html?q=jane&type=people'],
      ['an old name link', '/search-results.html?fName=John&lName=Smith'],
      ['Featured', '/search-results.html?type=featured'],
      ['Featured with a term', '/search-results.html?q=easter&type=featured'],
    ])('AC23: a search on %s does not pass pagePath', (_, url) => {
      mount(url);

      expect(sentParams()).not.toEqual(
        expect.objectContaining({ pagePath: expect.anything() }),
      );
    });
  });

  describe('search page to analytics', () => {
    let $rootScope, $location, $componentController, $window;

    beforeEach(angular.mock.module(searchPageModule.name));

    beforeEach(inject((
      _$rootScope_,
      _$location_,
      _$componentController_,
      _$window_,
      designationsService,
      analyticsFactory,
    ) => {
      $rootScope = _$rootScope_;
      $location = _$location_;
      $componentController = _$componentController_;
      $window = _$window_;
      $window.digitalData = { cart: {} };
      $window.dataLayer = [];

      jest
        .spyOn(designationsService, 'productSearch')
        .mockReturnValue(Observable.of(ANSWER));
      // search is left real: this checks what reaches digitalData.
      stubAnalytics(analyticsFactory, [
        'pageLoaded',
        'setEvent',
        'productViewDetailsEvent',
      ]);
    }));

    it('AC25: a search on the page reports found (1032), not the 2 hits shown, as onsiteSearchResults', () => {
      $location.url('/search-results.html?q=smith');
      $rootScope.$digest();
      const ctrl = $componentController(searchPageModule.name, {
        $scope: $rootScope.$new(),
      });
      ctrl.$onInit();
      $rootScope.$digest();

      expect($window.digitalData.page.pageInfo.onsiteSearchTerm).toEqual(
        'smith',
      );
      expect($window.digitalData.page.pageInfo.onsiteSearchResults).toEqual(
        1032,
      );
    });
  });

  describe('analyticsFactory.search', () => {
    let analyticsFactory, $window;

    beforeEach(angular.mock.module(analyticsModule.name, 'environment'));

    beforeEach(inject((_analyticsFactory_, _$window_) => {
      analyticsFactory = _analyticsFactory_;
      $window = _$window_;
      $window.digitalData = { cart: {} };
      $window.dataLayer = [];
    }));

    it('AC25: onsiteSearchResults is found, not the number of hits in the batch', () => {
      const hits = Array.from({ length: 24 }, (_, i) =>
        card({ name: `Person ${i}`, designationNumber: `01234${i + 10}` }),
      );

      analyticsFactory.search(
        { keyword: 'smith', type: 'people' },
        { hits, found: 1032, start: 0, next: 24 },
      );

      expect($window.digitalData.page.pageInfo).toEqual(
        expect.objectContaining({
          onsiteSearchTerm: 'smith',
          onsiteSearchFilter: 'people',
          onsiteSearchResults: 1032,
        }),
      );
    });

    it('AC25: a search with found 0 reports 0 results, as today', () => {
      analyticsFactory.search({ keyword: 'zzzz' }, EMPTY_ANSWER);

      expect($window.digitalData.page.pageInfo.onsiteSearchResults).toEqual(0);
    });
  });

  describe('profile gift picker', () => {
    let $rootScope, designationsService, scheduler, element, onSelection;

    beforeEach(angular.mock.module(giftSearchViewModule.name));

    beforeEach(inject(($compile, _$rootScope_, _designationsService_) => {
      $rootScope = _$rootScope_;
      designationsService = _designationsService_;

      // The picker waits 600ms after typing. Run that wait on a test
      // scheduler so it can be flushed at once.
      scheduler = new TestScheduler();
      const originalDebounceTime = Observable.prototype.debounceTime;
      jest
        .spyOn(Observable.prototype, 'debounceTime')
        .mockImplementation(function (dueTime) {
          return originalDebounceTime.call(this, dueTime, scheduler);
        });

      jest
        .spyOn(designationsService, 'productSearch')
        .mockReturnValue(Observable.of(ANSWER));

      const scope = $rootScope.$new();
      onSelection = jest.fn();
      scope.onSelection = onSelection;
      element = $compile(
        '<gift-search-view selectable="radio" select-label="Select" on-selection="onSelection(selectedRecipient)"></gift-search-view>',
      )(scope);
      // jsdom only fires a radio's change event when it is in the document.
      document.body.appendChild(element[0]);
      $rootScope.$digest();
    }));

    afterEach(() => {
      element.remove();
    });

    const typeSearch = (text) => {
      const input = angular.element(
        element[0].querySelector('input[type="text"]'),
      );
      input.val(text);
      input.triggerHandler('input');
      scheduler.flush();
      $rootScope.$digest();
    };

    it('AC24: asks with size 100 and shows the hits as today', () => {
      typeSearch('Joe');

      expect(designationsService.productSearch).toHaveBeenCalledTimes(1);
      expect(designationsService.productSearch).toHaveBeenCalledWith(
        expect.objectContaining({ keyword: 'Joe', size: 100 }),
      );
      const text = textOf(element);
      expect(text).toContain('John and Jane Smith');
      expect(text).toContain('#0123456');
      expect(text).toContain('Bob and Ann Jones');
      expect(text).toContain('#0654321');
      expect(text).not.toContain('No search results found.');
    });

    it('AC24: picking a hit hands its number and name to the parent, as today', () => {
      typeSearch('Joe');

      const radios = element[0].querySelectorAll('input[type="radio"]');
      expect(radios).toHaveLength(2);
      radios[1].click();
      $rootScope.$digest();

      expect(onSelection).toHaveBeenLastCalledWith(
        expect.objectContaining({
          designationNumber: '0654321',
          designationName: 'Bob and Ann Jones',
        }),
      );
    });

    it('AC24: no hits still shows the no-results state', () => {
      designationsService.productSearch.mockReturnValue(
        Observable.of(EMPTY_ANSWER),
      );

      typeSearch('zzzz');

      expect(textOf(element)).toContain('No search results found.');
      expect(textOf(element)).not.toContain('John and Jane Smith');
    });
  });
});
