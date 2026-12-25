describe('session', function () {
  'use strict';

  var session;

  beforeEach(module('stockroom'));

  beforeEach(inject(function (_session_) {
    session = _session_;
  }));

  it('keeps the token until cleared', function () {
    session.setToken('abc');
    expect(session.getToken()).toBe('abc');

    session.clear();
    expect(session.getToken()).toBeNull();
  });
});
