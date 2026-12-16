/* Emilia-chan web sync — CHỈ dùng ipa[] + stats.ipaCount + updatedAt.
   Không đọc/hiển thị bất kỳ trường nào khác từ API. */
(function () {
  "use strict";
  var API_URL = "https://chatgpt-telegram-workers.tctc52241.workers.dev/api/public/bootstrap";
  var CACHE_KEY = "emilia-ipa-sync-v1";
  var TIMEOUT_MS = 8000;

  function normalize(s) {
    return String(s || "")
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d").replace(/Đ/g, "D")
      .toLowerCase().trim();
  }
  function cleanItems(data) {
    if (!data || data.ok !== true || !Array.isArray(data.ipa)) return null;
    var items = [];
    data.ipa.forEach(function (it) {
      if (!it || typeof it.name !== "string" || !it.name.trim()) return;
      items.push({
        name: it.name.trim(),
        note: typeof it.note === "string" ? it.note.trim() : "",
        hasNote: it.hasNote === true
      });
    });
    var count = data.stats && Number.isFinite(data.stats.ipaCount)
      ? data.stats.ipaCount : items.length;
    return { items: items, count: count, updatedAt: data.updatedAt || null };
  }
  function fmtTime(v) {
    if (!v) return "";
    var d = new Date(v);
    if (isNaN(d)) return "";
    try { return d.toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" }); }
    catch (e) { return ""; }
  }
  function readCache() {
    try {
      var raw = localStorage.getItem(CACHE_KEY);
      return raw ? cleanItems(JSON.parse(raw)) : null;
    } catch (e) { return null; }
  }
  function writeCache(data) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({
        ok: true, updatedAt: data.updatedAt || null,
        stats: { ipaCount: data.stats && data.stats.ipaCount },
        ipa: data.ipa
      }));
    } catch (e) { /* bỏ qua */ }
  }

  function mount(root) {
    var limit = parseInt(root.getAttribute("data-limit") || "0", 10) || 0;
    var statusEl = root.querySelector("[data-emilia-status]");
    var listEl = root.querySelector("[data-emilia-list]");
    var countEl = root.querySelector("[data-emilia-count]");
    var updatedEl = root.querySelector("[data-emilia-updated]");
    var searchEl = root.querySelector("[data-emilia-search]");
    var retryEl = root.querySelector("[data-emilia-retry]");
    var emptyEl = root.querySelector("[data-emilia-empty]");
    var state = { items: [], query: "", failed: false };

    function render() {
      var q = normalize(state.query);
      var filtered = q
        ? state.items.filter(function (it) {
            return normalize(it.name).indexOf(q) !== -1 || normalize(it.note).indexOf(q) !== -1;
          })
        : state.items;
      var shown = limit > 0 && !q ? filtered.slice(0, limit) : filtered;
      listEl.textContent = "";
      shown.forEach(function (it) {
        var li = document.createElement("li");
        li.className = "emilia-item";
        var strong = document.createElement("strong");
        strong.textContent = it.name;
        li.appendChild(strong);
        if (it.note && it.note.length > 180) {
          var det = document.createElement("details");
          det.className = "emilia-note-details";
          var sum = document.createElement("summary");
          sum.textContent = "📝 Xem ghi chú";
          var body = document.createElement("p");
          body.className = "emilia-note"; body.textContent = it.note;
          det.appendChild(sum); det.appendChild(body); li.appendChild(det);
        } else {
          var p = document.createElement("p");
          if (it.note) { p.className = "emilia-note"; p.textContent = "📝 " + it.note; }
          else if (it.hasNote) { p.className = "emilia-note"; p.textContent = "📝 Có ghi chú kèm theo"; }
          else { p.className = "emilia-note is-empty"; p.textContent = "Chưa có ghi chú"; }
          li.appendChild(p);
        }
        listEl.appendChild(li);
      });
      var has = shown.length > 0;
      listEl.hidden = !has;
      if (emptyEl) {
        emptyEl.hidden = has;
        if (!has) emptyEl.textContent = q
          ? "Không tìm thấy IPA nào khớp “" + state.query + "”. Thử từ khóa ngắn hơn nhé 🌸"
          : "Kho đồng bộ đang trống. Danh mục IPA hiện có trên web vẫn ở ngay bên dưới nhé 🌸";
      }
      if (!state.items.length && !state.failed) {
        statusEl.textContent = "Kho đồng bộ hiện chưa có IPA nào.";
      } else if (state.items.length) {
        statusEl.textContent = q
          ? "Tìm thấy " + filtered.length + " / " + state.items.length + " IPA."
          : (limit > 0 && state.items.length > limit
              ? "Đang hiện " + shown.length + " IPA đầu tiên trong kho đồng bộ."
              : "Đã đồng bộ " + state.items.length + " IPA từ kho của Emilia-chan.");
      }
    }
    function apply(parsed, stale) {
      state.failed = false;
      state.items = parsed.items;
      if (countEl) countEl.textContent = String(parsed.count);
      if (updatedEl) {
        var t = fmtTime(parsed.updatedAt);
        updatedEl.textContent = t ? ("Cập nhật: " + t + (stale ? " (bản lưu gần nhất)" : "")) : "Đồng bộ trực tiếp";
      }
      if (retryEl) retryEl.hidden = !stale;
      render();
    }
    function fail() {
      var cached = readCache();
      if (cached && cached.items.length) { apply(cached, true); return; }
      state.failed = true;
      state.items = [];
      if (countEl) countEl.textContent = "—";
      if (updatedEl) updatedEl.textContent = "Chưa đồng bộ được";
      statusEl.textContent = "Emilia-chan đang nghỉ một lát nên chưa lấy được kho đồng bộ 🌸 Danh mục IPA hiện có trên web vẫn dùng bình thường — bạn thử lại sau ít phút nhé.";
      if (retryEl) retryEl.hidden = false;
      render();
      if (emptyEl) emptyEl.hidden = true; // đã có thông báo ở status, tránh trùng
    }
    function load() {
      statusEl.textContent = "Đang đồng bộ kho IPA từ Emilia-chan… 🌸";
      if (retryEl) retryEl.hidden = true;
      var ctrl = ("AbortController" in window) ? new AbortController() : null;
      var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, TIMEOUT_MS) : null;
      fetch(API_URL, { headers: { "Accept": "application/json" }, signal: ctrl ? ctrl.signal : undefined })
        .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
        .then(function (data) {
          var parsed = cleanItems(data);
          if (!parsed) throw new Error("bad payload");
          writeCache(data);
          apply(parsed, false);
        })
        .catch(fail)
        .then(function () { if (timer) clearTimeout(timer); });
    }
    if (searchEl) searchEl.addEventListener("input", function () { state.query = searchEl.value; render(); });
    if (retryEl) retryEl.addEventListener("click", load);
    load();
  }

  function init() { document.querySelectorAll("[data-emilia-sync]").forEach(mount); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
