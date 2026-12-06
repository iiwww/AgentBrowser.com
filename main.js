/* AgentBrowser · 首屏 3D 与页面交互
 * 3D 球体由 CSS 3D 变换构成（窗口卡片、光环、核心），连线由 Canvas 2D 投影绘制。
 * 不依赖任何第三方库。 */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------------- 3D 首屏 ---------------- */
  var scene = document.getElementById("scene");
  var stage = document.getElementById("stage");
  var wins = document.getElementById("wins");
  var coreWrap = document.getElementById("coreWrap");
  var canvas = document.getElementById("net");
  var hero = document.getElementById("hero");
  if (!scene || !stage) return;

  var ctx = canvas.getContext("2d");
  var D = 1200;            // 与 CSS perspective 保持一致
  var R_WIN = 300;         // 窗口卡片球面半径
  var R_NET = 205;         // 连线节点球面半径
  var GOLDEN = Math.PI * (3 - Math.sqrt(5));

  var PALETTE = [
    { c: "#5b8cff", tag: "读询盘" },
    { c: "#ff7a59", tag: "待你确认" },
    { c: "#2ec4a0", tag: "已摘录" },
    { c: "#f5b544", tag: "核对中" },
    { c: "#9b7bff", tag: "已生成草稿" }
  ];

  // 窗口卡片：斐波那契球面分布，法线朝外
  var N_WIN = 18;
  for (var i = 0; i < N_WIN; i++) {
    var y = 1 - ((i + 0.5) / N_WIN) * 2;
    var r = Math.sqrt(Math.max(0, 1 - y * y));
    var th = GOLDEN * i;
    var x = Math.cos(th) * r, z = Math.sin(th) * r;
    var yaw = Math.atan2(x, z) * 180 / Math.PI;
    var pitch = -Math.asin(y) * 180 / Math.PI;
    var p = PALETTE[i % PALETTE.length];
    var w = document.createElement("div");
    w.className = "win";
    w.style.setProperty("--w-color", p.c);
    w.style.setProperty("--w-tint", p.c + "3d");
    w.style.setProperty("--w-glow", p.c + "66");
    w.style.transform =
      "translate3d(" + (x * R_WIN).toFixed(1) + "px," + (y * R_WIN).toFixed(1) + "px," + (z * R_WIN).toFixed(1) + "px)" +
      " rotateY(" + yaw.toFixed(2) + "deg) rotateX(" + pitch.toFixed(2) + "deg)";
    var lw = [70, 88, 56][i % 3];
    w.innerHTML = '<div class="win-bar"><i></i><i></i><i></i><span class="win-url"></span></div>' +
      '<div class="win-line w80"></div><div class="win-line" style="width:' + lw + '%"></div><div class="win-line w60"></div>' +
      '<span class="win-tag">' + p.tag + "</span>";
    wins.appendChild(w);
  }

  // 连线节点
  var N_NET = 84, nodes = [];
  for (var j = 0; j < N_NET; j++) {
    var ny = 1 - ((j + 0.5) / N_NET) * 2;
    var nr = Math.sqrt(Math.max(0, 1 - ny * ny));
    var nth = GOLDEN * j;
    nodes.push({ x: Math.cos(nth) * nr * R_NET, y: ny * R_NET, z: Math.sin(nth) * nr * R_NET, px: 0, py: 0, pz: 0 });
  }
  var LINK_DIST = R_NET * 0.52, LINK_DIST2 = LINK_DIST * LINK_DIST, links = [];
  for (var a = 0; a < N_NET; a++) for (var b = a + 1; b < N_NET; b++) {
    var dx = nodes[a].x - nodes[b].x, dy = nodes[a].y - nodes[b].y, dz = nodes[a].z - nodes[b].z;
    if (dx * dx + dy * dy + dz * dz < LINK_DIST2) links.push([a, b]);
  }

  var S = {
    rx: -12, ry: 0, trx: -12, tryy: 0,
    vx: 0, vy: 0,
    zoom: 1, tzoom: 1,
    parx: 0, pary: 0, tparx: 0, tpary: 0,
    auto: !reduceMotion, dragging: false, lastX: 0, lastY: 0, lastTouch: 0, visible: true, base: 1, userZoomed: false
  };
  var W = 0, H = 0, CX = 0, CY = 0;

  function resize() {
    var rect = scene.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = rect.width; H = rect.height; CX = W / 2; CY = H / 2;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // 小屏幕下整体缩小一些，避免球体被裁切
    S.base = W < 520 ? 0.56 : 1;
    if (!S.userZoomed) S.zoom = S.tzoom = S.base;
  }
  resize();

  function project(n, rx, ry, s) {
    var ca = Math.cos(ry), sa = Math.sin(ry), cb = Math.cos(rx), sb = Math.sin(rx);
    // 先绕 Y 轴，再绕 X 轴（与 CSS rotateX(...) rotateY(...) 的顺序一致）
    var x1 = n.x * ca + n.z * sa, z1 = -n.x * sa + n.z * ca;
    var y2 = n.y * cb - z1 * sb, z2 = n.y * sb + z1 * cb;
    var f = D / Math.max(60, D - z2 * s);
    n.px = x1 * s * f; n.py = y2 * s * f; n.pz = z2 * s;
  }

  function drawNet(rx, ry, s) {
    ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < N_NET; i++) project(nodes[i], rx, ry, s);
    ctx.lineWidth = 1;
    for (var k = 0; k < links.length; k++) {
      var p = nodes[links[k][0]], q = nodes[links[k][1]];
      var depth = ((p.pz + q.pz) / 2) / (R_NET * s); // -1 ~ 1
      var alpha = 0.06 + Math.max(0, depth) * 0.34;
      ctx.strokeStyle = "rgba(159,188,255," + alpha.toFixed(3) + ")";
      ctx.beginPath();
      ctx.moveTo(CX + p.px, CY + p.py);
      ctx.lineTo(CX + q.px, CY + q.py);
      ctx.stroke();
    }
    for (var m = 0; m < N_NET; m++) {
      var n = nodes[m];
      var d = n.pz / (R_NET * s);
      var rad = 1.1 + Math.max(0, d) * 1.6;
      ctx.fillStyle = d > 0.2 ? "rgba(255,180,159," + (0.35 + d * 0.5).toFixed(3) + ")" : "rgba(159,188,255," + (0.2 + Math.max(0, d + 1) * 0.25).toFixed(3) + ")";
      ctx.beginPath(); ctx.arc(CX + n.px, CY + n.py, rad, 0, Math.PI * 2); ctx.fill();
    }
  }

  var frame = 0;
  function loop(now) {
    frame = requestAnimationFrame(loop);
    if (!S.visible) return;
    if (!S.dragging) {
      S.tryy += S.vx; S.trx += S.vy; S.vx *= 0.94; S.vy *= 0.94;
      if (S.auto && !reduceMotion && now - S.lastTouch > 2500) S.tryy += 0.07;
    }
    S.trx = Math.max(-78, Math.min(78, S.trx));
    S.rx += (S.trx - S.rx) * 0.08;
    S.ry += ((S.tryy - S.ry) % 360) * 0.08;
    S.zoom += (S.tzoom - S.zoom) * 0.1;
    S.parx += (S.tparx - S.parx) * 0.04;
    S.pary += (S.tpary - S.pary) * 0.04;
    var rx = S.rx + S.pary, ry = S.ry + S.parx;
    stage.style.transform = "rotateX(" + rx.toFixed(3) + "deg) rotateY(" + ry.toFixed(3) + "deg) scale(" + S.zoom.toFixed(3) + ")";
    coreWrap.style.transform = "rotateY(" + (-ry).toFixed(3) + "deg) rotateX(" + (-rx).toFixed(3) + "deg)";
    drawNet(rx * Math.PI / 180, ry * Math.PI / 180, S.zoom);
  }

  /* 交互 */
  scene.addEventListener("pointerdown", function (e) {
    S.dragging = true; S.lastX = e.clientX; S.lastY = e.clientY; S.lastTouch = performance.now();
    S.vx = S.vy = 0;
    scene.classList.add("dragging");
    try { scene.setPointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
  });
  scene.addEventListener("pointermove", function (e) {
    if (!S.dragging) return;
    var dx = e.clientX - S.lastX, dy = e.clientY - S.lastY;
    S.lastX = e.clientX; S.lastY = e.clientY;
    S.tryy += dx * 0.32; S.trx -= dy * 0.32;
    S.vx = dx * 0.08; S.vy = -dy * 0.08;
    S.lastTouch = performance.now();
  });
  function endDrag() { S.dragging = false; scene.classList.remove("dragging"); S.lastTouch = performance.now(); }
  scene.addEventListener("pointerup", endDrag);
  scene.addEventListener("pointercancel", endDrag);
  scene.addEventListener("lostpointercapture", endDrag);

  scene.addEventListener("wheel", function (e) {
    e.preventDefault();
    var next = Math.max(S.base * 0.75, Math.min(1.6, S.tzoom - e.deltaY * 0.0012));
    S.tzoom = next; S.userZoomed = true;
    S.lastTouch = performance.now();
  }, { passive: false });

  window.addEventListener("mousemove", function (e) {
    if (S.dragging || reduceMotion) return;
    S.tparx = (e.clientX / window.innerWidth - 0.5) * 9;
    S.tpary = (e.clientY / window.innerHeight - 0.5) * -7;
  }, { passive: true });

  var btnAuto = document.getElementById("btnAuto");
  var btnReset = document.getElementById("btnReset");
  if (btnAuto) btnAuto.addEventListener("click", function () {
    S.auto = !S.auto;
    btnAuto.textContent = "自动旋转：" + (S.auto ? "开" : "关");
    btnAuto.setAttribute("aria-pressed", String(S.auto));
  });
  if (btnReset) btnReset.addEventListener("click", function () {
    S.trx = -12; S.tryy = 0; S.tzoom = S.base; S.userZoomed = false; S.vx = S.vy = 0; S.lastTouch = performance.now();
  });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      S.visible = entries[0].isIntersecting && !document.hidden;
    }, { threshold: 0 }).observe(scene);
  }
  document.addEventListener("visibilitychange", function () { S.visible = !document.hidden; });
  window.addEventListener("resize", resize);

  if (reduceMotion) {
    // 减少动态时只渲染一次静态画面
    S.rx = S.trx; S.ry = S.tryy;
    stage.style.transform = "rotateX(-12deg) scale(1)";
    coreWrap.style.transform = "rotateY(12deg)";
    drawNet(-12 * Math.PI / 180, 0, 1);
  } else {
    requestAnimationFrame(loop);
  }

  /* ---------------- 导航状态 ---------------- */
  var nav = document.getElementById("nav");
  function onScroll() { nav.classList.toggle("scrolled", window.scrollY > 40); }
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  /* ---------------- 滚动出现 ---------------- */
  var reveals = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && !reduceMotion) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    reveals.forEach(function (n) { io.observe(n); });
  } else {
    reveals.forEach(function (n) { n.classList.add("in"); });
  }
})();
