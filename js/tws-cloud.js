(function () {
  'use strict';
  var T = window.TWS;
  var setting = 'tws_cloud_workspace_v1';
  var running = false;
  var entry;

  function identity() {
    var account = T.account && T.account.loggedIn() && T.account.user();
    return account ? JSON.stringify([T.account.server(), account.id]) : '';
  }
  function prefs() {
    try { return JSON.parse(localStorage.getItem(setting) || '{}') || {}; }
    catch (error) { return {}; }
  }
  function write(value) { localStorage.setItem(setting, JSON.stringify(value)); }
  function connected(owner) {
    if (!owner || identity() !== owner) throw new Error('请先登录正确的 To Account');
  }
  function api(owner, path, body) {
    connected(owner);
    return T.account.api(path, body === undefined ? { timeout: 30000 } : { body: body, timeout: 30000 });
  }
  function status(message) {
    if (entry) entry.querySelector('.row-sub').textContent = message;
  }
  function canonical(snapshot) {
    return JSON.stringify(snapshot, function (key, item) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return item;
      return Object.keys(item).sort().reduce(function (ordered, name) {
        Object.defineProperty(ordered, name, { value: item[name], enumerable: true });
        return ordered;
      }, {});
    });
  }
  async function save(owner, parent, force) {
    if (running) throw new Error('正在保存，请稍候');
    running = true;
    try {
      connected(owner);
      var pack = await T.backup.build({ flush: force });
      if (!pack.ls.tws_data_v1) throw new Error('请先打开或创建一部作品');
      var snapshot = { format: pack.format, version: pack.version, ls: pack.ls, images: pack.images };
      var manuscript = JSON.parse(snapshot.ls.tws_data_v1);
      delete manuscript.updated;
      var comparable = Object.assign({}, snapshot, {
        ls: Object.assign({}, snapshot.ls, { tws_data_v1: canonical(manuscript) })
      });
      var digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical(comparable)));
      var fingerprint = b64(digest);
      var state = prefs();
      if (!force && (state.owner !== owner || !state.enabled || state.parent !== parent)) return;
      if (!force && state.fingerprint === fingerprint) return;
      var result = await api(owner, '/v1/workspace', { parent: parent, snapshot: snapshot });
      connected(owner);
      if (!force && !prefs().enabled) return;
      write({ owner: owner, parent: result.head, enabled: !result.conflict, conflict: result.conflict, fingerprint: fingerprint });
      status(result.conflict ? '两台设备有修改，已保留当前设备的冲突版本' : '已保存到账号');
      return result;
    } finally {
      running = false;
    }
  }
  async function tick() {
    var state = prefs();
    var owner = identity();
    if (running || !owner || owner !== state.owner || !state.enabled) return;
    try { await save(owner, state.parent, false); }
    catch (error) {
      if (identity() === owner) status('云端保存暂停：' + error.message + ' · 本机仍保存');
    }
  }
  function b64(bytes) {
    return btoa(String.fromCharCode.apply(null, new Uint8Array(bytes)));
  }
  function unb64(value) {
    return Uint8Array.from(atob(value), function (c) { return c.charCodeAt(0); });
  }
  async function vaultKey(passphrase, salt) {
    var encoder = new TextEncoder();
    var input = await crypto.subtle.importKey('raw', encoder.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt, iterations: 600000, hash: 'SHA-256' },
      input, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function backupKey(owner, passphrase) {
    var model = window.TWSApi.readConnection();
    if (!model || !model.apiKey) throw new Error('这台设备还没有配置文字模型的 API 密钥');
    model.baseUrl = window.TWSApi.displayBase(model.baseUrl);
    var salt = crypto.getRandomValues(new Uint8Array(16));
    var iv = crypto.getRandomValues(new Uint8Array(12));
    var key = await vaultKey(passphrase, salt);
    var encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, new TextEncoder().encode(JSON.stringify(model)));
    await api(owner, '/v1/vault', { vault: { version: 1, salt: b64(salt), iv: b64(iv), ciphertext: b64(encrypted) } });
  }
  async function restoreKey(owner, passphrase) {
    var response = await api(owner, '/v1/vault');
    var vault = response.vault;
    if (!vault) throw new Error('账号里还没有加密密钥备份');
    var key = await vaultKey(passphrase, unb64(vault.salt));
    var plain;
    try { plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(vault.iv) }, key, unb64(vault.ciphertext)); }
    catch (error) { throw new Error('加密口令不正确，或备份损坏'); }
    var connection = JSON.parse(new TextDecoder().decode(plain));
    connected(owner);
    if (!window.TWSApi.storeConnection(connection)) throw new Error('本机 API 配置保存失败');
  }
  function vaultPanel(owner) {
    var panel = T.ui.modal('加密备份 API 密钥',
      '<p class="tws-p">文字模型的 API 密钥将在本机加密后存入 To Account。换设备时，用同一个加密口令恢复。这个口令独立于登录密码。</p>' +
      '<input type="password" autocomplete="off" data-pass placeholder="加密口令（至少 12 个字符）" aria-label="加密口令">' +
      '<p class="tws-p" role="status" data-status></p><div class="tws-ai-bar">' +
      '<button class="tws-btn" data-recover>恢复到本机</button><button class="tws-btn primary" data-save>加密保存</button></div>', { footer: false });
    var busy = false;
    panel.el.addEventListener('click', async function (event) {
      var button = event.target.closest('[data-save],[data-recover]');
      if (!button || busy) return;
      var result = panel.el.querySelector('[data-status]');
      var input = panel.el.querySelector('[data-pass]');
      var passphrase = input.value;
      if (!window.crypto || !crypto.subtle) return result.textContent = '当前设备不支持安全加密';
      if (passphrase.length < 12) return result.textContent = '请输入至少 12 个字符的加密口令';
      var saving = button.hasAttribute('data-save');
      if (!window.confirm(saving ? '保存本机密钥的加密备份？这会替换这个账号上一次的密钥备份。' : '恢复云端密钥并替换本机的文字模型连接配置？')) return;
      input.value = '';
      busy = true;
      result.textContent = '处理中…';
      try {
        if (saving) await backupKey(owner, passphrase);
        else await restoreKey(owner, passphrase);
        result.textContent = saving ? '已加密保存' : '已恢复到本机，下次打开工作台时加载';
      } catch (error) { result.textContent = error.message; }
      finally { busy = false; }
    });
  }
  async function open() {
    var owner = identity();
    if (!owner) return T.account.open();
    var panel = T.ui.modal('账号云备份',
      '<p class="tws-p">开启后，在这台设备上写作时会自动保存书稿、设定和模型配置。换设备时，可在这里选一份云端版本恢复。</p>' +
      '<p class="tws-p" data-state role="status">正在读取账号备份…</p><div data-versions></div>' +
      '<div class="tws-ai-bar"><button class="tws-btn" data-vault>加密备份 API 密钥</button>' +
      '<span class="tws-spacer"></span><button class="tws-btn" data-pause hidden>暂停自动备份</button>' +
      '<button class="tws-btn primary" data-enable disabled>开启自动备份</button></div>', { footer: false });
    var note = panel.el.querySelector('[data-state]');
    var enable = panel.el.querySelector('[data-enable]');
    var pause = panel.el.querySelector('[data-pause]');
    var holder = panel.el.querySelector('[data-versions]');
    var remote;
    async function loadVersions() {
      remote = await api(owner, '/v1/workspace');
      var local = prefs();
      note.textContent = local.owner === owner && local.conflict ? '两台设备都有修改。你的修改已保留为冲突版本。' :
        (remote.head ? '已找到云端备份' : '这个账号还没有云端书稿备份');
      enable.disabled = false;
      enable.textContent = remote.head ? '保存本机内容到账号' : '开启自动备份';
      pause.hidden = local.owner !== owner || !local.enabled;
      holder.replaceChildren();
      remote.versions.forEach(function (item) {
        var button = document.createElement('button');
        button.type = 'button';
        button.className = 'tws-btn sm';
        button.dataset.version = item.id;
        button.textContent = (item.conflict ? '冲突版本' : item.id === remote.head ? '最新备份' : '历史备份') +
          ' · ' + new Date(item.created * 1000).toLocaleString();
        var row = document.createElement('p');
        row.className = 'tws-p';
        row.appendChild(button);
        holder.appendChild(row);
      });
    }
    panel.el.addEventListener('click', async function (event) {
      var target = event.target.closest('button');
      if (!target) return;
      if (target.hasAttribute('data-vault')) return vaultPanel(owner);
      try {
        if (target === pause) {
          connected(owner);
          write(Object.assign({}, prefs(), { enabled: false }));
          status('自动备份已暂停');
          await loadVersions();
          note.textContent = '这台设备的自动备份已暂停';
        } else if (target === enable && remote) {
          if (!window.confirm(remote.head ?
            '用这台设备的内容创建最新云备份，并开启自动备份？上一份云端内容可从历史备份恢复。' :
            '将本机书稿和模型设置备份到你的 To Account，并开启自动备份？')) return;
          enable.disabled = true;
          await save(owner, remote.head, true);
          await loadVersions();
        } else if (target.dataset.version && remote) {
          var id = Number(target.dataset.version);
          var head = remote.head;
          var snapshot = await api(owner, '/v1/workspace/' + id);
          var pack = T.backup.check(JSON.stringify(snapshot));
          T.backup.confirmRestore(pack, '账号备份', {
            guard: function () { return owner === identity(); },
            afterRestore: function () { write({ owner: owner, parent: id, enabled: id === head, conflict: false }); }
          });
        }
      } catch (error) {
        note.textContent = error.message;
        if (remote) enable.disabled = false;
      }
    });
    try { await loadVersions(); }
    catch (error) { note.textContent = error.message; }
  }

  function init() {
    var backup = document.getElementById('btnBackup');
    if (!backup) return;
    entry = document.createElement('div');
    entry.className = 'row';
    entry.style.marginTop = '8px';
    entry.innerHTML = '<span class="ico" style="--c:var(--i4)" data-settings-icon="cloud" aria-hidden="true">云</span>' +
      '<span class="row-main"><span class="row-ttl">账号云备份</span><span class="row-sub">保存书稿和模型设置</span></span>' +
      '<button type="button" class="mini-btn">打开</button>';
    backup.closest('.row').after(entry);
    entry.querySelector('button').addEventListener('click', open);
    setInterval(tick, 20000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) tick(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
