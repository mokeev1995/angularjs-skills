(function () {
  'use strict';

  angular.module('helpdesk').controller('TicketListController', TicketListController);

  TicketListController.$inject = ['$scope', '$rootScope', '$interval', '$window', 'tickets'];
  function TicketListController($scope, $rootScope, $interval, $window, tickets) {
    var vm = this;
    vm.tickets = [];
    vm.compact = $window.innerWidth < 800;

    refresh();

    $rootScope.$on('ticket:updated', refresh);

    $interval(refresh, 30000);

    angular.element($window).on('resize', function () {
      vm.compact = $window.innerWidth < 800;
      tickets.saveLayout(vm.compact);
      $scope.$apply();
    });

    function refresh() {
      tickets.list().then(function (list) {
        vm.tickets = list;
      });
    }
  }
})();
