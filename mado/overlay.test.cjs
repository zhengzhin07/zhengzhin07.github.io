// Run with node overlay.test.cjs. Exercise the real overlay with synthetic
// UIKit views. No device processes, running apps, or network are involved.
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const source = fs.readFileSync(__dirname + '/tweak.js','utf8');
const noop = () => {};
function bridge(methods){
  const object={
    respondsToSelector_:selector=>selector in methods,
    call:selector=>methods[selector]()
  };
  for(const [name,fn] of Object.entries(methods))object[name.replaceAll(':','_')]=fn;
  return object;
}

function fakeScene(clientDirection,settingsDirection,frame) {
  return bridge({
    clientSettings:()=>bridge({interfaceOrientation:()=>clientDirection}),
    settings:()=>bridge({interfaceOrientation:()=>settingsDirection,frame:()=>frame})
  });
}

function view(){
  const obj={gestures:[], children:[], respondsToSelector_:()=>false,
    isEqual_:()=>true,layer:()=>proxy,titleLabel:()=>proxy,
    view:()=>obj.root??=view(),setTag_:v=>obj.tag=v,
    initWithTarget_action_(t){obj.target=t;return proxy;},
    addTarget_action_forControlEvents_:t=>obj.target=t,
    addGestureRecognizer_:g=>obj.gestures.push(g),
    addSubview_:v=>obj.children.push(v),subviews:()=>obj.children,
    setHidden_:v=>obj.hidden=v,setFrame_:v=>obj.frame=v,setCenter_:v=>obj.center=v,
    setTransform_:v=>obj.transform=v,bounds:()=>[0,0,...obj.frame.slice(2)],
    setTitle_forState_:v=>obj.title=v
  };
  const proxy=new Proxy(obj,{get(o,k){
    if(k in o)return o[k];
    if(k==='initWithFrame_')return f=>{o.frame=f;return proxy;};
    if(k.startsWith('init'))return ()=>proxy;
    if(k.startsWith('set'))return noop;
    return ()=>view();
  }});return proxy;
}
function simulate(left=false, material=null, declarations={}, options={}){
  const timers=[],prefs={left,clickSound:false,haptics:false,landscapeApps:options.landscapeApps};
  let onChange;
  const materialCalls=[];
  function effect(name){
    return {
      respondsToSelector_:selector=>selector==='effectWithStyle:',
      effectWithStyle_(){
        materialCalls.push(name);
        if(name==='glass'&&material==='blur')throw new Error('Unavailable glass effect');
        return {name};
      }
    };
  }
  const context={
    device:{system:'26',width:393,height:852},pref:k=>prefs[k],
    log:noop,hook:noop,onSwitch:noop,onPrefs:cb=>onChange=cb,every:noop,whenGone:noop,
    after:(delay,cb)=>timers.push({delay,cb}),
    cls(name){
      if(options.classes && name in options.classes)return options.classes[name];
      if(name==='LSApplicationProxy')return bridge({
        'applicationProxyForIdentifier:':bid=>bridge({bundleURL:()=>bid})
      });
      if(name==='NSBundle')return bridge({
        'bundleWithURL:':bid=>bridge({
          'objectForInfoDictionaryKey:':key=>key==='UISupportedInterfaceOrientations'?declarations[bid]:null
        })
      });
      if(name==='UIGlassEffect')return material?effect('glass'):null;
      if(name==='UIBlurEffect')return material?effect('blur'):null;
      if(name==='UIVisualEffectView')return material?view():null;
      if(name==='CAGradientLayer')throw new Error('Glass must not use Core Animation color arrays');
      if(['FBSceneLayerManager','SBKeyboardFocusCoordinator','SBHIconViewApplicationShortcutsContextMenuProvider'].includes(name))return null;
      return view();
    },
    sc:view(),appNames:options.names??{}
  };
  vm.runInNewContext(source.replace('  loadState();',`
    leftSide=!!pref('left');
    updateScreenMetrics=()=>sc; locked=()=>false; frontmostBundleID=()=>'';
    canList=()=>true;appNameFor=id=>appNames[id]??id;appIconFor=()=>null;
    allInstalledBundleIDs=()=>Array.from({length:12},(_,i)=>'App'+i);
    recentBundleIDs=allFavorites=()=>[];
    pointOnScreen=g=>g.xy;
    activateSessionScene=sess=>{sess.container=cls('UIView');layoutSessionWindow(sess,false);};
    ensureHandleWindow();
    globalThis.api={
      open:openFloatingWindow,collapse,handleTap,handleDrag,showRail,closeRail,closeTab,
      rotate(w,h){
        const previous=modeIndex();
        screen=[w,h];fixed=[Math.min(w,h),Math.max(w,h)];
        edgeL=w>h?48:0;reflow(sc,previous);
      },
      tap(control){handlers.get(control.target.tag)();},
      state(){
        const sess=sessions.get(focusedBid);
        return {sess,focusedBid,handleWin,nubMark,badge,bar,buttons,tabIds,dockWin,panelWin,
          panelDim,railWin,railBar,railRows,prevPage,nextPage,tabName};
      },
      titleDrag,resizeCorner,supportedAppOrientations,hostedGeometry,configureHostedPhoneSettings,
      wantsLandscapeGame,keepGameLandscape,releaseSessionLease,
      bootGame(sess){
        pidForBundleId=()=>101;
        return createCanonicalSceneIfPossible(sess);
      },
      changeScene(scene){
        const sess=sessions.get(focusedBid);
        sess.scene=scene;sess.leaseActive=true;
        rebuildSessionLayers(sess,"test",false);
      },
    };
  `),context);
  return {...context.api,materialCalls,changeWidth(n){prefs.chatWidth=n;onChange();},
    fire(delay){for(const item of timers.splice(0))if(item.delay===delay)item.cb();}};
}
const gesture=(state,x,y,dx=0,dy=0)=>({state:()=>state,xy:[x,y],translationInView_:()=>[dx,dy]});
for(const left of [false,true]){
  const side=left?'left':'right';
  test(side+' • portrait tab opens fitted and can opt into CHAT',()=>{
    const a=simulate(left);
    a.open('A');a.rotate(852,393);
    const {sess,buttons,bar,panelWin,dockWin}=a.state();
    const body=sess.bodyView,canvas=sess.container;
    assert.equal(body.frame[2],168);
    assert.equal(body.frame[3],364);
    assert.equal(bar.frame[2],36);
    assert.equal(bar.frame[3],244);
    assert.equal(body.frame[0],left?0:41);
    assert.equal(panelWin.frame[2],209);
    assert.equal(dockWin.hidden,false);
    assert.equal(buttons.expand.title,'CHAT');
    assert.ok(canvas.transform[0]*852<=364);
    a.tap(buttons.expand);
    assert.equal(buttons.expand.title,'FIT');
    assert.equal(body.frame[2],320);
    assert.equal(body.frame[3],365);
    assert.equal(canvas.transform[0],canvas.transform[3]);
    assert.equal(canvas.center[1]+canvas.transform[0]*852/2,365);
    a.titleDrag(gesture(1,200,70));a.titleDrag(gesture(3,200,265));
    assert.equal(canvas.center[1]-canvas.transform[0]*852/2,0);
    a.resizeCorner(gesture(1,300,80),1);
    a.resizeCorner(gesture(3,left?334:266,80),1);
    assert.equal(body.frame[2],354);
    a.changeWidth(280);assert.equal(body.frame[2],280);
  });
  test(side+' • outside tap stashes both tabs, outward drag hides badge and tap restores latest',()=>{
    const a=simulate(left);
    a.open('A');a.open('B');
    const {handleWin,panelDim,tabIds,badge,nubMark}=a.state();
    assert.equal(handleWin.hidden,true);
    assert.equal(panelDim.hidden,false);
    a.tap(panelDim.gestures[0]);a.fire(.25);
    assert.equal(panelDim.hidden,true);
    assert.equal(handleWin.hidden,false);
    assert.equal(badge.hidden,false);
    assert.equal(tabIds.length,2);
    const x=left?25:368;
    a.handleDrag(gesture(1,x,400));a.handleDrag(gesture(3,x+(left?-15:15),400));
    assert.equal(nubMark.hidden,false);
    assert.equal(badge.hidden,true);
    assert.equal(handleWin.frame[2],24);
    a.handleTap();
    assert.equal(a.state().focusedBid,'B');
    assert.equal(handleWin.hidden,true);
    a.closeTab();assert.equal(a.state().focusedBid,'A');
    a.collapse();a.fire(.25);a.fire(5);
    assert.equal(nubMark.hidden,false);
    a.handleTap();assert.equal(a.state().focusedBid,'A');
  });
  test(side+' • controls fit and picker stays on screen across rotations',()=>{
    const a=simulate(left);
    a.open('A');
    for(const [w,h] of [[393,852],[852,393],[568,320],[320,568],[932,430],[430,932]]){
      a.rotate(w,h);
      const {panelWin,dockWin}=a.state();
      const [x,y,pw,ph]=panelWin.frame;
      assert.ok(x>=0&&y>=0&&x+pw<=w&&y+ph<=h);
      assert.ok(left?x>=dockWin.frame[0]+48:x+pw<=dockWin.frame[0]);
      a.showRail(0,true);
      const {prevPage,nextPage,railBar,railRows}=a.state();
      assert.ok(railRows.length>=3&&railRows.length<=6);
      assert.equal(railBar.frame[2],42);
      for(const v of [prevPage,nextPage,railBar]){
        const [vx,vy,vw,vh]=v.frame;
        assert.ok(vx>=0&&vy>=0&&vx+vw<=w&&vy+vh<=h);
      }
      a.tap(nextPage);a.closeRail();
      assert.equal(a.state().focusedBid,'A');
    }
  });
}

