const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../../js/tws-api.js'), 'utf8');
const messages = [{ role: 'user', content: 'test' }];

function loadApi(fetch, window = {}) {
  const context = { window, URL, TextDecoder, fetch };
  vm.runInNewContext(source, context);
  return context.window.TWSApi;
}

test('only explicit addresses, named sources and distinctive key formats identify a provider', () => {
  const api = loadApi();
  assert.equal(api.parseCredential('sk-generic-test').provider, '');
  const moonshot = api.parseCredential('export MOONSHOT_API_KEY="sk-region-unknown"');
  assert.equal(moonshot.provider, '');
  assert.equal(moonshot.family, 'moonshot');
  assert.equal(api.parseCredential('KIMI_API_KEY=fixture').family, 'kimi');
  assert.equal(api.parseCredential('DASHSCOPE_API_KEY=fixture').family, 'dashscope');
  assert.equal(api.parseCredential('export DEEPSEEK_API_KEY="sk-mock"').provider, 'DeepSeek');
  assert.equal(api.parseCredential('sk-or-v1-mock').provider, 'OpenRouter');
  assert.equal(api.parseCredential('curl https://api.moonshot.cn/v1/chat/completions -H "Authorization: Bearer sk-mock"').provider, 'Moonshot Kimi');
  const international = api.parseCredential(JSON.stringify({
    api_key: 'sk-mock',
    base_url: 'https://api.moonshot.ai/v1/chat/completions/',
    model: 'kimi-k3'
  }));
  assert.equal(international.provider, 'Moonshot Kimi (国际)');
  assert.equal(international.baseUrl, 'https://api.moonshot.ai/v1');
  assert.equal(international.model, 'kimi-k3');
  assert.equal(api.parseCredential('curl https://api.moonshot.cn/v1 -H "Authorization: Bearer $MOONSHOT_API_KEY"'), null);
  assert.equal(api.parseCredential('{"api_key":"fake","base_url":"javascript:alert(0)"}'), null);
});

test('only old official Kimi defaults migrate; custom routes and models stay intact', () => {
  const api = loadApi();
  for (const host of ['api.moonshot.cn', 'api.moonshot.ai']) {
    const state = { baseUrl: 'https://' + host + '/v1', provider: 'DeepSeek', model: 'kimi-k2-0905-preview', modelList: ['kimi-k2-0905-preview'] };
    api.migrate(state);
    assert.match(state.provider, /Moonshot Kimi/);
    assert.equal(state.model, 'kimi-k3.1-pro');
    assert.equal(state.modelList.length, 0);
  }
  const state = { baseUrl: 'https://gateway.example/deepseek', provider: 'DeepSeek', model: 'kimi-k2-0905-preview' };
  api.migrate(state);
  assert.equal(state.provider, '自定义');
  assert.equal(state.model, 'kimi-k2-0905-preview');
  assert.equal(api.isDeepSeek(state), false);
  assert.equal(api.isDeepSeek({ baseUrl: 'https://api.deepseek.com.evil.example/v1' }), false);
});

test('chat sends only one credential to the selected endpoint and applies rules by gateway', async () => {
  const requests = [];
  const api = loadApi(async (url, init) => {
    requests.push({ url, key: init.headers.Authorization, body: JSON.parse(init.body) });
    return new Response('{}');
  });
  const samples = [
    ['https://api.moonshot.cn/v1', 'kimi-k3.1-pro', undefined, undefined, 'low', 1024],
    ['https://api.moonshot.ai/v1', 'kimi-k3', undefined, undefined, 'low', 1024],
    ['https://api.moonshot.ai/v1', 'kimi-k2.6', undefined, 'disabled', undefined, 64],
    ['https://api.deepseek.com', 'deepseek-flash', 0.5, 'disabled', undefined, 64],
    ['https://api.openai.com/v1', 'gpt-4o-mini', 0.5, undefined, undefined, 64],
    ['https://open.bigmodel.cn/api/paas/v4', 'glm-4.7-flash', 0.5, undefined, undefined, 64],
    ['https://dashscope.aliyuncs.com/compatible-mode/v1', 'qwen-plus', 0.5, undefined, undefined, 64],
    ['http://127.0.0.1:11434/v1', 'qwen2.5:14b', 0.5, undefined, undefined, 64],
    ['https://openrouter.ai/api/v1', 'deepseek/deepseek-v4-pro', 0.5, undefined, undefined, 64],
    ['https://gateway.example/kimi', 'kimi-k3.1-pro', 0.5, undefined, undefined, 64]
  ];
  for (const [baseUrl, model] of samples) {
    await api.post({ baseUrl, provider: 'DeepSeek', apiKey: 'fixture-key' },
      { model, messages, temperature: 0.5, max_tokens: 64, stream: false });
  }
  assert.equal(requests.length, samples.length);
  requests.forEach((request, index) => {
    const [base, model, temperature, thinking, effort, limit] = samples[index];
    assert.equal(request.url, base + '/chat/completions');
    assert.equal(request.key, 'Bearer fixture-key');
    assert.equal(request.body.model, model);
    assert.equal(request.body.temperature, temperature);
    assert.equal(request.body.thinking?.type, thinking);
    assert.equal(request.body.reasoning_effort, effort);
    assert.equal(request.body.max_tokens, limit);
  });
});

