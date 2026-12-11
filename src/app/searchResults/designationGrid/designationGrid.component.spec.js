import angular from 'angular';
import 'angular-mocks';

import module from './designationGrid.component';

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
const LENT = {
  ...FEATURED,
  key: '2294714|lent2026',
  campaignPage: 'lent2026',
  name: 'Lent Outreach',
};

const norm = (text) => (text || '').replace(/\s+/g, ' ').trim();
const all = (root, selector) => Array.from(root.querySelectorAll(selector));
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
const HEADING_LINK = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', '[role="heading"]']
  .map((h) => `${h} a`)
  .join(', ');
const nameIn = (el) => norm(el.querySelector(HEADING_LINK).textContent);
const numberIn = (el) =>
  norm(deepest(el, (t) => /^#\d+$/.test(t))[0].textContent);
const cardItems = (root) =>
  all(root, 'li').filter((li) => li.querySelector('designation-card'));
const placeholders = (root) =>
  all(root, 'li').filter((li) => !li.querySelector('designation-card'));
const labelsIn = (root) =>
  deepest(root, (t) => t === 'Missionary' || t === 'Ministry').filter(
    (el) => !el.closest('product-config'),
  );
const learnMore = (root) =>
  all(root, 'a').find((a) => norm(a.textContent) === 'Learn more');
const click = (root, el) => {
  const stop = (event) => event.preventDefault();
  root.addEventListener('click', stop, true);
  el.dispatchEvent(
    new MouseEvent('click', { bubbles: true, cancelable: true }),
  );
  root.removeEventListener('click', stop, true);
};
// Every id a card's buttons point at must be unique in `root` and hold that
// card's name.
const expectDescribedByOwnName = (root) => {
  const cards = all(root, 'designation-card');
  const nameIds = cards.map((card) => {
    const name = nameIn(card);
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
      const targets = all(root, `[id="${id}"]`);
      expect(targets).toHaveLength(1);
      expect(norm(targets[0].textContent)).toEqual(name);
    });
    return refs[0];
  });
  expect(new Set(nameIds).size).toEqual(cards.length);
};

