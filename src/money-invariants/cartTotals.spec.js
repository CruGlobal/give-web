import angular from 'angular';
import 'angular-mocks';
import fc from 'fast-check';
import moment from 'moment';
import { advanceTo, clear } from 'jest-date-mock';
import cartModule from 'common/services/api/cart.service';
import analyticsModule from 'app/analytics/analytics.factory';
import {
  runs,
  cartItems,
  frequencies,
  centsToDollars,
  formatCents,
  dollarsToCents,
  serverAmountWithFeesCents,
} from './support/money';

const intervals = {
  Single: 'NA',
  Monthly: 'MON',
  Quarterly: 'QUARTERLY',
  Annually: 'ANNUAL',
};

const cost = (cents, withFeesCents) => ({
  amount: centsToDollars(cents),
  display: formatCents(cents),
  'amount-with-fees': centsToDollars(withFeesCents),
  'display-with-fees': formatCents(withFeesCents),
});

// Builds the cart the way Cortex does: each frequency totalled, fees rounded per gift then added (RatetotalServiceImpl).
function cortexCart(items) {
  const lineItems = items.map(({ cents, frequency }, index) => ({
    self: { uri: `/carts/crugive/cart/lineitems/${index}` },
    rate: {
      recurrence: { display: frequency },
      cost: [cost(cents, serverAmountWithFeesCents(cents))],
    },
    configuration: {
      AMOUNT: centsToDollars(cents),
      RECURRING_DAY_OF_MONTH: '15',
      RECURRING_START_MONTH: '01',
    },
    itemDefinition: { 'display-name': `Gift ${index}`, details: [] },
    itemCode: { code: `000000${index}` },
    item: {
      self: { uri: `/items/crugive/${index}` },
      _offer: [{ _code: [{ code: `000000${index}` }] }],
    },
  }));

  const usedFrequencies = frequencies.filter((frequency) =>
    items.some((item) => item.frequency === frequency),
  );
  const recurringFirst = [
    ...usedFrequencies.filter((frequency) => frequency !== 'Single'),
    ...usedFrequencies.filter((frequency) => frequency === 'Single'),
  ];
  const rateTotals = recurringFirst.map((frequency) => {
    const gifts = items.filter((item) => item.frequency === frequency);
    const cents = gifts.reduce((sum, gift) => sum + gift.cents, 0);
    const withFees = gifts.reduce(
      (sum, gift) => sum + serverAmountWithFeesCents(gift.cents),
      0,
    );
    return {
      recurrence: { display: frequency, interval: intervals[frequency] },
      cost: cost(cents, withFees),
    };
  });

  const allCents = items.reduce((sum, item) => sum + item.cents, 0);
  return {
    lineItems,
    rateTotals,
    total: {
      links: [{ rel: 'cart', uri: '/carts/crugive/cart' }],
      cost: {
        amount: centsToDollars(allCents),
        display: formatCents(allCents),
      },
    },
  };
}

const sumCents = (values) =>
  values.reduce((sum, value) => sum + dollarsToCents(value), 0);

describe('money invariant: gifts add up to the totals', () => {
  beforeEach(
    angular.mock.module(cartModule.name, analyticsModule.name, 'environment'),
  );

  let cartService;
  let analyticsFactory;
  let $window;
  beforeEach(inject((_cartService_, _analyticsFactory_, _$window_) => {
    cartService = _cartService_;
    analyticsFactory = _analyticsFactory_;
    $window = _$window_;
    jest.spyOn(cartService, 'setCartCountCookie').mockImplementation(() => {});
    advanceTo(moment('2026-01-01').toDate());
  }));

  afterEach(clear);

  it('each frequency total is the sum of its gifts, with and without fees', () => {
    fc.assert(
      fc.property(cartItems, (items) => {
        const cart = cartService.handleCartResponse(
          cortexCart(items),
          '2026-01-15',
        );

        expect(cart.items).toHaveLength(items.length);
        cart.frequencyTotals.forEach((total) => {
          const gifts = cart.items.filter(
            (item) => item.frequency === total.frequency,
          );
          expect(sumCents(gifts.map((gift) => gift.amount))).toEqual(
            dollarsToCents(total.amount),
          );
          expect(sumCents(gifts.map((gift) => gift.amountWithFees))).toEqual(
            dollarsToCents(total.amountWithFees),
          );
          expect(total.amount).toBeGreaterThan(0);
          expect(total.amountWithFees).toBeGreaterThanOrEqual(total.amount);
        });
      }),
      runs,
    );
  });

  it('the amount charged today is the one-time total, listed first', () => {
    fc.assert(
      fc.property(cartItems, (items) => {
        const cart = cartService.handleCartResponse(
          cortexCart(items),
          '2026-01-15',
        );
        const oneTimeCents = items
          .filter((item) => item.frequency === 'Single')
          .reduce((sum, item) => sum + item.cents, 0);

        if (oneTimeCents > 0) {
          expect(dollarsToCents(cart.cartTotal)).toEqual(oneTimeCents);
          expect(cart.frequencyTotals[0].frequency).toEqual('Single');
        }
        expect(cart.items.map((item) => dollarsToCents(item.amount))).toEqual(
          items.map((item) => item.cents).reverse(),
        );
      }),
      runs,
    );
  });

  it('the purchase sent to analytics adds up: gifts to the total, fees to the fee', () => {
    let purchaseNumber = 0;
    fc.assert(
      fc.property(cartItems, fc.boolean(), (items, coverFees) => {
        const cart = cartService.handleCartResponse(
          cortexCart(items),
          '2026-01-15',
        );
        $window.dataLayer = [];
        purchaseNumber++;
        analyticsFactory.purchase({}, cart, coverFees);
        analyticsFactory.transactionEvent({
          rawData: { 'purchase-number': String(purchaseNumber) },
          paymentInstruments: {},
          donorDetails: { 'donor-type': 'Household' },
        });

        const { ecommerce } = $window.dataLayer.find(
          (event) => event.event === 'purchase',
        );
        const giftCents = items.reduce((sum, item) => sum + item.cents, 0);
        const feeCents = items.reduce(
          (sum, item) =>
            sum + serverAmountWithFeesCents(item.cents) - item.cents,
          0,
        );

        if (coverFees) {
          expect(dollarsToCents(ecommerce.value)).toEqual(giftCents + feeCents);
          expect(dollarsToCents(ecommerce.processing_fee)).toEqual(feeCents);
          expect(
            sumCents(ecommerce.items.map((item) => item.processingFee)),
          ).toEqual(feeCents);
        } else {
          expect(dollarsToCents(ecommerce.value)).toEqual(giftCents);
          expect(ecommerce.processing_fee).toBeUndefined();
        }
        ecommerce.items.forEach((item) => {
          expect(Number(item.price)).toBeGreaterThan(0);
        });
      }),
      runs,
    );
  });
});
