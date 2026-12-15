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
  var MOBILE_VERSION = 'Beta V4.2.0';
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
    poster: '<rect x="4" y="3.5" width="16" height="17" rx="2.5"/><path d="M8 9h8M8 13h5M8 16.5h8"/>',
    backup: '<path d="M12 4v11M8 11l4 4 4-4"/><path d="M5 19h14"/>',
    sliders: '<path d="M4 7h10M18 7h2M4 12h4M12 12h8M4 17h8M16 17h4"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="14" cy="17" r="2"/>',
    prompt: '<path d="M5 7h14M5 12h10M5 17h7"/>',
    tpl: '<rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M4 10h16M10 10v10"/>',
    user: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c.8-3.8 3.5-5.8 7-5.8s6.2 2 7 5.8"/>',
    sysAuto: '<rect x="3" y="4" width="18" height="12.5" rx="2.2"/><path d="M8.5 20h7M12 16.5V20"/><circle cx="12" cy="10.25" r="3.1"/><path d="M12 7.15a3.1 3.1 0 0 1 0 6.2z" fill="currentColor" stroke="none"/>',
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
    var run = function () {
      if (window.showView) window.showView(id);
      syncActive();
    };
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduce && typeof document.startViewTransition === 'function') {
      try { document.startViewTransition(run); return; } catch (_) {}
    }
    run();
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
        if (el.id === 'railDef' || el.id === 'railBook' || el.id === 'railThreads' || el.id === 'railSoon' || el.dataset.go === 'v-chat') return;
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
      if (!$('mBackupTile')) {
        var bkTile = document.createElement('button');
        bkTile.type = 'button';
        bkTile.id = 'mBackupTile';
        bkTile.className = 'rail-btn';
        bkTile.innerHTML = svg('backup') + '<span>全书备份</span>';
        bkTile.addEventListener('click', function () {
          closeSheet();
          if (window.TWS && window.TWS.backup && window.TWS.backup.exportBackup) window.TWS.backup.exportBackup();
          else go('v-cfg');
        });
        grid.insertBefore(bkTile, grid.children[2] || null);
      }
      var opus = rail.querySelector('.st-opus');
      if (opus) rail.insertBefore(grid, opus.nextSibling);
      else rail.insertBefore(grid, rail.firstChild);

      var foot = rail.querySelector('.st-foot');
      var thBtn = $('btnTheme');
      if (foot && thBtn && !$('mThemeAuto')) {
        var pair = document.createElement('div');
        pair.className = 'm-theme-pair';
        foot.insertBefore(pair, thBtn);
        pair.appendChild(thBtn);
        var autoBtn = document.createElement('button');
        autoBtn.type = 'button';
        autoBtn.id = 'mThemeAuto';
        autoBtn.className = 'm-theme-auto';
        autoBtn.title = '跟随系统昼夜';
        autoBtn.setAttribute('aria-label', '跟随系统昼夜');
        autoBtn.innerHTML = svg('sysAuto') + '<span>跟随系统</span>';
        autoBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          var isAuto = (root.getAttribute('data-theme-mode') || localStorage.getItem('endfield_theme_v2')) === 'auto';
          var target = isAuto ? (root.dataset.theme === 'dark' ? 'dark' : 'light') : 'auto';
          var segBtn = document.querySelector('#themeSeg button[data-t="' + target + '"]');
          if (segBtn) segBtn.click();
          syncThemeAutoBtn();
        });
        pair.appendChild(autoBtn);
        syncThemeAutoBtn();
      }

      body.appendChild(rail);
    }

    function syncThemeAutoBtn() {
      var ba = $('mThemeAuto');
      if (!ba) return;
      var mode = root.getAttribute('data-theme-mode') || localStorage.getItem('endfield_theme_v2') || 'auto';
      var isAuto = mode === 'auto';
      ba.classList.toggle('on', isAuto);
      ba.setAttribute('aria-pressed', String(isAuto));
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

    if (!$('mStorageCard')) {
      var stCard = document.createElement('div');
      stCard.id = 'mStorageCard';
      stCard.className = 'm-storage-card';
      stCard.innerHTML =
        '<div class="m-storage-top"><b>本机存储水位</b><span class="m-storage-stat" id="mStorageStat">计算中…</span></div>' +
        '<div class="m-storage-bar"><i id="mStorageFill"></i></div>' +
        '<div class="m-storage-foot"><span id="mStorageHint">书稿默认保存在本机，满 75% 将自动预警</span>' +
        '<button type="button" class="m-storage-bk" id="mStorageBk">立即备份</button></div>';
      stCard.querySelector('#mStorageBk').addEventListener('click', function (e) {
        e.stopPropagation();
        closeSheet();
        if (window.TWS && window.TWS.backup && window.TWS.backup.exportBackup) window.TWS.backup.exportBackup();
        else go('v-cfg');
      });
      body.appendChild(stCard);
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
      h.innerHTML = '<span>今日创作 <span class="lat">Hodie</span></span>' +
        '<button type="button" id="mPosterBtn" class="m-poster-trigger">' + svg('poster') + '<span>生成战报</span></button>';
      h.querySelector('#mPosterBtn').addEventListener('click', function (e) {
        e.stopPropagation();
        openPosterModal();
      });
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

    if (!$('mTrustCard')) {
      var trust = document.createElement('div');
      trust.id = 'mTrustCard';
      trust.className = 'm-trust-card';
      trust.innerHTML =
        '<p><strong>隐私与数据说明</strong>：书稿默认仅保存在本机，无需登录即可离线写作；API Key 仅直连你配置的模型接口，账号云备份须主动开启。</p>' +
        '<div class="m-trust-links">' +
          '<a href="https://github.com/TheshyOcean/to-writing-studio/issues" target="_blank" rel="noopener">反馈建议 · GitHub Issues ↗</a>' +
          '<button type="button" class="m-storage-bk" id="mAccentToggle">切换朱砂风</button>' +
        '</div>';
      trust.querySelector('#mAccentToggle').addEventListener('click', function (e) {
        e.stopPropagation();
        var next = (localStorage.getItem('tws_m_accent') || 'violet') === 'cinnabar' ? 'violet' : 'cinnabar';
        localStorage.setItem('tws_m_accent', next);
        applyReadPrefs();
      });
      body.appendChild(trust);
    }

    body.addEventListener('click', function (e) {
      var b = e.target.closest('.rail-btn, [data-go], #studioNew, #stBook, #stModel, .st-home[data-inapp-home="1"]');
      if (!b || b.id === 'railSoon') return;
      setTimeout(closeSheet, 60);
      setTimeout(syncActive, 120);
    });

    dragToClose(sheet, body);
    document.body.appendChild(scrim);
    document.body.appendChild(sheet);
  }

  function refreshStorageCard() {
    var card = $('mStorageCard'); if (!card) return;
    var totalBytes = 0;
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        var v = localStorage.getItem(k) || '';
        totalBytes += (k.length + v.length) * 2;
      }
    } catch (_) {}
    var limitMb = 5.0;
    var usedMb = totalBytes / (1024 * 1024);
    var pct = Math.min(100, Math.round((usedMb / limitMb) * 100));
    var level = pct >= 80 ? 'danger' : (pct >= 65 ? 'warn' : 'ok');
    var label = level === 'danger' ? '告急 · 请备份' : (level === 'warn' ? '偏高' : '健康');
    card.classList.toggle('warn', level === 'warn');
    card.classList.toggle('danger', level === 'danger');
    var st = $('mStorageStat'), fl = $('mStorageFill'), ht = $('mStorageHint');
    if (st) st.textContent = usedMb.toFixed(2) + ' / 5.0 MB · ' + label;
    if (fl) fl.style.width = Math.max(4, pct) + '%';
    if (ht) ht.textContent = level === 'danger' ? '接近浏览器本地容量上限，建议立即导出全书备份' : '书稿默认保存在本机，满 75% 将自动提醒备份';
  }

  function installSaveGuard() {
    var D = window.TWS && window.TWS.data;
    if (!D || !D.save || D.__mSaveGuarded) return;
    D.__mSaveGuarded = true;
    var origSave = D.save;
    D.save = function () {
      var ok = origSave.apply(this, arguments);
      if (ok === false) showSaveAlert();
      return ok;
    };
  }

  function showSaveAlert() {
    if ($('mSaveAlert')) return;
    var el = document.createElement('div');
    el.id = 'mSaveAlert';
    el.className = 'm-save-alert';
    el.setAttribute('role', 'alert');
    el.innerHTML = '<span>本机存储已满，刚才的修改未保存，请立即导出备份！</span><button type="button">立即导出</button>';
    el.querySelector('button').addEventListener('click', function () {
      el.remove();
      if (window.TWS && window.TWS.backup && window.TWS.backup.exportBackup) window.TWS.backup.exportBackup();
    });
    document.body.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.remove(); }, 10000);
  }

  function openSheet() {
    refreshStorageCard();
    var ba = $('mThemeAuto');
    if (ba) {
      var mode = root.getAttribute('data-theme-mode') || localStorage.getItem('endfield_theme_v2') || 'auto';
      ba.classList.toggle('on', mode === 'auto');
      ba.setAttribute('aria-pressed', String(mode === 'auto'));
    }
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
      '<div class="m-pop-title">创作模块 <span class="lat">Modus</span></div>' +
      '<div class="m-track-seg" id="mTrackSeg" role="group" aria-label="切换三大创作模块">' +
        '<button type="button" data-m-track="pro" aria-pressed="false">专业作家</button>' +
        '<button type="button" data-m-track="novel" aria-pressed="false">个人小说</button>' +
        '<button type="button" data-m-track="thesis" aria-pressed="false">学生论文</button>' +
      '</div>' +
      '<div class="m-pop-title m-pop-title-sub">创作工具 <span class="lat">Instrumenta</span></div>' +
      '<div class="m-tools-grid">' +
        '<button type="button" class="m-tool-tile" data-proxy="fnDiceBtn">' +
          '<img class="m-tile-img" src="logo/feature-arcana.png" alt="" aria-hidden="true" width="24" height="24">' +
          '<span><b>命运塔罗</b><small>随机灵感抽签</small></span>' +
        '</button>' +
        '<button type="button" class="m-tool-tile" data-proxy="fnRuBtn">' +
          '<img class="m-tile-img" src="logo/feature-persona.png" alt="" aria-hidden="true" width="24" height="24">' +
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
      var trBtn = e.target.closest('[data-m-track]');
      if (trBtn) {
        var nextTrack = trBtn.getAttribute('data-m-track');
        if (window.__TWS_HOME__ && typeof window.__TWS_HOME__.setTrack === 'function') {
          window.__TWS_HOME__.setTrack(nextTrack, { toast: true });
        }
        syncToolsPop();
        return;
      }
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
    var curTrack = root.dataset.twsTrack || 'novel';
    toolsPop.querySelectorAll('[data-m-track]').forEach(function (b) {
      var on = b.getAttribute('data-m-track') === curTrack;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    });
    var diceTile = toolsPop.querySelector('[data-proxy="fnDiceBtn"]');
    var ruTile = toolsPop.querySelector('[data-proxy="fnRuBtn"]');
    if (diceTile) diceTile.hidden = !$('fnDiceBtn') || curTrack === 'thesis';
    if (ruTile) ruTile.hidden = !$('fnRuBtn') || curTrack === 'thesis';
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
    trayBtn.title = '写作模式与快捷模板';
    trayBtn.setAttribute('aria-label', '展开创作工具');
    trayBtn.setAttribute('aria-expanded', 'false');
    trayBtn.innerHTML = svg('plus');
    trayBadge = null;

    trayModeTag = document.createElement('button');
    trayModeTag.type = 'button'; trayModeTag.className = 'm-mode-pill';
    trayModeTag.hidden = true;
    trayModeTag.addEventListener('click', function (e) {
      e.stopPropagation();
      toggleTray();
    });

    left.appendChild(trayBtn);
    /* 将已收纳为单一「技能」图标的 #skillChips 直接放进手机输入台工具条，一键展开且无焦虑气泡 */
    var chips = $('skillChips');
    if (chips) left.appendChild(chips);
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
    tray.setAttribute('aria-label', '创作参数与辅助');
    tray.innerHTML =
      '<div class="m-tray-sec">' +
        '<div class="m-tray-h"><span>本轮模式</span><button type="button" class="m-tray-scope" id="mTrayScope">未绑定章节</button></div>' +
        '<div class="m-seg" id="mModeSeg" role="group" aria-label="本轮写作模式">' +
          '<button type="button" data-m-mode="auto">自动识别</button>' +
          '<button type="button" data-m-mode="draft">写正文</button>' +
          '<button type="button" data-m-mode="discussion">讨论</button>' +
        '</div>' +
      '</div>' +
      '<div class="m-tray-sec">' +
        '<div class="m-tray-h"><span>快捷辅助</span></div>' +
        '<div class="m-quick-row">' +
          '<button type="button" class="m-quick-btn" data-q="twsBtnPrompts">' + svg('prompt') + '<span>指令库</span></button>' +
          '<button type="button" class="m-quick-btn" data-q="twsBtnTpl">' + svg('tpl') + '<span>写作模板</span></button>' +
        '</div>' +
      '</div>';

    comp.appendChild(tray);
    window.__TWS_CLOSE_TRAY__ = closeTray;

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
    /* 移除数字角标气泡，避免引入视觉焦虑 */
    if (trayBadge) trayBadge.hidden = true;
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

  /* ---------- 7. 书稿：目录 / 正文两屏 + Aa 排版弹窗 + 悬浮标点条 ---------- */
  var readPop, punctBar, punctTarget = null, posterModal, posterTheme = 'night', posterUrl = '';

  function closeReadPop() {
    if (readPop) readPop.classList.remove('open');
  }

  function applyReadPrefs() {
    var fs = parseInt(localStorage.getItem('tws_m_fs') || '17', 10);
    var lh = parseFloat(localStorage.getItem('tws_m_lh') || '1.72');
    var accent = localStorage.getItem('tws_m_accent') || 'violet';
    fs = Math.max(15, Math.min(22, isFinite(fs) ? fs : 17));
    lh = Math.max(1.55, Math.min(2.2, isFinite(lh) ? lh : 1.72));
    root.style.setProperty('--m-ed-fs', (fs / 16) + 'rem');
    root.style.setProperty('--m-ed-lh', String(lh));
    if (accent === 'cinnabar') root.dataset.mAccent = 'cinnabar';
    else root.removeAttribute('data-m-accent');
    var tog = $('mAccentToggle');
    if (tog) tog.textContent = accent === 'cinnabar' ? '切回堇紫风' : '切换朱砂风';
    if (readPop) {
      var v = readPop.querySelector('#mReadFsVal');
      if (v) v.textContent = fs + 'px';
      readPop.querySelectorAll('[data-mlh]').forEach(function (b) {
        b.classList.toggle('on', Math.abs(parseFloat(b.dataset.mlh) - lh) < 0.04);
      });
      readPop.querySelectorAll('[data-maccent]').forEach(function (b) {
        b.classList.toggle('on', b.dataset.maccent === accent);
      });
      var isDark = root.dataset.theme !== 'light';
      var curNight = localStorage.getItem('tws_night') || 'ink';
      readPop.querySelectorAll('[data-mpal]').forEach(function (b) {
        var pal = b.dataset.mpal;
        b.classList.toggle('on', pal === 'light' ? !isDark : (isDark && curNight === pal));
      });
    }
  }

  function buildReadPop() {
    if ($('mReadPop')) { readPop = $('mReadPop'); return; }
    readPop = document.createElement('div');
    readPop.id = 'mReadPop';
    readPop.className = 'm-read-pop';
    readPop.setAttribute('role', 'dialog');
    readPop.setAttribute('aria-label', '阅读与排版设置');
    readPop.innerHTML =
      '<div class="m-rp-row"><span class="m-rp-lbl">字号</span>' +
        '<div class="m-rp-seg"><button type="button" data-mfs="-1">A-</button><span class="m-rp-val" id="mReadFsVal">17px</span><button type="button" data-mfs="1">A+</button></div></div>' +
      '<div class="m-rp-row"><span class="m-rp-lbl">行距</span>' +
        '<div class="m-rp-seg"><button type="button" data-mlh="1.6">紧凑</button><button type="button" data-mlh="1.72">推荐</button><button type="button" data-mlh="1.95">宽松</button></div></div>' +
      '<div class="m-rp-row"><span class="m-rp-lbl">风格</span>' +
        '<div class="m-rp-seg"><button type="button" data-maccent="violet">堇紫书斋</button><button type="button" data-maccent="cinnabar">纸墨朱砂</button></div></div>' +
      '<div class="m-rp-row"><span class="m-rp-lbl">配色</span>' +
        '<div class="m-rp-pal">' +
          '<button type="button" data-mpal="light"><i style="background:#f5f0e6"></i>昼读</button>' +
          '<button type="button" data-mpal="ink"><i style="background:#1b1a1f"></i>墨夜</button>' +
          '<button type="button" data-mpal="lapis"><i style="background:#141a2c"></i>青金</button>' +
          '<button type="button" data-mpal="candle"><i style="background:#1f1a15"></i>烛照</button>' +
          '<button type="button" data-mpal="violet"><i style="background:#211b33"></i>堇夜</button>' +
        '</div></div>';
    readPop.addEventListener('click', function (e) {
      e.stopPropagation();
      var fsBtn = e.target.closest('[data-mfs]');
      if (fsBtn) {
        var cur = parseInt(localStorage.getItem('tws_m_fs') || '17', 10) || 17;
        var next = Math.max(15, Math.min(22, cur + parseInt(fsBtn.dataset.mfs, 10)));
        localStorage.setItem('tws_m_fs', String(next));
        applyReadPrefs();
        return;
      }
      var lhBtn = e.target.closest('[data-mlh]');
      if (lhBtn) {
        localStorage.setItem('tws_m_lh', lhBtn.dataset.mlh);
        applyReadPrefs();
        return;
      }
      var acBtn = e.target.closest('[data-maccent]');
      if (acBtn) {
        localStorage.setItem('tws_m_accent', acBtn.dataset.maccent);
        applyReadPrefs();
        return;
      }
      var palBtn = e.target.closest('[data-mpal]');
      if (palBtn) {
        var pal = palBtn.dataset.mpal;
        if (pal === 'light') {
          var lb = document.querySelector('#themeSeg button[data-t="light"]');
          if (lb) lb.click();
          else { root.dataset.theme = 'light'; localStorage.setItem('endfield_theme_v2', 'light'); }
        } else {
          var nb = document.querySelector('#stNight button[data-n="' + pal + '"]');
          if (nb) nb.click();
          else {
            if (pal === 'violet') root.removeAttribute('data-night');
            else root.dataset.night = pal;
            localStorage.setItem('tws_night', pal);
            var db = document.querySelector('#themeSeg button[data-t="dark"]');
            if (db) db.click();
            else { root.dataset.theme = 'dark'; localStorage.setItem('endfield_theme_v2', 'dark'); }
          }
        }
        applyReadPrefs();
      }
    });
    document.body.appendChild(readPop);
    applyReadPrefs();
  }

  function insertPunct(openStr, closeStr) {
    var ta = punctTarget || document.activeElement;
    if (!ta || ta.tagName !== 'TEXTAREA') return;
    var s = ta.selectionStart != null ? ta.selectionStart : ta.value.length;
    var e = ta.selectionEnd != null ? ta.selectionEnd : s;
    var val = ta.value;
    var sel = val.slice(s, e);
    var insert = closeStr ? (openStr + sel + closeStr) : openStr;
    ta.value = val.slice(0, s) + insert + val.slice(e);
    var caret = closeStr ? (sel ? s + insert.length : s + openStr.length) : (s + openStr.length);
    ta.focus();
    try { ta.setSelectionRange(caret, caret); } catch (_) {}
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function buildPunctBar() {
    if ($('mPunctBar')) { punctBar = $('mPunctBar'); return; }
    punctBar = document.createElement('div');
    punctBar.id = 'mPunctBar';
    punctBar.className = 'm-punct-bar';
    punctBar.setAttribute('role', 'toolbar');
    punctBar.setAttribute('aria-label', '中文写作快捷标点');
    var items = [
      ['“ ”', '“', '”'],
      ['「 」', '「', '」'],
      ['——', '——', ''],
      ['……', '……', ''],
      ['（ ）', '（', '）'],
      ['、', '、', ''],
      ['《 》', '《', '》']
    ];
    var sc = document.createElement('div');
    sc.className = 'm-punct-scroll';
    items.forEach(function (it) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = it[0];
      b.addEventListener('mousedown', function (e) { e.preventDefault(); });
      b.addEventListener('touchstart', function (e) { e.preventDefault(); insertPunct(it[1], it[2]); }, { passive: false });
      b.addEventListener('click', function (e) { e.preventDefault(); insertPunct(it[1], it[2]); });
      sc.appendChild(b);
    });
    var undoBtn = document.createElement('button');
    undoBtn.type = 'button';
    undoBtn.textContent = '撤回';
    undoBtn.addEventListener('mousedown', function (e) { e.preventDefault(); });
    undoBtn.addEventListener('click', function (e) {
      e.preventDefault();
      if (punctTarget) { punctTarget.focus(); try { document.execCommand('undo'); } catch (_) {} }
    });
    var doneBtn = document.createElement('button');
    doneBtn.type = 'button';
    doneBtn.className = 'm-punct-done';
    doneBtn.textContent = '收起';
    doneBtn.addEventListener('mousedown', function (e) { e.preventDefault(); });
    doneBtn.addEventListener('click', function () {
      if (punctTarget) punctTarget.blur();
      punctBar.classList.remove('open');
    });
    punctBar.appendChild(sc);
    punctBar.appendChild(undoBtn);
    punctBar.appendChild(doneBtn);
    document.body.appendChild(punctBar);
  }

  function renderPosterDataUrl(themeKey) {
    var cv = document.createElement('canvas');
    cv.width = 1080; cv.height = 1440;
    var ctx = cv.getContext('2d');
    var D = window.TWS && window.TWS.data;
    var proj = D && D.D && D.getProject ? D.getProject(D.D.activeProject) : null;
    var bookTitle = (proj && proj.name) ? '《' + proj.name + '》' : 'To Writing Studio';
    var todayW = D && D.todayWords ? D.todayWords() : 0;
    var goal = (D && D.D && D.D.goal) || 2000;
    var totalW = (D && proj && D.projectWords) ? D.projectWords(proj.id) : todayW;
    var chCount = (D && proj && D.projectChapterCount) ? D.projectChapterCount(proj.id) : 0;
    var pct = Math.min(1, goal > 0 ? todayW / goal : 0);
    var dateStr = new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' });
    var acctName = '';
    try {
      var u = window.TWS && window.TWS.account && window.TWS.account.user && window.TWS.account.user();
      if (u && (u.displayName || u.username)) acctName = u.displayName || u.username;
    } catch (_) {}

    var pal = themeKey === 'day'
      ? { bg1: '#f7f2e8', bg2: '#ebe3d5', glow: 'rgba(130,112,240,0.14)', fg: '#2b2620', sub: '#6f665a', card: 'rgba(255,253,249,0.78)', border: 'rgba(72,60,46,0.14)', ac: '#6d5ce8', ac2: '#d98236' }
      : themeKey === 'gold'
      ? { bg1: '#181410', bg2: '#0f0c09', glow: 'rgba(232,184,96,0.22)', fg: '#faf3e4', sub: '#b7a68a', card: 'rgba(255,235,190,0.06)', border: 'rgba(232,184,96,0.26)', ac: '#e2b25c', ac2: '#f3d28f' }
      : { bg1: '#161422', bg2: '#0e0d15', glow: 'rgba(132,114,245,0.26)', fg: '#f4f0e8', sub: '#9e97b4', card: 'rgba(255,255,255,0.05)', border: 'rgba(168,156,245,0.22)', ac: '#8f7ef7', ac2: '#e29456' };

    var bg = ctx.createLinearGradient(0, 0, 1080, 1440);
    bg.addColorStop(0, pal.bg1); bg.addColorStop(1, pal.bg2);
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 1080, 1440);

    var rad = ctx.createRadialGradient(860, 260, 40, 860, 260, 620);
    rad.addColorStop(0, pal.glow); rad.addColorStop(1, 'transparent');
    ctx.fillStyle = rad; ctx.fillRect(0, 0, 1080, 1440);

    // Outer editorial frame
    ctx.strokeStyle = pal.border; ctx.lineWidth = 2;
    ctx.strokeRect(48, 48, 984, 1344);

    // Top eyebrow
    ctx.fillStyle = pal.ac; ctx.font = '500 28px "EB Garamond", Georgia, serif';
    ctx.fillText('TO WRITING STUDIO · HODIE', 96, 136);
    ctx.fillStyle = pal.sub; ctx.font = '400 26px "TWS Kai", "PingFang SC", sans-serif';
    ctx.fillText(dateStr, 96, 184);

    // Book title
    ctx.fillStyle = pal.fg; ctx.font = '500 58px "TWS Kai", "PingFang SC", sans-serif';
    ctx.fillText(bookTitle.slice(0, 14), 92, 310);
    ctx.fillStyle = pal.sub; ctx.font = '400 28px "TWS Kai", "PingFang SC", sans-serif';
    ctx.fillText('全书累计 ' + totalW.toLocaleString() + ' 字 · ' + chCount + ' 章', 96, 366);

    // Hero card: Today's words
    ctx.fillStyle = pal.card;
    ctx.beginPath(); ctx.roundRect(92, 430, 896, 400, 32); ctx.fill();
    ctx.strokeStyle = pal.border; ctx.stroke();

    ctx.fillStyle = pal.sub; ctx.font = '400 28px "TWS Kai", "PingFang SC", sans-serif';
    ctx.fillText('今日落笔', 140, 506);
    ctx.fillStyle = pal.ac; ctx.font = 'italic 30px "Cormorant Garamond", Georgia, serif';
    ctx.fillText('Scripta Hodierna', 274, 506);

    ctx.fillStyle = pal.fg; ctx.font = '600 132px "EB Garamond", Georgia, serif';
    ctx.fillText(todayW.toLocaleString(), 136, 658);
    ctx.fillStyle = pal.sub; ctx.font = '400 32px "TWS Kai", "PingFang SC", sans-serif';
    ctx.fillText('/ ' + goal.toLocaleString() + ' 字目标（' + Math.round(pct * 100) + '%）', 140, 720);

    // Progress bar
    ctx.fillStyle = pal.border;
    ctx.beginPath(); ctx.roundRect(140, 756, 800, 18, 9); ctx.fill();
    var barGrad = ctx.createLinearGradient(140, 0, 940, 0);
    barGrad.addColorStop(0, pal.ac); barGrad.addColorStop(1, pal.ac2);
    ctx.fillStyle = barGrad;
    ctx.beginPath(); ctx.roundRect(140, 756, Math.max(18, 800 * pct), 18, 9); ctx.fill();

    // Rhythm barcode card (from current chapter paragraphs or 7-day trend)
    ctx.fillStyle = pal.card;
    ctx.beginPath(); ctx.roundRect(92, 872, 896, 270, 32); ctx.fill();
    ctx.strokeStyle = pal.border; ctx.stroke();
    ctx.fillStyle = pal.sub; ctx.font = '400 26px "TWS Kai", "PingFang SC", sans-serif';
    ctx.fillText('笔墨节奏 · Rhythmus', 140, 936);

    var bars = [];
    try {
      var ch = D && D.D && D.getChapter ? D.getChapter(D.D.activeChapter) : null;
      if (ch && ch.content) {
        bars = ch.content.split(/\n+/).map(function (s) { return s.trim(); }).filter(Boolean).slice(0, 22).map(function (p) {
          return { v: p.length, dlg: /^[“「"]/.test(p) };
        });
      }
    } catch (_) {}
    if (!bars.length) {
      bars = [42, 88, 64, 110, 50, 96, 130, 74, 86, 120, 62, 92, 108, 70].map(function (v, idx) { return { v: v, dlg: idx % 3 === 0 }; });
    }
    var maxV = Math.max.apply(null, bars.map(function (b) { return b.v; }).concat([40]));
    var bw = Math.min(28, Math.floor(760 / bars.length) - 8);
    var gap = Math.min(18, Math.max(6, Math.floor((780 - bw * bars.length) / Math.max(1, bars.length - 1))));
    bars.forEach(function (b, idx) {
      var bh = Math.max(18, Math.round((b.v / maxV) * 124));
      var x = 144 + idx * (bw + gap);
      var y = 1104 - bh;
      ctx.fillStyle = b.dlg ? pal.ac : pal.sub;
      ctx.globalAlpha = b.dlg ? 0.92 : 0.45;
      ctx.beginPath(); ctx.roundRect(x, y, bw, bh, Math.min(8, bw / 2)); ctx.fill();
    });
    ctx.globalAlpha = 1;

    // Footer colophon
    ctx.fillStyle = pal.fg; ctx.font = 'italic 36px "Cormorant Garamond", Georgia, serif';
    ctx.fillText('Incipit fabula — 让故事，在此发生。', 96, 1266);
    ctx.fillStyle = pal.sub; ctx.font = '400 24px "TWS Kai", "PingFang SC", sans-serif';
    var verStr = MOBILE_VERSION;
    try { if (window.TWSAndroid && window.TWSAndroid.appVersion) verStr = String(window.TWSAndroid.appVersion() || verStr); } catch (_) {}
    ctx.fillText((acctName ? acctName + ' · ' : '') + 'To Writing Studio ' + verStr, 96, 1326);

    return cv.toDataURL('image/png');
  }

  function closePosterModal() {
    if (posterModal) posterModal.classList.remove('open');
  }

  function refreshPoster() {
    if (!posterModal) return;
    posterUrl = renderPosterDataUrl(posterTheme);
    var img = posterModal.querySelector('#mPosterImg');
    if (img) img.src = posterUrl;
    posterModal.querySelectorAll('[data-ptheme]').forEach(function (b) {
      b.classList.toggle('on', b.dataset.ptheme === posterTheme);
    });
  }

  function openPosterModal() {
    closeSheet();
    if (!$('mPosterModal')) {
      posterModal = document.createElement('div');
      posterModal.id = 'mPosterModal';
      posterModal.className = 'm-poster-modal';
      posterModal.setAttribute('role', 'dialog');
      posterModal.setAttribute('aria-modal', 'true');
      posterModal.innerHTML =
        '<div class="m-poster-card">' +
          '<div class="m-poster-head"><b>今日码字战报</b><button type="button" class="m-poster-x" aria-label="关闭">×</button></div>' +
          '<div class="m-poster-preview"><img id="mPosterImg" alt="今日码字战报预览"></div>' +
          '<div class="m-poster-themes">' +
            '<button type="button" data-ptheme="night">墨夜星云</button>' +
            '<button type="button" data-ptheme="day">昼读宣纸</button>' +
            '<button type="button" data-ptheme="gold">鎏金灵光</button>' +
          '</div>' +
          '<button type="button" class="m-poster-save" id="mPosterSave">保存海报到相册 / 文件</button>' +
        '</div>';
      posterModal.addEventListener('click', function (e) {
        if (e.target === posterModal || e.target.closest('.m-poster-x')) { closePosterModal(); return; }
        var tb = e.target.closest('[data-ptheme]');
        if (tb) { posterTheme = tb.dataset.ptheme; refreshPoster(); return; }
        if (e.target.closest('#mPosterSave') && posterUrl) {
          var fname = 'ToWritingStudio-WritingCard-' + new Date().toISOString().slice(0, 10) + '.png';
          if (window.TWSAndroid && window.TWSAndroid.saveFile) {
            var comma = posterUrl.indexOf(',');
            window.TWSAndroid.saveFile(fname, 'image/png', comma >= 0 ? posterUrl.slice(comma + 1) : '');
          } else {
            var a = document.createElement('a');
            a.href = posterUrl; a.download = fname;
            document.body.appendChild(a); a.click(); a.remove();
          }
        }
      });
      document.body.appendChild(posterModal);
    } else {
      posterModal = $('mPosterModal');
    }
    posterTheme = root.dataset.theme === 'light' ? 'day' : (root.classList.contains('lux') ? 'gold' : 'night');
    refreshPoster();
    posterModal.classList.add('open');
  }

  function setBook(mode) {
    root.dataset.mBook = mode;
    closeReadPop();
    var ed = $('twsEditor'); if (mode === 'edit' && ed) ed.scrollTop = 0;
  }
  function bookFlow() {
    var book = document.querySelector('#v-book .tws-book'), tree = $('twsTree');
    if (!book || !tree) return;
    var topbar = document.createElement('div');
    topbar.className = 'm-book-topbar';
    var back = document.createElement('button');
    back.type = 'button'; back.className = 'm-book-back';
    back.innerHTML = svg('back') + '<span>目录</span>';
    back.addEventListener('click', function () { setBook('tree'); });
    var readBtn = document.createElement('button');
    readBtn.type = 'button'; readBtn.id = 'mReadBtn'; readBtn.className = 'm-read-btn';
    readBtn.textContent = 'Aa';
    readBtn.setAttribute('aria-label', '字号与护眼配色');
    readBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      buildReadPop();
      applyReadPrefs();
      readPop.classList.toggle('open');
    });
    topbar.appendChild(back);
    topbar.appendChild(readBtn);
    book.insertBefore(topbar, book.firstChild);
    buildReadPop();
    buildPunctBar();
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
        closeReadPop();
        root.classList.add('m-typing');
        if (punctBar && e.target.tagName === 'TEXTAREA' && e.target.closest('#v-book')) {
          punctTarget = e.target;
          punctBar.classList.add('open');
        }
      }
    });
    document.addEventListener('focusout', function () {
      setTimeout(function () {
        var a = document.activeElement;
        if (!a || !a.matches(EDIT)) root.classList.remove('m-typing');
        if (punctBar && (!a || (!a.closest('#mPunctBar') && (a.tagName !== 'TEXTAREA' || !a.closest('#v-book'))))) {
          punctBar.classList.remove('open');
        }
      }, 90);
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
    if (posterModal && posterModal.classList.contains('open')) { closePosterModal(); return true; }
    if (readPop && readPop.classList.contains('open')) { closeReadPop(); return true; }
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
      closeReadPop();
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
    installSaveGuard();
    refreshStorageCard();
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
