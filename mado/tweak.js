// SPDX-License-Identifier: GPL-3.0-only
// Mado 3.5.2 • Zhengzhin, modified 2027-01-01.
// Based on PullOverX 2.1.0 by c1d3rDev, mlgm, akusio and ChiinL.
// Source https://github.com/ChiinL/jinsb-PullOverX-AppData/tree/937c9f1de4eb6908c9b4fb67c5980c9b13c7a341
// Modified for an orientation-aware glass toolbar, corner resizing and tabbed presentation.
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

  // One foreground scene, multiple independent app tabs.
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

  // UIKit can rotate the overlay scene, the screen space, or both. Measure
  // those spaces against the same fixed portrait coordinates used for touches.
  let fixed=screen.slice(),fixedOrigin=[0,0],sceneOrigin=[0,0];
  let orientation=1,quarter=0,edgeL=0,edgeR=0;
  let handleBox=[0,0,50,46],lastGeometry="",reflowing=false,activeScene=null;
  const rotatedWindows=new Set();
  const wide=()=>screen[0]>screen[1];
  const isWide=o=>o===3 || o===4;
  const turn=o=>[0,0,2,1,3][o]||0;
  const displayModes={
    "Dọc":1,
    "Dọc ngược":2,
    "Ngang · tai thỏ trái":3,
    "Ngang · tai thỏ phải":4
  };
  function rotatePoint([x,y],[w,h],turns){
    if(turns===1)return [h-y,x];
    if(turns===2)return [w-x,h-y];
    if(turns===3)return [y,w-x];
    return [x,y];
  }
  function readDirection(obj,method="interfaceOrientation"){
    if(!has(obj,method))return 0;
    const v=Number(safe("orientation",()=>obj.call(method),0));
    return [1,2,3,4].includes(v)?v:0;
  }
  function spaceBounds(space){
    const rect=space?safe("coordinate bounds",()=>space.bounds()):null;
    return Array.isArray(rect) && rect.length>=4 &&
      rect.slice(0,4).every(Number.isFinite) && rect[2]>100 && rect[3]>100 ? rect : null;
  }
  function coordinateBasis(space,fixedSpace,[x,y,w,h]){
    if(!space || !fixedSpace)return null;
    const from="convertPoint:fromCoordinateSpace:";
    const to="convertPoint:toCoordinateSpace:";
    const convert=has(space,from) ? pt=>space.convertPoint_fromCoordinateSpace_(pt,fixedSpace)
      : has(fixedSpace,to) ? pt=>fixedSpace.convertPoint_toCoordinateSpace_(pt,space) : null;
    if(!convert)return null;
    return safe("coordinate orientation",()=>{
      // Unequal distances identify both axis swaps and both signs.
      const zero=convert([x,y]),probe=convert([x+48,y+24]);
      if(!Array.isArray(zero) || !Array.isArray(probe) ||
         ![zero[0],zero[1],probe[0],probe[1]].every(Number.isFinite))return null;
      const dx=probe[0]-zero[0],dy=probe[1]-zero[1];
      const offsets=[[48,24],[-48,-24],[24,-48],[-24,48]];
      const direction=offsets.findIndex(([a,b])=>Math.abs(a-dx)<.75 && Math.abs(b-dy)<.75)+1;
      if(!direction)return {direction:0}; // UIKit is between quarter turns.
      const at=rotatePoint([0,0],[w,h],(4-turn(direction))%4);
      const origin=[zero[0]-at[0],zero[1]-at[1]].map(value=>Math.round(value*10)/10);
      return {direction,origin};
    });
  }
  function fallbackDisplayDirection(reported,landscapeHint){
    const a=app();
    const front=has(a,"_accessibilityFrontMostApplication")
      ? safe("visible app",()=>a.call("_accessibilityFrontMostApplication")) : null;
    const bid=has(front,"bundleIdentifier")?safe("visible bundle",()=>String(front.bundleIdentifier()),""):"";
    // The hosted tab can itself get accessibility focus. Its portrait scene
    // must not become the orientation of the game underneath.
    const hosted=sessions.has(bid);
    let actual=0;
    if(front && !hosted){
      const scene=has(front,"mainScene")?safe("visible scene",()=>front.mainScene()):null;
      const settings=has(scene,"settings")?safe("visible settings",()=>scene.settings()):null;
      actual=readDirection(settings)||readDirection(front);
    }
    const active=readDirection(a,"activeInterfaceOrientation");
    if(landscapeHint)return [reported,actual,active,orientation].find(isWide) || 3;
    if(hosted && !isWide(active) && isWide(orientation))return orientation;
    return actual || active || reported || readDirection(a,"statusBarOrientation") || 1;
  }
  function readGeometry(sc){
    const scr=sc.screen();
    const fixedSpace=safe("fixed coordinates",()=>scr.fixedCoordinateSpace());
    const fixedBounds=spaceBounds(fixedSpace)||spaceBounds(scr);
    if(!fixedBounds)return null;
    const [fx,fy,bw,bh]=fixedBounds;
    const width=Math.min(bw,bh),height=Math.max(bw,bh);
    const portrait=[fx,fy,width,height];
    const coords=has(sc,"coordinateSpace")?safe("scene coordinates",()=>sc.coordinateSpace()):null;
    const liveSpace=has(scr,"coordinateSpace")?safe("screen coordinates",()=>scr.coordinateSpace()):null;
    const sceneBasis=coordinateBasis(coords,fixedSpace,portrait);
    const displayBasis=coordinateBasis(liveSpace,fixedSpace,portrait);
    if(sceneBasis?.direction===0 || displayBasis?.direction===0)return null;
    const geometry=has(sc,"effectiveGeometry")?safe("scene geometry",()=>sc.effectiveGeometry()):null;
    const reported=readDirection(geometry)||readDirection(sc);
    const bounds=spaceBounds(coords);
    const measured=displayBasis?.direction || 0;
    const sceneMeasured=sceneBasis?.direction || 0;
    const forced=displayModes[pref("displayMode")];
    // A measured landscape or inverted space takes precedence over reported
    // metadata. When both stay portrait, a fullscreen game may still be rotated.
    const landscapeHint=!sceneMeasured && bounds && bounds[2]>bounds[3];
    const automatic=(measured>1 ? measured : 0) || (sceneMeasured>1 ? sceneMeasured : 0) ||
      fallbackDisplayDirection(reported,landscapeHint);
    const direction=forced || automatic;
    let base=sceneMeasured;
    if(!base){
      base=reported || measured || 1;
      if(bounds){
        if(bounds[2]>bounds[3])base=isWide(reported)?reported:(isWide(automatic)?automatic:3);
        else if(isWide(base))base=1;
      }
    }
    const origin=sceneBasis?.origin || (bounds ? bounds.slice(0,2) : [0,0]);
    const key=[width,height,fx,fy,base,direction,...origin].join("/");
    if(key===lastGeometry && activeScene && sc.isEqual_(activeScene))return false;
    lastGeometry=key;
    activeScene=sc;
    fixed=[width,height];
    fixedOrigin=[fx,fy];
    sceneOrigin=origin;
    orientation=direction;
    screen=isWide(direction)?[height,width]:[width,height];
    quarter=(turn(direction)-turn(base)+4)%4;
    const cutout=height/width>2?48:8;
    edgeL=direction===3?cutout:0;
    edgeR=direction===4?cutout:0;
    return true;
  }
  function updateScreenMetrics(){
    const sc=mainWindowScene();
    if(!sc || reflowing)return sc;
    const previousMode=wide()?1:0;
    const changed=safe("display",()=>readGeometry(sc));
    if(changed===null && (!activeScene || !sc.isEqual_(activeScene)))return null;
    if(changed && handleWin)reflow(sc,previousMode);
    return sc;
  }
  // UIKit does not define frame on a non-identity transform.
  function box(win,frame){
    if(!win)return;
    const [x,y,w,h]=frame,[ox,oy]=sceneOrigin;
    if(!quarter){
      if(rotatedWindows.delete(win))win.setTransform_([1,0,0,1,0,0]);
      win.setFrame_([x+ox,y+oy,w,h]);
      return;
    }
    const [cx,cy]=rotatePoint([x+w/2,y+h/2],screen,quarter);
    const transform=quarter===1?[0,1,-1,0,0,0]:quarter===2?[-1,0,0,-1,0,0]:[0,-1,1,0,0,0];
    win.setBounds_([0,0,w,h]);
    win.setCenter_([cx+ox,cy+oy]);
    win.setTransform_(transform);
    rotatedWindows.add(win);
  }
  function fromFixed([x,y]){
    return rotatePoint([x-fixedOrigin[0],y-fixedOrigin[1]],fixed,(4-turn(orientation))%4);
  }
  function cancelGestures(mode){
    if(resizeDrag){
      resizeDrag.layout.widths[resizeDrag.index]=resizeDrag.old;
      resizeDrag.layout.chat=resizeDrag.chat;
      offsets[mode]=resizeDrag.offset;
      expanded=resizeDrag.large;
    }else if(dragTitle){
      offsets[mode]=dragTitle.old;
      dragTitle.session.focusY=dragTitle.focusY;
    }
    if(pan && pan.axis==="y"){handleYRatio=pan.ratio;isNubbed=pan.nub;}
    pan=dragTitle=resizeDrag=tracking=null;
    setGlow(handleGlass,null);setGlow(barGlass,null);
  }
  function reflow(sc,previousMode){
    reflowing=true;
    try{
      const picker=railOpen,wasAdding=addingTab,page=railPage;
      const wanted=picker?railIds[0]:null;
      const oldList=picker?catalog:null;
      cancelGestures(previousMode);
      if(picker)closeRail();
      for(const win of [handleWin,railWin,panelDim,panelWin,dockWin]){
        if(win && !sc.isEqual_(win.windowScene()))win.setWindowScene_(sc);
      }
      travel=focusedBid&&!windowsStashed?1:0;
      box(panelDim,[0,0,...screen]);
      const session=sessions.get(focusedBid);
      if(session)layoutSessionWindow(session,false);
      else layoutHandle(false);
      layoutDock();
      if(picker){
        const index=oldList?oldList.indexOf(wanted):-1;
        showRail(index<0?page:Math.floor(index/pageCapacity()),wasAdding,oldList);
      }
    }finally{reflowing=false;}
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
    return fixed.slice();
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

  // Read orientation declarations from the selected app's bundle. Keep
  // metadata lookup out of the picker and the periodic layout callbacks.
  function supportedAppOrientations(bid) {
    return safe("app orientation declarations",()=>{
      const proxies=cls("LSApplicationProxy"), bundles=cls("NSBundle");
      if(!has(proxies,"applicationProxyForIdentifier:") || !bundles)return [];
      const proxy=proxies.applicationProxyForIdentifier_(bid);
      const url=has(proxy,"bundleURL")?proxy.bundleURL():null;
      let bundle=url && has(bundles,"bundleWithURL:")?bundles.bundleWithURL_(url):null;
      if(!bundle && has(url,"path") && has(bundles,"bundleWithPath:"))bundle=bundles.bundleWithPath_(url.path());
      if(!has(bundle,"objectForInfoDictionaryKey:"))return [];
      const D=cls("UIDevice"),phone=has(D,"currentDevice")?D.currentDevice():null;
      const pad=has(phone,"userInterfaceIdiom") && Number(phone.userInterfaceIdiom())===1;
      const key="UISupportedInterfaceOrientations";
      const platform=toArray(bundle.objectForInfoDictionaryKey_(key+(pad?"~ipad":"~iphone")));
      const declared=platform.length?platform:toArray(bundle.objectForInfoDictionaryKey_(key));
      const names={
        UIInterfaceOrientationPortrait:1,
        UIInterfaceOrientationPortraitUpsideDown:2,
        UIInterfaceOrientationLandscapeRight:3,
        UIInterfaceOrientationLandscapeLeft:4
      };
      return [...new Set(declared.map(value=>names[String(value)]).filter(value=>[1,2,3,4].includes(value)))];
    },[]);
  }

  function hostedFrame(settings) {
    const frame=has(settings,"frame")?safe("hosted frame",()=>settings.frame()):null;
    return Array.isArray(frame) && frame.length>=4 && frame.slice(0,4).every(Number.isFinite) &&
      frame[2]>100 && frame[3]>100 ? frame : null;
  }

  function wantsLandscapeGame(bid) {
    const id=bid.toLowerCase();
    const configured=String(pref("landscapeApps")||"").toLowerCase().split(/[\s,;]+/);
    if(id==="com.garena.game.kgvn" || configured.includes(id))return true;
    const name=appNameFor(bid).normalize("NFD").replace(/[\u0300-\u036f™®]/g,"").toLowerCase().trim();
    return /^(?:garena )?lien quan(?: mobile)?$/.test(name) ||
      /^(?:ea sports )?fc mobile(?: vn)?$/.test(name);
  }

  function deviceOrientationEvents(settings){
    for(const getter of ["deviceOrientationEventsEnabled","areDeviceOrientationEventsEnabled","isDeviceOrientationEventsEnabled"]){
      if(!has(settings,getter))continue;
      const value=safe("device orientation events",()=>settings.call(getter));
      if(value===true || value===1)return true;
      if(value===false || value===0)return false;
    }
    return null;
  }

  function hostedGeometry(sess,scene,settings=null) {
    const st=settings || (has(scene,"settings")?safe("hosted settings",()=>scene.settings()):null);
    const client=has(scene,"clientSettings")?safe("hosted client settings",()=>scene.clientSettings()):null;
    const clientDirection=readDirection(client);
    const serverDirection=readDirection(st);
    const frame=hostedFrame(st);
    const supported=sess.supportedOrientations;
    const frameDirection=frame && frame[2]>frame[3] ? (isWide(orientation)?orientation:3) : 0;
    const lockLandscape=!!sess.landscapeGame;
    let direction;
    if(lockLandscape){
      // A game can report portrait while initializing or while it displays a
      // login screen. Keep the game canvas horizontal for this floating tab.
      const landscapeDirections=supported.filter(isWide);
      direction=[sess.landscapeDirection,clientDirection,serverDirection,orientation,...landscapeDirections]
        .find(value=>isWide(value) && (!landscapeDirections.length || landscapeDirections.includes(value)))
        || 3;
    }else{
      const accepts=value=>value && (!supported.length || supported.includes(value));
      direction=[clientDirection,isWide(serverDirection)?serverDirection:0,frameDirection,
        serverDirection,1,orientation,supported[0]].find(accepts) || 1;
    }
    const [w,h]=frame && frame[2]!==frame[3]?frame.slice(2,4):canonicalDisplaySize(st);
    const size=(w>h)===isWide(direction)?[w,h]:[h,w];
    // The scene's display frame is in fixed screen coordinates. UIKit applies
    // interface orientation separately. Only the hosted view uses size.
    const settingsFrame=[frame?.[0]??0,frame?.[1]??0,Math.min(w,h),Math.max(w,h)];
    const layerGeometry=[clientDirection,serverDirection,frame?.[2]??0,frame?.[3]??0].join("/");
    return {direction,size,settingsFrame,lockLandscape,layerGeometry};
  }

  function sceneNeedsLandscape(settings,geometry) {
    if(!geometry.lockLandscape)return false;
    const frame=hostedFrame(settings);
    const direction=readDirection(settings);
    return !frame || frame[2]>=frame[3] || direction!==geometry.direction;
  }

  function setSceneForeground(settings){
    if(has(settings,"setForeground:"))settings.setForeground_(true);
    if(has(settings,"setBackgrounded:"))settings.setBackgrounded_(false);
  }

  function keepGameLandscape(sess,settings,geometry,bringForeground=false) {
    const suppress=sess.originalRotationEvents!==null;
    const orientationDrift=sceneNeedsLandscape(settings,geometry);
    const eventsWereReenabled=suppress && deviceOrientationEvents(settings)===true;
    if(!orientationDrift && !eventsWereReenabled){
      sess.landscapeRetries=3;
    }else if(sess.landscapeRetries>0 && Date.now()-sess.lastLandscapeCorrection>=400){
      sess.landscapeRetries--;
      sess.lastLandscapeCorrection=Date.now();
      const changed=mutateSceneSettings(sess.scene,mut=>configureHostedPhoneSettings(mut,geometry,false,suppress));
      if(changed){
        sess.initialGeometryChanged=true;
        return;
      }
    }
    if(bringForeground)mutateSceneSettings(sess.scene,setSceneForeground);
  }

  function configureHostedPhoneSettings(mut, geometry, initializing=false, suppressRotation=false) {
    if(!mut)return;
    setSceneForeground(mut);
    const {direction,settingsFrame,lockLandscape}=geometry;
    if(has(mut,"setDeviceOrientationEventsEnabled:") && (!lockLandscape || suppressRotation)){
      mut.setDeviceOrientationEventsEnabled_(!suppressRotation);
    }
    const current=readDirection(mut);
    const frame=hostedFrame(mut);
    const adjustOrientation=initializing || lockLandscape || !current;
    if(adjustOrientation && (current!==direction || (lockLandscape && initializing))){
      if(has(mut,"setDeviceOrientation:"))mut.setDeviceOrientation_(direction);
      if(has(mut,"setInterfaceOrientation:"))mut.setInterfaceOrientation_(direction);
    }
    if(has(mut,"setFrame:") && (!frame || (lockLandscape && frame[2]>=frame[3]))){
      mut.setFrame_(settingsFrame);
    }
    if (sysMajor >= 27) {
      if(!lockLandscape){
        if (has(mut, "setInterfaceOrientationMapResolver:")) mut.setInterfaceOrientationMapResolver_(null);
        if (has(mut, "setInterfaceOrientationMode:")) mut.setInterfaceOrientationMode_(2);
      }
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

  function createCanonicalSceneIfPossible(sess) {
    const bid=sess.bid;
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
      const geometry=hostedGeometry(sess,null,st);
      if(geometry.lockLandscape)sess.landscapeDirection=geometry.direction;
      configureHostedPhoneSettings(st,geometry,true);
      params.setSettings_(st);

      if (csetCls) {
        const cst = csetCls.alloc().init();
        if (cst && has(cst, "setInterfaceOrientation:")) cst.setInterfaceOrientation_(geometry.direction);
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
      configureHostTransforms(cfg);
      if(has(cfg,"setZombifiesHostedContext:"))cfg.call("setZombifiesHostedContext:",true);
      return has(cfg, "copy") ? (safe("cpPresCtx", () => cfg.copy(), cfg) || cfg) : cfg;
    }, null);
  }

  function configureHostTransforms(target) {
    // Preserve the remote surface and let UIKit include every parent transform
    // when it maps a touch into the app's native coordinate space.
    if(has(target,"setResizesHostedContext:")){
      safe("host content size",()=>target.call("setResizesHostedContext:",false));
    }
    if(has(target,"setStopsHitTestTransformAccumulation:")){
      safe("host touch transform",()=>target.call("setStopsHitTestTransformAccumulation:",false));
    }
  }

  function configureHostViewPresentation(hostView, presCtx, interactive) {
    if(!hostView)return;
    if(interactive && has(hostView,"setUserInteractionEnabled:")){
      safe("enable hosted touch",()=>hostView.setUserInteractionEnabled_(true));
    }
    if(presCtx && has(hostView,"setCurrentPresentationContext:")){
      safe("host presentation context",()=>hostView.call("setCurrentPresentationContext:",presCtx));
    }
    configureHostTransforms(hostView);
    if(has(hostView,"setZombifiesHostedContext:")){
      safe("host lifetime",()=>hostView.call("setZombifiesHostedContext:",true));
    }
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

  function hostedSubviews(view) {
    return toArray(safe("host subviews",()=>view.subviews()));
  }

  function isManualHost(view) {
    return Number(safe("host tag",()=>view.tag(),0))===HOST_LAYER_TAG;
  }

  function systemLayerHosts(container) {
    const hosts=[];
    function visit(parent,depth){
      for(const view of hostedSubviews(parent)){
        if(!view || isManualHost(view))continue;
        const name=String(safe("layer host class",()=>view.description(),"")).split(/[ :>]/,1)[0];
        if(name.includes("LayerHostView")){
          const kind=name.includes("Keyboard")?"keyboard":name.includes("External")?"external":"main";
          hosts.push({view,kind});
        }else if(depth<3 && has(view,"subviews"))visit(view,depth+1);
      }
    }
    visit(container,1);
    return hosts;
  }

  function validHostRect(frame) {
    return Array.isArray(frame) && frame.length>=4 && frame.slice(0,4).every(Number.isFinite) &&
      frame[2]>0 && frame[3]>0;
  }

  function fitsAuxiliaryLayer(frame,w,h) {
    return validHostRect(frame) && frame[0]>=0 && frame[1]>=0 &&
      frame[0]+frame[2]<=w && frame[1]+frame[3]<=h &&
      (frame[2]<w*.97 || frame[3]<h*.97);
  }

  function placeManualHost(view,layer,kind,w,h) {
    const own=safe("layer host frame",()=>view.frame());
    // Keep a view's original position when its native host already laid it out.
    if(kind==="main"){
      if(!validHostRect(own)){
        view.setFrame_([0,0,w,h]);
        view.setAutoresizingMask_(18);
      }
      return true;
    }
    if(fitsAuxiliaryLayer(own,w,h))return true;
    const rect=has(layer,"frame")?safe("scene layer frame",()=>layer.frame()):null;
    // An accessory with unknown bounds must not intercept the game's touches.
    if(!fitsAuxiliaryLayer(rect,w,h))return false;
    view.setFrame_(rect);
    return true;
  }

  // Keep the scene and its touch coordinates together. Clip at the body,
  // without stretching the app or changing the phone's own keyboard frame.
  function canvasPlacement(sess,w,h,refW,refH){
    const zoom=wide() && sess.layout.chat && refH>refW;
    const scale=zoom?w/refW:Math.min(w/refW,h/refH);
    const overflow=Math.max(0,refH*scale-h);
    return {scale,cy:h/2+overflow*(.5-(sess.focusY??1))};
  }

  function layoutSessionHostedContent(sess, bodyW, bodyH) {
    if (!sess || !sess.container || bodyW <= 0 || bodyH <= 0) return;
    const refW = sess.nativeSize[0] > 100 ? sess.nativeSize[0] : screen[0];
    const refH = sess.nativeSize[1] > 100 ? sess.nativeSize[1] : screen[1];
    const {scale,cy}=canvasPlacement(sess,bodyW,bodyH,refW,refH);
    sess.container.setTransform_([1, 0, 0, 1, 0, 0]);
    sess.container.setBounds_([0, 0, refW, refH]);
    sess.container.setCenter_([bodyW / 2,cy]);
    sess.container.setTransform_([scale,0,0,scale,0,0]);
  }

  function rebuildSessionLayers(sess, reason, force, geometry=null) {
    if (!sess || !sess.leaseActive || !sess.scene || !sess.container) return 0;
    const layers = sceneLayersOf(sess.scene);
    const {size,layerGeometry}=geometry || hostedGeometry(sess,sess.scene);
    sess.layerGeometry=layerGeometry;
    const [sceneW,sceneH]=size;
    if((sceneW!==sess.nativeSize[0] || sceneH!==sess.nativeSize[1]) && sess.bid===focusedBid){
      if(dragTitle || resizeDrag)cancelGestures(modeIndex());
      sess.nativeSize=size;
      layoutSessionWindow(sess,false);
    }else sess.nativeSize=size;

    const sig=layerGeometry+"|"+layerSignature(layers,sceneW,sceneH);
    if(has(sess.container,"layoutIfNeeded"))safe("layout native host",()=>sess.container.layoutIfNeeded());
    const nativeHosts=systemLayerHosts(sess.container);
    const nativeCount=sess.fallbackHM?1:nativeHosts.filter(host=>host.kind==="main").length;
    const manualHosts=hostedSubviews(sess.container).filter(isManualHost);
    if(!nativeCount && !force && sess.mountedCount>0 && sig===sess.mountedSig && manualHosts.length){
      return sess.mountedCount;
    }

    // UIKit-created views carry the original context and hit-testing data.
    // Only remove fallback views Mado created itself.
    for(const view of manualHosts)view.removeFromSuperview();
    for(const host of nativeHosts)configureHostViewPresentation(host.view,sess.presCtx,host.kind==="main");
    let mountedCount=nativeCount;
    if(!nativeCount){
      const ctxHostCls=cls("_UIContextLayerHostView");
      const kbHostCls=cls("_UIKeyboardLayerHostView");
      const extHostCls=cls("_UIExternalSceneLayerHostView");
      for(const layer of layers){
        const kind=classifySceneLayer(layer);
        if(nativeHosts.some(host=>host.kind===kind))continue;
        let view=null;
        if(has(sess.container,"_createHostViewForLayer:")){
          view=safe("mkHV",()=>sess.container.call("_createHostViewForLayer:",layer));
        }
        if(!view && kind==="keyboard" && kbHostCls &&
           kbHostCls.instancesRespondToSelector_("initWithKeyboardLayer:owningScene:")){
          view=safe("mkKBHV",()=>kbHostCls.alloc().call("initWithKeyboardLayer:owningScene:",layer,sess.scene));
        }else if(!view && kind==="external" && extHostCls &&
                 extHostCls.instancesRespondToSelector_("initWithSceneLayer:parentScene:")){
          view=safe("mkExtHV",()=>extHostCls.alloc().call("initWithSceneLayer:parentScene:",layer,sess.scene));
        }else if(!view && kind==="main" && ctxHostCls &&
                 ctxHostCls.instancesRespondToSelector_("initWithSceneLayer:")){
          view=safe("mkCtxHV",()=>ctxHostCls.alloc().call("initWithSceneLayer:",layer));
        }
        if(!view)continue;
        if(!placeManualHost(view,layer,kind,sceneW,sceneH)){
          // The container factory can attach the view while creating it.
          view.setUserInteractionEnabled_(false);
          view.removeFromSuperview();
          continue;
        }
        configureHostViewPresentation(view,sess.presCtx,true);
        view.setTag_(HOST_LAYER_TAG);
        sess.container.addSubview_(view);
        if(kind==="main")mountedCount++;
      }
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
    const originalRotationEvents=sess.originalRotationEvents;
    sess.originalRotationEvents=null;

    sess.leaseActive = false;
    sess.probeId++;
    sess.scene = null;
    sess.sceneId = "";
    sess.origSettings = null;
    sess.mountedSig = "";
    sess.mountedCount = 0;
    sess.layerGeometry = "";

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
        if(sess.landscapeGame && originalRotationEvents!==null && has(mut,"setDeviceOrientationEventsEnabled:")){
          mut.setDeviceOrientationEventsEnabled_(originalRotationEvents);
        }
        if(sess.initialGeometryChanged && !forNativeTakeover && !isNowFront){
          const originalDirection=readDirection(oldSnap);
          const originalFrame=hostedFrame(oldSnap);
          if(originalDirection && (!sess.supportedOrientations.length || sess.supportedOrientations.includes(originalDirection))){
            if(has(mut,"setInterfaceOrientation:"))mut.setInterfaceOrientation_(originalDirection);
            if(has(mut,"setDeviceOrientation:")){
              const deviceDirection=readDirection(oldSnap,"deviceOrientation") || originalDirection;
              mut.setDeviceOrientation_(deviceDirection);
            }
            if(originalFrame && has(mut,"setFrame:"))mut.setFrame_(originalFrame);
          }
        }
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

  function layoutStatus(sess) {
    const bf = sess.bodyView.bounds();
    const bW = bf[2], bH = bf[3], width = Math.min(156, Math.max(1, bW-8));
    const y = Math.max(0, Math.min(bH-34,bH/2+24));
    sess.statusLabel.setFrame_([4,Math.max(0,y-82),Math.max(1,bW-8),Math.min(78,y)]);
    sess.retryBtn.setTitle_forState_(width<145?"Thử lại":"Đánh thức / Thử lại",0);
    sess.retryBtn.setFrame_([(bW-width)/2,y,width,34]);
  }
  function showSessionStatus(sess, msg, showWakeBtn) {
    if (!sess || !sess.statusLabel || !sess.bodyView) return;
    layoutStatus(sess);
    sess.statusLabel.setText_(msg);
    sess.statusLabel.setHidden_(false);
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

    const geometry=hostedGeometry(sess,scene);
    if(geometry.lockLandscape)sess.landscapeDirection=geometry.direction;
    sess.originalRotationEvents=geometry.lockLandscape?deviceOrientationEvents(sess.origSettings):null;
    const oldFrame=hostedFrame(sess.origSettings);
    const oldDirection=readDirection(sess.origSettings);
    const needsGeometry=oldDirection!==geometry.direction || !oldFrame ||
      (geometry.lockLandscape && oldFrame[2]>=oldFrame[3]);
    const configured=mutateSceneSettings(scene, mut => configureHostedPhoneSettings(
      mut,geometry,true,sess.originalRotationEvents!==null
    ));
    sess.initialGeometryChanged=configured && needsGeometry;
    sess.landscapeRetries=3;
    sess.lastLandscapeCorrection=Date.now();
    acquireSessionAssertion(sess);
    if (focusedBid === bid) syncKeyboardFocusToFocusedWindow();

    sess.nativeSize=hostedGeometry(sess,scene).size;
    const [sceneW,sceneH]=sess.nativeSize;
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
          if(sess.presCtx && has(c,"_setPresentationContext:")){
            safe("container presentation",()=>c.call("_setPresentationContext:",sess.presCtx));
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
            configureHostViewPresentation(hv,sess.presCtx,true);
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
        if (!enabled || covered || windowsStashed || sessions.get(bid)!==sess ||
            !sess.leaseActive || sess.probeId !== myProbe || !sess.scene || locked()) return;
        acquireSessionAssertion(sess);
        if (focusedBid === bid) syncKeyboardFocusToFocusedWindow();
        const settings=has(sess.scene,"settings")?safe("warmup settings",()=>sess.scene.settings()):null;
        const liveGeometry=hostedGeometry(sess,sess.scene,settings);
        if(liveGeometry.lockLandscape)keepGameLandscape(sess,settings,liveGeometry,true);
        else mutateSceneSettings(sess.scene, mut => configureHostedPhoneSettings(mut,liveGeometry));
        const count = rebuildSessionLayers(sess, "warmup+" + delay + "s", false, liveGeometry);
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
        if (!enabled || windowsStashed || covered ||
            sessions.get(bid)!==sess || sess.probeId!==myProbe || locked()) return;
        if (frontmostBundleID() === bid) {
          showSessionStatus(sess, appNameFor(bid) + " đang mở toàn màn hình.", true);
          return;
        }
        let sc = findBestScene(bid);
        const pid = pidForBundleId(bid, sc);
        if (pid > 0 && !sc) sc = createCanonicalSceneIfPossible(sess) || findBestScene(bid);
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
  const slotWidth=44;
  function animate(yes,fn,seconds=.23) {
    if(!yes) return fn();
    const V=cls("UIView");
    V.beginAnimations_context_(null,null);
    V.setAnimationDuration_(seconds);
    if(has(V,"setAnimationBeginsFromCurrentState:")) V.setAnimationBeginsFromCurrentState_(true);
    try {fn();} finally {V.commitAnimations();}
  }
  // A tab keeps its place while iOS manages its background state. Only the
  // selected tab owns the presentation and keyboard at any given time.
  const tabIds=[], history=[], dockTargets=[];
  const tabLayouts=new Map();
  const barHeight=42, dockSlot=38, dockWidth=42;
  let dockWin=null,dockScroll=null,buttons=null,bar=null,tabName=null,tabImage=null;
  let expanded=false, badge=null, dockButtons=[], dragTitle=null;
  let lastTick=-1000, player=null, selector=null, impact=null;
  const clickWav="UklGRlQCAABXQVZFZm10IBAAAAABAAEAIlYAAESsAAACABAAZGF0YTACAACyJ3pIblXxDGAnkvuX52+09rhk3WPmlxOvBOALOyyY/07tzes4z+jGJww9FoEqmCv3Ngv/cwFc2+7i+e/t7Sr1iBixKToczAWv/aPZ8NSB4a0FzPliAwUIUgGX/yH95/oa4kHn1u4j/SYa5BbPCVT7fQYG+bX3Q+Z3+GMPGA/tHh8Gvxbm8ffyAuOE+V/8Cg0lEaUZ0Q5ZFAsGW/Ql/lzwBfEW9igGJQXqFAgRUftG8if2ve5W+V4EigDzBxgRMgYI/0QCvfwC/SX8wvxwBlwMkgqyAjH/2PsL/fD4j/oBAmz9igceBXUGOwYy++X/wvRG+x7+sP5CBasFkQSBBBP6wvo8/fj39AAz/igFJQIDBLEBEPx0/l77Uf0B/r0A7AKcAqQGZP9qAgsAUvw1/uz+nwDIADoCbAL1AMQCW/1p/IP8p/+c/8cBdAG8AfX/CP+g/Tb/af1w/Gb/d/9sAicCMwOM/3cAH/2e/9X+zv3VAewAigFhALABEf4//9X9Ev/I/jv/jgIgAnYA7QG+APf9NP37/nr+3AD4AOYBYwE8AYYAUP/v/nz+n/5L/4gBjwDrADwAJQBd/57/5f4u/0sABgGoAZwAMAHHADoAlf74/t7/bwDL/54AGQHfAB4APf8y/7f+Rv/R/7YAuACSADAA6f/q/2T/Cv/i//P/sgCHAK8AXAA+ADEA//+g/4n/e/9wAEwAYQAIAMv/zP8DAL//y//3//D/EwB2AAwANwDw/w==";
  // Read the host session only. Never activate it, change its category or
  // send a media command. Require explicit silence on each tick, including
  // after the click player has been created. Unknown state means haptics only.
  function audioIsQuiet(){
    try{
      const session=cls("AVAudioSession").sharedInstance();
      const no=v=>v===false||v===0;
      return has(session,"isOtherAudioPlaying") && has(session,"secondaryAudioShouldBeSilencedHint")
        && no(session.isOtherAudioPlaying()) && no(session.secondaryAudioShouldBeSilencedHint());
    }catch(_){return false;}
  }
  function tick(strong=false) {
    if(covered || !enabled)return;
    const now=Date.now();
    if(now-lastTick<(strong?42:80))return;
    lastTick=now;
    if(pref("haptics")!==false && pref("haptics")!==0) safe("touch feedback",()=>{
      if(strong && cls("UIImpactFeedbackGenerator")){
        if(!impact)impact=cls("UIImpactFeedbackGenerator").alloc().initWithStyle_(0);
        impact.impactOccurred();impact.prepare();
      }else if(cls("UISelectionFeedbackGenerator")){
        if(!selector)selector=cls("UISelectionFeedbackGenerator").alloc().init();
        selector.selectionChanged();selector.prepare();
      }
    });
    if(pref("clickSound")===false || pref("clickSound")===0 || !audioIsQuiet())return;
    safe("tab click",()=>{
      const P=cls("AVAudioPlayer"),Data=cls("NSData");
      if(!player && P && Data){
        const wav=Data.alloc().initWithBase64EncodedString_options_(clickWav,0);
        if(wav)player=P.alloc().initWithData_error_(wav,null);
      }
      if(player){
        player.setVolume_(strong ? .35 : .20);
        player.setCurrentTime_(0);
        player.play();
      }else{
        const D=cls("UIDevice");
        const phone=D && D.currentDevice();
        if(has(phone,"playInputClick"))phone.playInputClick();
      }
    });
  }
  function rememberTab(bid) {
    if(!tabIds.includes(bid))tabIds.push(bid);
    const i=history.indexOf(bid);
    if(i>=0)history.splice(i,1);
    history.push(bid);
  }
  function forgetTab(bid) {
    for(const list of [tabIds,history]){
      const i=list.indexOf(bid);
      if(i>=0)list.splice(i,1);
    }
    tabLayouts.delete(bid);
    if(!tabIds.length){
      expanded=false;
      offsets[0]=[0,0];offsets[1]=[0,0];
    }
  }
  function latestTab(){
    while(history.length){
      const bid=history[history.length-1];
      if(canList(bid) && bid!==frontmostBundleID())return bid;
      forgetTab(bid);
    }
    return "";
  }
  function closeTab(){
    const bid=focusedBid;
    if(!bid||windowsStashed||!enabled||covered||locked())return;
    ++pendingLaunch;
    tick(true);
    forgetTab(bid);
    const next=latestTab();
    if(next)openFloatingWindow(next);
    else closeFloatingWindow(bid,false);
  }
  // One UIKit material per surface. All highlights use ordinary UIViews.
  let handleGlass=null,barGlass=null,dockGlass=null,dockRoot=null;
  const tint=(r,g,b,a)=>cls("UIColor").colorWithRed_green_blue_alpha_(r,g,b,a);
  function glass(host,radius,strength){
    const fx=cls("UIVisualEffectView");
    const native=sysMajor>=26 ? cls("UIGlassEffect") : null;
    const blur=cls("UIBlurEffect");
    const makeBackdrop=(effectClass,style)=>{
      if(!fx || !has(effectClass,"effectWithStyle:"))return null;
      return safe("Mado glass material",()=>{
        const effect=effectClass.effectWithStyle_(style);
        return effect ? fx.alloc().initWithEffect_(effect) : null;
      });
    };
    const nativeBackdrop=makeBackdrop(native,0);
    const backdrop=nativeBackdrop || makeBackdrop(blur,16);
    host.setBackgroundColor_(color("clearColor"));
    host.setClipsToBounds_(true);
    host.layer().setCornerRadius_(radius);
    if(backdrop){
      backdrop.setUserInteractionEnabled_(false);
      host.addSubview_(backdrop);
    }
    const opacity=nativeBackdrop ? strength*.70 : backdrop ? strength : .84;
    const wash=decoration(host,[0,0,0,0],tint(.115,.135,.18,opacity),radius);
    const sheen=decoration(host,[0,0,0,0],tint(1,1,1,.23),1);
    const edge=decoration(host,[0,0,0,0],tint(.90,.93,1,.15),1);
    return {host,backdrop,wash,sheen,edge,opacity,w:0,h:0,position:null};
  }
  function glassSize(g,w,h){
    if(!g || (g.w===w && g.h===h))return;
    g.w=w;g.h=h;
    const frame=[0,0,w,h];
    if(g.backdrop)g.backdrop.setFrame_(frame);
    g.wash.setFrame_(frame);
    updateReflection(g);
  }
  function updateReflection(g){
    const {w,h,position}=g;
    if(w<8 || h<8)return;
    const vertical=h>w;
    const length=Math.min((vertical?h:w)*.44,30);
    const start=4+(vertical?h:w)*.18;
    const travel=(vertical?h:w)-length-8;
    const at=position===null?start:4+clamp(position,0,1)*travel;
    g.sheen.setFrame_(vertical?[1,at,1,length]:[at,1,length,1]);
    g.edge.setFrame_(vertical?[w-2,h-length-5,1,length*.65]:[w-length-5,h-2,length*.65,1]);
    g.sheen.setAlpha_(position===null ? .75 : 1);
  }
  function setGlow(g,position){
    if(!g || g.position===position)return;
    g.position=position;
    updateReflection(g);
  }
  let resizeDrag=null, gripLeft=null, gripRight=null;
  const offsets=[[0,0],[0,0]];
  const widthKeys=["tabWidth","chatWidth"];
  const lastWidths=widthKeys.map(key=>pref(key));
  const modeIndex=()=>wide()?1:0;
  const landscapeApp=sess=>!!sess && sess.nativeSize[0]>sess.nativeSize[1];
  const sideToolbar=sess=>wide() && !landscapeApp(sess);
  const widthIndex=sess=>modeIndex()*2+Number(landscapeApp(sess));
  const maximized=()=>expanded && !sideToolbar(sessions.get(focusedBid));
  const sideBar=36,barGap=5,sideBarHeight=244;
  const railY=()=>wide()?46:76;
  function layoutRange(sess,large){
    const [W,H]=screen;
    const ratio=sess && sess.nativeSize[0]>100 && sess.nativeSize[1]>100
      ? sess.nativeSize[1]/sess.nativeSize[0]:fixed[1]/fixed[0];
    const ratioIsWide=landscapeApp(sess);
    const savedWidth=sess?.layout.widths[widthIndex(sess)];
    if(sideToolbar(sess)){
      const insetT=8,insetB=20,cap=H-insetT-insetB;
      const marginLeft=edgeL+(leftSide?62:10),marginRight=edgeR+(leftSide?10:62);
      const room=W-marginLeft-marginRight-sideBar-barGap;
      const chat=!!sess?.layout.chat;
      const max=Math.floor(Math.min(room,Math.max(320,cap*1.12)));
      const min=Math.min(max,224);
      const fitWidth=Math.floor(Math.min(room,cap/ratio));
      const preferred=roundedSetting("chatWidth",320,240,420);
      const width=chat?Math.round(clamp(savedWidth??preferred,min,max)):fitWidth;
      const bodyH=chat?cap:Math.round(width*ratio);
      const height=Math.max(bodyH,sideBarHeight);
      const top=Math.round((H-height)/2);
      const w=width+sideBar+barGap,baseX=leftSide?marginLeft:W-marginRight-w;
      const startX=clamp(baseX+offsets[1][0],marginLeft,W-marginRight-w);
      return {w,h:height,width,bodyH,footer:0,vertical:true,chat,ratio,min,max,baseX,
        baseY:top,startX,top,insetT,insetB,marginLeft,marginRight};
    }
    const insetT=wide()?8:orientation===2?40:52,insetB=wide()?20:orientation===2?52:40;
    const avail=W-edgeL-edgeR,side=large?12:62;
    const marginLeft=edgeL+(leftSide?side:12);
    const marginRight=edgeR+(leftSide?12:side);
    const cap=H-insetT-insetB;
    const maxW=Math.max(1,W-marginLeft-marginRight);
    const maxContent=Math.min(maxW,(cap-barHeight)/ratio);
    const compact=maxContent<205;
    const footer=compact?64:barHeight;
    const max=Math.max(1,Math.min(maxW,(cap-footer)/ratio));
    const min=Math.min(max*.86,compact?Math.max(80,max*.63):Math.min(190,max*.69));
    const initial=Math.min(max,ratioIsWide?avail*.82:avail*roundedSetting("tabWidth",74,56,86)/100);
    const offset=offsets[modeIndex()];
    const width=Math.round(large?max:clamp(savedWidth??initial,min,max));
    const w=Math.min(maxW,Math.max(compact?148:204,width));
    const bodyH=Math.min(cap-footer,Math.round(width*ratio)),h=bodyH+footer;
    const baseX=marginLeft+(W-marginLeft-marginRight-w)*.5,baseY=(H-h)/2;
    const startX=clamp(baseX+(large?0:offset[0]),marginLeft,W-marginRight-w);
    const top=clamp(baseY+(large?0:offset[1]),insetT,H-insetB-h);
    return {w,h,width,bodyH,footer,compact,baseX,baseY,ratio,min,max,startX,top,marginLeft,marginRight,insetT,insetB};
  }
  function positionFor(sess){
    const f=layoutRange(sess,expanded),start=leftSide?-f.w:screen[0];
    return [Math.round(start+(f.startX-start)*travel),Math.round(f.top),f.w,f.h];
  }
  function moveTo(f,x,y){
    offsets[modeIndex()]=[
      clamp(x,f.marginLeft,screen[0]-f.marginRight-f.w)-f.baseX,
      clamp(y,f.insetT,screen[1]-f.insetB-f.h)-f.baseY
    ];
  }
  function titleDrag(g){
    if(!focusedBid||windowsStashed||railOpen||maximized()||covered||!enabled||resizeDrag)return;
    const st=Number(g.state()),sess=sessions.get(focusedBid);
    if(st===1){
      const [x,y]=pointOnScreen(g,tabName),[dx,dy]=g.translationInView_(tabName);
      const f=layoutRange(sess,false);
      dragTitle={x:x-dx,y:y-dy,frame:f,old:offsets[modeIndex()],session:sess,focusY:sess.focusY??1};tick();
    }
    if(!dragTitle)return;
    const [x,y]=pointOnScreen(g,tabName);
    const t=dragTitle;
    moveTo(t.frame,t.frame.startX+x-t.x,t.frame.top+y-t.y);
    setGlow(barGlass,t.frame.vertical?(y-t.frame.top)/t.frame.h:(x-t.frame.startX)/t.frame.w);
    if(t.frame.chat){
      const overflow=t.frame.width*t.frame.ratio-t.frame.bodyH;
      if(overflow>0)sess.focusY=clamp(t.focusY-(y-t.y)/Math.min(180,overflow),0,1);
    }
    if(st===4||st===5){offsets[modeIndex()]=t.old;sess.focusY=t.focusY;}
    if(t.frame.vertical)layoutSessionHostedContent(sess,t.frame.width,t.frame.bodyH);
    if(st>=3){dragTitle=null;setGlow(barGlass,null);if(st===3)tick(true);}
    layoutHandle(false);
  }
  function resizeCorner(g,side){
    const sess=sessions.get(focusedBid);
    if(!sess||covered||!enabled||windowsStashed||railOpen||dragTitle)return;
    const st=Number(g.state()),view=side<0?gripLeft:gripRight,i=modeIndex();
    if(st===1){
      const [x,y]=pointOnScreen(g,view),[dx,dy]=g.translationInView_(view);
      const index=widthIndex(sess);
      const {layout}=sess;
      resizeDrag={x:x-dx,y:y-dy,index,layout,old:layout.widths[index],offset:offsets[i],
        large:expanded,frame:layoutRange(sess,expanded),chat:layout.chat,side};
      if(sideToolbar(sess))layout.chat=true;
      else expanded=false;
      tick();
    }
    const d=resizeDrag;
    if(!d||d.side!==side)return;
    const [x,y]=pointOnScreen(g,view),f=d.frame;
    const direction=f.vertical?(leftSide?1:-1):side;
    const px=direction*(x-d.x),py=f.vertical?side*(y-d.y):(y-d.y)/f.ratio;
    const delta=Math.abs(px)>Math.abs(py)?px:py;
    const limits=layoutRange(sess,false);
    d.layout.widths[d.index]=clamp(f.width+delta,limits.min,limits.max);
    const next=layoutRange(sess,false);
    moveTo(next,f.startX+(direction<0?f.w-next.w:0),f.top);
    if(st===4||st===5){
      expanded=d.large;
      d.layout.chat=d.chat;
      d.layout.widths[d.index]=d.old;
      offsets[i]=d.offset;
    }
    if(st>=3){
      resizeDrag=null;
      d.layout.expanded=expanded;
      if(st===3)tick(true);
    }
    setGlow(barGlass,st>=3?null:(side>0?1:0));
    layoutSessionWindow(sess,false);
    layoutDock();
  }
  function makeGrip(side){
    const v=cls("UIView").alloc().initWithFrame_([0,0,30,44]);
    v.setBackgroundColor_(color("clearColor"));
    if(has(v,"setAccessibilityLabel:"))v.setAccessibilityLabel_(side<0?"Kéo góc trái để đổi cỡ":"Kéo góc phải để đổi cỡ");
    for(let j=0;j<2;j++){
      const mark=decoration(v,[side>0?5+j*5:6+j*2,22+j*5,16-5*j,2.5],tint(.90,.94,1,.77),1.25);
      mark.setTransform_([.707,-side*.707,side*.707,.707,0,0]);
    }
    const drag=cls("UIPanGestureRecognizer").alloc().initWithTarget_action_(makeTarget(g=>resizeCorner(g,side),dockTargets),TARGET_SEL);
    v.addGestureRecognizer_(drag);bar.addSubview_(v);
    return v;
  }
  function makeToolbar(){
    bar=cls("UIView").alloc().initWithFrame_([0,0,1,barHeight]);
    barGlass=glass(bar,14,.45);
    panelRoot.addSubview_(bar);
    function control(name,sign,action) {
      const b=actionButton(bar,name,()=>{
        if(!enabled||covered||locked()||windowsStashed||!focusedBid)return;
        action();
      },dockTargets);
      b.setTitle_forState_(sign,0);
      b.setTitleColor_forState_(color("whiteColor"),0);
      b.titleLabel().setFont_(cls("UIFont").systemFontOfSize_(19));
      return b;
    }
    buttons={
      star:control("Ghim hoặc bỏ ghim","☆",()=>{toggleFavorite(focusedBid);updateStar();tick();}),
      add:null,
      minimize:control("Thu gọn các tab","−",collapse),
      expand:control("Phóng to hoặc thu nhỏ","⤢",()=>{
        const sess=sessions.get(focusedBid);
        if(sideToolbar(sess)){sess.layout.chat=!sess.layout.chat;sess.focusY=1;}
        else sess.layout.expanded=expanded=!expanded;
        tick();layoutSessionWindow(sess,true);layoutDock();
      }),
      close:control("Đóng tab","×",closeTab)
    };
    buttons.close.setTitleColor_forState_(tint(1,.67,.71,1),0);
    buttons.expand.setTitleColor_forState_(tint(.89,.93,1,1),0);
    gripLeft=makeGrip(-1);gripRight=makeGrip(1);
    tabName=cls("UILabel").alloc().initWithFrame_([0,0,1,barHeight]);
    tabName.setText_(appNameFor(focusedBid));tabName.setTextAlignment_(1);
    tabName.setTextColor_(color("whiteColor"));
    tabName.setFont_(cls("UIFont").boldSystemFontOfSize_(12.5));
    tabName.setUserInteractionEnabled_(true);
    tabName.addGestureRecognizer_(cls("UIPanGestureRecognizer").alloc().initWithTarget_action_(makeTarget(titleDrag,dockTargets),TARGET_SEL));
    bar.addSubview_(tabName);
    tabImage=cls("UIImageView").alloc().initWithFrame_([0,0,18,18]);
    tabImage.setClipsToBounds_(true);tabImage.layer().setCornerRadius_(4);
    tabImage.setImage_(appIconFor(focusedBid));bar.addSubview_(tabImage);
    updateStar();
  }
  function updateStar(){
    const pinned=isFavorite(focusedBid);
    buttons.star.setTitle_forState_(pinned?"★":"☆",0);
    buttons.star.setTitleColor_forState_(pinned?accents():color("whiteColor"),0);
  }
  function layoutToolbar(f){
    if(!bar)return;
    const {w,footer,bodyH,compact}=f;
    if(f.vertical){
      const a=sideBar,grip=30,slot=36,mid=40;
      const height=2*grip+4*slot+mid;
      bar.setFrame_([leftSide?w-a:0,Math.floor((f.h-height)/2),a,height]);
      glassSize(barGlass,a,height);
      gripLeft.setFrame_([4,0,28,grip]);
      gripRight.setFrame_([4,height-grip,28,grip]);
      tabName.setFrame_([0,grip,a,mid]);
      tabName.setText_("⠿");
      tabImage.setHidden_(true);
      if(has(tabName,"setAccessibilityLabel:"))tabName.setAccessibilityLabel_(appNameFor(focusedBid)+" · Kéo ngang để di chuyển, kéo dọc để xem nội dung");
      [buttons.star,buttons.minimize,buttons.expand,buttons.close].forEach((b,i)=>{
        b.setFrame_([1,grip+mid+i*slot,a-2,slot]);
      });
      buttons.expand.titleLabel().setFont_(cls("UIFont").boldSystemFontOfSize_(11));
      buttons.expand.setTitle_forState_(f.chat?"FIT":"CHAT",0);
      if(has(buttons.expand,"setAccessibilityLabel:"))buttons.expand.setAccessibilityLabel_(f.chat?"Xem trọn app":"Về chế độ chat");
      return;
    }
    tabName.setText_(appNameFor(focusedBid));
    if(has(tabName,"setAccessibilityLabel:"))tabName.setAccessibilityLabel_("Kéo để di chuyển "+appNameFor(focusedBid));
    buttons.expand.titleLabel().setFont_(cls("UIFont").systemFontOfSize_(19));
    if(has(buttons.expand,"setAccessibilityLabel:"))buttons.expand.setAccessibilityLabel_("Phóng to hoặc thu nhỏ");
    bar.setFrame_([0,bodyH,w,footer]);
    glassSize(barGlass,w,footer);
    const a=compact?Math.floor((w-40)/4):clamp(Math.floor((w-100)/4),27,38);
    const y=compact?30:3,H=compact?32:36;
    buttons.star.setFrame_([compact?20:28,y,a,H]);
    [buttons.minimize,buttons.expand,buttons.close].forEach((b,i)=>{
      b.setFrame_([w-(compact?20:28)-(3-i)*a,y,a,H]);
    });
    buttons.expand.setTitle_forState_(expanded?"⤡":"⤢",0);
    const x=compact?30:28+a,mid=compact?w-60:w-56-4*a;
    const showIcon=mid>=82;
    tabImage.setHidden_(!showIcon);
    tabImage.setFrame_([x,compact?6:12,18,18]);
    tabName.setFrame_([x+(showIcon?21:0),0,Math.max(1,mid-(showIcon?21:0)),compact?30:footer]);
    const grip=compact?20:29;
    gripLeft.setFrame_([0,1,grip,footer-2]);
    gripRight.setFrame_([w-grip,1,grip,footer-2]);
  }
  function clearDock(){
    dragTitle=resizeDrag=null;
    if(buttons && buttons.add)buttons.add.removeFromSuperview();
    gripLeft=gripRight=barGlass=null;
    if(dockWin)dockWin.setHidden_(true);
    for(const b of dockButtons)b.removeFromSuperview();
    dockButtons=[];
    if(bar)bar.removeFromSuperview();
    bar=tabImage=tabName=buttons=null;
    clearTargetPool(dockTargets);
  }
  function layoutDock(){
    if(!dockWin)return;
    const [W,H]=screen;
    const slots=Math.min(Math.max(1,Math.floor((H-(wide()?92:148))/dockSlot)),tabIds.length);
    const h=slots*dockSlot,outer=h+43;
    box(dockWin,[leftSide?edgeL+4:W-edgeR-4-dockWidth,Math.round((H-outer)/2),dockWidth,outer]);
    dockRoot.setFrame_([0,0,dockWidth,outer]);
    glassSize(dockGlass,dockWidth,outer);
    dockScroll.setFrame_([2,3,dockWidth-4,h]);
    dockScroll.setContentSize_([dockWidth-4,tabIds.length*dockSlot]);
    dockScroll.setContentOffset_animated_([0,clamp(tabIds.indexOf(focusedBid)*dockSlot-(h-dockSlot)/2,0,tabIds.length*dockSlot-h)],false);
    if(buttons)buttons.add.setFrame_([4,h+5,dockWidth-8,34]);
    dockWin.setHidden_(!enabled||covered||!focusedBid||windowsStashed||maximized()||railOpen);
  }
  function makeDock(){
    const sc=handleWin.windowScene();
    if(!dockWin){
      dockWin=cls("UIWindow").alloc().initWithWindowScene_(sc);
      dockWin.setHidden_(true);dockWin.setWindowLevel_(1051);
      dockWin.setBackgroundColor_(color("clearColor"));
      const vc=cls("UIViewController").alloc().init();
      dockWin.setRootViewController_(vc);
      dockScroll=cls("UIScrollView").alloc().initWithFrame_([0,0,dockWidth-4,dockSlot]);
      dockScroll.setClipsToBounds_(true);
      dockRoot=vc.view();
      dockGlass=glass(dockRoot,16,.46);
      dockRoot.addSubview_(dockScroll);
      whenGone(dockWin,"setHidden:",1);
    }else if(!sc.isEqual_(dockWin.windowScene()))dockWin.setWindowScene_(sc);
    for(const b of dockButtons)b.removeFromSuperview();
    dockButtons=[];
    buttons.add=actionButton(dockRoot,"Thêm tab",()=>{
      if(!enabled||covered||locked()||windowsStashed||!focusedBid)return;
      tick();showRail(0,true);
    },dockTargets);
    buttons.add.setTitle_forState_("+",0);
    buttons.add.titleLabel().setFont_(cls("UIFont").systemFontOfSize_(25));
    buttons.add.setTitleColor_forState_(color("whiteColor"),0);
    buttons.add.setBackgroundColor_(tint(1,1,1,.14));
    buttons.add.layer().setCornerRadius_(12);
    tabIds.forEach((bid,i)=>{
      const active=bid===focusedBid;
      const name=appNameFor(bid);
      const b=actionButton(dockScroll,(active?"Đang xem ":"Mở tab ")+name,()=>{
        if(!enabled||covered||locked()||!tabIds.includes(bid)||windowsStashed||active)return;
        openFloatingWindow(bid);
      },dockTargets);
      b.setFrame_([0,i*dockSlot,dockWidth-4,dockSlot]);
      b.layer().setCornerRadius_(13);
      b.setBackgroundColor_(active?tint(1,1,1,.19):color("clearColor"));
      const img=appIconFor(bid);
      if(img){
        const v=cls("UIImageView").alloc().initWithFrame_([6,6,26,26]);
        v.setUserInteractionEnabled_(false);v.setClipsToBounds_(true);
        v.layer().setCornerRadius_(7);v.setImage_(img);b.addSubview_(v);
      }else b.setTitle_forState_((Array.from(name)[0]||"☆").toUpperCase(),0);
      dockButtons.push(b);
    });
    layoutDock();
  }
  let handleImage=null,handleBid="",panelDim=null,nubMark=null;
  function layoutHandle(animated) {
    if(!handleWin) return;
    const [W,H]=screen;
    const sess=sessions.get(focusedBid);
    const [x,y,w,h]=positionFor(sess);
    const showing=!!focusedBid && !windowsStashed;
    handleWin.setHidden_(!enabled||covered||showing);
    const off=isNubbed && !showing && !railOpen;
    const hit=off?24:slotWidth;
    const bx=leftSide?edgeL:W-edgeR-hit;
    const center=clamp(railY()+(H-2*railY())*handleYRatio,railY(),H-railY());

    const bid=focusedBid||history[history.length-1]||pinnedBid||(!covered && enabled && allFavorites()[0])||"";
    if(handleBid!==bid){
      handleBid=bid;
      const image=bid && canList(bid)?appIconFor(bid):null;
      handleImage.setImage_(image||null);
      handleGlyph.setHidden_(!!image);
      if(has(handleTouchBox,"setAccessibilityLabel:"))
        handleTouchBox.setAccessibilityLabel_(image?"Mado · "+appNameFor(bid):"Mado");
    }
    if(badge){
      badge.setAlpha_(1);badge.setText_(String(tabIds.length));
      badge.setHidden_(showing||off||!tabIds.length||railOpen);
      badge.setFrame_([leftSide?29:0,0,21,18]);
    }
    handleGlyph.setText_(leftSide===!!travel?"‹":"›");
    handleGlyph.setTextColor_(accents());
    if(handleGlass){
      const opacity=handleGlass.opacity;
      handleGlass.wash.setBackgroundColor_(pref("mint")?tint(.10,.26,.24,opacity):tint(.115,.135,.18,opacity));
    }
    const px=leftSide?-17:0;
    if(nubMark)nubMark.setHidden_(!off);
    handlePill.setHidden_(off);
    const ix=leftSide?30:14;
    animate(animated,()=>{
      handleBox=[Math.round(bx),Math.round(center-23),hit,46];
      box(handleWin,handleBox);
      handleTouchBox.setFrame_([0,0,hit,46]);
      if(nubMark)nubMark.setFrame_([leftSide?1:hit-10,2,9,42]);
      handlePill.setFrame_([px,6,slotWidth+17,34]);
      handlePill.layer().setCornerRadius_(17);
      handlePill.setAlpha_(railOpen?0:1);
      handleGlyph.setFrame_([ix,0,22,32]);
      handleImage.setFrame_([ix,6,22,22]);
      if(sess && panelWin)box(panelWin,[x,y,w,h]);
      if(panelDim) panelDim.setAlpha_(.13*travel);
    });
  }
  function scheduleAutoNub() {
    const serial=++nubTurn;
    if(isNubbed)return;
    const delay=roundedSetting("autoNubSec",5,0,30);
    if(!delay || railOpen || travel>0 || !enabled || covered) return;
    after(delay,()=>{
      if(serial!==nubTurn || !enabled || covered || railOpen || travel || pan) return;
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
      panelDim.setHidden_(true);
      panelDim.setUserInteractionEnabled_(true);
      const dimVC=cls("UIViewController").alloc().init();
      panelDim.setRootViewController_(dimVC);
      dimVC.view().setBackgroundColor_(color("clearColor"));
      const outside=cls("UITapGestureRecognizer").alloc().initWithTarget_action_(makeTarget(()=>{
        if(enabled && !covered && !locked() && focusedBid && !windowsStashed && !railOpen)collapse();
      }),TARGET_SEL);
      panelDim.addGestureRecognizer_(outside);
      panelDim.setAlpha_(0);
      whenGone(panelDim,"setHidden:",1);
    } else if(!sc.isEqual_(panelDim.windowScene())) panelDim.setWindowScene_(sc);
    box(panelDim,[0,0,...screen]);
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
    panelWin.setBackgroundColor_(color("clearColor"));
    panelVC=cls("UIViewController").alloc().init();
    panelWin.setRootViewController_(panelVC);
    panelRoot=panelVC.view();
    panelRoot.setBackgroundColor_(color("clearColor"));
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
    const f=layoutRange(sess,expanded);
    panelRoot.setFrame_([0,0,f.w,f.h]);
    layoutToolbar(f);
    const bodyX=f.vertical?(leftSide?0:sideBar+barGap):Math.round((f.w-f.width)/2);
    sess.bodyView.setFrame_([bodyX,f.vertical?Math.floor((f.h-f.bodyH)/2):0,f.width,f.bodyH]);
    layoutSessionHostedContent(sess,f.width,f.bodyH);
    if(sess.statusLabel)layoutStatus(sess);
    layoutHandle(animated);
  }
  function createFloatingSession(bid) {
    let layout=tabLayouts.get(bid);
    if(!layout){
      layout={chat:false,expanded:false,widths:[null,null,null,null]};
      tabLayouts.set(bid,layout);
    }
    const sess={bid,layout,supportedOrientations:supportedAppOrientations(bid),landscapeGame:wantsLandscapeGame(bid),
      landscapeDirection:0,originalRotationEvents:null,landscapeRetries:3,lastLandscapeCorrection:0,
      sceneId:"",scene:null,leaseActive:false,origSettings:null,initialGeometryChanged:false,
      container:null,presCtx:null,fallbackHM:null,nativeSize:fixed.slice(),assertion:null,
      mountedSig:"",mountedCount:0,layerGeometry:"",probeId:0,targets:[]};
    sess.nativeSize=hostedGeometry(sess,null).size;
    const [,,w,h]=positionFor(sess);
    const bodyView=cls("UIView").alloc().initWithFrame_([0,0,w,h]);
    bodyView.setClipsToBounds_(true);
    bodyView.layer().setCornerRadius_(17);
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
    retryBtn.setFrame_([4,0,Math.min(w-8,156),34]);
    retryBtn.setBackgroundColor_(color("systemBlueColor"));
    retryBtn.setTitleColor_forState_(color("whiteColor"), 0);
    retryBtn.titleLabel().setFont_(cls("UIFont").boldSystemFontOfSize_(12.5));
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
    pendingLayerRefresh.delete(sess);
    focusedBid="";
    travel=0;
    windowsStashed=false;
    syncPanelVisibility();
    clearDock();
    clearTargetPool(sess.targets);
    sess.bodyView.removeFromSuperview();
    safe("release",()=>releaseSessionLease(sess,!!takeover));
    layoutHandle(false);
    if(railOpen) showRail();
    scheduleAutoNub();
  }
  function closeAllFloatingWindows(){
    pan=null;
    ++pendingLaunch;
    ++motion;
    closeRail();
    tabIds.length=history.length=0;
    tabLayouts.clear();
    expanded=false;offsets[0]=[0,0];offsets[1]=[0,0];
    if(focusedBid) closeFloatingWindow(focusedBid,false);
    else clearDock();
  }
  function collapse() {
    ++pendingLaunch;
    closeRail();
    const sess=sessions.get(focusedBid);
    if(!sess) return;
    tick(true);
    const token=++motion;
    if(dockWin)dockWin.setHidden_(true);
    travel=0;
    windowsStashed=true;
    panelWin.setUserInteractionEnabled_(false);
    if(panelDim)panelDim.setHidden_(true);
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
    if(frontmostBundleID()===bid){
      if(!retry && dismissFrontmostToHomeScreen()){
        after(.48,()=>{if(generation===pendingLaunch)openFloatingWindow(bid,true);});
      } else showRail();
      return;
    }
    if(!ensureHandleWindow() || !ensurePanelWindow()) return;
    const switching=!!focusedBid&&!windowsStashed;
    if(focusedBid && (focusedBid!==bid || windowsStashed)) closeFloatingWindow(focusedBid,false);
    rememberTab(bid);
    tick(true);
    ++motion; ++nubTurn;
    windowsStashed=false;
    isNubbed=false;
    let sess=sessions.get(bid);
    if(!sess) {
      expanded=tabLayouts.get(bid)?.expanded ?? false;
      sess=createFloatingSession(bid);
      sessions.set(bid,sess);
      focusedBid=bid;
      pinnedBid=bid;
      saveState();
      travel=switching?1:0;
      makeToolbar();makeDock();
      layoutSessionWindow(sess,false);
    }
    syncPanelVisibility();
    layoutDock();
    travel=1;
    layoutHandle(true);
    if(!sess.leaseActive && !sess.loading){
      sess.loading=true;
      safe("Mado",()=>activateSessionScene(sess));
    }
  }
  // A finger can stay on the original handle for the whole gesture.
  // Track it in screen coordinates even as the handle or the panel moves.
  const step=34,railWidth=42,railHitWidth=48;
  const pageHeader=52,pageFooter=33,rocketSize=60;
  const ink=()=>cls("UIColor").colorWithWhite_alpha_(.105,1);
  let railScene=null, railBar=null, railRows=[], railSide=false, railTop=0;
  let railGlass=null,lens=null;
  let selection=-1, armed=false, tracking=null, rocket=null;
  let railPage=0,addingTab=false,prevPage=null,nextPage=null,pageInfo=null;
  let pageCount=0;
  let catalog=null;
  function pageCapacity(){
    const limit=Math.floor((screen[1]-pageHeader-pageFooter-24)/step);
    return Math.max(1,Math.min(roundedSetting("railCount",6,3,8),limit));
  }
  function railList(page,adding,previous) {
    const front=frontmostBundleID();
    const count=pageCapacity();
    // Keep one ordered list while paging. Check visibility again for each page.
    let visible=previous;
    if(!visible){
      const first=[...allFavorites(),pinnedBid,...recentBundleIDs()];
      const ids=[...new Set([...first,...allInstalledBundleIDs()])].filter(id=>id && id!==front && canList(id));
      const opened=new Set(tabIds);
      visible=adding?[...ids.filter(id=>!opened.has(id)),...ids.filter(id=>opened.has(id))]:ids;
    }
    while(visible.length){
      pageCount=Math.ceil(visible.length/count);
      railPage=clamp(page,0,pageCount-1);
      addingTab=adding;
      const part=visible.slice(railPage*count,(railPage+1)*count);
      const unavailable=part.filter(id=>id===front || !canList(id));
      if(!unavailable.length){catalog=visible;return part;}
      visible=visible.filter(id=>!unavailable.includes(id));
    }
    pageCount=0;
    return [];
  }
  function pageButtons(){
    if(pageCount<2)return;
    function arrow(delta,label,sign){
      const b=actionButton(railScene,label,()=>{
        if(!railOpen)return;
        tick();
        showRail((railPage+delta+pageCount)%pageCount,addingTab,catalog);
      });
      b.setTitle_forState_(sign,0);
      b.setTitleColor_forState_(color("whiteColor"),0);
      b.titleLabel().setFont_(cls("UIFont").systemFontOfSize_(18));
      return b;
    }
    prevPage=arrow(-1,"Trang ứng dụng trước","⌃");
    nextPage=arrow(1,"Trang ứng dụng sau","⌄");
    pageInfo=cls("UILabel").alloc().initWithFrame_([0,0,railWidth,18]);
    pageInfo.setText_((railPage+1)+"/"+pageCount);
    pageInfo.setTextColor_(tint(1,1,1,.88));
    pageInfo.setFont_(cls("UIFont").boldSystemFontOfSize_(10));
    pageInfo.setTextAlignment_(1);
    pageInfo.setUserInteractionEnabled_(false);
    railScene.addSubview_(pageInfo);
  }
  function closeRail() {
    tracking=null;
    if(!railOpen) return;
    setGlow(handleGlass,null);
    railOpen=false;
    railWin.setHidden_(true);
    clearTargetPool(railTargets);
    for(const v of toArray(railScene.subviews())) v.removeFromSuperview();
    catalog=null;railIds=[];railRows=[];selection=-1;armed=false;
    railRoot=railBar=railGlass=lens=rocket=prevPage=nextPage=pageInfo=null;
    layoutDock();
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
    forgetTab(bid);
    if(focusedBid)closeFloatingWindow(focusedBid,focusedBid===bid);
    tick(true);
    pinnedBid=bid;saveState();layoutHandle(false);
    safe("Mado launch",()=>application.launchApplicationWithIdentifier_suspended_(bid,false));
  }
  function placeRail(slide) {
    if(!railOpen) return;
    const [W,H]=screen, [,hy,,hh]=handleBox;
    const height=railIds.length*step;
    railSide=leftSide;
    const above=prevPage?pageHeader:5,below=prevPage?pageFooter:5;
    railTop=clamp(Math.round(addingTab?(H-height)/2:hy+hh/2-step/2),
      above+12,H-height-below-12);
    const x=railSide?edgeL:W-edgeR-railHitWidth;
    const railX=x+(railHitWidth-railWidth)/2;
    box(railWin,[0,0,W,H]);
    railScene.setFrame_([0,0,W,H]);
    railBar.setFrame_([railX,railTop-above,railWidth,height+above+below]);
    glassSize(railGlass,railWidth,height+above+below);
    if(prevPage){
      prevPage.setFrame_([x,railTop-34,railHitWidth,32]);
      nextPage.setFrame_([x,railTop+height,railHitWidth,32]);
      pageInfo.setFrame_([railX,railTop-50,railWidth,18]);
    }
    railRoot.setFrame_([x,railTop,railHitWidth,height]);
    if(slide){
      railScene.setAlpha_(0);
      railWin.setHidden_(false);
      animate(true,()=>railScene.setAlpha_(1),.16);
    }
  }
  function pointOnScreen(g,view) {
    const coords=handleWin.windowScene().screen().fixedCoordinateSpace();
    return fromFixed(view.convertPoint_toCoordinateSpace_(g.locationInView_(view),coords));
  }
  function highlight(index,over=false,initial=false) {
    if(!railOpen || (!initial && index===selection && over===armed))return;
    const previous=selection;
    if(index>=0 && (index!==selection || over!==armed))tick();
    selection=index;
    armed=over;
    if(index!==previous){
      for(const row of [previous,index]){
        if(row<0)continue;
        const size=row===index?27:22;
        railRows[row].icon.setFrame_([(railHitWidth-size)/2,(step-size)/2,size,size]);
      }
      if(index>=0)lens.setFrame_([6,index*step+1,railHitWidth-12,step-2]);
    }
    lens.setHidden_(index<0);
    rocket.setBackgroundColor_(tint(1,1,1,over ? .34 : .12));
  }
  function startTracking(x,y,source) {
    if(!railOpen) return;
    tracking={x,y,anchor:x,source,moved:source==="rail",index:-1,dragged:-1};
    if(source==="rail") trackPoint(x,y);
  }
  function trackPoint(x,y) {
    const t=tracking;
    if(!t || !railOpen) return;
    const [W,H]=screen;
    const d=railSide?x-edgeL:W-edgeR-x;
    const row=Math.floor((y-railTop)/step);
    if(Math.abs(x-t.x)>=9 || Math.abs(y-t.y)>=9) t.moved=true;
    // Preserve the last selected icon while dragging it toward the rocket.
    const over=Math.hypot(x-W/2,y-H/2)<=rocketSize/2;
    // Keep the anchor across small moves so a slow drag can cross the threshold.
    const inward=(x-t.anchor)*(railSide?1:-1);
    if(inward<0 || (t.dragged>=0 && inward<10) ||
       (d<=railHitWidth && Math.abs(x-t.lastX)<2 && Math.abs(y-t.lastY)>4)){
      t.dragged=-1;t.anchor=x;
    }
    else if(inward>18 && t.dragged<0 && t.index>=0) t.dragged=t.index;
    t.lastX=x;t.lastY=y;
    if(over && t.index>=0 && (t.moved||t.source==="hold")) {
      t.moved=true;
      highlight(t.dragged>=0?t.dragged:t.index,true);
    } else if(d<=railHitWidth+8 && d>=-5 && row>=0 && row<railIds.length) {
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
  function actionButton(host,label,action,pool=railTargets) {
    const b=cls("UIButton").buttonWithType_(0);
    b.setClipsToBounds_(false);
    if(has(b,"setAccessibilityLabel:"))b.setAccessibilityLabel_(label);
    b.addTarget_action_forControlEvents_(makeTarget(action,pool),TARGET_SEL,64);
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
    const box=decoration(host,[(w-rocketSize)/2,(h-rocketSize)/2,rocketSize,rocketSize],tint(1,1,1,.12),rocketSize/2);
    const body=decoration(box,[(rocketSize-26)/2,(rocketSize-26)/2,26,26],color("clearColor"));
    decoration(body,[3,13,20,9],white,4);
    decoration(body,[7,0,12,22],white,6);
    decoration(body,[10,6,6,6],ink(),3);
    decoration(body,[11,23,4,5],white,2);
    body.setTransform_([.707,.707,-.707,.707,0,0]);
    return box;
  }
  function showRail(page=0,adding=false,previous=null) {
    if(!enabled || covered || locked() || !ensureHandleWindow()) return;
    ++pendingLaunch;
    closeRail();
    isNubbed=false;
    ++nubTurn;
    layoutHandle(false);
    railIds=railList(page,adding,previous);
    if(!railIds.length){scheduleAutoNub();return;}
    const sc=handleWin.windowScene();
    if(!railWin) {
      railWin=cls("UIWindow").alloc().initWithWindowScene_(sc);
      railWin.setWindowLevel_(1054);
      railWin.setHidden_(true);
      railWin.setBackgroundColor_(color("clearColor"));
      const root=cls("UIViewController").alloc().init();
      railWin.setRootViewController_(root);
      railScene=root.view();
      railScene.setBackgroundColor_(tint(.04,.045,.07,.21));
      whenGone(railWin,"setHidden:",1);
    } else if(!sc.isEqual_(railWin.windowScene())) railWin.setWindowScene_(sc);
    railOpen=true;
    const [W,H]=screen;
    actionButton(railScene,"Đóng dải ứng dụng",closeRail).setFrame_([0,0,W,H]);
    rocket=makeRocket(railScene);
    railBar=decoration(railScene,[0,0,0,0],color("clearColor"));
    railGlass=glass(railBar,17,.44);
    pageButtons();layoutDock();
    railRoot=cls("UIView").alloc().initWithFrame_([0,0,railHitWidth,step*railIds.length]);
    railScene.addSubview_(railRoot);
    lens=decoration(railRoot,[0,0,0,0],tint(1,1,1,.21),12);
    for(const bid of railIds){
      const name=appNameFor(bid);
      const button=actionButton(railRoot,name,()=>chooseApp(bid,false));
      button.setFrame_([0,railRows.length*step,railHitWidth,step]);
      const image=appIconFor(bid);
      const icon=cls(image?"UIImageView":"UILabel").alloc().initWithFrame_([(railHitWidth-22)/2,(step-22)/2,22,22]);
      icon.layer().setCornerRadius_(6);
      icon.setUserInteractionEnabled_(false);icon.setClipsToBounds_(true);
      if(image)icon.setImage_(image);
      else {
        icon.setText_((Array.from(name)[0]||"☆").toUpperCase());
        icon.setTextAlignment_(1);icon.setTextColor_(accents());
        icon.setFont_(cls("UIFont").boldSystemFontOfSize_(14));
      }
      button.addSubview_(icon);
      railRows.push({icon});
    }
    const scrub=cls("UIPanGestureRecognizer").alloc().initWithTarget_action_(makeTarget(slideOnRail,railTargets),TARGET_SEL);
    railRoot.addGestureRecognizer_(scrub);
    placeRail(true);
    highlight(-1,false,true);
    layoutHandle(false);
  }
  function handleTap() {
    if(!enabled || covered || locked()) return;
    isNubbed=false;
    if(railOpen) return closeRail();
    if(focusedBid && !windowsStashed) return collapse();
    const recent=latestTab();
    if(recent)return openFloatingWindow(recent);
    showRail();
  }
  function handleHold(g){
    const st=Number(g.state());
    if(st===4||st===5){
      if(tracking?.source==="hold")endTracking(true);
      return;
    }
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
    if(!enabled || covered || !handleWin || (focusedBid&&!windowsStashed))return;
    if(st===1){
      if(locked()) return;
      pan={axis:"",ratio:handleYRatio,nub:isNubbed};
      ++nubTurn;
    }
    if(!pan) return;
    const cancelled=st===4 || st===5;
    if(cancelled && pan.picking){pan=null;setGlow(handleGlass,null);return endTracking(true);}
    const [px,py]=pointOnScreen(g,handleTouchBox);
    if(st===1){
      const d=g.translationInView_(handleTouchBox);
      pan.x=px-d[0];pan.y=py-d[1];
    }
    setGlow(handleGlass,st>=3?null:.5+(px-pan.x)/100);
    const dx=(px-pan.x)*(leftSide?1:-1),dy=py-pan.y;
    const threshold=roundedSetting("pull",24,12,60);
    if(!pan.axis && Math.max(Math.abs(dx),Math.abs(dy))>6){
      pan.axis=Math.abs(dy)>Math.abs(dx)?"y":"x";
      if(!cancelled)tick();
    }
    if(!cancelled && pan.axis==="x" && dx>=threshold && !pan.picking){
      showRail();
      if(!pan || !railOpen){pan=null;return;}
      pan.picking=true;
      startTracking(px,py,"pull");
    }
    if(pan.picking) {
      trackPoint(px,py);
      if(st===3){pan=null;endTracking(false);}
      return;
    }
    if(pan.axis==="y"){
      handleYRatio=cancelled?pan.ratio:clamp(pan.ratio+dy/(screen[1]-2*railY()),0,1);
      isNubbed=cancelled?pan.nub:false;layoutHandle(false);
    }else if(pan.axis==="x" && !pan.nub){
      const travelOut=clamp(-dx/16,0,1);
      handlePill.setAlpha_(1-.68*travelOut);
      if(badge)badge.setAlpha_(1-travelOut);
    }
    if(st!==3 && !cancelled) return;
    const finished=pan;
    pan=null;
    if(!cancelled && finished.axis==="x" && dx<=-10){
      isNubbed=true;layoutHandle(true);tick(true);return;
    }
    travel=focusedBid && !windowsStashed?1:0;
    layoutHandle(true);
    if(!cancelled && finished.axis==="y"){saveState();tick(true);}
    scheduleAutoNub();
  }
  function ensureHandleWindow() {
    if(!enabled || covered || locked()) return false;
    const sc=updateScreenMetrics();
    if(!sc) return false;
    if(handleWin){
      if(!sc.isEqual_(handleWin.windowScene())) handleWin.setWindowScene_(sc);
      handleWin.setHidden_(!!focusedBid&&!windowsStashed);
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
    handleGlass=glass(handlePill,17,.52);glassSize(handleGlass,67,34);
    handlePill.setUserInteractionEnabled_(false);
    handleTouchBox.addSubview_(handlePill);
    nubMark=decoration(handleTouchBox,[0,0,9,42],tint(.045,.09,.16,.82),4.5);
    decoration(nubMark,[3,5,3,32],tint(.78,.85,.95,.9),1.5);
    decoration(nubMark,[3,6,3,11],tint(.96,.98,1,.9),1.5);
    handleGlyph=cls("UILabel").alloc().initWithFrame_([0,0,27,62]);
    handleGlyph.setTextAlignment_(1);
    handleGlyph.setFont_(cls("UIFont").boldSystemFontOfSize_(26));
    handlePill.addSubview_(handleGlyph);
    handleImage=cls("UIImageView").alloc().initWithFrame_([14,6,22,22]);
    handleImage.setUserInteractionEnabled_(false);
    handleImage.setClipsToBounds_(true);
    handleImage.layer().setCornerRadius_(5);
    handlePill.addSubview_(handleImage);
    badge=cls("UILabel").alloc().initWithFrame_([0,0,21,18]);
    badge.setBackgroundColor_(color("systemBlueColor"));
    badge.setTextColor_(color("whiteColor"));badge.setTextAlignment_(1);
    badge.setFont_(cls("UIFont").boldSystemFontOfSize_(10));
    badge.setClipsToBounds_(true);badge.layer().setCornerRadius_(9);
    handleTouchBox.addSubview_(badge);
    const tap=cls("UITapGestureRecognizer").alloc().initWithTarget_action_(makeTarget(handleTap),TARGET_SEL);
    const hold=cls("UILongPressGestureRecognizer").alloc().initWithTarget_action_(makeTarget(handleHold),TARGET_SEL);
    hold.setMinimumPressDuration_(.22);
    const drag=cls("UIPanGestureRecognizer").alloc().initWithTarget_action_(makeTarget(handleDrag),TARGET_SEL);
    tap.requireGestureRecognizerToFail_(hold);
    tap.requireGestureRecognizerToFail_(drag);
    for(const g of [tap,hold,drag])handleTouchBox.addGestureRecognizer_(g);
    layoutHandle(false);
    handleWin.setHidden_(!!focusedBid&&!windowsStashed);
    scheduleAutoNub();
    return true;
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
    item.setLocalizedTitle_(tabIds.includes(bid) ? "Hiện lại trong Mado" : "Mở trong Mado");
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
      if (!enabled || covered || windowsStashed || sessions.size === 0) return;
      const sc = has(self, "scene") ? safe("lmSc", () => self.scene()) : null;
      const sess = sc ? findSessionForScene(sc) : null;
      if (!sess || pendingLayerRefresh.has(sess)) return;
      const probe = sess.probeId;
      pendingLayerRefresh.add(sess);
      after(0.03, () => {
        pendingLayerRefresh.delete(sess);
        if (!enabled || covered || windowsStashed || sessions.get(sess.bid)!==sess ||
            sess.probeId!==probe || !sess.leaseActive || !sess.container) return;
        rebuildSessionLayers(sess, "FBSceneLayerManager._setLayers:", false);
      });
    });
  }

  if (cls("SBKeyboardFocusCoordinator") && cls("SBKeyboardFocusCoordinator").instancesRespondToSelector_("shouldAllowInteractionTrackingKeyboardFocusUpdateForWindow:")) {
    hook("SBKeyboardFocusCoordinator", "shouldAllowInteractionTrackingKeyboardFocusUpdateForWindow:", (self, orig, w) => {
      if (enabled && sessions.size > 0 && !windowsStashed && w && has(w, "tag")) {
        const t = Number(w.tag());
        if (t === PANEL_TAG || t === HANDLE_TAG) return false;
      }
      return orig();
    });
  }

  // Refresh only the overlay geometry. Opening or closing tabs is not part of rotation.
  every(.33,()=>{
    if(enabled && !covered && handleWin && !locked())updateScreenMetrics();
  });

  // Hide the panel and picker when the device locks.
  every(1.0, () => {
    if (!enabled) return;
    const wasCovered=covered;
    covered=locked();
    if(covered){
      if(!wasCovered){
        pendingLaunch++;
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
    const front = frontmostBundleID();
    for(const id of tabIds.slice())if(id!==focusedBid && (id===front || !canList(id))){
      forgetTab(id);
      if(focusedBid){clearDock();makeToolbar();makeDock();layoutSessionWindow(sessions.get(focusedBid),false);}
      else layoutHandle(false);
    }
    if(sessions.size===0)return;

    for (const [bid, sess] of Array.from(sessions.entries())) {
      if (!canList(bid)) {forgetTab(bid);closeFloatingWindow(bid,false);continue;}
      if (front && front === bid) {
        forgetTab(bid);closeFloatingWindow(bid, true);
        continue;
      }
      if (sess.leaseActive && sess.scene) {
        acquireSessionAssertion(sess);
        const st = has(sess.scene, "settings") ? safe("hbSt", () => sess.scene.settings()) : null;
        const isFG = st && has(st, "isForeground") ? !!safe("hbFG", () => st.isForeground(), true) : true;
        const geometry=hostedGeometry(sess,sess.scene,st);
        if(!windowsStashed && geometry.lockLandscape)keepGameLandscape(sess,st,geometry,!isFG);
        if(!isFG && !geometry.lockLandscape)mutateSceneSettings(sess.scene, mut => configureHostedPhoneSettings(mut,geometry));
        const [w,h]=geometry.size;
        if (!windowsStashed && (geometry.layerGeometry!==sess.layerGeometry ||
            w!==sess.nativeSize[0] || h!==sess.nativeSize[1])){
          safe("hosted orientation update",()=>rebuildSessionLayers(sess,"geometry",false,geometry));
        }
      }
    }
  });

  onPrefs(()=>{
    leftSide=!!pref("left");
    cancelGestures(modeIndex());
    widthKeys.forEach((key,i)=>{
      const value=pref(key);
      if(value!==lastWidths[i]){
        lastWidths[i]=value;
        for(const layout of tabLayouts.values())layout.widths[i===0?0:2]=null;
      }
    });
    if(!enabled || covered || locked())return;
    updateScreenMetrics();
    isNubbed=false;
    travel=focusedBid&&!windowsStashed?1:0;
    if(focusedBid)layoutSessionWindow(sessions.get(focusedBid),true);
    else layoutHandle(true);
    layoutDock();
    if(railOpen)showRail(railPage,addingTab);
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
      log("Mado 3.5.2 ready · iOS "+sysMajor);
    }
  });
})();