test('glass uses the UIKit effect and falls back to blur if the bridge rejects it',()=>{
  assert.deepEqual(simulate(false,'glass').materialCalls,['glass']);
  assert.deepEqual(simulate(false,'blur').materialCalls,['glass','blur']);
  assert.deepEqual(simulate().materialCalls,[]);
});
test('reopening a tab during the collapse animation creates a new session',()=>{
  const overlay=simulate();
  overlay.open('A');
  const previous=overlay.state().sess;
  overlay.collapse();
  overlay.handleTap();
  assert.notEqual(overlay.state().sess,previous);
  overlay.fire(.25);
  assert.equal(overlay.state().focusedBid,'A');
  assert.equal(overlay.state().panelWin.hidden,false);
});

const bothLandscapes=["UIInterfaceOrientationLandscapeLeft","UIInterfaceOrientationLandscapeRight"];
test("an app that only declares landscape initializes its scene with landscape bounds",()=>{
  const overlay=simulate(false,null,{game:bothLandscapes});
  const support=overlay.supportedAppOrientations("game");
  assert.deepEqual(Array.from(support),[4,3]);
  const portraitFrame=[0,0,393,852];
  const geometry=overlay.hostedGeometry({supportedOrientations:support},fakeScene(1,1,portraitFrame));
  assert.equal(geometry.direction,4);
  assert.deepEqual(Array.from(geometry.size),[852,393]);
  const writes={};
  const settings=bridge({
    interfaceOrientation:()=>1,frame:()=>portraitFrame,
    "setInterfaceOrientation:":direction=>{writes.orientation=direction;},
    "setDeviceOrientation:":direction=>{writes.device=direction;},
    "setFrame:":frame=>{writes.frame=Array.from(frame);}
  });
  overlay.configureHostedPhoneSettings(settings,geometry,true);
  assert.deepEqual(writes,{orientation:4,device:4});
  assert.deepEqual(Array.from(geometry.settingsFrame),[0,0,393,852]);
});

