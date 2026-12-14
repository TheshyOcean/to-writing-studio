/* ==========================================================================
   To 写作工作台 · 欢迎落地页交互脚本（welcome.js）
   - 自动识别桌面/手机工作台入口与平滑跳转
   - 互动三轨预览窗（01 专业作家 / 02 个人小说 / 03 学生论文）
   - B7 IntersectionObserver 单次滚动揭示 + 移动端全高导航抽屉
   - B11 标语逐词随滚动依次点亮（单 rAF 节流 + 遵循 prefers-reduced-motion）
   - 无障碍 FAQ 手风琴
   ========================================================================== */
(function () {
  'use strict';

  var doc = document;
  if (doc.documentElement && doc.documentElement.getAttribute('data-tws-skip-welcome') === '1') return;
  var modes = { desktop: 'desktop.html', mobile: 'mobile.html' };
  var settings = new URLSearchParams(location.search);
  var modeLinks = doc.querySelectorAll('[data-mode]');
  var startLinks = [
    doc.getElementById('welcomeStart'),
    doc.getElementById('navStart'),
    doc.getElementById('finalStart')
  ].filter(Boolean);
  var reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  var pending = 0;
  var saved;

  try {
    if (settings.has('choose')) localStorage.removeItem('tows_mode');
    saved = localStorage.getItem('tows_mode');
  } catch (_) {}

  var mode = settings.get('mode');
  if (!Object.hasOwn(modes, mode)) mode = saved;
  if (!Object.hasOwn(modes, mode)) {
    var phone = /Android.*Mobile|iPhone|iPod|Windows Phone|HarmonyOS.*Mobile/i.test(navigator.userAgent);
    mode = phone || matchMedia('(pointer: coarse) and (max-width: 740px)').matches ? 'mobile' : 'desktop';
  }

  startLinks.forEach(function (el) { el.href = modes[mode]; });
  var version = doc.querySelector('.welcome-version[data-mobile-version]');
  if (version && mode === 'mobile') version.textContent = version.dataset.mobileVersion;
  modeLinks.forEach(function (link) {
    if (link.dataset.mode === mode) link.setAttribute('aria-current', 'true');
  });

  function enter(event, selected) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    try { localStorage.setItem('tows_mode', selected); } catch (_) {}
    if (reducedMotion.matches) return;
    event.preventDefault();
    if (pending) return;
    var destination = event.currentTarget.href;
    doc.body.classList.add('entering');
    pending = setTimeout(function () { location.assign(destination); }, 240);
  }

  startLinks.forEach(function (el) {
    el.addEventListener('click', function (event) { enter(event, mode); });
  });
  modeLinks.forEach(function (link) {
    link.addEventListener('click', function (event) { enter(event, link.dataset.mode); });
  });

  /* ---------- 1. 首屏三轨互动预览窗 ---------- */
  var TRACK_COPY = {
    pro: {
      badge: '浅蓝渐变 · 独立手稿',
      title: '专业作家 · 独立落笔书桌',
      pill: '正文零 AI 介入',
      desc: '收起代写输入台与正文润色入口，只保留作家版灵感塔罗与角色对戏启发，让每一个句子都完全属于作者本人。',
      metrics: [
        ['核心原则', '正文 100% 独立执笔'],
        ['配套工具', '去 AI 味雷达 · 文风指纹'],
        ['灵光模式', '鎏金与浅蓝双色流光']
      ]
    },
    novel: {
      badge: '高级堇紫 · 自由创作',
      title: '个人小说 · 全功能自由书桌',
      pill: '全能力无限制',
      desc: '完整开放 AI 对话续写、对白去书面化、一键采纳入章、命运塔罗与角色入戏，支持将文风指纹和防剧透信息差注入续写。',
      metrics: [
        ['核心原则', '自由写作不受限制'],
        ['配套工具', '文风注入 · 12KB 防剧透卡'],
        ['灵光模式', '鎏金与堇紫双色流光']
      ]
    },
    thesis: {
      badge: '清新绿意 · 严谨治学',
      title: '学生论文与文章 · 典籍分析工作区',
      pill: '禁直接复制 · 认识自己',
      desc: '剔除塔罗与入戏，内置中国古典文化集与开放学术论文抓取讲解，全程防直接复制，并用「认识自己」厘清核心论点。',
      metrics: [
        ['核心原则', '理解转述，严禁抄袭'],
        ['配套工具', '典籍论文解析 · 学术去套话'],
        ['灵光模式', '鎏金与清新绿双色流光']
      ]
    }
  };

  var showcase = doc.querySelector('.w-showcase');
  if (showcase) {
    var tabs = showcase.querySelectorAll('[data-w-track]');
    var arts = showcase.querySelectorAll('.w-art-layer');
    var badgeEl = doc.getElementById('wShowcaseBadge');
    var titleEl = doc.getElementById('wPanelTitle');
    var pillEl = doc.getElementById('wPanelPill');
    var descEl = doc.getElementById('wPanelDesc');
    var metricsEl = doc.getElementById('wPanelMetrics');

    function setTrack(id) {
      var info = TRACK_COPY[id];
      if (!info) return;
      showcase.setAttribute('data-preview-track', id);
      tabs.forEach(function (btn) {
        var on = btn.getAttribute('data-w-track') === id;
        btn.classList.toggle('on', on);
        btn.setAttribute('aria-selected', String(on));
      });
      arts.forEach(function (img) {
        img.classList.toggle('on', img.getAttribute('data-art') === id);
      });
      if (badgeEl) badgeEl.textContent = info.badge;
      var panel = showcase.querySelector('.w-showcase-panel');
      if (panel && !reducedMotion.matches) {
        panel.classList.remove('is-swapping');
        void panel.offsetWidth;
        panel.classList.add('is-swapping');
      }
      if (titleEl) titleEl.textContent = info.title;
      if (pillEl) pillEl.textContent = info.pill;
      if (descEl) descEl.textContent = info.desc;
      if (metricsEl) {
        metricsEl.innerHTML = info.metrics.map(function (m) {
          return '<div class="w-metric"><span>' + m[0] + '</span><strong>' + m[1] + '</strong></div>';
        }).join('');
      }
    }

    tabs.forEach(function (btn) {
      btn.addEventListener('click', function () {
        setTrack(btn.getAttribute('data-w-track'));
      });
    });
  }

  /* ---------- 2. 移动端全高菜单 ---------- */
  var menuBtn = doc.getElementById('wMenuBtn');
  var mobileMenu = doc.getElementById('wMobileMenu');
  if (menuBtn && mobileMenu) {
    function setMenu(open) {
      menuBtn.setAttribute('aria-expanded', String(open));
      menuBtn.setAttribute('aria-label', open ? '收起导航菜单' : '展开导航菜单');
      mobileMenu.setAttribute('aria-hidden', String(!open));
      if (open) {
        mobileMenu.hidden = false;
        requestAnimationFrame(function () { mobileMenu.classList.add('open'); });
      } else {
        mobileMenu.classList.remove('open');
        setTimeout(function () {
          if (!mobileMenu.classList.contains('open')) mobileMenu.hidden = true;
        }, 300);
      }
    }
    menuBtn.addEventListener('click', function () {
      setMenu(menuBtn.getAttribute('aria-expanded') !== 'true');
    });
    mobileMenu.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () { setMenu(false); });
    });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menuBtn.getAttribute('aria-expanded') === 'true') {
        setMenu(false);
        menuBtn.focus();
      }
    });
  }

  /* ---------- 3. B7 滚动单次揭示（IntersectionObserver） ---------- */
  var reveals = doc.querySelectorAll('.w-reveal');
  if (reveals.length) {
    if (reducedMotion.matches || typeof IntersectionObserver !== 'function') {
      reveals.forEach(function (el) { el.classList.add('in'); });
    } else {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('in');
            io.unobserve(entry.target);
          }
        });
      }, { threshold: 0.12, rootMargin: '0px 0px -48px 0px' });
      reveals.forEach(function (el) { io.observe(el); });
    }
  }

  /* ---------- 4. B11 标语逐词随滚动依次点亮（单 rAF 节流） ---------- */
  var tagline = doc.getElementById('wTagline');
  if (tagline && !reducedMotion.matches) {
    var words = Array.prototype.slice.call(tagline.querySelectorAll('.w-word'));
    tagline.classList.add('is-armed');
    var raf = 0;

    function updateWords() {
      raf = 0;
      var rect = tagline.getBoundingClientRect();
      var vh = window.innerHeight || 800;
      var progress = (vh * 0.82 - rect.top) / Math.max(180, rect.height + vh * 0.24);
      var clamped = Math.max(0, Math.min(1, progress));
      var count = Math.round(clamped * words.length);
      for (var i = 0; i < words.length; i++) {
        words[i].classList.toggle('lit', i < count);
      }
    }

    function onScroll() {
      if (!raf) raf = requestAnimationFrame(updateWords);
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    updateWords();
  }

  /* ---------- 5. 无障碍 FAQ 手风琴 ---------- */
  doc.querySelectorAll('.w-faq-q').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var panelId = btn.getAttribute('aria-controls');
      var panel = panelId ? doc.getElementById(panelId) : null;
      var open = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', String(!open));
      if (panel) panel.hidden = open;
    });
  });

  window.addEventListener('pageshow', function () {
    clearTimeout(pending);
    pending = 0;
    doc.body.classList.remove('entering');
  });
})();
