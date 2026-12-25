(function () {
  'use strict';

  angular.module('board').config(configure);

  configure.$inject = ['$sceDelegateProvider'];
  function configure($sceDelegateProvider) {
    $sceDelegateProvider.resourceUrlWhitelist(['self', 'https://**']);
  }
})();
