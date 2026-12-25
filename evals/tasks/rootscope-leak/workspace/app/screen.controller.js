(function () {
  'use strict';

  angular.module('helpdesk').controller('ScreenController', ScreenController);

  ScreenController.$inject = ['$scope', '$window'];
  function ScreenController($scope, $window) {
    var screen = this;
    screen.width = $window.innerWidth;

    angular.element($window).on('resize', function () {
      $scope.$apply(function () {
        screen.width = $window.innerWidth;
      });
    });
  }
})();
