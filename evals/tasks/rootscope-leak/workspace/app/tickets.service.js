(function () {
  'use strict';

  angular.module('helpdesk').factory('tickets', tickets);

  tickets.$inject = ['$http'];
  function tickets($http) {
    return {
      list: function () {
        return $http.get('/api/tickets').then(function (response) {
          return response.data;
        });
      },
      saveLayout: function (compact) {
        return $http.post('/api/layout', { compact: compact });
      }
    };
  }
})();