test("an app that only declares portrait stays portrait inside a landscape game",()=>{
  const overlay=simulate(false,null,{chat:["UIInterfaceOrientationPortrait"]});
  overlay.rotate(852,393);
  overlay.open("chat");
  overlay.changeScene(fakeScene(3,3,[0,0,852,393]));
  const {sess,buttons}=overlay.state();
  assert.deepEqual(Array.from(sess.nativeSize),[393,852]);
  const [,,w,h]=sess.bodyView.frame;
  assert.ok(h>w);
  assert.equal(buttons.expand.title,"CHAT");
});

test("a landscape-only game stays wide on both phone orientations and keeps the chat tab's preference",()=>{
  const overlay=simulate(false,null,{game:bothLandscapes});
  overlay.open("messages");
  overlay.rotate(852,393);
  overlay.tap(overlay.state().buttons.expand);
  assert.equal(overlay.state().sess.bodyView.frame[2],320);
  overlay.open("game");
  for(const [vw,vh] of [[852,393],[393,852]]){
    overlay.rotate(vw,vh);
    const {sess,bar,buttons}=overlay.state();
    const [,,w,h]=sess.bodyView.frame;
    assert.ok(w>h);
    assert.ok(Math.abs(h-w*393/852)<=1);
    assert.equal(bar.frame[1],h);
    assert.equal(buttons.expand.title,"⤢");
  }
  overlay.rotate(852,393);
  overlay.closeTab();
  assert.equal(overlay.state().focusedBid,"messages");
  assert.equal(overlay.state().buttons.expand.title,"FIT");
  assert.equal(overlay.state().sess.bodyView.frame[2],320);
});

