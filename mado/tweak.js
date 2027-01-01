// SPDX-License-Identifier: GPL-3.0-only
// Mado 3.1.0 • Zhengzhin, modified 2027-01-01.
// Based on PullOverX 2.1.0 by c1d3rDev, mlgm, akusio and ChiinL.
// Source https://github.com/ChiinL/jinsb-PullOverX-AppData/tree/937c9f1de4eb6908c9b4fb67c5980c9b13c7a341
// Modified for a single slide-in app, a sliding icon selector and a compact app picker.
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

  const HOST_LAYER_TAG = 0x4D444C59;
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

  let handleYRatio = 0.72;
  let leftSide = false;
  let isNubbed = false;
  let nubTurn = 0;

  let pinnedBid = "";
  let extraFavs = [];
  let handleWin=null,handleVC=null,handleTouchBox=null,handlePill=null,handleGlyph=null;
  let panelWin = null, panelVC = null, panelRoot = null;

  let menuWin = null, menuVC = null, menuRoot = null, menuScroll = null;
  const tabs=[];
  let menuPage=0;

  let menuOpen = false;
  let menuTab = 0; // 0 = Recents, 1 = Favorites, 2 = All Apps
  const menuRowTargets = [];

  // At most one selected app. Lookups also guard delayed UI callbacks.
  const sessions = new Map();

  let focusedBid = "";
  let windowsStashed = false;
  let keyboardFocusRule = null;
  let keyboardFocusBid = "";
  const assertionKeep = new Map(); // bid -> RBSAssertion

  const pendingLayerRefresh = new Set();

  function loadState() {
    const d = safe("loadState", () => defaults().dictionaryForKey_(STATE_KEY), null);
    if (d && typeof d === "object") {
      if (typeof d.yRatio === "number" && d.yRatio >= 0 && d.yRatio <= 1) handleYRatio = d.yRatio;
      if (typeof d.pinned === "string" && d.pinned.length > 0) pinnedBid = d.pinned;
      if (Array.isArray(d.hiddenFavs)) hiddenFavorites = d.hiddenFavs.slice(0,80);
      if (Array.isArray(d.favs)) extraFavs = d.favs.filter(x => typeof x === "string" && x.length > 0);
    }
    leftSide=!!pref("left");
    menuTab = defaultTab();
  }

  function saveState() {
    safe("saveState", () => {
      defaults().setObject_forKey_({
        yRatio: handleYRatio,
        pinned: pinnedBid || "",
        favs: extraFavs,
        hiddenFavs: hiddenFavorites,
      }, STATE_KEY);
    });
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
    if(focusedBid) push(focusedBid);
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

  // ---- App presentation and keyboard focus ----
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
    if (!sess || !sess.scene) {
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
    if (sess.bodyView) {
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

    // Apply the real app aspect ratio without changing the active side.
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
        if (sessions.get(bid)!==sess || !sess.leaseActive || sess.probeId !== myProbe || !sess.scene) return;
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
        else showSessionStatus(sess, "Chưa mở được " + appNameFor(bid) + ".\nChạm nút bên dưới để thử lại.", true);
      });
    };
    stepProbe();
  }

  // One app, one edge. The panel's window only covers its visible rectangle.
  // The handle and rail have their own small hit areas.
  const clamp=(n,low,high)=>Math.max(low,Math.min(n,high));
  let travel=0, motion=0;
  let railWin=null, railRoot=null, railOpen=false, railIds=[];
  const railTargets=[];
  let pan=null;
  const slotWidth=50;
  function animate(yes,fn,seconds=.23) {
    if(!yes) return fn();
    const V=cls("UIView");
    V.beginAnimations_context_(null,null);
    V.setAnimationDuration_(seconds);
    if(has(V,"setAnimationBeginsFromCurrentState:")) V.setAnimationBeginsFromCurrentState_(true);
    try {fn();} finally {V.commitAnimations();}
  }
  function positionFor(sess) {
    const [W,H]=screen;
    const ratio=sess && sess.nativeSize[0]>100 && sess.nativeSize[1]>100
      ? sess.nativeSize[1]/sess.nativeSize[0] : H/W;
    const width=Math.floor(Math.min(W*roundedSetting("panelWidth",87,56,90)/100,
      W-slotWidth,(H-106)/ratio));
    const height=Math.round(width*ratio);
    const top=Math.round((H-height)/2);
    const x=(leftSide?-width:W)+(leftSide?1:-1)*width*travel;
    return [Math.round(x),top,width,height];
  }
  let handleImage=null,handleBid="",panelDim=null;
  function layoutHandle(animated) {
    if(!handleWin) return;
    const [W,H]=screen;
    const sess=sessions.get(focusedBid);
    const [x,y,w,h]=positionFor(sess);
    const bx=clamp(leftSide?x+w:x-slotWidth,0,W-slotWidth);
    const center=clamp(76+(H-152)*handleYRatio,76,H-76);
    const off=isNubbed && !travel && !railOpen && !menuOpen;
    const bid=focusedBid||pinnedBid||(!covered && enabled && allFavorites()[0])||"";
    if(handleBid!==bid){
      handleBid=bid;
      const image=bid && canList(bid)?appIconFor(bid):null;
      handleImage.setImage_(image||null);
      handleGlyph.setHidden_(!!image);
      if(has(handleTouchBox,"setAccessibilityLabel:"))
        handleTouchBox.setAccessibilityLabel_(image?"Mado · "+appNameFor(bid):"Mado");
    }
    handleGlyph.setText_(leftSide===!!travel?"‹":"›");
    handleGlyph.setTextColor_(accents());
    handlePill.setBackgroundColor_(pref("mint")
      ?cls("UIColor").colorWithRed_green_blue_alpha_(.06,.27,.23,.97):ink());
    const px=leftSide?-17:0;
    const ix=leftSide?30:14;
    animate(animated,()=>{
      handleWin.setFrame_([Math.round(bx),Math.round(center-23),slotWidth,46]);
      handleTouchBox.setFrame_([0,0,slotWidth,46]);
      handlePill.setFrame_([px+(off?(leftSide?-39:39):0),6,slotWidth+17,34]);
      handlePill.layer().setCornerRadius_(17);
      handlePill.setAlpha_(railOpen ? 0 : off ? .78 : 1);
      handleGlyph.setFrame_([ix,0,22,32]);
      handleImage.setFrame_([ix,6,22,22]);
      if(sess && panelWin) panelWin.setFrame_([x,y,w,h]);
      if(panelDim) panelDim.setAlpha_(.48*travel);
    });
  }
  function scheduleAutoNub() {
    const serial=++nubTurn;
    if(isNubbed){isNubbed=false;layoutHandle(true);}
    const delay=roundedSetting("autoNubSec",5,0,30);
    if(!delay || railOpen || menuOpen || travel>0 || !enabled || covered) return;
    after(delay,()=>{
      if(serial!==nubTurn || !enabled || covered || railOpen || menuOpen || travel || pan) return;
      isNubbed=true;layoutHandle(true);
    });
  }
  function ensurePanelWindow() {
    const sc=updateScreenMetrics();
    if(!sc) return false;
    if(!panelDim) {
      panelDim=cls("UIWindow").alloc().initWithWindowScene_(sc);
      panelDim.setWindowLevel_(1049);
      panelDim.setBackgroundColor_(color("blackColor"));
      panelDim.setUserInteractionEnabled_(false);
      panelDim.setAlpha_(0);
      whenGone(panelDim,"setHidden:",1);
    } else if(!sc.isEqual_(panelDim.windowScene())) panelDim.setWindowScene_(sc);
    panelDim.setFrame_([0,0,screen[0],screen[1]]);
    if(panelWin){
      if(!sc.isEqual_(panelWin.windowScene())) panelWin.setWindowScene_(sc);
      return true;
    }
    panelWin=cls("UIWindow").alloc().initWithWindowScene_(sc);
    panelWin.setWindowLevel_(1050);
    panelWin.setTag_(PANEL_TAG);
    panelWin.setHidden_(true);
    panelWin.setUserInteractionEnabled_(false);
    panelWin.setClipsToBounds_(true);
    panelWin.layer().setCornerRadius_(17);
    panelWin.setBackgroundColor_(color("blackColor"));
    panelVC=cls("UIViewController").alloc().init();
    panelWin.setRootViewController_(panelVC);
    panelRoot=panelVC.view();
    whenGone(panelWin,"setHidden:",1);
    return true;
  }
  function syncPanelVisibility() {
    const visible=enabled && !covered && sessions.size>0 && !windowsStashed;
    if(panelDim)panelDim.setHidden_(!visible);
    if(panelWin){
      panelWin.setUserInteractionEnabled_(visible);
      panelWin.setHidden_(!visible);
    }
    syncKeyboardFocusToFocusedWindow();
  }
  function layoutSessionWindow(sess,animated) {
    if(!sess || sessions.get(sess.bid)!==sess) return;
    const [,,w,h]=positionFor(sess);
    panelRoot.setFrame_([0,0,w,h]);
    sess.bodyView.setFrame_([0,0,w,h]);
    layoutSessionHostedContent(sess,w,h);
    layoutHandle(animated);
  }
  function createFloatingSession(bid) {
    const sess={bid,sceneId:"",scene:null,leaseActive:false,origSettings:null,
      container:null,presCtx:null,fallbackHM:null,nativeSize:screen.slice(),assertion:null,
      mountedSig:"",mountedCount:0,probeId:0,targets:[]};
    const [,,w,h]=positionFor(sess);
    const bodyView=cls("UIView").alloc().initWithFrame_([0,0,w,h]);
    bodyView.setClipsToBounds_(true);
    bodyView.setBackgroundColor_(cls("UIColor").colorWithWhite_alpha_(.07,1));
    panelRoot.addSubview_(bodyView);
    sess.bodyView=bodyView;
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
      if (covered || locked() || sessions.get(sess.bid)!==sess) return;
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

    return sess;
  }
  function closeFloatingWindow(bid,takeover) {
    const sess=sessions.get(bid);
    if(!sess) return;
    ++motion;
    sessions.delete(bid);
    focusedBid="";
    travel=0;
    windowsStashed=false;
    syncPanelVisibility();
    clearTargetPool(sess.targets);
    sess.bodyView.removeFromSuperview();
    safe("release",()=>releaseSessionLease(sess,!!takeover));
    layoutHandle(false);
    if(railOpen) showRail();
    if(menuOpen) {rebuildMenuRows();layoutMenu();}
    scheduleAutoNub();
  }
  function closeAllFloatingWindows(){
    pan=null;
    ++pendingLaunch;
    ++motion;
    closeRail();
    closeMenu();
    if(focusedBid) closeFloatingWindow(focusedBid,false);
  }
  function collapse() {
    ++pendingLaunch;
    closeRail();
    closeMenu();
    const sess=sessions.get(focusedBid);
    if(!sess) return;
    const token=++motion;
    travel=0;
    windowsStashed=true;
    panelWin.setUserInteractionEnabled_(false);
    releaseKeyboardFocusRule();
    layoutHandle(true);
    after(.25,()=>{
      if(token===motion && sessions.get(sess.bid)===sess) closeFloatingWindow(sess.bid,false);
    });
  }
  function openFloatingWindow(bid,retry) {
    if(!enabled || covered || locked() || !canList(bid)) return;
    const generation=++pendingLaunch;
    closeRail();
    closeMenu();
    if(frontmostBundleID()===bid){
      if(!retry && dismissFrontmostToHomeScreen()){
        after(.48,()=>{if(generation===pendingLaunch)openFloatingWindow(bid,true);});
      } else showRail();
      return;
    }
    if(!ensureHandleWindow() || !ensurePanelWindow()) return;
    if(focusedBid && focusedBid!==bid) closeFloatingWindow(focusedBid,false);
    ++motion; ++nubTurn;
    windowsStashed=false;
    isNubbed=false;
    let sess=sessions.get(bid);
    if(!sess) {
      sess=createFloatingSession(bid);
      sessions.set(bid,sess);
      focusedBid=bid;
      pinnedBid=bid;
      saveState();
      travel=0;
      layoutSessionWindow(sess,false);
    }
    syncPanelVisibility();
    travel=1;
    layoutHandle(true);
    if(!sess.leaseActive && !sess.loading){
      sess.loading=true;
      safe("Mado",()=>activateSessionScene(sess));
    }
  }
  // A finger can stay on the original handle for the whole gesture.
  // Track it in screen coordinates even as the handle or the panel moves.
  const step=34, railWidth=50, bubbleWidth=90;
  const ink=()=>cls("UIColor").colorWithWhite_alpha_(.105,1);
  let railScene=null, railBar=null, railRows=[], railSide=false, railTop=0;
  let selection=-1, armed=false, tracking=null, rocket=null, grid=null;
  function railList() {
    const front=frontmostBundleID();
    const count=Math.min(roundedSetting("railCount",6,3,8),Math.floor((screen[1]-140)/step));
    const ids=[];
    for(const bid of [...allFavorites(),pinnedBid,...recentBundleIDs()]){
      if(ids.length>=count) break;
      if(bid && bid!==front && !ids.includes(bid) && canList(bid)) ids.push(bid);
    }
    return ids;
  }
  function closeRail() {
    tracking=null;
    if(!railOpen) return;
    railOpen=false;
    railWin.setHidden_(true);
    clearTargetPool(railTargets);
    for(const v of toArray(railScene.subviews())) v.removeFromSuperview();
    railIds=[];railRows=[];selection=-1;armed=false;
    railRoot=railBar=grid=null;
    layoutHandle(false);
    scheduleAutoNub();
  }
  function chooseApp(bid,external) {
    if(!railOpen) return;
    closeRail();
    if(!enabled || covered || locked() || !canList(bid)) return;
    if(!external) return openFloatingWindow(bid);
    // Only an explicit drop on the center target requests a regular app launch.
    const application=app();
    if(!has(application,"launchApplicationWithIdentifier:suspended:")) return openFloatingWindow(bid);
    closeAllFloatingWindows();
    pinnedBid=bid;saveState();layoutHandle(false);
    safe("Mado launch",()=>application.launchApplicationWithIdentifier_suspended_(bid,false));
  }
  function placeRail(slide) {
    if(!railOpen) return;
    const [W,H]=screen, [hx,hy,hw,hh]=handleWin.frame();
    const height=railIds.length*step;
    railSide=hx+hw/2<W/2;
    railTop=clamp(Math.round(hy+hh/2-step/2),60,H-height-46);
    const x=railSide?0:W-bubbleWidth;
    railWin.setFrame_([0,0,W,H]);
    railScene.setFrame_([0,0,W,H]);
    railBar.setFrame_([railSide?-16:bubbleWidth-railWidth,0,railWidth+16,height]);
    grid.setFrame_([railSide?W-48:0,Math.round(H*.47)-22,48,44]);
    if(slide) {
      railRoot.setFrame_([x+(railSide?-22:22),railTop,bubbleWidth,height]);
      railScene.setAlpha_(0);
      railWin.setHidden_(false);
    }
    animate(slide,()=>{
      railRoot.setFrame_([x,railTop,bubbleWidth,height]);
      railScene.setAlpha_(1);
    });
  }
  function pointOnScreen(g,view) {
    const coords=handleWin.windowScene().screen().fixedCoordinateSpace();
    return view.convertPoint_toCoordinateSpace_(g.locationInView_(view),coords);
  }
  function highlight(index,over=false,initial=false) {
    if(!railOpen || (!initial && index===selection && over===armed)) return;
    selection=index;armed=over;
    if(index>=0) railRoot.bringSubviewToFront_(railRows[index].button);
    animate(!initial,()=>{
      for(let i=0;i<railRows.length;i++){
        const {button,icon}=railRows[i], active=i===index;
        const s=active?36:18, width=active?bubbleWidth:railWidth;
        const h=active?66:step;
        // Keep each hit region at the same height as its row.
        button.setFrame_([railSide?0:bubbleWidth-width,i*step,width,step]);
        const bubble=railRows[i].bubble;
        bubble.setFrame_([railSide?-step:0,(step-h)/2,width+step,h]);
        bubble.layer().setCornerRadius_(h/2);
        bubble.setAlpha_(active?1:0);
        const center=active?32:17;
        icon.setFrame_([(railSide?width-center:center)-s/2,(step-s)/2,s,s]);
        icon.layer().setCornerRadius_(s*.235);
      }
      rocket.setBackgroundColor_(cls("UIColor").colorWithWhite_alpha_(1,over ? .31 : .045));
      rocket.setTransform_(over?[1.14,0,0,1.14,0,0]:[1,0,0,1,0,0]);
    },.09);
  }
  function startTracking(x,y,source) {
    if(!railOpen) return;
    tracking={x,y,source,moved:source==="rail",index:-1,dragged:-1};
    if(source==="rail") trackPoint(x,y);
  }
  function trackPoint(x,y) {
    const t=tracking;
    if(!t || !railOpen) return;
    const [W,H]=screen;
    const d=railSide?x:W-x;
    const row=Math.floor((y-railTop)/step);
    if(Math.abs(y-t.y)>=9) t.moved=true;
    // Preserve the last selected icon while dragging it toward the rocket.
    const over=Math.abs(x-W/2)<=50 && Math.abs(y-H/2)<=50;
    const inward=(x-t.x)*(railSide?1:-1);
    if(inward<10 || (d<=bubbleWidth && Math.abs(x-t.lastX)<2 && Math.abs(y-t.lastY)>4)) {t.dragged=-1;t.x=x;}
    else if(inward>18 && t.dragged<0 && t.index>=0) t.dragged=t.index;
    t.lastX=x;t.lastY=y;
    if(over && t.index>=0 && (t.moved||t.source==="hold")) {
      t.moved=true;
      highlight(t.dragged>=0?t.dragged:t.index,true);
    } else if(d<=bubbleWidth+10 && d>=-5 && row>=0 && row<railIds.length) {
      t.index=row;
      highlight(row);
    } else highlight(-1);
  }
  function endTracking(cancel) {
    const t=tracking;
    tracking=null;
    if(!railOpen || !t) return;
    if(cancel) return closeRail();
    if(!t.moved) return highlight(-1);
    if(selection<0) return closeRail();
    chooseApp(railIds[selection],armed);
  }
  function slideOnRail(g) {
    if(!railOpen)return;
    const state=Number(g.state());
    if(state===4||state===5)return endTracking(true);
    const [x,y]=pointOnScreen(g,railRoot);
    if(state===1){
      const [dx,dy]=g.translationInView_(railRoot);
      startTracking(x-dx,y-dy,"rail");
    }
    trackPoint(x,y);
    if(state===3) endTracking(false);
  }
  function actionButton(host,label,action) {
    const b=cls("UIButton").buttonWithType_(0);
    b.setClipsToBounds_(false);
    if(has(b,"setAccessibilityLabel:"))b.setAccessibilityLabel_(label);
    b.addTarget_action_forControlEvents_(makeTarget(action,railTargets),TARGET_SEL,64);
    host.addSubview_(b);
    return b;
  }
  function decoration(host,frame,bg,radius=0) {
    const v=cls("UIView").alloc().initWithFrame_(frame);
    v.setUserInteractionEnabled_(false);v.setBackgroundColor_(bg);
    if(radius)v.layer().setCornerRadius_(radius);
    host.addSubview_(v);
    return v;
  }
  function makeRocket(host) {
    const [w,h]=screen,white=color("whiteColor");
    const box=decoration(host,[(w-100)/2,(h-100)/2,100,100],color("clearColor"));
    // Short dashes around the target, without a dependency on a particular symbol font.
    const edge=cls("UIColor").colorWithWhite_alpha_(1,.72);
    for(let p=0;p<100;p+=10){
      for(const y of [0,99])decoration(box,[p,y,6,1],edge);
      for(const x of [0,99])decoration(box,[x,p,1,6],edge);
    }
    const body=decoration(box,[37,37,26,26],color("clearColor"));
    decoration(body,[3,13,20,9],white,4);
    decoration(body,[7,0,12,22],white,6);
    decoration(body,[10,6,6,6],ink(),3);
    decoration(body,[11,23,4,5],white,2);
    body.setTransform_([.707,.707,-.707,.707,0,0]);
    return box;
  }
  function showRail() {
    if(!enabled || covered || locked() || !ensureHandleWindow()) return;
    ++pendingLaunch;
    closeMenu();closeRail();
    isNubbed=false;
    ++nubTurn;
    layoutHandle(false);
    railIds=railList();
    if(!railIds.length)return openMenu();
    const sc=handleWin.windowScene();
    if(!railWin) {
      railWin=cls("UIWindow").alloc().initWithWindowScene_(sc);
      railWin.setWindowLevel_(1054);
      railWin.setHidden_(true);
      railWin.setBackgroundColor_(color("clearColor"));
      const root=cls("UIViewController").alloc().init();
      railWin.setRootViewController_(root);
      railScene=root.view();
      railScene.setBackgroundColor_(cls("UIColor").colorWithWhite_alpha_(0,.47));
      whenGone(railWin,"setHidden:",1);
    } else if(!sc.isEqual_(railWin.windowScene())) railWin.setWindowScene_(sc);
    railOpen=true;
    const [W,H]=screen;
    actionButton(railScene,"Đóng dải ứng dụng",closeRail).setFrame_([0,0,W,H]);
    if(!rocket) rocket=makeRocket(railScene);
    else {
      rocket.setTransform_([1,0,0,1,0,0]);
      rocket.setFrame_([(W-100)/2,(H-100)/2,100,100]);
      railScene.addSubview_(rocket);
    }
    grid=actionButton(railScene,"Tất cả ứng dụng",()=>{closeRail();openMenu();});
    const left=handleWin.frame()[0]+slotWidth/2<W/2;
    decoration(grid,[left?4:-17,5,61,34],ink(),17);
    for(const x of [15,25])for(const y of [13,23])decoration(grid,[x,y,8,8],color("whiteColor"),1.5);
    railRoot=cls("UIView").alloc().initWithFrame_([0,0,bubbleWidth,step*railIds.length]);
    railRoot.setClipsToBounds_(false);
    railScene.addSubview_(railRoot);
    railBar=decoration(railRoot,[0,0,0,0],ink(),16);
    for(const bid of railIds){
      const name=appNameFor(bid);
      const button=actionButton(railRoot,name,()=>chooseApp(bid,false));
      const bubble=decoration(button,[0,0,0,0],ink());
      const image=appIconFor(bid);
      const icon=cls(image?"UIImageView":"UILabel").alloc().initWithFrame_([0,0,18,18]);
      icon.setUserInteractionEnabled_(false);icon.setClipsToBounds_(true);
      if(image)icon.setImage_(image);
      else {
        icon.setText_((Array.from(name)[0]||"☆").toUpperCase());
        icon.setTextAlignment_(1);icon.setTextColor_(accents());
        icon.setFont_(cls("UIFont").boldSystemFontOfSize_(14));
      }
      button.addSubview_(icon);
      railRows.push({button,bubble,icon});
    }
    const scrub=cls("UIPanGestureRecognizer").alloc().initWithTarget_action_(makeTarget(slideOnRail,railTargets),TARGET_SEL);
    railRoot.addGestureRecognizer_(scrub);
    placeRail(true);
    highlight(-1,false,true);
    layoutHandle(false);
  }
  function handleTap() {
    if(!enabled || covered || locked()) return;
    if(menuOpen) return closeMenu();
    if(railOpen) return closeRail();
    if(focusedBid && !windowsStashed) return collapse();
    showRail();
  }
  function handleHold(g){
    const st=Number(g.state());
    if(st===4||st===5)return endTracking(true);
    if(st===1) {
      showRail();
      if(!railOpen)return;
      const [x,y]=pointOnScreen(g,handleTouchBox);
      startTracking(x,y,"hold");
      trackPoint(x,y);
      return;
    }
    if(!tracking || tracking.source!=="hold")return;
    const [x,y]=pointOnScreen(g,handleTouchBox);
    trackPoint(x,y);
    if(st===3)endTracking(false);
  }
  function handleDrag(g) {
    const st=Number(g.state());
    if(!enabled || covered || !handleWin) return;
    if(st===1){
      if(locked()) return;
      pan={axis:"",ratio:handleYRatio,open:!!focusedBid && !windowsStashed};
      ++nubTurn;
    }
    if(!pan) return;
    const cancelled=st===4 || st===5;
    if(cancelled && pan.picking){pan=null;return endTracking(true);}
    const [px,py]=pointOnScreen(g,handleTouchBox);
    if(st===1){
      const d=g.translationInView_(handleTouchBox);
      pan.x=px-d[0];pan.y=py-d[1];
    }
    const dx=(px-pan.x)*(leftSide?1:-1),dy=py-pan.y;
    const threshold=roundedSetting("pull",24,12,60);
    if(!pan.axis && Math.max(Math.abs(dx),Math.abs(dy))>6) pan.axis=Math.abs(dy)>Math.abs(dx)?"y":"x";
    if(!cancelled && pan.axis==="x" && !pan.open && dx>=threshold && !pan.picking && !menuOpen){
      showRail();
      if(!railOpen){pan=null;return;}
      pan.picking=true;
      startTracking(pan.x,pan.y,"pull");
    }
    if(pan.picking) {
      trackPoint(px,py);
      if(st===3){pan=null;endTracking(false);}
      return;
    }
    if(pan.axis==="y"){
      handleYRatio=cancelled?pan.ratio:clamp(pan.ratio+dy/(screen[1]-152),0,1);
      isNubbed=false;layoutHandle(false);
      if(menuOpen)layoutMenu();
    } else if(pan.axis==="x" && pan.open && !menuOpen && focusedBid){
      const w=positionFor(sessions.get(focusedBid))[2];
      travel=clamp(1+dx/w,0,1);
      layoutHandle(false);
    }
    if(st!==3 && !cancelled) return;
    const finished=pan;
    pan=null;
    if(!cancelled && finished.axis==="x" && dx<=-threshold){
      if(menuOpen) return closeMenu();
      if(finished.open) return collapse();
    }
    travel=focusedBid && !windowsStashed?1:0;
    layoutHandle(true);
    if(!cancelled && finished.axis==="x" && dx>=threshold) return showRail();
    if(!cancelled && finished.axis==="y") saveState();
    scheduleAutoNub();
  }
  function ensureHandleWindow() {
    if(!enabled || covered || locked()) return false;
    const sc=updateScreenMetrics();
    if(!sc) return false;
    if(handleWin){
      if(!sc.isEqual_(handleWin.windowScene())) handleWin.setWindowScene_(sc);
      handleWin.setHidden_(false);
      return true;
    }
    handleWin=cls("UIWindow").alloc().initWithWindowScene_(sc);
    handleWin.setWindowLevel_(1052);
    handleWin.setTag_(HANDLE_TAG);
    handleWin.setBackgroundColor_(color("clearColor"));
    handleWin.setOpaque_(false);
    handleVC=cls("UIViewController").alloc().init();
    handleWin.setRootViewController_(handleVC);
    whenGone(handleWin,"setHidden:",1);
    handleTouchBox=handleVC.view();
    handleTouchBox.setBackgroundColor_(color("clearColor"));
    handleTouchBox.setClipsToBounds_(true);
    handleWin.setClipsToBounds_(true);
    handlePill=cls("UIView").alloc().initWithFrame_([0,0,67,34]);
    handlePill.setBackgroundColor_(cls("UIColor").colorWithRed_green_blue_alpha_(.14,.12,.23,.96));
    handlePill.setUserInteractionEnabled_(false);
    handleTouchBox.addSubview_(handlePill);
    handleGlyph=cls("UILabel").alloc().initWithFrame_([0,0,27,62]);
    handleGlyph.setTextAlignment_(1);
    handleGlyph.setFont_(cls("UIFont").boldSystemFontOfSize_(26));
    handlePill.addSubview_(handleGlyph);
    handleImage=cls("UIImageView").alloc().initWithFrame_([14,6,22,22]);
    handleImage.setUserInteractionEnabled_(false);
    handleImage.setClipsToBounds_(true);
    handleImage.layer().setCornerRadius_(5);
    handlePill.addSubview_(handleImage);
    const tap=cls("UITapGestureRecognizer").alloc().initWithTarget_action_(makeTarget(handleTap),TARGET_SEL);
    const hold=cls("UILongPressGestureRecognizer").alloc().initWithTarget_action_(makeTarget(handleHold),TARGET_SEL);
    hold.setMinimumPressDuration_(.22);
    const drag=cls("UIPanGestureRecognizer").alloc().initWithTarget_action_(makeTarget(handleDrag),TARGET_SEL);
    tap.requireGestureRecognizerToFail_(hold);
    tap.requireGestureRecognizerToFail_(drag);
    for(const g of [tap,hold,drag])handleTouchBox.addGestureRecognizer_(g);
    layoutHandle(false);
    handleWin.setHidden_(false);
    scheduleAutoNub();
    return true;
  }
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
    const bids=[...(focusedBid?[focusedBid]:[]),...others.slice(menuPage*perPage,(menuPage+1)*perPage)].filter(canList);

    const reset=()=>menuScroll.setContentOffset_animated_([0,0],false);
    reset();
    const mW = 260, rowH = 50, pad = 8;
    let y = 4;

    // Action 1: Turn current fullscreen app into a floating window!
    if (canList(front)) {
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

      const rightPad = 38;
      const tl = cls("UILabel").alloc().initWithFrame_([48, 6, mW - pad * 2 - 48 - rightPad, 18]);
      tl.setText_(appNameFor(bid));
      tl.setFont_(cls("UIFont").systemFontOfSize_weight_(13, 0.25));
      tl.setTextColor_(color("whiteColor"));
      row.addSubview_(tl);

      const dl = cls("UILabel").alloc().initWithFrame_([48, 25, mW - pad * 2 - 48 - rightPad, 14]);
      dl.setText_(isOpenWin ? "Đang ở bảng cạnh" : isFavorite(bid) ? "Đã ghim lên dải icon" : "Chạm để mở");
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
      menuScroll.addSubview_(row);
      y += rowH;
    }
    if(others.length>perPage){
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
    if (handleWin) {
      const hf = handleWin.frame();
      x = hf[0]<screen[0]/2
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
          menuTab=i;menuPage=0;rebuildMenuRows();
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


    menuWin.setHidden_(true);
    clearTargetPool(menuRowTargets);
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

  // Redraw when the selected app changes its layout.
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

  if (cls("SBKeyboardFocusCoordinator") && cls("SBKeyboardFocusCoordinator").instancesRespondToSelector_("shouldAllowInteractionTrackingKeyboardFocusUpdateForWindow:")) {
    hook("SBKeyboardFocusCoordinator", "shouldAllowInteractionTrackingKeyboardFocusUpdateForWindow:", (self, orig, w) => {
      if (enabled && sessions.size > 0 && !windowsStashed && w && has(w, "tag")) {
        const t = Number(w.tag());
        if (t === PANEL_TAG || t === HANDLE_TAG || t === MENU_TAG) return false;
      }
      return orig();
    });
  }

  // Hide the panel and picker when the device locks.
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
        handleImage && handleImage.setImage_(null);
        handleBid="";
        if(handleGlyph)handleGlyph.setHidden_(false);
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

  onPrefs(()=>{
    leftSide=!!pref("left");
    if(!enabled || covered || locked())return;
    pan=null;tracking=null;
    isNubbed=false;
    travel=focusedBid&&!windowsStashed?1:0;
    if(focusedBid)layoutSessionWindow(sessions.get(focusedBid),true);
    else layoutHandle(true);
    if(railOpen)showRail();
    if(menuOpen)openMenu();
    scheduleAutoNub();
  });
  onSwitch(on=>{
    enabled=!!on;
    if(!enabled){
      closeAllFloatingWindows();
      if(handleWin)handleWin.setHidden_(true);
    } else {
      covered=locked();
      if(!covered && ensureHandleWindow()){layoutHandle(false);scheduleAutoNub();}
    }
  });
  loadState();
  after(0.2, () => {
    if (enabled && !covered && !locked() && ensureHandleWindow()) {
      log("Mado 3.1.0 ready · iOS "+sysMajor);
    }
  });
})();
