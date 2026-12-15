/* Quantitative comparison (#scores): one line chart per task, drawn as inline SVG. Plain JS, no dependencies.
   The static tables under the charts are the data: every plotted value is read from its table cell, parseFloat only
   places the mark, and the tooltip shows the cell's text verbatim, so the chart and the table cannot disagree.
   Every colour comes from CSS classes on tokens (index.css), so a theme switch needs no redraw. */
(function () {
  "use strict";

  var S = [16, 20, 24, 30];                                  /* maximum disparity, % of frame width */
  var NAMES = ["StereoGraft (ours)", "DissolveStereo†", "DissolveStereo", "SVG", "StereoCrafter"];   /* fixed order */
  var ROLE = { "StereoGraft (ours)": "o", "DissolveStereo†": "d" };                /* everything else: "b" */
  /* the iSQoE axis is not zero-based, and its title says so (the MEt3R chart beside it is, and draws a real 0 baseline) */
  var CFG = {
    t2s: { metric: "iSQoE", tipName: "iSQoE", axis: "iSQoE (axis from 0.65), lower is better ↓",
      dom: [0.65, 0.85], ticks: [0.65, 0.70, 0.75, 0.80, 0.85], dec: 2 },
    v2s: { metric: "MEt3R", tipName: "MEt3R ×100", axis: "MEt3R ×100, lower is better ↓",
      dom: [0, 30], ticks: [0, 10, 20, 30], dec: 0 }
  };
  var NUM = /^-?\d+(\.\d+)?$/;
  var NS = "http://www.w3.org/2000/svg";

  function role(n) { return ROLE[n] || "b"; }

  function el(tag, attrs, text) {
    var e = document.createElementNS(NS, tag);
    Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (text != null) { e.textContent = text; }
    return e;
  }

  var mctx = null;
  function textW(str, px, weight, family) {
    mctx = mctx || document.createElement("canvas").getContext("2d");
    mctx.font = weight + " " + px + "px " + family;
    return mctx.measureText(str).width;
  }

  /* { name: [4 printed strings] } from the column's table, or null if any of the 20 values is missing or not a number */
  function readValues(col, cfg) {
    var table = col.querySelector("table[data-sc-table]");
    if (!table) { return null; }
    var v = {}, ok = true;
    NAMES.forEach(function (n) { v[n] = []; });
    S.forEach(function (s, i) {
      var tb = table.querySelector('tbody[data-s="' + s + '"]');
      var rows = tb ? tb.querySelectorAll("tr[data-m]") : [];
      NAMES.forEach(function (n) {
        var td = null;
        for (var r = 0; r < rows.length; r++) {
          if (rows[r].getAttribute("data-m") === n) { td = rows[r].querySelector('td[data-k="' + cfg.metric + '"]'); break; }
        }
        var str = td ? td.textContent.trim() : "";
        var f = parseFloat(str);
        if (!NUM.test(str) || !isFinite(f) || f < cfg.dom[0] || f > cfg.dom[1]) { ok = false; }
        v[n][i] = str;
      });
    });
    return ok ? v : null;
  }

  function Chart(col) {
    var task = col.getAttribute("data-sc"), cfg = CFG[task];
    var host = col.querySelector(".sc-plot"), live = col.querySelector("[data-sc-live]");
    var details = col.querySelector("details.sc-table"), key = col.querySelector(".sc-key");
    if (!cfg || !host) { return null; }
    var vals = readValues(col, cfg);
    if (!vals) {                                             /* never draw a partial chart: the table speaks instead */
      host.textContent = ""; host.hidden = true;
      if (details) { details.open = true; }
      return null;                                           /* the legend keeps its `hidden` from the markup */
    }
    if (key) { key.hidden = false; }                         /* hidden in the markup, so it never shows without a chart */

    var lastW = -1, cur = -1, g = null;                      /* g: geometry and marks of the current render */

    function draw() {
      var W = host.clientWidth;
      if (!W) { return; }
      lastW = W;
      /* a two-column desktop at 1440 px gives each plot 519 px, which must still get the full 300 px height */
      var narrow = W < 500 || window.innerWidth <= 560, short = W < 440;
      var H = narrow ? 260 : 300, fs = narrow ? 12 : 13;
      var family = getComputedStyle(host).fontFamily;
      /* a short plot breaks ours into "StereoGraft" over "(ours)" rather than dropping "(ours)" */
      var labels = NAMES.map(function (n) {
        return { n: n, r: role(n), lines: n === NAMES[0] && short ? ["StereoGraft", "(ours)"] : [n] };
      });
      var lh = fs + 1;                                         /* line step inside a two-line label */
      var labW = Math.max.apply(null, labels.map(function (L) {
        return Math.max.apply(null, L.lines.map(function (t) { return textW(t, fs, L.r === "o" ? 600 : 400, family); }));
      }));
      var m = { t: 26, l: narrow ? 36 : 40, r: Math.ceil(labW) + 18 };
      var ih = H - 66, iw = W - m.l - m.r;
      var d0 = cfg.dom[0], d1 = cfg.dom[1];
      /* linear in disparity (24->30 is 1.5x wider); 16 % sits 12 px in from the y axis so "16%" clears the bottom tick */
      var pad = 12;
      var x = function (s) { return m.l + pad + (s - 16) / 14 * (iw - pad); };
      var y = function (v) { return m.t + (1 - (v - d0) / (d1 - d0)) * ih; };

      host.textContent = "";
      var svg = el("svg", { width: W, height: H, viewBox: "0 0 " + W + " " + H, "aria-hidden": "true" });

      cfg.ticks.forEach(function (t) {
        var yy = Math.round(y(t)) + 0.5;
        /* a zero-based axis draws its 0 line one step darker, as a real baseline; a cut axis keeps a plain gridline */
        svg.appendChild(el("line", { "class": "sc-grid-l" + (t === 0 ? " is-zero" : ""), x1: m.l, x2: m.l + iw, y1: yy, y2: yy }));
        svg.appendChild(el("text", { "class": "sc-tick", x: m.l - 8, y: y(t) + 4, "text-anchor": "end" }, t.toFixed(cfg.dec)));
      });
      S.forEach(function (s) {
        svg.appendChild(el("text", { "class": "sc-tick", x: x(s), y: m.t + ih + 18, "text-anchor": "middle" }, s + "%"));
      });
      var xt = short ? "Max. disparity (% of frame width)" : "Maximum disparity (% of frame width)";
      var xtw = textW(xt, 12, 400, family);
      var xc = Math.min(Math.max(m.l + iw / 2, xtw / 2), W - xtw / 2);
      svg.appendChild(el("text", { "class": "sc-axt", x: xc, y: H - 4, "text-anchor": "middle" }, xt));
      svg.appendChild(el("text", { "class": "sc-axt", x: 0, y: 12, "text-anchor": "start" }, cfg.axis));

      var cross = el("line", { "class": "sc-cross", x1: 0, x2: 0, y1: m.t, y2: m.t + ih, visibility: "hidden" });
      svg.appendChild(cross);

      /* identical marks for every method; the three other baselines first, then DissolveStereo-dagger, ours on top */
      var dots = [];
      ["b", "d", "o"].forEach(function (rl) {
        NAMES.forEach(function (n) {
          if (role(n) !== rl) { return; }
          var pts = vals[n].map(function (str, i) { return [x(S[i]), y(parseFloat(str))]; });
          svg.appendChild(el("polyline", { "class": "sc-ln " + rl, points: pts.map(function (p) { return p[0] + "," + p[1]; }).join(" ") }));
          pts.forEach(function (p, i) {
            var c = el("circle", { "class": "sc-dt " + rl, cx: p[0], cy: p[1], r: 4 });
            c.__i = i; dots.push(c); svg.appendChild(c);
          });
        });
      });

      /* direct end labels at 30 %, pushed apart symmetrically where they would collide */
      labels.forEach(function (L) { L.y0 = y(parseFloat(vals[L.n][3])); L.y = L.y0; });
      labels.sort(function (a, b) { return a.y0 - b.y0; });
      var gap = fs + 3;
      var extra = function (L) { return (L.lines.length - 1) * lh; };   /* a two-line label reaches lh further down */
      for (var it = 0; it < 40; it++) {
        for (var k = 1; k < labels.length; k++) {
          var ov = gap + extra(labels[k - 1]) - (labels[k].y - labels[k - 1].y);
          if (ov > 0) { labels[k].y += ov / 2; labels[k - 1].y -= ov / 2; }
        }
      }
      var lx = x(30);
      labels.forEach(function (L) {
        L.y = Math.min(Math.max(L.y, m.t + fs / 2), m.t + ih + fs / 2 - extra(L));
        if (Math.abs(L.y - L.y0) > 2) {
          svg.appendChild(el("line", { "class": "sc-lead", x1: lx + 7, y1: L.y0, x2: lx + 13, y2: L.y }));
        }
        var cls = "sc-lab" + (L.r === "o" ? " is-ours" : L.r === "b" ? " is-base" : "");
        /* inline size so the rendered label matches the size it was measured and spaced at */
        var tx = el("text", { "class": cls, x: lx + 15, y: L.y + fs * 0.36, style: "font-size:" + fs + "px" });
        L.lines.forEach(function (line, j) { tx.appendChild(el("tspan", { x: lx + 15, dy: j ? lh : 0 }, line)); });
        svg.appendChild(tx);
      });

      host.appendChild(svg);
      var tip = document.createElement("div");
      tip.className = "sc-tip"; tip.hidden = true; tip.setAttribute("aria-hidden", "true");
      host.appendChild(tip);

      g = { W: W, H: H, m: m, iw: iw, ih: ih, x: x, cross: cross, dots: dots, tip: tip };
      if (cur >= 0 && document.activeElement === host) { show(cur, false); }
    }

    function show(i, spoken) {
      if (!g) { return; }
      cur = i;
      var cx = g.x(S[i]);
      g.cross.setAttribute("x1", cx); g.cross.setAttribute("x2", cx); g.cross.setAttribute("visibility", "visible");
      g.dots.forEach(function (c) { c.setAttribute("r", c.__i === i ? 5 : 4); });

      /* on a narrow plot the readout would cover most of the marks, so it sits under the plot, full width, over the
         caption (transient); its header drops "lower is better", which the axis title already says, to stay on one line */
      var below = g.W < 420;
      var tip = g.tip;
      tip.textContent = "";
      var h = document.createElement("p");
      h.className = "h"; h.textContent = cfg.tipName + " at " + S[i] + "% of width" + (below ? "" : " · lower is better");
      tip.appendChild(h);
      NAMES.forEach(function (n) {
        var r = document.createElement("div"), key = document.createElement("i"), b = document.createElement("b"), sp = document.createElement("span");
        r.className = "r"; key.className = role(n);
        b.textContent = vals[n][i];                          /* the printed string, verbatim */
        sp.textContent = n;
        r.appendChild(key); r.appendChild(b); r.appendChild(sp);
        tip.appendChild(r);
      });
      tip.hidden = false;
      if (below) {
        tip.style.left = "0px"; tip.style.right = "0px"; tip.style.top = (g.H + 6) + "px";
      } else {
        tip.style.right = "auto";
        var tw = tip.offsetWidth, left = cx + 14;
        if (left + tw > g.W) { left = cx - 14 - tw; }
        left = Math.max(0, Math.min(left, g.W - tw));
        tip.style.left = left + "px"; tip.style.top = g.m.t + "px";
      }

      if (spoken && live) {
        live.textContent = cfg.tipName + " at " + S[i] + "% of width, lower is better. " +
          NAMES.map(function (n) { return n + " " + vals[n][i]; }).join("; ") + ".";
      }
    }

    function hide() {
      if (!g) { return; }
      g.cross.setAttribute("visibility", "hidden");
      g.dots.forEach(function (c) { c.setAttribute("r", 4); });
      g.tip.hidden = true;
    }

    function nearest(e) {                                    /* index of the nearest setting, or -1 outside the plot */
      if (!g) { return -1; }
      var px = e.clientX - host.getBoundingClientRect().left;
      if (px < g.m.l - 20 || px > g.m.l + g.iw + 20) { return -1; }
      var best = 0;
      S.forEach(function (s, i) { if (Math.abs(g.x(s) - px) < Math.abs(g.x(S[best]) - px)) { best = i; } });
      return best;
    }

    host.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch") { return; }
      var i = nearest(e);
      if (i < 0) { hide(); } else { show(i, false); }
    });
    host.addEventListener("pointerleave", function (e) { if (e.pointerType !== "touch") { hide(); } });
    host.addEventListener("pointerdown", function (e) {
      if (e.pointerType !== "touch") { return; }
      var i = nearest(e);
      if (i < 0) { hide(); } else { show(i, false); }
    });
    document.addEventListener("pointerdown", function (e) { if (!host.contains(e.target)) { hide(); } });

    host.addEventListener("focus", function () {
      var kb = false;
      try { kb = host.matches(":focus-visible"); } catch (err) { kb = false; }
      show(cur < 0 ? S.length - 1 : cur, kb);
    });
    host.addEventListener("blur", hide);
    host.addEventListener("keydown", function (e) {
      var k = e.key, i = cur < 0 ? S.length - 1 : cur;
      if (k === "ArrowLeft" || k === "ArrowRight") {
        e.preventDefault();
        show(Math.max(0, Math.min(S.length - 1, i + (k === "ArrowRight" ? 1 : -1))), true);
      } else if (k === "Home") {
        e.preventDefault(); show(0, true);
      } else if (k === "End") {
        e.preventDefault(); show(S.length - 1, true);
      } else if (k === "Escape") {
        hide();
      }
    });

    return {
      host: host,
      draw: draw,
      resized: function () { if (host.clientWidth !== lastW) { draw(); } }
    };
  }

  function init() {
    var charts = [];
    Array.prototype.forEach.call(document.querySelectorAll("#scores .sc-col[data-sc]"), function (col) {
      var c = Chart(col);
      if (c) { charts.push(c); c.draw(); }
    });
    if (!charts.length) { return; }
    if (document.fonts && document.fonts.ready) {            /* re-measure the end labels once the web font is in */
      var redraw = function () { charts.forEach(function (c) { c.draw(); }); };
      document.fonts.ready.then(redraw);
      if (document.fonts.addEventListener) { document.fonts.addEventListener("loadingdone", redraw); }
    }
    if ("ResizeObserver" in window) {
      var ro = new ResizeObserver(function () { charts.forEach(function (c) { c.resized(); }); });
      charts.forEach(function (c) { ro.observe(c.host); });
    } else {
      window.addEventListener("resize", function () { charts.forEach(function (c) { c.resized(); }); });
    }
  }

  if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", init); } else { init(); }
})();