test("a running app can change its own orientation while the home screen stays portrait",()=>{
  const overlay=simulate(false,null,{reader:["UIInterfaceOrientationPortrait",...bothLandscapes]});
  overlay.open("reader");
  const sceneFrame=[0,0,393,852];
  overlay.changeScene(fakeScene(1,1,sceneFrame));
  let body=overlay.state().sess.bodyView;
  assert.ok(body.frame[3]>body.frame[2]);
  overlay.changeScene(fakeScene(3,1,sceneFrame));
  body=overlay.state().sess.bodyView;
  assert.ok(body.frame[2]>body.frame[3]);
  overlay.changeScene(fakeScene(1,3,[0,0,852,393]));
  assert.ok(body.frame[3]>body.frame[2]);
});

const lienQuan="com.garena.game.kgvn";
const portraitOnly=["UIInterfaceOrientationPortrait"];

test("Liên Quân requests a landscape canvas when its live scene claims portrait",()=>{
  const overlay=simulate(false,null,{[lienQuan]:portraitOnly});
  overlay.open(lienQuan);
  overlay.changeScene(fakeScene(1,1,[0,0,393,852]));
  const {sess,bar}=overlay.state();
  assert.equal(sess.landscapeGame,true);
  assert.deepEqual(Array.from(sess.nativeSize),[852,393]);
  assert.ok(sess.bodyView.frame[2]>sess.bodyView.frame[3]);
  assert.equal(bar.frame[1],sess.bodyView.frame[3]);
});

