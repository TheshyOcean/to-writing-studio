/* 对话内容变高与用户翻阅是两件事。按滚动位置变化记住是否跟随最新输出。 */
(function (root) {
  'use strict';

  root.TWSChatScroll = function (chat, jump) {
    var following = true;
    var lastTop = chat.scrollTop;
    var frame = 0;
    var touchY;

    function distance() {
      return chat.scrollHeight - chat.clientHeight - chat.scrollTop;
    }

    function readPosition() {
      var top = chat.scrollTop;
      var remaining = distance();
      if (top < lastTop - 1 && remaining > 2) following = false;
      else if (top > lastTop && remaining <= 8) following = true;
      lastTop = top;
      return top;
    }

    function isEmptyHome() {
      return !!chat.querySelector(':scope > .empty');
    }

    function updateJump() {
      if (isEmptyHome()) {
        jump.classList.remove('show');
        jump.tabIndex = -1;
        return;
      }
      var visible = !following && distance() > 2;
      jump.classList.toggle('show', visible);
      jump.tabIndex = visible ? 0 : -1;
    }

    function afterRender(previousTop, reset) {
      if (isEmptyHome()) {
        chat.scrollTop = 0;
        lastTop = 0;
        updateJump();
        return;
      }
      if (reset) following = true;
      chat.scrollTop = following ? chat.scrollHeight : previousTop;
      lastTop = chat.scrollTop;
      updateJump();
    }

    function sync() {
      if (!chat.clientHeight) return;
      if (isEmptyHome()) {
        updateJump();
        return;
      }
      var top = readPosition();
      if (following) afterRender(top, false);
      else updateJump();
    }

    function request() {
      if (frame) return;
      frame = requestAnimationFrame(function () {
        frame = 0;
        sync();
      });
    }

    function pauseForHistory() {
      if (chat.scrollTop <= 2) return;
      following = false;
      lastTop = chat.scrollTop;
    }

    function resume() {
      afterRender(0, true);
      request();
    }

    chat.addEventListener('scroll', function () {
      readPosition();
      updateJump();
    }, { passive: true });
    chat.addEventListener('wheel', function (event) {
      if (event.deltaY < 0 && !event.ctrlKey) pauseForHistory();
    }, { passive: true });
    chat.addEventListener('touchstart', function (event) {
      touchY = event.touches.length === 1 ? event.touches[0].clientY : undefined;
    }, { passive: true });
    chat.addEventListener('touchmove', function (event) {
      if (touchY === undefined || event.touches.length !== 1) return;
      var nextY = event.touches[0].clientY;
      var movement = nextY - touchY;
      if (Math.abs(movement) < 5) return;
      touchY = nextY;
      if (movement > 0) pauseForHistory();
    }, { passive: true });
    jump.addEventListener('click', resume);

    new MutationObserver(request).observe(chat, {
      childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['open']
    });
    if (typeof ResizeObserver === 'function') new ResizeObserver(sync).observe(chat);
    else root.addEventListener('resize', request);
    if (document.fonts) document.fonts.ready.then(request);
    updateJump();
    return { beforeRender: readPosition, afterRender: afterRender };
  };
})(window);
