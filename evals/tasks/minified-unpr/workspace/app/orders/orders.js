(function () {
  'use strict';

  angular.module('warehouse').factory('ordersService', ordersService);

  ordersService.$inject = ['$http'];
  function ordersService($http) {
    return {
      list: function () {
        return $http.get('/api/orders').then(data);
      },
      get: function (id) {
        return $http.get('/api/orders/' + id).then(data);
      },
      ship: function (id) {
        return $http.post('/api/orders/' + id + '/ship').then(data);
      }
    };

    function data(response) {
      return response.data;
    }
  }

  angular.module('warehouse')
    .controller('OrderListController', OrderListController)
    .controller('OrderDetailController', ['order', 'ordersService', OrderDetailController]);

  function OrderListController(ordersService) {
    var vm = this;
    vm.orders = [];
    ordersService.list().then(function (orders) {
      vm.orders = orders;
    });
  }

  function OrderDetailController(order, ordersService) {
    var vm = this;
    vm.order = order;
    vm.ship = function () {
      ordersService.ship(order.id).then(function (updated) {
        vm.order = updated;
      });
    };
  }
})();
