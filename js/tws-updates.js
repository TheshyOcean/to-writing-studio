(function () {
  'use strict';
  var entry = document.getElementById('btnVersionUpdate');
  if (!entry) return;
  var releases = 'https://github.com/theshyocean/to-writing-studio/releases';
  var bridge = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.toUpdate;
  entry.addEventListener('click', function () {
    var panel = window.TWS.ui.modal('版本与更新',
      '<div class="tws-bk-card"><em>当前版本</em><b data-version></b></div>' +
      '<p class="tws-p" data-status role="status"></p>' +
      '<div class="tws-ai-bar"><a href="' + releases + '" target="_blank" rel="noopener">查看发布说明 ↗</a>' +
      '<span class="tws-spacer"></span><button type="button" class="tws-btn sm primary" data-check>检查更新</button></div>',
      { footer: false });
    var version = panel.el.querySelector('[data-version]');
    var status = panel.el.querySelector('[data-status]');
    var check = panel.el.querySelector('[data-check]');
    version.textContent = entry.parentElement.querySelector('.row-sub').textContent;
    if (bridge) {
      bridge.postMessage('version').then(function (value) {
        if (value) version.textContent = 'Beta V' + value;
      }).catch(function () {});
    }
    check.addEventListener('click', function () {
      if (!bridge) {
        window.open(releases, '_blank', 'noopener');
        return;
      }
      check.disabled = true;
      status.textContent = '正在打开更新窗口…';
      bridge.postMessage('check').then(function () {
        status.textContent = '更新结果会显示在系统更新窗口。';
      }, function (error) {
        status.textContent = error.message || String(error);
      }).finally(function () { check.disabled = false; });
    });
  });
})();
