(function () {
  'use strict';

  angular.module('warehouse').config(configure);

  configure.$inject = ['$provide'];
  function configure($provide) {
    $provide.decorator('$exceptionHandler', function ($delegate, $injector) {
      return function (exception, cause) {
        $delegate(exception, cause);
        var message = String((exception && exception.message) || exception);
        $injector.get('$http').post('/api/client-errors', { message: message });
      };
    });
  }
})();
