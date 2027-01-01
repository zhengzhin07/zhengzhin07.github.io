// SPDX-License-Identifier: GPL-3.0-only
// Mado 2.0.0 • Zhengzhin, modified 2027-01-01.
// Based on PullOverX 2.1.0 by c1d3rDev, mlgm, akusio and ChiinL.
// Source https://github.com/ChiinL/jinsb-PullOverX-AppData/tree/937c9f1de4eb6908c9b4fb67c5980c9b13c7a341
// Modified launcher, menu, favorites, edge docking, layout and lifecycle.
// Only user-selected applications. No AppData requests. Standard layer validation.
// Corresponding source and license https://github.com/zhengzhin07/zhengzhin07.github.io/tree/main/mado
// Provided without warranty. See LICENSE for conditions.
(function () {
  "use strict";

  const safe = (what, fn, fallback = null) => {
    try { return fn(); } catch (e) { log(what + ": " + e); return fallback; }
  };
  const has = (o, sel) => {
    try { return !!(o && o.respondsToSelector_(sel)); } catch (e) { return false; }
  };

  const STATE_KEY = "vn.zhengzhin.mado.state";
  const SHORTCUT_TYPE = "vn.zhengzhin.mado.openwindow";
  const REQUESTER_PREFIX = "vn.zhengzhin.mado.";
  const HANDLE_TAG = 0x4D445848;
  const MENU_TAG = 0x4D44584D;
  const PANEL_TAG = 0x4D445843;
  const PANEL_ROOT_TAG = 0x4D445852;
  const HOST_LAYER_TAG = 0x4D444C59;
  const EDGE_GAP = 5;
  const BAR_H = 38;
  const MINI_W = 156;

  // Universal UIControl / UIGestureRecognizer target-action bridge (works in jinsb 2.1.2 Script.m without newClass/callback)
  const TARGET_CLASS = "UIStepper";
  const TARGET_SEL = "cancelTrackingWithEvent:";
  const keptTargets = [];
  const handlers = new Map();
  let nextTargetTag = 0x4D443000;

  if (!cls(TARGET_CLASS) || hook(TARGET_CLASS, TARGET_SEL, (self, orig, sender) => {
    const tag = has(self, "tag") ? Number(self.tag()) : 0;
    const fn = handlers.get(tag);
    if (fn) {
      safe("action", () => fn(sender));
      return;
    }
    orig();
  }) === false) {
    log("Mado: failed to install UIControl action bridge");
    return;
  }

  function makeTarget(fn, pool) {
    const tag = ++nextTargetTag;
    const ctrl = cls(TARGET_CLASS).alloc().initWithFrame_([0, 0, 1, 1]);
    ctrl.setTag_(tag);
    handlers.set(tag, fn);
    if (pool) pool.push({ tag, ctrl });
    else keptTargets.push(ctrl);
    return ctrl;
  }

  function clearTargetPool(pool) {
    if (!pool) return;
    while (pool.length) {
      const item = pool.pop();
      handlers.delete(item.tag);
    }
  }

  // Safely convert NSArray / NSOrderedSet / NSSet / RLProxy collections into a JS Array
  function toArray(col) {
    if (!col) return [];
    if (Array.isArray(col)) return col;
    if (has(col, "array")) {
      const a = safe("col.array", () => col.array());
      if (Array.isArray(a)) return a;
      if (a) col = a;
    }
    if (has(col, "allObjects")) {
      const a = safe("col.allObjects", () => col.allObjects());
      if (Array.isArray(a)) return a;
      if (a) col = a;
    }
    if (has(col, "count") && has(col, "objectAtIndex:")) {
      const n = Number(safe("col.count", () => col.count(), 0)) || 0;
      const out = [];
      for (let i = 0; i < n; i++) {
        const item = safe("col.at", () => col.objectAtIndex_(i));
        if (item) out.push(item);
      }
      return out;
    }
    return [];
  }

  const app = () => cls("UIApplication").sharedApplication();
  const defaults = () => cls("NSUserDefaults").standardUserDefaults();
  const color = name => cls("UIColor")[name]();
  const sysMajor = (() => {
    const raw = String((device && device.system) || "");
    const m = parseInt(raw.split(".")[0], 10);
    if (m > 0) return m;
    const v = safe("sysVer", () => String(cls("UIDevice").currentDevice().systemVersion() || ""), "27.0");
    return parseInt(v.split(".")[0], 10) || 27;
  })();

  let enabled = true;
  let covered = false;
  let hiddenFavorites = [];
  let pendingLaunch = 0;
  const accents = () => pref("mint")
    ? cls("UIColor").colorWithRed_green_blue_alpha_(0.46, 0.96, 0.80, 1)
    : cls("UIColor").colorWithRed_green_blue_alpha_(0.80, 0.73, 1, 1);
  function locked() {
    return safe("Mado lock state", () => {
      const C = cls("SBLockScreenManager");
      if (!has(C,"sharedInstance")) return true;
      const m = C.sharedInstance();
      return !has(m,"isUILocked") || !!m.isUILocked();
    },true);
  }
  function defaultTab() {
    const key = pref("quickMode");
    return key==="Đã ghim" ? 1 : key==="Tất cả" ? 2 : 0;
  }
  function roundedSetting(key, fallback, lo, hi) {
    const value=pref(key), n=Number(value);
    return value==null || !Number.isFinite(n) ? fallback : Math.max(lo,Math.min(hi,Math.round(n)));
  }
  function canList(bid) {
    if (!bid || typeof bid!=="string" || !/^[a-z0-9.-]+$/i.test(bid) || bid.startsWith("com.apple.springboard")) return false;
    const item = sbApplicationFor(bid);
    if (!item) return false;
    const info = has(item,"info") ? safe("appInfo",()=>item.info()) : null;
    for (const obj of [item,info]) {
      if (!obj) continue;
      for (const key of ["hasHiddenTag","isHidden","isLocked","requiresAuthentication"]) {
        if (has(obj,key) && safe("appVisibility",()=>!!obj.call(key),true)) return false;
      }
    }
    return true;
  }

  let screen = [Number(device && device.width) || 393, Number(device && device.height) || 852];
  if (screen[0] > screen[1]) screen = [screen[1], screen[0]];

  let handleYRatio = 0.46;
  let leftSide = false;
  let isNubbed = false;
  let nubTurn = 0;
  let defaultScale = 0.66;
  let pinnedBid = "";
  let extraFavs = [];
  let savedPositions = {}; // bid -> [x, y, scale, freeH]

  // Edge handle, passthrough multi-window canvas & Quick Switch menu
  let handleWin = null, handleVC = null, handleTouchBox = null, handlePill = null, handleBlur = null, handleIconView = null, handleBadge = null;
  let panelWin = null, panelVC = null, panelRoot = null;
  let hasNativePassthrough = false;
  let menuWin = null, menuVC = null, menuRoot = null, menuScroll = null;
  const tabs=[];
  let menuPage=0, confirmClose=false, confirmGeneration=0;

  let menuOpen = false;
  let menuTab = 0; // 0 = Recents, 1 = Favorites, 2 = All Apps
  const menuRowTargets = [];

  // Multi-Window Sessions: bid -> FloatingSession
  const sessions = new Map();
  const zOrder = []; // oldest -> frontmost bid
  let focusedBid = "";
  let windowsStashed = false;
  let keyboardFocusRule = null;
  let keyboardFocusBid = "";
  const assertionKeep = new Map(); // bid -> RBSAssertion

  const pendingLayerRefresh = new Set();

  // Handle gesture state
  let handlePanMode = 0;
  let handlePanStartPt = [0, 0];
  let handlePanStartYRatio = 0.46;

  function maxOpenWindows() {
    const n = Number(pref("maxWindows"));
    return n >= 1 && n <= 6 ? Math.round(n) : 4;
  }

  function isFreeAspect() {
    return !!pref("freeResize");
  }

  function showEdgeHandlePref() {
    const v = pref("showHandle");
    return v === undefined || v === null ? true : !!v;
  }

  function displayCornerRadius() {
    const scr = safe("mainScr", () => cls("UIScreen").mainScreen());
    if (scr) {
      for (const sel of ["_displayCornerRadius", "displayCornerRadius"]) {
        if (has(scr, sel)) {
          const r = Number(safe("dcr", () => scr.call(sel), 0));
          if (r > 4 && r < 80) return r;
        }
      }
    }
    return 39;
  }

  function loadState() {
    const d = safe("loadState", () => defaults().dictionaryForKey_(STATE_KEY), null);
    if (d && typeof d === "object") {
      if (typeof d.yRatio === "number" && d.yRatio >= 0.08 && d.yRatio <= 0.92) handleYRatio = d.yRatio;
      if (typeof d.pinned === "string" && d.pinned.length > 0) pinnedBid = d.pinned;
      if (Array.isArray(d.hiddenFavs)) hiddenFavorites = d.hiddenFavs.slice(0,80);
      if (Array.isArray(d.favs)) extraFavs = d.favs.filter(x => typeof x === "string" && x.length > 0);
      if (d.winPos && typeof d.winPos === "object") savedPositions = Object.assign({}, d.winPos);
    }
    leftSide = !!pref("left");
    const sc = Number(pref("windowScale"));
    defaultScale = (sc >= 40 && sc <= 92 ? sc : 66) / 100;
    menuTab = defaultTab();
  }

  function saveState() {
    safe("saveState", () => {
      // Keep only last 24 window positions so defaults stays tiny
      const keys = Object.keys(savedPositions);
      if (keys.length > 24) {
        const trimmed = {};
        for (const k of keys.slice(keys.length - 24)) trimmed[k] = savedPositions[k];
        savedPositions = trimmed;
      }
      defaults().setObject_forKey_({
        yRatio: handleYRatio,
        pinned: pinnedBid || "",
        favs: extraFavs,
        hiddenFavs: hiddenFavorites,
        winPos: savedPositions,
      }, STATE_KEY);
    });
  }

  function recordWindowPlacement(sess) {
    if (!sess || !sess.bid) return;
    const point=sess.minimized && sess.returnPos ? sess.returnPos : sess.pos;
    delete savedPositions[sess.bid];
    savedPositions[sess.bid] = [
      Math.round(point[0]),
      Math.round(point[1]),
      Number(sess.scale.toFixed(3)),
      Math.round(sess.customBodyH || 0),
    ];
  }

  function allFavorites() {
    const raw = String(pref("favorites") || "");
    const fromPref = raw.split(/[\s,;]+/).map(s => s.trim()).filter(Boolean);
    const out = [];
    for (const b of [...extraFavs, ...fromPref]) {
      if (b && !hiddenFavorites.includes(b) && !out.includes(b)) out.push(b);
    }
    return out;
  }

  function isFavorite(bid) {
    return !!bid && allFavorites().includes(bid);
  }

  function toggleFavorite(bid) {
    if (!bid) return;
    const was = isFavorite(bid);
    extraFavs = extraFavs.filter(k=>k!==bid);
    hiddenFavorites = hiddenFavorites.filter(k=>k!==bid);
    if (!was) extraFavs.unshift(bid);
    else if (String(pref("favorites")||"").split(/[\s,;]+/).includes(bid)) hiddenFavorites.push(bid);
    saveState();
    const sess = sessions.get(bid);
    if (sess) updateSessionStar(sess);
    if (menuOpen) rebuildMenuRows();
  }

  // ---- Main Display UIWindowScene & Canonical Screen Bounds ----
  function mainWindowScene() {
    const s = safe("activeWinScene", () => {
      const a = app();
      if (has(a, "windowSceneManager")) {
        const wsm = a.windowSceneManager();
        if (wsm) {
          for (const sel of ["activeDisplayWindowScene", "embeddedDisplayWindowScene"]) {
            if (has(wsm, sel)) {
              const sc = wsm.call(sel);
              if (sc) return sc;
            }
          }
        }
      }
      return null;
    });
    if (s) return s;
    const all = toArray(safe("connScenes", () => app().connectedScenes()));
    const sbCls = cls("SBWindowScene");
    const uiCls = cls("UIWindowScene");
    const sbList = sbCls ? all.filter(x => safe("isSBWS", () => x.isKindOfClass_(sbCls), false)) : [];
    if (sbList.length) return sbList[0];
    const uiList = uiCls ? all.filter(x => safe("isUIWS", () => x.isKindOfClass_(uiCls), false)) : [];
    return uiList.find(x => safe("actSt", () => Number(x.activationState()), 1) === 0) || uiList[0] || null;
  }

  function updateScreenMetrics() {
    const sc = mainWindowScene();
    if (!sc) return null;
    const fixedB = safe("fixedB", () => sc.screen().fixedCoordinateSpace().bounds(), null);
    const b = fixedB || safe("scrB", () => sc.screen().bounds(), [0, 0, screen[0], screen[1]]);
    const w = Math.min(b[2], b[3]), h = Math.max(b[2], b[3]);
    if (w > 100 && h > 100) screen = [w, h];
    return sc;
  }

  function canonicalDisplaySize(settings) {
    let dc = null;
    if (settings && has(settings, "displayConfiguration")) {
      dc = safe("stDC", () => settings.displayConfiguration());
    }
    if (!dc) {
      const scr = safe("mScr", () => cls("UIScreen").mainScreen());
      if (scr && has(scr, "displayConfiguration")) dc = safe("scrDC", () => scr.displayConfiguration());
    }
    if (dc && has(dc, "bounds")) {
      const b = safe("dcB", () => dc.bounds());
      if (Array.isArray(b) && b[2] > 100 && b[3] > 100) {
        return [Math.min(b[2], b[3]), Math.max(b[2], b[3])];
      }
    }
    return [screen[0], screen[1]];
  }

  // ---- App Info, Icons, PID, Recents & All Installed Apps ----
  function sbApplicationFor(bid) {
    if (!bid) return null;
    const ctrlCls = cls("SBApplicationController");
    const ctrl = ctrlCls && has(ctrlCls, "sharedInstance") ? safe("sbCtrl", () => ctrlCls.sharedInstance()) : null;
    return ctrl && has(ctrl, "applicationWithBundleIdentifier:")
      ? safe("sbApp", () => ctrl.applicationWithBundleIdentifier_(bid))
      : null;
  }

  const nameCache = new Map();
  function appNameFor(bid) {
    if (!bid) return "";
    if (nameCache.has(bid)) return nameCache.get(bid);
    let found = "";
    const sbApp = sbApplicationFor(bid);
    if (sbApp && has(sbApp, "displayName")) {
      const dn = safe("dn", () => sbApp.displayName());
      if (dn) found = String(dn);
    }
    if (!found) {
      const pCls = cls("LSApplicationProxy");
      const px = pCls && has(pCls, "applicationProxyForIdentifier:")
        ? safe("px", () => pCls.applicationProxyForIdentifier_(bid))
        : null;
      if (px && has(px, "localizedName")) {
        const ln = safe("ln", () => px.localizedName());
        if (ln) found = String(ln);
      }
    }
    if (!found) found = bid.split(".").pop() || bid;
    nameCache.set(bid, found);
    return found;
  }

  const iconCache = new Map();
  function appIconFor(bid) {
    if (!bid) return null;
    if (iconCache.has(bid)) return iconCache.get(bid);
    const scale = Number(device && device.scale) || 3;
    const img = safe("icon", () => cls("UIImage").call("_applicationIconImageForBundleIdentifier:format:scale:", bid, 2, scale));
    if (img) { if (iconCache.size>=64) iconCache.delete(iconCache.keys().next().value); iconCache.set(bid,img); }
    return img || null;
  }

  function pidForBundleId(bid, scene) {
    if (!bid) return 0;
    const sbApp = sbApplicationFor(bid);
    if (sbApp) {
      if (has(sbApp, "pid")) {
        const p = Number(safe("appPid", () => sbApp.pid(), 0)) || 0;
        if (p > 0) return p;
      }
      if (has(sbApp, "processState")) {
        const ps = safe("appPS", () => sbApp.processState());
        if (ps && has(ps, "pid")) {
          const p = Number(safe("psPid", () => ps.pid(), 0)) || 0;
          if (p > 0) return p;
        }
      }
    }
    if (scene && has(scene, "clientProcess")) {
      const cp = safe("scCP", () => scene.clientProcess());
      if (cp && has(cp, "pid")) {
        const p = Number(safe("cpPid", () => cp.pid(), 0)) || 0;
        if (p > 0) return p;
      }
    }
    return 0;
  }

  function frontmostBundleID() {
    return safe("frontBid", () => {
      const a = app();
      if (!has(a, "_accessibilityFrontMostApplication")) return "";
      const fa = a.call("_accessibilityFrontMostApplication");
      return fa && has(fa, "bundleIdentifier") ? String(fa.bundleIdentifier() || "") : "";
    }, "");
  }

  function dismissFrontmostToHomeScreen() {
    let ok = false;
    safe("dismissToHome", () => {
      const layoutCls = cls("SBAppLayout");
      if (layoutCls && has(layoutCls, "homeScreenAppLayout")) {
        const homeLayout = layoutCls.homeScreenAppLayout();
        for (const swName of ["SBMainSwitcherControllerCoordinator", "SBMainSwitcherViewController"]) {
          const swCls = cls(swName);
          const sw = swCls && has(swCls, "sharedInstance") ? swCls.sharedInstance() : null;
          if (sw && homeLayout && has(sw, "_dismissSwitcherNoninteractivelyToAppLayout:dismissFloatingSwitcher:animated:")) {
            sw.call("_dismissSwitcherNoninteractivelyToAppLayout:dismissFloatingSwitcher:animated:", homeLayout, true, true);
            ok = true;
            return;
          }
        }
      }
      const uiCls = cls("SBUIController");
      const ui = uiCls && has(uiCls, "sharedInstance") ? uiCls.sharedInstance() : null;
      if (ui && has(ui, "handleHomeButtonSinglePressUp")) {
        ui.handleHomeButtonSinglePressUp();
        ok = true;
      }
    });
    return ok;
  }

  function recentBundleIDs() {
    const out = [];
    const front = frontmostBundleID();
    const push = bid => {
      if (!bid || typeof bid !== "string" || bid === front || bid.startsWith("com.apple.springboard")) return;
      if (!out.includes(bid)) out.push(bid);
    };
    for (const openBid of zOrder.slice().reverse()) push(openBid);
    if (pinnedBid) push(pinnedBid);

    safe("switcherRecents", () => {
      const coordCls = cls("SBMainSwitcherControllerCoordinator");
      const coord = coordCls && has(coordCls, "sharedInstance") ? coordCls.sharedInstance() : null;
      if (coord && has(coord, "recentAppLayouts")) {
        const layouts = toArray(coord.recentAppLayouts());
        const limit = Math.min(layouts.length, 22);
        for (let i = 0; i < limit && out.length < 18; i++) {
          const lay = layouts[i];
          if (!lay) continue;
          if (has(lay, "allItems")) {
            for (const it of toArray(lay.allItems())) {
              if (it && has(it, "bundleIdentifier")) push(String(it.bundleIdentifier() || ""));
            }
          } else if (has(lay, "centerItem")) {
            const it = lay.centerItem();
            if (it && has(it, "bundleIdentifier")) push(String(it.bundleIdentifier() || ""));
          }
        }
      }
    });

    for (const f of allFavorites()) {
      if (out.length >= 18) break;
      push(f);
    }
    return out;
  }

  let cachedUserApps = null;
  let cachedUserAppsAt = 0;
  function allInstalledBundleIDs() {
    const now = Date.now();
    if (cachedUserApps && now - cachedUserAppsAt < 15000) return cachedUserApps;
    const list = [];
    safe("allApps", () => {
      const ctrlCls = cls("SBApplicationController");
      const ctrl = ctrlCls && has(ctrlCls, "sharedInstance") ? ctrlCls.sharedInstance() : null;
      if (!ctrl || !has(ctrl, "allApplications")) return;
      for (const sbApp of toArray(ctrl.allApplications())) {
        if (!sbApp || !has(sbApp, "bundleIdentifier")) continue;
        const bid = String(sbApp.bundleIdentifier() || "");
        if (!bid || bid.startsWith("com.apple.springboard")) continue;
        const info = has(sbApp, "info") ? safe("appInfo", () => sbApp.info()) : null;
        if (info && has(info, "hasHiddenTag") && safe("hid", () => info.hasHiddenTag(), false)) continue;
        // Prioritize user apps + common visible Apple apps
        const isSys = bid.startsWith("com.apple.");
        if (isSys) {
          const keepApple = [
            "com.apple.mobilesafari", "com.apple.MobileSMS", "com.apple.Preferences",
            "com.apple.DocumentsApp", "com.apple.mobilenotes", "com.apple.Music",
            "com.apple.calculator", "com.apple.mobilecal", "com.apple.mobileslideshow",
            "com.apple.AppStore", "com.apple.Maps", "com.apple.mobilemail",
            "com.apple.reminders", "com.apple.shortcuts", "com.apple.VoiceMemos",
          ];
          if (!keepApple.includes(bid)) continue;
        }
        const dn = has(sbApp, "displayName") ? String(safe("dn", () => sbApp.displayName(), "") || "") : "";
        if (dn) nameCache.set(bid, dn);
        list.push(bid);
      }
    });
    list.sort((a, b) => appNameFor(a).localeCompare(appNameFor(b)));
    cachedUserApps = list;
    cachedUserAppsAt = now;
    return list;
  }

  function bundleOfIconView(iconView) {
    if (!iconView) return "";
    const icon = has(iconView, "icon") ? safe("ivIcon", () => iconView.icon()) : null;
    if (!icon) return "";
    for (const sel of ["applicationBundleID", "leafIdentifier"]) {
      if (has(icon, sel)) {
        const v = String(safe("iconBid", () => icon.call(sel), "") || "");
        if (v && v.includes(".") && !v.startsWith("com.apple.springboard")) return v;
      }
    }
    return "";
  }

  // ---- FBScene Lookup, Bootstrap & Canonical Scene Creation ----
  function sceneManagers() {
    const mgrs = [];
    const add = m => { if (m && !mgrs.includes(m)) mgrs.push(m); };
    safe("fbSM", () => {
      const fb = cls("FBSceneManager");
      if (fb && has(fb, "sharedInstance")) add(fb.sharedInstance());
    });
    safe("wsSM", () => {
      const ws = cls("SBMainWorkspace");
      if (ws && has(ws, "sharedInstance")) {
        const inst = ws.sharedInstance();
        if (inst && has(inst, "sceneManager")) add(inst.sceneManager());
      }
    });
    safe("coordSM", () => {
      const c = cls("SBSceneManagerCoordinator");
      if (c && has(c, "mainDisplaySceneManager")) add(c.mainDisplaySceneManager());
    });
    safe("winSM", () => {
      const sc = mainWindowScene();
      if (sc && has(sc, "sceneManager")) add(sc.sceneManager());
    });
    return mgrs;
  }

  function sceneIdentifierOf(scene) {
    if (!scene || !has(scene, "identifier")) return "";
    return String(safe("scId", () => scene.identifier(), "") || "");
  }

  function isSceneValid(scene) {
    if (!scene) return false;
    if (!has(scene, "isValid")) return true;
    return !!safe("scValid", () => scene.isValid(), true);
  }

  function sceneIdMatchesBid(sid, bid) {
    if (!sid || !bid) return false;
    if (sid.includes("InputUI") || sid.includes("Keyboard") || sid.includes("UIHostedScene")) return false;
    if (sid === "sceneID:" + bid + "-default" || sid === bid + "-default" || sid === bid) return true;
    if (sid.startsWith("sceneID:" + bid + "-") || sid.startsWith(bid + "-")) return true;
    return false;
  }

  function scoreSceneForBid(scene, bid) {
    if (!scene || !bid || !isSceneValid(scene)) return -1;
    const sid = sceneIdentifierOf(scene);
    if (sid.includes("InputUI") || sid.includes("Keyboard") || sid.includes("UIHostedScene")) return -1;
    if (sid === "sceneID:" + bid + "-default" || sid === bid + "-default") return 1000;
    if (sceneIdMatchesBid(sid, bid)) return 200;
    const cp = has(scene, "clientProcess") ? safe("scCP", () => scene.clientProcess()) : null;
    if (cp && has(cp, "bundleIdentifier") && String(safe("cpBid", () => cp.bundleIdentifier(), "")) === bid) {
      return 100;
    }
    return -1;
  }

  function findBestScene(bid) {
    if (!bid) return null;
    const mgrs = sceneManagers();
    const canonicalIDs = ["sceneID:" + bid + "-default", bid + "-default", bid];

    for (const mgr of mgrs) {
      if (has(mgr, "sceneWithIdentifier:")) {
        for (const cid of canonicalIDs) {
          const hit = safe("sceneById", () => mgr.sceneWithIdentifier_(cid));
          if (hit && scoreSceneForBid(hit, bid) > 0) return hit;
        }
      }
    }

    let best = null, bestScore = -1;
    for (const mgr of mgrs) {
      safe("scanScenes", () => {
        if (has(mgr, "allScenes")) {
          for (const sc of toArray(mgr.allScenes())) {
            const s = scoreSceneForBid(sc, bid);
            if (s > bestScore) { bestScore = s; best = sc; }
          }
        }
        if (bestScore < 1000 && has(mgr, "externalApplicationSceneHandles")) {
          for (const h of toArray(mgr.externalApplicationSceneHandles())) {
            const sc = h && has(h, "scene") ? h.scene() : (h && has(h, "sceneIfExists") ? h.sceneIfExists() : null);
            const s = scoreSceneForBid(sc, bid);
            if (s > bestScore) { bestScore = s; best = sc; }
          }
        }
      });
      if (bestScore >= 1000) break;
    }
    return best;
  }

  function configureHostedPhoneSettings(mut, refW, refH) {
    if (!mut) return;
    if (has(mut, "setForeground:")) mut.setForeground_(true);
    if (has(mut, "setBackgrounded:")) mut.setBackgrounded_(false);

    if (has(mut, "setDeviceOrientationEventsEnabled:")) mut.setDeviceOrientationEventsEnabled_(true);

    const curOrient = has(mut, "interfaceOrientation") ? Number(safe("io", () => mut.interfaceOrientation(), 0)) : 0;
    const targetOrient = curOrient >= 1 && curOrient <= 4 ? curOrient : 1;
    if (has(mut, "setDeviceOrientation:") && curOrient < 1) mut.setDeviceOrientation_(1);
    if (has(mut, "setInterfaceOrientation:") && curOrient < 1) mut.setInterfaceOrientation_(targetOrient);

    if (has(mut, "setFrame:")) {
      const curF = has(mut, "frame") ? safe("curF", () => mut.frame()) : null;
      const validCur = Array.isArray(curF) && curF[2] > 100 && curF[3] > 100;
      if (!validCur) mut.setFrame_([0, 0, refW, refH]);
    }

    if (sysMajor >= 27) {
      if (has(mut, "setInterfaceOrientationMapResolver:")) mut.setInterfaceOrientationMapResolver_(null);
      if (has(mut, "setInterfaceOrientationMode:")) mut.setInterfaceOrientationMode_(2);
      if (has(mut, "setPreferredKeyboardNamespaceIdentifier:")) mut.setPreferredKeyboardNamespaceIdentifier_(null);
      if (has(mut, "setSceneFrameInKeyboardReferenceSpace:")) mut.setSceneFrameInKeyboardReferenceSpace_([0, 0, 0, 0]);
    }
  }

  function mutateSceneSettings(scene, fn) {
    if (!scene || !fn) return false;
    return safe("mutateSceneSettings", () => {
      let base = null;
      if (has(scene, "mutableSettings")) base = scene.mutableSettings();
      if (!base && has(scene, "settings")) base = scene.settings();
      if (!base || !has(base, "mutableCopy")) return false;
      const mut = base.mutableCopy();
      if (!mut) return false;
      fn(mut);
      if (has(scene, "updateSettings:withTransitionContext:completion:")) {
        scene.updateSettings_withTransitionContext_completion_(mut, null, null);
      } else if (has(scene, "updateSettings:withTransitionContext:")) {
        scene.updateSettings_withTransitionContext_(mut, null);
      } else {
        return false;
      }
      return true;
    }, false);
  }

  function requestAppBootstrap(bid) {
    if(bid && enabled && !locked()) safe("launchSusp", () => app().launchApplicationWithIdentifier_suspended_(bid,true));
  }

  function createCanonicalSceneIfPossible(bid) {
    if (!bid || pidForBundleId(bid, null) <= 0) return null;
    return safe("createCanonicalScene", () => {
      const defCls = cls("FBSMutableSceneDefinition");
      const sidCls = cls("FBSSceneIdentity");
      const cidCls = cls("FBSSceneClientIdentity");
      const specCls = cls("UIApplicationSceneSpecification");
      const parCls = cls("FBSMutableSceneParameters");
      const setCls = cls("UIMutableApplicationSceneSettings");
      const csetCls = cls("UIMutableApplicationSceneClientSettings");
      const fbmCls = cls("FBSceneManager");
      if (!defCls || !sidCls || !cidCls || !specCls || !parCls || !setCls || !fbmCls) return null;

      const fbm = fbmCls.sharedInstance();
      if (!fbm || !has(fbm, "createSceneWithDefinition:initialParameters:")) return null;

      const def = defCls.definition();
      const sid = "sceneID:" + bid + "-default";
      def.setIdentity_(sidCls.identityForIdentifier_(sid));
      def.setClientIdentity_(cidCls.identityForBundleID_(bid));
      const spec = specCls.specification();
      def.setSpecification_(spec);

      const params = parCls.parametersForSpecification_(spec);
      const st = setCls.alloc().init();
      const scr = cls("UIScreen").mainScreen();
      if (scr && has(scr, "displayConfiguration") && has(st, "setDisplayConfiguration:")) {
        const dc = scr.displayConfiguration();
        if (dc) st.setDisplayConfiguration_(dc);
      }
      const [refW, refH] = canonicalDisplaySize(st);
      st.setFrame_([0, 0, refW, refH]);
      configureHostedPhoneSettings(st, refW, refH);
      params.setSettings_(st);

      if (csetCls) {
        const cst = csetCls.alloc().init();
        if (cst && has(cst, "setInterfaceOrientation:")) cst.setInterfaceOrientation_(1);
        if (cst && has(params, "setClientSettings:")) params.setClientSettings_(cst);
      }

      const created = fbm.createSceneWithDefinition_initialParameters_(def, params);
      return created || null;
    }, null);
  }

  // ---- Per-Session RBSAssertion + MilkyWay Sync + Active Window Keyboard Focus ----
  function releaseSessionAssertion(sess) {
    if (!sess) return;
    const existing = sess.assertion || assertionKeep.get(sess.bid);
    if (existing) {
      safe("relAssert", () => {
        if (has(existing, "invalidate")) existing.invalidate();
      });
    }
    sess.assertion = null;
    if (sess.bid) assertionKeep.delete(sess.bid);
  }

  function acquireSessionAssertion(sess) {
    if (!sess || sess.assertion) return true;
    const pid = pidForBundleId(sess.bid, sess.scene);
    if (pid <= 0) return false;
    const tCls = cls("RBSTarget");
    const aCls = cls("RBSLegacyAttribute");
    const sCls = cls("RBSAssertion");
    if (!tCls || !aCls || !sCls) return false;

    return safe("acqAssert", () => {
      const target = tCls.targetWithPid_(pid);
      const attr = aCls.attributeWithReason_flags_(7, 1 | 2 | 8 | 32);
      const assertion = sCls.alloc().initWithExplanation_target_attributes_(
        "Mado live window " + sess.bid,
        target,
        [attr]
      );
      if (!assertion) return false;
      const ok = has(assertion, "acquireWithError:") ? !!assertion.acquireWithError_(null) : false;
      if (ok) {
        sess.assertion = assertion;
        assertionKeep.set(sess.bid, assertion);

      }
      return ok;
    }, false);
  }

  function syncMilkyWayBackgrounder(bid, sid, active) {
    const mwCls = cls("MWBackgrounderManager");
    if (!mwCls || !has(mwCls, "sharedInstance")) return;
    safe("mwSync", () => {
      const mgr = mwCls.sharedInstance();
      if (!mgr) return;
      if (bid && has(mgr, "setForeground:enabled:")) mgr.setForeground_enabled_(bid, !!active);
      if (sid && has(mgr, "setForegroundSceneID:enabled:")) mgr.setForegroundSceneID_enabled_(sid, !!active);
    });
  }

  function releaseKeyboardFocusRule() {
    if (keyboardFocusRule) {
      safe("relKB", () => {
        if (has(keyboardFocusRule, "invalidate")) keyboardFocusRule.invalidate();
      });
      keyboardFocusRule = null;
    }
    keyboardFocusBid = "";
  }

  function syncKeyboardFocusToFocusedWindow() {
    if (!enabled || covered || windowsStashed || !focusedBid) {
      releaseKeyboardFocusRule();
      return;
    }
    const sess = sessions.get(focusedBid);
    if (!sess || !sess.scene || sess.minimized) {
      releaseKeyboardFocusRule();
      return;
    }
    if (keyboardFocusRule && keyboardFocusBid === sess.bid) return;
    releaseKeyboardFocusRule();

    safe("acqKB", () => {
      const a = app();
      const mainWS = mainWindowScene();
      const targetCls = cls("SBKeyboardFocusTarget");
      const sbwsCls = cls("SBWindowScene");
      if (!a || !mainWS || !targetCls || !has(a, "keyboardFocusController") || !has(targetCls, "targetForFBScene:")) return;
      if (sbwsCls && !mainWS.isKindOfClass_(sbwsCls)) return;
      const coord = a.keyboardFocusController();
      if (!coord || !has(coord, "deferFromSBWindowScene:toTarget:lockReason:")) return;
      const target = targetCls.targetForFBScene_(sess.scene);
      if (!target) return;
      const rule = coord.deferFromSBWindowScene_toTarget_lockReason_(mainWS, target, null);
      if (rule) {
        keyboardFocusRule = rule;
        keyboardFocusBid = sess.bid;
      }
    });
  }

  // ---- iOS 26 / iOS 27 UIScenePresentationContext & _UISceneLayerHostContainerView ----
  function createIOS26PresentationContext() {
    const ctxCls = cls("UIScenePresentationContext");
    if (!ctxCls || !ctxCls.instancesRespondToSelector_("_initWithDefaultValues")) return null;
    return safe("mkPresCtx", () => {
      const base = ctxCls.alloc().call("_initWithDefaultValues");
      if (!base) return null;
      const mut = has(base, "mutableCopy") ? base.mutableCopy() : base;
      const cfg = mut || base;
      if (has(cfg, "setStopsHitTestTransformAccumulation:")) cfg.call("setStopsHitTestTransformAccumulation:", true);

      if (has(cfg, "setZombifiesHostedContext:")) cfg.call("setZombifiesHostedContext:", true);
      if (has(cfg, "setResizesHostedContext:")) cfg.call("setResizesHostedContext:", true);
      return has(cfg, "copy") ? (safe("cpPresCtx", () => cfg.copy(), cfg) || cfg) : cfg;
    }, null);
  }

  function configureHostViewPresentation(hostView, presCtx) {
    if (!hostView) return;
    safe("cfgHostView", () => {
      if (presCtx && has(hostView, "setCurrentPresentationContext:")) {
        hostView.call("setCurrentPresentationContext:", presCtx);
      }
      if (has(hostView, "setStopsHitTestTransformAccumulation:")) {
        hostView.call("setStopsHitTestTransformAccumulation:", true);
      }
      if (has(hostView, "setZombifiesHostedContext:")) {
        hostView.call("setZombifiesHostedContext:", true);
      }
      hostView.setUserInteractionEnabled_(true);
    });
  }

  function invalidateContainerTree(view) {
    if (!view) return;
    safe("invTree", () => {
      const contCls = cls("_UISceneLayerHostContainerView");
      const isCont = contCls && safe("isCont", () => view.isKindOfClass_(contCls), false);
      if (isCont) {
        if (has(view, "invalidate")) view.invalidate();
        return;
      }
      for (const sub of toArray(has(view, "subviews") ? view.subviews() : null)) {
        invalidateContainerTree(sub);
      }
    });
  }

  function classifySceneLayer(layer) {
    if (!layer) return "unknown";
    if (has(layer, "isKeyboardLayer") && safe("isKBL", () => layer.isKeyboardLayer(), false)) return "keyboard";
    if (has(layer, "externalSceneID") && safe("extSID", () => layer.externalSceneID(), null)) return "external";
    return "main";
  }

  function sceneLayersOf(scene) {
    if (!scene || !has(scene, "layerManager")) return [];
    const lm = safe("getLM", () => scene.layerManager());
    if (!lm || !has(lm, "layers")) return [];
    return toArray(safe("getLayers", () => lm.layers()));
  }

  function sceneNativeCanvasSize(scene) {
    const st = scene && has(scene, "settings") ? safe("scSt", () => scene.settings()) : null;
    if (st && has(st, "frame")) {
      const f = safe("stFrame", () => st.frame());
      if (Array.isArray(f) && f[2] > 100 && f[3] > 100) {
        return [f[2], f[3]];
      }
    }
    return canonicalDisplaySize(st);
  }

  function layerSignature(layers, sceneW, sceneH) {
    const parts = [Math.round(sceneW) + "x" + Math.round(sceneH)];
    for (const l of layers) {
      const cid = has(l, "contextID") ? Number(safe("lCid", () => l.contextID(), 0)) : 0;
      const ext = has(l, "externalSceneID") ? String(safe("lExt", () => l.externalSceneID(), "") || "") : "";
      const kb = has(l, "isKeyboardLayer") && safe("lKb", () => l.isKeyboardLayer(), false) ? "K" : "M";
      parts.push(kb + ":" + cid + ":" + ext);
    }
    return parts.join("|");
  }

  function normalizeAndCountExistingHostViews(container, w, h, presCtx) {
    let foundHostViews = 0;
    for (const sub of toArray(container.subviews())) {
      if (!sub) continue;
      const cname = String(safe("cn1", () => sub.description(), ""));
      sub.setFrame_([0, 0, w, h]);
      sub.setAutoresizingMask_(18);
      if (cname.includes("LayerHostView")) {
        configureHostViewPresentation(sub, presCtx);
        foundHostViews++;
      }
      for (const inner of toArray(has(sub, "subviews") ? sub.subviews() : null)) {
        if (!inner) continue;
        const iname = String(safe("cn2", () => inner.description(), ""));
        inner.setFrame_([0, 0, w, h]);
        inner.setAutoresizingMask_(18);
        if (iname.includes("LayerHostView")) {
          configureHostViewPresentation(inner, presCtx);
          foundHostViews++;
        }
      }
    }
    return foundHostViews;
  }

  function layoutSessionHostedContent(sess, bodyW, bodyH) {
    if (!sess || !sess.container || bodyW <= 0 || bodyH <= 0) return;
    const refW = sess.nativeSize[0] > 100 ? sess.nativeSize[0] : screen[0];
    const refH = sess.nativeSize[1] > 100 ? sess.nativeSize[1] : screen[1];
    const sx = bodyW / Math.max(1, refW);
    const sy = bodyH / Math.max(1, refH);
    sess.container.setTransform_([1, 0, 0, 1, 0, 0]);
    sess.container.setBounds_([0, 0, refW, refH]);
    sess.container.setCenter_([bodyW / 2, bodyH / 2]);
    sess.container.setTransform_([sx, 0, 0, sy, 0, 0]);
  }

  function rebuildSessionLayers(sess, reason, force) {
    if (!sess || !sess.leaseActive || !sess.scene || !sess.container) return 0;
    const layers = sceneLayersOf(sess.scene);
    const [sceneW, sceneH] = sceneNativeCanvasSize(sess.scene);
    sess.nativeSize = [sceneW, sceneH];

    const sig = layerSignature(layers, sceneW, sceneH);
    if (!force && sess.mountedCount > 0 && sig === sess.mountedSig) {
      return sess.mountedCount;
    }

    const savedTransform = has(sess.container, "transform")
      ? safe("getTr", () => sess.container.transform(), [1, 0, 0, 1, 0, 0])
      : [1, 0, 0, 1, 0, 0];
    sess.container.setTransform_([1, 0, 0, 1, 0, 0]);
    sess.container.setBounds_([0, 0, sceneW, sceneH]);

    for (const sub of toArray(sess.container.subviews())) {
      if (!sub) continue;
      const desc = String(safe("subDesc", () => sub.description(), ""));
      if (desc.includes("LayerHostView") || Number(safe("subTag", () => sub.tag(), 0)) === HOST_LAYER_TAG) {
        sub.removeFromSuperview();
      }
    }

    const autoCount = normalizeAndCountExistingHostViews(sess.container, sceneW, sceneH, sess.presCtx);
    let mountedCount = autoCount;

    if (autoCount === 0 && layers.length > 0) {
      const ctxHostCls = cls("_UIContextLayerHostView");
      const kbHostCls = cls("_UIKeyboardLayerHostView");
      const extHostCls = cls("_UIExternalSceneLayerHostView");

      for (const lyr of layers) {
        const kind = classifySceneLayer(lyr);
        let hv = null;
        if (has(sess.container, "_createHostViewForLayer:")) {
          hv = safe("mkHV", () => sess.container.call("_createHostViewForLayer:", lyr));
        }
        if (!hv) {
          if (kind === "keyboard" && kbHostCls && kbHostCls.instancesRespondToSelector_("initWithKeyboardLayer:owningScene:")) {
            hv = safe("mkKBHV", () => kbHostCls.alloc().call("initWithKeyboardLayer:owningScene:", lyr, sess.scene));
          } else if (kind === "external" && extHostCls && extHostCls.instancesRespondToSelector_("initWithSceneLayer:parentScene:")) {
            hv = safe("mkExtHV", () => extHostCls.alloc().call("initWithSceneLayer:parentScene:", lyr, sess.scene));
          } else if (ctxHostCls && ctxHostCls.instancesRespondToSelector_("initWithSceneLayer:")) {
            hv = safe("mkCtxHV", () => ctxHostCls.alloc().call("initWithSceneLayer:", lyr));
          }
        }
        if (!hv) continue;

        configureHostViewPresentation(hv, sess.presCtx);
        hv.setTag_(HOST_LAYER_TAG);
        hv.setFrame_([0, 0, sceneW, sceneH]);
        hv.setAutoresizingMask_(18);
        sess.container.addSubview_(hv);
        mountedCount++;
      }
    }

    sess.container.setTransform_(savedTransform);
    if (sess.bodyView && !sess.minimized) {
      const bf = sess.bodyView.bounds();
      layoutSessionHostedContent(sess, bf[2], bf[3]);
    }
    if (mountedCount > 0 && sess.statusLabel) {
      sess.statusLabel.setHidden_(true);
      sess.retryBtn.setHidden_(true);
    }
    sess.mountedSig = mountedCount > 0 ? sig : "";
    sess.mountedCount = mountedCount;
    return mountedCount;
  }

  function releaseSessionLease(sess, forNativeTakeover) {
    if (!sess) return;
    const oldScene = sess.scene;
    const oldBid = sess.bid;
    const oldSid = sess.sceneId;
    const oldSnap = sess.origSettings;

    sess.leaseActive = false;
    sess.probeId++;
    sess.scene = null;
    sess.sceneId = "";
    sess.origSettings = null;
    sess.mountedSig = "";
    sess.mountedCount = 0;

    if (keyboardFocusBid === oldBid) releaseKeyboardFocusRule();
    releaseSessionAssertion(sess);
    if (oldBid || oldSid) syncMilkyWayBackgrounder(oldBid, oldSid, false);

    if (sess.fallbackHM) {
      const reqId = REQUESTER_PREFIX + oldBid;
      safe("disFallbackHM", () => {
        if (has(sess.fallbackHM, "disableHostingForRequester:")) sess.fallbackHM.disableHostingForRequester_(reqId);
      });
      sess.fallbackHM = null;
    }

    if (sess.container) {
      const v = sess.container;
      sess.container = null;
      sess.presCtx = null;
      invalidateContainerTree(v);
      safe("rmCont", () => { if (has(v, "removeFromSuperview")) v.removeFromSuperview(); });
    }

    if (oldScene && isSceneValid(oldScene)) {
      const isNowFront = oldBid && frontmostBundleID() === oldBid;
      mutateSceneSettings(oldScene, mut => {
        const [refW, refH] = canonicalDisplaySize(mut);
        if (has(mut, "setFrame:")) mut.setFrame_([0, 0, refW, refH]);
        if (sysMajor >= 27 && oldSnap) {
          if (has(mut, "setInterfaceOrientationMode:") && has(oldSnap, "interfaceOrientationMode")) {
            mut.setInterfaceOrientationMode_(oldSnap.interfaceOrientationMode());
          }
          if (has(mut, "setPreferredKeyboardNamespaceIdentifier:") && has(oldSnap, "preferredKeyboardNamespaceIdentifier")) {
            mut.setPreferredKeyboardNamespaceIdentifier_(oldSnap.preferredKeyboardNamespaceIdentifier());
          }
          if (has(mut, "setSceneFrameInKeyboardReferenceSpace:") && has(oldSnap, "sceneFrameInKeyboardReferenceSpace")) {
            mut.setSceneFrameInKeyboardReferenceSpace_(oldSnap.sceneFrameInKeyboardReferenceSpace());
          }
        }
        if (!forNativeTakeover && !isNowFront) {
          if (has(mut, "setForeground:")) mut.setForeground_(false);
          if (has(mut, "setBackgrounded:")) mut.setBackgrounded_(true);
        }
      });
    }
  }

  function showSessionStatus(sess, msg, showWakeBtn) {
    if (!sess || !sess.statusLabel || !sess.bodyView) return;
    const bf = sess.bodyView.bounds();
    const bW = Math.max(150, bf[2]), bH = Math.max(150, bf[3]);
    sess.statusLabel.setText_(msg);
    sess.statusLabel.setFrame_([12, Math.round(bH / 2 - 58), bW - 24, 78]);
    sess.statusLabel.setHidden_(false);
    sess.retryBtn.setFrame_([Math.round(bW / 2 - 78), Math.round(bH / 2 + 24), 156, 34]);
    sess.retryBtn.setHidden_(!showWakeBtn);
  }

  function mountSceneIntoSession(sess, scene) {
    if (!sess || !scene || !sess.bodyView) return false;
    if (sess.leaseActive && sess.scene !== scene) {
      releaseSessionLease(sess, false);
    }

    const bid = sess.bid;
    const sid = sceneIdentifierOf(scene) || ("sceneID:" + bid + "-default");
    if (!sess.origSettings && has(scene, "settings")) {
      sess.origSettings = safe("snapOrig", () => {
        const s = scene.settings();
        return s && has(s, "mutableCopy") ? s.mutableCopy() : null;
      });
    }

    sess.scene = scene;
    sess.sceneId = sid;
    sess.leaseActive = true;
    const myProbe = ++sess.probeId;

    syncMilkyWayBackgrounder(bid, sid, true);
    const [dispW, dispH] = canonicalDisplaySize(null);
    mutateSceneSettings(scene, mut => configureHostedPhoneSettings(mut, dispW, dispH));
    acquireSessionAssertion(sess);
    if (focusedBid === bid) syncKeyboardFocusToFocusedWindow();

    const [sceneW, sceneH] = sceneNativeCanvasSize(scene);
    sess.nativeSize = [sceneW, sceneH];
    sess.presCtx = createIOS26PresentationContext();

    let container = null;
    const contCls = cls("_UISceneLayerHostContainerView");
    if (contCls) {
      container = safe("mkSceneCont", () => {
        let c = null;
        if (contCls.instancesRespondToSelector_("initWithScene:debugDescription:")) {
          c = contCls.alloc().call("initWithScene:debugDescription:", scene, "Mado " + bid);
        } else if (contCls.instancesRespondToSelector_("initWithScene:")) {
          c = contCls.alloc().initWithScene_(scene);
        }
        if (c) {
          c.setFrame_([0, 0, sceneW, sceneH]);
          c.setClipsToBounds_(true);
          c.setUserInteractionEnabled_(true);
          if (sess.presCtx && has(c, "_setPresentationContext:")) {
            c.call("_setPresentationContext:", sess.presCtx);
          }
        }
        return c;
      });
    }

    if (!container && has(scene, "hostManager")) {
      const reqId = REQUESTER_PREFIX + bid;
      container = safe("legacyHM", () => {
        const hm = scene.hostManager();
        if (!hm) return null;
        if (has(hm, "enableHostingForRequester:orderFront:")) hm.enableHostingForRequester_orderFront_(reqId, true);
        if (has(hm, "hostViewForRequester:enableAndOrderFront:")) {
          const hv = hm.hostViewForRequester_enableAndOrderFront_(reqId, true);
          if (hv) {
            sess.fallbackHM = hm;
            configureHostViewPresentation(hv, sess.presCtx);
            return hv;
          }
        }
        return null;
      });
    }

    if (!container) {
      showSessionStatus(sess, "Không thể tạo khung cho " + appNameFor(bid) + ".\nChạm nút dưới để đánh thức.", true);
      return false;
    }

    sess.container = container;
    sess.bodyView.insertSubview_atIndex_(container, 0);

    // Re-layout window now that we know exact scene aspect ratio
    layoutSessionWindow(sess, false);
    const mounted = rebuildSessionLayers(sess, "initialMount", true);

    if (mounted > 0) {
      sess.statusLabel.setHidden_(true);
      sess.retryBtn.setHidden_(true);
    } else {
      showSessionStatus(sess, "Đang nạp giao diện " + appNameFor(bid) + "…", false);
    }

    for (const delay of [0.10, 0.28, 0.65, 1.25]) {
      after(delay, () => {
        if (!sessions.has(bid) || !sess.leaseActive || sess.probeId !== myProbe || !sess.scene) return;
        acquireSessionAssertion(sess);
        if (focusedBid === bid) syncKeyboardFocusToFocusedWindow();
        mutateSceneSettings(sess.scene, mut => configureHostedPhoneSettings(mut, dispW, dispH));
        const count = rebuildSessionLayers(sess, "warmup+" + delay + "s", false);
        if (delay >= 1.2 && count === 0) {
          showSessionStatus(sess, appNameFor(bid) + " đang ngủ đông.\nChạm nút dưới để mở đánh thức nhanh.", true);
        }
      });
    }
    return true;
  }

  function activateSessionScene(sess) {
    if (!sess) return;
    const bid = sess.bid;
    if (frontmostBundleID() === bid) {
      releaseSessionLease(sess, false);
      showSessionStatus(sess, appNameFor(bid) + " đang mở toàn màn hình.\nHãy về Màn hình chính rồi bấm Thử lại.", true);
      return;
    }

    const existing = findBestScene(bid);
    if (existing && pidForBundleId(bid, existing) > 0) {

      mountSceneIntoSession(sess, existing);
      return;
    }

    releaseSessionLease(sess, false);
    const myProbe = ++sess.probeId;
    showSessionStatus(sess, "Đang khởi chạy " + appNameFor(bid) + "…", false);
    requestAppBootstrap(bid);

    const schedule = [0.06, 0.12, 0.20, 0.28, 0.35, 0.45, 0.60, 0.80, 1.0, 1.2];
    let idx = 0;
    const stepProbe = () => {
      const wait = idx < schedule.length ? schedule[idx] : 1.0;
      after(wait, () => {
        if (sessions.get(bid)!==sess || sess.probeId!==myProbe || covered || locked()) return;
        if (frontmostBundleID() === bid) {
          showSessionStatus(sess, appNameFor(bid) + " đang mở toàn màn hình.", true);
          return;
        }
        let sc = findBestScene(bid);
        const pid = pidForBundleId(bid, sc);
        if (pid > 0 && !sc) sc = createCanonicalSceneIfPossible(bid) || findBestScene(bid);
        if (sc && pid > 0) {
          mountSceneIntoSession(sess, sc);
          return;
        }
        idx++;


        if (idx < 12) stepProbe();
        else showSessionStatus(sess, "Chưa dựng được Scene nền.\nChạm nút dưới để đánh thức ứng dụng.", true);
      });
    };
    stepProbe();
  }

  // ---- Passthrough Multi-Window Host Canvas (MWPassthroughWindow + MWPassthroughView) ----
  function ensurePanelWindow() {
    const sc = updateScreenMetrics();
    if (!sc) return false;
    if (panelWin) {
      if (!sc.isEqual_(panelWin.windowScene())) panelWin.setWindowScene_(sc);
      panelWin.setFrame_([0, 0, screen[0], screen[1]]);
      panelRoot.setFrame_([0, 0, screen[0], screen[1]]);
      return true;
    }

    const ptWinCls = cls("MWPassthroughWindow");
    const ptViewCls = cls("MWPassthroughView");
    hasNativePassthrough = !!(ptWinCls && ptViewCls);

    panelWin = (ptWinCls || cls("UIWindow")).alloc().initWithWindowScene_(sc);
    panelWin.setWindowLevel_(1050);
    panelWin.setTag_(PANEL_TAG);
    panelWin.setFrame_([0, 0, screen[0], screen[1]]);
    panelWin.setBackgroundColor_(color("clearColor"));
    panelWin.setOpaque_(false);
    if (has(panelWin, "setOverrideUserInterfaceStyle:")) panelWin.setOverrideUserInterfaceStyle_(2);

    panelVC = cls("UIViewController").alloc().init();
    if (ptViewCls) {
      panelRoot = ptViewCls.alloc().initWithFrame_([0, 0, screen[0], screen[1]]);
      panelVC.setView_(panelRoot);
    } else {
      panelRoot = panelVC.view();
      panelRoot.setFrame_([0, 0, screen[0], screen[1]]);
    }
    panelRoot.setTag_(PANEL_ROOT_TAG);
    panelRoot.setBackgroundColor_(color("clearColor"));
    panelWin.setRootViewController_(panelVC);
    panelWin.setHidden_(true);
    panelWin.setUserInteractionEnabled_(false);
    whenGone(panelWin, "setHidden:", 1);
    return true;
  }

  function syncPanelVisibility() {
    if (!panelWin) return;
    const shouldShow = enabled && !covered && sessions.size > 0 && !windowsStashed;
    panelWin.setUserInteractionEnabled_(shouldShow);
    panelWin.setHidden_(!shouldShow);
    updateHandleBadge();
    syncKeyboardFocusToFocusedWindow();
  }

  // ---- MilkyWay Free-Floating Window Creation, Dragging, Resizing & Minimize ----
  function sessionWindowSize(sess) {
    if (sess.minimized) return [sess.edgeSide?roundedSetting("tab",46,44,68):MINI_W,BAR_H,0];
    const minW = Math.round(Math.max(156, screen[0] * 0.40));
    const maxW = screen[0] - 12;
    const w = Math.round(Math.max(minW, Math.min(maxW, screen[0] * sess.scale)));
    const refW = sess.nativeSize[0] > 100 ? sess.nativeSize[0] : screen[0];
    const refH = sess.nativeSize[1] > 100 ? sess.nativeSize[1] : screen[1];
    const aspect = refH / Math.max(1, refW);
    let bodyH;
    if (isFreeAspect() && sess.customBodyH > 120) {
      bodyH = Math.round(Math.max(130, Math.min(screen[1] - 96, sess.customBodyH)));
    } else {
      bodyH = Math.round(Math.min(screen[1] - 96, w * aspect));
    }
    return [w, BAR_H + bodyH, bodyH];
  }

  function clampWindowPosition(pos, w, totalH) {
    const dx = Math.max(0, screen[0] - w);
    const top = screen[1] >= 800 ? 54 : 33;
    const bottom = Math.max(top,screen[1] - totalH - (screen[1] >= 800 ? 34 : 18));
    return [Math.min(dx,Math.max(0,Math.round(pos[0]))),Math.max(top,Math.min(bottom,Math.round(pos[1])))];
  }

  // Use the nearest free track along the requested edge. A minimized window
  // must not cover the launcher or another app's tab.
  function placeMini(sess) {
    const [w,h]=sessionWindowSize(sess);
    const [x,y]=clampWindowPosition(sess.pos,w,h);
    const wanted=sess.edgeSide<0?0:sess.edgeSide>0?screen[0]-w:x;
    const blocks=[];
    if (handleWin && showEdgeHandlePref()) blocks.push(handleWin.frame());
    for(const other of sessions.values()) {
      if(other===sess || !other.minimized) continue;
      const [ow,oh]=sessionWindowSize(other);
      blocks.push([...other.pos,ow,oh]);
    }
    const candidates=[y];
    for(const [,by,,bh] of blocks) candidates.push(by+bh+6,by-h-6);
    candidates.sort((a,b)=>Math.abs(a-y)-Math.abs(b-y));
    for(const yy of candidates) {
      const p=clampWindowPosition([wanted,yy],w,h);
      if(!blocks.some(([bx,by,bw,bh])=>p[0]+w>bx-4 && p[0]<bx+bw+4 && p[1]+h>by-4 && p[1]<by+bh+4)) return p;
    }
    return [wanted,y];
  }
  function changeMini(sess,small,side) {
    if(small && !sess.minimized) sess.returnPos=sess.pos.slice();
    if(!small && sess.returnPos) sess.pos=sess.returnPos.slice();
    sess.minimized=small;
    sess.edgeSide=small?(side||0):0;
    if(small) sess.pos=placeMini(sess);
    focusSession(sess);
    layoutSessionWindow(sess,true);
    recordWindowPlacement(sess);
    saveState();
  }

  function pickInitialPlacement(bid) {
    const saved = savedPositions[bid];
    let scale = defaultScale;
    let customBodyH = 0;
    if (Array.isArray(saved) && saved.length >= 3) {
      if (saved[2] >= 0.38 && saved[2] <= 0.94) scale = saved[2];
      if (saved[3] > 120) customBodyH = saved[3];
    }

    const w = Math.round(screen[0] * scale);
    const h = Math.round(w * (screen[1] / Math.max(1, screen[0]))) + BAR_H;

    // If no other windows are at the saved position, use saved position; otherwise smartly cascade/split!
    const count = sessions.size;
    if (Array.isArray(saved) && count === 0) {
      return { pos: clampWindowPosition([saved[0], saved[1]], w, h), scale, customBodyH };
    }

    if (count === 0) {
      const x = leftSide ? 10 : Math.max(10, screen[0] - w - 10);
      const y = Math.max(58, Math.round((screen[1] - h) * 0.38));
      return { pos: [x, y], scale, customBodyH };
    }

    // Smart multi-window placement: stagger vertically & horizontally so all open tabs stay visible!
    const baseScale = count >= 1 && scale > 0.62 ? 0.56 : scale;
    const nw = Math.round(screen[0] * baseScale);
    const nh = Math.round(nw * (screen[1] / Math.max(1, screen[0]))) + BAR_H;
    const slot = count % 4;
    const candidates = [
      [10, 56],
      [Math.max(10, screen[0] - nw - 10), Math.max(96, Math.min(screen[1] - nh - 28, Math.round(screen[1] * 0.44)))],
      [Math.max(10, Math.round((screen[0] - nw) / 2)), 80],
      [14, Math.max(110, screen[1] - nh - 40)],
    ];
    const picked = candidates[slot];
    return { pos: clampWindowPosition(picked, nw, nh), scale: baseScale, customBodyH: 0 };
  }

  function updateSessionStar(sess) {
    if (!sess || !sess.starBtn) return;
    const fav = isFavorite(sess.bid);
    sess.starBtn.setTitle_forState_(fav ? "★" : "☆", 0);
    sess.starBtn.setTintColor_(fav ? color("systemYellowColor") : color("whiteColor"));
  }

  let focusBorderCol = null;
  let idleBorderCol = null;
  function updateWindowFocusStyles() {
    if (!focusBorderCol) focusBorderCol = accents();
    if (!idleBorderCol) idleBorderCol = cls("UIColor").colorWithWhite_alpha_(1.0, 0.18);
    for (const [bid, sess] of sessions.entries()) {
      const isFoc = bid === focusedBid;
      sess.shadowView.layer().setBorderWidth_(isFoc ? 1.5 : 0.8);
      if (has(sess.shadowView.layer(), "setBorderColor:")) {
        safe("bdrCol", () => sess.shadowView.layer().setBorderColor_((isFoc ? focusBorderCol : idleBorderCol).CGColor()));
      }
      sess.barView.setBackgroundColor_(
        isFoc
          ? (pref("mint") ? cls("UIColor").colorWithRed_green_blue_alpha_(0.06,0.23,0.23,0.98) : cls("UIColor").colorWithRed_green_blue_alpha_(0.17,0.13,0.31,0.98))
          : cls("UIColor").colorWithWhite_alpha_(0.11, 0.93)
      );
    }
  }

  function focusSession(sess) {
    if (!sess || !sessions.has(sess.bid)) return;
    const idx = zOrder.indexOf(sess.bid);
    if (idx >= 0) zOrder.splice(idx, 1);
    zOrder.push(sess.bid);
    focusedBid = sess.bid;
    pinnedBid = sess.bid;
    if (panelRoot && sess.frameView) panelRoot.bringSubviewToFront_(sess.frameView);
    updateWindowFocusStyles();
    updateHandleAppearance();
    syncKeyboardFocusToFocusedWindow();
  }

  function layoutSessionWindow(sess, animated) {
    if (!sess || !sess.frameView) return;
    const [w, totalH, bodyH] = sessionWindowSize(sess);
    sess.pos = clampWindowPosition(sess.pos, w, totalH);
    const radius = sess.minimized
      ? 16
      : Math.max(14, Math.min(34, Math.round(displayCornerRadius() * (w / Math.max(1, screen[0])) * 0.82)));

    const apply = () => {
      sess.frameView.setFrame_([sess.pos[0], sess.pos[1], w, totalH]);
      sess.shadowView.setFrame_([0, 0, w, totalH]);
      sess.shadowView.layer().setCornerRadius_(radius);
      sess.shellView.setFrame_([0, 0, w, totalH]);
      sess.shellView.layer().setCornerRadius_(radius);
      sess.barView.setFrame_([0, 0, w, BAR_H]);

      if (sess.minimized) {
        sess.starBtn.setHidden_(true);
        sess.addBtn.setHidden_(true);
        sess.fullBtn.setHidden_(true);
        const edge=!!sess.edgeSide;
        sess.iconView.setHidden_(false);
        sess.iconView.setFrame_([edge?(w-26)/2:9,edge?6:9,edge?26:20,edge?26:20]);
        sess.titleLabel.setHidden_(edge);
        sess.titleLabel.setFrame_([34,7,Math.max(0,w-101),24]);
        sess.minBtn.setHidden_(edge);
        sess.minBtn.setFrame_([w-64,0,32,BAR_H]);
        sess.minBtn.setTitle_forState_("↗",0);
        sess.closeBtn.setHidden_(edge);
        sess.closeBtn.setFrame_([w-32,0,32,BAR_H]);
        sess.bodyView.setHidden_(true);
        sess.resizeGripL.setHidden_(true);
        sess.resizeGripR.setHidden_(true);
      } else {
        const compact=w<220, hideIcon=w<186;
        sess.starBtn.setHidden_(compact);
        sess.addBtn.setHidden_(false);
        sess.fullBtn.setHidden_(false);
        sess.iconView.setHidden_(hideIcon);
        sess.minBtn.setHidden_(false);
        sess.closeBtn.setHidden_(false);
        sess.titleLabel.setHidden_(false);
        sess.starBtn.setFrame_([1,0,30,BAR_H]);
        sess.addBtn.setFrame_([compact?0:31,0,30,BAR_H]);
        sess.iconView.setFrame_([compact?33:64,9,20,20]);
        const start=hideIcon?30:compact?56:87;
        sess.titleLabel.setFrame_([start,7,Math.max(0,w-start-92),24]);
        sess.minBtn.setFrame_([w-90,0,30,BAR_H]);
        sess.minBtn.setTitle_forState_("−",0);
        sess.fullBtn.setFrame_([w-60,0,30,BAR_H]);
        sess.closeBtn.setFrame_([w-30,0,30,BAR_H]);

        sess.bodyView.setHidden_(false);
        sess.bodyView.setFrame_([0, BAR_H, w, bodyH]);
        sess.resizeGripL.setHidden_(false);
        sess.resizeGripR.setHidden_(false);
        sess.resizeGripL.setFrame_([0, totalH - 24, 24, 24]);
        sess.resizeGripR.setFrame_([w - 24, totalH - 24, 24, 24]);
        layoutSessionHostedContent(sess, w, bodyH);
      }
    };

    if (animated) {
      const V = cls("UIView");
      V.beginAnimations_context_(null, null);
      V.setAnimationDuration_(0.20);
      apply();
      V.commitAnimations();
    } else {
      apply();
    }
  }

  function makeSessionBarBtn(sess, label, x, fn) {
    const b = cls("UIButton").buttonWithType_(1);
    b.setFrame_([x, 2, 26, 28]);
    b.setTitle_forState_(label, 0);
    b.titleLabel().setFont_(cls("UIFont").boldSystemFontOfSize_(13.5));
    b.setTintColor_(color("whiteColor"));
    b.addTarget_action_forControlEvents_(makeTarget(fn, sess.targets), TARGET_SEL, 64);
    sess.barView.addSubview_(b);
    return b;
  }

  function createFloatingSession(bid) {
    const placement = pickInitialPlacement(bid);
    const sess = {
      bid,
      sceneId: "",
      scene: null,
      leaseActive: false,
      origSettings: null,
      container: null,
      presCtx: null,
      fallbackHM: null,
      nativeSize: [screen[0], screen[1]],
      assertion: null,
      mountedSig: "",
      mountedCount: 0,
      probeId: 0,
      pos: placement.pos,
      scale: placement.scale,
      customBodyH: placement.customBodyH,
      minimized: false,
      dragStartPos: [0, 0],
      resizeStart: [0, 0, 0, 0], // [x, scale, w, bodyH]
      targets: [],
    };

    const [w, totalH, bodyH] = sessionWindowSize(sess);

    const frameView = cls("UIView").alloc().initWithFrame_([sess.pos[0], sess.pos[1], w, totalH]);
    frameView.setBackgroundColor_(color("clearColor"));
    frameView.setClipsToBounds_(false);
    sess.frameView = frameView;

    const shadowView = cls("UIView").alloc().initWithFrame_([0, 0, w, totalH]);
    shadowView.setBackgroundColor_(cls("UIColor").colorWithWhite_alpha_(0.08, 0.96));
    shadowView.layer().setShadowOpacity_(0.38);
    shadowView.layer().setShadowRadius_(12);
    shadowView.layer().setShadowOffset_([0, 4]);
    frameView.addSubview_(shadowView);
    sess.shadowView = shadowView;

    const shellView = cls("UIView").alloc().initWithFrame_([0, 0, w, totalH]);
    shellView.setBackgroundColor_(cls("UIColor").colorWithWhite_alpha_(0.07, 1));
    shellView.setClipsToBounds_(true);
    frameView.addSubview_(shellView);
    sess.shellView = shellView;

    // Live app body container (ZERO gesture recognizers attached here so 100% of touches pass into hosted app!)
    const bodyView = cls("UIView").alloc().initWithFrame_([0, BAR_H, w, bodyH]);
    bodyView.setBackgroundColor_(cls("UIColor").colorWithWhite_alpha_(0.07, 1));
    bodyView.setClipsToBounds_(true);
    bodyView.setUserInteractionEnabled_(true);
    shellView.addSubview_(bodyView);
    sess.bodyView = bodyView;

    const statusLabel = cls("UILabel").alloc().initWithFrame_([12, 60, w - 24, 78]);
    statusLabel.setNumberOfLines_(0);
    statusLabel.setTextAlignment_(1);
    statusLabel.setFont_(cls("UIFont").systemFontOfSize_(12.5));
    statusLabel.setTextColor_(color("lightGrayColor"));
    statusLabel.setHidden_(true);
    bodyView.addSubview_(statusLabel);
    sess.statusLabel = statusLabel;

    const retryBtn = cls("UIButton").buttonWithType_(1);
    retryBtn.setFrame_([Math.round(w / 2 - 78), 144, 156, 34]);
    retryBtn.setBackgroundColor_(color("systemBlueColor"));
    retryBtn.setTitleColor_forState_(color("whiteColor"), 0);
    retryBtn.titleLabel().setFont_(cls("UIFont").boldSystemFontOfSize_(12.5));
    retryBtn.setTitle_forState_("Đánh thức / Thử lại", 0);
    retryBtn.layer().setCornerRadius_(17);
    retryBtn.addTarget_action_forControlEvents_(makeTarget(() => {
      if (frontmostBundleID() === sess.bid) {
        if (dismissFrontmostToHomeScreen()) {
          after(0.50, () => { if (sessions.get(sess.bid)===sess && !locked()) activateSessionScene(sess); });
        } else {
          activateSessionScene(sess);
        }
        return;
      }
      safe("wakeApp", () => app().launchApplicationWithIdentifier_suspended_(sess.bid, false));
    }, sess.targets), TARGET_SEL, 64);
    retryBtn.setHidden_(true);
    bodyView.addSubview_(retryBtn);
    sess.retryBtn = retryBtn;

    // MilkyWay Free-Drag Title Bar
    const barView = cls("UIView").alloc().initWithFrame_([0, 0, w, BAR_H]);
    barView.setBackgroundColor_(cls("UIColor").colorWithWhite_alpha_(0.12, 0.95));
    shellView.addSubview_(barView);
    sess.barView = barView;

    sess.starBtn = makeSessionBarBtn(sess, "☆", 3, () => {
      focusSession(sess);
      toggleFavorite(sess.bid);
    });
    sess.addBtn = makeSessionBarBtn(sess, "＋", 29, () => {
      focusSession(sess);
      if (menuOpen) closeMenu(); else openMenu();
    });

    const iconView = cls("UIImageView").alloc().initWithFrame_([57, 7, 18, 18]);
    iconView.setClipsToBounds_(true);
    iconView.layer().setCornerRadius_(4.5);
    iconView.setImage_(appIconFor(bid));
    barView.addSubview_(iconView);
    sess.iconView = iconView;

    const titleLabel = cls("UILabel").alloc().initWithFrame_([79, 4, Math.max(32, w - 163), 24]);
    titleLabel.setText_(appNameFor(bid));
    titleLabel.setFont_(cls("UIFont").boldSystemFontOfSize_(12));
    titleLabel.setTextColor_(color("whiteColor"));
    barView.addSubview_(titleLabel);
    sess.titleLabel = titleLabel;

    sess.minBtn = makeSessionBarBtn(sess, "—", w - 82, () => {
      sess.lastButton=Date.now();
      changeMini(sess,!sess.minimized,0);
    });

    sess.fullBtn = makeSessionBarBtn(sess, "⤢", w - 55, () => {
      const targetBid = sess.bid;
      closeFloatingWindow(targetBid, true);
      after(0.12, () => { if(enabled && !locked()) safe("openFull", () => app().launchApplicationWithIdentifier_suspended_(targetBid, false)); });
    });

    sess.closeBtn = makeSessionBarBtn(sess, "✕", w - 28, () => {
      closeFloatingWindow(sess.bid, false);
    });

    // Tap title bar -> bring window to front & claim keyboard focus (or un-minimize on double tap / tap when minimized)
    function onButton(g) {
      const x=g.locationInView_(barView)[0], w=sessionWindowSize(sess)[0];
      if(sess.minimized) return !sess.edgeSide && x>=w-64;
      return x<(w<220?30:61) || x>=w-90;
    }
    const barTap = cls("UITapGestureRecognizer").alloc().initWithTarget_action_(makeTarget(g => {
      if (!sessions.has(sess.bid) || Date.now()-(sess.lastButton||0)<460 || onButton(g)) return;
      if(sess.minimized) changeMini(sess,false,0);
      else focusSession(sess);
    }, sess.targets), TARGET_SEL);
    const barDoubleTap = cls("UITapGestureRecognizer").alloc().initWithTarget_action_(makeTarget(g => {
      if (!sessions.has(sess.bid) || Date.now()-(sess.lastButton||0)<460 || onButton(g)) return;
      changeMini(sess,!sess.minimized,0);
    }, sess.targets), TARGET_SEL);
    barDoubleTap.setNumberOfTapsRequired_(2);
    barTap.requireGestureRecognizerToFail_(barDoubleTap);
    barTap.setCancelsTouchesInView_(false);
    barDoubleTap.setCancelsTouchesInView_(false);
    barView.addGestureRecognizer_(barTap);
    barView.addGestureRecognizer_(barDoubleTap);

    // Free Drag Anywhere on Screen!
    const barPan = cls("UIPanGestureRecognizer").alloc().initWithTarget_action_(makeTarget(g => {
      const st = Number(g.state());
      const tr = g.translationInView_(panelRoot);
      if (st === 1) {
        focusSession(sess);
        sess.dragStartPos = [sess.pos[0], sess.pos[1]];
      } else if (st === 2) {
        const [cw, ch] = sessionWindowSize(sess);
        const x=sess.dragStartPos[0]+tr[0],y=sess.dragStartPos[1]+tr[1];
        const p=clampWindowPosition([x,y],cw,ch);
        const shown=Math.max(-cw+44,Math.min(screen[0]-44,x));
        sess.frameView.setFrame_([shown,p[1],cw,ch]);
      } else if(st===3) {
        const [cw,ch]=sessionWindowSize(sess);
        const x=sess.dragStartPos[0]+tr[0],y=sess.dragStartPos[1]+tr[1];
        const threshold=roundedSetting("pull",30,16,72);
        if(sess.edgeSide && -sess.edgeSide*tr[0]>=threshold) return changeMini(sess,false,0);
        const side=x<-24?-1:x+cw>screen[0]+24?1:0;
        if(side && (pref("edge")==null || !!pref("edge")) && !sess.edgeSide) {
          if(!sess.minimized) sess.returnPos=sess.dragStartPos.slice();
          sess.edgeSide=side; sess.minimized=true;
          syncKeyboardFocusToFocusedWindow();
        }
        sess.pos=clampWindowPosition([x,y],cw,ch);
        if(sess.minimized) sess.pos=placeMini(sess);
        layoutSessionWindow(sess,true);
        recordWindowPlacement(sess);
        saveState();
      } else if(st===4 || st===5) layoutSessionWindow(sess,true);
    }, sess.targets), TARGET_SEL);
    barView.addGestureRecognizer_(barPan);

    // Dual Bottom-Left & Bottom-Right Resize Grips
    const makeGrip = (isLeft) => {
      const grip = cls("UILabel").alloc().initWithFrame_([isLeft ? 0 : w - 24, totalH - 24, 24, 24]);
      grip.setText_(isLeft ? "◣" : "◢");
      grip.setTextAlignment_(1);
      grip.setFont_(cls("UIFont").systemFontOfSize_(13));
      grip.setTextColor_(cls("UIColor").colorWithWhite_alpha_(1, 0.58));
      grip.setUserInteractionEnabled_(true);

      const rPan = cls("UIPanGestureRecognizer").alloc().initWithTarget_action_(makeTarget(g => {
        const st = Number(g.state());
        const tr = g.translationInView_(panelRoot);
        if (st === 1) {
          focusSession(sess);
          const [cw, , cbh] = sessionWindowSize(sess);
          sess.resizeStart = [sess.pos[0], sess.scale, cw, cbh];
        } else if (st === 2) {
          const dx = isLeft ? -tr[0] : tr[0];
          const newScale = Math.min(0.92, Math.max(0.40, sess.resizeStart[1] + dx / Math.max(200, screen[0])));
          sess.scale = newScale;
          if (isFreeAspect()) {
            sess.customBodyH = Math.max(130, Math.min(screen[1] - 96, sess.resizeStart[3] + tr[1]));
          } else {
            sess.customBodyH = 0;
          }
          if (isLeft) {
            const [newW] = sessionWindowSize(sess);
            sess.pos[0] = sess.resizeStart[0] + (sess.resizeStart[2] - newW);
          }
          layoutSessionWindow(sess, false);
        } else if (st === 3 || st === 4) {
          recordWindowPlacement(sess);
          saveState();
        }
      }, sess.targets), TARGET_SEL);

      const rDbl = cls("UITapGestureRecognizer").alloc().initWithTarget_action_(makeTarget(() => {
        focusSession(sess);
        sess.scale = sess.scale < 0.68 ? 0.80 : 0.54;
        sess.customBodyH = 0;
        layoutSessionWindow(sess, true);
        recordWindowPlacement(sess);
        saveState();
      }, sess.targets), TARGET_SEL);
      rDbl.setNumberOfTapsRequired_(2);

      grip.addGestureRecognizer_(rPan);
      grip.addGestureRecognizer_(rDbl);
      shellView.addSubview_(grip);
      return grip;
    };

    sess.resizeGripL = makeGrip(true);
    sess.resizeGripR = makeGrip(false);

    updateSessionStar(sess);
    panelRoot.addSubview_(frameView);
    layoutSessionWindow(sess, false);
    return sess;
  }

  function openFloatingWindow(bid, retry) {
    if (!enabled || covered || locked() || !canList(bid)) return;
    const launch=++pendingLaunch;
    if (!ensureHandleWindow() || !ensurePanelWindow()) return;

    windowsStashed = false;

    // If app is already open as a floating window, un-minimize & focus it to front!
    if (sessions.has(bid)) {
      const existing = sessions.get(bid);
      if (existing.minimized) {
        changeMini(existing,false,0);
      }
      focusSession(existing);
      syncPanelVisibility();
      if (!existing.leaseActive || !existing.scene) activateSessionScene(existing);
      return;
    }

    // If this app is currently frontmost fullscreen, transition home first then spawn window!
    if (frontmostBundleID() === bid) {
      if (!retry && dismissFrontmostToHomeScreen()) {
        after(0.48, () => {if(launch===pendingLaunch) openFloatingWindow(bid,true);});
        return;
      }
    }

    // Do not discard a window the user is still working in.
    if(sessions.size>=maxOpenWindows()) {
      menuTab=0;
      syncPanelVisibility();
      openMenu();
      return;
    }

    const sess = createFloatingSession(bid);
    sessions.set(bid, sess);
    zOrder.push(bid);
    focusSession(sess);
    recordWindowPlacement(sess);
    saveState();
    syncPanelVisibility();
    activateSessionScene(sess);
    if (menuOpen) rebuildMenuRows();
  }

  function closeFloatingWindow(bid, forNativeTakeover) {
    const sess = sessions.get(bid);
    if (!sess) return;
    recordWindowPlacement(sess);
    releaseSessionLease(sess, !!forNativeTakeover);
    clearTargetPool(sess.targets);
    if (sess.frameView && has(sess.frameView, "removeFromSuperview")) {
      sess.frameView.removeFromSuperview();
    }
    sessions.delete(bid);
    const idx = zOrder.indexOf(bid);
    if (idx >= 0) zOrder.splice(idx, 1);

    if (focusedBid === bid) {
      focusedBid = zOrder.length ? zOrder[zOrder.length - 1] : "";
    }
    updateWindowFocusStyles();
    updateHandleAppearance();
    syncPanelVisibility();
    saveState();
    if (menuOpen) rebuildMenuRows();
    if (sessions.size === 0) scheduleAutoNub();
  }

  function closeAllFloatingWindows() {
    for (const bid of Array.from(sessions.keys())) {
      closeFloatingWindow(bid, false);
    }
    windowsStashed = false;
    syncPanelVisibility();
  }

  function toggleStashAllWindows() {
    if (sessions.size === 0 || !showEdgeHandlePref()) return;
    windowsStashed = !windowsStashed;
    syncPanelVisibility();
    scheduleAutoNub();
  }

  // ---- POHandle Edge Launcher with Multi-Tab Badge ----
  function handleMetrics() {
    const raw = Number(pref("handleSize"));
    const side = raw >= 32 && raw <= 58 ? raw : 40;
    const touchBox = Math.max(52, side + 12);
    return [side, touchBox];
  }

  function updateHandleBadge() {
    if (!handleBadge) return;
    const n = sessions.size;
    if (n <= 0) {
      handleBadge.setHidden_(true);
      return;
    }
    handleBadge.setText_(String(n));
    handleBadge.setBackgroundColor_(
      windowsStashed
        ? cls("UIColor").colorWithRed_green_blue_alpha_(0.96, 0.58, 0.12, 0.96)
        : cls("UIColor").colorWithRed_green_blue_alpha_(0.16, 0.56, 0.98, 0.96)
    );
    handleBadge.setHidden_(false);
  }

  function scheduleAutoNub() {
    const sec = roundedSetting("autoNubSec",4,0,30);
    const mine = ++nubTurn;
    if (isNubbed) {
      isNubbed = false;
      layoutHandle(true);
    }
    if (!sec || sec <= 0 || menuOpen) return;
    after(sec, () => {
      if (mine !== nubTurn || menuOpen || !handleWin) return;
      isNubbed = true;
      layoutHandle(true);
    });
  }

  function layoutHandle(animated) {
    if (!handleWin) return;
    const [side, box] = handleMetrics();
    const minY = 72, maxY = Math.max(minY + 20, screen[1] - side - 72);
    const centerY = Math.round(minY + (maxY - minY) * Math.min(1, Math.max(0, handleYRatio)) + side / 2);
    const boxY = Math.round(centerY - box / 2);

    const nubPct = isNubbed ? Math.min(0.80, Math.max(0, roundedSetting("nubPercent",50,0,75) / 100)) : 0;
    const hidden = Math.round(side * nubPct);
    const pillScreenX = leftSide ? (EDGE_GAP - hidden) : (screen[0] - side - EDGE_GAP + hidden);
    const boxX = leftSide ? 0 : (screen[0] - box);
    const pillLocalX = pillScreenX - boxX;
    const pillLocalY = Math.round((box - side) / 2);
    const radius = Math.round(side * ((isNubbed ? 6.0 : 8.5) / 34.0));
    const iconPad = 5;
    const iconSide = Math.max(16, side - iconPad * 2);

    const apply = () => {
      handleWin.setFrame_([boxX, boxY, box, box]);
      handleTouchBox.setFrame_([0, 0, box, box]);
      handlePill.setFrame_([pillLocalX, pillLocalY, side, side]);
      handlePill.setAlpha_(isNubbed ? 0.68 : 0.98);
      handlePill.layer().setCornerRadius_(radius);
      handleBlur.setFrame_([0, 0, side, side]);
      handleBlur.layer().setCornerRadius_(radius);
      handleIconView.setFrame_([iconPad, iconPad, iconSide, iconSide]);
      handleIconView.layer().setCornerRadius_(Math.round(iconSide * 0.23));
      handleBadge.setFrame_([leftSide ? (side - 14) : -4, -4, 18, 18]);
    };

    if (animated) {
      const V = cls("UIView");
      V.beginAnimations_context_(null, null);
      V.setAnimationDuration_(0.22);
      apply();
      V.commitAnimations();
    } else {
      apply();
    }
  }

  function updateHandleAppearance() {
    if (!handleIconView) return;
    const activeBid = focusedBid || (pinnedBid && canList(pinnedBid) ? pinnedBid : "");
    const img = activeBid ? appIconFor(activeBid) : null;
    if (img) {
      handleIconView.setImage_(img);
    } else {
      const sym = safe("sym", () => cls("UIImage").systemImageNamed_("macwindow.on.rectangle"));
      handleIconView.setImage_(sym);
      handleIconView.setTintColor_(color("whiteColor"));
    }
    updateHandleBadge();
  }

  function ensureHandleWindow() {
    if(!enabled || covered || locked()) return false;
    const sc = updateScreenMetrics();
    if (!sc) return false;
    if (handleWin) {
      if (!sc.isEqual_(handleWin.windowScene())) handleWin.setWindowScene_(sc);
      handleWin.setHidden_(!enabled || covered || !showEdgeHandlePref());
      return true;
    }
    const [side, box] = handleMetrics();
    handleWin = cls("UIWindow").alloc().initWithWindowScene_(sc);
    handleWin.setWindowLevel_(1052);
    handleWin.setTag_(HANDLE_TAG);
    handleWin.setBackgroundColor_(color("clearColor"));
    handleWin.setOpaque_(false);
    handleVC = cls("UIViewController").alloc().init();
    handleWin.setRootViewController_(handleVC);
    whenGone(handleWin, "setHidden:", 1);

    handleTouchBox = handleVC.view();
    handleTouchBox.setFrame_([0, 0, box, box]);
    handleTouchBox.setBackgroundColor_(color("clearColor"));
    handleTouchBox.setClipsToBounds_(false);

    handlePill = cls("UIView").alloc().initWithFrame_([0, 0, side, side]);
    handlePill.setBackgroundColor_(cls("UIColor").colorWithWhite_alpha_(1, 0.05));
    handlePill.layer().setShadowOpacity_(0.32);
    handlePill.layer().setShadowRadius_(4);
    handlePill.layer().setShadowOffset_([0, 1]);
    handleTouchBox.addSubview_(handlePill);

    handleBlur = cls("UIVisualEffectView").alloc().initWithEffect_(cls("UIBlurEffect").effectWithStyle_(17));
    handleBlur.setFrame_([0, 0, side, side]);
    handleBlur.setClipsToBounds_(true);
    handleBlur.setUserInteractionEnabled_(false);
    handlePill.addSubview_(handleBlur);

    handleIconView = cls("UIImageView").alloc().initWithFrame_([5, 5, side - 10, side - 10]);
    handleIconView.setContentMode_(1);
    handleIconView.setClipsToBounds_(true);
    handleIconView.setUserInteractionEnabled_(false);
    handlePill.addSubview_(handleIconView);

    handleBadge = cls("UILabel").alloc().initWithFrame_([-4, -4, 18, 18]);
    handleBadge.setFont_(cls("UIFont").boldSystemFontOfSize_(10.5));
    handleBadge.setTextColor_(color("whiteColor"));
    handleBadge.setTextAlignment_(1);
    handleBadge.setClipsToBounds_(true);
    handleBadge.layer().setCornerRadius_(9);
    handleBadge.setHidden_(true);
    handlePill.addSubview_(handleBadge);

    // Tap handle: close menu -> stash/unstash open floating windows -> or open pinned/QuickSwitch
    const tap = cls("UITapGestureRecognizer").alloc().initWithTarget_action_(makeTarget(() => {
      scheduleAutoNub();
      if (menuOpen) { closeMenu(); return; }
      if (sessions.size > 0) {
        toggleStashAllWindows();
        return;
      }
      openMenu();
    }), TARGET_SEL);

    // Long-press handle: open Quick Switch to spawn additional windows/tabs!
    const hold = cls("UILongPressGestureRecognizer").alloc().initWithTarget_action_(makeTarget(g => {
      if (Number(g.state()) !== 1) return;
      scheduleAutoNub();
      if (menuOpen) closeMenu(); else openMenu();
    }), TARGET_SEL);
    hold.setMinimumPressDuration_(0.28);

    const pan = cls("UIPanGestureRecognizer").alloc().initWithTarget_action_(makeTarget(g => {
      const st = Number(g.state());
      const wsc = handleWin ? handleWin.windowScene() : mainWindowScene();
      const coord = wsc ? wsc.screen().fixedCoordinateSpace() : null;
      if (!coord) return;
      const pt = handleTouchBox.convertPoint_toCoordinateSpace_(g.locationInView_(handleTouchBox), coord);

      if (st === 1) {
        handlePanMode = 0;
        handlePanStartPt = [pt[0], pt[1]];
        handlePanStartYRatio = handleYRatio;
        nubTurn++;
      } else if (st === 2) {
        const dx = pt[0] - handlePanStartPt[0];
        const dy = pt[1] - handlePanStartPt[1];
        if (handlePanMode === 0) {
          if (Math.hypot(dx, dy) < 7) return;
          handlePanMode = Math.abs(dx) > Math.abs(dy) * 1.15 ? 1 : 2;
        }
        if (handlePanMode === 2) {
          if (isNubbed) isNubbed = false;
          const [sNow] = handleMetrics();
          const span = Math.max(120, screen[1] - sNow - 144);
          handleYRatio = Math.min(1, Math.max(0, handlePanStartYRatio + dy / span));
          leftSide = pt[0] < screen[0] / 2;
          layoutHandle(false);
          if (menuOpen) layoutMenu();
        }
      } else if (st === 3 || st === 4) {
        if (handlePanMode === 1) {
          const dx = pt[0] - handlePanStartPt[0];
          const inward = leftSide ? dx > 22 : dx < -22;
          const outward = leftSide ? dx < -18 : dx > 18;
          if (inward) {
            isNubbed = false;
            openMenu();
            return;
          }
          if (outward) {
            isNubbed = true;
            layoutHandle(true);
            return;
          }
        }
        for(const sess of sessions.values()) if(sess.minimized){sess.pos=placeMini(sess);layoutSessionWindow(sess,true);}
        saveState();
        scheduleAutoNub();
      }
    }), TARGET_SEL);

    tap.requireGestureRecognizerToFail_(hold);
    tap.requireGestureRecognizerToFail_(pan);
    handleTouchBox.addGestureRecognizer_(tap);
    handleTouchBox.addGestureRecognizer_(hold);
    handleTouchBox.addGestureRecognizer_(pan);

    updateHandleAppearance();
    layoutHandle(false);
    handleWin.setHidden_(!enabled || covered || !showEdgeHandlePref());
    scheduleAutoNub();
    return true;
  }

  // ---- Multi-Window Quick Switch Launcher (Recents / Favorites / All Apps) ----
  function rebuildMenuRows() {
    if (!menuScroll) return;
    clearTargetPool(menuRowTargets);
    for (const sub of toArray(menuScroll.subviews())) {
      if (sub && has(sub, "removeFromSuperview")) sub.removeFromSuperview();
    }

    tabs.forEach((button,i)=>{
      button.setBackgroundColor_(i===menuTab?accents():color("clearColor"));
      button.setTintColor_(i===menuTab?color("blackColor"):color("whiteColor"));
    });
    const front = frontmostBundleID();
    const list = menuTab===1 ? allFavorites() : menuTab===2 ? allInstalledBundleIDs() : recentBundleIDs();
    const others=list.filter(id=>!sessions.has(id) && id!==front);
    const perPage=18;
    menuPage=Math.max(0,Math.min(menuPage,Math.ceil(others.length/perPage)-1));
    const bids=[...zOrder.slice().reverse(),...others.slice(menuPage*perPage,(menuPage+1)*perPage)].filter(canList);
    const atLimit=sessions.size>=maxOpenWindows();
    const reset=()=>menuScroll.setContentOffset_animated_([0,0],false);
    reset();
    const mW = 260, rowH = 50, pad = 8;
    let y = 4;

    // Action 1: Turn current fullscreen app into a floating window!
    if (!atLimit && canList(front)) {
      const pinRow = cls("UIView").alloc().initWithFrame_([pad, y, mW - pad * 2, 42]);
      pinRow.setBackgroundColor_(cls("UIColor").colorWithRed_green_blue_alpha_(0.14, 0.52, 0.96, 0.30));
      pinRow.layer().setCornerRadius_(12);

      const lbl = cls("UILabel").alloc().initWithFrame_([10, 4, mW - pad * 2 - 20, 34]);
      lbl.setText_("↘  Mở nổi " + appNameFor(front));
      lbl.setFont_(cls("UIFont").boldSystemFontOfSize_(12));
      lbl.setTextColor_(color("whiteColor"));
      pinRow.addSubview_(lbl);

      const hit = cls("UIButton").buttonWithType_(0);
      hit.setFrame_([0, 0, mW - pad * 2, 42]);
      hit.addTarget_action_forControlEvents_(makeTarget(() => {
        closeMenu();
        openFloatingWindow(front);
      }, menuRowTargets), TARGET_SEL, 64);
      pinRow.addSubview_(hit);

      menuScroll.addSubview_(pinRow);
      y += 46;
    }

    // Action 2: Stash/Unstash or Close All when multiple windows are open
    if(atLimit) {
      const note=cls("UILabel").alloc().initWithFrame_([12,y,mW-24,40]);
      note.setFont_(cls("UIFont").systemFontOfSize_(12));
      note.setNumberOfLines_(2);
      note.setTextColor_(accents());
      note.setText_("Đã đủ "+sessions.size+" cửa sổ. Bấm × ở một app để nhường chỗ.");
      menuScroll.addSubview_(note);
      y+=44;
    }
    if (sessions.size > 0) {
      const barRow = cls("UIView").alloc().initWithFrame_([pad, y, mW - pad * 2, 36]);
      barRow.setBackgroundColor_(cls("UIColor").colorWithWhite_alpha_(1, 0.08));
      barRow.layer().setCornerRadius_(10);

      const halfW = Math.floor((mW - pad * 2 - 6) / 2);
      const stashBtn = cls("UIButton").buttonWithType_(1);
      stashBtn.setFrame_([2, 3, halfW, 30]);
      stashBtn.setTitle_forState_(windowsStashed ? ("Hiện lại (" + sessions.size + ")") : ("Tạm ẩn (" + sessions.size + ")"), 0);
      stashBtn.titleLabel().setFont_(cls("UIFont").boldSystemFontOfSize_(11.5));
      stashBtn.setTintColor_(color("systemTealColor"));
      stashBtn.addTarget_action_forControlEvents_(makeTarget(() => {
        closeMenu();
        toggleStashAllWindows();
      }, menuRowTargets), TARGET_SEL, 64);
      barRow.addSubview_(stashBtn);

      const closeAllBtn = cls("UIButton").buttonWithType_(1);
      closeAllBtn.setFrame_([4 + halfW, 3, halfW, 30]);
      closeAllBtn.setTitle_forState_(confirmClose ? "Chạm để xác nhận" : "Đóng tất cả",0);
      closeAllBtn.titleLabel().setFont_(cls("UIFont").boldSystemFontOfSize_(11.5));
      closeAllBtn.setTintColor_(color("systemRedColor"));
      closeAllBtn.addTarget_action_forControlEvents_(makeTarget(() => {
        if(!confirmClose) {
          confirmClose=true;
          const turn=++confirmGeneration;
          rebuildMenuRows();
          after(3,()=>{ if(turn===confirmGeneration && menuOpen && confirmClose){confirmClose=false;rebuildMenuRows();} });
          return;
        }
        closeMenu();
        closeAllFloatingWindows();
      }, menuRowTargets), TARGET_SEL, 64);
      barRow.addSubview_(closeAllBtn);

      if(!showEdgeHandlePref()) stashBtn.setHidden_(true);
      menuScroll.addSubview_(barRow);
      y += 40;
    }

    if (!bids.length && others.length<=perPage) {
      const empty = cls("UILabel").alloc().initWithFrame_([16, y + 28, mW - 32, 48]);
      empty.setText_(menuTab === 1 ? "Nhấn ☆ cạnh tên app để ghim ở đây." : "Thử chọn mục Tất cả hoặc nhấn giữ biểu tượng ứng dụng.");
      empty.setTextColor_(color("lightGrayColor"));
      empty.setFont_(cls("UIFont").systemFontOfSize_(13));
      empty.setTextAlignment_(1);
      empty.setNumberOfLines_(2);
      menuScroll.addSubview_(empty);
      menuScroll.setContentSize_([mW, y + 100]);
      return;
    }

    for (const bid of bids) {
      const isOpenWin = sessions.has(bid);
      if(atLimit && !isOpenWin) continue;
      const row = cls("UIView").alloc().initWithFrame_([pad, y, mW - pad * 2, rowH - 4]);
      row.setBackgroundColor_(
        isOpenWin
          ? cls("UIColor").colorWithRed_green_blue_alpha_(0.16, 0.56, 0.32, 0.26)
          : cls("UIColor").colorWithWhite_alpha_(1, bid === pinnedBid ? 0.14 : 0.07)
      );
      row.layer().setCornerRadius_(12);

      const ic = cls("UIImageView").alloc().initWithFrame_([8, 6, 34, 34]);
      ic.setClipsToBounds_(true);
      ic.layer().setCornerRadius_(8);
      ic.setImage_(appIconFor(bid));
      row.addSubview_(ic);

      const rightPad = isOpenWin ? 72 : 38;
      const tl = cls("UILabel").alloc().initWithFrame_([48, 6, mW - pad * 2 - 48 - rightPad, 18]);
      tl.setText_(appNameFor(bid));
      tl.setFont_(cls("UIFont").systemFontOfSize_weight_(13, 0.25));
      tl.setTextColor_(color("whiteColor"));
      row.addSubview_(tl);

      const dl = cls("UILabel").alloc().initWithFrame_([48, 25, mW - pad * 2 - 48 - rightPad, 14]);
      dl.setText_(isOpenWin ? (sessions.get(bid).minimized?"Đang thu nhỏ":windowsStashed?"Đang ẩn":"Đang mở"):"Chạm để mở nổi");
      dl.setFont_(cls("UIFont").systemFontOfSize_(10));
      dl.setTextColor_(isOpenWin ? color("systemGreenColor") : color("lightGrayColor"));
      row.addSubview_(dl);

      const chosen = bid;
      const hit = cls("UIButton").buttonWithType_(0);
      hit.setFrame_([0, 0, mW - pad * 2 - rightPad, rowH - 4]);
      hit.addTarget_action_forControlEvents_(makeTarget(() => {
        closeMenu();
        openFloatingWindow(chosen);
      }, menuRowTargets), TARGET_SEL, 64);
      row.addSubview_(hit);

      const star = cls("UIButton").buttonWithType_(1);
      star.setFrame_([mW-pad*2-rightPad,2,36,42]);
      star.setTitle_forState_(isFavorite(bid)?"★":"☆",0);
      star.setTintColor_(isFavorite(bid)?color("systemYellowColor"):accents());
      star.addTarget_action_forControlEvents_(makeTarget(()=>toggleFavorite(chosen),menuRowTargets),TARGET_SEL,64);
      row.addSubview_(star);
      if (isOpenWin) {
        const xTab = cls("UIButton").buttonWithType_(1);
        xTab.setFrame_([mW - pad * 2 - 30, 9, 26, 28]);
        xTab.setTitle_forState_("✕", 0);
        xTab.titleLabel().setFont_(cls("UIFont").boldSystemFontOfSize_(13));
        xTab.setTintColor_(color("systemRedColor"));
        xTab.addTarget_action_forControlEvents_(makeTarget(() => {
          closeFloatingWindow(chosen, false);
        }, menuRowTargets), TARGET_SEL, 64);
        row.addSubview_(xTab);
      }

      menuScroll.addSubview_(row);
      y += rowH;
    }
    if(!atLimit && others.length>perPage){
      for(const delta of [-1,1]){
        const page=menuPage+delta;
        if(page<0 || page*perPage>=others.length) continue;
        const b=cls("UIButton").buttonWithType_(1);
        b.setFrame_([delta<0?6:mW/2,y,120,42]);
        b.setTitle_forState_(delta<0?"‹ Trang trước":"Trang sau ›",0);
        b.setTintColor_(accents());
        b.addTarget_action_forControlEvents_(makeTarget(()=>{menuPage=page;rebuildMenuRows();},menuRowTargets),TARGET_SEL,64);
        menuScroll.addSubview_(b);
      }
      y+=44;
    }
    menuScroll.setContentSize_([mW, Math.max(y+8,310)]);
  }

  function layoutMenu() {
    if (!menuWin) return;
    const mW = 260, mH = 368;
    let x, y;
    if (handleWin && showEdgeHandlePref()) {
      const hf = handleWin.frame();
      x = leftSide
        ? Math.min(screen[0] - mW - 8, hf[0] + hf[2] + 6)
        : Math.max(8, hf[0] - mW - 6);
      y = Math.max(52, Math.min(screen[1] - mH - 34, Math.round(hf[1] + hf[3] / 2 - mH / 2)));
    } else {
      x = Math.round((screen[0] - mW) / 2);
      y = Math.round((screen[1] - mH) / 2);
    }
    menuWin.setFrame_([x, y, mW, mH]);
    menuRoot.setFrame_([0, 0, mW, mH]);
    menuScroll.setFrame_([0, 40, mW, mH - 40]);
  }

  function openMenu() {
    if(!enabled || covered || locked()) return;
    menuTab=defaultTab();
    menuPage=0;
    confirmClose=false;
    const sc = updateScreenMetrics();
    if (!sc) return;
    ensureHandleWindow();
    if (!menuWin) {
      const mW = 260, mH = 368;
      menuWin = cls("UIWindow").alloc().initWithWindowScene_(sc);
      menuWin.setWindowLevel_(1055);
      menuWin.setTag_(MENU_TAG);
      menuWin.setBackgroundColor_(color("clearColor"));
      menuWin.setClipsToBounds_(true);
      menuWin.layer().setCornerRadius_(22);
      if (has(menuWin, "setOverrideUserInterfaceStyle:")) menuWin.setOverrideUserInterfaceStyle_(2);
      menuVC = cls("UIViewController").alloc().init();
      menuWin.setRootViewController_(menuVC);
      whenGone(menuWin, "setHidden:", 1);

      menuRoot = menuVC.view();
      menuRoot.setFrame_([0, 0, mW, mH]);
      menuRoot.setBackgroundColor_(color("clearColor"));

      const blur = cls("UIVisualEffectView").alloc().initWithEffect_(cls("UIBlurEffect").effectWithStyle_(19));
      blur.setFrame_([0, 0, mW, mH]);
      blur.setAutoresizingMask_(18);
      menuRoot.addSubview_(blur);

      ["Gần đây","Đã ghim","Tất cả"].forEach((text,i)=>{
        const b=cls("UIButton").buttonWithType_(1);
        b.setFrame_([6+i*73,5,71,32]);
        b.layer().setCornerRadius_(12);
        b.titleLabel().setFont_(cls("UIFont").boldSystemFontOfSize_(12));
        b.setTitle_forState_(text,0);
        b.addTarget_action_forControlEvents_(makeTarget(()=>{
          menuTab=i;menuPage=0;confirmClose=false;rebuildMenuRows();
        }),TARGET_SEL,64);
        menuRoot.addSubview_(b);
        tabs.push(b);
      });

      const xBtn = cls("UIButton").buttonWithType_(7);
      xBtn.setFrame_([mW - 33, 7, 25, 25]);
      xBtn.addTarget_action_forControlEvents_(makeTarget(() => closeMenu()), TARGET_SEL, 64);
      menuRoot.addSubview_(xBtn);

      menuScroll = cls("UIScrollView").alloc().initWithFrame_([0, 40, mW, mH - 40]);
      menuScroll.setAlwaysBounceVertical_(true);
      menuRoot.addSubview_(menuScroll);
    }
    if (!sc.isEqual_(menuWin.windowScene())) menuWin.setWindowScene_(sc);
    rebuildMenuRows();
    layoutMenu();
    menuOpen = true;
    menuWin.setHidden_(false);
  }

  function closeMenu() {
    if (!menuOpen || !menuWin) return;
    menuOpen = false;
    confirmClose=false;
    ++confirmGeneration;
    menuWin.setHidden_(true);
    scheduleAutoNub();
  }

  // ---- Home Screen App Icon Long-Press Context Menu ("Mở cửa sổ nổi") ----
  function injectIconWindowShortcut(items, iconView) {
    if(covered || locked()) return items;
    const want = pref("iconMenu");
    if (!enabled || (want !== undefined && want !== null && !want)) return items;
    const bid = bundleOfIconView(iconView);
    if (!canList(bid)) return items;
    const itemCls = cls("SBSApplicationShortcutItem");
    if (!itemCls) return items;
    const arr = toArray(items).slice();
    if (arr.some(x => has(x, "type") && String(x.type() || "") === SHORTCUT_TYPE)) return arr;

    const item = itemCls.alloc().init();
    item.setType_(SHORTCUT_TYPE);
    item.setLocalizedTitle_(sessions.has(bid) ? "Hiện lại trong Mado" : "Mở trong Mado");
    if (has(item, "setBundleIdentifierToLaunch:")) item.setBundleIdentifierToLaunch_(bid);
    const sysIconCls = cls("SBSApplicationShortcutSystemIcon");
    if (sysIconCls) {
      const ic = safe("scIcon", () => sysIconCls.alloc().initWithSystemImageName_("macwindow.badge.plus"));
      if (ic && has(item, "setIcon:")) item.setIcon_(ic);
    }
    arr.unshift(item);
    return arr;
  }

  function handleIconWindowShortcut(item, bid, iconView) {
    if (!enabled || covered || locked() || !item || !has(item, "type") || String(item.type() || "") !== SHORTCUT_TYPE) return false;
    if (iconView && has(iconView, "dismissContextMenuWithCompletion:")) {
      safe("dismissCtx", () => iconView.dismissContextMenuWithCompletion_(null));
    }
    let targetBid = typeof bid === "string" && bid.length ? bid : "";
    if (!targetBid && has(item, "bundleIdentifierToLaunch")) {
      targetBid = String(safe("itemBid", () => item.bundleIdentifierToLaunch(), "") || "");
    }
    if (!targetBid) targetBid = bundleOfIconView(iconView);
    if (targetBid) {const launch=++pendingLaunch;after(0.18, () => { if(launch===pendingLaunch) openFloatingWindow(targetBid); });}
    return true;
  }

  const shortcutProvider = "SBHIconViewApplicationShortcutsContextMenuProvider";
  if (cls(shortcutProvider)) {
    hook(shortcutProvider, "effectiveApplicationShortcutItemsForIconView:", (self, orig, iv) => {
      return injectIconWindowShortcut(orig(iv), iv);
    });
    if (cls(shortcutProvider).instancesRespondToSelector_("shouldActivateApplicationShortcutItem:atIndex:forIconView:")) {
      hook(shortcutProvider, "shouldActivateApplicationShortcutItem:atIndex:forIconView:", (self, orig, item, idx, iv) => {
        if (handleIconWindowShortcut(item, "", iv)) return false;
        return orig();
      });
    }
    hook("+" + shortcutProvider, "activateShortcut:withBundleIdentifier:forIconView:", (self, orig, item, bid, iv) => {
      if (handleIconWindowShortcut(item, bid, iv)) return;
      orig();
    });
  }

  // ---- Multi-Session SpringBoard Foreground & Layer Hooks ----
  function findSessionForScene(scene) {
    if (!enabled || sessions.size === 0 || !scene) return null;
    const sid = sceneIdentifierOf(scene);
    if (!sid) return null;
    for (const sess of sessions.values()) {
      if (!sess.leaseActive) continue;
      if ((sess.sceneId && sid === sess.sceneId) || sceneIdMatchesBid(sid, sess.bid)) return sess;
    }
    return null;
  }

  if (cls("FBSceneLayerManager") && cls("FBSceneLayerManager").instancesRespondToSelector_("_setLayers:")) {
    hook("FBSceneLayerManager", "_setLayers:", (self, orig) => {
      orig();
      if (!enabled || sessions.size === 0) return;
      const sc = has(self, "scene") ? safe("lmSc", () => self.scene()) : null;
      const sess = sc ? findSessionForScene(sc) : null;
      if (sess && !pendingLayerRefresh.has(sess.bid)) {
        const targetBid = sess.bid;
        pendingLayerRefresh.add(targetBid);
        after(0.03, () => {
          pendingLayerRefresh.delete(targetBid);
          const cur = sessions.get(targetBid);
          if (cur && cur.leaseActive && cur.container) rebuildSessionLayers(cur, "FBSceneLayerManager._setLayers:", false);
        });
      }
    });
  }

  // Fallback passthrough hitTest hook ONLY if MWPassthroughWindow/MWPassthroughView is not built into jinsb
  if ((!cls("MWPassthroughWindow") || !cls("MWPassthroughView")) && cls("UIWindow")) {
    hook("UIWindow", "hitTest:withEvent:", (self, orig) => {
      if (enabled && panelWin && has(self, "tag") && Number(self.tag()) === PANEL_TAG) {
        const hit = orig();
        if (!hit) return null;
        const hitTag = has(hit, "tag") ? Number(hit.tag()) : 0;
        if (hitTag === PANEL_TAG || hitTag === PANEL_ROOT_TAG) return null;
        return hit;
      }
      return orig();
    });
  }

  if (cls("SBKeyboardFocusCoordinator") && cls("SBKeyboardFocusCoordinator").instancesRespondToSelector_("shouldAllowInteractionTrackingKeyboardFocusUpdateForWindow:")) {
    hook("SBKeyboardFocusCoordinator", "shouldAllowInteractionTrackingKeyboardFocusUpdateForWindow:", (self, orig, w) => {
      if (enabled && sessions.size > 0 && !windowsStashed && w && has(w, "tag")) {
        const t = Number(w.tag());
        if (t === PANEL_TAG || t === HANDLE_TAG || t === MENU_TAG) return false;
      }
      return orig();
    });
  }

  // Keep-alive heartbeat for all open floating windows
  every(1.0, () => {
    if (!enabled) return;
    const wasCovered=covered;
    covered=locked();
    if(covered){
      if(!wasCovered){
        pendingLaunch++;
        closeMenu();
        if(handleWin)handleWin.setHidden_(true);
        syncPanelVisibility();
        closeAllFloatingWindows();
        iconCache.clear();
        nameCache.clear();
        cachedUserApps=null;
      }
      return;
    }
    if(wasCovered || !handleWin){
      if(ensureHandleWindow()) {
        layoutHandle(false);
        scheduleAutoNub();
      }
      syncPanelVisibility();
    }
    if (sessions.size === 0) return;
    const front = frontmostBundleID();

    for (const [bid, sess] of Array.from(sessions.entries())) {
      if (!canList(bid)) {closeFloatingWindow(bid,false);continue;}
      if (front && front === bid) {
        // Only close the specific window that the user opened natively fullscreen; keep other floating tabs alive!

        closeFloatingWindow(bid, true);
        continue;
      }
      if (sess.leaseActive && sess.scene) {
        acquireSessionAssertion(sess);
        const st = has(sess.scene, "settings") ? safe("hbSt", () => sess.scene.settings()) : null;
        const isFG = st && has(st, "isForeground") ? !!safe("hbFG", () => st.isForeground(), true) : true;
        if (!isFG) {
          const [refW, refH] = canonicalDisplaySize(st);
          mutateSceneSettings(sess.scene, mut => configureHostedPhoneSettings(mut, refW, refH));
        }
      }
    }
  });

  onPrefs(() => {
    leftSide = !!pref("left");
    const sc = Number(pref("windowScale"));
    const oldScale=defaultScale;
    defaultScale = (sc >= 40 && sc <= 92 ? sc : 66) / 100;
    if(defaultScale!==oldScale){
      savedPositions={};
      for(const current of sessions.values()){ current.scale=defaultScale;current.customBodyH=0; }
      saveState();
    }
    if (handleWin) {
      handleWin.setHidden_(!enabled || covered || !showEdgeHandlePref());
      isNubbed = false;
      layoutHandle(true);
      scheduleAutoNub();
    }
    focusBorderCol=null;
    menuTab=defaultTab(); menuPage=0;
    if(!showEdgeHandlePref() && windowsStashed){windowsStashed=false;syncPanelVisibility();}
    for (const sess of sessions.values()) {
      if(sess.minimized) sess.pos=placeMini(sess);
      updateSessionStar(sess);
      layoutSessionWindow(sess, true);
    }
    updateWindowFocusStyles();
    if (menuWin && menuOpen) { rebuildMenuRows(); layoutMenu(); }
  });

  onSwitch(on => {
    enabled = !!on;
    ++pendingLaunch;
    if (!enabled) {
      closeMenu();
      closeAllFloatingWindows();
      if (handleWin) handleWin.setHidden_(true);
    } else {
      covered=locked();
      if(covered) return;
      ensureHandleWindow();
      if (handleWin) handleWin.setHidden_(!showEdgeHandlePref());
      layoutHandle(false);
    }
  });

  loadState();
  after(0.2, () => {
    if (enabled && !covered && !locked() && ensureHandleWindow()) {
      ensurePanelWindow();
      log("Mado 2.0.0 ready (iOS " + sysMajor + ", screen " + screen[0] + "x" + screen[1] + ", nativePassthrough=" + hasNativePassthrough + ")");
    }
  });
})();
