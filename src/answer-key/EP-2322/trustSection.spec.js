// Answer-key tests for EP-2322 (T20): the trust section and Need Help at the
// bottom of the search page. Written from the EP-2322 spec before any app
// code. Each test names the acceptance criterion it proves.
//
// The search service is mocked. The tests render the real search page at an
// address and look at what a visitor or a screen reader gets: headings, text,
// links and their targets, the logo, and page order. They don't depend on
// class names or on how the section is split into components.
//
// AC9 (layout: band, side by side or stacked, button looks, 44px targets,
// focus rings) can't be measured in jsdom. The checker verifies it in a real
// browser at 320, 390, 768, 1024 and 1280 wide.
//
// "Shown" means not inside [hidden], [aria-hidden="true"], .ng-hide or
// .sr-only, the same rule as the EP-2321 key.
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
const TWO = answer([SMITH, JONES], 2);
const NONE = answer([], 0);

// Tabs, browsing and after a search: [label, address].
const PAGES = [
  ['All, browsing', '/search-results.html'],
  ['All, after a search', '/search-results.html?q=smith'],
  ['Missionaries, after a search', '/search-results.html?type=people&q=smith'],
  ['Ministries, browsing', '/search-results.html?type=ministries'],
  ['Ministries, after a search', '/search-results.html?type=ministries&q=cru'],
  ['Featured, browsing', '/search-results.html?type=featured'],
  ['Featured, after a search', '/search-results.html?type=featured&q=easter'],
];

const TRUST = 'Give with confidence';
const HELP = 'Need Help?';
const TRUST_LINE =
  'We are committed to financial integrity, careful stewardship and secure giving.';
const SMALL_PRINT =
  'Cru is a 501(c)(3) nonprofit organization. Contributions are tax-deductible as allowed by law.';
const POLICIES = {
  text: 'Our policies',
  href: 'https://www.cru.org/us/en/about/donor-relations/stewardship-guidelines.html',
};
const REPORT = {
  text: 'View annual report',
  href: 'https://www.cru.org/us/en/about/donor-relations/annual-report.html',
};
const CALL =
  'Call us at (888) 278-7233 from 9:00 a.m. to 5:00 p.m. ET, Monday–Friday, or email us at eGift@cru.org.';
const FAQ_LINE = 'Get help 24/7 from our FAQs.';
const PHONE = { text: '(888) 278-7233', href: 'tel:+18882787233' };
const EMAIL = { text: 'eGift@cru.org', href: 'mailto:eGift@cru.org' };
const FAQS = { text: 'FAQs', href: '/frequently-asked-questions.html' };

const norm = (text) => (text || '').replace(/\s+/g, ' ').trim();
const HIDDEN = '[hidden], [aria-hidden="true"], .ng-hide, .sr-only';
const shown = (node) => Boolean(node) && !node.closest(HIDDEN);

// Other states the section must survive: [label, address, search answer, or
// null for the default two hits].
const STATES = [
  ['loading', '/search-results.html?q=smith', () => Observable.never()],
  [
    'search failed',
    '/search-results.html?q=smith',
    () => Observable.throw(new Error('boom')),
  ],
  ['nothing found', '/search-results.html?q=zzzz', () => Observable.of(NONE)],
  ['Missionaries with no search', '/search-results.html?type=people', null],
];
const EVERYWHERE = [
  ...PAGES.map(([label, url]) => [label, url, null]),
  ...STATES,
];

// Renders the page at the address, as a fresh page load would. Returns the
// page's root DOM node.
const renderWith = ($compile, $rootScope, $location) => (url) => {
  $location.url(url);
  $rootScope.$digest();
  const element = $compile('<search-page></search-page>')($rootScope.$new());
  $rootScope.$digest();
  return element[0];
};

const mockServices = (designationsService, analyticsFactory) => {
  jest
    .spyOn(designationsService, 'productSearch')
    .mockReturnValue(Observable.of(TWO));
  jest
    .spyOn(designationsService, 'ministriesList')
    .mockReturnValue(Observable.of([GREATEST_NEEDS]));
  ['pageLoaded', 'search', 'setEvent', 'productViewDetailsEvent'].forEach(
    (method) =>
      jest.spyOn(analyticsFactory, method).mockImplementation(() => {}),
  );
};

