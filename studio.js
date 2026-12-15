/* ==========================================================================
   studio.js · V2.5.0 电脑版「书斋」界面增强（只在 desktop.html 加载）
   - 左栏：正在写的作品卡 / 导航（中文 + 拉丁名）/ 工具行（昼夜、模型标识）/ 落款
   - 纸面页眉：作品与章节、灵光小签、常用按钮
   - 右侧页边：今日落笔、上下文、本章伏笔、出场人物
   - 温度胶囊：史诗题词显影版
   - 灵光模式（TWSLux）：整页紫→金；请求换深度思考模型、放宽输出、带上全部设定与更多前文
   - 夜读配色：墨夜 / 青金 / 烛照 / 堇夜
   原有的对话、书稿、设定、伏笔逻辑全部不改，只调用它们暴露的接口。
   ========================================================================== */
(function(){
'use strict';
var root=document.documentElement;
if(root.dataset.shell!=='desktop') return;
var api=window.__ENDF__;
if(!api) return;
var S=api.S;
var VERSION='Beta V4.2.0';
VERSION=document.documentElement.dataset.studioVersion||VERSION;
function $(id){ return document.getElementById(id); }
function store(k,v){ try{ if(v===undefined) return localStorage.getItem(k); localStorage.setItem(k,v); }catch(e){ return null; } }
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
function D(){ return window.TWS&&window.TWS.data; }
var reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
function roman(n){ var r='',m=[[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']]; n=Math.max(1,Math.min(39,n|0)); m.forEach(function(p){ while(n>=p[0]){ r+=p[1]; n-=p[0]; } }); return r; }
var CN='零一二三四五六七八九十';
function cnNum(n){ if(n<=10) return CN[n]; if(n<20) return '十'+(n%10?CN[n%10]:''); if(n<100) return CN[Math.floor(n/10)]+'十'+(n%10?CN[n%10]:''); return String(n); }
function icon(p,w){ return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(w||1.6)+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>'; }
function isNonWebClient(){
  try{
    var w=window,nav=w.navigator||{},ua=String(nav.userAgent||''),loc=w.location||{};
    var proto=String(loc.protocol||''),host=String(loc.hostname||'');
    var mh=w.webkit&&w.webkit.messageHandlers;
    if(w.__TWS_CLIENT__) return true;
    if(w.TWSAndroid||host==='appassets.androidplatform.net') return true;
    if(mh&&(mh.toAccount||mh.toUpdate)) return true;
    if(w.chrome&&w.chrome.webview) return true;
    if(w.__TAURI__||w.__TAURI_INTERNALS__||w.Capacitor||w.cordova) return true;
    if(w.electron||w.electronAPI||(w.process&&w.process.versions&&w.process.versions.electron)) return true;
    if(/\bElectron\/\d|ToWritingStudio/i.test(ua)) return true;
    if(proto==='capacitor:'||proto==='app:'||proto==='tauri:'||proto==='ms-appx:'||proto==='ms-appx-web:') return true;
    if(nav.standalone===true) return true;
    if(w.matchMedia&&w.matchMedia('(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui), (display-mode: window-controls-overlay)').matches) return true;
  }catch(_){}
  return false;
}

var LOGO='<img class="to-mark" src="logo/to-feather.png" width="25" height="25" alt="" aria-hidden="true">';
/* 统一的模型标识：一架小星盘（原创） */
var MARK='<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="1.1" opacity=".35"/><g class="orb"><ellipse cx="12" cy="12" rx="10" ry="4.2" transform="rotate(-28 12 12)" stroke="currentColor" stroke-width="1.2"/><circle cx="20.6" cy="7.6" r="1.5" fill="currentColor"/></g><path class="star" d="M12 6.6c.5 3 1.9 4.4 4.9 5.4-3 1-4.4 2.4-4.9 5.4-.5-3-1.9-4.4-4.9-5.4 3-1 4.4-2.4 4.9-5.4z" fill="currentColor"/></svg>';

/* ============================================================
   服务商识别
   ============================================================ */
function provider(){
  return {name:window.TWSApi.label(window.TWSApi.presetFor(S.baseUrl)),ds:window.TWSApi.isDeepSeek(S)};
}

/* ============================================================
   灵光模式（TWSLux）
   ============================================================ */
var LUX_DS_MODEL='deepseek-v4-pro';      /* DeepSeek 官方文档当前列出的旗舰模型 */
var LUX_MAX_TOKENS=32768;
var lux=store('tws_lux')==='1';
function luxModelLabel(){
  var p=provider();
  if(!lux) return S.model||'';
  return p.ds?LUX_DS_MODEL+' · 深思':(S.model||'')+' · 灵光';
}
function extraContext(chapter, splitWritingContext){
  var d=D(); if(!d) return '';
  var pid=d.chapterProject(chapter); if(!pid) return '';
  var out=[];
  /* 全部设定（勾选的已在正常提示里，这里补上其余的） */
  var rest=d.listCards(pid).filter(function(c){ return !c.on; });
  if(rest.length){
    out.push('【其余设定（灵光模式：全部带上）】\n'+rest.map(function(c){
      var a=c.attrs||{},parts=[];
      if(c.body) parts.push(c.body);
      Object.keys(a).forEach(function(k){ if(a[k]) parts.push(k+'：'+a[k]); });
      return '- '+c.name+'（'+(d.CARD_KINDS[c.kind]||'设定')+'）：'+(parts.join('，')||'（无描述）');
    }).join('\n'));
  }
  if(!splitWritingContext){
    /* 未回收的伏笔 */
    var open=d.listThreads(pid).filter(function(t){ return t.status!=='done'; });
    if(open.length) out.push('【尚未回收的伏笔】\n'+open.map(function(t){ return '- '+t.name+(t.note?'：'+t.note:''); }).join('\n'));
    /* 当前章正文与上一章结尾 */
    var chs=allChapters(pid), cur=chapter.id, ci=-1;
    chs.forEach(function(c,i){ if(c.id===cur) ci=i; });
    if(ci>0&&chs[ci-1].content){ out.push('【上一章「'+chs[ci-1].title+'」结尾】\n'+String(chs[ci-1].content).slice(-1800)); }
    if(ci>=0&&chs[ci].content){ out.push('【当前章「'+chs[ci].title+'」已写正文（较长时只取最近部分）】\n'+String(chs[ci].content).slice(-8000)); }
  }
  if(!out.length) return '';
  return '\n\n'+out.join('\n\n')+'\n\n（灵光模式已开启：请充分利用以上设定、伏笔与前文，先深入构思再动笔，篇幅可以更长、更完整。）';
}
function allChapters(pid){
  var d=D(); if(!d) return [];
  var r=[]; d.listVolumes(pid).forEach(function(v){ r=r.concat(d.listChapters(v.id)); });
  return r;
}
function patchBody(body){
  var p=provider();
  if(p.ds){
    if(lux){
      body.model=LUX_DS_MODEL;
      body.thinking={type:'enabled'};
      body.max_tokens=Math.max(body.max_tokens||0,LUX_MAX_TOKENS);
    }
  }
  return body;
}
window.TWSLux={
  on:function(){ return lux; },
  extra:function(chapter, splitWritingContext){ return lux?extraContext(chapter, splitWritingContext):''; },
  patch:patchBody
};

/* ============================================================
   左栏
   ============================================================ */
var LABEL={'v-chat':'创作对话','v-book':'书稿','v-def':'故事设定','v-lore':'设定库','v-threads':'伏笔与时间线','__soon':'协作室','v-cfg':'设置'};
var built=false, opusMode=store('tws_opus_mode')||'book';
function buildRail(){
  var rail=document.querySelector('.rail');
  if(!rail||built||!$('railBook')) return false;
  built=true;
  var chatLink=rail.querySelector('[data-go="v-chat"]'), bookLink=$('railBook');
  if(chatLink) chatLink.after(bookLink);
  rail.querySelectorAll('.rail-btn[data-go]').forEach(function(b){
    var label=LABEL[b.dataset.go];
    if(!label) return;
    var caption=b.querySelector('span');
    if(!caption){ caption=document.createElement('span'); b.appendChild(caption); }
    caption.textContent=label;
    b.title=label;
    b.setAttribute('aria-label',label);
    var latin=b.querySelector('em');
    if(latin) latin.remove();
  });
  var opus=document.createElement('div');
  opus.className='st-opus';
  opus.innerHTML='<div class="st-sh st-osw" id="stOpusSh" role="tablist" aria-label="左栏顶部显示"><button type="button" role="tab" data-m="book">正在写 <i>Opus</i></button><button type="button" role="tab" data-m="quote">今日一句 <i>Sententia</i></button></div>'+
    '<button type="button" class="st-book" id="stBook" title="打开书稿"><b id="stBookName"></b><span class="m" id="stBookCh"></span><span class="st-bar"><i id="stBookBar" style="width:0"></i></span><span class="m" id="stBookMeta" style="font-size:0.75rem"></span></button>'+
    '<div class="st-quote" id="stQuote"><p class="q" id="stQ"></p><p class="tr" id="stQTr"></p><p class="src" id="stQSrc"></p><button type="button" class="st-qnew" id="stQNew">开始第一部作品 →</button></div>';
  rail.insertBefore(opus,rail.firstChild);
  $('stBook').addEventListener('click',function(){ window.showView&&window.showView('v-book'); });
  $('stQNew').addEventListener('click',function(){
    var st=curState();
    if(st.book){ opusMode='book'; store('tws_opus_mode','book'); refreshAll(); }
    else window.showView&&window.showView('v-book');
  });
  opus.querySelectorAll('.st-osw button').forEach(function(b){ b.addEventListener('click',function(e){
    e.stopPropagation(); opusMode=b.dataset.m; store('tws_opus_mode',b.dataset.m); refreshAll();
  }); });
  var fresh=$('studioNew'), firstNav=rail.querySelector('.rail-btn');
  if(fresh&&firstNav) rail.insertBefore(fresh,firstNav);
  /* 工具行：昼夜切换 + 模型 */
  var foot=document.createElement('div'); foot.className='st-foot';
  var th=$('btnTheme'); if(th) foot.appendChild(th);
  var mdl=document.createElement('button'); mdl.type='button'; mdl.className='st-model'; mdl.id='stModel'; mdl.title='切换模型';
  mdl.innerHTML='<span class="pv" id="stPv" role="img">'+MARK+'</span><span class="nm" id="stModelName"></span>';
  mdl.addEventListener('click',function(){ api.openModelPicker&&api.openModelPicker(); });
  foot.appendChild(mdl);
  rail.appendChild(foot);
  railMini(rail, foot);
  var col=document.createElement('div'); col.className='st-colophon';
  var nonWeb=isNonWebClient();
  col.innerHTML=nonWeb
    ? '<a class="st-home" href="#home" role="button" data-inapp-home="1" title="回到工作台首页" aria-label="回到工作台首页">'+LOGO+'<img class="st-wordmark" src="logo/to-wordmark.png" alt="To Writing Studio"></a><span class="ver">'+VERSION+'</span>'
    : '<a class="st-home" href="./" title="欢迎页" aria-label="返回欢迎页">'+LOGO+'<img class="st-wordmark" src="logo/to-wordmark.png" alt="To Writing Studio"></a><span class="ver">'+VERSION+'</span>';
  var homeLink=col.querySelector('.st-home');
  if(homeLink){
    homeLink.addEventListener('click',function(e){
      if(!nonWeb&&!isNonWebClient()) return;
      e.preventDefault();
      if(window.showView) window.showView('v-chat');
    });
  }
  rail.appendChild(col);
  setTimeout(function(){ window.dispatchEvent(new Event('resize')); },60);
  return true;
}
/* ============================================================
   左栏收成图标：鼠标停一会儿才展开（浮在正文上，不挤正文），离开就收回。
   收起时只是把整栏「裁窄」，里面的元素位置不变，图标正好留在窄条里。
   「固定展开」开关在左栏底部，记在 tws_rail_pin。
   ============================================================ */
var RAIL_OPEN_DELAY=600, RAIL_CLOSE_DELAY=220;
function railMini(rail, foot){
  /* 手机版也带 data-shell="desktop"，靠 data-device="phone" 区分；手机用底部标签栏，不需要这个 */
  if(root.getAttribute('data-shell')!=='desktop' || root.getAttribute('data-device')==='phone') return;
  var pin=document.createElement('button');
  pin.type='button'; pin.className='icon-btn st-pin'; pin.id='stPin';
  pin.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M9 4.5v15"/><path class="ar" d="M13.5 10l2 2-2 2"/></svg>';
  var mdl=$('stModel'); foot.insertBefore(pin, mdl||null);
  var openT=0, closeT=0;
  function setOpen(v){
    clearTimeout(openT); clearTimeout(closeT); openT=0;
    if(v){
      /* 导航下面的空白放得下作品卡才显示它，保证展开时上下的图标都不挪位置 */
      var sp=rail.querySelector('.rail-spacer'), op=rail.querySelector('.st-opus');
      root.classList.toggle('rail-roomy', !!(sp&&op&&sp.offsetHeight>=op.scrollHeight+30));
    }
    root.classList.toggle('rail-open', !!v);
  }
  function paintPin(){
    var pinned=store('tws_rail_pin')==='1';
    root.classList.toggle('rail-mini', !pinned);
    pin.classList.toggle('on', pinned);
    pin.title=pinned?'收起左栏（鼠标停一会儿再展开）':'固定展开左栏';
    pin.setAttribute('aria-label', pin.title);
    pin.setAttribute('aria-pressed', pinned?'true':'false');
    if(pinned) setOpen(false);
    setTimeout(function(){ window.dispatchEvent(new Event('resize')); },320);
  }
  pin.addEventListener('click',function(e){
    e.stopPropagation();
    var pinned=store('tws_rail_pin')==='1';
    store('tws_rail_pin', pinned?'0':'1');
    if(pinned) setOpen(false);
    paintPin();
  });
  /* 鼠标在栏里停够时间就展开；点过导航后鼠标没移出去，再停一会儿也照样展开 */
  function arm(){
    if(!root.classList.contains('rail-mini')) return;
    clearTimeout(closeT);
    if(root.classList.contains('rail-open') || openT) return;
    openT=setTimeout(function(){ openT=0; setOpen(true); }, RAIL_OPEN_DELAY);
  }
  rail.addEventListener('mouseenter',arm);
  rail.addEventListener('mousemove',arm);
  rail.addEventListener('mouseleave',function(){
    clearTimeout(openT); openT=0;
    if(!root.classList.contains('rail-open')) return;
    closeT=setTimeout(function(){ setOpen(false); }, RAIL_CLOSE_DELAY);
  });
  /* 展开着的时候点导航不收回（方便连着点），鼠标移出左栏才收；
     收起状态下点图标只是跳转，取消这一次的展开计时 */
  rail.addEventListener('click',function(){
    if(!root.classList.contains('rail-mini') || root.classList.contains('rail-open')) return;
    clearTimeout(openT); openT=0;
  });
  /* 键盘 Tab 进来时直接展开，Tab 出去就收回 */
  rail.addEventListener('focusin',function(e){
    if(root.classList.contains('rail-mini') && e.target.matches && e.target.matches(':focus-visible')) setOpen(true);
  });
  rail.addEventListener('focusout',function(e){
    if(root.classList.contains('rail-mini') && !rail.contains(e.relatedTarget) && !rail.matches(':hover')) setOpen(false);
  });
  document.addEventListener('keydown',function(e){ if(e.key==='Escape') setOpen(false); });
  /* 收起时导航按钮没有文字，用 title 当提示 */
  rail.querySelectorAll('.rail-btn,.studio-new').forEach(function(b){
    var t=b.querySelector('span'); if(t && !b.title) b.title=t.textContent.trim();
  });
  paintPin();
}
var lastPv='';
function paintModel(){
  var p=provider(), nm=$('stModelName'), pv=$('stPv');
  if(nm) nm.textContent=luxModelLabel();
  if(pv){
    pv.title=p.name; pv.setAttribute('aria-label','服务商：'+p.name);
    if(lastPv&&lastPv!==p.name&&!reduce){ pv.classList.remove('swap'); void pv.offsetWidth; pv.classList.add('swap'); }
    lastPv=p.name;
  }
}

/* ============================================================
   纸面页眉
   ============================================================ */
function buildHead(){
  var stage=$('stage'); if(!stage||$('stHead')) return;
  var h=document.createElement('header'); h.className='st-head'; h.id='stHead';
  h.innerHTML='<span class="st-crumb"><span class="bk" id="stCrumbBook"></span><span class="sl" id="stCrumbSl">/</span><b id="stCrumbT">创作对话</b></span>'+
    '<button type="button" class="st-lux" id="stLuxChip" title="关闭灵光模式">✦ 灵光 <span class="lat">Lux</span></button>'+
    '<span class="sp"></span><span class="st-tools" id="stTools"></span>';
  stage.insertBefore(h,stage.firstChild);
  var tools=$('stTools');
  ['twsChapterChip','btnMore','btnDrawer'].forEach(function(id){ var e=$(id); if(e) tools.appendChild(e); });
  var mc=$('modelChip'); if(mc) mc.style.display='none';
  $('stLuxChip').addEventListener('click',function(){ setLux(false,this); });
}
function curState(){
  var d=D(); var r={book:'',chapter:null,vi:0,ci:0,pid:null};
  if(!d) return r;
  var DD=d.D, chatOpen=!!document.querySelector('#v-chat.active'), convo=chatOpen&&curConv();
  var linked=convo&&DD.chapters.find(function(c){ return c.convId===convo.id; });
  var pid=linked?d.chapterProject(linked):DD.activeProject, chapterId=chatOpen?(linked&&linked.id):DD.activeChapter;
  r.pid=pid;
  var p=pid&&d.getProject(pid); if(!p) return r;
  r.book=p.name;
  var vols=d.listVolumes(pid);
  vols.forEach(function(v,vi){ d.listChapters(v.id).forEach(function(c,ci){ if(c.id===chapterId){ r.chapter=c; r.vi=vi+1; r.ci=ci+1; } }); });
  r.words=d.projectWords(pid); r.count=allChapters(pid).length;
  return r;
}
function refreshHead(){
  var st=curState(), t=$('chatTitle');
  var ttl=st.chapter?('第'+cnNum(st.ci)+'章 · '+st.chapter.title):(t?t.textContent:'创作对话');
  if($('stCrumbBook')){ $('stCrumbBook').textContent=st.book?'《'+st.book+'》':''; $('stCrumbSl').style.display=st.book?'':'none'; $('stCrumbT').textContent=ttl; }
  var op=document.querySelector('.st-opus');
  if(op){
    var mode=(!st.book||opusMode==='quote')?'quote':'book';
    op.classList.toggle('noopus',mode==='quote');
    op.querySelectorAll('.st-osw button').forEach(function(b){ var on=b.dataset.m===mode; b.classList.toggle('on',on); b.setAttribute('aria-selected',String(on)); b.disabled=(b.dataset.m==='book'&&!st.book); });
    $('stQNew').textContent=st.book?'回到《'+st.book+'》 →':'开始第一部作品 →';
    if(!st.book&&!op.dataset.q){ var q=todayQuote(); op.dataset.q='1'; $('stQ').textContent=q[0]; $('stQTr').textContent=q[1]; $('stQTr').style.display=q[1]?'':'none'; $('stQSrc').textContent='— '+q[2]; $('stQ').classList.toggle('la',/^[A-Za-z]/.test(q[0])); }
  }
  if($('stBookName')){
    $('stBookName').textContent=st.book?'《'+st.book+'》':'';
    $('stBookCh').textContent=st.chapter?('第'+cnNum(st.ci)+'章 · '+st.chapter.title):(st.book?'还没有选中章节':'在书稿里新建一部作品');
    var pos=st.chapter&&st.count?Math.round(st.ci/st.count*100):0;
    $('stBookBar').style.width=pos+'%';
    $('stBookMeta').textContent=st.book?('全书 '+(st.words||0).toLocaleString('zh-CN')+' 字 · '+(st.count||0)+' 章'):'';
  }
  return st;
}

/* 今日一句：没有作品时，左栏顶上换成一句古今中外谈写作的话（均为公版古籍与拉丁格言），每天换一句 */
var QUOTES=[
 ['读书破万卷，下笔如有神。','','杜甫《奉赠韦左丞丈二十二韵》'],
 ['Nulla dies sine linea.','无一日不落笔。','老普林尼《博物志》记画家阿佩莱斯'],
 ['文章千古事，得失寸心知。','','杜甫《偶题》'],
 ['Verba volant, scripta manent.','言语飞逝，文字长存。','拉丁谚语'],
 ['为人性僻耽佳句，语不惊人死不休。','','杜甫《江上值水如海势聊短述》'],
 ['Ars longa, vita brevis.','技艺长久，人生短暂。','希波克拉底语，塞涅卡拉丁译'],
 ['文章本天成，妙手偶得之。','','陆游《文章》'],
 ['Festina lente.','从容地快。','奥古斯都格言'],
 ['看似寻常最奇崛，成如容易却艰辛。','','王安石《题张司业诗》'],
 ['Carpe diem.','把握今日。','贺拉斯《颂歌》'],
 ['吟安一个字，捻断数茎须。','','卢延让《苦吟》'],
 ['Dum spiro, spero.','一息尚存，希望不灭。','拉丁格言'],
 ['不积跬步，无以至千里。','','《荀子·劝学》'],
 ['Gutta cavat lapidem.','滴水穿石。','奥维德《黑海书简》'],
 ['两句三年得，一吟双泪流。','','贾岛《题诗后》'],
 ['Audentes fortuna iuvat.','命运眷顾勇者。','维吉尔《埃涅阿斯纪》'],
 ['笔落惊风雨，诗成泣鬼神。','','杜甫《寄李十二白二十韵》'],
 ['Per aspera ad astra.','循此苦旅，以达天际。','拉丁格言']];
function todayQuote(){
  var d=new Date(), start=new Date(d.getFullYear(),0,0), day=Math.floor((d-start)/864e5);
  return QUOTES[day%QUOTES.length];
}

/* ============================================================
   对话区：章首标题 + 空白页文字
   ============================================================ */
function decorateChat(){
  var chat=$('chat'); if(!chat) return;
  var em=chat.querySelector('.empty');
  if(em){
    var t=em.querySelector('.em-t'), en=em.querySelector('.em-en');
    if(t&&t.innerHTML.indexOf('。')<0){ t.innerHTML='让故事，<br>在此发生<span class="studio-period">。</span>'; }
    if(en&&en.textContent!=='Incipit fabula') en.textContent='Incipit fabula';
    var old=chat.querySelector('.st-chhead'); if(old) old.remove();
    return;
  }
  if(!chat.querySelector('.msg')) return;
  var st=curState(), t2=$('chatTitle');
  var eye=st.chapter?('卷'+cnNum(st.vi)+' · 第'+cnNum(st.ci)+'章'):'创作对话';
  var lat=st.chapter?('Caput '+roman(st.ci)):'Colloquium';
  var h1=st.chapter?st.chapter.title:(t2?t2.textContent:'新建对话');
  var hd=chat.querySelector('.st-chhead');
  if(!hd){ hd=document.createElement('div'); hd.className='st-chhead'; chat.insertBefore(hd,chat.firstChild); hd.dataset.k=''; }
  var k=eye+'|'+lat+'|'+h1;
  if(hd.dataset.k!==k){ hd.dataset.k=k; hd.innerHTML='<div class="eye">'+esc(eye)+' <span class="lat">'+esc(lat)+'</span></div><h1>'+esc(h1)+'</h1><div class="st-rule"></div>'; }
}

/* ============================================================
   右侧页边
   ============================================================ */
function buildMargin(){
  var vp=document.querySelector('.viewport'); if(!vp||$('stMargin')) return;
  var m=document.createElement('aside'); m.className='st-margin'; m.id='stMargin'; m.setAttribute('aria-label','页边');
  m.innerHTML=
    '<div class="st-mcard"><div class="st-mh">今日落笔 <span class="lat">Hodie</span><button type="button" id="stGoalBtn">目标</button></div>'+
      '<div class="st-big"><b id="stToday">0</b><span id="stGoal">/ 2,000 字</span></div>'+
      '<div class="st-bar" style="height:6px;border-radius:3px"><i id="stTodayBar" style="width:0"></i></div><span class="st-note" id="stTodayNote"></span></div>'+
    '<div class="st-mcard"><div class="st-mh">上下文 <span class="lat">Memoria</span></div>'+
      '<div class="st-ring"><svg width="66" height="66" viewBox="0 0 66 66" role="img" aria-label="上下文用量"><circle class="bgc" cx="33" cy="33" r="27" fill="none" stroke-width="6"/><circle class="fg" id="stRingFg" cx="33" cy="33" r="27" fill="none" stroke-width="6" stroke-linecap="round" stroke-dasharray="169.6" stroke-dashoffset="169.6" transform="rotate(-90 33 33)"/></svg>'+
      '<div style="display:flex;flex-direction:column;gap:4px"><b id="stCtxPct">0%</b><span class="st-note" id="stCtxTok"></span></div></div></div>'+
    '<div class="st-mcard"><div class="st-mh">本书伏笔 <span class="lat">Vestigia</span><button type="button" data-go="v-threads">全部</button></div><div id="stThreads" style="display:flex;flex-direction:column;gap:10px"></div></div>'+
    '<div style="display:flex;flex-direction:column;gap:10px"><div class="st-mh" style="padding:0 4px">出场人物 <span class="lat">Personae</span><button type="button" data-go="v-lore">设定库</button></div><div class="st-people" id="stPeople"></div></div>'+
    '<details class="st-mcard st-session-card"><summary>本次输入统计</summary><div class="st-session-times"><div><small>输入活跃</small><b id="stWritingTime">00:00</b></div><div><small>其他时间</small><b id="stIdleTime">00:00</b></div></div></details>';
  vp.appendChild(m);
  if(root.dataset.device!=='phone'){
    root.classList.add('ink-enabled','ink-panel-collapsed');
    var pulse=document.createElement('button'); pulse.type='button'; pulse.id='stInkPulse';
    inkPulseNode=pulse;
    pulse.setAttribute('aria-controls','stMargin');
    pulse.innerHTML='<span class="st-ink-mark" aria-hidden="true"></span><span>页边</span>';
    pulse.addEventListener('click',function(){ setInkPanel(pulse.getAttribute('aria-expanded')!=='true'); });
    vp.appendChild(pulse);
    var close=document.createElement('button'); close.type='button'; close.id='stInkClose'; close.textContent='×'; close.setAttribute('aria-label','收起页边');
    close.addEventListener('click',function(){ setInkPanel(false); pulse.focus({preventScroll:true}); }); m.appendChild(close);
    window.TWS.openInkMargin=function(){ setInkPanel(true); };
    setInkPanel(false);
  }
  m.querySelectorAll('[data-go]').forEach(function(b){ b.addEventListener('click',function(){ window.showView&&window.showView(b.dataset.go); }); });
  $('stGoalBtn').addEventListener('click',function(){ var c=$('twsGoalChip'); window.showView&&window.showView('v-book'); if(c) setTimeout(function(){ c.click(); },350); });
  initWritingClock();
}
/* Input activity only affects the ink mark and the session counters. */
var INK_ACTIVITY_WINDOW_MS=1800;
var inkPulseNode=null;
var writingClock={started:false,last:0,tick:0,writing:0,idle:0,timer:null,pulseTimer:null,context:''};
function fmtClock(ms){ var n=Math.floor(ms/1000); return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0'); }
function inkContext(){
  var view=document.querySelector('.view.active');
  if(!view) return '';
  if(view.id==='v-chat') return view.id;
  return view.id==='v-book'&&(view.querySelector('#twsContent')||(root.classList.contains('tws-focus')&&$('twsContent')))?view.id:'';
}
function syncInkContext(){
  var next=inkContext(),c=writingClock; if(next===c.context){ dockInkPulse(); return; }
  accountWritingTime(performance.now()); c.context=next;
  root.classList.toggle('ink-context-active',!!next);
  dockInkPulse();
  clearTimeout(c.pulseTimer);
  if(inkPulseNode) inkPulseNode.classList.remove('ink-writing');
  if(!next) setInkPanel(false);
}
function dockInkPulse(){
  var p=$('stInkPulse')||inkPulseNode; if(!p) return;
  var composer=writingClock.context==='v-chat'?document.querySelector('#v-chat .composer'):null;
  var chapter=writingClock.context==='v-book'?document.querySelector('#v-book .tws-ch-head'):null;
  var host=composer||chapter||document.querySelector('.viewport');
  if(host&&p.parentNode!==host) host.appendChild(p);
  p.classList.toggle('ink-at-composer',!!composer);
  p.classList.toggle('ink-at-chapter',!!chapter);
}
function setInkPanel(open){
  if(!root.classList.contains('ink-enabled')) return;
  open=!!open&&!!writingClock.context;
  root.classList.toggle('ink-panel-collapsed',!open);
  var m=$('stMargin'),p=$('stInkPulse');
  if(m){ m.inert=!open; m.setAttribute('aria-hidden',String(!open)); }
  if(p){
    p.setAttribute('aria-expanded',String(open));
    p.title=open?'收起页边':'打开页边';
  }
}
function accountWritingTime(now){
  var c=writingClock;
  if(c.started&&c.context&&!document.hidden){
    var dt=Math.max(0,now-c.tick),active=Math.max(0,Math.min(now,c.last+INK_ACTIVITY_WINDOW_MS)-c.tick);
    c.writing+=active; c.idle+=Math.max(0,dt-active);
  }
  c.tick=now;
  var w=$('stWritingTime'),i=$('stIdleTime'),writing=fmtClock(c.writing),idle=fmtClock(c.idle);
  if(w&&w.textContent!==writing) w.textContent=writing;
  if(i&&i.textContent!==idle) i.textContent=idle;
}
function initWritingClock(){
  if(writingClock.timer) return;
  function activity(e){
    if(!e.target||!e.target.matches||!e.target.matches('#twsContent,#input')) return;
    if(e.isComposing||(e.type==='compositionend'&&!e.data)) return;
    var context=writingClock.context;
    if((context!=='v-chat'||!e.target.matches('#input'))&&(context!=='v-book'||!e.target.matches('#twsContent'))) return;
    var c=writingClock,now=performance.now();
    accountWritingTime(now);
    c.started=true; c.last=now; c.tick=now;
    var pulse=inkPulseNode; if(!pulse) return;
    pulse.classList.add('ink-writing');
    clearTimeout(c.pulseTimer);
    c.pulseTimer=setTimeout(function(){ pulse.classList.remove('ink-writing'); },220);
  }
  document.addEventListener('input',activity);
  document.addEventListener('compositionend',activity);
  var scopeObserver=new MutationObserver(syncInkContext);
  document.querySelectorAll('.view').forEach(function(view){ scopeObserver.observe(view,{attributes:true,attributeFilter:['class']}); });
  var book=$('v-book'); if(book) scopeObserver.observe(book,{childList:true,subtree:true});
  document.addEventListener('visibilitychange',function(){ writingClock.tick=performance.now(); });
  document.addEventListener('keydown',function(e){
    if(e.key!=='Escape'||e.defaultPrevented||e.isComposing||document.querySelector('.tws-modal-wrap')) return;
    var pulse=inkPulseNode;
    if(!pulse||pulse.getAttribute('aria-expanded')!=='true') return;
    var focusInMargin=$('stMargin').contains(document.activeElement);
    setInkPanel(false);
    if(focusInMargin) pulse.focus({preventScroll:true});
  });
  writingClock.timer=setInterval(function(){ accountWritingTime(performance.now()); },1000);
  syncInkContext();
}
function fmtK(n){ return n>=1000?(n/1000).toFixed(n>=10000?0:1)+'K':String(n); }
function refreshMargin(st){
  var d=D(); if(!$('stMargin')) return;
  var today=d?d.todayWords():0, goal=(d&&d.D.goal)||2000;
  $('stToday').textContent=today.toLocaleString('en-US');
  $('stGoal').textContent='/ '+goal.toLocaleString('en-US')+' 字';
  $('stTodayBar').style.width=Math.min(100,today/goal*100)+'%';
  var progress=today>=goal?'今天的目标已完成':'再写 '+(goal-today).toLocaleString('en-US')+' 字完成今天的目标';
  var pulse=$('stInkPulse'); if(pulse){
    pulse.style.setProperty('--ink-fill',Math.min(100,today/goal*100)+'%');
    pulse.setAttribute('aria-label','页边。今天已写 '+today.toLocaleString('en-US')+' 字。'+progress);
  }
  $('stTodayNote').textContent=progress;
  var limit=S.limit||128000, used=S.used||0;
  if(lux){ var ex=extraContext(st.chapter); used+=Math.round(ex.length*0.8); }
  var pct=Math.min(100,Math.round(used/limit*100));
  $('stCtxPct').textContent=pct+'%';
  $('stCtxTok').textContent=fmtK(used)+' / '+fmtK(limit)+(lux?' · 含灵光':'');
  $('stRingFg').setAttribute('stroke-dashoffset',(169.6*(1-pct/100)).toFixed(1));
  var th=$('stThreads'), pp=$('stPeople');
  if(!d||!st.pid){ th.innerHTML='<span class="st-empty">建好作品后，埋下的伏笔会列在这里。</span>'; pp.innerHTML='<span class="st-empty">设定库里的人物会出现在这里。</span>'; return; }
  var ts=d.listThreads(st.pid).slice().sort(function(a,b){ return (a.status==='done')-(b.status==='done'); }).slice(0,4);
  th.innerHTML=ts.length?ts.map(function(t){ var done=t.status==='done'; return '<div class="st-thr'+(done?' done':'')+'"><i></i><span class="t">'+esc(t.name)+'</span><em>'+(done?'已回收':'待回收')+'</em></div>'; }).join(''):'<span class="st-empty">还没有记下伏笔。</span>';
  var ps=d.listCards(st.pid,'character').slice(0,8);
  pp.innerHTML=ps.length?(window.TWS&&window.TWS.fun?window.TWS.fun.peopleHtml(ps):ps.map(function(c){ return '<span>'+esc(c.name)+'</span>'; }).join('')):'<span class="st-empty">设定库里还没有人物。</span>';
}

/* ============================================================
   温度胶囊
   ============================================================ */
var MAX_T=(window.TWSApi&&window.TWSApi.MAX_TEMPERATURE)||1.2;
var LV=[
 {max:.25,name:'严谨',lat:'Severitas',hold:3600,d:'用词保守，紧扣设定与前文，几乎不自由发挥。适合润色、改错、定稿前收口。',w:[['z','天地玄黄，宇宙洪荒'],['l','In principio erat Verbum'],['z','关关雎鸠，在河之洲'],['l','Arma virumque cano']]},
 {max:.55,name:'稳妥',lat:'Prudentia',hold:3200,d:'在合理范围内变化，优先保证情节连贯。日常续写最安全的选择。',w:[['z','路漫漫其修远兮'],['l','In nova fert animus mutatas dicere formas'],['z','蒹葭苍苍，白露为霜'],['g','Ἄνδρα μοι ἔννεπε, Μοῦσα']]},
 {max:.85,name:'均衡',lat:'Aequitas',hold:2800,d:'措辞与思路都有一定新鲜感，多数场景的默认值。',w:[['z','夸父与日逐走'],['l','Audentes fortuna iuvat'],['z','精卫衔微木，将以填沧海'],['g','Μῆνιν ἄειδε θεὰ Πηληϊάδεω Ἀχιλῆος']]},
 {max:1.05,name:'放飞',lat:'Libertas',hold:2400,d:'用词更有跳跃感，容易冒出意外的好句子，适合场景展开与描写。',w:[['z','北冥有鱼，其名为鲲'],['l','Sic itur ad astra'],['z','抟扶摇而上者九万里'],['l','Per aspera ad astra']]},
 {max:1.21,name:'狂野',lat:'Furor',hold:2000,d:'高发散度，适合头脑风暴找灵感；已控制在安全上限内，避免高温乱语。',w:[['z','刑天舞干戚，猛志固常在'],['l','Flectere si nequeo superos, Acheronta movebo'],['z','羿上射十日而下杀猰貐'],['g','Πάντα ῥεῖ']]}];
function curTemp(){ var v=typeof S.temperature==='number'&&isFinite(S.temperature)?S.temperature:0.8; return Math.max(0,Math.min(MAX_T,v)); }
function lvOf(v){ for(var i=0;i<LV.length;i++) if(v<=LV[i].max) return i; return 4; }
var tp,cap,fill,ln,txt,thumb,range,descEl,pill;
var cur=-1,idx=0,timer=null,pct=40,PADL=16,PADR=48,scrollAnim=null,descT=null;
function buildTemp(){
  var wrap=document.querySelector('.composer .input-wrap'); if(!wrap||$('stTpill')) return;
  var send=wrap.querySelector('.send');
  pill=document.createElement('button'); pill.type='button'; pill.className='st-tpill'; pill.id='stTpill';
  pill.setAttribute('aria-haspopup','dialog'); pill.setAttribute('aria-expanded','false'); pill.title='温度 · 决定 AI 写得多保守或多放飞';
  pill.innerHTML='<span class="T">T</span><span class="nm" id="stPillName"></span><span class="v" id="stPillVal"></span>';
  wrap.insertBefore(pill,send);
  tp=document.createElement('div'); tp.className='st-tp'; tp.id='stTp'; tp.setAttribute('role','dialog'); tp.setAttribute('aria-label','温度调节');
  tp.innerHTML=
    '<div class="top"><div class="nmx"><span class="lat" id="stTLat"></span><b id="stTName"></b></div><span class="val" id="stTVal"></span>'+
      '<button type="button" class="st-bulb" id="stBulb" aria-pressed="false" aria-label="灵光模式" title="灵光模式"><span class="halo"></span>'+
      '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><line class="ray" x1="12" y1="0.5" x2="12" y2="2.5"/><line class="ray" x1="3.5" y1="4" x2="5" y2="5.5"/><line class="ray" x1="20.5" y1="4" x2="19" y2="5.5"/><line class="ray" x1="0.8" y1="11" x2="2.8" y2="11"/><line class="ray" x1="23.2" y1="11" x2="21.2" y2="11"/><path class="glass" d="M12 4.5a6 6 0 0 0-3.6 10.8c.7.55 1.1 1.3 1.1 2.1V18h5v-.6c0-.8.4-1.55 1.1-2.1A6 6 0 0 0 12 4.5z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M10.4 13.2l1-1.4 1.2 1.4 1-1.4" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/><path d="M9.8 20.2h4.4M10.5 22.2h3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg></button>'+
      '<div class="st-btip" id="stBtip" role="status" aria-live="polite"><i aria-hidden="true">✦</i>Token 与上下文用量显著增加<span class="lat">Lux</span></div></div>'+
    '<div class="st-cap" id="stCap"><div class="st-mhint"><span class="s" aria-hidden="true">✦</span>创新性大幅提升<span class="lat">Ingenium</span></div>'+
      '<div class="clip"><div class="fill" id="stFill"><div class="ln" id="stLn" aria-hidden="true"><div class="txt" id="stTxt"></div></div></div><div class="sheen"></div></div>'+
      '<div class="thumb" id="stThumb"></div><label for="stRange" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">温度</label>'+
      '<input type="range" id="stRange" min="0" max="'+MAX_T+'" step="0.1"></div>'+
    '<div class="st-ticks" id="stTicks">'+LV.map(function(l,i){ return '<button type="button" data-v="'+[0.2,0.5,0.8,1.0,1.2][i]+'"><small>'+['I','II','III','IV','V'][i]+'</small><span>'+l.name+'</span></button>'; }).join('')+'</div>'+
    '<div class="st-desc" id="stDesc"></div>'+
    '<div class="st-tfoot"><span class="lat">Scribere est vivere</span><button type="button" id="stTReset">恢复默认 0.8</button></div>';
  document.body.appendChild(tp);
  cap=$('stCap'); fill=$('stFill'); ln=$('stLn'); txt=$('stTxt'); thumb=$('stThumb'); range=$('stRange'); descEl=$('stDesc');
  range.addEventListener('input',function(){ stopScroll(); paintT(); applyTemp(+range.value); });
  tp.querySelectorAll('#stTicks button').forEach(function(b){ b.addEventListener('click',function(){ range.value=b.dataset.v; stopScroll(); paintT(); applyTemp(+range.value); }); });
  $('stTReset').addEventListener('click',function(){ range.value=0.8; stopScroll(); paintT(); applyTemp(0.8); });
  pill.addEventListener('click',function(e){ e.stopPropagation(); tp.classList.contains('open')?closeTp():openTp(); });
  tp.addEventListener('click',function(e){ e.stopPropagation(); });
  document.addEventListener('click',function(){ if(tp.classList.contains('open')) closeTp(); });
  document.addEventListener('keydown',function(e){ if(e.key==='Escape') closeTp(); });
  window.addEventListener('resize',function(){ if(tp.classList.contains('open')) placeTp(); });
  $('stBulb').addEventListener('click',function(){ setLux(!lux,this); });
  var tr=$('tempRange'); if(tr) tr.addEventListener('change',paintPill);
  if(window.TWS){
    var prevRefresh=window.TWS.refreshTempBtn;
    window.TWS.refreshTempBtn=function(){ if(prevRefresh) prevRefresh(); paintPill(); };
  }
  paintPill();
}
function applyTemp(v){
  v=Math.max(0,Math.min(MAX_T,Math.round(v*10)/10)); S.temperature=v;
  try{ window.TWSApi&&window.TWSApi.storeTemperature&&window.TWSApi.storeTemperature(v); }catch(e){}
  try{ api.save&&api.save(); }catch(e){}
  var tr=$('tempRange'),tv=$('tempVal'); if(tr) tr.value=String(v); if(tv) tv.textContent=v.toFixed(1);
  paintPill();
}
function paintPill(){ var v=curTemp(); if($('stPillName')){ $('stPillName').textContent=LV[lvOf(v)].name; $('stPillVal').textContent=v.toFixed(1); } }
function placeTp(){
  var r=pill.getBoundingClientRect(), w=tp.offsetWidth||372;
  var left=Math.max(12,Math.min(r.right-w+40,window.innerWidth-w-12));
  tp.style.left=left+'px'; tp.style.bottom=(window.innerHeight-r.top+14)+'px';
  tp.style.transformOrigin=Math.max(10,Math.min(95,(r.left+r.width/2-left)/w*100))+'% 100%';
}
function openTp(){ range.value=curTemp(); placeTp(); tp.classList.add('open'); pill.setAttribute('aria-expanded','true'); cur=-1; paintT(); }
function closeTp(){ if(!tp) return; tp.classList.remove('open'); pill&&pill.setAttribute('aria-expanded','false'); clearTimeout(timer); stopScroll(); }
function esc1(c){ return c==='<'?'&lt;':c==='&'?'&amp;':c; }
function room(){ return cap.clientWidth*pct/100-PADL-PADR; }
function place(){
  if(scrollAnim) return;
  var r=room(),tw=txt.scrollWidth,fit=tw<=r;
  ln.classList.toggle('fit',fit);
  txt.style.transform='translate('+(fit?PADL+(r-tw)/2:PADL).toFixed(1)+'px,-50%)';
}
function stopScroll(){ if(scrollAnim){ scrollAnim.cancel(); scrollAnim=null; } }
function show(){
  if(cur<0||!tp.classList.contains('open')) return;
  stopScroll();
  var p=LV[cur].w[idx%LV[cur].w.length],chars=Array.from(p[1]),step=Math.min(55,900/chars.length),h='';
  chars.forEach(function(c,k){ h+='<span class="'+p[0]+'" style="transition-delay:'+Math.round(k*step)+'ms">'+esc1(c)+'</span>'; });
  txt.className='txt'; txt.innerHTML=h; place(); void txt.offsetWidth; txt.classList.add('in');
  var revealMs=chars.length*step+700, hold=LV[cur].hold;
  clearTimeout(timer);
  timer=setTimeout(function(){
    var over=txt.scrollWidth-room();
    if(over>4&&txt.animate&&!reduce){
      var dur=Math.max(1600,over*22);
      scrollAnim=txt.animate([{transform:'translate('+PADL+'px,-50%)'},{transform:'translate('+(PADL-over).toFixed(1)+'px,-50%)'}],{duration:dur,easing:'cubic-bezier(.45,0,.25,1)',fill:'forwards',delay:400});
      ln.classList.remove('fit');
      timer=setTimeout(fadeNext,400+dur+hold*.7);
    }else timer=setTimeout(fadeNext,hold);
  },revealMs);
}
function fadeNext(){ txt.classList.add('out'); timer=setTimeout(function(){ idx++; show(); },560); }
function setDesc(d,now){ clearTimeout(descT); if(now){ descEl.textContent=d; descEl.style.opacity=1; return; } descEl.style.opacity=0; descT=setTimeout(function(){ descEl.textContent=d; descEl.style.opacity=1; },260); }
function paintT(){
  var v=+range.value,i=lvOf(v),max=v>=MAX_T; pct=Math.max(v/MAX_T*100,14);
  tp.classList.toggle('max',max);
  fill.style.width=pct+'%'; thumb.style.left='calc('+pct+'% - 38px)';
  $('stTVal').textContent=v.toFixed(1);
  if(!scrollAnim) place();
  if(i!==cur){
    var first=cur<0; cur=i; idx=0; setDesc(LV[i].d,first);
    $('stTName').textContent=LV[i].name; $('stTLat').textContent=LV[i].lat;
    tp.querySelectorAll('#stTicks button').forEach(function(b,k){ b.classList.toggle('on',k===i); });
    if(!first&&!reduce) [$('stTName'),$('stTLat')].forEach(function(e,k){ e.animate([{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:450,delay:k*60,easing:'cubic-bezier(.22,1,.36,1)',fill:'backwards'}); });
    clearTimeout(timer); stopScroll();
    if(first){ show(); return; }
    txt.classList.add('out'); timer=setTimeout(show,520);
  }
}
if(document.fonts&&document.fonts.ready) document.fonts.ready.then(function(){ if(tp&&tp.classList.contains('open')) place(); });

/* ============================================================
   灵光开关
   ============================================================ */
var wave=null,tipT=null;
function setLux(on,from){
  lux=!!on; store('tws_lux',lux?'1':'0');
  if(from&&!reduce){
    if(!wave){ wave=document.createElement('div'); wave.className='st-wave'; document.body.appendChild(wave); }
    var r=from.getBoundingClientRect();
    wave.style.left=(r.left+r.width/2)+'px'; wave.style.top=(r.top+r.height/2)+'px';
    wave.style.background=lux?'radial-gradient(circle,rgba(255,226,150,0) 40%,rgba(255,214,120,.42) 62%,rgba(255,214,120,0) 72%)':'radial-gradient(circle,rgba(160,150,240,0) 40%,rgba(140,128,240,.32) 62%,rgba(140,128,240,0) 72%)';
    wave.classList.remove('go'); void wave.offsetWidth; wave.classList.add('go');
  }
  root.classList.toggle('lux',lux);
  var b=$('stBulb'); if(b) b.setAttribute('aria-pressed',String(lux));
  var cfgB=$('stLuxCfg'); if(cfgB) cfgB.textContent=lux?'关闭':'开启';
  clearTimeout(tipT);
  var tip=$('stBtip');
  if(tip){ if(lux&&from){ tip.classList.add('on'); tipT=setTimeout(function(){ tip.classList.remove('on'); },3000); } else tip.classList.remove('on'); }
  paintModel(); refreshAll();
}

/* ============================================================
   配置页：夜读配色 + 整体字号调节 + 灵光；各区块拉丁眉题
   ============================================================ */
var NIGHTS=[['ink','墨夜','Atramentum','#1b1a1f','#9a90dc'],['lapis','青金','Lapis','#141a2c','#8f9cff'],['candle','烛照','Lucerna','#1f1a15','#a99af0'],['violet','堇夜','Viola','#1a1724','#8a7ff2']];
var FONT_SCALE_KEY='tws_ui_font_scale';
var FONT_PRESETS=[[90,'紧凑','Compacta'],[100,'标准','Normalis'],[110,'偏大','Maior'],[125,'大号','Magna'],[135,'特大','Maxima']];
function clampFontScale(v){
  var n=parseInt(v,10);
  if(!isFinite(n)) return 100;
  return Math.max(85,Math.min(140,n));
}
function getFontScale(){ return clampFontScale(store(FONT_SCALE_KEY)||'100'); }
function fontPresetLabel(s){
  for(var i=0;i<FONT_PRESETS.length;i++){ if(FONT_PRESETS[i][0]===s) return FONT_PRESETS[i][1]; }
  return '自定义';
}
function applyFontScale(v,silent){
  var s=clampFontScale(v);
  if(s===100){
    root.style.removeProperty('font-size');
    root.removeAttribute('data-font-scale');
  }else{
    root.style.fontSize=s+'%';
    root.dataset.fontScale=String(s);
  }
  store(FONT_SCALE_KEY,String(s));
  document.querySelectorAll('#stFontSeg button').forEach(function(b){
    var on=parseInt(b.dataset.fs,10)===s;
    b.classList.toggle('on',on);
    b.setAttribute('aria-pressed',String(on));
  });
  var rng=$('stFontRange'); if(rng){ rng.value=String(s); rng.setAttribute('aria-valuetext',s+'%'); }
  var val=$('stFontVal'); if(val) val.textContent=s+'%';
  var dn=$('stFontDown'); if(dn) dn.disabled=s<=85;
  var up=$('stFontUp'); if(up) up.disabled=s>=140;
  var rst=$('stFontReset'); if(rst) rst.disabled=s===100;
  var hint=$('stFontHint');
  if(hint){
    hint.textContent='当前 '+s+'%（'+fontPresetLabel(s)+'）· 界面菜单、创作对话与书稿正文同步缩放';
  }
  if(!silent) toastMsg('整体字号已设为 '+s+'%');
}
window.__TWS_FONT_SCALE__={get:getFontScale,set:applyFontScale};
applyFontScale(getFontScale(),true);

function applyNight(n){ if(n==='violet') root.removeAttribute('data-night'); else root.dataset.night=n; store('tws_night',n);
  document.querySelectorAll('#stNight button').forEach(function(b){ b.classList.toggle('on',b.dataset.n===n); }); }
function buildCfg(){
  var body=document.querySelector('#v-cfg .cfg-body'); if(!body||$('stNight')) return;
  var sec=document.createElement('div'); sec.className='cfg-sec';
  sec.innerHTML='<div class="cfg-label"><span class="sq"></span>夜读配色 <span class="lat" style="margin-left:6px;color:var(--mut)">Nox</span></div>'+
    '<div class="st-nseg" id="stNight">'+NIGHTS.map(function(n){ return '<button type="button" data-n="'+n[0]+'"><i style="background:linear-gradient(135deg,'+n[3]+' 55%,'+n[4]+' 55%)"></i>'+n[1]+' <small>'+n[2]+'</small></button>'; }).join('')+'</div>'+
    '<div class="st-fscale" id="stFontSec">'+
      '<div class="cfg-label"><span class="sq"></span>整体字号调节 <span class="lat" style="margin-left:6px;color:var(--mut)">Typographia</span></div>'+
      '<div class="st-fseg" id="stFontSeg" role="group" aria-label="整体字号预设">'+FONT_PRESETS.map(function(p){ return '<button type="button" data-fs="'+p[0]+'" aria-pressed="false">'+p[1]+' <small>'+p[0]+'%</small></button>'; }).join('')+'</div>'+
      '<div class="st-fctrl">'+
        '<button type="button" class="mini-btn" id="stFontDown" aria-label="缩小整体字号">A−</button>'+
        '<input type="range" id="stFontRange" min="85" max="140" step="5" value="100" aria-label="整体字号比例">'+
        '<button type="button" class="mini-btn" id="stFontUp" aria-label="放大整体字号">A+</button>'+
        '<span class="st-fval" id="stFontVal">100%</span>'+
        '<button type="button" class="mini-btn" id="stFontReset">恢复默认</button>'+
      '</div>'+
      '<div class="st-fpreview">'+
        '<p class="st-fpreview-sample">每一个世界，都始于一句话。</p>'+
        '<p class="st-fpreview-hint" id="stFontHint"></p>'+
      '</div>'+
    '</div>'+
    (window.TWS&&window.TWS.brain?window.TWS.brain.cfgHtml():'<div class="st-luxrow"><div class="k"><b>自动识别 <span class="lat" style="font-size:0.9375rem;color:var(--mut)">Inventio</span></b><span>AI 每写完一段，自动找出新人物 / 地点 / 名词、时间线事件和可能的伏笔，勾选后一键写入。每次会额外用少量 Token。</span></div><button type="button" class="mini-btn" id="stAutoCfg">'+(autoLore?'关闭':'开启')+'</button></div>')+
    '<div class="st-luxrow"><div class="k"><b>灵光模式 <span class="lat" style="font-size:0.9375rem;color:var(--mut)">Lux</span></b><span>换用深度思考模型 · 单次输出更长 · 带上全部设定、伏笔与更多前文。会明显多用 Token。</span></div><button type="button" class="mini-btn" id="stLuxCfg">'+(lux?'关闭':'开启')+'</button></div>';
  body.insertBefore(sec,body.firstChild);
  sec.querySelectorAll('#stNight button').forEach(function(b){ b.addEventListener('click',function(){
    applyNight(b.dataset.n);
    if(root.dataset.theme!=='dark'){ var d=document.querySelector('#themeSeg button[data-t="dark"]'); if(d) d.click(); }
  }); });
  sec.querySelectorAll('#stFontSeg button').forEach(function(b){ b.addEventListener('click',function(){
    applyFontScale(parseInt(b.dataset.fs,10),false);
  }); });
  $('stFontDown').addEventListener('click',function(){ applyFontScale(getFontScale()-5,false); });
  $('stFontUp').addEventListener('click',function(){ applyFontScale(getFontScale()+5,false); });
  $('stFontReset').addEventListener('click',function(){ applyFontScale(100,false); });
  $('stFontRange').addEventListener('input',function(){ applyFontScale(parseInt(this.value,10),true); });
  $('stFontRange').addEventListener('change',function(){ applyFontScale(parseInt(this.value,10),false); });
  $('stLuxCfg').addEventListener('click',function(){ setLux(!lux,this); });
  if(window.TWS&&window.TWS.brain) window.TWS.brain.bindCfg(sec);
  if($('stAutoCfg')) $('stAutoCfg').addEventListener('click',function(){ autoLore=!autoLore; store('tws_autolore',autoLore?'1':'0'); this.textContent=autoLore?'关闭':'开启'; toastMsg(autoLore?'已开启自动识别':'已关闭自动识别'); });
  applyNight(store('tws_night')||'ink');
  applyFontScale(getFontScale(),true);
}
function eyebrows(){
  var map={'v-book':'Codex','v-lore':'Thesaurus','v-threads':'Vestigia','v-cfg':'Officina'};
  Object.keys(map).forEach(function(id){
    var m=document.querySelector('#'+id+' .sec-meta'); if(!m||m.querySelector('.st-eye')) return;
    var s=document.createElement('span'); s.className='st-eye'; s.textContent=map[id]; m.insertBefore(s,m.firstChild);
  });
}

/* ============================================================
   自动识别：AI 每写完一段，找出新人物 / 地点 / 名词、时间线事件、可能的伏笔
   结果挂在那条消息下面，勾选后一键写入；不确认就什么都不会写。
   ============================================================ */
var KIND={character:'人物',place:'地点',term:'名词',relation:'关系'};
var autoLore=store('tws_autolore')!=='0';
var scanning=false, loadKeys=null;
function curConv(){ return (S.convs||[]).filter(function(c){ return c.id===S.activeId; })[0]||null; }
function norm(s){ return String(s||'').replace(/\s+/g,'').toLowerCase(); }
function knownNames(pid){
  var d=D(), set={};
  d.listCards(pid).forEach(function(c){ set[norm(c.name)]=1; (c.aliases||[]).forEach(function(a){ set[norm(a)]=1; }); });
  return set;
}
function scanPrompt(pid){
  var d=D();
  var cards=d.listCards(pid).map(function(c){ return c.name; }).slice(0,80);
  var all=d.listThreads(pid), ths=all.map(function(t){ return t.name; }).slice(0,40);
  var open=all.filter(function(t){ return t.status==='open'; }).slice(0,30)
    .map(function(t){ return '- '+t.name+(t.note?'：'+String(t.note).slice(0,80):''); }).join('\n');
  return '你是小说编辑助手。读下面这段刚写出来的小说文字，找出值得归档的四类信息：\n'+
    '1. 新出现、且有名字的人物（也包括有名字的地点、专有名词、人物关系）；\n'+
    '2. 有明确时间感的事件（三年前 / 第二天清晨 / 入夜后……谁做了什么）；\n'+
    '3. 可能是伏笔的地方：埋下但没解释的线索、悬念、反常细节；\n'+
    '4. 伏笔回收：下面这些尚未回收的伏笔，如果在这段文字里被揭晓、解释或兑现了，就标记回收：\n'+(open||'（无）')+'\n\n'+
    '已经记录过的设定（不要重复）：'+(cards.join('、')||'无')+'\n'+
    '注意：文中的简称、昵称、只写名不写姓（如已有「黑见茜香」，文中写「茜香」）都是已有人物，不算新人物。\n'+
    '已经记录过的伏笔（不要重复）：'+(ths.join('、')||'无')+'\n\n'+
    '只输出一个 tws 代码块，每行一条 JSON，不要任何解释：\n'+
    '```tws\n'+
    '{"op":"add_lore","kind":"character","name":"名字","body":"一句话描述（外貌 / 身份 / 性格，取自原文）"}\n'+
    '{"op":"add_event","when":"第二天清晨","who":"沈未晞","what":"在栈桥收到那封信"}\n'+
    '{"op":"add_thread","name":"线索名","note":"埋了什么、可能怎么回收"}\n'+
    '{"op":"resolve_thread","name":"照抄上面列表里的伏笔名","how":"一句话说明这里怎么回收的"}\n'+
    '```\n'+
    '规则：只取原文确实写到的，不要编造；kind 只能是 character / place / term / relation；'+
    '没名字的路人不算；伏笔只取真正留了悬念的；回收只认真正揭晓或兑现的，仅仅又提到一次不算，name 必须和列表里一字不差；'+
    '总共最多 6 条，宁少勿滥；什么都没有就输出空的 tws 代码块。';
}
function scanRequest(text,pid){
  var p=provider(), body={
    model:p.ds?'deepseek-flash':S.model,
    messages:[{role:'system',content:scanPrompt(pid)},{role:'user',content:String(text).slice(-5000)}],
    temperature:0.2, stream:false, max_tokens:900
  };
  if(p.ds) body.thinking={type:'disabled'};
  return window.TWSApi.post(S,body).then(function(r){ return r.json(); })
    .then(function(j){ return (j.choices&&j.choices[0]&&j.choices[0].message&&j.choices[0].message.content)||''; });
}
function findOpen(pid,name){
  var k=norm(name); if(!k) return null;
  var open=D().listThreads(pid).filter(function(t){ return t.status==='open'; });
  return open.filter(function(t){ return norm(t.name)===k; })[0]||
    open.filter(function(t){ var n=norm(t.name); return n&&(n.indexOf(k)>=0||k.indexOf(n)>=0); })[0]||
    (window.TWS&&window.TWS.nameSim?open.filter(function(t){ return window.TWS.nameSim(t.name,k)>=0.75; })[0]:null)||null;
}
/* 简称 / 只写名不写姓：茜香 和已有的 黑见茜香 算同一人 */
function partOfKnown(n,names){
  if(n.length<2) return false;
  return Object.keys(names).some(function(k){ return k.length>=2&&k!==n&&(k.indexOf(n)>=0||n.indexOf(k)>=0); });
}
function cleanOps(ops,pid){
  var d=D(), names=knownNames(pid), ths={}, seen={};
  d.listThreads(pid).forEach(function(t){ ths[norm(t.name)]=1; });
  return ops.filter(function(o){
    if(!o||['add_lore','add_event','add_thread','resolve_thread'].indexOf(o.op)<0) return false;
    if(o.op==='resolve_thread'){ var th=findOpen(pid,o.name); if(!th||seen['r'+th.id]) return false; seen['r'+th.id]=1; o.id=th.id; o.name=th.name; return true; }
    if(o.op==='add_lore'){ var n=norm(o.name); if(!n||names[n]||seen[n]||partOfKnown(n,names)) return false; seen[n]=1; if(!KIND[o.kind]) o.kind='character'; }
    if(o.op==='add_thread'){ var t=norm(o.name); if(!t||ths[t]||seen['t'+t]) return false; seen['t'+t]=1; }
    if(o.op==='add_event'&&!o.what) return false;
    return true;
  }).slice(0,6);
}
function maybeScan(){
  if((window.TWS&&window.TWS.brain?window.TWS.brain.mode()==='off':!autoLore)||scanning||!S.apiKey||S.gen) return;
  var d=D(); if(!d) return;
  var pid=d.D.activeProject; if(!pid) return;
  var c=curConv(); if(!c||!c.msgs.length) return;
  var i=c.msgs.length-1, m=c.msgs[i];
  if(window.TWSWriting.kindOf(m)!=='legacy'||m.lx||!m.c) return;
  if(loadKeys&&loadKeys[c.id+':'+i]===m.c) return;      /* 打开页面前就有的旧回复不扫 */
  if(m.c.replace(/\s/g,'').length<120) return;
  if(/```tws/.test(m.c)) return;                          /* AI 自己已经提议整理了 */
  if(window.TWS.brain){                                   /* 故事大脑：一次分析，直接写入 + 可撤销 */
    if(window.TWS.brain.mode()==='off') return;
    scanning=true; m.lx={st:'scan'}; paintScans(); window.TWS.brain.remember(m.c);
    window.TWS.brain.run(m.c,{source:'reply'}).then(function(res){
      m.lx=(res&&!window.TWS.brain.isEmpty(res))?{st:'brain',res:res}:{st:'none'};
      if(res&&res.err) m.lx.err=res.err;
    }).then(function(){ scanning=false; try{ api.save(); }catch(e){} paintScans(); refreshAll(); });
    return;
  }
  scanning=true; m.lx={st:'scan'}; paintScans();
  scanRequest(m.c,pid).then(function(txt){
    var ops=cleanOps((window.TWS.ops.parse(txt).ops)||[],pid);
    m.lx=ops.length?{st:'pending',ops:ops}:{st:'none'};
  }).catch(function(e){ m.lx={st:'none',err:String(e&&e.message||e)}; })
    .then(function(){ scanning=false; try{ api.save(); }catch(e){} paintScans(); });
}
function opLine(o,k){
  var tag,txt;
  if(o.op==='add_lore'){ tag=KIND[o.kind]||'设定'; txt='<b>'+esc(o.name)+'</b>'+(o.body?'<span>'+esc(String(o.body).slice(0,60))+'</span>':''); }
  else if(o.op==='add_event'){ tag='时间线'; txt='<b>'+esc(o.when||'某时')+'</b><span>'+esc((o.who?o.who+' · ':'')+o.what)+'</span>'; }
  else if(o.op==='resolve_thread'){ tag='回收'; txt='<b>'+esc(o.name)+' → 已回收</b>'+(o.how?'<span>'+esc(String(o.how).slice(0,60))+'</span>':''); }
  else { tag='伏笔'; txt='<b>'+esc(o.name)+'</b>'+(o.note?'<span>'+esc(String(o.note).slice(0,60))+'</span>':''); }
  return '<label class="st-scan-l"><input type="checkbox" data-k="'+k+'" checked><i class="tg tg-'+o.op+'">'+tag+'</i><span class="tx">'+txt+'</span></label>';
}
function paintScans(){
  var chat=$('chat'), c=curConv(); if(!chat||!c) return;
  chat.querySelectorAll('.msg.ai[data-i]').forEach(function(el){
    var i=+el.getAttribute('data-i'), m=c.msgs[i], bub=el.querySelector('.bub'); if(!bub) return;
    var box=bub.querySelector('.st-scan'), lx=m&&m.lx, key=lx?(lx.st+(lx.ops?lx.ops.length:'')):'';
    if(!lx||lx.st==='none'||lx.st==='dismissed'){ if(box) box.remove(); return; }
    if(box&&box.dataset.key===key) return;
    if(!box){ box=document.createElement('div'); box.className='st-scan'; bub.appendChild(box); }
    box.dataset.key=key;
    if(lx.st==='scan'){ box.innerHTML='<div class="st-scan-h busy">✦ 故事大脑正在读这一段 <span class="lat">Cerebrum</span></div>'; return; }
    if(lx.st==='brain'){
      if(box.dataset.key==='brain') return;
      box.dataset.key='brain'; box.classList.add('br-in');
      window.TWS.brain.renderBox(box,lx.res,function(){ try{ api.save(); }catch(err){} refreshAll(); });
      return;
    }
    if(lx.st==='done'){ box.innerHTML='<div class="st-scan-h ok">✦ 已写入：'+esc(lx.summary||'')+'</div>'; return; }
    box.innerHTML='<div class="st-scan-h">✦ 发现 '+lx.ops.length+' 条可以归档的内容 <span class="lat">Inventio</span></div>'+
      '<div class="st-scan-b">'+lx.ops.map(opLine).join('')+'</div>'+
      '<div class="st-scan-f"><button type="button" class="mini-btn st-scan-ok">写入所选</button><button type="button" class="mini-btn st-scan-no">忽略</button></div>';
    box.querySelector('.st-scan-ok').addEventListener('click',function(e){
      e.stopPropagation();
      var sel=[]; box.querySelectorAll('input[data-k]').forEach(function(x){ if(x.checked) sel.push(lx.ops[+x.dataset.k]); });
      if(!sel.length){ toastMsg('先勾选要写入的条目'); return; }
      var r=window.TWS.runOps?window.TWS.runOps(sel):{done:[]};
      m.lx={st:'done',summary:(r.done||[]).join('、')}; try{ api.save(); }catch(err){}
      toastMsg('已写入：'+(r.done||[]).join('、')); paintScans(); refreshAll();
    });
    box.querySelector('.st-scan-no').addEventListener('click',function(e){ e.stopPropagation(); m.lx={st:'dismissed'}; try{ api.save(); }catch(err){} paintScans(); });
  });
}
function toastMsg(t){
  if(typeof window.toast==='function'){ window.toast(t); return; }
  var w=$('toastWrap'); if(!w) return; var el=document.createElement('div'); el.className='toast'; el.textContent=t; w.appendChild(el); setTimeout(function(){ el.remove(); },2600);
}
function snapshotLoad(){
  loadKeys={};
  (S.convs||[]).forEach(function(c){ (c.msgs||[]).forEach(function(m,i){ loadKeys[c.id+':'+i]=m.c; }); });
}

/* ============================================================
   刷新与启动
   ============================================================ */
var rq=0;
function refreshAll(){ if(rq) return; rq=requestAnimationFrame(function(){ rq=0; var st=refreshHead(); decorateChat(); refreshMargin(st); paintModel(); paintScans(); maybeScan(); funTick(); }); }
/* 趣味玩法：挂入口、AI 写完一段后让读者发弹幕（tws-fun.js） */
function funTick(){
  var F=window.TWS&&window.TWS.fun; if(!F) return;
  try{ F.tick(); }catch(e){}
  var c=curConv(); if(!c||!c.msgs||!c.msgs.length||S.gen) return;
  var i=c.msgs.length-1, m=c.msgs[i];
  if(window.TWSWriting.kindOf(m)!=='candidate'||!m.c) return;
  if(loadKeys&&loadKeys[c.id+':'+i]===m.c) return;
  F.onReply(m.c,c.id+':'+i+':'+m.c.length);
}
function boot(){
  if(!buildRail()){ if((boot.n=(boot.n||0)+1)<40){ setTimeout(boot,50); } return; }
  snapshotLoad();
  buildHead(); buildMargin(); buildTemp(); buildCfg(); eyebrows();
  root.classList.toggle('lux',lux);
  var chat=$('chat');
  if(chat) new MutationObserver(refreshAll).observe(chat,{childList:true});
  var mc=$('modelChip'); if(mc) new MutationObserver(paintModel).observe(mc,{childList:true,characterData:true,subtree:true});
  var ct=$('chatTitle'); if(ct) new MutationObserver(refreshAll).observe(ct,{childList:true,characterData:true,subtree:true});
  document.addEventListener('click',function(){ setTimeout(refreshAll,120); },true);
  setInterval(refreshAll,4000);
  refreshAll();
}
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',function(){ setTimeout(boot,0); });
else setTimeout(boot,0);
})();
