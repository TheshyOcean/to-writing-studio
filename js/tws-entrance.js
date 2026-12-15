/* 入戏套印与塔罗发牌都在本地完成。 */
(function () {
  'use strict';
  var T = window.TWS = window.TWS || {};
  var motion = matchMedia('(prefers-reduced-motion: reduce)');
  var active = null;
  var easeOut = 'cubic-bezier(.22,1,.36,1)';
  var easeOpen = 'cubic-bezier(.76,0,.24,1)';

  function canAnimate() {
    return !document.hidden && !motion.matches && !!Element.prototype.animate && !!motion.addEventListener;
  }
  function animate(element, frames, duration, delay, easing) {
    return element.animate(frames, {
      duration: duration,
      delay: delay,
      fill: 'both',
      easing: easing || easeOut
    });
  }

  function play(kind, next) {
    if (kind !== 'persona' || !canAnimate()) { next(); return; }
    if (active) return;
    var layer = document.createElement('div');
    layer.className = 'en-portal';
    layer.setAttribute('role', 'dialog');
    layer.setAttribute('aria-modal', 'true');
    layer.setAttribute('aria-label', '入戏过场');
    layer.innerHTML =
      '<div class="en-sheet en-sheet-left" aria-hidden="true"></div>' +
      '<div class="en-sheet en-sheet-right" aria-hidden="true"></div>' +
      '<div class="en-composition"><div class="en-register" aria-hidden="true"><div class="en-art">' +
        '<i class="en-ink en-ink-cyan"></i><i class="en-ink en-ink-violet"></i>' +
        '<img src="logo/feature-persona.png" width="128" height="128" alt="" aria-hidden="true">' +
      '</div><i class="en-scan"></i></div>' +
      '<div class="en-caption"><strong>入戏</strong><span>借一个身份，走进故事。</span></div></div>' +
      '<button class="en-skip" type="button">跳过动画 <span aria-hidden="true">Esc</span></button>';
    var skip = layer.querySelector('.en-skip');
    var sheets = layer.querySelectorAll('.en-sheet');
    var inks = layer.querySelectorAll('.en-ink');
    var art = layer.querySelector('.en-art img');
    var states = Array.from(document.body.children).filter(function (element) {
      return !element.matches('script, style, link');
    }).map(function (element) {
      var wasInert = element.inert;
      element.inert = true;
      return [element, wasInert];
    });
    document.body.appendChild(layer);

    var revealed = false, animations = [];
    function reveal() {
      if (revealed) return;
      revealed = true;
      next();
    }
    function finish() {
      if (active !== finish) return;
      active = null;
      clearTimeout(revealTimer);
      clearTimeout(fallback);
      document.removeEventListener('keydown', key, true);
      document.removeEventListener('visibilitychange', visibility);
      motion.removeEventListener('change', preference);
      animations.forEach(function (animation) { animation.cancel(); });
      states.forEach(function (state) { state[0].inert = state[1]; });
      layer.remove();
      reveal();
      var close = document.querySelector('#pzStage.on #pzClose');
      if (close) close.focus({ preventScroll: true });
    }
    function key(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
        finish();
      } else if (event.key === 'Tab') {
        event.preventDefault();
        skip.focus({ preventScroll: true });
      }
    }
    function visibility() { if (document.hidden) finish(); }
    function preference() { if (motion.matches) finish(); }
    active = finish;
    document.addEventListener('keydown', key, true);
    document.addEventListener('visibilitychange', visibility);
    motion.addEventListener('change', preference);
    skip.addEventListener('click', finish);
    skip.focus({ preventScroll: true });

    animations.push(animate(layer, [{ opacity: 0 }, { opacity: 1 }], 220, 0));
    animations.push(animate(layer.querySelector('.en-register'), [
      { opacity: 0, transform: 'scale(.92)', easing: easeOut },
      { opacity: 1, transform: 'none', offset: .27 },
      { opacity: 1, transform: 'none', offset: .79 },
      { opacity: 0, transform: 'scale(1.06)' }
    ], 1490, 70, 'linear'));
    inks.forEach(function (ink, index) {
      var x = index ? 32 : -32;
      animations.push(animate(ink, [
        { opacity: 0, transform: 'translate(' + x + '%,13%)', easing: easeOut },
        { opacity: .78, transform: 'translate(' + x * .48 + '%,-3%)', offset: .30 },
        { opacity: .56, transform: 'translate(' + x * .22 + '%,-1%)', offset: .58 },
        { opacity: 0, transform: 'translate(0,0)' }
      ], 940, index * 75 + 120, 'linear'));
    });
    animations.push(animate(art, [
      { opacity: 0, transform: 'translateY(12px) scale(.95)', easing: easeOut },
      { opacity: 1, transform: 'none', offset: .77 },
      { opacity: 1, transform: 'none' }
    ], 760, 310, 'linear'));
    animations.push(animate(layer.querySelector('.en-scan'), [
      { opacity: 0, transform: 'translateY(0)' },
      { opacity: .72, offset: .24 },
      { opacity: .42, offset: .76 },
      { opacity: 0, transform: 'translateY(210px)' }
    ], 670, 320));
    animations.push(animate(layer.querySelector('.en-caption'), [
      { opacity: 0, transform: 'translateY(8px)', easing: easeOut },
      { opacity: 1, transform: 'none', offset: .28 },
      { opacity: 1, transform: 'none', offset: .79 },
      { opacity: 0, transform: 'translateY(-8px)' }
    ], 1170, 405, 'linear'));
    sheets.forEach(function (sheet, index) {
      animations.push(animate(sheet, [
        { transform: 'translateX(0)' },
        { transform: 'translateX(' + (index ? 104 : -104) + '%)' }
      ], 690, 1220, easeOpen));
    });
    var revealTimer = setTimeout(reveal, 1010);
    var fallback = setTimeout(finish, 2160);
    animations[animations.length - 1].finished.then(finish, function () {});
  }

  /* 将牌内层的位移换算到最终牌位的坐标系，落定时外层留在扇形的真实位置。 */
  function cardOffset(position, x, y, angle, scale) {
    var radians = position.angle * Math.PI / 180;
    var dx = (x - position.x) / position.scale;
    var dy = (y - position.y) / position.scale;
    var localX = Math.cos(radians) * dx + Math.sin(radians) * dy;
    var localY = Math.cos(radians) * dy - Math.sin(radians) * dx;
    return 'translate3d(' + localX.toFixed(2) + 'px,' + localY.toFixed(2) + 'px,0)' +
      ' rotate(' + (angle - position.angle) + 'deg) scale(' + scale / position.scale + ')';
  }

  function tarot(dialog, positions, next) {
    if (!canAnimate() || active) { next(); return; }
    var stage = dialog.querySelector('.tr-stage');
    var go = dialog.querySelector('#trGo');
    var imprint = document.createElement('div');
    imprint.className = 'tr-imprint';
    imprint.setAttribute('aria-hidden', 'true');
    imprint.innerHTML = '<i></i><img src="logo/feature-arcana.png" width="128" height="128" alt="" aria-hidden="true">';
    var skip = document.createElement('button');
    skip.type = 'button';
    skip.className = 'tr-enter-skip';
    skip.textContent = '跳过动画';
    skip.setAttribute('aria-label', '跳过发牌动画');
    stage.append(imprint, skip);
    dialog.classList.add('tr-arriving');
    go.disabled = true;
    skip.focus({ preventScroll: true });

    var animations = [];
    var observer = new MutationObserver(function () {
      if (!isOpen()) finish();
    });
    function isOpen() { return !dialog.hidden && dialog.classList.contains('on'); }
    function finish() {
      if (active !== finish) return;
      active = null;
      clearTimeout(fallback);
      observer.disconnect();
      document.removeEventListener('keydown', key, true);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('resize', finish);
      motion.removeEventListener('change', preference);
      animations.forEach(function (animation) { animation.cancel(); });
      imprint.remove();
      skip.remove();
      dialog.classList.remove('tr-arriving');
      go.disabled = false;
      if (isOpen()) next();
    }
    function key(event) {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      finish();
    }
    function visibility() { if (document.hidden) finish(); }
    function preference() { if (motion.matches) finish(); }
    active = finish;
    observer.observe(dialog, { attributes: true, attributeFilter: ['class', 'hidden'] });
    skip.addEventListener('click', finish);
    document.addEventListener('keydown', key, true);
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('resize', finish);
    motion.addEventListener('change', preference);

    animations.push(animate(imprint, [
      { opacity: 0, transform: 'rotate(-10deg) scale(.76)', easing: easeOut },
      { opacity: 1, transform: 'rotate(0) scale(1)', offset: .35 },
      { opacity: 1, transform: 'rotate(0) scale(1)', offset: .59 },
      { opacity: 0, transform: 'rotate(4deg) scale(1.20)' }
    ], 915, 0, 'linear'));
    animations.push(animate(imprint.querySelector('i'), [
      { opacity: 0, transform: 'scale(.55)' },
      { opacity: .82, offset: .26 },
      { opacity: 0, transform: 'scale(1.82)' }
    ], 910, 70));
    positions.forEach(function (position, index) {
      var side = index % 2 ? -1 : 1;
      var inner = position.card.querySelector('.tr-in');
      animations.push(animate(inner, [
        { opacity: 0, transform: cardOffset(position, 0, 112, side * 12, .63), easing: easeOut },
        { opacity: 1, transform: cardOffset(position, side * 31, 8, side * -12, .95), offset: .43, easing: easeOpen },
        { opacity: 1, transform: cardOffset(position, side * 9, -9, side * -3, .96), offset: .67, easing: easeOut },
        { opacity: 1, transform: 'translate3d(0,0,0) rotate(0deg) scale(1)' }
      ], 1400, 315 + index * 31, 'linear'));
    });
    var fallback = setTimeout(finish, 2150);
    animations[animations.length - 1].finished.then(finish, function () {});
  }

  T.entrance = { play: play, tarot: tarot, skip: function () { if (active) active(); } };
})();
