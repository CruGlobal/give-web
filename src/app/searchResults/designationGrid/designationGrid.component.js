import angular from 'angular';
import range from 'lodash/range';

import designationCard from '../designationCard/designationCard.component';

import template from './designationGrid.tpl.html';

const componentName = 'designationGrid';

class DesignationGridController {
  $onChanges() {
    this.skeletons = range(Math.max(0, Number(this.skeletonCount) || 0));
  }

  // Position plus number, so the same designation can show twice (two
  // featured campaigns) and a new search draws fresh cards. desig-src sets
  // the image once, so reusing a card for a different designation would
  // leave the old picture.
  trackKey(card, index) {
    const { designationNumber, campaignPage } = card || {};
    return `${index}|${designationNumber}|${campaignPage}`;
  }
}

export default angular
  .module(componentName, [designationCard.name])
  .component(componentName, {
    controller: DesignationGridController,
    templateUrl: template,
    bindings: {
      cards: '<',
      showBadges: '<',
      skeletonCount: '<',
    },
  });