test('custom full endpoint URLs resolve under the existing path and preserve query parameters', async () => {
  const requests = [];
  const api = loadApi(async (url) => { requests.push(url); return new Response('{}'); });
  const state = { baseUrl: 'https://gateway.example/team/chat/completions/?api-version=1', apiKey: 'fixture' };
  await api.post(state, { model: 'custom', messages });
  await api.models(state);
  assert.deepEqual(requests, [
    'https://gateway.example/team/chat/completions?api-version=1',
    'https://gateway.example/team/models?api-version=1'
  ]);
  assert.equal(api.displayBase(state.baseUrl), 'https://gateway.example/team');
});

test('the common response reader supports JSON, streamed reasoning and incomplete lines', async () => {
  const api = loadApi();
  const chunks = [
    'data: {"choices":[{"delta":{"reasoning_content":"思考"}}]}\r\n\r\n',
    'data: {"choices":[{"delta":{"cont',
    'ent":"答复"}}]}\n\ndata: [DONE]'
  ];
  const body = new ReadableStream({
    start(controller) {
      chunks.forEach(chunk => controller.enqueue(new TextEncoder().encode(chunk)));
      controller.close();
    }
  });
  const reply = await api.readChat(new Response(body), true);
  assert.equal(reply.content, '答复');
  assert.equal(reply.reasoning_content, '思考');
  const jsonReply = await api.readChat(Response.json({ choices: [{ message: { content: 'ok' } }] }), true);
  assert.equal(jsonReply.content, 'ok');
  await assert.rejects(api.readChat(new Response('<html>'), false), /INVALID_RESPONSE/);
});

test('SSE preserves split Chinese UTF-8 and rejects incomplete or broken response frames', async () => {
  const api = loadApi();
  const encoder = new TextEncoder();
  const prefix = 'data: {"choices":[{"delta":{"content":"';
  const suffix = '"}}]}\n\ndata: [DONE]\n\n';
  function stream(chunks) {
    return new Response(new ReadableStream({
      start(controller) {
        for (const chunk of chunks) controller.enqueue(chunk);
        controller.close();
      }
    }));
  }
  const bytes = encoder.encode(prefix + '门开了。' + suffix);
  const split = encoder.encode(prefix).length + 1;
  assert.equal((await api.readChat(stream([bytes.slice(0, split), bytes.slice(split)]), true)).content, '门开了。');
  await assert.rejects(api.readChat(stream([encoder.encode(prefix + '门开了。"}}]}\n')]), true), /INVALID_STREAM/);
  await assert.rejects(api.readChat(stream([encoder.encode(prefix), Uint8Array.of(255), encoder.encode(suffix)]), true), /INVALID_STREAM/);
  await assert.rejects(api.readChat(stream([encoder.encode(prefix + '门开了。"}}]}\n\ndata: {"broken"\n')]), true), /INVALID_STREAM/);
});

