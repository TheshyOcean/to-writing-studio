/* ==========================================================================
   To Writing Studio · Beta V4.2.0 · 交互与动效引擎（js/tws-motion.js）
   三大核心体验：
   1. 按钮聚光效果（Optical Pointer-Following Spotlight）
   2. 流体按钮高亮滑动设计（Fluid Sliding Highlight Pill，仅 transform/opacity）
   3. 点击按钮原位放大为详情视图，关闭时原路返回（In-Place Origin FLIP Morph）
   ========================================================================== */
(function () {
  'use strict';

  var doc = document;
  var root = doc.documentElement;
  var EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';
  var EASE_CLOSE = 'cubic-bezier(0.32, 0.72, 0, 1)';

  function prefersReduced() {
    try {
      return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) {
      return false;
    }
  }

  function isVisibleRect(r) {
    if (!r || !(r.width >= 4) || !(r.height >= 4)) return false;
    var right = typeof r.right === 'number' ? r.right : (r.left + r.width);
    var bottom = typeof r.bottom === 'number' ? r.bottom : (r.top + r.height);
    return right > 0 && bottom > 0 &&
      r.left < window.innerWidth && r.top < window.innerHeight;
  }

  /* ============================================================
     1. 按钮聚光效果（委托 pointermove，单 rAF 节流，触屏不残留）
     ============================================================ */
  var SPOT_SEL = [
    '.btn', '.mini-btn', '.tws-btn', '.tws-tpl-btn', '.rail-btn', '.studio-new',
    '.st-book', '.st-model', '.st-tpill', '.st-bulb', '.icon-btn', '.st-ibtn',
    '.st-nseg button', '.st-fseg button', '.st-tseg button', '.br-seg button', '.seg button',
    '.tws-tabs button', '.df-tabs button', '.desk-tabs button', '.st-osw button',
    '.m-seg button', '.m-rp-seg button', '.chip', '.row.tap', '.tws-card',
    '.tws-thread', '.dr-item', '.tws-tpl', '.fn-headbtn', '.fn-btn',
    '.hm-track', '.hm-prompt', '.hm-tile', '.hm-cta', '.hm-engine-badge',
    '.sc-item', '.sc-chip', '.sf-opt', '.tws-head-skill-btn', '.tws-track-pill', '.tws-skill-dock-btn',
    '.m-tray-btn', '.send', '.ds-cat-btn', '.ep-card', '.sp-stat'
  ].join(',');

  var activeSpot = null;
  var spotOffTimers = new WeakMap();
  var spotRaf = 0;
  var lastPointer = { target: null, x: 0, y: 0 };

  function clearSpot(el) {
    if (!el) return;
    el.setAttribute('data-tws-spot', 'off');
    var prevT = spotOffTimers.get(el);
    if (prevT) clearTimeout(prevT);
    spotOffTimers.set(el, setTimeout(function () {
      if (el.getAttribute('data-tws-spot') === 'off') {
        el.removeAttribute('data-tws-spot');
      }
    }, 340));
  }

  function flushSpot() {
    spotRaf = 0;
    if (prefersReduced()) {
      if (activeSpot) { clearSpot(activeSpot); activeSpot = null; }
      return;
    }
    var tgt = lastPointer.target;
    var el = tgt && tgt.closest ? tgt.closest(SPOT_SEL) : null;
    if (el && (el.disabled || el.getAttribute('aria-disabled') === 'true')) el = null;

    if (activeSpot && activeSpot !== el) {
      clearSpot(activeSpot);
      activeSpot = null;
    }
    if (!el) return;

    var prevT = spotOffTimers.get(el);
    if (prevT) { clearTimeout(prevT); spotOffTimers.delete(el); }

    var r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return;
    var rx = Math.max(0, Math.min(r.width, lastPointer.x - r.left));
    var ry = Math.max(0, Math.min(r.height, lastPointer.y - r.top));
    el.style.setProperty('--spot-x', rx.toFixed(1) + 'px');
    el.style.setProperty('--spot-y', ry.toFixed(1) + 'px');
    if (el.getAttribute('data-tws-spot') !== 'on') {
      el.setAttribute('data-tws-spot', 'on');
    }
    activeSpot = el;
  }

  doc.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    lastPointer.target = e.target;
    lastPointer.x = e.clientX;
    lastPointer.y = e.clientY;
    if (!spotRaf) spotRaf = requestAnimationFrame(flushSpot);
  }, { passive: true });

  doc.addEventListener('pointerleave', function () {
    if (activeSpot) { clearSpot(activeSpot); activeSpot = null; }
  });

  window.addEventListener('blur', function () {
    if (activeSpot) { clearSpot(activeSpot); activeSpot = null; }
  });

  /* ============================================================
     2. 流体按钮高亮滑动设计（Compositor-Only FLIP Pill + 悬停液态跟随）
     ============================================================ */
  var FLUID_HOST_SEL = [
    '#themeSeg', '#stNight', '#stFontSeg', '#stTrackSeg', '#brMode', '#finSeg', '#flMem',
    '#stOpusSh', '#prSeg', '#mModeSeg', '#twsLoreTabs', '#twsThreadTabs',
    '#dfTabs', '#twsHomeTrackSeg', '#scSourceSeg', '#dsScopeSeg', '.tws-tabs', '.desk-tabs', '.m-rp-seg'
  ].join(',');

  var fluidHosts = new Set();
  var fluidRO = typeof ResizeObserver === 'function' ? new ResizeObserver(function (entries) {
    entries.forEach(function (entry) {
      var inst = entry.target._twsFluid;
      if (inst) inst.schedule(false);
    });
  }) : null;

  function findActiveChild(host) {
    var kids = host.children;
    for (var i = 0; i < kids.length; i++) {
      var k = kids[i];
      if (k.tagName !== 'BUTTON' && k.getAttribute('role') !== 'tab') continue;
      if (
        k.classList.contains('on') ||
        k.classList.contains('active') ||
        k.getAttribute('aria-pressed') === 'true' ||
        k.getAttribute('aria-selected') === 'true' ||
        k.getAttribute('aria-current') === 'page'
      ) {
        return k;
      }
    }
    return null;
  }

  function measureInHost(el) {
    return {
      x: el.offsetLeft,
      y: el.offsetTop,
      w: el.offsetWidth,
      h: el.offsetHeight,
      r: getComputedStyle(el).borderRadius || '999px'
    };
  }

  function initFluidHost(host) {
    if (!host || host._twsFluid) return;
    host.classList.add('tws-fluid-host');

    var hoverPill = doc.createElement('span');
    hoverPill.className = 'tws-fluid-hover';
    hoverPill.setAttribute('aria-hidden', 'true');

    var pill = doc.createElement('span');
    pill.className = 'tws-fluid-pill';
    pill.setAttribute('aria-hidden', 'true');

    host.insertBefore(pill, host.firstChild);
    host.insertBefore(hoverPill, pill);

    var state = {
      host: host,
      pill: pill,
      hoverPill: hoverPill,
      prev: null,
      prevHover: null,
      anim: null,
      hoverAnim: null,
      raf: 0,
      pendingAnimate: false,
      schedule: function (animate) {
        state.pendingAnimate = state.pendingAnimate || !!animate;
        if (state.raf) return;
        state.raf = requestAnimationFrame(function () {
          var doAnim = state.pendingAnimate;
          state.raf = 0;
          state.pendingAnimate = false;
          state.sync(doAnim);
        });
      },
      sync: function (animate) {
        if (!host.isConnected) {
          fluidHosts.delete(state);
          return;
        }
        var btn = findActiveChild(host);
        if (!btn) {
          pill.style.opacity = '0';
          host.classList.remove('tws-fluid-ready');
          state.prev = null;
          return;
        }
        var next = measureInHost(btn);
        if (next.w < 2 || next.h < 2) {
          return;
        }

        /* 若滑块正在运动，先采样当前视觉位置作为起点，打断更顺滑 */
        var from = state.prev;
        if (state.anim) {
          try {
            var hr = host.getBoundingClientRect();
            var pr = pill.getBoundingClientRect();
            if (pr.width >= 2 && pr.height >= 2) {
              from = {
                x: pr.left - hr.left + host.scrollLeft,
                y: pr.top - hr.top + host.scrollTop,
                w: pr.width,
                h: pr.height
              };
            }
            state.anim.cancel();
          } catch (e) {}
          state.anim = null;
        }

        pill.style.width = next.w + 'px';
        pill.style.height = next.h + 'px';
        pill.style.borderRadius = next.r;
        pill.style.transform = 'translate3d(' + next.x + 'px,' + next.y + 'px,0)';
        pill.style.opacity = '1';
        host.classList.add('tws-fluid-ready');

        var moved = from && (
          Math.abs(from.x - next.x) > 1 ||
          Math.abs(from.y - next.y) > 1 ||
          Math.abs(from.w - next.w) > 1 ||
          Math.abs(from.h - next.h) > 1
        );

        if (animate && moved && !prefersReduced() && typeof pill.animate === 'function') {
          var sx = Math.max(0.25, from.w / next.w);
          var sy = Math.max(0.25, from.h / next.h);
          var dx = next.x - from.x;
          var dy = next.y - from.y;
          var horiz = Math.abs(dx) >= Math.abs(dy);
          var midX = from.x + dx * 0.54;
          var midY = from.y + dy * 0.54;
          var avgRatioX = ((from.w + next.w) * 0.5) / next.w;
          var avgRatioY = ((from.h + next.h) * 0.5) / next.h;
          var midSx = horiz ? Math.min(1.18, avgRatioX * 1.09) : Math.max(0.92, avgRatioX * 0.96);
          var midSy = horiz ? Math.max(0.92, avgRatioY * 0.95) : Math.min(1.14, avgRatioY * 1.07);

          state.anim = pill.animate([
            { transform: 'translate3d(' + from.x + 'px,' + from.y + 'px,0) scale(' + sx + ',' + sy + ')' },
            { transform: 'translate3d(' + midX + 'px,' + midY + 'px,0) scale(' + midSx + ',' + midSy + ')', offset: 0.36 },
            { transform: 'translate3d(' + next.x + 'px,' + next.y + 'px,0) scale(1,1)' }
          ], {
            duration: 420,
            easing: EASE_OUT
          });
          state.anim.onfinish = state.anim.oncancel = function () { state.anim = null; };
        }

        state.prev = { x: next.x, y: next.y, w: next.w, h: next.h };
      },
      moveHover: function (btn) {
        if (prefersReduced() || !btn || btn === findActiveChild(host)) {
          hoverPill.style.opacity = '0';
          state.prevHover = null;
          return;
        }
        var next = measureInHost(btn);
        if (next.w < 2 || next.h < 2) return;
        var from = state.prevHover;
        if (state.hoverAnim) {
          try { state.hoverAnim.cancel(); } catch (e) {}
          state.hoverAnim = null;
        }
        hoverPill.style.width = next.w + 'px';
        hoverPill.style.height = next.h + 'px';
        hoverPill.style.borderRadius = next.r;
        hoverPill.style.transform = 'translate3d(' + next.x + 'px,' + next.y + 'px,0)';
        hoverPill.style.opacity = '1';

        if (from && typeof hoverPill.animate === 'function') {
          var sx = Math.max(0.3, from.w / next.w);
          var sy = Math.max(0.3, from.h / next.h);
          state.hoverAnim = hoverPill.animate([
            { transform: 'translate3d(' + from.x + 'px,' + from.y + 'px,0) scale(' + sx + ',' + sy + ')' },
            { transform: 'translate3d(' + next.x + 'px,' + next.y + 'px,0) scale(1,1)' }
          ], {
            duration: 240,
            easing: EASE_OUT
          });
          state.hoverAnim.onfinish = state.hoverAnim.oncancel = function () { state.hoverAnim = null; };
        }
        state.prevHover = { x: next.x, y: next.y, w: next.w, h: next.h };
      },
      clearHover: function () {
        hoverPill.style.opacity = '0';
        state.prevHover = null;
      }
    };

    host._twsFluid = state;
    fluidHosts.add(state);

    /* 悬停在非激活选项时，底层微光滑块轻柔跟随 */
    host.addEventListener('pointerover', function (e) {
      if (e.pointerType === 'touch') return;
      var btn = e.target && e.target.closest ? e.target.closest('button, [role="tab"]') : null;
      if (btn && btn.parentElement === host && !btn.disabled) {
        state.moveHover(btn);
      }
    }, { passive: true });

    host.addEventListener('pointerleave', function () {
      state.clearHover();
    });

    host.addEventListener('click', function () {
      state.clearHover();
      state.schedule(true);
    });

    var mo = new MutationObserver(function () {
      state.schedule(true);
    });
    mo.observe(host, {
      attributes: true,
      subtree: true,
      childList: true,
      attributeFilter: ['class', 'aria-pressed', 'aria-selected', 'aria-current']
    });

    if (fluidRO) fluidRO.observe(host);
    state.schedule(false);
  }

  function scanFluidHosts(scope) {
    var base = scope && scope.querySelectorAll ? scope : doc;
    if (scope && scope.matches && scope.matches(FLUID_HOST_SEL)) {
      initFluidHost(scope);
    }
    var list = base.querySelectorAll(FLUID_HOST_SEL);
    for (var i = 0; i < list.length; i++) {
      initFluidHost(list[i]);
    }
  }

  function resyncAllFluid(animate) {
    fluidHosts.forEach(function (st) { st.schedule(!!animate); });
  }

  /* ============================================================
     3. 点击按钮原位放大为详情视图，关闭时原路返回（Origin FLIP Morph）
     ============================================================ */
  var TRIGGER_SEL = 'button, a, [role="button"], .row.tap, .tws-card, .tws-thread, .tws-tpl, .st-book, .dr-item, .fn-headbtn, .df-card, .hm-tile, .hm-prompt';
  var CLOSE_TRIGGER_SEL = '[data-close], .tws-x, .ac-x, .df-ced-x, .fn-x, #btnDrawerClose';

  var lastTrigger = null;
  var morphState = new WeakMap();
  var activeCloseCleanups = new WeakMap();

  function recordTrigger(target) {
    if (!target || !target.closest) return;
    if (target.closest(CLOSE_TRIGGER_SEL)) return;
    var el = target.closest(TRIGGER_SEL);
    if (!el || el.disabled) return;
    /* 避免把弹窗/弹层内部的确认按钮误记为外层展开源 */
    if (el.closest('.tws-modal-wrap, .sheet.show, .df-ced.on, .fn-gm.on')) return;
    var rect = el.getBoundingClientRect();
    if (!isVisibleRect(rect)) return;
    var cs = getComputedStyle(el);
    lastTrigger = {
      el: el,
      id: el.id || '',
      rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
      radius: cs.borderRadius || '14px',
      ts: performance.now()
    };
  }

  doc.addEventListener('pointerdown', function (e) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    recordTrigger(e.target);
  }, true);

  doc.addEventListener('click', function (e) {
    /* 若由首页入口转发触发的合成 click，保留用户真正点击的源按钮坐标 */
    if (!e.isTrusted && lastTrigger && performance.now() - lastTrigger.ts < 220) return;
    if (!lastTrigger || performance.now() - lastTrigger.ts > 260) {
      recordTrigger(e.target);
    }
  }, true);

  doc.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') {
      if (e.target && e.target.id === 'input' && e.key === 'Enter' && !e.shiftKey) {
        var sendEl = doc.getElementById('sendBtn');
        if (sendEl) recordTrigger(sendEl);
        return;
      }
      recordTrigger(e.target);
    }
  }, true);

  function consumeTrigger() {
    if (!lastTrigger) return null;
    if (performance.now() - lastTrigger.ts > 520) {
      lastTrigger = null;
      return null;
    }
    var out = lastTrigger;
    lastTrigger = null;
    return out;
  }

  function getOverlaySpec(node) {
    if (!node || node.nodeType !== 1) return null;
    if (node.classList.contains('tws-modal-wrap')) {
      return {
        kind: 'transient',
        overlay: node,
        panel: node.querySelector('.tws-modal'),
        isOpen: function () { return node.isConnected; }
      };
    }
    if (node.classList.contains('sheet')) {
      return {
        kind: 'persistent',
        overlay: node,
        panel: node,
        isOpen: function () { return node.classList.contains('show'); }
      };
    }
    if (node.classList.contains('df-ced')) {
      return {
        kind: 'persistent',
        overlay: node,
        panel: node.querySelector('.df-ced-in'),
        isOpen: function () { return node.classList.contains('on'); }
      };
    }
    if (node.classList.contains('fn-gm')) {
      return {
        kind: 'persistent',
        overlay: node,
        panel: node.querySelector('.fn-box, .tr-wrap, .fn-iv') || node.firstElementChild,
        isOpen: function () { return !node.hidden && node.classList.contains('on'); }
      };
    }
    if (node.classList.contains('ac-layer')) {
      return {
        kind: 'transient',
        overlay: node,
        panel: node.querySelector('.ac-col') || node,
        isOpen: function () { return node.isConnected && node.classList.contains('on'); }
      };
    }
    if (node.id === 'stTp' || node.id === 'mReadPop') {
      return {
        kind: 'persistent',
        overlay: node,
        panel: node,
        isOpen: function () { return node.classList.contains('open'); }
      };
    }
    return null;
  }

  function computeFlipDelta(originRect, panelRect) {
    var ox = originRect.left + originRect.width * 0.5;
    var oy = originRect.top + originRect.height * 0.5;
    var dx = panelRect.left + panelRect.width * 0.5;
    var dy = panelRect.top + panelRect.height * 0.5;
    var sx = Math.max(0.14, Math.min(0.96, originRect.width / Math.max(1, panelRect.width)));
    var sy = Math.max(0.10, Math.min(0.96, originRect.height / Math.max(1, panelRect.height)));
    return {
      tx: ox - dx,
      ty: oy - dy,
      sx: sx,
      sy: sy
    };
  }

  function routeFocusIn(overlay, panel) {
    if (!overlay || !panel) return;
    if (overlay.contains(doc.activeElement) && doc.activeElement !== overlay) return;
    var focusTarget = panel.querySelector('input:not([type="hidden"]):not(:disabled), textarea:not(:disabled), .tws-modal-h b, .sheet-head h3, [data-close]');
    if (!focusTarget) return;
    if (focusTarget.matches('.tws-modal-h b, .sheet-head h3') && !focusTarget.hasAttribute('tabindex')) {
      focusTarget.setAttribute('tabindex', '-1');
    }
    try { focusTarget.focus({ preventScroll: true }); } catch (e) {}
  }

  function dockOrigin(originEl, shouldRestoreFocus) {
    if (!originEl || !originEl.isConnected) return;
    originEl.removeAttribute('data-tws-morph-origin');
    if (!prefersReduced()) {
      originEl.classList.remove('tws-dock-pulse');
      void originEl.offsetWidth;
      originEl.classList.add('tws-dock-pulse');
      setTimeout(function () {
        originEl.classList.remove('tws-dock-pulse');
      }, 360);
    }
    if (shouldRestoreFocus) {
      var ae = doc.activeElement;
      if (!ae || ae === doc.body || ae === root) {
        try { originEl.focus({ preventScroll: true }); } catch (e) {}
      }
    }
  }

  function runOpenMorph(spec, origin) {
    var overlay = spec.overlay;
    var panel = spec.panel;
    if (!panel || !origin) return;

    /* 若上一次常驻弹层的收纳动画尚未收尾就被立刻再次打开，先清理旧快照并恢复面板可见性 */
    var prevCleanup = activeCloseCleanups.get(overlay);
    if (prevCleanup) {
      activeCloseCleanups.delete(overlay);
      try { prevCleanup(); } catch (e) {}
    }
    if (panel.style.visibility === 'hidden') panel.style.visibility = '';

    var existing = morphState.get(overlay);
    if (existing && existing.openRunning) return;

    /* 在首个布局帧之前即声明由 FLIP 接管，防止 .tws-modal-wrap.on 触发 CSS 兜底入场导致二次闪烁 */
    overlay.setAttribute('data-tws-morph', 'active');

    /* 临时禁用旧 CSS 过渡/位移，精确读取详情视图最终落位，读完立刻移除避免阻断 WAAPI */
    panel.classList.add('tws-morph-panel', 'tws-morph-measure');
    var destRect = panel.getBoundingClientRect();
    panel.classList.remove('tws-morph-measure');

    if (destRect.width < 16 || destRect.height < 16) {
      panel.style.visibility = 'hidden';
      panel.classList.remove('tws-morph-panel');
      requestAnimationFrame(function () {
        panel.style.visibility = '';
        if (!overlay.isConnected) return;
        runOpenMorph(spec, origin);
      });
      return;
    }
    if (panel.style.visibility === 'hidden') panel.style.visibility = '';

    var cs = getComputedStyle(panel);
    var destRadius = cs.borderRadius || '24px';
    var destBg = cs.backgroundColor || 'var(--card)';
    var destBorder = cs.border || '';
    var destShadow = cs.boxShadow || '';

    var meta = {
      spec: spec,
      panel: panel,
      originEl: origin.el,
      originId: origin.id || (origin.el && origin.el.id) || '',
      originRect: origin.rect,
      originRadius: origin.radius,
      lastRect: { left: destRect.left, top: destRect.top, width: destRect.width, height: destRect.height },
      destRadius: destRadius,
      destBg: destBg,
      destBorder: destBorder,
      destShadow: destShadow,
      sawOn: overlay.classList.contains('on'),
      closing: false,
      openRunning: true
    };
    morphState.set(overlay, meta);

    if (origin.el && origin.el.isConnected) {
      origin.el.setAttribute('data-tws-morph-origin', 'expanded');
    }

    var done = function () {
      meta.openRunning = false;
      overlay.setAttribute('data-tws-morph', 'done');
      panel.classList.remove('tws-morph-panel');
      var r = panel.getBoundingClientRect();
      if (r.width >= 16 && r.height >= 16) {
        meta.lastRect = { left: r.left, top: r.top, width: r.width, height: r.height };
      }
      routeFocusIn(overlay, panel);
    };

    if (prefersReduced() || typeof panel.animate !== 'function') {
      if (typeof panel.animate === 'function') {
        var rAnim = panel.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'ease-out', fill: 'backwards' });
        rAnim.onfinish = rAnim.oncancel = done;
      } else {
        done();
      }
      return;
    }

    var delta = computeFlipDelta(origin.rect, destRect);
    var startOpacity = spec.kind === 'transient' ? 0.96 : 0.84;
    var anim = panel.animate([
      {
        transform: 'translate3d(' + delta.tx.toFixed(1) + 'px,' + delta.ty.toFixed(1) + 'px,0) scale(' + delta.sx.toFixed(4) + ',' + delta.sy.toFixed(4) + ')',
        opacity: startOpacity
      },
      {
        transform: 'translate3d(0,0,0) scale(1,1)',
        opacity: 1
      }
    ], {
      duration: 320,
      easing: EASE_OUT,
      fill: 'backwards'
    });

    anim.onfinish = anim.oncancel = done;
  }

  function buildPanelSnapshot(panel) {
    if (!panel) return null;
    try {
      var snap = panel.cloneNode(true);
      snap.removeAttribute('id');
      snap.setAttribute('aria-hidden', 'true');
      snap.style.visibility = 'visible';
      snap.classList.remove('tws-morph-panel', 'tws-morph-measure', 'tws-morph-closing');
      snap.classList.add('tws-return-snap');
      var ids = snap.querySelectorAll('[id]');
      for (var i = 0; i < ids.length; i++) ids[i].removeAttribute('id');
      /* 同步可滚动子容器的当前滚动位置，防止收纳瞬间内容跳回顶部 */
      var srcScroll = panel.querySelectorAll('.tws-modal-b, .sheet-body, .sk-modal-list, .df-ced-form');
      var dstScroll = snap.querySelectorAll('.tws-modal-b, .sheet-body, .sk-modal-list, .df-ced-form');
      var len = Math.min(srcScroll.length, dstScroll.length);
      for (var s = 0; s < len; s++) {
        if (srcScroll[s].scrollTop) dstScroll[s].scrollTop = srcScroll[s].scrollTop;
      }
      return snap;
    } catch (e) {
      return null;
    }
  }

  function spawnReturnGhost(opts) {
    var fromRect = opts.fromRect;
    var toRect = opts.toRect;
    if (prefersReduced() || !isVisibleRect(fromRect) || !isVisibleRect(toRect)) {
      if (opts.onDockArrive) opts.onDockArrive();
      if (opts.onDone) opts.onDone();
      return null;
    }
    var ghost = doc.createElement('div');
    ghost.className = 'tws-return-ghost';
    ghost.setAttribute('aria-hidden', 'true');
    ghost.style.left = fromRect.left + 'px';
    ghost.style.top = fromRect.top + 'px';
    ghost.style.width = fromRect.width + 'px';
    ghost.style.height = fromRect.height + 'px';
    ghost.style.borderRadius = opts.fromRadius || '24px';
    if (opts.bg && opts.bg !== 'rgba(0, 0, 0, 0)' && opts.bg !== 'transparent') {
      ghost.style.background = opts.bg;
    }
    if (opts.border && opts.border !== '0px none rgb(0, 0, 0)') {
      ghost.style.border = opts.border;
    }
    if (opts.shadow && opts.shadow !== 'none') {
      ghost.style.boxShadow = opts.shadow;
    }

    var snap = buildPanelSnapshot(opts.panel);
    if (snap) ghost.appendChild(snap);
    doc.body.appendChild(ghost);

    var duration = 340;
    var delta = computeFlipDelta(toRect, fromRect);

    /* 外壳沿单一顺滑物理曲线直收源按钮中心；透明度前 68% 保持高可见度，贴近按钮后才融入消失 */
    var moveAnim = ghost.animate([
      { transform: 'translate3d(0,0,0) scale(1,1)' },
      { transform: 'translate3d(' + delta.tx.toFixed(1) + 'px,' + delta.ty.toFixed(1) + 'px,0) scale(' + delta.sx.toFixed(4) + ',' + delta.sy.toFixed(4) + ')' }
    ], {
      duration: duration,
      easing: EASE_CLOSE,
      fill: 'forwards'
    });

    var fadeAnim = ghost.animate([
      { opacity: 1, offset: 0 },
      { opacity: 0.94, offset: 0.66 },
      { opacity: 0.45, offset: 0.88 },
      { opacity: 0, offset: 1 }
    ], {
      duration: duration,
      easing: 'linear',
      fill: 'forwards'
    });

    /* 真实内容快照在前 52% 柔和淡出为干净卡片，避免缩至按钮大小时文字被压扁锯齿 */
    var snapAnim = null;
    if (snap && typeof snap.animate === 'function') {
      snapAnim = snap.animate([
        { opacity: 1 },
        { opacity: 0 }
      ], {
        duration: 180,
        easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
        fill: 'forwards'
      });
    }

    /* 卡片抵达源按钮前夕（~72%）提前触发源按钮“接住回弹”微脉冲 */
    var arrived = false;
    var arriveTimer = setTimeout(function () {
      if (arrived) return;
      arrived = true;
      if (opts.onDockArrive) opts.onDockArrive();
    }, Math.round(duration * 0.72));

    var cleaned = false;
    var cleanup = function () {
      if (cleaned) return;
      cleaned = true;
      clearTimeout(arriveTimer);
      try { moveAnim.cancel(); } catch (e) {}
      try { fadeAnim.cancel(); } catch (e) {}
      if (snapAnim) { try { snapAnim.cancel(); } catch (e) {} }
      ghost.remove();
      if (!arrived) {
        arrived = true;
        if (opts.onDockArrive) opts.onDockArrive();
      }
      if (opts.onDone) opts.onDone();
    };

    moveAnim.onfinish = moveAnim.oncancel = cleanup;
    return cleanup;
  }

  function resolveLiveOrigin(meta) {
    if (meta.originEl && meta.originEl.isConnected) return meta.originEl;
    if (meta.originId) {
      var byId = doc.getElementById(meta.originId);
      if (byId && byId.isConnected) return byId;
    }
    return null;
  }

  function runCloseMorph(overlay, alreadyRemoved) {
    var meta = morphState.get(overlay);
    if (!meta || meta.closing) return;
    meta.closing = true;
    morphState.delete(overlay);

    var originEl = resolveLiveOrigin(meta);
    var targetRect = meta.originRect;
    if (originEl) {
      var live = originEl.getBoundingClientRect();
      if (isVisibleRect(live)) {
        targetRect = { left: live.left, top: live.top, width: live.width, height: live.height };
      }
    }

    var panel = meta.panel;
    var fromRect = meta.lastRect;
    var livePanelAvailable = !alreadyRemoved && panel && panel.isConnected;
    if (livePanelAvailable) {
      var livePanel = panel.getBoundingClientRect();
      if (livePanel.width >= 16 && livePanel.height >= 16) {
        fromRect = { left: livePanel.left, top: livePanel.top, width: livePanel.width, height: livePanel.height };
      }
    }

    var restored = false;
    var restorePanel = function () {
      if (restored) return;
      restored = true;
      activeCloseCleanups.delete(overlay);
      if (meta.spec.kind === 'persistent') {
        if (panel && panel.isConnected) panel.style.visibility = '';
        overlay.removeAttribute('data-tws-morph');
      }
    };

    var docked = false;
    var onArrive = function () {
      if (docked) return;
      docked = true;
      dockOrigin(resolveLiveOrigin(meta) || originEl, true);
    };

    if (prefersReduced()) {
      onArrive();
      restorePanel();
      return;
    }

    /* 统一对瞬态弹窗与常驻弹层使用真实内容快照独立归位：
       先在原面板可见状态下克隆快照并挂上顶层壳层，再隐藏原面板让遮罩自然淡出，永不被父层 opacity/remove 截断 */
    var cancelGhost = spawnReturnGhost({
      panel: livePanelAvailable ? panel : null,
      fromRect: fromRect,
      toRect: targetRect,
      fromRadius: meta.destRadius,
      toRadius: meta.originRadius,
      bg: meta.destBg,
      border: meta.destBorder,
      shadow: meta.destShadow,
      onDockArrive: onArrive,
      onDone: restorePanel
    });

    if (livePanelAvailable) {
      panel.style.visibility = 'hidden';
      if (meta.spec.kind === 'transient') {
        overlay.classList.add('tws-morph-closing');
      }
    }

    if (cancelGhost) {
      activeCloseCleanups.set(overlay, cancelGhost);
    }
  }

  /* 监听新弹窗挂载、已有弹层显隐切换以及节点移除 */
  function handlePotentialOpen(node) {
    var spec = getOverlaySpec(node);
    if (!spec || !spec.panel) return;
    if (morphState.has(spec.overlay) || spec.overlay.hasAttribute('data-tws-morph')) return;
    var origin = consumeTrigger();
    if (!origin) return;
    runOpenMorph(spec, origin);
  }

  var bodyObserver = new MutationObserver(function (records) {
    var shouldResyncFluid = false;

    for (var i = 0; i < records.length; i++) {
      var rec = records[i];
      if (rec.type === 'childList') {
        for (var a = 0; a < rec.addedNodes.length; a++) {
          var added = rec.addedNodes[a];
          if (added.nodeType !== 1) continue;
          scanFluidHosts(added);
          handlePotentialOpen(added);
        }
        for (var r = 0; r < rec.removedNodes.length; r++) {
          var rem = rec.removedNodes[r];
          if (rem.nodeType !== 1) continue;
          if (morphState.has(rem)) {
            runCloseMorph(rem, true);
          }
        }
      } else if (rec.type === 'attributes') {
        var tgt = rec.target;
        if (!tgt || tgt.nodeType !== 1) continue;

        /* 视图切换时重新对齐目标视图内的流体滑块 */
        if (tgt.classList.contains('view') && tgt.classList.contains('active')) {
          shouldResyncFluid = true;
        }

        var spec = getOverlaySpec(tgt);
        if (!spec) continue;
        var openNow = spec.isOpen();
        var tracked = morphState.get(spec.overlay);
        if (tracked && tgt.classList.contains('on')) {
          tracked.sawOn = true;
        }
        if (openNow && !tracked) {
          handlePotentialOpen(tgt);
        } else if (!openNow && tracked) {
          runCloseMorph(spec.overlay, false);
        } else if (spec.kind === 'transient' && tracked && tracked.sawOn && !tgt.classList.contains('on')) {
          /* .tws-modal-wrap 在曾显示 .on 后被移除 .on 时立刻原路返回，不等 260ms remove */
          runCloseMorph(spec.overlay, false);
        }
      }
    }

    if (shouldResyncFluid) {
      setTimeout(function () { resyncAllFluid(false); }, 40);
    }
  });

  /* 持续环境动效暂停开关（满足 to-websuperdesign-skill 可暂停动效底线）+ 平台快捷键格式化（⌘ / Ctrl） */
  var IS_APPLE = /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || '');

  function fmtShortcut(combo) {
    var s = String(combo || '');
    if (IS_APPLE) {
      return s.replace(/Mod\+/gi, '⌘').replace(/Ctrl\+/gi, '⌃').replace(/Alt\+/gi, '⌥').replace(/Shift\+/gi, '⇧');
    }
    return s.replace(/Mod\+/gi, 'Ctrl+');
  }

  function isMotionPaused() {
    return root.getAttribute('data-tws-motion') === 'paused';
  }

  function setMotionPaused(paused) {
    var on = !!paused;
    if (on) root.setAttribute('data-tws-motion', 'paused');
    else root.removeAttribute('data-tws-motion');
    try { localStorage.setItem('tws_motion_paused', on ? '1' : '0'); } catch (e) {}
    var btn = doc.getElementById('twsPauseMotionBtn');
    if (btn) {
      btn.setAttribute('aria-pressed', String(on));
      btn.textContent = on ? '已暂停环境动效' : '暂停环境动效';
    }
  }

  function mountMotionControl() {
    try {
      if (localStorage.getItem('tws_motion_paused') === '1') {
        root.setAttribute('data-tws-motion', 'paused');
      }
    } catch (e) {}
    var cfg = doc.querySelector('#v-cfg .cfg-body');
    if (!cfg || doc.getElementById('twsPauseMotionBtn')) return;
    var sec = cfg.querySelector('.cfg-sec');
    if (!sec) return;
    var row = doc.createElement('div');
    row.className = 'row';
    row.innerHTML =
      '<div class="row-main"><div class="row-ttl">持续环境动效控制</div><div class="row-sub">随时暂停或恢复灵光流光、呼吸光晕等持续动画（快捷键提示已按 ' + (IS_APPLE ? 'macOS ⌘' : 'Windows Ctrl') + ' 自动适配）</div></div>' +
      '<button type="button" class="tws-btn sm ghost" id="twsPauseMotionBtn" aria-pressed="' + String(isMotionPaused()) + '">' + (isMotionPaused() ? '已暂停环境动效' : '暂停环境动效') + '</button>';
    sec.appendChild(row);
    var btn = doc.getElementById('twsPauseMotionBtn');
    if (btn) {
      btn.addEventListener('click', function () {
        setMotionPaused(!isMotionPaused());
      });
    }
  }

  /* ============================================================
     4. 对话与首页全高滚动边缘感知（动态同步悬浮输入台高度 + 顶/底滚动状态）
     ============================================================ */
  function initChatScrollEdge() {
    var view = doc.getElementById('v-chat');
    var chat = doc.getElementById('chat');
    if (!view || !chat || view._twsScrollEdge) return;
    view._twsScrollEdge = true;

    var rafId = 0;
    var lastDockH = -1;
    var observed = new Set();

    function findActiveDock() {
      var list = view.querySelectorAll(':scope > .composer, :scope > .tws-pro-bar');
      for (var i = 0; i < list.length; i++) {
        var el = list[i];
        if (!el || el.hidden) continue;
        var cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden') continue;
        if (el.offsetHeight > 0) return el;
      }
      return null;
    }

    function sync() {
      rafId = 0;
      var dock = findActiveDock();
      var h = dock ? Math.round(dock.getBoundingClientRect().height) : 0;
      if (h !== lastDockH) {
        lastDockH = h;
        if (h > 0) {
          view.style.setProperty('--tws-dock-h', h + 'px');
          view.classList.remove('tws-no-dock');
        } else {
          view.style.setProperty('--tws-dock-h', '0px');
          view.classList.add('tws-no-dock');
        }
      }

      var top = chat.scrollTop;
      var remaining = chat.scrollHeight - chat.clientHeight - top;
      view.classList.toggle('tws-scrolled-top', top > 4);
      view.classList.toggle('tws-scrolled-more', h > 0 && remaining > 12);
    }

    function schedule() {
      if (rafId) return;
      rafId = requestAnimationFrame(sync);
    }

    var dockRO = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : null;
    function watchDocks() {
      if (!dockRO) return;
      var targets = view.querySelectorAll(':scope > .composer, :scope > .tws-pro-bar');
      for (var i = 0; i < targets.length; i++) {
        if (!observed.has(targets[i])) {
          observed.add(targets[i]);
          dockRO.observe(targets[i]);
        }
      }
      if (!observed.has(chat)) {
        observed.add(chat);
        dockRO.observe(chat);
      }
    }

    chat.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });

    if (typeof MutationObserver === 'function') {
      new MutationObserver(function () {
        watchDocks();
        schedule();
      }).observe(view, { childList: true });
      new MutationObserver(schedule).observe(chat, { childList: true, subtree: true });
      new MutationObserver(schedule).observe(root, {
        attributes: true,
        attributeFilter: ['data-tws-track', 'data-font-scale', 'class', 'style']
      });
    }

    watchDocks();
    sync();
    if (doc.fonts && doc.fonts.ready) {
      doc.fonts.ready.then(schedule);
    }
  }

  function boot() {
    scanFluidHosts(doc);
    mountMotionControl();
    initChatScrollEdge();
    bodyObserver.observe(doc.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'hidden']
    });

    /* 整体字号调节或窗口缩放后，自动重新对齐所有流体高亮滑块 */
    window.addEventListener('resize', function () { resyncAllFluid(false); });
    if (typeof MutationObserver === 'function') {
      new MutationObserver(function () {
        resyncAllFluid(false);
      }).observe(root, { attributes: true, attributeFilter: ['style', 'data-font-scale', 'data-theme', 'data-night'] });
    }
  }

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  /* 暴露调试与扩展钩子 */
  window.__TWS_MOTION__ = {
    version: '4.2.0',
    isApple: IS_APPLE,
    fmtShortcut: fmtShortcut,
    isMotionPaused: isMotionPaused,
    setMotionPaused: setMotionPaused,
    resyncFluid: resyncAllFluid,
    scanFluid: scanFluidHosts
  };
})();
