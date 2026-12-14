// Answer-key tests for EP-2321 (T12): the shared search header. Written from
// the EP-2321 spec before any app code. Each test names the acceptance
// criterion it proves.
//
// The search service is mocked. The tests render the real search page at an
// address and look at what a visitor or a screen reader gets: text, links,
// headings, names and the box's value. They don't depend on class names,
// except sr-only, which the spec fixes.
import angular from 'angular';
import 'angular-mocks';
import { Observable } from 'rxjs/Observable';
import 'rxjs/add/observable/of';
import 'rxjs/add/observable/throw';
import 'rxjs/add/observable/never';

import searchPageModule from 'app/searchResults/searchPage/searchPage.component';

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

const answer = (hits, found) => ({
  hits,
  found,
  start: 0,
  next: found > hits.length ? hits.length : null,
});
// A first batch of a bigger search: 2 hits shown, 1,032 found in all.
const BIG = answer([SMITH, JONES], 1032);

const TABS = [
  {
    name: 'All Giving Opportunities',
    browse: '/search-results.html',
    search: '/search-results.html?q=smith',
    crumb: 'Search Giving Opportunities',
    title: 'Search Giving Opportunities',
    hint: 'Search by missionary, ministry, or designation number',
    heading: 'All Giving Opportunities',
  },
  {
    name: 'Missionaries',
    browse: '/search-results.html?type=people',
    search: '/search-results.html?type=people&q=smith',
    crumb: 'Give to Missionaries',
    title: 'Give to Missionaries',
    hint: 'Search missionaries by first or last name',
    heading: 'Missionaries',
  },
  {
    name: 'Ministries',
    browse: '/search-results.html?type=ministries',
    search: '/search-results.html?type=ministries&q=smith',
    crumb: 'Give to Ministries',
    title: 'Give to Ministries',
    hint: 'Search ministries',
    heading: 'Ministries',
  },
  {
    name: 'Featured',
    browse: '/search-results.html?type=featured',
    search: '/search-results.html?type=featured&q=easter',
    crumb: 'Featured Giving Opportunities',
    title: 'Give to Featured Opportunities',
    hint: 'Search featured giving opportunities',
    heading: 'Featured Giving Opportunities',
  },
];
const [ALL, MISSIONARIES, MINISTRIES, FEATURED] = TABS;
const tabRows = TABS.map((tab) => [tab.name, tab]);

const norm = (text) => (text || '').replace(/\s+/g, ' ').trim();
const TAB_HEADINGS = TABS.map((tab) => tab.heading);
const INTRO = 'Your giving has helped us become the largest mission agency';

