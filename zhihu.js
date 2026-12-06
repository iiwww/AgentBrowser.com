/* AgentBrowser · 知乎开放能力接入层
 * 知乎开放平台的接口允许跨域调用，所以纯静态页面也能直接访问。
 * Access Secret 只保存在当前用户的浏览器里，只发送给 developer.zhihu.com，
 * 不进入源码、不进入日志、不经过任何第三方服务器。 */
(function () {
  "use strict";

  var BASE = "https://developer.zhihu.com";
  var S_KEY = "ab.zh.secret", R_KEY = "ab.zh.remember";
  var PROFILE_URL = "https://developer.zhihu.com/profile";

  var ABILITY = { quota: "额度查询", hot: "知乎热榜", searchZhihu: "知乎搜索", searchGlobal: "全网搜索", questions: "问题发现", answer: "知乎直答" };
  var listeners = {};
  var state = { secret: "", remember: false, quota: null, logs: [] };
  var cache = {};

  /* ---------- 事件 ---------- */
  function emit(type, data) { (listeners[type] || []).slice().forEach(function (fn) { try { fn(data); } catch (e) { console.warn(e); } }); }
  function on(type, fn) { (listeners[type] = listeners[type] || []).push(fn); return function () { var a = listeners[type] || [], i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); }; }

  /* ---------- 密钥存取（仅本机浏览器） ---------- */
  function load() {
    try {
      var r = localStorage.getItem(R_KEY) === "1";
      var s = r ? localStorage.getItem(S_KEY) : sessionStorage.getItem(S_KEY);
      if (s) { state.secret = s; state.remember = r; }
    } catch (e) { /* 隐私模式下存储不可用，退化为本页有效 */ }
  }
  function save(secret, remember) {
    state.secret = secret || ""; state.remember = !!remember; state.quota = null; cache = {};
    try {
      localStorage.removeItem(S_KEY); sessionStorage.removeItem(S_KEY); localStorage.removeItem(R_KEY);
      if (state.secret) {
        if (remember) { localStorage.setItem(S_KEY, state.secret); localStorage.setItem(R_KEY, "1"); }
        else sessionStorage.setItem(S_KEY, state.secret);
      }
    } catch (e) { /* 忽略 */ }
    emit("change", pub());
  }
  function mask(s) { return s ? s.slice(0, 4) + "…" + s.slice(-3) : ""; }
  function pub() { return { connected: !!state.secret, remember: state.remember, masked: mask(state.secret), quota: state.quota }; }
  function connected() { return !!state.secret; }

  /* ---------- 错误 ---------- */
  function fail(kind, code, message, status) { var e = new Error(message || kind); e.kind = kind; e.code = code; e.status = status; return e; }
  function friendly(e) {
    if (!e) return "出了点小问题，请稍后再试。";
    if (e.kind === "auth") return "鉴权没有通过：请确认 Access Secret 完整无误，或到 developer.zhihu.com/profile 重新生成。";
    if (e.kind === "rate") return "今天的额度已经用完，或请求有些频繁。可以稍后再试，或先用演示数据体验。";
    if (e.kind === "network") return "暂时连不上知乎开放平台，请检查网络后重试，或先用演示数据体验。";
    if (e.kind === "http") return "知乎开放平台暂时没有响应（HTTP " + (e.status || "") + "），请稍后再试。";
    if (e.kind === "parse") return "返回的内容暂时无法解析，请稍后再试。";
    if (e.kind === "param") return "请求的参数不太对，请换个关键词再试。";
    return "服务端暂时不可用，请稍后再试。";
  }

  /* ---------- 调用记录 ---------- */
  function startLog(ability, detail) {
    var entry = { id: (state._seq = (state._seq || 0) + 1), t: new Date(), ability: ability, name: ABILITY[ability] || ability, detail: detail || "", status: "pending", ms: 0, note: "" };
    entry._t = performance.now();
    state.logs.unshift(entry);
    if (state.logs.length > 60) state.logs.pop();
    emit("log", state.logs);
    return entry;
  }
  function endLog(entry, ok, note) {
    entry.status = ok ? "ok" : "fail"; entry.ms = Math.round(performance.now() - entry._t); entry.note = note || "";
    emit("log", state.logs);
  }
  function mapError(e) {
    if (e && e.kind) return e;
    if (e && (e.name === "AbortError" || e instanceof TypeError)) return fail("network", 0, "network");
    return fail("server", 0, e && e.message);
  }

  /* ---------- 请求 ---------- */
  function headers(extra) {
    var h = { "Authorization": "Bearer " + state.secret, "X-Request-Timestamp": String(Math.floor(Date.now() / 1000)), "Accept": "application/json" };
    if (extra) Object.keys(extra).forEach(function (k) { h[k] = extra[k]; });
    return h;
  }
  function withTimeout(ms, fn) {
    var ctrl = new AbortController(); var timer = setTimeout(function () { ctrl.abort(); }, ms);
    return fn(ctrl.signal).finally(function () { clearTimeout(timer); });
  }

  function get(ability, path, params) {
    if (!state.secret) return Promise.reject(fail("auth", 0, "not connected"));
    var qs = params ? Object.keys(params).filter(function (k) { return params[k] !== undefined && params[k] !== ""; }).map(function (k) { return encodeURIComponent(k) + "=" + encodeURIComponent(params[k]); }).join("&") : "";
    var entry = startLog(ability, Object.keys(params || {}).filter(function (k) { return params[k] !== undefined; }).map(function (k) { return k + "=" + params[k]; }).join(" · "));
    return withTimeout(20000, function (signal) {
      return fetch(BASE + path + (qs ? "?" + qs : ""), { headers: headers(), signal: signal }).then(function (res) {
        if (!res.ok) throw fail("http", 0, "http " + res.status, res.status);
        return res.text();
      }).then(function (text) {
        var json; try { json = JSON.parse(text); } catch (e) { throw fail("parse"); }
        if (json.Code !== 0) {
          throw fail(json.Code === 20001 ? "auth" : json.Code === 30001 ? "rate" : "server", json.Code, json.Message || "");
        }
        return json.Data;
      }).then(function (data) { endLog(entry, true); return data; }, function (e) { e = mapError(e); endLog(entry, false, friendly(e)); throw e; });
    });
  }
  function cached(key, ttl, fn) {
    var now = Date.now();
    if (cache[key] && now - cache[key].t < ttl) return cache[key].p;
    var p = fn();
    cache[key] = { t: now, p: p };
    p.catch(function () { if (cache[key] && cache[key].p === p) delete cache[key]; });
    return p;
  }

  function answer(messages, opts) {
    opts = opts || {};
    var model = opts.model || "zhida-fast-1p5", stream = opts.stream !== false;
    if (!state.secret) return Promise.reject(fail("auth", 0, "not connected"));
    var entry = startLog("answer", model + (stream ? " · 流式" : ""));
    var body = JSON.stringify({ model: model, messages: messages, stream: stream });
    return withTimeout(opts.timeout || 60000, function (signal) {
      return fetch(BASE + "/v1/chat/completions", { method: "POST", headers: headers({ "Content-Type": "application/json" }), body: body, signal: signal }).then(function (res) {
        if (!res.ok) throw fail(res.status === 401 || res.status === 403 ? "auth" : "http", 0, "http " + res.status, res.status);
        var ct = res.headers.get("content-type") || "";
        if (!(stream && ct.indexOf("text/event-stream") >= 0 && res.body && res.body.getReader)) return res.json().then(finish);
        return readSse(res);
      });
    }).then(function (out) { endLog(entry, true); return out; }, function (e) { e = mapError(e); endLog(entry, false, friendly(e)); throw e; });

    function finish(json) {
      if (json.error) throw fail(json.error.code === "model_not_found" ? "param" : "server", 0, json.error.message || "");
      var msg = (json.choices && json.choices[0] && json.choices[0].message) || {};
      return { content: msg.content || "", reasoning: msg.reasoning_content || "", model: json.model || model };
    }
    function readSse(res) {
      var reader = res.body.getReader(), dec = new TextDecoder("utf-8"), buf = "";
      var out = { content: "", reasoning: "", model: model }, errText = "";
      function pump() {
        return reader.read().then(function (chunk) {
          if (chunk.done) return;
          buf += dec.decode(chunk.value, { stream: true });
          var lines = buf.split("\n"); buf = lines.pop();
          lines.forEach(handleLine);
          return pump();
        });
      }
      function handleLine(raw) {
        var line = raw.trim();
        if (!line || line.charAt(0) === ":" || line.indexOf("data:") !== 0) return;
        var payload = line.slice(5).trim();
        if (payload === "[DONE]") return;
        var ev; try { ev = JSON.parse(payload); } catch (e) { return; }
        if (ev.error) errText = ev.error.message || errText || "stream error";
        var ch = ev.choices && ev.choices[0]; if (!ch) return;
        if (ch.error) errText = ch.error.message || errText;
        if (ch.delta) {
          if (ch.delta.content) out.content += ch.delta.content;
          if (ch.delta.reasoning_content) out.reasoning += ch.delta.reasoning_content;
          if (opts.onDelta) { try { opts.onDelta(ch.delta, out); } catch (e) { console.warn(e); } }
        }
        if (ch.finish_reason === "error") errText = errText || "stream error";
      }
      return pump().then(function () { if (errText) throw fail("server", 0, errText); return out; });
    }
  }

  /* ---------- 对外能力 ---------- */
  var api = {
    ABILITY: ABILITY,
    on: on,
    connected: connected,
    state: pub,
    friendly: friendly,
    connect: save,
    disconnect: function () { save("", false); },
    quota: function () { return cached("quota", 60000, function () { return get("quota", "/api/v1/quota", null); }); },
    hot: function (limit) { return cached("hot", 600000, function () { return get("hot", "/api/v1/content/hot_list", { Limit: limit || 30 }); }); },
    searchZhihu: function (q, count) { return cached("zs|" + q, 300000, function () { return get("searchZhihu", "/api/v1/content/zhihu_search", { Query: q, Count: Math.min(count || 8, 10) }); }); },
    searchGlobal: function (q, count, filter) { return cached("gs|" + q, 300000, function () { return get("searchGlobal", "/api/v1/content/global_search", { Query: q, Count: Math.min(count || 8, 20), Filter: filter }); }); },
    questions: function (q, count) { return get("questions", "/api/v1/user/question_recommendations", { Query: q, Count: Math.min(count || 6, 20) }); },
    answer: answer
  };

  /* ---------- 界面：连接面板 + 调用记录 ---------- */
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function clock(d) { return pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds()); }

  function mount(bar, panel) {
    var open = false, logOpen = false, busy = false, err = "";
    bar.innerHTML =
      '<span class="zh-pill" id="zhPill"></span>' +
      '<p class="zh-text" id="zhText"></p>' +
      '<span class="zh-actions">' +
        '<button type="button" class="mini-btn primary" id="zhToggle"></button>' +
        '<button type="button" class="mini-btn ghost" id="zhLogBtn">接口调用记录</button>' +
      '</span>';
    function render() {
      var s = pub();
      var pill = bar.querySelector("#zhPill");
      pill.className = "zh-pill " + (s.connected ? "on" : "off");
      var brief = "";
      if (s.connected && s.quota && s.quota.length) {
        var pick = function (id) { var x = s.quota.filter(function (q) { return q.APIID === id; })[0]; return x ? x : null; };
        var a = pick("zhihu_search"), b = pick("zhida_openai");
        if (a && b) brief = " · 知乎搜索剩余 " + a.RemainingQuota + " · 直答剩余 " + b.RemainingQuota;
      }
      pill.innerHTML = '<i></i>' + (s.connected ? "已连接知乎开放平台" + esc(brief) : "演示模式 · 未连接");
      bar.querySelector("#zhText").textContent = s.connected
        ? "下面的样例会实时调用知乎热榜、知乎搜索、全网搜索与直答，每一条内容都来自真实来源。"
        : "现在展示的是演示数据。连接后，样例里的每一条内容都会来自真实的知乎回答与全网来源。";
      bar.querySelector("#zhToggle").textContent = s.connected ? "管理连接" : "连接知乎开放平台";
      bar.querySelector("#zhLogBtn").textContent = "接口调用记录" + (state.logs.length ? " · " + state.logs.length : "");
      renderPanel(); renderLog();
    }
    function renderPanel() {
      var s = pub();
      if (!open) { panel.hidden = true; panel.innerHTML = ""; return; }
      panel.hidden = false;
      if (s.connected) {
        var rows = (s.quota || []).map(function (q) {
          var pct = q.TotalQuota ? Math.max(0, Math.min(100, Math.round(q.RemainingQuota / q.TotalQuota * 100))) : 100;
          return '<div class="quota"><div class="q-top"><b>' + esc(q.APIName) + '</b><span>剩余 ' + q.RemainingQuota + ' / ' + q.TotalQuota + '</span></div><div class="q-bar"><i style="width:' + pct + '%"></i></div></div>';
        }).join("");
        panel.innerHTML =
          '<h4>已连接知乎开放平台</h4>' +
          '<p class="zh-note">Access Secret（' + esc(s.masked) + '）保存在你的浏览器' + (s.remember ? "里。" : "标签页里，关闭标签页后自动清除。") + "</p>" +
          (rows ? '<div class="quota-grid">' + rows + '</div>' : '<p class="zh-note">正在读取今日额度…</p>') +
          '<div class="zh-row"><button type="button" class="mini-btn ghost" id="zhDisconnect">断开并清除密钥</button><button type="button" class="mini-btn" id="zhClose">收起</button></div>';
        panel.querySelector("#zhDisconnect").addEventListener("click", function () { api.disconnect(); });
        panel.querySelector("#zhClose").addEventListener("click", function () { open = false; render(); });
        return;
      }
      panel.innerHTML =
        '<h4>连接知乎开放平台</h4>' +
        '<p class="zh-note">到 <a href="' + PROFILE_URL + '" target="_blank" rel="noopener">developer.zhihu.com/profile</a> 生成 Access Secret，粘贴到下面。整个过程不到一分钟。</p>' +
        '<div class="zh-row"><input type="password" id="zhSecret" placeholder="粘贴 Access Secret" autocomplete="off" spellcheck="false"><button type="button" class="mini-btn ghost" id="zhEye">显示</button><button type="button" class="mini-btn primary" id="zhConnect">连接并查看额度</button></div>' +
        '<label class="zh-check"><input type="checkbox" id="zhRemember"> 在这个浏览器里记住（不勾选则关闭标签页即清除）</label>' +
        (err ? '<p class="zh-err" id="zhErr">' + esc(err) + '</p>' : '') +
        '<p class="zh-note">Access Secret 只保存在你的浏览器里，只发送给 developer.zhihu.com。本站不收集，接口记录里也不会出现它。</p>' +
        '<div class="zh-row"><button type="button" class="mini-btn ghost" id="zhClose">收起</button></div>';
      var input = panel.querySelector("#zhSecret");
      panel.querySelector("#zhEye").addEventListener("click", function () { input.type = input.type === "password" ? "text" : "password"; this.textContent = input.type === "password" ? "显示" : "隐藏"; });
      function doConnect() {
        var v = input.value.trim();
        if (!v) { input.focus(); return; }
        if (busy) return;
        busy = true; err = "";
        panel.querySelector("#zhConnect").textContent = "正在验证…";
        api.connect(v, panel.querySelector("#zhRemember").checked);
        api.quota().then(function (data) {
          state.quota = Array.isArray(data) ? data : (data && data.Items) || [];
          busy = false; render();
          refreshQuota();
        }).catch(function (e) {
          busy = false; api.disconnect(); err = friendly(e); render();
          var again = panel.querySelector("#zhSecret"); if (again) { again.value = v; }
        });
      }
      panel.querySelector("#zhConnect").addEventListener("click", doConnect);
      input.addEventListener("keydown", function (e) { if (e.key === "Enter") doConnect(); });
      panel.querySelector("#zhClose").addEventListener("click", function () { open = false; render(); });
      input.focus();
    }
    function renderLog() {
      var box = panel.parentElement.querySelector("#zhLog");
      if (!logOpen) { box.hidden = true; box.innerHTML = ""; return; }
      box.hidden = false;
      var rows = state.logs.map(function (l) {
        var st = l.status === "ok" ? '<span class="lg-ok">成功 · ' + l.ms + ' ms</span>' : l.status === "fail" ? '<span class="lg-fail" title="' + esc(l.note) + '">未成功</span>' : '<span class="lg-pending">进行中…</span>';
        return '<li><span class="lg-t">' + clock(l.t) + '</span><b>' + esc(l.name) + '</b><span class="lg-d">' + esc(l.detail) + '</span>' + st + '</li>';
      }).join("");
      box.innerHTML =
        '<div class="lg-head"><b>接口调用记录</b><span>每一次调用都看得见；Access Secret 不会出现在这里。</span><button type="button" class="mini-btn ghost" id="zhLogClose">收起</button></div>' +
        (rows ? '<ul class="lg-list">' + rows + '</ul>' : '<p class="zh-note">还没有调用。连接后使用任意样例，这里会实时显示调用了哪项能力、参数是什么、用了多久。</p>');
      box.querySelector("#zhLogClose").addEventListener("click", function () { logOpen = false; render(); });
    }
    function refreshQuota() {
      if (!connected()) return;
      api.quota().then(function (data) { state.quota = Array.isArray(data) ? data : (data && data.Items) || []; render(); }).catch(function () { /* 额度查询失败不打扰 */ });
    }
    bar.querySelector("#zhToggle").addEventListener("click", function () { open = !open; logOpen = false; err = ""; render(); });
    bar.querySelector("#zhLogBtn").addEventListener("click", function () { logOpen = !logOpen; open = false; render(); });
    on("change", function () { err = ""; render(); if (connected()) refreshQuota(); });
    on("log", render);
    load();
    render();
    if (connected()) refreshQuota();
  }

  api.friendly = friendly;
  api.mount = mount;
  window.ZH = api;
})();
