import angular from 'angular';
import 'angular-mocks';
import vm from 'vm';
import module from './designations.service';

import searchResponse from 'common/services/api/fixtures/product-search.fixture';
import lookupResponse from 'common/services/api/fixtures/product-lookup.fixture';
import bulkLookupResponse from 'common/services/api/fixtures/product-lookup-bulk.fixture';
import campaignResponse from '../fixtures/campaign.infinity.fixture';
import designationResponse from '../fixtures/designation.infinity.fixture';

describe('designation service', () => {
  beforeEach(angular.mock.module(module.name));
  const self = {};

  beforeEach(inject((designationsService, $httpBackend, $location, $log) => {
    self.designationsService = designationsService;
    self.$httpBackend = $httpBackend;
    self.$location = $location;
    self.$log = $log;
  }));

  afterEach(() => {
    self.$httpBackend.verifyNoOutstandingExpectation();
    self.$httpBackend.verifyNoOutstandingRequest();
  });

  describe('productSearch', () => {
    it('should send a request to API and get results', (done) => {
      self.$httpBackend
        .expectGET(
          'https://give-stage2.cru.org/search?keyword=steve&size=24&start=0',
        )
        .respond(200, searchResponse);
      self.designationsService
        .productSearch({
          keyword: 'steve',
        })
        .subscribe((data) => {
          expect(data).toEqual({
            hits: [
              expect.objectContaining({
                designationNumber: '0559826',
                replacementDesignationNumber: '0559827',
                name: 'John and Jane Doe',
                type: 'Staff',
              }),
            ],
            found: 1,
            start: 0,
            next: null,
          });
          done();
        }, done);
      self.$httpBackend.flush();
    });

    it('should handle undefined fields', (done) => {
      self.$httpBackend
        .expectGET(
          'https://give-stage2.cru.org/search?keyword=steve&size=24&start=0',
        )
        .respond(200, { hits: [{}] });
      self.designationsService
        .productSearch({
          keyword: 'steve',
        })
        .subscribe((data) => {
          expect(data).toEqual({
            hits: [
              expect.objectContaining({
                designationNumber: null,
                replacementDesignationNumber: null,
                name: null,
                type: null,
              }),
            ],
            found: 1,
            start: 0,
            next: null,
          });
          done();
        }, done);
      self.$httpBackend.flush();
    });
  });

  describe('productLookup', () => {
    const expectedResponse = {
      uri: 'carts/items/crugive/a5t4fmspmfpwpqvqli7teksyhu=/form',
      frequencies: [
        {
          name: 'QUARTERLY',
          display: 'Quarterly',
          selectAction:
            '/itemselections/crugive/a5t4fmspmfpwpqvqli7teksyhu=/options/izzgk4lvmvxgg6i=/values/kfkucusuivjeywi=/selector',
        },
        {
          name: 'SEMIANNUAL',
          display: 'Semi-Annually',
          selectAction:
            '/itemselections/crugive/a5t4fmspmfpwpqvqli7teksyhu=/options/izzgk4lvmvxgg6i=/values/kncu2skbjzhfkqkm=/selector',
        },
        {
          name: 'MON',
          display: 'Monthly',
          selectAction:
            '/itemselections/crugive/a5t4fmspmfpwpqvqli7teksyhu=/options/izzgk4lvmvxgg6i=/values/jvhu4=/selector',
        },
        {
          name: 'ANNUAL',
          display: 'Annually',
          selectAction:
            '/itemselections/crugive/a5t4fmspmfpwpqvqli7teksyhu=/options/izzgk4lvmvxgg6i=/values/ifhe4vkbjq=/selector',
        },
        { name: 'NA', display: 'Single', selectAction: '' },
      ],
      frequency: 'NA',
      displayName: 'Steve Peck',
      designationType: 'Staff',
      orgId: 'STAFF',
      code: '0354433',
      designationNumber: '0354433',
    };
    it('should get product details for a designation number', (done) => {
      self.$httpBackend
        .expectPOST(
          'https://give-stage2.cru.org/cortex/items/crugive/lookups/form?FollowLocation=true&zoom=code,offer:code,definition,definition:options:element:selector:choice,definition:options:element:selector:choice:description,definition:options:element:selector:choice:selectaction,definition:options:element:selector:chosen,definition:options:element:selector:chosen:description',
          { code: '0354433' },
        )
        .respond(200, lookupResponse);
      self.designationsService.productLookup('0354433').subscribe((data) => {
        expect(data).toEqual(expectedResponse);
        done();
      }, done);
      self.$httpBackend.flush();
    });

    it('should get product details for a uri', (done) => {
      self.$httpBackend
        .expectPOST(
          'https://give-stage2.cru.org/cortex/itemselections/crugive/a5t4fmspmhbkez6cwbnd6mrkla74hdgcupbl4xjb=/options/izzgk4lvmvxgg6i=/values/jzaq=/selector?FollowLocation=true&zoom=code,offer:code,definition,definition:options:element:selector:choice,definition:options:element:selector:choice:description,definition:options:element:selector:choice:selectaction,definition:options:element:selector:chosen,definition:options:element:selector:chosen:description',
        )
        .respond(200, lookupResponse);
      self.designationsService
        .productLookup(
          '/itemselections/crugive/a5t4fmspmhbkez6cwbnd6mrkla74hdgcupbl4xjb=/options/izzgk4lvmvxgg6i=/values/jzaq=/selector',
          true,
        )
        .subscribe((data) => {
          expect(data).toEqual(expectedResponse);
          done();
        }, done);
      self.$httpBackend.flush();
    });

    it('should handle an empty response', (done) => {
      self.$httpBackend
        .expectPOST(
          'https://give-stage2.cru.org/cortex/itemselections/crugive/a5t4fmspmhbkez6cwbnd6mrkla74hdgcupbl4xjb=/options/izzgk4lvmvxgg6i=/values/jzaq=/selector?FollowLocation=true&zoom=code,offer:code,definition,definition:options:element:selector:choice,definition:options:element:selector:choice:description,definition:options:element:selector:choice:selectaction,definition:options:element:selector:chosen,definition:options:element:selector:chosen:description',
        )
        .respond(200, '');
      self.designationsService
        .productLookup(
          '/itemselections/crugive/a5t4fmspmhbkez6cwbnd6mrkla74hdgcupbl4xjb=/options/izzgk4lvmvxgg6i=/values/jzaq=/selector',
          true,
        )
        .subscribe(
          () => {
            done('success should not have been called');
          },
          (error) => {
            expect(error.message).toEqual(
              'Product lookup response contains no code data',
            );
            done();
          },
        );
      self.$httpBackend.flush();
    });
  });

  describe('bulkLookup', () => {
    it('should take an array of designation numbers and return corresponding links for items', (done) => {
      self.$httpBackend
        .expectPOST(
          'https://give-stage2.cru.org/cortex/items/crugive/lookups/batches/form?FollowLocation=true',
          { codes: ['0123456', '1234567'] },
        )
        .respond(200, bulkLookupResponse);
      self.designationsService
        .bulkLookup(['0123456', '1234567'])
        .subscribe((data) => {
          expect(data).toEqual(bulkLookupResponse);
          done();
        }, done);
      self.$httpBackend.flush();
    });
  });

  describe('suggestedAmounts', () => {
    it('should load suggested amounts', (done) => {
      const itemConfig = { amount: 50, 'campaign-page': 9876 };
      self.$httpBackend
        .expectGET(
          'https://give-stage2.cru.org/content/give/us/en/campaigns/0/1/2/3/4/0123456/9876.infinity.json',
        )
        .respond(200, campaignResponse);
      self.designationsService
        .suggestedAmounts('0123456', itemConfig)
        .subscribe((suggestedAmounts) => {
          expect(suggestedAmounts).toEqual([
            { amount: 25, label: 'for 10 Bibles', order: 1 },
            { amount: 100, label: 'for 40 Bibles', order: 2 },
          ]);

          expect(itemConfig['default-campaign-code']).toEqual('867EM1');
          expect(itemConfig['jcr-title']).toEqual(
            'PowerPacksTM for Inner City Children',
          );
          done();
        }, done);
      self.$httpBackend.flush();
    });

    it('should handle an invalid campaign page', (done) => {
      const itemConfig = { amount: 50, 'campaign-page': 9876 };
      self.$httpBackend
        .expectGET(
          'https://give-stage2.cru.org/content/give/us/en/campaigns/0/1/2/3/4/0123456/9876.infinity.json',
        )
        .respond(400, {});
      self.designationsService
        .suggestedAmounts('0123456', itemConfig)
        .subscribe((suggestedAmounts) => {
          expect(suggestedAmounts).toEqual([]);
          expect(itemConfig['default-campaign-code']).toBeUndefined();
          expect(itemConfig['jcr-title']).toBeUndefined();
          expect(self.$log.error.logs).toEqual([]);
          expect(self.$log.info.logs).toEqual([]);
          done();
        }, done);
      self.$httpBackend.flush();
    });

    it('should handle no campaign page', (done) => {
      const itemConfig = { amount: 50 };
      self.$httpBackend
        .expectGET(
          'https://give-stage2.cru.org/content/give/us/en/designations/0/1/2/3/4/0123456.infinity.json',
        )
        .respond(200, designationResponse);
      self.designationsService
        .suggestedAmounts('0123456', itemConfig)
        .subscribe((suggestedAmounts) => {
          expect(suggestedAmounts).toEqual([]);
          expect(itemConfig['default-campaign-code']).toEqual('867EM1');
          expect(itemConfig['jcr-title']).toEqual(
            'PowerPacksTM for Inner City Children',
          );
          done();
        }, done);
      self.$httpBackend.flush();
    });
  });

  describe('facebookPixel', () => {
    it('should load facebook pixel id from JCR', (done) => {
      self.$httpBackend
        .expectGET(
          'https://give-stage2.cru.org/content/give/us/en/designations/0/1/2/3/4/0123456.infinity.json',
        )
        .respond(200, designationResponse);
      self.designationsService.facebookPixel('0123456').subscribe((pixelId) => {
        expect(pixelId).toEqual('123456');
        done();
      }, done);
      self.$httpBackend.flush();
    });
  });

  describe('givingLinks', () => {
    it('should load givingLinks from JCR', (done) => {
      self.$httpBackend
        .expectGET(
          'https://give-stage2.cru.org/content/give/us/en/designations/0/1/2/3/4/0123456.infinity.json',
        )
        .respond(200, designationResponse);
      self.designationsService
        .givingLinks('0123456')
        .subscribe((givingLinks) => {
          expect(givingLinks).toEqual([
            { name: 'Name', url: 'https://example.com', order: 0 },
          ]);
          done();
        }, done);
      self.$httpBackend.flush();
    });

    it('should ignore givingLinks without names or urls', (done) => {
      const response = angular.copy(designationResponse);
      response['jcr:content'].givingLinks.item1 = {
        'jcr:primaryType': 'nt:unstructured',
      };
      response['jcr:content'].givingLinks.item2 = {
        'jcr:primaryType': 'nt:unstructured',
        url: 'https://example2.com',
        name: 'Name 2',
      };
      self.$httpBackend
        .expectGET(
          'https://give-stage2.cru.org/content/give/us/en/designations/0/1/2/3/4/0123456.infinity.json',
        )
        .respond(200, response);
      self.designationsService
        .givingLinks('0123456')
        .subscribe((givingLinks) => {
          expect(givingLinks).toEqual([
            { name: 'Name', url: 'https://example.com', order: 0 },
            { name: 'Name 2', url: 'https://example2.com', order: 2 },
          ]);
          done();
        }, done);
      self.$httpBackend.flush();
    });

    it('should handle a missing designation page, logging as info', (done) => {
      self.$httpBackend
        .expectGET(
          'https://give-stage2.cru.org/content/give/us/en/designations/0/1/2/3/4/0123456.infinity.json',
        )
        .respond(404, {});
      self.designationsService
        .givingLinks('0123456')
        .subscribe((givingLinks) => {
          expect(givingLinks).toEqual([]);
          expect(self.$log.error.logs).toEqual([]);
          expect(self.$log.info.logs[0]).toEqual([
            'No AEM page for designation',
            '0123456',
          ]);
          done();
        }, done);
      self.$httpBackend.flush();
    });

    it('should handle an AEM error, logging as error', (done) => {
      self.$httpBackend
        .expectGET(
          'https://give-stage2.cru.org/content/give/us/en/designations/0/1/2/3/4/0123456.infinity.json',
        )
        .respond(500, {});
      self.designationsService
        .givingLinks('0123456')
        .subscribe((givingLinks) => {
          expect(givingLinks).toEqual([]);
          expect(self.$log.error.logs[0]).toEqual([
            'Error loading giving links for designation',
            expect.objectContaining({ status: 500 }),
            '0123456',
          ]);
          done();
        }, done);
      self.$httpBackend.flush();
    });
  });

  describe('generatePath', () => {
    it('should return the proper path for one time gift to non-campaign', () => {
      const productCode = '0123456';

      const path = self.designationsService.generatePath(productCode);
      expect(path).toEqual(
        '/content/give/us/en/designations/0/1/2/3/4/0123456.infinity.json',
      );
    });

    it('should return the proper path for one time gift to campaign', () => {
      const productCode = '0123456';
      const campaignPage = 'some-campaign';

      const path = self.designationsService.generatePath(
        productCode,
        campaignPage,
      );
      expect(path).toEqual(
        '/content/give/us/en/campaigns/0/1/2/3/4/0123456/some-campaign.infinity.json',
      );
    });

    it('should return the proper path for recurring gift to non-campaign', () => {
      const productCode = '0123456_mon';

      const path = self.designationsService.generatePath(productCode);
      expect(path).toEqual(
        '/content/give/us/en/designations/0/1/2/3/4/0123456.infinity.json',
      );
    });

    it('should return the proper path for recurring gift to campaign', () => {
      const productCode = '0123456_mon';
      const campaignPage = 'some-campaign';

      const path = self.designationsService.generatePath(
        productCode,
        campaignPage,
      );
      expect(path).toEqual(
        '/content/give/us/en/campaigns/0/1/2/3/4/0123456/some-campaign.infinity.json',
      );
    });
  });

  describe('ministriesList', () => {
    it('should return a list of ministries', (done) => {
      jest
        .spyOn(self.$location, 'protocol')
        .mockImplementationOnce(() => 'https');
      jest
        .spyOn(self.$location, 'host')
        .mockImplementationOnce(() => 'give-stage-cloud.cru.org');
      const pagePath = 'page.html';
      const ministriesResponse = {
        ministries: [
          JSON.stringify({
            name: 'Some Ministry',
            designationNumber: '0123456',
            path: '/some-vanity',
            extra: 'something-else',
          }),
        ],
      };
      self.$httpBackend
        .expectGET(
          `https://give-stage-cloud.cru.org/${pagePath}/jcr:content/content-parsys/designation_search_r.json`,
        )
        .respond(200, ministriesResponse);

      const expectedResult = [
        {
          key: '0123456',
          facet: 'ministry',
          name: 'Some Ministry',
          designationNumber: '0123456',
          campaignPage: null,
          replacementDesignationNumber: null,
          path: '/some-vanity',
          type: null,
          orgId: 'cru',
          ministry: null,
          startDate: null,
          startMonth: null,
          hasCoverPhoto: null,
          summary: null,
          photo: null,
        },
      ];
      self.designationsService
        .ministriesList(pagePath)
        .subscribe((actualResult) => {
          expect(actualResult).toEqual(expectedResult);
          done();
        }, done);
      self.$httpBackend.flush();
    });
  });

  // Paging, the shared Card (docs/search-redesign/contracts.md section 2), the
  // ministry summary and photo join, and the random set.
  describe('search for the redesigned page', () => {
    const SEARCH = 'https://give-stage2.cru.org/search';
    const RANDOM = 'https://give-stage2.cru.org/search/random';
    const LIST_HOST = 'give-stage-cloud.cru.org';
    const PAGE = 'search-results';
    const LIST = `https://${LIST_HOST}/${PAGE}/jcr:content/content-parsys/designation_search_r.json`;

    beforeEach(() => {
      jest.spyOn(self.$location, 'protocol').mockReturnValue('https');
      jest.spyOn(self.$location, 'host').mockReturnValue(LIST_HOST);
    });

    const watch = (observable) => {
      const seen = { values: [], error: undefined };
      observable.subscribe(
        (value) => seen.values.push(value),
        (error) => {
          seen.error = error || new Error('errored with no value');
        },
      );
      return seen;
    };

    // Answers every waiting request, including the ministries list, which is
    // asked for only after the search answers. A cached answer needs no
    // request, so "nothing to flush" ends the loop; the digest that flush runs
    // first still delivers it.
    const flushAll = () => {
      for (let round = 0; round < 5; round += 1) {
        try {
          self.$httpBackend.flush();
        } catch (error) {
          if (/No pending request to flush/.test(error.message)) return;
          throw error;
        }
      }
    };

    // The one value the Observable sent, with no error
    const answerOf = (observable) => {
      const seen = watch(observable);
      flushAll();
      expect(seen.error).toBeUndefined();
      expect(seen.values).toHaveLength(1);
      return seen.values[0];
    };

    const search = (params) =>
      answerOf(self.designationsService.productSearch(params));
    const expectSearch = (query, answer) =>
      self.$httpBackend.expectGET(`${SEARCH}?${query}`).respond(200, answer);
    const ministryHit = (number, title) => ({
      facet: 'ministry',
      designation_type: 'Ministry',
      designation_number: number,
      organization_id: '1-TF-1',
      title,
    });
    const listAnswer = (items) => ({
      ministries: items.map((item) => JSON.stringify(item)),
    });

    describe('productSearch paging', () => {
      it('asks for 24 from the start when given no params', () => {
        expectSearch('size=24&start=0', { found: 0, hits: [] });

        expect(search()).toEqual({ hits: [], found: 0, start: 0, next: null });
      });

      it.each([
        // found, start, size, next
        [1032, 0, 24, 24],
        [1032, 48, 12, 60],
        [49, 24, 24, 48],
        [40, 24, 24, null],
        [48, 24, 24, null],
        [20000, 9952, 24, 9976],
        [20000, 9976, 24, null],
      ])(
        'found %p, start %p, size %p gives next %p',
        (found, start, size, next) => {
          expectSearch(`keyword=smith&size=${size}&start=${start}`, {
            found,
            hits: [],
          });

          expect(search({ keyword: 'smith', start, size })).toEqual({
            hits: [],
            found,
            start,
            next,
          });
        },
      );

      it.each([
        // start, size asked, size sent
        [9990, 24, 10],
        [9995, undefined, 5],
        [10000, 24, 0],
        [10050, 24, 0],
      ])(
        'start %p with size %p asks for size %p, never past 10,000 and never below 0',
        (start, size, sent) => {
          expectSearch(`keyword=smith&size=${sent}&start=${start}`, {
            found: 20000,
            hits: [],
          });

          expect(search({ keyword: 'smith', start, size })).toEqual({
            hits: [],
            found: 20000,
            start,
            next: null,
          });
        },
      );

      it('reads a string start and size as numbers', () => {
        expectSearch('keyword=smith&size=24&start=24', {
          found: 100,
          hits: [],
        });

        expect(search({ keyword: 'smith', start: '24', size: '24' })).toEqual({
          hits: [],
          found: 100,
          start: 24,
          next: 48,
        });
      });

      it('counts the hits when the answer has no found', () => {
        expectSearch('keyword=smith&size=24&start=0', {
          hits: [{ designation_number: '0559826' }],
        });

        const answer = search({ keyword: 'smith' });

        expect(answer.found).toEqual(1);
        expect(answer.next).toBeNull();
      });

      it('reads an answer that is not JSON as no hits, as before', () => {
        expectSearch(
          'keyword=smith&size=24&start=0',
          '<!DOCTYPE html><html />',
        );

        expect(search({ keyword: 'smith' })).toEqual({
          hits: [],
          found: 0,
          start: 0,
          next: null,
        });
      });

      it("drops first_name and last_name unless type is 'people', and never sends pagePath", () => {
        const names = { first_name: 'John', last_name: 'Doe', pagePath: PAGE };

        expectSearch('keyword=smith&size=24&start=0&type=ministries', {
          found: 0,
          hits: [],
        });
        search({ keyword: 'smith', type: 'ministries', ...names });

        expectSearch(
          'first_name=John&last_name=Doe&size=24&start=0&type=people',
          {
            found: 0,
            hits: [],
          },
        );
        search({ type: 'people', ...names });
      });

      it("leaves the caller's params as they were, so the next batch can reuse them", () => {
        const params = {
          keyword: 'smith',
          type: 'ministries',
          first_name: 'John',
          start: '24',
          pagePath: PAGE,
        };
        const before = { ...params };
        expectSearch('keyword=smith&size=24&start=24&type=ministries', {
          found: 0,
          hits: [],
        });

        search(params);

        expect(params).toEqual(before);
      });

      it('answers a repeated search from the $http cache', () => {
        expectSearch('keyword=smith&size=24&start=0', {
          found: 1,
          hits: [{ designation_number: '0559826' }],
        });
        const first = search({ keyword: 'smith' });

        // No expectGET: a second request would fail as unexpected
        expect(search({ keyword: 'smith' })).toEqual(first);
      });
    });

    describe('Cards from search hits', () => {
      const cardsFor = (hits) => {
        expectSearch('keyword=x&size=24&start=0', { found: hits.length, hits });
        return search({ keyword: 'x' }).hits;
      };

      it('builds every Card field for a featured campaign hit', () => {
        const url =
          'https://give.cru.org/content/give/us/en/campaigns/2/8/4/3/4/2843442/xmas2026.html';

        expect(
          cardsFor([
            {
              id: url,
              facet: 'featured',
              designation_type: 'Campaign',
              designation_number: '2843442',
              replacement_designation: '2843443',
              path: url,
              organization_id: '1-TG-6',
              default_campaign: '867EM1',
              start_date: '2026-11-03',
              title: 'Christmas Offering',
              has_cover_photo: '0',
            },
          ]),
        ).toEqual([
          {
            key: '2843442|xmas2026',
            facet: 'featured',
            name: 'Christmas Offering',
            designationNumber: '2843442',
            campaignPage: 'xmas2026',
            replacementDesignationNumber: '2843443',
            path: url,
            type: 'Campaign',
            orgId: '1-TG-6',
            ministry: 'JESUS Film Project',
            startDate: '2026-11-03',
            startMonth: '2026-11-01',
            hasCoverPhoto: false,
            summary: null,
            photo: null,
          },
        ]);
      });

      it('keys a hit by its number alone when it is on its own page', () => {
        const url =
          'https://give.cru.org/content/give/us/en/designations/0/5/5/9/8/0559826.html';

        const [card] = cardsFor([
          { id: url, designation_number: '0559826', path: url },
        ]);

        expect(card.key).toEqual('0559826');
        expect(card.campaignPage).toBeNull();
      });

      it('names a hit by its title, then its description', () => {
        expect(
          cardsFor([
            { title: 'The title', description: 'The description' },
            { description: 'Only a description' },
          ]).map((card) => card.name),
        ).toEqual(['The title', 'Only a description']);
      });

      it('gives ministry null, never undefined, for an unknown or missing organization_id', () => {
        const cards = cardsFor([
          { organization_id: '1-XX-99' },
          {},
          { organization_id: 'constructor' },
        ]);

        expect(cards.map((card) => card.ministry)).toEqual([null, null, null]);
        expect(cards.map((card) => card.orgId)).toEqual([
          '1-XX-99',
          'cru',
          'constructor',
        ]);
      });

      it('reads has_cover_photo as a number or a string, and anything else as null', () => {
        const values = [1, '1', 0, '0', undefined, null, '', true, 'yes', 2];

        expect(
          cardsFor(values.map((value) => ({ has_cover_photo: value }))).map(
            (card) => card.hasCoverPhoto,
          ),
        ).toEqual([
          true,
          true,
          false,
          false,
          null,
          null,
          null,
          null,
          null,
          null,
        ]);
      });

      it('gives startDate to featured hits only', () => {
        expect(
          cardsFor([
            { facet: 'featured', start_date: '2026-11-03' },
            { facet: 'person', start_date: '2026-11-03' },
            { facet: 'featured' },
          ]).map((card) => card.startDate),
        ).toEqual(['2026-11-03', null, null]);
      });

      describe('in a US time zone west of Eastern', () => {
        // Jest gives tests a copy of process.env, so setting TZ there does
        // nothing. Node's own process picks up a TZ change right away, and
        // this switches the zone for this test only, whatever TZ Jest runs in.
        const nodeProcess = vm.runInThisContext('process');
        let savedZone;

        beforeEach(() => {
          savedZone = nodeProcess.env.TZ;
          nodeProcess.env.TZ = 'America/Los_Angeles';
        });

        afterEach(() => {
          if (savedZone === undefined) {
            delete nodeProcess.env.TZ;
          } else {
            nodeProcess.env.TZ = savedZone;
          }
        });

        it('reads start_date as UTC, so midnight Eastern stays on its own day', () => {
          // Guards the test: local time here really is the day before
          expect(new Date('2026-08-01T04:00:00Z').getDate()).toEqual(31);

          const [card] = cardsFor([
            { facet: 'featured', start_date: '2026-08-01T04:00:00Z' },
          ]);

          expect(card.startDate).toEqual('2026-08-01');
          expect(card.startMonth).toEqual('2026-08-01');
        });
      });
    });

    describe('productSearch ministry join', () => {
      it('copies summary and photo onto ministry hits only, matched by number', () => {
        expectSearch('keyword=cru&size=24&start=0', {
          found: 3,
          hits: [
            {
              facet: 'person',
              designation_type: 'Staff',
              designation_number: '0763355',
              title: 'A person with the same number',
            },
            ministryHit('0123459', 'Athletes In Action'),
            ministryHit('0763355', 'Cru Greatest Needs'),
          ],
        });
        // In a different order from the hits, so position can't match them
        self.$httpBackend.expectGET(LIST).respond(
          200,
          listAnswer([
            {
              designationNumber: '0763355',
              name: 'Greatest Needs (list name)',
              summary: 'Where the need is greatest',
              photo: '/content/dam/give/greatest-needs.jpg',
            },
            {
              designationNumber: '0123459',
              name: 'AIA (list name)',
              summary: 'Sports ministry',
              photo: '/content/dam/give/aia.jpg',
            },
          ]),
        );

        const { hits } = search({ keyword: 'cru', pagePath: PAGE });

        expect(
          hits.map(({ name, summary, photo }) => ({ name, summary, photo })),
        ).toEqual([
          {
            name: 'A person with the same number',
            summary: null,
            photo: null,
          },
          {
            name: 'Athletes In Action',
            summary: 'Sports ministry',
            photo: '/content/dam/give/aia.jpg',
          },
          {
            name: 'Cru Greatest Needs',
            summary: 'Where the need is greatest',
            photo: '/content/dam/give/greatest-needs.jpg',
          },
        ]);
      });

      it('gives null, not undefined, when the matching list item has no summary or photo', () => {
        expectSearch('keyword=cru&size=24&start=0', {
          found: 1,
          hits: [ministryHit('0763355', 'Cru Greatest Needs')],
        });
        self.$httpBackend
          .expectGET(LIST)
          .respond(200, listAnswer([{ designationNumber: '0763355' }]));

        const [card] = search({ keyword: 'cru', pagePath: PAGE }).hits;

        expect(card.summary).toBeNull();
        expect(card.photo).toBeNull();
      });

      it('does not match a ministry hit with no number to a list item with no number', () => {
        expectSearch('keyword=cru&size=24&start=0', {
          found: 1,
          hits: [{ facet: 'ministry', title: 'No number' }],
        });
        self.$httpBackend
          .expectGET(LIST)
          .respond(
            200,
            listAnswer([
              { name: 'Also no number', summary: 'Not mine', photo: '/x.jpg' },
            ]),
          );

        const [card] = search({ keyword: 'cru', pagePath: PAGE }).hits;

        expect(card.summary).toBeNull();
        expect(card.photo).toBeNull();
      });

      it('asks for no list without pagePath, or with no ministry hit', () => {
        // No LIST expectGET: a list request would fail as unexpected
        expectSearch('keyword=cru&size=24&start=0', {
          found: 1,
          hits: [ministryHit('0763355', 'Cru Greatest Needs')],
        });
        expect(search({ keyword: 'cru' }).hits[0].summary).toBeNull();

        expectSearch('keyword=smith&size=24&start=0', {
          found: 1,
          hits: [{ facet: 'person', designation_number: '0559826' }],
        });
        expect(search({ keyword: 'smith', pagePath: PAGE }).hits).toHaveLength(
          1,
        );
      });

      it('reads the list once per page view, across batches and ministriesList', () => {
        self.$httpBackend.expectGET(LIST).respond(
          200,
          listAnswer([
            { designationNumber: '0763355', summary: 'Greatest needs' },
            { designationNumber: '0123459', summary: 'Sports ministry' },
          ]),
        );
        answerOf(self.designationsService.ministriesList(PAGE));

        // No more LIST expectGETs: a second list request would fail
        expectSearch('keyword=cru&size=24&start=0', {
          found: 30,
          hits: [ministryHit('0763355', 'Cru Greatest Needs')],
        });
        expect(
          search({ keyword: 'cru', pagePath: PAGE }).hits[0].summary,
        ).toEqual('Greatest needs');

        expectSearch('keyword=cru&size=24&start=24', {
          found: 30,
          hits: [ministryHit('0123459', 'Athletes In Action')],
        });
        expect(
          search({ keyword: 'cru', pagePath: PAGE, start: 24 }).hits[0].summary,
        ).toEqual('Sports ministry');
      });

      it.each([
        ['the list request fails', 500, { error: 'boom' }],
        ['a list item is not valid JSON', 200, { ministries: ['{not json'] }],
      ])(
        'still gives the hits, without summary and photo, and warns, when %s',
        (_, status, body) => {
          expectSearch('keyword=cru&size=24&start=0', {
            found: 1,
            hits: [ministryHit('0763355', 'Cru Greatest Needs')],
          });
          self.$httpBackend.expectGET(LIST).respond(status, body);

          const answer = search({ keyword: 'cru', pagePath: PAGE });

          expect(answer.hits).toEqual([
            expect.objectContaining({
              name: 'Cru Greatest Needs',
              summary: null,
              photo: null,
            }),
          ]);
          expect(answer.found).toEqual(1);
          expect(self.$log.warn.logs).toHaveLength(1);
        },
      );
    });

    describe('randomMissionaries', () => {
      const random = (args) =>
        watch(self.designationsService.randomMissionaries(args));

      it('asks for 24 with no seed or after, and sends every call to the server', () => {
        const answer = { seed: '83920174', found: 0, next: null, hits: [] };

        self.$httpBackend.expectGET(`${RANDOM}?size=24`).respond(200, answer);
        const first = random();
        flushAll();

        self.$httpBackend.expectGET(`${RANDOM}?size=24`).respond(200, answer);
        const second = random();
        flushAll();

        expect(first.values).toEqual([answer]);
        expect(second.values).toEqual([answer]);
      });

      it('sends seed, after and size, and gives back seed, next and found as the server sent them', () => {
        const url =
          'https://give.cru.org/content/give/us/en/designations/0/5/5/9/8/0559826.html';
        self.$httpBackend
          .expectGET(
            `${RANDOM}?after=9f2c41e07ab3d518:0123456&seed=00012345&size=12`,
          )
          .respond(200, {
            seed: '00012345',
            found: 4820,
            next: '0a1b2c3d4e5f6789:0559826',
            hits: [
              {
                id: url,
                facet: 'person',
                designation_type: 'Staff',
                designation_number: '0559826',
                path: url,
                organization_id: '1-TG-6',
                title: 'John and Jane Doe',
                has_cover_photo: '1',
              },
            ],
          });

        const seen = random({
          seed: '00012345',
          after: '9f2c41e07ab3d518:0123456',
          size: 12,
        });
        flushAll();

        expect(seen.error).toBeUndefined();
        expect(seen.values).toEqual([
          {
            hits: [
              expect.objectContaining({
                key: '0559826',
                name: 'John and Jane Doe',
                ministry: 'JESUS Film Project',
                hasCoverPhoto: true,
                summary: null,
                photo: null,
              }),
            ],
            found: 4820,
            seed: '00012345',
            next: '0a1b2c3d4e5f6789:0559826',
          },
        ]);
      });

      it('gives found as the number of hits when the answer has no found', () => {
        self.$httpBackend
          .expectGET(`${RANDOM}?size=24`)
          .respond(200, { seed: '1', next: null, hits: [] });

        const seen = random();
        flushAll();

        expect(seen.error).toBeUndefined();
        expect(seen.values).toEqual([
          { hits: [], found: 0, seed: '1', next: null },
        ]);
      });

      it.each([
        ['an HTML page', 200, '<!DOCTYPE html><html />'],
        ['an empty answer', 200, ''],
        ['JSON with no hits array', 200, { seed: '1', found: 0, next: null }],
        ['a failed request', 500, { error: { msg: 'boom', code: 500 } }],
      ])('errors on %s', (_, status, body) => {
        self.$httpBackend.expectGET(`${RANDOM}?size=24`).respond(status, body);

        const seen = random();
        flushAll();

        expect(seen.values).toEqual([]);
        expect(seen.error).toBeDefined();
      });
    });

    describe('ministriesList', () => {
      it('reads summary and photo as Cards, and asks the server once per page', () => {
        self.$httpBackend.expectGET(LIST).respond(
          200,
          listAnswer([
            {
              designationNumber: '0763355',
              name: 'Cru Greatest Needs',
              path: '/greatest-needs',
              summary: 'Where the need is greatest',
              photo: '/content/dam/give/greatest-needs.jpg',
            },
            { designationNumber: '0123459', name: 'Athletes In Action' },
          ]),
        );

        const first = answerOf(self.designationsService.ministriesList(PAGE));
        // No second expectGET: the answer comes from the $http cache
        const second = answerOf(self.designationsService.ministriesList(PAGE));

        expect(
          first.map(({ key, facet, summary, photo }) => ({
            key,
            facet,
            summary,
            photo,
          })),
        ).toEqual([
          {
            key: '0763355',
            facet: 'ministry',
            summary: 'Where the need is greatest',
            photo: '/content/dam/give/greatest-needs.jpg',
          },
          { key: '0123459', facet: 'ministry', summary: null, photo: null },
        ]);
        expect(second).toEqual(first);
      });
    });
  });
});
