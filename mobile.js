/* ==========================================================================
   To写作工作台 · 手机版外壳（mobile.js）
   功能模块与电脑版完全共用，这里负责手机端专属体验：
   1. 悬浮毛玻璃胶囊 Dock：对话 / 书稿 / 设定 / 伏笔 / 更多
   2. 单行极简顶栏 + 创作工具箱弹层（命运塔罗 / 入戏 / 绑定章节 / 操作 / 灵光）
   3. 极简两层输入台 + 「＋」快捷创作抽屉（写作模式 / 技能 / 指令 / 模板）
   4. 重排后的「更多」底部工作台面板与书稿两屏切换
   ========================================================================== */
(function () {
  'use strict';
  var root = document.documentElement;
  if (root.dataset.device !== 'phone') return;
  var MOBILE_VERSION = 'Beta V4.1.4';
  var $ = function (id) { return document.getElementById(id); };

  var ICON = {
    chat: '<path d="M4 20.5V6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v8a2.5 2.5 0 0 1-2.5 2.5H8z"/><path d="M8.5 9h7M8.5 12.5h4.5"/>',
    def: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.7"/><path d="M6 15c.3-1.2 1.1-2 2.5-2s2.2.8 2.5 2M14 10h3M14 14h3"/>',
    book: '<path d="M6 3.5h8l4 4v13H6zM14 3.5v5h4M9 12h6M9 16h6"/>',
    threads: '<path d="M6.5 4h11v16l-5.5-3.5L6.5 20zM10 8h4"/>',
    more: '<circle cx="5.5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="18.5" cy="12" r="1.4"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6"/>',
    chapter: '<path d="M4.5 5.5h5.5a2 2 0 0 1 2 2v11.5a1.5 1.5 0 0 0-1.5-1.5h-6zM19.5 5.5H14a2 2 0 0 0-2 2v11.5a1.5 1.5 0 0 1 1.5-1.5h6z"/>',
    spark: '<path d="M12 3.5l1.9 5.6 5.6 1.9-5.6 1.9L12 18.5l-1.9-5.6-5.6-1.9 5.6-1.9z"/>',
    update: '<path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v5h-5"/>',
    sliders: '<path d="M4 7h10M18 7h2M4 12h4M12 12h8M4 17h8M16 17h4"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="14" cy="17" r="2"/>',
    prompt: '<path d="M5 7h14M5 12h10M5 17h7"/>',
    tpl: '<rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M4 10h16M10 10v10"/>',
    user: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c.8-3.8 3.5-5.8 7-5.8s6.2 2 7 5.8"/>',
    chev: '<path d="M9 6l6 6-6 6"/>'
  };
  function svg(k) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICON[k] + '</svg>';
  }

  var TABS = [
    { id: 'v-chat', label: '对话', icon: 'chat' },
    { id: 'v-book', label: '书稿', icon: 'book' },
    { id: 'v-def', label: '设定', icon: 'def' },
    { id: 'v-threads', label: '伏笔', icon: 'threads' },
    { id: '__more', label: '更多', icon: 'more' }
  ];

  var bar, sheet, scrim, toolsPop, toolsBtn, tray, trayBtn, trayBadge, trayModeTag, built = false;

  function go(id) {
    closeAllOverlays();
    if (window.showView) window.showView(id);
    syncActive();
  }

  function closeAllOverlays() {
    closeSheet();
    closeToolsPop();
    closeTray();
  }

  /* ---------- 1. 悬浮毛玻璃胶囊 Dock ---------- */
  function buildBar() {
    bar = document.createElement('nav');
    bar.className = 'm-tabbar';
    bar.setAttribute('aria-label', '主导航');
    bar.innerHTML = TABS.map(function (t) {
      return '<button type="button" data-tab="' + t.id + '">' + svg(t.icon) + '<span>' + t.label + '</span></button>';
    }).join('');
    bar.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-tab]'); if (!b) return;
      var id = b.dataset.tab;
      if (id === '__more') {
        if (sheet && sheet.classList.contains('open')) closeSheet();
        else { closeToolsPop(); closeTray(); openSheet(); }
        return;
      }
      go(id);
    });
    document.body.appendChild(bar);
  }

  function currentView() {
    var v = document.querySelector('.stage > .view.active');
    return v ? v.id : 'v-chat';
  }
  function syncActive() {
    if (!bar) return;
    var cur = currentView();
    var inTabs = TABS.some(function (t) { return t.id === cur; });
    var open = sheet && sheet.classList.contains('open');
    bar.querySelectorAll('button').forEach(function (b) {
      var on = open ? b.dataset.tab === '__more' : (b.dataset.tab === cur || (!inTabs && b.dataset.tab === '__more'));
      b.classList.toggle('on', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    root.dataset.mView = cur;
    if (cur !== 'v-chat') { closeToolsPop(); closeTray(); }
    if (window.__mMeasure) window.__mMeasure();
  }

  /* ---------- 2. 「更多」底部工作台面板 ---------- */
  function buildSheet() {
    scrim = document.createElement('div');
    scrim.className = 'm-scrim';
    scrim.addEventListener('click', closeSheet);

    sheet = document.createElement('section');
    sheet.className = 'm-sheet';
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');
    sheet.setAttribute('aria-label', '更多');
    sheet.innerHTML =
      '<div class="m-grab" aria-hidden="true"><i></i></div>' +
      '<div class="m-sheet-head"><b>工作台</b><span class="lat">Officina</span></div>' +
      '<div class="m-sheet-body"></div>';
    var body = sheet.querySelector('.m-sheet-body');

    var rail = document.querySelector('.rail');
    if (rail) {
      /* 把未放在底部导航的入口归拢进 2 列圆角快捷网格 */
      var grid = document.createElement('div');
      grid.className = 'm-more-grid';
      var items = Array.prototype.slice.call(rail.querySelectorAll('.rail-btn, #studioNew'));
      items.forEach(function (el) {
        if (el.id === 'railDef' || el.id === 'railBook' || el.id === 'railThreads' || el.dataset.go === 'v-chat') return;
        grid.appendChild(el);
      });
      if (!$('mAcctTile')) {
        var acctTile = document.createElement('button');
        acctTile.type = 'button';
        acctTile.id = 'mAcctTile';
        acctTile.className = 'rail-btn m-acct-tile';
        acctTile.innerHTML = svg('user') + '<span>我的账号</span>';
        acctTile.addEventListener('click', function () {
          closeSheet();
          if (window.TWS && window.TWS.account && window.TWS.account.open) window.TWS.account.open();
          else if ($('btnAcct')) $('btnAcct').click();
        });
        grid.insertBefore(acctTile, grid.children[1] || null);
      }
      var opus = rail.querySelector('.st-opus');
      if (opus) rail.insertBefore(grid, opus.nextSibling);
      else rail.insertBefore(grid, rail.firstChild);
      body.appendChild(rail);
    }

    function getMobileVerLabel() {
      var label = MOBILE_VERSION;
      try {
        if (window.TWSAndroid && window.TWSAndroid.appVersion) {
          var nv = String(window.TWSAndroid.appVersion() || '').trim();
          if (nv) label = nv;
        }
      } catch (_) {}
      return label;
    }

    function triggerMobileUpdateCheck() {
      if (window.TWSAndroid && window.TWSAndroid.checkUpdate) {
        try { window.TWSAndroid.checkUpdate(); } catch (_) {}
        return;
      }
      var mirrorUrl = 'https://to-update-mirror-production.up.railway.app/android/update.json';
      var apkFallback = 'https://to-update-mirror-production.up.railway.app/android/files/ToWritingStudio-Android-latest.apk';
      var tip = $('mUpdateCardMeta');
      if (tip) tip.textContent = '正在检查…';
      fetch(mirrorUrl, { cache: 'no-store' })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (info) {
          var remoteLabel = (info && info.versionLabel) || '最新版本';
          var dl = (info && info.apkUrl) || apkFallback;
          if (tip) tip.textContent = getMobileVerLabel();
          if (remoteLabel !== getMobileVerLabel()) {
            if (confirm('发现新版本：' + remoteLabel + '\n\n点击「确定」通过新加坡加速节点下载最新安卓安装包。')) {
              window.open(dl, '_blank', 'noopener');
            }
          } else {
            alert('当前已是最新版本（' + getMobileVerLabel() + '）');
          }
        })
        .catch(function () {
          if (tip) tip.textContent = getMobileVerLabel();
          if (confirm('暂时无法获取版本信息，是否直接前往新加坡节点下载最新安装包？')) {
            window.open(apkFallback, '_blank', 'noopener');
          }
        });
    }

    if (!$('mUpdateCard')) {
      var updCard = document.createElement('button');
      updCard.type = 'button';
      updCard.id = 'mUpdateCard';
      updCard.className = 'm-update-card';
      updCard.innerHTML =
        '<span class="m-uc-l">' + svg('update') + '<span>检查更新 · 极速热更</span></span>' +
        '<span class="m-uc-r" id="mUpdateCardMeta">' + getMobileVerLabel() + '</span>';
      updCard.addEventListener('click', function (e) {
        e.stopPropagation();
        triggerMobileUpdateCheck();
      });
      body.appendChild(updCard);
    }

    var margin = $('stMargin');
    if (margin) {
      var h = document.createElement('div');
      h.className = 'm-sec-title';
      h.innerHTML = '今日创作 <span class="lat">Hodie</span>';
      body.appendChild(h);
      body.appendChild(margin);
    }

    var col = rail && rail.querySelector('.st-colophon');
    if (col) {
      var ver = col.querySelector('.ver');
      if (ver) {
        ver.textContent = getMobileVerLabel() + ' · 手机版';
      }
      if (!$('mUpdateBtn')) {
        var updBtn = document.createElement('button');
        updBtn.type = 'button';
        updBtn.id = 'mUpdateBtn';
        updBtn.className = 'm-update-btn';
        updBtn.textContent = '检查更新';
        updBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          triggerMobileUpdateCheck();
        });
        col.appendChild(updBtn);
      }
      body.appendChild(col);
    }

    body.addEventListener('click', function (e) {
      var b = e.target.closest('.rail-btn, [data-go], #studioNew, #stBook, #stModel');
      if (!b || b.id === 'railSoon') return;
      setTimeout(closeSheet, 60);
      setTimeout(syncActive, 120);
    });

    dragToClose(sheet, body);
    document.body.appendChild(scrim);
    document.body.appendChild(sheet);
  }

  function openSheet() {
    root.classList.add('m-sheet-open');
    sheet.classList.add('open');
    sheet.querySelector('.m-sheet-body').scrollTop = 0;
    syncActive();
  }
  function closeSheet() {
    if (!sheet || !sheet.classList.contains('open')) return;
    sheet.classList.remove('open');
    sheet.style.transform = '';
    root.classList.remove('m-sheet-open');
    syncActive();
  }

  function dragToClose(el, body) {
    var y0 = 0, dy = 0, drag = false;
    el.addEventListener('touchstart', function (e) {
      if (body.scrollTop > 0 && !e.target.closest('.m-grab, .m-sheet-head')) return;
      drag = true; dy = 0; y0 = e.touches[0].clientY;
      el.style.transition = 'none';
    }, { passive: true });
    el.addEventListener('touchmove', function (e) {
      if (!drag) return;
      dy = Math.max(0, e.touches[0].clientY - y0);
      if (dy > 0) el.style.transform = 'translateY(' + dy + 'px)';
    }, { passive: true });
    el.addEventListener('touchend', function () {
      if (!drag) return; drag = false;
      el.style.transition = '';
      if (dy > 100) closeSheet(); else el.style.transform = '';
    });
  }

  /* ---------- 3. 单行极简顶栏 + 创作工具箱弹层 ---------- */
  function buildHeader() {
    var head = $('stHead'), fresh = $('studioNew');
    if (!head || $('mNewChat')) return;

    var drawer = $('btnDrawer');
    if (drawer) {
      drawer.classList.add('m-head-ico');
      head.insertBefore(drawer, head.firstChild);
    }

    var crumb = head.querySelector('.st-crumb');
    if (crumb) {
      crumb.setAttribute('role', 'button');
      crumb.setAttribute('tabindex', '0');
      crumb.title = '点按绑定或切换章节';
      crumb.addEventListener('click', function () {
        var ch = $('twsChapterChip');
        if (ch) ch.click();
      });
    }

    var actions = document.createElement('div');
    actions.className = 'm-head-acts';

    var newBtn = document.createElement('button');
    newBtn.type = 'button'; newBtn.id = 'mNewChat'; newBtn.className = 'icon-btn m-head-ico m-new';
    newBtn.title = '新建对话'; newBtn.setAttribute('aria-label', '新建对话');
    newBtn.innerHTML = svg('plus');
    newBtn.addEventListener('click', function () {
      closeAllOverlays();
      if (fresh) fresh.click();
    });

    toolsBtn = document.createElement('button');
    toolsBtn.type = 'button'; toolsBtn.id = 'mToolsBtn'; toolsBtn.className = 'icon-btn m-head-ico m-tools-btn';
    toolsBtn.title = '创作工具箱'; toolsBtn.setAttribute('aria-label', '创作工具箱');
    toolsBtn.setAttribute('aria-expanded', 'false');
    toolsBtn.innerHTML = svg('grid');
    toolsBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (toolsPop && toolsPop.classList.contains('open')) closeToolsPop();
      else { closeTray(); closeSheet(); openToolsPop(); }
    });

    actions.appendChild(newBtn);
    actions.appendChild(toolsBtn);
    head.appendChild(actions);

    toolsPop = document.createElement('div');
    toolsPop.className = 'm-tools-pop';
    toolsPop.id = 'mToolsPop';
    toolsPop.setAttribute('role', 'dialog');
    toolsPop.setAttribute('aria-label', '创作工具箱');
    toolsPop.innerHTML =
      '<div class="m-pop-title">创作工具 <span class="lat">Instrumenta</span></div>' +
      '<div class="m-tools-grid">' +
        '<button type="button" class="m-tool-tile" data-proxy="fnDiceBtn">' +
          '<img class="m-tile-img" src="logo/feature-arcana.png" alt="" width="24" height="24">' +
          '<span><b>命运塔罗</b><small>随机灵感抽签</small></span>' +
        '</button>' +
        '<button type="button" class="m-tool-tile" data-proxy="fnRuBtn">' +
          '<img class="m-tile-img" src="logo/feature-persona.png" alt="" width="24" height="24">' +
          '<span><b>角色入戏</b><small>与人物直接对话</small></span>' +
        '</button>' +
        '<button type="button" class="m-tool-tile" data-proxy="twsChapterChip">' +
          '<i class="m-tile-ic">' + svg('chapter') + '</i>' +
          '<span><b>绑定章节</b><small>关联续写目标</small></span>' +
        '</button>' +
        '<button type="button" class="m-tool-tile" data-proxy="btnMore">' +
          '<i class="m-tile-ic">' + svg('sliders') + '</i>' +
          '<span><b>对话操作</b><small>导出与清理</small></span>' +
        '</button>' +
      '</div>' +
      '<button type="button" class="m-lux-row" id="mLuxToggle">' +
        '<i class="m-tile-ic">' + svg('spark') + '</i>' +
        '<span><b>灵光模式 <em class="lat">Lux</em></b><small>深度思考 · 带入全部设定与前文</small></span>' +
        '<span class="m-switch" aria-hidden="true"></span>' +
      '</button>';

    toolsPop.addEventListener('click', function (e) {
      e.stopPropagation();
      var tile = e.target.closest('[data-proxy]');
      if (tile) {
        var target = $(tile.dataset.proxy);
        closeToolsPop();
        if (target) target.click();
        return;
      }
      if (e.target.closest('#mLuxToggle')) {
        var bulb = $('stBulb');
        if (bulb) bulb.click();
        syncToolsPop();
      }
    });
    document.body.appendChild(toolsPop);
  }

  function syncToolsPop() {
    if (!toolsPop) return;
    var isLux = root.classList.contains('lux');
    var row = $('mLuxToggle');
    if (row) row.classList.toggle('on', isLux);
    if (toolsBtn) toolsBtn.classList.toggle('lux-dot', isLux);
    var diceTile = toolsPop.querySelector('[data-proxy="fnDiceBtn"]');
    var ruTile = toolsPop.querySelector('[data-proxy="fnRuBtn"]');
    if (diceTile) diceTile.hidden = !$('fnDiceBtn');
    if (ruTile) ruTile.hidden = !$('fnRuBtn');
  }

  function openToolsPop() {
    if (!toolsPop) return;
    syncToolsPop();
    var head = $('stHead');
    var top = head ? head.getBoundingClientRect().bottom + 8 : 64;
    toolsPop.style.top = top + 'px';
    toolsPop.classList.add('open');
    if (toolsBtn) toolsBtn.setAttribute('aria-expanded', 'true');
  }
  function closeToolsPop() {
    if (!toolsPop || !toolsPop.classList.contains('open')) return;
    toolsPop.classList.remove('open');
    if (toolsBtn) toolsBtn.setAttribute('aria-expanded', 'false');
  }

  /* ---------- 4. 极简两层输入台 + 「＋」快捷创作抽屉 ---------- */
  var MODE_NAMES = { auto: '自动识别', draft: '写正文', discussion: '讨论' };
  var MODE_SHORT = { auto: '', draft: '正文', discussion: '讨论' };

  function buildComposer() {
    var comp = document.querySelector('#v-chat .composer');
    var wrap = comp && comp.querySelector('.input-wrap');
    if (!comp || !wrap || $('mTrayBtn')) return;

    /* 收纳按钮（＋）与模式提示 */
    var left = document.createElement('div');
    left.className = 'm-cmp-left';

    trayBtn = document.createElement('button');
    trayBtn.type = 'button'; trayBtn.id = 'mTrayBtn'; trayBtn.className = 'm-tray-btn';
    trayBtn.title = '写作模式、技能与模板';
    trayBtn.setAttribute('aria-label', '展开创作工具');
    trayBtn.setAttribute('aria-expanded', 'false');
    trayBtn.innerHTML = svg('plus') + '<i class="m-tray-badge" id="mTrayBadge" hidden></i>';
    trayBadge = trayBtn.querySelector('#mTrayBadge');

    trayModeTag = document.createElement('button');
    trayModeTag.type = 'button'; trayModeTag.className = 'm-mode-pill';
    trayModeTag.hidden = true;
    trayModeTag.addEventListener('click', function (e) {
      e.stopPropagation();
      toggleTray();
    });

    left.appendChild(trayBtn);
    left.appendChild(trayModeTag);

    var pill = $('stTpill');
    if (pill) left.appendChild(pill);

    var send = wrap.querySelector('.send');
    wrap.insertBefore(left, send || null);

    /* 悬浮创作抽屉（位于输入台正上方） */
    tray = document.createElement('div');
    tray.className = 'm-cmp-tray';
    tray.id = 'mCmpTray';
    tray.setAttribute('role', 'dialog');
    tray.setAttribute('aria-label', '创作参数与技能');
    tray.innerHTML =
      '<div class="m-tray-sec">' +
        '<div class="m-tray-h"><span>本轮模式</span><button type="button" class="m-tray-scope" id="mTrayScope">未绑定章节</button></div>' +
        '<div class="m-seg" id="mModeSeg" role="group" aria-label="本轮写作模式">' +
          '<button type="button" data-m-mode="auto">自动识别</button>' +
          '<button type="button" data-m-mode="draft">写正文</button>' +
          '<button type="button" data-m-mode="discussion">讨论</button>' +
        '</div>' +
      '</div>' +
      '<div class="m-tray-sec" id="mSkillsSec">' +
        '<div class="m-tray-h"><span>写作技能</span><small>轻点开关</small></div>' +
        '<div class="m-skills-slot" id="mSkillsSlot"></div>' +
      '</div>' +
      '<div class="m-tray-sec">' +
        '<div class="m-tray-h"><span>快捷辅助</span></div>' +
        '<div class="m-quick-row">' +
          '<button type="button" class="m-quick-btn" data-q="twsBtnPrompts">' + svg('prompt') + '<span>指令库</span></button>' +
          '<button type="button" class="m-quick-btn" data-q="twsBtnTpl">' + svg('tpl') + '<span>写作模板</span></button>' +
        '</div>' +
      '</div>';

    /* 把真正的 #skillChips 移入抽屉，保留全部原事件监听 */
    var chips = $('skillChips');
    var slot = tray.querySelector('#mSkillsSlot');
    if (chips && slot) slot.appendChild(chips);

    comp.appendChild(tray);

    trayBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      toggleTray();
    });
    tray.addEventListener('click', function (e) {
      e.stopPropagation();
      var modeBtn = e.target.closest('[data-m-mode]');
      if (modeBtn) {
        var real = document.querySelector('#writingModePicker [data-writing-mode="' + modeBtn.dataset.mMode + '"]');
        if (real) real.click();
        syncComposerState();
        return;
      }
      if (e.target.closest('#mTrayScope')) {
        closeTray();
        var ch = $('twsChapterChip');
        if (ch) ch.click();
        return;
      }
      var qBtn = e.target.closest('[data-q]');
      if (qBtn) {
        var target = $(qBtn.dataset.q);
        closeTray();
        if (target) target.click();
      }
    });

    /* 输入有内容时高亮发送键，无内容时隐藏 0 字 */
    var ta = $('input');
    function syncInputFill() {
      var has = !!(ta && ta.value.trim());
      comp.classList.toggle('has-text', has);
    }
    if (ta) {
      ta.addEventListener('input', syncInputFill);
      syncInputFill();
    }

    /* 监听技能与写作模式变化，实时更新角标和状态 */
    var observer = new MutationObserver(syncComposerState);
    if (chips) observer.observe(chips, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    var picker = $('writingModePicker');
    if (picker) observer.observe(picker, { subtree: true, attributes: true, attributeFilter: ['aria-pressed'], characterData: true });
    var scope = $('writingScope');
    if (scope) observer.observe(scope, { childList: true, characterData: true, subtree: true });

    syncComposerState();
  }

  function currentWritingMode() {
    var pressed = document.querySelector('#writingModePicker [data-writing-mode][aria-pressed="true"]');
    return pressed ? pressed.dataset.writingMode : 'auto';
  }

  function syncComposerState() {
    if (!tray) return;
    var mode = currentWritingMode();
    tray.querySelectorAll('[data-m-mode]').forEach(function (b) {
      b.classList.toggle('on', b.dataset.mMode === mode);
    });
    if (trayModeTag) {
      var shortLabel = MODE_SHORT[mode] || '';
      trayModeTag.hidden = !shortLabel;
      trayModeTag.textContent = shortLabel;
    }
    var realScope = $('writingScope'), trayScope = $('mTrayScope');
    if (realScope && trayScope) {
      trayScope.textContent = realScope.textContent.trim() || '未绑定章节';
    }
    var onCount = document.querySelectorAll('#skillChips .chip.on').length;
    if (trayBadge) {
      if (onCount > 0) {
        trayBadge.hidden = false;
        trayBadge.textContent = String(onCount);
      } else {
        trayBadge.hidden = true;
      }
    }
    var promptsBtn = tray.querySelector('[data-q="twsBtnPrompts"]');
    var tplBtn = tray.querySelector('[data-q="twsBtnTpl"]');
    if (promptsBtn) promptsBtn.hidden = !$('twsBtnPrompts');
    if (tplBtn) tplBtn.hidden = !$('twsBtnTpl');
  }

  function toggleTray() {
    if (!tray) return;
    if (tray.classList.contains('open')) closeTray();
    else { closeToolsPop(); closeSheet(); openTray(); }
  }
  function openTray() {
    if (!tray) return;
    syncComposerState();
    tray.classList.add('open');
    if (trayBtn) {
      trayBtn.classList.add('open');
      trayBtn.setAttribute('aria-expanded', 'true');
    }
  }
  function closeTray() {
    if (!tray || !tray.classList.contains('open')) return;
    tray.classList.remove('open');
    if (trayBtn) {
      trayBtn.classList.remove('open');
      trayBtn.setAttribute('aria-expanded', 'false');
    }
  }

  /* ---------- 5. 尺寸联动（兼容 iOS + 安卓软键盘与旧版 WebView 视口高度） ---------- */
  function measure() {
    var head = $('stHead'), comp = document.querySelector('#v-chat .composer'), stage = $('stage');
    /* --vvh / --kb / .kb-open 统一由 mobile.html 内联的「视口 v3」脚本维护：
       键盘弹出时锁定布局高度、用 --kb 让 .stage 让出键盘空间。
       这里不能再把 --vvh 写成 visualViewport.height，否则键盘高度会被扣两次
       （body 先缩成键盘以上高度，.stage 再 bottom:--kb），对话区和输入框被压没。 */
    function syncViewport() {
      if (typeof window.syncViewport === 'function') { window.syncViewport(); return; }
      if (root.classList.contains('kb-open')) return;
      var vv = window.visualViewport;
      var h = vv && vv.height ? Math.round(vv.height) : window.innerHeight;
      if (h > 200) root.style.setProperty('--vvh', h + 'px');
    }
    function upd() {
      syncViewport();
      if (head) {
        var h = head.offsetParent ? head.offsetTop + head.offsetHeight : parseFloat(getComputedStyle(stage).paddingTop) || 0;
        root.style.setProperty('--st-head', h + 'px');
      }
      if (comp) root.style.setProperty('--m-comp', comp.offsetHeight + 'px');
    }
    if (window.ResizeObserver) {
      var ro = new ResizeObserver(upd);
      if (head) ro.observe(head);
      if (comp) ro.observe(comp);
    }
    window.addEventListener('resize', upd);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', upd);
    }
    window.__mMeasure = function () { requestAnimationFrame(upd); };
    upd();
  }

  /* ---------- 6. 手机键盘：回车换行 ---------- */
  function enterKey() {
    var ta = $('input'); if (!ta) return;
    ta.setAttribute('enterkeyhint', 'enter');
    document.addEventListener('keydown', function (e) {
      if (e.target !== ta || e.key !== 'Enter' || e.isComposing) return;
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault(); e.stopPropagation();
        var s = $('sendBtn'); if (s) s.click();
        return;
      }
      e.stopPropagation();
    }, true);
    ta.dispatchEvent(new Event('input'));
  }

  /* ---------- 7. 书稿：目录 / 正文两屏 ---------- */
  function setBook(mode) {
    root.dataset.mBook = mode;
    var ed = $('twsEditor'); if (mode === 'edit' && ed) ed.scrollTop = 0;
  }
  function bookFlow() {
    var book = document.querySelector('#v-book .tws-book'), tree = $('twsTree');
    if (!book || !tree) return;
    var back = document.createElement('button');
    back.type = 'button'; back.className = 'm-book-back';
    back.innerHTML = svg('back') + '<span>目录</span>';
    back.addEventListener('click', function () { setBook('tree'); });
    book.insertBefore(back, book.firstChild);
    tree.addEventListener('click', function (e) {
      if (e.target.closest('.tws-ch') && !e.target.closest('button')) setTimeout(function () { setBook('edit'); }, 30);
    });
    bar.querySelector('[data-tab="v-book"]').addEventListener('click', function () {
      if (currentView() === 'v-book') setBook('tree');
    }, true);
    setBook('tree');
  }

  /* ---------- 8. 键盘与全局收起 ---------- */
  function keyboard() {
    var EDIT = 'textarea, input[type="text"], input[type="search"], input:not([type]), [contenteditable="true"]';
    document.addEventListener('focusin', function (e) {
      if (e.target.matches(EDIT)) {
        closeToolsPop();
        closeTray();
        root.classList.add('m-typing');
      }
    });
    document.addEventListener('focusout', function () {
      setTimeout(function () {
        var a = document.activeElement;
        if (!a || !a.matches(EDIT)) root.classList.remove('m-typing');
      }, 80);
    });
  }

  var compatRaf = 0, pzObserved = false;
  function syncCompatFlags() {
    compatRaf = 0;
    var pz = $('pzStage');
    if (pz && !pzObserved) {
      pzObserved = true;
      new MutationObserver(scheduleCompatSync).observe(pz, { attributes: true, attributeFilter: ['class'] });
    }
    root.classList.toggle('m-pz-on', !!(pz && pz.classList.contains('on')));
    var chat = $('chat');
    root.classList.toggle('m-chat-empty', !!(chat && chat.querySelector(':scope > .empty')));
  }
  function scheduleCompatSync() {
    if (compatRaf) return;
    compatRaf = requestAnimationFrame(syncCompatFlags);
  }

  function handleAndroidBack() {
    var ac = $('acLayer');
    if (ac && ac.classList.contains('on')) {
      var ax = ac.querySelector('.ac-x');
      if (ax) ax.click();
      return true;
    }
    var openModal = document.querySelector('.tws-modal-wrap.on, .sheet.show');
    if (openModal) {
      var closeBtn = openModal.querySelector('[data-close], .tws-x, .sheet-close, .btn-close');
      if (closeBtn) closeBtn.click();
      else document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      return true;
    }
    var tp = $('stTp');
    if (tp && tp.classList.contains('open')) {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      return true;
    }
    if (toolsPop && toolsPop.classList.contains('open')) { closeToolsPop(); return true; }
    if (tray && tray.classList.contains('open')) { closeTray(); return true; }
    if (sheet && sheet.classList.contains('open')) { closeSheet(); return true; }
    var drawer = $('drawer');
    if (drawer && drawer.classList.contains('show')) {
      var dc = $('btnDrawerClose');
      if (dc) dc.click();
      return true;
    }
    var pz = $('pzStage');
    if (pz && pz.classList.contains('on')) {
      var pb = pz.querySelector('.pz-back, [data-close]');
      if (pb) pb.click();
      return true;
    }
    if (currentView() === 'v-book' && root.dataset.mBook === 'edit') {
      setBook('tree');
      return true;
    }
    if (currentView() !== 'v-chat') {
      go('v-chat');
      return true;
    }
    return false;
  }

  function bindGlobalClose() {
    document.addEventListener('click', function () {
      closeToolsPop();
      closeTray();
    });
    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeAllOverlays();
    });
    new MutationObserver(syncToolsPop).observe(root, { attributes: true, attributeFilter: ['class'] });
    window.__TWS_ANDROID_BACK__ = handleAndroidBack;
  }

  function watchViews() {
    var stage = $('stage'); if (!stage) return;
    new MutationObserver(function () { syncActive(); scheduleCompatSync(); }).observe(stage, { subtree: true, attributes: true, attributeFilter: ['class'] });
    var chat = $('chat');
    if (chat) new MutationObserver(scheduleCompatSync).observe(chat, { childList: true });
    new MutationObserver(scheduleCompatSync).observe(document.body, { childList: true });
    var pz = $('pzStage');
    if (pz) new MutationObserver(scheduleCompatSync).observe(pz, { attributes: true, attributeFilter: ['class'] });
    syncCompatFlags();
  }

  function init() {
    if (built) return true;
    if (!document.querySelector('.rail .st-opus') || !$('stHead') || !$('stMargin') || !$('railDef')) return false;
    built = true;
    root.classList.add('m-ready');
    buildSheet();
    buildBar();
    buildHeader();
    buildComposer();
    measure();
    enterKey();
    bookFlow();
    keyboard();
    bindGlobalClose();
    watchViews();
    syncActive();
    /* 等待延迟挂载的按钮（命运塔罗/指令库）就位后同步一次 */
    setTimeout(function () { syncToolsPop(); syncComposerState(); }, 600);
    return true;
  }

  var tries = 0;
  (function wait() {
    if (init()) return;
    if (++tries < 200) setTimeout(wait, 50);
  })();
})();
