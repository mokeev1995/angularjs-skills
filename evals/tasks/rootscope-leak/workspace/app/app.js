(function () {
  'use strict';

  angular.module('helpdesk', ['ngRoute']).config(routes);

  routes.$inject = ['$routeProvider'];
  function routes($routeProvider) {
    $routeProvider
      .when('/tickets', {
        templateUrl: 'app/ticket-list.html',
        controller: 'TicketListController',
        controllerAs: 'vm'
      })
      .when('/about', { template: '<p class="about">Helpdesk 3.2</p>' })
      .otherwise('/tickets');
  }
})();