test("a cold game launch delivers matching landscape settings to the scene and app client",()=>{
  const writes={};
  const nativeSettings=bridge({
    interfaceOrientation:()=>1,frame:()=>null,
    "setFrame:":frame=>writes.frame=Array.from(frame),
    "setInterfaceOrientation:":direction=>writes.server=direction,
    "setDeviceOrientation:":direction=>writes.device=direction
  });
  const clientSettings=bridge({"setInterfaceOrientation:":direction=>writes.client=direction});
  const params=bridge({"setSettings:":noop,"setClientSettings:":noop});
  const created={};
  const overlay=simulate(false,null,{[lienQuan]:portraitOnly},{
    classes:{
      FBSMutableSceneDefinition:{definition:()=>view()},
      FBSSceneIdentity:{identityForIdentifier_:()=>({})},
      FBSSceneClientIdentity:{identityForBundleID_:()=>({})},
      UIApplicationSceneSpecification:{specification:()=>({})},
      FBSMutableSceneParameters:{parametersForSpecification_:()=>params},
      UIMutableApplicationSceneSettings:{alloc:()=>({init:()=>nativeSettings})},
      UIMutableApplicationSceneClientSettings:{alloc:()=>({init:()=>clientSettings})},
      FBSceneManager:{sharedInstance:()=>bridge({"createSceneWithDefinition:initialParameters:":()=>created})}
    }
  });
  overlay.open(lienQuan);
  assert.equal(overlay.bootGame(overlay.state().sess),created);
  assert.deepEqual(writes,{frame:[0,0,393,852],server:3,device:3,client:3});
});

test("only explicitly selected IDs and known localized game names receive the override",()=>{
  const overlay=simulate(false,null,{},{
    names:{"other.garena":"Garena Liên Quân Mobile","other.ea":"EA SPORTS FC™ Mobile","chat.app":"Tin nhắn"},
    landscapeApps:" test.custom.GAME, another.game "
  });
  assert.equal(overlay.wantsLandscapeGame("other.garena"),true);
  assert.equal(overlay.wantsLandscapeGame("other.ea"),true);
  assert.equal(overlay.wantsLandscapeGame("test.custom.game"),true);
  assert.equal(overlay.wantsLandscapeGame("another.game"),true);
  assert.equal(overlay.wantsLandscapeGame("chat.app"),false);
});

test("while a game is floating, portrait corrections are bounded and rotation events restore on handoff",()=>{
  const overlay=simulate();
  const requested=[];
  // State left behind by a game opened before the fixed-coordinate repair.
  const frame=[0,0,852,393];
  const settings=bridge({
    interfaceOrientation:()=>1,frame:()=>frame,deviceOrientationEventsEnabled:()=>true,
    mutableCopy:()=>bridge({
      interfaceOrientation:()=>1,frame:()=>frame,
      "setInterfaceOrientation:":direction=>requested.push(["interface",direction]),
      "setDeviceOrientationEventsEnabled:":enabled=>requested.push(["events",enabled]),
      "setFrame:":value=>requested.push(["frame",...value])
    })
  });
  const scene=bridge({settings:()=>settings,"updateSettings:withTransitionContext:":noop});
  overlay.open(lienQuan);
  const {sess}=overlay.state();
  sess.scene=scene;
  sess.origSettings=settings;
  sess.originalRotationEvents=true;
  const geometry=overlay.hostedGeometry(sess,scene,settings);
  for(let i=0;i<5;i++){
    sess.lastLandscapeCorrection=0;
    overlay.keepGameLandscape(sess,settings,geometry);
  }
  assert.equal(requested.filter(([action])=>action==="interface").length,3);
  assert.deepEqual(requested.slice(0,3),[["events",false],["interface",3],["frame",0,0,393,852]]);
  const beforeHandoff=requested.length;
  overlay.releaseSessionLease(sess,true);
  assert.deepEqual(requested.slice(beforeHandoff),[["events",true]]);
});

function layerHost(name,frame,options={}) {
  const writes=[];
  let tag=0;
  let bounds=frame;
  const methods={
    description:()=>`<${name}: 0x10>`,
    frame:()=>bounds,
    tag:()=>tag,
    "setTag:":value=>{tag=value;},
    "setFrame:":value=>{bounds=Array.from(value);writes.push(["frame",bounds]);},
    "setAutoresizingMask:":value=>writes.push(["autoresize",value]),
    "setUserInteractionEnabled:":value=>writes.push(["input",value]),
    "setStopsHitTestTransformAccumulation:":value=>writes.push(["stopTransforms",value]),
    "setResizesHostedContext:":value=>writes.push(["resizeSurface",value]),
    "setCurrentPresentationContext:":()=>{
      if(options.rejectPresentation)throw new Error("Context override unavailable");
    },
    removeFromSuperview:()=>writes.push(["removed"])
  };
  const host=bridge(methods);
  host.call=(selector,...args)=>methods[selector](...args);
  return {host,writes};
}

