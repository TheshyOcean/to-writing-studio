/* To Writing Studio · OpenAI 兼容接口 */
(function () {
  'use strict';

  var storageKey = 'tws_api_connection_v1';
  var MAX_TEMPERATURE = 1.2;
  var fields = { apiKey: 'string', baseUrl: 'string', provider: 'string', model: 'string',
    modelList: 'array', temperature: 'number', maxTokens: 'number', stream: 'boolean' };
  var kimiModels = ['kimi-k3.1-pro', 'kimi-k3', 'kimi-k3.1-pro-highspeed'];
  var presets = {
    'DeepSeek': { baseUrl: 'https://api.deepseek.com/v1', models: ['deepseek-flash', 'deepseek-v4-pro', 'deepseek-chat', 'deepseek-reasoner'] },
    'OpenAI': { baseUrl: 'https://api.openai.com/v1', models: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini'] },
    'Moonshot Kimi': { label: 'Kimi 开放平台 · 中国', baseUrl: 'https://api.moonshot.cn/v1', models: kimiModels },
    'Moonshot Kimi (国际)': { label: 'Kimi 开放平台 · 国际', baseUrl: 'https://api.moonshot.ai/v1', models: kimiModels },
    '智谱 GLM': { baseUrl: 'https://open.bigmodel.cn/api/paas/v4', models: ['glm-4.7-flash', 'glm-4-plus', 'glm-4-flash'] },
    '通义千问': { label: '通义千问 · 北京旧版地址', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', models: ['qwen-plus', 'qwen-max'] },
    'OpenRouter': { baseUrl: 'https://openrouter.ai/api/v1', models: ['openai/gpt-4o-mini', 'openrouter/auto'] },
    '本地兼容口 (Ollama/LM Studio)': { label: 'Ollama（本机）', baseUrl: 'http://127.0.0.1:11434/v1', models: ['qwen2.5:14b', 'llama3.1:8b'] },
    'LM Studio': { label: 'LM Studio（本机）', baseUrl: 'http://127.0.0.1:1234/v1', models: [] }
  };

  function normalizeBase(value) {
    try {
      var url = new URL(String(value || '').trim());
      if (!/^https?:$/.test(url.protocol) || url.username || url.password) return '';
      var path = url.pathname.replace(/\/+$/, '').replace(/\/(?:chat\/completions|models)$/, '');
      return url.origin + path.replace(/\/+$/, '') + url.search;
    } catch (e) { return ''; }
  }

  function presetFor(value) {
    var base = normalizeBase(value);
    if (base === 'https://api.deepseek.com') return 'DeepSeek';
    return Object.keys(presets).find(function (name) { return presets[name].baseUrl === base; }) || '';
  }

  function label(name) {
    return presets[name] ? presets[name].label || name : '自定义兼容接口';
  }

  function displayBase(value) {
    var base = normalizeBase(value);
    return base ? base.split('?')[0] : '接口地址无效';
  }
  function docsForBase(value) {
    var base = normalizeBase(value);
    if (/^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.maas\.aliyuncs\.com\/compatible-mode\/v1$/.test(base)) {
      return 'https://help.aliyun.com/zh/model-studio/compatibility-of-openai-with-dashscope';
    }
    if (/^https:\/\/api\.kimi\.(?:com|ai)\/coding(?:\/|$)/.test(base)) return 'https://www.kimi.com/code/docs/en/';
    return '';
  }

  function snapshot(s) {
    return Object.keys(fields).reduce(function (result, key) {
      if (fields[key] === 'array' ? Array.isArray(s[key]) : typeof s[key] === fields[key]) result[key] = s[key];
      return result;
    }, {});
  }

  function readConnection() {
    try {
      var value = JSON.parse(window.localStorage.getItem(storageKey));
      return value && normalizeBase(value.baseUrl) ? snapshot(value) : null;
    } catch (e) { return null; }
  }

  function storeConnection(s) {
    try {
      var raw = JSON.stringify(snapshot(s));
      window.localStorage.setItem(storageKey, raw);
      return window.localStorage.getItem(storageKey) === raw;
    } catch (e) { return false; }
  }

  function diagnosticTarget(s, path) {
    var base = normalizeBase(s.baseUrl);
    return base ? displayBase(base) + '/' + path : '接口地址无效';
  }

  function isDeepSeek(s) { return presetFor(s.baseUrl) === 'DeepSeek'; }
  function isMoonshot(s) {
    var name = presetFor(s.baseUrl);
    return name === 'Moonshot Kimi' || name === 'Moonshot Kimi (国际)';
  }
  function keepsReasoning(s, model) { return isMoonshot(s) && kimiModels.indexOf(model) !== -1; }
  function fixedTemperature(s, model) {
    return keepsReasoning(s, model) || (isMoonshot(s) && /^kimi-k2\.(?:5|6|7-code(?:-highspeed)?)$/.test(model));
  }
  function maxTemperature(s, model) {
    var name = String(model || '').trim();
    if ((s && presetFor(s.baseUrl) === '智谱 GLM') || /(?:^|\/)(?:claude|glm)(?:[-._]|$)/i.test(name)) {
      return 1.0;
    }
    return MAX_TEMPERATURE;
  }
  function clampTemperature(value, s, model) {
    var limit = (s || model) ? maxTemperature(s || {}, model) : MAX_TEMPERATURE;
    var n = typeof value === 'number' && isFinite(value) ? value : 0.8;
    if (n < 0) return 0;
    if (n > limit) return limit;
    return n;
  }
  function storeTemperature(value) {
    var conn = readConnection();
    if (!conn) return true;
    conn.temperature = clampTemperature(value);
    return storeConnection(conn);
  }

  function migrate(s) {
    var provider = presetFor(s.baseUrl) || '自定义';
    var changed = s.provider !== provider;
    s.provider = provider;
    if (typeof s.temperature === 'number') {
      var safeTemp = clampTemperature(s.temperature);
      if (safeTemp !== s.temperature) {
        s.temperature = safeTemp;
        changed = true;
      }
    }
    if (isMoonshot(s) && /^(?:kimi-k2-0905-preview|moonshot-v1-32k)$/.test(s.model)) {
      s.model = kimiModels[0];
      s.modelList = [];
      changed = true;
    }
    return changed;
  }

  function parseCredential(value) {
    var input = String(value || '').trim(), key = input, base = '', model = '', source = '', family = '';
    if (input.charAt(0) === '{') {
      try {
        var config = JSON.parse(input);
        key = config.apiKey || config.api_key || '';
        base = config.baseUrl || config.base_url || config.baseURL || '';
        model = typeof config.model === 'string' ? config.model.trim() : '';
      } catch (e) { return null; }
    } else if (/^curl\s/i.test(input) || /[\r\n]/.test(input)) {
      var address = /^curl\s/i.test(input)
        ? input.match(/(?:^|[\s"'=])(https?:\/\/[^\s"'<>\\]+)/i)
        : input.match(/(?:^|\n)\s*(?:export\s+)?[\w-]*BASE[ _-]?URL\s*[:=]\s*["']?(https?:\/\/[^\s"'<>\\]+)/i);
      var token = input.match(/(?:Authorization\s*:\s*Bearer\s+|(?:^|\n)\s*(?:export\s+)?[\w-]*API[ _-]?KEY\s*[:=]\s*["']?)([^\s"'\\]+)/i);
      if (!address || !token) return null;
      key = token[1];
      base = address[1];
    } else {
      var named = input.match(/^(?:export\s+)?(DEEPSEEK_API_KEY|OPENAI_API_KEY|OPENROUTER_API_KEY|MOONSHOT_API_KEY|KIMI_API_KEY|DASHSCOPE_API_KEY|ZHIPUAI_API_KEY|API_KEY)\s*[:=]\s*(?:"([^"]+)"|'([^']+)'|(\S+))$/);
      if (named) {
        key = named[2] || named[3] || named[4];
        source = { DEEPSEEK_API_KEY: 'DeepSeek', OPENAI_API_KEY: 'OpenAI', OPENROUTER_API_KEY: 'OpenRouter', ZHIPUAI_API_KEY: '智谱 GLM' }[named[1]] || '';
        family = { MOONSHOT_API_KEY: 'moonshot', KIMI_API_KEY: 'kimi', DASHSCOPE_API_KEY: 'dashscope' }[named[1]] || '';
      }
    }
    key = typeof key === 'string' ? key.replace(/^Bearer\s+/i, '').trim() : '';
    if (!key || !/^[!-~]+$/.test(key) || /[<>"'$\\]/.test(key)) return null;
    var baseUrl = normalizeBase(base);
    if (base && !baseUrl) return null;
    var provider = baseUrl ? presetFor(baseUrl) : (/^sk-or-v1-[a-z0-9-]+$/i.test(key) ? 'OpenRouter' : source);
    return { key: key, baseUrl: baseUrl, provider: provider, model: model, family: family };
  }

  function normalizeBody(s, body) {
    var result = Object.assign({}, body);
    if (isDeepSeek(s) && /^deepseek-(?:flash|v4)/i.test(result.model) && !result.thinking) {
      result.thinking = { type: 'disabled' };
    }
    if (fixedTemperature(s, result.model)) delete result.temperature;
    else if (result.temperature !== undefined) result.temperature = clampTemperature(result.temperature, s, result.model);
    if (keepsReasoning(s, result.model)) {
      /* K3 系列使用固定采样参数，小请求也需要给推理留空间。 */
      result.reasoning_effort = result.reasoning_effort || 'low';
      if (result.max_tokens > 0) result.max_tokens = Math.max(result.max_tokens, 1024);
    } else if (fixedTemperature(s, result.model)) {
      if (/^kimi-k2\.[56]$/.test(result.model)) result.thinking = { type: 'disabled' };
      else if (result.max_tokens > 0) result.max_tokens = Math.max(result.max_tokens, 1024);
    }
    return result;
  }

  async function request(s, path, options) {
    if (window.__ENDF__ && window.__ENDF__.apiDraftPending && window.__ENDF__.apiDraftPending()) {
      throw new Error('UNSAVED_CONNECTION');
    }
    var base = normalizeBase(s.baseUrl);
    if (!base) throw new Error('INVALID_ENDPOINT');
    var url = new URL(base);
    url.pathname = url.pathname.replace(/\/+$/, '') + '/' + path;
    var response = await fetch(url.href, Object.assign({
      headers: { Authorization: 'Bearer ' + s.apiKey }
    }, options));
    if (!response.ok) {
      var error = new Error('HTTP ' + response.status);
      error.status = response.status;
      throw error;
    }
    return response;
  }

  function post(s, body, signal) {
    return request(s, 'chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + s.apiKey },
      body: JSON.stringify(normalizeBody(s, body)),
      signal: signal
    });
  }

  async function readChat(response, stream, onDelta) {
    if (!stream || !response.body || !response.body.getReader || /json/i.test(response.headers.get('Content-Type') || '')) {
      var data;
      try { data = await response.json(); } catch (e) { throw new Error('INVALID_RESPONSE'); }
      var choice = data && data.choices && data.choices[0];
      var message = choice && choice.message;
      if (!message) throw new Error('INVALID_RESPONSE');
      return Object.assign({}, message, { finish_reason: choice.finish_reason });
    }

    var reader = response.body.getReader(), decoder = new TextDecoder('utf-8', { fatal: true }), buffer = '';
    var result = { content: '', reasoning_content: '' }, received = false, finished = false;
    function decode(bytes, options) {
      try { return decoder.decode(bytes, options); }
      catch (e) { throw new Error('INVALID_STREAM'); }
    }
    function consume(line) {
      line = line.trim();
      if (line.indexOf('data:') !== 0) return;
      var payload = line.slice(5).trim();
      if (!payload) return;
      if (payload === '[DONE]') { finished = true; return; }
      var chunk;
      try { chunk = JSON.parse(payload); } catch (e) { throw new Error('INVALID_STREAM'); }
      if (chunk && chunk.error) throw new Error('INVALID_RESPONSE');
      var choice = chunk && chunk.choices && chunk.choices[0];
      if (choice && typeof choice.finish_reason === 'string' && choice.finish_reason) {
        result.finish_reason = choice.finish_reason;
        finished = true;
      }
      var delta = choice && choice.delta;
      if (!delta) return;
      received = true;
      if (typeof delta.content === 'string') result.content += delta.content;
      if (typeof delta.reasoning_content === 'string') result.reasoning_content += delta.reasoning_content;
      if (onDelta) onDelta(result);
    }
    try {
      while (true) {
        var item = await reader.read();
        if (item.done) break;
        buffer += decode(item.value, { stream: true });
        var lines = buffer.split('\n');
        buffer = lines.pop();
        lines.forEach(consume);
      }
      consume(buffer + decode());
    } finally { reader.releaseLock(); }
    if (!received) throw new Error('INVALID_RESPONSE');
    if (!finished) throw new Error('INVALID_STREAM');
    return result;
  }

  function explain(error, s) {
    var hints = {
      400: '服务商拒绝了请求。请检查模型 ID 和生成参数。',
      401: '鉴权失败。请核对密钥来源、地区和接口地址。',
      402: '账户余额不足或计费未开通。',
      403: '访问被拒绝。请检查账号权限、模型权限和地区。',
      404: '接口或模型不存在。请检查地址和模型 ID。',
      429: '请求过于频繁或已用完配额。'
    };
    if (error.status) return 'HTTP ' + error.status + ' · ' +
      (hints[error.status] || (error.status >= 500 ? '服务商暂时不可用。' : '请检查当前连接。'));
    if (error.message === 'INVALID_ENDPOINT') return '接口地址无效。请填写 HTTP 或 HTTPS 兼容接口。';
    if (error.message === 'UNSAVED_CONNECTION') return '接口有待保存的修改。请先保存或取消。';
    if (error.message === 'INVALID_MODELS') return '接口未返回有效的模型列表。可手填模型 ID，再单独测试生成。';
    if (error.message === 'EMPTY_MODELS') return '接口返回空模型列表。可手填模型 ID，再单独测试生成。';
    if (error.message === 'INVALID_RESPONSE') return '接口未返回有效的 Chat Completions 响应。';
    if (error.message === 'INVALID_STREAM') return '流式响应损坏或提前结束。点「重生成」可用同一模型尝试普通输出。';
    if (error.message === 'EMPTY_REPLY') return '接口已响应，但没有返回正文。请检查模型或输出设置。';
    if (/^https:\/\/api\.kimi\.(?:com|ai)\/coding(?:\/|$)/.test(normalizeBase(s.baseUrl))) {
      return 'Kimi Code 官方接口的浏览器直连可能被 CORS 拦截。可使用对应地区的 Kimi 开放平台接口和密钥。';
    }
    if (presetFor(s.baseUrl) === '智谱 GLM') return '智谱官方接口的浏览器直连可能被 CORS 拦截。可填写你信任且允许跨域的兼容网关。';
    return '浏览器无法连接接口。请检查网络、接口地址和 CORS 跨域支持。';
  }

  window.TWSApi = {
    presets: presets, presetFor: presetFor, label: label, normalizeBase: normalizeBase, displayBase: displayBase,
    isDeepSeek: isDeepSeek, keepsReasoning: keepsReasoning, fixedTemperature: fixedTemperature,
    MAX_TEMPERATURE: MAX_TEMPERATURE, maxTemperature: maxTemperature, clampTemperature: clampTemperature,
    storeTemperature: storeTemperature,
    migrate: migrate, parseCredential: parseCredential, diagnosticTarget: diagnosticTarget, docsForBase: docsForBase,
    storageKey: storageKey, snapshot: snapshot, readConnection: readConnection, storeConnection: storeConnection,
    post: post, models: function (s) { return request(s, 'models'); }, readChat: readChat, explain: explain
  };
})();
