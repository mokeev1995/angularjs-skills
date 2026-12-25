(function () {
  'use strict';

  angular.module('warehouse', ['ngRoute']);

  angular.module('warehouse').config(configure);

  configure.$inject = ['$routeProvider'];
  function configure($routeProvider) {
    $routeProvider
      .when('/orders', {
        templateUrl: 'app/orders/order-list.html',
        controller: 'OrderListController',
        controllerAs: 'vm'
      })
      .when('/orders/:id', {
        templateUrl: 'app/orders/order-detail.html',
        controller: 'OrderDetailController',
        controllerAs: 'vm',
        resolve: {
          order: function ($route, ordersService) {
            return ordersService.get($route.current.params.id);
          }
        }
      })
      .otherwise('/orders');
  }
})();
