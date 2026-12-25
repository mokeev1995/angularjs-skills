(function () {
  'use strict';

  angular.module('assets')
    .component('assetList', {
      templateUrl: 'app/asset-list.html',
      controller: AssetListController
    })
    .component('assetRow', {
      bindings: { asset: '<', onRetire: '&' },
      template:
        '<span class="name">{{$ctrl.title}}</span> <span class="state">{{$ctrl.asset.state}}</span> ' +
        '<button type="button" class="retire" ng-click="$ctrl.onRetire({id: $ctrl.asset.id})">Retire</button>',
      controller: AssetRowController
    })
    .component('statusPage', {
      template: '<p class="banner">{{$ctrl.banner}}</p><p class="version">{{$ctrl.version}}</p>',
      controller: StatusPageController
    });

  AssetListController.$inject = ['assetService'];
  function AssetListController(assetService) {
    var ctrl = this;

    load();

    ctrl.retire = function (id) {
      assetService.retire(id)
        .success(load)
        .error(function (data, status) {
          ctrl.error = 'Could not retire (' + status + '): ' + data.message;
        });
    };

    function load() {
      assetService.list()
        .success(function (data, status, headers) {
          ctrl.assets = data;
          ctrl.total = headers('X-Total-Count');
        })
        .error(function (data, status) {
          ctrl.error = 'Could not load (' + status + '): ' + data.message;
        });
    }
  }

  function AssetRowController() {
    this.title = this.asset.tag + ' ' + this.asset.name;
  }

  StatusPageController.$inject = ['statusService'];
  function StatusPageController(statusService) {
    var ctrl = this;

    statusService.banner().success(function (data) {
      ctrl.banner = data.text;
    });

    statusService.ping().then(function (version) {
      ctrl.version = version;
    });
  }
})();
