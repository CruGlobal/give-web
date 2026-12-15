import angular from 'angular';
import 'angular-mocks';

import module from './searchTrust.component';

const TRUST = 'Give with confidence';
const HELP = 'Need Help?';
const TRUST_LINE =
  'We are committed to financial integrity, careful stewardship and secure giving.';
const SMALL_PRINT =
  'Cru is a 501(c)(3) nonprofit organization. Contributions are tax-deductible as allowed by law.';
const CALL =
  'Call us at (888) 278-7233 from 9:00 a.m. to 5:00 p.m. ET, Monday–Friday, or email us at eGift@cru.org.';
const FAQ_LINE = 'Get help 24/7 from our FAQs.';
const TRUST_LINKS = [
  [
    'Our policies',
    'https://www.cru.org/us/en/about/donor-relations/stewardship-guidelines.html',
  ],
  [
    'View annual report',
    'https://www.cru.org/us/en/about/donor-relations/annual-report.html',
  ],
];
const HELP_LINKS = [
  ['(888) 278-7233', 'tel:+18882787233'],
  ['eGift@cru.org', 'mailto:eGift@cru.org'],
  ['FAQs', '/frequently-asked-questions.html'],
];
// Every string the component asks angular-translate for, each on one line so
// translators get the same id however the template is formatted. The phone
// number and the email address are data, not copy.
const TRANSLATION_IDS = [
  TRUST,
  TRUST_LINE,
  'Our policies',
  'View annual report',
  SMALL_PRINT,
  HELP,
  'Call us at',
  'from 9:00 a.m. to 5:00 p.m. ET, Monday–Friday, or email us at',
  'Get help 24/7 from our',
  'FAQs',
];

const norm = (text) => (text || '').replace(/\s+/g, ' ').trim();
const all = (root, selector) => Array.from(root.querySelectorAll(selector));
const headings = (root) => all(root, 'h1, h2, h3, h4, h5, h6');
// The box a heading belongs to: its biggest ancestor inside the component
// that does not also hold the other heading.
const boxOf = (root, name, otherName) => {
  const has = (el, text) =>
    headings(el).some((h) => norm(h.textContent) === text);
  let box = headings(root).find((h) => norm(h.textContent) === name);
  while (box.parentElement !== root && !has(box.parentElement, otherName)) {
    box = box.parentElement;
  }
  return box;
};
const linkList = (box) =>
  all(box, 'a').map((a) => [norm(a.textContent), a.getAttribute('href')]);

// Loads the component's module, with optional config, and renders
// <search-trust> on its own.
const setup = (config = angular.noop) => {
  const ctx = {};

  beforeEach(angular.mock.module(module.name, config));

  beforeEach(inject(($compile, $rootScope, envService) => {
    Object.assign(ctx, { $compile, $rootScope, envService });
  }));

  ctx.render = () => {
    const element = ctx.$compile('<search-trust></search-trust>')(
      ctx.$rootScope.$new(),
    );
    ctx.$rootScope.$digest();
    return element[0];
  };
  ctx.withImgDomain = (value) => {
    const realRead = ctx.envService.read.bind(ctx.envService);
    jest
      .spyOn(ctx.envService, 'read')
      .mockImplementation((key) =>
        key === 'imgDomain' ? value : realRead(key),
      );
  };
  return ctx;
};

describe('searchTrust', () => {
  const { render, withImgDomain } = setup();

  it('has two h2 headings, trust first, and no other headings', () => {
    const root = render();

    expect(headings(root).map((h) => [h.tagName, norm(h.textContent)])).toEqual(
      [
        ['H2', TRUST],
        ['H2', HELP],
      ],
    );
  });

  it('puts the trust wording and links in the trust box, in order', () => {
    const box = boxOf(render(), TRUST, HELP);
    const text = norm(box.textContent);

    expect(text).toContain(TRUST_LINE);
    expect(text).toContain(SMALL_PRINT);
    expect(linkList(box)).toEqual(TRUST_LINKS);
  });

  it('puts the Need Help wording and links in the help box, in order', () => {
    const box = boxOf(render(), HELP, TRUST);

    expect(norm(box.textContent)).toEqual(`${HELP} ${CALL} ${FAQ_LINE}`);
    expect(linkList(box)).toEqual(HELP_LINKS);
  });

  it('keeps link text in sentence case in the page', () => {
    const root = render();

    expect(norm(root.textContent)).not.toMatch(/OUR POLICIES|ANNUAL REPORT/);
  });

  it('uses plain links that open in the same tab and keep the normal tab order', () => {
    const root = render();

    expect(all(root, 'button')).toHaveLength(0);
    expect(
      all(root, 'a').map((a) => ({
        text: norm(a.textContent),
        target: a.getAttribute('target'),
        role: a.getAttribute('role'),
        tabindex: a.getAttribute('tabindex'),
        ariaLabel: a.getAttribute('aria-label'),
      })),
    ).toEqual(
      [...TRUST_LINKS, ...HELP_LINKS].map(([text]) => ({
        text,
        target: null,
        role: null,
        tabindex: null,
        ariaLabel: null,
      })),
    );
  });

  describe('logo', () => {
    const logos = (root) => all(root, 'img');

    it('puts the image domain in front of the Cru logo path', () => {
      withImgDomain('//give-static.cru.org');
      const root = render();

      expect(logos(root)).toHaveLength(1);
      expect(logos(root)[0].getAttribute('src')).toEqual(
        '//give-static.cru.org/assets/img/cru-logo.png',
      );
    });

    it.each([undefined, ''])(
      'uses the bare path when the image domain is %p',
      (value) => {
        withImgDomain(value);

        expect(logos(render())[0].getAttribute('src')).toEqual(
          '/assets/img/cru-logo.png',
        );
      },
    );

    it('is decorative, sits in the trust box and is not a link', () => {
      const root = render();
      const logo = logos(root)[0];

      expect(logo.getAttribute('alt')).toEqual('');
      expect(boxOf(root, TRUST, HELP).contains(logo)).toBe(true);
      expect(logo.closest('a')).toBeNull();
    });

    it("reserves the file's 240 by 150 shape before it loads", () => {
      const logo = logos(render())[0];

      expect([logo.getAttribute('width'), logo.getAttribute('height')]).toEqual(
        ['240', '150'],
      );
    });
  });
});

describe('searchTrust translation', () => {
  const asked = [];
  // Each string angular-translate is asked for, shown with a marker as a
  // stand-in language would be.
  const { render } = setup(($provide, $translateProvider) => {
    $provide.factory('fakeLanguage', () => (id) => {
      asked.push(id);
      return `[xx] ${id}`;
    });
    $translateProvider.useMissingTranslationHandler('fakeLanguage');
  });

  afterEach(() => {
    asked.length = 0;
  });

  it('asks for exactly these strings, each on one line', () => {
    render();

    expect([...new Set(asked)].sort()).toEqual([...TRANSLATION_IDS].sort());
  });

  it('shows the translated pieces and keeps every link and its target', () => {
    const root = render();
    const help = boxOf(root, `[xx] ${HELP}`, `[xx] ${TRUST}`);

    expect(norm(help.textContent)).toEqual(
      '[xx] Need Help? [xx] Call us at (888) 278-7233 [xx] from 9:00 a.m. to 5:00 p.m. ET, Monday–Friday, or email us at eGift@cru.org. [xx] Get help 24/7 from our [xx] FAQs.',
    );
    expect(all(root, 'a').map((a) => a.getAttribute('href'))).toEqual(
      [...TRUST_LINKS, ...HELP_LINKS].map(([, href]) => href),
    );
  });
});
