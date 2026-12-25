(function () {
  'use strict';

  angular.module('library').factory('bookService', bookService);

  bookService.$inject = ['$http'];
  function bookService($http) {
    return {
      get: function (id) {
        return $http.get('/api/books/' + id).then(data);
      },
      save: function (book) {
        return $http.put('/api/books/' + book.id, book).then(data);
      }
    };

    function data(response) {
      return response.data;
    }
  }
})();
