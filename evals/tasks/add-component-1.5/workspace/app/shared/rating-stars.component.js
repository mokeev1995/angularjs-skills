(function () {
  'use strict';

  // Inputs are one-way ('<'); changes go to the parent through '&' callbacks.
  angular.module('library').component('ratingStars', {
    bindings: {
      rating: '<',
      onRate: '&'
    },
    template:
      '<button type="button" class="star" ng-repeat="star in $ctrl.stars" ' +
      'ng-class="{on: star <= $ctrl.rating}" ng-click="$ctrl.onRate({rating: star})">&#9733;</button>',
    controller: RatingStarsController
  });

  function RatingStarsController() {
    var ctrl = this;

    ctrl.$onInit = function () {
      ctrl.stars = [1, 2, 3, 4, 5];
    };
  }
})();
