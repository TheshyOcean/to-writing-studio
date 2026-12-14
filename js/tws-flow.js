/* ============================================================
   To Writing Studio · 写作流（自动采纳 + 长篇记忆）
   ------------------------------------------------------------
   长篇记忆与旧版自动入稿记录的撤销。
   ============================================================ */
(function () {
  'use strict';
  var T = window.TWS = window.TWS || {};
  var MEM_KEY = 'tws_memory';        // '0' 关 / 其它 开（默认开）

  var MIN_PROSE = 200;               // 少于这么多字的回复不算一段正文
  var MIN_SUM_WORDS = 300;           // 少于这么多字的章节不写摘要
  var SUM_BUDGET = 5000;             // 前情提要最多占多少字
  var SUM_FULL = 3500;               // 其中这么多字以内的摘要原样带上，更早的只留开头
  var RECENT_END = 2200;
  var RECENT_EXCERPT = 3900;
  var PRECEDING_EXCERPT = 960;
  var summaryCopies = new WeakMap();

  /* ---------------- 小工具 ---------------- */
  function D() { return T.data; }
  function api() { return window.__ENDF__ || null; }
  function S() { var a = api(); return a && a.S; }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function toast(msg) {
    var el = document.createElement('div');
    el.className = 'tws-toast';
    el.textContent = msg;
    document.body.appendChild(el);
    requestAnimationFrame(function () { el.classList.add('on'); });
    setTimeout(function () { el.classList.remove('on'); setTimeout(function () { el.remove(); }, 300); }, 2600);
  }
  function bare(s) { return String(s || '').replace(/\s/g, ''); }
  function curConv() {
    var s = S(); if (!s) return null;
    return (s.convs || []).filter(function (c) { return c.id === s.activeId; })[0] || null;
  }
  function saveChat() { try { api().save(); } catch (e) {} }
  function allChapters(pid) {
    var d = D(), r = [];
    d.listVolumes(pid).forEach(function (v) { r = r.concat(d.listChapters(v.id)); });
    return r;
  }
  /* 这场对话在写哪一章：先找绑定了这场对话的章节，找不到就用书稿里当前打开的那章 */
  function chapterOfConv(conv) {
    var d = D(); if (!d) return null;
    var pid = d.D.activeProject; if (!pid) return null;
    var chs = allChapters(pid), hit = null;
    if (conv) hit = chs.filter(function (c) { return c.convId === conv.id; })[0] || null;
    if (!hit) {
      var id = (T.currentChapter && T.currentChapter()) || d.D.activeChapter;
      hit = chs.filter(function (c) { return c.id === id; })[0] || null;
    }
    return hit;
  }

  /* ============================================================
     ① 旧版自动采纳的记录与撤销
     ============================================================ */
  var HEAD_META = /^(好的|好嘞|好呀|好啊|当然|没问题|可以的?|明白了?|收到|嗯|行|以下是|下面是|这是|这里是|我来|我为你|我帮你|我给你|那我|让我|根据你|按照你|按你|接着上文|承接上文|续写如下|正文如下|为你|已为你|帮你)/;
  var TAIL_META = /^(希望|如果你|如果需要|如需|需要我|要不要|接下来|你觉得|你想|你希望|想让我|告诉我|以上|上面|这一段|这段|本段|（注|\(注|注：|注:|PS|P\.S|说明：|备注：|——以上|怎么样)/;
  function isMeta(p, head) {
    var b = bare(p);
    if (!b) return true;
    if (/^([-*_—=]){3,}$/.test(b)) return true;                       // 分隔线
    if (/^#{1,6}\s/.test(p) && p.indexOf('\n') < 0) return true;       // 单独一行的标题
    if (/^\*\*[^*\n]{1,40}\*\*$/.test(p.trim())) return true;          // 单独一行的加粗标题
    if (/^[（(][^）)\n]{0,40}(完|待续|未完|字数|约\d+字)[^）)\n]{0,12}[）)]$/.test(b)) return true;   // （本章完）（未完待续）
    if (b.length > 140) return false;                                  // 长段落一律当正文
    if (/^[「“"『]/.test(b)) return false;                             // 以引号开头的是台词
    if (head) return HEAD_META.test(b) || /[：:]$/.test(b);
    return TAIL_META.test(b) || (/[？?]$/.test(b) && /(你|要不要|需要|是否|继续|接着)/.test(b));
  }
  /* 从一条 AI 回复里取出正文；不像正文就返回空串 */
  function extractProse(raw) {
    var t = String(raw || '').replace(/\r/g, '');
    if (/^\s*\*\*请求失败\*\*/.test(t) || t.trim() === '（已停止）') return '';
    t = t.replace(/```[\s\S]*?```/g, '').replace(/```[\s\S]*$/, '');   // 代码块（含 tws 指令）
    var total = bare(t).length;
    if (total < MIN_PROSE) return '';
    /* 提纲 / 列表为主的回复不是正文 */
    var lines = t.split('\n').filter(function (l) { return l.trim(); });
    var listy = lines.filter(function (l) { return /^\s*([-*•·]|\d+[.、)）]|[（(]?[一二三四五六七八九十]+[、.）)])\s*\S/.test(l); }).length;
    if (lines.length >= 3 && listy / lines.length > 0.4) return '';
    if (/^\s*\|.*\|\s*$/m.test(t)) return '';                           // 有表格
    var paras = t.split(/\n\s*\n/).map(function (p) { return p.replace(/^\s+|\s+$/g, ''); }).filter(Boolean);
    while (paras.length && isMeta(paras[0], true)) paras.shift();
    while (paras.length && isMeta(paras[paras.length - 1], false)) paras.pop();
    paras = paras.filter(function (p) { return !/^([-*_—=]\s*){3,}$/.test(p) && !(/^#{1,6}\s/.test(p) && p.indexOf('\n') < 0); });
    var out = paras.join('\n\n')
      .replace(/^#{1,6}\s+.*$/gm, '')                 // 夹在段里的标题行
      .replace(/\*\*([^*\n]+)\*\*/g, '$1')            // 正文是纯文本，去掉 markdown 记号
      .replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1$2')
      .replace(/^>\s?/gm, '')
      .replace(/\n{3,}/g, '\n\n').replace(/^\s+|\s+$/g, '');
    var n = bare(out).length;
    if (n < MIN_PROSE || n / total < 0.6) return '';
    return out;
  }
  function refreshBook(chId) {
    try { if (T.refreshViews) T.refreshViews(); } catch (e) {}
    try { if (T.currentChapter && T.currentChapter() === chId && T.renderEditor) T.renderEditor(); } catch (e) {}
  }

  function undoAdopt(conv, i) {
    var d = D(), m = conv.msgs[i]; if (!m || !m.ad || m.ad.st !== 'done') return;
    var ch = d.getChapter(m.ad.ch);
    if (!ch) { toast('那一章已经不在了'); m.ad = { st: 'undone' }; saveChat(); paint(); return; }
    try { if (T.flushSave) T.flushSave(); } catch (e) {}
    var prose = extractProse(m.c), content = ch.content || '';
    if (!prose || content.slice(-prose.length) !== prose) {
      toast('「' + ch.title + '」后来又改过，到「书稿 → 历史」里回滚到「AI 自动采纳前」');
      return;
    }
    d.saveChapterContent(ch.id, content.slice(0, content.length - prose.length).replace(/\s+$/, ''), '撤销自动采纳前');
    m.ad = { st: 'undone', ch: ch.id };
    if (conv.adLast && conv.adLast.i === i) conv.adLast = null;
    saveChat(); refreshBook(ch.id); paint();
    toast('已从「' + ch.title + '」撤回这一段');
  }

  function paint() {
    var chat = document.getElementById('chat'), conv = curConv(), d = D();
    if (!chat || !conv || !d) return;
    chat.querySelectorAll('.msg.ai[data-i]').forEach(function (el) {
      var i = +el.getAttribute('data-i'), m = conv.msgs[i], bub = el.querySelector('.bub'); if (!bub) return;
      var box = bub.querySelector('.fl-ad'), ad = m && m.ad, btn = el.querySelector('.tws-adopt');
      var show = ad && (ad.st === 'done' || ad.st === 'undone');
      if (btn) btn.style.display = ad && ad.st === 'done' ? 'none' : '';
      if (!show) { if (box) box.remove(); return; }
      var key = ad.st + ':' + ad.ch + ':' + (ad.n || 0);
      if (box && box.dataset.key === key) return;
      if (!box) { box = document.createElement('div'); box.className = 'fl-ad'; bub.appendChild(box); }
      box.dataset.key = key;
      var ch = d.getChapter(ad.ch), name = ch ? ch.title : '已删除的章节';
      if (ad.st === 'done') {
        box.innerHTML = '<span>✦ ' + (ad.re ? '已换成这一版，写入' : '已写入') + '「' + esc(name) + '」 · ' + d.fmtNum(ad.n) + ' 字</span>' +
          '<button type="button" class="fl-ad-undo">撤销</button>';
        box.querySelector('.fl-ad-undo').addEventListener('click', function (e) { e.stopPropagation(); undoAdopt(conv, i); });
      } else {
        box.classList.add('off');
        box.innerHTML = '<span>已撤回，这一段没有进「' + esc(name) + '」。需要的话点上面的「采纳到本章」</span>';
      }
    });
  }

  /* ============================================================
     ② 长篇记忆：章节摘要
     ============================================================ */
  function memOn() { return lsGet(MEM_KEY) !== '0'; }
  function fingerprint(chapter) {
    var text = String(chapter.content || '');
    var cached = summaryCopies.get(chapter);
    if (cached && cached.text === text) return cached.id;
    var hash = 2166136261;
    for (var i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
    var id = text.length + ':' + (hash >>> 0).toString(36);
    summaryCopies.set(chapter, { text: text, id: id });
    return id;
  }
  function sumState(c) {
    var w = c.words || 0, sm = c.sum;
    if (sm && String(sm.text || '').trim()) {
      if (sm.src === 'manual') return 'ok';
      if (sm.source) return sm.source === fingerprint(c) ? 'ok' : 'stale';
      var diff = Math.abs(w - (sm.w || 0));
      return (sm.at && c.updated > sm.at) || diff > Math.max(300, (sm.w || 0) * 0.25) ? 'stale' : 'ok';
    }
    return w < MIN_SUM_WORDS ? 'short' : 'none';
  }
  function request(sys, user) {
    var s = S() || {};
    var ds = window.TWSApi.isDeepSeek(s);
    var body = { model: ds ? 'deepseek-flash' : s.model, messages: [{ role: 'system', content: sys }, { role: 'user', content: user }], temperature: 0.2, stream: false, max_tokens: 600 };
    if (ds) body.thinking = { type: 'disabled' };
    return window.TWSApi.post(s, body).then(function (r) { return r.json(); })
      .then(function (j) { return (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || ''; });
  }
  var SUM_SYS = '你是小说编辑。用 150～250 个字概括下面这一章，给以后续写时当「前情提要」用。\n' +
    '要写清楚：发生了哪几件事、谁做了什么、人物之间的关系或处境有什么变化、这一章停在哪里、留下了什么悬念。\n' +
    '要求：只写原文里有的事实，按发生顺序写，人名用原文的写法；不评价、不分点、不加标题、不要开场白，直接输出这一段概括。';
  function summarize(ch) {
    var s = S();
    if (!s || !s.apiKey) return Promise.reject(new Error('NO_KEY'));
    var original = String(ch.content || ''), oldSummary = ch.sum, source = fingerprint(ch);
    var text = original;
    if (text.length > 12000) text = text.slice(0, 6000) + '\n……（中间略）……\n' + text.slice(-6000);
    var words = ch.words || 0;
    return request(SUM_SYS, '《' + ch.title + '》\n\n' + text).then(function (out) {
      out = String(out || '').replace(/```[\s\S]*?```/g, '').replace(/^\s*(概括|摘要|前情提要)[:：]\s*/, '').replace(/\s*\n+\s*/g, ' ').trim().slice(0, 420);
      if (out.length < 20) throw new Error('模型没有给出摘要');
      var c = D().getChapter(ch.id);
      if (!c || String(c.content || '') !== original || c.sum !== oldSummary) return '';
      c.sum = { text: out, w: words, at: Date.now(), src: 'ai', source: source };
      if (!D().save()) {
        if (oldSummary) c.sum = oldSummary;
        else delete c.sum;
        throw new Error('摘要未保存，浏览器存储不可写');
      }
      return out;
    });
  }
  var sumBusy = false, sumFail = {}, sumPause = 0;
  function maybeSummarize() {
    var s = S(), d = D();
    if (!s || !d || !memOn() || sumBusy || s.gen || !s.apiKey || Date.now() < sumPause) return;
    var pid = d.D.activeProject; if (!pid) return;
    var cur = chapterOfConv(curConv()), now = Date.now();
    var chs = allChapters(pid);
    var index = chs.indexOf(cur);
    var priority = index < 0 ? chs.slice().reverse() :
      chs.slice(0, index).reverse().concat(chs.slice(index));
    var todo = priority.find(function (c) {
      var st = sumState(c);
      if (st !== 'none' && st !== 'stale') return false;
      if (!String(c.content || '').trim() || (cur && c.id === cur.id && c.status !== 'final')) return false;
      return !(sumFail[c.id] && now - sumFail[c.id] < 10 * 60 * 1000);
    });
    if (!todo) return;
    sumBusy = true;
    summarize(todo).catch(function (e) {
      sumFail[todo.id] = Date.now();
      if (/HTTP (401|402|403|429)/.test(String(e && e.message))) sumPause = Date.now() + 10 * 60 * 1000;   // Key 或额度有问题，别一直重试
    }).then(function () { sumBusy = false; refreshCfg(); });
  }

  function titled(chapter) { return String(chapter.title || '未命名章节').slice(0, 96); }
  function excerpt(text, limit, names) {
    if (text.length <= limit) return text;
    var endingSize = Math.floor(limit * .6);
    var endingStart = text.length - endingSize;
    var leadSize = Math.floor(limit * .18);
    var parts = [text.slice(0, leadSize)];
    var last = leadSize;
    var picks = names.map(function (name) { return text.indexOf(name, leadSize + 100); })
      .filter(function (offset) { return offset > 0 && offset < endingStart - 100; })
      .sort(function (a, b) { return a - b; });
    var sliceSize = Math.floor((limit - endingSize - leadSize - 36) / 2);
    picks.some(function (offset) {
      var start = Math.max(last + 40, offset - Math.floor(sliceSize / 3));
      if (start > offset || start + sliceSize > endingStart) return false;
      parts.push(text.slice(start, start + sliceSize));
      last = start + sliceSize;
      return parts.length === 3;
    });
    parts.push(text.slice(endingStart));
    return parts.join('\n［节选］\n');
  }

  /* 从书稿及已记录的事实重建跨章上下文，摘要暂时缺席也能继续写。 */
  function memPrompt(chapter, options) {
    var d = D(); if (!d || !memOn()) return '';
    var cur = chapter || chapterOfConv(curConv()), pid = cur && d.chapterProject(cur);
    if (!pid) return '';
    options = options || {};
    var chs = allChapters(pid);
    var index = chs.findIndex(function (c) { return c.id === cur.id; });
    if (index < 0) return '';

    var previous = chs.slice(0, index);
    var recent = previous.filter(function (c) { return String(c.content || '').trim(); }).slice(-2);
    var latest = recent[recent.length - 1];
    var currentText = String(cur.content || '');
    var recentText = latest ? String(latest.content || '').trim() : '';
    var focus = (String(options.request || '').slice(0, 1200) + '\n' + currentText.slice(-2400) + '\n' +
      (latest ? titled(latest) + '\n' + recentText.slice(0, 600) + recentText.slice(-RECENT_END) : '')).toLowerCase();
    var names = [];
    if (options.draft && d.listCards) d.listCards(pid, 'character').forEach(function (card) {
      if (!card.on && !options.lux) return;
      [card.name].concat(card.aliases || []).forEach(function (value) {
        var name = String(value || '').trim();
        if (name.length >= 2 && name.length <= 48 && focus.includes(name.toLowerCase()) && !names.includes(name)) names.push(name);
      });
    });

    var lines = [], summarySize = 0;
    for (var i = previous.length - 1; i >= 0 && summarySize < SUM_BUDGET; i--) {
      var c = previous[i];
      if (sumState(c) !== 'ok' || !c.sum) continue;
      var label = '第 ' + (i + 1) + ' 章「' + titled(c) + '」';
      var budget = Math.min(SUM_BUDGET - summarySize - label.length - 5, summarySize < SUM_FULL ? 600 : 90);
      if (budget <= 0) break;
      var t = String(c.sum.text).trim();
      var text = t.length <= budget ? t : t.slice(0, budget - 1) + '…';
      lines.unshift(label + '：' + text);
      summarySize += label.length + text.length + 5;
    }
    var out = [];
    if (lines.length) out.push('【前情提要】按时间顺序列出的有效章节摘要。\n' + lines.join('\n'));
    recent.forEach(function (c) {
      var text = String(c.content || '').trim();
      var summarized = c.sum && sumState(c) === 'ok';
      if (c !== latest && summarized) return;
      if (c === latest && options.skipLatestEnding && summarized && c === previous[previous.length - 1]) return;
      var limit = c === latest ? RECENT_EXCERPT : PRECEDING_EXCERPT;
      var source = summarized ? text.slice(-RECENT_END) : excerpt(text, limit, names.slice(0, 10));
      out.push('【' + (c === latest ? '最近一章「' : '较早一章「') + titled(c) +
        (summarized ? '」正文结尾】' : '」书稿节选】') + '\n' + JSON.stringify(source));
    });

    if (options.draft) {
      var ranks = new Map();
      chs.forEach(function (c, i) { ranks.set(c.id, i); });
      function rank(id) { return ranks.has(id) ? ranks.get(id) : -1; }
      function matches(value) {
        var text = String(value || '').trim().toLowerCase();
        return text.length >= 2 && text.length <= 80 && focus.includes(text);
      }
      var events = d.listEvents(pid).filter(function (item) {
        var position = rank(item.chapterId);
        return position >= 0 && position <= index && item.what &&
          (position >= index - 2 || matches(item.who));
      }).sort(function (a, b) { return rank(b.chapterId) - rank(a.chapterId) || b.created - a.created; })
        .slice(0, 6).reverse().map(function (item) {
          return [item.whenLabel, item.who, item.what].filter(Boolean).join(' · ').slice(0, 220);
        });
      if (events.length) out.push('【已记录的时间线与人物动向】\n- ' + events.join('\n- '));
      var threads = d.listThreads(pid).filter(function (item) {
        var position = rank(item.plantChapter);
        return item.status === 'open' && item.name &&
          (!item.plantChapter || (position >= 0 && position <= index));
      }).sort(function (a, b) {
        return Number(matches(b.name)) - Number(matches(a.name)) ||
          rank(b.plantChapter) - rank(a.plantChapter) || b.created - a.created;
      }).slice(0, options.lux ? 10 : 5).map(function (item) {
        return (item.name + (item.note ? '：' + item.note : '')).slice(0, 250);
      });
      if (threads.length) out.push('【可承接的未回收伏笔】按本轮情节需要选用，保持原定揭晓时机。\n- ' + threads.join('\n- '));
    }
    var proCtx = (T.proSuite && typeof T.proSuite.buildContextBlock === 'function')
      ? T.proSuite.buildContextBlock(pid) : '';
    var joined = out.length ? '\n\n' + out.join('\n\n') : '';
    return joined + proCtx;
  }

  /* ---------------- 摘要面板 ---------------- */
  var STATE_NAME = { ok: '', stale: '正文已更新，摘要待重新生成', none: '还没有摘要', short: '不到 ' + MIN_SUM_WORDS + ' 字，暂不概括' };
  function openPanel() {
    var d = D(), pid = d && d.D.activeProject;
    if (!pid) { toast('先建一部作品'); return; }
    var chs = allChapters(pid);
    var wrap = document.createElement('div');
    wrap.className = 'tws-modal-wrap fl-mem';
    function rows() {
      if (!chs.length) return '<p class="fl-mem-nil">还没有章节。</p>';
      return chs.map(function (c, i) {
        var st = sumState(c), sm = c.sum && c.sum.text || '';
        return '<div class="fl-mem-row" data-id="' + c.id + '">' +
          '<div class="fl-mem-h"><b>第 ' + (i + 1) + ' 章 · ' + esc(c.title) + '</b><i>' + d.fmtNum(c.words || 0) + ' 字</i>' +
          (STATE_NAME[st] ? '<em class="st-' + st + '">' + STATE_NAME[st] + '</em>' : (c.sum && c.sum.src === 'manual' ? '<em>手写</em>' : '')) +
          '<button type="button" class="tws-btn sm" data-gen' + (st === 'short' && !sm ? ' disabled' : '') + '>' + (sm ? '重新生成' : '生成') + '</button></div>' +
          '<textarea rows="3" placeholder="' + (st === 'short' ? '这章还短，也可以自己写一句概括' : '还没有摘要。点「生成」，或者自己写') + '">' + esc(sm) + '</textarea>' +
          '</div>';
      }).join('');
    }
    wrap.innerHTML =
      '<div class="tws-modal">' +
        '<div class="tws-modal-h"><span class="sq"></span><b>章节摘要</b><button class="tws-x" data-close>✕</button></div>' +
        '<div class="tws-modal-b"><p class="fl-mem-tip">续写会带上有效的前情摘要和最近的书稿。摘要缺失或过期时，先使用已保存的正文。手写摘要会保留。</p><div class="fl-mem-list">' + rows() + '</div></div>' +
        '<div class="tws-modal-f"><button class="tws-btn" data-all>生成全部缺少的</button><button class="tws-btn primary" data-close>完成</button></div>' +
      '</div>';
    document.body.appendChild(wrap);
    requestAnimationFrame(function () { wrap.classList.add('on'); });
    function close() { wrap.classList.remove('on'); setTimeout(function () { wrap.remove(); }, 260); refreshCfg(); }
    function redraw() { wrap.querySelector('.fl-mem-list').innerHTML = rows(); }
    function gen(id, btn) {
      var c = d.getChapter(id); if (!c) return Promise.resolve();
      if (!(S() || {}).apiKey) { toast('先在「系统配置」填 API Key'); return Promise.reject(new Error('NO_KEY')); }
      if (!bare(c.content).length) { toast('这一章还没有正文'); return Promise.resolve(); }
      if (btn) { btn.disabled = true; btn.textContent = '生成中…'; }
      return summarize(c).then(function () { redraw(); }, function (e) {
        redraw(); toast('「' + c.title + '」的摘要没生成：' + (e && e.message || '未知错误')); throw e;
      });
    }
    wrap.addEventListener('click', function (e) {
      if (e.target === wrap || e.target.hasAttribute('data-close')) { close(); return; }
      var g = e.target.closest('[data-gen]');
      if (g) { gen(g.closest('.fl-mem-row').dataset.id, g).catch(function () {}); return; }
      var all = e.target.closest('[data-all]');
      if (all) {
        var todo = chs.filter(function (c) { var st = sumState(c); return st === 'none' || st === 'stale'; });
        if (!todo.length) { toast('没有需要生成的章节'); return; }
        all.disabled = true;
        var k = 0;
        (function next() {
          if (k >= todo.length || !document.body.contains(wrap)) { all.disabled = false; all.textContent = '生成全部缺少的'; if (k >= todo.length) toast('摘要都生成好了'); return; }
          all.textContent = '正在生成 ' + (k + 1) + ' / ' + todo.length;
          gen(todo[k++].id).then(next, function () { all.disabled = false; all.textContent = '生成全部缺少的'; });
        })();
      }
    });
    wrap.addEventListener('change', function (e) {
      if (e.target.tagName !== 'TEXTAREA') return;
      var row = e.target.closest('.fl-mem-row'), c = row && d.getChapter(row.dataset.id); if (!c) return;
      var v = e.target.value.trim();
      if (v) c.sum = { text: v.slice(0, 600), w: c.words || 0, at: Date.now(), src: 'manual' }; else delete c.sum;
      d.save(); toast(v ? '摘要已保存' : '摘要已清空');
    });
  }

  /* ============================================================
     系统配置里的两行开关
     ============================================================ */
  function memCount() {
    var d = D(), pid = d && d.D.activeProject; if (!pid) return '';
    var chs = allChapters(pid); if (!chs.length) return '';
    var n = chs.filter(function (c) { return c.sum && c.sum.text; }).length;
    return '已有 ' + n + ' / ' + chs.length + ' 章的摘要';
  }
  function refreshCfg() {
    var m = document.getElementById('flMem'), n = document.getElementById('flMemCount');
    if (m) m.querySelectorAll('button[data-v]').forEach(function (b) { b.classList.toggle('on', (b.dataset.v === '1') === memOn()); });
    if (n) n.textContent = memCount();
  }
  function buildCfg() {
    if (document.getElementById('flMem')) return true;
    var night = document.getElementById('stNight'), sec = night && night.closest('.cfg-sec');
    if (!sec) return false;
    var box = document.createElement('div');
    box.innerHTML =
      '<div class="st-luxrow br-cfg"><div class="k"><b>长篇记忆 <span class="lat" style="font-size:0.9375rem;color:var(--mut)">Memoria</span></b>' +
        '<span>续写时带上最近的书稿、已有摘要和相关伏笔。章节摘要在后台生成，会额外使用少量 Token。</span>' +
        '<div class="br-seg" id="flMem"><button type="button" data-v="1">开启</button><button type="button" data-v="0">关闭</button><button type="button" id="flMemOpen">查看摘要</button></div>' +
        '<span class="br-desc" id="flMemCount"></span></div></div>';
    while (box.firstChild) sec.appendChild(box.firstChild);
    document.getElementById('flMem').addEventListener('click', function (e) {
      if (e.target.closest('#flMemOpen')) { openPanel(); return; }
      var b = e.target.closest('button[data-v]'); if (!b) return;
      lsSet(MEM_KEY, b.dataset.v); refreshCfg(); toast(b.dataset.v === '1' ? '长篇记忆已开启' : '长篇记忆已关闭');
    });
    refreshCfg();
    return true;
  }

  /* ============================================================
     启动
     ============================================================ */
  var rq = 0;
  function tick() {
    if (rq) return;
    rq = requestAnimationFrame(function () {
      rq = 0;
      try { paint(); maybeSummarize(); } catch (e) { console.warn('[TWS flow]', e); }
    });
  }
  function init() {
    if (!api() || !D()) { if ((init.n = (init.n || 0) + 1) < 60) setTimeout(init, 80); return; }
    (function waitCfg() { if (!buildCfg() && (waitCfg.n = (waitCfg.n || 0) + 1) < 80) setTimeout(waitCfg, 100); })();
    var chat = document.getElementById('chat');
    if (chat) new MutationObserver(tick).observe(chat, { childList: true });
    setInterval(tick, 4000);
    setInterval(refreshCfg, 6000);
    tick();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(init, 0); });
  else setTimeout(init, 0);

  T.flow = {  memOn: memOn, sumState: sumState, summarize: summarize, openPanel: openPanel, _tick: tick };
  T.memory = { prompt: memPrompt };
})();
