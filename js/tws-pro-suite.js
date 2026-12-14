/* ==========================================================================
   To Writing Studio · Beta V4.2.0 · P0 创作引擎套件（js/tws-pro-suite.js）
   吸收 InkOS & Oh Story 核心长篇与审校能力，深度适配 To 三轨模式：
   1. 本地零 Token「去 AI 味 & 学术套话体检雷达」（De-slop Radar）
   2. 「个人文风指纹」（Style Profile）与章节漂移对照镜
   3. 「作者真相 vs 读者已知」双轨信息差账本 & ≤12KB 写前紧凑状态卡（Epistemic Fog）
   ========================================================================== */
(function () {
  'use strict';

  var doc = document;
  var root = doc.documentElement;
  var STYLE_KEY = 'tws_style_profiles_v1';

  function T() { return window.TWS || {}; }
  function D() { return T().data; }
  function U() { return T().ui; }
  function ico(name) { return (T().icons && T().icons.svg) ? T().icons.svg(name) : ''; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function track() { return root.getAttribute('data-tws-track') || 'novel'; }
  function notify(msg) {
    if (U() && U().toast) U().toast(msg);
    else if (typeof window.toast === 'function') window.toast(msg);
  }

  function jumpToChapter(cid, pos, len) {
    if (!cid) return;
    if (typeof window.showView === 'function') window.showView('v-book');
    if (T().openChapter && (T().currentChapter() !== cid || !doc.getElementById('twsContent'))) {
      T().openChapter(cid);
    }
    if (root.getAttribute('data-device') === 'phone') root.setAttribute('data-m-book', 'edit');
    setTimeout(function () {
      var ta = doc.getElementById('twsContent');
      if (!ta) return;
      ta.focus();
      try { ta.setSelectionRange(pos, pos + len); } catch (e) {}
      var box = doc.getElementById('twsEditor');
      if (box && T().kit && T().kit.caretXY) {
        var c = T().kit.caretXY(ta, pos);
        box.scrollTop = Math.max(0, ta.offsetTop + c.y - box.clientHeight * 0.35);
      }
    }, 280);
  }

  function snippetHtml(text, pos, len) {
    var a = Math.max(0, pos - 20);
    var b = Math.min(text.length, pos + len + 22);
    return (a > 0 ? '…' : '') +
      esc(text.slice(a, pos).replace(/\s+/g, ' ')) +
      '<mark>' + esc(text.slice(pos, pos + len)) + '</mark>' +
      esc(text.slice(pos + len, b).replace(/\s+/g, ' ')) +
      (b < text.length ? '…' : '');
  }

  function getActiveChapters() {
    var d = D();
    if (!d || !d.D || !d.D.activeProject) return [];
    if (U() && typeof U().allChapters === 'function') return U().allChapters(d.D.activeProject);
    return (d.D.chapters || []).filter(function (c) { return c.projectId === d.D.activeProject; });
  }

  /* ========================================================================
     一、本地零 Token「去 AI 味 & 学术套话体检雷达」（De-slop Radar）
     ======================================================================== */
  var AI_CLICHES = [
    { w: '仿佛', tip: '去掉比喻缓冲词，直接写具体的动作、声音或触感。' },
    { w: '似乎', tip: '模型高频模糊副词，改为笃定的观察或让角色自己判断。' },
    { w: '不禁', tip: '删掉“不禁”，直接呈现生理反应或动作本身。' },
    { w: '一丝', tip: 'AI 泛滥量词（如“闪过一丝”），换具体神态细节或直接删去。' },
    { w: '嘴角勾起', tip: '网文/AI 刻板动作，换更符合人物身份的微表情或停顿。' },
    { w: '空气仿佛凝固', tip: '高密度 AI 套句，改写环境里的具体安静声响或动作停滞。' },
    { w: '眼中闪过', tip: '过度使用的镜头词，改为视线落点、眨眼或手部小动作。' },
    { w: '不易察觉', tip: '抽象解释情绪，用外在细节让读者自己“察觉”。' },
    { w: '泛起涟漪', tip: '高频抒情套话，换更贴合当下场景的具象意象。' },
    { w: '深吸一口气', tip: '情绪铺垫高频模板，可删掉或换成更克制的肢体动作。' },
    { w: '不由自主', tip: '直接写身体反应，比告诉读者“不由自主”更有力量。' },
    { w: '下意识', tip: '高频解释性副词，出现过多时直接保留动作本身。' },
    { w: '五味杂陈', tip: '概括情绪的四字套词，拆成两个互相矛盾的具体念头。' },
    { w: '难以言喻', tip: '作者偷懒词，用具体细节让读者体会到那种感受。' },
    { w: '命运的齿轮', tip: '典型 AI 戏剧化旁白，删去后留白更有余味。' },
    { w: '某种程度上', tip: '翻译腔/大模型缓冲语，直接给出明确判断。' },
    { w: '宛如', tip: '书面化高频比喻词，注意全篇频次避免堆砌。' },
    { w: '缓缓', tip: 'AI 慢动作高频副词，过多会拖慢叙事节奏。' }
  ];

  var ACADEMIC_SLOP = [
    { w: '随着社会的发展', tip: '典型论文空壳开篇，直接切入具体研究问题或历史语境。' },
    { w: '随着时代的发展', tip: '空泛宏大叙事，替换为可验证的时间节点与现象背景。' },
    { w: '值得注意的是', tip: '学术套话连接词，直接抛出你的判断与证据。' },
    { w: '不可否认的是', tip: '弱论证套话，改写为“尽管存在……，但本文证据表明……”。' },
    { w: '总而言之', tip: '空洞收束词，在结论段直接呼应引言研究问题。' },
    { w: '综上所述', tip: '机械总结过渡，避免在正文小节频繁出现。' },
    { w: '具有重要的现实意义', tip: '宏大空壳评价，改为具体说明对哪一领域/机制产生何种影响。' },
    { w: '毫无疑问', tip: '绝对化断言，学术写作宜保持审慎并紧跟引证。' },
    { w: '显而易见', tip: '跳过论证的口头禅，请补上推导步骤或实证材料。' },
    { w: '众所周知', tip: '缺乏出处支撑的预设，学术论文应给出来源或界定范围。' },
    { w: '从某种意义上说', tip: '模糊限定语，明确指出是哪一个理论维度。' }
  ];

  var PATTERN_RULES = [
    {
      name: '“不是……而是……”对比套壳',
      re: /不是[^，。！？\n]{1,18}而是/g,
      tip: '大模型最典型的解释性对称句式，高频出现会瞬间暴露 AI 腔；直接正面陈述核心事实即可。'
    },
    {
      name: '“不仅……而且……”递进模板',
      re: /不仅[^，。！？\n]{1,18}而且/g,
      tip: '机械连接词，拆成两句短句更有自然呼吸感。'
    },
    {
      name: 'AI 戏剧性总结腔',
      re: /(这一刻[，,]?(他|她|我|他们)[^。！？\n]{2,20}|这(就是|或许就是)[^。！？\n]{2,18}的意义|从此以后[，,][^。！？\n]{2,18})/g,
      tip: '段尾强行升华/说教收束是典型 AI 腔，删掉总结让画面停在动作或对白上。'
    }
  ];

  function scanDeslop(chapters, isThesis) {
    var hits = [];
    var totalChars = 0;
    var catCount = { cliche: 0, pattern: 0, rhythm: 0, academic: 0 };

    chapters.forEach(function (ch) {
      var text = String(ch.content || '');
      if (!text.trim()) return;
      totalChars += text.replace(/\s/g, '').length;
      var chTitle = ch.title || '待检文本';
      var cid = ch.id || '';

      function paraNoAt(index) {
        var before = text.slice(0, index);
        return (before.match(/\n/g) || []).length + 1;
      }

      /* 1. AI 惯用词扫描 */
      AI_CLICHES.forEach(function (rule) {
        var idx = 0;
        while ((idx = text.indexOf(rule.w, idx)) >= 0) {
          hits.push({
            cat: 'cliche',
            catLabel: 'AI 腔词汇',
            label: rule.w,
            cid: cid,
            chTitle: chTitle,
            para: paraNoAt(idx),
            pos: idx,
            len: rule.w.length,
            snip: snippetHtml(text, idx, rule.w.length),
            raw: text.slice(Math.max(0, idx - 30), Math.min(text.length, idx + rule.w.length + 30)),
            tip: rule.tip
          });
          catCount.cliche++;
          idx += rule.w.length;
        }
      });

      /* 2. 学术空壳词扫描 */
      ACADEMIC_SLOP.forEach(function (rule) {
        var idx = 0;
        while ((idx = text.indexOf(rule.w, idx)) >= 0) {
          hits.push({
            cat: 'academic',
            catLabel: '学术空壳',
            label: rule.w,
            cid: cid,
            chTitle: chTitle,
            para: paraNoAt(idx),
            pos: idx,
            len: rule.w.length,
            snip: snippetHtml(text, idx, rule.w.length),
            raw: text.slice(Math.max(0, idx - 30), Math.min(text.length, idx + rule.w.length + 30)),
            tip: rule.tip
          });
          catCount.academic++;
          idx += rule.w.length;
        }
      });

      /* 3. 机械句式正则 */
      PATTERN_RULES.forEach(function (rule) {
        var re = new RegExp(rule.re.source, 'g'), m;
        while ((m = re.exec(text))) {
          hits.push({
            cat: 'pattern',
            catLabel: '机械句式',
            label: rule.name,
            cid: cid,
            chTitle: chTitle,
            para: paraNoAt(m.index),
            pos: m.index,
            len: m[0].length,
            snip: snippetHtml(text, m.index, m[0].length),
            raw: m[0],
            tip: rule.tip
          });
          catCount.pattern++;
        }
      });

      /* 4. 节奏与标点失衡（破折号泛滥 / 超长段 / 连续三段同词头） */
      var dashMatches = text.match(/——/g) || [];
      var chPlainLen = Math.max(1, text.replace(/\s/g, '').length);
      if (dashMatches.length >= 4 && (dashMatches.length / chPlainLen) * 1000 >= 4) {
        var firstDash = text.indexOf('——');
        hits.push({
          cat: 'rhythm',
          catLabel: '节奏标点',
          label: '破折号密度偏高（' + dashMatches.length + ' 处）',
          cid: cid,
          chTitle: chTitle,
          para: paraNoAt(firstDash),
          pos: firstDash,
          len: 2,
          snip: snippetHtml(text, firstDash, 2),
          raw: text.slice(Math.max(0, firstDash - 24), Math.min(text.length, firstDash + 26)),
          tip: '破折号高频出现是典型 AI 节奏特征，将部分破折号改为句号停顿或直接删去解释语。'
        });
        catCount.rhythm++;
      }

      var paras = [];
      var reP = /[^\n]+/g, mp;
      while ((mp = reP.exec(text))) {
        var trimmed = mp[0].trim();
        if (trimmed) paras.push({ s: trimmed, i: mp.index });
      }

      paras.forEach(function (p, pi) {
        if (p.s.length > 260) {
          hits.push({
            cat: 'rhythm',
            catLabel: '节奏标点',
            label: '超长段（' + p.s.length + ' 字）',
            cid: cid,
            chTitle: chTitle,
            para: paraNoAt(p.i),
            pos: p.i,
            len: Math.min(32, p.s.length),
            snip: snippetHtml(text, p.i, Math.min(24, p.s.length)),
            raw: p.s.slice(0, 60),
            tip: '单段超过 260 字易产生阅读压迫感，可在动作切换或论点推进处拆成两段。'
          });
          catCount.rhythm++;
        }
        if (pi >= 2) {
          var h0 = paras[pi - 2].s.slice(0, 2), h1 = paras[pi - 1].s.slice(0, 2), h2 = p.s.slice(0, 2);
          if (h0.length === 2 && h0 === h1 && h1 === h2 && !/^[“「"（]/.test(h0)) {
            hits.push({
              cat: 'pattern',
              catLabel: '机械句式',
              label: '连续三段以「' + h0 + '」开头',
              cid: cid,
              chTitle: chTitle,
              para: paraNoAt(p.i),
              pos: p.i,
              len: 2,
              snip: snippetHtml(text, p.i, 2),
              raw: p.s.slice(0, 48),
              tip: '连续多段相同词头起笔会显出机械感，可从环境声音、对话或动作反切。'
            });
            catCount.pattern++;
          }
        }
      });
    });

    /* 按位置排序（学术模式下学术空壳置顶） */
    hits.sort(function (a, b) {
      if (isThesis) {
        if (a.cat === 'academic' && b.cat !== 'academic') return -1;
        if (b.cat === 'academic' && a.cat !== 'academic') return 1;
      }
      return a.pos - b.pos;
    });

    /* 计算人味 / 学术纯净度分（0-100） */
    var perK = totalChars > 0 ? (hits.length / totalChars) * 1000 : 0;
    var score = totalChars === 0 ? 100 : Math.max(18, Math.min(100, Math.round(100 - perK * 7.2 - catCount.pattern * 3.5)));
    return {
      totalChars: totalChars,
      hits: hits,
      catCount: catCount,
      score: score
    };
  }

  function openDeslop() {
    var modalFn = U() && U().modal;
    if (typeof modalFn !== 'function') return;

    var curTrack = track();
    var isThesis = curTrack === 'thesis';
    var isNovel = curTrack === 'novel';
    var d = D();
    var curCh = d && T().currentChapter ? d.getChapter(T().currentChapter()) : null;

    var state = {
      scope: curCh && (curCh.content || '').trim() ? 'chapter' : (getActiveChapters().length ? 'book' : 'paste'),
      filter: 'all',
      pasteText: ''
    };

    var bannerText = isNovel
      ? '零 Token 本地瞬时扫描：精准标出 AI 高频套话、机械句式与节奏病；个人小说模式支持单句精修或跳回正文自改。'
      : (isThesis
        ? '学生论文模式 · 学术纯度自检：零 API 消耗，重点排查论文空壳套话与机械衔接，仅作高亮诊断供你亲手锤炼。'
        : '专业作家模式 · 独立文风自检：100% 本地零 AI 介入，仅标出套话与节奏失衡位置，点击即可跳回手稿亲手打磨。');

    var body =
      '<div class="ps-banner">' + ico('radar') + '<span>' + esc(bannerText) + '</span></div>' +
      '<div class="ps-bar">' +
        '<div class="ps-seg" id="dsScopeSeg" role="tablist">' +
          '<button type="button" role="tab" data-ds-scope="chapter" class="' + (state.scope === 'chapter' ? 'on' : '') + '">当前章节</button>' +
          '<button type="button" role="tab" data-ds-scope="book" class="' + (state.scope === 'book' ? 'on' : '') + '">全书扫描</button>' +
          '<button type="button" role="tab" data-ds-scope="paste" class="' + (state.scope === 'paste' ? 'on' : '') + '">自由粘贴检测</button>' +
        '</div>' +
        '<button type="button" class="tws-btn sm ghost" id="dsRescan">重新扫描</button>' +
      '</div>' +
      '<div class="ds-paste-box" id="dsPasteBox"' + (state.scope === 'paste' ? '' : ' hidden') + '>' +
        '<textarea id="dsPasteIn" placeholder="把任意小说段落、散文或论文正文贴在这里，零 Token 瞬时标出 AI 腔与空壳套话……"></textarea>' +
      '</div>' +
      '<div id="dsReport"></div>';

    var m = modalFn(isThesis ? '学术去套话体检雷达 · De-slop' : '去 AI 味体检雷达 · De-slop', body, { footer: false, focus: false });
    m.el.classList.add('tws-ps-modal');

    var $pasteBox = m.el.querySelector('#dsPasteBox');
    var $pasteIn = m.el.querySelector('#dsPasteIn');
    var $rep = m.el.querySelector('#dsReport');
    var lastScan = null;

    function resolveChapters() {
      if (state.scope === 'paste') {
        return [{ id: '', title: '粘贴文本', content: state.pasteText }];
      }
      if (state.scope === 'book') {
        return getActiveChapters();
      }
      var c = D() && T().currentChapter ? D().getChapter(T().currentChapter()) : null;
      if (c) {
        var liveTa = doc.getElementById('twsContent');
        var liveVal = (liveTa && liveTa.dataset.chapterId === c.id) ? liveTa.value : c.content;
        return [{ id: c.id, title: c.title, content: liveVal || '' }];
      }
      return [];
    }

    function renderReport() {
      var chs = resolveChapters();
      lastScan = scanDeslop(chs, isThesis);
      var r = lastScan;

      if (!r.totalChars) {
        $rep.innerHTML = '<div class="ps-empty">' +
          (state.scope === 'paste'
            ? '在上方粘贴任意一段文字，立即开始本地零 Token 扫描。'
            : '当前范围内还没有正文内容。你可以先去书稿写一段，或切到「自由粘贴检测」直接体验。') +
          '</div>';
        return;
      }

      var grade = r.score >= 88 ? '质感干净 · 人类笔感突出' : (r.score >= 70 ? '轻度套话 · 建议微调几处节奏' : 'AI 腔 / 套话偏重 · 建议重点打磨');
      var filtered = state.filter === 'all'
        ? r.hits
        : r.hits.filter(function (h) { return h.cat === state.filter; });

      var cats = [
        ['all', '全部命中', r.hits.length],
        ['cliche', 'AI 腔词汇', r.catCount.cliche],
        ['pattern', '机械句式', r.catCount.pattern],
        ['rhythm', '节奏标点', r.catCount.rhythm],
        ['academic', '学术空壳', r.catCount.academic]
      ];

      $rep.innerHTML =
        '<div class="ds-hero">' +
          '<div class="ds-score-box">' +
            '<div class="ds-score-num">' + r.score + '</div>' +
            '<div class="ds-score-lbl">' + (isThesis ? '学术纯净度' : '人味纯净度') + '</div>' +
          '</div>' +
          '<div class="ds-summary">' +
            '<div class="ds-summary-t"><b>' + esc(grade) + '</b><span>已检 ' + r.totalChars + ' 字 · 定位 ' + r.hits.length + ' 处</span></div>' +
            '<div class="ds-meter"><i style="transform:scaleX(' + (r.score / 100).toFixed(3) + ')"></i></div>' +
            '<div class="ds-cats">' +
              cats.map(function (c) {
                return '<button type="button" class="ds-cat-btn' + (state.filter === c[0] ? ' on' : '') + '" data-ds-cat="' + c[0] + '">' + esc(c[1]) + ' <em>' + c[2] + '</em></button>';
              }).join('') +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="ds-hits">' +
          (filtered.length
            ? filtered.slice(0, 60).map(function (h, idx) {
                return (
                  '<div class="ds-hit" data-hit-idx="' + idx + '" style="--ps-i:' + Math.min(idx, 10) + '">' +
                    '<div class="ds-hit-top">' +
                      '<span class="ds-tag ' + h.cat + '">' + esc(h.catLabel) + ' · ' + esc(h.label) + '</span>' +
                      '<span class="ds-loc">' + esc(h.chTitle) + ' · 第 ' + h.para + ' 段</span>' +
                      '<span class="ds-hit-acts">' +
                        (h.cid ? '<button type="button" class="tws-btn sm ghost" data-ds-jump="' + idx + '">定位到正文</button>' : '') +
                        (isNovel ? '<button type="button" class="tws-btn sm primary" data-ds-fix="' + idx + '">单句精修</button>' : '') +
                      '</span>' +
                    '</div>' +
                    '<div class="ds-snip">' + h.snip + '</div>' +
                    '<div class="ds-advice">建议：' + esc(h.tip) + '</div>' +
                    '<div class="ds-ai-slot"></div>' +
                  '</div>'
                );
              }).join('')
            : '<div class="ps-empty">这一分类下没有发现明显套话或机械句式，保持这种克制自然的笔感。</div>') +
        '</div>';
    }

    function runSingleFix(hit, cardEl, btnEl) {
      var S = window.__ENDF__ && window.__ENDF__.S;
      if (!S || !String(S.apiKey || '').trim()) {
        if (T().requireApiPrompt) T().requireApiPrompt({ nudge: false });
        else notify('请前往配置 API');
        return;
      }
      var slot = cardEl.querySelector('.ds-ai-slot');
      if (!slot) return;
      btnEl.disabled = true;
      btnEl.textContent = '推敲中…';
      slot.innerHTML = '<div class="ds-ai-box">正在结合上下文推敲两版更自然的表达…</div>';

      var prompt = '下面这段小说文字出现了「' + hit.label + '」（问题：' + hit.tip + '）。请只改写这一小段，给出 2 个更自然、去 AI 味、有具体动作和人味的备选改法，用 "1." 和 "2." 编号分行输出，不要其他解释：\n\n' + hit.raw;
      var call = T().checker && T().checker.callLLM;
      if (typeof call !== 'function') {
        slot.innerHTML = '<div class="ds-ai-box">当前环境未加载模型通道，请直接在正文手改。</div>';
        btnEl.disabled = false; btnEl.textContent = '单句精修';
        return;
      }
      call([
        { role: 'system', content: '你是中文文学编辑，擅长把带 AI 腔的句子改成克制自然的人类笔触。只输出两条编号改写结果。' },
        { role: 'user', content: prompt }
      ]).then(function (txt) {
        var lines = String(txt || '').split('\n').map(function (l) {
          return l.replace(/^\s*[12][\.、\)]\s*/, '').trim();
        }).filter(Boolean).slice(0, 2);
        if (!lines.length) lines = [String(txt || '').trim()];
        slot.innerHTML = '<div class="ds-ai-box">' + lines.map(function (ln, i) {
          return '<div class="ds-ai-opt"><span>' + esc(ln) + '</span><button type="button" class="tws-btn sm ghost" data-ds-copy="' + i + '">复制</button></div>';
        }).join('') + '</div>';
        slot.querySelectorAll('[data-ds-copy]').forEach(function (cb) {
          cb.addEventListener('click', function () {
            var val = lines[Number(cb.getAttribute('data-ds-copy'))] || '';
            try { navigator.clipboard.writeText(val); notify('已复制改写句'); } catch (e) { notify('请手动选中复制'); }
          });
        });
      }).catch(function (err) {
        slot.innerHTML = '<div class="ds-ai-box">单句精修失败：' + esc(err && err.message || '请求异常') + '</div>';
      }).finally(function () {
        btnEl.disabled = false;
        btnEl.textContent = '单句精修';
      });
    }

    m.el.addEventListener('click', function (e) {
      var sb = e.target.closest('[data-ds-scope]');
      if (sb) {
        state.scope = sb.getAttribute('data-ds-scope');
        m.el.querySelectorAll('#dsScopeSeg button').forEach(function (x) {
          x.classList.toggle('on', x === sb);
        });
        if ($pasteBox) $pasteBox.hidden = state.scope !== 'paste';
        renderReport();
        return;
      }
      if (e.target.closest('#dsRescan')) {
        renderReport();
        notify('已完成本地瞬时重扫');
        return;
      }
      var cb = e.target.closest('[data-ds-cat]');
      if (cb) {
        state.filter = cb.getAttribute('data-ds-cat');
        renderReport();
        return;
      }
      var jb = e.target.closest('[data-ds-jump]');
      if (jb && lastScan) {
        var list = state.filter === 'all' ? lastScan.hits : lastScan.hits.filter(function (h) { return h.cat === state.filter; });
        var hit = list[Number(jb.getAttribute('data-ds-jump'))];
        if (hit && hit.cid) {
          m.close();
          jumpToChapter(hit.cid, hit.pos, hit.len);
        }
        return;
      }
      var fb = e.target.closest('[data-ds-fix]');
      if (fb && lastScan && isNovel) {
        var list2 = state.filter === 'all' ? lastScan.hits : lastScan.hits.filter(function (h) { return h.cat === state.filter; });
        var hit2 = list2[Number(fb.getAttribute('data-ds-fix'))];
        if (hit2) runSingleFix(hit2, fb.closest('.ds-hit'), fb);
      }
    });

    if ($pasteIn) {
      var pt = 0;
      $pasteIn.addEventListener('input', function () {
        state.pasteText = $pasteIn.value;
        clearTimeout(pt);
        pt = setTimeout(renderReport, 220);
      });
    }

    renderReport();
    if (window.__TWS_MOTION__ && window.__TWS_MOTION__.scanFluid) {
      window.__TWS_MOTION__.scanFluid(m.el);
    }
  }

  /* ========================================================================
     二、个人文风指纹（Style Profile）+ 章节漂移对照镜
     ======================================================================== */
  var STOP_WORDS = {
    '一个': 1, '没有': 1, '什么': 1, '自己': 1, '我们': 1, '他们': 1, '这个': 1, '那个': 1,
    '这样': 1, '知道': 1, '可以': 1, '时候': 1, '已经': 1, '还是': 1, '就是': 1, '不是': 1,
    '但是': 1, '因为': 1, '所以': 1, '如果': 1, '然后': 1, '一样': 1, '一下': 1, '一些': 1,
    '这里': 1, '那里': 1, '现在': 1, '之后': 1, '怎么': 1, '只是': 1, '而且': 1, '虽然': 1,
    '可是': 1, '不过': 1, '觉得': 1, '看着': 1, '说道': 1, '声音': 1, '有些': 1, '一直': 1
  };

  function analyzeStyleMetrics(text) {
    var src = String(text || '').trim();
    var plain = src.replace(/\s/g, '');
    var chars = plain.length;
    if (!chars) return null;

    var paras = src.split(/\n+/).map(function (s) { return s.trim(); }).filter(Boolean);
    var sens = [];
    var reS = /[^。！？!?…\n]+[。！？!?…]*[”」』’"']*/g, ms;
    while ((ms = reS.exec(src))) {
      var st = ms[0].trim();
      if (st.length >= 2) sens.push(st);
    }

    var avgSen = sens.length ? Math.round(chars / sens.length) : chars;
    var shortSen = sens.filter(function (s) { return s.replace(/\s/g, '').length <= 15; }).length;
    var shortRatio = sens.length ? Math.round((shortSen / sens.length) * 100) : 0;
    var avgPara = paras.length ? Math.round(chars / paras.length) : chars;

    var diaChars = 0, qRe = /“[^”]*”|「[^」]*」|"[^"\n]*"/g, mq;
    while ((mq = qRe.exec(src))) diaChars += mq[0].replace(/\s/g, '').length;
    var dialogRatio = Math.round((diaChars / chars) * 100);

    var dePer100 = Number((((plain.split('的').length - 1) / chars) * 100).toFixed(1));
    var dashCount = (src.match(/——/g) || []).length;
    var exclCount = (src.match(/[！!]/g) || []).length;
    var questCount = (src.match(/[？?]/g) || []).length;

    /* 高频词提取 */
    var freq = {};
    if (window.Intl && Intl.Segmenter) {
      try {
        var seg = new Intl.Segmenter('zh', { granularity: 'word' });
        var it = seg.segment(src)[Symbol.iterator](), step;
        while (!(step = it.next()).done) {
          var w = step.value.segment;
          if (step.value.isWordLike && w.length >= 2 && /^[\u4e00-\u9fa5]+$/.test(w) && !STOP_WORDS[w]) {
            freq[w] = (freq[w] || 0) + 1;
          }
        }
      } catch (e) {}
    } else {
      var wRe = /[\u4e00-\u9fa5]{2}/g, mw;
      while ((mw = wRe.exec(src))) {
        if (!STOP_WORDS[mw[0]]) freq[mw[0]] = (freq[mw[0]] || 0) + 1;
      }
    }
    var topWords = Object.keys(freq)
      .filter(function (k) { return freq[k] >= 2; })
      .sort(function (a, b) { return freq[b] - freq[a]; })
      .slice(0, 8);

    /* 自动提炼文风标签 */
    var tags = [];
    if (avgSen <= 18) tags.push('凌厉短句');
    else if (avgSen >= 30) tags.push('从容长句');
    else tags.push('长短错落');

    if (dialogRatio >= 34) tags.push('高对白驱动');
    else if (dialogRatio <= 10) tags.push('沉静叙述流');
    else tags.push('叙议均衡');

    if (dePer100 <= 3.2) tags.push('低修饰克制');
    else if (dePer100 >= 5.8) tags.push('细腻描摹');
    else tags.push('修饰适中');

    if (avgPara <= 65) tags.push('轻快段落节奏');
    else if (avgPara >= 140) tags.push('文学绵密段落');

    return {
      chars: chars,
      avgSen: avgSen,
      shortRatio: shortRatio,
      avgPara: avgPara,
      dialogRatio: dialogRatio,
      dePer100: dePer100,
      punct: { dash: dashCount, excl: exclCount, quest: questCount },
      topWords: topWords,
      archetype: tags.join(' · ')
    };
  }

  function loadAllStyleProfiles() {
    try { return JSON.parse(localStorage.getItem(STYLE_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function saveAllStyleProfiles(map) {
    try { localStorage.setItem(STYLE_KEY, JSON.stringify(map)); } catch (e) {}
  }
  function activePidKey() {
    var d = D();
    return (d && d.D && d.D.activeProject) ? d.D.activeProject : '__default__';
  }
  function getProjectStyle(pid) {
    var all = loadAllStyleProfiles();
    return all[pid || activePidKey()] || null;
  }
  function saveProjectStyle(prof, pid) {
    var all = loadAllStyleProfiles();
    all[pid || activePidKey()] = prof;
    saveAllStyleProfiles(all);
  }

  function openStyleProfile() {
    var modalFn = U() && U().modal;
    if (typeof modalFn !== 'function') return;

    var curTrack = track();
    var isNovel = curTrack === 'novel';
    var pid = activePidKey();
    var prof = getProjectStyle(pid) || {
      metrics: null,
      banned: ['仿佛', '不禁', '一丝', '嘴角勾起', '空气仿佛凝固'],
      guide: '',
      inject: false,
      updatedAt: 0
    };

    var banner = isNovel
      ? '从你的代表章节或样章中零 Token 提取 6 维量化文风指纹；开启底部注入开关后，续写与对话都会贴着你的笔力与禁词红线落笔。'
      : '纯本地自我文风对照镜（零 AI 介入）：量化记录你的句长节奏、对白占比与主动禁用词，随时对照最新一章是否文风漂移。';

    var body =
      '<div class="ps-banner">' + ico('fingerprint') + '<span>' + esc(banner) + '</span></div>' +
      '<div class="ps-bar">' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
          '<button type="button" class="tws-btn sm primary" id="spFromBook">从本书已写章节提取指纹</button>' +
          '<button type="button" class="tws-btn sm ghost" id="spTogglePaste">贴入样章提取</button>' +
        '</div>' +
        '<small id="spUpdated" style="color:var(--mut);font-size:0.75rem"></small>' +
      '</div>' +
      '<div class="ds-paste-box" id="spPasteBox" hidden>' +
        '<textarea id="spPasteIn" placeholder="粘贴 300～5000 字你的代表段落或参考样章，点击下方提取文风指纹……"></textarea>' +
        '<div><button type="button" class="tws-btn sm primary" id="spRunPaste">提取这段样章的文风指纹</button></div>' +
      '</div>' +
      '<div id="spMain"></div>';

    var m = modalFn('个人文风指纹 · Stylus', body, { footer: false, focus: false });
    m.el.classList.add('tws-ps-modal');

    var $main = m.el.querySelector('#spMain');
    var $upd = m.el.querySelector('#spUpdated');
    var $pasteBox = m.el.querySelector('#spPasteBox');
    var $pasteIn = m.el.querySelector('#spPasteIn');

    function renderMain() {
      if ($upd) {
        $upd.textContent = prof.updatedAt ? ('基线样本 ' + (prof.metrics ? prof.metrics.chars : 0) + ' 字 · 已存本地') : '尚未建立基线指纹';
      }
      var mt = prof.metrics;
      if (!mt) {
        $main.innerHTML = '<div class="ps-empty">还没有生成文风指纹。<br>点上方「从本书已写章节提取指纹」或「贴入样章提取」，1 秒量化你的句长、对白与节奏气质。</div>';
        return;
      }

      /* 章节漂移对照 */
      var driftHtml = '';
      var curCh = D() && T().currentChapter ? D().getChapter(T().currentChapter()) : null;
      if (curCh && (curCh.content || '').trim().length >= 120) {
        var liveTa = doc.getElementById('twsContent');
        var chText = (liveTa && liveTa.dataset.chapterId === curCh.id) ? liveTa.value : curCh.content;
        var cm = analyzeStyleMetrics(chText);
        if (cm) {
          var dSen = cm.avgSen - mt.avgSen;
          var dDia = cm.dialogRatio - mt.dialogRatio;
          var banHits = (prof.banned || []).filter(function (w) { return w && chText.indexOf(w) >= 0; });
          driftHtml =
            '<div class="sp-section">' +
              '<div class="sp-section-h"><b>本章文风漂移对照 · 《' + esc(curCh.title) + '》</b><small>对比你的全书基线指纹</small></div>' +
              '<div class="sp-drift">' +
                '<span class="sp-drift-pill' + (Math.abs(dSen) >= 7 ? ' warn' : '') + '">平均句长 ' + cm.avgSen + ' 字（' + (dSen >= 0 ? '+' : '') + dSen + '）</span>' +
                '<span class="sp-drift-pill' + (Math.abs(dDia) >= 14 ? ' warn' : '') + '">对白占比 ' + cm.dialogRatio + '%（' + (dDia >= 0 ? '+' : '') + dDia + '%）</span>' +
                '<span class="sp-drift-pill' + (banHits.length ? ' warn' : '') + '">' + (banHits.length ? '本章触及禁词：' + esc(banHits.join('、')) : '未触及个人禁词') + '</span>' +
              '</div>' +
            '</div>';
        }
      }

      $main.innerHTML =
        '<div class="sp-grid">' +
          '<div class="sp-stat" style="--ps-i:0"><small>平均句长</small><b>' + mt.avgSen + ' 字</b><span>短句（≤15字）占 ' + mt.shortRatio + '%</span><div class="sp-bar-track"><i style="width:' + Math.min(100, mt.avgSen * 2.4) + '%"></i></div></div>' +
          '<div class="sp-stat" style="--ps-i:1"><small>对白占比</small><b>' + mt.dialogRatio + '%</b><span>段均 ' + mt.avgPara + ' 字</span><div class="sp-bar-track"><i style="width:' + Math.min(100, mt.dialogRatio * 1.4) + '%"></i></div></div>' +
          '<div class="sp-stat" style="--ps-i:2"><small>“的”字密度</small><b>' + mt.dePer100 + ' / 百字</b><span>破折号 ' + mt.punct.dash + ' · 问号 ' + mt.punct.quest + '</span><div class="sp-bar-track"><i style="width:' + Math.min(100, mt.dePer100 * 12) + '%"></i></div></div>' +
        '</div>' +
        '<div class="sp-section" style="margin-top:10px">' +
          '<div class="sp-section-h"><b>文风气质纲领</b><small>' + esc(mt.archetype) + '</small></div>' +
          '<input class="tws-i" id="spGuideIn" value="' + esc(prof.guide || mt.archetype) + '" placeholder="例如：冷峻短句、低修饰、重动作和潜台词，结尾留白不总结">' +
          (mt.topWords && mt.topWords.length ? '<div class="sp-chips"><small style="color:var(--mut);font-size:0.71875rem;align-self:center">高频特征词：</small>' + mt.topWords.map(function (w) { return '<span class="sp-chip">' + esc(w) + '</span>'; }).join('') + '</div>' : '') +
        '</div>' +
        '<div class="sp-section" style="margin-top:10px">' +
          '<div class="sp-section-h"><b>个人禁用词黑名单</b><small>绝不希望在正文或 AI 续写中出现的词</small></div>' +
          '<div class="sp-chips" id="spBanChips">' +
            (prof.banned || []).map(function (w, i) {
              return '<span class="sp-chip ban">' + esc(w) + '<button type="button" data-sp-del="' + i + '" aria-label="移除">×</button></span>';
            }).join('') +
          '</div>' +
          '<div style="display:flex;gap:8px;margin-top:4px">' +
            '<input class="tws-i" id="spBanAddIn" placeholder="添加禁词（多个用逗号隔开，如：不由自主, 空气凝固）" style="flex:1">' +
            '<button type="button" class="tws-btn sm ghost" id="spBanAddBtn">+ 添加</button>' +
          '</div>' +
        '</div>' +
        (driftHtml ? '<div style="margin-top:10px">' + driftHtml + '</div>' : '') +
        (isNovel
          ? '<div class="sp-inject-row" style="margin-top:10px">' +
              '<div><b>续写时自动注入个人文风指纹</b><span>将句长区间、对白占比、文风纲领与禁词红线写入创作上下文</span></div>' +
              '<button type="button" class="sk-toggle' + (prof.inject ? ' on' : '') + '" id="spInjectTog" role="switch" aria-checked="' + String(!!prof.inject) + '"><span class="sk-switch" aria-hidden="true"><i></i></span></button>' +
            '</div>'
          : '');

      var guideEl = $main.querySelector('#spGuideIn');
      if (guideEl) {
        guideEl.addEventListener('change', function () {
          prof.guide = guideEl.value.trim();
          saveProjectStyle(prof, pid);
          notify('文风纲领已保存');
        });
      }
      var addBtn = $main.querySelector('#spBanAddBtn');
      var addIn = $main.querySelector('#spBanAddIn');
      function addBanned() {
        if (!addIn) return;
        var parts = addIn.value.split(/[,，、\s]+/).map(function (s) { return s.trim(); }).filter(Boolean);
        if (!parts.length) return;
        prof.banned = prof.banned || [];
        parts.forEach(function (w) { if (prof.banned.indexOf(w) < 0) prof.banned.push(w); });
        addIn.value = '';
        saveProjectStyle(prof, pid);
        renderMain();
      }
      if (addBtn) addBtn.addEventListener('click', addBanned);
      if (addIn) addIn.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); addBanned(); } });

      var inj = $main.querySelector('#spInjectTog');
      if (inj) {
        inj.addEventListener('click', function () {
          prof.inject = !prof.inject;
          inj.classList.toggle('on', prof.inject);
          inj.setAttribute('aria-checked', String(prof.inject));
          saveProjectStyle(prof, pid);
          notify(prof.inject ? '已开启：续写将锚定你的个人文风指纹' : '已关闭文风指纹注入');
        });
      }
    }

    m.el.addEventListener('click', function (e) {
      if (e.target.closest('#spFromBook')) {
        var chs = getActiveChapters();
        var joined = chs.slice(-5).map(function (c) { return c.content || ''; }).join('\n\n').trim();
        if (joined.length < 80) {
          notify('当前作品正文少于 80 字，请先写一段或点「贴入样章提取」');
          return;
        }
        prof.metrics = analyzeStyleMetrics(joined);
        if (!prof.guide && prof.metrics) prof.guide = prof.metrics.archetype;
        prof.updatedAt = Date.now();
        saveProjectStyle(prof, pid);
        renderMain();
        notify('已从本书正文提取个人文风指纹');
        return;
      }
      if (e.target.closest('#spTogglePaste')) {
        if ($pasteBox) $pasteBox.hidden = !$pasteBox.hidden;
        if ($pasteBox && !$pasteBox.hidden && $pasteIn) $pasteIn.focus();
        return;
      }
      if (e.target.closest('#spRunPaste')) {
        var txt = ($pasteIn && $pasteIn.value || '').trim();
        if (txt.length < 60) { notify('请至少贴入 60 字样章以便准确量化'); return; }
        prof.metrics = analyzeStyleMetrics(txt);
        if (prof.metrics) prof.guide = prof.metrics.archetype;
        prof.updatedAt = Date.now();
        saveProjectStyle(prof, pid);
        if ($pasteBox) $pasteBox.hidden = true;
        renderMain();
        notify('已从样章提取个人文风指纹');
        return;
      }
      var del = e.target.closest('[data-sp-del]');
      if (del) {
        var idx = Number(del.getAttribute('data-sp-del'));
        if (Array.isArray(prof.banned)) {
          prof.banned.splice(idx, 1);
          saveProjectStyle(prof, pid);
          renderMain();
        }
      }
    });

    renderMain();
  }

  /* ========================================================================
     三、「作者真相 vs 读者已知」双轨信息差账本 & ≤12KB 写前紧凑状态卡
     ======================================================================== */
  var EPISTEMIC_LABELS = {
    author_only: '仅作者真相 · 严禁剧透',
    char_only: '局部知情 · 限定角色',
    reader_known: '读者与主角已知'
  };

  function normEpistemic(v) {
    return (v === 'author_only' || v === 'char_only') ? v : 'reader_known';
  }

  function buildEpistemicCard(pid) {
    var d = D();
    if (!d || !d.D) return { text: '', bytes: 0, authorOnly: [], charOnly: [], readerKnown: [] };
    var id = pid || d.D.activeProject;
    if (!id) return { text: '', bytes: 0, authorOnly: [], charOnly: [], readerKnown: [] };

    var cards = d.listCards ? d.listCards(id) : [];
    var threads = d.listThreads ? d.listThreads(id).filter(function (t) { return t.status !== 'dropped'; }) : [];

    var authorOnly = [], charOnly = [], readerKnown = [];
    cards.forEach(function (c) {
      var ep = normEpistemic(c.epistemic);
      var item = { type: 'card', id: c.id, name: c.name, kind: (d.CARD_KINDS && d.CARD_KINDS[c.kind]) || '设定', body: c.body || '', epistemic: ep, knowers: c.knowers || '' };
      if (ep === 'author_only') authorOnly.push(item);
      else if (ep === 'char_only') charOnly.push(item);
      else readerKnown.push(item);
    });
    threads.forEach(function (t) {
      var ep = normEpistemic(t.epistemic || (t.status === 'open' ? 'author_only' : 'reader_known'));
      var item = { type: 'thread', id: t.id, name: t.name, kind: t.status === 'done' ? '已回收伏笔' : '未回收伏笔', body: t.note || '', epistemic: ep, knowers: t.knowers || '' };
      if (ep === 'author_only') authorOnly.push(item);
      else if (ep === 'char_only') charOnly.push(item);
      else readerKnown.push(item);
    });

    var lines = [];
    if (authorOnly.length) {
      lines.push('【作者视角真相 · 严禁提前剧透】以下事实目前读者与主角均不知情，绝对禁止在正文或对白中提前直接揭晓或说漏嘴：');
      authorOnly.forEach(function (x) {
        lines.push('- [' + x.kind + '] ' + x.name + (x.body ? '：' + x.body.slice(0, 120) : ''));
      });
    }
    if (charOnly.length) {
      lines.push('【局部知情秘密】以下信息仅列出的角色知道，其余角色均蒙在鼓里：');
      charOnly.forEach(function (x) {
        lines.push('- [' + x.kind + '] ' + x.name + '（知情人：' + (x.knowers || '未指定') + '）' + (x.body ? '：' + x.body.slice(0, 100) : ''));
      });
    }
    if (readerKnown.length) {
      lines.push('【读者当前已知事实】以下设定与进展已向读者公开，可自然呼应：');
      readerKnown.slice(0, 24).forEach(function (x) {
        lines.push('- [' + x.kind + '] ' + x.name + (x.body ? '：' + x.body.slice(0, 90) : ''));
      });
    }

    var text = lines.join('\n');
    /* 严格截断在 12KB 以内（参照 Oh Story ≤12KB 紧凑状态卡上限） */
    var enc = typeof TextEncoder === 'function' ? new TextEncoder() : null;
    while (text.length > 200 && (enc ? enc.encode(text).length : text.length * 3) > 12000) {
      text = text.slice(0, Math.floor(text.length * 0.88)) + '\n…（已按 12KB 上限自动压缩）';
    }
    var bytes = enc ? enc.encode(text).length : text.length * 3;
    return { text: text, bytes: bytes, authorOnly: authorOnly, charOnly: charOnly, readerKnown: readerKnown };
  }

  function updateItemEpistemic(type, id, nextEp, nextKnowers) {
    var d = D();
    if (!d) return;
    if (type === 'card' && d.updateCard) {
      d.updateCard(id, { epistemic: nextEp, knowers: nextKnowers });
      if (U() && U().renderLore) U().renderLore();
    } else if (type === 'thread' && d.updateThread) {
      d.updateThread(id, { epistemic: nextEp, knowers: nextKnowers });
      if (U() && U().renderThreads) U().renderThreads();
    }
  }

  function openEpistemic() {
    var modalFn = U() && U().modal;
    if (typeof modalFn !== 'function') return;
    var d = D();
    var pid = d && d.D && d.D.activeProject;
    if (!pid) { notify('请先去「书稿」建一部作品，再管理作者/读者双轨信息差'); return; }

    var curTrack = track();
    var isNovel = curTrack === 'novel';
    var banner = isNovel
      ? '区分「作者上帝真相」与「读者当前已知」：个人小说模式续写时自动携带 ≤12KB 紧凑状态卡，严防 AI 让角色提前剧透秘密。'
      : '双轨信息差账本：清晰标注哪些真相只有作者知晓、哪些秘密仅限特定角色知情，写悬疑、推理与群像线绝不写乱（纯本地管理）。';

    var body =
      '<div class="ps-banner">' + ico('eyeSplit') + '<span>' + esc(banner) + '</span></div>' +
      '<div id="epMain"></div>';

    var m = modalFn('作者 / 读者双轨信息差 · Fog', body, { footer: false, focus: false });
    m.el.classList.add('tws-ps-modal');
    var $main = m.el.querySelector('#epMain');

    function renderLedger() {
      var st = buildEpistemicCard(pid);
      var kb = (st.bytes / 1024).toFixed(2);
      var pct = Math.min(100, Math.round((st.bytes / 12288) * 100));

      function renderCol(title, sub, list) {
        return (
          '<div class="ep-col">' +
            '<div class="ep-col-h"><b>' + esc(title) + '</b><span>' + esc(sub) + ' · ' + list.length + '</span></div>' +
            (list.length
              ? list.map(function (it) {
                  return (
                    '<div class="ep-card ' + it.epistemic + '" data-ep-type="' + it.type + '" data-ep-id="' + esc(it.id) + '">' +
                      '<div class="ep-card-top"><b>' + esc(it.name) + '</b><span class="ep-kind">' + esc(it.kind) + '</span></div>' +
                      (it.body ? '<p>' + esc(it.body) + '</p>' : '') +
                      '<div class="ep-card-ctrl">' +
                        '<select data-ep-sel aria-label="切换知情范围">' +
                          '<option value="author_only"' + (it.epistemic === 'author_only' ? ' selected' : '') + '>仅作者真相</option>' +
                          '<option value="char_only"' + (it.epistemic === 'char_only' ? ' selected' : '') + '>指定角色知情</option>' +
                          '<option value="reader_known"' + (it.epistemic === 'reader_known' ? ' selected' : '') + '>读者已知</option>' +
                        '</select>' +
                        (it.epistemic === 'char_only'
                          ? '<input type="text" data-ep-knowers value="' + esc(it.knowers) + '" placeholder="知情角色名（如：沈砚）">'
                          : '') +
                      '</div>' +
                    '</div>'
                  );
                }).join('')
              : '<div class="ps-empty" style="padding:14px 6px">暂无条目</div>') +
          '</div>'
        );
      }

      $main.innerHTML =
        '<div class="ep-budget">' +
          '<div class="ep-budget-top"><b>写前紧凑上下文状态卡预算（上限 12 KB）</b><span>' + kb + ' KB / 12.00 KB</span></div>' +
          '<div class="ds-meter"><i style="transform:scaleX(' + (pct / 100).toFixed(3) + ')"></i></div>' +
        '</div>' +
        '<div class="ep-cols" style="margin-top:10px">' +
          renderCol('作者真相 · 严禁剧透', 'Author Truth', st.authorOnly) +
          renderCol('局部知情秘密', 'Characters', st.charOnly) +
          renderCol('读者当前已知', 'Reader Known', st.readerKnown) +
        '</div>' +
        '<details style="margin-top:10px">' +
          '<summary style="cursor:pointer;font-size:0.78125rem;color:var(--ink);font-weight:500">预览紧凑写前状态卡（' + (isNovel ? '续写时自动注入防剧透红线' : '供独立核对') + '）</summary>' +
          '<div class="ep-preview" style="margin-top:8px">' + esc(st.text || '（当前作品暂无设定卡或伏笔条目，去「故事设定」或「伏笔」新建后会自动归类到这里）') + '</div>' +
        '</details>';
    }

    $main.addEventListener('change', function (e) {
      var card = e.target.closest('[data-ep-id]');
      if (!card) return;
      var type = card.getAttribute('data-ep-type');
      var id = card.getAttribute('data-ep-id');
      var sel = card.querySelector('[data-ep-sel]');
      var kn = card.querySelector('[data-ep-knowers]');
      updateItemEpistemic(type, id, sel ? sel.value : 'reader_known', kn ? kn.value.trim() : '');
      renderLedger();
      notify('信息差视角已更新');
    });

    renderLedger();
  }

  /* ========================================================================
     四、供个人小说模式续写自动注入的紧凑上下文块（≤12KB 信息差 + 个人文风指纹）
     ======================================================================== */
  function buildContextBlock(pid) {
    /* 专业作家模式严禁 AI 写正文，学生论文模式不注入小说设定信息差 */
    if (track() !== 'novel') return '';
    var parts = [];

    var ep = buildEpistemicCard(pid);
    if (ep.authorOnly.length || ep.charOnly.length) {
      parts.push(ep.text);
    }

    var sp = getProjectStyle(pid);
    if (sp && sp.inject && sp.metrics) {
      var m = sp.metrics;
      var sLines = [
        '【个人文风指纹锚定】请严格贴合以下作者个人文风特征落笔：',
        '- 文风纲领：' + (sp.guide || m.archetype),
        '- 量化节奏：平均句长约 ' + m.avgSen + ' 字（短句占比约 ' + m.shortRatio + '%），对白占比约 ' + m.dialogRatio + '%，段均约 ' + m.avgPara + ' 字。'
      ];
      if (sp.banned && sp.banned.length) {
        sLines.push('- 禁用词红线（严禁在正文中出现）：' + sp.banned.join('、'));
      }
      parts.push(sLines.join('\n'));
    }

    return parts.length ? '\n\n' + parts.join('\n\n') : '';
  }

  window.TWS = window.TWS || {};
  window.TWS.proSuite = {
    openDeslop: openDeslop,
    openStyleProfile: openStyleProfile,
    openEpistemic: openEpistemic,
    buildContextBlock: buildContextBlock,
    epistemicLabels: EPISTEMIC_LABELS,
    normEpistemic: normEpistemic
  };
})();
