/* ==========================================================================
   To Writing Studio · Beta V4.2.0 · 首页三大差异化创作模块（js/tws-home.js）
   - 01 专业作家（Auctor）：极简独立执笔；保留 API 供专业版塔罗与纯灵感入戏，严格阉割 AI 代写与直接写入正文
   - 02 个人小说（Fabula）：自由写作；全部功能不受限制，保持原样
   - 03 学生论文与文章（Thesis）：剔除塔罗与入戏改为「认识自己」；新增中国古典文化集与专业论文爬取分析（禁直接复制进正文）
   ========================================================================== */
(function () {
  'use strict';

  var doc = document;
  var root = doc.documentElement;
  var TRACK_KEY = 'tws_home_track_v1';

  function ico(name, cls) {
    if (window.TWS && window.TWS.icons) return window.TWS.icons.svg(name, cls);
    return '';
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function claudeTrackArtSvg(trackId) {
    if (trackId === 'pro') {
      return (
        '<svg class="hm-cl-svg hm-cl-pro" viewBox="0 0 96 96" fill="none" aria-hidden="true">' +
          '<circle class="cl-wash" cx="46" cy="50" r="28"/>' +
          '<path class="cl-guide" d="M20 72.5 H76"/>' +
          '<path class="cl-ink-wave" d="M23 67.5 C31 61.5 37 73.5 45.5 67.5 C53.5 61.8 60.5 71 71 65.5" pathLength="100"/>' +
          '<g class="cl-nib">' +
            '<path class="cl-nib-body" d="M40.5 61.5 L51.5 33.5 L65.5 47.5 L40.5 61.5 Z"/>' +
            '<path class="cl-nib-collar" d="M52.5 32.5 L66.5 46.5 L72.5 40.5 C74.5 38.5 74.5 35.2 72.5 33.2 L65.8 26.5 C63.8 24.5 60.5 24.5 58.5 26.5 Z"/>' +
            '<path class="cl-ink" d="M40.5 61.5 L52.5 49.5"/>' +
            '<circle class="cl-dot-ac" cx="54.2" cy="47.8" r="2.3"/>' +
          '</g>' +
          '<g class="cl-spark">' +
            '<path class="cl-ac-stroke" d="M29 27 V37 M24 32 H34 M25.5 28.5 L32.5 35.5 M32.5 28.5 L25.5 35.5"/>' +
          '</g>' +
        '</svg>'
      );
    }
    if (trackId === 'thesis') {
      return (
        '<svg class="hm-cl-svg hm-cl-thesis" viewBox="0 0 96 96" fill="none" aria-hidden="true">' +
          '<circle class="cl-wash" cx="48" cy="49" r="28"/>' +
          '<g class="cl-orbit">' +
            '<circle class="cl-orbit-ring" cx="48" cy="49" r="30.5"/>' +
            '<circle class="cl-dot-ac" cx="48" cy="18.5" r="2.4"/>' +
          '</g>' +
          '<circle class="cl-bezel" cx="48" cy="49" r="20.5"/>' +
          '<path class="cl-ticks" d="M48 31.5 V34.5 M48 63.5 V66.5 M30.5 49 H33.5 M62.5 49 H65.5"/>' +
          '<g class="cl-needle">' +
            '<path class="cl-needle-n" d="M48 34.5 L52.8 49 L48 46.8 L43.2 49 Z"/>' +
            '<path class="cl-needle-s" d="M48 63.5 L52.8 49 L48 51.2 L43.2 49 Z"/>' +
            '<circle class="cl-pivot" cx="48" cy="49" r="2.4"/>' +
          '</g>' +
          '<g class="cl-leaf">' +
            '<path class="cl-leaf-fill" d="M68 29 C70 21 77 18 82 19 C81 24 77 30 68 29 Z"/>' +
            '<path class="cl-ac-stroke" d="M66.5 30.5 L78 21.5"/>' +
          '</g>' +
        '</svg>'
      );
    }
    /* novel: open minimalist storybook + iconic Claude organic starburst */
    return (
      '<svg class="hm-cl-svg hm-cl-novel" viewBox="0 0 96 96" fill="none" aria-hidden="true">' +
        '<circle class="cl-wash" cx="48" cy="47" r="28"/>' +
        '<g class="cl-starburst">' +
          '<path class="cl-burst-ray" d="M48 16.5 V39.5 M36.5 28 H59.5 M39.9 19.9 L56.1 36.1 M56.1 19.9 L39.9 36.1"/>' +
          '<circle class="cl-burst-core" cx="48" cy="28" r="2.8"/>' +
        '</g>' +
        '<circle class="cl-drift-a" cx="29.5" cy="28" r="2.1"/>' +
        '<circle class="cl-drift-b" cx="67.5" cy="31" r="1.7"/>' +
        '<g class="cl-book">' +
          '<g class="cl-page-l">' +
            '<path class="cl-page-fill" d="M48 73 C40.5 68 30 66.5 20.5 69.5 V46.5 C30 43.5 40.5 45 48 50.5 Z"/>' +
            '<path class="cl-page-lines" d="M27 53.5 C32.5 52.3 37.5 53 42 55.2 M27 60 C32.5 58.8 37.5 59.5 42 61.7"/>' +
          '</g>' +
          '<g class="cl-page-r">' +
            '<path class="cl-page-fill" d="M48 73 C55.5 68 66 66.5 75.5 69.5 V46.5 C66 43.5 55.5 45 48 50.5 Z"/>' +
            '<path class="cl-page-lines" d="M69 53.5 C63.5 52.3 58.5 53 54 55.2 M69 60 C63.5 58.8 58.5 59.5 54 61.7"/>' +
          '</g>' +
          '<path class="cl-ink" d="M48 50.5 V73"/>' +
        '</g>' +
      '</svg>'
    );
  }

  var TRACKS = {
    pro: {
      id: 'pro',
      no: '01',
      icon: 'auctor',
      name: '专业作家',
      lat: 'Auctor',
      shortDesc: '极简独立执笔 · 纯灵感塔罗与入戏',
      stageSub: '为重视文字主权的职业写作者打造：极简独立编写，保留 API 支撑纯灵感塔罗与角色对戏，绝不代写或直接采纳进正文。',
      ruleBanner: '专业作家模式已开启：隐藏 AI 代写输入台与一键写入正文；灵感塔罗与角色入戏仅提供意象/对白灵感，正文 100% 由你独立执笔。',
      tags: ['极简独立写', '纯灵感塔罗', '禁直写正文'],
      primaryBtn: { label: '进入独立书稿 →', ico: 'book', act: 'go:v-book' },
      secondaryBtn: { label: '模式说明', ico: 'shield', act: 'detail:pro' },
      cards: [
        {
          ico: 'book',
          title: '沉浸独立手稿',
          badge: '无 AI 介入',
          desc: '直接进入分卷章节纸面独立落笔，保留字数目标、版本历史对比与本地自动备份。',
          act: 'go:v-book'
        },
        {
          ico: 'tarot',
          title: '灵感塔罗 · 作家版',
          badge: '只供灵感',
          desc: '抽一张文学意象牌，仅析意象隐喻与叙事张力（可借 API 做纯评注），不介入正文写作。',
          act: 'tarot'
        },
        {
          ico: 'persona',
          title: '角色入戏 · 对话灵感',
          badge: '不可直采正文',
          desc: '和笔下人物对戏体察口吻与潜台词，仅保留灵感回放与设定更新，禁止直接写入正文。',
          act: 'persona'
        }
      ],
      workflow: [
        ['01', '极简无干扰手稿台', '自动收起 AI 代写输入台与正文采纳入口，回归纯粹的纸墨书桌与章节独立撰写。'],
        ['02', '灵感塔罗 · 专业作家版', '保留 API 解读能力，但仅提供结构张力、意象对照与主题启发，绝不生成正文句子。'],
        ['03', '角色入戏 · 纯对话灵感', '通过与角色过招打磨人物立体度，戏后仅支持回看灵感或更新人物设定，严禁直接覆盖书稿。']
      ]
    },
    novel: {
      id: 'novel',
      no: '02',
      icon: 'fabula',
      name: '个人小说',
      lat: 'Fabula',
      shortDesc: '自由写作 · 全功能无限制',
      stageSub: '保持 To Writing Studio 完整自由体验：AI 协作续写、一键采纳入章、完整版塔罗、入戏提纯、灵光深度思考全部开放。',
      ruleBanner: '个人小说模式 · 全部创作功能与 AI 协作能力完全开放，没有任何限制，随心自由落笔。',
      tags: ['自由创作', '全功能开放', '完整塔罗入戏'],
      primaryBtn: { label: '指令模板开写 →', ico: 'template', act: 'template' },
      secondaryBtn: { label: '玩法总览', ico: 'fabula', act: 'detail:novel' },
      cards: [
        {
          ico: 'chat',
          title: '雨夜独白开篇',
          badge: 'AI 自由续写',
          desc: '用克制的环境光影和小动作写出人物未说出口的动摇，点击直接送入输入台开写。',
          seed: '给我三个「雨夜独白」风格的开篇写法方向，保留克制、细腻的文学情绪，用声音、光线和小动作替代直白心理独白。'
        },
        {
          ico: 'auctor',
          title: '对白去书面化',
          badge: '润色与采纳',
          desc: '把像说明书一样的台词改出呼吸感、停顿与潜台词，满意后可一键采纳进书稿。',
          seed: '接下来我贴一段故事对白，现在读起来有点书面化、像在念设定，请帮我改成更自然、有停顿和潜台词的人物对白。'
        },
        {
          ico: 'fabula',
          title: '三个剧情转折',
          badge: '灵感推演',
          desc: '卡文时快速推演三条意料之外、情理之中的后续走向，并各附一段试写开头。',
          seed: '我现在写到一段瓶颈，接下来我简述当前局面，请你给出三个截然不同但合乎逻辑的剧情转折方向，并各附一段 150 字的试写开头。'
        }
      ],
      workflow: [
        ['01', '全功能 AI 对话协作', '自由调用模型续写、改写对白、开启灵光深度思考与故事大脑自动提取设定。'],
        ['02', '一键采纳与无缝同步', '对话中满意的段落可直接一键采纳入书稿章节，自动保留修改前版本快照。'],
        ['03', '完整版塔罗与角色入戏', '抽命运塔罗直接送进下段剧情，或通过角色入戏提纯对白直接写入本章草稿。']
      ]
    },
    thesis: {
      id: 'thesis',
      no: '03',
      icon: 'thesis',
      name: '学生论文',
      lat: 'Thesis',
      shortDesc: '典籍论文分析 · 认识自己',
      stageSub: '面向学术论文与深度文章：集成中国古典文化典籍与专业论文抓取讲解（严禁直接复制进正文），并将娱乐工具替换为「认识自己」。',
      ruleBanner: '学生论文与文章模式：已剔除塔罗与入戏，替换为「认识自己」；典籍与专业论文分析仅供理解转述，严禁直接复制进正文。',
      tags: ['典籍论文爬虫', '禁直接复制', '认识自己'],
      primaryBtn: { label: '典籍与论文分析 →', ico: 'scholar', act: 'scholar:all' },
      secondaryBtn: { label: '认识自己', ico: 'self', act: 'self' },
      cards: [
        {
          ico: 'classics',
          title: '中国古典文化集',
          badge: '分析讲解 · 禁抄',
          desc: '检索《论语》《文心雕龙》《道德经》《人间词话》等典籍，拆解义理结构与引证规范。',
          act: 'scholar:classic'
        },
        {
          ico: 'scholar',
          title: '专业论文抓取分析',
          badge: '实时检索 · 禁抄',
          desc: '实时爬取 OpenAlex / Crossref 等开放学术库论文并结构化讲解，仅支持自主转述记笔记。',
          act: 'scholar:paper'
        },
        {
          ico: 'self',
          title: '认识自己',
          badge: '替代塔罗入戏',
          desc: '梳理研究语境、当前阶段与思维惯性盲区，用三个苏格拉底式提问锚定你真正的论点。',
          act: 'self'
        }
      ],
      workflow: [
        ['01', '先「认识自己」锚定论点', '做一次 30 秒学术自省定位，分清“题目太宽”还是“文献散乱”，明确核心研究问题。'],
        ['02', '抓取典籍与专业论文分析', '检索中国古典文化典籍与专业学术论文，阅读四段式主旨与结构讲解，严禁直接复制进正文。'],
        ['03', '自主转述沉淀为文献卡', '用自己的语言总结要点存入设定库文献卡，再回到论文稿件完成逻辑严密的独立写作。']
      ]
    }
  };

  var TRACK_ORDER = ['pro', 'novel', 'thesis'];

  var QUOTES = [
    ['文章千古事，得失寸心知。', '杜甫'],
    ['Nulla dies sine linea.', '无一日不落笔'],
    ['文章本天成，妙手偶得之。', '陆游'],
    ['Verba volant, scripta manent.', '言语飞逝，文字长存'],
    ['Festina lente.', '从容地快'],
    ['两句三年得，一吟双泪流。', '贾岛'],
    ['笔落惊风雨，诗成泣鬼神。', '杜甫']
  ];

  function loadTrack() {
    try {
      var saved = localStorage.getItem(TRACK_KEY);
      if (saved && TRACKS[saved]) return saved;
    } catch (e) {}
    return 'novel';
  }

  function saveTrack(id) {
    try { localStorage.setItem(TRACK_KEY, id); } catch (e) {}
  }

  var activeTrack = loadTrack();

  function toast(msg) {
    if (window.TWS && window.TWS.ui && typeof window.TWS.ui.toast === 'function') {
      window.TWS.ui.toast(msg);
    }
  }

  function syncGlobalTrackAttr() {
    root.dataset.twsTrack = activeTrack;
    var pill = doc.getElementById('twsTrackPill');
    var tr = TRACKS[activeTrack] || TRACKS.novel;
    if (pill) {
      pill.innerHTML = ico(tr.icon) + '<span>' + esc(tr.name) + '</span><span class="tws-track-caret" aria-hidden="true">▾</span>';
      pill.title = '当前模式：' + tr.name + '（点击随时切换三大创作模块）';
    }
    var menu = doc.getElementById('twsTrackMenu');
    if (menu) {
      menu.querySelectorAll('[data-track-opt]').forEach(function (btn) {
        var on = btn.getAttribute('data-track-opt') === activeTrack;
        btn.classList.toggle('on', on);
        btn.setAttribute('aria-checked', String(on));
      });
    }
    var cfgSeg = doc.getElementById('stTrackSeg');
    if (cfgSeg) {
      cfgSeg.querySelectorAll('[data-cfg-track]').forEach(function (btn) {
        var on = btn.getAttribute('data-cfg-track') === activeTrack;
        btn.classList.toggle('on', on);
        btn.setAttribute('aria-pressed', String(on));
      });
    }
    var cfgRule = doc.getElementById('stTrackRule');
    if (cfgRule) cfgRule.textContent = tr.ruleBanner;
    var mSeg = doc.getElementById('mTrackSeg');
    if (mSeg) {
      mSeg.querySelectorAll('[data-m-track]').forEach(function (btn) {
        var on = btn.getAttribute('data-m-track') === activeTrack;
        btn.classList.toggle('on', on);
        btn.setAttribute('aria-pressed', String(on));
      });
    }
    try {
      window.dispatchEvent(new CustomEvent('tws:trackchange', { detail: { track: activeTrack } }));
    } catch (e) {}
  }

  function todayQuoteText() {
    var d = new Date();
    var day = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5);
    var q = QUOTES[day % QUOTES.length];
    return q[0] + ' · ' + q[1];
  }

  function gatherSnapshot() {
    var api = window.__ENDF__;
    var S = (api && api.S) || {};
    var D = window.TWS && window.TWS.data;
    var snap = {
      hasKey: !!(S.apiKey && String(S.apiKey).trim()),
      model: S.model || '未选择模型',
      bookName: '',
      chapterTitle: '',
      bookWords: 0,
      chapterCount: 0,
      cardCount: 0,
      openThreads: 0,
      todayWords: 0,
      goal: 2000,
      fontScale: 100
    };

    try {
      if (window.__TWS_FONT_SCALE__) snap.fontScale = window.__TWS_FONT_SCALE__.get();
    } catch (e) {}

    if (D && D.D) {
      var pid = D.D.activeProject;
      var proj = pid ? D.getProject(pid) : null;
      if (!proj && D.D.projects && D.D.projects.length) {
        proj = D.D.projects[0];
        pid = proj.id;
      }
      snap.todayWords = typeof D.todayWords === 'function' ? D.todayWords() : 0;
      snap.goal = D.D.goal || 2000;
      if (proj) {
        snap.bookName = proj.name || '未命名作品';
        snap.bookWords = typeof D.projectWords === 'function' ? D.projectWords(pid) : 0;
        snap.chapterCount = typeof D.projectChapterCount === 'function' ? D.projectChapterCount(pid) : 0;
        var cards = typeof D.listCards === 'function' ? D.listCards(pid) : [];
        snap.cardCount = cards.length;
        var threads = typeof D.listThreads === 'function' ? D.listThreads(pid) : [];
        snap.openThreads = threads.filter(function (t) { return t.status !== 'done'; }).length;
        var ch = D.D.activeChapter && typeof D.getChapter === 'function' ? D.getChapter(D.D.activeChapter) : null;
        if (ch && ch.title) snap.chapterTitle = ch.title;
      }
    }
    return snap;
  }

  function buildToolsForTrack(trackId, snap) {
    var wordsStr = snap.bookWords.toLocaleString('zh-CN');
    if (trackId === 'pro') {
      return [
        { ico: 'radar', title: '去 AI 味雷达', sub: '零 Token 自检套话', act: 'pro:deslop' },
        { ico: 'fingerprint', title: '个人文风指纹', sub: '纯本地对照漂移', act: 'pro:style' },
        { ico: 'eyeSplit', title: '作者读者信息差', sub: snap.openThreads ? snap.openThreads + ' 条伏笔追踪' : '悬疑秘密账本', act: 'pro:epistemic' }
      ];
    }
    if (trackId === 'novel') {
      return [
        { ico: 'radar', title: '去 AI 味雷达', sub: '精准定位 + 单句精修', act: 'pro:deslop' },
        { ico: 'fingerprint', title: '个人文风指纹', sub: '量化提取 · 可注入续写', act: 'pro:style' },
        { ico: 'eyeSplit', title: '双轨信息差', sub: '≤12KB 写前防剧透卡', act: 'pro:epistemic' }
      ];
    }
    /* thesis */
    return [
      { ico: 'radar', title: '学术去套话雷达', sub: '零 Token 排查空壳句', act: 'pro:deslop' },
      { ico: 'fingerprint', title: '论文文风对照镜', sub: '检查学术语体一致性', act: 'pro:style' },
      { ico: 'book', title: '论文稿件', sub: snap.chapterCount ? snap.chapterCount + ' 节 · ' + wordsStr + ' 字' : '分节撰稿大纲', act: 'go:v-book' }
    ];
  }

  function buildStatusForTrack(trackId, snap) {
    var pct = snap.goal > 0 ? Math.min(100, Math.round((snap.todayWords / snap.goal) * 100)) : 0;
    var todayStr = snap.todayWords.toLocaleString('zh-CN');
    var goalStr = snap.goal.toLocaleString('zh-CN');
    var themeLabel = root.getAttribute('data-theme') === 'light' ? '昼读' : '夜读';

    if (trackId === 'pro') {
      return {
        name: snap.bookName ? '独立手稿 · 《' + snap.bookName + '》' : '极简独立写作台',
        meta: '今日 ' + todayStr + ' / ' + goalStr + ' 字',
        sub: snap.bookName
          ? (snap.chapterTitle ? '当前章：' + snap.chapterTitle + ' · ' : '') + '全书 ' + snap.bookWords.toLocaleString('zh-CN') + ' 字 · API ' + (snap.hasKey ? '已就绪（供塔罗与入戏）' : '未配置')
          : '极简无打扰环境：正文 100% 独立落笔，随时调用作家版塔罗或纯灵感入戏。',
        pct: pct
      };
    }

    if (trackId === 'thesis') {
      return {
        name: snap.bookName ? '论文文稿 · ' + snap.bookName : '学术论文与文章工作区',
        meta: '今日 ' + todayStr + ' 字 · ' + themeLabel + ' ' + snap.fontScale + '%',
        sub: snap.bookName
          ? (snap.chapterTitle ? '当前章节：' + snap.chapterTitle : '共 ' + snap.chapterCount + ' 节 · 已归档 ' + snap.cardCount + ' 条自主转述文献卡')
          : '可先用「认识自己」聚焦研究问题，再抓取典籍与专业论文做结构化理解分析。',
        pct: pct
      };
    }

    return {
      name: snap.bookName ? '《' + snap.bookName + '》' : '自由灵感书桌',
      meta: '今日 ' + todayStr + ' / ' + goalStr + ' 字',
      sub: snap.bookName
        ? (snap.chapterTitle ? '上次写到：' + snap.chapterTitle : '全功能自由协作，满意段落可一键采纳入书稿。')
        : '无限制自由写作：在下方直接和 AI 构思续写，或随时抽塔罗、进角色入戏。',
      pct: pct
    };
  }

  function buildStageInnerHtml(trackId, snap) {
    var tr = TRACKS[trackId] || TRACKS.novel;
    var status = buildStatusForTrack(tr.id, snap);
    var tools = buildToolsForTrack(tr.id, snap);

    var cardsHtml = tr.cards.map(function (c, idx) {
      var dataAttr = c.seed ? ('data-hm-seed="' + esc(c.seed) + '"') : ('data-hm-act="' + esc(c.act) + '"');
      var featuredCls = idx === 0 ? ' hm-prompt-featured' : '';
      return (
        '<button type="button" class="hm-prompt' + featuredCls + '" ' + dataAttr + '>' +
          '<span class="hm-prompt-top">' +
            '<span class="hm-prompt-ico">' + ico(c.ico) + '</span>' +
            '<span class="hm-prompt-badge">' + esc(c.badge) + '</span>' +
            '<span class="hm-prompt-ar" aria-hidden="true">↗</span>' +
          '</span>' +
          '<span class="hm-prompt-body">' +
            '<span class="hm-prompt-t">' + esc(c.title) + '</span>' +
            '<span class="hm-prompt-d">' + esc(c.desc) + '</span>' +
          '</span>' +
          (idx === 0 ? '<span class="hm-prompt-foot">立即进入此工作流</span>' : '') +
        '</button>'
      );
    }).join('');

    var toolsHtml = tools.map(function (t) {
      return (
        '<button type="button" class="hm-tile" data-hm-act="' + esc(t.act) + '">' +
          '<span class="hm-tile-ico">' + ico(t.ico) + '</span>' +
          '<b>' + esc(t.title) + '</b>' +
          '<span>' + esc(t.sub) + '</span>' +
        '</button>'
      );
    }).join('');

    return (
      '<div class="hm-stage-head">' +
        '<div class="hm-stage-title">' +
          '<h2>' + ico(tr.icon) + '<span>' + esc(tr.no) + ' · ' + esc(tr.name) + '工作台</span></h2>' +
          '<p>' + esc(tr.stageSub) + '</p>' +
        '</div>' +
        '<div class="hm-stage-actions">' +
          '<button type="button" class="hm-cta secondary" data-hm-act="' + esc(tr.secondaryBtn.act) + '">' + ico(tr.secondaryBtn.ico) + '<span>' + esc(tr.secondaryBtn.label) + '</span></button>' +
          '<button type="button" class="hm-cta primary" data-hm-act="' + esc(tr.primaryBtn.act) + '">' + ico(tr.primaryBtn.ico) + '<span>' + esc(tr.primaryBtn.label) + '</span></button>' +
        '</div>' +
      '</div>' +
      '<div class="hm-mode-rule">' + ico(tr.id === 'pro' ? 'lock' : (tr.id === 'thesis' ? 'shield' : 'fabula')) + '<span>' + esc(tr.ruleBanner) + '</span></div>' +
      '<div class="hm-prompts hm-bento">' + cardsHtml + '</div>' +
      '<div class="hm-lower">' +
        '<div class="hm-status-box">' +
          '<div class="hm-status-top">' +
            '<span class="hm-status-name">' + esc(status.name) + '</span>' +
            '<span class="hm-status-meta">' + esc(status.meta) + '</span>' +
          '</div>' +
          '<div class="hm-status-sub">' + esc(status.sub) + '</div>' +
          '<div class="hm-progress" aria-hidden="true"><i style="width:' + status.pct + '%"></i></div>' +
        '</div>' +
        '<div class="hm-tools">' + toolsHtml + '</div>' +
      '</div>'
    );
  }

  function buildHubHtml(snap) {
    var engineStatus = snap.hasKey ? esc(snap.model) : '配置创作引擎';

    var tracksHtml = TRACK_ORDER.map(function (id) {
      var tr = TRACKS[id];
      var on = id === activeTrack;
      return (
        '<button type="button" role="tab" class="hm-track' + (on ? ' on' : '') + '" data-hm-track="' + tr.id + '" aria-selected="' + String(on) + '">' +
          '<span class="hm-track-art" aria-hidden="true">' +
            claudeTrackArtSvg(tr.id) +
          '</span>' +
          '<span class="hm-track-name"><b>' + esc(tr.name) + '</b></span>' +
          '<span class="hm-track-bar" aria-hidden="true"></span>' +
        '</button>'
      );
    }).join('');

    return (
      '<div class="hm-head">' +
        '<div class="hm-hero-top">' +
          '<div class="hm-hero-copy">' +
            '<h1 class="hm-hero-title">让故事，在此发生</h1>' +
            '<p class="em-d">三大专属创作模式：界面、权限与工具随身份即时切换。</p>' +
          '</div>' +
          '<div class="hm-hero-aside">' +
            '<button type="button" class="hm-engine-badge' + (snap.hasKey ? '' : ' need-cfg') + '" data-hm-act="go:v-cfg" title="打开创作引擎、夜读配色与整体字号设置">' +
              '<i class="hm-dot" aria-hidden="true"></i>' +
              '<span>' + engineStatus + '</span>' +
            '</button>' +
            '<span class="hm-quote">' + esc(todayQuoteText()) + '</span>' +
          '</div>' +
        '</div>' +
      '</div>' +

      '<section class="hm-tracks-wrap" aria-label="三大创作模块">' +
        '<div class="hm-tracks" id="twsHomeTrackSeg" role="tablist" aria-label="选择创作模块">' +
          tracksHtml +
        '</div>' +
      '</section>' +

      '<section class="hm-stage" id="twsHomeStage" role="tabpanel" aria-label="当前模块工作台">' +
        buildStageInnerHtml(activeTrack, snap) +
      '</section>'
    );
  }

  function mountProBar() {
    var vChat = doc.getElementById('v-chat');
    if (!vChat || doc.getElementById('twsProBar')) return;
    var bar = doc.createElement('div');
    bar.id = 'twsProBar';
    bar.className = 'tws-pro-bar';
    bar.innerHTML =
      '<div class="tws-pro-bar-l">' +
        ico('auctor') +
        '<span><b>专业作家 · 极简独立写作</b>（AI 不介入正文，保留 API 支撑纯灵感塔罗与入戏）</span>' +
      '</div>' +
      '<div class="tws-pro-bar-r">' +
        '<button type="button" class="hm-cta secondary" data-pro-act="switch">' + ico('swap') + '<span>切换模块</span></button>' +
        '<button type="button" class="hm-cta secondary" data-pro-act="tarot">' + ico('tarot') + '<span>灵感塔罗</span></button>' +
        '<button type="button" class="hm-cta secondary" data-pro-act="persona">' + ico('persona') + '<span>对话入戏</span></button>' +
        '<button type="button" class="hm-cta primary" data-pro-act="book">' + ico('book') + '<span>独立书稿 →</span></button>' +
      '</div>';
    bar.addEventListener('click', function (e) {
      var b = e.target.closest('[data-pro-act]');
      if (!b) return;
      var a = b.getAttribute('data-pro-act');
      if (a === 'switch') openTrackMenuFrom(b);
      else if (a === 'book') handleAction('go:v-book');
      else if (a === 'tarot') handleAction('tarot');
      else if (a === 'persona') handleAction('persona');
    });
    vChat.appendChild(bar);
  }

  var supportsPopover = 'popover' in HTMLElement.prototype;
  var supportsInvoker = typeof HTMLButtonElement !== 'undefined' && 'commandForElement' in HTMLButtonElement.prototype;
  var supportsFocusGroup = 'focusGroup' in HTMLElement.prototype;
  var supportsAnchor = typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('position-area: block-end');
  var trackMenuEnterOnOpen = false;
  var trackMenuPointerOpen = false;
  var trackMenuAnchorOverride = null;
  var trackMenuCloseTimer = 0;

  function isTrackMenuOpen(menu) {
    if (!menu) return false;
    if (supportsPopover) {
      try { return menu.matches(':popover-open'); } catch (e) {}
    }
    return menu.classList.contains('is-open');
  }

  function placeTrackMenuFallback(menu, anchorEl) {
    if (!menu || !anchorEl || supportsAnchor) return;
    var r = anchorEl.getBoundingClientRect();
    var vw = window.innerWidth || 1024;
    var vh = window.innerHeight || 768;
    var mw = menu.offsetWidth || 292;
    var mh = menu.offsetHeight || 260;
    var left = Math.min(Math.max(12, r.right - mw), Math.max(12, vw - mw - 12));
    var top = r.bottom + 8;
    if (top + mh > vh - 12 && r.top - mh - 8 >= 12) {
      top = r.top - mh - 8;
    } else if (top + mh > vh - 12) {
      top = Math.max(12, vh - mh - 12);
    }
    menu.style.left = Math.round(left) + 'px';
    menu.style.top = Math.round(top) + 'px';
  }

  function openTrackMenuFrom(anchorEl) {
    var pill = doc.getElementById('twsTrackPill');
    var menu = doc.getElementById('twsTrackMenu');
    if (!menu) {
      mountHeaderTrackPill();
      pill = doc.getElementById('twsTrackPill');
      menu = doc.getElementById('twsTrackMenu');
    }
    if (!menu) return;
    trackMenuAnchorOverride = anchorEl || pill;
    if (supportsPopover) {
      if (isTrackMenuOpen(menu)) {
        menu.hidePopover();
      } else {
        try {
          menu.showPopover({ source: trackMenuAnchorOverride || pill });
        } catch (e) {
          menu.showPopover();
        }
      }
    } else {
      var nextOpen = !isTrackMenuOpen(menu);
      menu.classList.toggle('is-open', nextOpen);
      if (pill) pill.setAttribute('aria-expanded', String(nextOpen));
      if (nextOpen) placeTrackMenuFallback(menu, trackMenuAnchorOverride || pill);
    }
  }

  function closeTrackMenu(restoreFocus) {
    var pill = doc.getElementById('twsTrackPill');
    var menu = doc.getElementById('twsTrackMenu');
    if (!menu || !isTrackMenuOpen(menu)) return;
    if (supportsPopover) {
      try { menu.hidePopover(); } catch (e) {}
    } else {
      menu.classList.remove('is-open');
      if (pill) pill.setAttribute('aria-expanded', 'false');
    }
    if (restoreFocus && pill && pill.isConnected) {
      pill.focus({ preventScroll: true });
    }
  }

  function openModuleOverviewHome() {
    closeTrackMenu(false);
    var chat = doc.getElementById('chat');
    if (chat && chat.querySelector(':scope > .empty')) {
      if (typeof window.showView === 'function') window.showView('v-chat');
      chat.scrollTop = 0;
      return;
    }
    var fresh = doc.getElementById('studioNew');
    if (fresh) {
      fresh.click();
    } else if (typeof window.showView === 'function') {
      window.showView('v-chat');
    }
    if (chat) chat.scrollTop = 0;
  }

  function buildTrackMenuHtml() {
    var items = TRACK_ORDER.map(function (id) {
      var tr = TRACKS[id];
      var on = id === activeTrack;
      return (
        '<button type="button" role="menuitemradio" class="tws-track-opt' + (on ? ' on' : '') + '" data-track-opt="' + tr.id + '" aria-checked="' + String(on) + '">' +
          '<span class="tws-track-opt-ico" data-opt-track="' + tr.id + '" aria-hidden="true">' + ico(tr.icon) + '</span>' +
          '<span class="tws-track-opt-copy">' +
            '<b>' + esc(tr.no) + ' · ' + esc(tr.name) + '</b>' +
            '<small>' + esc(tr.shortDesc) + '</small>' +
          '</span>' +
        '</button>'
      );
    }).join('');
    return (
      '<div class="tws-track-menu-list" focusgroup="menu nomemory" aria-labelledby="twsTrackPill">' +
        '<div class="tws-track-menu-h">切换三大创作模块</div>' +
        '<div role="group" aria-label="三大创作模块">' + items + '</div>' +
        '<hr aria-hidden="true">' +
        '<button type="button" class="tws-track-home-btn" data-track-action="home">' +
          '<span class="tws-track-opt-ico" aria-hidden="true">' + ico('fabula') + '</span>' +
          '<span class="tws-track-opt-copy">' +
            '<b>打开模块总览首页</b>' +
            '<small>保留当前书稿与历史对话，新建空白页浏览全部入口</small>' +
          '</span>' +
        '</button>' +
      '</div>'
    );
  }

  function bindTrackMenuFallbackNav(group) {
    if (!group || supportsFocusGroup) return;
    group.setAttribute('role', 'menu');
    group.querySelectorAll('button:not([role])').forEach(function (item) {
      item.setAttribute('role', 'menuitem');
    });
    group.addEventListener('keydown', function (event) {
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp' && event.key !== 'Home' && event.key !== 'End') return;
      var items = Array.prototype.slice.call(group.querySelectorAll('button')).filter(function (item) {
        return !item.disabled && item.getAttribute('aria-disabled') !== 'true';
      });
      if (!items.length) return;
      var current = items.indexOf(doc.activeElement);
      var next;
      if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = items.length - 1;
      else if (current < 0) next = event.key === 'ArrowUp' ? items.length - 1 : 0;
      else next = (current + (event.key === 'ArrowUp' ? -1 : 1) + items.length) % items.length;
      event.preventDefault();
      event.stopImmediatePropagation();
      items[next].focus({ preventScroll: true });
    }, true);
  }

  function mountHeaderTrackPill() {
    var head = doc.getElementById('stHead');
    if (!head || doc.getElementById('twsTrackPill')) return;
    var tools = head.querySelector('.st-tools');
    if (!tools) return;

    var pill = doc.createElement('button');
    pill.type = 'button';
    pill.id = 'twsTrackPill';
    pill.className = 'tws-track-pill';
    pill.setAttribute('aria-haspopup', 'menu');
    pill.setAttribute('aria-expanded', 'false');
    if (supportsInvoker) {
      pill.setAttribute('commandfor', 'twsTrackMenu');
      pill.setAttribute('command', 'toggle-popover');
    } else if (supportsPopover) {
      pill.setAttribute('popovertarget', 'twsTrackMenu');
    }

    var menu = doc.createElement('div');
    menu.id = 'twsTrackMenu';
    menu.className = 'tws-track-menu';
    menu.setAttribute('popover', 'auto');
    menu.innerHTML = buildTrackMenuHtml();

    var list = menu.querySelector('.tws-track-menu-list');
    bindTrackMenuFallbackNav(list);

    pill.addEventListener('pointerdown', function () {
      trackMenuPointerOpen = true;
      trackMenuAnchorOverride = pill;
    });

    pill.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
        trackMenuPointerOpen = false;
        trackMenuAnchorOverride = pill;
        trackMenuEnterOnOpen = true;
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (isTrackMenuOpen(menu)) {
            var first = menu.querySelector('button');
            if (first) first.focus({ preventScroll: true });
          } else {
            pill.click();
          }
        }
      }
    });

    if (!supportsInvoker && !supportsPopover) {
      pill.addEventListener('click', function (e) {
        e.stopPropagation();
        openTrackMenuFrom(pill);
      });
      doc.addEventListener('click', function (e) {
        if (isTrackMenuOpen(menu) && !menu.contains(e.target) && !pill.contains(e.target)) {
          closeTrackMenu(false);
        }
      });
    }

    menu.addEventListener('toggle', function (e) {
      var open = e && e.newState ? e.newState === 'open' : isTrackMenuOpen(menu);
      pill.setAttribute('aria-expanded', String(open));
      if (open) {
        clearTimeout(trackMenuCloseTimer);
        if (!supportsAnchor) {
          placeTrackMenuFallback(menu, trackMenuAnchorOverride || pill);
        }
        if (trackMenuEnterOnOpen && !trackMenuPointerOpen) {
          var activeBtn = menu.querySelector('[data-track-opt="' + activeTrack + '"]') || menu.querySelector('button');
          if (activeBtn) activeBtn.focus({ preventScroll: true });
        }
      } else {
        trackMenuAnchorOverride = null;
      }
      trackMenuEnterOnOpen = false;
      trackMenuPointerOpen = false;
    });

    menu.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeTrackMenu(true);
      } else if (e.key === 'Tab') {
        closeTrackMenu(false);
      }
    });

    menu.addEventListener('click', function (e) {
      var opt = e.target.closest('[data-track-opt]');
      if (opt) {
        var nextId = opt.getAttribute('data-track-opt');
        if (nextId && TRACKS[nextId]) {
          var changed = nextId !== activeTrack;
          if (changed) switchTrack(nextId, null, { toast: true });
          clearTimeout(trackMenuCloseTimer);
          trackMenuCloseTimer = setTimeout(function () {
            closeTrackMenu(false);
          }, changed ? 160 : 40);
        }
        return;
      }
      var act = e.target.closest('[data-track-action="home"]');
      if (act) {
        openModuleOverviewHome();
      }
    });

    window.addEventListener('resize', function () {
      if (!supportsAnchor && isTrackMenuOpen(menu)) {
        placeTrackMenuFallback(menu, trackMenuAnchorOverride || pill);
      }
    });

    tools.insertBefore(menu, tools.firstChild);
    tools.insertBefore(pill, menu);
    syncGlobalTrackAttr();
  }

  function mountSettingsTrackSwitcher() {
    var body = doc.querySelector('#v-cfg .cfg-body');
    if (!body || doc.getElementById('stTrackSec')) return;
    var firstSec = body.querySelector('.cfg-sec');
    if (!firstSec) return;
    var wrap = doc.createElement('div');
    wrap.className = 'st-track-sec';
    wrap.id = 'stTrackSec';
    wrap.innerHTML =
      '<div class="cfg-label"><span class="sq"></span>创作模块 <span class="lat" style="margin-left:6px;color:var(--mut)">Modus</span></div>' +
      '<div class="st-tseg" id="stTrackSeg" role="group" aria-label="切换三大创作模块">' +
        TRACK_ORDER.map(function (id) {
          var tr = TRACKS[id];
          var on = id === activeTrack;
          return '<button type="button" class="' + (on ? 'on' : '') + '" data-cfg-track="' + tr.id + '" aria-pressed="' + String(on) + '">' +
            ico(tr.icon) + '<span>' + esc(tr.name) + '</span><small>' + esc(tr.no) + '</small>' +
          '</button>';
        }).join('') +
      '</div>' +
      '<p class="st-track-rule" id="stTrackRule">' + esc((TRACKS[activeTrack] || TRACKS.novel).ruleBanner) + '</p>';
    wrap.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-cfg-track]');
      if (!btn) return;
      var nextId = btn.getAttribute('data-cfg-track');
      if (nextId && nextId !== activeTrack) {
        switchTrack(nextId, null, { toast: true });
      }
    });
    firstSec.insertBefore(wrap, firstSec.firstChild);
    if (window.__TWS_MOTION__ && typeof window.__TWS_MOTION__.scanFluid === 'function') {
      window.__TWS_MOTION__.scanFluid(wrap);
    }
    syncGlobalTrackAttr();
  }

  function applySeed(text) {
    var ta = doc.getElementById('input');
    if (!ta) return;
    ta.value = text;
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    if (window.__ENDF__ && typeof window.__ENDF__.autosize === 'function') {
      window.__ENDF__.autosize();
    }
    ta.focus();
  }

  function openTrackDetail(trackId) {
    var tr = TRACKS[trackId] || TRACKS.novel;
    var modalFn = window.TWS && window.TWS.ui && window.TWS.ui.modal;
    if (typeof modalFn !== 'function') return;

    var body =
      '<div class="hm-detail">' +
        '<p class="hm-detail-lead">' + esc(tr.stageSub) + '</p>' +
        '<div class="hm-detail-steps">' +
          tr.workflow.map(function (st) {
            return '<div class="hm-detail-step"><i>' + esc(st[0]) + '</i><div><b>' + esc(st[1]) + '</b><span>' + esc(st[2]) + '</span></div></div>';
          }).join('') +
        '</div>' +
      '</div>';

    var okLabel = tr.id === 'pro' ? '进入独立书稿' : (tr.id === 'thesis' ? '打开典籍与论文分析' : '回到自由创作');
    modalFn(tr.no + ' · ' + tr.name + '模式说明', body, {
      okText: okLabel,
      onOk: function () {
        if (tr.id === 'pro') handleAction('go:v-book');
        else if (tr.id === 'thesis') handleAction('scholar:all');
      }
    });
  }

  function handleAction(act) {
    if (!act) return;
    if (act.indexOf('go:') === 0) {
      var view = act.slice(3);
      if (typeof window.showView === 'function') window.showView(view);
      return;
    }
    if (act.indexOf('detail:') === 0) {
      openTrackDetail(act.slice(7));
      return;
    }
    if (act.indexOf('scholar:') === 0) {
      var kind = act.slice(8);
      if (window.TWS && window.TWS.scholar) {
        window.TWS.scholar.open(kind === 'classic' ? '' : (kind === 'paper' ? '叙事学' : ''));
        if (kind === 'classic' || kind === 'paper') {
          setTimeout(function () {
            var tab = doc.querySelector('#scSourceSeg [data-src="' + kind + '"]');
            if (tab) tab.click();
          }, 60);
        }
      }
      return;
    }
    if (act === 'self') {
      if (window.TWS && window.TWS.scholar) window.TWS.scholar.openSelf();
      return;
    }
    if (act === 'pro:deslop') {
      if (window.TWS && window.TWS.proSuite) window.TWS.proSuite.openDeslop();
      return;
    }
    if (act === 'pro:style') {
      if (window.TWS && window.TWS.proSuite) window.TWS.proSuite.openStyleProfile();
      return;
    }
    if (act === 'pro:epistemic') {
      if (window.TWS && window.TWS.proSuite) window.TWS.proSuite.openEpistemic();
      return;
    }
    if (act === 'template') {
      var tpl = doc.getElementById('twsBtnTpl');
      if (tpl) tpl.click();
      return;
    }
    if (act === 'tarot') {
      if (window.TWS && window.TWS.fun && typeof window.TWS.fun.openTarot === 'function') {
        window.TWS.fun.openTarot();
      } else {
        var dice = doc.getElementById('fnDiceBtn');
        if (dice) dice.click();
      }
      return;
    }
    if (act === 'persona') {
      if (window.TWS && window.TWS.persona && typeof window.TWS.persona.open === 'function') {
        window.TWS.persona.open();
      } else {
        var ru = doc.getElementById('fnRuBtn');
        if (ru) ru.click();
      }
      return;
    }
    if (act === 'thesis-polish') {
      applySeed('【学生论文与文章 · 学术去 AI 腔润色】请帮我审修接下来贴出的段落：去除套话与空洞过渡，强化因果逻辑与克制的学术语体，绝不编造任何文献或数据，并逐条说明修改理由（仅作润色建议供我吸收改写）：');
    }
  }

  function mountBgLayers() {
    var atm = doc.querySelector('.studio-atmosphere');
    if (!atm || atm.querySelector('.tws-bg-layer')) return;
    var frag = doc.createDocumentFragment();
    TRACK_ORDER.forEach(function (id) {
      var layer = doc.createElement('div');
      layer.className = 'tws-bg-layer';
      layer.setAttribute('data-bg-track', id);
      layer.setAttribute('aria-hidden', 'true');
      frag.appendChild(layer);
    });
    atm.appendChild(frag);
    /* 先将当前已显示的背景无缝切给叠化层（此时无 transition 避免首帧闪动），下一帧再开启柔和交叉淡化 */
    atm.classList.add('tws-bg-ready');
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        atm.classList.add('tws-bg-animated');
      });
    });
    /* 预加载并后台解码三张背景板，确保首次切换模块时零解码白闪/黑闪 */
    TRACK_ORDER.forEach(function (id) {
      try {
        var img = new Image();
        img.decoding = 'async';
        img.src = 'bg/track-' + id + '.jpg?v=4.2.0-r1';
        if (typeof img.decode === 'function') {
          img.decode().catch(function () {});
        }
      } catch (e) {}
    });
  }

  function playTrackSwitchFx(trackId) {
    try {
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    } catch (e) {}
    /* 背景已由三层 GPU 常驻叠化层平滑过渡，此处只叠加该模块专属特色意境光效（海风丝带 / 星云光晕 / 竹林晨光） */
    doc.querySelectorAll('.tws-track-fx').forEach(function (n) { n.remove(); });
    var fx = doc.createElement('div');
    fx.className = 'tws-track-fx fx-' + trackId;
    fx.setAttribute('aria-hidden', 'true');
    doc.body.appendChild(fx);
    setTimeout(function () { fx.remove(); }, 660);
  }

  function switchTrack(nextId, em, opts) {
    if (!nextId || !TRACKS[nextId]) return;
    var prevId = activeTrack;
    activeTrack = nextId;
    saveTrack(activeTrack);
    syncGlobalTrackAttr();
    playTrackSwitchFx(activeTrack);

    var targetEm = em || doc.querySelector('#chat > .empty');
    if (targetEm) {
      targetEm.querySelectorAll('[data-hm-track]').forEach(function (b) {
        var on = b.getAttribute('data-hm-track') === activeTrack;
        b.classList.toggle('on', on);
        b.setAttribute('aria-selected', String(on));
      });
      var stage = targetEm.querySelector('#twsHomeStage');
      if (stage) {
        stage.innerHTML = buildStageInnerHtml(activeTrack, gatherSnapshot());
        stage.classList.remove('hm-switching', 'hm-swap-pro', 'hm-swap-novel', 'hm-swap-thesis');
        void stage.offsetWidth;
        stage.classList.add('hm-switching', 'hm-swap-' + activeTrack);
      }
    }
    if (window.__TWS_MOTION__ && typeof window.__TWS_MOTION__.resyncFluid === 'function') {
      window.__TWS_MOTION__.resyncFluid(true);
    }
    if (opts && opts.toast && prevId !== activeTrack) {
      var tr = TRACKS[activeTrack];
      if (tr) toast('已切换至「' + tr.name + '」模式');
    }
  }

  /* ============================================================
     Apple 风格悬停长停原位展开 · 离开原轨迹收回（模块介绍浮卡）
     ============================================================ */
  var peekState = {
    dwellTimer: 0,
    leaveTimer: 0,
    dwellBtn: null,
    el: null,
    originBtn: null,
    trackId: '',
    closing: false,
    openAnim: null,
    closeAnim: null,
    innerAnim: null,
    arriveTimer: 0
  };

  function peekReduced() {
    try {
      return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) {
      return false;
    }
  }

  function clearPeekTimers() {
    if (peekState.dwellTimer) { clearTimeout(peekState.dwellTimer); peekState.dwellTimer = 0; }
    if (peekState.leaveTimer) { clearTimeout(peekState.leaveTimer); peekState.leaveTimer = 0; }
    if (peekState.arriveTimer) { clearTimeout(peekState.arriveTimer); peekState.arriveTimer = 0; }
    peekState.dwellBtn = null;
  }

  function peekAnchorEl(btn) {
    if (!btn || !btn.isConnected) return null;
    return btn.querySelector('.hm-track-art') || btn;
  }

  function releaseOriginBtn(btn, pulse) {
    if (!btn || !btn.isConnected) return;
    btn.removeAttribute('data-hm-peek-open');
    var anchor = peekAnchorEl(btn);
    if (pulse && anchor && !peekReduced()) {
      anchor.classList.remove('tws-dock-pulse');
      void anchor.offsetWidth;
      anchor.classList.add('tws-dock-pulse');
      setTimeout(function () { anchor.classList.remove('tws-dock-pulse'); }, 360);
    }
  }

  function hardDestroyPeek() {
    clearPeekTimers();
    if (peekState.openAnim) { try { peekState.openAnim.cancel(); } catch (e) {} peekState.openAnim = null; }
    if (peekState.closeAnim) { try { peekState.closeAnim.cancel(); } catch (e) {} peekState.closeAnim = null; }
    if (peekState.innerAnim) { try { peekState.innerAnim.cancel(); } catch (e) {} peekState.innerAnim = null; }
    if (peekState.originBtn) {
      releaseOriginBtn(peekState.originBtn, false);
      peekState.originBtn = null;
    }
    if (peekState.el) {
      peekState.el.remove();
      peekState.el = null;
    }
    peekState.trackId = '';
    peekState.closing = false;
  }

  function calcPeekDelta(fromRect, toRect) {
    var fx = fromRect.left + fromRect.width * 0.5;
    var fy = fromRect.top + fromRect.height * 0.5;
    var tx = toRect.left + toRect.width * 0.5;
    var ty = toRect.top + toRect.height * 0.5;
    return {
      dx: fx - tx,
      dy: fy - ty,
      sx: Math.max(0.28, Math.min(0.96, fromRect.width / Math.max(1, toRect.width))),
      sy: Math.max(0.24, Math.min(0.96, fromRect.height / Math.max(1, toRect.height)))
    };
  }

  function closeTrackPeek(immediate) {
    clearPeekTimers();
    var el = peekState.el;
    if (!el) return;
    if (immediate || peekState.closing) {
      if (immediate) hardDestroyPeek();
      return;
    }

    peekState.closing = true;
    el.classList.add('is-closing');
    el.style.pointerEvents = 'none';
    if (peekState.openAnim) { try { peekState.openAnim.cancel(); } catch (e) {} peekState.openAnim = null; }
    if (peekState.innerAnim) { try { peekState.innerAnim.cancel(); } catch (e) {} peekState.innerAnim = null; }

    var originBtn = peekState.originBtn;
    if (originBtn && !originBtn.isConnected && peekState.trackId) {
      originBtn = doc.querySelector('#twsHomeTrackSeg [data-hm-track="' + peekState.trackId + '"]');
    }
    var fromRect = el.getBoundingClientRect();
    var anchor = peekAnchorEl(originBtn);
    var targetRect = anchor ? anchor.getBoundingClientRect() : null;
    var validTarget = targetRect && targetRect.width >= 24 && targetRect.height >= 24;

    if (peekReduced() || !validTarget || typeof el.animate !== 'function') {
      releaseOriginBtn(originBtn, false);
      if (typeof el.animate === 'function') {
        var fade = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, easing: 'ease-out', fill: 'forwards' });
        fade.onfinish = fade.oncancel = function () {
          if (peekState.el === el) hardDestroyPeek();
        };
      } else {
        hardDestroyPeek();
      }
      return;
    }

    var delta = calcPeekDelta(targetRect, fromRect);
    var inner = el.querySelector('.hm-peek-inner');
    if (inner && typeof inner.animate === 'function') {
      peekState.innerAnim = inner.animate([
        { opacity: 1, transform: 'translate3d(0,0,0)' },
        { opacity: 0, transform: 'translate3d(0,-4px,0)' }
      ], {
        duration: 140,
        easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
        fill: 'forwards'
      });
    }

    var dur = 320;
    var arrived = false;
    peekState.arriveTimer = setTimeout(function () {
      if (arrived) return;
      arrived = true;
      releaseOriginBtn(originBtn, true);
    }, Math.round(dur * 0.72));

    var anim = el.animate([
      { transform: 'translate3d(0,0,0) scale(1,1)', opacity: 1, offset: 0 },
      { transform: 'translate3d(' + (delta.dx * 0.74).toFixed(1) + 'px,' + (delta.dy * 0.74).toFixed(1) + 'px,0) scale(' + (1 - (1 - delta.sx) * 0.74).toFixed(4) + ',' + (1 - (1 - delta.sy) * 0.74).toFixed(4) + ')', opacity: 0.9, offset: 0.68 },
      { transform: 'translate3d(' + delta.dx.toFixed(1) + 'px,' + delta.dy.toFixed(1) + 'px,0) scale(' + delta.sx.toFixed(4) + ',' + delta.sy.toFixed(4) + ')', opacity: 0, offset: 1 }
    ], {
      duration: dur,
      easing: 'cubic-bezier(0.32, 0.72, 0, 1)',
      fill: 'forwards'
    });
    peekState.closeAnim = anim;
    anim.onfinish = anim.oncancel = function () {
      if (!arrived) {
        arrived = true;
        releaseOriginBtn(originBtn, false);
      }
      if (peekState.el === el) hardDestroyPeek();
    };
  }

  function schedulePeekLeave() {
    if (peekState.leaveTimer) clearTimeout(peekState.leaveTimer);
    peekState.leaveTimer = setTimeout(function () {
      peekState.leaveTimer = 0;
      closeTrackPeek(false);
    }, 140);
  }

  function openTrackPeek(trackBtn, em) {
    if (!trackBtn || !trackBtn.isConnected) return;
    var trackId = trackBtn.getAttribute('data-hm-track');
    var tr = TRACKS[trackId];
    if (!tr) return;

    if (peekState.el && !peekState.closing && peekState.trackId === trackId) {
      if (peekState.leaveTimer) { clearTimeout(peekState.leaveTimer); peekState.leaveTimer = 0; }
      return;
    }

    hardDestroyPeek();

    var anchor = peekAnchorEl(trackBtn);
    var originRect = anchor ? anchor.getBoundingClientRect() : trackBtn.getBoundingClientRect();
    if (originRect.width < 24 || originRect.height < 24) return;

    var isCurrent = trackId === activeTrack;
    var el = doc.createElement('div');
    el.className = 'hm-track-peek';
    el.setAttribute('data-peek-track', trackId);
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', tr.name + '模块介绍');

    var tagsHtml = tr.tags.map(function (tg) {
      return '<span class="hm-peek-tag">' + esc(tg) + '</span>';
    }).join('');

    var stepsHtml = tr.workflow.map(function (st) {
      return (
        '<li class="hm-peek-step">' +
          '<i aria-hidden="true">' + esc(st[0]) + '</i>' +
          '<span>' + esc(st[1]) + '</span>' +
        '</li>'
      );
    }).join('');

    el.innerHTML =
      '<div class="hm-peek-inner">' +
        '<div class="hm-peek-head">' +
          '<span class="hm-peek-art" aria-hidden="true">' +
            claudeTrackArtSvg(trackId) +
          '</span>' +
          '<div class="hm-peek-title">' +
            '<div class="hm-peek-title-row">' +
              '<b>' + esc(tr.name) + '</b>' +
              '<span class="hm-peek-pill' + (isCurrent ? ' on' : '') + '">' + (isCurrent ? '当前模式' : '模式 ' + esc(tr.no)) + '</span>' +
            '</div>' +
            '<span class="hm-peek-sub">' + esc(tr.shortDesc) + '</span>' +
          '</div>' +
        '</div>' +
        '<p class="hm-peek-desc">' + esc(tr.stageSub) + '</p>' +
        '<div class="hm-peek-tags">' + tagsHtml + '</div>' +
        '<ul class="hm-peek-steps">' + stepsHtml + '</ul>' +
        '<div class="hm-peek-foot">' +
          (isCurrent
            ? '<span class="hm-peek-state-note">正在此创作模式中</span>'
            : '<button type="button" class="hm-peek-btn primary" data-peek-act="switch">切换至「' + esc(tr.name) + '」</button>') +
          '<button type="button" class="hm-peek-btn ghost" data-peek-act="detail">完整说明</button>' +
        '</div>' +
      '</div>';

    doc.body.appendChild(el);

    /* 计算最终锚定位置：自然居中包覆源模块卡片并严守视口 16px 安全边距 */
    var vw = window.innerWidth || 1280;
    var vh = window.innerHeight || 800;
    var peekW = Math.min(352, vw - 32);
    el.style.width = peekW + 'px';
    var measured = el.getBoundingClientRect();
    var peekH = measured.height;

    var left = originRect.left + (originRect.width - peekW) * 0.5;
    left = Math.max(16, Math.min(vw - peekW - 16, left));
    var top = originRect.top - 12;
    if (top + peekH > vh - 16) {
      top = Math.max(16, originRect.bottom - peekH + 12);
    }
    top = Math.max(16, Math.min(vh - peekH - 16, top));

    el.style.left = Math.round(left) + 'px';
    el.style.top = Math.round(top) + 'px';

    peekState.el = el;
    peekState.originBtn = trackBtn;
    peekState.trackId = trackId;
    peekState.closing = false;
    trackBtn.setAttribute('data-hm-peek-open', '1');

    el.addEventListener('pointerenter', function () {
      if (peekState.leaveTimer) { clearTimeout(peekState.leaveTimer); peekState.leaveTimer = 0; }
    });
    el.addEventListener('pointerleave', function () {
      schedulePeekLeave();
    });
    el.addEventListener('click', function (ev) {
      var act = ev.target && ev.target.closest ? ev.target.closest('[data-peek-act]') : null;
      if (!act) return;
      var kind = act.getAttribute('data-peek-act');
      closeTrackPeek(false);
      if (kind === 'switch') {
        if (trackId !== activeTrack) switchTrack(trackId, em);
      } else if (kind === 'detail') {
        openTrackDetailModal(trackId);
      }
    });

    var destRect = el.getBoundingClientRect();
    var inner = el.querySelector('.hm-peek-inner');

    if (peekReduced() || typeof el.animate !== 'function') {
      if (typeof el.animate === 'function') {
        el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'ease-out', fill: 'backwards' });
      }
      return;
    }

    var delta = calcPeekDelta(originRect, destRect);
    peekState.openAnim = el.animate([
      {
        transform: 'translate3d(' + delta.dx.toFixed(1) + 'px,' + delta.dy.toFixed(1) + 'px,0) scale(' + delta.sx.toFixed(4) + ',' + delta.sy.toFixed(4) + ')',
        opacity: 0.72
      },
      {
        transform: 'translate3d(0,0,0) scale(1,1)',
        opacity: 1
      }
    ], {
      duration: 360,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      fill: 'backwards'
    });
    peekState.openAnim.onfinish = peekState.openAnim.oncancel = function () {
      peekState.openAnim = null;
    };

    if (inner && typeof inner.animate === 'function') {
      peekState.innerAnim = inner.animate([
        { opacity: 0, transform: 'translate3d(0,8px,0)' },
        { opacity: 1, transform: 'translate3d(0,0,0)' }
      ], {
        duration: 240,
        delay: 70,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'backwards'
      });
      peekState.innerAnim.onfinish = peekState.innerAnim.oncancel = function () {
        peekState.innerAnim = null;
      };
    }
  }

  var peekGlobalBound = false;
  function ensurePeekGlobalListeners() {
    if (peekGlobalBound) return;
    peekGlobalBound = true;
    var chat = doc.getElementById('chat');
    if (chat) {
      chat.addEventListener('scroll', function () {
        if (peekState.dwellTimer) clearPeekTimers();
        if (peekState.el && !peekState.closing) closeTrackPeek(false);
      }, { passive: true });
    }
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && peekState.el && !peekState.closing) {
        closeTrackPeek(false);
      }
    });
    doc.addEventListener('pointerdown', function (e) {
      if (!peekState.el || peekState.closing) return;
      if (peekState.el.contains(e.target)) return;
      if (peekState.originBtn && peekState.originBtn.contains(e.target)) return;
      closeTrackPeek(false);
    }, true);
    window.addEventListener('blur', function () {
      if (peekState.el) closeTrackPeek(true);
      else clearPeekTimers();
    });
  }

  function bindHub(em) {
    ensurePeekGlobalListeners();

    em.addEventListener('pointerover', function (e) {
      if (e.pointerType === 'touch') return;
      var trackBtn = e.target && e.target.closest ? e.target.closest('[data-hm-track]') : null;
      if (!trackBtn || !em.contains(trackBtn)) return;
      if (peekState.originBtn === trackBtn && peekState.el && !peekState.closing) {
        if (peekState.leaveTimer) { clearTimeout(peekState.leaveTimer); peekState.leaveTimer = 0; }
        return;
      }
      if (peekState.dwellBtn === trackBtn && peekState.dwellTimer) return;
      if (peekState.dwellTimer) { clearTimeout(peekState.dwellTimer); peekState.dwellTimer = 0; }
      peekState.dwellBtn = trackBtn;
      peekState.dwellTimer = setTimeout(function () {
        peekState.dwellTimer = 0;
        if (peekState.dwellBtn !== trackBtn || !trackBtn.isConnected) return;
        openTrackPeek(trackBtn, em);
      }, 560);
    }, { passive: true });

    em.addEventListener('pointerout', function (e) {
      var trackBtn = e.target && e.target.closest ? e.target.closest('[data-hm-track]') : null;
      if (!trackBtn) return;
      var to = e.relatedTarget;
      if (to && trackBtn.contains(to)) return;
      if (peekState.dwellBtn === trackBtn) {
        if (peekState.dwellTimer) { clearTimeout(peekState.dwellTimer); peekState.dwellTimer = 0; }
        peekState.dwellBtn = null;
      }
      if (peekState.originBtn === trackBtn && peekState.el && !peekState.closing) {
        if (to && peekState.el.contains(to)) return;
        schedulePeekLeave();
      }
    }, { passive: true });

    em.addEventListener('click', function (e) {
      var trackBtn = e.target.closest('[data-hm-track]');
      if (trackBtn) {
        clearPeekTimers();
        if (peekState.el && !peekState.closing) closeTrackPeek(false);
        var nextId = trackBtn.getAttribute('data-hm-track');
        if (nextId && nextId !== activeTrack) switchTrack(nextId, em);
        return;
      }

      var seedBtn = e.target.closest('[data-hm-seed]');
      if (seedBtn) {
        applySeed(seedBtn.getAttribute('data-hm-seed') || '');
        return;
      }

      var actBtn = e.target.closest('[data-hm-act]');
      if (actBtn) {
        handleAction(actBtn.getAttribute('data-hm-act'));
      }
    });
  }

  var homeIntroPlayed = false;
  try { homeIntroPlayed = sessionStorage.getItem('tws_home_intro_v43') === '1'; } catch (e) {}

  function refreshHomeDynamic(em) {
    if (!em || em.getAttribute('data-tws-home') !== 'v43-modes') return false;
    var snap = gatherSnapshot();
    var badge = em.querySelector('.hm-engine-badge');
    if (badge) {
      badge.classList.toggle('need-cfg', !snap.hasKey);
      var lbl = badge.querySelector('span');
      if (lbl) lbl.textContent = snap.hasKey ? snap.model : '配置创作引擎';
    }
    var status = buildStatusForTrack(activeTrack, snap);
    var sName = em.querySelector('.hm-status-name');
    var sMeta = em.querySelector('.hm-status-meta');
    var sSub = em.querySelector('.hm-status-sub');
    var sBar = em.querySelector('.hm-progress > i');
    if (sName) sName.textContent = status.name;
    if (sMeta) sMeta.textContent = status.meta;
    if (sSub) sSub.textContent = status.sub;
    if (sBar) sBar.style.width = status.pct + '%';
    return true;
  }

  function upgradeEmpty(force) {
    var chat = doc.getElementById('chat');
    if (!chat) return;
    var em = chat.querySelector(':scope > .empty');
    if (!em) return;
    if (em.getAttribute('data-tws-home') === 'v43-modes') {
      if (force) refreshHomeDynamic(em);
      return;
    }

    syncGlobalTrackAttr();
    mountBgLayers();
    mountProBar();
    mountHeaderTrackPill();

    var snap = gatherSnapshot();
    var bound = em.getAttribute('data-tws-home-bound') === '1';
    var playIntro = !homeIntroPlayed && !bound;
    if (playIntro) {
      homeIntroPlayed = true;
      try { sessionStorage.setItem('tws_home_intro_v43', '1'); } catch (e) {}
    }

    em.classList.add('hm-upgraded');
    em.classList.toggle('hm-entering', playIntro);
    em.setAttribute('data-tws-home', 'v43-modes');
    em.setAttribute('data-styled', '1');
    em.innerHTML =
      '<span class="em-mark" aria-hidden="true"></span>' +
      '<span class="em-en" aria-hidden="true">Incipit fabula</span>' +
      buildHubHtml(snap);

    if (!bound) {
      em.setAttribute('data-tws-home-bound', '1');
      bindHub(em);
      if (playIntro) setTimeout(function () { em.classList.remove('hm-entering'); }, 560);
      chat.scrollTop = 0;
      requestAnimationFrame(function () {
        if (chat.querySelector(':scope > .empty')) chat.scrollTop = 0;
      });
    }

    if (window.__TWS_MOTION__) {
      if (typeof window.__TWS_MOTION__.scanFluid === 'function') window.__TWS_MOTION__.scanFluid(em);
      setTimeout(function () {
        if (typeof window.__TWS_MOTION__.resyncFluid === 'function') window.__TWS_MOTION__.resyncFluid(false);
      }, 120);
    }
  }

  function boot() {
    syncGlobalTrackAttr();
    mountBgLayers();
    mountProBar();
    mountHeaderTrackPill();
    mountSettingsTrackSwitcher();

    var tries = 0;
    var pillTimer = setInterval(function () {
      mountHeaderTrackPill();
      mountSettingsTrackSwitcher();
      if ((doc.getElementById('twsTrackPill') && doc.getElementById('stTrackSec')) || ++tries > 30) clearInterval(pillTimer);
    }, 180);

    var chat = doc.getElementById('chat');
    if (!chat) return;

    var raf = 0;
    function schedule(force) {
      if (raf) return;
      raf = requestAnimationFrame(function () {
        raf = 0;
        upgradeEmpty(!!force);
      });
    }

    upgradeEmpty(true);

    if (doc.fonts && doc.fonts.ready) {
      doc.fonts.ready.then(function () {
        if (window.__TWS_MOTION__ && window.__TWS_MOTION__.resyncFluid) {
          window.__TWS_MOTION__.resyncFluid(false);
        }
      });
    }

    new MutationObserver(function () {
      var em = chat.querySelector(':scope > .empty');
      if (em && em.getAttribute('data-tws-home') !== 'v43-modes') {
        schedule(false);
      }
    }).observe(chat, { childList: true });

    var vChat = doc.getElementById('v-chat');
    if (vChat) {
      new MutationObserver(function () {
        if (vChat.classList.contains('active')) {
          schedule(true);
        }
      }).observe(vChat, { attributes: true, attributeFilter: ['class'] });
    }

    new MutationObserver(function () {
      var em = chat.querySelector(':scope > .empty');
      if (em) schedule(true);
    }).observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-font-scale'] });
  }

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  window.__TWS_HOME__ = {
    getTrack: function () { return activeTrack; },
    setTrack: function (id, opts) {
      var em = doc.querySelector('#chat > .empty');
      switchTrack(id, em, opts);
    },
    openSwitcher: openTrackMenuFrom,
    refresh: function () { upgradeEmpty(true); }
  };
})();
