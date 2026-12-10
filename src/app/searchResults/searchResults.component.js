import angular from 'angular';

import searchPageComponent from './searchPage/searchPage.component';

const componentName = 'searchResults';

// The mount point AEM and the router use (<search-results>). The page itself
// lives in searchPage, so later tickets plug into that.
export default angular
  .module(componentName, [searchPageComponent.name])
  .component(componentName, {
    template: '<search-page></search-page>',
  });
