(function () {
  'use strict';

  angular.module('fx').component('ratesPanel', {
    templateUrl: 'app/rates-panel.html',
    controller: RatesPanelController
  });

  RatesPanelController.$inject = ['rates'];
  function RatesPanelController(rates) {
    var ctrl = this;

    ctrl.pair = 'EURUSD';

    ctrl.$onInit = function () {
      rates.connect(function (status) {
        ctrl.status = status;
      });
    };

    ctrl.load = function () {
      ctrl.error = null;
      ctrl.rate = null;
      rates.quote(ctrl.pair, function (error, rate) {
        if (error) {
          ctrl.error = error.message;
          return;
        }
        ctrl.rate = rate;
      });
    };
  }
})();
