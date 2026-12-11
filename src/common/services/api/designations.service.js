import angular from 'angular';
import map from 'lodash/map';
import toFinite from 'lodash/toFinite';
import startsWith from 'lodash/startsWith';
import { Observable } from 'rxjs/Observable';
import 'rxjs/add/observable/from';
import 'rxjs/add/observable/of';
import 'rxjs/add/operator/map';
import 'rxjs/add/operator/mergeMap';
import 'rxjs/add/operator/catch';
import moment from 'moment';

import { ministryName } from 'common/constants/ministries';
import cortexApiService from '../cortexApi.service';
import hateoasHelperService from '../hateoasHelper.service';

const serviceName = 'designationsService';

// CloudSearch returns nothing past its 10,000th result
const SEARCH_RESULT_LIMIT = 10000;
// One Load more batch (Joanna's Dec 10 design, EP-2295)
const DEFAULT_BATCH_SIZE = 48;

// Every field of the Card in docs/search-redesign/contracts.md section 2, empty.
// Both Card builders start from it, so a new field is never missing from one.
const EMPTY_CARD = Object.freeze({
  key: null,
  facet: null,
  name: null,
  designationNumber: null,
  campaignPage: null,
  replacementDesignationNumber: null,
  path: null,
  type: null,
  orgId: null,
  ministry: null,
  startDate: null,
  startMonth: null,
  hasCoverPhoto: null,
  summary: null,
  photo: null,
});

// has_cover_photo is 1 or 0, or '1' or '0' when the gateway passes the
// CloudSearch field through as a string. Missing means not re-indexed yet.
function coverPhotoFlag(value) {
  if (value === 1 || value === '1') return true;
  if (value === 0 || value === '0') return false;
  return null;
}

// Builds the Card in docs/search-redesign/contracts.md section 2 from a
// /search or /search/random hit
function toCard(hit) {
  const designationNumber = hit.designation_number || null;
  const code = hit.id ? hit.id.split('/').pop().replace('.html', '') : '';
  const campaignPage = code && code !== hit.designation_number ? code : null;
  return {
    ...EMPTY_CARD,
    key: campaignPage
      ? `${designationNumber}|${campaignPage}`
      : designationNumber,
    facet: hit.facet || null,
    name: hit.title || hit.description || null,
    designationNumber,
    campaignPage,
    replacementDesignationNumber: hit.replacement_designation || null,
    path: hit.path || null,
    type: hit.designation_type || null,
    orgId: hit.organization_id ? hit.organization_id : 'cru',
    ministry: ministryName(hit.organization_id),
    // startDate and startMonth parse start_date the same way, so they always
    // agree. Both read it as UTC: the gateway sends midnight Eastern as
    // '2026-08-01T04:00:00Z', which local parsing turns into July 31 for
    // anyone west of Eastern.
    startDate:
      hit.facet === 'featured' && hit.start_date
        ? moment.utc(hit.start_date).format('YYYY-MM-DD')
        : null,
    startMonth: hit.start_date
      ? moment.utc(hit.start_date).format('YYYY-MM-01')
      : null,
    hasCoverPhoto: coverPhotoFlag(hit.has_cover_photo),
  };
}

// Copies summary and photo from the page's ministries list onto the ministry
// hits, matched by designation number. Other hits are left as they are.
function addMinistryDetails(results, ministries) {
  return {
    ...results,
    hits: results.hits.map((card) => {
      const item =
        card.facet === 'ministry' && card.designationNumber
          ? ministries.find(
              (ministry) =>
                ministry.designationNumber === card.designationNumber,
            )
          : undefined;
      return item
        ? { ...card, summary: item.summary, photo: item.photo }
        : card;
    }),
  };
}

class DesignationsService {
  /* @ngInject */
  constructor(
    $http,
    $location,
    $log,
    envService,
    cortexApiService,
    hateoasHelperService,
  ) {
    this.$http = $http;
    this.$location = $location;
    this.$log = $log;
    this.envService = envService;
    this.cortexApiService = cortexApiService;
    this.hateoasHelperService = hateoasHelperService;
  }

