(function () {
  'use strict';
  if (window !== window.top || location.origin !== 'https://towritingstudio.invalid') return;
  window.__TWS_CLIENT__ = 'to-windows';
  if (document.documentElement) document.documentElement.setAttribute('data-tws-client', 'to-windows');

  var webview = window.chrome.webview;
  var pending = new Map();
  webview.addEventListener('message', function (event) {
    var reply = event.data;
    var receive = reply && pending.get(reply.id);
    if (receive) receive(reply);
  });

  function request(message, timeout, timeoutMessage) {
    return new Promise(function (resolve, reject) {
      var id = crypto.randomUUID();
      var timer = setTimeout(function () {
        pending.delete(id);
        reject(new DOMException(timeoutMessage, 'TimeoutError'));
      }, timeout);
      pending.set(id, function (reply) {
        clearTimeout(timer);
        pending.delete(id);
        if (reply.error) reject(new Error(reply.error));
        else resolve(reply);
      });
      try {
        webview.postMessage(Object.assign({ id: id }, message));
      } catch (error) {
        clearTimeout(timer);
        pending.delete(id);
        reject(error);
      }
    });
  }

  // Expose the native contracts used by the shared desktop resource.
  var webkit = window.webkit = window.webkit || {};
  var handlers = webkit.messageHandlers = webkit.messageHandlers || {};
  handlers.toAccount = {
    postMessage: function (payload) {
      return request({ payload: payload }, 31000, '账号服务器响应超时');
    }
  };
  handlers.toUpdate = {
    postMessage: function (action) {
      return request({ channel: 'update', action: action }, 420000, '更新检查超时').then(function (reply) { return reply.value; });
    }
  };
})();
