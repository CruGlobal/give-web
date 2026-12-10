import angular from 'angular';
import 'angular-mocks';
import { Observable } from 'rxjs/Observable';
import 'rxjs/add/observable/of';

import module from './searchResults.component';
import searchPageModule from './searchPage/searchPage.component';

describe('searchResults', () => {
  beforeEach(angular.mock.module(module.name));

  it('depends on the searchPage module', () => {
    expect(module.requires).toContain(searchPageModule.name);
  });

  it('mounts the search page inside <search-results>', inject((
    $compile,
    $rootScope,
    $location,
    designationsService,
  ) => {
    jest
      .spyOn(designationsService, 'ministriesList')
      .mockReturnValue(Observable.of([]));
    $location.url('/search-results.html');

    const element = $compile('<search-results></search-results>')(
      $rootScope.$new(),
    );
    $rootScope.$digest();

    const page = element[0].querySelector('search-page');
    expect(page).not.toBeNull();
    expect(page.querySelector('.give-search')).not.toBeNull();
    expect(element[0].querySelectorAll('search-page')).toHaveLength(1);
  }));
});
