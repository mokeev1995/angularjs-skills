(function () {
  'use strict';

  angular.module('warehouse').directive('statusBadge', statusBadge);

  function statusBadge() {
    return {
      restrict: 'E',
      scope: {},
      bindToController: { status: '@' },
      controllerAs: 'badge',
      template: '<span class="badge badge-{{badge.status}}">{{badge.label()}}</span>',
      controller: function ($filter) {
        var badge = this;
        badge.label = function () {
          return $filter('uppercase')(badge.status);
        };
      }
    };
  }
})();