test('HTTP and CORS feedback does not expose raw server text or credentials', async () => {
  const api = loadApi(async () => new Response('mock-secret echoed upstream', { status: 401 }));
  const state = { baseUrl: 'https://api.moonshot.cn/v1', apiKey: 'mock-secret' };
  await assert.rejects(api.post(state, { model: 'kimi-k3', messages }), error => {
    assert.match(api.explain(error, state), /HTTP 401.*鉴权失败/);
    assert.doesNotMatch(api.explain(error, state), /mock-secret/);
    return true;
  });
  assert.match(api.explain(new TypeError('network'), { baseUrl: 'https://open.bigmodel.cn/api/paas/v4' }), /智谱.*CORS/);
});

test('API settings verify their own write and survive a large chat record failing to save', () => {
  const values = new Map();
  const localStorage = {
    getItem: key => values.get(key) ?? null,
    setItem(key, value) {
      if (key === 'liangye_endfield_v2') throw new Error('quota');
      values.set(key, value);
    }
  };
  const api = loadApi(undefined, { localStorage });
  const committed = { apiKey: 'fixture', baseUrl: 'https://api.moonshot.cn/v1', model: 'kimi-k3', convs: ['private chat'] };
  assert.equal(api.storeConnection(committed), true);
  assert.throws(() => localStorage.setItem('liangye_endfield_v2', 'large'), /quota/);
  assert.equal(api.readConnection().baseUrl, committed.baseUrl);
  assert.equal(api.readConnection().convs, undefined);
  localStorage.setItem = () => { throw new Error('storage denied'); };
  assert.equal(api.storeConnection({ ...committed, apiKey: 'unsaved fixture' }), false);
  assert.equal(api.readConnection().apiKey, committed.apiKey);
});

test('a pending draft blocks both GET and POST instead of falling back to the old connection', async () => {
  let requests = 0;
  const api = loadApi(async () => { requests++; return new Response('{}'); },
    { __ENDF__: { apiDraftPending: () => true } });
  const old = { apiKey: 'old-fixture', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-flash' };
  await assert.rejects(api.models(old), /UNSAVED_CONNECTION/);
  await assert.rejects(api.post(old, { model: old.model, messages }), /UNSAVED_CONNECTION/);
  assert.equal(requests, 0);
  assert.equal(api.diagnosticTarget({ baseUrl: 'https://gateway.example/v1?secret=fixture' }, 'models'),
    'https://gateway.example/v1/models');
});

test('temperatures are clamped to safe bounds per model and migrated from legacy high values', async () => {
  const requests = [];
  const values = new Map();
  const localStorage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => { values.set(key, value); }
  };
  const api = loadApi(async (url, init) => {
    requests.push(JSON.parse(init.body));
    return new Response('{}');
  }, { localStorage });

  const cases = [
    ['https://api.deepseek.com/v1', 'deepseek-chat', 2.0, 1.2],
    ['https://api.openai.com/v1', 'gpt-4o', 1.8, 1.2],
    ['https://openrouter.ai/api/v1', 'anthropic/claude-sonnet-4', 1.2, 1.0],
    ['https://gateway.example/v1', 'claude-3-5-sonnet', 2.0, 1.0],
    ['https://open.bigmodel.cn/api/paas/v4', 'glm-4.7-flash', 1.2, 1.0],
    ['https://api.openai.com/v1', 'gpt-4o-mini', 0.85, 0.85],
    ['https://api.openai.com/v1', 'gpt-4o-mini', -0.4, 0],
    ['https://api.openai.com/v1', 'gpt-4o-mini', Number.NaN, 0.8]
  ];
  for (const [baseUrl, model, input] of cases) {
    await api.post({ baseUrl, apiKey: 'fixture' }, { model, messages, temperature: input, stream: false });
  }
  requests.forEach((body, i) => {
    assert.equal(body.temperature, cases[i][3], cases[i][1] + ' @ ' + cases[i][2]);
  });

  const legacy = { baseUrl: 'https://api.deepseek.com/v1', provider: 'DeepSeek', model: 'deepseek-chat', temperature: 2.0 };
  assert.equal(api.migrate(legacy), true);
  assert.equal(legacy.temperature, 1.2);

  api.storeConnection({ apiKey: 'fixture', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat', temperature: 0.8 });
  assert.equal(api.storeTemperature(1.1), true);
  assert.equal(api.readConnection().temperature, 1.1);
  assert.equal(api.readConnection().apiKey, 'fixture');
  assert.equal(api.storeTemperature(2.0), true);
  assert.equal(api.readConnection().temperature, 1.2);
});
