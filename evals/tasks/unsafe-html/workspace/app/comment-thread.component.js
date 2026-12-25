(function () {
  'use strict';

  angular.module('board').component('commentThread', {
    templateUrl: 'app/comment-thread.html',
    controller: CommentThreadController
  });

  CommentThreadController.$inject = ['$http', '$sce'];
  function CommentThreadController($http, $sce) {
    var ctrl = this;

    ctrl.draft = { body: '', videoUrl: '' };

    ctrl.$onInit = function () {
      $http.get('/api/comments').then(function (response) {
        ctrl.comments = response.data.map(present);
      });
    };

    ctrl.post = function () {
      $http.post('/api/comments', ctrl.draft).then(function (response) {
        ctrl.comments.push(present(response.data));
        ctrl.draft = { body: '', videoUrl: '' };
      });
    };

    function present(comment) {
      comment.html = $sce.trustAsHtml(comment.body);
      if (comment.videoUrl) {
        comment.player = $sce.trustAsResourceUrl(comment.videoUrl);
      }
      return comment;
    }
  }
})();
