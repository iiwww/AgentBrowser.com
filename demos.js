/* AgentBrowser · 样例广场
 * 四个纯前端交互样例，内置演示数据，不发起任何网络请求。 */
(function () {
  "use strict";

  var picker = document.getElementById("demoPicker");
  var body = document.getElementById("demoBody");
  var chromeTabs = document.getElementById("demoTabs");
  var urlEl = document.getElementById("demoUrl");
  var cleanup = null;

  function el(html) {
    var t = document.createElement("template");
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  }
  function makeTimers() {
    var list = [];
    return {
      later: function (fn, ms) { var id = setTimeout(fn, ms); list.push(id); return id; },
      clear: function () { list.forEach(clearTimeout); list = []; },
      cancel: function (id) { clearTimeout(id); }
    };
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
  }

  var ICONS = {
    board: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="7" height="16" rx="1.5"/><rect x="14" y="4" width="7" height="9" rx="1.5"/><rect x="14" y="16" width="7" height="4" rx="1.5"/></svg>',
    copilot: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/><path d="M3 8h2M19 8h2M12 2v2"/></svg>',
    ctx: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h8M8 3v2c0 4-2 7-4 8"/><path d="M6 9c1 3 3 5 6 6"/><path d="M13 21l4-9 4 9M14.5 17.5h5"/></svg>',
    map: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="6" r="2.5"/><circle cx="17" cy="9" r="3.5"/><circle cx="9" cy="17" r="2.5"/><path d="M8.3 7.2l5.4 1.2M15.8 12.2l-5 3.6"/></svg>'
  };

  /* =====================================================================
   * 样例 A · 观点对照
   * ===================================================================*/
  var BOARD_DATA = {
    "远程办公真的提升了工作效率吗？": {
      sources: [
        { p: "知乎", t: "远程办公三年的真实感受", kind: "回答", meta: "1.2k 赞同 · 回答", excerpt: "省下来的通勤时间，一部分变成了更长的线上会议，另一部分变成了属于自己的早晨。" },
        { p: "知乎", t: "管理者怎么看混合办公", kind: "回答", meta: "860 赞同 · 回答", excerpt: "以结果为导向的团队适应得很快；仍在用“在场时间”衡量投入的团队，会格外辛苦。" },
        { p: "知乎", t: "协同工具的时间成本", kind: "文章", meta: "专栏 · 文章", excerpt: "文档写得更清楚了，但等待回复的时间变长了。异步协作把成本从“打断”换成了“延迟”。" },
        { p: "全网", t: "混合办公与通勤时间的调查", kind: "报告", meta: "行业报告 · 2026", excerpt: "受访者平均每天节省 72 分钟通勤，其中约三分之一用于工作，其余用于休息与家庭。" },
        { p: "知乎", t: "自由职业者的一天怎么安排", kind: "回答", meta: "540 赞同 · 回答", excerpt: "边界感是最难的部分：工作在餐桌上，生活也在餐桌上。" },
        { p: "全网", t: "一家公司回到办公室之后", kind: "新闻", meta: "新闻 · 2026", excerpt: "返回办公室的第一个季度，团队复盘提到最多的不是效率，而是“新人融入变快了”。" }
      ],
      perspectives: [
        { h: "效率因人而异", sub: "6 条摘录中有 5 条提到", items: [
          { text: "省下的通勤时间，一部分变成了更长的会议，另一部分变成了属于自己的早晨。", src: 0 },
          { text: "受访者每天平均省下 72 分钟，约三分之一用于工作。", src: 3 }
        ] },
        { h: "协作成本被重新分配", sub: "从“打断”变成“延迟”", items: [
          { text: "文档写得更清楚了，但等回复的时间变长了。", src: 2 },
          { text: "边界感是最难的部分：工作在餐桌上，生活也在餐桌上。", src: 4 }
        ] },
        { h: "管理方式决定体验", sub: "讨论聚焦在“自主与协作”的平衡", items: [
          { text: "以结果为导向的团队适应得很快；用“在场时间”衡量的团队更辛苦。", src: 1 },
          { text: "回到办公室后，团队提到最多的是“新人融入变快了”。", src: 5 }
        ] }
      ],
      summary: "多数讨论并没有给出简单的“升”或“降”，而是把问题落在：什么样的团队、什么样的人、用什么方式协作。"
    },
    "第一次养猫，需要准备什么？": {
      sources: [
        { p: "知乎", t: "养猫前最后悔没早点知道的事", kind: "回答", meta: "3.4k 赞同 · 回答", excerpt: "先把窗户封好，再把猫接回家。顺序反了，后面全是追赶。" },
        { p: "知乎", t: "新手养猫的预算清单", kind: "文章", meta: "专栏 · 文章", excerpt: "第一年的花费里，猫粮和猫砂只占一半，另一半是疫苗、绝育和一次意料之外的检查。" },
        { p: "知乎", t: "领养 vs 购买，怎么选", kind: "回答", meta: "2.1k 赞同 · 回答", excerpt: "领养的意义不只是价格，更是你愿意接受一只已经有点性格的猫。" },
        { p: "全网", t: "猫咪应激反应的常见表现", kind: "科普", meta: "宠物医院 · 科普", excerpt: "到家后的前两周，躲藏、少食都是正常现象，不要急着抱它出来。" },
        { p: "知乎", t: "两只猫比一只猫更好养吗", kind: "回答", meta: "980 赞同 · 回答", excerpt: "如果你白天长时间不在家，两只彼此作伴的猫，往往比一只更放松。" },
        { p: "全网", t: "养猫环境的检查表", kind: "指南", meta: "公益组织 · 指南", excerpt: "电线、百合花、敞开的窗户，是新手最容易忽略的三件事。" }
      ],
      perspectives: [
        { h: "先准备环境，再迎接猫", sub: "6 条摘录中有 4 条提到", items: [
          { text: "先把窗户封好，再把猫接回家。顺序反了，后面全是追赶。", src: 0 },
          { text: "电线、百合花、敞开的窗户，是最容易忽略的三件事。", src: 5 }
        ] },
        { h: "预算是一场长跑", sub: "一次性支出之外，还有长期陪伴", items: [
          { text: "第一年的花费里，猫粮和猫砂只占一半，另一半是医疗。", src: 1 }
        ] },
        { h: "给彼此两周适应期", sub: "猫需要，你也需要", items: [
          { text: "到家后的前两周，躲藏、少食都是正常现象。", src: 3 },
          { text: "你愿意接受一只已经有点性格的猫，是领养最动人的部分。", src: 2 }
        ] }
      ],
      summary: "大家的经验高度一致：把环境和心态准备在前面，猫到家后的第一周会从容很多。"
    },
    "新能源车适合长途自驾吗？": {
      sources: [
        { p: "知乎", t: "开电动车跑过 8 个省之后", kind: "回答", meta: "2.7k 赞同 · 回答", excerpt: "规划好补能点之后，长途反而变成了一件有节奏的事：开两小时，休息二十分钟。" },
        { p: "知乎", t: "冬季续航衰减到底有多大", kind: "回答", meta: "1.9k 赞同 · 回答", excerpt: "北方冬天开暖风，实际续航打七折是常态，出发前多留一格电心里更踏实。" },
        { p: "全网", t: "高速服务区充电桩覆盖率", kind: "报告", meta: "行业报告 · 2026", excerpt: "主要高速沿线服务区充电桩覆盖率已超过九成，节假日高峰仍需排队。" },
        { p: "知乎", t: "带娃自驾 2000 公里的体验", kind: "文章", meta: "专栏 · 文章", excerpt: "车里安静得能在后座睡着，这比任何参数都更打动我。" },
        { p: "全网", t: "车型续航与充电速度对比", kind: "评测", meta: "媒体 · 评测", excerpt: "同价位车型的续航差异可达两成，充电十分钟补能差异更明显。" },
        { p: "知乎", t: "节假日高速充电排队实录", kind: "回答", meta: "760 赞同 · 回答", excerpt: "避开出发高峰的上午，或者下高速进城充，排队时间会短很多。" }
      ],
      perspectives: [
        { h: "补能规划决定体验", sub: "6 条摘录中有 4 条提到", items: [
          { text: "规划好补能点之后，长途变成了有节奏的事。", src: 0 },
          { text: "节假日高峰仍需排队，错峰或下高速充电更省时。", src: 5 }
        ] },
        { h: "车型与季节有差异", sub: "参数要看真实场景", items: [
          { text: "北方冬天开暖风，实际续航打七折是常态。", src: 1 },
          { text: "同价位车型的续航差异可达两成。", src: 4 }
        ] },
        { h: "乘车体验是意外之喜", sub: "安静与空间常被提起", items: [
          { text: "车里安静得能在后座睡着，比任何参数都更打动人。", src: 3 },
          { text: "服务区充电桩覆盖率已超过九成。", src: 2 }
        ] }
      ],
      summary: "适合与否，很大程度上取决于路线、季节和车型。提前做好补能规划，大多数长途都可以从容完成。"
    }
  };

  function GENERIC(q) {
    return {
      demo: true,
      sources: [1, 2, 3, 4, 5, 6].map(function (i) {
        return { p: "演示", t: "来源 " + i + "（演示占位）", kind: "占位", meta: "样例未连接实时数据", excerpt: "接入实时搜索与社区问答后，这里会显示来自真实网页的原文摘录。" };
      }),
      perspectives: [
        { h: "常见支持观点", sub: "演示结构", items: [{ text: "接入实时数据后，这里会呈现支持这一说法的原文摘录。", src: 0 }, { text: "每条摘录都会标注来源与原文位置。", src: 1 }] },
        { h: "常见的保留意见", sub: "演示结构", items: [{ text: "这里会呈现不同视角的原文摘录，帮助你看到讨论的全貌。", src: 2 }, { text: "不同观点会并排呈现，而不是被合并成一句话。", src: 3 }] },
        { h: "实践者的经验", sub: "演示结构", items: [{ text: "来自真实经历的内容会被单独归类，便于参考。", src: 4 }, { text: "点一下来源标签，就能回到原文核对。", src: 5 }] }
      ],
      summary: "这是「" + q + "」的演示结构。样例目前内置了三个主题的演示数据，也可以在上方切换体验。"
    };
  }

  function renderBoard(root) {
    var T = makeTimers();
    var presets = Object.keys(BOARD_DATA);
    root.innerHTML =
      '<div class="demo-head">' +
        '<div><h3>观点对照 · 多来源并行阅读</h3><p>智能体同时打开多个页面，把不同声音并排整理，每一条都能回到原文。</p></div>' +
        '<span class="demo-badge">并行开页 6 · 仅阅读 · 未登录</span>' +
      '</div>' +
      '<div class="chips" id="bPresets">' + presets.map(function (q, i) { return '<button type="button" class="chip' + (i === 0 ? ' active' : '') + '" data-q="' + esc(q) + '">' + esc(q) + '</button>'; }).join("") + '</div>' +
      '<div class="ask-row"><input id="bAsk" type="text" maxlength="40" placeholder="也可以输入你自己想了解的问题…" aria-label="输入问题"><button type="button" class="btn btn-primary" id="bRun">开始阅读</button></div>' +
      '<div class="tabsim" id="bTabs"></div>' +
      '<div class="progress-line"><span id="bProg">准备就绪</span><span class="bar"><i id="bBar"></i></span></div>' +
      '<div class="board" id="bBoard"></div>' +
      '<div class="board-summary" id="bSummary"></div>' +
      '<div class="src-drawer" id="bDrawer"><div class="sd-head"><span id="bDrawerTitle"></span><button type="button" id="bDrawerClose">收起</button></div><div class="sd-meta" id="bDrawerMeta"></div><blockquote id="bDrawerEx"></blockquote></div>';

    var tabsEl = root.querySelector("#bTabs");
    var boardEl = root.querySelector("#bBoard");
    var progEl = root.querySelector("#bProg");
    var barEl = root.querySelector("#bBar");
    var sumEl = root.querySelector("#bSummary");
    var drawer = root.querySelector("#bDrawer");
    var tabs = [];

    function run(q, data) {
      T.clear();
      drawer.classList.remove("show");
      sumEl.classList.remove("show");
      sumEl.textContent = "";
      tabsEl.innerHTML = "";
      boardEl.innerHTML = "";
      barEl.style.width = "0%";
      progEl.textContent = "正在打开 " + data.sources.length + " 个页面…";
      tabs = [];

      data.sources.forEach(function (s, i) {
        var t = el('<div class="simtab" data-i="' + i + '"><span class="sdot"></span><span class="stitle">' + esc(s.p + " · " + s.t) + '</span><span class="sstate">等待</span></div>');
        tabsEl.appendChild(t);
        tabs.push(t);
        T.later(function () {
          t.classList.add("show", "reading");
          t.querySelector(".sstate").textContent = "读取中…";
        }, i * 320);
        T.later(function () {
          t.classList.remove("reading");
          t.classList.add("done");
          t.querySelector(".sstate").textContent = "已摘录 " + (2 + (i % 2)) + " 条";
          var done = tabs.filter(function (x) { return x.classList.contains("done"); }).length;
          barEl.style.width = Math.round(done / data.sources.length * 100) + "%";
          progEl.textContent = "已摘录 " + done + " / " + data.sources.length + " 个页面";
        }, i * 320 + 900);
      });

      var total = data.sources.length * 320 + 1000;
      data.perspectives.forEach(function (p, ci) {
        var col = el('<div class="board-col"><h4>' + esc(p.h) + '</h4><p class="bc-sub">' + esc(p.sub) + '</p></div>');
        boardEl.appendChild(col);
        T.later(function () { col.classList.add("show"); }, total + ci * 180);
        p.items.forEach(function (it) {
          var s = data.sources[it.src];
          var card = el('<div class="ev">' + esc(it.text) + '<br><button type="button" class="ev-src" data-i="' + it.src + '">' + esc(s.p + " · " + s.t) + ' ↗</button></div>');
          col.appendChild(card);
          var btn = card.querySelector(".ev-src");
          btn.addEventListener("mouseenter", function () { hl(it.src, true); card.classList.add("hl"); });
          btn.addEventListener("mouseleave", function () { hl(it.src, false); card.classList.remove("hl"); });
          btn.addEventListener("focus", function () { hl(it.src, true); });
          btn.addEventListener("blur", function () { hl(it.src, false); });
          btn.addEventListener("click", function () {
            root.querySelector("#bDrawerTitle").textContent = s.p + " · " + s.t;
            root.querySelector("#bDrawerMeta").textContent = s.meta + " · " + s.kind + (data.demo ? "" : "");
            root.querySelector("#bDrawerEx").textContent = "“" + s.excerpt + "”";
            drawer.classList.add("show");
            drawer.scrollIntoView({ behavior: "smooth", block: "nearest" });
          });
        });
      });
      T.later(function () {
        progEl.textContent = "整理完成 · " + data.sources.length + " 个页面 · " + data.perspectives.reduce(function (n, p) { return n + p.items.length; }, 0) + " 条摘录可回溯";
        if (data.demo) {
          sumEl.innerHTML = '<strong>演示模式</strong> · ' + esc(data.summary);
        } else {
          sumEl.textContent = data.summary;
        }
        sumEl.classList.add("show");
      }, total + data.perspectives.length * 180 + 250);
    }
    function hl(i, on) {
      var t = tabs[i];
      if (!t) return;
      t.classList.toggle("hl", on);
      if (on && tabsEl.scrollWidth > tabsEl.clientWidth) tabsEl.scrollTo({ left: Math.max(0, t.offsetLeft - 60), behavior: "smooth" });
    }

    root.querySelector("#bPresets").addEventListener("click", function (e) {
      var b = e.target.closest(".chip");
      if (!b) return;
      root.querySelectorAll("#bPresets .chip").forEach(function (c) { c.classList.remove("active"); });
      b.classList.add("active");
      root.querySelector("#bAsk").value = "";
      run(b.dataset.q, BOARD_DATA[b.dataset.q]);
    });
    function runAsk() {
      var q = root.querySelector("#bAsk").value.trim();
      if (!q) { root.querySelector("#bAsk").focus(); return; }
      root.querySelectorAll("#bPresets .chip").forEach(function (c) { c.classList.remove("active"); });
      run(q, BOARD_DATA[q] || GENERIC(q));
    }
    root.querySelector("#bRun").addEventListener("click", runAsk);
    root.querySelector("#bAsk").addEventListener("keydown", function (e) { if (e.key === "Enter") runAsk(); });
    root.querySelector("#bDrawerClose").addEventListener("click", function () { drawer.classList.remove("show"); });

    root._boardRun = function (q) {
      if (BOARD_DATA[q]) {
        root.querySelectorAll("#bPresets .chip").forEach(function (c) { c.classList.toggle("active", c.dataset.q === q); });
        run(q, BOARD_DATA[q]);
      } else {
        root.querySelector("#bAsk").value = q;
        runAsk();
      }
    };
    run(presets[0], BOARD_DATA[presets[0]]);
    return function () { T.clear(); };
  }

  /* =====================================================================
   * 样例 B · 共驾时间线
   * ===================================================================*/
  function renderCopilot(root) {
    var T = makeTimers();
    root.innerHTML =
      '<div class="demo-head">' +
        '<div><h3>共驾时间线 · 每一步都看得见</h3><p>智能体在页面上工作时，橙色框标出它正在看的位置，右侧同步说明原因。你可以随时暂停或接管。</p></div>' +
        '<span class="demo-badge ok" id="cMode">自动进行中</span>' +
      '</div>' +
      '<div class="copilot">' +
        '<div class="mock-page" id="cPage">' +
          '<div class="mp-top"><span class="mp-logo">我的收藏</span><nav class="mp-nav" id="cNav"><span data-k="fav">收藏</span><span data-k="notes">笔记</span><span data-k="tags">标签</span></nav><span class="mp-perm">仅阅读 · 不可发布</span></div>' +
          '<div class="mp-body">' +
            '<div class="mp-tags" id="cTags"><span class="mp-tag" data-k="all">全部</span><span class="mp-tag" data-k="ride">城市骑行</span><span class="mp-tag" data-k="coffee">咖啡入门</span><span class="mp-tag" data-k="sleep">睡眠</span></div>' +
            '<div id="cList"></div>' +
            '<div class="mp-note" id="cNote"><h5>笔记草稿</h5><div class="mp-empty" style="color:var(--muted);font-size:13px">还没有内容</div><ul id="cNoteList" style="display:none"></ul>' +
              '<div class="note-actions" id="cNoteActions"><button type="button" class="mini-btn primary" id="cConfirm">确认保存</button><button type="button" class="mini-btn" id="cEdit">我想改一改</button></div>' +
              '<div class="note-edit" id="cEditBox"><input type="text" id="cEditInput" placeholder="告诉智能体哪里需要修改，回车发送"></div>' +
            '</div>' +
          '</div>' +
          '<div class="hl-box" id="cHl"></div>' +
        '</div>' +
        '<aside class="tl">' +
          '<div class="tl-task">任务：把收藏里关于「城市骑行」的 3 篇文章整理成一篇笔记，先给我看草稿。</div>' +
          '<ol class="tl-list" id="cSteps"></ol>' +
          '<div class="tl-status" id="cStatus">准备开始…</div>' +
          '<div class="tl-controls"><button type="button" class="mini-btn" id="cPause">暂停</button><button type="button" class="mini-btn" id="cTake">接管</button><button type="button" class="mini-btn ghost" id="cRestart">重新开始</button></div>' +
        '</aside>' +
      '</div>';

    var STEPS = [
      { t: "打开「收藏」", why: "任务涉及的文章都在这里，从这里开始最直接。" },
      { t: "筛选「城市骑行」标签", why: "缩小范围，只读和任务相关的内容，不做多余的浏览。" },
      { t: "逐篇读取要点", why: "每篇只摘录不超过 3 句，并在页面上标出读到的地方。" },
      { t: "生成笔记草稿", why: "先给你看草稿，而不是直接发布。" },
      { t: "等待你确认", why: "保存是不可逆的操作，决定权在你。" }
    ];
    var ITEMS = [
      { k: "ride", title: "清晨骑行：从家到江边的 12 公里", meta: "收藏于 3 天前 · 阅读约 6 分钟" },
      { k: "coffee", title: "手冲入门：先从一支豆子开始", meta: "收藏于 1 周前 · 阅读约 4 分钟" },
      { k: "ride", title: "城市骑行的路线规划心得", meta: "收藏于 2 周前 · 阅读约 8 分钟" },
      { k: "sleep", title: "把入睡时间提前一小时之后", meta: "收藏于 3 周前 · 阅读约 5 分钟" },
      { k: "ride", title: "雨天骑行的装备清单", meta: "收藏于 1 个月前 · 阅读约 3 分钟" }
    ];
    var NOTE = ["清晨出发，车少风凉，是城市骑行最舒服的时段。", "路线规划优先避开主干道，沿江与社区道路体验更好。", "雨天骑行的关键在于刹车距离与可见度，装备清单可以精简到三件。", "三篇文章的共同建议：先骑熟一条路线，再慢慢拓展。"];

    var stepsEl = root.querySelector("#cSteps");
    var statusEl = root.querySelector("#cStatus");
    var modeEl = root.querySelector("#cMode");
    var hlBox = root.querySelector("#cHl");
    var page = root.querySelector("#cPage");
    var list = root.querySelector("#cList");
    var steps = [];

    STEPS.forEach(function (s, i) {
      var li = el('<li class="tl-step" data-i="' + i + '"><span class="tl-dot"></span><h5>' + (i + 1) + ". " + esc(s.t) + '</h5><p class="why"><b>原因</b> · ' + esc(s.why) + '</p></li>');
      stepsEl.appendChild(li);
      steps.push(li);
    });
    ITEMS.forEach(function (it, i) {
      list.appendChild(el('<div class="mp-item" data-i="' + i + '" data-k="' + it.k + '"><span class="mi-ic">文</span><span class="mi-title">' + esc(it.title) + '<span class="mi-meta"> · ' + esc(it.meta) + '</span></span><span class="mi-badge">已摘录 3 句</span></div>'));
    });

    var state = { paused: false, manual: false, finished: false, itemIdx: 0, rideIdx: 0, noteIdx: 0, pending: null };

    function box(target) {
      if (!target) return;
      var a = target.getBoundingClientRect(), b = page.getBoundingClientRect();
      hlBox.style.left = (a.left - b.left - 4) + "px";
      hlBox.style.top = (a.top - b.top - 4) + "px";
      hlBox.style.width = (a.width + 8) + "px";
      hlBox.style.height = (a.height + 8) + "px";
      hlBox.classList.add("show");
    }
    function setStep(i, cls) {
      steps.forEach(function (s, j) { s.classList.toggle("active", j === i && cls === "active"); s.classList.toggle("done", j < i || (j === i && cls === "done")); s.classList.toggle("wait", j === i && cls === "wait"); });
    }
    function status(text, cls) { statusEl.textContent = text; statusEl.className = "tl-status " + (cls || ""); }
    function schedule(fn, ms) {
      state.pending = fn;
      if (state.paused || state.finished) { state.pendingId = null; return; }
      state.pendingId = T.later(function () { state.pending = null; fn(); }, ms);
    }
    function nav(k) { root.querySelectorAll("#cNav span").forEach(function (s) { s.classList.toggle("active", s.dataset.k === k); }); }

    var flow = {
      s0: function () {
        setStep(0, "active"); nav("fav");
        box(root.querySelector('#cNav span[data-k="fav"]'));
        status("正在打开「收藏」…");
        schedule(flow.s0done, 900);
      },
      s0done: function () { setStep(0, "done"); flow.s1(); },
      s1: function () {
        setStep(1, "active");
        box(root.querySelector('.mp-tag[data-k="ride"]'));
        status("找到 4 个标签，正在筛选「城市骑行」…");
        schedule(function () {
          root.querySelector('.mp-tag[data-k="ride"]').classList.add("active");
          root.querySelectorAll(".mp-item").forEach(function (it) { it.classList.toggle("dim", it.dataset.k !== "ride"); });
          setStep(1, "done");
          flow.s2();
        }, 900);
      },
      s2: function () {
        setStep(2, "active");
        var rides = root.querySelectorAll('.mp-item[data-k="ride"]');
        if (state.rideIdx >= rides.length) { setStep(2, "done"); flow.s3(); return; }
        var it = rides[state.rideIdx];
        it.classList.add("reading");
        box(it);
        status("正在读第 " + (state.rideIdx + 1) + " / 3 篇：「" + ITEMS[+it.dataset.i].title + "」");
        schedule(function () {
          it.classList.remove("reading");
          it.querySelector(".mi-badge").classList.add("show");
          state.rideIdx++;
          flow.s2();
        }, 800);
      },
      s3: function () {
        setStep(3, "active");
        box(root.querySelector("#cNote"));
        root.querySelector("#cNote h5").textContent = "城市骑行笔记（草稿）";
        root.querySelector("#cNote .mp-empty").style.display = "none";
        root.querySelector("#cNoteList").style.display = "block";
        status("正在根据 9 句摘录组织草稿…");
        flow.s3line();
      },
      s3line: function () {
        if (state.noteIdx >= NOTE.length) { setStep(3, "done"); flow.s4(); return; }
        var li = el("<li>" + esc(NOTE[state.noteIdx]) + "</li>");
        root.querySelector("#cNoteList").appendChild(li);
        requestAnimationFrame(function () { li.classList.add("show"); });
        state.noteIdx++;
        schedule(flow.s3line, 380);
      },
      s4: function () {
        hlBox.classList.remove("show");
        setStep(4, "wait");
        root.querySelector("#cNoteActions").classList.add("show");
        status("草稿已就绪，等你确认。智能体不会直接发布。", "paused");
        modeEl.textContent = "等待你确认";
        modeEl.className = "demo-badge warn";
      },
      finish: function (text) {
        state.finished = true;
        setStep(4, "done");
        hlBox.classList.remove("show");
        status(text, "finished");
        modeEl.textContent = "任务完成";
        modeEl.className = "demo-badge ok";
      }
    };

    function reset() {
      T.clear();
      state = { paused: false, manual: false, finished: false, itemIdx: 0, rideIdx: 0, noteIdx: 0, pending: null };
      hlBox.classList.remove("show");
      nav("");
      root.querySelectorAll(".mp-tag").forEach(function (t) { t.classList.toggle("active", t.dataset.k === "all"); });
      root.querySelectorAll(".mp-item").forEach(function (it) { it.classList.remove("dim", "reading"); it.querySelector(".mi-badge").classList.remove("show"); });
      root.querySelector("#cNote h5").textContent = "笔记草稿";
      root.querySelector("#cNote .mp-empty").style.display = "";
      root.querySelector("#cNoteList").style.display = "none";
      root.querySelector("#cNoteList").innerHTML = "";
      root.querySelector("#cNoteActions").classList.remove("show");
      root.querySelector("#cEditBox").classList.remove("show");
      root.querySelector("#cEditInput").value = "";
      modeEl.textContent = "自动进行中";
      modeEl.className = "demo-badge ok";
      root.querySelector("#cPause").textContent = "暂停";
      root.querySelector("#cTake").textContent = "接管";
      status("准备开始…");
      steps.forEach(function (s) { s.className = "tl-step"; });
      schedule(flow.s0, 500);
    }

    root.querySelector("#cPause").addEventListener("click", function () {
      if (state.finished) return;
      if (state.manual) return;
      if (state.paused) {
        state.paused = false;         this.textContent = "暂停";
        modeEl.textContent = "自动进行中"; modeEl.className = "demo-badge ok";
        status("继续执行。");
        var fn = state.pending; state.pending = null; if (fn) schedule(fn, 200);
      } else {
        state.paused = true; this.textContent = "继续";
        if (state.pendingId) { T.cancel(state.pendingId); state.pendingId = null; }
        modeEl.textContent = "已暂停"; modeEl.className = "demo-badge warn";
        status("已暂停。智能体停在这一步，等你指示。", "paused");
      }
    });
    root.querySelector("#cTake").addEventListener("click", function () {
      if (state.finished) return;
      if (state.manual) {
        state.manual = false; this.textContent = "接管";
        modeEl.textContent = "自动进行中"; modeEl.className = "demo-badge ok";
        status("好的，我从刚才停下的地方继续。");
        var fn = state.pending; state.pending = null; if (fn) schedule(fn, 300);
      } else {
        state.manual = true; state.paused = true;
        if (state.pendingId) { T.cancel(state.pendingId); state.pendingId = null; }
        this.textContent = "让智能体继续";
        hlBox.classList.remove("show");
        modeEl.textContent = "手动模式"; modeEl.className = "demo-badge warn";
        status("已切换为手动模式。你可以直接点击页面里的标签，我会在旁边等。", "manual");
      }
    });
    root.querySelector("#cRestart").addEventListener("click", reset);
    root.querySelector("#cTags").addEventListener("click", function (e) {
      var t = e.target.closest(".mp-tag");
      if (!t) return;
      root.querySelectorAll(".mp-tag").forEach(function (x) { x.classList.toggle("active", x === t); });
      root.querySelectorAll(".mp-item").forEach(function (it) { it.classList.toggle("dim", t.dataset.k !== "all" && it.dataset.k !== t.dataset.k); });
      if (state.manual && !state.finished) status("看到你在筛选「" + t.textContent + "」。需要我接着做的时候，点「让智能体继续」。", "manual");
    });
    root.querySelector("#cConfirm").addEventListener("click", function () {
      root.querySelector("#cNoteActions").classList.remove("show");
      flow.finish("已保存到本地（样例）。感谢你的确认。");
    });
    root.querySelector("#cEdit").addEventListener("click", function () {
      root.querySelector("#cEditBox").classList.add("show");
      root.querySelector("#cEditInput").focus();
    });
    root.querySelector("#cEditInput").addEventListener("keydown", function (e) {
      if (e.key !== "Enter" || !this.value.trim()) return;
      var v = this.value.trim();
      root.querySelector("#cNoteActions").classList.remove("show");
      root.querySelector("#cEditBox").classList.remove("show");
      flow.finish("收到修改意见：「" + v + "」。我会更新草稿后再给你看（样例）。");
    });

    reset();
    return function () { T.clear(); };
  }

  /* =====================================================================
   * 样例 C · 语境阅读
   * ===================================================================*/
  function renderCtx(root) {
    root.innerHTML =
      '<div class="demo-head">' +
        '<div><h3>语境阅读 · 不只是翻译词句</h3><p>一位跨境小店的店主，正在读英语买家的评论。智能体把术语、语境和回复草稿一起准备好。</p></div>' +
        '<span class="demo-badge">英文 → 中文 · 3 条评论</span>' +
      '</div>' +
      '<div class="ctx-actions"><button type="button" class="mini-btn" id="xTone">换一种语气</button><button type="button" class="mini-btn" id="xMarks">高亮原文关键词</button><span class="demo-badge warn" style="margin-left:auto">演示数据</span></div>' +
      '<div class="ctx">' +
        '<div class="ctx-col"><h4>原文 · 买家评论</h4><div id="xReviews"></div></div>' +
        '<div class="ctx-col"><h4>智能体整理 · 中文</h4>' +
          '<div class="ctx-panel"><h5>一句话摘要</h5><p>3 条评论中，2 条提到尺码偏小；舒适度在磨合期后明显改善；做工获得正面反馈。</p></div>' +
          '<div class="ctx-panel"><h5>术语与语境</h5><div id="xTerms"></div></div>' +
          '<div class="ctx-panel"><h5>回复草稿 <small style="font-weight:500;color:var(--muted)">· 回复第 1 条评论</small></h5><div class="reply-box" id="xReply"></div></div>' +
        '</div>' +
      '</div>';

    var REVIEWS = [
      { name: "Hannah", when: "2 weeks ago", stars: "★★★★☆", text: 'Comfortable after the <m data-k="break">break-in period</m>. The <m data-k="stitch">stitching</m> looks solid, but they <m data-k="small">run small</m> — order half a size up.' },
      { name: "Marcus", when: "1 month ago", stars: "★★★☆☆", text: '<m data-k="does">Does what it says</m>. Nothing fancy, keeps my feet dry on the commute.' },
      { name: "Aiko", when: "3 months ago", stars: "★★★★★", text: 'Second pair already. Wide toe box is a blessing for long walks. The <m data-k="stitch">stitching</m> held up nicely after 400 km.' }
    ];
    var TERMS = [
      { k: "small", en: "run small", zh: "偏小", note: "建议在商品页标注“建议拍大半码”，能减少退换。" },
      { k: "break", en: "break-in period", zh: "磨合期", note: "前几天偏硬是正常现象，可在说明里提前告知。" },
      { k: "stitch", en: "stitching", zh: "车线 · 缝线", note: "描述做工的常用词，是买家最关注的品质细节。" },
      { k: "does", en: "does what it says", zh: "符合描述", note: "在英语评论里是“中等偏正面”，不必过度解读。" }
    ];
    var REPLIES = [
      "Thank you so much for the detailed review, Hannah! You're right — this model runs a little small, and we've added a size note on the product page. Enjoy your walks!",
      "Thanks, Hannah. Good point on sizing — we've added a note to the product page. Hope the new pair serves you well."
    ];

    var revWrap = root.querySelector("#xReviews");
    REVIEWS.forEach(function (r) {
      revWrap.appendChild(el('<div class="review"><div class="r-meta"><span><b>' + esc(r.name) + '</b> · ' + esc(r.when) + '</span><span class="stars">' + r.stars + '</span></div>' + r.text.replace(/<m /g, "<mark ") + "</div>"));
    });
    var termsWrap = root.querySelector("#xTerms");
    TERMS.forEach(function (t) {
      var row = el('<div class="term" data-k="' + t.k + '"><b>' + esc(t.en) + '</b><span>' + esc(t.zh) + '</span><small>' + esc(t.note) + '</small></div>');
      termsWrap.appendChild(row);
      row.addEventListener("mouseenter", function () { mark(t.k, true); });
      row.addEventListener("mouseleave", function () { mark(t.k, false); });
    });
    function mark(k, on) {
      root.querySelectorAll('mark[data-k="' + k + '"]').forEach(function (m) { m.classList.toggle("hl", on); });
    }
    var tone = 0;
    var reply = root.querySelector("#xReply");
    reply.textContent = REPLIES[0];
    root.querySelector("#xTone").addEventListener("click", function () {
      tone = 1 - tone;
      this.textContent = tone ? "换一种语气 · 简洁" : "换一种语气 · 亲切";
      reply.classList.add("swapping");
      setTimeout(function () { reply.textContent = REPLIES[tone]; reply.classList.remove("swapping"); }, 180);
    });
    var all = false;
    root.querySelector("#xMarks").addEventListener("click", function () {
      all = !all;
      this.classList.toggle("primary", all);
      TERMS.forEach(function (t) { mark(t.k, all); });
    });
    return function () {};
  }

  /* =====================================================================
   * 样例 D · 话题地图
   * ===================================================================*/
  var TOPICS = [
    { t: "城市骑行", n: 1280, x: 30, y: 38, c: "linear-gradient(135deg,#ff9a7e,#ff6b4a)", q: "城市骑行怎么规划路线比较安全？", d: [["清晨骑行：从家到江边的 12 公里", "想法 · 320 赞同"], ["城市骑行的路线规划心得", "回答 · 1.1k 赞同"], ["雨天骑行的装备清单", "文章 · 640 赞同"]] },
    { t: "咖啡入门", n: 980, x: 62, y: 30, c: "linear-gradient(135deg,#7aa2ff,#4f7df5)", q: "手冲咖啡入门需要买哪些器具？", d: [["手冲入门：先从一支豆子开始", "回答 · 2.3k 赞同"], ["磨豆机值不值得先买", "想法 · 410 赞同"]] },
    { t: "睡眠质量", n: 860, x: 78, y: 60, c: "linear-gradient(135deg,#4fd9b4,#1fae87)", q: "怎样把入睡时间提前？", d: [["把入睡时间提前一小时之后", "回答 · 1.8k 赞同"], ["午睡多久刚刚好", "想法 · 290 赞同"]] },
    { t: "露营装备", n: 720, x: 48, y: 66, c: "linear-gradient(135deg,#ffd07a,#f0a62b)", q: "第一次露营需要准备哪些装备？", d: [["新手露营的装备清单（精简版）", "文章 · 950 赞同"], ["营地怎么选", "回答 · 520 赞同"]] },
    { t: "粤语学习", n: 560, x: 16, y: 68, c: "linear-gradient(135deg,#c9a4ff,#9b7bff)", q: "自学粤语从哪里开始？", d: [["自学粤语的三个月", "回答 · 770 赞同"], ["看剧学粤语真的有用吗", "想法 · 260 赞同"]] },
    { t: "AI 学习伙伴", n: 520, x: 82, y: 22, c: "linear-gradient(135deg,#ffb1c8,#ff6f91)", q: "AI 学习伙伴真的有帮助吗？", d: [["把大模型当学习伙伴的一个学期", "文章 · 1.3k 赞同"]] },
    { t: "跨境小店", n: 440, x: 60, y: 84, c: "linear-gradient(135deg,#8ad6ff,#3aa6e0)", q: "跨境小店如何写好商品说明？", d: [["英语买家评论里的常见术语", "想法 · 380 赞同"]] },
    { t: "攀岩入门", n: 330, x: 14, y: 20, c: "linear-gradient(135deg,#b8e986,#6bbf3a)", q: "攀岩入门应该先练什么？", d: [["第一次去岩馆之前要知道的事", "回答 · 610 赞同"]] }
  ];
  function renderMap(root) {
    root.innerHTML =
      '<div class="demo-head">' +
        '<div><h3>话题地图 · 今天大家在聊什么</h3><p>点击一个话题，看看相关的讨论；也可以把它交给智能体，进入多来源的深读。</p></div>' +
        '<span class="demo-badge warn">演示数据</span>' +
      '</div>' +
      '<div class="map-wrap">' +
        '<div class="topic-map" id="tMap"></div>' +
        '<aside class="topic-side"><h4 id="tTitle">选一个话题</h4><p class="ts-sub" id="tSub">气泡大小表示讨论热度</p><div class="ts-empty" id="tEmpty">点击左侧任意话题，查看相关讨论。</div><div id="tList"></div><button type="button" class="mini-btn primary" id="tGo" style="display:none">交给智能体深读 →</button></aside>' +
      '</div>';
    var map = root.querySelector("#tMap");
    var current = null;
    TOPICS.forEach(function (t, i) {
      var size = 70 + Math.round((t.n - 300) / 1000 * 70);
      var b = el('<button type="button" class="bubble" style="width:' + Math.round(size * 1.3) + 'px;height:' + size + 'px;left:' + t.x + '%;top:' + t.y + '%;background:' + t.c + '">' + esc(t.t) + '<small>' + t.n + ' 讨论</small></button>');
      map.appendChild(b);
      setTimeout(function () { b.classList.add("show"); }, 120 + i * 90);
      b.addEventListener("click", function () {
        map.querySelectorAll(".bubble").forEach(function (x) { x.classList.remove("active"); });
        b.classList.add("active");
        current = t;
        root.querySelector("#tTitle").textContent = t.t;
        root.querySelector("#tSub").textContent = t.n + " 条相关讨论 · 近 24 小时（演示）";
        root.querySelector("#tEmpty").style.display = "none";
        root.querySelector("#tList").innerHTML = t.d.map(function (d) { return '<div class="disc"><b>' + esc(d[0]) + '</b><span>' + esc(d[1]) + '</span></div>'; }).join("");
        root.querySelector("#tGo").style.display = "block";
      });
    });
    root.querySelector("#tGo").addEventListener("click", function () {
      if (!current) return;
      window.__abOpenDemo && window.__abOpenDemo("board", current.q);
    });
    return function () {};
  }

  /* =====================================================================
   * 注册与挂载
   * ===================================================================*/
  var DEMOS = [
    { id: "board", title: "观点对照", desc: "多个页面并行阅读，不同声音并排呈现", principle: "对应原则 · 回得去", url: "agentbrowser.com/样例/观点对照", render: renderBoard },
    { id: "copilot", title: "共驾时间线", desc: "每一步都看得见，随时暂停或接管", principle: "对应原则 · 接得住", url: "agentbrowser.com/样例/共驾时间线", render: renderCopilot },
    { id: "ctx", title: "语境阅读", desc: "翻译之外，读懂术语与语境", principle: "对应原则 · 看得见", url: "agentbrowser.com/样例/语境阅读", render: renderCtx },
    { id: "map", title: "话题地图", desc: "一眼看到大家正在聊什么", principle: "从话题出发，找到值得深读的讨论", url: "agentbrowser.com/样例/话题地图", render: renderMap }
  ];

  DEMOS.forEach(function (d, i) {
    var b = el('<button type="button" class="demo-tab" role="tab" id="tab-' + d.id + '" aria-selected="' + (i === 0) + '" aria-controls="demoBody" data-id="' + d.id + '"><span class="dt-icon">' + ICONS[d.id] + '</span><h3>' + esc(d.title) + '</h3><p>' + esc(d.desc) + '</p><span class="dt-principle">' + esc(d.principle) + '</span></button>');
    picker.appendChild(b);
    b.addEventListener("click", function () { open(d.id); });
    var ct = el('<span class="dt-chrome" data-id="' + d.id + '"><i></i>' + esc(d.title) + '</span>');
    chromeTabs.appendChild(ct);
  });

  function open(id, arg) {
    var d = DEMOS.filter(function (x) { return x.id === id; })[0];
    if (!d) return;
    if (cleanup) { cleanup(); cleanup = null; }
    picker.querySelectorAll(".demo-tab").forEach(function (t) { t.setAttribute("aria-selected", String(t.dataset.id === id)); });
    chromeTabs.querySelectorAll(".dt-chrome").forEach(function (t) { t.classList.toggle("active", t.dataset.id === id); });
    urlEl.textContent = d.url;
    body.innerHTML = "";
    cleanup = d.render(body);
    if (arg && id === "board" && body._boardRun) body._boardRun(arg);
  }
  window.__abOpenDemo = function (id, arg) {
    open(id, arg);
    document.getElementById("demos").scrollIntoView({ behavior: "smooth", block: "start" });
  };
  open("board");
})();
