import fc from 'fast-check';
import moment from 'moment';
import { advanceTo, clear } from 'jest-date-mock';
import {
  startDate,
  startMonth,
  quarterlyMonths,
  possibleTransactionDays,
  possibleTransactionMonths,
  _earliestValidDate,
} from 'common/services/giftHelpers/giftDates.service';
import { runs } from './support/money';

const today = fc.date({
  min: new Date('2020-01-01T00:00:00Z'),
  max: new Date('2035-12-31T00:00:00Z'),
});
const daysUntilNextDraw = fc.integer({ min: -30, max: 60 });
const transactionDay = fc.integer({ min: 1, max: 28 });
const month = fc.integer({ min: 1, max: 12 });

const day = (date) => moment(date).format('YYYY-MM-DD');

function setUp(now, drawOffset) {
  advanceTo(now);
  return moment.utc(now).add(drawOffset, 'days').format('YYYY-MM-DD');
}

describe('money invariant: recurring gift schedules', () => {
  afterEach(clear);

  it('a monthly gift starts on the chosen day, never in the past, and within a month', () => {
    fc.assert(
      fc.property(
        today,
        daysUntilNextDraw,
        transactionDay,
        (now, drawOffset, chosenDay) => {
          const nextDrawDate = setUp(now, drawOffset);
          const earliest = _earliestValidDate(nextDrawDate);
          const start = startDate(chosenDay, nextDrawDate);

          expect(start.date()).toEqual(chosenDay);
          expect(day(start) >= day(earliest)).toBe(true);
          expect(day(start) <= day(earliest.clone().add(1, 'months'))).toBe(
            true,
          );
          expect(day(start) >= moment.utc(now).format('YYYY-MM-DD')).toBe(true);
        },
      ),
      runs,
    );
  });

  it('an annual gift starts on the chosen month and day, never in the past, and within a year', () => {
    fc.assert(
      fc.property(
        today,
        daysUntilNextDraw,
        transactionDay,
        month,
        (now, drawOffset, chosenDay, chosenMonth) => {
          const nextDrawDate = setUp(now, drawOffset);
          const earliest = _earliestValidDate(nextDrawDate);
          const start = startMonth(chosenDay, chosenMonth, nextDrawDate);

          expect(start.date()).toEqual(chosenDay);
          expect(start.month() + 1).toEqual(chosenMonth);
          expect(day(start) >= day(earliest)).toBe(true);
          expect(day(start) <= day(earliest.clone().add(1, 'years'))).toBe(
            true,
          );
        },
      ),
      runs,
    );
  });

  it('a quarterly gift lists four months, three months apart, starting with the first draw', () => {
    fc.assert(
      fc.property(
        today,
        daysUntilNextDraw,
        transactionDay,
        (now, drawOffset, chosenDay) => {
          const nextDrawDate = setUp(now, drawOffset);
          const first = startDate(chosenDay, nextDrawDate);
          const expected = [0, 1, 2, 3].map((quarter) =>
            first.clone().add(quarter, 'quarters').format('MMMM'),
          );

          expect(quarterlyMonths(chosenDay, nextDrawDate)).toEqual(
            `${expected.slice(0, 3).join(', ')}, and ${expected[3]}`,
          );
        },
      ),
      runs,
    );
  });

  it('the date picker offers only months with a day left, and only days 1 to 28 that have not passed', () => {
    fc.assert(
      fc.property(today, daysUntilNextDraw, (now, drawOffset) => {
        const nextDrawDate = setUp(now, drawOffset);
        const firstAllowed = moment.max(moment.utc(), moment.utc(nextDrawDate));

        possibleTransactionMonths(nextDrawDate).forEach((monthStart) => {
          const offered = possibleTransactionDays(
            moment.utc(monthStart).month() + 1,
            nextDrawDate,
          ).map(Number);

          expect(offered.length).toBeGreaterThan(0);
          offered.forEach((offeredDay, index) => {
            expect(offeredDay).toBeGreaterThanOrEqual(1);
            expect(offeredDay).toBeLessThanOrEqual(28);
            if (index > 0) {
              expect(offeredDay).toEqual(offered[index - 1] + 1);
            }
          });
          if (moment.utc(monthStart).month() === firstAllowed.month()) {
            offered.forEach((offeredDay) => {
              expect(offeredDay).toBeGreaterThanOrEqual(firstAllowed.date());
            });
          }
        });
      }),
      runs,
    );
  });
});
