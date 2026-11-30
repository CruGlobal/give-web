import angular from 'angular';
import 'angular-mocks';
import fc from 'fast-check';
import module from 'app/productConfig/productConfigForm/productConfigForm.component';
import { runs } from './support/money';

const typedAmounts = fc.oneof(
  fc.string(),
  fc.stringMatching(/^-?\$?[0-9,]{0,10}(\.[0-9]{0,3})?$/),
  fc.stringMatching(/^ ?[0-9]{1,8}(\.[0-9]{1,2})? ?$/),
);

describe('money invariant: what a donor can type as a custom amount', () => {
  beforeEach(angular.mock.module(module.name));

  let accepts;
  beforeEach(inject(($componentController) => {
    const amount = { $parsers: [], $validators: {} };
    const $ctrl = $componentController(
      module.name,
      {},
      { itemConfigForm: { amount }, customInputActive: true },
    );
    $ctrl.addCustomValidators();

    accepts = (typed) => {
      const parsed = amount.$parsers.reduce(
        (value, parse) => parse(value),
        typed,
      );
      const valid = Object.values(amount.$validators).every((check) =>
        check(parsed),
      );
      return { valid, parsed };
    };
  }));

  it('only lets through amounts from $1 to under $10M with whole cents', () => {
    fc.assert(
      fc.property(typedAmounts, (typed) => {
        const { valid, parsed } = accepts(typed);
        fc.pre(valid);
        const dollars = parseFloat(parsed);

        expect(Number.isFinite(dollars)).toBe(true);
        expect(dollars).toBeGreaterThanOrEqual(1);
        expect(dollars).toBeLessThan(10000000);
        expect(
          Math.abs(dollars * 100 - Math.round(dollars * 100)),
        ).toBeLessThan(1e-6);
      }),
      { ...runs, numRuns: 2000 },
    );
  });

  it('never lets through a negative amount', () => {
    fc.assert(
      fc.property(typedAmounts, (typed) => {
        fc.pre(typed.includes('-'));

        expect(accepts(typed).valid).toBe(false);
      }),
      runs,
    );
  });

  it('accepts every plain dollars-and-cents amount in range', () => {
    fc.assert(
      fc.property(fc.integer({ min: 100, max: 999999999 }), (cents) => {
        const typed = (cents / 100).toFixed(2);

        expect(accepts(typed).valid).toBe(true);
        expect(accepts(`$${typed}`).valid).toBe(true);
      }),
      runs,
    );
  });
});