describe('designationGrid', () => {
  let $compile, $rootScope, $exceptionHandler, analyticsFactory;

  beforeEach(angular.mock.module(module.name));

  beforeEach(inject((
    _$compile_,
    _$rootScope_,
    _$exceptionHandler_,
    _analyticsFactory_,
  ) => {
    $compile = _$compile_;
    $rootScope = _$rootScope_;
    $exceptionHandler = _$exceptionHandler_;
    analyticsFactory = _analyticsFactory_;
    jest
      .spyOn(analyticsFactory, 'productViewDetailsEvent')
      .mockImplementation(() => {});
  }));

  let scope;
  // attrs is the attribute text after the tag name.
  const render = (attrs, values = {}) => {
    scope = $rootScope.$new();
    Object.assign(scope, values);
    const element = $compile(`<designation-grid ${attrs}></designation-grid>`)(
      scope,
    );
    $rootScope.$digest();
    return element[0];
  };
  // Errors in a digest are logged to $exceptionHandler here, not thrown.
  const expectNoErrors = () => expect($exceptionHandler.errors).toEqual([]);

  describe('C1 one card per item, in order, as list items', () => {
    it('C1.1 shows each card as a list item in the given order', () => {
      const root = render(
        'cards="cards" show-badges="false" skeleton-count="0"',
        { cards: [PERSON, MINISTRY, FEATURED] },
      );

      const items = all(root, 'li');
      expect(items).toHaveLength(3);
      const list = items[0].parentElement;
      items.forEach((li) => expect(li.parentElement).toBe(list));
      expect(
        ['UL', 'OL'].includes(list.tagName) ||
          list.getAttribute('role') === 'list',
      ).toBe(true);
      items.forEach((li) => {
        expect(all(li, 'designation-card')).toHaveLength(1);
        expect(li.closest('[aria-hidden="true"]')).toBeNull();
      });
      expect(items.map(nameIn)).toEqual([
        'John and Jane Smith',
        'Greatest Needs Fund',
        'Easter Outreach',
      ]);
      expect(items.map(numberIn)).toEqual(['#0123456', '#0763355', '#2294714']);
    });

    it('C1.2 keeps a reversed order', () => {
      const root = render('cards="cards"', {
        cards: [FEATURED, MINISTRY, PERSON],
      });

      expect(all(root, 'li').map(nameIn)).toEqual([
        'Easter Outreach',
        'Greatest Needs Fund',
        'John and Jane Smith',
      ]);
    });

    it('C1.3 shows nothing for an empty list', () => {
      const root = render('cards="cards"', { cards: [] });
      expectNoErrors();

      expect(all(root, 'li')).toHaveLength(0);
      expect(all(root, 'designation-card')).toHaveLength(0);
    });

    it.each([
      ['left off', '', {}],
      ['null', 'cards="cards"', { cards: null }],
      ['undefined', 'cards="cards"', { cards: undefined }],
    ])('C1.4 shows nothing when cards is %s', (_, attrs, values) => {
      const root = render(attrs, values);
      expectNoErrors();

      expect(all(root, 'li')).toHaveLength(0);
      expect(root.textContent).not.toMatch(/\b(null|undefined)\b/i);
    });

    it('C1.5 redraws when cards is replaced with a new array', () => {
      const root = render('cards="cards"', { cards: [PERSON] });

      scope.cards = [
        FEATURED,
        PERSON,
        MINISTRY,
        {
          ...PERSON,
          key: '0999999',
          designationNumber: '0999999',
          name: 'Ann Lee',
        },
      ];
      $rootScope.$digest();

      expect(all(root, 'li').map(nameIn)).toEqual([
        'Easter Outreach',
        'John and Jane Smith',
        'Greatest Needs Fund',
        'Ann Lee',
      ]);
    });

    it('C1.6 shows two cards that share a designation number', () => {
      const root = render('cards="cards"', { cards: [{ ...FEATURED }, LENT] });
      expectNoErrors();

      expect(all(root, 'li').map(nameIn)).toEqual([
        'Easter Outreach',
        'Lent Outreach',
      ]);
    });

    it('C1.7 shows all 48 cards of a first page', () => {
      const cards = Array.from({ length: 48 }, (_, i) => ({
        ...PERSON,
        key: `${1000000 + i}`,
        designationNumber: `${1000000 + i}`,
        name: `Person ${i}`,
      }));
      const root = render('cards="cards"', { cards });

      const items = all(root, 'li');
      expect(items).toHaveLength(48);
      expect(nameIn(items[0])).toEqual('Person 0');
      expect(nameIn(items[47])).toEqual('Person 47');
    });
  });

  describe('C2 skeleton-count placeholders', () => {
    const expectHiddenBlanks = (root, count) => {
      const blanks = placeholders(root);
      expect(blanks).toHaveLength(count);
      blanks.forEach((li) => {
        const hidden = li.closest('[aria-hidden="true"]');
        expect(hidden).not.toBeNull();
        expect(root.contains(hidden)).toBe(true);
        expect(norm(li.textContent)).toEqual('');
        expect(
          li.querySelector('a, button, img, product-config, designation-card'),
        ).toBeNull();
      });
    };

    it('C2.1 shows 3 hidden, empty placeholders', () => {
      const root = render('cards="cards" skeleton-count="3"', { cards: [] });

      expectHiddenBlanks(root, 3);
    });

    it('C2.2 shows exactly 1 placeholder', () => {
      const root = render('cards="cards" skeleton-count="1"', { cards: [] });

      expectHiddenBlanks(root, 1);
    });

    it('C2.3 shows no placeholders for 0', () => {
      const root = render('cards="cards" skeleton-count="0"', { cards: [] });

      expect(placeholders(root)).toHaveLength(0);
      expect(all(root, 'li')).toHaveLength(0);
      expect(all(root, '[aria-hidden="true"]')).toHaveLength(0);
    });

    it('C2.4 shows no placeholders when skeleton-count is left off', () => {
      const root = render('cards="cards"', { cards: [] });
      expectNoErrors();

      expect(placeholders(root)).toHaveLength(0);
    });

    it('C2.5 shows placeholders with no cards attribute', () => {
      const root = render('skeleton-count="2"');
      expectNoErrors();

      expectHiddenBlanks(root, 2);
    });

    it('C2.6 shows real cards and placeholders together', () => {
      const root = render('cards="cards" skeleton-count="2"', {
        cards: [PERSON, MINISTRY],
      });

      const items = cardItems(root);
      expect(items.map(nameIn)).toEqual([
        'John and Jane Smith',
        'Greatest Needs Fund',
      ]);
      items.forEach((li) =>
        expect(li.closest('[aria-hidden="true"]')).toBeNull(),
      );
      expectHiddenBlanks(root, 2);
    });

    it('C2.7 follows a changing count', () => {
      const root = render('cards="cards" skeleton-count="count"', {
        cards: [],
        count: 4,
      });
      expect(placeholders(root)).toHaveLength(4);

      scope.count = 0;
      $rootScope.$digest();

      expect(placeholders(root)).toHaveLength(0);
    });

    it('C2.8 shows no placeholders for -1', () => {
      const root = render('cards="cards" skeleton-count="-1"', { cards: [] });
      expectNoErrors();

      expect(placeholders(root)).toHaveLength(0);
    });
  });

  describe('C5 labels from show-badges', () => {
    it('C5.7 labels missionary and ministry cards, not featured, when true', () => {
      const root = render('cards="cards" show-badges="true"', {
        cards: [PERSON, MINISTRY, FEATURED],
      });

      expect(labelsIn(root)).toHaveLength(2);
      const items = all(root, 'li');
      expect(labelsIn(items[0]).map((el) => norm(el.textContent))).toEqual([
        'Missionary',
      ]);
      expect(labelsIn(items[1]).map((el) => norm(el.textContent))).toEqual([
        'Ministry',
      ]);
      expect(labelsIn(items[2])).toHaveLength(0);
    });

    it('C5.8 shows no labels when show-badges is "false"', () => {
      const root = render('cards="cards" show-badges="false"', {
        cards: [PERSON, MINISTRY, FEATURED],
      });

      expect(textOutsideGive(root)).not.toMatch(/\b(missionary|ministry)\b/i);
    });

    it('C5.9 shows no labels when show-badges is left off', () => {
      const root = render('cards="cards"', { cards: [PERSON, MINISTRY] });

      expect(labelsIn(root)).toHaveLength(0);
    });

    it('C5.10 follows a changing show-badges value', () => {
      const root = render('cards="cards" show-badges="badges"', {
        cards: [PERSON, MINISTRY],
        badges: true,
      });
      expect(labelsIn(root)).toHaveLength(2);

      scope.badges = false;
      $rootScope.$digest();
      expect(labelsIn(root)).toHaveLength(0);

      scope.badges = true;
      $rootScope.$digest();
      expect(labelsIn(root)).toHaveLength(2);
    });
  });

  describe("C8 Give is described by each card's own name", () => {
    it('C8.7 gives two cards in one grid different ids', () => {
      const root = render('cards="cards"', { cards: [PERSON, MINISTRY] });

      const ids = all(root, 'product-config').map((el) =>
        el.getAttribute('described-by'),
      );
      expect(ids[0]).not.toEqual(ids[1]);
      expectDescribedByOwnName(root);
    });

    it('C8.8 keeps ids unique across two grids on one page', () => {
      const scopeTwo = $rootScope.$new();
      scopeTwo.a = [PERSON];
      scopeTwo.b = [MINISTRY];
      const container = $compile(
        '<div><designation-grid cards="a"></designation-grid>' +
          '<designation-grid cards="b"></designation-grid></div>',
      )(scopeTwo)[0];
      $rootScope.$digest();

      expect(all(container, 'designation-card')).toHaveLength(2);
      expectDescribedByOwnName(container);
    });

    it('C8.9 gives two featured cards with the same number different ids', () => {
      const root = render('cards="cards"', { cards: [FEATURED, LENT] });

      expect(all(root, 'designation-card').map(nameIn)).toEqual([
        'Easter Outreach',
        'Lent Outreach',
      ]);
      expectDescribedByOwnName(root);
    });
  });

  describe('C9 Learn more in a grid', () => {
    it("C9.8 sends the clicked card's own details event", () => {
      const root = render('cards="cards"', { cards: [PERSON, MINISTRY] });

      click(root, learnMore(all(root, 'li')[1]));

      expect(analyticsFactory.productViewDetailsEvent).toHaveBeenCalledTimes(1);
      expect(analyticsFactory.productViewDetailsEvent).toHaveBeenCalledWith(
        MINISTRY,
      );
    });
  });

  describe('C10 Card objects', () => {
    it('C10.11 adds nothing to the Card objects', () => {
      const person = Object.freeze({ ...PERSON });
      const ministry = Object.freeze({ ...MINISTRY });
      render('cards="cards"', { cards: [person, ministry] });
      expectNoErrors();

      expect(Object.keys(person)).toEqual(Object.keys(PERSON));
      expect(Object.keys(ministry)).toEqual(Object.keys(MINISTRY));
    });
  });
});
