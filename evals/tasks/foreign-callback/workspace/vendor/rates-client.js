/* RatesClient 2.4.1 (c) vendor. Do not modify. */
(function (global) {
  function RatesClient() {
    this.cache = {};
  }

  // callback(error, rate). Cached pairs are answered immediately.
  RatesClient.prototype.quote = function (pair, callback) {
    var self = this;
    if (self.cache.hasOwnProperty(pair)) {
      callback(null, self.cache[pair]);
      return;
    }
    self.transport(pair, function (error, rate) {
      if (!error) {
        self.cache[pair] = rate;
      }
      callback(error, rate);
    });
  };

  RatesClient.prototype.transport = function (pair, done) {
    var rates = { EURUSD: 1.0842, GBPUSD: 1.2675, USDJPY: 151.32 };
    setTimeout(function () {
      if (rates[pair]) {
        done(null, rates[pair]);
      } else {
        done(new Error('Unknown pair ' + pair));
      }
    }, 200);
  };

  RatesClient.prototype.connect = function (onStatus) {
    onStatus('connecting');
    setTimeout(function () {
      onStatus('online');
    }, 500);
  };

  global.RatesClient = RatesClient;
})(window);
