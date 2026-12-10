// Answer-key tests for EP-2320 (T10, search page shell).
// Written from docs/superpowers/specs/2026-12-10-EP-2320-search-shell-design.md
// before any app code. Each test names the acceptance criterion it proves.
// Criterion 26 (no sideways scroll at 320px) needs a real browser and is
// checked by hand.
import angular from 'angular';
import 'angular-mocks';
import fs from 'fs';
import path from 'path';
import { Observable } from 'rxjs/Observable';
import { Subject } from 'rxjs/Subject';
import 'rxjs/add/observable/of';
import 'rxjs/add/observable/throw';

import searchResultsModule from 'app/searchResults/searchResults.component';

// Jest runs from the repo root.
const ROOT = process.cwd();
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');

const TABS = [
  'All Giving Opportunities',
  'Missionaries',
  'Ministries',
  'Featured',
];

const MINISTRIES = [
  {
    name: 'Cru Greatest Needs',
    designationNumber: '0763355',
    path: '/designations/0/7/6/3/3/0763355.html',
    facet: 'ministry',
  },
];
const PEOPLE = [
  {
    name: 'John and Jane Smith',
    designationNumber: '0123456',
    campaignPage: null,
    path: '/designations/0/1/2/3/4/0123456.html',
    facet: 'person',
  },
];
const FEATURED = [
  {
    name: 'Christmas Offering',
    designationNumber: '2843442',
    campaignPage: 'xmas2026',
    path: '/content/give/us/en/campaigns/xmas2026.html',
    facet: 'featured',
  },
];