  productSearch(params = {}) {
    // Copy, so the caller's params (pagePath included) stay as they were for the next batch
    const { pagePath, ...query } = params;
    if (query.type !== 'people') {
      delete query.first_name;
      delete query.last_name;
    }
    const start = toFinite(query.start);
    const askedSize =
      query.size === undefined ? DEFAULT_BATCH_SIZE : toFinite(query.size);
    // Never ask past the last result CloudSearch will return
    const size = Math.max(0, Math.min(askedSize, SEARCH_RESULT_LIMIT - start));

    return Observable.from(
      this.$http({
        method: 'get',
        url: this.envService.read('apiUrl') + '/search',
        params: { ...query, start, size },
        cache: true,
      }),
    )
      .map((response) => {
        const data = response.data || {};
        const hits = Array.isArray(data.hits) ? data.hits.map(toCard) : [];
        const found = data.found ?? hits.length;
        const end = start + size;
        return {
          hits,
          found,
          start,
          next: end < Math.min(found, SEARCH_RESULT_LIMIT) ? end : null,
        };
      })
      .mergeMap((results) => {
        if (
          !pagePath ||
          !results.hits.some((card) => card.facet === 'ministry')
        ) {
          return Observable.of(results);
        }
        return this.ministriesList(pagePath)
          .map((ministries) => addMinistryDetails(results, ministries))
          .catch((error) => {
            // The hits still show, just without summary and photo
            this.$log.warn(
              'Error loading ministries list for search results',
              error,
            );
            return Observable.of(results);
          });
      });
  }

  randomMissionaries({ seed, after, size = DEFAULT_BATCH_SIZE } = {}) {
    return Observable.from(
      this.$http({
        method: 'get',
        url: this.envService.read('apiUrl') + '/search/random',
        // $http leaves out seed and after while they are undefined. No cache:
        // the same seed and after must reach the server every time.
        params: { seed, after, size },
      }),
    ).map((response) => {
      const data = response.data;
      if (!data || typeof data !== 'object' || !Array.isArray(data.hits)) {
        throw new Error('Random missionaries response contains no hits');
      }
      return {
        hits: data.hits.map(toCard),
        found: data.found ?? data.hits.length,
        seed: data.seed,
        next: data.next,
      };
    });
  }

  productLookup(query, selectQuery) {
    const zoomObj = {
      code: 'code',
      offer: 'offer:code',
      definition: 'definition',
      choices:
        'definition:options:element:selector:choice[],definition:options:element:selector:choice:description,definition:options:element:selector:choice:selectaction',
      chosen:
        'definition:options:element:selector:chosen,definition:options:element:selector:chosen:description',
    };

    const httpRequest = selectQuery
      ? this.cortexApiService.post({
          path: query,
          data: {},
          followLocation: true,
          zoom: zoomObj,
        })
      : this.cortexApiService.post({
          path: ['items', this.cortexApiService.scope, 'lookups/form'],
          followLocation: true,
          data: {
            code: query,
          },
          zoom: zoomObj,
        });

    return httpRequest.map((data) => {
      if (!data.code)
        throw new Error('Product lookup response contains no code data');
      if (!data.offer)
        throw new Error('Product lookup response contains no offer data');
      if (!data.definition)
        throw new Error('Product lookup response contains no definition data');
      if (!data.choices)
        throw new Error('Product lookup response contains no choices data');
      if (!data.chosen)
        throw new Error('Product lookup response contains no chosen data');
      const choices = map(data.choices.concat(data.chosen), (choice) => {
        return {
          name: choice.description.name,
          display: choice.description['display-name'],
          selectAction:
            (choice.selectaction && choice.selectaction.self.uri) ||
            '' /* eslint-disable-line no-mixed-operators */,
        };
      });

      let designationType;
      let orgId;
      angular.forEach(data.definition.details, (v, k) => {
        if (v.name === 'designation_type') {
          designationType = v['display-value'];
        }
        if (v.name === 'org_id') {
          orgId = v['display-value'];
        }
      });

      return {
        uri: this.hateoasHelperService.getLink(data.rawData, 'addtocartform'),
        frequencies: choices,
        frequency: data.chosen.description.name,
        displayName: data.definition['display-name'],
        designationType: designationType,
        code: data.code.code,
        designationNumber: data.offer.code,
        orgId: orgId,
      };
    });
  }

  bulkLookup(designationNumbers) {
    return this.cortexApiService.post({
      path: [
        'items',
        this.cortexApiService.scope,
        'lookups',
        'batches',
        'form',
      ],
      data: {
        codes: designationNumbers,
      },
      followLocation: true,
    });
  }

