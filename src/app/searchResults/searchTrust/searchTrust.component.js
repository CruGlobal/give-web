import angular from 'angular';

import commonModule from 'common/common.module';

import template from './searchTrust.tpl.html';

const componentName = 'searchTrust';

// Stand-ins taken from giveaem's homepage template, since give.cru.org blocks
// automated reads. EP-2305: confirm both against the live homepage's trust
// links before release.
const POLICIES_URL =
  'https://www.cru.org/us/en/about/donor-relations/stewardship-guidelines.html';
const ANNUAL_REPORT_URL =
  'https://www.cru.org/us/en/about/donor-relations/annual-report.html';

class SearchTrustController {
  /* @ngInject */
  constructor(envService) {
    this.logoUrl = `${envService.read('imgDomain') || ''}/assets/img/cru-logo.png`;
    this.policiesUrl = POLICIES_URL;
    this.annualReportUrl = ANNUAL_REPORT_URL;
  }
}

// Give with confidence and Need Help, at the bottom of the search page
// (EP-2322). It shows on every tab and in every state.
export default angular
  .module(componentName, [commonModule.name, 'environment'])
  .component(componentName, {
    controller: SearchTrustController,
    templateUrl: template,
  });
