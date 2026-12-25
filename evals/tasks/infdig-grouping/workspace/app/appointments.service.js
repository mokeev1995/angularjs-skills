(function () {
  'use strict';

  angular.module('clinic').factory('appointments', appointments);

  appointments.$inject = ['$http'];
  function appointments($http) {
    var service = {
      items: [],
      load: load,
      add: add,
      postpone: postpone
    };
    var nextId = 1000;
    return service;

    function load() {
      return $http.get('/api/appointments').then(function (response) {
        service.items = response.data;
      });
    }

    function add(patient, day) {
      service.items.push({ id: nextId++, patient: patient, day: day });
    }

    function postpone(item) {
      var date = new Date(item.day + 'T00:00:00Z');
      date.setUTCDate(date.getUTCDate() + 1);
      item.day = date.toISOString().slice(0, 10);
    }
  }
})();
