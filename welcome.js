(function () {
  'use strict';

  var modes = { desktop: 'desktop.html', mobile: 'mobile.html' };
  var settings = new URLSearchParams(location.search);
  var modeLinks = document.querySelectorAll('[data-mode]');
  var start = document.getElementById('welcomeStart');
  var art = document.querySelector('.welcome-art');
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

  start.href = modes[mode];
  var version = document.querySelector('.welcome-version[data-mobile-version]');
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
    document.body.classList.add('entering');
    pending = setTimeout(function () { location.assign(destination); }, 270);
  }

  start.addEventListener('click', function (event) { enter(event, mode); });
  modeLinks.forEach(function (link) {
    link.addEventListener('click', function (event) { enter(event, link.dataset.mode); });
  });

  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    art.addEventListener('pointermove', function (event) {
      if (reducedMotion.matches || event.pointerType !== 'mouse') return;
      var bounds = art.getBoundingClientRect();
      art.style.setProperty('--art-x', ((event.clientX - bounds.left) / bounds.width - .5) * 15 + 'px');
      art.style.setProperty('--art-y', ((event.clientY - bounds.top) / bounds.height - .5) * 15 + 'px');
    });
    art.addEventListener('pointerleave', function () {
      art.style.removeProperty('--art-x');
      art.style.removeProperty('--art-y');
    });
  }

  window.addEventListener('pageshow', function () {
    clearTimeout(pending);
    pending = 0;
    document.body.classList.remove('entering');
  });
})();
