(function () {
  'use strict';

  angular.module('assets', ['ngRoute']).config(routes);

  routes.$inject = ['$routeProvider'];
  function routes($routeProvider) {
    $routeProvider
      .when('/assets', { template: '<asset-list></asset-list>' })
      .when('/status', { template: '<status-page></status-page>' })
      .otherwise('/assets');
  }
})();