  generatePath(code, campaignPage) {
    const c = code.split('').slice(0, 5).join('/');

    const [designationNumber] = code.split('_');

    return campaignPage
      ? `/content/give/us/en/campaigns/${c}/${designationNumber}/${campaignPage}.infinity.json`
      : `/content/give/us/en/designations/${c}/${designationNumber}.infinity.json`;
  }

  suggestedAmounts(code, itemConfig) {
    const path = this.generatePath(code, itemConfig['campaign-page']);
    return Observable.from(
      this.$http.get(this.envService.read('publicGive') + path),
    )
      .map((data) => {
        const suggestedAmounts = [];
        if (data.data['jcr:content']) {
          // Map suggested amounts
          if (data.data['jcr:content'].suggestedAmounts) {
            angular.forEach(
              data.data['jcr:content'].suggestedAmounts,
              (v, k) => {
                if (toFinite(k) > 0 || k.includes('item')) {
                  suggestedAmounts.push({
                    amount: toFinite(v.amount),
                    label: v.description,
                    order:
                      toFinite(k) > 0 ? toFinite(k) : Number(k.substring(4)),
                  });
                }
              },
            );
          }

          // Copy default-campaign-code to config
          if (
            data.data['jcr:content'].defaultCampaign &&
            !itemConfig.CAMPAIGN_CODE
          ) {
            itemConfig['default-campaign-code'] =
              data.data['jcr:content'].defaultCampaign;
          }
          // Copy jcr:title
          if (data.data['jcr:content']['jcr:title']) {
            itemConfig['jcr-title'] = data.data['jcr:content']['jcr:title'];
          }
        }
        return suggestedAmounts;
      })
      .catch(() => Observable.of([])); // givingLinks() logs this same failure
  }

  facebookPixel(code) {
    const path = this.generatePath(code);
    return Observable.from(
      this.$http.get(this.envService.read('publicGive') + path),
    ).map((data) => {
      return data.data['jcr:content'].facebookPixelId;
    });
  }

  givingLinks(code, campaignPage) {
    const path = this.generatePath(code, campaignPage);
    return Observable.from(
      this.$http.get(this.envService.read('publicGive') + path),
    )
      .map((data) => {
        const givingLinks = [];
        if (data.data['jcr:content']) {
          // Map giving links
          if (data.data['jcr:content'].givingLinks) {
            angular.forEach(data.data['jcr:content'].givingLinks, (v, k) => {
              if (!v || !v.name || !v.url) {
                // Some accounts contain multiple, empty giving links. Until we figure how how they
                // are being created, we are ignoring them on the frontend.
                // https://jira.cru.org/browse/EP-2554
                return;
              }

              if (toFinite(k) > 0 || startsWith(k, 'item')) {
                givingLinks.push({
                  name: v.name,
                  url: v.url,
                  order: toFinite(k) > 0 ? toFinite(k) : Number(k.substring(4)),
                });
              }
            });
          }
        }
        return givingLinks;
      })
      .catch((error) => {
        // Code stays out of the message: Rollbar titles stack-grouped items by the first one
        if (error.status === 404) {
          // Usually an inactive designation or stale search result
          this.$log.info('No AEM page for designation', code);
        } else {
          this.$log.error(
            'Error loading giving links for designation',
            error,
            code,
          );
        }
        return Observable.of([]);
      });
  }

  ministriesList(pagePath) {
    const path =
      pagePath + '/jcr:content/content-parsys/designation_search_r.json';
    const url = `${this.$location.protocol()}://${this.$location.host()}/${path}`;
    // Cached, so every search batch and the ministry join reuse one request per page view
    return Observable.from(this.$http.get(url, { cache: true })).map(
      (response) => {
        return map(response.data.ministries, (item) => {
          const ministry = JSON.parse(item);
          const designationNumber = ministry.designationNumber || null;
          return {
            ...EMPTY_CARD,
            key: designationNumber,
            facet: 'ministry',
            name: ministry.name || null,
            designationNumber,
            path: ministry.path || null,
            orgId: 'cru',
            summary: ministry.summary || null,
            photo: ministry.photo || null,
          };
        });
      },
    );
  }
}

export default angular
  .module(serviceName, [cortexApiService.name, hateoasHelperService.name])
  .service(serviceName, DesignationsService);
