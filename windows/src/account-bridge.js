(function () {
  'use strict';
  if (window !== window.top || location.origin !== 'https://towritingstudio.invalid') return;

  var webview = window.chrome.webview;
  var pending = new Map();
  webview.addEventListener('message', function (event) {
    var reply = event.data;
    var receive = reply && pending.get(reply.id);
    if (receive) receive(reply);
  });

  // Expose the account contract used by the shared Mac desktop resource.
  var webkit = window.webkit = window.webkit || {};
  var handlers = webkit.messageHandlers = webkit.messageHandlers || {};
  handlers.toAccount = {
    postMessage: function (payload) {
      return new Promise(function (resolve, reject) {
        var id = crypto.randomUUID();
        var timer = setTimeout(function () {
          pending.delete(id);
          reject(new DOMException('账号服务器响应超时', 'TimeoutError'));
        }, 31000);
        pending.set(id, function (reply) {
          clearTimeout(timer);
          pending.delete(id);
          if (reply.error) reject(new Error(reply.error));
          else resolve(reply);
        });
        try {
          webview.postMessage({ id: id, payload: payload });
        } catch (error) {
          clearTimeout(timer);
          pending.delete(id);
          reject(error);
        }
      });
    }
  };
})();
