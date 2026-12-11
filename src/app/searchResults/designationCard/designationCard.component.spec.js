import angular from 'angular';
import 'angular-mocks';

import module from './designationCard.component';

// Card objects shaped like docs/search-redesign/contracts.md section 2.
const PERSON = {
  key: '0123456',
  facet: 'person',
  name: 'John and Jane Smith',
  designationNumber: '0123456',
  campaignPage: null,
  replacementDesignationNumber: null,
  path: '/designations/0/1/2/3/4/0123456.html',
  type: 'Staff',
  orgId: '1-TG-7',
  ministry: 'Sightline',
  startDate: null,
  startMonth: null,
  hasCoverPhoto: true,
  summary: null,
  photo: null,
};
const MINISTRY = {
  key: '0763355',
  facet: 'ministry',
  name: 'Greatest Needs Fund',
  designationNumber: '0763355',
  campaignPage: null,
  replacementDesignationNumber: null,
  path: '/give-greatest-needs',
  type: 'Campus',
  orgId: 'cru',
  ministry: null,
  startDate: null,
  startMonth: null,
  hasCoverPhoto: null,
  summary: 'Helps reach students on campuses around the world.',
  photo: '/content/dam/give/greatest-needs.jpg',
};
const FEATURED = {
  key: '2294714|easter2026',
  facet: 'featured',
  name: 'Easter Outreach',
  designationNumber: '2294714',
  campaignPage: 'easter2026',
  replacementDesignationNumber: null,
  path: '/designations/2/2/9/4/7/2294714.html',
  type: 'Campaign',
  orgId: 'cru',
  ministry: null,
  startDate: '2026-11-03',
  startMonth: '2026-11-01',
  hasCoverPhoto: null,
  summary: null,
  photo: null,
};
const MINIMAL = {
  name: 'Jane Doe',
  designationNumber: '0555555',
  path: '/designations/0/5/5/5/5/0555555.html',
  facet: 'person',
};
const OPTIONAL_FIELDS = [
  'key',
  'campaignPage',
  'replacementDesignationNumber',
  'type',
  'orgId',
  'ministry',
  'startDate',
  'startMonth',
  'hasCoverPhoto',
  'summary',
  'photo',
];
const FACETS = ['person', 'ministry', 'featured'];
const NULLISH = /\b(null|undefined)\b/i;
const CHECKED_ATTRIBUTES = [
  'href',
  'src',
  'alt',
  'id',
  'product-code',
  'campaign-page',
  'described-by',
  'aria-describedby',
  'loading',
];

const without = (card, field) => {
  const copy = { ...card };
  delete copy[field];
  return copy;
};
const norm = (text) => (text || '').replace(/\s+/g, ' ').trim();
const outsideGive = (el) => !el.closest('product-config');
const all = (root, selector) => Array.from(root.querySelectorAll(selector));
// The innermost elements whose whole text passes the test.
const deepest = (root, test) =>
  all(root, '*').filter(
    (el) =>
      test(norm(el.textContent)) &&
      !Array.from(el.children).some((child) => test(norm(child.textContent))),
  );
const textOutsideGive = (root) => {
  const copy = root.cloneNode(true);
  all(copy, 'product-config').forEach((el) => el.remove());
  return norm(copy.textContent);
};
const linkNamed = (root, text) =>
  all(root, 'a').find((a) => norm(a.textContent) === text);
const headingOf = (el) =>
  el.closest('h1, h2, h3, h4, h5, h6, [role="heading"]');
const labelsIn = (root) =>
  deepest(root, (t) => t === 'Missionary' || t === 'Ministry').filter(
    outsideGive,
  );
const numberEl = (root, number) => deepest(root, (t) => t === `#${number}`)[0];
const learnMoreLinks = (root) =>
  all(root, 'a').filter((a) => norm(a.textContent) === 'Learn more');
const cardImages = (root) => all(root, 'img, svg').filter(outsideGive);
const imgs = (root) =>
  cardImages(root).filter((el) => el.tagName.toLowerCase() === 'img');
const svgs = (root) =>
  cardImages(root).filter((el) => el.tagName.toLowerCase() === 'svg');
const isBefore = (a, b) =>
  Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
