(function () {
  'use strict';

  angular.module('clinic').controller('AgendaController', AgendaController);

  AgendaController.$inject = ['appointments'];
  function AgendaController(appointments) {
    var vm = this;

    vm.draft = { patient: '', day: '' };
    vm.groupedByDay = groupedByDay;
    vm.add = add;
    vm.postpone = appointments.postpone;
    vm.reload = appointments.load;

    appointments.load();

    function groupedByDay() {
      var days = {};
      appointments.items.forEach(function (item) {
        (days[item.day] = days[item.day] || []).push(item);
      });
      return Object.keys(days).sort().map(function (day) {
        return { day: day, items: days[day] };
      });
    }

    function add() {
      if (vm.draft.patient && vm.draft.day) {
        appointments.add(vm.draft.patient, vm.draft.day);
        vm.draft = { patient: '', day: '' };
      }
    }
  }
})();