const headingsNamed = (root, name) =>
  [...root.querySelectorAll('h1, h2, h3, h4, h5, h6')].filter(
    (h) => norm(h.textContent) === name,
  );
const heading = (root, name) => headingsNamed(root, name)[0];

// The box a heading belongs to: the biggest ancestor of the heading that
// does not also hold the other box's heading. Works however the markup is
// nested.
const boxOf = (root, name, otherName) => {
  let box = heading(root, name);
  if (!box) {
    throw new Error(`No "${name}" heading on the page`);
  }
  while (
    box.parentElement &&
    box.parentElement !== root &&
    !headingsNamed(box.parentElement, otherName).length
  ) {
    box = box.parentElement;
  }
  return box;
};
const trustBox = (root) => boxOf(root, TRUST, HELP);
const helpBox = (root) => boxOf(root, HELP, TRUST);

const linksIn = (box) => [...box.querySelectorAll('a')];
const linkIn = (box, text) =>
  linksIn(box).find((a) => norm(a.textContent) === text);
const linkFacts = (box, text) => {
  const a = linkIn(box, text);
  return a
    ? {
        text: norm(a.textContent),
        href: a.getAttribute('href'),
        newTab: a.getAttribute('target') === '_blank',
      }
    : null;
};
const before = (a, b) => {
  if (!a || !b) {
    throw new Error('Both nodes must be on the page to compare their order');
  }
  return Boolean(
    a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING,
  );
};

// One of each heading, shown, as a real h2, outside the results' live and
// busy regions and outside any list. A failure lists every fact at once.
const headingFacts = (root, name) => {
  const all = headingsNamed(root, name);
  const h = all[0];
  return {
    count: all.length,
    tag: h ? h.tagName : null,
    role: h ? h.getAttribute('role') : null,
    shown: shown(h),
    inResultsOrList: h
      ? Boolean(h.closest('[aria-live], [aria-busy], ul, ol, li'))
      : null,
  };
};
const GOOD_HEADING = {
  count: 1,
  tag: 'H2',
  role: null,
  shown: true,
  inResultsOrList: false,
};

