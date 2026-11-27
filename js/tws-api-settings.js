/* To Writing Studio · 桌面与移动端共用的 API 配置 */
'use strict';
window.TWSApiSettings=function({app,$,$$,on,esc,toast,renderChatHead,overlaySheet,writingRequest}){
  var API=window.TWSApi, S=app.S, save=app.save, renderStatusbar=app.renderStatusbar;
  var PROVIDERS=API.presets;
  var pendingApiRoute=null, pastedApiConfig=null, apiRevision=0;
  var keyInput=$('apiKey');

  function paintApiKeyHint(){
    var hint=$('apiKeyHint');
    if(pendingApiRoute){
      hint.textContent='已选 '+API.displayBase(pendingApiRoute.baseUrl)+'。输入新密钥后保存，留空保存可取消。';
    }else if(pastedApiConfig&&pastedApiConfig.provider){
      hint.textContent='已识别 '+API.label(pastedApiConfig.provider)+'。';
    }else if(pastedApiConfig&&pastedApiConfig.baseUrl){
      hint.textContent='已读到接口地址。保存时可选择使用此地址。';
    }else{
      hint.textContent='可粘贴密钥或包含密钥和接口地址的配置。通用密钥保存时选择来源。';
    }
  }

  function readApiDraft(){
    return pastedApiConfig||API.parseCredential(keyInput.value);
  }
  keyInput.addEventListener('input',function(){ pastedApiConfig=null; paintApiKeyHint(); });
  keyInput.addEventListener('paste',function(e){
    var draft=e.clipboardData&&API.parseCredential(e.clipboardData.getData('text/plain'));
    if(!draft) return;
    e.preventDefault();
    keyInput.value=draft.key;
    pastedApiConfig=draft;
    paintApiKeyHint();
  });
  paintApiKeyHint();

  function resetApiTest(){
    apiRevision++;
    $('testMsg').textContent='未测试';
  }
  function applyApiConnection(key,route){
    var baseChanged=API.normalizeBase(S.baseUrl)!==route.baseUrl;
    var preset=PROVIDERS[route.provider];
    if(baseChanged) S.modelList=preset?preset.models.slice():[];
    S.apiKey=key;
    S.baseUrl=route.baseUrl;
    if(route.model) S.model=route.model;
    else if(preset&&(baseChanged||!S.model)) S.model=preset.models[0];
    API.migrate(S);
    pendingApiRoute=null;
    pastedApiConfig=null;
    keyInput.value=S.apiKey;
    resetApiTest();
    save(); renderChatHead(); renderStatusbar(); paintApiKeyHint();
    toast(key?'已保存 · '+API.label(S.provider)+' / '+S.model:'接口配置已更新');
  }

  function chooseApiRoute(route,key){
    if(key===undefined&&S.apiKey&&route.baseUrl!==API.normalizeBase(S.baseUrl)){
      pendingApiRoute=route;
      pastedApiConfig=null;
      keyInput.value='';
      paintApiKeyHint();
      keyInput.focus();
      return;
    }
    applyApiConnection(key===undefined?S.apiKey:key,route);
    if(key===undefined&&!S.apiKey){ pendingApiRoute=route; paintApiKeyHint(); }
  }

  on('btnSaveKey','click',function(){
    if(!keyInput.value.trim()){
      if(pendingApiRoute){
        pendingApiRoute=null; pastedApiConfig=null; keyInput.value=S.apiKey; paintApiKeyHint(); return;
      }
      S.apiKey=''; pastedApiConfig=null; resetApiTest(); save(); renderStatusbar(); paintApiKeyHint();
      toast('密钥已清空');
      return;
    }
    var draft=readApiDraft();
    if(!draft){ toast('请粘贴有效的密钥，或包含密钥和接口地址的配置'); return; }
    if(draft.baseUrl&&draft.provider){ applyApiConnection(draft.key,draft); return; }
    if(pendingApiRoute&&!draft.baseUrl){
      if(draft.provider&&draft.provider!==pendingApiRoute.provider&&pendingApiRoute.provider){
        openProviderPicker(draft); return;
      }
      applyApiConnection(draft.key,pendingApiRoute); return;
    }
    if(draft.key===S.apiKey&&!draft.baseUrl){ toast('当前密钥已保存'); return; }
    if(draft.provider&&API.presetFor(S.baseUrl)){
      applyApiConnection(draft.key,{provider:draft.provider,baseUrl:PROVIDERS[draft.provider].baseUrl}); return;
    }
    openProviderPicker(draft);
  });

  function setModel(m){
    S.model=m; resetApiTest(); save(); renderChatHead(); renderStatusbar();
    toast('模型 → '+m);
  }
  function fetchModels(cb){
    if(!S.apiKey){ toast('先填入并保存 API 密钥'); if(cb)cb(false); return; }
    toast('拉取模型列表…');
    var revision=apiRevision;
    var connection={apiKey:S.apiKey,baseUrl:S.baseUrl};
    API.models(connection).then(function(r){ return r.json(); })
      .then(function(j){
        if(revision!==apiRevision) return;
        var arr=j&&(j.data||j.models);
        var ids=Array.isArray(arr)?arr.map(function(o){ return o&&(o.id||o.name); }).filter(Boolean):[];
        if(!ids.length){ toast('接口未返回模型列表'); if(cb)cb(false); return; }
        S.modelList=ids; save(); toast('拉到 '+ids.length+' 个模型'); if(cb)cb(true);
      }).catch(function(error){
        if(revision!==apiRevision) return;
        toast('拉取失败 · '+API.explain(error,connection)); if(cb)cb(false);
      });
  }
  function openModelPicker(){
    var pm=(PROVIDERS[S.provider]&&PROVIDERS[S.provider].models)||[];
    var list=(S.modelList&&S.modelList.length)?S.modelList:pm;
    var html='';
    list.forEach(function(m){
      var cur=(m===S.model);
      html+='<div class="row tap" data-model="'+esc(m)+'" style="cursor:pointer">'+
        '<span class="ico" style="background:'+(cur?'var(--ac)':'var(--bg-4)')+';color:'+(cur?'var(--ac-ink)':'var(--tx-2)')+'">'+(cur?'✓':'M')+'</span>'+
        '<span class="row-main"><span class="row-ttl">'+esc(m)+'</span>'+
        (cur?'<span class="row-sub">当前使用</span>':'')+'</span></div>';
    });
    html+='<div class="row" style="margin-top:8px"><span class="ico" style="--c:var(--sig-steel)">✎</span>'+
      '<span class="row-main"><span class="row-ttl">自定义模型 ID</span><span class="row-sub">任何 OpenAI 兼容模型名都能填</span></span>'+
      '<button class="mini-btn" id="mPickCustom">输入</button></div>'+
      '<div class="row" style="margin-top:6px"><span class="ico" style="--c:var(--sig-cyan)">↻</span>'+
      '<span class="row-main"><span class="row-ttl">从接口拉取真实列表</span><span class="row-sub">'+esc(API.displayBase(S.baseUrl))+'</span></span>'+
      '<button class="mini-btn" id="mPickFetch">拉取</button></div>';
    var w=overlaySheet('选择模型 / Model',API.label(S.provider)+' · 当前 '+S.model,html);
    $$('#sheetDyn .row[data-model]').forEach(function(el){
      el.addEventListener('click',function(){ setModel(el.dataset.model); w.remove(); });
    });
    on('mPickCustom','click',function(){
      var v=window.prompt('输入模型 ID（例如 deepseek-reasoner）',S.model);
      if(v&&v.trim()){ setModel(v.trim()); w.remove(); }
    });
    on('mPickFetch','click',function(){ fetchModels(function(ok){ if(ok&&w.isConnected){ w.remove(); openModelPicker(); } }); });
  }
  on('btnRefreshModels','click',openModelPicker);
  on('modelChip','click',openModelPicker);
  /* 接口地址可编辑：兼容自建代理 / 中转站 / 本地模型 */
  on('btnEditBase','click',function(){
    var v=window.prompt('接口地址（OpenAI 兼容，通常以 /v1 结尾）',S.baseUrl);
    if(!v||!v.trim()) return;
    var base=API.normalizeBase(v);
    if(!base){ toast('请输入有效的 HTTP 或 HTTPS 接口地址'); return; }
    var draft=readApiDraft();
    chooseApiRoute({baseUrl:base,provider:API.presetFor(base)},draft&&draft.key!==S.apiKey?draft.key:undefined);
  });

  function openProviderPicker(draft){
    var current=API.normalizeBase(S.baseUrl);
    var routes=Object.keys(PROVIDERS).map(function(n){
      return {provider:n,baseUrl:PROVIDERS[n].baseUrl,title:API.label(n)};
    });
    if(draft){
      if(current) routes.unshift({provider:API.presetFor(current),baseUrl:current,model:S.model,title:'使用当前地址与模型'});
      if(draft.baseUrl) routes.unshift({
        baseUrl:draft.baseUrl,provider:draft.provider,model:draft.model,title:'使用粘贴的接口地址'
      });
    }
    var html=routes.map(function(route,i){
      var checked=!draft&&route.baseUrl===current;
      return '<button type="button" class="row tap" data-route="'+i+'" style="width:100%;text-align:left;cursor:pointer">'+
        '<span class="ico">'+(checked?'✓':'商')+'</span>'+
        '<span class="row-main"><span class="row-ttl">'+esc(route.title)+'</span>'+
        '<span class="row-sub">'+esc(API.displayBase(route.baseUrl))+'</span></span></button>';
    }).join('');
    var sub=draft?'请选择此密钥的来源 · 选择后保存':'选择后填入接口地址与候选模型';
    var w=overlaySheet('服务商 / Provider',sub,html);
    w.querySelectorAll('[data-route]').forEach(function(el){
      el.addEventListener('click',function(){
        w.remove();
        chooseApiRoute(routes[Number(el.dataset.route)],draft?draft.key:undefined);
      });
    });
  }
  on('btnProvider','click',function(){
    var draft=readApiDraft();
    openProviderPicker(draft&&(draft.key!==S.apiKey||draft.baseUrl)?draft:null);
  });

  /* 配置串：在手机与电脑之间搬配置（localStorage 是按设备隔离的） */
  function cfgString(){
    return 'ENDF1.'+btoa(unescape(encodeURIComponent(JSON.stringify(
      {k:S.apiKey,b:S.baseUrl,p:S.provider,m:S.model,t:S.temperature}))));
  }
  on('btnExport','click',function(){
    var s=cfgString();
    if(navigator.clipboard&&navigator.clipboard.writeText){
      navigator.clipboard.writeText(s).then(function(){ toast('配置串已复制 · 到另一台导入'); },
        function(){ window.prompt('复制这段配置串：',s); });
    }else{ window.prompt('复制这段配置串：',s); }
  });
  on('btnImport','click',function(){
    var s=window.prompt('粘贴配置串：','');
    if(!s||!s.trim()) return;
    try{
      var d=JSON.parse(decodeURIComponent(escape(atob(s.trim().replace(/^ENDF1\./,'')))));
      var base=API.normalizeBase(d.b);
      if(!base||typeof d.k!=='string'||typeof d.m!=='string') throw new Error('INVALID_CONFIG');
      if(typeof d.t==='number'){
        S.temperature=d.t;
        $('tempRange').value=String(d.t);
        $('tempVal').textContent=Number($('tempRange').value).toFixed(1);
      }
      applyApiConnection(d.k,{baseUrl:base,provider:API.presetFor(base),model:d.m});
    }catch(e){ toast('配置串无效'); }
  });

  (function(){
    var tr=$('tempRange'), tv=$('tempVal');
    if(tr&&tv){
      tr.value=String(typeof S.temperature==='number'?S.temperature:0.8);
      tv.textContent=Number(tr.value).toFixed(1);
      tr.addEventListener('input',function(){ tv.textContent=Number(tr.value).toFixed(1); });
      tr.addEventListener('change',function(){ S.temperature=Number(tr.value); resetApiTest(); save(); toast('温度 '+tv.textContent); });
    }
    var bs=$('btnStream');
    function paintStream(){ if(bs) bs.textContent=(S.stream===false?'OFF':'ON'); }
    if(bs){
      paintStream();
      bs.addEventListener('click',function(){ S.stream=(S.stream===false); resetApiTest(); paintStream(); save(); toast('流式 '+(S.stream?'ON':'OFF')); });
    }
    var bt=$('btnTest'), tm=$('testMsg');
    if(bt){
      bt.addEventListener('click',function(){
        if(!S.apiKey){ if(tm) tm.textContent='先填入并保存 API 密钥'; toast('缺少 API 密钥'); return; }
        if(tm) tm.textContent='测试中…';
        bt.disabled=true;
        var t0=Date.now();
        var revision=apiRevision;
        var connection={apiKey:S.apiKey,baseUrl:S.baseUrl};
        var body=writingRequest([{role:'user',content:'请只回复 OK。'}]);
        body.max_tokens=64;
        API.post(connection,body).then(function(r){ return API.readChat(r,body.stream); })
          .then(function(message){
            if(!String(message.content||'').trim()) throw new Error('EMPTY_REPLY');
            if(revision!==apiRevision) return;
            var ms=Date.now()-t0;
            tm.textContent='已收到模型回复 · '+ms+'ms';
            toast('连接正常 · '+ms+'ms');
          }).catch(function(error){
            if(revision!==apiRevision) return;
            tm.textContent=API.explain(error,connection);
            toast('连接测试失败');
          }).finally(function(){ bt.disabled=false; });
      });
    }
  })();

  Object.assign(app,{
    openModelPicker:openModelPicker,setModel:setModel,fetchModels:fetchModels,cfgString:cfgString
  });
};
