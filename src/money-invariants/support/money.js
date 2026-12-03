import fc from 'fast-check';

export const runs = { numRuns: 300 };

// Same rule as CoverCcFeesUtil.calculateNewAmount in give-ep-commerce: amount / 0.9765, rounded HALF_UP to cents.
export function serverAmountWithFeesCents(cents) {
  return Number((BigInt(cents) * 20000n + 9765n) / (9765n * 2n));
}

export function centsToDollars(cents) {
  return cents / 100;
}

export function formatCents(cents) {
  const dollars = Math.floor(cents / 100).toLocaleString('en-US');
  const remainder = String(cents % 100).padStart(2, '0');
  return `$${dollars}.${remainder}`;
}

export function dollarsToCents(value) {
  return Math.round(Number(value) * 100);
}

export function displayToCents(display) {
  return dollarsToCents(display.replace(/[$,]/g, ''));
}

// Gift amounts the site accepts: $1.00 up to just under $10M.
export const giftCents = fc.integer({ min: 100, max: 999999999 });

export const frequencies = ['Single', 'Monthly', 'Quarterly', 'Annually'];

export const cartItems = fc.array(
  fc.record({
    cents: giftCents,
    frequency: fc.constantFrom(...frequencies),
  }),
  { minLength: 1, maxLength: 10 },
);
