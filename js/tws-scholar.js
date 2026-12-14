/* ==========================================================================
   To Writing Studio · Beta V4.2.0 · 学生论文与文章专属引擎（js/tws-scholar.js）
   1. 典籍与专业论文检索分析（中国古典文化集 + OpenAlex / Crossref 实时公开学术 API 爬取）
      · 深度四段式分析讲解（主旨提炼 / 论证结构 / 研究视角 / GB/T 7714 规范引证参考）
      · 严格禁止直接复制进正文（禁选 + 拦截 copy/cut/右键/拖拽；仅支持学生自主转述后存入文献卡）
   2. 「认识自己」（Nosce Te Ipsum）学术自我定位与苏格拉底式自省工作坊（替代论文模式下的塔罗与入戏）
   ========================================================================== */
(function () {
  'use strict';

  var doc = document;
  var SELF_KEY = 'tws_self_profile_v1';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function ico(name, cls) {
    if (window.TWS && window.TWS.icons) return window.TWS.icons.svg(name, cls);
    return '';
  }

  function notify(msg) {
    if (window.TWS && window.TWS.fun && window.TWS.fun.toast) { window.TWS.fun.toast(msg); return; }
    var w = doc.getElementById('toastWrap');
    if (!w) return;
    var el = doc.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    w.appendChild(el);
    setTimeout(function () { el.remove(); }, 2400);
  }

  /* ============================================================
     一、中国古典文化典籍精选库（权威公版原典 + 结构化论文分析讲解）
     ============================================================ */
  var CLASSICS = [
    {
      id: 'c-lunyu-xueer',
      source: 'classic',
      category: '经部 · 儒家',
      title: '《论语·为政》学思辩证论',
      work: '论语',
      author: '孔子及其弟子',
      era: '春秋战国',
      excerpt: '子曰：「学而不思则罔，思而不学则殆。」',
      gist: '确立了中国古典认识论中「经验习得（学）」与「理性反观（思）」互为前提的双向结构：脱离独立反思的知识积累会导致迷惘盲从，脱离文献根基的空想则会陷入危殆独断。',
      structure: '全句以对称互文构成因果警示，先立「学而无思」之弊（罔），再反推「思而无学」之险（殆），在极短篇幅内完成辩证闭环。',
      perspective: '可用于教育哲学、知识论、AI 辅助写作伦理与批判性思维论文中，作为「信息摄取与独立判断张力」的古典思想支点。',
      cite: '杨伯峻. 论语译注[M]. 北京: 中华书局, 1980: 17.',
      keywords: ['论语', '学习', '思考', '教育', '认识论', '儒家', '哲学'],
      url: 'https://ctext.org/analects/wei-zheng/zh'
    },
    {
      id: 'c-wenxin-shensi',
      source: 'classic',
      category: '集部 · 文论',
      title: '《文心雕龙·神思》艺术想象论',
      work: '文心雕龙',
      author: '刘勰',
      era: '南朝梁',
      excerpt: '故寂然凝虑，思接千载；悄焉动容，视通万里；吟咏之间，吐纳珠玉之声；眉睫之前，卷舒风云之色。',
      gist: '系统论述创作心理中的「虚静」准备与「神思」超越性——创作者需先收摄心神进入沉静，方能打破时空界限，使意象与声律在意识中自由生成。',
      structure: '先述静态收束（寂然凝虑）与动态展开（思接千载），再由视觉（风云）与听觉（珠玉）双感官具象化思维运作，层层递进至「神与物游」的审美境界。',
      perspective: '适用于文艺美学、叙事心理学、媒介想象力及创意写作学研究，可与康德想象力理论或现象学意向性做跨文化比较。',
      cite: '刘勰著, 范文澜注. 文心雕龙注[M]. 北京: 人民文学出版社, 1958: 493.',
      keywords: ['文心雕龙', '刘勰', '神思', '文学', '写作', '想象', '美学', '文论'],
      url: 'https://ctext.org/wenxin-diaolong/shen-si/zh'
    },
    {
      id: 'c-daode-wuwei',
      source: 'classic',
      category: '子部 · 道家',
      title: '《道德经》有无相生与器用空间论',
      work: '道德经',
      author: '老子',
      era: '春秋',
      excerpt: '三十辐共一毂，当其无，有车之用。埏埴以为器，当其无，有器之用。凿户牖以为室，当其无，有室之用。故有之以为利，无之以为用。',
      gist: '颠覆常识中「唯实体有用」的线性观念，以车轮、陶器、居室三重日常器物揭示：真正支撑功能与意义的，往往是实体所围合出的「留白与虚空」。',
      structure: '采用三组平行生活例证（排比归纳）铺陈经验事实，末句以「故有之以为利，无之以为用」一锤定音完成抽象哲学升华。',
      perspective: '极适合建筑空间、界面交互设计（留白哲学）、生态伦理、管理学及东方存在论的跨学科论文分析。',
      cite: '陈鼓应. 老子今注今译[M]. 北京: 商务印书馆, 2003: 109.',
      keywords: ['道德经', '老子', '有无', '留白', '空间', '设计', '道家', '哲学'],
      url: 'https://ctext.org/dao-de-jing/zh'
    },
    {
      id: 'c-zhuangzi-xiaoyao',
      source: 'classic',
      category: '子部 · 道家',
      title: '《庄子·齐物论》视角相对与主体超越',
      work: '庄子',
      author: '庄周',
      era: '战国',
      excerpt: '物无非彼，物无非是。自彼则不见，自知则知之。故曰：彼出于是，是亦因彼。彼是方生之说也。',
      gist: '剖析一切「彼/此」「是/非」价值判断的相对性与互构性，指出争论双方往往执着于自身立场而遮蔽整体，主张跳脱狭隘二元对立，以「道枢」观照万象。',
      structure: '先破绝对界限（无非彼/无非是），再点出认知视角的局限（自彼不见），进而抽象出「彼是方生」的互构命题。',
      perspective: '可用于传播学「信息茧房」、话语分析、社会学立场认知与后现代视角主义比较研究。',
      cite: '郭庆藩辑, 王孝鱼点校. 庄子集释[M]. 北京: 中华书局, 1961: 66.',
      keywords: ['庄子', '齐物论', '视角', '传播', '道家', '认知', '相对主义', '哲学'],
      url: 'https://ctext.org/zhuangzi/adjustment-of-controversies/zh'
    },
    {
      id: 'c-daxue-gezhi',
      source: 'classic',
      category: '经部 · 礼学',
      title: '《礼记·大学》格物致知与修齐治平谱系',
      work: '礼记·大学',
      author: '曾子（传）',
      era: '先秦两汉',
      excerpt: '古之欲明明德于天下者，先治其国；欲治其国者，先齐其家；欲齐其家者，先修其身；欲修其身者，先正其心；欲正其心者，先诚其意；欲诚其意者，先致其知，致知在格物。',
      gist: '构建了中国古典社会伦理从「个体心性修养」向「公共治理秩序」层层外推的同心圆模型，将知识探究（格物致知）作为公共实践的起点。',
      structure: '以逆向顶真链条层层追因（天下→国→家→身→心→意→知→物），再在后文正向回推，形成严密的双向因果论证结构。',
      perspective: '适合公共治理、社会伦理、组织行为学、青年自我认同与传统政治哲学论文的理论框架讨论。',
      cite: '朱熹. 四书章句集注[M]. 北京: 中华书局, 1983: 3-4.',
      keywords: ['大学', '礼记', '格物致知', '修身', '治理', '伦理', '儒家', '社会'],
      url: 'https://ctext.org/liji/da-xue/zh'
    },
    {
      id: 'c-shiji-zixu',
      source: 'classic',
      category: '史部 · 史学',
      title: '《史记·报任安书》发愤著书与史家旨趣',
      work: '史记 / 报任安书',
      author: '司马迁',
      era: '西汉',
      excerpt: '亦欲以究天人之际，通古今之变，成一家之言。',
      gist: '凝练了中国史学与人文学术的最高方法论标尺：探求自然规律与人类社会的互动关系，贯通历史演变的脉络，最终形成独立自足的学术体系。',
      structure: '三句并列递进：由空间维度（天人之际）到时间维度（古今之变），最终落脚到主体学术建构（一家之言）。',
      perspective: '适用于历史学方法论、学术主体性、人文学科价值及传记文学研究。',
      cite: '司马迁. 史记[M]. 北京: 中华书局, 1959: 3319.',
      keywords: ['史记', '司马迁', '历史', '天人', '学术', '史学', '方法论'],
      url: 'https://ctext.org/shiji/zh'
    },
    {
      id: 'c-renjian-jingjie',
      source: 'classic',
      category: '集部 · 词论',
      title: '《人间词话》有我之境与无我之境',
      work: '人间词话',
      author: '王国维',
      era: '清末民初',
      excerpt: '有有我之境，有无我之境。「泪眼问花花不语，乱红飞过秋千去」，有我之境也。「采菊东篱下，悠然见南山」，无我之境也。有我之境，以我观物，故物皆著我之色彩。无我之境，以物观物，故不知何者为我，何者为物。',
      gist: '融汇中国传统意境说与近代西方美学，将审美经验精确划分为主体情绪投射（有我之境）与主客消融澄明（无我之境）两种结构形态。',
      structure: '「总提二元概念 → 举经典诗词对勘 → 抽象哲学机制辨析」，是极具典范性的文本细读与理论建构范式。',
      perspective: '适合中国现当代美学、电影视听语言、摄影主体性、抒情传统与比较文学论文。',
      cite: '王国维著, 徐调孚校注. 校注人间词话[M]. 北京: 中华书局, 2009: 2.',
      keywords: ['人间词话', '王国维', '境界', '意境', '美学', '诗词', '文学'],
      url: 'https://ctext.org/wiki.pl?if=gb&res=422976'
    },
    {
      id: 'c-chuanxilu-zhixing',
      source: 'classic',
      category: '子部 · 心学',
      title: '《传习录》知行合一实践认识论',
      work: '传习录',
      author: '王守仁（王阳明）',
      era: '明代',
      excerpt: '知是行的主意，行是知的功夫；知是行之始，行是知之成。若会得时，只说一个知，已自有行在；只说一个行，已自有知在。',
      gist: '打破「先知后行」的割裂认识观，强调真知必内含行动指向，实践本身即认知深化过程，反对脱离现场实践的空洞议论。',
      perspective: '可用于教育实践、设计思维、人工智能具身认知（Embodied Cognition）与职业伦理研究。',
      structure: '先界定知与行各自的职能（主意/功夫）与阶段位置（始/成），再回拢至本体统一（互含不可分）。',
      cite: '王守仁著, 陈荣捷详注. 王阳明传习录详注集评[M]. 重庆: 重庆出版社, 2017: 27.',
      keywords: ['传习录', '王阳明', '知行合一', '心学', '实践', '认知', '哲学'],
      url: 'https://ctext.org/wiki.pl?if=gb&res=811044'
    },
    {
      id: 'c-mengzi-zhiyan',
      source: 'classic',
      category: '经部 · 儒家',
      title: '《孟子·万章》以意逆志与知人论世',
      work: '孟子',
      author: '孟轲',
      era: '战国',
      excerpt: '故说诗者，不以文害辞，不以辞害志。以意逆志，是为得之。……颂其诗，读其书，不知其人，可乎？是以论其世也。',
      gist: '奠定了中国古典诠释学两大核心原则：微观上超越字面拘泥而体察文本深层旨趣（「以意逆志」），宏观上把文本放回作者生平与历史语境中考察（「知人论世」）。',
      structure: '先立否定性戒律（不以文害辞、不以辞害志），再立建设性方法（以意逆志），进而扩展到历史语境维度（知人论世）。',
      perspective: '是文学诠释学、历史文献考据、新闻传播文本分析与数字人文语境重建的经典方法论依据。',
      cite: '杨伯峻. 孟子译注[M]. 北京: 中华书局, 1960: 215, 249.',
      keywords: ['孟子', '知人论世', '以意逆志', '诠释学', '文本分析', '历史', '文学'],
      url: 'https://ctext.org/mengzi/wan-zhang-i/zh'
    },
    {
      id: 'c-zhouyi-biantong',
      source: 'classic',
      category: '经部 · 易学',
      title: '《周易·系辞》穷变通久与演化思维',
      work: '周易·系辞下',
      author: '先秦易学传统',
      era: '先秦',
      excerpt: '易穷则变，变则通，通则久。',
      gist: '揭示复杂系统在发展至瓶颈（「穷」）时，唯有主动结构调整（「变」）才能恢复流动性（「通」），从而获得可持续生命力（「久」）。',
      structure: '九字四环连锁推理（穷→变→通→久），极简凝练地呈现系统演化的动态法则。',
      perspective: '适用于制度变迁、技术创新管理、组织转型、文化传承与可持续发展等社科/管理学论文。',
      cite: '黄寿祺, 张善文. 周易译注[M]. 上海: 上海古籍出版社, 2007: 505.',
      keywords: ['周易', '易经', '变革', '创新', '系统', '管理', '哲学'],
      url: 'https://ctext.org/book-of-changes/xi-ci-xia/zh'
    }
  ];

  /* ============================================================
     二、专业学术论文实时爬取与分析讲解（OpenAlex + Crossref 开放学术 API）
     ============================================================ */
  function reconstructAbstract(invIdx) {
    if (!invIdx || typeof invIdx !== 'object') return '';
    var pairs = [];
    Object.keys(invIdx).forEach(function (word) {
      var arr = invIdx[word];
      if (!Array.isArray(arr)) return;
      for (var i = 0; i < arr.length; i++) {
        pairs.push([arr[i], word]);
      }
    });
    pairs.sort(function (a, b) { return a[0] - b[0]; });
    return pairs.map(function (p) { return p[1]; }).join(' ').replace(/\s+/g, ' ').trim();
  }

  function stripHtml(s) {
    return String(s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function buildPaperAnalysis(item) {
    var abs = item.abstract || '';
    var hasAbs = abs.length > 24;
    var concepts = item.concepts && item.concepts.length ? item.concepts.join('、') : '相关研究领域';
    var cites = typeof item.citedBy === 'number' ? item.citedBy : null;
    var venue = item.venue || '公开学术期刊 / 论文库';

    var gist = hasAbs
      ? '该文献聚焦「' + concepts + '」，核心围绕摘要中提出的问题展开实证或理论分析（下方展示检索源原始摘要供通读理解，请勿直接照抄）。'
      : '该文献收录于「' + venue + '」，主题涉及「' + concepts + '」。开放接口未返回完整摘要，建议点击下方「查看原始文献 ↗」阅读全文后自行归纳。';

    var structure =
      '建议从四个层次拆解这篇论文：1）作者界定的核心研究问题与边界；2）所采用的研究方法或理论框架；3）关键发现与证据链条；4）研究局限及与你选题的对话空间。';

    var perspective =
      '文献发表于 ' + (item.year || '近年') + ' 年' +
      (cites !== null ? '，当前开放学术库记录被引 ' + cites + ' 次' + (cites >= 50 ? '（具有较高领域影响力，适合作为基础脉络文献精读）' : '（可作为细分议题或前沿补充视角参考）') : '') +
      '。在论文写作中，适合将其观点与对立或互补文献并置评述，而非孤立复述。';

    var authorCite = item.authors || '佚名';
    var cite = authorCite + '. ' + item.title + '[J]. ' + venue + ', ' + (item.year || 'n.d.') + '.' + (item.doi ? ' DOI: ' + item.doi : '');

    return { gist: gist, structure: structure, perspective: perspective, cite: cite };
  }

  function fetchOpenAlex(query) {
    var url = 'https://api.openalex.org/works?search=' + encodeURIComponent(query) + '&per-page=6&select=id,title,publication_year,cited_by_count,authorships,primary_location,doi,abstract_inverted_index,concepts';
    return fetch(url, { headers: { Accept: 'application/json' } })
      .then(function (r) { if (!r.ok) throw new Error('OpenAlex HTTP ' + r.status); return r.json(); })
      .then(function (data) {
        var list = (data && data.results) || [];
        return list.map(function (w) {
          var authors = (w.authorships || []).slice(0, 3).map(function (a) {
            return a && a.author && a.author.display_name;
          }).filter(Boolean).join(', ');
          if ((w.authorships || []).length > 3) authors += ' 等';
          var venue = w.primary_location && w.primary_location.source && w.primary_location.source.display_name || '';
          var landing = (w.primary_location && w.primary_location.landing_page_url) || w.doi || w.id || '';
          var concepts = (w.concepts || []).slice(0, 4).map(function (c) { return c.display_name; }).filter(Boolean);
          var abs = reconstructAbstract(w.abstract_inverted_index);
          var base = {
            id: 'oa-' + (w.id || Math.random()),
            source: 'paper',
            category: 'OpenAlex 学术论文',
            title: w.title || '无标题文献',
            authors: authors || '作者未详',
            year: w.publication_year || '',
            venue: venue,
            citedBy: typeof w.cited_by_count === 'number' ? w.cited_by_count : null,
            doi: w.doi ? String(w.doi).replace(/^https?:\/\/doi\.org\//i, '') : '',
            abstract: abs,
            concepts: concepts,
            url: landing
          };
          var ana = buildPaperAnalysis(base);
          base.gist = ana.gist;
          base.structure = ana.structure;
          base.perspective = ana.perspective;
          base.cite = ana.cite;
          return base;
        });
      });
  }

  function fetchCrossref(query) {
    var url = 'https://api.crossref.org/works?query=' + encodeURIComponent(query) + '&rows=5&select=DOI,title,author,issued,container-title,abstract,URL,is-referenced-by-count';
    return fetch(url, { headers: { Accept: 'application/json' } })
      .then(function (r) { if (!r.ok) throw new Error('Crossref HTTP ' + r.status); return r.json(); })
      .then(function (data) {
        var list = (data && data.message && data.message.items) || [];
        return list.map(function (w) {
          var authors = (w.author || []).slice(0, 3).map(function (a) {
            return [a.given, a.family].filter(Boolean).join(' ') || a.name;
          }).filter(Boolean).join(', ');
          var year = w.issued && w.issued['date-parts'] && w.issued['date-parts'][0] && w.issued['date-parts'][0][0] || '';
          var venue = (w['container-title'] && w['container-title'][0]) || '';
          var title = (w.title && w.title[0]) || '无标题文献';
          var base = {
            id: 'cr-' + (w.DOI || Math.random()),
            source: 'paper',
            category: 'Crossref 期刊文献',
            title: title,
            authors: authors || '作者未详',
            year: year,
            venue: venue,
            citedBy: typeof w['is-referenced-by-count'] === 'number' ? w['is-referenced-by-count'] : null,
            doi: w.DOI || '',
            abstract: stripHtml(w.abstract),
            concepts: venue ? [venue] : [],
            url: w.URL || (w.DOI ? 'https://doi.org/' + w.DOI : '')
          };
          var ana = buildPaperAnalysis(base);
          base.gist = ana.gist;
          base.structure = ana.structure;
          base.perspective = ana.perspective;
          base.cite = ana.cite;
          return base;
        });
      });
  }

  function searchClassics(query) {
    var q = String(query || '').trim().toLowerCase();
    if (!q) return CLASSICS.slice();
    var terms = q.split(/\s+/).filter(Boolean);
    return CLASSICS.filter(function (c) {
      var hay = [c.title, c.work, c.author, c.category, c.excerpt, c.gist, c.perspective].concat(c.keywords || []).join(' ').toLowerCase();
      return terms.every(function (t) { return hay.indexOf(t) >= 0; });
    });
  }

  function saveParaphraseNote(item, noteText) {
    var clean = String(noteText || '').trim();
    if (clean.length < 12) {
      notify('请先用自己的语言写下至少 12 字的理解摘要');
      return false;
    }
    var D = window.TWS && window.TWS.data;
    if (!D || !D.D) {
      notify('已记录本地理解笔记（进入书稿创建项目后可自动归档到文献卡）');
      return true;
    }
    var pid = D.D.activeProject || (D.D.projects[0] && D.D.projects[0].id);
    if (!pid) {
      notify('请先在「书稿」新建一篇论文项目，即可把转述笔记归档到文献卡');
      return false;
    }
    var cardTitle = '【文献笔记】' + item.title.slice(0, 28);
    var body =
      '【我的转述理解】\n' + clean + '\n\n' +
      '【规范出处参考】\n' + item.cite +
      (item.url ? '\n【来源链接】' + item.url : '');
    if (typeof D.addCard === 'function') {
      D.addCard(pid, 'term', cardTitle, body);
      if (window.TWS.refreshViews) window.TWS.refreshViews();
      notify('已将你的自主转述笔记存入「设定库 · 文献卡片」');
      return true;
    }
    return false;
  }

  function openScholar(initialQuery) {
    var modalFn = window.TWS && window.TWS.ui && window.TWS.ui.modal;
    if (typeof modalFn !== 'function') return;

    var state = {
      source: 'all', /* all | classic | paper */
      query: String(initialQuery || ''),
      items: CLASSICS.slice(),
      selected: CLASSICS[0],
      loading: false,
      error: ''
    };

    var bodyHtml =
      '<div class="sc-bar">' +
        '<div class="sc-search-wrap">' +
          ico('search') +
          '<input type="search" id="scInput" placeholder="输入典籍名、学术概念或论文关键词（如：神思、知行合一、叙事学、LLM）…" value="' + esc(state.query) + '" autocomplete="off">' +
          '<button type="button" class="tws-btn sm primary" id="scGo">抓取分析</button>' +
        '</div>' +
        '<div class="sc-seg" id="scSourceSeg" role="tablist" aria-label="文献来源">' +
          '<button type="button" role="tab" data-src="all" class="on" aria-selected="true">全部来源</button>' +
          '<button type="button" role="tab" data-src="classic" aria-selected="false">中国古典文化集</button>' +
          '<button type="button" role="tab" data-src="paper" aria-selected="false">专业学术论文</button>' +
        '</div>' +
      '</div>' +
      '<div class="sc-guard">' +
        ico('shield') +
        '<span><b>学术诚信保护已开启</b>：典籍原文与论文分析讲解区域已禁止直接复制进正文，请消化后在下方用自己的语言转述并规范引注。</span>' +
      '</div>' +
      '<div class="sc-chips" id="scChips">' +
        '<button type="button" class="sc-chip" data-q="文心雕龙 神思">文心雕龙 · 神思</button>' +
        '<button type="button" class="sc-chip" data-q="知行合一">王阳明 · 知行合一</button>' +
        '<button type="button" class="sc-chip" data-q="意境 美学">王国维 · 境界说</button>' +
        '<button type="button" class="sc-chip" data-q="大语言模型 学术写作">AI 学术写作论文</button>' +
        '<button type="button" class="sc-chip" data-q="narratology Chinese literature">叙事学前沿文献</button>' +
      '</div>' +
      '<div class="sc-split">' +
        '<div class="sc-list" id="scList" aria-label="检索结果列表"></div>' +
        '<div class="sc-pane" id="scPane" aria-label="深度分析讲解面板"></div>' +
      '</div>' +
      '<div class="sc-ext-links" id="scExtLinks"></div>';

    var m = modalFn('典籍与专业论文分析 · Bibliotheca', bodyHtml, { footer: false, focus: false });
    m.el.classList.add('tws-sc-modal');

    var $in = m.el.querySelector('#scInput');
    var $list = m.el.querySelector('#scList');
    var $pane = m.el.querySelector('#scPane');
    var $ext = m.el.querySelector('#scExtLinks');

    /* 严格拦截分析讲解区的复制、剪切、右键与拖拽 */
    function guardCopy(e) {
      if (e.target && e.target.closest && e.target.closest('textarea, input')) return;
      e.preventDefault();
      notify('学术规范提醒：分析讲解仅供理解学习，不能直接复制进正文，请用自己的语言转述。');
    }
    $pane.addEventListener('copy', guardCopy);
    $pane.addEventListener('cut', guardCopy);
    $pane.addEventListener('dragstart', guardCopy);
    $pane.addEventListener('contextmenu', guardCopy);

    function renderExtLinks(q) {
      var kw = encodeURIComponent((q || '中国古典美学').trim());
      $ext.innerHTML =
        '<span>直达权威站点深度查证：</span>' +
        '<a href="https://kns.cnki.net/kns8s/search?kw=' + kw + '" target="_blank" rel="noopener">中国知网 CNKI ↗</a>' +
        '<a href="https://www.ncpssd.cn/Literature/articlelist?search=' + kw + '" target="_blank" rel="noopener">国家哲社文献中心 ↗</a>' +
        '<a href="https://ctext.org/searchbooks.pl?if=gb&searchu=' + kw + '" target="_blank" rel="noopener">中国哲学书电子化计划 ↗</a>' +
        '<a href="https://scholar.google.com/scholar?q=' + kw + '" target="_blank" rel="noopener">Google Scholar ↗</a>';
    }

    function renderList() {
      if (state.loading) {
        $list.innerHTML = '<div class="sc-empty">正在从中国古典文化典籍库与 OpenAlex / Crossref 开放学术库抓取文献……</div>';
        return;
      }
      if (!state.items.length) {
        $list.innerHTML = '<div class="sc-empty">未检索到直接匹配条目' + (state.error ? '（在线源提示：' + esc(state.error) + '）' : '') + '。<br>可尝试更换关键词，或点击下方权威学术站点直达查证。</div>';
        return;
      }
      $list.innerHTML = state.items.map(function (it, idx) {
        var on = state.selected && state.selected.id === it.id;
        var isPaper = it.source === 'paper';
        return (
          '<button type="button" class="sc-item' + (on ? ' on' : '') + '" data-idx="' + idx + '" style="--sc-i:' + Math.min(idx, 8) + '">' +
            '<div class="sc-item-top">' +
              '<span class="sc-tag' + (isPaper ? ' paper' : '') + '">' + esc(it.category) + '</span>' +
              '<span class="sc-meta">' + esc(isPaper ? (it.year || '期刊') : it.era) + '</span>' +
            '</div>' +
            '<b>' + esc(it.title) + '</b>' +
            '<span class="sc-sub">' + esc(isPaper ? (it.authors + (it.venue ? ' · ' + it.venue : '')) : it.excerpt) + '</span>' +
          '</button>'
        );
      }).join('');
    }

    function renderPane() {
      var it = state.selected;
      if (!it) {
        $pane.innerHTML = '<div class="sc-empty">在左侧点选任意古典典籍或专业论文，查看结构化主旨提炼、论证拆解与规范引证参考。</div>';
        return;
      }
      var isPaper = it.source === 'paper';
      var excerptText = isPaper
        ? (it.abstract ? it.abstract.slice(0, 560) + (it.abstract.length > 560 ? '…' : '') : '（开放接口未提供全文摘要，请点下方链接赴原期刊查证全文。）')
        : it.excerpt;

      $pane.classList.remove('sc-swapping');
      void $pane.offsetWidth;
      $pane.classList.add('sc-swapping');
      $pane.innerHTML =
        '<div class="sc-nocopy">' +
          '<div class="sc-pane-h">' +
            '<h3>' + esc(it.title) + '</h3>' +
            '<div class="sc-pane-meta">' +
              '<span>' + esc(isPaper ? it.authors : (it.author + ' · ' + it.era)) + '</span>' +
              (isPaper && it.venue ? '<span>· ' + esc(it.venue) + '</span>' : '') +
              (isPaper && typeof it.citedBy === 'number' ? '<span>· 被引 ' + it.citedBy + ' 次</span>' : '') +
            '</div>' +
          '</div>' +
          '<div class="sc-excerpt" style="margin-top:12px">' + esc(excerptText) + '</div>' +
          '<div class="sc-blocks" style="margin-top:12px">' +
            '<div class="sc-block"><b>' + ico('classics') + ' 核心主旨与义理提炼</b><p>' + esc(it.gist) + '</p></div>' +
            '<div class="sc-block"><b>' + ico('scholar') + ' 论证结构与文本拆解</b><p>' + esc(it.structure) + '</p></div>' +
            '<div class="sc-block"><b>' + ico('self') + ' 学术研究视角与借鉴切入</b><p>' + esc(it.perspective) + '</p></div>' +
          '</div>' +
          '<div class="sc-cite" style="margin-top:10px"><b>GB/T 7714 引证格式参考（仅供核对）：</b>' + esc(it.cite) + '</div>' +
        '</div>' +
        '<div class="sc-paraphrase">' +
          '<label for="scNoteIn"><span>写下你的自主转述笔记</span><small>禁止粘贴原文，仅允许消化后存入文献卡</small></label>' +
          '<textarea id="scNoteIn" placeholder="用你自己的学术语言概括这篇文章/典籍对你论点的启发……"></textarea>' +
          '<div class="sc-pane-foot">' +
            (it.url ? '<a class="tws-btn sm ghost" href="' + esc(it.url) + '" target="_blank" rel="noopener">查看原始文献 ↗</a>' : '<span></span>') +
            '<button type="button" class="tws-btn sm primary" id="scSaveNote">存入文献卡片（不写正文）</button>' +
          '</div>' +
        '</div>';

      var noteTa = $pane.querySelector('#scNoteIn');
      if (noteTa) {
        noteTa.addEventListener('paste', function (e) {
          e.preventDefault();
          notify('为保证学术原创性，转述笔记框已禁用粘贴，请亲手用自己的语言总结。');
        });
      }
      var saveBtn = $pane.querySelector('#scSaveNote');
      if (saveBtn) {
        saveBtn.addEventListener('click', function () {
          if (saveParaphraseNote(it, noteTa ? noteTa.value : '')) {
            if (noteTa) noteTa.value = '';
          }
        });
      }
    }

    function runSearch() {
      var q = ($in.value || '').trim();
      state.query = q;
      state.error = '';
      renderExtLinks(q);

      var classicHits = (state.source === 'paper') ? [] : searchClassics(q);
      if (state.source === 'classic' || !q) {
        state.loading = false;
        state.items = classicHits;
        state.selected = classicHits[0] || null;
        renderList();
        renderPane();
        return;
      }

      state.loading = true;
      renderList();

      Promise.allSettled([fetchOpenAlex(q), fetchCrossref(q)]).then(function (results) {
        var papers = [];
        var errs = [];
        results.forEach(function (r) {
          if (r.status === 'fulfilled' && Array.isArray(r.value)) {
            papers = papers.concat(r.value);
          } else if (r.status === 'rejected') {
            errs.push(r.reason && r.reason.message || '网络不可达');
          }
        });
        /* 按标题去重 */
        var seen = {};
        papers = papers.filter(function (p) {
          var k = String(p.title || '').toLowerCase().trim();
          if (!k || seen[k]) return false;
          seen[k] = 1;
          return true;
        });

        state.loading = false;
        state.error = papers.length ? '' : errs.join(' / ');
        state.items = state.source === 'paper' ? papers : classicHits.concat(papers);
        state.selected = state.items[0] || null;
        renderList();
        renderPane();
      });
    }

    m.el.querySelector('#scGo').addEventListener('click', runSearch);
    $in.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); runSearch(); } });

    m.el.querySelector('#scSourceSeg').addEventListener('click', function (e) {
      var b = e.target.closest('[data-src]');
      if (!b) return;
      state.source = b.getAttribute('data-src');
      this.querySelectorAll('button').forEach(function (x) {
        var on = x === b;
        x.classList.toggle('on', on);
        x.setAttribute('aria-selected', String(on));
      });
      runSearch();
    });

    m.el.querySelector('#scChips').addEventListener('click', function (e) {
      var c = e.target.closest('[data-q]');
      if (!c) return;
      $in.value = c.getAttribute('data-q') || '';
      runSearch();
    });

    $list.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-idx]');
      if (!btn) return;
      var idx = parseInt(btn.getAttribute('data-idx'), 10);
      if (!isFinite(idx) || !state.items[idx]) return;
      state.selected = state.items[idx];
      renderList();
      renderPane();
    });

    renderExtLinks(state.query);
    if (state.query) runSearch();
    else { renderList(); renderPane(); }

    if (window.__TWS_MOTION__ && window.__TWS_MOTION__.scanFluid) {
      window.__TWS_MOTION__.scanFluid(m.el);
    }
  }

  /* ============================================================
     三、「认识自己」学术自省工作坊（Nosce Te Ipsum — 替换学生模式下的塔罗与入戏）
     ============================================================ */
  var SELF_DIMS = [
    {
      key: 'field', label: '你的研究语境', lat: 'Disciplina',
      opts: [
        ['humanities', '人文文史哲'],
        ['social', '社会科学'],
        ['stem', '理工与实证'],
        ['art', '艺术与设计'],
        ['inter', '交叉与综述']
      ]
    },
    {
      key: 'stage', label: '当前所处阶段', lat: 'Gradus',
      opts: [
        ['topic', '选题破冰'],
        ['review', '文献爬梳'],
        ['draft', '框架与初稿'],
        ['polish', '论证打磨']
      ]
    },
    {
      key: 'block', label: '此刻最真实卡点', lat: 'Nodus',
      opts: [
        ['broad', '题目太大收不住'],
        ['scatter', '文献多但串不起主线'],
        ['thin', '论点单薄缺递进'],
        ['tone', '语言口语化或太像套话']
      ]
    },
    {
      key: 'habit', label: '你的思考惯性', lat: 'Habitus',
      opts: [
        ['divergent', '灵感发散型'],
        ['collector', '资料囤积型'],
        ['perfection', '完美主义卡顿型'],
        ['structural', '骨架先行型']
      ]
    }
  ];

  var SELF_ADVICE = {
    habit: {
      divergent: ['联想广、容易看到跨学科火花，擅长提出新颖视角。', '警惕写到一半不断开新支线，导致核心论点被稀释。'],
      collector: ['文献占有扎实、引据丰厚，底子极稳。', '警惕陷入“再多读十篇再动笔”的拖延循环，把文献综述写成读书笔记拼盘。'],
      perfection: ['对逻辑严密性和文字准确度要求高，成稿质感好。', '警惕第一句就追求完美而迟迟落不了笔，先允许自己写“丑陋的逻辑草稿”。'],
      structural: ['条理清晰、提纲感强，读者一眼能看懂主线。', '警惕骨架过于工整而少了文本细读的血肉和反例张力。']
    },
    block: {
      broad: '把题目加上「具体时间范围 + 研究对象 + 核心视角」三把锁，用一句话写清“本文只回答什么，不讨论什么”。',
      scatter: '不要按作者 A/B/C 流水账排列文献，改按“争议问题”分组，写出不同学者彼此争论的焦点。',
      thin: '对你的核心结论连续追问三次“凭什么成立”与“有什么反例能推翻它”，把反驳过程写进正文。',
      tone: '删掉所有“随着社会发展/值得注意的是/总而言之”等空壳句，让每一段第一句直接给出可检验的判断。'
    },
    stage: {
      topic: ['如果只能用 30 字向非本专业朋友讲清你要研究什么，你怎么说？', '这个题目里，哪一个现象是你自己真正感到困惑、而非“显得高大上”的？', '你手头是否能拿到支撑这个问题的真实文献或材料？'],
      review: ['在已经读过的文献里，哪两派观点产生了最核心的分歧？', '前人研究共同忽略了哪一个前提或边界条件？', '哪些文献是你必须反驳的靶子，哪些是为你铺路的基石？'],
      draft: ['如果把全文删到只剩三个小节标题，它们之间有没有不可颠倒的因果递进？', '当前这一段有没有提出新信息，还是在换个说法重复上一段？', '读者读到这里时，最可能提出哪一个质疑？'],
      polish: ['全篇是否还残留未经你亲口消化的套话或生硬过渡？', '每一个核心判断后面，是否都紧跟着证据、文献对话或文本细读？', '结论部分是否真正回应了引言里抛出的研究问题，而不是重复摘要？']
    }
  };

  function loadSelfProfile() {
    try {
      var raw = JSON.parse(localStorage.getItem(SELF_KEY) || '{}');
      return {
        field: raw.field || 'humanities',
        stage: raw.stage || 'topic',
        block: raw.block || 'broad',
        habit: raw.habit || 'divergent'
      };
    } catch (e) {
      return { field: 'humanities', stage: 'topic', block: 'broad', habit: 'divergent' };
    }
  }

  function saveSelfProfile(p) {
    try { localStorage.setItem(SELF_KEY, JSON.stringify(p)); } catch (e) {}
  }

  function openSelfReflection() {
    var modalFn = window.TWS && window.TWS.ui && window.TWS.ui.modal;
    if (typeof modalFn !== 'function') return;

    var prof = loadSelfProfile();

    var dimsHtml = SELF_DIMS.map(function (d) {
      return (
        '<div class="sf-dim">' +
          '<div class="sf-dim-lbl">' + esc(d.label) + ' <span class="lat">' + esc(d.lat) + '</span></div>' +
          '<div class="sf-opts" data-sf-dim="' + d.key + '">' +
            d.opts.map(function (o) {
              var on = prof[d.key] === o[0];
              return '<button type="button" class="sf-opt' + (on ? ' on' : '') + '" data-sf-val="' + o[0] + '" aria-pressed="' + String(on) + '">' + esc(o[1]) + '</button>';
            }).join('') +
          '</div>' +
        '</div>'
      );
    }).join('');

    var body =
      '<div class="sf-intro">' +
        '<span class="sf-intro-ico">' + ico('self') + '</span>' +
        '<p>写论文与深度文章之前，先照见自己的思维惯性与真实卡点。<b>「认识自己」</b>不替你代写正文，而是帮你厘清此刻真正想回答的核心问题与下一步落脚点。</p>' +
      '</div>' +
      '<div class="sf-dims">' + dimsHtml + '</div>' +
      '<div class="sf-report" id="sfReport"></div>';

    var m = modalFn('认识自己 · Nosce Te Ipsum', body, {
      okText: '带着这三个自省问题去思考',
      onOk: function () {
        var qs = SELF_ADVICE.stage[prof.stage] || SELF_ADVICE.stage.topic;
        var ta = doc.getElementById('input');
        if (ta) {
          ta.value = '【认识自己 · 学术思考梳理】我目前处于论文写作的思考阶段，请不要直接替我写正文，而是围绕这三个问题一步步追问我、帮我把自己的论点理清楚：\n1. ' + qs[0] + '\n2. ' + qs[1] + '\n3. ' + qs[2];
          ta.dispatchEvent(new Event('input', { bubbles: true }));
          if (window.__ENDF__ && window.__ENDF__.autosize) window.__ENDF__.autosize();
          setTimeout(function () { ta.focus(); }, 180);
        }
      }
    });
    m.el.classList.add('tws-self-modal');

    var $rep = m.el.querySelector('#sfReport');

    function renderReport() {
      var hab = SELF_ADVICE.habit[prof.habit] || SELF_ADVICE.habit.divergent;
      var blk = SELF_ADVICE.block[prof.block] || SELF_ADVICE.block.broad;
      var qs = SELF_ADVICE.stage[prof.stage] || SELF_ADVICE.stage.topic;
      var habitName = (SELF_DIMS[3].opts.filter(function (o) { return o[0] === prof.habit; })[0] || ['', '思考者'])[1];

      $rep.classList.remove('sf-updating');
      void $rep.offsetWidth;
      $rep.classList.add('sf-updating');
      $rep.innerHTML =
        '<div class="sf-report-h"><b>你的当前写作镜像</b><span>' + esc(habitName) + '</span></div>' +
        '<div class="sf-grid2">' +
          '<div class="sf-card"><small>思考优势</small><p>' + esc(hab[0]) + '</p></div>' +
          '<div class="sf-card"><small>需要警惕的盲区</small><p>' + esc(hab[1]) + '</p></div>' +
        '</div>' +
        '<div class="sf-card"><small>针对当前卡点的破局动作</small><p>' + esc(blk) + '</p></div>' +
        '<div class="sf-qs">' +
          qs.map(function (q, i) {
            return '<div class="sf-q"><i>0' + (i + 1) + '</i><span>' + esc(q) + '</span></div>';
          }).join('') +
        '</div>';
    }

    m.el.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-sf-val]');
      if (!btn) return;
      var wrap = btn.closest('[data-sf-dim]');
      if (!wrap) return;
      var key = wrap.getAttribute('data-sf-dim');
      prof[key] = btn.getAttribute('data-sf-val');
      saveSelfProfile(prof);
      wrap.querySelectorAll('button').forEach(function (x) {
        var on = x === btn;
        x.classList.toggle('on', on);
        x.setAttribute('aria-pressed', String(on));
      });
      renderReport();
    });

    renderReport();
  }

  /* ============================================================
     四、顶栏挂载：在论文模式下于原塔罗/入戏位置呈现「认识自己」与「典籍论文分析」
     ============================================================ */
  function mountHeaderTools() {
    var tools = doc.querySelector('#stHead .st-tools');
    if (!tools) return;
    if (!doc.getElementById('twsScholarBtn')) {
      var sb = doc.createElement('button');
      sb.type = 'button';
      sb.id = 'twsScholarBtn';
      sb.className = 'tws-head-skill-btn';
      sb.innerHTML = ico('scholar') + '<span>典籍论文</span>';
      sb.title = '检索中国古典文化典籍与专业论文并深度讲解（禁直接复制进正文）';
      sb.addEventListener('click', function () { openScholar(''); });
      tools.insertBefore(sb, tools.firstChild);
    }
    if (!doc.getElementById('twsSelfBtn')) {
      var sf = doc.createElement('button');
      sf.type = 'button';
      sf.id = 'twsSelfBtn';
      sf.className = 'tws-head-skill-btn';
      sf.innerHTML = ico('self') + '<span>认识自己</span>';
      sf.title = '认识自己 · 学术自我定位与思考梳理';
      sf.addEventListener('click', openSelfReflection);
      tools.insertBefore(sf, tools.firstChild);
    }
  }

  function boot() {
    mountHeaderTools();
    var tries = 0;
    var timer = setInterval(function () {
      mountHeaderTools();
      if (doc.getElementById('twsSelfBtn') || ++tries > 30) clearInterval(timer);
    }, 200);
  }

  window.TWS = window.TWS || {};
  window.TWS.scholar = {
    open: openScholar,
    openSelf: openSelfReflection,
    classics: CLASSICS
  };

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
