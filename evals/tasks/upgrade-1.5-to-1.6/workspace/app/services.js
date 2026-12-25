(function () {
  'use strict';

  angular.module('assets')
    .factory('assetService', assetService)
    .factory('statusService', statusService);

  assetService.$inject = ['$http'];
  function assetService($http) {
    return {
      list: function () {
        return $http.get('/api/assets');
      },
      retire: function (id) {
        return $http.post('/api/assets/' + id + '/retire');
      }
    };
  }

  statusService.$inject = ['$http'];
  function statusService($http) {
    return {
      banner: function () {
        return $http.jsonp('https://status.example.com/banner?callback=JSON_CALLBACK');
      },
      ping: function () {
        return $http.get('/api/ping').then(function (response) {
          return response.data.version;
        });
      }
    };
  }
})();