describe('EP-2322 answer key: trust section and Need Help', () => {
  let $rootScope, designationsService, envService, render;

  beforeEach(angular.mock.module(searchPageModule.name));

  beforeEach(inject((
    $compile,
    _$rootScope_,
    $location,
    _designationsService_,
    _envService_,
    analyticsFactory,
  ) => {
    $rootScope = _$rootScope_;
    designationsService = _designationsService_;
    envService = _envService_;
    render = renderWith($compile, $rootScope, $location);
    mockServices(designationsService, analyticsFactory);
  }));

  const renderState = (url, result) => {
    if (result) {
      designationsService.productSearch.mockReturnValue(result());
    }
    return render(url);
  };

  describe('AC1: shown on every tab, browsing and after a search', () => {
    it.each(PAGES)('%s shows each heading once', (_label, url) => {
      const root = render(url);

      expect(headingFacts(root, TRUST)).toEqual(GOOD_HEADING);
      expect(headingFacts(root, HELP)).toEqual(GOOD_HEADING);
    });

    it('stays after a pill click moves to another tab', () => {
      const root = render('/search-results.html?q=smith');
      const ministries = [...root.querySelectorAll('button')].find(
        (b) => norm(b.textContent) === 'Ministries',
      );
      angular.element(ministries).triggerHandler('click');
      $rootScope.$digest();

      expect(headingFacts(root, TRUST)).toEqual(GOOD_HEADING);
      expect(headingFacts(root, HELP)).toEqual(GOOD_HEADING);
    });
  });

  describe('AC2: shown in every state', () => {
    it.each(STATES)('%s shows each heading once', (_label, url, result) => {
      const root = renderState(url, result);

      expect(headingFacts(root, TRUST)).toEqual(GOOD_HEADING);
      expect(headingFacts(root, HELP)).toEqual(GOOD_HEADING);
    });

    it.each(EVERYWHERE)(
      '%s: every link in both boxes is shown',
      (_label, url, result) => {
        const root = renderState(url, result);
        const hiddenLinks = [
          ...linksIn(trustBox(root)),
          ...linksIn(helpBox(root)),
        ]
          .filter((a) => !shown(a))
          .map((a) => norm(a.textContent));

        expect(hiddenLinks).toEqual([]);
      },
    );
  });

  describe('AC3: trust wording', () => {
    it('has the heading, the line and the small print, word for word', () => {
      const box = trustBox(render('/search-results.html'));
      const text = norm(box.textContent);

      expect(text).toContain(TRUST);
      expect(text).toContain(TRUST_LINE);
      expect(text).toContain(SMALL_PRINT);
    });
  });

  describe('AC4: trust links', () => {
    it('links "Our policies" and "View annual report" to their pages, in the same tab', () => {
      const box = trustBox(render('/search-results.html'));

      expect(linkFacts(box, POLICIES.text)).toEqual({
        ...POLICIES,
        newTab: false,
      });
      expect(linkFacts(box, REPORT.text)).toEqual({ ...REPORT, newTab: false });
    });

    it('has exactly these two links, "Our policies" first', () => {
      const box = trustBox(render('/search-results.html'));

      expect(linksIn(box).map((a) => norm(a.textContent))).toEqual([
        POLICIES.text,
        REPORT.text,
      ]);
    });

    it('uses links, not buttons, with sentence-case text in the page', () => {
      const root = render('/search-results.html');
      const buttonTexts = [...root.querySelectorAll('button')].map((b) =>
        norm(b.textContent).toLowerCase(),
      );

      expect(linkIn(trustBox(root), POLICIES.text)).toBeTruthy();
      expect(linkIn(trustBox(root), REPORT.text)).toBeTruthy();
      expect(buttonTexts).not.toContain('our policies');
      expect(buttonTexts).not.toContain('view annual report');
      expect(norm(root.textContent)).not.toContain('OUR POLICIES');
      expect(norm(root.textContent)).not.toContain('VIEW ANNUAL REPORT');
    });
  });

  describe('AC4, AC6, AC7: plain links a keyboard and screen reader can use', () => {
    it('every link in both boxes is a plain same-tab link, in the normal tab order, named by its text', () => {
      const root = render('/search-results.html');

      [...linksIn(trustBox(root)), ...linksIn(helpBox(root))].forEach((a) => {
        const text = norm(a.textContent);
        expect({
          text,
          hasHref: a.hasAttribute('href'),
          role: a.getAttribute('role'),
          tabindex: a.getAttribute('tabindex'),
          target: a.getAttribute('target') || '_self',
          name: a.hasAttribute('aria-label')
            ? norm(a.getAttribute('aria-label'))
            : text,
        }).toEqual({
          text,
          hasHref: true,
          role: null,
          tabindex: null,
          target: '_self',
          name: text,
        });
      });
    });
  });

  describe('AC5: logo', () => {
    it('shows the Cru logo, with the image domain in front, as a decorative image outside any link', () => {
      const realRead = envService.read.bind(envService);
      jest
        .spyOn(envService, 'read')
        .mockImplementation((key) =>
          key === 'imgDomain' ? '//give-static.cru.org' : realRead(key),
        );
      const box = trustBox(render('/search-results.html'));
      const logos = [...box.querySelectorAll('img')].filter((img) =>
        /\/assets\/img\/cru-logo\.png$/.test(img.getAttribute('src') || ''),
      );

      expect(logos).toHaveLength(1);
      expect(logos[0].getAttribute('src')).toBe(
        '//give-static.cru.org/assets/img/cru-logo.png',
      );
      expect(logos[0].getAttribute('alt')).toBe('');
      expect(logos[0].closest('a')).toBeNull();
    });
  });

  describe('AC6: Need Help wording and links', () => {
    it('has the heading and both lines, word for word, with an en dash in the hours', () => {
      const text = norm(helpBox(render('/search-results.html')).textContent);

      expect(text).toContain(HELP);
      expect(text).toContain(CALL);
      expect(text).toContain(FAQ_LINE);
    });

    it('links the phone, the email and FAQs', () => {
      const box = helpBox(render('/search-results.html'));

      expect(linkFacts(box, PHONE.text)).toEqual({ ...PHONE, newTab: false });
      expect(linkFacts(box, EMAIL.text)).toEqual({ ...EMAIL, newTab: false });
      expect(linkFacts(box, FAQS.text)).toEqual({ ...FAQS, newTab: false });
    });

    it('has exactly these three links, in reading order', () => {
      const box = helpBox(render('/search-results.html'));

      expect(linksIn(box).map((a) => norm(a.textContent))).toEqual([
        PHONE.text,
        EMAIL.text,
        FAQS.text,
      ]);
    });
  });

  describe('AC7: order', () => {
    it('comes after the results: cards, then trust, then Need Help', () => {
      const root = render('/search-results.html?q=smith');
      const lastCardName = [...root.querySelectorAll('*')].find(
        (node) =>
          norm(node.textContent) === JONES.name && node.children.length === 0,
      );

      expect(lastCardName).toBeTruthy();
      expect(before(lastCardName, heading(root, TRUST))).toBe(true);
      expect(before(heading(root, TRUST), heading(root, HELP))).toBe(true);
    });

    it('comes after every link in the results, so keyboard users reach it last', () => {
      const root = render('/search-results.html?q=smith');
      const policies = linkIn(trustBox(root), POLICIES.text);
      const cardLinks = [...root.querySelectorAll('a[href]')].filter((a) =>
        /0123456|0654321/.test(a.getAttribute('href')),
      );

      expect(cardLinks.length).toBeGreaterThan(0);
      cardLinks.forEach((a) => expect(before(a, policies)).toBe(true));
    });

    it('comes after the results heading', () => {
      const root = render('/search-results.html?q=smith');

      expect(
        before(heading(root, 'All Giving Opportunities'), heading(root, TRUST)),
      ).toBe(true);
    });
  });

  describe('AC8: headings', () => {
    it.each(EVERYWHERE)(
      '%s: both are h2 and the page keeps one h1',
      (_label, url, result) => {
        const root = renderState(url, result);

        expect(headingFacts(root, TRUST).tag).toBe('H2');
        expect(headingFacts(root, HELP).tag).toBe('H2');
        expect(root.querySelectorAll('h1')).toHaveLength(1);
      },
    );
  });
});