test("native layer frames survive refresh and remote input inherits the full window transform",()=>{
  const overlay=simulate();
  overlay.open(lienQuan);
  const {sess}=overlay.state();
  const main=layerHost("_UIContextLayerHostView",[12,8,816,377],{rejectPresentation:true});
  const keyboard=layerHost("_UIKeyboardLayerHostView",[0,245,852,148]);
  const wrapper=bridge({tag:()=>0,description:()=>"<UIView: 0x20>",subviews:()=>[main.host,keyboard.host],
    "setFrame:":()=>assert.fail("UIKit's wrapper frame should be untouched")});
  sess.presCtx={};
  sess.container.addSubview_(wrapper);
  overlay.changeScene(fakeScene(3,3,[0,0,393,852]));
  assert.equal(sess.mountedCount,1);
  assert.deepEqual(main.host.frame(),[12,8,816,377]);
  assert.deepEqual(keyboard.host.frame(),[0,245,852,148]);
  assert.deepEqual(main.writes,[["input",true],["resizeSurface",false],["stopTransforms",false]]);
  assert.deepEqual(keyboard.writes,[["resizeSurface",false],["stopTransforms",false]]);
});

test("a fallback keyboard lacking a usable frame cannot cover the game",()=>{
  const overlay=simulate();
  overlay.open(lienQuan);
  const {sess}=overlay.state();
  const main=layerHost("_UIContextLayerHostView",[0,0,0,0]);
  const invalidKeyboard=layerHost("_UIKeyboardLayerHostView",[0,0,852,393]);
  const appLayer=bridge({contextID:()=>11});
  const keyboardLayer=bridge({contextID:()=>12,isKeyboardLayer:()=>true});
  sess.container.respondsToSelector_=selector=>selector==="_createHostViewForLayer:";
  sess.container.call=(selector,layer)=>layer===appLayer?main.host:invalidKeyboard.host;
  const scene=bridge({
    settings:()=>bridge({interfaceOrientation:()=>3,frame:()=>[0,0,393,852]}),
    layerManager:()=>bridge({layers:()=>[appLayer,keyboardLayer]})
  });
  overlay.changeScene(scene);
  assert.equal(sess.mountedCount,1);
  assert.deepEqual(main.host.frame(),[0,0,852,393]);
  assert.ok(main.writes.some(([name,enabled])=>name==="input"&&enabled===true));
  assert.ok(main.writes.some(([name,value])=>name==="stopTransforms"&&value===false));
  assert.deepEqual(invalidKeyboard.writes,[["input",false],["removed"]]);
});

test("a fallback surface refreshes when the game acknowledges landscape with the same context ID",()=>{
  const overlay=simulate();
  overlay.open(lienQuan);
  const {sess}=overlay.state();
  const appLayer=bridge({contextID:()=>11});
  let created=0;
  let activeOrientation=1;
  sess.container.respondsToSelector_=selector=>selector==="_createHostViewForLayer:";
  sess.container.call=()=>{
    created++;
    return layerHost("_UIContextLayerHostView",[0,0,0,0]).host;
  };
  const scene=bridge({
    settings:()=>bridge({interfaceOrientation:()=>3,frame:()=>[0,0,393,852]}),
    clientSettings:()=>bridge({interfaceOrientation:()=>activeOrientation}),
    layerManager:()=>bridge({layers:()=>[appLayer]})
  });
  overlay.changeScene(scene);
  overlay.changeScene(scene);
  assert.equal(created,1);
  activeOrientation=3;
  overlay.changeScene(scene);
  assert.equal(created,2);
});
