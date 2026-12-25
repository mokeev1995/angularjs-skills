(function () {
  'use strict';

  angular.module('fx').factory('rates', rates);

  rates.$inject = ['$window'];
  function rates($window) {
    var client = new $window.RatesClient();

    return {
      quote: function (pair, callback) {
        client.quote(pair, callback);
      },
      connect: function (onStatus) {
        client.connect(onStatus);
      }
    };
  }
})();