describe('EP-2321 answer key: shared search header', () => {
  let $compile, $rootScope, $location, designationsService;

  beforeEach(angular.mock.module(searchPageModule.name));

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
      .spyOn(designationsService, 'productSearch')
      .mockReturnValue(Observable.of(BIG));
    jest
      .spyOn(designationsService, 'ministriesList')
      .mockReturnValue(Observable.of([GREATEST_NEEDS]));
    ['pageLoaded', 'search', 'setEvent', 'productViewDetailsEvent'].forEach(
      (method) =>
        jest.spyOn(analyticsFactory, method).mockImplementation(() => {}),
    );
  }));

  // Renders the page at the address, as a fresh page load would. Returns the
  // page's root DOM node.
  const render = (url) => {
    $location.url(url);
    $rootScope.$digest();
    const element = $compile('<search-page></search-page>')($rootScope.$new());
    $rootScope.$digest();
    return element[0];
  };

  const text = (root) => norm(root.textContent);

  // The accessible name from aria-label, or from the text aria-labelledby
  // points at (looked up inside the page, which isn't in the document).
  const nameOf = (root, node) => {
    const label = node.getAttribute('aria-label');
    if (label) {
      return norm(label);
    }
    const ids = node.getAttribute('aria-labelledby');
    if (!ids) {
      return '';
    }
    return norm(
      ids
        .split(/\s+/)
        .map((id) => {
          const target = root.querySelector(`[id="${id}"]`);
          return target ? target.textContent : '';
        })
        .join(' '),
    );
  };

  const breadcrumb = (root) =>
    [...root.querySelectorAll('nav')].find(
      (nav) => nameOf(root, nav) === 'Breadcrumb',
    );
  const titles = (root) =>
    [...root.querySelectorAll('h1')].map((h) => norm(h.textContent));
  const headings = (root) =>
    [...root.querySelectorAll('h2')].map((h) => norm(h.textContent));
  const resultsHeading = (root, tab) =>
    [...root.querySelectorAll('h2')].find(
      (h) => norm(h.textContent) === tab.heading,
    );
  const form = (root) => root.querySelector('form');
  const box = (root) => form(root).querySelector('input');
  const submitButton = (root) =>
    form(root).querySelector('button[type="submit"], button:not([type])');
  const pillGroup = (root) =>
    [...root.querySelectorAll('[role="group"]')].find((group) =>
      /^Search in:?$/.test(nameOf(root, group)),
    );
  const pills = (root) => [...pillGroup(root).querySelectorAll('button')];
  const pill = (root, name) =>
    pills(root).find((button) => norm(button.textContent) === name);
  // The count: the first element whose own text is just "N result(s)" and
  // that is shown (not inside .sr-only, .ng-hide or [hidden]).
  const countNode = (root) =>
    [...root.querySelectorAll('*')].find(
      (node) =>
        /^\d[\d,]* results?$/.test(norm(node.textContent)) &&
        !node.closest('.sr-only, .ng-hide, [hidden]'),
    );
  const count = (root) => {
    const node = countNode(root);
    return node ? norm(node.textContent) : null;
  };
  // Any "N result(s)" text anywhere in the page, even hidden or
  // screen-reader-only. "No count" means none at all.
  const anyCountText = (root) => {
    const found = root.textContent.match(/\d[\d,]*\s*results?\b/);
    return found ? norm(found[0]) : null;
  };
  // Results headings that match any tab's heading.
  const tabHeadings = (root) =>
    headings(root).filter((heading) => TAB_HEADINGS.includes(heading));

  const click = (node) => {
    angular.element(node).triggerHandler('click');
    $rootScope.$digest();
  };
  const searchFor = (root, term) => {
    angular.element(box(root)).val(term).triggerHandler('input');
    angular.element(form(root)).triggerHandler('submit');
    $rootScope.$digest();
  };

  // The header a visitor sees for a tab, as one object, so a failure shows
  // every part at once.
  const header = (root) => {
    const nav = breadcrumb(root);
    const current = nav && nav.querySelector('[aria-current="page"]');
    return {
      crumb: current ? norm(current.textContent) : null,
      titles: titles(root),
      hint: box(root).getAttribute('placeholder'),
      // Trimmed: after a search the box may keep the spaces that were typed.
      boxValue: box(root).value.trim(),
    };
  };

  describe('AC1: breadcrumb', () => {
    it.each(tabRows)(
      'on %s, a Breadcrumb nav links Give Home to / and ends with the tab',
      (_, tab) => {
        const root = render(tab.browse);
        const nav = breadcrumb(root);

        expect(nav).toBeTruthy();
        const links = [...nav.querySelectorAll('a')];
        const home = links.find((a) => norm(a.textContent) === 'Give Home');
        expect(home).toBeTruthy();
        expect(home.getAttribute('href')).toEqual('/');

        const current = nav.querySelector('[aria-current="page"]');
        expect(current).toBeTruthy();
        expect(norm(current.textContent)).toEqual(tab.crumb);
        expect(current.closest('a')).toBeNull();
        expect(current.querySelector('a')).toBeNull();
        expect(links.map((a) => norm(a.textContent))).not.toContain(tab.crumb);
        // Give Home comes first, then the tab's label.
        expect(text(nav).indexOf('Give Home')).toBeLessThan(
          text(nav).indexOf(tab.crumb),
        );
      },
    );
  });

  describe('AC2: title', () => {
    it.each(tabRows)('on %s, the one h1 is the tab title', (_, tab) => {
      expect(titles(render(tab.browse))).toEqual([tab.title]);
    });

    it.each(tabRows)(
      'on %s with a search, the h1 stays the tab title',
      (_, tab) => {
        expect(titles(render(tab.search))).toEqual([tab.title]);
      },
    );
  });

  describe('AC3 and AC4: search box hint and label', () => {
    it.each(tabRows)('on %s, the box hint is the tab hint', (_, tab) => {
      expect(box(render(tab.browse)).getAttribute('placeholder')).toEqual(
        tab.hint,
      );
    });

    it.each(tabRows)(
      'on %s, a screen-reader-only label tied to the box reads the hint',
      (_, tab) => {
        const root = render(tab.browse);
        const input = box(root);

        expect(input.id).toBeTruthy();
        const label = root.querySelector(`label[for="${input.id}"]`);
        expect(label).toBeTruthy();
        expect(norm(label.textContent)).toEqual(tab.hint);
        expect(label.classList.contains('sr-only')).toBe(true);
      },
    );
  });

  describe('AC3 to AC5: one search box', () => {
    it.each(tabRows)(
      'on %s with a search, the page has one form and one search box',
      (_, tab) => {
        const root = render(tab.search);

        expect(root.querySelectorAll('form')).toHaveLength(1);
        expect(
          root.querySelectorAll(
            'input[type="search"], input[type="text"], input:not([type])',
          ),
        ).toHaveLength(1);
      },
    );
  });

  describe('AC5: search button', () => {
    it('shows no text and is named Search', () => {
      const button = submitButton(render(ALL.browse));

      expect(button).toBeTruthy();
      expect(norm(button.textContent)).toEqual('');
      expect(button.getAttribute('aria-label')).toEqual('Search');
    });

    it('still searches the trimmed term on the current tab, and the header stays on it', () => {
      const root = render(MINISTRIES.browse);

      searchFor(root, '  city  ');

      expect(designationsService.productSearch).toHaveBeenLastCalledWith(
        expect.objectContaining({ keyword: 'city', type: 'ministries' }),
      );
      expect(header(root)).toEqual({
        crumb: MINISTRIES.crumb,
        titles: [MINISTRIES.title],
        hint: MINISTRIES.hint,
        boxValue: 'city',
      });
      expect(count(root)).toEqual('1,032 results');
    });
  });

  describe('AC6 and AC7: Search in pills', () => {
    it('shows a visible "Search in:" and names the pill group with it', () => {
      const root = render(ALL.browse);

      const visible = [...root.querySelectorAll('*')].find(
        (node) =>
          norm(node.textContent) === 'Search in:' &&
          !node.classList.contains('sr-only') &&
          !node.closest('.sr-only'),
      );
      expect(visible).toBeTruthy();
      expect(pillGroup(root)).toBeTruthy();
      // "Search in:" comes before the first pill.
      expect(
        visible.compareDocumentPosition(pills(root)[0]) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });

    it.each(tabRows)(
      'on %s, the four pills are buttons in design order and only that tab is pressed',
      (name, tab) => {
        const root = render(tab.browse);

        expect(pills(root).map((b) => norm(b.textContent))).toEqual(
          TABS.map((t) => t.name),
        );
        expect(
          pills(root)
            .filter((b) => b.getAttribute('aria-pressed') === 'true')
            .map((b) => norm(b.textContent)),
        ).toEqual([name]);
      },
    );
  });

  describe('AC8: a pill click moves the whole header', () => {
    it.each(TABS.filter((t) => t !== ALL).map((t) => [t.name, t]))(
      'from a search on All, clicking %s shows its header and empties the box',
      (name, tab) => {
        const root = render(ALL.search);
        expect(box(root).value).toEqual('smith');

        click(pill(root, name));

        expect(header(root)).toEqual({
          crumb: tab.crumb,
          titles: [tab.title],
          hint: tab.hint,
          boxValue: '',
        });
      },
    );

    it('shows the new tab heading after the click', () => {
      const root = render(MISSIONARIES.search);

      click(pill(root, 'Ministries'));

      expect(resultsHeading(root, MINISTRIES)).toBeTruthy();
      expect(headings(root)).not.toContain(MISSIONARIES.heading);
    });
  });

  describe('AC9: results heading', () => {
    it.each([ALL, MINISTRIES, FEATURED].map((t) => [t.name, t]))(
      'on %s with no search, the h2 heading shows',
      (_, tab) => {
        expect(resultsHeading(render(tab.browse), tab)).toBeTruthy();
      },
    );

    it.each(tabRows)('on %s with a search, the h2 heading shows', (_, tab) => {
      expect(resultsHeading(render(tab.search), tab)).toBeTruthy();
    });

    it('on Missionaries with no query, there is no results heading and the intro text stays', () => {
      const root = render(MISSIONARIES.browse);

      expect(tabHeadings(root)).toEqual([]);
      expect(text(root)).toContain(INTRO);
    });

    it('a pill click from a search on All to Missionaries shows no results heading and the intro', () => {
      const root = render(ALL.search);
      expect(resultsHeading(root, ALL)).toBeTruthy();

      click(pill(root, 'Missionaries'));

      expect(tabHeadings(root)).toEqual([]);
      expect(text(root)).toContain(INTRO);
    });

    it.each([
      ['fails', () => Observable.throw(new Error('search failed'))],
      ['finds nothing', () => Observable.of(answer([], 0))],
    ])('shows the heading when a search %s', (_, result) => {
      designationsService.productSearch.mockReturnValue(result());

      expect(
        resultsHeading(render(MINISTRIES.search), MINISTRIES),
      ).toBeTruthy();
    });

    it('shows the heading while a search is loading', () => {
      designationsService.productSearch.mockReturnValue(Observable.never());

      expect(resultsHeading(render(ALL.search), ALL)).toBeTruthy();
    });
  });

  describe('AC10: the address moves the header', () => {
    it('back, forward or a changed address shows that tab header', () => {
      const root = render(ALL.browse);

      $location.url(FEATURED.browse);
      $rootScope.$digest();

      expect(header(root)).toEqual({
        crumb: FEATURED.crumb,
        titles: [FEATURED.title],
        hint: FEATURED.hint,
        boxValue: '',
      });
      expect(resultsHeading(root, FEATURED)).toBeTruthy();
    });

    it('a changed address with a term fills the box and shows the count', () => {
      const root = render(MINISTRIES.browse);

      $location.url('/search-results.html?type=people&q=jones');
      $rootScope.$digest();

      expect(header(root)).toEqual({
        crumb: MISSIONARIES.crumb,
        titles: [MISSIONARIES.title],
        hint: MISSIONARIES.hint,
        boxValue: 'jones',
      });
      expect(count(root)).toEqual('1,032 results');
    });
  });

  describe('AC11: the count after a search', () => {
    it.each([ALL, MISSIONARIES, MINISTRIES].map((t) => [t.name, t]))(
      'on %s, a search with 1,032 found shows "1,032 results"',
      (_, tab) => {
        expect(count(render(tab.search))).toEqual('1,032 results');
      },
    );

    it('reads found, not the number of cards in the batch', () => {
      designationsService.productSearch.mockReturnValue(
        Observable.of(answer([SMITH, JONES], 37)),
      );

      expect(count(render(ALL.search))).toEqual('37 results');
    });

    it('says "1 result" for one', () => {
      designationsService.productSearch.mockReturnValue(
        Observable.of(answer([SMITH], 1)),
      );

      const root = render(MISSIONARIES.search);

      expect(count(root)).toEqual('1 result');
      expect(text(root)).not.toContain('1 results');
    });

    it('keeps the count next to the heading, not inside it', () => {
      const root = render(ALL.search);
      const heading = resultsHeading(root, ALL);
      const node = countNode(root);

      expect(heading).toBeTruthy();
      expect(norm(heading.textContent)).toEqual(ALL.heading);
      expect(node).toBeTruthy();
      expect(norm(node.textContent)).toEqual('1,032 results');
      expect(node.parentElement).toBe(heading.parentElement);
    });
  });

  describe('AC12: when no count shows', () => {
    it.each([ALL, MINISTRIES, FEATURED].map((t) => [t.name, t]))(
      'on %s with no search, no count shows',
      (_, tab) => {
        expect(anyCountText(render(tab.browse))).toBeNull();
      },
    );

    it('on Missionaries with no query, no count shows', () => {
      expect(anyCountText(render(MISSIONARIES.browse))).toBeNull();
    });

    it('on Featured, a search shows no count', () => {
      expect(anyCountText(render(FEATURED.search))).toBeNull();
    });

    it('while a search is loading, no count shows', () => {
      designationsService.productSearch.mockReturnValue(Observable.never());

      expect(anyCountText(render(ALL.search))).toBeNull();
    });

    it('after a search fails, no count shows', () => {
      designationsService.productSearch.mockReturnValue(
        Observable.throw(new Error('search failed')),
      );

      expect(anyCountText(render(MINISTRIES.search))).toBeNull();
    });

    it('when nothing is found, no count shows', () => {
      designationsService.productSearch.mockReturnValue(
        Observable.of(answer([], 0)),
      );

      const root = render(ALL.search);

      expect(anyCountText(root)).toBeNull();
    });

    it('a pill click back to browsing drops the count', () => {
      const root = render(ALL.search);
      expect(count(root)).toEqual('1,032 results');

      click(pill(root, 'Ministries'));

      expect(anyCountText(root)).toBeNull();
    });

    it.each([
      ['is loading', () => Observable.never()],
      ['fails', () => Observable.throw(new Error('search failed'))],
      ['finds nothing', () => Observable.of(answer([], 0))],
    ])('a later search that %s clears the earlier count', (_, result) => {
      const root = render(ALL.search);
      expect(count(root)).toEqual('1,032 results');

      designationsService.productSearch.mockReturnValue(result());
      searchFor(root, 'jones');

      expect(designationsService.productSearch).toHaveBeenLastCalledWith(
        expect.objectContaining({ keyword: 'jones' }),
      );
      expect(anyCountText(root)).toBeNull();
    });
  });

  describe('AC13: old name links', () => {
    it('fills the box with both names and shows the Missionaries header and count', () => {
      const root = render('/search-results.html?fName=John&lName=Smith');

      expect(header(root)).toEqual({
        crumb: MISSIONARIES.crumb,
        titles: [MISSIONARIES.title],
        hint: MISSIONARIES.hint,
        boxValue: 'John Smith',
      });
      expect(resultsHeading(root, MISSIONARIES)).toBeTruthy();
      expect(count(root)).toEqual('1,032 results');
      expect(text(root)).not.toContain('Search Results for');
    });

    it.each([
      ['a first name alone', '/search-results.html?fName=John', 'John'],
      ['a last name alone', '/search-results.html?lName=Smith', 'Smith'],
    ])('fills the box with %s', (_, url, value) => {
      const root = render(url);

      expect(box(root).value).toEqual(value);
      expect(text(root)).not.toContain('Search Results for');
    });

    it('still sends first_name and last_name, as today', () => {
      render('/search-results.html?fName=John&lName=Smith');

      expect(designationsService.productSearch).toHaveBeenCalledTimes(1);
      expect(designationsService.productSearch.mock.calls[0][0]).toEqual(
        expect.objectContaining({
          first_name: 'John',
          last_name: 'Smith',
          type: 'people',
        }),
      );
    });
  });
});