describe('EP-2320 answer key: search page shell', () => {
  let $compile, $rootScope, $location, $browser;
  let designationsService, analyticsFactory, element;

  beforeEach(angular.mock.module(searchResultsModule.name));

  beforeEach(inject((
    _$compile_,
    _$rootScope_,
    _$location_,
    _$browser_,
    _designationsService_,
    _analyticsFactory_,
  ) => {
    $compile = _$compile_;
    $rootScope = _$rootScope_;
    $location = _$location_;
    $browser = _$browser_;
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
  }));

  // ---- helpers -------------------------------------------------------------

  function load(url, tag = 'search-results') {
    $location.url(url);
    $rootScope.$digest();
    element = $compile(`<${tag}></${tag}>`)($rootScope.$new());
    $rootScope.$digest();
    return element[0];
  }

  const root = () => element[0];
  const text = (el = root()) => el.textContent.replace(/\s+/g, ' ').trim();
  const tabButtons = () =>
    Array.from(root().querySelectorAll('button')).filter((b) =>
      TABS.includes(b.textContent.trim()),
    );
  const tab = (name) => tabButtons().find((b) => b.textContent.trim() === name);
  const pressedTabs = () =>
    tabButtons()
      .filter((b) => b.getAttribute('aria-pressed') === 'true')
      .map((b) => b.textContent.trim());
  const form = () => root().querySelector('form');
  const box = () =>
    form().querySelector(
      'input[type="search"], input[type="text"], input:not([type])',
    );

  function submitSearch(term) {
    box().value = term;
    box().dispatchEvent(new Event('input'));
    const event = new Event('submit', { bubbles: true, cancelable: true });
    form().dispatchEvent(event);
    $rootScope.$digest();
    return event;
  }

  function clickTab(name) {
    tab(name).click();
    $rootScope.$digest();
  }

  function goTo(url) {
    $location.url(url);
    $rootScope.$digest();
  }

  function clearCalls() {
    designationsService.ministriesList.mockClear();
    designationsService.productSearch.mockClear();
    analyticsFactory.search.mockClear();
    analyticsFactory.setEvent.mockClear();
  }

  const requestCount = () =>
    designationsService.ministriesList.mock.calls.length +
    designationsService.productSearch.mock.calls.length;

  function watchHistory() {
    const spy = jest.spyOn($browser, 'url');
    return () => spy.mock.calls.filter((args) => args.length > 0);
  }

  // ---- loading the page ----------------------------------------------------

  describe('loading the page', () => {
    it('1: no query opens All and shows the ministries list', () => {
      load('/search-results.html');
      expect(pressedTabs()).toEqual(['All Giving Opportunities']);
      expect(designationsService.ministriesList).toHaveBeenCalledWith(
        '/search-results',
      );
      expect(designationsService.productSearch).not.toHaveBeenCalled();
      expect(text()).toContain('Cru Greatest Needs');
    });

    it('2: ?type=ministries opens Ministries with the ministries list', () => {
      load('/search-results.html?type=ministries');
      expect(pressedTabs()).toEqual(['Ministries']);
      expect(designationsService.ministriesList).toHaveBeenCalledWith(
        '/search-results',
      );
      expect(designationsService.productSearch).not.toHaveBeenCalled();
    });

    it('2: ?type=featured opens Featured with a featured search and no keyword', () => {
      designationsService.productSearch.mockReturnValue(
        Observable.of(FEATURED),
      );
      load('/search-results.html?type=featured');
      expect(pressedTabs()).toEqual(['Featured']);
      expect(designationsService.productSearch).toHaveBeenCalledTimes(1);
      const params = designationsService.productSearch.mock.calls[0][0];
      expect(params.type).toEqual('featured');
      expect(params.keyword).toBeFalsy();
      expect(text()).toContain('Christmas Offering');
    });

    it('2: ?type=people opens Missionaries with the intro text and no request', () => {
      load('/search-results.html?type=people');
      expect(pressedTabs()).toEqual(['Missionaries']);
      expect(requestCount()).toBe(0);
      expect(text()).toContain(
        'Your giving has helped us become the largest mission agency',
      );
      expect(text()).toContain(
        'You can search our staff by first or last name.',
      );
    });

    it('3: ?q=smith opens All and searches smith with no type', () => {
      load('/search-results.html?q=smith');
      expect(pressedTabs()).toEqual(['All Giving Opportunities']);
      expect(designationsService.productSearch).toHaveBeenCalledTimes(1);
      const params = designationsService.productSearch.mock.calls[0][0];
      expect(params.keyword).toEqual('smith');
      expect(params.type).toBeFalsy();
      expect(box().value).toEqual('smith');
    });

    it('4: ?type=ministries&q=city searches city on Ministries', () => {
      load('/search-results.html?type=ministries&q=city');
      expect(pressedTabs()).toEqual(['Ministries']);
      expect(designationsService.productSearch).toHaveBeenCalledWith(
        expect.objectContaining({ keyword: 'city', type: 'ministries' }),
      );
      expect(designationsService.ministriesList).not.toHaveBeenCalled();
    });

    it.each([
      '/search-results.html?fName=John&lName=Smith',
      '/search-results.html?fName=John&lName=Smith&type=people',
    ])('5: %s runs a name search on Missionaries', (url) => {
      load(url);
      expect(pressedTabs()).toEqual(['Missionaries']);
      expect(designationsService.productSearch).toHaveBeenCalledWith(
        expect.objectContaining({
          first_name: 'John',
          last_name: 'Smith',
          type: 'people',
        }),
      );
      expect(text()).toContain('Search Results for John Smith');
    });

    it('5: a name link opens Missionaries whatever type says, and keeps q', () => {
      load('/search-results.html?fName=John&type=ministries&q=jr');
      expect(pressedTabs()).toEqual(['Missionaries']);
      expect(designationsService.productSearch).toHaveBeenCalledWith(
        expect.objectContaining({
          first_name: 'John',
          keyword: 'jr',
          type: 'people',
        }),
      );
    });

    it('6: an unknown type opens All', () => {
      load('/search-results.html?type=bogus');
      expect(pressedTabs()).toEqual(['All Giving Opportunities']);
      expect(designationsService.ministriesList).toHaveBeenCalled();
    });

    it.each([
      '/search-results.html?fName=John&lName=Smith',
      '/search-results.html?type=bogus',
      '/search-results.html?q=smith&type=ministries',
    ])('7: loading %s never rewrites the address', (url) => {
      load(url);
      expect($location.url()).toEqual(url);
    });
  });

  // ---- searching -----------------------------------------------------------

  describe('searching', () => {
    it('8: submitting does not reload and searches the term on the current tab', () => {
      load('/search-results.html?type=ministries');
      clearCalls();
      const event = submitSearch('city');
      expect(event.defaultPrevented).toBe(true);
      expect(designationsService.productSearch).toHaveBeenCalledWith(
        expect.objectContaining({ keyword: 'city', type: 'ministries' }),
      );
      expect(pressedTabs()).toEqual(['Ministries']);
    });

    it('9: the address gets q and the tab type; fName and lName are removed', () => {
      load('/search-results.html?type=people&fName=John&lName=Smith');
      submitSearch('jane');
      expect($location.search()).toEqual({ type: 'people', q: 'jane' });
    });

    it('9: the term is trimmed before it goes into the address', () => {
      load('/search-results.html?type=ministries');
      submitSearch('  city  ');
      expect($location.search()).toEqual({ type: 'ministries', q: 'city' });
      expect(designationsService.productSearch).toHaveBeenCalledWith(
        expect.objectContaining({ keyword: 'city' }),
      );
    });

    it('9: a search on All puts only q in the address', () => {
      load('/search-results.html');
      submitSearch('smith');
      expect($location.search()).toEqual({ q: 'smith' });
    });

    it('10: a blank search clears q and shows the tab no-term view', () => {
      load('/search-results.html?type=ministries&q=city');
      clearCalls();
      submitSearch('   ');
      expect($location.search()).toEqual({ type: 'ministries' });
      expect(designationsService.ministriesList).toHaveBeenCalled();
      expect(designationsService.productSearch).not.toHaveBeenCalled();
    });

    it('11: one search adds one history entry and runs one request', () => {
      load('/search-results.html?type=ministries');
      clearCalls();
      const urlWrites = watchHistory();
      submitSearch('city');
      expect(requestCount()).toBe(1);
      expect(urlWrites()).toHaveLength(1);
      expect(urlWrites()[0][1]).toBeFalsy(); // not a replace
    });
  });

  // ---- switching tabs ------------------------------------------------------

  describe('switching tabs', () => {
    it('12 and 13: a tab click clears the term and shows the tab no-term view', () => {
      load('/search-results.html?type=ministries&q=city');
      clearCalls();
      clickTab('Missionaries');
      expect(pressedTabs()).toEqual(['Missionaries']);
      expect(box().value).toEqual('');
      expect($location.search()).toEqual({ type: 'people' });
      expect(requestCount()).toBe(0);
      expect(text()).toContain(
        'You can search our staff by first or last name.',
      );
    });

    it('13: a tab click removes fName and lName', () => {
      load('/search-results.html?type=people&fName=John&lName=Smith');
      clickTab('Ministries');
      expect($location.search()).toEqual({ type: 'ministries' });
      expect(designationsService.ministriesList).toHaveBeenCalled();
    });

    it('13: clicking All leaves no type in the address', () => {
      load('/search-results.html?type=featured&q=easter');
      clickTab('All Giving Opportunities');
      expect($location.search()).toEqual({});
    });

    it('14: clicking the open tab with no term does nothing', () => {
      load('/search-results.html');
      clearCalls();
      const urlWrites = watchHistory();
      clickTab('All Giving Opportunities');
      expect(requestCount()).toBe(0);
      expect(urlWrites()).toHaveLength(0);
      expect(pressedTabs()).toEqual(['All Giving Opportunities']);
    });
  });

  // ---- back and forward ----------------------------------------------------

  describe('back and forward', () => {
    it('15: going back shows the earlier tab and term and searches again', () => {
      load('/search-results.html?type=ministries');
      submitSearch('city');
      clickTab('Missionaries');
      clearCalls();

      goTo('/search-results.html?type=ministries&q=city');

      expect(pressedTabs()).toEqual(['Ministries']);
      expect(box().value).toEqual('city');
      expect(designationsService.productSearch).toHaveBeenCalledWith(
        expect.objectContaining({ keyword: 'city', type: 'ministries' }),
      );
    });

    it('15: going forward to a tab view shows it without a term', () => {
      load('/search-results.html?q=smith');
      clearCalls();
      goTo('/search-results.html?type=featured');
      expect(pressedTabs()).toEqual(['Featured']);
      expect(box().value).toEqual('');
      expect(designationsService.productSearch).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'featured' }),
      );
    });

    it('16: leaving the search page runs no request and keeps the state', () => {
      load('/search-results.html?type=ministries&q=city');
      clearCalls();
      goTo('/cart.html');
      expect(requestCount()).toBe(0);
      expect(pressedTabs()).toEqual(['Ministries']);
      expect(box().value).toEqual('city');
    });

    it('17: an address change with the same tab and term runs no request', () => {
      load('/search-results.html?type=ministries&q=city');
      clearCalls();
      goTo('/search-results.html?q=city&type=ministries');
      expect(requestCount()).toBe(0);
    });
  });

  // ---- results and states --------------------------------------------------

  describe('results and states', () => {
    it('18: a result shows its name link, number, Give a Gift and Learn more', () => {
      load('/search-results.html?q=smith');
      const links = Array.from(root().querySelectorAll('a')).filter(
        (a) => a.getAttribute('href') === '/0123456',
      );
      expect(links.map((a) => text(a))).toEqual(
        expect.arrayContaining(['John and Jane Smith', 'Learn more']),
      );
      expect(text()).toContain('#0123456');
      const give = root().querySelector(
        'product-config[product-code="0123456"]',
      );
      expect(give).not.toBeNull();
      expect(text(give)).toContain('Give a Gift');
    });

    it('18: a featured result passes its campaign page to Give a Gift', () => {
      designationsService.productSearch.mockReturnValue(
        Observable.of(FEATURED),
      );
      load('/search-results.html?type=featured');
      const give = root().querySelector(
        'product-config[product-code="2843442"]',
      );
      expect(give).not.toBeNull();
      expect(give.getAttribute('campaign-page')).toEqual('xmas2026');
    });

    it('19: Learn more fires the details event for that result', () => {
      load('/search-results.html?q=smith');
      const learnMore = Array.from(root().querySelectorAll('a')).find(
        (a) => text(a) === 'Learn more',
      );
      angular.element(learnMore).triggerHandler('click');
      expect(analyticsFactory.productViewDetailsEvent).toHaveBeenCalledWith(
        expect.objectContaining({ designationNumber: '0123456' }),
      );
    });

    it('20 and 25: a running request shows loading and marks the results busy', () => {
      const pending = new Subject();
      designationsService.productSearch.mockReturnValue(pending);
      load('/search-results.html?q=smith');
      expect(root().querySelector('[aria-busy="true"]')).not.toBeNull();
      expect(text()).toMatch(/loading/i);

      $rootScope.$apply(() => pending.next(PEOPLE));

      expect(root().querySelector('[aria-busy="true"]')).toBeNull();
      expect(text()).toContain('John and Jane Smith');
    });

    it('20: a failed request shows the error text', () => {
      designationsService.productSearch.mockReturnValue(
        Observable.throw(new Error('boom')),
      );
      load('/search-results.html?q=smith');
      expect(text()).toContain(
        'An error occurred while processing your search query. Please try again.',
      );
    });

    it('20: a search with no results shows the no-results text', () => {
      designationsService.productSearch.mockReturnValue(Observable.of([]));
      load('/search-results.html?q=zzzz');
      expect(text()).toContain(
        'Your search did not find any results. Please try again.',
      );
    });

    it('21: a late answer from an older request never replaces newer results', () => {
      const older = new Subject();
      const OTHER = [
        {
          name: 'Rachel Jones',
          designationNumber: '0456789',
          path: '/designations/0/4/5/6/7/0456789.html',
          facet: 'person',
        },
      ];
      designationsService.productSearch
        .mockReturnValueOnce(older)
        .mockReturnValueOnce(Observable.of(OTHER));
      load('/search-results.html?q=smith');
      submitSearch('jones');
      expect(text()).toContain('Rachel Jones');

      $rootScope.$apply(() => older.next(PEOPLE));

      expect(text()).toContain('Rachel Jones');
      expect(text()).not.toContain('John and Jane Smith');
    });
  });

  describe('results and states, late answers', () => {
    it('21: a late ministries list never replaces a newer tab', () => {
      const olderList = new Subject();
      designationsService.ministriesList.mockReturnValue(olderList);
      designationsService.productSearch.mockReturnValue(
        Observable.of(FEATURED),
      );
      load('/search-results.html');
      clickTab('Featured');
      expect(text()).toContain('Christmas Offering');

      $rootScope.$apply(() => olderList.next(MINISTRIES));

      expect(text()).toContain('Christmas Offering');
      expect(text()).not.toContain('Cru Greatest Needs');
    });
  });

  // ---- look and access -----------------------------------------------------

  describe('look and access', () => {
    it('3: the root holds the search, results and bottom areas in that order', () => {
      load('/search-results.html');
      const areas = Array.from(root().querySelector('.give-search').children);
      const searchIdx = areas.findIndex((a) => a.contains(form()));
      const resultsIdx = areas.findIndex(
        (a) => a.matches('[aria-busy]') || a.querySelector('[aria-busy]'),
      );
      expect(searchIdx).toBeGreaterThanOrEqual(0);
      expect(resultsIdx).toBeGreaterThan(searchIdx);
      expect(areas.length).toBeGreaterThan(resultsIdx + 1);
      const bottom = areas[areas.length - 1];
      expect(bottom.contains(form())).toBe(false);
      expect(bottom.querySelector('[aria-busy]')).toBeNull();
    });

    it('4: the search form has a Search submit button', () => {
      load('/search-results.html');
      const submit = Array.from(
        form().querySelectorAll('button[type="submit"], input[type="submit"]'),
      ).find((b) => (b.textContent || b.value).trim() === 'Search');
      expect(submit).toBeDefined();
    });

    it('22: the page has one .give-search root', () => {
      load('/search-results.html');
      expect(root().querySelectorAll('.give-search')).toHaveLength(1);
    });

    it('22: every rule in _search-redesign.scss is under .give-search', () => {
      const file = 'src/assets/scss/_search-redesign.scss';
      expect(fs.existsSync(path.join(ROOT, file))).toBe(true);
      const selectors = topLevelSelectors(read(file));
      expect(selectors.length).toBeGreaterThan(0);
      selectors.forEach((sel) => {
        expect(sel).toMatch(/^\.give-search(?![\w-])/);
      });
    });

    it('23: _search.scss is gone and styles.scss imports the new file instead', () => {
      expect(
        fs.existsSync(path.join(ROOT, 'src/assets/scss/_search.scss')),
      ).toBe(false);
      const styles = read('src/assets/scss/styles.scss');
      expect(styles).not.toMatch(/@(import|use)\s+['"]search['"]/);
      expect(styles).toMatch(/@(import|use)\s+['"]search-redesign['"]/);
    });

    it('23: none of the old search classes appear in the page', () => {
      load('/search-results.html?q=smith');
      [
        'is-row',
        'is-advanced',
        'is-type-links',
        'is-search-main',
        'is-results-divider',
        'search-results-header',
      ].forEach((cls) => {
        expect(root().querySelector(`.${cls}`)).toBeNull();
      });
    });

    it('24: the search box has an accessible label', () => {
      load('/search-results.html');
      const input = box();
      const labelText = (el) =>
        el ? el.textContent.replace(/\s+/g, ' ').trim() : '';
      const byFor = input.id
        ? labelText(root().querySelector(`label[for="${input.id}"]`))
        : '';
      const byWrap = labelText(input.closest('label'));
      const byAria = (input.getAttribute('aria-label') || '').trim();
      const byLabelledBy = (input.getAttribute('aria-labelledby') || '')
        .split(/\s+/)
        .filter(Boolean)
        .map((id) =>
          labelText(
            document.getElementById(id) || root().querySelector(`#${id}`),
          ),
        )
        .join(' ')
        .trim();
      expect(Boolean(byFor || byWrap || byAria || byLabelledBy)).toBe(true);
    });

    it('24: the four tabs are buttons in design order, only the current one pressed', () => {
      load('/search-results.html?type=ministries');
      const buttons = tabButtons();
      expect(buttons.map((b) => b.textContent.trim())).toEqual(TABS);
      buttons.forEach((b) => {
        expect(b.tagName).toBe('BUTTON');
        expect(b.getAttribute('type')).toBe('button');
        expect(['true', 'false']).toContain(b.getAttribute('aria-pressed'));
      });
      expect(pressedTabs()).toEqual(['Ministries']);
    });
  });

  // ---- analytics and wiring ------------------------------------------------

  describe('analytics and wiring', () => {
    it('27: page load fires once, not again on in-place searches', () => {
      load('/search-results.html');
      submitSearch('smith');
      clickTab('Ministries');
      expect(analyticsFactory.pageLoaded).toHaveBeenCalledTimes(1);
    });

    it('28: the search event fires with params and results after a search', () => {
      load('/search-results.html');
      submitSearch('smith');
      expect(analyticsFactory.search).toHaveBeenCalledWith(
        expect.objectContaining({ keyword: 'smith' }),
        PEOPLE,
      );
    });

    it('28: the search event does not fire when the search fails', () => {
      designationsService.productSearch.mockReturnValue(
        Observable.throw(new Error('boom')),
      );
      load('/search-results.html');
      submitSearch('smith');
      expect(analyticsFactory.search).not.toHaveBeenCalled();
    });

    it('29: a tab click with no server search does not fire search filter', () => {
      load('/search-results.html');
      clickTab('Ministries');
      clickTab('Missionaries');
      expect(analyticsFactory.setEvent).not.toHaveBeenCalledWith(
        'search filter',
      );
      submitSearch('smith');
      expect(analyticsFactory.setEvent).toHaveBeenCalledWith('search filter');
    });

    it('29: the search filter event fires for a search on a tab, not on All', () => {
      load('/search-results.html');
      submitSearch('smith');
      expect(analyticsFactory.setEvent).not.toHaveBeenCalledWith(
        'search filter',
      );
      clickTab('Ministries');
      submitSearch('city');
      expect(analyticsFactory.setEvent).toHaveBeenCalledWith('search filter');
    });

    it('30: <search-results> still mounts the page from router and webpack entry', () => {
      expect(read('webpack.config.js')).toContain(
        "'app/searchResults/searchResults.component.js'",
      );
      expect(read('src/app/main/main.component.js')).toMatch(
        /url: '\/search-results\.html',\s*template: '<search-results><\/search-results>'/,
      );
      load('/search-results.html');
      expect(root().querySelector('.give-search')).not.toBeNull();
    });
  });
});

// Returns every selector that opens a top-level rule (or a rule directly inside
// a top-level @media/@supports block), with comments removed.
function topLevelSelectors(scss) {
  const src = scss.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  const out = [];
  let depth = 0;
  let buf = '';
  const stack = [];
  for (const ch of src) {
    if (ch === '{') {
      const head = buf.trim();
      const parentIsAt = stack.length === 1 && stack[0].startsWith('@');
      if (depth === 0 && !head.startsWith('@')) {
        head.split(',').forEach((s) => out.push(s.trim()));
      } else if (depth === 1 && parentIsAt && !head.startsWith('@')) {
        head.split(',').forEach((s) => out.push(s.trim()));
      }
      stack.push(head);
      depth++;
      buf = '';
    } else if (ch === '}') {
      stack.pop();
      depth--;
      buf = '';
    } else if (ch === ';') {
      buf = '';
    } else {
      buf += ch;
    }
  }
  return out.filter(Boolean);
}