// Text that sits after `start` and before `end` in document order.
const textBetween = (root, start, end) => {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let text = '';
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (
      !start.contains(node) &&
      !end.contains(node) &&
      isBefore(start, node) &&
      isBefore(node, end)
    ) {
      text += node.textContent;
    }
  }
  return norm(text);
};
const nameToNumber = (root, card) =>
  textBetween(
    root,
    headingOf(linkNamed(root, card.name)),
    numberEl(root, card.designationNumber),
  );
const click = (root, el) => {
  const stop = (event) => event.preventDefault();
  root.addEventListener('click', stop, true);
  el.dispatchEvent(
    new MouseEvent('click', { bubbles: true, cancelable: true }),
  );
  root.removeEventListener('click', stop, true);
};

describe('designationCard', () => {
  let $compile,
    $rootScope,
    $exceptionHandler,
    analyticsFactory,
    productModalService;

  beforeEach(angular.mock.module(module.name));

  beforeEach(inject((
    _$compile_,
    _$rootScope_,
    _$exceptionHandler_,
    _analyticsFactory_,
    _productModalService_,
  ) => {
    $compile = _$compile_;
    $rootScope = _$rootScope_;
    $exceptionHandler = _$exceptionHandler_;
    analyticsFactory = _analyticsFactory_;
    productModalService = _productModalService_;
    jest
      .spyOn(analyticsFactory, 'productViewDetailsEvent')
      .mockImplementation(() => {});
  }));

  // showBadge is the raw attribute value, or undefined to leave it off.
  const render = (card, showBadge) => {
    const scope = $rootScope.$new();
    scope.card = card;
    const badge = showBadge === undefined ? '' : ` show-badge="${showBadge}"`;
    const element = $compile(
      `<designation-card card="card"${badge}></designation-card>`,
    )(scope);
    $rootScope.$digest();
    return element[0];
  };
  // Errors in a digest are logged to $exceptionHandler here, not thrown.
  const expectNoErrors = () => expect($exceptionHandler.errors).toEqual([]);

  const expectThumbnail = (root, number, campaign) => {
    expect(imgs(root)).toHaveLength(1);
    expect(svgs(root)).toHaveLength(0);
    const img = imgs(root)[0];
    const src = img.getAttribute('src');
    expect(src).toContain(`designationNumber=${number}`);
    expect(src).not.toMatch(/null|undefined/);
    if (campaign) {
      expect(src).toContain(`campaign=${campaign}`);
    }
    expect(img.getAttribute('loading')).toEqual('lazy');
    expect(img.hasAttribute('alt')).toBe(true);
    expect(img.getAttribute('alt')).toEqual('');
  };

  const expectLogo = (root) => {
    expect(imgs(root)).toHaveLength(1);
    const img = imgs(root)[0];
    expect(img.getAttribute('src')).toContain('cru-logo');
    expect(img.hasAttribute('alt')).toBe(true);
    expect(img.getAttribute('alt')).toEqual('');
    expect(
      imgs(root).some((el) =>
        (el.getAttribute('src') || '').includes('designationNumber='),
      ),
    ).toBe(false);
    expect(all(root, '[desig-src]')).toHaveLength(0);
    expect(svgs(root)).toHaveLength(0);
  };

  describe('C3 name links to the short address', () => {
    it('C3.1 links a designations path to /number inside a heading', () => {
      const root = render(PERSON, 'false');

      const link = linkNamed(root, 'John and Jane Smith');
      expect(link).toBeDefined();
      expect(link.getAttribute('href')).toEqual('/0123456');
      const heading = headingOf(link);
      expect(heading).not.toBeNull();
      expect(root.contains(heading)).toBe(true);
    });

    it('C3.2 keeps the host of a full URL', () => {
      const root = render({
        ...PERSON,
        path: 'https://localhost.cru.org/designations/0/1/2/3/4/0123456.html',
      });

      expect(
        linkNamed(root, 'John and Jane Smith').getAttribute('href'),
      ).toEqual('https://localhost.cru.org/0123456');
    });

    it('C3.3 uses any other path as given', () => {
      const root = render({ ...MINISTRY, path: '/give-all-money-now' });

      expect(
        linkNamed(root, 'Greatest Needs Fund').getAttribute('href'),
      ).toEqual('/give-all-money-now');
    });

    it('C3.4 leaves a short address as it is', () => {
      const root = render({ ...PERSON, path: '/0123456' });

      expect(
        linkNamed(root, 'John and Jane Smith').getAttribute('href'),
      ).toEqual('/0123456');
    });

    it('C3.5 leaves a path with only four folder digits unchanged', () => {
      const root = render({
        ...PERSON,
        path: '/designations/0/1/2/3/0123456.html',
      });

      expect(
        linkNamed(root, 'John and Jane Smith').getAttribute('href'),
      ).toEqual('/designations/0/1/2/3/0123456.html');
    });

    it('C3.6 shortens only the designations part of an AEM path', () => {
      const root = render({
        ...PERSON,
        path: '/content/give/us/en/designations/0/1/2/3/4/0123456.html',
      });

      expect(
        linkNamed(root, 'John and Jane Smith').getAttribute('href'),
      ).toEqual('/content/give/us/en/0123456');
    });

    it('C3.7 links ministry and featured names inside a heading too', () => {
      const ministry = render(MINISTRY);
      const ministryLink = linkNamed(ministry, 'Greatest Needs Fund');
      expect(ministryLink.getAttribute('href')).toEqual('/give-greatest-needs');
      expect(headingOf(ministryLink)).not.toBeNull();

      const featured = render(FEATURED);
      const featuredLink = linkNamed(featured, 'Easter Outreach');
      expect(featuredLink.getAttribute('href')).toEqual('/2294714');
      expect(headingOf(featuredLink)).not.toBeNull();
    });

    it('C3.8 shows a 152 character name in full', () => {
      const name = `${'A'.repeat(60)} ${'B'.repeat(60)} ${'C'.repeat(30)}`;
      const root = render({ ...PERSON, name });

      const link = linkNamed(root, name);
      expect(link).toBeDefined();
      expect(norm(link.textContent)).toEqual(name);
    });

    it('C3.9 shows the name as text, not HTML', () => {
      const name = 'Smith <b>& Sons</b>';
      const root = render({ ...PERSON, name });

      const link = linkNamed(root, name);
      expect(link).toBeDefined();
      expect(link.querySelector('b')).toBeNull();
    });
  });

  describe('C4 # and the designation number', () => {
    it('C4.1 shows #0123456 after the name on a missionary card', () => {
      const root = render(PERSON);

      const number = numberEl(root, '0123456');
      expect(number).toBeDefined();
      expect(
        isBefore(headingOf(linkNamed(root, 'John and Jane Smith')), number),
      ).toBe(true);
    });

    it('C4.2 shows #0763355 after the name on a ministry card', () => {
      const root = render(MINISTRY);

      const number = numberEl(root, '0763355');
      expect(number).toBeDefined();
      expect(
        isBefore(headingOf(linkNamed(root, 'Greatest Needs Fund')), number),
      ).toBe(true);
    });

    it('C4.3 shows the number, not the key, on a featured card', () => {
      const root = render(FEATURED);

      expect(numberEl(root, '2294714')).toBeDefined();
      expect(root.textContent).not.toContain('easter2026');
      expect(root.textContent).not.toContain('|easter');
    });

    it('C4.4 keeps leading zeros in the number and the product code', () => {
      const root = render({
        ...PERSON,
        designationNumber: '0012345',
        key: '0012345',
      });

      expect(numberEl(root, '0012345')).toBeDefined();
      expect(
        root.querySelector('product-config').getAttribute('product-code'),
      ).toEqual('0012345');
    });

    it('C4.5 puts # right before the digits in the text', () => {
      const root = render(PERSON, 'true');

      const holders = deepest(root, (t) => t.includes('0123456')).filter(
        outsideGive,
      );
      expect(holders).toHaveLength(1);
      expect(norm(holders[0].textContent)).toEqual('#0123456');
    });
  });

  describe('C5 labels on a single card', () => {
    it('C5.1 shows Missionary before the name when show-badge is true', () => {
      const root = render(PERSON, 'true');

      const labels = labelsIn(root);
      expect(labels).toHaveLength(1);
      expect(norm(labels[0].textContent)).toEqual('Missionary');
      const link = linkNamed(root, 'John and Jane Smith');
      expect(link).toBeDefined();
      expect(isBefore(labels[0], headingOf(link))).toBe(true);
      expect(link.contains(labels[0])).toBe(false);
    });

    it('C5.2 shows Ministry before the name when show-badge is true', () => {
      const root = render(MINISTRY, 'true');

      const labels = labelsIn(root);
      expect(labels).toHaveLength(1);
      expect(norm(labels[0].textContent)).toEqual('Ministry');
      const link = linkNamed(root, 'Greatest Needs Fund');
      expect(isBefore(labels[0], headingOf(link))).toBe(true);
      expect(link.contains(labels[0])).toBe(false);
      expect(root.textContent).not.toMatch(/missionary/i);
    });

    it('C5.3 shows no label on a featured card', () => {
      const root = render(FEATURED, 'true');

      expect(textOutsideGive(root)).not.toMatch(
        /\b(missionary|ministry|featured)\b/i,
      );
    });

    it('C5.4 shows no Missionary label when show-badge is "false"', () => {
      const root = render(PERSON, 'false');

      expect(root.textContent).not.toMatch(/missionary/i);
    });

    it('C5.5 shows no Ministry label when show-badge is "false"', () => {
      const root = render(MINISTRY, 'false');

      expect(root.textContent).not.toMatch(/\bministry\b/i);
    });

    it('C5.6 shows no label when show-badge is left off', () => {
      expect(render(PERSON).textContent).not.toMatch(/missionary|ministry/i);
      expect(render(MINISTRY).textContent).not.toMatch(
        /missionary|\bministry\b/i,
      );
    });
  });

  describe('C6 the line under the name', () => {
    it('C6.1 shows the ministry between the name and the number', () => {
      const root = render(PERSON);

      expect(nameToNumber(root, PERSON)).toContain('Sightline');
    });

    it('C6.2 leaves the line out when ministry is null', () => {
      const card = { ...PERSON, ministry: null };
      const root = render(card);

      expect(nameToNumber(root, card)).toEqual('');
      expect(root.textContent).not.toMatch(NULLISH);
    });

    it('C6.3 leaves the line out when ministry is missing', () => {
      const card = without(PERSON, 'ministry');
      const root = render(card);

      expect(nameToNumber(root, card)).toEqual('');
      expect(root.textContent).not.toMatch(NULLISH);
    });

    it('C6.4 never shows summary on a missionary card', () => {
      const card = {
        ...PERSON,
        ministry: null,
        summary: 'Should not show here',
      };
      const root = render(card);

      expect(root.textContent).not.toContain('Should not show here');
      expect(nameToNumber(root, card)).toEqual('');
    });

    it('C6.5 shows the summary between the name and the number', () => {
      const root = render(MINISTRY);

      expect(nameToNumber(root, MINISTRY)).toContain(
        'Helps reach students on campuses around the world.',
      );
    });

    it.each([
      ['null', { ...MINISTRY, summary: null }],
      ['missing', without(MINISTRY, 'summary')],
    ])('C6.6 leaves the summary out when it is %s', (_, card) => {
      const root = render(card);

      expect(nameToNumber(root, card)).toEqual('');
      expect(root.textContent).not.toMatch(NULLISH);
    });

    it('C6.7 never shows ministry on a ministry card', () => {
      const root = render({
        ...MINISTRY,
        summary: null,
        ministry: 'Sightline',
      });

      expect(root.textContent).not.toContain('Sightline');
    });

    it('C6.8 shows no line on a featured card', () => {
      const card = {
        ...FEATURED,
        ministry: 'Jesus Film',
        summary: 'A featured summary',
      };
      const root = render(card);

      expect(root.textContent).not.toContain('Jesus Film');
      expect(root.textContent).not.toContain('A featured summary');
      expect(nameToNumber(root, card)).toEqual('');
    });

    it('C6.9 keeps the whole summary text with no … added', () => {
      const summary = 'word '.repeat(150).trim();
      const root = render({ ...MINISTRY, summary });

      expect(norm(root.textContent)).toContain(summary);
      expect(root.textContent).not.toContain('…');
    });

    it('C6.10 has no typed | divider between ministry and number', () => {
      const root = render(PERSON, 'true');

      expect(textOutsideGive(root)).not.toContain('|');
      const holders = deepest(root, (t) => t.includes('Sightline'));
      expect(holders.length).toBeGreaterThan(0);
      holders.forEach((el) => expect(el.textContent).not.toContain('0123456'));
    });

    it.each([
      ['ministry', { ...PERSON, ministry: '' }],
      ['summary', { ...MINISTRY, summary: '' }],
    ])('C6.11 leaves the line out for an empty %s', (_, card) => {
      const root = render(card);

      expect(nameToNumber(root, card)).toEqual('');
    });
  });

  describe('C7 images', () => {
    it('C7.1 shows the person icon and requests no image when hasCoverPhoto is false', () => {
      const root = render({ ...PERSON, hasCoverPhoto: false });

      expect(svgs(root)).toHaveLength(1);
      expect(svgs(root)[0].getAttribute('aria-hidden')).toEqual('true');
      expect(svgs(root)[0].querySelector('path')).not.toBeNull();
      expect(imgs(root).filter((img) => img.hasAttribute('src'))).toHaveLength(
        0,
      );
      expect(all(root, '[desig-src]')).toHaveLength(0);
    });

    it('C7.2 shows the lazy thumbnail when hasCoverPhoto is true', () => {
      expectThumbnail(render(PERSON), '0123456');
    });

    it('C7.3 shows the thumbnail when hasCoverPhoto is null', () => {
      expectThumbnail(render({ ...PERSON, hasCoverPhoto: null }), '0123456');
    });

    it('C7.4 shows the thumbnail when hasCoverPhoto is missing', () => {
      expectThumbnail(render(without(PERSON, 'hasCoverPhoto')), '0123456');
    });

    it('C7.5 shows the thumbnail when hasCoverPhoto is undefined', () => {
      expectThumbnail(
        render({ ...PERSON, hasCoverPhoto: undefined }),
        '0123456',
      );
    });

    it('C7.6 ignores photo on a missionary card', () => {
      const root = render({
        ...PERSON,
        photo: '/content/dam/give/someone.jpg',
      });

      expectThumbnail(root, '0123456');
      expect(
        imgs(root).some(
          (img) => img.getAttribute('src') === '/content/dam/give/someone.jpg',
        ),
      ).toBe(false);
    });

    it('C7.7 shows the ministry photo, loaded lazily', () => {
      const root = render(MINISTRY);

      expect(imgs(root)).toHaveLength(1);
      const img = imgs(root)[0];
      expect(img.getAttribute('src')).toEqual(
        '/content/dam/give/greatest-needs.jpg',
      );
      expect(img.getAttribute('loading')).toEqual('lazy');
      expect(img.hasAttribute('alt')).toBe(true);
      expect(img.getAttribute('alt')).toEqual('');
      expect(all(root, '[desig-src]')).toHaveLength(0);
      expect(svgs(root)).toHaveLength(0);
      expect(img.getAttribute('src')).not.toContain('designationNumber=');
      expect(img.getAttribute('src')).not.toContain('cru-logo');
    });

    it('C7.8 shows the Cru logo when the ministry photo is null', () => {
      expectLogo(render({ ...MINISTRY, photo: null }));
    });

    it.each([
      ['missing', without(MINISTRY, 'photo')],
      ['undefined', { ...MINISTRY, photo: undefined }],
    ])('C7.9 shows the Cru logo when the photo is %s', (_, card) => {
      expectLogo(render(card));
    });

    it('C7.10 shows the logo, not the person icon, on a ministry with hasCoverPhoto false', () => {
      expectLogo(render({ ...MINISTRY, photo: null, hasCoverPhoto: false }));
    });

    it('C7.11 shows the logo for an empty photo, with no empty src', () => {
      const root = render({ ...MINISTRY, photo: '' });

      expectLogo(root);
      expect(
        all(root, 'img').some((img) => img.getAttribute('src') === ''),
      ).toBe(false);
    });

    it('C7.12 shows the featured thumbnail with its campaign', () => {
      expectThumbnail(render(FEATURED), '2294714', 'easter2026');
    });

    it('C7.13 shows the featured thumbnail even when hasCoverPhoto is false', () => {
      expectThumbnail(
        render({ ...FEATURED, hasCoverPhoto: false }),
        '2294714',
        'easter2026',
      );
    });

    it('C7.14 asks for no null campaign on a featured card without one', () => {
      const root = render({ ...FEATURED, campaignPage: null });

      expect(imgs(root)).toHaveLength(1);
      const src = imgs(root)[0].getAttribute('src');
      expect(src).toContain('designationNumber=2294714');
      expect(src).not.toContain('campaign=null');
      expect(src).not.toContain('campaign=undefined');
    });

    it.each([
      ['missionary with photo', PERSON],
      ['missionary without photo', { ...PERSON, hasCoverPhoto: false }],
      ['ministry with photo', MINISTRY],
      ['ministry without photo', { ...MINISTRY, photo: null }],
      ['featured', FEATURED],
    ])('C7.15 shows exactly one image for a %s', (_, card) => {
      expect(cardImages(render(card))).toHaveLength(1);
    });

    it('C7.16 draws the person icon on the 24x24 Material grid', () => {
      const root = render({ ...PERSON, hasCoverPhoto: false });

      expect(svgs(root)[0].getAttribute('viewBox')).toEqual('0 0 24 24');
    });
  });

  describe('C8 Give a gift', () => {
    it.each([
      ['person', PERSON, '0123456'],
      ['ministry', MINISTRY, '0763355'],
      ['featured', FEATURED, '2294714'],
    ])('C8.1 has one product-config with the %s number', (_, card, code) => {
      const root = render(card);

      const give = all(root, 'product-config');
      expect(give).toHaveLength(1);
      expect(give[0].getAttribute('product-code')).toEqual(code);
    });

    it('C8.2 passes the featured campaign page', () => {
      const root = render(FEATURED);

      expect(
        root.querySelector('product-config').getAttribute('campaign-page'),
      ).toEqual('easter2026');
    });

    it('C8.3 passes an empty campaign page when it is null', () => {
      const root = render(PERSON);

      expect(
        root.querySelector('product-config').getAttribute('campaign-page'),
      ).toEqual('');
    });

    it.each([
      ['missing', without(PERSON, 'campaignPage')],
      ['undefined', { ...PERSON, campaignPage: undefined }],
    ])('C8.4 passes an empty campaign page when it is %s', (_, card) => {
      const root = render(card);

      expect(
        root.querySelector('product-config').getAttribute('campaign-page'),
      ).toEqual('');
    });

    it("C8.5 is described by the card's name", () => {
      const root = render(PERSON, 'true');

      const give = root.querySelector('product-config');
      const id = give.getAttribute('described-by');
      expect(id).toBeTruthy();
      const targets = all(root, `[id="${id}"]`);
      expect(targets).toHaveLength(1);
      expect(norm(targets[0].textContent)).toEqual('John and Jane Smith');
      const button = give.querySelector('button');
      if (button) {
        expect(button.getAttribute('aria-describedby')).toEqual(id);
      }
    });

    it('C8.6 uses the button label "Give a gift"', () => {
      const root = render(PERSON);

      expect(
        root.querySelector('product-config').getAttribute('button-label'),
      ).toEqual('Give a gift');
    });
  });

  describe('C9 Learn more', () => {
    it('C9.1 links to the same short address as the name', () => {
      const root = render(PERSON);

      const links = learnMoreLinks(root);
      expect(links).toHaveLength(1);
      expect(links[0].getAttribute('href')).toEqual('/0123456');
      expect(links[0].getAttribute('href')).toEqual(
        linkNamed(root, 'John and Jane Smith').getAttribute('href'),
      );
    });

    it('C9.2 links to an as-given path the same as the name', () => {
      const root = render({ ...MINISTRY, path: '/give-all-money-now' });

      expect(learnMoreLinks(root)[0].getAttribute('href')).toEqual(
        '/give-all-money-now',
      );
      expect(
        linkNamed(root, 'Greatest Needs Fund').getAttribute('href'),
      ).toEqual('/give-all-money-now');
    });

    it.each([
      ['person', PERSON],
      ['ministry', MINISTRY],
      ['featured', FEATURED],
    ])('C9.3 has one Learn more link on a %s card', (_, card) => {
      const links = learnMoreLinks(render(card));

      expect(links).toHaveLength(1);
      expect(links[0].tagName).toEqual('A');
      expect(links[0].hasAttribute('href')).toBe(true);
    });

    it('C9.4 sends one details event with the card on click', () => {
      const root = render(PERSON);

      click(root, learnMoreLinks(root)[0]);

      expect(analyticsFactory.productViewDetailsEvent).toHaveBeenCalledTimes(1);
      expect(analyticsFactory.productViewDetailsEvent).toHaveBeenCalledWith(
        PERSON,
      );
    });

    it('C9.5 sends no details event on render', () => {
      render(PERSON);

      expect(analyticsFactory.productViewDetailsEvent).not.toHaveBeenCalled();
    });

    it('C9.6 sends no details event when the name is clicked', () => {
      const root = render(PERSON);

      click(root, linkNamed(root, 'John and Jane Smith'));

      expect(analyticsFactory.productViewDetailsEvent).not.toHaveBeenCalled();
    });

    it("C9.7 is described by the card's name, same as Give", () => {
      const root = render(PERSON);

      const id = learnMoreLinks(root)[0].getAttribute('aria-describedby');
      expect(id).toBeTruthy();
      expect(id).toEqual(
        root.querySelector('product-config').getAttribute('described-by'),
      );
      expect(norm(root.querySelector(`[id="${id}"]`).textContent)).toEqual(
        'John and Jane Smith',
      );
    });

    it('C9.9 tabs to the name, then Give, then Learn more, and nothing else', () => {
      const root = render(PERSON, 'true');

      const focusable = all(
        root,
        'a[href], button, input, select, textarea, [tabindex]',
      ).filter((el) => el.getAttribute('tabindex') !== '-1');
      const giveButton = root.querySelector('product-config button');
      expect(giveButton).not.toBeNull();
      expect(focusable).toEqual([
        linkNamed(root, 'John and Jane Smith'),
        giveButton,
        learnMoreLinks(root)[0],
      ]);
      expect(
        isBefore(root.querySelector('product-config'), learnMoreLinks(root)[0]),
      ).toBe(true);
    });

    it('C9.10 sends no details event when Give is clicked', () => {
      jest
        .spyOn(productModalService, 'configureProduct')
        .mockImplementation(() => {});
      const root = render(PERSON);

      const giveButton = root.querySelector('product-config button');
      expect(giveButton).not.toBeNull();
      click(root, giveButton);

      expect(analyticsFactory.productViewDetailsEvent).not.toHaveBeenCalled();
    });
  });

  describe('C10 missing fields and unknown facets', () => {
    const withAll = (value) => (facet) => {
      const card = { ...MINIMAL, facet };
      OPTIONAL_FIELDS.forEach((field) => {
        card[field] = value;
      });
      return card;
    };
    const minimalCards = {
      minimal: (facet) => ({ ...MINIMAL, facet }),
      'all null': withAll(null),
      'all undefined': withAll(undefined),
    };

    const expectFacetRules = (root, card) => {
      expect(root.textContent).not.toMatch(NULLISH);
      expect(nameToNumber(root, card)).toEqual('');
      const give = root.querySelector('product-config');
      if (card.facet === 'person') {
        expect(labelsIn(root).map((el) => norm(el.textContent))).toEqual([
          'Missionary',
        ]);
        expectThumbnail(root, '0555555');
        expect(give.getAttribute('campaign-page')).toEqual('');
      } else if (card.facet === 'ministry') {
        expect(labelsIn(root).map((el) => norm(el.textContent))).toEqual([
          'Ministry',
        ]);
        expectLogo(root);
      } else {
        expect(labelsIn(root)).toHaveLength(0);
        expectThumbnail(root, '0555555');
        const src = imgs(root)[0].getAttribute('src');
        expect(src).not.toContain('campaign=null');
        expect(src).not.toContain('campaign=undefined');
        expect(give.getAttribute('campaign-page')).toEqual('');
      }
    };

    const expectNoNullishAttributes = (root) => {
      all(root, '*').forEach((el) => {
        CHECKED_ATTRIBUTES.forEach((name) => {
          if (el.hasAttribute(name)) {
            expect(`${name}=${el.getAttribute(name)}`).not.toMatch(
              /=.*(null|undefined)/i,
            );
          }
        });
      });
    };

    it.each(FACETS)(
      'C10.1 renders a minimal %s card with its name, number and buttons',
      (facet) => {
        const root = render({ ...MINIMAL, facet }, 'true');
        expectNoErrors();

        expect(root.textContent).not.toMatch(NULLISH);
        expect(linkNamed(root, 'Jane Doe').getAttribute('href')).toEqual(
          '/0555555',
        );
        expect(numberEl(root, '0555555')).toBeDefined();
        expect(all(root, 'product-config')).toHaveLength(1);
        expect(learnMoreLinks(root)).toHaveLength(1);
      },
    );

    it('C10.2 follows the left-out rules on a minimal missionary card', () => {
      const card = { ...MINIMAL, facet: 'person' };
      expectFacetRules(render(card, 'true'), card);
    });

    it('C10.3 follows the left-out rules on a minimal ministry card', () => {
      const card = { ...MINIMAL, facet: 'ministry' };
      expectFacetRules(render(card, 'true'), card);
    });

    it('C10.4 follows the left-out rules on a minimal featured card', () => {
      const card = { ...MINIMAL, facet: 'featured' };
      expectFacetRules(render(card, 'true'), card);
    });

    it.each(FACETS)(
      'C10.5 treats every optional field set to null like missing on a %s card',
      (facet) => {
        const card = withAll(null)(facet);
        expectFacetRules(render(card, 'true'), card);
      },
    );

    it.each(FACETS)(
      'C10.6 treats every optional field set to undefined like missing on a %s card',
      (facet) => {
        const card = withAll(undefined)(facet);
        expectFacetRules(render(card, 'true'), card);
      },
    );

    it.each(
      Object.keys(minimalCards).flatMap((kind) =>
        FACETS.map((facet) => [kind, facet]),
      ),
    )(
      'C10.7 puts no null or undefined in the attributes of a %s %s card',
      (kind, facet) => {
        expectNoNullishAttributes(render(minimalCards[kind](facet), 'true'));
      },
    );

    const noFacet = without(
      {
        ...PERSON,
        ministry: 'Sightline',
        summary: 'Some summary',
        photo: '/content/dam/x.jpg',
        hasCoverPhoto: false,
      },
      'facet',
    );
    const expectFallback = (card) => {
      const root = render(card, 'true');
      expectNoErrors();

      expect(textOutsideGive(root)).not.toMatch(
        /\b(missionary|ministry|featured)\b/i,
      );
      expect(imgs(root)).toHaveLength(1);
      const src = imgs(root)[0].getAttribute('src');
      expect(src).toContain('designationNumber=0123456');
      expect(src).not.toEqual('/content/dam/x.jpg');
      expect(src).not.toContain('cru-logo');
      expect(svgs(root)).toHaveLength(0);
      expect(nameToNumber(root, card)).toEqual('');
      expect(root.textContent).not.toContain('Sightline');
      expect(root.textContent).not.toContain('Some summary');
      expect(linkNamed(root, 'John and Jane Smith')).toBeDefined();
      expect(numberEl(root, '0123456')).toBeDefined();
      expect(all(root, 'product-config')).toHaveLength(1);
      expect(learnMoreLinks(root)).toHaveLength(1);
    };

    it('C10.8 falls back to no label, the thumbnail and no line with no facet', () => {
      expectFallback(noFacet);
    });

    it.each([null, '', 'staff', 'Person', 'MINISTRY'])(
      'C10.9 falls back the same way for facet %p',
      (facet) => {
        expectFallback({ ...noFacet, facet });
      },
    );

    it('C10.10 never changes the Card object', () => {
      const card = Object.freeze({ ...PERSON });
      // structuredClone is not in Jest's jsdom; the card is flat, so a spread
      // copy is the same snapshot.
      const copy = { ...card };
      const root = render(card);
      click(root, learnMoreLinks(root)[0]);

      expectNoErrors();
      expect(card).toEqual(copy);
      expect(Object.keys(card)).toEqual(Object.keys(copy));
    });

    it.each([
      ['missing', without(MINIMAL, 'path')],
      ['null', { ...MINIMAL, path: null }],
    ])('C10.12 handles a %s path', (_, card) => {
      const root = render(card);
      expectNoErrors();

      const hrefs = [linkNamed(root, 'Jane Doe'), learnMoreLinks(root)[0]].map(
        (a) => a.getAttribute('href') || '',
      );
      hrefs.forEach((href) => expect(href).not.toMatch(/null|undefined/));
      expect(root.textContent).not.toMatch(NULLISH);
    });

    it('C10.13 handles a missing designation number', () => {
      const root = render(without(MINIMAL, 'designationNumber'));
      expectNoErrors();

      expect(root.textContent).not.toContain('#undefined');
      expect(root.textContent).not.toContain('#null');
      expect(root.textContent).not.toMatch(NULLISH);
      expectNoNullishAttributes(root);
    });
  });
});
