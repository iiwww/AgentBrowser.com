/* AgentBrowser · 样例广场
 * 四个出海场景的交互样例。未连接时使用演示数据；
 * 连接知乎开放能力后，每个样例都会实时调用知乎热榜、知乎搜索、全网搜索、直答与问题发现。 */
(function () {
  "use strict";

  var ZH = window.ZH;
  var picker = document.getElementById("demoPicker");
  var body = document.getElementById("demoBody");
  var chromeTabs = document.getElementById("demoTabs");
  var urlEl = document.getElementById("demoUrl");
  var cleanup = null;
  var current = null;

  /* ---------- 小工具 ---------- */
  function el(html) { var t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function clip(s, n) { s = String(s || "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n) + "…" : s; }
  function rich(s) { return esc(String(s || "")).replace(/&lt;em&gt;/g, "<mark>").replace(/&lt;\/em&gt;/g, "</mark>"); }
  function fmtN(n) { n = +n || 0; return n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, "") + "k" : String(n); }
  function q(sel, root) { return root.querySelector(sel); }
  function qa(sel, root) { return Array.prototype.slice.call(root.querySelectorAll(sel)); }
  function waitIdle() { return new Promise(function (r) { setTimeout(r, 0); }); }
  function copyText(text, btn) {
    var done = function () { var old = btn.textContent; btn.textContent = "已复制"; setTimeout(function () { btn.textContent = old; }, 1400); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () {}); else done();
  }

  var DEAD = { dead: true };
  function chk(c) { if (!c.alive) throw DEAD; }
  function makeCtx() {
    var c = { live: ZH.connected(), alive: true, paused: false, manual: false, finished: false, timers: [], gates: [], resolvers: {}, reg: [] };
    c.wait = function (ms) { return new Promise(function (res) { c.timers.push(setTimeout(res, ms)); }); };
    c.later = function (fn, ms) { var id = setTimeout(fn, ms); c.timers.push(id); return id; };
    c.clear = function () { c.timers.forEach(clearTimeout); c.timers = []; };
    c.gate = function () { if (!c.paused) return Promise.resolve(); return new Promise(function (res) { c.gates.push(res); }); };
    c.resume = function () { c.paused = false; c.gates.splice(0).forEach(function (r) { r(); }); };
    c.ask = function (key) { return new Promise(function (res) { c.resolvers[key] = res; }); };
    c.answer = function (key, val) { var r = c.resolvers[key]; delete c.resolvers[key]; if (r) r(val); };
    c.destroy = function () { c.alive = false; c.timers.forEach(clearTimeout); c.timers = []; c.gates.splice(0).forEach(function (r) { r(); }); Object.keys(c.resolvers).forEach(function (k) { c.answer(k, false); }); };
    return c;
  }
  function box(hl, page, target) {
    if (!target) { hl.classList.remove("show"); return; }
    var a = target.getBoundingClientRect(), b = page.getBoundingClientRect();
    hl.style.left = (a.left - b.left - 4) + "px"; hl.style.top = (a.top - b.top - 4) + "px";
    hl.style.width = (a.width + 8) + "px"; hl.style.height = (a.height + 8) + "px";
    hl.classList.add("show");
  }
  function emptyFail() { var e = new Error("empty"); e.kind = "empty"; return e; }
  function say(e) { return e && e.kind === "empty" ? "这次没有找到相关内容，换个关键词试试，或先用演示数据体验。" : ZH.friendly(e); }
  function modeBadge(live) { return '<span class="demo-badge ' + (live ? "ok" : "warn") + '">' + (live ? "实时 · 知乎开放能力" : "演示数据") + "</span>"; }

  /* ---------- 演示数据集：公开文章（链接真实可点） ---------- */
  var WEB = {
    follow: { kind: "web", label: "全网", title: "要想做好外贸，真的要提升自己“解决问题的能力”", meta: "河北省电子网络贸易商会 · 公开文章", url: "https://www.hebcec.cn/edu/index.php?c=read&id=2397&page=1", text: "客户已读不回，不要立刻判断没兴趣。很多时候客户只是忙，或者内部还没决定；换个沟通角度，帮客户加速决策。" },
    inquiry1: { kind: "web", label: "全网", title: "收到询盘后，怎么回复才不会石沉大海？", meta: "河北省电子网络贸易商会 · 公开文章", url: "http://www.hebcec.cn/edu/index.php?c=read&id=3865&page=1", text: "先判断客户类型，再决定怎么回：贸易商看价格和起订量，终端用户看质量和售后，项目采购看交期和认证。一套模板发所有人，效果一般很差。" },
    inquiry2: { kind: "web", label: "全网", title: "如何留住客户", meta: "河北省电子网络贸易商会 · 公开文章", url: "http://www.hebcec.cn/edu/index.php?c=read&id=2695&page=1", text: "询盘回复的结构：确认需求 → 报价（单价、起订量、包装、交货期、付款方式）→ 一个小增值点 → 抛出一个问题引导对方回复。" },
    delivery1: { kind: "web", label: "全网", title: "外贸交货期怎么谈：客户催货、延期、加急怎么办", meta: "与峰出海 · 公开文章", url: "https://www.yufengchuhai.com/article/108", text: "有三句话千万别说：我尽量；应该没问题；再给我两天确认一下。客户要的是确定性，而不是态度。" },
    delivery2: { kind: "web", label: "全网", title: "外贸交期延误怎么说/做?", meta: "外贸邦 · 公开文章", url: "https://www.52wmb.com/new/1100", text: "提前预警而不是事后解释；给出新的明确时间（不要模糊）；给出具体可执行的方案。" },
    buyer: { kind: "web", label: "全网", title: "国外采购商说：“最反感这种业务员了，再便宜也不敢下单！”", meta: "雨果网 · 公开文章", url: "https://www.cifnews.com/article/187328", text: "采购最反感：回答挤牙膏、虚假承诺、出问题瞒报。问价格半天才反馈，每一问都要催促，很磨人。" },
    delay: { kind: "web", label: "全网", title: "当外贸客户不满意交期时怎么办", meta: "CoGoLinks 结行国际 · 公开文章", url: "https://www.cogolinks.com/insight/168", text: "交期要留出机动时间，并提前说明这是预估；订单确认后再给出更准确的时间。把话说得太满，失信一次代价很大。" },
    cb1: { kind: "web", label: "全网", title: "跨境电商怎么做？新手起步全流程：选品、物流、收款与合规", meta: "思否 · 公开文章", url: "https://segmentfault.com/a/1190000048280952", text: "跨境选品是算四笔账：需求、毛利、体积重量、合规。带电、液体、粉末、食品接触类目在多数国家有额外认证和运输限制。" },
    cb2: { kind: "web", label: "全网", title: "跨境电商新手应该怎么选品", meta: "环至美跨境资讯 · 公开文章", url: "https://www.huanzhimei.cn/zixun/kuajing259.html", text: "必查合规和侵权：美国对儿童用品要求 CPSC 认证，欧洲对电子品要求 CE 认证；新手优先选无强制认证的品类。" },
    cs1: { kind: "web", label: "全网", title: "跨境卖家最容易忽视的一环，正在悄悄拉低转化率", meta: "雨果网 · 公开文章", url: "https://www.cifnews.com/article/184590", text: "跨境客服的四个痛点：时差导致回复不及时、重复问题占掉大量时间、多平台消息割裂、多语言沟通中专业术语和语气不准。" },
    cb3: { kind: "web", label: "全网", title: "跨境电商新手适合做什么产品？", meta: "离岸快车 · 公开问答", url: "https://www.liankuaiche.com/question/137415", text: "新手适合从体积小、重量轻、客单价适中、售后简单、侵权风险低的产品开始；先小批量测试，用数据判断是否继续。" }
  };

  function regSrc(c, it) { c.reg.push(it); return c.reg.length - 1; }
  function srcChip(c, it) {
    var i = regSrc(c, it);
    var tag = it.kind === "zhihu" ? "知乎" : it.kind === "web" ? "全网" : "演示";
    return '<button type="button" class="ev-src ' + esc(it.kind) + '" data-i="' + i + '">' + esc(tag + " · " + (it.chip || clip(it.title, 22))) + ' ↗</button>';
  }
  function openSrc(c, root, i) {
    var it = c.reg[i]; if (!it) return;
    var d = q("#drawer", root); if (!d) return;
    q(".sd-title", d).textContent = (it.kind === "zhihu" ? "知乎 · " : it.kind === "web" ? "全网 · " : "演示 · ") + it.title;
    q(".sd-meta", d).textContent = it.meta || "";
    q("blockquote", d).innerHTML = rich(it.text) || "<span class='muted'>（无摘要）</span>";
    var link = q(".sd-link", d);
    link.innerHTML = it.url ? '<a href="' + esc(it.url) + '" target="_blank" rel="noopener">打开原文 ↗</a>' : (it.kind === "demo" ? "演示数据 · 连接知乎开放能力后，这里会显示真实的原文链接。" : "");
    d.classList.add("show");
  }
  function drawerHtml(id) { return '<div class="src-drawer" id="drawer"><div class="sd-head"><span class="sd-title"></span><button type="button" class="sd-close">收起</button></div><div class="sd-meta"></div><blockquote></blockquote><div class="sd-link"></div></div>'; }
  function bindDrawer(c, root) {
    root.addEventListener("click", function (e) {
      var b = e.target.closest(".ev-src[data-i]"); if (b) { openSrc(c, root, +b.dataset.i); return; }
      if (e.target.closest(".sd-close")) q("#drawer", root).classList.remove("show");
    });
  }
  var AUTH = { "1": "权威度 低", "2": "权威度 中", "3": "权威度 高", "4": "权威度 很高" };
  function normZhihu(it) { return { kind: "zhihu", title: it.Title || "（无标题）", text: it.ContentText || "", url: it.Url, meta: [(it.AuthorName || "知乎用户"), it.VoteUpCount ? fmtN(it.VoteUpCount) + " 赞同" : "", AUTH[it.AuthorityLevel] || "", it.ContentType === "Article" ? "文章" : "回答"].filter(Boolean).join(" · ") }; }
  function normWeb(it) { return { kind: "web", title: it.Title || "（无标题）", text: it.ContentText || "", url: it.Url, meta: [it.AuthorName || "", AUTH[it.AuthorityLevel] || ""].filter(Boolean).join(" · ") }; }

  /* =====================================================================
   * 样例 A · 询盘共驾
   * ===================================================================*/
  var SYS_READ = "你是外贸业务员的助理。阅读买家询盘，用中文分三小段输出：1) 对方是谁、在意什么；2) 容易被忽略的点；3) 建议的回复顺序。每段不超过 70 字，不要编造询盘里没有的信息，不要输出邮件草稿。";
  var SYS_DRAFT = "你是外贸业务员的助理。请根据买家询盘、过来人的经验和已核实的事实，用买家使用的语言写一封专业、友好、简洁的回复邮件。要求：逐一回应买家问到的问题；凡是你不能确定的信息（价格、日期、证书编号、条款等）一律写成【请确认：…】，绝不编造；结尾给出一个便于对方回复的下一步。只输出邮件正文。";
  var INQ = [
    {
      id: "de", chip: "德国 · 项目采购", from: "Nordlicht Beleuchtung GmbH · Hamburg", subject: "Inquiry: LED Panel 600×600, 2,000 pcs",
      body: "Hello,\n\nWe are a lighting wholesaler based in Hamburg and are planning an office project. We are interested in your 600×600 LED panel light, around 2,000 pieces for the first order.\n\nCould you please send us:\n1. Your best price for this quantity\n2. The exact lead time\n3. Confirmation that the panels are CE and TÜV certified\n\nWe would need delivery to Hamburg by 20 March.\n\nBest regards,\nJonas Weber",
      facts: [["产品", "600×600 LED 面板灯"], ["数量", "约 2,000 片（首批）"], ["时间", "3 月 20 日前到汉堡"], ["对方问到的", "价格 · 精确交期 · CE 与 TÜV 认证"]],
      reads: [["对方在意什么", "这是一位项目采购，交期连着工程的截止日。他特意写了 exact，“大约三周”这样的回答会让他不安。"], ["容易忽略的点", "德国买家通常希望日期、条款、证书编号一一写明，而不是笼统地说“没问题”。"], ["建议的回复顺序", "先逐一回应他问的三件事，再给一个可以推进的下一步，比如样品或视频会议。"]],
      expQ: "德国客户 外贸 交期 精确 报价 经验", factQ: "LED panel light import Germany CE TÜV certification customs duty",
      exp: [WEB.delivery1, WEB.inquiry2, WEB.delay], web: [WEB.buyer, WEB.delivery2],
      draft: "Dear Mr. Weber,\n\nThank you for your inquiry and for the details about your Hamburg project.\n\n1. Price: USD 6.85/pc FOB Ningbo based on 2,000 pcs (offer valid for 15 days).\n2. Lead time: 18 working days after deposit. Goods would be ready to ship on 【请确认：发货日期】, arriving in Hamburg around 【请确认：预计到港日】 by sea freight.\n3. Certification: The panels are CE certified (EN 60598). The TÜV report, no. 【请确认：证书编号】, is attached.\n\nWould a short video call next week suit you to go through the project requirements? We can also prepare two samples in advance.\n\nBest regards,\n【你的签名】"
    },
    {
      id: "sa", chip: "沙特 · 批发买家", from: "Al-Harbi Trading Co. · Riyadh", subject: "Inquiry: copper fittings for split AC",
      body: "Dear Sir,\n\nWe are a trading company in Riyadh. We are looking for copper fittings for split air conditioners, around 5,000 sets to start.\n\nPlease send your price and delivery time. Is SASO certification available?\n\nWe prefer to continue on WhatsApp. My number is below.\n\nBest regards,\nAbdullah Al-Harbi",
      facts: [["产品", "分体空调铜配件"], ["数量", "约 5,000 套（起步）"], ["对方问到的", "价格 · 交期 · SASO 认证"], ["沟通方式", "偏好 WhatsApp"]],
      reads: [["对方在意什么", "中东买家往往先把关系聊起来再谈细节。主动转到 WhatsApp 是释放善意，而不是不正式。"], ["容易忽略的点", "SASO 认证是进入沙特市场的门槛，要明确回答“有 / 没有、覆盖哪些型号”。"], ["建议的回复顺序", "先热情回应并确认沟通渠道，再给价格区间与认证情况，具体条款在聊天里逐步敲定。"]],
      expQ: "沙特客户 中东 外贸 沟通 习惯 经验", factQ: "SASO certification Saudi Arabia air conditioner parts import requirements",
      exp: [WEB.inquiry1, WEB.inquiry2, WEB.follow], web: [WEB.buyer],
      draft: "Dear Mr. Al-Harbi,\n\nThank you for reaching out, and welcome! We are glad to continue on WhatsApp — you can find us at 【请确认：WhatsApp 号码】.\n\nFor the copper fittings for split AC units (5,000 sets):\n- Price: USD 【请确认：单价】/set FOB Shenzhen, based on 5,000 sets.\n- SASO certification: available for models 【请确认：型号】; certificate copies attached.\n- Delivery: about 【请确认：天数】 days after order confirmation.\n\nIt would be a pleasure to work with you. Please let me know a convenient time to talk this week.\n\nBest regards,\n【你的签名】"
    },
    {
      id: "br", chip: "巴西 · 独立站卖家", from: "Mariana Costa · São Paulo", subject: "Pedido de informações — móveis de jardim",
      body: "Olá,\n\nSomos uma loja online em São Paulo e temos interesse em seus móveis de jardim em alumínio. Podem enviar o catálogo e a tabela de preços para 300 conjuntos?\nQual o prazo de entrega e as condições de pagamento?\n\nObrigado,\nMariana Costa",
      facts: [["产品", "铝制花园家具"], ["数量", "300 套"], ["对方问到的", "目录与价目表 · 交期 · 付款条件"], ["语言", "葡萄牙语"]],
      reads: [["对方在意什么", "这是一位独立站卖家，先要目录与价目表来评估，再谈细节。用葡语沟通会让对方轻松很多。"], ["容易忽略的点", "巴西进口税负较重、运输时间长，对方往往更关心到门成本与付款方式，而不只是单价。"], ["建议的回复顺序", "先回应语言（附葡语版目录），再给价格区间与付款选项，并说明运输方式与时效。"]],
      expQ: "巴西客户 外贸 沟通 付款 经验", factQ: "Brazil import taxes outdoor furniture payment terms international sellers",
      exp: [WEB.inquiry1, WEB.follow, WEB.cs1], web: [WEB.delivery1],
      draft: "Olá, Mariana,\n\nMuito obrigado pelo contato! Segue em anexo o catálogo em português.\n\nPara 300 conjuntos de móveis de jardim em alumínio:\n- Preço: USD 【请确认：单价】/conjunto FOB 【请确认：港口】.\n- Prazo de entrega: 【请确认：天数】 dias após a confirmação do pedido.\n- Pagamento: 30% de entrada e 70% antes do embarque; também aceitamos 【请确认：其他方式】.\n- Envio: marítimo, com opção DDP para São Paulo.\n\nPosso enviar uma amostra antes? Fico à disposição.\n\nAtenciosamente,\n【你的签名】"
    }
  ];

  function renderInquiry(root) {
    var c = makeCtx(), live = c.live;
    var STEPS = [
      { t: "读懂这封询盘", api: "知乎直答", why: "先弄清对方是谁、在意什么，再去查资料。" },
      { t: "查过来人的经验", api: "知乎搜索", why: "同样市场的买家，别人已经踩过的坑，不必再踩一遍。" },
      { t: "核对事实", api: "全网搜索", why: "认证、关税这类事，以官方与权威来源为准。" },
      { t: "起草回复", api: "知乎直答", why: "把经验与事实放进草稿；拿不准的地方用【】标出来留给你。" },
      { t: "等你确认", api: null, why: "发给客户的邮件收不回来，发送键由你来按。" }
    ];
    var GENERIC_DRAFT = "Hello,\n\nThank you for your inquiry. 【演示模式没有内置这封询盘的草稿。连接知乎开放能力后，直答会根据询盘、经验和事实实时起草。】\n\nBest regards,\n【你的签名】";
    var DEMO_READ = [["演示模式", "连接知乎开放能力后，可以分析任意语言的询盘。现在请先试试上面的三封示例询盘。"]];
    root.innerHTML =
      '<div class="demo-head"><div><h3>询盘共驾 · 回复之前，先把功课做在前面</h3><p>一封海外买家的询盘，智能体分五步准备：读懂、查经验、核事实、起草，最后交给你确认。</p></div>' + modeBadge(live) + "</div>" +
      '<div class="chips" id="iPresets">' + INQ.map(function (p, i) { return '<button type="button" class="chip' + (i === 0 ? " active" : "") + '" data-id="' + p.id + '">' + esc(p.chip) + "</button>"; }).join("") + '<button type="button" class="chip" data-id="custom">粘贴自己的询盘</button></div>' +
      '<div class="copilot">' +
        '<div class="mock-page" id="iPage">' +
          '<div class="mp-top"><span class="mp-logo">收件箱</span><span class="mp-sub" id="iFrom"></span><span class="mp-perm">只读 · 不会发送邮件</span></div>' +
          '<div class="mp-body">' +
            '<div class="inq" id="iInq"><div class="inq-sub" id="iSubject"></div><pre id="iBody"></pre></div>' +
            '<textarea class="inq-edit" id="iEdit" hidden placeholder="把买家发来的询盘粘贴到这里，任何语言都可以"></textarea>' +
            '<div class="i-out" id="iOut"></div>' +
            '<div class="mp-note" id="iNote" hidden><h5>回复草稿<button type="button" class="mini-btn" id="iCopy" style="display:none;margin-left:auto">复制草稿</button></h5><div class="flags" id="iFlags"></div><div class="draft" id="iDraft"></div>' +
              '<div class="note-actions" id="iActions"><button type="button" class="mini-btn primary" id="iConfirm">确认，保存为待发送</button><button type="button" class="mini-btn" id="iEditBtn">我想改一改</button></div>' +
              '<div class="note-edit" id="iEditBox"><input id="iEditInput" placeholder="告诉智能体哪里需要修改，回车发送"></div></div>' +
          "</div>" +
          '<div class="hl-box" id="iHl"></div>' +
        "</div>" +
        '<aside class="tl"><div class="tl-task" id="iTask"></div><ol class="tl-list" id="iSteps"></ol>' +
          '<div class="tl-status" id="iStatus">准备开始…</div><button type="button" class="mini-btn primary" id="iFallback" style="display:none;margin-top:8px;width:100%">改用演示数据继续</button>' +
          '<div class="tl-controls"><button type="button" class="mini-btn" id="iPause">暂停</button><button type="button" class="mini-btn" id="iTake">接管</button><button type="button" class="mini-btn ghost" id="iRestart">重新开始</button></div></aside>' +
      "</div>" + drawerHtml();

    var page = q("#iPage", root), hl = q("#iHl", root), out = q("#iOut", root), note = q("#iNote", root), draftEl = q("#iDraft", root);
    var statusEl = q("#iStatus", root), modeEl = q(".demo-badge", root);
    var steps = [], run = 0, useLive = live, curText = "", curFeedback = "", curFacts = [], curP = INQ[0];

    STEPS.forEach(function (s, i) {
      var li = el('<li class="tl-step" data-i="' + i + '"><span class="tl-dot"></span><h5>' + (i + 1) + ". " + esc(s.t) + (s.api ? '<span class="tl-api">' + esc(s.api) + "</span>" : "") + '</h5><p class="why"><b>原因</b> · ' + esc(s.why) + "</p></li>");
      q("#iSteps", root).appendChild(li); steps.push(li);
    });
    qa(".tl-api", root).forEach(function (t) { t.title = live ? "实时调用知乎开放能力" : "连接后由知乎开放能力实时完成"; });

    function status(text, cls) { statusEl.textContent = text; statusEl.className = "tl-status " + (cls || ""); }
    function setStep(i, cls) {
      steps.forEach(function (s, j) { s.classList.toggle("active", j === i && cls === "active"); s.classList.toggle("done", j < i || (j === i && cls === "done")); s.classList.toggle("wait", j === i && cls === "wait"); });
    }
    function reset() {
      c.clear(); c.paused = false; c.manual = false; c.finished = false; c.gates.splice(0).forEach(function (r) { r(); }); c.answer("fallback", false);
      run++; useLive = live; curText = ""; curFeedback = ""; curFacts = [];
      hl.classList.remove("show"); out.innerHTML = ""; note.hidden = true; draftEl.innerHTML = ""; draftEl.className = "draft"; q("#iFlags", root).innerHTML = "";
      q("#iActions", root).classList.remove("show"); q("#iEditBox", root).classList.remove("show"); q("#iEditInput", root).value = ""; q("#iCopy", root).style.display = "none";
      q("#iFallback", root).style.display = "none";
      steps.forEach(function (s) { s.className = "tl-step"; });
      q("#iPause", root).textContent = "暂停"; q("#iTake", root).textContent = "接管";
      modeEl.className = "demo-badge " + (live ? "ok" : "warn"); modeEl.textContent = live ? "实时 · 知乎开放能力" : "演示数据";
      qa(".tl-api", root).forEach(function (t) { t.classList.toggle("off", !useLive); });
    }
    function showInquiry(p) {
      q("#iInq", root).hidden = false; q("#iEdit", root).hidden = true;
      q("#iFrom", root).textContent = p.from; q("#iSubject", root).textContent = p.subject; q("#iBody", root).textContent = p.body;
      q("#iTask", root).textContent = "任务：为这封询盘准备回复——先给我看草稿。";
    }
    function block(title, sub, cls) {
      var wrap = el('<div class="i-block ' + (cls || "") + '"><h5>' + esc(title) + "<small>" + esc(sub) + '</small></h5><div class="i-cards"></div></div>');
      out.appendChild(wrap); requestAnimationFrame(function () { wrap.classList.add("show"); });
      return wrap;
    }
    function cards(list, title, sub) {
      var wrap = block(title, sub);
      list.forEach(function (it) {
        q(".i-cards", wrap).appendChild(el('<div class="ev"><b class="ev-t">' + esc(clip(it.title, 44)) + "</b><p>" + esc(clip(it.text, 120)) + "</p>" + srcChip(c, it) + "</div>"));
      });
      return wrap;
    }
    function renderReads(reads) {
      var wrap = block("读懂了", "对方的在意与期待");
      reads.forEach(function (r) { q(".i-cards", wrap).appendChild(el('<div class="ev soft"><b class="ev-t">' + esc(r[0]) + "</b><p>" + esc(r[1]) + "</p></div>")); });
      if (curFacts.length) q(".i-cards", wrap).appendChild(el('<div class="ev soft kv"><b class="ev-t">询盘要点</b><p>' + curFacts.map(function (f) { return "<span><b>" + esc(f[0]) + "</b>" + esc(f[1]) + "</span>"; }).join("") + "</p></div>"));
    }
    function renderDraft(text) {
      curText = text;
      draftEl.innerHTML = esc(text).replace(/【[^】]*】/g, function (m) { return '<span class="flag">' + m + "</span>"; }).replace(/\n/g, "<br>");
      var flags = text.match(/【[^】]*】/g) || [];
      q("#iFlags", root).innerHTML = flags.length ? '<span class="flags-t">需要你确认 ' + flags.length + " 处：</span>" + flags.map(function (f) { return "<span>" + esc(f) + "</span>"; }).join("") : '<span class="flags-t">没有需要确认的占位，发送前仍建议通读一遍。</span>';
      q("#iCopy", root).style.display = "";
    }
    async function streamInto(target, messages, model) {
      target.classList.add("streaming");
      var first = true;
      var outp = await ZH.answer(messages, { model: model, onDelta: function (d) {
        if (!d.content) return;
        if (first) { target.textContent = ""; first = false; }
        target.textContent += d.content; chk(c);
      } });
      chk(c); target.classList.remove("streaming");
      if (!outp.content.trim()) throw emptyFail();
      return outp.content;
    }
    function sourcesText() {
      var exp = c.reg.filter(function (r) { return r.kind === "zhihu"; }).map(function (r) { return clip(r.title + "：" + r.text, 160); }).join("\n");
      var web = c.reg.filter(function (r) { return r.kind === "web"; }).map(function (r) { return clip(r.title + "：" + r.text, 160); }).join("\n");
      return { exp: exp, web: web };
    }

    async function stepRead() {
      box(hl, page, q("#iInq", root)); status("正在读懂这封询盘…");
      if (!useLive) { renderReads(curP.reads || DEMO_READ); return; }
      var wrap = block("读懂了", "知乎直答 · 实时", "partial");
      var target = el('<div class="ev soft stream">正在阅读…</div>'); q(".i-cards", wrap).appendChild(target);
      var facts = curFacts.map(function (f) { return f[0] + "：" + f[1]; }).join("；");
      await streamInto(target, [{ role: "system", content: SYS_READ }, { role: "user", content: curP.body + (facts ? "\n\n（已知的询盘要点：" + facts + "）" : "") }], "zhida-fast-1p5");
    }
    async function stepExp() {
      box(hl, page, out.lastElementChild); status("正在知乎上查同样市场的经验…");
      if (!useLive) { cards(curP.exp || [], "过来人的经验", "演示：整理自公开文章，点击可查看原文"); return; }
      var data = await ZH.searchZhihu(curP.expQ, 5); chk(c);
      var items = (data && data.Items || []).map(normZhihu);
      if (!items.length) throw emptyFail();
      cards(items, "过来人的经验", "知乎搜索 · " + curP.expQ);
    }
    async function stepFact() {
      box(hl, page, out.lastElementChild); status("正在全网核对认证与政策信息…");
      if (!useLive) { cards(curP.web || [], "事实核对", "演示：整理自公开文章，点击可查看原文"); return; }
      var data = await ZH.searchGlobal(curP.factQ, 5); chk(c);
      var items = (data && data.Items || []).map(normWeb);
      if (!items.length) throw emptyFail();
      cards(items, "事实核对", "全网搜索 · " + curP.factQ);
    }
    async function stepDraft() {
      box(hl, page, note); note.hidden = false; status("正在起草回复，拿不准的地方会标出来…");
      var target = q("#iDraft", root);
      if (!useLive) {
        target.textContent = ""; target.classList.add("streaming");
        var txt = curP.draft || GENERIC_DRAFT, i = 0;
        while (i < txt.length && c.alive) { i = Math.min(txt.length, i + 5); target.textContent = txt.slice(0, i); await c.wait(12); }
        chk(c); target.classList.remove("streaming"); renderDraft(txt); return;
      }
      var s = sourcesText();
      var text = await streamInto(target, [{ role: "system", content: SYS_DRAFT + (curFeedback ? "\n业务员的修改意见：" + curFeedback : "") }, { role: "user", content: "买家询盘：\n" + curP.body + "\n\n过来人的经验：\n" + (s.exp || "（无）") + "\n\n已核对的事实：\n" + (s.web || "（无）") }], "zhida-thinking-1p5");
      renderDraft(text);
    }
    async function stepWait() {
      box(hl, page, null); setStep(4, "wait"); q("#iActions", root).classList.add("show");
      status("草稿已就绪，等你确认。智能体不会直接发送。", "paused");
      modeEl.textContent = "等待你确认"; modeEl.className = "demo-badge warn";
    }
    var FLOW = [stepRead, stepExp, stepFact, stepDraft, stepWait];

    async function start(p) {
      reset(); var my = run; curP = p; curFacts = p.facts || [];
      showInquiry(p); status("准备开始…");
      await c.wait(350); chk(c); if (my !== run) return;
      for (var i = 0; i < FLOW.length; i++) {
        chk(c); if (my !== run) return;
        setStep(i, "active"); await c.gate(); chk(c); if (my !== run) return;
        try { await FLOW[i](); chk(c); }
        catch (e) {
          if (e === DEAD || my !== run) return;
          status(say(e), "manual"); hl.classList.remove("show"); note.hidden = true;
          var fb = q("#iFallback", root); fb.style.display = "block";
          var yes = await c.ask("fallback"); chk(c); if (my !== run) return;
          fb.style.display = "none";
          if (!yes) return;
          useLive = false; qa(".tl-api", root).forEach(function (t) { t.classList.add("off"); });
          modeEl.className = "demo-badge warn"; modeEl.textContent = "演示数据";
          qa(".partial", out).forEach(function (n) { n.remove(); });
          try { await FLOW[i](); } catch (e2) { if (e2 === DEAD) return; }
        }
        if (my !== run) return;
        setStep(i, "done");
      }
    }

    q("#iPresets", root).addEventListener("click", function (e) {
      var b = e.target.closest(".chip"); if (!b) return;
      qa("#iPresets .chip", root).forEach(function (x) { x.classList.remove("active"); }); b.classList.add("active");
      if (b.dataset.id === "custom") {
        reset(); q("#iInq", root).hidden = true; var ta = q("#iEdit", root); ta.hidden = false; ta.focus();
        q("#iTask", root).textContent = "任务：分析你粘贴的询盘，并准备回复草稿。";
        status(live ? "粘贴后点「分析这封询盘」开始。" : "演示模式只内置了三封示例询盘。连接知乎开放能力后，可以分析你粘贴的任何询盘。", "manual");
        out.appendChild(el('<div class="i-run"><button type="button" class="mini-btn primary" id="iAnalyze">分析这封询盘</button><span class="muted">只在本页处理，不会上传到任何服务器</span></div>'));
        q("#iAnalyze", root).addEventListener("click", function () {
          var t = ta.value.trim(); if (!t) { ta.focus(); return; }
          start({ id: "custom", from: "你粘贴的询盘", subject: clip(t.split("\n")[0], 60), body: t, expQ: "外贸 询盘 回复 客户沟通 经验", factQ: "import certification customs requirements international trade" });
        });
        return;
      }
      var p = INQ.filter(function (x) { return x.id === b.dataset.id; })[0]; if (p) start(p);
    });
    q("#iPause", root).addEventListener("click", function () {
      if (c.finished || c.manual) return;
      if (c.paused) { c.resume(); this.textContent = "暂停"; modeEl.textContent = useLive ? "实时 · 知乎开放能力" : "演示数据"; modeEl.className = "demo-badge " + (useLive ? "ok" : "warn"); status("好的，我从停下的地方继续。"); }
      else { c.paused = true; this.textContent = "继续"; modeEl.textContent = "已暂停"; modeEl.className = "demo-badge warn"; status("已暂停。正在进行的请求会完成，下一步等你指示。", "paused"); }
    });
    q("#iTake", root).addEventListener("click", function () {
      if (c.finished) return;
      if (c.manual) { c.manual = false; c.resume(); this.textContent = "接管"; status("好的，我从刚才停下的地方继续。"); }
      else { c.manual = true; c.paused = true; this.textContent = "让智能体继续"; hl.classList.remove("show"); modeEl.textContent = "手动模式"; modeEl.className = "demo-badge warn"; status("已切换为手动模式。你可以直接修改草稿，或换一封询盘。需要我接着做时，点「让智能体继续」。", "manual"); }
    });
    q("#iRestart", root).addEventListener("click", function () {
      var b = qa("#iPresets .chip.active", root)[0];
      if (b && b.dataset.id === "custom") { b.click(); return; }
      var p = b && INQ.filter(function (x) { return x.id === b.dataset.id; })[0]; if (p) start(p);
    });
    q("#iConfirm", root).addEventListener("click", function () {
      q("#iActions", root).classList.remove("show"); q("#iEditBox", root).classList.remove("show"); c.finished = true; setStep(4, "done");
      status("已保存为待发送，并复制到剪贴板（样例不会真的发邮件）。谢谢你认真看过每一个【】。", "finished");
      modeEl.textContent = "任务完成"; modeEl.className = "demo-badge ok";
      copyText(curText, q("#iCopy", root));
    });
    q("#iCopy", root).addEventListener("click", function () { copyText(curText, this); });
    q("#iEditBtn", root).addEventListener("click", function () { q("#iEditBox", root).classList.add("show"); q("#iEditInput", root).focus(); });
    q("#iEditInput", root).addEventListener("keydown", async function (e) {
      if (e.key !== "Enter" || !this.value.trim()) return;
      var v = this.value.trim(); this.value = "";
      q("#iEditBox", root).classList.remove("show"); q("#iActions", root).classList.remove("show"); q("#iFlags", root).innerHTML = "";
      var my = run;
      if (!useLive) {
        c.finished = true; setStep(4, "done"); status("收到修改意见：「" + v + "」。演示模式不会重新生成；连接知乎开放能力后，直答会按你的意见改写。", "finished");
        modeEl.textContent = "任务完成"; modeEl.className = "demo-badge ok"; return;
      }
      var prev = curText; curFeedback = v; status("收到，正在按你的意见重新起草…"); setStep(3, "active");
      try { await stepDraft(); chk(c); if (my !== run) return; setStep(3, "done"); await stepWait(); }
      catch (err) {
        if (err === DEAD || my !== run) return;
        status(say(err), "manual"); var fb = q("#iFallback", root); fb.style.display = "block";
        var yes = await c.ask("fallback"); fb.style.display = "none"; if (my !== run) return;
        renderDraft(prev); setStep(3, "done"); await stepWait();
        if (yes) status("已保留上一版草稿。可以再试一次，或直接在草稿上修改。", "paused");
      }
    });

    bindDrawer(c, root);
    start(INQ[0]);
    return function () { run++; c.destroy(); };
  }


  /* =====================================================================
   * 样例 B · 市场对照
   * ===================================================================*/
  var RISK = /风险|注意|坑|骗|合规|关税|认证|侵权|限制|禁止|税|延误|退货|投诉|封|查验|警惕|留神|当心|risk|compliance|tariff|certif|tax|ban|restrict|warning|avoid|caution|fraud|scam|counterfeit/i;
  var OPP = /机会|增长|潜力|趋势|需求|上升|空间|红利|利好|opportunit|growth|trend|demand|potential|expanding|rising/i;
  var EXP = /经验|亲历|实际|踩|试过|复盘|经历|实践|经历|experience|lesson|learned|practice/i;
  function classify(text) {
    var m = String(text || "").match(RISK); if (m) return { col: 1, why: m[0] };
    m = String(text || "").match(OPP); if (m) return { col: 0, why: m[0] };
    m = String(text || "").match(EXP); if (m) return { col: 2, why: m[0] };
    return { col: 2, why: "" };
  }
  var COLS = [["机会与共识", "值得留意的方向"], ["需要留意", "风险、合规与容易踩的坑"], ["过来人的经验", "真实经历与做法"]];
  var MKT = [
    {
      q: "新手做跨境电商，先从哪里开始？", zq: "跨境电商 新手 入行 选品 经验", gq: "cross-border ecommerce beginner start product selection compliance 2026",
      cols: [
        [{ text: "先小批量验证哪个品类有人买，再决定要不要压货。", src: WEB.cb1 }, { text: "优先选体积小、重量轻、售后简单的产品起步。", src: WEB.cb3 }],
        [{ text: "带电、液体、粉末、食品接触类目在多数国家有额外认证和运输限制。", src: WEB.cb1 }, { text: "带品牌图案、动漫形象的商品有侵权风险，新手尽量避开。", src: WEB.cb2 }],
        [{ text: "跨境选品是算四笔账：需求、毛利、体积重量、合规。", src: WEB.cb1 }, { text: "时差、重复问题、多平台消息割裂，是客服环节最常见的难题。", src: WEB.cs1 }]
      ],
      summary: "大家的方向比较一致：先小、先轻、先合规。选品更像算账而不是押注；把认证与侵权排查放在进货之前，能少走很多弯路。"
    },
    {
      q: "报价之后客户没下文，问题可能出在哪？", zq: "外贸 报价后 客户不回复 跟进 经验", gq: "export sales follow up no reply after quotation buyer silence reasons",
      cols: [
        [{ text: "先判断客户类型再决定怎么回：贸易商看价格与起订量，项目采购看交期与认证。", src: WEB.inquiry1 }, { text: "给信息 + 提问题，让客户有话回你。", src: WEB.inquiry2 }],
        [{ text: "已读不回不一定没兴趣，多半是在比价或内部还没决定；别只写“Any update?”。", src: WEB.follow }, { text: "一上来就报最低价，后面就没有谈的空间。", src: WEB.inquiry1 }],
        [{ text: "回答挤牙膏、虚假承诺、出问题瞒报，是采购最反感的三类行为。", src: WEB.buyer }]
      ],
      summary: "没下文往往不是价格问题，而是回复没有带来新信息。先弄清客户是谁、在意什么，每次跟进都带一点有价值的内容，比反复催单更有效。"
    },
    {
      q: "交期没把握，该怎么跟客户说？", zq: "外贸 交期 延误 客户 沟通 经验", gq: "export lead time delay communication customer trust best practice",
      cols: [
        [{ text: "固定时间报进度，催货的本质是信息不对称。", src: WEB.delivery1 }, { text: "提前 3–7 天预警并给出方案，而不是事后解释。", src: WEB.delivery2 }],
        [{ text: "“我尽量”“应该没问题”这类话，在客户耳朵里等于不确定。", src: WEB.delivery1 }, { text: "只解释原因、不给新日期，客户只会更着急。", src: WEB.delivery2 }],
        [{ text: "交期要留出机动时间，并提前说明这是预估；订单确认后再给准确时间。", src: WEB.delay }]
      ],
      summary: "共识是“给确定性”：精确的日期、固定节奏的进度更新、出问题时先给新日期再讲原因。话说得太满，失信一次代价很大。"
    },
    {
      q: "粤港澳大湾区双城生活，是什么体验？", zq: "粤港澳大湾区 双城 生活 通勤 体验", gq: "Greater Bay Area cross-border commute talents policy 2026",
      cols: [[], [], []],
      summary: "演示模式没有内置这个主题的内容。连接知乎开放能力后，这里会并排呈现知乎上的双城经历与全网的政策信息。"
    }
  ];

  function renderMarket(root) {
    var c = makeCtx(), live = c.live;
    root.innerHTML =
      '<div class="demo-head"><div><h3>市场对照 · 进入新市场前，先听有经验的人怎么说</h3><p>智能体同时检索知乎上的从业者经验与全网来源，把不同声音并排整理；每一条都能回到原文。</p></div>' + modeBadge(live) + "</div>" +
      '<div class="chips" id="mPresets">' + MKT.map(function (m, i) { return '<button type="button" class="chip' + (i === 0 ? " active" : "") + '" data-i="' + i + '">' + esc(m.q) + "</button>"; }).join("") + "</div>" +
      '<div class="ask-row"><input id="mAsk" type="text" maxlength="50" placeholder="也可以输入你想了解的市场或问题…" aria-label="输入问题"><button type="button" class="btn btn-primary" id="mRun">开始检索</button></div>' +
      '<div class="tabsim" id="mTabs"></div>' +
      '<div class="progress-line"><span id="mProg">准备就绪</span><span class="bar"><i id="mBar"></i></span></div>' +
      '<div class="board" id="mBoard"></div>' +
      '<div class="board-summary" id="mSummary"></div>' + drawerHtml();
    var tabsEl = q("#mTabs", root), board = q("#mBoard", root), prog = q("#mProg", root), bar = q("#mBar", root), sum = q("#mSummary", root);
    var run = 0, useLive = live, items = [], cur = null;

    function tab(title, sub) {
      var t = el('<div class="simtab"><span class="sdot"></span><span class="stitle">' + esc(title) + "</span><span class=\"sstate\">" + esc(sub) + "</span></div>");
      tabsEl.appendChild(t); requestAnimationFrame(function () { t.classList.add("show"); }); return t;
    }
    function tstate(t, state, text) { t.classList.remove("reading", "done", "fail"); if (state) t.classList.add(state); q(".sstate", t).textContent = text; }
    function note(text, btn) {
      var n = el('<div class="board-note"><span>' + esc(text) + "</span>" + (btn ? '<button type="button" class="mini-btn primary" id="mFallback">改用演示数据</button>' : "") + "</div>");
      board.appendChild(n); return n;
    }
    function renderBoard(cols, meta) {
      cols.forEach(function (list, ci) {
        var col = el('<div class="board-col"><h4>' + esc(COLS[ci][0]) + '</h4><p class="bc-sub">' + esc(COLS[ci][1]) + (meta ? " · " + list.length + " 条" : "") + "</p></div>");
        list.forEach(function (it) {
          var card = el('<div class="ev">' + (it.title && !it.hideTitle ? '<b class="ev-t">' + esc(clip(it.title, 44)) + "</b>" : "") + "<p>" + esc(clip(it.text, 130)) + "</p>" + (it.why ? '<span class="why-tag">命中「' + esc(it.why) + "」</span>" : "") + srcChip(c, it) + "</div>");
          col.appendChild(card);
        });
        if (!list.length) col.appendChild(el('<div class="ev soft"><p>这一栏暂时没有内容。</p></div>'));
        board.appendChild(col); requestAnimationFrame(function () { col.classList.add("show"); });
      });
    }
    function renderSummary(text) { sum.innerHTML = text; sum.classList.add("show"); }

    async function start(p, my) {
      run++; my = run; c.clear(); useLive = live; cur = p; items = [];
      tabsEl.innerHTML = ""; board.innerHTML = ""; sum.classList.remove("show"); sum.innerHTML = ""; bar.style.width = "0%"; q("#drawer", root).classList.remove("show");
      if (useLive) {
        var tz = tab("知乎搜索 · " + clip(p.zq, 18), "读取中…"), tg = tab("全网搜索 · " + clip(p.gq, 18), "读取中…"), ta = tab("知乎直答 · 综述", "等待");
        tz.classList.add("reading"); tg.classList.add("reading");
        prog.textContent = "正在同时检索知乎与全网…";
        var res = await Promise.all([ZH.searchZhihu(p.zq, 10).then(function (d) { return (d && d.Items || []).map(normZhihu); }, function (e) { return { error: e }; }), ZH.searchGlobal(p.gq, 10).then(function (d) { return (d && d.Items || []).map(normWeb); }, function (e) { return { error: e }; })]);
        chk(c); if (my !== run) return;
        var zr = res[0], gr = res[1];
        if (zr.error) { tstate(tz, "fail", "未成功"); } else { tstate(tz, "done", "已摘录 " + zr.length + " 条"); items = items.concat(zr); }
        if (gr.error) { tstate(tg, "fail", "未成功"); } else { tstate(tg, "done", "已摘录 " + gr.length + " 条"); items = items.concat(gr); }
        if (zr.error && gr.error) { prog.textContent = "检索没有完成"; note(say(zr.error), true); c.answer("fallback", false); var yes = await c.ask("fallback"); chk(c); if (!yes || my !== run) return; return start(p, my); }
        else if (zr.error || gr.error) note((zr.error ? "知乎搜索" : "全网搜索") + "：" + say(zr.error || gr.error) + " 已用另一类来源继续。");
        bar.style.width = "60%"; prog.textContent = "已摘录 " + items.length + " 条来源，正在整理…";
        if (!items.length) { prog.textContent = "没有找到内容"; note("这次没有找到相关内容，换个说法试试。", true); c.answer("fallback", false); var y2 = await c.ask("fallback"); if (y2 && my === run) return start(p); return; }
        var cols = [[], [], []];
        items.forEach(function (it) { var k = classify(it.title + " " + it.text); it.why = k.why; cols[k.col].push(it); });
        await c.wait(250); chk(c);
        renderBoard(cols, true);
        bar.style.width = "80%"; prog.textContent = "正在请直答写一段综述…"; tstate(ta, "", "撰写中…"); ta.classList.add("reading");
        var target = el('<div class="ans-stream" id="mAns">正在阅读来源…</div>'); sum.appendChild(target); sum.classList.add("show");
        var first = true;
        try {
          await ZH.answer([{ role: "system", content: "你是出海从业者的研究助理。只依据给出的来源，用中文写一段不超过 180 字的综述：先说共识，再说需要留意的地方；来源不足时如实说明，不要补充来源之外的信息，不要列出链接。" }, { role: "user", content: "问题：" + p.q + "\n\n来源：\n" + items.slice(0, 12).map(function (it, i) { return "[" + (i + 1) + "] " + clip(it.title + "：" + it.text, 150); }).join("\n") }], { model: "zhida-fast-1p5", onDelta: function (d) { if (!d.content) return; if (first) { target.textContent = ""; first = false; } target.textContent += d.content; } });
          chk(c); if (my !== run) return;
          if (first) { target.textContent = "这次直答没有返回内容。"; }
          var foot = el('<div class="board-foot">' + items.filter(function (i) { return i.kind === "zhihu"; }).length + " 条知乎内容 · " + items.filter(function (i) { return i.kind === "web"; }).length + ' 条全网来源 · 按关键词粗略归类，点开卡片可回到原文自行判断</div>');
          sum.appendChild(foot);
          tstate(ta, "done", "已完成"); bar.style.width = "100%"; prog.textContent = "整理完成 · " + items.length + " 条来源可回溯";
        } catch (e) {
          if (e === DEAD || my !== run) return;
          tstate(ta, "fail", "未成功"); target.textContent = say(e); bar.style.width = "100%"; prog.textContent = "来源已整理，综述没有完成";
        }
        return;
      }
      /* ---- 演示模式 ---- */
      var sources = []; p.cols.forEach(function (l) { l.forEach(function (x) { if (sources.indexOf(x.src) < 0) sources.push(x.src); }); });
      var tabs = [tab("知乎搜索 · " + clip(p.zq, 18), "等待"), tab("全网搜索 · " + clip(p.gq, 18), "等待"), tab("知乎直答 · 综述", "等待")];
      prog.textContent = "正在同时检索知乎与全网…";
      tabs.slice(0, 2).forEach(function (t, i) {
        tstate(t, "reading", "读取中…"); t.classList.add("reading");
        c.later(function () { tstate(t, "done", "已摘录 " + (sources.length || 2) + " 条"); bar.style.width = (50 * (i + 1)) + "%"; prog.textContent = "已摘录 " + (sources.length || 2) + " 个页面"; }, 700 + i * 500);
      });
      await c.wait(2000); chk(c); if (my !== run) return;
      var cols = p.cols.map(function (l) { return l.map(function (x) { return Object.assign({}, x.src, { text: x.text, hideTitle: true }); }); });
      renderBoard(cols, false);
      tstate(tabs[2], "", "撰写中…"); tabs[2].classList.add("reading"); prog.textContent = "正在请直答写一段综述…";
      await c.wait(900); chk(c); if (my !== run) return;
      tstate(tabs[2], "done", "已完成"); bar.style.width = "100%"; prog.textContent = "整理完成";
      renderSummary("<strong>综述</strong> · " + esc(p.summary));
    }
    q("#mPresets", root).addEventListener("click", function (e) {
      var b = e.target.closest(".chip"); if (!b) return;
      qa("#mPresets .chip", root).forEach(function (x) { x.classList.remove("active"); }); b.classList.add("active"); q("#mAsk", root).value = "";
      start(MKT[+b.dataset.i]);
    });
    function runAsk() {
      var v = q("#mAsk", root).value.trim(); if (!v) { q("#mAsk", root).focus(); return; }
      qa("#mPresets .chip", root).forEach(function (x) { x.classList.remove("active"); });
      start({ q: v, zq: v, gq: v, cols: [[], [], []], summary: "演示模式没有内置这个问题的内容。连接知乎开放能力后，这里会并排呈现知乎上的讨论与全网来源。" });
    }
    q("#mRun", root).addEventListener("click", runAsk);
    q("#mAsk", root).addEventListener("keydown", function (e) { if (e.key === "Enter") runAsk(); });
    root.addEventListener("click", function (e) { if (e.target.closest("#mFallback")) { live = false; useLive = false; c.answer("fallback", true); } });
    bindDrawer(c, root);
    start(MKT[0]);
    return function () { run++; c.destroy(); };
  }

  /* =====================================================================
   * 样例 C · 热榜雷达
   * ===================================================================*/
  var HOT_DEMO = [
    { t: "宠物经济", s: "讨论：独居青年养宠物增多，智能喂食、饮水设备受到关注。", rel: "宠物用品是跨境电商里需求常年稳定的品类，复购率高、售后相对简单。", picks: ["独居青年与宠物智能用品", "宠物饮水机的海外认证要求"], qs: [["养猫的话，智能饮水机真的有必要吗？", "演示问题"], ["宠物用品出海，哪些认证是必须的？", "演示问题"], ["新手做宠物用品，从哪个市场开始？", "演示问题"]] },
    { t: "露营热", s: "讨论：城市周边露营持续升温，轻量化装备更受欢迎。", rel: "露营装备轻小、单价适中，适合新手起步；季节性强，要提前备货。", picks: ["轻量化露营装备的选品思路", "露营用品的淡旺季备货"], qs: [["第一次露营，最不该省的是哪件装备？", "演示问题"], ["露营用品出口欧美需要注意什么？", "演示问题"]] },
    { t: "新能源车", s: "讨论：国产新能源车加速驶向海外，充电与售后是话题焦点。", rel: "整车之外，车载配件、充电桩周边的出海需求同步上升，但认证门槛较高。", picks: ["车载配件出海的认证清单", "充电桩周边产品的机会"], qs: [["新能源车出海，带动了哪些配件需求？", "演示问题"]] },
    { t: "夏季高温", s: "讨论：多地迎来高温，风扇、移动电源、防晒用品搜索量上升。", rel: "天气是最直接的选品信号；带电产品要提前确认各市场的认证与运输要求。", picks: ["高温带动的品类与备货节奏", "移动电源出口的运输要求"], qs: [["移动电源出口，空运和海运各有什么要求？", "演示问题"]] },
    { t: "小语种学习", s: "讨论：越来越多从业者开始学西班牙语、阿拉伯语。", rel: "语言是出海服务里被低估的一环：小语种客服与内容本地化需求明显。", picks: ["小语种客服的搭建思路", "内容本地化不只是翻译"], qs: [["做外贸，学哪门小语种回报最高？", "演示问题"]] },
    { t: "直播带货", s: "讨论：直播电商在东南亚、拉美快速兴起。", rel: "海外直播的节奏、话术与国内差异很大，本地化主播是关键。", picks: ["海外直播电商的本地化难点", "拉美市场的直播生态"], qs: [["在东南亚做直播电商，和国内有什么不同？", "演示问题"]] }
  ];
  function renderRadar(root) {
    var c = makeCtx(), live = c.live;
    root.innerHTML =
      '<div class="demo-head"><div><h3>热榜雷达 · 今天大家在聊什么，和出海有什么关系</h3><p>知乎热榜告诉你话题正在哪里发生；点开一个话题，智能体会说明它与出海的关联，并找到值得回答的问题。</p></div>' + modeBadge(live) + "</div>" +
      '<div class="map-wrap">' +
        '<div class="topic-map" id="rMap"><div class="map-loading" id="rLoad">正在读取知乎热榜…</div></div>' +
        '<aside class="topic-side"><h4 id="rTitle">选一个话题</h4><p class="ts-sub" id="rSub">气泡越大，排名越靠前</p>' +
          '<div class="ts-empty" id="rEmpty">点击左侧任意话题，看看它和出海有什么关系。</div>' +
          '<div id="rInfo"></div><div class="ans-stream" id="rAns" hidden></div><div id="rQs"></div>' +
          '<button type="button" class="mini-btn primary" id="rGo" style="display:none">和出海有什么关系？ →</button>' +
          '<div class="r-more" id="rMore"></div>' +
        "</aside>" +
      "</div>";
    var map = q("#rMap", root), list = [], current = null, run = 0;

    function pos(i, n) {
      if (i === 0) return { x: 50, y: 47 };
      var ring = i <= 5 ? 1 : 2, k = ring === 1 ? i - 1 : i - 6, cnt = ring === 1 ? 5 : Math.max(1, n - 6);
      var a = -Math.PI / 2 + k * (Math.PI * 2 / cnt) + (ring === 2 ? 0.5 : 0), r = ring === 1 ? 26 : 41;
      return { x: 50 + Math.cos(a) * r, y: 47 + Math.sin(a) * r * 0.9 };
    }
    function palette(i) { return ["linear-gradient(135deg,#ff9a7e,#ff6b4a)", "linear-gradient(135deg,#7aa2ff,#4f7df5)", "linear-gradient(135deg,#4fd9b4,#1fae87)", "linear-gradient(135deg,#ffd07a,#f0a62b)", "linear-gradient(135deg,#c9a4ff,#9b7bff)", "linear-gradient(135deg,#8ad6ff,#3aa6e0)"][i % 6]; }
    function draw(items) {
      list = items; map.innerHTML = "";
      var top = items.slice(0, 12), n = top.length;
      top.forEach(function (it, i) {
        var p = pos(i, n), size = Math.max(58, 108 - i * 5);
        var b = el('<button type="button" class="bubble" style="width:' + Math.round(size * 1.4) + "px;height:" + size + "px;left:" + p.x + "%;top:" + p.y + "%;background:" + palette(i) + '" title="' + esc(it.t) + '"><span>' + esc(clip(it.t, 11)) + "</span><small>第 " + (it.rank) + " 位</small></button>");
        map.appendChild(b);
        c.later(function () { b.classList.add("show"); }, 60 + i * 70);
        b.addEventListener("click", function () { qa(".bubble", map).forEach(function (x) { x.classList.remove("active"); }); b.classList.add("active"); select(it); });
      });
      var more = q("#rMore", root); more.innerHTML = "";
      if (items.length > 12) {
        more.innerHTML = "<h5>更多热榜</h5>" + items.slice(12).map(function (it, k) {
          return '<button type="button" class="r-item" data-k="' + (k + 12) + '"><b>' + (it.rank) + "</b><span>" + esc(clip(it.t, 30)) + "</span></button>";
        }).join("");
        more.onclick = function (e) { var b = e.target.closest(".r-item"); if (b) select(items[+b.dataset.k]); };
      }
    }
    function select(it) {
      current = it;
      q("#rTitle", root).textContent = it.t; q("#rSub", root).textContent = "知乎热榜第 " + it.rank + " 位" + (it.url ? "" : "（演示话题）");
      q("#rEmpty", root).style.display = "none";
      q("#rInfo", root).innerHTML = "<p class='r-sum'>" + esc(it.s || "这个话题还没有摘要。") + "</p>" + (it.url ? '<a class="r-link" href="' + esc(it.url) + '" target="_blank" rel="noopener">在知乎查看原帖 ↗</a>' : "");
      var ans = q("#rAns", root); ans.hidden = true; ans.textContent = ""; q("#rQs", root).innerHTML = "";
      q("#rGo", root).style.display = "block";
    }
    async function relate() {
      if (!current) return;
      var it = current, my = ++run;
      var ans = q("#rAns", root), btn = q("#rGo", root); btn.disabled = true;
      ans.hidden = false; ans.textContent = "正在请直答分析…"; ans.classList.add("streaming");
      var first = true, text = "";
      try {
        if (live) {
          await ZH.answer([{ role: "system", content: "你是跨境电商与外贸从业者的内容顾问。根据给出的话题，用中文回答：1) 这个话题与出海业务（选品、营销、内容、物流、合规）有什么关联，关联较弱时请如实说明；2) 给出 2 个可以借势的内容选题，单独成行，格式为“选题：xxx；yyy”。总共不超过 160 字，不要编造事实。" }, { role: "user", content: "话题：" + it.t + "\n摘要：" + (it.s || "（无）") }], { model: "zhida-fast-1p5", onDelta: function (d) { if (!d.content) return; if (first) { ans.textContent = ""; first = false; } text += d.content; ans.textContent = text; } });
          chk(c); if (my !== run) return;
          if (first) { ans.textContent = "这次直答没有返回内容。"; btn.disabled = false; return; }
          ans.classList.remove("streaming");
          var picks = parsePicks(text);
          q("#rQs", root).innerHTML = '<h5 class="r-h5">值得回答的问题 <small>问题发现 · 实时</small></h5><div class="r-qs">正在寻找…</div>';
          try {
            var d = await ZH.questions(picks[0], 6); chk(c); if (my !== run) return;
            var qs = (d && d.Items || []);
            q(".r-qs", root).innerHTML = qs.length ? qs.map(function (x) { return '<a class="disc" href="' + esc(x.Url) + '" target="_blank" rel="noopener"><b>' + esc(clip(x.Title, 40)) + "</b><span>去知乎回答 ↗</span></a>"; }).join("") : "<p class='muted'>暂时没有找到相关问题。</p>";
          } catch (e) { if (e !== DEAD && my === run) q(".r-qs", root).textContent = say(e); }
        } else {
          for (var i = 1; i <= it.rel.length && c.alive; i += 3) { ans.textContent = it.rel.slice(0, i); await c.wait(16); }
          chk(c); if (my !== run) return; ans.textContent = it.rel; ans.classList.remove("streaming");
          q("#rQs", root).innerHTML = '<h5 class="r-h5">值得回答的问题 <small>演示问题</small></h5><div class="r-qs">' + it.qs.map(function (x) { return '<div class="disc"><b>' + esc(x[0]) + "</b><span>" + esc(x[1]) + "</span></div>"; }).join("") + "</div>";
        }
      } catch (e) { if (e === DEAD || my !== run) return; ans.classList.remove("streaming"); ans.textContent = say(e); }
      btn.disabled = false;
    }
    function parsePicks(text) {
      var line = String(text).split("\n").filter(function (l) { return l.indexOf("选题") >= 0; }).pop() || "";
      var arr = line.replace(/^.*?选题[:：]?/, "").split(/[；;、,，]|\d+[.、)]/).map(function (s) { return s.trim().replace(/^\d+/, "").trim(); }).filter(Boolean);
      return arr.length ? arr : [current.t];
    }
    q("#rGo", root).addEventListener("click", relate);
    (async function () {
      if (!live) { await c.wait(300); chk(c); draw(HOT_DEMO.map(function (t, i) { return { t: t.t, s: t.s, rel: t.rel, picks: t.picks, qs: t.qs, rank: i + 1 }; })); return; }
      try {
        var d = await ZH.hot(30); chk(c);
        var items = (d && d.Items || []).map(function (x, i) { return { t: x.Title || "（无标题）", s: x.Summary || "", url: x.Url, rank: i + 1 }; });
        if (!items.length) { q("#rLoad", root).innerHTML = "热榜暂时没有返回内容。<button type=\"button\" class=\"mini-btn\" id=\"rDemo\">用演示话题体验</button>"; return; }
        draw(items);
      } catch (e) {
        if (e === DEAD) return;
        q("#rLoad", root).innerHTML = "<span>" + esc(say(e)) + "</span><button type=\"button\" class=\"mini-btn primary\" id=\"rDemo\">用演示话题体验</button>";
      }
      var b = q("#rDemo", root); if (b) b.addEventListener("click", function () { live = false; q(".demo-badge", root).className = "demo-badge warn"; q(".demo-badge", root).textContent = "演示数据"; draw(HOT_DEMO.map(function (t, i) { return { t: t.t, s: t.s, rel: t.rel, picks: t.picks, qs: t.qs, rank: i + 1 }; })); });
    })();
    return function () { run++; c.destroy(); };
  }

  /* =====================================================================
   * 样例 D · 语境沟通
   * ===================================================================*/
  var MSGS = [
    { id: "us", chip: "美国 · 英语", who: "Amanda · 买家", text: "Hi there! Quick question — do you offer <m data-k=\"net\">Net 30</m> terms on <m data-k=\"first\">first orders</m>? Also, could you ship <m data-k=\"ddp\">DDP</m> to our warehouse in New Jersey? Thanks!",
      terms: [["net", "Net 30", "30 天账期", "收货后 30 天内付款。首单就问账期，说明对方在意资金流。"], ["first", "first orders", "首单", "首单通常需要先建立信任，可以给出阶梯方案。"], ["ddp", "DDP", "完税后交货", "卖方承担关税并把货送到门；报价前先算清到门成本。"]],
      expect: "想知道能不能减轻前期资金压力，并把到门成本一次说清。",
      reply: ["Hi Amanda, thanks for reaching out! For first orders we usually ask for a 50% deposit and the balance before shipment; Net 30 opens from the third order. Yes, we can ship DDP to New Jersey — I'll send you a quote with the delivered price today.", "Dear Amanda, thank you for your inquiry. Our standard terms for first orders are a 50% deposit with the balance payable prior to shipment; Net 30 terms are available from the third order onwards. We are able to ship DDP to your New Jersey warehouse and will send a delivered-price quotation today."] },
    { id: "mx", chip: "墨西哥 · 西班牙语", who: "Carlos · 买家", text: "Hola, ¿el precio incluye los <m data-k=\"tax\">impuestos de importación</m>? ¿Cuánto <m data-k=\"ship\">tarda el envío</m> a México? Gracias.",
      terms: [["tax", "impuestos de importación", "进口税", "对方先问税，说明到门总价比单价更重要。"], ["ship", "tarda el envío", "运输要多久", "礼貌、直接；给出区间并说明影响因素即可。"]],
      expect: "想知道到手总价和时效，语气礼貌而直接。",
      reply: ["Hola Carlos, gracias por tu mensaje. El precio no incluye los impuestos de importación, pero podemos cotizar con envío DDP para que no tengas que hacer trámites. El envío tarda de 12 a 15 días hábiles. Te envío la cotización hoy mismo.", "Estimado Carlos, gracias por su mensaje. El precio no incluye los impuestos de importación; con gusto preparamos una cotización DDP. El plazo de envío es de 12 a 15 días hábiles. Le enviaremos la cotización hoy."] },
    { id: "de", chip: "德国 · 德语", who: "Frau Keller · 项目采购", text: "Können Sie uns ein <m data-k=\"bind\">verbindliches Lieferdatum</m> bestätigen? Wir planen mit einem <m data-k=\"fix\">festen Termin</m>.",
      terms: [["bind", "verbindliches Lieferdatum", "有约束力的交货日期", "需要精确到日、可以写进合同的承诺，不要用“大约”。"], ["fix", "festen Termin", "固定节点", "日期连着项目排期，延误的代价由对方承担。"]],
      expect: "要一个能写进项目计划的确定日期。",
      reply: ["Hallo Frau Keller, danke für Ihre Anfrage. Wir können den Versand am 【Datum】 bestätigen und schicken Ihnen heute die Auftragsbestätigung mit dem verbindlichen Lieferdatum.", "Sehr geehrte Frau Keller, vielen Dank für Ihre Anfrage. Hiermit bestätigen wir den Versand zum 【Datum】. Die Auftragsbestätigung mit dem verbindlichen Lieferdatum erhalten Sie noch heute."] }
  ];
  var SYS_CTX = "你是跨境电商卖家的沟通助理。阅读一段海外买家的消息，严格按下面的格式用中文输出，不要输出其他内容：\n【概览】一句话说明对方在说什么、语气如何\n【词语】原文词语 | 含义 | 语境提示（每行一条，最多 4 条；只列对方语言里的关键词语）\n【期待】对方希望得到什么\n【回复】用对方的语言写一段简洁、友好的回复；不确定的信息写成【请确认：…】";
  function renderContext(root) {
    var c = makeCtx(), live = c.live, sel = 0, tone = 0, run = 0;
    root.innerHTML =
      '<div class="demo-head"><div><h3>语境沟通 · 读懂术语、语气，和对方没说出口的期待</h3><p>语言只是第一步。智能体把术语、语境和回复草稿一起准备好，发送前再由你过目。</p></div>' + modeBadge(live) + "</div>" +
      '<div class="ctx-actions"><span class="chips" id="xChips">' + MSGS.map(function (m, i) { return '<button type="button" class="chip' + (i === 0 && !live ? " active" : "") + '" data-i="' + i + '">' + esc(m.chip) + "</button>"; }).join("") + "</span>" +
        '<button type="button" class="mini-btn" id="xTone" style="margin-left:auto">语气：亲切</button></div>' +
      '<div class="ctx">' +
        '<div class="ctx-col"><h4>原文 · 买家消息</h4><div id="xMsgs"></div>' +
          '<textarea class="ctx-paste" id="xPaste" placeholder="粘贴一段外文消息（买家的邮件、聊天、评论），任何语言都可以"></textarea>' +
          '<div class="ctx-run"><button type="button" class="mini-btn primary" id="xRun">请智能体读一读</button><span class="muted">只在本页处理</span></div></div>' +
        '<div class="ctx-col"><h4>智能体整理 · 中文</h4>' +
          '<div class="ctx-panel"><h5>一句话概览</h5><p id="xOver">选一条消息，或粘贴一段新的。</p></div>' +
          '<div class="ctx-panel"><h5>术语与语境 <small class="muted">把鼠标放到词语上，原文会同步高亮</small></h5><div id="xTerms"><p class="muted">连接后由直答实时标注。</p></div></div>' +
          '<div class="ctx-panel"><h5>对方的期待</h5><p id="xExpect"></p></div>' +
          '<div class="ctx-panel"><h5>回复草稿 <button type="button" class="mini-btn" id="xCopy" style="margin-left:auto">复制</button></h5><div class="reply-box" id="xReply">阅读后，草稿会出现在这里。</div></div>' +
        "</div>" +
      "</div>";
    var msgsEl = q("#xMsgs", root), over = q("#xOver", root), termsEl = q("#xTerms", root), expectEl = q("#xExpect", root), replyEl = q("#xReply", root);

    function renderMsgs() {
      msgsEl.innerHTML = "";
      MSGS.forEach(function (m, i) {
        var d = el('<div class="review' + (i === sel ? " active" : "") + '" data-i="' + i + '"><div class="r-meta"><span><b>' + esc(m.who) + "</b></span></div>" + m.text.replace(/<m /g, "<mark ") + "</div>");
        msgsEl.appendChild(d);
        d.addEventListener("click", function () { sel = i; qa("#xChips .chip", root).forEach(function (x, k) { x.classList.toggle("active", k === i); }); renderMsgs(); renderPanel(); });
      });
      qa("#xChips .chip", root).forEach(function (x, k) { x.classList.toggle("active", k === sel); });
    }
    function mark(k, on) { qa('mark[data-k="' + k + '"]', msgsEl).forEach(function (m) { m.classList.toggle("hl", on); }); }
    function renderPanel() {
      var m = MSGS[sel];
      over.textContent = m.overview || ({ us: "对方在问首单能不能用账期、能不能 DDP 到门，语气轻松友好。", mx: "对方在问价格是否含进口税、运到墨西哥要多久，礼貌而直接。", de: "对方在确认一个有约束力的交货日期，语气正式，连着项目排期。" }[m.id]);
      termsEl.innerHTML = m.terms.map(function (t) { return '<div class="term" data-k="' + t[0] + '"><b>' + esc(t[1]) + "</b><span>" + esc(t[2]) + "</span><small>" + esc(t[3]) + "</small></div>"; }).join("");
      qa(".term", termsEl).forEach(function (row) {
        row.addEventListener("mouseenter", function () { mark(row.dataset.k, true); });
        row.addEventListener("mouseleave", function () { mark(row.dataset.k, false); });
      });
      expectEl.textContent = m.expect;
      replyEl.textContent = m.reply[tone];
      replyEl.classList.remove("streaming");
    }
    function liveLayout(on) {
      qa("#xChips .chip", root).forEach(function (x) { x.style.display = on ? "none" : ""; });
      q("#xTone", root).style.display = on ? "none" : "";
      qa(".review", msgsEl).forEach(function (d) { d.style.display = on ? "none" : ""; });
      var ta = q("#xPaste", root); ta.style.display = on ? "" : "none"; q(".ctx-run", root).style.display = on ? "" : "none";
      if (on && !ta.value) ta.value = MSGS[1].text.replace(/<\/?m[^>]*>/g, "");
    }
    function parseCtx(text) {
      var sec = {}, key = null;
      String(text).split("\n").forEach(function (line) {
        var m = line.match(/^【(.+?)】\s*(.*)$/);
        if (m) { key = m[1]; sec[key] = m[2]; } else if (key) sec[key] += "\n" + line;
      });
      return sec;
    }
    function renderParsed(sec, raw, src) {
      var pick = function (re) { var k = Object.keys(sec).filter(function (x) { return re.test(x); })[0]; return k ? sec[k].trim() : ""; };
      var overview = pick(/概览|概要|总览/), terms = pick(/词语|术语|关键/), expect = pick(/期待|期望|需求/), reply = pick(/回复|草稿/);
      if (!overview && !reply) { over.textContent = "这次直答没有按约定格式返回，下面是原始内容："; termsEl.innerHTML = ""; expectEl.textContent = ""; replyEl.textContent = raw; return; }
      over.textContent = overview || "（直答没有给出概览）";
      var rows = terms.split("\n").map(function (l) { return l.split(/[|｜]/).map(function (s) { return s.trim().replace(/^[-•\d.、)\s]+/, ""); }); }).filter(function (r) { return r.length >= 2 && r[0]; }).slice(0, 4);
      if (rows.length) {
        var html = msgsEl.innerHTML;
        rows.forEach(function (r, i) { var k = "k" + i; try { html = html.replace(new RegExp("(" + r[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "i"), '<mark data-k="' + k + '">$1</mark>'); } catch (e) { /* 忽略 */ } });
        msgsEl.innerHTML = html;
        termsEl.innerHTML = rows.map(function (r, i) { return '<div class="term" data-k="k' + i + '"><b>' + esc(r[0]) + "</b><span>" + esc(r[1]) + "</span><small>" + esc(r.slice(2).join(" · ")) + "</small></div>"; }).join("");
        qa(".term", termsEl).forEach(function (row) {
          row.addEventListener("mouseenter", function () { qa('mark[data-k="' + row.dataset.k + '"]', msgsEl).forEach(function (m) { m.classList.add("hl"); }); });
          row.addEventListener("mouseleave", function () { qa("mark.hl", msgsEl).forEach(function (m) { m.classList.remove("hl"); }); });
        });
      } else termsEl.innerHTML = "<p class='muted'>没有标注词语。</p>";
      expectEl.textContent = expect || "（直答没有单独说明）";
      replyEl.textContent = reply;
      replyEl.innerHTML = esc(reply).replace(/【[^】]*】/g, function (m) { return '<span class="flag">' + m + "</span>"; });
    }
    async function analyze() {
      var t = q("#xPaste", root).value.trim(); if (!t) { q("#xPaste", root).focus(); return; }
      var my = ++run;
      msgsEl.innerHTML = '<div class="review active"><div class="r-meta"><span><b>你粘贴的消息</b></span></div>' + esc(t) + "</div>";
      over.textContent = "正在阅读…"; termsEl.innerHTML = '<p class="muted">正在标注…</p>'; expectEl.textContent = "…"; replyEl.textContent = "正在起草…"; replyEl.classList.add("streaming");
      var text = "", first = true;
      try {
        await ZH.answer([{ role: "system", content: SYS_CTX }, { role: "user", content: t }], { model: "zhida-fast-1p5", onDelta: function (d) { if (!d.content) return; if (first) { replyEl.textContent = ""; first = false; } text += d.content; if (my === run) replyEl.textContent = text; } });
        chk(c); if (my !== run) return;
        replyEl.classList.remove("streaming");
        if (!text.trim()) { over.textContent = "这次直答没有返回内容。"; replyEl.textContent = ""; return; }
        renderParsed(parseCtx(text), text);
      } catch (e) { if (e === DEAD || my !== run) return; replyEl.classList.remove("streaming"); over.textContent = ZH.friendly(e); termsEl.innerHTML = ""; expectEl.textContent = ""; replyEl.textContent = ""; }
    }
    q("#xTone", root).addEventListener("click", function () {
      tone = 1 - tone; this.textContent = tone ? "语气：正式" : "语气：亲切";
      replyEl.classList.add("swapping"); var self = this;
      setTimeout(function () { replyEl.textContent = MSGS[sel].reply[tone]; replyEl.classList.remove("swapping"); }, 180);
    });
    q("#xCopy", root).addEventListener("click", function () { copyText(replyEl.textContent, this); });
    q("#xRun", root).addEventListener("click", analyze);
    renderMsgs(); renderPanel();
    if (live) liveLayout(true); else liveLayout(false);
    return function () { run++; c.destroy(); };
  }

  /* =====================================================================
   * 注册与挂载
   * ===================================================================*/
  var ICONS = {
    inquiry: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>',
    market: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="7" height="16" rx="1.5"/><rect x="14" y="4" width="7" height="9" rx="1.5"/><rect x="14" y="16" width="7" height="4" rx="1.5"/></svg>',
    radar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><path d="M12 12l6.4-6.4"/><circle cx="12" cy="12" r="1"/></svg>',
    context: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h8M8 3v2c0 4-2 7-4 8"/><path d="M6 9c1 3 3 5 6 6"/><path d="M13 21l4-9 4 9M14.5 17.5h5"/></svg>'
  };
  var DEMOS = [
    { id: "inquiry", title: "询盘共驾", desc: "读懂买家、查经验、核事实，草稿先给你过目", api: "知乎直答 · 知乎搜索 · 全网搜索", principle: "对应原则 · 接得住", url: "agentbrowser.com/样例/询盘共驾", render: renderInquiry },
    { id: "market", title: "市场对照", desc: "进入新市场前，先听有经验的人怎么说", api: "知乎搜索 · 全网搜索 · 知乎直答", principle: "对应原则 · 回得去", url: "agentbrowser.com/样例/市场对照", render: renderMarket },
    { id: "radar", title: "热榜雷达", desc: "今天大家在聊什么，和出海有什么关系", api: "知乎热榜 · 知乎直答 · 问题发现", principle: "从话题出发，找到值得写的内容", url: "agentbrowser.com/样例/热榜雷达", render: renderRadar },
    { id: "context", title: "语境沟通", desc: "读懂术语、语气与对方没说出口的期待", api: "知乎直答", principle: "对应原则 · 看得见", url: "agentbrowser.com/样例/语境沟通", render: renderContext }
  ];

  DEMOS.forEach(function (d) {
    var b = el('<button type="button" class="demo-tab" role="tab" id="tab-' + d.id + '" aria-selected="false" aria-controls="demoBody" data-id="' + d.id + '"><span class="dt-icon">' + ICONS[d.id] + '</span><h3>' + esc(d.title) + '</h3><p>' + esc(d.desc) + '</p><span class="dt-api"><i class="zh-dot" aria-hidden="true">知</i>' + esc(d.api) + '</span><span class="dt-principle">' + esc(d.principle) + "</span></button>");
    picker.appendChild(b);
    b.addEventListener("click", function () { open(d.id); });
    chromeTabs.appendChild(el('<span class="dt-chrome" data-id="' + d.id + '"><i></i>' + esc(d.title) + "</span>"));
  });

  function open(id) {
    var d = DEMOS.filter(function (x) { return x.id === id; })[0];
    if (!d) return;
    if (cleanup) { cleanup(); cleanup = null; }
    current = d;
    picker.querySelectorAll(".demo-tab").forEach(function (t) { t.setAttribute("aria-selected", String(t.dataset.id === id)); });
    chromeTabs.querySelectorAll(".dt-chrome").forEach(function (t) { t.classList.toggle("active", t.dataset.id === id); });
    urlEl.textContent = d.url;
    body.innerHTML = "";
    cleanup = d.render(body);
  }
  window.__abOpenDemo = function (id, arg) { open(id); document.getElementById("demos").scrollIntoView({ behavior: "smooth", block: "start" }); };

  var zhBar = document.getElementById("zhBar"), zhPanel = document.getElementById("zhPanel"), zhLog = document.getElementById("zhLog");
  if (zhBar && zhPanel && zhLog && ZH) {
    ZH.mount(zhBar, zhPanel);
    ZH.on("change", function () { if (current) open(current.id); });
  }
  open("inquiry");
})();
