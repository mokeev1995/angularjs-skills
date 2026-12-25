(function () {
  'use strict';

  angular.module('stockroom').factory('session', session);

  function session() {
    var token = null;
    return {
      getToken: function () {
        return token;
      },
      setToken: function (value) {
        token = value;
      },
      clear: function () {
        token = null;
      }
    };
  }
})();
