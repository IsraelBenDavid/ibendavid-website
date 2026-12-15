/* StereoGraft page: config rendering, theme, the anaglyph / side-by-side switch, stereo video slots, result carousels,
   comparisons, lightbox, top bar, scroll reveal, BibTeX copy. */
(function () {
  "use strict";
  var SG = window.SG;
  var C = window.SG_CONFIG || {};
  var root = document.documentElement;
  var draft = C.draft !== false;
  var store = {
    get: function (k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* private mode */ } }
  };
  var BACKBONE = { wan21: "Wan 2.1", ltx23: "LTX-2.3" };
  function $(s, el) { return (el || document).querySelector(s); }
  function $$(s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); }
  function h(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) { e.className = cls; }
    if (text != null) { e.textContent = text; }
    return e;
  }
  function placeholder(text) { var s = h("span", "is-placeholder", text); return s; }

  /* ------------------------------------------------------------------ header from config */
  (function header() {
    var A = $("#authors"), F = $("#affiliations");
    (C.authors || []).forEach(function (a, i) {
      var span = h("span", "author");
      var name = a.name || "";
      var el;
      if (!name) { el = draft ? placeholder("Author " + (i + 1)) : null; }
      else if (a.url) { el = h("a", null, name); el.href = a.url; el.target = "_blank"; el.rel = "noopener"; }
      else { el = h("span", null, name); }
      if (!el) { return; }
      span.appendChild(el);
      var sup = (a.affil || []).join(",") + (a.mark || "");
      if (sup) { span.appendChild(h("sup", null, sup)); }
      if (A.childNodes.length) { A.appendChild(document.createTextNode(" ")); }
      A.appendChild(span);
    });
    (C.affiliations || []).forEach(function (f, i) {
      if (!f && !draft) { return; }
      var s = h("span");
      s.appendChild(h("sup", null, String(i + 1)));
      s.appendChild(f ? document.createTextNode(f) : placeholder("Affiliation " + (i + 1)));
      F.appendChild(s);
    });
    if (C.authorNotes) { var n = $("#author-notes"); n.textContent = C.authorNotes; n.hidden = false; }
    var V = $("#venue");
    if (C.venue) { V.textContent = C.venue; V.hidden = false; }
    else if (draft && !(C.authors || []).some(function (a) { return a.name; })) { V.appendChild(placeholder("Venue and date")); V.hidden = false; }
    $$("#links [data-link]").forEach(function (a) {
      var url = (C.links || {})[a.getAttribute("data-link")];
      if (url) { a.href = url; a.target = "_blank"; a.rel = "noopener"; }
      else { a.classList.add("is-disabled"); a.setAttribute("aria-disabled", "true"); a.removeAttribute("href"); a.title = "Coming soon"; }
    });
    $("#bib-code").textContent = C.bibtex || "";
    var ack = $("#ack-text");
    if (C.acknowledgements) { ack.textContent = C.acknowledgements; }
    else if (draft) { ack.appendChild(placeholder("Acknowledgements go here.")); }
    else { $("#acknowledgements").hidden = true; }
  })();

  /* ------------------------------------------------------------------ anaglyph title: its second copy (CSS ::after) repeats the text */
  $$(".ana").forEach(function (e) { e.setAttribute("data-text", e.textContent.replace(/\s+/g, " ").trim()); });

  /* ------------------------------------------------------------------ theme */
  function themeUI() {
    var dark = root.getAttribute("data-theme") === "dark";
    $$(".theme-btn").forEach(function (b) { b.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode"); });
  }
  $$(".theme-btn").forEach(function (b) {
    b.addEventListener("click", function () {
      var t = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", t);
      store.set("sg-theme", t);
      themeUI();
      SG.themeChanged();
    });
  });
  themeUI();

  /* ------------------------------------------------------------------ stereo video slots */
  var view = root.getAttribute("data-view") === "sbs" ? "sbs" : "ana";
  var slots = [];
  function sectionOf(el) { return el.closest("[data-view-scope]"); }
  function modeFor(el) {
    var s = sectionOf(el);
    var o = s ? s.getAttribute("data-view") : null;
    return o === "sbs" || o === "ana" ? o : view;
  }
  function playV(v) { var p = v.play(); if (p && p.catch) { p.catch(function () {}); } }
  function seek(v, t) { try { v.currentTime = t; } catch (e) { /* not ready */ } }

  var ICON_VIDEO = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/></svg>';

  function Slot(o) {
    // o: { base: "media/t2s/wan21_720p_1", ar, label, meta, text, quote, files: {a,s,pa,ps} (optional), ours }
    var self = this;
    this.o = o;
    var ext = C.posterExt || "jpg";
    var f = o.files || {};
    this.url = {
      ana: f.a || o.base + "_anaglyph.mp4",
      sbs: f.s || o.base + "_sbs.mp4",
      pana: f.pa || o.base + "_anaglyph." + ext,
      psbs: f.ps || o.base + "_sbs." + ext
    };
    this.el = h("figure", "sv" + (o.ours ? " is-ours" : "") + (o.hero ? " sv-hero" : ""));
    var box = (this.box = h("div", "sv-box"));
    box.tabIndex = 0;
    box.setAttribute("role", "button");
    box.setAttribute("aria-label", "Enlarge: " + (o.label || "video"));
    this.setAr(o.ar || 16 / 9);
    var v = (this.v = document.createElement("video"));
    v.muted = true; v.loop = true; v.playsInline = true; v.preload = "none";
    v.setAttribute("muted", ""); v.setAttribute("playsinline", ""); v.setAttribute("disablepictureinpicture", "");
    box.appendChild(v);
    var ph = (this.ph = h("div", "sv-ph"));
    ph.innerHTML = ICON_VIDEO;
    if (draft) {
      ph.appendChild(h("span", "ph-title", o.phTitle || o.label || "Video"));
      this.phFile = h("span", "ph-file", "");
      ph.appendChild(this.phFile);
    }
    box.appendChild(ph);
    this.el.appendChild(box);
    if (o.meta || o.text != null) {
      var cap = h("figcaption");
      if (o.meta) { cap.appendChild(h("span", "sv-meta", o.meta)); }
      if (o.text) { cap.appendChild(h("span", "sv-text", o.quote ? "“" + o.text + "”" : o.text)); }
      else if (draft && o.textPlaceholder) { var t = h("span", "sv-text"); t.appendChild(placeholder(o.textPlaceholder)); cap.appendChild(t); }
      this.el.appendChild(cap);
    }
    this.loaded = false; this.missing = {}; this.playing = false; this.wantPlay = false;
    v.addEventListener("loadedmetadata", function () {
      if (v.videoWidth && v.videoHeight) {
        var r = v.videoWidth / v.videoHeight;
        self.setAr(self.mode === "sbs" ? r / 2 : r);
      }
    });
    v.addEventListener("loadeddata", function () { self.el.classList.add("is-ready"); });
    v.addEventListener("error", function () {
      self.missing[self.mode] = true;
      self.el.classList.remove("is-ready");
      self.el.classList.add("is-missing");
    });
    box.addEventListener("click", function () { if (self.el.classList.contains("is-ready") || self.el.classList.contains("has-poster")) { Lightbox.open(self); } });
    box.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); Lightbox.open(self); } });
    this.mode = null;
    slots.push(this);
  }
  Slot.prototype.setAr = function (r) {
    this.ar = r;
    this.box.style.setProperty("--ar", String(r));
    this.box.style.setProperty("--ar2", String(2 * r));
  };
  Slot.prototype.src = function () { return this.mode === "sbs" ? this.url.sbs : this.url.ana; };
  Slot.prototype.poster = function () { return this.mode === "sbs" ? this.url.psbs : this.url.pana; };
  Slot.prototype.refreshMode = function () {
    var m = this.forceMode || modeFor(this.el);          /* forceMode: intro.js plays the anaglyph in the full-window hero */
    if (m === this.mode) { return false; }
    this.mode = m;
    this.el.setAttribute("data-mode", m);
    if (this.phFile) { this.phFile.textContent = this.src(); }
    return true;
  };
  Slot.prototype.setPoster = function () {
    var self = this, p = this.poster();
    if (this.postered === p) { return; }
    this.postered = p;
    var im = new Image();
    im.onload = function () { if (self.poster() === p) { self.v.poster = p; self.el.classList.add("has-poster"); } };
    im.onerror = function () { if (self.poster() === p) { self.v.removeAttribute("poster"); self.el.classList.remove("has-poster"); } };
    im.src = p;
  };
  Slot.prototype.load = function () {
    this.refreshMode();
    this.setPoster();
    if (this.loaded || this.missing[this.mode]) { return; }
    this.loaded = true;
    this.v.preload = "auto";
    this.v.src = this.src();
  };
  Slot.prototype.unload = function () {
    if (!this.loaded) { return; }
    this.loaded = false; this.playing = false;
    this.v.pause(); this.v.removeAttribute("src"); this.v.preload = "none";
    try { this.v.load(); } catch (e) { /* ignore */ }
    this.el.classList.remove("is-ready");
  };
  Slot.prototype.play = function () {
    this.load();
    if (this.missing[this.mode]) { return; }
    this.playing = true; playV(this.v);
  };
  Slot.prototype.pause = function () { this.playing = false; this.v.pause(); };
  Slot.prototype.viewChanged = function () {
    if (!this.refreshMode()) { return; }
    if (this.posterOn !== false) { this.setPoster(); }     /* carousels fetch posters only for the slides around the current one */
    this.el.classList.remove("is-missing");
    if (!this.loaded) { return; }
    if (this.missing[this.mode]) { this.v.removeAttribute("src"); this.el.classList.remove("is-ready"); return; }
    var t = this.v.currentTime || 0, was = !this.v.paused || this.playing;
    this.el.classList.remove("is-ready");
    this.v.src = this.src();
    var v = this.v;
    v.addEventListener("loadedmetadata", function () { seek(v, Math.min(t, (v.duration || t + 1) - 0.05)); if (was) { playV(v); } }, { once: true });
  };
  Slot.prototype.destroy = function () {
    this.unload();
    var i = slots.indexOf(this);
    if (i >= 0) { slots.splice(i, 1); }
    if (nearObs) { nearObs.unobserve(this.el); actObs.unobserve(this.el); }
  };

  var nearObs = null, actObs = null, byEl = new Map();
  if ("IntersectionObserver" in window) {
    nearObs = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var s = byEl.get(e.target); if (!s) { return; }
        if (e.isIntersecting) { s.load(); } else { s.unload(); }
      });
    }, { rootMargin: "600px 0px 600px 0px" });
    actObs = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var s = byEl.get(e.target); if (!s || s.group) { return; }
        if (e.isIntersecting) { if (!s.held) { s.play(); } } else { s.pause(); }
      });
    }, { threshold: 0.45 });
  }
  function watch(slot) {
    byEl.set(slot.el, slot);
    slot.refreshMode();
    if (nearObs) { nearObs.observe(slot.el); actObs.observe(slot.el); } else { slot.load(); }
  }

  /* ------------------------------------------------------------------ teaser */
  (function teaser() {
    var t = C.teaser || { id: "teaser" };
    var host = $("#teaser-slot");
    host.setAttribute("data-view-scope", "");
    var s = new Slot({ base: "media/teaser/" + t.id, ar: t.ar || 16 / 9, label: "Teaser", phTitle: "Teaser video", hero: true });
    host.appendChild(s.el);
    var meta = h("div", "hero-meta");
    var cap = h("p", "hero-caption");
    if (t.caption) {
      cap.innerHTML = '<svg class="glasses" viewBox="0 0 34 14" aria-hidden="true"><rect class="gl-l" x="1" y="2" width="13" height="10" rx="3"/><rect class="gl-r" x="20" y="2" width="13" height="10" rx="3"/><path d="M14 6c1.5-1.6 4.5-1.6 6 0"/></svg>';
      cap.appendChild(document.createTextNode(t.caption));
    } else if (draft) { cap.appendChild(placeholder("Teaser caption")); }
    meta.appendChild(cap);
    var seg = h("div", "seg");
    seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "View of the teaser");
    seg.innerHTML = '<span class="seg-label">View</span><button type="button" data-view="ana">Anaglyph</button><button type="button" data-view="sbs">Side by side</button>';
    meta.appendChild(seg);
    host.appendChild(meta);
    host.style.setProperty("--hero-ar", String(t.ar || 16 / 9));
    s.v.addEventListener("loadedmetadata", function () { host.style.setProperty("--hero-ar", String(s.ar)); });
    watch(s);
    SG.teaser = s;                                         /* for intro.js */
  })();

  /* ------------------------------------------------------------------ galleries */
  function pickerButtons(el, values, labels, current, onPick) {
    el.innerHTML = "";
    if (values.length < 2) { el.hidden = true; return; }
    el.hidden = false;
    values.forEach(function (v) {
      var b = h("button", null, labels[v] || v);
      b.type = "button";
      b.setAttribute("aria-pressed", v === current ? "true" : "false");
      b.addEventListener("click", function () {
        $$("button", el).forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
        onPick(v);
      });
      el.appendChild(b);
    });
  }
  function uniq(list, key) {
    var out = [];
    list.forEach(function (x) { if (x[key] && out.indexOf(x[key]) < 0) { out.push(x[key]); } });
    return out;
  }

  /* ------------------------------------------------------------------ result carousels (text-to-stereo, video-to-stereo)
     One video at a time. Every slide of the current filter sits in the same grid cell, so the stage is as tall as the
     tallest of them and the page does not move between slides; the captions are stacked the same way under it.
     Only the current slide loads its video (and only near the viewport) and plays it (only while it is visible); the
     slides on either side fetch their posters, the rest fetch nothing. No auto-advance: a slide changes only when asked. */
  var ICON_PREV = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3.5 5.5 8l4.5 4.5"/></svg>';
  var ICON_NEXT = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5"/></svg>';
  var THUMB_AR = 16 / 9;                                     /* keep in step with .car-thumb in index.css */
  var carN = 0;

  function Carousel(host, list, name) {
    var self = this, n = list.length, uid = "car" + (++carN);
    this.n = n; this.i = 0; this.near = !("IntersectionObserver" in window); this.seen = this.near;
    this.slots = []; this.caps = []; this.thumbs = []; this.swiped = 0; this.imgs = false;

    var el = (this.el = h("div", "car" + (n < 2 ? " is-single" : "")));
    el.setAttribute("role", "region");
    el.setAttribute("aria-roledescription", "carousel");
    el.setAttribute("aria-label", name);
    var stage = (this.stage = h("div", "car-stage"));
    stage.id = uid + "-stage";
    var bar = h("div", "car-bar");
    var caps = h("div", "car-caps");
    var ctl = (this.ctl = h("div", "car-ctl"));
    var row = (this.row = h("div", "car-thumbs"));
    var rowIn = h("div", "car-thumbs-in");
    rowIn.setAttribute("role", "group"); rowIn.setAttribute("aria-label", "Videos in this section");
    row.appendChild(rowIn);

    /* the narrowest video decides the carousel's width: at the height cap it then fills the width exactly */
    el.style.setProperty("--car-ar", String(Math.min.apply(null, list.map(function (o) { return o.ar || 16 / 9; }))));

    list.forEach(function (o, k) {
      var s = new Slot(o);
      s.posterOn = false;
      s.el.classList.add("car-slide");
      s.el.setAttribute("role", "group");
      s.el.setAttribute("aria-roledescription", "slide");
      s.el.setAttribute("aria-label", (k + 1) + " of " + n + (o.meta ? ": " + o.meta : ""));
      var fc = $("figcaption", s.el), cap = h("div", "car-cap");
      cap.id = uid + "-cap" + k;
      if (fc) { while (fc.firstChild) { cap.appendChild(fc.firstChild); } fc.remove(); s.el.setAttribute("aria-describedby", cap.id); }
      stage.appendChild(s.el); caps.appendChild(cap);
      self.slots.push(s); self.caps.push(cap);

      var t = h("button", "car-thumb");
      t.type = "button";
      t.setAttribute("aria-label", "Video " + (k + 1) + " of " + n + (o.meta ? ", " + o.meta : ""));
      t.setAttribute("aria-controls", stage.id);
      var im = document.createElement("img");
      im.alt = ""; im.decoding = "async"; im.draggable = false;
      im.setAttribute("data-src", s.url.psbs);              /* the left half of the side-by-side poster: the plain left view */
      var r = o.ar || 16 / 9;
      im.style.objectPosition = (100 * SG.clamp((r - THUMB_AR) / (2 * (2 * r - THUMB_AR)), 0, 0.5)).toFixed(2) + "% 50%";
      im.addEventListener("error", function () { t.classList.add("no-img"); });
      t.appendChild(im);
      t.appendChild(h("span", "car-thumb-n", String(k + 1)));
      t.addEventListener("click", function () { self.go(k); });
      rowIn.appendChild(t); self.thumbs.push(t);
    });

    var count = (this.count = h("span", "car-count"));
    count.setAttribute("aria-hidden", "true");
    var live = (this.live = h("span", "sr-only"));
    live.setAttribute("aria-live", "polite"); live.setAttribute("aria-atomic", "true");
    function arrow(cls, label, icon, d) {
      var b = h("button", "car-btn " + cls);
      b.type = "button"; b.innerHTML = icon;
      b.setAttribute("aria-label", label); b.setAttribute("aria-controls", stage.id);
      b.addEventListener("click", function () { self.go(self.i + d); });
      return b;
    }
    ctl.appendChild(count);
    ctl.appendChild(arrow("car-prev", "Previous video", ICON_PREV, -1));
    ctl.appendChild(arrow("car-next", "Next video", ICON_NEXT, 1));
    ctl.appendChild(live);
    bar.appendChild(caps); bar.appendChild(ctl);
    el.appendChild(stage); el.appendChild(bar); el.appendChild(row);
    if (n < 2) { ctl.hidden = true; row.hidden = true; }
    host.appendChild(el);

    /* keyboard: left / right anywhere inside the carousel; Home / End on the thumbnails (one tab stop, roving) */
    el.addEventListener("keydown", function (e) {
      if (self.n < 2 || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) { return; }
      var onThumb = !!(e.target.classList && e.target.classList.contains("car-thumb")), to = null;
      if (e.key === "ArrowLeft") { to = self.i - 1; }
      else if (e.key === "ArrowRight") { to = self.i + 1; }
      else if (onThumb && e.key === "Home") { to = 0; }
      else if (onThumb && e.key === "End") { to = self.n - 1; }
      if (to === null) { return; }
      e.preventDefault();
      self.go(to, onThumb);
    });

    /* swipe on the stage; vertical drags still scroll the page (touch-action: pan-y in the CSS) */
    var sx = 0, sy = 0, st = 0, track = false;
    stage.addEventListener("touchstart", function (e) {
      track = self.n > 1 && e.touches.length === 1;
      if (track) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; st = Date.now(); }
    }, { passive: true });
    stage.addEventListener("touchcancel", function () { track = false; }, { passive: true });
    stage.addEventListener("touchend", function (e) {
      if (!track) { return; }
      track = false;
      var p = e.changedTouches[0], dx = p.clientX - sx, dy = p.clientY - sy;
      if (Math.abs(dx) >= 40 && Math.abs(dx) > 1.4 * Math.abs(dy) && Date.now() - st < 1000) {
        self.swiped = Date.now();
        self.go(self.i + (dx < 0 ? 1 : -1));
      }
    }, { passive: true });
    stage.addEventListener("click", function (e) {        /* a swipe must not also open the viewer */
      if (Date.now() - self.swiped < 600) { e.stopPropagation(); e.preventDefault(); }
    }, true);

    if (!this.near) {
      this.ioNear = new IntersectionObserver(function (es) { es.forEach(function (e) { self.near = e.isIntersecting; self.wake(); }); },
        { rootMargin: "600px 0px 600px 0px" });
      this.ioSeen = new IntersectionObserver(function (es) { es.forEach(function (e) { self.seen = e.isIntersecting; self.wake(); }); },
        { threshold: 0.45 });
      this.ioNear.observe(el); this.ioSeen.observe(stage);
    }
    this.show(null, false);
  }
  Carousel.prototype.go = function (k, focusThumb) {
    var n = this.n;
    if (n < 2) { return; }
    k = ((k % n) + n) % n;                                   /* wraps: next after the last is the first */
    if (k !== this.i) {
      var old = this.slots[this.i];
      this.i = k;
      this.show(old, true);
    }
    if (focusThumb) { this.thumbs[k].focus(); }
  };
  Carousel.prototype.show = function (old, user) {
    var self = this, k = this.i, n = this.n;
    this.slots.forEach(function (s, j) {
      var on = j === k, d = Math.abs(j - k);
      s.el.classList.toggle("is-current", on);
      s.el.inert = !on;
      s.el.setAttribute("aria-hidden", on ? "false" : "true");
      self.caps[j].classList.toggle("is-current", on);
      self.caps[j].setAttribute("aria-hidden", on ? "false" : "true");
      self.thumbs[j].setAttribute("aria-current", on ? "true" : "false");
      self.thumbs[j].tabIndex = on ? 0 : -1;
      s.posterOn = on || d === 1 || d === n - 1;             /* the current slide and its two neighbours */
    });
    if (old && old !== this.slots[k]) { old.unload(); }
    this.count.textContent = (k + 1) + " / " + n;
    if (user) { this.live.textContent = "Video " + (k + 1) + " of " + n; }
    this.wake();
    this.reveal(this.thumbs[k], user);
  };
  /* bring the current thumbnail into its row, scrolling only the row */
  Carousel.prototype.reveal = function (t, smooth) {
    var row = this.row;
    if (!t || row.scrollWidth <= row.clientWidth + 1) { return; }
    var left = t.offsetLeft - (row.clientWidth - t.offsetWidth) / 2;
    left = SG.clamp(left, 0, row.scrollWidth - row.clientWidth);
    if (row.scrollTo) { row.scrollTo({ left: left, behavior: smooth && !SG.reduced ? "smooth" : "auto" }); } else { row.scrollLeft = left; }
  };
  /* apply near / seen: load the current video near the viewport, play it while visible */
  Carousel.prototype.wake = function () {
    var cur = this.slots[this.i];
    if (!cur) { return; }
    if (!this.near) { cur.unload(); return; }
    if (!this.imgs) {
      this.imgs = true;
      this.thumbs.forEach(function (t) { var im = t.firstChild; im.src = im.getAttribute("data-src"); });
      this.reveal(this.thumbs[this.i], false);
    }
    this.slots.forEach(function (s) { if (s.posterOn && s !== cur) { s.refreshMode(); s.setPoster(); } });
    cur.load();
    if (this.seen) { cur.play(); } else { cur.pause(); }
  };
  Carousel.prototype.destroy = function () {
    if (this.ioNear) { this.ioNear.disconnect(); this.ioSeen.disconnect(); }
    this.slots.forEach(function (s) { s.destroy(); });
    this.slots = [];
    this.el.remove();
  };

  function Gallery(section, items, kind) {
    var self = this;
    this.section = section; this.items = items || []; this.kind = kind;
    section.setAttribute("data-view-scope", "");
    this.host = $("[data-carousel]", section);
    this.filters = {};
    this.car = null;
    $$("[data-filter]", section).forEach(function (el) {
      var key = el.getAttribute("data-filter");
      var vals = uniq(self.items, key);
      if (key === "res") { vals.sort(function (a, b) { return parseInt(a, 10) - parseInt(b, 10); }); }
      self.filters[key] = vals[0];
      pickerButtons(el, vals, BACKBONE, vals[0], function (v) { self.filters[key] = v; self.render(); });
    });
    this.render();
  }
  Gallery.prototype.render = function () {
    var self = this;
    if (this.car) { this.car.destroy(); this.car = null; }
    this.host.innerHTML = "";
    var shown = this.items.filter(function (it) {
      return Object.keys(self.filters).every(function (k) { return !self.filters[k] || it[k] === self.filters[k]; });
    });
    if (!shown.length) { this.host.appendChild(h("p", "gal-empty", "No examples yet.")); return; }
    var list = shown.map(function (it) {
      var bb = BACKBONE[it.backbone] || it.backbone || "";
      var meta = [bb, it.res].filter(Boolean).join(" · ");
      return self.kind === "t2s"
        ? { base: "media/t2s/" + it.id, ar: it.ar, label: "Text-to-stereo, " + meta, phTitle: "Text-to-stereo · " + meta,
            meta: meta, text: it.prompt || "", quote: true, textPlaceholder: "Prompt of this example", files: it.files }
        : { base: "media/v2s/" + it.id, ar: it.ar, label: "Video-to-stereo, " + meta, phTitle: "Video-to-stereo · " + meta,
            meta: meta, text: it.source || "", textPlaceholder: "Source of the input video", files: it.files };
    });
    this.car = new Carousel(this.host, list, this.kind === "t2s" ? "Text-to-stereo results" : "Video-to-stereo results");
  };

  var galleries = [];
  $$("[data-gallery]").forEach(function (sec) {
    var k = sec.getAttribute("data-gallery");
    if (k === "t2s") { galleries.push(new Gallery(sec, C.t2s, "t2s")); }
    else if (k === "v2s") { galleries.push(new Gallery(sec, C.v2s, "v2s")); }
  });

  /* ------------------------------------------------------------------ view switch */
  var scopes = $$("[data-view-scope]");
  function paintViews() {
    $$(".topbar .seg button").forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-view") === view ? "true" : "false"); });
    scopes.forEach(function (s) {
      var m = s.getAttribute("data-view") || view;
      if (s.classList.contains("samples")) { s.setAttribute("data-mode", m); }
      $$(".seg button", s).forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-view") === m ? "true" : "false"); });
    });
    Lightbox.paint();
  }
  function viewsChanged() { slots.forEach(function (s) { s.viewChanged(); }); Lightbox.viewChanged(); paintViews(); }
  var viewCbs = [];
  SG.onView = function (cb) { viewCbs.push(cb); };          /* called when the page-wide view changes */
  function setView(m) {
    view = m;
    root.setAttribute("data-view", m);
    store.set("sg-view", m);
    scopes.forEach(function (s) { s.removeAttribute("data-view"); });
    viewsChanged();
    viewCbs.forEach(function (cb) { try { cb(m); } catch (e) { /* keep going */ } });
  }
  function setScopeView(s, m) {
    if (m === view) { s.removeAttribute("data-view"); } else { s.setAttribute("data-view", m); }
    viewsChanged();
  }
  $$(".topbar .seg button").forEach(function (b) { b.addEventListener("click", function () { setView(b.getAttribute("data-view")); }); });
  scopes.forEach(function (s) {
    $$(".seg button", s).forEach(function (b) {
      if (b.closest(".lb")) { return; }
      b.addEventListener("click", function () { setScopeView(s, b.getAttribute("data-view")); });
    });
  });

  /* ------------------------------------------------------------------ lightbox */
  var Lightbox = (function () {
    var lb = $("#lb"), v = $("video", lb), t = $(".lb-t", lb), from = null, back = null, mode = "ana";
    function src() { return mode === "sbs" ? from.url.sbs : from.url.ana; }
    function fit() {
      var w = v.videoWidth, hh = v.videoHeight;
      if (!w || !hh) { return; }
      var small = window.innerWidth <= 860;
      var aw = window.innerWidth - (small ? 24 : 56), ah = window.innerHeight - (small ? 100 : 110);
      var k = Math.min(aw / w, ah / hh);
      v.style.width = Math.floor(w * k) + "px"; v.style.height = Math.floor(hh * k) + "px";
    }
    v.addEventListener("loadedmetadata", fit);
    window.addEventListener("resize", function () { if (!lb.hidden) { fit(); } });
    function fill(time, playing) {
      v.src = src();
      v.addEventListener("loadedmetadata", function () { seek(v, time); if (playing) { playV(v); } }, { once: true });
      t.textContent = (from.o.label || "Video") + (mode === "sbs" ? ", side by side" : ", anaglyph");
      paint();
    }
    function paint() {
      $$(".seg button", lb).forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-view") === mode ? "true" : "false"); });
    }
    $$(".seg button", lb).forEach(function (b) {
      b.addEventListener("click", function () { if (!from) { return; } mode = b.getAttribute("data-view"); fill(v.currentTime || 0, !v.paused); });
    });
    function open(slot) {
      from = slot; back = document.activeElement; mode = slot.mode || "ana";
      lb.hidden = false; document.body.classList.add("lb-open");
      v.style.width = ""; v.style.height = "";
      fill(slot.v.currentTime || 0, true);
      $(".lb-x", lb).focus();
    }
    function close() {
      if (lb.hidden) { return; }
      lb.hidden = true; v.pause(); v.removeAttribute("src");
      try { v.load(); } catch (e) { /* ignore */ }
      document.body.classList.remove("lb-open");
      from = null;
      if (back && back.focus) { back.focus(); }
    }
    lb.addEventListener("click", function (e) { if (e.target === lb || e.target.classList.contains("lb-x")) { close(); } });
    return {
      open: open, close: close, paint: paint,
      isOpen: function () { return !lb.hidden; },
      setMode: function (m) { if (from) { mode = m; fill(v.currentTime || 0, !v.paused); } },
      viewChanged: function () { if (from && !lb.hidden && from.mode !== mode) { mode = from.mode; fill(v.currentTime || 0, !v.paused); } }
    };
  })();

  document.addEventListener("keydown", function (e) {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) { return; }
    var tag = (e.target && e.target.tagName) || "";
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(tag)) { return; }
    if (e.key === "Escape") { Lightbox.close(); return; }
    if (e.key === "a" || e.key === "A") { if (Lightbox.isOpen()) { Lightbox.setMode("ana"); } setView("ana"); }
    else if (e.key === "s" || e.key === "S") { if (Lightbox.isOpen()) { Lightbox.setMode("sbs"); } setView("sbs"); }
  });
  paintViews();

  /* ------------------------------------------------------------------ top bar */
  (function topbar() {
    var bar = $("#topbar"), hdr = $(".site-header .links");
    if (!("IntersectionObserver" in window)) { bar.classList.add("is-shown"); return; }
    new IntersectionObserver(function (es) {
      es.forEach(function (e) { bar.classList.toggle("is-shown", !e.isIntersecting && e.boundingClientRect.top < 0); });
    }).observe(hdr);
    var links = {};
    $$(".topnav a").forEach(function (a) { links[a.getAttribute("href").slice(1)] = a; });
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) { return; }
        /* both galleries sit under "Results"; the quantitative comparison (#scores) sits under "Comparisons" */
        var id = e.target.id === "v2s" ? "t2s" : e.target.id === "scores" ? "compare" : e.target.id;
        Object.keys(links).forEach(function (k) { links[k].classList.toggle("is-on", k === id); });
      });
    }, { rootMargin: "-45% 0px -54% 0px" });
    $$("main > section[id]").forEach(function (s) { io.observe(s); });
  })();

  /* ------------------------------------------------------------------ scroll reveal (first entry only) */
  if ("IntersectionObserver" in window && !SG.reduced) {
    $$(".story").forEach(function (s) {
      var r = s.getBoundingClientRect();
      if (r.top < window.innerHeight * 0.9) { return; }
      s.classList.add("will-reveal");
      SG.onceVisible(s, function () { s.classList.add("is-in"); }, 0.12);
    });
  }

  /* ------------------------------------------------------------------ BibTeX copy */
  (function bib() {
    var b = $("#bib-copy"), code = $("#bib-code");
    b.addEventListener("click", function () {
      var txt = code.textContent;
      var done = function () { b.textContent = "Copied"; setTimeout(function () { b.textContent = "Copy"; }, 1600); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(done, function () { fallback(); });
      } else { fallback(); }
      function fallback() {
        var r = document.createRange(); r.selectNodeContents(code);
        var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
        try { document.execCommand("copy"); done(); } catch (e) { /* selection left for manual copy */ }
      }
    });
  })();

  window.SG.view = function () { return view; };
})();
