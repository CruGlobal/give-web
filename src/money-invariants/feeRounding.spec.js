import angular from 'angular';
import 'angular-mocks';
import fc from 'fast-check';
import module from 'app/productConfig/productConfigForm/productConfigForm.component';
import {
  runs,
  giftCents,
  centsToDollars,
  formatCents,
  displayToCents,
  serverAmountWithFeesCents,
} from './support/money';

describe('money invariant: cover-fees amount shown to the donor', () => {
  beforeEach(angular.mock.module(module.name));

  let $ctrl;
  beforeEach(inject(($componentController) => {
    $ctrl = $componentController(
      module.name,
      {},
      {
        itemConfigForm: { $setDirty: jest.fn() },
        itemConfig: {},
        updateQueryParam: jest.fn(),
        onStateChange: jest.fn(),
      },
    );
  }));

  it('matches what the server charges, to the cent', () => {
    fc.assert(
      fc.property(giftCents, (cents) => {
        $ctrl.setAmount(centsToDollars(cents));

        expect($ctrl.itemConfig.priceWithFees).toEqual(
          formatCents(serverAmountWithFeesCents(cents)),
        );
      }),
      runs,
    );
  });

  it.each([
    [100, '$1.02'],
    [2500, '$25.60'],
    [10000, '$102.41'],
    [123456, '$1,264.27'],
  ])('shows known server amounts: %i cents becomes %s', (cents, expected) => {
    expect(formatCents(serverAmountWithFeesCents(cents))).toEqual(expected);
    $ctrl.setAmount(centsToDollars(cents));

    expect($ctrl.itemConfig.priceWithFees).toEqual(expected);
  });

  it('is never less than the gift and never adds more than the 2.35% fee plus a cent', () => {
    fc.assert(
      fc.property(giftCents, (cents) => {
        $ctrl.setAmount(centsToDollars(cents));
        const withFees = displayToCents($ctrl.itemConfig.priceWithFees);

        expect(withFees).toBeGreaterThanOrEqual(cents);
        expect(withFees - cents).toBeLessThanOrEqual(
          Math.ceil(cents * 0.0241) + 1,
        );
      }),
      runs,
    );
  });

  it('is the same whether the donor clicks a suggested amount or types it', () => {
    fc.assert(
      fc.property(giftCents, fc.boolean(), (cents, trailingZeros) => {
        const dollars = centsToDollars(cents);
        const typed = trailingZeros ? dollars.toFixed(2) : String(dollars);

        $ctrl.changeAmount(dollars);
        const clicked = $ctrl.itemConfig.priceWithFees;
        $ctrl.changeCustomAmount(typed);

        expect($ctrl.itemConfig.priceWithFees).toEqual(clicked);
        expect($ctrl.itemConfig.AMOUNT).toEqual(dollars);
      }),
      runs,
    );
  });

  it('never goes down when the gift goes up', () => {
    fc.assert(
      fc.property(giftCents, giftCents, (a, b) => {
        const [low, high] = a <= b ? [a, b] : [b, a];
        $ctrl.setAmount(centsToDollars(low));
        const lowWithFees = displayToCents($ctrl.itemConfig.priceWithFees);
        $ctrl.setAmount(centsToDollars(high));
        const highWithFees = displayToCents($ctrl.itemConfig.priceWithFees);

        expect(highWithFees).toBeGreaterThanOrEqual(lowWithFees);
      }),
      runs,
    );
  });
});