describe('EP-2322 answer key, AC10: every visible string goes through translate', () => {
  // A missing-translation handler records each string angular-translate (the
  // translate filter and directive this app uses) is asked for, and returns it
  // unchanged. No need to know how the builder splits or wraps the text. The
  // phone number and the email address are data, not copy.
  const seen = [];
  let render;

  beforeEach(
    angular.mock.module(
      searchPageModule.name,
      ($provide, $translateProvider) => {
        $provide.factory('recordStrings', () => (id) => {
          seen.push(id);
          return id;
        });
        $translateProvider.useMissingTranslationHandler('recordStrings');
      },
    ),
  );

  beforeEach(inject((
    $compile,
    $rootScope,
    $location,
    designationsService,
    analyticsFactory,
  ) => {
    render = renderWith($compile, $rootScope, $location);
    mockServices(designationsService, analyticsFactory);
  }));

  afterEach(() => {
    seen.length = 0;
  });

  it('leaves no words in either box that did not go through translate', () => {
    const root = render('/search-results.html');
    // Longest first, tags dropped, spaces collapsed: wrapped or split text
    // still matches.
    const ids = seen
      .map((id) => norm(String(id).replace(/<[^>]*>/g, '')))
      .filter(Boolean)
      .sort((a, b) => b.length - a.length);
    const leftOver = [trustBox(root), helpBox(root)].map((box) => {
      let rest = norm(box.textContent);
      ids.forEach((id) => {
        rest = rest.split(id).join(' ');
      });
      return norm(rest.split(PHONE.text).join(' ').split(EMAIL.text).join(' '));
    });

    leftOver.forEach((rest) => expect(rest).not.toMatch(/[A-Za-z]/));
  });
});
