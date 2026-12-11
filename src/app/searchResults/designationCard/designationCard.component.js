import angular from 'angular';

import commonModule from 'common/common.module';
import desigSrc from 'common/directives/desigSrc.directive';
import productConfigComponent from 'app/productConfig/productConfig.component';
import analyticsFactory from 'app/analytics/analytics.factory';

import template from './designationCard.tpl.html';

const componentName = 'designationCard';

const KINDS = ['person', 'ministry', 'featured'];
const LABELS = { person: 'Missionary', ministry: 'Ministry' };

// Each card needs its own id so the buttons can point at its name.
let nextId = 0;

/**
 * The page's short address, as the old result list built it:
 * /designations/0/1/2/3/4/0123456.html becomes /0123456. Any other path is
 * used as it is.
 */
export function shortAddress(path) {
  const pattern = /\/designations\/(\d\/){5}(\d{7})\.html/g;
  return (path || '').replace(pattern, '/$2');
}

class DesignationCardController {
  /* @ngInject */
  constructor(envService, analyticsFactory) {
    this.analyticsFactory = analyticsFactory;
    this.nameId = `designation-card-name-${++nextId}`;
    this.logoUrl = `${envService.read('imgDomain') || ''}/assets/img/cru-logo.png`;
  }

  $onChanges() {
    // Fields the service hasn't filled yet arrive as undefined; treat them
    // like null so nothing prints "undefined".
    const card = this.card || {};
    this.kind = KINDS.includes(card.facet) ? card.facet : 'other';
    this.label = (this.showBadge && LABELS[this.kind]) || null;
    this.line =
      (this.kind === 'person' && card.ministry) ||
      (this.kind === 'ministry' && card.summary) ||
      null;
    this.image = this.imageFor(card);
    // desig-src adds the campaign only when this is not empty.
    this.campaignPage = (this.kind === 'featured' && card.campaignPage) || '';
    this.href = shortAddress(card.path);
  }

  imageFor(card) {
    if (this.kind === 'person' && card.hasCoverPhoto === false) {
      return 'person-icon';
    }
    if (this.kind === 'ministry') {
      return card.photo ? 'photo' : 'logo';
    }
    // People with a photo or not re-indexed yet, featured, and anything else.
    return 'thumbnail';
  }

  detailsClicked() {
    this.analyticsFactory.productViewDetailsEvent(this.card);
  }
}

export default angular
  .module(componentName, [
    commonModule.name,
    'environment',
    desigSrc.name,
    productConfigComponent.name,
    analyticsFactory.name,
  ])
  .component(componentName, {
    controller: DesignationCardController,
    templateUrl: template,
    bindings: {
      card: '<',
      showBadge: '<',
    },
  });
