(function () {
  'use strict';

  angular.module('stockroom').factory('inventoryService', inventoryService);

  inventoryService.$inject = ['$http', '$q', '$timeout'];
  function inventoryService($http, $q, $timeout) {
    var MAX_RETRIES = 2;
    var DELAY = 500;

    return {
      getItems: function () {
        return fetch(0);
      },
      reserve: function (id, quantity) {
        return $http.post('/api/items/' + id + '/reservations', { quantity: quantity }).then(data);
      }
    };

    function fetch(attempt) {
      return $http.get('/api/items').then(data, function (rejection) {
        if (rejection.status >= 400 && attempt < MAX_RETRIES) {
          return $timeout(angular.noop, DELAY * (attempt + 1)).then(function () {
            return fetch(attempt + 1);
          });
        }
        return $q.reject(rejection);
      });
    }

    function data(response) {
      return response.data;
    }
  }
})();
