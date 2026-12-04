/* To Writing Studio · 桌面与移动端共用的 API 配置 */
'use strict';
window.TWSApiSettings=function({app,$,$$,on,esc,toast,renderChatHead,overlaySheet,writingRequest}){
  var API=window.TWSApi, S=app.S, save=app.save, renderStatusbar=app.renderStatusbar;
  var providers=API.presets, pendingRoute=null, pastedConfig=null, saveError='', revision=0;
  var keyInput=$('apiKey'), testStatus=$('testMsg'), modelsStatus=$('apiModelsStatus');
  var docs={
    'DeepSeek':'https://api-docs.deepseek.com/api/list-models/',
    'OpenAI':'https://developers.openai.com/api/reference/resources/models/methods/list',
    'Moonshot Kimi':'https://platform.kimi.com/docs/get-api-key',
    'Moonshot Kimi (国际)':'https://platform.kimi.ai/docs',
    '智谱 GLM':'https://docs.bigmodel.cn/cn/guide/models/free/glm-4.7-flash',
    '通义千问':'https://help.aliyun.com/zh/model-studio/compatibility-of-openai-with-dashscope',
    'OpenRouter':'https://openrouter.ai/docs/api/api-reference/models/list-all-models-and-their-properties',
    '本地兼容口 (Ollama/LM Studio)':'https://docs.ollama.com/api/openai-compatibility',
    'LM Studio':'https://lmstudio.ai/docs/developer/openai-compat'
  };

  function draftPending(){ return !!(pendingRoute||keyInput.value.trim()); }
  function readDraft(){ return pastedConfig||API.parseCredential(keyInput.value); }

  function paint(){
    var pending=draftPending(), draft=readDraft(), active=$('apiActiveStatus'), hint=$('apiKeyHint');
    active.textContent=S.apiKey?'当前已保存 · '+API.label(S.provider):'当前未保存密钥';
    if(pending) active.textContent+=' · 有待保存的修改';
    if(saveError) hint.textContent=saveError;
    else if(pendingRoute) hint.textContent='待保存 · '+API.label(pendingRoute.provider)+' · '+
      API.displayBase(pendingRoute.baseUrl)+(pendingRoute.withoutKey?' · 可留空密钥保存地址。':' · 输入密钥后保存。');
    else if(draft&&draft.provider) hint.textContent='已识别 '+API.label(draft.provider)+' · 保存后生效。';
    else if(draft&&draft.baseUrl) hint.textContent='已读取接口地址 · 保存时确认使用。';
    else if(draft&&/^(moonshot|kimi)$/.test(draft.family)) hint.textContent='已识别 Kimi · 保存时选择平台或地区。';
    else if(draft&&draft.family==='dashscope') hint.textContent='已识别阿里云百炼 · 保存时确认工作空间地址。';
    else if(pending) hint.textContent='密钥尚未保存 · 保存时选择签发平台。';
    else hint.textContent='粘贴密钥或含接口地址的配置。此处只显示待保存的输入。';
    $('btnCancelApi').hidden=!pending;
    $('btnClearApi').hidden=pending||!S.apiKey;
    var doc=$('apiDocs'), url=docs[S.provider]||API.docsForBase(S.baseUrl);
    doc.hidden=!url;
    if(url) doc.href=url;
  }

  function resetChecks(){
    revision++;
    testStatus.textContent='未测试生成';
    modelsStatus.textContent='';
  }

  function clearDraft(){
    pendingRoute=null; pastedConfig=null; keyInput.value=''; saveError='';
  }

  keyInput.addEventListener('input',function(){
    pastedConfig=null; saveError=''; resetChecks(); paint();
  });
  keyInput.addEventListener('paste',function(e){
    var draft=e.clipboardData&&API.parseCredential(e.clipboardData.getData('text/plain'));
    if(!draft) return;
    e.preventDefault();
    keyInput.value=draft.key;
    pastedConfig=draft;
    saveError=''; resetChecks(); paint();
  });
  on('btnCancelApi','click',function(){ clearDraft(); resetChecks(); paint(); });

  function writeSettings(changes){
    var candidate=Object.assign(API.snapshot(S),changes);
    API.migrate(candidate);
    if(!API.storeConnection(candidate)){
      saveError='未保存：浏览器存储不可写或空间不足。当前已保存的连接保持不变。';
      toast(saveError);
      paint();
      return false;
    }
    Object.assign(S,candidate);
    saveError='';
    save(); renderChatHead(); renderStatusbar();
    return true;
  }

  function applyConnection(key,route){
    var changed=API.normalizeBase(S.baseUrl)!==route.baseUrl, preset=providers[route.provider];
    var model=typeof route.model==='string'&&route.model?route.model:
      changed?(preset?preset.models[0]||'':''):S.model;
    var modelList=changed||key!==S.apiKey?[]:S.modelList;
    var changes={apiKey:key,baseUrl:route.baseUrl,model:model,modelList:modelList};
    if(typeof route.temperature==='number') changes.temperature=route.temperature;
    if(typeof route.stream==='boolean') changes.stream=route.stream;
    if(typeof route.maxTokens==='number') changes.maxTokens=route.maxTokens;
    if(!writeSettings(changes)){
      pendingRoute=route; paint(); return false;
    }
    clearDraft(); resetChecks(); paintParameters(); paint();
    toast(key?'已保存 · '+API.label(S.provider)+(S.model?' / '+S.model:''):'接口配置已保存，尚未配置密钥');
    return true;
  }

  function chooseRoute(route,draft){
    if(draft){
      if(keyInput.value!==draft.key) keyInput.value=draft.key;
      applyConnection(draft.key,route);
      return;
    }
    pendingRoute=route;
    pastedConfig=null;
    keyInput.value='';
    saveError=''; resetChecks(); paint(); keyInput.focus();
  }

  function saveDraft(){
    var draft=readDraft();
    if(!draft){
      if(pendingRoute&&pendingRoute.withoutKey){ applyConnection('',pendingRoute); return; }
      toast('请输入此接口的密钥'); return;
    }
    if(draft.baseUrl&&draft.provider){ applyConnection(draft.key,draft); return; }
    if(pendingRoute&&!draft.baseUrl){
      if(draft.provider&&pendingRoute.provider&&draft.provider!==pendingRoute.provider){
        openProviderPicker(draft); return;
      }
      if(draft.family&&!routeBelongs(pendingRoute,draft.family)&&pendingRoute.provider){
        openProviderPicker(draft); return;
      }
      applyConnection(draft.key,pendingRoute); return;
    }
    if(draft.provider&&!draft.baseUrl&&(!S.apiKey||API.presetFor(S.baseUrl))){
      applyConnection(draft.key,{provider:draft.provider,baseUrl:providers[draft.provider].baseUrl}); return;
    }
    openProviderPicker(draft);
  }
  on('btnSaveKey','click',saveDraft);
  on('btnClearApi','click',function(){
    if(!window.confirm('清除当前浏览器已保存的 API 密钥？')) return;
    if(writeSettings({apiKey:'',modelList:[]})){
      clearDraft(); resetChecks(); paint(); toast('已清除密钥');
    }
  });

  function committedConnection(status){
    if(draftPending()){
      status.textContent='有待保存的 API 修改。保存或取消后才能发送请求。';
      return null;
    }
    if(!S.apiKey){
      status.textContent='当前没有已保存的 API 密钥。';
      return null;
    }
    return API.snapshot(S);
  }

  function routeStatus(method,connection,path,message,model){
    return method+' '+API.diagnosticTarget(connection,path)+(model?' · 模型 '+model:'')+' · '+message;
  }

  function setModel(model){
    if(draftPending()){ toast('先保存或取消待保存的 API 修改'); return false; }
    if(!writeSettings({model:model})) return false;
    resetChecks(); paint();
    toast('模型已保存 · '+model);
    return true;
  }

  async function fetchModels(cb,panel){
    var setStatus=function(value){
      modelsStatus.textContent=value;
      if(panel) panel.textContent=value;
    };
    var connection=committedConnection(modelsStatus);
    if(!connection){ setStatus(modelsStatus.textContent); if(cb) cb(false); return; }
    var current=revision, result;
    function show(message){ setStatus(routeStatus('GET',connection,'models',message)); }
    show('正在拉取…');
    try{
      var response=await API.models(connection);
      try{ result=await response.json(); }catch(e){ throw new Error('INVALID_MODELS'); }
      var entries=result&&(result.data||result.models);
      if(!Array.isArray(entries)) throw new Error('INVALID_MODELS');
      var ids=Array.from(new Set(entries.map(function(entry){
        return typeof entry==='string'?entry:entry&&(entry.id||entry.name);
      }).filter(function(id){ return typeof id==='string'&&id.trim(); })));
      if(!ids.length) throw new Error('EMPTY_MODELS');
      if(current!==revision) return;
      if(!writeSettings({modelList:ids})){
        show('已读取 '+ids.length+' 个模型，浏览器未能保存列表。');
        if(cb) cb(false);
        return;
      }
      show('已读取 '+ids.length+' 个模型。生成权限请用连接测试确认。');
      if(cb) cb(true);
    }catch(error){
      if(current!==revision) return;
      if(error.status===404||error.status===405){
        show('HTTP '+error.status+' · 此地址未提供可用的模型列表。可手填模型 ID，再测试生成。');
      }else show(API.explain(error,connection));
      if(cb) cb(false);
    }
  }

  function openModelPicker(){
    var preset=providers[S.provider], list=S.modelList.length?S.modelList:(preset?preset.models:[]);
    var html=list.map(function(model){
      var active=(model===S.model);
      return '<button type="button" class="row tap" data-model="'+esc(model)+'" style="width:100%;text-align:left;cursor:pointer">'+
        '<span class="ico">'+(active?'✓':'M')+'</span><span class="row-main"><span class="row-ttl">'+esc(model)+'</span></span></button>';
    }).join('');
    var source=S.modelList.length?'已保存的接口列表':'预设候选 · 以当前接口实际返回为准';
    html+='<div class="row"><span class="row-main"><span class="row-ttl">自定义模型 ID</span></span>'+
      '<button class="mini-btn" id="mPickCustom">输入</button></div>'+
      '<div class="row"><span class="row-main"><span class="row-ttl">从已保存接口拉取模型</span>'+
      '<span class="row-sub" id="mPickStatus" role="status" style="user-select:text">'+
      esc(modelsStatus.textContent||routeStatus('GET',S,'models','等待拉取'))+'</span></span>'+
      '<button class="mini-btn" id="mPickFetch">拉取列表</button></div>';
    var sheet=overlaySheet('选择模型',source,html);
    $$('[data-model]',sheet).forEach(function(el){
      el.addEventListener('click',function(){ if(setModel(el.dataset.model)) sheet.remove(); });
    });
    on('mPickCustom','click',function(){
      var value=window.prompt('输入此接口支持的模型 ID',S.model);
      if(value&&value.trim()&&setModel(value.trim())) sheet.remove();
    });
    on('mPickFetch','click',function(){
      var button=$('mPickFetch');
      button.disabled=true;
      fetchModels(function(ok){
        button.disabled=false;
        if(ok&&sheet.isConnected){ sheet.remove(); openModelPicker(); }
      },$('mPickStatus')).finally(function(){ button.disabled=false; });
    });
  }
  on('btnRefreshModels','click',openModelPicker);
  on('modelChip','click',openModelPicker);

  function editAddress(draft){
    var value=window.prompt('填写 OpenAI 兼容接口地址。百炼工作空间地址请从阿里云控制台复制。',
      (pendingRoute&&pendingRoute.baseUrl)||S.baseUrl);
    if(!value||!value.trim()) return;
    var base=API.normalizeBase(value);
    if(!base){ toast('请输入有效的 HTTP 或 HTTPS 接口地址'); return; }
    chooseRoute({baseUrl:base,provider:API.presetFor(base)},draft);
  }
  on('btnEditBase','click',function(){ editAddress(readDraft()); });

  function routeBelongs(route,family){
    return family==='dashscope'?route.provider==='通义千问'||API.docsForBase(route.baseUrl)===docs['通义千问']:
      /^Moonshot Kimi/.test(route.provider);
  }

  function openProviderPicker(draft){
    var current=API.normalizeBase(S.baseUrl);
    var routes=Object.keys(providers).map(function(name){
      return {provider:name,baseUrl:providers[name].baseUrl,title:API.label(name)};
    });
    if(draft&&draft.family) routes=routes.filter(function(route){ return routeBelongs(route,draft.family); });
    if(draft&&draft.baseUrl) routes.unshift({
      baseUrl:draft.baseUrl,provider:draft.provider,model:draft.model,title:'使用粘贴的接口地址'
    });
    if(draft&&current&&!API.presetFor(current)&&!draft.family){
      routes.push({baseUrl:current,model:S.model,title:'保留当前自定义地址与模型'});
    }
    var html=routes.map(function(route,i){
      return '<button type="button" class="row tap" data-route="'+i+'" style="width:100%;text-align:left;cursor:pointer">'+
        '<span class="row-main"><span class="row-ttl">'+esc(route.title)+'</span>'+
        '<span class="row-sub">'+esc(API.displayBase(route.baseUrl))+'</span></span></button>';
    }).join('');
    if(!draft||!draft.family||draft.family==='dashscope'){
      html+='<button type="button" class="row tap" id="apiRouteCustom" style="width:100%;text-align:left">填写自定义或工作空间地址</button>';
    }
    if(draft&&draft.family==='kimi'){
      html+='<a class="row-sub" href="https://www.kimi.com/code/docs/en/" target="_blank" rel="noopener noreferrer">Kimi Code 使用独立接口 · 查看官方说明 ↗</a>';
    }
    var sheet=overlaySheet('选择密钥来源',draft?'选择后保存 · 不会发出请求':'选择后填写此接口的密钥',html);
    sheet.querySelectorAll('[data-route]').forEach(function(el){
      el.addEventListener('click',function(){ sheet.remove(); chooseRoute(routes[Number(el.dataset.route)],draft); });
    });
    on('apiRouteCustom','click',function(){ sheet.remove(); editAddress(draft); });
  }
  on('btnProvider','click',function(){ openProviderPicker(readDraft()); });

  function cfgString(){
    return 'ENDF1.'+btoa(unescape(encodeURIComponent(JSON.stringify(
      {b:API.displayBase(S.baseUrl),p:S.provider,m:S.model,t:S.temperature,s:S.stream,x:S.maxTokens}))));
  }
  on('btnExport','click',function(){
    var encoded=cfgString();
    if(navigator.clipboard&&navigator.clipboard.writeText){
      navigator.clipboard.writeText(encoded).then(function(){ toast('已复制接口配置，未包含密钥'); },
        function(){ window.prompt('复制接口配置（不含密钥）',encoded); });
    }else window.prompt('复制接口配置（不含密钥）',encoded);
  });
  on('btnImport','click',function(){
    var encoded=window.prompt('粘贴配置串','');
    if(!encoded||!encoded.trim()) return;
    try{
      var data=JSON.parse(decodeURIComponent(escape(atob(encoded.trim().replace(/^ENDF1\./,'')))));
      var base=API.normalizeBase(data.b);
      if(!base||typeof data.m!=='string') throw new Error('INVALID_CONFIG');
      var route={baseUrl:base,provider:API.presetFor(base),model:data.m,temperature:data.t,stream:data.s,maxTokens:data.x};
      var oldKey=typeof data.k==='string'&&data.k?API.parseCredential(data.k):null;
      if(oldKey){ chooseRoute(route,oldKey); return; }
      if(base===API.normalizeBase(S.baseUrl)){ applyConnection(S.apiKey,route); return; }
      route.withoutKey=true;
      chooseRoute(route,null);
    }catch(e){ toast('配置串无效'); }
  });

  var temp=$('tempRange'), tempValue=$('tempVal'), stream=$('btnStream');
  function paintParameters(){
    var safe=API.clampTemperature(S.temperature);
    temp.value=String(safe);
    tempValue.textContent=Number(temp.value).toFixed(1);
    stream.textContent=S.stream===false?'OFF':'ON';
    if(window.TWS&&window.TWS.refreshTempBtn) window.TWS.refreshTempBtn();
  }
  temp.addEventListener('input',function(){ tempValue.textContent=Number(temp.value).toFixed(1); });
  temp.addEventListener('change',function(){
    if(writeSettings({temperature:Number(temp.value)})){ resetChecks(); toast('温度已保存'); }
    paintParameters();
  });
  on('btnStream','click',function(){
    if(writeSettings({stream:S.stream===false})){ resetChecks(); toast('流式输出已保存'); }
    paintParameters();
  });
  on('btnTest','click',async function(){
    var connection=committedConnection(testStatus);
    if(!connection) return;
    if(!connection.model){ testStatus.textContent='先选择并保存模型 ID。'; return; }
    var button=$('btnTest'), current=revision, started=Date.now();
    var body=writingRequest([{role:'user',content:'请只回复 OK。'}]);
    body.max_tokens=64;
    function show(message){
      testStatus.textContent=routeStatus('POST',connection,'chat/completions',message,body.model);
    }
    show('正在测试…');
    button.disabled=true;
    try{
      var response=await API.post(connection,body);
      var message=await API.readChat(response,body.stream);
      if(!String(message.content||'').trim()) throw new Error('EMPTY_REPLY');
      if(current===revision) show('已收到模型回复 · '+(Date.now()-started)+'ms');
    }catch(error){ if(current===revision) show(API.explain(error,connection)); }
    finally{ button.disabled=false; }
  });

  paintParameters(); paint();
  Object.assign(app,{
    apiDraftPending:draftPending,openModelPicker:openModelPicker,setModel:setModel,fetchModels:fetchModels,cfgString:cfgString
  });
};
