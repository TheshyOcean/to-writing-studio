/* ==========================================================================
   To Writing Studio · Beta V4.3.0 · Phosphor Duotone 高级图标组件库（js/tws-icons.js）
   遵循 ai-design-skills（Phosphor/Solar 风格双色线性图标体系，1.65px 统一笔触 + 15% 主题双色底衬）
   自动升级全界面：三大模块图标、左栏/底栏导航、设置页行图标、操作菜单与顶栏工具图标。
   ========================================================================== */
(function () {
  'use strict';

  var doc = document;

  /* 24x24 统一画幅，包含 .tws-duotone（低透明度语义填充层）与清晰 1.65px 圆角主笔触 */
  var ICONS = {
    /* 三大创作模块专属双色图标 */
    auctor:
      '<path class="tws-duotone" d="M18.6 5.4a2.8 2.8 0 0 0-4 0L6.8 13.2 5.4 18.6l5.4-1.4 7.8-7.8a2.8 2.8 0 0 0 0-4Z"/>' +
      '<path d="M18.6 5.4a2.8 2.8 0 0 0-4 0L6.8 13.2 5.4 18.6l5.4-1.4 7.8-7.8a2.8 2.8 0 0 0 0-4Z"/>' +
      '<path d="M13.2 6.8 17.2 10.8M4 20.5h16"/>',

    fabula:
      '<path class="tws-duotone" d="M4.5 5.5A2.5 2.5 0 0 1 7 3h12.5v16H7a2.5 2.5 0 0 0-2.5 2.5Z"/>' +
      '<path d="M4.5 19.5A2.5 2.5 0 0 1 7 17h12.5M7 3h12.5v18H7a2.5 2.5 0 0 1-2.5-2.5v-13A2.5 2.5 0 0 1 7 3Z"/>' +
      '<path d="M12.5 7.2l.8 1.9 2 .8-2 .8-.8 1.9-.8-1.9-2-.8 2-.8Z"/>',

    thesis:
      '<path class="tws-duotone" d="M12 4.5 2.5 9.2 12 14l9.5-4.8Z"/>' +
      '<path d="M12 4.5 2.5 9.2 12 14l9.5-4.8Z"/>' +
      '<path d="M6 11.4v4.8c0 1.6 2.7 3 6 3s6-1.4 6-3v-4.8"/>' +
      '<path d="M20.5 10v6"/>',

    /* 学生论文专属：认识自己（棱镜明镜）与 典籍论文爬虫分析 */
    self:
      '<circle class="tws-duotone" cx="12" cy="12" r="8.5"/>' +
      '<circle cx="12" cy="12" r="8.5"/>' +
      '<path d="m15.6 8.4-2.1 5.1-5.1 2.1 2.1-5.1Z"/>' +
      '<circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/>',

    scholar:
      '<path class="tws-duotone" d="M4.5 5.5A2 2 0 0 1 6.5 3.5H11a3 3 0 0 1 3 3V19a2.5 2.5 0 0 0-2.5-2.5h-5a2 2 0 0 1-2-2Z"/>' +
      '<path d="M4.5 5.5A2 2 0 0 1 6.5 3.5H11a3 3 0 0 1 3 3V19a2.5 2.5 0 0 0-2.5-2.5h-5a2 2 0 0 1-2-2Z"/>' +
      '<path d="M14 6.5a3 3 0 0 1 3-3h1a1.5 1.5 0 0 1 1.5 1.5V10"/>' +
      '<circle cx="17.5" cy="15.5" r="3"/>' +
      '<path d="m19.7 17.7 2.1 2.1"/>',

    classics:
      '<rect class="tws-duotone" x="5" y="3.5" width="14" height="17" rx="2"/>' +
      '<rect x="5" y="3.5" width="14" height="17" rx="2"/>' +
      '<path d="M9 3.5v17M12.5 8h3.5M12.5 12h3.5M12.5 16h2.2"/>',

    /* 灵感工具：塔罗与入戏 */
    tarot:
      '<rect class="tws-duotone" x="5.5" y="3" width="13" height="18" rx="2.4"/>' +
      '<rect x="5.5" y="3" width="13" height="18" rx="2.4"/>' +
      '<path d="M12 7.5l1.1 2.4 2.4 1.1-2.4 1.1L12 14.5l-1.1-2.4-2.4-1.1 2.4-1.1Z"/>' +
      '<path d="M9 17.5h6"/>',

    persona:
      '<path class="tws-duotone" d="M4.5 6.5c0-.8.7-1.5 1.5-1.5h12c.8 0 1.5.7 1.5 1.5v4.5c0 4.6-3.3 8.2-7.5 9.2-4.2-1-7.5-4.6-7.5-9.2Z"/>' +
      '<path d="M4.5 6.5c0-.8.7-1.5 1.5-1.5h12c.8 0 1.5.7 1.5 1.5v4.5c0 4.6-3.3 8.2-7.5 9.2-4.2-1-7.5-4.6-7.5-9.2Z"/>' +
      '<path d="M8.8 10.2h1.4M13.8 10.2h1.4M9.4 14.2c1.4 1.3 3.8 1.3 5.2 0"/>',

    /* 主导航栏双色图标 */
    chat:
      '<path class="tws-duotone" d="M4.5 6.5A2.5 2.5 0 0 1 7 4h10a2.5 2.5 0 0 1 2.5 2.5v7A2.5 2.5 0 0 1 17 16h-6.2L6 19.5V16H7a2.5 2.5 0 0 1-2.5-2.5Z"/>' +
      '<path d="M4.5 6.5A2.5 2.5 0 0 1 7 4h10a2.5 2.5 0 0 1 2.5 2.5v7A2.5 2.5 0 0 1 17 16h-6.2L6 19.5V16a2.2 2.2 0 0 1-1.5-2.1Z"/>' +
      '<path d="M8.5 9.5h7M8.5 12.5h4.5"/>',

    book:
      '<path class="tws-duotone" d="M6 3.5h8.5L18.5 7.5v13H6Z"/>' +
      '<path d="M6 3.5h8.5L18.5 7.5v13H6Z"/>' +
      '<path d="M14.5 3.5v4h4M9.2 12h5.6M9.2 15.5h5.6"/>',

    lore:
      '<rect class="tws-duotone" x="3.5" y="4.5" width="17" height="15" rx="2.5"/>' +
      '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/>' +
      '<circle cx="9" cy="10" r="1.9"/>' +
      '<path d="M6.3 15.4c.4-1.4 1.3-2.2 2.7-2.2s2.3.8 2.7 2.2M14.2 9.5h3.3M14.2 13h3.3"/>',

    threads:
      '<path class="tws-duotone" d="M6.5 3.5h11v17L12 16.8l-5.5 3.7Z"/>' +
      '<path d="M6.5 3.5h11v17L12 16.8l-5.5 3.7Z"/>' +
      '<path d="M9.5 8.5h5"/>',

    studio:
      '<circle class="tws-duotone" cx="9" cy="9" r="3"/>' +
      '<circle cx="9" cy="9" r="3"/><circle cx="16.5" cy="10.2" r="2.2"/>' +
      '<path d="M4.2 18.8c.7-2.7 2.4-4 4.8-4s4.1 1.3 4.8 4M14.8 15.6c1.8.2 3.3 1.2 4 3.2"/>',

    settings:
      '<circle class="tws-duotone" cx="8.5" cy="7.5" r="2.3"/><circle class="tws-duotone" cx="15.5" cy="16.5" r="2.3"/>' +
      '<path d="M4 7.5h2.2M10.8 7.5H20M4 16.5h9.2M17.8 16.5H20"/>' +
      '<circle cx="8.5" cy="7.5" r="2.3"/><circle cx="15.5" cy="16.5" r="2.3"/>',

    /* 设置页 & 动作面板高级双色图标 */
    pulse:
      '<rect class="tws-duotone" x="3.5" y="4.5" width="17" height="15" rx="3"/>' +
      '<path d="M3.5 12h3.8l2-4.8 3.2 9.2 2.2-4.4h5.8"/>',

    swap:
      '<circle class="tws-duotone" cx="12" cy="12" r="8.5"/>' +
      '<path d="M7.5 9.5h9l-2.6-2.6M16.5 14.5h-9l2.6 2.6"/>',

    sync:
      '<rect class="tws-duotone" x="4" y="5" width="16" height="14" rx="2.5"/>' +
      '<path d="M4 9.5h16M8.5 13.5l2 2 5-4.5"/>',

    backup:
      '<path class="tws-duotone" d="M6 17.5h12a3.5 3.5 0 0 0 .5-6.95A5.5 5.5 0 0 0 7.7 8.4 3.8 3.8 0 0 0 6 17.5Z"/>' +
      '<path d="M6 17.5h12a3.5 3.5 0 0 0 .5-6.95A5.5 5.5 0 0 0 7.7 8.4 3.8 3.8 0 0 0 6 17.5Z"/>' +
      '<path d="M12 11v6m-2.5-2.5L12 17l2.5-2.5"/>',

    folderSync:
      '<path class="tws-duotone" d="M3.5 7.5a2 2 0 0 1 2-2h4.2l2 2H18.5a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2Z"/>' +
      '<path d="M3.5 7.5a2 2 0 0 1 2-2h4.2l2 2H18.5a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2Z"/>' +
      '<path d="M9.5 13.5h5m-1.8-1.8 1.8 1.8-1.8 1.8"/>',

    meter:
      '<rect class="tws-duotone" x="4" y="4" width="16" height="16" rx="3"/>' +
      '<path d="M8 15.5v-3.5M12 15.5V8.5M16 15.5v-5.5"/>',

    release:
      '<path class="tws-duotone" d="M12 3.5 14.3 8l5 .7-3.6 3.5.9 5-4.6-2.4-4.6 2.4.9-5-3.6-3.5 5-.7Z"/>' +
      '<path d="M12 3.5 14.3 8l5 .7-3.6 3.5.9 5-4.6-2.4-4.6 2.4.9-5-3.6-3.5 5-.7Z"/>',

    person:
      '<circle class="tws-duotone" cx="12" cy="8.2" r="3.4"/>' +
      '<circle cx="12" cy="8.2" r="3.4"/>' +
      '<path d="M5.5 19.5c.8-3.6 3.1-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/>',

    regen:
      '<path class="tws-duotone" d="M19.2 12a7.2 7.2 0 1 1-2.1-5.1L19.5 9.2"/>' +
      '<path d="M19.2 12a7.2 7.2 0 1 1-2.1-5.1L19.5 9.2M19.5 4.8v4.4h-4.4"/>',

    undo:
      '<path d="M8.5 7.5 4.5 11.5l4 4"/><path d="M4.5 11.5h9a5.5 5.5 0 0 1 0 11h-1"/>',

    clear:
      '<circle class="tws-duotone" cx="12" cy="12" r="8"/>' +
      '<path d="M4.8 12a7.2 7.2 0 1 0 2.1-5.1L4.5 9.2M4.5 4.8v4.4h4.4"/>',

    search:
      '<circle class="tws-duotone" cx="11" cy="11" r="6.5"/>' +
      '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.2 4.2"/>',

    template:
      '<rect class="tws-duotone" x="4" y="4" width="6.8" height="6.8" rx="1.6"/>' +
      '<rect x="4" y="4" width="6.8" height="6.8" rx="1.6"/>' +
      '<rect x="13.2" y="4" width="6.8" height="6.8" rx="1.6"/>' +
      '<rect x="4" y="13.2" width="6.8" height="6.8" rx="1.6"/>' +
      '<rect x="13.2" y="13.2" width="6.8" height="6.8" rx="1.6"/>',

    shield:
      '<path class="tws-duotone" d="M12 3.5 5 6.2v5.4c0 4.5 3 7.7 7 8.9 4-1.2 7-4.4 7-8.9V6.2Z"/>' +
      '<path d="M12 3.5 5 6.2v5.4c0 4.5 3 7.7 7 8.9 4-1.2 7-4.4 7-8.9V6.2Z"/>' +
      '<path d="m9.2 12.2 2 2 4-4.2"/>',

    external:
      '<path d="M14 5h5v5M19 5l-8 8"/><path d="M10 6H6.5A1.5 1.5 0 0 0 5 7.5v10A1.5 1.5 0 0 0 6.5 19h10a1.5 1.5 0 0 0 1.5-1.5V14"/>',

    lock:
      '<rect class="tws-duotone" x="5" y="10.5" width="14" height="9.5" rx="2.2"/>' +
      '<rect x="5" y="10.5" width="14" height="9.5" rx="2.2"/>' +
      '<path d="M8.2 10.5V7.8a3.8 3.8 0 0 1 7.6 0v2.7"/>',

    skill:
      '<path class="tws-duotone" d="M12 3.5 14.2 9l5.8 2.2-5.8 2.2L12 19l-2.2-5.6L4 11.2 9.8 9Z"/>' +
      '<path d="M12 3.5 14.2 9l5.8 2.2-5.8 2.2L12 19l-2.2-5.6L4 11.2 9.8 9Z"/>' +
      '<path d="M18.5 4v3M17 5.5h3M5.5 16.5v2.5M4.25 17.75h2.5"/>',

    radar:
      '<circle class="tws-duotone" cx="12" cy="12" r="8.5"/>' +
      '<circle cx="12" cy="12" r="8.5"/>' +
      '<circle cx="12" cy="12" r="4.5"/>' +
      '<path d="M12 12l5.8-5.8"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/>',

    fingerprint:
      '<circle class="tws-duotone" cx="12" cy="12" r="8"/>' +
      '<path d="M7 10.5A5.5 5.5 0 0 1 17 10.5c0 4-.8 6.8-2.2 8.5"/>' +
      '<path d="M9.5 11.5A2.8 2.8 0 0 1 14.5 11.5c0 3.2-.6 5.6-1.8 7.5"/>' +
      '<path d="M12 11.8c0 2.6-.4 4.8-1.4 6.8M5.2 13.2a7.8 7.8 0 0 1-.2-1.7A7 7 0 0 1 19 11.5"/>',

    eyeSplit:
      '<path class="tws-duotone" d="M2.8 12S6.5 6 12 6s9.2 6 9.2 6-3.7 6-9.2 6-9.2-6-9.2-6Z"/>' +
      '<path d="M2.8 12S6.5 6 12 6s9.2 6 9.2 6-3.7 6-9.2 6-9.2-6-9.2-6Z"/>' +
      '<circle cx="12" cy="12" r="2.8"/><path d="M12 4v16"/>'
  };

  function svg(name, cls) {
    var body = ICONS[name] || ICONS.auctor;
    return (
      '<svg class="tws-ph-ico' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        body +
      '</svg>'
    );
  }

  /* 升级全站导航栏（桌面左栏 + 手机底栏）、设置页行图标、操作菜单为双色 Phosphor SVG */
  var NAV_MAP = {
    'v-chat': 'chat',
    'v-book': 'book',
    'v-def': 'lore',
    'v-lore': 'lore',
    'v-threads': 'threads',
    '__soon': 'studio',
    'v-cfg': 'settings'
  };

  var ROW_ICO_MAP = {
    btnTest: 'pulse',
    btnProvider: 'swap',
    btnExport: 'sync',
    btnVersionUpdate: 'release',
    btnBackup: 'backup',
    btnSync: 'folderSync',
    btnUsage: 'meter',
    btnPersona: 'person',
    actRegen: 'regen',
    actUndo: 'undo',
    actClear: 'clear'
  };

  function upgradeIcons() {
    /* 1. 桌面左栏 + 手机底栏导航图标 */
    doc.querySelectorAll('.rail-btn[data-go], .m-bbar button[data-go]').forEach(function (btn) {
      if (btn.getAttribute('data-ph-upgraded') === '1') return;
      var key = NAV_MAP[btn.getAttribute('data-go')];
      if (!key) return;
      var oldSvg = btn.querySelector(':scope > svg');
      if (oldSvg) {
        oldSvg.outerHTML = svg(key, 'tws-nav-ico');
        btn.setAttribute('data-ph-upgraded', '1');
      }
    });

    /* 2. 设置页与操作菜单 .row .ico 升级（替代单字占位符和粗糙符号） */
    Object.keys(ROW_ICO_MAP).forEach(function (id) {
      var target = doc.getElementById(id);
      if (!target) return;
      var row = target.classList.contains('row') ? target : target.closest('.row');
      if (!row) return;
      var ico = row.querySelector(':scope > .ico');
      if (!ico || ico.getAttribute('data-ph-upgraded') === '1') return;
      ico.removeAttribute('data-settings-icon');
      ico.innerHTML = svg(ROW_ICO_MAP[id], 'tws-row-ico');
      ico.classList.add('tws-ph-badge');
      ico.setAttribute('data-ph-upgraded', '1');
    });

    /* 3. 兜底升级带 data-ico 但未映射的设置行 */
    doc.querySelectorAll('.row > .ico[data-ico]:not([data-ph-upgraded])').forEach(function (ico) {
      var k = ico.getAttribute('data-ico');
      var map = { pulse: 'pulse', swap: 'swap', book: 'book', person: 'person', key: 'lock', link: 'sync' };
      var iconKey = map[k];
      if (!iconKey) return;
      ico.removeAttribute('data-settings-icon');
      ico.innerHTML = svg(iconKey, 'tws-row-ico');
      ico.classList.add('tws-ph-badge');
      ico.setAttribute('data-ph-upgraded', '1');
    });
  }

  /* 4. 将输入台零散展开的 #skillChips 统一收纳为一枚高级「技能」图标按钮（无焦虑数字气泡），点击原位展开技能管理弹窗 */
  function openSkillModal() {
    var modalFn = window.TWS && window.TWS.ui && window.TWS.ui.modal;
    var box = doc.getElementById('skillChips');
    if (typeof modalFn !== 'function' || !box) return;
    if (typeof window.__TWS_CLOSE_TRAY__ === 'function') {
      try { window.__TWS_CLOSE_TRAY__(); } catch (e) {}
    }

    function buildRows() {
      var skills = (window.__ENDF__ && window.__ENDF__.S && window.__ENDF__.S.skills) || [];
      if (!skills.length) {
        return '<div class="sk-empty">还没有添加技能，点击下方「新建技能」自定义你的写作指令。</div>';
      }
      return skills.map(function (s, idx) {
        var on = !!s.on;
        var sid = String(s.id || '').replace(/"/g, '&quot;');
        return (
          '<div class="sk-row' + (on ? ' on' : '') + '" data-sk-id="' + sid + '" style="--sk-i:' + idx + '">' +
            '<span class="sk-row-ico">' + svg('skill') + '</span>' +
            '<div class="sk-row-main">' +
              '<b>' + String(s.name || '未命名技能').replace(/</g, '&lt;') + '</b>' +
              '<span>' + String(s.desc || s.prompt || '轻点右侧开关启用或停用此技能').slice(0, 64).replace(/</g, '&lt;') + '</span>' +
            '</div>' +
            '<button type="button" class="tws-btn sm ghost sk-edit-btn" data-sk-edit="' + sid + '">编辑</button>' +
            '<button type="button" class="sk-toggle' + (on ? ' on' : '') + '" data-sk-tog="' + sid + '" role="switch" aria-checked="' + String(on) + '" aria-label="切换技能：' + String(s.name || '').replace(/"/g, '&quot;') + '">' +
              '<span class="sk-switch" aria-hidden="true"><i></i></span>' +
            '</button>' +
          '</div>'
        );
      }).join('');
    }

    var body =
      '<div class="sk-modal-list" id="skModalList">' + buildRows() + '</div>' +
      '<div class="sk-modal-foot">' +
        '<span class="sk-modal-tip">已启用的技能会自动注入本轮创作上下文</span>' +
        '<button type="button" class="tws-btn sm primary" id="skModalNew">' + svg('skill') + '<span>+ 新建技能</span></button>' +
      '</div>';

    var m = modalFn('技能 · Artes', body, { footer: false, focus: false });
    m.el.classList.add('tws-sk-modal');

    var panelEl = m.el.querySelector('.tws-modal');
    if (panelEl) {
      panelEl.addEventListener('click', function (e) {
        var ed = e.target.closest('[data-sk-edit]');
        if (ed) {
          e.stopPropagation();
          var eid = ed.getAttribute('data-sk-edit');
          m.close();
          var editBtn = doc.querySelector('#skillList [data-edit="' + eid + '"]');
          if (editBtn) editBtn.click();
          return;
        }
        var tog = e.target.closest('[data-sk-tog]');
        if (!tog) {
          var rowHit = e.target.closest('.sk-row');
          if (rowHit) tog = rowHit.querySelector('[data-sk-tog]');
        }
        if (tog) {
          e.preventDefault();
          e.stopPropagation();
          var id = tog.getAttribute('data-sk-tog');
          var realChip = box.querySelector('.chip[data-skill="' + id + '"]');
          if (realChip) realChip.click();
          /* realChip.click() 会重绘 #skillChips，因此必须从最新状态或重绘后的节点读取结果 */
          var skills = (window.__ENDF__ && window.__ENDF__.S && window.__ENDF__.S.skills) || [];
          var skObj = skills.filter(function (s) { return String(s.id) === String(id); })[0];
          var freshChip = box.querySelector('.chip[data-skill="' + id + '"]');
          var nextOn = skObj ? !!skObj.on : (freshChip ? freshChip.classList.contains('on') : !tog.classList.contains('on'));
          var row = tog.closest('.sk-row');
          tog.classList.toggle('on', nextOn);
          tog.setAttribute('aria-checked', String(nextOn));
          if (row) row.classList.toggle('on', nextOn);
          syncSkillDock();
          return;
        }
        if (e.target.closest('#skModalNew')) {
          e.stopPropagation();
          m.close();
          var addChip = box.querySelector('[data-skill-new]');
          if (addChip) addChip.click();
        }
      });
    }
  }

  function syncSkillDock() {
    var box = doc.getElementById('skillChips');
    if (!box) return;
    box.classList.add('tws-skill-docked');
    var hasOn = box.querySelectorAll('.chip[data-skill].on').length > 0;
    var btn = doc.getElementById('twsSkillDockBtn');
    if (!btn || btn.parentElement !== box) {
      if (btn) btn.remove();
      btn = doc.createElement('button');
      btn.type = 'button';
      btn.id = 'twsSkillDockBtn';
      btn.className = 'tws-skill-dock-btn';
      btn.setAttribute('aria-label', '技能');
      btn.title = '查看并切换写作技能';
      btn.addEventListener('click', openSkillModal);
      box.insertBefore(btn, box.firstChild);
    }
    if (!btn.querySelector('svg')) {
      btn.innerHTML = svg('skill') + '<span>技能</span>';
    }
    btn.classList.toggle('has-on', hasOn);
    btn.removeAttribute('data-cnt');
  }

  /* 5. 未配置 API 密钥时的明确引导弹窗：不再输出演示案例，直接提示前往配置 API 并平滑聚焦密钥输入框 */
  function requireApiPrompt(opts) {
    if (doc.querySelector('.tws-api-gate')) return;
    if (typeof window.__TWS_CLOSE_TRAY__ === 'function') {
      try { window.__TWS_CLOSE_TRAY__(); } catch (e) {}
    }

    /* 若在输入台内触发，轻柔物理回弹反馈 */
    var comp = doc.querySelector('#v-chat .composer');
    if (comp && (!opts || opts.nudge !== false)) {
      comp.classList.remove('tws-api-nudge');
      void comp.offsetWidth;
      comp.classList.add('tws-api-nudge');
      setTimeout(function () { comp.classList.remove('tws-api-nudge'); }, 460);
    }

    var modalFn = window.TWS && window.TWS.ui && window.TWS.ui.modal;
    if (typeof modalFn !== 'function') {
      var cfgBtn = doc.querySelector('[data-go="v-cfg"]');
      if (cfgBtn) cfgBtn.click();
      if (window.TWS && window.TWS.toast) window.TWS.toast('请前往配置 API');
      return;
    }

    var body =
      '<div class="api-gate-body">' +
        '<div class="api-gate-emblem" aria-hidden="true">' + svg('lock') + '</div>' +
        '<div class="api-gate-eyebrow">API · 引擎尚未连接</div>' +
        '<h3 class="api-gate-title">请前往配置 API</h3>' +
        '<p class="api-gate-desc">填入模型接口地址与 API 密钥后，即可开启真实创作对话；当前输入框中的内容已为你完整保留。</p>' +
        '<div class="api-gate-actions">' +
          '<button type="button" class="tws-btn primary api-gate-go" id="twsApiGateGo">' + svg('settings') + '<span>立即前往配置 API</span></button>' +
          '<button type="button" class="tws-btn ghost api-gate-cancel" id="twsApiGateCancel">稍后再说</button>' +
        '</div>' +
      '</div>';

    var m = modalFn('配置提醒', body, { footer: false, focus: false });
    m.el.classList.add('tws-api-gate');

    var goBtn = m.el.querySelector('#twsApiGateGo');
    var cancelBtn = m.el.querySelector('#twsApiGateCancel');

    if (cancelBtn) {
      cancelBtn.addEventListener('click', function () { m.close(); });
    }
    if (goBtn) {
      goBtn.addEventListener('click', function () {
        m.close();
        var cfgNav = doc.querySelector('[data-go="v-cfg"]');
        if (cfgNav) {
          cfgNav.click();
        } else if (typeof window.showView === 'function') {
          window.showView('v-cfg');
        }
        setTimeout(function () {
          var keyInput = doc.getElementById('apiKey');
          if (!keyInput) return;
          var sec = keyInput.closest('.cfg-sec') || keyInput;
          try { sec.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
          try { keyInput.focus({ preventScroll: true }); } catch (e) { keyInput.focus(); }
          keyInput.classList.remove('tws-api-highlight');
          void keyInput.offsetWidth;
          keyInput.classList.add('tws-api-highlight');
          setTimeout(function () { keyInput.classList.remove('tws-api-highlight'); }, 1800);
        }, 220);
      });
    }
  }

  function boot() {
    upgradeIcons();
    syncSkillDock();
    var raf = 0;
    new MutationObserver(function () {
      if (raf) return;
      raf = requestAnimationFrame(function () {
        raf = 0;
        upgradeIcons();
        syncSkillDock();
      });
    }).observe(doc.body, { childList: true, subtree: true });
  }

  window.TWS = window.TWS || {};
  window.TWS.icons = { svg: svg, upgrade: upgradeIcons, openSkills: openSkillModal, map: ICONS };
  window.TWS.requireApiPrompt = requireApiPrompt;

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
