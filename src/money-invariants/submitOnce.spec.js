import angular from 'angular';
import 'angular-mocks';
import fc from 'fast-check';
import { Subject } from 'rxjs/Subject';
import { Observable } from 'rxjs/Observable';
import 'rxjs/add/observable/of';
import module from 'common/services/api/order.service';
import { runs } from './support/money';

// One checkout session as the donor and the network see it: clicks on Give, and the charge request finishing.
const checkoutSteps = fc.array(fc.constantFrom('click', 'succeed', 'fail'), {
  minLength: 1,
  maxLength: 40,
});

describe('money invariant: one click, one charge', () => {
  beforeEach(angular.mock.module(module.name));

  let orderService;
  beforeEach(inject((_orderService_, $window) => {
    orderService = _orderService_;
    jest.spyOn($window, 'scrollTo').mockImplementation(() => {});
    jest.spyOn(orderService.$log, 'error').mockImplementation(() => {});
    jest
      .spyOn(orderService, 'saveDonorDataForRegistration')
      .mockImplementation(() => {});
    jest
      .spyOn(orderService.analyticsFactory, 'checkoutFieldError')
      .mockImplementation(() => {});
  }));

  const checkoutController = (paymentType) => ({
    submittingOrder: false,
    onSubmittingOrder: jest.fn(),
    onSubmitted: jest.fn(),
    loadCart: jest.fn(),
    $scope: { $emit: jest.fn() },
    donorDetails: { 'registration-state': 'COMPLETED' },
    [paymentType]: {},
  });

  it('never has more than one charge request in flight, however the donor clicks', () => {
    fc.assert(
      fc.property(
        checkoutSteps,
        fc.constantFrom(
          'creditCardPaymentDetails',
          'bankAccountPaymentDetails',
        ),
        (steps, paymentType) => {
          const controller = checkoutController(paymentType);
          const inFlight = [];
          let expectedRequests = 0;
          let sentRequests = 0;
          jest.spyOn(orderService, 'submit').mockImplementation(() => {
            sentRequests++;
            const request = new Subject();
            inFlight.push(request);
            return request;
          });

          steps.forEach((step) => {
            if (step === 'click') {
              if (inFlight.length === 0) {
                expectedRequests++;
              }
              orderService.submitOrder(controller).subscribe({ error() {} });
            } else if (inFlight.length > 0) {
              const request = inFlight.shift();
              if (step === 'succeed') {
                request.next({});
                request.complete();
              } else {
                request.error({ status: 500, data: 'error' });
              }
            }

            expect(inFlight.length).toBeLessThanOrEqual(1);
            expect(controller.submittingOrder).toBe(inFlight.length === 1);
          });

          expect(sentRequests).toEqual(expectedRequests);
        },
      ),
      runs,
    );
  });

  it('clears the stored card security code and fee choice once a charge succeeds', () => {
    fc.assert(
      fc.property(
        fc.stringMatching(/^[0-9]{3,4}$/),
        fc.boolean(),
        (cvv, coverFees) => {
          orderService.storeCardSecurityCode(cvv, '/paymentmethods/card');
          orderService.storeCoverFeeDecision(coverFees);
          jest.spyOn(orderService, 'submit').mockReturnValue(Observable.of({}));

          orderService
            .submitOrder(checkoutController('creditCardPaymentDetails'))
            .subscribe();

          expect(orderService.retrieveCardSecurityCode()).toBeFalsy();
          expect(orderService.retrieveCoverFeeDecision()).toBeFalsy();
        },
      ),
      runs,
    );
  });
});
