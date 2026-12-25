(function () {
  'use strict';

  angular.module('library').component('bookPage', {
    bindings: {
      bookId: '@'
    },
    templateUrl: 'app/books/book-page.html',
    controller: BookPageController
  });

  BookPageController.$inject = ['bookService'];
  function BookPageController(bookService) {
    var ctrl = this;

    ctrl.$onInit = function () {
      bookService.get(ctrl.bookId).then(setBook);
    };

    ctrl.rate = function (rating) {
      save({ rating: rating });
    };

    function save(changes) {
      return bookService.save(angular.extend({}, ctrl.book, changes)).then(setBook);
    }

    function setBook(book) {
      ctrl.book = book;
    }
  }
})();
