(function () {
  'use strict';

  angular.module('stockroom')
    .factory('authInterceptor', authInterceptor)
    .config(register);

  register.$inject = ['$httpProvider'];
  function register($httpProvider) {
    $httpProvider.interceptors.push('authInterceptor');
  }

  authInterceptor.$inject = ['$q', '$rootScope', 'session'];
  function authInterceptor($q, $rootScope, session) {
    return {
      request: function (config) {
        var token = session.getToken();
        if (token) {
          config.headers.Authorization = 'Bearer ' + token;
        }
        return config;
      },
      responseError: function (rejection) {
        if (rejection.status === 401) {
          session.clear();
          $rootScope.$broadcast('session:expired');
        }
        return rejection.status === 401 ? rejection : $q.reject(rejection);
      }
    };
  }
})();
